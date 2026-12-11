/**
 * LeanUI Pro IDE Workbench — Core Types covering Xcode & Visual Studio capabilities
 * implemented the LeanUI way (SpecGraph-native, Lean 4 formal-verification aware,
 * multi-target CodeGen aware, Rule 8 CoW aware, and Rule 11/12 compliant).
 */
import type { GraphNode, NodeKind, SpecGraph } from '../types.js';

/* ============================================================================
 * 1. BUILD SCHEMES, CONFIGURATIONS & TARGET RUN DESTINATIONS (Xcode + VS)
 * ========================================================================== */

export type BuildConfiguration = 'debug' | 'release' | 'formal_strict' | 'profile';

export type RunDestinationId =
  | 'web_desktop'
  | 'ios_iphone'
  | 'ipados_ipad'
  | 'macos_desktop'
  | 'android_phone'
  | 'winui_desktop'
  | 'rust_ferroui'
  | 'wasm_llvm';

export interface RunDestination {
  id: RunDestinationId;
  label: string;
  platform: 'Web' | 'Apple' | 'Android' | 'Windows' | 'Native' | 'WASM';
  codeTarget: string;
  viewport: { width: number; height: number; deviceScale: number };
  description: string;
}

export interface BuildScheme {
  id: string;
  name: string;
  configuration: BuildConfiguration;
  destinationId: RunDestinationId;
  envVars: Record<string, string>;
  launchArgs: string[];
  enableFormalProofs: boolean;
  enableSanitizers: boolean;
  enableCoverage: boolean;
  treatWarningsAsErrors: boolean;
  optimizationLevel: 'O0' | 'O2' | 'Os' | 'Oz';
}

export interface BuildTimelineSpan {
  id: string;
  stage: 'graph_ir' | 'static_verify' | 'formal_proof' | 'codegen' | 'bundle';
  label: string;
  moduleName: string;
  startMs: number;
  durationMs: number;
  status: 'ok' | 'warning' | 'error';
  detail: string;
}

export interface BuildPipelineReport {
  schemeId: string;
  schemeName: string;
  configuration: BuildConfiguration;
  destinationId: RunDestinationId;
  destinationLabel: string;
  startedAt: number;
  totalDurationMs: number;
  ok: boolean;
  moduleCount: number;
  nodeCount: number;
  edgeCount: number;
  errorCount: number;
  warningCount: number;
  proofObligationsChecked: number;
  spans: BuildTimelineSpan[];
  logs: Array<{ level: 'info' | 'ok' | 'warn' | 'error'; stage: string; message: string }>;
}

/* ============================================================================
 * 2. INSTRUMENTS & DIAGNOSTIC TOOLS PROFILER (Xcode Instruments + VS Perf)
 * ========================================================================== */

export interface ProfilerNodeMetric {
  nodeId: string;
  name: string;
  kind: NodeKind;
  category: string;
  evalCostMs: number;
  renderTriggers: number;
  estimatedBytes: number;
  cowSavedBytes: number;
  heatLevel: 'cool' | 'warm' | 'hot';
  recommendation?: string;
}

export interface HeapAllocationBucket {
  bucket: string;
  count: number;
  bytes: number;
  cowSharedCount: number;
  cowSavedBytes: number;
}

export interface HeapSnapshotDiffEntry {
  bucket: string;
  beforeBytes: number;
  afterBytes: number;
  deltaBytes: number;
  deltaCount: number;
}

export interface ProfilerSnapshot {
  id: string;
  label: string;
  capturedAt: number;
  graphTitle: string;
  nodeCount: number;
  edgeCount: number;
  totalEvalMs: number;
  estimatedFrameMs: number;
  estimatedFps: number;
  totalMemoryBytes: number;
  cowSavedBytes: number;
  proofComplexityScore: number;
  hotNodes: ProfilerNodeMetric[];
  buckets: HeapAllocationBucket[];
  flameSpans: Array<{ label: string; category: string; startMs: number; durationMs: number; pct: number }>;
  recommendations: string[];
}

/* ============================================================================
 * 3. SYMBOL NAVIGATOR, FIND ALL REFERENCES, CALL HIERARCHY & REFACTORING
 * ========================================================================== */

export interface SolutionSymbol {
  id: string;
  name: string;
  kind: NodeKind;
  category: string;
  moduleId: string;
  moduleName: string;
  projectId: string;
  projectName: string;
  detail: string;
  referenceCount: number;
  hasProof: boolean;
}

export interface SymbolReference {
  id: string;
  symbolName: string;
  moduleId: string;
  moduleName: string;
  nodeId: string;
  nodeName: string;
  nodeKind: NodeKind;
  location: 'definition' | 'expression' | 'action_target' | 'invariant' | 'wire_source' | 'wire_target' | 'view_binding';
  snippet: string;
}

export interface CallHierarchyItem {
  nodeId: string;
  name: string;
  kind: NodeKind;
  moduleId: string;
  moduleName: string;
  relation: 'reads' | 'mutates' | 'triggers' | 'proves' | 'renders' | 'calls' | 'wires';
  via: string;
}

export interface CallHierarchyReport {
  target: SolutionSymbol | null;
  incoming: CallHierarchyItem[];
  outgoing: CallHierarchyItem[];
}

export interface WorkspaceSearchMatch {
  id: string;
  moduleId: string;
  moduleName: string;
  projectName: string;
  nodeId: string;
  nodeName: string;
  nodeKind: NodeKind;
  field: 'name' | 'expr' | 'staticText' | 'label' | 'description' | 'leanCode';
  text: string;
  matchStart: number;
  matchLength: number;
}

