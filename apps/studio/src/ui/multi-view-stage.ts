import {
  addWorkflowLink,
  applyActionToState,
  escapeHtml,
  findModuleInSolution,
  getNodeById,
  getSolutionGraphIndex,
  resolveModuleGraph,
  type WorkflowLinkKind
} from '@leanui/core';
import { recordRuntimeStep, type MultiViewDisplayMode, type StudioCallbacks, type StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import { saveSolutionToBrowser } from './solution-store.js';
import { announceDndStatus } from './studio-dnd-types.js';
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
          `<button type="button" class="mv-chip state dnd-draggable-chip" data-mv-focus-node="${s.id}" data-dnd-state-node="${s.id}" data-dnd-state-mod="${escapeHtml(modId)}" data-dnd-state-name="${escapeHtml(s.name)}" data-dnd-state-val="${escapeHtml(String(rtState[s.name] ?? s.value))}" data-dnd-state-kind="state" title="Click to inspect · Drag to bind in Preview, Scratchpad, Inspector, or another Tile"><span class="k">${escapeHtml(s.name)}</span>:=<strong>${escapeHtml(s.value)}</strong></button>`
      ),
      ...summary.computeds.map(
        (c) =>
          `<button type="button" class="mv-chip computed dnd-draggable-chip" data-mv-focus-node="${c.id}" data-dnd-state-node="${c.id}" data-dnd-state-mod="${escapeHtml(modId)}" data-dnd-state-name="${escapeHtml(c.name)}" data-dnd-state-val="${escapeHtml(c.value)}" data-dnd-state-kind="computed" title="Click to inspect · Drag to bind in Preview, Scratchpad, or Inspector"><span class="k">${escapeHtml(c.name)}</span>⇒<strong>${escapeHtml(c.value)}</strong></button>`
      )
    ].join('');

    const invHtml = summary.invariants
      .map(
        (inv) =>
          `<span class="mv-inv ${inv.holds ? 'ok' : 'err'} dnd-draggable-chip" data-dnd-inv-name="${escapeHtml(inv.name)}" data-dnd-inv-expr="${escapeHtml(inv.expr)}" data-dnd-inv-mod="${escapeHtml(modId)}" title="${escapeHtml(inv.expr)} · Drag onto Scratchpad to add a live assertion">${inv.holds ? '✓' : '✗'} ${escapeHtml(inv.name)}</span>`
      )
      .join('');

    const actionsHtml = summary.actions
      .map(
        (act) =>
          `<button type="button" class="mv-act-btn dnd-draggable-chip" data-mv-dispatch="${act.id}" data-dnd-action-node="${act.id}" data-dnd-action-mod="${escapeHtml(modId)}" data-dnd-action-name="${escapeHtml(act.name)}" title="Click to dispatch · Drag onto a Button in Live Preview or 3D Orbit">${'⚡ ' + escapeHtml(act.name)}</button>`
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
      <header class="mv-tile-head" data-mv-drag-tile="${escapeHtml(modId)}" data-mv-drag-name="${escapeHtml(module.name)}" data-mv-drag-color="${escapeHtml(project.color)}" title="Drag header to reorder tiles, drop onto Links footer to wire views, or Alt+Arrow keys">
        <div class="mv-tile-ident">
          <button type="button" class="dnd-handle" data-mv-tile-handle="${escapeHtml(modId)}" aria-label="Reorder ${escapeHtml(module.name)} tile. Use Alt+Arrow keys to move." title="Drag to reorder · Alt+Arrow keys">⠿</button>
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

  // Keyboard Alt+ArrowLeft / Alt+ArrowRight reordering on tile handles
  host.querySelectorAll<HTMLButtonElement>('[data-mv-tile-handle]').forEach((btn) => {
    btn.addEventListener('keydown', (e) => {
      if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      const modId = btn.dataset.mvTileHandle!;
      const curIdx = state.multiViewModuleIds.indexOf(modId);
      if (curIdx < 0) return;
      const delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      const nextIdx = Math.max(0, Math.min(state.multiViewModuleIds.length - 1, curIdx + delta));
      if (nextIdx === curIdx) return;
      const [moved] = state.multiViewModuleIds.splice(curIdx, 1);
      state.multiViewModuleIds.splice(nextIdx, 0, moved);
      renderMultiViewStage(state, callbacks);
      const name = findModuleInSolution(state.solution, modId)?.module.name || modId;
      announceDndStatus(`Moved ${name} tile to slot ${nextIdx + 1} of ${state.multiViewModuleIds.length}`, 100);
      requestAnimationFrame(() => {
        host.querySelector<HTMLButtonElement>(`[data-mv-tile-handle="${modId}"]`)?.focus({ preventScroll: true });
      });
    });
  });
}

