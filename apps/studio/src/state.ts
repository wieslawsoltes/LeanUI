import {
  cloneGraph,
  computeInitialStateMap,
  createDefaultSolution,
  findModuleInSolution,
  type AlignmentKind,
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
  type RuntimeStateMap,
  type SolutionVerificationResult,
  type SpecGraph,
  type WireRoutingMode
} from '@leanui/core';
import type { SolutionVerificationCache } from '@leanui/verifier';
import type { LeanBackendMode, LeanCompilerDiagnostic } from './ui/lean-bridge.js';

export interface WiringSession {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  portType: PortType;
  startX: number;
  startY: number;
}

export interface GraphSnapshot {
  appTitle: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface SubProgramNavFrame {
  subProgramId: string;
  title: string;
  parentGraph: SpecGraph;
  parentPan: { panX: number; panY: number; zoom: number };
}

export interface EditorTab {
  id: string;
  kind: 'module' | 'workflow';
  moduleId?: string;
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

export interface StudioState {
  /* Multi-Project Solution Workspace */
  solution: LeanUISolution;
  activeModuleId: string;
  openTabs: EditorTab[];
  activeTabId: string;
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
  layoutMode: LayoutMode;
  wireRoutingMode: WireRoutingMode;
  wiringTraceEnabled: boolean;
  previewLocale: string;
  clipboard: GraphClipboard | null;
  navStack: SubProgramNavFrame[];
  mobileTab: 'explorer' | 'palette' | 'canvas' | 'preview' | 'proofs';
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
  generatedLean: string;
  generatedLeanStandalone: string;
  generatedHtml: string;
  generatedTsx: string;
  history: {
    past: GraphSnapshot[];
    future: GraphSnapshot[];
  };
  leanProof: LeanProofState;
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
  openLogicEditor: (nodeId: string) => void;
  enterSubProgram: (nodeId: string) => void;
  navigateBreadcrumb: (depthIndex: number) => void;
  openContextMenu: (clientX: number, clientY: number, targetNodeId?: string | null) => void;
  openQuickWirePicker: (clientX: number, clientY: number, worldPos: { x: number; y: number }) => void;
  spliceReroute: (edgeId: string, worldX: number, worldY: number) => void;
  jumpToPortalPeer: (nodeId: string) => void;
  addNodeAt: (kind: NodeKind, worldPos?: { x: number; y: number }) => void;
  openModuleTab: (moduleId: string) => void;
  closeTab: (tabId: string) => void;
  switchTab: (tabId: string) => void;
  openWorkflowTab: () => void;
  loadSolution: (solution: LeanUISolution) => void;
  verifyEntireSolution: () => void;
  runLeanProof: () => void;
  recordHistory: () => void;
  syncRuntimeStateSchema: (resetAll?: boolean) => void;
  renderInspector: () => void;
  renderNodes: () => void;
  renderEdges: () => void;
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
    activeModuleId: defaultSln.activeModuleId,
    openTabs: [],
    activeTabId: '',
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
    layoutMode: 'layered',
    wireRoutingMode: 'bezier',
    wiringTraceEnabled: true,
    previewLocale: 'en',
    clipboard: null,
    navStack: [],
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
    generatedLean: '',
    generatedLeanStandalone: '',
    generatedHtml: '',
    generatedTsx: '',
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
    }
  };
}

export function getPrimarySelectedNodeId(state: StudioState): string | null {
  for (const id of state.selectedNodeIds) {
    return id;
  }
  return null;
}

export function captureSnapshot(state: StudioState): GraphSnapshot {
  return cloneGraph({
    appTitle: state.appTitle,
    nodes: state.nodes,
    edges: state.edges
  });
}

export function pushHistory(state: StudioState): void {
  state.history.past.push(captureSnapshot(state));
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

/** Propagate edits in the active sub-program back up the navigation stack so parent graphs stay in sync. */
export function syncActiveSubProgramBack(state: StudioState): void {
  if (state.navStack.length === 0) return;
  let childGraph: SpecGraph = {
    title: state.appTitle,
    nodes: cloneGraph(state.nodes),
    edges: cloneGraph(state.edges)
  };
  for (let i = state.navStack.length - 1; i >= 0; i--) {
    const frame = state.navStack[i];
    const target = frame.parentGraph.nodes.find((n) => n.id === frame.subProgramId && n.kind === 'subprogram');
    if (target && target.kind === 'subprogram') {
      target.subGraph = childGraph;
      target.name = childGraph.title || target.name;
      frame.title = target.name;
    }
    childGraph = cloneGraph(frame.parentGraph);
  }
}

/** Persist active canvas changes back into the active Solution Module and bump its version for incremental verification. */
export function syncActiveModuleToSolution(state: StudioState): void {
  if (!state.activeModuleId) return;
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

export function syncRuntimeStateSchema(state: StudioState, resetAll = false): void {
  const init = computeInitialStateMap(state);
  if (resetAll) {
    state.runtimeState = cloneGraph(init);
    state.subRuntimeStates.clear();
    state.tableSortState.clear();
    state.tabsActiveIndex.clear();
    state.runtimeStep = 0;
    state.lastAction = 'initState loaded';
    return;
  }
  const next: RuntimeStateMap = {};
  Object.keys(init).forEach((k) => {
    next[k] = Object.prototype.hasOwnProperty.call(state.runtimeState, k)
      ? state.runtimeState[k]
      : cloneGraph(init[k]);
  });
  state.runtimeState = next;
}
