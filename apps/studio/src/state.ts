import {
  ExprEngine,
  cloneGraph,
  computeInitialStateMap,
  createDefaultSolution,
  createVcsRepository,
  evaluateFullEnv,
  findModuleInSolution,
  getCollectionSchemas,
  getNodesByKind,
  resolveModuleGraph,
  specGraphToControlTemplate,
  type AgentChangeSet,
  type AgentToolTraceEntry,
  type AlignmentKind,
  type AutoConnectSuggestion,
  type AutoSizeDensity,
  type Diagnostic,
  type GraphClipboard,
  type GraphEdge,
  type GraphNode,
  type LayoutMode,
  type LeanUISolution,
  type ModuleKind,
  type NodeKind,
  type PortType,
  type PresetKey,
  type ResourceBundleNode,
  type RuntimeStateMap,
  type SolutionVerificationResult,
  type SpecGraph,
  type TemplateDefinition,
  type VcsRepositoryState,
  type WireInsertPlan,
  type WireRoutingMode
} from '@leanui/core';
import type { SolutionVerificationCache } from '@leanui/verifier';
import { computeExecutionPathTrace, type ExecutionPathStep } from './ui/execution-tracer.js';
import type { LeanBackendMode, LeanCompilerDiagnostic } from './ui/lean-bridge.js';
import type { CodeTarget, SourceMapIndex } from './ui/source-map.js';

export interface WiringSession {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  portType: PortType;
  startX: number;
  startY: number;
}

export interface GraphSnapshotMeta {
  label: string;
  category?: 'refactor' | 'edit' | 'lui' | 'lean4' | 'layout' | 'ai';
  domain?: 'graph' | 'lui' | 'lean4' | 'cross';
  timestamp?: number;
  summary?: string;
}

export interface GraphSnapshot {
  appTitle: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  meta?: GraphSnapshotMeta;
}

export interface SubProgramNavFrame {
  subProgramId: string;
  title: string;
  scopeKind?:
    | 'subprogram'
    | 'control_template'
    | 'drawing_context'
    | 'draw_group_2d'
    | 'transform_3d'
    | 'domain_entity'
    | 'db_mapping'
    | 'service_contract'
    | 'service_class'
    | 'di_container'
    | 'mock_service'
    | 'di_module'
    | 'rich_document'
    | 'doc_section'
    | 'doc_paragraph'
    | 'doc_table'
    | 'doc_callout'
    | 'doc_list_item'
    | 'doc_fragment'
    | 'report_document'
    | 'report_band'
    | 'form_builder'
    | 'form_section'
    | 'office_document'
    | 'office_sheet'
    | 'office_slide'
    | 'office_section'
    | 'physics_world'
    | 'physics_force'
    | 'physics_body'
    | 'model_3d'
    | 'material_3d'
    | 'audio_dsp'
    | 'video_dsp'
    | 'ribbon'
    | 'ribbon_tab'
    | 'ribbon_group'
    | 'data_schema'
    | 'custom_datasource'
    | 'data_migration'
    | 'db_workbench'
    | 'dcs_pid_controller'
    | 'dcs_process_plant'
    | 'dcs_control_loop'
    | 'dcs_historian'
    | 'dcs_mimic_screen'
    | 'hmi_dcs_console'
    | 'hmi_trend_historian'
    | 'shader_vertex_stage'
    | 'shader_fragment_stage'
    | 'shader_compute_stage'
    | 'shader_pipeline'
    | 'ui_shader_effect'
    | 'ui_shader_surface'
    | 'shader_compute_studio'
    | 'matrix_script'
    | 'numeric_workspace'
    | 'dynsys_subsystem'
    | 'ode_solver'
    | 'dynsys_model'
    | 'matrix_workbench_view'
    | 'dynsys_scope_view'
    | 'design_frame'
    | 'design_text'
    | 'design_component'
    | 'design_instance'
    | 'design_page'
    | 'design_artboard_view'
    | 'design_system_board'
    | 'atomic_block';
  /** Original complex node kind when editing an on-the-fly Copy-on-Write atomic block sub-graph. */
  atomicTargetKind?: NodeKind;
  /** Immutable prototype ID preserved as reference during Copy-on-Write editing. */
  atomicReferenceId?: string;
  resourceBundle?: ResourceBundleNode | null;
  parentGraph: SpecGraph;
  parentPan: { panX: number; panY: number; zoom: number };
}

export interface ControlTemplatePreviewSimState {
  simState: 'normal' | 'hover' | 'active' | 'disabled' | 'checked';
  simDark: boolean | null;
  showSlotSample: boolean;
}

export interface TemplateEditSession {
  id: string;
  isBuiltIn: boolean;
  name: string;
  category: TemplateDefinition['category'];
  description: string;
  returnGraph: SpecGraph;
  returnModuleId: string;
  returnPan: { panX: number; panY: number; zoom: number };
}

export interface EditorTab {
  id: string;
  kind: 'module' | 'workflow' | 'code' | 'canvas';
  moduleId?: string;
  canvasId?: string;
  codeTarget?: CodeTarget;
  title: string;
  projectColor?: string;
}

export interface CanvasPerfStats {
  visibleNodes: number;
  totalNodes: number;
  visibleEdges: number;
  totalEdges: number;
  lodLevel: 0 | 1 | 2;
}

export interface LeanProofState {
  backend: LeanBackendMode;
  wasmAvailable: boolean;
  nativeAvailable: boolean;
  wasmVersion: string | null;
  nativeVersion: string | null;
  available: boolean;
  leanVersion: string | null;
  status: 'idle' | 'running' | 'proved' | 'failed';
  progress: string | null;
  durationMs: number | null;
  diagnostics: LeanCompilerDiagnostic[];
  lastProvedCode: string | null;
}

