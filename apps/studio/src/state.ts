import {
  computeInitialStateMap,
  type Diagnostic,
  type GraphEdge,
  type GraphNode,
  type PortType,
  type PresetKey,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';

export interface WiringSession {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
  portType: PortType;
  startX: number;
  startY: number;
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
  generatedHtml: string;
}

export interface StudioCallbacks {
  refreshAll: (opts?: { rebuildPreview?: boolean; skipInspector?: boolean }) => void;
  selectNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;
  syncRuntimeStateSchema: (resetAll?: boolean) => void;
  renderInspector: () => void;
  renderNodes: () => void;
  renderEdges: () => void;
}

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
    generatedHtml: ''
  };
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
