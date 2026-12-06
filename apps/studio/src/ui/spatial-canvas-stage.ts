import {
  CODEGEN_CATEGORY_META,
  defaultCodegenRegistry,
  generateSolutionLakefile
} from '@leanui/codegen';
import {
  ALL_SPATIAL_CARD_KINDS,
  ALL_SPATIAL_MODULE_KINDS,
  ExprEngine,
  SPATIAL_CARD_DEFAULT_SIZES,
  SPATIAL_CARD_KIND_META,
  SPATIAL_LINK_META,
  SPATIAL_PANEL_META,
  SpatialGridIndex,
  addSpatialCanvasToSolution,
  appendSyntheticStressCards,
  applyActionToState,
  autoOrganizeSpatialCanvas,
  cloneGraph,
  computeSemanticNeighborhood,
  computeSpatialSemanticLinks,
  createDefaultSpatialCanvasFilter,
  deleteSpatialCanvasFromSolution,
  duplicateSpatialCanvasInSolution,
  escapeHtml,
  evaluateFullEnv,
  filterSpatialCanvasCards,
  findModuleInSolution,
  findSpatialCanvasInSolution,
  generateSpatialCanvasForSolution,
  getAllModules,
  getCollectionSchemas,
  getNodesByKind,
  getSolutionGraphIndex,
  renameSpatialCanvasInSolution,
  resolveModuleGraph,
  uid,
  type LeanUIModule,
  type ModuleKind,
  type SpatialCanvasCard,
  type SpatialCanvasCardKind,
  type SpatialCanvasDocument,
  type SpatialCanvasFilterState,
  type SpatialCanvasLayoutMode,
  type SpatialCanvasLink,
  type SpatialCanvasLinkKind,
  type SpatialCanvasPanelKind,
  type SpecGraph
} from '@leanui/core';
import {
  jumpToRuntimeTrace,
  recordRuntimeStep,
  stopRuntimeReplay,
  syncRuntimeStateSchema,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { attachUniversalPanGestures, classifyWheelAction, isGlobalSpacePanHeld } from './canvas-pan-zoom.js';
import {
  ALL_CODE_TARGETS,
  buildCategorizedCodeTargetMenuEntries,
  buildCodeTargetFilterTabs,
  buildGroupedTargetSelectOptionsHtml,
  getCodeTargetMeta,
  getCodeTargetOptions,
  toRegistryTargetId
} from './code-panels.js';
import { showStudioContextMenu, type StudioContextMenuEntry } from './context-menu.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import { renderIcon } from './icons.js';
import {
  evaluateModuleSummary,
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi
} from './module-live-renderer.js';
import { openSpatialCanvasWizardModal } from './spatial-canvas-wizard.js';
import { saveSolutionToBrowser, scheduleSolutionAutoSave } from './solution-store.js';
import type { CodeTarget } from './source-map.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

/* =========================================================================
 * HIGH-SPEED SYNTAX TOKENIZER & MINI-GRAPH CACHE (ZERO-ALLOC PER FRAME)
 * ========================================================================= */

interface FastCodeLineToken {
  text: string;
  color: string;
}

interface CachedCodeArtifact {
  key: string;
  fileName: string;
  code: string;
  lines: string[];
  /** Pre-tokenized fast runs for first 48 lines (for ultra-fast Canvas2D LOD 1/2 text rendering). */
  previewRuns: FastCodeLineToken[][];
}

interface CachedMiniGraph {
  key: string;
  nodes: Array<{ nx: number; ny: number; nw: number; nh: number; color: string; label: string; kind: string }>;
  edges: Array<{ fx: number; fy: number; tx: number; ty: number }>;
  nodeCount: number;
  edgeCount: number;
  stateCount: number;
  actionCount: number;
  viewCount: number;
  invariantCount: number;
}

const CODE_KEYWORDS = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'class', 'interface', 'type',
  'struct', 'enum', 'impl', 'fn', 'pub', 'use', 'mod', 'match', 'def', 'theorem', 'structure', 'inductive',
  'namespace', 'where', 'public', 'private', 'void', 'async', 'await', 'if', 'else', 'for', 'while', 'switch',
  'case', 'using', 'package', 'module', 'begin', 'end', 'procedure', 'program', 'section', 'division', 'widget',
  'state', 'computed', 'action', 'view', 'override', 'final', 'val', 'fun', 'component', 'template', 'script'
]);

function tokenizeFastLine(line: string, isDark: boolean): FastCodeLineToken[] {
  const trimmed = line.trimStart();
  const commentCol = isDark ? '#64748b' : '#94a3b8';
  const kwCol = isDark ? '#c084fc' : '#7c3aed';
  const strCol = isDark ? '#34d399' : '#059669';
  const numCol = isDark ? '#fbbf24' : '#d97706';
  const tagCol = isDark ? '#38bdf8' : '#0284c7';
  const baseCol = isDark ? '#cbd5e1' : '#334155';

  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('--') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith("'") ||
    trimmed.startsWith(';')
  ) {
    return [{ text: line.slice(0, 76), color: commentCol }];
  }

  const slice = line.slice(0, 76);
  const out: FastCodeLineToken[] = [];
  const regex = /("[^"]*"|'[^']*'|`[^`]*`|<\/?[A-Za-z][\w:-]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][\w]*\b|[^\s"'\w`<]+|\s+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(slice)) !== null) {
    const tok = m[0];
    let color = baseCol;
    if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) color = strCol;
    else if (tok.startsWith('<')) color = tagCol;
    else if (/^\d/.test(tok)) color = numCol;
    else if (CODE_KEYWORDS.has(tok.toLowerCase())) color = kwCol;
    out.push({ text: tok, color });
  }
  return out.length > 0 ? out : [{ text: slice, color: baseCol }];
}

function colorForNodeKind(kind: string): string {
  if (kind === 'state' || kind === 'collection' || kind === 'datasource') return '#06b6d4';
  if (kind === 'computed' || kind === 'predicate' || kind === 'lean_def') return '#8b5cf6';
  if (kind === 'action' || kind === 'effect' || kind === 'state_machine') return '#f59e0b';
  if (kind === 'invariant' || kind === 'proof_rule' || kind === 'lean_theorem') return '#10b981';
  if (kind === 'module_ref' || kind === 'subprogram') return '#ec4899';
  return '#3b82f6';
}

const MAX_ACTIVE_DOM_CARDS = 12;
const VIRTUAL_CODE_LINE_HEIGHT = 17;

const SEMANTIC_LOD_NAMES = ['Macro', 'Overview', 'Detail', 'Interactive'] as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Hysteresis-stabilized semantic zoom LOD selector:
 * prevents flickering/thrashing when zooming smoothly across boundaries.
 */
function computeSemanticLodWithHysteresis(zoom: number, prevLod: 0 | 1 | 2 | 3): 0 | 1 | 2 | 3 {
  if (prevLod === 0) {
    if (zoom >= 0.86) return 3;
    if (zoom >= 0.5) return 2;
    if (zoom >= 0.24) return 1;
    return 0;
  }
  if (prevLod === 1) {
    if (zoom < 0.19) return 0;
    if (zoom >= 0.86) return 3;
    if (zoom >= 0.5) return 2;
    return 1;
  }
  if (prevLod === 2) {
    if (zoom < 0.19) return 0;
    if (zoom < 0.44) return 1;
    if (zoom >= 0.86) return 3;
    return 2;
  }
  // prevLod === 3
  if (zoom < 0.19) return 0;
  if (zoom < 0.44) return 1;
  if (zoom < 0.76) return 2;
  return 3;
}

interface SpatialUndoSnapshot {
  cards: SpatialCanvasCard[];
  links: SpatialCanvasLink[];
  layoutMode: SpatialCanvasLayoutMode;
}

class SpatialCanvasController {
  private host: HTMLElement | null = null;
  private viewportEl: HTMLElement | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private domLayerEl: HTMLElement | null = null;
  private minimapEl: HTMLCanvasElement | null = null;

  private panX = 48;
  private panY = 48;
  private zoom = 0.72;
  private toolMode: 'select' | 'pan' | 'link' = 'select';
  private showFilters = false;
  private showMinimap = true;
  private snapGrid = true;

  private selectedCardIds = new Set<string>();
  private focusedCardId: string | null = null;
  private hoveredCardId: string | null = null;
  private linkSourceCardId: string | null = null;

  private spatialIndex = new SpatialGridIndex<SpatialCanvasCard>(640);
  private indexVersion = '';
  private cachedLinks: SpatialCanvasLink[] = [];
  private cachedLinksKey = '';
  private cachedFilterEval = filterSpatialCanvasCards([], createDefaultSpatialCanvasFilter());

  private codeCache = new Map<string, CachedCodeArtifact>();
  private miniGraphCache = new Map<string, CachedMiniGraph>();
  private mountedDomCards = new Map<string, { el: HTMLElement; sig: string }>();

  private minimapCacheCanvas: HTMLCanvasElement | null = null;
  private minimapCacheKey = '';
  private minimapBounds: { minX: number; minY: number; scale: number; ox: number; oy: number } | null = null;

  private draggingCards: {
    startClientX: number;
    startClientY: number;
    origins: Map<string, { x: number; y: number }>;
    moved: boolean;
  } | null = null;

  private resizingCard: {
    cardId: string;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
  } | null = null;

  private marquee: {
    startWorldX: number;
    startWorldY: number;
    curWorldX: number;
    curWorldY: number;
    additive: boolean;
  } | null = null;

  private snapGuides: { x?: number; y?: number } = {};
  private activeTouchPointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartZoom = 1;
  private pinchMidX = 0;
  private pinchMidY = 0;
  private singleTouchPan: { pointerId: number; lastX: number; lastY: number } | null = null;

  private isGestureActive = false;
  private gestureIdleTimer: number | null = null;
  private rafId = 0;
  private lastRafTimestamp = 0;
  private lastFrameMs = 16;
  private visibleCountLastFrame = 0;
  private currentLod: 0 | 1 | 2 | 3 = 2;

  /** Smooth cursor-anchored spring target for wheel/trackpad zoom (zero pixel drift under pointer). */
  private wheelZoomTarget: {
    zoom: number;
    anchorVx: number;
    anchorVy: number;
    anchorWorldX: number;
    anchorWorldY: number;
  } | null = null;
  /** While actively wheel-zooming, prevent newly mounted DOM cards from hijacking wheel events mid-gesture. */
  private wheelZoomLockUntil = 0;
  /** Smooth cubic ease-out camera transition in world-center + log-zoom space (zero sideways drift, cancelled immediately on user input). */
  private cameraAnim: {
    startCx: number;
    startCy: number;
    startZoom: number;
    endCx: number;
    endCy: number;
    endPanX: number;
    endPanY: number;
    endZoom: number;
    vw: number;
    vh: number;
    startMs: number;
    durationMs: number;
  } | null = null;

  private undoPast: SpatialUndoSnapshot[] = [];
  private undoFuture: SpatialUndoSnapshot[] = [];

  private lastSolutionId = '';
  private lastCanvasId = '';
  private state: StudioState | null = null;
  private callbacks: StudioCallbacks | null = null;
  private shellMounted = false;
  private globalListenersBound = false;

  /* -------------------------------------------------------------------------
   * DOCUMENT MANAGEMENT & PERSISTENCE
   * ----------------------------------------------------------------------- */

  public ensureActiveCanvas(state: StudioState): SpatialCanvasDocument {
    const sln = state.solution;
    if (this.lastSolutionId !== sln.id) {
      this.lastSolutionId = sln.id;
      this.selectedCardIds.clear();
      this.focusedCardId = null;
      this.hoveredCardId = null;
      this.linkSourceCardId = null;
      this.undoPast = [];
      this.undoFuture = [];
      this.codeCache.clear();
      this.miniGraphCache.clear();
      this.clearMountedDomCards();
      this.indexVersion = '';
      this.cachedLinksKey = '';
      this.minimapCacheKey = '';
      state.activeSpatialCanvasId = sln.canvases?.[0]?.id || '';
    }

    if (!sln.canvases || sln.canvases.length === 0) {
      const auto = generateSpatialCanvasForSolution(sln, {
        name: `${sln.name}Overview`,
        description: 'Auto-organized spatial architecture canvas with live graphs, previews, codegen & tools',
        includeAllProjects: true,
        layoutMode: 'mvvm_pipeline',
        includeGraphs: true,
        includePreviews: true,
        codeTargets: ['lean', 'tsx'],
        resolveCodeTargetLabel: (t) => getCodeTargetMeta(t).shortLabel,
        panels: ['debug', 'monitor', 'proofs'],
        maxModules: 14,
        autoLink: true
      });
      addSpatialCanvasToSolution(sln, auto);
      state.activeSpatialCanvasId = auto.id;
      scheduleSolutionAutoSave(sln);
    }

    let canvas = findSpatialCanvasInSolution(sln, state.activeSpatialCanvasId);
    if (!canvas) {
      canvas = sln.canvases![0];
      state.activeSpatialCanvasId = canvas.id;
    }

    if (this.lastCanvasId !== canvas.id) {
      this.cancelCameraMotion();
      this.lastCanvasId = canvas.id;
      this.selectedCardIds.clear();
      this.focusedCardId = null;
      this.linkSourceCardId = null;
      this.undoPast = [];
      this.undoFuture = [];
      this.clearMountedDomCards();
      this.indexVersion = '';
      this.cachedLinksKey = '';
      this.minimapCacheKey = '';
      if (canvas.viewport) {
        this.panX = canvas.viewport.panX;
        this.panY = canvas.viewport.panY;
        this.zoom = canvas.viewport.zoom;
      } else {
        this.panX = 48;
        this.panY = 48;
        this.zoom = 0.68;
      }
      this.currentLod = computeSemanticLodWithHysteresis(this.zoom, 2);
    }

    return canvas;
  }

  private getFilterState(canvas: SpatialCanvasDocument): SpatialCanvasFilterState {
    const def = createDefaultSpatialCanvasFilter();
    return {
      ...def,
      ...(canvas.filters || {})
    };
  }

  private updateFilterState(canvas: SpatialCanvasDocument, patch: Partial<SpatialCanvasFilterState>): void {
    canvas.filters = { ...this.getFilterState(canvas), ...patch };
    canvas.updatedAt = new Date().toISOString();
    this.indexVersion = '';
    this.minimapCacheKey = '';
    if (this.state) scheduleSolutionAutoSave(this.state.solution);
    this.syncToolbarAndFilterUI();
    this.requestFrame(true);
  }

  private pushUndo(canvas: SpatialCanvasDocument): void {
    this.undoPast.push({
      cards: cloneGraph(canvas.cards),
      links: cloneGraph(canvas.links),
      layoutMode: canvas.layoutMode
    });
    if (this.undoPast.length > 40) this.undoPast.shift();
    this.undoFuture = [];
  }

  private performUndo(): void {
    if (!this.state || this.undoPast.length === 0) return;
    const canvas = this.ensureActiveCanvas(this.state);
    this.undoFuture.push({
      cards: cloneGraph(canvas.cards),
      links: cloneGraph(canvas.links),
      layoutMode: canvas.layoutMode
    });
    const prev = this.undoPast.pop()!;
    canvas.cards = prev.cards;
    canvas.links = prev.links;
    canvas.layoutMode = prev.layoutMode;
    this.markCanvasMutated(canvas);
    showToast('Undid canvas edit');
  }

  private performRedo(): void {
    if (!this.state || this.undoFuture.length === 0) return;
    const canvas = this.ensureActiveCanvas(this.state);
    this.undoPast.push({
      cards: cloneGraph(canvas.cards),
      links: cloneGraph(canvas.links),
      layoutMode: canvas.layoutMode
    });
    const next = this.undoFuture.pop()!;
    canvas.cards = next.cards;
    canvas.links = next.links;
    canvas.layoutMode = next.layoutMode;
    this.markCanvasMutated(canvas);
    showToast('Redid canvas edit');
  }

  private markCanvasMutated(canvas: SpatialCanvasDocument): void {
    canvas.updatedAt = new Date().toISOString();
    this.indexVersion = '';
    this.cachedLinksKey = '';
    this.minimapCacheKey = '';
    if (this.state) {
      scheduleSolutionAutoSave(this.state.solution);
      this.callbacks?.refreshSolutionExplorer?.();
    }
    this.syncToolbarAndFilterUI();
    this.syncSemanticHud();
    this.requestFrame(true);
  }

  private persistViewport(canvas: SpatialCanvasDocument): void {
    canvas.viewport = {
      panX: Math.round(this.panX),
      panY: Math.round(this.panY),
      zoom: Number(this.zoom.toFixed(4))
    };
  }

  /* -------------------------------------------------------------------------
   * PUBLIC ENTRYPOINT & DROP RECEIVERS
   * ----------------------------------------------------------------------- */

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.state = state;
    this.callbacks = callbacks;
    const host = getRequiredEl('spatialCanvasStage');
    this.host = host;

    const canvas = this.ensureActiveCanvas(state);
    if (!this.shellMounted || !host.querySelector('#scViewport')) {
      this.mountShell(host);
    }

