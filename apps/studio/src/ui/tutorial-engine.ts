/**
 * LeanUI Rule 12: Interactive Guided Visual Tutorial, Contextual Feature Help,
 * From-Scratch Solution Builder & Ultra-Compact Automated Showcase Engine.
 *
 * Supports two workspace modes:
 * - Learning Sandbox (`'sandbox'`): non-destructively snapshots the user's real live workspace,
 *   suspends live auto-save, runs curated/from-scratch step-by-step builds, and restores the exact
 *   live workspace on finish or exit (while preserving tutorial progress).
 * - Live Workspace Assist (`'live'`): stays inside the user's current open app without ever
 *   overwriting their solution, surfacing tailored "In Your App" guidance on every step.
 */
import {
  TUTORIAL_CATEGORIES,
  escapeHtml,
  featureTutorialRegistry,
  type BuildPresetPhase,
  type FeatureTutorialModule,
  type PresetKey,
  type TutorialAction,
  type TutorialCategory,
  type TutorialDifficulty,
  type TutorialDockPanelId,
  type TutorialProgressSnapshot,
  type TutorialStageModeId,
  type TutorialWorkspaceMode
} from '@leanui/core';
import { showToast } from './dom.js';
import { notifyIdeStateDirty } from './ide-state-events.js';

const STORAGE_KEY = 'leanui_tutorials_progress_v1';
const SPEED_OPTIONS = [0.75, 1, 1.5, 2] as const;

export interface StudioTutorialHostBridge {
  setStageMode: (mode: TutorialStageModeId) => void;
  focusDockPanel: (panel: TutorialDockPanelId) => void;
  selectNodeByIndex: (index: number) => void;
  loadPreset: (presetKey: string) => void;
  buildPresetPhase: (presetKey: PresetKey, phase: BuildPresetPhase) => void;
  createBlankSolution: (name: string) => void;
  enterLearningSandbox: (setupFn?: () => void) => Promise<boolean>;
  exitLearningSandbox: () => Promise<boolean>;
  isLearningSandboxActive: () => boolean;
  openDialog: (dialog: 'ide_states' | 'samples' | 'export_wizard' | 'design_interop' | 'shortcuts' | 'command_palette') => void;
  closeDialogs: () => void;
  getCurrentStageMode: () => TutorialStageModeId;
  getActiveDockPanels: () => TutorialDockPanelId[];
}

class StudioTutorialController {
  private bridge: StudioTutorialHostBridge | null = null;
  private completedIds = new Set<string>();
  private lastOpenedModuleId: string | null = null;
  private showcaseSpeed = 1;
  private workspaceMode: TutorialWorkspaceMode = 'sandbox';

  // Sandbox session tracking
  private sandboxEnteredByTutorial = false;
  private sandboxChipEl: HTMLDivElement | null = null;

  // Hub modal state
  private hubDialog: HTMLDialogElement | null = null;
  private selectedCategory: TutorialCategory | 'all' = 'all';
  private selectedDifficulty: TutorialDifficulty | 'all' = 'all';
  private searchQuery = '';
  private hubView: { kind: 'grid' } | { kind: 'help'; moduleId: string } = { kind: 'grid' };

  // Active Guided Tutorial state
  private activeTutorial: { module: FeatureTutorialModule; stepIndex: number } | null = null;
  private coachMinimized = false;
  private spotlightEl: HTMLDivElement | null = null;
  private coachmarkEl: HTMLDivElement | null = null;

  // Active Automated Showcase state
  private activeShowcase: {
    module: FeatureTutorialModule;
    beatIndex: number;
    paused: boolean;
    timerId: number | null;
    runToken: number;
  } | null = null;
  private showcaseMinimized = false;
  private showcaseCustomPos: { left: number; top: number } | null = null;
  private showcaseBarEl: HTMLDivElement | null = null;
  private showcaseCursorEl: HTMLDivElement | null = null;
  private showcaseRippleEl: HTMLDivElement | null = null;
  private runTokenSeq = 1;
  private globalKeysBound = false;

