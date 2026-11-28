import {
  ARCH_NODE_HEIGHT,
  ARCH_NODE_WIDTH,
  addWorkflowLink,
  analyzeSolutionArchitecture,
  classifyMacroConnection,
  computeArchitectureLayout,
  computeInitialStateMap,
  computeNeighborhood,
  computeProjectClusterGraph,
  createModuleFromTemplate,
  escapeHtml,
  extractModuleArchSummary,
  findModuleInSolution,
  getAllModules,
  removeWorkflowLink,
  simulateSolutionWorkflowStep,
  type ArchLayoutFrame,
  type ArchPortDef,
  type ArchitectureLayoutMode,
  type LeanUIModule,
  type ModuleArchSummary,
  type RouteTransitionKind,
  type SolutionSimulationHop,
  type WorkflowLink,
  type WorkflowLinkKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';
import { evaluateModuleSummary } from './module-live-renderer.js';
import { setExplodeScope } from './explode-stage.js';
import { MODULE_KIND_META, openNewItemDialog } from './solution-dialogs.js';
import { saveSolutionToBrowser } from './solution-store.js';

const LINK_META: Record<WorkflowLinkKind, { label: string; color: string; dash?: string; ico: string }> = {
  navigate: { label: 'Navigate', color: '#0d9488', ico: '→' },
  event: { label: 'Event', color: '#d97706', dash: '6 4', ico: '⚡' },
  state_sync: { label: 'State Sync', color: '#059669', ico: '⇄' },
  dependency: { label: 'Dependency', color: '#7c3aed', dash: '3 4', ico: '⇢' }
};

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
  private enabledKinds = new Set<WorkflowLinkKind>(['navigate', 'event', 'state_sync', 'dependency']);
  private focusHops: 0 | 1 | 2 = 0;
  private birdsEyeForced = false;
  private simulateMode = false;
  private showInspector = true;
  private searchQuery = '';

  private selectedModuleId: string | null = null;
  private selectedLinkId: string | null = null;
  private activeSimModuleId: string | null = null;
  private firedLinkIds = new Set<string>();
  private pulsedModuleIds = new Set<string>();
  private journeyHops: SolutionSimulationHop[] = [];

  private lastSolutionId = '';
  private frames: ArchLayoutFrame[] = [];
  private activeWire: AppFlowDragWire | null = null;
  private isPanning = false;
  private panStartX = 0;
  private panStartY = 0;
  private panOriginX = 0;
  private panOriginY = 0;
  private draggingNode: { modId: string; startClientX: number; startClientY: number; origX: number; origY: number } | null = null;
  private pointerBound = false;
  private lastState: StudioState | null = null;
  private lastCallbacks: StudioCallbacks | null = null;

  private ensurePositions(state: StudioState): Record<string, { x: number; y: number }> {
    const sln = state.solution;
    if (!sln.appFlowLayout) {
      sln.appFlowLayout = { mode: this.layoutMode, positions: {} };
    }
    if (!sln.appFlowLayout.positions) sln.appFlowLayout.positions = {};

    if (this.lastSolutionId !== sln.id) {
      this.lastSolutionId = sln.id;
      this.layoutMode = sln.appFlowLayout.mode || 'layered';
      this.filterProjectId = 'all';
      this.selectedModuleId = sln.activeModuleId || null;
      this.selectedLinkId = null;
      this.activeSimModuleId = sln.entryModuleId || sln.activeModuleId || null;
      this.journeyHops = [];
      this.firedLinkIds.clear();
      this.pulsedModuleIds.clear();
      this.birdsEyeForced = getAllModules(sln).length > 60;
    }

    const computed = computeArchitectureLayout(sln, this.layoutMode, this.filterProjectId);
    this.frames = computed.frames;

    for (const [id, pt] of Object.entries(computed.positions)) {
      if (!sln.appFlowLayout.positions[id]) {
        sln.appFlowLayout.positions[id] = { x: pt.x, y: pt.y };
      }
    }
    return sln.appFlowLayout.positions;
  }

  private applyAutoLayout(state: StudioState, mode: ArchitectureLayoutMode): void {
    this.layoutMode = mode;
    const computed = computeArchitectureLayout(state.solution, mode, this.filterProjectId);
    this.frames = computed.frames;
    state.solution.appFlowLayout = {
      ...(state.solution.appFlowLayout || {}),
      mode,
      positions: { ...(state.solution.appFlowLayout?.positions || {}), ...computed.positions }
    };
    saveSolutionToBrowser(state.solution);
    this.fitToView(state);
  }

  private fitToView(state: StudioState): void {
    const vp = document.getElementById('afViewport');
    const vw = vp?.clientWidth || 820;
    const vh = vp?.clientHeight || 520;

    const useBirdsEye = this.isBirdsEyeActive(state);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    if (useBirdsEye) {
      const { clusters } = computeProjectClusterGraph(state.solution);
      for (const c of clusters) {
        minX = Math.min(minX, c.x);
        minY = Math.min(minY, c.y);
        maxX = Math.max(maxX, c.x + 280);
        maxY = Math.max(maxY, c.y + 165);
      }
    } else {
      const positions = this.ensurePositions(state);
      const visibleMods = this.getFilteredModules(state);
      for (const { module } of visibleMods) {
        const pt = positions[module.id];
        if (!pt) continue;
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x + ARCH_NODE_WIDTH);
        maxY = Math.max(maxY, pt.y + ARCH_NODE_HEIGHT + 36);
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
    this.zoom = Math.max(0.28, Math.min(1.05, Math.min(vw / bw, vh / bh)));
    this.panX = Math.round((vw - (maxX - minX) * this.zoom) / 2 - minX * this.zoom);
    this.panY = Math.round((vh - (maxY - minY) * this.zoom) / 2 - minY * this.zoom);
  }

  private getFilteredModules(state: StudioState) {
    const q = this.searchQuery.trim().toLowerCase();
    return getAllModules(state.solution).filter(({ project, module }) => {
      if (this.filterProjectId !== 'all' && project.id !== this.filterProjectId) return false;
      if (q && !module.name.toLowerCase().includes(q) && !module.folder.toLowerCase().includes(q) && !project.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }

  private isBirdsEyeActive(state: StudioState): boolean {
    if (this.filterProjectId !== 'all') return false;
    if (this.birdsEyeForced) return true;
    if (getAllModules(state.solution).length > 65) return true;
    return false;
  }

  private getEffectiveLod(state: StudioState): 0 | 1 | 2 {
    if (this.isBirdsEyeActive(state)) return 0;
    if (this.zoom < 0.62) return 1;
    return 2;
  }

  private getPortCoords(
    positions: Record<string, { x: number; y: number }>,
    summary: ModuleArchSummary,
    portSymbol: string,
    dir: 'in' | 'out',
    lod: 0 | 1 | 2
  ): { x: number; y: number } {
    const pt = positions[summary.moduleId] || { x: 0, y: 0 };
    if (lod === 1) {
      return {
        x: dir === 'out' ? pt.x + 224 : pt.x,
        y: pt.y + 44
      };
    }
    const list = dir === 'in' ? summary.inputs : summary.outputs;
    let idx = list.findIndex((p) => p.symbol === portSymbol || p.id === portSymbol);
    if (idx === -1) idx = 0;
    const headerOffset = this.simulateMode && summary.actionNames.length > 0 ? 116 : 86;
    return {
      x: dir === 'out' ? pt.x + ARCH_NODE_WIDTH : pt.x,
      y: pt.y + headerOffset + idx * 23 + 10
    };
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
        this.applyWorldTransform();
        this.drawMinimap(this.lastState);
        return;
      }

      if (this.draggingNode) {
        const dx = (e.clientX - this.draggingNode.startClientX) / this.zoom;
        const dy = (e.clientY - this.draggingNode.startClientY) / this.zoom;
        const nx = Math.round((this.draggingNode.origX + dx) / 20) * 20;
        const ny = Math.round((this.draggingNode.origY + dy) / 20) * 20;
        const positions = this.ensurePositions(this.lastState);
        positions[this.draggingNode.modId] = { x: nx, y: ny };
        const el = document.querySelector<HTMLElement>(`.af-node[data-af-mod="${this.draggingNode.modId}"]`);
        if (el) {
          el.style.left = `${nx}px`;
          el.style.top = `${ny}px`;
        }
        this.renderEdgesOnly(this.lastState);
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
          const fromFound = findModuleInSolution(this.lastState.solution, wire.fromModuleId);
          const toFound = findModuleInSolution(this.lastState.solution, toModId);
          if (fromFound && toFound) {
            const toSummary = extractModuleArchSummary(toFound.module, toFound.project.id);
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
    const zoomLbl = document.getElementById('afZoomLbl');
    if (zoomLbl) zoomLbl.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  private renderEdgesOnly(state: StudioState): void {
    const svgLayer = document.getElementById('afEdgesG');
    const labelsLayer = document.getElementById('afEdgeLabelsLayer');
    if (!svgLayer || !labelsLayer) return;

    const lod = this.getEffectiveLod(state);
    if (lod === 0) return;

    const positions = this.ensurePositions(state);
    const visibleMods = this.getFilteredModules(state);
    const visibleSet = new Set(visibleMods.map((x) => x.module.id));
    const summaryMap = new Map<string, ModuleArchSummary>(
      visibleMods.map(({ project, module }) => [module.id, extractModuleArchSummary(module, project.id)])
    );

    const neighborhood =
      this.focusHops > 0 && this.selectedModuleId
        ? computeNeighborhood(state.solution, this.selectedModuleId, this.focusHops as 1 | 2)
        : null;

    const paths: string[] = [];
    const pills: string[] = [];

    for (const wf of state.solution.workflows) {
      if (!this.enabledKinds.has(wf.kind)) continue;
      if (!visibleSet.has(wf.fromModuleId) || !visibleSet.has(wf.toModuleId)) continue;
      const fromS = summaryMap.get(wf.fromModuleId)!;
      const toS = summaryMap.get(wf.toModuleId)!;
      const p1 = this.getPortCoords(positions, fromS, wf.fromPort, 'out', lod);
      const p2 = this.getPortCoords(positions, toS, wf.toPort, 'in', lod);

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

      if (lod === 2 || isSelected || isFired) {
        const guardTag = wf.guardExpr ? ` <span style="opacity:0.7">[${escapeHtml(wf.guardExpr)}]</span>` : '';
        pills.push(
          `<button type="button" class="af-edge-label-pill${isSelected ? ' selected' : ''}${isFired ? ' fired' : ''}${isDimmed ? ' dimmed' : ''}" data-af-edge="${escapeHtml(wf.id)}" style="left:${Math.round(mx)}px;top:${Math.round(my)}px">
            <span style="color:${meta.color}">${meta.ico}</span>
            <span>${escapeHtml(wf.label || meta.label)}</span>${guardTag}
          </button>`
        );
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
    ctx.clearRect(0, 0, cw, ch);

    const isDark = getComputedStyle(document.documentElement).colorScheme === 'dark';
    ctx.fillStyle = isDark ? '#18181b' : '#f8fafc';
    ctx.fillRect(0, 0, cw, ch);

    const boxes: Array<{ x: number; y: number; w: number; h: number; color: string; selected?: boolean }> = [];
    if (this.isBirdsEyeActive(state)) {
      const { clusters } = computeProjectClusterGraph(state.solution);
      clusters.forEach((c) => boxes.push({ x: c.x, y: c.y, w: 280, h: 160, color: c.color }));
    } else {
      const positions = this.ensurePositions(state);
      this.getFilteredModules(state).forEach(({ project, module }) => {
        const pt = positions[module.id];
        if (pt) {
          boxes.push({
            x: pt.x,
            y: pt.y,
            w: ARCH_NODE_WIDTH,
            h: ARCH_NODE_HEIGHT,
            color: project.color || '#3b82f6',
            selected: module.id === this.selectedModuleId
          });
        }
      });
    }
    if (boxes.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const b of boxes) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    const pad = 80;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    const scale = Math.min((cw - 12) / Math.max(1, maxX - minX), (ch - 12) / Math.max(1, maxY - minY));
    const ox = (cw - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = (ch - (maxY - minY) * scale) / 2 - minY * scale;

    for (const b of boxes) {
      ctx.fillStyle = b.color;
      ctx.globalAlpha = b.selected ? 1 : 0.72;
      ctx.fillRect(b.x * scale + ox, b.y * scale + oy, Math.max(3, b.w * scale), Math.max(3, b.h * scale));
    }
    ctx.globalAlpha = 1;

    // Viewport frame
    const vx = (-this.panX / this.zoom) * scale + ox;
    const vy = (-this.panY / this.zoom) * scale + oy;
    const vw = (vp.clientWidth / this.zoom) * scale;
    const vh = (vp.clientHeight / this.zoom) * scale;
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, vy, vw, vh);
  }

  private fireSimulatedAction(state: StudioState, callbacks: StudioCallbacks, modId: string, actionName: string): void {
    this.simulateMode = true;
    const result = simulateSolutionWorkflowStep(state.solution, state.moduleRuntimeStates, modId, actionName);

    // Sync active graph runtime state if active module was mutated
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
    const anchor = findModuleInSolution(state.solution, anchorModId);
    if (!anchor) return;
    const positions = this.ensurePositions(state);
    const anchorPos = positions[anchorModId] || { x: 100, y: 100 };

    const tplId = role === 'view' ? 'blank_screen' : 'state_store_vm';
    const baseName = role === 'view' ? `${anchor.module.name}Next` : `${anchor.module.name}VM`;
    const folder = role === 'view' ? 'Views' : 'ViewModels';
    const created = createModuleFromTemplate(state.solution, anchor.project.id, tplId, baseName, folder);
    if (!created) return;

    positions[created.id] =
      role === 'view'
        ? { x: anchorPos.x + ARCH_NODE_WIDTH + 110, y: anchorPos.y }
        : { x: Math.max(40, anchorPos.x - ARCH_NODE_WIDTH - 110), y: anchorPos.y };

    if (role === 'view') {
      const srcSummary = extractModuleArchSummary(anchor.module, anchor.project.id);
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
      const vmSummary = extractModuleArchSummary(created, anchor.project.id);
      const fromSym = vmSummary.stateNames[0] || 'balance';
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

    saveSolutionToBrowser(state.solution);
    callbacks.verifyEntireSolution();
    this.render(state, callbacks);
    showToast(`✓ Created & wired ${role === 'view' ? 'View' : 'ViewModel'} '${created.name}'`);
  }

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.lastState = state;
    this.lastCallbacks = callbacks;
    this.bindGlobalPointerEvents();

    const host = getRequiredEl('appFlowStage');
    const sln = state.solution;
    const allMods = getAllModules(sln);
    const positions = this.ensurePositions(state);
    const analysis = analyzeSolutionArchitecture(sln);
    const lod = this.getEffectiveLod(state);
    const visibleMods = this.getFilteredModules(state);
    const ver = state.solutionVerification;

    const neighborhood =
      this.focusHops > 0 && this.selectedModuleId ? computeNeighborhood(sln, this.selectedModuleId, this.focusHops as 1 | 2) : null;

    // 1. Top Command Bar
    const projectOpts = [
      `<option value="all"${this.filterProjectId === 'all' ? ' selected' : ''}>All Projects (${sln.projects.length} · ${allMods.length} mod)</option>`,
      ...sln.projects.map(
        (p) =>
          `<option value="${escapeHtml(p.id)}"${this.filterProjectId === p.id ? ' selected' : ''}>${escapeHtml(p.name)} (${p.modules.length})</option>`
      )
    ].join('');

    const kindPills = (['navigate', 'event', 'state_sync', 'dependency'] as WorkflowLinkKind[])
      .map((k) => {
        const m = LINK_META[k];
        const active = this.enabledKinds.has(k);
        return `<button type="button" class="af-link-pill${active ? ' active' : ''}" data-af-kind="${k}" title="Toggle ${m.label} wires">
          <span class="dot" style="background:${m.color}"></span>${m.ico} ${m.label} (${analysis.linkCountsByKind[k]})
        </button>`;
      })
      .join('');

    // 2. Render World Content (LOD 0 Project Clusters vs LOD 1/2 Macro View & ViewModel Nodes)
    let framesHtml = '';
    let nodesHtml = '';
    let clusterEdgesSvg = '';

    if (lod === 0) {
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
          const strokeW = Math.min(6, 1.8 + e.count * 0.5);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 8;
          return `<g>
            <path d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}" fill="none" stroke="#6366f1" stroke-width="${strokeW}" opacity="0.72" marker-end="url(#afArrow_dependency)" />
            <rect x="${mx - 22}" y="${my - 9}" width="44" height="18" rx="9" fill="var(--bg-surface)" stroke="var(--border-strong)" />
            <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-family="var(--font-mono)">${e.count} links</text>
          </g>`;
        })
        .join('');

      nodesHtml = clusters
        .map((c) => {
          const projErrs =
            sln.projects
              .find((p) => p.id === c.projectId)
              ?.modules.reduce((acc, m) => acc + (ver?.moduleResults.get(m.id)?.errorCount ?? 0), 0) ?? 0;
          return `<article class="af-cluster-card" style="left:${c.x}px;top:${c.y}px" data-af-drill-proj="${escapeHtml(c.projectId)}">
            <div class="af-node-stripe" style="background:${escapeHtml(c.color)}"></div>
            <div class="af-cluster-body">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <strong style="font-size:13px">${escapeHtml(c.name)}</strong>
                <span class="explorer-stats">${c.moduleCount} mod</span>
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
                <span class="btn btn-sm" style="pointer-events:none">Open Project Flow →</span>
              </div>
            </div>
          </article>`;
        })
        .join('');
    } else {
      framesHtml = this.frames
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

      // Frustum-friendly slice for huge single-project views (caps rendered DOM cards cleanly)
      const renderMods = visibleMods.slice(0, 120);
      nodesHtml = renderMods
        .map(({ project, module }) => {
          const summary = extractModuleArchSummary(module, project.id);
          const pt = positions[module.id] || { x: 60, y: 60 };
          const meta = MODULE_KIND_META[module.kind] || MODULE_KIND_META.screen;
          const isSelected = module.id === this.selectedModuleId;
          const isSimActive = this.simulateMode && module.id === this.activeSimModuleId;
          const isPulsed = this.pulsedModuleIds.has(module.id);
          const isDimmed = Boolean(neighborhood && !neighborhood.moduleIds.has(module.id));
          const isEntry = analysis.entryModuleId === module.id;
          const errs = ver?.moduleResults.get(module.id)?.errorCount ?? 0;

          if (lod === 1) {
            return `<article class="af-node af-node-lod1${isSelected ? ' selected' : ''}${isSimActive ? ' sim-active' : ''}${isDimmed ? ' dimmed' : ''}" data-layer="${summary.layer}" data-af-mod="${escapeHtml(module.id)}" style="left:${pt.x}px;top:${pt.y}px">
              <div class="af-node-stripe" style="background:${escapeHtml(project.color || meta.color)}"></div>
              <div class="af-node-head" data-af-drag="${escapeHtml(module.id)}">
                <div class="af-node-title-wrap">
                  <div class="af-node-title"><span style="color:${meta.color}">${meta.icon}</span>${escapeHtml(module.name)}</div>
                  <div class="af-node-sub">${escapeHtml(project.namespace)} / ${escapeHtml(module.folder)}</div>
                </div>
                <span class="tree-status ${errs > 0 ? 'err' : 'ok'}">●</span>
              </div>
              <div class="af-node-lod1-stats">
                <span>${summary.stateNames.length} st · ${summary.actionNames.length} act</span>
                <span>${summary.totalNodes} nodes</span>
              </div>
            </article>`;
          }

          // LOD 2: Full interactive View & ViewModel Macro Node with Live States & Typed Ports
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
            <div class="af-node-stripe" style="background:${escapeHtml(project.color || meta.color)}"></div>
            <div class="af-node-head" data-af-drag="${escapeHtml(module.id)}">
              <div class="af-node-title-wrap">
                <div class="af-node-title">
                  <span style="color:${meta.color}">${meta.icon}</span>
                  <span>${escapeHtml(module.name)}</span>
                  ${isEntry ? `<span class="af-entry-badge">★ Entry</span>` : ''}
                </div>
                <div class="af-node-sub">${escapeHtml(project.namespace)} / ${escapeHtml(module.folder)} · ${escapeHtml(meta.label)}</div>
              </div>
              <div class="af-node-quick">
                <button type="button" class="af-qbtn" data-af-open-graph="${escapeHtml(module.id)}" title="Open Micro Node Graph">◈</button>
                <button type="button" class="af-qbtn" data-af-open-proto="${escapeHtml(module.id)}" title="Run in Prototype">▶</button>
                <button type="button" class="af-qbtn" data-af-pin-multi="${escapeHtml(module.id)}" title="Pin to Multi-View">⊞</button>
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

    // 3. Live Journey Strip (when simulating or has hops)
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

    // 4. Right Architecture & Connection Inspector Drawer
    const inspectorHtml = this.buildInspectorHtml(state, analysis);

    host.innerHTML = `
      <div class="af-toolbar">
        <div class="af-tb-group">
          <select id="afProjFilter" class="console-select" aria-label="Filter App Flow by Project">${projectOpts}</select>
          <select id="afLayoutSelect" class="console-select" aria-label="App Flow Layout Algorithm">
            <option value="layered"${this.layoutMode === 'layered' ? ' selected' : ''}>Layout: Layered Flow DAG</option>
            <option value="swimlanes"${this.layoutMode === 'swimlanes' ? ' selected' : ''}>Layout: MVVM Swimlanes</option>
            <option value="clusters"${this.layoutMode === 'clusters' ? ' selected' : ''}>Layout: Project Clusters</option>
          </select>
          <button type="button" class="btn btn-sm" id="afAutoLayoutBtn" title="Recompute &amp; Fit Architecture Layout">Auto-Layout</button>
          <span class="af-tb-sep"></span>
          <input id="afSearchInput" class="input-ctrl mono" style="width:136px;height:24px;font-size:10.5px" placeholder="Find View / VM…" value="${escapeHtml(this.searchQuery)}" />
        </div>

        <div class="af-tb-group">
          ${kindPills}
        </div>

        <div class="af-tb-group">
          <button type="button" class="btn btn-sm${this.focusHops > 0 ? ' btn-hero' : ''}" id="afFocusBtn" title="Cycle Neighborhood Focus (Off / 1-Hop / 2-Hop around selected node)">◎ Focus: ${this.focusHops === 0 ? 'Off' : `${this.focusHops}-Hop`}</button>
          <button type="button" class="btn btn-sm${this.isBirdsEyeActive(state) ? ' btn-hero' : ''}" id="afBirdsEyeBtn" title="Toggle Bird's-Eye Project Cluster Overview (LOD 0)">◧ Bird's-Eye</button>
          <button type="button" class="btn btn-sm af-sim-btn${this.simulateMode ? ' active' : ''}" id="afSimToggleBtn" title="Toggle Live Cross-Module Workflow Simulation">▶ Simulate</button>
          <button type="button" class="btn btn-sm" id="afExplodeFlowBtn" title="Open CAD Exploded View of Full App Flow">❖ Explode</button>
          <button type="button" class="btn btn-sm" id="afOrbit3dBtn" title="Open 3D Isometric Orbit Timeline View">🧊 3D</button>
          <span class="af-tb-sep"></span>
          <button type="button" class="btn btn-sm" id="afAddViewBtn" title="Add New View Module">+ View</button>
          <button type="button" class="btn btn-sm" id="afAddVmBtn" title="Add New ViewModel Module">+ VM</button>
          <button type="button" class="btn btn-sm${this.showInspector ? ' active' : ''}" id="afToggleInspBtn" title="Toggle Architecture &amp; Connection Inspector">⚙ Info</button>
        </div>
      </div>

      ${journeyBarHtml}

      <div class="af-workspace">
        <div class="af-viewport" id="afViewport">
          <div class="af-world" id="afWorld">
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
          </div>

          <div class="af-hud-bottom">
            <span class="mono" style="color:var(--text-muted);font-size:10px">LOD ${lod} · ${lod === 0 ? `${sln.projects.length} clusters` : `${visibleMods.length}/${allMods.length} nodes`} · ${sln.workflows.length} flows</span>
            <span class="af-tb-sep"></span>
            <button type="button" class="hud-btn" id="afZoomOutBtn" title="Zoom Out">−</button>
            <button type="button" class="hud-btn" id="afZoomResetBtn" title="Reset Zoom"><span id="afZoomLbl">${Math.round(this.zoom * 100)}%</span></button>
            <button type="button" class="hud-btn" id="afZoomInBtn" title="Zoom In">+</button>
            <button type="button" class="hud-btn" id="afFitBtn" title="Fit All Nodes">Fit</button>
          </div>

          <div class="af-minimap-box" title="App Flow Architecture Minimap">
            <canvas id="afMinimap" width="136" height="84"></canvas>
          </div>
        </div>

        <aside class="af-inspector" id="afInspector" ${this.showInspector ? '' : 'hidden'}>
          ${inspectorHtml}
        </aside>
      </div>
    `;

    this.applyWorldTransform();
    if (lod > 0) this.renderEdgesOnly(state);
    this.drawMinimap(state);
    this.wireStageEvents(state, callbacks);
  }

  private buildInspectorHtml(
    state: StudioState,
    analysis: ReturnType<typeof analyzeSolutionArchitecture>
  ): string {
    const sln = state.solution;

    // Case A: Connection Wire Selected
    if (this.selectedLinkId) {
      const wf = sln.workflows.find((w) => w.id === this.selectedLinkId);
      if (wf) {
        const fromFound = findModuleInSolution(sln, wf.fromModuleId);
        const toFound = findModuleInSolution(sln, wf.toModuleId);
        const fromSyms = fromFound ? extractModuleArchSummary(fromFound.module, fromFound.project.id).exportSymbols : ['output'];
        const toSyms = toFound ? extractModuleArchSummary(toFound.module, toFound.project.id).importSymbols : ['input'];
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
      const found = findModuleInSolution(sln, this.selectedModuleId);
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
        const outgoing = sln.workflows.filter((w) => w.fromModuleId === module.id);
        const incoming = sln.workflows.filter((w) => w.toModuleId === module.id);

        return `
          <div class="af-insp-head">
            <span class="af-insp-title"><span style="color:${meta.color}">${meta.icon}</span> ${escapeHtml(module.name)}</span>
            <button type="button" class="btn btn-sm" id="afClearSelBtn">Overview</button>
          </div>
          <div class="af-insp-body scroller">
            <div class="af-insp-card">
              <div style="font-size:11px;color:var(--text-secondary)">
                <strong>${escapeHtml(project.name)}</strong> / <code>${escapeHtml(module.folder)}</code> · ${escapeHtml(meta.label)}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                <button type="button" class="btn btn-sm btn-hero" data-af-open-graph="${escapeHtml(module.id)}">◈ Edit Graph</button>
                <button type="button" class="btn btn-sm" data-af-open-proto="${escapeHtml(module.id)}">▶ Prototype</button>
                <button type="button" class="btn btn-sm" data-af-pin-multi="${escapeHtml(module.id)}">⊞ Multi</button>
                <button type="button" class="btn btn-sm" id="afSetEntryBtn" ${isEntry ? 'disabled' : ''}>${isEntry ? '★ Entry Screen' : '☆ Set Entry'}</button>
              </div>
            </div>

            <div class="af-insp-card">
              <div class="af-insp-label">1-Click Connected Scaffolding</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap">
                <button type="button" class="btn btn-sm" id="afSpawnViewBtn">+ Connect New View →</button>
                <button type="button" class="btn btn-sm" id="afAttachVmBtn">+ Attach ViewModel ←</button>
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
                      .map((w) => {
                        const t = findModuleInSolution(sln, w.toModuleId)?.module.name || w.toModuleId;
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
                      .map((w) => {
                        const s = findModuleInSolution(sln, w.fromModuleId)?.module.name || w.fromModuleId;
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
    const allMods = getAllModules(sln);
    const modOpts = allMods
      .slice(0, 100)
      .map(({ project, module }) => `<option value="${escapeHtml(module.id)}">${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`)
      .join('');

    const unreachableHtml =
      analysis.unreachableViewIds.length === 0
        ? `<div class="count-ok" style="font-size:11px">✓ All screens reachable from entry!</div>`
        : analysis.unreachableViewIds
            .slice(0, 8)
            .map((id) => {
              const m = findModuleInSolution(sln, id)?.module;
              return `<button type="button" class="af-conn-row" data-af-sel-mod="${escapeHtml(id)}">
                <span>⚠ ${escapeHtml(m?.name || id)}</span>
                <span style="font-size:10px;color:var(--text-muted)">Unreachable</span>
              </button>`;
            })
            .join('');

    const brokenHtml =
      analysis.brokenPortLinks.length === 0
        ? `<div class="count-ok" style="font-size:11px">✓ All workflow port contracts valid</div>`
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
          <div class="af-health-tile"><strong>${analysis.viewLayerCount}</strong><span>Views &amp; Flows</span></div>
          <div class="af-health-tile"><strong>${analysis.viewModelLayerCount}</strong><span>ViewModels &amp; Data</span></div>
          <div class="af-health-tile"><strong>${analysis.totalWorkflows}</strong><span>Connections</span></div>
          <div class="af-health-tile"><strong>${analysis.reachableModuleIds.length}/${analysis.totalModules}</strong><span>Reachable</span></div>
        </div>

        <div class="af-insp-card">
          <label class="sln-field">
            <span>★ Entry / Root Screen</span>
            <select id="afEntryModSel" class="select-ctrl">
              ${allMods
                .slice(0, 100)
                .map(
                  ({ project, module }) =>
                    `<option value="${escapeHtml(module.id)}"${module.id === analysis.entryModuleId ? ' selected' : ''}>${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`
                )
                .join('')}
            </select>
          </label>
        </div>

        <div class="af-insp-card">
          <div class="af-insp-label">Navigation Reachability (${analysis.unreachableViewIds.length} orphan)</div>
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

  private wireStageEvents(state: StudioState, callbacks: StudioCallbacks): void {
    const host = getRequiredEl('appFlowStage');
    const vp = document.getElementById('afViewport');

    // Toolbar controls
    host.querySelector<HTMLSelectElement>('#afProjFilter')?.addEventListener('change', (e) => {
      this.filterProjectId = (e.currentTarget as HTMLSelectElement).value;
      this.birdsEyeForced = false;
      this.ensurePositions(state);
      this.fitToView(state);
      this.render(state, callbacks);
    });

    host.querySelector<HTMLSelectElement>('#afLayoutSelect')?.addEventListener('change', (e) => {
      const mode = (e.currentTarget as HTMLSelectElement).value as ArchitectureLayoutMode;
      this.birdsEyeForced = false;
      this.applyAutoLayout(state, mode);
      this.render(state, callbacks);
      showToast(`App Flow layout: ${mode}`);
    });

    host.querySelector('#afAutoLayoutBtn')?.addEventListener('click', () => {
      this.birdsEyeForced = false;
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
        this.selectedModuleId = state.activeModuleId || getAllModules(state.solution)[0]?.module.id || null;
      }
      this.render(state, callbacks);
    });

    host.querySelector('#afBirdsEyeBtn')?.addEventListener('click', () => {
      this.birdsEyeForced = !this.isBirdsEyeActive(state);
      if (!this.birdsEyeForced && this.zoom < 0.45) this.zoom = 0.82;
      this.fitToView(state);
      this.render(state, callbacks);
    });

    host.querySelector('#afSimToggleBtn')?.addEventListener('click', () => {
      this.simulateMode = !this.simulateMode;
      if (this.simulateMode && !this.activeSimModuleId) {
        this.activeSimModuleId = state.solution.entryModuleId || state.activeModuleId || null;
      }
      this.render(state, callbacks);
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

    // Zoom & Fit HUD
    host.querySelector('#afZoomOutBtn')?.addEventListener('click', () => {
      this.zoom = Math.max(0.2, +(this.zoom - 0.14).toFixed(2));
      this.render(state, callbacks);
    });
    host.querySelector('#afZoomInBtn')?.addEventListener('click', () => {
      this.zoom = Math.min(1.65, +(this.zoom + 0.14).toFixed(2));
      this.render(state, callbacks);
    });
    host.querySelector('#afZoomResetBtn')?.addEventListener('click', () => {
      this.zoom = 1;
      this.render(state, callbacks);
    });
    host.querySelector('#afFitBtn')?.addEventListener('click', () => {
      this.fitToView(state);
      this.render(state, callbacks);
    });

    // Viewport Pan & Wheel Zoom
    if (vp) {
      vp.addEventListener('pointerdown', (e) => {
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
          const rect = vp.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const prevZoom = this.zoom;
          const factor = e.deltaY < 0 ? 1.1 : 0.91;
          this.zoom = Math.max(0.2, Math.min(1.65, +(prevZoom * factor).toFixed(3)));
          this.panX = mx - ((mx - this.panX) / prevZoom) * this.zoom;
          this.panY = my - ((my - this.panY) / prevZoom) * this.zoom;

          const prevLod = prevZoom < 0.4 ? 0 : prevZoom < 0.68 ? 1 : 2;
          const nextLod = this.zoom < 0.4 ? 0 : this.zoom < 0.68 ? 1 : 2;
          if (prevLod !== nextLod) {
            this.render(state, callbacks);
          } else {
            this.applyWorldTransform();
            this.drawMinimap(state);
          }
        },
        { passive: false }
      );
    }

    // Drill down from LOD 0 Bird's-Eye Project Cluster
    host.querySelectorAll<HTMLElement>('[data-af-drill-proj]').forEach((card) => {
      card.addEventListener('click', () => {
        this.filterProjectId = card.dataset.afDrillProj!;
        this.birdsEyeForced = false;
        this.zoom = 0.88;
        this.ensurePositions(state);
        this.fitToView(state);
        this.render(state, callbacks);
      });
    });

    // Select & Drag Nodes
    host.querySelectorAll<HTMLElement>('.af-node[data-af-mod]').forEach((card) => {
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

    host.querySelectorAll<HTMLElement>('[data-af-drag]').forEach((head) => {
      head.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.stopPropagation();
        const modId = head.dataset.afDrag!;
        const positions = this.ensurePositions(state);
        const orig = positions[modId] || { x: 60, y: 60 };
        this.draggingNode = {
          modId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: orig.x,
          origY: orig.y
        };
      });
    });

    // Port-to-Port Drag Wiring
    host.querySelectorAll<HTMLElement>('[data-af-port-out]').forEach((dot) => {
      dot.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const modId = dot.dataset.afPortMod!;
        const portId = dot.dataset.afPortOut!;
        const found = findModuleInSolution(state.solution, modId);
        if (!found) return;
        const summary = extractModuleArchSummary(found.module, found.project.id);
        const port = summary.outputs.find((p) => p.id === portId) || summary.outputs[0];
        if (!port) return;
        const positions = this.ensurePositions(state);
        const start = this.getPortCoords(positions, summary, port.id, 'out', 2);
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

    // Quick Node Actions (Open Graph / Proto / Multi / Fire Action)
    host.querySelectorAll<HTMLButtonElement>('[data-af-open-graph]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.openModuleTab(btn.dataset.afOpenGraph!);
        callbacks.setCenterStageMode('graph');
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-af-open-proto]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.navigatePrototypeTo(btn.dataset.afOpenProto!, { pushHistory: true });
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-af-pin-multi]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.pinModuleToMultiView(btn.dataset.afPinMulti!, true);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-af-fire-mod]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.fireSimulatedAction(state, callbacks, btn.dataset.afFireMod!, btn.dataset.afFireAct!);
      });
    });

    // Inspector interactions
    host.querySelector('#afClearSelBtn')?.addEventListener('click', () => {
      this.selectedModuleId = null;
      this.selectedLinkId = null;
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLElement>('[data-af-sel-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modId = btn.dataset.afSelMod!;
        this.selectedModuleId = modId;
        this.selectedLinkId = null;
        const pos = this.ensurePositions(state)[modId];
        if (pos && vp) {
          this.panX = Math.round(vp.clientWidth / 2 - (pos.x + ARCH_NODE_WIDTH / 2) * this.zoom);
          this.panY = Math.round(vp.clientHeight / 2 - (pos.y + ARCH_NODE_HEIGHT / 2) * this.zoom);
        }
        this.render(state, callbacks);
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
        saveSolutionToBrowser(state.solution);
        callbacks.verifyEntireSolution();
        this.render(state, callbacks);
        showToast('Removed connection');
      });
    });

    host.querySelector('#afSetEntryBtn')?.addEventListener('click', () => {
      if (!this.selectedModuleId) return;
      state.solution.entryModuleId = this.selectedModuleId;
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

    // Connection Inspector field editors
    if (this.selectedLinkId) {
      const wf = state.solution.workflows.find((w) => w.id === this.selectedLinkId);
      if (wf) {
        const updateLink = (patch: Partial<WorkflowLink>, rerender = true) => {
          Object.assign(wf, patch);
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
      saveSolutionToBrowser(state.solution);
      callbacks.verifyEntireSolution();
      this.render(state, callbacks);
      showToast(`Connected modules (${LINK_META[kind].label})`);
    });
  }
}

const appFlowController = new AppFlowStageController();

export function renderAppFlowStage(state: StudioState, callbacks: StudioCallbacks): void {
  appFlowController.render(state, callbacks);
}