    this.syncToolbarAndFilterUI();
    this.syncSemanticHud();
    this.invalidateCachesAndRebuildIndex(canvas, state);
    this.requestFrame(true);
  }

  public invalidateModuleCaches(moduleId?: string): void {
    if (!moduleId) {
      this.codeCache.clear();
      this.miniGraphCache.clear();
    } else {
      for (const k of this.codeCache.keys()) {
        if (k.startsWith(`${moduleId}:`)) this.codeCache.delete(k);
      }
      this.miniGraphCache.delete(moduleId);
    }
    if (this.state && this.state.centerStageMode === 'spatial_canvas') {
      this.syncMountedDomCards(true);
      this.requestFrame(true);
    }
  }

  public dropModuleAtClient(state: StudioState, callbacks: StudioCallbacks, moduleId: string, clientX: number, clientY: number): void {
    this.state = state;
    this.callbacks = callbacks;
    const canvas = this.ensureActiveCanvas(state);
    const found = findModuleInSolution(state.solution, moduleId);
    if (!found) return;
    const pt = this.clientToWorld(clientX, clientY);
    this.pushUndo(canvas);
    const def = SPATIAL_CARD_DEFAULT_SIZES.graph;
    const card: SpatialCanvasCard = {
      id: uid('sc_g'),
      kind: 'graph',
      title: found.module.name,
      subtitle: `${found.project.name} · ${found.module.folder}`,
      x: Math.round(pt.x - def.width / 2),
      y: Math.round(pt.y - def.height / 2),
      ...def,
      zIndex: this.nextZIndex(canvas),
      color: found.project.color,
      projectId: found.project.id,
      moduleId: found.module.id,
      moduleKind: found.module.kind,
      tags: [...found.module.tags]
    };
    canvas.cards.push(card);
    this.selectedCardIds = new Set([card.id]);
    this.focusedCardId = card.id;
    this.markCanvasMutated(canvas);
    showToast(`Added '${found.module.name}' to ${canvas.name}`);
  }

  public dropModulesBatchAtClient(
    state: StudioState,
    callbacks: StudioCallbacks,
    moduleIds: string[],
    clientX: number,
    clientY: number,
    batchLabel: string
  ): void {
    this.state = state;
    this.callbacks = callbacks;
    const canvas = this.ensureActiveCanvas(state);
    const pt = this.clientToWorld(clientX, clientY);
    const idx = getSolutionGraphIndex(state.solution);
    const entries = moduleIds
      .map((id) => idx.moduleById.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .slice(0, 32);
    if (entries.length === 0) return;
    this.pushUndo(canvas);
    const cols = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(entries.length))));
    const def = SPATIAL_CARD_DEFAULT_SIZES.graph;
    let z = this.nextZIndex(canvas);
    const addedIds: string[] = [];
    entries.forEach(({ project, module }, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const card: SpatialCanvasCard = {
        id: uid('sc_g'),
        kind: 'graph',
        title: module.name,
        subtitle: `${project.name} · ${module.folder}`,
        x: Math.round(pt.x + col * (def.width + 32)),
        y: Math.round(pt.y + row * (def.height + 28)),
        ...def,
        zIndex: z++,
        color: project.color,
        projectId: project.id,
        moduleId: module.id,
        moduleKind: module.kind,
        tags: [...module.tags]
      };
      canvas.cards.push(card);
      addedIds.push(card.id);
    });
    this.selectedCardIds = new Set(addedIds);
    this.markCanvasMutated(canvas);
    showToast(`Added ${addedIds.length} module(s) from ${batchLabel}`);
  }

  /* -------------------------------------------------------------------------
   * SHELL MOUNTING & TOOLBAR WIRING
   * ----------------------------------------------------------------------- */

  private mountShell(host: HTMLElement): void {
    this.shellMounted = true;
    host.innerHTML = `
      <div class="sc-shell" id="scShell">
        <div class="sc-toolbar" id="scToolbar" role="toolbar" aria-label="Infinite Spatial Canvas toolbar">
          <div class="sc-tb-group sc-tb-primary">
            <select id="scCanvasSelect" class="sc-select" title="Switch saved Spatial Canvas" aria-label="Active Spatial Canvas"></select>
            <button type="button" class="sc-btn sc-btn-accent" id="scWizardBtn" title="Create a new Infinite Canvas for a project or solution with selected codegen targets">✦ Wizard</button>
            <button type="button" class="sc-btn" id="scAddBtn" aria-haspopup="menu" title="Add module graph, live preview, generated code (45 targets), studio panel, group or note">+ Add ▾</button>
            <button type="button" class="sc-btn" id="scLayoutBtn" aria-haspopup="menu" title="Auto-organize cards on canvas">⊞ Organize ▾</button>
          </div>
          <div class="sc-tb-group sc-tb-tools">
            <button type="button" class="sc-btn" id="scFilterToggleBtn" title="Filter by type, project, solution, role, code target, or search">
              <span>Filters</span>
              <span class="sc-badge" id="scFilterBadge" hidden>0</span>
            </button>
            <button type="button" class="sc-btn sc-tool-btn" id="scLinkModeBtn" title="Draw custom semantic links between any two cards">☍ Link</button>
            <button type="button" class="sc-btn sc-tool-btn" id="scFocusSemBtn" title="Highlight semantic neighborhood (upstream, downstream, codegen & previews) of selected card">◎ Context</button>
            <button type="button" class="sc-btn sc-icon-btn" id="scCanvasActionsBtn" aria-haspopup="menu" title="Canvas actions (Rename, Duplicate, Export, Stress Benchmark, Delete)">⋯</button>
          </div>
          <div class="sc-tb-group sc-tb-zoom">
            <button type="button" class="sc-btn sc-icon-btn" id="scZoomOutBtn" title="Zoom out">−</button>
            <button type="button" class="sc-btn sc-zoom-lbl" id="scZoomResetBtn" title="Reset zoom to 100%">72%</button>
            <button type="button" class="sc-btn sc-icon-btn" id="scZoomInBtn" title="Zoom in">+</button>
            <button type="button" class="sc-btn" id="scFitBtn" title="Fit all visible cards into viewport (F)">Fit</button>
            <span class="sc-perf-pill" id="scPerfPill" title="Live Spatial Engine Telemetry (LOD level · visible/total culled cards · frame time)">LOD 2 · 0/0</span>
          </div>
        </div>

        <div class="sc-filter-bar" id="scFilterBar" hidden>
          <div class="sc-filter-row">
            <input type="search" id="scSearchInput" class="sc-search-input" placeholder="Search cards, modules, projects, targets, tags…" aria-label="Search spatial canvas" />
            <select id="scScopeSelect" class="sc-select sc-select-sm" title="Scope filter (Entire Solution or Project)">
              <option value="solution">Scope: Entire Solution</option>
              <option value="project">Scope: Selected Project(s)</option>
            </select>
            <select id="scVerifyFilterSelect" class="sc-select sc-select-sm" title="Filter by verification status">
              <option value="all">Status: All</option>
              <option value="verified">✓ Verified Only</option>
              <option value="issues">⚠ Errors / Warnings</option>
            </select>
            <select id="scFilterModeSelect" class="sc-select sc-select-sm" title="Hide or dim non-matching cards">
              <option value="hide">Non-matches: Hide</option>
              <option value="dim">Non-matches: Dim</option>
            </select>
            <button type="button" class="sc-btn sc-btn-xs" id="scZoomMatchesBtn" title="Zoom viewport to matching cards">Zoom Matches</button>
            <button type="button" class="sc-btn sc-btn-xs" id="scResetFiltersBtn" title="Reset all filters">Reset</button>
          </div>
          <div class="sc-filter-chips-wrap" id="scProjectChipsWrap" hidden></div>
          <div class="sc-filter-chips-wrap" id="scTypeChipsWrap"></div>
          <div class="sc-filter-chips-wrap" id="scRoleChipsWrap"></div>
          <div class="sc-filter-chips-wrap" id="scCodeCatChipsWrap"></div>
        </div>

        <div class="sc-viewport" id="scViewport" tabindex="0">
          <canvas class="sc-canvas" id="scCanvas"></canvas>
          <div class="sc-dom-layer" id="scDomLayer"></div>

          <div class="sc-link-banner" id="scLinkBanner" hidden>
            <span id="scLinkBannerText">Link Mode: Click a source card, then click a destination card</span>
            <button type="button" class="sc-btn sc-btn-xs" id="scLinkCancelBtn">Done</button>
          </div>

          <div class="sc-semantic-hud" id="scSemanticHud" hidden></div>

          <div class="sc-minimap-wrap" id="scMinimapWrap">
            <canvas class="sc-minimap" id="scMinimap" width="184" height="122" title="Click or drag to navigate infinite canvas"></canvas>
            <button type="button" class="sc-minimap-toggle" id="scMinimapToggleBtn" title="Toggle minimap">×</button>
          </div>
        </div>
      </div>
    `;

    this.viewportEl = host.querySelector<HTMLElement>('#scViewport');
    this.canvasEl = host.querySelector<HTMLCanvasElement>('#scCanvas');
    this.domLayerEl = host.querySelector<HTMLElement>('#scDomLayer');
    this.minimapEl = host.querySelector<HTMLCanvasElement>('#scMinimap');

    this.wireToolbarEvents(host);
    this.wireViewportEvents();
    this.bindGlobalEventsOnce();
  }

  private wireToolbarEvents(host: HTMLElement): void {
    host.querySelector<HTMLSelectElement>('#scCanvasSelect')?.addEventListener('change', (e) => {
      if (!this.state || !this.callbacks) return;
      const cid = (e.target as HTMLSelectElement).value;
      if (!cid) return;
      this.state.activeSpatialCanvasId = cid;
      this.render(this.state, this.callbacks);
      this.callbacks.openSpatialCanvasTab?.(cid);
    });

    host.querySelector<HTMLButtonElement>('#scWizardBtn')?.addEventListener('click', () => {
      if (!this.state || !this.callbacks) return;
      openSpatialCanvasWizardModal(this.state, this.callbacks, {
        onCanvasReady: (canvasId, focusActiveModule) => {
          if (!this.state || !this.callbacks) return;
          this.state.activeSpatialCanvasId = canvasId;
          this.indexVersion = '';
          this.cachedLinksKey = '';
          this.minimapCacheKey = '';
          this.render(this.state, this.callbacks);
          requestAnimationFrame(() => {
            if (!this.state) return;
            const c = this.ensureActiveCanvas(this.state);
            if (focusActiveModule && this.state.activeModuleId) {
              const actCard = c.cards.find((card) => card.moduleId === this.state!.activeModuleId && card.kind === 'graph');
              if (actCard) {
                this.zoomToCard(actCard, 0.92);
                return;
              }
            }
            this.fitVisibleCards(false);
          });
        }
      });
    });

    host.querySelector<HTMLButtonElement>('#scAddBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openAddCardMenu(e.currentTarget as HTMLElement);
    });

    host.querySelector<HTMLButtonElement>('#scLayoutBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openOrganizeMenu(e.currentTarget as HTMLElement);
    });

    host.querySelector<HTMLButtonElement>('#scFilterToggleBtn')?.addEventListener('click', () => {
      this.showFilters = !this.showFilters;
      const bar = host.querySelector<HTMLElement>('#scFilterBar');
      if (bar) bar.hidden = !this.showFilters;
      host.querySelector<HTMLButtonElement>('#scFilterToggleBtn')?.classList.toggle('active', this.showFilters);
      this.requestFrame(false);
    });

    host.querySelector<HTMLButtonElement>('#scLinkModeBtn')?.addEventListener('click', () => {
      this.toolMode = this.toolMode === 'link' ? 'select' : 'link';
      this.linkSourceCardId = null;
      this.syncToolbarAndFilterUI();
    });

    host.querySelector<HTMLButtonElement>('#scLinkCancelBtn')?.addEventListener('click', () => {
      this.toolMode = 'select';
      this.linkSourceCardId = null;
      this.syncToolbarAndFilterUI();
    });

    host.querySelector<HTMLButtonElement>('#scFocusSemBtn')?.addEventListener('click', () => {
      if (!this.state) return;
      const canvas = this.ensureActiveCanvas(this.state);
      const cur = this.getFilterState(canvas);
      this.updateFilterState(canvas, { focusSemanticNeighborhood: !cur.focusSemanticNeighborhood });
    });

    host.querySelector<HTMLButtonElement>('#scCanvasActionsBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openCanvasActionsMenu(e.currentTarget as HTMLElement);
    });

    host.querySelector<HTMLButtonElement>('#scZoomInBtn')?.addEventListener('click', () => this.zoomAroundCenter(1.22));
    host.querySelector<HTMLButtonElement>('#scZoomOutBtn')?.addEventListener('click', () => this.zoomAroundCenter(1 / 1.22));
    host.querySelector<HTMLButtonElement>('#scZoomResetBtn')?.addEventListener('click', () => this.setZoomAroundCenter(1));
    host.querySelector<HTMLButtonElement>('#scFitBtn')?.addEventListener('click', () => this.fitVisibleCards());

    host.querySelector<HTMLButtonElement>('#scMinimapToggleBtn')?.addEventListener('click', () => {
      this.showMinimap = !this.showMinimap;
      const wrap = host.querySelector<HTMLElement>('#scMinimapWrap');
      if (wrap) wrap.classList.toggle('is-minimized', !this.showMinimap);
    });

    // Filter Bar controls
    host.querySelector<HTMLInputElement>('#scSearchInput')?.addEventListener('input', (e) => {
      if (!this.state) return;
      const canvas = this.ensureActiveCanvas(this.state);
      this.updateFilterState(canvas, { searchQuery: (e.target as HTMLInputElement).value });
    });

    host.querySelector<HTMLSelectElement>('#scScopeSelect')?.addEventListener('change', (e) => {
      if (!this.state) return;
      const canvas = this.ensureActiveCanvas(this.state);
      const scope = (e.target as HTMLSelectElement).value as 'solution' | 'project';
      const defaultProjIds =
        scope === 'project' && this.getFilterState(canvas).projectIds.length === 0
          ? [this.state.solution.projects[0]?.id].filter(Boolean)
          : this.getFilterState(canvas).projectIds;
      this.updateFilterState(canvas, { scope, projectIds: defaultProjIds });
    });

    host.querySelector<HTMLSelectElement>('#scVerifyFilterSelect')?.addEventListener('change', (e) => {
      if (!this.state) return;
      const canvas = this.ensureActiveCanvas(this.state);
      this.updateFilterState(canvas, {
        verificationStatus: (e.target as HTMLSelectElement).value as SpatialCanvasFilterState['verificationStatus']
      });
    });

    host.querySelector<HTMLSelectElement>('#scFilterModeSelect')?.addEventListener('change', (e) => {
      if (!this.state) return;
      const canvas = this.ensureActiveCanvas(this.state);
      this.updateFilterState(canvas, {
        filterMode: (e.target as HTMLSelectElement).value as 'hide' | 'dim'
      });
    });

    host.querySelector<HTMLButtonElement>('#scZoomMatchesBtn')?.addEventListener('click', () => {
      this.fitVisibleCards(true);
    });

    host.querySelector<HTMLButtonElement>('#scResetFiltersBtn')?.addEventListener('click', () => {
      if (!this.state) return;
      const canvas = this.ensureActiveCanvas(this.state);
      this.updateFilterState(canvas, createDefaultSpatialCanvasFilter());
    });
  }

  private wireViewportEvents(): void {
    const vp = this.viewportEl;
    if (!vp) return;

    // Universal desktop pan (middle drag, Space+drag, Alt+drag, right-drag >= 5px)
    attachUniversalPanGestures(vp, {
      ignoreSelector: 'input, textarea, select, option, button, .sc-semantic-hud, .sc-minimap-wrap, .sc-link-banner, .sc-card-body-interactive',
      isSpaceHeld: isGlobalSpacePanHeld,
      onPanBy: (dx, dy) => {
        this.cancelCameraMotion();
        this.panX += dx;
        this.panY += dy;
        this.markGestureActive();
        this.requestFrame(false);
      },
      onPanStateChange: (panning) => {
        if (!panning && this.state) {
          this.persistViewport(this.ensureActiveCanvas(this.state));
        }
      }
    });

    // Wheel zoom / 2D trackpad pan (never hijacked by newly mounted DOM cards mid-zoom!)
    vp.addEventListener(
      'wheel',
      (e) => {
        const now = performance.now();
        const act = classifyWheelAction(e);
        const target = e.target as HTMLElement | null;
        const isInsideScrollableCard = Boolean(target?.closest('.sc-card-scroll, .sc-code-vscroll, textarea'));
        const zoomGestureLocked = now < this.wheelZoomLockUntil;

        // Only allow internal card scrolling when NOT actively wheel-zooming and NOT holding Ctrl/Cmd pinch
        if (isInsideScrollableCard && !e.ctrlKey && !e.metaKey && !zoomGestureLocked && act.kind === 'pan') {
          return;
        }
        // For discrete mouse wheel over a scrollable card at Interactive LOD (zoom >= 0.86), let user scroll text
        // ONLY if the element actually has vertical scroll room and wasn't mid-zoom!
        if (isInsideScrollableCard && !e.ctrlKey && !e.metaKey && !zoomGestureLocked && this.currentLod === 3) {
          const scrollEl = target?.closest('.sc-card-scroll, .sc-code-vscroll, textarea') as HTMLElement | null;
          if (scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 4) {
            return;
          }
        }

        e.preventDefault();
        const rect = vp.getBoundingClientRect();
        if (act.kind === 'pan') {
          this.cancelCameraMotion();
          this.panX += act.dx;
          this.panY += act.dy;
        } else {
          this.cameraAnim = null;
          this.wheelZoomLockUntil = now + 320;
          this.smoothWheelZoomAt(e.clientX - rect.left, e.clientY - rect.top, act.factor);
        }
        this.markGestureActive();
        this.requestFrame(false);
      },
      { passive: false }
    );

    // Context menu on empty canvas or Canvas2D cards
    vp.addEventListener('contextmenu', (e) => {
      if (!this.state) return;
      if ((e.target as HTMLElement)?.closest('.sc-semantic-hud, .sc-minimap-wrap')) return;
      e.preventDefault();
      const worldPt = this.clientToWorld(e.clientX, e.clientY);
      const hit = this.hitTestCard(worldPt.x, worldPt.y);
      if (hit) {
        if (!this.selectedCardIds.has(hit.id)) {
          this.selectedCardIds = new Set([hit.id]);
          this.focusedCardId = hit.id;
          this.syncSemanticHud();
          this.requestFrame(true);
        }
        this.openCardContextMenu(hit, e.clientX, e.clientY);
      } else {
        this.openCanvasContextMenu(e.clientX, e.clientY, worldPt);
      }
    });

    // Pointer down: Touch pinch/pan, Card drag, Resize handle, Link mode, or Marquee select
    vp.addEventListener('pointerdown', (e) => {
      if (!this.state) return;
      const target = e.target as HTMLElement;
      if (target.closest('.sc-semantic-hud, .sc-minimap-wrap, .sc-link-banner, button, select, input, textarea')) {
        return;
      }

      // Track multi-touch pointers for smooth mobile 2-finger pinch-to-zoom & pan!
      if (e.pointerType === 'touch') {
        this.cancelCameraMotion();
        this.activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activeTouchPointers.size === 2) {
          this.singleTouchPan = null;
          this.draggingCards = null;
          const pts = [...this.activeTouchPointers.values()];
          this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
          this.pinchStartZoom = this.zoom;
          this.pinchMidX = (pts[0].x + pts[1].x) / 2;
          this.pinchMidY = (pts[0].y + pts[1].y) / 2;
          return;
        }
      }

      if (e.button !== 0 || isGlobalSpacePanHeld() || e.altKey) return;

      const canvas = this.ensureActiveCanvas(this.state);

      // 1. DOM Card Resize handle
      const resizeHandle = target.closest<HTMLElement>('[data-sc-resize]');
      if (resizeHandle) {
        const cid = resizeHandle.dataset.scResize!;
        const card = canvas.cards.find((c) => c.id === cid);
        if (card && !card.locked) {
          e.stopPropagation();
          this.pushUndo(canvas);
          this.resizingCard = {
            cardId: card.id,
            startClientX: e.clientX,
            startClientY: e.clientY,
            origW: card.width,
            origH: card.height
          };
          return;
        }
      }

      // 2. Hit test card (DOM card header/shell or Canvas2D hit-test)
      const domCardEl = target.closest<HTMLElement>('[data-sc-card-id]');
      const worldPt = this.clientToWorld(e.clientX, e.clientY);
      const hitCard = domCardEl
        ? canvas.cards.find((c) => c.id === domCardEl.dataset.scCardId) ?? null
        : this.hitTestCard(worldPt.x, worldPt.y);

      if (hitCard) {
        // Link drawing mode
        if (this.toolMode === 'link') {
          e.stopPropagation();
          this.handleLinkModeCardClick(canvas, hitCard);
          return;
        }

        // Allow interacting inside live preview / code scroll / panel controls without hijacking drag
        if (domCardEl && target.closest('.sc-card-body-interactive') && !target.closest('.sc-card-head')) {
          this.selectSingleOrAdditive(hitCard.id, e.shiftKey || e.metaKey || e.ctrlKey);
          this.focusedCardId = hitCard.id;
          this.syncSemanticHud();
          return;
        }

        // Select & start drag
        if (!this.selectedCardIds.has(hitCard.id)) {
          this.selectSingleOrAdditive(hitCard.id, e.shiftKey || e.metaKey || e.ctrlKey);
        }
        this.focusedCardId = hitCard.id;
        hitCard.zIndex = this.nextZIndex(canvas);

        if (!hitCard.locked) {
          const origins = new Map<string, { x: number; y: number }>();
          for (const cid of this.selectedCardIds) {
            const c = canvas.cards.find((x) => x.id === cid);
            if (c && !c.locked) origins.set(c.id, { x: c.x, y: c.y });
          }
          if (origins.size > 0) {
            this.draggingCards = {
              startClientX: e.clientX,
              startClientY: e.clientY,
              origins,
              moved: false
            };
          }
        }
        this.syncSemanticHud();
        this.requestFrame(true);
        return;
      }

      // 3. Empty background click
      if (this.toolMode === 'link') {
        this.linkSourceCardId = null;
        this.syncToolbarAndFilterUI();
        return;
      }

      if (e.pointerType === 'touch' || this.toolMode === 'pan') {
        // 1-finger touch drag on background pans smoothly on mobile!
        this.singleTouchPan = { pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
        this.selectedCardIds.clear();
        this.focusedCardId = null;
        this.syncSemanticHud();
        this.requestFrame(true);
        return;
      }

      // Desktop left-drag on background: start marquee multi-select
      if (!e.shiftKey) {
        this.selectedCardIds.clear();
        this.focusedCardId = null;
        this.syncSemanticHud();
      }
      this.marquee = {
        startWorldX: worldPt.x,
        startWorldY: worldPt.y,
        curWorldX: worldPt.x,
        curWorldY: worldPt.y,
        additive: e.shiftKey
      };
      this.requestFrame(false);
    });

    // Double-click Canvas2D card: smoothly frame group/card or open source module (never jumps violently into large nodes!)
    vp.addEventListener('dblclick', (e) => {
      if (!this.state || !this.callbacks) return;
      if ((e.target as HTMLElement).closest('button, input, textarea, select, .sc-card-body-interactive')) return;
      const worldPt = this.clientToWorld(e.clientX, e.clientY);
      const hit = this.hitTestCard(worldPt.x, worldPt.y);
      if (!hit) return;
      if (hit.kind === 'group') {
        this.zoomToCard(hit, 0.92);
        return;
      }
      if (this.zoom < 0.82) {
        this.zoomToCard(hit, 0.98);
      } else if (hit.moduleId && (hit.kind === 'graph' || hit.kind === 'preview' || hit.kind === 'design')) {
        this.callbacks.openModuleTab(hit.moduleId);
      } else if (hit.kind === 'code' && hit.codeTarget) {
        this.callbacks.openCodeDocumentTab?.(hit.codeTarget as CodeTarget);
      }
    });

    // Minimap navigation
    const mm = this.minimapEl;
    if (mm) {
      let mmDragging = false;
      const jumpFromMinimap = (ev: PointerEvent) => {
        if (!this.minimapBounds || !this.viewportEl) return;
        this.cancelCameraMotion();
        const r = mm.getBoundingClientRect();
        const mx = ev.clientX - r.left;
        const my = ev.clientY - r.top;
        const wx = this.minimapBounds.minX + (mx - this.minimapBounds.ox) / this.minimapBounds.scale;
        const wy = this.minimapBounds.minY + (my - this.minimapBounds.oy) / this.minimapBounds.scale;
        const vr = this.viewportEl.getBoundingClientRect();
        this.panX = vr.width / 2 - wx * this.zoom;
        this.panY = vr.height / 2 - wy * this.zoom;
        this.requestFrame(false);
      };
      mm.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        mmDragging = true;
        mm.setPointerCapture(ev.pointerId);
        jumpFromMinimap(ev);
      });
      mm.addEventListener('pointermove', (ev) => {
        if (mmDragging) jumpFromMinimap(ev);
      });
      mm.addEventListener('pointerup', () => {
        mmDragging = false;
      });
    }

    // ResizeObserver for crisp DPR canvas sizing
    const ro = new ResizeObserver(() => this.requestFrame(false));
    ro.observe(vp);
  }

  private bindGlobalEventsOnce(): void {
    if (this.globalListenersBound) return;
    this.globalListenersBound = true;

    window.addEventListener('pointermove', (e) => {
      if (!this.state || this.state.centerStageMode !== 'spatial_canvas') return;

      // Multi-touch pinch-to-zoom
      if (e.pointerType === 'touch' && this.activeTouchPointers.has(e.pointerId)) {
        this.activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activeTouchPointers.size === 2 && this.viewportEl) {
          const pts = [...this.activeTouchPointers.values()];
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          const rect = this.viewportEl.getBoundingClientRect();
          const targetZoom = Math.max(0.08, Math.min(2.5, this.pinchStartZoom * (dist / this.pinchStartDist)));
          const factor = targetZoom / this.zoom;
          this.panX += midX - this.pinchMidX;
          this.panY += midY - this.pinchMidY;
          this.pinchMidX = midX;
          this.pinchMidY = midY;
          this.zoomAtViewportPoint(midX - rect.left, midY - rect.top, factor);
          this.markGestureActive();
          this.requestFrame(false);
          return;
        }
      }

      if (this.singleTouchPan && this.singleTouchPan.pointerId === e.pointerId) {
        this.panX += e.clientX - this.singleTouchPan.lastX;
        this.panY += e.clientY - this.singleTouchPan.lastY;
        this.singleTouchPan.lastX = e.clientX;
        this.singleTouchPan.lastY = e.clientY;
        this.markGestureActive();
        this.requestFrame(false);
        return;
      }

      const canvas = this.ensureActiveCanvas(this.state);

      if (this.resizingCard) {
        const card = canvas.cards.find((c) => c.id === this.resizingCard!.cardId);
        if (card) {
          const dx = (e.clientX - this.resizingCard.startClientX) / this.zoom;
          const dy = (e.clientY - this.resizingCard.startClientY) / this.zoom;
          card.width = Math.max(200, Math.round((this.resizingCard.origW + dx) / 8) * 8);
          card.height = Math.max(120, Math.round((this.resizingCard.origH + dy) / 8) * 8);
          this.syncDomCardGeometry(card);
          this.requestFrame(false);
        }
        return;
      }

      if (this.draggingCards) {
        const dx = (e.clientX - this.draggingCards.startClientX) / this.zoom;
        const dy = (e.clientY - this.draggingCards.startClientY) / this.zoom;
        if (!this.draggingCards.moved && Math.hypot(dx, dy) > 3) {
          this.pushUndo(canvas);
          this.draggingCards.moved = true;
        }
        if (this.draggingCards.moved) {
          this.snapGuides = {};
          const step = this.snapGrid ? 16 : 1;
          for (const [cid, orig] of this.draggingCards.origins.entries()) {
            const card = canvas.cards.find((c) => c.id === cid);
            if (!card) continue;
            let nx = Math.round((orig.x + dx) / step) * step;
            let ny = Math.round((orig.y + dy) / step) * step;

            // Smart alignment snap for single-card drag
            if (this.draggingCards.origins.size === 1) {
              const snapTol = 10 / this.zoom;
              for (const other of canvas.cards) {
                if (other.id === card.id || other.kind === 'group') continue;
                if (Math.abs(other.x - nx) < snapTol) {
                  nx = other.x;
                  this.snapGuides.x = other.x;
                }
                if (Math.abs(other.y - ny) < snapTol) {
                  ny = other.y;
                  this.snapGuides.y = other.y;
                }
              }
            }
            card.x = nx;
            card.y = ny;
            this.syncDomCardGeometry(card);
          }
          this.requestFrame(false);
        }
        return;
      }

      if (this.marquee) {
        const pt = this.clientToWorld(e.clientX, e.clientY);
        this.marquee.curWorldX = pt.x;
        this.marquee.curWorldY = pt.y;
        this.requestFrame(false);
        return;
      }

      // Hover detection on Canvas2D (lightweight O(1) spatial hash lookup)
      if (this.viewportEl && this.viewportEl.contains(e.target as Node)) {
        const pt = this.clientToWorld(e.clientX, e.clientY);
        const hit = this.hitTestCard(pt.x, pt.y);
        const nextHover = hit?.id ?? null;
        if (nextHover !== this.hoveredCardId) {
          this.hoveredCardId = nextHover;
          this.requestFrame(false);
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      this.activeTouchPointers.delete(e.pointerId);
      if (this.singleTouchPan?.pointerId === e.pointerId) {
        this.singleTouchPan = null;
        if (this.state) this.persistViewport(this.ensureActiveCanvas(this.state));
      }
      if (!this.state || this.state.centerStageMode !== 'spatial_canvas') return;
      const canvas = this.ensureActiveCanvas(this.state);

      if (this.resizingCard) {
        this.resizingCard = null;
        this.markCanvasMutated(canvas);
      }

      if (this.draggingCards) {
        const moved = this.draggingCards.moved;
        this.draggingCards = null;
        this.snapGuides = {};
        if (moved) {
          this.markCanvasMutated(canvas);
        }
      }

      if (this.marquee) {
        const x1 = Math.min(this.marquee.startWorldX, this.marquee.curWorldX);
        const y1 = Math.min(this.marquee.startWorldY, this.marquee.curWorldY);
        const x2 = Math.max(this.marquee.startWorldX, this.marquee.curWorldX);
        const y2 = Math.max(this.marquee.startWorldY, this.marquee.curWorldY);
        if (x2 - x1 > 6 || y2 - y1 > 6) {
          const hits = this.spatialIndex.queryRect(x1, y1, x2, y2);
          if (!this.marquee.additive) this.selectedCardIds.clear();
          for (const h of hits) {
            if (h.data.kind !== 'group') this.selectedCardIds.add(h.id);
          }
          this.syncSemanticHud();
        }
        this.marquee = null;
        this.requestFrame(true);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.state || this.state.centerStageMode !== 'spatial_canvas') return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = (activeEl?.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || activeEl?.isContentEditable) return;

      const canvas = this.ensureActiveCanvas(this.state);
      const isMod = e.metaKey || e.ctrlKey;

      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.performRedo();
        else this.performUndo();
      } else if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.performRedo();
      } else if (isMod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        this.selectedCardIds = new Set(
          canvas.cards.filter((c) => c.kind !== 'group' && this.cachedFilterEval.visibleIds.has(c.id)).map((c) => c.id)
        );
        this.syncSemanticHud();
        this.requestFrame(false);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.selectedCardIds.size > 0) {
          e.preventDefault();
          this.deleteSelectedCards(canvas);
        }
      } else if (e.key.toLowerCase() === 'f' && !isMod) {
        e.preventDefault();
        this.fitVisibleCards();
      } else if (e.key === '1' && !isMod) {
        e.preventDefault();
        this.setZoomAroundCenter(1);
      } else if (e.key === 'Escape') {
        this.toolMode = 'select';
        this.linkSourceCardId = null;
        this.selectedCardIds.clear();
        this.focusedCardId = null;
        this.syncToolbarAndFilterUI();
        this.syncSemanticHud();
        this.requestFrame(true);
      }
    });
  }

  /* -------------------------------------------------------------------------
   * SPATIAL INDEX, FILTERING & SEMANTIC LINK COMPUTATION
   * ----------------------------------------------------------------------- */

  private invalidateCachesAndRebuildIndex(canvas: SpatialCanvasDocument, state: StudioState): void {
    const filter = this.getFilterState(canvas);
    const projectNameById = new Map(state.solution.projects.map((p) => [p.id, p.name]));
    const modResults = state.solutionVerification?.moduleResults;

    this.cachedFilterEval = filterSpatialCanvasCards(canvas.cards, filter, {
      resolveCodeCategory: (t) => getCodeTargetMeta(t).category,
      moduleHasIssues: (modId) => {
        const res = modResults?.get(modId);
        return Boolean(res && (res.errorCount > 0 || res.warningCount > 0));
      },
      projectNameById
    });

    const sig = `${canvas.id}:${canvas.cards.length}:${canvas.updatedAt || ''}:${this.cachedFilterEval.visibleIds.size}`;
    if (this.indexVersion !== sig) {
      this.indexVersion = sig;
      this.spatialIndex.clear();
      const sorted = [...canvas.cards].sort((a, b) => (a.kind === 'group' ? -1 : b.kind === 'group' ? 1 : (a.zIndex ?? 1) - (b.zIndex ?? 1)));
      for (const c of sorted) {
        if (!this.cachedFilterEval.visibleIds.has(c.id)) continue;
        const h = c.collapsed ? 46 : c.height;
        this.spatialIndex.insert(c.id, c.x, c.y, c.width, h, c);
      }
    }

    const linksKey = `${canvas.id}:${canvas.cards.length}:${canvas.links.length}:${state.solution.workflows.length}:${canvas.updatedAt || ''}`;
    if (this.cachedLinksKey !== linksKey) {
      this.cachedLinksKey = linksKey;
      this.cachedLinks = computeSpatialSemanticLinks(canvas, state.solution);
    }
  }

  private getCodeArtifact(state: StudioState, moduleId: string, target: CodeTarget): CachedCodeArtifact {
    const found = findModuleInSolution(state.solution, moduleId);
    const ver = found?.module.version ?? 1;
    const isDark = document.documentElement.dataset.theme !== 'light';
    const key = `${moduleId}:${ver}:${target}:${isDark ? 'd' : 'l'}`;
    const existing = this.codeCache.get(key);
    if (existing) return existing;

    let code = '// Module not found';
    let fileName = `${target}.txt`;
    if (found) {
      try {
        const resolved = resolveModuleGraph(state.solution, moduleId, found.module.graph);
        const regId = toRegistryTargetId(target);
        if (defaultCodegenRegistry.has(regId)) {
          const opts = getCodeTargetOptions(target, state);
          const plugin = defaultCodegenRegistry.require(regId);
          fileName = plugin.getFileName(resolved, opts);
          code = defaultCodegenRegistry.generateSingle(regId, resolved, opts);
        }
      } catch (err) {
        code = `// Codegen preview error: ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    const lines = code.split('\n');
    const previewRuns = lines.slice(0, 48).map((ln) => tokenizeFastLine(ln, isDark));
    const artifact: CachedCodeArtifact = { key, fileName, code, lines, previewRuns };
    this.codeCache.set(key, artifact);
    if (this.codeCache.size > 240) {
      const firstKey = this.codeCache.keys().next().value;
      if (firstKey) this.codeCache.delete(firstKey);
    }
    return artifact;
  }

  private getSpecArtifact(state: StudioState, card: SpatialCanvasCard): CachedCodeArtifact {
    const isDark = document.documentElement.dataset.theme !== 'light';
    const found = card.moduleId ? findModuleInSolution(state.solution, card.moduleId) : null;
    const ver = found?.module.version ?? 1;
    const key = `spec:${card.moduleId || 'sln'}:${ver}:${card.specFormat || 'leanui_json'}:${isDark ? 'd' : 'l'}`;
    const existing = this.codeCache.get(key);
    if (existing) return existing;

    let code = '';
    let fileName = 'spec.json';
    if (card.specFormat === 'lakefile') {
      fileName = 'lakefile.lean';
      code = generateSolutionLakefile(state.solution);
    } else if (found) {
      fileName = `${found.module.name}.leanui.json`;
      code = JSON.stringify(found.module.graph, null, 2);
    } else {
      fileName = `${state.solution.name}.leanui-sln.json`;
      code = JSON.stringify({ id: state.solution.id, name: state.solution.name, projects: state.solution.projects.length }, null, 2);
    }
    const lines = code.split('\n');
    const previewRuns = lines.slice(0, 48).map((ln) => tokenizeFastLine(ln, isDark));
    const artifact: CachedCodeArtifact = { key, fileName, code, lines, previewRuns };
    this.codeCache.set(key, artifact);
    return artifact;
  }

  private getMiniGraph(state: StudioState, moduleId: string): CachedMiniGraph | null {
    const found = findModuleInSolution(state.solution, moduleId);
    if (!found) return null;
    const key = `${moduleId}:${found.module.version ?? 1}`;
    const existing = this.miniGraphCache.get(key);
    if (existing) return existing;

    const g: SpecGraph = found.module.graph;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of g.nodes) {
      const w = (n as { width?: number }).width || 180;
      const h = (n as { height?: number }).height || 76;
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + w > maxX) maxX = n.x + w;
      if (n.y + h > maxY) maxY = n.y + h;
    }
    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 600;
      maxY = 400;
    }
    const spanX = Math.max(120, maxX - minX);
    const spanY = Math.max(120, maxY - minY);

    const posMap = new Map<string, { cx: number; cy: number }>();
    const nodes = g.nodes.slice(0, 96).map((n) => {
      const w = (n as { width?: number }).width || 180;
      const h = (n as { height?: number }).height || 76;
      const nx = (n.x - minX) / spanX;
      const ny = (n.y - minY) / spanY;
      const nw = Math.max(0.05, Math.min(0.28, w / spanX));
      const nh = Math.max(0.05, Math.min(0.22, h / spanY));
      posMap.set(n.id, { cx: nx + nw / 2, cy: ny + nh / 2 });
      const label = (n as { name?: string; label?: string; text?: string }).name || (n as { label?: string }).label || n.kind;
      return { nx, ny, nw, nh, color: colorForNodeKind(n.kind), label, kind: n.kind };
    });

    const edges: CachedMiniGraph['edges'] = [];
    for (const e of g.edges.slice(0, 140)) {
      const f = posMap.get(e.fromNode);
      const t = posMap.get(e.toNode);
      if (f && t) edges.push({ fx: f.cx, fy: f.cy, tx: t.cx, ty: t.cy });
    }

    const result: CachedMiniGraph = {
      key,
      nodes,
      edges,
      nodeCount: g.nodes.length,
      edgeCount: g.edges.length,
      stateCount: getNodesByKind(g.nodes, 'state').length + getNodesByKind(g.nodes, 'collection').length,
      actionCount: getNodesByKind(g.nodes, 'action').length,
      viewCount: g.nodes.filter((n) => n.kind.startsWith('view_') || n.kind === 'container' || n.kind === 'button').length,
      invariantCount: getNodesByKind(g.nodes, 'invariant').length + getNodesByKind(g.nodes, 'proof_rule').length
    };
    this.miniGraphCache.set(key, result);
    return result;
  }

  /* -------------------------------------------------------------------------
   * HYBRID 4-TIER LOD CANVAS2D + POOLED DOM PORTAL RENDER LOOP
   * ----------------------------------------------------------------------- */

  private markGestureActive(): void {
    this.isGestureActive = true;
    if (this.gestureIdleTimer !== null) window.clearTimeout(this.gestureIdleTimer);
    this.gestureIdleTimer = window.setTimeout(() => {
      this.isGestureActive = false;
      this.requestFrame(true);
    }, 110);
  }

  private requestFrame(syncDom = false): void {
    if (syncDom) this.pendingDomSync = true;
    if (this.rafId) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      this.renderFrame();
    });
  }

  private pendingDomSync = false;

  private renderFrame(): void {
    if (!this.state || !this.viewportEl || !this.canvasEl || !this.domLayerEl) return;
    const t0 = performance.now();
    const stillAnimating = this.stepCameraMotion(t0);
    const canvasDoc = this.ensureActiveCanvas(this.state);
    this.invalidateCachesAndRebuildIndex(canvasDoc, this.state);

    const rect = this.viewportEl.getBoundingClientRect();
    const vw = Math.max(1, Math.floor(rect.width));
    const vh = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    if (this.canvasEl.width !== Math.floor(vw * dpr) || this.canvasEl.height !== Math.floor(vh * dpr)) {
      this.canvasEl.width = Math.floor(vw * dpr);
      this.canvasEl.height = Math.floor(vh * dpr);
      this.canvasEl.style.width = `${vw}px`;
      this.canvasEl.style.height = `${vh}px`;
    }

    const ctx = this.canvasEl.getContext('2d');
    if (!ctx) return;

    const isDark = document.documentElement.dataset.theme !== 'light';
    const zoom = this.zoom;
    const prevLod = this.currentLod;
    const lod = computeSemanticLodWithHysteresis(zoom, prevLod);
    this.currentLod = lod;
    if (lod !== prevLod) this.pendingDomSync = true;

    // GPU-composited transform on DOM portal layer (zero layout reflow during pan/zoom!)
    this.domLayerEl.style.transform = `translate3d(${this.panX}px, ${this.panY}px, 0) scale(${zoom})`;

    // Frustum bounds in world coordinates (with small overscan)
    const overscan = 160 / zoom;
    const wx1 = -this.panX / zoom - overscan;
    const wy1 = -this.panY / zoom - overscan;
    const wx2 = (vw - this.panX) / zoom + overscan;
    const wy2 = (vh - this.panY) / zoom + overscan;

    const visibleBoxes = this.spatialIndex.queryRect(wx1, wy1, wx2, wy2);
    visibleBoxes.sort((a, b) =>
      a.data.kind === 'group' ? -1 : b.data.kind === 'group' ? 1 : (a.data.zIndex ?? 1) - (b.data.zIndex ?? 1)
    );
    this.visibleCountLastFrame = visibleBoxes.length;

    // Sync pooled interactive DOM portal cards when at LOD 3 or a card is explicitly focused
    if (this.pendingDomSync || !this.isGestureActive) {
      this.pendingDomSync = false;
      this.syncMountedDomCards(false, visibleBoxes.map((b) => b.data), vw, vh);
    }

    // Clear canvas & draw adaptive dot grid
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    this.drawBackgroundGrid(ctx, vw, vh, isDark);

    // Enter world transform
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(zoom, zoom);

    const filter = this.getFilterState(canvasDoc);
    const activeFocusId = this.focusedCardId || (this.selectedCardIds.size === 1 ? [...this.selectedCardIds][0] : null) || this.hoveredCardId;
    const neighborhood =
      activeFocusId && (filter.focusSemanticNeighborhood || this.selectedCardIds.size > 0)
        ? computeSemanticNeighborhood(activeFocusId, this.cachedLinks)
        : null;

    // 1. Draw Group Frames first
    for (const box of visibleBoxes) {
      if (box.data.kind === 'group') {
        this.drawGroupFrame(ctx, box.data, isDark, lod);
      }
    }

    // 2. Draw Semantic Links (viewport-culled)
    this.drawSemanticLinks(ctx, canvasDoc, filter, neighborhood, wx1, wy1, wx2, wy2, isDark, lod);

    // 3. Draw Cards on Canvas2D (skip interior for cards currently mounted as interactive DOM portals!)
    const modResults = this.state.solutionVerification?.moduleResults;
    for (const box of visibleBoxes) {
      const card = box.data;
      if (card.kind === 'group') continue;
      if (this.mountedDomCards.has(card.id)) continue;

      const isSelected = this.selectedCardIds.has(card.id);
      const isHovered = this.hoveredCardId === card.id;
      const isDimmed =
        this.cachedFilterEval.dimmedIds.has(card.id) ||
        Boolean(filter.focusSemanticNeighborhood && neighborhood && !neighborhood.relatedCardIds.has(card.id));

      this.drawCanvasCard(ctx, card, lod, isDark, isSelected, isHovered, isDimmed, modResults);
    }

    // 4. Smart snap guides & selection marquee
    if (this.snapGuides.x !== undefined || this.snapGuides.y !== undefined) {
      ctx.save();
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1.5 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      if (this.snapGuides.x !== undefined) {
        ctx.beginPath();
        ctx.moveTo(this.snapGuides.x, wy1);
        ctx.lineTo(this.snapGuides.x, wy2);
        ctx.stroke();
      }
      if (this.snapGuides.y !== undefined) {
        ctx.beginPath();
        ctx.moveTo(wx1, this.snapGuides.y);
        ctx.lineTo(wx2, this.snapGuides.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.marquee) {
      const mx = Math.min(this.marquee.startWorldX, this.marquee.curWorldX);
      const my = Math.min(this.marquee.startWorldY, this.marquee.curWorldY);
      const mw = Math.abs(this.marquee.curWorldX - this.marquee.startWorldX);
      const mh = Math.abs(this.marquee.curWorldY - this.marquee.startWorldY);
      ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1.5 / zoom;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
    }

    ctx.restore();

    // Update Minimap & HUD Telemetry
    this.renderMinimap(canvasDoc, vw, vh, isDark);

    this.lastFrameMs = Math.max(0.2, performance.now() - t0);
    const zoomBtn = this.host?.querySelector<HTMLButtonElement>('#scZoomResetBtn');
    if (zoomBtn) zoomBtn.textContent = `${Math.round(this.zoom * 100)}%`;
    const perfEl = this.host?.querySelector<HTMLElement>('#scPerfPill');
    if (perfEl) {
      const totalNonGroup = canvasDoc.cards.filter((c) => c.kind !== 'group').length;
      const domCount = this.mountedDomCards.size;
      const lodName = SEMANTIC_LOD_NAMES[lod];
      perfEl.textContent = `${lodName} (LOD ${lod}) · ${this.visibleCountLastFrame}/${totalNonGroup}${domCount ? ` · ${domCount} live` : ''} · ${this.lastFrameMs.toFixed(1)}ms`;
    }

    if (stillAnimating) {
      this.requestFrame(false);
    }
  }

  private drawBackgroundGrid(ctx: CanvasRenderingContext2D, vw: number, vh: number, isDark: boolean): void {
    const baseStep = this.zoom < 0.25 ? 128 : this.zoom < 0.6 ? 64 : 32;
    const screenStep = baseStep * this.zoom;
    if (screenStep < 10) return;

    const startX = ((this.panX % screenStep) + screenStep) % screenStep;
    const startY = ((this.panY % screenStep) + screenStep) % screenStep;
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.18)';
    for (let x = startX; x < vw; x += screenStep) {
      for (let y = startY; y < vh; y += screenStep) {
        ctx.fillRect(Math.round(x), Math.round(y), 1.5, 1.5);
      }
    }
  }

  private drawGroupFrame(ctx: CanvasRenderingContext2D, frame: SpatialCanvasCard, isDark: boolean, lod: number): void {
    const accent = frame.color || '#64748b';
    ctx.save();
    this.roundRectPath(ctx, frame.x, frame.y, frame.width, frame.height, 14);
    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.42)' : 'rgba(241, 245, 249, 0.72)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, 1.8 / this.zoom);
    ctx.strokeStyle = `${accent}66`;
    ctx.stroke();

    // Header band
    ctx.fillStyle = `${accent}1f`;
    this.roundRectPath(ctx, frame.x + 1, frame.y + 1, frame.width - 2, 36, 13);
    ctx.fill();

    // Title
    ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
    ctx.font = `700 ${lod === 0 ? Math.min(26, 16 / this.zoom) : 13}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(frame.title, frame.x + 14, frame.y + 19, frame.width - 28);
    ctx.restore();
  }

  private drawSemanticLinks(
    ctx: CanvasRenderingContext2D,
    canvas: SpatialCanvasDocument,
    filter: SpatialCanvasFilterState,
    neighborhood: ReturnType<typeof computeSemanticNeighborhood> | null,
    wx1: number,
    wy1: number,
    wx2: number,
    wy2: number,
    isDark: boolean,
    lod: number
  ): void {
    if (!filter.showAutoLinks && !filter.showCustomLinks) return;
    const cardById = new Map(canvas.cards.map((c) => [c.id, c]));

    for (const lnk of this.cachedLinks) {
      if (lnk.auto && !filter.showAutoLinks) continue;
      if (!lnk.auto && !filter.showCustomLinks) continue;
      if (!this.cachedFilterEval.visibleIds.has(lnk.fromCardId) || !this.cachedFilterEval.visibleIds.has(lnk.toCardId)) {
        continue;
      }

      const from = cardById.get(lnk.fromCardId);
      const to = cardById.get(lnk.toCardId);
      if (!from || !to) continue;

      const fh = from.collapsed ? 46 : from.height;
      const th = to.collapsed ? 46 : to.height;
      const fromRight = to.x >= from.x;
      const x1 = fromRight ? from.x + from.width : from.x;
      const y1 = from.y + fh / 2;
      const x2 = fromRight ? to.x : to.x + to.width;
      const y2 = to.y + th / 2;

      // Fast frustum rejection for off-screen edges
      if (Math.max(x1, x2) < wx1 || Math.min(x1, x2) > wx2 || Math.max(y1, y2) < wy1 || Math.min(y1, y2) > wy2) {
        continue;
      }

      const isHighlighted = Boolean(neighborhood && neighborhood.relatedLinkIds.has(lnk.id));
      const isDimmed = Boolean(neighborhood && filter.focusSemanticNeighborhood && !isHighlighted);
      const color = lnk.color || SPATIAL_LINK_META[lnk.kind]?.color || '#6366f1';

      ctx.save();
      ctx.globalAlpha = isDimmed ? 0.12 : isHighlighted ? 0.96 : 0.56;
      ctx.strokeStyle = color;
      ctx.lineWidth = (isHighlighted ? 2.8 : 1.7) / Math.max(0.45, this.zoom);
      if (lnk.dashed) ctx.setLineDash([7, 5]);

      const dx = Math.max(60, Math.abs(x2 - x1) * 0.45);
      const cx1 = fromRight ? x1 + dx : x1 - dx;
      const cx2 = fromRight ? x2 - dx : x2 + dx;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(cx1, y1, cx2, y2, x2, y2);
      ctx.stroke();

      // Arrowhead
      ctx.setLineDash([]);
      const angle = Math.atan2(y2 - y1, x2 - cx2);
      const headLen = isHighlighted ? 9 : 7;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle - 0.42), y2 - headLen * Math.sin(angle - 0.42));
      ctx.lineTo(x2 - headLen * Math.cos(angle + 0.42), y2 - headLen * Math.sin(angle + 0.42));
      ctx.closePath();
      ctx.fill();

      // Edge semantic label smoothly fades in across zoom 0.54 -> 0.78 when highlighted or custom
      const labelAlpha = smoothstep(0.54, 0.78, this.zoom);
      if (labelAlpha > 0.04 && lnk.label && (isHighlighted || !lnk.auto)) {
        const mx = (x1 + cx1 + cx2 + x2) / 4;
        const my = (y1 + y1 + y2 + y2) / 4;
        ctx.save();
        ctx.globalAlpha *= labelAlpha;
        ctx.font = '600 10px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(lnk.label).width + 10;
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)';
        this.roundRectPath(ctx, mx - tw / 2, my - 9, tw, 18, 9);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = isDark ? '#f1f5f9' : '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lnk.label, mx, my);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  private drawCanvasCard(
    ctx: CanvasRenderingContext2D,
    card: SpatialCanvasCard,
    lod: 0 | 1 | 2 | 3,
    isDark: boolean,
    isSelected: boolean,
    isHovered: boolean,
    isDimmed: boolean,
    modResults: Map<string, { errorCount: number; warningCount: number }> | undefined
  ): void {
    const h = card.collapsed ? 46 : card.height;
    const w = card.width;
    const accent = card.color || SPATIAL_CARD_KIND_META[card.kind].color;
    const isLinkSrc = this.linkSourceCardId === card.id;

    ctx.save();
    if (isDimmed) ctx.globalAlpha = 0.24;

    // Card surface
    this.roundRectPath(ctx, card.x, card.y, w, h, 10);
    ctx.fillStyle = card.kind === 'note'
      ? (isDark ? '#2a2410' : '#fef9c3')
      : (isDark ? '#141b28' : '#ffffff');
    ctx.fill();

    // Border & selection glow
    ctx.lineWidth = isSelected || isLinkSrc ? 2.4 : isHovered ? 1.6 : 1;
    ctx.strokeStyle = isLinkSrc
      ? '#ec4899'
      : isSelected
        ? '#6366f1'
        : isHovered
          ? accent
          : (isDark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(148, 163, 184, 0.42)');
    ctx.stroke();

    // Smooth continuous semantic zoom cross-fade between Macro (LOD 0), Overview Header (LOD 1), and Detail Body (LOD 2)
    const headerBlend = smoothstep(0.16, 0.28, this.zoom);
    const bodyBlend = smoothstep(0.26, 0.46, this.zoom);

    // Top accent bar smoothly transitions height from 12px (macro) to 4px (detail)
    ctx.fillStyle = accent;
    const accentH = 4 + (1 - headerBlend) * 8;
    this.roundRectPath(ctx, card.x, card.y, w, accentH, 10);
    ctx.fill();

    // Macro satellite title (smoothly fades out as detailed header fades in)
    if (headerBlend < 0.98) {
      ctx.save();
      ctx.globalAlpha *= 1 - headerBlend;
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      const fontSize = Math.min(34, Math.max(16, 13 / Math.max(0.08, this.zoom)));
      ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(card.title, card.x + 14, card.y + h / 2, w - 28);
      ctx.restore();
    }
    if (headerBlend <= 0.02) {
      ctx.restore();
      return;
    }

    // Header row (smoothly fades in)
    const headH = 38;
    ctx.save();
    ctx.globalAlpha *= headerBlend;
    ctx.fillStyle = isDark ? 'rgba(30, 41, 59, 0.72)' : 'rgba(248, 250, 252, 0.92)';
    ctx.fillRect(card.x + 1, card.y + 4, w - 2, headH - 4);

    // Kind badge pill
    const kindBadge =
      card.kind === 'code' && card.codeTarget
        ? getCodeTargetMeta(card.codeTarget).shortLabel
        : card.kind === 'panel' && card.panelKind
          ? SPATIAL_PANEL_META[card.panelKind].shortLabel
          : card.moduleKind
            ? card.moduleKind
            : SPATIAL_CARD_KIND_META[card.kind].shortLabel;

    ctx.font = '700 10px Inter, system-ui, sans-serif';
    const badgeW = Math.min(86, ctx.measureText(kindBadge).width + 12);
    ctx.fillStyle = `${accent}2b`;
    this.roundRectPath(ctx, card.x + w - badgeW - 10, card.y + 11, badgeW, 18, 9);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(kindBadge, card.x + w - badgeW / 2 - 10, card.y + 20, badgeW - 6);

    // Verification status dot
    let titleStartX = card.x + 12;
    if (card.moduleId) {
      const mr = modResults?.get(card.moduleId);
      ctx.fillStyle = mr && mr.errorCount > 0 ? '#ef4444' : mr && mr.warningCount > 0 ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.arc(card.x + 15, card.y + 20, 4, 0, Math.PI * 2);
      ctx.fill();
      titleStartX = card.x + 25;
    }

    // Card Title
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 12.5px Inter, system-ui, sans-serif';
    ctx.fillText(card.title, titleStartX, card.y + 20, w - (titleStartX - card.x) - badgeW - 18);
    ctx.restore(); // end headerBlend fade

    if (card.collapsed || bodyBlend <= 0.02) {
      ctx.restore();
      return;
    }

    // Body area (smoothly fades in via bodyBlend across Overview → Detail transition)
    const bx = card.x + 10;
    const by = card.y + headH + 6;
    const bw = w - 20;
    const bh = h - headH - 14;
    if (bh < 20) {
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.globalAlpha *= bodyBlend;
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();

    if (card.kind === 'graph' && card.moduleId && this.state) {
      this.drawMiniGraphBody(ctx, this.state, card.moduleId, bx, by, bw, bh, lod, isDark);
    } else if ((card.kind === 'code' || card.kind === 'spec') && this.state) {
      const art =
        card.kind === 'code' && card.moduleId && card.codeTarget
          ? this.getCodeArtifact(this.state, card.moduleId, card.codeTarget as CodeTarget)
          : this.getSpecArtifact(this.state, card);
      this.drawFastCodeBody(ctx, art, bx, by, bw, bh, lod, isDark);
    } else if ((card.kind === 'preview' || card.kind === 'design') && card.moduleId && this.state) {
      this.drawPreviewWireframeBody(ctx, this.state, card, bx, by, bw, bh, lod, isDark);
    } else if (card.kind === 'panel' && this.state) {
      this.drawPanelSummaryBody(ctx, this.state, card, bx, by, bw, bh, isDark);
    } else if (card.kind === 'note') {
      this.drawNoteBody(ctx, card, bx, by, bw, bh, isDark);
    }

    ctx.restore();
    ctx.restore();
  }

  private drawMiniGraphBody(
    ctx: CanvasRenderingContext2D,
    state: StudioState,
    moduleId: string,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    lod: number,
    isDark: boolean
  ): void {
    const mg = this.getMiniGraph(state, moduleId);
    if (!mg) return;

    const plotH = bh - 22;
    ctx.fillStyle = isDark ? 'rgba(9, 13, 22, 0.65)' : 'rgba(241, 245, 249, 0.85)';
    this.roundRectPath(ctx, bx, by, bw, plotH, 6);
    ctx.fill();

    const pad = 10;
    const iw = Math.max(20, bw - pad * 2);
    const ih = Math.max(20, plotH - pad * 2);

    // Draw edges
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const e of mg.edges) {
      ctx.moveTo(bx + pad + e.fx * iw, by + pad + e.fy * ih);
      ctx.lineTo(bx + pad + e.tx * iw, by + pad + e.ty * ih);
    }
    ctx.stroke();

    // Draw nodes
    for (const n of mg.nodes) {
      const nx = bx + pad + n.nx * iw;
      const ny = by + pad + n.ny * ih;
      const nw = Math.max(8, n.nw * iw);
      const nh = Math.max(5, n.nh * ih);
      ctx.fillStyle = `${n.color}cc`;
      ctx.fillRect(nx, ny, nw, nh);
      if (lod >= 2 && nw > 26 && nh > 10) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 8px Inter, system-ui, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(n.label, nx + 3, ny + 1, nw - 6);
      }
    }

    // Bottom metrics strip
    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.font = '600 10px var(--font-mono, ui-monospace, monospace)';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${mg.nodeCount} nodes · ${mg.stateCount} state · ${mg.actionCount} act · ${mg.invariantCount} inv`,
      bx + 2,
      by + plotH + 12,
      bw - 4
    );
  }

  private drawFastCodeBody(
    ctx: CanvasRenderingContext2D,
    art: CachedCodeArtifact,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    lod: number,
    isDark: boolean
  ): void {
    ctx.fillStyle = isDark ? '#0b101b' : '#f8fafc';
    this.roundRectPath(ctx, bx, by, bw, bh, 6);
    ctx.fill();

    // LOD 1: Ultra-fast syntax-colored minimap stripes (zero fillText!)
    if (lod === 1) {
      const maxBars = Math.min(art.previewRuns.length, Math.floor((bh - 12) / 5));
      for (let i = 0; i < maxBars; i++) {
        const runs = art.previewRuns[i];
        let x = bx + 8;
        const y = by + 7 + i * 5;
        for (const r of runs) {
          const segW = Math.min(bw - (x - bx) - 8, r.text.length * 3.2);
          if (segW <= 0) break;
          if (r.text.trim().length > 0) {
            ctx.fillStyle = r.color;
            ctx.globalAlpha = 0.72;
            ctx.fillRect(x, y, Math.max(3, segW), 2.5);
          }
          x += segW;
        }
      }
      ctx.globalAlpha = 1;
      return;
    }

    // LOD 2+: Ultra-fast Canvas2D direct monospace syntax-highlighted text rendering!
    const lineH = 14;
    const maxLines = Math.min(art.previewRuns.length, Math.floor((bh - 22) / lineH));
    ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';

    for (let i = 0; i < maxLines; i++) {
      const y = by + 6 + i * lineH;
      // Line number
      ctx.fillStyle = isDark ? '#475569' : '#94a3b8';
      ctx.fillText(String(i + 1).padStart(2, ' '), bx + 6, y);

      let x = bx + 28;
      for (const tok of art.previewRuns[i]) {
        if (x > bx + bw - 8) break;
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, x, y);
        x += ctx.measureText(tok.text).width;
      }
    }

    // Footer file & line count
    ctx.fillStyle = isDark ? '#64748b' : '#64748b';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.fillText(`${art.fileName} · ${art.lines.length} lines · Zoom in or click for interactive view`, bx + 6, by + bh - 13, bw - 12);
  }

  private drawPreviewWireframeBody(
    ctx: CanvasRenderingContext2D,
    state: StudioState,
    card: SpatialCanvasCard,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    lod: number,
    isDark: boolean
  ): void {
    const found = card.moduleId ? findModuleInSolution(state.solution, card.moduleId) : null;
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    this.roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.2)' : 'rgba(148,163,184,0.35)';
    ctx.stroke();

    if (!found) return;
    const resolved = resolveModuleGraph(state.solution, found.module.id, found.module.graph);
    const rtState = getModuleRuntimeState(state, found.module.id, resolved);
    const summary = evaluateModuleSummary(resolved, rtState);

    // Wireframe top header block
    ctx.fillStyle = isDark ? 'rgba(99, 102, 241, 0.22)' : 'rgba(99, 102, 241, 0.14)';
    this.roundRectPath(ctx, bx + 10, by + 10, bw - 20, 26, 6);
    ctx.fill();
    ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(found.module.graph.title || found.module.name, bx + 18, by + 23, bw - 36);

    // Live wireframe widgets preview
    let cy = by + 46;
    const stateEntries = summary.states.slice(0, 4);
    for (const st of stateEntries) {
      if (cy + 24 > by + bh - 26) break;
      ctx.fillStyle = isDark ? 'rgba(30, 41, 59, 0.85)' : '#ffffff';
      this.roundRectPath(ctx, bx + 10, cy, bw - 20, 22, 5);
      ctx.fill();
      if (lod >= 2) {
        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.fillText(`${st.name}:`, bx + 16, cy + 11, 90);
        ctx.fillStyle = isDark ? '#34d399' : '#059669';
        ctx.fillText(st.value, bx + 108, cy + 11, bw - 126);
      }
      cy += 27;
    }

    // Wireframe action button row
    if (cy + 26 < by + bh - 12) {
      const actions = getNodesByKind(found.module.graph.nodes, 'action').slice(0, 3);
      let ax = bx + 10;
      for (const act of actions) {
        const aw = Math.min(92, (bw - 20 - (actions.length - 1) * 6) / Math.max(1, actions.length));
        ctx.fillStyle = card.kind === 'design' ? '#ec4899' : '#10b981';
        this.roundRectPath(ctx, ax, cy + 4, aw, 22, 6);
        ctx.fill();
        if (lod >= 2) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 10px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(act.name, ax + aw / 2, cy + 15, aw - 8);
          ctx.textAlign = 'left';
        }
        ax += aw + 6;
      }
    }

    ctx.fillStyle = summary.allHold ? '#10b981' : '#ef4444';
    ctx.font = '600 9.5px Inter, system-ui, sans-serif';
    ctx.fillText(
      `${summary.allHold ? '✓ All invariants hold' : '✗ Invariant violated'} · Zoom in / click to interact live`,
      bx + 10,
      by + bh - 10,
      bw - 20
    );
  }

  private drawPanelSummaryBody(
    ctx: CanvasRenderingContext2D,
    state: StudioState,
    card: SpatialCanvasCard,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    isDark: boolean
  ): void {
    const pk = card.panelKind || 'debug';
    const meta = SPATIAL_PANEL_META[pk];
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    this.roundRectPath(ctx, bx, by, bw, bh, 6);
    ctx.fill();

    ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(meta.description, bx + 10, by + 10, bw - 20);

    let line1 = '';
    let line2 = '';
    if (pk === 'debug') {
      line1 = `Status: ${state.debug.paused ? '⏸ Paused' : '▶ Running'} · Breakpoints: ${state.debug.breakpoints.size}`;
      line2 = `Trace Steps: ${state.runtimeTrace.length} · Watches: ${state.debug.watches.length}`;
    } else if (pk === 'monitor') {
      line1 = `Timeline Step #${state.runtimeTraceIndex + 1} / ${state.runtimeTrace.length}`;
      line2 = `Last Action: ${state.lastAction || 'Initial State'}`;
    } else if (pk === 'proofs') {
      line1 = `Lean 4 Kernel: ${state.leanProof.status.toUpperCase()}`;
      line2 = `Invariants in active graph: ${getNodesByKind(state.nodes, 'invariant').length}`;
    } else if (pk === 'console') {
      const sv = state.solutionVerification;
      line1 = sv ? `Solution: ${sv.errorCount} err · ${sv.warningCount} warn` : 'Verification ready';
      line2 = `Modules checked: ${sv?.moduleResults.size ?? getAllModules(state.solution).length}`;
    } else {
      line1 = `Active Module: ${state.appTitle}`;
      line2 = `Click or zoom in to use ${meta.label} live on canvas`;
    }

    ctx.fillStyle = meta.color;
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(line1, bx + 10, by + 36, bw - 20);
    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.fillText(line2, bx + 10, by + 56, bw - 20);
  }

  private drawNoteBody(
    ctx: CanvasRenderingContext2D,
    card: SpatialCanvasCard,
    bx: number,
    by: number,
    bw: number,
    bh: number,
    isDark: boolean
  ): void {
    const lines = (card.noteText || 'Double-click or zoom in to edit note…').split('\n');
    ctx.fillStyle = isDark ? '#fef08a' : '#713f12';
    ctx.font = '500 11.5px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    let y = by + 4;
    for (const ln of lines) {
      if (y + 15 > by + bh) break;
      ctx.fillText(ln, bx + 4, y, bw - 8);
      y += 16;
    }
  }

  /* -------------------------------------------------------------------------
   * POOLED INTERACTIVE DOM PORTAL (LOD 3 & FOCUSED CARDS ONLY!)
   * ----------------------------------------------------------------------- */

  private clearMountedDomCards(): void {
    for (const entry of this.mountedDomCards.values()) {
      entry.el.remove();
    }
    this.mountedDomCards.clear();
  }

  private syncDomCardGeometry(card: SpatialCanvasCard): void {
    const entry = this.mountedDomCards.get(card.id);
    if (!entry) return;
    entry.el.style.left = `${card.x}px`;
    entry.el.style.top = `${card.y}px`;
    entry.el.style.width = `${card.width}px`;
    entry.el.style.height = `${card.collapsed ? 46 : card.height}px`;
    entry.el.style.zIndex = String(card.zIndex ?? 1);
  }

  private syncMountedDomCards(forceRebuild: boolean, visibleCards?: SpatialCanvasCard[], vw = 1200, vh = 800): void {
    if (!this.state || !this.domLayerEl) return;
    const canvas = this.ensureActiveCanvas(this.state);
    const filter = this.getFilterState(canvas);

    // Decide which visible non-group cards qualify for interactive DOM mounting:
    // - Uses hysteresis-stabilized LOD (`this.currentLod`) so zooming across 0.76-0.86 never flickers/pops!
    // - At LOD 3 (Interactive): up to MAX_ACTIVE_DOM_CARDS closest to viewport center (sticky for already-mounted cards)
    // - At LOD 2 (Detail): ONLY the explicitly focused/pinned card (if visible) so users can interact cleanly
    const candidates: SpatialCanvasCard[] = [];
    const list = visibleCards ?? canvas.cards.filter((c) => this.cachedFilterEval.visibleIds.has(c.id));
    const centerWorldX = (vw / 2 - this.panX) / this.zoom;
    const centerWorldY = (vh / 2 - this.panY) / this.zoom;

    if (this.currentLod === 3) {
      const nonGroup = list.filter((c) => c.kind !== 'group' && !c.collapsed);
      nonGroup.sort((a, b) => {
        const aPri =
          (a.id === this.focusedCardId ? -1e9 : 0) +
          (a.pinned ? -5e8 : 0) +
          (this.selectedCardIds.has(a.id) ? -1e7 : 0) +
          (this.mountedDomCards.has(a.id) ? -2e6 : 0);
        const bPri =
          (b.id === this.focusedCardId ? -1e9 : 0) +
          (b.pinned ? -5e8 : 0) +
          (this.selectedCardIds.has(b.id) ? -1e7 : 0) +
          (this.mountedDomCards.has(b.id) ? -2e6 : 0);
        if (aPri !== bPri) return aPri - bPri;
        const da = Math.hypot(a.x + a.width / 2 - centerWorldX, a.y + a.height / 2 - centerWorldY);
        const db = Math.hypot(b.x + b.width / 2 - centerWorldX, b.y + b.height / 2 - centerWorldY);
        return da - db;
      });
      candidates.push(...nonGroup.slice(0, MAX_ACTIVE_DOM_CARDS));
    } else if (this.currentLod === 2) {
      for (const c of list) {
        if (c.kind === 'group' || c.collapsed) continue;
        if (c.id === this.focusedCardId || c.pinned) {
          candidates.push(c);
          if (candidates.length >= 3) break;
        }
      }
    }

    const desiredIds = new Set(candidates.map((c) => c.id));

    // Unmount cards that left viewport or dropped below LOD threshold
    for (const [cid, mounted] of this.mountedDomCards.entries()) {
      if (!desiredIds.has(cid)) {
        mounted.el.remove();
        this.mountedDomCards.delete(cid);
      }
    }

    const activeFocusId = this.focusedCardId || (this.selectedCardIds.size === 1 ? [...this.selectedCardIds][0] : null);
    const neighborhood =
      activeFocusId && filter.focusSemanticNeighborhood
        ? computeSemanticNeighborhood(activeFocusId, this.cachedLinks)
        : null;

    for (const card of candidates) {
      const modVer = card.moduleId ? findModuleInSolution(this.state.solution, card.moduleId)?.module.version ?? 0 : 0;
      const sig = `${card.title}:${card.kind}:${card.codeTarget || ''}:${card.panelKind || ''}:${card.collapsed ? 1 : 0}:${card.locked ? 1 : 0}:${modVer}:${this.state.runtimeStep}:${this.state.runtimeTraceIndex}:${this.state.debug.paused ? 1 : 0}:${this.state.leanProof.status}`;
      const existing = this.mountedDomCards.get(card.id);

      const isSelected = this.selectedCardIds.has(card.id);
      const isDimmed =
        this.cachedFilterEval.dimmedIds.has(card.id) ||
        Boolean(neighborhood && !neighborhood.relatedCardIds.has(card.id));

      if (existing && !forceRebuild && existing.sig === sig) {
        this.syncDomCardGeometry(card);
        existing.el.classList.toggle('is-selected', isSelected);
        existing.el.classList.toggle('is-dimmed', isDimmed);
        existing.el.classList.toggle('is-link-src', this.linkSourceCardId === card.id);
        continue;
      }

      const el = existing?.el || document.createElement('section');
      el.className = `sc-card sc-card-${card.kind}${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}${this.linkSourceCardId === card.id ? ' is-link-src' : ''}`;
      el.dataset.scCardId = card.id;
      el.style.setProperty('--sc-accent', card.color || SPATIAL_CARD_KIND_META[card.kind].color);
      this.populateInteractiveCardEl(el, card, this.state);
      this.syncDomCardGeometry(card);

      if (!existing) {
        el.classList.add('sc-card-entering');
        this.domLayerEl.appendChild(el);
        requestAnimationFrame(() => {
          el.classList.remove('sc-card-entering');
        });
      }
      this.mountedDomCards.set(card.id, { el, sig });
    }
  }

  private populateInteractiveCardEl(el: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const kindMeta = SPATIAL_CARD_KIND_META[card.kind];
    const badge =
      card.kind === 'code' && card.codeTarget
        ? getCodeTargetMeta(card.codeTarget).shortLabel
        : card.kind === 'panel' && card.panelKind
          ? SPATIAL_PANEL_META[card.panelKind].shortLabel
          : card.moduleKind || kindMeta.shortLabel;

    el.innerHTML = `
      <header class="sc-card-head">
        <span class="sc-card-title" title="${escapeHtml(card.title)}">${escapeHtml(card.title)}</span>
        <span class="sc-card-badge">${escapeHtml(badge)}</span>
        <span class="sc-card-acts">
          ${card.moduleId ? `<button type="button" class="sc-card-act" data-sc-act="open" title="Open module in editor">↗</button>` : ''}
          <button type="button" class="sc-card-act" data-sc-act="collapse" title="Collapse card">${card.collapsed ? '▸' : '▾'}</button>
          <button type="button" class="sc-card-act" data-sc-act="close" title="Remove from canvas">×</button>
        </span>
      </header>
      <div class="sc-card-body sc-card-body-interactive"></div>
      ${!card.locked ? `<div class="sc-resize-handle" data-sc-resize="${escapeHtml(card.id)}" title="Drag to resize"></div>` : ''}
    `;

    el.querySelectorAll<HTMLButtonElement>('[data-sc-act]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.scAct;
        const canvas = this.ensureActiveCanvas(state);
        if (act === 'open' && card.moduleId) {
          if (card.kind === 'code' && card.codeTarget) {
            this.callbacks?.openCodeDocumentTab?.(card.codeTarget as CodeTarget);
          } else {
            this.callbacks?.openModuleTab(card.moduleId);
          }
        } else if (act === 'collapse') {
          this.pushUndo(canvas);
          card.collapsed = !card.collapsed;
          this.markCanvasMutated(canvas);
        } else if (act === 'close') {
          this.pushUndo(canvas);
          canvas.cards = canvas.cards.filter((c) => c.id !== card.id);
          canvas.links = canvas.links.filter((l) => l.fromCardId !== card.id && l.toCardId !== card.id);
          this.selectedCardIds.delete(card.id);
          if (this.focusedCardId === card.id) this.focusedCardId = null;
          this.markCanvasMutated(canvas);
        }
      });
    });

    const body = el.querySelector<HTMLElement>('.sc-card-body');
    if (!body) return;

    if (card.kind === 'code' || card.kind === 'spec') {
      this.mountInteractiveCodeCard(body, card, state);
    } else if (card.kind === 'preview') {
      this.mountInteractivePreviewCard(body, card, state);
    } else if (card.kind === 'graph') {
      this.mountInteractiveGraphCard(body, card, state);
    } else if (card.kind === 'design') {
      this.mountInteractiveDesignCard(body, card, state);
    } else if (card.kind === 'panel') {
      this.mountInteractivePanelCard(body, card, state);
    } else if (card.kind === 'note') {
      this.mountInteractiveNoteCard(body, card, state);
    }
  }

  /** Virtualized Code Card: renders ONLY the visible line slice so 5,000-line generated files scroll at 60fps! */
  private mountInteractiveCodeCard(body: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const isCode = card.kind === 'code';
    const target = (card.codeTarget || 'lean') as CodeTarget;
    const art =
      isCode && card.moduleId
        ? this.getCodeArtifact(state, card.moduleId, target)
        : this.getSpecArtifact(state, card);

    body.innerHTML = `
      <div class="sc-code-bar">
        ${isCode ? `<select class="sc-code-target-sel" aria-label="Code target">${buildGroupedTargetSelectOptionsHtml(target)}</select>` : `<span class="sc-code-fname">${escapeHtml(art.fileName)}</span>`}
        <span class="sc-code-lines-pill">${art.lines.length} ln</span>
        <button type="button" class="sc-btn sc-btn-xs" data-sc-copy>Copy</button>
      </div>
      <div class="sc-code-vscroll">
        <div class="sc-code-spacer" style="height:${Math.max(120, art.lines.length * VIRTUAL_CODE_LINE_HEIGHT)}px">
          <div class="sc-code-slice"></div>
        </div>
      </div>
    `;

    const sel = body.querySelector<HTMLSelectElement>('.sc-code-target-sel');
    sel?.addEventListener('change', () => {
      const nextTarget = sel.value as CodeTarget;
      const canvas = this.ensureActiveCanvas(state);
      card.codeTarget = nextTarget;
      const mod = card.moduleId ? findModuleInSolution(state.solution, card.moduleId)?.module : null;
      const meta = getCodeTargetMeta(nextTarget);
      card.title = mod ? `${mod.name} · ${meta.shortLabel}` : meta.shortLabel;
      this.markCanvasMutated(canvas);
    });

    body.querySelector<HTMLButtonElement>('[data-sc-copy]')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(art.code);
      showToast(`Copied ${art.fileName} (${art.lines.length} lines)`);
    });

    const scroller = body.querySelector<HTMLElement>('.sc-code-vscroll')!;
    const sliceEl = body.querySelector<HTMLElement>('.sc-code-slice')!;
    const isDark = document.documentElement.dataset.theme !== 'light';

    const renderVisibleLines = () => {
      const top = scroller.scrollTop;
      const vh = scroller.clientHeight || 220;
      const start = Math.max(0, Math.floor(top / VIRTUAL_CODE_LINE_HEIGHT) - 4);
      const end = Math.min(art.lines.length, Math.ceil((top + vh) / VIRTUAL_CODE_LINE_HEIGHT) + 6);
      sliceEl.style.transform = `translateY(${start * VIRTUAL_CODE_LINE_HEIGHT}px)`;
      const rows: string[] = [];
      for (let i = start; i < end; i++) {
        const runs = i < art.previewRuns.length ? art.previewRuns[i] : tokenizeFastLine(art.lines[i], isDark);
        const spans = runs
          .map((r) => `<span style="color:${r.color}">${escapeHtml(r.text)}</span>`)
          .join('');
        rows.push(`<div class="sc-code-ln"><span class="sc-code-num">${i + 1}</span><span class="sc-code-txt">${spans}</span></div>`);
      }
      sliceEl.innerHTML = rows.join('');
    };

    scroller.addEventListener('scroll', renderVisibleLines, { passive: true });
    renderVisibleLines();
  }

  private mountInteractivePreviewCard(body: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const found = card.moduleId ? findModuleInSolution(state.solution, card.moduleId) : null;
    if (!found) {
      body.innerHTML = `<div class="sc-empty-msg">Linked module not found in solution.</div>`;
      return;
    }
    const resolved = resolveModuleGraph(state.solution, found.module.id, found.module.graph);
    const host = document.createElement('div');
    host.className = 'sc-live-preview-host sc-card-scroll';
    body.appendChild(host);

    const renderPreview = () => {
      const curState = getModuleRuntimeState(state, found.module.id, resolved);
      renderLiveModuleUi({
        mountEl: host,
        graph: resolved,
        rtState: curState,
        locale: state.previewLocale,
        onStateMutated: (nextState, actionName, actionNodeId) => {
          const prevState = cloneGraph(curState);
          state.moduleRuntimeStates.set(found.module.id, nextState);
          propagateWorkflowEffects(state, found.module.id, nextState, actionName);
          if (found.module.id === state.activeModuleId) {
            state.runtimeState = nextState;
            recordRuntimeStep(state, actionName, prevState, { sourceNodeId: actionNodeId });
            this.callbacks?.renderDebugger();
            this.callbacks?.renderRuntimeMonitor?.();
          }
          renderPreview();
          this.syncMountedDomCards(true);
          this.requestFrame(false);
        },
        onNavigateModule: (targetModId) => {
          const canvas = this.ensureActiveCanvas(state);
          const targetCard = canvas.cards.find((c) => c.moduleId === targetModId);
          if (targetCard) this.zoomToCard(targetCard, 1.0);
          else this.callbacks?.openModuleTab(targetModId);
        }
      });
    };
    renderPreview();
  }

  private mountInteractiveGraphCard(body: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const found = card.moduleId ? findModuleInSolution(state.solution, card.moduleId) : null;
    if (!found) {
      body.innerHTML = `<div class="sc-empty-msg">Module removed from solution.</div>`;
      return;
    }
    const mg = this.getMiniGraph(state, found.module.id);
    const resolved = resolveModuleGraph(state.solution, found.module.id, found.module.graph);
    const rtState = getModuleRuntimeState(state, found.module.id, resolved);
    const summary = evaluateModuleSummary(resolved, rtState);
    const stateChips = summary.states
      .slice(0, 6)
      .map((st) => `<span class="sc-kv-chip"><b>${escapeHtml(st.name)}</b>=${escapeHtml(st.value)}</span>`)
      .join('');

    body.innerHTML = `
      <div class="sc-graph-card-inner sc-card-scroll">
        <canvas class="sc-graph-mini-canvas" width="316" height="122"></canvas>
        <div class="sc-graph-kv-row">${stateChips || '<span class="sc-muted">Stateless / declarative module</span>'}</div>
        <div class="sc-graph-footer-acts">
          <span class="sc-inv-pill ${summary.allHold ? 'ok' : 'err'}">${summary.allHold ? '✓ Verified' : '✗ Violated'} · ${mg?.nodeCount ?? 0}n</span>
          <button type="button" class="sc-btn sc-btn-xs" data-sc-spawn="preview">+ Preview</button>
          <button type="button" class="sc-btn sc-btn-xs" data-sc-spawn="code">+ Code ▾</button>
          <button type="button" class="sc-btn sc-btn-xs sc-btn-accent" data-sc-spawn="edit">Edit Graph</button>
        </div>
      </div>
    `;

    const miniCanvas = body.querySelector<HTMLCanvasElement>('.sc-graph-mini-canvas');
    if (miniCanvas && mg) {
      const ctx = miniCanvas.getContext('2d');
      if (ctx) {
        const isDark = document.documentElement.dataset.theme !== 'light';
        this.drawMiniGraphBody(ctx, state, found.module.id, 0, 0, miniCanvas.width, miniCanvas.height, 2, isDark);
      }
    }

    body.querySelectorAll<HTMLButtonElement>('[data-sc-spawn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.dataset.scSpawn;
        if (act === 'edit') {
          this.callbacks?.openModuleTab(found.module.id);
        } else if (act === 'preview') {
          this.spawnLinkedCard(card, 'preview');
        } else if (act === 'code') {
          this.openPickCodeTargetForCardMenu(btn, card);
        }
      });
    });
  }

  private mountInteractiveDesignCard(body: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const found = card.moduleId ? findModuleInSolution(state.solution, card.moduleId) : null;
    if (!found) {
      body.innerHTML = `<div class="sc-empty-msg">Module not found.</div>`;
      return;
    }
    const viewNodes = found.module.graph.nodes.filter(
      (n) => n.kind.startsWith('view_') || n.kind === 'container' || n.kind === 'button' || n.kind === 'text' || n.kind === 'input'
    );
    body.innerHTML = `
      <div class="sc-design-inner sc-card-scroll">
        <div class="sc-design-tree">
          ${viewNodes
            .slice(0, 14)
            .map(
              (n) =>
                `<div class="sc-design-row"><span class="sc-design-kind">${escapeHtml(n.kind)}</span><span class="sc-design-name">${escapeHtml((n as { name?: string; text?: string }).name || (n as { text?: string }).text || n.id)}</span></div>`
            )
            .join('') || '<div class="sc-muted">No visual nodes in module</div>'}
        </div>
        <div class="sc-graph-footer-acts">
          <span class="sc-muted">${viewNodes.length} visual nodes</span>
          <button type="button" class="sc-btn sc-btn-xs sc-btn-accent" data-sc-open-design>Open Vector Design</button>
        </div>
      </div>
    `;
    body.querySelector<HTMLButtonElement>('[data-sc-open-design]')?.addEventListener('click', () => {
      this.callbacks?.openModuleTab(found.module.id);
      this.callbacks?.setCenterStageMode('design');
    });
  }

  /** Embedded Functional Studio Panels right inside the Infinite Canvas! */
  private mountInteractivePanelCard(body: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const pk = card.panelKind || 'debug';
    body.classList.add('sc-card-scroll');

    if (pk === 'debug') {
      const entry = state.runtimeTrace[state.runtimeTraceIndex];
      const steps = entry?.executionSteps || [];
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-row">
            <span class="sc-inv-pill ${state.debug.paused ? 'warn' : 'ok'}">${state.debug.paused ? '⏸ Paused' : '▶ Live'}</span>
            <button type="button" class="sc-btn sc-btn-xs" data-sc-dbg="prev">← Step</button>
            <button type="button" class="sc-btn sc-btn-xs" data-sc-dbg="next">Step →</button>
            <button type="button" class="sc-btn sc-btn-xs" data-sc-dbg="cont">▶ Resume</button>
          </div>
          <div class="sc-panel-sub">Execution Path (${steps.length} steps) · Breakpoints: ${state.debug.breakpoints.size}</div>
          <div class="sc-panel-list">
            ${steps
              .slice(0, 10)
              .map(
                (st, i) =>
                  `<div class="sc-panel-item${i === state.debug.activePathStep ? ' active' : ''}"><span>#${i + 1} ${escapeHtml(st.name)}</span><span class="sc-muted">${escapeHtml(st.status)}</span></div>`
              )
              .join('') || '<div class="sc-muted">Trigger an action in any Live Preview or Simulator card to trace execution.</div>'}
          </div>
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-sc-dbg]').forEach((b) => {
        b.addEventListener('click', () => {
          const act = b.dataset.scDbg;
          if (act === 'prev') this.callbacks?.setDebugPathStep(Math.max(0, state.debug.activePathStep - 1), { pause: true });
          else if (act === 'next') this.callbacks?.setDebugPathStep(state.debug.activePathStep + 1, { pause: true });
          else if (act === 'cont') {
            state.debug.paused = false;
            state.debug.activePathStep = -1;
            this.callbacks?.renderDebugger();
          }
          this.syncMountedDomCards(true);
        });
      });
      return;
    }

    if (pk === 'monitor') {
      const maxIdx = Math.max(0, state.runtimeTrace.length - 1);
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-row">
            <span class="sc-muted">Step ${state.runtimeTraceIndex + 1}/${state.runtimeTrace.length}</span>
            <input type="range" class="sc-scrubber" min="0" max="${maxIdx}" value="${state.runtimeTraceIndex}" />
            <button type="button" class="sc-btn sc-btn-xs" data-sc-mon="reset">↺ Reset</button>
          </div>
          <div class="sc-panel-list">
            ${state.runtimeTrace
              .slice(-10)
              .reverse()
              .map((tr) => {
                const idx = state.runtimeTrace.indexOf(tr);
                const diffTxt = tr.diff.slice(0, 2).map((d) => `${d.field}:${String(d.after)}`).join(', ') || 'init';
                return `<button type="button" class="sc-panel-item${idx === state.runtimeTraceIndex ? ' active' : ''}" data-sc-trace-idx="${idx}"><span>#${tr.step} ${escapeHtml(tr.action)}</span><span class="sc-muted">${escapeHtml(diffTxt)}</span></button>`;
              })
              .join('')}
          </div>
        </div>
      `;
      body.querySelector<HTMLInputElement>('.sc-scrubber')?.addEventListener('input', (e) => {
        stopRuntimeReplay(state);
        jumpToRuntimeTrace(state, Number((e.target as HTMLInputElement).value) || 0);
        this.syncMountedDomCards(true);
      });
      body.querySelector<HTMLButtonElement>('[data-sc-mon="reset"]')?.addEventListener('click', () => {
        syncRuntimeStateSchema(state, true);
        this.syncMountedDomCards(true);
      });
      body.querySelectorAll<HTMLButtonElement>('[data-sc-trace-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          stopRuntimeReplay(state);
          jumpToRuntimeTrace(state, Number(b.dataset.scTraceIdx) || 0);
          this.syncMountedDomCards(true);
        });
      });
      return;
    }

    if (pk === 'proofs') {
      const invs = [...getNodesByKind(state.nodes, 'invariant'), ...getNodesByKind(state.nodes, 'proof_rule')];
      const env = evaluateFullEnv(state, state.runtimeState);
      const schemas = getCollectionSchemas(state.nodes);
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-row">
            <span class="sc-inv-pill ${state.leanProof.status === 'proved' ? 'ok' : state.leanProof.status === 'failed' ? 'err' : ''}">Lean 4: ${escapeHtml(state.leanProof.status)}</span>
            <button type="button" class="sc-btn sc-btn-xs sc-btn-accent" data-sc-prove>λ Prove Lean 4</button>
          </div>
          <div class="sc-panel-list">
            ${invs
              .map((inv) => {
                let holds = true;
                try {
                  holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas));
                } catch {
                  holds = false;
                }
                return `<div class="sc-panel-item"><span>${holds ? '✓' : '✗'} ${escapeHtml(inv.name)}</span><code class="sc-muted">${escapeHtml(inv.expr)}</code></div>`;
              })
              .join('') || '<div class="sc-muted">No invariants in active module</div>'}
          </div>
        </div>
      `;
      body.querySelector<HTMLButtonElement>('[data-sc-prove]')?.addEventListener('click', () => {
        this.callbacks?.runLeanProof();
      });
      return;
    }

    if (pk === 'console') {
      const sv = state.solutionVerification;
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-row">
            <span class="sc-inv-pill ${sv && sv.errorCount > 0 ? 'err' : 'ok'}">${sv ? `${sv.errorCount} err · ${sv.warningCount} warn` : 'Ready'}</span>
            <button type="button" class="sc-btn sc-btn-xs" data-sc-verify>Re-Verify All</button>
          </div>
          <div class="sc-panel-list">
            ${state.diagnostics
              .slice(0, 12)
              .map(
                (d) =>
                  `<div class="sc-panel-item"><span>${d.severity === 'error' ? '✗' : '⚠'} ${escapeHtml(d.message)}</span></div>`
              )
              .join('') || '<div class="sc-muted">✓ 0 active diagnostics across solution.</div>'}
          </div>
        </div>
      `;
      body.querySelector<HTMLButtonElement>('[data-sc-verify]')?.addEventListener('click', () => {
        this.callbacks?.verifyEntireSolution();
        this.syncMountedDomCards(true);
      });
      return;
    }

    if (pk === 'simulator') {
      const targetModId = card.moduleId || state.activeModuleId;
      const found = findModuleInSolution(state.solution, targetModId);
      const actions = found ? getNodesByKind(found.module.graph.nodes, 'action') : [];
      const rt = found ? getModuleRuntimeState(state, found.module.id, found.module.graph) : state.runtimeState;
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-sub">Module: <b>${escapeHtml(found?.module.name || state.appTitle)}</b></div>
          <div class="sc-sim-actions">
            ${actions
              .map((a) => `<button type="button" class="sc-btn sc-btn-xs sc-btn-accent" data-sc-sim-act="${escapeHtml(a.name)}">⚡ ${escapeHtml(a.name)}</button>`)
              .join('') || '<span class="sc-muted">No actions defined</span>'}
          </div>
          <div class="sc-panel-list">
            ${Object.entries(rt)
              .slice(0, 10)
              .map(([k, v]) => `<div class="sc-panel-item"><span>${escapeHtml(k)}</span><code class="sc-muted">${escapeHtml(Array.isArray(v) ? `[${v.length} rows]` : String(v))}</code></div>`)
              .join('')}
          </div>
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-sc-sim-act]').forEach((b) => {
        b.addEventListener('click', () => {
          if (!found) return;
          const actName = b.dataset.scSimAct!;
          const resolved = resolveModuleGraph(state.solution, found.module.id, found.module.graph);
          const actionNode = getNodesByKind(resolved.nodes, 'action').find((a) => a.name === actName);
          if (!actionNode) return;
          const cur = getModuleRuntimeState(state, found.module.id, resolved);
          const prevCopy = cloneGraph(cur);
          const next = applyActionToState(resolved, actionNode, cur);
          state.moduleRuntimeStates.set(found.module.id, next);
          if (found.module.id === state.activeModuleId) {
            state.runtimeState = next;
            recordRuntimeStep(state, actName, prevCopy, { sourceNodeId: actionNode.id });
          }
          propagateWorkflowEffects(state, found.module.id, next, actName);
          this.syncMountedDomCards(true);
          this.requestFrame(false);
        });
      });
      return;
    }

    if (pk === 'mcp') {
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-row">
            <input type="text" class="sc-search-input" data-sc-agent-input placeholder="Ask LeanUI Agent about this canvas…" />
            <button type="button" class="sc-btn sc-btn-xs sc-btn-accent" data-sc-agent-go>Run</button>
          </div>
          <div class="sc-panel-list">
            ${state.agentTrace
              .slice(-6)
              .reverse()
              .map((t) => `<div class="sc-panel-item"><span>✦ ${escapeHtml(t.toolName)}</span><span class="sc-muted">${escapeHtml(t.summary || '')}</span></div>`)
              .join('') || '<div class="sc-muted">Launch Inline Agent (⌘I) directly from this canvas.</div>'}
          </div>
        </div>
      `;
      const go = () => {
        const inp = body.querySelector<HTMLInputElement>('[data-sc-agent-input]');
        this.callbacks?.openInlineAgent?.({ initialPrompt: inp?.value || '', source: 'spatial-canvas' });
      };
      body.querySelector<HTMLButtonElement>('[data-sc-agent-go]')?.addEventListener('click', go);
      body.querySelector<HTMLInputElement>('[data-sc-agent-input]')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go();
      });
      return;
    }

    if (pk === 'scm') {
      const commits = Object.values(state.vcs.commits);
      body.innerHTML = `
        <div class="sc-panel-inner">
          <div class="sc-panel-row">
            <span class="sc-muted">Branch: ${escapeHtml(state.vcs.activeBranch)} · ${commits.length} commits</span>
            <button type="button" class="sc-btn sc-btn-xs sc-btn-accent" data-sc-open-diff>Visual Diff…</button>
          </div>
          <div class="sc-panel-list">
            ${commits
              .slice(-6)
              .reverse()
              .map((c) => `<div class="sc-panel-item"><span>⎇ ${escapeHtml(c.message)}</span><span class="sc-muted">${escapeHtml(c.id.slice(0, 7))}</span></div>`)
              .join('') || '<div class="sc-muted">Clean working tree.</div>'}
          </div>
        </div>
      `;
      body.querySelector<HTMLButtonElement>('[data-sc-open-diff]')?.addEventListener('click', () => {
        this.callbacks?.openVisualDiff?.();
      });
      return;
    }

    // Inspector panel
    const selCard = this.focusedCardId
      ? this.ensureActiveCanvas(state).cards.find((c) => c.id === this.focusedCardId)
      : null;
    body.innerHTML = `
      <div class="sc-panel-inner">
        <div class="sc-panel-sub">Active Module: <b>${escapeHtml(state.appTitle)}</b> (${state.nodes.length} nodes)</div>
        ${selCard ? `<div class="sc-panel-item"><span>Focused Card</span><span class="sc-muted">${escapeHtml(selCard.title)}</span></div>` : ''}
        <div class="sc-panel-list">
          ${Object.entries(state.runtimeState)
            .slice(0, 8)
            .map(([k, v]) => `<div class="sc-panel-item"><span>${escapeHtml(k)}</span><code class="sc-muted">${escapeHtml(String(v))}</code></div>`)
            .join('')}
        </div>
      </div>
    `;
  }

  private mountInteractiveNoteCard(body: HTMLElement, card: SpatialCanvasCard, state: StudioState): void {
    const ta = document.createElement('textarea');
    ta.className = 'sc-note-textarea';
    ta.placeholder = 'Write architecture notes, decisions, or review feedback…';
    ta.value = card.noteText || '';
    ta.addEventListener('input', () => {
      card.noteText = ta.value;
      scheduleSolutionAutoSave(state.solution);
    });
    body.appendChild(ta);
  }

  /* -------------------------------------------------------------------------
   * TOOLBAR, FILTER BAR & SEMANTIC CONTEXT HUD SYNC
   * ----------------------------------------------------------------------- */

  private syncToolbarAndFilterUI(): void {
    if (!this.host || !this.state) return;
    const canvas = this.ensureActiveCanvas(this.state);
    const filter = this.getFilterState(canvas);
    const canvases = this.state.solution.canvases ?? [];

    const sel = this.host.querySelector<HTMLSelectElement>('#scCanvasSelect');
    if (sel) {
      sel.innerHTML = canvases
        .map(
          (c) =>
            `<option value="${escapeHtml(c.id)}"${c.id === canvas.id ? ' selected' : ''}>∞ ${escapeHtml(c.name)} (${c.cards.filter((x) => x.kind !== 'group').length})</option>`
        )
        .join('');
    }

    const linkBtn = this.host.querySelector<HTMLButtonElement>('#scLinkModeBtn');
    linkBtn?.classList.toggle('active', this.toolMode === 'link');

    const linkBanner = this.host.querySelector<HTMLElement>('#scLinkBanner');
    if (linkBanner) {
      linkBanner.hidden = this.toolMode !== 'link';
      const txt = this.host.querySelector<HTMLElement>('#scLinkBannerText');
      if (txt) {
        if (this.linkSourceCardId) {
          const src = canvas.cards.find((c) => c.id === this.linkSourceCardId);
          txt.textContent = `Linking from "${src?.title || 'Card'}" → Click target card to connect`;
        } else {
          txt.textContent = 'Link Mode: Click a source card, then click a destination card';
        }
      }
    }

    const focusSemBtn = this.host.querySelector<HTMLButtonElement>('#scFocusSemBtn');
    focusSemBtn?.classList.toggle('active', filter.focusSemanticNeighborhood);

    // Filter badge count
    let activeFilterCount = 0;
    if (filter.scope === 'project' && filter.projectIds.length > 0) activeFilterCount++;
    if (filter.cardKinds.length < ALL_SPATIAL_CARD_KINDS.length) activeFilterCount++;
    if (filter.moduleKinds.length < ALL_SPATIAL_MODULE_KINDS.length) activeFilterCount++;
    if (filter.codeCategories.length > 0) activeFilterCount++;
    if (filter.verificationStatus !== 'all') activeFilterCount++;
    if (filter.searchQuery.trim()) activeFilterCount++;

    const badge = this.host.querySelector<HTMLElement>('#scFilterBadge');
    if (badge) {
      badge.hidden = activeFilterCount === 0;
      badge.textContent = String(activeFilterCount);
    }

    // Sync filter inputs
    const searchEl = this.host.querySelector<HTMLInputElement>('#scSearchInput');
    if (searchEl && searchEl.value !== filter.searchQuery) searchEl.value = filter.searchQuery;
    const scopeEl = this.host.querySelector<HTMLSelectElement>('#scScopeSelect');
    if (scopeEl) scopeEl.value = filter.scope;
    const verEl = this.host.querySelector<HTMLSelectElement>('#scVerifyFilterSelect');
    if (verEl) verEl.value = filter.verificationStatus;
    const modeEl = this.host.querySelector<HTMLSelectElement>('#scFilterModeSelect');
    if (modeEl) modeEl.value = filter.filterMode;

    // Project chips (shown when Scope === project)
    const projWrap = this.host.querySelector<HTMLElement>('#scProjectChipsWrap');
    if (projWrap) {
      projWrap.hidden = filter.scope !== 'project';
      if (filter.scope === 'project') {
        const activeSet = new Set(filter.projectIds);
        projWrap.innerHTML = `<span class="sc-chip-lbl">Projects:</span>${this.state.solution.projects
          .map(
            (p) =>
              `<button type="button" class="sc-chip${activeSet.has(p.id) ? ' active' : ''}" data-sc-fproj="${escapeHtml(p.id)}"><span class="sc-dot" style="background:${escapeHtml(p.color)}"></span>${escapeHtml(p.name)}</button>`
          )
          .join('')}`;
        projWrap.querySelectorAll<HTMLButtonElement>('[data-sc-fproj]').forEach((b) => {
          b.addEventListener('click', () => {
            const pid = b.dataset.scFproj!;
            const next = new Set(this.getFilterState(canvas).projectIds);
            if (next.has(pid)) next.delete(pid);
            else next.add(pid);
            this.updateFilterState(canvas, { projectIds: [...next] });
          });
        });
      }
    }

    // Card Type chips
    const typeWrap = this.host.querySelector<HTMLElement>('#scTypeChipsWrap');
    if (typeWrap) {
      const kSet = new Set(filter.cardKinds);
      typeWrap.innerHTML = `<span class="sc-chip-lbl">Types:</span>${ALL_SPATIAL_CARD_KINDS.map((k) => {
        const m = SPATIAL_CARD_KIND_META[k];
        return `<button type="button" class="sc-chip${kSet.has(k) ? ' active' : ''}" data-sc-fkind="${k}">${m.icon} ${m.shortLabel}</button>`;
      }).join('')}
      <button type="button" class="sc-chip${filter.showAutoLinks ? ' active' : ''}" data-sc-flink="auto">☍ Auto Links</button>
      <button type="button" class="sc-chip${filter.showCustomLinks ? ' active' : ''}" data-sc-flink="custom">☍ Custom Links</button>`;
      typeWrap.querySelectorAll<HTMLButtonElement>('[data-sc-fkind]').forEach((b) => {
        b.addEventListener('click', () => {
          const k = b.dataset.scFkind as SpatialCanvasCardKind;
          const next = new Set(this.getFilterState(canvas).cardKinds);
          if (next.has(k)) next.delete(k);
          else next.add(k);
          this.updateFilterState(canvas, { cardKinds: [...next] });
        });
      });
      typeWrap.querySelectorAll<HTMLButtonElement>('[data-sc-flink]').forEach((b) => {
        b.addEventListener('click', () => {
          const cur = this.getFilterState(canvas);
          if (b.dataset.scFlink === 'auto') this.updateFilterState(canvas, { showAutoLinks: !cur.showAutoLinks });
          else this.updateFilterState(canvas, { showCustomLinks: !cur.showCustomLinks });
        });
      });
    }

    // Module Role chips
    const roleWrap = this.host.querySelector<HTMLElement>('#scRoleChipsWrap');
    if (roleWrap) {
      const rSet = new Set(filter.moduleKinds);
      const roleLabels: Array<[ModuleKind, string]> = [
        ['screen', 'Views'],
        ['viewmodel', 'ViewModels'],
        ['data', 'Models/Data'],
        ['domain', 'Domain'],
        ['service', 'Services'],
        ['component', 'Components'],
        ['control_template', 'Templates'],
        ['proof', 'Proofs'],
        ['design', 'Design']
      ];
      roleWrap.innerHTML = `<span class="sc-chip-lbl">Roles:</span>${roleLabels
        .map(([mk, lbl]) => `<button type="button" class="sc-chip${rSet.has(mk) ? ' active' : ''}" data-sc-frole="${mk}">${lbl}</button>`)
        .join('')}`;
      roleWrap.querySelectorAll<HTMLButtonElement>('[data-sc-frole]').forEach((b) => {
        b.addEventListener('click', () => {
          const mk = b.dataset.scFrole as ModuleKind;
          const next = new Set(this.getFilterState(canvas).moduleKinds);
          if (next.has(mk)) next.delete(mk);
          else next.add(mk);
          this.updateFilterState(canvas, { moduleKinds: [...next] });
        });
      });
    }

    // Codegen Category chips
    const codeCatWrap = this.host.querySelector<HTMLElement>('#scCodeCatChipsWrap');
    if (codeCatWrap) {
      const cSet = new Set(filter.codeCategories);
      const cats = Object.entries(CODEGEN_CATEGORY_META).sort((a, b) => a[1].order - b[1].order);
      codeCatWrap.innerHTML = `<span class="sc-chip-lbl">Code Targets:</span>${cats
        .map(([id, m]) => `<button type="button" class="sc-chip${cSet.has(id) ? ' active' : ''}" data-sc-fcat="${id}">${escapeHtml(m.shortLabel)}</button>`)
        .join('')}`;
      codeCatWrap.querySelectorAll<HTMLButtonElement>('[data-sc-fcat]').forEach((b) => {
        b.addEventListener('click', () => {
          const cid = b.dataset.scFcat!;
          const next = new Set(this.getFilterState(canvas).codeCategories);
          if (next.has(cid)) next.delete(cid);
          else next.add(cid);
          this.updateFilterState(canvas, { codeCategories: [...next] });
        });
      });
    }
  }

  private syncSemanticHud(): void {
    const hud = this.host?.querySelector<HTMLElement>('#scSemanticHud');
    if (!hud || !this.state) return;
    const canvas = this.ensureActiveCanvas(this.state);
    if (this.selectedCardIds.size === 0) {
      hud.hidden = true;
      return;
    }

    if (this.selectedCardIds.size > 1) {
      hud.hidden = false;
      hud.innerHTML = `
        <span class="sc-hud-title">${this.selectedCardIds.size} cards selected</span>
        <button type="button" class="sc-btn sc-btn-xs" data-sc-hud="group">▢ Group Selected</button>
        <button type="button" class="sc-btn sc-btn-xs sc-btn-danger" data-sc-hud="delete">Delete</button>
      `;
      hud.querySelector<HTMLButtonElement>('[data-sc-hud="group"]')?.addEventListener('click', () => this.groupSelectedCards(canvas));
      hud.querySelector<HTMLButtonElement>('[data-sc-hud="delete"]')?.addEventListener('click', () => this.deleteSelectedCards(canvas));
      return;
    }

    const cid = [...this.selectedCardIds][0];
    const card = canvas.cards.find((c) => c.id === cid);
    if (!card) {
      hud.hidden = true;
      return;
    }
    const nb = computeSemanticNeighborhood(card.id, this.cachedLinks);
    const proj = card.projectId ? this.state.solution.projects.find((p) => p.id === card.projectId) : null;

    hud.hidden = false;
    hud.innerHTML = `
      <span class="sc-hud-meta">
        <b>${escapeHtml(card.title)}</b>
        ${proj ? `<span class="sc-hud-pill"><span class="sc-dot" style="background:${escapeHtml(proj.color)}"></span>${escapeHtml(proj.name)}</span>` : ''}
        <span class="sc-hud-pill">↑ ${nb.upstreamIds.size} in · ↓ ${nb.downstreamIds.size} out</span>
      </span>
      <span class="sc-hud-acts">
        ${card.moduleId ? `<button type="button" class="sc-btn sc-btn-xs" data-sc-hud="open">Open Source</button>` : ''}
        ${card.moduleId ? `<button type="button" class="sc-btn sc-btn-xs" data-sc-hud="add-preview">+ Preview</button>` : ''}
        ${card.moduleId ? `<button type="button" class="sc-btn sc-btn-xs" data-sc-hud="add-code">+ Code ▾</button>` : ''}
        <button type="button" class="sc-btn sc-btn-xs" data-sc-hud="link">☍ Link</button>
        <button type="button" class="sc-btn sc-btn-xs" data-sc-hud="lock">${card.locked ? '🔓 Unlock' : '🔒 Lock'}</button>
        <button type="button" class="sc-btn sc-btn-xs sc-btn-danger" data-sc-hud="delete">×</button>
      </span>
    `;

    hud.querySelector<HTMLButtonElement>('[data-sc-hud="open"]')?.addEventListener('click', () => {
      if (card.kind === 'code' && card.codeTarget) this.callbacks?.openCodeDocumentTab?.(card.codeTarget as CodeTarget);
      else if (card.moduleId) this.callbacks?.openModuleTab(card.moduleId);
    });
    hud.querySelector<HTMLButtonElement>('[data-sc-hud="add-preview"]')?.addEventListener('click', () => this.spawnLinkedCard(card, 'preview'));
    hud.querySelector<HTMLButtonElement>('[data-sc-hud="add-code"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openPickCodeTargetForCardMenu(e.currentTarget as HTMLElement, card);
    });
    hud.querySelector<HTMLButtonElement>('[data-sc-hud="link"]')?.addEventListener('click', () => {
      this.toolMode = 'link';
      this.linkSourceCardId = card.id;
      this.syncToolbarAndFilterUI();
    });
    hud.querySelector<HTMLButtonElement>('[data-sc-hud="lock"]')?.addEventListener('click', () => {
      this.pushUndo(canvas);
      card.locked = !card.locked;
      this.markCanvasMutated(canvas);
    });
    hud.querySelector<HTMLButtonElement>('[data-sc-hud="delete"]')?.addEventListener('click', () => this.deleteSelectedCards(canvas));
  }

  /* -------------------------------------------------------------------------
   * MENUS (ADD CARD, ORGANIZE, ACTIONS, CONTEXT MENUS)
   * ----------------------------------------------------------------------- */

  private openAddCardMenu(anchor: HTMLElement, atWorldPos?: { x: number; y: number }): void {
    if (!this.state) return;
    const state = this.state;
    const canvas = this.ensureActiveCanvas(state);
    const pos = atWorldPos || this.getViewportCenterWorld();
    const mods = getAllModules(state.solution);

    const addModuleCard = (moduleId: string, kind: 'graph' | 'preview' | 'design' | 'spec') => {
      const found = findModuleInSolution(state.solution, moduleId);
      if (!found) return;
      this.pushUndo(canvas);
      const def = SPATIAL_CARD_DEFAULT_SIZES[kind];
      const card: SpatialCanvasCard = {
        id: uid(`sc_${kind[0]}`),
        kind,
        title: kind === 'graph' ? found.module.name : kind === 'spec' ? `${found.module.name}.leanui.json` : `${found.module.name} ${kind === 'preview' ? 'Preview' : 'Design'}`,
        subtitle: `${found.project.name} · ${found.module.folder}`,
        x: Math.round(pos.x - def.width / 2),
        y: Math.round(pos.y - def.height / 2),
        ...def,
        zIndex: this.nextZIndex(canvas),
        color: kind === 'graph' ? found.project.color : SPATIAL_CARD_KIND_META[kind].color,
        projectId: found.project.id,
        moduleId: found.module.id,
        moduleKind: found.module.kind,
        ...(kind === 'spec' ? { specFormat: 'leanui_json' as const } : {})
      };
      canvas.cards.push(card);
      this.selectedCardIds = new Set([card.id]);
      this.focusedCardId = card.id;
      this.markCanvasMutated(canvas);
    };

    const addCodeCard = (target: CodeTarget) => {
      const modId = state.activeModuleId || mods[0]?.module.id;
      const found = modId ? findModuleInSolution(state.solution, modId) : null;
      if (!found) return;
      this.pushUndo(canvas);
      const def = SPATIAL_CARD_DEFAULT_SIZES.code;
      const meta = getCodeTargetMeta(target);
      const card: SpatialCanvasCard = {
        id: uid('sc_c'),
        kind: 'code',
        title: `${found.module.name} · ${meta.shortLabel}`,
        subtitle: `${found.project.name} · ${meta.shortLabel}`,
        x: Math.round(pos.x - def.width / 2),
        y: Math.round(pos.y - def.height / 2),
        ...def,
        zIndex: this.nextZIndex(canvas),
        color: '#0ea5e9',
        projectId: found.project.id,
        moduleId: found.module.id,
        moduleKind: found.module.kind,
        codeTarget: target
      };
      canvas.cards.push(card);
      this.selectedCardIds = new Set([card.id]);
      this.focusedCardId = card.id;
      this.markCanvasMutated(canvas);
    };

    const addPanelCard = (panelKind: SpatialCanvasPanelKind) => {
      this.pushUndo(canvas);
      const pm = SPATIAL_PANEL_META[panelKind];
      const def = SPATIAL_CARD_DEFAULT_SIZES.panel;
      const card: SpatialCanvasCard = {
        id: uid('sc_pan'),
        kind: 'panel',
        title: pm.label,
        subtitle: pm.description,
        x: Math.round(pos.x - def.width / 2),
        y: Math.round(pos.y - def.height / 2),
        ...def,
        zIndex: this.nextZIndex(canvas),
        color: pm.color,
        panelKind
      };
      canvas.cards.push(card);
      this.selectedCardIds = new Set([card.id]);
      this.focusedCardId = card.id;
      this.markCanvasMutated(canvas);
    };

    const entries: StudioContextMenuEntry[] = [
      { kind: 'heading', label: 'Quick Canvas Artifacts', filterGroup: 'quick' },
      {
        id: 'sc_add_note',
        icon: '✎',
        label: 'Sticky Architecture Note',
        filterGroup: 'quick',
        onSelect: () => {
          this.pushUndo(canvas);
          const def = SPATIAL_CARD_DEFAULT_SIZES.note;
          const c: SpatialCanvasCard = {
            id: uid('sc_note'),
            kind: 'note',
            title: 'Architecture Note',
            x: Math.round(pos.x - def.width / 2),
            y: Math.round(pos.y - def.height / 2),
            ...def,
            zIndex: this.nextZIndex(canvas),
            color: '#eab308',
            noteText: ''
          };
          canvas.cards.push(c);
          this.selectedCardIds = new Set([c.id]);
          this.focusedCardId = c.id;
          this.markCanvasMutated(canvas);
        }
      },
      {
        id: 'sc_add_group',
        icon: '▢',
        label: 'Named Group Frame / Zone',
        filterGroup: 'quick',
        onSelect: () => {
          const title = window.prompt('Group frame name:', 'Feature Domain') || 'Group Frame';
          this.pushUndo(canvas);
          const def = SPATIAL_CARD_DEFAULT_SIZES.group;
          const c: SpatialCanvasCard = {
            id: uid('sc_grp'),
            kind: 'group',
            title,
            x: Math.round(pos.x - def.width / 2),
            y: Math.round(pos.y - def.height / 2),
            ...def,
            zIndex: 0,
            color: '#6366f1'
          };
          canvas.cards.unshift(c);
          this.markCanvasMutated(canvas);
        }
      },
      {
        id: 'sc_add_lakefile',
        icon: 'λ',
        label: 'Solution Lakefile Spec',
        meta: 'lakefile.lean',
        filterGroup: 'quick',
        onSelect: () => {
          this.pushUndo(canvas);
          const def = SPATIAL_CARD_DEFAULT_SIZES.spec;
          const c: SpatialCanvasCard = {
            id: uid('sc_spec'),
            kind: 'spec',
            title: 'lakefile.lean',
            subtitle: state.solution.name,
            x: Math.round(pos.x - def.width / 2),
            y: Math.round(pos.y - def.height / 2),
            ...def,
            zIndex: this.nextZIndex(canvas),
            color: '#8b5cf6',
            specFormat: 'lakefile'
          };
          canvas.cards.push(c);
          this.selectedCardIds = new Set([c.id]);
          this.focusedCardId = c.id;
          this.markCanvasMutated(canvas);
        }
      },
      { kind: 'separator', filterGroup: 'quick' },
      { kind: 'heading', label: 'Add Embedded Studio Panels (Live)', filterGroup: ['quick', 'panels'] },
      ...(Object.keys(SPATIAL_PANEL_META) as SpatialCanvasPanelKind[]).map((pk) => ({
        id: `sc_add_pan_${pk}`,
        icon: SPATIAL_PANEL_META[pk].icon,
        label: SPATIAL_PANEL_META[pk].label,
        meta: 'Live Panel',
        filterGroup: ['quick', 'panels'],
        keywords: `panel tool ${pk} ${SPATIAL_PANEL_META[pk].description}`,
        onSelect: () => addPanelCard(pk)
      })),
      { kind: 'heading', label: `Add Module Graph (${mods.length})`, filterGroup: 'graphs' },
      ...mods.slice(0, 80).map(({ project, module }) => ({
        id: `sc_add_g_${module.id}`,
        icon: '◈',
        label: module.name,
        meta: `${project.name} · ${module.kind}`,
        filterGroup: 'graphs',
        keywords: `graph module ${module.name} ${project.name} ${module.folder} ${module.kind}`,
        onSelect: () => addModuleCard(module.id, 'graph')
      })),
      { kind: 'heading', label: `Add Live Interactive Preview`, filterGroup: 'previews' },
      ...mods.slice(0, 60).map(({ project, module }) => ({
        id: `sc_add_p_${module.id}`,
        icon: '▶',
        label: `${module.name} Preview`,
        meta: project.name,
        filterGroup: 'previews',
        keywords: `preview ui live ${module.name} ${project.name}`,
        onSelect: () => addModuleCard(module.id, 'preview')
      })),
      ...buildCategorizedCodeTargetMenuEntries(state, {
        idPrefix: 'sc_add_code',
        onSelect: (t) => addCodeCard(t)
      })
    ];

    openAnchoredToolbarMenu(anchor, entries, 'spatial-canvas-add', {
      searchable: true,
      searchPlaceholder: `Add graph, preview, panel, or ${ALL_CODE_TARGETS.length} code targets…`,
      defaultFilterTab: 'quick',
      filterTabs: [
        { id: 'quick', label: 'Quick & Panels' },
        { id: 'graphs', label: 'Graphs', count: Math.min(80, mods.length) },
        { id: 'previews', label: 'Previews', count: Math.min(60, mods.length) },
        { id: 'all', label: 'Code Targets', count: ALL_CODE_TARGETS.length }
      ]
    });
  }

  private openPickCodeTargetForCardMenu(anchor: HTMLElement, sourceCard: SpatialCanvasCard): void {
    if (!this.state) return;
    const state = this.state;
    const entries = buildCategorizedCodeTargetMenuEntries(state, {
      idPrefix: 'sc_spawn_code',
      coreGroupId: 'core',
      onSelect: (target) => this.spawnLinkedCard(sourceCard, 'code', target)
    });
    const tabs = buildCodeTargetFilterTabs({
      leadingTabs: [{ id: 'core', label: 'Core (5)' }],
      includeFormalTab: false,
      includeAllTab: true
    });
    openAnchoredToolbarMenu(anchor, entries, 'sc-spawn-code-menu', {
      searchable: true,
      searchPlaceholder: `Generate code card for ${sourceCard.title}…`,
      defaultFilterTab: 'core',
      filterTabs: tabs
    });
  }

  private openOrganizeMenu(anchor: HTMLElement): void {
    if (!this.state) return;
    const canvas = this.ensureActiveCanvas(this.state);
    const run = (mode: SpatialCanvasLayoutMode, label: string) => {
      this.pushUndo(canvas);
      autoOrganizeSpatialCanvas(canvas, this.state!.solution, mode);
      this.markCanvasMutated(canvas);
      this.fitVisibleCards();
      showToast(`Organized canvas: ${label}`);
    };
    openAnchoredToolbarMenu(
      anchor,
      [
        { kind: 'heading', label: 'Auto-Organize Spatial Layout' },
        { id: 'sc_org_mvvm', icon: '◫', label: 'MVVM Architecture Pipeline', meta: 'Models → VMs → Views → Code', checked: canvas.layoutMode === 'mvvm_pipeline', onSelect: () => run('mvvm_pipeline', 'MVVM Pipeline') },
        { id: 'sc_org_proj', icon: '⊞', label: 'By Project Swimlanes', meta: 'Horizontal project bands', checked: canvas.layoutMode === 'project_swimlanes', onSelect: () => run('project_swimlanes', 'Project Swimlanes') },
        { id: 'sc_org_sem', icon: '⇢', label: 'Semantic Dependency Flow', meta: 'Topological layers', checked: canvas.layoutMode === 'semantic_flow', onSelect: () => run('semantic_flow', 'Semantic Flow') },
        { id: 'sc_org_grid', icon: '▦', label: 'Compact Masonry Grid', meta: 'High-density scale', checked: canvas.layoutMode === 'compact_grid', onSelect: () => run('compact_grid', 'Compact Grid') },
        { id: 'sc_org_rad', icon: '◎', label: 'Radial Hub & Satellites', meta: 'Concentric rings', checked: canvas.layoutMode === 'radial', onSelect: () => run('radial', 'Radial Hub') }
      ],
      'spatial-canvas-organize'
    );
  }

  private openCanvasActionsMenu(anchor: HTMLElement): void {
    if (!this.state || !this.callbacks) return;
    const state = this.state;
    const canvas = this.ensureActiveCanvas(state);
    openAnchoredToolbarMenu(
      anchor,
      [
        { kind: 'heading', label: `Canvas: ${canvas.name}` },
        {
          id: 'sc_act_rename',
          icon: '✎',
          label: 'Rename Canvas…',
          onSelect: () => {
            const next = window.prompt('Rename Spatial Canvas:', canvas.name);
            if (!next || !next.trim()) return;
            renameSpatialCanvasInSolution(state.solution, canvas.id, next);
            saveSolutionToBrowser(state.solution);
            this.callbacks?.refreshSolutionExplorer?.();
            this.callbacks?.renderDocumentTabs?.();
            this.syncToolbarAndFilterUI();
          }
        },
        {
          id: 'sc_act_dup',
          icon: '⧉',
          label: 'Duplicate Canvas',
          onSelect: () => {
            const dup = duplicateSpatialCanvasInSolution(state.solution, canvas.id);
            if (dup) {
              saveSolutionToBrowser(state.solution);
              this.callbacks?.openSpatialCanvasTab?.(dup.id);
              showToast(`Duplicated canvas as '${dup.name}'`);
            }
          }
        },
        {
          id: 'sc_act_export',
          icon: '⬇',
          label: 'Export Canvas (.leanui-canvas.json)',
          onSelect: () => {
            downloadFile(`${canvas.name}.leanui-canvas.json`, JSON.stringify(canvas, null, 2), 'application/json;charset=utf-8');
          }
        },
        { kind: 'separator' },
        { kind: 'heading', label: 'Scale & Performance Benchmark' },
        {
          id: 'sc_act_bench_200',
          icon: '⚡',
          label: 'Append +200 Scale Benchmark Cards',
          onSelect: () => {
            this.pushUndo(canvas);
            appendSyntheticStressCards(canvas, state.solution, 200);
            this.markCanvasMutated(canvas);
            this.fitVisibleCards();
            showToast(`Added 200 benchmark cards (${canvas.cards.length} total)`);
          }
        },
        {
          id: 'sc_act_bench_1000',
          icon: '⚡',
          label: 'Append +1,000 Hyper-Scale Cards',
          onSelect: () => {
            this.pushUndo(canvas);
            appendSyntheticStressCards(canvas, state.solution, 1000);
            this.markCanvasMutated(canvas);
            this.fitVisibleCards();
            showToast(`Added 1,000 hyper-scale cards (${canvas.cards.length} total)`);
          }
        },
        { kind: 'separator' },
        {
          id: 'sc_act_delete',
          icon: '×',
          label: 'Delete This Canvas',
          tone: 'danger',
          onSelect: () => {
            if (!window.confirm(`Delete canvas '${canvas.name}' from solution?`)) return;
            deleteSpatialCanvasFromSolution(state.solution, canvas.id);
            saveSolutionToBrowser(state.solution);
            this.callbacks?.refreshSolutionExplorer?.();
            this.ensureActiveCanvas(state);
            this.render(state, this.callbacks!);
            showToast(`Deleted canvas '${canvas.name}'`);
          }
        }
      ],
      'spatial-canvas-actions'
    );
  }

  private openCanvasContextMenu(clientX: number, clientY: number, worldPt: { x: number; y: number }): void {
    if (!this.state) return;
    const canvas = this.ensureActiveCanvas(this.state);
    showStudioContextMenu(
      clientX,
      clientY,
      [
        { kind: 'heading', label: `Spatial Canvas · ${canvas.name}` },
        { id: 'sc_ctx_wiz', icon: '✦', label: 'New Canvas Wizard…', tone: 'accent', onSelect: () => openSpatialCanvasWizardModal(this.state!, this.callbacks!) },
        {
          id: 'sc_ctx_note',
          icon: '✎',
          label: 'Add Sticky Note Here',
          onSelect: () => {
            this.pushUndo(canvas);
            const def = SPATIAL_CARD_DEFAULT_SIZES.note;
            canvas.cards.push({ id: uid('sc_note'), kind: 'note', title: 'Note', x: Math.round(worldPt.x), y: Math.round(worldPt.y), ...def, zIndex: this.nextZIndex(canvas), color: '#eab308', noteText: '' });
            this.markCanvasMutated(canvas);
          }
        },
        {
          id: 'sc_ctx_fit',
          icon: '⊞',
          label: 'Fit All Visible Cards',
          shortcut: 'F',
          onSelect: () => this.fitVisibleCards()
        },
        {
          id: 'sc_ctx_org',
          icon: '◫',
          label: 'Re-Organize Layout (MVVM Pipeline)',
          onSelect: () => {
            this.pushUndo(canvas);
            autoOrganizeSpatialCanvas(canvas, this.state!.solution, 'mvvm_pipeline');
            this.markCanvasMutated(canvas);
            this.fitVisibleCards();
          }
        }
      ],
      { scope: 'spatial-canvas-bg' }
    );
  }

  private openCardContextMenu(card: SpatialCanvasCard, clientX: number, clientY: number): void {
    if (!this.state) return;
    const canvas = this.ensureActiveCanvas(this.state);
    showStudioContextMenu(
      clientX,
      clientY,
      [
        { kind: 'heading', label: card.title },
        ...(card.moduleId
          ? [
              { id: 'sc_c_open', icon: '↗', label: 'Open Source Module', tone: 'accent' as const, onSelect: () => this.callbacks?.openModuleTab(card.moduleId!) },
              { id: 'sc_c_prev', icon: '▶', label: 'Spawn Linked Live Preview', onSelect: () => this.spawnLinkedCard(card, 'preview') },
              { id: 'sc_c_lean', icon: 'λ', label: 'Spawn Linked Lean 4 Code', onSelect: () => this.spawnLinkedCard(card, 'code', 'lean') },
              { id: 'sc_c_tsx', icon: '⚛', label: 'Spawn Linked React TSX Code', onSelect: () => this.spawnLinkedCard(card, 'code', 'tsx') }
            ]
          : []),
        { kind: 'separator' },
        {
          id: 'sc_c_link',
          icon: '☍',
          label: 'Start Semantic Link From Here',
          onSelect: () => {
            this.toolMode = 'link';
            this.linkSourceCardId = card.id;
            this.syncToolbarAndFilterUI();
          }
        },
        {
          id: 'sc_c_zoom',
          icon: '◎',
          label: 'Zoom & Focus Card',
          onSelect: () => this.zoomToCard(card, 1.0)
        },
        {
          id: 'sc_c_lock',
          icon: card.locked ? '🔓' : '🔒',
          label: card.locked ? 'Unlock Card Position' : 'Lock Card Position',
          onSelect: () => {
            this.pushUndo(canvas);
            card.locked = !card.locked;
            this.markCanvasMutated(canvas);
          }
        },
        {
          id: 'sc_c_col',
          icon: card.collapsed ? '▸' : '▾',
          label: card.collapsed ? 'Expand Card' : 'Collapse Card',
          onSelect: () => {
            this.pushUndo(canvas);
            card.collapsed = !card.collapsed;
            this.markCanvasMutated(canvas);
          }
        },
        { kind: 'separator' },
        {
          id: 'sc_c_del',
          icon: '×',
          label: 'Remove Card from Canvas',
          tone: 'danger',
          onSelect: () => this.deleteSelectedCards(canvas)
        }
      ],
      { scope: 'spatial-canvas-card' }
    );
  }

  /* -------------------------------------------------------------------------
   * CARD MUTATION & NAVIGATION HELPERS
   * ----------------------------------------------------------------------- */

  private spawnLinkedCard(source: SpatialCanvasCard, kind: 'preview' | 'code', codeTarget?: CodeTarget): void {
    if (!this.state || !source.moduleId) return;
    const canvas = this.ensureActiveCanvas(this.state);
    const found = findModuleInSolution(this.state.solution, source.moduleId);
    if (!found) return;
    this.pushUndo(canvas);
    const def = SPATIAL_CARD_DEFAULT_SIZES[kind];
    const meta = codeTarget ? getCodeTargetMeta(codeTarget) : null;
    const card: SpatialCanvasCard = {
      id: uid(`sc_${kind[0]}`),
      kind,
      title: kind === 'code' && meta ? `${found.module.name} · ${meta.shortLabel}` : `${found.module.name} Preview`,
      subtitle: kind === 'code' && meta ? `${found.project.name} · ${meta.shortLabel}` : `${found.project.name} · Live UI`,
      x: Math.round(source.x + source.width + 64),
      y: Math.round(source.y),
      ...def,
      zIndex: this.nextZIndex(canvas),
      color: SPATIAL_CARD_KIND_META[kind].color,
      projectId: found.project.id,
      moduleId: found.module.id,
      moduleKind: found.module.kind,
      ...(codeTarget ? { codeTarget } : {})
    };
    canvas.cards.push(card);
    this.selectedCardIds = new Set([card.id]);
    this.focusedCardId = card.id;
    this.markCanvasMutated(canvas);
    showToast(`Added linked ${card.title}`);
  }

  private handleLinkModeCardClick(canvas: SpatialCanvasDocument, card: SpatialCanvasCard): void {
    if (!this.linkSourceCardId) {
      this.linkSourceCardId = card.id;
      this.syncToolbarAndFilterUI();
      this.requestFrame(false);
      return;
    }
    if (this.linkSourceCardId === card.id) {
      this.linkSourceCardId = null;
      this.syncToolbarAndFilterUI();
      this.requestFrame(false);
      return;
    }
    const label = window.prompt('Semantic link label (optional):', 'relates to') ?? '';
    this.pushUndo(canvas);
    const newLink: SpatialCanvasLink = {
      id: uid('sc_lnk'),
      fromCardId: this.linkSourceCardId,
      toCardId: card.id,
      kind: 'custom' as SpatialCanvasLinkKind,
      label: label.trim() || 'semantic link',
      auto: false,
      color: SPATIAL_LINK_META.custom.color
    };
    canvas.links.push(newLink);
    this.linkSourceCardId = null;
    this.toolMode = 'select';
    this.markCanvasMutated(canvas);
    showToast('Created semantic link');
  }

  private groupSelectedCards(canvas: SpatialCanvasDocument): void {
    const selected = canvas.cards.filter((c) => this.selectedCardIds.has(c.id) && c.kind !== 'group');
    if (selected.length < 2) return;
    const name = window.prompt('Group frame label:', 'Feature Group') || 'Feature Group';
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of selected) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + c.width);
      maxY = Math.max(maxY, c.y + (c.collapsed ? 46 : c.height));
    }
    this.pushUndo(canvas);
    canvas.cards.unshift({
      id: uid('sc_grp'),
      kind: 'group',
      title: name,
      x: minX - 28,
      y: minY - 52,
      width: maxX - minX + 56,
      height: maxY - minY + 80,
      zIndex: 0,
      color: '#6366f1'
    });
    this.markCanvasMutated(canvas);
  }

  private deleteSelectedCards(canvas: SpatialCanvasDocument): void {
    if (this.selectedCardIds.size === 0) return;
    this.pushUndo(canvas);
    const del = this.selectedCardIds;
    canvas.cards = canvas.cards.filter((c) => !del.has(c.id));
    canvas.links = canvas.links.filter((l) => !del.has(l.fromCardId) && !del.has(l.toCardId));
    this.selectedCardIds = new Set();
    this.focusedCardId = null;
    this.markCanvasMutated(canvas);
  }

  private selectSingleOrAdditive(cardId: string, additive: boolean): void {
    if (additive) {
      if (this.selectedCardIds.has(cardId)) this.selectedCardIds.delete(cardId);
      else this.selectedCardIds.add(cardId);
    } else {
      this.selectedCardIds = new Set([cardId]);
    }
  }

  private nextZIndex(canvas: SpatialCanvasDocument): number {
    let maxZ = 1;
    for (const c of canvas.cards) {
      if ((c.zIndex ?? 1) > maxZ) maxZ = c.zIndex ?? 1;
    }
    return maxZ + 1;
  }

  private hitTestCard(wx: number, wy: number): SpatialCanvasCard | null {
    const hits = this.spatialIndex.queryRect(wx - 1, wy - 1, wx + 1, wy + 1);
    if (hits.length === 0) return null;
    hits.sort((a, b) =>
      a.data.kind === 'group' ? -1 : b.data.kind === 'group' ? 1 : (a.data.zIndex ?? 1) - (b.data.zIndex ?? 1)
    );
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (wx >= h.x && wx <= h.x + h.w && wy >= h.y && wy <= h.y + h.h) {
        return h.data;
      }
    }
    return null;
  }

  private clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.viewportEl?.getBoundingClientRect() || { left: 0, top: 0 };
    return {
      x: (clientX - r.left - this.panX) / this.zoom,
      y: (clientY - r.top - this.panY) / this.zoom
    };
  }

  private getViewportCenterWorld(): { x: number; y: number } {
    const r = this.viewportEl?.getBoundingClientRect() || { width: 1000, height: 600 };
    return {
      x: (r.width / 2 - this.panX) / this.zoom,
      y: (r.height / 2 - this.panY) / this.zoom
    };
  }

  private cancelCameraMotion(): void {
    this.cameraAnim = null;
    this.wheelZoomTarget = null;
  }

  private smoothWheelZoomAt(vx: number, vy: number, factor: number): void {
    const baseZoom = this.wheelZoomTarget ? this.wheelZoomTarget.zoom : this.zoom;
    const nextTargetZoom = Math.max(0.08, Math.min(2.4, baseZoom * factor));
    // Re-anchor strictly to the world point currently under the user's cursor (zero drift / zero jump)
    const worldX = (vx - this.panX) / this.zoom;
    const worldY = (vy - this.panY) / this.zoom;
    this.wheelZoomTarget = {
      zoom: nextTargetZoom,
      anchorVx: vx,
      anchorVy: vy,
      anchorWorldX: worldX,
      anchorWorldY: worldY
    };
  }

  private animateCameraTo(endPanX: number, endPanY: number, endZoom: number, durationMs = 240): void {
    const clampedZoom = Math.max(0.08, Math.min(2.4, endZoom));
    this.wheelZoomTarget = null;
    const delta =
      Math.abs(endPanX - this.panX) +
      Math.abs(endPanY - this.panY) +
      Math.abs(clampedZoom - this.zoom) * 400;
    const rect = this.viewportEl?.getBoundingClientRect();
    const vw = rect?.width || 1000;
    const vh = rect?.height || 600;
    if (durationMs <= 16 || delta < 1.5) {
      this.cameraAnim = null;
      this.panX = endPanX;
      this.panY = endPanY;
      this.zoom = clampedZoom;
      if (this.state) this.persistViewport(this.ensureActiveCanvas(this.state));
      this.requestFrame(true);
      return;
    }
    this.cameraAnim = {
      startCx: (vw / 2 - this.panX) / this.zoom,
      startCy: (vh / 2 - this.panY) / this.zoom,
      startZoom: this.zoom,
      endCx: (vw / 2 - endPanX) / clampedZoom,
      endCy: (vh / 2 - endPanY) / clampedZoom,
      endPanX,
      endPanY,
      endZoom: clampedZoom,
      vw,
      vh,
      startMs: performance.now(),
      durationMs
    };
    this.requestFrame(false);
  }

  private stepCameraMotion(now: number): boolean {
    const dt = this.lastRafTimestamp > 0 ? Math.min(0.05, Math.max(0.004, (now - this.lastRafTimestamp) / 1000)) : 1 / 60;
    this.lastRafTimestamp = now;

    // 1. Smooth cubic ease-out camera transition in world-center + log-zoom space (zero drift/bowing!)
    if (this.cameraAnim) {
      const a = this.cameraAnim;
      const rawT = Math.min(1, Math.max(0, (now - a.startMs) / a.durationMs));
      const ease = 1 - Math.pow(1 - rawT, 3);
      const logStart = Math.log(Math.max(0.05, a.startZoom));
      const logEnd = Math.log(Math.max(0.05, a.endZoom));
      const z = Math.exp(logStart + (logEnd - logStart) * ease);
      const cx = a.startCx + (a.endCx - a.startCx) * ease;
      const cy = a.startCy + (a.endCy - a.startCy) * ease;
      this.zoom = z;
      this.panX = a.vw / 2 - cx * z;
      this.panY = a.vh / 2 - cy * z;
      if (rawT >= 1) {
        this.zoom = a.endZoom;
        this.panX = a.endPanX;
        this.panY = a.endPanY;
        this.cameraAnim = null;
        if (this.state) this.persistViewport(this.ensureActiveCanvas(this.state));
        this.pendingDomSync = true;
        return false;
      }
      return true;
    }

    // 2. Smooth cursor-anchored exponential damped wheel zoom
    if (this.wheelZoomTarget) {
      const target = this.wheelZoomTarget;
      const diff = Math.abs(target.zoom - this.zoom);
      if (diff < 0.0018) {
        this.zoom = target.zoom;
        this.panX = target.anchorVx - target.anchorWorldX * this.zoom;
        this.panY = target.anchorVy - target.anchorWorldY * this.zoom;
        this.wheelZoomTarget = null;
        if (this.state) this.persistViewport(this.ensureActiveCanvas(this.state));
        this.pendingDomSync = true;
        return false;
      }
      const alpha = 1 - Math.exp(-dt * 18);
      const nextZoom = this.zoom + (target.zoom - this.zoom) * alpha;
      this.zoom = nextZoom;
      this.panX = target.anchorVx - target.anchorWorldX * nextZoom;
      this.panY = target.anchorVy - target.anchorWorldY * nextZoom;
      return true;
    }

    return false;
  }

  private zoomAtViewportPoint(vx: number, vy: number, factor: number): void {
    const prevZoom = this.zoom;
    const nextZoom = Math.max(0.08, Math.min(2.4, prevZoom * factor));
    const worldX = (vx - this.panX) / prevZoom;
    const worldY = (vy - this.panY) / prevZoom;
    this.zoom = nextZoom;
    this.panX = vx - worldX * nextZoom;
    this.panY = vy - worldY * nextZoom;
  }

  private zoomAroundCenter(factor: number): void {
    const r = this.viewportEl?.getBoundingClientRect();
    if (!r) return;
    const baseZoom = this.cameraAnim ? this.cameraAnim.endZoom : this.zoom;
    const targetZoom = Math.max(0.08, Math.min(2.4, baseZoom * factor));
    const vx = r.width / 2;
    const vy = r.height / 2;
    const worldX = (vx - this.panX) / this.zoom;
    const worldY = (vy - this.panY) / this.zoom;
    this.animateCameraTo(vx - worldX * targetZoom, vy - worldY * targetZoom, targetZoom, 180);
  }

  private setZoomAroundCenter(targetZoom: number): void {
    const r = this.viewportEl?.getBoundingClientRect();
    if (!r) return;
    const clamped = Math.max(0.08, Math.min(2.4, targetZoom));
    const vx = r.width / 2;
    const vy = r.height / 2;
    const worldX = (vx - this.panX) / this.zoom;
    const worldY = (vy - this.panY) / this.zoom;
    this.animateCameraTo(vx - worldX * clamped, vy - worldY * clamped, clamped, 210);
  }

  public fitVisibleCards(matchedOnly = false, instant = false): void {
    if (!this.state || !this.viewportEl) return;
    const canvas = this.ensureActiveCanvas(this.state);
    const idSet = matchedOnly ? this.cachedFilterEval.matchedIds : this.cachedFilterEval.visibleIds;
    const targets = canvas.cards.filter((c) => idSet.has(c.id));
    if (targets.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of targets) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + c.width);
      maxY = Math.max(maxY, c.y + (c.collapsed ? 46 : c.height));
    }
    const r = this.viewportEl.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    const pad = Math.min(56, Math.max(24, Math.min(r.width, r.height) * 0.08));
    const scaleX = (r.width - pad * 2) / Math.max(120, maxX - minX);
    const scaleY = (r.height - pad * 2) / Math.max(120, maxY - minY);
    const nextZoom = Math.max(0.08, Math.min(1.08, Math.min(scaleX, scaleY)));
    const nextPanX = r.width / 2 - ((minX + maxX) / 2) * nextZoom;
    const nextPanY = r.height / 2 - ((minY + maxY) / 2) * nextZoom;
    this.animateCameraTo(nextPanX, nextPanY, nextZoom, instant ? 0 : 250);
  }

  private zoomToCard(card: SpatialCanvasCard, requestedZoom = 0.96): void {
    if (!this.viewportEl) return;
    const r = this.viewportEl.getBoundingClientRect();
    const cardH = card.collapsed ? 46 : card.height;
    const pad = Math.min(56, Math.max(24, Math.min(r.width, r.height) * 0.09));
    const fitScale = Math.min(
      (r.width - pad * 2) / Math.max(180, card.width),
      (r.height - pad * 2) / Math.max(120, cardH)
    );

    // Non-intrusive framing around large nodes & group frames:
    // never violently zoom to 1.0 into the corner of a huge card or group frame!
    const comfortableZoom =
      card.kind === 'group'
        ? Math.max(0.22, Math.min(requestedZoom, fitScale))
        : Math.max(0.42, Math.min(requestedZoom, Math.max(0.48, fitScale)));

    const nextPanX = r.width / 2 - (card.x + card.width / 2) * comfortableZoom;
    const nextPanY = r.height / 2 - (card.y + cardH / 2) * comfortableZoom;
    this.selectedCardIds = new Set([card.id]);
    this.focusedCardId = card.id;
    this.syncSemanticHud();
    this.animateCameraTo(nextPanX, nextPanY, comfortableZoom, 240);
  }

  private renderMinimap(canvas: SpatialCanvasDocument, vw: number, vh: number, isDark: boolean): void {
    const mm = this.minimapEl;
    if (!mm || !this.showMinimap) return;
    const ctx = mm.getContext('2d');
    if (!ctx) return;
    const mw = mm.width;
    const mh = mm.height;

    const bounds = this.spatialIndex.getBounds();
    if (!bounds) {
      ctx.clearRect(0, 0, mw, mh);
      return;
    }

    const pad = 8;
    const spanW = Math.max(200, bounds.maxX - bounds.minX);
    const spanH = Math.max(200, bounds.maxY - bounds.minY);
    const scale = Math.min((mw - pad * 2) / spanW, (mh - pad * 2) / spanH);
    const ox = (mw - spanW * scale) / 2;
    const oy = (mh - spanH * scale) / 2;
    this.minimapBounds = { minX: bounds.minX, minY: bounds.minY, scale, ox, oy };

    const cacheKey = `${canvas.id}:${canvas.cards.length}:${canvas.updatedAt || ''}:${this.cachedFilterEval.visibleIds.size}:${isDark ? 'd' : 'l'}`;
    if (this.minimapCacheKey !== cacheKey || !this.minimapCacheCanvas) {
      this.minimapCacheKey = cacheKey;
      const off = this.minimapCacheCanvas || document.createElement('canvas');
      off.width = mw;
      off.height = mh;
      const octx = off.getContext('2d')!;
      octx.clearRect(0, 0, mw, mh);
      for (const c of canvas.cards) {
        if (!this.cachedFilterEval.visibleIds.has(c.id)) continue;
        const rx = ox + (c.x - bounds.minX) * scale;
        const ry = oy + (c.y - bounds.minY) * scale;
        const rw = Math.max(2, c.width * scale);
        const rh = Math.max(2, (c.collapsed ? 46 : c.height) * scale);
        octx.fillStyle = c.kind === 'group' ? 'rgba(148,163,184,0.16)' : (c.color || SPATIAL_CARD_KIND_META[c.kind].color);
        octx.fillRect(rx, ry, rw, rh);
      }
      this.minimapCacheCanvas = off;
    }

    ctx.clearRect(0, 0, mw, mh);
    ctx.drawImage(this.minimapCacheCanvas, 0, 0);

    // Draw live camera viewport rectangle
    const camX1 = -this.panX / this.zoom;
    const camY1 = -this.panY / this.zoom;
    const camW = vw / this.zoom;
    const camH = vh / this.zoom;
    const vx = ox + (camX1 - bounds.minX) * scale;
    const vy = oy + (camY1 - bounds.minY) * scale;
    ctx.strokeStyle = '#6366f1';
    ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(vx, vy, Math.max(8, camW * scale), Math.max(8, camH * scale));
    ctx.strokeRect(vx, vy, Math.max(8, camW * scale), Math.max(8, camH * scale));
  }

  private roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  public captureUiState(): SpatialCanvasUiSnapshot {
    return {
      panX: this.panX,
      panY: this.panY,
      zoom: this.zoom,
      toolMode: this.toolMode,
      showFilters: this.showFilters,
      showMinimap: this.showMinimap,
      snapGrid: this.snapGrid,
      selectedCardIds: [...this.selectedCardIds],
      focusedCardId: this.focusedCardId
    };
  }

  public restoreUiState(snapshot: Partial<SpatialCanvasUiSnapshot> | null | undefined): void {
    if (!snapshot) return;
    this.cancelCameraMotion();
    if (typeof snapshot.panX === 'number' && Number.isFinite(snapshot.panX)) this.panX = snapshot.panX;
    if (typeof snapshot.panY === 'number' && Number.isFinite(snapshot.panY)) this.panY = snapshot.panY;
    if (typeof snapshot.zoom === 'number' && Number.isFinite(snapshot.zoom)) {
      this.zoom = Math.max(0.08, Math.min(2.4, snapshot.zoom));
      this.currentLod = computeSemanticLodWithHysteresis(this.zoom, 2);
    }
    if (snapshot.toolMode && ['select', 'pan', 'link'].includes(snapshot.toolMode)) {
      this.toolMode = snapshot.toolMode;
    }
    if (typeof snapshot.showFilters === 'boolean') this.showFilters = snapshot.showFilters;
    if (typeof snapshot.showMinimap === 'boolean') this.showMinimap = snapshot.showMinimap;
    if (typeof snapshot.snapGrid === 'boolean') this.snapGrid = snapshot.snapGrid;
    if (Array.isArray(snapshot.selectedCardIds)) {
      this.selectedCardIds = new Set(snapshot.selectedCardIds.filter((id): id is string => typeof id === 'string'));
    }
    if (snapshot.focusedCardId === null || typeof snapshot.focusedCardId === 'string') {
      this.focusedCardId = snapshot.focusedCardId;
    }
    this.lastCanvasId = '';
    this.indexVersion = '';
    this.cachedLinksKey = '';
    this.minimapCacheKey = '';
    this.clearMountedDomCards();
    this.syncToolbarAndFilterUI();
    this.syncSemanticHud();
    this.requestFrame(true);
  }
}

