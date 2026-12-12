/**
 * Pure Immutable Non-Destructive Raster Document Operations, 4 Verified Templates,
 * Brush Strokes, Fills, Gradients, 12 Smart Filters, Layer Masks, Selections, Crop & Undo/Redo.
 */
import { uid } from '../utils.js';
import type {
  BrushPoint,
  RasterBlendMode,
  RasterBrushStroke,
  RasterDocument,
  RasterDocumentSnapshot,
  RasterFillOp,
  RasterFilterKind,
  RasterFilterSpec,
  RasterLayer,
  RasterLayerKind,
  RasterLayerMask,
  RasterSelection,
  RasterTemplateId
} from './types.js';

export function emptySelection(): RasterSelection {
  return { kind: 'none', x: 0, y: 0, width: 0, height: 0, featherPx: 0, inverted: false };
}

function makeSnapshot(doc: RasterDocument, label: string): RasterDocumentSnapshot {
  return {
    label,
    timestamp: Date.now(),
    canvas: structuredClone(doc.canvas),
    layers: structuredClone(doc.layers),
    selection: structuredClone(doc.selection)
  };
}

export function commitRasterChange(
  doc: RasterDocument,
  label: string,
  mutate: (draft: RasterDocument) => RasterDocument
): RasterDocument {
  const past = [...doc.historyPast.slice(-39), makeSnapshot(doc, label)];
  return mutate({
    ...doc,
    canvas: structuredClone(doc.canvas),
    layers: structuredClone(doc.layers),
    selection: structuredClone(doc.selection),
    brush: { ...doc.brush },
    historyPast: past,
    historyFuture: []
  });
}

export function undoRasterDoc(doc: RasterDocument): RasterDocument {
  if (doc.historyPast.length === 0) return doc;
  const prev = doc.historyPast[doc.historyPast.length - 1];
  const curr = makeSnapshot(doc, prev.label);
  return {
    ...doc,
    canvas: structuredClone(prev.canvas),
    layers: structuredClone(prev.layers),
    selection: structuredClone(prev.selection),
    activeLayerId: prev.layers.some((l) => l.id === doc.activeLayerId)
      ? doc.activeLayerId
      : prev.layers[prev.layers.length - 1]?.id || '',
    historyPast: doc.historyPast.slice(0, -1),
    historyFuture: [curr, ...doc.historyFuture.slice(0, 39)]
  };
}

export function redoRasterDoc(doc: RasterDocument): RasterDocument {
  if (doc.historyFuture.length === 0) return doc;
  const next = doc.historyFuture[0];
  const curr = makeSnapshot(doc, next.label);
  return {
    ...doc,
    canvas: structuredClone(next.canvas),
    layers: structuredClone(next.layers),
    selection: structuredClone(next.selection),
    activeLayerId: next.layers.some((l) => l.id === doc.activeLayerId)
      ? doc.activeLayerId
      : next.layers[next.layers.length - 1]?.id || '',
    historyPast: [...doc.historyPast.slice(-39), curr],
    historyFuture: doc.historyFuture.slice(1)
  };
}

/* ============================================================================
 * 4 VERIFIED BUILT-IN RASTER STUDIO TEMPLATES
 * ========================================================================== */

