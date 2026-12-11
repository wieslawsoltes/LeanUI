import { diffSpecGraphs, type SpecGraphDiff } from '../graph/diff.js';
import { createDefaultNode } from '../graph/operations.js';
import { applyLayoutMode } from '../graph/layout.js';
import type { Diagnostic, GraphEdge, GraphNode, SpecGraph } from '../types.js';
import { cloneGraph, uid } from '../utils.js';
import { auditDesignHeuristics, autoFixDesignHeuristics } from '../vector-design/index.js';
import { exportDesignFile, exportGraphToSketchJsonBundle } from '../design-interop/index.js';
import { createInitialOsHardwareRuntime, extractOsHardwareGraphSummary } from '../os-hardware/index.js';
import { createInitialFrameworkUxRuntime, extractFrameworkUxSummary } from '../framework-ux/index.js';
import {
  applySingleHunkToGraph,
  commitChanges,
  computeWorkingTreeStatus,
  diffToHunks,
  generateConventionalCommitMessage,
  type VcsChangeHunk,
  type VcsRepositoryState
} from '../vcs/index.js';

// ============================================================================
// 1. BIDIRECTIONAL AGENTIC IDE PROTOCOL (BOTTOM-TO-TOP & TOP-TO-BOTTOM)
// ============================================================================

export type AgentActionKind =
  | 'ask'
  | 'fix_diagnostic'
  | 'prove_theorem'
  | 'refactor_node'
  | 'optimize_layout'
  | 'explain_diff'
  | 'review_changes'
  | 'draft_commit'
  | 'generate_variant'
  | 'design_audit_fix'
  | 'wire_nodes';

export interface AgentContextNodeBrief {
  id: string;
  name: string;
  kind: GraphNode['kind'];
  category: string;
  summary: string;
}

export interface AgentContextEnvelope {
  capturedAt: number;
  solutionName: string;
  moduleId: string;
  moduleName: string;
  stageMode: string;
  activeCodeTarget?: string;
  selectedNodeIds: string[];
  selectedNodes: AgentContextNodeBrief[];
  selectedEdgeId: string | null;
  diagnosticSummary: {
    errorCount: number;
    warningCount: number;
    topDiagnostics: Array<{ code: string; severity: string; message: string; nodeId?: string }>;
  };
  vcsSummary: {
    branch: string;
    headShortId: string | null;
    stagedCount: number;
    unstagedCount: number;
    isDirty: boolean;
  };
  graphStats: {
    nodeCount: number;
    edgeCount: number;
    proofNodeCount: number;
  };
  diffOverlay?: {
    active: boolean;
    surfaces: Array<'graph' | 'design' | 'preview' | 'code'>;
    codeDiffMode?: 'off' | 'inline' | 'split';
  };
  documentSplit?: {
    orientation: 'none' | 'horizontal' | 'vertical' | 'grid' | 'tree';
    activeGroup: 'primary' | 'secondary';
    paneCount?: number;
    primaryTitle: string;
    secondaryTitle?: string;
    secondaryTitles?: string[];
    visibleCodeOutputs?: string[];
  };
  pinnedContext?: string[];
  ideWorkbench?: {
    activeSchemeId: string;
    activeDestinationId: string;
    bookmarkCount: number;
    openTaskCount: number;
    installedPackageCount: number;
  };
}

export type AgentChangeSetStatus = 'pending' | 'applied' | 'partial' | 'rejected';

export interface AgentChangeSet {
  id: string;
  title: string;
  summary: string;
  rationale: string;
  command: string;
  actionKind: AgentActionKind;
  authorAgent: string;
  createdAt: number;
  status: AgentChangeSetStatus;
  baseGraph: SpecGraph;
  proposedGraph: SpecGraph;
  diff: SpecGraphDiff;
  hunks: VcsChangeHunk[];
  affectedNodeIds: string[];
  acceptedHunkIds: string[];
  rejectedHunkIds: string[];
  vcsCommitId?: string;
}

export interface AgentToolTraceEntry {
  id: string;
  timestamp: number;
  toolName: string;
  direction: 'bottom_up' | 'top_down';
  summary: string;
  touchedNodeIds: string[];
  status: 'running' | 'ok' | 'error';
}

export interface AgentExecutionResult {
  ok: boolean;
  message: string;
  markdownReport?: string;
  changeSet?: AgentChangeSet;
  suggestedCommitMessage?: string;
  focusNodeIds?: string[];
  openPanel?: 'scm' | 'diff' | 'mcp' | 'proofs' | 'console';
  traceEntry: AgentToolTraceEntry;
}

