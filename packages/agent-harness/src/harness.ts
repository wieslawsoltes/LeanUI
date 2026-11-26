import { cloneGraph, getAllModules, uid } from '@leanui/core';
import { LEANUI_MCP_TOOLS, type LeanUIMcpServer } from '@leanui/mcp-server';
import { verifySolution } from '@leanui/verifier';
import {
  callLlmApiProvider,
  getLiveProviderCatalog,
  runSubscriptionCliAgent,
  type LlmMessage
} from './providers.js';
import type {
  AgentApprovalDecision,
  AgentHarnessEvent,
  AgentMode,
  AgentPermissionMode,
  AgentPlanStep,
  AgentReasoningEffort,
  AgentRunConfig,
  AgentRunResult,
  AgentToolCallRecord
} from './types.js';

const READ_ONLY_TOOLS = new Set([
  'list_presets',
  'get_workspace_graph',
  'verify_graph',
  'prove_lean',
  'trace_wiring',
  'check_wcag_contrast',
  'generate_code',
  'verify_solution',
  'list_data_providers',
  'query_data_source',
  'inspect_control_template',
  'run_runtime_trace',
  'step_state_machine',
  'diff_workspace_graph',
  'analyze_solution_architecture',
  'get_solution_overview',
  'get_active_solution',
  'build_solution_targets',
  'run_debugger_session',
  'list_ide_capabilities'
]);

const DESTRUCTIVE_OR_MUTATING_TOOLS = new Set(
  LEANUI_MCP_TOOLS.map((t) => t.name).filter((name) => !READ_ONLY_TOOLS.has(name))
);

const STRICTLY_DESTRUCTIVE_TOOLS = new Set([
  'delete_node',
  'disconnect_edge',
  'set_workspace_graph',
  'set_active_solution',
  'create_spec_graph'
]);

function isDestructiveCall(name: string, args: Record<string, unknown>): boolean {
  if (STRICTLY_DESTRUCTIVE_TOOLS.has(name)) return true;
  if (name === 'manage_solution_items' && typeof args.action === 'string' && args.action.startsWith('delete_')) {
    return true;
  }
  if (name === 'manage_solution_workflow' && args.action === 'remove') return true;
  if (name === 'edit_graph_batch' && ((Array.isArray(args.deleteNodeIds) && args.deleteNodeIds.length > 0) || (Array.isArray(args.deleteEdgeIds) && args.deleteEdgeIds.length > 0))) {
    return true;
  }
  return false;
}

export interface AgentHarnessCallbacks {
  onEvent?: (event: AgentHarnessEvent) => void;
  onPermissionRequest?: (req: {
    requestId: string;
    toolName: string;
    args: Record<string, unknown>;
    reason: string;
  }) => Promise<boolean | AgentApprovalDecision>;
  signal?: AbortSignal;
}

export class AgentHarnessEngine {
  private mcpServer: LeanUIMcpServer;

  constructor(mcpServer: LeanUIMcpServer) {
    this.mcpServer = mcpServer;
  }

  public getMcpServer(): LeanUIMcpServer {
    return this.mcpServer;
  }

  private resolveEffectivePolicy(config: AgentRunConfig): {
    mode: AgentMode;
    permissionMode: AgentPermissionMode;
    reasoningEffort: AgentReasoningEffort;
  } {
    const mode: AgentMode = config.mode ?? 'builder';
    let permissionMode: AgentPermissionMode =
      config.permissionMode ??
      (mode === 'full' ? 'full_auto' : mode === 'plan' ? 'plan_only' : mode === 'read_only' ? 'read_only' : 'auto');
    if (mode === 'read_only') permissionMode = 'read_only';
    if (mode === 'plan' && permissionMode !== 'read_only') permissionMode = 'plan_only';
    const reasoningEffort: AgentReasoningEffort = config.reasoningEffort ?? 'medium';
    return { mode, permissionMode, reasoningEffort };
  }

