/**
 * LeanUI Pro IDE Workbench Panels (Xcode & Visual Studio Capabilities — The LeanUI Way):
 * - `#panel-navigate`: Solution-Wide Find & Replace, Symbol Navigator, Call Hierarchy,
 *   Find All References (Shift+F12), Safe Rename (F2), Quick Refactorings (Ctrl+.), Bookmarks & Tasks.
 * - `#panel-profiler`: Xcode Instruments / VS Diagnostic Tools Profiler + Heap Snapshot Diff,
 *   Build Schemes & Run Destinations + Gantt Build Timeline (⌘B), Package Manager + Asset & String
 *   Catalogs (.xcassets/.xcstrings), and Visual Studio Code Metrics + Xcode DocC Generator.
 * - `#ideSchemeBtn`: Compact topbar Build Scheme & Run Destination selector.
 * - `#previewEnvBtn`: Xcode Canvas Preview Environment Overrides (Light/Dark, Dynamic Type, RTL, Variant Matrix).
 */
import {
  BUILTIN_PACKAGE_CATALOG,
  DEFAULT_BUILD_SCHEMES,
  DEFAULT_INSTALLED_PACKAGES,
  DEFAULT_PREVIEW_ENV_OVERRIDES,
  DEFAULT_RUN_DESTINATIONS,
  applyQuickRefactorToGraph,
  applySafeRenameSymbol,
  buildCallHierarchy,
  collectSolutionTasks,
  computeQuickRefactorActions,
  computeSolutionCodeMetrics,
  diffProfilerHeapSnapshots,
  escapeHtml,
  extractAssetAndStringCatalogs,
  findAllSymbolReferences,
  generatePackageManifestSnippet,
  generateProjectDocC,
  getRunDestination,
  indexSolutionSymbols,
  previewSafeRenameSymbol,
  profileSolutionGraph,
  replaceInWorkspace,
  runSolutionBuildPipeline,
  searchWorkspace,
  syncStringCatalogToGraph,
  uid,
  type BuildPipelineReport,
  type BuildScheme,
  type IdeBookmark,
  type IdeWorkbenchSnapshot,
  type InstalledSolutionPackage,
  type PackageEcosystem,
  type PreviewEnvironmentOverrides,
  type ProfilerSnapshot,
  type RunDestinationId
} from '@leanui/core';
import {
  getPrimarySelectedNodeId,
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  toRuntimeGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { notifyIdeStateDirty } from './ide-state-events.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

const STORAGE_KEY = 'leanui_ide_workbench_v1';

export type NavigateSubTab = 'search' | 'symbols' | 'bookmarks';
export type ProfilerSubTab = 'instruments' | 'schemes' | 'packages' | 'metrics';

class IdeWorkbenchController {
  private state: StudioState | null = null;
  private callbacks: StudioCallbacks | null = null;
  private focusPanelFn: ((panel: 'navigate' | 'profiler' | 'debug' | 'preview' | 'mcp') => void) | null = null;
  private applyGraphFn: ((graph: ReturnType<typeof toRuntimeGraph>, pushHistory?: boolean) => void) | null = null;
  private openAgentWithPromptFn: ((prompt: string) => void) | null = null;

  // Persisted workbench state
  private activeSchemeId = DEFAULT_BUILD_SCHEMES[0].id;
  private activeDestinationId: RunDestinationId = 'web_desktop';
  private customSchemes: BuildScheme[] = [];
  private bookmarks: IdeBookmark[] = [];
  private installedPackages: InstalledSolutionPackage[] = [...DEFAULT_INSTALLED_PACKAGES];
  private previewEnv: PreviewEnvironmentOverrides = { ...DEFAULT_PREVIEW_ENV_OVERRIDES };

  // Ephemeral UI state
  private navTab: NavigateSubTab = 'search';
  private profTab: ProfilerSubTab = 'instruments';
  private searchQuery = '';
  private replaceQuery = '';
  private searchCaseSensitive = false;
  private searchRegex = false;
  private symbolFilter = '';
  private focusedSymbolName = '';
  private focusedSymbolNodeId = '';
  private renameDraft = '';
  private lastBuildReport: BuildPipelineReport | null = null;
  private heapSnapshots: ProfilerSnapshot[] = [];
  private pkgEcosystemFilter: PackageEcosystem | 'all' = 'all';
  private pkgManifestEco: PackageEcosystem = 'lean-lake';
  private envBarOpen = false;
  private docCPreviewText = '';

  public init(opts: {
    state: StudioState;
    callbacks: StudioCallbacks;
    focusPanel: (panel: 'navigate' | 'profiler' | 'debug' | 'preview' | 'mcp') => void;
    applyGraph: (graph: ReturnType<typeof toRuntimeGraph>, pushHistory?: boolean) => void;
    openAgentWithPrompt?: (prompt: string) => void;
  }): void {
    this.state = opts.state;
    this.callbacks = opts.callbacks;
    this.focusPanelFn = opts.focusPanel;
    this.applyGraphFn = opts.applyGraph;
    this.openAgentWithPromptFn = opts.openAgentWithPrompt ?? null;

    this.loadLocalState();
    this.wireTopbarSchemePill();
    this.wirePreviewEnvButton();
    this.renderAll();

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__leanuiWorkbench = this;
    }
  }

  private loadLocalState(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<IdeWorkbenchSnapshot>;
      this.restoreSnapshot(parsed);
    } catch {
      // ignore storage errors
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.captureSnapshot()));
    } catch {
      // ignore quota errors
    }
    notifyIdeStateDirty('ideWorkbench');
  }

  public captureSnapshot(): IdeWorkbenchSnapshot {
    return {
      activeSchemeId: this.activeSchemeId,
      activeDestinationId: this.activeDestinationId,
      customSchemes: [...this.customSchemes],
      bookmarks: [...this.bookmarks],
      installedPackages: [...this.installedPackages],
      previewEnv: { ...this.previewEnv }
    };
  }

  public restoreSnapshot(snap: Partial<IdeWorkbenchSnapshot> | null | undefined): void {
    if (!snap || typeof snap !== 'object') return;
    if (typeof snap.activeSchemeId === 'string') this.activeSchemeId = snap.activeSchemeId;
    if (typeof snap.activeDestinationId === 'string') this.activeDestinationId = snap.activeDestinationId as RunDestinationId;
    if (Array.isArray(snap.customSchemes)) this.customSchemes = snap.customSchemes;
    if (Array.isArray(snap.bookmarks)) this.bookmarks = snap.bookmarks;
    if (Array.isArray(snap.installedPackages)) this.installedPackages = snap.installedPackages;
    if (snap.previewEnv && typeof snap.previewEnv === 'object') {
      this.previewEnv = { ...DEFAULT_PREVIEW_ENV_OVERRIDES, ...snap.previewEnv };
    }
    this.syncTopbarSchemePill();
    this.applyPreviewEnvironmentOverrides();
    this.renderAll();
  }

  public getContextSummary(): {
    activeSchemeId: string;
    activeDestinationId: string;
    bookmarkCount: number;
    openTaskCount: number;
    installedPackageCount: number;
  } {
    const tasks = this.state ? collectSolutionTasks(this.state.solution).length : 0;
    return {
      activeSchemeId: this.activeSchemeId,
      activeDestinationId: this.activeDestinationId,
      bookmarkCount: this.bookmarks.length,
      openTaskCount: tasks,
      installedPackageCount: this.installedPackages.length
    };
  }

  public getAllSchemes(): BuildScheme[] {
    return [...DEFAULT_BUILD_SCHEMES, ...this.customSchemes];
  }

  public getActiveScheme(): BuildScheme {
    return this.getAllSchemes().find((s) => s.id === this.activeSchemeId) ?? DEFAULT_BUILD_SCHEMES[0];
  }

  public getPreviewEnv(): PreviewEnvironmentOverrides {
    return { ...this.previewEnv };
  }

  /* =========================================================================
   * PUBLIC COMMANDS (Shortcuts, Command Palette, Context Menus, Tutorials)
   * ========================================================================= */

  public openWorkspaceSearch(initialQuery?: string): void {
    this.navTab = 'search';
    if (typeof initialQuery === 'string') this.searchQuery = initialQuery;
    this.focusPanelFn?.('navigate');
    this.renderNavigatePanel();
    requestAnimationFrame(() => {
      const inp = document.getElementById('idewSearchInput') as HTMLInputElement | null;
      inp?.focus();
      inp?.select();
    });
  }

  public openSymbolNavigator(tab: NavigateSubTab = 'symbols'): void {
    this.navTab = tab;
    this.focusPanelFn?.('navigate');
    this.renderNavigatePanel();
  }

  public findReferencesForSelection(): void {
    if (!this.state) return;
    const selId = getPrimarySelectedNodeId(this.state);
    const node = selId ? this.state.nodes.find((n) => n.id === selId) : this.state.nodes[0];
    if (!node) {
      showToast('Select a node first to Find All References (Shift+F12)');
      return;
    }
    this.focusedSymbolName = node.name;
    this.focusedSymbolNodeId = node.id;
    this.renameDraft = node.name;
    this.navTab = 'symbols';
    this.focusPanelFn?.('navigate');
    this.renderNavigatePanel();
  }

  public toggleBookmarkForSelection(): void {
    if (!this.state) return;
    const selId = getPrimarySelectedNodeId(this.state);
    const node = selId ? this.state.nodes.find((n) => n.id === selId) : null;
    if (!node) {
      showToast('Select a node to toggle a Bookmark');
      return;
    }
    const modId = this.state.solution.activeModuleId || 'active';
    const existingIdx = this.bookmarks.findIndex((b) => b.moduleId === modId && b.nodeId === node.id);
    if (existingIdx >= 0) {
      this.bookmarks.splice(existingIdx, 1);
      showToast(`Removed bookmark on '${node.name}'`);
    } else {
      this.bookmarks.unshift({
        id: uid('bm'),
        label: node.name,
        moduleId: modId,
        moduleName: this.state.appTitle || 'ActiveModule',
        nodeId: node.id,
        nodeName: node.name,
        nodeKind: node.kind,
        createdAt: Date.now()
      });
      showToast(`⚑ Bookmarked '${node.name}'`);
    }
    this.persist();
    this.renderNavigatePanel();
  }

  public openProfilerTab(tab: ProfilerSubTab = 'instruments'): void {
    this.profTab = tab;
    this.focusPanelFn?.('profiler');
    this.renderProfilerPanel();
  }

  public runActiveBuild(openTimeline = true): BuildPipelineReport | null {
    if (!this.state) return null;
    syncActiveSubProgramBack(this.state);
    syncActiveModuleToSolution(this.state);
    const scheme = this.getActiveScheme();
    const report = runSolutionBuildPipeline(
      this.state.solution,
      toRuntimeGraph(this.state),
      scheme,
      this.activeDestinationId
    );
    this.lastBuildReport = report;
    this.syncTopbarSchemePill();
    if (openTimeline) {
      this.profTab = 'schemes';
      this.focusPanelFn?.('profiler');
    }
    this.renderProfilerPanel();
    showToast(
      report.ok
        ? `✓ Build Succeeded (${scheme.name} → ${getRunDestination(this.activeDestinationId).platform}) in ${report.totalDurationMs}ms`
        : `✗ Build Failed: ${report.errorCount} err, ${report.warningCount} warn`
    );
    return report;
  }

  public openQuickRefactorMenu(anchorEl?: HTMLElement | null): void {
    if (!this.state) return;
    const graph = toRuntimeGraph(this.state);
    const actions = computeQuickRefactorActions(graph, [...this.state.selectedNodeIds]);
    if (actions.length === 0) {
      showToast('Select a node on the canvas for Quick Actions & Refactorings (Ctrl+.)');
      return;
    }
    const anchor = anchorEl || document.getElementById('ideSchemeBtn') || document.body;
    openAnchoredToolbarMenu(
      anchor,
      actions.map((act) => ({
        id: act.id,
        label: act.title,
        shortcut: act.shortcut,
        onSelect: () => {
          if (act.kind === 'safe_rename') {
            this.findReferencesForSelection();
            requestAnimationFrame(() => document.getElementById('idewRenameInput')?.focus());
          } else if (act.kind === 'add_breakpoint' && act.nodeId && this.state && this.callbacks) {
            if (this.state.debug.breakpoints.has(act.nodeId)) this.state.debug.breakpoints.delete(act.nodeId);
            else this.state.debug.breakpoints.add(act.nodeId);
            this.callbacks.renderNodes();
            this.callbacks.renderDebugger();
            showToast('Toggled breakpoint on selected node');
          } else if (act.kind === 'extract_subprogram') {
            document.getElementById('extractSubProgramBtn')?.click();
          } else {
            const res = applyQuickRefactorToGraph(graph, act);
            this.applyGraphFn?.(res.graph, true);
            showToast(`✓ ${res.summary}`);
            this.renderAll();
          }
        }
      })),
      'ide-quick-refactor'
    );
  }

  public renderAll(): void {
    this.syncTopbarSchemePill();
    this.renderNavigatePanel();
    this.renderProfilerPanel();
    this.applyPreviewEnvironmentOverrides();
  }

  /* =========================================================================
   * TOPBAR COMPACT SCHEME & RUN DESTINATION PILL (Xcode-Style)
   * ========================================================================= */

  private wireTopbarSchemePill(): void {
    const btn = document.getElementById('ideSchemeBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const scheme = this.getActiveScheme();
      const entries = [
        {
          id: 'run_build_now',
          label: `▶ Build Solution (${scheme.name})`,
          shortcut: '⌘B',
          onSelect: () => {
            this.runActiveBuild(true);
          }
        },
        {
          id: 'open_instruments',
          label: '📊 Open Instruments Profiler',
          shortcut: '⌘⇧I',
          onSelect: () => this.openProfilerTab('instruments')
        },
        { kind: 'separator' as const },
        ...this.getAllSchemes().map((s) => ({
          id: `sch_${s.id}`,
          label: `${s.id === this.activeSchemeId ? '✓ ' : ''}Scheme: ${s.name}`,
          onSelect: () => {
            this.activeSchemeId = s.id;
            this.persist();
            this.syncTopbarSchemePill();
            this.renderProfilerPanel();
            showToast(`Active Build Scheme: ${s.name}`);
          }
        })),
        { kind: 'separator' as const },
        ...DEFAULT_RUN_DESTINATIONS.map((d) => ({
          id: `dst_${d.id}`,
          label: `${d.id === this.activeDestinationId ? '✓ ' : ''}${d.label}`,
          onSelect: () => {
            this.activeDestinationId = d.id;
            this.persist();
            this.syncTopbarSchemePill();
            this.renderProfilerPanel();
            // Sync Preview viewport cleanly to chosen Run Destination
            const vpTarget = d.viewport.width <= 450 ? 'mobile' : d.viewport.width <= 1050 ? 'tablet' : 'desktop';
            document.querySelector<HTMLButtonElement>(`[data-preview-vp="${vpTarget}"]`)?.click();
            showToast(`Run Destination: ${d.label}`);
          }
        }))
      ];
      openAnchoredToolbarMenu(btn, entries, 'ide-scheme-picker');
    });
    this.syncTopbarSchemePill();
  }

  private syncTopbarSchemePill(): void {
    const lbl = document.getElementById('ideSchemePillLabel');
    if (!lbl) return;
    const scheme = this.getActiveScheme();
    const dest = getRunDestination(this.activeDestinationId);
    lbl.textContent = `${scheme.name.split(' ')[0]} · ${dest.platform}`;
  }

  /* =========================================================================
   * XCODE CANVAS PREVIEW ENVIRONMENT OVERRIDES & VARIANT MATRIX
   * ========================================================================= */

  private wirePreviewEnvButton(): void {
    const btn = document.getElementById('previewEnvBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      this.envBarOpen = !this.envBarOpen;
      btn.classList.toggle('active', this.envBarOpen);
      this.renderPreviewEnvStrip();
    });
    this.renderPreviewEnvStrip();
  }

  private renderPreviewEnvStrip(): void {
    const strip = document.getElementById('previewEnvStrip');
    if (!strip) return;
    strip.hidden = !this.envBarOpen;
    if (!this.envBarOpen) return;

    const e = this.previewEnv;
    strip.innerHTML = `
      <span style="font-weight:700;font-size:10.5px;color:var(--text-muted)">ENV OVERRIDES</span>
      <select class="idew-select" id="envColorSchemeSel" title="Override Color Scheme">
        <option value="system"${e.colorScheme === 'system' ? ' selected' : ''}>Theme: System</option>
        <option value="light"${e.colorScheme === 'light' ? ' selected' : ''}>Theme: Light</option>
        <option value="dark"${e.colorScheme === 'dark' ? ' selected' : ''}>Theme: Dark</option>
      </select>
      <select class="idew-select" id="envTypeScaleSel" title="Xcode Dynamic Type Scale">
        ${[0.85, 1, 1.15, 1.3, 1.5]
          .map((s) => `<option value="${s}"${e.dynamicTypeScale === s ? ' selected' : ''}>Type ${Math.round(s * 100)}%</option>`)
          .join('')}
      </select>
      <select class="idew-select" id="envLocaleSel" title="Preview Locale & Direction">
        ${[
          ['en', 'EN (LTR)'],
          ['es', 'ES (LTR)'],
          ['de', 'DE (LTR)'],
          ['ja', 'JA (LTR)'],
          ['ar', 'AR (RTL)'],
          ['pseudo', 'Pseudo-Loc']
        ]
          .map(([k, l]) => `<option value="${k}"${e.locale === k ? ' selected' : ''}>${l}</option>`)
          .join('')}
      </select>
      <select class="idew-select" id="envMatrixSel" title="Side-by-Side Preview Variant Matrix">
        <option value="off"${e.variantMatrix === 'off' ? ' selected' : ''}>Single View</option>
        <option value="light_dark"${e.variantMatrix === 'light_dark' ? ' selected' : ''}>Split: Light | Dark</option>
        <option value="ltr_rtl"${e.variantMatrix === 'ltr_rtl' ? ' selected' : ''}>Split: LTR | RTL</option>
      </select>
      <button type="button" class="idew-btn${e.highContrast ? ' active' : ''}" id="envHcBtn" title="High Contrast Accessibility">HC</button>
      <button type="button" class="idew-btn${e.reducedMotion ? ' active' : ''}" id="envRmBtn" title="Reduced Motion">RM</button>
      <button type="button" class="idew-btn" id="envResetBtn" title="Reset Environment Overrides">↺</button>
    `;

    strip.querySelector<HTMLSelectElement>('#envColorSchemeSel')?.addEventListener('change', (ev) => {
      this.previewEnv.colorScheme = (ev.target as HTMLSelectElement).value as PreviewEnvironmentOverrides['colorScheme'];
      this.persist();
      this.applyPreviewEnvironmentOverrides();
    });
    strip.querySelector<HTMLSelectElement>('#envTypeScaleSel')?.addEventListener('change', (ev) => {
      this.previewEnv.dynamicTypeScale = Number((ev.target as HTMLSelectElement).value) || 1;
      this.persist();
      this.applyPreviewEnvironmentOverrides();
    });
    strip.querySelector<HTMLSelectElement>('#envLocaleSel')?.addEventListener('change', (ev) => {
      const loc = (ev.target as HTMLSelectElement).value;
      this.previewEnv.locale = loc;
      this.previewEnv.rtl = loc === 'ar';
      if (this.state) this.state.previewLocale = loc === 'pseudo' ? 'en' : loc;
      this.persist();
      this.callbacks?.refreshAll({ rebuildPreview: true });
      this.applyPreviewEnvironmentOverrides();
    });
    strip.querySelector<HTMLSelectElement>('#envMatrixSel')?.addEventListener('change', (ev) => {
      this.previewEnv.variantMatrix = (ev.target as HTMLSelectElement).value as PreviewEnvironmentOverrides['variantMatrix'];
      this.persist();
      this.applyPreviewEnvironmentOverrides();
    });
    strip.querySelector('#envHcBtn')?.addEventListener('click', () => {
      this.previewEnv.highContrast = !this.previewEnv.highContrast;
      this.persist();
      this.renderPreviewEnvStrip();
      this.applyPreviewEnvironmentOverrides();
    });
    strip.querySelector('#envRmBtn')?.addEventListener('click', () => {
      this.previewEnv.reducedMotion = !this.previewEnv.reducedMotion;
      this.persist();
      this.renderPreviewEnvStrip();
      this.applyPreviewEnvironmentOverrides();
    });
    strip.querySelector('#envResetBtn')?.addEventListener('click', () => {
      this.previewEnv = { ...DEFAULT_PREVIEW_ENV_OVERRIDES };
      this.persist();
      this.renderPreviewEnvStrip();
      this.applyPreviewEnvironmentOverrides();
      showToast('↺ Reset Preview Environment Overrides');
    });
  }

  public applyPreviewEnvironmentOverrides(): void {
    const mount = document.getElementById('previewMount');
    const matrixHost = document.getElementById('previewVariantHost');
    if (!mount) return;
    const e = this.previewEnv;
    mount.dir = e.rtl ? 'rtl' : 'ltr';
    mount.style.fontSize = e.dynamicTypeScale === 1 ? '' : `${Math.round(e.dynamicTypeScale * 100)}%`;
    mount.style.filter = e.highContrast ? 'contrast(1.22)' : '';
    mount.dataset.envScheme = e.colorScheme;
    if (e.colorScheme === 'dark') {
      mount.style.background = '#111113';
      mount.style.color = '#f4f4f5';
      mount.style.colorScheme = 'dark';
    } else if (e.colorScheme === 'light') {
      mount.style.background = '#ffffff';
      mount.style.color = '#18181b';
      mount.style.colorScheme = 'light';
    } else {
      mount.style.background = '';
      mount.style.color = '';
      mount.style.colorScheme = '';
    }

    if (matrixHost) {
      if (e.variantMatrix === 'off') {
        matrixHost.hidden = true;
        matrixHost.innerHTML = '';
      } else {
        matrixHost.hidden = false;
        const cloneHtml = mount.innerHTML;
        if (e.variantMatrix === 'light_dark') {
          matrixHost.innerHTML = `
            <div class="preview-variant-grid">
              <div class="preview-variant-pane" style="background:#ffffff;color:#18181b;color-scheme:light">
                <div class="preview-variant-hdr">☀ Light Variant · ${Math.round(e.dynamicTypeScale * 100)}%</div>
                <div style="padding:10px;pointer-events:none;font-size:${Math.round(e.dynamicTypeScale * 100)}%">${cloneHtml}</div>
              </div>
              <div class="preview-variant-pane" style="background:#111113;color:#f4f4f5;color-scheme:dark">
                <div class="preview-variant-hdr">☾ Dark Variant · ${Math.round(e.dynamicTypeScale * 100)}%</div>
                <div style="padding:10px;pointer-events:none;font-size:${Math.round(e.dynamicTypeScale * 100)}%">${cloneHtml}</div>
              </div>
            </div>
          `;
        } else {
          matrixHost.innerHTML = `
            <div class="preview-variant-grid">
              <div class="preview-variant-pane" dir="ltr">
                <div class="preview-variant-hdr">LTR (${escapeHtml(e.locale.toUpperCase())})</div>
                <div style="padding:10px;pointer-events:none">${cloneHtml}</div>
              </div>
              <div class="preview-variant-pane" dir="rtl">
                <div class="preview-variant-hdr">RTL Mirror (AR / HE Layout Check)</div>
                <div style="padding:10px;pointer-events:none">${cloneHtml}</div>
              </div>
            </div>
          `;
        }
      }
    }
  }

  /* =========================================================================
   * DOCK PANEL 1: `#panel-navigate` (SYMBOLS, SEARCH, REFACTOR, BOOKMARKS)
   * ========================================================================= */

  private jumpToModuleAndNode(moduleId: string, nodeId?: string): void {
    if (!this.state || !this.callbacks) return;
    if (moduleId && this.state.solution.activeModuleId !== moduleId) {
      this.callbacks.openModuleTab(moduleId);
    }
    if (nodeId) {
      requestAnimationFrame(() => {
        this.callbacks?.focusNodeEverywhere(nodeId, { pan: true, flashPreview: true });
      });
    }
  }

  public renderNavigatePanel(): void {
    const host = document.getElementById('navigatePanelBody');
    if (!host || !this.state) return;

    const solution = this.state.solution;
    const tasks = collectSolutionTasks(solution);

    host.innerHTML = `
      <div class="idew-panel">
        <div class="idew-tabs" role="tablist" aria-label="Symbol Navigator and Search">
          <button type="button" class="idew-tab${this.navTab === 'search' ? ' active' : ''}" data-nav-tab="search">🔍 Search</button>
          <button type="button" class="idew-tab${this.navTab === 'symbols' ? ' active' : ''}" data-nav-tab="symbols">⑂ Symbols</button>
          <button type="button" class="idew-tab${this.navTab === 'bookmarks' ? ' active' : ''}" data-nav-tab="bookmarks">⚑ Marks (${this.bookmarks.length + tasks.length})</button>
        </div>
        <div class="idew-body" id="idewNavBody"></div>
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('[data-nav-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.navTab = (b.dataset.navTab as NavigateSubTab) || 'search';
        this.renderNavigatePanel();
      });
    });

    const body = host.querySelector<HTMLElement>('#idewNavBody')!;
    if (this.navTab === 'search') {
      const matches = this.searchQuery.trim()
        ? searchWorkspace(solution, this.searchQuery, {
            caseSensitive: this.searchCaseSensitive,
            regex: this.searchRegex
          })
        : [];
      body.innerHTML = `
        <div class="idew-row">
          <input id="idewSearchInput" class="idew-input" type="search" value="${escapeHtml(this.searchQuery)}" placeholder="Find across entire Solution (Ctrl+Shift+F)…" />
          <button type="button" class="idew-btn${this.searchCaseSensitive ? ' active' : ''}" id="idewCaseBtn" title="Match Case">Aa</button>
          <button type="button" class="idew-btn${this.searchRegex ? ' active' : ''}" id="idewRegexBtn" title="Regular Expression">.*</button>
        </div>
        <div class="idew-row">
          <input id="idewReplaceInput" class="idew-input" type="text" value="${escapeHtml(this.replaceQuery)}" placeholder="Replace with…" />
          <button type="button" class="idew-btn is-primary" id="idewReplaceAllBtn"${!this.searchQuery.trim() ? ' disabled' : ''}>Replace All</button>
        </div>
        <div class="idew-section-hdr">
          <span>Matches (${matches.length})</span>
          <span>${solution.projects.length} project(s)</span>
        </div>
        <div class="idew-list">
          ${
            matches.length === 0
              ? `<div style="font-size:11px;color:var(--text-muted);padding:6px 2px">${this.searchQuery.trim() ? 'No matches found across solution.' : 'Type any identifier, expression, label, or Lean 4 term to search every module in your Solution.'}</div>`
              : matches
                  .slice(0, 80)
                  .map(
                    (m) => `
                <button type="button" class="idew-item" data-jump-mod="${escapeHtml(m.moduleId)}" data-jump-node="${escapeHtml(m.nodeId)}">
                  <div class="idew-item-main">
                    <span class="idew-item-title">${escapeHtml(m.nodeName)} <span style="font-weight:400;color:var(--text-muted)">(${escapeHtml(m.field)})</span></span>
                    <span class="idew-item-sub">${escapeHtml(m.moduleName)} · ${escapeHtml(m.text.slice(0, 64))}</span>
                  </div>
                  <span class="idew-pill">${escapeHtml(m.nodeKind)}</span>
                </button>`
                  )
                  .join('')
          }
        </div>
      `;

      const sInp = body.querySelector<HTMLInputElement>('#idewSearchInput');
      sInp?.addEventListener('input', () => {
        this.searchQuery = sInp.value;
        const pos = sInp.selectionStart ?? this.searchQuery.length;
        this.renderNavigatePanel();
        const next = document.getElementById('idewSearchInput') as HTMLInputElement | null;
        next?.focus();
        next?.setSelectionRange(pos, pos);
      });
      const rInp = body.querySelector<HTMLInputElement>('#idewReplaceInput');
      rInp?.addEventListener('input', () => {
        this.replaceQuery = rInp.value;
      });
      body.querySelector('#idewCaseBtn')?.addEventListener('click', () => {
        this.searchCaseSensitive = !this.searchCaseSensitive;
        this.renderNavigatePanel();
      });
      body.querySelector('#idewRegexBtn')?.addEventListener('click', () => {
        this.searchRegex = !this.searchRegex;
        this.renderNavigatePanel();
      });
      body.querySelector('#idewReplaceAllBtn')?.addEventListener('click', () => {
        if (!this.state || !this.searchQuery.trim()) return;
        this.callbacks?.recordHistory();
        const res = replaceInWorkspace(this.state.solution, this.searchQuery, this.replaceQuery, {
          caseSensitive: this.searchCaseSensitive,
          regex: this.searchRegex
        });
        if (this.state.solution.activeModuleId) {
          this.callbacks?.openModuleTab(this.state.solution.activeModuleId);
        }
        showToast(`Replaced ${res.replacedCount} occurrence(s) across ${res.affectedModuleIds.length} module(s)`);
        this.renderNavigatePanel();
      });
    } else if (this.navTab === 'symbols') {
      const symbols = indexSolutionSymbols(solution);
      const q = this.symbolFilter.trim().toLowerCase();
      const filtered = q
        ? symbols.filter((s) => s.name.toLowerCase().includes(q) || s.kind.toLowerCase().includes(q) || s.moduleName.toLowerCase().includes(q))
        : symbols;

      const refs = this.focusedSymbolName ? findAllSymbolReferences(solution, this.focusedSymbolName) : [];
      const hierarchy = this.focusedSymbolNodeId ? buildCallHierarchy(solution, this.focusedSymbolNodeId) : null;
      const renamePlan =
        this.focusedSymbolName && this.renameDraft.trim() && this.renameDraft.trim() !== this.focusedSymbolName
          ? previewSafeRenameSymbol(solution, this.focusedSymbolName, this.renameDraft)
          : null;
      const quickActs = computeQuickRefactorActions(toRuntimeGraph(this.state), [...this.state.selectedNodeIds]);

      body.innerHTML = `
        <div class="idew-row">
          <input id="idewSymFilter" class="idew-input" type="search" value="${escapeHtml(this.symbolFilter)}" placeholder="Filter ${symbols.length} symbols (state, action, invariant, view)…" />
          <button type="button" class="idew-btn" id="idewFindSelRefsBtn" title="Find All References for Selected Node (Shift+F12)">Shift+F12</button>
          <button type="button" class="idew-btn" id="idewQuickActBtn" title="Quick Actions & Refactorings (Ctrl+.)">💡 Ctrl+.</button>
        </div>

        ${
          this.focusedSymbolName
            ? `
            <div class="idew-flame">
              <div class="idew-section-hdr">
                <span>Safe Rename (F2): <code>${escapeHtml(this.focusedSymbolName)}</code></span>
                <span class="idew-pill is-focus">${refs.length} refs</span>
              </div>
              <div class="idew-row" style="margin-top:4px">
                <input id="idewRenameInput" class="idew-input" value="${escapeHtml(this.renameDraft || this.focusedSymbolName)}" placeholder="New Lean 4 identifier…" />
                <button type="button" class="idew-btn is-primary" id="idewApplyRenameBtn"${!renamePlan?.valid ? ' disabled' : ''}>Rename (${renamePlan?.edits.length ?? 0})</button>
              </div>
              ${renamePlan?.error ? `<div style="font-size:10.5px;color:var(--signal-danger)">${escapeHtml(renamePlan.error)}</div>` : ''}
            </div>

            ${
              hierarchy && (hierarchy.incoming.length > 0 || hierarchy.outgoing.length > 0)
                ? `<div class="idew-section-hdr"><span>Call &amp; Dataflow Hierarchy</span><span>${hierarchy.incoming.length} in · ${hierarchy.outgoing.length} out</span></div>
                   <div class="idew-list">
                     ${hierarchy.incoming
                       .map(
                         (c) => `<button type="button" class="idew-item" data-jump-mod="${escapeHtml(c.moduleId)}" data-jump-node="${escapeHtml(c.nodeId)}">
                           <div class="idew-item-main">
                             <span class="idew-item-title">← ${escapeHtml(c.name)}</span>
                             <span class="idew-item-sub">${escapeHtml(c.relation)} · ${escapeHtml(c.via)}</span>
                           </div>
                           <span class="idew-pill">Caller</span>
                         </button>`
                       )
                       .join('')}
                     ${hierarchy.outgoing
                       .map(
                         (c) => `<button type="button" class="idew-item" data-jump-mod="${escapeHtml(c.moduleId)}" data-jump-node="${escapeHtml(c.nodeId)}">
                           <div class="idew-item-main">
                             <span class="idew-item-title">→ ${escapeHtml(c.name)}</span>
                             <span class="idew-item-sub">${escapeHtml(c.relation)} · ${escapeHtml(c.via)}</span>
                           </div>
                           <span class="idew-pill is-focus">Callee</span>
                         </button>`
                       )
                       .join('')}
                   </div>`
                : ''
            }

            <div class="idew-section-hdr"><span>All References (${refs.length})</span></div>
            <div class="idew-list">
              ${refs
                .slice(0, 20)
                .map(
                  (r) => `<button type="button" class="idew-item" data-jump-mod="${escapeHtml(r.moduleId)}" data-jump-node="${escapeHtml(r.nodeId)}">
                    <div class="idew-item-main">
                      <span class="idew-item-title">${escapeHtml(r.nodeName)}</span>
                      <span class="idew-item-sub">${escapeHtml(r.location)} · ${escapeHtml(r.snippet)}</span>
                    </div>
                    <span class="idew-pill">${escapeHtml(r.moduleName)}</span>
                  </button>`
                )
                .join('')}
            </div>`
            : ''
        }

        ${
          quickActs.length > 0
            ? `<div class="idew-section-hdr"><span>Quick Refactorings (Selection)</span></div>
               <div class="idew-row">
                 ${quickActs
                   .slice(0, 3)
                   .map((a) => `<button type="button" class="idew-btn" data-quick-ref="${escapeHtml(a.id)}">💡 ${escapeHtml(a.title.slice(0, 28))}</button>`)
                   .join('')}
               </div>`
            : ''
        }

        <div class="idew-section-hdr"><span>Solution Symbols (${filtered.length})</span><span>CodeLens Refs</span></div>
        <div class="idew-list">
          ${filtered
            .slice(0, 75)
            .map((sym) => {
              const nodeId = sym.id.split('::')[1] || '';
              return `<button type="button" class="idew-item" data-pick-sym="${escapeHtml(sym.name)}" data-pick-node="${escapeHtml(nodeId)}" data-jump-mod="${escapeHtml(sym.moduleId)}" data-jump-node="${escapeHtml(nodeId)}">
                <div class="idew-item-main">
                  <span class="idew-item-title">${escapeHtml(sym.name)}</span>
                  <span class="idew-item-sub">${escapeHtml(sym.kind)} · ${escapeHtml(sym.moduleName)} · ${escapeHtml(sym.detail)}</span>
                </div>
                <span class="idew-pill${sym.hasProof ? ' is-ok' : ''}">${sym.hasProof ? 'λ ' : ''}${sym.referenceCount} ref${sym.referenceCount === 1 ? '' : 's'}</span>
              </button>`;
            })
            .join('')}
        </div>
      `;

      const fInp = body.querySelector<HTMLInputElement>('#idewSymFilter');
      fInp?.addEventListener('input', () => {
        this.symbolFilter = fInp.value;
        const pos = fInp.selectionStart ?? this.symbolFilter.length;
        this.renderNavigatePanel();
        const next = document.getElementById('idewSymFilter') as HTMLInputElement | null;
        next?.focus();
        next?.setSelectionRange(pos, pos);
      });
      body.querySelector('#idewFindSelRefsBtn')?.addEventListener('click', () => this.findReferencesForSelection());
      body.querySelector('#idewQuickActBtn')?.addEventListener('click', (ev) =>
        this.openQuickRefactorMenu(ev.currentTarget as HTMLElement)
      );

      const rInp = body.querySelector<HTMLInputElement>('#idewRenameInput');
      rInp?.addEventListener('input', () => {
        this.renameDraft = rInp.value;
        const pos = rInp.selectionStart ?? this.renameDraft.length;
        this.renderNavigatePanel();
        const next = document.getElementById('idewRenameInput') as HTMLInputElement | null;
        next?.focus();
        next?.setSelectionRange(pos, pos);
      });
      body.querySelector('#idewApplyRenameBtn')?.addEventListener('click', () => {
        if (!this.state || !this.focusedSymbolName || !this.renameDraft.trim()) return;
        this.callbacks?.recordHistory();
        const applied = applySafeRenameSymbol(this.state.solution, this.focusedSymbolName, this.renameDraft);
        if (applied.valid) {
          this.focusedSymbolName = applied.newName;
          this.renameDraft = applied.newName;
          if (this.state.solution.activeModuleId) {
            this.callbacks?.openModuleTab(this.state.solution.activeModuleId);
          }
          showToast(`✓ Safely renamed '${applied.oldName}' → '${applied.newName}' (${applied.edits.length} edits)`);
          this.renderAll();
        }
      });

      body.querySelectorAll<HTMLButtonElement>('[data-quick-ref]').forEach((b) => {
        b.addEventListener('click', () => {
          const act = quickActs.find((x) => x.id === b.dataset.quickRef);
          if (!act || !this.state) return;
          if (act.kind === 'safe_rename') {
            this.findReferencesForSelection();
            return;
          }
          const res = applyQuickRefactorToGraph(toRuntimeGraph(this.state), act);
          this.applyGraphFn?.(res.graph, true);
          showToast(`✓ ${res.summary}`);
          this.renderAll();
        });
      });

      body.querySelectorAll<HTMLButtonElement>('[data-pick-sym]').forEach((b) => {
        b.addEventListener('click', () => {
          this.focusedSymbolName = b.dataset.pickSym || '';
          this.focusedSymbolNodeId = b.dataset.pickNode || '';
          this.renameDraft = this.focusedSymbolName;
          this.jumpToModuleAndNode(b.dataset.jumpMod || '', this.focusedSymbolNodeId);
          this.renderNavigatePanel();
        });
      });
    } else {
      // Bookmarks & Task List
      body.innerHTML = `
        <div class="idew-row">
          <button type="button" class="idew-btn is-primary" id="idewAddBookmarkBtn">⚑ Bookmark Selected Node</button>
          ${this.bookmarks.length > 0 ? `<button type="button" class="idew-btn" id="idewClearBookmarksBtn">Clear</button>` : ''}
        </div>
        <div class="idew-section-hdr"><span>Bookmarks (${this.bookmarks.length})</span></div>
        <div class="idew-list">
          ${
            this.bookmarks.length === 0
              ? `<div style="font-size:11px;color:var(--text-muted)">No bookmarks yet. Select any node and click Bookmark (Ctrl+K, K).</div>`
              : this.bookmarks
                  .map(
                    (bm) => `<div class="idew-item" data-jump-mod="${escapeHtml(bm.moduleId)}" data-jump-node="${escapeHtml(bm.nodeId)}">
                      <div class="idew-item-main">
                        <span class="idew-item-title">⚑ ${escapeHtml(bm.nodeName)}</span>
                        <span class="idew-item-sub">${escapeHtml(bm.moduleName)} · ${escapeHtml(bm.nodeKind)}</span>
                      </div>
                      <button type="button" class="idew-btn" data-del-bm="${escapeHtml(bm.id)}" title="Remove bookmark">✕</button>
                    </div>`
                  )
                  .join('')
          }
        </div>

        <div class="idew-section-hdr"><span>Solution Task List (${tasks.length})</span><span>TODO · FIXME · PROVE</span></div>
        <div class="idew-list">
          ${
            tasks.length === 0
              ? `<div style="font-size:11px;color:var(--signal-success)">✓ Zero open TODO / FIXME / PROVE items across solution!</div>`
              : tasks
                  .map(
                    (t) => `<button type="button" class="idew-item" data-jump-mod="${escapeHtml(t.moduleId)}" data-jump-node="${escapeHtml(t.nodeId || '')}">
                      <div class="idew-item-main">
                        <span class="idew-item-title">${escapeHtml(t.message)}</span>
                        <span class="idew-item-sub">${escapeHtml(t.moduleName)}${t.nodeName ? ` · ${escapeHtml(t.nodeName)}` : ''}</span>
                      </div>
                      <span class="idew-pill ${t.priority === 'high' ? 'is-err' : t.priority === 'medium' ? 'is-warn' : ''}">${escapeHtml(t.tag)}</span>
                    </button>`
                  )
                  .join('')
          }
        </div>
      `;

      body.querySelector('#idewAddBookmarkBtn')?.addEventListener('click', () => this.toggleBookmarkForSelection());
      body.querySelector('#idewClearBookmarksBtn')?.addEventListener('click', () => {
        this.bookmarks = [];
        this.persist();
        this.renderNavigatePanel();
      });
      body.querySelectorAll<HTMLButtonElement>('[data-del-bm]').forEach((b) => {
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.bookmarks = this.bookmarks.filter((x) => x.id !== b.dataset.delBm);
          this.persist();
          this.renderNavigatePanel();
        });
      });
    }

    // Bind universal jump-to-node clicks
    body.querySelectorAll<HTMLElement>('[data-jump-mod]').forEach((el) => {
      if (el.hasAttribute('data-pick-sym')) return;
      el.addEventListener('click', () => {
        this.jumpToModuleAndNode(el.dataset.jumpMod || '', el.dataset.jumpNode || undefined);
      });
    });
  }

  /* =========================================================================
   * DOCK PANEL 2: `#panel-profiler` (INSTRUMENTS, SCHEMES, PACKAGES, METRICS)
   * ========================================================================= */

  public renderProfilerPanel(): void {
    const host = document.getElementById('profilerPanelBody');
    if (!host || !this.state) return;

    host.innerHTML = `
      <div class="idew-panel">
        <div class="idew-tabs" role="tablist" aria-label="Instruments, Build Schemes, Packages and Metrics">
          <button type="button" class="idew-tab${this.profTab === 'instruments' ? ' active' : ''}" data-prof-tab="instruments">📊 Instruments</button>
          <button type="button" class="idew-tab${this.profTab === 'schemes' ? ' active' : ''}" data-prof-tab="schemes">⚙ Build &amp; Schemes</button>
          <button type="button" class="idew-tab${this.profTab === 'packages' ? ' active' : ''}" data-prof-tab="packages">📦 Packages &amp; Catalogs</button>
          <button type="button" class="idew-tab${this.profTab === 'metrics' ? ' active' : ''}" data-prof-tab="metrics">📐 Metrics &amp; DocC</button>
        </div>
        <div class="idew-body" id="idewProfBody"></div>
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('[data-prof-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.profTab = (b.dataset.profTab as ProfilerSubTab) || 'instruments';
        this.renderProfilerPanel();
      });
    });

    const body = host.querySelector<HTMLElement>('#idewProfBody')!;
    const graph = toRuntimeGraph(this.state);

    if (this.profTab === 'instruments') {
      const snap = profileSolutionGraph(graph, this.state.runtimeTrace, 'Live Capture');
      const heapDiff =
        this.heapSnapshots.length >= 2
          ? diffProfilerHeapSnapshots(this.heapSnapshots[this.heapSnapshots.length - 2], this.heapSnapshots[this.heapSnapshots.length - 1])
          : null;

      body.innerHTML = `
        <div class="idew-row">
          <button type="button" class="idew-btn is-primary" id="idewTakeHeapSnapBtn">📸 Capture Heap Snapshot (${this.heapSnapshots.length})</button>
          <button type="button" class="idew-btn" id="idewOptAgentBtn">✨ Ask Agent to Optimize</button>
        </div>
        <div class="idew-kpi-grid">
          <div class="idew-kpi"><span class="idew-kpi-val">${snap.estimatedFps} FPS</span><span class="idew-kpi-lbl">Frame (${snap.estimatedFrameMs}ms)</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${snap.totalEvalMs} ms</span><span class="idew-kpi-lbl">ViewModel Eval</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${(snap.totalMemoryBytes / 1024).toFixed(1)} KB</span><span class="idew-kpi-lbl">Live Graph Heap</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:var(--signal-success)">${(snap.cowSavedBytes / 1024).toFixed(1)} KB</span><span class="idew-kpi-lbl">Rule 8 CoW Saved</span></div>
        </div>

        <div class="idew-section-hdr"><span>Execution Flamegraph (Frame Budget)</span></div>
        <div class="idew-flame">
          ${snap.flameSpans
            .map((sp) => {
              const tone = sp.category === 'eval' ? 'is-focus' : sp.category === 'verify' ? 'is-ok' : '';
              return `<div class="idew-flame-row">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(sp.label)}</span>
                <div class="idew-bar-track"><div class="idew-bar-fill ${tone}" style="left:0;width:${sp.pct}%"></div></div>
                <span style="text-align:right;font-family:var(--font-mono,monospace)">${sp.durationMs}ms</span>
              </div>`;
            })
            .join('')}
        </div>

        <div class="idew-section-hdr"><span>Hot Nodes &amp; Render Triggers (${snap.hotNodes.length})</span></div>
        <div class="idew-list">
          ${snap.hotNodes
            .slice(0, 8)
            .map(
              (n) => `<button type="button" class="idew-item" data-prof-node="${escapeHtml(n.nodeId)}">
                <div class="idew-item-main">
                  <span class="idew-item-title">${escapeHtml(n.name)} <span style="font-weight:400;color:var(--text-muted)">(${escapeHtml(n.kind)})</span></span>
                  <span class="idew-item-sub">${n.evalCostMs}ms · ${n.renderTriggers} triggers · ${(n.estimatedBytes / 1024).toFixed(1)} KB${n.cowSavedBytes > 0 ? ` · CoW -${(n.cowSavedBytes / 1024).toFixed(1)}KB` : ''}</span>
                </div>
                <span class="idew-pill ${n.heatLevel === 'hot' ? 'is-err' : n.heatLevel === 'warm' ? 'is-warn' : 'is-ok'}">${escapeHtml(n.heatLevel.toUpperCase())}</span>
              </button>`
            )
            .join('')}
        </div>

        ${
          heapDiff
            ? `<div class="idew-section-hdr"><span>Heap Snapshot Diff (#${this.heapSnapshots.length - 1} → #${this.heapSnapshots.length})</span></div>
               <table class="idew-table"><thead><tr><th>Bucket</th><th>Before</th><th>After</th><th>Delta</th></tr></thead><tbody>
               ${heapDiff
                 .map(
                   (d) => `<tr><td>${escapeHtml(d.bucket)}</td><td>${(d.beforeBytes / 1024).toFixed(1)}KB</td><td>${(d.afterBytes / 1024).toFixed(1)}KB</td><td style="color:${d.deltaBytes > 0 ? 'var(--signal-warning)' : 'var(--signal-success)'}">${d.deltaBytes >= 0 ? '+' : ''}${(d.deltaBytes / 1024).toFixed(1)}KB</td></tr>`
                 )
                 .join('')}
               </tbody></table>`
            : ''
        }

        <div class="idew-section-hdr"><span>Instruments Insights</span></div>
        <div class="idew-list">
          ${snap.recommendations.map((r) => `<div class="idew-item" style="cursor:default"><span>💡 ${escapeHtml(r)}</span></div>`).join('')}
        </div>
      `;

      body.querySelector('#idewTakeHeapSnapBtn')?.addEventListener('click', () => {
        this.heapSnapshots.push(profileSolutionGraph(graph, this.state?.runtimeTrace || [], `Snap #${this.heapSnapshots.length + 1}`));
        showToast(`📸 Captured Heap Snapshot #${this.heapSnapshots.length}`);
        this.renderProfilerPanel();
      });
      body.querySelector('#idewOptAgentBtn')?.addEventListener('click', () => {
        const top = snap.hotNodes[0];
        const prompt = top
          ? `Analyze Instruments hotspot '${top.name}' (${top.kind}, ${top.evalCostMs}ms) in '${graph.title}' and propose a safe Sub-Program or memoization optimization.`
          : `Audit '${graph.title}' for performance and formal invariant completeness.`;
        this.openAgentWithPromptFn?.(prompt);
        this.focusPanelFn?.('mcp');
      });
      body.querySelectorAll<HTMLButtonElement>('[data-prof-node]').forEach((b) => {
        b.addEventListener('click', () => {
          this.callbacks?.focusNodeEverywhere(b.dataset.profNode || '', { pan: true, flashPreview: true });
        });
      });
    } else if (this.profTab === 'schemes') {
      const scheme = this.getActiveScheme();
      const dest = getRunDestination(this.activeDestinationId);
      const report = this.lastBuildReport;

      body.innerHTML = `
        <div class="idew-row">
          <select id="idewSchemeSel" class="idew-select" aria-label="Build Scheme">
            ${this.getAllSchemes()
              .map((s) => `<option value="${escapeHtml(s.id)}"${s.id === scheme.id ? ' selected' : ''}>Scheme: ${escapeHtml(s.name)}</option>`)
              .join('')}
          </select>
          <select id="idewDestSel" class="idew-select" aria-label="Run Destination">
            ${DEFAULT_RUN_DESTINATIONS.map(
              (d) => `<option value="${escapeHtml(d.id)}"${d.id === dest.id ? ' selected' : ''}>${escapeHtml(d.label)}</option>`
            ).join('')}
          </select>
          <button type="button" class="idew-btn is-focus" id="idewRunBuildBtn">▶ Build Solution (⌘B)</button>
        </div>

        <div class="idew-kpi-grid">
          <div class="idew-kpi"><span class="idew-kpi-val">-${scheme.optimizationLevel}</span><span class="idew-kpi-lbl">Opt Level (${scheme.configuration})</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${dest.codeTarget}</span><span class="idew-kpi-lbl">Target (${dest.viewport.width}×${dest.viewport.height})</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${scheme.enableFormalProofs ? 'ON' : 'OFF'}</span><span class="idew-kpi-lbl">Lean 4 Proofs</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${scheme.treatWarningsAsErrors ? 'STRICT' : 'NORMAL'}</span><span class="idew-kpi-lbl">Warn Policy</span></div>
        </div>

        <div class="idew-section-hdr"><span>Scheme Environment &amp; Launch Args</span></div>
        <pre class="idew-code-pre">${escapeHtml(
          `${Object.entries(scheme.envVars).map(([k, v]) => `${k}=${v}`).join('  ')}\nargs: ${scheme.launchArgs.join(' ')}`
        )}</pre>

        ${
          report
            ? `
            <div class="idew-section-hdr">
              <span>Xcode Build Timeline (${report.totalDurationMs}ms)</span>
              <span class="idew-pill ${report.ok ? 'is-ok' : 'is-err'}">${report.ok ? '✓ SUCCEEDED' : '✗ FAILED'} · ${report.proofObligationsChecked} proofs</span>
            </div>
            <div class="idew-flame">
              ${report.spans
                .slice(0, 14)
                .map((sp) => {
                  const leftPct = Math.min(92, Math.round((sp.startMs / Math.max(1, report.totalDurationMs)) * 100));
                  const widthPct = Math.max(4, Math.min(100 - leftPct, Math.round((sp.durationMs / Math.max(1, report.totalDurationMs)) * 100)));
                  const cls = sp.status === 'error' ? 'is-err' : sp.status === 'warning' ? 'is-warn' : sp.stage === 'formal_proof' ? 'is-ok' : 'is-focus';
                  return `<div class="idew-flame-row" title="${escapeHtml(sp.detail)}">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(sp.label)}</span>
                    <div class="idew-bar-track"><div class="idew-bar-fill ${cls}" style="left:${leftPct}%;width:${widthPct}%"></div></div>
                    <span style="text-align:right;font-family:var(--font-mono,monospace)">${sp.durationMs}ms</span>
                  </div>`;
                })
                .join('')}
            </div>
            <div class="idew-section-hdr"><span>Build Log</span></div>
            <div class="idew-list">
              ${report.logs.map((l) => `<div class="idew-item" style="cursor:default"><span><strong>[${escapeHtml(l.stage.toUpperCase())}]</strong> ${escapeHtml(l.message)}</span></div>`).join('')}
            </div>`
            : `<div style="font-size:11.5px;color:var(--text-muted);padding:6px 2px">Click <strong>▶ Build Solution (⌘B)</strong> to execute GraphIR lowering, static verification, Lean 4 proof checks, and multi-target CodeGen with a full Gantt Build Timeline.</div>`
        }
      `;

      body.querySelector<HTMLSelectElement>('#idewSchemeSel')?.addEventListener('change', (ev) => {
        this.activeSchemeId = (ev.target as HTMLSelectElement).value;
        this.persist();
        this.syncTopbarSchemePill();
        this.renderProfilerPanel();
      });
      body.querySelector<HTMLSelectElement>('#idewDestSel')?.addEventListener('change', (ev) => {
        this.activeDestinationId = (ev.target as HTMLSelectElement).value as RunDestinationId;
        this.persist();
        this.syncTopbarSchemePill();
        this.renderProfilerPanel();
      });
      body.querySelector('#idewRunBuildBtn')?.addEventListener('click', () => this.runActiveBuild(true));
    } else if (this.profTab === 'packages') {
      const installedIds = new Set(this.installedPackages.map((p) => p.id));
      const catalog =
        this.pkgEcosystemFilter === 'all'
          ? BUILTIN_PACKAGE_CATALOG
          : BUILTIN_PACKAGE_CATALOG.filter((p) => p.ecosystem === this.pkgEcosystemFilter);
      const cats = extractAssetAndStringCatalogs(graph);
      const manifest = generatePackageManifestSnippet(this.installedPackages, this.pkgManifestEco);

      body.innerHTML = `
        <div class="idew-section-hdr">
          <span>Package Manager (Lake · SPM · NuGet · npm · Cargo)</span>
          <span class="idew-pill is-ok">${this.installedPackages.length} installed</span>
        </div>
        <div class="idew-row">
          ${(['all', 'lean-lake', 'npm', 'nuget', 'spm', 'cargo'] as const)
            .map(
              (eco) =>
                `<button type="button" class="idew-btn${this.pkgEcosystemFilter === eco ? ' active' : ''}" data-pkg-eco="${eco}">${eco === 'all' ? 'All' : eco}</button>`
            )
            .join('')}
        </div>
        <div class="idew-list">
          ${catalog
            .map((pkg) => {
              const isInst = installedIds.has(pkg.id);
              return `<div class="idew-item" style="cursor:default">
                <div class="idew-item-main">
                  <span class="idew-item-title">${escapeHtml(pkg.name)} <span style="font-weight:400;color:var(--text-muted)">v${escapeHtml(pkg.version)} · ${escapeHtml(pkg.ecosystem)}</span></span>
                  <span class="idew-item-sub">${escapeHtml(pkg.description)}</span>
                </div>
                ${pkg.proofVerified ? `<span class="idew-pill is-ok" title="Formally verified package">λ OK</span>` : ''}
                <button type="button" class="idew-btn${isInst ? '' : ' is-primary'}" data-pkg-toggle="${escapeHtml(pkg.id)}">${isInst ? 'Remove' : '+ Install'}</button>
              </div>`;
            })
            .join('')}
        </div>

        <div class="idew-section-hdr">
          <span>Generated Manifest</span>
          <select id="idewManifestEcoSel" class="idew-select">
            ${(['lean-lake', 'npm', 'nuget', 'spm', 'cargo'] as const)
              .map((eco) => `<option value="${eco}"${this.pkgManifestEco === eco ? ' selected' : ''}>${eco}</option>`)
              .join('')}
          </select>
        </div>
        <pre class="idew-code-pre">${escapeHtml(manifest)}</pre>

        <div class="idew-section-hdr"><span>Asset Color Catalog (.xcassets · Light / Dark / HC)</span><span>${cats.colors.length} sets</span></div>
        <table class="idew-table">
          <thead><tr><th>Color Set</th><th>L / D / HC</th><th>WCAG</th></tr></thead>
          <tbody>
            ${cats.colors
              .map(
                (c) => `<tr>
                  <td><strong>${escapeHtml(c.name)}</strong></td>
                  <td><span class="idew-swatch-pair"><span class="idew-swatch" style="background:${escapeHtml(c.lightHex)}" title="Light ${escapeHtml(c.lightHex)}"></span><span class="idew-swatch" style="background:${escapeHtml(c.darkHex)}" title="Dark ${escapeHtml(c.darkHex)}"></span><span class="idew-swatch" style="background:${escapeHtml(c.highContrastHex)}" title="HC ${escapeHtml(c.highContrastHex)}"></span></span></td>
                  <td><span class="idew-pill ${c.wcagPassAA ? 'is-ok' : 'is-warn'}">${c.wcagContrastLight}:1 ${c.wcagPassAA ? 'AA' : 'Low'}</span></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>

        <div class="idew-section-hdr"><span>String Catalog (.xcstrings · Multi-Locale Sync)</span><span class="idew-pill ${cats.overallTranslationPct === 100 ? 'is-ok' : 'is-warn'}">${cats.overallTranslationPct}% translated</span></div>
        <table class="idew-table">
          <thead><tr><th>Key</th><th>EN</th><th>ES (Click to Edit)</th><th>%</th></tr></thead>
          <tbody>
            ${cats.strings
              .slice(0, 10)
              .map(
                (st) => `<tr>
                  <td><code>${escapeHtml(st.key)}</code></td>
                  <td>${escapeHtml(st.translations.en || '—')}</td>
                  <td><input class="idew-input" style="padding:2px 5px;font-size:10.5px" data-str-key="${escapeHtml(st.key)}" data-str-loc="es" value="${escapeHtml(st.translations.es || '')}" placeholder="Add ES translation…" /></td>
                  <td>${st.completionPct}%</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-pkg-eco]').forEach((b) => {
        b.addEventListener('click', () => {
          this.pkgEcosystemFilter = (b.dataset.pkgEco as PackageEcosystem | 'all') || 'all';
          this.renderProfilerPanel();
        });
      });
      body.querySelector<HTMLSelectElement>('#idewManifestEcoSel')?.addEventListener('change', (ev) => {
        this.pkgManifestEco = (ev.target as HTMLSelectElement).value as PackageEcosystem;
        this.renderProfilerPanel();
      });
      body.querySelectorAll<HTMLButtonElement>('[data-pkg-toggle]').forEach((b) => {
        b.addEventListener('click', () => {
          const pkg = BUILTIN_PACKAGE_CATALOG.find((p) => p.id === b.dataset.pkgToggle);
          if (!pkg) return;
          if (this.installedPackages.some((x) => x.id === pkg.id)) {
            this.installedPackages = this.installedPackages.filter((x) => x.id !== pkg.id);
            showToast(`Removed package '${pkg.name}'`);
          } else {
            this.installedPackages.push({
              id: pkg.id,
              name: pkg.name,
              version: pkg.version,
              ecosystem: pkg.ecosystem,
              installedAt: Date.now(),
              proofVerified: pkg.proofVerified
            });
            showToast(`✓ Installed '${pkg.name}@${pkg.version}' (${pkg.ecosystem})`);
          }
          this.persist();
          this.renderProfilerPanel();
        });
      });
      body.querySelectorAll<HTMLInputElement>('[data-str-key]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const key = inp.dataset.strKey || '';
          const loc = inp.dataset.strLoc || 'es';
          const updated = syncStringCatalogToGraph(graph, key, loc, inp.value);
          this.applyGraphFn?.(updated, true);
          showToast(`✓ Synced String Catalog '${key}' [${loc.toUpperCase()}] to ResourceBundleNode`);
          this.renderProfilerPanel();
        });
      });
    } else {
      // Visual Studio Code Metrics & Xcode DocC Generator
      const report = computeSolutionCodeMetrics(this.state.solution);
      body.innerHTML = `
        <div class="idew-row">
          <button type="button" class="idew-btn is-primary" id="idewGenDocCBtn">📖 Generate Project DocC</button>
          <button type="button" class="idew-btn" id="idewDownloadDocCBtn">⬇ Download .md</button>
        </div>
        <div class="idew-kpi-grid">
          <div class="idew-kpi"><span class="idew-kpi-val">${report.avgMaintainability}/100</span><span class="idew-kpi-lbl">Maintainability Index</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:var(--signal-success)">${report.overallProofCoveragePct}%</span><span class="idew-kpi-lbl">Proof Coverage</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${report.totalCyclomaticComplexity}</span><span class="idew-kpi-lbl">Total Cyclomatic CC</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${report.totalModules}</span><span class="idew-kpi-lbl">Modules (${report.totalNodes}n)</span></div>
        </div>
        <div class="idew-section-hdr"><span>Per-Module Code &amp; Proof Metrics</span></div>
        <table class="idew-table">
          <thead><tr><th>Module</th><th>Nodes</th><th>CC</th><th>Proof %</th><th>MI</th></tr></thead>
          <tbody>
            ${report.modules
              .map(
                (m) => `<tr style="cursor:pointer" data-metrics-mod="${escapeHtml(m.moduleId)}">
                  <td><strong>${escapeHtml(m.moduleName)}</strong></td>
                  <td>${m.nodeCount}n / ${m.edgeCount}w</td>
                  <td>${m.cyclomaticComplexity}</td>
                  <td>${m.proofCoveragePct}%</td>
                  <td><span class="idew-pill ${m.rating === 'A' ? 'is-ok' : m.rating === 'B' ? 'is-focus' : 'is-warn'}">${m.maintainabilityIndex} (${m.rating})</span></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
        ${
          this.docCPreviewText
            ? `<div class="idew-section-hdr"><span>Generated DocC Specification Preview</span></div>
               <pre class="idew-code-pre" style="max-height:220px;overflow-y:auto">${escapeHtml(this.docCPreviewText)}</pre>`
            : ''
        }
      `;

      body.querySelectorAll<HTMLElement>('[data-metrics-mod]').forEach((row) => {
        row.addEventListener('click', () => this.jumpToModuleAndNode(row.dataset.metricsMod || ''));
      });
      body.querySelector('#idewGenDocCBtn')?.addEventListener('click', () => {
        if (!this.state) return;
        this.docCPreviewText = generateProjectDocC(this.state.solution);
        showToast('✓ Generated Project DocC Architecture & Proof Spec');
        this.renderProfilerPanel();
      });
      body.querySelector('#idewDownloadDocCBtn')?.addEventListener('click', () => {
        if (!this.state) return;
        const md = this.docCPreviewText || generateProjectDocC(this.state.solution);
        downloadFile(`${(this.state.solution.name || 'LeanUI').replace(/\s+/g, '-')}-DocC.md`, md, 'text/markdown');
        showToast('⬇ Downloaded Project DocC Markdown');
      });
    }
  }
}

export const ideWorkbenchController = new IdeWorkbenchController();
