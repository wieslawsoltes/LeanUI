import type { PresetDefinition } from '../types.js';

/**
 * Bottom-Up Atomic Primitives Showcase:
 * Demonstrates how every subsystem builds from Tier 0 Atomic Primitives -> Tier 1 Composites -> Tier 2 Views:
 *   - 3D Graphics: MeshVertex3D + ShaderOp3D -> Model3D + Material3D -> Viewport3D
 *   - Audio & Video DSP: AudioOsc -> AudioDsp; VideoPixelOp -> VideoDsp
 *   - Office OpenXML & Forms: OfficeCell + OfficeRun -> OfficeSheet/OfficeSection; FormRule -> FormField
 *   - UI Atoms: UiAtom -> Composed Verified Status Strip
 */
export const ATOMIC_PRIMITIVES_SHOWCASE_PRESET: PresetDefinition = {
  key: 'atomic_primitives_showcase',
  label: 'Bottom-Up Atomic Primitives Lab (3D Mesh, Shader, Osc, Cell & Rule)',
  title: 'AtomicPrimitivesLab',
  nodes: [
    // Shared state
    { id: 'st_freq', category: 'viewmodel', kind: 'state', name: 'carrierHz', leanType: 'Nat', initValue: '440', x: 30, y: 40 },
    { id: 'st_seats', category: 'viewmodel', kind: 'state', name: 'seats', leanType: 'Nat', initValue: '40', x: 30, y: 170 },
    { id: 'inv_seats', category: 'viewmodel', kind: 'invariant', name: 'seatsWithinLimit', expr: 'seats <= 500', x: 30, y: 300 },

    // Tier 0 -> Tier 1 -> Tier 2: Atomic 3D Geometry + Procedural Shader -> Model3D -> Viewport3D
    { id: 'mv_1', category: 'design', kind: 'mesh_vertex_3d', name: 'CrystalApex', primKind: 'triangle', xExpr: '0', yExpr: '1.4', zExpr: '0', u: 0.5, v: 1, colorHex: '#38bdf8', indicesCsv: '0,1,2', x: 310, y: 30 },
    { id: 'sh_1', category: 'design', kind: 'shader_op_3d', name: 'NeonFresnelOp', shaderOp: 'fresnel', colorAHex: '#38bdf8', colorBHex: '#a855f7', scaleExpr: '4', speedExpr: '1', intensityExpr: '0.9', x: 310, y: 170 },
    { id: 'mat_1', category: 'design', kind: 'material_3d', name: 'CrystalMaterial', colorHex: '#38bdf8', secondaryColorHex: '#a855f7', metallic: 0.65, roughness: 0.2, pattern: 'plasma', patternScale: 4, x: 580, y: 170 },
    { id: 'm3d_1', category: 'design', kind: 'model_3d', name: 'AtomicCrystalMesh', primitive: 'octahedron', posXExpr: '0', posYExpr: '0', posZExpr: '0', rotXExpr: '15', rotYExpr: '35', rotZExpr: '0', scaleExpr: '1.2', segments: 16, material: { colorHex: '#38bdf8', metallic: 0.65, roughness: 0.2 }, x: 840, y: 70 },

    // Tier 0 Audio Oscillator + Video Pixel Kernel
    { id: 'osc_1', category: 'design', kind: 'audio_osc', name: 'SineCarrierOsc', oscKind: 'sine', freqExpr: '440', gainExpr: '0.5', attackMs: 10, releaseMs: 120, x: 310, y: 320 },
    { id: 'px_1', category: 'design', kind: 'video_pixel_op', name: 'WarmGradePixelOp', pixelOp: 'channel_gain', rExpr: '1.15', gExpr: '1.0', bExpr: '0.88', strengthExpr: '0.85', x: 310, y: 460 },

    // Tier 0 Office Cell + Office Run + Provable Form Rule + Atomic Ribbon Command
    { id: 'oc_1', category: 'design', kind: 'office_cell', name: 'TotalArrCell', cellRef: 'B5', valueExpr: '148000', formulaExpr: '=SUM(B2:B4)', numFormat: 'currency', bold: true, fillHex: '#f0fdf4', x: 580, y: 320 },
    { id: 'or_1', category: 'design', kind: 'office_run', name: 'ExecutiveHighlightRun', text: 'Verified by Lean 4 Atomic Graph Architecture', bold: true, italic: false, fontSizePt: 12, colorHex: '#185abd', x: 580, y: 460 },
    { id: 'fr_1', category: 'design', kind: 'form_rule', name: 'SeatRangeRule', ruleKind: 'range', targetFieldKey: 'seats', expr: 'seats >= 1 && seats <= 500', errorMessage: 'Seats must stay within [1..500]', minBound: 1, maxBound: 500, x: 840, y: 320 },
    { id: 'rc_1', category: 'design', kind: 'ribbon_command', name: 'ExportAllCommand', role: 'qat_action', commandId: 'export_all', label: 'Export Suite', icon: '📦', shortcut: 'Ctrl+Shift+E', enabledExpr: 'true', x: 840, y: 460 },

    // Tier 2 Views composed with Atomic UI Primitives (UiAtom) + Viewport3D
    { id: 'v_root', category: 'view', kind: 'container', name: 'AtomicLabRoot', tag: 'main', layout: 'col', styleVariant: 'card', x: 1120, y: 40 },
    { id: 'v_atom_hdr', category: 'view', kind: 'ui_atom', name: 'AtomicBanner', atomKind: 'box', text: '⚛ Bottom-Up Atomic Primitives: 3D Vertices, Shaders, Oscillators, Excel Cells & Lean 4 Rules', paddingPx: 12, bgHex: '#0f172a', fgHex: '#38bdf8', radiusPx: 10, ariaLabel: 'Atomic Primitives Banner', x: 1400, y: 30 },
    { id: 'v_vp3d', category: 'view', kind: 'viewport_3d', name: 'AtomicCrystalViewport', renderer: 'webgl', cameraMode: 'perspective', fovDeg: 45, widthPx: 480, heightPx: 260, bgHex: '#0b1120', cameraDist: 4.5, cameraYawDeg: 30, cameraPitchDeg: 20, autoRotate: true, autoRotateSpeed: 28, enableOrbit: true, showGrid: true, showAxes: true, wireframe: false, shading: 'pbr', ambientLightHex: '#94a3b8', ambientIntensity: 0.4, keyLightPos: [4, 6, 5], keyLightHex: '#ffffff', ariaLabel: 'Atomic 3D Crystal Viewport', x: 1400, y: 170 }
  ],
  edges: [
    { id: 'ae_1', fromNode: 'st_seats', fromPort: 'val', toNode: 'inv_seats', toPort: 'check' },
    { id: 'ae_2', fromNode: 'st_freq', fromPort: 'val', toNode: 'osc_1', toPort: 'freq' },
    { id: 'ae_3', fromNode: 'st_seats', fromPort: 'val', toNode: 'fr_1', toPort: 'val' },
    { id: 'ae_4', fromNode: 'mv_1', fromPort: 'geo', toNode: 'm3d_1', toPort: 'geometry' },
    { id: 'ae_5', fromNode: 'sh_1', fromPort: 'shader', toNode: 'mat_1', toPort: 'shader' },
    { id: 'ae_6', fromNode: 'mat_1', fromPort: 'material', toNode: 'm3d_1', toPort: 'material' },
    { id: 'ae_7', fromNode: 'm3d_1', fromPort: 'scene', toNode: 'v_vp3d', toPort: 'scene' },
    { id: 'ae_8', fromNode: 'v_root', fromPort: 'children', toNode: 'v_atom_hdr', toPort: 'parent' },
    { id: 'ae_9', fromNode: 'v_root', fromPort: 'children', toNode: 'v_vp3d', toPort: 'parent' }
  ]
};
