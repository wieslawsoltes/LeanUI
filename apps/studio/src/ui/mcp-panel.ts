import { escapeHtml, type LeanUISolution, type SpecGraph } from '@leanui/core';
import { syncActiveModuleToSolution, toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { showToast } from './dom.js';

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

interface McpToolSchema {
  type?: string;
  required?: string[];
  properties?: Record<string, { type?: string; description?: string; enum?: string[] }>;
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
  acpCapable: boolean;
  authHint: string;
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
  type: 'select';
  currentValue: string;
  options: Array<{ value: string; name: string; description?: string }>;
}

interface AgentInfoResponse {
  acpProtocolVersion: number;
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
  | { type: 'workspace_synced'; solutionName: string; activeGraphTitle: string; moduleCount: number; errorCount: number }
  | { type: 'completed'; stopReason: string; summary: string; toolCalls: AgentToolCallRecord[] }
  | { type: 'error'; message: string };

type ToolCategory = 'All' | 'Solution' | 'Graph' | 'Templates' | 'Design' | 'Proofs' | 'Debug' | 'Data' | 'Build';

const TOOL_CATEGORIES: ToolCategory[] = ['All', 'Solution', 'Graph', 'Templates', 'Design', 'Proofs', 'Debug', 'Data', 'Build'];

function categorizeMcpTool(name: string): Exclude<ToolCategory, 'All'> {
  if (/(solution|module|workflow|architecture)/.test(name)) return 'Solution';
  if (/(template)/.test(name)) return 'Templates';
  if (/(design|wcag|style|resource)/.test(name)) return 'Design';
  if (/(prove|proof|verify|lean)/.test(name)) return 'Proofs';
  if (/(debug|trace|state_machine|diff)/.test(name)) return 'Debug';
  if (/(data_)/.test(name)) return 'Data';
  if (/(build|generate|code)/.test(name)) return 'Build';
  return 'Graph';
}

const DEFAULT_TOOL_ARGS: Record<string, Record<string, unknown>> = {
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
    icon: '⊞',
    title: 'Scaffold MVVM Solution',
    desc: 'Create a structured multi-project MVVM app + verified ControlTemplate.',
    prompt: 'Create a new mvvm_app solution named AgentBuiltApp and add a control template'
  },
  {
    icon: '⬡',
    title: 'Add View + ViewModel',
    desc: 'Generate wired View & ViewModel modules and verify contracts.',
    prompt: 'Add a new ViewModel and View module, wire interactive controls, and verify the solution'
  },
  {
    icon: 'λ',
    title: 'Author Lean 4 Theorem',
    desc: 'Add a formal Lean 4 proof node and verify all invariants.',
    prompt: 'Add a Lean 4 theorem proof node to the active module and verify all invariants'
  },
  {
    icon: '✓',
    title: 'Audit & Verify Solution',
    desc: 'Inspect architecture, WCAG contrast, and verification diagnostics.',
    prompt: 'Inspect the active solution overview, run verification, and audit design system contrast'
  }
];

const FALLBACK_MODES: Array<{ id: string; name: string }> = [
  { id: 'full', name: 'Full Autonomous' },
  { id: 'builder', name: 'Builder (Full IDE)' },
  { id: 'architect', name: 'Architect (Multi-View)' },
  { id: 'plan', name: 'Plan Only (No Writes)' },
  { id: 'verifier', name: 'Verifier (Prove & Audit)' },
  { id: 'debug', name: 'Debugger (Trace & Tests)' },
  { id: 'read_only', name: 'Read-Only (Inspect)' }
];

const FALLBACK_REASONING: Array<{ value: string; name: string }> = [
  { value: 'off', name: 'Off (Direct)' },
  { value: 'minimal', name: 'Minimal (~512t)' },
  { value: 'low', name: 'Low (~2k)' },
  { value: 'medium', name: 'Medium (~8k)' },
  { value: 'high', name: 'High (~16k)' },
  { value: 'max', name: 'Max (Deep Think ~32k)' }
];

const FALLBACK_APPROVALS: Array<{ value: string; name: string }> = [
  { value: 'full_auto', name: 'Full Auto (Unrestricted)' },
  { value: 'auto', name: 'Auto (Safe Edits)' },
  { value: 'ask_destructive', name: 'Ask on Destructive' },
  { value: 'ask', name: 'Ask Before Write' },
  { value: 'plan_only', name: 'Plan Only (No Writes)' },
  { value: 'read_only', name: 'Read-Only Gate' }
];

const FALLBACK_PROVIDERS: ProviderCatalogEntry[] = [
  { provider: 'leanui_builtin', label: 'Built-In Architect', authMode: 'none', category: 'builtin', defaultModel: 'leanui-architect-v1', models: ['leanui-architect-v1', 'leanui-verifier-v1'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Deterministic offline LeanUI architect using all 41 MCP tools.' },
  { provider: 'gemini', label: 'Google Gemini API', authMode: 'api_key', category: 'api', defaultModel: 'gemini-2.5-pro', models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3-pro-preview', 'gemini-2.0-flash'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Native Gemini function-calling loop with thinkingBudget over all 41 MCP tools.', envVarHint: 'GEMINI_API_KEY' },
  { provider: 'openai_codex', label: 'OpenAI / Codex API', authMode: 'api_key', category: 'api', defaultModel: 'gpt-5-codex', models: ['gpt-5-codex', 'gpt-5', 'gpt-5-mini', 'o3', 'o4-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4o'], supportsReasoning: true, defaultReasoning: 'medium', description: 'OpenAI Chat/Codex function-calling loop with reasoning_effort over all 41 MCP tools.', envVarHint: 'OPENAI_API_KEY' },
  { provider: 'claude', label: 'Anthropic Claude API', authMode: 'api_key', category: 'api', defaultModel: 'claude-sonnet-4-5', models: ['claude-opus-4-1', 'claude-sonnet-4-5', 'claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Anthropic Messages API native tool_use loop with Extended Thinking over all 41 MCP tools.', envVarHint: 'ANTHROPIC_API_KEY' },
  { provider: 'claude_code_sub', label: 'Claude Code CLI', authMode: 'subscription', category: 'subscription', defaultModel: 'sonnet', models: ['claude-code-subscription', 'opus', 'sonnet', 'haiku', 'claude-opus-4-1', 'claude-sonnet-4-5'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local Claude Code CLI with your Pro/Max/Team subscription & LeanUI MCP attached.', cliCommand: 'claude' },
  { provider: 'codex_sub', label: 'OpenAI Codex CLI', authMode: 'subscription', category: 'subscription', defaultModel: 'gpt-5-codex', models: ['codex-subscription', 'gpt-5-codex', 'gpt-5', 'o3', 'o4-mini'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local OpenAI Codex CLI with your ChatGPT Plus/Pro/Team subscription & LeanUI MCP attached.', cliCommand: 'codex' },
  { provider: 'gemini_cli_sub', label: 'Gemini CLI', authMode: 'subscription', category: 'subscription', defaultModel: 'gemini-2.5-pro', models: ['gemini-cli-subscription', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-3-pro-preview'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Local Gemini CLI with your Google account subscription & LeanUI MCP attached.', cliCommand: 'gemini' },
  { provider: 'acp_local', label: 'Local ACP (STDIO)', authMode: 'none', category: 'acp', defaultModel: 'leanui_builtin:leanui-architect-v1', models: ['leanui_builtin:leanui-architect-v1', 'gemini:gemini-2.5-pro', 'openai_codex:gpt-5-codex', 'claude:claude-sonnet-4-5'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Connects over ACP v1 JSON-RPC STDIO with full model, mode, reasoning & approval controls.' },
  { provider: 'acp_remote', label: 'Remote ACP (HTTP)', authMode: 'bearer', category: 'acp', defaultModel: 'leanui_builtin:leanui-architect-v1', models: ['leanui_builtin:leanui-architect-v1', 'gemini:gemini-2.5-pro', 'openai_codex:gpt-5-codex', 'claude:claude-sonnet-4-5'], supportsReasoning: true, defaultReasoning: 'medium', description: 'Connects over ACP v1 JSON-RPC HTTP + Bearer token with full model, mode, reasoning & approval controls.' }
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
    // ignore storage restrictions
  }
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
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  const formatProse = (chunk: string) => {
    const lines = chunk.split('\n');
    const out: string[] = [];
    let inList = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        continue;
      }
      if (/^[-*•]\s+/.test(trimmed)) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        out.push(`<li>${formatInline(trimmed.replace(/^[-*•]\s+/, ''))}</li>`);
      } else {
        if (inList) {
          out.push('</ul>');
          inList = false;
        }
        out.push(`<p>${formatInline(trimmed)}</p>`);
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  };

  while ((match = codeRegex.exec(text)) !== null) {
    if (match.index > lastIdx) blocks.push(formatProse(text.slice(lastIdx, match.index)));
    blocks.push(`<pre><code>${escapeHtml(match[2].trimEnd())}</code></pre>`);
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) blocks.push(formatProse(text.slice(lastIdx)));
  return blocks.join('');
}

function providerShortLabel(providerId: string, catalog: ProviderCatalogEntry[]): string {
  const m = catalog.find((p) => p.provider === providerId) ?? FALLBACK_PROVIDERS.find((p) => p.provider === providerId);
  if (!m) return providerId;
  return m.label.replace(/\s*\([^)]*\)/g, '').trim();
}

export function initMcpPanel(
  state: StudioState,
  callbacks: StudioCallbacks,
  loadGraphFromMcp: (graph: SpecGraph) => void
): void {
  const host = document.getElementById('mcpPanelBody');
  if (!host) return;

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
          protocol: 'acp/v1'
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
      protocolVersion: 1
    },
    null,
    2
  );

  let providersCatalog: ProviderCatalogEntry[] = [...FALLBACK_PROVIDERS];
  let acpModelsCatalog: AcpOptionItem[] = FALLBACK_PROVIDERS.filter((p) => p.category !== 'acp').flatMap((p) =>
    p.models.map((m) => ({ modelId: `${p.provider}:${m}`, name: `${providerShortLabel(p.provider, FALLBACK_PROVIDERS)} — ${m}` }))
  );
  let allMcpTools: McpToolDescriptor[] = Object.keys(DEFAULT_TOOL_ARGS).map((name) => ({ name }));
  let selectedMcpCategory: ToolCategory = 'All';
  let selectedMcpToolName = 'get_solution_overview';
  let activeRunId: string | null = null;
  let activeAbortCtrl: AbortController | null = null;
  let pendingPermissionRequestId: string | null = null;
  let activeAcpHttpSessionId: string | null = null;
  let hasConversation = false;

  host.innerHTML = `
    <div class="aiw-root">
      <!-- COMPACT SINGLE-ROW HEADER -->
      <header class="aiw-header">
        <div class="aiw-header-left">
          <div class="aiw-tabs" role="tablist" aria-label="Agent Harness, MCP & ACP">
            <button type="button" class="aiw-tab active" data-mcp-tab="agent" role="tab" aria-selected="true">Agent</button>
            <button type="button" class="aiw-tab" data-mcp-tab="mcp" role="tab" aria-selected="false" id="mcpToolsTabBtn">MCP <span class="aiw-tab-count" id="mcpCountBadge">41</span></button>
            <button type="button" class="aiw-tab" data-mcp-tab="acp" role="tab" aria-selected="false">ACP <span class="aiw-tab-count" id="acpVerBadge">v1</span></button>
          </div>
          <span class="aiw-status-badge" id="mcpStatusPill" title="Live server connection status">
            <span class="aiw-status-dot"></span>
            <span id="mcpStatusText">Connecting…</span>
          </span>
        </div>
        <div class="aiw-header-right">
          <button type="button" class="aiw-icon-btn" id="mcpPushSlnBtn" title="Push entire active Studio Solution to live /mcp & /acp server">↑<span class="aiw-sync-lbl"> Push</span></button>
          <button type="button" class="aiw-icon-btn" id="mcpPullSlnBtn" title="Pull Solution changes from /mcp & /acp into Studio">↓<span class="aiw-sync-lbl"> Pull</span></button>
          <button type="button" class="aiw-icon-btn" id="aiwSettingsBtn" title="Configure Provider, Model, Reasoning, Mode, Approval & Auth" aria-expanded="false">⚙</button>
          <button type="button" class="aiw-icon-btn" id="aiwNewChatBtn" title="Start a clean agent conversation">+</button>
        </div>
      </header>

      <!-- TAB 1: CHAT-FIRST AGENT HARNESS -->
      <section class="aiw-pane" id="agentTabPane" data-pane="agent">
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

        <!-- Collapsible Provider, Model, Reasoning, Mode & Approval Drawer -->
        <div class="aiw-settings-drawer scroller" id="aiwSettingsDrawer" hidden>
          <div class="aiw-settings-hdr">
            <span>Agent Model, Reasoning, Mode &amp; Approval</span>
            <button type="button" class="aiw-icon-btn" id="aiwCloseSettingsBtn" aria-label="Close settings">✕</button>
          </div>
          <div class="aiw-settings-grid">
            <label class="aiw-field full">
              <span>Provider</span>
              <select id="agentProviderSelect" class="select-ctrl" aria-label="Coding Agent Provider">
                <optgroup label="Built-In (Offline · No Key)">
                  <option value="leanui_builtin">LeanUI Built-In Architect</option>
                </optgroup>
                <optgroup label="Token / API Key (41 MCP Tools)">
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai_codex">OpenAI / Codex API</option>
                  <option value="claude">Anthropic Claude API</option>
                </optgroup>
                <optgroup label="Subscription Local Coding CLI">
                  <option value="claude_code_sub">Claude Code CLI (Subscription)</option>
                  <option value="codex_sub">OpenAI Codex CLI (Subscription)</option>
                  <option value="gemini_cli_sub">Gemini CLI (Subscription)</option>
                </optgroup>
                <optgroup label="Agent Client Protocol (ACP v1)">
                  <option value="acp_local">Local ACP Agent (STDIO)</option>
                  <option value="acp_remote">Remote ACP Agent (HTTP + Bearer)</option>
                </optgroup>
              </select>
            </label>

            <label class="aiw-field full">
              <span>Model</span>
              <select id="agentModelSelect" class="select-ctrl mono" aria-label="Select Model"></select>
            </label>

            <label class="aiw-field full" id="agentCustomModelWrap" hidden>
              <span>Custom Model ID</span>
              <input id="agentModelInput" class="input-ctrl mono" placeholder="Enter custom model id…" aria-label="Custom Model ID" />
            </label>

            <label class="aiw-field">
              <span>Mode</span>
              <select id="agentModeSelect" class="select-ctrl" aria-label="Agent Mode">
                ${FALLBACK_MODES.map((m) => `<option value="${m.id}" ${m.id === 'builder' ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
              </select>
            </label>

            <label class="aiw-field">
              <span>Reasoning</span>
              <select id="agentReasoningSelect" class="select-ctrl" aria-label="Reasoning Effort">
                ${FALLBACK_REASONING.map((r) => `<option value="${r.value}" ${r.value === 'medium' ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')}
              </select>
            </label>

            <label class="aiw-field full">
              <span>Approval Policy</span>
              <select id="agentPermSelect" class="select-ctrl" aria-label="Approval Policy">
                ${FALLBACK_APPROVALS.map((a) => `<option value="${a.value}" ${a.value === 'auto' ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('')}
              </select>
            </label>
          </div>
          <div id="agentAuthBar" hidden></div>
          <div class="aiw-toggles-row">
            <label class="aiw-toggle" title="Push Studio Solution before run and pull changes live into Canvas & Explorer">
              <input type="checkbox" id="agentAutoSyncChk" checked />
              <span>Auto-Sync Studio</span>
            </label>
            <label class="aiw-toggle" title="Run real Lean 4 theorem prover after edits">
              <input type="checkbox" id="agentAutoProveChk" />
              <span>Auto-Prove Lean 4</span>
            </label>
          </div>
        </div>

        <!-- Bottom-Pinned Modern Chat Composer -->
        <div class="aiw-composer-wrap">
          <form id="agentChatForm" class="aiw-composer">
            <label for="agentPromptInput" class="aiw-sr-only">Message coding agent</label>
            <textarea
              id="agentPromptInput"
              class="aiw-composer-input"
              placeholder="Ask the agent to build a Solution, wire Views &amp; ViewModels, create ControlTemplates, or prove theorems…"
            ></textarea>
            <div class="aiw-composer-bar">
              <div class="aiw-composer-left">
                <button type="button" class="aiw-provider-pill" id="aiwProviderPillBtn" title="Configure Provider, Model, Reasoning, Mode & Approval">
                  <span class="aiw-provider-pill-txt" id="aiwProviderPillTxt">Built-In Architect</span>
                  <span aria-hidden="true">▾</span>
                </button>
                <span class="aiw-mode-chip" id="aiwModeChip" title="Active Mode & Approval Policy">builder</span>
                <span class="aiw-mode-chip" id="aiwReasonChip" title="Reasoning Effort">med</span>
              </div>
              <div class="aiw-composer-right">
                <button type="button" class="aiw-stop-btn" id="agentStopBtn" hidden>⏹ Stop</button>
                <button type="submit" class="aiw-send-btn" id="agentRunBtn">▶ Send</button>
              </div>
            </div>
          </form>
        </div>
      </section>

      <!-- TAB 2: 41-TOOL MCP EXPLORER & RUNNER -->
      <section class="aiw-pane" id="mcpTabPane" data-pane="mcp" hidden>
        <div class="aiw-mcp-wrap">
          <div class="aiw-mcp-toolbar">
            <div class="aiw-mcp-search-row">
              <label for="mcpToolFilter" class="aiw-sr-only">Search MCP tools</label>
              <input id="mcpToolFilter" class="input-ctrl mono" placeholder="Search 41 MCP tools…" />
              <select id="mcpToolSelect" class="select-ctrl mono aiw-sr-only" aria-label="Select MCP Tool"></select>
            </div>
            <div class="aiw-cat-strip" id="mcpCatStrip" role="group" aria-label="Filter MCP tools by category"></div>
          </div>

          <div class="aiw-mcp-split">
            <div class="aiw-mcp-list scroller" id="mcpToolList" role="listbox" aria-label="MCP Tools"></div>
            <div class="aiw-mcp-detail scroller">
              <div class="aiw-mcp-detail-head">
                <span class="aiw-mcp-detail-title" id="mcpActiveToolTitle">get_solution_overview</span>
                <div style="display:flex;gap:5px">
                  <button type="button" class="aiw-icon-btn" id="mcpResetArgsBtn" title="Reset example arguments">↺ Reset</button>
                  <button type="button" class="aiw-send-btn" id="mcpRunToolBtn">▶ Execute</button>
                </div>
              </div>
              <div class="aiw-mcp-detail-desc" id="mcpToolDesc">Select any of the 41 LeanUI MCP tools to inspect parameters and invoke live JSON-RPC 2.0.</div>
              <div class="aiw-param-pills" id="mcpParamPills"></div>
              <label for="mcpArgsInput" class="aiw-sr-only">MCP Tool Arguments JSON</label>
              <textarea id="mcpArgsInput" class="aiw-json-editor" spellcheck="false">{}</textarea>
              <div class="aiw-output-box">
                <div class="aiw-output-bar">
                  <span id="mcpOutputStatus">Response</span>
                  <button type="button" class="aiw-icon-btn" id="mcpCopyOutBtn" style="height:20px">Copy</button>
                </div>
                <pre id="mcpOutputPre" class="aiw-code-pre scroller">Click "▶ Execute" to invoke this tool against the shared live server.</pre>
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

      <!-- TAB 3: ACP v1 LOCAL & REMOTE HUB -->
      <section class="aiw-pane" id="acpTabPane" data-pane="acp" hidden>
        <div class="aiw-acp-scroll scroller">
          <div class="aiw-acp-stats">
            <div class="aiw-stat-card">
              <span class="aiw-stat-lbl">Protocol</span>
              <span class="aiw-stat-val" id="acpStatProto">ACP v1</span>
            </div>
            <div class="aiw-stat-card">
              <span class="aiw-stat-lbl">Models</span>
              <span class="aiw-stat-val" id="acpStatModels">${acpModelsCatalog.length}</span>
            </div>
            <div class="aiw-stat-card">
              <span class="aiw-stat-lbl">Tool Bridge</span>
              <span class="aiw-stat-val" id="acpStatTools">41 MCP</span>
            </div>
          </div>

          <!-- LIVE ACP v1 SESSION CONFIGURATOR (Models, Reasoning, Full Mode & All Approvals) -->
          <div class="aiw-section">
            <div class="aiw-section-hdr">
              <span>ACP Session Model, Reasoning &amp; Approval</span>
              <span class="aiw-mode-chip" id="acpSessionBadge">ready</span>
            </div>
            <div class="aiw-handshake-card">
              <div class="aiw-settings-grid">
                <label class="aiw-field full">
                  <span>ACP Model (<code>session/set_model</code>)</span>
                  <select id="acpCfgModelSelect" class="select-ctrl mono" aria-label="ACP Session Model"></select>
                </label>
                <label class="aiw-field">
                  <span>Mode (<code>session/set_mode</code>)</span>
                  <select id="acpCfgModeSelect" class="select-ctrl" aria-label="ACP Session Mode">
                    ${FALLBACK_MODES.map((m) => `<option value="${m.id}" ${m.id === 'full' ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
                  </select>
                </label>
                <label class="aiw-field">
                  <span>Reasoning (<code>reasoning_effort</code>)</span>
                  <select id="acpCfgReasoningSelect" class="select-ctrl" aria-label="ACP Reasoning Effort">
                    ${FALLBACK_REASONING.map((r) => `<option value="${r.value}" ${r.value === 'high' ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')}
                  </select>
                </label>
                <label class="aiw-field">
                  <span>Approval (<code>approval_policy</code>)</span>
                  <select id="acpCfgApprovalSelect" class="select-ctrl" aria-label="ACP Approval Policy">
                    ${FALLBACK_APPROVALS.map((a) => `<option value="${a.value}" ${a.value === 'full_auto' ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('')}
                  </select>
                </label>
                <label class="aiw-field">
                  <span>Auto-Prove Lean 4</span>
                  <select id="acpCfgProveSelect" class="select-ctrl" aria-label="ACP Auto Prove Lean">
                    <option value="false">Off (Static Verify)</option>
                    <option value="true">On (Real Lean 4)</option>
                  </select>
                </label>
              </div>
              <div class="aiw-handshake-btns">
                <button type="button" class="aiw-send-btn" id="acpTestLocalBtn">⚡ Test Local STDIO</button>
                <button type="button" class="aiw-icon-btn" id="acpTestRemoteBtn" style="height:26px;padding:0 10px">🌐 Test Remote HTTP</button>
                <button type="button" class="aiw-icon-btn" id="acpApplyToChatBtn" style="height:26px;padding:0 10px">Chat via ACP →</button>
              </div>
              <div id="acpHandshakeSummary" class="aiw-handshake-result">Select ACP model, mode, reasoning &amp; approval above, then run a live ACP v1 handshake or jump into Chat.</div>
              <details class="aiw-disclosure" id="acpRawDetails">
                <summary><span>Raw ACP JSON-RPC Handshake &amp; ConfigOptions</span><span>▾</span></summary>
                <div class="aiw-disclosure-body" style="padding:0">
                  <pre id="acpHandshakeOut" class="aiw-code-pre scroller" style="max-height:160px">No handshake run yet.</pre>
                </div>
              </details>
            </div>
          </div>

          <div class="aiw-section">
            <div class="aiw-section-hdr">
              <span>Local Subscription &amp; Coding Agents</span>
              <button type="button" class="aiw-icon-btn" id="acpRescanBtn" style="height:20px">↻ Rescan</button>
            </div>
            <div id="acpDetectedList" class="aiw-agent-cards">
              <div class="aiw-handshake-result">Scanning local PATH for Claude Code, Codex, Gemini CLI, OpenCode, and Goose…</div>
            </div>
          </div>

          <div class="aiw-section">
            <div class="aiw-section-hdr">
              <span>ACP Server Integration Configs</span>
            </div>
            <details class="aiw-disclosure">
              <summary><span>Zed / JetBrains Local STDIO Config</span><span>▾</span></summary>
              <div class="aiw-disclosure-body">
                <div><button type="button" class="aiw-icon-btn" id="acpCopyStdioBtn">⧉ Copy STDIO JSON</button></div>
                <pre class="aiw-code-pre scroller" style="max-height:130px">${escapeHtml(acpStdioSnippet)}</pre>
              </div>
            </details>
            <details class="aiw-disclosure">
              <summary><span>Remote HTTP + Bearer Endpoint Config</span><span>▾</span></summary>
              <div class="aiw-disclosure-body">
                <div><button type="button" class="aiw-icon-btn" id="acpCopyHttpBtn">⧉ Copy HTTP JSON</button></div>
                <pre class="aiw-code-pre scroller" style="max-height:110px">${escapeHtml(acpRemoteSnippet)}</pre>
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
  const settingsBtn = host.querySelector<HTMLButtonElement>('#aiwSettingsBtn')!;
  const settingsDrawer = host.querySelector<HTMLElement>('#aiwSettingsDrawer')!;
  const closeSettingsBtn = host.querySelector<HTMLButtonElement>('#aiwCloseSettingsBtn')!;
  const newChatBtn = host.querySelector<HTMLButtonElement>('#aiwNewChatBtn')!;

  // Agent elements
  const feedEl = host.querySelector<HTMLElement>('#agentFeed')!;
  const chatForm = host.querySelector<HTMLFormElement>('#agentChatForm')!;
  const providerSelect = host.querySelector<HTMLSelectElement>('#agentProviderSelect')!;
  const modelSelect = host.querySelector<HTMLSelectElement>('#agentModelSelect')!;
  const customModelWrap = host.querySelector<HTMLElement>('#agentCustomModelWrap')!;
  const modelInput = host.querySelector<HTMLInputElement>('#agentModelInput')!;
  const modeSelect = host.querySelector<HTMLSelectElement>('#agentModeSelect')!;
  const reasoningSelect = host.querySelector<HTMLSelectElement>('#agentReasoningSelect')!;
  const permSelect = host.querySelector<HTMLSelectElement>('#agentPermSelect')!;
  const autoProveChk = host.querySelector<HTMLInputElement>('#agentAutoProveChk')!;
  const autoSyncChk = host.querySelector<HTMLInputElement>('#agentAutoSyncChk')!;
  const authBar = host.querySelector<HTMLElement>('#agentAuthBar')!;
  const promptInput = host.querySelector<HTMLTextAreaElement>('#agentPromptInput')!;
  const runBtn = host.querySelector<HTMLButtonElement>('#agentRunBtn')!;
  const stopBtn = host.querySelector<HTMLButtonElement>('#agentStopBtn')!;
  const providerPillBtn = host.querySelector<HTMLButtonElement>('#aiwProviderPillBtn')!;
  const providerPillTxt = host.querySelector<HTMLElement>('#aiwProviderPillTxt')!;
  const modeChip = host.querySelector<HTMLElement>('#aiwModeChip')!;
  const reasonChip = host.querySelector<HTMLElement>('#aiwReasonChip')!;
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
  const activeToolTitle = host.querySelector<HTMLElement>('#mcpActiveToolTitle')!;
  const toolDesc = host.querySelector<HTMLElement>('#mcpToolDesc')!;
  const paramPills = host.querySelector<HTMLElement>('#mcpParamPills')!;
  const argsInput = host.querySelector<HTMLTextAreaElement>('#mcpArgsInput')!;
  const outputPre = host.querySelector<HTMLElement>('#mcpOutputPre')!;
  const outputStatus = host.querySelector<HTMLElement>('#mcpOutputStatus')!;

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

  const getActiveModelValue = () =>
    modelSelect.value === '__custom__' ? modelInput.value.trim() : modelSelect.value;

  const populateAcpModelDropdown = () => {
    const prev = acpCfgModelSelect.value;
    acpCfgModelSelect.innerHTML = acpModelsCatalog
      .map((m) => {
        const val = m.modelId || m.value || '';
        return `<option value="${escapeHtml(val)}">${escapeHtml(m.name || val)}</option>`;
      })
      .join('');
    if (prev && [...acpCfgModelSelect.options].some((o) => o.value === prev)) {
      acpCfgModelSelect.value = prev;
    }
    acpStatModels.textContent = String(acpModelsCatalog.length);
  };
  populateAcpModelDropdown();

  const populateAgentModelDropdown = (provId: string) => {
    const meta =
      providersCatalog.find((p) => p.provider === provId) ??
      FALLBACK_PROVIDERS.find((p) => p.provider === provId);
    let optionsHtml = '';
    if (provId === 'acp_local' || provId === 'acp_remote') {
      optionsHtml = acpModelsCatalog
        .map((m) => {
          const val = m.modelId || m.value || '';
          return `<option value="${escapeHtml(val)}">${escapeHtml(m.name || val)}</option>`;
        })
        .join('');
    } else {
      const models = meta?.models?.length ? meta.models : [meta?.defaultModel || 'leanui-architect-v1'];
      optionsHtml = models.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
    }
    optionsHtml += '<option value="__custom__">Custom model ID…</option>';
    modelSelect.innerHTML = optionsHtml;
    if (meta?.defaultModel && [...modelSelect.options].some((o) => o.value === meta.defaultModel)) {
      modelSelect.value = meta.defaultModel;
    }
    customModelWrap.hidden = modelSelect.value !== '__custom__';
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
    settingsBtn.hidden = tabId !== 'agent';
  };
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => activateTab((btn.dataset.mcpTab as 'agent' | 'mcp' | 'acp') || 'agent'));
  });

  // Settings drawer toggle
  const setSettingsOpen = (open: boolean) => {
    settingsDrawer.hidden = !open;
    settingsBtn.classList.toggle('active', open);
    settingsBtn.setAttribute('aria-expanded', String(open));
  };
  settingsBtn.addEventListener('click', () => setSettingsOpen(settingsDrawer.hidden));
  providerPillBtn.addEventListener('click', () => setSettingsOpen(settingsDrawer.hidden));
  closeSettingsBtn.addEventListener('click', () => setSettingsOpen(false));

  const updateComposerBadges = () => {
    const provId = providerSelect.value;
    const shortName = providerShortLabel(provId, providersCatalog);
    const mod = getActiveModelValue();
    const compactMod = mod.includes(':') ? mod.split(':')[1] : mod;
    providerPillTxt.textContent =
      compactMod && provId !== 'leanui_builtin' ? `${shortName} · ${compactMod}` : shortName;
    const permShort =
      permSelect.value === 'full_auto'
        ? 'full-auto'
        : permSelect.value === 'ask'
          ? 'ask'
          : permSelect.value === 'ask_destructive'
            ? 'ask-del'
            : permSelect.value === 'plan_only'
              ? 'plan'
              : permSelect.value === 'read_only'
                ? 'RO'
                : '';
    modeChip.textContent = permShort && modeSelect.value !== permShort ? `${modeSelect.value}·${permShort}` : modeSelect.value;
    const rVal = reasoningSelect.value;
    reasonChip.textContent = rVal === 'off' ? 'no-think' : rVal === 'medium' ? 'med' : rVal;
  };

  // Render Welcome Empty State
  const renderWelcome = () => {
    hasConversation = false;
    feedEl.innerHTML = `
      <div class="aiw-welcome">
        <div class="aiw-welcome-hero">
          <div class="aiw-welcome-title">
            <span>LeanUI Coding Agent</span>
            <span class="aiw-mode-chip">41 MCP · ACP v1</span>
          </div>
          <div class="aiw-welcome-sub">
            Build multi-project Solutions, wire Views &amp; ViewModels, craft ControlTemplates, and prove Lean 4 theorems with full model, reasoning, mode &amp; approval control across Built-In, Gemini/Codex/Claude APIs, Subscription CLIs &amp; ACP v1.
          </div>
        </div>
        <div class="aiw-starter-grid">
          ${STARTER_CARDS.map(
            (s, i) => `
              <button type="button" class="aiw-starter-card" data-starter-idx="${i}">
                <span class="aiw-starter-head"><span>${s.icon}</span><span>${escapeHtml(s.title)}</span></span>
                <span class="aiw-starter-desc">${escapeHtml(s.desc)}</span>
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
          promptInput.value = STARTER_CARDS[idx].prompt;
          promptInput.focus();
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

  // Render dynamic auth inputs for selected provider
  const renderAuthBar = () => {
    const provId = providerSelect.value;
    const meta =
      providersCatalog.find((p) => p.provider === provId) ??
      FALLBACK_PROVIDERS.find((p) => p.provider === provId);
    populateAgentModelDropdown(provId);
    updateComposerBadges();

    if (!meta || meta.category === 'builtin') {
      authBar.hidden = true;
      authBar.innerHTML = '';
      return;
    }

    authBar.hidden = false;
    if (meta.category === 'api') {
      const savedKey = loadSessionSecret(`leanui_key_${provId}`);
      const savedBase = loadSessionSecret(`leanui_base_${provId}`);
      authBar.innerHTML = `
        <div class="aiw-settings-grid">
          <label class="aiw-field full">
            <span>API Key (${escapeHtml(meta.envVarHint || 'Token')} — optional if set in env)</span>
            <input type="password" id="agentApiKeyInput" class="input-ctrl mono" placeholder="Paste key or leave blank to use server ${escapeHtml(meta.envVarHint || 'env')}" value="${escapeHtml(savedKey)}" />
          </label>
          <label class="aiw-field full">
            <span>Custom Base URL (optional)</span>
            <input type="text" id="agentBaseUrlInput" class="input-ctrl mono" placeholder="Default provider endpoint" value="${escapeHtml(savedBase)}" />
          </label>
        </div>
      `;
      authBar.querySelector<HTMLInputElement>('#agentApiKeyInput')?.addEventListener('input', (e) => {
        saveSessionSecret(`leanui_key_${provId}`, (e.target as HTMLInputElement).value.trim());
      });
      authBar.querySelector<HTMLInputElement>('#agentBaseUrlInput')?.addEventListener('input', (e) => {
        saveSessionSecret(`leanui_base_${provId}`, (e.target as HTMLInputElement).value.trim());
      });
    } else if (meta.category === 'subscription') {
      authBar.innerHTML = `
        <div class="aiw-auth-note">
          <strong>Subscription CLI:</strong> Uses your local signed-in <code>${escapeHtml(meta.cliCommand || provId.replace('_sub', ''))}</code> CLI with selected model, reasoning &amp; approval flags, attaching LeanUI's 41-tool MCP server automatically.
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
            <span>ACP STDIO Args</span>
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
            <span>Remote ACP v1 HTTP Endpoint</span>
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

  providerSelect.addEventListener('change', renderAuthBar);
  modelSelect.addEventListener('change', () => {
    customModelWrap.hidden = modelSelect.value !== '__custom__';
    if (modelSelect.value === '__custom__') modelInput.focus();
    updateComposerBadges();
  });
  modelInput.addEventListener('input', updateComposerBadges);
  modeSelect.addEventListener('change', () => {
    if (modeSelect.value === 'full') permSelect.value = 'full_auto';
    else if (modeSelect.value === 'plan') permSelect.value = 'plan_only';
    else if (modeSelect.value === 'read_only') permSelect.value = 'read_only';
    updateComposerBadges();
  });
  reasoningSelect.addEventListener('change', updateComposerBadges);
  permSelect.addEventListener('change', updateComposerBadges);
  renderAuthBar();

  // =========================================================================
  // MCP 41-TOOL EXPLORER RENDERING
  // =========================================================================
  const selectMcpTool = (toolName: string, resetArgs = true) => {
    selectedMcpToolName = toolName;
    toolSelect.value = toolName;
    const found = allMcpTools.find((t) => t.name === toolName) ?? allMcpTools[0];
    if (!found) return;
    activeToolTitle.textContent = found.name;
    toolDesc.textContent = found.description || `Execute LeanUI MCP tool '${found.name}'.`;

    const props = found.inputSchema?.properties ?? {};
    const reqSet = new Set(found.inputSchema?.required ?? []);
    const entries = Object.entries(props);
    paramPills.innerHTML = entries.length
      ? entries
          .slice(0, 10)
          .map(([k, v]) => {
            const isReq = reqSet.has(k);
            return `<span class="aiw-param-pill ${isReq ? 'req' : ''}" title="${escapeHtml(v.description || '')}">${escapeHtml(k)}${isReq ? '*' : ''}: ${escapeHtml(v.type || 'any')}</span>`;
          })
          .join('')
      : '<span class="aiw-param-pill">no arguments required</span>';

    if (resetArgs) {
      argsInput.value = JSON.stringify(DEFAULT_TOOL_ARGS[found.name] ?? {}, null, 2);
    }

    toolListEl.querySelectorAll<HTMLButtonElement>('.aiw-mcp-item').forEach((btn) => {
      const active = btn.dataset.toolName === found.name;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  };

  const renderMcpExplorer = () => {
    const q = toolFilter.value.trim().toLowerCase();
    toolSelect.innerHTML = allMcpTools
      .map((t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`)
      .join('');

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
      btn.addEventListener('click', () => {
        if (btn.dataset.toolName) selectMcpTool(btn.dataset.toolName, true);
      });
    });

    if (filtered.length && !filtered.some((t) => t.name === selectedMcpToolName)) {
      selectMcpTool(filtered[0].name, true);
    } else if (filtered.length) {
      selectMcpTool(selectedMcpToolName, false);
    }
  };

  toolFilter.addEventListener('input', renderMcpExplorer);
  toolSelect.addEventListener('change', () => selectMcpTool(toolSelect.value, true));
  host.querySelector('#mcpResetArgsBtn')?.addEventListener('click', () => {
    argsInput.value = JSON.stringify(DEFAULT_TOOL_ARGS[selectedMcpToolName] ?? {}, null, 2);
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
      const res = await callLocalMcp('tools/call', {
        name: 'set_workspace_graph',
        arguments: { graph: toSpecGraph(state) }
      });
      outputPre.textContent = JSON.stringify(res, null, 2);
      showToast(`Pushed graph '${state.appTitle}'`);
    } catch (err) {
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  host.querySelector('#mcpPullBtn')?.addEventListener('click', async () => {
    try {
      const res = (await callLocalMcp('tools/call', {
        name: 'get_workspace_graph',
        arguments: {}
      })) as { result?: { structuredContent?: { graph?: SpecGraph } } };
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
    } catch (err) {
      outputStatus.textContent = '✕ Error';
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  // =========================================================================
  // ACP HANDSHAKE & LIVE SESSION CONFIG MUTATION
  // =========================================================================
  const syncAcpConfigControlsFromOptions = (opts?: AcpConfigOption[]) => {
    if (!Array.isArray(opts)) return;
    for (const o of opts) {
      if (o.id === 'model' && o.options?.length) {
        acpModelsCatalog = o.options.map((x) => ({ modelId: x.value, name: x.name, description: x.description }));
        populateAcpModelDropdown();
        acpCfgModelSelect.value = o.currentValue;
      } else if (o.id === 'mode') {
        acpCfgModeSelect.value = o.currentValue;
      } else if (o.id === 'reasoning_effort') {
        acpCfgReasoningSelect.value = o.currentValue;
      } else if (o.id === 'approval_policy') {
        acpCfgApprovalSelect.value = o.currentValue;
      } else if (o.id === 'auto_prove_lean') {
        acpCfgProveSelect.value = o.currentValue;
      }
    }
  };

  const applyLiveAcpConfigChange = async (configId: string, value: string) => {
    if (!activeAcpHttpSessionId) return;
    try {
      const resp = await fetch('/agent/acp-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: activeAcpHttpSessionId, configId, value })
      });
      const json = (await resp.json()) as { ok?: boolean; result?: { configOptions?: AcpConfigOption[] }; error?: string };
      if (json.ok) {
        syncAcpConfigControlsFromOptions(json.result?.configOptions);
        handshakeOut.textContent = JSON.stringify(json.result, null, 2);
        handshakeSummary.className = 'aiw-handshake-result ok';
        handshakeSummary.textContent = `✓ Live ACP session/set_config_option (${configId} = ${value}) applied to ${activeAcpHttpSessionId}`;
      }
    } catch {
      // ignore if offline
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
    const label = transport === 'remote_http' ? 'Remote HTTP' : 'Local STDIO';
    handshakeSummary.className = 'aiw-handshake-result';
    handshakeSummary.textContent = `Running ACP v1 ${label} handshake + configuring model/mode/reasoning/approval…`;
    handshakeOut.textContent = 'Connecting…';
    try {
      const payload: Record<string, unknown> = {
        transport,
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
        init?: { protocolVersion?: number; agentInfo?: { name?: string } };
        session?: { sessionId?: string; configOptions?: AcpConfigOption[] };
      };
      handshakeOut.textContent = JSON.stringify(json, null, 2);
      if (json.ok) {
        if (transport === 'remote_http' && json.session?.sessionId) {
          activeAcpHttpSessionId = json.session.sessionId;
          acpSessionBadge.textContent = json.session.sessionId;
        } else if (json.session?.sessionId) {
          acpSessionBadge.textContent = `stdio · ${json.session.sessionId}`;
        }
        syncAcpConfigControlsFromOptions(json.session?.configOptions);
        handshakeSummary.className = 'aiw-handshake-result ok';
        handshakeSummary.textContent = `✓ ${label} · ACP v${json.init?.protocolVersion ?? 1} · ${acpCfgModeSelect.value} · ${acpCfgReasoningSelect.value} · ${acpCfgApprovalSelect.value} · ${json.session?.sessionId ?? 'ok'}`;
        showToast(`ACP v${json.init?.protocolVersion ?? 1} ${label} configured & verified`);
      } else {
        handshakeSummary.className = 'aiw-handshake-result err';
        handshakeSummary.textContent = `✕ ${label} Handshake failed: ${json.error || 'Unknown error'}`;
        acpRawDetails.open = true;
      }
    } catch (err) {
      handshakeSummary.className = 'aiw-handshake-result err';
      handshakeSummary.textContent = `✕ Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  };

  host.querySelector('#acpTestLocalBtn')?.addEventListener('click', () => void runAcpHandshake('local_stdio'));
  host.querySelector('#acpTestRemoteBtn')?.addEventListener('click', () => void runAcpHandshake('remote_http'));
  host.querySelector('#acpApplyToChatBtn')?.addEventListener('click', () => {
    providerSelect.value = activeAcpHttpSessionId ? 'acp_remote' : 'acp_local';
    renderAuthBar();
    if ([...modelSelect.options].some((o) => o.value === acpCfgModelSelect.value)) {
      modelSelect.value = acpCfgModelSelect.value;
    }
    modeSelect.value = acpCfgModeSelect.value;
    reasoningSelect.value = acpCfgReasoningSelect.value;
    permSelect.value = acpCfgApprovalSelect.value;
    autoProveChk.checked = acpCfgProveSelect.value === 'true';
    updateComposerBadges();
    activateTab('agent');
    showToast(`Switched Agent chat to ACP (${acpCfgModeSelect.value} · ${acpCfgReasoningSelect.value})`);
  });
  host.querySelector('#acpRescanBtn')?.addEventListener('click', () => {
    void probeBackends();
    showToast('Rescanned local coding agents');
  });

  // =========================================================================
  // PERMISSION APPROVAL HANDLERS (Allow Once / Allow Session / Deny)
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
  const runAgent = async () => {
    const prompt = promptInput.value.trim();
    if (!prompt || activeAbortCtrl) return;

    if (!hasConversation) {
      feedEl.innerHTML = '';
      hasConversation = true;
    }
    setSettingsOpen(false);
    promptInput.value = '';
    runBtn.disabled = true;
    stopBtn.hidden = false;
    permBanner.hidden = true;

    const provId = providerSelect.value;
    const provLabel = providerShortLabel(provId, providersCatalog);
    const modelVal = getActiveModelValue();

    const turnEl = document.createElement('div');
    turnEl.className = 'aiw-turn';
    turnEl.innerHTML = `
      <div class="aiw-user-msg">${escapeHtml(prompt)}</div>
      <div class="aiw-assistant-card">
        <div class="aiw-turn-head">
          <div class="aiw-turn-meta">
            <span class="aiw-turn-provider">${escapeHtml(provLabel)}</span>
            ${modelVal ? `<span class="aiw-turn-model">${escapeHtml(modelVal)}</span>` : ''}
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
          <summary><span>Reasoning trace (${escapeHtml(reasoningSelect.value)})</span><span>▾</span></summary>
          <div class="aiw-disclosure-body" data-role="thought-body" style="font-size:11px;color:var(--text-secondary)"></div>
        </details>
        <div class="aiw-sync-banner" hidden data-role="sync"></div>
        <div class="aiw-prose" data-role="prose"></div>
        <div class="aiw-error-banner" hidden data-role="error"></div>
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
    const proseEl = turnEl.querySelector<HTMLElement>('[data-role="prose"]')!;
    const errorEl = turnEl.querySelector<HTMLElement>('[data-role="error"]')!;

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
      if (autoSyncChk.checked) {
        await pushSolutionToServer(true);
      }

      const config: Record<string, unknown> = {
        provider: provId,
        model: modelVal || undefined,
        ...(provId === 'acp_local' || provId === 'acp_remote' ? { acpModelId: modelVal || undefined } : {}),
        mode: modeSelect.value,
        permissionMode: permSelect.value,
        reasoningEffort: reasoningSelect.value,
        autoProveLean: autoProveChk.checked,
        mcpEndpointUrl: `${window.location.origin}/mcp`
      };

      const apiKeyEl = authBar.querySelector<HTMLInputElement>('#agentApiKeyInput');
      const baseUrlEl = authBar.querySelector<HTMLInputElement>('#agentBaseUrlInput');
      if (apiKeyEl?.value.trim()) config.apiKey = apiKeyEl.value.trim();
      if (baseUrlEl?.value.trim()) config.baseUrl = baseUrlEl.value.trim();

      if (provId === 'acp_local') {
        const cmd = authBar.querySelector<HTMLInputElement>('#agentAcpCmdInput')?.value.trim() || 'node';
        const argsStr =
          authBar.querySelector<HTMLInputElement>('#agentAcpArgsInput')?.value.trim() ||
          'packages/agent-harness/dist/acp-stdio.js --lean-project lean';
        config.acpCommand = cmd;
        config.acpArgs = argsStr.split(/\s+/).filter(Boolean);
      } else if (provId === 'acp_remote') {
        config.acpRemoteUrl =
          authBar.querySelector<HTMLInputElement>('#agentAcpUrlInput')?.value.trim() || `${window.location.origin}/acp`;
        const tok = authBar.querySelector<HTMLInputElement>('#agentAcpTokenInput')?.value.trim();
        if (tok) config.bearerToken = tok;
      }

      activeAbortCtrl = new AbortController();
      const resp = await fetch('/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, config }),
        signal: activeAbortCtrl.signal
      });
      if (!resp.ok || !resp.body) {
        throw new Error(`Agent endpoint returned HTTP ${resp.status}`);
      }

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
            toolRecords.push({
              id: evt.call.id,
              name: evt.call.name,
              status: 'running',
              args: evt.call.args || {}
            });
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
            messageBuf += (messageBuf ? '\n' : '') + evt.text;
            proseEl.innerHTML = renderSimpleMarkdown(messageBuf);
          } else if (evt.type === 'error') {
            cardEl.classList.add('is-error');
            errorEl.hidden = false;
            errorEl.textContent = evt.message || 'Agent run failed';
          } else if (evt.type === 'completed') {
            if (evt.toolCalls.length > 0) shouldPullSolution = true;
            if (!messageBuf && evt.summary) {
              messageBuf = evt.summary;
              proseEl.innerHTML = renderSimpleMarkdown(messageBuf);
            }
            const elapsed = Math.round(performance.now() - t0);
            runPill.className = 'aiw-run-pill done';
            runPill.innerHTML = `<span>✓ ${toolRecords.length} tools · ${elapsed}ms</span>`;
          }
          feedEl.scrollTop = feedEl.scrollHeight;
        }
      }

      if (shouldPullSolution && autoSyncChk.checked) {
        const pulled = await pullSolutionFromServer(true);
        if (pulled) {
          syncBanner.hidden = false;
          const modTotal = pulled.projects.reduce((s, p) => s + p.modules.length, 0);
          syncBanner.innerHTML = `<span>✓ Synced '${escapeHtml(pulled.name)}' into Studio (${pulled.projects.length} proj · ${modTotal} mod)</span>`;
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
      runBtn.disabled = false;
      stopBtn.hidden = true;
      permBanner.hidden = true;
      pendingPermissionRequestId = null;
      activeRunId = null;
      activeAbortCtrl = null;
      feedEl.scrollTop = feedEl.scrollHeight;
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
    let toolCount = 41;
    let acpVer = 1;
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
        acpVer = aInfo.acpProtocolVersion;
        acpVerBadge.textContent = `v${acpVer}`;
        acpStatProto.textContent = `ACP v${acpVer}`;
        if (Array.isArray(aInfo.providers) && aInfo.providers.length) {
          providersCatalog = aInfo.providers;
        }
        if (Array.isArray(aInfo.acpModels) && aInfo.acpModels.length) {
          acpModelsCatalog = aInfo.acpModels;
          populateAcpModelDropdown();
        }
        populateAgentModelDropdown(providerSelect.value);
        updateComposerBadges();

        if (Array.isArray(aInfo.detectedAgents)) {
          detectedList.innerHTML = aInfo.detectedAgents
            .map(
              (a) => `
                <div class="aiw-agent-card">
                  <div class="aiw-agent-card-info">
                    <div class="aiw-agent-card-top">
                      <span class="aiw-dot ${a.installed ? 'on' : 'off'}" title="${a.installed ? 'Installed' : 'Not found in PATH'}"></span>
                      <span class="aiw-agent-card-name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</span>
                    </div>
                    <div class="aiw-agent-card-sub">
                      <code>${escapeHtml(a.command)}</code>
                      <span>·</span>
                      <span class="aiw-agent-card-ver" title="${escapeHtml(a.version || a.authHint)}">${escapeHtml(a.installed ? a.version || 'installed' : 'not installed')}</span>
                    </div>
                  </div>
                  <div class="aiw-agent-card-acts">
                    <span class="aiw-mode-chip">${a.acpCapable ? 'ACP' : 'MCP'}</span>
                    <button type="button" class="aiw-icon-btn" data-use-provider="${escapeHtml(a.provider)}">Use →</button>
                  </div>
                </div>
              `
            )
            .join('');
          detectedList.querySelectorAll<HTMLButtonElement>('[data-use-provider]').forEach((b) => {
            b.addEventListener('click', () => {
              providerSelect.value = b.dataset.useProvider || 'leanui_builtin';
              renderAuthBar();
              activateTab('agent');
              setSettingsOpen(true);
              showToast(`Selected '${providerShortLabel(providerSelect.value, providersCatalog)}'`);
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
