import './styles/tokens.css';
import './styles/layout.css';
import './styles/canvas.css';
import './styles/panels.css';
import './styles/preview.css';
import './styles/dialogs.css';

import {
  PRESETS,
  alignNodes,
  applyAutoLayout,
  cloneGraph,
  clonePreset,
  copySelection as copySelectionOp,
  createDefaultNode,
  createGroupForSelection,
  distributeNodes,
  duplicateSelection as duplicateSelectionOp,
  escapeHtml,
  extractSelectionToSubProgram,
  getNodeById,
  pasteClipboard as pasteClipboardOp,
  sanitizeIdent,
  type AlignmentKind,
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
  getPrimarySelectedNodeId,
  pushHistory,
  syncActiveSubProgramBack,
  syncRuntimeStateSchema,
  toSpecGraph,
  type StudioCallbacks
} from './state.js';
import {
  applyCanvasTransform,
  cancelWiring,
  fitGraphToView,
  initCanvasEvents,
  renderEdges,
  renderNodes
} from './ui/canvas.js';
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
import { LogicEditorController } from './ui/logic-editor.js';
import { renderPreviewStructure, updatePreviewBindings } from './ui/preview.js';
import { initSearchDialog, initTemplatesDialog } from './ui/templates-dialog.js';

const state = createStudioState();
let logicEditor: LogicEditorController;

