/**
 * Pure Immutable Non-Destructive Vector Document Operations, Presets, Layers, Modifiers,
 * Bézier Anchor/Handle Editing, Live Boolean Pathfinder, Alignment & Undo/Redo Stack.
 */
import { uid } from '../utils.js';
import {
  baseGeometryForNode,
  computePathBBox,
  evaluateVectorDocument,
  parseSvgPathD
} from './geometry-engine.js';
import type {
  BezierAnchor,
  BezierPointType,
  Vec2,
  VectorBooleanOpKind,
  VectorDocument,
  VectorDocumentSnapshot,
  VectorLayer,
  VectorModifier,
  VectorModifierKind,
  VectorNode,
  VectorPaint,
  VectorPathNode,
  VectorStroke,
  VectorTemplateId,
  VectorTransform
} from './types.js';

export function defaultTransform(): VectorTransform {
  return { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, skewXDeg: 0, skewYDeg: 0 };
}

export function defaultStroke(color = '#0f172a', width = 2): VectorStroke {
  return {
    paint: width > 0 ? { kind: 'solid', color, opacity: 1 } : { kind: 'none' },
    width,
    cap: 'round',
    join: 'round',
    miterLimit: 4,
    dashArray: [],
    dashOffset: 0,
    align: 'center'
  };
}

function makeSnapshot(doc: VectorDocument, label: string): VectorDocumentSnapshot {
  return {
    label,
    timestamp: Date.now(),
    artboard: structuredClone(doc.artboard),
    layers: structuredClone(doc.layers),
    nodes: structuredClone(doc.nodes)
  };
}

export function commitVectorChange(
  doc: VectorDocument,
  label: string,
  mutate: (draft: VectorDocument) => VectorDocument
): VectorDocument {
  const past = [...doc.historyPast.slice(-39), makeSnapshot(doc, label)];
  const next = mutate({
    ...doc,
    artboard: structuredClone(doc.artboard),
    layers: structuredClone(doc.layers),
    nodes: structuredClone(doc.nodes),
    selectedIds: [...doc.selectedIds],
    historyPast: past,
    historyFuture: []
  });
  return next;
}

export function undoVectorDoc(doc: VectorDocument): VectorDocument {
  if (doc.historyPast.length === 0) return doc;
  const prev = doc.historyPast[doc.historyPast.length - 1];
  const currentSnap = makeSnapshot(doc, prev.label);
  return {
    ...doc,
    artboard: structuredClone(prev.artboard),
    layers: structuredClone(prev.layers),
    nodes: structuredClone(prev.nodes),
    selectedIds: doc.selectedIds.filter((id) => prev.nodes.some((n) => n.id === id)),
    selectedAnchor: null,
    historyPast: doc.historyPast.slice(0, -1),
    historyFuture: [currentSnap, ...doc.historyFuture.slice(0, 39)]
  };
}

export function redoVectorDoc(doc: VectorDocument): VectorDocument {
  if (doc.historyFuture.length === 0) return doc;
  const next = doc.historyFuture[0];
  const currentSnap = makeSnapshot(doc, next.label);
  return {
    ...doc,
    artboard: structuredClone(next.artboard),
    layers: structuredClone(next.layers),
    nodes: structuredClone(next.nodes),
    selectedIds: doc.selectedIds.filter((id) => next.nodes.some((n) => n.id === id)),
    selectedAnchor: null,
    historyPast: [...doc.historyPast.slice(-39), currentSnap],
    historyFuture: doc.historyFuture.slice(1)
  };
}

/* ============================================================================
 * 4 VERIFIED BUILT-IN VECTOR STUDIO TEMPLATES
 * ========================================================================== */

