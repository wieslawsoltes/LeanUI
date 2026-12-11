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
  APP_CAPABILITIES,
  BUILTIN_IDE_SNIPPETS,
  BUILTIN_PACKAGE_CATALOG,
  DEFAULT_BUILD_SCHEMES,
  DEFAULT_ENABLED_CAPABILITIES,
  DEFAULT_INSTALLED_PACKAGES,
  DEFAULT_PREVIEW_ENV_OVERRIDES,
  DEFAULT_PUBLISH_PROFILES,
  DEFAULT_RUN_DESTINATIONS,
  applyQuickRefactorToGraph,
  applySafeRenameSymbol,
  auditGraphCapabilities,
  buildCallHierarchy,
  buildMemoryOwnershipGraph,
  buildPeekDefinition,
  collectSolutionTasks,
  computeExecutionCoverage,
  computeQuickRefactorActions,
  computeSolutionCodeMetrics,
  createReleaseArchive,
  diffProfilerHeapSnapshots,
  escapeHtml,
  extractAssetAndStringCatalogs,
  findAllSymbolReferences,
  generatePackageManifestSnippet,
  generateProjectDocC,
  getAllModules,
  getRunDestination,
  indexSolutionSymbols,
  instantiateIdeSnippet,
  previewSafeRenameSymbol,
  profileSolutionGraph,
  replaceInWorkspace,
  runSolutionBuildPipeline,
  runSolutionTestNavigator,
  runStaticAnalyzer,
  searchWorkspace,
  syncStringCatalogToGraph,
  uid,
  type AnalyzerRuleId,
  type AnalyzerSeverity,
  type AppCapabilityId,
  type BuildPipelineReport,
  type BuildScheme,
  type IdeBookmark,
  type IdeCodeSnippet,
  type IdeWorkbenchSnapshot,
  type InstalledSolutionPackage,
  type PackageEcosystem,
  type PreviewEnvironmentOverrides,
  type ProfilerSnapshot,
  type PublishProfileId,
  type ReleaseArchiveRecord,
  type RunDestinationId,
  type TestNavigatorReport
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

