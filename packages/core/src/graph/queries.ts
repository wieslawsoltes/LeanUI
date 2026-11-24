import type { CollectionSchemaInfo } from '../expr/types.js';
import type {
  GraphEdge,
  GraphNode,
  LeanType,
  NodeByKindMap,
  NodeKind,
  SpecGraph,
  SubProgramNode,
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
  const childIds = graph.edges
    .filter((e) => e.fromNode === containerId && e.fromPort === 'children' && e.toPort === 'parent')
    .map((e) => e.toNode);

  return childIds
    .map((id) => getNodeById(graph.nodes, id))
    .filter((n): n is ViewNode | SubProgramNode => Boolean(n && (n.category === 'view' || n.kind === 'subprogram')))
    .sort((a, b) => a.y - b.y || a.x - b.x);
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

export function getRootViews(graph: Pick<SpecGraph, 'nodes' | 'edges'>): Array<ViewNode | SubProgramNode> {
  const hasParent = new Set(graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode));
  const views = graph.nodes.filter((n): n is ViewNode => n.category === 'view');
  const containers = views.filter(
    (v) => (v.kind === 'container' || v.kind === 'conditional' || v.kind === 'tabs') && !hasParent.has(v.id)
  );
  const others = views.filter(
    (v) => v.kind !== 'container' && v.kind !== 'conditional' && v.kind !== 'tabs' && !hasParent.has(v.id)
  );
  return [...containers, ...others].sort((a, b) => a.y - b.y || a.x - b.x);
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
  getNodesByKind(nodes, 'computed').forEach((c) => {
    map[c.name] = c.leanType;
  });
  getNodesByKind(nodes, 'predicate').forEach((p) => {
    map[p.name] = 'Bool';
  });
  return map;
}
