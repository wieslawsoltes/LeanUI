/**
 * Fully Reusable 2D & 3D AutoCAD-Class CAD Engine Types
 * Destructive & Parametric 2D/3D Editing · DXF (R12–R2018) & DWG (AC1015–AC1032) ·
 * Semantic OWL/SHACL Ontology Integration · Lean 4 Formally Verified. Zero DOM dependencies!
 */
import type { OntologyAnalysisReport } from '../ontology/types.js';

export interface CadVec3 {
  x: number;
  y: number;
  z: number;
}
type Vec3 = CadVec3;

export interface BBox3D {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export type CadUnits = 'mm' | 'cm' | 'm' | 'in' | 'ft';

export type CadProjectionMode = 'top_2d' | 'front_2d' | 'right_2d' | 'iso_3d' | 'perspective_3d';

export type CadRenderStyle = 'wireframe' | 'hidden_line' | 'shaded' | 'shaded_edges' | 'xray';

export type CadLinetype = 'Continuous' | 'DASHED' | 'CENTER' | 'HIDDEN' | 'PHANTOM' | 'DOT';

export interface CadLayer {
  id: string;
  name: string;
  /** Standard AutoCAD Color Index (1=Red, 2=Yellow, 3=Green, 4=Cyan, 5=Blue, 6=Magenta, 7=White/Black, 8=Gray) */
  aciColor: number;
  hexColor: string;
  linetype: CadLinetype;
  lineweightMm: number;
  on: boolean;
  frozen: boolean;
  locked: boolean;
  plot: boolean;
}

export type CadSemanticClass =
  | 'cad:Sketch2D'
  | 'cad:Solid3D'
  | 'cad:StructuralMember'
  | 'cad:Fastener'
  | 'cad:VoidCutout'
  | 'cad:Enclosure'
  | 'cad:Annotation'
  | 'cad:Dimension'
  | 'cad:BlockReference';

export type CadEntityKind =
  | 'line'
  | 'polyline'
  | 'circle'
  | 'arc'
  | 'rect'
  | 'spline'
  | 'text'
  | 'dim_linear'
  | 'dim_radial'
  | 'block_ref'
  | 'box_3d'
  | 'cylinder_3d'
  | 'sphere_3d'
  | 'cone_3d'
  | 'torus_3d'
  | 'extrude_3d'
  | 'revolve_3d'
  | 'csg_boolean_3d';

export interface CadEntityBase {
  id: string;
  kind: CadEntityKind;
  name: string;
  layerId: string;
  /** Optional entity-level hex color override (otherwise ByLayer) */
  colorOverride?: string;
  /** Semantic ontology class for OWL 2 / SHACL reasoning */
  semanticClass: CadSemanticClass;
  /** Optional semantic relationship targets (e.g. matesWith / partOf) */
  matesWithIds?: string[];
  partOfId?: string;
  graphNodeId?: string;
}

export interface CadLineEntity extends CadEntityBase {
  kind: 'line';
  start: Vec3;
  end: Vec3;
}

export interface CadPolylineEntity extends CadEntityBase {
  kind: 'polyline';
  points: Vec3[];
  closed: boolean;
}

export interface CadCircleEntity extends CadEntityBase {
  kind: 'circle';
  center: Vec3;
  radius: number;
}

export interface CadArcEntity extends CadEntityBase {
  kind: 'arc';
  center: Vec3;
  radius: number;
  startAngleDeg: number;
  endAngleDeg: number;
}

export interface CadRectEntity extends CadEntityBase {
  kind: 'rect';
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  filletRadius?: number;
}

export interface CadSplineEntity extends CadEntityBase {
  kind: 'spline';
  controlPoints: Vec3[];
  closed: boolean;
}

export interface CadTextEntity extends CadEntityBase {
  kind: 'text';
  position: Vec3;
  content: string;
  height: number;
  rotationDeg?: number;
}

export interface CadDimLinearEntity extends CadEntityBase {
  kind: 'dim_linear';
  p1: Vec3;
  p2: Vec3;
  offset: number;
  labelOverride?: string;
}

export interface CadDimRadialEntity extends CadEntityBase {
  kind: 'dim_radial';
  center: Vec3;
  radius: number;
  angleDeg: number;
  isDiameter?: boolean;
}

export interface CadBlockRefEntity extends CadEntityBase {
  kind: 'block_ref';
  blockName: string;
  insertPoint: Vec3;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotationDeg: number;
}

export interface CadBox3DEntity extends CadEntityBase {
  kind: 'box_3d';
  origin: Vec3;
  width: number;
  depth: number;
  height: number;
  rotationZDeg?: number;
}

export interface CadCylinder3DEntity extends CadEntityBase {
  kind: 'cylinder_3d';
  baseCenter: Vec3;
  radius: number;
  height: number;
  segments?: number;
}

export interface CadSphere3DEntity extends CadEntityBase {
  kind: 'sphere_3d';
  center: Vec3;
  radius: number;
  segments?: number;
}

export interface CadCone3DEntity extends CadEntityBase {
  kind: 'cone_3d';
  baseCenter: Vec3;
  bottomRadius: number;
  topRadius: number;
  height: number;
  segments?: number;
}

export interface CadTorus3DEntity extends CadEntityBase {
  kind: 'torus_3d';
  center: Vec3;
  majorRadius: number;
  minorRadius: number;
}

export interface CadExtrude3DEntity extends CadEntityBase {
  kind: 'extrude_3d';
  profile: Vec3[];
  height: number;
  taperDeg?: number;
}

export interface CadRevolve3DEntity extends CadEntityBase {
  kind: 'revolve_3d';
  /** 2D profile points `(radius, z)` revolved around Z axis at `center` */
  center: Vec3;
  profileRz: Array<{ r: number; z: number }>;
  angleDeg: number;
}

export interface CadCsgBoolean3DEntity extends CadEntityBase {
  kind: 'csg_boolean_3d';
  op: 'union' | 'subtract' | 'intersect';
  operandIds: string[];
  hideOperands: boolean;
}

export type CadEntity =
  | CadLineEntity
  | CadPolylineEntity
  | CadCircleEntity
  | CadArcEntity
  | CadRectEntity
  | CadSplineEntity
  | CadTextEntity
  | CadDimLinearEntity
  | CadDimRadialEntity
  | CadBlockRefEntity
  | CadBox3DEntity
  | CadCylinder3DEntity
  | CadSphere3DEntity
  | CadCone3DEntity
  | CadTorus3DEntity
  | CadExtrude3DEntity
  | CadRevolve3DEntity
  | CadCsgBoolean3DEntity;

export interface CadBlockDef {
  name: string;
  basePoint: Vec3;
  entities: CadEntity[];
}

export interface CadOsnapSettings {
  endpoint: boolean;
  midpoint: boolean;
  center: boolean;
  quadrant: boolean;
  grid: boolean;
  ortho: boolean;
  gridSpacing: number;
}

export interface CadCamera3D {
  projection: CadProjectionMode;
  renderStyle: CadRenderStyle;
  yawDeg: number;
  pitchDeg: number;
  zoom: number;
  panX: number;
  panY: number;
}

export type CadToolId =
  | 'select'
  | 'line'
  | 'polyline'
  | 'circle'
  | 'arc'
  | 'rect'
  | 'dim_linear'
  | 'box_3d'
  | 'cylinder_3d'
  | 'extrude'
  | 'trim'
  | 'fillet'
  | 'offset'
  | 'explode'
  | 'erase'
  | 'orbit';

export type CadTemplateId =
  | 'mechanical_bracket_3d'
  | 'architectural_floorplan_2d'
  | 'gear_assembly_3d'
  | 'blank_drawing';

export interface CadDocumentSnapshot {
  label: string;
  timestamp: number;
  layers: CadLayer[];
  blocks: CadBlockDef[];
  entities: CadEntity[];
  selectedIds?: string[];
}

export interface CadDocument {
  id: string;
  title: string;
  units: CadUnits;
  dxfVersion: 'AC1009' | 'AC1015' | 'AC1018' | 'AC1021' | 'AC1027' | 'AC1032';
  layers: CadLayer[];
  blocks: CadBlockDef[];
  entities: CadEntity[];
  activeLayerId: string;
  selectedIds: string[];
  activeTool: CadToolId;
  osnap: CadOsnapSettings;
  camera: CadCamera3D;
  commandLog: string[];
  historyPast: CadDocumentSnapshot[];
  historyFuture: CadDocumentSnapshot[];
}

export interface CadMesh3D {
  vertices: Vec3[];
  faces: Array<[number, number, number]>;
  edges: Array<[Vec3, Vec3]>;
  volumeMm3: number;
  surfaceAreaMm2: number;
}

export type CadTheoremId =
  | 'cad_dag_acyclic'
  | 'coordinates_finite_3d'
  | 'manifold_solids_positive_volume'
  | 'layer_table_closed'
  | 'block_references_resolved'
  | 'dimensions_tolerances_consistent'
  | 'dxf_dwg_roundtrip_safe'
  | 'sketch_segments_nondegenerate'
  | 'ontology_consistent'
  | 'shacl_semantic_constraints_pass';

export interface CadTheoremResult {
  id: CadTheoremId;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
  affectedIds: string[];
}

export interface CadVerificationReport {
  ok: boolean;
  provedCount: number;
  totalTheorems: number;
  warningCount: number;
  errorCount: number;
  theorems: CadTheoremResult[];
  ontology: OntologyAnalysisReport;
  totalVolumeMm3: number;
  totalSurfaceAreaMm2: number;
  lean4Spec: string;
  summary: string;
}

export interface DwgHeaderInfo {
  valid: boolean;
  versionCode: string;
  versionLabel: string;
  byteLength: number;
  crc32Hex: string;
  crcValid: boolean;
  sections: string[];
  entityCount: number;
  layerCount: number;
  blockCount: number;
}
