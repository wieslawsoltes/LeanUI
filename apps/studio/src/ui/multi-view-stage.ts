import {
  applyActionToState,
  escapeHtml,
  findModuleInSolution,
  getNodeById,
  getSolutionGraphIndex,
  resolveModuleGraph
} from '@leanui/core';
import { recordRuntimeStep, type MultiViewDisplayMode, type StudioCallbacks, type StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import {
  evaluateModuleSummary,
  getConnectedModules,
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi,
  resetAllModuleRuntimeStates,
  resetModuleRuntimeState
} from './module-live-renderer.js';
import { updatePreviewBindings } from './preview.js';

let mvSearchQuery = '';

/**
 * Simultaneous Multi-View & Multi-ViewModel Stage (`#multiViewStage`):
 * Inspect, edit, and run multiple Views and ViewModels side-by-side at the same time
 * with isolated live runtime states, 10k-scale instant searchable quick-pinning,
 * CSS content-visibility containment, and connected view navigation.
 */
export function renderMultiViewStage(state: StudioState, callbacks: StudioCallbacks): void {
  const host = getRequiredEl('multiViewStage');
  const idx = getSolutionGraphIndex(state.solution);
  const allMods = idx.allModules;

  // Filter pinned list to valid existing module IDs; ensure at least 2 modules if available
  state.multiViewModuleIds = state.multiViewModuleIds.filter((id) => idx.moduleById.has(id));
  if (state.multiViewModuleIds.length === 0 && allMods.length > 0) {
    state.multiViewModuleIds = allMods.slice(0, Math.min(4, allMods.length)).map((x) => x.module.id);
  }

  const searchHits = mvSearchQuery.trim()
    ? idx.search(mvSearchQuery, { limit: 18 }).filter((h) => !state.multiViewModuleIds.includes(h.module.id))
    : [];
  const searchDropdownHtml = mvSearchQuery.trim()
    ? `<div class="mv-quick-results scroller" id="mvQuickResults">
        ${
          searchHits.length === 0
            ? `<div class="af-search-empty">No matching unpinned modules across ${allMods.length.toLocaleString()}</div>`
            : searchHits
                .map(
                  (h) => `<button type="button" class="af-search-hit" data-mv-quick-pin="${escapeHtml(h.module.id)}">
                    <span class="dot" style="background:${escapeHtml(h.project.color)}"></span>
                    <span class="af-search-hit-name">${escapeHtml(h.module.name)}</span>
                    <span class="af-search-hit-meta">${escapeHtml(h.project.namespace)}/${escapeHtml(h.topFolder)} · ${h.module.kind}</span>
                  </button>`
                )
                .join('')
        }
      </div>`
    : '';

  host.innerHTML = `
    <div class="mv-toolbar">
      <div class="mv-toolbar-left">
        <strong class="mv-title">Multi-View &amp; ViewModel Board</strong>
        <span class="mv-count-pill">${state.multiViewModuleIds.length} active / ${allMods.length.toLocaleString()}</span>
        <div class="stage-mode-seg compact" role="group" aria-label="Grid Columns">
          <button type="button" class="stage-seg-btn${state.multiViewColumns === 2 ? ' active' : ''}" data-mv-cols="2">2-Up</button>
          <button type="button" class="stage-seg-btn${state.multiViewColumns === 3 ? ' active' : ''}" data-mv-cols="3">3-Up</button>
          <button type="button" class="stage-seg-btn${state.multiViewColumns === 4 ? ' active' : ''}" data-mv-cols="4">4-Up</button>
        </div>
        <div class="stage-mode-seg compact" role="group" aria-label="Tile Content Mode">
          <button type="button" class="stage-seg-btn${state.multiViewDisplay === 'split' ? ' active' : ''}" data-mv-disp="split">UI + VM</button>
          <button type="button" class="stage-seg-btn${state.multiViewDisplay === 'ui' ? ' active' : ''}" data-mv-disp="ui">Live UI</button>
          <button type="button" class="stage-seg-btn${state.multiViewDisplay === 'vm' ? ' active' : ''}" data-mv-disp="vm">VM &amp; Nodes</button>
        </div>
      </div>
      <div class="mv-toolbar-right">
        <div class="mv-quick-search-wrap">
          <input id="mvSearchInput" class="input-ctrl mono" style="width:190px;height:24px;font-size:10.5px" placeholder="+ Pin from ${allMods.length.toLocaleString()} views…" value="${escapeHtml(mvSearchQuery)}" aria-label="Search any module to pin" />
          ${searchDropdownHtml}
        </div>
        <button type="button" class="btn btn-sm" id="mvPinConnectedBtn" title="Pin all Views &amp; ViewModels connected to the active module">⇄ Connected</button>
        <button type="button" class="btn btn-sm" id="mvPinFolderBtn" title="Pin first 6 Views from the active module's folder">📁 Folder</button>
        <button type="button" class="btn btn-sm" id="mvResetAllBtn" title="Reset runtime states for all pinned modules">↺ Reset</button>
      </div>
    </div>
    <div class="mv-grid scroller cols-${state.multiViewColumns}" id="mvGrid"></div>
  `;

  const grid = getRequiredEl('mvGrid');

  state.multiViewModuleIds.forEach((modId) => {
    const found = findModuleInSolution(state.solution, modId);
    if (!found) return;
    const { project, module } = found;
    const isActive = modId === state.activeModuleId;
    const graph = resolveModuleGraph(state.solution, modId, isActive
      ? { title: state.appTitle, nodes: state.nodes, edges: state.edges }
      : module.graph);
    const rtState = getModuleRuntimeState(state, modId, graph);
    const summary = evaluateModuleSummary(graph, rtState);
    const conns = getConnectedModules(state, modId);
    const verRes = state.solutionVerification?.moduleResults.get(modId);
    const errCount = verRes?.errorCount ?? 0;

    const tile = document.createElement('article');
    tile.className = `mv-tile${isActive ? ' active-mod' : ''}`;
    tile.dataset.mvTileId = modId;

    const showUi = state.multiViewDisplay !== 'vm' && module.kind !== 'viewmodel';
    const showVm = state.multiViewDisplay !== 'ui' || module.kind === 'viewmodel';

    const stateChipsHtml = [
      ...summary.states.map(
        (s) =>
          `<button type="button" class="mv-chip state" data-mv-focus-node="${s.id}" title="Open &amp; inspect '${escapeHtml(s.name)}'"><span class="k">${escapeHtml(s.name)}</span>:=<strong>${escapeHtml(s.value)}</strong></button>`
      ),
      ...summary.computeds.map(
        (c) =>
          `<button type="button" class="mv-chip computed" data-mv-focus-node="${c.id}" title="Open &amp; inspect '${escapeHtml(c.name)}'"><span class="k">${escapeHtml(c.name)}</span>⇒<strong>${escapeHtml(c.value)}</strong></button>`
      )
    ].join('');

    const invHtml = summary.invariants
      .map(
        (inv) =>
          `<span class="mv-inv ${inv.holds ? 'ok' : 'err'}" title="${escapeHtml(inv.expr)}">${inv.holds ? '✓' : '✗'} ${escapeHtml(inv.name)}</span>`
      )
      .join('');

    const actionsHtml = summary.actions
      .map(
        (act) =>
          `<button type="button" class="mv-act-btn" data-mv-dispatch="${act.id}" title="Dispatch Action.${escapeHtml(act.name)}: ${escapeHtml(act.expr)}">⚡ ${escapeHtml(act.name)}</button>`
      )
      .join('');

    const routeLinks = [...conns.outgoing, ...conns.incoming];
    const routesHtml = routeLinks.length
      ? routeLinks
          .map((lnk) => {
            const isPinned = state.multiViewModuleIds.includes(lnk.moduleId);
            const arrow = lnk.direction === 'out' ? '→' : '←';
            return `<button type="button" class="mv-route-pill${isPinned ? ' pinned' : ''}" data-mv-jump="${lnk.moduleId}" title="${escapeHtml(lnk.label)} (${escapeHtml(lnk.kind)}) · Click to ${isPinned ? 'highlight tile' : 'pin side-by-side'}">${arrow} ${escapeHtml(lnk.moduleName)}</button>`;
          })
          .join('')
      : `<span class="mv-route-none">No connected views yet</span>`;

    tile.innerHTML = `
      <header class="mv-tile-head">
        <div class="mv-tile-ident">
          <span class="doc-tab-dot" style="background:${escapeHtml(project.color)}"></span>
          <strong class="mv-tile-name">${escapeHtml(module.name)}</strong>
          <span class="mv-kind-tag">${escapeHtml(module.kind)}</span>
          <span class="mv-ver-dot ${errCount === 0 ? 'ok' : 'err'}" title="${errCount === 0 ? 'Verified (0 errors)' : `${errCount} errors`}"></span>
        </div>
        <div class="mv-tile-actions">
          <button type="button" class="mv-mini-btn" data-mv-edit="${modId}" title="Edit full node graph">◈</button>
          <button type="button" class="mv-mini-btn" data-mv-proto="${modId}" title="Run in Interactive Prototype">▶</button>
          <button type="button" class="mv-mini-btn" data-mv-reset="${modId}" title="Reset module state">↺</button>
          ${state.multiViewModuleIds.length > 1 ? `<button type="button" class="mv-mini-btn" data-mv-unpin="${modId}" title="Unpin from board">×</button>` : ''}
        </div>
      </header>
      <div class="mv-tile-body scroller">
        ${showUi ? `<div class="mv-ui-box" data-mv-ui-mount="${modId}"></div>` : ''}
        ${
          showVm
            ? `<div class="mv-vm-box">
                <div class="mv-vm-subhead">
                  <span>ViewModel &amp; Proofs (${graph.nodes.length} nodes)</span>
                  <div class="mv-inv-row">${invHtml || `<span class="mv-route-none">no invariants</span>`}</div>
                </div>
                <div class="mv-chips-row">${stateChipsHtml || `<span class="mv-route-none">No state fields</span>`}</div>
                ${actionsHtml ? `<div class="mv-actions-row">${actionsHtml}</div>` : ''}
              </div>`
            : ''
        }
      </div>
      <footer class="mv-tile-foot">
        <span class="mv-foot-lbl">Links:</span>
        <div class="mv-routes-wrap">${routesHtml}</div>
      </footer>
    `;

    // Mount live interactive UI for this tile
    const uiMount = tile.querySelector<HTMLElement>(`[data-mv-ui-mount="${modId}"]`);
    if (uiMount) {
      renderLiveModuleUi({
        mountEl: uiMount,
        graph,
        rtState,
        locale: state.previewLocale,
        onNavigateModule: (targetId) => {
          if (!state.multiViewModuleIds.includes(targetId)) {
            callbacks.pinModuleToMultiView(targetId, true);
          }
          showToast(`→ Navigated to connected module`);
        },
        onStateMutated: (nextState, actionName, actionNodeId) => {
          if (modId === state.activeModuleId) {
            const before = { ...state.runtimeState };
            state.runtimeState = nextState;
            recordRuntimeStep(state, `dispatch Action.${actionName}`, before, { sourceNodeId: actionNodeId });
            updatePreviewBindings(state, callbacks);
            callbacks.renderDebugger();
          } else {
            state.moduleRuntimeStates.set(modId, nextState);
          }
          const synced = propagateWorkflowEffects(state, modId, nextState, actionName);
          if (synced.length) {
            updatePreviewBindings(state, callbacks);
            showToast(`⇄ ${synced.join(' · ')}`);
          }
          renderMultiViewStage(state, callbacks);
        }
      });
    }

    // Wire ViewModel Action trigger buttons
    tile.querySelectorAll<HTMLButtonElement>('[data-mv-dispatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const actNode = getNodeById(graph.nodes, btn.dataset.mvDispatch!);
        if (!actNode || actNode.kind !== 'action') return;
        const nextState = applyActionToState(graph, actNode, rtState);
        if (modId === state.activeModuleId) {
          const before = { ...state.runtimeState };
          state.runtimeState = nextState;
          recordRuntimeStep(state, `dispatch Action.${actNode.name}`, before, { sourceNodeId: actNode.id });
          updatePreviewBindings(state, callbacks);
          callbacks.renderDebugger();
        } else {
          state.moduleRuntimeStates.set(modId, nextState);
        }
        const synced = propagateWorkflowEffects(state, modId, nextState, actNode.name);
        if (synced.length) {
          updatePreviewBindings(state, callbacks);
          showToast(`⇄ ${synced.join(' · ')}`);
        }
        renderMultiViewStage(state, callbacks);
      });
    });

    // Click any state/computed chip -> switch active module & inspect node!
    tile.querySelectorAll<HTMLButtonElement>('[data-mv-focus-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nodeId = btn.dataset.mvFocusNode!;
        if (modId !== state.activeModuleId) {
          callbacks.openModuleTab(modId);
        }
        callbacks.setCenterStageMode('graph');
        callbacks.focusNodeEverywhere(nodeId, { pan: true, focusInspector: true, flashPreview: true });
      });
    });

    tile.querySelector<HTMLButtonElement>('[data-mv-edit]')?.addEventListener('click', () => {
      callbacks.openModuleTab(modId);
      callbacks.setCenterStageMode('graph');
    });

    tile.querySelector<HTMLButtonElement>('[data-mv-proto]')?.addEventListener('click', () => {
      callbacks.setCenterStageMode('prototype', { moduleId: modId });
    });

    tile.querySelector<HTMLButtonElement>('[data-mv-reset]')?.addEventListener('click', () => {
      resetModuleRuntimeState(state, modId, graph);
      if (modId === state.activeModuleId) {
        callbacks.syncRuntimeStateSchema(true);
        updatePreviewBindings(state, callbacks);
      }
      renderMultiViewStage(state, callbacks);
      showToast(`Reset runtime state for ${module.name}`);
    });

    tile.querySelector<HTMLButtonElement>('[data-mv-unpin]')?.addEventListener('click', () => {
      callbacks.unpinModuleFromMultiView(modId);
    });

    tile.querySelectorAll<HTMLButtonElement>('[data-mv-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.mvJump!;
        if (!state.multiViewModuleIds.includes(targetId)) {
          callbacks.pinModuleToMultiView(targetId, true);
          showToast(`Pinned connected module side-by-side`);
        } else {
          const targetTile = grid.querySelector<HTMLElement>(`[data-mv-tile-id="${targetId}"]`);
          targetTile?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          targetTile?.classList.add('mv-tile-flash');
          window.setTimeout(() => targetTile?.classList.remove('mv-tile-flash'), 900);
        }
      });
    });

    grid.appendChild(tile);
  });

  // Toolbar actions
  host.querySelectorAll<HTMLButtonElement>('[data-mv-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.multiViewColumns = Number(btn.dataset.mvCols) as 2 | 3 | 4;
      renderMultiViewStage(state, callbacks);
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-mv-disp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.multiViewDisplay = btn.dataset.mvDisp as MultiViewDisplayMode;
      renderMultiViewStage(state, callbacks);
    });
  });

  const mvSearchInp = host.querySelector<HTMLInputElement>('#mvSearchInput');
  mvSearchInp?.addEventListener('input', () => {
    mvSearchQuery = mvSearchInp.value;
    renderMultiViewStage(state, callbacks);
    const nextInp = document.getElementById('mvSearchInput') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(mvSearchQuery.length, mvSearchQuery.length);
    }
  });
  mvSearchInp?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && mvSearchQuery.trim()) {
      const hit = idx.search(mvSearchQuery, { limit: 1 })[0];
      if (hit) {
        mvSearchQuery = '';
        callbacks.pinModuleToMultiView(hit.module.id, true);
      }
    } else if (e.key === 'Escape') {
      mvSearchQuery = '';
      renderMultiViewStage(state, callbacks);
    }
  });
  host.querySelectorAll<HTMLButtonElement>('[data-mv-quick-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mvSearchQuery = '';
      callbacks.pinModuleToMultiView(btn.dataset.mvQuickPin!, true);
    });
  });

  host.querySelector('#mvPinFolderBtn')?.addEventListener('click', () => {
    const baseId = state.activeModuleId || state.multiViewModuleIds[0];
    const base = baseId ? idx.moduleById.get(baseId) : null;
    if (!base) return;
    const sameFolder = base.project.modules
      .filter((m) => m.folder === base.module.folder)
      .slice(0, 6)
      .map((m) => m.id);
    state.multiViewModuleIds = sameFolder;
    renderMultiViewStage(state, callbacks);
    showToast(`Pinned ${sameFolder.length} views from ${base.project.name}/${base.module.folder}`);
  });

  host.querySelector('#mvPinConnectedBtn')?.addEventListener('click', () => {
    const baseId = state.activeModuleId || state.multiViewModuleIds[0];
    if (!baseId) return;
    const conns = getConnectedModules(state, baseId);
    const nextIds = new Set<string>([baseId]);
    conns.outgoing.forEach((c) => nextIds.add(c.moduleId));
    conns.incoming.forEach((c) => nextIds.add(c.moduleId));
    state.multiViewModuleIds = [...nextIds].slice(0, 6);
    renderMultiViewStage(state, callbacks);
    showToast(`Pinned ${state.multiViewModuleIds.length} connected Views & ViewModels`);
  });

  host.querySelector('#mvResetAllBtn')?.addEventListener('click', () => {
    resetAllModuleRuntimeStates(state);
    callbacks.syncRuntimeStateSchema(true);
    updatePreviewBindings(state, callbacks);
    renderMultiViewStage(state, callbacks);
    showToast('Reset runtime states across all views');
  });
}
