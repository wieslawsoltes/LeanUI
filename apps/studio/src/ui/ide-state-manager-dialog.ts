import {
  IDE_PROJECT_COLORS,
  IDE_PROJECT_ICONS,
  IDE_STATE_SCHEMA_VERSION,
  escapeHtml,
  type IdeStateDiffResult,
  type IdeStateRecordMeta,
  type IdeStateRestoreReport,
  type IdeWorkProject
} from '@leanui/core';
import { showToast } from './dom.js';
import { ideStateManager, studioStateRegistry } from './ide-state-manager.js';

let activeDialog: HTMLDialogElement | null = null;
let unsubscribeManager: (() => void) | null = null;

type StateFilterKind = 'all' | 'snapshot' | 'state' | 'checkpoint';
type DrawerView =
  | null
  | { kind: 'diff'; diff: IdeStateDiffResult; recordId: string }
  | { kind: 'selective'; record: IdeStateRecordMeta; selectedSlices: Set<string> }
  | { kind: 'report'; report: IdeStateRestoreReport }
  | { kind: 'new_project' }
  | { kind: 'edit_project'; project: IdeWorkProject };

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatRelativeTime(iso: string): string {
  try {
    const dt = new Date(iso);
    const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
    if (diffSec < 10) return 'just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export function openIdeStateManagerDialog(opts?: { initialTab?: 'states' | 'new_project' }): void {
  if (activeDialog) {
    activeDialog.close();
    activeDialog.remove();
    activeDialog = null;
  }
  unsubscribeManager?.();
  unsubscribeManager = null;

  const dialog = document.createElement('dialog');
  dialog.className = 'ism-dialog';
  dialog.id = 'ideStateManagerDialog';
  document.body.appendChild(dialog);
  activeDialog = dialog;

  let searchQuery = '';
  let kindFilter: StateFilterKind = 'all';
  let captureName = '';
  let captureTags = '';
  let captureDesc = '';
  let drawer: DrawerView = opts?.initialTab === 'new_project' ? { kind: 'new_project' } : null;
  let newProjName = '';
  let newProjDesc = '';
  let newProjColor: string = IDE_PROJECT_COLORS[0];
  let newProjIcon: string = IDE_PROJECT_ICONS[0];
  let busyMessage: string | null = null;

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,.leanui-state.json,.leanui-projects.json,.leanui-sln.json,application/json';
  fileInput.hidden = true;
  dialog.appendChild(fileInput);

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    void file.text().then(async (raw) => {
      try {
        busyMessage = `Importing ${file.name}…`;
        render();
        const res = await ideStateManager.importRawJsonText(raw, { restoreImmediately: true });
        busyMessage = null;
        if (res.kind === 'archive') {
          showToast(`✓ Imported ${res.importedProjectCount} project(s) & ${res.importedRecordCount} state(s)`);
        } else if (res.restoreReport) {
          drawer = { kind: 'report', report: res.restoreReport };
          showToast(`✓ Restored ${res.restoreReport.envelopeName} (${res.restoreReport.restoredSlices.length} slices)`);
        }
        render();
      } catch (err) {
        busyMessage = null;
        showToast(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
        render();
      }
    });
  });

  const closeDialog = () => {
    unsubscribeManager?.();
    unsubscribeManager = null;
    if (dialog.open) dialog.close();
    dialog.remove();
    if (activeDialog === dialog) activeDialog = null;
  };

  const renderDrawer = (): string => {
    if (!drawer) return '';

    if (drawer.kind === 'new_project' || drawer.kind === 'edit_project') {
      const isEdit = drawer.kind === 'edit_project';
      return `
        <div class="ism-drawer">
          <div class="ism-drawer-head">
            <strong>${isEdit ? '✎ Edit Work Project' : '+ New IDE Work Project'}</strong>
            <button type="button" class="ism-btn ism-btn-ghost" data-ism-close-drawer>Close</button>
          </div>
          <div class="ism-drawer-grid">
            <label class="ism-field">
              <span>Project Name</span>
              <input type="text" id="ismProjName" class="ism-input" value="${escapeHtml(newProjName)}" placeholder="e.g. Checkout Refactor, LLVM Pass Audit, Mobile Polish…" />
            </label>
            <label class="ism-field">
              <span>Description (optional)</span>
              <input type="text" id="ismProjDesc" class="ism-input" value="${escapeHtml(newProjDesc)}" placeholder="Notes about the states & snapshots organized here" />
            </label>
          </div>
          <div class="ism-picker-row">
            <span class="ism-lbl">Icon:</span>
            ${IDE_PROJECT_ICONS.map(
              (ico) =>
                `<button type="button" class="ism-chip${newProjIcon === ico ? ' active' : ''}" data-ism-proj-icon="${escapeHtml(ico)}">${ico}</button>`
            ).join('')}
            <span class="ism-lbl" style="margin-left:8px">Color:</span>
            ${IDE_PROJECT_COLORS.map(
              (col) =>
                `<button type="button" class="ism-color-dot${newProjColor === col ? ' active' : ''}" data-ism-proj-color="${col}" style="background:${col}" aria-label="Color ${col}"></button>`
            ).join('')}
          </div>
          <div class="ism-drawer-acts">
            <button type="button" class="ism-btn" data-ism-close-drawer>Cancel</button>
            <button type="button" class="ism-btn ism-btn-primary" id="ismSaveProjBtn">${isEdit ? '✓ Save Project' : '+ Create Project'}</button>
          </div>
        </div>
      `;
    }

    if (drawer.kind === 'selective') {
      const slices = studioStateRegistry.listSlices();
      const rec = drawer.record;
      const sel = drawer.selectedSlices;
      return `
        <div class="ism-drawer">
          <div class="ism-drawer-head">
            <strong>⚙ Selective Restore — ${escapeHtml(rec.name)}</strong>
            <div class="ism-inline-acts">
              <button type="button" class="ism-chip" data-ism-sel-preset="all">All (${slices.length})</button>
              <button type="button" class="ism-chip" data-ism-sel-preset="layout">Layout Only</button>
              <button type="button" class="ism-chip" data-ism-sel-preset="runtime">Running State &amp; Debug</button>
              <button type="button" class="ism-chip" data-ism-sel-preset="solution">Solution &amp; Tabs</button>
              <button type="button" class="ism-btn ism-btn-ghost" data-ism-close-drawer>×</button>
            </div>
          </div>
          <p class="ism-muted">Choose exact feature slices to restore. Unchecked features keep their current live IDE state.</p>
          <div class="ism-slice-grid">
            ${slices
              .map((s) => {
                const present = rec.summary.sliceIds.includes(s.id);
                const checked = sel.has(s.id);
                return `<label class="ism-slice-card${checked ? ' active' : ''}${present ? '' : ' is-absent'}">
                  <input type="checkbox" data-ism-slice-chk="${escapeHtml(s.id)}" ${checked ? 'checked' : ''} />
                  <span class="ism-slice-info">
                    <strong>${escapeHtml(s.label)} <span class="ism-ver-tag">v${s.version}</span></strong>
                    <small>${escapeHtml(s.description || s.category)}${present ? '' : ' · (will initialize default)'}</small>
                  </span>
                </label>`;
              })
              .join('')}
          </div>
          <div class="ism-drawer-acts">
            <button type="button" class="ism-btn" data-ism-close-drawer>Cancel</button>
            <button type="button" class="ism-btn ism-btn-primary" id="ismApplySelectiveBtn" ${sel.size === 0 ? 'disabled' : ''}>▶ Restore ${sel.size} Selected Slice${sel.size === 1 ? '' : 's'}</button>
          </div>
        </div>
      `;
    }

    if (drawer.kind === 'diff') {
      const diff = drawer.diff;
      return `
        <div class="ism-drawer">
          <div class="ism-drawer-head">
            <strong>⇄ State Diff: ${escapeHtml(diff.fromName)} → ${escapeHtml(diff.toName)} (${diff.changedSliceCount}/${diff.totalSliceCount} changed)</strong>
            <button type="button" class="ism-btn ism-btn-ghost" data-ism-close-drawer>×</button>
          </div>
          <div class="ism-diff-list">
            ${diff.slices
              .map(
                (s) => `<div class="ism-diff-row is-${s.status}">
                  <span class="ism-diff-badge">${s.status.toUpperCase()}</span>
                  <div class="ism-diff-body">
                    <strong>${escapeHtml(s.label)}</strong>
                    ${s.details.length > 0 ? `<div class="ism-diff-details">${s.details.map((d) => `<span>• ${escapeHtml(d)}</span>`).join('')}</div>` : '<span class="ism-muted">Identical</span>'}
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      `;
    }

    if (drawer.kind === 'report') {
      const rep = drawer.report;
      return `
        <div class="ism-drawer">
          <div class="ism-drawer-head">
            <strong>✓ Restore &amp; Compatibility Report — ${escapeHtml(rep.envelopeName)}</strong>
            <button type="button" class="ism-btn ism-btn-ghost" data-ism-close-drawer>×</button>
          </div>
          <div class="ism-report-stats">
            <span class="ism-pill ok">Restored: ${rep.restoredSlices.length} slices</span>
            <span class="ism-pill">Schema: v${rep.sourceSchemaVersion} → v${rep.targetSchemaVersion}</span>
            ${rep.skippedSlices.length > 0 ? `<span class="ism-pill">Skipped: ${rep.skippedSlices.length}</span>` : ''}
            ${rep.preservedUnknownSlices.length > 0 ? `<span class="ism-pill accent">Preserved Forward Slices: ${rep.preservedUnknownSlices.join(', ')}</span>` : ''}
          </div>
          ${
            rep.notices.length > 0
              ? `<div class="ism-notices">${rep.notices
                  .map(
                    (n) =>
                      `<div class="ism-notice is-${n.level}"><strong>[${escapeHtml(n.code)}]</strong> ${escapeHtml(n.message)}</div>`
                  )
                  .join('')}</div>`
              : `<p class="ism-muted">Exact 1:1 restore completed with zero compatibility warnings.</p>`
          }
        </div>
      `;
    }

    return '';
  };

  const render = () => {
    const projects = ideStateManager.listProjects();
    const activeProject = ideStateManager.getActiveProject() || projects[0];
    const allRecords = activeProject ? ideStateManager.listRecords(activeProject.id) : [];
    const q = searchQuery.trim().toLowerCase();
    const filteredRecords = allRecords.filter((rec) => {
      if (kindFilter !== 'all' && rec.kind !== kindFilter) return false;
      if (!q) return true;
      return `${rec.name} ${rec.description || ''} ${rec.tags.join(' ')} ${rec.summary.solutionName} ${rec.summary.centerStageMode} ${rec.summary.activeModuleName}`
        .toLowerCase()
        .includes(q);
    });

    const ctx = ideStateManager.getContext();
    const liveSlnName = ctx?.state.solution.name || 'Workspace';
    const liveStage = ctx?.state.centerStageMode || 'graph';
    const liveStep = ctx?.state.runtimeStep ?? 0;
    const totalSlices = studioStateRegistry.listSlices().length;
    const autoSaveOn = ideStateManager.isAutoSaveEnabled();
    const safetyCpOn = ideStateManager.isSafetyCheckpointEnabled();

    const scrollShell = dialog.querySelector<HTMLElement>('.ism-main');
    const prevScroll = scrollShell?.scrollTop ?? 0;

    dialog.innerHTML = `
      <div class="ism-shell">
        <header class="ism-head">
          <div class="ism-head-left">
            <h2 class="ism-title">💾 IDE State &amp; Snapshot Manager</h2>
            <p class="ism-sub">
              Save, version, snapshot &amp; restore the entire LeanUI IDE (Solution, Layout, Tabs, Simulation, Debugger, Previews, Terminals &amp; Preferences) · Schema <strong>v${IDE_STATE_SCHEMA_VERSION}</strong> · <strong>${totalSlices}</strong> extensible slices
            </p>
          </div>
          <div class="ism-head-acts">
            <button type="button" class="ism-btn" id="ismLoadFileBtn" title="Load .leanui-state.json, .leanui-projects.json, or .leanui-sln.json">⬆ Load File…</button>
            <button type="button" class="ism-btn" id="ismSaveFileBtn" title="Save entire current IDE state to .leanui-state.json">⬇ Save File</button>
            <button type="button" class="ism-btn ism-icon-btn" id="ismCloseBtn" aria-label="Close">×</button>
          </div>
        </header>

        <div class="ism-live-strip">
          <div class="ism-live-pills">
            <span class="ism-pill accent"><strong>Live IDE:</strong> ${escapeHtml(liveSlnName)}</span>
            <span class="ism-pill">Stage: ${escapeHtml(liveStage)}</span>
            <span class="ism-pill">Runtime Step #${liveStep}</span>
            <span class="ism-pill">${totalSlices} Feature Slices</span>
          </div>
          <div class="ism-live-toggles">
            <label class="ism-toggle-lbl" title="Automatically save every IDE layout, split pane, dock, editor & panel change and restore it on page refresh">
              <input type="checkbox" id="ismAutoSaveChk" ${autoSaveOn ? 'checked' : ''} />
              <span>Auto-Save &amp; Restore Layout</span>
            </label>
            <label class="ism-toggle-lbl" title="Automatically take a safety checkpoint before restoring any snapshot">
              <input type="checkbox" id="ismSafetyCpChk" ${safetyCpOn ? 'checked' : ''} />
              <span>Safety Checkpoint</span>
            </label>
          </div>
        </div>

        ${busyMessage ? `<div class="ism-busy">${escapeHtml(busyMessage)}</div>` : ''}

        <div class="ism-body">
          <aside class="ism-sidebar">
            <div class="ism-side-head">
              <span class="ism-side-title">WORK PROJECTS (${projects.length})</span>
              <button type="button" class="ism-btn ism-btn-xs ism-btn-primary" id="ismNewProjectBtn">+ Project</button>
            </div>
            <div class="ism-proj-list scroller">
              ${projects
                .map((p) => {
                  const cnt = ideStateManager.countRecordsInProject(p.id);
                  const active = activeProject?.id === p.id;
                  return `<div class="ism-proj-row${active ? ' active' : ''}" data-ism-proj="${escapeHtml(p.id)}">
                    <span class="ism-proj-ico" style="border-color:${escapeHtml(p.color)}">${escapeHtml(p.icon)}</span>
                    <div class="ism-proj-meta">
                      <span class="ism-proj-name">${escapeHtml(p.name)}</span>
                      <span class="ism-proj-sub">${cnt} state${cnt === 1 ? '' : 's'}</span>
                    </div>
                    <div class="ism-proj-acts">
                      <button type="button" class="ism-mini-btn" data-ism-proj-edit="${escapeHtml(p.id)}" title="Edit project">✎</button>
                      <button type="button" class="ism-mini-btn" data-ism-proj-export="${escapeHtml(p.id)}" title="Export project archive (.leanui-projects.json)">⬇</button>
                      ${projects.length > 1 ? `<button type="button" class="ism-mini-btn danger" data-ism-proj-del="${escapeHtml(p.id)}" title="Delete project">×</button>` : ''}
                    </div>
                  </div>`;
                })
                .join('')}
            </div>
            <div class="ism-side-foot">
              <button type="button" class="ism-btn ism-btn-xs" id="ismExportAllProjectsBtn" style="width:100%">📦 Export All Projects (.leanui-projects.json)</button>
            </div>
          </aside>

          <main class="ism-main scroller">
            ${renderDrawer()}

            <section class="ism-capture-box">
              <div class="ism-capture-head">
                <div>
                  <strong>${escapeHtml(activeProject?.icon || '📁')} ${escapeHtml(activeProject?.name || 'Workspace')}</strong>
                  ${activeProject?.description ? `<span class="ism-muted"> — ${escapeHtml(activeProject.description)}</span>` : ''}
                </div>
                <span class="ism-muted">${allRecords.length} saved item${allRecords.length === 1 ? '' : 's'}</span>
              </div>
              <div class="ism-capture-form">
                <input type="text" id="ismCaptureName" class="ism-input" value="${escapeHtml(captureName)}" placeholder="Snapshot or state name (e.g. Before LLVM Refactor, Debug Breakpoint #8)…" />
                <input type="text" id="ismCaptureTags" class="ism-input ism-input-tags" value="${escapeHtml(captureTags)}" placeholder="Tags (comma-separated)…" />
                <button type="button" class="ism-btn ism-btn-primary" id="ismTakeSnapshotBtn">📸 Take Snapshot</button>
                <button type="button" class="ism-btn" id="ismSaveNamedStateBtn">💾 Save State</button>
              </div>
            </section>

            <div class="ism-filter-bar">
              <div class="ism-filter-chips">
                <button type="button" class="ism-chip${kindFilter === 'all' ? ' active' : ''}" data-ism-filter="all">All (${allRecords.length})</button>
                <button type="button" class="ism-chip${kindFilter === 'snapshot' ? ' active' : ''}" data-ism-filter="snapshot">📸 Snapshots</button>
                <button type="button" class="ism-chip${kindFilter === 'state' ? ' active' : ''}" data-ism-filter="state">💾 Saved States</button>
                <button type="button" class="ism-chip${kindFilter === 'checkpoint' ? ' active' : ''}" data-ism-filter="checkpoint">🛡 Checkpoints</button>
              </div>
              <input type="search" id="ismSearchInput" class="ism-input ism-search" value="${escapeHtml(searchQuery)}" placeholder="Filter states by name, tag, solution, stage…" />
            </div>

            ${
              filteredRecords.length === 0
                ? `<div class="ism-empty">
                    <div class="ism-empty-ico">💾</div>
                    <h3>No saved IDE states or snapshots in "${escapeHtml(activeProject?.name || 'this project')}" yet</h3>
                    <p>Click <strong>📸 Take Snapshot</strong> above to capture your exact running IDE layout, solution, simulation step, debugger breakpoints, previews, terminals &amp; preferences — or click <strong>⬆ Load File…</strong> to import a <code>.leanui-state.json</code> file.</p>
                  </div>`
                : `<div class="ism-record-list">
                    ${filteredRecords
                      .map((rec) => {
                        const isActiveState = activeProject?.activeStateId === rec.id;
                        const kindLabel =
                          rec.kind === 'snapshot'
                            ? 'SNAPSHOT'
                            : rec.kind === 'checkpoint'
                              ? 'CHECKPOINT'
                              : 'STATE';
                        return `<article class="ism-card${isActiveState ? ' is-current' : ''}${rec.pinned ? ' is-pinned' : ''}" data-ism-rec="${escapeHtml(rec.id)}">
                          <div class="ism-card-top">
                            <div class="ism-card-title-wrap">
                              <span class="ism-kind-badge is-${rec.kind}">${kindLabel}</span>
                              <strong class="ism-card-title">${rec.pinned ? '📌 ' : ''}${escapeHtml(rec.name)}</strong>
                              <span class="ism-ver-tag">v${rec.summary.schemaVersion}</span>
                              ${isActiveState ? `<span class="ism-active-badge">Active</span>` : ''}
                            </div>
                            <span class="ism-card-time" title="${escapeHtml(rec.updatedAt)}">${escapeHtml(formatRelativeTime(rec.updatedAt))} · ${formatBytes(rec.summary.byteSize)}</span>
                          </div>
                          ${rec.description ? `<p class="ism-card-desc">${escapeHtml(rec.description)}</p>` : ''}
                          <div class="ism-card-telemetry">
                            <span>⊞ ${escapeHtml(rec.summary.solutionName)} (${rec.summary.projectCount}p/${rec.summary.moduleCount}m)</span>
                            <span>◈ ${escapeHtml(rec.summary.centerStageMode)}</span>
                            <span>◫ ${rec.summary.openTabCount} tab${rec.summary.openTabCount === 1 ? '' : 's'}</span>
                            <span>Layout: ${escapeHtml(rec.summary.dockPreset)}</span>
                            <span>Step #${rec.summary.runtimeStep}</span>
                            <span>&gt;_ ${rec.summary.terminalCount} term · ▶ ${rec.summary.previewPaneCount} prev</span>
                          </div>
                          ${
                            rec.tags.length > 0
                              ? `<div class="ism-card-tags">${rec.tags.map((t) => `<span class="ism-tag">#${escapeHtml(t)}</span>`).join('')}</div>`
                              : ''
                          }
                          <div class="ism-card-acts">
                            <button type="button" class="ism-btn ism-btn-xs ism-btn-primary" data-ism-restore="${escapeHtml(rec.id)}">▶ Restore All</button>
                            <button type="button" class="ism-btn ism-btn-xs" data-ism-selective="${escapeHtml(rec.id)}">⚙ Selective…</button>
                            <button type="button" class="ism-btn ism-btn-xs" data-ism-overwrite="${escapeHtml(rec.id)}" title="Overwrite with current live IDE state">⟳ Update</button>
                            <button type="button" class="ism-btn ism-btn-xs" data-ism-diff="${escapeHtml(rec.id)}" title="Compare against live IDE state">⇄ Diff Live</button>
                            <button type="button" class="ism-btn ism-btn-xs" data-ism-export="${escapeHtml(rec.id)}" title="Download .leanui-state.json">⬇ File</button>
                            <button type="button" class="ism-btn ism-btn-xs" data-ism-pin="${escapeHtml(rec.id)}" title="${rec.pinned ? 'Unpin' : 'Pin'}">${rec.pinned ? 'Unpin' : '📌'}</button>
                            <button type="button" class="ism-btn ism-btn-xs" data-ism-clone="${escapeHtml(rec.id)}" title="Duplicate snapshot">⧉</button>
                            <button type="button" class="ism-btn ism-btn-xs ism-btn-danger" data-ism-del="${escapeHtml(rec.id)}" title="Delete">🗑</button>
                          </div>
                        </article>`;
                      })
                      .join('')}
                  </div>`
            }
          </main>
        </div>

        <footer class="ism-foot">
          <span class="ism-muted">Backward &amp; forward compatible · Unknown feature slices preserved losslessly across versions · Stored in IndexedDB + exportable to disk</span>
          <div class="ism-foot-acts">
            <button type="button" class="ism-btn" id="ismRestoreLastLiveBtn" title="Restore the last auto-saved live browser session">↺ Restore Auto-Saved Session</button>
            <button type="button" class="ism-btn" id="ismResetLayoutBtn" title="Reset docks, split panes &amp; ratios, stage mode, and panel UI to defaults (keeps your current Solution &amp; saved snapshots)">↺ Reset Layout</button>
            <button type="button" class="ism-btn ism-btn-danger" id="ismResetDefaultStateBtn" title="Reset ALL ${totalSlices} IDE feature slices (default Enterprise Suite solution, layout, splits, runtime &amp; preferences) to factory defaults">↺ Reset to Default State</button>
            <button type="button" class="ism-btn ism-btn-primary" id="ismDoneBtn">Done</button>
          </div>
        </footer>
      </div>
    `;

    // Re-attach hidden file input
    dialog.appendChild(fileInput);

    const newScrollShell = dialog.querySelector<HTMLElement>('.ism-main');
    if (newScrollShell) newScrollShell.scrollTop = prevScroll;

    wireEvents();
  };

  const wireEvents = () => {
    dialog.querySelector('#ismCloseBtn')?.addEventListener('click', closeDialog);
    dialog.querySelector('#ismDoneBtn')?.addEventListener('click', closeDialog);

    dialog.querySelector('#ismSaveFileBtn')?.addEventListener('click', () => {
      void ideStateManager.saveCurrentStateToDisk({
        name: captureName.trim() || undefined,
        saveAs: true
      });
    });

    dialog.querySelector('#ismLoadFileBtn')?.addEventListener('click', () => {
      void ideStateManager.openStateFileFromDisk(fileInput, { restoreImmediately: true }).then((ok) => {
        if (ok) {
          const rep = ideStateManager.getLastRestoreReport();
          if (rep) drawer = { kind: 'report', report: rep };
          render();
        }
      });
    });

    dialog.querySelector<HTMLInputElement>('#ismAutoSaveChk')?.addEventListener('change', (e) => {
      const enabled = (e.target as HTMLInputElement).checked;
      void ideStateManager.setAutoSaveEnabled(enabled).then(() => {
        if (enabled) ideStateManager.flushLiveAutoSaveSync();
      });
    });

    dialog.querySelector<HTMLInputElement>('#ismSafetyCpChk')?.addEventListener('change', (e) => {
      void ideStateManager.setSafetyCheckpointEnabled((e.target as HTMLInputElement).checked);
    });

    dialog.querySelector('#ismRestoreLastLiveBtn')?.addEventListener('click', () => {
      void ideStateManager.restoreLastLiveSession().then((rep) => {
        if (!rep) {
          showToast('No auto-saved session found yet');
          return;
        }
        drawer = { kind: 'report', report: rep };
        showToast(`↺ Restored auto-saved session (${rep.restoredSlices.length} slices)`);
        render();
      });
    });

    dialog.querySelector('#ismResetLayoutBtn')?.addEventListener('click', () => {
      busyMessage = 'Resetting IDE layout, docks, split panes & panel UI to defaults…';
      render();
      void ideStateManager
        .resetLayoutToDefault({ createSafetyCheckpoint: false })
        .then((rep) => {
          busyMessage = '';
          drawer = { kind: 'report', report: rep };
          showToast(`↺ Reset IDE layout to defaults (${rep.restoredSlices.length} layout slices)`);
          render();
        })
        .catch((err) => {
          busyMessage = '';
          showToast(`Failed to reset layout: ${err instanceof Error ? err.message : String(err)}`);
          render();
        });
    });

    dialog.querySelector('#ismResetDefaultStateBtn')?.addEventListener('click', () => {
      const cpNote = ideStateManager.isSafetyCheckpointEnabled()
        ? '\n\nA safety checkpoint of your current session will be saved first.'
        : '';
      if (
        !window.confirm(
          `Reset the entire LeanUI IDE (Solution, Layout, Splits, Docks, Editors, Runtime & Preferences) back to factory defaults?${cpNote}`
        )
      ) {
        return;
      }
      busyMessage = 'Resetting all IDE slices to factory default state…';
      render();
      void ideStateManager
        .resetToDefaultState()
        .then((rep) => {
          busyMessage = '';
          drawer = { kind: 'report', report: rep };
          showToast(`↺ Reset IDE to factory default state (${rep.restoredSlices.length} slices)`);
          render();
        })
        .catch((err) => {
          busyMessage = '';
          showToast(`Failed to reset IDE state: ${err instanceof Error ? err.message : String(err)}`);
          render();
        });
    });

    // Work Projects
    dialog.querySelector('#ismNewProjectBtn')?.addEventListener('click', () => {
      newProjName = '';
      newProjDesc = '';
      newProjColor = IDE_PROJECT_COLORS[ideStateManager.listProjects().length % IDE_PROJECT_COLORS.length];
      newProjIcon = IDE_PROJECT_ICONS[ideStateManager.listProjects().length % IDE_PROJECT_ICONS.length];
      drawer = { kind: 'new_project' };
      render();
      dialog.querySelector<HTMLInputElement>('#ismProjName')?.focus();
    });

    dialog.querySelector('#ismExportAllProjectsBtn')?.addEventListener('click', () => {
      void ideStateManager.exportProjectsArchiveToDisk('all');
    });

    dialog.querySelectorAll<HTMLElement>('[data-ism-proj]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        const pid = row.dataset.ismProj!;
        void ideStateManager.setActiveProject(pid);
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-proj-edit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const proj = ideStateManager.listProjects().find((p) => p.id === btn.dataset.ismProjEdit);
        if (!proj) return;
        newProjName = proj.name;
        newProjDesc = proj.description || '';
        newProjColor = proj.color;
        newProjIcon = proj.icon;
        drawer = { kind: 'edit_project', project: proj };
        render();
        dialog.querySelector<HTMLInputElement>('#ismProjName')?.focus();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-proj-export]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        void ideStateManager.exportProjectsArchiveToDisk(btn.dataset.ismProjExport!);
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-proj-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.ismProjDel!;
        const proj = ideStateManager.listProjects().find((p) => p.id === pid);
        if (!proj) return;
        if (!window.confirm(`Delete project "${proj.name}" and all its saved states/snapshots?`)) return;
        void ideStateManager.deleteProject(pid);
      });
    });

    // Capture Form
    dialog.querySelector<HTMLInputElement>('#ismCaptureName')?.addEventListener('input', (e) => {
      captureName = (e.target as HTMLInputElement).value;
    });
    dialog.querySelector<HTMLInputElement>('#ismCaptureTags')?.addEventListener('input', (e) => {
      captureTags = (e.target as HTMLInputElement).value;
    });

    const handleCapture = async (kind: 'snapshot' | 'state') => {
      const tags = captureTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const name =
        captureName.trim() ||
        (kind === 'snapshot'
          ? `${ideStateManager.getContext()?.state.appTitle || 'IDE'} Snapshot (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
          : `${ideStateManager.getContext()?.state.solution.name || 'Workspace'} State`);
      const saved = await ideStateManager.captureAndSave({
        name,
        description: captureDesc.trim() || undefined,
        kind,
        tags
      });
      captureName = '';
      captureTags = '';
      captureDesc = '';
      showToast(`${kind === 'snapshot' ? '📸 Snapshot' : '💾 State'} saved: ${saved.name}`);
      render();
    };

    dialog.querySelector('#ismTakeSnapshotBtn')?.addEventListener('click', () => void handleCapture('snapshot'));
    dialog.querySelector('#ismSaveNamedStateBtn')?.addEventListener('click', () => void handleCapture('state'));

    // Filter & Search
    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        kindFilter = btn.dataset.ismFilter as StateFilterKind;
        render();
      });
    });

    dialog.querySelector<HTMLInputElement>('#ismSearchInput')?.addEventListener('input', (e) => {
      searchQuery = (e.target as HTMLInputElement).value;
      render();
      const inp = dialog.querySelector<HTMLInputElement>('#ismSearchInput');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });

    // Record Actions
    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-restore]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.ismRestore!;
        void ideStateManager.restoreRecord(rid).then((rep) => {
          drawer = { kind: 'report', report: rep };
          showToast(`✓ Restored "${rep.envelopeName}" (${rep.restoredSlices.length} feature slices)`);
          render();
        });
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-selective]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.ismSelective!;
        const rec = ideStateManager.listRecords().find((r) => r.id === rid);
        if (!rec) return;
        drawer = {
          kind: 'selective',
          record: rec,
          selectedSlices: new Set(studioStateRegistry.listSlices().map((s) => s.id))
        };
        render();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-overwrite]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.ismOverwrite!;
        const rec = ideStateManager.listRecords().find((r) => r.id === rid);
        if (!rec) return;
        void ideStateManager
          .captureAndSave({
            name: rec.name,
            description: rec.description,
            kind: rec.kind === 'snapshot' ? 'snapshot' : 'state',
            tags: rec.tags,
            projectId: rec.projectId,
            overwriteRecordId: rec.id
          })
          .then(() => showToast(`⟳ Updated "${rec.name}" with current live IDE state`));
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.ismDiff!;
        void ideStateManager.diffRecordAgainstLive(rid).then((diff) => {
          if (!diff) return;
          drawer = { kind: 'diff', diff, recordId: rid };
          render();
        });
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-export]').forEach((btn) => {
      btn.addEventListener('click', () => {
        void ideStateManager.exportRecordToDisk(btn.dataset.ismExport!);
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-pin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.ismPin!;
        const rec = ideStateManager.listRecords().find((r) => r.id === rid);
        if (!rec) return;
        void ideStateManager.updateRecordMeta(rid, { pinned: !rec.pinned });
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-clone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        void ideStateManager.duplicateRecord(btn.dataset.ismClone!).then((c) => {
          if (c) showToast(`⧉ Duplicated snapshot: ${c.name}`);
        });
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.ismDel!;
        const rec = ideStateManager.listRecords().find((r) => r.id === rid);
        if (!rec) return;
        void ideStateManager.deleteRecord(rid).then(() => showToast(`🗑 Deleted "${rec.name}"`));
      });
    });

    // Drawer Controls
    dialog.querySelectorAll('[data-ism-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        drawer = null;
        render();
      });
    });

    dialog.querySelector<HTMLInputElement>('#ismProjName')?.addEventListener('input', (e) => {
      newProjName = (e.target as HTMLInputElement).value;
    });
    dialog.querySelector<HTMLInputElement>('#ismProjDesc')?.addEventListener('input', (e) => {
      newProjDesc = (e.target as HTMLInputElement).value;
    });
    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-proj-icon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        newProjIcon = btn.dataset.ismProjIcon!;
        render();
      });
    });
    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-proj-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        newProjColor = btn.dataset.ismProjColor!;
        render();
      });
    });
    dialog.querySelector('#ismSaveProjBtn')?.addEventListener('click', () => {
      const name = newProjName.trim();
      if (!name) {
        showToast('Please enter a project name');
        return;
      }
      if (drawer?.kind === 'edit_project') {
        const pid = drawer.project.id;
        drawer = null;
        void ideStateManager.updateProject(pid, {
          name,
          description: newProjDesc,
          color: newProjColor,
          icon: newProjIcon
        });
      } else {
        drawer = null;
        void ideStateManager
          .createProject({ name, description: newProjDesc, color: newProjColor, icon: newProjIcon })
          .then((p) => showToast(`✓ Created Work Project "${p.name}"`));
      }
    });

    // Selective Restore Checkboxes
    dialog.querySelectorAll<HTMLInputElement>('[data-ism-slice-chk]').forEach((chk) => {
      chk.addEventListener('change', () => {
        if (drawer?.kind !== 'selective') return;
        const sid = chk.dataset.ismSliceChk!;
        if (chk.checked) drawer.selectedSlices.add(sid);
        else drawer.selectedSlices.delete(sid);
        render();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-ism-sel-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (drawer?.kind !== 'selective') return;
        const preset = btn.dataset.ismSelPreset!;
        const all = studioStateRegistry.listSlices().map((s) => s.id);
        if (preset === 'all') drawer.selectedSlices = new Set(all);
        else if (preset === 'layout') drawer.selectedSlices = new Set(['dockLayout', 'docSplit', 'multiPreview', 'spatialCanvas', 'preferences']);
        else if (preset === 'runtime') drawer.selectedSlices = new Set(['runtime', 'debugger', 'terminal', 'testing']);
        else if (preset === 'solution') drawer.selectedSlices = new Set(['solution', 'workspace', 'editor', 'vcs']);
        render();
      });
    });

    dialog.querySelector('#ismApplySelectiveBtn')?.addEventListener('click', () => {
      if (drawer?.kind !== 'selective' || drawer.selectedSlices.size === 0) return;
      const rid = drawer.record.id;
      const onlySliceIds = [...drawer.selectedSlices];
      void ideStateManager.restoreRecord(rid, { onlySliceIds }).then((rep) => {
        drawer = { kind: 'report', report: rep };
        showToast(`✓ Selectively restored ${rep.restoredSlices.length} slice(s)`);
        render();
      });
    });
  };

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialog();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) closeDialog();
  });

  unsubscribeManager = ideStateManager.subscribe(() => render());
  render();
  dialog.showModal();
}
