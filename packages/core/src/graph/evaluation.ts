import { ExprEngine } from '../expr/index.js';
import type {
  ActionNode,
  ComputedNode,
  PredicateNode,
  RuntimePrimitive,
  RuntimeRecord,
  RuntimeStateMap,
  SpecGraph
} from '../types.js';
import { cloneGraph, coerceInitValue } from '../utils.js';
import { getCollectionSchemas, getIncomingEdge, getNodeById, getNodesByKind } from './queries.js';

export type DerivedNode = ComputedNode | PredicateNode;

export function computeInitialStateMap(graph: Pick<SpecGraph, 'nodes'>): RuntimeStateMap {
  const map: RuntimeStateMap = {};
  getNodesByKind(graph.nodes, 'state').forEach((n) => {
    map[n.name] = coerceInitValue(n.initValue, n.leanType) as RuntimePrimitive;
  });
  getNodesByKind(graph.nodes, 'collection').forEach((c) => {
    map[c.name] = cloneGraph(c.initialRows ?? []).map((row) => {
      const normalized: RuntimeRecord = {};
      c.schema.forEach((f) => {
        normalized[f.name] = coerceInitValue(row[f.name], f.type) as RuntimePrimitive;
      });
      return normalized;
    });
  });
  return map;
}

export interface DerivedOrderResult {
  ordered: DerivedNode[];
  cycleNames: string[];
}

export function getDerivedEvaluationOrder(graph: Pick<SpecGraph, 'nodes' | 'edges'>): DerivedOrderResult {
  const derivedNodes: DerivedNode[] = [
    ...getNodesByKind(graph.nodes, 'computed'),
    ...getNodesByKind(graph.nodes, 'predicate')
  ];
  const byName = new Map(derivedNodes.map((n) => [n.name, n]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: DerivedNode[] = [];
  const cycleNames: string[] = [];

  function dfs(node: DerivedNode, path: string[]): void {
    if (visited.has(node.id)) return;
    if (visiting.has(node.id)) {
      cycleNames.push([...path, node.name].join(' → '));
      return;
    }
    visiting.add(node.id);
    try {
      const ast = ExprEngine.parse(node.expr);
      const refs = ExprEngine.collectIdents(ast);
      refs.forEach((ref) => {
        const dep = byName.get(ref);
        if (dep) dfs(dep, [...path, node.name]);
      });
    } catch {
      // Syntax errors are surfaced by the verifier
    }

    graph.edges.forEach((e) => {
      if (e.toNode === node.id) {
        const src = getNodeById(graph.nodes, e.fromNode);
        if (src && (src.kind === 'computed' || src.kind === 'predicate')) {
          dfs(src, [...path, node.name]);
        }
      }
    });

    visiting.delete(node.id);
    visited.add(node.id);
    ordered.push(node);
  }

  derivedNodes.forEach((n) => dfs(n, []));
  return { ordered, cycleNames };
}

/** Backwards-compatible helper returning only `computed` nodes in topological order */
export function getComputedEvaluationOrder(graph: Pick<SpecGraph, 'nodes' | 'edges'>): {
  ordered: ComputedNode[];
  cycleNames: string[];
} {
  const { ordered, cycleNames } = getDerivedEvaluationOrder(graph);
  return {
    ordered: ordered.filter((n): n is ComputedNode => n.kind === 'computed'),
    cycleNames
  };
}

export function evaluateFullEnv(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  baseState: RuntimeStateMap
): RuntimeStateMap {
  const env: RuntimeStateMap = { ...baseState };
  const schemas = getCollectionSchemas(graph.nodes);
  const { ordered } = getDerivedEvaluationOrder(graph);

  ordered.forEach((node) => {
    const targetType = node.kind === 'predicate' ? 'Bool' : node.leanType;
    try {
      const ast = ExprEngine.parse(node.expr);
      const val = ExprEngine.evaluate(ast, env, schemas);
      env[node.name] = coerceInitValue(val, targetType) as RuntimePrimitive;
    } catch {
      env[node.name] = coerceInitValue('', targetType) as RuntimePrimitive;
    }
  });

  return env;
}

export function applyActionToState(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  actionNode: ActionNode,
  currentState: RuntimeStateMap
): RuntimeStateMap {
  const env = evaluateFullEnv(graph, currentState);

  // Check optional guard port (Predicate / Bool State / Computed)
  const guardEdge = getIncomingEdge(graph.edges, actionNode.id, 'guard');
  if (guardEdge) {
    const guardNode = getNodeById(graph.nodes, guardEdge.fromNode);
    if (guardNode && (guardNode.kind === 'state' || guardNode.kind === 'computed' || guardNode.kind === 'predicate')) {
      if (!Boolean(env[guardNode.name])) {
        return { ...currentState };
      }
    }
  }

  const next: RuntimeStateMap = { ...currentState };
  const schemas = getCollectionSchemas(graph.nodes);
  const stateByName = new Map(getNodesByKind(graph.nodes, 'state').map((n) => [n.name, n]));
  const collByName = new Map(getNodesByKind(graph.nodes, 'collection').map((c) => [c.name, c]));

  try {
    const assignments = ExprEngine.parseActionAssignments(actionNode.expr);
    assignments.forEach(({ field, ast }) => {
      const st = stateByName.get(field);
      if (st) {
        const rawVal = ExprEngine.evaluate(ast, env, schemas);
        next[field] = coerceInitValue(rawVal, st.leanType) as RuntimePrimitive;
        return;
      }
      const coll = collByName.get(field);
      if (coll) {
        const rawVal = ExprEngine.evaluate(ast, env, schemas);
        next[field] = Array.isArray(rawVal) ? cloneGraph(rawVal as RuntimeRecord[]) : [];
      }
    });
  } catch {
    // Ignore malformed actions at runtime
  }

  return next;
}
