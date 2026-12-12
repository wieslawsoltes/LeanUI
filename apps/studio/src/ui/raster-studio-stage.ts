/**
 * LeanUI Raster Graphics Studio Stage
 * Adobe Photoshop / Corel PHOTO-PAINT Class — Dual-Mode (Procedural Graph ⇄ WYSIWYG) + Lean 4 Verified.
 * Built 100% on top of the zero-DOM reusable `@leanui/core` raster-studio engine.
 */
import {
  addFilterToLayer,
  addRasterLayer,
  appendBrushStroke,
  applyRasterFill,
  autoRepairRasterDocument,
  clearRasterSelection,
  compositeRasterDocument,
  computeMagicWandSelection,
  createRasterDocumentFromTemplate,
  cropRasterDocument,
  deleteRasterLayer,
  duplicateRasterLayer,
  encodeRgbaToPng,
  escapeHtml,
  invertRasterSelection,
  rasterDocumentToSpecGraph,
  redoRasterDoc,
  removeLayerFilter,
  reorderRasterLayer,
  samplePixelRgba,
  setLayerBlendMode,
  setRasterSelection,
  specGraphToRasterDocument,
  toggleLayerMask,
  undoRasterDoc,
  updateLayerFilter,
  updateRasterLayer,
  verifyRasterDocument,
  type BrushPoint,
  type BrushTipKind,
  type RasterBlendMode,
  type RasterBuffer,
  type RasterDocument,
  type RasterFilterKind,
  type RasterHistogram,
  type RasterTemplateId,
  type RasterToolId,
  type SpecGraph
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';

export type RasterRightTab = 'layers' | 'adjustments' | 'proofs';

interface RasterStageRuntime {
  doc: RasterDocument;
  rightTab: RasterRightTab;
  zoom: number;
  panX: number;
  panY: number;
  cursorPos: { x: number; y: number };
  sampleHex: string;
  cachedBuf: RasterBuffer | null;
  drag:
    | null
    | { mode: 'paint'; points: BrushPoint[]; tip: BrushTipKind }
    | { mode: 'move_layer'; startX: number; startY: number; origTx: number; origTy: number }
    | { mode: 'marquee'; tool: 'marquee_rect' | 'marquee_ellipse' | 'crop'; x0: number; y0: number; x1: number; y1: number }
    | { mode: 'lasso'; points: Array<{ x: number; y: number }> }
    | { mode: 'gradient'; x0: number; y0: number; x1: number; y1: number }
    | { mode: 'pan'; startClientX: number; startClientY: number; origPanX: number; origPanY: number };
}

const runtime: RasterStageRuntime = {
  doc: createRasterDocumentFromTemplate('studio_portrait_comp'),
  rightTab: 'layers',
  zoom: 0.88,
  panX: 0,
  panY: 0,
  cursorPos: { x: 320, y: 210 },
  sampleHex: '#38bdf8',
  cachedBuf: null,
  drag: null
};
let hasAutoFittedRasterSplit: boolean | null = null;

const RASTER_TOOLS: Array<{ id: RasterToolId; icon: string; key: string; title: string; dividerAfter?: boolean }> = [
  { id: 'move', icon: '✥', key: 'V', title: 'Move Layer Tool (V)' },
  { id: 'marquee_rect', icon: '▢', key: 'M', title: 'Rectangular Marquee Selection (M)' },
  { id: 'marquee_ellipse', icon: '◌', key: 'E', title: 'Elliptical Marquee Selection (E)' },
  { id: 'lasso', icon: '〰', key: 'L', title: 'Freehand Lasso Selection (L)' },
  { id: 'magic_wand', icon: '✦', key: 'W', title: 'Magic Wand Tolerance Selection (W)' },
  { id: 'crop', icon: '⌌', key: 'C', title: 'Crop Canvas Tool (C)', dividerAfter: true },
  { id: 'brush', icon: '🖌', key: 'B', title: 'Pressure-Sensitive Brush Tool (B)' },
  { id: 'eraser', icon: '⌫', key: 'X', title: 'Soft/Hard Eraser Tool (X)' },
  { id: 'bucket_fill', icon: '🪣', key: 'G', title: 'Bucket Fill Tool (G)' },
  { id: 'gradient', icon: '◧', key: 'D', title: 'Linear Gradient Drag Tool (D)' },
  { id: 'clone_stamp', icon: '⎙', key: 'S', title: 'Clone Stamp Retouch Tool (S)' },
  { id: 'dodge_burn', icon: '◐', key: 'O', title: 'Dodge / Burn Exposure Brush (O)', dividerAfter: true },
  { id: 'eyedropper', icon: '💧', key: 'I', title: 'Eyedropper Color Sampler (I)' },
  { id: 'hand', icon: '✋', key: 'H', title: 'Hand Pan Viewport Tool (H)' }
];

const BLEND_MODES: RasterBlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color_dodge',
  'color_burn',
  'hard_light',
  'soft_light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity'
];

const BRUSH_TIPS: Array<{ tip: BrushTipKind; label: string }> = [
  { tip: 'soft_round', label: 'Soft Round' },
  { tip: 'hard_round', label: 'Hard Round' },
  { tip: 'airbrush', label: 'Airbrush' },
  { tip: 'calligraphy', label: 'Calligraphy' },
  { tip: 'chalk', label: 'Textured Chalk' },
  { tip: 'smudge', label: 'Smudge Blend' },
  { tip: 'dodge', label: 'Dodge Lighten' },
  { tip: 'burn', label: 'Burn Darken' }
];

