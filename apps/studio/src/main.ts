import './styles/tokens.css';
import './styles/layout.css';
import './styles/canvas.css';
import './styles/panels.css';
import './styles/preview.css';

import {
  PRESETS,
  applyAutoLayout,
  clonePreset,
  sanitizeIdent,
  uid,
  type GraphNode,
  type NodeKind,
  type PresetKey,
  type SpecGraph
} from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import {
  applySnapshot,
  captureSnapshot,
  clearHistory,
  createStudioState,
  pushHistory,
  syncRuntimeStateSchema,
  toSpecGraph,
  type StudioCallbacks
} from './state.js';
import { cancelWiring, fitGraphToView, initCanvasEvents, renderEdges, renderNodes } from './ui/canvas.js';
import { renderCodePanels } from './ui/code-panels.js';
import { renderVerificationUI } from './ui/console.js';
import { bindCopyCommands, downloadFile, getRequiredEl, showToast } from './ui/dom.js';
import { renderInspector } from './ui/inspector.js';
import {
  ensureCrossOriginIsolation,
  probeLeanBackends,
  verifyWithLeanKernel,
  type LeanBackendMode
} from './ui/lean-bridge.js';
import { renderPreviewStructure, updatePreviewBindings } from './ui/preview.js';

const state = createStudioState();

const callbacks: StudioCallbacks = {
  refreshAll,
  selectNode,
  deleteNode,
  deleteEdge,
  recordHistory: () => {
    pushHistory(state);
    updateHistoryButtons();
  },
  syncRuntimeStateSchema: (resetAll = false) => syncRuntimeStateSchema(state, resetAll),
  renderInspector: () => renderInspector(state, callbacks),
  renderNodes: () => renderNodes(state, callbacks),
  renderEdges: () => renderEdges(state, callbacks)
};

function updateHistoryButtons(): void {
  getRequiredEl<HTMLButtonElement>('undoBtn').disabled = state.history.past.length === 0;
  getRequiredEl<HTMLButtonElement>('redoBtn').disabled = state.history.future.length === 0;
}

function syncAppTitleInput(): void {
  const input = getRequiredEl<HTMLInputElement>('appTitleInput');
  if (document.activeElement !== input) {
    input.value = state.appTitle;
  }
}

function refreshAll(opts: { rebuildPreview?: boolean; skipInspector?: boolean } = {}): void {
  const { rebuildPreview = true, skipInspector = false } = opts;
  const result = verifyGraph(state);
  state.diagnostics = result.diagnostics;
  state.invalidEdgeIds = result.invalidEdgeIds;
  state.invalidNodeIds = result.invalidNodeIds;

  renderCodePanels(state);
  renderVerificationUI(state, callbacks);
  renderNodes(state, callbacks);
  if (!skipInspector) renderInspector(state, callbacks);
  if (rebuildPreview) renderPreviewStructure(state);
  else updatePreviewBindings(state);
  syncAppTitleInput();
  updateHistoryButtons();
}

function undo(): void {
  const prev = state.history.past.pop();
  if (!prev) return;
  state.history.future.push(captureSnapshot(state));
  applySnapshot(state, prev);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast('Undo');
}

function redo(): void {
  const next = state.history.future.pop();
  if (!next) return;
  state.history.past.push(captureSnapshot(state));
  applySnapshot(state, next);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast('Redo');
}

async function runRealLeanVerification(): Promise<void> {
  if (state.leanProof.status === 'running') return;
  state.leanProof.status = 'running';
  state.leanProof.progress = state.leanProof.backend === 'wasm' ? 'Booting Lean 4 WASM kernel…' : 'Running lake env lean…';
  state.leanProof.diagnostics = [];
  renderVerificationUI(state, callbacks);

  const consolePanel = getRequiredEl('consolePanel');
  if (consolePanel.classList.contains('collapsed')) {
    consolePanel.classList.remove('collapsed');
    getRequiredEl('consoleChevron').style.transform = 'rotate(0deg)';
  }

  const res = await verifyWithLeanKernel({
    backend: state.leanProof.backend,
    lakeCode: state.generatedLean,
    standaloneCode: state.generatedLeanStandalone,
    onProgress: (msg) => {
      state.leanProof.progress = msg;
      renderVerificationUI(state, callbacks);
    }
  });

  state.leanProof.progress = null;
  state.leanProof.available = res.available;
  state.leanProof.leanVersion = res.leanVersion;
  state.leanProof.durationMs = res.durationMs;
  state.leanProof.diagnostics = res.diagnostics;

  const label = res.backend === 'wasm' ? 'Lean 4 WASM' : 'Lean 4 Native';
  if (!res.available) {
    state.leanProof.status = 'idle';
    showToast(res.errorMessage || `${label} unavailable`);
  } else if (res.ok) {
    state.leanProof.status = 'proved';
    state.leanProof.lastProvedCode = state.generatedLean;
    showToast(`${label} formal proof verified (${res.durationMs}ms)`);
  } else {
    state.leanProof.status = 'failed';
    state.leanProof.lastProvedCode = state.generatedLean;
    showToast(`${label} verification failed — inspect console diagnostics`);
  }
  renderVerificationUI(state, callbacks);
}

