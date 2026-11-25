import {
  getNodeById,
  getNodesByKind,
  type GraphEdge,
  type GraphNode,
  type RuntimeStateMap
} from '@leanui/core';
import type { RuntimeInvariantStatus, RuntimeStateDiffItem } from '../state.js';

export type ExecutionStepRole = 'trigger' | 'action' | 'state' | 'computed' | 'invariant' | 'view';

export interface ExecutionPathStep {
  order: number;
  nodeId: string;
  name: string;
  kind: GraphNode['kind'];
  role: ExecutionStepRole;
  detail: string;
  valueText: string;
  status: 'trigger' | 'changed' | 'ok' | 'violated';
}

export interface ExecutionPathTrace {
  steps: ExecutionPathStep[];
  edgeIds: string[];
  stepOrderByNode: Record<string, number>;
}

function fmtShort(val: unknown): string {
  if (Array.isArray(val)) return `[${val.length} rows]`;
  if (typeof val === 'string') return val.length > 18 ? `${JSON.stringify(val.slice(0, 15))}…` : JSON.stringify(val);
  if (val === undefined) return '—';
  return String(val);
}

/**
 * Traces the full ordered causal execution path through the LeanUI graph for a runtime step:
 * Trigger UI Control -> Action Reducer -> Mutated State/Collection -> Computed/Predicate ->
 * Verified Invariants & Proof Rules -> Updated Live View Nodes.
 */
