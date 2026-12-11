import {
  applyAgentChangeSet,
  buildAgentContextEnvelope,
  commitChanges,
  escapeHtml,
  executeBuiltInAgentCommand,
  formatAgentContextForPrompt,
  rejectAgentChangeSet,
  type AgentChangeSet,
  type AgentContextEnvelope,
  type AgentExecutionResult
} from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { showToast } from './dom.js';
import { ideWorkbenchController } from './ide-workbench-panels.js';
import { clearActiveSpecDiff, syncLiveCanvasDiffOverlay } from './graph-diff.js';
import { renderIcon, renderNodeKindIcon } from './icons.js';
import { setDraftCommitMessage } from './scm-panel.js';

export interface InlineAgentOpenOptions {
  initialPrompt?: string;
  autoRun?: boolean;
  focusNodeIds?: string[];
  source?: string;
}

const SLASH_CHIPS: Array<{ cmd: string; label: string; tip: string }> = [
  { cmd: '/fix', label: '/fix', tip: 'Repair diagnostics & dangling wires' },
  { cmd: '/prove', label: '/prove', tip: 'Synthesize a Lean 4 safety invariant' },
  { cmd: '/design', label: '/design', tip: 'Auto-fix 8pt grid & WCAG heuristics' },
  { cmd: '/figma', label: '/figma', tip: 'Inspect native .fig (fig-kiwi) export & parity' },
  { cmd: '/sketch', label: '/sketch', tip: 'Inspect native .sketch (v146) export & parity' },
  { cmd: '/os', label: '/os', tip: 'Audit OS integration, hardware, mobile & touch across 26 targets' },
  { cmd: '/layout', label: '/layout', tip: 'Optimize layered graph layout' },
  { cmd: '/explain', label: '/explain', tip: 'Explain selected node & wiring' },
  { cmd: '/review', label: '/review', tip: 'Review current VCS diff vs HEAD' },
  { cmd: '/commit', label: '/commit', tip: 'Draft or commit verified snapshot' }
];

let barEl: HTMLDivElement | null = null;
let lastResult: AgentExecutionResult | null = null;
let activeInputText = '';
let includeSelection = true;
let includeDiagnostics = true;
let includeVcs = true;

export function captureLiveAgentContext(state: StudioState): AgentContextEnvelope {
  const working = toSpecGraph(state);
  const diffSurfaces: Array<'graph' | 'design' | 'preview' | 'code'> = [];
  if (state.vcsDiffOverlayActive) diffSurfaces.push('graph');
  if (state.designDiffOverlayActive) diffSurfaces.push('design');
  if (state.previewDiffOverlayActive) diffSurfaces.push('preview');
  if (state.codeDiffMode !== 'off') diffSurfaces.push('code');
  const primaryTab = state.openTabs.find((t) => t.id === state.activeTabId);
  const secondaryTitles: string[] = [];
  const visibleOutputs = new Set<string>();
  const collectLeaves = (node: typeof state.docSplit.root): void => {
    if (node.kind === 'leaf') {
      if (node.id !== 'primary') {
        const active = node.tabs.find((t) => t.id === node.activeTabId) || node.tabs[0];
        if (active) {
          secondaryTitles.push(active.title);
          if (active.kind === 'code' && active.codeTarget) visibleOutputs.add(active.codeTarget);
        }
      }
      return;
    }
    for (const ch of node.children) collectLeaves(ch);
  };
  collectLeaves(state.docSplit.root);
  if (state.centerStageMode === 'code') {
    for (const t of state.codeStageTargets) visibleOutputs.add(t);
  }
  for (const t of state.codeDockTargets) visibleOutputs.add(t);
  return buildAgentContextEnvelope({
    solutionName: state.solution.name,
    moduleId: state.activeModuleId || 'active',
    moduleName: state.appTitle || working.title,
    stageMode: state.centerStageMode,
    activeCodeTarget: state.activeCodeTarget,
    graph: working,
    selectedNodeIds: includeSelection ? Array.from(state.selectedNodeIds) : [],
    selectedEdgeId: includeSelection ? state.selectedEdgeId : null,
    diagnostics: includeDiagnostics ? state.diagnostics : [],
    vcsRepo: includeVcs ? state.vcs : null,
    diffOverlay: {
      active: diffSurfaces.length > 0,
      surfaces: diffSurfaces,
      codeDiffMode: state.codeDiffMode
    },
    documentSplit: {
      orientation: state.docSplit.orientation,
      activeGroup: state.docSplit.activeGroup,
      paneCount: 1 + secondaryTitles.length,
      primaryTitle: primaryTab?.title || state.appTitle || working.title,
      secondaryTitle: secondaryTitles[0],
      secondaryTitles,
      visibleCodeOutputs: Array.from(visibleOutputs)
    },
    ideWorkbench: ideWorkbenchController.getContextSummary()
  });
}