export function createVectorDocumentFromTemplate(template: VectorTemplateId = 'emblem_badge'): VectorDocument {
  if (template === 'blank_artboard') {
    return {
      id: 'vec_blank',
      title: 'Untitled Artboard',
      artboard: {
        width: 800,
        height: 540,
        background: '#ffffff',
        gridSize: 20,
        showGrid: true,
        snapToGrid: true,
        snapToObjects: true,
        bleedPx: 16
      },
      layers: [
        {
          id: 'layer_artwork',
          name: 'Artwork',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          colorTag: '#2563eb'
        }
      ],
      nodes: [],
      selectedIds: [],
      selectedAnchor: null,
      activeLayerId: 'layer_artwork',
      activeTool: 'select',
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'ui_icon_pack') {
    return {
      id: 'vec_ui_icons',
      title: 'Verified UI Icon Pack',
      artboard: {
        width: 800,
        height: 540,
        background: '#f8fafc',
        gridSize: 20,
        showGrid: true,
        snapToGrid: true,
        snapToObjects: true,
        bleedPx: 16
      },
      layers: [
        { id: 'layer_frames', name: 'Icon Tiles', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#64748b' },
        { id: 'layer_glyphs', name: 'Vector Glyphs', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#2563eb' },
        { id: 'layer_labels', name: 'Labels', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#059669' }
      ],
      nodes: [
        {
          id: 'tile_base',
          kind: 'rect',
          name: 'Icon Tile (4x Linear Array)',
          layerId: 'layer_frames',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          x: 70,
          y: 130,
          width: 140,
          height: 140,
          cornerRadius: 24,
          fill: { kind: 'solid', color: '#ffffff', opacity: 1 },
          stroke: defaultStroke('#cbd5e1', 2),
          transform: defaultTransform(),
          modifiers: [
            { id: 'mod_tile_arr', kind: 'linear_array', enabled: true, count: 4, dx: 170, dy: 0 },
            { id: 'mod_tile_sh', kind: 'drop_shadow', enabled: true, dx: 0, dy: 6, amount: 12, color: '#0f172a', opacity: 0.1 }
          ]
        },
        {
          id: 'glyph_hex',
          kind: 'polygon',
          name: 'Hex Kernel Glyph',
          layerId: 'layer_glyphs',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 140,
          cy: 200,
          radius: 42,
          sides: 6,
          fill: {
            kind: 'linear_gradient',
            angleDeg: 135,
            stops: [
              { offset: 0, color: '#1d4ed8' },
              { offset: 1, color: '#0f172a' }
            ]
          },
          stroke: defaultStroke('#0f172a', 2),
          transform: defaultTransform(),
          modifiers: [{ id: 'mod_hex_rnd', kind: 'round_corners', enabled: true, amount: 8 }]
        },
        {
          id: 'glyph_star',
          kind: 'star',
          name: 'Proof Star Glyph',
          layerId: 'layer_glyphs',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 310,
          cy: 200,
          outerRadius: 42,
          innerRadius: 20,
          points: 5,
          fill: { kind: 'solid', color: '#0ea5e9', opacity: 1 },
          stroke: defaultStroke('#0369a1', 2),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'glyph_ring_outer',
          kind: 'ellipse',
          name: 'Ring Outer Operand',
          layerId: 'layer_glyphs',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 480,
          cy: 200,
          rx: 42,
          ry: 42,
          fill: { kind: 'solid', color: '#10b981', opacity: 1 },
          stroke: defaultStroke('#047857', 2),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'glyph_ring_inner',
          kind: 'ellipse',
          name: 'Ring Cutout Operand',
          layerId: 'layer_glyphs',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 480,
          cy: 200,
          rx: 20,
          ry: 20,
          fill: { kind: 'solid', color: '#ffffff', opacity: 1 },
          stroke: defaultStroke('#047857', 1.5),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'glyph_ring_bool',
          kind: 'boolean_op',
          name: 'Live Subtract Ring',
          layerId: 'layer_glyphs',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          op: 'subtract',
          operandIds: ['glyph_ring_outer', 'glyph_ring_inner'],
          hideOperands: true,
          fill: { kind: 'solid', color: '#059669', opacity: 1 },
          stroke: defaultStroke('#064e3b', 2),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'glyph_bezier_wave',
          kind: 'path',
          name: 'G¹ Smooth Wave',
          layerId: 'layer_glyphs',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          geometry: {
            fillRule: 'nonzero',
            subpaths: [
              {
                id: 'sp_wave',
                closed: false,
                anchors: [
                  { id: 'w0', x: 608, y: 218, handleOut: { x: 626, y: 162 }, pointType: 'corner' },
                  {
                    id: 'w1',
                    x: 650,
                    y: 200,
                    handleIn: { x: 636, y: 170 },
                    handleOut: { x: 664, y: 230 },
                    pointType: 'symmetric'
                  },
                  { id: 'w2', x: 692, y: 182, handleIn: { x: 674, y: 238 }, pointType: 'corner' }
                ]
              }
            ]
          },
          fill: { kind: 'none' },
          stroke: defaultStroke('#0f172a', 5),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'icon_pack_title',
          kind: 'text',
          name: 'Pack Title',
          layerId: 'layer_labels',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          x: 400,
          y: 78,
          content: 'LEANUI PROCEDURAL ICON SYSTEM',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: 1.5,
          textAnchor: 'middle',
          fill: { kind: 'solid', color: '#0f172a', opacity: 1 },
          stroke: defaultStroke('#0f172a', 0),
          transform: defaultTransform(),
          modifiers: []
        }
      ],
      selectedIds: ['glyph_bezier_wave'],
      selectedAnchor: null,
      activeLayerId: 'layer_glyphs',
      activeTool: 'select',
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'technical_diagram') {
    return {
      id: 'vec_tech_diagram',
      title: 'Technical CAD Blueprint',
      artboard: {
        width: 800,
        height: 540,
        background: '#ffffff',
        gridSize: 20,
        showGrid: true,
        snapToGrid: true,
        snapToObjects: true,
        bleedPx: 20
      },
      layers: [
        { id: 'layer_grid_frame', name: 'Title Block & Frame', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#475569' },
        { id: 'layer_cad', name: 'Mechanical Assembly', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#2563eb' },
        { id: 'layer_callout', name: 'Annotations', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#dc2626' }
      ],
      nodes: [
        {
          id: 'cad_border',
          kind: 'rect',
          name: 'Drawing Border',
          layerId: 'layer_grid_frame',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          x: 32,
          y: 32,
          width: 736,
          height: 476,
          cornerRadius: 4,
          fill: { kind: 'none' },
          stroke: defaultStroke('#334155', 2),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'cad_flange_outer',
          kind: 'ellipse',
          name: 'Outer Flange Disc',
          layerId: 'layer_cad',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 400,
          cy: 265,
          rx: 150,
          ry: 150,
          fill: { kind: 'solid', color: '#e2e8f0', opacity: 1 },
          stroke: defaultStroke('#0f172a', 2.5),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'cad_bore_inner',
          kind: 'ellipse',
          name: 'Central Shaft Bore',
          layerId: 'layer_cad',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 400,
          cy: 265,
          rx: 56,
          ry: 56,
          fill: { kind: 'solid', color: '#ffffff', opacity: 1 },
          stroke: defaultStroke('#0f172a', 2),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'cad_flange_cut',
          kind: 'boolean_op',
          name: 'Flange Subtract Bore',
          layerId: 'layer_cad',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          op: 'subtract',
          operandIds: ['cad_flange_outer', 'cad_bore_inner'],
          hideOperands: true,
          fill: { kind: 'solid', color: '#e2e8f0', opacity: 1 },
          stroke: defaultStroke('#0f172a', 2.5),
          transform: defaultTransform(),
          modifiers: []
        },
        {
          id: 'cad_bolt_hole',
          kind: 'ellipse',
          name: '8x Radial Bolt Pattern',
          layerId: 'layer_cad',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          cx: 400,
          cy: 162,
          rx: 14,
          ry: 14,
          fill: { kind: 'solid', color: '#ffffff', opacity: 1 },
          stroke: defaultStroke('#1d4ed8', 2),
          transform: defaultTransform(),
          modifiers: [
            { id: 'mod_bolts', kind: 'radial_array', enabled: true, count: 8, dx: 0, dy: 0 }
          ]
        },
        {
          id: 'cad_title',
          kind: 'text',
          name: 'Spec Title',
          layerId: 'layer_callout',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'normal',
          x: 56,
          y: 72,
          content: 'FIG 1.0 — VERIFIED FLANGE GEOMETRY (DET ≠ 0)',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: 0.5,
          textAnchor: 'start',
          fill: { kind: 'solid', color: '#0f172a', opacity: 1 },
          stroke: defaultStroke('#0f172a', 0),
          transform: defaultTransform(),
          modifiers: []
        }
      ],
      selectedIds: ['cad_flange_cut'],
      selectedAnchor: null,
      activeLayerId: 'layer_cad',
      activeTool: 'select',
      historyPast: [],
      historyFuture: []
    };
  }

  // Default flagship template: 'emblem_badge'
  // Showcases parametric shapes, live Boolean Subtract, G¹ smooth cubic Bézier ribbon,
  // non-destructive modifiers (Radial Array + Round Corners + Drop Shadow), gradients, layers, and 10/10 Lean 4 proofs!
  return {
    id: 'vec_emblem_badge',
    title: 'LeanUI Geometric Emblem',
    artboard: {
      width: 800,
      height: 540,
      background: '#f8fafc',
      gridSize: 20,
      showGrid: true,
      snapToGrid: true,
      snapToObjects: true,
      bleedPx: 20
    },
    layers: [
      { id: 'layer_backdrop', name: 'Backdrop & Grid Plate', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#64748b' },
      { id: 'layer_emblem', name: 'Emblem Booleans & Curves', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#2563eb' },
      { id: 'layer_typography', name: 'Typography & Accents', visible: true, locked: false, opacity: 1, blendMode: 'normal', colorTag: '#059669' }
    ],
    nodes: [
      {
        id: 'bg_card',
        kind: 'rect',
        name: 'Artboard Plate',
        layerId: 'layer_backdrop',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        x: 60,
        y: 44,
        width: 680,
        height: 452,
        cornerRadius: 24,
        fill: {
          kind: 'linear_gradient',
          angleDeg: 145,
          stops: [
            { offset: 0, color: '#ffffff' },
            { offset: 1, color: '#eef2f7' }
          ]
        },
        stroke: defaultStroke('#cbd5e1', 1.5),
        transform: defaultTransform(),
        modifiers: [
          { id: 'mod_card_shadow', kind: 'drop_shadow', enabled: true, dx: 0, dy: 8, amount: 18, color: '#0f172a', opacity: 0.1 }
        ]
      },
      {
        id: 'emblem_hex_outer',
        kind: 'polygon',
        name: 'Outer Shield Hexagon',
        layerId: 'layer_emblem',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        cx: 400,
        cy: 238,
        radius: 132,
        sides: 6,
        fill: {
          kind: 'linear_gradient',
          angleDeg: 135,
          stops: [
            { offset: 0, color: '#1e3a8a' },
            { offset: 1, color: '#0f172a' }
          ]
        },
        stroke: defaultStroke('#0f172a', 3),
        transform: defaultTransform(),
        modifiers: [{ id: 'mod_hex_round', kind: 'round_corners', enabled: true, amount: 14 }]
      },
      {
        id: 'emblem_ring_base',
        kind: 'ellipse',
        name: 'Orbit Ring Outer',
        layerId: 'layer_emblem',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        cx: 400,
        cy: 238,
        rx: 90,
        ry: 90,
        fill: { kind: 'solid', color: '#38bdf8', opacity: 1 },
        stroke: defaultStroke('#0284c7', 1.5),
        transform: defaultTransform(),
        modifiers: []
      },
      {
        id: 'emblem_ring_hole',
        kind: 'ellipse',
        name: 'Orbit Ring Cutout',
        layerId: 'layer_emblem',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        cx: 400,
        cy: 238,
        rx: 56,
        ry: 56,
        fill: { kind: 'solid', color: '#ffffff', opacity: 1 },
        stroke: defaultStroke('#0284c7', 1),
        transform: defaultTransform(),
        modifiers: []
      },
      {
        id: 'emblem_live_ring',
        kind: 'boolean_op',
        name: 'Live Boolean Ring (Subtract)',
        layerId: 'layer_emblem',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        op: 'subtract',
        operandIds: ['emblem_ring_base', 'emblem_ring_hole'],
        hideOperands: true,
        fill: {
          kind: 'linear_gradient',
          angleDeg: 45,
          stops: [
            { offset: 0, color: '#38bdf8' },
            { offset: 1, color: '#2563eb' }
          ]
        },
        stroke: defaultStroke('#e0f2fe', 1.5),
        transform: defaultTransform(),
        modifiers: []
      },
      {
        id: 'emblem_center_star',
        kind: 'star',
        name: 'Formal Proof Star',
        layerId: 'layer_emblem',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        cx: 400,
        cy: 238,
        outerRadius: 42,
        innerRadius: 19,
        points: 6,
        fill: { kind: 'solid', color: '#f8fafc', opacity: 1 },
        stroke: defaultStroke('#38bdf8', 2),
        transform: defaultTransform(),
        modifiers: []
      },
      {
        id: 'emblem_bezier_swoosh',
        kind: 'path',
        name: 'G¹ Cubic Bézier Curve',
        layerId: 'layer_emblem',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        geometry: {
          fillRule: 'nonzero',
          subpaths: [
            {
              id: 'sp_swoosh',
              closed: false,
              anchors: [
                {
                  id: 'anc_0',
                  x: 175,
                  y: 292,
                  handleOut: { x: 225, y: 176 },
                  pointType: 'corner'
                },
                {
                  id: 'anc_1',
                  x: 400,
                  y: 238,
                  handleIn: { x: 315, y: 205 },
                  handleOut: { x: 485, y: 271 },
                  pointType: 'symmetric'
                },
                {
                  id: 'anc_2',
                  x: 625,
                  y: 184,
                  handleIn: { x: 575, y: 300 },
                  pointType: 'corner'
                }
              ]
            }
          ]
        },
        fill: { kind: 'none' },
        stroke: defaultStroke('#0ea5e9', 4.5),
        transform: defaultTransform(),
        modifiers: []
      },
      {
        id: 'emblem_title',
        kind: 'text',
        name: 'Emblem Headline',
        layerId: 'layer_typography',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
        x: 400,
        y: 424,
        content: 'LEANUI VECTOR STUDIO · FORMALLY VERIFIED',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: 1.8,
        textAnchor: 'middle',
        fill: { kind: 'solid', color: '#0f172a', opacity: 1 },
        stroke: defaultStroke('#0f172a', 0),
        transform: defaultTransform(),
        modifiers: []
      },
      {
        id: 'emblem_sub',
        kind: 'text',
        name: 'Theorem Subtitle',
        layerId: 'layer_typography',
        visible: true,
        locked: false,
        opacity: 0.85,
        blendMode: 'normal',
        x: 400,
        y: 452,
        content: 'Non-Destructive Modifiers · Live Booleans · G¹ Cubic Bézier · Lean 4 QED',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 12,
        fontWeight: 500,
        letterSpacing: 0.4,
        textAnchor: 'middle',
        fill: { kind: 'solid', color: '#334155', opacity: 1 },
        stroke: defaultStroke('#334155', 0),
        transform: defaultTransform(),
        modifiers: []
      }
    ],
    selectedIds: ['emblem_bezier_swoosh'],
    selectedAnchor: null,
    activeLayerId: 'layer_emblem',
    activeTool: 'select',
    historyPast: [],
    historyFuture: []
  };
}

/* ============================================================================
 * NODE CRUD, TRANSFORMS, ALIGNMENT & Z-ORDER
 * ========================================================================== */

export function addVectorNode(doc: VectorDocument, node: VectorNode, label?: string): VectorDocument {
  return commitVectorChange(doc, label || `Add ${node.name}`, (draft) => {
    draft.nodes.push(node);
    draft.selectedIds = [node.id];
    draft.selectedAnchor = null;
    return draft;
  });
}

export function updateVectorNode(
  doc: VectorDocument,
  nodeId: string,
  patch: Partial<VectorNode>,
  label = 'Edit Shape'
): VectorDocument {
  return commitVectorChange(doc, label, (draft) => {
    draft.nodes = draft.nodes.map((n) => (n.id === nodeId ? ({ ...n, ...patch } as VectorNode) : n));
    return draft;
  });
}

export function deleteVectorNodes(doc: VectorDocument, nodeIds: string[]): VectorDocument {
  if (nodeIds.length === 0) return doc;
  const rm = new Set(nodeIds);
  return commitVectorChange(doc, `Delete ${nodeIds.length} shape(s)`, (draft) => {
    draft.nodes = draft.nodes
      .filter((n) => !rm.has(n.id))
      .map((n) =>
        n.kind === 'boolean_op'
          ? { ...n, operandIds: n.operandIds.filter((id) => !rm.has(id)) }
          : n
      );
    draft.layers = draft.layers.map((l) =>
      l.clipMaskNodeId && rm.has(l.clipMaskNodeId) ? { ...l, clipMaskNodeId: undefined } : l
    );
    draft.selectedIds = draft.selectedIds.filter((id) => !rm.has(id));
    draft.selectedAnchor = null;
    return draft;
  });
}

export function duplicateVectorNodes(doc: VectorDocument, nodeIds: string[]): VectorDocument {
  if (nodeIds.length === 0) return doc;
  return commitVectorChange(doc, `Duplicate ${nodeIds.length} shape(s)`, (draft) => {
    const created: string[] = [];
    for (const id of nodeIds) {
      const orig = draft.nodes.find((n) => n.id === id);
      if (!orig) continue;
      const copy = structuredClone(orig);
      copy.id = uid('vec');
      copy.name = `${orig.name} Copy`;
      copy.transform = {
        ...copy.transform,
        tx: (copy.transform.tx || 0) + 24,
        ty: (copy.transform.ty || 0) + 24
      };
      draft.nodes.push(copy);
      created.push(copy.id);
    }
    if (created.length > 0) draft.selectedIds = created;
    return draft;
  });
}

export function moveVectorNodes(doc: VectorDocument, nodeIds: string[], dx: number, dy: number): VectorDocument {
  if (nodeIds.length === 0 || (dx === 0 && dy === 0)) return doc;
  const set = new Set(nodeIds);
  return commitVectorChange(doc, 'Move Shapes', (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (!set.has(n.id) || n.locked) return n;
      return {
        ...n,
        transform: {
          ...n.transform,
          tx: Number(((n.transform.tx || 0) + dx).toFixed(2)),
          ty: Number(((n.transform.ty || 0) + dy).toFixed(2))
        }
      };
    });
    return draft;
  });
}

export function resizeVectorNode(
  doc: VectorDocument,
  nodeId: string,
  scaleX: number,
  scaleY: number
): VectorDocument {
  const safeX = Math.abs(scaleX) < 0.05 ? (scaleX < 0 ? -0.1 : 0.1) : scaleX;
  const safeY = Math.abs(scaleY) < 0.05 ? (scaleY < 0 ? -0.1 : 0.1) : scaleY;
  return commitVectorChange(doc, 'Scale Shape', (draft) => {
    draft.nodes = draft.nodes.map((n) =>
      n.id === nodeId
        ? {
            ...n,
            transform: {
              ...n.transform,
              scaleX: Number(safeX.toFixed(3)),
              scaleY: Number(safeY.toFixed(3))
            }
          }
        : n
    );
    return draft;
  });
}

export function rotateVectorNode(doc: VectorDocument, nodeId: string, rotationDeg: number): VectorDocument {
  return commitVectorChange(doc, 'Rotate Shape', (draft) => {
    draft.nodes = draft.nodes.map((n) =>
      n.id === nodeId
        ? { ...n, transform: { ...n.transform, rotationDeg: Number(rotationDeg.toFixed(1)) } }
        : n
    );
    return draft;
  });
}

export type VectorAlignMode = 'left' | 'center_h' | 'right' | 'top' | 'center_v' | 'bottom';

export function alignVectorNodes(doc: VectorDocument, nodeIds: string[], mode: VectorAlignMode): VectorDocument {
  if (nodeIds.length === 0) return doc;
  const evaluated = evaluateVectorDocument(doc);
  const items = evaluated.filter((e) => nodeIds.includes(e.node.id));
  if (items.length === 0) return doc;

  // Align relative to artboard when 1 shape selected, or group bbox when >= 2
  const refMinX = items.length === 1 ? 0 : Math.min(...items.map((i) => i.bbox.minX));
  const refMaxX = items.length === 1 ? doc.artboard.width : Math.max(...items.map((i) => i.bbox.maxX));
  const refMinY = items.length === 1 ? 0 : Math.min(...items.map((i) => i.bbox.minY));
  const refMaxY = items.length === 1 ? doc.artboard.height : Math.max(...items.map((i) => i.bbox.maxY));
  const refCx = (refMinX + refMaxX) / 2;
  const refCy = (refMinY + refMaxY) / 2;

  return commitVectorChange(doc, `Align ${mode}`, (draft) => {
    for (const item of items) {
      let dx = 0;
      let dy = 0;
      if (mode === 'left') dx = refMinX - item.bbox.minX;
      else if (mode === 'right') dx = refMaxX - item.bbox.maxX;
      else if (mode === 'center_h') dx = refCx - (item.bbox.minX + item.bbox.maxX) / 2;
      else if (mode === 'top') dy = refMinY - item.bbox.minY;
      else if (mode === 'bottom') dy = refMaxY - item.bbox.maxY;
      else if (mode === 'center_v') dy = refCy - (item.bbox.minY + item.bbox.maxY) / 2;

      const idx = draft.nodes.findIndex((n) => n.id === item.node.id);
      if (idx >= 0) {
        const n = draft.nodes[idx];
        draft.nodes[idx] = {
          ...n,
          transform: {
            ...n.transform,
            tx: Number(((n.transform.tx || 0) + dx).toFixed(2)),
            ty: Number(((n.transform.ty || 0) + dy).toFixed(2))
          }
        };
      }
    }
    return draft;
  });
}

export function zOrderNode(
  doc: VectorDocument,
  nodeId: string,
  dir: 'front' | 'back' | 'forward' | 'backward'
): VectorDocument {
  const idx = doc.nodes.findIndex((n) => n.id === nodeId);
  if (idx < 0) return doc;
  return commitVectorChange(doc, `Z-Order ${dir}`, (draft) => {
    const [item] = draft.nodes.splice(idx, 1);
    if (dir === 'front') draft.nodes.push(item);
    else if (dir === 'back') draft.nodes.unshift(item);
    else if (dir === 'forward') draft.nodes.splice(Math.min(draft.nodes.length, idx + 1), 0, item);
    else draft.nodes.splice(Math.max(0, idx - 1), 0, item);
    return draft;
  });
}

/* ============================================================================
 * CONVERT TO CURVES (Ctrl+Q) & BÉZIER NODE EDITING (Direct Selection / Pen)
 * ========================================================================== */

export function convertNodeToCurves(doc: VectorDocument, nodeId: string): VectorDocument {
  const target = doc.nodes.find((n) => n.id === nodeId);
  if (!target || target.kind === 'path' || target.kind === 'text') return doc;
  const geom = baseGeometryForNode(target, doc);
  if (!geom) return doc;
  return commitVectorChange(doc, `Convert "${target.name}" to Curves`, (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const pathNode: VectorPathNode = {
        id: n.id,
        kind: 'path',
        name: n.name.endsWith(' (Curves)') ? n.name : `${n.name} (Curves)`,
        layerId: n.layerId,
        visible: n.visible,
        locked: n.locked,
        opacity: n.opacity,
        blendMode: n.blendMode,
        fill: n.fill,
        stroke: n.stroke,
        transform: n.transform,
        modifiers: n.modifiers,
        graphNodeId: n.graphNodeId,
        geometry: structuredClone(geom)
      };
      return pathNode;
    });
    return draft;
  });
}

export function moveBezierAnchor(
  doc: VectorDocument,
  nodeId: string,
  subpathId: string,
  anchorId: string,
  x: number,
  y: number
): VectorDocument {
  return commitVectorChange(doc, 'Move Bézier Anchor', (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (n.id !== nodeId || n.kind !== 'path') return n;
      return {
        ...n,
        geometry: {
          ...n.geometry,
          subpaths: n.geometry.subpaths.map((sp) => {
            if (sp.id !== subpathId) return sp;
            return {
              ...sp,
              anchors: sp.anchors.map((a) => {
                if (a.id !== anchorId) return a;
                const dx = x - a.x;
                const dy = y - a.y;
                return {
                  ...a,
                  x: Number(x.toFixed(2)),
                  y: Number(y.toFixed(2)),
                  handleIn: a.handleIn
                    ? { x: Number((a.handleIn.x + dx).toFixed(2)), y: Number((a.handleIn.y + dy).toFixed(2)) }
                    : undefined,
                  handleOut: a.handleOut
                    ? { x: Number((a.handleOut.x + dx).toFixed(2)), y: Number((a.handleOut.y + dy).toFixed(2)) }
                    : undefined
                };
              })
            };
          })
        }
      };
    });
    return draft;
  });
}

export function moveBezierHandle(
  doc: VectorDocument,
  nodeId: string,
  subpathId: string,
  anchorId: string,
  which: 'in' | 'out',
  pos: Vec2
): VectorDocument {
  return commitVectorChange(doc, 'Adjust Bézier Tangent', (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (n.id !== nodeId || n.kind !== 'path') return n;
      return {
        ...n,
        geometry: {
          ...n.geometry,
          subpaths: n.geometry.subpaths.map((sp) => {
            if (sp.id !== subpathId) return sp;
            return {
              ...sp,
              anchors: sp.anchors.map((a) => {
                if (a.id !== anchorId) return a;
                const next: BezierAnchor = { ...a };
                const clean = { x: Number(pos.x.toFixed(2)), y: Number(pos.y.toFixed(2)) };
                if (which === 'in') next.handleIn = clean;
                else next.handleOut = clean;

                // Enforce G¹ smooth / symmetric tangent coupling automatically!
                if (a.pointType === 'smooth' || a.pointType === 'symmetric') {
                  const dx = clean.x - a.x;
                  const dy = clean.y - a.y;
                  const len = Math.hypot(dx, dy);
                  if (len > 0.5) {
                    const other = which === 'in' ? a.handleOut : a.handleIn;
                    const otherLen =
                      a.pointType === 'symmetric'
                        ? len
                        : other
                          ? Math.max(1, Math.hypot(other.x - a.x, other.y - a.y))
                          : len;
                    const opp = {
                      x: Number((a.x - (dx / len) * otherLen).toFixed(2)),
                      y: Number((a.y - (dy / len) * otherLen).toFixed(2))
                    };
                    if (which === 'in') next.handleOut = opp;
                    else next.handleIn = opp;
                  }
                }
                return next;
              })
            };
          })
        }
      };
    });
    return draft;
  });
}

export function setBezierPointType(
  doc: VectorDocument,
  nodeId: string,
  subpathId: string,
  anchorId: string,
  pointType: BezierPointType
): VectorDocument {
  return commitVectorChange(doc, `Set Vertex ${pointType}`, (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (n.id !== nodeId || n.kind !== 'path') return n;
      return {
        ...n,
        geometry: {
          ...n.geometry,
          subpaths: n.geometry.subpaths.map((sp) => {
            if (sp.id !== subpathId) return sp;
            return {
              ...sp,
              anchors: sp.anchors.map((a) => {
                if (a.id !== anchorId) return a;
                if (pointType === 'corner') return { ...a, pointType };
                const hOut = a.handleOut ?? { x: a.x + 36, y: a.y };
                const dx = hOut.x - a.x;
                const dy = hOut.y - a.y;
                const len = Math.hypot(dx, dy) || 36;
                const hIn = {
                  x: Number((a.x - (dx / len) * len).toFixed(2)),
                  y: Number((a.y - (dy / len) * len).toFixed(2))
                };
                return { ...a, pointType, handleIn: hIn, handleOut: hOut };
              })
            };
          })
        }
      };
    });
    return draft;
  });
}

