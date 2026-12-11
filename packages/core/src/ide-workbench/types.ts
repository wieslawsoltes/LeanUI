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
  enabledCapabilities?: AppCapabilityId[];
  analyzerRuleOverrides?: Partial<Record<AnalyzerRuleId, AnalyzerSeverity>>;
  archives?: ReleaseArchiveRecord[];
  customSnippets?: IdeCodeSnippet[];
  watchExpressions?: WatchExpressionItem[];
  dataWatchpoints?: DataWatchpointItem[];
  exceptionSettings?: DebugExceptionSettings;
  graphStashes?: GraphStashRecord[];
  localHistory?: LocalHistoryRevision[];
  httpScratchScript?: string;
}

export interface SafeRefactorGraphResult {
  graph: SpecGraph;
  summary: string;
  addedNodeIds: string[];
  updatedNodeIds: string[];
}

/* ============================================================================
 * 6. ROUND 2: STATIC ANALYZER, COVERAGE, ORGANIZER, CAPABILITIES, SNIPPETS,
 *    TEST NAVIGATOR, PEEK DEFINITION & MEMORY/DEPENDENCY OWNERSHIP GRAPH
 * ========================================================================== */

export type AnalyzerRuleId =
  | 'ANA001'
  | 'ANA002'
  | 'ANA003'
  | 'ANA004'
  | 'ANA005'
  | 'ANA006'
  | 'ANA007'
  | 'ANA008';

export type AnalyzerSeverity = 'error' | 'warning' | 'info' | 'off';

export interface AnalyzerRuleDefinition {
  id: AnalyzerRuleId;
  title: string;
  category: 'Dataflow' | 'Formal Proofs' | 'Safety' | 'Accessibility' | 'Architecture' | 'Security';
  defaultSeverity: AnalyzerSeverity;
  description: string;
}

export interface AnalyzerFinding {
  id: string;
  ruleId: AnalyzerRuleId;
  severity: Exclude<AnalyzerSeverity, 'off'>;
  moduleId: string;
  moduleName: string;
  nodeId?: string;
  nodeName?: string;
  message: string;
  suggestion: string;
  canAutoFix: boolean;
}

export interface StaticAnalysisReport {
  totalFindings: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  score: number; // 0-100 static quality score
  findings: AnalyzerFinding[];
  rulesApplied: Array<AnalyzerRuleDefinition & { effectiveSeverity: AnalyzerSeverity }>;
}

export interface NodeCoverageEntry {
  nodeId: string;
  name: string;
  kind: NodeKind;
  covered: boolean;
  hitCount: number;
  reason: string;
}

export interface ExecutionCoverageReport {
  graphTitle: string;
  totalNodes: number;
  coveredNodes: number;
  nodeCoveragePct: number;
  actionCoveragePct: number;
  invariantCoveragePct: number;
  entries: NodeCoverageEntry[];
}

export type AppCapabilityId =
  | 'app_sandbox'
  | 'network_client'
  | 'local_storage_idb'
  | 'camera_media'
  | 'biometric_auth'
  | 'webgpu_compute'
  | 'offline_wasm_lean4'
  | 'push_notifications';

export interface AppCapabilityDefinition {
  id: AppCapabilityId;
  label: string;
  platformEntitlement: string;
  risk: 'low' | 'medium' | 'high';
  description: string;
}

export interface CapabilityAuditReport {
  requiredByGraph: AppCapabilityId[];
  missingCapabilities: AppCapabilityId[];
  excessCapabilities: AppCapabilityId[];
  compliant: boolean;
}

export type PublishProfileId =
  | 'pub_github_pages'
  | 'pub_app_store'
  | 'pub_ms_store_msix'
  | 'pub_google_play'
  | 'pub_cargo_native'
  | 'pub_docker_cloud';

export interface PublishProfile {
  id: PublishProfileId;
  name: string;
  channel: 'Web' | 'Apple' | 'Microsoft' | 'Android' | 'Native' | 'Cloud';
  destinationId: RunDestinationId;
  schemeId: string;
  artifactFormat: string;
  requiresSigning: boolean;
  description: string;
}

