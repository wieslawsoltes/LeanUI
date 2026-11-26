import type { GraphEdge, GraphNode, SpecGraph } from '../types.js';

export type NodeDiffStatus = 'added' | 'removed' | 'modified';

export interface ModifiedNodeDiff {
  id: string;
  name: string;
  kind: GraphNode['kind'];
  changedFields: string[];
  before: GraphNode;
  after: GraphNode;
}

export interface ProofRegressionItem {
  id: string;
  name: string;
  kind: 'invariant' | 'proof_rule' | 'lean_theorem';
  status: NodeDiffStatus;
  beforeExpr?: string;
  afterExpr?: string;
}

export interface SpecGraphDiff {
  baseTitle: string;
  headTitle: string;
  addedNodes: GraphNode[];
  removedNodes: GraphNode[];
  modifiedNodes: ModifiedNodeDiff[];
  addedEdges: GraphEdge[];
  removedEdges: GraphEdge[];
  proofChanges: ProofRegressionItem[];
  statusByNodeId: Record<string, NodeDiffStatus>;
  hasChanges: boolean;
}

const IGNORED_DIFF_FIELDS = new Set(['x', 'y']);

function isProofNode(n: GraphNode): n is Extract<GraphNode, { kind: 'invariant' | 'proof_rule' | 'lean_theorem' }> {
  return n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem';
}

function getProofSummaryExpr(n: Extract<GraphNode, { kind: 'invariant' | 'proof_rule' | 'lean_theorem' }>): string {
  if (n.kind === 'lean_theorem') return `${n.statement} := ${n.tactics}`;
  return n.expr;
}

function edgeSignature(e: GraphEdge): string {
  return `${e.fromNode}:${e.fromPort}->${e.toNode}:${e.toPort}`;
}

/**
 * Computes a structural and proof-level diff between two SpecGraphs (`base` -> `head`).
 * Ignores pure canvas layout movement (`x`, `y`) so visual diffs focus on real semantic changes.
 */
export function diffSpecGraphs(
  base: Pick<SpecGraph, 'title' | 'nodes' | 'edges'>,
  head: Pick<SpecGraph, 'title' | 'nodes' | 'edges'>
): SpecGraphDiff {
  const baseNodes = new Map(base.nodes.map((n) => [n.id, n]));
  const headNodes = new Map(head.nodes.map((n) => [n.id, n]));

  const addedNodes: GraphNode[] = [];
  const removedNodes: GraphNode[] = [];
  const modifiedNodes: ModifiedNodeDiff[] = [];
  const proofChanges: ProofRegressionItem[] = [];
  const statusByNodeId: Record<string, NodeDiffStatus> = {};

  for (const hn of head.nodes) {
    const bn = baseNodes.get(hn.id);
    if (!bn) {
      addedNodes.push(hn);
      statusByNodeId[hn.id] = 'added';
      if (isProofNode(hn)) {
        proofChanges.push({
          id: hn.id,
          name: hn.name,
          kind: hn.kind,
          status: 'added',
          afterExpr: getProofSummaryExpr(hn)
        });
      }
    } else {
      const keys = new Set([...Object.keys(bn), ...Object.keys(hn)]);
      const changedFields: string[] = [];
      for (const k of keys) {
        if (IGNORED_DIFF_FIELDS.has(k)) continue;
        const bv = (bn as unknown as Record<string, unknown>)[k];
        const hv = (hn as unknown as Record<string, unknown>)[k];
        if (JSON.stringify(bv) !== JSON.stringify(hv)) {
          changedFields.push(k);
        }
      }
      if (changedFields.length > 0) {
        modifiedNodes.push({
          id: hn.id,
          name: hn.name,
          kind: hn.kind,
          changedFields,
          before: bn,
          after: hn
        });
        statusByNodeId[hn.id] = 'modified';
        if (isProofNode(bn) && isProofNode(hn)) {
          proofChanges.push({
            id: hn.id,
            name: hn.name,
            kind: hn.kind,
            status: 'modified',
            beforeExpr: getProofSummaryExpr(bn),
            afterExpr: getProofSummaryExpr(hn)
          });
        }
      }
    }
  }

  for (const bn of base.nodes) {
    if (!headNodes.has(bn.id)) {
      removedNodes.push(bn);
      statusByNodeId[bn.id] = 'removed';
      if (isProofNode(bn)) {
        proofChanges.push({
          id: bn.id,
          name: bn.name,
          kind: bn.kind,
          status: 'removed',
          beforeExpr: getProofSummaryExpr(bn)
        });
      }
    }
  }

  const baseEdgeSigs = new Set(base.edges.map(edgeSignature));
  const headEdgeSigs = new Set(head.edges.map(edgeSignature));
  const addedEdges = head.edges.filter((e) => !baseEdgeSigs.has(edgeSignature(e)));
  const removedEdges = base.edges.filter((e) => !headEdgeSigs.has(edgeSignature(e)));

  return {
    baseTitle: base.title || 'Base',
    headTitle: head.title || 'Current',
    addedNodes,
    removedNodes,
    modifiedNodes,
    addedEdges,
    removedEdges,
    proofChanges,
    statusByNodeId,
    hasChanges:
      addedNodes.length > 0 ||
      removedNodes.length > 0 ||
      modifiedNodes.length > 0 ||
      addedEdges.length > 0 ||
      removedEdges.length > 0
  };
}
