import { escapeHtml, getAllModules, type LeanUISolution, type SpecGraph } from '@leanui/core';
import { syncActiveModuleToSolution, toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { showToast } from './dom.js';
import { renderGenUiCardElement, type GenUiCardPayload } from './genui-renderer.js';

interface McpInfoResponse {
  name: string;
  version: string;
  protocolVersion: string;
  endpoint: string;
  toolCount: number;
  resourceCount: number;
  promptCount: number;
  activeGraphTitle: string;
  activeNodeCount: number;
  activeSolutionName?: string;
  activeSolutionModules?: number;
}

interface McpToolPropSchema {
  type?: string;
  description?: string;
  enum?: string[];
  default?: unknown;
}

interface McpToolSchema {
  type?: string;
  required?: string[];
  properties?: Record<string, McpToolPropSchema>;
}

interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: McpToolSchema;
}

interface ProviderCatalogEntry {
  provider: string;
  label: string;
  authMode: 'none' | 'api_key' | 'subscription' | 'bearer';
  category: 'builtin' | 'api' | 'subscription' | 'acp';
  defaultModel: string;
  models: string[];
  supportsReasoning?: boolean;
  defaultReasoning?: string;
  description: string;
  envVarHint?: string;
  cliCommand?: string;
}

interface DetectedCliAgent {
  id: string;
  name: string;
  provider: string;
  command: string;
  installed: boolean;
  version?: string;
  authenticated?: boolean;
  authStatus?: string;
  acpCapable: boolean;
  authHint: string;
}

interface DiscoveredModelEntry {
  id: string;
  name: string;
  provider: string;
  description?: string;
  supportsReasoning?: boolean;
  reasoningEfforts?: string[];
  contextWindow?: number;
  isDefault?: boolean;
}

interface ModelDiscoveryResponse {
  ok: boolean;
  provider: string;
  source: 'live_api' | 'live_acp' | 'cli_detected' | 'builtin' | 'catalog';
  fetchedAt: string;
  models: DiscoveredModelEntry[];
  modes?: Array<{ id: string; name: string; description?: string }>;
  configOptions?: AcpConfigOption[];
  cliVersion?: string;
  warning?: string;
}

interface AcpOptionItem {
  id?: string;
  value?: string;
  modelId?: string;
  name: string;
  description?: string;
}

interface AcpConfigOption {
  id: string;
  name: string;
  description?: string;
  category?: string;
  type: 'select' | 'boolean';
  currentValue: string | boolean;
  options?: Array<{ value: string; name: string; description?: string }>;
}

interface AcpSessionSummaryItem {
  sessionId: string;
  cwd: string;
  title?: string;
  updatedAt?: string;
  mode?: string;
  model?: string;
  protocolVersion?: number;
  turns?: number;
  cursor?: number;
  usage?: { used: number; size: number };
  parentSessionId?: string;
  _meta?: {
    provider?: string;
    model?: string;
    modelId?: string;
    mode?: string;
    permissionMode?: string;
    reasoningEffort?: string;
    protocolVersion?: number;
    turns?: number;
    cursor?: number;
    usage?: { used: number; size: number };
    parentSessionId?: string;
  };
}

interface AcpAvailableCommandItem {
  name: string;
  description: string;
  input?: { hint: string };
}

interface AgentInfoResponse {
  acpProtocolVersion: number;
  acpLatestProtocolVersion?: number;
  acpSupportedVersions?: number[];
  acpSessionCapabilities?: Record<string, unknown>;
  acpAvailableCommands?: AcpAvailableCommandItem[];
  acpActiveSessions?: AcpSessionSummaryItem[];
  acpEndpoint: string;
  mcpToolCount: number;
  providers: ProviderCatalogEntry[];
  detectedAgents: DetectedCliAgent[];
  acpModes?: AcpOptionItem[];
  acpModels?: AcpOptionItem[];
  acpReasoningOptions?: AcpOptionItem[];
  acpApprovalOptions?: AcpOptionItem[];
  activeSolutionName: string;
  activeGraphTitle: string;
}

interface AgentToolCallRecord {
  id: string;
  name: string;
  args: Record<string, unknown>;
  ok?: boolean;
  output?: unknown;
  durationMs?: number;
}

type HarnessStreamEvent =
  | { type: 'run_started'; runId: string; provider: string; model: string; mode?: string; permissionMode?: string; reasoningEffort?: string }
  | { type: 'plan'; steps: Array<{ id: string; title: string; status: 'pending' | 'in_progress' | 'completed' | 'failed' }> }
  | { type: 'thought'; text: string }
  | { type: 'tool_call'; call: AgentToolCallRecord }
  | { type: 'tool_result'; call: AgentToolCallRecord }
  | { type: 'permission_request'; requestId: string; toolName: string; args: Record<string, unknown>; reason: string }
  | { type: 'message_delta'; text: string }
  | { type: 'genui'; card: GenUiCardPayload }
  | { type: 'usage_update'; used: number; size: number; sessionId?: string; cursor?: number }
  | { type: 'session_info'; sessionId: string; title?: string; updatedAt?: string; protocolVersion?: number }
  | { type: 'available_commands'; commands: AcpAvailableCommandItem[] }
  | { type: 'workspace_synced'; solutionName: string; activeGraphTitle: string; moduleCount: number; errorCount: number }
  | { type: 'completed'; stopReason: string; summary: string; toolCalls: AgentToolCallRecord[] }
  | { type: 'error'; message: string };

type ToolCategory = 'All' | 'Macro' | 'Solution' | 'Graph' | 'Templates' | 'Design' | 'Proofs' | 'Debug' | 'Data' | 'Build';

const TOOL_CATEGORIES: ToolCategory[] = ['All', 'Macro', 'Solution', 'Graph', 'Templates', 'Design', 'Proofs', 'Debug', 'Data', 'Build'];

const READ_ONLY_MCP_TOOLS = new Set([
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

const PREFS_KEY = 'leanui_agent_prefs_v1';

interface SavedAgentPrefs {
  provider: string;
  model: string;
  mode: string;
  reasoningEffort: string;
  permissionMode: string;
  autoSync: boolean;
  autoProve: boolean;
}

function loadPrefs(): Partial<SavedAgentPrefs> {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as Partial<SavedAgentPrefs>) : {};
  } catch {
    return {};
  }
}

