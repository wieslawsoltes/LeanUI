/**
 * LeanUI Vector Graphics Studio Stage
 * Adobe Illustrator / CorelDRAW Class — Dual-Mode (Procedural Graph ⇄ WYSIWYG) + Lean 4 Formally Verified.
 * Built 100% on top of the zero-DOM reusable `@leanui/core` vector-studio engine.
 */
import {
  addLayer,
  addModifierToNode,
  addVectorNode,
  alignVectorNodes,
  applyEyedropperStyle,
  autoRepairVectorDocument,
  convertNodeToCurves,
  createLiveBooleanOp,
  createVectorDocumentFromTemplate,
  defaultStroke,
  defaultTransform,
  deleteBezierAnchor,
  deleteVectorNodes,
  duplicateVectorNodes,
  escapeHtml,
  evaluateVectorDocument,
  insertAnchorOnPath,
  moveBezierAnchor,
  moveBezierHandle,
  moveVectorNodes,
  redoVectorDoc,
  removeModifier,
  renderVectorDocumentToSvg,
  resizeVectorNode,
  rotateVectorNode,
  setBezierPointType,
  setLayerClipMask,
  specGraphToVectorDocument,
  uid,
  undoVectorDoc,
  updateLayer,
  updateModifier,
  updateVectorNode,
  vectorDocumentToSpecGraph,
  verifyVectorDocument,
  zOrderNode,
  type BezierAnchor,
  type BezierPointType,
  type EvaluatedVectorShape,
  type SpecGraph,
  type Vec2,
  type VectorBlendMode,
  type VectorBooleanOpKind,
  type VectorDocument,
  type VectorModifierKind,
  type VectorNode,
  type VectorPaint,
  type VectorTemplateId,
  type VectorToolId
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';

export type VectorRightTab = 'layers' | 'inspector' | 'proofs';

interface VectorStageRuntime {
  doc: VectorDocument;
  rightTab: VectorRightTab;
  zoom: number;
  panX: number;
  panY: number;
  cursorPos: Vec2;
  /** Live pen tool drafting anchors */
  penDraft: BezierAnchor[];
  /** Live drag state */
  drag:
    | null
    | {
        mode: 'move_nodes';
        startCanvas: Vec2;
        lastCanvas: Vec2;
        nodeIds: string[];
      }
    | {
        mode: 'draw_shape';
        tool: VectorToolId;
        startCanvas: Vec2;
        currentCanvas: Vec2;
      }
    | {
        mode: 'pan';
        startClient: Vec2;
        origPanX: number;
        origPanY: number;
      }
    | {
        mode: 'drag_anchor';
        nodeId: string;
        subpathId: string;
        anchorId: string;
      }
    | {
        mode: 'drag_handle';
        nodeId: string;
        subpathId: string;
        anchorId: string;
        which: 'in' | 'out';
      }
    | {
        mode: 'rotate_node';
        nodeId: string;
        center: Vec2;
      }
    | {
        mode: 'scale_node';
        nodeId: string;
        center: Vec2;
        origDist: number;
        origScaleX: number;
        origScaleY: number;
      };
  lastSyncedGraphSignature: string;
}

const runtime: VectorStageRuntime = {
  doc: createVectorDocumentFromTemplate('emblem_badge'),
  rightTab: 'inspector',
  zoom: 0.72,
  panX: 0,
  panY: 0,
  cursorPos: { x: 400, y: 270 },
  penDraft: [],
  drag: null,
  lastSyncedGraphSignature: ''
};
let hasAutoFittedForSplitState: boolean | null = null;

export function getActiveVectorDocument(): VectorDocument {
  return runtime.doc;
}

export function setActiveVectorDocument(doc: VectorDocument): void {
  runtime.doc = doc;
}

export function setActiveVectorRightTab(tab: VectorRightTab): void {
  runtime.rightTab = tab;
}

export function setActiveVectorTool(tool: VectorToolId): void {
  runtime.doc = { ...runtime.doc, activeTool: tool };
  runtime.penDraft = [];
}

const TOOLS: Array<{ id: VectorToolId; icon: string; key: string; title: string; dividerAfter?: boolean }> = [
  { id: 'select', icon: '↖', key: 'V', title: 'Select & Transform Tool (V)' },
  { id: 'direct_select', icon: '⬡', key: 'A', title: 'Direct Selection / Bézier Node Tool (A)' },
  { id: 'pen', icon: '✒', key: 'P', title: 'Cubic Bézier Pen Tool (P)', dividerAfter: true },
  { id: 'rect', icon: '▭', key: 'M', title: 'Rectangle Tool (M)' },
  { id: 'ellipse', icon: '◯', key: 'L', title: 'Ellipse Tool (L)' },
  { id: 'polygon', icon: '⬠', key: 'Y', title: 'Polygon Tool (Y)' },
  { id: 'star', icon: '★', key: 'S', title: 'Star Tool (S)' },
  { id: 'line', icon: '╱', key: '\\', title: 'Line Tool (\\)', dividerAfter: true },
  { id: 'text', icon: 'T', key: 'T', title: 'Typography Tool (T)' },
  { id: 'knife', icon: '✂', key: 'K', title: 'Knife Split-Segment Tool (K)' },
  { id: 'eyedropper', icon: '💧', key: 'I', title: 'Eyedropper Copy Style Tool (I)' },
  { id: 'hand', icon: '✋', key: 'H', title: 'Hand Pan Tool (H)' }
];

const MODIFIER_OPTIONS: Array<{ kind: VectorModifierKind; label: string }> = [
  { kind: 'round_corners', label: 'Round Corners' },
  { kind: 'offset_path', label: 'Offset Path' },
  { kind: 'zig_zag', label: 'Zig Zag' },
  { kind: 'pucker_bloat', label: 'Pucker & Bloat' },
  { kind: 'mirror_symmetry', label: 'Mirror Symmetry' },
  { kind: 'linear_array', label: 'Linear Array' },
  { kind: 'radial_array', label: 'Radial Array' },
  { kind: 'drop_shadow', label: 'Drop Shadow' },
  { kind: 'gaussian_blur', label: 'Gaussian Blur' }
];

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function snapCoord(v: number, doc: VectorDocument): number {
  if (!doc.artboard.snapToGrid) return Math.round(v);
  const step = Math.max(2, doc.artboard.gridSize || 20);
  return Math.round(v / (step / 2)) * (step / 2);
}

function paintHexForInput(paint: VectorPaint): string {
  if (paint.kind === 'solid') return paint.color;
  if (paint.kind === 'linear_gradient' || paint.kind === 'radial_gradient') {
    return paint.stops[0]?.color || '#2563eb';
  }
  return '#2563eb';
}

function renderGridOverlay(doc: VectorDocument): string {
  if (!doc.artboard.showGrid) return '';
  const g = Math.max(10, doc.artboard.gridSize || 20);
  return `
    <defs>
      <pattern id="vsGridPat" width="${g}" height="${g}" patternUnits="userSpaceOnUse">
        <path d="M ${g} 0 L 0 0 0 ${g}" fill="none" stroke="rgba(100,116,139,0.16)" stroke-width="0.75" />
      </pattern>
    </defs>
    <rect x="0" y="0" width="${doc.artboard.width}" height="${doc.artboard.height}" fill="url(#vsGridPat)" />
  `;
}

function renderSelectionOverlay(doc: VectorDocument, evaluated: EvaluatedVectorShape[]): string {
  const parts: string[] = [renderGridOverlay(doc)];

  // 1. Live rubber-band shape drawing preview
  if (runtime.drag && runtime.drag.mode === 'draw_shape') {
    const { startCanvas, currentCanvas, tool } = runtime.drag;
    const x = Math.min(startCanvas.x, currentCanvas.x);
    const y = Math.min(startCanvas.y, currentCanvas.y);
    const w = Math.abs(currentCanvas.x - startCanvas.x);
    const h = Math.abs(currentCanvas.y - startCanvas.y);
    if (tool === 'line') {
      parts.push(
        `<line x1="${startCanvas.x}" y1="${startCanvas.y}" x2="${currentCanvas.x}" y2="${currentCanvas.y}" stroke="#2563eb" stroke-width="2" stroke-dasharray="4,3" />`
      );
    } else if (tool === 'ellipse') {
      parts.push(
        `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="rgba(37,99,235,0.12)" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4,3" />`
      );
    } else {
      parts.push(
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(37,99,235,0.12)" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4,3" />`
      );
    }
  }

  // 2. Live Pen Tool drafting polyline & anchors
  if (runtime.penDraft.length > 0) {
    const d = runtime.penDraft
      .map((a, i) => `${i === 0 ? 'M' : 'L'} ${a.x} ${a.y}`)
      .join(' ');
    parts.push(`<path d="${d}" fill="none" stroke="#2563eb" stroke-width="2" stroke-dasharray="5,3" />`);
    for (const a of runtime.penDraft) {
      parts.push(`<circle cx="${a.x}" cy="${a.y}" r="4.5" fill="#ffffff" stroke="#2563eb" stroke-width="2" />`);
    }
  }

  // 3. Selected shape bounding boxes, resize/rotate handles, or Direct-Select Bézier handles!
  const selectedEvals = evaluated.filter((ev) => doc.selectedIds.includes(ev.node.id));
  for (const ev of selectedEvals) {
    const bb = ev.bbox;
    if (doc.activeTool === 'direct_select' && ev.node.kind === 'path') {
      // Render Bézier control polygon, tangent handles, and draggable anchor points!
      const tx = ev.node.transform.tx || 0;
      const ty = ev.node.transform.ty || 0;
      if (ev.svgPathD) {
        parts.push(`<path d="${escapeHtml(ev.svgPathD)}" fill="none" stroke="#2563eb" stroke-width="1.4" opacity="0.8" />`);
      }
      for (const sp of ev.node.geometry.subpaths) {
        for (const a of sp.anchors) {
          const ax = a.x + tx;
          const ay = a.y + ty;
          const isSelAnchor =
            doc.selectedAnchor?.nodeId === ev.node.id &&
            doc.selectedAnchor?.subpathId === sp.id &&
            doc.selectedAnchor?.anchorId === a.id;

          if (a.handleIn) {
            const hx = a.handleIn.x + tx;
            const hy = a.handleIn.y + ty;
            parts.push(`<line x1="${ax}" y1="${ay}" x2="${hx}" y2="${hy}" stroke="#0ea5e9" stroke-width="1.25" />`);
            parts.push(
              `<circle class="vs-interactive-handle" data-handle-kind="in" data-node-id="${escapeHtml(ev.node.id)}" data-sp-id="${escapeHtml(sp.id)}" data-anc-id="${escapeHtml(a.id)}" cx="${hx}" cy="${hy}" r="4.2" fill="#0ea5e9" stroke="#ffffff" stroke-width="1.5" />`
            );
          }
          if (a.handleOut) {
            const hx = a.handleOut.x + tx;
            const hy = a.handleOut.y + ty;
            parts.push(`<line x1="${ax}" y1="${ay}" x2="${hx}" y2="${hy}" stroke="#0ea5e9" stroke-width="1.25" />`);
            parts.push(
              `<circle class="vs-interactive-handle" data-handle-kind="out" data-node-id="${escapeHtml(ev.node.id)}" data-sp-id="${escapeHtml(sp.id)}" data-anc-id="${escapeHtml(a.id)}" cx="${hx}" cy="${hy}" r="4.2" fill="#0ea5e9" stroke="#ffffff" stroke-width="1.5" />`
            );
          }
          if (a.pointType === 'corner') {
            parts.push(
              `<rect class="vs-interactive-handle" data-anchor-drag="1" data-node-id="${escapeHtml(ev.node.id)}" data-sp-id="${escapeHtml(sp.id)}" data-anc-id="${escapeHtml(a.id)}" x="${ax - 4.5}" y="${ay - 4.5}" width="9" height="9" fill="${isSelAnchor ? '#2563eb' : '#ffffff'}" stroke="#2563eb" stroke-width="1.8" />`
            );
          } else {
            parts.push(
              `<circle class="vs-interactive-handle" data-anchor-drag="1" data-node-id="${escapeHtml(ev.node.id)}" data-sp-id="${escapeHtml(sp.id)}" data-anc-id="${escapeHtml(a.id)}" cx="${ax}" cy="${ay}" r="5" fill="${isSelAnchor ? '#2563eb' : '#ffffff'}" stroke="#2563eb" stroke-width="1.8" />`
            );
          }
        }
      }
    } else if (bb.width > 0 || bb.height > 0) {
      parts.push(
        `<rect x="${bb.minX}" y="${bb.minY}" width="${bb.width}" height="${bb.height}" fill="none" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4,2" />`
      );
      if (selectedEvals.length === 1) {
        const cx = (bb.minX + bb.maxX) / 2;
        const handles: Vec2[] = [
          { x: bb.minX, y: bb.minY },
          { x: cx, y: bb.minY },
          { x: bb.maxX, y: bb.minY },
          { x: bb.maxX, y: (bb.minY + bb.maxY) / 2 },
          { x: bb.maxX, y: bb.maxY },
          { x: cx, y: bb.maxY },
          { x: bb.minX, y: bb.maxY },
          { x: bb.minX, y: (bb.minY + bb.maxY) / 2 }
        ];
        // Rotation stem & knob
        parts.push(`<line x1="${cx}" y1="${bb.minY}" x2="${cx}" y2="${bb.minY - 22}" stroke="#2563eb" stroke-width="1.3" />`);
        parts.push(
          `<circle class="vs-interactive-handle" data-rotate-node="${escapeHtml(ev.node.id)}" cx="${cx}" cy="${bb.minY - 24}" r="5" fill="#ffffff" stroke="#2563eb" stroke-width="1.8" />`
        );
        for (const h of handles) {
          parts.push(
            `<rect class="vs-interactive-handle" data-scale-node="${escapeHtml(ev.node.id)}" x="${h.x - 4}" y="${h.y - 4}" width="8" height="8" rx="1.5" fill="#ffffff" stroke="#2563eb" stroke-width="1.6" />`
          );
        }
      }
    }
  }

  return parts.join('\n');
}

function renderLayersTab(doc: VectorDocument): string {
  const layersHtml = [...doc.layers]
    .reverse()
    .map((layer) => {
      const isActive = doc.activeLayerId === layer.id;
      const shapes = doc.nodes.filter((n) => n.layerId === layer.id).reverse();
      const shapeRows = shapes
        .map((n) => {
          const sel = doc.selectedIds.includes(n.id);
          const isMask = layer.clipMaskNodeId === n.id;
          return `
            <div class="vs-shape-row${sel ? ' selected' : ''}" data-select-node="${escapeHtml(n.id)}">
              <span class="vs-shape-kind-badge">${escapeHtml(n.kind)}</span>
              <span class="vs-layer-name" title="${escapeHtml(n.name)}">${escapeHtml(n.name)}${isMask ? ' ◐' : ''}</span>
              ${n.modifiers.length > 0 ? `<span class="vs-shape-kind-badge">fx:${n.modifiers.length}</span>` : ''}
              <button type="button" class="vs-icon-btn" data-z-up="${escapeHtml(n.id)}" title="Bring Forward">▲</button>
              <button type="button" class="vs-icon-btn" data-z-down="${escapeHtml(n.id)}" title="Send Backward">▼</button>
              <button type="button" class="vs-icon-btn" data-toggle-node-vis="${escapeHtml(n.id)}" title="Toggle Visibility">${n.visible ? '👁' : '◌'}</button>
            </div>
          `;
        })
        .join('');

      return `
        <div class="vs-layer-card${isActive ? ' active' : ''}">
          <div class="vs-layer-hdr" data-activate-layer="${escapeHtml(layer.id)}">
            <span class="vs-layer-dot" style="background:${escapeHtml(layer.colorTag)}"></span>
            <span class="vs-layer-name">${escapeHtml(layer.name)} (${shapes.length})</span>
            <button type="button" class="vs-icon-btn" data-toggle-layer-vis="${escapeHtml(layer.id)}" title="Toggle Layer Visibility">${layer.visible ? '👁' : '◌'}</button>
            <button type="button" class="vs-icon-btn" data-toggle-layer-lock="${escapeHtml(layer.id)}" title="Lock Layer">${layer.locked ? '🔒' : '🔓'}</button>
          </div>
          <div class="vs-shape-list">
            ${shapeRows || '<div class="vs-shape-row" style="opacity:0.55;cursor:default">Empty layer</div>'}
          </div>
        </div>
      `;
    })
    .join('');

  const selNode = doc.nodes.find((n) => n.id === doc.selectedIds[0]);
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);

  return `
    <div class="vs-section">
      <div class="vs-section-hdr">
        <span>Layers (${doc.layers.length})</span>
        <div style="display:flex;gap:4px">
          <button type="button" class="vs-mini-btn" id="vsAddLayerBtn">+ Layer</button>
          ${
            selNode && activeLayer
              ? `<button type="button" class="vs-mini-btn" id="vsToggleClipMaskBtn" title="Toggle selected shape as Clip Mask for active layer">${activeLayer.clipMaskNodeId === selNode.id ? 'Clear Mask' : '◐ Clip Mask'}</button>`
              : ''
          }
        </div>
      </div>
      ${layersHtml}
    </div>
  `;
}