function selectNode(nodeId: string): void {
  state.selectedNodeId = nodeId;
  state.selectedEdgeId = null;
  renderInspector(state, callbacks);
  renderNodes(state, callbacks);
}

function deleteNode(nodeId: string): void {
  if (state.wiring && state.wiring.nodeId === nodeId) {
    cancelWiring(state, callbacks);
  }
  pushHistory(state);
  state.nodes = state.nodes.filter((n) => n.id !== nodeId);
  state.edges = state.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  if (state.selectedNodeId === nodeId) state.selectedNodeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast('Node deleted');
}

function deleteEdge(edgeId: string): void {
  pushHistory(state);
  state.edges = state.edges.filter((e) => e.id !== edgeId);
  if (state.selectedEdgeId === edgeId) state.selectedEdgeId = null;
  refreshAll({ rebuildPreview: true });
}

function createNodeFromKind(kind: NodeKind, count: number, x: number, y: number): GraphNode {
  const id = uid(kind.slice(0, 3));
  switch (kind) {
    case 'state':
      return { id, category: 'viewmodel', kind: 'state', name: `field${count}`, leanType: 'Nat', initValue: '0', x, y };
    case 'computed':
      return { id, category: 'viewmodel', kind: 'computed', name: `derived${count}`, leanType: 'Bool', expr: 'true', x, y };
    case 'action':
      return { id, category: 'viewmodel', kind: 'action', name: `Action${count}`, expr: '', x, y };
    case 'invariant':
      return { id, category: 'viewmodel', kind: 'invariant', name: `inv${count}`, expr: 'true', x, y };
    case 'container':
      return { id, category: 'view', kind: 'container', name: `Container${count}`, tag: 'section', layout: 'col', styleVariant: 'card', x, y };
    case 'text':
      return { id, category: 'view', kind: 'text', name: `Text${count}`, tag: 'p', staticText: 'Hello Lean 4', prefixText: '', suffixText: '', x, y };
    case 'input':
      return { id, category: 'view', kind: 'input', name: `Input${count}`, inputType: 'text', label: `Field ${count}`, placeholder: 'Type here...', x, y };
    case 'button':
      return { id, category: 'view', kind: 'button', name: `Button${count}`, label: `Click ${count}`, variant: 'primary', x, y };
  }
}