export function insertAnchorOnPath(
  doc: VectorDocument,
  nodeId: string,
  subpathId: string,
  afterIndex: number
): VectorDocument {
  return commitVectorChange(doc, 'Insert Bézier Anchor', (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (n.id !== nodeId || n.kind !== 'path') return n;
      return {
        ...n,
        geometry: {
          ...n.geometry,
          subpaths: n.geometry.subpaths.map((sp) => {
            if (sp.id !== subpathId || sp.anchors.length < 2) return sp;
            const i = Math.max(0, Math.min(afterIndex, sp.anchors.length - 1));
            const a0 = sp.anchors[i];
            const a1 = sp.anchors[(i + 1) % sp.anchors.length];
            const mx = Number(((a0.x + a1.x) / 2).toFixed(2));
            const my = Number(((a0.y + a1.y) / 2).toFixed(2));
            const inserted: BezierAnchor = {
              id: uid('anc'),
              x: mx,
              y: my,
              handleIn: { x: Number(((a0.x + mx) / 2).toFixed(2)), y: Number(((a0.y + my) / 2).toFixed(2)) },
              handleOut: { x: Number(((mx + a1.x) / 2).toFixed(2)), y: Number(((my + a1.y) / 2).toFixed(2)) },
              pointType: 'smooth'
            };
            const anchors = [...sp.anchors];
            anchors.splice(i + 1, 0, inserted);
            return { ...sp, anchors };
          })
        }
      };
    });
    return draft;
  });
}

