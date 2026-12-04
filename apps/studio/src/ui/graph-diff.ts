import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs
} from '@leanui/codegen';
import {
  PRESETS,
  computeLineDiff,
  computeWorkingTreeStatus,
  diffSpecGraphs,
  diffToHunks,
  discardUnstagedHunk,
  escapeHtml,
  formatUnifiedPatch,
  getCommitHistory,
  stageHunk,
  unstageHunk,
  type AgentChangeSet,
  type GraphNode,
  type PresetKey,
  type SpecGraph,
  type SpecGraphDiff,
  type VcsChangeHunk
} from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { renderIcon, renderNodeKindIcon } from './icons.js';

export type VisualDiffTab = 'graph' | 'nodes' | 'code' | 'proofs';
export type DiffCodeTarget = 'lean' | 'html' | 'tsx' | 'uno' | 'ferro';

let activeDiff: SpecGraphDiff | null = null;
let activeDiffLabel = '';
let activeDiffBaseGraph: SpecGraph | null = null;
let activeDiffHeadGraph: SpecGraph | null = null;
let activeProposalRefId: string | null = null;

export function getActiveSpecDiff(): SpecGraphDiff | null {
  return activeDiff;
}

export function setActiveSpecDiff(
  baseGraph: SpecGraph,
  headGraph: SpecGraph,
  opts?: { label?: string; proposalId?: string | null }
): SpecGraphDiff {
  activeDiffBaseGraph = baseGraph;
  activeDiffHeadGraph = headGraph;
  activeDiff = diffSpecGraphs(baseGraph, headGraph);
  activeDiffLabel = opts?.label || `${baseGraph.title || 'Base'} → ${headGraph.title || 'Working'}`;
  activeProposalRefId = opts?.proposalId ?? null;
  applyCanvasDiffHighlights();
  return activeDiff;
}

/**
 * Synchronizes the live Canvas Visual Diff Overlay whenever working tree changes
 * and `state.vcsDiffOverlayActive` is enabled (or an Agent proposal preview is active).
 */
export function syncLiveCanvasDiffOverlay(state: StudioState, callbacks?: StudioCallbacks): void {
  const proposal = state.agentActiveProposalId
    ? state.agentChangeSets.find((c) => c.id === state.agentActiveProposalId && (c.status === 'pending' || c.status === 'partial'))
    : null;

  if (proposal) {
    setActiveSpecDiff(proposal.baseGraph, proposal.proposedGraph, {
      label: `Agent Proposal: ${proposal.title}`,
      proposalId: proposal.id
    });
    renderCanvasDiffBanner(state, callbacks);
    return;
  }

  if (state.vcsDiffOverlayActive) {
    const working = toSpecGraph(state);
    const st = computeWorkingTreeStatus(state.vcs, working);
    const headSnap = st.headCommit?.snapshot ?? { title: working.title, nodes: [], edges: [] };
    setActiveSpecDiff(headSnap, working, {
      label: `${st.branch}@${st.headCommit?.shortId || 'root'} → Working Tree`,
      proposalId: null
    });
    renderCanvasDiffBanner(state, callbacks);
    return;
  }

  if (!activeDiff) {
    renderCanvasDiffBanner(state, callbacks);
  }
}

/**
 * Paints added (emerald), modified (amber), and ghost-removed (red dashed) visual diff
 * highlights onto the live Graph Canvas & Design Canvas.
 */
export function applyCanvasDiffHighlights(): void {
  const layer = document.getElementById('nodesLayer');
  if (!layer) return;

  // Clean previous ghost removed node overlays
  layer.querySelectorAll('.graph-node-diff-ghost').forEach((g) => g.remove());

  layer.querySelectorAll<HTMLElement>('.graph-node').forEach((card) => {
    card.classList.remove('diff-added', 'diff-modified', 'diff-agent-halo');
    const oldPill = card.querySelector('.node-diff-pill');
    if (oldPill) oldPill.remove();
    const id = card.dataset.nodeId;
    if (!id || !activeDiff) return;
    const st = activeDiff.statusByNodeId[id];
    if (st === 'added') {
      card.classList.add('diff-added');
      if (activeProposalRefId) card.classList.add('diff-agent-halo');
      const pill = document.createElement('span');
      pill.className = 'node-diff-pill added';
      pill.textContent = activeProposalRefId ? '+ AGENT' : '+ ADDED';
      card.appendChild(pill);
    } else if (st === 'modified') {
      card.classList.add('diff-modified');
      if (activeProposalRefId) card.classList.add('diff-agent-halo');
      const mod = activeDiff.modifiedNodes.find((m) => m.id === id);
      const pill = document.createElement('span');
      pill.className = 'node-diff-pill modified';
      pill.textContent = mod ? `~ ${mod.changedFields.slice(0, 2).join(', ')}` : '~ MOD';
      card.appendChild(pill);
    }
  });

  // Render semi-transparent Ghost Removed Nodes right at their original coordinates on canvas!
  if (activeDiff && activeDiff.removedNodes.length > 0) {
    for (const rn of activeDiff.removedNodes) {
      const ghost = document.createElement('div');
      ghost.className = 'graph-node graph-node-diff-ghost';
      ghost.style.left = `${rn.x}px`;
      ghost.style.top = `${rn.y}px`;
      ghost.style.width = `${rn.width || 196}px`;
      ghost.innerHTML = `
        <div class="node-header">
          <div class="node-title-wrap">
            <span class="node-kind-icon-wrap">${renderNodeKindIcon(rn.kind, { size: 12 })}</span>
            <span class="node-name">${escapeHtml(rn.name)}</span>
          </div>
          <span class="node-diff-pill removed">− REMOVED</span>
        </div>
      `;
      layer.appendChild(ghost);
    }
  }
}