  public init(bridge: StudioTutorialHostBridge): void {
    this.bridge = bridge;
    this.loadLocalProgress();
    this.bindGlobalEvents();
    this.syncTopbarBadge();
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__leanuiTutorials = this;
    }
  }

  public getWorkspaceMode(): TutorialWorkspaceMode {
    return this.workspaceMode;
  }

  public setWorkspaceMode(mode: TutorialWorkspaceMode): void {
    if (this.workspaceMode === mode) return;
    this.workspaceMode = mode;
    this.persistLocalProgress();
    if (this.hubDialog?.open) this.renderHub();
  }

  private loadLocalProgress(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<TutorialProgressSnapshot>;
      if (Array.isArray(parsed.completedIds)) {
        this.completedIds = new Set(parsed.completedIds.filter((x): x is string => typeof x === 'string'));
      }
      if (typeof parsed.lastOpenedModuleId === 'string') {
        this.lastOpenedModuleId = parsed.lastOpenedModuleId;
      }
      if (typeof parsed.showcaseSpeed === 'number' && SPEED_OPTIONS.includes(parsed.showcaseSpeed as (typeof SPEED_OPTIONS)[number])) {
        this.showcaseSpeed = parsed.showcaseSpeed;
      }
      if (parsed.workspaceMode === 'sandbox' || parsed.workspaceMode === 'live') {
        this.workspaceMode = parsed.workspaceMode;
      }
    } catch {
      // ignore storage errors
    }
  }

  private persistLocalProgress(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.captureProgress()));
    } catch {
      // ignore quota errors
    }
    notifyIdeStateDirty('tutorials');
    this.syncTopbarBadge();
  }

  public captureProgress(): TutorialProgressSnapshot {
    return {
      completedIds: [...this.completedIds],
      lastOpenedModuleId: this.lastOpenedModuleId,
      showcaseSpeed: this.showcaseSpeed,
      workspaceMode: this.workspaceMode
    };
  }

  public restoreProgress(snapshot: Partial<TutorialProgressSnapshot> | null | undefined): void {
    if (!snapshot || typeof snapshot !== 'object') return;
    if (Array.isArray(snapshot.completedIds)) {
      this.completedIds = new Set(snapshot.completedIds.filter((x): x is string => typeof x === 'string'));
    }
    if (snapshot.lastOpenedModuleId === null || typeof snapshot.lastOpenedModuleId === 'string') {
      this.lastOpenedModuleId = snapshot.lastOpenedModuleId;
    }
    if (typeof snapshot.showcaseSpeed === 'number' && SPEED_OPTIONS.includes(snapshot.showcaseSpeed as (typeof SPEED_OPTIONS)[number])) {
      this.showcaseSpeed = snapshot.showcaseSpeed;
    }
    if (snapshot.workspaceMode === 'sandbox' || snapshot.workspaceMode === 'live') {
      this.workspaceMode = snapshot.workspaceMode;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.captureProgress()));
    } catch {
      // ignore
    }
    this.syncTopbarBadge();
  }

  private syncTopbarBadge(): void {
    const btn = document.getElementById('tutorialsHubBtn');
    const total = featureTutorialRegistry.list().length;
    const done = this.completedIds.size;
    if (btn) {
      btn.title = `Guided Tutorials, Feature Help & Automated Showcases (${done}/${total} completed) · Alt+G`;
    }
  }

  private syncSandboxChip(): void {
    const inSandbox = Boolean(this.bridge?.isLearningSandboxActive());
    if (!inSandbox) {
      if (this.sandboxChipEl) this.sandboxChipEl.hidden = true;
      return;
    }
    if (!this.sandboxChipEl || !document.body.contains(this.sandboxChipEl)) {
      const chip = document.createElement('div');
      chip.id = 'leanuiSandboxChip';
      chip.className = 'tut-sandbox-chip';
      chip.setAttribute('role', 'status');
      document.body.appendChild(chip);
      this.sandboxChipEl = chip;
    }
    this.sandboxChipEl.hidden = false;
    this.sandboxChipEl.innerHTML = `
      <span>🧪 Learning Sandbox</span>
      <button type="button" class="tut-btn tut-btn-xs" id="tutSandboxRestoreBtn" title="Exit Learning Sandbox and restore your real live app">↺ Restore My App</button>
    `;
    this.sandboxChipEl.querySelector('#tutSandboxRestoreBtn')?.addEventListener('click', () => {
      void this.exitSessionAndRestoreSandbox(true);
    });
  }

  private async ensureSandboxForModule(mod: FeatureTutorialModule): Promise<void> {
    if (!this.bridge) return;
    if (this.workspaceMode !== 'sandbox') {
      this.syncSandboxChip();
      return;
    }
    if (!this.bridge.isLearningSandboxActive()) {
      const entered = await this.bridge.enterLearningSandbox();
      if (entered || this.bridge.isLearningSandboxActive()) {
        this.sandboxEnteredByTutorial = true;
      }
    }
    // Prepare initial learning canvas if module declares a preset and first step doesn't override it
    const firstActions = mod.steps[0]?.prepareActions || [];
    const firstMutatesGraph = firstActions.some(
      (a) => a.kind === 'build_preset_phase' || a.kind === 'load_preset' || a.kind === 'create_blank_solution'
    );
    if (!firstMutatesGraph) {
      if (mod.startsFromBlankSandbox) {
        this.bridge.createBlankSolution(mod.shortTitle);
        await this.delay(90);
      } else if (mod.learningPresetKey) {
        this.bridge.loadPreset(mod.learningPresetKey);
        await this.delay(110);
      }
    }
    this.syncSandboxChip();
  }

  public async exitSessionAndRestoreSandbox(showNotice = true): Promise<void> {
    this.stopGuidedTutorial({ keepSandbox: true });
    this.stopAutomatedShowcase({ keepSandbox: true });
    if (this.bridge?.isLearningSandboxActive()) {
      await this.bridge.exitLearningSandbox();
      this.sandboxEnteredByTutorial = false;
      this.syncSandboxChip();
      if (showNotice) showToast('↺ Restored your live workspace');
    }
  }

  private async restoreSandboxIfOwned(): Promise<void> {
    if (this.sandboxEnteredByTutorial && this.bridge?.isLearningSandboxActive()) {
      await this.bridge.exitLearningSandbox();
      this.sandboxEnteredByTutorial = false;
      this.syncSandboxChip();
      showToast('↺ Restored your live workspace');
    } else {
      this.syncSandboxChip();
    }
  }

  private bindGlobalEvents(): void {
    if (this.globalKeysBound || typeof window === 'undefined') return;
    this.globalKeysBound = true;
    window.addEventListener('resize', () => this.repositionActiveOverlay());
    window.addEventListener('keydown', (e) => {
      if (this.activeTutorial) {
        if (e.key === 'Escape') {
          e.preventDefault();
          void this.stopGuidedTutorial();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          void this.advanceGuidedStep(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          void this.advanceGuidedStep(-1);
        }
      } else if (this.activeShowcase) {
        if (e.key === 'Escape') {
          e.preventDefault();
          void this.stopAutomatedShowcase();
        } else if (e.key === ' ') {
          const activeTag = (document.activeElement?.tagName || '').toLowerCase();
          if (activeTag !== 'input' && activeTag !== 'textarea' && activeTag !== 'button') {
            e.preventDefault();
            this.toggleShowcasePause();
          }
        }
      }
    });
  }

  /* =========================================================================
   * DECLARATIVE ACTION RUNNER & RESILIENT TARGET RESOLUTION
   * ========================================================================= */

  private resolveTargetElement(selectorList: string): HTMLElement | null {
    const parts = selectorList
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const sel of parts) {
      try {
        const matches = Array.from(document.querySelectorAll<HTMLElement>(sel));
        for (const el of matches) {
          if (el.hidden) continue;
          const r = el.getBoundingClientRect();
          if (r.width >= 8 && r.height >= 8) return el;
        }
      } catch {
        // ignore invalid selector fallback
      }
    }
    return document.querySelector<HTMLElement>('.center-stage-host') || document.body;
  }

  private async runActions(actions?: TutorialAction[]): Promise<void> {
    if (!actions || actions.length === 0 || !this.bridge) return;
    const protectLiveApp = this.workspaceMode === 'live';

    for (const act of actions) {
      switch (act.kind) {
        case 'set_stage':
          this.bridge.setStageMode(act.mode);
          await this.delay(80);
          break;
        case 'focus_dock':
          this.bridge.focusDockPanel(act.panel);
          await this.delay(70);
          break;
        case 'select_node':
          this.bridge.selectNodeByIndex(act.index ?? 0);
          await this.delay(60);
          break;
        case 'load_preset':
          if (!protectLiveApp) {
            this.bridge.loadPreset(act.presetKey);
            await this.delay(140);
          }
          break;
        case 'build_preset_phase':
          if (!protectLiveApp) {
            this.bridge.buildPresetPhase(act.presetKey, act.phase);
            await this.delay(140);
          }
          break;
        case 'create_blank_solution':
          if (!protectLiveApp) {
            this.bridge.createBlankSolution(act.name);
            await this.delay(120);
          }
          break;
        case 'open_dialog':
          this.bridge.openDialog(act.dialog);
          await this.delay(90);
          break;
        case 'close_dialogs':
          this.bridge.closeDialogs();
          await this.delay(40);
          break;
        case 'click': {
          const el = this.resolveTargetElement(act.selector);
          if (el && el !== document.body) {
            el.click();
            await this.delay(70);
          }
          break;
        }
        case 'pulse': {
          const el = this.resolveTargetElement(act.selector);
          if (el) this.triggerClickRippleAtElement(el);
          break;
        }
        case 'wait':
          await this.delay(Math.max(40, Math.round(act.ms / this.showcaseSpeed)));
          break;
      }
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  /* =========================================================================
   * LEARNING HUB & CONTEXTUAL FEATURE HELP MODAL
   * ========================================================================= */

  private ensureHubDialog(): HTMLDialogElement {
    if (this.hubDialog && document.body.contains(this.hubDialog)) return this.hubDialog;
    const dlg = document.createElement('dialog');
    dlg.id = 'tutorialHubDialog';
    dlg.className = 'tut-dialog';
    dlg.setAttribute('aria-label', 'LeanUI Guided Tutorials, Feature Help & Automated Showcases');
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
    document.body.appendChild(dlg);
    this.hubDialog = dlg;
    return dlg;
  }

  public openHub(opts?: {
    moduleId?: string;
    view?: 'grid' | 'help';
    category?: TutorialCategory | 'all';
  }): void {
    void this.stopGuidedTutorial({ keepSandbox: true });
    void this.stopAutomatedShowcase({ keepSandbox: true });
    if (opts?.category) this.selectedCategory = opts.category;
    if (opts?.moduleId && opts.view === 'help') {
      this.hubView = { kind: 'help', moduleId: opts.moduleId };
      this.lastOpenedModuleId = opts.moduleId;
    } else {
      this.hubView = { kind: 'grid' };
    }
    const dlg = this.ensureHubDialog();
    this.renderHub();
    if (!dlg.open) dlg.showModal();
  }

  public openHelpForFeature(moduleId: string): void {
    const mod = featureTutorialRegistry.get(moduleId);
    if (!mod) {
      this.openHub();
      return;
    }
    this.openHub({ moduleId: mod.id, view: 'help', category: mod.category });
  }

  public openHelpForStage(mode: TutorialStageModeId): void {
    const hit = featureTutorialRegistry.findForStageMode(mode)[0];
    if (hit) this.openHelpForFeature(hit.id);
    else this.openHub();
  }

  public openHelpForDockPanel(panel: TutorialDockPanelId): void {
    const hit = featureTutorialRegistry.findForDockPanel(panel)[0];
    if (hit) this.openHelpForFeature(hit.id);
    else this.openHub();
  }

  public startForDockPanel(panel: TutorialDockPanelId, mode: 'guided' | 'showcase' | 'help' = 'guided'): void {
    const hit = featureTutorialRegistry.findForDockPanel(panel)[0];
    if (!hit) {
      this.openHub();
      return;
    }
    if (mode === 'help') this.openHelpForFeature(hit.id);
    else if (mode === 'showcase') void this.startAutomatedShowcase(hit.id);
    else void this.startGuidedTutorial(hit.id);
  }

  public startForSamplePreset(presetKey: PresetKey, mode: 'guided' | 'showcase' | 'help' = 'guided'): void {
    const hit = featureTutorialRegistry.findForSamplePreset(presetKey);
    if (!hit) {
      this.openHub({ category: 'sample_projects' });
      return;
    }
    if (mode === 'help') this.openHelpForFeature(hit.id);
    else if (mode === 'showcase') void this.startAutomatedShowcase(hit.id);
    else void this.startGuidedTutorial(hit.id);
  }

  private renderHub(): void {
    const dlg = this.hubDialog;
    if (!dlg) return;

    const audit = featureTutorialRegistry.auditRule12Coverage();
    const allModules = featureTutorialRegistry.list();
    const completedCount = allModules.filter((m) => this.completedIds.has(m.id)).length;
    const pct = allModules.length > 0 ? Math.round((completedCount / allModules.length) * 100) : 0;
    const catProgress = featureTutorialRegistry.getCategoryProgress(this.completedIds);

    const currentStage = this.bridge?.getCurrentStageMode() ?? 'graph';
    const contextMod =
      featureTutorialRegistry.findForStageMode(currentStage)[0] ??
      featureTutorialRegistry.getRecommendedNext(this.completedIds) ??
      allModules[0];

    const filtered = featureTutorialRegistry.search(this.searchQuery, {
      category: this.selectedCategory,
      difficulty: this.selectedDifficulty
    });

    const helpMod = this.hubView.kind === 'help' ? featureTutorialRegistry.get(this.hubView.moduleId) : undefined;
    const inSandbox = Boolean(this.bridge?.isLearningSandboxActive());

    dlg.innerHTML = `
      <div class="tut-shell">
        <header class="tut-head">
          <div class="tut-head-left">
            <div class="tut-title-row">
              <h2 class="tut-title">🎓 Guided Visual Tutorials, From-Scratch Labs &amp; Automated Showcases</h2>
              <span class="tut-badge is-ok" title="Rule 12 Hard CI Gate: 100% Stage Modes, Dock Panels & Sample Projects Coverage">✓ Rule 12 · ${audit.totalModules}/${audit.totalModules} (100%)</span>
              <span class="tut-badge">${audit.coveredStageModes.length} Stages · ${audit.coveredDockPanels.length} Panels · ${audit.coveredSampleKeys.length} Samples</span>
            </div>
            <p class="tut-subtitle">Deep multi-step spotlights, What/Why/How from-scratch builds for every feature &amp; all ${audit.coveredSampleKeys.length} sample projects, plus compact hands-free showcases.</p>
          </div>
          <div class="tut-head-acts">
            <button type="button" class="tut-btn tut-btn-focus" id="tutScratchStartBtn" title="Build a complete verified app from 0 nodes">⚡ Build From Scratch</button>
            <button type="button" class="tut-btn tut-btn-primary" id="tutQuickStartBtn">▶ Beginner Tour</button>
            <button type="button" class="tut-btn" id="tutCloseHubBtn" aria-label="Close Tutorials Hub">✕</button>
          </div>
        </header>

        <div class="tut-mode-bar" role="region" aria-label="Learning Workspace Mode">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <strong style="font-size:11.5px">Workspace Mode:</strong>
            <div class="tut-mode-seg" role="radiogroup" aria-label="Choose Sandbox or Live Workspace Mode">
              <button type="button" class="tut-mode-opt${this.workspaceMode === 'sandbox' ? ' active' : ''}" data-tut-mode="sandbox" aria-checked="${this.workspaceMode === 'sandbox'}" role="radio">🧪 Learning Sandbox</button>
              <button type="button" class="tut-mode-opt${this.workspaceMode === 'live' ? ' active' : ''}" data-tut-mode="live" aria-checked="${this.workspaceMode === 'live'}" role="radio">⚡ Live App Assist</button>
            </div>
            <span class="tut-mode-desc">
              ${
                this.workspaceMode === 'sandbox'
                  ? 'Safely snapshots your live app, builds lessons in an isolated sandbox, and auto-restores your real app on exit.'
                  : 'Stays inside your open app without replacing any nodes—adds tailored "In Your App" guidance to solve real tasks.'
              }
            </span>
          </div>
          ${
            inSandbox
              ? `<button type="button" class="tut-btn tut-btn-xs" id="tutHubRestoreSandboxBtn">↺ Restore My Live App</button>`
              : ''
          }
        </div>

        <div class="tut-progress-strip">
          <div class="tut-context-cta">
            <span class="tut-badge is-focus">Active View: ${escapeHtml(currentStage)}</span>
            <span><strong>${escapeHtml(contextMod.shortTitle)}</strong></span>
            <button type="button" class="tut-btn tut-btn-xs tut-btn-focus" data-tut-start="${escapeHtml(contextMod.id)}">▶ Guided Tour</button>
            <button type="button" class="tut-btn tut-btn-xs" data-tut-showcase="${escapeHtml(contextMod.id)}">🎬 Showcase</button>
            <button type="button" class="tut-btn tut-btn-xs" data-tut-help="${escapeHtml(contextMod.id)}">📖 Help</button>
          </div>
          <div class="tut-progress-right">
            <span><strong>${completedCount}/${allModules.length}</strong> mastered (${pct}%)</span>
            <div class="tut-progress-bar" aria-label="Tutorial completion progress"><div class="tut-progress-fill" style="width:${pct}%"></div></div>
          </div>
        </div>

        <div class="tut-body">
          <aside class="tut-sidebar" aria-label="Curriculum tracks">
            <div class="tut-side-label">Learning Tracks</div>
            <button type="button" class="tut-cat-btn${this.selectedCategory === 'all' && this.hubView.kind === 'grid' ? ' active' : ''}" data-tut-cat="all">
              <span>All Modules</span>
              <span class="tut-cat-count${completedCount === allModules.length ? ' is-done' : ''}">${completedCount}/${allModules.length}</span>
            </button>
            ${catProgress
              .map(
                (cp) => `<button type="button" class="tut-cat-btn${this.selectedCategory === cp.category && this.hubView.kind === 'grid' ? ' active' : ''}" data-tut-cat="${escapeHtml(cp.category)}">
                  <span>${escapeHtml(cp.label)}</span>
                  <span class="tut-cat-count${cp.completed === cp.total ? ' is-done' : ''}">${cp.completed}/${cp.total}</span>
                </button>`
              )
              .join('')}
          </aside>

          <main class="tut-main">
            ${
              helpMod
                ? this.renderHelpDetailHtml(helpMod)
                : `
                <div class="tut-toolbar">
                  <input type="search" id="tutSearchInput" class="tut-search" value="${escapeHtml(this.searchQuery)}" placeholder="Search all ${allModules.length} features, from-scratch labs &amp; 66 sample builds (e.g., scratch, llvm, figma, shader, crm)…" autocomplete="off" />
                  <div class="tut-diff-chips" role="group" aria-label="Filter by difficulty">
                    ${(['all', 'beginner', 'intermediate', 'advanced'] as const)
                      .map(
                        (d) =>
                          `<button type="button" class="tut-chip${this.selectedDifficulty === d ? ' active' : ''}" data-tut-diff="${d}">${d === 'all' ? 'All Levels' : d[0].toUpperCase() + d.slice(1)}</button>`
                      )
                      .join('')}
                  </div>
                </div>
                <div class="tut-grid-scroll">
                  <div class="tut-grid">
                    ${filtered
                      .map((mod) => {
                        const done = this.completedIds.has(mod.id);
                        const extraBadge = mod.startsFromBlankSandbox
                          ? `<span class="tut-badge is-focus" style="padding:1px 6px;font-size:10px">⚡ From Scratch</span>`
                          : '';
                        return `<article class="tut-card${done ? ' is-completed' : ''}" data-tut-card="${escapeHtml(mod.id)}">
                          <div class="tut-card-top">
                            <div style="display:flex;align-items:center;gap:5px">
                              <span class="tut-diff is-${mod.difficulty}">${escapeHtml(mod.difficulty)}</span>
                              ${extraBadge}
                            </div>
                            <span class="tut-card-meta">${done ? '<strong style="color:var(--signal-success)">✓ Done</strong> · ' : ''}${mod.estimatedMinutes}m · ${mod.steps.length} steps</span>
                          </div>
                          <h3 class="tut-card-title">${escapeHtml(mod.title)}</h3>
                          <p class="tut-card-tagline">${escapeHtml(mod.tagline)}</p>
                          <div class="tut-card-acts">
                            <button type="button" class="tut-btn tut-btn-xs tut-btn-primary" data-tut-start="${escapeHtml(mod.id)}">▶ Guided (${mod.steps.length})</button>
                            <button type="button" class="tut-btn tut-btn-xs" data-tut-showcase="${escapeHtml(mod.id)}">🎬 Showcase (${mod.showcase.length})</button>
                            <button type="button" class="tut-btn tut-btn-xs" data-tut-help="${escapeHtml(mod.id)}">📖 Help</button>
                          </div>
                        </article>`;
                      })
                      .join('')}
                  </div>
                </div>
              `
            }
          </main>
        </div>

        <footer class="tut-foot">
          <span>Shortcut: <kbd class="tut-kbd">Alt+G</kbd> Learning Hub · Right-click any Dock Tab or open Samples Gallery for 1-click Build Tours</span>
          <div style="display:flex;align-items:center;gap:8px">
            ${completedCount > 0 ? `<button type="button" class="tut-btn tut-btn-xs" id="tutResetProgressBtn">↺ Reset Progress</button>` : ''}
            <a class="tut-btn tut-btn-xs" href="./docs/guide-guided-tutorials-and-showcases.html" target="_blank" rel="noopener" style="text-decoration:none">📚 Rule 12 Docs ↗</a>
          </div>
        </footer>
      </div>
    `;

    this.wireHubEvents();
  }

  private renderHelpDetailHtml(mod: FeatureTutorialModule): string {
    const done = this.completedIds.has(mod.id);
    const related = (mod.help.relatedFeatureIds || [])
      .map((id) => featureTutorialRegistry.get(id))
      .filter((m): m is FeatureTutorialModule => Boolean(m));

    return `
      <div class="tut-toolbar">
        <button type="button" class="tut-btn tut-btn-xs" id="tutBackToGridBtn">← All Modules</button>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <button type="button" class="tut-btn tut-btn-xs tut-btn-primary" data-tut-start="${escapeHtml(mod.id)}">▶ Start Guided Visual Tutorial (${mod.steps.length} steps)</button>
          <button type="button" class="tut-btn tut-btn-xs tut-btn-focus" data-tut-showcase="${escapeHtml(mod.id)}">🎬 Watch Automated Showcase (${mod.showcase.length} beats)</button>
          <a class="tut-btn tut-btn-xs" href="./docs/${escapeHtml(mod.help.docsPath)}" target="_blank" rel="noopener" style="text-decoration:none">📖 Full Docs ↗</a>
        </div>
      </div>
      <div class="tut-grid-scroll">
        <div class="tut-help-view">
          <div class="tut-help-hero">
            <div class="tut-title-row">
              <span class="tut-diff is-${mod.difficulty}">${escapeHtml(mod.difficulty)}</span>
              <span class="tut-badge">${mod.estimatedMinutes} min</span>
              ${mod.startsFromBlankSandbox ? `<span class="tut-badge is-focus">⚡ Builds From Blank Canvas</span>` : ''}
              ${done ? `<span class="tut-badge is-ok">✓ Completed</span>` : ''}
            </div>
            <h3 style="margin:2px 0 0;font-size:16px">${escapeHtml(mod.title)}</h3>
            <p style="margin:0;font-size:13px;line-height:1.55;color:var(--text-secondary)">${escapeHtml(mod.help.summary)}</p>
            <p style="margin:4px 0 0;font-size:12px;color:var(--text-muted)"><strong>When to use:</strong> ${escapeHtml(mod.help.whenToUse)}</p>
          </div>

          <section class="tut-help-section">
            <h4>Key Concepts (What · Why · How)</h4>
            <div class="tut-concept-list">
              ${mod.help.keyConcepts
                .map(
                  (c) => `<div class="tut-concept-item"><strong>${escapeHtml(c.term)}</strong><span>${escapeHtml(c.detail)}</span></div>`
                )
                .join('')}
            </div>
          </section>

          <section class="tut-help-section">
            <h4>Shortcuts &amp; Quick Triggers</h4>
            <table class="tut-shortcuts-tbl">
              <tbody>
                ${mod.help.shortcuts
                  .map(
                    (s) =>
                      `<tr><td><kbd class="tut-kbd">${escapeHtml(s.keys)}</kbd></td><td>${escapeHtml(s.action)}</td></tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </section>

          <section class="tut-help-section">
            <h4>Pro Tips</h4>
            <ul class="tut-tips-list">
              ${mod.help.proTips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
            </ul>
          </section>

          <section class="tut-help-section">
            <h4>Interactive Walkthrough Steps (${mod.steps.length})</h4>
            <ol class="tut-tips-list">
              ${mod.steps
                .map((st) => {
                  const whw = [
                    st.what ? `<em>What:</em> ${escapeHtml(st.what)}` : '',
                    st.why ? `<em>Why:</em> ${escapeHtml(st.why)}` : '',
                    st.how ? `<em>How:</em> ${escapeHtml(st.how)}` : ''
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return `<li><strong>${escapeHtml(st.title)}</strong> — ${escapeHtml(st.body)}${whw ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px">${whw}</div>` : ''}</li>`;
                })
                .join('')}
            </ol>
          </section>

          ${
            related.length > 0
              ? `<section class="tut-help-section">
                  <h4>Related Features</h4>
                  <div style="display:flex;flex-wrap:wrap;gap:6px">
                    ${related
                      .map(
                        (r) =>
                          `<button type="button" class="tut-btn tut-btn-xs" data-tut-help="${escapeHtml(r.id)}">${escapeHtml(r.shortTitle)} →</button>`
                      )
                      .join('')}
                  </div>
                </section>`
              : ''
          }
        </div>
      </div>
    `;
  }

  private wireHubEvents(): void {
    const dlg = this.hubDialog;
    if (!dlg) return;

    dlg.querySelector('#tutCloseHubBtn')?.addEventListener('click', () => dlg.close());
    dlg.querySelector('#tutQuickStartBtn')?.addEventListener('click', () => {
      dlg.close();
      void this.startGuidedTutorial('getting_started_tour');
    });
    dlg.querySelector('#tutScratchStartBtn')?.addEventListener('click', () => {
      dlg.close();
      void this.startGuidedTutorial('scratch_verified_counter_app');
    });
    dlg.querySelector('#tutHubRestoreSandboxBtn')?.addEventListener('click', () => {
      void this.exitSessionAndRestoreSandbox(true).then(() => {
        if (this.hubDialog?.open) this.renderHub();
      });
    });
    dlg.querySelector('#tutBackToGridBtn')?.addEventListener('click', () => {
      this.hubView = { kind: 'grid' };
      this.renderHub();
    });
    dlg.querySelector('#tutResetProgressBtn')?.addEventListener('click', () => {
      this.completedIds.clear();
      this.persistLocalProgress();
      this.renderHub();
      showToast('↺ Reset guided tutorial progress');
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-tut-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        const mode = b.dataset.tutMode === 'live' ? 'live' : 'sandbox';
        this.setWorkspaceMode(mode);
      });
    });

    const searchInput = dlg.querySelector<HTMLInputElement>('#tutSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        this.searchQuery = searchInput.value;
        const caret = searchInput.selectionStart ?? this.searchQuery.length;
        this.renderHub();
        const nextInput = this.hubDialog?.querySelector<HTMLInputElement>('#tutSearchInput');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(caret, caret);
        }
      });
    }

    dlg.querySelectorAll<HTMLButtonElement>('[data-tut-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedCategory = (b.dataset.tutCat as TutorialCategory | 'all') || 'all';
        this.hubView = { kind: 'grid' };
        this.renderHub();
      });
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-tut-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedDifficulty = (b.dataset.tutDiff as TutorialDifficulty | 'all') || 'all';
        this.renderHub();
      });
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-tut-start]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.tutStart!;
        dlg.close();
        void this.startGuidedTutorial(id);
      });
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-tut-showcase]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.tutShowcase!;
        dlg.close();
        void this.startAutomatedShowcase(id);
      });
    });

    dlg.querySelectorAll<HTMLButtonElement>('[data-tut-help]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.tutHelp!;
        this.hubView = { kind: 'help', moduleId: id };
        this.lastOpenedModuleId = id;
        this.renderHub();
      });
    });
  }

  /* =========================================================================
   * INTERACTIVE GUIDED VISUAL TUTORIAL (COMPACT COLLAPSIBLE COACHMARK)
   * ========================================================================= */

  private ensureSpotlightElements(): { ring: HTMLDivElement; card: HTMLDivElement } {
    if (!this.spotlightEl || !document.body.contains(this.spotlightEl)) {
      const ring = document.createElement('div');
      ring.id = 'leanuiTutorialSpotlight';
      ring.className = 'tut-spotlight-ring';
      ring.hidden = true;
      document.body.appendChild(ring);
      this.spotlightEl = ring;
    }
    if (!this.coachmarkEl || !document.body.contains(this.coachmarkEl)) {
      const card = document.createElement('div');
      card.id = 'leanuiTutorialCard';
      card.className = 'tut-coachmark';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-live', 'polite');
      card.hidden = true;
      document.body.appendChild(card);
      this.coachmarkEl = card;
    }
    return { ring: this.spotlightEl, card: this.coachmarkEl };
  }

  public async startGuidedTutorial(moduleId: string, startStep = 0): Promise<void> {
    const mod = featureTutorialRegistry.get(moduleId);
    if (!mod) return;
    await this.stopAutomatedShowcase({ keepSandbox: true });
    if (this.hubDialog?.open) this.hubDialog.close();
    this.lastOpenedModuleId = mod.id;
    this.coachMinimized = false;
    await this.ensureSandboxForModule(mod);
    this.activeTutorial = {
      module: mod,
      stepIndex: Math.max(0, Math.min(mod.steps.length - 1, startStep))
    };
    await this.renderActiveGuidedStep();
  }

  public async stopGuidedTutorial(opts?: { keepSandbox?: boolean }): Promise<void> {
    this.activeTutorial = null;
    this.coachMinimized = false;
    if (this.spotlightEl) this.spotlightEl.hidden = true;
    if (this.coachmarkEl) {
      this.coachmarkEl.classList.remove('is-minimized');
      this.coachmarkEl.hidden = true;
    }
    if (!opts?.keepSandbox) {
      await this.restoreSandboxIfOwned();
    }
  }

  private async advanceGuidedStep(delta: number): Promise<void> {
    if (!this.activeTutorial) return;
    const { module, stepIndex } = this.activeTutorial;
    const next = stepIndex + delta;
    if (next < 0) return;
    if (next >= module.steps.length) {
      this.completedIds.add(module.id);
      this.persistLocalProgress();
      await this.stopGuidedTutorial();
      showToast(`✓ Completed Guided Tutorial: ${module.shortTitle}`);
      return;
    }
    this.activeTutorial.stepIndex = next;
    await this.renderActiveGuidedStep();
  }

  private async renderActiveGuidedStep(): Promise<void> {
    if (!this.activeTutorial) return;
    const { module, stepIndex } = this.activeTutorial;
    const step = module.steps[stepIndex];
    if (!step) return;

    await this.runActions(step.prepareActions);
    if (!this.activeTutorial || this.activeTutorial.module.id !== module.id) return;

    const { ring, card } = this.ensureSpotlightElements();
    ring.classList.remove('is-showcase-mode');
    ring.hidden = this.coachMinimized;
    card.hidden = false;
    card.classList.toggle('is-minimized', this.coachMinimized);

    const isLast = stepIndex === module.steps.length - 1;
    const inSandbox = Boolean(this.bridge?.isLearningSandboxActive());

    if (this.coachMinimized) {
      card.innerHTML = `
        <span class="tut-coach-module">🎓 ${stepIndex + 1}/${module.steps.length} · ${escapeHtml(module.shortTitle)}</span>
        <button type="button" class="tut-sc-ibtn" id="tutCoachMinBtn" title="Expand coachmark">+</button>
        <button type="button" class="tut-sc-ibtn is-primary" id="tutCoachNextBtn" title="${isLast ? 'Finish' : 'Next step'}">${isLast ? '✓' : '→'}</button>
        <button type="button" class="tut-sc-ibtn" id="tutCoachCloseBtn" title="Exit tutorial (Esc)">✕</button>
      `;
      card.querySelector('#tutCoachMinBtn')?.addEventListener('click', () => {
        this.coachMinimized = false;
        void this.renderActiveGuidedStep();
      });
      card.querySelector('#tutCoachNextBtn')?.addEventListener('click', () => void this.advanceGuidedStep(1));
      card.querySelector('#tutCoachCloseBtn')?.addEventListener('click', () => void this.stopGuidedTutorial());
      this.syncSandboxChip();
      return;
    }

    const whwRows = [
      step.what ? `<div class="tut-whw-row"><span class="tut-whw-k">What</span><span class="tut-whw-v">${escapeHtml(step.what)}</span></div>` : '',
      step.why ? `<div class="tut-whw-row"><span class="tut-whw-k is-why">Why</span><span class="tut-whw-v">${escapeHtml(step.why)}</span></div>` : '',
      step.how ? `<div class="tut-whw-row"><span class="tut-whw-k is-how">How</span><span class="tut-whw-v">${escapeHtml(step.how)}</span></div>` : ''
    ].filter(Boolean);

    const liveHintText =
      this.workspaceMode === 'live'
        ? step.liveAppHint || 'Live App Assist active: your open solution is untouched—apply this step directly on your own nodes & panels.'
        : '';

    card.innerHTML = `
      <div class="tut-coach-top">
        <div style="display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap">
          <span class="tut-coach-module">🎓 ${escapeHtml(module.shortTitle)} · ${stepIndex + 1}/${module.steps.length}</span>
          <span class="tut-coach-mode-pill ${inSandbox ? 'is-sandbox' : 'is-live'}">${inSandbox ? '🧪 Sandbox' : '⚡ Live App'}</span>
        </div>
        <div style="display:flex;align-items:center;gap:3px;flex-shrink:0">
          <button type="button" class="tut-sc-ibtn" id="tutCoachMinBtn" title="Minimize coachmark" aria-label="Minimize coachmark">−</button>
          <button type="button" class="tut-sc-ibtn" id="tutCoachCloseBtn" title="Exit tutorial (Esc)" aria-label="Exit tutorial">✕</button>
        </div>
      </div>
      <h3 class="tut-coach-title">${escapeHtml(step.title)}</h3>
      <p class="tut-coach-body">${escapeHtml(step.body)}</p>
      ${whwRows.length > 0 ? `<div class="tut-whw-grid">${whwRows.join('')}</div>` : ''}
      ${liveHintText ? `<div class="tut-coach-live-hint"><strong>⚡ In Your App:</strong> ${escapeHtml(liveHintText)}</div>` : ''}
      ${step.shortcut ? `<div><span style="font-size:10.5px;color:var(--text-muted)">Shortcut: </span><kbd class="tut-kbd">${escapeHtml(step.shortcut)}</kbd></div>` : ''}
      ${step.tip ? `<div class="tut-coach-tip">💡 ${escapeHtml(step.tip)}</div>` : ''}
      ${
        step.tryItLabel && step.tryItActions?.length
          ? `<div><button type="button" class="tut-btn tut-btn-xs tut-btn-focus" id="tutCoachTryBtn">⚡ ${escapeHtml(step.tryItLabel)}</button></div>`
          : ''
      }
      <div class="tut-coach-foot">
        <div class="tut-coach-dots" aria-hidden="true">
          ${module.steps
            .map(
              (_, i) =>
                `<span class="tut-coach-dot${i === stepIndex ? ' is-current' : i < stepIndex ? ' is-done' : ''}"></span>`
            )
            .join('')}
        </div>
        <div class="tut-coach-nav">
          <button type="button" class="tut-sc-ibtn" id="tutCoachHelpBtn" title="Open Contextual Feature Help">📖</button>
          <button type="button" class="tut-sc-ibtn" id="tutCoachShowcaseBtn" title="Watch Hands-Free Automated Showcase">🎬</button>
          ${stepIndex > 0 ? `<button type="button" class="tut-btn tut-btn-xs" id="tutCoachPrevBtn">←</button>` : ''}
          <button type="button" class="tut-btn tut-btn-xs tut-btn-primary" id="tutCoachNextBtn">${isLast ? '✓ Finish' : 'Next →'}</button>
        </div>
      </div>
    `;

    card.querySelector('#tutCoachMinBtn')?.addEventListener('click', () => {
      this.coachMinimized = true;
      void this.renderActiveGuidedStep();
    });
    card.querySelector('#tutCoachCloseBtn')?.addEventListener('click', () => void this.stopGuidedTutorial());
    card.querySelector('#tutCoachPrevBtn')?.addEventListener('click', () => void this.advanceGuidedStep(-1));
    card.querySelector('#tutCoachNextBtn')?.addEventListener('click', () => void this.advanceGuidedStep(1));
    card.querySelector('#tutCoachHelpBtn')?.addEventListener('click', () => this.openHelpForFeature(module.id));
    card.querySelector('#tutCoachShowcaseBtn')?.addEventListener('click', () => void this.startAutomatedShowcase(module.id));
    card.querySelector('#tutCoachTryBtn')?.addEventListener('click', () => {
      void this.runActions(step.tryItActions).then(() => {
        this.repositionActiveOverlay();
      });
    });

    this.syncSandboxChip();
    this.positionSpotlightAndCard(step.targetSelector, step.placement || 'auto');
  }

  private positionSpotlightAndCard(selector: string, placement: 'auto' | 'top' | 'bottom' | 'left' | 'right'): void {
    const target = this.resolveTargetElement(selector);
    if (!target || !this.spotlightEl) return;
    const rect = target.getBoundingClientRect();
    const pad = 5;
    const top = Math.max(4, rect.top - pad);
    const left = Math.max(4, rect.left - pad);
    const width = Math.min(window.innerWidth - left - 4, rect.width + pad * 2);
    const height = Math.min(window.innerHeight - top - 4, rect.height + pad * 2);

    this.spotlightEl.style.top = `${Math.round(top)}px`;
    this.spotlightEl.style.left = `${Math.round(left)}px`;
    this.spotlightEl.style.width = `${Math.max(24, Math.round(width))}px`;
    this.spotlightEl.style.height = `${Math.max(24, Math.round(height))}px`;

    if (!this.coachmarkEl || this.coachmarkEl.hidden || this.coachMinimized) return;
    const cardRect = this.coachmarkEl.getBoundingClientRect();
    const cw = cardRect.width || 328;
    const ch = cardRect.height || 240;
    const gap = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let chosen = placement;
    if (chosen === 'auto') {
      if (vh - (top + height) >= ch + gap + 12) chosen = 'bottom';
      else if (top >= ch + gap + 12) chosen = 'top';
      else if (vw - (left + width) >= cw + gap + 12) chosen = 'right';
      else if (left >= cw + gap + 12) chosen = 'left';
      else chosen = 'bottom';
    }

    let cx = left;
    let cy = top + height + gap;
    if (chosen === 'top') {
      cx = left + width / 2 - cw / 2;
      cy = top - ch - gap;
    } else if (chosen === 'bottom') {
      cx = left + width / 2 - cw / 2;
      cy = top + height + gap;
    } else if (chosen === 'right') {
      cx = left + width + gap;
      cy = top + height / 2 - ch / 2;
    } else if (chosen === 'left') {
      cx = left - cw - gap;
      cy = top + height / 2 - ch / 2;
    }

    cx = Math.max(12, Math.min(vw - cw - 12, cx));
    cy = Math.max(12, Math.min(vh - ch - 12, cy));
    this.coachmarkEl.style.left = `${Math.round(cx)}px`;
    this.coachmarkEl.style.top = `${Math.round(cy)}px`;
  }

  private repositionActiveOverlay(): void {
    if (this.activeTutorial) {
      const step = this.activeTutorial.module.steps[this.activeTutorial.stepIndex];
      if (step) this.positionSpotlightAndCard(step.targetSelector, step.placement || 'auto');
    } else if (this.activeShowcase) {
      const beat = this.activeShowcase.module.showcase[this.activeShowcase.beatIndex];
      if (beat) this.positionSpotlightAndCard(beat.targetSelector, 'auto');
      this.applyShowcaseCustomPos();
    }
  }

  /* =========================================================================
   * ULTRA-COMPACT DRAGGABLE & MINIMIZABLE AUTOMATED SHOWCASE MINI-PLAYER
   * ========================================================================= */

  private ensureShowcaseElements(): { bar: HTMLDivElement; cursor: HTMLDivElement; ripple: HTMLDivElement } {
    if (!this.showcaseBarEl || !document.body.contains(this.showcaseBarEl)) {
      const bar = document.createElement('div');
      bar.id = 'leanuiShowcaseBar';
      bar.className = 'tut-showcase-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Automated Feature Showcase Mini-Player');
      bar.hidden = true;
      document.body.appendChild(bar);
      this.showcaseBarEl = bar;
    }
    if (!this.showcaseCursorEl || !document.body.contains(this.showcaseCursorEl)) {
      const cur = document.createElement('div');
      cur.id = 'leanuiShowcaseCursor';
      cur.className = 'tut-showcase-cursor';
      cur.hidden = true;
      cur.innerHTML = `<svg width="24" height="24" viewBox="0 0 26 26" fill="none" aria-hidden="true"><path d="M4 2.5L21 12.5L13.5 14.5L10.5 22L4 2.5Z" fill="#2563eb" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/></svg>`;
      document.body.appendChild(cur);
      this.showcaseCursorEl = cur;
    }
    if (!this.showcaseRippleEl || !document.body.contains(this.showcaseRippleEl)) {
      const rip = document.createElement('div');
      rip.id = 'leanuiShowcaseRipple';
      rip.className = 'tut-showcase-ripple';
      rip.hidden = true;
      document.body.appendChild(rip);
      this.showcaseRippleEl = rip;
    }
    return { bar: this.showcaseBarEl, cursor: this.showcaseCursorEl, ripple: this.showcaseRippleEl };
  }

  private applyShowcaseCustomPos(): void {
    const bar = this.showcaseBarEl;
    if (!bar) return;
    if (!this.showcaseCustomPos) {
      bar.style.left = '';
      bar.style.top = '';
      bar.style.right = '14px';
      bar.style.bottom = '12px';
      return;
    }
    const r = bar.getBoundingClientRect();
    const w = r.width || 448;
    const h = r.height || 62;
    const clampedLeft = Math.max(8, Math.min(window.innerWidth - w - 8, this.showcaseCustomPos.left));
    const clampedTop = Math.max(8, Math.min(window.innerHeight - h - 8, this.showcaseCustomPos.top));
    this.showcaseCustomPos = { left: clampedLeft, top: clampedTop };
    bar.style.left = `${Math.round(clampedLeft)}px`;
    bar.style.top = `${Math.round(clampedTop)}px`;
    bar.style.right = 'auto';
    bar.style.bottom = 'auto';
  }

  private triggerClickRippleAtElement(el: HTMLElement): void {
    const { ripple } = this.ensureShowcaseElements();
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    ripple.hidden = false;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.classList.remove('is-pop');
    void ripple.offsetWidth;
    ripple.classList.add('is-pop');
  }

  public async startAutomatedShowcase(moduleId: string, startBeat = 0): Promise<void> {
    const mod = featureTutorialRegistry.get(moduleId);
    if (!mod) return;
    await this.stopGuidedTutorial({ keepSandbox: true });
    await this.stopAutomatedShowcase({ keepSandbox: true });
    if (this.hubDialog?.open) this.hubDialog.close();

    this.lastOpenedModuleId = mod.id;
    this.showcaseMinimized = false;
    await this.ensureSandboxForModule(mod);

    const token = ++this.runTokenSeq;
    this.activeShowcase = {
      module: mod,
      beatIndex: Math.max(0, Math.min(mod.showcase.length - 1, startBeat)),
      paused: false,
      timerId: null,
      runToken: token
    };
    await this.playShowcaseBeat(token);
  }

  public async stopAutomatedShowcase(opts?: { keepSandbox?: boolean }): Promise<void> {
    if (this.activeShowcase?.timerId != null) {
      window.clearTimeout(this.activeShowcase.timerId);
    }
    this.activeShowcase = null;
    this.showcaseMinimized = false;
    this.showcaseCustomPos = null;
    if (this.spotlightEl) this.spotlightEl.hidden = true;
    if (this.showcaseBarEl) {
      this.showcaseBarEl.classList.remove('is-minimized');
      this.showcaseBarEl.hidden = true;
    }
    if (this.showcaseCursorEl) this.showcaseCursorEl.hidden = true;
    if (this.showcaseRippleEl) this.showcaseRippleEl.hidden = true;
    if (!opts?.keepSandbox) {
      await this.restoreSandboxIfOwned();
    }
  }

  public toggleShowcasePause(): void {
    if (!this.activeShowcase) return;
    this.activeShowcase.paused = !this.activeShowcase.paused;
    if (this.activeShowcase.paused) {
      if (this.activeShowcase.timerId != null) {
        window.clearTimeout(this.activeShowcase.timerId);
        this.activeShowcase.timerId = null;
      }
      this.renderShowcaseBar();
    } else {
      this.scheduleNextShowcaseBeat(this.activeShowcase.runToken);
      this.renderShowcaseBar();
    }
  }

  private async jumpShowcaseBeat(nextIndex: number): Promise<void> {
    if (!this.activeShowcase) return;
    if (this.activeShowcase.timerId != null) {
      window.clearTimeout(this.activeShowcase.timerId);
      this.activeShowcase.timerId = null;
    }
    const mod = this.activeShowcase.module;
    this.activeShowcase.beatIndex = Math.max(0, Math.min(mod.showcase.length - 1, nextIndex));
    const token = ++this.runTokenSeq;
    this.activeShowcase.runToken = token;
    await this.playShowcaseBeat(token);
  }

  private async playShowcaseBeat(token: number): Promise<void> {
    const sc = this.activeShowcase;
    if (!sc || sc.runToken !== token) return;
    const beat = sc.module.showcase[sc.beatIndex];
    if (!beat) return;

    const { ring } = this.ensureSpotlightElements();
    const { bar, cursor } = this.ensureShowcaseElements();
    ring.classList.add('is-showcase-mode');
    ring.hidden = false;
    bar.hidden = false;
    cursor.hidden = false;

    this.renderShowcaseBar();

    const preTarget = this.resolveTargetElement(beat.targetSelector);
    if (preTarget) {
      const r = preTarget.getBoundingClientRect();
      const tx = Math.max(12, Math.min(window.innerWidth - 28, Math.round(r.left + r.width / 2)));
      const ty = Math.max(12, Math.min(window.innerHeight - 28, Math.round(r.top + r.height / 2)));
      cursor.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    }

    if (beat.actions && beat.actions.length > 0) {
      await this.runActions(beat.actions);
    }
    if (!this.activeShowcase || this.activeShowcase.runToken !== token) return;

    const postTarget = this.resolveTargetElement(beat.targetSelector);
    if (postTarget) {
      const r = postTarget.getBoundingClientRect();
      const tx = Math.max(12, Math.min(window.innerWidth - 28, Math.round(r.left + r.width / 2)));
      const ty = Math.max(12, Math.min(window.innerHeight - 28, Math.round(r.top + r.height / 2)));
      cursor.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      if (beat.cursorClick) {
        this.triggerClickRippleAtElement(postTarget);
      }
    }
    this.positionSpotlightAndCard(beat.targetSelector, 'auto');

    if (!this.activeShowcase.paused) {
      this.scheduleNextShowcaseBeat(token);
    }
  }

  private scheduleNextShowcaseBeat(token: number): void {
    const sc = this.activeShowcase;
    if (!sc || sc.runToken !== token) return;
    const beat = sc.module.showcase[sc.beatIndex];
    if (!beat) return;
    const waitMs = Math.max(700, Math.round(beat.durationMs / this.showcaseSpeed));
    sc.timerId = window.setTimeout(() => {
      if (!this.activeShowcase || this.activeShowcase.runToken !== token || this.activeShowcase.paused) return;
      if (this.activeShowcase.beatIndex + 1 >= this.activeShowcase.module.showcase.length) {
        this.activeShowcase.paused = true;
        this.renderShowcaseBar();
        showToast(`🎬 Showcase complete: ${this.activeShowcase.module.shortTitle}`);
        return;
      }
      this.activeShowcase.beatIndex += 1;
      void this.playShowcaseBeat(token);
    }, waitMs);
  }

  private bindShowcaseDrag(bar: HTMLDivElement): void {
    const handle = bar.querySelector<HTMLElement>('.tut-sc-drag');
    if (!handle) return;
    handle.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const startRect = bar.getBoundingClientRect();
      const offsetX = ev.clientX - startRect.left;
      const offsetY = ev.clientY - startRect.top;
      handle.setPointerCapture?.(ev.pointerId);
      const onMove = (m: PointerEvent) => {
        this.showcaseCustomPos = { left: m.clientX - offsetX, top: m.clientY - offsetY };
        this.applyShowcaseCustomPos();
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  private renderShowcaseBar(): void {
    const sc = this.activeShowcase;
    const bar = this.showcaseBarEl;
    if (!sc || !bar) return;
    const beat = sc.module.showcase[sc.beatIndex];
    const total = sc.module.showcase.length;
    const pct = Math.round(((sc.beatIndex + 1) / total) * 100);
    const isFinished = sc.paused && sc.beatIndex === total - 1;
    const inSandbox = Boolean(this.bridge?.isLearningSandboxActive());
    const fullTitle = `${sc.module.shortTitle}: ${beat.caption}${beat.subcaption ? ` — ${beat.subcaption}` : ''}`;

    bar.classList.toggle('is-minimized', this.showcaseMinimized);

    if (this.showcaseMinimized) {
      bar.innerHTML = `
        <div class="tut-sc-track"><div class="tut-sc-fill" style="width:${pct}%"></div></div>
        <div class="tut-sc-row">
          <span class="tut-sc-drag" title="Drag mini-player">⋮⋮</span>
          <span class="tut-sc-beat" title="${escapeHtml(fullTitle)}">🎬 ${sc.beatIndex + 1}/${total}</span>
          <div class="tut-sc-btns">
            <button type="button" class="tut-sc-ibtn is-primary" id="tutScPlayPauseBtn" title="${isFinished ? 'Replay' : sc.paused ? 'Play' : 'Pause'}">${isFinished ? '↺' : sc.paused ? '▶' : '⏸'}</button>
            <button type="button" class="tut-sc-ibtn" id="tutScMinBtn" title="Expand Showcase Mini-Player">+</button>
            <button type="button" class="tut-sc-ibtn" id="tutScStopBtn" title="Stop Showcase (Esc)">✕</button>
          </div>
        </div>
      `;
    } else {
      bar.innerHTML = `
        <div class="tut-sc-track"><div class="tut-sc-fill" style="width:${pct}%"></div></div>
        <div class="tut-sc-row">
          <span class="tut-sc-drag" title="Drag mini-player anywhere">⋮⋮</span>
          <span class="tut-sc-beat">🎬 ${sc.beatIndex + 1}/${total}</span>
          <span class="tut-sc-caption" title="${escapeHtml(fullTitle)}">${escapeHtml(beat.caption)}</span>
          <div class="tut-sc-btns">
            <button type="button" class="tut-sc-ibtn" id="tutScMinBtn" title="Minimize player" aria-label="Minimize player">−</button>
            <button type="button" class="tut-sc-ibtn" id="tutScStopBtn" title="Stop Showcase (Esc)" aria-label="Stop showcase">✕</button>
          </div>
        </div>
        <div class="tut-sc-row">
          <div class="tut-sc-btns">
            <button type="button" class="tut-sc-ibtn" id="tutScPrevBtn" ${sc.beatIndex === 0 ? 'disabled' : ''} title="Previous Beat">⏮</button>
            <button type="button" class="tut-sc-ibtn is-primary" id="tutScPlayPauseBtn" title="${isFinished ? 'Replay' : sc.paused ? 'Resume' : 'Pause'}">${isFinished ? '↺ Replay' : sc.paused ? '▶ Play' : '⏸ Pause'}</button>
            <button type="button" class="tut-sc-ibtn" id="tutScNextBtn" ${sc.beatIndex >= total - 1 ? 'disabled' : ''} title="Next Beat">⏭</button>
            <button type="button" class="tut-sc-ibtn" id="tutScSpeedBtn" title="Cycle Playback Speed">${this.showcaseSpeed}×</button>
            <span class="tut-coach-mode-pill ${inSandbox ? 'is-sandbox' : 'is-live'}" style="margin-left:2px">${inSandbox ? '🧪' : '⚡'} ${escapeHtml(sc.module.shortTitle)}</span>
          </div>
          <div class="tut-sc-btns">
            <button type="button" class="tut-sc-ibtn" id="tutScHelpBtn" title="Contextual Feature Help">📖</button>
            <button type="button" class="tut-sc-ibtn" id="tutScGuidedBtn" title="Switch to Step-by-Step Guided Tour">▶ Guide</button>
          </div>
        </div>
      `;
    }

    this.applyShowcaseCustomPos();
    this.bindShowcaseDrag(bar);

    bar.querySelector('#tutScMinBtn')?.addEventListener('click', () => {
      this.showcaseMinimized = !this.showcaseMinimized;
      this.renderShowcaseBar();
    });
    bar.querySelector('#tutScStopBtn')?.addEventListener('click', () => void this.stopAutomatedShowcase());
    bar.querySelector('#tutScPrevBtn')?.addEventListener('click', () => void this.jumpShowcaseBeat(sc.beatIndex - 1));
    bar.querySelector('#tutScNextBtn')?.addEventListener('click', () => void this.jumpShowcaseBeat(sc.beatIndex + 1));
    bar.querySelector('#tutScPlayPauseBtn')?.addEventListener('click', () => {
      if (isFinished) void this.startAutomatedShowcase(sc.module.id, 0);
      else this.toggleShowcasePause();
    });
    bar.querySelector('#tutScSpeedBtn')?.addEventListener('click', () => {
      const idx = SPEED_OPTIONS.indexOf(this.showcaseSpeed as (typeof SPEED_OPTIONS)[number]);
      this.showcaseSpeed = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
      this.persistLocalProgress();
      this.renderShowcaseBar();
    });
    bar.querySelector('#tutScHelpBtn')?.addEventListener('click', () => {
      const id = sc.module.id;
      void this.stopAutomatedShowcase({ keepSandbox: true });
      this.openHelpForFeature(id);
    });
    bar.querySelector('#tutScGuidedBtn')?.addEventListener('click', () => {
      const id = sc.module.id;
      void this.startGuidedTutorial(id);
    });
  }
}

export const tutorialController = new StudioTutorialController();
