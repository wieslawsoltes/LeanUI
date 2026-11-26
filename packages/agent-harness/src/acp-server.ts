import { uid } from '@leanui/core';
import type { LeanUIMcpServer } from '@leanui/mcp-server';
import { AgentHarnessEngine } from './harness.js';
import { getLiveProviderCatalog, PROVIDER_CATALOG } from './providers.js';
import {
  ACP_PROTOCOL_VERSION,
  type AcpConfigOption,
  type AcpContentBlock,
  type AcpInitializeResult,
  type AcpJsonRpcRequest,
  type AcpJsonRpcResponse,
  type AcpMcpServerSpec,
  type AcpModeInfo,
  type AcpModelInfo,
  type AcpSessionNewParams,
  type AcpSessionNewResult,
  type AcpSessionPromptParams,
  type AcpSessionUpdateNotification,
  type AcpSessionUpdatePayload,
  type AgentMode,
  type AgentPermissionMode,
  type AgentProviderId,
  type AgentReasoningEffort
} from './types.js';

export const ACP_AVAILABLE_MODES: AcpModeInfo[] = [
  { id: 'full', name: 'Full Autonomous', description: 'End-to-end architect, build, verify & formal Lean 4 proof with full tool access' },
  { id: 'builder', name: 'Builder', description: 'Full Solution & Graph authoring with automatic verification' },
  { id: 'architect', name: 'Architect', description: 'Macro Views, ViewModels & App Flow navigation design' },
  { id: 'plan', name: 'Plan Only', description: 'Analyze architecture and propose a verified execution plan without mutating files' },
  { id: 'verifier', name: 'Verifier', description: 'Formal Lean 4 proof & WCAG/i18n/invariant audit focus' },
  { id: 'debug', name: 'Debugger', description: 'Runtime trace simulation, FSM stepping & trace regression test generation' },
  { id: 'read_only', name: 'Read-Only', description: 'Strictly non-mutating inspection, analysis & code diffing' }
];

export const ACP_REASONING_OPTIONS: Array<{ value: AgentReasoningEffort; name: string; description: string }> = [
  { value: 'off', name: 'Off', description: 'Fast direct responses with reasoning / thinking disabled' },
  { value: 'minimal', name: 'Minimal', description: 'Lightweight reasoning budget (~512 tokens)' },
  { value: 'low', name: 'Low', description: 'Quick reasoning pass (~2k tokens / low effort)' },
  { value: 'medium', name: 'Medium', description: 'Balanced reasoning & speed (~8k tokens / medium effort)' },
  { value: 'high', name: 'High', description: 'Deep multi-step architectural & proof reasoning (~16k tokens / high effort)' },
  { value: 'max', name: 'Max (Deep Think)', description: 'Maximum extended thinking budget (~32k tokens) for complex proofs & large solutions' }
];

export const ACP_APPROVAL_OPTIONS: Array<{ value: AgentPermissionMode; name: string; description: string }> = [
  { value: 'full_auto', name: 'Full Auto (Unrestricted)', description: 'Auto-approve all IDE tools including destructive edits, resets & Lean 4 proving' },
  { value: 'auto', name: 'Auto (Safe Edits)', description: 'Auto-approve additive edits & builds; confirm destructive deletes/overwrites' },
  { value: 'ask_destructive', name: 'Ask on Destructive', description: 'Prompt only before deleting nodes, modules, projects, or replacing active graphs' },
  { value: 'ask', name: 'Ask Before Write', description: 'Prompt for approval before every mutating IDE tool call' },
  { value: 'plan_only', name: 'Plan Only', description: 'Generate plans & inspect freely; block all write/mutation tools' },
  { value: 'read_only', name: 'Read-Only Gate', description: 'Strict read-only enforcement across all 41 MCP tools' }
];

export function getAllAcpModels(): AcpModelInfo[] {
  const out: AcpModelInfo[] = [];
  const seen = new Set<string>();
  const catalog = getLiveProviderCatalog();
  for (const c of catalog) {
    if (c.category === 'acp') continue;
    for (const m of c.models) {
      const modelId = `${c.provider}:${m}`;
      if (seen.has(modelId)) continue;
      seen.add(modelId);
      out.push({
        modelId,
        name: `${c.label.replace(/\s*\([^)]*\)/g, '').trim()} — ${m}`,
        description: c.description,
        provider: c.provider,
        supportsReasoning: c.supportsReasoning
      });
    }
  }
  return out;
}

