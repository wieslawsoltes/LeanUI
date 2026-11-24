import { COMPONENT_TEMPLATES, escapeHtml, instantiateTemplate, type GraphNode } from '@leanui/core';
import { syncActiveSubProgramBack, type StudioCallbacks, type StudioState } from '../state.js';
import { applyCanvasTransform } from './canvas.js';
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

export function initSearchDialog(state: StudioState, callbacks: StudioCallbacks): { open: () => void } {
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
    applyCanvasTransform(state);
    callbacks.selectNode(node.id);
    dialog.close();
  }

  function renderResults(): void {
    const q = input.value.trim().toLowerCase();
    const matches = state.nodes.filter((n) => {
      if (!q) return true;
      const expr = 'expr' in n ? String(n.expr) : '';
      return n.name.toLowerCase().includes(q) || n.kind.toLowerCase().includes(q) || expr.toLowerCase().includes(q);
    });

    if (!matches.length) {
      results.innerHTML = `<div class="search-empty">No matching nodes found in current graph.</div>`;
      return;
    }

    results.innerHTML = matches
      .slice(0, 30)
      .map((n) => {
        const extra = 'expr' in n && n.expr ? n.expr : n.category;
        return `<button type="button" class="search-row" data-jump-node="${escapeHtml(n.id)}">
          <span class="search-kind">${escapeHtml(n.kind)}</span>
          <span class="search-name">${escapeHtml(n.name)}</span>
          <span class="search-extra">${escapeHtml(extra)}</span>
        </button>`;
      })
      .join('');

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
      const first = results.querySelector<HTMLButtonElement>('[data-jump-node]');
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
