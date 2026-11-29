import {
  ALL_STUDIO_SNAPSHOT_PANELS,
  buildPdfFromJpegPages,
  dataUrlToBytes,
  renderDiagramSvg,
  simulateSampleTimeline,
  type DiagramBackground,
  type DiagramExportMode,
  type DiagramRenderOptions,
  type DiagramStateCapture,
  type DiagramSvgResult,
  type DiagramTheme,
  type DiagramTimelineFrame,
  type PdfImagePage,
  type PdfPagePreset,
  type StudioSnapshotPanelId
} from '@leanui/codegen';
import { computeCausalTrace, sanitizeIdent, type WireRoutingMode } from '@leanui/core';
import { syncActiveModuleToSolution, syncActiveSubProgramBack, toSpecGraph, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';

export type PdfExportBundleMode = 'single' | 'a4-landscape' | 'slide-16x9' | 'timeline-book' | 'all-modes-deck';

function getActiveStudioTheme(): DiagramTheme {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content;
  if (meta === 'dark') return 'dark';
  if (meta === 'light') return 'light';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function buildTimelineFramesFromState(state: StudioState): DiagramTimelineFrame[] {
  if (state.runtimeTrace.length > 0) {
    return state.runtimeTrace.map((entry) => ({
      step: entry.step,
      action: entry.action,
      stateAfter: { ...entry.stateAfter },
      diff: entry.diff.map((d) => ({ field: d.field, before: d.before, after: d.after })),
      computed: { ...entry.computed },
      invariants: entry.invariants.map((inv) => ({ name: inv.name, holds: inv.holds })),
      allInvariantsHold: entry.allInvariantsHold,
      executionNodeIds: entry.executionSteps.map((s) => s.nodeId)
    }));
  }
  return simulateSampleTimeline(toSpecGraph(state), 4);
}

/** Builds a DiagramRenderOptions object populated with the live Studio state, trace, selection & verification summary. */
export function buildStudioDiagramOptions(
  state: StudioState,
  overrides: {
    mode: DiagramExportMode;
    stateCapture: DiagramStateCapture;
    themeChoice: 'match' | DiagramTheme;
    background: DiagramBackground;
    wireRoutingMode: WireRoutingMode;
    showTitle: boolean;
    showRuntimeValues: boolean;
    autoAnnotate: boolean;
    showResizeHandles: boolean;
    panelId?: StudioSnapshotPanelId;
    studioStageMode?: Exclude<DiagramExportMode, 'studio_app' | 'panel'>;
  }
): DiagramRenderOptions {
  const theme: DiagramTheme = overrides.themeChoice === 'match' ? getActiveStudioTheme() : overrides.themeChoice;
  const errCount = state.diagnostics.filter((d) => d.severity === 'error').length;
  const warnCount = state.diagnostics.filter((d) => d.severity === 'warning').length;
  const verificationSummary =
    state.leanProof.status === 'proved'
      ? `✓ Lean 4 Proved (${state.leanProof.durationMs ?? 0}ms)`
      : errCount === 0
        ? warnCount > 0
          ? `✓ Verified (${warnCount} warn)`
          : '✓ Lean 4 Verified (0 err)'
        : `✗ ${errCount} Verification Error${errCount === 1 ? '' : 's'}`;

  const isCurrent = overrides.stateCapture === 'current';
  const trace =
    isCurrent && state.wiringTraceEnabled && state.selectedNodeIds.size > 0
      ? computeCausalTrace(state, state.selectedNodeIds)
      : null;
  const curEntry = state.runtimeTrace[state.runtimeTraceIndex] ?? null;

  return {
    mode: overrides.mode,
    stateCapture: overrides.stateCapture,
    theme,
    background: overrides.background,
    wireRoutingMode: overrides.wireRoutingMode,
    showTitle: overrides.showTitle,
    showRuntimeValues: overrides.showRuntimeValues,
    autoAnnotate: overrides.autoAnnotate,
    showResizeHandles: overrides.showResizeHandles,
    verificationSummary,
    runtimeState: isCurrent ? { ...state.runtimeState } : undefined,
    selectedNodeIds: isCurrent ? [...state.selectedNodeIds] : [],
    traceUpstreamNodeIds: trace ? [...trace.upstreamNodeIds] : [],
    traceDownstreamNodeIds: trace ? [...trace.downstreamNodeIds] : [],
    traceUpstreamEdgeIds: trace ? [...trace.upstreamEdgeIds] : [],
    traceDownstreamEdgeIds: trace ? [...trace.downstreamEdgeIds] : [],
    executionNodeIds: isCurrent && curEntry ? curEntry.executionSteps.map((s) => s.nodeId) : [],
    executionEdgeIds: isCurrent && curEntry ? curEntry.executionEdgeIds : [],
    executionStepOrder: isCurrent && curEntry ? curEntry.stepOrderByNode : {},
    timelineFrames: buildTimelineFramesFromState(state),
    solution: state.solution,
    multiViewModuleIds: [...state.multiViewModuleIds],
    panelId: overrides.panelId,
    studioStageMode: overrides.studioStageMode
  };
}

/** Rasterizes a pure self-contained SVG string onto an offscreen canvas at high DPI (`scale`). */
export async function rasterizeSvgToCanvas(
  svgText: string,
  width: number,
  height: number,
  scale = 2,
  fillBgHex?: string
): Promise<HTMLCanvasElement> {
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolveImg, rejectImg) => {
      const el = new Image();
      el.onload = () => resolveImg(el);
      el.onerror = () => rejectImg(new Error('Failed to rasterize SVG diagram'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    const pxW = Math.max(1, Math.round(width * scale));
    const pxH = Math.max(1, Math.round(height * scale));
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    if (fillBgHex) {
      ctx.fillStyle = fillBgHex;
      ctx.fillRect(0, 0, pxW, pxH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, pxW, pxH);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function downloadBinaryBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/** Opens the interactive Studio Export Diagram modal (SVG / PNG / Multi-Page PDF with Live Preview). */
export function openDiagramExportDialog(state: StudioState): void {
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);

  let dialog = document.getElementById('diagramExportDialog') as HTMLDialogElement | null;
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'diagramExportDialog';
    dialog.className = 'studio-dialog diagram-export-dialog';
    document.body.appendChild(dialog);
    dialog.addEventListener('click', (ev) => {
      if (ev.target === dialog) dialog?.close();
    });
  }

  const defaultMode: DiagramExportMode =
    state.centerStageMode === 'appflow' ||
    state.centerStageMode === 'explode' ||
    state.centerStageMode === 'orbit3d' ||
    state.centerStageMode === 'multi' ||
    state.centerStageMode === 'stages' ||
    state.centerStageMode === 'prototype'
      ? state.centerStageMode
      : 'graph';

  let curMode: DiagramExportMode = defaultMode;
  let curPanelId: StudioSnapshotPanelId = 'inspector';
  let curStudioStageMode: Exclude<DiagramExportMode, 'studio_app' | 'panel'> = defaultMode;
  let curStateCapture: DiagramStateCapture = state.runtimeStep > 0 ? 'current' : 'clean';
  let curThemeChoice: 'match' | DiagramTheme = 'match';
  let curBackground: DiagramBackground = 'grid';
  let curWireMode: WireRoutingMode = state.wireRoutingMode;
  let showTitle = true;
  let showRuntimeValues = state.runtimeStep > 0;
  let autoAnnotate = false;
  let showResizeHandles = false;
  let pngScale = 2;
  let pdfMode: PdfExportBundleMode = 'single';
  let latestResult: DiagramSvgResult | null = null;

  const panelOptionsHtml = ALL_STUDIO_SNAPSHOT_PANELS.map(
    (p) => `<option value="${p.id}">${p.icon} ${p.label}</option>`
  ).join('');

  dialog.innerHTML = `
    <div class="dialog-header">
      <div>
        <div class="dialog-title">Export Visual Diagram (SVG · PNG · PDF)</div>
        <div class="dialog-subtitle">Render any Studio view, Entire IDE Workspace, or Selected Panel cleanly for docs, reviews &amp; slides.</div>
      </div>
      <div class="dialog-header-actions">
        <span class="diag-export-meta" id="diagExportMeta">—</span>
        <button type="button" class="btn btn-sm" id="diagExportCloseBtn">✕ Close</button>
      </div>
    </div>
    <div class="diag-export-body">
      <aside class="diag-export-controls scroller">
        <div class="field-group">
          <label class="field-label" for="diagModeSel">Capture Target / Studio Mode</label>
          <select class="select-ctrl" id="diagModeSel">
            <optgroup label="Stage Modes">
              <option value="graph">◈ 2D Node Graph Canvas</option>
              <option value="timeline">⏱ Timeline History Storyboard</option>
              <option value="appflow">⬡ Macro App Flow Architecture</option>
              <option value="explode">❖ CAD 4-Plane Exploded Assembly</option>
              <option value="orbit3d">🧊 3D Isometric Orbit Timeline</option>
              <option value="multi">⊞ Multi-View &amp; ViewModel Board</option>
              <option value="stages">⇄ Solution Stages &amp; Workflow</option>
              <option value="prototype">▶ Connected Prototype Screen Flow</option>
            </optgroup>
            <optgroup label="Full IDE &amp; Individual Panels">
              <option value="studio_app">🖥 Entire Studio IDE App</option>
              <option value="panel">◫ Selected Studio Panel…</option>
            </optgroup>
          </select>
        </div>

        <div class="field-group" id="diagPanelGroup" hidden>
          <label class="field-label" for="diagPanelSel">Selected Studio Panel (14)</label>
          <select class="select-ctrl" id="diagPanelSel">
            ${panelOptionsHtml}
          </select>
        </div>

        <div class="field-group" id="diagStudioStageGroup" hidden>
          <label class="field-label" for="diagStudioStageSel">Embedded Center Stage Mode</label>
          <select class="select-ctrl" id="diagStudioStageSel">
            <option value="graph">◈ 2D Node Graph</option>
            <option value="appflow">⬡ Macro App Flow</option>
            <option value="explode">❖ CAD Explode</option>
            <option value="orbit3d">🧊 3D Orbit Timeline</option>
            <option value="multi">⊞ Multi-View Board</option>
            <option value="prototype">▶ Interactive Prototype</option>
            <option value="stages">⇄ Solution Stages</option>
          </select>
        </div>

        <div class="field-group">
          <label class="field-label">State Snapshot Mode</label>
          <div class="diag-seg-3" role="group" aria-label="State Snapshot Mode">
            <button type="button" class="btn btn-sm" data-diag-state="clean" title="Reset to initState with clean layout & zero trace dimming">Clean</button>
            <button type="button" class="btn btn-sm" data-diag-state="current" title="Include live runtime values, selection & causal wiring trace">Current</button>
            <button type="button" class="btn btn-sm" data-diag-state="timeline" title="Switch to multi-step Timeline History storyboard">Timeline</button>
          </div>
        </div>

        <div class="multi-ops-grid">
          <div class="field-group">
            <label class="field-label" for="diagThemeSel">Theme</label>
            <select class="select-ctrl" id="diagThemeSel">
              <option value="match">Match Studio</option>
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="diagBgSel">Background</label>
            <select class="select-ctrl" id="diagBgSel">
              <option value="grid">Canvas Dot Grid</option>
              <option value="solid">Solid Surface</option>
              <option value="transparent">Transparent</option>
            </select>
          </div>
        </div>

        <div class="multi-ops-grid">
          <div class="field-group">
            <label class="field-label" for="diagWireSel">Wire Routing</label>
            <select class="select-ctrl" id="diagWireSel">
              <option value="bezier">Curve (Bezier)</option>
              <option value="orthogonal">Orthogonal</option>
              <option value="straight">Straight</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="diagPngScaleSel">PNG Scale</label>
            <select class="select-ctrl" id="diagPngScaleSel">
              <option value="1">1× Standard</option>
              <option value="2" selected>2× Retina (HiDPI)</option>
              <option value="3">3× Print (Ultra)</option>
            </select>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="diagPdfModeSel">PDF Layout / Multi-Page Bundle</label>
          <select class="select-ctrl" id="diagPdfModeSel">
            <option value="single">Single Page — Auto-Fit Diagram</option>
            <option value="a4-landscape">Single Page — A4 Landscape</option>
            <option value="slide-16x9">Single Page — 16:9 Slide</option>
            <option value="timeline-book">Multi-Page — Timeline History Book (1 Page / Step)</option>
            <option value="all-modes-deck">Multi-Page — Complete Deck (Graph + Flow + Explode + 3D Orbit + Timeline)</option>
          </select>
        </div>

        <div class="diag-checks">
          <label class="check-ctrl-row"><input type="checkbox" id="diagShowTitleChk" checked /><span>Title Header &amp; Verification Badge</span></label>
          <label class="check-ctrl-row"><input type="checkbox" id="diagShowRuntimeChk" /><span>Live Runtime Value Badges</span></label>
          <label class="check-ctrl-row"><input type="checkbox" id="diagAutoAnnotateChk" /><span>Auto-Annotate Help Callouts (① ② ③…)</span></label>
          <label class="check-ctrl-row"><input type="checkbox" id="diagShowHandlesChk" /><span>Show Resize Handles on Previews</span></label>
        </div>

        <div class="diag-export-actions">
          <div class="diag-action-grid">
            <button type="button" class="btn btn-primary" id="diagDlSvgBtn">⬇ Export SVG</button>
            <button type="button" class="btn btn-primary" id="diagDlPngBtn">⬇ Export PNG</button>
            <button type="button" class="btn btn-hero" id="diagDlPdfBtn" style="grid-column:span 2">⬇ Export PDF Document</button>
          </div>
          <div class="diag-action-grid" style="margin-top:6px">
            <button type="button" class="btn btn-sm" id="diagCopySvgBtn">📋 Copy SVG</button>
            <button type="button" class="btn btn-sm" id="diagCopyPngBtn">📋 Copy PNG</button>
          </div>
        </div>
      </aside>

      <section class="diag-export-preview-pane">
        <div class="diag-preview-stage scroller" id="diagPreviewStage"></div>
      </section>
    </div>
  `;

  const modeSel = dialog.querySelector<HTMLSelectElement>('#diagModeSel')!;
  const panelGroup = dialog.querySelector<HTMLElement>('#diagPanelGroup')!;
  const panelSel = dialog.querySelector<HTMLSelectElement>('#diagPanelSel')!;
  const studioStageGroup = dialog.querySelector<HTMLElement>('#diagStudioStageGroup')!;
  const studioStageSel = dialog.querySelector<HTMLSelectElement>('#diagStudioStageSel')!;
  const themeSel = dialog.querySelector<HTMLSelectElement>('#diagThemeSel')!;
  const bgSel = dialog.querySelector<HTMLSelectElement>('#diagBgSel')!;
  const wireSel = dialog.querySelector<HTMLSelectElement>('#diagWireSel')!;
  const pngScaleSel = dialog.querySelector<HTMLSelectElement>('#diagPngScaleSel')!;
  const pdfModeSel = dialog.querySelector<HTMLSelectElement>('#diagPdfModeSel')!;
  const showTitleChk = dialog.querySelector<HTMLInputElement>('#diagShowTitleChk')!;
  const showRuntimeChk = dialog.querySelector<HTMLInputElement>('#diagShowRuntimeChk')!;
  const autoAnnotateChk = dialog.querySelector<HTMLInputElement>('#diagAutoAnnotateChk')!;
  const showHandlesChk = dialog.querySelector<HTMLInputElement>('#diagShowHandlesChk')!;
  const metaEl = dialog.querySelector<HTMLElement>('#diagExportMeta')!;
  const stageEl = dialog.querySelector<HTMLElement>('#diagPreviewStage')!;

  modeSel.value = curMode;
  panelSel.value = curPanelId;
  studioStageSel.value = curStudioStageMode;
  wireSel.value = curWireMode;
  showRuntimeChk.checked = showRuntimeValues;

  const syncStateButtons = () => {
    dialog!.querySelectorAll<HTMLButtonElement>('[data-diag-state]').forEach((b) => {
      b.classList.toggle('btn-primary', b.dataset.diagState === curStateCapture);
    });
    panelGroup.hidden = curMode !== 'panel';
    studioStageGroup.hidden = curMode !== 'studio_app';
  };

  const renderPreview = () => {
    syncStateButtons();
    const graph = toSpecGraph(state);
    const opts = buildStudioDiagramOptions(state, {
      mode: curMode,
      stateCapture: curStateCapture,
      themeChoice: curThemeChoice,
      background: curBackground,
      wireRoutingMode: curWireMode,
      showTitle,
      showRuntimeValues,
      autoAnnotate,
      showResizeHandles,
      panelId: curPanelId,
      studioStageMode: curStudioStageMode
    });
    latestResult = renderDiagramSvg(graph, opts);
    metaEl.textContent = `${latestResult.width}×${latestResult.height}px · ${latestResult.nodeCount} items · ${latestResult.edgeCount} links`;
    stageEl.innerHTML = `<div class="diag-svg-frame">${latestResult.svg}</div>`;
  };

  const baseFileName = () => {
    const cleanTitle = sanitizeIdent(state.appTitle || 'LeanUI', 'LeanUI');
    const suffix = curMode === 'panel' ? `panel-${curPanelId}` : curMode;
    return `${cleanTitle}-${suffix}-${curStateCapture}`;
  };

  dialog.querySelectorAll<HTMLButtonElement>('[data-diag-state]').forEach((btn) => {
    btn.addEventListener('click', () => {
      curStateCapture = btn.dataset.diagState as DiagramStateCapture;
      if (curStateCapture === 'timeline') {
        curMode = 'timeline';
        modeSel.value = 'timeline';
      } else if (curMode === 'timeline') {
        curMode = 'graph';
        modeSel.value = 'graph';
      }
      showRuntimeValues = curStateCapture === 'current';
      showRuntimeChk.checked = showRuntimeValues;
      renderPreview();
    });
  });

  modeSel.addEventListener('change', () => {
    curMode = modeSel.value as DiagramExportMode;
    if (curMode === 'timeline' || curMode === 'orbit3d') curStateCapture = 'timeline';
    renderPreview();
  });
  panelSel.addEventListener('change', () => {
    curPanelId = panelSel.value as StudioSnapshotPanelId;
    renderPreview();
  });
  studioStageSel.addEventListener('change', () => {
    curStudioStageMode = studioStageSel.value as Exclude<DiagramExportMode, 'studio_app' | 'panel'>;
    renderPreview();
  });
  themeSel.addEventListener('change', () => {
    curThemeChoice = themeSel.value as 'match' | DiagramTheme;
    renderPreview();
  });
  bgSel.addEventListener('change', () => {
    curBackground = bgSel.value as DiagramBackground;
    renderPreview();
  });
  wireSel.addEventListener('change', () => {
    curWireMode = wireSel.value as WireRoutingMode;
    renderPreview();
  });
  pngScaleSel.addEventListener('change', () => {
    pngScale = Number(pngScaleSel.value) || 2;
  });
  pdfModeSel.addEventListener('change', () => {
    pdfMode = pdfModeSel.value as PdfExportBundleMode;
  });
  showTitleChk.addEventListener('change', () => {
    showTitle = showTitleChk.checked;
    renderPreview();
  });
  showRuntimeChk.addEventListener('change', () => {
    showRuntimeValues = showRuntimeChk.checked;
    renderPreview();
  });
  autoAnnotateChk.addEventListener('change', () => {
    autoAnnotate = autoAnnotateChk.checked;
    renderPreview();
  });
  showHandlesChk.addEventListener('change', () => {
    showResizeHandles = showHandlesChk.checked;
    renderPreview();
  });

  dialog.querySelector('#diagExportCloseBtn')?.addEventListener('click', () => dialog?.close());

  // Export SVG
  dialog.querySelector('#diagDlSvgBtn')?.addEventListener('click', () => {
    if (!latestResult) return;
    downloadFile(`${baseFileName()}.svg`, latestResult.svg, 'image/svg+xml;charset=utf-8');
    showToast(`Exported ${baseFileName()}.svg (${latestResult.width}×${latestResult.height})`);
  });

  // Export PNG (High-DPI)
  dialog.querySelector('#diagDlPngBtn')?.addEventListener('click', async () => {
    if (!latestResult) return;
    try {
      const theme = curThemeChoice === 'match' ? getActiveStudioTheme() : curThemeChoice;
      const fillHex = curBackground === 'transparent' ? undefined : theme === 'dark' ? '#0b0f17' : '#e5eaf3';
      const canvas = await rasterizeSvgToCanvas(latestResult.svg, latestResult.width, latestResult.height, pngScale, fillHex);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) throw new Error('PNG encoding failed');
      downloadBinaryBlob(`${baseFileName()}@${pngScale}x.png`, blob);
      showToast(`Exported ${baseFileName()}@${pngScale}x.png (${canvas.width}×${canvas.height}px)`);
    } catch (err) {
      showToast(`PNG export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  // Export PDF (Single Page or Multi-Page Book / Complete Architecture Deck)
  dialog.querySelector('#diagDlPdfBtn')?.addEventListener('click', async () => {
    if (!latestResult) return;
    const btn = dialog!.querySelector<HTMLButtonElement>('#diagDlPdfBtn')!;
    const prevLbl = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ Building PDF…';
    try {
      const graph = toSpecGraph(state);
      const theme = curThemeChoice === 'match' ? getActiveStudioTheme() : curThemeChoice;
      const bgHex = theme === 'dark' ? '#0b0f17' : '#e5eaf3';
      const svgPages: DiagramSvgResult[] = [];
      let pagePreset: PdfPagePreset = 'auto';

      if (pdfMode === 'timeline-book') {
        pagePreset = 'a4-landscape';
        const frames = buildTimelineFramesFromState(state);
        // Page 1: Clean overview + Pages 2..N: Each timeline step rendered as a full live-state graph!
        svgPages.push(
          renderDiagramSvg(
            graph,
            buildStudioDiagramOptions(state, {
              mode: 'timeline',
              stateCapture: 'timeline',
              themeChoice: curThemeChoice,
              background: curBackground === 'transparent' ? 'grid' : curBackground,
              wireRoutingMode: curWireMode,
              showTitle,
              showRuntimeValues: true,
              autoAnnotate: false,
              showResizeHandles: false
            })
          )
        );
        for (const fr of frames.slice(0, 12)) {
          const stepOpts = buildStudioDiagramOptions(state, {
            mode: 'graph',
            stateCapture: 'current',
            themeChoice: curThemeChoice,
            background: curBackground === 'transparent' ? 'grid' : curBackground,
            wireRoutingMode: curWireMode,
            showTitle: true,
            showRuntimeValues: true,
            autoAnnotate: false,
            showResizeHandles: false
          });
          stepOpts.title = `${graph.title} — Step #${fr.step}: ${fr.action}`;
          stepOpts.subtitle = fr.diff?.length
            ? `State Changes: ${fr.diff.map((d) => `${d.field}: ${String(d.before)} → ${String(d.after)}`).join(' · ')}`
            : 'Initial Verified State (initState)';
          stepOpts.runtimeState = fr.stateAfter;
          stepOpts.executionNodeIds = fr.executionNodeIds ?? [];
          svgPages.push(renderDiagramSvg(graph, stepOpts));
        }
      } else if (pdfMode === 'all-modes-deck') {
        pagePreset = 'slide-16x9';
        const deckModes: Array<{ mode: DiagramExportMode; cap: DiagramStateCapture }> = [
          { mode: 'graph', cap: 'clean' },
          { mode: 'graph', cap: 'current' },
          { mode: 'timeline', cap: 'timeline' },
          { mode: 'explode', cap: 'clean' },
          { mode: 'orbit3d', cap: 'timeline' },
          { mode: 'appflow', cap: 'clean' }
        ];
        for (const item of deckModes) {
          svgPages.push(
            renderDiagramSvg(
              graph,
              buildStudioDiagramOptions(state, {
                mode: item.mode,
                stateCapture: item.cap,
                themeChoice: curThemeChoice,
                background: curBackground === 'transparent' ? 'grid' : curBackground,
                wireRoutingMode: curWireMode,
                showTitle: true,
                showRuntimeValues: item.cap !== 'clean',
                autoAnnotate: item.mode === 'graph' && item.cap === 'clean' && autoAnnotate,
                showResizeHandles
              })
            )
          );
        }
      } else {
        pagePreset = pdfMode === 'single' ? 'auto' : pdfMode;
        svgPages.push(latestResult);
      }

      const pdfPages: PdfImagePage[] = [];
      for (const pageSvg of svgPages) {
        const canvas = await rasterizeSvgToCanvas(pageSvg.svg, pageSvg.width, pageSvg.height, 2, bgHex);
        const jpegUrl = canvas.toDataURL('image/jpeg', 0.94);
        pdfPages.push({
          jpegBytes: dataUrlToBytes(jpegUrl),
          pixelWidth: canvas.width,
          pixelHeight: canvas.height,
          bgHex
        });
      }

      const pdfBytes = buildPdfFromJpegPages(pdfPages, {
        title: `${state.appTitle} — LeanUI Diagram`,
        pagePreset
      });
      const suffix =
        pdfMode === 'timeline-book' ? 'timeline-book' : pdfMode === 'all-modes-deck' ? 'architecture-deck' : curMode;
      const pdfFile = `${sanitizeIdent(state.appTitle || 'LeanUI', 'LeanUI')}-${suffix}.pdf`;
      const pdfBlob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
      downloadBinaryBlob(pdfFile, pdfBlob);
      showToast(`Exported ${pdfFile} (${pdfPages.length} page${pdfPages.length === 1 ? '' : 's'})`);
    } catch (err) {
      showToast(`PDF export failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      btn.disabled = false;
      btn.textContent = prevLbl;
    }
  });

  // Copy SVG
  dialog.querySelector('#diagCopySvgBtn')?.addEventListener('click', () => {
    if (!latestResult) return;
    void navigator.clipboard?.writeText(latestResult.svg).then(() => {
      showToast('Copied crisp vector SVG to clipboard');
    });
  });

  // Copy PNG
  dialog.querySelector('#diagCopyPngBtn')?.addEventListener('click', async () => {
    if (!latestResult) return;
    try {
      const theme = curThemeChoice === 'match' ? getActiveStudioTheme() : curThemeChoice;
      const fillHex = curBackground === 'transparent' ? undefined : theme === 'dark' ? '#0b0f17' : '#e5eaf3';
      const canvas = await rasterizeSvgToCanvas(latestResult.svg, latestResult.width, latestResult.height, pngScale, fillHex);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) throw new Error('PNG clipboard blob failed');
      const w = window as unknown as { ClipboardItem?: new (items: Record<string, Blob>) => ClipboardItem };
      if (typeof w.ClipboardItem === 'function' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new w.ClipboardItem({ 'image/png': blob })]);
        showToast('Copied high-DPI PNG image to clipboard');
      } else {
        downloadBinaryBlob(`${baseFileName()}@${pngScale}x.png`, blob);
        showToast('Clipboard image unsupported — downloaded PNG instead');
      }
    } catch (err) {
      showToast(`Copy PNG failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  renderPreview();
  if (!dialog.open) dialog.showModal();
}