export interface RuntimeStateDiffItem {
  field: string;
  kind: 'state' | 'collection';
  before: unknown;
  after: unknown;
}

export interface RuntimeInvariantStatus {
  id: string;
  name: string;
  expr: string;
  holds: boolean;
  kind: 'invariant' | 'proof_rule';
}

export interface DebugWatchItem {
  id: string;
  expr: string;
}

export interface DebugState {
  enabled: boolean;
  paused: boolean;
  activePathStep: number;
  breakpoints: Set<string>;
  /** Optional conditional expressions per breakpoint nodeId (e.g. `count > 5`). */
  breakpointConditions: Map<string, string>;
  breakOnViolation: boolean;
  uiInspectMode: boolean;
  highlightedNodeId: string | null;
  highlightedCode: { target: CodeTarget; line: number } | null;
  watches: DebugWatchItem[];
  sourceMap: SourceMapIndex | null;
}

export interface RuntimeTraceEntry {
  id: number;
  step: number;
  timestamp: number;
  action: string;
  sourceNodeId?: string;
  stateBefore: RuntimeStateMap;
  stateAfter: RuntimeStateMap;
  subStatesAfter: Record<string, RuntimeStateMap>;
  diff: RuntimeStateDiffItem[];
  computed: Record<string, unknown>;
  invariants: RuntimeInvariantStatus[];
  allInvariantsHold: boolean;
  executionSteps: ExecutionPathStep[];
  executionEdgeIds: string[];
  stepOrderByNode: Record<string, number>;
  forked?: boolean;
}

export type CenterStageMode = 'graph' | 'design_split' | 'design' | 'lui_split' | 'lui_code' | 'vector' | 'vector_split' | 'raster' | 'raster_split' | 'cad' | 'cad_split' | 'pdf' | 'pdf_split' | 'markdown' | 'markdown_split' | 'excel' | 'excel_split' | 'html' | 'html_split' | 'visio' | 'visio_split' | 'code' | 'spatial_canvas' | 'appflow' | 'explode' | 'orbit3d' | 'multi' | 'scratchpad' | 'testing' | 'prototype' | 'stages';
export type MultiViewDisplayMode = 'split' | 'ui' | 'vm';
export type PrototypeViewportMode = 'desktop' | 'tablet' | 'mobile';
export type DocSplitOrientation = 'none' | 'horizontal' | 'vertical' | 'grid' | 'tree';
export type DocSplitDirection = 'horizontal' | 'vertical';
export type DocSplitModuleViewMode = 'design' | 'preview' | 'graph' | 'code';

export interface DocLayoutLeaf {
  kind: 'leaf';
  id: string; // 'primary' for the main .center-stage-host leaf, or 'pane_1', 'pane_2', ...
  tabs: EditorTab[];
  activeTabId: string | null;
  moduleView: DocSplitModuleViewMode;
  codeDiffMode: 'off' | 'inline' | 'split';
}

export interface DocLayoutBranch {
  kind: 'branch';
  id: string;
  direction: DocSplitDirection;
  children: DocLayoutNode[];
  weights: number[];
}

export type DocLayoutNode = DocLayoutLeaf | DocLayoutBranch;

export interface DocSplitState {
  orientation: DocSplitOrientation;
  ratio: number;
  root: DocLayoutNode;
  activePaneId: string;
  nextPaneSeq: number;
  secondaryTabs: EditorTab[];
  secondaryActiveTabId: string | null;
  secondaryModuleView: DocSplitModuleViewMode;
  secondaryCodeDiffMode: 'off' | 'inline' | 'split';
  activeGroup: 'primary' | 'secondary';
}

export interface StudioState {
  /* Multi-Project Solution Workspace */
  solution: LeanUISolution;
  solutionClosed: boolean;
  activeModuleId: string;
  openTabs: EditorTab[];
  activeTabId: string;
  docSplit: DocSplitState;
  centerStageMode: CenterStageMode;
  multiViewModuleIds: string[];
  multiViewColumns: 2 | 3 | 4;
  multiViewDisplay: MultiViewDisplayMode;
  activeScratchpadBoardId: string;
  activeSpatialCanvasId: string;
  scratchpadCardStates: Map<string, RuntimeStateMap>;
  moduleRuntimeStates: Map<string, RuntimeStateMap>;
  prototypeModuleId: string;
  prototypeHistory: string[];
  prototypeHistoryIndex: number;
  prototypeViewport: PrototypeViewportMode;
  prototypeShowFlowRail: boolean;
  prototypeAutoFollow: boolean;
  workflowViewStyle: 'graph' | 'stages';
  solutionVerification: SolutionVerificationResult | null;
  solutionCache: SolutionVerificationCache;
  explorerExpandedIds: Set<string>;
  explorerQuery: string;
  explorerKindFilter: ModuleKind | 'all';
  workflowFilterProjectId: string;

