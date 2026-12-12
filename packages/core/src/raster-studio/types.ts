/**
 * Fully Reusable Non-Destructive Raster Graphics Engine Types
 * Adobe Photoshop / Corel PHOTO-PAINT Class — Dual-Mode (Procedural Graph <-> WYSIWYG) + Lean 4 Verified.
 * Zero DOM dependencies: runs identically in Browser, Studio, Node.js, CLI, and MCP Server.
 */

export type RasterColorSpace = 'sRGB' | 'Display-P3' | 'Linear-RGB';

export interface RasterCanvasSpec {
  width: number;
  height: number;
  dpi: number;
  colorSpace: RasterColorSpace;
  bitDepth: 8 | 16;
  background: string; // hex or 'transparent'
}

/** All 16 Adobe Photoshop / Corel PHOTO-PAINT separable + non-separable HSL blend modes */
export type RasterBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color_dodge'
  | 'color_burn'
  | 'hard_light'
  | 'soft_light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type BrushTipKind =
  | 'soft_round'
  | 'hard_round'
  | 'airbrush'
  | 'calligraphy'
  | 'chalk'
  | 'smudge'
  | 'eraser'
  | 'clone_stamp'
  | 'dodge'
  | 'burn';

export interface BrushPoint {
  x: number;
  y: number;
  /** Pressure in [0, 1] */
  pressure: number;
}

export interface RasterBrushStroke {
  id: string;
  tip: BrushTipKind;
  color: string;
  size: number;
  /** Hardness in [0, 1] */
  hardness: number;
  /** Opacity in [0, 1] */
  opacity: number;
  /** Flow in [0, 1] */
  flow: number;
  /** Spacing ratio relative to radius (0.15..1.5) */
  spacing: number;
  angleDeg?: number;
  /** Offset for Clone Stamp sampling */
  cloneOffset?: { dx: number; dy: number };
  points: BrushPoint[];
}

export interface RasterFillOp {
  id: string;
  kind: 'solid' | 'linear_gradient' | 'radial_gradient';
  color1: string;
  color2?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  opacity: number;
  /** Optional bounding mask when filled inside an active selection */
  bounds?: { x: number; y: number; width: number; height: number };
}

/** 12 Live Non-Destructive Adjustment Layers & Smart Filters */
export type RasterFilterKind =
  | 'brightness_contrast'
  | 'hue_saturation'
  | 'levels'
  | 'curves'
  | 'color_balance'
  | 'gaussian_blur'
  | 'unsharp_mask'
  | 'vignette'
  | 'chromatic_aberration'
  | 'posterize'
  | 'grayscale_bw'
  | 'sepia_tone';

export interface RasterFilterSpec {
  id: string;
  kind: RasterFilterKind;
  enabled: boolean;
  /** Primary intensity: brightness (-100..100), hueDeg (-180..180), blur radius (0..32), posterize levels (2..32), vignette (0..1), etc. */
  amount: number;
  /** Secondary intensity: contrast (-100..100), saturation (-100..100), sharpness (0..3), gamma (0.2..3.0), shiftPx, etc. */
  secondary?: number;
  /** Tertiary intensity: lightness (-100..100), shadow/highlight balance, etc. */
  tertiary?: number;
  /** Levels black/white points (0..255) */
  inBlack?: number;
  inWhite?: number;
}

export interface RasterLayerMask {
  enabled: boolean;
  inverted: boolean;
  shape: 'rect' | 'ellipse' | 'vignette_radial';
  x: number;
  y: number;
  width: number;
  height: number;
  featherPx: number;
}

export interface RasterLayerTransform {
  tx: number;
  ty: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
}

export type RasterLayerKind =
  | 'pixel'
  | 'procedural_gradient'
  | 'procedural_scene'
  | 'adjustment'
  | 'text'
  | 'smart_object';