export interface SpatialCanvasUiSnapshot {
  panX: number;
  panY: number;
  zoom: number;
  toolMode: 'select' | 'pan' | 'link';
  showFilters: boolean;
  showMinimap: boolean;
  snapGrid: boolean;
  selectedCardIds: string[];
  focusedCardId: string | null;
}

const spatialCanvasController = new SpatialCanvasController();

export function captureSpatialCanvasUiState(): SpatialCanvasUiSnapshot {
  return spatialCanvasController.captureUiState();
}

export function restoreSpatialCanvasUiState(snapshot: Partial<SpatialCanvasUiSnapshot> | null | undefined): void {
  spatialCanvasController.restoreUiState(snapshot);
}

export function renderSpatialCanvasStage(state: StudioState, callbacks: StudioCallbacks): void {
  spatialCanvasController.render(state, callbacks);
}

export function invalidateSpatialCanvasCaches(moduleId?: string): void {
  spatialCanvasController.invalidateModuleCaches(moduleId);
}

export function fitSpatialCanvasView(): void {
  spatialCanvasController.fitVisibleCards(false);
}

export function dropModuleOntoSpatialCanvas(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleId: string,
  clientX: number,
  clientY: number
): void {
  spatialCanvasController.dropModuleAtClient(state, callbacks, moduleId, clientX, clientY);
}

export function dropModulesBatchOntoSpatialCanvas(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleIds: string[],
  clientX: number,
  clientY: number,
  label: string
): void {
  spatialCanvasController.dropModulesBatchAtClient(state, callbacks, moduleIds, clientX, clientY, label);
}