export function createRasterDocumentFromTemplate(template: RasterTemplateId = 'studio_portrait_comp'): RasterDocument {
  const defaultBrush = {
    tip: 'soft_round' as const,
    size: 26,
    hardness: 0.45,
    opacity: 0.9,
    flow: 0.85,
    spacing: 0.25
  };

  if (template === 'blank_canvas') {
    return {
      id: 'rst_blank',
      title: 'Untitled Raster Canvas',
      canvas: {
        width: 640,
        height: 420,
        dpi: 300,
        colorSpace: 'sRGB',
        bitDepth: 8,
        background: '#ffffff'
      },
      layers: [
        {
          id: 'rl_paint_1',
          name: 'Paint Layer 1',
          kind: 'pixel',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          clippingMask: false,
          colorTag: '#2563eb',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: []
        }
      ],
      activeLayerId: 'rl_paint_1',
      activeTool: 'brush',
      foregroundColor: '#2563eb',
      backgroundColor: '#f8fafc',
      brush: defaultBrush,
      selection: emptySelection(),
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'sunset_landscape_grade') {
    return {
      id: 'rst_sunset_grade',
      title: 'Alpine Sunset Color Grade',
      canvas: {
        width: 640,
        height: 420,
        dpi: 300,
        colorSpace: 'Display-P3',
        bitDepth: 16,
        background: '#0f172a'
      },
      layers: [
        {
          id: 'rl_sky',
          name: 'Golden Hour Sky',
          kind: 'procedural_scene',
          proceduralPreset: 'sunset_sky',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          clippingMask: false,
          colorTag: '#f59e0b',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: []
        },
        {
          id: 'rl_mountains',
          name: 'Mountain Ridge & Lake',
          kind: 'procedural_scene',
          proceduralPreset: 'mountain_ridge',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          clippingMask: false,
          colorTag: '#6366f1',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: [{ id: 'flt_usm', kind: 'unsharp_mask', enabled: true, amount: 1, secondary: 0.6 }]
        },
        {
          id: 'rl_clouds_paint',
          name: 'Painted Atmospheric Mist',
          kind: 'pixel',
          visible: true,
          locked: false,
          opacity: 0.65,
          blendMode: 'screen',
          clippingMask: false,
          colorTag: '#38bdf8',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [
            {
              id: 'stk_mist_1',
              tip: 'airbrush',
              color: '#fde68a',
              size: 74,
              hardness: 0.1,
              opacity: 0.55,
              flow: 0.5,
              spacing: 0.3,
              points: [
                { x: 110, y: 150, pressure: 0.7 },
                { x: 240, y: 132, pressure: 0.9 },
                { x: 390, y: 145, pressure: 0.8 },
                { x: 520, y: 128, pressure: 0.65 }
              ]
            }
          ],
          filters: []
        },
        {
          id: 'rl_grade_adj',
          name: 'Cinematic Grade (Adjustment)',
          kind: 'adjustment',
          visible: true,
          locked: false,
          opacity: 0.85,
          blendMode: 'normal',
          clippingMask: false,
          colorTag: '#10b981',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: [
            { id: 'flt_curves', kind: 'curves', enabled: true, amount: 0.35 },
            { id: 'flt_vig', kind: 'vignette', enabled: true, amount: 0.35 }
          ]
        }
      ],
      activeLayerId: 'rl_grade_adj',
      activeTool: 'brush',
      foregroundColor: '#f59e0b',
      backgroundColor: '#1e1b4b',
      brush: defaultBrush,
      selection: emptySelection(),
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'cyber_poster_fx') {
    return {
      id: 'rst_cyber_fx',
      title: 'Synthwave Prism Poster FX',
      canvas: {
        width: 640,
        height: 420,
        dpi: 300,
        colorSpace: 'sRGB',
        bitDepth: 8,
        background: '#090b1a'
      },
      layers: [
        {
          id: 'rl_grid',
          name: 'Horizon Perspective Grid',
          kind: 'procedural_scene',
          proceduralPreset: 'cyber_grid',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          clippingMask: false,
          colorTag: '#0ea5e9',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: []
        },
        {
          id: 'rl_prism',
          name: 'Neon Prism (Chromatic FX)',
          kind: 'procedural_scene',
          proceduralPreset: 'neon_prism',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'screen',
          clippingMask: false,
          colorTag: '#ec4899',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: [{ id: 'flt_ca', kind: 'chromatic_aberration', enabled: true, amount: 4 }]
        },
        {
          id: 'rl_bokeh',
          name: 'Specular Bokeh Orbs',
          kind: 'procedural_scene',
          proceduralPreset: 'bokeh_dust',
          visible: true,
          locked: false,
          opacity: 0.9,
          blendMode: 'screen',
          clippingMask: false,
          colorTag: '#facc15',
          transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
          fills: [],
          strokes: [],
          filters: [{ id: 'flt_blur', kind: 'gaussian_blur', enabled: true, amount: 2 }]
        }
      ],
      activeLayerId: 'rl_prism',
      activeTool: 'brush',
      foregroundColor: '#38bdf8',
      backgroundColor: '#ec4899',
      brush: defaultBrush,
      selection: emptySelection(),
      historyPast: [],
      historyFuture: []
    };
  }

  // Flagship default template: 'studio_portrait_comp'
  // Multi-layer Photoshop/Corel composition with studio backdrop, lit 3D-shaded sphere subject,
  // screen-blended rim lights, hand-painted brush highlights, bokeh dust, and live Adjustment Layer!
  return {
    id: 'rst_studio_comp',
    title: 'Studio Lighting Composite',
    canvas: {
      width: 640,
      height: 420,
      dpi: 300,
      colorSpace: 'sRGB',
      bitDepth: 8,
      background: '#0f172a'
    },
    layers: [
      {
        id: 'rl_backdrop',
        name: 'Studio Backdrop Gradient',
        kind: 'procedural_scene',
        proceduralPreset: 'studio_backdrop',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        clippingMask: false,
        colorTag: '#64748b',
        transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
        fills: [],
        strokes: [],
        filters: []
      },
      {
        id: 'rl_subject',
        name: 'Key-Lit Subject Orb',
        kind: 'procedural_scene',
        proceduralPreset: 'portrait_sphere',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        clippingMask: false,
        colorTag: '#2563eb',
        transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
        fills: [],
        strokes: [],
        filters: [{ id: 'flt_usm_subj', kind: 'unsharp_mask', enabled: true, amount: 1, secondary: 0.45 }]
      },
      {
        id: 'rl_rim_lights',
        name: 'Tri-Color Rim Lights (Screen)',
        kind: 'procedural_scene',
        proceduralPreset: 'rim_lights',
        visible: true,
        locked: false,
        opacity: 0.85,
        blendMode: 'screen',
        clippingMask: false,
        colorTag: '#0ea5e9',
        transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
        fills: [],
        strokes: [],
        filters: []
      },
      {
        id: 'rl_paint_accents',
        name: 'Hand-Painted Glow Strokes',
        kind: 'pixel',
        visible: true,
        locked: false,
        opacity: 0.92,
        blendMode: 'overlay',
        clippingMask: false,
        colorTag: '#f59e0b',
        transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
        fills: [],
        strokes: [
          {
            id: 'stk_arc_1',
            tip: 'soft_round',
            color: '#38bdf8',
            size: 32,
            hardness: 0.25,
            opacity: 0.82,
            flow: 0.75,
            spacing: 0.22,
            points: [
              { x: 165, y: 268, pressure: 0.55 },
              { x: 245, y: 185, pressure: 0.95 },
              { x: 345, y: 155, pressure: 1.0 },
              { x: 455, y: 215, pressure: 0.8 },
              { x: 505, y: 278, pressure: 0.45 }
            ]
          },
          {
            id: 'stk_arc_2',
            tip: 'calligraphy',
            color: '#f8fafc',
            size: 16,
            hardness: 0.85,
            opacity: 0.88,
            flow: 0.9,
            spacing: 0.2,
            angleDeg: 32,
            points: [
              { x: 195, y: 298, pressure: 0.6 },
              { x: 320, y: 318, pressure: 1.0 },
              { x: 445, y: 292, pressure: 0.65 }
            ]
          }
        ],
        filters: [],
        mask: {
          enabled: true,
          inverted: false,
          shape: 'ellipse',
          x: 110,
          y: 60,
          width: 420,
          height: 300,
          featherPx: 28
        }
      },
      {
        id: 'rl_master_grade',
        name: 'Master Tone & Vignette (Adj)',
        kind: 'adjustment',
        visible: true,
        locked: false,
        opacity: 0.9,
        blendMode: 'normal',
        clippingMask: false,
        colorTag: '#10b981',
        transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
        fills: [],
        strokes: [],
        filters: [
          { id: 'flt_bc_master', kind: 'brightness_contrast', enabled: true, amount: 6, secondary: 14 },
          { id: 'flt_vig_master', kind: 'vignette', enabled: true, amount: 0.28 }
        ]
      }
    ],
    activeLayerId: 'rl_paint_accents',
    activeTool: 'brush',
    foregroundColor: '#38bdf8',
    backgroundColor: '#0f172a',
    brush: defaultBrush,
    selection: emptySelection(),
    historyPast: [],
    historyFuture: []
  };
}

/* ============================================================================
 * LAYER CRUD, PAINTING, FILLS, SMART FILTERS, MASKS, SELECTIONS & CROP
 * ========================================================================== */

export function addRasterLayer(doc: RasterDocument, kind: RasterLayerKind = 'pixel', name?: string): RasterDocument {
  const palette = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#ec4899', '#0ea5e9'];
  const layer: RasterLayer = {
    id: uid('rl'),
    name: name || (kind === 'adjustment' ? `Adjustment ${doc.layers.length + 1}` : `Layer ${doc.layers.length + 1}`),
    kind,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    clippingMask: false,
    colorTag: palette[doc.layers.length % palette.length],
    transform: { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
    fills: [],
    strokes: [],
    filters:
      kind === 'adjustment'
        ? [{ id: uid('flt'), kind: 'brightness_contrast', enabled: true, amount: 8, secondary: 12 }]
        : []
  };
  return commitRasterChange(doc, `Add ${layer.name}`, (draft) => {
    draft.layers.push(layer);
    draft.activeLayerId = layer.id;
    return draft;
  });
}

export function updateRasterLayer(doc: RasterDocument, layerId: string, patch: Partial<RasterLayer>, label = 'Update Layer'): RasterDocument {
  return commitRasterChange(doc, label, (draft) => {
    draft.layers = draft.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l));
    return draft;
  });
}

export function deleteRasterLayer(doc: RasterDocument, layerId: string): RasterDocument {
  if (doc.layers.length <= 1) return doc;
  return commitRasterChange(doc, 'Delete Layer', (draft) => {
    draft.layers = draft.layers.filter((l) => l.id !== layerId);
    if (draft.activeLayerId === layerId) {
      draft.activeLayerId = draft.layers[draft.layers.length - 1]?.id || '';
    }
    return draft;
  });
}

export function duplicateRasterLayer(doc: RasterDocument, layerId: string): RasterDocument {
  const src = doc.layers.find((l) => l.id === layerId);
  if (!src) return doc;
  return commitRasterChange(doc, `Duplicate "${src.name}"`, (draft) => {
    const idx = draft.layers.findIndex((l) => l.id === layerId);
    const copy = structuredClone(src);
    copy.id = uid('rl');
    copy.name = `${src.name} Copy`;
    draft.layers.splice(idx + 1, 0, copy);
    draft.activeLayerId = copy.id;
    return draft;
  });
}

export function reorderRasterLayer(doc: RasterDocument, layerId: string, dir: 'up' | 'down'): RasterDocument {
  const idx = doc.layers.findIndex((l) => l.id === layerId);
  if (idx < 0) return doc;
  const target = dir === 'up' ? Math.min(doc.layers.length - 1, idx + 1) : Math.max(0, idx - 1);
  if (target === idx) return doc;
  return commitRasterChange(doc, `Reorder Layer ${dir}`, (draft) => {
    const [item] = draft.layers.splice(idx, 1);
    draft.layers.splice(target, 0, item);
    return draft;
  });
}

export function appendBrushStroke(
  doc: RasterDocument,
  layerId: string,
  points: BrushPoint[],
  override?: Partial<RasterBrushStroke>
): RasterDocument {
  if (points.length === 0) return doc;
  const targetLayer = doc.layers.find((l) => l.id === layerId);
  if (!targetLayer || targetLayer.locked || targetLayer.kind === 'adjustment') return doc;
  const stroke: RasterBrushStroke = {
    id: uid('stk'),
    tip: doc.brush.tip,
    color: doc.foregroundColor,
    size: doc.brush.size,
    hardness: doc.brush.hardness,
    opacity: doc.brush.opacity,
    flow: doc.brush.flow,
    spacing: doc.brush.spacing,
    points,
    ...override
  };
  return commitRasterChange(doc, `Paint (${stroke.tip})`, (draft) => {
    draft.layers = draft.layers.map((l) => (l.id === layerId ? { ...l, strokes: [...l.strokes, stroke] } : l));
    return draft;
  });
}

export function applyRasterFill(doc: RasterDocument, layerId: string, op: Omit<RasterFillOp, 'id'>): RasterDocument {
  const targetLayer = doc.layers.find((l) => l.id === layerId);
  if (!targetLayer || targetLayer.locked || targetLayer.kind === 'adjustment') return doc;
  const fill: RasterFillOp = { ...op, id: uid('fill') };
  return commitRasterChange(doc, op.kind === 'solid' ? 'Bucket Fill' : 'Gradient Fill', (draft) => {
    draft.layers = draft.layers.map((l) => (l.id === layerId ? { ...l, fills: [...l.fills, fill] } : l));
    return draft;
  });
}

export function createDefaultRasterFilter(kind: RasterFilterKind): RasterFilterSpec {
  const id = uid('flt');
  switch (kind) {
    case 'brightness_contrast':
      return { id, kind, enabled: true, amount: 12, secondary: 16 };
    case 'hue_saturation':
      return { id, kind, enabled: true, amount: 18, secondary: 22, tertiary: 0 };
    case 'levels':
      return { id, kind, enabled: true, amount: 1, secondary: 1.15, inBlack: 12, inWhite: 244 };
    case 'curves':
      return { id, kind, enabled: true, amount: 0.4 };
    case 'color_balance':
      return { id, kind, enabled: true, amount: 10, secondary: 0, tertiary: -8 };
    case 'gaussian_blur':
      return { id, kind, enabled: true, amount: 3 };
    case 'unsharp_mask':
      return { id, kind, enabled: true, amount: 2, secondary: 0.85 };
    case 'vignette':
      return { id, kind, enabled: true, amount: 0.42 };
    case 'chromatic_aberration':
      return { id, kind, enabled: true, amount: 4 };
    case 'posterize':
      return { id, kind, enabled: true, amount: 6 };
    case 'grayscale_bw':
      return { id, kind, enabled: true, amount: 1 };
    case 'sepia_tone':
      return { id, kind, enabled: true, amount: 0.85 };
  }
}

export function addFilterToLayer(
  doc: RasterDocument,
  layerId: string,
  kind: RasterFilterKind,
  override?: Partial<RasterFilterSpec>
): RasterDocument {
  const flt: RasterFilterSpec = { ...createDefaultRasterFilter(kind), ...override };
  return commitRasterChange(doc, `Add Filter ${kind}`, (draft) => {
    draft.layers = draft.layers.map((l) => (l.id === layerId ? { ...l, filters: [...l.filters, flt] } : l));
    return draft;
  });
}

export function updateLayerFilter(
  doc: RasterDocument,
  layerId: string,
  filterId: string,
  patch: Partial<RasterFilterSpec>
): RasterDocument {
  return commitRasterChange(doc, 'Adjust Filter', (draft) => {
    draft.layers = draft.layers.map((l) =>
      l.id === layerId
        ? { ...l, filters: l.filters.map((f) => (f.id === filterId ? { ...f, ...patch } : f)) }
        : l
    );
    return draft;
  });
}

export function removeLayerFilter(doc: RasterDocument, layerId: string, filterId: string): RasterDocument {
  return commitRasterChange(doc, 'Remove Filter', (draft) => {
    draft.layers = draft.layers.map((l) =>
      l.id === layerId ? { ...l, filters: l.filters.filter((f) => f.id !== filterId) } : l
    );
    return draft;
  });
}

export function toggleLayerMask(doc: RasterDocument, layerId: string): RasterDocument {
  const target = doc.layers.find((l) => l.id === layerId);
  if (!target) return doc;
  const nextMask: RasterLayerMask = target.mask
    ? { ...target.mask, enabled: !target.mask.enabled }
    : {
        enabled: true,
        inverted: false,
        shape: 'ellipse',
        x: Math.round(doc.canvas.width * 0.14),
        y: Math.round(doc.canvas.height * 0.14),
        width: Math.round(doc.canvas.width * 0.72),
        height: Math.round(doc.canvas.height * 0.72),
        featherPx: 24
      };
  return updateRasterLayer(doc, layerId, { mask: nextMask }, nextMask.enabled ? 'Enable Layer Mask' : 'Disable Layer Mask');
}

export function setRasterSelection(doc: RasterDocument, selection: RasterSelection): RasterDocument {
  return commitRasterChange(doc, `Select (${selection.kind})`, (draft) => {
    draft.selection = selection;
    return draft;
  });
}

export function clearRasterSelection(doc: RasterDocument): RasterDocument {
  return setRasterSelection(doc, emptySelection());
}

export function invertRasterSelection(doc: RasterDocument): RasterDocument {
  if (doc.selection.kind === 'none') return doc;
  return setRasterSelection(doc, { ...doc.selection, inverted: !doc.selection.inverted });
}

export function cropRasterDocument(doc: RasterDocument, x: number, y: number, width: number, height: number): RasterDocument {
  const cw = Math.max(64, Math.min(4096, Math.round(width)));
  const ch = Math.max(64, Math.min(4096, Math.round(height)));
  const dx = -Math.round(x);
  const dy = -Math.round(y);
  return commitRasterChange(doc, `Crop ${cw}×${ch}`, (draft) => {
    draft.canvas.width = cw;
    draft.canvas.height = ch;
    draft.layers = draft.layers.map((l) => ({
      ...l,
      transform: { ...l.transform, tx: (l.transform.tx || 0) + dx, ty: (l.transform.ty || 0) + dy }
    }));
    draft.selection = emptySelection();
    return draft;
  });
}

export function setLayerBlendMode(doc: RasterDocument, layerId: string, blendMode: RasterBlendMode): RasterDocument {
  return updateRasterLayer(doc, layerId, { blendMode }, `Blend Mode ${blendMode}`);
}
