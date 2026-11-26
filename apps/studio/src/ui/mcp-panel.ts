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

interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

interface ProviderCatalogEntry {
  provider: string;
  label: string;
  authMode: 'none' | 'api_key' | 'subscription' | 'bearer';
  category: 'builtin' | 'api' | 'subscription' | 'acp';
  defaultModel: string;
  models: string[];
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

interface AgentInfoResponse {
  acpProtocolVersion: number;
  acpEndpoint: string;
  mcpToolCount: number;
  providers: ProviderCatalogEntry[];
  detectedAgents: DetectedCliAgent[];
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
  | { type: 'run_started'; runId: string; provider: string; model: string }
  | { type: 'plan'; steps: Array<{ id: string; title: string; status: 'pending' | 'in_progress' | 'completed' | 'failed' }> }
  | { type: 'thought'; text: string }
  | { type: 'tool_call'; call: AgentToolCallRecord }
  | { type: 'tool_result'; call: AgentToolCallRecord }
  | { type: 'permission_request'; requestId: string; toolName: string; args: Record<string, unknown>; reason: string }
  | { type: 'message_delta'; text: string }
  | { type: 'workspace_synced'; solutionName: string; activeGraphTitle: string; moduleCount: number; errorCount: number }
  | { type: 'completed'; stopReason: string; summary: string; toolCalls: AgentToolCallRecord[] }
  | { type: 'error'; message: string };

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
  manage_control_template: { action: 'create', templateName: 'AgentPillButton', targetKind: 'button' },
  manage_lean_proof_nodes: { action: 'lean_theorem', name: 'safe_bounds', theoremStatement: 'True', tacticBody: 'trivial' },
  run_debugger_session: { actions: [{ type: 'reset' }], breakOnViolation: true }
};

const STARTER_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Create MVVM Solution',
    prompt: 'Create a new mvvm_app solution named AgentBuiltApp and add a control template'
  },
  {
    label: 'Add View + ViewModel',
    prompt: 'Add a new ViewModel and View module, wire interactive controls, and verify the solution'
  },
  {
    label: 'Add Lean 4 Theorem',
    prompt: 'Add a Lean 4 theorem proof node to the active module and verify all invariants'
  },
  {
    label: 'Audit & Verify Solution',
    prompt: 'Inspect the active solution overview, run verification, and audit design system contrast'
  }
];