export function renderCanvasDiffBanner(state: StudioState, callbacks?: StudioCallbacks): void {
  const banner = document.getElementById('canvasDiffBanner');
  if (!banner) return;
  if (!activeDiff || (!state.vcsDiffOverlayActive && !activeProposalRefId)) {
    banner.hidden = true;
    banner.innerHTML = '';
    return;
  }

  const d = activeDiff;
  const isProposal = Boolean(activeProposalRefId);
  banner.hidden = false;
  banner.innerHTML = `
    <span class="cdb-ico">${renderIcon(isProposal ? 'sparkle' : 'gitCompare', { size: 13 })}</span>
    <span class="cdb-title">${escapeHtml(activeDiffLabel)}</span>
    <span class="cdb-stats">
      <span class="diff-stat-add">+${d.addedNodes.length}</span>
      <span class="diff-stat-mod">~${d.modifiedNodes.length}</span>
      <span class="diff-stat-del">−${d.removedNodes.length}</span>
      <span class="diff-stat-wire">${d.addedEdges.length + d.removedEdges.length}w</span>
    </span>
    <div class="cdb-actions">
      ${
        isProposal
          ? `<button type="button" class="btn btn-sm btn-primary" data-cdb-act="accept-proposal">${renderIcon('check', { size: 11 })} Accept</button>
             <button type="button" class="btn btn-sm" data-cdb-act="reject-proposal">${renderIcon('close', { size: 11 })} Reject</button>`
          : ''
      }
      <button type="button" class="btn btn-sm" data-cdb-act="open-workbench">${renderIcon('gitCompare', { size: 11 })} Visual Diff</button>
      <button type="button" class="btn btn-sm" data-cdb-act="clear" title="Close Diff Overlay">${renderIcon('close', { size: 11 })}</button>
    </div>
  `;

  banner.querySelector<HTMLButtonElement>('[data-cdb-act="open-workbench"]')?.addEventListener('click', () => {
    callbacks?.openVisualDiff?.({ proposalId: activeProposalRefId || undefined });
  });
  banner.querySelector<HTMLButtonElement>('[data-cdb-act="accept-proposal"]')?.addEventListener('click', () => {
    if (activeProposalRefId) callbacks?.applyProposalChangeSet?.(activeProposalRefId);
  });
  banner.querySelector<HTMLButtonElement>('[data-cdb-act="reject-proposal"]')?.addEventListener('click', () => {
    if (activeProposalRefId) callbacks?.rejectProposalChangeSet?.(activeProposalRefId);
  });
  banner.querySelector<HTMLButtonElement>('[data-cdb-act="clear"]')?.addEventListener('click', () => {
    state.vcsDiffOverlayActive = false;
    state.agentActiveProposalId = null;
    clearActiveSpecDiff(callbacks);
  });
}

export function clearActiveSpecDiff(callbacks?: StudioCallbacks): void {
  activeDiff = null;
  activeDiffBaseGraph = null;
  activeDiffHeadGraph = null;
  activeProposalRefId = null;
  applyCanvasDiffHighlights();
  const banner = document.getElementById('canvasDiffBanner');
  if (banner) {
    banner.hidden = true;
    banner.innerHTML = '';
  }
  callbacks?.renderNodes();
  callbacks?.renderScm?.();
}

function generateCodeForTarget(graph: SpecGraph, target: DiffCodeTarget): { fileName: string; code: string } {
  const base = (graph.title || 'Spec').replace(/[^a-zA-Z0-9_]/g, '') || 'Spec';
  switch (target) {
    case 'html':
      return { fileName: `${base}.html`, code: generateStandaloneHtml(graph) };
    case 'tsx':
      return { fileName: `${base}.tsx`, code: generateReactTsx(graph) };
    case 'uno':
      return { fileName: `${base}Component.cs`, code: generateUnoReactorCs(graph) };
    case 'ferro':
      return { fileName: `${base}.rs`, code: generateFerroUIRs(graph, { syntax: 'rsx' }) };
    default:
      return { fileName: `${base}.lean`, code: generateLeanSpec(graph) };
  }
}

/**
 * Renders a crisp interactive SVG Visual Graph Diff showing Added (emerald),
 * Modified (amber), Removed Ghost (red dashed), and Unchanged nodes + wire diffs.
 */