export function computeExecutionPathTrace(args: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  step: number;
  action: string;
  sourceNodeId?: string;
  stateAfter: RuntimeStateMap;
  diff: RuntimeStateDiffItem[];
  computed: Record<string, unknown>;
  invariants: RuntimeInvariantStatus[];
}): ExecutionPathTrace {
  const { nodes, edges, step, sourceNodeId, stateAfter, diff, computed, invariants } = args;
  const steps: ExecutionPathStep[] = [];
  const addedNodes = new Set<string>();
  const edgeIds = new Set<string>();
  const stepOrderByNode: Record<string, number> = {};

  const pushStep = (
    node: GraphNode,
    role: ExecutionStepRole,
    detail: string,
    valueText: string,
    status: ExecutionPathStep['status']
  ): void => {
    if (addedNodes.has(node.id)) return;
    addedNodes.add(node.id);
    const order = steps.length + 1;
    stepOrderByNode[node.id] = order;
    steps.push({ order, nodeId: node.id, name: node.name, kind: node.kind, role, detail, valueText, status });
  };

  // Helper to collect edges between two sets of nodes
  const markEdgesBetween = (fromSet: Set<string>, toSet: Set<string>): void => {
    edges.forEach((e) => {
      if (fromSet.has(e.fromNode) && toSet.has(e.toNode)) {
        edgeIds.add(e.id);
      }
    });
  };

  const diffByField = new Map(diff.map((d) => [d.field, d]));
  const states = [
    ...getNodesByKind(nodes, 'state'),
    ...getNodesByKind(nodes, 'collection'),
    ...getNodesByKind(nodes, 'datasource')
  ];
  const stateByName = new Map(states.map((s) => [s.name, s]));

  // 1. Trigger UI Node & Action Node
  const triggerIds = new Set<string>();
  const actionIds = new Set<string>();
  if (step > 0 && sourceNodeId) {
    const srcNode = getNodeById(nodes, sourceNodeId);
    if (srcNode) {
      if (srcNode.kind === 'action') {
        // Find triggering UI button(s) wired into this action
        edges.forEach((e) => {
          if (e.toNode === srcNode.id && e.fromPort === 'onClick') {
            const btn = getNodeById(nodes, e.fromNode);
            if (btn) {
              pushStep(btn, 'trigger', 'UI onClick trigger', btn.name, 'trigger');
              triggerIds.add(btn.id);
              edgeIds.add(e.id);
            }
          }
        });
        pushStep(srcNode, 'action', 'Action reducer', srcNode.expr || srcNode.name, 'changed');
        actionIds.add(srcNode.id);
      } else {
        pushStep(srcNode, 'trigger', `UI ${srcNode.kind} event`, srcNode.name, 'trigger');
        triggerIds.add(srcNode.id);
      }
    }
  }

  // 2. Modified State / Collection Nodes (or all initial states on step #0)
  const touchedStateIds = new Set<string>();
  if (step === 0) {
    states.forEach((s) => {
      pushStep(s, 'state', 'initState', fmtShort(stateAfter[s.name]), 'ok');
      touchedStateIds.add(s.id);
    });
  } else {
    diff.forEach((d) => {
      const sNode = stateByName.get(d.field);
      if (sNode) {
        pushStep(sNode, 'state', `${fmtShort(d.before)} → ${fmtShort(d.after)}`, fmtShort(d.after), 'changed');
        touchedStateIds.add(sNode.id);
      }
    });
    // Also connect action/trigger edges to touched states
    edges.forEach((e) => {
      if (
        (actionIds.has(e.fromNode) && touchedStateIds.has(e.toNode)) ||
        (actionIds.has(e.toNode) && touchedStateIds.has(e.fromNode)) ||
        (triggerIds.has(e.toNode) && touchedStateIds.has(e.fromNode)) ||
        (triggerIds.has(e.fromNode) && touchedStateIds.has(e.toNode))
      ) {
        edgeIds.add(e.id);
      }
    });
  }

  // 3. Re-evaluated Computed, DataQuery & Predicate Nodes (wired from touched states or referencing modified state names)
  const touchedComputedIds = new Set<string>();
  const derivedNodes = [
    ...getNodesByKind(nodes, 'computed'),
    ...getNodesByKind(nodes, 'predicate'),
    ...getNodesByKind(nodes, 'data_query')
  ];
  derivedNodes.forEach((dn) => {
    const incomingFromState = edges.some((e) => e.toNode === dn.id && touchedStateIds.has(e.fromNode));
    const exprText = dn.kind === 'data_query' ? dn.whereExpr || '' : dn.expr || '';
    const refsField =
      step === 0 ||
      incomingFromState ||
      [...diffByField.keys()].some((f) => new RegExp(`\\b${f}\\b`).test(exprText));
    if (refsField) {
      pushStep(dn, 'computed', exprText || dn.kind, fmtShort(computed[dn.name]), 'ok');
      touchedComputedIds.add(dn.id);
    }
  });
  markEdgesBetween(touchedStateIds, touchedComputedIds);
  markEdgesBetween(touchedComputedIds, touchedComputedIds);

  // 4. Verified Invariants & Proof Rules
  const invIds = new Set<string>();
  invariants.forEach((inv) => {
    const node = getNodeById(nodes, inv.id);
    if (node) {
      pushStep(
        node,
        'invariant',
        inv.holds ? 'Holds' : 'VIOLATED',
        inv.holds ? '✓ Holds' : '✗ Violated',
        inv.holds ? 'ok' : 'violated'
      );
      invIds.add(node.id);
    }
  });
  const dataSources = new Set<string>([...touchedStateIds, ...touchedComputedIds]);
  markEdgesBetween(dataSources, invIds);

  // 5. Bound View Nodes updated by touched State / Computed / Predicate nodes
  const updatedViewIds = new Set<string>();
  edges.forEach((e) => {
    if (dataSources.has(e.fromNode)) {
      const target = getNodeById(nodes, e.toNode);
      if (target && target.category === 'view') {
        const src = getNodeById(nodes, e.fromNode);
        const val = src
          ? src.kind === 'computed' || src.kind === 'predicate'
            ? computed[src.name]
            : stateAfter[src.name]
          : undefined;
        pushStep(target, 'view', `← ${src?.name || e.fromPort}.${e.toPort}`, fmtShort(val), 'ok');
        updatedViewIds.add(target.id);
        edgeIds.add(e.id);
      }
    }
  });

  return {
    steps,
    edgeIds: [...edgeIds],
    stepOrderByNode
  };
}
