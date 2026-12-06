import {
  addSpatialCanvasToSolution,
  createFolderInProject,
  createModuleFromGraph,
  deleteFolderInProject,
  deleteModuleFromSolution,
  deleteProjectFromSolution,
  deleteSpatialCanvasFromSolution,
  duplicateModuleInSolution,
  duplicateSpatialCanvasInSolution,
  escapeHtml,
  findModuleInSolution,
  findSpatialCanvasInSolution,
  flattenSolutionTree,
  generateLargeScaleSolution,
  getAllModules,
  getProjectFolders,
  moveModuleToFolder,
  normalizeFolderPath,
  normalizeSpatialCanvasDocument,
  parseAndNormalizeSolution,
  renameFolderInProject,
  renameModuleInSolution,
  renameProject,
  renameSolution,
  renameSpatialCanvasInSolution,
  sanitizeIdent,
  type ModuleKind,
  type SolutionTreeRow,
  type SpecGraph
} from '@leanui/core';
import { syncActiveModuleToSolution, syncActiveSubProgramBack, type StudioCallbacks, type StudioState } from '../state.js';
import { showStudioContextMenu, type StudioContextMenuEntry } from './context-menu.js';
import { renderIcon, renderModuleKindIcon } from './icons.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import { openKeyboardShortcutsModal } from './keybindings.js';
import { connectAndWriteLocalFolder, getConnectedFolderName } from './folder-sync.js';
import {
  MODULE_KIND_META,
  openMoveModuleDialog,
  openNewItemDialog,
  openNewProjectDialog,
  openSolutionHubDialog
} from './solution-dialogs.js';
import { getActiveSolutionFileName, saveSolutionToBrowser, saveSolutionToDisk } from './solution-store.js';

const ROW_HEIGHT = 22;
const OVERSCAN = 8;

let activeExplorerInstance: SolutionExplorerController | null = null;

export function moveModuleInExplorer(modId: string, projId: string, folder: string): boolean {
  return activeExplorerInstance?.moveModuleFromDrop(modId, projId, folder) ?? false;
}

export class SolutionExplorerController {
  private state: StudioState;
  private callbacks: StudioCallbacks;
  private rows: SolutionTreeRow[] = [];
  private scrollEl: HTMLElement;
  private spacerEl: HTMLElement;
  private viewportEl: HTMLElement;
  private initialized = false;
  private treeMenuEl: HTMLElement | null = null;

  constructor(state: StudioState, callbacks: StudioCallbacks) {
    this.state = state;
    this.callbacks = callbacks;
    this.scrollEl = getRequiredEl('explorerScroll');
    this.spacerEl = getRequiredEl('explorerSpacer');
    this.viewportEl = getRequiredEl('explorerRows');
    activeExplorerInstance = this;
    this.initEvents();
  }

  private getOrCreateTreeMenu(): HTMLElement {
    if (!this.treeMenuEl) {
      this.treeMenuEl = document.createElement('div');
      this.treeMenuEl.className = 'context-menu';
      this.treeMenuEl.hidden = true;
      document.body.appendChild(this.treeMenuEl);
      document.addEventListener('click', () => {
        if (this.treeMenuEl) this.treeMenuEl.hidden = true;
      });
    }
    return this.treeMenuEl;
  }

  private showTreeContextMenu(
    x: number,
    y: number,
    items: Array<{ label?: string; danger?: boolean; sep?: boolean; shortcut?: string; onClick?: () => void }>
  ): void {
    const entries: StudioContextMenuEntry[] = items.map((item, idx) =>
      item.sep
        ? { kind: 'separator' }
        : {
            id: `exp_ctx_${idx}`,
            label: item.label || '',
            shortcut: item.shortcut,
            tone: item.danger ? 'danger' : 'default',
            onSelect: () => item.onClick?.()
          }
    );
    showStudioContextMenu(x, y, entries, { scope: 'solution-explorer' });
  }

  private expandPath(projectId: string, folderPath?: string): void {
    this.state.explorerExpandedIds.add(projectId);
    if (!folderPath) return;
    const parts = normalizeFolderPath(folderPath, '').split('/').filter(Boolean);
    let acc = '';
    for (const seg of parts) {
      acc = acc ? `${acc}/${seg}` : seg;
      this.state.explorerExpandedIds.add(`${projectId}::folder::${acc}`);
    }
  }