const callbacks: StudioCallbacks = {
  refreshAll,
  selectNode,
  setSelection,
  deleteNode,
  deleteSelection,
  deleteEdge,
  duplicateSelection,
  copySelection,
  cutSelection,
  pasteClipboard,
  groupSelection,
  extractSubProgram,
  alignSelection,
  distributeSelection,
  openLogicEditor: (nodeId) => logicEditor.open(state, callbacks, nodeId),
  enterSubProgram,
  navigateBreadcrumb,
  openContextMenu,
  addNodeAt,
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

function renderBreadcrumbs(): void {
  const bar = getRequiredEl('breadcrumbBar');
  if (state.navStack.length === 0) {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }
  bar.hidden = false;
  const crumbs: string[] = [
    `<button type="button" class="crumb-btn" data-crumb-idx="0">⌂ ${escapeHtml(state.navStack[0].parentGraph.title || 'Root')}</button>`
  ];
  state.navStack.forEach((frame, idx) => {
    const isLast = idx === state.navStack.length - 1;
    crumbs.push(`<span class="crumb-sep">›</span>`);
    if (isLast) {
      crumbs.push(`<span class="crumb-current">Sub-Program: ${escapeHtml(state.appTitle || frame.title)}</span>`);
    } else {
      crumbs.push(
        `<button type="button" class="crumb-btn" data-crumb-idx="${idx + 1}">${escapeHtml(frame.title)}</button>`
      );
    }
  });
  bar.innerHTML = `
    <div class="crumb-list">${crumbs.join('')}</div>
    <button type="button" class="btn btn-sm btn-cyan" id="crumbBackBtn">← Back to Parent</button>
  `;

  bar.querySelectorAll<HTMLButtonElement>('[data-crumb-idx]').forEach((btn) => {
    btn.addEventListener('click', () => navigateBreadcrumb(Number(btn.dataset.crumbIdx)));
  });
  getRequiredEl('crumbBackBtn').addEventListener('click', () => navigateBreadcrumb(state.navStack.length - 1));
}

function refreshAll(opts: { rebuildPreview?: boolean; skipInspector?: boolean } = {}): void {
  const { rebuildPreview = true, skipInspector = false } = opts;
  syncActiveSubProgramBack(state);
  const result = verifyGraph(state);
  state.diagnostics = result.diagnostics;
  state.invalidEdgeIds = result.invalidEdgeIds;
  state.invalidNodeIds = result.invalidNodeIds;

  renderBreadcrumbs();
  renderCodePanels(state);
  renderVerificationUI(state, callbacks);
  renderNodes(state, callbacks);
  if (!skipInspector) renderInspector(state, callbacks);
  if (rebuildPreview) renderPreviewStructure(state, callbacks);
  else updatePreviewBindings(state, callbacks);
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
  state.leanProof.progress =
    state.leanProof.backend === 'wasm' ? 'Booting Lean 4 WASM kernel…' : 'Running lake env lean…';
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

function selectNode(nodeId: string, opts: { additive?: boolean; toggle?: boolean } = {}): void {
  if (opts.toggle) {
    if (state.selectedNodeIds.has(nodeId)) state.selectedNodeIds.delete(nodeId);
    else state.selectedNodeIds.add(nodeId);
  } else if (opts.additive) {
    state.selectedNodeIds.add(nodeId);
  } else {
    state.selectedNodeIds = new Set([nodeId]);
  }
  state.selectedEdgeId = null;
  renderInspector(state, callbacks);
  renderNodes(state, callbacks);
}

function setSelection(nodeIds: Iterable<string>): void {
  state.selectedNodeIds = new Set(nodeIds);
  state.selectedEdgeId = null;
  renderInspector(state, callbacks);
  renderNodes(state, callbacks);
}

function deleteNode(nodeId: string): void {
  if (state.wiring && state.wiring.nodeId === nodeId) cancelWiring(state, callbacks);
  pushHistory(state);
  state.nodes = state.nodes.filter((n) => n.id !== nodeId);
  state.edges = state.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  state.selectedNodeIds.delete(nodeId);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast('Node deleted');
}

function deleteSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  const ids = new Set(state.selectedNodeIds);
  if (state.wiring && ids.has(state.wiring.nodeId)) cancelWiring(state, callbacks);
  pushHistory(state);
  state.nodes = state.nodes.filter((n) => !ids.has(n.id));
  state.edges = state.edges.filter((e) => !ids.has(e.fromNode) && !ids.has(e.toNode));
  state.selectedNodeIds.clear();
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Deleted ${ids.size} node${ids.size === 1 ? '' : 's'}`);
}

function deleteEdge(edgeId: string): void {
  pushHistory(state);
  state.edges = state.edges.filter((e) => e.id !== edgeId);
  if (state.selectedEdgeId === edgeId) state.selectedEdgeId = null;
  refreshAll({ rebuildPreview: true });
}

function copySelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  state.clipboard = copySelectionOp(state, state.selectedNodeIds);
  showToast(`Copied ${state.clipboard.nodes.length} node(s)`);
}

function cutSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  state.clipboard = copySelectionOp(state, state.selectedNodeIds);
  deleteSelection();
  showToast(`Cut ${state.clipboard.nodes.length} node(s)`);
}

function pasteClipboard(atPos?: { x: number; y: number }): void {
  if (!state.clipboard || state.clipboard.nodes.length === 0) {
    showToast('Clipboard is empty');
    return;
  }
  pushHistory(state);
  let dx = 44;
  let dy = 44;
  if (atPos && state.clipboard.nodes.length > 0) {
    const minX = Math.min(...state.clipboard.nodes.map((n) => n.x));
    const minY = Math.min(...state.clipboard.nodes.map((n) => n.y));
    dx = Math.round(atPos.x - minX);
    dy = Math.round(atPos.y - minY);
  }
  const pasted = pasteClipboardOp(state.nodes, state.clipboard, dx, dy);
  state.nodes.push(...pasted.nodes);
  state.edges.push(...pasted.edges);
  state.selectedNodeIds = new Set(pasted.nodes.map((n) => n.id));
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Pasted ${pasted.nodes.length} node(s)`);
}

function duplicateSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  pushHistory(state);
  const dup = duplicateSelectionOp(state, state.selectedNodeIds, 44, 44);
  state.nodes.push(...dup.nodes);
  state.edges.push(...dup.edges);
  state.selectedNodeIds = new Set(dup.nodes.map((n) => n.id));
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Duplicated ${dup.nodes.length} node(s)`);
}

function groupSelection(): void {
  if (state.selectedNodeIds.size === 0) return;
  const grpCount = state.nodes.filter((n) => n.kind === 'group').length + 1;
  const grp = createGroupForSelection(state.nodes, state.selectedNodeIds, `Group ${grpCount}`);
  if (!grp) {
    showToast('Select at least one non-group node to create a Group');
    return;
  }
  pushHistory(state);
  state.nodes.push(grp);
  state.selectedNodeIds = new Set([grp.id]);
  refreshAll({ rebuildPreview: false });
  showToast(`Created group '${grp.name}'`);
}

function extractSubProgram(): void {
  if (state.selectedNodeIds.size === 0) return;
  const subCount = state.nodes.filter((n) => n.kind === 'subprogram').length + 1;
  const res = extractSelectionToSubProgram(toSpecGraph(state), state.selectedNodeIds, `SubModule${subCount}`);
  if (!res) {
    showToast('Select at least one non-group node to extract into a Sub-Program');
    return;
  }
  pushHistory(state);
  state.nodes = [...res.remainingNodes, res.subProgram];
  state.edges = res.remainingEdges;
  state.selectedNodeIds = new Set([res.subProgram.id]);
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Extracted Sub-Program '${res.subProgram.name}' (double-click to edit)`);
}

