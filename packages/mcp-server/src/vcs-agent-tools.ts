import {
  defaultCodegenRegistry,
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs
} from '@leanui/codegen';
import {
  applyAgentChangeSet,
  buildAgentContextEnvelope,
  checkoutBranch,
  cloneGraph,
  commitChanges,
  computeLineDiff,
  computeWorkingTreeStatus,
  createAgentChangeSet,
  createBranch,
  createVcsRepository,
  executeBuiltInAgentCommand,
  formatUnifiedPatch,
  getCommitHistory,
  mergeBranch,
  rejectAgentChangeSet,
  stageAllChanges,
  stageHunk,
  unstageHunk,
  type AgentChangeSet,
  type LeanUISolution,
  type SpecGraph,
  type VcsRepositoryState
} from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import { toolJsonResult, type McpToolCallResult, type McpToolDefinition } from './protocol.js';

export const VCS_AGENT_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_vcs_status',
    description:
      'Inspect LeanUI built-in Revision Control (VCS) status: active branch, HEAD commit, staged/unstaged semantic graph hunks, and formal proof impact.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'leanui_vcs_diff',
    description:
      'Compute semantic graph diff (nodes, properties, wires, formal proofs) and line-by-line generated code diff for ANY of the 45 LeanUI codegen targets (Lean 4, Raw LLVM IR, HTML, React TSX, Vue, Angular, Svelte, Solid, Next.js, Flutter, SwiftUI, .NET C#/VB.NET, Delphi, Tcl/Tk, TUI, Systems, etc.) plus Git-compatible unified .patch.',
    inputSchema: {
      type: 'object',
      properties: {
        baseCommitId: { type: 'string', description: 'Optional commit ID or branch name to diff against (defaults to HEAD).' },
        target: {
          type: 'string',
          description: 'Generated code target ID or alias (default: lean; pass "all" for the 5 core targets, or any of the 45 registered target IDs such as "llvm_ir", "vue", "flutter", "delphi", "tcltk", "ratatui", "winui").'
        }
      }
    }
  },
  {
    name: 'leanui_vcs_commit',
    description:
      'Stage (all or specific hunk IDs) and commit the active graph snapshot into LeanUI Revision Control with author=agent and verification summary.',
    inputSchema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'Optional conventional commit message (auto-generated from semantic diff if omitted).' },
        stageHunkIds: { type: 'array', items: { type: 'string' }, description: 'Optional specific hunk IDs (e.g. node:st_1) to stage.' },
        unstageHunkIds: { type: 'array', items: { type: 'string' }, description: 'Optional specific hunk IDs to unstage.' },
        amend: { type: 'boolean', description: 'Amend the current branch HEAD commit.' }
      }
    }
  },
  {
    name: 'leanui_vcs_branch',
    description: 'List, create, checkout, or 3-way semantic merge Revision Control branches.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'create', 'checkout', 'merge'], description: 'Branch operation.' },
        name: { type: 'string', description: 'Target branch name for create, checkout, or merge.' },
        checkout: { type: 'boolean', description: 'Checkout immediately after creating a branch.' }
      },
      required: ['action']
    }
  },
  {
    name: 'leanui_vcs_log',
    description: 'Return the commit history DAG for the active or specified branch including verification summaries and agent proposal links.',
    inputSchema: {
      type: 'object',
      properties: {
        branch: { type: 'string', description: 'Optional branch name (defaults to active branch).' },
        limit: { type: 'number', description: 'Maximum commits to return (default 25).' }
      }
    }
  },
  {
    name: 'leanui_agent_context_snapshot',
    description:
      'Capture a structured Bottom-to-Top AgentContextEnvelope of the active LeanUI Solution, module, selection, diagnostics, proof counts, and VCS state.',
    inputSchema: {
      type: 'object',
      properties: {
        stageMode: { type: 'string', description: 'Active IDE stage mode (graph, design, design_split, etc.).' },
        selectedNodeIds: { type: 'array', items: { type: 'string' }, description: 'Currently selected node IDs.' }
      }
    }
  },
  {
    name: 'leanui_agent_propose_changeset',
    description:
      'Create a non-destructive, per-hunk reviewable AgentChangeSet proposal (either from a slash command like /prove, /fix, /design, /add or an explicit proposedGraph) without mutating the live canvas until approved.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Contextual command or intent (e.g. "/prove", "/fix", "/design", "/add button \\"Save\\"").' },
        title: { type: 'string', description: 'Proposal title.' },
        rationale: { type: 'string', description: 'Why this change is proposed.' },
        selectedNodeIds: { type: 'array', items: { type: 'string' } },
        proposedGraph: { type: 'object', description: 'Optional explicit candidate SpecGraph.' }
      }
    }
  },
  {
    name: 'leanui_agent_apply_changeset',
    description:
      'Apply (all or selected hunks) or reject a pending AgentChangeSet proposal, optionally committing a VCS checkpoint.',
    inputSchema: {
      type: 'object',
      properties: {
        changeSetId: { type: 'string', description: 'ID of pending AgentChangeSet (defaults to latest pending).' },
        action: { type: 'string', enum: ['apply', 'reject'], description: 'Accept or reject the proposal.' },
        selectedHunkIds: { type: 'array', items: { type: 'string' }, description: 'Optional subset of hunk IDs for partial apply.' },
        createCheckpoint: { type: 'boolean', description: 'Automatically commit a VCS checkpoint after applying.' }
      },
      required: ['action']
    }
  }
];

