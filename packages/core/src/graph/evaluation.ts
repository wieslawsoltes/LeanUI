import { coerceRowsToSchema, executeDataQuery } from '../data/index.js';
import { compileEffectiveDomainGraph, evaluateDomainRuntimeIntoEnv } from '../domain/index.js';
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
import { getCollectionSchemas, getIncomingEdge, getLeanDefFunctions, getNodeById, getNodesByKind } from './queries.js';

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
  getNodesByKind(graph.nodes, 'datasource').forEach((ds) => {
    const rows = coerceRowsToSchema(cloneGraph(ds.seedRows ?? []), ds.schema);
    map[ds.name] = rows;
    map[`${ds.name}_count`] = rows.length;
    map[`${ds.name}_loading`] = false;
    map[`${ds.name}_error`] = '';
  });
  getNodesByKind(graph.nodes, 'state_machine').forEach((sm) => {
    map[sm.name] = sm.initialState || sm.states[0] || 'Idle';
    map[`${sm.name}_step`] = 0;
    map[`${sm.name}_done`] = Boolean((sm.terminalStates || []).includes(String(map[sm.name])));
  });
  const effectiveDom = compileEffectiveDomainGraph({ nodes: graph.nodes, edges: [] });
  effectiveDom.mappings.forEach((dbm) => {
    const rows = cloneGraph(dbm.seedRows ?? []);
    map[dbm.name] = rows;
    map[`${dbm.name}_count`] = rows.length;
  });
  effectiveDom.mocks.forEach((mk) => {
    map[`${mk.name}_enabled`] = Boolean(mk.enabled);
    map[`${mk.name}_mode`] = mk.mockMode;
    map[`${mk.name}_calls`] = 0;
  });
  effectiveDom.containers.forEach((ctr) => {
    map[`${ctr.name}_env`] = ctr.environment;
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
  const customFuncs = getLeanDefFunctions(graph.nodes);

  // Sync live metadata fields for every DataSource
  getNodesByKind(graph.nodes, 'datasource').forEach((ds) => {
    const rows = Array.isArray(env[ds.name]) ? (env[ds.name] as RuntimeRecord[]) : [];
    env[`${ds.name}_count`] = rows.length;
    if (env[`${ds.name}_loading`] === undefined) env[`${ds.name}_loading`] = false;
    if (env[`${ds.name}_error`] === undefined) env[`${ds.name}_error`] = '';
  });

  // Sync State Machine metadata fields
  getNodesByKind(graph.nodes, 'state_machine').forEach((sm) => {
    const cur = String(env[sm.name] ?? sm.initialState ?? sm.states[0] ?? 'Idle');
    env[sm.name] = cur;
    if (env[`${sm.name}_step`] === undefined) env[`${sm.name}_step`] = 0;
    env[`${sm.name}_done`] = Boolean((sm.terminalStates || []).includes(cur));
  });

  const { ordered } = getDerivedEvaluationOrder(graph);

  ordered.forEach((node) => {
    const targetType = node.kind === 'predicate' ? 'Bool' : node.leanType;
    try {
      const ast = ExprEngine.parse(node.expr);
      const val = ExprEngine.evaluate(ast, env, schemas, customFuncs);
      env[node.name] = coerceInitValue(val, targetType) as RuntimePrimitive;
    } catch {
      env[node.name] = coerceInitValue('', targetType) as RuntimePrimitive;
    }
  });

  // Evaluate Multi-Rule Validator pipelines
  getNodesByKind(graph.nodes, 'validator').forEach((v) => {
    let errorsCount = 0;
    let firstErr = '';
    for (const rule of v.rules || []) {
      let ok = false;
      try {
        const ast = ExprEngine.parse(rule.expr || 'true');
        ok = Boolean(ExprEngine.evaluate(ast, env, schemas, customFuncs));
      } catch {
        ok = false;
      }
      if (!ok) {
        errorsCount++;
        if (!firstErr) firstErr = rule.message || rule.label || 'Validation failed';
      }
    }
    env[v.name] = errorsCount === 0;
    env[`${v.name}_errors`] = errorsCount;
    env[`${v.name}_firstError`] = firstErr;
  });

  // Evaluate declarative DataQuery nodes (filter / join / sort / limit / aggregate)
  getNodesByKind(graph.nodes, 'data_query').forEach((dq) => {
    const srcEdge = getIncomingEdge(graph.edges, dq.id, 'source');
    const srcNode = srcEdge ? getNodeById(graph.nodes, srcEdge.fromNode) : null;
    const primaryRows =
      srcNode && Array.isArray(env[srcNode.name]) ? (env[srcNode.name] as RuntimeRecord[]) : [];

    const joinEdge = getIncomingEdge(graph.edges, dq.id, 'joinWith');
    const joinNode = joinEdge ? getNodeById(graph.nodes, joinEdge.fromNode) : null;
    const joinRows =
      joinNode && Array.isArray(env[joinNode.name]) ? (env[joinNode.name] as RuntimeRecord[]) : [];

    const filterEdge = getIncomingEdge(graph.edges, dq.id, 'filter');
    const filterNode = filterEdge ? getNodeById(graph.nodes, filterEdge.fromNode) : null;
    const filterVal =
      filterNode && !Array.isArray(env[filterNode.name]) ? (env[filterNode.name] as RuntimePrimitive) : undefined;

    const res = executeDataQuery(dq, primaryRows, joinRows, env, filterVal);
    env[dq.name] = res.rows;
    env[`${dq.name}_count`] = res.count;
    env[`${dq.name}_sum`] = res.sum;
  });

  // Evaluate live Domain Entities, DB Mappings (SQL DDL & Repo rows), DI Containers & Mock Services
  evaluateDomainRuntimeIntoEnv(graph, env);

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
  const customFuncs = getLeanDefFunctions(graph.nodes);
  const stateByName = new Map(getNodesByKind(graph.nodes, 'state').map((n) => [n.name, n]));
  const collByName = new Map(getNodesByKind(graph.nodes, 'collection').map((c) => [c.name, c]));
  const dsByName = new Map(getNodesByKind(graph.nodes, 'datasource').map((d) => [d.name, d]));
  const fsmByName = new Map(getNodesByKind(graph.nodes, 'state_machine').map((f) => [f.name, f]));

  try {
    const assignments = ExprEngine.parseActionAssignments(actionNode.expr);
    assignments.forEach(({ field, ast }) => {
      const st = stateByName.get(field);
      if (st) {
        const rawVal = ExprEngine.evaluate(ast, env, schemas, customFuncs);
        next[field] = coerceInitValue(rawVal, st.leanType) as RuntimePrimitive;
        return;
      }
      const coll = collByName.get(field);
      if (coll) {
        const rawVal = ExprEngine.evaluate(ast, env, schemas, customFuncs);
        next[field] = Array.isArray(rawVal) ? cloneGraph(rawVal as RuntimeRecord[]) : [];
        return;
      }
      const ds = dsByName.get(field);
      if (ds) {
        const rawVal = ExprEngine.evaluate(ast, env, schemas, customFuncs);
        const rows = Array.isArray(rawVal) ? coerceRowsToSchema(cloneGraph(rawVal as RuntimeRecord[]), ds.schema) : [];
        next[field] = rows;
        next[`${field}_count`] = rows.length;
        return;
      }
      const fsm = fsmByName.get(field);
      if (fsm) {
        const rawVal = String(ExprEngine.evaluate(ast, env, schemas, customFuncs) ?? fsm.initialState);
        if (fsm.states.includes(rawVal)) {
          next[field] = rawVal;
          next[`${field}_step`] = Number(next[`${field}_step`] ?? 0) + 1;
          next[`${field}_done`] = Boolean((fsm.terminalStates || []).includes(rawVal));
        }
      }
    });
  } catch {
    // Ignore malformed actions at runtime
  }

  // Record spy call counts on any active MockService wired into this action or DI container (including nested di_module/subprogram mocks)
  const diEdge = getIncomingEdge(graph.edges, actionNode.id, 'di');
  if (diEdge) {
    compileEffectiveDomainGraph(graph).mocks.forEach((mk) => {
      const enabled = next[`${mk.name}_enabled`] !== undefined ? Boolean(next[`${mk.name}_enabled`]) : mk.enabled;
      if (enabled) {
        next[`${mk.name}_calls`] = Number(next[`${mk.name}_calls`] ?? 0) + 1;
      }
    });
  }

  return next;
}

/** Advance a verified StateMachineNode by one matching transition (respecting optional guard expressions). */
export function advanceStateMachine(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  fsmNodeId: string,
  currentState: RuntimeStateMap,
  eventName?: string
): RuntimeStateMap {
  const fsm = getNodesByKind(graph.nodes, 'state_machine').find((f) => f.id === fsmNodeId);
  if (!fsm) return { ...currentState };
  const env = evaluateFullEnv(graph, currentState);
  const schemas = getCollectionSchemas(graph.nodes);
  const customFuncs = getLeanDefFunctions(graph.nodes);
  const cur = String(env[fsm.name] ?? fsm.initialState);
  const matched = fsm.transitions.find((tr) => {
    if (tr.from !== cur) return false;
    if (eventName && tr.event !== eventName) return false;
    if (tr.guardExpr && tr.guardExpr.trim()) {
      try {
        return Boolean(ExprEngine.evaluate(ExprEngine.parse(tr.guardExpr), env, schemas, customFuncs));
      } catch {
        return false;
      }
    }
    return true;
  });
  if (!matched) return { ...currentState };
  const next: RuntimeStateMap = { ...currentState };
  next[fsm.name] = matched.to;
  next[`${fsm.name}_step`] = Number(currentState[`${fsm.name}_step`] ?? 0) + 1;
  next[`${fsm.name}_done`] = Boolean((fsm.terminalStates || []).includes(matched.to));
  return next;
}
