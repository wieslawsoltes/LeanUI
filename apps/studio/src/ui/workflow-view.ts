import {
  addWorkflowLink,
  escapeHtml,
  getSolutionGraphIndex,
  removeWorkflowLink,
  type LeanUIModule,
  type LeanUIProject,
  type WorkflowLinkKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import { getConnectedModules } from './module-live-renderer.js';

const LINK_COLORS: Record<WorkflowLinkKind, string> = {
  navigate: '#0d9488',
  event: '#d97706',
  state_sync: '#059669',
  dependency: '#7c3aed'
};

let wfSearchQuery = '';
let wfPageIndex = 0;
const WF_PAGE_SIZE = 48;

export function renderWorkflowView(state: StudioState, callbacks: StudioCallbacks): void {
  const host = getRequiredEl('workflowStage');
  const sln = state.solution;
  const idx = getSolutionGraphIndex(sln);
  const allMods = idx.allModules;
  const ver = state.solutionVerification;

  const filterProjId = state.workflowFilterProjectId || 'all';
  const filteredProj = filterProjId !== 'all' ? idx.projectById.get(filterProjId) ?? null : null;
  const isMacroProjects = !filteredProj && !wfSearchQuery.trim() && allMods.length > 48;
  const viewStyle = isMacroProjects ? 'graph' : state.workflowViewStyle || 'stages';

  const projectOpts = [
    `<option value="all"${filterProjId === 'all' ? ' selected' : ''}>All Projects (${sln.projects.length} proj · ${allMods.length.toLocaleString()} mod)</option>`,
    ...sln.projects.map(
      (p) => `<option value="${escapeHtml(p.id)}"${filterProjId === p.id ? ' selected' : ''}>${escapeHtml(p.name)} (${p.modules.length.toLocaleString()} mod)</option>`
    )
  ].join('');

  const modOptions = allMods
    .slice(0, 80)
    .map(({ project, module }) => `<option value="${escapeHtml(module.id)}">${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`)
    .join('');

  const linkListHtml = sln.workflows
    .slice(0, 28)
    .map((wf) => {
      const from = idx.moduleById.get(wf.fromModuleId)?.module.name || wf.fromModuleId;
      const to = idx.moduleById.get(wf.toModuleId)?.module.name || wf.toModuleId;
      return `<div class="wf-link-pill">
        <span class="dot" style="background:${LINK_COLORS[wf.kind]}"></span>
        <span>${escapeHtml(from)} → ${escapeHtml(to)} (${escapeHtml(wf.label)})</span>
        <button type="button" class="unlink-btn" data-del-wf="${escapeHtml(wf.id)}" title="Remove workflow link">×</button>
      </div>`;
    })
    .join('');

  const matchingPool = wfSearchQuery.trim()
    ? idx
        .search(wfSearchQuery, { limit: 400, projectId: filteredProj ? filteredProj.id : undefined })
        .map((e) => ({ project: e.project, module: e.module }))
    : filteredProj
      ? filteredProj.modules.map((m) => ({ project: filteredProj, module: m }))
      : allMods.map((e) => ({ project: e.project, module: e.module }));
  const totalPages = Math.max(1, Math.ceil(matchingPool.length / WF_PAGE_SIZE));
  if (wfPageIndex >= totalPages) wfPageIndex = totalPages - 1;
  const pageSlice = matchingPool.slice(wfPageIndex * WF_PAGE_SIZE, (wfPageIndex + 1) * WF_PAGE_SIZE);

  let mainBodyHtml = '';

  if (viewStyle === 'stages') {
    const shownMods = pageSlice;

    const lanes: Array<{
      id: string;
      title: string;
      subtitle: string;
      items: Array<{ project: LeanUIProject; module: LeanUIModule }>;
    }> = [
      {
        id: 'vm',
        title: 'Stage 1 · Domain, Services, DI, ViewModels & Data',
        subtitle: 'Domain models, ORM mappings, IoC containers, ViewModels & proofs',
        items: shownMods.filter(
          (x) =>
            x.module.kind === 'viewmodel' ||
            x.module.kind === 'proof' ||
            x.module.kind === 'data' ||
            x.module.kind === 'domain' ||
            x.module.kind === 'service'
        )
      },
      {
        id: 'comp',
        title: 'Stage 2 · Components, Templates & Design',
        subtitle: 'Verified building blocks, ControlTemplates & WCAG tokens',
        items: shownMods.filter(
          (x) => x.module.kind === 'component' || x.module.kind === 'control_template' || x.module.kind === 'design'
        )
      },
      {
        id: 'screen',
        title: 'Stage 3 · Interactive Screens & Workflows',
        subtitle: 'Navigable user journeys, FSMs & prototype views',
        items: shownMods.filter((x) => x.module.kind === 'screen' || x.module.kind === 'workflow')
      }
    ];

    const lanesHtml = lanes
      .map((lane) => {
        const cards = lane.items.length
          ? lane.items
              .map(({ project, module }) => {
                const errs = ver?.moduleResults.get(module.id)?.errorCount ?? 0;
                const conns = getConnectedModules(state, module.id);
                const isPinned = state.multiViewModuleIds.includes(module.id);
                const outChips = conns.outgoing
                  .map(
                    (o) =>
                      `<button type="button" class="mv-route-pill" data-wf-proto="${o.moduleId}" title="Navigate prototype to ${escapeHtml(o.moduleName)} (${escapeHtml(o.label)})">→ ${escapeHtml(o.moduleName)}</button>`
                  )
                  .join('');
                return `<article class="wf-stage-card" data-wf-card-mod="${escapeHtml(module.id)}" data-wf-card-name="${escapeHtml(module.name)}" data-wf-card-kind="${escapeHtml(module.kind)}" data-wf-card-color="${escapeHtml(project.color)}" style="border-left:3px solid ${escapeHtml(project.color)}" title="Drag between Stage lanes to reclassify, drop onto another card to wire, or drag to Scratchpad/Multi-View">
                  <div class="wf-card-top">
                    <strong class="wf-card-title">${escapeHtml(module.name)}</strong>
                    <span class="wf-card-badge">${escapeHtml(module.kind)}</span>
                  </div>
                  <div class="wf-card-sub">${escapeHtml(project.name)} / ${escapeHtml(module.folder)} · ${module.graph.nodes.length} nodes</div>
                  ${outChips ? `<div class="wf-stage-routes">${outChips}</div>` : ''}
                  <div class="wf-stage-foot">
                    <span class="${errs === 0 ? 'count-ok' : 'count-err'}">${errs === 0 ? '✓ Verified' : `✗ ${errs} err`}</span>
                    <div class="wf-stage-btns">
                      <button type="button" class="mv-mini-btn" data-wf-edit="${module.id}" title="Edit node graph">◈ Graph</button>
                      <button type="button" class="mv-mini-btn${isPinned ? ' active' : ''}" data-wf-pin="${module.id}" title="Open side-by-side in Multi-View">⊞ Multi</button>
                      <button type="button" class="mv-mini-btn" data-wf-proto="${module.id}" title="Run in Interactive Prototype">▶ Proto</button>
                    </div>
                  </div>
                </article>`;
              })
              .join('')
          : `<div class="trace-empty">No modules in this stage.</div>`;

        return `<section class="wf-lane" data-wf-lane="${escapeHtml(lane.id)}">
          <header class="wf-lane-head">
            <div>
              <div class="wf-lane-title">${escapeHtml(lane.title)}</div>
              <div class="wf-lane-sub">${escapeHtml(lane.subtitle)}</div>
            </div>
            <span class="mv-count-pill">${lane.items.length}</span>
          </header>
          <div class="wf-lane-cards scroller">${cards}</div>
        </section>`;
      })
      .join('');

    mainBodyHtml = `<div class="wf-stages-board scroller">${lanesHtml}</div>`;
  } else {
    interface WfNodeBox {
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      color: string;
      x: number;
      y: number;
      openModuleId?: string;
      drillProjectId?: string;
      errors: number;
    }

    const boxes: WfNodeBox[] = [];
    const edges: Array<{ id?: string; fromId: string; toId: string; label: string; color: string }> = [];

    if (isMacroProjects) {
      sln.projects.forEach((p, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        let projErrors = 0;
        p.modules.forEach((m) => {
          projErrors += ver?.moduleResults.get(m.id)?.errorCount ?? 0;
        });
        boxes.push({
          id: p.id,
          title: p.name,
          subtitle: `${p.modules.length} Views & ViewModels`,
          badge: p.namespace,
          color: p.color,
          x: 36 + col * 276,
          y: 36 + row * 158,
          drillProjectId: p.id,
          errors: projErrors
        });
        p.references.forEach((refId) => {
          edges.push({ fromId: refId, toId: p.id, label: 'ref', color: '#7c3aed' });
        });
      });
    } else {
      const shownMods = filteredProj
        ? filteredProj.modules.slice(0, 36).map((m) => ({ project: filteredProj, module: m }))
        : allMods;
      const shownSet = new Set(shownMods.map((x) => x.module.id));

      shownMods.forEach(({ project, module }, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        boxes.push({
          id: module.id,
          title: module.name,
          subtitle: `${project.name} / ${module.folder} · ${module.graph.nodes.length} nodes`,
          badge: module.kind,
          color: project.color,
          x: 36 + col * 304,
          y: 36 + row * 150,
          openModuleId: module.id,
          errors: ver?.moduleResults.get(module.id)?.errorCount ?? 0
        });
      });

      sln.workflows.forEach((wf) => {
        if (shownSet.has(wf.fromModuleId) && shownSet.has(wf.toModuleId)) {
          edges.push({
            id: wf.id,
            fromId: wf.fromModuleId,
            toId: wf.toModuleId,
            label: `${wf.kind}: ${wf.label}`,
            color: LINK_COLORS[wf.kind]
          });
        }
      });
    }

    const boxById = new Map(boxes.map((b) => [b.id, b]));
    const maxX = Math.max(940, ...boxes.map((b) => b.x + 280));
    const maxY = Math.max(520, ...boxes.map((b) => b.y + 160));

    const svgPaths = edges
      .map((e) => {
        const a = boxById.get(e.fromId);
        const b = boxById.get(e.toId);
        if (!a || !b) return '';
        const x1 = a.x + 240;
        const y1 = a.y + 44;
        const x2 = b.x;
        const y2 = b.y + 44;
        const dx = Math.max(48, Math.abs(x2 - x1) * 0.45);
        const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 - 8;
        return `<g class="wf-edge-g">
          <path d="${d}" fill="none" stroke="${e.color}" stroke-width="2" opacity="0.85"></path>
          <text x="${mx}" y="${my}" fill="var(--text-secondary)" font-size="10" text-anchor="middle" font-family="var(--font-mono)">${escapeHtml(e.label)}</text>
        </g>`;
      })
      .join('');

    const cardsHtml = boxes
      .map(
        (b) => `
        <div class="wf-card" style="left:${b.x}px;top:${b.y}px;border-left:3px solid ${escapeHtml(b.color)}" data-wf-open="${escapeHtml(b.openModuleId || '')}" data-wf-drill="${escapeHtml(b.drillProjectId || '')}">
          <div class="wf-card-top">
            <span class="wf-card-title">${escapeHtml(b.title)}</span>
            <span class="wf-card-badge">${escapeHtml(b.badge)}</span>
          </div>
          <div class="wf-card-sub">${escapeHtml(b.subtitle)}</div>
          <div class="wf-card-foot">
            <span class="${b.errors === 0 ? 'count-ok' : 'count-err'}">${b.errors === 0 ? '✓ Verified' : `✗ ${b.errors} err`}</span>
            ${
              b.openModuleId
                ? `<div class="wf-stage-btns">
                    <button type="button" class="mv-mini-btn" data-wf-edit="${b.openModuleId}">◈</button>
                    <button type="button" class="mv-mini-btn" data-wf-pin="${b.openModuleId}" title="Pin Multi-View">⊞</button>
                    <button type="button" class="mv-mini-btn" data-wf-proto="${b.openModuleId}" title="Run Prototype">▶</button>
                  </div>`
                : `<span class="wf-card-hint">Click to inspect →</span>`
            }
          </div>
        </div>`
      )
      .join('');

    mainBodyHtml = `<div class="wf-canvas scroller">
      <div class="wf-world" style="width:${maxX}px;height:${maxY}px">
        <svg class="wf-svg" width="${maxX}" height="${maxY}">${svgPaths}</svg>
        ${cardsHtml}
      </div>
    </div>`;
  }

  host.innerHTML = `
    <div class="wf-toolbar">
      <div class="wf-toolbar-left">
        <strong>Stage Board &amp; Connected Flows</strong>
        <div class="stage-mode-seg compact" role="group" aria-label="Stage Display">
          <button type="button" class="stage-seg-btn${viewStyle === 'stages' ? ' active' : ''}" data-wf-style="stages" ${isMacroProjects ? 'disabled' : ''}>Stage Lanes</button>
          <button type="button" class="stage-seg-btn${viewStyle === 'graph' ? ' active' : ''}" data-wf-style="graph">Flow Graph</button>
        </div>
        <select id="wfProjFilter" class="console-select">${projectOpts}</select>
        <input id="wfSearchInput" class="input-ctrl mono" style="width:150px;height:24px;font-size:10.5px" placeholder="Filter ${allMods.length.toLocaleString()} mod…" value="${escapeHtml(wfSearchQuery)}" />
        ${
          !isMacroProjects && totalPages > 1
            ? `<div class="btn-seg">
                <button type="button" class="btn btn-sm" id="wfPrevPageBtn" ${wfPageIndex === 0 ? 'disabled' : ''}>‹</button>
                <span class="wf-mode-chip">${wfPageIndex + 1}/${totalPages}</span>
                <button type="button" class="btn btn-sm" id="wfNextPageBtn" ${wfPageIndex >= totalPages - 1 ? 'disabled' : ''}>›</button>
              </div>`
            : isMacroProjects
              ? `<span class="wf-mode-chip">Macro (${allMods.length.toLocaleString()} mod)</span>`
              : ''
        }
      </div>
      <div class="wf-toolbar-right">
        <select id="wfFromMod" class="console-select" title="Source Module">${modOptions}</select>
        <span>→</span>
        <select id="wfToMod" class="console-select" title="Target Module">${modOptions}</select>
        <select id="wfKindSel" class="console-select">
          <option value="navigate">navigate</option>
          <option value="event">event</option>
          <option value="state_sync">state_sync</option>
          <option value="dependency">dependency</option>
        </select>
        <button type="button" class="btn btn-sm" id="wfAddLinkBtn">+ Connect</button>
      </div>
    </div>
    <div class="wf-links-strip scroller">${linkListHtml || '<span style="color:var(--text-muted);font-size:11px">No cross-module workflows defined yet.</span>'}</div>
    ${mainBodyHtml}
  `;

  host.querySelectorAll<HTMLButtonElement>('[data-wf-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.workflowViewStyle = btn.dataset.wfStyle as 'graph' | 'stages';
      renderWorkflowView(state, callbacks);
    });
  });

  getRequiredEl<HTMLSelectElement>('wfProjFilter').addEventListener('change', (e) => {
    state.workflowFilterProjectId = (e.target as HTMLSelectElement).value;
    wfPageIndex = 0;
    renderWorkflowView(state, callbacks);
  });

  const wfSearch = host.querySelector<HTMLInputElement>('#wfSearchInput');
  wfSearch?.addEventListener('input', () => {
    wfSearchQuery = wfSearch.value;
    wfPageIndex = 0;
    renderWorkflowView(state, callbacks);
    const nextInp = document.getElementById('wfSearchInput') as HTMLInputElement | null;
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(wfSearchQuery.length, wfSearchQuery.length);
    }
  });
  host.querySelector('#wfPrevPageBtn')?.addEventListener('click', () => {
    if (wfPageIndex > 0) {
      wfPageIndex--;
      renderWorkflowView(state, callbacks);
    }
  });
  host.querySelector('#wfNextPageBtn')?.addEventListener('click', () => {
    if (wfPageIndex < totalPages - 1) {
      wfPageIndex++;
      renderWorkflowView(state, callbacks);
    }
  });

  getRequiredEl('wfAddLinkBtn').addEventListener('click', () => {
    const fromId = getRequiredEl<HTMLSelectElement>('wfFromMod').value;
    const toId = getRequiredEl<HTMLSelectElement>('wfToMod').value;
    const kind = getRequiredEl<HTMLSelectElement>('wfKindSel').value as WorkflowLinkKind;
    if (!fromId || !toId || fromId === toId) {
      showToast('Choose two distinct modules to connect');
      return;
    }
    addWorkflowLink(sln, {
      fromModuleId: fromId,
      fromPort: 'output',
      toModuleId: toId,
      toPort: 'input',
      kind,
      label: `${kind} link`
    });
    callbacks.verifyEntireSolution();
    renderWorkflowView(state, callbacks);
    showToast('Added cross-module workflow link');
  });

  host.querySelectorAll<HTMLButtonElement>('[data-del-wf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeWorkflowLink(sln, btn.dataset.delWf!);
      callbacks.verifyEntireSolution();
      renderWorkflowView(state, callbacks);
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-wf-edit]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.openModuleTab(btn.dataset.wfEdit!);
      callbacks.setCenterStageMode('graph');
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-wf-pin]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.pinModuleToMultiView(btn.dataset.wfPin!, true);
    });
  });

  host.querySelectorAll<HTMLButtonElement>('[data-wf-proto]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.setCenterStageMode('prototype', { moduleId: btn.dataset.wfProto! });
    });
  });

  host.querySelectorAll<HTMLElement>('.wf-card').forEach((card) => {
    card.addEventListener('dblclick', () => {
      const modId = card.dataset.wfOpen;
      if (modId) {
        callbacks.openModuleTab(modId);
        callbacks.setCenterStageMode('graph');
      }
    });
    card.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const projId = card.dataset.wfDrill;
      if (projId) {
        state.workflowFilterProjectId = projId;
        renderWorkflowView(state, callbacks);
      }
    });
  });
}