export interface VcsAgentMcpContext {
  getGraph: () => SpecGraph;
  setGraph: (g: SpecGraph) => void;
  getSolution: () => LeanUISolution;
  getActiveModuleId: () => string | null;
  syncActiveGraphToSolution: () => void;
  getVcsRepo: () => VcsRepositoryState;
  getChangeSets: () => AgentChangeSet[];
}

function generateTargetCode(graph: SpecGraph, target: string): { fileName: string; code: string } {
  const base = graph.title || 'Spec';
  switch (target) {
    case 'html':
      return { fileName: `${base}.html`, code: generateStandaloneHtml(graph) };
    case 'tsx':
      return { fileName: `${base}.tsx`, code: generateReactTsx(graph) };
    case 'uno':
      return { fileName: `${base}Component.cs`, code: generateUnoReactorCs(graph) };
    case 'ferro':
      return { fileName: `${base}.rs`, code: generateFerroUIRs(graph, { syntax: 'rsx' }) };
    case 'lean':
      return { fileName: `${base}.lean`, code: generateLeanSpec(graph) };
    default: {
      if (defaultCodegenRegistry.has(target)) {
        const plugin = defaultCodegenRegistry.require(target);
        const defaults = defaultCodegenRegistry.getDefaultOptions(plugin.id);
        return {
          fileName: plugin.getFileName(graph, defaults),
          code: defaultCodegenRegistry.generateSingle(plugin.id, graph, defaults)
        };
      }
      return { fileName: `${base}.lean`, code: generateLeanSpec(graph) };
    }
  }
}

export function createInitialMcpVcsRepo(graph: SpecGraph): VcsRepositoryState {
  const diags = verifyGraph(graph).diagnostics;
  const errors = diags.filter((d) => d.severity === 'error').length;
  const warnings = diags.filter((d) => d.severity === 'warning').length;
  return createVcsRepository(graph, {
    branch: 'main',
    message: `chore: initial snapshot (${graph.title})`,
    author: { name: 'LeanUI Studio', kind: 'human' },
    verificationSummary: { errors, warnings, proved: errors === 0 }
  });
}