function savePrefs(prefs: SavedAgentPrefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

function loadSessionSecret(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function saveSessionSecret(key: string, value: string): void {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function categorizeMcpTool(name: string): Exclude<ToolCategory, 'All'> {
  if (/^(build_viewmodel|build_view_ui|build_proof_suite|organize_solution|auto_fix_diagnostics|render_genui_card|get_architecture_guidelines|describe_node_kinds|search_solution)$/.test(name)) {
    return 'Macro';
  }
  if (/(solution|module|workflow|architecture|project_references)/.test(name)) return 'Solution';
  if (/(template)/.test(name)) return 'Templates';
  if (/(design|wcag|style|resource)/.test(name)) return 'Design';
  if (/(prove|proof|verify|lean)/.test(name)) return 'Proofs';
  if (/(debug|trace|state_machine|diff)/.test(name)) return 'Debug';
  if (/(data_)/.test(name)) return 'Data';
  if (/(build|generate|code)/.test(name)) return 'Build';
  return 'Graph';
}

const DEFAULT_TOOL_ARGS: Record<string, Record<string, unknown>> = {
  get_architecture_guidelines: { topic: 'all' },
  describe_node_kinds: { kinds: ['state', 'computed', 'action', 'button', 'stat'] },
  search_solution: { query: 'Dashboard', onlyErrors: false },
  organize_solution: { dryRun: true, autoLayoutModules: false },
  manage_project_references: { action: 'validate_dag' },
  auto_fix_diagnostics: { scope: 'solution', dryRun: true },
  render_genui_card: { kind: 'live_preview' },
  build_viewmodel: {
    createModule: true,
    name: 'MetricsStore',
    states: [
      { name: 'active', leanType: 'Nat', initValue: '20' },
      { name: 'cap', leanType: 'Nat', initValue: '100' }
    ],
    computeds: [{ name: 'headroom', expr: 'cap - active', leanType: 'Nat' }],
    actions: [{ name: 'AddLoad', expr: 'active = Math.min(cap, active + 5)' }],
    invariants: [{ name: 'bounded', expr: 'active <= cap' }]
  },
  build_view_ui: {
    createModule: false,
    tree: {
      kind: 'card',
      name: 'MetricsCard',
      children: [
        { kind: 'stat', name: 'ActiveStat', props: { label: 'Active' }, bind: { value: 'active' } },
        { kind: 'button', name: 'AddBtn', props: { label: '+5 Load' }, bind: { onClick: 'AddLoad' } }
      ]
    }
  },
  build_proof_suite: {
    theorems: [{ name: 'safety_holds', statement: 'True', tactics: 'trivial' }],
    verifyWithLean: false
  },
  manage_data_nodes: { action: 'create_source', name: 'OrdersApi', provider: 'rest', endpoint: 'https://api.example.com/orders' },
  manage_state_machine: {
    name: 'OrderFSM',
    states: ['Draft', 'Submitted', 'Approved'],
    initialState: 'Draft',
    transitions: [{ from: 'Draft', to: 'Submitted', event: 'Submit' }]
  },
  manage_module_contracts: { action: 'list_exports' },
  get_solution_overview: {},
  get_active_solution: {},
  verify_graph: {},
  verify_solution: {},
  prove_lean: { standalone: false },
  list_presets: {},
  list_ide_capabilities: {},
  trace_wiring: { nodeIds: ['st_power'] },
  apply_layout: { mode: 'grouped' },
  check_wcag_contrast: { fgHex: '#f8fafc', bgHex: '#0f172a' },
  generate_code: { target: 'lean' },
  scaffold_solution: { action: 'create_solution', templateId: 'mvvm_app', name: 'McpDemoApp' },
  build_solution_targets: { targets: ['lean', 'html', 'tsx'] },
  manage_design_system: { action: 'audit' },
  manage_control_template: { action: 'create', name: 'AgentPillButton', targetKind: 'button' },
  manage_lean_proof_nodes: { kind: 'lean_theorem', name: 'safe_bounds', statement: 'True', tactics: 'trivial' },
  run_debugger_session: { preset: 'counter', actions: ['Increment'], watches: ['count'], breakOnViolation: true }
};

const STARTER_CARDS: Array<{ icon: string; title: string; desc: string; prompt: string }> = [
  {
    icon: '✦',
    title: 'Interactive Feature Wizard',
    desc: 'Open GenUI form to configure View, ViewModel & proofs.',
    prompt: 'Open the interactive form wizard to configure app'
  },
  {
    icon: '⬡',
    title: 'Build View + ViewModel',
    desc: 'Macro-build wired ViewModel, WCAG UI & live preview.',
    prompt: 'Build a new ViewModel and View dashboard named TelemetryPanel and show live preview'
  },
  {
    icon: '⊞',
    title: 'Organize Projects & Folders',
    desc: 'Tidy canonical folders, validate DAG refs & map app.',
    prompt: 'Organize my solution folders, validate project references, and auto-layout modules'
  },
  {
    icon: 'λ',
    title: 'Author Lean 4 Proof Suite',
    desc: 'Add formal theorems, invariants & interactive matrix.',
    prompt: 'Add a Lean 4 theorem proof suite to the active module and verify all invariants'
  },
  {
    icon: '✓',
    title: 'Auto-Fix & WCAG Audit',
    desc: 'Repair contrast, labels & show live WCAG palette.',
    prompt: 'Run auto_fix_diagnostics and audit WCAG contrast across the solution'
  },
  {
    icon: '📖',
    title: 'Architecture Guidelines',
    desc: 'View best practices for Solutions, Views, Graphs & Proofs.',
    prompt: '/guidelines'
  }
];

const SLASH_COMMANDS: Array<{ cmd: string; desc: string }> = [
  { cmd: '/genui', desc: 'Toggle 1-Click GenUI Widget Gallery' },
  { cmd: '/full', desc: 'Full Autonomous + Full Auto' },
  { cmd: '/plan', desc: 'Plan Only (no writes)' },
  { cmd: '/wizard', desc: 'GenUI Interactive Feature Wizard' },
  { cmd: '/viewmodel', desc: 'Build a wired ViewModel store' },
  { cmd: '/view', desc: 'Build accessible View UI + Preview' },
  { cmd: '/proof', desc: 'Author Lean 4 proof suite' },
  { cmd: '/organize', desc: 'Organize folders & DAG refs' },
  { cmd: '/fix', desc: 'Auto-fix WCAG & diagnostics' },
  { cmd: '/preview', desc: 'Render inline GenUI Live Preview' },
  { cmd: '/guidelines', desc: 'Open Architecture Guidelines card' },
  { cmd: '/verify', desc: 'Verify Solution & invariants' },
  { cmd: '/prove', desc: 'Run real Lean 4 proofs' },
  { cmd: '/models', desc: 'Open live Model Picker' },
  { cmd: '/clear', desc: 'Start fresh conversation' }
];

const GENUI_GALLERY_ITEMS: Array<{ kind: GenUiCardPayload['kind']; icon: string; label: string; extra?: Record<string, unknown> }> = [
  { kind: 'live_preview', icon: '▶', label: 'Live UI' },
  { kind: 'viewmodel_workbench', icon: 'ƒ', label: 'ViewModel' },
  { kind: 'fsm_simulator', icon: '⇄', label: 'FSM' },
  { kind: 'proof_matrix', icon: 'λ', label: 'Proofs' },
  { kind: 'code_inspector', icon: '</>', label: 'Code' },
  { kind: 'trace_debugger', icon: '⌖', label: 'Trace' },
  { kind: 'control_template_showcase', icon: '❖', label: 'Templates' },
  { kind: 'data_explorer', icon: '⛁', label: 'Data' },
  { kind: 'solution_map', icon: '⊞', label: 'Solution Map' },
  { kind: 'wcag_palette', icon: '◐', label: 'WCAG' },
  { kind: 'diff_summary', icon: 'Δ', label: 'Diff', extra: { basePreset: 'counter' } },
  { kind: 'genui_spec_app', icon: '✦', label: 'GenUI App' }
];

const PROVIDER_SHORT_PILLS: Array<{ id: string; short: string }> = [
  { id: 'leanui_builtin', short: 'Built-In' },
  { id: 'gemini', short: 'Gemini' },
  { id: 'openai_codex', short: 'Codex API' },
  { id: 'claude', short: 'Claude' },
  { id: 'claude_code_sub', short: 'Claude Sub' },
  { id: 'codex_sub', short: 'Codex Sub' },
  { id: 'gemini_cli_sub', short: 'Gemini Sub' },
  { id: 'acp_local', short: 'ACP Local' },
  { id: 'acp_remote', short: 'ACP Remote' }
];

const MODES_META: Array<{ id: string; label: string; short: string }> = [
  { id: 'full', label: 'Full Autonomous', short: '⚡ Full' },
  { id: 'builder', label: 'Builder (Full IDE)', short: 'Builder' },
  { id: 'architect', label: 'Architect (Multi-View)', short: 'Architect' },
  { id: 'plan', label: 'Plan Only (No Writes)', short: 'Plan' },
  { id: 'verifier', label: 'Verifier (Prove & Audit)', short: 'Verify' },
  { id: 'debug', label: 'Debugger (Trace & Tests)', short: 'Debug' },
  { id: 'read_only', label: 'Read-Only (Inspect)', short: 'Read-Only' }
];

const REASONING_META: Array<{ value: string; label: string; short: string }> = [
  { value: 'off', label: 'Off (Direct)', short: 'Off' },
  { value: 'minimal', label: 'Minimal (~512t)', short: 'Min' },
  { value: 'low', label: 'Low (~2k)', short: 'Low' },
  { value: 'medium', label: 'Medium (~8k)', short: 'Med' },
  { value: 'high', label: 'High (~16k)', short: 'High' },
  { value: 'max', label: 'Max (Deep ~32k)', short: 'Max' }
];

const APPROVAL_META: Array<{ value: string; label: string; short: string }> = [
  { value: 'full_auto', label: 'Full Auto (Unrestricted)', short: 'Full Auto' },
  { value: 'auto', label: 'Auto (Safe Edits)', short: 'Safe Auto' },
  { value: 'ask_destructive', label: 'Ask on Destructive', short: 'Ask Del' },
  { value: 'ask', label: 'Ask Before Write', short: 'Ask All' },
  { value: 'plan_only', label: 'Plan Only (No Writes)', short: 'Plan Only' },
  { value: 'read_only', label: 'Read-Only Gate', short: 'Read-Only' }
];

const FALLBACK_PROVIDERS: ProviderCatalogEntry[] = [
  { provider: 'leanui_builtin', label: 'Built-In Architect', authMode: 'none', category: 'builtin', defaultModel: 'leanui-architect-v1', models: ['leanui-architect-v1', 'leanui-verifier-v1'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Deterministic offline LeanUI architect using all 84 MCP tools.' },
  { provider: 'gemini', label: 'Google Gemini API', authMode: 'api_key', category: 'api', defaultModel: 'gemini-3.5-flash', models: ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-pro'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Native Gemini function-calling with thinkingBudget.', envVarHint: 'GEMINI_API_KEY' },
  { provider: 'openai_codex', label: 'OpenAI / Codex API', authMode: 'api_key', category: 'api', defaultModel: 'gpt-6.2-sol', models: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6.1-sol'], supportsReasoning: true, defaultReasoning: 'medium', description: 'OpenAI/Codex function-calling with reasoning_effort.', envVarHint: 'OPENAI_API_KEY' },
  { provider: 'claude', label: 'Anthropic Claude API', authMode: 'api_key', category: 'api', defaultModel: 'claude-sonnet-5-5', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-haiku-5-5'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Anthropic Messages API with Extended Thinking.', envVarHint: 'ANTHROPIC_API_KEY' },
  { provider: 'claude_code_sub', label: 'Claude Code CLI', authMode: 'subscription', category: 'subscription', defaultModel: 'claude-sonnet-5-5', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-haiku-5-5', 'sonnet', 'opus', 'haiku'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local Claude Code CLI subscription.', cliCommand: 'claude' },
  { provider: 'codex_sub', label: 'OpenAI Codex CLI', authMode: 'subscription', category: 'subscription', defaultModel: 'gpt-6.2-sol', models: ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6.1-sol'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local OpenAI Codex CLI subscription.', cliCommand: 'codex' },
  { provider: 'gemini_cli_sub', label: 'Gemini CLI', authMode: 'subscription', category: 'subscription', defaultModel: 'auto', models: ['auto', 'gemini-3.5-flash', 'gemini-2.5-pro', 'gemini-3.1-flash-lite'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local Gemini CLI subscription.', cliCommand: 'gemini' },
  { provider: 'acp_local', label: 'Local ACP (STDIO)', authMode: 'none', category: 'acp', defaultModel: 'leanui_builtin:leanui-architect-v1', models: ['leanui_builtin:leanui-architect-v1', 'codex_sub:gpt-6.2-sol', 'claude_code_sub:claude-opus-5-5', 'gemini_cli_sub:gemini-3.5-flash'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local ACP v1/v2 STDIO agent.' },
  { provider: 'acp_remote', label: 'Remote ACP (HTTP/SSE)', authMode: 'bearer', category: 'acp', defaultModel: 'leanui_builtin:leanui-architect-v1', models: ['leanui_builtin:leanui-architect-v1', 'codex_sub:gpt-6.2-sol', 'claude_code_sub:claude-opus-5-5', 'gemini_cli_sub:gemini-3.5-flash'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Remote ACP v1/v2 Streamable HTTP + Bearer agent.' }
];

let mcpRpcId = 100;

async function callLocalMcp(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
  const res = await fetch('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++mcpRpcId, method, params })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function renderSimpleMarkdown(raw: string): string {
  const text = raw.trim();
  if (!text) return '';
  const blocks: string[] = [];
  const codeRegex = /```([\w-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  const formatInline = (s: string) =>
    escapeHtml(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');

  const formatProse = (chunk: string) => {
    const lines = chunk.split('\n');
    const out: string[] = [];
    let inUl = false;
    let inOl = false;
    const closeLists = () => {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
    };
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeLists();
        continue;
      }
      if (/^#{1,3}\s+/.test(trimmed)) {
        closeLists();
        const lvl = trimmed.startsWith('### ') ? 'h4' : trimmed.startsWith('## ') ? 'h3' : 'h2';
        out.push(`<${lvl} class="aiw-md-h">${formatInline(trimmed.replace(/^#{1,3}\s+/, ''))}</${lvl}>`);
      } else if (/^>\s+/.test(trimmed)) {
        closeLists();
        out.push(`<blockquote class="aiw-md-quote">${formatInline(trimmed.replace(/^>\s+/, ''))}</blockquote>`);
      } else if (/^[-*•]\s+/.test(trimmed)) {
        if (inOl) {
          out.push('</ol>');
          inOl = false;
        }
        if (!inUl) {
          out.push('<ul>');
          inUl = true;
        }
        out.push(`<li>${formatInline(trimmed.replace(/^[-*•]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(trimmed)) {
        if (inUl) {
          out.push('</ul>');
          inUl = false;
        }
        if (!inOl) {
          out.push('<ol>');
          inOl = true;
        }
        out.push(`<li>${formatInline(trimmed.replace(/^\d+\.\s+/, ''))}</li>`);
      } else {
        closeLists();
        out.push(`<p>${formatInline(trimmed)}</p>`);
      }
    }
    closeLists();
    return out.join('');
  };

  while ((match = codeRegex.exec(text)) !== null) {
    if (match.index > lastIdx) blocks.push(formatProse(text.slice(lastIdx, match.index)));
    const lang = (match[1] || 'code').trim();
    const codeText = match[2].trimEnd();
    blocks.push(
      `<div class="aiw-code-wrap"><div class="aiw-code-hdr"><span>${escapeHtml(lang)}</span><button type="button" class="aiw-code-copy" data-copy-code="1">Copy</button></div><pre><code>${escapeHtml(codeText)}</code></pre></div>`
    );
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) blocks.push(formatProse(text.slice(lastIdx)));
  return blocks.join('');
}

function providerShortLabel(providerId: string): string {
  return PROVIDER_SHORT_PILLS.find((p) => p.id === providerId)?.short || providerId;
}

export function initMcpPanel(
  state: StudioState,
  callbacks: StudioCallbacks,
  loadGraphFromMcp: (graph: SpecGraph) => void
): void {
  const host = document.getElementById('mcpPanelBody');
  if (!host) return;

  const saved = loadPrefs();
  let activeProvider = saved.provider || 'leanui_builtin';
  let activeModel = saved.model || 'leanui-architect-v1';
  let activeMode = saved.mode || 'builder';
  let activeReasoning = saved.reasoningEffort || 'medium';
  let activeApproval = saved.permissionMode || 'auto';
  let autoSync = saved.autoSync ?? true;
  let autoProve = saved.autoProve ?? false;
  let acpTransport: 'local_stdio' | 'remote_http' = 'remote_http';
  let acpProtocolVersion: 1 | 2 = 2;
  let acpActiveSessions: AcpSessionSummaryItem[] = [];
  let acpAvailableCommands: AcpAvailableCommandItem[] = [];
  let acpLatestUsage: { used: number; size: number } = { used: 0, size: 128000 };
  let mcpInputMode: 'form' | 'json' = 'form';
  let mcpAutoSync = true;
  let popoverFocusIdx = -1;
  const recentMcpCalls: string[] = [];

  const persistCurrentPrefs = () => {
    savePrefs({
      provider: activeProvider,
      model: activeModel,
      mode: activeMode,
      reasoningEffort: activeReasoning,
      permissionMode: activeApproval,
      autoSync,
      autoProve
    });
  };

  const stdioMcpSnippet = JSON.stringify(
    {
      mcpServers: {
        leanui: {
          command: 'node',
          args: ['packages/mcp-server/dist/stdio.js', '--lean-project', 'lean']
        }
      }
    },
    null,
    2
  );

  const acpStdioSnippet = JSON.stringify(
    {
      agent_servers: {
        leanui: {
          command: 'node',
          args: ['packages/agent-harness/dist/acp-stdio.js', '--lean-project', 'lean'],
          protocol: 'acp/v2',
          supportedProtocolVersions: [1, 2]
        }
      }
    },
    null,
    2
  );

  const acpRemoteSnippet = JSON.stringify(
    {
      endpoint: `${window.location.origin}/acp`,
      standaloneCommand: 'npm run acp:http',
      authHeader: 'Authorization: Bearer <YOUR_TOKEN>',
      streamHeader: 'Accept: text/event-stream, application/json',
      protocolVersion: 2,
      supportedProtocolVersions: [1, 2]
    },
    null,
    2
  );

  let providersCatalog: ProviderCatalogEntry[] = [...FALLBACK_PROVIDERS];
  const discoveredModelsByProvider = new Map<string, ModelDiscoveryResponse>();
  let acpModelsCatalog: DiscoveredModelEntry[] = FALLBACK_PROVIDERS.filter((p) => p.category !== 'acp').flatMap((p) =>
    p.models.map((m) => ({
      id: `${p.provider}:${m}`,
      name: `${providerShortLabel(p.provider)} — ${m}`,
      provider: p.provider,
      supportsReasoning: p.supportsReasoning
    }))
  );
  let allMcpTools: McpToolDescriptor[] = Object.keys(DEFAULT_TOOL_ARGS).map((name) => ({ name }));
  let selectedMcpCategory: ToolCategory = 'All';
  let selectedMcpToolName = 'get_solution_overview';
  let activeRunId: string | null = null;
  let activeAbortCtrl: AbortController | null = null;
  let pendingPermissionRequestId: string | null = null;
  let activeAcpHttpSessionId: string | null = null;
  let hasConversation = false;
  let conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }> = [];
  let attachDiagnostics = false;
  let attachActiveGraph = false;

  host.innerHTML = `
    <div class="aiw-root">
      <!-- COMPACT SINGLE-ROW HEADER -->
      <header class="aiw-header">
        <div class="aiw-header-left">
          <div class="aiw-tabs" role="tablist" aria-label="Agent Harness, MCP & ACP">
            <button type="button" class="aiw-tab active" data-mcp-tab="agent" role="tab" aria-selected="true">Agent</button>
            <button type="button" class="aiw-tab" data-mcp-tab="mcp" role="tab" aria-selected="false" id="mcpToolsTabBtn">MCP <span class="aiw-tab-count" id="mcpCountBadge">67</span></button>
            <button type="button" class="aiw-tab" data-mcp-tab="acp" role="tab" aria-selected="false">ACP <span class="aiw-tab-count" id="acpVerBadge">v2</span></button>
          </div>
          <span class="aiw-status-badge" id="mcpStatusPill" title="Live server connection status">
            <span class="aiw-status-dot"></span>
            <span id="mcpStatusText">Connecting…</span>
          </span>
        </div>
        <div class="aiw-header-right">
          <button type="button" class="aiw-icon-btn" id="aiwGenUiGalleryBtn" title="Open 1-Click GenUI Interactive Widget Gallery" aria-expanded="false">✦</button>
          <button type="button" class="aiw-icon-btn" id="aiwGuidelinesBtn" title="Open LeanUI Architecture & Graph Guidelines (GenUI)">📖</button>
          <button type="button" class="aiw-icon-btn" id="mcpPushSlnBtn" title="Push Studio Solution to live /mcp & /acp server">↑<span class="aiw-sync-lbl"> Push</span></button>
          <button type="button" class="aiw-icon-btn" id="mcpPullSlnBtn" title="Pull Solution changes from /mcp & /acp into Studio">↓<span class="aiw-sync-lbl"> Pull</span></button>
          <button type="button" class="aiw-icon-btn" id="aiwConnBtn" title="Connection, API Keys, ACP Endpoint & Proof Toggles" aria-expanded="false">⚙</button>
          <button type="button" class="aiw-icon-btn" id="aiwNewChatBtn" title="Start a fresh agent conversation">+</button>
        </div>
      </header>
      <div id="mcpLiveContextStrip" class="mcp-live-context-strip" aria-label="Live IDE Context Envelope"></div>

      <!-- TAB 1: STREAMLINED CHAT-FIRST AGENT HARNESS -->
      <section class="aiw-pane" id="agentTabPane" data-pane="agent">
        <!-- 1-Click GenUI Widget Gallery Bar (toggled via ✦ button or /genui) -->
        <div class="genui-gallery-bar" id="aiwGenUiGallery" hidden>
          <div class="genui-gallery-hdr">
            <span>✦ Live GenUI Widgets (Active Module &amp; Solution)</span>
            <button type="button" class="aiw-icon-btn" id="aiwCloseGenUiGalleryBtn" style="height:18px" aria-label="Close GenUI gallery">✕</button>
          </div>
          <div class="genui-gallery-chips">
            ${GENUI_GALLERY_ITEMS.map(
              (item, idx) =>
                `<button type="button" class="genui-action-chip" data-gallery-idx="${idx}"><span>${item.icon}</span><span>${escapeHtml(item.label)}</span></button>`
            ).join('')}
          </div>
        </div>

        <div class="aiw-feed scroller" id="agentFeed" aria-live="polite"></div>

        <!-- Interactive Permission Gate Sheet -->
        <div class="aiw-perm-sheet" id="agentPermBanner" hidden>
          <div class="aiw-perm-head">
            <span id="agentPermText">Approve mutating tool call?</span>
          </div>
          <pre class="aiw-tool-payload" id="agentPermArgs" style="max-height:80px"></pre>
          <div class="aiw-perm-actions">
            <button type="button" class="btn btn-sm btn-emerald" id="agentPermAllowBtn">✓ Allow Once</button>
            <button type="button" class="btn btn-sm btn-cyan" id="agentPermSessionBtn">✓✓ Allow Session</button>
            <button type="button" class="btn btn-sm btn-danger" id="agentPermDenyBtn">✕ Deny</button>
          </div>
        </div>

        <!-- Slash Commands & @Mention Quick Bar -->
        <div class="aiw-slash-bar" id="aiwSlashBar" hidden></div>

        <!-- Slim Connection & Auth Drawer -->
        <div class="aiw-conn-drawer scroller" id="aiwConnDrawer" hidden>
          <div class="aiw-settings-hdr">
            <span id="aiwConnTitle">Connection &amp; Options</span>
            <div style="display:flex;gap:4px">
              <button type="button" class="aiw-icon-btn" id="aiwConnRefreshModelsBtn" style="height:20px" title="Fetch current live models from provider">↻ Models</button>
              <button type="button" class="aiw-icon-btn" id="aiwCloseConnBtn" style="height:20px" aria-label="Close connection settings">✕</button>
            </div>
          </div>
          <div id="agentAuthBar"></div>
          <div class="aiw-toggles-row">
            <label class="aiw-toggle" title="Push Studio Solution before run and pull edits live into Canvas">
              <input type="checkbox" id="agentAutoSyncChk" ${autoSync ? 'checked' : ''} />
              <span>Auto-Sync Studio</span>
            </label>
            <label class="aiw-toggle" title="Run real Lean 4 theorem prover after edits">
              <input type="checkbox" id="agentAutoProveChk" ${autoProve ? 'checked' : ''} />
              <span>Auto-Prove Lean 4</span>
            </label>
          </div>
        </div>

        <!-- Two-Zone Streamlined Composer (Zero Orphan Wrapping!) -->
        <div class="aiw-composer-wrap">
          <form id="agentChatForm" class="aiw-composer">
            <div class="aiw-composer-top">
              <div class="aiw-composer-pills">
                <label for="agentModeSelect" class="aiw-sr-only">Agent Mode</label>
                <select id="agentModeSelect" class="aiw-inline-select" title="Agent Operating Mode">
                  ${MODES_META.map(
                    (m) =>
                      `<option value="${m.id}" ${m.id === activeMode ? 'selected' : ''}>${escapeHtml(m.short)}</option>`
                  ).join('')}
                </select>

                <label for="agentReasoningSelect" class="aiw-sr-only">Reasoning Effort</label>
                <select id="agentReasoningSelect" class="aiw-inline-select" title="Reasoning / Thinking Effort">
                  ${REASONING_META.map(
                    (r) =>
                      `<option value="${r.value}" ${r.value === activeReasoning ? 'selected' : ''}>🧠 ${escapeHtml(r.short)}</option>`
                  ).join('')}
                </select>

                <label for="agentPermSelect" class="aiw-sr-only">Approval Policy</label>
                <select id="agentPermSelect" class="aiw-inline-select" title="Tool Approval Policy">
                  ${APPROVAL_META.map(
                    (a) =>
                      `<option value="${a.value}" ${a.value === activeApproval ? 'selected' : ''}>${escapeHtml(a.short)}</option>`
                  ).join('')}
                </select>
              </div>
              <div style="display:flex;align-items:center;gap:3px;min-inline-size:0">
                <button type="button" class="aiw-ctx-toggle" id="aiwAttachDiagBtn" title="Attach active verification diagnostics to next turn">+Diag</button>
                <button type="button" class="aiw-ctx-toggle" id="aiwAttachGraphBtn" title="Attach active module node summary to next turn">+Graph</button>
                <span class="aiw-context-pill" id="aiwContextPill" title="Active Studio Solution context">⊞ ${escapeHtml(state.solution.name)}</span>
              </div>
            </div>

            <label for="agentPromptInput" class="aiw-sr-only">Message coding agent</label>
            <textarea
              id="agentPromptInput"
              class="aiw-composer-input"
              placeholder="Ask anything, / commands, or @module… (Enter to send)"
            ></textarea>

            <div class="aiw-composer-bar">
              <button
                type="button"
                class="aiw-model-trigger"
                id="aiwModelTriggerBtn"
                popovertarget="aiwModelPopover"
                title="Switch Provider &amp; Live Models"
              >
                <span class="aiw-model-trigger-txt" id="aiwModelTriggerTxt">Built-In</span>
                <span aria-hidden="true">▾</span>
              </button>

              <div class="aiw-composer-right">
                <button type="button" class="aiw-stop-btn" id="agentStopBtn" hidden>⏹ Stop</button>
                <button type="submit" class="aiw-send-btn" id="agentRunBtn">▶ Send</button>
              </div>
            </div>
          </form>
        </div>

        <!-- Top-Layer Searchable Model & Provider Popover (with ↑/↓/Enter keyboard nav) -->
        <div id="aiwModelPopover" popover="auto" class="aiw-model-popover">
          <div class="aiw-pop-head">
            <div class="aiw-pop-providers" id="aiwPopProviders">
              ${PROVIDER_SHORT_PILLS.map(
                (p) =>
                  `<button type="button" class="aiw-prov-chip ${p.id === activeProvider ? 'active' : ''}" data-pop-prov="${p.id}">${escapeHtml(p.short)}</button>`
              ).join('')}
            </div>
            <div class="aiw-pop-search-row">
              <label for="aiwModelSearchInput" class="aiw-sr-only">Filter models</label>
              <input id="aiwModelSearchInput" class="input-ctrl mono" placeholder="Search current models (↑/↓/Enter)…" />
              <button type="button" class="aiw-icon-btn" id="aiwPopRefreshBtn" title="Fetch current live models from provider">↻</button>
            </div>
            <div class="aiw-pop-status-row">
              <span id="aiwPopStatusText">Curated catalog</span>
              <span class="aiw-source-pill" id="aiwPopSourcePill">catalog</span>
            </div>
          </div>
          <div class="aiw-pop-list scroller" id="aiwPopModelList"></div>
          <div class="aiw-pop-footer">
            <label for="aiwCustomModelInput" class="aiw-sr-only">Custom model ID</label>
            <input id="aiwCustomModelInput" class="input-ctrl mono" placeholder="Custom model ID…" style="font-size:10.5px;padding:4px 7px" />
            <button type="button" class="aiw-icon-btn" id="aiwApplyCustomModelBtn">Use</button>
          </div>
        </div>
      </section>

      <!-- TAB 2: 54-TOOL MCP EXPLORER & AUTO-FORM / JSON WORKBENCH -->
      <section class="aiw-pane" id="mcpTabPane" data-pane="mcp" hidden>
        <div class="aiw-mcp-wrap">
          <div class="aiw-mcp-toolbar">
            <div class="aiw-mcp-search-row">
              <label for="mcpToolFilter" class="aiw-sr-only">Search MCP tools</label>
              <input id="mcpToolFilter" class="input-ctrl mono" placeholder="Search 84 MCP tools…" />
            </div>
            <div class="aiw-cat-strip" id="mcpCatStrip" role="group" aria-label="Filter MCP tools by category"></div>
            <div class="aiw-mcp-narrow-picker">
              <label for="mcpToolSelect" class="aiw-sr-only">Select MCP tool</label>
              <select id="mcpToolSelect" class="select-ctrl mono" aria-label="Select MCP Tool"></select>
            </div>
          </div>

          <div class="aiw-mcp-split">
            <div class="aiw-mcp-list scroller" id="mcpToolList" role="listbox" aria-label="MCP Tools"></div>
            <div class="aiw-mcp-detail scroller">
              <div class="aiw-recent-strip" id="mcpRecentStrip" hidden></div>
              <div class="aiw-mcp-detail-head">
                <span class="aiw-mcp-detail-title" id="mcpActiveToolTitle">get_solution_overview</span>
                <div style="display:flex;gap:4px;align-items:center">
                  <div class="aiw-seg" role="group" aria-label="Arguments editor mode">
                    <button type="button" class="aiw-seg-btn active" data-mcp-mode="form">Form</button>
                    <button type="button" class="aiw-seg-btn" data-mcp-mode="json">JSON</button>
                  </div>
                  <button type="button" class="aiw-icon-btn" id="mcpResetArgsBtn" title="Reset example arguments">↺</button>
                  <button type="button" class="aiw-send-btn" id="mcpRunToolBtn">▶ Run</button>
                </div>
              </div>
              <div class="aiw-mcp-detail-desc" id="mcpToolDesc">Select any of the 54 LeanUI MCP tools to configure parameters and invoke live JSON-RPC 2.0.</div>

              <div class="aiw-mcp-form" id="mcpDynamicForm"></div>

              <label for="mcpArgsInput" class="aiw-sr-only">MCP Tool Arguments JSON</label>
              <textarea id="mcpArgsInput" class="aiw-json-editor" spellcheck="false" hidden>{}</textarea>

              <div class="aiw-output-box">
                <div class="aiw-output-bar">
                  <span id="mcpOutputStatus">Response</span>
                  <div style="display:flex;gap:5px;align-items:center">
                    <label class="aiw-toggle" style="font-size:10px" title="Auto-pull Solution into Studio after mutating MCP calls">
                      <input type="checkbox" id="mcpAutoSyncChk" checked />
                      <span>Sync</span>
                    </label>
                    <button type="button" class="aiw-icon-btn" id="mcpCopyOutBtn" style="height:20px">Copy</button>
                  </div>
                </div>
                <pre id="mcpOutputPre" class="aiw-code-pre scroller">Click "▶ Run" to invoke this tool against the shared live server.</pre>
              </div>

              <details class="aiw-disclosure">
                <summary><span>Client Config &amp; Active Graph Sync</span><span>▾</span></summary>
                <div class="aiw-disclosure-body">
                  <div style="display:flex;gap:5px;flex-wrap:wrap">
                    <button type="button" class="aiw-icon-btn" id="mcpPushBtn">↑ Push Graph Only</button>
                    <button type="button" class="aiw-icon-btn" id="mcpPullBtn">↓ Pull Graph Only</button>
                    <button type="button" class="aiw-icon-btn" id="mcpCopyCfgBtn">⧉ Copy STDIO Config</button>
                  </div>
                  <pre class="aiw-code-pre scroller" style="max-height:130px">${escapeHtml(stdioMcpSnippet)}</pre>
                </div>
              </details>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB 3: STREAMLINED ACP v1/v2 LATEST LOCAL & REMOTE HUB -->
      <section class="aiw-pane" id="acpTabPane" data-pane="acp" hidden>
        <div class="aiw-acp-scroll scroller">
          <div class="aiw-acp-stats">
            <div class="aiw-stat-card">
              <span class="aiw-stat-lbl">Protocol</span>
              <span class="aiw-stat-val" id="acpStatProto">ACP v2</span>
            </div>
            <div class="aiw-stat-card">
              <span class="aiw-stat-lbl">Live Models</span>
              <span class="aiw-stat-val" id="acpStatModels">${acpModelsCatalog.length}</span>
            </div>
            <div class="aiw-stat-card">
              <span class="aiw-stat-lbl">Bridge</span>
              <span class="aiw-stat-val" id="acpStatTools">84 MCP</span>
            </div>
          </div>

          <div class="aiw-acp-caps" id="acpCapsStrip" aria-label="Negotiated ACP Capabilities">
            <span class="aiw-cap-pill active">v1/v2 Negotiate</span>
            <span class="aiw-cap-pill active">session/list</span>
            <span class="aiw-cap-pill active">session/fork</span>
            <span class="aiw-cap-pill active">session/resume</span>
            <span class="aiw-cap-pill active">session/close</span>
            <span class="aiw-cap-pill active">boolean config</span>
            <span class="aiw-cap-pill active">HTTP SSE</span>
          </div>

          <!-- STREAMLINED TRANSPORT & PROTOCOL SWITCHER + LIVE ACP SESSION -->
          <div class="aiw-section">
            <div class="aiw-section-hdr">
              <span>ACP Session &amp; Live Config</span>
              <span class="aiw-mode-chip" id="acpSessionBadge">ready</span>
            </div>
            <div class="aiw-handshake-card">
              <div class="aiw-handshake-row">
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
                  <div class="aiw-seg" role="group" aria-label="ACP Transport">
                    <button type="button" class="aiw-seg-btn" data-acp-transport="local_stdio">STDIO</button>
                    <button type="button" class="aiw-seg-btn active" data-acp-transport="remote_http">HTTP/SSE</button>
                  </div>
                  <div class="aiw-seg" role="group" aria-label="ACP Protocol Version">
                    <button type="button" class="aiw-seg-btn active" data-acp-ver="2">v2 Latest</button>
                    <button type="button" class="aiw-seg-btn" data-acp-ver="1">v1 Stable</button>
                  </div>
                </div>
                <div style="display:flex;gap:4px">
                  <button type="button" class="aiw-send-btn" id="acpConnectBtn">⚡ Connect</button>
                  <button type="button" class="aiw-icon-btn" id="acpFetchModelsBtn" style="height:25px" title="Fetch current live models from ACP server">↻</button>
                  <button type="button" class="aiw-icon-btn" id="acpApplyToChatBtn" style="height:25px;padding:0 8px">Chat →</button>
                </div>
              </div>

              <div class="aiw-settings-grid">
                <label class="aiw-field full">
                  <span>ACP Model (<code>session/set_model</code>)</span>
                  <select id="acpCfgModelSelect" class="select-ctrl mono" aria-label="ACP Session Model"></select>
                </label>
                <label class="aiw-field">
                  <span>Mode</span>
                  <select id="acpCfgModeSelect" class="select-ctrl" aria-label="ACP Session Mode">
                    ${MODES_META.map((m) => `<option value="${m.id}" ${m.id === 'full' ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
                  </select>
                </label>
                <label class="aiw-field">
                  <span>Reasoning</span>
                  <select id="acpCfgReasoningSelect" class="select-ctrl" aria-label="ACP Reasoning Effort">
                    ${REASONING_META.map((r) => `<option value="${r.value}" ${r.value === 'high' ? 'selected' : ''}>${escapeHtml(r.label)}</option>`).join('')}
                  </select>
                </label>
                <label class="aiw-field">
                  <span>Approval</span>
                  <select id="acpCfgApprovalSelect" class="select-ctrl" aria-label="ACP Approval Policy">
                    ${APPROVAL_META.map((a) => `<option value="${a.value}" ${a.value === 'full_auto' ? 'selected' : ''}>${escapeHtml(a.label)}</option>`).join('')}
                  </select>
                </label>
                <label class="aiw-field">
                  <span>Auto-Prove Lean 4</span>
                  <select id="acpCfgProveSelect" class="select-ctrl" aria-label="ACP Auto Prove Lean">
                    <option value="false">Off</option>
                    <option value="true">On (Real Lean 4)</option>
                  </select>
                </label>
              </div>

              <!-- Live Context Usage Meter (usage_update) -->
              <div class="aiw-usage-bar-wrap" id="acpUsageMeter">
                <div class="aiw-usage-head">
                  <span>Context Usage (<code>usage_update</code>)</span>
                  <span id="acpUsageLabel" class="mono">0 / 128k tokens</span>
                </div>
                <div class="aiw-usage-track">
                  <div class="aiw-usage-fill" id="acpUsageFill" style="width:0%"></div>
                </div>
              </div>

              <div id="acpHandshakeSummary" class="aiw-handshake-result">Click Connect to negotiate ACP v2 (Latest) and sync models, sessions &amp; configOptions.</div>
              <details class="aiw-disclosure" id="acpRawDetails">
                <summary><span>Raw ACP JSON-RPC Payload</span><span>▾</span></summary>
                <div class="aiw-disclosure-body" style="padding:0">
                  <pre id="acpHandshakeOut" class="aiw-code-pre scroller" style="max-height:150px">No handshake run yet.</pre>
                </div>
              </details>
            </div>
          </div>

          <!-- LIVE ACP SESSION LIFECYCLE MANAGER (session/list, resume, fork, close) -->
          <div class="aiw-section">
            <div class="aiw-section-hdr">
              <span>Active ACP Sessions (<span id="acpSessionCount">0</span>)</span>
              <button type="button" class="aiw-icon-btn" id="acpRefreshSessionsBtn" style="height:20px">↻ Refresh</button>
            </div>
            <div id="acpSessionList" class="aiw-session-list">
              <div class="aiw-handshake-result">No active ACP sessions yet — click <strong>⚡ Connect</strong> above to create one.</div>
            </div>
          </div>

          <!-- AVAILABLE SLASH COMMANDS (available_commands_update) -->
          <div class="aiw-section" id="acpCommandsSection">
            <div class="aiw-section-hdr">
              <span>ACP Advertised Commands (<code>available_commands_update</code>)</span>
            </div>
            <div id="acpCommandsStrip" class="aiw-cmd-strip"></div>
          </div>

          <div class="aiw-section">
            <div class="aiw-section-hdr">
              <span>Local Subscription &amp; Coding Agents</span>
              <button type="button" class="aiw-icon-btn" id="acpRescanBtn" style="height:20px">↻ Rescan</button>
            </div>
            <div id="acpDetectedList" class="aiw-agent-cards">
              <div class="aiw-handshake-result">Scanning local PATH…</div>
            </div>
          </div>

          <div class="aiw-section">
            <div class="aiw-section-hdr"><span>Server Integration Configs</span></div>
            <details class="aiw-disclosure">
              <summary><span>Zed / JetBrains Local STDIO Config</span><span>▾</span></summary>
              <div class="aiw-disclosure-body">
                <div><button type="button" class="aiw-icon-btn" id="acpCopyStdioBtn">⧉ Copy STDIO JSON</button></div>
                <pre class="aiw-code-pre scroller" style="max-height:125px">${escapeHtml(acpStdioSnippet)}</pre>
              </div>
            </details>
            <details class="aiw-disclosure">
              <summary><span>Remote HTTP/SSE + Bearer Endpoint Config</span><span>▾</span></summary>
              <div class="aiw-disclosure-body">
                <div><button type="button" class="aiw-icon-btn" id="acpCopyHttpBtn">⧉ Copy HTTP JSON</button></div>
                <pre class="aiw-code-pre scroller" style="max-height:115px">${escapeHtml(acpRemoteSnippet)}</pre>
              </div>
            </details>
          </div>
        </div>
      </section>
    </div>
  `;

  // DOM References
  const statusPill = host.querySelector<HTMLElement>('#mcpStatusPill')!;
  const statusText = host.querySelector<HTMLElement>('#mcpStatusText')!;
  const mcpCountBadge = host.querySelector<HTMLElement>('#mcpCountBadge')!;
  const acpVerBadge = host.querySelector<HTMLElement>('#acpVerBadge')!;
  const tabBtns = host.querySelectorAll<HTMLButtonElement>('[data-mcp-tab]');
  const panes = host.querySelectorAll<HTMLElement>('[data-pane]');
  const connBtn = host.querySelector<HTMLButtonElement>('#aiwConnBtn')!;
  const connDrawer = host.querySelector<HTMLElement>('#aiwConnDrawer')!;
  const connTitle = host.querySelector<HTMLElement>('#aiwConnTitle')!;
  const closeConnBtn = host.querySelector<HTMLButtonElement>('#aiwCloseConnBtn')!;
  const connRefreshModelsBtn = host.querySelector<HTMLButtonElement>('#aiwConnRefreshModelsBtn')!;
  const newChatBtn = host.querySelector<HTMLButtonElement>('#aiwNewChatBtn')!;

  // Agent elements
  const feedEl = host.querySelector<HTMLElement>('#agentFeed')!;
  const chatForm = host.querySelector<HTMLFormElement>('#agentChatForm')!;
  const contextPill = host.querySelector<HTMLElement>('#aiwContextPill')!;
  const slashBar = host.querySelector<HTMLElement>('#aiwSlashBar')!;
  const modelTriggerBtn = host.querySelector<HTMLButtonElement>('#aiwModelTriggerBtn')!;
  const modelTriggerTxt = host.querySelector<HTMLElement>('#aiwModelTriggerTxt')!;
  const modelPopover = host.querySelector<HTMLElement>('#aiwModelPopover')!;
  const popProvidersEl = host.querySelector<HTMLElement>('#aiwPopProviders')!;
  const popSearchInput = host.querySelector<HTMLInputElement>('#aiwModelSearchInput')!;
  const popRefreshBtn = host.querySelector<HTMLButtonElement>('#aiwPopRefreshBtn')!;
  const popStatusText = host.querySelector<HTMLElement>('#aiwPopStatusText')!;
  const popSourcePill = host.querySelector<HTMLElement>('#aiwPopSourcePill')!;
  const popModelList = host.querySelector<HTMLElement>('#aiwPopModelList')!;
  const customModelInput = host.querySelector<HTMLInputElement>('#aiwCustomModelInput')!;
  const applyCustomModelBtn = host.querySelector<HTMLButtonElement>('#aiwApplyCustomModelBtn')!;
  const modeSelect = host.querySelector<HTMLSelectElement>('#agentModeSelect')!;
  const reasoningSelect = host.querySelector<HTMLSelectElement>('#agentReasoningSelect')!;
  const permSelect = host.querySelector<HTMLSelectElement>('#agentPermSelect')!;
  const autoProveChk = host.querySelector<HTMLInputElement>('#agentAutoProveChk')!;
  const autoSyncChk = host.querySelector<HTMLInputElement>('#agentAutoSyncChk')!;
  const authBar = host.querySelector<HTMLElement>('#agentAuthBar')!;
  const promptInput = host.querySelector<HTMLTextAreaElement>('#agentPromptInput')!;
  const runBtn = host.querySelector<HTMLButtonElement>('#agentRunBtn')!;
  const stopBtn = host.querySelector<HTMLButtonElement>('#agentStopBtn')!;
  const permBanner = host.querySelector<HTMLElement>('#agentPermBanner')!;
  const permText = host.querySelector<HTMLElement>('#agentPermText')!;
  const permArgs = host.querySelector<HTMLElement>('#agentPermArgs')!;
  const permAllowBtn = host.querySelector<HTMLButtonElement>('#agentPermAllowBtn')!;
  const permSessionBtn = host.querySelector<HTMLButtonElement>('#agentPermSessionBtn')!;
  const permDenyBtn = host.querySelector<HTMLButtonElement>('#agentPermDenyBtn')!;

  // MCP elements
  const toolFilter = host.querySelector<HTMLInputElement>('#mcpToolFilter')!;
  const toolSelect = host.querySelector<HTMLSelectElement>('#mcpToolSelect')!;
  const catStrip = host.querySelector<HTMLElement>('#mcpCatStrip')!;
  const toolListEl = host.querySelector<HTMLElement>('#mcpToolList')!;
  const recentStrip = host.querySelector<HTMLElement>('#mcpRecentStrip')!;
  const activeToolTitle = host.querySelector<HTMLElement>('#mcpActiveToolTitle')!;
  const toolDesc = host.querySelector<HTMLElement>('#mcpToolDesc')!;
  const dynamicForm = host.querySelector<HTMLElement>('#mcpDynamicForm')!;
  const argsInput = host.querySelector<HTMLTextAreaElement>('#mcpArgsInput')!;
  const outputPre = host.querySelector<HTMLElement>('#mcpOutputPre')!;
  const outputStatus = host.querySelector<HTMLElement>('#mcpOutputStatus')!;
  const mcpAutoSyncChk = host.querySelector<HTMLInputElement>('#mcpAutoSyncChk')!;
  const mcpModeBtns = host.querySelectorAll<HTMLButtonElement>('[data-mcp-mode]');

  // ACP elements
  const detectedList = host.querySelector<HTMLElement>('#acpDetectedList')!;
  const handshakeSummary = host.querySelector<HTMLElement>('#acpHandshakeSummary')!;
  const handshakeOut = host.querySelector<HTMLElement>('#acpHandshakeOut')!;
  const acpRawDetails = host.querySelector<HTMLDetailsElement>('#acpRawDetails')!;
  const acpStatProto = host.querySelector<HTMLElement>('#acpStatProto')!;
  const acpStatModels = host.querySelector<HTMLElement>('#acpStatModels')!;
  const acpStatTools = host.querySelector<HTMLElement>('#acpStatTools')!;
  const acpSessionBadge = host.querySelector<HTMLElement>('#acpSessionBadge')!;
  const acpCfgModelSelect = host.querySelector<HTMLSelectElement>('#acpCfgModelSelect')!;
  const acpCfgModeSelect = host.querySelector<HTMLSelectElement>('#acpCfgModeSelect')!;
  const acpCfgReasoningSelect = host.querySelector<HTMLSelectElement>('#acpCfgReasoningSelect')!;
  const acpCfgApprovalSelect = host.querySelector<HTMLSelectElement>('#acpCfgApprovalSelect')!;
  const acpCfgProveSelect = host.querySelector<HTMLSelectElement>('#acpCfgProveSelect')!;
  const acpTransportBtns = host.querySelectorAll<HTMLButtonElement>('[data-acp-transport]');
  const acpVerBtns = host.querySelectorAll<HTMLButtonElement>('[data-acp-ver]');
  const acpUsageLabel = host.querySelector<HTMLElement>('#acpUsageLabel')!;
  const acpUsageFill = host.querySelector<HTMLElement>('#acpUsageFill')!;
  const acpSessionCount = host.querySelector<HTMLElement>('#acpSessionCount')!;
  const acpSessionListEl = host.querySelector<HTMLElement>('#acpSessionList')!;
  const acpCommandsStrip = host.querySelector<HTMLElement>('#acpCommandsStrip')!;

  const refreshContextBadge = () => {
    const slnName = state.solution?.name || 'Solution';
    const modTitle = state.appTitle || '';
    contextPill.textContent = modTitle ? `⊞ ${slnName} · ${modTitle}` : `⊞ ${slnName}`;
    contextPill.title = `Active Studio context: ${slnName}${modTitle ? ` / ${modTitle}` : ''}`;
  };
  refreshContextBadge();

  // Fallback popover positioning when CSS Anchor Positioning is unavailable
  modelPopover.addEventListener('beforetoggle', (e) => {
    const toggleEv = e as ToggleEvent;
    if (toggleEv.newState !== 'open') return;
    popoverFocusIdx = -1;
    if (!CSS.supports('position-area: block-start')) {
      const rect = modelTriggerBtn.getBoundingClientRect();
      const popW = Math.min(350, window.innerWidth - 24);
      const rightAlignedLeft = rect.right - popW;
      const left = Math.max(12, Math.min(rightAlignedLeft, window.innerWidth - popW - 12));
      modelPopover.style.position = 'fixed';
      modelPopover.style.left = `${left}px`;
      modelPopover.style.bottom = `${Math.max(12, window.innerHeight - rect.top + 8)}px`;
      modelPopover.style.top = 'auto';
      modelPopover.style.margin = '0';
    }
    requestAnimationFrame(() => popSearchInput.focus());
  });

  const openModelPopover = () => {
    try {
      (modelPopover as HTMLElement & { showPopover?: () => void }).showPopover?.();
    } catch {
      // ignore
    }
  };

  const closeModelPopover = () => {
    try {
      (modelPopover as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    } catch {
      // ignore
    }
  };

  // Tab switching
  const activateTab = (tabId: 'agent' | 'mcp' | 'acp') => {
    tabBtns.forEach((b) => {
      const isActive = b.dataset.mcpTab === tabId;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    panes.forEach((p) => {
      p.hidden = p.dataset.pane !== tabId;
    });
    newChatBtn.hidden = tabId !== 'agent';
    connBtn.hidden = tabId !== 'agent';
  };
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => activateTab((btn.dataset.mcpTab as 'agent' | 'mcp' | 'acp') || 'agent'));
  });

  // Slim connection drawer toggle
  const setConnOpen = (open: boolean) => {
    connDrawer.hidden = !open;
    connBtn.classList.toggle('active', open);
    connBtn.setAttribute('aria-expanded', String(open));
  };
  connBtn.addEventListener('click', () => setConnOpen(connDrawer.hidden));
  closeConnBtn.addEventListener('click', () => setConnOpen(false));

  const updateTriggerDisplay = () => {
    const compactMod = activeModel.includes(':') ? activeModel.split(':')[1] : activeModel;
    const provLbl = providerShortLabel(activeProvider);
    modelTriggerTxt.textContent =
      activeProvider === 'leanui_builtin' ? `${provLbl} · ${compactMod}` : `${provLbl} · ${compactMod}`;
    modelTriggerBtn.title = `${provLbl} — ${activeModel} (click to switch provider & live models)`;

    const meta = providersCatalog.find((p) => p.provider === activeProvider);
    const needsKey =
      meta?.category === 'api' && !loadSessionSecret(`leanui_key_${activeProvider}`) && !loadSessionSecret(`leanui_base_${activeProvider}`);
    connBtn.classList.toggle('needs-auth', Boolean(needsKey));
    refreshContextBadge();
    persistCurrentPrefs();
  };

  // =========================================================================
  // LIVE MODEL DISCOVERY + KEYBOARD-NAVIGABLE POPOVER
  // =========================================================================
  const getModelsForProvider = (provId: string): DiscoveredModelEntry[] => {
    const cached = discoveredModelsByProvider.get(provId);
    if (cached?.models?.length) return cached.models;
    if (provId === 'acp_local' || provId === 'acp_remote') return acpModelsCatalog;
    const meta = providersCatalog.find((p) => p.provider === provId) ?? FALLBACK_PROVIDERS.find((p) => p.provider === provId);
    return (meta?.models ?? []).map((m) => ({
      id: m,
      name: m,
      provider: provId,
      supportsReasoning: meta?.supportsReasoning,
      description: meta?.description
    }));
  };

  const pickModelAndClose = (modelId: string) => {
    activeModel = modelId;
    popoverFocusIdx = -1;
    updateTriggerDisplay();
    renderModelPopoverList();
    closeModelPopover();
    promptInput.focus();
  };

  const renderModelPopoverList = () => {
    const provId = activeProvider;
    popProvidersEl.querySelectorAll<HTMLButtonElement>('[data-pop-prov]').forEach((b) => {
      b.classList.toggle('active', b.dataset.popProv === provId);
    });

    const disc = discoveredModelsByProvider.get(provId);
    const models = getModelsForProvider(provId);
    const q = popSearchInput.value.trim().toLowerCase();
    const filtered = q
      ? models.filter(
          (m) =>
            m.id.toLowerCase().includes(q) ||
            m.name.toLowerCase().includes(q) ||
            (m.description ?? '').toLowerCase().includes(q)
        )
      : models;

    if (disc) {
      const isLive = disc.source === 'live_api' || disc.source === 'live_acp';
      popSourcePill.className = `aiw-source-pill ${isLive ? 'live' : ''}`;
      popSourcePill.textContent =
        disc.source === 'live_api'
          ? '● Live API'
          : disc.source === 'live_acp'
            ? '● Live ACP'
            : disc.source === 'cli_detected'
              ? `● CLI ${disc.cliVersion?.split(' ')[0] || ''}`.trim()
              : disc.source === 'builtin'
                ? 'Built-In'
                : 'Catalog';
      popStatusText.textContent = disc.warning
        ? disc.warning
        : `${models.length} model${models.length === 1 ? '' : 's'} available`;
    } else {
      popSourcePill.className = 'aiw-source-pill';
      popSourcePill.textContent = 'Catalog';
      popStatusText.textContent = `${models.length} models · click ↻ to fetch live`;
    }

    if (popoverFocusIdx >= filtered.length) popoverFocusIdx = filtered.length - 1;

    popModelList.innerHTML = filtered.length
      ? filtered
          .map((m, i) => {
            const isActive = m.id === activeModel;
            const isKbd = i === popoverFocusIdx;
            const ctxBadge =
              typeof m.contextWindow === 'number' && m.contextWindow > 0
                ? m.contextWindow >= 1_000_000
                  ? `${Math.round(m.contextWindow / 100_000) / 10}M`
                  : `${Math.round(m.contextWindow / 1000)}k`
                : '';
            const subLine =
              m.name && m.name !== m.id ? m.name : m.description ? m.description.slice(0, 64) : '';
            return `
              <button type="button" class="aiw-model-opt ${isActive ? 'active' : ''} ${isKbd ? 'kbd-focus' : ''}" data-pick-model="${escapeHtml(m.id)}">
                <span class="aiw-model-opt-main">
                  <span class="aiw-model-opt-id">${escapeHtml(m.id)}</span>
                  ${subLine ? `<span class="aiw-model-opt-desc">${escapeHtml(subLine)}</span>` : ''}
                </span>
                <span class="aiw-model-opt-right">
                  ${ctxBadge ? `<span style="font-size:9px;opacity:0.75">${ctxBadge}</span>` : ''}
                  ${m.supportsReasoning ? '<span title="Supports reasoning / thinking">🧠</span>' : ''}
                  ${isActive ? '<span>✓</span>' : ''}
                </span>
              </button>
            `;
          })
          .join('')
      : '<div style="padding:10px;font-size:11px;color:var(--text-muted)">No models match search.</div>';

    popModelList.querySelectorAll<HTMLButtonElement>('[data-pick-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.pickModel) {
          pickModelAndClose(btn.dataset.pickModel);
        }
      });
    });

    if (popoverFocusIdx >= 0) {
      const kbdEl = popModelList.querySelector<HTMLElement>('.kbd-focus');
      kbdEl?.scrollIntoView({ block: 'nearest' });
    }
  };

  const handlePopoverNavKey = (e: KeyboardEvent) => {
    if (e.target === customModelInput) return;
    const items = popModelList.querySelectorAll<HTMLButtonElement>('[data-pick-model]');
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      popoverFocusIdx = (popoverFocusIdx + 1) % items.length;
      renderModelPopoverList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      popoverFocusIdx = popoverFocusIdx <= 0 ? items.length - 1 : popoverFocusIdx - 1;
      renderModelPopoverList();
    } else if (e.key === 'Enter' && (e.target === popSearchInput || popoverFocusIdx >= 0)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.isComposing || e.keyCode === 229) return;
      const target = items[popoverFocusIdx >= 0 ? popoverFocusIdx : 0];
      const pickedId = target?.dataset.pickModel;
      if (pickedId) pickModelAndClose(pickedId);
    }
  };
  modelPopover.addEventListener('keydown', handlePopoverNavKey);

  const populateAcpModelDropdown = () => {
    const prev = acpCfgModelSelect.value;
    acpCfgModelSelect.innerHTML = acpModelsCatalog
      .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name || m.id)}</option>`)
      .join('');
    if (prev && [...acpCfgModelSelect.options].some((o) => o.value === prev)) {
      acpCfgModelSelect.value = prev;
    }
    acpStatModels.textContent = String(acpModelsCatalog.length);
  };
  populateAcpModelDropdown();

  const fetchLiveModelsFor = async (
    provId: string,
    opts?: { silent?: boolean; autoSelectDefault?: boolean; forceRefresh?: boolean }
  ) => {
    popStatusText.textContent = `Fetching current models for ${providerShortLabel(provId)}…`;
    popRefreshBtn.disabled = true;
    connRefreshModelsBtn.disabled = true;
    try {
      const payload: Record<string, unknown> = { provider: provId, ...(opts?.forceRefresh ? { forceRefresh: true } : {}) };
      const apiKey = loadSessionSecret(`leanui_key_${provId}`);
      const baseUrl = loadSessionSecret(`leanui_base_${provId}`);
      if (apiKey) payload.apiKey = apiKey;
      if (baseUrl) payload.baseUrl = baseUrl;

      if (provId === 'acp_local') {
        payload.acpCommand = loadSessionSecret('leanui_acp_cmd') || undefined;
        const rawArgs = loadSessionSecret('leanui_acp_args');
        if (rawArgs) payload.acpArgs = rawArgs.split(/\s+/).filter(Boolean);
      } else if (provId === 'acp_remote') {
        payload.acpRemoteUrl = loadSessionSecret('leanui_acp_url') || `${window.location.origin}/acp`;
        const tok = loadSessionSecret('leanui_acp_token');
        if (tok) payload.bearerToken = tok;
      }

      const resp = await fetch('/agent/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as ModelDiscoveryResponse;
      discoveredModelsByProvider.set(provId, data);

      if ((provId === 'acp_local' || provId === 'acp_remote') && data.models?.length) {
        acpModelsCatalog = data.models;
        populateAcpModelDropdown();
      }
      if (opts?.autoSelectDefault && data.models?.length && !data.models.some((m) => m.id === activeModel)) {
        activeModel = data.models[0].id;
      }
      updateTriggerDisplay();
      renderModelPopoverList();
      if (!opts?.silent) {
        showToast(
          data.source === 'live_api' || data.source === 'live_acp'
            ? `Fetched ${data.models.length} live models (${providerShortLabel(provId)})`
            : `${data.models.length} models loaded (${data.source})`
        );
      }
      return data;
    } catch (err) {
      if (!opts?.silent) {
        showToast(`Model refresh failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      renderModelPopoverList();
      return null;
    } finally {
      popRefreshBtn.disabled = false;
      connRefreshModelsBtn.disabled = false;
    }
  };

  // Render contextual Connection & Auth drawer
  const renderConnectionDrawer = () => {
    const provId = activeProvider;
    const meta = providersCatalog.find((p) => p.provider === provId) ?? FALLBACK_PROVIDERS.find((p) => p.provider === provId);
    connTitle.textContent = `${providerShortLabel(provId)} Connection`;

    if (!meta || meta.category === 'builtin') {
      authBar.innerHTML = `<div class="aiw-auth-note">Offline deterministic LeanUI Architect — zero API keys required.</div>`;
      return;
    }
    if (meta.category === 'api') {
      const savedKey = loadSessionSecret(`leanui_key_${provId}`);
      const savedBase = loadSessionSecret(`leanui_base_${provId}`);
      authBar.innerHTML = `
        <div class="aiw-settings-grid">
          <label class="aiw-field full">
            <span>API Key (${escapeHtml(meta.envVarHint || 'Token')})</span>
            <input type="password" id="agentApiKeyInput" class="input-ctrl mono" placeholder="Paste key or leave blank to use server env" value="${escapeHtml(savedKey)}" />
          </label>
          <label class="aiw-field full">
            <span>Base URL (optional — OpenRouter / Ollama / Proxy)</span>
            <input type="text" id="agentBaseUrlInput" class="input-ctrl mono" placeholder="Default provider endpoint" value="${escapeHtml(savedBase)}" />
          </label>
        </div>
      `;
      const keyEl = authBar.querySelector<HTMLInputElement>('#agentApiKeyInput');
      const baseEl = authBar.querySelector<HTMLInputElement>('#agentBaseUrlInput');
      keyEl?.addEventListener('input', () => {
        saveSessionSecret(`leanui_key_${provId}`, keyEl.value.trim());
        updateTriggerDisplay();
      });
      keyEl?.addEventListener('change', () => {
        if (keyEl.value.trim()) void fetchLiveModelsFor(provId, { silent: false });
      });
      baseEl?.addEventListener('input', () => {
        saveSessionSecret(`leanui_base_${provId}`, baseEl.value.trim());
        updateTriggerDisplay();
      });
      baseEl?.addEventListener('change', () => {
        if (baseEl.value.trim()) void fetchLiveModelsFor(provId, { silent: false });
      });
    } else if (meta.category === 'subscription') {
      authBar.innerHTML = `
        <div class="aiw-auth-note">
          Uses your local signed-in <code>${escapeHtml(meta.cliCommand || provId.replace('_sub', ''))}</code> CLI with LeanUI's 54-tool MCP server auto-attached.
        </div>
      `;
    } else if (provId === 'acp_local') {
      const savedCmd = loadSessionSecret('leanui_acp_cmd') || 'node';
      const savedArgs = loadSessionSecret('leanui_acp_args') || 'packages/agent-harness/dist/acp-stdio.js --lean-project lean';
      authBar.innerHTML = `
        <div class="aiw-settings-grid">
          <label class="aiw-field">
            <span>ACP Command</span>
            <input type="text" id="agentAcpCmdInput" class="input-ctrl mono" value="${escapeHtml(savedCmd)}" />
          </label>
          <label class="aiw-field">
            <span>STDIO Args</span>
            <input type="text" id="agentAcpArgsInput" class="input-ctrl mono" value="${escapeHtml(savedArgs)}" />
          </label>
        </div>
      `;
      authBar.querySelector<HTMLInputElement>('#agentAcpCmdInput')?.addEventListener('input', (e) => {
        saveSessionSecret('leanui_acp_cmd', (e.target as HTMLInputElement).value.trim());
      });
      authBar.querySelector<HTMLInputElement>('#agentAcpArgsInput')?.addEventListener('input', (e) => {
        saveSessionSecret('leanui_acp_args', (e.target as HTMLInputElement).value.trim());
      });
    } else if (provId === 'acp_remote') {
      const savedUrl = loadSessionSecret('leanui_acp_url') || `${window.location.origin}/acp`;
      const savedTok = loadSessionSecret('leanui_acp_token');
      authBar.innerHTML = `
        <div class="aiw-settings-grid">
          <label class="aiw-field full">
            <span>Remote ACP v1/v2 HTTP/SSE Endpoint</span>
            <input type="text" id="agentAcpUrlInput" class="input-ctrl mono" value="${escapeHtml(savedUrl)}" />
          </label>
          <label class="aiw-field full">
            <span>Bearer Token (optional)</span>
            <input type="password" id="agentAcpTokenInput" class="input-ctrl mono" placeholder="Bearer token" value="${escapeHtml(savedTok)}" />
          </label>
        </div>
      `;
      authBar.querySelector<HTMLInputElement>('#agentAcpUrlInput')?.addEventListener('input', (e) => {
        saveSessionSecret('leanui_acp_url', (e.target as HTMLInputElement).value.trim());
      });
      authBar.querySelector<HTMLInputElement>('#agentAcpTokenInput')?.addEventListener('input', (e) => {
        saveSessionSecret('leanui_acp_token', (e.target as HTMLInputElement).value.trim());
      });
    }
  };

  const selectProvider = (provId: string, opts?: { openConnIfNeeded?: boolean }) => {
    activeProvider = provId;
    popoverFocusIdx = -1;
    const meta = providersCatalog.find((p) => p.provider === provId) ?? FALLBACK_PROVIDERS.find((p) => p.provider === provId);
    const list = getModelsForProvider(provId);
    if (!list.some((m) => m.id === activeModel)) {
      activeModel = meta?.defaultModel || list[0]?.id || 'leanui-architect-v1';
    }
    renderConnectionDrawer();
    updateTriggerDisplay();
    renderModelPopoverList();
    void fetchLiveModelsFor(provId, { silent: true, autoSelectDefault: false });
    if (opts?.openConnIfNeeded && meta?.category === 'api' && !loadSessionSecret(`leanui_key_${provId}`)) {
      setConnOpen(true);
    }
  };

  popProvidersEl.querySelectorAll<HTMLButtonElement>('[data-pop-prov]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.popProv) {
        selectProvider(btn.dataset.popProv);
        popSearchInput.focus();
      }
    });
  });
  popSearchInput.addEventListener('input', () => {
    popoverFocusIdx = -1;
    renderModelPopoverList();
  });
  popRefreshBtn.addEventListener('click', () => void fetchLiveModelsFor(activeProvider, { silent: false, forceRefresh: true }));
  connRefreshModelsBtn.addEventListener('click', () => void fetchLiveModelsFor(activeProvider, { silent: false, forceRefresh: true }));
  applyCustomModelBtn.addEventListener('click', () => {
    const custom = customModelInput.value.trim();
    if (!custom) return;
    activeModel = custom;
    customModelInput.value = '';
    updateTriggerDisplay();
    renderModelPopoverList();
    closeModelPopover();
  });
  customModelInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.isComposing || e.keyCode === 229) return;
      applyCustomModelBtn.click();
    }
  });

  // Inline Mode, Reasoning, Approval & toggles
  modeSelect.addEventListener('change', () => {
    activeMode = modeSelect.value;
    if (activeMode === 'full') {
      activeApproval = 'full_auto';
      permSelect.value = 'full_auto';
    } else if (activeMode === 'plan') {
      activeApproval = 'plan_only';
      permSelect.value = 'plan_only';
    } else if (activeMode === 'read_only') {
      activeApproval = 'read_only';
      permSelect.value = 'read_only';
    }
    persistCurrentPrefs();
  });
  reasoningSelect.addEventListener('change', () => {
    activeReasoning = reasoningSelect.value;
    persistCurrentPrefs();
  });
  permSelect.addEventListener('change', () => {
    activeApproval = permSelect.value;
    persistCurrentPrefs();
  });
  autoSyncChk.addEventListener('change', () => {
    autoSync = autoSyncChk.checked;
    persistCurrentPrefs();
  });
  autoProveChk.addEventListener('change', () => {
    autoProve = autoProveChk.checked;
    persistCurrentPrefs();
  });

  // Slash command & @Mention helper bar + Instant Guidelines & GenUI Gallery
  const attachDiagBtn = host.querySelector<HTMLButtonElement>('#aiwAttachDiagBtn')!;
  const attachGraphBtn = host.querySelector<HTMLButtonElement>('#aiwAttachGraphBtn')!;
  const guidelinesBtn = host.querySelector<HTMLButtonElement>('#aiwGuidelinesBtn')!;
  const genUiGalleryBtn = host.querySelector<HTMLButtonElement>('#aiwGenUiGalleryBtn')!;
  const genUiGalleryEl = host.querySelector<HTMLElement>('#aiwGenUiGallery')!;
  const closeGenUiGalleryBtn = host.querySelector<HTMLButtonElement>('#aiwCloseGenUiGalleryBtn')!;

  const setGenUiGalleryOpen = (open: boolean) => {
    genUiGalleryEl.hidden = !open;
    genUiGalleryBtn.classList.toggle('active', open);
    genUiGalleryBtn.setAttribute('aria-expanded', String(open));
  };
  genUiGalleryBtn.addEventListener('click', () => {
    activateTab('agent');
    setGenUiGalleryOpen(genUiGalleryEl.hidden);
  });
  closeGenUiGalleryBtn.addEventListener('click', () => setGenUiGalleryOpen(false));

  const makeGenUiHost = () => ({
    state,
    callbacks,
    sendPrompt: (p: string) => void runAgent(p),
    openMcpTool: (toolName: string) => {
      activateTab('mcp');
      selectMcpTool(toolName, true);
    }
  });

  const mountInstantGenUiCard = async (kind: GenUiCardPayload['kind'], extraArgs: Record<string, unknown> = {}) => {
    activateTab('agent');
    if (!hasConversation) {
      feedEl.innerHTML = '';
      hasConversation = true;
    }
    try {
      await pushSolutionToServer(true);
      const res = (await callLocalMcp('tools/call', {
        name: 'render_genui_card',
        arguments: { kind, moduleId: state.activeModuleId || undefined, ...extraArgs }
      })) as { result?: { structuredContent?: { genui?: GenUiCardPayload } } };
      const card = res?.result?.structuredContent?.genui;
      if (!card) throw new Error('Server did not return a GenUI card payload');
      const turnEl = document.createElement('div');
      turnEl.className = 'aiw-turn';
      turnEl.appendChild(renderGenUiCardElement(card, makeGenUiHost()));
      feedEl.appendChild(turnEl);
      feedEl.scrollTop = feedEl.scrollHeight;
    } catch (err) {
      showToast(`GenUI widget failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  genUiGalleryEl.querySelectorAll<HTMLButtonElement>('[data-gallery-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = GENUI_GALLERY_ITEMS[Number(btn.dataset.galleryIdx ?? -1)];
      if (!item) return;
      setGenUiGalleryOpen(false);
      void mountInstantGenUiCard(item.kind, item.extra ?? {});
    });
  });

  attachDiagBtn.addEventListener('click', () => {
    attachDiagnostics = !attachDiagnostics;
    attachDiagBtn.classList.toggle('active', attachDiagnostics);
  });
  attachGraphBtn.addEventListener('click', () => {
    attachActiveGraph = !attachActiveGraph;
    attachGraphBtn.classList.toggle('active', attachActiveGraph);
  });

  const smartScrollFeed = () => {
    const distFromBottom = feedEl.scrollHeight - feedEl.scrollTop - feedEl.clientHeight;
    if (distFromBottom < 140) feedEl.scrollTop = feedEl.scrollHeight;
  };

  const openGuidelinesCard = async () => {
    activateTab('agent');
    if (!hasConversation) {
      feedEl.innerHTML = '';
      hasConversation = true;
    }
    try {
      const resp = await fetch('/agent/guidelines?topic=all');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { sections: GenUiCardPayload['sections'] };
      const turnEl = document.createElement('div');
      turnEl.className = 'aiw-turn';
      const cardEl = renderGenUiCardElement(
        {
          id: `guide_${Date.now()}`,
          kind: 'guidelines_browser',
          title: 'LeanUI Architecture & Agentic Guidelines',
          subtitle: 'Interactive reference — click any topic or MCP tool below',
          sections: data.sections
        },
        makeGenUiHost()
      );
      turnEl.appendChild(cardEl);
      feedEl.appendChild(turnEl);
      feedEl.scrollTop = feedEl.scrollHeight;
    } catch (err) {
      showToast(`Could not load guidelines: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
  guidelinesBtn.addEventListener('click', () => void openGuidelinesCard());

  const autoResizeComposer = () => {
    promptInput.style.height = 'auto';
    promptInput.style.height = `${Math.min(132, Math.max(38, promptInput.scrollHeight))}px`;
  };

  const applySlashCommand = (cmd: string) => {
    slashBar.hidden = true;
    promptInput.value = '';
    autoResizeComposer();
    if (cmd === '/genui') {
      setGenUiGalleryOpen(true);
    } else if (cmd === '/full') {
      activeMode = 'full';
      activeApproval = 'full_auto';
      modeSelect.value = 'full';
      permSelect.value = 'full_auto';
      persistCurrentPrefs();
      showToast('Switched to ⚡ Full Autonomous + Full Auto');
    } else if (cmd === '/plan') {
      activeMode = 'plan';
      activeApproval = 'plan_only';
      modeSelect.value = 'plan';
      permSelect.value = 'plan_only';
      persistCurrentPrefs();
      showToast('Switched to Plan Only mode');
    } else if (cmd === '/guidelines') {
      void openGuidelinesCard();
    } else if (cmd === '/wizard') {
      void runAgent('Open the interactive form wizard to configure app');
    } else if (cmd === '/viewmodel') {
      void runAgent('Build a new ViewModel store with bounded state, computed values, actions, and invariants');
    } else if (cmd === '/view') {
      void runAgent('Build an accessible View dashboard screen with WCAG style and show live preview');
    } else if (cmd === '/proof') {
      void runAgent('Add a Lean 4 theorem proof suite to the active module and verify all invariants');
    } else if (cmd === '/organize') {
      void runAgent('Organize my solution folders, validate project references, and auto-layout modules');
    } else if (cmd === '/fix') {
      void runAgent('Run auto_fix_diagnostics and audit WCAG contrast across the solution');
    } else if (cmd === '/preview') {
      void runAgent('Show live preview of the active module');
    } else if (cmd === '/verify') {
      void runAgent('Inspect the active solution overview, run verification, and audit design system contrast');
    } else if (cmd === '/prove') {
      autoProve = true;
      autoProveChk.checked = true;
      persistCurrentPrefs();
      void runAgent('Verify active module and prove all invariants with real Lean 4');
    } else if (cmd === '/models') {
      openModelPopover();
    } else if (cmd === '/clear') {
      if (!activeAbortCtrl) {
        conversationHistory = [];
        renderWelcome();
        showToast('Started a fresh agent thread');
      }
    }
  };

  promptInput.addEventListener('input', () => {
    autoResizeComposer();
    const raw = promptInput.value;
    const val = raw.trim();
    if (val.startsWith('/') && !val.includes(' ')) {
      const q = val.toLowerCase();
      const matches = SLASH_COMMANDS.filter((c) => c.cmd.startsWith(q));
      if (matches.length) {
        slashBar.hidden = false;
        slashBar.innerHTML = matches
          .map(
            (c) =>
              `<button type="button" class="aiw-slash-item" data-slash-cmd="${c.cmd}"><code>${c.cmd}</code><span>${escapeHtml(c.desc)}</span></button>`
          )
          .join('');
        slashBar.querySelectorAll<HTMLButtonElement>('[data-slash-cmd]').forEach((b) => {
          b.addEventListener('click', () => b.dataset.slashCmd && applySlashCommand(b.dataset.slashCmd));
        });
        return;
      }
    }

    // @Mention autocomplete for active Solution modules & projects (screens & active module prioritized!)
    const mentionMatch = raw.match(/(?:^|\s)@([A-Za-z0-9_-]*)$/);
    if (mentionMatch) {
      const mq = mentionMatch[1].toLowerCase();
      const allMods = getAllModules(state.solution).sort((a, b) => {
        if (a.module.id === state.activeModuleId) return -1;
        if (b.module.id === state.activeModuleId) return 1;
        if (a.module.kind === 'screen' && b.module.kind !== 'screen') return -1;
        if (b.module.kind === 'screen' && a.module.kind !== 'screen') return 1;
        return a.module.name.localeCompare(b.module.name);
      });
      const candidates = [
        ...allMods.map((m) => ({ label: m.module.name, sub: `${m.project.name}/${m.module.folder}` })),
        ...state.solution.projects.map((p) => ({ label: p.name, sub: 'project' }))
      ]
        .filter((c) => c.label.toLowerCase().includes(mq))
        .slice(0, 12);
      if (candidates.length) {
        slashBar.hidden = false;
        slashBar.innerHTML = candidates
          .map(
            (c) =>
              `<button type="button" class="aiw-slash-item" data-mention="${escapeHtml(c.label)}"><code>@${escapeHtml(c.label)}</code><span>${escapeHtml(c.sub)}</span></button>`
          )
          .join('');
        slashBar.querySelectorAll<HTMLButtonElement>('[data-mention]').forEach((b) => {
          b.addEventListener('click', () => {
            const name = b.dataset.mention || '';
            promptInput.value = promptInput.value.replace(/@[A-Za-z0-9_-]*$/, `@${name} `);
            slashBar.hidden = true;
            promptInput.focus();
            autoResizeComposer();
          });
        });
        return;
      }
    }
    slashBar.hidden = true;
  });

  // Welcome State (1-click instant run!)
  const renderWelcome = () => {
    hasConversation = false;
    conversationHistory = [];
    feedEl.innerHTML = `
      <div class="aiw-welcome">
        <div class="aiw-welcome-intro">
          <div class="aiw-welcome-title">
            <span>LeanUI Coding Agent</span>
            <span class="aiw-mode-chip">84 MCP · GenUI · ACP v2</span>
          </div>
          <div class="aiw-welcome-sub">
            Launch a GenUI workflow below, type <code>/</code> for macro commands, or <code>@</code> to target any module.
          </div>
        </div>
        <div class="aiw-starter-grid">
          ${STARTER_CARDS.map(
            (s, i) => `
              <button type="button" class="aiw-starter-card" data-starter-idx="${i}" title="${escapeHtml(s.prompt)}">
                <span class="aiw-starter-body">
                  <span class="aiw-starter-head"><span>${s.icon}</span><span>${escapeHtml(s.title)}</span></span>
                  <span class="aiw-starter-desc">${escapeHtml(s.desc)}</span>
                </span>
                <span class="aiw-starter-arrow" aria-hidden="true">→</span>
              </button>
            `
          ).join('')}
        </div>
      </div>
    `;
    feedEl.querySelectorAll<HTMLButtonElement>('[data-starter-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.starterIdx ?? -1);
        if (STARTER_CARDS[idx]) {
          const p = STARTER_CARDS[idx].prompt;
          if (p === '/guidelines') {
            void openGuidelinesCard();
          } else {
            void runAgent(p);
          }
        }
      });
    });
  };
  renderWelcome();
  newChatBtn.addEventListener('click', () => {
    if (activeAbortCtrl) return;
    renderWelcome();
    showToast('Started a fresh agent thread');
  });

  renderConnectionDrawer();
  updateTriggerDisplay();
  renderModelPopoverList();

  // =========================================================================
  // MCP 41-TOOL AUTO-FORM + JSON WORKBENCH
  // =========================================================================
  const setMcpEditorMode = (mode: 'form' | 'json') => {
    mcpInputMode = mode;
    mcpModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mcpMode === mode));
    dynamicForm.hidden = mode !== 'form';
    argsInput.hidden = mode !== 'json';
  };
  mcpModeBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const m = (b.dataset.mcpMode as 'form' | 'json') || 'form';
      setMcpEditorMode(m);
      if (m === 'form') renderDynamicMcpForm();
    });
  });

  const renderDynamicMcpForm = () => {
    const found = allMcpTools.find((t) => t.name === selectedMcpToolName);
    const props = found?.inputSchema?.properties ?? {};
    const reqSet = new Set(found?.inputSchema?.required ?? []);
    const entries = Object.entries(props);

    let currentObj: Record<string, unknown> = {};
    try {
      currentObj = argsInput.value.trim() ? (JSON.parse(argsInput.value) as Record<string, unknown>) : {};
    } catch {
      currentObj = {};
    }

    if (!entries.length) {
      dynamicForm.innerHTML = `<div style="grid-column:1/-1;font-size:11px;color:var(--text-muted)">No parameters required — click <strong>▶ Run</strong> directly.</div>`;
      return;
    }

    const scalarEntries = entries.filter(([, s]) => s.type !== 'object' && s.type !== 'array');
    const complexCount = entries.length - scalarEntries.length;

    const htmlParts = scalarEntries.slice(0, 8).map(([key, schema]) => {
      const val = currentObj[key];
      const isReq = reqSet.has(key);
      const labelTxt = `${key}${isReq ? '*' : ''}`;
      if (Array.isArray(schema.enum) && schema.enum.length) {
        return `
          <label class="aiw-field">
            <span title="${escapeHtml(schema.description || '')}">${escapeHtml(labelTxt)}</span>
            <select class="select-ctrl mono" data-mcp-field="${escapeHtml(key)}" data-mcp-type="string">
              <option value="">(unset)</option>
              ${schema.enum
                .map((opt) => `<option value="${escapeHtml(opt)}" ${String(val ?? '') === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`)
                .join('')}
            </select>
          </label>
        `;
      }
      if (schema.type === 'boolean') {
        return `
          <label class="aiw-toggle" style="padding-top:12px">
            <input type="checkbox" data-mcp-field="${escapeHtml(key)}" data-mcp-type="boolean" ${val ? 'checked' : ''} />
            <span title="${escapeHtml(schema.description || '')}">${escapeHtml(labelTxt)}</span>
          </label>
        `;
      }
      const isNum = schema.type === 'number' || schema.type === 'integer';
      return `
        <label class="aiw-field">
          <span title="${escapeHtml(schema.description || '')}">${escapeHtml(labelTxt)}</span>
          <input
            type="${isNum ? 'number' : 'text'}"
            class="input-ctrl mono"
            data-mcp-field="${escapeHtml(key)}"
            data-mcp-type="${isNum ? 'number' : 'string'}"
            placeholder="${escapeHtml(schema.description?.slice(0, 32) || schema.type || '')}"
            value="${val !== undefined && val !== null ? escapeHtml(String(val)) : ''}"
          />
        </label>
      `;
    });

    if (complexCount > 0) {
      htmlParts.push(
        `<div style="grid-column:1/-1;font-size:10px;color:var(--text-muted)">+${complexCount} array/object parameter(s) editable in <strong>JSON</strong> mode.</div>`
      );
    }

    dynamicForm.innerHTML = htmlParts.join('');
    dynamicForm.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-mcp-field]').forEach((ctrl) => {
      const syncBack = () => {
        let obj: Record<string, unknown> = {};
        try {
          obj = argsInput.value.trim() ? (JSON.parse(argsInput.value) as Record<string, unknown>) : {};
        } catch {
          obj = {};
        }
        const key = ctrl.dataset.mcpField!;
        const typ = ctrl.dataset.mcpType;
        if (typ === 'boolean') {
          obj[key] = (ctrl as HTMLInputElement).checked;
        } else if (typ === 'number') {
          if (ctrl.value === '') delete obj[key];
          else obj[key] = Number(ctrl.value);
        } else {
          if (ctrl.value === '') delete obj[key];
          else obj[key] = ctrl.value;
        }
        argsInput.value = JSON.stringify(obj, null, 2);
      };
      ctrl.addEventListener('input', syncBack);
      ctrl.addEventListener('change', syncBack);
    });
  };

  const renderRecentStrip = () => {
    if (!recentMcpCalls.length) {
      recentStrip.hidden = true;
      return;
    }
    recentStrip.hidden = false;
    recentStrip.innerHTML =
      `<span style="font-size:9.5px;color:var(--text-muted);font-weight:700">RECENT:</span>` +
      recentMcpCalls
        .map((n) => `<button type="button" class="aiw-cat-chip" data-recent-tool="${escapeHtml(n)}">${escapeHtml(n)}</button>`)
        .join('');
    recentStrip.querySelectorAll<HTMLButtonElement>('[data-recent-tool]').forEach((b) => {
      b.addEventListener('click', () => b.dataset.recentTool && selectMcpTool(b.dataset.recentTool, false));
    });
  };

  const selectMcpTool = (toolName: string, resetArgs = true) => {
    selectedMcpToolName = toolName;
    toolSelect.value = toolName;
    const found = allMcpTools.find((t) => t.name === toolName) ?? allMcpTools[0];
    if (!found) return;
    activeToolTitle.textContent = found.name;
    toolDesc.textContent = found.description || `Execute LeanUI MCP tool '${found.name}'.`;

    if (resetArgs) {
      argsInput.value = JSON.stringify(DEFAULT_TOOL_ARGS[found.name] ?? {}, null, 2);
    }
    renderDynamicMcpForm();

    toolListEl.querySelectorAll<HTMLButtonElement>('.aiw-mcp-item').forEach((btn) => {
      const active = btn.dataset.toolName === found.name;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  };

  const renderMcpExplorer = () => {
    const q = toolFilter.value.trim().toLowerCase();
    const counts = new Map<ToolCategory, number>();
    counts.set('All', allMcpTools.length);
    for (const t of allMcpTools) {
      const c = categorizeMcpTool(t.name);
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    catStrip.innerHTML = TOOL_CATEGORIES.map((c) => {
      const cnt = counts.get(c) ?? 0;
      return `<button type="button" class="aiw-cat-chip ${selectedMcpCategory === c ? 'active' : ''}" data-cat="${c}">${c} (${cnt})</button>`;
    }).join('');
    catStrip.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedMcpCategory = (b.dataset.cat as ToolCategory) || 'All';
        renderMcpExplorer();
      });
    });

    const filtered = allMcpTools.filter((t) => {
      const catOk = selectedMcpCategory === 'All' || categorizeMcpTool(t.name) === selectedMcpCategory;
      const qOk = !q || t.name.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    toolSelect.innerHTML = filtered
      .map((t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)} — ${categorizeMcpTool(t.name)}</option>`)
      .join('');

    toolListEl.innerHTML = filtered.length
      ? filtered
          .map((t) => {
            const cat = categorizeMcpTool(t.name);
            const active = t.name === selectedMcpToolName;
            return `
              <button type="button" class="aiw-mcp-item ${active ? 'active' : ''}" role="option" aria-selected="${active}" data-tool-name="${escapeHtml(t.name)}">
                <span class="aiw-mcp-item-name">${escapeHtml(t.name)}</span>
                <span class="aiw-mcp-item-cat">${cat} · ${escapeHtml((t.description || '').slice(0, 48))}</span>
              </button>
            `;
          })
          .join('')
      : '<div style="padding:10px;font-size:11px;color:var(--text-muted)">No tools match filter.</div>';

    toolListEl.querySelectorAll<HTMLButtonElement>('.aiw-mcp-item').forEach((btn) => {
      btn.addEventListener('click', () => btn.dataset.toolName && selectMcpTool(btn.dataset.toolName, true));
    });

    if (filtered.length && !filtered.some((t) => t.name === selectedMcpToolName)) {
      selectMcpTool(filtered[0].name, true);
    } else if (filtered.length) {
      selectMcpTool(selectedMcpToolName, false);
    }
  };

  toolFilter.addEventListener('input', renderMcpExplorer);
  toolSelect.addEventListener('change', () => selectMcpTool(toolSelect.value, true));
  mcpAutoSyncChk.addEventListener('change', () => {
    mcpAutoSync = mcpAutoSyncChk.checked;
  });
  host.querySelector('#mcpResetArgsBtn')?.addEventListener('click', () => {
    argsInput.value = JSON.stringify(DEFAULT_TOOL_ARGS[selectedMcpToolName] ?? {}, null, 2);
    renderDynamicMcpForm();
  });
  host.querySelector('#mcpCopyOutBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(outputPre.textContent || '');
    showToast('Copied MCP JSON response');
  });

  // =========================================================================
  // PUSH / PULL SOLUTION HELPERS
  // =========================================================================
  const pushSolutionToServer = async (silent = false) => {
    syncActiveModuleToSolution(state);
    const res = await callLocalMcp('tools/call', {
      name: 'set_active_solution',
      arguments: { solution: state.solution, activeModuleId: state.activeModuleId }
    });
    if (!silent) {
      outputPre.textContent = JSON.stringify(res, null, 2);
      showToast(`Pushed '${state.solution.name}' to live server`);
    }
    return res;
  };

  const pullSolutionFromServer = async (silent = false) => {
    const res = (await callLocalMcp('tools/call', {
      name: 'get_active_solution',
      arguments: {}
    })) as { result?: { structuredContent?: { solution?: LeanUISolution; activeModuleId?: string } } };
    const sln = res?.result?.structuredContent?.solution;
    if (sln && Array.isArray(sln.projects)) {
      callbacks.loadSolution(sln);
      const targetModId = res?.result?.structuredContent?.activeModuleId;
      if (targetModId) callbacks.openModuleTab(targetModId);
      refreshContextBadge();
      if (!silent) {
        outputPre.textContent = JSON.stringify(
          { pulledSolution: sln.name, projects: sln.projects.length, activeModuleId: targetModId },
          null,
          2
        );
        showToast(`Pulled '${sln.name}' into Studio`);
      }
      return sln;
    }
    return null;
  };

  host.querySelector('#mcpPushSlnBtn')?.addEventListener('click', async () => {
    try {
      await pushSolutionToServer(false);
      void probeBackends();
    } catch (err) {
      showToast(`Push failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  });
  host.querySelector('#mcpPullSlnBtn')?.addEventListener('click', async () => {
    try {
      await pullSolutionFromServer(false);
      void probeBackends();
    } catch (err) {
      showToast(`Pull failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  });
  host.querySelector('#mcpPushBtn')?.addEventListener('click', async () => {
    try {
      const res = await callLocalMcp('tools/call', { name: 'set_workspace_graph', arguments: { graph: toSpecGraph(state) } });
      outputPre.textContent = JSON.stringify(res, null, 2);
      showToast(`Pushed graph '${state.appTitle}'`);
    } catch (err) {
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });
  host.querySelector('#mcpPullBtn')?.addEventListener('click', async () => {
    try {
      const res = (await callLocalMcp('tools/call', { name: 'get_workspace_graph', arguments: {} })) as {
        result?: { structuredContent?: { graph?: SpecGraph } };
      };
      const graph = res?.result?.structuredContent?.graph;
      if (graph && Array.isArray(graph.nodes)) {
        loadGraphFromMcp(graph);
        outputPre.textContent = JSON.stringify({ pulled: true, title: graph.title, nodes: graph.nodes.length }, null, 2);
        showToast(`Pulled graph '${graph.title}'`);
        callbacks.renderNodes();
      }
    } catch (err) {
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });
  host.querySelector('#mcpCopyCfgBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(stdioMcpSnippet);
    showToast('Copied MCP STDIO config JSON');
  });
  host.querySelector('#acpCopyStdioBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(acpStdioSnippet);
    showToast('Copied ACP v1 STDIO config JSON');
  });
  host.querySelector('#acpCopyHttpBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(acpRemoteSnippet);
    showToast('Copied ACP v1 Remote HTTP config JSON');
  });

  host.querySelector('#mcpRunToolBtn')?.addEventListener('click', async () => {
    const t0 = performance.now();
    try {
      const parsedArgs = argsInput.value.trim() ? (JSON.parse(argsInput.value) as Record<string, unknown>) : {};
      outputStatus.textContent = `Calling ${selectedMcpToolName}…`;
      outputPre.textContent = 'Running…';
      const res = await callLocalMcp('tools/call', { name: selectedMcpToolName, arguments: parsedArgs });
      const ms = Math.round(performance.now() - t0);
      outputStatus.textContent = `✓ ${selectedMcpToolName} · ${ms}ms`;
      outputPre.textContent = JSON.stringify(res, null, 2);

      // Track recent tools (max 4)
      const prevIdx = recentMcpCalls.indexOf(selectedMcpToolName);
      if (prevIdx !== -1) recentMcpCalls.splice(prevIdx, 1);
      recentMcpCalls.unshift(selectedMcpToolName);
      if (recentMcpCalls.length > 4) recentMcpCalls.pop();
      renderRecentStrip();

      // Auto-sync mutated Studio Solution if enabled
      if (mcpAutoSync && !READ_ONLY_MCP_TOOLS.has(selectedMcpToolName)) {
        await pullSolutionFromServer(true);
        outputStatus.textContent = `✓ ${selectedMcpToolName} · ${ms}ms · Synced`;
      }
    } catch (err) {
      outputStatus.textContent = '✕ Error';
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  // =========================================================================
  // STREAMLINED ACP v1/v2 LATEST TRANSPORT, SESSION MANAGER & LIVE CONFIG SYNC
  // =========================================================================
  const formatTokensShort = (n: number): string => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}k`;
    return String(n);
  };

  const renderAcpUsageMeter = (usage?: { used: number; size: number }) => {
    if (usage) acpLatestUsage = usage;
    const used = Math.max(0, acpLatestUsage.used || 0);
    const size = Math.max(1, acpLatestUsage.size || 128000);
    const pct = Math.min(100, Math.round((used / size) * 1000) / 10);
    acpUsageLabel.textContent = `${formatTokensShort(used)} / ${formatTokensShort(size)} tokens (${pct}%)`;
    acpUsageFill.style.width = `${Math.max(used > 0 ? 2 : 0, pct)}%`;
  };
  renderAcpUsageMeter();

  const renderAcpAvailableCommands = (cmds?: AcpAvailableCommandItem[]) => {
    if (Array.isArray(cmds)) acpAvailableCommands = cmds;
    if (!acpAvailableCommands.length) {
      acpCommandsStrip.innerHTML = '<span style="font-size:10.5px;color:var(--text-muted)">Connect to load advertised ACP commands.</span>';
      return;
    }
    acpCommandsStrip.innerHTML = acpAvailableCommands
      .map(
        (c) =>
          `<button type="button" class="aiw-cmd-chip" data-acp-cmd="${escapeHtml(c.name)}" title="${escapeHtml(c.description)}">/${escapeHtml(c.name)}</button>`
      )
      .join('');
    acpCommandsStrip.querySelectorAll<HTMLButtonElement>('[data-acp-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.acpCmd;
        if (!name) return;
        activeProvider = acpTransport === 'local_stdio' ? 'acp_local' : 'acp_remote';
        activeModel = acpCfgModelSelect.value;
        updateTriggerDisplay();
        activateTab('agent');
        applySlashCommand(`/${name}`);
      });
    });
  };

  const renderAcpSessionsList = (sessions?: AcpSessionSummaryItem[]) => {
    if (Array.isArray(sessions)) acpActiveSessions = sessions;
    acpSessionCount.textContent = String(acpActiveSessions.length);
    if (!acpActiveSessions.length) {
      acpSessionListEl.innerHTML =
        '<div class="aiw-handshake-result">No active ACP sessions yet — click <strong>⚡ Connect</strong> above to create one.</div>';
      return;
    }
    acpSessionListEl.innerHTML = acpActiveSessions
      .map((s) => {
        const isCurrent = s.sessionId === activeAcpHttpSessionId;
        const meta = s._meta || {};
        const proto = meta.protocolVersion ?? s.protocolVersion ?? 2;
        const mode = meta.mode ?? s.mode ?? 'builder';
        const turns = meta.turns ?? s.turns ?? 0;
        const usage = meta.usage ?? s.usage;
        const forkedFrom = meta.parentSessionId ?? s.parentSessionId;
        const usageStr = usage ? ` · ${formatTokensShort(usage.used)}/${formatTokensShort(usage.size)}` : '';
        return `
          <div class="aiw-session-card ${isCurrent ? 'active' : ''}" data-acp-sid="${escapeHtml(s.sessionId)}">
            <div class="aiw-session-info">
              <div class="aiw-session-title">
                <span class="aiw-mode-chip ${isCurrent ? 'ok' : ''}">v${proto}</span>
                <span title="${escapeHtml(s.title || s.sessionId)}">${escapeHtml(s.title || s.sessionId)}</span>
              </div>
              <div class="aiw-session-meta">
                ${escapeHtml(s.sessionId)} · ${escapeHtml(String(mode))} · ${turns} msgs${usageStr}${forkedFrom ? ` · forked` : ''}
              </div>
            </div>
            <div class="aiw-session-acts">
              <button type="button" class="aiw-icon-btn" data-sess-act="resume" data-sid="${escapeHtml(s.sessionId)}" title="Resume session (session/resume)">Resume</button>
              <button type="button" class="aiw-icon-btn" data-sess-act="fork" data-sid="${escapeHtml(s.sessionId)}" title="Fork independent branch (session/fork)">Fork</button>
              <button type="button" class="aiw-icon-btn" data-sess-act="close" data-sid="${escapeHtml(s.sessionId)}" title="Close session (session/close)">✕</button>
            </div>
          </div>
        `;
      })
      .join('');

    acpSessionListEl.querySelectorAll<HTMLButtonElement>('[data-sess-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.sessAct as 'resume' | 'fork' | 'close';
        const sid = btn.dataset.sid;
        if (act && sid) void runAcpSessionAction(act, sid);
      });
    });
  };

  const runAcpSessionAction = async (action: 'list' | 'resume' | 'fork' | 'close', sessionId?: string) => {
    try {
      const resp = await fetch('/agent/acp-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, sessionId })
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        result?: {
          sessionId?: string;
          configOptions?: AcpConfigOption[];
          usage?: { used: number; size: number };
          availableCommands?: AcpAvailableCommandItem[];
          protocolVersion?: number;
        };
        sessions?: AcpSessionSummaryItem[];
      };
      if (!json.ok) {
        showToast(`ACP ${action} failed: ${json.error || 'Unknown error'}`);
        return;
      }
      handshakeOut.textContent = JSON.stringify(json.result, null, 2);
      if (action === 'resume' && json.result?.sessionId) {
        activeAcpHttpSessionId = json.result.sessionId;
        acpSessionBadge.className = 'aiw-mode-chip ok';
        acpSessionBadge.textContent = `● ${json.result.sessionId}`;
        syncAcpConfigControlsFromOptions(json.result.configOptions);
        if (json.result.usage) renderAcpUsageMeter(json.result.usage);
        if (json.result.availableCommands) renderAcpAvailableCommands(json.result.availableCommands);
        handshakeSummary.className = 'aiw-handshake-result ok';
        handshakeSummary.textContent = `✓ Resumed ACP v${json.result.protocolVersion ?? acpProtocolVersion} session ${json.result.sessionId}`;
        showToast(`Resumed ${json.result.sessionId}`);
      } else if (action === 'fork' && json.result?.sessionId) {
        activeAcpHttpSessionId = json.result.sessionId;
        acpSessionBadge.className = 'aiw-mode-chip ok';
        acpSessionBadge.textContent = `● ${json.result.sessionId}`;
        syncAcpConfigControlsFromOptions(json.result.configOptions);
        if (json.result.usage) renderAcpUsageMeter(json.result.usage);
        handshakeSummary.className = 'aiw-handshake-result ok';
        handshakeSummary.textContent = `✓ Forked new session ${json.result.sessionId} from ${sessionId}`;
        showToast(`Forked → ${json.result.sessionId}`);
      } else if (action === 'close') {
        if (activeAcpHttpSessionId === sessionId) {
          activeAcpHttpSessionId = null;
          acpSessionBadge.className = 'aiw-mode-chip';
          acpSessionBadge.textContent = 'ready';
        }
        handshakeSummary.className = 'aiw-handshake-result';
        handshakeSummary.textContent = `Closed ACP session ${sessionId}`;
        showToast(`Closed ${sessionId}`);
      }
      if (Array.isArray(json.sessions)) {
        renderAcpSessionsList(json.sessions);
      }
    } catch (err) {
      showToast(`ACP session action failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  acpTransportBtns.forEach((b) => {
    b.addEventListener('click', () => {
      acpTransport = (b.dataset.acpTransport as 'local_stdio' | 'remote_http') || 'remote_http';
      acpTransportBtns.forEach((x) => x.classList.toggle('active', x.dataset.acpTransport === acpTransport));
    });
  });

  acpVerBtns.forEach((b) => {
    b.addEventListener('click', () => {
      acpProtocolVersion = Number(b.dataset.acpVer) === 1 ? 1 : 2;
      acpVerBtns.forEach((x) => x.classList.toggle('active', Number(x.dataset.acpVer) === acpProtocolVersion));
      acpStatProto.textContent = `ACP v${acpProtocolVersion}`;
      acpVerBadge.textContent = `v${acpProtocolVersion}`;
    });
  });

  const syncAcpConfigControlsFromOptions = (opts?: AcpConfigOption[]) => {
    if (!Array.isArray(opts)) return;
    for (const o of opts) {
      const strVal = typeof o.currentValue === 'boolean' ? String(o.currentValue) : String(o.currentValue ?? '');
      if (o.id === 'model' && o.options?.length) {
        acpModelsCatalog = o.options.map((x) => ({
          id: x.value,
          name: x.name,
          provider: acpTransport === 'local_stdio' ? 'acp_local' : 'acp_remote',
          description: x.description,
          supportsReasoning: true
        }));
        populateAcpModelDropdown();
        acpCfgModelSelect.value = strVal;
      } else if (o.id === 'mode') {
        acpCfgModeSelect.value = strVal;
      } else if (o.id === 'reasoning_effort') {
        acpCfgReasoningSelect.value = strVal;
      } else if (o.id === 'approval_policy') {
        acpCfgApprovalSelect.value = strVal;
      } else if (o.id === 'auto_prove_lean') {
        acpCfgProveSelect.value = strVal;
      }
    }
  };

  const applyLiveAcpConfigChange = async (configId: string, value: string | boolean) => {
    if (!activeAcpHttpSessionId) return;
    try {
      const wireValue =
        configId === 'auto_prove_lean' && acpProtocolVersion >= 2 ? value === true || value === 'true' : value;
      const resp = await fetch('/agent/acp-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: activeAcpHttpSessionId, configId, value: wireValue })
      });
      const json = (await resp.json()) as { ok?: boolean; result?: { configOptions?: AcpConfigOption[] } };
      if (json.ok) {
        syncAcpConfigControlsFromOptions(json.result?.configOptions);
        handshakeOut.textContent = JSON.stringify(json.result, null, 2);
        acpSessionBadge.className = 'aiw-mode-chip ok';
        acpSessionBadge.textContent = `✓ synced`;
        handshakeSummary.className = 'aiw-handshake-result ok';
        handshakeSummary.textContent = `✓ Live ACP v${acpProtocolVersion} ${configId} = ${String(wireValue)} (${activeAcpHttpSessionId})`;
      }
    } catch {
      // ignore
    }
  };

  acpCfgModelSelect.addEventListener('change', () => void applyLiveAcpConfigChange('model', acpCfgModelSelect.value));
  acpCfgModeSelect.addEventListener('change', () => {
    if (acpCfgModeSelect.value === 'full') acpCfgApprovalSelect.value = 'full_auto';
    else if (acpCfgModeSelect.value === 'plan') acpCfgApprovalSelect.value = 'plan_only';
    else if (acpCfgModeSelect.value === 'read_only') acpCfgApprovalSelect.value = 'read_only';
    void applyLiveAcpConfigChange('mode', acpCfgModeSelect.value);
  });
  acpCfgReasoningSelect.addEventListener('change', () =>
    void applyLiveAcpConfigChange('reasoning_effort', acpCfgReasoningSelect.value)
  );
  acpCfgApprovalSelect.addEventListener('change', () =>
    void applyLiveAcpConfigChange('approval_policy', acpCfgApprovalSelect.value)
  );
  acpCfgProveSelect.addEventListener('change', () =>
    void applyLiveAcpConfigChange('auto_prove_lean', acpCfgProveSelect.value)
  );

  const runAcpHandshake = async (transport: 'local_stdio' | 'remote_http') => {
    const label = transport === 'remote_http' ? 'Remote HTTP/SSE' : 'Local STDIO';
    handshakeSummary.className = 'aiw-handshake-result';
    handshakeSummary.textContent = `Negotiating ACP v${acpProtocolVersion} (${label})…`;
    handshakeOut.textContent = 'Connecting…';
    try {
      const payload: Record<string, unknown> = {
        transport,
        protocolVersion: acpProtocolVersion,
        ...(transport === 'remote_http' ? { url: `${window.location.origin}/acp` } : {}),
        mode: acpCfgModeSelect.value,
        modelId: acpCfgModelSelect.value,
        reasoningEffort: acpCfgReasoningSelect.value,
        approvalPolicy: acpCfgApprovalSelect.value,
        autoProveLean: acpCfgProveSelect.value === 'true'
      };
      const resp = await fetch('/agent/acp-handshake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        init?: { protocolVersion?: number };
        session?: {
          sessionId?: string;
          configOptions?: AcpConfigOption[];
          usage?: { used: number; size: number };
          availableCommands?: AcpAvailableCommandItem[];
        };
        sessions?: AcpSessionSummaryItem[];
      };
      handshakeOut.textContent = JSON.stringify(json, null, 2);
      if (json.ok) {
        const negVer = json.init?.protocolVersion ?? acpProtocolVersion;
        acpStatProto.textContent = `ACP v${negVer}`;
        acpVerBadge.textContent = `v${negVer}`;
        if (transport === 'remote_http' && json.session?.sessionId) {
          activeAcpHttpSessionId = json.session.sessionId;
          acpSessionBadge.className = 'aiw-mode-chip ok';
          acpSessionBadge.textContent = `● ${json.session.sessionId}`;
        } else if (json.session?.sessionId) {
          acpSessionBadge.className = 'aiw-mode-chip ok';
          acpSessionBadge.textContent = `● stdio v${negVer}`;
        }
        syncAcpConfigControlsFromOptions(json.session?.configOptions);
        if (json.session?.usage) renderAcpUsageMeter(json.session.usage);
        if (json.session?.availableCommands) renderAcpAvailableCommands(json.session.availableCommands);
        if (Array.isArray(json.sessions)) renderAcpSessionsList(json.sessions);
        handshakeSummary.className = 'aiw-handshake-result ok';
        handshakeSummary.textContent = `✓ ${label} · ACP v${negVer} · ${acpCfgModeSelect.value} · ${acpCfgReasoningSelect.value} · ${acpCfgApprovalSelect.value}`;
        showToast(`ACP v${negVer} ${label} connected`);
      } else {
        handshakeSummary.className = 'aiw-handshake-result err';
        handshakeSummary.textContent = `✕ ${label} failed: ${json.error || 'Unknown error'}`;
        acpRawDetails.open = true;
      }
    } catch (err) {
      handshakeSummary.className = 'aiw-handshake-result err';
      handshakeSummary.textContent = `✕ Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  };

  host.querySelector('#acpConnectBtn')?.addEventListener('click', () => void runAcpHandshake(acpTransport));
  host.querySelector('#acpRefreshSessionsBtn')?.addEventListener('click', () => void runAcpSessionAction('list'));
  host.querySelector('#acpFetchModelsBtn')?.addEventListener('click', () => {
    void fetchLiveModelsFor(acpTransport === 'local_stdio' ? 'acp_local' : 'acp_remote', { silent: false });
  });
  host.querySelector('#acpApplyToChatBtn')?.addEventListener('click', () => {
    activeProvider = acpTransport === 'local_stdio' ? 'acp_local' : 'acp_remote';
    activeModel = acpCfgModelSelect.value;
    activeMode = acpCfgModeSelect.value;
    activeReasoning = acpCfgReasoningSelect.value;
    activeApproval = acpCfgApprovalSelect.value;
    autoProve = acpCfgProveSelect.value === 'true';
    modeSelect.value = activeMode;
    reasoningSelect.value = activeReasoning;
    permSelect.value = activeApproval;
    autoProveChk.checked = autoProve;
    renderConnectionDrawer();
    updateTriggerDisplay();
    renderModelPopoverList();
    activateTab('agent');
    showToast(`Switched Agent chat to ACP v${acpProtocolVersion} (${activeMode} · ${activeReasoning})`);
  });
  host.querySelector('#acpRescanBtn')?.addEventListener('click', () => {
    void probeBackends();
    showToast('Rescanned local coding agents');
  });

  // =========================================================================
  // PERMISSION APPROVAL HANDLERS
  // =========================================================================
  const resolvePermission = async (decision: 'allow_once' | 'allow_session' | 'deny') => {
    if (!pendingPermissionRequestId) return;
    const reqId = pendingPermissionRequestId;
    pendingPermissionRequestId = null;
    permBanner.hidden = true;
    try {
      await fetch('/agent/permission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: reqId, decision, approved: decision !== 'deny' })
      });
    } catch {
      // ignore
    }
  };
  permAllowBtn.addEventListener('click', () => void resolvePermission('allow_once'));
  permSessionBtn.addEventListener('click', () => void resolvePermission('allow_session'));
  permDenyBtn.addEventListener('click', () => void resolvePermission('deny'));

  // =========================================================================
  // CHAT-FIRST AGENT RUNNER OVER SSE (/agent/run)
  // =========================================================================
  const runAgent = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? promptInput.value).trim();
    if (!prompt || activeAbortCtrl) return;

    if (prompt.startsWith('/') && SLASH_COMMANDS.some((c) => c.cmd === prompt.toLowerCase())) {
      applySlashCommand(prompt.toLowerCase());
      return;
    }

    if (!hasConversation) {
      feedEl.innerHTML = '';
      hasConversation = true;
    }
    setConnOpen(false);
    closeModelPopover();
    slashBar.hidden = true;
    promptInput.value = '';
    runBtn.disabled = true;
    stopBtn.hidden = false;
    permBanner.hidden = true;

    const provId = activeProvider;
    const provLabel = providerShortLabel(provId);
    const modelVal = activeModel;

    const turnEl = document.createElement('div');
    turnEl.className = 'aiw-turn';
    turnEl.innerHTML = `
      <div class="aiw-user-msg">${escapeHtml(prompt)}</div>
      <div class="aiw-assistant-card">
        <div class="aiw-turn-head">
          <div class="aiw-turn-meta">
            <span class="aiw-turn-provider">${escapeHtml(provLabel)}</span>
            ${modelVal ? `<span class="aiw-turn-model">${escapeHtml(modelVal)}</span>` : ''}
            <span class="aiw-usage-pill" data-role="usage" hidden></span>
          </div>
          <span class="aiw-run-pill running"><span class="aiw-pulse-dot"></span><span>Running</span></span>
        </div>
        <details class="aiw-disclosure" open hidden data-role="plan">
          <summary><span data-role="plan-title">Plan</span><span>▾</span></summary>
          <div class="aiw-disclosure-body" data-role="plan-body"></div>
        </details>
        <details class="aiw-disclosure" hidden data-role="tools">
          <summary><span data-role="tools-title">Tool calls</span><span>▾</span></summary>
          <div class="aiw-disclosure-body" data-role="tools-body"></div>
        </details>
        <details class="aiw-disclosure" hidden data-role="thought">
          <summary><span>Reasoning trace (${escapeHtml(activeReasoning)})</span><span>▾</span></summary>
          <div class="aiw-disclosure-body" data-role="thought-body" style="font-size:11px;color:var(--text-secondary)"></div>
        </details>
        <div class="aiw-sync-banner" hidden data-role="sync"></div>
        <div class="aiw-genui-slot" data-role="genui"></div>
        <div class="aiw-prose" data-role="prose"></div>
        <div class="aiw-error-banner" hidden data-role="error"></div>
        <div class="aiw-turn-actions" hidden data-role="actions">
          <button type="button" class="aiw-icon-btn" style="height:20px" data-act="copy">⧉ Copy</button>
          <button type="button" class="aiw-icon-btn" style="height:20px" data-act="retry">↻ Retry</button>
          <button type="button" class="aiw-icon-btn" style="height:20px" data-act="sync">↓ Pull</button>
        </div>
      </div>
    `;
    feedEl.appendChild(turnEl);
    feedEl.scrollTop = feedEl.scrollHeight;

    const cardEl = turnEl.querySelector<HTMLElement>('.aiw-assistant-card')!;
    const runPill = turnEl.querySelector<HTMLElement>('.aiw-run-pill')!;
    const planDetails = turnEl.querySelector<HTMLDetailsElement>('[data-role="plan"]')!;
    const planTitle = turnEl.querySelector<HTMLElement>('[data-role="plan-title"]')!;
    const planBody = turnEl.querySelector<HTMLElement>('[data-role="plan-body"]')!;
    const toolsDetails = turnEl.querySelector<HTMLDetailsElement>('[data-role="tools"]')!;
    const toolsTitle = turnEl.querySelector<HTMLElement>('[data-role="tools-title"]')!;
    const toolsBody = turnEl.querySelector<HTMLElement>('[data-role="tools-body"]')!;
    const thoughtDetails = turnEl.querySelector<HTMLDetailsElement>('[data-role="thought"]')!;
    const thoughtBody = turnEl.querySelector<HTMLElement>('[data-role="thought-body"]')!;
    const syncBanner = turnEl.querySelector<HTMLElement>('[data-role="sync"]')!;
    const genuiSlot = turnEl.querySelector<HTMLElement>('[data-role="genui"]')!;
    const usagePill = turnEl.querySelector<HTMLElement>('[data-role="usage"]')!;
    const proseEl = turnEl.querySelector<HTMLElement>('[data-role="prose"]')!;
    const errorEl = turnEl.querySelector<HTMLElement>('[data-role="error"]')!;
    const actionsRow = turnEl.querySelector<HTMLElement>('[data-role="actions"]')!;

    // Click delegation for code block Copy buttons inside prose
    proseEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy-code]');
      if (!btn) return;
      const codeEl = btn.closest('.aiw-code-wrap')?.querySelector('code');
      if (codeEl?.textContent) {
        void navigator.clipboard?.writeText(codeEl.textContent);
        btn.textContent = 'Copied!';
        setTimeout(() => {
          btn.textContent = 'Copy';
        }, 1200);
      }
    });

    const toolRecords: Array<{
      id: string;
      name: string;
      status: 'running' | 'ok' | 'err';
      args: Record<string, unknown>;
      output?: unknown;
      durationMs?: number;
    }> = [];
    let messageBuf = '';
    const thoughts: string[] = [];
    let shouldPullSolution = false;
    const t0 = performance.now();
    const elapsedTimer = window.setInterval(() => {
      if (runPill.classList.contains('running')) {
        const secs = ((performance.now() - t0) / 1000).toFixed(1);
        runPill.innerHTML = `<span class="aiw-pulse-dot"></span><span>${secs}s</span>`;
      }
    }, 250);
    autoResizeComposer();

    // Extract @mentions from prompt
    const mentionedModules = [...prompt.matchAll(/@([A-Za-z0-9_-]+)/g)].map((m) => m[1]);

    actionsRow.querySelector<HTMLButtonElement>('[data-act="copy"]')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(messageBuf || proseEl.textContent || '');
      showToast('Copied agent response');
    });
    actionsRow.querySelector<HTMLButtonElement>('[data-act="retry"]')?.addEventListener('click', () => {
      void runAgent(prompt);
    });
    actionsRow.querySelector<HTMLButtonElement>('[data-act="sync"]')?.addEventListener('click', () => {
      void pullSolutionFromServer(false);
    });

    const renderToolsBox = () => {
      if (!toolRecords.length) return;
      toolsDetails.hidden = false;
      const doneCnt = toolRecords.filter((t) => t.status !== 'running').length;
      const totalMs = toolRecords.reduce((acc, t) => acc + (t.durationMs ?? 0), 0);
      toolsTitle.textContent = `Tools · ${doneCnt}/${toolRecords.length}${totalMs > 0 ? ` (${totalMs}ms)` : ''}`;
      toolsBody.innerHTML = toolRecords
        .map((t) => {
          const payload = JSON.stringify({ args: t.args, ...(t.output !== undefined ? { output: t.output } : {}) }, null, 2);
          return `
            <details class="aiw-tool-item">
              <summary>
                <span class="aiw-tool-name">${escapeHtml(t.name)}</span>
                <span class="aiw-tool-meta">
                  ${typeof t.durationMs === 'number' ? `<span>${t.durationMs}ms</span>` : ''}
                  <span class="aiw-tool-badge ${t.status}">${t.status === 'running' ? 'run' : t.status}</span>
                </span>
              </summary>
              <pre class="aiw-tool-payload scroller">${escapeHtml(payload.slice(0, 2400))}</pre>
            </details>
          `;
        })
        .join('');
    };

    try {
      if (autoSync) await pushSolutionToServer(true);

      const config: Record<string, unknown> = {
        provider: provId,
        model: modelVal || undefined,
        ...(provId === 'acp_local' || provId === 'acp_remote' ? { acpModelId: modelVal || undefined } : {}),
        mode: activeMode,
        permissionMode: activeApproval,
        reasoningEffort: activeReasoning,
        autoProveLean: autoProve,
        mcpEndpointUrl: `${window.location.origin}/mcp`,
        history: conversationHistory.slice(-10),
        contextAttachments: {
          includeDiagnostics: attachDiagnostics,
          includeActiveGraph: attachActiveGraph,
          mentionedModules
        }
      };

      const apiKey = loadSessionSecret(`leanui_key_${provId}`);
      const baseUrl = loadSessionSecret(`leanui_base_${provId}`);
      if (apiKey) config.apiKey = apiKey;
      if (baseUrl) config.baseUrl = baseUrl;

      if (provId === 'acp_local') {
        config.acpProtocolVersion = acpProtocolVersion;
        config.acpCommand = loadSessionSecret('leanui_acp_cmd') || 'node';
        const argsStr =
          loadSessionSecret('leanui_acp_args') || 'packages/agent-harness/dist/acp-stdio.js --lean-project lean';
        config.acpArgs = argsStr.split(/\s+/).filter(Boolean);
      } else if (provId === 'acp_remote') {
        config.acpProtocolVersion = acpProtocolVersion;
        if (activeAcpHttpSessionId) config.acpSessionId = activeAcpHttpSessionId;
        config.acpRemoteUrl = loadSessionSecret('leanui_acp_url') || `${window.location.origin}/acp`;
        const tok = loadSessionSecret('leanui_acp_token');
        if (tok) config.bearerToken = tok;
      }

      activeAbortCtrl = new AbortController();
      const resp = await fetch('/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, config }),
        signal: activeAbortCtrl.signal
      });
      if (!resp.ok || !resp.body) throw new Error(`Agent endpoint returned HTTP ${resp.status}`);

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf('\n\n')) !== -1) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const dataLine = chunk
            .split('\n')
            .filter((l) => l.startsWith('data:'))
            .map((l) => l.slice(5).trim())
            .join('\n');
          if (!dataLine) continue;
          let evt: HarnessStreamEvent;
          try {
            evt = JSON.parse(dataLine) as HarnessStreamEvent;
          } catch {
            continue;
          }

          if (evt.type === 'run_started') {
            activeRunId = evt.runId;
          } else if (evt.type === 'plan') {
            planDetails.hidden = false;
            const doneSteps = evt.steps.filter((s) => s.status === 'completed').length;
            planTitle.textContent = `Plan · ${doneSteps}/${evt.steps.length} steps`;
            planBody.innerHTML = evt.steps
              .map((s) => {
                const ico = s.status === 'completed' ? '✓' : s.status === 'in_progress' ? '▶' : s.status === 'failed' ? '✕' : '○';
                return `<div class="aiw-plan-step ${escapeHtml(s.status)}"><span>${ico}</span><span>${escapeHtml(s.title)}</span></div>`;
              })
              .join('');
          } else if (evt.type === 'thought' && evt.text) {
            thoughts.push(evt.text);
            thoughtDetails.hidden = false;
            thoughtBody.textContent = thoughts.join('\n');
          } else if (evt.type === 'tool_call' && evt.call) {
            toolRecords.push({ id: evt.call.id, name: evt.call.name, status: 'running', args: evt.call.args || {} });
            renderToolsBox();
          } else if (evt.type === 'tool_result' && evt.call) {
            const match = toolRecords.find((t) => t.id === evt.call.id) ?? toolRecords[toolRecords.length - 1];
            if (match) {
              match.status = evt.call.ok === false ? 'err' : 'ok';
              match.durationMs = evt.call.durationMs;
              match.output = evt.call.output;
            }
            renderToolsBox();
          } else if (evt.type === 'permission_request') {
            pendingPermissionRequestId = evt.requestId;
            permText.textContent = `Approve '${evt.toolName}'? ${evt.reason || ''}`;
            permArgs.textContent = JSON.stringify(evt.args || {}, null, 2);
            permBanner.hidden = false;
          } else if (evt.type === 'workspace_synced') {
            shouldPullSolution = true;
            syncBanner.hidden = false;
            syncBanner.innerHTML = `<span>✓ Verified '${escapeHtml(evt.solutionName)}' · ${evt.moduleCount} modules · ${evt.errorCount} err</span>`;
          } else if (evt.type === 'message_delta' && evt.text) {
            messageBuf += evt.text;
            proseEl.innerHTML = renderSimpleMarkdown(messageBuf);
          } else if (evt.type === 'genui' && evt.card) {
            const genEl = renderGenUiCardElement(evt.card, makeGenUiHost());
            genuiSlot.appendChild(genEl);
          } else if (evt.type === 'usage_update') {
            renderAcpUsageMeter({ used: evt.used, size: evt.size });
            usagePill.hidden = false;
            usagePill.textContent = `${formatTokensShort(evt.used)} / ${formatTokensShort(evt.size)}`;
          } else if (evt.type === 'available_commands' && Array.isArray(evt.commands)) {
            renderAcpAvailableCommands(evt.commands);
          } else if (evt.type === 'session_info' && evt.sessionId) {
            activeAcpHttpSessionId = evt.sessionId;
          } else if (evt.type === 'error') {
            cardEl.classList.add('is-error');
            runPill.className = 'aiw-run-pill error';
            runPill.innerHTML = '<span>✕ Error</span>';
            errorEl.hidden = false;
            errorEl.textContent = evt.message || 'Agent run failed';
          } else if (evt.type === 'completed') {
            const elapsed = Math.round(performance.now() - t0);
            if (evt.stopReason === 'error') {
              cardEl.classList.add('is-error');
              runPill.className = 'aiw-run-pill error';
              runPill.innerHTML = `<span>✕ Error · ${elapsed}ms</span>`;
              if (errorEl.hidden && evt.summary) {
                errorEl.hidden = false;
                errorEl.textContent = evt.summary;
              }
            } else {
              if (evt.toolCalls.length > 0) shouldPullSolution = true;
              if (!messageBuf && evt.summary) {
                messageBuf = evt.summary;
                proseEl.innerHTML = renderSimpleMarkdown(messageBuf);
              }
              runPill.className = 'aiw-run-pill done';
              runPill.innerHTML = `<span>✓ ${toolRecords.length} tools · ${elapsed}ms</span>`;
            }
          }
          smartScrollFeed();
        }
      }

      if (messageBuf.trim()) {
        conversationHistory.push({ role: 'user', text: prompt });
        conversationHistory.push({ role: 'assistant', text: messageBuf.trim() });
        if (conversationHistory.length > 20) conversationHistory = conversationHistory.slice(-20);
      }

      if (shouldPullSolution && autoSync) {
        const pulled = await pullSolutionFromServer(true);
        if (pulled) {
          syncBanner.hidden = false;
          const modTotal = pulled.projects.reduce((s, p) => s + p.modules.length, 0);
          syncBanner.innerHTML = `<span>✓ Synced '${escapeHtml(pulled.name)}' (${pulled.projects.length} proj · ${modTotal} mod)</span>`;
          showToast(`Agent synced '${pulled.name}' into Studio`);
        }
      }
      if (runPill.classList.contains('running')) {
        runPill.className = 'aiw-run-pill done';
        runPill.innerHTML = '<span>✓ Done</span>';
      }
      void probeBackends();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        runPill.className = 'aiw-run-pill';
        runPill.innerHTML = '<span>Stopped</span>';
      } else {
        cardEl.classList.add('is-error');
        runPill.className = 'aiw-run-pill error';
        runPill.innerHTML = '<span>✕ Error</span>';
        errorEl.hidden = false;
        errorEl.textContent = err instanceof Error ? err.message : String(err);
      }
    } finally {
      window.clearInterval(elapsedTimer);
      runBtn.disabled = false;
      stopBtn.hidden = true;
      permBanner.hidden = true;
      actionsRow.hidden = false;
      pendingPermissionRequestId = null;
      activeRunId = null;
      activeAbortCtrl = null;
      refreshContextBadge();
      smartScrollFeed();
    }
  };

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    void runAgent();
  });

  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.isComposing || e.keyCode === 229) return;
      chatForm.requestSubmit();
    }
  });

  stopBtn.addEventListener('click', async () => {
    activeAbortCtrl?.abort();
    if (activeRunId) {
      try {
        await fetch('/agent/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ runId: activeRunId })
        });
      } catch {
        // ignore
      }
    }
  });

  // =========================================================================
  // BACKEND PROBE (/mcp/info, tools/list, /agent/info)
  // =========================================================================
  const probeBackends = async () => {
    let mcpOk = false;
    let toolCount = 54;
    if (typeof location !== 'undefined' && /\.github\.io$/i.test(location.hostname)) {
      mcpCountBadge.textContent = String(toolCount);
      acpStatTools.textContent = `${toolCount} MCP`;
      return;
    }
    try {
      const [mcpRes, agentRes] = await Promise.all([fetch('/mcp/info'), fetch('/agent/info')]);
      if (mcpRes.ok) {
        const info = (await mcpRes.json()) as McpInfoResponse;
        mcpOk = true;
        toolCount = info.toolCount;
        mcpCountBadge.textContent = String(toolCount);
        acpStatTools.textContent = `${toolCount} MCP`;
      }
      if (agentRes.ok) {
        const aInfo = (await agentRes.json()) as AgentInfoResponse;
        const maxSupported = aInfo.acpLatestProtocolVersion ?? aInfo.acpProtocolVersion;
        if (acpProtocolVersion > maxSupported) {
          acpProtocolVersion = maxSupported >= 2 ? 2 : 1;
        }
        acpVerBadge.textContent = `v${acpProtocolVersion}`;
        acpStatProto.textContent = `ACP v${acpProtocolVersion}`;
        if (Array.isArray(aInfo.acpAvailableCommands)) {
          renderAcpAvailableCommands(aInfo.acpAvailableCommands);
        }
        if (Array.isArray(aInfo.acpActiveSessions)) {
          renderAcpSessionsList(aInfo.acpActiveSessions);
        }
        if (Array.isArray(aInfo.providers) && aInfo.providers.length) {
          providersCatalog = aInfo.providers;
          // Auto-migrate stale persisted model IDs if they no longer exist in the live discovered catalog
          const activeMeta = providersCatalog.find((p) => p.provider === activeProvider);
          if (activeMeta && activeMeta.models.length > 0 && !activeMeta.models.includes(activeModel)) {
            activeModel = activeMeta.defaultModel || activeMeta.models[0];
          }
        }
        if (Array.isArray(aInfo.acpModels) && aInfo.acpModels.length) {
          acpModelsCatalog = aInfo.acpModels.map((m) => ({
            id: m.modelId || m.value || '',
            name: m.name,
            provider: 'acp_remote',
            description: m.description,
            supportsReasoning: true
          }));
          populateAcpModelDropdown();
        }
        renderModelPopoverList();
        updateTriggerDisplay();

        if (Array.isArray(aInfo.detectedAgents)) {
          detectedList.innerHTML = aInfo.detectedAgents
            .map((a) => {
              const isReady = a.installed && a.authenticated !== false;
              const verTxt = a.installed ? a.version || 'installed' : 'not installed';
              const authTxt = a.installed ? a.authStatus || '' : '';
              const dotClass = !a.installed ? 'off' : isReady ? 'on' : 'warn';
              return `
                <div class="aiw-agent-card">
                  <div class="aiw-agent-card-info">
                    <div class="aiw-agent-card-top">
                      <span class="aiw-dot ${dotClass}" title="${escapeHtml(authTxt || verTxt)}"></span>
                      <span class="aiw-agent-card-name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</span>
                    </div>
                    <div class="aiw-agent-card-sub">
                      <code>${escapeHtml(a.command)}</code>
                      <span>·</span>
                      <span class="aiw-agent-card-ver" title="${escapeHtml(verTxt)}">${escapeHtml(verTxt)}</span>
                    </div>
                    ${authTxt ? `<div class="aiw-agent-auth-line ${isReady ? 'ok' : 'warn'}" title="${escapeHtml(authTxt)}">${escapeHtml(authTxt)}</div>` : ''}
                  </div>
                  <div class="aiw-agent-card-acts">
                    <button type="button" class="aiw-icon-btn" data-use-provider="${escapeHtml(a.provider)}">Chat →</button>
                  </div>
                </div>
              `;
            })
            .join('');
          detectedList.querySelectorAll<HTMLButtonElement>('[data-use-provider]').forEach((b) => {
            b.addEventListener('click', () => {
              const prov = b.dataset.useProvider || 'leanui_builtin';
              selectProvider(prov, { openConnIfNeeded: false });
              activateTab('agent');
              showToast(`Switched to ${providerShortLabel(prov)}`);
            });
          });
        }
      }
      if (mcpOk) {
        statusPill.className = 'aiw-status-badge ok';
        statusText.innerHTML = `Live<span class="aiw-status-text-long"> · ${toolCount}</span>`;
        const listRes = (await callLocalMcp('tools/list', {})) as { result?: { tools?: McpToolDescriptor[] } };
        if (Array.isArray(listRes?.result?.tools) && listRes.result.tools.length) {
          allMcpTools = listRes.result.tools;
          renderMcpExplorer();
        }
        void fetchLiveModelsFor(activeProvider, { silent: true });
      } else {
        statusPill.className = 'aiw-status-badge';
        statusText.textContent = 'Offline';
      }
    } catch {
      statusPill.className = 'aiw-status-badge';
      statusText.textContent = 'Offline';
    }
  };

  renderMcpExplorer();
  void probeBackends();
}
