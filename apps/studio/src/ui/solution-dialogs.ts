import {
  MODULE_TEMPLATES,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  createBlankSolution,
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
  type ModuleTemplateCategory,
  type ModuleTemplateMeta,
  type ProjectTemplateMeta,
  type SolutionTemplateMeta
} from '@leanui/core';
import { syncActiveModuleToSolution, syncActiveSubProgramBack, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { renderIcon, renderModuleKindIcon } from './icons.js';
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

const SOLUTION_CAT_META: Record<string, { icon: string; color: string }> = {
  Starter: { icon: '◻', color: '#3b82f6' },
  Architecture: { icon: '⬡', color: '#8b5cf6' },
  'Design System': { icon: '◈', color: '#e11d48' },
  'Formal Proofs': { icon: '⊢', color: '#10b981' },
  'Data & Cloud': { icon: '⛁', color: '#f97316' },
  Showcase: { icon: '✦', color: '#06b6d4' },
  'Hyper-Scale': { icon: '⚡', color: '#f59e0b' },
  Scratchpad: { icon: '✎', color: '#a855f7' }
};

interface ModuleBlueprintStats {
  nodeCount: number;
  edgeCount: number;
  proofCount: number;
  topKinds: string[];
}

const moduleBlueprintCache = new Map<string, ModuleBlueprintStats>();

function getModuleBlueprintStats(tpl: ModuleTemplateMeta): ModuleBlueprintStats {
  const cached = moduleBlueprintCache.get(tpl.id);
  if (cached) return cached;
  try {
    const g = tpl.createGraph(tpl.defaultName);
    const kindCounts = new Map<string, number>();
    let proofCount = 0;
    for (const n of g.nodes) {
      kindCounts.set(n.kind, (kindCounts.get(n.kind) ?? 0) + 1);
      if (
        n.kind === 'invariant' ||
        n.kind === 'proof_rule' ||
        n.kind === 'lean_theorem' ||
        n.kind === 'lean_axiom_atom'
      ) {
        proofCount++;
      }
    }
    const topKinds = [...kindCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([k, c]) => (c > 1 ? `${k} ×${c}` : k));
    const stats: ModuleBlueprintStats = {
      nodeCount: g.nodes.length,
      edgeCount: g.edges.length,
      proofCount,
      topKinds
    };
    moduleBlueprintCache.set(tpl.id, stats);
    return stats;
  } catch {
    return { nodeCount: 0, edgeCount: 0, proofCount: 0, topKinds: [] };
  }
}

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
    dlg.setAttribute('closedby', 'any');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg!.close();
    });
  } else {
    dlg.className = `studio-dialog ${extraClass}`.trim();
    dlg.setAttribute('closedby', 'any');
  }
  return dlg;
}