function addNodeByKind(kind: NodeKind): void {
  pushHistory(state);
  const count = state.nodes.filter((n) => n.kind === kind).length + 1;
  const viewport = getRequiredEl('canvasViewport').getBoundingClientRect();
  const centerX = Math.round((viewport.width * 0.42 - state.panX) / state.zoom + (Math.random() * 60 - 30));
  const centerY = Math.round((viewport.height * 0.35 - state.panY) / state.zoom + (Math.random() * 60 - 30));

  const newNode = createNodeFromKind(kind, count, Math.max(20, centerX), Math.max(20, centerY));
  state.nodes.push(newNode);
  state.selectedNodeId = newNode.id;
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Added ${kind} node '${newNode.name}'`);
}

function loadSpecGraph(graph: SpecGraph, resetHistory = true): void {
  if (resetHistory) clearHistory(state);
  else pushHistory(state);
  state.appTitle = graph.title || 'GeneratedApp';
  state.nodes = structuredClone(graph.nodes);
  state.edges = structuredClone(graph.edges);
  state.selectedNodeId = state.nodes[0] ? state.nodes[0].id : null;
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  state.leanProof.durationMs = null;
  state.leanProof.lastProvedCode = null;
  cancelWiring(state, callbacks);
  syncRuntimeStateSchema(state, true);
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges));
}

function loadPreset(key: PresetKey): void {
  const preset = clonePreset(key);
  state.presetKey = key;
  loadSpecGraph(preset, true);
}

function initRightResizer(): void {
  const resizer = getRequiredEl('rightResizer');
  const rightPanel = getRequiredEl('rightPanel');

  resizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizer.classList.add('active');
    const startX = e.clientX;
    const startW = rightPanel.getBoundingClientRect().width;

    function onMove(ev: PointerEvent): void {
      const delta = startX - ev.clientX;
      const nextW = Math.min(680, Math.max(320, startW + delta));
      rightPanel.style.width = `${nextW}px`;
      callbacks.renderEdges();
    }

    function onUp(): void {
      resizer.classList.remove('active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

function bootstrap(): void {
  ensureCrossOriginIsolation();
  initCanvasEvents(state, callbacks);
  initRightResizer();

  // Probe both Browser WASM and Local Native Lean 4 backends
  void probeLeanBackends().then((st) => {
    state.leanProof.wasmAvailable = st.wasmAvailable;
    state.leanProof.wasmVersion = st.wasmVersion;
    state.leanProof.nativeAvailable = st.nativeAvailable;
    state.leanProof.nativeVersion = st.nativeVersion;
    if (st.wasmAvailable) {
      state.leanProof.backend = 'wasm';
      state.leanProof.available = true;
      state.leanProof.leanVersion = st.wasmVersion;
    } else if (st.nativeAvailable) {
      state.leanProof.backend = 'native';
      state.leanProof.available = true;
      state.leanProof.leanVersion = st.nativeVersion;
    } else {
      state.leanProof.available = false;
    }
    renderVerificationUI(state, callbacks);
  });

  const leanBackendSelect = getRequiredEl<HTMLSelectElement>('leanBackendSelect');
  leanBackendSelect.addEventListener('click', (e) => e.stopPropagation());
  leanBackendSelect.addEventListener('change', (e) => {
    e.stopPropagation();
    const mode = leanBackendSelect.value as LeanBackendMode;
    state.leanProof.backend = mode;
    state.leanProof.status = 'idle';
    state.leanProof.progress = null;
    state.leanProof.diagnostics = [];
    state.leanProof.durationMs = null;
    state.leanProof.available = mode === 'wasm' ? state.leanProof.wasmAvailable : state.leanProof.nativeAvailable;
    state.leanProof.leanVersion = mode === 'wasm' ? state.leanProof.wasmVersion : state.leanProof.nativeVersion;
    renderVerificationUI(state, callbacks);
    showToast(`Switched Lean 4 backend to ${mode === 'wasm' ? 'WASM (Browser)' : 'Native (Local)'}`);
  });

  // Editable app title
  const appTitleInput = getRequiredEl<HTMLInputElement>('appTitleInput');
  let titleRecorded = false;
  appTitleInput.addEventListener('focus', () => {
    titleRecorded = false;
  });
  appTitleInput.addEventListener('input', () => {
    if (!titleRecorded) {
      pushHistory(state);
      titleRecorded = true;
    }
    state.appTitle = appTitleInput.value.trim() || 'GeneratedApp';
    refreshAll({ rebuildPreview: false, skipInspector: true });
  });

  // Preset selector
  const presetSelect = getRequiredEl<HTMLSelectElement>('presetSelect');
  presetSelect.addEventListener('change', () => {
    const key = presetSelect.value as PresetKey;
    loadPreset(key);
    showToast(`Loaded preset: ${PRESETS[key].title}`);
  });

  // Dropdown menus
  const quickAddBtn = getRequiredEl('quickAddBtn');
  const quickAddMenu = getRequiredEl('quickAddMenu');
  const exportMenuBtn = getRequiredEl('exportMenuBtn');
  const exportMenu = getRequiredEl('exportMenu');

  const closeMenus = () => {
    quickAddMenu.classList.remove('open');
    quickAddBtn.setAttribute('aria-expanded', 'false');
    exportMenu.classList.remove('open');
    exportMenuBtn.setAttribute('aria-expanded', 'false');
  };

  quickAddBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    exportMenu.classList.remove('open');
    exportMenuBtn.setAttribute('aria-expanded', 'false');
    const open = quickAddMenu.classList.toggle('open');
    quickAddBtn.setAttribute('aria-expanded', String(open));
  });

  exportMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    quickAddMenu.classList.remove('open');
    quickAddBtn.setAttribute('aria-expanded', 'false');
    const open = exportMenu.classList.toggle('open');
    exportMenuBtn.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', closeMenus);

  document.querySelectorAll<HTMLButtonElement>('[data-add-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenus();
      const kind = btn.dataset.addKind as NodeKind | undefined;
      if (kind) addNodeByKind(kind);
    });
  });

  // Undo / Redo
  getRequiredEl('undoBtn').addEventListener('click', undo);
  getRequiredEl('redoBtn').addEventListener('click', redo);

  // Auto-Layout
  getRequiredEl('autoLayoutBtn').addEventListener('click', () => {
    pushHistory(state);
    applyAutoLayout(state.nodes);
    renderNodes(state, callbacks);
    fitGraphToView(state, callbacks.renderEdges);
    updateHistoryButtons();
    showToast('Applied layered auto-layout');
  });

  // Graph JSON Save / Load
  getRequiredEl('saveJsonBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    const json = JSON.stringify(toSpecGraph(state), null, 2);
    downloadFile(`${name}.leanui.json`, json, 'application/json;charset=utf-8');
  });

  const loadJsonInput = getRequiredEl<HTMLInputElement>('loadJsonInput');
  getRequiredEl('loadJsonBtn').addEventListener('click', () => {
    closeMenus();
    loadJsonInput.value = '';
    loadJsonInput.click();
  });

  loadJsonInput.addEventListener('change', () => {
    const file = loadJsonInput.files?.[0];
    if (!file) return;
    void file.text().then((raw) => {
      try {
        const parsed = JSON.parse(raw) as SpecGraph;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          throw new Error('JSON must contain `nodes` and `edges` arrays');
        }
        loadSpecGraph(parsed, false);
        showToast(`Loaded graph: ${parsed.title || file.name}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        showToast(`Failed to load JSON: ${msg}`);
      }
    });
  });

  // Code Exports (.lean, .html, .tsx)
  getRequiredEl('exportLeanBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.lean`, state.generatedLean, 'text/plain;charset=utf-8');
  });

  getRequiredEl('exportHtmlBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.html`, state.generatedHtml, 'text/html;charset=utf-8');
  });

  getRequiredEl('exportTsxBtn').addEventListener('click', () => {
    closeMenus();
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.tsx`, state.generatedTsx, 'text/plain;charset=utf-8');
  });

  // Real Lean 4 Verification trigger
  getRequiredEl('proveLeanBtn').addEventListener('click', () => {
    void runRealLeanVerification();
  });

  bindCopyCommands((targetId) => {
    if (targetId === 'leanCodeOutput') {
      return { text: state.generatedLean, toast: 'Copied Lean 4 specification to clipboard' };
    }
    if (targetId === 'htmlCodeOutput') {
      return { text: state.generatedHtml, toast: 'Copied generated HTML to clipboard' };
    }
    if (targetId === 'tsxCodeOutput') {
      return { text: state.generatedTsx, toast: 'Copied generated React TSX to clipboard' };
    }
    return null;
  });

  getRequiredEl('resetRuntimeBtn').addEventListener('click', () => {
    syncRuntimeStateSchema(state, true);
    updatePreviewBindings(state);
    showToast('Reset runtime state to initState');
  });

  const consolePanel = getRequiredEl('consolePanel');
  const consoleChevron = getRequiredEl('consoleChevron');
  const toggleConsole = () => {
    consolePanel.classList.toggle('collapsed');
    const isCollapsed = consolePanel.classList.contains('collapsed');
    consoleChevron.style.transform = isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)';
    window.setTimeout(callbacks.renderEdges, 200);
  };
  getRequiredEl('consoleHeader').addEventListener('click', toggleConsole);
  getRequiredEl('verifyStatusPill').addEventListener('click', () => {
    if (consolePanel.classList.contains('collapsed')) toggleConsole();
  });

  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      document.querySelectorAll<HTMLElement>('.tab-content').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      const tab = btn.dataset.tab;
      if (tab) getRequiredEl(`tab-${tab}`).classList.add('active');
    });
  });

  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const inFormField = ['input', 'textarea', 'select'].includes(tag);

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inFormField) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !inFormField) {
      e.preventDefault();
      redo();
      return;
    }

    if (e.key === 'Escape' && state.wiring) {
      cancelWiring(state, callbacks);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && !inFormField) {
      if (state.selectedEdgeId) {
        e.preventDefault();
        deleteEdge(state.selectedEdgeId);
      } else if (state.selectedNodeId) {
        e.preventDefault();
        deleteNode(state.selectedNodeId);
      }
    }
  });

  window.addEventListener('resize', () => {
    requestAnimationFrame(callbacks.renderEdges);
  });

  loadPreset('counter');
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