export function dropModuleOntoWorkflowLane(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleId: string,
  lane: 'vm' | 'comp' | 'screen'
): void {
  const entry = getSolutionGraphIndex(state.solution).moduleById.get(moduleId);
  if (!entry) return;
  const targetKind = lane === 'vm' ? 'viewmodel' : lane === 'comp' ? 'component' : 'screen';
  if (entry.module.kind === targetKind) {
    showToast(`'${entry.module.name}' is already in this stage`);
    return;
  }
  entry.module.kind = targetKind;
  callbacks.verifyEntireSolution();
  renderWorkflowView(state, callbacks);
  showToast(`Moved '${entry.module.name}' to Stage (${targetKind})`);
}

export function wireModulesInWorkflow(
  state: StudioState,
  callbacks: StudioCallbacks,
  fromModuleId: string,
  toModuleId: string
): void {
  if (fromModuleId === toModuleId) return;
  const idx = getSolutionGraphIndex(state.solution);
  const from = idx.moduleById.get(fromModuleId)?.module;
  const to = idx.moduleById.get(toModuleId)?.module;
  if (!from || !to) return;
  const kind: WorkflowLinkKind =
    from.kind === 'viewmodel' || to.kind === 'viewmodel'
      ? 'state_sync'
      : from.kind === 'component' || from.kind === 'proof'
        ? 'dependency'
        : 'navigate';
  addWorkflowLink(state.solution, {
    fromModuleId,
    fromPort: 'output',
    toModuleId,
    toPort: 'input',
    kind,
    label: `${from.name} → ${to.name}`
  });
  callbacks.verifyEntireSolution();
  renderWorkflowView(state, callbacks);
  showToast(`Wired ${from.name} → ${to.name} (${kind})`);
}