  private initEvents(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.scrollEl.addEventListener('scroll', () => {
      this.renderVisibleSlice();
    });

    // Empty Solution Explorer area context menu + Keyboard navigation (ArrowUp/Down, Enter, F2, Delete)
    this.scrollEl.tabIndex = 0;
    this.scrollEl.addEventListener('contextmenu', (e) => {
      if ((e.target as HTMLElement).closest('.tree-row')) return;
      e.preventDefault();
      this.showTreeContextMenu(e.clientX, e.clientY, [
        { label: '+ Add New Project…', onClick: () => openNewProjectDialog(this.state, this.callbacks) },
        { label: '+ Add New Item / Module…', onClick: () => openNewItemDialog(this.state, this.callbacks) },
        { label: '✦ New Infinite Spatial Canvas (Wizard)…', onClick: () => this.callbacks.openSpatialCanvasWizard?.() },
        { sep: true },
        { label: '✓ Verify Entire Solution', onClick: () => this.callbacks.verifyEntireSolution() },
        { label: '× Close All Open Documents', onClick: () => document.getElementById('closeAllDocsMenuBtn')?.click() },
        { sep: true },
        { label: '⌨ Keyboard Shortcuts & Help', shortcut: '?', onClick: () => openKeyboardShortcutsModal('explorer') }
      ]);
    });
    this.scrollEl.addEventListener('keydown', (e) => {
      if (e.key === 'F2' && this.state.activeModuleId) {
        e.preventDefault();
        this.promptRenameModule(this.state.activeModuleId);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.state.activeModuleId) {
        e.preventDefault();
        this.confirmDeleteModule(this.state.activeModuleId);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const modRows = this.rows.filter((r) => r.rowType === 'module' && r.moduleId);
        if (modRows.length === 0) return;
        e.preventDefault();
        const curIdx = modRows.findIndex((r) => r.moduleId === this.state.activeModuleId);
        const nextIdx =
          e.key === 'ArrowDown'
            ? (curIdx + 1 + modRows.length) % modRows.length
            : (curIdx - 1 + modRows.length) % modRows.length;
        const nextMod = modRows[nextIdx]?.moduleId;
        if (nextMod) this.callbacks.openModuleTab(nextMod);
      }
    });

    const searchInput = getRequiredEl<HTMLInputElement>('explorerSearchInput');
    searchInput.addEventListener('input', () => {
      this.state.explorerQuery = searchInput.value;
      this.scrollEl.scrollTop = 0;
      this.render();
    });

    document.querySelectorAll<HTMLButtonElement>('[data-kind-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.explorerKindFilter = (btn.dataset.kindFilter as ModuleKind | 'all') || 'all';
        document.querySelectorAll<HTMLButtonElement>('[data-kind-filter]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.scrollEl.scrollTop = 0;
        this.render();
      });
    });

    // Rename active Solution
    document.getElementById('explorerRenameSlnBtn')?.addEventListener('click', () => {
      const next = window.prompt('Rename Solution:', this.state.solution.name);
      if (!next || !next.trim()) return;
      renameSolution(this.state.solution, next);
      saveSolutionToBrowser(this.state.solution);
      this.render();
      showToast(`Renamed Solution to '${this.state.solution.name}'`);
    });

    // Solution Hub: Create New Solution / Blank Solution / Open & Manage / Close Solution
    document.getElementById('explorerNewSlnBtn')?.addEventListener('click', () => {
      openSolutionHubDialog(this.state, this.callbacks, 'create');
    });

    document.getElementById('explorerBlankSlnBtn')?.addEventListener('click', () => {
      this.callbacks.createBlankSolutionNow();
    });

    document.getElementById('explorerOpenSlnBtn')?.addEventListener('click', () => {
      openSolutionHubDialog(this.state, this.callbacks, 'open');
    });

    document.getElementById('explorerCloseSlnBtn')?.addEventListener('click', () => {
      this.callbacks.closeSolution();
    });

    document.getElementById('explorerSaveSlnBtn')?.addEventListener('click', () => {
      syncActiveSubProgramBack(this.state);
      syncActiveModuleToSolution(this.state);
      void saveSolutionToDisk(this.state.solution, { saveAs: false }).then(() => this.render());
    });

    document.getElementById('explorerSyncFolderBtn')?.addEventListener('click', () => {
      syncActiveSubProgramBack(this.state);
      syncActiveModuleToSolution(this.state);
      void connectAndWriteLocalFolder(this.state.solution).then(() => this.render());
    });

    // Add Project from Template Dialog
    getRequiredEl('explorerNewProjBtn').addEventListener('click', () => {
      openNewProjectDialog(this.state, this.callbacks);
    });

    // Add Item / Module from Template Dialog
    getRequiredEl('explorerNewModBtn').addEventListener('click', () => {
      openNewItemDialog(this.state, this.callbacks);
    });

    // Add Folder inside active Project
    document.getElementById('explorerNewFolderBtn')?.addEventListener('click', () => {
      const activeProj =
        this.state.solution.projects.find((p) => p.modules.some((m) => m.id === this.state.activeModuleId)) ||
        this.state.solution.projects[0];
      if (!activeProj) {
        openNewProjectDialog(this.state, this.callbacks);
        return;
      }
      const raw = window.prompt(
        `New folder path in '${activeProj.name}' (use / for nested folders, e.g. Views/Admin):`,
        'Views/Feature'
      );
      if (!raw || !raw.trim()) return;
      const created = createFolderInProject(this.state.solution, activeProj.id, raw);
      if (created) {
        this.expandPath(activeProj.id, created);
        saveSolutionToBrowser(this.state.solution);
        this.render();
        showToast(`Created folder '${created}' in ${activeProj.name}`);
      }
    });

    // Expand / Collapse All toggle
    document.getElementById('explorerToggleExpandBtn')?.addEventListener('click', () => {
      const anyExpanded = this.state.explorerExpandedIds.size > 0;
      if (anyExpanded) {
        this.state.explorerExpandedIds.clear();
      } else {
        for (const p of this.state.solution.projects) {
          this.state.explorerExpandedIds.add(p.id);
          for (const f of getProjectFolders(p)) {
            this.expandPath(p.id, f);
          }
        }
      }
      this.render();
    });

    getRequiredEl('explorerWorkflowBtn').addEventListener('click', () => {
      this.callbacks.openWorkflowTab();
    });

    getRequiredEl('explorerScaleBenchBtn').addEventListener('click', (e) => {
      const targetCount = (e as MouseEvent).shiftKey ? 1200 : 10000;
      const t0 = performance.now();
      const big = generateLargeScaleSolution(targetCount);
      const genMs = Math.round(performance.now() - t0);
      this.callbacks.loadSolution(big);
      showToast(`Generated ${targetCount.toLocaleString()}-Module Enterprise Solution in ${genMs}ms`);
    });

    const actionsMenuBtn = document.getElementById('explorerActionsMenuBtn') as HTMLButtonElement | null;
    if (actionsMenuBtn) {
      actionsMenuBtn.addEventListener('click', () => {
        const trigger = (id: string) => (document.getElementById(id) as HTMLButtonElement | null)?.click();
        const closeDisabled = this.state.solution.projects.length === 0;
        openAnchoredToolbarMenu(actionsMenuBtn, [
          { kind: 'heading', label: 'Solution File & Persistence' },
          { kind: 'item', icon: '+', label: 'New Solution Wizard…', onSelect: () => trigger('explorerNewSlnBtn') },
          { kind: 'item', icon: '◻', label: 'New Blank Solution', onSelect: () => trigger('explorerBlankSlnBtn') },
          { kind: 'item', icon: '📂', label: 'Open Solution / File / Folder…', onSelect: () => trigger('explorerOpenSlnBtn') },
          { kind: 'item', icon: '💾', label: 'Save Solution', shortcut: '⌘S', onSelect: () => trigger('explorerSaveSlnBtn') },
          { kind: 'item', icon: '📁', label: 'Sync with Local Folder…', onSelect: () => trigger('explorerSyncFolderBtn') },
          { kind: 'separator' },
          { kind: 'heading', label: 'Workspace & Scale Tools' },
          { kind: 'item', icon: '✦', label: 'New Infinite Spatial Canvas (Wizard)…', tone: 'accent', onSelect: () => this.callbacks.openSpatialCanvasWizard?.() },
          { kind: 'item', icon: '📁', label: 'New Folder / Subfolder…', onSelect: () => trigger('explorerNewFolderBtn') },
          { kind: 'item', icon: '⇄', label: 'Open Cross-Module Workflow', onSelect: () => trigger('explorerWorkflowBtn') },
          { kind: 'item', icon: '⚡', label: 'Generate 10,000-Module Benchmark', onSelect: () => trigger('explorerScaleBenchBtn') },
          { kind: 'separator' },
          { kind: 'item', icon: '⊘', label: 'Close Active Solution', disabled: closeDisabled, tone: 'danger', onSelect: () => trigger('explorerCloseSlnBtn') }
        ], 'Solution Actions');
      });
    }

    // OS File Drag & Drop (.leanui-sln.json or .leanui.json) directly onto Solution Explorer!
    const panelEl = document.getElementById('panel-explorer');
    if (panelEl) {
      panelEl.addEventListener('dragover', (e) => {
        if (e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
          panelEl.classList.add('explorer-file-drop');
        }
      });
      panelEl.addEventListener('dragleave', () => {
        panelEl.classList.remove('explorer-file-drop');
      });
      panelEl.addEventListener('drop', (e) => {
        panelEl.classList.remove('explorer-file-drop');
        const file = e.dataTransfer?.files?.[0];
        if (!file || !file.name.endsWith('.json')) return;
        e.preventDefault();
        void file.text().then((raw) => {
          try {
            const parsed = JSON.parse(raw) as Record<string, unknown>;
            if (Array.isArray(parsed.projects)) {
              const sln = parseAndNormalizeSolution(parsed);
              saveSolutionToBrowser(sln);
              this.callbacks.loadSolution(sln);
              showToast(`✓ Opened Solution '${sln.name}' from ${file.name}`);
            } else if (Array.isArray(parsed.cards) && typeof parsed.layoutMode === 'string') {
              const canvas = normalizeSpatialCanvasDocument(parsed);
              if (canvas) {
                addSpatialCanvasToSolution(this.state.solution, canvas);
                saveSolutionToBrowser(this.state.solution);
                this.render();
                this.callbacks.openSpatialCanvasTab?.(canvas.id);
                showToast(`✓ Imported Spatial Canvas '${canvas.name}'`);
              }
            } else if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
              const graph = parsed as unknown as SpecGraph;
              const targetProj = this.state.solution.projects[0];
              if (!targetProj) return;
              const mod = createModuleFromGraph(
                this.state.solution,
                targetProj.id,
                graph.title || file.name.replace(/\.leanui\.json$|\.json$/, ''),
                'screen',
                'Imported',
                graph
              );
              if (mod) {
                this.expandPath(targetProj.id, mod.folder);
                saveSolutionToBrowser(this.state.solution);
                this.callbacks.openModuleTab(mod.id);
                this.callbacks.verifyEntireSolution();
                showToast(`✓ Imported module '${mod.name}' into ${targetProj.name}/Imported`);
              }
            } else {
              throw new Error('Expected a LeanUI Solution (.leanui-sln.json) or Module Graph (.leanui.json)');
            }
          } catch (err) {
            showToast(`Drop failed: ${err instanceof Error ? err.message : String(err)}`);
          }
        });
      });
    }
  }

  public render(): void {
    const sln = this.state.solution;
    const totalMods = getAllModules(sln).length;
    const ver = this.state.solutionVerification;

    const closeBtn = document.getElementById('explorerCloseSlnBtn') as HTMLButtonElement | null;
    if (closeBtn) closeBtn.disabled = this.state.solutionClosed;

    if (this.state.solutionClosed) {
      getRequiredEl('explorerSlnName').textContent = 'No Solution Open';
      const badgeEl = getRequiredEl('explorerStatsBadge');
      badgeEl.textContent = 'Closed';
      badgeEl.title = 'Create or open a Solution to begin';
      this.rows = [];
      this.spacerEl.style.height = 'auto';
      this.viewportEl.style.transform = 'translateY(0px)';
      this.viewportEl.innerHTML = `
        <div class="explorer-empty-card">
          <strong>No Solution Open</strong>
          <span>Start fresh with a Blank Solution, run the New Solution wizard, open a saved workspace, or browse all 44 samples.</span>
          <div class="explorer-empty-btns">
            <button type="button" class="btn btn-sm btn-hero" data-exp-empty="new-sln">+ New Solution…</button>
            <button type="button" class="btn btn-sm" data-exp-empty="blank-sln">◻ Blank Solution</button>
            <button type="button" class="btn btn-sm" data-exp-empty="open-sln">📂 Open…</button>
            <button type="button" class="btn btn-sm" data-exp-empty="samples">📚 Samples</button>
          </div>
        </div>
      `;
      this.wireEmptyStateButtons();
      return;
    }

    getRequiredEl('explorerSlnName').textContent = sln.name;
    const activeFile = getActiveSolutionFileName();
    const activeFolder = getConnectedFolderName();
    const badgeEl = getRequiredEl('explorerStatsBadge');
    badgeEl.textContent = `${sln.projects.length} proj • ${totalMods.toLocaleString()} mod${ver ? ` • ${ver.errorCount} err` : ''}`;
    badgeEl.title = activeFile
      ? `Linked file: ${activeFile}`
      : activeFolder
        ? `Synced folder: ${activeFolder}`
        : 'Auto-saved to browser workspace';

    this.rows = flattenSolutionTree(
      sln,
      this.state.explorerExpandedIds,
      this.state.explorerQuery,
      this.state.explorerKindFilter
    );
    this.spacerEl.style.height = this.rows.length > 0 ? `${this.rows.length * ROW_HEIGHT}px` : 'auto';
    this.renderVisibleSlice();
  }

  private wireEmptyStateButtons(): void {
    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-exp-empty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.expEmpty;
        if (act === 'new-sln') openSolutionHubDialog(this.state, this.callbacks, 'create');
        else if (act === 'blank-sln') this.callbacks.createBlankSolutionNow();
        else if (act === 'open-sln') openSolutionHubDialog(this.state, this.callbacks, 'open');
        else if (act === 'samples') this.callbacks.openSampleSelector();
        else if (act === 'new-proj') openNewProjectDialog(this.state, this.callbacks);
      });
    });
  }

  private renderVisibleSlice(): void {
    const scrollTop = this.scrollEl.scrollTop;
    const viewH = this.scrollEl.clientHeight || 420;
    const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const endIdx = Math.min(this.rows.length, Math.ceil((scrollTop + viewH) / ROW_HEIGHT) + OVERSCAN);
    const slice = this.rows.slice(startIdx, endIdx);

    this.viewportEl.style.transform = `translateY(${startIdx * ROW_HEIGHT}px)`;

    if (this.rows.length === 0) {
      if (this.state.solution.projects.length === 0) {
        this.viewportEl.innerHTML = `
          <div class="explorer-empty-card">
            <strong>Blank Solution (0 Projects)</strong>
            <span>Add your first Project from the wizard or open a built-in verified sample.</span>
            <div class="explorer-empty-btns">
              <button type="button" class="btn btn-sm btn-hero" data-exp-empty="new-proj">+ Add First Project…</button>
              <button type="button" class="btn btn-sm" data-exp-empty="samples">📚 Samples</button>
            </div>
          </div>
        `;
        this.wireEmptyStateButtons();
      } else {
        this.viewportEl.innerHTML = `<div class="tree-empty">No modules match filter.</div>`;
      }
      return;
    }

    const modResults = this.state.solutionVerification?.moduleResults;

    this.viewportEl.innerHTML = slice
      .map((row) => {
        const pad = 8 + row.depth * 14;
        if (row.rowType === 'project') {
          return `<div class="tree-row tree-project" style="padding-left:${pad}px" data-tree-toggle="${escapeHtml(row.id)}" data-drop-proj="${escapeHtml(row.projectId)}" data-dnd-proj="${escapeHtml(row.projectId)}" data-dnd-proj-name="${escapeHtml(row.label)}" data-dnd-proj-color="${escapeHtml(row.color || '#3b82f6')}" data-ctx-proj="${escapeHtml(row.projectId)}" title="Click to toggle · Drag project onto Scratchpad, Multi-View, or Flow">
            <span class="tree-chev">${row.expanded ? '▾' : '▸'}</span>
            <span class="tree-proj-dot" style="background:${escapeHtml(row.color || '#3b82f6')}"></span>
            <span class="tree-label">${escapeHtml(row.label)}</span>
            <span class="tree-count">${row.count}</span>
            <span class="tree-row-actions">
              <button type="button" class="tree-act-btn" data-proj-add-mod="${escapeHtml(row.projectId)}" title="Add Item to Project">${renderIcon('plus', { size: 11 })}</button>
              <button type="button" class="tree-act-btn" data-proj-add-dir="${escapeHtml(row.projectId)}" title="New Folder in Project">${renderIcon('folderPlus', { size: 11 })}</button>
              <button type="button" class="tree-del-btn" data-del-proj="${escapeHtml(row.projectId)}" title="Delete Project">${renderIcon('close', { size: 11 })}</button>
            </span>
          </div>`;
        }
        if (row.rowType === 'folder') {
          const fp = row.folderPath || row.label;
          return `<div class="tree-row tree-folder" style="padding-left:${pad}px" data-tree-toggle="${escapeHtml(row.id)}" data-drop-proj="${escapeHtml(row.projectId)}" data-drop-folder="${escapeHtml(fp)}" data-dnd-folder-proj="${escapeHtml(row.projectId)}" data-dnd-folder-path="${escapeHtml(fp)}" data-ctx-folder="${escapeHtml(row.projectId)}::${escapeHtml(fp)}" title="Click to toggle · Drag folder onto Scratchpad, Multi-View, or Flow">
            <span class="tree-chev">${row.expanded ? '▾' : '▸'}</span>
            <span class="tree-folder-ico">${renderIcon(row.expanded ? 'folderOpen' : 'folder', { size: 13 })}</span>
            <span class="tree-label">${escapeHtml(row.label)}</span>
            <span class="tree-count">${row.count}</span>
            <span class="tree-row-actions">
              <button type="button" class="tree-act-btn" data-folder-add-mod="${escapeHtml(row.projectId)}::${escapeHtml(fp)}" title="Add Item in '${escapeHtml(fp)}'">${renderIcon('plus', { size: 11 })}</button>
              <button type="button" class="tree-act-btn" data-folder-add-sub="${escapeHtml(row.projectId)}::${escapeHtml(fp)}" title="New Subfolder in '${escapeHtml(fp)}'">${renderIcon('folderPlus', { size: 11 })}</button>
            </span>
          </div>`;
        }
        if (row.rowType === 'canvas' && row.canvasId) {
          const isActiveCanvas =
            this.state.centerStageMode === 'spatial_canvas' && this.state.activeSpatialCanvasId === row.canvasId;
          return `<div class="tree-row tree-module tree-canvas${isActiveCanvas ? ' active' : ''}" style="padding-left:${pad}px" data-open-canvas="${escapeHtml(row.canvasId)}" title="${escapeHtml(row.label)} (Infinite Spatial Canvas • ${row.cardCount ?? 0} cards)">
            <span class="tree-mod-ico" aria-hidden="true">∞</span>
            <span class="tree-label">${escapeHtml(row.label)}</span>
            <span class="tree-node-cnt">${row.cardCount ?? 0}</span>
            <span class="tree-row-actions">
              <button type="button" class="tree-act-btn" data-ren-canvas="${escapeHtml(row.canvasId)}" title="Rename canvas">${renderIcon('pencil', { size: 11 })}</button>
              <button type="button" class="tree-del-btn" data-del-canvas="${escapeHtml(row.canvasId)}" title="Delete canvas">${renderIcon('close', { size: 11 })}</button>
            </span>
          </div>`;
        }
        const meta = MODULE_KIND_META[row.kind || 'screen'] || MODULE_KIND_META.screen;
        const isActive = row.moduleId === this.state.activeModuleId;
        const mRes = row.moduleId ? modResults?.get(row.moduleId) : null;
        const statusDot =
          mRes && mRes.errorCount > 0
            ? `<span class="tree-status err" title="${mRes.errorCount} errors">●</span>`
            : mRes && mRes.warningCount > 0
              ? `<span class="tree-status warn" title="${mRes.warningCount} warnings">●</span>`
              : `<span class="tree-status ok" title="Verified">●</span>`;
        return `<div class="tree-row tree-module${isActive ? ' active' : ''}" style="padding-left:${pad}px" data-open-mod="${escapeHtml(row.moduleId || '')}" data-drag-mod="${escapeHtml(row.moduleId || '')}" title="${escapeHtml(row.label)} (${meta.label} • ${row.nodeCount ?? 0} nodes) · Drag onto Scratchpad, Flow, Multi-View, Prototype, Graph, 3D, or another Folder">
          <span class="tree-mod-ico">${renderModuleKindIcon(row.kind || 'screen', 13)}</span>
          <span class="tree-label">${escapeHtml(row.label)}</span>
          ${statusDot}
          <span class="tree-node-cnt">${row.nodeCount ?? 0}</span>
          <span class="tree-row-actions">
            <button type="button" class="tree-act-btn" data-ren-mod="${escapeHtml(row.moduleId || '')}" title="Rename module">${renderIcon('pencil', { size: 11 })}</button>
            <button type="button" class="tree-del-btn" data-del-mod="${escapeHtml(row.moduleId || '')}" title="Delete module">${renderIcon('close', { size: 11 })}</button>
          </span>
        </div>`;
      })
      .join('');

    this.wireRowInteractions();
  }

  private wireRowInteractions(): void {
    // Expand / Collapse toggle
    this.viewportEl.querySelectorAll<HTMLElement>('[data-tree-toggle]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.tree-row-actions')) return;
        const id = el.dataset.treeToggle!;
        if (id === '__solution__::canvases') {
          if (this.state.explorerExpandedIds.has('__collapsed_sln_canvases__')) {
            this.state.explorerExpandedIds.delete('__collapsed_sln_canvases__');
            this.state.explorerExpandedIds.add(id);
          } else {
            this.state.explorerExpandedIds.delete(id);
            this.state.explorerExpandedIds.add('__collapsed_sln_canvases__');
          }
          this.render();
          return;
        }
        if (this.state.explorerExpandedIds.has(id)) this.state.explorerExpandedIds.delete(id);
        else this.state.explorerExpandedIds.add(id);
        this.render();
      });
    });

    // Open / Manage Spatial Canvas files
    this.viewportEl.querySelectorAll<HTMLElement>('[data-open-canvas]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.tree-row-actions')) return;
        const cid = el.dataset.openCanvas;
        if (cid) this.callbacks.openSpatialCanvasTab?.(cid);
      });
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const cid = el.dataset.openCanvas;
        if (!cid) return;
        const cdoc = findSpatialCanvasInSolution(this.state.solution, cid);
        if (!cdoc) return;
        this.showTreeContextMenu(e.clientX, e.clientY, [
          { label: `Open '${cdoc.name}.canvas'`, onClick: () => this.callbacks.openSpatialCanvasTab?.(cid) },
          {
            label: 'Rename Canvas…',
            onClick: () => {
              const next = window.prompt('Rename Spatial Canvas:', cdoc.name);
              if (!next || !next.trim()) return;
              renameSpatialCanvasInSolution(this.state.solution, cid, next);
              saveSolutionToBrowser(this.state.solution);
              this.render();
              this.callbacks.renderDocumentTabs?.();
              showToast(`Renamed canvas to '${cdoc.name}'`);
            }
          },
          {
            label: 'Duplicate Canvas',
            onClick: () => {
              const dup = duplicateSpatialCanvasInSolution(this.state.solution, cid);
              if (dup) {
                saveSolutionToBrowser(this.state.solution);
                this.render();
                this.callbacks.openSpatialCanvasTab?.(dup.id);
                showToast(`Duplicated canvas '${dup.name}'`);
              }
            }
          },
          {
            label: 'Export Canvas (.leanui-canvas.json)',
            onClick: () => {
              downloadFile(`${sanitizeIdent(cdoc.name, 'Canvas')}.leanui-canvas.json`, JSON.stringify(cdoc, null, 2), 'application/json;charset=utf-8');
            }
          },
          { sep: true },
          {
            label: 'Delete Canvas',
            danger: true,
            onClick: () => {
              if (!window.confirm(`Delete Spatial Canvas '${cdoc.name}'?`)) return;
              deleteSpatialCanvasFromSolution(this.state.solution, cid);
              saveSolutionToBrowser(this.state.solution);
              this.render();
              showToast(`Deleted canvas '${cdoc.name}'`);
            }
          }
        ]);
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-ren-canvas]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cid = btn.dataset.renCanvas!;
        const cdoc = findSpatialCanvasInSolution(this.state.solution, cid);
        if (!cdoc) return;
        const next = window.prompt('Rename Spatial Canvas:', cdoc.name);
        if (!next || !next.trim()) return;
        renameSpatialCanvasInSolution(this.state.solution, cid, next);
        saveSolutionToBrowser(this.state.solution);
        this.render();
        this.callbacks.renderDocumentTabs?.();
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-del-canvas]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cid = btn.dataset.delCanvas!;
        const cdoc = findSpatialCanvasInSolution(this.state.solution, cid);
        if (!cdoc || !window.confirm(`Delete Spatial Canvas '${cdoc.name}'?`)) return;
        deleteSpatialCanvasFromSolution(this.state.solution, cid);
        saveSolutionToBrowser(this.state.solution);
        this.render();
        showToast(`Deleted canvas '${cdoc.name}'`);
      });
    });

    // Open module
    this.viewportEl.querySelectorAll<HTMLElement>('[data-open-mod]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.tree-row-actions')) return;
        const modId = el.dataset.openMod;
        if (modId) this.callbacks.openModuleTab(modId);
      });
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const modId = el.dataset.openMod;
        if (!modId) return;
        const found = findModuleInSolution(this.state.solution, modId);
        if (!found) return;
        this.showTreeContextMenu(e.clientX, e.clientY, [
          { label: `Open '${found.module.name}'`, onClick: () => this.callbacks.openModuleTab(modId) },
          { label: 'Pin to Multi-View Board', onClick: () => this.callbacks.pinModuleToMultiView(modId, true) },
          {
            label: `Ask Agent about '${found.module.name}'…`,
            shortcut: '⌘I',
            onClick: () => {
              this.callbacks.openModuleTab(modId);
              this.callbacks.openInlineAgent?.({ initialPrompt: '/explain', source: 'solution-explorer' });
            }
          },
          {
            label: 'Visual Diff vs HEAD',
            onClick: () => {
              this.callbacks.openModuleTab(modId);
              this.callbacks.openVisualDiff?.();
            }
          },
          { sep: true, label: '' },
          { label: 'Rename Module…', onClick: () => this.promptRenameModule(modId) },
          {
            label: 'Duplicate Module',
            onClick: () => {
              const dup = duplicateModuleInSolution(this.state.solution, modId);
              if (dup) {
                this.expandPath(dup.projectId, dup.folder);
                saveSolutionToBrowser(this.state.solution);
                this.callbacks.openModuleTab(dup.id);
                this.callbacks.verifyEntireSolution();
                showToast(`Duplicated '${dup.name}'`);
              }
            }
          },
          { label: 'Move to Project / Folder…', onClick: () => openMoveModuleDialog(this.state, this.callbacks, modId) },
          {
            label: 'Export Module (.leanui.json)',
            onClick: () => {
              const fn = `${sanitizeIdent(found.module.name, 'Module')}.leanui.json`;
              downloadFile(fn, JSON.stringify(found.module.graph, null, 2), 'application/json;charset=utf-8');
            }
          },
          { sep: true, label: '' },
          { label: 'Delete Module', danger: true, onClick: () => this.confirmDeleteModule(modId) }
        ]);
      });
    });

    // Project context menu
    this.viewportEl.querySelectorAll<HTMLElement>('[data-ctx-proj]').forEach((el) => {
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const projId = el.dataset.ctxProj!;
        const proj = this.state.solution.projects.find((p) => p.id === projId);
        if (!proj) return;
        this.showTreeContextMenu(e.clientX, e.clientY, [
          { label: '+ Add Item from Template…', onClick: () => openNewItemDialog(this.state, this.callbacks, { projectId: projId }) },
          { label: '✦ New Infinite Canvas for Project…', onClick: () => this.callbacks.openSpatialCanvasWizard?.({ defaultProjectId: projId }) },
          { label: '+ New Folder…', onClick: () => this.promptNewFolder(projId) },
          { sep: true, label: '' },
          {
            label: 'Rename Project…',
            onClick: () => {
              const next = window.prompt('Rename Project:', proj.name);
              if (!next || !next.trim()) return;
              renameProject(this.state.solution, projId, next);
              saveSolutionToBrowser(this.state.solution);
              this.callbacks.verifyEntireSolution();
              this.render();
              showToast(`Renamed project to '${proj.name}'`);
            }
          },
          { label: 'Delete Project', danger: true, onClick: () => this.confirmDeleteProject(projId) }
        ]);
      });
    });

    // Folder context menu
    this.viewportEl.querySelectorAll<HTMLElement>('[data-ctx-folder]').forEach((el) => {
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const raw = el.dataset.ctxFolder!;
        const sep = raw.indexOf('::');
        const projId = raw.slice(0, sep);
        const folderPath = raw.slice(sep + 2);
        this.showTreeContextMenu(e.clientX, e.clientY, [
          {
            label: `+ Add Item in '${folderPath}'…`,
            onClick: () => openNewItemDialog(this.state, this.callbacks, { projectId: projId, folder: folderPath })
          },
          { label: '+ New Subfolder…', onClick: () => this.promptNewFolder(projId, folderPath) },
          { sep: true, label: '' },
          {
            label: 'Rename Folder…',
            onClick: () => {
              const next = window.prompt('Rename Folder Path:', folderPath);
              if (!next || !next.trim() || next.trim() === folderPath) return;
              const renamed = renameFolderInProject(this.state.solution, projId, folderPath, next);
              if (renamed) {
                this.expandPath(projId, renamed);
                saveSolutionToBrowser(this.state.solution);
                this.render();
                showToast(`Renamed folder to '${renamed}'`);
              }
            }
          },
          {
            label: 'Delete Folder',
            danger: true,
            onClick: () => {
              const res = deleteFolderInProject(this.state.solution, projId, folderPath);
              if (res.deleted) {
                saveSolutionToBrowser(this.state.solution);
                this.render();
                showToast(
                  res.movedModules > 0
                    ? `Removed folder '${folderPath}' (moved ${res.movedModules} module(s) to parent)`
                    : `Deleted empty folder '${folderPath}'`
                );
              }
            }
          }
        ]);
      });
    });

    // Inline hover action buttons
    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-proj-add-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openNewItemDialog(this.state, this.callbacks, { projectId: btn.dataset.projAddMod! });
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-proj-add-dir]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.promptNewFolder(btn.dataset.projAddDir!);
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-del-proj]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.confirmDeleteProject(btn.dataset.delProj!);
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-folder-add-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const raw = btn.dataset.folderAddMod!;
        const sep = raw.indexOf('::');
        openNewItemDialog(this.state, this.callbacks, {
          projectId: raw.slice(0, sep),
          folder: raw.slice(sep + 2)
        });
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-folder-add-sub]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const raw = btn.dataset.folderAddSub!;
        const sep = raw.indexOf('::');
        this.promptNewFolder(raw.slice(0, sep), raw.slice(sep + 2));
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-ren-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modId = btn.dataset.renMod;
        if (modId) this.promptRenameModule(modId);
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-del-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modId = btn.dataset.delMod;
        if (modId) this.confirmDeleteModule(modId);
      });
    });

    // Keep OS file drag-and-drop; internal module/folder/project drags are handled by unified Studio DnD!
  }

  public moveModuleFromDrop(modId: string, projId: string, folder: string): boolean {
    if (moveModuleToFolder(this.state.solution, modId, projId, folder)) {
      this.expandPath(projId, folder);
      saveSolutionToBrowser(this.state.solution);
      this.callbacks.verifyEntireSolution();
      this.render();
      showToast(`Moved module to ${folder}`);
      return true;
    }
    return false;
  }

  private promptNewFolder(projectId: string, parentFolder?: string): void {
    const label = parentFolder ? `New subfolder inside '${parentFolder}':` : 'New folder path (use / for nested):';
    const raw = window.prompt(label, parentFolder ? `${parentFolder}/Sub` : 'Views/Feature');
    if (!raw || !raw.trim()) return;
    const created = createFolderInProject(this.state.solution, projectId, raw);
    if (created) {
      this.expandPath(projectId, created);
      saveSolutionToBrowser(this.state.solution);
      this.render();
      showToast(`Created folder '${created}'`);
    }
  }

  private promptRenameModule(modId: string): void {
    const found = findModuleInSolution(this.state.solution, modId);
    if (!found) return;
    const next = window.prompt('Rename Module:', found.module.name);
    if (!next || !next.trim()) return;
    const updated = renameModuleInSolution(this.state.solution, modId, next);
    if (updated) {
      const tab = this.state.openTabs.find((t) => t.moduleId === modId);
      if (tab) tab.title = updated.name;
      if (this.state.activeModuleId === modId) this.state.appTitle = updated.name;
      saveSolutionToBrowser(this.state.solution);
      this.callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
      this.callbacks.verifyEntireSolution();
      showToast(`Renamed module to '${updated.name}'`);
    }
  }

  private confirmDeleteModule(modId: string): void {
    if (getAllModules(this.state.solution).length <= 1) {
      showToast('Cannot delete the last module in the Solution');
      return;
    }
    deleteModuleFromSolution(this.state.solution, modId);
    this.callbacks.closeTab(`mod:${modId}`);
    saveSolutionToBrowser(this.state.solution);
    this.callbacks.verifyEntireSolution();
    this.render();
    showToast('Module deleted');
  }

  private confirmDeleteProject(projId: string): void {
    if (this.state.solution.projects.length <= 1) {
      showToast('Cannot delete the last project in the Solution');
      return;
    }
    const proj = this.state.solution.projects.find((p) => p.id === projId);
    if (!proj) return;
    if (!window.confirm(`Delete project '${proj.name}' and its ${proj.modules.length} module(s)?`)) return;
    const modIds = proj.modules.map((m) => m.id);
    deleteProjectFromSolution(this.state.solution, projId);
    modIds.forEach((id) => this.callbacks.closeTab(`mod:${id}`));
    saveSolutionToBrowser(this.state.solution);
    this.callbacks.verifyEntireSolution();
    this.render();
    showToast(`Deleted project '${proj.name}'`);
  }
}
