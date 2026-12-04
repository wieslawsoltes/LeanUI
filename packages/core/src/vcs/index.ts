import { diffSpecGraphs, type ModifiedNodeDiff, type SpecGraphDiff } from '../graph/diff.js';
import type { GraphEdge, GraphNode, LeanUISolution, SpecGraph } from '../types.js';
import { cloneGraph } from '../utils.js';

// ============================================================================
// 1. UNIFIED LINE DIFF ENGINE (Myers / LCS) FOR GENERATED CODE & PATCHES
// ============================================================================

export type LineDiffKind = 'context' | 'add' | 'del';

export interface LineDiffRow {
  kind: LineDiffKind;
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export interface LineDiffHunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  rows: LineDiffRow[];
}

export interface LineDiffResult {
  addedCount: number;
  removedCount: number;
  hasChanges: boolean;
  rows: LineDiffRow[];
  hunks: LineDiffHunk[];
}

/**
 * Computes a clean, deterministic line-by-line diff between two text strings using LCS
 * with automatic common prefix/suffix trimming so large generated files diff in milliseconds.
 */
export function computeLineDiff(beforeText: string, afterText: string, contextLines = 3): LineDiffResult {
  const aLines = beforeText.replace(/\r\n/g, '\n').split('\n');
  const bLines = afterText.replace(/\r\n/g, '\n').split('\n');

  if (beforeText === afterText) {
    return {
      addedCount: 0,
      removedCount: 0,
      hasChanges: false,
      rows: aLines.map((text, idx) => ({ kind: 'context', oldLine: idx + 1, newLine: idx + 1, text })),
      hunks: []
    };
  }

  let prefix = 0;
  const minLen = Math.min(aLines.length, bLines.length);
  while (prefix < minLen && aLines[prefix] === bLines[prefix]) prefix++;

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    aLines[aLines.length - 1 - suffix] === bLines[bLines.length - 1 - suffix]
  ) {
    suffix++;
  }

  const aMid = aLines.slice(prefix, aLines.length - suffix);
  const bMid = bLines.slice(prefix, bLines.length - suffix);

  const rows: LineDiffRow[] = [];
  for (let i = 0; i < prefix; i++) {
    rows.push({ kind: 'context', oldLine: i + 1, newLine: i + 1, text: aLines[i] });
  }

  const m = aMid.length;
  const n = bMid.length;
  let addedCount = 0;
  let removedCount = 0;

  if (m * n <= 160_000) {
    // Exact DP LCS table for crisp minimal diffs
    const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) {
      const row = dp[i];
      const next = dp[i + 1];
      const ai = aMid[i];
      for (let j = n - 1; j >= 0; j--) {
        if (ai === bMid[j]) row[j] = next[j + 1] + 1;
        else row[j] = next[j] >= row[j + 1] ? next[j] : row[j + 1];
      }
    }
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (aMid[i] === bMid[j]) {
        rows.push({ kind: 'context', oldLine: prefix + i + 1, newLine: prefix + j + 1, text: aMid[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        rows.push({ kind: 'del', oldLine: prefix + i + 1, newLine: null, text: aMid[i] });
        removedCount++;
        i++;
      } else {
        rows.push({ kind: 'add', oldLine: null, newLine: prefix + j + 1, text: bMid[j] });
        addedCount++;
        j++;
      }
    }
    while (i < m) {
      rows.push({ kind: 'del', oldLine: prefix + i + 1, newLine: null, text: aMid[i] });
      removedCount++;
      i++;
    }
    while (j < n) {
      rows.push({ kind: 'add', oldLine: null, newLine: prefix + j + 1, text: bMid[j] });
      addedCount++;
      j++;
    }
  } else {
    // Fast linear fallback for huge files
    for (let i = 0; i < m; i++) {
      rows.push({ kind: 'del', oldLine: prefix + i + 1, newLine: null, text: aMid[i] });
      removedCount++;
    }
    for (let j = 0; j < n; j++) {
      rows.push({ kind: 'add', oldLine: null, newLine: prefix + j + 1, text: bMid[j] });
      addedCount++;
    }
  }

  for (let k = 0; k < suffix; k++) {
    const ai = aLines.length - suffix + k;
    const bi = bLines.length - suffix + k;
    rows.push({ kind: 'context', oldLine: ai + 1, newLine: bi + 1, text: aLines[ai] });
  }

  // Group changed ranges into standard unified hunks
  const hunks: LineDiffHunk[] = [];
  const changeIndices: number[] = [];
  rows.forEach((r, idx) => {
    if (r.kind !== 'context') changeIndices.push(idx);
  });

  let idxPtr = 0;
  while (idxPtr < changeIndices.length) {
    let start = Math.max(0, changeIndices[idxPtr] - contextLines);
    let end = Math.min(rows.length - 1, changeIndices[idxPtr] + contextLines);
    idxPtr++;
    while (idxPtr < changeIndices.length && changeIndices[idxPtr] - contextLines <= end + 1) {
      end = Math.min(rows.length - 1, changeIndices[idxPtr] + contextLines);
      idxPtr++;
    }
    const slice = rows.slice(start, end + 1);
    const firstOld = slice.find((r) => r.oldLine !== null)?.oldLine ?? 1;
    const firstNew = slice.find((r) => r.newLine !== null)?.newLine ?? 1;
    const oldCount = slice.filter((r) => r.kind !== 'add').length;
    const newCount = slice.filter((r) => r.kind !== 'del').length;
    hunks.push({ oldStart: firstOld, oldCount, newStart: firstNew, newCount, rows: slice });
  }

  return {
    addedCount,
    removedCount,
    hasChanges: addedCount > 0 || removedCount > 0,
    rows,
    hunks
  };
}

