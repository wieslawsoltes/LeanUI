import {
  cloneGraph,
  computeInitialStateMap,
  type Diagnostic,
  type GraphEdge,
  type GraphNode,
  type PortType,
  type PresetKey,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';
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
  presetKey: PresetKey;
  appTitle: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  panX: number;
  panY: number;
  zoom: number;
  wiring: WiringSession | null;
  diagnostics: Diagnostic[];
  invalidEdgeIds: Set<string>;
  invalidNodeIds: Set<string>;
  runtimeState: RuntimeStateMap;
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
  selectNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;
  recordHistory: () => void;
  syncRuntimeStateSchema: (resetAll?: boolean) => void;
  renderInspector: () => void;
  renderNodes: () => void;
  renderEdges: () => void;
}

const MAX_HISTORY = 50;

export function createStudioState(): StudioState {
  return {
    presetKey: 'counter',
    appTitle: 'BoundedCounter',
    nodes: [],
    edges: [],
    selectedNodeId: null,
    selectedEdgeId: null,
    panX: 18,
    panY: 18,
    zoom: 0.9,
    wiring: null,
    diagnostics: [],
    invalidEdgeIds: new Set(),
    invalidNodeIds: new Set(),
    runtimeState: {},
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
  state.selectedNodeId = state.nodes.some((n) => n.id === state.selectedNodeId) ? state.selectedNodeId : null;
  state.selectedEdgeId = state.edges.some((e) => e.id === state.selectedEdgeId) ? state.selectedEdgeId : null;
}

export function toSpecGraph(state: StudioState): SpecGraph {
  return {
    title: state.appTitle,
    nodes: state.nodes,
    edges: state.edges
  };
}

export function syncRuntimeStateSchema(state: StudioState, resetAll = false): void {
  const init = computeInitialStateMap(state);
  if (resetAll) {
    state.runtimeState = { ...init };
    state.runtimeStep = 0;
    state.lastAction = 'initState loaded';
    return;
  }
  const next: RuntimeStateMap = {};
  Object.keys(init).forEach((k) => {
    next[k] = Object.prototype.hasOwnProperty.call(state.runtimeState, k)
      ? state.runtimeState[k]
      : init[k];
  });
  state.runtimeState = next;
}
