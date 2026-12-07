import { defaultCodegenRegistry } from '@leanui/codegen';
import {
  ALL_SPATIAL_MODULE_KINDS,
  SPATIAL_PANEL_META,
  addSpatialCanvasToSolution,
  analyzeSolutionForSpatialWizard,
  createEmptySpatialCanvas,
  escapeHtml,
  findSpatialCanvasInSolution,
  generateSpatialCanvasForSolution,
  getAllModules,
  sanitizeIdent,
  syncSpatialCanvasWithSolution,
  type ModuleKind,
  type SpatialCanvasLayoutMode,
  type SpatialCanvasPanelKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { CORE_CODE_TARGETS, fromRegistryTargetId, getCodeTargetMeta } from './code-panels.js';
import { showToast } from './dom.js';
import { saveSolutionToBrowser } from './solution-store.js';

export interface SpatialCanvasWizardInit {
  defaultProjectId?: string;
  defaultFolder?: string;
  /** Optional default action mode ('create' | 'sync' | 'rebuild'). */
  defaultActionMode?: 'create' | 'sync' | 'rebuild';
  /** Callback invoked after canvas creation/update to smoothly frame cards cleanly in the viewport. */
  onCanvasReady?: (canvasId: string, focusActiveModule?: boolean) => void;
}

const TARGET_PRESETS: Array<{ id: string; label: string; targets: string[] }> = [
  { id: 'none', label: 'None (0)', targets: [] },
  { id: 'active_studio', label: '★ Active Code View', targets: [] },
  { id: 'core', label: '5 Core', targets: [...CORE_CODE_TARGETS] },
  { id: 'web', label: 'Modern Web', targets: ['tsx', 'vue', 'angular', 'svelte', 'solid', 'nextjs'] },
  { id: 'mobile', label: 'Mobile', targets: ['flutter', 'swiftui', 'android_kotlin', 'react_native'] },
  { id: 'dotnet', label: '.NET Suite', targets: ['uno', 'winui', 'wpf', 'winforms', 'maui'] },
  { id: 'native', label: 'Native OS', targets: ['ferro', 'qt', 'gtk', 'win32', 'appkit', 'delphi'] },
  { id: 'tui', label: 'TUI', targets: ['ncurses', 'ratatui', 'bubbletea', 'textual', 'ink'] },
  { id: 'systems', label: 'Systems & LLVM IR', targets: ['llvm_ir', 'osprey', 'win32_asm', 'cobol', 'fortran'] }
];

const ROLE_LABELS: Array<{ kind: ModuleKind; label: string }> = [
  { kind: 'screen', label: 'Views / Screens' },
  { kind: 'viewmodel', label: 'ViewModels' },
  { kind: 'data', label: 'Models & Data' },
  { kind: 'domain', label: 'Domain Entities' },
  { kind: 'service', label: 'Services / DI' },
  { kind: 'component', label: 'Components' },
  { kind: 'control_template', label: 'Templates' },
  { kind: 'proof', label: 'Logic & Proofs' },
  { kind: 'design', label: 'Design Systems' },
  { kind: 'workflow', label: 'Workflows' }
];

let activeWizardDialog: HTMLDialogElement | null = null;

/**
 * Opens the solution-aware Infinite Spatial Canvas Wizard for creating, syncing, or rebuilding
 * an organized, semantically linked architecture canvas for the current solution.
 */
export function openSpatialCanvasWizardModal(
  state: StudioState,
  callbacks: StudioCallbacks,
  init: SpatialCanvasWizardInit = {}
): void {
  if (activeWizardDialog) {
    activeWizardDialog.remove();
    activeWizardDialog = null;
  }

  const sln = state.solution;
  const projects = sln.projects;
  const allModEntries = getAllModules(sln);
  const activeCanvas = state.activeSpatialCanvasId
    ? findSpatialCanvasInSolution(sln, state.activeSpatialCanvasId)
    : sln.canvases?.[0] ?? null;

  const slnSummary = analyzeSolutionForSpatialWizard(sln, state.activeModuleId, activeCanvas);
  const defaultProj = init.defaultProjectId ? projects.find((p) => p.id === init.defaultProjectId) : null;

  // Determine smart action mode: if an active canvas exists and wasn't explicitly forced to 'create' via project ctx menu,
  // offer Sync/Append & Rebuild right alongside Create New!
  let actionMode: 'create' | 'sync' | 'rebuild' =
    init.defaultActionMode ??
    (!defaultProj && activeCanvas && slnSummary.unplacedModuleIds.length > 0 ? 'sync' : 'create');

  let canvasName = defaultProj
    ? `${sanitizeIdent(defaultProj.name, 'Project')}Canvas`
    : `${sanitizeIdent(sln.name, 'Solution')}Canvas`;
  let description = defaultProj
    ? `Infinite spatial workspace for ${defaultProj.name}`
    : `Solution-wide spatial architecture workspace for ${sln.name}`;

  type ScopeMode = 'solution' | 'active_context' | 'projects' | 'modules';
  let scopeMode: ScopeMode = defaultProj ? 'projects' : 'solution';
  const selectedProjectIds = new Set<string>(
    defaultProj ? [defaultProj.id] : projects.map((p) => p.id)
  );
  const selectedModuleIds = new Set<string>(
    slnSummary.unplacedModuleIds.length > 0 && actionMode === 'sync'
      ? slnSummary.unplacedModuleIds
      : allModEntries.map((e) => e.module.id)
  );
  let moduleSearch = '';
  let ownerProjectId = defaultProj ? defaultProj.id : '';
  let layoutMode: SpatialCanvasLayoutMode = defaultProj ? 'mvvm_pipeline' : slnSummary.recommendedLayout;
  let startBlank = false;
  let pruneStaleOnSync = true;
  let reorganizeOnSync = false;

  let includeGraphs = true;
  let includePreviews = true;
  let includeDesigns = false;
  let includeSpecs = false;
  let autoLink = true;
  const selectedRoles = new Set<ModuleKind>(ALL_SPATIAL_MODULE_KINDS);
  const selectedPanels = new Set<SpatialCanvasPanelKind>(['debug', 'monitor', 'proofs']);

  // Smart default targets: pull currently active Code targets from Studio if available, fallback to ['lean', 'tsx']
  const studioActiveTargets = Array.from(
    new Set([
      ...(state.codeStageTargets ?? []),
      ...(state.codeDockTargets ?? []),
      ...(state.activeCodeTarget ? [state.activeCodeTarget] : [])
    ])
  ).filter((t) => Boolean(t));
  const initialTargets = studioActiveTargets.length > 0 ? studioActiveTargets.slice(0, 3) : ['lean', 'tsx'];
  const selectedTargets = new Set<string>(initialTargets);
  let targetSearch = '';

  const dialog = document.createElement('dialog');
  dialog.id = 'spatialCanvasWizardDialog';
  dialog.className = 'sc-wizard-dialog';
  document.body.appendChild(dialog);
  activeWizardDialog = dialog;

  const groupedTargets = defaultCodegenRegistry.listByCategory();
  const totalTargetCount = defaultCodegenRegistry.listIds().length;

  const resolveSelectedModules = () => {
    if (startBlank && actionMode === 'create') return [];
    if (scopeMode === 'active_context') {
      const nSet = new Set(slnSummary.activeModuleNeighborhoodIds);
      return allModEntries.filter(({ module }) => nSet.has(module.id) && selectedRoles.has(module.kind));
    }
    if (scopeMode === 'modules') {
      return allModEntries.filter(({ module }) => selectedModuleIds.has(module.id));
    }
    return allModEntries.filter(({ project, module }) => {
      if (scopeMode === 'projects' && !selectedProjectIds.has(project.id)) return false;
      if (!selectedRoles.has(module.kind)) return false;
      return true;
    });
  };

  const estimateSummary = () => {
    if (startBlank && actionMode === 'create') return { modules: 0, cards: selectedPanels.size, targets: 0 };
    const capped = resolveSelectedModules().slice(0, 64);
    let cards = 0;
    for (const { module } of capped) {
      const isVis = ['screen', 'component', 'control_template', 'design', 'workflow'].includes(module.kind);
      if (includeGraphs) cards++;
      if (includePreviews && isVis) cards++;
      if (includeDesigns && isVis) cards++;
      if (includeSpecs) cards++;
      cards += selectedTargets.size;
    }
    cards += selectedPanels.size;
    return { modules: capped.length, cards, targets: selectedTargets.size };
  };

  const renderWizard = () => {
    const prevBodyScroll = dialog.querySelector<HTMLElement>('.sc-wiz-body')?.scrollTop ?? 0;
    const est = estimateSummary();
    const q = targetSearch.trim().toLowerCase();
    const mq = moduleSearch.trim().toLowerCase();
    const unplacedCount = slnSummary.unplacedModuleIds.length;

    const actionCta =
      actionMode === 'sync' && activeCanvas
        ? `⟳ Sync Into '${activeCanvas.name}'`
        : actionMode === 'rebuild' && activeCanvas
          ? `↺ Rebuild '${activeCanvas.name}'`
          : '✦ Create & Open Canvas';

    dialog.innerHTML = `
      <div class="sc-wiz-shell">
        <header class="sc-wiz-head">
          <div>
            <h2 class="sc-wiz-title">✦ Infinite Spatial Canvas Wizard</h2>
            <p class="sc-wiz-sub">Build, sync, or reorganize a persistent Spatial Canvas directly from your current solution with live graphs, previews, panels &amp; all ${totalTargetCount} codegen targets.</p>
          </div>
          <button type="button" class="sc-btn sc-icon-btn" id="scWizCloseBtn" aria-label="Close">×</button>
        </header>

        <div class="sc-wiz-body scroller">
          <div class="sc-wiz-solution-banner">
            <div class="sc-wiz-sln-row">
              <span class="sc-wiz-sln-pill"><strong>Solution:</strong> ${escapeHtml(sln.name)}</span>
              <span class="sc-wiz-sln-pill">${slnSummary.totalProjects} Project${slnSummary.totalProjects === 1 ? '' : 's'} · ${slnSummary.totalModules} Module${slnSummary.totalModules === 1 ? '' : 's'}</span>
              ${slnSummary.activeModuleName ? `<span class="sc-wiz-sln-pill accent">Active: ${escapeHtml(slnSummary.activeModuleName)} (${slnSummary.activeModuleNeighborhoodIds.length} linked)</span>` : ''}
              ${activeCanvas ? `<span class="sc-wiz-sln-pill">Canvas: ${escapeHtml(activeCanvas.name)} (${unplacedCount} unplaced)</span>` : ''}
            </div>
            ${
              activeCanvas
                ? `<div class="sc-wiz-mode-bar" role="radiogroup" aria-label="Canvas wizard mode">
                    <button type="button" class="sc-chip${actionMode === 'create' ? ' active' : ''}" data-wiz-mode="create">✦ Create New Canvas</button>
                    <button type="button" class="sc-chip${actionMode === 'sync' ? ' active' : ''}" data-wiz-mode="sync">⟳ Sync Missing Into '${escapeHtml(activeCanvas.name)}'${unplacedCount > 0 ? ` (+${unplacedCount})` : ''}</button>
                    <button type="button" class="sc-chip${actionMode === 'rebuild' ? ' active' : ''}" data-wiz-mode="rebuild">↺ Rebuild '${escapeHtml(activeCanvas.name)}'</button>
                  </div>`
                : ''
            }
          </div>

          <section class="sc-wiz-section">
            <h3 class="sc-wiz-sec-title">1. Scope, Current Solution Modules &amp; Organization</h3>
            ${
              actionMode === 'create'
                ? `<div class="sc-wiz-grid-2">
                    <label class="sc-wiz-field">
                      <span>Canvas File Name</span>
                      <input type="text" id="scWizName" class="sc-wiz-input" value="${escapeHtml(canvasName)}" placeholder="ArchitectureCanvas" />
                    </label>
                    <label class="sc-wiz-field">
                      <span>Save In Solution Tree</span>
                      <select id="scWizOwner" class="sc-wiz-input">
                        <option value=""${ownerProjectId === '' ? ' selected' : ''}>Solution Root → Solution Canvases/</option>
                        ${projects
                          .map(
                            (p) =>
                              `<option value="${escapeHtml(p.id)}"${ownerProjectId === p.id ? ' selected' : ''}>Project: ${escapeHtml(p.name)} → Canvases/</option>`
                          )
                          .join('')}
                      </select>
                    </label>
                  </div>`
                : ''
            }

            <div class="sc-wiz-grid-2">
              <label class="sc-wiz-field">
                <span>Module Scope (Current Solution)</span>
                <select id="scWizScope" class="sc-wiz-input">
                  <option value="solution"${scopeMode === 'solution' ? ' selected' : ''}>Entire Current Solution (${allModEntries.length} modules across ${projects.length} projects)</option>
                  ${
                    slnSummary.activeModuleName
                      ? `<option value="active_context"${scopeMode === 'active_context' ? ' selected' : ''}>Active Module &amp; Dependencies (${escapeHtml(slnSummary.activeModuleName)} · ${slnSummary.activeModuleNeighborhoodIds.length} module${slnSummary.activeModuleNeighborhoodIds.length === 1 ? '' : 's'})</option>`
                      : ''
                  }
                  <option value="projects"${scopeMode === 'projects' ? ' selected' : ''}>Selected Project(s) Only</option>
                  <option value="modules"${scopeMode === 'modules' ? ' selected' : ''}>Pick Specific Modules (${selectedModuleIds.size}/${allModEntries.length} selected)</option>
                </select>
              </label>
              <label class="sc-wiz-field">
                <span>Auto-Organization Layout</span>
                <select id="scWizLayout" class="sc-wiz-input">
                  <option value="mvvm_pipeline"${layoutMode === 'mvvm_pipeline' ? ' selected' : ''}>MVVM Pipeline (Models → ViewModels → Views → Previews → Code → Tools)</option>
                  <option value="project_swimlanes"${layoutMode === 'project_swimlanes' ? ' selected' : ''}>By Project Swimlanes (Horizontal project bands)</option>
                  <option value="semantic_flow"${layoutMode === 'semantic_flow' ? ' selected' : ''}>Semantic Dependency Flow (Topological left-to-right)</option>
                  <option value="compact_grid"${layoutMode === 'compact_grid' ? ' selected' : ''}>Compact High-Density Grid (100s–1000s cards)</option>
                  <option value="radial"${layoutMode === 'radial' ? ' selected' : ''}>Radial Hub &amp; Satellites</option>
                </select>
              </label>
            </div>

            ${
              scopeMode === 'projects'
                ? `<div class="sc-wiz-chips-row">
                    <span class="sc-wiz-lbl">Projects:</span>
                    ${projects
                      .map(
                        (p) =>
                          `<button type="button" class="sc-chip${selectedProjectIds.has(p.id) ? ' active' : ''}" data-wiz-proj="${escapeHtml(p.id)}"><span class="sc-dot" style="background:${escapeHtml(p.color)}"></span>${escapeHtml(p.name)} (${p.modules.length})</button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }

            ${
              scopeMode === 'modules'
                ? `<div class="sc-wiz-mod-picker">
                    <div class="sc-wiz-chips-row" style="justify-content:space-between">
                      <div style="display:flex;gap:5px;flex-wrap:wrap">
                        <button type="button" class="sc-chip" data-wiz-mod-quick="all">Select All</button>
                        ${unplacedCount > 0 ? `<button type="button" class="sc-chip" data-wiz-mod-quick="unplaced">Only Unplaced (${unplacedCount})</button>` : ''}
                        ${slnSummary.activeModuleId ? `<button type="button" class="sc-chip" data-wiz-mod-quick="active">Active + Linked</button>` : ''}
                        <button type="button" class="sc-chip" data-wiz-mod-quick="none">Clear</button>
                      </div>
                      <input type="search" id="scWizModSearch" class="sc-wiz-input sc-wiz-search" value="${escapeHtml(moduleSearch)}" placeholder="Filter modules…" />
                    </div>
                    <div class="sc-wiz-chips-row" style="max-height:112px;overflow:auto">
                      ${allModEntries
                        .filter(({ project, module }) => !mq || `${module.name} ${project.name} ${module.kind} ${module.folder}`.toLowerCase().includes(mq))
                        .slice(0, 80)
                        .map(({ project, module }) => {
                          const on = selectedModuleIds.has(module.id);
                          const isAct = module.id === slnSummary.activeModuleId;
                          return `<button type="button" class="sc-chip${on ? ' active' : ''}" data-wiz-mod="${escapeHtml(module.id)}" title="${escapeHtml(project.name)} / ${escapeHtml(module.folder)}"><span class="sc-dot" style="background:${escapeHtml(project.color)}"></span>${isAct ? '★ ' : ''}${escapeHtml(module.name)}</button>`;
                        })
                        .join('')}
                    </div>
                  </div>`
                : ''
            }

            ${
              actionMode === 'create'
                ? `<label class="sc-wiz-check-inline">
                    <input type="checkbox" id="scWizBlank" ${startBlank ? 'checked' : ''} />
                    <span>Start as an Empty Blank Canvas (manual drag &amp; drop placement only)</span>
                  </label>`
                : actionMode === 'sync'
                  ? `<div class="sc-wiz-checks-grid" style="margin-top:6px">
                      <label class="sc-wiz-check"><input type="checkbox" id="scWizPrune" ${pruneStaleOnSync ? 'checked' : ''} /> <span>Remove cards for deleted modules</span></label>
                      <label class="sc-wiz-check"><input type="checkbox" id="scWizReorg" ${reorganizeOnSync ? 'checked' : ''} /> <span>Re-organize all cards after sync (off preserves manual layout)</span></label>
                    </div>`
                  : ''
            }
          </section>

          <section class="sc-wiz-section${startBlank && actionMode === 'create' ? ' is-disabled' : ''}">
            <h3 class="sc-wiz-sec-title">2. Artifacts, Module Roles &amp; Live Studio Panels</h3>
            <div class="sc-wiz-checks-grid">
              <label class="sc-wiz-check"><input type="checkbox" id="scWizGraphs" ${includeGraphs ? 'checked' : ''} /> <span>◈ Node Graphs</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizPreviews" ${includePreviews ? 'checked' : ''} /> <span>▶ Live Interactive Previews</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizDesigns" ${includeDesigns ? 'checked' : ''} /> <span>◫ Design Wireframe Views</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizSpecs" ${includeSpecs ? 'checked' : ''} /> <span>λ Spec JSON / AST Cards</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizAutoLink" ${autoLink ? 'checked' : ''} /> <span>☍ Semantic Auto-Linking</span></label>
            </div>

            ${
              scopeMode !== 'modules'
                ? `<div class="sc-wiz-chips-row">
                    <span class="sc-wiz-lbl">Module Roles:</span>
                    ${ROLE_LABELS.map(
                      (r) =>
                        `<button type="button" class="sc-chip${selectedRoles.has(r.kind) ? ' active' : ''}" data-wiz-role="${r.kind}">${escapeHtml(r.label)}</button>`
                    ).join('')}
                  </div>`
                : ''
            }

            <div class="sc-wiz-chips-row">
              <span class="sc-wiz-lbl">Embedded Studio Panels:</span>
              ${(Object.keys(SPATIAL_PANEL_META) as SpatialCanvasPanelKind[])
                .map((pk) => {
                  const pm = SPATIAL_PANEL_META[pk];
                  return `<button type="button" class="sc-chip${selectedPanels.has(pk) ? ' active' : ''}" data-wiz-panel="${pk}" title="${escapeHtml(pm.description)}">${pm.icon} ${escapeHtml(pm.shortLabel)}</button>`;
                })
                .join('')}
            </div>
          </section>

          <section class="sc-wiz-section${startBlank && actionMode === 'create' ? ' is-disabled' : ''}">
            <div class="sc-wiz-sec-head">
              <h3 class="sc-wiz-sec-title">3. Target Code Generators (${selectedTargets.size} selected of ${totalTargetCount})</h3>
              <input type="search" id="scWizTargetSearch" class="sc-wiz-input sc-wiz-search" value="${escapeHtml(targetSearch)}" placeholder="Filter ${totalTargetCount} targets (e.g. llvm, vue, flutter, ratatui, uno)…" />
            </div>

            <div class="sc-wiz-chips-row">
              <span class="sc-wiz-lbl">Quick Stacks:</span>
              ${TARGET_PRESETS.map(
                (pr) => `<button type="button" class="sc-chip" data-wiz-preset="${pr.id}">${escapeHtml(pr.label)}</button>`
              ).join('')}
            </div>

            <div class="sc-wiz-targets-grid">
              ${groupedTargets
                .map((g) => {
                  const filtered = g.plugins.filter((p) => {
                    if (!q) return true;
                    return `${p.label} ${p.shortLabel} ${p.id} ${g.label}`.toLowerCase().includes(q);
                  });
                  if (filtered.length === 0) return '';
                  return `
                    <div class="sc-wiz-cat-block">
                      <div class="sc-wiz-cat-title">${escapeHtml(g.label)} (${filtered.length})</div>
                      <div class="sc-wiz-cat-chips">
                        ${filtered
                          .map((p) => {
                            const tid = fromRegistryTargetId(p.id);
                            const on = selectedTargets.has(tid);
                            return `<button type="button" class="sc-chip${on ? ' active' : ''}" data-wiz-target="${escapeHtml(tid)}" title="${escapeHtml(p.label)}">${on ? '✓ ' : ''}${escapeHtml(p.shortLabel)}</button>`;
                          })
                          .join('')}
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>
        </div>

        <footer class="sc-wiz-foot">
          <div class="sc-wiz-summary">
            ${
              actionMode === 'sync' && activeCanvas
                ? `Will sync <b>${escapeHtml(activeCanvas.name)}.canvas</b> with up to <b>${est.cards}</b> desired cards (${est.modules} modules · ${est.targets} targets · ${selectedPanels.size} panels)`
                : actionMode === 'rebuild' && activeCanvas
                  ? `Will rebuild <b>${escapeHtml(activeCanvas.name)}.canvas</b> in-place with <b>${est.cards}</b> cards (${est.modules} modules · ${est.targets} targets)`
                  : `Will create <b>${escapeHtml(canvasName || 'Canvas')}.canvas</b> with <b>${est.cards}</b> cards (${est.modules} modules · ${est.targets} targets · ${selectedPanels.size} panels)`
            }
          </div>
          <div class="sc-wiz-foot-btns">
            <button type="button" class="sc-btn" id="scWizCancelBtn">Cancel</button>
            <button type="button" class="sc-btn sc-btn-accent" id="scWizCreateBtn">${actionCta}</button>
          </div>
        </footer>
      </div>
    `;

    const close = () => {
      try {
        dialog.close();
      } catch {
        // ignore
      }
      dialog.remove();
      activeWizardDialog = null;
    };

    dialog.querySelector<HTMLButtonElement>('#scWizCloseBtn')?.addEventListener('click', close);
    dialog.querySelector<HTMLButtonElement>('#scWizCancelBtn')?.addEventListener('click', close);

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        actionMode = b.dataset.wizMode as 'create' | 'sync' | 'rebuild';
        renderWizard();
      });
    });

    dialog.querySelector<HTMLInputElement>('#scWizName')?.addEventListener('input', (e) => {
      canvasName = (e.target as HTMLInputElement).value;
      const sum = dialog.querySelector<HTMLElement>('.sc-wiz-summary b');
      if (sum) sum.textContent = `${canvasName || 'Canvas'}.canvas`;
    });

    dialog.querySelector<HTMLSelectElement>('#scWizOwner')?.addEventListener('change', (e) => {
      ownerProjectId = (e.target as HTMLSelectElement).value;
    });

    dialog.querySelector<HTMLSelectElement>('#scWizScope')?.addEventListener('change', (e) => {
      scopeMode = (e.target as HTMLSelectElement).value as ScopeMode;
      renderWizard();
    });

    dialog.querySelector<HTMLSelectElement>('#scWizLayout')?.addEventListener('change', (e) => {
      layoutMode = (e.target as HTMLSelectElement).value as SpatialCanvasLayoutMode;
    });

    dialog.querySelector<HTMLInputElement>('#scWizBlank')?.addEventListener('change', (e) => {
      startBlank = (e.target as HTMLInputElement).checked;
      renderWizard();
    });
    dialog.querySelector<HTMLInputElement>('#scWizPrune')?.addEventListener('change', (e) => {
      pruneStaleOnSync = (e.target as HTMLInputElement).checked;
    });
    dialog.querySelector<HTMLInputElement>('#scWizReorg')?.addEventListener('change', (e) => {
      reorganizeOnSync = (e.target as HTMLInputElement).checked;
    });

    dialog.querySelector<HTMLInputElement>('#scWizGraphs')?.addEventListener('change', (e) => {
      includeGraphs = (e.target as HTMLInputElement).checked;
      renderWizard();
    });
    dialog.querySelector<HTMLInputElement>('#scWizPreviews')?.addEventListener('change', (e) => {
      includePreviews = (e.target as HTMLInputElement).checked;
      renderWizard();
    });
    dialog.querySelector<HTMLInputElement>('#scWizDesigns')?.addEventListener('change', (e) => {
      includeDesigns = (e.target as HTMLInputElement).checked;
      renderWizard();
    });
    dialog.querySelector<HTMLInputElement>('#scWizSpecs')?.addEventListener('change', (e) => {
      includeSpecs = (e.target as HTMLInputElement).checked;
      renderWizard();
    });
    dialog.querySelector<HTMLInputElement>('#scWizAutoLink')?.addEventListener('change', (e) => {
      autoLink = (e.target as HTMLInputElement).checked;
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-proj]').forEach((b) => {
      b.addEventListener('click', () => {
        const pid = b.dataset.wizProj!;
        if (selectedProjectIds.has(pid)) selectedProjectIds.delete(pid);
        else selectedProjectIds.add(pid);
        renderWizard();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-mod]').forEach((b) => {
      b.addEventListener('click', () => {
        const mid = b.dataset.wizMod!;
        if (selectedModuleIds.has(mid)) selectedModuleIds.delete(mid);
        else selectedModuleIds.add(mid);
        renderWizard();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-mod-quick]').forEach((b) => {
      b.addEventListener('click', () => {
        const kind = b.dataset.wizModQuick;
        selectedModuleIds.clear();
        if (kind === 'all') allModEntries.forEach((e) => selectedModuleIds.add(e.module.id));
        else if (kind === 'unplaced') slnSummary.unplacedModuleIds.forEach((id) => selectedModuleIds.add(id));
        else if (kind === 'active') slnSummary.activeModuleNeighborhoodIds.forEach((id) => selectedModuleIds.add(id));
        renderWizard();
      });
    });

    dialog.querySelector<HTMLInputElement>('#scWizModSearch')?.addEventListener('input', (e) => {
      moduleSearch = (e.target as HTMLInputElement).value;
      renderWizard();
      const el = dialog.querySelector<HTMLInputElement>('#scWizModSearch');
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-role]').forEach((b) => {
      b.addEventListener('click', () => {
        const rk = b.dataset.wizRole as ModuleKind;
        if (selectedRoles.has(rk)) selectedRoles.delete(rk);
        else selectedRoles.add(rk);
        renderWizard();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-panel]').forEach((b) => {
      b.addEventListener('click', () => {
        const pk = b.dataset.wizPanel as SpatialCanvasPanelKind;
        if (selectedPanels.has(pk)) selectedPanels.delete(pk);
        else selectedPanels.add(pk);
        renderWizard();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const pid = b.dataset.wizPreset;
        selectedTargets.clear();
        if (pid === 'active_studio') {
          const act = studioActiveTargets.length > 0 ? studioActiveTargets : ['lean', 'tsx'];
          for (const t of act) selectedTargets.add(t);
        } else {
          const pr = TARGET_PRESETS.find((x) => x.id === pid);
          if (pr) for (const t of pr.targets) selectedTargets.add(t);
        }
        renderWizard();
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>('[data-wiz-target]').forEach((b) => {
      b.addEventListener('click', () => {
        const tid = b.dataset.wizTarget!;
        if (selectedTargets.has(tid)) selectedTargets.delete(tid);
        else selectedTargets.add(tid);
        renderWizard();
      });
    });

    const searchInp = dialog.querySelector<HTMLInputElement>('#scWizTargetSearch');
    searchInp?.addEventListener('input', () => {
      targetSearch = searchInp.value;
      const gridEl = dialog.querySelector<HTMLElement>('.sc-wiz-targets-grid');
      if (!gridEl) return;
      const fq = targetSearch.trim().toLowerCase();
      gridEl.innerHTML = groupedTargets
        .map((g) => {
          const filtered = g.plugins.filter((p) => {
            if (!fq) return true;
            return `${p.label} ${p.shortLabel} ${p.id} ${g.label}`.toLowerCase().includes(fq);
          });
          if (filtered.length === 0) return '';
          return `
            <div class="sc-wiz-cat-block">
              <div class="sc-wiz-cat-title">${escapeHtml(g.label)} (${filtered.length})</div>
              <div class="sc-wiz-cat-chips">
                ${filtered
                  .map((p) => {
                    const tid = fromRegistryTargetId(p.id);
                    const on = selectedTargets.has(tid);
                    return `<button type="button" class="sc-chip${on ? ' active' : ''}" data-wiz-target="${escapeHtml(tid)}" title="${escapeHtml(p.label)}">${on ? '✓ ' : ''}${escapeHtml(p.shortLabel)}</button>`;
                  })
                  .join('')}
              </div>
            </div>
          `;
        })
        .join('');
      gridEl.querySelectorAll<HTMLButtonElement>('[data-wiz-target]').forEach((b) => {
        b.addEventListener('click', () => {
          const tid = b.dataset.wizTarget!;
          if (selectedTargets.has(tid)) selectedTargets.delete(tid);
          else selectedTargets.add(tid);
          renderWizard();
        });
      });
    });

    dialog.querySelector<HTMLButtonElement>('#scWizCreateBtn')?.addEventListener('click', () => {
      const explicitModuleIds =
        scopeMode === 'active_context'
          ? slnSummary.activeModuleNeighborhoodIds
          : scopeMode === 'modules'
            ? [...selectedModuleIds]
            : undefined;

      const commonCfg = {
        description,
        ownerProjectId: ownerProjectId || undefined,
        folder: init.defaultFolder || 'Canvases',
        includeAllProjects: scopeMode === 'solution',
        projectIds: scopeMode === 'projects' ? [...selectedProjectIds] : [],
        moduleIds: explicitModuleIds,
        activeModuleId: slnSummary.activeModuleId || undefined,
        layoutMode,
        includeGraphs,
        includePreviews,
        includeDesigns,
        includeSpecs,
        moduleKinds: [...selectedRoles],
        codeTargets: [...selectedTargets],
        resolveCodeTargetLabel: (t: string) => getCodeTargetMeta(t).shortLabel,
        panels: [...selectedPanels],
        autoLink
      };

      let targetCanvasId = '';

      if (actionMode === 'sync' && activeCanvas) {
        const res = syncSpatialCanvasWithSolution(activeCanvas, sln, {
          ...commonCfg,
          pruneStale: pruneStaleOnSync,
          reorganize: reorganizeOnSync
        });
        targetCanvasId = activeCanvas.id;
        saveSolutionToBrowser(sln);
        close();
        callbacks.refreshSolutionExplorer?.();
        callbacks.openSpatialCanvasTab?.(activeCanvas.id);
        init.onCanvasReady?.(activeCanvas.id, false);
        showToast(
          `Synced '${activeCanvas.name}': +${res.addedCards} added, ${res.removedCards} pruned (${res.totalCards} cards total)`
        );
        return;
      }

      if (actionMode === 'rebuild' && activeCanvas) {
        const rebuilt = generateSpatialCanvasForSolution(sln, {
          ...commonCfg,
          name: activeCanvas.name
        });
        activeCanvas.cards = rebuilt.cards;
        activeCanvas.links = rebuilt.links;
        activeCanvas.layoutMode = rebuilt.layoutMode;
        activeCanvas.filters = rebuilt.filters;
        activeCanvas.updatedAt = new Date().toISOString();
        targetCanvasId = activeCanvas.id;
        saveSolutionToBrowser(sln);
        close();
        callbacks.refreshSolutionExplorer?.();
        callbacks.openSpatialCanvasTab?.(activeCanvas.id);
        init.onCanvasReady?.(activeCanvas.id, scopeMode === 'active_context');
        showToast(`Rebuilt '${activeCanvas.name}' (${activeCanvas.cards.filter((c) => c.kind !== 'group').length} cards)`);
        return;
      }

      const created = startBlank
        ? createEmptySpatialCanvas(canvasName || 'BlankCanvas', {
            projectId: ownerProjectId || undefined,
            folder: init.defaultFolder || 'Canvases',
            description,
            layoutMode
          })
        : generateSpatialCanvasForSolution(sln, {
            ...commonCfg,
            name: canvasName || 'ArchitectureCanvas'
          });

      addSpatialCanvasToSolution(sln, created);
      targetCanvasId = created.id;
      if (created.projectId) {
        state.explorerExpandedIds.add(created.projectId);
        state.explorerExpandedIds.add(`${created.projectId}::folder::${created.folder || 'Canvases'}`);
      } else {
        state.explorerExpandedIds.add('__solution__::canvases');
      }
      saveSolutionToBrowser(sln);
      close();
      callbacks.refreshSolutionExplorer?.();
      callbacks.openSpatialCanvasTab?.(targetCanvasId);
      init.onCanvasReady?.(targetCanvasId, scopeMode === 'active_context');
      showToast(`Created Spatial Canvas '${created.name}' (${created.cards.filter((c) => c.kind !== 'group').length} cards)`);
    });
    const nextBody = dialog.querySelector<HTMLElement>('.sc-wiz-body');
    if (nextBody && prevBodyScroll > 0) nextBody.scrollTop = prevBodyScroll;
  };

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    dialog.close();
    dialog.remove();
    if (activeWizardDialog === dialog) activeWizardDialog = null;
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      dialog.close();
      dialog.remove();
      if (activeWizardDialog === dialog) activeWizardDialog = null;
    }
  });

  renderWizard();
  dialog.showModal();
}