/**
 * Formats a standard Git-compatible unified diff `.patch` string for any generated artifact.
 */
export function formatUnifiedPatch(fileName: string, beforeText: string, afterText: string): string {
  const diff = computeLineDiff(beforeText, afterText);
  if (!diff.hasChanges) return '';
  const out: string[] = [
    `diff --git a/${fileName} b/${fileName}`,
    `--- a/${fileName}`,
    `+++ b/${fileName}`
  ];
  for (const h of diff.hunks) {
    out.push(`@@ -${h.oldStart},${h.oldCount} +${h.newStart},${h.newCount} @@`);
    for (const r of h.rows) {
      const prefix = r.kind === 'add' ? '+' : r.kind === 'del' ? '-' : ' ';
      out.push(`${prefix}${r.text}`);
    }
  }
  return out.join('\n') + '\n';
}

// ============================================================================
// 2. CONTENT-ADDRESSED REVISION CONTROL (VCS) ENGINE
// ============================================================================

export interface VcsAuthor {
  name: string;
  kind: 'human' | 'agent';
  agentId?: string;
}

export interface VcsVerificationSummary {
  errors: number;
  warnings: number;
  proved: boolean;
}

export interface VcsCommit {
  id: string;
  shortId: string;
  parentIds: string[];
  branch: string;
  message: string;
  author: VcsAuthor;
  timestamp: number;
  snapshot: SpecGraph;
  verificationSummary?: VcsVerificationSummary;
  agentProposalId?: string;
}

export interface VcsBranch {
  name: string;
  headCommitId: string;
  createdAt: number;
  description?: string;
}

export interface VcsStashEntry {
  id: string;
  message: string;
  branch: string;
  timestamp: number;
  snapshot: SpecGraph;
  stagedSnapshot: SpecGraph | null;
}

export type VcsHunkKind = 'node_added' | 'node_removed' | 'node_modified' | 'edge_added' | 'edge_removed';

export interface VcsChangeHunk {
  id: string;
  kind: VcsHunkKind;
  targetId: string;
  label: string;
  nodeKind?: GraphNode['kind'];
  changedFields?: string[];
  beforeNode?: GraphNode;
  afterNode?: GraphNode;
  beforeEdge?: GraphEdge;
  afterEdge?: GraphEdge;
  staged: boolean;
  proofImpact: boolean;
}

export interface VcsGitRemoteStatus {
  connected: boolean;
  mode: 'local_git_api' | 'folder_sync' | 'browser_dag';
  repoName?: string;
  branch?: string;
  headSha?: string;
  dirtyFiles?: number;
  lastSyncAt?: number;
}

export interface VcsRepositoryState {
  version: 1;
  repoId: string;
  activeBranch: string;
  branches: Record<string, VcsBranch>;
  commits: Record<string, VcsCommit>;
  stashes: VcsStashEntry[];
  /** Staged graph state (between HEAD and Working Tree). Null means staging area equals HEAD. */
  stagedGraph: SpecGraph | null;
  gitRemote: VcsGitRemoteStatus;
}

export interface VcsWorkingTreeStatus {
  branch: string;
  headCommit: VcsCommit | null;
  stagedDiff: SpecGraphDiff;
  unstagedDiff: SpecGraphDiff;
  totalDiff: SpecGraphDiff;
  stagedHunks: VcsChangeHunk[];
  unstagedHunks: VcsChangeHunk[];
  isDirty: boolean;
  stagedCount: number;
  unstagedCount: number;
}

export interface VcsMergeConflict {
  id: string;
  targetKind: 'node' | 'edge';
  targetId: string;
  label: string;
  reason: string;
  base?: GraphNode | GraphEdge;
  ours?: GraphNode | GraphEdge;
  theirs?: GraphNode | GraphEdge;
}