const SMART_FILTERS: Array<{ kind: RasterFilterKind; label: string }> = [
  { kind: 'brightness_contrast', label: 'Brightness / Contrast' },
  { kind: 'hue_saturation', label: 'Hue / Saturation / Lightness' },
  { kind: 'levels', label: 'Levels (Black / Gamma / White)' },
  { kind: 'curves', label: 'S-Curve Tone Contrast' },
  { kind: 'color_balance', label: 'Color Balance (RGB)' },
  { kind: 'gaussian_blur', label: 'Gaussian Blur' },
  { kind: 'unsharp_mask', label: 'Unsharp Mask Sharpen' },
  { kind: 'vignette', label: 'Lens Vignette' },
  { kind: 'chromatic_aberration', label: 'Chromatic Aberration' },
  { kind: 'posterize', label: 'Posterize Levels' },
  { kind: 'grayscale_bw', label: 'Black & White (Rec.709)' },
  { kind: 'sepia_tone', label: 'Warm Sepia Tone' }
];

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function renderHistogramSvg(hist: RasterHistogram): string {
  const buckets = 64;
  const binSize = 256 / buckets;
  const agg = (arr: number[]) => {
    const out: number[] = [];
    for (let i = 0; i < buckets; i++) {
      let s = 0;
      for (let j = 0; j < binSize; j++) s += arr[i * binSize + j];
      out.push(s);
    }
    return out;
  };
  const rBins = agg(hist.r);
  const gBins = agg(hist.g);
  const bBins = agg(hist.b);
  const lBins = agg(hist.luma);
  const maxVal = Math.max(1, ...rBins, ...gBins, ...bBins, ...lBins);
  const W = 240;
  const H = 56;

  const toPoly = (bins: number[]) => {
    const pts = bins.map((v, i) => {
      const x = ((i / (buckets - 1)) * W).toFixed(1);
      const y = (H - (v / maxVal) * (H - 4)).toFixed(1);
      return `${x},${y}`;
    });
    return `0,${H} ${pts.join(' ')} ${W},${H}`;
  };

  return `
    <div class="rs-histogram-box">
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none">
        <polygon points="${toPoly(rBins)}" fill="rgba(239,68,68,0.28)" stroke="rgba(239,68,68,0.75)" stroke-width="0.9" />
        <polygon points="${toPoly(gBins)}" fill="rgba(34,197,94,0.24)" stroke="rgba(34,197,94,0.75)" stroke-width="0.9" />
        <polygon points="${toPoly(bBins)}" fill="rgba(59,130,246,0.28)" stroke="rgba(59,130,246,0.75)" stroke-width="0.9" />
        <polygon points="${toPoly(lBins)}" fill="rgba(148,163,184,0.22)" stroke="rgba(148,163,184,0.85)" stroke-width="1" />
      </svg>
      <div class="rs-histogram-meta">
        <span>Luma ${hist.meanLuminance}</span>
        <span>DR ${hist.dynamicRangePct}%</span>
        <span>Clip ${(hist.shadowClipPct + hist.highlightClipPct).toFixed(1)}%</span>
      </div>
    </div>
  `;
}

function renderSelectionOverlay(doc: RasterDocument): string {
  const parts: string[] = [];
  const sel = doc.selection;

  if (sel.kind === 'rect' || sel.kind === 'magic_wand') {
    parts.push(
      `<rect x="${sel.x}" y="${sel.y}" width="${sel.width}" height="${sel.height}" fill="rgba(56,189,248,0.08)" stroke="#ffffff" stroke-width="1.5" />`,
      `<rect class="rs-marching-ants" x="${sel.x}" y="${sel.y}" width="${sel.width}" height="${sel.height}" fill="none" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="5,3" />`
    );
  } else if (sel.kind === 'ellipse') {
    parts.push(
      `<ellipse cx="${sel.x + sel.width / 2}" cy="${sel.y + sel.height / 2}" rx="${sel.width / 2}" ry="${sel.height / 2}" fill="rgba(56,189,248,0.08)" stroke="#ffffff" stroke-width="1.5" />`,
      `<ellipse class="rs-marching-ants" cx="${sel.x + sel.width / 2}" cy="${sel.y + sel.height / 2}" rx="${sel.width / 2}" ry="${sel.height / 2}" fill="none" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="5,3" />`
    );
  } else if (sel.kind === 'lasso' && sel.polygon && sel.polygon.length >= 2) {
    const pts = sel.polygon.map((p) => `${p.x},${p.y}`).join(' ');
    parts.push(
      `<polygon points="${pts}" fill="rgba(56,189,248,0.1)" stroke="#ffffff" stroke-width="1.5" />`,
      `<polygon class="rs-marching-ants" points="${pts}" fill="none" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="5,3" />`
    );
  }

  // Live drag overlays
  if (runtime.drag) {
    if (runtime.drag.mode === 'marquee') {
      const x = Math.min(runtime.drag.x0, runtime.drag.x1);
      const y = Math.min(runtime.drag.y0, runtime.drag.y1);
      const w = Math.abs(runtime.drag.x1 - runtime.drag.x0);
      const h = Math.abs(runtime.drag.y1 - runtime.drag.y0);
      const col = runtime.drag.tool === 'crop' ? '#f59e0b' : '#38bdf8';
      parts.push(
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(56,189,248,0.1)" stroke="${col}" stroke-width="1.5" stroke-dasharray="5,3" />`
      );
    } else if (runtime.drag.mode === 'gradient') {
      parts.push(
        `<line x1="${runtime.drag.x0}" y1="${runtime.drag.y0}" x2="${runtime.drag.x1}" y2="${runtime.drag.y1}" stroke="#ffffff" stroke-width="2" />`,
        `<circle cx="${runtime.drag.x0}" cy="${runtime.drag.y0}" r="4.5" fill="${escapeHtml(doc.foregroundColor)}" stroke="#ffffff" stroke-width="1.5" />`,
        `<circle cx="${runtime.drag.x1}" cy="${runtime.drag.y1}" r="4.5" fill="${escapeHtml(doc.backgroundColor)}" stroke="#ffffff" stroke-width="1.5" />`
      );
    } else if (runtime.drag.mode === 'lasso' && runtime.drag.points.length >= 2) {
      const pts = runtime.drag.points.map((p) => `${p.x},${p.y}`).join(' ');
      parts.push(`<polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4,3" />`);
    } else if (runtime.drag.mode === 'paint' && runtime.drag.points.length >= 2) {
      const pts = runtime.drag.points.map((p) => `${p.x},${p.y}`).join(' ');
      parts.push(
        `<polyline points="${pts}" fill="none" stroke="${escapeHtml(doc.foregroundColor)}" stroke-width="${Math.max(2, doc.brush.size * 0.6)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" />`
      );
    }
  }

  return parts.join('\n');
}