export interface ReleaseArchiveRecord {
  id: string;
  version: string;
  buildNumber: number;
  createdAt: number;
  solutionName: string;
  profileId: PublishProfileId;
  profileName: string;
  destinationId: RunDestinationId;
  contentHash: string;
  moduleCount: number;
  nodeCount: number;
  proofObligations: number;
  capabilities: AppCapabilityId[];
  analyzerScore: number;
  releaseNotes: string;
  status: 'verified' | 'warnings';
}

export interface IdeCodeSnippet {
  id: string;
  title: string;
  category: 'ViewModel' | 'Formal Proofs' | 'UI & Design' | 'Data & Logic' | 'GPU & Shaders' | 'Custom';
  shortcut: string;
  description: string;
  luiPreview: string;
  nodesToAdd: Array<{
    kind: NodeKind;
    name: string;
    dx: number;
    dy: number;
    props?: Record<string, unknown>;
  }>;
  edgesToAdd: Array<{
    fromIdx: number;
    fromPort: string;
    toIdx: number;
    toPort: string;
  }>;
}

export interface TestNavigatorItem {
  id: string;
  moduleId: string;
  moduleName: string;
  nodeId: string;
  name: string;
  kind: 'invariant' | 'proof_rule' | 'lean_theorem' | 'validator' | 'test_case';
  formula: string;
  status: 'passed' | 'failed' | 'pending';
  durationMs: number;
  detail: string;
}

export interface TestNavigatorReport {
  total: number;
  passed: number;
  failed: number;
  pending: number;
  durationMs: number;
  items: TestNavigatorItem[];
}

export interface PeekDefinitionInfo {
  nodeId: string;
  name: string;
  kind: NodeKind;
  category: string;
  moduleName: string;
  signature: string;
  luiExcerpt: string;
  incomingWires: string[];
  outgoingWires: string[];
  proofSummary: string;
}

export interface MemoryOwnershipReport {
  totalEdges: number;
  cycleCount: number;
  cycles: string[][];
  orphanNodeIds: string[];
  ownershipChains: Array<{ stateName: string; mutators: string[]; readers: string[]; views: string[]; invariants: string[] }>;
}

/* ============================================================================
 * 7. ROUND 3: QUICK OPEN OMNIBOX, WATCH EXPRESSIONS & DATA WATCHPOINTS,
 *    SOLUTION ARCHITECTURE (.DGML) + CRASH/COUNTEREXAMPLE TRIAGE & GIT CHANGES
 * ========================================================================== */

export type QuickOpenCategory = 'all' | 'symbol' | 'module' | 'snippet' | 'tutorial';

export interface QuickOpenMatch {
  id: string;
  category: Exclude<QuickOpenCategory, 'all'>;
  title: string;
  subtitle: string;
  detail: string;
  badge: string;
  score: number;
  moduleId?: string;
  nodeId?: string;
  snippetId?: string;
  tutorialId?: string;
}

export interface WatchExpressionItem {
  id: string;
  expr: string;
  label?: string;
  lastValue?: string;
  lastType?: string;
  error?: string;
  changed?: boolean;
}

export interface DataWatchpointItem {
  id: string;
  stateName: string;
  condition?: string;
  mode: 'break' | 'log';
  enabled: boolean;
  hitCount: number;
  lastValue?: string;
}

export interface DebugExceptionSettings {
  breakOnInvariantViolation: boolean;
  breakOnExprError: boolean;
  breakOnGuardBlocked: boolean;
  breakOnOutOfBounds: boolean;
}

export type ArchitectureLayer = 'Domain' | 'ViewModel' | 'UI' | 'Infra' | 'Shared';

export interface ModuleDependencyNode {
  moduleId: string;
  moduleName: string;
  projectName: string;
  layer: ArchitectureLayer;
  nodeCount: number;
  afferentCa: number;
  efferentCe: number;
  instability: number;
  dependsOn: string[];
}

export interface ArchitectureLayerViolation {
  id: string;
  fromModule: string;
  toModule: string;
  rule: string;
  severity: 'error' | 'warning';
  detail: string;
}

export interface SolutionArchitectureReport {
  solutionName: string;
  modules: ModuleDependencyNode[];
  edges: Array<{ fromId: string; toId: string; kind: 'import' | 'project_ref' | 'shared_symbol' }>;
  cycles: string[][];
  violations: ArchitectureLayerViolation[];
  avgInstability: number;
  dgmlXml: string;
  mermaidDiagram: string;
}