export function dropModuleOntoMultiView(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleId: string,
  insertIndex?: number
): void {
  const existing = state.multiViewModuleIds.indexOf(moduleId);
  if (existing >= 0) {
    state.multiViewModuleIds.splice(existing, 1);
  }
  const idx =
    typeof insertIndex === 'number'
      ? Math.max(0, Math.min(state.multiViewModuleIds.length, insertIndex))
      : state.multiViewModuleIds.length;
  state.multiViewModuleIds.splice(idx, 0, moduleId);
  renderMultiViewStage(state, callbacks);
  const name = findModuleInSolution(state.solution, moduleId)?.module.name || moduleId;
  showToast(`Pinned '${name}' at Multi-View slot #${idx + 1}`);
  announceDndStatus(`Pinned ${name} at Multi-View slot ${idx + 1}`);
}

export function dropModulesBatchOntoMultiView(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleIds: string[],
  label: string
): void {
  let added = 0;
  for (const id of moduleIds.slice(0, 6)) {
    if (!state.multiViewModuleIds.includes(id)) {
      state.multiViewModuleIds.push(id);
      added++;
    }
  }
  renderMultiViewStage(state, callbacks);
  showToast(`Pinned ${added} view(s) from '${label}' to Multi-View Board`);
}

export function reorderMultiViewTile(
  state: StudioState,
  callbacks: StudioCallbacks,
  fromModuleId: string,
  toModuleId: string,
  placeAfter: boolean
): void {
  if (fromModuleId === toModuleId) return;
  const fromIdx = state.multiViewModuleIds.indexOf(fromModuleId);
  const toIdx = state.multiViewModuleIds.indexOf(toModuleId);
  if (fromIdx < 0 || toIdx < 0) return;
  state.multiViewModuleIds.splice(fromIdx, 1);
  const adjustedTo = state.multiViewModuleIds.indexOf(toModuleId);
  const insertAt = placeAfter ? adjustedTo + 1 : adjustedTo;
  state.multiViewModuleIds.splice(insertAt, 0, fromModuleId);
  renderMultiViewStage(state, callbacks);
  const name = findModuleInSolution(state.solution, fromModuleId)?.module.name || fromModuleId;
  showToast(`Moved '${name}' to slot #${insertAt + 1}`);
  announceDndStatus(`Moved ${name} tile to position ${insertAt + 1}`);
}

export function wireMultiViewModules(
  state: StudioState,
  callbacks: StudioCallbacks,
  fromModuleId: string,
  toModuleId: string,
  kind: WorkflowLinkKind = 'navigate',
  fieldName?: string
): void {
  if (fromModuleId === toModuleId) return;
  const fromMod = findModuleInSolution(state.solution, fromModuleId)?.module;
  const toMod = findModuleInSolution(state.solution, toModuleId)?.module;
  if (!fromMod || !toMod) return;
  addWorkflowLink(state.solution, {
    fromModuleId,
    fromPort: fieldName || 'output',
    toModuleId,
    toPort: fieldName || 'input',
    kind,
    label: fieldName ? `Sync ${fieldName}` : `${fromMod.name} → ${toMod.name}`,
    ...(kind === 'navigate' ? { transition: 'slide' } : {})
  });
  saveSolutionToBrowser(state.solution);
  callbacks.verifyEntireSolution();
  renderMultiViewStage(state, callbacks);
  showToast(`Wired ${fromMod.name} → ${toMod.name} (${kind})`);
}