function renderLayersTab(doc: RasterDocument, hist: RasterHistogram): string {
  const active = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[doc.layers.length - 1];
  const rows = [...doc.layers]
    .reverse()
    .map((l) => {
      const isAct = l.id === doc.activeLayerId;
      const meta = [
        l.kind === 'adjustment' ? 'Adj' : l.kind === 'procedural_scene' ? 'Scene' : 'Pixel',
        l.blendMode,
        `${Math.round(l.opacity * 100)}%`,
        l.filters.length > 0 ? `fx:${l.filters.length}` : '',
        l.mask?.enabled ? '◐Mask' : '',
        l.clippingMask ? '↳Clip' : ''
      ]
        .filter(Boolean)
        .join(' · ');

      return `
        <div class="rs-layer-row${isAct ? ' active' : ''}" data-select-layer="${escapeHtml(l.id)}">
          <span class="rs-layer-dot" style="background:${escapeHtml(l.colorTag)}"></span>
          <div class="rs-layer-info">
            <span class="rs-layer-name" title="${escapeHtml(l.name)}">${escapeHtml(l.name)}</span>
            <span class="rs-layer-sub">${escapeHtml(meta)}</span>
          </div>
          <button type="button" class="rs-icon-btn" data-layer-up="${escapeHtml(l.id)}" title="Move Layer Up">▲</button>
          <button type="button" class="rs-icon-btn" data-layer-down="${escapeHtml(l.id)}" title="Move Layer Down">▼</button>
          <button type="button" class="rs-icon-btn" data-layer-vis="${escapeHtml(l.id)}" title="Toggle Visibility">${l.visible ? '👁' : '◌'}</button>
          <button type="button" class="rs-icon-btn" data-layer-lock="${escapeHtml(l.id)}" title="Lock Layer">${l.locked ? '🔒' : '🔓'}</button>
        </div>
      `;
    })
    .join('');

  return `
    <div class="rs-section">
      <div class="rs-section-hdr">
        <span>Live RGB Histogram</span>
        <span style="font-family:var(--font-mono,monospace)">${doc.canvas.colorSpace} · ${doc.canvas.bitDepth}b</span>
      </div>
      ${renderHistogramSvg(hist)}
    </div>

    ${
      active
        ? `<div class="rs-section">
            <div class="rs-section-hdr"><span>Active Layer Blend & Opacity</span></div>
            <div class="rs-field-row">
              <span>Blend</span>
              <select class="rs-select" id="rsLayerBlendSelect">
                ${BLEND_MODES.map((m) => `<option value="${m}"${active.blendMode === m ? ' selected' : ''}>${m}</option>`).join('')}
              </select>
            </div>
            <div class="rs-field-row">
              <span>Opacity ${Math.round(active.opacity * 100)}%</span>
              <input type="range" min="0" max="1" step="0.02" id="rsLayerOpacitySlider" value="${active.opacity}" />
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap">
              <button type="button" class="rs-mini-btn${active.mask?.enabled ? ' active' : ''}" id="rsToggleMaskBtn">◐ Mask</button>
              <button type="button" class="rs-mini-btn${active.clippingMask ? ' active' : ''}" id="rsToggleClipBtn">↳ Clip Mask</button>
              <button type="button" class="rs-mini-btn" id="rsDupLayerBtn">⧉ Dup</button>
              <button type="button" class="rs-mini-btn" id="rsDelLayerBtn">🗑 Del</button>
            </div>
          </div>`
        : ''
    }

    <div class="rs-section">
      <div class="rs-section-hdr">
        <span>Layers (${doc.layers.length})</span>
        <div style="display:flex;gap:4px">
          <button type="button" class="rs-mini-btn" id="rsAddPixelLayerBtn">+ Pixel</button>
          <button type="button" class="rs-mini-btn" id="rsAddAdjLayerBtn">+ Adj</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px">${rows}</div>
    </div>
  `;
}

function renderAdjustmentsTab(doc: RasterDocument): string {
  const active = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[doc.layers.length - 1];
  if (!active) return '';

  const filtersHtml = active.filters
    .map(
      (f) => `
      <div class="rs-filter-card">
        <div class="rs-filter-hdr">
          <label style="display:flex;align-items:center;gap:5px;cursor:pointer">
            <input type="checkbox" data-flt-toggle="${escapeHtml(f.id)}" ${f.enabled ? 'checked' : ''} />
            <span>${escapeHtml(f.kind)}</span>
          </label>
          <button type="button" class="rs-icon-btn" data-flt-del="${escapeHtml(f.id)}" title="Remove Filter">✕</button>
        </div>
        <div class="rs-field-row">
          <span>Amount</span>
          <input type="number" step="${f.kind === 'vignette' || f.kind === 'curves' || f.kind === 'grayscale_bw' || f.kind === 'sepia_tone' ? '0.05' : '1'}" class="rs-input" data-flt-field="amount" data-flt-id="${escapeHtml(f.id)}" value="${f.amount}" />
        </div>
        ${
          f.secondary !== undefined
            ? `<div class="rs-field-row"><span>Secondary</span><input type="number" step="${f.kind === 'levels' || f.kind === 'unsharp_mask' ? '0.1' : '1'}" class="rs-input" data-flt-field="secondary" data-flt-id="${escapeHtml(f.id)}" value="${f.secondary}" /></div>`
            : ''
        }
      </div>
    `
    )
    .join('');

  return `
    <div class="rs-section">
      <div class="rs-section-hdr"><span>Brush Engine Preset</span></div>
      <div class="rs-field-row">
        <span>Tip</span>
        <select class="rs-select" id="rsBrushTipSelect">
          ${BRUSH_TIPS.map((b) => `<option value="${b.tip}"${doc.brush.tip === b.tip ? ' selected' : ''}>${escapeHtml(b.label)}</option>`).join('')}
        </select>
      </div>
      <div class="rs-field-grid-2">
        <label style="font-size:10px;color:var(--text-muted)">Size (px)<input type="number" min="2" max="180" class="rs-input" id="rsBrushSizeInput" value="${doc.brush.size}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Hardness<input type="number" min="0" max="1" step="0.05" class="rs-input" id="rsBrushHardInput" value="${doc.brush.hardness}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Opacity<input type="number" min="0.05" max="1" step="0.05" class="rs-input" id="rsBrushOpInput" value="${doc.brush.opacity}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Flow<input type="number" min="0.05" max="1" step="0.05" class="rs-input" id="rsBrushFlowInput" value="${doc.brush.flow}" /></label>
      </div>
    </div>

    <div class="rs-section">
      <div class="rs-section-hdr"><span>Layer Transform (${escapeHtml(active.name)})</span></div>
      <div class="rs-field-grid-2">
        <label style="font-size:10px;color:var(--text-muted)">Offset X<input type="number" class="rs-input" id="rsLayerTxInput" value="${active.transform.tx}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Offset Y<input type="number" class="rs-input" id="rsLayerTyInput" value="${active.transform.ty}" /></label>
      </div>
    </div>

    <div class="rs-section">
      <div class="rs-section-hdr"><span>Non-Destructive Smart Filters (${active.filters.length})</span></div>
      <div style="display:flex;gap:4px">
        <select class="rs-select" id="rsAddFilterSelect" style="flex:1">
          ${SMART_FILTERS.map((f) => `<option value="${f.kind}">${escapeHtml(f.label)}</option>`).join('')}
        </select>
        <button type="button" class="rs-btn" id="rsAddFilterBtn">+ Add</button>
      </div>
      ${filtersHtml || '<div style="font-size:10.5px;color:var(--text-muted)">No live smart filters on this layer yet. Add Brightness/Contrast, Hue/Sat, Levels, Curves, Gaussian Blur, Unsharp Mask, Vignette, Chromatic Aberration, etc.</div>'}
    </div>
  `;
}