  /* Active Graph Editor State */
  presetKey: PresetKey;
  appTitle: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeIds: Set<string>;
  selectedEdgeId: string | null;
  interactionMode: 'pan' | 'select';
  snapToGrid: boolean;
  showMinimap: boolean;
  minimapMinimized: boolean;
  layoutMode: LayoutMode;
  autoSizeOnLayout: boolean;
  wireRoutingMode: WireRoutingMode;
  wiringTraceEnabled: boolean;
  previewLocale: string;
  clipboard: GraphClipboard | null;
  navStack: SubProgramNavFrame[];
  editingTemplate: TemplateEditSession | null;
  controlTemplatePreview: ControlTemplatePreviewSimState;
  mobileTab:
    | 'explorer'
    | 'palette'
    | 'inspector'
    | 'canvas'
    | 'preview'
    | 'code'
    | 'proofs'
    | 'mcp'
    | 'scm'
    | 'navigate'
    | 'profiler'
    | 'monitor'
    | 'console'
    | 'terminal'
    | 'debug'
    | 'lean'
    | 'html'
    | 'tsx'
    | 'uno'
    | 'ferro';
  panX: number;
  panY: number;
  zoom: number;
  perfStats: CanvasPerfStats;
  wiring: WiringSession | null;
  diagnostics: Diagnostic[];
  invalidEdgeIds: Set<string>;
  invalidNodeIds: Set<string>;
  runtimeState: RuntimeStateMap;
  subRuntimeStates: Map<string, RuntimeStateMap>;
  tableSortState: Map<string, { key: string; dir: 'asc' | 'desc' }>;
  tabsActiveIndex: Map<string, number>;
  runtimeStep: number;
  lastAction: string;
  runtimeTrace: RuntimeTraceEntry[];
  runtimeTraceIndex: number;
  runtimeTraceSeq: number;
  runtimeTraceFilter: 'all' | 'changed' | 'violations';
  runtimeReplayTimer: number | null;
  debug: DebugState;
  generatedLean: string;
  generatedLeanStandalone: string;
  generatedHtml: string;
  generatedTsx: string;
  generatedUno: string;
  unoMode: 'reactor' | 'mvvm_xaml';
  unoMvvmArtifact: 'xaml' | 'viewmodel' | 'codebehind' | 'all';
  generatedFerro: string;
  ferroSyntax: 'rsx' | 'builder' | 'mvvm_xaml';
  ferroMvvmArtifact: 'xaml' | 'viewmodel' | 'view' | 'all';
  activeCodeTarget: CodeTarget;
  codeStageCategory: string;
  codeStageTargets: CodeTarget[];
  codeStageLayout: 'columns' | 'rows' | 'grid';
  codeDockTargets: CodeTarget[];
  codeDockSplitDir: 'vertical' | 'horizontal';
  codegenConfig: Record<string, Record<string, string>>;
  lastVisualStageMode: Exclude<CenterStageMode, 'code' | 'stages'>;
  history: {
    past: GraphSnapshot[];
    future: GraphSnapshot[];
  };
  leanProof: LeanProofState;
  /* Built-in Revision Control (VCS) & Bidirectional Agentic IDE State */
  vcs: VcsRepositoryState;
  vcsDiffOverlayActive: boolean;
  previewDiffOverlayActive: boolean;
  previewDiffViewSide: 'after' | 'before';
  designDiffOverlayActive: boolean;
  codeDiffMode: 'off' | 'inline' | 'split';
  codeDiffGutterEnabled: boolean;
  agentChangeSets: AgentChangeSet[];
  agentTrace: AgentToolTraceEntry[];
  agentActiveProposalId: string | null;
}

