import {
  checkoutBranch,
  commitChanges,
  computeWorkingTreeStatus,
  createBranch,
  createVcsRepository,
  discardAllUnstagedChanges,
  discardUnstagedHunk,
  escapeHtml,
  generateConventionalCommitMessage,
  getCommitHistory,
  mergeBranch,
  popStash,
  revertCommitToGraph,
  serializeVcsRepository,
  stageAllChanges,
  stageHunk,
  stashWorkingTree,
  unstageAllChanges,
  unstageHunk,
  type VcsChangeHunk
} from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { connectAndWriteLocalFolder, getConnectedFolderName } from './folder-sync.js';
import { commitToLocalGit, getCachedLocalGitStatus, probeLocalGitBridge } from './git-bridge.js';
import { clearCodeBaselineCache, renderCodePanels } from './code-panels.js';
import { syncLiveCanvasDiffOverlay, toggleAllVisualDiffOverlays } from './graph-diff.js';
import { renderIcon, renderNodeKindIcon } from './icons.js';
import { syncAgenticIdeSignals } from './agent-bridge.js';

let draftCommitMessage = '';
let amendMode = false;
let verifyBeforeCommit = true;
let showLocalGitFiles = false;
let gitProbedOnce = false;

export function resetScmForLoadedGraph(state: StudioState, reason = 'initial snapshot'): void {
  const g = toSpecGraph(state);
  const errors = state.diagnostics.filter((d) => d.severity === 'error').length;
  const warnings = state.diagnostics.filter((d) => d.severity === 'warning').length;
  state.vcs = createVcsRepository(g, {
    branch: 'main',
    message: `chore: ${reason} (${g.title})`,
    author: { name: 'Workspace', kind: 'human' },
    verificationSummary: { errors, warnings, proved: errors === 0 }
  });
  draftCommitMessage = '';
  amendMode = false;
  clearCodeBaselineCache();
}

export function setDraftCommitMessage(msg: string): void {
  draftCommitMessage = msg;
}