export function deleteBezierAnchor(
  doc: VectorDocument,
  nodeId: string,
  subpathId: string,
  anchorId: string
): VectorDocument {
  return commitVectorChange(doc, 'Delete Bézier Anchor', (draft) => {
    draft.nodes = draft.nodes.map((n) => {
      if (n.id !== nodeId || n.kind !== 'path') return n;
      return {
        ...n,
        geometry: {
          ...n.geometry,
          subpaths: n.geometry.subpaths.map((sp) => {
            if (sp.id !== subpathId || sp.anchors.length <= 2) return sp;
            return { ...sp, anchors: sp.anchors.filter((a) => a.id !== anchorId) };
          })
        }
      };
    });
    draft.selectedAnchor = null;
    return draft;
  });
}

/* ============================================================================
 * LIVE NON-DESTRUCTIVE BOOLEAN PATHFINDER & MODIFIER STACK
 * ========================================================================== */

export function createLiveBooleanOp(
  doc: VectorDocument,
  op: VectorBooleanOpKind,
  operandIds: string[]
): VectorDocument {
  const valid = operandIds.filter((id) => doc.nodes.some((n) => n.id === id));
  if (valid.length < 2) return doc;
  const first = doc.nodes.find((n) => n.id === valid[0])!;
  const opNames: Record<VectorBooleanOpKind, string> = {
    union: 'Union',
    subtract: 'Subtract',
    intersect: 'Intersect',
    exclude: 'Exclude'
  };
  const boolNode: VectorNode = {
    id: uid('bool'),
    kind: 'boolean_op',
    name: `Live ${opNames[op]} (${valid.length})`,
    layerId: first.layerId,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    op,
    operandIds: valid,
    hideOperands: true,
    fill: structuredClone(first.fill),
    stroke: structuredClone(first.stroke),
    transform: defaultTransform(),
    modifiers: []
  };
  return addVectorNode(doc, boolNode, `Live Boolean ${opNames[op]}`);
}