export interface VcsMergeResult {
  ok: boolean;
  mergedGraph: SpecGraph;
  conflicts: VcsMergeConflict[];
  commit?: VcsCommit;
  summary: string;
}

function stableHashHex(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const a = (h1 >>> 0).toString(16).padStart(8, '0');
  const b = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${a}${b}`;
}

function edgeKey(e: GraphEdge): string {
  return `${e.fromNode}:${e.fromPort}->${e.toNode}:${e.toPort}`;
}

function isProofKind(kind?: GraphNode['kind']): boolean {
  return kind === 'invariant' || kind === 'proof_rule' || kind === 'lean_theorem';
}

export function diffToHunks(diff: SpecGraphDiff, staged: boolean): VcsChangeHunk[] {
  const hunks: VcsChangeHunk[] = [];
  for (const n of diff.addedNodes) {
    hunks.push({
      id: `node:${n.id}`,
      kind: 'node_added',
      targetId: n.id,
      label: n.name,
      nodeKind: n.kind,
      afterNode: n,
      staged,
      proofImpact: isProofKind(n.kind)
    });
  }
  for (const m of diff.modifiedNodes) {
    hunks.push({
      id: `node:${m.id}`,
      kind: 'node_modified',
      targetId: m.id,
      label: m.name,
      nodeKind: m.kind,
      changedFields: m.changedFields,
      beforeNode: m.before,
      afterNode: m.after,
      staged,
      proofImpact: isProofKind(m.kind)
    });
  }
  for (const n of diff.removedNodes) {
    hunks.push({
      id: `node:${n.id}`,
      kind: 'node_removed',
      targetId: n.id,
      label: n.name,
      nodeKind: n.kind,
      beforeNode: n,
      staged,
      proofImpact: isProofKind(n.kind)
    });
  }
  for (const e of diff.addedEdges) {
    const sig = edgeKey(e);
    hunks.push({
      id: `edge:${sig}`,
      kind: 'edge_added',
      targetId: sig,
      label: `${e.fromNode}.${e.fromPort} → ${e.toNode}.${e.toPort}`,
      afterEdge: e,
      staged,
      proofImpact: false
    });
  }
  for (const e of diff.removedEdges) {
    const sig = edgeKey(e);
    hunks.push({
      id: `edge:${sig}`,
      kind: 'edge_removed',
      targetId: sig,
      label: `${e.fromNode}.${e.fromPort} → ${e.toNode}.${e.toPort}`,
      beforeEdge: e,
      staged,
      proofImpact: false
    });
  }
  return hunks;
}

/**
 * Applies a single hunk from `sourceGraph` onto `targetGraph` (used for hunk staging,
 * hunk unstaging, hunk discarding, and partial Agent ChangeSet acceptance).
 */
export function applySingleHunkToGraph(
  targetGraph: SpecGraph,
  hunk: VcsChangeHunk,
  direction: 'apply' | 'revert' = 'apply'
): SpecGraph {
  const next = cloneGraph(targetGraph);
  if (hunk.kind === 'node_added') {
    if (direction === 'apply' && hunk.afterNode) {
      const idx = next.nodes.findIndex((n) => n.id === hunk.targetId);
      const cloned = JSON.parse(JSON.stringify(hunk.afterNode)) as GraphNode;
      if (idx >= 0) next.nodes[idx] = cloned;
      else next.nodes.push(cloned);
    } else if (direction === 'revert') {
      next.nodes = next.nodes.filter((n) => n.id !== hunk.targetId);
      next.edges = next.edges.filter((e) => e.fromNode !== hunk.targetId && e.toNode !== hunk.targetId);
    }
  } else if (hunk.kind === 'node_removed') {
    if (direction === 'apply') {
      next.nodes = next.nodes.filter((n) => n.id !== hunk.targetId);
      next.edges = next.edges.filter((e) => e.fromNode !== hunk.targetId && e.toNode !== hunk.targetId);
    } else if (direction === 'revert' && hunk.beforeNode) {
      const idx = next.nodes.findIndex((n) => n.id === hunk.targetId);
      const cloned = JSON.parse(JSON.stringify(hunk.beforeNode)) as GraphNode;
      if (idx >= 0) next.nodes[idx] = cloned;
      else next.nodes.push(cloned);
    }
  } else if (hunk.kind === 'node_modified') {
    const sourceNode = direction === 'apply' ? hunk.afterNode : hunk.beforeNode;
    if (sourceNode) {
      const idx = next.nodes.findIndex((n) => n.id === hunk.targetId);
      const cloned = JSON.parse(JSON.stringify(sourceNode)) as GraphNode;
      if (idx >= 0) next.nodes[idx] = cloned;
      else next.nodes.push(cloned);
    }
  } else if (hunk.kind === 'edge_added') {
    if (direction === 'apply' && hunk.afterEdge) {
      const sig = edgeKey(hunk.afterEdge);
      if (!next.edges.some((e) => edgeKey(e) === sig)) {
        next.edges.push({ ...hunk.afterEdge });
      }
    } else if (direction === 'revert' && hunk.afterEdge) {
      const sig = edgeKey(hunk.afterEdge);
      next.edges = next.edges.filter((e) => edgeKey(e) !== sig);
    }
  } else if (hunk.kind === 'edge_removed') {
    if (direction === 'apply' && hunk.beforeEdge) {
      const sig = edgeKey(hunk.beforeEdge);
      next.edges = next.edges.filter((e) => edgeKey(e) !== sig);
    } else if (direction === 'revert' && hunk.beforeEdge) {
      const sig = edgeKey(hunk.beforeEdge);
      if (!next.edges.some((e) => edgeKey(e) === sig)) {
        next.edges.push({ ...hunk.beforeEdge });
      }
    }
  }
  return next;
}

export function createVcsRepository(
  initialGraph: SpecGraph,
  opts?: {
    repoId?: string;
    branch?: string;
    message?: string;
    author?: VcsAuthor;
    verificationSummary?: VcsVerificationSummary;
  }
): VcsRepositoryState {
  const branchName = opts?.branch || 'main';
  const now = Date.now();
  const snap = cloneGraph(initialGraph);
  const id = stableHashHex(`${branchName}|${now}|${snap.title}|${snap.nodes.length}|${snap.edges.length}`);
  const rootCommit: VcsCommit = {
    id,
    shortId: id.slice(0, 7),
    parentIds: [],
    branch: branchName,
    message: opts?.message || `chore: initial snapshot (${snap.title})`,
    author: opts?.author || { name: 'Workspace', kind: 'human' },
    timestamp: now,
    snapshot: snap,
    verificationSummary: opts?.verificationSummary
  };

  return {
    version: 1,
    repoId: opts?.repoId || `repo_${id.slice(0, 8)}`,
    activeBranch: branchName,
    branches: {
      [branchName]: {
        name: branchName,
        headCommitId: rootCommit.id,
        createdAt: now
      }
    },
    commits: {
      [rootCommit.id]: rootCommit
    },
    stashes: [],
    stagedGraph: null,
    gitRemote: {
      connected: false,
      mode: 'browser_dag'
    }
  };
}

export function getHeadCommit(repo: VcsRepositoryState, branchName?: string): VcsCommit | null {
  const b = repo.branches[branchName || repo.activeBranch];
  if (!b) return null;
  return repo.commits[b.headCommitId] || null;
}

export function getEffectiveStagedGraph(repo: VcsRepositoryState): SpecGraph | null {
  if (repo.stagedGraph) return repo.stagedGraph;
  return getHeadCommit(repo)?.snapshot ?? null;
}

export function computeWorkingTreeStatus(
  repo: VcsRepositoryState,
  workingGraph: SpecGraph
): VcsWorkingTreeStatus {
  const headCommit = getHeadCommit(repo);
  const headGraph: SpecGraph = headCommit?.snapshot ?? { title: workingGraph.title, nodes: [], edges: [] };
  const stagedBase = repo.stagedGraph ?? headGraph;

  const stagedDiff = diffSpecGraphs(headGraph, stagedBase);
  const unstagedDiff = diffSpecGraphs(stagedBase, workingGraph);
  const totalDiff = diffSpecGraphs(headGraph, workingGraph);

  const stagedHunks = diffToHunks(stagedDiff, true);
  const unstagedHunks = diffToHunks(unstagedDiff, false);

  return {
    branch: repo.activeBranch,
    headCommit,
    stagedDiff,
    unstagedDiff,
    totalDiff,
    stagedHunks,
    unstagedHunks,
    isDirty: stagedHunks.length > 0 || unstagedHunks.length > 0,
    stagedCount: stagedHunks.length,
    unstagedCount: unstagedHunks.length
  };
}

export function stageHunk(repo: VcsRepositoryState, workingGraph: SpecGraph, hunkId: string): boolean {
  const status = computeWorkingTreeStatus(repo, workingGraph);
  const hunk = status.unstagedHunks.find((h) => h.id === hunkId);
  if (!hunk) return false;
  const base = repo.stagedGraph ?? status.headCommit?.snapshot ?? { title: workingGraph.title, nodes: [], edges: [] };
  repo.stagedGraph = applySingleHunkToGraph(base, hunk, 'apply');
  return true;
}

export function unstageHunk(repo: VcsRepositoryState, workingGraph: SpecGraph, hunkId: string): boolean {
  const status = computeWorkingTreeStatus(repo, workingGraph);
  const hunk = status.stagedHunks.find((h) => h.id === hunkId);
  if (!hunk || !repo.stagedGraph) return false;
  const next = applySingleHunkToGraph(repo.stagedGraph, hunk, 'revert');
  const headGraph = status.headCommit?.snapshot;
  if (headGraph && !diffSpecGraphs(headGraph, next).hasChanges) {
    repo.stagedGraph = null;
  } else {
    repo.stagedGraph = next;
  }
  return true;
}

export function stageAllChanges(repo: VcsRepositoryState, workingGraph: SpecGraph): number {
  const status = computeWorkingTreeStatus(repo, workingGraph);
  if (!status.totalDiff.hasChanges) {
    repo.stagedGraph = null;
    return 0;
  }
  repo.stagedGraph = cloneGraph(workingGraph);
  return status.unstagedCount;
}

export function unstageAllChanges(repo: VcsRepositoryState): void {
  repo.stagedGraph = null;
}

export function discardUnstagedHunk(
  repo: VcsRepositoryState,
  workingGraph: SpecGraph,
  hunkId: string
): SpecGraph | null {
  const status = computeWorkingTreeStatus(repo, workingGraph);
  const hunk = status.unstagedHunks.find((h) => h.id === hunkId);
  if (!hunk) return null;
  return applySingleHunkToGraph(workingGraph, hunk, 'revert');
}

export function discardAllUnstagedChanges(repo: VcsRepositoryState): SpecGraph | null {
  const base = getEffectiveStagedGraph(repo);
  return base ? cloneGraph(base) : null;
}

/**
 * Generates an accurate conventional commit message from semantic graph & proof diffs.
 */
export function generateConventionalCommitMessage(diff: SpecGraphDiff): string {
  if (!diff.hasChanges) return 'chore: sync workspace snapshot';
  const parts: string[] = [];
  if (diff.proofChanges.length > 0) {
    const names = diff.proofChanges.slice(0, 2).map((p) => p.name).join(', ');
    parts.push(`proof(${diff.proofChanges.length}): ${names}`);
  }
  if (diff.addedNodes.length > 0) {
    const names = diff.addedNodes.slice(0, 2).map((n) => n.name).join(', ');
    parts.push(`+${diff.addedNodes.length} node${diff.addedNodes.length > 1 ? 's' : ''} (${names})`);
  }
  if (diff.modifiedNodes.length > 0) {
    const names = diff.modifiedNodes.slice(0, 2).map((n) => n.name).join(', ');
    parts.push(`~${diff.modifiedNodes.length} updated (${names})`);
  }
  if (diff.removedNodes.length > 0) {
    parts.push(`-${diff.removedNodes.length} removed`);
  }
  if (diff.addedEdges.length > 0 || diff.removedEdges.length > 0) {
    parts.push(`wires +${diff.addedEdges.length}/-${diff.removedEdges.length}`);
  }
  const prefix =
    diff.proofChanges.length > 0
      ? 'proof'
      : diff.addedNodes.length > 0
        ? 'feat'
        : diff.removedNodes.length > 0 && diff.modifiedNodes.length === 0
          ? 'refactor'
          : 'fix';
  return `${prefix}: ${parts.join(', ')}`;
}

export function commitChanges(
  repo: VcsRepositoryState,
  workingGraph: SpecGraph,
  opts: {
    message?: string;
    author?: VcsAuthor;
    stageAllIfEmpty?: boolean;
    amend?: boolean;
    verificationSummary?: VcsVerificationSummary;
    agentProposalId?: string;
  } = {}
): { ok: boolean; commit?: VcsCommit; error?: string } {
  const status = computeWorkingTreeStatus(repo, workingGraph);
  if (status.stagedCount === 0 && opts.stageAllIfEmpty !== false && status.unstagedCount > 0) {
    stageAllChanges(repo, workingGraph);
  }
  const freshStatus = computeWorkingTreeStatus(repo, workingGraph);
  if (freshStatus.stagedCount === 0 && !opts.amend) {
    return { ok: false, error: 'No staged or unstaged changes to commit.' };
  }

  const branch = repo.branches[repo.activeBranch];
  const head = getHeadCommit(repo);
  const snap = cloneGraph(repo.stagedGraph ?? workingGraph);
  const message = (opts.message || '').trim() || generateConventionalCommitMessage(freshStatus.stagedDiff.hasChanges ? freshStatus.stagedDiff : freshStatus.totalDiff);
  const now = Date.now();
  const parentIds = opts.amend
    ? (head?.parentIds ?? [])
    : head
      ? [head.id]
      : [];

  const id = stableHashHex(`${repo.activeBranch}|${parentIds.join(',')}|${now}|${message}|${snap.nodes.length}|${snap.edges.length}`);
  const commit: VcsCommit = {
    id,
    shortId: id.slice(0, 7),
    parentIds,
    branch: repo.activeBranch,
    message,
    author: opts.author || { name: 'Developer', kind: 'human' },
    timestamp: now,
    snapshot: snap,
    verificationSummary: opts.verificationSummary,
    agentProposalId: opts.agentProposalId
  };

  repo.commits[commit.id] = commit;
  if (branch) {
    branch.headCommitId = commit.id;
  } else {
    repo.branches[repo.activeBranch] = { name: repo.activeBranch, headCommitId: commit.id, createdAt: now };
  }
  repo.stagedGraph = null;
  return { ok: true, commit };
}

export function createBranch(
  repo: VcsRepositoryState,
  branchName: string,
  opts?: { fromCommitId?: string; checkout?: boolean; description?: string }
): { ok: boolean; error?: string } {
  const clean = branchName.trim().replace(/[^a-zA-Z0-9._/-]/g, '-');
  if (!clean) return { ok: false, error: 'Branch name cannot be empty.' };
  if (repo.branches[clean]) return { ok: false, error: `Branch '${clean}' already exists.` };
  const baseCommitId = opts?.fromCommitId || getHeadCommit(repo)?.id;
  if (!baseCommitId || !repo.commits[baseCommitId]) {
    return { ok: false, error: 'No base commit found for new branch.' };
  }
  repo.branches[clean] = {
    name: clean,
    headCommitId: baseCommitId,
    createdAt: Date.now(),
    description: opts?.description
  };
  if (opts?.checkout) {
    repo.activeBranch = clean;
  }
  return { ok: true };
}

export function checkoutBranch(
  repo: VcsRepositoryState,
  branchName: string
): { ok: boolean; snapshot?: SpecGraph; error?: string } {
  const b = repo.branches[branchName];
  if (!b) return { ok: false, error: `Branch '${branchName}' does not exist.` };
  const commit = repo.commits[b.headCommitId];
  if (!commit) return { ok: false, error: `Commit '${b.headCommitId}' missing.` };
  repo.activeBranch = branchName;
  repo.stagedGraph = null;
  return { ok: true, snapshot: cloneGraph(commit.snapshot) };
}

export function deleteBranch(repo: VcsRepositoryState, branchName: string): { ok: boolean; error?: string } {
  if (branchName === repo.activeBranch) {
    return { ok: false, error: 'Cannot delete the currently active branch.' };
  }
  if (!repo.branches[branchName]) {
    return { ok: false, error: `Branch '${branchName}' does not exist.` };
  }
  delete repo.branches[branchName];
  return { ok: true };
}

export function stashWorkingTree(
  repo: VcsRepositoryState,
  workingGraph: SpecGraph,
  message?: string
): { ok: boolean; stash?: VcsStashEntry; cleanSnapshot?: SpecGraph; error?: string } {
  const status = computeWorkingTreeStatus(repo, workingGraph);
  if (!status.isDirty) {
    return { ok: false, error: 'Working tree is clean — nothing to stash.' };
  }
  const head = getHeadCommit(repo);
  const now = Date.now();
  const stash: VcsStashEntry = {
    id: `stash_${now.toString(36)}`,
    message: (message || '').trim() || `WIP on ${repo.activeBranch}: ${generateConventionalCommitMessage(status.totalDiff)}`,
    branch: repo.activeBranch,
    timestamp: now,
    snapshot: cloneGraph(workingGraph),
    stagedSnapshot: repo.stagedGraph ? cloneGraph(repo.stagedGraph) : null
  };
  repo.stashes.unshift(stash);
  repo.stagedGraph = null;
  return {
    ok: true,
    stash,
    cleanSnapshot: head ? cloneGraph(head.snapshot) : cloneGraph(workingGraph)
  };
}

export function popStash(
  repo: VcsRepositoryState,
  stashId?: string
): { ok: boolean; stash?: VcsStashEntry; snapshot?: SpecGraph; error?: string } {
  if (repo.stashes.length === 0) return { ok: false, error: 'No stashes saved.' };
  const idx = stashId ? repo.stashes.findIndex((s) => s.id === stashId) : 0;
  if (idx < 0) return { ok: false, error: `Stash '${stashId}' not found.` };
  const [stash] = repo.stashes.splice(idx, 1);
  repo.stagedGraph = stash.stagedSnapshot ? cloneGraph(stash.stagedSnapshot) : null;
  return { ok: true, stash, snapshot: cloneGraph(stash.snapshot) };
}

export function getCommitHistory(repo: VcsRepositoryState, branchName?: string, limit = 60): VcsCommit[] {
  const head = getHeadCommit(repo, branchName);
  if (!head) return [];
  const visited = new Set<string>();
  const out: VcsCommit[] = [];
  const queue: VcsCommit[] = [head];
  while (queue.length > 0 && out.length < limit) {
    queue.sort((a, b) => b.timestamp - a.timestamp);
    const cur = queue.shift()!;
    if (visited.has(cur.id)) continue;
    visited.add(cur.id);
    out.push(cur);
    for (const pid of cur.parentIds) {
      const p = repo.commits[pid];
      if (p && !visited.has(p.id)) queue.push(p);
    }
  }
  return out;
}

function findLowestCommonAncestor(repo: VcsRepositoryState, aId: string, bId: string): VcsCommit | null {
  const ancestorsA = new Set<string>();
  const stackA = [aId];
  while (stackA.length) {
    const id = stackA.pop()!;
    if (ancestorsA.has(id)) continue;
    ancestorsA.add(id);
    const c = repo.commits[id];
    if (c) stackA.push(...c.parentIds);
  }
  const queueB = [bId];
  const seenB = new Set<string>();
  while (queueB.length) {
    const id = queueB.shift()!;
    if (seenB.has(id)) continue;
    seenB.add(id);
    if (ancestorsA.has(id)) return repo.commits[id] || null;
    const c = repo.commits[id];
    if (c) queueB.push(...c.parentIds);
  }
  return null;
}

/**
 * Performs a semantic 3-way graph merge of `sourceBranch` into `repo.activeBranch`.
 * Automatically merges non-conflicting node/property/edge edits and surfaces exact conflicts
 * when both branches modified the same node property or deleted vs modified the same node.
 */
export function mergeBranch(
  repo: VcsRepositoryState,
  sourceBranch: string,
  opts?: { author?: VcsAuthor }
): VcsMergeResult {
  const oursHead = getHeadCommit(repo, repo.activeBranch);
  const theirsHead = getHeadCommit(repo, sourceBranch);
  if (!oursHead || !theirsHead) {
    return {
      ok: false,
      mergedGraph: oursHead ? cloneGraph(oursHead.snapshot) : { title: 'Empty', nodes: [], edges: [] },
      conflicts: [],
      summary: `Cannot merge: branch '${sourceBranch}' or '${repo.activeBranch}' has no commits.`
    };
  }
  if (oursHead.id === theirsHead.id) {
    return {
      ok: true,
      mergedGraph: cloneGraph(oursHead.snapshot),
      conflicts: [],
      summary: `Branch '${repo.activeBranch}' is already up to date with '${sourceBranch}'.`
    };
  }

  const lca = findLowestCommonAncestor(repo, oursHead.id, theirsHead.id);
  const baseGraph: SpecGraph = lca?.snapshot ?? { title: oursHead.snapshot.title, nodes: [], edges: [] };
  const oursDiff = diffSpecGraphs(baseGraph, oursHead.snapshot);
  const theirsDiff = diffSpecGraphs(baseGraph, theirsHead.snapshot);

  const merged = cloneGraph(oursHead.snapshot);
  const conflicts: VcsMergeConflict[] = [];

  const oursById = new Map(oursHead.snapshot.nodes.map((n) => [n.id, n]));
  const baseById = new Map(baseGraph.nodes.map((n) => [n.id, n]));
  const oursModMap = new Map<string, ModifiedNodeDiff>(oursDiff.modifiedNodes.map((m) => [m.id, m]));
  const oursRemovedIds = new Set(oursDiff.removedNodes.map((n) => n.id));

  // 1. Apply theirs added nodes
  for (const tn of theirsDiff.addedNodes) {
    const existing = oursById.get(tn.id);
    if (!existing) {
      merged.nodes.push(JSON.parse(JSON.stringify(tn)) as GraphNode);
    } else if (JSON.stringify(existing) !== JSON.stringify(tn)) {
      conflicts.push({
        id: `conflict:node:${tn.id}`,
        targetKind: 'node',
        targetId: tn.id,
        label: tn.name,
        reason: 'Both branches added a different node with the same ID',
        ours: existing,
        theirs: tn
      });
    }
  }

  // 2. Apply theirs modified nodes (with field-level 3-way merge!)
  for (const tm of theirsDiff.modifiedNodes) {
    if (oursRemovedIds.has(tm.id)) {
      conflicts.push({
        id: `conflict:node:${tm.id}`,
        targetKind: 'node',
        targetId: tm.id,
        label: tm.name,
        reason: 'Modified on incoming branch but deleted on current branch',
        base: baseById.get(tm.id),
        theirs: tm.after
      });
      continue;
    }
    const om = oursModMap.get(tm.id);
    const targetIdx = merged.nodes.findIndex((n) => n.id === tm.id);
    if (targetIdx < 0) continue;

    if (!om) {
      merged.nodes[targetIdx] = JSON.parse(JSON.stringify(tm.after)) as GraphNode;
    } else {
      const overlap = tm.changedFields.filter((f) => om.changedFields.includes(f));
      const realFieldConflict = overlap.some(
        (f) =>
          JSON.stringify((om.after as unknown as Record<string, unknown>)[f]) !==
          JSON.stringify((tm.after as unknown as Record<string, unknown>)[f])
      );
      if (realFieldConflict) {
        conflicts.push({
          id: `conflict:node:${tm.id}`,
          targetKind: 'node',
          targetId: tm.id,
          label: tm.name,
          reason: `Conflicting edits on fields: ${overlap.join(', ')}`,
          base: baseById.get(tm.id),
          ours: om.after,
          theirs: tm.after
        });
      } else {
        // Non-overlapping property changes merge cleanly!
        const combined = JSON.parse(JSON.stringify(om.after)) as Record<string, unknown>;
        const theirsRec = tm.after as unknown as Record<string, unknown>;
        for (const f of tm.changedFields) {
          combined[f] = JSON.parse(JSON.stringify(theirsRec[f]));
        }
        merged.nodes[targetIdx] = combined as unknown as GraphNode;
      }
    }
  }

  // 3. Apply theirs removed nodes
  for (const rn of theirsDiff.removedNodes) {
    if (oursModMap.has(rn.id)) {
      conflicts.push({
        id: `conflict:node:${rn.id}`,
        targetKind: 'node',
        targetId: rn.id,
        label: rn.name,
        reason: 'Deleted on incoming branch but modified on current branch',
        base: rn,
        ours: oursById.get(rn.id)
      });
    } else {
      merged.nodes = merged.nodes.filter((n) => n.id !== rn.id);
      merged.edges = merged.edges.filter((e) => e.fromNode !== rn.id && e.toNode !== rn.id);
    }
  }

  // 4. Merge edges
  const mergedNodeIds = new Set(merged.nodes.map((n) => n.id));
  const theirsRemovedEdgeSigs = new Set(theirsDiff.removedEdges.map(edgeKey));
  merged.edges = merged.edges.filter((e) => !theirsRemovedEdgeSigs.has(edgeKey(e)));
  for (const ae of theirsDiff.addedEdges) {
    if (!mergedNodeIds.has(ae.fromNode) || !mergedNodeIds.has(ae.toNode)) continue;
    if (!merged.edges.some((e) => edgeKey(e) === edgeKey(ae))) {
      merged.edges.push({ ...ae });
    }
  }

  if (conflicts.length > 0) {
    return {
      ok: false,
      mergedGraph: merged,
      conflicts,
      summary: `Merge '${sourceBranch}' → '${repo.activeBranch}' has ${conflicts.length} conflict(s).`
    };
  }

  const now = Date.now();
  const message = `merge: branch '${sourceBranch}' into '${repo.activeBranch}'`;
  const id = stableHashHex(`${oursHead.id}|${theirsHead.id}|${now}|${message}`);
  const mergeCommit: VcsCommit = {
    id,
    shortId: id.slice(0, 7),
    parentIds: [oursHead.id, theirsHead.id],
    branch: repo.activeBranch,
    message,
    author: opts?.author || { name: 'Developer', kind: 'human' },
    timestamp: now,
    snapshot: cloneGraph(merged)
  };
  repo.commits[mergeCommit.id] = mergeCommit;
  repo.branches[repo.activeBranch].headCommitId = mergeCommit.id;
  repo.stagedGraph = null;

  return {
    ok: true,
    mergedGraph: merged,
    conflicts: [],
    commit: mergeCommit,
    summary: `Merged '${sourceBranch}' into '${repo.activeBranch}' (${mergeCommit.shortId}).`
  };
}

export function revertCommitToGraph(
  repo: VcsRepositoryState,
  commitId: string,
  workingGraph: SpecGraph
): SpecGraph | null {
  const commit = repo.commits[commitId];
  if (!commit) return null;
  const parent = commit.parentIds[0] ? repo.commits[commit.parentIds[0]] : null;
  if (!parent) return cloneGraph(commit.snapshot);
  const commitDiff = diffSpecGraphs(parent.snapshot, commit.snapshot);
  const hunks = diffToHunks(commitDiff, false);
  let next = cloneGraph(workingGraph);
  for (const h of hunks) {
    next = applySingleHunkToGraph(next, h, 'revert');
  }
  return next;
}

export function serializeVcsRepository(repo: VcsRepositoryState): string {
  return JSON.stringify(repo, null, 2);
}

export function parseVcsRepository(raw: string): VcsRepositoryState | null {
  try {
    const parsed = JSON.parse(raw) as VcsRepositoryState;
    if (!parsed || parsed.version !== 1 || !parsed.branches || !parsed.commits) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createSolutionSummaryForVcs(solution: LeanUISolution): string {
  const projCount = solution.projects.length;
  const modCount = solution.projects.reduce((s, p) => s + p.modules.length, 0);
  return `${solution.name} (${projCount} projects, ${modCount} modules)`;
}