export interface StudioCallbacks {
  refreshAll: (opts?: { rebuildPreview?: boolean; skipInspector?: boolean }) => void;
  selectNode: (nodeId: string, opts?: { additive?: boolean; toggle?: boolean }) => void;
  setSelection: (nodeIds: Iterable<string>) => void;
  deleteNode: (nodeId: string) => void;
  deleteSelection: () => void;
  deleteEdge: (edgeId: string) => void;
  duplicateSelection: () => void;
  copySelection: () => void;
  cutSelection: () => void;
  pasteClipboard: (atPos?: { x: number; y: number }) => void;
  groupSelection: () => void;
  extractSubProgram: () => void;
  alignSelection: (alignment: AlignmentKind) => void;
  distributeSelection: (axis: 'horizontal' | 'vertical') => void;
  autoSizeAllNodes: (density?: AutoSizeDensity) => void;
  autoSizeSelection: (density?: AutoSizeDensity) => void;
  resetNodeSizes: (selectedOnly?: boolean) => void;
  matchSelectionSizes: (axis: 'width' | 'height' | 'both') => void;
  autoFitGroups: () => void;
  toggleAutoSizeOnLayout: () => void;
  openDiagramExport: () => void;
  openLogicEditor: (nodeId: string) => void;
  openTemplateEditor: (nodeId: string) => void;
  enterTemplateEditMode: (template: TemplateDefinition, isBuiltIn: boolean) => void;
  enterSubProgram: (nodeId: string) => void;
  navigateBreadcrumb: (depthIndex: number) => void;
  openContextMenu: (clientX: number, clientY: number, targetNodeId?: string | null) => void;
  openEdgeContextMenu: (clientX: number, clientY: number, edgeId: string, worldPos: { x: number; y: number }) => void;
  openQuickWirePicker: (clientX: number, clientY: number, worldPos: { x: number; y: number }) => void;
  spliceReroute: (edgeId: string, worldX: number, worldY: number) => void;
  splitEdgeWithPortals: (edgeId: string, worldX: number, worldY: number) => void;
  healBypassNode: (nodeId: string) => void;
  connectPorts: (fromNode: string, fromPort: string, toNode: string, toPort: string) => boolean;
  dropNodeFromPalette: (
    kind: NodeKind,
    worldPos: { x: number; y: number },
    opts?: {
      wirePlan?: WireInsertPlan | null;
      autoConnects?: AutoConnectSuggestion[];
      extraProps?: Partial<GraphNode>;
    }
  ) => void;
  announceCanvasStatus: (message: string) => void;
  jumpToPortalPeer: (nodeId: string) => void;
  addNodeAt: (kind: NodeKind, worldPos?: { x: number; y: number }) => void;
  openModuleTab: (moduleId: string) => void;
  openSpatialCanvasTab?: (canvasId: string) => void;
  openSpatialCanvasWizard?: (opts?: { defaultProjectId?: string; defaultFolder?: string }) => void;
  refreshSolutionExplorer?: () => void;
  renderDocumentTabs?: () => void;
  renderRuntimeMonitor?: () => void;
  openCodeDocumentTab?: (target: CodeTarget, opts?: { focusOnly?: boolean }) => void;
  splitDocumentTab?: (tabId: string, orientation: 'horizontal' | 'vertical') => void;
  openDocumentInSplit?: (tab: EditorTab, orientation?: 'horizontal' | 'vertical') => void;
  closeDocSplit?: (mergeToPrimary?: boolean) => void;
  selectCodeTarget?: (target: CodeTarget) => void;
  downloadCodeTargetZip?: (target: CodeTarget) => void;
  downloadCodeTargetFile?: (target: CodeTarget) => void;
  openExportWizard?: (initialTarget?: CodeTarget) => void;
  closeTab: (tabId: string) => void;
  closeAllTabs: () => void;
  closeSolution: () => void;
  createBlankSolutionNow: () => void;
  openSampleSelector: () => void;
  switchTab: (tabId: string) => void;
  openWorkflowTab: () => void;
  setCenterStageMode: (mode: CenterStageMode, opts?: { moduleId?: string; pinModules?: string[] }) => void;
  pinModuleToMultiView: (moduleId: string, switchToMulti?: boolean) => void;
  unpinModuleFromMultiView: (moduleId: string) => void;
  navigatePrototypeTo: (moduleId: string, opts?: { pushHistory?: boolean }) => void;
  loadSolution: (solution: LeanUISolution) => void;
  verifyEntireSolution: () => void;
  runLeanProof: () => void;
  recordHistory: () => void;
  syncRuntimeStateSchema: (resetAll?: boolean) => void;
  renderInspector: () => void;
  renderNodes: () => void;
  renderEdges: () => void;
  /* Omnidirectional Debugger & Cross-Navigation Callbacks */
  focusNodeEverywhere: (
    nodeId: string,
    opts?: { pan?: boolean; openCode?: CodeTarget; focusInspector?: boolean; flashPreview?: boolean }
  ) => void;
  jumpToCode: (target: CodeTarget, nodeIdOrTheorem: string, opts?: { line?: number }) => void;
  jumpToProof: (nodeIdOrTheorem: string) => void;
  toggleBreakpoint: (nodeId: string) => void;
  setDebugPathStep: (stepIndex: number, opts?: { pause?: boolean }) => void;
  toggleUiInspectMode: (force?: boolean) => void;
  highlightPreviewNode: (nodeId: string | null) => void;
  renderDebugger: () => void;
  renderSpatialStages?: () => void;
  renderScm?: () => void;
  openVisualDiff?: (opts?: {
    proposalId?: string;
    baseCommitId?: string;
    headCommitId?: string;
    initialTab?: 'graph' | 'nodes' | 'code' | 'proofs';
    focusNodeId?: string;
  }) => void;
  openInlineAgent?: (opts?: {
    initialPrompt?: string;
    autoRun?: boolean;
    focusNodeIds?: string[];
    source?: string;
  }) => void;
  applyProposalChangeSet?: (changeSetId: string, opts?: { selectedHunkIds?: string[]; commitAfter?: boolean }) => void;
  rejectProposalChangeSet?: (changeSetId: string, hunkId?: string) => void;
}

const MAX_HISTORY = 50;

