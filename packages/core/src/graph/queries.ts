import type { CollectionSchemaInfo, LeanDefFunctionInfo } from '../expr/types.js';
import type {
  GraphEdge,
  GraphNode,
  LeanDefNode,
  LeanType,
  NodeByKindMap,
  NodeKind,
  SpecGraph,
  SubProgramNode,
  TplPartNode,
  ViewNode
} from '../types.js';

export function getNodeById(nodes: readonly GraphNode[], id: string | null | undefined): GraphNode | null {
  if (!id) return null;
  return nodes.find((n) => n.id === id) || null;
}

export function getNodesByKind<K extends NodeKind>(nodes: readonly GraphNode[], kind: K): NodeByKindMap[K][] {
  return nodes.filter((n): n is NodeByKindMap[K] => n.kind === kind);
}

export function getViewChildren(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  containerId: string
): Array<ViewNode | SubProgramNode> {
  // Preserve exact containment edge order (single source of truth shared across Design Canvas, Live Preview & CodeGen)
  const seen = new Set<string>();
  const ordered: Array<ViewNode | SubProgramNode> = [];
  for (const e of graph.edges) {
    if (e.fromNode !== containerId || e.fromPort !== 'children' || e.toPort !== 'parent') continue;
    if (seen.has(e.toNode)) continue;
    const node = getNodeById(graph.nodes, e.toNode);
    if (node && (node.category === 'view' || node.kind === 'subprogram')) {
      seen.add(e.toNode);
      ordered.push(node as ViewNode | SubProgramNode);
    }
  }
  return ordered;
}

/**
 * Return direct child nodes (`ViewNode | TplPartNode`) parented under a `tpl_root` or any nested container `ViewNode`
 * inside a ControlTemplate SpecGraph, ordered top-to-bottom by Y (then X).
 */
export function getTemplateChildren(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  containerId: string
): Array<ViewNode | TplPartNode> {
  const childIds = new Set<string>();
  for (const e of graph.edges) {
    if (e.fromNode === containerId && e.fromPort === 'children' && e.toPort === 'parent') {
      childIds.add(e.toNode);
    }
  }
  return [...childIds]
    .map((id) => getNodeById(graph.nodes, id))
    .filter((n): n is ViewNode | TplPartNode => Boolean(n && (n.category === 'view' || n.kind === 'tpl_part')))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Return all top-level ViewNodes (and parented ContentPresenter/parts) directly under `tpl_root.children`,
 * plus any unparented ViewNodes placed inside a ControlTemplate SpecGraph.
 */
export function getTemplateRootViewChildren(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>
): Array<ViewNode | TplPartNode> {
  const rootNode = graph.nodes.find((n) => n.kind === 'tpl_root');
  const fromRoot = rootNode ? getTemplateChildren(graph, rootNode.id) : [];
  const hasParent = new Set(graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode));
  const seen = new Set(fromRoot.map((n) => n.id));
  const orphans = graph.nodes.filter(
    (n): n is ViewNode => n.category === 'view' && !hasParent.has(n.id) && !seen.has(n.id)
  );
  return [...fromRoot, ...orphans].sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Resolve the effective upstream source node for an input port, transparently
 * traversing `reroute` waypoint chains and `portal_in` -> matching `portal_out` channels.
 */
export function resolveEffectiveSource(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  nodeId: string,
  portId: string,
  maxDepth = 12
): GraphNode | null {
  let curNodeId = nodeId;
  let curPortId = portId;
  const visited = new Set<string>();

  for (let i = 0; i < maxDepth; i++) {
    const edge = getIncomingEdge(graph.edges, curNodeId, curPortId);
    if (!edge) return null;
    const src = getNodeById(graph.nodes, edge.fromNode);
    if (!src || visited.has(src.id)) return null;
    visited.add(src.id);

    if (src.kind === 'reroute') {
      curNodeId = src.id;
      curPortId = 'in';
      continue;
    }
    if (src.kind === 'portal_in') {
      const portalOut = graph.nodes.find((n) => n.kind === 'portal_out' && n.channel === src.channel);
      if (!portalOut) return null;
      curNodeId = portalOut.id;
      curPortId = 'in';
      continue;
    }
    return src;
  }
  return null;
}

export const CONTAINER_VIEW_KINDS = new Set([
  'container',
  'grid',
  'split_view',
  'scroll',
  'card',
  'modal',
  'drawer',
  'accordion',
  'conditional',
  'tabs',
  'nav_rail',
  'command_bar',
  'dock_layout',
  'dock_pane',
  'tab_view',
  'tab_page',
  'templated_control'
]);

export function getRootViews(graph: Pick<SpecGraph, 'nodes' | 'edges'>): Array<ViewNode | SubProgramNode> {
  const hasParent = new Set(graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode));
  const views = graph.nodes.filter((n): n is ViewNode => n.category === 'view');
  const containers = views.filter((v) => CONTAINER_VIEW_KINDS.has(v.kind) && !hasParent.has(v.id));
  const others = views.filter((v) => !CONTAINER_VIEW_KINDS.has(v.kind) && !hasParent.has(v.id));
  return [...containers, ...others].sort((a, b) => a.y - b.y || a.x - b.x);
}

