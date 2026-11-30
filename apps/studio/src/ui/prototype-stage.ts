import {
  addWorkflowLink,
  applyActionToState,
  escapeHtml,
  findModuleInSolution,
  getNodeById,
  getSolutionGraphIndex,
  resolveModuleGraph,
  sanitizeIdent,
  type RouteTransitionKind,
  type WorkflowLinkKind
} from '@leanui/core';
import { generatePrototypeHtml } from '@leanui/codegen';
import {
  recordRuntimeStep,
  type PrototypeViewportMode,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import {
  evaluateModuleSummary,
  getConnectedModules,
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi,
  resetAllModuleRuntimeStates
} from './module-live-renderer.js';
import { updatePreviewBindings } from './preview.js';

/**
 * Interactive Connected Prototype & Screen Flow Runner (`#prototypeStage`):
 * Test multi-screen user journeys, navigate along connected WorkflowLinks,
 * inspect bound shared ViewModels live, switch Desktop/Tablet/Mobile viewports,
 * and wire new view-to-view transitions right inside the prototype stage.
 */
let protoRailQuery = '';

export function renderPrototypeStage(state: StudioState, callbacks: StudioCallbacks): void {
  const host = getRequiredEl('prototypeStage');
  const idx = getSolutionGraphIndex(state.solution);
  const allMods = idx.allModules;
  if (!allMods.length) {
    host.innerHTML = `<div class="trace-empty" style="margin:24px">No modules in Solution.</div>`;
    return;
  }

  let found = findModuleInSolution(state.solution, state.prototypeModuleId);
  if (!found) {
    found = allMods[0];
    state.prototypeModuleId = found.module.id;
    state.prototypeHistory = [found.module.id];
    state.prototypeHistoryIndex = 0;
  }

  const { project, module } = found;
  const modId = module.id;
  const isActive = modId === state.activeModuleId;
  const graph = resolveModuleGraph(state.solution, modId, isActive
    ? { title: state.appTitle, nodes: state.nodes, edges: state.edges }
    : module.graph);
  const rtState = getModuleRuntimeState(state, modId, graph);
  const summary = evaluateModuleSummary(graph, rtState);
  const conns = getConnectedModules(state, modId);

  const canBack = state.prototypeHistoryIndex > 0;
  const canFwd = state.prototypeHistoryIndex < state.prototypeHistory.length - 1;

  // Breadcrumb trail (last 5 visited screens)
  const trailStart = Math.max(0, state.prototypeHistoryIndex - 4);
  const crumbsHtml = state.prototypeHistory
    .slice(trailStart, state.prototypeHistoryIndex + 1)
    .map((id, offset) => {
      const idx = trailStart + offset;
      const m = findModuleInSolution(state.solution, id)?.module;
      const isLast = idx === state.prototypeHistoryIndex;
      return `${offset > 0 ? `<span class="proto-crumb-sep">›</span>` : ''}<button type="button" class="proto-crumb${isLast ? ' current' : ''}" data-proto-hist-idx="${idx}">${escapeHtml(m?.name || id)}</button>`;
    })
    .join('');

  // Left Flow Rail: 10k-scale instant searchable Views + Connected Views prioritized!
  const railEntries = protoRailQuery.trim()
    ? idx.search(protoRailQuery, { limit: 40 })
    : [
        ...conns.outgoing.map((o) => idx.moduleById.get(o.moduleId)).filter((x): x is NonNullable<typeof x> => Boolean(x)),
        ...conns.incoming.map((i) => idx.moduleById.get(i.moduleId)).filter((x): x is NonNullable<typeof x> => Boolean(x)),
        ...allMods.slice(0, 40)
      ].filter((e, i, arr) => arr.findIndex((x) => x.module.id === e.module.id) === i).slice(0, 40);

  const flowScreensHtml = railEntries
    .map(({ project: p, module: m }) => {
      const isCur = m.id === modId;
      const outLen = (idx.outLinks.get(m.id) ?? []).length;
      const isConnected = conns.outgoing.some((o) => o.moduleId === m.id) || conns.incoming.some((i) => i.moduleId === m.id);
      return `<div class="proto-rail-item${isCur ? ' active' : ''}${isConnected ? ' connected' : ''}" data-proto-go="${m.id}" data-dnd-mod="${escapeHtml(m.id)}" data-dnd-mod-name="${escapeHtml(m.name)}" data-dnd-mod-kind="${escapeHtml(m.kind)}" data-dnd-mod-proj="${escapeHtml(p.id)}" data-dnd-mod-color="${escapeHtml(p.color)}" data-dnd-mod-folder="${escapeHtml(m.folder)}" title="Click to navigate · Drag onto Device Frame, Transitions card, Scratchpad, or Multi-View">
        <span class="doc-tab-dot" style="background:${escapeHtml(p.color)}"></span>
        <span class="proto-rail-name" title="${escapeHtml(p.namespace)}/${escapeHtml(m.folder)}/${escapeHtml(m.name)}">${escapeHtml(m.name)}</span>
        <span class="proto-rail-meta">${outLen ? `${outLen}→` : m.kind === 'viewmodel' ? 'VM' : ''}</span>
        <button type="button" class="mv-mini-btn" data-proto-pin="${m.id}" title="Pin in Multi-View">⊞</button>
      </div>`;
    })
    .join('');

  // Shared ViewModels connected to this screen (or any ViewModel in the solution)
  const sharedVms = conns.sharedViewModels.length
    ? conns.sharedViewModels
    : allMods
        .filter((x) => x.module.kind === 'viewmodel')
        .slice(0, 2)
        .map((x) => ({ project: x.project, module: x.module, reason: 'Solution Shared Store' }));

  const sharedVmsHtml = sharedVms
    .map(({ module: vm, reason }) => {
      const vmGraph = resolveModuleGraph(state.solution, vm.id, vm.graph);
      const vmRt = getModuleRuntimeState(state, vm.id, vmGraph);
      const vmSum = evaluateModuleSummary(vmGraph, vmRt);
      return `<div class="proto-vm-card">
        <div class="proto-vm-head">
          <strong>λ ${escapeHtml(vm.name)}</strong>
          <span class="proto-vm-reason">${escapeHtml(reason)}</span>
        </div>
        <div class="mv-chips-row">
          ${vmSum.states.map((s) => `<span class="mv-chip state dnd-draggable-chip" data-dnd-state-node="${escapeHtml(s.id)}" data-dnd-state-mod="${escapeHtml(vm.id)}" data-dnd-state-name="${escapeHtml(s.name)}" data-dnd-state-val="${escapeHtml(String(vmRt[s.name] ?? s.value))}" data-dnd-state-kind="state" title="Drag '${escapeHtml(s.name)}' to Scratchpad, Live Preview, or Inspector"><span class="k">${escapeHtml(s.name)}</span>:=<strong>${escapeHtml(s.value)}</strong></span>`).join('')}
          ${vmSum.computeds.map((c) => `<span class="mv-chip computed dnd-draggable-chip" data-dnd-state-node="${escapeHtml(c.id)}" data-dnd-state-mod="${escapeHtml(vm.id)}" data-dnd-state-name="${escapeHtml(c.name)}" data-dnd-state-val="${escapeHtml(c.value)}" data-dnd-state-kind="computed" title="Drag '${escapeHtml(c.name)}' to Scratchpad, Live Preview, or Inspector"><span class="k">${escapeHtml(c.name)}</span>⇒<strong>${escapeHtml(c.value)}</strong></span>`).join('')}
        </div>
        ${
          vmSum.actions.length
            ? `<div class="mv-actions-row">${vmSum.actions
                .map(
                  (a) =>
                    `<button type="button" class="mv-act-btn" data-proto-vm-mod="${vm.id}" data-proto-vm-act="${a.id}">⚡ ${escapeHtml(a.name)}</button>`
                )
                .join('')}</div>`
            : ''
        }
      </div>`;
    })
    .join('');

  // Outgoing & Incoming Navigation Transition Buttons
  const outRoutesHtml = conns.outgoing.length
    ? conns.outgoing
        .map(
          (lnk) => `<button type="button" class="proto-route-btn kind-${lnk.kind}" data-proto-go="${lnk.moduleId}" title="${escapeHtml(lnk.kind)}: ${escapeHtml(lnk.fromPort)} → ${escapeHtml(lnk.toPort)}">
            <span class="proto-route-tag">${escapeHtml(lnk.kind)}</span>
            <span class="proto-route-lbl">${escapeHtml(lnk.label)}</span>
            <span class="proto-route-dest">→ ${escapeHtml(lnk.moduleName)}</span>
          </button>`
        )
        .join('')
    : `<span class="mv-route-none">No outgoing view routes yet — connect one below.</span>`;

  const inRoutesHtml = conns.incoming.length
    ? conns.incoming
        .map(
          (lnk) =>
            `<button type="button" class="proto-in-chip" data-proto-go="${lnk.moduleId}" title="Navigate back to ${escapeHtml(lnk.moduleName)}">← ${escapeHtml(lnk.moduleName)}</button>`
        )
        .join('')
    : '';

  const targetModOpts = allMods
    .filter((x) => x.module.id !== modId)
    .slice(0, 60)
    .map(({ module: m }) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${m.kind})</option>`)
    .join('');

  host.innerHTML = `
    <div class="proto-toolbar">
      <div class="proto-toolbar-left">
        <div class="btn-seg">
          <button type="button" class="btn btn-sm" id="protoBackBtn" ${canBack ? '' : 'disabled'} title="Previous view">←</button>
          <button type="button" class="btn btn-sm" id="protoFwdBtn" ${canFwd ? '' : 'disabled'} title="Next view">→</button>
        </div>
        <div class="proto-crumbs">${crumbsHtml}</div>
      </div>
      <div class="proto-toolbar-right">
        <div class="stage-mode-seg compact" role="group" aria-label="Device Viewport">
          <button type="button" class="stage-seg-btn${state.prototypeViewport === 'desktop' ? ' active' : ''}" data-proto-vp="desktop">Desktop</button>
          <button type="button" class="stage-seg-btn${state.prototypeViewport === 'tablet' ? ' active' : ''}" data-proto-vp="tablet">Tablet</button>
          <button type="button" class="stage-seg-btn${state.prototypeViewport === 'mobile' ? ' active' : ''}" data-proto-vp="mobile">Mobile</button>
        </div>
        <label class="dbg-check-inline" title="Automatically follow wired 'navigate' transitions when clicking matching action buttons">
          <input type="checkbox" id="protoAutoFollowChk" ${state.prototypeAutoFollow ? 'checked' : ''} />
          <span>Auto-Follow</span>
        </label>
        <button type="button" class="btn btn-sm" id="protoToggleRailBtn">${state.prototypeShowFlowRail ? '◧ Hide Map' : '◧ Flow Map'}</button>
        <button type="button" class="btn btn-sm" id="protoExportHtmlBtn" title="Export self-contained interactive multi-screen HTML prototype">⬇ Export Proto</button>
        <button type="button" class="btn btn-sm" id="protoEditGraphBtn" title="Edit this view's node graph">◈ Edit</button>
        <button type="button" class="btn btn-sm" id="protoResetBtn" title="Reset prototype runtime states">↺</button>
      </div>
    </div>

    <div class="proto-body">
      ${
        state.prototypeShowFlowRail
          ? `<aside class="proto-rail scroller">
              <div class="proto-rail-sec">
                <div class="proto-rail-hdr">Views (${allMods.length.toLocaleString()})</div>
                <input id="protoRailSearch" class="input-ctrl mono" style="width:100%;height:24px;font-size:10.5px;margin-bottom:6px" placeholder="Search ${allMods.length.toLocaleString()} views…" value="${escapeHtml(protoRailQuery)}" />
                <div class="proto-rail-list">${flowScreensHtml || '<div class="af-search-empty">No matching views</div>'}</div>
              </div>
              ${
                sharedVmsHtml
                  ? `<div class="proto-rail-sec">
                      <div class="proto-rail-hdr">Live Shared ViewModels</div>
                      <div class="proto-vm-list">${sharedVmsHtml}</div>
                    </div>`
                  : ''
              }
            </aside>`
          : ''
      }

      <div class="proto-viewport-wrap scroller">
        <div class="proto-device-frame vp-${state.prototypeViewport}">
          <div class="proto-device-bar">
            <div class="browser-dots" aria-hidden="true">
              <span style="background:#ef4444"></span>
              <span style="background:#f59e0b"></span>
              <span style="background:#10b981"></span>
            </div>
            <div class="preview-url">prototype://${escapeHtml(project.namespace)}/${escapeHtml(module.name)}</div>
            <div class="proto-device-badges">
              <span class="mv-kind-tag">${escapeHtml(module.kind)}</span>
              <span class="mv-inv ${summary.allHold ? 'ok' : 'err'}">${summary.allHold ? '✓ Invariants' : '✗ Violated'}</span>
            </div>
          </div>
          <div class="preview-mount proto-mount" id="protoLiveMount"></div>
        </div>

        <div class="proto-nav-card">
          <div class="proto-nav-head">
            <span>Connected View Transitions (${conns.outgoing.length} out · ${conns.incoming.length} in)</span>
            ${inRoutesHtml ? `<div class="proto-in-row">${inRoutesHtml}</div>` : ''}
          </div>
          <div class="proto-routes-grid">${outRoutesHtml}</div>
          ${
            targetModOpts
              ? `<form class="proto-connect-form" id="protoConnectForm">
                  <span class="proto-connect-lbl">+ Connect:</span>
                  <select id="protoTargetSel" class="console-select" aria-label="Target View">${targetModOpts}</select>
                  <select id="protoKindSel" class="console-select" aria-label="Connection Kind">
                    <option value="navigate">navigate</option>
                    <option value="event">event</option>
                    <option value="state_sync">state_sync</option>
                  </select>
                  <input id="protoLabelInp" class="input-ctrl" placeholder="Route label (e.g. Go to Checkout)" />
                  <button type="submit" class="btn btn-sm">Link View</button>
                </form>`
              : ''
          }
        </div>

        <div class="proto-state-bar">
          <span class="proto-state-lbl">Live ViewModel:</span>
          <div class="mv-chips-row">
            ${summary.states.map((s) => `<span class="mv-chip state"><span class="k">${escapeHtml(s.name)}</span>:=<strong>${escapeHtml(s.value)}</strong></span>`).join('')}
            ${summary.computeds.map((c) => `<span class="mv-chip computed"><span class="k">${escapeHtml(c.name)}</span>⇒<strong>${escapeHtml(c.value)}</strong></span>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  // Mount live interactive UI inside prototype device frame
  const mountEl = getRequiredEl('protoLiveMount');
  const animateTransition = (transition?: RouteTransitionKind) => {
    const frame = host.querySelector<HTMLElement>('.proto-device-frame');
    if (!frame || !transition || transition === 'none') return;
    frame.style.transition = 'opacity 180ms ease, transform 200ms ease';
    frame.style.opacity = '0.2';
    frame.style.transform = transition === 'slide' ? 'translateX(18px)' : transition === 'modal' ? 'scale(0.96)' : 'none';
    requestAnimationFrame(() => {
      frame.style.opacity = '1';
      frame.style.transform = 'none';
    });
  };
  renderLiveModuleUi({
    mountEl,
    graph,
    rtState,
    locale: state.previewLocale,
    onNavigateModule: (targetId, transition) => {
      const targetMod = findModuleInSolution(state.solution, targetId)?.module;
      callbacks.navigatePrototypeTo(targetId, { pushHistory: true });
      animateTransition(transition || 'fade');
      if (targetMod) showToast(`→ Navigated to ${targetMod.name}`);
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

      // Live Cross-Module state_sync & event WorkflowLink propagation
      const synced = propagateWorkflowEffects(state, modId, nextState, actionName);
      if (synced.length) {
        updatePreviewBindings(state, callbacks);
        showToast(`⇄ Synced: ${synced.join(' · ')}`);
      }

      // Check if Auto-Follow is enabled and an outgoing `navigate` link matches this action!
      if (state.prototypeAutoFollow) {
        const navLink = conns.outgoing.find(
          (l) =>
            l.kind === 'navigate' &&
            (l.fromPort.toLowerCase() === actionName.toLowerCase() || l.fromPort === 'output')
        );
        if (navLink) {
          showToast(`→ Auto-navigated to ${navLink.moduleName} (${navLink.label})`);
          callbacks.navigatePrototypeTo(navLink.moduleId, { pushHistory: true });
          animateTransition('slide');
          return;
        }
      }
      renderPrototypeStage(state, callbacks);
    }
  });

  // Wire prototype toolbar & navigation controls
  const railSearch = host.querySelector<HTMLInputElement>('#protoRailSearch');
  railSearch?.addEventListener('input', () => {
    protoRailQuery = railSearch.value;
    renderPrototypeStage(state, callbacks);
    const nextInp = document.getElementById('protoRailSearch') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(protoRailQuery.length, protoRailQuery.length);
    }
  });

  host.querySelector('#protoBackBtn')?.addEventListener('click', () => {
    if (state.prototypeHistoryIndex > 0) {
      state.prototypeHistoryIndex--;
      state.prototypeModuleId = state.prototypeHistory[state.prototypeHistoryIndex];
      renderPrototypeStage(state, callbacks);
    }
  });

  host.querySelector('#protoFwdBtn')?.addEventListener('click', () => {
    if (state.prototypeHistoryIndex < state.prototypeHistory.length - 1) {
      state.prototypeHistoryIndex++;
      state.prototypeModuleId = state.prototypeHistory[state.prototypeHistoryIndex];
      renderPrototypeStage(state, callbacks);
    }
  });

  host.querySelectorAll<HTMLButtonElement>('[data-proto-hist-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.protoHistIdx);
      state.prototypeHistoryIndex = idx;
      state.prototypeModuleId = state.prototypeHistory[idx];
      renderPrototypeStage(state, callbacks);
    });
  });

  host.querySelectorAll<HTMLElement>('[data-proto-go]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-proto-pin]')) return;
      const targetId = el.dataset.protoGo!;
      callbacks.navigatePrototypeTo(targetId, { pushHistory: true });
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-proto-pin]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.pinModuleToMultiView(btn.dataset.protoPin!, true);
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-proto-vp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.prototypeViewport = btn.dataset.protoVp as PrototypeViewportMode;
      renderPrototypeStage(state, callbacks);
    });
  });

  host.querySelector<HTMLInputElement>('#protoAutoFollowChk')?.addEventListener('change', (e) => {
    state.prototypeAutoFollow = (e.target as HTMLInputElement).checked;
  });

  host.querySelector('#protoToggleRailBtn')?.addEventListener('click', () => {
    state.prototypeShowFlowRail = !state.prototypeShowFlowRail;
    renderPrototypeStage(state, callbacks);
  });

  host.querySelector('#protoExportHtmlBtn')?.addEventListener('click', () => {
    const html = generatePrototypeHtml(state.solution, modId);
    const name = sanitizeIdent(state.solution.name || 'LeanUIPrototype', 'LeanUIPrototype');
    downloadFile(`${name}-prototype.html`, html, 'text/html;charset=utf-8');
    showToast(`Exported connected prototype (${allMods.length} screens) as ${name}-prototype.html`);
  });

  host.querySelector('#protoEditGraphBtn')?.addEventListener('click', () => {
    callbacks.openModuleTab(modId);
    callbacks.setCenterStageMode('graph');
  });

  host.querySelector('#protoResetBtn')?.addEventListener('click', () => {
    resetAllModuleRuntimeStates(state);
    callbacks.syncRuntimeStateSchema(true);
    updatePreviewBindings(state, callbacks);
    renderPrototypeStage(state, callbacks);
    showToast('Reset all prototype screen & ViewModel states');
  });

  // Shared ViewModel Action dispatch buttons in left rail
  host.querySelectorAll<HTMLButtonElement>('[data-proto-vm-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const vmModId = btn.dataset.protoVmMod!;
      const actId = btn.dataset.protoVmAct!;
      const vmFound = findModuleInSolution(state.solution, vmModId);
      if (!vmFound) return;
      const actNode = getNodeById(vmFound.module.graph.nodes, actId);
      if (!actNode || actNode.kind !== 'action') return;
      const vmRt = getModuleRuntimeState(state, vmModId, vmFound.module.graph);
      const next = applyActionToState(vmFound.module.graph, actNode, vmRt);
      state.moduleRuntimeStates.set(vmModId, next);
      if (vmModId === state.activeModuleId) state.runtimeState = next;
      const synced = propagateWorkflowEffects(state, vmModId, next, actNode.name);
      updatePreviewBindings(state, callbacks);
      renderPrototypeStage(state, callbacks);
      showToast(synced.length ? `Dispatched ${vmFound.module.name}.${actNode.name} · ${synced.join(', ')}` : `Dispatched ${vmFound.module.name}.${actNode.name}`);
    });
  });

  // Quick-Connect View Form
  host.querySelector<HTMLFormElement>('#protoConnectForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const targetId = host.querySelector<HTMLSelectElement>('#protoTargetSel')?.value;
    const kind = (host.querySelector<HTMLSelectElement>('#protoKindSel')?.value || 'navigate') as WorkflowLinkKind;
    const label = host.querySelector<HTMLInputElement>('#protoLabelInp')?.value.trim();
    if (!targetId || targetId === modId) return;
    const targetMod = findModuleInSolution(state.solution, targetId)?.module;
    addWorkflowLink(state.solution, {
      fromModuleId: modId,
      fromPort: 'output',
      toModuleId: targetId,
      toPort: 'input',
      kind,
      label: label || `Go to ${targetMod?.name || targetId}`
    });
    callbacks.verifyEntireSolution();
    renderPrototypeStage(state, callbacks);
    showToast(`Connected ${module.name} → ${targetMod?.name || targetId}`);
  });
}

export function dropModuleOntoPrototype(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleId: string,
  zone: 'screen' | 'transitions'
): void {
  const target = findModuleInSolution(state.solution, moduleId)?.module;
  if (!target) return;
  if (zone === 'transitions' && state.prototypeModuleId && state.prototypeModuleId !== moduleId) {
    const cur = findModuleInSolution(state.solution, state.prototypeModuleId)?.module;
    const kind: WorkflowLinkKind = target.kind === 'viewmodel' ? 'state_sync' : 'navigate';
    addWorkflowLink(state.solution, {
      fromModuleId: state.prototypeModuleId,
      fromPort: 'output',
      toModuleId: moduleId,
      toPort: 'input',
      kind,
      label: kind === 'state_sync' ? `Sync ${target.name}` : `Go to ${target.name}`,
      ...(kind === 'navigate' ? { transition: 'slide' } : {})
    });
    callbacks.verifyEntireSolution();
    renderPrototypeStage(state, callbacks);
    showToast(`Wired transition: ${cur?.name || 'Screen'} → ${target.name}`);
    return;
  }
  callbacks.navigatePrototypeTo(moduleId, { pushHistory: true });
  showToast(`Navigated Prototype to '${target.name}'`);
}