function alignSelection(alignment: AlignmentKind): void {
  if (state.selectedNodeIds.size < 2) return;
  pushHistory(state);
  alignNodes(state.nodes, state.selectedNodeIds, alignment);
  refreshAll({ rebuildPreview: false });
}

function distributeSelection(axis: 'horizontal' | 'vertical'): void {
  if (state.selectedNodeIds.size < 3) return;
  pushHistory(state);
  distributeNodes(state.nodes, state.selectedNodeIds, axis);
  refreshAll({ rebuildPreview: false });
}

function enterSubProgram(nodeId: string): void {
  const node = getNodeById(state.nodes, nodeId);
  if (!node || node.kind !== 'subprogram') return;
  cancelWiring(state, callbacks);
  state.navStack.push({
    subProgramId: node.id,
    title: node.name,
    parentGraph: cloneGraph(toSpecGraph(state)),
    parentPan: { panX: state.panX, panY: state.panY, zoom: state.zoom }
  });
  clearHistory(state);
  state.appTitle = node.subGraph.title || node.name;
  state.nodes = cloneGraph(node.subGraph.nodes);
  state.edges = cloneGraph(node.subGraph.edges);
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges));
  showToast(`Entered Sub-Program: ${node.name}`);
}

function navigateBreadcrumb(depthIndex: number): void {
  if (depthIndex < 0 || depthIndex >= state.navStack.length) return;
  syncActiveSubProgramBack(state);
  cancelWiring(state, callbacks);

  let targetFrame = state.navStack[state.navStack.length - 1];
  while (state.navStack.length > depthIndex) {
    targetFrame = state.navStack.pop()!;
  }
  clearHistory(state);
  state.appTitle = targetFrame.parentGraph.title;
  state.nodes = cloneGraph(targetFrame.parentGraph.nodes);
  state.edges = cloneGraph(targetFrame.parentGraph.edges);
  state.panX = targetFrame.parentPan.panX;
  state.panY = targetFrame.parentPan.panY;
  state.zoom = targetFrame.parentPan.zoom;
  state.selectedNodeIds = new Set([targetFrame.subProgramId]);
  state.selectedEdgeId = null;
  state.leanProof.status = 'idle';
  state.leanProof.diagnostics = [];
  syncRuntimeStateSchema(state, true);
  applyCanvasTransform(state);
  refreshAll({ rebuildPreview: true });
  showToast(`Returned to ${state.appTitle}`);
}

function addNodeAt(kind: NodeKind, worldPos?: { x: number; y: number }): void {
  pushHistory(state);
  const count = state.nodes.filter((n) => n.kind === kind).length + 1;
  let x: number;
  let y: number;
  if (worldPos) {
    x = Math.max(20, Math.round(worldPos.x));
    y = Math.max(20, Math.round(worldPos.y));
  } else {
    const viewport = getRequiredEl('canvasViewport').getBoundingClientRect();
    x = Math.max(20, Math.round((viewport.width * 0.42 - state.panX) / state.zoom + (Math.random() * 50 - 25)));
    y = Math.max(20, Math.round((viewport.height * 0.35 - state.panY) / state.zoom + (Math.random() * 50 - 25)));
  }

  const newNode = createDefaultNode(kind, count, x, y);
  state.nodes.push(newNode);
  state.selectedNodeIds = new Set([newNode.id]);
  state.selectedEdgeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast(`Added ${kind} node '${newNode.name}'`);
}