export function createDefaultModifier(kind: VectorModifierKind): VectorModifier {
  const id = uid('mod');
  switch (kind) {
    case 'offset_path':
      return { id, kind, enabled: true, amount: 12 };
    case 'round_corners':
      return { id, kind, enabled: true, amount: 14 };
    case 'zig_zag':
      return { id, kind, enabled: true, amount: 8, count: 6, smooth: false };
    case 'pucker_bloat':
      return { id, kind, enabled: true, amount: 0.25 };
    case 'mirror_symmetry':
      return { id, kind, enabled: true, axis: 'x', dx: 12 };
    case 'linear_array':
      return { id, kind, enabled: true, count: 4, dx: 48, dy: 0 };
    case 'radial_array':
      return { id, kind, enabled: true, count: 6, dx: 0, dy: 0 };
    case 'drop_shadow':
      return { id, kind, enabled: true, dx: 4, dy: 8, amount: 14, color: '#0f172a', opacity: 0.22 };
    case 'gaussian_blur':
      return { id, kind, enabled: true, amount: 3 };
  }
}

export function addModifierToNode(
  doc: VectorDocument,
  nodeId: string,
  kind: VectorModifierKind,
  override?: Partial<VectorModifier>
): VectorDocument {
  const mod: VectorModifier = { ...createDefaultModifier(kind), ...override };
  return commitVectorChange(doc, `Add ${kind} Modifier`, (draft) => {
    draft.nodes = draft.nodes.map((n) =>
      n.id === nodeId ? { ...n, modifiers: [...n.modifiers, mod] } : n
    );
    return draft;
  });
}

