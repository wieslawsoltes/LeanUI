import {
  COMPONENT_TEMPLATES,
  escapeHtml,
  generateLargeScaleSolution,
  getAllModules,
  instantiateTemplate,
  type GraphNode
} from '@leanui/core';
import {
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { applyCanvasTransform, fitGraphToView } from './canvas.js';
import type { DockManager, DockPresetKey } from './dock-manager.js';
import { getRequiredEl, showToast } from './dom.js';

function addOutsideClickFallback(dialog: HTMLDialogElement): void {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) dialog.close();
  });
}

export function initTemplatesDialog(state: StudioState, callbacks: StudioCallbacks): { open: () => void } {
  const dialog = getRequiredEl<HTMLDialogElement>('templatesDialog');
  const grid = getRequiredEl('templatesGrid');

  addOutsideClickFallback(dialog);
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });
  getRequiredEl('templatesCloseBtn').addEventListener('click', () => dialog.close());

  function renderTemplates(): void {
    grid.innerHTML = COMPONENT_TEMPLATES.map(
      (tpl) => `
      <div class="template-card">
        <div class="template-card-top">
          <span class="template-cat">${escapeHtml(tpl.category)}</span>
          <span class="template-meta">${tpl.nodes.length} nodes • ${tpl.edges.length} wires</span>
        </div>
        <div class="template-name">${escapeHtml(tpl.name)}</div>
        <p class="template-desc">${escapeHtml(tpl.description)}</p>
        <button type="button" class="btn btn-primary btn-sm" data-insert-tpl="${escapeHtml(tpl.id)}">+ Insert on Canvas</button>
      </div>`
    ).join('');

    grid.querySelectorAll<HTMLButtonElement>('[data-insert-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = COMPONENT_TEMPLATES.find((t) => t.id === btn.dataset.insertTpl);
        if (!tpl) return;
        const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
        const anchorX = Math.max(40, Math.round((vp.width * 0.18 - state.panX) / state.zoom));
        const anchorY = Math.max(40, Math.round((vp.height * 0.18 - state.panY) / state.zoom));

        callbacks.recordHistory();
        const inserted = instantiateTemplate(tpl, anchorX, anchorY, state.nodes);
        state.nodes.push(...inserted.nodes);
        state.edges.push(...inserted.edges);
        state.selectedNodeIds = new Set(inserted.nodes.map((n) => n.id));
        state.selectedEdgeId = null;
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        callbacks.syncRuntimeStateSchema(false);
        callbacks.refreshAll({ rebuildPreview: true });
        dialog.close();
        showToast(`Inserted template '${tpl.name}' (${inserted.nodes.length} nodes)`);
      });
    });
  }

  return {
    open: () => {
      renderTemplates();
      if (!dialog.open) dialog.showModal();
    }
  };
}

