import { uid } from '@leanui/core';
import type { LeanUIMcpServer } from '@leanui/mcp-server';
import { AgentHarnessEngine } from './harness.js';
import { getLiveProviderCatalog, PROVIDER_CATALOG } from './providers.js';
import {
  ACP_LATEST_PROTOCOL_VERSION,
  ACP_PROTOCOL_VERSION,
  ACP_SUPPORTED_PROTOCOL_VERSIONS,
  type AcpAvailableCommand,
  type AcpConfigOption,
  type AcpContentBlock,
  type AcpInitializeResult,
  type AcpJsonRpcRequest,
  type AcpJsonRpcResponse,
  type AcpMcpServerSpec,
  type AcpModeInfo,
  type AcpModelInfo,
  type AcpPermissionOutcome,
  type AcpPermissionRequestParams,
  type AcpSessionCloseResult,
  type AcpSessionForkResult,
  type AcpSessionListParams,
  type AcpSessionListResult,
  type AcpSessionNewParams,
  type AcpSessionNewResult,
  type AcpSessionPromptParams,
  type AcpSessionResumeResult,
  type AcpSessionSummary,
  type AcpSessionUpdateNotification,
  type AcpSessionUpdatePayload,
  type AcpUsageInfo,
  type AgentApprovalDecision,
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
  { value: 'read_only', name: 'Read-Only Gate', description: 'Strict read-only enforcement across all 54 MCP tools' }
];

export const ACP_AVAILABLE_COMMANDS: AcpAvailableCommand[] = [
  { name: 'viewmodel', description: 'Build a wired ViewModel store with bounded states, computed values & invariants', input: { hint: 'Store name & requirements' } },
  { name: 'view', description: 'Build an accessible View UI tree with WCAG styles & live preview', input: { hint: 'Screen name & layout' } },
  { name: 'proof', description: 'Author a formal Lean 4 theorem & invariant proof suite', input: { hint: 'Target theorem or module' } },
  { name: 'organize', description: 'Organize solution folders, validate project DAG references & auto-layout modules' },
  { name: 'fix', description: 'Auto-fix WCAG contrast, missing labels & graph diagnostics across the solution' },
  { name: 'verify', description: 'Verify entire Solution invariants, wiring, i18n & WCAG AA contrast' },
  { name: 'prove', description: 'Run real Lean 4 theorem prover on the active module' },
  { name: 'preview', description: 'Render an interactive GenUI Live Preview card for the active module' },
  { name: 'guidelines', description: 'Show LeanUI Architecture & Agentic Guidelines', input: { hint: 'optional topic (solutions, views, proofs, genui)' } },
  { name: 'wizard', description: 'Launch the GenUI Interactive Feature Wizard form' }
];

export const ACP_SESSION_CAPABILITIES = {
  list: {},
  fork: {},
  resume: {},
  close: {},
  configOptions: { select: true, boolean: true }
} as const;

function getContextWindowForModel(model: string): number {
  const m = model.toLowerCase();
  if (m.includes('gemini')) return 1_000_000;
  if (m.includes('claude')) return 200_000;
  if (m.includes('gpt-6') || m.includes('gpt-5')) return 400_000;
  if (m.includes('o3') || m.includes('o4')) return 200_000;
  return 128_000;
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function deriveSessionTitle(promptText: string): string {
  const clean = promptText.replace(/\s+/g, ' ').trim();
  if (!clean) return 'LeanUI Session';
  return clean.length > 52 ? `${clean.slice(0, 49)}…` : clean;
}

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
        supportsReasoning: c.supportsReasoning,
        contextWindow: getContextWindowForModel(m)
      });
    }
  }
  return out;
}

export interface AcpSessionState {
  sessionId: string;
  cwd: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  protocolVersion: number;
  parentSessionId?: string;
  cursor: number;
  usage: AcpUsageInfo;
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
  onPermissionRequest?: (params: AcpPermissionRequestParams) => Promise<AcpPermissionOutcome>;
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
    .map((b) => {
      if (b.type === 'text') return b.text || '';
      if (b.type === 'resource') {
        const uri = b.resource?.uri || b.uri || 'embedded';
        const content = b.resource?.text || b.text || '';
        return content ? `[Resource ${uri}]\n${content}` : `[Resource: ${uri}]`;
      }
      if (b.type === 'resource_link') return b.uri ? `[ResourceLink: ${b.uri}]` : '';
      if (b.type === 'image') return `[Image attachment (${b.mimeType || 'image/png'})]`;
      return '';
    })
    .filter(Boolean)
    .join('\n')
    .trim();
}

