import {
  PRESETS,
  diffSpecGraphs,
  escapeHtml,
  type PresetKey,
  type SpecGraph,
  type SpecGraphDiff
} from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { showToast } from './dom.js';

let activeDiff: SpecGraphDiff | null = null;

export function getActiveSpecDiff(): SpecGraphDiff | null {
  return activeDiff;
}

/** Paints added (green) and modified (amber) diff badges onto live canvas nodes when a diff is active. */
export function applyCanvasDiffHighlights(): void {
  const layer = document.getElementById('nodesLayer');
  if (!layer) return;
  layer.querySelectorAll<HTMLElement>('.graph-node').forEach((card) => {
    card.classList.remove('diff-added', 'diff-modified');
    const id = card.dataset.nodeId;
    if (!id || !activeDiff) return;
    const st = activeDiff.statusByNodeId[id];
    if (st === 'added') card.classList.add('diff-added');
    else if (st === 'modified') card.classList.add('diff-modified');
  });
}

export function clearActiveSpecDiff(callbacks?: StudioCallbacks): void {
  activeDiff = null;
  applyCanvasDiffHighlights();
  const banner = document.getElementById('canvasDiffBanner');
  if (banner) banner.hidden = true;
  callbacks?.renderNodes();
}

export function openGraphDiffDialog(state: StudioState, callbacks: StudioCallbacks): void {
  let dlg = document.getElementById('graphDiffDialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'graphDiffDialog';
    dlg.className = 'studio-dialog';
    dlg.style.maxWidth = '720px';
    dlg.style.width = '92vw';
    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <h2 class="dialog-title">⇄ Visual Spec Diff &amp; Proof Regression Viewer</h2>
          <p class="dialog-subtitle">Compare the active module against a built-in baseline or any saved .leanui.json file.</p>
        </div>
        <button type="button" class="btn btn-icon" id="diffCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="dialog-body" style="padding:14px;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="diffBaselinePresetSel" class="select-ctrl" style="flex:1;min-width:200px">
            ${Object.entries(PRESETS)
              .map(([k, g]) => `<option value="${escapeHtml(k)}">Baseline Preset: ${escapeHtml(g.title)}</option>`)
              .join('')}
          </select>
          <button type="button" class="btn btn-primary" id="diffComparePresetBtn">Compare Baseline</button>
          <button type="button" class="btn" id="diffLoadFileBtn">📂 Compare .leanui.json…</button>
          <input type="file" id="diffFileInput" accept=".json,.leanui.json,application/json" hidden />
          <button type="button" class="btn" id="diffClearBtn">Clear Overlay</button>
        </div>
        <div id="diffReportBody" class="scroller" style="max-height:52vh;display:flex;flex-direction:column;gap:8px"></div>
      </div>
    `;
    document.body.appendChild(dlg);
  }

  const presetSel = dlg.querySelector<HTMLSelectElement>('#diffBaselinePresetSel')!;
  if (state.presetKey && PRESETS[state.presetKey as PresetKey]) {
    presetSel.value = state.presetKey;
  }

  const renderDiffReport = (baseGraph: SpecGraph) => {
    const headGraph = toSpecGraph(state);
    activeDiff = diffSpecGraphs(baseGraph, headGraph);
    applyCanvasDiffHighlights();

    const body = dlg!.querySelector<HTMLElement>('#diffReportBody')!;
    if (!activeDiff.hasChanges) {
      body.innerHTML = `<div class="proof-design-row" style="cursor:default"><span class="proof-badge ok">✓ Identical</span><div class="proof-design-info"><div class="proof-design-name">No semantic node, wire, or proof differences</div><div class="proof-row-meta">${escapeHtml(activeDiff.baseTitle)} ↔ ${escapeHtml(activeDiff.headTitle)}</div></div></div>`;
      return;
    }

    const proofHtml = activeDiff.proofChanges.length
      ? `<div class="field-group"><div class="field-label">Formal Proof &amp; Invariant Changes (${activeDiff.proofChanges.length})</div>${activeDiff.proofChanges
          .map(
            (p) =>
              `<div class="proof-design-row" data-diff-focus="${escapeHtml(p.id)}"><span class="proof-badge ${p.status === 'added' ? 'ok' : p.status === 'removed' ? 'err' : ''}">${p.status.toUpperCase()}</span><div class="proof-design-info"><div class="proof-design-name">${escapeHtml(p.kind)}: ${escapeHtml(p.name)}</div><div class="proof-row-meta mono">${escapeHtml(p.afterExpr || p.beforeExpr || '')}</div></div></div>`
          )
          .join('')}</div>`
      : '';

    const nodesHtml = [
      ...activeDiff.addedNodes.map(
        (n) =>
          `<div class="proof-design-row" data-diff-focus="${escapeHtml(n.id)}"><span class="proof-badge ok">+ ADDED</span><div class="proof-design-info"><div class="proof-design-name">${escapeHtml(n.name)} <span style="opacity:.65">(${escapeHtml(n.kind)})</span></div></div></div>`
      ),
      ...activeDiff.modifiedNodes.map(
        (m) =>
          `<div class="proof-design-row" data-diff-focus="${escapeHtml(m.id)}"><span class="proof-badge">~ MODIFIED</span><div class="proof-design-info"><div class="proof-design-name">${escapeHtml(m.name)} <span style="opacity:.65">(${escapeHtml(m.kind)})</span></div><div class="proof-row-meta mono">Changed: ${escapeHtml(m.changedFields.join(', '))}</div></div></div>`
      ),
      ...activeDiff.removedNodes.map(
        (n) =>
          `<div class="proof-design-row" style="cursor:default"><span class="proof-badge err">− REMOVED</span><div class="proof-design-info"><div class="proof-design-name">${escapeHtml(n.name)} <span style="opacity:.65">(${escapeHtml(n.kind)})</span></div></div></div>`
      )
    ].join('');

    body.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px">
        <span class="proof-badge ok">+${activeDiff.addedNodes.length} nodes</span>
        <span class="proof-badge">~${activeDiff.modifiedNodes.length} modified</span>
        <span class="proof-badge err">−${activeDiff.removedNodes.length} removed</span>
        <span class="proof-badge">+${activeDiff.addedEdges.length} / −${activeDiff.removedEdges.length} wires</span>
      </div>
      ${proofHtml}
      <div class="field-group"><div class="field-label">Node Changes</div>${nodesHtml || '<div class="trace-empty">Only wire connections changed.</div>'}</div>
    `;

    body.querySelectorAll<HTMLElement>('[data-diff-focus]').forEach((el) => {
      el.addEventListener('click', () => {
        const nid = el.dataset.diffFocus!;
        dlg?.close();
        callbacks.focusNodeEverywhere(nid, { pan: true, focusInspector: true, flashPreview: true });
      });
    });

    showToast(
      `Diff active on canvas: +${activeDiff.addedNodes.length} added, ~${activeDiff.modifiedNodes.length} modified, −${activeDiff.removedNodes.length} removed`
    );
  };

  dlg.querySelector<HTMLButtonElement>('#diffCloseBtn')!.onclick = () => dlg!.close();
  dlg.querySelector<HTMLButtonElement>('#diffComparePresetBtn')!.onclick = () => {
    const key = presetSel.value as PresetKey;
    if (PRESETS[key]) renderDiffReport(PRESETS[key]);
  };
  const fileInp = dlg.querySelector<HTMLInputElement>('#diffFileInput')!;
  dlg.querySelector<HTMLButtonElement>('#diffLoadFileBtn')!.onclick = () => {
    fileInp.value = '';
    fileInp.click();
  };
  fileInp.onchange = () => {
    const file = fileInp.files?.[0];
    if (!file) return;
    void file.text().then((raw) => {
      try {
        const parsed = JSON.parse(raw) as SpecGraph;
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) throw new Error('Invalid SpecGraph JSON');
        renderDiffReport(parsed);
      } catch (err) {
        showToast(`Failed to diff JSON: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  };
  dlg.querySelector<HTMLButtonElement>('#diffClearBtn')!.onclick = () => {
    clearActiveSpecDiff(callbacks);
    showToast('Cleared visual graph diff overlay');
    dlg!.close();
  };

  // Run immediate comparison against current preset baseline on open
  const defaultBase = PRESETS[(presetSel.value as PresetKey) || 'counter'];
  if (defaultBase) renderDiffReport(defaultBase);
  if (!dlg.open) dlg.showModal();
}