  private buildSystemPrompt(config: AgentRunConfig): string {
    const sln = this.mcpServer.getSolution();
    const graph = this.mcpServer.getGraph();
    const { mode, permissionMode, reasoningEffort } = this.resolveEffectivePolicy(config);
    const mods = getAllModules(sln);
    return [
      `You are the LeanUI Formal UI Coding Agent operating in '${mode}' mode (approval: '${permissionMode}', reasoning: '${reasoningEffort}').`,
      `You have direct access to ${LEANUI_MCP_TOOLS.length} LeanUI IDE MCP tools covering full multi-project Solution scaffolding, nested folders, Views, ViewModels, ControlTemplates, WCAG AA/AAA Design Systems, i18n Resource Dictionaries, Lean 4 proof nodes (inductive/def/theorem/tactic), App Flow wiring, live simulation, debugger traces, and real Lean 4 formal theorem proving.`,
      `Active Solution: "${sln.name}" (${sln.projects.length} projects, ${mods.length} modules, ${sln.workflows.length} workflows).`,
      `Active Module Graph: "${graph.title}" (${graph.nodes.length} nodes, ${graph.edges.length} edges).`,
      `Always verify your edits with verify_graph or verify_solution, and keep errorCount = 0. Use edit_graph_batch for efficient multi-node construction.`,
      permissionMode === 'read_only' || permissionMode === 'plan_only'
        ? `PLAN / READ-ONLY MODE: Do NOT call mutating tools. Inspect, verify, and output a clear structured plan.`
        : mode === 'full'
          ? `FULL AUTONOMOUS MODE: Architect, build, wire, verify invariants, and compile/prove targets end-to-end.`
          : `When modifying a Solution, report every created/updated project, module, workflow link, and verification result concisely.`
    ].join('\n');
  }

  private async executeToolWithGuard(
    name: string,
    args: Record<string, unknown>,
    config: AgentRunConfig,
    callbacks: AgentHarnessCallbacks,
    toolCalls: AgentToolCallRecord[],
    sessionState: { approvedAll: boolean }
  ): Promise<{ ok: boolean; output: unknown; mutated: boolean }> {
    const { permissionMode } = this.resolveEffectivePolicy(config);
    const isMutating = DESTRUCTIVE_OR_MUTATING_TOOLS.has(name);
    const isDestructive = isDestructiveCall(name, args);

    if ((permissionMode === 'read_only' || permissionMode === 'plan_only') && isMutating) {
      return {
        ok: false,
        output: { error: `Tool '${name}' blocked in '${permissionMode}' approval mode.` },
        mutated: false
      };
    }

    const needsPrompt =
      isMutating &&
      !sessionState.approvedAll &&
      permissionMode !== 'full_auto' &&
      (permissionMode === 'ask' || ((permissionMode === 'ask_destructive' || permissionMode === 'auto') && isDestructive));

    if (needsPrompt && callbacks.onPermissionRequest) {
      const requestId = uid('perm');
      const reason = isDestructive
        ? `Destructive IDE tool '${name}' requires approval (${permissionMode})`
        : `Mutating IDE tool '${name}' requires approval (${permissionMode})`;
      callbacks.onEvent?.({ type: 'permission_request', requestId, toolName: name, args, reason });
      const decision = await callbacks.onPermissionRequest({ requestId, toolName: name, args, reason });
      if (decision === 'allow_session') {
        sessionState.approvedAll = true;
      } else if (decision === false || decision === 'deny') {
        return { ok: false, output: { error: `User denied permission for '${name}'.` }, mutated: false };
      }
    }

    const callRec: AgentToolCallRecord = { id: uid('tc'), name, args };
    toolCalls.push(callRec);
    callbacks.onEvent?.({ type: 'tool_call', call: callRec });

    const t0 = performance.now();
    const rpcRes = await this.mcpServer.handleRequest({
      jsonrpc: '2.0',
      id: callRec.id,
      method: 'tools/call',
      params: { name, arguments: args }
    });
    const result = (rpcRes?.result ?? {}) as { isError?: boolean; structuredContent?: unknown; content?: unknown };
    callRec.durationMs = Math.round(performance.now() - t0);
    callRec.ok = !rpcRes?.error && !result.isError;
    callRec.output = result.structuredContent ?? result.content ?? rpcRes?.error ?? {};
    callbacks.onEvent?.({ type: 'tool_result', call: callRec });

    if (isMutating && callRec.ok) {
      const sln = this.mcpServer.getSolution();
      const ver = verifySolution(sln);
      callbacks.onEvent?.({
        type: 'workspace_synced',
        solutionName: sln.name,
        activeGraphTitle: this.mcpServer.getGraph().title,
        moduleCount: ver.totalModuleCount,
        errorCount: ver.errorCount
      });
    }

    return { ok: callRec.ok, output: callRec.output, mutated: isMutating && callRec.ok };
  }

