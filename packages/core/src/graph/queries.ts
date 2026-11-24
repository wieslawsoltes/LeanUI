import type { GraphEdge, GraphNode, NodeByKindMap, NodeKind, SpecGraph, ViewNode } from '../types.js';

export function getNodeById(nodes: readonly GraphNode[], id: string | null | undefined): GraphNode | null {
  if (!id) return null;
  return nodes.find((n) => n.id === id) || null;
}

export function getNodesByKind<K extends NodeKind>(nodes: readonly GraphNode[], kind: K): NodeByKindMap[K][] {
  return nodes.filter((n): n is NodeByKindMap[K] => n.kind === kind);
}

export function getViewChildren(graph: Pick<SpecGraph, 'nodes' | 'edges'>, containerId: string): ViewNode[] {
  const childIds = graph.edges
    .filter((e) => e.fromNode === containerId && e.fromPort === 'children' && e.toPort === 'parent')
    .map((e) => e.toNode);

  return childIds
    .map((id) => getNodeById(graph.nodes, id))
    .filter((n): n is ViewNode => Boolean(n && n.category === 'view'))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

export function getRootViews(graph: Pick<SpecGraph, 'nodes' | 'edges'>): ViewNode[] {
  const hasParent = new Set(graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode));
  const views = graph.nodes.filter((n): n is ViewNode => n.category === 'view');
  const containers = views.filter((v) => v.kind === 'container' && !hasParent.has(v.id));
  const others = views.filter((v) => v.kind !== 'container' && !hasParent.has(v.id));
  return [...containers, ...others].sort((a, b) => a.y - b.y || a.x - b.x);
}

export function getIncomingEdge(edges: readonly GraphEdge[], nodeId: string, portId: string): GraphEdge | null {
  return edges.find((e) => e.toNode === nodeId && e.toPort === portId) || null;
}

export function getOutgoingEdge(edges: readonly GraphEdge[], nodeId: string, portId: string): GraphEdge | null {
  return edges.find((e) => e.fromNode === nodeId && e.fromPort === portId) || null;
}