/** Universal Command, Module (1,000+ fuzzy search) & Node Palette (Cmd/Ctrl+K) */
export function initSearchDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  dockManager: DockManager
): { open: () => void } {
  const dialog = getRequiredEl<HTMLDialogElement>('searchDialog');
  const input = getRequiredEl<HTMLInputElement>('searchInput');
  const results = getRequiredEl('searchResults');

  addOutsideClickFallback(dialog);
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });
  getRequiredEl('searchCloseBtn').addEventListener('click', () => dialog.close());

  function focusNode(node: GraphNode): void {
    const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
    state.panX = Math.round(vp.width / 2 - (node.x + 112) * state.zoom);
    state.panY = Math.round(vp.height / 2 - (node.y + 64) * state.zoom);
    applyCanvasTransform(state, callbacks);
    callbacks.selectNode(node.id);
    dialog.close();
  }

  const ideCommands: Array<{ id: string; label: string; extra: string; run: () => void }> = [
    { id: 'cmd_wf', label: 'Open Solution Workflow & Dependency Graph', extra: 'Architecture', run: () => callbacks.openWorkflowTab() },
    {
      id: 'cmd_scale',
      label: 'Generate 1,200-Module Enterprise Scale Benchmark',
      extra: '12 proj • 1,200 mods',
      run: () => callbacks.loadSolution(generateLargeScaleSolution(1200))
    },
    { id: 'cmd_ver_sln', label: 'Verify Entire Solution Incrementally', extra: 'All modules', run: () => callbacks.verifyEntireSolution() },
    { id: 'cmd_fit', label: 'Fit Active Graph to Screen', extra: 'Canvas', run: () => fitGraphToView(state, callbacks.renderEdges, callbacks) },
    { id: 'cmd_lay_ide', label: 'Dock Layout: IDE Default', extra: 'Layout Preset', run: () => dockManager.applyPreset('ide' as DockPresetKey) },
    { id: 'cmd_lay_graph', label: 'Dock Layout: Graph Focus (Max Canvas)', extra: 'Layout Preset', run: () => dockManager.applyPreset('graph' as DockPresetKey) },
    { id: 'cmd_lay_design', label: 'Dock Layout: Design & Preview', extra: 'Layout Preset', run: () => dockManager.applyPreset('design' as DockPresetKey) },
    { id: 'cmd_lay_arch', label: 'Dock Layout: Architecture & Code', extra: 'Layout Preset', run: () => dockManager.applyPreset('architecture' as DockPresetKey) }
  ];

  function renderResults(): void {
    const q = input.value.trim().toLowerCase();
    const htmlParts: string[] = [];

    // 1. Matching IDE Commands
    const cmdMatches = ideCommands.filter((c) => !q || c.label.toLowerCase().includes(q) || c.extra.toLowerCase().includes(q));
    if (cmdMatches.length) {
      htmlParts.push(`<div class="search-group-hdr">IDE Commands &amp; Layouts</div>`);
      cmdMatches.slice(0, q ? 6 : 4).forEach((c) => {
        htmlParts.push(`<button type="button" class="search-row" data-cmd-id="${c.id}">
          <span class="search-kind cmd">CMD</span>
          <span class="search-name">${escapeHtml(c.label)}</span>
          <span class="search-extra">${escapeHtml(c.extra)}</span>
        </button>`);
      });
    }

    // 2. Matching Solution Modules (fast scan across 1,200+ modules, capped to top 15 results)
    const allMods = getAllModules(state.solution);
    const modMatches = allMods.filter(({ project, module }) => {
      if (!q) return true;
      return (
        module.name.toLowerCase().includes(q) ||
        project.name.toLowerCase().includes(q) ||
        module.folder.toLowerCase().includes(q) ||
        module.kind.toLowerCase().includes(q)
      );
    });
    if (modMatches.length) {
      htmlParts.push(`<div class="search-group-hdr">Solution Modules (${modMatches.length.toLocaleString()} matches)</div>`);
      modMatches.slice(0, 15).forEach(({ project, module }) => {
        htmlParts.push(`<button type="button" class="search-row" data-open-mod="${escapeHtml(module.id)}">
          <span class="search-kind mod">${escapeHtml(module.kind)}</span>
          <span class="search-name">${escapeHtml(module.name)}</span>
          <span class="search-extra">${escapeHtml(project.namespace)}/${escapeHtml(module.folder)} (${module.graph.nodes.length})</span>
        </button>`);
      });
    }

    // 3. Matching Nodes in Active Graph
    const nodeMatches = state.nodes.filter((n) => {
      if (!q) return true;
      const expr = 'expr' in n ? String(n.expr) : '';
      return n.name.toLowerCase().includes(q) || n.kind.toLowerCase().includes(q) || expr.toLowerCase().includes(q);
    });
    if (nodeMatches.length) {
      htmlParts.push(`<div class="search-group-hdr">Active Graph Nodes (${nodeMatches.length})</div>`);
      nodeMatches.slice(0, 15).forEach((n) => {
        const extra = 'expr' in n && n.expr ? n.expr : n.category;
        htmlParts.push(`<button type="button" class="search-row" data-jump-node="${escapeHtml(n.id)}">
          <span class="search-kind">${escapeHtml(n.kind)}</span>
          <span class="search-name">${escapeHtml(n.name)}</span>
          <span class="search-extra">${escapeHtml(extra)}</span>
        </button>`);
      });
    }

    if (!htmlParts.length) {
      results.innerHTML = `<div class="search-empty">No matching commands, modules, or nodes found.</div>`;
      return;
    }

    results.innerHTML = htmlParts.join('');

    results.querySelectorAll<HTMLButtonElement>('[data-cmd-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = ideCommands.find((c) => c.id === btn.dataset.cmdId);
        dialog.close();
        cmd?.run();
      });
    });

    results.querySelectorAll<HTMLButtonElement>('[data-open-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        dialog.close();
        if (btn.dataset.openMod) callbacks.openModuleTab(btn.dataset.openMod);
      });
    });

    results.querySelectorAll<HTMLButtonElement>('[data-jump-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const node = state.nodes.find((n) => n.id === btn.dataset.jumpNode);
        if (node) focusNode(node);
      });
    });
  }

  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = results.querySelector<HTMLButtonElement>('.search-row');
      if (first) first.click();
    }
  });

  return {
    open: () => {
      input.value = '';
      renderResults();
      if (!dialog.open) dialog.showModal();
      requestAnimationFrame(() => input.focus());
    }
  };
}
