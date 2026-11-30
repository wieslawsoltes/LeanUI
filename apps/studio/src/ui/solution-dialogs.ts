import {
  MODULE_TEMPLATES,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  createDefaultSolution,
  createModuleFromTemplate,
  createProjectFromTemplate,
  createSolutionFromTemplate,
  escapeHtml,
  findModuleInSolution,
  findProjectInSolution,
  getAllModules,
  getProjectFolders,
  moveModuleToFolder,
  normalizeFolderPath,
  sanitizeIdent,
  serializeSolution,
  type ModuleKind,
  type ModuleTemplateCategory
} from '@leanui/core';
import { syncActiveModuleToSolution, syncActiveSubProgramBack, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { connectAndWriteLocalFolder, getConnectedFolderName, isFolderSyncSupported, openSolutionFromLocalFolder } from './folder-sync.js';
import {
  clearActiveSolutionFileHandle,
  deleteSavedSolutionFromBrowser,
  getActiveSolutionFileName,
  listSavedSolutions,
  loadSavedSolutionFromBrowser,
  openSolutionFromDisk,
  saveSolutionToBrowser,
  saveSolutionToDisk
} from './solution-store.js';

export const MODULE_KIND_META: Record<ModuleKind, { icon: string; color: string; label: string }> = {
  screen: { icon: '▣', color: '#06b6d4', label: 'View / Screen' },
  viewmodel: { icon: 'λ', color: '#8b5cf6', label: 'ViewModel' },
  component: { icon: '❖', color: '#3b82f6', label: 'Component' },
  control_template: { icon: '◫', color: '#d946ef', label: 'Control Template' },
  proof: { icon: '⊢', color: '#10b981', label: 'Lean 4 Proof' },
  design: { icon: '◈', color: '#e11d48', label: 'Design & i18n' },
  data: { icon: '⛁', color: '#f97316', label: 'Data & Query' },
  workflow: { icon: '⇄', color: '#f59e0b', label: 'Workflow / FSM' },
  domain: { icon: '⬡', color: '#0ea5e9', label: 'Domain & ORM' },
  service: { icon: '⚙', color: '#8b5cf6', label: 'Service / DI' }
};

function expandProjectAndFolder(state: StudioState, projectId: string, folderPath?: string): void {
  state.explorerExpandedIds.add(projectId);
  if (!folderPath) return;
  const parts = normalizeFolderPath(folderPath, '').split('/').filter(Boolean);
  let acc = '';
  for (const seg of parts) {
    acc = acc ? `${acc}/${seg}` : seg;
    state.explorerExpandedIds.add(`${projectId}::folder::${acc}`);
  }
}

function getOrCreateDialog(id: string, extraClass = ''): HTMLDialogElement {
  let dlg = document.getElementById(id) as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = id;
    dlg.className = `studio-dialog ${extraClass}`.trim();
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg!.close();
    });
  }
  return dlg;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.round(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.round(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

/* =========================================================================
 * 1. SOLUTION HUB DIALOG (Create New Solution + Open / Manage / Sync)
 * ========================================================================= */
export function openSolutionHubDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  initialTab: 'create' | 'open' = 'create'
): void {
  const dlg = getOrCreateDialog('solutionHubDialog', 'sln-hub-dialog');
  let activeTab: 'create' | 'open' = initialTab;
  let selectedTplId = SOLUTION_TEMPLATES[0].id;
  let slnName = 'MyVerifiedApp';
  let slnDesc = '';

  const render = () => {
    const saved = listSavedSolutions();
    const activeFile = getActiveSolutionFileName();
    const connectedFolder = getConnectedFolderName();
    const folderSupported = isFolderSyncSupported();

    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <div class="dialog-title">Solution Manager — Create, Open &amp; Save</div>
          <div class="dialog-subtitle">
            Active: <strong>${escapeHtml(state.solution.name)}</strong> (${state.solution.projects.length} projects • ${getAllModules(state.solution).length} modules)
            ${activeFile ? ` • File: <code>${escapeHtml(activeFile)}</code>` : ''}
            ${connectedFolder ? ` • Folder: <code>${escapeHtml(connectedFolder)}</code>` : ''}
          </div>
        </div>
        <div class="dialog-header-actions">
          <div class="sln-hub-tabs" role="tablist">
            <button type="button" class="btn btn-sm${activeTab === 'create' ? ' btn-hero' : ''}" data-hub-tab="create">+ Create New Solution</button>
            <button type="button" class="btn btn-sm${activeTab === 'open' ? ' btn-hero' : ''}" data-hub-tab="open">📂 Open &amp; Saved (${saved.length})</button>
          </div>
          <button type="button" class="btn btn-sm" id="slnHubCloseBtn">✕</button>
        </div>
      </div>

      <div class="sln-hub-body scroller">
        ${
          activeTab === 'create'
            ? `
          <div class="sln-form-bar">
            <label class="sln-field" style="flex:1.2">
              <span>Solution Name</span>
              <input id="slnNewNameInput" class="input-ctrl" value="${escapeHtml(slnName)}" placeholder="e.g. AcmeVerifiedSuite" />
            </label>
            <label class="sln-field" style="flex:1.8">
              <span>Description (optional)</span>
              <input id="slnNewDescInput" class="input-ctrl" value="${escapeHtml(slnDesc)}" placeholder="Brief summary of this formally verified solution…" />
            </label>
          </div>
          <div class="sln-section-label">Choose a Solution Architecture Template (${SOLUTION_TEMPLATES.length})</div>
          <div class="sln-tpl-grid">
            ${SOLUTION_TEMPLATES.map(
              (tpl) => `
              <button type="button" class="sln-tpl-card${tpl.id === selectedTplId ? ' selected' : ''}" data-sln-tpl="${escapeHtml(tpl.id)}">
                <div class="sln-tpl-top">
                  <span class="sln-tpl-name">${escapeHtml(tpl.name)}</span>
                  <span class="sln-tpl-badge">${escapeHtml(tpl.badge)}</span>
                </div>
                <div class="sln-tpl-cat">${escapeHtml(tpl.category)}</div>
                <p class="sln-tpl-desc">${escapeHtml(tpl.description)}</p>
                <div class="sln-tpl-tags">
                  ${tpl.projectsSummary.map((p) => `<span class="sln-mini-tag">${escapeHtml(p)}</span>`).join('')}
                </div>
              </button>
            `
            ).join('')}
          </div>
        `
            : `
          <div class="sln-quick-io-row">
            <button type="button" class="btn btn-hero" id="slnHubOpenFileBtn">📂 Open .leanui-sln.json File…</button>
            <button type="button" class="btn" id="slnHubOpenFolderBtn" ${folderSupported ? '' : 'title="Requires Chrome/Edge File System Access API"'}>📁 Open Local Folder…</button>
            <button type="button" class="btn" id="slnHubSaveFileBtn">💾 Save Active (.leanui-sln.json)</button>
            <button type="button" class="btn" id="slnHubSaveAsBtn">⬇ Save As…</button>
            <button type="button" class="btn" id="slnHubSyncFolderBtn">⇄ Save to Local Folder…</button>
            <button type="button" class="btn btn-ghost" id="slnHubLoadDefaultBtn">↺ Built-In Enterprise Suite</button>
          </div>

          <div class="sln-section-label">Saved Workspace Solutions in Browser (${saved.length})</div>
          ${
            saved.length === 0
              ? `<div class="sln-empty-box">No custom solutions saved in this browser yet. Click <strong>Create New Solution</strong> or <strong>Save Active</strong> to build your workspace library.</div>`
              : `<div class="sln-saved-list">
                ${saved
                  .map((entry) => {
                    const isCurrent = entry.id === state.solution.id;
                    return `
                    <div class="sln-saved-row${isCurrent ? ' current' : ''}">
                      <div class="sln-saved-info">
                        <div class="sln-saved-name">
                          <span>${escapeHtml(entry.name)}</span>
                          ${isCurrent ? `<span class="sln-cur-pill">Active</span>` : ''}
                        </div>
                        <div class="sln-saved-meta">
                          ${entry.projectCount} proj • ${entry.moduleCount} mod • Updated ${escapeHtml(formatRelativeTime(entry.updatedAt))}
                          ${entry.description ? ` — ${escapeHtml(entry.description)}` : ''}
                        </div>
                      </div>
                      <div class="sln-saved-actions">
                        ${!isCurrent ? `<button type="button" class="btn btn-sm btn-hero" data-open-saved="${escapeHtml(entry.id)}">Open</button>` : ''}
                        <button type="button" class="btn btn-sm" data-export-saved="${escapeHtml(entry.id)}" title="Download .leanui-sln.json">⬇</button>
                        <button type="button" class="btn btn-sm" data-del-saved="${escapeHtml(entry.id)}" title="Remove from browser library">✕</button>
                      </div>
                    </div>
                  `;
                  })
                  .join('')}
              </div>`
          }
        `
        }
      </div>

      <div class="sln-dialog-footer">
        <span class="sln-footer-hint">Tip: Press <code>Cmd/Ctrl+S</code> anytime to save, or drag &amp; drop a <code>.leanui-sln.json</code> file onto the Solution Explorer.</span>
        <div class="dialog-header-actions">
          <button type="button" class="btn" id="slnHubCancelBtn">Close</button>
          ${
            activeTab === 'create'
              ? `<button type="button" class="btn btn-hero" id="slnHubCreateBtn">✓ Create Solution</button>`
              : ''
          }
        </div>
      </div>
    `;

    dlg.querySelector('#slnHubCloseBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#slnHubCancelBtn')?.addEventListener('click', () => dlg.close());

    dlg.querySelectorAll<HTMLButtonElement>('[data-hub-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = (btn.dataset.hubTab as 'create' | 'open') || 'create';
        render();
      });
    });

    if (activeTab === 'create') {
      const nameInp = dlg.querySelector<HTMLInputElement>('#slnNewNameInput');
      const descInp = dlg.querySelector<HTMLInputElement>('#slnNewDescInput');
      nameInp?.addEventListener('input', () => {
        slnName = nameInp.value;
      });
      descInp?.addEventListener('input', () => {
        slnDesc = descInp.value;
      });

      const doCreate = () => {
        const finalName = (slnName || 'NewSolution').trim();
        const created = createSolutionFromTemplate(selectedTplId, finalName, slnDesc);
        clearActiveSolutionFileHandle();
        saveSolutionToBrowser(created);
        callbacks.loadSolution(created);
        dlg.close();
        showToast(`✓ Created Solution '${created.name}' (${created.projects.length} proj, ${getAllModules(created).length} mod)`);
      };

      dlg.querySelectorAll<HTMLButtonElement>('[data-sln-tpl]').forEach((card) => {
        card.addEventListener('click', () => {
          selectedTplId = card.dataset.slnTpl || SOLUTION_TEMPLATES[0].id;
          render();
        });
        card.addEventListener('dblclick', () => {
          selectedTplId = card.dataset.slnTpl || SOLUTION_TEMPLATES[0].id;
          doCreate();
        });
      });

      dlg.querySelector('#slnHubCreateBtn')?.addEventListener('click', doCreate);
    } else {
      dlg.querySelector('#slnHubOpenFileBtn')?.addEventListener('click', async () => {
        const fallback = document.getElementById('loadSolutionInput') as HTMLInputElement | null;
        if (!fallback) return;
        const loaded = await openSolutionFromDisk(fallback);
        if (loaded) {
          callbacks.loadSolution(loaded);
          dlg.close();
          showToast(`✓ Opened Solution '${loaded.name}'`);
        } else {
          dlg.close();
        }
      });

      dlg.querySelector('#slnHubOpenFolderBtn')?.addEventListener('click', async () => {
        const loaded = await openSolutionFromLocalFolder();
        if (loaded) {
          saveSolutionToBrowser(loaded);
          callbacks.loadSolution(loaded);
          dlg.close();
        }
      });

      dlg.querySelector('#slnHubSaveFileBtn')?.addEventListener('click', async () => {
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        await saveSolutionToDisk(state.solution, { saveAs: false });
        render();
      });

      dlg.querySelector('#slnHubSaveAsBtn')?.addEventListener('click', async () => {
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        await saveSolutionToDisk(state.solution, { saveAs: true });
        render();
      });

      dlg.querySelector('#slnHubSyncFolderBtn')?.addEventListener('click', async () => {
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        await connectAndWriteLocalFolder(state.solution, true);
        render();
      });

      dlg.querySelector('#slnHubLoadDefaultBtn')?.addEventListener('click', () => {
        const def = createDefaultSolution();
        clearActiveSolutionFileHandle();
        saveSolutionToBrowser(def);
        callbacks.loadSolution(def);
        dlg.close();
        showToast('Loaded built-in LeanUI Enterprise Suite');
      });

      dlg.querySelectorAll<HTMLButtonElement>('[data-open-saved]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.openSaved!;
          const sln = loadSavedSolutionFromBrowser(id);
          if (!sln) {
            showToast('Could not read saved solution from browser storage');
            return;
          }
          clearActiveSolutionFileHandle();
          callbacks.loadSolution(sln);
          dlg.close();
          showToast(`✓ Opened '${sln.name}'`);
        });
      });

      dlg.querySelectorAll<HTMLButtonElement>('[data-export-saved]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.exportSaved!;
          const sln = id === state.solution.id ? state.solution : loadSavedSolutionFromBrowser(id);
          if (!sln) return;
          const fn = `${sanitizeIdent(sln.name, 'LeanUISolution')}.leanui-sln.json`;
          downloadFile(fn, serializeSolution(sln), 'application/json;charset=utf-8');
          showToast(`⬇ Exported ${fn}`);
        });
      });

      dlg.querySelectorAll<HTMLButtonElement>('[data-del-saved]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.delSaved!;
          deleteSavedSolutionFromBrowser(id);
          render();
          showToast('Removed solution from browser library');
        });
      });
    }
  };

  render();
  if (!dlg.open) dlg.showModal();
}

/* =========================================================================
 * 2. ADD PROJECT FROM TEMPLATE DIALOG
 * ========================================================================= */
export function openNewProjectDialog(state: StudioState, callbacks: StudioCallbacks): void {
  const dlg = getOrCreateDialog('newProjectDialog', 'sln-hub-dialog');
  let selectedTplId = PROJECT_TEMPLATES[0].id;
  let projName = `Domain${state.solution.projects.length + 1}`;
  let projNs = projName;
  let nsEdited = false;
  let projColor = PROJECT_TEMPLATES[0].color;
  const selectedRefs = new Set<string>(state.solution.projects[0] ? [state.solution.projects[0].id] : []);

  const swatches = ['#3b82f6', '#8b5cf6', '#d946ef', '#10b981', '#e11d48', '#f97316', '#06b6d4', '#f59e0b'];

  const render = () => {
    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <div class="dialog-title">Add New Project to "${escapeHtml(state.solution.name)}"</div>
          <div class="dialog-subtitle">Choose a structured project blueprint with pre-organized folders and verified starter modules</div>
        </div>
        <button type="button" class="btn btn-sm" id="newProjCloseBtn">✕</button>
      </div>

      <div class="sln-hub-body scroller">
        <div class="sln-section-label">Project Templates (${PROJECT_TEMPLATES.length})</div>
        <div class="sln-tpl-grid">
          ${PROJECT_TEMPLATES.map(
            (tpl) => `
            <button type="button" class="sln-tpl-card${tpl.id === selectedTplId ? ' selected' : ''}" data-proj-tpl="${escapeHtml(tpl.id)}">
              <div class="sln-tpl-top">
                <span class="sln-tpl-name"><span class="dot" style="background:${escapeHtml(tpl.color)};display:inline-block;margin-right:6px"></span>${escapeHtml(tpl.name)}</span>
              </div>
              <p class="sln-tpl-desc">${escapeHtml(tpl.description)}</p>
              <div class="sln-tpl-tags">
                ${tpl.folders.map((f) => `<span class="sln-mini-tag">📁 ${escapeHtml(f)}</span>`).join('')}
              </div>
            </button>
          `
          ).join('')}
        </div>

        <div class="sln-form-bar" style="margin-top:12px">
          <label class="sln-field" style="flex:1.2">
            <span>Project Name</span>
            <input id="newProjNameInp" class="input-ctrl" value="${escapeHtml(projName)}" placeholder="e.g. BillingUI" />
          </label>
          <label class="sln-field" style="flex:1">
            <span>Lean 4 Namespace</span>
            <input id="newProjNsInp" class="input-ctrl mono" value="${escapeHtml(projNs)}" placeholder="e.g. Billing" />
          </label>
          <div class="sln-field">
            <span>Accent Color</span>
            <div class="sln-swatches">
              ${swatches
                .map(
                  (c) =>
                    `<button type="button" class="sln-swatch${c === projColor ? ' active' : ''}" data-swatch="${c}" style="background:${c}" aria-label="Color ${c}"></button>`
                )
                .join('')}
            </div>
          </div>
        </div>

        ${
          state.solution.projects.length > 0
            ? `
          <div class="sln-section-label" style="margin-top:10px">Project References (for cross-module imports)</div>
          <div class="sln-ref-chips">
            ${state.solution.projects
              .map(
                (p) => `
              <label class="sln-ref-check">
                <input type="checkbox" data-proj-ref="${escapeHtml(p.id)}" ${selectedRefs.has(p.id) ? 'checked' : ''} />
                <span class="dot" style="background:${escapeHtml(p.color)}"></span>
                <span>${escapeHtml(p.name)}</span>
              </label>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }
      </div>

      <div class="sln-dialog-footer">
        <span class="sln-footer-hint">All starter modules are formally verified with 0 errors out of the box.</span>
        <div class="dialog-header-actions">
          <button type="button" class="btn" id="newProjCancelBtn">Cancel</button>
          <button type="button" class="btn btn-hero" id="newProjCreateBtn">✓ Add Project</button>
        </div>
      </div>
    `;

    dlg.querySelector('#newProjCloseBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#newProjCancelBtn')?.addEventListener('click', () => dlg.close());

    const nameInp = dlg.querySelector<HTMLInputElement>('#newProjNameInp');
    const nsInp = dlg.querySelector<HTMLInputElement>('#newProjNsInp');
    nameInp?.addEventListener('input', () => {
      projName = nameInp.value;
      if (!nsEdited) {
        projNs = sanitizeIdent(projName, 'Project');
        if (nsInp) nsInp.value = projNs;
      }
    });
    nsInp?.addEventListener('input', () => {
      nsEdited = true;
      projNs = nsInp.value;
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-proj-tpl]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedTplId = card.dataset.projTpl || PROJECT_TEMPLATES[0].id;
        const tpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTplId);
        if (tpl) projColor = tpl.color;
        render();
      });
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-swatch]').forEach((sw) => {
      sw.addEventListener('click', () => {
        projColor = sw.dataset.swatch || projColor;
        render();
      });
    });

    dlg.querySelectorAll<HTMLInputElement>('[data-proj-ref]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.projRef!;
        if (cb.checked) selectedRefs.add(id);
        else selectedRefs.delete(id);
      });
    });

    dlg.querySelector('#newProjCreateBtn')?.addEventListener('click', () => {
      const proj = createProjectFromTemplate(state.solution, selectedTplId, projName || 'NewProject', {
        namespace: projNs || projName,
        color: projColor,
        references: [...selectedRefs]
      });
      state.explorerExpandedIds.add(proj.id);
      for (const f of proj.folders ?? []) expandProjectAndFolder(state, proj.id, f);
      for (const m of proj.modules) expandProjectAndFolder(state, proj.id, m.folder);
      saveSolutionToBrowser(state.solution);
      if (proj.modules[0]) callbacks.openModuleTab(proj.modules[0].id);
      callbacks.verifyEntireSolution();
      dlg.close();
      showToast(`✓ Added Project '${proj.name}' (${proj.modules.length} starter modules)`);
    });
  };

  render();
  if (!dlg.open) dlg.showModal();
}