function renderInspectorTab(doc: VectorDocument): string {
  const selected = doc.nodes.filter((n) => doc.selectedIds.includes(n.id));
  if (selected.length === 0) {
    return `
      <div class="vs-section">
        <div class="vs-section-hdr"><span>Artboard Properties</span></div>
        <div class="vs-field-row">
          <span>Title</span>
          <input class="vs-input" id="vsArtTitleInput" value="${escapeHtml(doc.title)}" />
        </div>
        <div class="vs-field-grid-2">
          <label style="font-size:10.5px;color:var(--text-muted)">W (px)<input type="number" class="vs-input" id="vsArtWInput" value="${doc.artboard.width}" /></label>
          <label style="font-size:10.5px;color:var(--text-muted)">H (px)<input type="number" class="vs-input" id="vsArtHInput" value="${doc.artboard.height}" /></label>
        </div>
        <div class="vs-field-row">
          <span>Background</span>
          <div style="display:flex;gap:6px;align-items:center">
            <input type="color" class="vs-color-input" id="vsArtBgInput" value="${escapeHtml(doc.artboard.background)}" />
            <span class="vs-status-mono">${escapeHtml(doc.artboard.background)}</span>
          </div>
        </div>
        <div style="font-size:11px;color:var(--text-muted);line-height:1.45;margin-top:4px">
          Select any shape on the artboard (or in <strong>Layers</strong>) to inspect parametric geometry, gradients, Bézier handles, and live non-destructive modifiers.
        </div>
      </div>
    `;
  }

  if (selected.length > 1) {
    return `
      <div class="vs-section">
        <div class="vs-section-hdr"><span>Multi-Selection (${selected.length} Shapes)</span></div>
        <div style="font-size:11px;color:var(--text-muted);line-height:1.4">
          Use Live Boolean Pathfinder to combine non-destructively (source operands remain 100% live & editable):
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <button type="button" class="vs-btn" data-bool-op="union">∪ Union</button>
          <button type="button" class="vs-btn" data-bool-op="subtract">− Subtract</button>
          <button type="button" class="vs-btn" data-bool-op="intersect">∩ Intersect</button>
          <button type="button" class="vs-btn" data-bool-op="exclude">⊕ Exclude</button>
        </div>
        <div style="display:flex;gap:6px;margin-top:4px">
          <button type="button" class="vs-btn" id="vsDupSelBtn">⧉ Duplicate</button>
          <button type="button" class="vs-btn" id="vsDelSelBtn">🗑 Delete</button>
        </div>
      </div>
    `;
  }

  const n = selected[0];
  let paramHtml = '';
  if (n.kind === 'rect') {
    paramHtml = `
      <div class="vs-field-grid-2">
        <label style="font-size:10.5px;color:var(--text-muted)">Width<input type="number" class="vs-input" data-param="width" value="${n.width}" /></label>
        <label style="font-size:10.5px;color:var(--text-muted)">Height<input type="number" class="vs-input" data-param="height" value="${n.height}" /></label>
      </div>
      <div class="vs-field-row">
        <span>Corner R</span>
        <input type="range" min="0" max="80" step="1" data-param="cornerRadius" value="${n.cornerRadius}" />
      </div>
    `;
  } else if (n.kind === 'ellipse') {
    paramHtml = `
      <div class="vs-field-grid-2">
        <label style="font-size:10.5px;color:var(--text-muted)">Rx<input type="number" class="vs-input" data-param="rx" value="${n.rx}" /></label>
        <label style="font-size:10.5px;color:var(--text-muted)">Ry<input type="number" class="vs-input" data-param="ry" value="${n.ry}" /></label>
      </div>
    `;
  } else if (n.kind === 'polygon') {
    paramHtml = `
      <div class="vs-field-grid-2">
        <label style="font-size:10.5px;color:var(--text-muted)">Sides<input type="number" min="3" max="24" class="vs-input" data-param="sides" value="${n.sides}" /></label>
        <label style="font-size:10.5px;color:var(--text-muted)">Radius<input type="number" min="8" max="300" class="vs-input" data-param="radius" value="${n.radius}" /></label>
      </div>
    `;
  } else if (n.kind === 'star') {
    paramHtml = `
      <div class="vs-field-grid-2">
        <label style="font-size:10.5px;color:var(--text-muted)">Points<input type="number" min="3" max="24" class="vs-input" data-param="points" value="${n.points}" /></label>
        <label style="font-size:10.5px;color:var(--text-muted)">Outer R<input type="number" min="10" max="300" class="vs-input" data-param="outerRadius" value="${n.outerRadius}" /></label>
      </div>
      <div class="vs-field-row">
        <span>Inner R</span>
        <input type="range" min="4" max="240" step="1" data-param="innerRadius" value="${n.innerRadius}" />
      </div>
    `;
  } else if (n.kind === 'text') {
    paramHtml = `
      <div class="vs-field-row">
        <span>Text</span>
        <input class="vs-input" data-param="content" value="${escapeHtml(n.content)}" />
      </div>
      <div class="vs-field-grid-2">
        <label style="font-size:10.5px;color:var(--text-muted)">Size<input type="number" min="8" max="120" class="vs-input" data-param="fontSize" value="${n.fontSize}" /></label>
        <label style="font-size:10.5px;color:var(--text-muted)">Weight<input type="number" min="300" max="900" step="100" class="vs-input" data-param="fontWeight" value="${n.fontWeight}" /></label>
      </div>
    `;
  } else if (n.kind === 'boolean_op') {
    paramHtml = `
      <div class="vs-field-row">
        <span>Live Op</span>
        <select class="vs-select" data-param="op">
          ${(['union', 'subtract', 'intersect', 'exclude'] as VectorBooleanOpKind[])
            .map((op) => `<option value="${op}"${n.op === op ? ' selected' : ''}>${op}</option>`)
            .join('')}
        </select>
      </div>
      <div style="font-size:10.5px;color:var(--text-muted)">Operands: ${n.operandIds.join(', ')}</div>
    `;
  } else if (n.kind === 'path') {
    const selAnc = doc.selectedAnchor && doc.selectedAnchor.nodeId === n.id ? doc.selectedAnchor : null;
    const anchorObj = selAnc
      ? n.geometry.subpaths.find((s) => s.id === selAnc.subpathId)?.anchors.find((a) => a.id === selAnc.anchorId)
      : null;
    paramHtml = `
      <div style="font-size:11px;color:var(--text-muted)">
        Cubic Bézier Path · ${n.geometry.subpaths.reduce((s, sp) => s + sp.anchors.length, 0)} anchors
        ${doc.activeTool !== 'direct_select' ? ' · Press <strong>A</strong> to edit handles' : ''}
      </div>
      ${
        anchorObj && selAnc
          ? `
            <div style="display:flex;gap:4px;flex-wrap:wrap">
              ${(['corner', 'smooth', 'symmetric'] as BezierPointType[])
                .map(
                  (pt) =>
                    `<button type="button" class="vs-mini-btn${anchorObj.pointType === pt ? ' active' : ''}" data-set-pt="${pt}">${pt}</button>`
                )
                .join('')}
              <button type="button" class="vs-mini-btn" id="vsInsertAnchorBtn">+ Anchor</button>
              <button type="button" class="vs-mini-btn" id="vsDeleteAnchorBtn">× Anchor</button>
            </div>
          `
          : ''
      }
    `;
  }

  const modsHtml = n.modifiers
    .map(
      (m) => `
      <div class="vs-mod-card">
        <div class="vs-mod-hdr">
          <label style="display:flex;align-items:center;gap:5px;cursor:pointer">
            <input type="checkbox" data-mod-toggle="${escapeHtml(m.id)}" ${m.enabled ? 'checked' : ''} />
            <span>${escapeHtml(m.kind)}</span>
          </label>
          <button type="button" class="vs-icon-btn" data-mod-del="${escapeHtml(m.id)}" title="Remove Modifier">✕</button>
        </div>
        ${
          m.amount !== undefined
            ? `<div class="vs-field-row"><span>Amount</span><input type="number" step="${m.kind === 'pucker_bloat' ? '0.05' : '1'}" class="vs-input" data-mod-field="amount" data-mod-id="${escapeHtml(m.id)}" value="${m.amount}" /></div>`
            : ''
        }
        ${
          m.count !== undefined
            ? `<div class="vs-field-row"><span>Count</span><input type="number" min="2" max="16" class="vs-input" data-mod-field="count" data-mod-id="${escapeHtml(m.id)}" value="${m.count}" /></div>`
            : ''
        }
        ${
          m.kind === 'linear_array'
            ? `<div class="vs-field-grid-2">
                <label style="font-size:10px;color:var(--text-muted)">dX<input type="number" class="vs-input" data-mod-field="dx" data-mod-id="${escapeHtml(m.id)}" value="${m.dx ?? 48}" /></label>
                <label style="font-size:10px;color:var(--text-muted)">dY<input type="number" class="vs-input" data-mod-field="dy" data-mod-id="${escapeHtml(m.id)}" value="${m.dy ?? 0}" /></label>
              </div>`
            : ''
        }
      </div>
    `
    )
    .join('');

  const fillKind = n.fill.kind;
  const fillHex = paintHexForInput(n.fill);
  const fillHex2 =
    n.fill.kind === 'linear_gradient' || n.fill.kind === 'radial_gradient'
      ? n.fill.stops[1]?.color || '#0f172a'
      : '#0f172a';
  const strokeHex = paintHexForInput(n.stroke.paint);

  return `
    <div class="vs-section">
      <div class="vs-section-hdr">
        <span>${escapeHtml(n.kind.toUpperCase())}</span>
        <div style="display:flex;gap:4px">
          ${n.kind !== 'path' && n.kind !== 'text' ? '<button type="button" class="vs-mini-btn" id="vsConvertCurvesInlineBtn" title="Convert to Cubic Bézier Curves (Ctrl+Q)">Curves</button>' : ''}
          <button type="button" class="vs-mini-btn" id="vsDupSelBtn" title="Duplicate">⧉</button>
          <button type="button" class="vs-mini-btn" id="vsDelSelBtn" title="Delete">🗑</button>
        </div>
      </div>
      <div class="vs-field-row">
        <span>Name</span>
        <input class="vs-input" id="vsNodeNameInput" value="${escapeHtml(n.name)}" />
      </div>
      ${paramHtml}
    </div>

    <div class="vs-section">
      <div class="vs-section-hdr"><span>Transform (Invertible Affine)</span></div>
      <div class="vs-field-grid-2">
        <label style="font-size:10px;color:var(--text-muted)">ΔX<input type="number" class="vs-input" data-xf="tx" value="${n.transform.tx}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">ΔY<input type="number" class="vs-input" data-xf="ty" value="${n.transform.ty}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Scale X<input type="number" step="0.1" class="vs-input" data-xf="scaleX" value="${n.transform.scaleX}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Rotate°<input type="number" step="5" class="vs-input" data-xf="rotationDeg" value="${n.transform.rotationDeg}" /></label>
      </div>
    </div>

    <div class="vs-section">
      <div class="vs-section-hdr"><span>Fill, Stroke & Blend</span></div>
      <div class="vs-field-row">
        <span>Fill Type</span>
        <select class="vs-select" id="vsFillKindSelect">
          <option value="none"${fillKind === 'none' ? ' selected' : ''}>None</option>
          <option value="solid"${fillKind === 'solid' ? ' selected' : ''}>Solid</option>
          <option value="linear_gradient"${fillKind === 'linear_gradient' ? ' selected' : ''}>Linear Gradient</option>
          <option value="radial_gradient"${fillKind === 'radial_gradient' ? ' selected' : ''}>Radial Gradient</option>
        </select>
      </div>
      ${
        fillKind !== 'none'
          ? `<div class="vs-field-row">
              <span>Fill Color</span>
              <div style="display:flex;gap:6px;align-items:center">
                <input type="color" class="vs-color-input" id="vsFillColor1" value="${escapeHtml(fillHex)}" />
                ${
                  fillKind === 'linear_gradient' || fillKind === 'radial_gradient'
                    ? `<input type="color" class="vs-color-input" id="vsFillColor2" value="${escapeHtml(fillHex2)}" />`
                    : `<span class="vs-status-mono">${escapeHtml(fillHex)}</span>`
                }
              </div>
            </div>`
          : ''
      }
      <div class="vs-field-row">
        <span>Stroke</span>
        <div style="display:flex;gap:6px;align-items:center">
          <input type="color" class="vs-color-input" id="vsStrokeColor" value="${escapeHtml(strokeHex)}" />
          <input type="number" min="0" max="32" step="0.5" class="vs-input" id="vsStrokeWidth" value="${n.stroke.width}" />
        </div>
      </div>
      <div class="vs-field-grid-2">
        <label style="font-size:10px;color:var(--text-muted)">Opacity<input type="number" min="0" max="1" step="0.05" class="vs-input" id="vsOpacityInput" value="${n.opacity}" /></label>
        <label style="font-size:10px;color:var(--text-muted)">Blend
          <select class="vs-select" id="vsBlendModeSelect" style="width:100%">
            ${(['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'difference', 'exclusion'] as VectorBlendMode[])
              .map((bm) => `<option value="${bm}"${n.blendMode === bm ? ' selected' : ''}>${bm}</option>`)
              .join('')}
          </select>
        </label>
      </div>
    </div>

    <div class="vs-section">
      <div class="vs-section-hdr">
        <span>Non-Destructive Modifiers (${n.modifiers.length})</span>
      </div>
      <div style="display:flex;gap:4px">
        <select class="vs-select" id="vsAddModifierSelect" style="flex:1">
          ${MODIFIER_OPTIONS.map((o) => `<option value="${o.kind}">${escapeHtml(o.label)}</option>`).join('')}
        </select>
        <button type="button" class="vs-btn" id="vsAddModifierBtn">+ Add</button>
      </div>
      ${modsHtml || '<div style="font-size:10.5px;color:var(--text-muted)">No live modifiers stacked yet. Add Round Corners, Radial Array, Offset Path, Drop Shadow, etc.</div>'}
    </div>
  `;
}