export function updateModifier(
  doc: VectorDocument,
  nodeId: string,
  modifierId: string,
  patch: Partial<VectorModifier>
): VectorDocument {
  return commitVectorChange(doc, 'Update Modifier', (draft) => {
    draft.nodes = draft.nodes.map((n) =>
      n.id === nodeId
        ? { ...n, modifiers: n.modifiers.map((m) => (m.id === modifierId ? { ...m, ...patch } : m)) }
        : n
    );
    return draft;
  });
}

export function removeModifier(doc: VectorDocument, nodeId: string, modifierId: string): VectorDocument {
  return commitVectorChange(doc, 'Remove Modifier', (draft) => {
    draft.nodes = draft.nodes.map((n) =>
      n.id === nodeId ? { ...n, modifiers: n.modifiers.filter((m) => m.id !== modifierId) } : n
    );
    return draft;
  });
}

/* ============================================================================
 * LAYERS, CLIP MASKS, EYEDROPPER & SVG PATH IMPORT
 * ========================================================================== */

export function addLayer(doc: VectorDocument, name?: string): VectorDocument {
  const palette = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626', '#0891b2'];
  const layer: VectorLayer = {
    id: uid('layer'),
    name: name || `Layer ${doc.layers.length + 1}`,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    colorTag: palette[doc.layers.length % palette.length]
  };
  return commitVectorChange(doc, `Add Layer "${layer.name}"`, (draft) => {
    draft.layers.push(layer);
    draft.activeLayerId = layer.id;
    return draft;
  });
}

