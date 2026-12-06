import { defaultCodegenRegistry } from '@leanui/codegen';
import {
  ALL_SPATIAL_MODULE_KINDS,
  SPATIAL_PANEL_META,
  addSpatialCanvasToSolution,
  createEmptySpatialCanvas,
  escapeHtml,
  generateSpatialCanvasForSolution,
  getAllModules,
  sanitizeIdent,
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
}

const TARGET_PRESETS: Array<{ id: string; label: string; targets: string[] }> = [
  { id: 'none', label: 'None (0)', targets: [] },
  { id: 'core', label: '5 Core', targets: [...CORE_CODE_TARGETS] },
  { id: 'web', label: 'Modern Web', targets: ['tsx', 'vue', 'angular', 'svelte', 'solid', 'nextjs'] },
  { id: 'mobile', label: 'Mobile', targets: ['flutter', 'swiftui', 'android_kotlin', 'react_native'] },
  { id: 'dotnet', label: '.NET Suite', targets: ['uno', 'winui', 'wpf', 'winforms', 'maui'] },
  { id: 'native', label: 'Native OS', targets: ['ferro', 'qt', 'gtk', 'win32', 'appkit', 'delphi'] },
  { id: 'tui', label: 'TUI', targets: ['ncurses', 'ratatui', 'bubbletea', 'textual', 'ink'] },
  { id: 'systems', label: 'Systems', targets: ['osprey', 'win32_asm', 'cobol', 'fortran'] }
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
 * Opens the interactive Infinite Spatial Canvas Wizard for creating an organized, semantically linked
 * architecture canvas for a specified project or entire solution with chosen codegen targets & panels.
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
  const defaultProj = init.defaultProjectId ? projects.find((p) => p.id === init.defaultProjectId) : null;

  let canvasName = defaultProj ? `${sanitizeIdent(defaultProj.name, 'Project')}Canvas` : `${sanitizeIdent(sln.name, 'Solution')}Canvas`;
  let description = defaultProj
    ? `Infinite spatial workspace for ${defaultProj.name}`
    : `Solution-wide spatial architecture workspace for ${sln.name}`;
  let scopeMode: 'solution' | 'projects' = defaultProj ? 'projects' : 'solution';
  const selectedProjectIds = new Set<string>(defaultProj ? [defaultProj.id] : projects.map((p) => p.id));
  let ownerProjectId = defaultProj ? defaultProj.id : '';
  let layoutMode: SpatialCanvasLayoutMode = defaultProj ? 'mvvm_pipeline' : 'project_swimlanes';
  let startBlank = false;

  let includeGraphs = true;
  let includePreviews = true;
  let includeDesigns = false;
  let includeSpecs = false;
  let autoLink = true;
  const selectedRoles = new Set<ModuleKind>(ALL_SPATIAL_MODULE_KINDS);
  const selectedPanels = new Set<SpatialCanvasPanelKind>(['debug', 'monitor', 'proofs']);
  const selectedTargets = new Set<string>(['lean', 'tsx']);
  let targetSearch = '';

  const dialog = document.createElement('dialog');
  dialog.id = 'spatialCanvasWizardDialog';
  dialog.className = 'sc-wizard-dialog';
  document.body.appendChild(dialog);
  activeWizardDialog = dialog;

  const groupedTargets = defaultCodegenRegistry.listByCategory();

  const estimateSummary = () => {
    if (startBlank) return { modules: 0, cards: selectedPanels.size, targets: 0 };
    const mods = getAllModules(sln).filter(({ project, module }) => {
      if (scopeMode === 'projects' && !selectedProjectIds.has(project.id)) return false;
      if (!selectedRoles.has(module.kind)) return false;
      return true;
    });
    const capped = mods.slice(0, 64);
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
    const est = estimateSummary();
    const q = targetSearch.trim().toLowerCase();

    dialog.innerHTML = `
      <div class="sc-wiz-shell">
        <header class="sc-wiz-head">
          <div>
            <h2 class="sc-wiz-title">✦ Infinite Spatial Canvas Wizard</h2>
            <p class="sc-wiz-sub">Create a persistent spatial canvas saved in the Solution Explorer with graphs, previews, live panels &amp; any of 44 codegen targets.</p>
          </div>
          <button type="button" class="sc-btn sc-icon-btn" id="scWizCloseBtn" aria-label="Close">×</button>
        </header>

        <div class="sc-wiz-body scroller">
          <section class="sc-wiz-section">
            <h3 class="sc-wiz-sec-title">1. Canvas Identity, Scope &amp; Organization</h3>
            <div class="sc-wiz-grid-2">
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
            </div>

            <div class="sc-wiz-grid-2">
              <label class="sc-wiz-field">
                <span>Module Scope</span>
                <select id="scWizScope" class="sc-wiz-input">
                  <option value="solution"${scopeMode === 'solution' ? ' selected' : ''}>Entire Solution (${getAllModules(sln).length} modules across ${projects.length} projects)</option>
                  <option value="projects"${scopeMode === 'projects' ? ' selected' : ''}>Selected Project(s) Only</option>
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

            <label class="sc-wiz-check-inline">
              <input type="checkbox" id="scWizBlank" ${startBlank ? 'checked' : ''} />
              <span>Start as an Empty Blank Canvas (manual drag &amp; drop placement only)</span>
            </label>
          </section>

          <section class="sc-wiz-section${startBlank ? ' is-disabled' : ''}">
            <h3 class="sc-wiz-sec-title">2. Artifacts, Module Roles &amp; Live Studio Panels</h3>
            <div class="sc-wiz-checks-grid">
              <label class="sc-wiz-check"><input type="checkbox" id="scWizGraphs" ${includeGraphs ? 'checked' : ''} /> <span>◈ Node Graphs</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizPreviews" ${includePreviews ? 'checked' : ''} /> <span>▶ Live Interactive Previews</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizDesigns" ${includeDesigns ? 'checked' : ''} /> <span>◫ Design Wireframe Views</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizSpecs" ${includeSpecs ? 'checked' : ''} /> <span>λ Spec JSON / AST Cards</span></label>
              <label class="sc-wiz-check"><input type="checkbox" id="scWizAutoLink" ${autoLink ? 'checked' : ''} /> <span>☍ Semantic Auto-Linking</span></label>
            </div>

            <div class="sc-wiz-chips-row">
              <span class="sc-wiz-lbl">Module Roles:</span>
              ${ROLE_LABELS.map(
                (r) =>
                  `<button type="button" class="sc-chip${selectedRoles.has(r.kind) ? ' active' : ''}" data-wiz-role="${r.kind}">${escapeHtml(r.label)}</button>`
              ).join('')}
            </div>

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

          <section class="sc-wiz-section${startBlank ? ' is-disabled' : ''}">
            <div class="sc-wiz-sec-head">
              <h3 class="sc-wiz-sec-title">3. Target Code Generators (${selectedTargets.size} selected of 44)</h3>
              <input type="search" id="scWizTargetSearch" class="sc-wiz-input sc-wiz-search" value="${escapeHtml(targetSearch)}" placeholder="Filter 44 codegen targets (e.g. vue, flutter, ratatui, uno)…" />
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
            Will create <b>${escapeHtml(canvasName || 'Canvas')}.canvas</b> with
            <b>${est.cards}</b> cards (${est.modules} modules · ${est.targets} code targets · ${selectedPanels.size} live panels)
          </div>
          <div class="sc-wiz-foot-btns">
            <button type="button" class="sc-btn" id="scWizCancelBtn">Cancel</button>
            <button type="button" class="sc-btn sc-btn-accent" id="scWizCreateBtn">✦ Create &amp; Open Canvas</button>
          </div>
        </footer>
      </div>
    `;

    // Wire events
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

    dialog.querySelector<HTMLInputElement>('#scWizName')?.addEventListener('input', (e) => {
      canvasName = (e.target as HTMLInputElement).value;
      const sum = dialog.querySelector<HTMLElement>('.sc-wiz-summary b');
      if (sum) sum.textContent = `${canvasName || 'Canvas'}.canvas`;
    });

    dialog.querySelector<HTMLSelectElement>('#scWizOwner')?.addEventListener('change', (e) => {
      ownerProjectId = (e.target as HTMLSelectElement).value;
    });

    dialog.querySelector<HTMLSelectElement>('#scWizScope')?.addEventListener('change', (e) => {
      scopeMode = (e.target as HTMLSelectElement).value as 'solution' | 'projects';
      renderWizard();
    });

    dialog.querySelector<HTMLSelectElement>('#scWizLayout')?.addEventListener('change', (e) => {
      layoutMode = (e.target as HTMLSelectElement).value as SpatialCanvasLayoutMode;
    });

    dialog.querySelector<HTMLInputElement>('#scWizBlank')?.addEventListener('change', (e) => {
      startBlank = (e.target as HTMLInputElement).checked;
      renderWizard();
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
        const pr = TARGET_PRESETS.find((x) => x.id === b.dataset.wizPreset);
        if (!pr) return;
        selectedTargets.clear();
        for (const t of pr.targets) selectedTargets.add(t);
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
      const created = startBlank
        ? createEmptySpatialCanvas(canvasName || 'BlankCanvas', {
            projectId: ownerProjectId || undefined,
            folder: init.defaultFolder || 'Canvases',
            description,
            layoutMode
          })
        : generateSpatialCanvasForSolution(sln, {
            name: canvasName || 'ArchitectureCanvas',
            description,
            ownerProjectId: ownerProjectId || undefined,
            folder: init.defaultFolder || 'Canvases',
            includeAllProjects: scopeMode === 'solution',
            projectIds: scopeMode === 'projects' ? [...selectedProjectIds] : [],
            layoutMode,
            includeGraphs,
            includePreviews,
            includeDesigns,
            includeSpecs,
            moduleKinds: [...selectedRoles],
            codeTargets: [...selectedTargets],
            resolveCodeTargetLabel: (t) => getCodeTargetMeta(t).shortLabel,
            panels: [...selectedPanels],
            autoLink
          });

      addSpatialCanvasToSolution(sln, created);
      if (created.projectId) {
        state.explorerExpandedIds.add(created.projectId);
        state.explorerExpandedIds.add(`${created.projectId}::folder::${created.folder || 'Canvases'}`);
      } else {
        state.explorerExpandedIds.add('__solution__::canvases');
      }
      saveSolutionToBrowser(sln);
      close();
      callbacks.refreshSolutionExplorer?.();
      callbacks.openSpatialCanvasTab?.(created.id);
      showToast(`Created Spatial Canvas '${created.name}' (${created.cards.filter((c) => c.kind !== 'group').length} cards)`);
    });
  };

  renderWizard();
  dialog.showModal();
}