export function createStudioState(): StudioState {
  const defaultSln = createDefaultSolution();
  const expanded = new Set<string>();
  defaultSln.projects.forEach((p) => {
    expanded.add(p.id);
    p.modules.forEach((m) => expanded.add(`${p.id}::folder::${m.folder}`));
  });

  return {
    solution: defaultSln,
    solutionClosed: false,
    activeModuleId: '',
    openTabs: [],
    activeTabId: '',
    docSplit: {
      orientation: 'none',
      ratio: 0.5,
      root: {
        kind: 'leaf',
        id: 'primary',
        tabs: [],
        activeTabId: null,
        moduleView: 'design',
        codeDiffMode: 'off'
      },
      activePaneId: 'primary',
      nextPaneSeq: 1,
      secondaryTabs: [],
      secondaryActiveTabId: null,
      secondaryModuleView: 'design',
      secondaryCodeDiffMode: 'off',
      activeGroup: 'primary'
    },
    centerStageMode: 'graph',
    multiViewModuleIds: ['mod_counter', 'mod_session', 'mod_cart', 'mod_tasks'],
    multiViewColumns: 2,
    multiViewDisplay: 'split',
    activeScratchpadBoardId: defaultSln.scratchpads?.[0]?.id || '',
    activeSpatialCanvasId: defaultSln.canvases?.[0]?.id || '',
    scratchpadCardStates: new Map(),
    moduleRuntimeStates: new Map(),
    prototypeModuleId: defaultSln.activeModuleId || 'mod_counter',
    prototypeHistory: [defaultSln.activeModuleId || 'mod_counter'],
    prototypeHistoryIndex: 0,
    prototypeViewport: 'desktop',
    prototypeShowFlowRail: true,
    prototypeAutoFollow: false,
    workflowViewStyle: 'stages',
    solutionVerification: null,
    solutionCache: new Map(),
    explorerExpandedIds: expanded,
    explorerQuery: '',
    explorerKindFilter: 'all',
    workflowFilterProjectId: 'all',

    presetKey: 'counter',
    appTitle: 'BoundedCounter',
    nodes: [],
    edges: [],
    selectedNodeIds: new Set(),
    selectedEdgeId: null,
    interactionMode: 'pan',
    snapToGrid: false,
    showMinimap: true,
    minimapMinimized:
      typeof localStorage !== 'undefined' && localStorage.getItem('leanui-minimap-minimized') === '1',
    layoutMode: 'layered',
    autoSizeOnLayout:
      typeof localStorage !== 'undefined' && localStorage.getItem('leanui-autosize-on-layout') === '1',
    wireRoutingMode: 'bezier',
    wiringTraceEnabled: true,
    previewLocale: 'en',
    clipboard: null,
    navStack: [],
    editingTemplate: null,
    controlTemplatePreview: {
      simState: 'normal',
      simDark: null,
      showSlotSample: true
    },
    mobileTab: 'canvas',
    panX: 18,
    panY: 18,
    zoom: 0.9,
    perfStats: { visibleNodes: 0, totalNodes: 0, visibleEdges: 0, totalEdges: 0, lodLevel: 2 },
    wiring: null,
    diagnostics: [],
    invalidEdgeIds: new Set(),
    invalidNodeIds: new Set(),
    runtimeState: {},
    subRuntimeStates: new Map(),
    tableSortState: new Map(),
    tabsActiveIndex: new Map(),
    runtimeStep: 0,
    lastAction: 'initState loaded',
    runtimeTrace: [],
    runtimeTraceIndex: 0,
    runtimeTraceSeq: 0,
    runtimeTraceFilter: 'all',
    runtimeReplayTimer: null,
    debug: {
      enabled: true,
      paused: false,
      activePathStep: -1,
      breakpoints: new Set<string>(),
      breakpointConditions: new Map<string, string>(),
      breakOnViolation: true,
      uiInspectMode: false,
      highlightedNodeId: null,
      highlightedCode: null,
      watches: [],
      sourceMap: null
    },
    generatedLean: '',
    generatedLeanStandalone: '',
    generatedHtml: '',
    generatedTsx: '',
    generatedUno: '',
    unoMode: 'reactor',
    unoMvvmArtifact: 'xaml',
    generatedFerro: '',
    ferroSyntax: 'rsx',
    ferroMvvmArtifact: 'xaml',
    activeCodeTarget: 'lean',
    codeStageCategory: 'all',
    codeStageTargets: ['lean'],
    codeStageLayout: 'columns',
    codeDockTargets: ['lean'],
    codeDockSplitDir: 'vertical',
    codegenConfig: {},
    lastVisualStageMode: 'graph',
    history: {
      past: [],
      future: []
    },
    leanProof: {
      backend: 'wasm',
      wasmAvailable: false,
      nativeAvailable: false,
      wasmVersion: null,
      nativeVersion: null,
      available: false,
      leanVersion: null,
      status: 'idle',
      progress: null,
      durationMs: null,
      diagnostics: [],
      lastProvedCode: null
    },
    vcs: createVcsRepository({ title: 'BoundedCounter', nodes: [], edges: [] }, { branch: 'main' }),
    vcsDiffOverlayActive: false,
    previewDiffOverlayActive: false,
    previewDiffViewSide: 'after',
    designDiffOverlayActive: false,
    codeDiffMode: 'off',
    codeDiffGutterEnabled: true,
    agentChangeSets: [],
    agentTrace: [],
    agentActiveProposalId: null
  };
}

export function getPrimarySelectedNodeId(state: StudioState): string | null {
  for (const id of state.selectedNodeIds) {
    return id;
  }
  return null;
}

export function captureSnapshot(state: StudioState, meta?: GraphSnapshotMeta): GraphSnapshot {
  const snap: GraphSnapshot = cloneGraph({
    appTitle: state.appTitle,
    nodes: state.nodes,
    edges: state.edges
  });
  if (meta) {
    snap.meta = { ...meta, timestamp: meta.timestamp ?? Date.now() };
  }
  return snap;
}

export function pushHistory(
  state: StudioState,
  label?: string,
  category: GraphSnapshotMeta['category'] = 'edit',
  domain: GraphSnapshotMeta['domain'] = 'graph'
): void {
  const meta: GraphSnapshotMeta = {
    label: label || `Graph Edit (${state.nodes.length}n · ${state.edges.length}w)`,
    category,
    domain,
    timestamp: Date.now()
  };
  state.history.past.push(captureSnapshot(state, meta));
  if (state.history.past.length > MAX_HISTORY) {
    state.history.past.shift();
  }
  state.history.future = [];
}

export function clearHistory(state: StudioState): void {
  state.history.past = [];
  state.history.future = [];
}

export function applySnapshot(state: StudioState, snap: GraphSnapshot): void {
  const cloned = cloneGraph(snap);
  state.appTitle = cloned.appTitle;
  state.nodes = cloned.nodes;
  state.edges = cloned.edges;
  const existing = new Set(state.nodes.map((n) => n.id));
  state.selectedNodeIds = new Set([...state.selectedNodeIds].filter((id) => existing.has(id)));
  state.selectedEdgeId = state.edges.some((e) => e.id === state.selectedEdgeId) ? state.selectedEdgeId : null;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
}