  /**
   * Built-in deterministic offline LeanUI Agent that translates natural-language requests into
   * real multi-step MCP tool invocations (works 100% locally with zero API keys!).
   */
  private async runBuiltinAgent(
    prompt: string,
    config: AgentRunConfig,
    callbacks: AgentHarnessCallbacks,
    runId: string
  ): Promise<AgentRunResult> {
    const low = prompt.toLowerCase();
    const { mode, permissionMode, reasoningEffort } = this.resolveEffectivePolicy(config);
    const sessionState = { approvedAll: false };
    const toolCalls: AgentToolCallRecord[] = [];
    const plan: AgentPlanStep[] = [];
    let solutionMutated = false;
    let graphMutated = false;

    const addStep = (title: string): AgentPlanStep => {
      const s: AgentPlanStep = { id: uid('step'), title, status: 'pending' };
      plan.push(s);
      return s;
    };

    const sInspect = addStep('Inspect active Solution & Architecture health');
    const wantsNewSln = /\b(create|new|scaffold|build)\b.*\bsolution\b/.test(low);
    const wantsAddProj = /\b(add|create|new)\b.*\bproject\b/.test(low);
    const wantsAddTemplate = /\b(control\s*template|button\s*template)\b/.test(low);
    const wantsAddProof = /\b(proof|theorem|hoare|lean\s*4\s*def)\b/.test(low);
    const wantsAddView = /\b(add|create|build)\b.*\b(view|screen|dashboard|form)\b/.test(low);
    const wantsAddVm = /\b(add|create|build)\b.*\b(viewmodel|vm|store)\b/.test(low);
    const wantsProveLean = /\b(prove|lean\s*4\s*proof|formal\s*proof)\b/.test(low) || Boolean(config.autoProveLean);
    const wantsBuild = /\b(build|export|prototype|generate|compile)\b/.test(low) || mode === 'full';
    const wantsDebug = /\b(debug|trace|simulate)\b/.test(low) || mode === 'debug';

    const sAction =
      wantsNewSln || wantsAddProj || wantsAddTemplate || wantsAddProof || wantsAddView || wantsAddVm
        ? addStep(
            permissionMode === 'plan_only' || permissionMode === 'read_only'
              ? 'Draft non-mutating architectural plan'
              : 'Execute Solution / Graph authoring MCP tools'
          )
        : null;
    const sVerify = addStep('Verify Solution contracts, reachability & formal invariants');
    const sBuild = wantsBuild ? addStep('Build requested code / prototype targets') : null;

    callbacks.onEvent?.({ type: 'plan', steps: [...plan] });

    // Step 1: Inspect
    sInspect.status = 'in_progress';
    callbacks.onEvent?.({ type: 'plan', steps: [...plan] });
    callbacks.onEvent?.({
      type: 'thought',
      text: `Operating in ${mode} mode (approval: ${permissionMode}, reasoning: ${reasoningEffort}). Inspecting active LeanUI Solution structure…`
    });
    await this.executeToolWithGuard('get_solution_overview', {}, config, callbacks, toolCalls, sessionState);
    await this.executeToolWithGuard('analyze_solution_architecture', { action: 'analyze' }, config, callbacks, toolCalls, sessionState);
    if (wantsDebug) {
      await this.executeToolWithGuard('run_debugger_session', { actions: [], breakOnViolation: true }, config, callbacks, toolCalls, sessionState);
    }
    sInspect.status = 'completed';
    callbacks.onEvent?.({ type: 'plan', steps: [...plan] });

    const summaryLines: string[] = [];

    // Step 2: Authoring mutations (respects read_only / ask)
    if (sAction && !callbacks.signal?.aborted) {
      sAction.status = 'in_progress';
      callbacks.onEvent?.({ type: 'plan', steps: [...plan] });

      if (wantsNewSln) {
        const tpl = low.includes('design')
          ? 'design_system'
          : low.includes('proof')
            ? 'lean_proof_lab'
            : low.includes('data')
              ? 'data_workbench'
              : low.includes('blank')
                ? 'blank'
                : 'mvvm_app';
        const nameMatch = prompt.match(/(?:named|called)\s+["']?([A-Za-z0-9_-]+)["']?/i);
        const slnName = nameMatch?.[1] || 'AgentVerifiedSuite';
        const r = await this.executeToolWithGuard(
          'scaffold_solution',
          { action: 'create_solution', templateId: tpl, name: slnName },
          config,
          callbacks,
          toolCalls,
          sessionState
        );
        if (r.mutated) {
          solutionMutated = true;
          graphMutated = true;
          summaryLines.push(`Created Solution **${slnName}** from template \`${tpl}\`.`);
        }
      }

      if (wantsAddProj) {
        const pTpl = low.includes('proof')
          ? 'proofs_lib'
          : low.includes('template')
            ? 'control_templates_lib'
            : low.includes('design')
              ? 'design_system_lib'
              : low.includes('data')
                ? 'data_layer_lib'
                : low.includes('vm') || low.includes('viewmodel')
                  ? 'viewmodel_lib'
                  : 'app_ui';
        const r = await this.executeToolWithGuard(
          'scaffold_solution',
          { action: 'add_project', templateId: pTpl, name: `Agent${pTpl.replace(/_/g, '')}` },
          config,
          callbacks,
          toolCalls,
          sessionState
        );
        if (r.mutated) {
          solutionMutated = true;
          summaryLines.push(`Added structured project from template \`${pTpl}\`.`);
        }
      }

      if (wantsAddTemplate) {
        const r = await this.executeToolWithGuard(
          'scaffold_solution',
          { action: 'add_item', templateId: 'interactive_button_template', name: 'AgentCtaButton', folder: 'Templates/Controls' },
          config,
          callbacks,
          toolCalls,
          sessionState
        );
        if (r.mutated) {
          solutionMutated = true;
          graphMutated = true;
          summaryLines.push(`Added verified ControlTemplate module **AgentCtaButton** in \`Templates/Controls\`.`);
        }
      }

      if (wantsAddProof && !wantsNewSln) {
        const r = await this.executeToolWithGuard(
          'scaffold_solution',
          { action: 'add_item', templateId: 'hoare_rules_module', name: 'AgentHoareProofs', folder: 'Proofs/Hoare' },
          config,
          callbacks,
          toolCalls,
          sessionState
        );
        if (r.mutated) {
          solutionMutated = true;
          graphMutated = true;
          summaryLines.push(`Added Hoare & Invariant proof module **AgentHoareProofs** in \`Proofs/Hoare\`.`);
        }
      }

      if (wantsAddView && !wantsNewSln) {
        const tplId = low.includes('dashboard') ? 'dashboard_screen' : low.includes('form') ? 'crud_form_screen' : 'blank_screen';
        const r = await this.executeToolWithGuard(
          'scaffold_solution',
          { action: 'add_item', templateId: tplId, name: 'AgentScreenView', folder: 'Views/Generated' },
          config,
          callbacks,
          toolCalls,
          sessionState
        );
        if (r.mutated) {
          solutionMutated = true;
          graphMutated = true;
          summaryLines.push(`Added verified View **AgentScreenView** (\`${tplId}\`) in \`Views/Generated\`.`);
        }
      }

      if (wantsAddVm && !wantsNewSln) {
        const r = await this.executeToolWithGuard(
          'scaffold_solution',
          { action: 'add_item', templateId: 'state_store_vm', name: 'AgentStoreVM', folder: 'ViewModels' },
          config,
          callbacks,
          toolCalls,
          sessionState
        );
        if (r.mutated) {
          solutionMutated = true;
          graphMutated = true;
          summaryLines.push(`Added verified ViewModel **AgentStoreVM** in \`ViewModels\`.`);
        }
      }

      sAction.status = 'completed';
      callbacks.onEvent?.({ type: 'plan', steps: [...plan] });
    }

    // Step 3: Verify (+ optional Real Lean 4 proof)
    sVerify.status = 'in_progress';
    callbacks.onEvent?.({ type: 'plan', steps: [...plan] });
    const verRes = await this.executeToolWithGuard('verify_graph', {}, config, callbacks, toolCalls, sessionState);
    const slnRes = await this.executeToolWithGuard('get_solution_overview', {}, config, callbacks, toolCalls, sessionState);
    const ov = (slnRes.output ?? {}) as { totalModuleCount?: number; errorCount?: number; name?: string };
    summaryLines.push(
      `Verified Solution **${ov.name ?? this.mcpServer.getSolution().name}**: ${ov.totalModuleCount ?? 0} modules, ${ov.errorCount ?? 0} errors.`
    );

    if (wantsProveLean && !callbacks.signal?.aborted) {
      callbacks.onEvent?.({ type: 'thought', text: 'Invoking real Lean 4 compiler via prove_lean…' });
      const proofRes = await this.executeToolWithGuard('prove_lean', { standalone: false }, config, callbacks, toolCalls, sessionState);
      const pr = (proofRes.output ?? {}) as { ok?: boolean; theoremsProved?: string[] };
      summaryLines.push(
        pr.ok
          ? `Real Lean 4 proof succeeded (${(pr.theoremsProved ?? []).length} theorems mechanically proved).`
          : `Lean 4 proof check returned diagnostics — inspect tool output for details.`
      );
    }
    sVerify.status = verRes.ok ? 'completed' : 'failed';
    callbacks.onEvent?.({ type: 'plan', steps: [...plan] });

    // Step 4: Optional build targets
    if (sBuild && !callbacks.signal?.aborted) {
      sBuild.status = 'in_progress';
      callbacks.onEvent?.({ type: 'plan', steps: [...plan] });
      const targets: string[] = ['lean', 'lakefile'];
      if (low.includes('html')) targets.push('html');
      if (low.includes('react') || low.includes('tsx')) targets.push('tsx');
      if (low.includes('proto')) targets.push('prototype');
      const bRes = await this.executeToolWithGuard('build_solution_targets', { targets }, config, callbacks, toolCalls, sessionState);
      const br = (bRes.output ?? {}) as { fileCount?: number; totalBytes?: number };
      summaryLines.push(`Built ${br.fileCount ?? 0} artifact(s) (${br.totalBytes ?? 0} bytes) for targets [${targets.join(', ')}].`);
      sBuild.status = 'completed';
      callbacks.onEvent?.({ type: 'plan', steps: [...plan] });
    }

    const finalMessage = summaryLines.join('\n');
    callbacks.onEvent?.({ type: 'message_delta', text: finalMessage });
    callbacks.onEvent?.({ type: 'completed', stopReason: 'end_turn', summary: finalMessage, toolCalls });

    return {
      runId,
      provider: 'leanui_builtin',
      model: config.model?.trim() || 'leanui-architect-v1',
      mode,
      permissionMode,
      reasoningEffort,
      stopReason: 'end_turn',
      finalMessage,
      plan,
      toolCalls,
      solutionMutated,
      graphMutated,
      ...(solutionMutated ? { updatedSolution: cloneGraph(this.mcpServer.getSolution()) } : {}),
      ...(graphMutated ? { updatedGraph: cloneGraph(this.mcpServer.getGraph()) } : {})
    };
  }

  public async run(prompt: string, config: AgentRunConfig, callbacks: AgentHarnessCallbacks = {}): Promise<AgentRunResult> {
    const runId = uid('run');
    const catalog = getLiveProviderCatalog().find((p) => p.provider === config.provider);
    const model = config.model?.trim() || catalog?.defaultModel || 'leanui-architect-v1';
    const { mode, permissionMode, reasoningEffort } = this.resolveEffectivePolicy(config);
    callbacks.onEvent?.({
      type: 'run_started',
      runId,
      provider: config.provider,
      model,
      mode,
      permissionMode,
      reasoningEffort
    });

    if (config.provider === 'leanui_builtin') {
      return this.runBuiltinAgent(prompt, config, callbacks, runId);
    }

    // Subscription CLI coding agents (Claude Code / Codex / Gemini CLI) with live JSONL streaming & MCP tools
    if (
      config.provider === 'claude_code_sub' ||
      config.provider === 'codex_sub' ||
      config.provider === 'gemini_cli_sub'
    ) {
      const plan: AgentPlanStep[] = [
        { id: 's1', title: `Run ${catalog?.label || config.provider} (${model} · ${mode})`, status: 'in_progress' },
        { id: 's2', title: 'Sync & verify resulting LeanUI Solution', status: 'pending' }
      ];
      callbacks.onEvent?.({ type: 'plan', steps: plan });
      const toolCalls: AgentToolCallRecord[] = [];
      let anyMutatingMcpTool = false;

      const res = await runSubscriptionCliAgent({
        provider: config.provider,
        prompt: `${this.buildSystemPrompt(config)}\n\nUser Request:\n${prompt}`,
        cwd: config.cwd || process.cwd(),
        model,
        mode,
        permissionMode,
        reasoningEffort,
        mcpEndpointUrl: config.mcpEndpointUrl,
        mcpStdioScript: config.mcpStdioScript,
        leanProjectDir: config.leanProjectDir || this.mcpServer.getLeanProjectDir(),
        readOnlyTools: [...READ_ONLY_TOOLS],
        onChunk: (chunk) => callbacks.onEvent?.({ type: 'message_delta', text: chunk }),
        onThought: (thought) => callbacks.onEvent?.({ type: 'thought', text: thought }),
        onToolCall: (call) => {
          toolCalls.push(call);
          callbacks.onEvent?.({ type: 'tool_call', call });
        },
        onToolResult: (call) => {
          const existing = toolCalls.find((c) => c.id === call.id);
          if (existing) {
            existing.ok = call.ok;
            existing.output = call.output;
            existing.durationMs = call.durationMs;
          } else {
            toolCalls.push(call);
          }
          if (call.ok && !READ_ONLY_TOOLS.has(call.name)) anyMutatingMcpTool = true;
          callbacks.onEvent?.({ type: 'tool_result', call });
        },
        signal: callbacks.signal
      });

      const failed = Boolean(res.isError || res.exitCode !== 0);
      plan[0].status = failed ? 'failed' : 'completed';
      plan[1].status = failed ? 'failed' : 'completed';
      callbacks.onEvent?.({ type: 'plan', steps: plan });

      if (failed) {
        const errMsg = res.errorMessage || res.text || `${config.provider} exited with code ${res.exitCode}`;
        callbacks.onEvent?.({ type: 'error', message: errMsg });
        callbacks.onEvent?.({ type: 'completed', stopReason: 'error', summary: errMsg, toolCalls });
        return {
          runId,
          provider: config.provider,
          model,
          mode,
          permissionMode,
          reasoningEffort,
          stopReason: 'error',
          finalMessage: errMsg,
          plan,
          toolCalls,
          solutionMutated: false,
          graphMutated: false
        };
      }

      if (anyMutatingMcpTool) {
        const sln = this.mcpServer.getSolution();
        const ver = verifySolution(sln);
        callbacks.onEvent?.({
          type: 'workspace_synced',
          solutionName: sln.name,
          activeGraphTitle: this.mcpServer.getGraph().title,
          moduleCount: ver.totalModuleCount,
          errorCount: ver.errorCount
        });
      }

      callbacks.onEvent?.({ type: 'completed', stopReason: 'end_turn', summary: res.text, toolCalls });
      return {
        runId,
        provider: config.provider,
        model,
        mode,
        permissionMode,
        reasoningEffort,
        stopReason: 'end_turn',
        finalMessage: res.text,
        plan,
        toolCalls,
        solutionMutated: anyMutatingMcpTool,
        graphMutated: anyMutatingMcpTool,
        ...(anyMutatingMcpTool ? { updatedSolution: cloneGraph(this.mcpServer.getSolution()) } : {}),
        ...(anyMutatingMcpTool ? { updatedGraph: cloneGraph(this.mcpServer.getGraph()) } : {})
      };
    }

    // Token / API-Key LLM Providers (Gemini, OpenAI/Codex, Claude) — Full Autonomous Multi-Turn Tool Loop!
    if (config.provider === 'gemini' || config.provider === 'openai_codex' || config.provider === 'claude') {
      const apiKey =
        config.apiKey?.trim() ||
        (config.provider === 'gemini'
          ? process.env.GEMINI_API_KEY
          : config.provider === 'openai_codex'
            ? process.env.OPENAI_API_KEY
            : process.env.ANTHROPIC_API_KEY) ||
        '';
      const maxTurns = Math.max(1, Math.min(20, config.maxTurns ?? (mode === 'full' ? 15 : 10)));
      const systemPrompt = this.buildSystemPrompt(config);
      const messages: LlmMessage[] = [{ role: 'user', text: prompt }];
      const toolCalls: AgentToolCallRecord[] = [];
      const sessionState = { approvedAll: false };
      const plan: AgentPlanStep[] = [
        { id: 'p1', title: `Reason (${reasoningEffort}) & invoke LeanUI MCP tools (${model})`, status: 'in_progress' },
        { id: 'p2', title: 'Verify final Solution & invariants', status: 'pending' }
      ];
      callbacks.onEvent?.({ type: 'plan', steps: plan });

      let solutionMutated = false;
      let graphMutated = false;
      let finalText = '';
      let stopReason: AgentRunResult['stopReason'] = 'max_turn_requests';

      const allowedTools =
        permissionMode === 'read_only' || permissionMode === 'plan_only'
          ? LEANUI_MCP_TOOLS.filter((t) => READ_ONLY_TOOLS.has(t.name))
          : LEANUI_MCP_TOOLS;

      for (let turn = 0; turn < maxTurns; turn++) {
        if (callbacks.signal?.aborted) {
          stopReason = 'cancelled';
          break;
        }
        const reply = await callLlmApiProvider({
          provider: config.provider,
          model,
          apiKey,
          baseUrl: config.baseUrl,
          systemPrompt,
          messages,
          tools: allowedTools,
          reasoningEffort,
          thinkingBudgetTokens: config.thinkingBudgetTokens,
          signal: callbacks.signal
        });

        if (reply.thinking) {
          callbacks.onEvent?.({ type: 'thought', text: reply.thinking });
        }
        if (reply.text) {
          finalText = reply.text;
          callbacks.onEvent?.({ type: 'message_delta', text: reply.text });
        }

        messages.push({ role: 'assistant', text: reply.text, toolCalls: reply.toolCalls });

        if (reply.toolCalls.length === 0) {
          stopReason = 'end_turn';
          break;
        }

        for (const tc of reply.toolCalls) {
          const exec = await this.executeToolWithGuard(tc.name, tc.args, config, callbacks, toolCalls, sessionState);
          if (exec.mutated) {
            solutionMutated = true;
            graphMutated = true;
          }
          messages.push({
            role: 'tool',
            toolCallId: tc.id,
            toolName: tc.name,
            toolResult: exec.output
          });
        }
      }

      plan[0].status = 'completed';
      if (config.autoVerify !== false && (solutionMutated || graphMutated)) {
        plan[1].status = 'in_progress';
        callbacks.onEvent?.({ type: 'plan', steps: plan });
        await this.executeToolWithGuard('verify_graph', {}, config, callbacks, toolCalls, sessionState);
        if (config.autoProveLean) {
          await this.executeToolWithGuard('prove_lean', { standalone: false }, config, callbacks, toolCalls, sessionState);
        }
      }
      plan[1].status = 'completed';
      callbacks.onEvent?.({ type: 'plan', steps: plan });
      callbacks.onEvent?.({ type: 'completed', stopReason, summary: finalText || 'Completed agent turn.', toolCalls });

      return {
        runId,
        provider: config.provider,
        model,
        mode,
        permissionMode,
        reasoningEffort,
        stopReason,
        finalMessage: finalText || 'Completed agent turn.',
        plan,
        toolCalls,
        solutionMutated,
        graphMutated,
        ...(solutionMutated ? { updatedSolution: cloneGraph(this.mcpServer.getSolution()) } : {}),
        ...(graphMutated ? { updatedGraph: cloneGraph(this.mcpServer.getGraph()) } : {})
      };
    }

    throw new Error(`Provider '${config.provider}' must be routed through AcpStdioClient or AcpRemoteHttpClient.`);
  }
}