export async function handleVcsAgentMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: VcsAgentMcpContext
): Promise<McpToolCallResult | null> {
  const repo = ctx.getVcsRepo();
  const working = ctx.getGraph();

  switch (name) {
    case 'leanui_vcs_status': {
      const st = computeWorkingTreeStatus(repo, working);
      return toolJsonResult({
        branch: st.branch,
        head: st.headCommit
          ? { id: st.headCommit.id, shortId: st.headCommit.shortId, message: st.headCommit.message, author: st.headCommit.author }
          : null,
        isDirty: st.isDirty,
        stagedCount: st.stagedCount,
        unstagedCount: st.unstagedCount,
        stagedHunks: st.stagedHunks.map((h) => ({ id: h.id, kind: h.kind, label: h.label, proofImpact: h.proofImpact })),
        unstagedHunks: st.unstagedHunks.map((h) => ({ id: h.id, kind: h.kind, label: h.label, changedFields: h.changedFields, proofImpact: h.proofImpact })),
        proofChanges: st.totalDiff.proofChanges,
        branches: Object.keys(repo.branches),
        stashCount: repo.stashes.length
      });
    }

    case 'leanui_vcs_diff': {
      const target = String(args.target || 'lean');
      const baseRef = args.baseCommitId ? String(args.baseCommitId) : null;
      const st = computeWorkingTreeStatus(repo, working);
      let baseGraph: SpecGraph | null = st.headCommit?.snapshot ?? null;
      if (baseRef) {
        const byCommit = repo.commits[baseRef];
        const byBranch = repo.branches[baseRef] ? repo.commits[repo.branches[baseRef].headCommitId] : null;
        if (byCommit) baseGraph = byCommit.snapshot;
        else if (byBranch) baseGraph = byBranch.snapshot;
      }
      if (!baseGraph) baseGraph = { title: working.title, nodes: [], edges: [] };

      if (target === 'all') {
        const targets = ['lean', 'html', 'tsx', 'uno', 'ferro'] as const;
        const perTarget = targets.map((t) => {
          const b = generateTargetCode(baseGraph!, t);
          const a = generateTargetCode(working, t);
          const ld = computeLineDiff(b.code, a.code);
          const p = formatUnifiedPatch(a.fileName, b.code, a.code);
          return {
            target: t,
            fileName: a.fileName,
            addedLines: ld.addedCount,
            removedLines: ld.removedCount,
            hasChanges: ld.hasChanges,
            hunkCount: ld.hunks.length,
            patch: p
          };
        });
        const combinedPatch = perTarget
          .filter((x) => x.patch)
          .map((x) => x.patch)
          .join('\n');
        return toolJsonResult({
          branch: st.branch,
          hasGraphChanges: st.totalDiff.hasChanges,
          graphSummary: {
            addedNodes: st.totalDiff.addedNodes.map((n) => ({ id: n.id, name: n.name, kind: n.kind })),
            modifiedNodes: st.totalDiff.modifiedNodes.map((m) => ({ id: m.id, name: m.name, kind: m.kind, changedFields: m.changedFields })),
            removedNodes: st.totalDiff.removedNodes.map((n) => ({ id: n.id, name: n.name, kind: n.kind })),
            addedEdges: st.totalDiff.addedEdges.length,
            removedEdges: st.totalDiff.removedEdges.length,
            proofChanges: st.totalDiff.proofChanges
          },
          codeTarget: 'all',
          allTargets: perTarget.map(({ patch: _p, ...summary }) => summary),
          combinedPatch
        });
      }

      const beforeCode = generateTargetCode(baseGraph, target);
      const afterCode = generateTargetCode(working, target);
      const lineDiff = computeLineDiff(beforeCode.code, afterCode.code);
      const patch = formatUnifiedPatch(afterCode.fileName, beforeCode.code, afterCode.code);

      return toolJsonResult({
        branch: st.branch,
        hasGraphChanges: st.totalDiff.hasChanges,
        graphSummary: {
          addedNodes: st.totalDiff.addedNodes.map((n) => ({ id: n.id, name: n.name, kind: n.kind })),
          modifiedNodes: st.totalDiff.modifiedNodes.map((m) => ({ id: m.id, name: m.name, kind: m.kind, changedFields: m.changedFields })),
          removedNodes: st.totalDiff.removedNodes.map((n) => ({ id: n.id, name: n.name, kind: n.kind })),
          addedEdges: st.totalDiff.addedEdges.length,
          removedEdges: st.totalDiff.removedEdges.length,
          proofChanges: st.totalDiff.proofChanges
        },
        codeTarget: target,
        codeDiff: {
          fileName: afterCode.fileName,
          addedLines: lineDiff.addedCount,
          removedLines: lineDiff.removedCount,
          hasChanges: lineDiff.hasChanges,
          patch
        }
      });
    }

    case 'leanui_vcs_commit': {
      const stageIds = Array.isArray(args.stageHunkIds) ? args.stageHunkIds.map(String) : [];
      const unstageIds = Array.isArray(args.unstageHunkIds) ? args.unstageHunkIds.map(String) : [];
      for (const hid of stageIds) stageHunk(repo, working, hid);
      for (const hid of unstageIds) unstageHunk(repo, working, hid);
      if (stageIds.length === 0 && unstageIds.length === 0) {
        stageAllChanges(repo, working);
      }
      const ver = verifyGraph(working).diagnostics;
      const errors = ver.filter((d) => d.severity === 'error').length;
      const warnings = ver.filter((d) => d.severity === 'warning').length;
      const res = commitChanges(repo, working, {
        message: typeof args.message === 'string' ? args.message : undefined,
        amend: Boolean(args.amend),
        author: { name: 'MCP Agent', kind: 'agent', agentId: 'mcp-server' },
        verificationSummary: { errors, warnings, proved: errors === 0 }
      });
      if (!res.ok) return toolJsonResult({ ok: false, error: res.error }, true);
      return toolJsonResult({
        ok: true,
        commit: {
          id: res.commit!.id,
          shortId: res.commit!.shortId,
          branch: res.commit!.branch,
          message: res.commit!.message,
          verificationSummary: res.commit!.verificationSummary
        }
      });
    }

    case 'leanui_vcs_branch': {
      const action = String(args.action || 'list');
      const nameArg = typeof args.name === 'string' ? args.name : '';
      if (action === 'list') {
        return toolJsonResult({
          activeBranch: repo.activeBranch,
          branches: Object.values(repo.branches).map((b) => ({
            name: b.name,
            headShortId: repo.commits[b.headCommitId]?.shortId || null,
            headMessage: repo.commits[b.headCommitId]?.message || ''
          }))
        });
      }
      if (action === 'create') {
        const res = createBranch(repo, nameArg, { checkout: Boolean(args.checkout) });
        if (!res.ok) return toolJsonResult(res, true);
        return toolJsonResult({ ok: true, activeBranch: repo.activeBranch, created: nameArg });
      }
      if (action === 'checkout') {
        const res = checkoutBranch(repo, nameArg);
        if (!res.ok || !res.snapshot) return toolJsonResult({ ok: false, error: res.error }, true);
        ctx.setGraph(res.snapshot);
        ctx.syncActiveGraphToSolution();
        return toolJsonResult({ ok: true, activeBranch: repo.activeBranch, nodeCount: res.snapshot.nodes.length });
      }
      if (action === 'merge') {
        const res = mergeBranch(repo, nameArg, { author: { name: 'MCP Agent', kind: 'agent', agentId: 'mcp-server' } });
        if (res.ok) {
          ctx.setGraph(res.mergedGraph);
          ctx.syncActiveGraphToSolution();
        }
        return toolJsonResult({
          ok: res.ok,
          summary: res.summary,
          conflicts: res.conflicts.map((c) => ({ id: c.id, label: c.label, reason: c.reason })),
          commitShortId: res.commit?.shortId ?? null
        });
      }
      return toolJsonResult({ error: `Unsupported branch action '${action}'` }, true);
    }

    case 'leanui_vcs_log': {
      const branch = typeof args.branch === 'string' ? args.branch : repo.activeBranch;
      const limit = typeof args.limit === 'number' ? Math.max(1, Math.min(100, args.limit)) : 25;
      const history = getCommitHistory(repo, branch, limit);
      return toolJsonResult({
        branch,
        commits: history.map((c) => ({
          id: c.id,
          shortId: c.shortId,
          parentIds: c.parentIds.map((p) => p.slice(0, 7)),
          message: c.message,
          author: c.author,
          timestamp: c.timestamp,
          nodeCount: c.snapshot.nodes.length,
          verificationSummary: c.verificationSummary,
          agentProposalId: c.agentProposalId
        }))
      });
    }

    case 'leanui_agent_context_snapshot': {
      const sol = ctx.getSolution();
      const diags = verifyGraph(working).diagnostics;
      const env = buildAgentContextEnvelope({
        solutionName: sol.name,
        moduleId: ctx.getActiveModuleId() || 'active',
        moduleName: working.title,
        stageMode: typeof args.stageMode === 'string' ? args.stageMode : 'graph',
        graph: working,
        selectedNodeIds: Array.isArray(args.selectedNodeIds) ? args.selectedNodeIds.map(String) : [],
        diagnostics: diags,
        vcsRepo: repo
      });
      return toolJsonResult({ ...env });
    }

    case 'leanui_agent_propose_changeset': {
      const sol = ctx.getSolution();
      const diags = verifyGraph(working).diagnostics;
      const selIds = Array.isArray(args.selectedNodeIds) ? args.selectedNodeIds.map(String) : [];
      const env = buildAgentContextEnvelope({
        solutionName: sol.name,
        moduleId: ctx.getActiveModuleId() || 'active',
        moduleName: working.title,
        stageMode: 'graph',
        graph: working,
        selectedNodeIds: selIds,
        diagnostics: diags,
        vcsRepo: repo
      });

      let cs: AgentChangeSet | undefined;
      if (args.proposedGraph && typeof args.proposedGraph === 'object') {
        cs = createAgentChangeSet(working, cloneGraph(args.proposedGraph as SpecGraph), {
          title: typeof args.title === 'string' ? args.title : 'MCP Agent Proposal',
          summary: typeof args.command === 'string' ? args.command : 'Proposed structural graph update',
          rationale: typeof args.rationale === 'string' ? args.rationale : 'Generated via leanui_agent_propose_changeset',
          command: typeof args.command === 'string' ? args.command : 'propose_changeset',
          actionKind: 'ask',
          authorAgent: 'MCP Agent'
        });
      } else {
        const res = executeBuiltInAgentCommand(String(args.command || '/fix'), env, working, repo);
        cs = res.changeSet;
        if (!cs) {
          return toolJsonResult({ ok: res.ok, message: res.message, markdownReport: res.markdownReport });
        }
      }
      ctx.getChangeSets().unshift(cs);
      return toolJsonResult({
        ok: true,
        changeSet: {
          id: cs.id,
          title: cs.title,
          summary: cs.summary,
          status: cs.status,
          affectedNodeIds: cs.affectedNodeIds,
          hunks: cs.hunks.map((h) => ({ id: h.id, kind: h.kind, label: h.label, proofImpact: h.proofImpact }))
        }
      });
    }

    case 'leanui_agent_apply_changeset': {
      const action = String(args.action || 'apply');
      const list = ctx.getChangeSets();
      const target = args.changeSetId
        ? list.find((c) => c.id === String(args.changeSetId))
        : list.find((c) => c.status === 'pending' || c.status === 'partial');
      if (!target) {
        return toolJsonResult({ ok: false, error: 'No matching pending AgentChangeSet found.' }, true);
      }
      if (action === 'reject') {
        rejectAgentChangeSet(target);
        return toolJsonResult({ ok: true, id: target.id, status: target.status });
      }
      const selectedHunkIds = Array.isArray(args.selectedHunkIds) ? args.selectedHunkIds.map(String) : undefined;
      const applied = applyAgentChangeSet(working, target, { selectedHunkIds });
      ctx.setGraph(applied.nextGraph);
      ctx.syncActiveGraphToSolution();
      let commitShortId: string | null = null;
      if (args.createCheckpoint) {
        const ver = verifyGraph(applied.nextGraph).diagnostics;
        const errors = ver.filter((d) => d.severity === 'error').length;
        const warnings = ver.filter((d) => d.severity === 'warning').length;
        const cRes = commitChanges(repo, applied.nextGraph, {
          message: `agent: ${target.title}`,
          author: { name: target.authorAgent, kind: 'agent', agentId: 'mcp-server' },
          agentProposalId: target.id,
          verificationSummary: { errors, warnings, proved: errors === 0 }
        });
        if (cRes.ok && cRes.commit) {
          target.vcsCommitId = cRes.commit.id;
          commitShortId = cRes.commit.shortId;
        }
      }
      return toolJsonResult({
        ok: true,
        id: target.id,
        status: applied.status,
        appliedHunks: applied.appliedCount,
        commitShortId
      });
    }

    default:
      return null;
  }
}