export function toSpecGraph(state: StudioState): SpecGraph {
  return {
    title: state.appTitle,
    nodes: state.nodes,
    edges: state.edges
  };
}

export function toRuntimeGraph(state: StudioState): SpecGraph {
  const graph = toSpecGraph(state);
  return state.activeModuleId && state.navStack.length === 0 && !state.editingTemplate
    ? resolveModuleGraph(state.solution, state.activeModuleId, graph)
    : graph;
}

export function getActiveControlTemplateFrame(state: StudioState): SubProgramNavFrame | null {
  const top = state.navStack[state.navStack.length - 1];
  return top && top.scopeKind === 'control_template' ? top : null;
}

export function isInControlTemplateScope(state: StudioState): boolean {
  return Boolean(getActiveControlTemplateFrame(state)) || state.nodes.some((n) => n.category === 'template');
}

export function getActiveContextResourceBundle(state: StudioState): ResourceBundleNode | null {
  const frame = getActiveControlTemplateFrame(state);
  if (frame?.resourceBundle) return frame.resourceBundle;
  return getNodesByKind(state.nodes, 'resource')[0] || null;
}

/** Propagate edits in the active sub-program or ControlTemplate scope back up the navigation stack so parent graphs stay in sync. */
export function syncActiveSubProgramBack(state: StudioState): void {
  if (state.navStack.length === 0) return;
  let childGraph: SpecGraph = {
    title: state.appTitle,
    nodes: cloneGraph(state.nodes),
    edges: cloneGraph(state.edges)
  };
  for (let i = state.navStack.length - 1; i >= 0; i--) {
    const frame = state.navStack[i];
    if (frame.scopeKind === 'control_template') {
      const target = frame.parentGraph.nodes.find((n) => n.id === frame.subProgramId && n.kind === 'control_template');
      if (target && target.kind === 'control_template') {
        const compiled = specGraphToControlTemplate(childGraph, target);
        target.templateName = compiled.templateName || target.name;
        target.targetKind = compiled.targetKind;
        target.rootContainer = compiled.rootContainer;
        target.rootGapPx = compiled.rootGapPx;
        target.rootColumns = compiled.rootColumns;
        target.rootMaxHeightPx = compiled.rootMaxHeightPx;
        target.rootAlign = compiled.rootAlign;
        target.rootBg = compiled.rootBg;
        target.rootFg = compiled.rootFg;
        target.rootBorder = compiled.rootBorder;
        target.rootRadius = compiled.rootRadius;
        target.rootPadding = compiled.rootPadding;
        target.description = compiled.description;
        target.props = compiled.props;
        target.parts = compiled.parts;
        target.events = compiled.events;
        target.stateTriggers = compiled.stateTriggers;
        target.templateSpecGraph = cloneGraph(childGraph);
        // Mirror template's custom events onto any TemplatedControl instances wired to it
        frame.parentGraph.nodes.forEach((pn) => {
          if (pn.kind === 'templated_control') {
            const wired = frame.parentGraph.edges.some(
              (e) => e.fromNode === target.id && e.toNode === pn.id && e.toPort === 'template'
            );
            if (wired || pn.templateName === target.templateName) {
              pn.templateEvents = [...compiled.events];
            }
          }
        });
        frame.title = target.templateName;
      }
    } else if (
      frame.scopeKind === 'drawing_context' ||
      frame.scopeKind === 'draw_group_2d' ||
      frame.scopeKind === 'transform_3d' ||
      frame.scopeKind === 'domain_entity' ||
      frame.scopeKind === 'db_mapping' ||
      frame.scopeKind === 'service_contract' ||
      frame.scopeKind === 'service_class' ||
      frame.scopeKind === 'di_container' ||
      frame.scopeKind === 'mock_service' ||
      frame.scopeKind === 'di_module' ||
      frame.scopeKind === 'rich_document' ||
      frame.scopeKind === 'doc_section' ||
      frame.scopeKind === 'doc_paragraph' ||
      frame.scopeKind === 'doc_table' ||
      frame.scopeKind === 'doc_callout' ||
      frame.scopeKind === 'doc_list_item' ||
      frame.scopeKind === 'doc_fragment' ||
      frame.scopeKind === 'report_document' ||
      frame.scopeKind === 'report_band' ||
      frame.scopeKind === 'form_builder' ||
      frame.scopeKind === 'form_section' ||
      frame.scopeKind === 'office_document' ||
      frame.scopeKind === 'office_sheet' ||
      frame.scopeKind === 'office_slide' ||
      frame.scopeKind === 'office_section' ||
      frame.scopeKind === 'physics_world' ||
      frame.scopeKind === 'physics_force' ||
      frame.scopeKind === 'physics_body' ||
      frame.scopeKind === 'model_3d' ||
      frame.scopeKind === 'material_3d' ||
      frame.scopeKind === 'audio_dsp' ||
      frame.scopeKind === 'video_dsp' ||
      frame.scopeKind === 'ribbon' ||
      frame.scopeKind === 'ribbon_tab' ||
      frame.scopeKind === 'ribbon_group' ||
      frame.scopeKind === 'data_schema' ||
      frame.scopeKind === 'custom_datasource' ||
      frame.scopeKind === 'data_migration' ||
      frame.scopeKind === 'db_workbench' ||
      frame.scopeKind === 'dcs_pid_controller' ||
      frame.scopeKind === 'dcs_process_plant' ||
      frame.scopeKind === 'dcs_control_loop' ||
      frame.scopeKind === 'dcs_historian' ||
      frame.scopeKind === 'dcs_mimic_screen' ||
      frame.scopeKind === 'hmi_dcs_console' ||
      frame.scopeKind === 'hmi_trend_historian' ||
      frame.scopeKind === 'shader_vertex_stage' ||
      frame.scopeKind === 'shader_fragment_stage' ||
      frame.scopeKind === 'shader_compute_stage' ||
      frame.scopeKind === 'shader_pipeline' ||
      frame.scopeKind === 'ui_shader_effect' ||
      frame.scopeKind === 'ui_shader_surface' ||
      frame.scopeKind === 'shader_compute_studio' ||
      frame.scopeKind === 'matrix_script' ||
      frame.scopeKind === 'numeric_workspace' ||
      frame.scopeKind === 'dynsys_subsystem' ||
      frame.scopeKind === 'ode_solver' ||
      frame.scopeKind === 'dynsys_model' ||
      frame.scopeKind === 'matrix_workbench_view' ||
      frame.scopeKind === 'dynsys_scope_view' ||
      frame.scopeKind === 'design_frame' ||
      frame.scopeKind === 'design_text' ||
      frame.scopeKind === 'design_component' ||
      frame.scopeKind === 'design_instance' ||
      frame.scopeKind === 'design_page' ||
      frame.scopeKind === 'design_artboard_view' ||
      frame.scopeKind === 'design_system_board'
    ) {
      const target = frame.parentGraph.nodes.find((n) => n.id === frame.subProgramId && n.kind === frame.scopeKind);
      if (target && 'subGraph' in target) {
        (target as { subGraph?: SpecGraph }).subGraph = childGraph;
        frame.title = target.name;
      }
    } else if (frame.scopeKind === 'atomic_block') {
      const target = frame.parentGraph.nodes.find((n) => n.id === frame.subProgramId);
      if (target) {
        const refId = frame.atomicReferenceId || target.atomicBlockRef?.clonedFromId || target.atomicBlockRef?.prototypeId || `proto:${target.kind}`;
        target.atomicBlockRef = {
          prototypeId: target.atomicBlockRef?.prototypeId || refId,
          prototypeVersion: target.atomicBlockRef?.prototypeVersion || 1,
          clonedFromId: refId,
          isCloned: true,
          overrides: target.atomicBlockRef?.overrides,
          customAtomicGraph: childGraph
        };
        if ('subGraph' in target) {
          (target as { subGraph?: SpecGraph }).subGraph = childGraph;
        }
        frame.title = target.name;
      }
    } else {
      const target = frame.parentGraph.nodes.find((n) => n.id === frame.subProgramId && n.kind === 'subprogram');
      if (target && target.kind === 'subprogram') {
        target.subGraph = childGraph;
        target.name = childGraph.title || target.name;
        frame.title = target.name;
      }
    }
    childGraph = cloneGraph(frame.parentGraph);
  }
}

