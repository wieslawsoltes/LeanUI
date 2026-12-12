/**
 * Fully Reusable Non-Destructive Vector Graphics Engine Types
 * Adobe Illustrator / CorelDRAW Class — Dual-Mode (Procedural Graph <-> WYSIWYG) + Lean 4 Verified.
 * Zero DOM dependencies: runs identically in Browser, Studio, Node.js, CLI, and MCP Server.
 */

export interface Vec2 {
  x: number;
  y: number;
}

/** 2D affine matrix `[a, b, c, d, tx, ty]` representing x' = a*x + c*y + tx, y' = b*x + d*y + ty */
export type Matrix2D = [number, number, number, number, number, number];

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export type BezierPointType = 'corner' | 'smooth' | 'symmetric';

export interface BezierAnchor {
  id: string;
  x: number;
  y: number;
  /** Absolute canvas coordinates of incoming cubic control handle (optional = sharp corner in) */
  handleIn?: Vec2;
  /** Absolute canvas coordinates of outgoing cubic control handle (optional = sharp corner out) */
  handleOut?: Vec2;
  pointType: BezierPointType;
}

export interface VectorSubPath {
  id: string;
  closed: boolean;
  anchors: BezierAnchor[];
}

export interface VectorPathGeometry {
  subpaths: VectorSubPath[];
  fillRule: 'nonzero' | 'evenodd';
}

export interface GradientStop {
  offset: number; // 0..1
  color: string;
  opacity?: number;
}

export type VectorPaint =
  | { kind: 'none' }
  | { kind: 'solid'; color: string; opacity: number }
  | { kind: 'linear_gradient'; angleDeg: number; stops: GradientStop[] }
  | { kind: 'radial_gradient'; cx: number; cy: number; r: number; stops: GradientStop[] };

export interface VectorStroke {
  paint: VectorPaint;
  width: number;
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  miterLimit: number;
  dashArray: number[];
  dashOffset: number;
  align: 'center' | 'inside' | 'outside';
}

export type VectorBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'difference'
  | 'exclusion';

/* ============================================================================
 * Non-Destructive Live Modifiers (Illustrator Live Effects / CorelDRAW Effects)
 * ========================================================================== */

export type VectorModifierKind =
  | 'offset_path'
  | 'round_corners'
  | 'zig_zag'
  | 'mirror_symmetry'
  | 'linear_array'
  | 'radial_array'
  | 'pucker_bloat'
  | 'drop_shadow'
  | 'gaussian_blur';

export interface VectorModifier {
  id: string;
  kind: VectorModifierKind;
  enabled: boolean;
  /** Offset distance (px), corner radius (px), blur radius, or pucker amount (-0.6..0.6) */
  amount?: number;
  /** ZigZag frequency or array clone count */
  count?: number;
  /** Secondary parameter (dx / radius / amplitude) */
  dx?: number;
  dy?: number;
  rotateStepDeg?: number;
  axis?: 'x' | 'y' | 'both';
  smooth?: boolean;
  color?: string;
  opacity?: number;
}

/* ============================================================================
 * Vector Nodes & Procedural DAG Elements
 * ========================================================================== */

export type VectorNodeKind =
  | 'rect'
  | 'ellipse'
  | 'polygon'
  | 'star'
  | 'line'
  | 'path'
  | 'text'
  | 'boolean_op'
  | 'symbol_instance';

export type VectorBooleanOpKind = 'union' | 'subtract' | 'intersect' | 'exclude';

export interface VectorTransform {
  tx: number;
  ty: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  skewXDeg?: number;
  skewYDeg?: number;
}

export interface VectorNodeBase {
  id: string;
  kind: VectorNodeKind;
  name: string;
  layerId: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: VectorBlendMode;
  fill: VectorPaint;
  stroke: VectorStroke;
  transform: VectorTransform;
  modifiers: VectorModifier[];
  /** Optional linked SpecGraph nodeId for bidirectional Graph <-> Vector sync */
  graphNodeId?: string;
}

export interface VectorRectNode extends VectorNodeBase {
  kind: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  cornerRadius: number;
}