function openContextMenu(clientX: number, clientY: number, targetNodeId?: string | null): void {
  const menu = getRequiredEl('canvasContextMenu');
  const vpRect = getRequiredEl('canvasViewport').getBoundingClientRect();
  const worldPos = {
    x: (clientX - vpRect.left - state.panX) / state.zoom,
    y: (clientY - vpRect.top - state.panY) / state.zoom
  };

  const targetNode = targetNodeId ? getNodeById(state.nodes, targetNodeId) : getNodeById(state.nodes, getPrimarySelectedNodeId(state));
  const hasSel = state.selectedNodeIds.size > 0;
  const isLogic = targetNode && ['computed', 'predicate', 'invariant', 'action'].includes(targetNode.kind);
  const isSub = targetNode && targetNode.kind === 'subprogram';

  const items: string[] = [];
  if (isLogic && targetNode) {
    items.push(`<button type="button" class="ctx-item accent" data-ctx="logic">ƒ Open Logic Node Editor</button>`);
  }
  if (isSub && targetNode) {
    items.push(`<button type="button" class="ctx-item accent" data-ctx="sub">↗ Open Sub-Program</button>`);
  }
  if (hasSel) {
    items.push(`<button type="button" class="ctx-item" data-ctx="dup">Duplicate <span class="ctx-kbd">⌘D</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="copy">Copy <span class="ctx-kbd">⌘C</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="cut">Cut <span class="ctx-kbd">⌘X</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="group">Group Selected <span class="ctx-kbd">⌘G</span></button>`);
    items.push(`<button type="button" class="ctx-item" data-ctx="extract">↗ Extract to Sub-Program</button>`);
    items.push(`<div class="ctx-sep"></div>`);
  }
  if (state.clipboard && state.clipboard.nodes.length > 0) {
    items.push(`<button type="button" class="ctx-item" data-ctx="paste">Paste Here <span class="ctx-kbd">⌘V</span></button>`);
  }
  items.push(`<button type="button" class="ctx-item" data-ctx="selAll">Select All <span class="ctx-kbd">⌘A</span></button>`);
  items.push(`<div class="ctx-sep"></div>`);
  items.push(`<div class="ctx-heading">Quick Add Here</div>`);
  const quickKinds: Array<[NodeKind, string]> = [
    ['state', 'State Field'],
    ['collection', 'Collection (List)'],
    ['predicate', 'Predicate'],
    ['action', 'Action'],
    ['list', 'List View'],
    ['table', 'Data Table'],
    ['group', 'Group Frame']
  ];
  quickKinds.forEach(([k, label]) => {
    items.push(`<button type="button" class="ctx-item" data-ctx-add="${k}">+ ${label}</button>`);
  });
  if (hasSel) {
    items.push(`<div class="ctx-sep"></div>`);
    items.push(`<button type="button" class="ctx-item danger" data-ctx="del">Delete Selected</button>`);
  }

  menu.innerHTML = items.join('');

  const closePopover = () => {
    try {
      if (menu.matches(':popover-open')) menu.hidePopover();
    } catch {
      menu.style.display = 'none';
    }
  };

  menu.querySelectorAll<HTMLButtonElement>('[data-ctx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      switch (btn.dataset.ctx) {
        case 'logic':
          if (targetNode) callbacks.openLogicEditor(targetNode.id);
          break;
        case 'sub':
          if (targetNode) enterSubProgram(targetNode.id);
          break;
        case 'dup':
          duplicateSelection();
          break;
        case 'copy':
          copySelection();
          break;
        case 'cut':
          cutSelection();
          break;
        case 'paste':
          pasteClipboard(worldPos);
          break;
        case 'group':
          groupSelection();
          break;
        case 'extract':
          extractSubProgram();
          break;
        case 'selAll':
          setSelection(state.nodes.map((n) => n.id));
          break;
        case 'del':
          deleteSelection();
          break;
      }
    });
  });

  menu.querySelectorAll<HTMLButtonElement>('[data-ctx-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closePopover();
      addNodeAt(btn.dataset.ctxAdd as NodeKind, worldPos);
    });
  });

  // Show via native Popover API with viewport-clamped coordinates
  try {
    menu.showPopover();
  } catch {
    menu.style.display = 'block';
  }
  const rect = menu.getBoundingClientRect();
  const left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, clientX));
  const top = Math.max(8, Math.min(window.innerHeight - rect.height - 8, clientY));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

