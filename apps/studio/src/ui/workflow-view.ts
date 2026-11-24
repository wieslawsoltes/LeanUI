import {
  addWorkflowLink,
  escapeHtml,
  getAllModules,
  removeWorkflowLink,
  type WorkflowLinkKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';

const LINK_COLORS: Record<WorkflowLinkKind, string> = {
  navigate: '#06b6d4',
  event: '#f59e0b',
  state_sync: '#10b981',
  dependency: '#8b5cf6'
};

export function renderWorkflowView(state: StudioState, callbacks: StudioCallbacks): void {
  const host = getRequiredEl('workflowStage');
  const sln = state.solution;
  const allMods = getAllModules(sln);
  const ver = state.solutionVerification;

  // Determine whether to show Project-Macro graph (for >48 modules unless filtered to 1 project) or Module graph
  const filterProjId = state.workflowFilterProjectId || 'all';
  const filteredProj = filterProjId !== 'all' ? sln.projects.find((p) => p.id === filterProjId) : null;
  const isMacroProjects = !filteredProj && allMods.length > 48;

  const projectOpts = [
    `<option value="all"${filterProjId === 'all' ? ' selected' : ''}>All Projects (${sln.projects.length} proj • ${allMods.length} modules)</option>`,
    ...sln.projects.map(
      (p) => `<option value="${escapeHtml(p.id)}"${filterProjId === p.id ? ' selected' : ''}>${escapeHtml(p.name)} (${p.modules.length} modules)</option>`
    )
  ].join('');

  const modOptions = allMods
    .slice(0, 80)
    .map(({ project, module }) => `<option value="${escapeHtml(module.id)}">${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`)
    .join('');

  // Compute node positions for SVG + HTML cards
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
  const edges: Array<{ id?: string; fromId: string; toId: string; label: string; color: string; removable?: boolean }> = [];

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
        x: 40 + col * 280,
        y: 40 + row * 165,
        drillProjectId: p.id,
        errors: projErrors
      });
      p.references.forEach((refId) => {
        edges.push({ fromId: refId, toId: p.id, label: 'ref', color: '#8b5cf6' });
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
        subtitle: `${project.name} / ${module.folder} • ${module.graph.nodes.length} nodes`,
        badge: module.kind,
        color: project.color,
        x: 40 + col * 310,
        y: 40 + row * 155,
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
          color: LINK_COLORS[wf.kind],
          removable: true
        });
      }
    });
  }

  const boxById = new Map(boxes.map((b) => [b.id, b]));
  const maxX = Math.max(960, ...boxes.map((b) => b.x + 280));
  const maxY = Math.max(540, ...boxes.map((b) => b.y + 160));

  const svgPaths = edges
    .map((e) => {
      const a = boxById.get(e.fromId);
      const b = boxById.get(e.toId);
      if (!a || !b) return '';
      const x1 = a.x + 240;
      const y1 = a.y + 44;
      const x2 = b.x;
      const y2 = b.y + 44;
      const dx = Math.max(50, Math.abs(x2 - x1) * 0.45);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 - 8;
      return `<g class="wf-edge-g">
        <path d="${d}" fill="none" stroke="${e.color}" stroke-width="2.2" opacity="0.85"></path>
        <text x="${mx}" y="${my}" fill="#cbd5e1" font-size="10" text-anchor="middle" font-family="var(--font-mono)">${escapeHtml(e.label)}</text>
      </g>`;
    })
    .join('');

  const cardsHtml = boxes
    .map(
      (b) => `
      <div class="wf-card" style="left:${b.x}px;top:${b.y}px;border-top:3px solid ${escapeHtml(b.color)}" data-wf-open="${escapeHtml(b.openModuleId || '')}" data-wf-drill="${escapeHtml(b.drillProjectId || '')}">
        <div class="wf-card-top">
          <span class="wf-card-title">${escapeHtml(b.title)}</span>
          <span class="wf-card-badge">${escapeHtml(b.badge)}</span>
        </div>
        <div class="wf-card-sub">${escapeHtml(b.subtitle)}</div>
        <div class="wf-card-foot">
          <span class="${b.errors === 0 ? 'count-ok' : 'count-err'}">${b.errors === 0 ? '✓ Verified' : `✗ ${b.errors} err`}</span>
          <span class="wf-card-hint">${b.openModuleId ? 'Double-click to open ↗' : 'Click to inspect project →'}</span>
        </div>
      </div>`
    )
    .join('');

  const linkListHtml = sln.workflows
    .slice(0, 24)
    .map((wf) => {
      const from = allMods.find((x) => x.module.id === wf.fromModuleId)?.module.name || wf.fromModuleId;
      const to = allMods.find((x) => x.module.id === wf.toModuleId)?.module.name || wf.toModuleId;
      return `<div class="wf-link-pill">
        <span class="dot" style="background:${LINK_COLORS[wf.kind]}"></span>
        <span>${escapeHtml(from)} → ${escapeHtml(to)} (${escapeHtml(wf.label)})</span>
        <button type="button" class="unlink-btn" data-del-wf="${escapeHtml(wf.id)}" title="Remove workflow link">×</button>
      </div>`;
    })
    .join('');

  host.innerHTML = `
    <div class="wf-toolbar">
      <div class="wf-toolbar-left">
        <strong>Solution Architecture &amp; Cross-Module Workflows</strong>
        <select id="wfProjFilter" class="console-select">${projectOpts}</select>
        ${isMacroProjects ? `<span class="wf-mode-chip">Macro Project Graph (${allMods.length} modules)</span>` : ''}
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
        <button type="button" class="btn btn-sm btn-primary" id="wfAddLinkBtn">+ Connect Modules</button>
      </div>
    </div>
    <div class="wf-links-strip scroller">${linkListHtml || '<span style="color:var(--text-muted);font-size:11px">No cross-module workflows defined yet.</span>'}</div>
    <div class="wf-canvas scroller">
      <div class="wf-world" style="width:${maxX}px;height:${maxY}px">
        <svg class="wf-svg" width="${maxX}" height="${maxY}">${svgPaths}</svg>
        ${cardsHtml}
      </div>
    </div>
  `;

  getRequiredEl<HTMLSelectElement>('wfProjFilter').addEventListener('change', (e) => {
    state.workflowFilterProjectId = (e.target as HTMLSelectElement).value;
    renderWorkflowView(state, callbacks);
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

  host.querySelectorAll<HTMLElement>('.wf-card').forEach((card) => {
    card.addEventListener('dblclick', () => {
      const modId = card.dataset.wfOpen;
      if (modId) callbacks.openModuleTab(modId);
    });
    card.addEventListener('click', () => {
      const projId = card.dataset.wfDrill;
      if (projId) {
        state.workflowFilterProjectId = projId;
        renderWorkflowView(state, callbacks);
      }
    });
  });
}