export interface VectorEllipseNode extends VectorNodeBase {
  kind: 'ellipse';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface VectorPolygonNode extends VectorNodeBase {
  kind: 'polygon';
  cx: number;
  cy: number;
  radius: number;
  sides: number;
}

export interface VectorStarNode extends VectorNodeBase {
  kind: 'star';
  cx: number;
  cy: number;
  outerRadius: number;
  innerRadius: number;
  points: number;
}

export interface VectorLineNode extends VectorNodeBase {
  kind: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  arrowStart?: boolean;
  arrowEnd?: boolean;
}

export interface VectorPathNode extends VectorNodeBase {
  kind: 'path';
  geometry: VectorPathGeometry;
}

export interface VectorTextNode extends VectorNodeBase {
  kind: 'text';
  x: number;
  y: number;
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  letterSpacing: number;
  textAnchor: 'start' | 'middle' | 'end';
}

export interface VectorBooleanNode extends VectorNodeBase {
  kind: 'boolean_op';
  op: VectorBooleanOpKind;
  operandIds: string[];
  /** Hide source operands automatically while keeping them 100% live & editable! */
  hideOperands: boolean;
}

export interface VectorSymbolInstanceNode extends VectorNodeBase {
  kind: 'symbol_instance';
  sourceNodeId: string;
}

export type VectorNode =
  | VectorRectNode
  | VectorEllipseNode
  | VectorPolygonNode
  | VectorStarNode
  | VectorLineNode
  | VectorPathNode
  | VectorTextNode
  | VectorBooleanNode
  | VectorSymbolInstanceNode;

export interface VectorLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: VectorBlendMode;
  colorTag: string;
  clipMaskNodeId?: string;
  collapsed?: boolean;
}

export interface VectorArtboard {
  width: number;
  height: number;
  background: string;
  gridSize: number;
  showGrid: boolean;
  snapToGrid: boolean;
  snapToObjects: boolean;
  bleedPx: number;
}

export type VectorToolId =
  | 'select'
  | 'direct_select'
  | 'pen'
  | 'rect'
  | 'ellipse'
  | 'polygon'
  | 'star'
  | 'line'
  | 'text'
  | 'knife'
  | 'eyedropper'
  | 'hand';

export type VectorTemplateId = 'emblem_badge' | 'ui_icon_pack' | 'technical_diagram' | 'blank_artboard';

export interface VectorDocumentSnapshot {
  label: string;
  timestamp: number;
  artboard: VectorArtboard;
  layers: VectorLayer[];
  nodes: VectorNode[];
}

export interface VectorDocument {
  id: string;
  title: string;
  artboard: VectorArtboard;
  layers: VectorLayer[];
  nodes: VectorNode[];
  selectedIds: string[];
  selectedAnchor?: { nodeId: string; subpathId: string; anchorId: string } | null;
  activeLayerId: string;
  activeTool: VectorToolId;
  historyPast: VectorDocumentSnapshot[];
  historyFuture: VectorDocumentSnapshot[];
}

/* ============================================================================
 * Lean 4 Formal Vector Verification Model
 * ========================================================================== */

export type VectorTheoremId =
  | 'vector_dag_acyclic'
  | 'bezier_anchors_finite'
  | 'smooth_tangent_collinear'
  | 'closed_contours_nonzero_area'
  | 'affine_transforms_invertible'
  | 'artboard_bounds_safe'
  | 'boolean_operands_valid'
  | 'modifier_stack_bounded'
  | 'wcag_color_contrast'
  | 'layer_references_closed';

export interface VectorTheoremResult {
  id: VectorTheoremId;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
  affectedNodeIds: string[];
}

export interface VectorVerificationReport {
  ok: boolean;
  provedCount: number;
  totalTheorems: number;
  warningCount: number;
  errorCount: number;
  theorems: VectorTheoremResult[];
  lean4Spec: string;
  summary: string;
}

export interface EvaluatedVectorShape {
  node: VectorNode;
  geometry: VectorPathGeometry | null;
  bbox: BBox;
  svgPathD: string;
  hasDropShadow: boolean;
  shadowSpec?: { dx: number; dy: number; blur: number; color: string; opacity: number };
  blurRadius: number;
  isHiddenByBoolean: boolean;
}