/** Persist active canvas changes back into the active Solution Module and bump its version for incremental verification. */
export function syncActiveModuleToSolution(state: StudioState): void {
  if (!state.activeModuleId || state.editingTemplate) return;
  const found = findModuleInSolution(state.solution, state.activeModuleId);
  if (!found) return;
  const rootGraph: SpecGraph =
    state.navStack.length > 0
      ? cloneGraph(state.navStack[0].parentGraph)
      : { title: state.appTitle, nodes: cloneGraph(state.nodes), edges: cloneGraph(state.edges) };
  found.module.graph = rootGraph;
  if (state.navStack.length === 0 && state.appTitle) {
    found.module.name = state.appTitle;
    const tab = state.openTabs.find((t) => t.kind === 'module' && t.moduleId === found.module.id);
    if (tab) tab.title = found.module.name;
  }
  found.module.version = (found.module.version ?? 1) + 1;
}

const MAX_RUNTIME_TRACE = 500;

function serializeSubStates(map: Map<string, RuntimeStateMap>): Record<string, RuntimeStateMap> {
  const out: Record<string, RuntimeStateMap> = {};
  map.forEach((v, k) => {
    out[k] = cloneGraph(v);
  });
  return out;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function buildTraceEntry(
  state: StudioState,
  step: number,
  action: string,
  stateBefore: RuntimeStateMap,
  stateAfter: RuntimeStateMap,
  opts?: { sourceNodeId?: string; forked?: boolean }
): RuntimeTraceEntry {
  const graph = toRuntimeGraph(state);
  const env = evaluateFullEnv(graph, stateAfter);
  const collectionSchemas = getCollectionSchemas(graph.nodes);
  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const datasources = getNodesByKind(graph.nodes, 'datasource');
  const computeds = getNodesByKind(graph.nodes, 'computed');
  const dataQueries = getNodesByKind(graph.nodes, 'data_query');
  const predicates = getNodesByKind(graph.nodes, 'predicate');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const proofRules = getNodesByKind(graph.nodes, 'proof_rule');

  const diff: RuntimeStateDiffItem[] = [];
  if (step > 0) {
    states.forEach((s) => {
      if (!valuesEqual(stateBefore[s.name], stateAfter[s.name])) {
        diff.push({ field: s.name, kind: 'state', before: cloneGraph(stateBefore[s.name]), after: cloneGraph(stateAfter[s.name]) });
      }
    });
    collections.forEach((c) => {
      if (!valuesEqual(stateBefore[c.name], stateAfter[c.name])) {
        diff.push({ field: c.name, kind: 'collection', before: cloneGraph(stateBefore[c.name]), after: cloneGraph(stateAfter[c.name]) });
      }
    });
    datasources.forEach((d) => {
      if (!valuesEqual(stateBefore[d.name], stateAfter[d.name])) {
        diff.push({ field: d.name, kind: 'collection', before: cloneGraph(stateBefore[d.name]), after: cloneGraph(stateAfter[d.name]) });
      }
    });
  }

  const computed: Record<string, unknown> = {};
  computeds.forEach((c) => {
    computed[c.name] = cloneGraph(env[c.name]);
  });
  dataQueries.forEach((q) => {
    computed[q.name] = cloneGraph(env[q.name]);
  });
  predicates.forEach((p) => {
    computed[p.name] = Boolean(env[p.name]);
  });

  const invStatuses: RuntimeInvariantStatus[] = [];
  invariants.forEach((inv) => {
    let holds = false;
    try {
      holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, collectionSchemas));
    } catch {
      holds = false;
    }
    invStatuses.push({ id: inv.id, name: inv.name, expr: inv.expr, holds, kind: 'invariant' });
  });
  proofRules.forEach((pr) => {
    if (!pr.expr?.trim()) return;
    let holds = false;
    try {
      holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(pr.expr), env, collectionSchemas));
    } catch {
      holds = false;
    }
    invStatuses.push({ id: pr.id, name: pr.name, expr: pr.expr, holds, kind: 'proof_rule' });
  });

  const execPath = computeExecutionPathTrace({
    nodes: graph.nodes,
    edges: graph.edges,
    step,
    action,
    sourceNodeId: opts?.sourceNodeId,
    stateAfter,
    diff,
    computed,
    invariants: invStatuses
  });

  return {
    id: ++state.runtimeTraceSeq,
    step,
    timestamp: Date.now(),
    action,
    sourceNodeId: opts?.sourceNodeId,
    stateBefore: cloneGraph(stateBefore),
    stateAfter: cloneGraph(stateAfter),
    subStatesAfter: serializeSubStates(state.subRuntimeStates),
    diff,
    computed,
    invariants: invStatuses,
    allInvariantsHold: invStatuses.every((i) => i.holds),
    executionSteps: execPath.steps,
    executionEdgeIds: execPath.edgeIds,
    stepOrderByNode: execPath.stepOrderByNode,
    forked: opts?.forked
  };
}