/* =========================================================================
 * 3. ADD ITEM / MODULE FROM TEMPLATE DIALOG (All 14 Supported Types!)
 * ========================================================================= */
export function openNewItemDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  defaults?: { projectId?: string; folder?: string; category?: ModuleTemplateCategory | 'All' }
): void {
  if (state.solution.projects.length === 0) {
    showToast('Create a Project first before adding items');
    openNewProjectDialog(state, callbacks);
    return;
  }

  const dlg = getOrCreateDialog('newItemDialog', 'sln-hub-dialog');
  const activeProjId =
    defaults?.projectId ||
    state.solution.projects.find((p) => p.modules.some((m) => m.id === state.activeModuleId))?.id ||
    state.solution.projects[0].id;

  const categories: Array<ModuleTemplateCategory | 'All'> = [
    'All',
    'Views',
    'ViewModels',
    'Components',
    'Control Templates',
    'Proofs',
    'Design',
    'Data',
    'Workflows'
  ];

  let activeCat: ModuleTemplateCategory | 'All' = defaults?.category ?? 'All';
  let selectedTplId =
    (activeCat !== 'All' ? MODULE_TEMPLATES.find((t) => t.category === activeCat)?.id : MODULE_TEMPLATES[0].id) ||
    MODULE_TEMPLATES[0].id;
  let targetProjectId = activeProjId;
  let folderEdited = Boolean(defaults?.folder);
  let targetFolder = defaults?.folder || MODULE_TEMPLATES.find((t) => t.id === selectedTplId)?.defaultFolder || 'Views';
  let nameEdited = false;
  let itemName = MODULE_TEMPLATES.find((t) => t.id === selectedTplId)?.defaultName || 'NewModule';

  const render = () => {
    const visible =
      activeCat === 'All' ? MODULE_TEMPLATES : MODULE_TEMPLATES.filter((t) => t.category === activeCat);
    const targetProj = findProjectInSolution(state.solution, targetProjectId) || state.solution.projects[0];
    const existingFolders = targetProj ? getProjectFolders(targetProj) : ['Views'];

    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <div class="dialog-title">Add New Item to Solution</div>
          <div class="dialog-subtitle">Choose from all 14 verified templates: Views, ViewModels, Components, Control Templates, Lean 4 Proofs, Design, Data &amp; Workflows</div>
        </div>
        <button type="button" class="btn btn-sm" id="newItemCloseBtn">✕</button>
      </div>

      <div class="sln-hub-body scroller">
        <div class="sln-cat-bar">
          ${categories
            .map(
              (c) =>
                `<button type="button" class="filter-chip${c === activeCat ? ' active' : ''}" data-item-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
            )
            .join('')}
        </div>

        <div class="sln-tpl-grid sln-item-grid">
          ${visible
            .map((tpl) => {
              const meta = MODULE_KIND_META[tpl.kind];
              return `
              <button type="button" class="sln-tpl-card${tpl.id === selectedTplId ? ' selected' : ''}" data-item-tpl="${escapeHtml(tpl.id)}">
                <div class="sln-tpl-top">
                  <span class="sln-tpl-name"><span style="color:${meta.color};margin-right:5px">${meta.icon}</span>${escapeHtml(tpl.name)}</span>
                  <span class="sln-tpl-badge">${escapeHtml(meta.label)}</span>
                </div>
                <p class="sln-tpl-desc">${escapeHtml(tpl.description)}</p>
                <div class="sln-tpl-tags">
                  <span class="sln-mini-tag">📁 ${escapeHtml(tpl.defaultFolder)}</span>
                  ${tpl.tags.slice(0, 3).map((t) => `<span class="sln-mini-tag">#${escapeHtml(t)}</span>`).join('')}
                </div>
              </button>
            `;
            })
            .join('')}
        </div>

        <div class="sln-form-bar" style="margin-top:12px">
          <label class="sln-field" style="flex:1.2">
            <span>Item / Module Name</span>
            <input id="newItemNameInp" class="input-ctrl mono" value="${escapeHtml(itemName)}" placeholder="e.g. CheckoutView" />
          </label>
          <label class="sln-field" style="flex:1">
            <span>Target Project</span>
            <select id="newItemProjSel" class="select-ctrl">
              ${state.solution.projects
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.id)}"${p.id === targetProjectId ? ' selected' : ''}>${escapeHtml(p.name)} (${escapeHtml(p.namespace)})</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="sln-field" style="flex:1.1">
            <span>Folder Path (supports nested e.g. Views/Admin)</span>
            <input id="newItemFolderInp" class="input-ctrl mono" list="newItemFoldersList" value="${escapeHtml(targetFolder)}" placeholder="Views/Admin" />
            <datalist id="newItemFoldersList">
              ${existingFolders.map((f) => `<option value="${escapeHtml(f)}"></option>`).join('')}
            </datalist>
          </label>
        </div>
      </div>

      <div class="sln-dialog-footer">
        <span class="sln-footer-hint">Double-click any template card to create &amp; open immediately.</span>
        <div class="dialog-header-actions">
          <button type="button" class="btn" id="newItemCancelBtn">Cancel</button>
          <button type="button" class="btn btn-hero" id="newItemCreateBtn">✓ Create &amp; Open</button>
        </div>
      </div>
    `;

    dlg.querySelector('#newItemCloseBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#newItemCancelBtn')?.addEventListener('click', () => dlg.close());

    const nameInp = dlg.querySelector<HTMLInputElement>('#newItemNameInp');
    const folderInp = dlg.querySelector<HTMLInputElement>('#newItemFolderInp');
    const projSel = dlg.querySelector<HTMLSelectElement>('#newItemProjSel');

    nameInp?.addEventListener('input', () => {
      nameEdited = true;
      itemName = nameInp.value;
    });
    folderInp?.addEventListener('input', () => {
      folderEdited = true;
      targetFolder = folderInp.value;
    });
    projSel?.addEventListener('change', () => {
      targetProjectId = projSel.value;
      render();
    });

    const doCreate = () => {
      const mod = createModuleFromTemplate(state.solution, targetProjectId, selectedTplId, itemName, targetFolder);
      if (!mod) return;
      expandProjectAndFolder(state, targetProjectId, mod.folder);
      saveSolutionToBrowser(state.solution);
      callbacks.openModuleTab(mod.id);
      callbacks.verifyEntireSolution();
      dlg.close();
      showToast(`✓ Created ${MODULE_KIND_META[mod.kind].label} '${mod.name}' in ${mod.folder}`);
    };

    dlg.querySelectorAll<HTMLButtonElement>('[data-item-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = (btn.dataset.itemCat as ModuleTemplateCategory | 'All') || 'All';
        const firstInCat =
          activeCat === 'All' ? MODULE_TEMPLATES[0] : MODULE_TEMPLATES.find((t) => t.category === activeCat);
        if (firstInCat) {
          selectedTplId = firstInCat.id;
          if (!nameEdited) itemName = firstInCat.defaultName;
          if (!folderEdited) targetFolder = firstInCat.defaultFolder;
        }
        render();
      });
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-item-tpl]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedTplId = card.dataset.itemTpl || MODULE_TEMPLATES[0].id;
        const tpl = MODULE_TEMPLATES.find((t) => t.id === selectedTplId);
        if (tpl) {
          if (!nameEdited) itemName = tpl.defaultName;
          if (!folderEdited) targetFolder = tpl.defaultFolder;
        }
        render();
      });
      card.addEventListener('dblclick', () => {
        selectedTplId = card.dataset.itemTpl || MODULE_TEMPLATES[0].id;
        doCreate();
      });
    });

    dlg.querySelector('#newItemCreateBtn')?.addEventListener('click', doCreate);
  };

  render();
  if (!dlg.open) dlg.showModal();
}

