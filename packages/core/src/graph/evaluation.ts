import { ExprEngine } from '../expr/index.js';
import type { ActionNode, ComputedNode, RuntimeStateMap, SpecGraph } from '../types.js';
import { coerceInitValue } from '../utils.js';
import { getNodeById, getNodesByKind } from './queries.js';

export function computeInitialStateMap(graph: Pick<SpecGraph, 'nodes'>): RuntimeStateMap {
  const map: RuntimeStateMap = {};
  getNodesByKind(graph.nodes, 'state').forEach((n) => {
    map[n.name] = coerceInitValue(n.initValue, n.leanType);
  });
  return map;
}

export interface ComputedOrderResult {
  ordered: ComputedNode[];
  cycleNames: string[];
}

export function getComputedEvaluationOrder(graph: Pick<SpecGraph, 'nodes' | 'edges'>): ComputedOrderResult {
  const computedNodes = getNodesByKind(graph.nodes, 'computed');
  const byName = new Map(computedNodes.map((n) => [n.name, n]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: ComputedNode[] = [];
  const cycleNames: string[] = [];

  function dfs(node: ComputedNode, path: string[]): void {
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
        if (src && src.kind === 'computed') {
          dfs(src, [...path, node.name]);
        }
      }
    });

    visiting.delete(node.id);
    visited.add(node.id);
    ordered.push(node);
  }

  computedNodes.forEach((n) => dfs(n, []));
  return { ordered, cycleNames };
}

export function evaluateFullEnv(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  baseState: RuntimeStateMap
): RuntimeStateMap {
  const env: RuntimeStateMap = { ...baseState };
  const { ordered } = getComputedEvaluationOrder(graph);

  ordered.forEach((cmp) => {
    try {
      const ast = ExprEngine.parse(cmp.expr);
      const val = ExprEngine.evaluate(ast, env);
      env[cmp.name] = coerceInitValue(val, cmp.leanType);
    } catch {
      env[cmp.name] = coerceInitValue('', cmp.leanType);
    }
  });

  return env;
}

export function applyActionToState(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  actionNode: ActionNode,
  currentState: RuntimeStateMap
): RuntimeStateMap {
  const next: RuntimeStateMap = { ...currentState };
  const env = evaluateFullEnv(graph, currentState);
  const stateByName = new Map(getNodesByKind(graph.nodes, 'state').map((n) => [n.name, n]));

  try {
    const assignments = ExprEngine.parseActionAssignments(actionNode.expr);
    assignments.forEach(({ field, ast }) => {
      const st = stateByName.get(field);
      if (!st) return;
      const rawVal = ExprEngine.evaluate(ast, env);
      next[field] = coerceInitValue(rawVal, st.leanType);
    });
  } catch {
    // Ignore malformed actions at runtime
  }

  return next;
}
