import {
  createNewModule,
  createNewProject,
  deleteModuleFromSolution,
  escapeHtml,
  flattenSolutionTree,
  generateLargeScaleSolution,
  getAllModules,
  type ModuleKind,
  type SolutionTreeRow
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';

const ROW_HEIGHT = 28;
const OVERSCAN = 8;

const KIND_ICONS: Record<ModuleKind, { icon: string; color: string }> = {
  screen: { icon: '▣', color: '#06b6d4' },
  viewmodel: { icon: 'λ', color: '#8b5cf6' },
  component: { icon: '❖', color: '#3b82f6' },
  workflow: { icon: '⇄', color: '#f59e0b' }
};

export class SolutionExplorerController {
  private state: StudioState;
  private callbacks: StudioCallbacks;
  private rows: SolutionTreeRow[] = [];
  private scrollEl: HTMLElement;
  private spacerEl: HTMLElement;
  private viewportEl: HTMLElement;
  private initialized = false;

  constructor(state: StudioState, callbacks: StudioCallbacks) {
    this.state = state;
    this.callbacks = callbacks;
    this.scrollEl = getRequiredEl('explorerScroll');
    this.spacerEl = getRequiredEl('explorerSpacer');
    this.viewportEl = getRequiredEl('explorerRows');
    this.initEvents();
  }

  private initEvents(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.scrollEl.addEventListener('scroll', () => {
      this.renderVisibleSlice();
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

    getRequiredEl('explorerNewProjBtn').addEventListener('click', () => {
      const name = window.prompt('New Project Name:', `Domain${this.state.solution.projects.length + 1}`);
      if (!name) return;
      const proj = createNewProject(this.state.solution, name);
      const mod = createNewModule(this.state.solution, proj.id, `${proj.namespace}Home`, 'screen', 'Screens');
      this.state.explorerExpandedIds.add(proj.id);
      if (mod) {
        this.state.explorerExpandedIds.add(`${proj.id}::folder::${mod.folder}`);
        this.callbacks.openModuleTab(mod.id);
      }
      this.callbacks.verifyEntireSolution();
      this.render();
      showToast(`Created Project '${proj.name}'`);
    });

    getRequiredEl('explorerNewModBtn').addEventListener('click', () => {
      const activeProjId =
        this.state.solution.projects.find((p) => p.modules.some((m) => m.id === this.state.activeModuleId))?.id ||
        this.state.solution.projects[0]?.id;
      if (!activeProjId) return;
      const name = window.prompt('New Module Name:', `Screen${getAllModules(this.state.solution).length + 1}`);
      if (!name) return;
      const mod = createNewModule(this.state.solution, activeProjId, name, 'screen', 'Screens');
      if (mod) {
        this.state.explorerExpandedIds.add(activeProjId);
        this.state.explorerExpandedIds.add(`${activeProjId}::folder::${mod.folder}`);
        this.callbacks.openModuleTab(mod.id);
        this.callbacks.verifyEntireSolution();
        this.render();
        showToast(`Created Module '${mod.name}'`);
      }
    });

    getRequiredEl('explorerWorkflowBtn').addEventListener('click', () => {
      this.callbacks.openWorkflowTab();
    });

    getRequiredEl('explorerScaleBenchBtn').addEventListener('click', () => {
      const t0 = performance.now();
      const big = generateLargeScaleSolution(1200);
      const genMs = Math.round(performance.now() - t0);
      this.callbacks.loadSolution(big);
      showToast(`Generated 1,200-Module Enterprise Solution in ${genMs}ms`);
    });
  }

  public render(): void {
    const sln = this.state.solution;
    const totalMods = getAllModules(sln).length;
    const ver = this.state.solutionVerification;

    getRequiredEl('explorerSlnName').textContent = sln.name;
    getRequiredEl('explorerStatsBadge').textContent = `${sln.projects.length} proj • ${totalMods.toLocaleString()} mod${ver ? ` • ${ver.errorCount} err` : ''}`;

    this.rows = flattenSolutionTree(
      sln,
      this.state.explorerExpandedIds,
      this.state.explorerQuery,
      this.state.explorerKindFilter
    );
    this.spacerEl.style.height = `${this.rows.length * ROW_HEIGHT}px`;
    this.renderVisibleSlice();
  }

  private renderVisibleSlice(): void {
    const scrollTop = this.scrollEl.scrollTop;
    const viewH = this.scrollEl.clientHeight || 420;
    const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const endIdx = Math.min(this.rows.length, Math.ceil((scrollTop + viewH) / ROW_HEIGHT) + OVERSCAN);
    const slice = this.rows.slice(startIdx, endIdx);

    this.viewportEl.style.transform = `translateY(${startIdx * ROW_HEIGHT}px)`;

    if (this.rows.length === 0) {
      this.viewportEl.innerHTML = `<div class="tree-empty">No modules match filter.</div>`;
      return;
    }

    const modResults = this.state.solutionVerification?.moduleResults;

    this.viewportEl.innerHTML = slice
      .map((row) => {
        const pad = 8 + row.depth * 14;
        if (row.rowType === 'project') {
          return `<div class="tree-row tree-project" style="padding-left:${pad}px" data-tree-toggle="${escapeHtml(row.id)}">
            <span class="tree-chev">${row.expanded ? '▾' : '▸'}</span>
            <span class="tree-proj-dot" style="background:${escapeHtml(row.color || '#3b82f6')}"></span>
            <span class="tree-label">${escapeHtml(row.label)}</span>
            <span class="tree-count">${row.count}</span>
          </div>`;
        }
        if (row.rowType === 'folder') {
          return `<div class="tree-row tree-folder" style="padding-left:${pad}px" data-tree-toggle="${escapeHtml(row.id)}">
            <span class="tree-chev">${row.expanded ? '▾' : '▸'}</span>
            <span class="tree-folder-ico">▸</span>
            <span class="tree-label">${escapeHtml(row.label)}</span>
            <span class="tree-count">${row.count}</span>
          </div>`;
        }
        const meta = KIND_ICONS[row.kind || 'screen'];
        const isActive = row.moduleId === this.state.activeModuleId;
        const mRes = row.moduleId ? modResults?.get(row.moduleId) : null;
        const statusDot =
          mRes && mRes.errorCount > 0
            ? `<span class="tree-status err" title="${mRes.errorCount} errors">●</span>`
            : mRes && mRes.warningCount > 0
              ? `<span class="tree-status warn" title="${mRes.warningCount} warnings">●</span>`
              : `<span class="tree-status ok" title="Verified">●</span>`;
        return `<div class="tree-row tree-module${isActive ? ' active' : ''}" style="padding-left:${pad}px" data-open-mod="${escapeHtml(row.moduleId || '')}" title="${escapeHtml(row.label)} (${row.nodeCount ?? 0} nodes)">
          <span class="tree-mod-ico" style="color:${meta.color}">${meta.icon}</span>
          <span class="tree-label">${escapeHtml(row.label)}</span>
          ${statusDot}
          <span class="tree-node-cnt">${row.nodeCount ?? 0}</span>
          <button type="button" class="tree-del-btn" data-del-mod="${escapeHtml(row.moduleId || '')}" title="Delete module">×</button>
        </div>`;
      })
      .join('');

    this.viewportEl.querySelectorAll<HTMLElement>('[data-tree-toggle]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.treeToggle!;
        if (this.state.explorerExpandedIds.has(id)) this.state.explorerExpandedIds.delete(id);
        else this.state.explorerExpandedIds.add(id);
        this.render();
      });
    });

    this.viewportEl.querySelectorAll<HTMLElement>('[data-open-mod]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-del-mod]')) return;
        const modId = el.dataset.openMod;
        if (modId) this.callbacks.openModuleTab(modId);
      });
    });

    this.viewportEl.querySelectorAll<HTMLButtonElement>('[data-del-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const modId = btn.dataset.delMod;
        if (!modId) return;
        if (getAllModules(this.state.solution).length <= 1) {
          showToast('Cannot delete the last module in the Solution');
          return;
        }
        deleteModuleFromSolution(this.state.solution, modId);
        this.callbacks.closeTab(`mod:${modId}`);
        this.callbacks.verifyEntireSolution();
        this.render();
        showToast('Module deleted');
      });
    });
  }
}