/**
 * Updates the quiet Topbar Agent badge & dispatches a live context event so `#panel-mcp`
 * (the full Agent Workbench) stays 100% synchronized bottom-to-top with zero polling.
 */
export function syncAgenticIdeSignals(state: StudioState): void {
  const pending = state.agentChangeSets.filter((c) => c.status === 'pending' || c.status === 'partial');
  const badge = document.getElementById('topbarAgentBadge');
  const btn = document.getElementById('topbarAgentBtn');
  if (badge) {
    badge.hidden = pending.length === 0;
    badge.textContent = String(pending.length);
  }
  if (btn) {
    btn.classList.toggle('has-pending', pending.length > 0);
  }

  // Update live context strip inside `#panel-mcp` if mounted
  const strip = document.getElementById('mcpLiveContextStrip');
  if (strip) {
    const ctx = captureLiveAgentContext(state);
    const selLbl = ctx.selectedNodes.length
      ? ctx.selectedNodes.slice(0, 2).map((n) => n.name).join(', ') + (ctx.selectedNodes.length > 2 ? ` +${ctx.selectedNodes.length - 2}` : '')
      : 'None';
    strip.innerHTML = `
      <span class="mcp-ctx-pill" title="Active Module & Stage">${renderIcon('graph', { size: 11 })} ${escapeHtml(ctx.moduleName)} · ${escapeHtml(ctx.stageMode)}</span>
      <span class="mcp-ctx-pill" title="Selected Nodes">${renderIcon('select', { size: 11 })} ${escapeHtml(selLbl)}</span>
      <span class="mcp-ctx-pill${ctx.diagnosticSummary.errorCount ? ' err' : ' ok'}" title="Static Verifier Diagnostics">${renderIcon(ctx.diagnosticSummary.errorCount ? 'errorCircle' : 'checkCircle', { size: 11 })} ${ctx.diagnosticSummary.errorCount} err</span>
      <span class="mcp-ctx-pill" title="Active Revision Control Branch">${renderIcon('gitBranch', { size: 11 })} ${escapeHtml(ctx.vcsSummary.branch)}${ctx.vcsSummary.isDirty ? ` (${ctx.vcsSummary.stagedCount + ctx.vcsSummary.unstagedCount})` : ''}</span>
      ${
        pending.length
          ? `<button type="button" class="mcp-ctx-pill accent" data-mcp-review-latest="1">${renderIcon('sparkle', { size: 11 })} Review ${pending.length} Proposal${pending.length > 1 ? 's' : ''}</button>`
          : ''
      }
    `;
    strip.querySelector<HTMLButtonElement>('[data-mcp-review-latest]')?.addEventListener('click', () => {
      const latest = pending[0];
      if (latest) {
        window.dispatchEvent(new CustomEvent('leanui:open-visual-diff', { detail: { proposalId: latest.id } }));
      }
    });
  }
}