export interface CausalTraceResult {
  upstreamNodeIds: Set<string>;
  downstreamNodeIds: Set<string>;
  upstreamEdgeIds: Set<string>;
  downstreamEdgeIds: Set<string>;
}

/**
 * Compute full upstream & downstream causal data-flow cone for selected node(s),
 * powering live wiring tracking & directional flow animation on the canvas.
 */
export function computeCausalTrace(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  selectedIds: Iterable<string>
): CausalTraceResult {
  const upstreamNodeIds = new Set<string>();
  const downstreamNodeIds = new Set<string>();
  const upstreamEdgeIds = new Set<string>();
  const downstreamEdgeIds = new Set<string>();

  const seeds = [...selectedIds];
  if (!seeds.length) return { upstreamNodeIds, downstreamNodeIds, upstreamEdgeIds, downstreamEdgeIds };

  const inAdj = new Map<string, GraphEdge[]>();
  const outAdj = new Map<string, GraphEdge[]>();
  for (const e of graph.edges) {
    const ins = inAdj.get(e.toNode) ?? [];
    ins.push(e);
    inAdj.set(e.toNode, ins);
    const outs = outAdj.get(e.fromNode) ?? [];
    outs.push(e);
    outAdj.set(e.fromNode, outs);
  }

  // BFS upstream
  const upQ = [...seeds];
  const upVis = new Set<string>(seeds);
  while (upQ.length) {
    const cur = upQ.shift()!;
    for (const e of inAdj.get(cur) ?? []) {
      upstreamEdgeIds.add(e.id);
      if (!upVis.has(e.fromNode)) {
        upVis.add(e.fromNode);
        upstreamNodeIds.add(e.fromNode);
        upQ.push(e.fromNode);
      }
    }
  }

  // BFS downstream
  const downQ = [...seeds];
  const downVis = new Set<string>(seeds);
  while (downQ.length) {
    const cur = downQ.shift()!;
    for (const e of outAdj.get(cur) ?? []) {
      downstreamEdgeIds.add(e.id);
      if (!downVis.has(e.toNode)) {
        downVis.add(e.toNode);
        downstreamNodeIds.add(e.toNode);
        downQ.push(e.toNode);
      }
    }
  }

  return { upstreamNodeIds, downstreamNodeIds, upstreamEdgeIds, downstreamEdgeIds };
}

export function getIncomingEdge(edges: readonly GraphEdge[], nodeId: string, portId: string): GraphEdge | null {
  return edges.find((e) => e.toNode === nodeId && e.toPort === portId) || null;
}

export function getOutgoingEdge(edges: readonly GraphEdge[], nodeId: string, portId: string): GraphEdge | null {
  return edges.find((e) => e.fromNode === nodeId && e.fromPort === portId) || null;
}

export function getCollectionSchemas(nodes: readonly GraphNode[]): Record<string, CollectionSchemaInfo> {
  const map: Record<string, CollectionSchemaInfo> = {};
  getNodesByKind(nodes, 'collection').forEach((c) => {
    map[c.name] = { itemName: c.itemName, schema: c.schema };
  });
  getNodesByKind(nodes, 'datasource').forEach((ds) => {
    map[ds.name] = { itemName: ds.itemName, schema: ds.schema };
  });
  return map;
}