export function updateLayer(
  doc: VectorDocument,
  layerId: string,
  patch: Partial<VectorLayer>
): VectorDocument {
  return commitVectorChange(doc, 'Update Layer', (draft) => {
    draft.layers = draft.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l));
    return draft;
  });
}

export function setLayerClipMask(
  doc: VectorDocument,
  layerId: string,
  clipMaskNodeId: string | undefined
): VectorDocument {
  return commitVectorChange(doc, clipMaskNodeId ? 'Set Clip Mask' : 'Clear Clip Mask', (draft) => {
    draft.layers = draft.layers.map((l) => (l.id === layerId ? { ...l, clipMaskNodeId } : l));
    return draft;
  });
}

export function applyEyedropperStyle(
  doc: VectorDocument,
  sourceNodeId: string,
  targetNodeIds: string[]
): VectorDocument {
  const src = doc.nodes.find((n) => n.id === sourceNodeId);
  if (!src || targetNodeIds.length === 0) return doc;
  const targets = new Set(targetNodeIds);
  return commitVectorChange(doc, 'Eyedropper Copy Style', (draft) => {
    draft.nodes = draft.nodes.map((n) =>
      targets.has(n.id)
        ? {
            ...n,
            fill: structuredClone(src.fill),
            stroke: structuredClone(src.stroke),
            opacity: src.opacity,
            blendMode: src.blendMode
          }
        : n
    );
    return draft;
  });
}

export function importSvgPathAsNode(
  doc: VectorDocument,
  svgPathD: string,
  name = 'Imported SVG Path',
  fill: VectorPaint = { kind: 'solid', color: '#2563eb', opacity: 0.9 }
): VectorDocument {
  const geometry = parseSvgPathD(svgPathD);
  if (geometry.subpaths.length === 0) return doc;
  const bb = computePathBBox(geometry);
  const pathNode: VectorPathNode = {
    id: uid('path'),
    kind: 'path',
    name,
    layerId: doc.activeLayerId || doc.layers[0]?.id || 'layer_main',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    geometry,
    fill,
    stroke: defaultStroke('#0f172a', 2),
    transform: {
      ...defaultTransform(),
      tx: bb.width === 0 ? 120 : 0,
      ty: bb.height === 0 ? 120 : 0
    },
    modifiers: []
  };
  return addVectorNode(doc, pathNode, `Import SVG Path "${name}"`);
}