export function applyAgentProposalById(
  state: StudioState,
  callbacks: StudioCallbacks,
  changeSetId: string,
  opts?: { selectedHunkIds?: string[]; commitAfter?: boolean }
): boolean {
  const cs = state.agentChangeSets.find((c) => c.id === changeSetId);
  if (!cs) return false;

  const working = toSpecGraph(state);
  const res = applyAgentChangeSet(working, cs, { selectedHunkIds: opts?.selectedHunkIds });
  callbacks.recordHistory();
  state.nodes = res.nextGraph.nodes;
  state.edges = res.nextGraph.edges;
  state.agentTrace.unshift({
    id: `tr_${Date.now().toString(36)}`,
    timestamp: Date.now(),
    toolName: 'leanui_agent_apply_changeset',
    direction: 'top_down',
    summary: `Applied "${cs.title}" (${res.appliedCount} hunk${res.appliedCount === 1 ? '' : 's'})`,
    touchedNodeIds: cs.affectedNodeIds,
    status: 'ok'
  });

  if (opts?.commitAfter) {
    const errors = state.diagnostics.filter((d) => d.severity === 'error').length;
    const warnings = state.diagnostics.filter((d) => d.severity === 'warning').length;
    const cRes = commitChanges(state.vcs, toSpecGraph(state), {
      message: `agent: ${cs.title}`,
      author: { name: cs.authorAgent, kind: 'agent', agentId: 'studio-agent' },
      stageAllIfEmpty: true,
      agentProposalId: cs.id,
      verificationSummary: { errors, warnings, proved: errors === 0 }
    });
    if (cRes.ok && cRes.commit) {
      cs.vcsCommitId = cRes.commit.id;
    }
  }

  if (cs.status === 'applied' && state.agentActiveProposalId === cs.id) {
    state.agentActiveProposalId = null;
    clearActiveSpecDiff(callbacks);
  } else {
    syncLiveCanvasDiffOverlay(state, callbacks);
  }

  callbacks.refreshAll({ rebuildPreview: true });
  callbacks.renderScm?.();
  syncAgenticIdeSignals(state);
  if (cs.affectedNodeIds.length === 1 && state.nodes.some((n) => n.id === cs.affectedNodeIds[0])) {
    callbacks.focusNodeEverywhere(cs.affectedNodeIds[0], { pan: true, focusInspector: true, flashPreview: true });
  }
  showToast(`✓ Applied Agent ChangeSet: ${cs.title}${cs.vcsCommitId ? ` (checkpoint ${cs.vcsCommitId.slice(0, 7)})` : ''}`);
  return true;
}

export function rejectAgentProposalById(
  state: StudioState,
  callbacks: StudioCallbacks,
  changeSetId: string,
  hunkId?: string
): void {
  const cs = state.agentChangeSets.find((c) => c.id === changeSetId);
  if (!cs) return;
  rejectAgentChangeSet(cs, hunkId);
  if (cs.status === 'rejected' && state.agentActiveProposalId === cs.id) {
    state.agentActiveProposalId = null;
    clearActiveSpecDiff(callbacks);
  } else {
    syncLiveCanvasDiffOverlay(state, callbacks);
  }
  callbacks.renderScm?.();
  syncAgenticIdeSignals(state);
  showToast(`Rejected proposal: ${cs.title}`);
}

export function closeInlineAgentBar(): void {
  if (barEl) {
    barEl.hidden = true;
  }
}

export function isInlineAgentBarOpen(): boolean {
  return Boolean(barEl && !barEl.hidden);
}

/**
 * Opens the non-obstructive floating Inline Contextual Agent Command Bar (`⌘I` / `Ctrl+I`)
 * anchored cleanly at the top-center of the workspace. Zero permanent space taken when closed.
 */