/* =========================================================================
 * 4. MOVE MODULE TO PROJECT / FOLDER DIALOG
 * ========================================================================= */
export function openMoveModuleDialog(state: StudioState, callbacks: StudioCallbacks, moduleId: string): void {
  const found = findModuleInSolution(state.solution, moduleId);
  if (!found) return;
  const dlg = getOrCreateDialog('moveModuleDialog', 'sln-small-dialog');
  let targetProjectId = found.project.id;
  let targetFolder = found.module.folder;

  const render = () => {
    const proj = findProjectInSolution(state.solution, targetProjectId) || state.solution.projects[0];
    const folders = proj ? getProjectFolders(proj) : ['Views'];

    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <div class="dialog-title">Move "${escapeHtml(found.module.name)}"</div>
          <div class="dialog-subtitle">Reorganize module into any project or nested folder path</div>
        </div>
        <button type="button" class="btn btn-sm" id="moveModCloseBtn">✕</button>
      </div>
      <div class="sln-hub-body" style="padding:14px 16px">
        <div class="sln-form-bar" style="flex-direction:column;gap:10px">
          <label class="sln-field">
            <span>Target Project</span>
            <select id="moveModProjSel" class="select-ctrl">
              ${state.solution.projects
                .map(
                  (p) =>
                    `<option value="${escapeHtml(p.id)}"${p.id === targetProjectId ? ' selected' : ''}>${escapeHtml(p.name)}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="sln-field">
            <span>Target Folder Path</span>
            <input id="moveModFolderInp" class="input-ctrl mono" list="moveModFoldersList" value="${escapeHtml(targetFolder)}" />
            <datalist id="moveModFoldersList">
              ${folders.map((f) => `<option value="${escapeHtml(f)}"></option>`).join('')}
            </datalist>
          </label>
        </div>
      </div>
      <div class="sln-dialog-footer">
        <span></span>
        <div class="dialog-header-actions">
          <button type="button" class="btn" id="moveModCancelBtn">Cancel</button>
          <button type="button" class="btn btn-hero" id="moveModApplyBtn">✓ Move</button>
        </div>
      </div>
    `;

    dlg.querySelector('#moveModCloseBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#moveModCancelBtn')?.addEventListener('click', () => dlg.close());
    const pSel = dlg.querySelector<HTMLSelectElement>('#moveModProjSel');
    const fInp = dlg.querySelector<HTMLInputElement>('#moveModFolderInp');
    pSel?.addEventListener('change', () => {
      targetProjectId = pSel.value;
      render();
    });
    fInp?.addEventListener('input', () => {
      targetFolder = fInp.value;
    });
    dlg.querySelector('#moveModApplyBtn')?.addEventListener('click', () => {
      if (moveModuleToFolder(state.solution, moduleId, targetProjectId, targetFolder)) {
        expandProjectAndFolder(state, targetProjectId, targetFolder);
        saveSolutionToBrowser(state.solution);
        callbacks.verifyEntireSolution();
        dlg.close();
        showToast(`Moved '${found.module.name}' to ${normalizeFolderPath(targetFolder, 'Views')}`);
      }
    });
  };

  render();
  if (!dlg.open) dlg.showModal();
}