function renderProofsTab(doc: RasterDocument, buf: RasterBuffer): string {
  const report = verifyRasterDocument(doc, buf);
  const cards = report.theorems
    .map(
      (t) => `
      <div class="rs-theorem-card">
        <div class="rs-theorem-top">
          <span class="rs-theorem-id">${escapeHtml(t.id)}</span>
          <span class="rs-theorem-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
        </div>
        <div class="rs-theorem-formula">${escapeHtml(t.formula)}</div>
        <div class="rs-theorem-detail">${escapeHtml(t.detail)}</div>
      </div>
    `
    )
    .join('');

  return `
    <div class="rs-section">
      <div class="rs-section-hdr">
        <span>Lean 4 Raster Proofs (${report.provedCount}/${report.totalTheorems})</span>
        <button type="button" class="rs-mini-btn" id="rsAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      ${cards}
    </div>
    <div class="rs-section">
      <div class="rs-section-hdr">
        <span>Generated Lean 4 Spec (0 sorry)</span>
        <button type="button" class="rs-mini-btn" id="rsExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="rs-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

function syncRasterToStudioGraph(state: StudioState, callbacks: StudioCallbacks): void {
  const graph: SpecGraph = rasterDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  callbacks.refreshAll({ rebuildPreview: false });
}

export function renderRasterStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): void {
  const host = document.getElementById('rasterStage');
  if (!host) return;

  const doc = runtime.doc;
  const buf = compositeRasterDocument(doc);
  runtime.cachedBuf = buf;
  const report = verifyRasterDocument(doc, buf);
  const proofClass = report.errorCount > 0 ? 'err' : report.warningCount > 0 ? 'warn' : 'ok';
  const overlayMarkup = renderSelectionOverlay(doc);
  const hasSel = doc.selection.kind !== 'none';

  host.innerHTML = `
    <div class="rs-topbar">
      <select class="rs-select" id="rsTemplateSelect" title="Load Formally Verified Raster Composition Template">
        <option value="studio_portrait_comp"${doc.id === 'rst_studio_comp' ? ' selected' : ''}>✦ Studio Lighting Comp</option>
        <option value="sunset_landscape_grade"${doc.id === 'rst_sunset_grade' ? ' selected' : ''}>☀ Alpine Sunset Grade</option>
        <option value="cyber_poster_fx"${doc.id === 'rst_cyber_fx' ? ' selected' : ''}>◈ Synthwave Prism FX</option>
        <option value="blank_canvas"${doc.id === 'rst_blank' ? ' selected' : ''}>□ Blank Canvas</option>
      </select>

      <button type="button" class="rs-btn${opts.isSplit ? ' active' : ''}" id="rsToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph ⇄ WYSIWYG Raster Split">◫ Graph ⇄ Raster</button>
      <button type="button" class="rs-btn" id="rsSyncToGraphBtn" title="Push live Raster Layer & Filter DAG into Studio Visual Node Graph">↺ Sync to Graph</button>
      <button type="button" class="rs-btn" id="rsPullFromGraphBtn" title="Import current Studio SpecGraph into Raster Studio">↻ From Graph</button>

      <span class="rs-topbar-sep"></span>

      <label class="rs-brush-pill" title="Brush Size">
        <span>Size ${doc.brush.size}px</span>
        <input type="range" min="4" max="96" step="2" id="rsTopBrushSize" value="${doc.brush.size}" />
      </label>

      ${
        hasSel
          ? `<button type="button" class="rs-btn" id="rsInvertSelBtn" title="Invert Selection">⇄ Invert</button>
             <button type="button" class="rs-btn" id="rsClearSelBtn" title="Deselect (Ctrl+D)">✕ Deselect</button>`
          : ''
      }

      <button type="button" class="rs-btn" id="rsUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo Raster Edit (Ctrl+Z)">↶</button>
      <button type="button" class="rs-btn" id="rsRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo Raster Edit (Ctrl+Y)">↷</button>

      <div class="rs-topbar-spacer"></div>

      <button type="button" class="rs-proof-pill ${proofClass}" id="rsProofPillBtn" title="Inspect all 10 Lean 4 Formal Raster Theorems">${escapeHtml(report.summary)}</button>
      <button type="button" class="rs-btn" id="rsExportPngBtn" title="Export Spec-Compliant Lossless Binary PNG">⬇ .png</button>
      <button type="button" class="rs-btn" id="rsExportLeanBtn" title="Export Sorry-Free Lean 4 Raster Specification">⬇ .lean</button>
    </div>

    <div class="rs-workspace">
      <aside class="rs-tool-rail" aria-label="Raster Painting & Retouching Tools">
        ${RASTER_TOOLS.map(
          (t) => `
          <button type="button" class="rs-tool-btn${doc.activeTool === t.id ? ' active' : ''}" data-rst-tool="${t.id}" title="${escapeHtml(t.title)}">
            <span>${t.icon}</span>
            <span class="rs-tool-key">${escapeHtml(t.key)}</span>
          </button>
          ${t.dividerAfter ? '<div class="rs-tool-divider"></div>' : ''}
        `
        ).join('')}
        <div class="rs-swatches" title="Foreground / Background Colors">
          <input type="color" class="rs-swatch-fg" id="rsFgColorInput" value="${escapeHtml(doc.foregroundColor)}" aria-label="Foreground Color" />
          <input type="color" class="rs-swatch-bg" id="rsBgColorInput" value="${escapeHtml(doc.backgroundColor)}" aria-label="Background Color" />
          <button type="button" class="rs-swatch-swap" id="rsSwapColorsBtn" title="Swap FG/BG Colors (Shift+X)">⇄</button>
        </div>
      </aside>

      <section class="rs-canvas-col">
        <div class="rs-canvas-viewport" id="rsCanvasViewport" data-tool="${escapeHtml(doc.activeTool)}">
          <div class="rs-canvas-stage" id="rsCanvasStage" style="width:${doc.canvas.width}px;height:${doc.canvas.height}px;transform:translate(${runtime.panX}px, ${runtime.panY}px) scale(${runtime.zoom})">
            <div class="rs-canvas-label">${escapeHtml(doc.title)} · ${doc.canvas.width}×${doc.canvas.height}px @ ${doc.canvas.dpi} DPI · ${doc.layers.length} layers</div>
            <canvas class="rs-pixel-canvas" id="rsPixelCanvas" width="${doc.canvas.width}" height="${doc.canvas.height}"></canvas>
            <svg class="rs-overlay-svg" id="rsOverlaySvg" viewBox="0 0 ${doc.canvas.width} ${doc.canvas.height}" width="${doc.canvas.width}" height="${doc.canvas.height}">
              ${overlayMarkup}
            </svg>
          </div>
        </div>
        <footer class="rs-statusbar">
          <div class="rs-status-left">
            <span class="rs-status-mono">Tool: ${escapeHtml(doc.activeTool)}</span>
            <span class="rs-status-mono" id="rsCursorReadout">X:${Math.round(runtime.cursorPos.x)} Y:${Math.round(runtime.cursorPos.y)} · ${escapeHtml(runtime.sampleHex)}</span>
            <span class="rs-status-hint">${
              doc.activeTool === 'brush'
                ? 'Drag to paint non-destructive pressure-sensitive brush strokes'
                : doc.activeTool === 'crop'
                  ? 'Drag crop rectangle across canvas to resize non-destructively'
                  : doc.activeTool === 'gradient'
                    ? 'Drag start → end to apply linear FG→BG gradient fill'
                    : 'Non-destructive Photoshop/Corel layer & smart-filter pipeline'
            }</span>
          </div>
          <div class="rs-status-right">
            <button type="button" class="rs-mini-btn" id="rsZoomOutBtn">−</button>
            <span class="rs-status-mono" id="rsZoomPctLabel">${Math.round(runtime.zoom * 100)}%</span>
            <button type="button" class="rs-mini-btn" id="rsZoomInBtn">+</button>
            <button type="button" class="rs-mini-btn" id="rsZoomFitBtn">Fit</button>
          </div>
        </footer>
      </section>

      <aside class="rs-right-rail" aria-label="Raster Layers, Filters & Proofs">
        <div class="rs-right-tabs" role="tablist">
          <button type="button" class="rs-right-tab${runtime.rightTab === 'layers' ? ' active' : ''}" data-rs-tab="layers">☰ Layers</button>
          <button type="button" class="rs-right-tab${runtime.rightTab === 'adjustments' ? ' active' : ''}" data-rs-tab="adjustments">◈ FX & Brush</button>
          <button type="button" class="rs-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-rs-tab="proofs">λ Proofs (${report.provedCount}/10)</button>
        </div>
        <div class="rs-right-body">
          ${
            runtime.rightTab === 'adjustments'
              ? renderAdjustmentsTab(doc)
              : runtime.rightTab === 'proofs'
                ? renderProofsTab(doc, buf)
                : renderLayersTab(doc, report.histogram)
          }
        </div>
      </aside>
    </div>
  `;

  // Blit composited RGBA Uint8ClampedArray onto live HTML5 <canvas>!
  const canvasEl = host.querySelector<HTMLCanvasElement>('#rsPixelCanvas');
  if (canvasEl) {
    const ctx2d = canvasEl.getContext('2d');
    if (ctx2d) {
      const imgData = new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height);
      ctx2d.putImageData(imgData, 0, 0);
    }
  }

  const rerender = () => renderRasterStudioStage(state, callbacks, opts);

  const computeFitZoom = (): number => {
    const vp = host.querySelector<HTMLElement>('#rsCanvasViewport');
    if (!vp) return opts.isSplit ? 0.54 : 0.86;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw < 80 || vh < 80) return opts.isSplit ? 0.54 : 0.86;
    const zx = (vw - 40) / Math.max(100, runtime.doc.canvas.width);
    const zy = (vh - 56) / Math.max(100, runtime.doc.canvas.height);
    return Number(Math.max(0.32, Math.min(1.25, Math.min(zx, zy))).toFixed(2));
  };

  if (hasAutoFittedRasterSplit !== opts.isSplit) {
    hasAutoFittedRasterSplit = opts.isSplit;
    requestAnimationFrame(() => {
      const fitted = computeFitZoom();
      if (Math.abs(fitted - runtime.zoom) > 0.02) {
        runtime.zoom = fitted;
        runtime.panX = 0;
        runtime.panY = 0;
        const st = host.querySelector<HTMLElement>('#rsCanvasStage');
        if (st) st.style.transform = `translate(0px, 0px) scale(${runtime.zoom})`;
        const pct = host.querySelector<HTMLElement>('#rsZoomPctLabel');
        if (pct) pct.textContent = `${Math.round(runtime.zoom * 100)}%`;
      }
    });
  }

  const clientToCanvas = (clientX: number, clientY: number): { x: number; y: number } => {
    const st = host.querySelector<HTMLElement>('#rsCanvasStage');
    if (!st) return { x: 0, y: 0 };
    const rect = st.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * runtime.doc.canvas.width;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * runtime.doc.canvas.height;
    return {
      x: Math.max(0, Math.min(runtime.doc.canvas.width, Number(x.toFixed(1)))),
      y: Math.max(0, Math.min(runtime.doc.canvas.height, Number(y.toFixed(1))))
    };
  };

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#rsTemplateSelect')?.addEventListener('change', (e) => {
    const tpl = (e.currentTarget as HTMLSelectElement).value as RasterTemplateId;
    runtime.doc = createRasterDocumentFromTemplate(tpl);
    if (opts.isSplit) syncRasterToStudioGraph(state, callbacks);
    rerender();
  });

  host.querySelector('#rsToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncRasterToStudioGraph(state, callbacks);
    opts.onToggleSplitMode();
  });

  host.querySelector('#rsSyncToGraphBtn')?.addEventListener('click', () => {
    syncRasterToStudioGraph(state, callbacks);
    rerender();
  });

  host.querySelector('#rsPullFromGraphBtn')?.addEventListener('click', () => {
    const g: SpecGraph = { title: state.appTitle, nodes: state.nodes, edges: state.edges };
    runtime.doc = specGraphToRasterDocument(g);
    rerender();
  });

  host.querySelector<HTMLInputElement>('#rsTopBrushSize')?.addEventListener('change', (e) => {
    const sz = Math.max(2, Math.min(180, Number((e.currentTarget as HTMLInputElement).value) || 24));
    runtime.doc = { ...runtime.doc, brush: { ...runtime.doc.brush, size: sz } };
    rerender();
  });

  host.querySelector('#rsInvertSelBtn')?.addEventListener('click', () => {
    runtime.doc = invertRasterSelection(runtime.doc);
    rerender();
  });
  host.querySelector('#rsClearSelBtn')?.addEventListener('click', () => {
    runtime.doc = clearRasterSelection(runtime.doc);
    rerender();
  });

  host.querySelector('#rsUndoBtn')?.addEventListener('click', () => {
    runtime.doc = undoRasterDoc(runtime.doc);
    rerender();
  });
  host.querySelector('#rsRedoBtn')?.addEventListener('click', () => {
    runtime.doc = redoRasterDoc(runtime.doc);
    rerender();
  });

  host.querySelector('#rsProofPillBtn')?.addEventListener('click', () => {
    runtime.rightTab = 'proofs';
    rerender();
  });

  host.querySelector('#rsExportPngBtn')?.addEventListener('click', () => {
    const pngBytes = encodeRgbaToPng(runtime.cachedBuf ?? compositeRasterDocument(runtime.doc));
    downloadBlob(`${runtime.doc.id || 'raster'}.png`, new Blob([new Uint8Array(pngBytes)], { type: 'image/png' }));
  });

  const doExportLean = () => {
    const rep = verifyRasterDocument(runtime.doc, runtime.cachedBuf ?? undefined);
    downloadBlob(`${runtime.doc.id || 'raster'}.lean`, new Blob([rep.lean4Spec], { type: 'text/plain;charset=utf-8' }));
  };
  host.querySelector('#rsExportLeanBtn')?.addEventListener('click', doExportLean);
  host.querySelector('#rsExportLeanInlineBtn')?.addEventListener('click', doExportLean);

  // Left Tool Rail & Swatches
  host.querySelectorAll<HTMLButtonElement>('[data-rst-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, activeTool: btn.dataset.rstTool as RasterToolId };
      rerender();
    });
  });

  host.querySelector<HTMLInputElement>('#rsFgColorInput')?.addEventListener('input', (e) => {
    runtime.doc = { ...runtime.doc, foregroundColor: (e.currentTarget as HTMLInputElement).value };
  });
  host.querySelector<HTMLInputElement>('#rsBgColorInput')?.addEventListener('input', (e) => {
    runtime.doc = { ...runtime.doc, backgroundColor: (e.currentTarget as HTMLInputElement).value };
  });
  host.querySelector('#rsSwapColorsBtn')?.addEventListener('click', () => {
    runtime.doc = {
      ...runtime.doc,
      foregroundColor: runtime.doc.backgroundColor,
      backgroundColor: runtime.doc.foregroundColor
    };
    rerender();
  });

  // Zoom HUD
  host.querySelector('#rsZoomOutBtn')?.addEventListener('click', () => {
    runtime.zoom = Math.max(0.3, Number((runtime.zoom - 0.12).toFixed(2)));
    rerender();
  });
  host.querySelector('#rsZoomInBtn')?.addEventListener('click', () => {
    runtime.zoom = Math.min(3.0, Number((runtime.zoom + 0.12).toFixed(2)));
    rerender();
  });
  host.querySelector('#rsZoomFitBtn')?.addEventListener('click', () => {
    runtime.zoom = computeFitZoom();
    runtime.panX = 0;
    runtime.panY = 0;
    rerender();
  });

  // Right Tabs
  host.querySelectorAll<HTMLButtonElement>('[data-rs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.rightTab = btn.dataset.rsTab as RasterRightTab;
      rerender();
    });
  });

  // Layers Tab bindings
  const activeLayer = runtime.doc.layers.find((l) => l.id === runtime.doc.activeLayerId);
  host.querySelector('#rsAddPixelLayerBtn')?.addEventListener('click', () => {
    runtime.doc = addRasterLayer(runtime.doc, 'pixel');
    if (opts.isSplit) syncRasterToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector('#rsAddAdjLayerBtn')?.addEventListener('click', () => {
    runtime.doc = addRasterLayer(runtime.doc, 'adjustment');
    if (opts.isSplit) syncRasterToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector<HTMLSelectElement>('#rsLayerBlendSelect')?.addEventListener('change', (e) => {
    if (!activeLayer) return;
    runtime.doc = setLayerBlendMode(runtime.doc, activeLayer.id, (e.currentTarget as HTMLSelectElement).value as RasterBlendMode);
    rerender();
  });
  host.querySelector<HTMLInputElement>('#rsLayerOpacitySlider')?.addEventListener('change', (e) => {
    if (!activeLayer) return;
    runtime.doc = updateRasterLayer(runtime.doc, activeLayer.id, { opacity: Number((e.currentTarget as HTMLInputElement).value) }, 'Layer Opacity');
    rerender();
  });
  host.querySelector('#rsToggleMaskBtn')?.addEventListener('click', () => {
    if (!activeLayer) return;
    runtime.doc = toggleLayerMask(runtime.doc, activeLayer.id);
    rerender();
  });
  host.querySelector('#rsToggleClipBtn')?.addEventListener('click', () => {
    if (!activeLayer) return;
    runtime.doc = updateRasterLayer(runtime.doc, activeLayer.id, { clippingMask: !activeLayer.clippingMask }, 'Toggle Clipping Mask');
    rerender();
  });
  host.querySelector('#rsDupLayerBtn')?.addEventListener('click', () => {
    if (!activeLayer) return;
    runtime.doc = duplicateRasterLayer(runtime.doc, activeLayer.id);
    rerender();
  });
  host.querySelector('#rsDelLayerBtn')?.addEventListener('click', () => {
    if (!activeLayer) return;
    runtime.doc = deleteRasterLayer(runtime.doc, activeLayer.id);
    rerender();
  });

  host.querySelectorAll<HTMLElement>('[data-select-layer]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      runtime.doc = { ...runtime.doc, activeLayerId: row.dataset.selectLayer! };
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-layer-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = reorderRasterLayer(runtime.doc, btn.dataset.layerUp!, 'up');
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-layer-down]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = reorderRasterLayer(runtime.doc, btn.dataset.layerDown!, 'down');
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-layer-vis]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.layerVis!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) {
        runtime.doc = updateRasterLayer(runtime.doc, id, { visible: !l.visible }, 'Toggle Visibility');
        rerender();
      }
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-layer-lock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.layerLock!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) {
        runtime.doc = updateRasterLayer(runtime.doc, id, { locked: !l.locked }, 'Toggle Lock');
        rerender();
      }
    });
  });

  // Adjustments & Brush Tab bindings
  host.querySelector<HTMLSelectElement>('#rsBrushTipSelect')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, brush: { ...runtime.doc.brush, tip: (e.currentTarget as HTMLSelectElement).value as BrushTipKind } };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#rsBrushSizeInput')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, brush: { ...runtime.doc.brush, size: Math.max(2, Number((e.currentTarget as HTMLInputElement).value) || 24) } };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#rsBrushHardInput')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, brush: { ...runtime.doc.brush, hardness: Math.max(0, Math.min(1, Number((e.currentTarget as HTMLInputElement).value) || 0.5)) } };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#rsBrushOpInput')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, brush: { ...runtime.doc.brush, opacity: Math.max(0.05, Math.min(1, Number((e.currentTarget as HTMLInputElement).value) || 0.9)) } };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#rsBrushFlowInput')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, brush: { ...runtime.doc.brush, flow: Math.max(0.05, Math.min(1, Number((e.currentTarget as HTMLInputElement).value) || 0.85)) } };
    rerender();
  });

  if (activeLayer) {
    host.querySelector<HTMLInputElement>('#rsLayerTxInput')?.addEventListener('change', (e) => {
      runtime.doc = updateRasterLayer(runtime.doc, activeLayer.id, { transform: { ...activeLayer.transform, tx: Number((e.currentTarget as HTMLInputElement).value) || 0 } }, 'Move Layer X');
      rerender();
    });
    host.querySelector<HTMLInputElement>('#rsLayerTyInput')?.addEventListener('change', (e) => {
      runtime.doc = updateRasterLayer(runtime.doc, activeLayer.id, { transform: { ...activeLayer.transform, ty: Number((e.currentTarget as HTMLInputElement).value) || 0 } }, 'Move Layer Y');
      rerender();
    });

    host.querySelector('#rsAddFilterBtn')?.addEventListener('click', () => {
      const sel = host.querySelector<HTMLSelectElement>('#rsAddFilterSelect');
      if (!sel) return;
      runtime.doc = addFilterToLayer(runtime.doc, activeLayer.id, sel.value as RasterFilterKind);
      if (opts.isSplit) syncRasterToStudioGraph(state, callbacks);
      rerender();
    });
    host.querySelectorAll<HTMLInputElement>('[data-flt-toggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        runtime.doc = updateLayerFilter(runtime.doc, activeLayer.id, chk.dataset.fltToggle!, { enabled: chk.checked });
        rerender();
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-flt-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runtime.doc = removeLayerFilter(runtime.doc, activeLayer.id, btn.dataset.fltDel!);
        rerender();
      });
    });
    host.querySelectorAll<HTMLInputElement>('[data-flt-field]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const fld = inp.dataset.fltField as 'amount' | 'secondary';
        runtime.doc = updateLayerFilter(runtime.doc, activeLayer.id, inp.dataset.fltId!, { [fld]: Number(inp.value) });
        rerender();
      });
    });
  }

  // Proofs tab Auto-Repair
  host.querySelector('#rsAutoRepairBtn')?.addEventListener('click', () => {
    const { doc: repaired } = autoRepairRasterDocument(runtime.doc);
    runtime.doc = repaired;
    rerender();
  });

  // Interactive Canvas Pointer Engine (Brush, Eraser, Clone Stamp, Dodge/Burn, Bucket Fill, Gradient, Marquee/Lasso/Magic Wand, Crop, Move, Eyedropper, Hand)
  const vp = host.querySelector<HTMLElement>('#rsCanvasViewport');
  if (vp) {
    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const pt = clientToCanvas(e.clientX, e.clientY);
      const tool = runtime.doc.activeTool;

      if (tool === 'hand') {
        runtime.drag = { mode: 'pan', startClientX: e.clientX, startClientY: e.clientY, origPanX: runtime.panX, origPanY: runtime.panY };
        vp.setPointerCapture(e.pointerId);
        return;
      }

      if (tool === 'eyedropper' && runtime.cachedBuf) {
        const px = samplePixelRgba(runtime.cachedBuf, pt.x, pt.y);
        runtime.sampleHex = px.hex;
        runtime.doc = { ...runtime.doc, foregroundColor: px.hex };
        rerender();
        return;
      }

      if (tool === 'magic_wand' && runtime.cachedBuf) {
        const wandSel = computeMagicWandSelection(runtime.cachedBuf, pt.x, pt.y, 34);
        runtime.doc = setRasterSelection(runtime.doc, wandSel);
        rerender();
        return;
      }

      if (tool === 'bucket_fill') {
        const sel = runtime.doc.selection;
        runtime.doc = applyRasterFill(runtime.doc, runtime.doc.activeLayerId, {
          kind: 'solid',
          color1: runtime.doc.foregroundColor,
          x1: 0,
          y1: 0,
          x2: runtime.doc.canvas.width,
          y2: runtime.doc.canvas.height,
          opacity: runtime.doc.brush.opacity,
          bounds: sel.kind !== 'none' ? { x: sel.x, y: sel.y, width: sel.width, height: sel.height } : undefined
        });
        rerender();
        return;
      }

      if (tool === 'move') {
        const al = runtime.doc.layers.find((l) => l.id === runtime.doc.activeLayerId);
        if (al && !al.locked) {
          runtime.drag = { mode: 'move_layer', startX: pt.x, startY: pt.y, origTx: al.transform.tx, origTy: al.transform.ty };
          vp.setPointerCapture(e.pointerId);
        }
        return;
      }

      if (tool === 'marquee_rect' || tool === 'marquee_ellipse' || tool === 'crop') {
        runtime.drag = { mode: 'marquee', tool, x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y };
        vp.setPointerCapture(e.pointerId);
        return;
      }

      if (tool === 'lasso') {
        runtime.drag = { mode: 'lasso', points: [pt] };
        vp.setPointerCapture(e.pointerId);
        return;
      }

      if (tool === 'gradient') {
        runtime.drag = { mode: 'gradient', x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y };
        vp.setPointerCapture(e.pointerId);
        return;
      }

      if (tool === 'brush' || tool === 'eraser' || tool === 'clone_stamp' || tool === 'dodge_burn') {
        const tip: BrushTipKind =
          tool === 'eraser'
            ? 'eraser'
            : tool === 'clone_stamp'
              ? 'clone_stamp'
              : tool === 'dodge_burn'
                ? e.altKey
                  ? 'burn'
                  : 'dodge'
                : runtime.doc.brush.tip;
        runtime.drag = { mode: 'paint', tip, points: [{ x: pt.x, y: pt.y, pressure: e.pressure > 0 ? e.pressure : 0.85 }] };
        vp.setPointerCapture(e.pointerId);
      }
    });

    vp.addEventListener('pointermove', (e) => {
      const pt = clientToCanvas(e.clientX, e.clientY);
      runtime.cursorPos = pt;
      if (runtime.cachedBuf) {
        const px = samplePixelRgba(runtime.cachedBuf, pt.x, pt.y);
        runtime.sampleHex = px.hex;
      }
      const readout = host.querySelector('#rsCursorReadout');
      if (readout) readout.textContent = `X:${Math.round(pt.x)} Y:${Math.round(pt.y)} · ${runtime.sampleHex}`;

      if (!runtime.drag) return;
      if (runtime.drag.mode === 'pan') {
        runtime.panX = runtime.drag.origPanX + (e.clientX - runtime.drag.startClientX);
        runtime.panY = runtime.drag.origPanY + (e.clientY - runtime.drag.startClientY);
        const st = host.querySelector<HTMLElement>('#rsCanvasStage');
        if (st) st.style.transform = `translate(${runtime.panX}px, ${runtime.panY}px) scale(${runtime.zoom})`;
      } else if (runtime.drag.mode === 'marquee') {
        runtime.drag.x1 = pt.x;
        runtime.drag.y1 = pt.y;
        const ov = host.querySelector('#rsOverlaySvg');
        if (ov) ov.innerHTML = renderSelectionOverlay(runtime.doc);
      } else if (runtime.drag.mode === 'gradient') {
        runtime.drag.x1 = pt.x;
        runtime.drag.y1 = pt.y;
        const ov = host.querySelector('#rsOverlaySvg');
        if (ov) ov.innerHTML = renderSelectionOverlay(runtime.doc);
      } else if (runtime.drag.mode === 'lasso') {
        runtime.drag.points.push(pt);
        const ov = host.querySelector('#rsOverlaySvg');
        if (ov) ov.innerHTML = renderSelectionOverlay(runtime.doc);
      } else if (runtime.drag.mode === 'paint') {
        runtime.drag.points.push({ x: pt.x, y: pt.y, pressure: e.pressure > 0 ? e.pressure : 0.85 });
        const ov = host.querySelector('#rsOverlaySvg');
        if (ov) ov.innerHTML = renderSelectionOverlay(runtime.doc);
      }
    });

    vp.addEventListener('pointerup', (e) => {
      if (!runtime.drag) return;
      const finished = runtime.drag;
      runtime.drag = null;
      const pt = clientToCanvas(e.clientX, e.clientY);

      if (finished.mode === 'paint') {
        runtime.doc = appendBrushStroke(runtime.doc, runtime.doc.activeLayerId, finished.points, { tip: finished.tip });
        rerender();
      } else if (finished.mode === 'move_layer') {
        const dx = Math.round(pt.x - finished.startX);
        const dy = Math.round(pt.y - finished.startY);
        const al = runtime.doc.layers.find((l) => l.id === runtime.doc.activeLayerId);
        if (al && (dx !== 0 || dy !== 0)) {
          runtime.doc = updateRasterLayer(
            runtime.doc,
            al.id,
            { transform: { ...al.transform, tx: finished.origTx + dx, ty: finished.origTy + dy } },
            'Move Layer'
          );
        }
        rerender();
      } else if (finished.mode === 'marquee') {
        const x = Math.min(finished.x0, finished.x1);
        const y = Math.min(finished.y0, finished.y1);
        const w = Math.abs(finished.x1 - finished.x0);
        const h = Math.abs(finished.y1 - finished.y0);
        if (w >= 8 && h >= 8) {
          if (finished.tool === 'crop') {
            runtime.doc = cropRasterDocument(runtime.doc, x, y, w, h);
          } else {
            runtime.doc = setRasterSelection(runtime.doc, {
              kind: finished.tool === 'marquee_ellipse' ? 'ellipse' : 'rect',
              x,
              y,
              width: w,
              height: h,
              featherPx: 2,
              inverted: false
            });
          }
        }
        rerender();
      } else if (finished.mode === 'lasso' && finished.points.length >= 3) {
        const xs = finished.points.map((p) => p.x);
        const ys = finished.points.map((p) => p.y);
        runtime.doc = setRasterSelection(runtime.doc, {
          kind: 'lasso',
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(4, Math.max(...xs) - Math.min(...xs)),
          height: Math.max(4, Math.max(...ys) - Math.min(...ys)),
          polygon: finished.points,
          featherPx: 1,
          inverted: false
        });
        rerender();
      } else if (finished.mode === 'gradient') {
        const sel = runtime.doc.selection;
        runtime.doc = applyRasterFill(runtime.doc, runtime.doc.activeLayerId, {
          kind: 'linear_gradient',
          color1: runtime.doc.foregroundColor,
          color2: runtime.doc.backgroundColor,
          x1: finished.x0,
          y1: finished.y0,
          x2: finished.x1 === finished.x0 ? finished.x0 + 180 : finished.x1,
          y2: finished.y1,
          opacity: runtime.doc.brush.opacity,
          bounds: sel.kind !== 'none' ? { x: sel.x, y: sel.y, width: sel.width, height: sel.height } : undefined
        });
        rerender();
      }
    });
  }
}

export function handleRasterStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoRasterDoc(runtime.doc);
    renderRasterStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    runtime.doc = redoRasterDoc(runtime.doc);
    renderRasterStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    runtime.doc = clearRasterSelection(runtime.doc);
    renderRasterStudioStage(state, callbacks, opts);
    return true;
  }
  if (e.shiftKey && e.key.toLowerCase() === 'x') {
    e.preventDefault();
    runtime.doc = {
      ...runtime.doc,
      foregroundColor: runtime.doc.backgroundColor,
      backgroundColor: runtime.doc.foregroundColor
    };
    renderRasterStudioStage(state, callbacks, opts);
    return true;
  }
  if (!e.metaKey && !e.ctrlKey && !e.altKey) {
    const map: Record<string, RasterToolId> = {
      v: 'move',
      m: 'marquee_rect',
      e: 'marquee_ellipse',
      l: 'lasso',
      w: 'magic_wand',
      c: 'crop',
      b: 'brush',
      x: 'eraser',
      g: 'bucket_fill',
      d: 'gradient',
      s: 'clone_stamp',
      o: 'dodge_burn',
      i: 'eyedropper',
      h: 'hand'
    };
    const matched = map[e.key.toLowerCase()];
    if (matched) {
      e.preventDefault();
      runtime.doc = { ...runtime.doc, activeTool: matched };
      renderRasterStudioStage(state, callbacks, opts);
      return true;
    }
  }
  return false;
}
