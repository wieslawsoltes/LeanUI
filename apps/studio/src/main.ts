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
  type PresetKey
} from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import { createStudioState, syncRuntimeStateSchema, type StudioCallbacks } from './state.js';
import { cancelWiring, fitGraphToView, initCanvasEvents, renderEdges, renderNodes } from './ui/canvas.js';
import { renderCodePanels } from './ui/code-panels.js';
import { renderVerificationUI } from './ui/console.js';
import { bindCopyCommands, downloadFile, getRequiredEl, showToast } from './ui/dom.js';
import { renderInspector } from './ui/inspector.js';
import { renderPreviewStructure, updatePreviewBindings } from './ui/preview.js';

const state = createStudioState();

const callbacks: StudioCallbacks = {
  refreshAll,
  selectNode,
  deleteNode,
  deleteEdge,
  syncRuntimeStateSchema: (resetAll = false) => syncRuntimeStateSchema(state, resetAll),
  renderInspector: () => renderInspector(state, callbacks),
  renderNodes: () => renderNodes(state, callbacks),
  renderEdges: () => renderEdges(state, callbacks)
};

function refreshAll(opts: { rebuildPreview?: boolean; skipInspector?: boolean } = {}): void {
  const { rebuildPreview = true, skipInspector = false } = opts;
  const result = verifyGraph(state);
  state.diagnostics = result.diagnostics;
  state.invalidEdgeIds = result.invalidEdgeIds;
  state.invalidNodeIds = result.invalidNodeIds;

  renderVerificationUI(state, callbacks);
  renderNodes(state, callbacks);
  if (!skipInspector) renderInspector(state, callbacks);
  renderCodePanels(state);
  if (rebuildPreview) renderPreviewStructure(state);
  else updatePreviewBindings(state);
}

function selectNode(nodeId: string): void {
  state.selectedNodeId = nodeId;
  state.selectedEdgeId = null;
  renderInspector(state, callbacks);
  renderNodes(state, callbacks);
}

function deleteNode(nodeId: string): void {
  state.nodes = state.nodes.filter((n) => n.id !== nodeId);
  state.edges = state.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  if (state.selectedNodeId === nodeId) state.selectedNodeId = null;
  syncRuntimeStateSchema(state, false);
  refreshAll({ rebuildPreview: true });
  showToast('Node deleted');
}

function deleteEdge(edgeId: string): void {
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

function loadPreset(key: PresetKey): void {
  const preset = clonePreset(key);
  state.presetKey = key;
  state.appTitle = preset.title;
  state.nodes = preset.nodes;
  state.edges = preset.edges;
  state.selectedNodeId = state.nodes[0] ? state.nodes[0].id : null;
  state.selectedEdgeId = null;
  cancelWiring(state, callbacks);
  syncRuntimeStateSchema(state, true);
  refreshAll({ rebuildPreview: true });
  requestAnimationFrame(() => fitGraphToView(state, callbacks.renderEdges));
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
  initCanvasEvents(state, callbacks);
  initRightResizer();

  const presetSelect = getRequiredEl<HTMLSelectElement>('presetSelect');
  presetSelect.addEventListener('change', () => {
    const key = presetSelect.value as PresetKey;
    loadPreset(key);
    showToast(`Loaded preset: ${PRESETS[key].title}`);
  });

  const quickAddBtn = getRequiredEl('quickAddBtn');
  const quickAddMenu = getRequiredEl('quickAddMenu');
  quickAddBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = quickAddMenu.classList.toggle('open');
    quickAddBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', () => {
    quickAddMenu.classList.remove('open');
    quickAddBtn.setAttribute('aria-expanded', 'false');
  });

  document.querySelectorAll<HTMLButtonElement>('[data-add-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      quickAddMenu.classList.remove('open');
      quickAddBtn.setAttribute('aria-expanded', 'false');
      const kind = btn.dataset.addKind as NodeKind | undefined;
      if (kind) addNodeByKind(kind);
    });
  });

  getRequiredEl('autoLayoutBtn').addEventListener('click', () => {
    applyAutoLayout(state.nodes);
    renderNodes(state, callbacks);
    fitGraphToView(state, callbacks.renderEdges);
    showToast('Applied layered auto-layout');
  });

  getRequiredEl('exportLeanBtn').addEventListener('click', () => {
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.lean`, state.generatedLean, 'text/plain;charset=utf-8');
  });

  getRequiredEl('exportHtmlBtn').addEventListener('click', () => {
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    downloadFile(`${name}.html`, state.generatedHtml, 'text/html;charset=utf-8');
  });

  bindCopyCommands((targetId) => {
    if (targetId === 'leanCodeOutput') {
      return { text: state.generatedLean, toast: 'Copied Lean 4 specification to clipboard' };
    }
    if (targetId === 'htmlCodeOutput') {
      return { text: state.generatedHtml, toast: 'Copied generated HTML to clipboard' };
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

    if (e.key === 'Escape' && state.wiring) {
      cancelWiring(state, callbacks);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && !inFormField) {
      if (state.selectedEdgeId) {
        e.preventDefault();
        deleteEdge(state.selectedEdgeId);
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