const FALLBACK_PROVIDERS: ProviderCatalogEntry[] = [
  { provider: 'leanui_builtin', label: 'LeanUI Built-In Architect (Offline)', authMode: 'none', category: 'builtin', defaultModel: 'leanui-architect-v1', models: ['leanui-architect-v1'], description: 'Deterministic offline LeanUI architect using all 41 MCP tools.' },
  { provider: 'gemini', label: 'Google Gemini API (API Key)', authMode: 'api_key', category: 'api', defaultModel: 'gemini-2.5-pro', models: ['gemini-2.5-pro', 'gemini-2.5-flash'], description: 'Native Gemini function-calling loop over all 41 LeanUI MCP tools.', envVarHint: 'GEMINI_API_KEY' },
  { provider: 'openai_codex', label: 'OpenAI / Codex API (API Key)', authMode: 'api_key', category: 'api', defaultModel: 'gpt-5-codex', models: ['gpt-5-codex', 'o4-mini', 'gpt-4.1'], description: 'OpenAI Chat/Codex function-calling loop over all 41 LeanUI MCP tools.', envVarHint: 'OPENAI_API_KEY' },
  { provider: 'claude', label: 'Anthropic Claude API (API Key)', authMode: 'api_key', category: 'api', defaultModel: 'claude-sonnet-4-5', models: ['claude-sonnet-4-5', 'claude-opus-4-1'], description: 'Anthropic Messages API native tool_use loop over all 41 MCP tools.', envVarHint: 'ANTHROPIC_API_KEY' },
  { provider: 'claude_code_sub', label: 'Claude Code CLI (Subscription)', authMode: 'subscription', category: 'subscription', defaultModel: 'sonnet', models: ['sonnet', 'opus'], description: 'Local Claude Code CLI with your Pro/Max/Team subscription & LeanUI MCP attached.', cliCommand: 'claude' },
  { provider: 'codex_sub', label: 'OpenAI Codex CLI (Subscription)', authMode: 'subscription', category: 'subscription', defaultModel: 'o4-mini', models: ['o4-mini', 'gpt-5-codex'], description: 'Local OpenAI Codex CLI with your ChatGPT Plus/Pro/Team subscription & LeanUI MCP attached.', cliCommand: 'codex' },
  { provider: 'gemini_cli_sub', label: 'Gemini CLI (Subscription)', authMode: 'subscription', category: 'subscription', defaultModel: 'gemini-2.5-pro', models: ['gemini-2.5-pro', 'gemini-2.5-flash'], description: 'Local Gemini CLI with your Google account subscription & LeanUI MCP attached.', cliCommand: 'gemini' },
  { provider: 'acp_local', label: 'Local ACP Agent (STDIO Subprocess)', authMode: 'none', category: 'acp', defaultModel: 'acp-v1', models: ['acp-v1'], description: 'Connects over ACP v1 JSON-RPC STDIO to any local ACP coding agent.' },
  { provider: 'acp_remote', label: 'Remote ACP Agent (HTTP + Bearer)', authMode: 'bearer', category: 'acp', defaultModel: 'acp-v1', models: ['acp-v1'], description: 'Connects over ACP v1 JSON-RPC HTTP + Bearer token to a remote coding agent.' }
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
  let allMcpTools: McpToolDescriptor[] = Object.keys(DEFAULT_TOOL_ARGS).map((name) => ({ name }));
  let activeRunId: string | null = null;
  let activeAbortCtrl: AbortController | null = null;
  let pendingPermissionRequestId: string | null = null;

  host.innerHTML = `
    <div class="mcp-topbar">
      <div class="mcp-status-wrap">
        <div class="agent-tab-bar" role="tablist" aria-label="Agent Harness, MCP & ACP">
          <button type="button" class="agent-tab-btn active" data-mcp-tab="agent" role="tab" aria-selected="true">🤖 Agent Harness</button>
          <button type="button" class="agent-tab-btn" data-mcp-tab="mcp" role="tab" aria-selected="false" id="mcpToolsTabBtn">🔌 MCP (41 Tools)</button>
          <button type="button" class="agent-tab-btn" data-mcp-tab="acp" role="tab" aria-selected="false">⚡ ACP Protocol</button>
        </div>
        <span class="proof-kernel-pill idle" id="mcpStatusPill">Probing /mcp &amp; /acp…</span>
      </div>
      <div class="mcp-actions">
        <button type="button" class="btn btn-sm btn-primary" id="mcpPushSlnBtn" title="Push entire active Studio Solution (all projects & modules) to live /mcp & /acp server">↑ Push Sln</button>
        <button type="button" class="btn btn-sm btn-cyan" id="mcpPullSlnBtn" title="Pull entire Solution mutated by Agent / MCP / ACP into Studio">↓ Pull Sln</button>
      </div>
    </div>

    <!-- TAB 1: AGENT HARNESS -->
    <div class="agent-pane active" id="agentTabPane" data-pane="agent">
      <div class="agent-config-bar">
        <label class="agent-field">
          <span>Provider</span>
          <select id="agentProviderSelect" class="select-ctrl mono" aria-label="Coding Agent Provider">
            <optgroup label="Built-In (Offline)">
              <option value="leanui_builtin">LeanUI Built-In Architect</option>
            </optgroup>
            <optgroup label="Token / API Key">
              <option value="gemini">Google Gemini API</option>
              <option value="openai_codex">OpenAI / Codex API</option>
              <option value="claude">Anthropic Claude API</option>
            </optgroup>
            <optgroup label="Subscription Local CLI">
              <option value="claude_code_sub">Claude Code CLI (Sub)</option>
              <option value="codex_sub">OpenAI Codex CLI (Sub)</option>
              <option value="gemini_cli_sub">Gemini CLI (Sub)</option>
            </optgroup>
            <optgroup label="Agent Client Protocol (ACP v1)">
              <option value="acp_local">Local ACP (STDIO)</option>
              <option value="acp_remote">Remote ACP (HTTP)</option>
            </optgroup>
          </select>
        </label>
        <label class="agent-field">
          <span>Model</span>
          <input id="agentModelInput" class="input-ctrl mono" list="agentModelList" value="leanui-architect-v1" aria-label="Model ID" />
          <datalist id="agentModelList"></datalist>
        </label>
        <label class="agent-field">
          <span>Mode</span>
          <select id="agentModeSelect" class="select-ctrl" aria-label="Harness Mode">
            <option value="builder">Builder (Full IDE)</option>
            <option value="architect">Architect (Multi-View)</option>
            <option value="verifier">Verifier (Prove &amp; Audit)</option>
            <option value="read_only">Read-Only (Audit)</option>
          </select>
        </label>
        <label class="agent-field">
          <span>Permission</span>
          <select id="agentPermSelect" class="select-ctrl" aria-label="Tool Permission Policy">
            <option value="auto">Auto-Approve</option>
            <option value="ask">Ask Before Write</option>
            <option value="read_only">Read-Only Gate</option>
          </select>
        </label>
        <label class="agent-chk-lbl" title="Run real Lean 4 kernel after edits">
          <input type="checkbox" id="agentAutoProveChk" />
          <span>Prove Lean 4</span>
        </label>
        <label class="agent-chk-lbl" title="Automatically push Studio Solution before run and pull changes back into Studio">
          <input type="checkbox" id="agentAutoSyncChk" checked />
          <span>Auto-Sync</span>
        </label>
      </div>

      <div class="agent-auth-bar" id="agentAuthBar" hidden></div>

      <div class="agent-chips-row">
        ${STARTER_PROMPTS.map(
          (s, i) =>
            `<button type="button" class="agent-chip" data-starter-idx="${i}" title="${escapeHtml(s.prompt)}">${escapeHtml(s.label)}</button>`
        ).join('')}
      </div>

      <div class="agent-composer-row">
        <textarea id="agentPromptInput" class="textarea-ctrl mono agent-prompt-input" rows="2" placeholder="Ask the coding agent to build a Solution, add Views/ViewModels/ControlTemplates/Proofs, wire App Flow, or verify invariants…" aria-label="Agent Prompt"></textarea>
        <div class="agent-composer-btns">
          <button type="button" class="btn btn-sm btn-emerald" id="agentRunBtn">▶ Run Agent</button>
          <button type="button" class="btn btn-sm btn-danger" id="agentStopBtn" disabled>⏹ Stop</button>
        </div>
      </div>

      <div class="agent-perm-banner" id="agentPermBanner" hidden>
        <div class="agent-perm-text" id="agentPermText">Permission required</div>
        <div class="agent-perm-btns">
          <button type="button" class="btn btn-sm btn-emerald" id="agentPermAllowBtn">✓ Allow</button>
          <button type="button" class="btn btn-sm btn-danger" id="agentPermDenyBtn">✕ Deny</button>
        </div>
      </div>

      <div class="agent-stream-grid">
        <div class="agent-plan-col">
          <div class="proofs-sec-hdr">Plan &amp; Tool Trace</div>
          <div class="agent-plan-list scroller" id="agentPlanList">
            <div class="agent-empty-hint">Ready. Choose a provider (Built-In, Gemini/Codex/Claude API, Subscription CLI, or Local/Remote ACP) and run a prompt.</div>
          </div>
        </div>
        <div class="agent-output-col">
          <div class="proofs-sec-hdr">Agent Transcript &amp; Verification</div>
          <div class="agent-transcript scroller" id="agentTranscript">
            <div class="agent-empty-hint">Live SSE output, tool execution telemetry, and verification results will stream here.</div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: MCP 41 TOOLS -->
    <div class="agent-pane" id="mcpTabPane" data-pane="mcp" hidden>
      <div class="mcp-grid">
        <div class="mcp-runner">
          <div class="mcp-runner-row">
            <input id="mcpToolFilter" class="input-ctrl mono" placeholder="Filter 41 MCP tools…" style="max-width:165px" aria-label="Filter MCP Tools" />
            <select id="mcpToolSelect" class="select-ctrl mono" aria-label="Select MCP Tool"></select>
            <button type="button" class="btn btn-sm btn-emerald" id="mcpRunToolBtn">▶ Call</button>
          </div>
          <div class="mcp-tool-desc" id="mcpToolDesc">Select any of the 41 LeanUI MCP tools to inspect its schema and execute JSON-RPC 2.0 live.</div>
          <textarea id="mcpArgsInput" class="textarea-ctrl mono" style="min-height:46px" aria-label="MCP Tool Arguments JSON">{}</textarea>
          <pre id="mcpOutputPre" class="mcp-output scroller">Click "▶ Call" to invoke any of the 41 IDE MCP tools live against the shared server.</pre>
        </div>
        <div class="mcp-config-box">
          <div class="mcp-actions" style="justify-content:space-between;flex-wrap:wrap">
            <span class="proofs-sec-hdr">Graph Sync &amp; Client Config</span>
            <div class="mcp-actions">
              <button type="button" class="btn btn-sm" id="mcpPushBtn" title="Push active module graph only">↑ Graph</button>
              <button type="button" class="btn btn-sm" id="mcpPullBtn" title="Pull active module graph only">↓ Graph</button>
              <button type="button" class="btn btn-sm" id="mcpCopyCfgBtn">Copy STDIO</button>
            </div>
          </div>
          <pre class="mcp-output scroller" style="max-height:112px">${escapeHtml(stdioMcpSnippet)}</pre>
        </div>
      </div>
    </div>

    <!-- TAB 3: ACP PROTOCOL (LOCAL & REMOTE) -->
    <div class="agent-pane" id="acpTabPane" data-pane="acp" hidden>
      <div class="acp-grid">
        <div class="acp-col">
          <div class="proofs-sec-hdr">Detected Local Subscription &amp; Coding Agents</div>
          <div id="acpDetectedList" class="acp-detected-list scroller">
            <div class="agent-empty-hint">Scanning local PATH for claude, codex, gemini, opencode, goose…</div>
          </div>
          <div class="acp-handshake-bar">
            <button type="button" class="btn btn-sm btn-emerald" id="acpTestLocalBtn">⚡ Test Local ACP Handshake</button>
            <button type="button" class="btn btn-sm btn-cyan" id="acpTestRemoteBtn">🌐 Test Remote ACP Handshake</button>
          </div>
          <pre id="acpHandshakeOut" class="mcp-output scroller" style="max-height:90px">Click either button above to run a live ACP v1 initialize + session/new handshake.</pre>
        </div>
        <div class="acp-col">
          <div class="mcp-actions" style="justify-content:space-between">
            <span class="proofs-sec-hdr">ACP v1 Server Config (STDIO &amp; Remote HTTP)</span>
            <div class="mcp-actions">
              <button type="button" class="btn btn-sm" id="acpCopyStdioBtn">Copy STDIO</button>
              <button type="button" class="btn btn-sm" id="acpCopyHttpBtn">Copy HTTP</button>
            </div>
          </div>
          <pre class="mcp-output scroller" style="max-height:92px">${escapeHtml(acpStdioSnippet)}</pre>
          <pre class="mcp-output scroller" style="max-height:76px">${escapeHtml(acpRemoteSnippet)}</pre>
        </div>
      </div>
    </div>
  `;

  // DOM References
  const statusPill = host.querySelector<HTMLElement>('#mcpStatusPill')!;
  const mcpToolsTabBtn = host.querySelector<HTMLButtonElement>('#mcpToolsTabBtn')!;
  const tabBtns = host.querySelectorAll<HTMLButtonElement>('[data-mcp-tab]');
  const panes = host.querySelectorAll<HTMLElement>('[data-pane]');

  // Agent tab elements
  const providerSelect = host.querySelector<HTMLSelectElement>('#agentProviderSelect')!;
  const modelInput = host.querySelector<HTMLInputElement>('#agentModelInput')!;
  const modelList = host.querySelector<HTMLDataListElement>('#agentModelList')!;
  const modeSelect = host.querySelector<HTMLSelectElement>('#agentModeSelect')!;
  const permSelect = host.querySelector<HTMLSelectElement>('#agentPermSelect')!;
  const autoProveChk = host.querySelector<HTMLInputElement>('#agentAutoProveChk')!;
  const autoSyncChk = host.querySelector<HTMLInputElement>('#agentAutoSyncChk')!;
  const authBar = host.querySelector<HTMLElement>('#agentAuthBar')!;
  const promptInput = host.querySelector<HTMLTextAreaElement>('#agentPromptInput')!;
  const runBtn = host.querySelector<HTMLButtonElement>('#agentRunBtn')!;
  const stopBtn = host.querySelector<HTMLButtonElement>('#agentStopBtn')!;
  const permBanner = host.querySelector<HTMLElement>('#agentPermBanner')!;
  const permText = host.querySelector<HTMLElement>('#agentPermText')!;
  const permAllowBtn = host.querySelector<HTMLButtonElement>('#agentPermAllowBtn')!;
  const permDenyBtn = host.querySelector<HTMLButtonElement>('#agentPermDenyBtn')!;
  const planList = host.querySelector<HTMLElement>('#agentPlanList')!;
  const transcriptEl = host.querySelector<HTMLElement>('#agentTranscript')!;

  // MCP tab elements
  const toolFilter = host.querySelector<HTMLInputElement>('#mcpToolFilter')!;
  const toolSelect = host.querySelector<HTMLSelectElement>('#mcpToolSelect')!;
  const toolDesc = host.querySelector<HTMLElement>('#mcpToolDesc')!;
  const argsInput = host.querySelector<HTMLTextAreaElement>('#mcpArgsInput')!;
  const outputPre = host.querySelector<HTMLElement>('#mcpOutputPre')!;

  // ACP tab elements
  const detectedList = host.querySelector<HTMLElement>('#acpDetectedList')!;
  const handshakeOut = host.querySelector<HTMLElement>('#acpHandshakeOut')!;

  // Tab switching
  const activateTab = (tabId: 'agent' | 'mcp' | 'acp') => {
    tabBtns.forEach((b) => {
      const isActive = b.dataset.mcpTab === tabId;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
    panes.forEach((p) => {
      const isActive = p.dataset.pane === tabId;
      p.classList.toggle('active', isActive);
      p.hidden = !isActive;
    });
  };
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activateTab((btn.dataset.mcpTab as 'agent' | 'mcp' | 'acp') || 'agent');
    });
  });

  // Render dynamic auth/transport inputs for selected provider
  const renderAuthBar = () => {
    const provId = providerSelect.value;
    const meta =
      providersCatalog.find((p) => p.provider === provId) ??
      FALLBACK_PROVIDERS.find((p) => p.provider === provId);
    if (meta?.defaultModel) {
      modelInput.value = meta.defaultModel;
    }
    modelList.innerHTML = (meta?.models ?? (meta?.defaultModel ? [meta.defaultModel] : []))
      .map((m) => `<option value="${escapeHtml(m)}"></option>`)
      .join('');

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
        <label class="agent-field grow">
          <span>API Key (${escapeHtml(meta.envVarHint || 'Token')} — optional if set in server env)</span>
          <input type="password" id="agentApiKeyInput" class="input-ctrl mono" placeholder="Paste API key or leave blank to use server ${escapeHtml(meta.envVarHint || 'env')}" value="${escapeHtml(savedKey)}" />
        </label>
        <label class="agent-field">
          <span>Base URL (optional)</span>
          <input type="text" id="agentBaseUrlInput" class="input-ctrl mono" placeholder="Default provider endpoint" value="${escapeHtml(savedBase)}" />
        </label>
      `;
      authBar.querySelector<HTMLInputElement>('#agentApiKeyInput')?.addEventListener('input', (e) => {
        saveSessionSecret(`leanui_key_${provId}`, (e.target as HTMLInputElement).value.trim());
      });
      authBar.querySelector<HTMLInputElement>('#agentBaseUrlInput')?.addEventListener('input', (e) => {
        saveSessionSecret(`leanui_base_${provId}`, (e.target as HTMLInputElement).value.trim());
      });
    } else if (meta.category === 'subscription') {
      authBar.innerHTML = `
        <div class="agent-sub-note">
          <strong>Subscription CLI Mode:</strong> Spawns your local signed-in <code>${escapeHtml(meta.cliCommand || provId.replace('_sub', ''))}</code> CLI and automatically attaches LeanUI's 41-tool MCP server (<code>${escapeHtml(window.location.origin)}/mcp</code>). No API key needed.
        </div>
      `;
    } else if (provId === 'acp_local') {
      const savedCmd = loadSessionSecret('leanui_acp_cmd') || 'node';
      const savedArgs = loadSessionSecret('leanui_acp_args') || 'packages/agent-harness/dist/acp-stdio.js --lean-project lean';
      authBar.innerHTML = `
        <label class="agent-field" style="max-width:130px">
          <span>ACP Command</span>
          <input type="text" id="agentAcpCmdInput" class="input-ctrl mono" value="${escapeHtml(savedCmd)}" />
        </label>
        <label class="agent-field grow">
          <span>ACP STDIO Args (space-separated)</span>
          <input type="text" id="agentAcpArgsInput" class="input-ctrl mono" value="${escapeHtml(savedArgs)}" />
        </label>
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
        <label class="agent-field grow">
          <span>Remote ACP v1 HTTP Endpoint</span>
          <input type="text" id="agentAcpUrlInput" class="input-ctrl mono" value="${escapeHtml(savedUrl)}" />
        </label>
        <label class="agent-field">
          <span>Bearer Token (optional)</span>
          <input type="password" id="agentAcpTokenInput" class="input-ctrl mono" placeholder="Bearer token" value="${escapeHtml(savedTok)}" />
        </label>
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
  renderAuthBar();

  // Starter prompt chips
  host.querySelectorAll<HTMLButtonElement>('[data-starter-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.starterIdx ?? -1);
      if (STARTER_PROMPTS[idx]) {
        promptInput.value = STARTER_PROMPTS[idx].prompt;
        promptInput.focus();
      }
    });
  });

  // Render MCP tools list
  const renderMcpToolOptions = (filterText = '') => {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? allMcpTools.filter(
          (t) => t.name.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q)
        )
      : allMcpTools;
    const prev = toolSelect.value;
    toolSelect.innerHTML = filtered
      .map((t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`)
      .join('');
    if (filtered.some((t) => t.name === prev)) {
      toolSelect.value = prev;
    }
    const sel = filtered.find((t) => t.name === toolSelect.value) ?? filtered[0];
    if (sel) {
      toolDesc.textContent = sel.description || `MCP tool '${sel.name}'`;
      argsInput.value = JSON.stringify(DEFAULT_TOOL_ARGS[sel.name] ?? {}, null, 2);
    }
  };
  renderMcpToolOptions();

  toolFilter.addEventListener('input', () => renderMcpToolOptions(toolFilter.value));
  toolSelect.addEventListener('change', () => {
    const found = allMcpTools.find((t) => t.name === toolSelect.value);
    toolDesc.textContent = found?.description || `MCP tool '${toolSelect.value}'`;
    argsInput.value = JSON.stringify(DEFAULT_TOOL_ARGS[toolSelect.value] ?? {}, null, 2);
  });

  // Push / Pull Solution helpers
  const pushSolutionToServer = async (silent = false) => {
    syncActiveModuleToSolution(state);
    const res = await callLocalMcp('tools/call', {
      name: 'set_active_solution',
      arguments: { solution: state.solution, activeModuleId: state.activeModuleId }
    });
    if (!silent) {
      outputPre.textContent = JSON.stringify(res, null, 2);
      showToast(`Pushed Solution '${state.solution.name}' to live /mcp & /acp server`);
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
      if (targetModId) {
        callbacks.openModuleTab(targetModId);
      }
      if (!silent) {
        outputPre.textContent = JSON.stringify(
          { pulledSolution: sln.name, projects: sln.projects.length, activeModuleId: targetModId },
          null,
          2
        );
        showToast(`Pulled Solution '${sln.name}' from live server`);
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

  // Graph-level push/pull & copy buttons
  host.querySelector('#mcpPushBtn')?.addEventListener('click', async () => {
    try {
      const res = await callLocalMcp('tools/call', {
        name: 'set_workspace_graph',
        arguments: { graph: toSpecGraph(state) }
      });
      outputPre.textContent = JSON.stringify(res, null, 2);
      showToast(`Pushed graph '${state.appTitle}' to /mcp`);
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
        showToast(`Pulled graph '${graph.title}' from /mcp`);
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
    try {
      const parsedArgs = argsInput.value.trim() ? (JSON.parse(argsInput.value) as Record<string, unknown>) : {};
      outputPre.textContent = `Calling MCP tool '${toolSelect.value}'…`;
      const res = await callLocalMcp('tools/call', { name: toolSelect.value, arguments: parsedArgs });
      outputPre.textContent = JSON.stringify(res, null, 2);
    } catch (err) {
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  // Live ACP Handshake testers
  const runAcpHandshake = async (payload: Record<string, unknown>) => {
    handshakeOut.textContent = `Running ACP v1 ${String(payload.transport).toUpperCase()} handshake…`;
    try {
      const resp = await fetch('/agent/acp-handshake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        init?: { protocolVersion?: number };
        session?: { sessionId?: string };
      };
      handshakeOut.textContent = JSON.stringify(json, null, 2);
      if (json.ok) {
        showToast(`ACP v${json.init?.protocolVersion ?? 1} handshake OK (${json.session?.sessionId ?? 'session'})`);
      }
    } catch (err) {
      handshakeOut.textContent = `Handshake error: ${err instanceof Error ? err.message : String(err)}`;
    }
  };

  host.querySelector('#acpTestLocalBtn')?.addEventListener('click', () => {
    void runAcpHandshake({ transport: 'local_stdio' });
  });
  host.querySelector('#acpTestRemoteBtn')?.addEventListener('click', () => {
    void runAcpHandshake({ transport: 'remote_http', url: `${window.location.origin}/acp` });
  });

  // Permission approve/deny handlers
  const resolvePermission = async (approved: boolean) => {
    if (!pendingPermissionRequestId) return;
    const reqId = pendingPermissionRequestId;
    pendingPermissionRequestId = null;
    permBanner.hidden = true;
    try {
      await fetch('/agent/permission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: reqId, approved })
      });
    } catch {
      // ignore
    }
  };
  permAllowBtn.addEventListener('click', () => void resolvePermission(true));
  permDenyBtn.addEventListener('click', () => void resolvePermission(false));

  // Streaming UI helpers
  const appendTranscript = (kind: string, bodyHtml: string) => {
    const empty = transcriptEl.querySelector('.agent-empty-hint');
    if (empty) empty.remove();
    const div = document.createElement('div');
    div.className = `agent-msg agent-msg-${kind}`;
    div.innerHTML = bodyHtml;
    transcriptEl.appendChild(div);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
  };

  const renderPlanAndTools = (
    planSteps: Array<{ id: string; title: string; status: string }>,
    toolCalls: Array<{ id: string; name: string; status: string; durationMs?: number; error?: boolean }>
  ) => {
    const parts: string[] = [];
    if (planSteps.length) {
      parts.push(
        `<div class="agent-plan-group">${planSteps
          .map((s) => {
            const ico = s.status === 'completed' ? '✓' : s.status === 'in_progress' ? '▶' : s.status === 'failed' ? '✕' : '○';
            return `<div class="agent-plan-item ${escapeHtml(s.status)}"><span>${ico}</span><span>${escapeHtml(s.title)}</span></div>`;
          })
          .join('')}</div>`
      );
    }
    if (toolCalls.length) {
      parts.push(
        `<div class="agent-tool-group">${toolCalls
          .map((t) => {
            const badge = t.status === 'running' ? 'running' : t.error ? 'err' : 'ok';
            const ms = typeof t.durationMs === 'number' ? ` ${t.durationMs}ms` : '';
            return `<div class="agent-tool-pill ${badge}"><code>${escapeHtml(t.name)}</code><span>${escapeHtml(t.status)}${escapeHtml(ms)}</span></div>`;
          })
          .join('')}</div>`
      );
    }
    planList.innerHTML = parts.join('') || '<div class="agent-empty-hint">Waiting for agent plan…</div>';
    planList.scrollTop = planList.scrollHeight;
  };

  // Run Agent Harness over SSE (/agent/run)
  const runAgent = async () => {
    const prompt = promptInput.value.trim();
    if (!prompt) {
      showToast('Enter a prompt or pick a starter chip first');
      promptInput.focus();
      return;
    }

    runBtn.disabled = true;
    stopBtn.disabled = false;
    permBanner.hidden = true;
    planList.innerHTML = '<div class="agent-empty-hint">Starting agent harness…</div>';
    transcriptEl.innerHTML = '';

    const planSteps: Array<{ id: string; title: string; status: string }> = [];
    const toolCalls: Array<{ id: string; name: string; status: string; durationMs?: number; error?: boolean }> = [];
    let shouldPullSolution = false;

    try {
      if (autoSyncChk.checked) {
        await pushSolutionToServer(true);
      }

      const provId = providerSelect.value;
      const config: Record<string, unknown> = {
        provider: provId,
        model: modelInput.value.trim() || undefined,
        mode: modeSelect.value,
        permissionMode: permSelect.value,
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
            appendTranscript('status', `<span class="agent-tag">START</span> ${escapeHtml(evt.provider)} (${escapeHtml(evt.model)})`);
          } else if (evt.type === 'plan') {
            planSteps.length = 0;
            planSteps.push(...evt.steps);
            renderPlanAndTools(planSteps, toolCalls);
          } else if (evt.type === 'thought' && evt.text) {
            appendTranscript('thought', `<span class="agent-tag">THOUGHT</span> ${escapeHtml(evt.text)}`);
          } else if (evt.type === 'tool_call' && evt.call) {
            toolCalls.push({ id: evt.call.id, name: evt.call.name, status: 'running' });
            renderPlanAndTools(planSteps, toolCalls);
          } else if (evt.type === 'tool_result' && evt.call) {
            const match = toolCalls.find((t) => t.id === evt.call.id) ?? toolCalls[toolCalls.length - 1];
            if (match) {
              match.status = evt.call.ok === false ? 'failed' : 'done';
              match.durationMs = evt.call.durationMs;
              match.error = evt.call.ok === false;
            }
            renderPlanAndTools(planSteps, toolCalls);
          } else if (evt.type === 'permission_request') {
            pendingPermissionRequestId = evt.requestId;
            permText.textContent = `Approve mutating tool '${evt.toolName}'? ${evt.reason || ''}`;
            permBanner.hidden = false;
          } else if (evt.type === 'workspace_synced') {
            shouldPullSolution = true;
            appendTranscript(
              'verify',
              `<span class="agent-tag ok">VERIFY</span> Solution '${escapeHtml(evt.solutionName)}' (${evt.moduleCount} modules) • ${evt.errorCount} error(s)`
            );
          } else if (evt.type === 'message_delta' && evt.text) {
            appendTranscript('assistant', `<div class="agent-assistant-body">${escapeHtml(evt.text)}</div>`);
          } else if (evt.type === 'error') {
            appendTranscript('error', `<span class="agent-tag err">ERROR</span> ${escapeHtml(evt.message || 'Agent run failed')}`);
          } else if (evt.type === 'completed') {
            if (evt.toolCalls.length > 0) shouldPullSolution = true;
            appendTranscript(
              'done',
              `<span class="agent-tag ok">DONE</span> ${escapeHtml(evt.stopReason)} • ${evt.toolCalls.length} tool call(s)`
            );
          }
        }
      }

      if (shouldPullSolution && autoSyncChk.checked) {
        const pulled = await pullSolutionFromServer(true);
        if (pulled) {
          showToast(`Agent synced Solution '${pulled.name}' into Studio`);
          appendTranscript('status', `<span class="agent-tag ok">SYNCED</span> Loaded '${escapeHtml(pulled.name)}' into Studio Solution Explorer & Canvas.`);
        }
      }
      void probeBackends();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        appendTranscript('status', '<span class="agent-tag">CANCELLED</span> Agent run cancelled.');
      } else {
        appendTranscript('error', `<span class="agent-tag err">ERROR</span> ${escapeHtml(err instanceof Error ? err.message : String(err))}`);
      }
    } finally {
      runBtn.disabled = false;
      stopBtn.disabled = true;
      permBanner.hidden = true;
      pendingPermissionRequestId = null;
      activeRunId = null;
      activeAbortCtrl = null;
    }
  };

  runBtn.addEventListener('click', () => void runAgent());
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
  promptInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void runAgent();
    }
  });

  // Probe live /mcp/info, tools/list (all 41 tools), and /agent/info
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
        mcpToolsTabBtn.textContent = `🔌 MCP (${toolCount} Tools)`;
      }
      if (agentRes.ok) {
        const aInfo = (await agentRes.json()) as AgentInfoResponse;
        acpVer = aInfo.acpProtocolVersion;
        if (Array.isArray(aInfo.providers) && aInfo.providers.length) {
          providersCatalog = aInfo.providers;
        }
        if (Array.isArray(aInfo.detectedAgents)) {
          detectedList.innerHTML = aInfo.detectedAgents
            .map((a) => `
                <div class="acp-agent-row">
                  <div class="acp-agent-meta">
                    <span class="acp-dot ${a.installed ? 'on' : 'off'}"></span>
                    <strong>${escapeHtml(a.name)}</strong>
                    <code class="acp-cmd">${escapeHtml(a.command)}</code>
                    <span class="acp-ver">${escapeHtml(a.installed ? a.version || 'installed' : 'not found')}</span>
                  </div>
                  <div class="acp-agent-acts">
                    <span class="acp-badge">${a.acpCapable ? 'ACP' : 'MCP'}</span>
                    <button type="button" class="btn btn-sm" data-use-provider="${escapeHtml(a.provider)}">Use</button>
                  </div>
                </div>
              `)
            .join('');
          detectedList.querySelectorAll<HTMLButtonElement>('[data-use-provider]').forEach((b) => {
            b.addEventListener('click', () => {
              providerSelect.value = b.dataset.useProvider || 'leanui_builtin';
              renderAuthBar();
              activateTab('agent');
              showToast(`Selected provider '${providerSelect.options[providerSelect.selectedIndex]?.text || providerSelect.value}'`);
            });
          });
        }
      }
      if (mcpOk) {
        statusPill.className = 'proof-kernel-pill ok';
        statusPill.textContent = `● MCP ${toolCount} tools • ACP v${acpVer}`;
        // Fetch live 41 tools schema
        const listRes = (await callLocalMcp('tools/list', {})) as { result?: { tools?: McpToolDescriptor[] } };
        if (Array.isArray(listRes?.result?.tools) && listRes.result.tools.length) {
          allMcpTools = listRes.result.tools;
          renderMcpToolOptions(toolFilter.value);
        }
      } else {
        statusPill.className = 'proof-kernel-pill idle';
        statusPill.textContent = 'MCP / ACP HTTP offline (run npm run dev)';
      }
    } catch {
      statusPill.className = 'proof-kernel-pill idle';
      statusPill.textContent = 'MCP / ACP HTTP offline (run npm run dev)';
    }
  };

  void probeBackends();
}