function formatRelTime(ts: number): string {
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86400)}d`;
}

export function renderScmPanel(state: StudioState, callbacks: StudioCallbacks): void {
  const host = document.getElementById('scmPanelBody');
  const working = toSpecGraph(state);
  const status = computeWorkingTreeStatus(state.vcs, working);
  const totalDirty = status.stagedCount + status.unstagedCount;

  // Keep topbar branch pill synced even when panel is closed!
  const tbBranch = document.getElementById('topbarBranchName');
  const tbDirty = document.getElementById('topbarDirtyCount');
  if (tbBranch) tbBranch.textContent = status.branch;
  if (tbDirty) {
    tbDirty.hidden = totalDirty === 0;
    tbDirty.textContent = String(totalDirty);
  }
  syncAgenticIdeSignals(state);

  // Probe local Git bridge once lazily in the background
  if (!gitProbedOnce) {
    gitProbedOnce = true;
    void probeLocalGitBridge().then((g) => {
      if (g.available) {
        state.vcs.gitRemote = {
          connected: true,
          mode: 'local_git_api',
          repoName: g.repoName,
          branch: g.branch,
          headSha: g.headSha,
          dirtyFiles: g.dirtyCount,
          lastSyncAt: Date.now()
        };
        renderScmPanel(state, callbacks);
      }
    });
  }

  if (!host) return;

  const history = getCommitHistory(state.vcs, status.branch, 20);
  const branches = Object.values(state.vcs.branches);
  const pendingProposals = state.agentChangeSets.filter((c) => c.status === 'pending' || c.status === 'partial');
  const localGit = getCachedLocalGitStatus();
  const folderName = getConnectedFolderName();

  const renderHunkRow = (h: VcsChangeHunk, isStaged: boolean): string => {
    const letter =
      h.kind === 'node_added' || h.kind === 'edge_added'
        ? 'A'
        : h.kind === 'node_removed' || h.kind === 'edge_removed'
          ? 'D'
          : 'M';
    const cls = letter === 'A' ? 'add' : letter === 'D' ? 'del' : 'mod';
    const ico = h.nodeKind ? renderNodeKindIcon(h.nodeKind, { size: 12 }) : renderIcon('wire', { size: 12 });
    return `
      <div class="scm-hunk-row" data-scm-open-diff="${escapeHtml(h.targetId)}" title="${escapeHtml(h.label)}${h.changedFields?.length ? ` (${h.changedFields.join(', ')})` : ''}">
        <span class="scm-hunk-ico">${ico}</span>
        <span class="scm-hunk-lbl">${escapeHtml(h.label)}</span>
        ${h.proofImpact ? `<span class="scm-proof-pip" title="Formal Proof Change">λ</span>` : ''}
        <span class="scm-hunk-acts">
          <button type="button" class="scm-act-btn" data-scm-explain="${escapeHtml(h.id)}" title="Explain this change with Agent">${renderIcon('sparkle', { size: 11 })}</button>
          <button type="button" class="scm-act-btn" data-scm-diff-hunk="${escapeHtml(h.targetId)}" title="Open Visual Diff">${renderIcon('gitCompare', { size: 11 })}</button>
          ${
            isStaged
              ? `<button type="button" class="scm-act-btn" data-scm-unstage="${escapeHtml(h.id)}" title="Unstage Hunk">${renderIcon('minus', { size: 11 })}</button>`
              : `<button type="button" class="scm-act-btn" data-scm-discard="${escapeHtml(h.id)}" title="Discard Change">${renderIcon('refresh', { size: 11 })}</button>
                 <button type="button" class="scm-act-btn" data-scm-stage="${escapeHtml(h.id)}" title="Stage Hunk">${renderIcon('plus', { size: 11 })}</button>`
          }
        </span>
        <span class="scm-status-badge ${cls}">${letter}</span>
      </div>
    `;
  };

  const gitStatusPill = localGit?.available
    ? `<span class="scm-git-pill connected" title="Connected to local Git repo '${escapeHtml(localGit.repoName || '')}' (${escapeHtml(localGit.branch || '')}@${escapeHtml(localGit.headSha || '')})">${renderIcon('gitBranch', { size: 11 })} Git: ${escapeHtml(localGit.branch || '')}@${escapeHtml(localGit.headSha || '')}</span>`
    : folderName
      ? `<span class="scm-git-pill connected" title="Synced with local folder '${escapeHtml(folderName)}'">${renderIcon('folderOpen', { size: 11 })} ${escapeHtml(folderName)}</span>`
      : `<span class="scm-git-pill" title="Built-in Browser Revision DAG (connect local Git via dev server or Sync Folder)">${renderIcon('gitCommit', { size: 11 })} Browser DAG</span>`;

  host.innerHTML = `
    <div class="scm-top-bar">
      <div class="scm-branch-row">
        <span class="scm-branch-ico">${renderIcon('gitBranch', { size: 13 })}</span>
        <select id="scmBranchSelect" class="select-ctrl scm-branch-select" aria-label="Active Branch">
          ${branches
            .map((b) => `<option value="${escapeHtml(b.name)}"${b.name === status.branch ? ' selected' : ''}>${escapeHtml(b.name)}</option>`)
            .join('')}
        </select>
        <button type="button" class="btn btn-sm" id="scmNewBranchBtn" title="Create New Branch">${renderIcon('plus', { size: 11 })}</button>
        <button type="button" class="btn btn-sm" id="scmMergeBranchBtn" title="3-Way Semantic Merge Branch"${branches.length < 2 ? ' disabled' : ''}>${renderIcon('gitMerge', { size: 11 })}</button>
        <button type="button" class="btn btn-sm" id="scmStashBtn" title="${status.isDirty ? 'Stash Working Changes' : state.vcs.stashes.length ? `Pop Latest Stash (${state.vcs.stashes.length})` : 'Stash Changes'}">${renderIcon('gitStash', { size: 11 })}${state.vcs.stashes.length ? ` ${state.vcs.stashes.length}` : ''}</button>
      </div>
      <div class="scm-meta-row">
        ${gitStatusPill}
        <div class="scm-meta-btns">
          <button type="button" class="btn btn-sm${state.vcsDiffOverlayActive || state.previewDiffOverlayActive || state.designDiffOverlayActive ? ' btn-primary' : ''}" id="scmDiffOverlayBtn" title="Toggle Live Visual Diff Overlay on Graph, Designer &amp; Live Preview">${renderIcon('eye', { size: 11 })} Overlay</button>
          <button type="button" class="btn btn-sm" id="scmOpenDiffBtn" title="Open Full 4-Tab Visual Graph &amp; Code Diff Workbench">${renderIcon('gitCompare', { size: 11 })} Diff</button>
        </div>
      </div>
    </div>

    ${
      pendingProposals.length
        ? `<div class="scm-proposal-box">
            <div class="scm-section-head">
              <span style="display:inline-flex;align-items:center;gap:4px">${renderIcon('sparkle', { size: 12 })} Pending Agent Proposals (${pendingProposals.length})</span>
            </div>
            ${pendingProposals
              .map(
                (p) => `<div class="scm-proposal-card">
                  <div class="scm-prop-title">${escapeHtml(p.title)}</div>
                  <div class="scm-prop-sub">+${p.diff.addedNodes.length} ~${p.diff.modifiedNodes.length} −${p.diff.removedNodes.length} nodes · ${p.hunks.length} hunks</div>
                  <div class="scm-prop-acts">
                    <button type="button" class="btn btn-sm btn-primary" data-scm-prop-accept="${escapeHtml(p.id)}">${renderIcon('check', { size: 11 })} Accept</button>
                    <button type="button" class="btn btn-sm" data-scm-prop-diff="${escapeHtml(p.id)}">${renderIcon('gitCompare', { size: 11 })} Diff</button>
                    <button type="button" class="btn btn-sm" data-scm-prop-reject="${escapeHtml(p.id)}">${renderIcon('close', { size: 11 })}</button>
                  </div>
                </div>`
              )
              .join('')}
          </div>`
        : ''
    }

    <div class="scm-commit-box">
      <div class="scm-commit-input-wrap">
        <input id="scmCommitInput" class="input-ctrl" placeholder="Commit message (⌘Enter)…" value="${escapeHtml(draftCommitMessage)}" aria-label="Commit Message" />
        <button type="button" class="scm-draft-btn" id="scmDraftMsgBtn" title="Draft conventional commit message with Agent">${renderIcon('sparkle', { size: 12 })}</button>
      </div>
      <div class="scm-commit-actions">
        <button type="button" class="btn btn-sm btn-primary" id="scmCommitBtn" style="flex:1"${!status.isDirty && !amendMode ? ' disabled' : ''}>${renderIcon('gitCommit', { size: 12 })} ${amendMode ? 'Amend' : 'Commit'}${status.stagedCount ? ` (${status.stagedCount})` : totalDirty ? ` (${totalDirty})` : ''}</button>
        <label class="scm-chk" title="Amend HEAD commit"><input type="checkbox" id="scmAmendChk"${amendMode ? ' checked' : ''} />Amend</label>
        <label class="scm-chk" title="Warn if static verifier has errors"><input type="checkbox" id="scmVerifyChk"${verifyBeforeCommit ? ' checked' : ''} />Verify</label>
      </div>
    </div>

    <div class="scm-section">
      <div class="scm-section-head">
        <span>Staged Changes (${status.stagedCount})</span>
        <span class="scm-sec-acts">
          ${status.stagedCount ? `<button type="button" class="scm-act-btn" id="scmUnstageAllBtn" title="Unstage All">${renderIcon('minus', { size: 11 })}</button>` : ''}
        </span>
      </div>
      <div class="scm-hunk-list">
        ${status.stagedHunks.length ? status.stagedHunks.map((h) => renderHunkRow(h, true)).join('') : `<div class="scm-empty-hint">No staged hunks</div>`}
      </div>
    </div>

    <div class="scm-section">
      <div class="scm-section-head">
        <span>Changes (${status.unstagedCount})</span>
        <span class="scm-sec-acts">
          <button type="button" class="scm-act-btn" id="scmReviewAgentBtn" title="Review all changes with Agent"${!status.isDirty ? ' disabled' : ''}>${renderIcon('sparkle', { size: 11 })}</button>
          <button type="button" class="scm-act-btn" id="scmDiscardAllBtn" title="Discard All Unstaged Changes"${!status.unstagedCount ? ' disabled' : ''}>${renderIcon('refresh', { size: 11 })}</button>
          <button type="button" class="scm-act-btn" id="scmStageAllBtn" title="Stage All Changes"${!status.unstagedCount ? ' disabled' : ''}>${renderIcon('plus', { size: 11 })}</button>
        </span>
      </div>
      <div class="scm-hunk-list">
        ${status.unstagedHunks.length ? status.unstagedHunks.map((h) => renderHunkRow(h, false)).join('') : `<div class="scm-empty-hint">Working tree matches HEAD (${escapeHtml(status.headCommit?.shortId || 'root')})</div>`}
      </div>
    </div>

    <div class="scm-section">
      <div class="scm-section-head">
        <span>Git &amp; Workspace Sync</span>
        <span class="scm-sec-acts">
          <button type="button" class="scm-act-btn" id="scmRefreshGitBtn" title="Refresh Local Git Status">${renderIcon('refresh', { size: 11 })}</button>
          <button type="button" class="scm-act-btn" id="scmExportRepoBtn" title="Export Revision DAG (.leanui-vcs.json)">${renderIcon('download', { size: 11 })}</button>
        </span>
      </div>
      <div class="scm-git-sync-row">
        <button type="button" class="btn btn-sm" id="scmSyncFolderBtn" title="Sync Solution & Generated Targets to Local Git Folder">${renderIcon('folderOpen', { size: 11 })} Sync Folder</button>
        ${
          localGit?.available
            ? `<button type="button" class="btn btn-sm" id="scmToggleLocalFilesBtn">${localGit.dirtyCount || 0} repo file(s)</button>
               <button type="button" class="btn btn-sm" id="scmLocalGitCommitBtn" title="Commit synced files directly to local Git repository">Git Commit</button>`
            : ''
        }
      </div>
      ${
        localGit?.available && showLocalGitFiles && localGit.files?.length
          ? `<div class="scm-local-files">
              ${localGit.files
                .slice(0, 14)
                .map(
                  (f) => `<div class="scm-local-file"><span class="scm-status-badge mod">${escapeHtml(f.status)}</span><span class="mono">${escapeHtml(f.path)}</span></div>`
                )
                .join('')}
            </div>`
          : ''
      }
    </div>

    <div class="scm-section">
      <div class="scm-section-head">
        <span>Commit History (${history.length})</span>
      </div>
      <div class="scm-history-list">
        ${history
          .map((c, idx) => {
            const isHead = idx === 0;
            const verPill = c.verificationSummary
              ? c.verificationSummary.errors === 0
                ? `<span class="scm-ver-ok" title="Verified 0 errors">✓</span>`
                : `<span class="scm-ver-err" title="${c.verificationSummary.errors} errors">!</span>`
              : '';
            return `<div class="scm-commit-row${isHead ? ' is-head' : ''}">
              <div class="scm-commit-top">
                <span class="scm-sha mono">${escapeHtml(c.shortId)}</span>
                <span class="scm-author-ico" title="${escapeHtml(c.author.name)} (${c.author.kind})">${renderIcon(c.author.kind === 'agent' ? 'agent' : 'gitCommit', { size: 11 })}</span>
                <span class="scm-commit-msg" title="${escapeHtml(c.message)}">${escapeHtml(c.message)}</span>
                ${verPill}
                <span class="scm-commit-time">${formatRelTime(c.timestamp)}</span>
              </div>
              <div class="scm-commit-acts">
                <button type="button" class="btn btn-sm" data-scm-diff-commit="${escapeHtml(c.id)}">Diff vs Working</button>
                ${!isHead ? `<button type="button" class="btn btn-sm" data-scm-restore-commit="${escapeHtml(c.id)}">Restore</button>` : ''}
                ${c.parentIds.length ? `<button type="button" class="btn btn-sm" data-scm-revert-commit="${escapeHtml(c.id)}">Revert</button>` : ''}
              </div>
            </div>`;
          })
          .join('')}
      </div>
    </div>
  `;

  // Bind interactions cleanly
  const msgInput = host.querySelector<HTMLInputElement>('#scmCommitInput')!;
  msgInput.addEventListener('input', () => {
    draftCommitMessage = msgInput.value;
  });
  msgInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      host.querySelector<HTMLButtonElement>('#scmCommitBtn')?.click();
    }
  });

  host.querySelector<HTMLInputElement>('#scmAmendChk')?.addEventListener('change', (e) => {
    amendMode = (e.target as HTMLInputElement).checked;
    renderScmPanel(state, callbacks);
  });
  host.querySelector<HTMLInputElement>('#scmVerifyChk')?.addEventListener('change', (e) => {
    verifyBeforeCommit = (e.target as HTMLInputElement).checked;
  });

  host.querySelector<HTMLButtonElement>('#scmDraftMsgBtn')?.addEventListener('click', () => {
    const diff = status.stagedDiff.hasChanges ? status.stagedDiff : status.totalDiff;
    draftCommitMessage = generateConventionalCommitMessage(diff);
    renderScmPanel(state, callbacks);
    showToast(`Agent drafted commit message`);
  });

  host.querySelector<HTMLButtonElement>('#scmCommitBtn')?.addEventListener('click', () => {
    const errors = state.diagnostics.filter((d) => d.severity === 'error').length;
    const warnings = state.diagnostics.filter((d) => d.severity === 'warning').length;
    if (verifyBeforeCommit && errors > 0) {
      showToast(`Commit blocked: ${errors} verifier error(s) — fix with Agent (⌘I /fix) or uncheck Verify`);
      return;
    }
    const res = commitChanges(state.vcs, toSpecGraph(state), {
      message: draftCommitMessage,
      amend: amendMode,
      author: { name: 'Developer', kind: 'human' },
      stageAllIfEmpty: true,
      verificationSummary: { errors, warnings, proved: errors === 0 }
    });
    if (!res.ok) {
      showToast(res.error || 'Nothing to commit');
      return;
    }
    draftCommitMessage = '';
    amendMode = false;
    clearCodeBaselineCache();
    renderCodePanels(state, callbacks);
    syncLiveCanvasDiffOverlay(state, callbacks);
    renderScmPanel(state, callbacks);
    showToast(`Committed ${res.commit!.shortId}: ${res.commit!.message}`);
  });

  host.querySelector<HTMLSelectElement>('#scmBranchSelect')?.addEventListener('change', (e) => {
    const target = (e.target as HTMLSelectElement).value;
    const res = checkoutBranch(state.vcs, target);
    if (!res.ok || !res.snapshot) {
      showToast(res.error || 'Checkout failed');
      return;
    }
    callbacks.recordHistory();
    state.appTitle = res.snapshot.title;
    state.nodes = res.snapshot.nodes;
    state.edges = res.snapshot.edges;
    clearCodeBaselineCache();
    callbacks.refreshAll({ rebuildPreview: true });
    syncLiveCanvasDiffOverlay(state, callbacks);
    renderScmPanel(state, callbacks);
    showToast(`Checked out branch '${target}'`);
  });

  host.querySelector<HTMLButtonElement>('#scmNewBranchBtn')?.addEventListener('click', () => {
    const name = window.prompt('New branch name:', `feat/${status.branch === 'main' ? 'update' : 'exp'}`);
    if (!name) return;
    const res = createBranch(state.vcs, name, { checkout: true });
    if (!res.ok) {
      showToast(res.error || 'Failed to create branch');
      return;
    }
    renderScmPanel(state, callbacks);
    showToast(`Created & switched to branch '${name.trim()}'`);
  });

  host.querySelector<HTMLButtonElement>('#scmMergeBranchBtn')?.addEventListener('click', () => {
    const others = branches.map((b) => b.name).filter((n) => n !== status.branch);
    if (!others.length) return;
    const src = window.prompt(`Merge which branch into '${status.branch}'?\nAvailable: ${others.join(', ')}`, others[0]);
    if (!src || !state.vcs.branches[src]) return;
    const mRes = mergeBranch(state.vcs, src);
    if (!mRes.ok) {
      showToast(mRes.summary);
      return;
    }
    callbacks.recordHistory();
    state.nodes = mRes.mergedGraph.nodes;
    state.edges = mRes.mergedGraph.edges;
    callbacks.refreshAll({ rebuildPreview: true });
    syncLiveCanvasDiffOverlay(state, callbacks);
    renderScmPanel(state, callbacks);
    showToast(mRes.summary);
  });

  host.querySelector<HTMLButtonElement>('#scmStashBtn')?.addEventListener('click', () => {
    if (status.isDirty) {
      const res = stashWorkingTree(state.vcs, toSpecGraph(state));
      if (res.ok && res.cleanSnapshot) {
        callbacks.recordHistory();
        state.nodes = res.cleanSnapshot.nodes;
        state.edges = res.cleanSnapshot.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        syncLiveCanvasDiffOverlay(state, callbacks);
        renderScmPanel(state, callbacks);
        showToast(`Stashed changes (${state.vcs.stashes.length} saved)`);
      }
    } else if (state.vcs.stashes.length > 0) {
      const pop = popStash(state.vcs);
      if (pop.ok && pop.snapshot) {
        callbacks.recordHistory();
        state.nodes = pop.snapshot.nodes;
        state.edges = pop.snapshot.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        syncLiveCanvasDiffOverlay(state, callbacks);
        renderScmPanel(state, callbacks);
        showToast(`Restored stash: ${pop.stash!.message}`);
      }
    } else {
      showToast('Working tree is clean and no stashes saved');
    }
  });

  host.querySelector<HTMLButtonElement>('#scmDiffOverlayBtn')?.addEventListener('click', () => {
    toggleAllVisualDiffOverlays(state, callbacks);
    renderCodePanels(state, callbacks);
  });

  host.querySelector<HTMLButtonElement>('#scmOpenDiffBtn')?.addEventListener('click', () => {
    callbacks.openVisualDiff?.();
  });

  host.querySelector<HTMLButtonElement>('#scmStageAllBtn')?.addEventListener('click', () => {
    stageAllChanges(state.vcs, toSpecGraph(state));
    renderScmPanel(state, callbacks);
  });
  host.querySelector<HTMLButtonElement>('#scmUnstageAllBtn')?.addEventListener('click', () => {
    unstageAllChanges(state.vcs);
    renderScmPanel(state, callbacks);
  });
  host.querySelector<HTMLButtonElement>('#scmDiscardAllBtn')?.addEventListener('click', () => {
    const clean = discardAllUnstagedChanges(state.vcs);
    if (!clean) return;
    callbacks.recordHistory();
    state.nodes = clean.nodes;
    state.edges = clean.edges;
    callbacks.refreshAll({ rebuildPreview: true });
    syncLiveCanvasDiffOverlay(state, callbacks);
    renderScmPanel(state, callbacks);
    showToast('Discarded unstaged changes');
  });
  host.querySelector<HTMLButtonElement>('#scmReviewAgentBtn')?.addEventListener('click', () => {
    callbacks.openInlineAgent?.({ initialPrompt: '/review', autoRun: true, source: 'scm-panel' });
  });

  // Per-hunk buttons
  host.querySelectorAll<HTMLButtonElement>('[data-scm-stage]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      stageHunk(state.vcs, toSpecGraph(state), b.dataset.scmStage!);
      renderScmPanel(state, callbacks);
    };
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-unstage]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      unstageHunk(state.vcs, toSpecGraph(state), b.dataset.scmUnstage!);
      renderScmPanel(state, callbacks);
    };
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-discard]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      const next = discardUnstagedHunk(state.vcs, toSpecGraph(state), b.dataset.scmDiscard!);
      if (next) {
        callbacks.recordHistory();
        state.nodes = next.nodes;
        state.edges = next.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        syncLiveCanvasDiffOverlay(state, callbacks);
        renderScmPanel(state, callbacks);
      }
    };
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-diff-hunk]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      callbacks.openVisualDiff?.({ initialTab: 'nodes', focusNodeId: b.dataset.scmDiffHunk });
    };
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-explain]').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      callbacks.openInlineAgent?.({ initialPrompt: '/review', autoRun: true, source: 'scm-hunk' });
    };
  });
  host.querySelectorAll<HTMLElement>('[data-scm-open-diff]').forEach((row) => {
    row.onclick = () => {
      callbacks.openVisualDiff?.({ initialTab: 'nodes', focusNodeId: row.dataset.scmOpenDiff });
    };
  });

  // Pending Agent Proposals actions
  host.querySelectorAll<HTMLButtonElement>('[data-scm-prop-accept]').forEach((b) => {
    b.onclick = () => callbacks.applyProposalChangeSet?.(b.dataset.scmPropAccept!);
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-prop-diff]').forEach((b) => {
    b.onclick = () => callbacks.openVisualDiff?.({ proposalId: b.dataset.scmPropDiff });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-prop-reject]').forEach((b) => {
    b.onclick = () => callbacks.rejectProposalChangeSet?.(b.dataset.scmPropReject!);
  });

  // Git & Folder Sync buttons
  host.querySelector<HTMLButtonElement>('#scmSyncFolderBtn')?.addEventListener('click', () => {
    void connectAndWriteLocalFolder(state.solution, false).then(() => renderScmPanel(state, callbacks));
  });
  host.querySelector<HTMLButtonElement>('#scmRefreshGitBtn')?.addEventListener('click', () => {
    void probeLocalGitBridge().then((g) => {
      showToast(g.available ? `Git refreshed: ${g.branch}@${g.headSha} (${g.dirtyCount} dirty)` : 'Local Git bridge offline (using Browser DAG)');
      renderScmPanel(state, callbacks);
    });
  });
  host.querySelector<HTMLButtonElement>('#scmExportRepoBtn')?.addEventListener('click', () => {
    downloadFile(`${state.appTitle || 'workspace'}.leanui-vcs.json`, serializeVcsRepository(state.vcs), 'application/json;charset=utf-8');
    showToast('Exported Revision Control DAG (.leanui-vcs.json)');
  });
  host.querySelector<HTMLButtonElement>('#scmToggleLocalFilesBtn')?.addEventListener('click', () => {
    showLocalGitFiles = !showLocalGitFiles;
    renderScmPanel(state, callbacks);
  });
  host.querySelector<HTMLButtonElement>('#scmLocalGitCommitBtn')?.addEventListener('click', () => {
    const msg = draftCommitMessage.trim() || window.prompt('Local Git commit message:', 'chore: sync LeanUI Studio changes');
    if (!msg) return;
    void commitToLocalGit(msg, true).then((r) => {
      showToast(r.ok ? `Committed to local Git (${r.headSha})` : `Local Git commit failed: ${r.error}`);
      renderScmPanel(state, callbacks);
    });
  });

  // Commit History buttons
  host.querySelectorAll<HTMLButtonElement>('[data-scm-diff-commit]').forEach((b) => {
    b.onclick = () => callbacks.openVisualDiff?.({ baseCommitId: b.dataset.scmDiffCommit });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-restore-commit]').forEach((b) => {
    b.onclick = () => {
      const c = state.vcs.commits[b.dataset.scmRestoreCommit!];
      if (!c) return;
      callbacks.recordHistory();
      state.nodes = JSON.parse(JSON.stringify(c.snapshot.nodes));
      state.edges = JSON.parse(JSON.stringify(c.snapshot.edges));
      callbacks.refreshAll({ rebuildPreview: true });
      syncLiveCanvasDiffOverlay(state, callbacks);
      renderScmPanel(state, callbacks);
      showToast(`Restored working tree to ${c.shortId}`);
    };
  });
  host.querySelectorAll<HTMLButtonElement>('[data-scm-revert-commit]').forEach((b) => {
    b.onclick = () => {
      const next = revertCommitToGraph(state.vcs, b.dataset.scmRevertCommit!, toSpecGraph(state));
      if (!next) return;
      callbacks.recordHistory();
      state.nodes = next.nodes;
      state.edges = next.edges;
      callbacks.refreshAll({ rebuildPreview: true });
      syncLiveCanvasDiffOverlay(state, callbacks);
      renderScmPanel(state, callbacks);
      showToast(`Reverted commit ${b.dataset.scmRevertCommit!.slice(0, 7)}`);
    };
  });
}