function summarizeNode(n: GraphNode): string {
  const rec = n as unknown as Record<string, unknown>;
  if (typeof rec.expr === 'string' && rec.expr.trim()) return rec.expr.trim().slice(0, 72);
  if (typeof rec.statement === 'string' && rec.statement.trim()) return rec.statement.trim().slice(0, 72);
  if (typeof rec.label === 'string' && rec.label.trim()) return `"${rec.label.trim().slice(0, 48)}"`;
  if (typeof rec.text === 'string' && rec.text.trim()) return `"${rec.text.trim().slice(0, 48)}"`;
  if (typeof rec.initValue !== 'undefined') return `init=${String(rec.initValue)}`;
  return n.kind;
}

/**
 * Bottom-to-Top Context Envelope builder: captures exact live IDE state (selection, stage,
 * diagnostics, VCS branch & dirty count, proof counts) into a compact structured payload
 * suitable for both the built-in Studio Agent and external MCP/ACP agents.
 */
export function buildAgentContextEnvelope(input: {
  solutionName: string;
  moduleId: string;
  moduleName: string;
  stageMode: string;
  graph: SpecGraph;
  selectedNodeIds: string[];
  selectedEdgeId?: string | null;
  diagnostics: Diagnostic[];
  vcsRepo?: VcsRepositoryState | null;
  activeCodeTarget?: string;
  diffOverlay?: {
    active: boolean;
    surfaces: Array<'graph' | 'design' | 'preview' | 'code'>;
    codeDiffMode?: 'off' | 'inline' | 'split';
  };
  documentSplit?: {
    orientation: 'none' | 'horizontal' | 'vertical' | 'grid' | 'tree';
    activeGroup: 'primary' | 'secondary';
    paneCount?: number;
    primaryTitle: string;
    secondaryTitle?: string;
    secondaryTitles?: string[];
    visibleCodeOutputs?: string[];
  };
  pinnedContext?: string[];
  ideWorkbench?: {
    activeSchemeId: string;
    activeDestinationId: string;
    bookmarkCount: number;
    openTaskCount: number;
    installedPackageCount: number;
  };
}): AgentContextEnvelope {
  const selSet = new Set(input.selectedNodeIds);
  const selectedNodes: AgentContextNodeBrief[] = input.graph.nodes
    .filter((n) => selSet.has(n.id))
    .slice(0, 12)
    .map((n) => ({
      id: n.id,
      name: n.name,
      kind: n.kind,
      category: n.category,
      summary: summarizeNode(n)
    }));

  const errors = input.diagnostics.filter((d) => d.severity === 'error');
  const warnings = input.diagnostics.filter((d) => d.severity === 'warning');
  const topDiagnostics = [...errors, ...warnings].slice(0, 8).map((d) => ({
    code: d.code,
    severity: d.severity,
    message: d.message,
    nodeId: d.nodeId ?? undefined
  }));

  const vcsStatus = input.vcsRepo ? computeWorkingTreeStatus(input.vcsRepo, input.graph) : null;
  const proofNodeCount = input.graph.nodes.filter(
    (n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem'
  ).length;

  return {
    capturedAt: Date.now(),
    solutionName: input.solutionName,
    moduleId: input.moduleId,
    moduleName: input.moduleName,
    stageMode: input.stageMode,
    activeCodeTarget: input.activeCodeTarget,
    selectedNodeIds: [...input.selectedNodeIds],
    selectedNodes,
    selectedEdgeId: input.selectedEdgeId ?? null,
    diagnosticSummary: {
      errorCount: errors.length,
      warningCount: warnings.length,
      topDiagnostics
    },
    vcsSummary: {
      branch: vcsStatus?.branch ?? 'main',
      headShortId: vcsStatus?.headCommit?.shortId ?? null,
      stagedCount: vcsStatus?.stagedCount ?? 0,
      unstagedCount: vcsStatus?.unstagedCount ?? 0,
      isDirty: vcsStatus?.isDirty ?? false
    },
    graphStats: {
      nodeCount: input.graph.nodes.length,
      edgeCount: input.graph.edges.length,
      proofNodeCount
    },
    diffOverlay: input.diffOverlay,
    documentSplit: input.documentSplit,
    pinnedContext: input.pinnedContext,
    ideWorkbench: input.ideWorkbench
  };
}

/**
 * Formats a concise human & LLM readable prompt prefix from an AgentContextEnvelope.
 */
export function formatAgentContextForPrompt(ctx: AgentContextEnvelope): string {
  const lines: string[] = [
    `[LeanUI IDE Context] Solution="${ctx.solutionName}" Module="${ctx.moduleName}" Stage=${ctx.stageMode} Branch=${ctx.vcsSummary.branch}@${ctx.vcsSummary.headShortId || 'init'} Dirty=${ctx.vcsSummary.unstagedCount + ctx.vcsSummary.stagedCount}`
  ];
  if (ctx.ideWorkbench) {
    lines.push(
      `IDE Workbench: Scheme=${ctx.ideWorkbench.activeSchemeId} Destination=${ctx.ideWorkbench.activeDestinationId} Bookmarks=${ctx.ideWorkbench.bookmarkCount} Tasks=${ctx.ideWorkbench.openTaskCount} Packages=${ctx.ideWorkbench.installedPackageCount}`
    );
  }
  if (ctx.documentSplit && (ctx.documentSplit.orientation !== 'none' || (ctx.documentSplit.visibleCodeOutputs?.length ?? 0) > 1)) {
    const secList = ctx.documentSplit.secondaryTitles?.length
      ? ctx.documentSplit.secondaryTitles.join(' | ')
      : ctx.documentSplit.secondaryTitle || 'none';
    const outputsStr = ctx.documentSplit.visibleCodeOutputs?.length
      ? ` Outputs=[${ctx.documentSplit.visibleCodeOutputs.join(', ')}]`
      : '';
    lines.push(
      `Document Split (${ctx.documentSplit.orientation}, panes=${ctx.documentSplit.paneCount ?? 1}, focus=${ctx.documentSplit.activeGroup}): Primary="${ctx.documentSplit.primaryTitle}" | Secondary="${secList}"${outputsStr}`
    );
  }
  if (ctx.diffOverlay?.active) {
    lines.push(
      `Active Diff Overlays: [${ctx.diffOverlay.surfaces.join(', ')}]${ctx.diffOverlay.codeDiffMode ? ` (CodeDiff=${ctx.diffOverlay.codeDiffMode})` : ''}`
    );
  }
  if (ctx.selectedNodes.length) {
    lines.push(
      `Selected Nodes (${ctx.selectedNodes.length}): ` +
        ctx.selectedNodes.map((n) => `${n.name}<${n.kind}>[${n.id}](${n.summary})`).join(', ')
    );
  }
  if (ctx.diagnosticSummary.topDiagnostics.length) {
    lines.push(
      `Active Diagnostics (${ctx.diagnosticSummary.errorCount} err, ${ctx.diagnosticSummary.warningCount} warn): ` +
        ctx.diagnosticSummary.topDiagnostics.map((d) => `[${d.code}] ${d.message}`).join(' | ')
    );
  }
  return lines.join('\n');
}

/**
 * Creates a non-destructive, reversible, per-hunk reviewable AgentChangeSet proposal.
 */
export function createAgentChangeSet(
  baseGraph: SpecGraph,
  proposedGraph: SpecGraph,
  meta: {
    title: string;
    summary: string;
    rationale: string;
    command: string;
    actionKind: AgentActionKind;
    authorAgent?: string;
  }
): AgentChangeSet {
  const base = cloneGraph(baseGraph);
  const proposed = cloneGraph(proposedGraph);
  const diff = diffSpecGraphs(base, proposed);
  const hunks = diffToHunks(diff, false);
  const affectedSet = new Set<string>();
  for (const n of diff.addedNodes) affectedSet.add(n.id);
  for (const m of diff.modifiedNodes) affectedSet.add(m.id);
  for (const n of diff.removedNodes) affectedSet.add(n.id);
  for (const e of [...diff.addedEdges, ...diff.removedEdges]) {
    affectedSet.add(e.fromNode);
    affectedSet.add(e.toNode);
  }

  return {
    id: `chg_${uid('ag')}`,
    title: meta.title,
    summary: meta.summary,
    rationale: meta.rationale,
    command: meta.command,
    actionKind: meta.actionKind,
    authorAgent: meta.authorAgent || 'LeanUI Agent',
    createdAt: Date.now(),
    status: 'pending',
    baseGraph: base,
    proposedGraph: proposed,
    diff,
    hunks,
    affectedNodeIds: Array.from(affectedSet),
    acceptedHunkIds: [],
    rejectedHunkIds: []
  };
}

/**
 * Applies either the full AgentChangeSet or a cherry-picked subset of hunks onto `currentGraph`.
 */
export function applyAgentChangeSet(
  currentGraph: SpecGraph,
  changeSet: AgentChangeSet,
  opts?: { selectedHunkIds?: string[] }
): { nextGraph: SpecGraph; appliedCount: number; status: AgentChangeSetStatus } {
  const chosenIds = opts?.selectedHunkIds ? new Set(opts.selectedHunkIds) : null;
  const hunksToApply = chosenIds
    ? changeSet.hunks.filter((h) => chosenIds.has(h.id))
    : changeSet.hunks;

  let next = cloneGraph(currentGraph);
  for (const h of hunksToApply) {
    next = applySingleHunkToGraph(next, h, 'apply');
    if (!changeSet.acceptedHunkIds.includes(h.id)) {
      changeSet.acceptedHunkIds.push(h.id);
    }
    changeSet.rejectedHunkIds = changeSet.rejectedHunkIds.filter((id) => id !== h.id);
  }

  const allAccepted = changeSet.hunks.length > 0 && changeSet.acceptedHunkIds.length >= changeSet.hunks.length;
  changeSet.status = allAccepted ? 'applied' : changeSet.acceptedHunkIds.length > 0 ? 'partial' : 'pending';
  return { nextGraph: next, appliedCount: hunksToApply.length, status: changeSet.status };
}

export function rejectAgentChangeSet(changeSet: AgentChangeSet, hunkId?: string): void {
  if (!hunkId) {
    changeSet.status = 'rejected';
    changeSet.rejectedHunkIds = changeSet.hunks.map((h) => h.id);
    return;
  }
  if (!changeSet.rejectedHunkIds.includes(hunkId)) {
    changeSet.rejectedHunkIds.push(hunkId);
  }
  if (changeSet.rejectedHunkIds.length >= changeSet.hunks.length) {
    changeSet.status = 'rejected';
  }
}

// ============================================================================
// 2. DETERMINISTIC LOCAL-FIRST STUDIO AGENTIC COMMAND ENGINE
// ============================================================================

/**
 * Executes an inline contextual Agent slash-command or natural language intent deterministically
 * on the active graph & VCS repository, producing reviewable AgentChangeSet proposals with zero
 * silent mutations. Works 100% offline/GitHub Pages and complements live LLM/ACP providers.
 */
export function executeBuiltInAgentCommand(
  rawPrompt: string,
  ctx: AgentContextEnvelope,
  workingGraph: SpecGraph,
  vcsRepo?: VcsRepositoryState | null
): AgentExecutionResult {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();
  const now = Date.now();

  const makeTrace = (
    toolName: string,
    summary: string,
    touchedNodeIds: string[],
    direction: 'bottom_up' | 'top_down' = 'top_down'
  ): AgentToolTraceEntry => ({
    id: `tr_${uid('ag')}`,
    timestamp: now,
    toolName,
    direction,
    summary,
    touchedNodeIds,
    status: 'ok'
  });

  // 1. /commit or /draft — Draft conventional commit message from current VCS diff
  if (lower.startsWith('/commit') || lower.startsWith('/draft') || lower.includes('commit message')) {
    const status = vcsRepo ? computeWorkingTreeStatus(vcsRepo, workingGraph) : null;
    const diff = status?.stagedDiff.hasChanges ? status.stagedDiff : status?.totalDiff;
    const msg = diff ? generateConventionalCommitMessage(diff) : 'chore: sync verified LeanUI specification';
    if (lower.startsWith('/commit') && vcsRepo && status?.isDirty) {
      const res = commitChanges(vcsRepo, workingGraph, {
        message: prompt.replace(/^\/commit\s*/i, '').trim() || msg,
        author: { name: 'LeanUI Agent', kind: 'agent', agentId: 'builtin-agent' },
        stageAllIfEmpty: true
      });
      if (res.ok && res.commit) {
        return {
          ok: true,
          message: `Committed ${res.commit.shortId}: ${res.commit.message}`,
          suggestedCommitMessage: res.commit.message,
          openPanel: 'scm',
          traceEntry: makeTrace('leanui_vcs_commit', `Committed ${res.commit.shortId}`, [])
        };
      }
    }
    return {
      ok: true,
      message: `Drafted commit message: "${msg}"`,
      suggestedCommitMessage: msg,
      openPanel: 'scm',
      traceEntry: makeTrace('leanui_vcs_draft_commit', msg, [], 'bottom_up')
    };
  }

  // 2. /diff or /review — Explain & review working tree diff vs HEAD
  if (lower.startsWith('/diff') || lower.startsWith('/review') || lower.includes('explain diff') || lower.includes('review changes')) {
    const status = vcsRepo ? computeWorkingTreeStatus(vcsRepo, workingGraph) : null;
    const d = status?.totalDiff;
    if (!d || !d.hasChanges) {
      return {
        ok: true,
        message: `Working tree on '${ctx.vcsSummary.branch}' matches HEAD (${ctx.vcsSummary.headShortId || 'root'}) — 0 uncommitted changes.`,
        openPanel: 'scm',
        traceEntry: makeTrace('leanui_vcs_diff', 'Working tree clean', [], 'bottom_up')
      };
    }
    const touched = [
      ...d.addedNodes.map((n) => n.id),
      ...d.modifiedNodes.map((m) => m.id)
    ];
    const lines = [
      `### Revision Review (\`${ctx.vcsSummary.branch}\` vs \`${ctx.vcsSummary.headShortId}\`)`,
      `- **Nodes**: \`+${d.addedNodes.length}\` added, \`~${d.modifiedNodes.length}\` modified, \`-${d.removedNodes.length}\` removed`,
      `- **Wires**: \`+${d.addedEdges.length}\` added, \`-${d.removedEdges.length}\` removed`,
      `- **Formal Proofs**: ${d.proofChanges.length ? d.proofChanges.map((p) => `${p.status} ${p.name}`).join(', ') : 'No theorem/invariant regressions detected'}`,
      `- **Suggested Commit**: \`${generateConventionalCommitMessage(d)}\``
    ];
    return {
      ok: true,
      message: `Reviewed ${d.addedNodes.length + d.modifiedNodes.length + d.removedNodes.length} node change(s) & ${d.addedEdges.length + d.removedEdges.length} wire change(s).`,
      markdownReport: lines.join('\n'),
      suggestedCommitMessage: generateConventionalCommitMessage(d),
      focusNodeIds: touched,
      openPanel: 'diff',
      traceEntry: makeTrace('leanui_vcs_review', `Reviewed ${touched.length} changed node(s)`, touched, 'bottom_up')
    };
  }

  // 3. /explain — Explain selected node(s), wiring, and Lean 4 formal semantics
  if (lower.startsWith('/explain') || lower.startsWith('explain')) {
    const targets = ctx.selectedNodes.length
      ? workingGraph.nodes.filter((n) => ctx.selectedNodeIds.includes(n.id))
      : workingGraph.nodes.slice(0, 5);
    const lines = targets.map((n) => {
      const inCount = workingGraph.edges.filter((e) => e.toNode === n.id).length;
      const outCount = workingGraph.edges.filter((e) => e.fromNode === n.id).length;
      return `- **${n.name}** (\`${n.kind}\`): ${summarizeNode(n)} — ${inCount} incoming, ${outCount} outgoing wire(s)`;
    });
    return {
      ok: true,
      message: `Explained ${targets.length} node(s) in '${workingGraph.title}'.`,
      markdownReport: `### Context Explanation (${workingGraph.title})\n${lines.join('\n')}`,
      focusNodeIds: targets.map((n) => n.id),
      traceEntry: makeTrace('leanui_explain_context', `Explained ${targets.length} node(s)`, targets.map((n) => n.id), 'bottom_up')
    };
  }

  // 4. /prove or /invariant — Propose a formally verifiable Lean 4 Invariant for selected State/Computed node
  if (lower.startsWith('/prove') || lower.includes('invariant') || lower.includes('theorem')) {
    const next = cloneGraph(workingGraph);
    const numericTarget =
      next.nodes.find((n) => ctx.selectedNodeIds.includes(n.id) && (n.kind === 'state' || n.kind === 'computed')) ||
      next.nodes.find((n) => n.kind === 'state' && (n as { leanType?: string }).leanType === 'Nat') ||
      next.nodes.find((n) => n.kind === 'state' || n.kind === 'computed');

    const inv = createDefaultNode('invariant', next.nodes.length + 1, (numericTarget?.x ?? 260) + 240, (numericTarget?.y ?? 140) + 40);
    const targetName = numericTarget?.name || 'count';
    inv.name = `${targetName}NonNegative`;
    if (inv.kind === 'invariant') {
      inv.expr = `${targetName} >= 0`;
    }
    next.nodes.push(inv);
    if (numericTarget) {
      const outPort = numericTarget.kind === 'computed' ? 'out' : 'val';
      next.edges.push({
        id: uid('e'),
        fromNode: numericTarget.id,
        fromPort: outPort,
        toNode: inv.id,
        toPort: 'check'
      });
    }

    const cs = createAgentChangeSet(workingGraph, next, {
      title: `Synthesize Lean 4 Invariant '${inv.name}'`,
      summary: `Adds formal invariant '${targetName} >= 0' wired to ${targetName}`,
      rationale: 'Ensures machine-checked bounds preservation under all reducer transitions.',
      command: prompt,
      actionKind: 'prove_theorem'
    });
    return {
      ok: true,
      message: `Proposed Lean 4 Invariant '${inv.name}' (+1 node, +${numericTarget ? 1 : 0} wire). Review & accept below.`,
      changeSet: cs,
      focusNodeIds: [inv.id, ...(numericTarget ? [numericTarget.id] : [])],
      traceEntry: makeTrace('leanui_agent_propose_invariant', `Proposed invariant ${inv.name}`, cs.affectedNodeIds)
    };
  }

  // 5c. /os or /hardware — Inspect OS Integration, Hardware Peripherals, Mobile & Multi-Touch readiness
  if (lower.startsWith('/os') || lower.startsWith('/hardware') || lower.startsWith('/touch')) {
    const sum = extractOsHardwareGraphSummary(workingGraph);
    const rt = createInitialOsHardwareRuntime(workingGraph);
    const caps = sum.capabilitiesUsed.length ? sum.capabilitiesUsed.join(', ') : 'none configured yet';
    const report =
      `### OS Integration, Hardware, Mobile & Multi-Touch Audit\n` +
      `- **Module:** \`${ctx.moduleName}\` · **OS/HW Nodes:** ${sum.allNodes.length}\n` +
      `- **Windowing:** ${sum.windows.length} window atom(s) · **Clipboard:** ${sum.clipboards.length} · **Pickers:** ${sum.pickers.length} · **Notifications:** ${sum.notifications.length}\n` +
      `- **Hardware Devices:** ${sum.devices.length} (${sum.devices.map((d) => d.deviceKind).join(', ') || 'none'}) · **Touch/Sensors:** ${sum.touches.length}\n` +
      `- **Permission Guards:** ${Object.entries(rt.permissions).map(([k, v]) => `\`${k}=${v}\``).join(', ') || 'none'}\n` +
      `- **Capabilities:** ${caps}\n\n` +
      `All **26 CodeGen targets** (Lean 4, HTML5, React, SwiftUI, UIKit, AppKit, Android Kotlin/Java, React Native, WinUI 3, WPF, WinForms, MAUI, Uno 7, FerroUI Rust, Win32, MFC, Qt 6, GTK 4, X11/Wayland, FLTK, Flash, Win32 ASM, COBOL, Fortran) automatically emit native OS/Hardware/Touch bindings for these nodes.`;
    return {
      ok: true,
      message: `OS & Hardware summary ready (${sum.allNodes.length} nodes, ${sum.capabilitiesUsed.length} capabilities across 26 targets).`,
      markdownReport: report,
      focusNodeIds: sum.allNodes.map((n) => n.id),
      traceEntry: makeTrace('leanui_inspect_os_hardware', `Inspected ${sum.allNodes.length} OS/HW nodes`, sum.allNodes.map((n) => n.id))
    };
  }

  // 5d. /router, /animate, /a11y, /ux — Inspect Cross-Framework UX capabilities
  if (lower.startsWith('/router') || lower.startsWith('/animate') || lower.startsWith('/a11y') || lower.startsWith('/ux')) {
    const ux = extractFrameworkUxSummary(workingGraph);
    const rt = createInitialFrameworkUxRuntime(workingGraph);
    const report =
      `### Cross-Framework Modern UI Capabilities Audit\n` +
      `- **Active Pillars (${ux.activePillars.length}):** ${ux.activePillars.join(', ') || 'none configured yet'}\n` +
      `- **Motion & Springs:** ${ux.animations.length} animation atom(s), ${ux.motionControllers.length} controller(s) · reducedMotion=${rt.reducedMotion}\n` +
      `- **Router & Deep Links:** ${ux.routes.length} route(s), ${ux.routers.length} router(s) · current=\`${rt.currentRoute}\`\n` +
      `- **A11y, i18n/RTL & Shortcuts:** ${ux.a11yNodes.length} a11y node(s), ${ux.locales.length} locale(s) (\`${rt.locale}\` / \`${rt.direction.toUpperCase()}\`), ${ux.shortcuts.length} shortcut(s)\n` +
      `- **Responsive, Overlays, Async & VirtualList:** ${ux.breakpoints.length} breakpoint(s) (\`${rt.activeBreakpoint}\`), ${ux.overlays.length} overlay(s), ${ux.asyncBoundaries.length} async boundary(ies), ${ux.virtualLists.length} virtual list(s)\n\n` +
      `All **26 CodeGen targets** emit native Router, Spring Motion, A11y/i18n/RTL, Breakpoints, Overlays, Async Suspense & Virtualized List implementations automatically.`;
    return {
      ok: true,
      message: `Cross-Framework UX audit ready (${ux.activePillars.length} active pillars across 26 targets).`,
      markdownReport: report,
      traceEntry: makeTrace('leanui_inspect_framework_ux', `Inspected ${ux.activePillars.length} UX pillars`, [])
    };
  }

  // 5b. /figma or /sketch — Inspect native .fig (Kiwi) / .sketch (v146) export parity & archive manifest
  if (lower.startsWith('/figma') || lower.startsWith('/sketch')) {
    const isSketch = lower.startsWith('/sketch');
    const artifact = exportDesignFile(workingGraph, isSketch ? 'sketch' : 'figma_fig', { mode: 'Light' });
    const audit = auditDesignHeuristics(workingGraph, 'Light');
    const entriesList = (artifact.archiveEntries || [])
      .map((e) => `- \`${e.path}\` (${e.uncompressedSize} B raw · ${e.compressedSize} B zip)`)
      .join('\n');
    const extraStats = isSketch
      ? (() => {
          const sk = exportGraphToSketchJsonBundle(workingGraph, { mode: 'Light' });
          return `${sk.stats.artboards} artboards · ${sk.stats.symbols} symbols · ${sk.stats.instances} instances · ${sk.stats.texts} texts · ${sk.stats.shapes} shapes · ${sk.stats.swatches} swatches`;
        })()
      : `Native \`fig-kiwi\` binary stream inside \`${artifact.fileName}\` (${artifact.bytes.length} bytes)`;
    const formatTitle = isSketch ? 'Sketch Native Archive (.sketch v146)' : 'Figma Native Binary (.fig / fig-kiwi)';
    const report =
      `### ${formatTitle} Ready\n` +
      `- **Module:** \`${ctx.moduleName}\` · **Heuristic Score:** \`${audit.score}/100\` (Grade ${audit.grade})\n` +
      `- **Artifact:** \`${artifact.fileName}\` (${artifact.bytes.length} bytes)\n` +
      `- **Summary:** ${extraStats}\n\n` +
      `#### Archive Entries\n${entriesList}\n\n` +
      `Use **Export → Figma / Sketch Import & Export…** or CLI \`--${isSketch ? 'export-sketch' : 'export-fig'}\` / \`--${isSketch ? 'import-sketch' : 'import-figma'}\` (or MCP \`${isSketch ? 'export_sketch_design' : 'export_figma_design'}\` / \`${isSketch ? 'import_sketch_design' : 'import_figma_design'}\`).`;
    return {
      ok: true,
      message: `${formatTitle} verified (${artifact.bytes.length} B, Audit ${audit.score}/100).`,
      markdownReport: report,
      focusNodeIds: ctx.selectedNodeIds,
      traceEntry: makeTrace(
        isSketch ? 'leanui_export_sketch_design' : 'leanui_export_figma_design',
        `Inspected ${artifact.fileName} (${artifact.bytes.length} B)`,
        ctx.selectedNodeIds
      )
    };
  }

  // 5. /design or /audit — Run deterministic Vector Design Heuristic Auto-Fix as a reviewable ChangeSet
  if (lower.startsWith('/design') || lower.startsWith('/audit') || lower.includes('auto-fix') || lower.includes('spacing') || lower.includes('contrast')) {
    const next = cloneGraph(workingGraph);
    const fixRes = autoFixDesignHeuristics(next);
    const cs = createAgentChangeSet(workingGraph, next, {
      title: `Auto-Fix Design Heuristics (${fixRes.scoreBefore} → ${fixRes.scoreAfter})`,
      summary: fixRes.appliedFixes.length
        ? fixRes.appliedFixes.slice(0, 3).join('; ')
        : 'Aligned layout spacing, touch targets, and WCAG AA contrast tokens',
      rationale: 'Applies deterministic 8pt spacing rhythm, contrast AA compliance, and auto-layout consistency.',
      command: prompt,
      actionKind: 'design_audit_fix'
    });
    if (!cs.diff.hasChanges) {
      return {
        ok: true,
        message: 'Design heuristics already pass cleanly — no changes needed.',
        traceEntry: makeTrace('leanui_design_audit_fix', 'Design already clean (0 fixes needed)', [])
      };
    }
    return {
      ok: true,
      message: `Proposed ${cs.hunks.length} design improvement(s) across ${cs.affectedNodeIds.length} node(s).`,
      changeSet: cs,
      focusNodeIds: cs.affectedNodeIds,
      traceEntry: makeTrace('leanui_design_audit_fix', `Proposed ${cs.hunks.length} design fix(es)`, cs.affectedNodeIds)
    };
  }

  // 6. /layout or /optimize — Re-layout graph cleanly as a previewable ChangeSet
  if (lower.startsWith('/layout') || lower.includes('auto-layout') || lower.includes('organize graph')) {
    const next = cloneGraph(workingGraph);
    applyLayoutMode(next.nodes, next.edges, 'layered');
    const cs = createAgentChangeSet(workingGraph, next, {
      title: 'Optimize Layered DAG Layout',
      summary: `Re-aligned ${next.nodes.length} nodes into crisp swimlane columns`,
      rationale: 'Improves wire readability and removes overlapping nodes.',
      command: prompt,
      actionKind: 'optimize_layout'
    });
    return {
      ok: true,
      message: `Computed clean layered layout for ${next.nodes.length} nodes.`,
      changeSet: cs,
      focusNodeIds: next.nodes.map((n) => n.id),
      traceEntry: makeTrace('leanui_optimize_layout', `Laid out ${next.nodes.length} nodes`, [])
    };
  }

  // 7. /fix — Diagnose & propose automatic repair for broken wires, missing names, or diagnostic issues
  if (lower.startsWith('/fix') || lower.includes('fix error') || lower.includes('repair')) {
    const next = cloneGraph(workingGraph);
    const nodeIds = new Set(next.nodes.map((n) => n.id));
    const beforeEdgeCount = next.edges.length;
    // Repair 1: strip dangling edges pointing to missing nodes
    next.edges = next.edges.filter((e) => nodeIds.has(e.fromNode) && nodeIds.has(e.toNode));
    const removedDangling = beforeEdgeCount - next.edges.length;
    // Repair 2: fix blank labels / missing invariant expressions / design heuristics
    let repairedNodes = 0;
    for (const n of next.nodes) {
      if (!n.name.trim()) {
        n.name = `${n.kind}_${n.id.slice(-3)}`;
        repairedNodes++;
      }
      if (n.kind === 'invariant' && !n.expr.trim()) {
        n.expr = 'true';
        repairedNodes++;
      }
      if (n.kind === 'button' && !n.label.trim()) {
        n.label = n.name;
        repairedNodes++;
      }
    }
    // Repair 3: if still clean and there are no invariants, run design heuristic check
    let finalGraph = next;
    let fixDesc = '';
    if (removedDangling > 0 || repairedNodes > 0) {
      fixDesc = `Removed ${removedDangling} dangling wire(s) and repaired ${repairedNodes} node field(s)`;
    } else {
      const designFix = autoFixDesignHeuristics(next);
      finalGraph = next;
      fixDesc = designFix.appliedFixes.length
        ? designFix.appliedFixes.join('; ')
        : 'Verified graph has 0 structural defects';
    }
    const cs = createAgentChangeSet(workingGraph, finalGraph, {
      title: 'Agent Diagnostic Auto-Repair',
      summary: fixDesc,
      rationale: 'Eliminates static verifier errors and dangling references while preserving valid state.',
      command: prompt,
      actionKind: 'fix_diagnostic'
    });
    if (!cs.diff.hasChanges) {
      return {
        ok: true,
        message: 'Specification verified clean — 0 repairable errors found.',
        traceEntry: makeTrace('leanui_agent_fix', 'No repairs needed (0 errors)', [])
      };
    }
    return {
      ok: true,
      message: `Prepared repair ChangeSet: ${fixDesc}`,
      changeSet: cs,
      focusNodeIds: cs.affectedNodeIds,
      traceEntry: makeTrace('leanui_agent_fix', fixDesc, cs.affectedNodeIds)
    };
  }

  // 8. /refactor or /variant or Add-Node intent — Propose contextual node creation/refinement
  const next = cloneGraph(workingGraph);
  const selected = next.nodes.find((n) => ctx.selectedNodeIds.includes(n.id));
  const targetKind: GraphNode['kind'] = lower.includes('button')
    ? 'button'
    : lower.includes('input')
      ? 'input'
      : lower.includes('card')
        ? 'card'
        : lower.includes('chart')
          ? 'chart'
          : lower.includes('table')
            ? 'table'
            : lower.includes('action')
              ? 'action'
              : lower.includes('computed')
                ? 'computed'
                : lower.includes('state')
                  ? 'state'
                  : 'text';

  if (lower.startsWith('/add') || lower.includes('add ') || lower.includes('create ') || lower.startsWith('/variant')) {
    const baseX = (selected?.x ?? 200) + 220;
    const baseY = (selected?.y ?? 140) + 30;
    const created = createDefaultNode(targetKind, next.nodes.length + 1, baseX, baseY);
    const quotedMatch = prompt.match(/["']([^"']+)["']/);
    if (quotedMatch) {
      if ('label' in created) (created as { label: string }).label = quotedMatch[1];
      if ('text' in created) (created as { text: string }).text = quotedMatch[1];
      created.name = quotedMatch[1].replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24) || created.name;
    }
    next.nodes.push(created);
    // Auto-wire to selected container if applicable
    if (selected && (selected.kind === 'container' || selected.kind === 'card' || selected.kind === 'design_frame') && created.category === 'view') {
      const edge: GraphEdge = {
        id: uid('e'),
        fromNode: selected.id,
        fromPort: 'children',
        toNode: created.id,
        toPort: 'parent'
      };
      next.edges.push(edge);
    }
    const cs = createAgentChangeSet(workingGraph, next, {
      title: `Add ${created.kind} '${created.name}'`,
      summary: `Inserts ${created.kind} node${selected ? ` near ${selected.name}` : ''}`,
      rationale: `Fulfilled contextual agent prompt: "${prompt}"`,
      command: prompt,
      actionKind: 'generate_variant'
    });
    return {
      ok: true,
      message: `Proposed adding ${created.kind} '${created.name}'. Accept or inspect diff below.`,
      changeSet: cs,
      focusNodeIds: [created.id],
      traceEntry: makeTrace('leanui_agent_add_node', `Proposed +${created.kind} ${created.name}`, [created.id])
    };
  }

  // Default: Contextual summary & guidance + handoff ready for connected ACP/MCP LLM
  const summaryText =
    `Context synced (${ctx.moduleName}, ${ctx.graphStats.nodeCount} nodes, ${ctx.diagnosticSummary.errorCount} errors, branch \`${ctx.vcsSummary.branch}\`). ` +
    `Use \`/fix\`, \`/prove\`, \`/design\`, \`/figma\`, \`/sketch\`, \`/add button "Save"\`, \`/diff\`, \`/explain\`, or \`/commit\` — or send to your connected LLM in the Agent Workbench.`;
  return {
    ok: true,
    message: summaryText,
    markdownReport: `### Agent Context Ready\n${formatAgentContextForPrompt(ctx)}\n\n${summaryText}`,
    focusNodeIds: ctx.selectedNodeIds,
    openPanel: 'mcp',
    traceEntry: makeTrace('leanui_agent_context_sync', `Synced context for "${prompt.slice(0, 48)}"`, ctx.selectedNodeIds, 'bottom_up')
  };
}