export function getSymbolTypeMap(nodes: readonly GraphNode[]): Record<string, LeanType | 'List'> {
  const map: Record<string, LeanType | 'List'> = {};
  getNodesByKind(nodes, 'state').forEach((s) => {
    map[s.name] = s.leanType;
  });
  getNodesByKind(nodes, 'collection').forEach((c) => {
    map[c.name] = 'List';
  });
  getNodesByKind(nodes, 'datasource').forEach((ds) => {
    map[ds.name] = 'List';
  });
  getNodesByKind(nodes, 'data_query').forEach((dq) => {
    map[dq.name] = 'List';
  });
  getNodesByKind(nodes, 'computed').forEach((c) => {
    map[c.name] = c.leanType;
  });
  getNodesByKind(nodes, 'predicate').forEach((p) => {
    map[p.name] = 'Bool';
  });
  getNodesByKind(nodes, 'state_machine').forEach((sm) => {
    map[sm.name] = 'String';
    map[`${sm.name}_step`] = 'Nat';
    map[`${sm.name}_done`] = 'Bool';
  });
  getNodesByKind(nodes, 'validator').forEach((v) => {
    map[v.name] = 'Bool';
    map[`${v.name}_errors`] = 'Nat';
    map[`${v.name}_firstError`] = 'String';
  });
  return map;
}

/** Parse Lean 4 parameter binder strings like `(x : Nat) (cap : Nat)` or `(a b : Nat)` into typed params. */
export function parseLeanDefParams(paramsStr: string): Array<{ name: string; type: LeanType | 'Unknown' }> {
  const out: Array<{ name: string; type: LeanType | 'Unknown' }> = [];
  const src = (paramsStr || '').trim();
  if (!src) return out;
  const re = /\(([^()]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const inner = m[1].trim();
    const colonIdx = inner.indexOf(':');
    if (colonIdx < 0) continue;
    const names = inner.slice(0, colonIdx).trim().split(/\s+/).filter(Boolean);
    const rawType = inner.slice(colonIdx + 1).trim();
    const mapped: LeanType | 'Unknown' =
      rawType === 'Nat' || rawType === 'Int' || rawType === 'String' || rawType === 'Bool' ? rawType : 'Unknown';
    names.forEach((name) => out.push({ name, type: mapped }));
  }
  return out;
}

/** Best-effort conversion of a simple single-expression Lean 4 `def` body to an ExprEngine string when `appExpr` is omitted. */
export function leanBodyToAppExpr(body: string): string {
  let s = (body || '').trim();
  if (!s || s.includes('match ') || s.includes('\n')) return '';
  s = s
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/∧/g, '&&')
    .replace(/∨/g, '||')
    .replace(/¬/g, '!')
    .replace(/\+\+/g, '+')
    .replace(/\bNat\.min\b/g, 'min')
    .replace(/\bNat\.max\b/g, 'max');
  const ite = s.match(/^if\s+(.+?)\s+then\s+(.+?)\s+else\s+(.+)$/);
  if (ite) {
    return `(${ite[1]}) ? (${ite[2]}) : (${ite[3]})`;
  }
  return s;
}

/** Collect all executable `lean_def` nodes on the canvas so ExprEngine & Runtime can invoke them directly. */
export function getLeanDefFunctions(nodes: readonly GraphNode[]): Record<string, LeanDefFunctionInfo> {
  const map: Record<string, LeanDefFunctionInfo> = {};
  getNodesByKind(nodes, 'lean_def').forEach((defNode: LeanDefNode) => {
    const ret: LeanType | 'Unknown' =
      defNode.returnType === 'Nat' ||
      defNode.returnType === 'Int' ||
      defNode.returnType === 'String' ||
      defNode.returnType === 'Bool'
        ? defNode.returnType
        : 'Unknown';
    map[defNode.name] = {
      name: defNode.name,
      params: parseLeanDefParams(defNode.params),
      returnType: ret,
      appExpr: (defNode.appExpr || '').trim() || leanBodyToAppExpr(defNode.body)
    };
  });
  return map;
}
