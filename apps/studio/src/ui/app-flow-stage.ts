import {
  ARCH_NODE_HEIGHT,
  ARCH_NODE_WIDTH,
  addWorkflowLink,
  analyzeSolutionArchitecture,
  classifyMacroConnection,
  classifyModuleLayer,
  computeFastWorldLayout,
  computeFolderClusterGraph,
  computeInitialStateMap,
  computeNeighborhood,
  computeProjectClusterGraph,
  createModuleFromTemplate,
  createScratchpadBoardFromTemplate,
  createSolutionFromTemplate,
  escapeHtml,
  findModuleInSolution,
  getSolutionGraphIndex,
  removeWorkflowLink,
  simulateSolutionWorkflowStep,
  type ArchPortDef,
  type ArchitectureHeatmapMode,
  type ArchitectureLayoutMode,
  type FastWorldLayoutResult,
  type IndexedModuleEntry,
  type ModuleArchSummary,
  type RouteTransitionKind,
  type SolutionSimulationHop,
  type WorkflowLink,
  type WorkflowLinkKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import { renderIcon, renderModuleKindIcon } from './icons.js';
import { evaluateModuleSummary } from './module-live-renderer.js';
import { setExplodeScope } from './explode-stage.js';
import { MODULE_KIND_META, openNewItemDialog } from './solution-dialogs.js';
import { saveSolutionToBrowser } from './solution-store.js';
import { attachUniversalPanGestures, classifyWheelAction, isGlobalSpacePanHeld } from './canvas-pan-zoom.js';

const LINK_META: Record<WorkflowLinkKind, { label: string; color: string; dash?: string; ico: string }> = {
  navigate: { label: 'Navigate', color: '#0d9488', ico: '→' },
  event: { label: 'Event', color: '#d97706', dash: '6 4', ico: '⚡' },
  state_sync: { label: 'State Sync', color: '#059669', ico: '⇄' },
  dependency: { label: 'Dependency', color: '#7c3aed', dash: '3 4', ico: '⇢' }
};

type AppFlowViewTier = 'galaxy' | 'folders' | 'canvas' | 'dom';

interface AppFlowDragWire {
  fromModuleId: string;
  fromPort: ArchPortDef;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

class AppFlowStageController {
  private panX = 36;
  private panY = 32;
  private zoom = 0.88;
  private layoutMode: ArchitectureLayoutMode = 'layered';
  private filterProjectId = 'all';
  private filterFolder = 'all';
  private heatmapMode: ArchitectureHeatmapMode = 'project';
  private enabledKinds = new Set<WorkflowLinkKind>(['navigate', 'event', 'state_sync', 'dependency']);
  private focusHops: 0 | 1 | 2 = 0;
  private viewPreference: 'auto' | 'galaxy' | 'folders' | 'canvas' | 'dom' = 'auto';
  private simulateMode = false;
  private showInspector = true;
  private searchQuery = '';

  private selectedModuleId: string | null = null;
  private selectedLinkId: string | null = null;
  private hoveredCanvasModId: string | null = null;
  private activeSimModuleId: string | null = null;
  private firedLinkIds = new Set<string>();
  private pulsedModuleIds = new Set<string>();
  private journeyHops: SolutionSimulationHop[] = [];
  private autoWalkTimer: number | null = null;
  private autoWalking = false;

  private lastSolutionId = '';
  private cachedWorldKey = '';
  private cachedWorld: FastWorldLayoutResult | null = null;
  private cachedAnalysisKey = '';
  private cachedAnalysis: ReturnType<typeof analyzeSolutionArchitecture> | null = null;
  private reachableSet = new Set<string>();
  private deadEndSet = new Set<string>();

  // Offscreen static minimap cache so panning 10,000+ nodes costs <0.1ms per frame
  private minimapCacheKey = '';
  private minimapCacheCanvas: HTMLCanvasElement | null = null;
  private minimapBounds: { minX: number; minY: number; scale: number; ox: number; oy: number } | null = null;

  private activeWire: AppFlowDragWire | null = null;
  private isPanning = false;
  private panStartX = 0;
  private panStartY = 0;
  private panOriginX = 0;
  private panOriginY = 0;
  private draggingNode: { modId: string; startClientX: number; startClientY: number; origX: number; origY: number } | null = null;
  private pointerBound = false;
  private rafPending = false;
  private lastDomFrustumKey = '';
  private lastState: StudioState | null = null;
  private lastCallbacks: StudioCallbacks | null = null;

  private getAnalysis(state: StudioState): ReturnType<typeof analyzeSolutionArchitecture> {
    const sln = state.solution;
    const key = `${sln.id}:${sln.updatedAt || ''}:${sln.projects.length}:${sln.workflows.length}:${sln.entryModuleId || ''}`;
    if (this.cachedAnalysis && this.cachedAnalysisKey === key) {
      return this.cachedAnalysis;
    }
    const analysis = analyzeSolutionArchitecture(sln);
    this.cachedAnalysis = analysis;
    this.cachedAnalysisKey = key;
    this.reachableSet = new Set(analysis.reachableModuleIds);
    this.deadEndSet = new Set(analysis.deadEndViewIds);
    return analysis;
  }

  private getWorldLayout(state: StudioState, forceRecompute = false): FastWorldLayoutResult {
    const sln = state.solution;
    const totalMods = getSolutionGraphIndex(sln).allModules.length;
    const key = `${sln.id}:${sln.updatedAt || ''}:${totalMods}:${sln.workflows.length}:${this.layoutMode}:${this.filterProjectId}:${this.filterFolder}`;
    if (!forceRecompute && this.cachedWorld && this.cachedWorldKey === key) {
      return this.cachedWorld;
    }
    const layout = computeFastWorldLayout(
      sln,
      this.layoutMode,
      this.filterProjectId,
      this.filterFolder,
      sln.appFlowLayout?.positions
    );
    this.cachedWorld = layout;
    this.cachedWorldKey = key;
    this.minimapCacheKey = '';
    return layout;
  }

  private getFilteredCount(state: StudioState): number {
    const idx = getSolutionGraphIndex(state.solution);
    if (this.filterProjectId === 'all') return idx.allModules.length;
    const proj = idx.projectById.get(this.filterProjectId);
    if (!proj) return 0;
    if (this.filterFolder === 'all') return proj.modules.length;
    const fLow = this.filterFolder.toLowerCase();
    let count = 0;
    for (const m of proj.modules) {
      const top = (m.folder || 'Views').split('/')[0].toLowerCase();
      if (top === fLow || (m.folder || '').toLowerCase().startsWith(`${fLow}/`)) count++;
    }
    return count;
  }

  private getEffectiveTier(state: StudioState): AppFlowViewTier {
    const idx = getSolutionGraphIndex(state.solution);
    const totalMods = idx.allModules.length;

    if (this.viewPreference === 'galaxy') {
      return this.filterProjectId === 'all' ? 'galaxy' : 'folders';
    }
    if (this.viewPreference === 'folders' && this.filterProjectId !== 'all') {
      return 'folders';
    }
    if (this.viewPreference === 'canvas') {
      return 'canvas';
    }
    if (this.viewPreference === 'dom') {
      return this.zoom < 0.34 && this.getFilteredCount(state) > 80 ? 'canvas' : 'dom';
    }

    // Auto 4-tier Semantic Zoom Pyramid:
    // Level 0: All Domains > 65 modules -> Project Galaxy
    if (this.filterProjectId === 'all' && totalMods > 65) {
      return 'galaxy';
    }
    // Level 0.5: Inside a large project (> 48 modules) with multiple folders & no folder selected -> Folder Sub-Clusters
    if (this.filterProjectId !== 'all' && this.filterFolder === 'all') {
      const proj = idx.projectById.get(this.filterProjectId);
      if (proj && proj.modules.length > 48) {
        const fg = computeFolderClusterGraph(state.solution, proj.id);
        if (fg.clusters.length > 1) return 'folders';
      }
    }
    // Level 1: Zoomed out (< 0.54) or massive flat slice -> 60fps Canvas World Renderer
    const count = this.getFilteredCount(state);
    if (this.zoom < 0.54 || (count > 160 && this.zoom < 0.68)) {
      return 'canvas';
    }
    // Level 2: Frustum-Culled Virtualized Interactive DOM Macro Cards
    return 'dom';
  }

  private getTierBadgeText(tier: AppFlowViewTier): string {
    if (tier === 'galaxy') return 'LOD 0 · Domain Galaxy';
    if (tier === 'folders') return 'LOD 0.5 · Folder Clusters';
    if (tier === 'canvas') return 'LOD 1 · 60fps Canvas World';
    return 'LOD 2 · Virtualized Cards';
  }

  private resolveNodeColor(state: StudioState, entry: IndexedModuleEntry): string {
    if (this.heatmapMode === 'project') {
      return entry.project.color || '#3b82f6';
    }
    if (this.heatmapMode === 'health') {
      const errs = state.solutionVerification?.moduleResults.get(entry.module.id)?.errorCount ?? 0;
      if (errs > 0) return '#ef4444';
      if (entry.module.kind === 'screen' && !this.reachableSet.has(entry.module.id)) return '#f59e0b';
      return '#10b981';
    }
    if (this.heatmapMode === 'layer') {
      const layer = classifyModuleLayer(entry.module.kind);
      return layer === 'viewmodel' ? '#8b5cf6' : layer === 'component' ? '#d946ef' : '#06b6d4';
    }
    // reachability
    if (entry.module.id === this.getAnalysis(state).entryModuleId) return '#2563eb';
    if (this.reachableSet.has(entry.module.id)) return '#10b981';
    if (this.deadEndSet.has(entry.module.id)) return '#f59e0b';
    return '#64748b';
  }

  private syncSolutionReset(state: StudioState): void {
    const sln = state.solution;
    if (this.lastSolutionId !== sln.id) {
      this.lastSolutionId = sln.id;
      this.layoutMode = sln.appFlowLayout?.mode || (getSolutionGraphIndex(sln).allModules.length > 400 ? 'clusters' : 'layered');
      this.filterProjectId = 'all';
      this.filterFolder = 'all';
      this.viewPreference = 'auto';
      this.selectedModuleId = sln.activeModuleId || null;
      this.selectedLinkId = null;
      this.hoveredCanvasModId = null;
      this.activeSimModuleId = sln.entryModuleId || sln.activeModuleId || null;
      this.journeyHops = [];
      this.firedLinkIds.clear();
      this.pulsedModuleIds.clear();
      this.stopAutoWalk();
      this.cachedWorld = null;
      this.cachedAnalysis = null;
      this.minimapCacheKey = '';
      this.lastDomFrustumKey = '';
    }
  }

  private applyAutoLayout(state: StudioState, mode: ArchitectureLayoutMode): void {
    this.layoutMode = mode;
    if (!state.solution.appFlowLayout) {
      state.solution.appFlowLayout = { mode, positions: {} };
    } else {
      state.solution.appFlowLayout.mode = mode;
      state.solution.appFlowLayout.positions = {};
    }
    this.cachedWorld = null;
    this.getWorldLayout(state, true);
    saveSolutionToBrowser(state.solution);
    this.fitToView(state);
  }

  private fitToView(state: StudioState): void {
    const vp = document.getElementById('afViewport');
    const vw = vp?.clientWidth || 860;
    const vh = vp?.clientHeight || 540;
    const tier = this.getEffectiveTier(state);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    if (tier === 'galaxy') {
      const { clusters } = computeProjectClusterGraph(state.solution);
      for (const c of clusters) {
        minX = Math.min(minX, c.x);
        minY = Math.min(minY, c.y);
        maxX = Math.max(maxX, c.x + 280);
        maxY = Math.max(maxY, c.y + 165);
      }
    } else if (tier === 'folders' && this.filterProjectId !== 'all') {
      const { clusters } = computeFolderClusterGraph(state.solution, this.filterProjectId);
      for (const c of clusters) {
        minX = Math.min(minX, c.x);
        minY = Math.min(minY, c.y);
        maxX = Math.max(maxX, c.x + 280);
        maxY = Math.max(maxY, c.y + 165);
      }
    } else {
      const world = this.getWorldLayout(state);
      const b = world.spatialIndex.getBounds();
      if (b) {
        minX = b.minX;
        minY = b.minY;
        maxX = b.maxX;
        maxY = b.maxY;
      }
    }

    if (!Number.isFinite(minX)) {
      this.panX = 36;
      this.panY = 32;
      this.zoom = 0.88;
      return;
    }

    const pad = 48;
    const bw = Math.max(260, maxX - minX + pad * 2);
    const bh = Math.max(220, maxY - minY + pad * 2);
    const minZoom = tier === 'canvas' ? 0.015 : 0.24;
    this.zoom = Math.max(minZoom, Math.min(1.05, Math.min(vw / bw, vh / bh)));
    this.panX = Math.round((vw - (maxX - minX) * this.zoom) / 2 - minX * this.zoom);
    this.panY = Math.round((vh - (maxY - minY) * this.zoom) / 2 - minY * this.zoom);
  }

  private jumpToModule(state: StudioState, callbacks: StudioCallbacks, modId: string): void {
    const idx = getSolutionGraphIndex(state.solution);
    const entry = idx.moduleById.get(modId);
    if (!entry) return;

    this.selectedModuleId = modId;
    this.selectedLinkId = null;
    this.showInspector = true;

    // Narrow to project + folder if solution is huge so user lands right in interactive LOD 2!
    if (idx.allModules.length > 150) {
      this.filterProjectId = entry.project.id;
      this.filterFolder = entry.topFolder;
      this.viewPreference = 'dom';
    } else {
      this.viewPreference = 'dom';
    }
    this.cachedWorld = null;
    const world = this.getWorldLayout(state, true);
    const pos = world.positions.get(modId);
    const vp = document.getElementById('afViewport');
    this.zoom = 0.88;
    if (pos && vp) {
      this.panX = Math.round(vp.clientWidth / 2 - (pos.x + ARCH_NODE_WIDTH / 2) * this.zoom);
      this.panY = Math.round(vp.clientHeight / 2 - (pos.y + ARCH_NODE_HEIGHT / 2) * this.zoom);
    }
    this.searchQuery = '';
    this.render(state, callbacks);
    showToast(`Focused ${entry.project.namespace}.${entry.module.name}`);
  }

  private getPortCoords(
    world: FastWorldLayoutResult,
    summary: ModuleArchSummary,
    portSymbol: string,
    dir: 'in' | 'out'
  ): { x: number; y: number } {
    const pt = world.positions.get(summary.moduleId) || { x: 0, y: 0 };
    const list = dir === 'in' ? summary.inputs : summary.outputs;
    let idx = list.findIndex((p) => p.symbol === portSymbol || p.id === portSymbol);
    if (idx === -1) idx = 0;
    const headerOffset = this.simulateMode && summary.actionNames.length > 0 ? 116 : 86;
    return {
      x: dir === 'out' ? pt.x + ARCH_NODE_WIDTH : pt.x,
      y: pt.y + headerOffset + idx * 23 + 10
    };
  }

  private scheduleViewportFrame(state: StudioState, callbacks: StudioCallbacks): void {
    if (this.rafPending) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      const tier = this.getEffectiveTier(state);
      if (tier === 'canvas') {
        this.drawCanvasWorld(state);
      } else {
        this.applyWorldTransform();
        if (tier === 'dom') {
          this.refreshDomFrustumIfChanged(state, callbacks);
        }
      }
      this.drawMinimap(state);
      const zoomLbl = document.getElementById('afZoomLbl');
      if (zoomLbl) zoomLbl.textContent = `${Math.max(1, Math.round(this.zoom * 100))}%`;
    });
  }

  private bindGlobalPointerEvents(): void {
    if (this.pointerBound) return;
    this.pointerBound = true;

    window.addEventListener('pointermove', (e) => {
      if (!this.lastState || !this.lastCallbacks) return;
      const stage = document.getElementById('appFlowStage');
      if (!stage || stage.hidden) return;

      if (this.isPanning) {
        this.panX = this.panOriginX + (e.clientX - this.panStartX);
        this.panY = this.panOriginY + (e.clientY - this.panStartY);
        this.scheduleViewportFrame(this.lastState, this.lastCallbacks);
        return;
      }

      if (this.draggingNode) {
        const dx = (e.clientX - this.draggingNode.startClientX) / this.zoom;
        const dy = (e.clientY - this.draggingNode.startClientY) / this.zoom;
        const nx = Math.round((this.draggingNode.origX + dx) / 20) * 20;
        const ny = Math.round((this.draggingNode.origY + dy) / 20) * 20;
        const sln = this.lastState.solution;
        if (!sln.appFlowLayout) sln.appFlowLayout = { mode: this.layoutMode, positions: {} };
        if (!sln.appFlowLayout.positions) sln.appFlowLayout.positions = {};
        sln.appFlowLayout.positions[this.draggingNode.modId] = { x: nx, y: ny };
        const world = this.getWorldLayout(this.lastState);
        world.positions.set(this.draggingNode.modId, { x: nx, y: ny });

        const el = document.querySelector<HTMLElement>(`.af-node[data-af-mod="${this.draggingNode.modId}"]`);
        if (el) {
          el.style.left = `${nx}px`;
          el.style.top = `${ny}px`;
        }
        this.renderEdgesOnly(this.lastState);
        this.minimapCacheKey = '';
        this.drawMinimap(this.lastState);
        return;
      }

      if (this.activeWire) {
        const vp = document.getElementById('afViewport');
        if (!vp) return;
        const rect = vp.getBoundingClientRect();
        this.activeWire.curX = (e.clientX - rect.left - this.panX) / this.zoom;
        this.activeWire.curY = (e.clientY - rect.top - this.panY) / this.zoom;
        const preview = document.getElementById('afWirePreview');
        if (preview) {
          const { startX, startY, curX, curY } = this.activeWire;
          const dx = Math.max(48, Math.abs(curX - startX) * 0.45);
          preview.setAttribute('d', `M ${startX} ${startY} C ${startX + dx} ${startY}, ${curX - dx} ${curY}, ${curX} ${curY}`);
          preview.style.display = 'block';
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.lastState || !this.lastCallbacks) return;
      if (this.isPanning) {
        this.isPanning = false;
        document.getElementById('afViewport')?.classList.remove('panning');
      }
      if (this.draggingNode) {
        this.draggingNode = null;
        this.cachedWorld = null;
        saveSolutionToBrowser(this.lastState.solution);
      }
      if (this.activeWire) {
        const wire = this.activeWire;
        this.activeWire = null;
        const preview = document.getElementById('afWirePreview');
        if (preview) preview.style.display = 'none';

        const targetEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const inPortEl = targetEl?.closest<HTMLElement>('[data-af-port-in]');
        const targetNodeEl = targetEl?.closest<HTMLElement>('[data-af-mod]');

        const toModId = inPortEl?.dataset.afPortMod || targetNodeEl?.dataset.afMod || null;
        if (toModId && toModId !== wire.fromModuleId) {
          const idx = getSolutionGraphIndex(this.lastState.solution);
          const fromFound = idx.moduleById.get(wire.fromModuleId);
          const toFound = idx.moduleById.get(toModId);
          if (fromFound && toFound) {
            const toSummary = idx.getSummary(toFound.module.id)!;
            const portId = inPortEl?.dataset.afPortIn || toSummary.inputs[0]?.id || 'route_in';
            const toPort = toSummary.inputs.find((p) => p.id === portId) || toSummary.inputs[0] || {
              id: 'route_in',
              symbol: 'input',
              label: 'Route In',
              dir: 'in' as const,
              channel: 'navigate' as const
            };
            const classified = classifyMacroConnection(fromFound.module, wire.fromPort, toFound.module, toPort);
            const created = addWorkflowLink(this.lastState.solution, {
              fromModuleId: fromFound.module.id,
              fromPort: classified.fromSymbol,
              toModuleId: toFound.module.id,
              toPort: classified.toSymbol,
              kind: classified.kind,
              label: classified.label,
              ...(classified.transition ? { transition: classified.transition } : {})
            });
            this.selectedLinkId = created.id;
            this.selectedModuleId = null;
            this.showInspector = true;
            this.cachedAnalysis = null;
            saveSolutionToBrowser(this.lastState.solution);
            this.lastCallbacks.verifyEntireSolution();
            this.render(this.lastState, this.lastCallbacks);
            showToast(`Connected ${fromFound.module.name} → ${toFound.module.name} (${LINK_META[created.kind].label})`);
          }
        }
      }
    });
  }

  private applyWorldTransform(): void {
    const world = document.getElementById('afWorld');
    if (world) {
      world.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    }
    const vp = document.getElementById('afViewport');
    if (vp) {
      const step = Math.max(10, 24 * this.zoom);
      vp.style.backgroundSize = `${step}px ${step}px`;
      vp.style.backgroundPosition = `${this.panX}px ${this.panY}px`;
    }
  }

  /**
   * 60fps High-DPI HTML5 <canvas> World Renderer for 10,000+ Views & ViewModels!
   * Uses SpatialGridIndex frustum culling + Heatmap coloring + offscreen-style batching.
   */
  private drawCanvasWorld(state: StudioState): void {
    const canvas = document.getElementById('afWorldCanvas') as HTMLCanvasElement | null;
    const vp = document.getElementById('afViewport');
    if (!canvas || !vp) return;

    const vw = Math.max(1, vp.clientWidth);
    const vh = Math.max(1, vp.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDark = getComputedStyle(document.documentElement).colorScheme === 'dark';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    const world = this.getWorldLayout(state);
    const rx1 = -this.panX / this.zoom;
    const ry1 = -this.panY / this.zoom;
    const rx2 = (vw - this.panX) / this.zoom;
    const ry2 = (vh - this.panY) / this.zoom;

    const visibleItems = world.spatialIndex.queryRect(rx1 - 240, ry1 - 240, rx2 + 240, ry2 + 240);
    const neighborhood =
      this.focusHops > 0 && this.selectedModuleId
        ? computeNeighborhood(state.solution, this.selectedModuleId, this.focusHops as 1 | 2)
        : null;

    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoom, this.zoom);

    // 1. Draw visible project / folder frames
    for (let i = 0; i < world.frames.length; i++) {
      const f = world.frames[i];
      if (f.x + f.width < rx1 || f.x > rx2 || f.y + f.height < ry1 || f.y > ry2) continue;
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(15,23,42,0.025)';
      ctx.strokeStyle = `${f.color}88`;
      ctx.lineWidth = Math.max(1.2, 1.8 / Math.max(0.05, this.zoom));
      ctx.fillRect(f.x, f.y, f.width, f.height);
      ctx.strokeRect(f.x, f.y, f.width, f.height);
      if (this.zoom * 14 >= 6) {
        ctx.fillStyle = isDark ? '#e4e4e7' : '#0f172a';
        ctx.font = `700 ${Math.round(Math.min(180, Math.max(14, 14 / this.zoom)))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(`${f.label} (${f.subtitle})`, f.x + 14, f.y + Math.max(24, 20 / this.zoom));
      }
    }

    // 2. Draw frustum-culled workflow edges (capped at 1,800 curves per frame for guaranteed 60fps)
    const idx = getSolutionGraphIndex(state.solution);
    let edgesDrawn = 0;
    const maxEdges = 1800;
    ctx.lineWidth = Math.max(1.2, 1.5 / Math.max(0.08, this.zoom));
    for (let i = 0; i < visibleItems.length && edgesDrawn < maxEdges; i++) {
      const item = visibleItems[i];
      const outs = idx.outLinks.get(item.id);
      if (!outs) continue;
      for (let j = 0; j < outs.length && edgesDrawn < maxEdges; j++) {
        const wf = outs[j];
        if (!this.enabledKinds.has(wf.kind)) continue;
        const p2 = world.positions.get(wf.toModuleId);
        if (!p2) continue;
        const dimmed = Boolean(neighborhood && !neighborhood.linkIds.has(wf.id));
        ctx.globalAlpha = dimmed ? 0.08 : wf.id === this.selectedLinkId ? 0.95 : 0.42;
        ctx.strokeStyle = LINK_META[wf.kind].color;
        ctx.beginPath();
        const x1 = item.x + ARCH_NODE_WIDTH;
        const y1 = item.y + ARCH_NODE_HEIGHT * 0.5;
        const x2 = p2.x;
        const y2 = p2.y + ARCH_NODE_HEIGHT * 0.5;
        const cx = Math.max(40, Math.abs(x2 - x1) * 0.4);
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(x1 + cx, y1, x2 - cx, y2, x2, y2);
        ctx.stroke();
        edgesDrawn++;
      }
    }

    // 3. Draw all frustum-visible nodes (up to 10,000+ in <4ms!)
    const showText = this.zoom >= 0.24;
    const nodeBg = isDark ? '#1e2028' : '#ffffff';
    const textCol = isDark ? '#f4f4f5' : '#0f172a';
    const subCol = isDark ? '#a1a1aa' : '#64748b';
    const strokeW = Math.max(1, 1.5 / Math.max(0.06, this.zoom));

    for (let i = 0; i < visibleItems.length; i++) {
      const item = visibleItems[i];
      const entry = item.data;
      const isSelected = item.id === this.selectedModuleId;
      const isHovered = item.id === this.hoveredCanvasModId;
      const isDimmed = Boolean(neighborhood && !neighborhood.moduleIds.has(item.id));
      const color = this.resolveNodeColor(state, entry);

      ctx.globalAlpha = isDimmed ? 0.14 : 0.95;

      if (this.zoom < 0.14) {
        // Ultra-dense pixel-block LOD for full 10,000-node galaxy view
        ctx.fillStyle = color;
        ctx.fillRect(item.x, item.y, item.w, item.h);
        if (isSelected || isHovered) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = strokeW * 2.5;
          ctx.strokeRect(item.x, item.y, item.w, item.h);
        }
      } else {
        // Crisp card shell with domain/heatmap accent stripe
        ctx.fillStyle = nodeBg;
        ctx.fillRect(item.x, item.y, item.w, item.h);
        ctx.fillStyle = color;
        ctx.fillRect(item.x, item.y, item.w, 16);

        ctx.strokeStyle = isSelected ? '#2563eb' : isHovered ? '#38bdf8' : `${color}aa`;
        ctx.lineWidth = isSelected || isHovered ? strokeW * 2.2 : strokeW;
        ctx.strokeRect(item.x, item.y, item.w, item.h);

        if (showText) {
          ctx.fillStyle = textCol;
          ctx.font = '700 18px ui-sans-serif, system-ui, sans-serif';
          const title = entry.module.name.length > 22 ? `${entry.module.name.slice(0, 21)}…` : entry.module.name;
          ctx.fillText(title, item.x + 12, item.y + 48);
          ctx.fillStyle = subCol;
          ctx.font = '500 13px ui-monospace, monospace';
          ctx.fillText(`${entry.project.namespace}/${entry.topFolder} · ${entry.module.kind}`, item.x + 12, item.y + 74);
        }
      }
    }

    ctx.restore();

    const hudEl = document.getElementById('afHudStats');
    if (hudEl) {
      hudEl.textContent = `LOD 1 Canvas · ${visibleItems.length.toLocaleString()}/${world.positions.size.toLocaleString()} visible · ${edgesDrawn} edges · ${this.heatmapMode} heatmap`;
    }
  }

  private getVisibleDomEntries(state: StudioState): IndexedModuleEntry[] {
    const world = this.getWorldLayout(state);
    const vp = document.getElementById('afViewport');
    const vw = vp?.clientWidth || 960;
    const vh = vp?.clientHeight || 600;
    const padX = 320 / Math.max(0.2, this.zoom);
    const padY = 260 / Math.max(0.2, this.zoom);
    const rx1 = -this.panX / this.zoom - padX;
    const ry1 = -this.panY / this.zoom - padY;
    const rx2 = (vw - this.panX) / this.zoom + padX;
    const ry2 = (vh - this.panY) / this.zoom + padY;

    const hits = world.spatialIndex.queryRect(rx1, ry1, rx2, ry2, 68);
    // Always keep the selected module mounted if it's in the current world
    const entries = hits.map((h) => h.data);
    if (this.selectedModuleId && world.positions.has(this.selectedModuleId) && !entries.some((e) => e.module.id === this.selectedModuleId)) {
      const sel = getSolutionGraphIndex(state.solution).moduleById.get(this.selectedModuleId);
      if (sel) entries.push(sel);
    }
    return entries;
  }

  private refreshDomFrustumIfChanged(state: StudioState, callbacks: StudioCallbacks): void {
    const entries = this.getVisibleDomEntries(state);
    const key = entries.map((e) => e.module.id).join(',');
    if (key === this.lastDomFrustumKey) return;
    this.lastDomFrustumKey = key;

    const nodesLayer = document.getElementById('afNodesLayer');
    if (!nodesLayer) return;
    nodesLayer.innerHTML = this.buildDomNodesHtml(state, entries);
    this.wireNodeLayerEvents(state, callbacks);
    this.renderEdgesOnly(state, entries);

    const hudEl = document.getElementById('afHudStats');
    if (hudEl) {
      const totalScope = this.getWorldLayout(state).positions.size;
      hudEl.textContent = `LOD 2 Virtualized · ${entries.length} DOM cards (${totalScope.toLocaleString()} in scope) · ${state.solution.workflows.length.toLocaleString()} flows`;
    }
  }

  private buildDomNodesHtml(state: StudioState, entries: IndexedModuleEntry[]): string {
    const sln = state.solution;
    const idx = getSolutionGraphIndex(sln);
    const world = this.getWorldLayout(state);
    const analysis = this.getAnalysis(state);
    const ver = state.solutionVerification;
    const neighborhood =
      this.focusHops > 0 && this.selectedModuleId ? computeNeighborhood(sln, this.selectedModuleId, this.focusHops as 1 | 2) : null;

    return entries
      .map((entry) => {
        const { project, module } = entry;
        const summary = idx.getSummary(module.id)!;
        const pt = world.positions.get(module.id) || { x: 60, y: 60 };
        const meta = MODULE_KIND_META[module.kind] || MODULE_KIND_META.screen;
        const isSelected = module.id === this.selectedModuleId;
        const isSimActive = this.simulateMode && module.id === this.activeSimModuleId;
        const isPulsed = this.pulsedModuleIds.has(module.id);
        const isDimmed = Boolean(neighborhood && !neighborhood.moduleIds.has(module.id));
        const isEntry = analysis.entryModuleId === module.id;
        const errs = ver?.moduleResults.get(module.id)?.errorCount ?? 0;
        const stripeColor = this.resolveNodeColor(state, entry);

        let rt = state.moduleRuntimeStates.get(module.id);
        if (!rt) {
          rt = computeInitialStateMap(module.graph);
          state.moduleRuntimeStates.set(module.id, rt);
        }
        const evalSum = evaluateModuleSummary(module.graph, rt);
        const liveChips = evalSum.states
          .slice(0, 2)
          .map((s) => `<span class="af-kv-chip"><strong>${escapeHtml(s.name)}</strong>=${escapeHtml(s.value)}</span>`)
          .join('');
        const invBadge =
          evalSum.invariants.length > 0
            ? `<span class="af-inv-chip ${evalSum.allHold ? 'ok' : 'err'}">${evalSum.allHold ? '✓' : '✗'} ${evalSum.invariants.filter((i) => i.holds).length}/${evalSum.invariants.length} inv</span>`
            : `<span class="af-inv-chip ${errs === 0 ? 'ok' : 'err'}">${errs === 0 ? '✓ OK' : `✗ ${errs}`}</span>`;

        const inlineActionsHtml =
          (this.simulateMode || summary.layer === 'viewmodel') && evalSum.actions.length > 0
            ? `<div class="af-inline-actions">
                ${evalSum.actions
                  .slice(0, 3)
                  .map(
                    (a) =>
                      `<button type="button" class="af-act-fire-btn" data-af-fire-mod="${escapeHtml(module.id)}" data-af-fire-act="${escapeHtml(a.name)}" title="Run ${escapeHtml(a.name)} & watch live cross-module flow">⚡ ${escapeHtml(a.name)}</button>`
                  )
                  .join('')}
              </div>`
            : '';

        const inPortsHtml = summary.inputs
          .map((p) => {
            const pColor = LINK_META[p.channel].color;
            return `<div class="af-port-row in">
              <span class="af-port-dot" data-af-port-in="${escapeHtml(p.id)}" data-af-port-mod="${escapeHtml(module.id)}" style="background:${pColor}" title="Drop wire onto ${escapeHtml(p.label)} (${p.channel})"></span>
              <span class="af-port-name">${escapeHtml(p.label)}</span>
            </div>`;
          })
          .join('');

        const outPortsHtml = summary.outputs
          .map((p) => {
            const pColor = LINK_META[p.channel].color;
            return `<div class="af-port-row out">
              <span class="af-port-dot" data-af-port-out="${escapeHtml(p.id)}" data-af-port-mod="${escapeHtml(module.id)}" style="background:${pColor}" title="Drag wire from ${escapeHtml(p.label)} (${p.channel})"></span>
              <span class="af-port-name">${escapeHtml(p.label)}</span>
            </div>`;
          })
          .join('');

        return `<article class="af-node${isSelected ? ' selected' : ''}${isSimActive ? ' sim-active' : ''}${isPulsed ? ' pulsed' : ''}${isDimmed ? ' dimmed' : ''}" data-layer="${summary.layer}" data-af-mod="${escapeHtml(module.id)}" style="left:${pt.x}px;top:${pt.y}px">
          <div class="af-node-stripe" style="background:${escapeHtml(stripeColor)}"></div>
          <div class="af-node-head" data-af-drag="${escapeHtml(module.id)}">
            <div class="af-node-title-wrap">
              <div class="af-node-title">
                <span style="display:inline-flex;align-items:center;color:var(--text-secondary)">${renderModuleKindIcon(module.kind, 13)}</span>
                <span>${escapeHtml(module.name)}</span>
                ${isEntry ? `<span class="af-entry-badge">★ Entry</span>` : ''}
              </div>
              <div class="af-node-sub">${escapeHtml(project.namespace)} / ${escapeHtml(module.folder)} · ${escapeHtml(meta.label)}</div>
            </div>
            <div class="af-node-quick">
              <button type="button" class="af-qbtn" data-af-open-graph="${escapeHtml(module.id)}" title="Open Micro Node Graph">${renderIcon('graph', { size: 12 })}</button>
              <button type="button" class="af-qbtn" data-af-open-proto="${escapeHtml(module.id)}" title="Run in Prototype">${renderIcon('play', { size: 12 })}</button>
              <button type="button" class="af-qbtn" data-af-pin-multi="${escapeHtml(module.id)}" title="Pin to Multi-View">${renderIcon('grid', { size: 12 })}</button>
            </div>
          </div>
          <div class="af-live-strip">
            ${liveChips || `<span class="af-kv-chip">${summary.totalNodes} nodes</span>`}
            ${invBadge}
          </div>
          ${inlineActionsHtml}
          <div class="af-ports-body">
            <div class="af-ports-col in">${inPortsHtml}</div>
            <div class="af-ports-col out">${outPortsHtml}</div>
          </div>
        </article>`;
      })
      .join('');
  }

  private renderEdgesOnly(state: StudioState, visibleEntries?: IndexedModuleEntry[]): void {
    const svgLayer = document.getElementById('afEdgesG');
    const labelsLayer = document.getElementById('afEdgeLabelsLayer');
    if (!svgLayer || !labelsLayer) return;

    const tier = this.getEffectiveTier(state);
    if (tier !== 'dom') return;

    const sln = state.solution;
    const idx = getSolutionGraphIndex(sln);
    const world = this.getWorldLayout(state);
    const entries = visibleEntries || this.getVisibleDomEntries(state);
    const visibleSet = new Set(entries.map((e) => e.module.id));

    const neighborhood =
      this.focusHops > 0 && this.selectedModuleId
        ? computeNeighborhood(sln, this.selectedModuleId, this.focusHops as 1 | 2)
        : null;

    const paths: string[] = [];
    const pills: string[] = [];
    const drawnIds = new Set<string>();

    // Only inspect edges touching visible DOM cards (O(visible) instead of O(all 10,000 workflows)!)
    for (const entry of entries) {
      const outs = idx.outLinks.get(entry.module.id) ?? [];
      for (const wf of outs) {
        if (drawnIds.has(wf.id)) continue;
        if (!this.enabledKinds.has(wf.kind)) continue;
        if (!visibleSet.has(wf.toModuleId)) continue;
        drawnIds.add(wf.id);

        const fromS = idx.getSummary(wf.fromModuleId);
        const toS = idx.getSummary(wf.toModuleId);
        if (!fromS || !toS) continue;

        const p1 = this.getPortCoords(world, fromS, wf.fromPort, 'out');
        const p2 = this.getPortCoords(world, toS, wf.toPort, 'in');

        const dx = Math.max(60, Math.abs(p2.x - p1.x) * 0.46);
        const c1x = p1.x + dx;
        const c2x = p2.x - dx;
        const d = `M ${p1.x} ${p1.y} C ${c1x} ${p1.y}, ${c2x} ${p2.y}, ${p2.x} ${p2.y}`;
        const mx = 0.125 * p1.x + 0.375 * c1x + 0.375 * c2x + 0.125 * p2.x;
        const my = 0.125 * p1.y + 0.375 * p1.y + 0.375 * p2.y + 0.125 * p2.y;

        const meta = LINK_META[wf.kind];
        const isSelected = wf.id === this.selectedLinkId;
        const isFired = this.firedLinkIds.has(wf.id);
        const isDimmed = Boolean(neighborhood && !neighborhood.linkIds.has(wf.id));
        const cls = `af-edge-path${isSelected ? ' selected' : ''}${isFired ? ' fired' : ''}${isDimmed ? ' dimmed' : ''}`;

        paths.push(
          `<path class="${cls}" data-af-edge="${escapeHtml(wf.id)}" d="${d}" stroke="${meta.color}"${meta.dash ? ` stroke-dasharray="${meta.dash}"` : ''} marker-end="url(#afArrow_${wf.kind})" />`
        );

        if (pills.length < 40 || isSelected || isFired) {
          const guardTag = wf.guardExpr ? ` <span style="opacity:0.7">[${escapeHtml(wf.guardExpr)}]</span>` : '';
          pills.push(
            `<button type="button" class="af-edge-label-pill${isSelected ? ' selected' : ''}${isFired ? ' fired' : ''}${isDimmed ? ' dimmed' : ''}" data-af-edge="${escapeHtml(wf.id)}" style="left:${Math.round(mx)}px;top:${Math.round(my)}px">
              <span style="color:${meta.color}">${meta.ico}</span>
              <span>${escapeHtml(wf.label || meta.label)}</span>${guardTag}
            </button>`
          );
        }
      }
    }

    svgLayer.innerHTML = paths.join('');
    labelsLayer.innerHTML = pills.join('');

    const bindSelect = (el: Element) => {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const id = (el as HTMLElement).dataset.afEdge;
        if (!id || !this.lastState || !this.lastCallbacks) return;
        this.selectedLinkId = id;
        this.selectedModuleId = null;
        this.showInspector = true;
        this.render(this.lastState, this.lastCallbacks);
      });
    };
    svgLayer.querySelectorAll('[data-af-edge]').forEach(bindSelect);
    labelsLayer.querySelectorAll('[data-af-edge]').forEach(bindSelect);
  }

  private drawMinimap(state: StudioState): void {
    const canvas = document.getElementById('afMinimap') as HTMLCanvasElement | null;
    const vp = document.getElementById('afViewport');
    if (!canvas || !vp) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const tier = this.getEffectiveTier(state);
    const isDark = getComputedStyle(document.documentElement).colorScheme === 'dark';
    const cacheKey = `${state.solution.id}:${tier}:${this.filterProjectId}:${this.filterFolder}:${this.layoutMode}:${this.heatmapMode}:${isDark}`;

    if (!this.minimapCacheCanvas || this.minimapCacheKey !== cacheKey) {
      if (!this.minimapCacheCanvas) {
        this.minimapCacheCanvas = document.createElement('canvas');
      }
      this.minimapCacheCanvas.width = cw;
      this.minimapCacheCanvas.height = ch;
      const bctx = this.minimapCacheCanvas.getContext('2d')!;
      bctx.fillStyle = isDark ? '#18181b' : '#f8fafc';
      bctx.fillRect(0, 0, cw, ch);

      const boxes: Array<{ x: number; y: number; w: number; h: number; color: string }> = [];
      if (tier === 'galaxy') {
        const { clusters } = computeProjectClusterGraph(state.solution);
        for (const c of clusters) boxes.push({ x: c.x, y: c.y, w: 280, h: 160, color: c.color });
      } else if (tier === 'folders' && this.filterProjectId !== 'all') {
        const { clusters } = computeFolderClusterGraph(state.solution, this.filterProjectId);
        for (const c of clusters) boxes.push({ x: c.x, y: c.y, w: 280, h: 160, color: c.color });
      } else {
        const world = this.getWorldLayout(state);
        const idx = getSolutionGraphIndex(state.solution);
        for (const [id, pt] of world.positions.entries()) {
          const entry = idx.moduleById.get(id);
          if (!entry) continue;
          boxes.push({
            x: pt.x,
            y: pt.y,
            w: ARCH_NODE_WIDTH,
            h: ARCH_NODE_HEIGHT,
            color: this.resolveNodeColor(state, entry)
          });
        }
      }

      if (boxes.length > 0) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          if (b.x < minX) minX = b.x;
          if (b.y < minY) minY = b.y;
          if (b.x + b.w > maxX) maxX = b.x + b.w;
          if (b.y + b.h > maxY) maxY = b.y + b.h;
        }
        const pad = 80;
        minX -= pad;
        minY -= pad;
        maxX += pad;
        maxY += pad;
        const scale = Math.min((cw - 12) / Math.max(1, maxX - minX), (ch - 12) / Math.max(1, maxY - minY));
        const ox = (cw - (maxX - minX) * scale) / 2 - minX * scale;
        const oy = (ch - (maxY - minY) * scale) / 2 - minY * scale;

        bctx.globalAlpha = 0.78;
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          bctx.fillStyle = b.color;
          bctx.fillRect(b.x * scale + ox, b.y * scale + oy, Math.max(1.5, b.w * scale), Math.max(1.5, b.h * scale));
        }
        bctx.globalAlpha = 1;
        this.minimapBounds = { minX, minY, scale, ox, oy };
      } else {
        this.minimapBounds = null;
      }
      this.minimapCacheKey = cacheKey;
    }

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(this.minimapCacheCanvas, 0, 0);

    if (this.minimapBounds) {
      const { scale, ox, oy } = this.minimapBounds;
      const vx = (-this.panX / this.zoom) * scale + ox;
      const vy = (-this.panY / this.zoom) * scale + oy;
      const vw = (vp.clientWidth / this.zoom) * scale;
      const vh = (vp.clientHeight / this.zoom) * scale;
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, Math.max(6, vw), Math.max(6, vh));
    }
  }

  private stopAutoWalk(): void {
    this.autoWalking = false;
    if (this.autoWalkTimer !== null) {
      window.clearInterval(this.autoWalkTimer);
      this.autoWalkTimer = null;
    }
  }

  private toggleAutoWalk(state: StudioState, callbacks: StudioCallbacks): void {
    if (this.autoWalking) {
      this.stopAutoWalk();
      this.render(state, callbacks);
      return;
    }
    this.simulateMode = true;
    this.autoWalking = true;
    if (!this.activeSimModuleId) {
      this.activeSimModuleId = this.getAnalysis(state).entryModuleId || state.activeModuleId || null;
    }
    const stepOnce = () => {
      const host = document.getElementById('appFlowStage');
      if (!host || host.hidden || !this.lastState || !this.lastCallbacks) {
        this.stopAutoWalk();
        return;
      }
      const idx = getSolutionGraphIndex(this.lastState.solution);
      const curId = this.activeSimModuleId || this.getAnalysis(this.lastState).entryModuleId || idx.allModules[0]?.module.id;
      if (!curId) {
        this.stopAutoWalk();
        return;
      }
      const outs = (idx.outLinks.get(curId) ?? []).filter((w) => w.kind === 'navigate' || w.kind === 'event');
      const nextLink = outs[0];
      const summary = idx.getSummary(curId);
      const actionToRun =
        (nextLink && nextLink.fromPort && nextLink.fromPort !== 'output' ? nextLink.fromPort : null) ||
        summary?.actionNames[0] ||
        'output';
      this.fireSimulatedAction(this.lastState, this.lastCallbacks, curId, actionToRun);
      // If we reached a dead end, loop back to entry screen on next tick
      if (!outs.length) {
        this.activeSimModuleId = this.getAnalysis(this.lastState).entryModuleId || curId;
      }
    };
    stepOnce();
    this.autoWalkTimer = window.setInterval(stepOnce, 1200);
  }

  private fireSimulatedAction(state: StudioState, callbacks: StudioCallbacks, modId: string, actionName: string): void {
    this.simulateMode = true;
    const result = simulateSolutionWorkflowStep(state.solution, state.moduleRuntimeStates, modId, actionName);

    if (state.activeModuleId && result.updatedModuleIds.includes(state.activeModuleId)) {
      const updated = state.moduleRuntimeStates.get(state.activeModuleId);
      if (updated) state.runtimeState = { ...updated };
    }

    this.firedLinkIds = new Set(result.firedLinkIds);
    this.pulsedModuleIds = new Set(result.updatedModuleIds);
    if (result.navigatedToModuleId) {
      this.activeSimModuleId = result.navigatedToModuleId;
      this.selectedModuleId = result.navigatedToModuleId;
    } else {
      this.activeSimModuleId = modId;
    }
    if (result.hops.length > 0) {
      this.journeyHops = [...this.journeyHops, ...result.hops].slice(-12);
    } else {
      const src = findModuleInSolution(state.solution, modId)?.module;
      this.journeyHops = [
        ...this.journeyHops,
        {
          linkId: '',
          kind: 'event' as WorkflowLinkKind,
          fromModuleId: modId,
          fromModuleName: src?.name || modId,
          toModuleId: modId,
          toModuleName: src?.name || modId,
          label: actionName,
          detail: `Ran ${src?.name || modId}.${actionName}`
        }
      ].slice(-12);
    }

    this.render(state, callbacks);
    const navName = result.navigatedToModuleId
      ? findModuleInSolution(state.solution, result.navigatedToModuleId)?.module.name
      : null;
    showToast(
      navName
        ? `▶ ${actionName} → navigated to ${navName} (${result.hops.length} flow hop${result.hops.length === 1 ? '' : 's'})`
        : `⚡ Dispatched ${actionName} (${result.updatedModuleIds.length} module${result.updatedModuleIds.length === 1 ? '' : 's'} updated)`
    );
  }

  private spawnConnectedModule(
    state: StudioState,
    callbacks: StudioCallbacks,
    anchorModId: string,
    role: 'view' | 'viewmodel'
  ): void {
    const idx = getSolutionGraphIndex(state.solution);
    const anchor = idx.moduleById.get(anchorModId);
    if (!anchor) return;
    const world = this.getWorldLayout(state);
    const anchorPos = world.positions.get(anchorModId) || { x: 100, y: 100 };

    const tplId = role === 'view' ? 'blank_screen' : 'state_store_vm';
    const baseName = role === 'view' ? `${anchor.module.name}Next` : `${anchor.module.name}VM`;
    const folder = anchor.module.folder || (role === 'view' ? 'Views' : 'ViewModels');
    const created = createModuleFromTemplate(state.solution, anchor.project.id, tplId, baseName, folder);
    if (!created) return;

    if (!state.solution.appFlowLayout) state.solution.appFlowLayout = { mode: this.layoutMode, positions: {} };
    if (!state.solution.appFlowLayout.positions) state.solution.appFlowLayout.positions = {};
    state.solution.appFlowLayout.positions[created.id] =
      role === 'view'
        ? { x: anchorPos.x + ARCH_NODE_WIDTH + 110, y: anchorPos.y }
        : { x: Math.max(40, anchorPos.x - ARCH_NODE_WIDTH - 110), y: anchorPos.y };

    if (role === 'view') {
      const srcSummary = idx.getSummary(anchor.module.id)!;
      const fromAct = srcSummary.actionNames[0] || 'output';
      const link = addWorkflowLink(state.solution, {
        fromModuleId: anchor.module.id,
        fromPort: fromAct,
        toModuleId: created.id,
        toPort: 'input',
        kind: 'navigate',
        label: `Open ${created.name}`,
        transition: 'slide'
      });
      this.selectedLinkId = link.id;
      this.selectedModuleId = created.id;
    } else {
      const freshIdx = getSolutionGraphIndex(state.solution);
      const vmSummary = freshIdx.getSummary(created.id);
      const fromSym = vmSummary?.stateNames[0] || 'balance';
      addWorkflowLink(state.solution, {
        fromModuleId: created.id,
        fromPort: fromSym,
        toModuleId: anchor.module.id,
        toPort: 'import_in',
        kind: 'dependency',
        label: `Provides ${created.name}.${fromSym}`
      });
      this.selectedModuleId = created.id;
      this.selectedLinkId = null;
    }

    this.cachedWorld = null;
    this.cachedAnalysis = null;
    saveSolutionToBrowser(state.solution);
    callbacks.verifyEntireSolution();
    this.render(state, callbacks);
    showToast(`✓ Created & wired ${role === 'view' ? 'View' : 'ViewModel'} '${created.name}'`);
  }

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.lastState = state;
    this.lastCallbacks = callbacks;
    this.bindGlobalPointerEvents();
    this.syncSolutionReset(state);

    const host = getRequiredEl('appFlowStage');
    const sln = state.solution;
    const idx = getSolutionGraphIndex(sln);
    const totalMods = idx.allModules.length;
    const analysis = this.getAnalysis(state);
    const tier = this.getEffectiveTier(state);
    const ver = state.solutionVerification;

    const activeProj = this.filterProjectId !== 'all' ? idx.projectById.get(this.filterProjectId) ?? null : null;

    // 1. Top Command Bar
    const projectOpts = [
      `<option value="all"${this.filterProjectId === 'all' ? ' selected' : ''}>All Domains (${sln.projects.length} proj · ${totalMods.toLocaleString()} mod)</option>`,
      ...sln.projects.map(
        (p) =>
          `<option value="${escapeHtml(p.id)}"${this.filterProjectId === p.id ? ' selected' : ''}>${escapeHtml(p.name)} (${p.modules.length.toLocaleString()})</option>`
      )
    ].join('');

    const kindPills = (['navigate', 'event', 'state_sync', 'dependency'] as WorkflowLinkKind[])
      .map((k) => {
        const m = LINK_META[k];
        const active = this.enabledKinds.has(k);
        return `<button type="button" class="af-link-pill${active ? ' active' : ''}" data-af-kind="${k}" title="Toggle ${m.label} wires">
          <span class="dot" style="background:${m.color}"></span>${m.ico} ${m.label} (${analysis.linkCountsByKind[k].toLocaleString()})
        </button>`;
      })
      .join('');

    // Search Jump Dropdown (10,000+ modules in <2ms!)
    const searchHits = this.searchQuery.trim()
      ? idx.search(this.searchQuery, { limit: 16 })
      : [];
    const searchDropdownHtml =
      this.searchQuery.trim().length > 0
        ? `<div class="af-search-dropdown scroller" id="afSearchDropdown">
            ${
              searchHits.length === 0
                ? `<div class="af-search-empty">No matching Views or ViewModels across ${totalMods.toLocaleString()} modules</div>`
                : searchHits
                    .map((hit) => {
                      const meta = MODULE_KIND_META[hit.module.kind] || MODULE_KIND_META.screen;
                      return `<button type="button" class="af-search-hit" data-af-jump-mod="${escapeHtml(hit.module.id)}">
                        <span class="dot" style="background:${escapeHtml(hit.project.color)}"></span>
                        <span class="af-search-hit-name">${escapeHtml(hit.module.name)}</span>
                        <span class="af-search-hit-meta">${escapeHtml(hit.project.namespace)}/${escapeHtml(hit.topFolder)} · ${meta.label}</span>
                      </button>`;
                    })
                    .join('')
            }
          </div>`
        : '';

    // Hierarchical Breadcrumb Navigation Strip
    const breadcrumbsHtml = `
      <div class="af-breadcrumb-bar" id="afBreadcrumbs">
        <div class="af-bc-trail">
          <button type="button" class="af-bc-btn${this.filterProjectId === 'all' ? ' active' : ''}" id="afBcRootBtn">
            ⬡ All Domains (${totalMods.toLocaleString()})
          </button>
          ${
            activeProj
              ? `<span class="af-bc-sep">›</span>
                 <button type="button" class="af-bc-btn${this.filterFolder === 'all' ? ' active' : ''}" id="afBcProjBtn">
                   <span class="dot" style="background:${escapeHtml(activeProj.color)}"></span>
                   ${escapeHtml(activeProj.name)} (${activeProj.modules.length.toLocaleString()})
                 </button>`
              : ''
          }
          ${
            activeProj && this.filterFolder !== 'all'
              ? `<span class="af-bc-sep">›</span>
                 <span class="af-bc-btn active">📁 ${escapeHtml(this.filterFolder)} (${this.getFilteredCount(state).toLocaleString()})</span>`
              : ''
          }
        </div>
        <div class="af-bc-controls">
          <div class="stage-mode-seg compact" role="group" aria-label="Semantic Zoom Tier">
            <button type="button" class="stage-seg-btn${tier === 'galaxy' ? ' active' : ''}" data-af-tier="galaxy" title="LOD 0: Project Domain Galaxy">Galaxy</button>
            ${
              activeProj
                ? `<button type="button" class="stage-seg-btn${tier === 'folders' ? ' active' : ''}" data-af-tier="folders" title="LOD 0.5: Folder Sub-Clusters">Folders</button>`
                : ''
            }
            <button type="button" class="stage-seg-btn${tier === 'canvas' ? ' active' : ''}" data-af-tier="canvas" title="LOD 1: 60fps High-DPI Canvas World (renders all 10,000+ nodes live)">Canvas ${totalMods >= 1000 ? `${Math.round(totalMods / 1000)}k` : 'All'}</button>
            <button type="button" class="stage-seg-btn${tier === 'dom' ? ' active' : ''}" data-af-tier="dom" title="LOD 2: Frustum-Culled Virtualized Interactive Cards">Cards</button>
          </div>
          <select id="afHeatmapSelect" class="console-select" aria-label="Architecture Heatmap Mode" title="Color all nodes by Project, Verification Health, MVVM Layer, or Entry Reachability">
            <option value="project"${this.heatmapMode === 'project' ? ' selected' : ''}>Heatmap: Domain</option>
            <option value="health"${this.heatmapMode === 'health' ? ' selected' : ''}>Heatmap: Health</option>
            <option value="layer"${this.heatmapMode === 'layer' ? ' selected' : ''}>Heatmap: MVVM Layer</option>
            <option value="reachability"${this.heatmapMode === 'reachability' ? ' selected' : ''}>Heatmap: Reachability</option>
          </select>
        </div>
      </div>
    `;

    // 2. Render World Content across all 4 Semantic Zoom Tiers
    let framesHtml = '';
    let nodesHtml = '';
    let clusterEdgesSvg = '';
    let domEntries: IndexedModuleEntry[] = [];

    if (tier === 'galaxy') {
      const { clusters, edges } = computeProjectClusterGraph(sln);
      const cMap = new Map(clusters.map((c) => [c.projectId, c]));

      clusterEdgesSvg = edges
        .map((e) => {
          const from = cMap.get(e.fromProjectId);
          const to = cMap.get(e.toProjectId);
          if (!from || !to) return '';
          const x1 = from.x + 280;
          const y1 = from.y + 78;
          const x2 = to.x;
          const y2 = to.y + 78;
          const dx = Math.max(55, Math.abs(x2 - x1) * 0.45);
          const strokeW = Math.min(6, 1.8 + Math.log2(e.count + 1) * 1.1);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 8;
          return `<g>
            <path d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}" fill="none" stroke="#6366f1" stroke-width="${strokeW}" opacity="0.68" marker-end="url(#afArrow_dependency)" />
            <rect x="${mx - 24}" y="${my - 9}" width="48" height="18" rx="9" fill="var(--bg-surface)" stroke="var(--border-strong)" />
            <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-family="var(--font-mono)">${e.count}</text>
          </g>`;
        })
        .join('');

      nodesHtml = clusters
        .map((c) => {
          const proj = idx.projectById.get(c.projectId);
          let projErrs = 0;
          if (proj && ver) {
            for (const m of proj.modules) projErrs += ver.moduleResults.get(m.id)?.errorCount ?? 0;
          }
          return `<article class="af-cluster-card" style="left:${c.x}px;top:${c.y}px" data-af-drill-proj="${escapeHtml(c.projectId)}">
            <div class="af-node-stripe" style="background:${escapeHtml(c.color)}"></div>
            <div class="af-cluster-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <strong style="font-size:13px">${escapeHtml(c.name)}</strong>
                <span class="explorer-stats">${c.moduleCount.toLocaleString()} mod</span>
              </div>
              <div style="font-size:10.5px;color:var(--text-muted)">Namespace: <code>${escapeHtml(c.namespace)}</code></div>
              <div class="af-cluster-metrics">
                <span class="af-kv-chip">▣ ${c.viewCount} Views</span>
                <span class="af-kv-chip">λ ${c.vmCount} VMs/Data</span>
                <span class="af-kv-chip">◫ ${c.templateCount} UI/Tpl</span>
                <span class="af-kv-chip">⊢ ${c.proofCount} Proofs</span>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px">
                <span class="${projErrs === 0 ? 'count-ok' : 'count-err'}" style="font-size:10.5px">${projErrs === 0 ? '✓ Verified' : `✗ ${projErrs} err`}</span>
                <span class="btn btn-sm" style="pointer-events:none">Drill Folders →</span>
              </div>
            </div>
          </article>`;
        })
        .join('');
    } else if (tier === 'folders' && activeProj) {
      const { clusters, edges } = computeFolderClusterGraph(sln, activeProj.id);
      const fMap = new Map(clusters.map((c) => [c.folderKey, c]));

      clusterEdgesSvg = edges
        .map((e) => {
          const from = fMap.get(e.fromFolderKey);
          const to = fMap.get(e.toFolderKey);
          if (!from || !to) return '';
          const x1 = from.x + 280;
          const y1 = from.y + 78;
          const x2 = to.x;
          const y2 = to.y + 78;
          const dx = Math.max(55, Math.abs(x2 - x1) * 0.45);
          const strokeW = Math.min(5.5, 1.8 + Math.log2(e.count + 1));
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 8;
          return `<g>
            <path d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}" fill="none" stroke="${escapeHtml(activeProj.color)}" stroke-width="${strokeW}" opacity="0.72" marker-end="url(#afArrow_navigate)" />
            <rect x="${mx - 22}" y="${my - 9}" width="44" height="18" rx="9" fill="var(--bg-surface)" stroke="var(--border-strong)" />
            <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-family="var(--font-mono)">${e.count}</text>
          </g>`;
        })
        .join('');

      nodesHtml = clusters
        .map((fc) => {
          return `<article class="af-cluster-card af-folder-cluster" style="left:${fc.x}px;top:${fc.y}px" data-af-drill-folder="${escapeHtml(fc.folderName)}">
            <div class="af-node-stripe" style="background:${escapeHtml(fc.color)}"></div>
            <div class="af-cluster-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <strong style="font-size:13px">📁 ${escapeHtml(fc.folderName)}</strong>
                <span class="explorer-stats">${fc.moduleCount.toLocaleString()} mod</span>
              </div>
              <div style="font-size:10.5px;color:var(--text-muted)">${escapeHtml(activeProj.name)} / <code>${escapeHtml(fc.folderName)}</code></div>
              <div class="af-cluster-metrics">
                <span class="af-kv-chip">▣ ${fc.viewCount} Views</span>
                <span class="af-kv-chip">λ ${fc.vmCount} VMs</span>
                <span class="af-kv-chip">◫ ${fc.componentCount} UI/Tpl</span>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px">
                <span class="count-ok" style="font-size:10.5px">✓ Sub-Cluster</span>
                <span class="btn btn-sm" style="pointer-events:none">Inspect Folder →</span>
              </div>
            </div>
          </article>`;
        })
        .join('');
    } else if (tier === 'dom') {
      const world = this.getWorldLayout(state);
      framesHtml = world.frames
        .map(
          (f) => `<div class="af-frame" style="left:${f.x}px;top:${f.y}px;width:${f.width}px;height:${f.height}px;border-color:${escapeHtml(f.color)}66">
            <div class="af-frame-head">
              <span class="dot" style="background:${escapeHtml(f.color)}"></span>
              <span class="af-frame-title">${escapeHtml(f.label)}</span>
              <span class="af-frame-sub">${escapeHtml(f.subtitle)}</span>
            </div>
          </div>`
        )
        .join('');
      domEntries = this.getVisibleDomEntries(state);
      this.lastDomFrustumKey = domEntries.map((e) => e.module.id).join(',');
      nodesHtml = this.buildDomNodesHtml(state, domEntries);
    }

    // 3. Live Journey Strip
    const journeyBarHtml =
      this.simulateMode || this.journeyHops.length > 0
        ? `<div class="af-journey-bar">
            <strong style="color:var(--accent-emerald-text);white-space:nowrap">▶ Live App Flow Sim</strong>
            ${
              this.journeyHops.length === 0
                ? `<span style="color:var(--text-secondary)">Click any <code>⚡ Action</code> button on a View or ViewModel node to trace live state sync, events &amp; navigation!</span>`
                : this.journeyHops
                    .map(
                      (h) =>
                        `<span class="af-hop-pill"><span class="dot" style="background:${LINK_META[h.kind].color}"></span>${escapeHtml(h.fromModuleName)} ${LINK_META[h.kind].ico} ${escapeHtml(h.toModuleName)} <span style="opacity:0.7">(${escapeHtml(h.detail)})</span></span>`
                    )
                    .join('<span style="opacity:0.45">›</span>')
            }
            ${
              this.journeyHops.length > 0
                ? `<button type="button" class="btn btn-sm" id="afResetSimBtn" style="margin-left:auto">↺ Reset Sim</button>`
                : ''
            }
          </div>`
        : '';

    const inspectorHtml = this.buildInspectorHtml(state, analysis);
    const hudStatsText =
      tier === 'galaxy'
        ? `${this.getTierBadgeText(tier)} · ${sln.projects.length} domains · ${totalMods.toLocaleString()} modules`
        : tier === 'folders'
          ? `${this.getTierBadgeText(tier)} · ${activeProj?.name || ''} · ${this.getFilteredCount(state).toLocaleString()} modules`
          : tier === 'canvas'
            ? `${this.getTierBadgeText(tier)} · ${this.getFilteredCount(state).toLocaleString()} modules · ${this.heatmapMode}`
            : `${this.getTierBadgeText(tier)} · ${domEntries.length} DOM cards (${this.getFilteredCount(state).toLocaleString()} in scope)`;

    host.innerHTML = `
      <div class="af-toolbar">
        <div class="af-tb-group">
          <select id="afProjFilter" class="console-select" aria-label="Filter App Flow by Project">${projectOpts}</select>
          <select id="afLayoutSelect" class="console-select" aria-label="App Flow Layout Algorithm">
            <option value="layered"${this.layoutMode === 'layered' ? ' selected' : ''}>Layout: Layered Flow DAG</option>
            <option value="swimlanes"${this.layoutMode === 'swimlanes' ? ' selected' : ''}>Layout: MVVM Swimlanes</option>
            <option value="clusters"${this.layoutMode === 'clusters' ? ' selected' : ''}>Layout: Domain Clusters</option>
          </select>
          <button type="button" class="btn btn-sm" id="afAutoLayoutBtn" title="Recompute &amp; Fit Architecture Layout">Auto-Layout</button>
          <span class="af-tb-sep"></span>
          <div class="af-search-wrap">
            <input id="afSearchInput" class="input-ctrl mono" style="width:168px;height:24px;font-size:10.5px" placeholder="Jump across ${totalMods.toLocaleString()} views…" value="${escapeHtml(this.searchQuery)}" />
            ${searchDropdownHtml}
          </div>
        </div>

        <div class="af-tb-group">
          ${kindPills}
        </div>

        <div class="af-tb-group">
          <button type="button" class="btn btn-sm${this.focusHops > 0 ? ' btn-hero' : ''}" id="afFocusBtn" title="Cycle Neighborhood Focus (Off / 1-Hop / 2-Hop around selected node)">◎ Focus: ${this.focusHops === 0 ? 'Off' : `${this.focusHops}-Hop`}</button>
          <button type="button" class="btn btn-sm af-sim-btn${this.simulateMode ? ' active' : ''}" id="afSimToggleBtn" title="Toggle Live Cross-Module Workflow Simulation">▶ Simulate</button>
          <button type="button" class="btn btn-sm${this.autoWalking ? ' btn-hero' : ''}" id="afAutoWalkBtn" title="Auto-Walk Connected Views &amp; ViewModels along Flow Wires">${this.autoWalking ? '⏸ Stop Walk' : '⏭ Auto-Walk'}</button>
          <button type="button" class="btn btn-sm" id="afLoadSaasBtn" title="Load Connected Multi-View SaaS Showcase (18 Views &amp; VMs, 27 Wires)">⬡ 18-View SaaS</button>
          <button type="button" class="btn btn-sm" id="afExplodeFlowBtn" title="Open CAD Exploded View of Active Slice">❖ Explode</button>
          <button type="button" class="btn btn-sm" id="afOrbit3dBtn" title="Open 3D Isometric Orbit Timeline View">🧊 3D</button>
          <span class="af-tb-sep"></span>
          <button type="button" class="btn btn-sm" id="afAddViewBtn" title="Add New View Module">+ View</button>
          <button type="button" class="btn btn-sm" id="afAddVmBtn" title="Add New ViewModel Module">+ VM</button>
          <button type="button" class="btn btn-sm${this.showInspector ? ' active' : ''}" id="afToggleInspBtn" title="Toggle Architecture &amp; Connection Inspector">⚙ Info</button>
        </div>
      </div>

      ${breadcrumbsHtml}
      ${journeyBarHtml}

      <div class="af-workspace">
        <div class="af-viewport${tier === 'canvas' ? ' af-canvas-mode' : ''}" id="afViewport">
          ${
            tier === 'canvas'
              ? `<canvas class="af-world-canvas" id="afWorldCanvas"></canvas>
                 <div class="af-canvas-tooltip" id="afCanvasTooltip" hidden></div>`
              : `<div class="af-world" id="afWorld">
                  <div class="af-frames-layer">${framesHtml}</div>
                  <svg class="af-edges-svg" id="afEdgesSvg">
                    <defs>
                      ${(['navigate', 'event', 'state_sync', 'dependency'] as WorkflowLinkKind[])
                        .map(
                          (k) => `<marker id="afArrow_${k}" markerWidth="9" markerHeight="9" refX="8" refY="3.5" orient="auto">
                            <polygon points="0 0, 8 3.5, 0 7" fill="${LINK_META[k].color}" />
                          </marker>`
                        )
                        .join('')}
                    </defs>
                    <g id="afEdgesG">${clusterEdgesSvg}</g>
                    <path id="afWirePreview" class="af-wire-preview" d="" style="display:none"></path>
                  </svg>
                  <div id="afEdgeLabelsLayer"></div>
                  <div class="af-nodes-layer" id="afNodesLayer">${nodesHtml}</div>
                </div>`
          }

          <div class="af-hud-bottom">
            <span class="mono" id="afHudStats" style="color:var(--text-muted);font-size:10px">${escapeHtml(hudStatsText)}</span>
            <span class="af-tb-sep"></span>
            <button type="button" class="hud-btn" id="afZoomOutBtn" title="Zoom Out">−</button>
            <button type="button" class="hud-btn" id="afZoomResetBtn" title="Reset Zoom"><span id="afZoomLbl">${Math.max(1, Math.round(this.zoom * 100))}%</span></button>
            <button type="button" class="hud-btn" id="afZoomInBtn" title="Zoom In">+</button>
            <button type="button" class="hud-btn" id="afFitBtn" title="Fit All Nodes">Fit</button>
          </div>

          <div class="af-minimap-box" title="App Flow Architecture Minimap (click to teleport)">
            <canvas id="afMinimap" width="144" height="88"></canvas>
          </div>
        </div>

        <aside class="af-inspector" id="afInspector" ${this.showInspector ? '' : 'hidden'}>
          ${inspectorHtml}
        </aside>
      </div>
    `;

    if (tier === 'canvas') {
      this.drawCanvasWorld(state);
    } else {
      this.applyWorldTransform();
      if (tier === 'dom') this.renderEdgesOnly(state, domEntries);
    }
    this.drawMinimap(state);
    this.wireStageEvents(state, callbacks);
  }

  private buildInspectorHtml(
    state: StudioState,
    analysis: ReturnType<typeof analyzeSolutionArchitecture>
  ): string {
    const sln = state.solution;
    const idx = getSolutionGraphIndex(sln);

    // Case A: Connection Wire Selected
    if (this.selectedLinkId) {
      const wf = sln.workflows.find((w) => w.id === this.selectedLinkId);
      if (wf) {
        const fromFound = idx.moduleById.get(wf.fromModuleId);
        const toFound = idx.moduleById.get(wf.toModuleId);
        const fromSyms = fromFound ? idx.getSummary(fromFound.module.id)?.exportSymbols ?? ['output'] : ['output'];
        const toSyms = toFound ? idx.getSummary(toFound.module.id)?.importSymbols ?? ['input'] : ['input'];
        const fromOpts = [...new Set([wf.fromPort, ...fromSyms])]
          .map((s) => `<option value="${escapeHtml(s)}"${s === wf.fromPort ? ' selected' : ''}>${escapeHtml(s)}</option>`)
          .join('');
        const toOpts = [...new Set([wf.toPort, ...toSyms])]
          .map((s) => `<option value="${escapeHtml(s)}"${s === wf.toPort ? ' selected' : ''}>${escapeHtml(s)}</option>`)
          .join('');

        return `
          <div class="af-insp-head">
            <span class="af-insp-title">Connection Inspector</span>
            <button type="button" class="btn btn-sm" id="afClearSelBtn">Overview</button>
          </div>
          <div class="af-insp-body scroller">
            <div class="af-insp-card">
              <div class="af-insp-label">Endpoints</div>
              <div style="font-size:11.5px;display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                <button type="button" class="btn btn-sm" data-af-sel-mod="${escapeHtml(wf.fromModuleId)}">${escapeHtml(fromFound?.module.name || wf.fromModuleId)}</button>
                <span>→</span>
                <button type="button" class="btn btn-sm" data-af-sel-mod="${escapeHtml(wf.toModuleId)}">${escapeHtml(toFound?.module.name || wf.toModuleId)}</button>
              </div>
            </div>

            <div class="af-insp-card">
              <label class="sln-field">
                <span>Connection Kind</span>
                <select id="afLinkKindSel" class="select-ctrl">
                  ${(['navigate', 'event', 'state_sync', 'dependency'] as WorkflowLinkKind[])
                    .map((k) => `<option value="${k}"${wf.kind === k ? ' selected' : ''}>${LINK_META[k].ico} ${LINK_META[k].label}</option>`)
                    .join('')}
                </select>
              </label>
              <label class="sln-field">
                <span>Label</span>
                <input id="afLinkLabelInp" class="input-ctrl" value="${escapeHtml(wf.label || '')}" />
              </label>
              <label class="sln-field">
                <span>Source Port (${escapeHtml(fromFound?.module.name || '')})</span>
                <select id="afLinkFromPortSel" class="select-ctrl mono">${fromOpts}</select>
              </label>
              <label class="sln-field">
                <span>Target Port (${escapeHtml(toFound?.module.name || '')})</span>
                <select id="afLinkToPortSel" class="select-ctrl mono">${toOpts}</select>
              </label>
              <label class="sln-field">
                <span>Guard Expression (optional)</span>
                <input id="afLinkGuardInp" class="input-ctrl mono" placeholder="e.g. apiQuota > 0" value="${escapeHtml(wf.guardExpr || '')}" />
              </label>
              ${
                wf.kind === 'navigate'
                  ? `<label class="sln-field">
                      <span>Route Transition</span>
                      <select id="afLinkTransSel" class="select-ctrl">
                        ${(['none', 'fade', 'slide', 'modal'] as RouteTransitionKind[])
                          .map((t) => `<option value="${t}"${(wf.transition || 'slide') === t ? ' selected' : ''}>${t}</option>`)
                          .join('')}
                      </select>
                    </label>`
                  : ''
              }
              <button type="button" class="btn btn-sm" id="afDeleteLinkBtn" style="color:var(--accent-danger-text);margin-top:4px">✕ Delete Connection</button>
            </div>
          </div>
        `;
      }
    }

    // Case B: View / ViewModel Node Selected
    if (this.selectedModuleId) {
      const found = idx.moduleById.get(this.selectedModuleId);
      if (found) {
        const { project, module } = found;
        const meta = MODULE_KIND_META[module.kind] || MODULE_KIND_META.screen;
        const isEntry = analysis.entryModuleId === module.id;
        let rt = state.moduleRuntimeStates.get(module.id);
        if (!rt) {
          rt = computeInitialStateMap(module.graph);
          state.moduleRuntimeStates.set(module.id, rt);
        }
        const evalSum = evaluateModuleSummary(module.graph, rt);
        const outgoing = idx.outLinks.get(module.id) ?? [];
        const incoming = idx.inLinks.get(module.id) ?? [];

        return `
          <div class="af-insp-head">
            <span class="af-insp-title" style="display:inline-flex;align-items:center;gap:5px"><span style="color:var(--signal-focus);display:inline-flex">${renderModuleKindIcon(module.kind, 14)}</span> ${escapeHtml(module.name)}</span>
            <button type="button" class="btn btn-sm" id="afClearSelBtn">Overview</button>
          </div>
          <div class="af-insp-body scroller">
            <div class="af-insp-card">
              <div style="font-size:11px;color:var(--text-secondary)">
                <strong>${escapeHtml(project.name)}</strong> / <code>${escapeHtml(module.folder)}</code> · ${escapeHtml(meta.label)}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                <button type="button" class="btn btn-sm btn-hero" data-af-open-graph="${escapeHtml(module.id)}">◈ Graph</button>
                <button type="button" class="btn btn-sm" data-af-open-proto="${escapeHtml(module.id)}">▶ Proto</button>
                <button type="button" class="btn btn-sm" data-af-pin-multi="${escapeHtml(module.id)}">⊞ Multi</button>
                <button type="button" class="btn btn-sm" data-af-open-scratchpad="${escapeHtml(module.id)}">✎ Pad</button>
                <button type="button" class="btn btn-sm" id="afSetEntryBtn" ${isEntry ? 'disabled' : ''}>${isEntry ? '★ Entry' : '☆ Entry'}</button>
              </div>
            </div>

            <div class="af-insp-card">
              <div class="af-insp-label">1-Click Connected Scaffolding &amp; Testing</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap">
                <button type="button" class="btn btn-sm" id="afSpawnViewBtn">+ Connect New View →</button>
                <button type="button" class="btn btn-sm" id="afAttachVmBtn">+ Attach ViewModel ←</button>
                <button type="button" class="btn btn-sm btn-hero" id="afTestClusterScratchpadBtn" title="Build a live Scratchpad test board with this module + its connected Flow neighbors">✎ Test Cluster in Scratchpad</button>
              </div>
            </div>

            <div class="af-insp-card">
              <div class="af-insp-label">Live State &amp; Actions (${evalSum.states.length} state · ${evalSum.actions.length} act)</div>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                ${evalSum.states
                  .map((s) => `<span class="af-kv-chip"><strong>${escapeHtml(s.name)}</strong> = ${escapeHtml(s.value)}</span>`)
                  .join('') || '<span style="font-size:11px;color:var(--text-muted)">No state fields</span>'}
              </div>
              ${
                evalSum.actions.length > 0
                  ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px">
                      ${evalSum.actions
                        .map(
                          (a) =>
                            `<button type="button" class="af-act-fire-btn" data-af-fire-mod="${escapeHtml(module.id)}" data-af-fire-act="${escapeHtml(a.name)}">⚡ ${escapeHtml(a.name)}</button>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </div>

            <div class="af-insp-card">
              <div class="af-insp-label">Outgoing Connections (${outgoing.length})</div>
              ${
                outgoing.length === 0
                  ? `<div style="font-size:11px;color:var(--text-muted)">Drag any right port dot onto another View or ViewModel to wire!</div>`
                  : outgoing
                      .slice(0, 16)
                      .map((w) => {
                        const t = idx.moduleById.get(w.toModuleId)?.module.name || w.toModuleId;
                        return `<div class="af-conn-row" data-af-edge="${escapeHtml(w.id)}">
                          <span><span style="color:${LINK_META[w.kind].color}">${LINK_META[w.kind].ico}</span> ${escapeHtml(t)} <small style="opacity:0.7">(${escapeHtml(w.fromPort)}→${escapeHtml(w.toPort)})</small></span>
                          <button type="button" class="unlink-btn" data-af-quick-del="${escapeHtml(w.id)}">×</button>
                        </div>`;
                      })
                      .join('')
              }
            </div>

            <div class="af-insp-card">
              <div class="af-insp-label">Incoming Connections (${incoming.length})</div>
              ${
                incoming.length === 0
                  ? `<div style="font-size:11px;color:var(--text-muted)">No incoming wires yet.</div>`
                  : incoming
                      .slice(0, 16)
                      .map((w) => {
                        const s = idx.moduleById.get(w.fromModuleId)?.module.name || w.fromModuleId;
                        return `<div class="af-conn-row" data-af-edge="${escapeHtml(w.id)}">
                          <span><span style="color:${LINK_META[w.kind].color}">${LINK_META[w.kind].ico}</span> ${escapeHtml(s)} <small style="opacity:0.7">(${escapeHtml(w.label)})</small></span>
                          <button type="button" class="unlink-btn" data-af-quick-del="${escapeHtml(w.id)}">×</button>
                        </div>`;
                      })
                      .join('')
              }
            </div>
          </div>
        `;
      }
    }

    // Case C: Architecture Health & Reachability Overview
    const sampleMods = idx.allModules.slice(0, 80);
    const modOpts = sampleMods
      .map(({ project, module }) => `<option value="${escapeHtml(module.id)}">${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`)
      .join('');

    const unreachableHtml =
      analysis.unreachableViewIds.length === 0
        ? `<div class="count-ok" style="font-size:11px">✓ All screens reachable from entry!</div>`
        : analysis.unreachableViewIds
            .slice(0, 8)
            .map((id) => {
              const m = idx.moduleById.get(id)?.module;
              return `<button type="button" class="af-conn-row" data-af-sel-mod="${escapeHtml(id)}">
                <span>⚠ ${escapeHtml(m?.name || id)}</span>
                <span style="font-size:10px;color:var(--text-muted)">Jump →</span>
              </button>`;
            })
            .join('');

    const brokenHtml =
      analysis.brokenPortLinks.length === 0
        ? `<div class="count-ok" style="font-size:11px">✓ All ${analysis.totalWorkflows.toLocaleString()} workflow port contracts valid</div>`
        : analysis.brokenPortLinks
            .slice(0, 6)
            .map(
              (b) => `<button type="button" class="af-conn-row" data-af-edge="${escapeHtml(b.linkId)}">
                <span>⚠ ${escapeHtml(b.moduleName)}.<code>${escapeHtml(b.port)}</code></span>
                <span style="font-size:10px;color:var(--accent-warn-text)">WF002</span>
              </button>`
            )
            .join('');

    return `
      <div class="af-insp-head">
        <span class="af-insp-title">App Flow Architecture Health</span>
      </div>
      <div class="af-insp-body scroller">
        <div class="af-health-grid">
          <div class="af-health-tile"><strong>${analysis.viewLayerCount.toLocaleString()}</strong><span>Views &amp; Flows</span></div>
          <div class="af-health-tile"><strong>${analysis.viewModelLayerCount.toLocaleString()}</strong><span>ViewModels &amp; Data</span></div>
          <div class="af-health-tile"><strong>${analysis.totalWorkflows.toLocaleString()}</strong><span>Connections</span></div>
          <div class="af-health-tile"><strong>${analysis.reachableModuleIds.length.toLocaleString()}/${analysis.totalModules.toLocaleString()}</strong><span>Reachable</span></div>
        </div>

        <div class="af-insp-card">
          <label class="sln-field">
            <span>★ Entry / Root Screen</span>
            <select id="afEntryModSel" class="select-ctrl">
              ${sampleMods
                .map(
                  ({ project, module }) =>
                    `<option value="${escapeHtml(module.id)}"${module.id === analysis.entryModuleId ? ' selected' : ''}>${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`
                )
                .join('')}
            </select>
          </label>
        </div>

        <div class="af-insp-card">
          <div class="af-insp-label">Navigation Reachability (${analysis.unreachableViewIds.length.toLocaleString()} orphan)</div>
          ${unreachableHtml}
        </div>

        <div class="af-insp-card">
          <div class="af-insp-label">Port Contract Health</div>
          ${brokenHtml}
        </div>

        <div class="af-insp-card">
          <div class="af-insp-label">Quick Connect Modules</div>
          <select id="afQuickFromSel" class="select-ctrl">${modOpts}</select>
          <select id="afQuickToSel" class="select-ctrl">${modOpts}</select>
          <select id="afQuickKindSel" class="select-ctrl">
            <option value="navigate">→ Navigate</option>
            <option value="event">⚡ Event Trigger</option>
            <option value="state_sync">⇄ State Sync</option>
            <option value="dependency">⇢ ViewModel Dependency</option>
          </select>
          <input id="afQuickLabelInp" class="input-ctrl" placeholder="Connection label…" />
          <button type="button" class="btn btn-sm btn-hero" id="afQuickAddLinkBtn">+ Connect Modules</button>
        </div>
      </div>
    `;
  }

  private wireNodeLayerEvents(state: StudioState, callbacks: StudioCallbacks): void {
    const nodesLayer = document.getElementById('afNodesLayer');
    if (!nodesLayer) return;

    nodesLayer.querySelectorAll<HTMLElement>('.af-node[data-af-mod]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button, [data-af-port-out], [data-af-port-in]')) return;
        this.selectedModuleId = card.dataset.afMod!;
        this.selectedLinkId = null;
        this.render(state, callbacks);
      });
      card.addEventListener('dblclick', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        const id = card.dataset.afMod!;
        callbacks.openModuleTab(id);
        callbacks.setCenterStageMode('graph');
      });
    });

    nodesLayer.querySelectorAll<HTMLElement>('[data-af-drag]').forEach((head) => {
      head.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.stopPropagation();
        const modId = head.dataset.afDrag!;
        const world = this.getWorldLayout(state);
        const orig = world.positions.get(modId) || { x: 60, y: 60 };
        this.draggingNode = {
          modId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: orig.x,
          origY: orig.y
        };
      });
    });

    nodesLayer.querySelectorAll<HTMLElement>('[data-af-port-out]').forEach((dot) => {
      dot.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const modId = dot.dataset.afPortMod!;
        const portId = dot.dataset.afPortOut!;
        const idx = getSolutionGraphIndex(state.solution);
        const summary = idx.getSummary(modId);
        if (!summary) return;
        const port = summary.outputs.find((p) => p.id === portId) || summary.outputs[0];
        if (!port) return;
        const world = this.getWorldLayout(state);
        const start = this.getPortCoords(world, summary, port.id, 'out');
        this.activeWire = {
          fromModuleId: modId,
          fromPort: port,
          startX: start.x,
          startY: start.y,
          curX: start.x + 20,
          curY: start.y
        };
      });
    });

    nodesLayer.querySelectorAll<HTMLButtonElement>('[data-af-open-graph]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.openModuleTab(btn.dataset.afOpenGraph!);
        callbacks.setCenterStageMode('graph');
      });
    });
    nodesLayer.querySelectorAll<HTMLButtonElement>('[data-af-open-proto]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.navigatePrototypeTo(btn.dataset.afOpenProto!, { pushHistory: true });
      });
    });
    nodesLayer.querySelectorAll<HTMLButtonElement>('[data-af-pin-multi]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.pinModuleToMultiView(btn.dataset.afPinMulti!, true);
      });
    });
    nodesLayer.querySelectorAll<HTMLButtonElement>('[data-af-fire-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.fireSimulatedAction(state, callbacks, btn.dataset.afFireMod!, btn.dataset.afFireAct!);
      });
    });
  }

  private wireStageEvents(state: StudioState, callbacks: StudioCallbacks): void {
    const host = getRequiredEl('appFlowStage');
    const vp = document.getElementById('afViewport');
    const tier = this.getEffectiveTier(state);

    // Breadcrumb & Semantic Tier Switcher
    host.querySelector('#afBcRootBtn')?.addEventListener('click', () => {
      this.filterProjectId = 'all';
      this.filterFolder = 'all';
      this.viewPreference = 'auto';
      this.cachedWorld = null;
      this.fitToView(state);
      this.render(state, callbacks);
    });
    host.querySelector('#afBcProjBtn')?.addEventListener('click', () => {
      this.filterFolder = 'all';
      this.viewPreference = 'auto';
      this.cachedWorld = null;
      this.fitToView(state);
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLButtonElement>('[data-af-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTier = btn.dataset.afTier as AppFlowViewTier;
        if (nextTier === 'galaxy') {
          this.filterProjectId = 'all';
          this.filterFolder = 'all';
          this.viewPreference = 'galaxy';
        } else if (nextTier === 'folders') {
          this.filterFolder = 'all';
          this.viewPreference = 'folders';
        } else if (nextTier === 'canvas') {
          this.viewPreference = 'canvas';
        } else {
          this.viewPreference = 'dom';
          if (this.zoom < 0.62) this.zoom = 0.78;
        }
        this.cachedWorld = null;
        this.fitToView(state);
        if (nextTier === 'dom' && this.zoom < 0.62) {
          this.zoom = 0.78;
          const world = this.getWorldLayout(state);
          const first = world.positions.values().next().value;
          if (first && vp) {
            this.panX = Math.round(48 - first.x * this.zoom);
            this.panY = Math.round(48 - first.y * this.zoom);
          }
        }
        this.render(state, callbacks);
      });
    });

    host.querySelector<HTMLSelectElement>('#afHeatmapSelect')?.addEventListener('change', (e) => {
      this.heatmapMode = (e.currentTarget as HTMLSelectElement).value as ArchitectureHeatmapMode;
      this.minimapCacheKey = '';
      this.render(state, callbacks);
    });

    // Toolbar controls
    host.querySelector<HTMLSelectElement>('#afProjFilter')?.addEventListener('change', (e) => {
      this.filterProjectId = (e.currentTarget as HTMLSelectElement).value;
      this.filterFolder = 'all';
      this.viewPreference = 'auto';
      this.cachedWorld = null;
      this.fitToView(state);
      this.render(state, callbacks);
    });

    host.querySelector<HTMLSelectElement>('#afLayoutSelect')?.addEventListener('change', (e) => {
      const mode = (e.currentTarget as HTMLSelectElement).value as ArchitectureLayoutMode;
      if (this.viewPreference === 'galaxy') this.viewPreference = 'canvas';
      this.applyAutoLayout(state, mode);
      this.render(state, callbacks);
      showToast(`App Flow layout: ${mode}`);
    });

    host.querySelector('#afAutoLayoutBtn')?.addEventListener('click', () => {
      this.applyAutoLayout(state, this.layoutMode);
      this.render(state, callbacks);
      showToast(`Recomputed ${this.layoutMode} layout`);
    });
    host.querySelector('#afExplodeFlowBtn')?.addEventListener('click', () => {
      setExplodeScope('solution');
      callbacks.setCenterStageMode('explode');
    });
    host.querySelector('#afOrbit3dBtn')?.addEventListener('click', () => {
      callbacks.setCenterStageMode('orbit3d');
    });

    // Instant 10k Jump-to-Node Search
    const searchInp = host.querySelector<HTMLInputElement>('#afSearchInput');
    searchInp?.addEventListener('input', () => {
      this.searchQuery = searchInp.value;
      this.render(state, callbacks);
      const nextInp = document.getElementById('afSearchInput') as HTMLInputElement | null;
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(this.searchQuery.length, this.searchQuery.length);
      }
    });
    searchInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.searchQuery.trim()) {
        const first = getSolutionGraphIndex(state.solution).search(this.searchQuery, { limit: 1 })[0];
        if (first) this.jumpToModule(state, callbacks, first.module.id);
      } else if (e.key === 'Escape') {
        this.searchQuery = '';
        this.render(state, callbacks);
      }
    });
    host.querySelectorAll<HTMLButtonElement>('[data-af-jump-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.jumpToModule(state, callbacks, btn.dataset.afJumpMod!);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-af-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.afKind as WorkflowLinkKind;
        if (this.enabledKinds.has(k)) this.enabledKinds.delete(k);
        else this.enabledKinds.add(k);
        this.render(state, callbacks);
      });
    });

    host.querySelector('#afFocusBtn')?.addEventListener('click', () => {
      this.focusHops = this.focusHops === 0 ? 1 : this.focusHops === 1 ? 2 : 0;
      if (this.focusHops > 0 && !this.selectedModuleId) {
        this.selectedModuleId = state.activeModuleId || getSolutionGraphIndex(state.solution).allModules[0]?.module.id || null;
      }
      this.render(state, callbacks);
    });

    host.querySelector('#afSimToggleBtn')?.addEventListener('click', () => {
      this.simulateMode = !this.simulateMode;
      if (!this.simulateMode) this.stopAutoWalk();
      if (this.simulateMode && !this.activeSimModuleId) {
        this.activeSimModuleId = state.solution.entryModuleId || state.activeModuleId || null;
      }
      this.render(state, callbacks);
    });

    host.querySelector('#afAutoWalkBtn')?.addEventListener('click', () => {
      this.toggleAutoWalk(state, callbacks);
    });

    host.querySelector('#afLoadSaasBtn')?.addEventListener('click', () => {
      this.stopAutoWalk();
      const saas = createSolutionFromTemplate('enterprise_connected_app', 'Connected Multi-View SaaS Showcase');
      callbacks.loadSolution(saas);
      callbacks.setCenterStageMode('appflow');
      showToast('Loaded Connected Multi-View SaaS Showcase (18 Views & VMs · 27 Flow wires)');
    });

    host.querySelector('#afResetSimBtn')?.addEventListener('click', () => {
      state.moduleRuntimeStates.clear();
      this.journeyHops = [];
      this.firedLinkIds.clear();
      this.pulsedModuleIds.clear();
      this.activeSimModuleId = state.solution.entryModuleId || state.activeModuleId || null;
      this.render(state, callbacks);
      showToast('Reset App Flow simulation states');
    });

    host.querySelector('#afAddViewBtn')?.addEventListener('click', () => {
      openNewItemDialog(state, callbacks, { category: 'Views' });
    });

    host.querySelector('#afAddVmBtn')?.addEventListener('click', () => {
      openNewItemDialog(state, callbacks, { category: 'ViewModels' });
    });

    host.querySelector('#afToggleInspBtn')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.render(state, callbacks);
    });

    // Zoom & Fit HUD (center-anchored so clicking +/-/100% never shifts view off-center)
    const zoomFlowAtCenter = (nextZoomRaw: number) => {
      const prevTier = this.getEffectiveTier(state);
      const prevZoom = this.zoom;
      const minZoom = prevTier === 'canvas' || this.viewPreference === 'canvas' ? 0.015 : 0.18;
      const nextZoom = Math.max(minZoom, Math.min(1.65, +nextZoomRaw.toFixed(4)));
      if (vp) {
        const cx = vp.clientWidth / 2;
        const cy = vp.clientHeight / 2;
        this.panX = cx - ((cx - this.panX) / prevZoom) * nextZoom;
        this.panY = cy - ((cy - this.panY) / prevZoom) * nextZoom;
      }
      this.zoom = nextZoom;
      const nextTier = this.getEffectiveTier(state);
      if (prevTier !== nextTier) this.render(state, callbacks);
      else this.scheduleViewportFrame(state, callbacks);
    };
    host.querySelector('#afZoomOutBtn')?.addEventListener('click', () => zoomFlowAtCenter(this.zoom / 1.2));
    host.querySelector('#afZoomInBtn')?.addEventListener('click', () => zoomFlowAtCenter(this.zoom * 1.2));
    host.querySelector('#afZoomResetBtn')?.addEventListener('click', () => zoomFlowAtCenter(1));
    host.querySelector('#afFitBtn')?.addEventListener('click', () => {
      this.fitToView(state);
      this.render(state, callbacks);
    });

    // Minimap click-to-teleport
    const minimapEl = document.getElementById('afMinimap') as HTMLCanvasElement | null;
    minimapEl?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!this.minimapBounds || !vp) return;
      const rect = minimapEl.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const wx = (mx - this.minimapBounds.ox) / this.minimapBounds.scale;
      const wy = (my - this.minimapBounds.oy) / this.minimapBounds.scale;
      this.panX = Math.round(vp.clientWidth / 2 - wx * this.zoom);
      this.panY = Math.round(vp.clientHeight / 2 - wy * this.zoom);
      this.scheduleViewportFrame(state, callbacks);
    });

    // Viewport Pan (Universal Middle/Right/Space/Alt-Drag + Left Empty Drag), Wheel Semantic Zoom/Pan & Canvas World O(1) Hit-Testing
    if (vp) {
      isGlobalSpacePanHeld();
      attachUniversalPanGestures(vp, {
        isSpaceHeld: isGlobalSpacePanHeld,
        ignoreSelector:
          'input, textarea, select, option, [contenteditable="true"], .af-hud-bottom, .af-minimap-box, .context-menu',
        onPanBy: (dx, dy) => {
          this.panX += dx;
          this.panY += dy;
          this.scheduleViewportFrame(state, callbacks);
        }
      });

      vp.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        if ((e.target as HTMLElement).closest('.af-node, .af-cluster-card, .af-edge-label-pill, .af-hud-bottom, .af-minimap-box')) {
          return;
        }
        this.isPanning = true;
        this.panStartX = e.clientX;
        this.panStartY = e.clientY;
        this.panOriginX = this.panX;
        this.panOriginY = this.panY;
        vp.classList.add('panning');
      });

      vp.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const action = classifyWheelAction(e, 1.15);
          if (action.kind === 'pan') {
            this.panX += action.dx;
            this.panY += action.dy;
            this.scheduleViewportFrame(state, callbacks);
            return;
          }
          const rect = vp.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const prevTier = this.getEffectiveTier(state);
          const prevZoom = this.zoom;
          const minZoom = prevTier === 'canvas' || this.viewPreference === 'canvas' ? 0.015 : 0.18;
          this.zoom = Math.max(minZoom, Math.min(1.65, +(prevZoom * action.factor).toFixed(4)));
          this.panX = mx - ((mx - this.panX) / prevZoom) * this.zoom;
          this.panY = my - ((my - this.panY) / prevZoom) * this.zoom;

          const nextTier = this.getEffectiveTier(state);
          if (prevTier !== nextTier) {
            this.render(state, callbacks);
          } else {
            this.scheduleViewportFrame(state, callbacks);
          }
        },
        { passive: false }
      );

      // O(1) SpatialGridIndex hover, click & double-click inside 60fps Canvas World
      if (tier === 'canvas') {
        const canvasEl = document.getElementById('afWorldCanvas') as HTMLCanvasElement | null;
        const tooltipEl = document.getElementById('afCanvasTooltip');
        const hitAt = (clientX: number, clientY: number) => {
          const rect = vp.getBoundingClientRect();
          const wx = (clientX - rect.left - this.panX) / this.zoom;
          const wy = (clientY - rect.top - this.panY) / this.zoom;
          return this.getWorldLayout(state).spatialIndex.hitTestPoint(wx, wy);
        };

        canvasEl?.addEventListener('pointermove', (e) => {
          if (this.isPanning) return;
          const hit = hitAt(e.clientX, e.clientY);
          const nextHover = hit?.id ?? null;
          if (nextHover !== this.hoveredCanvasModId) {
            this.hoveredCanvasModId = nextHover;
            this.drawCanvasWorld(state);
          }
          if (tooltipEl) {
            if (hit) {
              const entry = hit.data;
              const rect = vp.getBoundingClientRect();
              const errs = state.solutionVerification?.moduleResults.get(entry.module.id)?.errorCount ?? 0;
              tooltipEl.hidden = false;
              tooltipEl.style.left = `${Math.min(rect.width - 230, e.clientX - rect.left + 14)}px`;
              tooltipEl.style.top = `${Math.max(8, e.clientY - rect.top - 12)}px`;
              tooltipEl.innerHTML = `
                <div style="display:flex;align-items:center;gap:5px">
                  <span class="dot" style="background:${escapeHtml(entry.project.color)}"></span>
                  <strong>${escapeHtml(entry.module.name)}</strong>
                </div>
                <div class="af-ct-sub">${escapeHtml(entry.project.name)} / ${escapeHtml(entry.module.folder)} · ${escapeHtml(entry.module.kind)}</div>
                <div class="af-ct-sub ${errs === 0 ? 'count-ok' : 'count-err'}">${errs === 0 ? '✓ Verified' : `✗ ${errs} err`} · Click to inspect · Dbl-click to open</div>
              `;
            } else {
              tooltipEl.hidden = true;
            }
          }
        });

        canvasEl?.addEventListener('click', (e) => {
          const dx = Math.abs(e.clientX - this.panStartX);
          const dy = Math.abs(e.clientY - this.panStartY);
          if (dx > 5 || dy > 5) return;
          const hit = hitAt(e.clientX, e.clientY);
          if (hit) {
            this.selectedModuleId = hit.id;
            this.selectedLinkId = null;
            this.showInspector = true;
            this.render(state, callbacks);
          }
        });

        canvasEl?.addEventListener('dblclick', (e) => {
          const hit = hitAt(e.clientX, e.clientY);
          if (hit) {
            callbacks.openModuleTab(hit.id);
            callbacks.setCenterStageMode('graph');
          }
        });
      }
    }

    // Drill down from LOD 0 Domain Galaxy -> Project (LOD 0.5 Folder Sub-Clusters or LOD 2)
    host.querySelectorAll<HTMLElement>('[data-af-drill-proj]').forEach((card) => {
      card.addEventListener('click', () => {
        this.filterProjectId = card.dataset.afDrillProj!;
        this.filterFolder = 'all';
        this.viewPreference = 'auto';
        this.cachedWorld = null;
        this.fitToView(state);
        this.render(state, callbacks);
      });
    });

    // Drill down from LOD 0.5 Folder Sub-Cluster -> Folder Cards / Canvas
    host.querySelectorAll<HTMLElement>('[data-af-drill-folder]').forEach((card) => {
      card.addEventListener('click', () => {
        this.filterFolder = card.dataset.afDrillFolder!;
        this.viewPreference = 'dom';
        this.cachedWorld = null;
        this.zoom = 0.78;
        const world = this.getWorldLayout(state, true);
        const first = world.positions.values().next().value;
        if (first) {
          this.panX = Math.round(48 - first.x * this.zoom);
          this.panY = Math.round(48 - first.y * this.zoom);
        }
        this.render(state, callbacks);
      });
    });

    if (tier === 'dom') {
      this.wireNodeLayerEvents(state, callbacks);
    }

    // Inspector interactions
    host.querySelector('#afClearSelBtn')?.addEventListener('click', () => {
      this.selectedModuleId = null;
      this.selectedLinkId = null;
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLElement>('[data-af-sel-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.jumpToModule(state, callbacks, btn.dataset.afSelMod!);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('.af-inspector [data-af-open-graph]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.openModuleTab(btn.dataset.afOpenGraph!);
        callbacks.setCenterStageMode('graph');
      });
    });
    host.querySelectorAll<HTMLButtonElement>('.af-inspector [data-af-open-proto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.navigatePrototypeTo(btn.dataset.afOpenProto!, { pushHistory: true });
      });
    });
    host.querySelectorAll<HTMLButtonElement>('.af-inspector [data-af-pin-multi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.pinModuleToMultiView(btn.dataset.afPinMulti!, true);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-af-open-scratchpad]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modId = btn.dataset.afOpenScratchpad!;
        callbacks.setCenterStageMode('scratchpad' as Parameters<typeof callbacks.setCenterStageMode>[0], { moduleId: modId });
      });
    });
    host.querySelectorAll<HTMLButtonElement>('.af-inspector [data-af-fire-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.fireSimulatedAction(state, callbacks, btn.dataset.afFireMod!, btn.dataset.afFireAct!);
      });
    });

    host.querySelectorAll<HTMLElement>('.af-inspector [data-af-edge]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-af-quick-del]')) return;
        this.selectedLinkId = row.dataset.afEdge!;
        this.selectedModuleId = null;
        this.render(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-af-quick-del]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeWorkflowLink(state.solution, btn.dataset.afQuickDel!);
        this.cachedAnalysis = null;
        saveSolutionToBrowser(state.solution);
        callbacks.verifyEntireSolution();
        this.render(state, callbacks);
        showToast('Removed connection');
      });
    });

    host.querySelector('#afSetEntryBtn')?.addEventListener('click', () => {
      if (!this.selectedModuleId) return;
      state.solution.entryModuleId = this.selectedModuleId;
      this.cachedAnalysis = null;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
      showToast('Updated Entry Screen');
    });

    host.querySelector('#afSpawnViewBtn')?.addEventListener('click', () => {
      if (this.selectedModuleId) this.spawnConnectedModule(state, callbacks, this.selectedModuleId, 'view');
    });
    host.querySelector('#afAttachVmBtn')?.addEventListener('click', () => {
      if (this.selectedModuleId) this.spawnConnectedModule(state, callbacks, this.selectedModuleId, 'viewmodel');
    });
    host.querySelector('#afTestClusterScratchpadBtn')?.addEventListener('click', () => {
      if (!this.selectedModuleId) return;
      const board = createScratchpadBoardFromTemplate(state.solution, 'connected_flow_harness', this.selectedModuleId);
      if (!state.solution.scratchpads) state.solution.scratchpads = [];
      state.solution.scratchpads.push(board);
      state.activeScratchpadBoardId = board.id;
      saveSolutionToBrowser(state.solution);
      callbacks.setCenterStageMode('scratchpad');
      showToast(`Created Scratchpad Test Harness '${board.name}' (${board.cards.length} connected views)`);
    });

    // Connection Inspector field editors
    if (this.selectedLinkId) {
      const wf = state.solution.workflows.find((w) => w.id === this.selectedLinkId);
      if (wf) {
        const updateLink = (patch: Partial<WorkflowLink>, rerender = true) => {
          Object.assign(wf, patch);
          this.cachedAnalysis = null;
          saveSolutionToBrowser(state.solution);
          callbacks.verifyEntireSolution();
          if (rerender) this.render(state, callbacks);
          else this.renderEdgesOnly(state);
        };
        host.querySelector<HTMLSelectElement>('#afLinkKindSel')?.addEventListener('change', (e) => {
          updateLink({ kind: (e.currentTarget as HTMLSelectElement).value as WorkflowLinkKind }, true);
        });
        host.querySelector<HTMLInputElement>('#afLinkLabelInp')?.addEventListener('input', (e) => {
          updateLink({ label: (e.currentTarget as HTMLInputElement).value }, false);
        });
        host.querySelector<HTMLSelectElement>('#afLinkFromPortSel')?.addEventListener('change', (e) => {
          updateLink({ fromPort: (e.currentTarget as HTMLSelectElement).value }, false);
        });
        host.querySelector<HTMLSelectElement>('#afLinkToPortSel')?.addEventListener('change', (e) => {
          updateLink({ toPort: (e.currentTarget as HTMLSelectElement).value }, false);
        });
        host.querySelector<HTMLInputElement>('#afLinkGuardInp')?.addEventListener('input', (e) => {
          const val = (e.currentTarget as HTMLInputElement).value.trim();
          updateLink({ guardExpr: val || undefined }, false);
        });
        host.querySelector<HTMLSelectElement>('#afLinkTransSel')?.addEventListener('change', (e) => {
          updateLink({ transition: (e.currentTarget as HTMLSelectElement).value as RouteTransitionKind }, false);
        });
        host.querySelector('#afDeleteLinkBtn')?.addEventListener('click', () => {
          removeWorkflowLink(state.solution, wf.id);
          this.selectedLinkId = null;
          this.cachedAnalysis = null;
          saveSolutionToBrowser(state.solution);
          callbacks.verifyEntireSolution();
          this.render(state, callbacks);
          showToast('Connection deleted');
        });
      }
    }

    // Overview Inspector controls
    host.querySelector<HTMLSelectElement>('#afEntryModSel')?.addEventListener('change', (e) => {
      state.solution.entryModuleId = (e.currentTarget as HTMLSelectElement).value;
      this.cachedAnalysis = null;
      saveSolutionToBrowser(state.solution);
      this.render(state, callbacks);
    });

    host.querySelector('#afQuickAddLinkBtn')?.addEventListener('click', () => {
      const fromId = (host.querySelector('#afQuickFromSel') as HTMLSelectElement | null)?.value;
      const toId = (host.querySelector('#afQuickToSel') as HTMLSelectElement | null)?.value;
      const kind = ((host.querySelector('#afQuickKindSel') as HTMLSelectElement | null)?.value as WorkflowLinkKind) || 'navigate';
      const label = (host.querySelector('#afQuickLabelInp') as HTMLInputElement | null)?.value.trim();
      if (!fromId || !toId || fromId === toId) {
        showToast('Select two distinct modules to connect');
        return;
      }
      const created = addWorkflowLink(state.solution, {
        fromModuleId: fromId,
        fromPort: 'output',
        toModuleId: toId,
        toPort: 'input',
        kind,
        label: label || LINK_META[kind].label,
        ...(kind === 'navigate' ? { transition: 'slide' } : {})
      });
      this.selectedLinkId = created.id;
      this.cachedAnalysis = null;
      saveSolutionToBrowser(state.solution);
      callbacks.verifyEntireSolution();
      this.render(state, callbacks);
      showToast(`Connected modules (${LINK_META[kind].label})`);
    });
  }

  public dropModuleAt(
    state: StudioState,
    callbacks: StudioCallbacks,
    moduleId: string,
    clientX: number,
    clientY: number,
    targetModuleId?: string | null
  ): void {
    const idx = getSolutionGraphIndex(state.solution);
    const srcEntry = idx.moduleById.get(moduleId);
    if (!srcEntry) return;

    // 1. Dropped onto an existing Flow Node -> immediately wire a typed WorkflowLink!
    if (targetModuleId && targetModuleId !== moduleId) {
      const dstEntry = idx.moduleById.get(targetModuleId);
      if (dstEntry) {
        const fromPort = 'output';
        const toPort = 'input';
        const kind: WorkflowLinkKind =
          srcEntry.module.kind === 'viewmodel' || dstEntry.module.kind === 'viewmodel'
            ? 'state_sync'
            : srcEntry.module.kind === 'component' || dstEntry.module.kind === 'proof'
              ? 'dependency'
              : 'navigate';
        const created = addWorkflowLink(state.solution, {
          fromModuleId: moduleId,
          fromPort,
          toModuleId: targetModuleId,
          toPort,
          kind,
          label: `${srcEntry.module.name} → ${dstEntry.module.name}`,
          ...(kind === 'navigate' ? { transition: 'slide' } : {})
        });
        this.selectedLinkId = created.id;
        this.selectedModuleId = null;
        this.cachedAnalysis = null;
        saveSolutionToBrowser(state.solution);
        callbacks.verifyEntireSolution();
        this.render(state, callbacks);
        showToast(`Wired ${srcEntry.module.name} → ${dstEntry.module.name} (${LINK_META[kind].label})`);
        return;
      }
    }

    // 2. Dropped into open Flow Canvas -> place/focus the module at exact world coordinates!
    const vp = document.getElementById('afViewport');
    if (vp) {
      const r = vp.getBoundingClientRect();
      const wx = Math.round(((clientX - r.left - this.panX) / this.zoom - ARCH_NODE_WIDTH / 2) / 20) * 20;
      const wy = Math.round(((clientY - r.top - this.panY) / this.zoom - ARCH_NODE_HEIGHT / 2) / 20) * 20;
      if (!state.solution.appFlowLayout) {
        state.solution.appFlowLayout = { mode: this.layoutMode, positions: {} };
      }
      const posMap = (state.solution.appFlowLayout.positions ??= {});
      posMap[moduleId] = { x: wx, y: wy };
      this.cachedWorld = null;
    }
    if (this.filterProjectId !== 'all' && this.filterProjectId !== srcEntry.project.id) {
      this.filterProjectId = 'all';
      this.filterFolder = 'all';
    }
    this.selectedModuleId = moduleId;
    this.selectedLinkId = null;
    saveSolutionToBrowser(state.solution);
    this.render(state, callbacks);
    showToast(`Positioned '${srcEntry.module.name}' on Flow Canvas`);
  }

  public dropFolderOrProject(
    state: StudioState,
    callbacks: StudioCallbacks,
    projectId: string,
    folderPath?: string
  ): void {
    this.filterProjectId = projectId;
    this.filterFolder = folderPath ? folderPath.split('/')[0] : 'all';
    this.viewPreference = 'auto';
    this.cachedWorld = null;
    this.render(state, callbacks);
    this.fitToView(state);
    this.render(state, callbacks);
    showToast(folderPath ? `Focused Flow on folder '${folderPath}'` : `Focused Flow on project`);
  }

  public dropPaletteKindAt(
    state: StudioState,
    callbacks: StudioCallbacks,
    kind: string,
    clientX: number,
    clientY: number
  ): void {
    const sln = state.solution;
    const proj =
      (this.filterProjectId !== 'all' ? sln.projects.find((p) => p.id === this.filterProjectId) : null) ||
      sln.projects[0];
    if (!proj) return;
    const tplId =
      kind === 'domain_entity'
        ? 'domain_entity_model'
        : kind === 'db_mapping'
          ? 'db_orm_repository'
          : kind === 'service_contract' || kind === 'service_class' || kind === 'di_container'
            ? 'di_service_container'
            : kind === 'mock_service'
              ? 'mock_fault_double'
              : kind === 'state' || kind === 'collection' || kind === 'computed'
                ? 'viewmodel_store'
                : kind === 'invariant' || kind === 'lean_theorem'
                  ? 'lean_proof_module'
                  : kind === 'datasource'
                    ? 'data_connector'
                    : kind === 'state_machine'
                      ? 'workflow_fsm'
                      : kind === 'style' || kind === 'resource'
                        ? 'design_tokens'
                        : 'mvvm_screen';
    const baseName = `${kind.replace(/(^|_)(\w)/g, (_, __, c: string) => c.toUpperCase())}${proj.modules.length + 1}`;
    const created = createModuleFromTemplate(sln, proj.id, tplId, baseName);
    if (!created) return;
    const vp = document.getElementById('afViewport');
    if (vp) {
      const r = vp.getBoundingClientRect();
      const wx = Math.round(((clientX - r.left - this.panX) / this.zoom - ARCH_NODE_WIDTH / 2) / 20) * 20;
      const wy = Math.round(((clientY - r.top - this.panY) / this.zoom - ARCH_NODE_HEIGHT / 2) / 20) * 20;
      if (!sln.appFlowLayout) sln.appFlowLayout = { mode: this.layoutMode, positions: {} };
      const posMap = (sln.appFlowLayout.positions ??= {});
      posMap[created.id] = { x: wx, y: wy };
    }
    this.selectedModuleId = created.id;
    this.cachedWorld = null;
    this.cachedAnalysis = null;
    saveSolutionToBrowser(sln);
    callbacks.verifyEntireSolution();
    this.render(state, callbacks);
    showToast(`Created '${created.name}' (${created.kind}) on Flow Canvas`);
  }
}

const appFlowController = new AppFlowStageController();

export function renderAppFlowStage(state: StudioState, callbacks: StudioCallbacks): void {
  appFlowController.render(state, callbacks);
}

export function dropModuleOntoAppFlow(
  state: StudioState,
  callbacks: StudioCallbacks,
  moduleId: string,
  clientX: number,
  clientY: number,
  targetModuleId?: string | null
): void {
  appFlowController.dropModuleAt(state, callbacks, moduleId, clientX, clientY, targetModuleId);
}

export function dropFolderOrProjectOntoAppFlow(
  state: StudioState,
  callbacks: StudioCallbacks,
  projectId: string,
  folderPath?: string
): void {
  appFlowController.dropFolderOrProject(state, callbacks, projectId, folderPath);
}

export function dropPaletteNodeOntoAppFlow(
  state: StudioState,
  callbacks: StudioCallbacks,
  kind: string,
  clientX: number,
  clientY: number
): void {
  appFlowController.dropPaletteKindAt(state, callbacks, kind, clientX, clientY);
}