export interface SafeRenameEdit {
  moduleId: string;
  moduleName: string;
  nodeId: string;
  nodeName: string;
  field: string;
  before: string;
  after: string;
}

export interface SafeRenamePlan {
  oldName: string;
  newName: string;
  valid: boolean;
  error?: string;
  edits: SafeRenameEdit[];
  affectedModuleIds: string[];
}

export interface QuickRefactorAction {
  id: string;
  title: string;
  description: string;
  category: 'refactor' | 'quickfix' | 'proof' | 'design';
  shortcut?: string;
  nodeId?: string;
  kind:
    | 'safe_rename'
    | 'add_safety_invariant'
    | 'extract_subprogram'
    | 'promote_style_token'
    | 'add_a11y_label'
    | 'add_breakpoint';
}

export interface IdeBookmark {
  id: string;
  label: string;
  moduleId: string;
  moduleName: string;
  nodeId: string;
  nodeName: string;
  nodeKind: NodeKind;
  note?: string;
  createdAt: number;
}

export interface IdeTaskItem {
  id: string;
  tag: 'TODO' | 'FIXME' | 'PROVE' | 'HACK' | 'REVIEW';
  message: string;
  moduleId: string;
  moduleName: string;
  nodeId?: string;
  nodeName?: string;
  priority: 'high' | 'medium' | 'low';
}

/* ============================================================================
 * 4. ENHANCED DEBUGGER: IMMEDIATE REPL, TRACEPOINTS & VIEW HIERARCHY
 * ========================================================================== */

export type BreakpointHitCondition = 'always' | 'gte' | 'eq' | 'mod';

export interface EnhancedBreakpointSpec {
  nodeId: string;
  enabled: boolean;
  condition?: string;
  hitCondition: BreakpointHitCondition;
  hitTarget: number;
  hitCount: number;
  logMessage?: string; // Non-blocking Tracepoint / Logpoint (e.g., "count={count}")
}

export interface ImmediateEvalResult {
  id: string;
  command: string;
  ok: boolean;
  output: string;
  mutatedState?: Record<string, unknown>;
  dispatchedAction?: string;
  timestamp: number;
}

export interface ViewHierarchyNode {
  nodeId: string;
  name: string;
  kind: NodeKind;
  tag: string;
  depth: number;
  bounds: { x: number; y: number; width: number; height: number };
  layoutMode: string;
  bindings: string[];
  a11yStatus: 'pass' | 'warn';
  a11yNote: string;
  children: ViewHierarchyNode[];
}

/* ============================================================================
 * 5. ASSET & STRING CATALOGS, PACKAGES, PREVIEW ENV OVERRIDES & CODE METRICS
 * ========================================================================== */

export interface ColorAssetSet {
  id: string;
  name: string;
  lightHex: string;
  darkHex: string;
  highContrastHex: string;
  foregroundHex: string;
  wcagContrastLight: number;
  wcagPassAA: boolean;
  sourceNodeId?: string;
}

export interface StringCatalogEntry {
  key: string;
  translations: Record<string, string>;
  missingLocales: string[];
  completionPct: number;
  sourceNodeId?: string;
}

export type PackageEcosystem = 'lean-lake' | 'npm' | 'nuget' | 'spm' | 'cargo';

export interface PackageCatalogItem {
  id: string;
  name: string;
  version: string;
  ecosystem: PackageEcosystem;
  category: 'Formal Proofs' | 'UI & Design' | 'Data & Cloud' | 'Graphics & GPU' | 'Testing & Security';
  description: string;
  license: string;
  sizeKb: number;
  proofVerified: boolean;
  dependencies: string[];
}

export interface InstalledSolutionPackage {
  id: string;
  name: string;
  version: string;
  ecosystem: PackageEcosystem;
  installedAt: number;
  proofVerified: boolean;
}

export interface PreviewEnvironmentOverrides {
  colorScheme: 'system' | 'light' | 'dark';
  locale: string;
  rtl: boolean;
  dynamicTypeScale: number; // 0.85 | 1 | 1.15 | 1.3 | 1.5
  highContrast: boolean;
  reducedMotion: boolean;
  variantMatrix: 'off' | 'light_dark' | 'ltr_rtl' | 'mobile_desktop';
}

export interface ModuleCodeMetrics {
  moduleId: string;
  moduleName: string;
  projectName: string;
  nodeCount: number;
  edgeCount: number;
  stateCount: number;
  actionCount: number;
  invariantCount: number;
  viewCount: number;
  cyclomaticComplexity: number;
  fanIn: number;
  fanOut: number;
  proofCoveragePct: number;
  atomicRatioPct: number;
  maintainabilityIndex: number; // 0-100 (VS Code Metrics scale)
  rating: 'A' | 'B' | 'C' | 'D';
}

export interface SolutionMetricsReport {
  solutionName: string;
  totalModules: number;
  totalNodes: number;
  totalEdges: number;
  avgMaintainability: number;
  overallProofCoveragePct: number;
  totalCyclomaticComplexity: number;
  modules: ModuleCodeMetrics[];
}

export interface IdeWorkbenchSnapshot {
  activeSchemeId: string;
  activeDestinationId: RunDestinationId;
  customSchemes: BuildScheme[];
  bookmarks: IdeBookmark[];
  installedPackages: InstalledSolutionPackage[];
  previewEnv: PreviewEnvironmentOverrides;
}

export interface SafeRefactorGraphResult {
  graph: SpecGraph;
  summary: string;
  addedNodeIds: string[];
  updatedNodeIds: string[];
}