export interface RasterLayer {
  id: string;
  name: string;
  kind: RasterLayerKind;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: RasterBlendMode;
  clippingMask: boolean;
  colorTag: string;
  transform: RasterLayerTransform;
  /** Non-destructive recorded fill operations */
  fills: RasterFillOp[];
  /** Non-destructive pressure-sensitive brush strokes */
  strokes: RasterBrushStroke[];
  /** Non-destructive live adjustment / smart filter stack */
  filters: RasterFilterSpec[];
  /** Optional non-destructive soft alpha mask */
  mask?: RasterLayerMask;
  /** Optional procedural scene generator params (landscape, studio portrait orb, cyber poster grid, etc.) */
  proceduralPreset?:
    | 'studio_backdrop'
    | 'portrait_sphere'
    | 'rim_lights'
    | 'sunset_sky'
    | 'mountain_ridge'
    | 'sun_reflection'
    | 'cyber_grid'
    | 'neon_prism'
    | 'bokeh_dust';
  /** Optional text overlay parameters */
  textSpec?: {
    content: string;
    x: number;
    y: number;
    fontSize: number;
    color: string;
  };
  /** Optional linked SpecGraph node ID for bidirectional Graph <-> Raster sync */
  graphNodeId?: string;
}

export interface RasterSelection {
  kind: 'none' | 'rect' | 'ellipse' | 'lasso' | 'magic_wand';
  x: number;
  y: number;
  width: number;
  height: number;
  polygon?: Array<{ x: number; y: number }>;
  featherPx: number;
  inverted: boolean;
  tolerance?: number;
}

export type RasterToolId =
  | 'move'
  | 'marquee_rect'
  | 'marquee_ellipse'
  | 'lasso'
  | 'magic_wand'
  | 'crop'
  | 'brush'
  | 'eraser'
  | 'bucket_fill'
  | 'gradient'
  | 'clone_stamp'
  | 'dodge_burn'
  | 'eyedropper'
  | 'hand';

export type RasterTemplateId =
  | 'studio_portrait_comp'
  | 'sunset_landscape_grade'
  | 'cyber_poster_fx'
  | 'blank_canvas';

export interface RasterBrushSettings {
  tip: BrushTipKind;
  size: number;
  hardness: number;
  opacity: number;
  flow: number;
  spacing: number;
}

export interface RasterDocumentSnapshot {
  label: string;
  timestamp: number;
  canvas: RasterCanvasSpec;
  layers: RasterLayer[];
  selection: RasterSelection;
}

export interface RasterDocument {
  id: string;
  title: string;
  canvas: RasterCanvasSpec;
  layers: RasterLayer[];
  activeLayerId: string;
  activeTool: RasterToolId;
  foregroundColor: string;
  backgroundColor: string;
  brush: RasterBrushSettings;
  selection: RasterSelection;
  historyPast: RasterDocumentSnapshot[];
  historyFuture: RasterDocumentSnapshot[];
}

export interface RasterBuffer {
  width: number;
  height: number;
  /** Interleaved RGBA bytes (`length === width * height * 4`) */
  data: Uint8ClampedArray;
}

export interface RasterHistogram {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
  meanLuminance: number;
  shadowClipPct: number;
  highlightClipPct: number;
  dynamicRangePct: number;
  pixelCount: number;
}

export type RasterTheoremId =
  | 'raster_dag_acyclic'
  | 'canvas_dimensions_valid'
  | 'rgba_channels_clamped'
  | 'blend_alpha_bounded'
  | 'filter_stack_terminates'
  | 'selection_bounds_safe'
  | 'clipping_mask_base_valid'
  | 'histogram_exposure_balanced'
  | 'color_depth_and_profile_valid'
  | 'stroke_coordinates_finite';

export interface RasterTheoremResult {
  id: RasterTheoremId;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
  affectedLayerIds: string[];
}

export interface RasterVerificationReport {
  ok: boolean;
  provedCount: number;
  totalTheorems: number;
  warningCount: number;
  errorCount: number;
  theorems: RasterTheoremResult[];
  histogram: RasterHistogram;
  lean4Spec: string;
  summary: string;
}