function loadSpecGraph(graph: SpecGraph, resetHistory = true): void {
  state.navStack = [];
  if (resetHistory) clearHistory(state);
  else pushHistory(state);
  state.appTitle = graph.title || 'GeneratedApp';
  state.nodes = cloneGraph(graph.nodes);
  state.edges = cloneGraph(graph.edges);
  state.selectedNodeIds = new Set(state.nodes[0] ? [state.nodes[0].id] : []);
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
  logicEditor = new LogicEditorController();
  const templatesDialog = initTemplatesDialog(state, callbacks);
  const searchDialog = initSearchDialog(state, callbacks);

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

  // Templates & Search buttons
  getRequiredEl('templatesBtn').addEventListener('click', () => templatesDialog.open());
  getRequiredEl('paletteTemplatesBtn').addEventListener('click', () => templatesDialog.open());
  getRequiredEl('searchNodesBtn').addEventListener('click', () => searchDialog.open());

  // Floating Selection Action Bar buttons
  getRequiredEl('selBarDup').addEventListener('click', duplicateSelection);
  getRequiredEl('selBarGroup').addEventListener('click', groupSelection);
  getRequiredEl('selBarExtract').addEventListener('click', extractSubProgram);
  getRequiredEl('selBarDel').addEventListener('click', deleteSelection);
  document.querySelectorAll<HTMLButtonElement>('[data-bar-align]').forEach((b) => {
    b.addEventListener('click', () => alignSelection(b.dataset.barAlign as AlignmentKind));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-bar-dist]').forEach((b) => {
    b.addEventListener('click', () => distributeSelection(b.dataset.barDist as 'horizontal' | 'vertical'));
  });

  // Mobile Bottom Navigation Bar
  const appShell = document.querySelector<HTMLElement>('.app-shell')!;
  document.querySelectorAll<HTMLButtonElement>('[data-mobile-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.mobilePanel as 'palette' | 'canvas' | 'preview';
      state.mobileTab = tab;
      appShell.dataset.mobileTab = tab;
      document.querySelectorAll<HTMLButtonElement>('[data-mobile-panel]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      if (tab === 'canvas') {
        requestAnimationFrame(() => callbacks.renderEdges());
      }
    });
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
      if (kind) addNodeAt(kind);
    });
  });

  // Undo / Redo / Auto-Layout
  getRequiredEl('undoBtn').addEventListener('click', undo);
  getRequiredEl('redoBtn').addEventListener('click', redo);

  getRequiredEl('autoLayoutBtn').addEventListener('click', () => {
    pushHistory(state);
    applyAutoLayout(state.nodes);
    syncActiveSubProgramBack(state);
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
    if (targetId === 'leanCodeOutput') return { text: state.generatedLean, toast: 'Copied Lean 4 specification' };
    if (targetId === 'htmlCodeOutput') return { text: state.generatedHtml, toast: 'Copied generated HTML' };
    if (targetId === 'tsxCodeOutput') return { text: state.generatedTsx, toast: 'Copied generated React TSX' };
    return null;
  });

  getRequiredEl('resetRuntimeBtn').addEventListener('click', () => {
    syncRuntimeStateSchema(state, true);
    renderPreviewStructure(state, callbacks);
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

  // Keyboard shortcuts (Undo/Redo, Multi-select, Clipboard, Group, Search, Delete)
  document.addEventListener('keydown', (e) => {
    const anyModalOpen = Boolean(document.querySelector('dialog[open]'));
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const inFormField = ['input', 'textarea', 'select'].includes(tag);
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod && key === 'k') {
      e.preventDefault();
      searchDialog.open();
      return;
    }
    if (anyModalOpen || inFormField) return;

    if (mod && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && key === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && key === 'a') {
      e.preventDefault();
      setSelection(state.nodes.map((n) => n.id));
      showToast(`Selected all ${state.nodes.length} nodes`);
      return;
    }
    if (mod && key === 'c' && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      copySelection();
      return;
    }
    if (mod && key === 'x' && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      cutSelection();
      return;
    }
    if (mod && key === 'v' && state.clipboard) {
      e.preventDefault();
      pasteClipboard();
      return;
    }
    if (mod && key === 'd' && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      duplicateSelection();
      return;
    }
    if (mod && key === 'g' && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      groupSelection();
      return;
    }

    if (e.key === 'Escape') {
      if (state.wiring) cancelWiring(state, callbacks);
      else if (state.selectedNodeIds.size > 0) setSelection([]);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedEdgeId) {
        e.preventDefault();
        deleteEdge(state.selectedEdgeId);
      } else if (state.selectedNodeIds.size > 0) {
        e.preventDefault();
        deleteSelection();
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