export interface AcpSessionState {
  sessionId: string;
  cwd: string;
  mcpServers: AcpMcpServerSpec[];
  provider: AgentProviderId;
  model: string;
  apiKey?: string;
  baseUrl?: string;
  mode: AgentMode;
  permissionMode: AgentPermissionMode;
  reasoningEffort: AgentReasoningEffort;
  autoProveLean: boolean;
  maxTurns: number;
  history: Array<{ role: 'user' | 'assistant'; text: string; timestamp: string }>;
  abortController?: AbortController;
}

export interface LeanUIAcpAgentOptions {
  mcpServer: LeanUIMcpServer;
  defaultProvider?: AgentProviderId;
  defaultModel?: string;
  onNotification?: (note: AcpSessionUpdateNotification) => void;
}

function acpSuccess(id: string | number | null, result: unknown): AcpJsonRpcResponse {
  return { jsonrpc: '2.0', id, result };
}

function acpError(id: string | number | null, code: number, message: string, data?: unknown): AcpJsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data !== undefined ? { data } : {}) } };
}

function extractPromptText(prompt: AcpSessionPromptParams['prompt']): string {
  const blocks: AcpContentBlock[] = Array.isArray(prompt) ? prompt : Array.isArray(prompt?.content) ? prompt.content : [];
  return blocks
    .map((b) => (b.type === 'text' ? b.text || '' : b.uri ? `[Resource: ${b.uri}]` : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
}

function buildConfigOptions(sess: AcpSessionState): AcpConfigOption[] {
  const allModels = getAllAcpModels();
  return [
    {
      id: 'model',
      name: 'Model',
      description: 'Active LLM or coding agent model (provider:model)',
      category: 'model',
      type: 'select',
      currentValue: `${sess.provider}:${sess.model}`,
      options: allModels.map((m) => ({ value: m.modelId, name: m.name, description: m.description }))
    },
    {
      id: 'mode',
      name: 'Mode',
      description: 'Agent operating mode (Full Autonomous, Builder, Architect, Plan, Verifier, Debugger, Read-Only)',
      category: 'mode',
      type: 'select',
      currentValue: sess.mode,
      options: ACP_AVAILABLE_MODES.map((m) => ({ value: m.id, name: m.name, description: m.description }))
    },
    {
      id: 'reasoning_effort',
      name: 'Reasoning Effort',
      description: 'Extended thinking / reasoning effort across Gemini, OpenAI/Codex, Claude & CLIs',
      category: 'thought_level',
      type: 'select',
      currentValue: sess.reasoningEffort,
      options: ACP_REASONING_OPTIONS
    },
    {
      id: 'approval_policy',
      name: 'Approval Policy',
      description: 'Tool approval policy (Full Auto, Safe Auto, Ask Destructive, Ask Before Write, Plan Only, Read-Only)',
      category: 'approval',
      type: 'select',
      currentValue: sess.permissionMode,
      options: ACP_APPROVAL_OPTIONS
    },
    {
      id: 'auto_prove_lean',
      name: 'Auto-Prove Lean 4',
      description: 'Invoke real Lean 4 theorem prover automatically after edits',
      category: 'boolean',
      type: 'select',
      currentValue: sess.autoProveLean ? 'true' : 'false',
      options: [
        { value: 'false', name: 'Off', description: 'Fast static & invariant verification only' },
        { value: 'true', name: 'On (Real Lean 4)', description: 'Compile & verify every theorem in real Lean 4 after edits' }
      ]
    },
    {
      id: 'max_turns',
      name: 'Max Tool Turns',
      description: 'Maximum autonomous multi-turn tool iterations per prompt',
      category: 'other',
      type: 'select',
      currentValue: String(sess.maxTurns),
      options: [
        { value: '5', name: '5 turns' },
        { value: '10', name: '10 turns (Default)' },
        { value: '15', name: '15 turns' },
        { value: '20', name: '20 turns (Deep)' }
      ]
    }
  ];
}

/**
 * Official Agent Client Protocol (ACP v1) compliant Coding Agent Server for LeanUI.
 * Supports full model catalog selection, reasoning effort, all 7 modes (including Full Autonomous),
 * all 6 approval policies, and `session/set_config_option` over STDIO & Remote HTTP.
 */
export class LeanUIAcpAgent {
  private engine: AgentHarnessEngine;
  private sessions = new Map<string, AcpSessionState>();
  private defaultProvider: AgentProviderId;
  private defaultModel: string;
  private onNotification?: (note: AcpSessionUpdateNotification) => void;

  constructor(options: LeanUIAcpAgentOptions) {
    this.engine = new AgentHarnessEngine(options.mcpServer);
    this.defaultProvider = options.defaultProvider ?? 'leanui_builtin';
    this.defaultModel = options.defaultModel ?? 'leanui-architect-v1';
    this.onNotification = options.onNotification;
  }

  public getEngine(): AgentHarnessEngine {
    return this.engine;
  }

  public listSessions(): Array<{
    sessionId: string;
    cwd: string;
    provider: AgentProviderId;
    model: string;
    mode: AgentMode;
    permissionMode: AgentPermissionMode;
    reasoningEffort: AgentReasoningEffort;
    turns: number;
  }> {
    return [...this.sessions.values()].map((s) => ({
      sessionId: s.sessionId,
      cwd: s.cwd,
      provider: s.provider,
      model: s.model,
      mode: s.mode,
      permissionMode: s.permissionMode,
      reasoningEffort: s.reasoningEffort,
      turns: s.history.length
    }));
  }

  private emitUpdate(
    sessionId: string,
    update: AcpSessionUpdatePayload,
    collector?: AcpSessionUpdateNotification[]
  ): void {
    const note: AcpSessionUpdateNotification = {
      jsonrpc: '2.0',
      method: 'session/update',
      params: { sessionId, update }
    };
    collector?.push(note);
    this.onNotification?.(note);
  }

  private applyModelId(sess: AcpSessionState, raw: string): void {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (trimmed.includes(':')) {
      const idx = trimmed.indexOf(':');
      const prov = trimmed.slice(0, idx) as AgentProviderId;
      const mod = trimmed.slice(idx + 1);
      if (PROVIDER_CATALOG.some((c) => c.provider === prov)) {
        sess.provider = prov;
        sess.model = mod || sess.model;
        return;
      }
    }
    sess.model = trimmed;
  }

  private applyModeId(sess: AcpSessionState, modeId: AgentMode): void {
    sess.mode = modeId;
    if (modeId === 'full') {
      sess.permissionMode = 'full_auto';
    } else if (modeId === 'read_only') {
      sess.permissionMode = 'read_only';
    } else if (modeId === 'plan') {
      sess.permissionMode = 'plan_only';
    }
  }

  public async handleRequest(
    req: AcpJsonRpcRequest,
    extraNotify?: (note: AcpSessionUpdateNotification) => void
  ): Promise<AcpJsonRpcResponse | null> {
    const id = req.id ?? null;

    if (req.method === 'session/cancel') {
      const sid = String(req.params?.sessionId ?? '');
      const sess = this.sessions.get(sid);
      if (sess?.abortController) {
        sess.abortController.abort();
      }
      return req.id !== undefined ? acpSuccess(id, { cancelled: Boolean(sess) }) : null;
    }

    try {
      switch (req.method) {
        case 'initialize': {
          const result: AcpInitializeResult = {
            protocolVersion: ACP_PROTOCOL_VERSION,
            agentInfo: {
              name: '@leanui/acp-agent',
              title: 'LeanUI Formally Verified UI Coding Agent',
              version: '0.2.0'
            },
            agentCapabilities: {
              loadSession: true,
              promptCapabilities: { embeddedContext: true, image: false, audio: false },
              mcpCapabilities: { http: true, sse: true }
            },
            authMethods: [
              { id: 'builtin', name: 'LeanUI Built-In Local Architect', description: 'Zero-key deterministic MCP architect & Lean 4 verifier' },
              { id: 'api_key', name: 'Provider API Key (Gemini / OpenAI Codex / Claude)', description: 'Supply GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY' },
              { id: 'subscription', name: 'Subscription Coding CLI (Claude Code / Codex / Gemini CLI)', description: 'Delegate via local subscription-authenticated coding CLI' }
            ]
          };
          return acpSuccess(id, result);
        }

        case 'authenticate': {
          const methodId = String(req.params?.methodId ?? 'builtin');
          if (methodId === 'api_key' && typeof req.params?.provider === 'string') {
            this.defaultProvider = req.params.provider as AgentProviderId;
            if (typeof req.params.model === 'string') this.defaultModel = req.params.model;
          }
          return acpSuccess(id, { authenticated: true, methodId });
        }

        case 'session/new': {
          const p = (req.params ?? {}) as unknown as AcpSessionNewParams;
          const sessionId = uid('acp_sess');
          const provider = (p.provider ?? this.defaultProvider) as AgentProviderId;
          const cat = PROVIDER_CATALOG.find((c) => c.provider === provider);
          const model = p.model || cat?.defaultModel || this.defaultModel;
          const mode: AgentMode = p.mode ?? 'builder';
          const permissionMode: AgentPermissionMode =
            p.permissionMode ?? (mode === 'full' ? 'full_auto' : mode === 'plan' ? 'plan_only' : mode === 'read_only' ? 'read_only' : 'auto');
          const session: AcpSessionState = {
            sessionId,
            cwd: typeof p.cwd === 'string' && p.cwd.trim() ? p.cwd : process.cwd(),
            mcpServers: Array.isArray(p.mcpServers) ? p.mcpServers : [],
            provider,
            model,
            apiKey: p.apiKey,
            baseUrl: p.baseUrl,
            mode,
            permissionMode,
            reasoningEffort: p.reasoningEffort ?? 'medium',
            autoProveLean: Boolean(p.autoProveLean),
            maxTurns: Math.max(1, Math.min(20, p.maxTurns ?? 10)),
            history: []
          };
          this.sessions.set(sessionId, session);

          const res: AcpSessionNewResult = {
            sessionId,
            modes: {
              currentModeId: session.mode,
              availableModes: ACP_AVAILABLE_MODES
            },
            models: {
              currentModelId: `${session.provider}:${session.model}`,
              availableModels: getAllAcpModels()
            },
            configOptions: buildConfigOptions(session)
          };
          return acpSuccess(id, res);
        }

        case 'session/load': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          return acpSuccess(id, {
            sessionId: sess.sessionId,
            mode: sess.mode,
            model: `${sess.provider}:${sess.model}`,
            reasoningEffort: sess.reasoningEffort,
            permissionMode: sess.permissionMode,
            configOptions: buildConfigOptions(sess),
            historyCount: sess.history.length
          });
        }

        case 'session/set_mode': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          const modeId = String(req.params?.modeId ?? 'builder') as AgentMode;
          if (!ACP_AVAILABLE_MODES.some((m) => m.id === modeId)) {
            return acpError(id, -32602, `Unsupported ACP mode '${modeId}'`);
          }
          this.applyModeId(sess, modeId);
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sid, { sessionUpdate: 'current_mode_update', currentModeId: sess.mode });
          this.emitUpdate(sid, { sessionUpdate: 'config_option_update', configOptions });
          return acpSuccess(id, { sessionId: sid, currentModeId: sess.mode, permissionMode: sess.permissionMode, configOptions });
        }

        case 'session/set_model': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          const raw = String(req.params?.modelId ?? '');
          this.applyModelId(sess, raw);
          if (typeof req.params?.apiKey === 'string') sess.apiKey = req.params.apiKey;
          if (typeof req.params?.baseUrl === 'string') sess.baseUrl = req.params.baseUrl;
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sid, { sessionUpdate: 'config_option_update', configOptions });
          return acpSuccess(id, { sessionId: sid, currentModelId: `${sess.provider}:${sess.model}`, configOptions });
        }

        case 'session/set_config_option': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          const configId = String(req.params?.configId ?? '');
          const value = String(req.params?.value ?? '');
          if (configId === 'model') {
            this.applyModelId(sess, value);
          } else if (configId === 'mode') {
            if (!ACP_AVAILABLE_MODES.some((m) => m.id === value)) {
              return acpError(id, -32602, `Invalid mode value '${value}'`);
            }
            this.applyModeId(sess, value as AgentMode);
            this.emitUpdate(sid, { sessionUpdate: 'current_mode_update', currentModeId: sess.mode });
          } else if (configId === 'reasoning_effort') {
            if (!ACP_REASONING_OPTIONS.some((r) => r.value === value)) {
              return acpError(id, -32602, `Invalid reasoning_effort '${value}'`);
            }
            sess.reasoningEffort = value as AgentReasoningEffort;
          } else if (configId === 'approval_policy') {
            if (!ACP_APPROVAL_OPTIONS.some((a) => a.value === value)) {
              return acpError(id, -32602, `Invalid approval_policy '${value}'`);
            }
            sess.permissionMode = value as AgentPermissionMode;
          } else if (configId === 'auto_prove_lean') {
            sess.autoProveLean = value === 'true' || value === '1';
          } else if (configId === 'max_turns') {
            const parsed = Number(value);
            if (!Number.isFinite(parsed) || parsed < 1 || parsed > 20) {
              return acpError(id, -32602, `Invalid max_turns '${value}'`);
            }
            sess.maxTurns = Math.round(parsed);
          } else {
            return acpError(id, -32602, `Unknown ACP configId '${configId}'`);
          }
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sid, { sessionUpdate: 'config_option_update', configOptions });
          return acpSuccess(id, { sessionId: sid, configId, value, configOptions });
        }

        case 'session/prompt': {
          const p = (req.params ?? {}) as unknown as AcpSessionPromptParams;
          const sess = this.sessions.get(String(p.sessionId ?? ''));
          if (!sess) return acpError(id, -32002, `ACP session '${p.sessionId}' not found`);
          const text = extractPromptText(p.prompt);
          if (!text) return acpError(id, -32602, 'Empty ACP prompt content');

          sess.history.push({ role: 'user', text, timestamp: new Date().toISOString() });
          sess.abortController = new AbortController();
          const collectedUpdates: AcpSessionUpdateNotification[] = [];

          const forward = (update: AcpSessionUpdatePayload) => {
            this.emitUpdate(sess.sessionId, update, collectedUpdates);
            if (extraNotify) {
              extraNotify({ jsonrpc: '2.0', method: 'session/update', params: { sessionId: sess.sessionId, update } });
            }
          };

          const runRes = await this.engine.run(
            text,
            {
              provider: sess.provider,
              model: sess.model,
              apiKey: sess.apiKey,
              baseUrl: sess.baseUrl,
              cwd: sess.cwd,
              mode: sess.mode,
              permissionMode: sess.permissionMode,
              reasoningEffort: sess.reasoningEffort,
              autoProveLean: sess.autoProveLean,
              maxTurns: sess.maxTurns
            },
            {
              signal: sess.abortController.signal,
              onEvent: (ev) => {
                if (ev.type === 'plan') {
                  forward({
                    sessionUpdate: 'plan',
                    entries: ev.steps.map((s) => ({
                      content: s.title,
                      priority: 'medium',
                      status: s.status === 'failed' ? 'completed' : s.status
                    }))
                  });
                } else if (ev.type === 'thought') {
                  forward({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: ev.text } });
                } else if (ev.type === 'tool_call') {
                  forward({
                    sessionUpdate: 'tool_call',
                    toolCallId: ev.call.id,
                    title: ev.call.name,
                    kind:
                      ev.call.name.startsWith('get_') ||
                      ev.call.name.startsWith('list_') ||
                      ev.call.name.startsWith('verify') ||
                      ev.call.name.startsWith('analyze')
                        ? 'read'
                        : 'edit',
                    status: 'in_progress',
                    rawInput: ev.call.args
                  });
                } else if (ev.type === 'tool_result') {
                  forward({
                    sessionUpdate: 'tool_call_update',
                    toolCallId: ev.call.id,
                    status: ev.call.ok ? 'completed' : 'failed',
                    rawOutput: ev.call.output
                  });
                } else if (ev.type === 'message_delta') {
                  forward({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: ev.text } });
                }
              }
            }
          );

          sess.abortController = undefined;
          sess.history.push({ role: 'assistant', text: runRes.finalMessage, timestamp: new Date().toISOString() });

          return acpSuccess(id, {
            stopReason: runRes.stopReason,
            message: runRes.finalMessage,
            toolCallCount: runRes.toolCalls.length,
            solutionMutated: runRes.solutionMutated,
            updates: collectedUpdates
          });
        }

        default:
          return acpError(id, -32601, `ACP method not found: ${req.method}`);
      }
    } catch (err) {
      return acpError(id, -32603, err instanceof Error ? err.message : String(err));
    }
  }
}
