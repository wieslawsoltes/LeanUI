import { escapeHtml, type SpecGraph } from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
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
}

const QUICK_MCP_TOOLS: Array<{ name: string; defaultArgs: Record<string, unknown> }> = [
  { name: 'verify_graph', defaultArgs: {} },
  { name: 'prove_lean', defaultArgs: { standalone: false } },
  { name: 'list_presets', defaultArgs: {} },
  { name: 'trace_wiring', defaultArgs: { nodeIds: ['st_power'] } },
  { name: 'apply_layout', defaultArgs: { mode: 'grouped' } },
  { name: 'check_wcag_contrast', defaultArgs: { fgHex: '#f8fafc', bgHex: '#0f172a' } },
  { name: 'generate_code', defaultArgs: { target: 'lean' } },
  { name: 'verify_solution', defaultArgs: { scaleModules: 200 } }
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

export function initMcpPanel(
  state: StudioState,
  callbacks: StudioCallbacks,
  loadGraphFromMcp: (graph: SpecGraph) => void
): void {
  const host = document.getElementById('mcpPanelBody');
  if (!host) return;

  const stdioConfigSnippet = JSON.stringify(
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

  host.innerHTML = `
    <div class="mcp-topbar">
      <div class="mcp-status-wrap">
        <span class="proof-kernel-pill idle" id="mcpStatusPill">MCP: probing /mcp…</span>
        <span class="mcp-endpoint-lbl" id="mcpEndpointLbl">POST /mcp • stdio: leanui-mcp</span>
      </div>
      <div class="mcp-actions">
        <button type="button" class="btn btn-sm btn-primary" id="mcpPushBtn" title="Push active Studio graph to the live /mcp server">↑ Push Graph</button>
        <button type="button" class="btn btn-sm btn-cyan" id="mcpPullBtn" title="Pull graph edits made by external MCP agents into Studio">↓ Pull Graph</button>
        <button type="button" class="btn btn-sm" id="mcpCopyCfgBtn" title="Copy mcp_config.json for Antigravity / Claude / Cursor">Copy Config</button>
      </div>
    </div>
    <div class="mcp-grid">
      <div class="mcp-runner">
        <div class="mcp-runner-row">
          <select id="mcpToolSelect" class="select-ctrl mono" aria-label="Select MCP Tool">
            ${QUICK_MCP_TOOLS.map((t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-sm btn-emerald" id="mcpRunToolBtn">▶ Call Tool</button>
        </div>
        <textarea id="mcpArgsInput" class="textarea-ctrl mono" style="min-height:48px" aria-label="MCP Tool Arguments JSON">{}</textarea>
        <pre id="mcpOutputPre" class="mcp-output scroller">Click "▶ Call Tool" to test JSON-RPC 2.0 MCP tools live, or copy the stdio config below to connect external AI agents.</pre>
      </div>
      <div class="mcp-config-box">
        <div class="proofs-sec-hdr">Client Config (Antigravity / Claude / Cursor)</div>
        <pre class="mcp-output scroller" style="max-height:110px">${escapeHtml(stdioConfigSnippet)}</pre>
      </div>
    </div>
  `;

  const statusPill = host.querySelector<HTMLElement>('#mcpStatusPill')!;
  const toolSelect = host.querySelector<HTMLSelectElement>('#mcpToolSelect')!;
  const argsInput = host.querySelector<HTMLTextAreaElement>('#mcpArgsInput')!;
  const outputPre = host.querySelector<HTMLElement>('#mcpOutputPre')!;

  const probeMcp = async () => {
    try {
      const resp = await fetch('/mcp/info');
      if (!resp.ok) throw new Error('offline');
      const info = (await resp.json()) as McpInfoResponse;
      statusPill.className = 'proof-kernel-pill ok';
      statusPill.textContent = `● MCP ${info.protocolVersion} • ${info.toolCount} tools • ${info.resourceCount} res`;
    } catch {
      statusPill.className = 'proof-kernel-pill idle';
      statusPill.textContent = 'MCP HTTP offline (run npm run mcp:stdio or npm run dev)';
    }
  };
  void probeMcp();

  toolSelect.addEventListener('change', () => {
    const found = QUICK_MCP_TOOLS.find((t) => t.name === toolSelect.value);
    argsInput.value = JSON.stringify(found?.defaultArgs ?? {}, null, 2);
  });

  host.querySelector('#mcpCopyCfgBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(stdioConfigSnippet);
    showToast('Copied MCP stdio config JSON');
  });

  host.querySelector('#mcpPushBtn')?.addEventListener('click', async () => {
    try {
      const res = await callLocalMcp('tools/call', {
        name: 'set_workspace_graph',
        arguments: { graph: toSpecGraph(state) }
      });
      outputPre.textContent = JSON.stringify(res, null, 2);
      showToast(`Pushed '${state.appTitle}' to live /mcp server`);
      void probeMcp();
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
        showToast(`Pulled '${graph.title}' from /mcp server`);
        callbacks.renderNodes();
      }
    } catch (err) {
      outputPre.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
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
}