function attachWizardMobileTabs(dlg: HTMLDialogElement, listLabel: string, detailLabel: string): void {
  const splitBody = dlg.querySelector<HTMLElement>('.wizard-split-body');
  if (!splitBody) return;
  let bar = dlg.querySelector<HTMLElement>('.wizard-mobile-tabs');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'wizard-mobile-tabs';
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', 'Wizard pane switcher');
    bar.innerHTML = `
      <button type="button" class="wizard-mobile-tab active" role="tab" aria-selected="true" data-wiz-pane="list">${escapeHtml(listLabel)}</button>
      <button type="button" class="wizard-mobile-tab" role="tab" aria-selected="false" data-wiz-pane="detail">${escapeHtml(detailLabel)}</button>
    `;
    splitBody.before(bar);
  }
  splitBody.dataset.mobilePane = 'list';
  const tabs = bar.querySelectorAll<HTMLButtonElement>('[data-wiz-pane]');
  const setPane = (pane: 'list' | 'detail') => {
    splitBody.dataset.mobilePane = pane;
    tabs.forEach((b) => {
      const act = b.dataset.wizPane === pane;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });
  };
  tabs.forEach((b) => {
    b.addEventListener('click', () => setPane((b.dataset.wizPane as 'list' | 'detail') || 'list'));
  });
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.round(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.round(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

function matchesSearch(haystackParts: Array<string | undefined>, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = haystackParts.filter(Boolean).join(' ').toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((tok) => hay.includes(tok));
}

/* =========================================================================
 * 1. GRANULAR NEW SOLUTION WIZARD & SOLUTION MANAGER HUB
 * ========================================================================= */
export function openSolutionHubDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  initialTab: 'create' | 'open' = 'create'
): void {
  const dlg = getOrCreateDialog('solutionHubDialog', 'sln-wizard-dialog');
  let activeTab: 'create' | 'open' = initialTab;
  let searchQuery = '';
  let activeCategory = 'All';
  let selectedTplId = SOLUTION_TEMPLATES[0].id;
  let slnName = 'MyVerifiedSolution';
  let slnNameEdited = false;
  let slnDesc = '';
  let includeScratchpads = true;
  let openEntryImmediately = true;

  const categories = ['All', ...Array.from(new Set(SOLUTION_TEMPLATES.map((t) => t.category)))];

  const getFilteredTemplates = (): SolutionTemplateMeta[] => {
    return SOLUTION_TEMPLATES.filter((tpl) => {
      if (activeCategory !== 'All' && tpl.category !== activeCategory) return false;
      return matchesSearch(
        [tpl.id, tpl.name, tpl.category, tpl.badge, tpl.description, ...(tpl.tags ?? []), ...tpl.projectsSummary],
        searchQuery
      );
    });
  };

  const doCreateSolution = () => {
    const tpl = SOLUTION_TEMPLATES.find((t) => t.id === selectedTplId) ?? SOLUTION_TEMPLATES[0];
    const finalName = (slnName || 'NewSolution').trim();
    const created = createSolutionFromTemplate(tpl.id, finalName, slnDesc);
    if (!includeScratchpads) {
      created.scratchpads = [];
    }
    if (!openEntryImmediately) {
      created.activeModuleId = '';
    }
    clearActiveSolutionFileHandle();
    saveSolutionToBrowser(created);
    callbacks.loadSolution(created);
    if (!openEntryImmediately && created.projects.length > 0) {
      callbacks.closeAllTabs();
    }
    dlg.close();
    showToast(
      created.projects.length === 0
        ? `✓ Created Blank Solution '${created.name}' (0 projects — ready to add Projects & Items)`
        : `✓ Created Solution '${created.name}' (${created.projects.length} proj, ${getAllModules(created).length} mod)`
    );
  };

  const renderShell = () => {
    const saved = listSavedSolutions();
    const activeFile = getActiveSolutionFileName();
    const connectedFolder = getConnectedFolderName();

    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <div class="dialog-title">Solution Wizard &amp; Manager</div>
          <div class="dialog-subtitle">
            ${
              state.solutionClosed
                ? `No active solution open`
                : `Active: <strong>${escapeHtml(state.solution.name)}</strong> (${state.solution.projects.length} proj • ${getAllModules(state.solution).length} mod)`
            }
            ${activeFile ? ` • File: <code>${escapeHtml(activeFile)}</code>` : ''}
            ${connectedFolder ? ` • Folder: <code>${escapeHtml(connectedFolder)}</code>` : ''}
          </div>
        </div>
        <div class="dialog-header-actions">
          <button type="button" class="btn btn-sm" id="slnQuickBlankBtn" title="Instantly create an empty 0-project Blank Solution">◻ Blank Solution</button>
          <div class="sln-hub-tabs" role="tablist">
            <button type="button" class="btn btn-sm${activeTab === 'create' ? ' btn-hero' : ''}" data-hub-tab="create">+ New Solution (${SOLUTION_TEMPLATES.length})</button>
            <button type="button" class="btn btn-sm${activeTab === 'open' ? ' btn-hero' : ''}" data-hub-tab="open">📂 Open &amp; Saved (${saved.length})</button>
          </div>
          <button type="button" class="btn btn-sm" id="slnHubCloseBtn" aria-label="Close">✕</button>
        </div>
      </div>

      ${
        activeTab === 'create'
          ? `
        <div class="wizard-steps-bar">
          <span class="wizard-step-pill active"><span class="wizard-step-num">1</span> Select Solution Blueprint</span>
          <span class="wizard-step-sep">→</span>
          <span class="wizard-step-pill active"><span class="wizard-step-num">2</span> Inspect Projects &amp; Configure</span>
          <span class="wizard-step-sep">→</span>
          <span class="wizard-step-pill"><span class="wizard-step-num">3</span> Create Workspace</span>
        </div>

        <div class="wizard-split-body">
          <div class="wizard-left">
            <div class="wizard-search-box">
              <div class="wizard-search-row">
                <input id="slnWizSearchInp" class="input-ctrl" value="${escapeHtml(searchQuery)}" placeholder="Search ${SOLUTION_TEMPLATES.length} solution templates (blank, mvvm, dcs, shader, db…)" aria-label="Search solution templates" />
                <button type="button" class="wizard-search-clear" id="slnWizSearchClear" title="Clear search" ${searchQuery ? '' : 'hidden'}>✕</button>
                <span class="wizard-match-count" id="slnWizMatchCount">${SOLUTION_TEMPLATES.length}/${SOLUTION_TEMPLATES.length}</span>
              </div>
              <div class="wizard-cat-strip scroller" id="slnWizCatStrip"></div>
            </div>
            <div class="wizard-option-list scroller" id="slnWizList" role="listbox" aria-label="Solution Templates"></div>
          </div>

          <div class="wizard-right scroller" id="slnWizDetails"></div>
        </div>
      `
          : `<div class="sln-hub-body scroller" id="slnOpenSavedBody"></div>`
      }

      <div class="sln-dialog-footer">
        <span class="sln-footer-hint">
          ${
            activeTab === 'create'
              ? `Use <code>↑/↓</code> to browse · <code>Enter</code> or double-click to create · Press <code>Cmd/Ctrl+S</code> anytime to save.`
              : `Drag &amp; drop a <code>.leanui-sln.json</code> file onto Solution Explorer or use Close Solution to return to Start.`
          }
        </span>
        <div class="dialog-header-actions">
          <button type="button" class="btn" id="slnHubCancelBtn">Cancel</button>
          ${activeTab === 'create' ? `<button type="button" class="btn btn-hero" id="slnHubCreateBtn">✓ Create Solution</button>` : ''}
        </div>
      </div>
    `;

    dlg.querySelector('#slnHubCloseBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#slnHubCancelBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#slnQuickBlankBtn')?.addEventListener('click', () => {
      dlg.close();
      callbacks.createBlankSolutionNow();
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-hub-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = (btn.dataset.hubTab as 'create' | 'open') || 'create';
        renderShell();
      });
    });

    if (activeTab === 'create') {
      const searchInp = dlg.querySelector<HTMLInputElement>('#slnWizSearchInp')!;
      const clearBtn = dlg.querySelector<HTMLButtonElement>('#slnWizSearchClear')!;
      dlg.querySelector('#slnHubCreateBtn')?.addEventListener('click', doCreateSolution);

      searchInp.addEventListener('input', () => {
        searchQuery = searchInp.value;
        clearBtn.hidden = !searchQuery;
        updateCreatePanes();
      });
      searchInp.addEventListener('keydown', (e) => {
        const list = getFilteredTemplates();
        if (list.length === 0) return;
        const idx = list.findIndex((t) => t.id === selectedTplId);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          selectedTplId = list[(idx + 1 + list.length) % list.length].id;
          updateCreatePanes({ scrollSelected: true });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          selectedTplId = list[(idx - 1 + list.length) % list.length].id;
          updateCreatePanes({ scrollSelected: true });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          doCreateSolution();
        }
      });
      clearBtn.addEventListener('click', () => {
        searchQuery = '';
        searchInp.value = '';
        clearBtn.hidden = true;
        updateCreatePanes();
        searchInp.focus();
      });

      attachWizardMobileTabs(dlg, `Templates (${SOLUTION_TEMPLATES.length})`, 'Configure & Create');
      updateCreatePanes();
      if (window.innerWidth > 860 && !window.matchMedia('(pointer: coarse)').matches) {
        requestAnimationFrame(() => searchInp.focus());
      }
    } else {
      renderOpenSavedTab();
    }
  };

  const updateCreatePanes = (opts?: { scrollSelected?: boolean }) => {
    const filtered = getFilteredTemplates();
    if (filtered.length > 0 && !filtered.some((t) => t.id === selectedTplId)) {
      selectedTplId = filtered[0].id;
    }

    const matchEl = dlg.querySelector('#slnWizMatchCount');
    if (matchEl) matchEl.textContent = `${filtered.length}/${SOLUTION_TEMPLATES.length}`;

    // Render Category Chips
    const catStrip = dlg.querySelector('#slnWizCatStrip');
    if (catStrip) {
      catStrip.innerHTML = categories
        .map((cat) => {
          const cnt =
            cat === 'All'
              ? SOLUTION_TEMPLATES.length
              : SOLUTION_TEMPLATES.filter((t) => t.category === cat).length;
          return `<button type="button" class="filter-chip${cat === activeCategory ? ' active' : ''}" data-sln-cat="${escapeHtml(cat)}">${escapeHtml(cat)} (${cnt})</button>`;
        })
        .join('');
      catStrip.querySelectorAll<HTMLButtonElement>('[data-sln-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCategory = btn.dataset.slnCat || 'All';
          updateCreatePanes();
        });
      });
    }

    // Render Left Option List
    const listEl = dlg.querySelector('#slnWizList');
    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="sln-empty-box">No solution templates match "<strong>${escapeHtml(searchQuery)}</strong>". Try clearing the search or category filter.</div>`;
      } else {
        listEl.innerHTML = filtered
          .map((tpl) => {
            const cMeta = SOLUTION_CAT_META[tpl.category] || { icon: '❖', color: '#3b82f6' };
            const isSel = tpl.id === selectedTplId;
            return `
              <button type="button" class="wizard-option-row${isSel ? ' selected' : ''}" role="option" aria-selected="${isSel}" data-sln-tpl="${escapeHtml(tpl.id)}">
                <span class="wizard-opt-icon" style="color:${cMeta.color}">${tpl.id === 'blank_empty' ? '◻' : cMeta.icon}</span>
                <span class="wizard-opt-main">
                  <span class="wizard-opt-top">
                    <span class="wizard-opt-title">${escapeHtml(tpl.name)}</span>
                    <span class="sln-tpl-badge">${escapeHtml(tpl.badge)}</span>
                  </span>
                  <span class="wizard-opt-sub">${escapeHtml(tpl.description)}</span>
                  <span class="wizard-opt-meta">
                    <span class="sln-tpl-cat">${escapeHtml(tpl.category)}</span>
                  </span>
                </span>
              </button>
            `;
          })
          .join('');
        listEl.querySelectorAll<HTMLButtonElement>('[data-sln-tpl]').forEach((row) => {
          row.addEventListener('click', () => {
            selectedTplId = row.dataset.slnTpl || SOLUTION_TEMPLATES[0].id;
            const picked = SOLUTION_TEMPLATES.find((t) => t.id === selectedTplId);
            if (picked && !slnNameEdited) {
              slnName = picked.id === 'blank_empty' ? 'BlankSolution' : sanitizeIdent(picked.name.replace(/\s+/g, ''), 'MyVerifiedSolution').slice(0, 28);
            }
            updateCreatePanes();
          });
          row.addEventListener('dblclick', () => {
            selectedTplId = row.dataset.slnTpl || SOLUTION_TEMPLATES[0].id;
            doCreateSolution();
          });
        });
        if (opts?.scrollSelected) {
          listEl.querySelector('.wizard-option-row.selected')?.scrollIntoView({ block: 'nearest' });
        }
      }
    }

    // Render Right Details & Configuration Pane
    const detailsEl = dlg.querySelector('#slnWizDetails');
    if (detailsEl) {
      const tpl = SOLUTION_TEMPLATES.find((t) => t.id === selectedTplId) ?? filtered[0] ?? SOLUTION_TEMPLATES[0];
      const cMeta = SOLUTION_CAT_META[tpl.category] || { icon: '❖', color: '#3b82f6' };
      const isBlankEmpty = tpl.id === 'blank_empty';

      detailsEl.innerHTML = `
        <div class="wizard-detail-hero">
          <div class="wizard-detail-icon" style="color:${cMeta.color}">${isBlankEmpty ? '◻' : cMeta.icon}</div>
          <div style="min-width:0;flex:1">
            <div class="wizard-detail-title">${escapeHtml(tpl.name)}</div>
            <div class="wizard-detail-badges">
              <span class="sln-tpl-badge">${escapeHtml(tpl.category)}</span>
              <span class="sln-tpl-badge">${escapeHtml(tpl.badge)}</span>
              <span class="sln-mini-tag">id: ${escapeHtml(tpl.id)}</span>
            </div>
            <p class="wizard-detail-desc">${escapeHtml(tpl.description)}</p>
          </div>
        </div>

        <div class="wizard-section">
          <div class="wizard-section-head">
            <span class="sln-section-label">Solution Blueprint (${isBlankEmpty ? 'Empty Container' : `${tpl.projectsSummary.length} Included Sections`})</span>
          </div>
          <ul class="wizard-blueprint-list">
            ${tpl.projectsSummary
              .map(
                (item) =>
                  `<li class="wizard-blueprint-item"><span style="color:${cMeta.color}">${isBlankEmpty ? '◻' : '▸'}</span><span>${escapeHtml(item)}</span></li>`
              )
              .join('')}
          </ul>
          ${
            tpl.tags && tpl.tags.length > 0
              ? `<div class="sln-tpl-tags">${tpl.tags.map((t) => `<span class="sln-mini-tag">#${escapeHtml(t)}</span>`).join('')}</div>`
              : ''
          }
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Granular Solution Properties</span>
          <div class="wizard-form-grid">
            <label class="sln-field">
              <span>Solution Name</span>
              <input id="slnNewNameInput" class="input-ctrl" value="${escapeHtml(slnName)}" placeholder="e.g. AcmeVerifiedSuite" />
            </label>
            <label class="sln-field">
              <span>Description (optional)</span>
              <input id="slnNewDescInput" class="input-ctrl" value="${escapeHtml(slnDesc)}" placeholder="Summary of this solution…" />
            </label>
          </div>
          ${
            isBlankEmpty
              ? `<div style="font-size:11.5px;color:var(--text-secondary)">Blank Solutions start cleanly with <strong>0 projects</strong> and <strong>0 open tabs</strong>, ready for incremental assembly with <strong>+ New Project</strong> and <strong>+ New Item</strong>.</div>`
              : `
            <label class="wizard-toggle-row">
              <input type="checkbox" id="slnOptScratchpad" ${includeScratchpads ? 'checked' : ''} />
              <span>Include template Scratchpad QA boards (Responsive / Flow test harnesses)</span>
            </label>
            <label class="wizard-toggle-row">
              <input type="checkbox" id="slnOptOpenEntry" ${openEntryImmediately ? 'checked' : ''} />
              <span>Open entry module in the Graph Editor immediately after creation</span>
            </label>
          `
          }
        </div>
      `;

      const nameInp = detailsEl.querySelector<HTMLInputElement>('#slnNewNameInput');
      const descInp = detailsEl.querySelector<HTMLInputElement>('#slnNewDescInput');
      nameInp?.addEventListener('input', () => {
        slnNameEdited = true;
        slnName = nameInp.value;
      });
      descInp?.addEventListener('input', () => {
        slnDesc = descInp.value;
      });
      nameInp?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doCreateSolution();
        }
      });
      detailsEl.querySelector<HTMLInputElement>('#slnOptScratchpad')?.addEventListener('change', (e) => {
        includeScratchpads = (e.currentTarget as HTMLInputElement).checked;
      });
      detailsEl.querySelector<HTMLInputElement>('#slnOptOpenEntry')?.addEventListener('change', (e) => {
        openEntryImmediately = (e.currentTarget as HTMLInputElement).checked;
      });
    }
  };

  const renderOpenSavedTab = () => {
    const body = dlg.querySelector('#slnOpenSavedBody');
    if (!body) return;
    const saved = listSavedSolutions();
    const folderSupported = isFolderSyncSupported();

    body.innerHTML = `
      <div class="sln-quick-io-row">
        <button type="button" class="btn btn-hero" id="slnHubOpenFileBtn">📂 Open .leanui-sln.json File…</button>
        <button type="button" class="btn" id="slnHubOpenFolderBtn" ${folderSupported ? '' : 'title="Requires Chrome/Edge File System Access API"'}>📁 Open Local Folder…</button>
        <button type="button" class="btn" id="slnHubSaveFileBtn" ${state.solutionClosed ? 'disabled' : ''}>💾 Save Active (.leanui-sln.json)</button>
        <button type="button" class="btn" id="slnHubSaveAsBtn" ${state.solutionClosed ? 'disabled' : ''}>⬇ Save As…</button>
        <button type="button" class="btn" id="slnHubSyncFolderBtn" ${state.solutionClosed ? 'disabled' : ''}>⇄ Save to Local Folder…</button>
        <button type="button" class="btn" id="slnHubLoadDefaultBtn">↺ Built-In Enterprise Suite</button>
        <button type="button" class="btn" id="slnHubCloseActiveBtn" ${state.solutionClosed ? 'disabled' : ''}>⊘ Close Active Solution</button>
      </div>

      <div class="sln-section-label">Saved Workspace Solutions in Browser (${saved.length})</div>
      ${
        saved.length === 0
          ? `<div class="sln-empty-box">No custom solutions saved in this browser yet. Click <strong>+ New Solution</strong> or <strong>Save Active</strong> to build your workspace library.</div>`
          : `<div class="sln-saved-list">
            ${saved
              .map((entry) => {
                const isCurrent = !state.solutionClosed && entry.id === state.solution.id;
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
    `;

    body.querySelector('#slnHubOpenFileBtn')?.addEventListener('click', async () => {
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

    body.querySelector('#slnHubOpenFolderBtn')?.addEventListener('click', async () => {
      const loaded = await openSolutionFromLocalFolder();
      if (loaded) {
        saveSolutionToBrowser(loaded);
        callbacks.loadSolution(loaded);
        dlg.close();
      }
    });

    body.querySelector('#slnHubSaveFileBtn')?.addEventListener('click', async () => {
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      await saveSolutionToDisk(state.solution, { saveAs: false });
      renderOpenSavedTab();
    });

    body.querySelector('#slnHubSaveAsBtn')?.addEventListener('click', async () => {
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      await saveSolutionToDisk(state.solution, { saveAs: true });
      renderOpenSavedTab();
    });

    body.querySelector('#slnHubSyncFolderBtn')?.addEventListener('click', async () => {
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      await connectAndWriteLocalFolder(state.solution, true);
      renderOpenSavedTab();
    });

    body.querySelector('#slnHubLoadDefaultBtn')?.addEventListener('click', () => {
      const def = createDefaultSolution();
      clearActiveSolutionFileHandle();
      saveSolutionToBrowser(def);
      callbacks.loadSolution(def);
      dlg.close();
      showToast('Loaded built-in LeanUI Enterprise Suite');
    });

    body.querySelector('#slnHubCloseActiveBtn')?.addEventListener('click', () => {
      dlg.close();
      callbacks.closeSolution();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-open-saved]').forEach((btn) => {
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

    body.querySelectorAll<HTMLButtonElement>('[data-export-saved]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.exportSaved!;
        const sln = !state.solutionClosed && id === state.solution.id ? state.solution : loadSavedSolutionFromBrowser(id);
        if (!sln) return;
        const fn = `${sanitizeIdent(sln.name, 'LeanUISolution')}.leanui-sln.json`;
        downloadFile(fn, serializeSolution(sln), 'application/json;charset=utf-8');
        showToast(`⬇ Exported ${fn}`);
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-del-saved]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delSaved!;
        deleteSavedSolutionFromBrowser(id);
        renderShell();
        showToast('Removed solution from browser library');
      });
    });
  };

  renderShell();
  if (!dlg.open) dlg.showModal();
}

/* =========================================================================
 * 2. GRANULAR NEW PROJECT WIZARD (Split-Pane + Live Search + Details)
 * ========================================================================= */
export function openNewProjectDialog(state: StudioState, callbacks: StudioCallbacks): void {
  if (state.solutionClosed) {
    const fresh = createBlankSolution('MySolution');
    saveSolutionToBrowser(fresh);
    callbacks.loadSolution(fresh);
  }

  const dlg = getOrCreateDialog('newProjectDialog', 'sln-wizard-dialog');
  let searchQuery = '';
  let activeCategory = 'All';
  let selectedTplId = PROJECT_TEMPLATES[0].id;
  let projName = `Project${state.solution.projects.length + 1}`;
  let nameEdited = false;
  let projNs = projName;
  let nsEdited = false;
  let projColor = PROJECT_TEMPLATES[0].color;
  let includeStarterModules = selectedTplId !== 'blank_project';
  let openFirstModule = true;
  let extraFoldersRaw = '';
  const selectedRefs = new Set<string>(state.solution.projects[0] ? [state.solution.projects[0].id] : []);

  const swatches = ['#3b82f6', '#8b5cf6', '#d946ef', '#10b981', '#e11d48', '#f97316', '#06b6d4', '#f59e0b', '#64748b'];
  const categories = ['All', ...Array.from(new Set(PROJECT_TEMPLATES.map((t) => t.category || 'General')))];

  const getFiltered = (): ProjectTemplateMeta[] => {
    return PROJECT_TEMPLATES.filter((tpl) => {
      const cat = tpl.category || 'General';
      if (activeCategory !== 'All' && cat !== activeCategory) return false;
      return matchesSearch(
        [tpl.id, tpl.name, cat, tpl.defaultNamespace, tpl.description, ...(tpl.tags ?? []), ...tpl.folders, ...tpl.modulesSummary],
        searchQuery
      );
    });
  };

  const selectTemplate = (tplId: string) => {
    selectedTplId = tplId;
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTplId);
    if (tpl) {
      projColor = tpl.color;
      includeStarterModules = tpl.id !== 'blank_project';
      if (!nameEdited) {
        projName = `${tpl.defaultNamespace}${state.solution.projects.length > 0 ? state.solution.projects.length + 1 : ''}`;
        if (!nsEdited) projNs = sanitizeIdent(projName, tpl.defaultNamespace);
      }
    }
  };

  const doCreateProject = () => {
    const extraFolders = extraFoldersRaw
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);
    const proj = createProjectFromTemplate(state.solution, selectedTplId, projName || 'NewProject', {
      namespace: projNs || projName,
      color: projColor,
      references: [...selectedRefs],
      includeStarterModules,
      extraFolders
    });
    state.explorerExpandedIds.add(proj.id);
    for (const f of proj.folders ?? []) expandProjectAndFolder(state, proj.id, f);
    for (const m of proj.modules) expandProjectAndFolder(state, proj.id, m.folder);
    saveSolutionToBrowser(state.solution);
    if (openFirstModule && proj.modules[0]) {
      callbacks.openModuleTab(proj.modules[0].id);
    }
    callbacks.verifyEntireSolution();
    dlg.close();
    showToast(
      proj.modules.length === 0
        ? `✓ Added Empty Project '${proj.name}' (${proj.folders?.length ?? 0} folders)`
        : `✓ Added Project '${proj.name}' (${proj.modules.length} starter modules)`
    );
  };

  dlg.innerHTML = `
    <div class="dialog-header">
      <div>
        <div class="dialog-title">New Project Wizard — "${escapeHtml(state.solution.name)}"</div>
        <div class="dialog-subtitle">Browse ${PROJECT_TEMPLATES.length} structured project blueprints on the left and configure namespace, folders &amp; references on the right</div>
      </div>
      <button type="button" class="btn btn-sm" id="newProjCloseBtn" aria-label="Close">✕</button>
    </div>

    <div class="wizard-steps-bar">
      <span class="wizard-step-pill active"><span class="wizard-step-num">1</span> Choose Project Template</span>
      <span class="wizard-step-sep">→</span>
      <span class="wizard-step-pill active"><span class="wizard-step-num">2</span> Configure Namespace, Folders &amp; References</span>
      <span class="wizard-step-sep">→</span>
      <span class="wizard-step-pill"><span class="wizard-step-num">3</span> Add to Solution</span>
    </div>

    <div class="wizard-split-body">
      <div class="wizard-left">
        <div class="wizard-search-box">
          <div class="wizard-search-row">
            <input id="projWizSearchInp" class="input-ctrl" placeholder="Search ${PROJECT_TEMPLATES.length} project templates (blank, ui, shader, dcs, proofs, data…)" aria-label="Search project templates" />
            <button type="button" class="wizard-search-clear" id="projWizSearchClear" title="Clear search" hidden>✕</button>
            <span class="wizard-match-count" id="projWizMatchCount">${PROJECT_TEMPLATES.length}/${PROJECT_TEMPLATES.length}</span>
          </div>
          <div class="wizard-cat-strip scroller" id="projWizCatStrip"></div>
        </div>
        <div class="wizard-option-list scroller" id="projWizList" role="listbox" aria-label="Project Templates"></div>
      </div>

      <div class="wizard-right scroller" id="projWizDetails"></div>
    </div>

    <div class="sln-dialog-footer">
      <span class="sln-footer-hint">Use <code>↑/↓</code> to navigate · All starter modules are formally verified with 0 errors out of the box.</span>
      <div class="dialog-header-actions">
        <button type="button" class="btn" id="newProjCancelBtn">Cancel</button>
        <button type="button" class="btn btn-hero" id="newProjCreateBtn">✓ Create Project</button>
      </div>
    </div>
  `;

  dlg.querySelector('#newProjCloseBtn')?.addEventListener('click', () => dlg.close());
  dlg.querySelector('#newProjCancelBtn')?.addEventListener('click', () => dlg.close());
  dlg.querySelector('#newProjCreateBtn')?.addEventListener('click', doCreateProject);

  attachWizardMobileTabs(dlg, `Templates (${PROJECT_TEMPLATES.length})`, 'Configure Project');
  const searchInp = dlg.querySelector<HTMLInputElement>('#projWizSearchInp')!;
  const clearBtn = dlg.querySelector<HTMLButtonElement>('#projWizSearchClear')!;

  const updatePanes = (opts?: { scrollSelected?: boolean }) => {
    const filtered = getFiltered();
    if (filtered.length > 0 && !filtered.some((t) => t.id === selectedTplId)) {
      selectTemplate(filtered[0].id);
    }

    const matchEl = dlg.querySelector('#projWizMatchCount');
    if (matchEl) matchEl.textContent = `${filtered.length}/${PROJECT_TEMPLATES.length}`;

    const catStrip = dlg.querySelector('#projWizCatStrip');
    if (catStrip) {
      catStrip.innerHTML = categories
        .map((cat) => {
          const cnt =
            cat === 'All'
              ? PROJECT_TEMPLATES.length
              : PROJECT_TEMPLATES.filter((t) => (t.category || 'General') === cat).length;
          return `<button type="button" class="filter-chip${cat === activeCategory ? ' active' : ''}" data-proj-cat="${escapeHtml(cat)}">${escapeHtml(cat)} (${cnt})</button>`;
        })
        .join('');
      catStrip.querySelectorAll<HTMLButtonElement>('[data-proj-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCategory = btn.dataset.projCat || 'All';
          updatePanes();
        });
      });
    }

    const listEl = dlg.querySelector('#projWizList');
    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="sln-empty-box">No project templates match "<strong>${escapeHtml(searchQuery)}</strong>".</div>`;
      } else {
        listEl.innerHTML = filtered
          .map((tpl) => {
            const isSel = tpl.id === selectedTplId;
            return `
              <button type="button" class="wizard-option-row${isSel ? ' selected' : ''}" role="option" aria-selected="${isSel}" data-proj-tpl="${escapeHtml(tpl.id)}">
                <span class="wizard-opt-icon" style="color:${escapeHtml(tpl.color)}">${tpl.id === 'blank_project' ? '◻' : '◫'}</span>
                <span class="wizard-opt-main">
                  <span class="wizard-opt-top">
                    <span class="wizard-opt-title">${escapeHtml(tpl.name)}</span>
                    <span class="sln-tpl-badge">${tpl.folders.length} dir</span>
                  </span>
                  <span class="wizard-opt-sub">${escapeHtml(tpl.description)}</span>
                  <span class="wizard-opt-meta">
                    <span class="sln-tpl-cat">${escapeHtml(tpl.category || 'General')}</span>
                    <span class="sln-mini-tag">ns: ${escapeHtml(tpl.defaultNamespace)}</span>
                  </span>
                </span>
              </button>
            `;
          })
          .join('');
        listEl.querySelectorAll<HTMLButtonElement>('[data-proj-tpl]').forEach((row) => {
          row.addEventListener('click', () => {
            selectTemplate(row.dataset.projTpl || PROJECT_TEMPLATES[0].id);
            updatePanes();
          });
          row.addEventListener('dblclick', () => {
            selectTemplate(row.dataset.projTpl || PROJECT_TEMPLATES[0].id);
            doCreateProject();
          });
        });
        if (opts?.scrollSelected) {
          listEl.querySelector('.wizard-option-row.selected')?.scrollIntoView({ block: 'nearest' });
        }
      }
    }

    const detailsEl = dlg.querySelector('#projWizDetails');
    if (detailsEl) {
      const tpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTplId) ?? filtered[0] ?? PROJECT_TEMPLATES[0];
      const isBlankProj = tpl.id === 'blank_project';

      detailsEl.innerHTML = `
        <div class="wizard-detail-hero">
          <div class="wizard-detail-icon" style="color:${escapeHtml(projColor)}">${isBlankProj ? '◻' : '◫'}</div>
          <div style="min-width:0;flex:1">
            <div class="wizard-detail-title">${escapeHtml(tpl.name)}</div>
            <div class="wizard-detail-badges">
              <span class="sln-tpl-badge">${escapeHtml(tpl.category || 'General')}</span>
              <span class="sln-mini-tag">Default Namespace: ${escapeHtml(tpl.defaultNamespace)}</span>
            </div>
            <p class="wizard-detail-desc">${escapeHtml(tpl.description)}</p>
          </div>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Folder &amp; Starter Module Blueprint</span>
          <div class="sln-tpl-tags">
            ${tpl.folders.map((f) => `<span class="sln-mini-tag">📁 ${escapeHtml(f)}</span>`).join('')}
          </div>
          <ul class="wizard-blueprint-list">
            ${tpl.modulesSummary
              .map(
                (m) =>
                  `<li class="wizard-blueprint-item"><span style="color:${escapeHtml(tpl.color)}">${isBlankProj || !includeStarterModules ? '◻' : '◈'}</span><span>${escapeHtml(m)}${!isBlankProj && !includeStarterModules ? ' <em>(skipped — empty scaffold)</em>' : ''}</span></li>`
              )
              .join('')}
          </ul>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Granular Project Configuration</span>
          <div class="wizard-form-grid">
            <label class="sln-field">
              <span>Project Name</span>
              <input id="newProjNameInp" class="input-ctrl" value="${escapeHtml(projName)}" placeholder="e.g. BillingUI" />
            </label>
            <label class="sln-field">
              <span>Lean 4 Namespace</span>
              <input id="newProjNsInp" class="input-ctrl mono" value="${escapeHtml(projNs)}" placeholder="e.g. Billing" />
            </label>
            <label class="sln-field span-2">
              <span>Extra Custom Folders (optional, comma-separated)</span>
              <input id="newProjExtraFoldersInp" class="input-ctrl mono" value="${escapeHtml(extraFoldersRaw)}" placeholder="e.g. Views/Admin, Proofs/Custom" />
            </label>
            <div class="sln-field span-2">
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
            !isBlankProj
              ? `
            <label class="wizard-toggle-row">
              <input type="checkbox" id="projOptIncludeStarter" ${includeStarterModules ? 'checked' : ''} />
              <span>Include starter template modules (uncheck for empty folder scaffold only)</span>
            </label>
            <label class="wizard-toggle-row">
              <input type="checkbox" id="projOptOpenFirst" ${openFirstModule ? 'checked' : ''} />
              <span>Open first created starter module immediately</span>
            </label>
          `
              : ''
          }
        </div>

        ${
          state.solution.projects.length > 0
            ? `
          <div class="wizard-section">
            <span class="sln-section-label">Project References (for cross-module imports)</span>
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
          </div>
        `
            : ''
        }
      `;

      const nameInp = detailsEl.querySelector<HTMLInputElement>('#newProjNameInp');
      const nsInp = detailsEl.querySelector<HTMLInputElement>('#newProjNsInp');
      const extraInp = detailsEl.querySelector<HTMLInputElement>('#newProjExtraFoldersInp');

      nameInp?.addEventListener('input', () => {
        nameEdited = true;
        projName = nameInp.value;
        if (!nsEdited) {
          projNs = sanitizeIdent(projName, 'Project');
          if (nsInp) nsInp.value = projNs;
        }
      });
      nameInp?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doCreateProject();
        }
      });
      nsInp?.addEventListener('input', () => {
        nsEdited = true;
        projNs = nsInp.value;
      });
      extraInp?.addEventListener('input', () => {
        extraFoldersRaw = extraInp.value;
      });

      detailsEl.querySelector<HTMLInputElement>('#projOptIncludeStarter')?.addEventListener('change', (e) => {
        includeStarterModules = (e.currentTarget as HTMLInputElement).checked;
        updatePanes();
      });
      detailsEl.querySelector<HTMLInputElement>('#projOptOpenFirst')?.addEventListener('change', (e) => {
        openFirstModule = (e.currentTarget as HTMLInputElement).checked;
      });

      detailsEl.querySelectorAll<HTMLButtonElement>('[data-swatch]').forEach((sw) => {
        sw.addEventListener('click', () => {
          projColor = sw.dataset.swatch || projColor;
          updatePanes();
        });
      });

      detailsEl.querySelectorAll<HTMLInputElement>('[data-proj-ref]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const id = cb.dataset.projRef!;
          if (cb.checked) selectedRefs.add(id);
          else selectedRefs.delete(id);
        });
      });
    }
  };

  searchInp.addEventListener('input', () => {
    searchQuery = searchInp.value;
    clearBtn.hidden = !searchQuery;
    updatePanes();
  });
  searchInp.addEventListener('keydown', (e) => {
    const list = getFiltered();
    if (list.length === 0) return;
    const idx = list.findIndex((t) => t.id === selectedTplId);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectTemplate(list[(idx + 1 + list.length) % list.length].id);
      updatePanes({ scrollSelected: true });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectTemplate(list[(idx - 1 + list.length) % list.length].id);
      updatePanes({ scrollSelected: true });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      doCreateProject();
    }
  });
  clearBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInp.value = '';
    clearBtn.hidden = true;
    updatePanes();
    searchInp.focus();
  });

  updatePanes();
  if (!dlg.open) dlg.showModal();
  requestAnimationFrame(() => searchInp.focus());
}