export function openInlineAgentBar(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: InlineAgentOpenOptions = {}
): void {
  if (!barEl) {
    barEl = document.createElement('div');
    barEl.id = 'inlineAgentBar';
    barEl.className = 'inline-agent-bar';
    barEl.setAttribute('role', 'dialog');
    barEl.setAttribute('aria-label', 'Contextual AI Agent Command Bar');
    document.body.appendChild(barEl);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && barEl && !barEl.hidden) {
        e.stopPropagation();
        closeInlineAgentBar();
      }
    });
  }

  if (opts.focusNodeIds?.length) {
    callbacks.setSelection(opts.focusNodeIds);
  }
  if (opts.initialPrompt !== undefined) {
    activeInputText = opts.initialPrompt;
  }
  barEl.hidden = false;

  const runPrompt = (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    activeInputText = text;
    const ctx = captureLiveAgentContext(state);
    const working = toSpecGraph(state);
    const res = executeBuiltInAgentCommand(text, ctx, working, state.vcs);
    lastResult = res;
    state.agentTrace.unshift(res.traceEntry);
    if (state.agentTrace.length > 40) state.agentTrace.length = 40;

    if (res.suggestedCommitMessage) {
      setDraftCommitMessage(res.suggestedCommitMessage);
    }

    if (res.changeSet) {
      state.agentChangeSets.unshift(res.changeSet);
      state.agentActiveProposalId = res.changeSet.id;
      syncLiveCanvasDiffOverlay(state, callbacks);
    }

    if (res.focusNodeIds?.length) {
      const firstValid = res.focusNodeIds.find((id) => state.nodes.some((n) => n.id === id));
      if (firstValid) {
        callbacks.focusNodeEverywhere(firstValid, { pan: true, focusInspector: false, flashPreview: true });
      }
    }

    callbacks.renderScm?.();
    syncAgenticIdeSignals(state);
    renderBar();
  };

  const renderBar = () => {
    if (!barEl) return;
    const ctx = captureLiveAgentContext(state);
    const activeProp: AgentChangeSet | null = lastResult?.changeSet
      ? state.agentChangeSets.find((c) => c.id === lastResult!.changeSet!.id) || lastResult.changeSet
      : null;

    const selChipText = ctx.selectedNodes.length
      ? `${ctx.selectedNodes[0].name}${ctx.selectedNodes.length > 1 ? ` +${ctx.selectedNodes.length - 1}` : ''}`
      : 'No selection';

    let resultHtml = '';
    if (lastResult) {
      const propHtml =
        activeProp && (activeProp.status === 'pending' || activeProp.status === 'partial')
          ? `<div class="iab-proposal">
              <div class="iab-prop-head">
                <strong>${escapeHtml(activeProp.title)}</strong>
                <span class="iab-prop-stats">
                  <span class="diff-stat-add">+${activeProp.diff.addedNodes.length}</span>
                  <span class="diff-stat-mod">~${activeProp.diff.modifiedNodes.length}</span>
                  <span class="diff-stat-del">−${activeProp.diff.removedNodes.length}</span>
                  <span>${activeProp.hunks.length} hunk${activeProp.hunks.length === 1 ? '' : 's'}</span>
                </span>
              </div>
              <div class="iab-prop-sub">${escapeHtml(activeProp.summary)}</div>
              <div class="iab-prop-actions">
                <button type="button" class="btn btn-sm btn-primary" id="iabAcceptBtn">${renderIcon('check', { size: 11 })} Accept</button>
                <button type="button" class="btn btn-sm" id="iabAcceptCommitBtn">${renderIcon('gitCommit', { size: 11 })} Accept &amp; Checkpoint</button>
                <button type="button" class="btn btn-sm" id="iabOpenDiffBtn">${renderIcon('gitCompare', { size: 11 })} Visual Diff</button>
                <button type="button" class="btn btn-sm" id="iabRejectBtn">${renderIcon('close', { size: 11 })} Reject</button>
              </div>
            </div>`
          : activeProp
            ? `<div class="iab-prop-done">${renderIcon(activeProp.status === 'applied' ? 'checkCircle' : 'close', { size: 12 })} Proposal ${escapeHtml(activeProp.status)}</div>`
            : '';

      resultHtml = `
        <div class="iab-result">
          <div class="iab-result-msg">${escapeHtml(lastResult.message)}</div>
          ${lastResult.markdownReport ? `<pre class="iab-report mono">${escapeHtml(lastResult.markdownReport)}</pre>` : ''}
          ${propHtml}
        </div>
      `;
    }

    barEl.innerHTML = `
      <div class="iab-header">
        <div class="iab-ctx-chips">
          <span class="iab-brand">${renderIcon('sparkle', { size: 13 })} Agent</span>
          <button type="button" class="iab-ctx-chip${includeSelection ? ' active' : ''}" data-iab-ctx="sel" title="Include selected nodes in Agent Context Envelope">
            ${ctx.selectedNodes[0] ? renderNodeKindIcon(ctx.selectedNodes[0].kind, { size: 11 }) : renderIcon('select', { size: 11 })}
            <span>${escapeHtml(selChipText)}</span>
          </button>
          <button type="button" class="iab-ctx-chip${includeDiagnostics ? ' active' : ''}${ctx.diagnosticSummary.errorCount ? ' err' : ''}" data-iab-ctx="diag" title="Include Verification Diagnostics">
            ${renderIcon(ctx.diagnosticSummary.errorCount ? 'errorCircle' : 'checkCircle', { size: 11 })}
            <span>${ctx.diagnosticSummary.errorCount} err</span>
          </button>
          <button type="button" class="iab-ctx-chip${includeVcs ? ' active' : ''}" data-iab-ctx="vcs" title="Include Revision Control Branch & Diff">
            ${renderIcon('gitBranch', { size: 11 })}
            <span>${escapeHtml(ctx.vcsSummary.branch)}${ctx.vcsSummary.isDirty ? ` (${ctx.vcsSummary.stagedCount + ctx.vcsSummary.unstagedCount})` : ''}</span>
          </button>
        </div>
        <div class="iab-head-acts">
          <button type="button" class="btn btn-sm" id="iabHandoffMcpBtn" title="Send live context + prompt to Full Agent Workbench (LLM / ACP / MCP)">${renderIcon('agent', { size: 11 })} Workbench</button>
          <button type="button" class="btn btn-icon" id="iabCloseBtn" aria-label="Close Inline Agent Bar">${renderIcon('close', { size: 12 })}</button>
        </div>
      </div>
      <div class="iab-input-row">
        <input id="iabPromptInput" class="input-ctrl iab-input" value="${escapeHtml(activeInputText)}" placeholder="Ask Agent with live context… (/fix, /prove, /design, /add button &quot;Save&quot;, /review, /commit)" />
        <button type="button" class="btn btn-sm btn-primary" id="iabRunBtn">${renderIcon('play', { size: 11 })} Run</button>
      </div>
      <div class="iab-slash-row">
        ${SLASH_CHIPS.map(
          (s) => `<button type="button" class="iab-slash-chip" data-iab-slash="${escapeHtml(s.cmd)}" title="${escapeHtml(s.tip)}">${escapeHtml(s.label)}</button>`
        ).join('')}
      </div>
      ${resultHtml}
    `;

    const input = barEl.querySelector<HTMLInputElement>('#iabPromptInput')!;
    input.addEventListener('input', () => {
      activeInputText = input.value;
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        runPrompt(input.value);
      }
    });
    barEl.querySelector<HTMLButtonElement>('#iabRunBtn')!.onclick = () => runPrompt(input.value);
    barEl.querySelector<HTMLButtonElement>('#iabCloseBtn')!.onclick = () => closeInlineAgentBar();

    barEl.querySelectorAll<HTMLButtonElement>('[data-iab-ctx]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.iabCtx;
        if (k === 'sel') includeSelection = !includeSelection;
        else if (k === 'diag') includeDiagnostics = !includeDiagnostics;
        else if (k === 'vcs') includeVcs = !includeVcs;
        renderBar();
      };
    });

    barEl.querySelectorAll<HTMLButtonElement>('[data-iab-slash]').forEach((b) => {
      b.onclick = () => runPrompt(b.dataset.iabSlash || '/explain');
    });

    barEl.querySelector<HTMLButtonElement>('#iabHandoffMcpBtn')!.onclick = () => {
      const ctxPrefix = formatAgentContextForPrompt(captureLiveAgentContext(state));
      const fullPrompt = `${ctxPrefix}\n\nRequest: ${input.value.trim() || 'Inspect active selection & propose verified improvements.'}`;
      closeInlineAgentBar();
      window.dispatchEvent(new CustomEvent('leanui:handoff-agent-workbench', { detail: { prompt: fullPrompt } }));
    };

    if (activeProp) {
      barEl.querySelector<HTMLButtonElement>('#iabAcceptBtn')?.addEventListener('click', () => {
        applyAgentProposalById(state, callbacks, activeProp.id);
        renderBar();
      });
      barEl.querySelector<HTMLButtonElement>('#iabAcceptCommitBtn')?.addEventListener('click', () => {
        applyAgentProposalById(state, callbacks, activeProp.id, { commitAfter: true });
        renderBar();
      });
      barEl.querySelector<HTMLButtonElement>('#iabOpenDiffBtn')?.addEventListener('click', () => {
        closeInlineAgentBar();
        callbacks.openVisualDiff?.({ proposalId: activeProp.id });
      });
      barEl.querySelector<HTMLButtonElement>('#iabRejectBtn')?.addEventListener('click', () => {
        rejectAgentProposalById(state, callbacks, activeProp.id);
        renderBar();
      });
    }

    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  };

  renderBar();
  if (opts.autoRun && activeInputText.trim()) {
    runPrompt(activeInputText);
  }
}