export type NavigateSubTab = 'search' | 'symbols' | 'snippets' | 'tests' | 'bookmarks';
export type ProfilerSubTab = 'instruments' | 'schemes' | 'analyzer' | 'organizer' | 'packages' | 'metrics';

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
  private enabledCapabilities: AppCapabilityId[] = [...DEFAULT_ENABLED_CAPABILITIES];
  private analyzerRuleOverrides: Partial<Record<AnalyzerRuleId, AnalyzerSeverity>> = {};
  private archives: ReleaseArchiveRecord[] = [];
  private customSnippets: IdeCodeSnippet[] = [];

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

  // Round 2 ephemeral UI state (Jump Bar History, Peek, Coverage, Organizer, Snippets, Tests)
  private navHistory: Array<{ moduleId: string; nodeId?: string; label: string }> = [];
  private navHistoryIndex = -1;
  private isReplayingNavHistory = false;
  private coverageOverlayEnabled = false;
  private selectedPublishProfileId: PublishProfileId = 'pub_github_pages';
  private archiveVersionDraft = '1.0.0';
  private archiveBuildDraft = 1;
  private snippetFilter = '';
  private lastTestReport: TestNavigatorReport | null = null;
  private showFailedTestsOnly = false;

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
    if (this.state.solution.activeModuleId) {
      this.recordNavVisit(this.state.solution.activeModuleId, undefined, this.state.appTitle || 'ActiveModule');
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.getElementById('idewPeekCard')) {
        this.closePeekDefinition();
      }
    });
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
      previewEnv: { ...this.previewEnv },
      enabledCapabilities: [...this.enabledCapabilities],
      analyzerRuleOverrides: { ...this.analyzerRuleOverrides },
      archives: [...this.archives.slice(0, 20)],
      customSnippets: [...this.customSnippets]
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
    if (Array.isArray(snap.enabledCapabilities)) this.enabledCapabilities = snap.enabledCapabilities;
    if (snap.analyzerRuleOverrides && typeof snap.analyzerRuleOverrides === 'object') {
      this.analyzerRuleOverrides = { ...snap.analyzerRuleOverrides };
    }
    if (Array.isArray(snap.archives)) {
      this.archives = snap.archives;
      if (this.archives.length > 0) {
        this.archiveBuildDraft = Math.max(...this.archives.map((a) => a.buildNumber || 0)) + 1;
      }
    }
    if (Array.isArray(snap.customSnippets)) this.customSnippets = snap.customSnippets;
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

  public openSnippetsLibrary(): void {
    this.navTab = 'snippets';
    this.focusPanelFn?.('navigate');
    this.renderNavigatePanel();
  }

  public openTestNavigator(runImmediately = true): void {
    this.navTab = 'tests';
    if (runImmediately && this.state) {
      syncActiveSubProgramBack(this.state);
      syncActiveModuleToSolution(this.state);
      this.lastTestReport = runSolutionTestNavigator(this.state.solution, this.state.runtimeState);
    }
    this.focusPanelFn?.('navigate');
    this.renderNavigatePanel();
  }

  public openStaticAnalyzer(): void {
    this.profTab = 'analyzer';
    this.focusPanelFn?.('profiler');
    this.renderProfilerPanel();
  }

  public openOrganizer(): void {
    this.profTab = 'organizer';
    this.focusPanelFn?.('profiler');
    this.renderProfilerPanel();
  }

  public recordNavVisit(moduleId: string, nodeId?: string, label?: string): void {
    if (this.isReplayingNavHistory || !moduleId) return;
    const cur = this.navHistory[this.navHistoryIndex];
    if (cur && cur.moduleId === moduleId && cur.nodeId === nodeId) return;
    if (this.navHistoryIndex < this.navHistory.length - 1) {
      this.navHistory = this.navHistory.slice(0, this.navHistoryIndex + 1);
    }
    this.navHistory.push({ moduleId, nodeId, label: label || nodeId || moduleId });
    if (this.navHistory.length > 40) {
      this.navHistory.shift();
    }
    this.navHistoryIndex = this.navHistory.length - 1;
    this.renderJumpBar();
  }

  public navigateBack(): void {
    if (this.navHistoryIndex <= 0) {
      showToast('Already at the start of navigation history');
      return;
    }
    this.navHistoryIndex -= 1;
    const entry = this.navHistory[this.navHistoryIndex];
    this.isReplayingNavHistory = true;
    try {
      this.jumpToModuleAndNode(entry.moduleId, entry.nodeId, false);
    } finally {
      this.isReplayingNavHistory = false;
    }
    this.renderJumpBar();
  }

  public navigateForward(): void {
    if (this.navHistoryIndex < 0 || this.navHistoryIndex >= this.navHistory.length - 1) {
      showToast('Already at the latest navigation entry');
      return;
    }
    this.navHistoryIndex += 1;
    const entry = this.navHistory[this.navHistoryIndex];
    this.isReplayingNavHistory = true;
    try {
      this.jumpToModuleAndNode(entry.moduleId, entry.nodeId, false);
    } finally {
      this.isReplayingNavHistory = false;
    }
    this.renderJumpBar();
  }

  public toggleCanvasCoverageOverlay(force?: boolean): void {
    this.coverageOverlayEnabled = typeof force === 'boolean' ? force : !this.coverageOverlayEnabled;
    this.applyCanvasCoverageOverlay();
    this.renderJumpBar();
    this.renderProfilerPanel();
    showToast(
      this.coverageOverlayEnabled
        ? '🎨 Live Execution Coverage Overlay ON (Green = Covered, Amber = Uncovered)'
        : '🎨 Live Execution Coverage Overlay OFF'
    );
  }

  public applyCanvasCoverageOverlay(): void {
    const nodeEls = document.querySelectorAll<HTMLElement>('.graph-node[data-node-id]');
    if (!this.coverageOverlayEnabled || !this.state) {
      nodeEls.forEach((el) => el.classList.remove('cov-hit', 'cov-miss'));
      return;
    }
    const cov = computeExecutionCoverage(toRuntimeGraph(this.state), this.state.runtimeTrace);
    const byId = new Map(cov.entries.map((n) => [n.nodeId, n.covered]));
    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId || '';
      const hit = byId.get(id);
      el.classList.toggle('cov-hit', hit === true);
      el.classList.toggle('cov-miss', hit === false);
    });
  }

  public insertSnippetById(snippetId: string): void {
    if (!this.state) return;
    const all = [...BUILTIN_IDE_SNIPPETS, ...this.customSnippets];
    const snip = all.find((s) => s.id === snippetId);
    if (!snip) return;
    const graph = toRuntimeGraph(this.state);
    const maxX = graph.nodes.reduce((m, n) => Math.max(m, n.x), 80);
    const res = instantiateIdeSnippet(graph, snip, Math.min(maxX + 240, 1200), 140);
    this.applyGraphFn?.(res.graph, true);
    if (res.addedNodeIds[0]) {
      requestAnimationFrame(() => {
        this.callbacks?.focusNodeEverywhere(res.addedNodeIds[0], { pan: true, flashPreview: true });
      });
    }
    showToast(`🧩 Inserted snippet '${snip.title}' (+${res.addedNodeIds.length} nodes)`);
    this.renderAll();
  }

  public closePeekDefinition(): void {
    document.getElementById('idewPeekCard')?.remove();
  }

  public openPeekDefinition(nodeId?: string, anchorEl?: HTMLElement | null): void {
    if (!this.state) return;
    const graph = toRuntimeGraph(this.state);
    const targetId = nodeId || getPrimarySelectedNodeId(this.state) || graph.nodes[0]?.id;
    if (!targetId) {
      showToast('Select a node first to Peek Definition (Alt+F12)');
      return;
    }
    const activeMod = getAllModules(this.state.solution).find((e) => e.module.id === this.state?.solution.activeModuleId)?.module;
    const modName = activeMod?.name || this.state.appTitle || 'ActiveModule';
    const info = buildPeekDefinition(graph, targetId, modName);
    if (!info) {
      showToast('Could not resolve definition for selected symbol');
      return;
    }
    const targetNode = graph.nodes.find((n) => n.id === info.nodeId);
    const connectedNodes = graph.edges
      .filter((e) => e.fromNode === info.nodeId || e.toNode === info.nodeId)
      .map((e) => {
        const isOut = e.fromNode === info.nodeId;
        const otherId = isOut ? e.toNode : e.fromNode;
        const other = graph.nodes.find((n) => n.id === otherId);
        return other ? { dir: isOut ? '→' : '←', nodeId: other.id, name: other.name, via: `${e.fromPort}→${e.toPort}` } : null;
      })
      .filter((x): x is { dir: string; nodeId: string; name: string; via: string } => Boolean(x));

    this.closePeekDefinition();
    const card = document.createElement('div');
    card.id = 'idewPeekCard';
    card.className = 'idew-peek-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', `Peek Definition: ${info.name}`);

    const rect = anchorEl?.getBoundingClientRect();
    const w = 440;
    const h = 440;
    const rawLeft = rect ? rect.left - w + rect.width : Math.round((window.innerWidth - w) / 2);
    const rawTop = rect ? rect.bottom + 6 : 108;
    const left = Math.max(12, Math.min(window.innerWidth - w - 12, rawLeft));
    const top = Math.max(12, Math.min(window.innerHeight - h - 12, rawTop));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;

    card.innerHTML = `
      <div class="idew-peek-hdr">
        <div class="idew-peek-title">
          <span class="idew-peek-name">👁 Peek: ${escapeHtml(info.name)}</span>
          <span class="idew-peek-sub">${escapeHtml(info.kind)} · ${escapeHtml(info.moduleName)}${targetNode ? ` · @(${Math.round(targetNode.x)}, ${Math.round(targetNode.y)})` : ''}</span>
        </div>
        <div class="idew-row" style="flex-wrap:nowrap;gap:4px">
          <button type="button" class="idew-btn is-focus" id="idewPeekJumpBtn" title="Jump to Definition on Canvas">↗ Go to Def</button>
          <button type="button" class="idew-btn" id="idewPeekRefsBtn" title="Find All References (Shift+F12)">⑂ Refs</button>
          <button type="button" class="idew-btn" id="idewPeekCloseBtn" title="Close (Esc)">✕</button>
        </div>
      </div>
      <div class="idew-peek-body">
        <div class="idew-section-hdr"><span>Signature</span><span class="idew-pill">${escapeHtml(info.category)}</span></div>
        <pre class="idew-code-pre">${escapeHtml(info.luiExcerpt)}</pre>
        <div class="idew-section-hdr"><span>Formal Proof Obligation</span><span class="idew-pill is-ok">λ Lean 4</span></div>
        <div class="idew-item" style="cursor:default"><span>${escapeHtml(info.proofSummary)}</span></div>
        <div class="idew-section-hdr">
          <span>Connected Wires (${info.incomingWires.length} in · ${info.outgoingWires.length} out)</span>
          <span>Click chip to peek inline</span>
        </div>
        <div class="idew-row">
          ${
            connectedNodes.length > 0
              ? connectedNodes
                  .slice(0, 10)
                  .map(
                    (c) =>
                      `<button type="button" class="idew-btn" data-peek-next="${escapeHtml(c.nodeId)}">${c.dir} ${escapeHtml(c.name)} <span style="opacity:0.65">(${escapeHtml(c.via)})</span></button>`
                  )
                  .join('')
              : `<span style="font-size:11px;color:var(--text-muted)">No incoming or outgoing wires on this node.</span>`
          }
        </div>
      </div>
    `;

    document.body.appendChild(card);

    card.querySelector('#idewPeekCloseBtn')?.addEventListener('click', () => this.closePeekDefinition());
    card.querySelector('#idewPeekJumpBtn')?.addEventListener('click', () => {
      this.closePeekDefinition();
      this.jumpToModuleAndNode(this.state?.solution.activeModuleId || '', info.nodeId, true);
    });
    card.querySelector('#idewPeekRefsBtn')?.addEventListener('click', () => {
      this.closePeekDefinition();
      this.focusedSymbolName = info.name;
      this.focusedSymbolNodeId = info.nodeId;
      this.renameDraft = info.name;
      this.navTab = 'symbols';
      this.focusPanelFn?.('navigate');
      this.renderNavigatePanel();
    });
    card.querySelectorAll<HTMLButtonElement>('[data-peek-next]').forEach((b) => {
      b.addEventListener('click', () => {
        this.openPeekDefinition(b.dataset.peekNext || undefined, anchorEl);
      });
    });
  }

  public renderJumpBar(): void {
    const bar = document.getElementById('ideJumpBar');
    if (!bar || !this.state) return;

    const sol = this.state.solution;
    const allEntries = getAllModules(sol);
    const activeEntry = allEntries.find((e) => e.module.id === sol.activeModuleId) ?? allEntries[0];
    const projName = activeEntry?.project.name || 'AppProject';
    const modName = activeEntry?.module.name || this.state.appTitle || 'MainModule';
    const selId = getPrimarySelectedNodeId(this.state);
    const selNode = selId ? this.state.nodes.find((n) => n.id === selId) : null;
    const canBack = this.navHistoryIndex > 0;
    const canFwd = this.navHistoryIndex >= 0 && this.navHistoryIndex < this.navHistory.length - 1;

    bar.innerHTML = `
      <button type="button" class="idew-jump-nav" id="idewNavBackBtn" title="Navigate Back (Alt+←)"${canBack ? '' : ' disabled'}>←</button>
      <button type="button" class="idew-jump-nav" id="idewNavFwdBtn" title="Navigate Forward (Alt+→)"${canFwd ? '' : ' disabled'}>→</button>
      <span class="idew-jump-sep">|</span>
      <button type="button" class="idew-jump-seg" id="idewJumpSolBtn" title="Solution">${escapeHtml(sol.name || 'Solution')}</button>
      <span class="idew-jump-sep">›</span>
      <button type="button" class="idew-jump-seg" id="idewJumpProjBtn" title="Switch Project / Module">${escapeHtml(projName)} ▾</button>
      <span class="idew-jump-sep">›</span>
      <button type="button" class="idew-jump-seg" id="idewJumpModBtn" title="Switch Active Module">${escapeHtml(modName)} ▾</button>
      <span class="idew-jump-sep">›</span>
      <button type="button" class="idew-jump-seg is-current" id="idewJumpSymBtn" title="Jump to any Symbol in Module">${
        selNode ? `${escapeHtml(selNode.name)} (${escapeHtml(selNode.kind)})` : `All Symbols (${this.state.nodes.length})`
      } ▾</button>
      <span class="idew-jump-spacer"></span>
      <button type="button" class="idew-jump-action" id="idewJumpPeekBtn" title="Visual Studio Peek Definition (Alt+F12)">👁 Peek</button>
      <button type="button" class="idew-jump-action${this.coverageOverlayEnabled ? ' active' : ''}" id="idewJumpCovBtn" title="Toggle Live Execution Coverage Overlay on Canvas">🎨 Cov</button>
    `;

    bar.querySelector('#idewNavBackBtn')?.addEventListener('click', () => this.navigateBack());
    bar.querySelector('#idewNavFwdBtn')?.addEventListener('click', () => this.navigateForward());

    bar.querySelector('#idewJumpSolBtn')?.addEventListener('click', () => this.openSymbolNavigator('symbols'));

    const openModPicker = (anchor: HTMLElement) => {
      openAnchoredToolbarMenu(
        anchor,
        allEntries.map((entry) => ({
          id: `jm_${entry.module.id}`,
          label: `${entry.module.id === sol.activeModuleId ? '✓ ' : ''}${entry.project.name} / ${entry.module.name} (${entry.module.graph.nodes.length}n)`,
          onSelect: () => {
            this.jumpToModuleAndNode(entry.module.id, undefined, true);
          }
        })),
        'ide-jump-modules'
      );
    };
    bar.querySelector<HTMLElement>('#idewJumpProjBtn')?.addEventListener('click', (ev) =>
      openModPicker(ev.currentTarget as HTMLElement)
    );
    bar.querySelector<HTMLElement>('#idewJumpModBtn')?.addEventListener('click', (ev) =>
      openModPicker(ev.currentTarget as HTMLElement)
    );
    bar.querySelector<HTMLElement>('#idewJumpSymBtn')?.addEventListener('click', (ev) => {
      if (!this.state) return;
      const nodes = this.state.nodes.slice(0, 60);
      openAnchoredToolbarMenu(
        ev.currentTarget as HTMLElement,
        nodes.map((n) => ({
          id: `js_${n.id}`,
          label: `${n.id === selId ? '✓ ' : ''}${n.name}  [${n.kind}]`,
          onSelect: () => {
            this.jumpToModuleAndNode(sol.activeModuleId || '', n.id, true);
          }
        })),
        'ide-jump-symbols'
      );
    });
    bar.querySelector<HTMLElement>('#idewJumpPeekBtn')?.addEventListener('click', (ev) =>
      this.openPeekDefinition(undefined, ev.currentTarget as HTMLElement)
    );
    bar.querySelector('#idewJumpCovBtn')?.addEventListener('click', () => this.toggleCanvasCoverageOverlay());
  }

  public renderAll(): void {
    this.syncTopbarSchemePill();
    this.renderJumpBar();
    this.renderNavigatePanel();
    this.renderProfilerPanel();
    this.applyPreviewEnvironmentOverrides();
    this.applyCanvasCoverageOverlay();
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
        {
          id: 'open_analyzer',
          label: '🔬 Static Analyzer & Coverage',
          shortcut: 'Alt+⇧+A',
          onSelect: () => this.openStaticAnalyzer()
        },
        {
          id: 'open_organizer',
          label: '📦 Organizer (Archives & Capabilities)',
          shortcut: 'Alt+⇧+O',
          onSelect: () => this.openOrganizer()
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

  private jumpToModuleAndNode(moduleId: string, nodeId?: string, recordHistory = true): void {
    if (!this.state || !this.callbacks) return;
    if (moduleId && this.state.solution.activeModuleId !== moduleId) {
      this.callbacks.openModuleTab(moduleId);
    }
    if (recordHistory) {
      const targetMod = moduleId || this.state.solution.activeModuleId || 'active';
      const node = nodeId ? this.state.nodes.find((n) => n.id === nodeId) : null;
      this.recordNavVisit(targetMod, nodeId, node?.name || this.state.appTitle || targetMod);
    }
    if (nodeId) {
      requestAnimationFrame(() => {
        this.callbacks?.focusNodeEverywhere(nodeId, { pan: true, flashPreview: true });
        this.renderJumpBar();
      });
    } else {
      this.renderJumpBar();
    }
  }

  public renderNavigatePanel(): void {
    const host = document.getElementById('navigatePanelBody');
    if (!host || !this.state) return;

    const solution = this.state.solution;
    const tasks = collectSolutionTasks(solution);

    host.innerHTML = `
      <div class="idew-panel">
        <div class="idew-tabs" role="tablist" aria-label="Symbol Navigator, Search, Snippets and Tests">
          <button type="button" class="idew-tab${this.navTab === 'search' ? ' active' : ''}" data-nav-tab="search">🔍 Search</button>
          <button type="button" class="idew-tab${this.navTab === 'symbols' ? ' active' : ''}" data-nav-tab="symbols">⑂ Symbols</button>
          <button type="button" class="idew-tab${this.navTab === 'snippets' ? ' active' : ''}" data-nav-tab="snippets">🧩 Snippets</button>
          <button type="button" class="idew-tab${this.navTab === 'tests' ? ' active' : ''}" data-nav-tab="tests">✓ Tests</button>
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
    } else if (this.navTab === 'snippets') {
      // Xcode Library / Visual Studio Code Snippets (⇧⌘L)
      const allSnips = [...BUILTIN_IDE_SNIPPETS, ...this.customSnippets];
      const sq = this.snippetFilter.trim().toLowerCase();
      const filteredSnips = sq
        ? allSnips.filter(
            (s) =>
              s.title.toLowerCase().includes(sq) ||
              s.category.toLowerCase().includes(sq) ||
              s.shortcut.toLowerCase().includes(sq) ||
              s.description.toLowerCase().includes(sq)
          )
        : allSnips;

      body.innerHTML = `
        <div class="idew-row">
          <input id="idewSnipFilter" class="idew-input" type="search" value="${escapeHtml(this.snippetFilter)}" placeholder="Filter ${allSnips.length} verified Graph & .lui snippets (⇧⌘L)…" />
        </div>
        <div class="idew-section-hdr"><span>Verified Code &amp; Graph Snippets (${filteredSnips.length})</span><span>1-Click Undoable Insert</span></div>
        <div class="idew-list">
          ${filteredSnips
            .map(
              (s) => `
            <div class="idew-snippet-card">
              <div class="idew-row" style="justify-content:space-between;flex-wrap:nowrap">
                <div class="idew-item-main">
                  <span class="idew-item-title">${escapeHtml(s.title)}</span>
                  <span class="idew-item-sub">${escapeHtml(s.category)} · trigger: <code>${escapeHtml(s.shortcut)}</code> · +${s.nodesToAdd.length} nodes</span>
                </div>
                <button type="button" class="idew-btn is-focus" data-insert-snip="${escapeHtml(s.id)}">+ Insert</button>
              </div>
              <div style="font-size:11px;color:var(--text-secondary)">${escapeHtml(s.description)}</div>
              <pre class="idew-code-pre">${escapeHtml(s.luiPreview)}</pre>
            </div>`
            )
            .join('')}
        </div>
      `;

      const sf = body.querySelector<HTMLInputElement>('#idewSnipFilter');
      sf?.addEventListener('input', () => {
        this.snippetFilter = sf.value;
        const pos = sf.selectionStart ?? this.snippetFilter.length;
        this.renderNavigatePanel();
        const next = document.getElementById('idewSnipFilter') as HTMLInputElement | null;
        next?.focus();
        next?.setSelectionRange(pos, pos);
      });
      body.querySelectorAll<HTMLButtonElement>('[data-insert-snip]').forEach((b) => {
        b.addEventListener('click', () => this.insertSnippetById(b.dataset.insertSnip || ''));
      });
    } else if (this.navTab === 'tests') {
      // Xcode Test Navigator (⌘6) / Visual Studio Test Explorer
      if (!this.lastTestReport) {
        syncActiveSubProgramBack(this.state);
        syncActiveModuleToSolution(this.state);
        this.lastTestReport = runSolutionTestNavigator(this.state.solution, this.state.runtimeState);
      }
      const rep = this.lastTestReport;
      const shownItems = this.showFailedTestsOnly ? rep.items.filter((i) => i.status === 'failed') : rep.items;
      const passRate = rep.total > 0 ? Math.round((rep.passed / rep.total) * 100) : 100;

      body.innerHTML = `
        <div class="idew-row">
          <button type="button" class="idew-btn is-focus" id="idewRunAllTestsBtn">▶ Run All Proofs &amp; Tests</button>
          <button type="button" class="idew-btn${this.showFailedTestsOnly ? ' active' : ''}" id="idewFailedOnlyBtn">Failed Only (${rep.failed})</button>
        </div>
        <div class="idew-kpi-grid">
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:${rep.failed === 0 ? 'var(--signal-success)' : 'var(--signal-danger)'}">${passRate}%</span><span class="idew-kpi-lbl">Pass Rate</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:var(--signal-success)">${rep.passed}</span><span class="idew-kpi-lbl">Passed</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:${rep.failed > 0 ? 'var(--signal-danger)' : 'var(--text-primary)'}">${rep.failed}</span><span class="idew-kpi-lbl">Failed</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${rep.durationMs}ms</span><span class="idew-kpi-lbl">Duration</span></div>
        </div>
        <div class="idew-section-hdr"><span>Solution Test &amp; Invariant Diamonds (${shownItems.length})</span><span>Click to Jump</span></div>
        <div class="idew-list">
          ${
            shownItems.length === 0
              ? `<div style="font-size:11px;color:var(--signal-success);padding:6px 2px">${rep.total === 0 ? 'No invariant/theorem nodes in solution yet. Insert a Formal Proofs snippet to add one!' : '✓ Zero failing proofs or invariants!'}</div>`
              : shownItems
                  .map(
                    (t) => `<button type="button" class="idew-item" data-jump-mod="${escapeHtml(t.moduleId)}" data-jump-node="${escapeHtml(t.nodeId)}">
                      <div class="idew-item-main">
                        <span class="idew-item-title">${t.status === 'passed' ? '◆' : '◈'} ${escapeHtml(t.name)} <span style="font-weight:400;color:var(--text-muted)">(${escapeHtml(t.kind)})</span></span>
                        <span class="idew-item-sub">${escapeHtml(t.moduleName)} · ${escapeHtml(t.detail)}</span>
                      </div>
                      <span class="idew-pill ${t.status === 'passed' ? 'is-ok' : 'is-err'}">${t.status === 'passed' ? 'PASS' : 'FAIL'} · ${t.durationMs}ms</span>
                    </button>`
                  )
                  .join('')
          }
        </div>
      `;

      body.querySelector('#idewRunAllTestsBtn')?.addEventListener('click', () => {
        if (!this.state) return;
        syncActiveSubProgramBack(this.state);
        syncActiveModuleToSolution(this.state);
        this.lastTestReport = runSolutionTestNavigator(this.state.solution, this.state.runtimeState);
        showToast(
          this.lastTestReport.failed === 0
            ? `✓ Test Navigator: ${this.lastTestReport.passed}/${this.lastTestReport.total} passed (${this.lastTestReport.durationMs}ms)`
            : `✗ Test Navigator: ${this.lastTestReport.failed} failed out of ${this.lastTestReport.total}`
        );
        this.renderNavigatePanel();
      });
      body.querySelector('#idewFailedOnlyBtn')?.addEventListener('click', () => {
        this.showFailedTestsOnly = !this.showFailedTestsOnly;
        this.renderNavigatePanel();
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
        <div class="idew-tabs" role="tablist" aria-label="Instruments, Schemes, Analyzer, Organizer, Packages and Metrics">
          <button type="button" class="idew-tab${this.profTab === 'instruments' ? ' active' : ''}" data-prof-tab="instruments">📊 Instruments</button>
          <button type="button" class="idew-tab${this.profTab === 'schemes' ? ' active' : ''}" data-prof-tab="schemes">⚙ Schemes</button>
          <button type="button" class="idew-tab${this.profTab === 'analyzer' ? ' active' : ''}" data-prof-tab="analyzer">🔬 Analyzer</button>
          <button type="button" class="idew-tab${this.profTab === 'organizer' ? ' active' : ''}" data-prof-tab="organizer">📦 Organizer</button>
          <button type="button" class="idew-tab${this.profTab === 'packages' ? ' active' : ''}" data-prof-tab="packages">📚 Packages</button>
          <button type="button" class="idew-tab${this.profTab === 'metrics' ? ' active' : ''}" data-prof-tab="metrics">📐 Metrics</button>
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
    } else if (this.profTab === 'analyzer') {
      // Xcode Static Analyzer / VS Roslyn Ruleset (ANA001–ANA008) + Live Coverage + Memory Ownership Graph
      syncActiveSubProgramBack(this.state);
      syncActiveModuleToSolution(this.state);
      const analysis = runStaticAnalyzer(this.state.solution, graph, {
        ruleOverrides: this.analyzerRuleOverrides,
        enabledCapabilities: this.enabledCapabilities
      });
      const cov = computeExecutionCoverage(graph, this.state.runtimeTrace);
      const mem = buildMemoryOwnershipGraph(graph);

      body.innerHTML = `
        <div class="idew-row">
          <button type="button" class="idew-btn${this.coverageOverlayEnabled ? ' is-focus' : ' is-primary'}" id="idewToggleCovBtn">${
            this.coverageOverlayEnabled ? '🎨 Coverage Overlay: ON' : '🎨 Toggle Canvas Coverage Overlay'
          }</button>
          <button type="button" class="idew-btn" id="idewResetRulesBtn">↺ Reset Rules</button>
        </div>

        <div class="idew-kpi-grid">
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:${analysis.score >= 85 ? 'var(--signal-success)' : analysis.score >= 60 ? 'var(--signal-warning)' : 'var(--signal-danger)'}">${analysis.score}/100</span><span class="idew-kpi-lbl">Static Quality Score</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val">${analysis.errorCount}E · ${analysis.warningCount}W</span><span class="idew-kpi-lbl">Analyzer Findings (${analysis.totalFindings})</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:var(--signal-focus)">${cov.nodeCoveragePct}%</span><span class="idew-kpi-lbl">Node Coverage (${cov.coveredNodes}/${cov.totalNodes})</span></div>
          <div class="idew-kpi"><span class="idew-kpi-val" style="color:${mem.cycleCount === 0 ? 'var(--signal-success)' : 'var(--signal-warning)'}">${mem.cycleCount}</span><span class="idew-kpi-lbl">Ownership Cycles</span></div>
        </div>

        <div class="idew-section-hdr"><span>Live Coverage Breakdown</span><span>Action ${cov.actionCoveragePct}% · Invariant ${cov.invariantCoveragePct}%</span></div>
        <div class="idew-flame">
          <div class="idew-flame-row">
            <span>Node Execution</span>
            <div class="idew-bar-track"><div class="idew-bar-fill is-ok" style="left:0;width:${cov.nodeCoveragePct}%"></div></div>
            <span style="text-align:right;font-family:var(--font-mono,monospace)">${cov.nodeCoveragePct}%</span>
          </div>
          <div class="idew-flame-row">
            <span>Actions Fired</span>
            <div class="idew-bar-track"><div class="idew-bar-fill is-focus" style="left:0;width:${cov.actionCoveragePct}%"></div></div>
            <span style="text-align:right;font-family:var(--font-mono,monospace)">${cov.actionCoveragePct}%</span>
          </div>
          <div class="idew-flame-row">
            <span>Proof Invariants</span>
            <div class="idew-bar-track"><div class="idew-bar-fill is-ok" style="left:0;width:${cov.invariantCoveragePct}%"></div></div>
            <span style="text-align:right;font-family:var(--font-mono,monospace)">${cov.invariantCoveragePct}%</span>
          </div>
        </div>

        <div class="idew-section-hdr"><span>Analyzer Findings (${analysis.findings.length})</span><span>ANA001–ANA008</span></div>
        <div class="idew-list">
          ${
            analysis.findings.length === 0
              ? `<div style="font-size:11px;color:var(--signal-success);padding:4px 2px">✓ Zero static analyzer findings across your entire Solution!</div>`
              : analysis.findings
                  .slice(0, 18)
                  .map(
                    (f) => `<div class="idew-item" data-ana-jump-mod="${escapeHtml(f.moduleId)}" data-ana-jump-node="${escapeHtml(f.nodeId || '')}">
                      <div class="idew-item-main">
                        <span class="idew-item-title"><code>${escapeHtml(f.ruleId)}</code> ${escapeHtml(f.message)}</span>
                        <span class="idew-item-sub">${escapeHtml(f.moduleName)} · ${escapeHtml(f.suggestion)}</span>
                      </div>
                      <span class="idew-pill ${f.severity === 'error' ? 'is-err' : f.severity === 'warning' ? 'is-warn' : 'is-focus'}">${escapeHtml(f.severity.toUpperCase())}</span>
                      ${
                        f.ruleId === 'ANA003'
                          ? `<button type="button" class="idew-btn is-focus" data-ana-fix="ANA003" data-ana-node="${escapeHtml(f.nodeId || '')}">Fix</button>`
                          : f.ruleId === 'ANA007'
                            ? `<button type="button" class="idew-btn is-focus" data-ana-fix="ANA007">Grant</button>`
                            : ''
                      }
                    </div>`
                  )
                  .join('')
          }
        </div>

        <div class="idew-section-hdr"><span>Memory &amp; Dependency Ownership Matrix (Xcode Memory Graph)</span><span>${mem.orphanNodeIds.length} orphan(s)</span></div>
        ${
          mem.ownershipChains.length > 0
            ? `<table class="idew-table">
                 <thead><tr><th>State Owner</th><th>Mutators</th><th>Views</th><th>Invariants</th></tr></thead>
                 <tbody>
                   ${mem.ownershipChains
                     .slice(0, 10)
                     .map(
                       (c) => `<tr>
                         <td><strong>${escapeHtml(c.stateName)}</strong></td>
                         <td>${escapeHtml(c.mutators.join(', ') || '—')}</td>
                         <td>${escapeHtml(c.views.join(', ') || '—')}</td>
                         <td>${c.invariants.length > 0 ? `<span class="idew-pill is-ok">${escapeHtml(c.invariants.join(', '))}</span>` : `<span class="idew-pill is-warn">Unguarded</span>`}</td>
                       </tr>`
                     )
                     .join('')}
                 </tbody>
               </table>`
            : `<div style="font-size:11px;color:var(--text-muted)">Add State nodes to inspect reactive ownership chains.</div>`
        }

        <div class="idew-section-hdr"><span>Configurable Ruleset (.editorconfig / Roslyn)</span><span>8 Rules</span></div>
        <table class="idew-table">
          <thead><tr><th>Rule</th><th>Category</th><th>Severity</th></tr></thead>
          <tbody>
            ${analysis.rulesApplied
              .map(
                (r) => `<tr>
                  <td><strong>${escapeHtml(r.id)}</strong> ${escapeHtml(r.title)}</td>
                  <td>${escapeHtml(r.category)}</td>
                  <td>
                    <select class="idew-select" data-rule-sev="${escapeHtml(r.id)}">
                      ${(['error', 'warning', 'info', 'off'] as const)
                        .map((sv) => `<option value="${sv}"${r.effectiveSeverity === sv ? ' selected' : ''}>${sv}</option>`)
                        .join('')}
                    </select>
                  </td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      body.querySelector('#idewToggleCovBtn')?.addEventListener('click', () => this.toggleCanvasCoverageOverlay());
      body.querySelector('#idewResetRulesBtn')?.addEventListener('click', () => {
        this.analyzerRuleOverrides = {};
        this.persist();
        this.renderProfilerPanel();
        showToast('↺ Reset Static Analyzer ruleset to defaults');
      });
      body.querySelectorAll<HTMLSelectElement>('[data-rule-sev]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const id = sel.dataset.ruleSev as AnalyzerRuleId;
          this.analyzerRuleOverrides[id] = sel.value as AnalyzerSeverity;
          this.persist();
          this.renderProfilerPanel();
        });
      });
      body.querySelectorAll<HTMLElement>('[data-ana-jump-mod]').forEach((el) => {
        el.addEventListener('click', (ev) => {
          if ((ev.target as HTMLElement).closest('[data-ana-fix]')) return;
          this.jumpToModuleAndNode(el.dataset.anaJumpMod || '', el.dataset.anaJumpNode || undefined);
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-ana-fix]').forEach((b) => {
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (b.dataset.anaFix === 'ANA003') {
            const nodeId = b.dataset.anaNode || '';
            const acts = computeQuickRefactorActions(graph, nodeId ? [nodeId] : []);
            const guardAct = acts.find((a) => a.kind === 'add_safety_invariant');
            if (guardAct) {
              const res = applyQuickRefactorToGraph(graph, guardAct);
              this.applyGraphFn?.(res.graph, true);
              showToast(`✓ Auto-Fixed ANA003: ${res.summary}`);
              this.renderAll();
            }
          } else if (b.dataset.anaFix === 'ANA007') {
            const capAudit = auditGraphCapabilities(graph, this.enabledCapabilities);
            this.enabledCapabilities = [...new Set([...this.enabledCapabilities, ...capAudit.missingCapabilities])];
            this.persist();
            showToast(`✓ Granted ${capAudit.missingCapabilities.length} required entitlement(s)`);
            this.renderProfilerPanel();
          }
        });
      });
    } else if (this.profTab === 'organizer') {
      // Xcode Organizer (Release Archives, Signing & Capabilities) + Visual Studio Publish Profiles
      syncActiveSubProgramBack(this.state);
      syncActiveModuleToSolution(this.state);
      const capAudit = auditGraphCapabilities(graph, this.enabledCapabilities);
      const activeProfile =
        DEFAULT_PUBLISH_PROFILES.find((p) => p.id === this.selectedPublishProfileId) ?? DEFAULT_PUBLISH_PROFILES[0];

      body.innerHTML = `
        <div class="idew-section-hdr">
          <span>Signing &amp; Capabilities (Xcode Entitlements Audit)</span>
          <span class="idew-pill ${capAudit.compliant ? 'is-ok' : 'is-err'}">${capAudit.compliant ? '✓ Least-Privilege OK' : `${capAudit.missingCapabilities.length} Missing`}</span>
        </div>
        ${
          !capAudit.compliant
            ? `<div class="idew-row">
                 <button type="button" class="idew-btn is-focus" id="idewGrantMissingCapsBtn">+ Enable Missing (${escapeHtml(capAudit.missingCapabilities.join(', '))})</button>
               </div>`
            : ''
        }
        <div class="idew-list">
          ${APP_CAPABILITIES.map((cap) => {
            const isEnabled = this.enabledCapabilities.includes(cap.id);
            const isReq = capAudit.requiredByGraph.includes(cap.id);
            const isExcess = capAudit.excessCapabilities.includes(cap.id);
            return `<div class="idew-check-row">
              <label class="idew-check-label">
                <input type="checkbox" data-cap-toggle="${escapeHtml(cap.id)}"${isEnabled ? ' checked' : ''} />
                <div class="idew-item-main">
                  <span class="idew-item-title">${escapeHtml(cap.label)} <span style="font-weight:400;color:var(--text-muted)">(${escapeHtml(cap.platformEntitlement)})</span></span>
                  <span class="idew-item-sub">${escapeHtml(cap.description)}</span>
                </div>
              </label>
              <span class="idew-pill ${isReq && !isEnabled ? 'is-err' : isReq ? 'is-ok' : isExcess ? 'is-warn' : ''}">${
                isReq && !isEnabled ? 'REQUIRED' : isReq ? 'USED' : isExcess ? 'EXCESS' : cap.risk.toUpperCase()
              }</span>
            </div>`;
          }).join('')}
        </div>

        <div class="idew-section-hdr"><span>Visual Studio Publish Profile &amp; Release Archive</span><span>${this.archives.length} archive(s)</span></div>
        <div class="idew-row">
          <select id="idewPubProfileSel" class="idew-select" style="flex:1 1 180px" aria-label="Publish Profile">
            ${DEFAULT_PUBLISH_PROFILES.map(
              (p) => `<option value="${escapeHtml(p.id)}"${p.id === activeProfile.id ? ' selected' : ''}>${escapeHtml(p.channel)}: ${escapeHtml(p.name)} (${escapeHtml(p.artifactFormat)})</option>`
            ).join('')}
          </select>
        </div>
        <div style="font-size:11px;color:var(--text-muted)">${escapeHtml(activeProfile.description)} · Signing: <strong>${activeProfile.requiresSigning ? 'Required' : 'Optional'}</strong></div>
        <div class="idew-row">
          <input id="idewArcVerInp" class="idew-input" style="max-width:96px" value="${escapeHtml(this.archiveVersionDraft)}" placeholder="1.0.0" title="Semantic Version" />
          <input id="idewArcBuildInp" class="idew-input" style="max-width:74px" type="number" min="1" value="${this.archiveBuildDraft}" title="Build Number" />
          <button type="button" class="idew-btn is-focus" id="idewCreateArchiveBtn">📦 Archive Build</button>
        </div>

        <div class="idew-section-hdr"><span>Release Archives History</span><span>SHA-Verified</span></div>
        <div class="idew-list">
          ${
            this.archives.length === 0
              ? `<div style="font-size:11px;color:var(--text-muted)">No release archives yet. Click <strong>📦 Archive Build</strong> to snapshot a signed, proof-verified build with Release Notes.</div>`
              : this.archives
                  .map(
                    (a) => `<div class="idew-item" style="cursor:default">
                      <div class="idew-item-main">
                        <span class="idew-item-title">v${escapeHtml(a.version)} (#${a.buildNumber}) · ${escapeHtml(a.profileName)}</span>
                        <span class="idew-item-sub">sha:${escapeHtml(a.contentHash)} · ${a.nodeCount}n · ${a.proofObligations} proofs · Score ${a.analyzerScore}/100</span>
                      </div>
                      <span class="idew-pill ${a.status === 'verified' ? 'is-ok' : 'is-warn'}">${a.status === 'verified' ? 'λ VERIFIED' : 'WARN'}</span>
                      <button type="button" class="idew-btn" data-dl-arc-md="${escapeHtml(a.id)}" title="Download Release Notes (.md)">⬇ .md</button>
                      <button type="button" class="idew-btn" data-dl-arc-json="${escapeHtml(a.id)}" title="Download Archive Manifest (.json)">⬇ .json</button>
                    </div>`
                  )
                  .join('')
          }
        </div>
      `;

      body.querySelector('#idewGrantMissingCapsBtn')?.addEventListener('click', () => {
        this.enabledCapabilities = [...new Set([...this.enabledCapabilities, ...capAudit.missingCapabilities])];
        this.persist();
        showToast(`✓ Enabled ${capAudit.missingCapabilities.length} required capability(ies)`);
        this.renderProfilerPanel();
      });
      body.querySelectorAll<HTMLInputElement>('[data-cap-toggle]').forEach((chk) => {
        chk.addEventListener('change', () => {
          const capId = chk.dataset.capToggle as AppCapabilityId;
          if (chk.checked) {
            this.enabledCapabilities = [...new Set([...this.enabledCapabilities, capId])];
          } else {
            this.enabledCapabilities = this.enabledCapabilities.filter((c) => c !== capId);
          }
          this.persist();
          this.renderProfilerPanel();
        });
      });
      body.querySelector<HTMLSelectElement>('#idewPubProfileSel')?.addEventListener('change', (ev) => {
        this.selectedPublishProfileId = (ev.target as HTMLSelectElement).value as PublishProfileId;
        this.renderProfilerPanel();
      });
      body.querySelector<HTMLInputElement>('#idewArcVerInp')?.addEventListener('input', (ev) => {
        this.archiveVersionDraft = (ev.target as HTMLInputElement).value;
      });
      body.querySelector<HTMLInputElement>('#idewArcBuildInp')?.addEventListener('input', (ev) => {
        this.archiveBuildDraft = Math.max(1, Number((ev.target as HTMLInputElement).value) || 1);
      });
      body.querySelector('#idewCreateArchiveBtn')?.addEventListener('click', () => {
        if (!this.state) return;
        const arc = createReleaseArchive({
          solution: this.state.solution,
          activeGraph: graph,
          profileId: this.selectedPublishProfileId,
          version: this.archiveVersionDraft.trim() || '1.0.0',
          buildNumber: this.archiveBuildDraft,
          enabledCapabilities: this.enabledCapabilities
        });
        this.archives.unshift(arc);
        this.archiveBuildDraft += 1;
        this.persist();
        showToast(`📦 Archived v${arc.version} (#${arc.buildNumber}) · sha:${arc.contentHash}`);
        this.renderProfilerPanel();
      });
      body.querySelectorAll<HTMLButtonElement>('[data-dl-arc-md]').forEach((b) => {
        b.addEventListener('click', () => {
          const arc = this.archives.find((x) => x.id === b.dataset.dlArcMd);
          if (!arc) return;
          downloadFile(`${arc.solutionName.replace(/\s+/g, '-')}-v${arc.version}-b${arc.buildNumber}-notes.md`, arc.releaseNotes, 'text/markdown');
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-dl-arc-json]').forEach((b) => {
        b.addEventListener('click', () => {
          const arc = this.archives.find((x) => x.id === b.dataset.dlArcJson);
          if (!arc) return;
          downloadFile(`${arc.solutionName.replace(/\s+/g, '-')}-v${arc.version}-b${arc.buildNumber}.archive.json`, JSON.stringify(arc, null, 2), 'application/json');
        });
      });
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