function renderVisualGraphDiffSvg(baseGraph: SpecGraph, headGraph: SpecGraph, diff: SpecGraphDiff): string {
  const allNodes: Array<{ node: GraphNode; status: 'added' | 'modified' | 'removed' | 'unchanged' }> = [];
  const headById = new Map(headGraph.nodes.map((n) => [n.id, n]));
  const baseById = new Map(baseGraph.nodes.map((n) => [n.id, n]));

  for (const n of headGraph.nodes) {
    const st = diff.statusByNodeId[n.id] || 'unchanged';
    allNodes.push({ node: n, status: st });
  }
  for (const rn of diff.removedNodes) {
    allNodes.push({ node: rn, status: 'removed' });
  }

  if (allNodes.length === 0) {
    return `<div class="vdiff-empty">Both graphs are empty.</div>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const nodeW = 164;
  const nodeH = 54;
  for (const { node } of allNodes) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + nodeW);
    maxY = Math.max(maxY, node.y + nodeH);
  }
  const pad = 36;
  const vbX = Math.round(minX - pad);
  const vbY = Math.round(minY - pad);
  const vbW = Math.max(420, Math.round(maxX - minX + pad * 2));
  const vbH = Math.max(240, Math.round(maxY - minY + pad * 2));

  const posOf = (id: string): { x: number; y: number } | null => {
    const n = headById.get(id) || baseById.get(id);
    return n ? { x: n.x, y: n.y } : null;
  };

  const addedEdgeSigs = new Set(diff.addedEdges.map((e) => `${e.fromNode}:${e.fromPort}->${e.toNode}:${e.toPort}`));
  const removedEdgeSigs = new Set(diff.removedEdges.map((e) => `${e.fromNode}:${e.fromPort}->${e.toNode}:${e.toPort}`));
  const combinedEdges = [
    ...headGraph.edges.map((e) => ({
      e,
      st: addedEdgeSigs.has(`${e.fromNode}:${e.fromPort}->${e.toNode}:${e.toPort}`) ? ('added' as const) : ('unchanged' as const)
    })),
    ...diff.removedEdges.map((e) => ({ e, st: 'removed' as const }))
  ];

  const edgeSvg = combinedEdges
    .map(({ e, st }) => {
      const a = posOf(e.fromNode);
      const b = posOf(e.toNode);
      if (!a || !b) return '';
      const x1 = a.x + nodeW;
      const y1 = a.y + nodeH / 2;
      const x2 = b.x;
      const y2 = b.y + nodeH / 2;
      const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
      const cls = st === 'added' ? 'vdiff-edge-add' : st === 'removed' ? 'vdiff-edge-del' : 'vdiff-edge-same';
      return `<path class="${cls}" d="${d}" />`;
    })
    .join('');

  const nodeSvg = allNodes
    .map(({ node, status }) => {
      const cls = `vdiff-node vdiff-node-${status}`;
      const badge = status === 'added' ? '+ ADD' : status === 'modified' ? '~ MOD' : status === 'removed' ? '− DEL' : '';
      const sub = status === 'modified'
        ? (diff.modifiedNodes.find((m) => m.id === node.id)?.changedFields.slice(0, 2).join(', ') || node.kind)
        : node.kind;
      return `
        <g class="${cls}" data-vdiff-node="${escapeHtml(node.id)}" transform="translate(${Math.round(node.x)}, ${Math.round(node.y)})">
          <rect width="${nodeW}" height="${nodeH}" rx="4" />
          <text x="10" y="21" class="vdiff-node-title">${escapeHtml(node.name.slice(0, 18))}</text>
          <text x="10" y="38" class="vdiff-node-sub">${escapeHtml(sub.slice(0, 22))}</text>
          ${badge ? `<text x="${nodeW - 8}" y="18" text-anchor="end" class="vdiff-node-tag">${badge}</text>` : ''}
        </g>
      `;
    })
    .join('');

  return `
    <div class="vdiff-graph-stage">
      <div class="vdiff-legend">
        <span class="vdiff-leg-item add">Added (${diff.addedNodes.length})</span>
        <span class="vdiff-leg-item mod">Modified (${diff.modifiedNodes.length})</span>
        <span class="vdiff-leg-item del">Removed (${diff.removedNodes.length})</span>
        <span class="vdiff-leg-item wire">Wires +${diff.addedEdges.length} / −${diff.removedEdges.length}</span>
        <span class="vdiff-leg-hint">Click any node to inspect or jump on canvas</span>
      </div>
      <svg class="vdiff-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" preserveAspectRatio="xMidYMid meet">
        <g class="vdiff-edges-g">${edgeSvg}</g>
        <g class="vdiff-nodes-g">${nodeSvg}</g>
      </svg>
    </div>
  `;
}

function formatPropVal(v: unknown): string {
  if (v === undefined) return '—';
  if (typeof v === 'string') return v.length > 64 ? `"${v.slice(0, 61)}…"` : `"${v}"`;
  try {
    const s = JSON.stringify(v);
    return s.length > 64 ? `${s.slice(0, 61)}…` : s;
  } catch {
    return String(v);
  }
}

export interface VisualDiffDialogOptions {
  proposalId?: string;
  baseCommitId?: string;
  headCommitId?: string;
  initialTab?: VisualDiffTab;
  focusNodeId?: string;
}

/**
 * Full 4-Tab Visual Diff Workbench:
 * 1. Visual Graph Diff (SVG spatial graph diff)
 * 2. Nodes & Property Diffs (2-column Before -> After + per-hunk Stage/Discard/Accept/Explain)
 * 3. Generated Code Diff (Unified & Split across Lean 4, HTML, React TSX, Uno C#, FerroUI Rust + .patch)
 * 4. Formal Proofs & Verifier Audit Delta
 */
export function openGraphDiffDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: VisualDiffDialogOptions = {}
): void {
  let dlg = document.getElementById('graphDiffDialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'graphDiffDialog';
    dlg.className = 'studio-dialog vdiff-dialog';
    document.body.appendChild(dlg);
  }

  let activeTab: VisualDiffTab = opts.initialTab || 'graph';
  let codeTarget: DiffCodeTarget = 'lean';
  let codeViewMode: 'unified' | 'split' = 'unified';
  let customFileBase: SpecGraph | null = null;
  let customFileName = '';

  const workingGraph = toSpecGraph(state);
  const history = getCommitHistory(state.vcs);
  const headCommit = history[0] || null;
  const activeProposal: AgentChangeSet | null = opts.proposalId
    ? state.agentChangeSets.find((c) => c.id === opts.proposalId) || null
    : null;

  let baseSelectorVal = opts.baseCommitId
    ? `commit:${opts.baseCommitId}`
    : activeProposal
      ? `proposal_base:${activeProposal.id}`
      : headCommit
        ? `commit:${headCommit.id}`
        : `preset:${state.presetKey || 'counter'}`;

  let headSelectorVal = opts.headCommitId
    ? `commit:${opts.headCommitId}`
    : activeProposal
      ? `proposal_head:${activeProposal.id}`
      : 'working';

  const resolveGraphFromRef = (ref: string): { graph: SpecGraph; label: string } => {
    if (ref === 'working') return { graph: toSpecGraph(state), label: 'Working Tree' };
    if (ref === 'staged') {
      const sg = state.vcs.stagedGraph ?? headCommit?.snapshot ?? toSpecGraph(state);
      return { graph: sg, label: 'Staged Area' };
    }
    if (ref === 'file' && customFileBase) {
      return { graph: customFileBase, label: customFileName || 'File (.leanui.json)' };
    }
    if (ref.startsWith('proposal_base:')) {
      const p = state.agentChangeSets.find((c) => c.id === ref.slice('proposal_base:'.length));
      if (p) return { graph: p.baseGraph, label: `Before Proposal` };
    }
    if (ref.startsWith('proposal_head:')) {
      const p = state.agentChangeSets.find((c) => c.id === ref.slice('proposal_head:'.length));
      if (p) return { graph: p.proposedGraph, label: `Proposal: ${p.title}` };
    }
    if (ref.startsWith('commit:')) {
      const cid = ref.slice('commit:'.length);
      const c = state.vcs.commits[cid];
      if (c) return { graph: c.snapshot, label: `${c.branch}@${c.shortId}` };
    }
    if (ref.startsWith('branch:')) {
      const bn = ref.slice('branch:'.length);
      const b = state.vcs.branches[bn];
      const c = b ? state.vcs.commits[b.headCommitId] : null;
      if (c) return { graph: c.snapshot, label: `Branch ${bn} (${c.shortId})` };
    }
    if (ref.startsWith('preset:')) {
      const k = ref.slice('preset:'.length) as PresetKey;
      if (PRESETS[k]) return { graph: PRESETS[k], label: `Preset: ${PRESETS[k].title}` };
    }
    return { graph: headCommit?.snapshot ?? workingGraph, label: 'HEAD' };
  };

  const buildRefOptions = (selectedVal: string, includeWorking: boolean): string => {
    const optsHtml: string[] = [];
    if (includeWorking) {
      optsHtml.push(`<option value="working"${selectedVal === 'working' ? ' selected' : ''}>Working Tree (Live)</option>`);
      optsHtml.push(`<option value="staged"${selectedVal === 'staged' ? ' selected' : ''}>Staged Index</option>`);
    }
    if (activeProposal) {
      optsHtml.push(`<option value="proposal_base:${escapeHtml(activeProposal.id)}"${selectedVal === `proposal_base:${activeProposal.id}` ? ' selected' : ''}>Proposal Base (${escapeHtml(activeProposal.title)})</option>`);
      optsHtml.push(`<option value="proposal_head:${escapeHtml(activeProposal.id)}"${selectedVal === `proposal_head:${activeProposal.id}` ? ' selected' : ''}>Agent Proposal (${escapeHtml(activeProposal.title)})</option>`);
    }
    if (customFileBase) {
      optsHtml.push(`<option value="file"${selectedVal === 'file' ? ' selected' : ''}>File: ${escapeHtml(customFileName)}</option>`);
    }
    const branchNames = Object.keys(state.vcs.branches);
    if (branchNames.length) {
      optsHtml.push(`<optgroup label="Branches">`);
      for (const bn of branchNames) {
        const val = `branch:${bn}`;
        const cid = state.vcs.branches[bn]?.headCommitId;
        const sid = cid ? state.vcs.commits[cid]?.shortId : '';
        optsHtml.push(`<option value="${escapeHtml(val)}"${selectedVal === val ? ' selected' : ''}>Branch: ${escapeHtml(bn)} (${escapeHtml(sid || '')})</option>`);
      }
      optsHtml.push(`</optgroup>`);
    }
    if (history.length) {
      optsHtml.push(`<optgroup label="Revision History (DAG)">`);
      for (const c of history.slice(0, 20)) {
        const val = `commit:${c.id}`;
        optsHtml.push(`<option value="${escapeHtml(val)}"${selectedVal === val ? ' selected' : ''}>${escapeHtml(c.shortId)} · ${escapeHtml(c.message.slice(0, 44))}</option>`);
      }
      optsHtml.push(`</optgroup>`);
    }
    optsHtml.push(`<optgroup label="Built-in Preset Baselines">`);
    for (const [k, g] of Object.entries(PRESETS)) {
      const val = `preset:${k}`;
      optsHtml.push(`<option value="${escapeHtml(val)}"${selectedVal === val ? ' selected' : ''}>Preset: ${escapeHtml(g.title)}</option>`);
    }
    optsHtml.push(`</optgroup>`);
    return optsHtml.join('');
  };

  const renderWorkbench = () => {
    const baseResolved = resolveGraphFromRef(baseSelectorVal);
    const headResolved = resolveGraphFromRef(headSelectorVal);
    const diff = setActiveSpecDiff(baseResolved.graph, headResolved.graph, {
      label: `${baseResolved.label} → ${headResolved.label}`,
      proposalId: activeProposal ? activeProposal.id : null
    });
    const hunks = diffToHunks(diff, false);
    const isWorkingComparison = headSelectorVal === 'working' && !activeProposal;
    const vcsStatus = isWorkingComparison ? computeWorkingTreeStatus(state.vcs, toSpecGraph(state)) : null;
    const stagedIdSet = new Set(vcsStatus?.stagedHunks.map((h) => h.id) ?? []);

    let tabBodyHtml = '';
    if (activeTab === 'graph') {
      tabBodyHtml = renderVisualGraphDiffSvg(baseResolved.graph, headResolved.graph, diff);
    } else if (activeTab === 'nodes') {
      if (!diff.hasChanges) {
        tabBodyHtml = `<div class="vdiff-empty">${renderIcon('checkCircle', { size: 16 })} <span>No semantic node, property, or wire differences between ${escapeHtml(baseResolved.label)} and ${escapeHtml(headResolved.label)}.</span></div>`;
      } else {
        const renderHunkActions = (h: VcsChangeHunk): string => {
          const btns: string[] = [];
          if (activeProposal && (activeProposal.status === 'pending' || activeProposal.status === 'partial')) {
            const acc = activeProposal.acceptedHunkIds.includes(h.id);
            btns.push(`<button type="button" class="btn btn-sm${acc ? '' : ' btn-primary'}" data-vdiff-accept-hunk="${escapeHtml(h.id)}"${acc ? ' disabled' : ''}>${acc ? 'Accepted' : 'Accept Hunk'}</button>`);
          } else if (isWorkingComparison) {
            const isStaged = stagedIdSet.has(h.id);
            btns.push(
              isStaged
                ? `<button type="button" class="btn btn-sm" data-vdiff-unstage="${escapeHtml(h.id)}">Unstage</button>`
                : `<button type="button" class="btn btn-sm" data-vdiff-stage="${escapeHtml(h.id)}">Stage</button>`
            );
            if (!isStaged) {
              btns.push(`<button type="button" class="btn btn-sm" data-vdiff-discard="${escapeHtml(h.id)}" title="Revert this change">Discard</button>`);
            }
          }
          if (h.kind !== 'node_removed' && h.kind.startsWith('node_')) {
            btns.push(`<button type="button" class="btn btn-sm" data-vdiff-jump="${escapeHtml(h.targetId)}">Focus</button>`);
          }
          return btns.join('');
        };

        const rowsHtml = hunks
          .map((h) => {
            const kindTag =
              h.kind === 'node_added' || h.kind === 'edge_added'
                ? `<span class="vdiff-badge add">ADDED</span>`
                : h.kind === 'node_removed' || h.kind === 'edge_removed'
                  ? `<span class="vdiff-badge del">REMOVED</span>`
                  : `<span class="vdiff-badge mod">MODIFIED</span>`;

            let propTableHtml = '';
            if (h.kind === 'node_modified' && h.beforeNode && h.afterNode && h.changedFields?.length) {
              const bRec = h.beforeNode as unknown as Record<string, unknown>;
              const aRec = h.afterNode as unknown as Record<string, unknown>;
              propTableHtml = `
                <table class="vdiff-prop-table">
                  <thead><tr><th>Property</th><th>Before</th><th>After</th></tr></thead>
                  <tbody>
                    ${h.changedFields
                      .map(
                        (f) => `<tr>
                          <td class="mono">${escapeHtml(f)}</td>
                          <td class="mono vdiff-val-del">${escapeHtml(formatPropVal(bRec[f]))}</td>
                          <td class="mono vdiff-val-add">${escapeHtml(formatPropVal(aRec[f]))}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              `;
            }

            return `
              <div class="vdiff-hunk-card${opts.focusNodeId === h.targetId ? ' focused' : ''}">
                <div class="vdiff-hunk-head">
                  <div class="vdiff-hunk-title">
                    ${h.nodeKind ? renderNodeKindIcon(h.nodeKind, { size: 13 }) : renderIcon('wire', { size: 13 })}
                    ${kindTag}
                    <strong>${escapeHtml(h.label)}</strong>
                    ${h.nodeKind ? `<span class="vdiff-kind-meta">${escapeHtml(h.nodeKind)}</span>` : ''}
                    ${h.proofImpact ? `<span class="vdiff-badge proof">PROOF</span>` : ''}
                  </div>
                  <div class="vdiff-hunk-acts">${renderHunkActions(h)}</div>
                </div>
                ${propTableHtml}
              </div>
            `;
          })
          .join('');
        tabBodyHtml = `<div class="vdiff-hunk-list scroller">${rowsHtml}</div>`;
      }
    } else if (activeTab === 'code') {
      const beforeArt = generateCodeForTarget(baseResolved.graph, codeTarget);
      const afterArt = generateCodeForTarget(headResolved.graph, codeTarget);
      const lineDiff = computeLineDiff(beforeArt.code, afterArt.code);
      const patchText = formatUnifiedPatch(afterArt.fileName, beforeArt.code, afterArt.code);

      let codeBody = '';
      if (!lineDiff.hasChanges) {
        codeBody = `<div class="vdiff-empty">${renderIcon('checkCircle', { size: 15 })} Generated <code>${escapeHtml(afterArt.fileName)}</code> is identical (0 line changes).</div>`;
      } else if (codeViewMode === 'unified') {
        codeBody = `<div class="vdiff-code-table scroller">${lineDiff.hunks
          .map(
            (h) => `
              <div class="vdiff-hunk-sep mono">@@ -${h.oldStart},${h.oldCount} +${h.newStart},${h.newCount} @@</div>
              ${h.rows
                .map(
                  (r) => `<div class="vdiff-code-row ${r.kind}">
                    <span class="vdiff-ln">${r.oldLine ?? ''}</span>
                    <span class="vdiff-ln">${r.newLine ?? ''}</span>
                    <span class="vdiff-sig">${r.kind === 'add' ? '+' : r.kind === 'del' ? '−' : ' '}</span>
                    <span class="vdiff-txt">${escapeHtml(r.text)}</span>
                  </div>`
                )
                .join('')}
            `
          )
          .join('')}</div>`;
      } else {
        // Side-by-side split view
        const splitRows: string[] = [];
        for (const h of lineDiff.hunks) {
          splitRows.push(`<div class="vdiff-hunk-sep mono">@@ -${h.oldStart},${h.oldCount} +${h.newStart},${h.newCount} @@</div>`);
          for (const r of h.rows) {
            if (r.kind === 'context') {
              splitRows.push(`<div class="vdiff-split-row">
                <div class="vdiff-split-cell context"><span class="vdiff-ln">${r.oldLine ?? ''}</span><span class="vdiff-txt">${escapeHtml(r.text)}</span></div>
                <div class="vdiff-split-cell context"><span class="vdiff-ln">${r.newLine ?? ''}</span><span class="vdiff-txt">${escapeHtml(r.text)}</span></div>
              </div>`);
            } else if (r.kind === 'del') {
              splitRows.push(`<div class="vdiff-split-row">
                <div class="vdiff-split-cell del"><span class="vdiff-ln">${r.oldLine ?? ''}</span><span class="vdiff-txt">${escapeHtml(r.text)}</span></div>
                <div class="vdiff-split-cell empty"><span class="vdiff-ln"></span><span class="vdiff-txt"></span></div>
              </div>`);
            } else {
              splitRows.push(`<div class="vdiff-split-row">
                <div class="vdiff-split-cell empty"><span class="vdiff-ln"></span><span class="vdiff-txt"></span></div>
                <div class="vdiff-split-cell add"><span class="vdiff-ln">${r.newLine ?? ''}</span><span class="vdiff-txt">${escapeHtml(r.text)}</span></div>
              </div>`);
            }
          }
        }
        codeBody = `<div class="vdiff-code-table scroller">${splitRows.join('')}</div>`;
      }

      tabBodyHtml = `
        <div class="vdiff-code-toolbar">
          <div class="vdiff-target-seg" role="group" aria-label="Generated Code Target">
            ${(['lean', 'html', 'tsx', 'uno', 'ferro'] as DiffCodeTarget[])
              .map(
                (t) => `<button type="button" class="btn btn-sm${codeTarget === t ? ' btn-primary' : ''}" data-vdiff-target="${t}">${
                  t === 'lean' ? 'Lean 4' : t === 'html' ? 'HTML' : t === 'tsx' ? 'React TSX' : t === 'uno' ? 'Uno C#' : 'FerroUI Rust'
                }</button>`
              )
              .join('')}
          </div>
          <div class="vdiff-code-meta">
            <span class="diff-stat-add">+${lineDiff.addedCount}</span>
            <span class="diff-stat-del">−${lineDiff.removedCount}</span>
            <button type="button" class="btn btn-sm" id="vdiffToggleSplitBtn">${codeViewMode === 'unified' ? 'Split View' : 'Unified View'}</button>
            <button type="button" class="btn btn-sm" id="vdiffCopyPatchBtn"${!patchText ? ' disabled' : ''}>${renderIcon('copy', { size: 11 })} Copy .patch</button>
            <button type="button" class="btn btn-sm" id="vdiffDlPatchBtn"${!patchText ? ' disabled' : ''}>${renderIcon('download', { size: 11 })} .patch</button>
          </div>
        </div>
        ${codeBody}
      `;
    } else {
      // Proofs & Static Verifier Audit Delta
      const baseVer = verifyGraph(baseResolved.graph).diagnostics;
      const headVer = verifyGraph(headResolved.graph).diagnostics;
      const baseErrs = baseVer.filter((d) => d.severity === 'error').length;
      const headErrs = headVer.filter((d) => d.severity === 'error').length;
      const baseWarns = baseVer.filter((d) => d.severity === 'warning').length;
      const headWarns = headVer.filter((d) => d.severity === 'warning').length;
      const errDelta = headErrs - baseErrs;

      tabBodyHtml = `
        <div class="vdiff-proof-summary">
          <div class="vdiff-kpi"><span>Errors</span><strong>${baseErrs} → ${headErrs}</strong><em class="${errDelta <= 0 ? 'ok' : 'err'}">${errDelta === 0 ? '±0' : errDelta > 0 ? `+${errDelta}` : String(errDelta)}</em></div>
          <div class="vdiff-kpi"><span>Warnings</span><strong>${baseWarns} → ${headWarns}</strong></div>
          <div class="vdiff-kpi"><span>Proof Nodes Changed</span><strong>${diff.proofChanges.length}</strong></div>
        </div>
        <div class="vdiff-hunk-list scroller">
          ${
            diff.proofChanges.length
              ? diff.proofChanges
                  .map(
                    (p) => `<div class="vdiff-hunk-card">
                      <div class="vdiff-hunk-head">
                        <div class="vdiff-hunk-title">
                          ${renderIcon('proof', { size: 13 })}
                          <span class="vdiff-badge ${p.status === 'added' ? 'add' : p.status === 'removed' ? 'del' : 'mod'}">${p.status.toUpperCase()}</span>
                          <strong>${escapeHtml(p.name)}</strong>
                          <span class="vdiff-kind-meta">${escapeHtml(p.kind)}</span>
                        </div>
                      </div>
                      ${p.beforeExpr ? `<div class="mono vdiff-val-del" style="padding:4px 8px;font-size:11px">− ${escapeHtml(p.beforeExpr)}</div>` : ''}
                      ${p.afterExpr ? `<div class="mono vdiff-val-add" style="padding:4px 8px;font-size:11px">+ ${escapeHtml(p.afterExpr)}</div>` : ''}
                    </div>`
                  )
                  .join('')
              : `<div class="vdiff-empty">${renderIcon('proof', { size: 15 })} Zero Lean 4 theorem or invariant regressions detected.</div>`
          }
        </div>
      `;
    }

    dlg!.innerHTML = `
      <div class="dialog-header">
        <div>
          <h2 class="dialog-title" style="display:flex;align-items:center;gap:6px">${renderIcon('gitCompare', { size: 15 })} Visual Graph, Node &amp; Code Diff Workbench</h2>
          <p class="dialog-subtitle">${escapeHtml(baseResolved.label)} → ${escapeHtml(headResolved.label)} · +${diff.addedNodes.length} added, ~${diff.modifiedNodes.length} modified, −${diff.removedNodes.length} removed, +${diff.addedEdges.length}/−${diff.removedEdges.length} wires</p>
        </div>
        <div class="dialog-header-actions">
          ${
            activeProposal && (activeProposal.status === 'pending' || activeProposal.status === 'partial')
              ? `<button type="button" class="btn btn-sm btn-primary" id="vdiffAcceptAllBtn">${renderIcon('check', { size: 12 })} Accept Proposal</button>
                 <button type="button" class="btn btn-sm" id="vdiffRejectAllBtn">${renderIcon('close', { size: 12 })} Reject</button>`
              : ''
          }
          <button type="button" class="btn btn-sm" id="vdiffExplainAgentBtn" title="Ask Agent to review & explain this diff">${renderIcon('sparkle', { size: 12 })} Review with Agent</button>
          <button type="button" class="btn btn-sm" id="vdiffToggleOverlayBtn">${state.vcsDiffOverlayActive ? 'Hide Canvas Overlay' : 'Pin Canvas Overlay'}</button>
          <button type="button" class="btn btn-icon" id="diffCloseBtn" aria-label="Close">×</button>
        </div>
      </div>
      <div class="vdiff-controls-bar">
        <label class="vdiff-ref-lbl">Base <select id="vdiffBaseSel" class="select-ctrl">${buildRefOptions(baseSelectorVal, false)}</select></label>
        <span class="vdiff-arrow">→</span>
        <label class="vdiff-ref-lbl">Compare <select id="vdiffHeadSel" class="select-ctrl">${buildRefOptions(headSelectorVal, true)}</select></label>
        <button type="button" class="btn btn-sm" id="vdiffLoadFileBtn" title="Compare against a local .leanui.json file">${renderIcon('folderOpen', { size: 12 })} File…</button>
        <input type="file" id="vdiffFileInput" accept=".json,.leanui.json,application/json" hidden />
      </div>
      <div class="vdiff-tabs-bar" role="tablist">
        <button type="button" class="vdiff-tab${activeTab === 'graph' ? ' active' : ''}" data-vdiff-tab="graph">${renderIcon('graph', { size: 12 })} Visual Graph</button>
        <button type="button" class="vdiff-tab${activeTab === 'nodes' ? ' active' : ''}" data-vdiff-tab="nodes">${renderIcon('layers', { size: 12 })} Nodes &amp; Props (${hunks.length})</button>
        <button type="button" class="vdiff-tab${activeTab === 'code' ? ' active' : ''}" data-vdiff-tab="code">${renderIcon('fileCode', { size: 12 })} Generated Code Diff</button>
        <button type="button" class="vdiff-tab${activeTab === 'proofs' ? ' active' : ''}" data-vdiff-tab="proofs">${renderIcon('proof', { size: 12 })} Proofs &amp; Audit</button>
      </div>
      <div class="vdiff-body">${tabBodyHtml}</div>
    `;

    // Wire workbench interactions
    dlg!.querySelector<HTMLButtonElement>('#diffCloseBtn')!.onclick = () => dlg!.close();
    dlg!.querySelector<HTMLSelectElement>('#vdiffBaseSel')!.onchange = (e) => {
      baseSelectorVal = (e.target as HTMLSelectElement).value;
      renderWorkbench();
    };
    dlg!.querySelector<HTMLSelectElement>('#vdiffHeadSel')!.onchange = (e) => {
      headSelectorVal = (e.target as HTMLSelectElement).value;
      renderWorkbench();
    };
    const fileInp = dlg!.querySelector<HTMLInputElement>('#vdiffFileInput')!;
    dlg!.querySelector<HTMLButtonElement>('#vdiffLoadFileBtn')!.onclick = () => {
      fileInp.value = '';
      fileInp.click();
    };
    fileInp.onchange = () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      void f.text().then((raw) => {
        try {
          const parsed = JSON.parse(raw) as SpecGraph;
          if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) throw new Error('Invalid SpecGraph JSON');
          customFileBase = parsed;
          customFileName = f.name;
          baseSelectorVal = 'file';
          renderWorkbench();
        } catch (err) {
          showToast(`Failed to load diff file: ${err instanceof Error ? err.message : String(err)}`);
        }
      });
    };

    dlg!.querySelectorAll<HTMLButtonElement>('[data-vdiff-tab]').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.vdiffTab as VisualDiffTab;
        renderWorkbench();
      };
    });

    dlg!.querySelectorAll<HTMLButtonElement>('[data-vdiff-target]').forEach((btn) => {
      btn.onclick = () => {
        codeTarget = btn.dataset.vdiffTarget as DiffCodeTarget;
        renderWorkbench();
      };
    });

    const splitBtn = dlg!.querySelector<HTMLButtonElement>('#vdiffToggleSplitBtn');
    if (splitBtn) {
      splitBtn.onclick = () => {
        codeViewMode = codeViewMode === 'unified' ? 'split' : 'unified';
        renderWorkbench();
      };
    }

    const copyPatchBtn = dlg!.querySelector<HTMLButtonElement>('#vdiffCopyPatchBtn');
    if (copyPatchBtn) {
      copyPatchBtn.onclick = () => {
        const b = generateCodeForTarget(baseResolved.graph, codeTarget);
        const a = generateCodeForTarget(headResolved.graph, codeTarget);
        const patch = formatUnifiedPatch(a.fileName, b.code, a.code);
        void navigator.clipboard?.writeText(patch);
        showToast(`Copied unified patch for ${a.fileName}`);
      };
    }

    const dlPatchBtn = dlg!.querySelector<HTMLButtonElement>('#vdiffDlPatchBtn');
    if (dlPatchBtn) {
      dlPatchBtn.onclick = () => {
        const b = generateCodeForTarget(baseResolved.graph, codeTarget);
        const a = generateCodeForTarget(headResolved.graph, codeTarget);
        const patch = formatUnifiedPatch(a.fileName, b.code, a.code);
        downloadFile(`${a.fileName}.patch`, patch, 'text/x-diff;charset=utf-8');
        showToast(`Downloaded ${a.fileName}.patch`);
      };
    }

    dlg!.querySelector<HTMLButtonElement>('#vdiffToggleOverlayBtn')!.onclick = () => {
      state.vcsDiffOverlayActive = !state.vcsDiffOverlayActive;
      syncLiveCanvasDiffOverlay(state, callbacks);
      callbacks.renderScm?.();
      renderWorkbench();
    };

    dlg!.querySelector<HTMLButtonElement>('#vdiffExplainAgentBtn')!.onclick = () => {
      dlg!.close();
      callbacks.openInlineAgent?.({ initialPrompt: '/review', autoRun: true, source: 'visual-diff' });
    };

    dlg!.querySelector<HTMLButtonElement>('#vdiffAcceptAllBtn')?.addEventListener('click', () => {
      if (activeProposal) {
        callbacks.applyProposalChangeSet?.(activeProposal.id);
        dlg!.close();
      }
    });
    dlg!.querySelector<HTMLButtonElement>('#vdiffRejectAllBtn')?.addEventListener('click', () => {
      if (activeProposal) {
        callbacks.rejectProposalChangeSet?.(activeProposal.id);
        dlg!.close();
      }
    });

    dlg!.querySelectorAll<HTMLButtonElement>('[data-vdiff-accept-hunk]').forEach((b) => {
      b.onclick = () => {
        if (!activeProposal) return;
        callbacks.applyProposalChangeSet?.(activeProposal.id, { selectedHunkIds: [b.dataset.vdiffAcceptHunk!] });
        renderWorkbench();
      };
    });

    dlg!.querySelectorAll<HTMLButtonElement>('[data-vdiff-stage]').forEach((b) => {
      b.onclick = () => {
        stageHunk(state.vcs, toSpecGraph(state), b.dataset.vdiffStage!);
        callbacks.renderScm?.();
        renderWorkbench();
      };
    });

    dlg!.querySelectorAll<HTMLButtonElement>('[data-vdiff-unstage]').forEach((b) => {
      b.onclick = () => {
        unstageHunk(state.vcs, toSpecGraph(state), b.dataset.vdiffUnstage!);
        callbacks.renderScm?.();
        renderWorkbench();
      };
    });

    dlg!.querySelectorAll<HTMLButtonElement>('[data-vdiff-discard]').forEach((b) => {
      b.onclick = () => {
        const next = discardUnstagedHunk(state.vcs, toSpecGraph(state), b.dataset.vdiffDiscard!);
        if (next) {
          callbacks.recordHistory();
          state.nodes = next.nodes;
          state.edges = next.edges;
          callbacks.refreshAll({ rebuildPreview: true });
          callbacks.renderScm?.();
          renderWorkbench();
        }
      };
    });

    dlg!.querySelectorAll<HTMLElement>('[data-vdiff-jump], [data-vdiff-node]').forEach((el) => {
      el.onclick = () => {
        const nid = el.dataset.vdiffJump || el.dataset.vdiffNode;
        if (!nid) return;
        if (state.nodes.some((n) => n.id === nid)) {
          dlg!.close();
          callbacks.focusNodeEverywhere(nid, { pan: true, focusInspector: true, flashPreview: true });
        }
      };
    });
  };

  renderWorkbench();
  if (!dlg.open) dlg.showModal();
}

export function getActiveDiffSummaryLabel(): string {
  return activeDiffLabel;
}
export function getActiveDiffGraphs(): { base: SpecGraph | null; head: SpecGraph | null } {
  return { base: activeDiffBaseGraph, head: activeDiffHeadGraph };
}