function buildConfigOptions(sess: AcpSessionState): AcpConfigOption[] {
  const allModels = getAllAcpModels();
  const useNativeBoolean = sess.protocolVersion >= 2;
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
    useNativeBoolean
      ? {
          id: 'auto_prove_lean',
          name: 'Auto-Prove Lean 4',
          description: 'Invoke real Lean 4 theorem prover automatically after edits (ACP v2 boolean option)',
          category: 'boolean',
          type: 'boolean',
          currentValue: sess.autoProveLean
        }
      : {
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

function buildSessionMeta(s: AcpSessionState): Record<string, unknown> {
  return {
    provider: s.provider,
    model: s.model,
    modelId: `${s.provider}:${s.model}`,
    mode: s.mode,
    permissionMode: s.permissionMode,
    reasoningEffort: s.reasoningEffort,
    protocolVersion: s.protocolVersion,
    turns: s.history.length,
    cursor: s.cursor,
    usage: s.usage,
    ...(s.parentSessionId ? { parentSessionId: s.parentSessionId } : {})
  };
}

function buildSessionPayload(sess: AcpSessionState): AcpSessionNewResult {
  return {
    sessionId: sess.sessionId,
    title: sess.title,
    updatedAt: sess.updatedAt,
    protocolVersion: sess.protocolVersion,
    modes: {
      currentModeId: sess.mode,
      availableModes: ACP_AVAILABLE_MODES
    },
    models: {
      currentModelId: `${sess.provider}:${sess.model}`,
      availableModels: getAllAcpModels()
    },
    configOptions: buildConfigOptions(sess),
    availableCommands: ACP_AVAILABLE_COMMANDS,
    usage: sess.usage,
    cursor: sess.cursor
  };
}

/**
 * Official Agent Client Protocol (ACP v1 & v2 Latest) compliant Coding Agent Server for LeanUI.
 * Supports:
 * - Protocol version negotiation (ACP v1 stable + ACP v2 latest preview)
 * - Full session lifecycle: `session/new`, `session/list`, `session/load`, `session/resume`, `session/fork`, `session/close`, `session/cancel`
 * - Native `select` & `boolean` `session/set_config_option`, `session/set_mode`, `session/set_model`
 * - Streaming `session/update` notifications: `plan`, `agent_thought_chunk`, `agent_message_chunk`, `user_message_chunk`,
 *   `tool_call`, `tool_call_update` (with `_meta.genui`), `current_mode_update`, `config_option_update`,
 *   `available_commands_update`, `session_info_update`, `usage_update`, and `cursor_update`
 * - Bidirectional `session/request_permission` callbacks over STDIO & programmatic transports
 */
export class LeanUIAcpAgent {
  private engine: AgentHarnessEngine;
  private sessions = new Map<string, AcpSessionState>();
  private defaultProvider: AgentProviderId;
  private defaultModel: string;
  private negotiatedProtocolVersion: number = ACP_PROTOCOL_VERSION;
  private onNotification?: (note: AcpSessionUpdateNotification) => void;
  private onPermissionRequest?: (params: AcpPermissionRequestParams) => Promise<AcpPermissionOutcome>;

  constructor(options: LeanUIAcpAgentOptions) {
    this.engine = new AgentHarnessEngine(options.mcpServer);
    this.defaultProvider = options.defaultProvider ?? 'leanui_builtin';
    this.defaultModel = options.defaultModel ?? 'leanui-architect-v1';
    this.onNotification = options.onNotification;
    this.onPermissionRequest = options.onPermissionRequest;
  }

  public getEngine(): AgentHarnessEngine {
    return this.engine;
  }

  public getNegotiatedProtocolVersion(): number {
    return this.negotiatedProtocolVersion;
  }

  public listSessions(): Array<{
    sessionId: string;
    cwd: string;
    title: string;
    updatedAt: string;
    protocolVersion: number;
    provider: AgentProviderId;
    model: string;
    mode: AgentMode;
    permissionMode: AgentPermissionMode;
    reasoningEffort: AgentReasoningEffort;
    turns: number;
    cursor: number;
    usage: AcpUsageInfo;
    parentSessionId?: string;
  }> {
    return [...this.sessions.values()]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((s) => ({
        sessionId: s.sessionId,
        cwd: s.cwd,
        title: s.title,
        updatedAt: s.updatedAt,
        protocolVersion: s.protocolVersion,
        provider: s.provider,
        model: s.model,
        mode: s.mode,
        permissionMode: s.permissionMode,
        reasoningEffort: s.reasoningEffort,
        turns: s.history.length,
        cursor: s.cursor,
        usage: s.usage,
        ...(s.parentSessionId ? { parentSessionId: s.parentSessionId } : {})
      }));
  }

  private emitUpdate(
    sessionId: string,
    update: AcpSessionUpdatePayload,
    collector?: AcpSessionUpdateNotification[],
    extraNotify?: (note: AcpSessionUpdateNotification) => void
  ): void {
    const note: AcpSessionUpdateNotification = {
      jsonrpc: '2.0',
      method: 'session/update',
      params: { sessionId, update }
    };
    collector?.push(note);
    this.onNotification?.(note);
    extraNotify?.(note);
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
        sess.usage = { ...sess.usage, size: getContextWindowForModel(sess.model) };
        return;
      }
    }
    sess.model = trimmed;
    sess.usage = { ...sess.usage, size: getContextWindowForModel(sess.model) };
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
          const requestedRaw = req.params?.protocolVersion;
          const requestedNum = typeof requestedRaw === 'number' && Number.isFinite(requestedRaw) ? Math.floor(requestedRaw) : ACP_PROTOCOL_VERSION;
          const negotiated = Math.min(Math.max(ACP_PROTOCOL_VERSION, requestedNum), ACP_LATEST_PROTOCOL_VERSION);
          this.negotiatedProtocolVersion = negotiated;

          const result: AcpInitializeResult = {
            protocolVersion: negotiated,
            supportedProtocolVersions: [...ACP_SUPPORTED_PROTOCOL_VERSIONS],
            agentInfo: {
              name: '@leanui/acp-agent',
              title: 'LeanUI Formally Verified UI Coding Agent',
              version: '0.3.0'
            },
            agentCapabilities: {
              loadSession: true,
              sessionCapabilities: { ...ACP_SESSION_CAPABILITIES },
              promptCapabilities: { embeddedContext: true, image: true, audio: false },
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
          const now = new Date().toISOString();
          const protoVer =
            typeof p.protocolVersion === 'number'
              ? Math.min(Math.max(1, Math.floor(p.protocolVersion)), ACP_LATEST_PROTOCOL_VERSION)
              : this.negotiatedProtocolVersion;
          const session: AcpSessionState = {
            sessionId,
            cwd: typeof p.cwd === 'string' && p.cwd.trim() ? p.cwd : process.cwd(),
            title: typeof p.title === 'string' && p.title.trim() ? p.title.trim() : 'New LeanUI Session',
            createdAt: now,
            updatedAt: now,
            protocolVersion: protoVer,
            cursor: 0,
            usage: { used: 0, size: getContextWindowForModel(model) },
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

          this.emitUpdate(sessionId, { sessionUpdate: 'available_commands_update', availableCommands: ACP_AVAILABLE_COMMANDS }, undefined, extraNotify);
          this.emitUpdate(
            sessionId,
            { sessionUpdate: 'session_info_update', title: session.title, updatedAt: session.updatedAt, _meta: buildSessionMeta(session) },
            undefined,
            extraNotify
          );

          return acpSuccess(id, buildSessionPayload(session));
        }

        case 'session/list': {
          const p = (req.params ?? {}) as AcpSessionListParams;
          const cwdFilter = typeof p.cwd === 'string' && p.cwd.trim() ? p.cwd.trim() : undefined;
          const limit = typeof p.limit === 'number' && p.limit > 0 ? Math.min(100, Math.floor(p.limit)) : 50;
          const startIdx = p.cursor ? Math.max(0, Number.parseInt(p.cursor, 10) || 0) : 0;

          const allSorted = [...this.sessions.values()]
            .filter((s) => !cwdFilter || s.cwd === cwdFilter)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

          const page = allSorted.slice(startIdx, startIdx + limit);
          const nextIdx = startIdx + page.length;
          const sessions: AcpSessionSummary[] = page.map((s) => ({
            sessionId: s.sessionId,
            cwd: s.cwd,
            title: s.title,
            updatedAt: s.updatedAt,
            _meta: buildSessionMeta(s)
          }));

          const res: AcpSessionListResult = {
            sessions,
            ...(nextIdx < allSorted.length ? { nextCursor: String(nextIdx) } : {})
          };
          return acpSuccess(id, res);
        }

        case 'session/load': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);

          const replayedUpdates: AcpSessionUpdateNotification[] = [];
          for (const turn of sess.history) {
            this.emitUpdate(
              sess.sessionId,
              {
                sessionUpdate: turn.role === 'user' ? 'user_message_chunk' : 'agent_message_chunk',
                content: { type: 'text', text: turn.text }
              },
              replayedUpdates,
              extraNotify
            );
          }
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sess.sessionId, { sessionUpdate: 'available_commands_update', availableCommands: ACP_AVAILABLE_COMMANDS }, replayedUpdates, extraNotify);
          this.emitUpdate(sess.sessionId, { sessionUpdate: 'config_option_update', configOptions }, replayedUpdates, extraNotify);
          this.emitUpdate(sess.sessionId, { sessionUpdate: 'usage_update', ...sess.usage }, replayedUpdates, extraNotify);
          this.emitUpdate(
            sess.sessionId,
            { sessionUpdate: 'session_info_update', title: sess.title, updatedAt: sess.updatedAt, _meta: buildSessionMeta(sess) },
            replayedUpdates,
            extraNotify
          );

          return acpSuccess(id, {
            ...buildSessionPayload(sess),
            mode: sess.mode,
            model: `${sess.provider}:${sess.model}`,
            reasoningEffort: sess.reasoningEffort,
            permissionMode: sess.permissionMode,
            historyCount: sess.history.length,
            updates: replayedUpdates
          });
        }

        case 'session/resume': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          if (typeof req.params?.cwd === 'string' && req.params.cwd.trim()) {
            sess.cwd = req.params.cwd.trim();
          }
          if (Array.isArray(req.params?.mcpServers)) {
            sess.mcpServers = req.params.mcpServers as AcpMcpServerSpec[];
          }
          sess.updatedAt = new Date().toISOString();

          const updates: AcpSessionUpdateNotification[] = [];
          this.emitUpdate(sess.sessionId, { sessionUpdate: 'available_commands_update', availableCommands: ACP_AVAILABLE_COMMANDS }, updates, extraNotify);
          this.emitUpdate(sess.sessionId, { sessionUpdate: 'usage_update', ...sess.usage }, updates, extraNotify);
          this.emitUpdate(
            sess.sessionId,
            { sessionUpdate: 'session_info_update', title: sess.title, updatedAt: sess.updatedAt, _meta: buildSessionMeta(sess) },
            updates,
            extraNotify
          );

          const res: AcpSessionResumeResult & { updates: AcpSessionUpdateNotification[] } = {
            ...buildSessionPayload(sess),
            historyCount: sess.history.length,
            updates
          };
          return acpSuccess(id, res);
        }

        case 'session/fork': {
          const sid = String(req.params?.sessionId ?? '');
          const source = this.sessions.get(sid);
          if (!source) return acpError(id, -32002, `ACP session '${sid}' not found`);

          const newId = uid('acp_sess');
          const now = new Date().toISOString();
          const customTitle = typeof req.params?.title === 'string' && req.params.title.trim() ? req.params.title.trim() : `${source.title} (Fork)`;
          const forked: AcpSessionState = {
            sessionId: newId,
            cwd: typeof req.params?.cwd === 'string' && req.params.cwd.trim() ? req.params.cwd.trim() : source.cwd,
            title: customTitle,
            createdAt: now,
            updatedAt: now,
            protocolVersion: source.protocolVersion,
            parentSessionId: source.sessionId,
            cursor: source.cursor,
            usage: { ...source.usage },
            mcpServers: Array.isArray(req.params?.mcpServers)
              ? (req.params.mcpServers as AcpMcpServerSpec[])
              : source.mcpServers.map((s) => ({ ...s })),
            provider: source.provider,
            model: source.model,
            apiKey: source.apiKey,
            baseUrl: source.baseUrl,
            mode: source.mode,
            permissionMode: source.permissionMode,
            reasoningEffort: source.reasoningEffort,
            autoProveLean: source.autoProveLean,
            maxTurns: source.maxTurns,
            history: source.history.map((h) => ({ ...h }))
          };
          this.sessions.set(newId, forked);

          this.emitUpdate(newId, { sessionUpdate: 'available_commands_update', availableCommands: ACP_AVAILABLE_COMMANDS }, undefined, extraNotify);
          this.emitUpdate(
            newId,
            { sessionUpdate: 'session_info_update', title: forked.title, updatedAt: forked.updatedAt, _meta: buildSessionMeta(forked) },
            undefined,
            extraNotify
          );

          const res: AcpSessionForkResult = {
            ...buildSessionPayload(forked),
            forkedFrom: source.sessionId,
            historyCount: forked.history.length
          };
          return acpSuccess(id, res);
        }

        case 'session/close': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          if (sess.abortController) {
            sess.abortController.abort();
            sess.abortController = undefined;
          }
          this.sessions.delete(sid);
          const res: AcpSessionCloseResult = { closed: true, sessionId: sid };
          return acpSuccess(id, res);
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
          sess.updatedAt = new Date().toISOString();
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sid, { sessionUpdate: 'current_mode_update', currentModeId: sess.mode }, undefined, extraNotify);
          this.emitUpdate(sid, { sessionUpdate: 'config_option_update', configOptions }, undefined, extraNotify);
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
          sess.updatedAt = new Date().toISOString();
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sid, { sessionUpdate: 'config_option_update', configOptions }, undefined, extraNotify);
          this.emitUpdate(sid, { sessionUpdate: 'usage_update', ...sess.usage }, undefined, extraNotify);
          return acpSuccess(id, { sessionId: sid, currentModelId: `${sess.provider}:${sess.model}`, configOptions, usage: sess.usage });
        }

        case 'session/set_config_option': {
          const sid = String(req.params?.sessionId ?? '');
          const sess = this.sessions.get(sid);
          if (!sess) return acpError(id, -32002, `ACP session '${sid}' not found`);
          const configId = String(req.params?.configId ?? '');
          const rawValue = req.params?.value;
          const value = typeof rawValue === 'boolean' ? String(rawValue) : String(rawValue ?? '');

          if (configId === 'model') {
            this.applyModelId(sess, value);
          } else if (configId === 'mode') {
            if (!ACP_AVAILABLE_MODES.some((m) => m.id === value)) {
              return acpError(id, -32602, `Invalid mode value '${value}'`);
            }
            this.applyModeId(sess, value as AgentMode);
            this.emitUpdate(sid, { sessionUpdate: 'current_mode_update', currentModeId: sess.mode }, undefined, extraNotify);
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
            sess.autoProveLean = rawValue === true || value === 'true' || value === '1';
          } else if (configId === 'max_turns') {
            const parsed = Number(value);
            if (!Number.isFinite(parsed) || parsed < 1 || parsed > 20) {
              return acpError(id, -32602, `Invalid max_turns '${value}'`);
            }
            sess.maxTurns = Math.round(parsed);
          } else {
            return acpError(id, -32602, `Unknown ACP configId '${configId}'`);
          }

          sess.updatedAt = new Date().toISOString();
          const configOptions = buildConfigOptions(sess);
          this.emitUpdate(sid, { sessionUpdate: 'config_option_update', configOptions }, undefined, extraNotify);
          return acpSuccess(id, {
            sessionId: sid,
            configId,
            value: configId === 'auto_prove_lean' && sess.protocolVersion >= 2 ? sess.autoProveLean : value,
            configOptions
          });
        }

        case 'session/prompt': {
          const p = (req.params ?? {}) as unknown as AcpSessionPromptParams;
          const sess = this.sessions.get(String(p.sessionId ?? ''));
          if (!sess) return acpError(id, -32002, `ACP session '${p.sessionId}' not found`);
          const text = extractPromptText(p.prompt);
          if (!text) return acpError(id, -32602, 'Empty ACP prompt content');

          // ACP v2 inline steering: abort prior active turn cleanly if steer=true
          if (p.steer && sess.abortController) {
            sess.abortController.abort();
          }

          const priorHistory = sess.history.slice(-10).map((h) => ({ role: h.role, text: h.text }));
          const isFirstTurn = sess.history.length === 0;
          if (isFirstTurn && sess.title === 'New LeanUI Session') {
            sess.title = deriveSessionTitle(text);
          }
          sess.updatedAt = new Date().toISOString();
          sess.history.push({ role: 'user', text, timestamp: sess.updatedAt });
          sess.abortController = new AbortController();
          const collectedUpdates: AcpSessionUpdateNotification[] = [];

          const forward = (update: AcpSessionUpdatePayload) => {
            this.emitUpdate(sess.sessionId, update, collectedUpdates, extraNotify);
          };

          if (isFirstTurn) {
            forward({ sessionUpdate: 'session_info_update', title: sess.title, updatedAt: sess.updatedAt, _meta: buildSessionMeta(sess) });
          }

          let lastToolCallId = 'tc_genui';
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
              maxTurns: sess.maxTurns,
              history: priorHistory
            },
            {
              signal: sess.abortController.signal,
              onPermissionRequest: this.onPermissionRequest
                ? async (perm): Promise<AgentApprovalDecision> => {
                    const outcome = await this.onPermissionRequest!({
                      sessionId: sess.sessionId,
                      toolCall: {
                        toolCallId: perm.requestId,
                        title: perm.toolName,
                        kind: 'edit',
                        rawInput: perm.args
                      },
                      options: [
                        { optionId: 'allow_once', name: 'Allow Once', kind: 'allow_once' },
                        { optionId: 'allow_always', name: 'Allow Session', kind: 'allow_always' },
                        { optionId: 'reject_once', name: 'Reject', kind: 'reject_once' }
                      ],
                      reason: perm.reason
                    });
                    if (outcome.outcome.outcome === 'selected') {
                      if (outcome.outcome.optionId === 'allow_always') return 'allow_session';
                      if (outcome.outcome.optionId === 'allow_once') return 'allow_once';
                    }
                    return 'deny';
                  }
                : undefined,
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
                  lastToolCallId = ev.call.id;
                  forward({
                    sessionUpdate: 'tool_call',
                    toolCallId: ev.call.id,
                    title: ev.call.name,
                    kind:
                      ev.call.name.startsWith('get_') ||
                      ev.call.name.startsWith('list_') ||
                      ev.call.name.startsWith('verify') ||
                      ev.call.name.startsWith('analyze') ||
                      ev.call.name.startsWith('search_') ||
                      ev.call.name.startsWith('describe_')
                        ? 'read'
                        : 'edit',
                    status: 'in_progress',
                    rawInput: ev.call.args
                  });
                } else if (ev.type === 'tool_result') {
                  lastToolCallId = ev.call.id;
                  const maybeGenUi = (ev.call.output as { genui?: unknown } | undefined)?.genui;
                  forward({
                    sessionUpdate: 'tool_call_update',
                    toolCallId: ev.call.id,
                    status: ev.call.ok ? 'completed' : 'failed',
                    rawOutput: ev.call.output,
                    ...(maybeGenUi ? { _meta: { genui: maybeGenUi } } : {})
                  });
                } else if (ev.type === 'genui') {
                  forward({
                    sessionUpdate: 'tool_call_update',
                    toolCallId: `${lastToolCallId}_genui_${ev.card.id}`,
                    status: 'completed',
                    rawOutput: { genui: ev.card },
                    _meta: { genui: ev.card }
                  });
                } else if (ev.type === 'message_delta') {
                  forward({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: ev.text } });
                }
              }
            }
          );

          sess.abortController = undefined;
          sess.updatedAt = new Date().toISOString();
          sess.history.push({ role: 'assistant', text: runRes.finalMessage, timestamp: sess.updatedAt });
          sess.cursor += 1;

          // Update context usage metrics & emit latest ACP usage_update / cursor_update / session_info_update
          const toolTokens = runRes.toolCalls.reduce(
            (sum, tc) => sum + estimateTokens(JSON.stringify(tc.args || {})) + Math.min(400, estimateTokens(JSON.stringify(tc.output || ''))),
            0
          );
          const turnTokens = estimateTokens(text) + estimateTokens(runRes.finalMessage) + toolTokens;
          sess.usage = {
            used: Math.min(sess.usage.size, sess.usage.used + turnTokens),
            size: getContextWindowForModel(sess.model)
          };

          forward({ sessionUpdate: 'usage_update', ...sess.usage });
          if (sess.protocolVersion >= 2) {
            forward({ sessionUpdate: 'cursor_update', cursor: sess.cursor, turnCount: sess.history.length });
          }
          forward({
            sessionUpdate: 'session_info_update',
            title: sess.title,
            updatedAt: sess.updatedAt,
            _meta: buildSessionMeta(sess)
          });

          return acpSuccess(id, {
            stopReason: runRes.stopReason,
            message: runRes.finalMessage,
            toolCallCount: runRes.toolCalls.length,
            solutionMutated: runRes.solutionMutated,
            usage: sess.usage,
            cursor: sess.cursor,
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
