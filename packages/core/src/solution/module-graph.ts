import type { GraphEdge, GraphNode, LeanUISolution, ModuleRefNode, SpecGraph } from '../types.js';
import { findModuleInSolution, getAllModules } from './index.js';

function isBoundRef(node: GraphNode): node is ModuleRefNode & Required<Pick<ModuleRefNode, 'binding'>> {
  return node.kind === 'module_ref' && Boolean(node.binding?.nodeId);
}

/** Compose linked modules for runtime and code generation while keeping their authored graphs separate. */
export function resolveModuleGraph(solution: LeanUISolution, moduleId: string, graphOverride?: SpecGraph): SpecGraph {
  const root = graphOverride ?? findModuleInSolution(solution, moduleId)?.module.graph;
  if (!root) throw new Error(`Module '${moduleId}' does not exist`);
  if (!root.nodes.some(isBoundRef)) return root;

  const graphs = new Map(getAllModules(solution).map(({ module }) => [module.id, module.graph]));
  graphs.set(moduleId, root);
  const visited = new Set<string>();
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const endpoints = new Map<string, { moduleId: string; node: GraphNode }>();

  const nodeKey = (owner: string, id: string) => JSON.stringify([owner, id]);
  const runtimeId = (owner: string, id: string) => owner === moduleId ? id : `${owner}--${id}`;
  const include = (owner: string, graph: SpecGraph) => {
    if (visited.has(owner)) return;
    visited.add(owner);
    for (const node of graph.nodes) {
      if (isBoundRef(node) && node.targetModuleId !== owner) {
        const targetGraph = graphs.get(node.targetModuleId);
        const target = targetGraph?.nodes.find((n) => n.id === node.binding.nodeId && n.kind !== 'module_ref');
        if (targetGraph && target) {
          endpoints.set(nodeKey(owner, node.id), { moduleId: node.targetModuleId, node: target });
          include(node.targetModuleId, targetGraph);
          continue;
        }
      }
      const id = runtimeId(owner, node.id);
      nodes.set(id, { ...node, id });
    }
  };

  include(moduleId, root);

  const wires = new Set<string>();
  for (const owner of visited) {
    const graph = graphs.get(owner)!;
    const localNodes = new Map(graph.nodes.map((node) => [node.id, node]));
    for (const edge of graph.edges) {
      const from = endpoints.get(nodeKey(owner, edge.fromNode));
      const to = endpoints.get(nodeKey(owner, edge.toNode));
      const fromNode = from ? runtimeId(from.moduleId, from.node.id) : runtimeId(owner, edge.fromNode);
      const toNode = to ? runtimeId(to.moduleId, to.node.id) : runtimeId(owner, edge.toNode);
      const key = JSON.stringify([fromNode, edge.fromPort, toNode, edge.toPort]);
      if (wires.has(key)) continue;
      wires.add(key);
      edges.push({ ...edge, id: runtimeId(owner, edge.id), fromNode, toNode });

      if (to && edge.toPort === 'parent') {
        const mount = localNodes.get(edge.toNode);
        const target = nodes.get(toNode);
        // A mounted view keeps its internal layout. Its order among siblings comes from the reference on the host canvas.
        if (mount && target) {
          target.x = mount.x;
          target.y = mount.y;
        }
      }
    }
  }

  return { title: root.title, nodes: [...nodes.values()], edges };
}