function renderProofsTab(doc: VectorDocument): string {
  const report = verifyVectorDocument(doc);
  const cards = report.theorems
    .map(
      (t) => `
      <div class="vs-theorem-card">
        <div class="vs-theorem-top">
          <span class="vs-theorem-id">${escapeHtml(t.id)}</span>
          <span class="vs-theorem-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
        </div>
        <div class="vs-theorem-formula">${escapeHtml(t.formula)}</div>
        <div class="vs-theorem-detail">${escapeHtml(t.detail)}</div>
      </div>
    `
    )
    .join('');

  return `
    <div class="vs-section">
      <div class="vs-section-hdr">
        <span>Lean 4 Geometry (${report.provedCount}/${report.totalTheorems})</span>
        <button type="button" class="vs-mini-btn" id="vsAutoRepairBtn" title="Automatically repair any broken G¹ tangents, singular transforms, bounds, or WCAG contrast">✨ Auto-Repair</button>
      </div>
      ${cards}
    </div>
    <div class="vs-section">
      <div class="vs-section-hdr">
        <span>Generated Lean 4 Spec (0 sorry)</span>
        <button type="button" class="vs-mini-btn" id="vsExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="vs-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

function syncVectorToStudioGraph(state: StudioState, callbacks: StudioCallbacks): void {
  const graph: SpecGraph = vectorDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  runtime.lastSyncedGraphSignature = `${graph.title}:${graph.nodes.length}:${graph.edges.length}`;
  callbacks.refreshAll({ rebuildPreview: false });
}

export function renderVectorStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): void {
  const host = document.getElementById('vectorStage');
  if (!host) return;

  const doc = runtime.doc;
  const evaluated = evaluateVectorDocument(doc);
  const report = verifyVectorDocument(doc);
  const svgMarkup = renderVectorDocumentToSvg(doc, { includeArtboardBg: true, interactiveDataAttrs: true });
  const overlayMarkup = renderSelectionOverlay(doc, evaluated);
  const canBool = doc.selectedIds.length >= 2;
  const selSingle = doc.selectedIds.length === 1 ? doc.nodes.find((n) => n.id === doc.selectedIds[0]) : null;
  const proofClass = report.errorCount > 0 ? 'err' : report.warningCount > 0 ? 'warn' : 'ok';

  host.innerHTML = `
    <div class="vs-topbar">
      <select class="vs-select" id="vsTemplateSelect" title="Load Vector Graphics Studio Template">
        <option value="emblem_badge"${doc.id === 'vec_emblem_badge' ? ' selected' : ''}>✦ Emblem Badge</option>
        <option value="ui_icon_pack"${doc.id === 'vec_ui_icons' ? ' selected' : ''}>◈ UI Icon Pack</option>
        <option value="technical_diagram"${doc.id === 'vec_tech_diagram' ? ' selected' : ''}>⌖ Technical CAD</option>
        <option value="blank_artboard"${doc.id === 'vec_blank' ? ' selected' : ''}>□ Blank Artboard</option>
      </select>

      <button type="button" class="vs-btn${opts.isSplit ? ' active' : ''}" id="vsToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph ⇄ WYSIWYG Vector Split">◫ Graph ⇄ Vector</button>
      <button type="button" class="vs-btn" id="vsSyncToGraphBtn" title="Push live Vector DAG (Layers, Shapes, Booleans, Modifiers & Lean 4 Invariants) into Visual Node Graph">↺ Sync to Graph</button>
      <button type="button" class="vs-btn" id="vsPullFromGraphBtn" title="Import current Studio SpecGraph into Vector Studio">↻ From Graph</button>

      <span class="vs-topbar-sep"></span>

      <button type="button" class="vs-btn" data-bool-op="union" ${canBool ? '' : 'disabled'} title="Live Non-Destructive Boolean Union (select ≥2 shapes)">∪</button>
      <button type="button" class="vs-btn" data-bool-op="subtract" ${canBool ? '' : 'disabled'} title="Live Non-Destructive Boolean Subtract">−</button>
      <button type="button" class="vs-btn" data-bool-op="intersect" ${canBool ? '' : 'disabled'} title="Live Non-Destructive Boolean Intersect">∩</button>
      <button type="button" class="vs-btn" data-bool-op="exclude" ${canBool ? '' : 'disabled'} title="Live Non-Destructive Boolean Exclude">⊕</button>

      <span class="vs-topbar-sep"></span>

      <button type="button" class="vs-btn" id="vsConvertCurvesBtn" ${selSingle && selSingle.kind !== 'path' && selSingle.kind !== 'text' ? '' : 'disabled'} title="Convert Parametric Shape to Editable Cubic Bézier Curves (Ctrl+Q)">Ctrl+Q Curves</button>
      <button type="button" class="vs-btn" id="vsAlignCenterBtn" ${doc.selectedIds.length > 0 ? '' : 'disabled'} title="Align Selected Shapes Horizontally & Vertically">⊞ Center</button>
      <button type="button" class="vs-btn" id="vsUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo Vector Edit (Ctrl+Z)">↶</button>
      <button type="button" class="vs-btn" id="vsRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo Vector Edit (Ctrl+Y)">↷</button>

      <div class="vs-topbar-spacer"></div>

      <button type="button" class="vs-proof-pill ${proofClass}" id="vsProofPillBtn" title="Inspect all 10 Lean 4 Formal Geometric Theorems">${escapeHtml(report.summary)}</button>
      <button type="button" class="vs-btn" id="vsExportSvgBtn" title="Export Publication-Grade Standalone SVG 1.1">⬇ .svg</button>
      <button type="button" class="vs-btn" id="vsExportLeanBtn" title="Export Sorry-Free Lean 4 Geometry Specification">⬇ .lean</button>
    </div>

    <div class="vs-workspace">
      <aside class="vs-tool-rail" aria-label="Vector Drawing Tools">
        ${TOOLS.map(
          (t) => `
          <button type="button" class="vs-tool-btn${doc.activeTool === t.id ? ' active' : ''}" data-vec-tool="${t.id}" title="${escapeHtml(t.title)}">
            <span>${t.icon}</span>
            <span class="vs-tool-key">${escapeHtml(t.key)}</span>
          </button>
          ${t.dividerAfter ? '<div class="vs-tool-divider"></div>' : ''}
        `
        ).join('')}
      </aside>

      <section class="vs-canvas-col">
        <div class="vs-canvas-viewport" id="vsCanvasViewport" data-tool="${escapeHtml(doc.activeTool)}">
          <div class="vs-artboard-stage" id="vsArtboardStage" style="width:${doc.artboard.width}px;height:${doc.artboard.height}px;transform:translate(${runtime.panX}px, ${runtime.panY}px) scale(${runtime.zoom})">
            <div class="vs-artboard-label">${escapeHtml(doc.title)} · ${doc.artboard.width}×${doc.artboard.height}px · ${doc.nodes.length} shapes</div>
            <div class="vs-artboard-svg-host">${svgMarkup}</div>
            <svg class="vs-overlay-svg" id="vsOverlaySvg" viewBox="0 0 ${doc.artboard.width} ${doc.artboard.height}" width="${doc.artboard.width}" height="${doc.artboard.height}">
              ${overlayMarkup}
            </svg>
          </div>
        </div>
        <footer class="vs-statusbar">
          <div class="vs-status-left">
            <span class="vs-status-mono">Tool: ${escapeHtml(doc.activeTool)}</span>
            <span class="vs-status-mono" id="vsCursorReadout">X:${Math.round(runtime.cursorPos.x)} Y:${Math.round(runtime.cursorPos.y)}</span>
            <span class="vs-status-hint">${
              doc.activeTool === 'pen'
                ? 'Click to place Bézier vertices · Double-click to finish path'
                : doc.activeTool === 'direct_select'
                  ? 'Drag square/round anchors & cyan G¹ tangent handles'
                  : 'Shift+Click multi-select · Drag handles to scale/rotate'
            }</span>
          </div>
          <div class="vs-status-right">
            <button type="button" class="vs-mini-btn${doc.artboard.showGrid ? ' active' : ''}" id="vsToggleGridBtn">Grid</button>
            <button type="button" class="vs-mini-btn${doc.artboard.snapToGrid ? ' active' : ''}" id="vsToggleSnapBtn">Snap</button>
            <button type="button" class="vs-mini-btn" id="vsZoomOutBtn">−</button>
            <span class="vs-status-mono" id="vsZoomPctLabel">${Math.round(runtime.zoom * 100)}%</span>
            <button type="button" class="vs-mini-btn" id="vsZoomInBtn">+</button>
            <button type="button" class="vs-mini-btn" id="vsZoomFitBtn">Fit</button>
          </div>
        </footer>
      </section>

      <aside class="vs-right-rail" aria-label="Vector Inspector">
        <div class="vs-right-tabs" role="tablist">
          <button type="button" class="vs-right-tab${runtime.rightTab === 'layers' ? ' active' : ''}" data-vs-tab="layers">☰ Layers</button>
          <button type="button" class="vs-right-tab${runtime.rightTab === 'inspector' ? ' active' : ''}" data-vs-tab="inspector">◈ Inspector</button>
          <button type="button" class="vs-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-vs-tab="proofs">λ Proofs (${report.provedCount}/10)</button>
        </div>
        <div class="vs-right-body">
          ${
            runtime.rightTab === 'layers'
              ? renderLayersTab(doc)
              : runtime.rightTab === 'proofs'
                ? renderProofsTab(doc)
                : renderInspectorTab(doc)
          }
        </div>
      </aside>
    </div>
  `;

  const rerender = () => renderVectorStudioStage(state, callbacks, opts);

  const clientToArtboard = (clientX: number, clientY: number): Vec2 => {
    const ab = host.querySelector<HTMLElement>('#vsArtboardStage');
    if (!ab) return { x: 0, y: 0 };
    const rect = ab.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * runtime.doc.artboard.width;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * runtime.doc.artboard.height;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#vsTemplateSelect')?.addEventListener('change', (e) => {
    const tpl = (e.currentTarget as HTMLSelectElement).value as VectorTemplateId;
    runtime.doc = createVectorDocumentFromTemplate(tpl);
    runtime.penDraft = [];
    if (opts.isSplit) syncVectorToStudioGraph(state, callbacks);
    rerender();
  });

  host.querySelector('#vsToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) {
      syncVectorToStudioGraph(state, callbacks);
    }
    opts.onToggleSplitMode();
  });

  host.querySelector('#vsSyncToGraphBtn')?.addEventListener('click', () => {
    syncVectorToStudioGraph(state, callbacks);
    rerender();
  });

  host.querySelector('#vsPullFromGraphBtn')?.addEventListener('click', () => {
    const currentGraph: SpecGraph = { title: state.appTitle, nodes: state.nodes, edges: state.edges };
    runtime.doc = specGraphToVectorDocument(currentGraph);
    rerender();
  });

  host.querySelectorAll<HTMLButtonElement>('[data-bool-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const op = btn.dataset.boolOp as VectorBooleanOpKind;
      runtime.doc = createLiveBooleanOp(runtime.doc, op, runtime.doc.selectedIds);
      if (opts.isSplit) syncVectorToStudioGraph(state, callbacks);
      rerender();
    });
  });

  const doConvertCurves = () => {
    if (runtime.doc.selectedIds.length !== 1) return;
    runtime.doc = convertNodeToCurves(runtime.doc, runtime.doc.selectedIds[0]);
    runtime.doc = { ...runtime.doc, activeTool: 'direct_select' };
    rerender();
  };
  host.querySelector('#vsConvertCurvesBtn')?.addEventListener('click', doConvertCurves);
  host.querySelector('#vsConvertCurvesInlineBtn')?.addEventListener('click', doConvertCurves);

  host.querySelector('#vsAlignCenterBtn')?.addEventListener('click', () => {
    let next = alignVectorNodes(runtime.doc, runtime.doc.selectedIds, 'center_h');
    next = alignVectorNodes(next, next.selectedIds, 'center_v');
    runtime.doc = next;
    rerender();
  });

  host.querySelector('#vsUndoBtn')?.addEventListener('click', () => {
    runtime.doc = undoVectorDoc(runtime.doc);
    rerender();
  });
  host.querySelector('#vsRedoBtn')?.addEventListener('click', () => {
    runtime.doc = redoVectorDoc(runtime.doc);
    rerender();
  });

  host.querySelector('#vsProofPillBtn')?.addEventListener('click', () => {
    runtime.rightTab = 'proofs';
    rerender();
  });

  host.querySelector('#vsExportSvgBtn')?.addEventListener('click', () => {
    const out = renderVectorDocumentToSvg(runtime.doc, { includeArtboardBg: true });
    downloadTextFile(`${runtime.doc.id || 'vector'}.svg`, out, 'image/svg+xml;charset=utf-8');
  });

  const doExportLean = () => {
    const rep = verifyVectorDocument(runtime.doc);
    downloadTextFile(`${runtime.doc.id || 'vector'}.lean`, rep.lean4Spec, 'text/plain;charset=utf-8');
  };
  host.querySelector('#vsExportLeanBtn')?.addEventListener('click', doExportLean);
  host.querySelector('#vsExportLeanInlineBtn')?.addEventListener('click', doExportLean);

  // Left tool rail
  host.querySelectorAll<HTMLButtonElement>('[data-vec-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tool = btn.dataset.vecTool as VectorToolId;
      runtime.doc = { ...runtime.doc, activeTool: tool };
      runtime.penDraft = [];
      rerender();
    });
  });

  // Right tabs
  host.querySelectorAll<HTMLButtonElement>('[data-vs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.rightTab = btn.dataset.vsTab as VectorRightTab;
      rerender();
    });
  });

  // Canvas Footer HUD
  host.querySelector('#vsToggleGridBtn')?.addEventListener('click', () => {
    runtime.doc = {
      ...runtime.doc,
      artboard: { ...runtime.doc.artboard, showGrid: !runtime.doc.artboard.showGrid }
    };
    rerender();
  });
  host.querySelector('#vsToggleSnapBtn')?.addEventListener('click', () => {
    runtime.doc = {
      ...runtime.doc,
      artboard: { ...runtime.doc.artboard, snapToGrid: !runtime.doc.artboard.snapToGrid }
    };
    rerender();
  });
  host.querySelector('#vsZoomOutBtn')?.addEventListener('click', () => {
    runtime.zoom = Math.max(0.3, Number((runtime.zoom - 0.12).toFixed(2)));
    rerender();
  });
  host.querySelector('#vsZoomInBtn')?.addEventListener('click', () => {
    runtime.zoom = Math.min(3.0, Number((runtime.zoom + 0.12).toFixed(2)));
    rerender();
  });
  const computeFitZoom = (): number => {
    const vp = host.querySelector<HTMLElement>('#vsCanvasViewport');
    if (!vp) return opts.isSplit ? 0.42 : 0.72;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw < 80 || vh < 80) return opts.isSplit ? 0.42 : 0.72;
    const zx = (vw - 36) / Math.max(100, runtime.doc.artboard.width);
    const zy = (vh - 54) / Math.max(100, runtime.doc.artboard.height);
    return Number(Math.max(0.28, Math.min(1.05, Math.min(zx, zy))).toFixed(2));
  };

  if (hasAutoFittedForSplitState !== opts.isSplit) {
    hasAutoFittedForSplitState = opts.isSplit;
    requestAnimationFrame(() => {
      const fitted = computeFitZoom();
      if (Math.abs(fitted - runtime.zoom) > 0.02) {
        runtime.zoom = fitted;
        runtime.panX = 0;
        runtime.panY = 0;
        const ab = host.querySelector<HTMLElement>('#vsArtboardStage');
        if (ab) ab.style.transform = `translate(0px, 0px) scale(${runtime.zoom})`;
        const pct = host.querySelector<HTMLElement>('#vsZoomPctLabel');
        if (pct) pct.textContent = `${Math.round(runtime.zoom * 100)}%`;
      }
    });
  }

  host.querySelector('#vsZoomFitBtn')?.addEventListener('click', () => {
    runtime.zoom = computeFitZoom();
    runtime.panX = 0;
    runtime.panY = 0;
    rerender();
  });

  // Layers tab interactions
  host.querySelector('#vsAddLayerBtn')?.addEventListener('click', () => {
    runtime.doc = addLayer(runtime.doc);
    rerender();
  });
  host.querySelector('#vsToggleClipMaskBtn')?.addEventListener('click', () => {
    const selId = runtime.doc.selectedIds[0];
    const layer = runtime.doc.layers.find((l) => l.id === runtime.doc.activeLayerId);
    if (selId && layer) {
      runtime.doc = setLayerClipMask(runtime.doc, layer.id, layer.clipMaskNodeId === selId ? undefined : selId);
      rerender();
    }
  });
  host.querySelectorAll<HTMLElement>('[data-activate-layer]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      runtime.doc = { ...runtime.doc, activeLayerId: el.dataset.activateLayer! };
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-toggle-layer-vis]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleLayerVis!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) {
        runtime.doc = updateLayer(runtime.doc, id, { visible: !l.visible });
        rerender();
      }
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-toggle-layer-lock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleLayerLock!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) {
        runtime.doc = updateLayer(runtime.doc, id, { locked: !l.locked });
        rerender();
      }
    });
  });
  host.querySelectorAll<HTMLElement>('[data-select-node]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const id = row.dataset.selectNode!;
      if (e.shiftKey) {
        const set = new Set(runtime.doc.selectedIds);
        if (set.has(id)) set.delete(id);
        else set.add(id);
        runtime.doc = { ...runtime.doc, selectedIds: Array.from(set), selectedAnchor: null };
      } else {
        runtime.doc = { ...runtime.doc, selectedIds: [id], selectedAnchor: null };
      }
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-z-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = zOrderNode(runtime.doc, btn.dataset.zUp!, 'forward');
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-z-down]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = zOrderNode(runtime.doc, btn.dataset.zDown!, 'backward');
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-toggle-node-vis]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.toggleNodeVis!;
      const n = runtime.doc.nodes.find((x) => x.id === id);
      if (n) {
        runtime.doc = updateVectorNode(runtime.doc, id, { visible: !n.visible }, 'Toggle Shape Visibility');
        rerender();
      }
    });
  });

  // Inspector tab interactions
  host.querySelector<HTMLInputElement>('#vsArtTitleInput')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, title: (e.currentTarget as HTMLInputElement).value.trim() || 'Untitled' };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#vsArtWInput')?.addEventListener('change', (e) => {
    const w = Math.max(200, Math.min(2400, Number((e.currentTarget as HTMLInputElement).value) || 800));
    runtime.doc = { ...runtime.doc, artboard: { ...runtime.doc.artboard, width: w } };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#vsArtHInput')?.addEventListener('change', (e) => {
    const h = Math.max(200, Math.min(2400, Number((e.currentTarget as HTMLInputElement).value) || 540));
    runtime.doc = { ...runtime.doc, artboard: { ...runtime.doc.artboard, height: h } };
    rerender();
  });
  host.querySelector<HTMLInputElement>('#vsArtBgInput')?.addEventListener('input', (e) => {
    runtime.doc = {
      ...runtime.doc,
      artboard: { ...runtime.doc.artboard, background: (e.currentTarget as HTMLInputElement).value }
    };
    rerender();
  });

  host.querySelector('#vsDupSelBtn')?.addEventListener('click', () => {
    runtime.doc = duplicateVectorNodes(runtime.doc, runtime.doc.selectedIds);
    rerender();
  });
  host.querySelector('#vsDelSelBtn')?.addEventListener('click', () => {
    runtime.doc = deleteVectorNodes(runtime.doc, runtime.doc.selectedIds);
    rerender();
  });

  if (selSingle) {
    host.querySelector<HTMLInputElement>('#vsNodeNameInput')?.addEventListener('change', (e) => {
      runtime.doc = updateVectorNode(runtime.doc, selSingle.id, { name: (e.currentTarget as HTMLInputElement).value }, 'Rename Shape');
      rerender();
    });

    host.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-param]').forEach((el) => {
      el.addEventListener('change', () => {
        const key = el.dataset.param!;
        const val = el.type === 'number' || el.type === 'range' ? Number(el.value) : el.value;
        runtime.doc = updateVectorNode(runtime.doc, selSingle.id, { [key]: val } as Partial<VectorNode>, `Update ${key}`);
        rerender();
      });
    });

    host.querySelectorAll<HTMLInputElement>('[data-xf]').forEach((el) => {
      el.addEventListener('change', () => {
        const key = el.dataset.xf as 'tx' | 'ty' | 'scaleX' | 'rotationDeg';
        const val = Number(el.value);
        if (key === 'scaleX') {
          runtime.doc = resizeVectorNode(runtime.doc, selSingle.id, val, val);
        } else if (key === 'rotationDeg') {
          runtime.doc = rotateVectorNode(runtime.doc, selSingle.id, val);
        } else {
          runtime.doc = updateVectorNode(
            runtime.doc,
            selSingle.id,
            { transform: { ...selSingle.transform, [key]: val } },
            `Update ${key}`
          );
        }
        rerender();
      });
    });

    host.querySelector<HTMLSelectElement>('#vsFillKindSelect')?.addEventListener('change', (e) => {
      const k = (e.currentTarget as HTMLSelectElement).value;
      const c1 = paintHexForInput(selSingle.fill);
      let nextFill: VectorPaint = { kind: 'none' };
      if (k === 'solid') nextFill = { kind: 'solid', color: c1, opacity: 1 };
      else if (k === 'linear_gradient') {
        nextFill = { kind: 'linear_gradient', angleDeg: 135, stops: [{ offset: 0, color: c1 }, { offset: 1, color: '#0f172a' }] };
      } else if (k === 'radial_gradient') {
        nextFill = { kind: 'radial_gradient', cx: 0.5, cy: 0.5, r: 0.6, stops: [{ offset: 0, color: c1 }, { offset: 1, color: '#0f172a' }] };
      }
      runtime.doc = updateVectorNode(runtime.doc, selSingle.id, { fill: nextFill }, 'Change Fill Type');
      rerender();
    });

    host.querySelector<HTMLInputElement>('#vsFillColor1')?.addEventListener('input', (e) => {
      const hex = (e.currentTarget as HTMLInputElement).value;
      const f = selSingle.fill;
      let nextFill: VectorPaint = { kind: 'solid', color: hex, opacity: 1 };
      if (f.kind === 'linear_gradient') {
        nextFill = { ...f, stops: [{ offset: 0, color: hex }, f.stops[1] ?? { offset: 1, color: '#0f172a' }] };
      } else if (f.kind === 'radial_gradient') {
        nextFill = { ...f, stops: [{ offset: 0, color: hex }, f.stops[1] ?? { offset: 1, color: '#0f172a' }] };
      }
      runtime.doc = updateVectorNode(runtime.doc, selSingle.id, { fill: nextFill }, 'Change Fill Color');
      rerender();
    });

    host.querySelector<HTMLInputElement>('#vsFillColor2')?.addEventListener('input', (e) => {
      const hex = (e.currentTarget as HTMLInputElement).value;
      const f = selSingle.fill;
      if (f.kind === 'linear_gradient' || f.kind === 'radial_gradient') {
        const nextFill: VectorPaint = { ...f, stops: [f.stops[0] ?? { offset: 0, color: '#2563eb' }, { offset: 1, color: hex }] };
        runtime.doc = updateVectorNode(runtime.doc, selSingle.id, { fill: nextFill }, 'Change Gradient Stop');
        rerender();
      }
    });

    host.querySelector<HTMLInputElement>('#vsStrokeColor')?.addEventListener('input', (e) => {
      const hex = (e.currentTarget as HTMLInputElement).value;
      runtime.doc = updateVectorNode(
        runtime.doc,
        selSingle.id,
        { stroke: { ...selSingle.stroke, paint: { kind: 'solid', color: hex, opacity: 1 } } },
        'Change Stroke Color'
      );
      rerender();
    });

    host.querySelector<HTMLInputElement>('#vsStrokeWidth')?.addEventListener('change', (e) => {
      const w = Math.max(0, Number((e.currentTarget as HTMLInputElement).value) || 0);
      runtime.doc = updateVectorNode(
        runtime.doc,
        selSingle.id,
        { stroke: { ...selSingle.stroke, width: w } },
        'Change Stroke Width'
      );
      rerender();
    });

    host.querySelector<HTMLInputElement>('#vsOpacityInput')?.addEventListener('change', (e) => {
      const op = Math.max(0, Math.min(1, Number((e.currentTarget as HTMLInputElement).value) || 1));
      runtime.doc = updateVectorNode(runtime.doc, selSingle.id, { opacity: op }, 'Change Opacity');
      rerender();
    });

    host.querySelector<HTMLSelectElement>('#vsBlendModeSelect')?.addEventListener('change', (e) => {
      runtime.doc = updateVectorNode(
        runtime.doc,
        selSingle.id,
        { blendMode: (e.currentTarget as HTMLSelectElement).value as VectorBlendMode },
        'Change Blend Mode'
      );
      rerender();
    });

    // Modifiers
    host.querySelector('#vsAddModifierBtn')?.addEventListener('click', () => {
      const sel = host.querySelector<HTMLSelectElement>('#vsAddModifierSelect');
      if (!sel) return;
      runtime.doc = addModifierToNode(runtime.doc, selSingle.id, sel.value as VectorModifierKind);
      if (opts.isSplit) syncVectorToStudioGraph(state, callbacks);
      rerender();
    });

    host.querySelectorAll<HTMLInputElement>('[data-mod-toggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        runtime.doc = updateModifier(runtime.doc, selSingle.id, chk.dataset.modToggle!, { enabled: chk.checked });
        rerender();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-mod-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runtime.doc = removeModifier(runtime.doc, selSingle.id, btn.dataset.modDel!);
        rerender();
      });
    });

    host.querySelectorAll<HTMLInputElement>('[data-mod-field]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const field = inp.dataset.modField as 'amount' | 'count' | 'dx' | 'dy';
        runtime.doc = updateModifier(runtime.doc, selSingle.id, inp.dataset.modId!, { [field]: Number(inp.value) });
        rerender();
      });
    });

    // Bézier anchor buttons
    const sa = runtime.doc.selectedAnchor;
    if (sa && sa.nodeId === selSingle.id) {
      host.querySelectorAll<HTMLButtonElement>('[data-set-pt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          runtime.doc = setBezierPointType(
            runtime.doc,
            sa.nodeId,
            sa.subpathId,
            sa.anchorId,
            btn.dataset.setPt as BezierPointType
          );
          rerender();
        });
      });
      host.querySelector('#vsInsertAnchorBtn')?.addEventListener('click', () => {
        if (selSingle.kind !== 'path') return;
        const sp = selSingle.geometry.subpaths.find((s) => s.id === sa.subpathId);
        const idx = sp ? sp.anchors.findIndex((a) => a.id === sa.anchorId) : 0;
        runtime.doc = insertAnchorOnPath(runtime.doc, sa.nodeId, sa.subpathId, Math.max(0, idx));
        rerender();
      });
      host.querySelector('#vsDeleteAnchorBtn')?.addEventListener('click', () => {
        runtime.doc = deleteBezierAnchor(runtime.doc, sa.nodeId, sa.subpathId, sa.anchorId);
        rerender();
      });
    }
  }

  // Proofs tab Auto-Repair
  host.querySelector('#vsAutoRepairBtn')?.addEventListener('click', () => {
    const { doc: repaired } = autoRepairVectorDocument(runtime.doc);
    runtime.doc = repaired;
    rerender();
  });

  // Interactive Canvas Pointer Engine (Select, Direct-Select Bézier Handles, Pen, Draw Shapes, Knife, Eyedropper, Hand)
  const viewport = host.querySelector<HTMLElement>('#vsCanvasViewport');
  if (viewport) {
    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | SVGElement;
      const pt = clientToArtboard(e.clientX, e.clientY);
      const tool = runtime.doc.activeTool;

      // 1. Direct-Select Bézier Handle / Anchor drag
      const handleKind = target.getAttribute?.('data-handle-kind') as 'in' | 'out' | null;
      if (handleKind) {
        const nodeId = target.getAttribute('data-node-id')!;
        const subpathId = target.getAttribute('data-sp-id')!;
        const anchorId = target.getAttribute('data-anc-id')!;
        runtime.doc = { ...runtime.doc, selectedAnchor: { nodeId, subpathId, anchorId } };
        runtime.drag = { mode: 'drag_handle', nodeId, subpathId, anchorId, which: handleKind };
        viewport.setPointerCapture(e.pointerId);
        return;
      }

      if (target.getAttribute?.('data-anchor-drag') === '1') {
        const nodeId = target.getAttribute('data-node-id')!;
        const subpathId = target.getAttribute('data-sp-id')!;
        const anchorId = target.getAttribute('data-anc-id')!;
        runtime.doc = { ...runtime.doc, selectedAnchor: { nodeId, subpathId, anchorId } };
        runtime.drag = { mode: 'drag_anchor', nodeId, subpathId, anchorId };
        viewport.setPointerCapture(e.pointerId);
        rerender();
        return;
      }

      // 2. Rotate / Scale handles in Select mode
      const rotNodeId = target.getAttribute?.('data-rotate-node');
      if (rotNodeId) {
        const ev = evaluated.find((x) => x.node.id === rotNodeId);
        if (ev) {
          runtime.drag = {
            mode: 'rotate_node',
            nodeId: rotNodeId,
            center: { x: (ev.bbox.minX + ev.bbox.maxX) / 2, y: (ev.bbox.minY + ev.bbox.maxY) / 2 }
          };
          viewport.setPointerCapture(e.pointerId);
        }
        return;
      }

      const scaleNodeId = target.getAttribute?.('data-scale-node');
      if (scaleNodeId) {
        const ev = evaluated.find((x) => x.node.id === scaleNodeId);
        if (ev) {
          const center = { x: (ev.bbox.minX + ev.bbox.maxX) / 2, y: (ev.bbox.minY + ev.bbox.maxY) / 2 };
          runtime.drag = {
            mode: 'scale_node',
            nodeId: scaleNodeId,
            center,
            origDist: Math.max(10, Math.hypot(pt.x - center.x, pt.y - center.y)),
            origScaleX: ev.node.transform.scaleX,
            origScaleY: ev.node.transform.scaleY
          };
          viewport.setPointerCapture(e.pointerId);
        }
        return;
      }

      // 3. Hand pan tool
      if (tool === 'hand') {
        runtime.drag = {
          mode: 'pan',
          startClient: { x: e.clientX, y: e.clientY },
          origPanX: runtime.panX,
          origPanY: runtime.panY
        };
        viewport.setPointerCapture(e.pointerId);
        return;
      }

      // 4. Pen tool — place Bézier vertices
      if (tool === 'pen') {
        const sx = snapCoord(pt.x, runtime.doc);
        const sy = snapCoord(pt.y, runtime.doc);
        if (runtime.penDraft.length >= 2) {
          const first = runtime.penDraft[0];
          if (Math.hypot(sx - first.x, sy - first.y) < 14) {
            // Close path!
            const newNode: VectorNode = {
              id: uid('path'),
              kind: 'path',
              name: `Pen Path ${runtime.doc.nodes.length + 1}`,
              layerId: runtime.doc.activeLayerId,
              visible: true,
              locked: false,
              opacity: 1,
              blendMode: 'normal',
              geometry: { fillRule: 'nonzero', subpaths: [{ id: uid('sp'), closed: true, anchors: runtime.penDraft }] },
              fill: { kind: 'solid', color: '#2563eb', opacity: 0.2 },
              stroke: defaultStroke('#0f172a', 2.5),
              transform: defaultTransform(),
              modifiers: []
            };
            runtime.penDraft = [];
            runtime.doc = addVectorNode(runtime.doc, newNode, 'Draw Closed Pen Path');
            rerender();
            return;
          }
        }
        const prev = runtime.penDraft[runtime.penDraft.length - 1];
        const anc: BezierAnchor = {
          id: uid('anc'),
          x: sx,
          y: sy,
          pointType: 'smooth',
          handleIn: prev ? { x: Number(((prev.x + sx) / 2).toFixed(1)), y: Number(((prev.y + sy) / 2).toFixed(1)) } : undefined,
          handleOut: { x: sx + 28, y: sy }
        };
        runtime.penDraft.push(anc);
        rerender();
        return;
      }

      // 5. Text tool — place typography node directly
      if (tool === 'text') {
        const txtNode: VectorNode = {
          id: uid('txt'),
          kind: 'text',
          name: `Text ${runtime.doc.nodes.length + 1}`,
          layerId: runtime.doc.activeLayerId,
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          x: snapCoord(pt.x, runtime.doc),
          y: snapCoord(pt.y, runtime.doc),
          content: 'Verified Label',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 18,
          fontWeight: 600,
          letterSpacing: 0.4,
          textAnchor: 'start',
          fill: { kind: 'solid', color: '#0f172a', opacity: 1 },
          stroke: defaultStroke('#0f172a', 0),
          transform: defaultTransform(),
          modifiers: []
        };
        runtime.doc = addVectorNode(runtime.doc, txtNode, 'Place Vector Text');
        runtime.doc = { ...runtime.doc, activeTool: 'select' };
        rerender();
        return;
      }

      // 6. Shape drawing tools (rect, ellipse, polygon, star, line)
      if (tool === 'rect' || tool === 'ellipse' || tool === 'polygon' || tool === 'star' || tool === 'line') {
        const sPt = { x: snapCoord(pt.x, runtime.doc), y: snapCoord(pt.y, runtime.doc) };
        runtime.drag = { mode: 'draw_shape', tool, startCanvas: sPt, currentCanvas: sPt };
        viewport.setPointerCapture(e.pointerId);
        return;
      }

      // 7. Hit test rendered vector shape (`data-vec-node`)
      const hitEl = (target as Element).closest?.('[data-vec-node]');
      const hitId = hitEl?.getAttribute('data-vec-node') || null;

      if (tool === 'eyedropper' && hitId) {
        runtime.doc = applyEyedropperStyle(runtime.doc, hitId, runtime.doc.selectedIds);
        rerender();
        return;
      }

      if (tool === 'knife' && hitId) {
        let d = runtime.doc;
        const targetNode = d.nodes.find((n) => n.id === hitId);
        if (targetNode && targetNode.kind !== 'path' && targetNode.kind !== 'text') {
          d = convertNodeToCurves(d, hitId);
        }
        const pathN = d.nodes.find((n) => n.id === hitId);
        if (pathN && pathN.kind === 'path' && pathN.geometry.subpaths[0]) {
          d = insertAnchorOnPath(d, hitId, pathN.geometry.subpaths[0].id, 0);
          runtime.doc = { ...d, selectedIds: [hitId], activeTool: 'direct_select' };
          rerender();
        }
        return;
      }

      // Select / Direct Select hit testing
      if (hitId) {
        let nextSel = runtime.doc.selectedIds;
        if (e.shiftKey) {
          const set = new Set(nextSel);
          if (set.has(hitId)) set.delete(hitId);
          else set.add(hitId);
          nextSel = Array.from(set);
        } else if (!nextSel.includes(hitId)) {
          nextSel = [hitId];
        }
        runtime.doc = { ...runtime.doc, selectedIds: nextSel, selectedAnchor: null };
        if (tool === 'select') {
          runtime.drag = { mode: 'move_nodes', startCanvas: pt, lastCanvas: pt, nodeIds: nextSel };
          viewport.setPointerCapture(e.pointerId);
        }
        rerender();
      } else {
        runtime.doc = { ...runtime.doc, selectedIds: [], selectedAnchor: null };
        rerender();
      }
    });

    viewport.addEventListener('dblclick', () => {
      if (runtime.doc.activeTool === 'pen' && runtime.penDraft.length >= 2) {
        const newNode: VectorNode = {
          id: uid('path'),
          kind: 'path',
          name: `Pen Curve ${runtime.doc.nodes.length + 1}`,
          layerId: runtime.doc.activeLayerId,
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          geometry: { fillRule: 'nonzero', subpaths: [{ id: uid('sp'), closed: false, anchors: runtime.penDraft }] },
          fill: { kind: 'none' },
          stroke: defaultStroke('#0ea5e9', 3.5),
          transform: defaultTransform(),
          modifiers: []
        };
        runtime.penDraft = [];
        runtime.doc = addVectorNode(runtime.doc, newNode, 'Draw Open Pen Path');
        rerender();
      }
    });

    viewport.addEventListener('pointermove', (e) => {
      const pt = clientToArtboard(e.clientX, e.clientY);
      runtime.cursorPos = pt;
      const readout = host.querySelector('#vsCursorReadout');
      if (readout) readout.textContent = `X:${Math.round(pt.x)} Y:${Math.round(pt.y)}`;

      if (!runtime.drag) return;
      if (runtime.drag.mode === 'pan') {
        runtime.panX = runtime.drag.origPanX + (e.clientX - runtime.drag.startClient.x);
        runtime.panY = runtime.drag.origPanY + (e.clientY - runtime.drag.startClient.y);
        const ab = host.querySelector<HTMLElement>('#vsArtboardStage');
        if (ab) ab.style.transform = `translate(${runtime.panX}px, ${runtime.panY}px) scale(${runtime.zoom})`;
      } else if (runtime.drag.mode === 'draw_shape') {
        runtime.drag.currentCanvas = { x: snapCoord(pt.x, runtime.doc), y: snapCoord(pt.y, runtime.doc) };
        const overlay = host.querySelector('#vsOverlaySvg');
        if (overlay) overlay.innerHTML = renderSelectionOverlay(runtime.doc, evaluated);
      } else if (runtime.drag.mode === 'move_nodes') {
        const dx = pt.x - runtime.drag.lastCanvas.x;
        const dy = pt.y - runtime.drag.lastCanvas.y;
        if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) {
          runtime.drag.lastCanvas = pt;
          runtime.doc = {
            ...runtime.doc,
            nodes: runtime.doc.nodes.map((n) =>
              runtime.drag && runtime.drag.mode === 'move_nodes' && runtime.drag.nodeIds.includes(n.id) && !n.locked
                ? {
                    ...n,
                    transform: {
                      ...n.transform,
                      tx: Number(((n.transform.tx || 0) + dx).toFixed(1)),
                      ty: Number(((n.transform.ty || 0) + dy).toFixed(1))
                    }
                  }
                : n
            )
          };
          const svgHost = host.querySelector('.vs-artboard-svg-host');
          const overlay = host.querySelector('#vsOverlaySvg');
          const liveEval = evaluateVectorDocument(runtime.doc);
          if (svgHost) svgHost.innerHTML = renderVectorDocumentToSvg(runtime.doc, { includeArtboardBg: true, interactiveDataAttrs: true });
          if (overlay) overlay.innerHTML = renderSelectionOverlay(runtime.doc, liveEval);
        }
      } else if (runtime.drag.mode === 'drag_anchor') {
        const dragA = runtime.drag;
        const n = runtime.doc.nodes.find((x) => x.id === dragA.nodeId);
        const tx = n?.transform.tx || 0;
        const ty = n?.transform.ty || 0;
        runtime.doc = moveBezierAnchor(
          runtime.doc,
          dragA.nodeId,
          dragA.subpathId,
          dragA.anchorId,
          pt.x - tx,
          pt.y - ty
        );
        const svgHost = host.querySelector('.vs-artboard-svg-host');
        const overlay = host.querySelector('#vsOverlaySvg');
        const liveEval = evaluateVectorDocument(runtime.doc);
        if (svgHost) svgHost.innerHTML = renderVectorDocumentToSvg(runtime.doc, { includeArtboardBg: true, interactiveDataAttrs: true });
        if (overlay) overlay.innerHTML = renderSelectionOverlay(runtime.doc, liveEval);
      } else if (runtime.drag.mode === 'drag_handle') {
        const dragH = runtime.drag;
        const n = runtime.doc.nodes.find((x) => x.id === dragH.nodeId);
        const tx = n?.transform.tx || 0;
        const ty = n?.transform.ty || 0;
        runtime.doc = moveBezierHandle(
          runtime.doc,
          dragH.nodeId,
          dragH.subpathId,
          dragH.anchorId,
          dragH.which,
          { x: pt.x - tx, y: pt.y - ty }
        );
        const svgHost = host.querySelector('.vs-artboard-svg-host');
        const overlay = host.querySelector('#vsOverlaySvg');
        const liveEval = evaluateVectorDocument(runtime.doc);
        if (svgHost) svgHost.innerHTML = renderVectorDocumentToSvg(runtime.doc, { includeArtboardBg: true, interactiveDataAttrs: true });
        if (overlay) overlay.innerHTML = renderSelectionOverlay(runtime.doc, liveEval);
      } else if (runtime.drag.mode === 'rotate_node') {
        const deg = Math.round((Math.atan2(pt.y - runtime.drag.center.y, pt.x - runtime.drag.center.x) * 180) / Math.PI + 90);
        runtime.doc = rotateVectorNode(runtime.doc, runtime.drag.nodeId, deg);
        const svgHost = host.querySelector('.vs-artboard-svg-host');
        const overlay = host.querySelector('#vsOverlaySvg');
        const liveEval = evaluateVectorDocument(runtime.doc);
        if (svgHost) svgHost.innerHTML = renderVectorDocumentToSvg(runtime.doc, { includeArtboardBg: true, interactiveDataAttrs: true });
        if (overlay) overlay.innerHTML = renderSelectionOverlay(runtime.doc, liveEval);
      } else if (runtime.drag.mode === 'scale_node') {
        const dist = Math.max(8, Math.hypot(pt.x - runtime.drag.center.x, pt.y - runtime.drag.center.y));
        const ratio = dist / runtime.drag.origDist;
        runtime.doc = resizeVectorNode(
          runtime.doc,
          runtime.drag.nodeId,
          runtime.drag.origScaleX * ratio,
          runtime.drag.origScaleY * ratio
        );
        const svgHost = host.querySelector('.vs-artboard-svg-host');
        const overlay = host.querySelector('#vsOverlaySvg');
        const liveEval = evaluateVectorDocument(runtime.doc);
        if (svgHost) svgHost.innerHTML = renderVectorDocumentToSvg(runtime.doc, { includeArtboardBg: true, interactiveDataAttrs: true });
        if (overlay) overlay.innerHTML = renderSelectionOverlay(runtime.doc, liveEval);
      }
    });

    viewport.addEventListener('pointerup', () => {
      if (!runtime.drag) return;
      const finished = runtime.drag;
      runtime.drag = null;

      if (finished.mode === 'draw_shape') {
        const x1 = Math.min(finished.startCanvas.x, finished.currentCanvas.x);
        const y1 = Math.min(finished.startCanvas.y, finished.currentCanvas.y);
        const w = Math.max(48, Math.abs(finished.currentCanvas.x - finished.startCanvas.x));
        const h = Math.max(48, Math.abs(finished.currentCanvas.y - finished.startCanvas.y));
        const cx = x1 + w / 2;
        const cy = y1 + h / 2;
        const r = Math.max(24, Math.min(w, h) / 2);
        const base = {
          id: uid(finished.tool),
          layerId: runtime.doc.activeLayerId,
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal' as const,
          fill: { kind: 'solid' as const, color: '#2563eb', opacity: 0.85 },
          stroke: defaultStroke('#0f172a', 2),
          transform: defaultTransform(),
          modifiers: []
        };
        let node: VectorNode;
        if (finished.tool === 'rect') {
          node = { ...base, kind: 'rect', name: `Rectangle ${runtime.doc.nodes.length + 1}`, x: x1, y: y1, width: w, height: h, cornerRadius: 8 };
        } else if (finished.tool === 'ellipse') {
          node = { ...base, kind: 'ellipse', name: `Ellipse ${runtime.doc.nodes.length + 1}`, cx, cy, rx: w / 2, ry: h / 2 };
        } else if (finished.tool === 'polygon') {
          node = { ...base, kind: 'polygon', name: `Polygon ${runtime.doc.nodes.length + 1}`, cx, cy, radius: r, sides: 6 };
        } else if (finished.tool === 'star') {
          node = { ...base, kind: 'star', name: `Star ${runtime.doc.nodes.length + 1}`, cx, cy, outerRadius: r, innerRadius: Math.round(r * 0.45), points: 5 };
        } else {
          node = {
            ...base,
            kind: 'line',
            name: `Line ${runtime.doc.nodes.length + 1}`,
            fill: { kind: 'none' },
            x1: finished.startCanvas.x,
            y1: finished.startCanvas.y,
            x2: finished.currentCanvas.x === finished.startCanvas.x ? finished.startCanvas.x + 120 : finished.currentCanvas.x,
            y2: finished.currentCanvas.y
          };
        }
        runtime.doc = addVectorNode(runtime.doc, node, `Draw ${node.name}`);
        runtime.doc = { ...runtime.doc, activeTool: 'select' };
        if (opts.isSplit) syncVectorToStudioGraph(state, callbacks);
      } else if (finished.mode === 'move_nodes') {
        // Commit final position snapshot to undo stack cleanly
        runtime.doc = moveVectorNodes(runtime.doc, finished.nodeIds, 0, 0);
      }
      rerender();
    });
  }
}

export function handleVectorStageKeydown(e: KeyboardEvent, state: StudioState, callbacks: StudioCallbacks, opts: { isSplit: boolean; onToggleSplitMode: () => void }): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'q') {
    if (runtime.doc.selectedIds.length === 1) {
      e.preventDefault();
      runtime.doc = convertNodeToCurves(runtime.doc, runtime.doc.selectedIds[0]);
      runtime.doc = { ...runtime.doc, activeTool: 'direct_select' };
      renderVectorStudioStage(state, callbacks, opts);
      return true;
    }
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoVectorDoc(runtime.doc);
    renderVectorStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    runtime.doc = redoVectorDoc(runtime.doc);
    renderVectorStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && runtime.doc.selectedIds.length > 0) {
    e.preventDefault();
    runtime.doc = deleteVectorNodes(runtime.doc, runtime.doc.selectedIds);
    renderVectorStudioStage(state, callbacks, opts);
    return true;
  }

  if (!e.metaKey && !e.ctrlKey && !e.altKey) {
    const keyMap: Record<string, VectorToolId> = {
      v: 'select',
      a: 'direct_select',
      p: 'pen',
      m: 'rect',
      l: 'ellipse',
      y: 'polygon',
      s: 'star',
      '\\': 'line',
      t: 'text',
      k: 'knife',
      i: 'eyedropper',
      h: 'hand'
    };
    const matched = keyMap[e.key.toLowerCase()];
    if (matched) {
      e.preventDefault();
      runtime.doc = { ...runtime.doc, activeTool: matched };
      runtime.penDraft = [];
      renderVectorStudioStage(state, callbacks, opts);
      return true;
    }
  }
  return false;
}