export interface DiagnosticCrashReport {
  id: string;
  timestamp: number;
  severity: 'fatal' | 'invariant_violation' | 'proof_failure' | 'runtime_error';
  title: string;
  moduleId: string;
  moduleName: string;
  nodeId?: string;
  nodeName?: string;
  formula?: string;
  stateSnapshot: Record<string, unknown>;
  frames: string[];
  suggestion: string;
}

export interface GraphChangeEntry {
  id: string;
  kind: 'added' | 'modified' | 'removed' | 'wire_added' | 'wire_removed';
  targetId: string;
  targetName: string;
  nodeKind?: string;
  detail: string;
  beforeSummary?: string;
  afterSummary?: string;
}

export interface StructuralDiffReport {
  baseTitle: string;
  addedCount: number;
  modifiedCount: number;
  removedCount: number;
  wireDeltaCount: number;
  entries: GraphChangeEntry[];
  suggestedCommitMessage: string;
}

export interface GraphStashRecord {
  id: string;
  name: string;
  createdAt: number;
  moduleId: string;
  moduleName: string;
  nodeCount: number;
  edgeCount: number;
  graph: SpecGraph;
}

/* ============================================================================
 * 8. JETBRAINS WORKBENCH: STRUCTURAL SEARCH & REPLACE (SSR), SAFE DELETE,
 *    INLINE/INTRODUCE REFACTORINGS, LOCAL HISTORY, LIVE TEMPLATES & HTTP CLIENT
 * ========================================================================== */

export type StructuralSearchTemplateId =
  | 'ssr_unguarded_states'
  | 'ssr_unguarded_actions'
  | 'ssr_unlabeled_buttons'
  | 'ssr_unsafe_division'
  | 'ssr_unused_computed';

export interface StructuralSearchTemplate {
  id: StructuralSearchTemplateId;
  title: string;
  pattern: string;
  description: string;
  canBatchReplace: boolean;
  replaceDescription?: string;
}

export interface StructuralSearchQuery {
  templateId?: StructuralSearchTemplateId;
  kind?: string;
  namePattern?: string;
  exprContains?: string;
  requireUnguarded?: boolean;
  maxOutgoing?: number;
}

export interface StructuralSearchMatch {
  moduleId: string;
  moduleName: string;
  nodeId: string;
  nodeName: string;
  nodeKind: NodeKind;
  reason: string;
  snippet: string;
}

export interface SafeDeleteUsage {
  moduleId: string;
  moduleName: string;
  nodeId: string;
  nodeName: string;
  relation: 'incoming_wire' | 'outgoing_wire' | 'expression_ref' | 'binding_ref';
  detail: string;
}

export interface SafeDeleteAuditResult {
  nodeId: string;
  nodeName: string;
  nodeKind: NodeKind;
  safeToDelete: boolean;
  usageCount: number;
  usages: SafeDeleteUsage[];
  summary: string;
}

export interface JetBrainsCodeCleanupReport {
  graph: SpecGraph;
  beforeScore: number;
  afterScore: number;
  fixedCount: number;
  actionsApplied: string[];
}

export interface LocalHistoryRevision {
  id: string;
  timestamp: number;
  label: string;
  trigger: 'manual' | 'refactor' | 'template' | 'cleanup' | 'auto';
  nodeCount: number;
  edgeCount: number;
  deltaSummary: string;
  graph: SpecGraph;
}

export interface LiveTemplateParam {
  key: string;
  label: string;
  defaultValue: string;
}

export interface JetBrainsLiveTemplate {
  id: string;
  abbreviation: string;
  title: string;
  category: 'Formal Proofs' | 'ViewModel' | 'UI & A11y' | 'State Machine';
  description: string;
  params: LiveTemplateParam[];
  luiTemplate: string;
}

export interface HttpScratchRequest {
  id: string;
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface HttpAssertionResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface HttpExecutionResult {
  requestId: string;
  requestName: string;
  method: string;
  url: string;
  status: number;
  statusText: string;
  latencyMs: number;
  mode: 'mock' | 'live';
  headers: Record<string, string>;
  bodyJson: unknown;
  bodyText: string;
  assertions: HttpAssertionResult[];
  inferredSchema: Array<{ name: string; type: 'Nat' | 'Int' | 'Bool' | 'String' }>;
  inferredRows: Array<Record<string, string | number | boolean>>;
}