export function stopRuntimeReplay(state: StudioState): void {
  if (state.runtimeReplayTimer !== null) {
    window.clearInterval(state.runtimeReplayTimer);
    state.runtimeReplayTimer = null;
  }
}

export function initRuntimeTrace(state: StudioState): void {
  stopRuntimeReplay(state);
  const snap = cloneGraph(state.runtimeState);
  const entry = buildTraceEntry(state, 0, 'initState loaded', snap, snap);
  state.runtimeTrace = [entry];
  state.runtimeTraceIndex = 0;
  state.runtimeStep = 0;
  state.lastAction = 'initState loaded';
}

export function recordRuntimeStep(
  state: StudioState,
  action: string,
  stateBefore: RuntimeStateMap,
  opts?: { sourceNodeId?: string }
): { entry: RuntimeTraceEntry; forked: boolean } {
  stopRuntimeReplay(state);
  let forked = false;
  if (state.runtimeTrace.length === 0) {
    initRuntimeTrace(state);
  }
  if (state.runtimeTraceIndex < state.runtimeTrace.length - 1) {
    state.runtimeTrace = state.runtimeTrace.slice(0, state.runtimeTraceIndex + 1);
    forked = true;
  }
  const prevStep = state.runtimeTrace[state.runtimeTrace.length - 1]?.step ?? 0;
  const nextStep = prevStep + 1;
  const entry = buildTraceEntry(state, nextStep, action, stateBefore, state.runtimeState, {
    sourceNodeId: opts?.sourceNodeId,
    forked
  });
  state.runtimeTrace.push(entry);
  if (state.runtimeTrace.length > MAX_RUNTIME_TRACE) {
    state.runtimeTrace.shift();
  }
  state.runtimeTraceIndex = state.runtimeTrace.length - 1;
  state.runtimeStep = entry.step;
  state.lastAction = action;
  return { entry, forked };
}

export function jumpToRuntimeTrace(state: StudioState, targetIndex: number): RuntimeTraceEntry | null {
  if (!state.runtimeTrace.length) return null;
  const clamped = Math.max(0, Math.min(state.runtimeTrace.length - 1, Math.round(targetIndex)));
  const entry = state.runtimeTrace[clamped];
  state.runtimeTraceIndex = clamped;
  state.runtimeState = cloneGraph(entry.stateAfter);
  state.subRuntimeStates = new Map(
    Object.entries(entry.subStatesAfter || {}).map(([k, v]) => [k, cloneGraph(v)])
  );
  state.runtimeStep = entry.step;
  state.lastAction = entry.action;
  return entry;
}

export function syncRuntimeStateSchema(state: StudioState, resetAll = false): void {
  const init = computeInitialStateMap(toRuntimeGraph(state));
  if (resetAll) {
    state.runtimeState = cloneGraph(init);
    state.subRuntimeStates.clear();
    state.tableSortState.clear();
    state.tabsActiveIndex.clear();
    initRuntimeTrace(state);
    return;
  }
  const next: RuntimeStateMap = {};
  Object.keys(init).forEach((k) => {
    next[k] = Object.prototype.hasOwnProperty.call(state.runtimeState, k)
      ? state.runtimeState[k]
      : cloneGraph(init[k]);
  });
  state.runtimeState = next;
  if (state.runtimeTrace.length === 0) {
    initRuntimeTrace(state);
  }
}