/* =========================================================================
 * 3. GRANULAR NEW ITEM / MODULE WIZARD (All 49 Templates · 17 Categories)
 * ========================================================================= */
export function openNewItemDialog(
  state: StudioState,
  callbacks: StudioCallbacks,
  defaults?: { projectId?: string; folder?: string; category?: ModuleTemplateCategory | 'All' }
): void {
  if (state.solutionClosed || state.solution.projects.length === 0) {
    showToast('Create a Project first before adding items');
    openNewProjectDialog(state, callbacks);
    return;
  }

  const dlg = getOrCreateDialog('newItemDialog', 'sln-wizard-dialog');
  const activeProjId =
    defaults?.projectId ||
    state.solution.projects.find((p) => p.modules.some((m) => m.id === state.activeModuleId))?.id ||
    state.solution.projects[0].id;

  const categories: Array<ModuleTemplateCategory | 'All'> = [
    'All',
    ...Array.from(new Set(MODULE_TEMPLATES.map((t) => t.category)))
  ];

  let searchQuery = '';
  let activeCat: ModuleTemplateCategory | 'All' = defaults?.category ?? 'All';
  let selectedTplId =
    (activeCat !== 'All' ? MODULE_TEMPLATES.find((t) => t.category === activeCat)?.id : MODULE_TEMPLATES[0].id) ||
    MODULE_TEMPLATES[0].id;
  let targetProjectId = activeProjId;
  let folderEdited = Boolean(defaults?.folder);
  let targetFolder = defaults?.folder || MODULE_TEMPLATES.find((t) => t.id === selectedTplId)?.defaultFolder || 'Views';
  let nameEdited = false;
  let itemName = MODULE_TEMPLATES.find((t) => t.id === selectedTplId)?.defaultName || 'NewModule';
  let extraTagsRaw = '';
  let openImmediately = true;

  const getFiltered = (): ModuleTemplateMeta[] => {
    return MODULE_TEMPLATES.filter((tpl) => {
      if (activeCat !== 'All' && tpl.category !== activeCat) return false;
      const meta = MODULE_KIND_META[tpl.kind];
      return matchesSearch(
        [tpl.id, tpl.name, tpl.category, tpl.kind, meta?.label, tpl.defaultFolder, tpl.defaultName, tpl.description, ...tpl.tags],
        searchQuery
      );
    });
  };

  const selectTemplate = (tplId: string) => {
    selectedTplId = tplId;
    const tpl = MODULE_TEMPLATES.find((t) => t.id === selectedTplId);
    if (tpl) {
      if (!nameEdited) itemName = tpl.defaultName;
      if (!folderEdited) targetFolder = tpl.defaultFolder;
    }
  };

  const doCreateItem = () => {
    const mod = createModuleFromTemplate(state.solution, targetProjectId, selectedTplId, itemName, targetFolder);
    if (!mod) return;
    const extraTags = extraTagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (extraTags.length > 0) {
      mod.tags = Array.from(new Set([...(mod.tags ?? []), ...extraTags]));
    }
    expandProjectAndFolder(state, targetProjectId, mod.folder);
    saveSolutionToBrowser(state.solution);
    if (openImmediately) {
      callbacks.openModuleTab(mod.id);
    }
    callbacks.verifyEntireSolution();
    dlg.close();
    showToast(`✓ Created ${MODULE_KIND_META[mod.kind].label} '${mod.name}' in ${mod.folder}`);
  };

  dlg.innerHTML = `
    <div class="dialog-header">
      <div>
        <div class="dialog-title">New Item Wizard — Add Verified Module</div>
        <div class="dialog-subtitle">Search &amp; inspect all ${MODULE_TEMPLATES.length} verified item templates across ${categories.length - 1} domains on the left, configure target &amp; details on the right</div>
      </div>
      <button type="button" class="btn btn-sm" id="newItemCloseBtn" aria-label="Close">✕</button>
    </div>

    <div class="wizard-steps-bar">
      <span class="wizard-step-pill active"><span class="wizard-step-num">1</span> Select Item Template (${MODULE_TEMPLATES.length})</span>
      <span class="wizard-step-sep">→</span>
      <span class="wizard-step-pill active"><span class="wizard-step-num">2</span> Inspect Graph Blueprint &amp; Location</span>
      <span class="wizard-step-sep">→</span>
      <span class="wizard-step-pill"><span class="wizard-step-num">3</span> Create Item</span>
    </div>

    <div class="wizard-split-body">
      <div class="wizard-left">
        <div class="wizard-search-box">
          <div class="wizard-search-row">
            <input id="itemWizSearchInp" class="input-ctrl" placeholder="Search ${MODULE_TEMPLATES.length} item templates (view, proof, shader, dcs, form, db, ribbon…)" aria-label="Search item templates" />
            <button type="button" class="wizard-search-clear" id="itemWizSearchClear" title="Clear search" hidden>✕</button>
            <span class="wizard-match-count" id="itemWizMatchCount">${MODULE_TEMPLATES.length}/${MODULE_TEMPLATES.length}</span>
          </div>
          <div class="wizard-cat-strip scroller" id="itemWizCatStrip"></div>
        </div>
        <div class="wizard-option-list scroller" id="itemWizList" role="listbox" aria-label="Item Templates"></div>
      </div>

      <div class="wizard-right scroller" id="itemWizDetails"></div>
    </div>

    <div class="sln-dialog-footer">
      <span class="sln-footer-hint">Use <code>↑/↓</code> to browse · Double-click any item or press <code>Enter</code> to create immediately.</span>
      <div class="dialog-header-actions">
        <button type="button" class="btn" id="newItemCancelBtn">Cancel</button>
        <button type="button" class="btn btn-hero" id="newItemCreateBtn">✓ Create Item</button>
      </div>
    </div>
  `;

  dlg.querySelector('#newItemCloseBtn')?.addEventListener('click', () => dlg.close());
  dlg.querySelector('#newItemCancelBtn')?.addEventListener('click', () => dlg.close());
  dlg.querySelector('#newItemCreateBtn')?.addEventListener('click', doCreateItem);

  attachWizardMobileTabs(dlg, `Templates (${MODULE_TEMPLATES.length})`, 'Configure Item');
  const searchInp = dlg.querySelector<HTMLInputElement>('#itemWizSearchInp')!;
  const clearBtn = dlg.querySelector<HTMLButtonElement>('#itemWizSearchClear')!;

  const updatePanes = (opts?: { scrollSelected?: boolean }) => {
    const filtered = getFiltered();
    if (filtered.length > 0 && !filtered.some((t) => t.id === selectedTplId)) {
      selectTemplate(filtered[0].id);
    }

    const matchEl = dlg.querySelector('#itemWizMatchCount');
    if (matchEl) matchEl.textContent = `${filtered.length}/${MODULE_TEMPLATES.length}`;

    const catStrip = dlg.querySelector('#itemWizCatStrip');
    if (catStrip) {
      catStrip.innerHTML = categories
        .map((c) => {
          const cnt = c === 'All' ? MODULE_TEMPLATES.length : MODULE_TEMPLATES.filter((t) => t.category === c).length;
          return `<button type="button" class="filter-chip${c === activeCat ? ' active' : ''}" data-item-cat="${escapeHtml(c)}">${escapeHtml(c)} (${cnt})</button>`;
        })
        .join('');
      catStrip.querySelectorAll<HTMLButtonElement>('[data-item-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = (btn.dataset.itemCat as ModuleTemplateCategory | 'All') || 'All';
          const listAfter = getFiltered();
          if (listAfter[0]) selectTemplate(listAfter[0].id);
          updatePanes();
        });
      });
    }

    const listEl = dlg.querySelector('#itemWizList');
    if (listEl) {
      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="sln-empty-box">No item templates match "<strong>${escapeHtml(searchQuery)}</strong>". Try clearing the filter.</div>`;
      } else {
        listEl.innerHTML = filtered
          .map((tpl) => {
            const meta = MODULE_KIND_META[tpl.kind] || MODULE_KIND_META.screen;
            const isSel = tpl.id === selectedTplId;
            return `
              <button type="button" class="wizard-option-row${isSel ? ' selected' : ''}" role="option" aria-selected="${isSel}" data-item-tpl="${escapeHtml(tpl.id)}">
                <span class="wizard-opt-icon" style="color:var(--text-secondary)">${renderModuleKindIcon(tpl.kind, 16)}</span>
                <span class="wizard-opt-main">
                  <span class="wizard-opt-top">
                    <span class="wizard-opt-title">${escapeHtml(tpl.name)}</span>
                    <span class="sln-tpl-badge">${escapeHtml(meta.label)}</span>
                  </span>
                  <span class="wizard-opt-sub">${escapeHtml(tpl.description)}</span>
                  <span class="wizard-opt-meta">
                    <span class="sln-tpl-cat">${escapeHtml(tpl.category)}</span>
                    <span class="sln-mini-tag" style="display:inline-flex;align-items:center;gap:3px">${renderIcon('folder', { size: 11 })} ${escapeHtml(tpl.defaultFolder)}</span>
                  </span>
                </span>
              </button>
            `;
          })
          .join('');
        listEl.querySelectorAll<HTMLButtonElement>('[data-item-tpl]').forEach((row) => {
          row.addEventListener('click', () => {
            selectTemplate(row.dataset.itemTpl || MODULE_TEMPLATES[0].id);
            updatePanes();
          });
          row.addEventListener('dblclick', () => {
            selectTemplate(row.dataset.itemTpl || MODULE_TEMPLATES[0].id);
            doCreateItem();
          });
        });
        if (opts?.scrollSelected) {
          listEl.querySelector('.wizard-option-row.selected')?.scrollIntoView({ block: 'nearest' });
        }
      }
    }

    const detailsEl = dlg.querySelector('#itemWizDetails');
    if (detailsEl) {
      const tpl = MODULE_TEMPLATES.find((t) => t.id === selectedTplId) ?? filtered[0] ?? MODULE_TEMPLATES[0];
      const meta = MODULE_KIND_META[tpl.kind] || MODULE_KIND_META.screen;
      const stats = getModuleBlueprintStats(tpl);
      const targetProj = findProjectInSolution(state.solution, targetProjectId) || state.solution.projects[0];
      const existingFolders = targetProj ? getProjectFolders(targetProj) : ['Views'];

      detailsEl.innerHTML = `
        <div class="wizard-detail-hero">
          <div class="wizard-detail-icon" style="color:var(--signal-focus)">${renderModuleKindIcon(tpl.kind, 22)}</div>
          <div style="min-width:0;flex:1">
            <div class="wizard-detail-title">${escapeHtml(tpl.name)}</div>
            <div class="wizard-detail-badges">
              <span class="sln-tpl-badge">${escapeHtml(meta.label)}</span>
              <span class="sln-tpl-badge">${escapeHtml(tpl.category)}</span>
              <span class="sln-mini-tag" style="display:inline-flex;align-items:center;gap:3px">${renderIcon('folder', { size: 11 })} ${escapeHtml(tpl.defaultFolder)}</span>
            </div>
            <p class="wizard-detail-desc">${escapeHtml(tpl.description)}</p>
          </div>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Graph Blueprint Preview</span>
          <div class="wizard-stat-strip">
            <div class="wizard-stat-card">
              <span class="wizard-stat-val">${stats.nodeCount}</span>
              <span class="wizard-stat-lbl">Graph Nodes</span>
            </div>
            <div class="wizard-stat-card">
              <span class="wizard-stat-val">${stats.edgeCount}</span>
              <span class="wizard-stat-lbl">Typed Wires</span>
            </div>
            <div class="wizard-stat-card">
              <span class="wizard-stat-val">${stats.proofCount}</span>
              <span class="wizard-stat-lbl">Proofs / Rules</span>
            </div>
          </div>
          ${
            stats.topKinds.length > 0
              ? `<div class="sln-tpl-tags">${stats.topKinds.map((k) => `<span class="sln-mini-tag">${escapeHtml(k)}</span>`).join('')}</div>`
              : ''
          }
          <div class="sln-tpl-tags">
            ${tpl.tags.map((t) => `<span class="sln-mini-tag">#${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>

        <div class="wizard-section">
          <span class="sln-section-label">Target Location &amp; Item Properties</span>
          <div class="wizard-form-grid">
            <label class="sln-field">
              <span>Item / Module Name</span>
              <input id="newItemNameInp" class="input-ctrl mono" value="${escapeHtml(itemName)}" placeholder="e.g. CheckoutView" />
            </label>
            <label class="sln-field">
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
            <label class="sln-field span-2">
              <span>Folder Path (supports nested paths e.g. Views/Admin)</span>
              <input id="newItemFolderInp" class="input-ctrl mono" list="newItemFoldersList" value="${escapeHtml(targetFolder)}" placeholder="Views/Admin" />
              <datalist id="newItemFoldersList">
                ${existingFolders.map((f) => `<option value="${escapeHtml(f)}"></option>`).join('')}
              </datalist>
              ${
                existingFolders.length > 0
                  ? `<div class="wizard-folder-pills">
                      ${existingFolders
                        .slice(0, 10)
                        .map(
                          (f) =>
                            `<button type="button" class="wizard-folder-pill${f === targetFolder ? ' active' : ''}" data-pick-folder="${escapeHtml(f)}">📁 ${escapeHtml(f)}</button>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </label>
            <label class="sln-field span-2">
              <span>Additional Custom Tags (optional, comma-separated)</span>
              <input id="newItemTagsInp" class="input-ctrl mono" value="${escapeHtml(extraTagsRaw)}" placeholder="e.g. sprint-4, critical-path" />
            </label>
          </div>
          <label class="wizard-toggle-row">
            <input type="checkbox" id="newItemOpenImm" ${openImmediately ? 'checked' : ''} />
            <span>Open new item in document editor tab immediately</span>
          </label>
        </div>
      `;

      const nameInp = detailsEl.querySelector<HTMLInputElement>('#newItemNameInp');
      const folderInp = detailsEl.querySelector<HTMLInputElement>('#newItemFolderInp');
      const projSel = detailsEl.querySelector<HTMLSelectElement>('#newItemProjSel');
      const tagsInp = detailsEl.querySelector<HTMLInputElement>('#newItemTagsInp');

      nameInp?.addEventListener('input', () => {
        nameEdited = true;
        itemName = nameInp.value;
      });
      nameInp?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doCreateItem();
        }
      });
      folderInp?.addEventListener('input', () => {
        folderEdited = true;
        targetFolder = folderInp.value;
      });
      projSel?.addEventListener('change', () => {
        targetProjectId = projSel.value;
        updatePanes();
      });
      tagsInp?.addEventListener('input', () => {
        extraTagsRaw = tagsInp.value;
      });
      detailsEl.querySelector<HTMLInputElement>('#newItemOpenImm')?.addEventListener('change', (e) => {
        openImmediately = (e.currentTarget as HTMLInputElement).checked;
      });
      detailsEl.querySelectorAll<HTMLButtonElement>('[data-pick-folder]').forEach((btn) => {
        btn.addEventListener('click', () => {
          folderEdited = true;
          targetFolder = btn.dataset.pickFolder || targetFolder;
          updatePanes();
        });
      });
    }
  };

  searchInp.addEventListener('input', () => {
    searchQuery = searchInp.value;
    clearBtn.hidden = !searchQuery;
    updatePanes();
  });
  searchInp.addEventListener('keydown', (e) => {
    const list = getFiltered();
    if (list.length === 0) return;
    const idx = list.findIndex((t) => t.id === selectedTplId);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectTemplate(list[(idx + 1 + list.length) % list.length].id);
      updatePanes({ scrollSelected: true });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectTemplate(list[(idx - 1 + list.length) % list.length].id);
      updatePanes({ scrollSelected: true });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      doCreateItem();
    }
  });
  clearBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInp.value = '';
    clearBtn.hidden = true;
    updatePanes();
    searchInp.focus();
  });

  updatePanes();
  if (!dlg.open) dlg.showModal();
  requestAnimationFrame(() => searchInp.focus());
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
