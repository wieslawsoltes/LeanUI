import {
  alignDesignNodes,
  applyDesignLayerPatch,
  auditDesignHeuristics,
  autoFixDesignHeuristics,
  classifyNodeForDesignCanvas,
  computeControlSnapGuides,
  computeDesignDropSlot,
  computePanelHelperGuides,
  computeSmartResize,
  createDefaultNode,
  cycleDesignAutoLayout,
  deleteDesignNodes,
  dropNodeOntoDesignCanvas,
  exportDesignFile,
  exportGraphToFigmaBundle,
  generateDesignGraphFromPrompt,
  isDesignLayerContainer,
  projectGraphToDesignScene,
  reorderDesignLayerStep,
  reparentOrReorderDesignLayer,
  resetDesignLayerOverrides,
  uid,
  unwrapDesignContainer,
  wrapDesignNodesInFrame,
  type DesignAlignmentGuide,
  type DesignDropSlotPlan,
  type DesignFrameNode,
  type DesignPanelHelperGuide,
  type DesignSceneDocument,
  type DesignSceneLayer,
  type DesignVectorAtomNode,
  type GraphNode,
  type NodeKind,
  type SpecGraph
} from '@leanui/core';
import { buildZipArchive } from '@leanui/codegen-common';
import type { StudioState } from '../state.js';
import { pushHistory } from '../state.js';
import { showStudioContextMenu, isStudioContextMenuOpen, type StudioContextMenuEntry } from './context-menu.js';
import { attachUniversalPanGestures, classifyWheelAction } from './canvas-pan-zoom.js';
import { applyDesignDiffHighlights, syncLiveCanvasDiffOverlay } from './graph-diff.js';
import { openKeyboardShortcutsModal } from './keybindings.js';
import { renderDesignLayerIcon } from './icons.js';
import { notifyIdeStateDirty } from './ide-state-events.js';
import { renderCommandBarHtml, wireCommandBar, type CommandBarSpec } from './studio-toolbar.js';

export interface DesignStageCallbacks {
  refreshAll: (opts?: { rebuildPreview?: boolean; skipInspector?: boolean }) => void;
  setStageMode: (mode: 'graph' | 'design' | 'design_split') => void;
  openSubProgram?: (nodeId: string) => void;
  showToast?: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
  copySelection?: () => void;
  cutSelection?: () => void;
  pasteClipboard?: (atWorld?: { x: number; y: number }) => void;
  duplicateSelection?: () => void;
  focusInspector?: () => void;
  isDesignInteractionFocused?: () => boolean;
}

const MIN_DESIGN_ZOOM = 0.1;
const MAX_DESIGN_ZOOM = 8.0;

interface DesignViewportState {
  panX: number;
  panY: number;
  zoom: number;
  tool: 'select' | 'pan';
  spaceHeld: boolean;
  showGrid: boolean;
  showGuides: boolean;
  showLayersRail: boolean;
  showPropsRail: boolean;
  lastSplitMode: boolean;
  lastNarrowMode: boolean | null;
  splitSwapped: boolean;
  activeMode: 'Light' | 'Dark' | 'Compact';
  lastGraphKey: string;
  needsAutoFit: boolean;
  showAuditPopover: boolean;
  showAiPrompt: boolean;
  promptText: string;
}

const vpState: DesignViewportState = {
  panX: 32,
  panY: 32,
  zoom: 0.9,
  tool: 'select',
  spaceHeld: false,
  showGrid: true,
  showGuides: true,
  showLayersRail: true,
  showPropsRail: true,
  lastSplitMode: false,
  lastNarrowMode: null,
  splitSwapped: false,
  activeMode: 'Light',
  lastGraphKey: '',
  needsAutoFit: true,
  showAuditPopover: false,
  showAiPrompt: false,
  promptText: ''
};

let activeSceneLayersForFit: DesignSceneLayer[] = [];
let activeSceneDoc: DesignSceneDocument | null = null;
let activeDesignState: StudioState | null = null;
let activeDesignCallbacks: DesignStageCallbacks | null = null;
let globalDesignKeysBound = false;
let railsUserExplicit = false;
let restoredRailsPending = false;

export interface DesignCanvasUiSnapshot {
  panX: number;
  panY: number;
  zoom: number;
  tool: 'select' | 'pan';
  showGrid: boolean;
  showGuides: boolean;
  showLayersRail: boolean | null;
  showPropsRail: boolean | null;
  splitSwapped: boolean;
  activeMode: 'Light' | 'Dark' | 'Compact';
}

export function captureDesignCanvasUiState(): DesignCanvasUiSnapshot {
  const stageHost = document.querySelector<HTMLElement>('.center-stage-host');
  const swapped = stageHost ? stageHost.classList.contains('is-swapped') : vpState.splitSwapped;
  return {
    panX: vpState.panX,
    panY: vpState.panY,
    zoom: vpState.zoom,
    tool: vpState.tool,
    showGrid: vpState.showGrid,
    showGuides: vpState.showGuides,
    showLayersRail: railsUserExplicit ? vpState.showLayersRail : null,
    showPropsRail: railsUserExplicit ? vpState.showPropsRail : null,
    splitSwapped: swapped,
    activeMode: vpState.activeMode
  };
}

export function setDesignSplitSwapped(swapped: boolean): void {
  vpState.splitSwapped = Boolean(swapped);
}

export function restoreDesignCanvasUiState(data: Partial<DesignCanvasUiSnapshot> | null | undefined): void {
  if (!data || typeof data !== 'object') return;
  if (typeof data.panX === 'number' && Number.isFinite(data.panX)) vpState.panX = data.panX;
  if (typeof data.panY === 'number' && Number.isFinite(data.panY)) vpState.panY = data.panY;
  if (typeof data.zoom === 'number' && Number.isFinite(data.zoom)) {
    vpState.zoom = Math.max(MIN_DESIGN_ZOOM, Math.min(MAX_DESIGN_ZOOM, data.zoom));
  }
  vpState.tool = data.tool === 'pan' ? 'pan' : 'select';
  if (typeof data.showGrid === 'boolean') vpState.showGrid = data.showGrid;
  if (typeof data.showGuides === 'boolean') vpState.showGuides = data.showGuides;
  const hasExplicitRails = typeof data.showLayersRail === 'boolean' || typeof data.showPropsRail === 'boolean';
  if (typeof data.showLayersRail === 'boolean') vpState.showLayersRail = data.showLayersRail;
  if (typeof data.showPropsRail === 'boolean') vpState.showPropsRail = data.showPropsRail;
  railsUserExplicit = hasExplicitRails;
  restoredRailsPending = hasExplicitRails;
  if (typeof data.splitSwapped === 'boolean') vpState.splitSwapped = data.splitSwapped;
  if (data.activeMode === 'Light' || data.activeMode === 'Dark' || data.activeMode === 'Compact') {
    vpState.activeMode = data.activeMode;
  }
  vpState.needsAutoFit = false;
}

export function designClientToWorld(clientX: number, clientY: number): { x: number; y: number } {
  const viewport = document.querySelector<HTMLElement>('#designStage #vdViewport');
  if (!viewport) return { x: 48, y: 48 };
  const rect = viewport.getBoundingClientRect();
  return {
    x: Math.round((clientX - rect.left - vpState.panX) / vpState.zoom),
    y: Math.round((clientY - rect.top - vpState.panY) / vpState.zoom)
  };
}

export function panDesignCanvasBy(dx: number, dy: number): void {
  vpState.panX += dx;
  vpState.panY += dy;
  applyDesignCameraDom();
}

function buildGuidesOverlayHtml(opts: {
  panelGuides?: DesignPanelHelperGuide[];
  controlGuides?: DesignAlignmentGuide[];
  dropPlan?: DesignDropSlotPlan | null;
}): string {
  const parts: string[] = [];

  for (const pg of opts.panelGuides || []) {
    if (pg.kind === 'padding') {
      parts.push(
        `<div class="vd-guide-padding" style="left:${pg.x}px;top:${pg.y}px;width:${pg.width}px;height:${pg.height}px">${pg.label ? `<span class="vd-guide-mini-lbl">${esc(pg.label)}</span>` : ''}</div>`
      );
    } else if (pg.kind === 'gap') {
      parts.push(
        `<div class="vd-guide-gap" style="left:${pg.x}px;top:${pg.y}px;width:${pg.width}px;height:${pg.height}px">${pg.label ? `<span class="vd-guide-mini-lbl">${esc(pg.label)}</span>` : ''}</div>`
      );
    } else if (pg.kind === 'dock_zone') {
      parts.push(
        `<div class="vd-guide-dock-zone${pg.active ? ' active' : ''}" style="left:${pg.x}px;top:${pg.y}px;width:${pg.width}px;height:${pg.height}px">${esc(pg.label || '')}</div>`
      );
    } else if (pg.kind === 'grid_line') {
      parts.push(
        `<div class="vd-guide-grid-line" style="left:${pg.x}px;top:${pg.y}px;width:${Math.max(1, pg.width)}px;height:${Math.max(1, pg.height)}px"></div>`
      );
    } else if (pg.kind === 'split_divider') {
      parts.push(
        `<div class="vd-guide-split-div" style="left:${pg.x}px;top:${pg.y}px;width:${pg.width}px;height:${pg.height}px"></div>`
      );
    } else if (pg.kind === 'badge' && pg.label) {
      parts.push(
        `<div class="vd-guide-panel-badge" style="left:${pg.x}px;top:${pg.y}px">${esc(pg.label)}</div>`
      );
    }
  }

  const dp = opts.dropPlan;
  if (dp) {
    if (dp.slotRect) {
      parts.push(
        `<div class="vd-drop-slot-box" data-vd-slot-box style="left:${dp.slotRect.x}px;top:${dp.slotRect.y}px;width:${dp.slotRect.width}px;height:${dp.slotRect.height}px"></div>`
      );
    }
    if (dp.insertLine) {
      const il = dp.insertLine;
      parts.push(
        `<div class="vd-drop-slot-line ${il.orientation}" data-vd-slot-line style="left:${il.x}px;top:${il.y}px;width:${il.width}px;height:${il.height}px"></div>`
      );
    }
    const pillX = dp.insertLine ? dp.insertLine.x + 8 : dp.slotRect ? dp.slotRect.x : dp.snappedX;
    const pillY = dp.insertLine ? dp.insertLine.y - 24 : dp.slotRect ? dp.slotRect.y - 24 : dp.snappedY - 24;
    if (dp.slotLabel) {
      parts.push(
        `<div class="vd-drop-slot-pill" data-vd-slot-pill style="left:${Math.round(pillX)}px;top:${Math.round(pillY)}px">${esc(dp.slotLabel)}</div>`
      );
    }
  }

  for (const cg of opts.controlGuides || []) {
    if (cg.orientation === 'vertical') {
      const top = Math.min(cg.from, cg.to);
      const len = Math.max(4, Math.abs(cg.to - cg.from));
      parts.push(
        `<div class="vd-align-line ${cg.kind}" data-vd-align-guide style="left:${cg.pos}px;top:${top}px;width:1.5px;height:${len}px"></div>`
      );
      if (cg.label) {
        parts.push(
          `<div class="vd-align-pill ${cg.kind}" style="left:${cg.pos}px;top:${Math.round(top + len / 2)}px">${esc(cg.label)}</div>`
        );
      }
    } else {
      const left = Math.min(cg.from, cg.to);
      const len = Math.max(4, Math.abs(cg.to - cg.from));
      parts.push(
        `<div class="vd-align-line ${cg.kind}" data-vd-align-guide style="left:${left}px;top:${cg.pos}px;width:${len}px;height:1.5px"></div>`
      );
      if (cg.label) {
        parts.push(
          `<div class="vd-align-pill ${cg.kind}" style="left:${Math.round(left + len / 2)}px;top:${cg.pos}px">${esc(cg.label)}</div>`
        );
      }
    }
  }

  return parts.join('');
}

function renderLiveGuidesDom(opts: {
  panelGuides?: DesignPanelHelperGuide[];
  controlGuides?: DesignAlignmentGuide[];
  dropPlan?: DesignDropSlotPlan | null;
}): void {
  const overlay = document.querySelector<HTMLElement>('#designStage #vdGuidesOverlay');
  if (!overlay) return;
  overlay.innerHTML = buildGuidesOverlayHtml(opts);
}

export function clearDesignGuidesOverlay(): void {
  const host = document.getElementById('designStage');
  if (!host) return;
  host.querySelectorAll('.vd-drop-target').forEach((el) => el.classList.remove('vd-drop-target'));
  const overlay = host.querySelector<HTMLElement>('#vdGuidesOverlay');
  if (overlay) overlay.innerHTML = '';
}

/**
 * Evaluates & renders live Container/Panel-Aware Drop Slots, Per-Panel Helper Guides, and Control Alignment Guides
 * at a given client coordinate — used by BOTH Palette → Designer DnD (`studio-dnd.ts`) AND HTML5 DnD!
 */
export function previewDesignDropSlotAtClient(
  state: StudioState,
  clientX: number,
  clientY: number,
  opts: { draggedNodeId?: string | null; draggedKind?: NodeKind; previewWidth?: number; previewHeight?: number } = {}
): DesignDropSlotPlan {
  const graph: SpecGraph = { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges };
  const scene = activeSceneDoc || projectGraphToDesignScene(graph, vpState.activeMode);
  const wpt = designClientToWorld(clientX, clientY);
  const plan = computeDesignDropSlot(scene, wpt.x, wpt.y, {
    draggedNodeId: opts.draggedNodeId,
    draggedKind: opts.draggedKind,
    previewWidth: opts.previewWidth,
    previewHeight: opts.previewHeight,
    gridStep: vpState.showGrid ? 8 : 1
  });
  renderLiveGuidesDom({
    panelGuides: plan.panelGuides,
    controlGuides: plan.controlGuides,
    dropPlan: plan
  });
  return plan;
}

export function dropPaletteNodeOntoDesignStage(
  state: StudioState,
  callbacks: { refreshAll: (opts?: { rebuildPreview?: boolean; skipInspector?: boolean }) => void; showToast?: (msg: string, tone?: 'info' | 'ok' | 'warn') => void },
  opts: {
    kind: NodeKind;
    clientX: number;
    clientY: number;
    targetLayerNodeId?: string | null;
    insertIndex?: number;
    dockZone?: 'left' | 'right' | 'top' | 'bottom' | 'center';
    extraProps?: Partial<GraphNode>;
  }
): { ok: boolean; nodeId?: string; summary: string } {
  clearDesignGuidesOverlay();
  const isTpl = state.nodes.some((n) => n.kind === 'tpl_root' || n.kind === 'tpl_part');
  const cap = classifyNodeForDesignCanvas(opts.kind, isTpl);
  if (!cap.valid) {
    const msg = `⊘ ${opts.kind}: ${cap.reason || 'Non-UI node — drop onto ◈ Graph Canvas instead'}`;
    callbacks.showToast?.(msg, 'warn');
    return { ok: false, summary: msg };
  }

  pushHistory(state);
  const worldPt = designClientToWorld(opts.clientX, opts.clientY);
  const graph: SpecGraph = { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges };
  const scene = projectGraphToDesignScene(graph, vpState.activeMode);

  // If no explicit slot plan was passed, compute exact container-aware drop slot on the fly!
  let targetContainerId = opts.targetLayerNodeId || null;
  let insertIndex = opts.insertIndex;
  let dockZone = opts.dockZone;
  let wx = worldPt.x;
  let wy = worldPt.y;

  if (cap.role !== 'design_modifier' && cap.role !== 'style_token' && cap.role !== 'design_variable') {
    const plan = computeDesignDropSlot(scene, worldPt.x, worldPt.y, {
      draggedKind: opts.kind,
      gridStep: vpState.showGrid ? 8 : 1
    });
    if (targetContainerId === null && plan.targetContainerId) targetContainerId = plan.targetContainerId;
    if (insertIndex === undefined) insertIndex = plan.insertIndex;
    if (!dockZone && plan.dockZone) dockZone = plan.dockZone;
    wx = plan.snappedX;
    wy = plan.snappedY;
  }

  const res = dropNodeOntoDesignCanvas(graph, {
    kind: opts.kind,
    worldX: wx,
    worldY: wy,
    targetLayerNodeId: targetContainerId,
    insertIndex,
    dockZone,
    snapGrid: vpState.showGrid ? 8 : 1,
    extraProps: opts.extraProps,
    isTemplateScope: isTpl
  });

  if (!res.ok || !res.node) {
    callbacks.showToast?.(res.summary, 'warn');
    return { ok: false, summary: res.summary };
  }

  state.selectedNodeIds.clear();
  state.selectedNodeIds.add(res.node.id);
  callbacks.refreshAll({ rebuildPreview: true });
  callbacks.showToast?.(`🎨 ${res.summary}`, 'ok');
  return { ok: true, nodeId: res.node.id, summary: res.summary };
}

function clampDesignZoom(z: number): number {
  return Math.max(MIN_DESIGN_ZOOM, Math.min(MAX_DESIGN_ZOOM, Number(z.toFixed(4))));
}

function applyDesignCameraDom(host?: HTMLElement | null): void {
  const root = host || document.getElementById('designStage');
  if (!root) return;
  const world = root.querySelector<HTMLElement>('#vdStageWorld');
  const viewport = root.querySelector<HTMLElement>('#vdViewport');
  if (world) {
    world.style.transform = `translate3d(${vpState.panX}px, ${vpState.panY}px, 0) scale(${vpState.zoom})`;
  }
  if (viewport) {
    const gridStep = Math.max(8, 16 * vpState.zoom);
    viewport.style.backgroundPosition = `${vpState.panX}px ${vpState.panY}px`;
    viewport.style.backgroundSize = `${gridStep}px ${gridStep}px`;
    viewport.classList.toggle('pan-tool', vpState.tool === 'pan' || vpState.spaceHeld);
  }
  const pct = `${Math.round(vpState.zoom * 100)}%`;
  root.querySelectorAll<HTMLElement>('[data-vd-zoom-lbl]').forEach((el) => {
    el.textContent = pct;
  });
  const zoomMenuLbl = root.querySelector<HTMLElement>('#vdZoomMenuBtn .studio-cmd-lbl');
  if (zoomMenuLbl) zoomMenuLbl.textContent = pct;
  const coords = root.querySelector<HTMLElement>('#vdCamCoords');
  if (coords) {
    coords.textContent = `${Math.round(-vpState.panX / vpState.zoom)}, ${Math.round(-vpState.panY / vpState.zoom)}`;
  }
  root.querySelector('#vdToolSelectBtn')?.classList.toggle('active', vpState.tool === 'select' && !vpState.spaceHeld);
  root.querySelector('#vdToolPanBtn')?.classList.toggle('active', vpState.tool === 'pan' || vpState.spaceHeld);
  root.querySelector('#vdToolSelectTopBtn')?.classList.toggle('active', vpState.tool === 'select' && !vpState.spaceHeld);
  root.querySelector('#vdToolPanTopBtn')?.classList.toggle('active', vpState.tool === 'pan' || vpState.spaceHeld);
}

function zoomDesignAtPoint(viewport: HTMLElement, nextZoomRaw: number, clientX: number, clientY: number): void {
  const rect = viewport.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const oldZoom = vpState.zoom;
  const newZoom = clampDesignZoom(nextZoomRaw);
  if (Math.abs(newZoom - oldZoom) < 0.0001) return;
  const worldX = (sx - vpState.panX) / oldZoom;
  const worldY = (sy - vpState.panY) / oldZoom;
  vpState.zoom = newZoom;
  vpState.panX = sx - worldX * newZoom;
  vpState.panY = sy - worldY * newZoom;
  applyDesignCameraDom();
}

function zoomDesignAtCenter(viewport: HTMLElement | null, factor: number): void {
  if (!viewport) {
    vpState.zoom = clampDesignZoom(vpState.zoom * factor);
    applyDesignCameraDom();
    return;
  }
  const rect = viewport.getBoundingClientRect();
  zoomDesignAtPoint(viewport, vpState.zoom * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
}

function fitDesignCanvasToContent(viewport: HTMLElement | null, rootLayers: DesignSceneLayer[]): void {
  if (!viewport) return;
  const rect = viewport.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;

  if (rootLayers.length === 0) {
    vpState.zoom = 1;
    vpState.panX = Math.round(rect.width / 2 - 230);
    vpState.panY = 48;
    applyDesignCameraDom();
    return;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rootLayers) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y - 24);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }
  const bw = Math.max(120, maxX - minX);
  const bh = Math.max(120, maxY - minY);
  const padX = 56;
  const padY = 64;
  const fitZoom = clampDesignZoom(
    Math.max(0.25, Math.min(1.15, (rect.width - padX * 2) / bw, (rect.height - padY * 2) / bh))
  );
  vpState.zoom = fitZoom;
  vpState.panX = Math.round((rect.width - bw * fitZoom) / 2 - minX * fitZoom);
  vpState.panY = Math.round((rect.height - bh * fitZoom) / 2 - minY * fitZoom);
  applyDesignCameraDom();
}

function resetDesignZoom100(viewport: HTMLElement | null, rootLayers: DesignSceneLayer[]): void {
  if (!viewport) {
    vpState.zoom = 1;
    vpState.panX = 32;
    vpState.panY = 32;
    applyDesignCameraDom();
    return;
  }
  const rect = viewport.getBoundingClientRect();
  if (rootLayers.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of rootLayers) {
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y - 24);
      maxX = Math.max(maxX, r.x + r.width);
      maxY = Math.max(maxY, r.y + r.height);
    }
    vpState.zoom = 1;
    vpState.panX = Math.round((rect.width - (maxX - minX)) / 2 - minX);
    vpState.panY = Math.max(36, Math.round((rect.height - (maxY - minY)) / 2 - minY));
  } else {
    vpState.zoom = 1;
    vpState.panX = 32;
    vpState.panY = 32;
  }
  applyDesignCameraDom();
}

function buildActiveSpecGraph(state: StudioState): SpecGraph {
  return { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges };
}

export function deleteSelectedDesignItems(
  state: StudioState,
  callbacks: DesignStageCallbacks,
  opts: { nodeIds?: string[]; cascadeChildren?: boolean } = {}
): boolean {
  const targetIds = (opts.nodeIds && opts.nodeIds.length > 0 ? opts.nodeIds : [...state.selectedNodeIds]).filter((id) =>
    state.nodes.some((n) => n.id === id)
  );
  if (targetIds.length === 0) return false;
  pushHistory(state);
  const graph = buildActiveSpecGraph(state);
  const res = deleteDesignNodes(graph, targetIds, { cascadeChildren: opts.cascadeChildren });
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  for (const id of res.deletedIds) state.selectedNodeIds.delete(id);
  if (state.selectedNodeIds.size === 0 && res.promotedChildIds.length > 0) {
    state.selectedNodeIds.add(res.promotedChildIds[0]);
  }
  callbacks.refreshAll({ rebuildPreview: true });
  renderDesignCanvasStage(state, callbacks);
  callbacks.showToast?.(`🗑 ${res.summary}`, 'info');
  return true;
}

function renameDesignItem(state: StudioState, callbacks: DesignStageCallbacks, nodeId: string): void {
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node) return;
  const next = window.prompt(`Rename "${node.name}":`, node.name);
  if (!next || !next.trim() || next.trim() === node.name) return;
  pushHistory(state);
  const graph = buildActiveSpecGraph(state);
  applyDesignLayerPatch(graph, nodeId, { name: next.trim() });
  callbacks.refreshAll({ rebuildPreview: true });
  renderDesignCanvasStage(state, callbacks);
  callbacks.showToast?.(`✎ Renamed to "${next.trim()}"`, 'ok');
}

function duplicateSelectedDesignLayers(
  state: StudioState,
  callbacks: DesignStageCallbacks,
  scene: DesignSceneDocument,
  targetIds?: string[]
): void {
  const ids = (targetIds && targetIds.length > 0 ? targetIds : [...state.selectedNodeIds]).filter((id) =>
    state.nodes.some((n) => n.id === id)
  );
  if (ids.length === 0) return;

  // Duplicate each layer cleanly inside its SAME parent container right after the original!
  pushHistory(state);
  const graph = buildActiveSpecGraph(state);
  const newIds: string[] = [];
  for (const srcId of ids) {
    const srcNode = state.nodes.find((n) => n.id === srcId);
    if (!srcNode) continue;
    const clone = structuredClone(srcNode) as GraphNode;
    clone.id = uid(srcNode.kind.slice(0, 3));
    clone.name = `${srcNode.name}_Copy`;
    clone.x = Math.round(srcNode.x + 28);
    clone.y = Math.round(srcNode.y + 28);
    if ('designX' in clone && typeof clone.designX === 'number') clone.designX += 16;
    if ('designY' in clone && typeof clone.designY === 'number') clone.designY += 16;
    if ('designMeta' in clone && clone.designMeta) {
      clone.designMeta = {
        ...clone.designMeta,
        x: (clone.designMeta.x ?? 0) + 16,
        y: (clone.designMeta.y ?? 0) + 16
      };
    }
    graph.nodes.push(clone);
    newIds.push(clone.id);

    const srcLayer = scene.flatLayers.find((l) => l.sourceNodeId === srcId);
    const parentLayer = srcLayer?.parentId ? scene.flatLayers.find((l) => l.id === srcLayer.parentId) || null : null;
    if (parentLayer) {
      const siblingIdx = parentLayer.children.findIndex((c) => c.sourceNodeId === srcId);
      reparentOrReorderDesignLayer(graph, clone.id, {
        targetContainerId: parentLayer.sourceNodeId,
        targetContainerName: parentLayer.name,
        targetContainerKind: parentLayer.sourceNodeKind,
        targetLayoutMode: parentLayer.layoutMode,
        panelSubtype: parentLayer.layoutMode === 'HORIZONTAL' ? 'autolayout_row' : parentLayer.layoutMode === 'VERTICAL' ? 'autolayout_col' : 'absolute_canvas',
        insertIndex: siblingIdx >= 0 ? siblingIdx + 1 : parentLayer.children.length,
        slotLabel: `Duplicate in "${parentLayer.name}"`,
        panelGuides: [],
        controlGuides: [],
        snappedX: (srcLayer?.x ?? 0) + 16,
        snappedY: (srcLayer?.y ?? 0) + 16
      });
    } else {
      const page = graph.nodes.find((n) => n.kind === 'design_page');
      if (page && ['design_frame', 'design_component', 'design_instance', 'design_text', 'design_vector_atom'].includes(clone.kind)) {
        graph.edges.push({ id: uid('de'), fromNode: clone.id, fromPort: 'layer', toNode: page.id, toPort: 'layers' });
      } else if (page && clone.kind === 'design_variable_atom') {
        graph.edges.push({ id: uid('de'), fromNode: clone.id, fromPort: 'variable', toNode: page.id, toPort: 'variables' });
      }
    }
  }
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  for (const nid of newIds) state.selectedNodeIds.add(nid);
  callbacks.refreshAll({ rebuildPreview: true });
  renderDesignCanvasStage(state, callbacks);
  callbacks.showToast?.(`⧉ Duplicated ${newIds.length} layer${newIds.length === 1 ? '' : 's'}`, 'ok');
}

function openDesignLayerContextMenu(
  clientX: number,
  clientY: number,
  state: StudioState,
  callbacks: DesignStageCallbacks,
  scene: DesignSceneDocument,
  nodeId: string
): void {
  if (!state.selectedNodeIds.has(nodeId)) {
    state.selectedNodeIds.clear();
    state.selectedNodeIds.add(nodeId);
    callbacks.refreshAll({ rebuildPreview: false });
    renderDesignCanvasStage(state, callbacks);
  }
  const graph = buildActiveSpecGraph(state);
  const layer = scene.flatLayers.find((l) => l.sourceNodeId === nodeId);
  const node = state.nodes.find((n) => n.id === nodeId);
  if (!node) return;
  const parent = layer?.parentId ? scene.flatLayers.find((l) => l.id === layer.parentId) || null : null;
  const isContainer = Boolean(layer && isDesignLayerContainer(layer));
  const hasChildren = Boolean(layer && layer.children.length > 0);
  const selCount = state.selectedNodeIds.size;
  const supportsSub = Boolean(
    callbacks.openSubProgram &&
      ['design_frame', 'design_component', 'design_text', 'design_instance', 'design_page', 'subprogram'].includes(node.kind)
  );
  const hasEditableText = Boolean(
    layer && (layer.layerKind === 'TEXT' || node.kind === 'design_instance' || layer.characters !== undefined)
  );

  const entries: StudioContextMenuEntry[] = [
    { kind: 'heading', label: `${layer?.name || node.name} (${node.kind})` },
    {
      id: 'vd_ctx_rename',
      icon: '✎',
      label: 'Rename Layer…',
      shortcut: 'F2',
      onSelect: () => renameDesignItem(state, callbacks, nodeId)
    }
  ];

  if (hasEditableText) {
    entries.push({
      id: 'vd_ctx_edit_text',
      icon: 'T',
      label: 'Edit Text Content…',
      shortcut: 'Dbl-Click',
      onSelect: () => {
        const cur = layer?.characters || '';
        const next = window.prompt('Edit layer text (synced live to SpecGraph):', cur);
        if (next !== null) {
          pushHistory(state);
          applyDesignLayerPatch(graph, nodeId, { characters: next });
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
        }
      }
    });
  }

  entries.push(
    { kind: 'separator' },
    {
      id: 'vd_ctx_cut',
      icon: '✂',
      label: 'Cut',
      shortcut: '⌘X',
      disabled: !callbacks.cutSelection,
      onSelect: () => {
        callbacks.cutSelection?.();
        renderDesignCanvasStage(state, callbacks);
      }
    },
    {
      id: 'vd_ctx_copy',
      icon: '⧉',
      label: 'Copy',
      shortcut: '⌘C',
      disabled: !callbacks.copySelection,
      onSelect: () => callbacks.copySelection?.()
    },
    {
      id: 'vd_ctx_paste',
      icon: '📋',
      label: 'Paste',
      shortcut: '⌘V',
      disabled: !callbacks.pasteClipboard || !state.clipboard || state.clipboard.nodes.length === 0,
      onSelect: () => {
        callbacks.pasteClipboard?.();
        renderDesignCanvasStage(state, callbacks);
      }
    },
    {
      id: 'vd_ctx_dup',
      icon: '⧉',
      label: selCount > 1 ? `Duplicate (${selCount})` : 'Duplicate Layer',
      shortcut: '⌘D',
      onSelect: () => duplicateSelectedDesignLayers(state, callbacks, scene)
    },
    { kind: 'separator' },
    { kind: 'heading', label: 'Layer Order & Hierarchy' },
    {
      id: 'vd_ctx_up',
      icon: '↑',
      label: 'Move Earlier / Up',
      shortcut: '[',
      onSelect: () => {
        pushHistory(state);
        const res = reorderDesignLayerStep(graph, nodeId, 'up');
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
      }
    },
    {
      id: 'vd_ctx_down',
      icon: '↓',
      label: 'Move Later / Down',
      shortcut: ']',
      onSelect: () => {
        pushHistory(state);
        const res = reorderDesignLayerStep(graph, nodeId, 'down');
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
      }
    },
    {
      id: 'vd_ctx_front',
      icon: '⤒',
      label: 'Move to First / Front',
      shortcut: '⌘[',
      onSelect: () => {
        pushHistory(state);
        const res = reorderDesignLayerStep(graph, nodeId, 'front');
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
      }
    },
    {
      id: 'vd_ctx_back',
      icon: '⤓',
      label: 'Move to Last / Back',
      shortcut: '⌘]',
      onSelect: () => {
        pushHistory(state);
        const res = reorderDesignLayerStep(graph, nodeId, 'back');
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
      }
    },
    {
      id: 'vd_ctx_wrap',
      icon: '⊞',
      label: 'Wrap in Auto-Layout Frame',
      shortcut: '⌘G',
      tone: 'accent',
      onSelect: () => {
        pushHistory(state);
        const res = wrapDesignNodesInFrame(graph, state.selectedNodeIds, 'VERTICAL');
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        if (res.ok && res.wrapperNode) {
          state.selectedNodeIds.clear();
          state.selectedNodeIds.add(res.wrapperNode.id);
        }
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        callbacks.showToast?.(`⊞ ${res.summary}`, 'ok');
      }
    }
  );

  if (isContainer) {
    entries.push(
      {
        id: 'vd_ctx_unwrap',
        icon: '⊟',
        label: 'Unwrap Container',
        shortcut: '⌘⇧G',
        onSelect: () => {
          pushHistory(state);
          const res = unwrapDesignContainer(graph, nodeId);
          state.nodes = graph.nodes;
          state.edges = graph.edges;
          state.selectedNodeIds.clear();
          for (const pid of res.promotedIds) state.selectedNodeIds.add(pid);
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
          callbacks.showToast?.(`⊟ ${res.summary}`, 'ok');
        }
      },
      {
        id: 'vd_ctx_cycle_layout',
        icon: '⇄',
        label: `Cycle Auto-Layout (${layer?.layoutMode || 'NONE'})`,
        shortcut: '⇧A',
        onSelect: () => {
          pushHistory(state);
          const res = cycleDesignAutoLayout(graph, nodeId);
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
          callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
        }
      }
    );
  }

  if (parent) {
    entries.push(
      {
        id: 'vd_ctx_select_parent',
        icon: '↖',
        label: `Select Parent "${parent.name}"`,
        shortcut: '⇧Enter',
        onSelect: () => {
          state.selectedNodeIds.clear();
          state.selectedNodeIds.add(parent.sourceNodeId);
          callbacks.refreshAll({ rebuildPreview: false });
          renderDesignCanvasStage(state, callbacks);
        }
      },
      {
        id: 'vd_ctx_detach',
        icon: '↗',
        label: 'Detach to Root Canvas',
        onSelect: () => {
          pushHistory(state);
          const plan: DesignDropSlotPlan = {
            targetContainerId: null,
            targetContainerName: 'Canvas',
            targetContainerKind: 'canvas',
            targetLayoutMode: 'NONE',
            panelSubtype: 'absolute_canvas',
            insertIndex: scene.rootLayers.length,
            slotLabel: 'Canvas',
            panelGuides: [],
            controlGuides: [],
            snappedX: Math.round((layer?.absX ?? 48) + 24),
            snappedY: Math.round((layer?.absY ?? 48) + 24)
          };
          const res = reparentOrReorderDesignLayer(graph, nodeId, plan);
          state.edges = graph.edges;
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
          callbacks.showToast?.(`↗ ${res.summary}`, 'ok');
        }
      }
    );

    if (parent.layoutMode === 'VERTICAL') {
      const fillW = Math.max(48, Math.round(parent.width - (parent.paddingLeft || 0) - (parent.paddingRight || 0)));
      entries.push({
        id: 'vd_ctx_fill_w',
        icon: '↔',
        label: `Fill Parent Width (${fillW}px)`,
        onSelect: () => {
          pushHistory(state);
          applyDesignLayerPatch(graph, nodeId, { width: fillW });
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
          callbacks.showToast?.(`↔ Set "${layer?.name}" width to ${fillW}px (Fill Parent)`, 'ok');
        }
      });
    }
  }

  if (selCount >= 2) {
    entries.push(
      { kind: 'separator' },
      { kind: 'heading', label: `Align ${selCount} Selected Layers` },
      ...(
        [
          ['left', '⫷', 'Align Left'],
          ['centerH', '⫿', 'Align Center Horizontal'],
          ['right', '⫸', 'Align Right'],
          ['top', '⊤', 'Align Top'],
          ['centerV', '┼', 'Align Middle Vertical'],
          ['bottom', '⊥', 'Align Bottom']
        ] as const
      ).map(([mode, icon, label]) => ({
        id: `vd_ctx_align_${mode}`,
        icon,
        label,
        onSelect: () => {
          pushHistory(state);
          alignDesignNodes(graph, [...state.selectedNodeIds], mode);
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
        }
      }))
    );
  }

  entries.push(
    { kind: 'separator' },
    {
      id: 'vd_ctx_reset_overrides',
      icon: '↺',
      label: 'Reset Visual Overrides',
      onSelect: () => {
        pushHistory(state);
        const res = resetDesignLayerOverrides(graph, nodeId);
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        callbacks.showToast?.(`↺ ${res.summary}`, 'info');
      }
    },
    {
      id: 'vd_ctx_jump_graph',
      icon: '◆',
      label: 'Jump to Node in Graph',
      onSelect: () => callbacks.setStageMode('graph')
    },
    {
      id: 'vd_ctx_inspect',
      icon: '⚙',
      label: 'Focus Node Inspector',
      onSelect: () => callbacks.focusInspector?.()
    },
    {
      id: 'vd_ctx_agent_ask',
      icon: '✨',
      label: 'Ask Agent about Layer…',
      shortcut: '⌘I',
      tone: 'accent',
      onSelect: () => {
        window.dispatchEvent(new CustomEvent('leanui:open-inline-agent', { detail: { focusNodeIds: [nodeId], source: 'design-layer' } }));
      }
    },
    {
      id: 'vd_ctx_agent_design_fix',
      icon: 'ico:wandFix',
      label: 'Auto-Fix Design Heuristics with Agent',
      onSelect: () => {
        window.dispatchEvent(new CustomEvent('leanui:open-inline-agent', { detail: { initialPrompt: '/design', autoRun: true, focusNodeIds: [nodeId], source: 'design-layer' } }));
      }
    }
  );

  if (supportsSub) {
    entries.push({
      id: 'vd_ctx_atoms',
      icon: '↗',
      label: 'Open Atomic Internals (Sub-Program)',
      tone: 'accent',
      onSelect: () => callbacks.openSubProgram?.(nodeId)
    });
  }

  entries.push(
    { kind: 'separator' },
    {
      id: 'vd_ctx_delete',
      icon: '🗑',
      label: selCount > 1 ? `Delete ${selCount} Selected Layers` : 'Delete Layer',
      shortcut: 'Del',
      tone: 'danger',
      onSelect: () => deleteSelectedDesignItems(state, callbacks, { cascadeChildren: false })
    }
  );

  if (hasChildren) {
    entries.push({
      id: 'vd_ctx_delete_cascade',
      icon: '🗑',
      label: `Delete Container + ${layer!.children.length} Children`,
      shortcut: '⇧Del',
      tone: 'danger',
      onSelect: () => deleteSelectedDesignItems(state, callbacks, { cascadeChildren: true })
    });
  }

  showStudioContextMenu(clientX, clientY, entries, { scope: 'designer-layer' });
}

function openDesignCanvasContextMenu(
  clientX: number,
  clientY: number,
  state: StudioState,
  callbacks: DesignStageCallbacks,
  scene: DesignSceneDocument
): void {
  const vpEl = document.querySelector<HTMLElement>('#designStage #vdViewport');
  const insertAtClick = (kind: NodeKind, extraProps?: Partial<GraphNode>) => {
    dropPaletteNodeOntoDesignStage(state, callbacks, {
      kind,
      clientX,
      clientY,
      targetLayerNodeId: null
    });
    if (extraProps && state.nodes.length > 0) {
      Object.assign(state.nodes[state.nodes.length - 1], extraProps);
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
    }
  };

  const entries: StudioContextMenuEntry[] = [
    { kind: 'heading', label: 'Insert Design Primitive Here' },
    { id: 'vd_c_frame', icon: 'node:design_frame', label: 'Auto-Layout Frame', shortcut: 'F', onSelect: () => insertAtClick('design_frame') },
    { id: 'vd_c_rect', icon: 'ico:rectShape', label: 'Rectangle Vector', shortcut: 'R', onSelect: () => insertAtClick('design_vector_atom', { shapeKind: 'rectangle' } as Partial<GraphNode>) },
    { id: 'vd_c_ellipse', icon: 'ico:ellipseShape', label: 'Ellipse Vector', shortcut: 'O', onSelect: () => insertAtClick('design_vector_atom', { shapeKind: 'ellipse' } as Partial<GraphNode>) },
    { id: 'vd_c_text', icon: 'node:design_text', label: 'Typography Text', shortcut: 'T', onSelect: () => insertAtClick('design_text') },
    { id: 'vd_c_comp', icon: 'node:design_component', label: 'Master Component', onSelect: () => insertAtClick('design_component') },
    { id: 'vd_c_var', icon: 'node:design_variable_atom', label: 'Design Variable Token', onSelect: () => insertAtClick('design_variable_atom') },
    { kind: 'separator' },
    { kind: 'heading', label: 'Insert UI Control / Panel Here' },
    { id: 'vd_c_btn', icon: 'node:button', label: 'Button', onSelect: () => insertAtClick('button') },
    { id: 'vd_c_card', icon: 'node:card', label: 'Card Surface', onSelect: () => insertAtClick('card') },
    { id: 'vd_c_cont', icon: 'node:container', label: 'Flex Container', onSelect: () => insertAtClick('container') },
    { id: 'vd_c_input', icon: 'node:input', label: 'Text Input', onSelect: () => insertAtClick('input') },
    { id: 'vd_c_dock', icon: 'node:dock_layout', label: 'Dock 5-Zone Panel', onSelect: () => insertAtClick('dock_layout') },
    { id: 'vd_c_grid', icon: 'node:grid', label: 'Grid Layout Panel', onSelect: () => insertAtClick('grid') },
    { id: 'vd_c_split', icon: 'node:split_view', label: 'Split View Panel', onSelect: () => insertAtClick('split_view') },
    { kind: 'separator' },
    {
      id: 'vd_c_paste',
      icon: '📋',
      label: 'Paste Here',
      shortcut: '⌘V',
      disabled: !callbacks.pasteClipboard || !state.clipboard || state.clipboard.nodes.length === 0,
      onSelect: () => {
        callbacks.pasteClipboard?.(designClientToWorld(clientX, clientY));
        renderDesignCanvasStage(state, callbacks);
      }
    },
    {
      id: 'vd_c_selall',
      icon: '☑',
      label: `Select All Layers (${scene.flatLayers.length})`,
      shortcut: '⌘A',
      disabled: scene.flatLayers.length === 0,
      onSelect: () => {
        state.selectedNodeIds.clear();
        for (const l of scene.flatLayers) state.selectedNodeIds.add(l.sourceNodeId);
        callbacks.refreshAll({ rebuildPreview: false });
        renderDesignCanvasStage(state, callbacks);
      }
    },
    { kind: 'separator' },
    { kind: 'heading', label: 'View, Guides & Export' },
    {
      id: 'vd_c_grid_tog',
      label: '8pt Spatial Grid',
      shortcut: 'G',
      checked: vpState.showGrid,
      onSelect: () => {
        vpState.showGrid = !vpState.showGrid;
        renderDesignCanvasStage(state, callbacks);
      }
    },
    {
      id: 'vd_c_guides_tog',
      label: 'Per-Panel Helper Guides',
      shortcut: '⇧G',
      checked: vpState.showGuides,
      onSelect: () => {
        vpState.showGuides = !vpState.showGuides;
        renderDesignCanvasStage(state, callbacks);
      }
    },
    {
      id: 'vd_c_fit',
      icon: '⊞',
      label: 'Fit Artboards to Viewport',
      shortcut: '0',
      onSelect: () => fitDesignCanvasToContent(vpEl, scene.rootLayers)
    },
    {
      id: 'vd_c_100',
      icon: '1:1',
      label: 'Reset Zoom to 100%',
      shortcut: '1',
      onSelect: () => resetDesignZoom100(vpEl, scene.rootLayers)
    },
    {
      id: 'vd_c_split_mode',
      icon: '◫',
      label: state.centerStageMode === 'design_split' ? 'Expand Full Design Canvas' : 'Open Graph | Design Split Mode',
      shortcut: '⇧S',
      onSelect: () => callbacks.setStageMode(state.centerStageMode === 'design_split' ? 'design' : 'design_split')
    },
    {
      id: 'vd_c_autofix',
      icon: '✨',
      label: '1-Click Heuristic Auto-Fix',
      shortcut: '⌥⇧A',
      tone: 'accent',
      onSelect: () => {
        pushHistory(state);
        const graph = buildActiveSpecGraph(state);
        const res = autoFixDesignHeuristics(graph, vpState.activeMode);
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        callbacks.showToast?.(`✨ Heuristic Auto-Fix: ${res.fixedCount} fixes (${res.scoreBefore} → ${res.scoreAfter}/100)`, 'ok');
      }
    },
    {
      id: 'vd_c_shortcuts',
      icon: '⌨',
      label: 'Keyboard Shortcuts & Help…',
      shortcut: '?',
      onSelect: () => openKeyboardShortcutsModal('designer')
    }
  ];

  showStudioContextMenu(clientX, clientY, entries, { scope: 'designer-canvas' });
}

function openDesignVariableContextMenu(
  clientX: number,
  clientY: number,
  state: StudioState,
  callbacks: DesignStageCallbacks,
  scene: DesignSceneDocument,
  varNodeId: string
): void {
  const node = state.nodes.find((n) => n.id === varNodeId);
  if (!node || node.kind !== 'design_variable_atom') return;
  state.selectedNodeIds.clear();
  state.selectedNodeIds.add(varNodeId);
  callbacks.refreshAll({ rebuildPreview: false });

  showStudioContextMenu(
    clientX,
    clientY,
    [
      { kind: 'heading', label: `Token: ${node.tokenName}` },
      {
        id: 'vd_var_edit',
        icon: '✎',
        label: `Edit ${vpState.activeMode} Value…`,
        onSelect: () => {
          const cur = vpState.activeMode === 'Dark' ? node.darkValue : vpState.activeMode === 'Compact' ? node.compactValue || node.lightValue : node.lightValue;
          const next = window.prompt(`Edit ${node.tokenName} (${vpState.activeMode}):`, cur);
          if (next === null) return;
          pushHistory(state);
          if (vpState.activeMode === 'Dark') node.darkValue = next;
          else if (vpState.activeMode === 'Compact') node.compactValue = next;
          else node.lightValue = next;
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
        }
      },
      {
        id: 'vd_var_rename',
        icon: '✎',
        label: 'Rename Variable Node…',
        shortcut: 'F2',
        onSelect: () => renameDesignItem(state, callbacks, varNodeId)
      },
      {
        id: 'vd_var_dup',
        icon: '⧉',
        label: 'Duplicate Variable',
        shortcut: '⌘D',
        onSelect: () => duplicateSelectedDesignLayers(state, callbacks, scene, [varNodeId])
      },
      {
        id: 'vd_var_graph',
        icon: '◆',
        label: 'Jump to Variable in Graph',
        onSelect: () => callbacks.setStageMode('graph')
      },
      { kind: 'separator' },
      {
        id: 'vd_var_del',
        icon: '🗑',
        label: 'Delete Variable',
        shortcut: 'Del',
        tone: 'danger',
        onSelect: () => deleteSelectedDesignItems(state, callbacks, { nodeIds: [varNodeId] })
      }
    ],
    { scope: 'designer-variable' }
  );
}

function ensureGlobalDesignKeybindings(): void {
  if (globalDesignKeysBound) return;
  globalDesignKeysBound = true;

  const isStageActive = (): HTMLElement | null => {
    const stage = document.getElementById('designStage');
    if (!stage || stage.hidden) return null;
    if (document.querySelector('dialog[open]') || isStudioContextMenuOpen()) return null;
    const ae = document.activeElement as HTMLElement | null;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) {
      return null;
    }
    const st = activeDesignState;
    const cbs = activeDesignCallbacks;
    if (!st || !cbs) return null;
    // In full 'design' mode, always active; in 'design_split' mode, active whenever Designer owns focus
    if (st.centerStageMode === 'design_split' && cbs.isDesignInteractionFocused && !cbs.isDesignInteractionFocused()) {
      return null;
    }
    return stage;
  };

  window.addEventListener('keydown', (e) => {
    const stage = isStageActive();
    if (!stage || !activeDesignState || !activeDesignCallbacks) return;
    const state = activeDesignState;
    const callbacks = activeDesignCallbacks;
    const scene = activeSceneDoc || projectGraphToDesignScene(buildActiveSpecGraph(state), vpState.activeMode);
    const vp = stage.querySelector<HTMLElement>('#vdViewport');
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();

    // Hold Space for free pan
    if (e.code === 'Space' && !vpState.spaceHeld && !mod) {
      e.preventDefault();
      vpState.spaceHeld = true;
      applyDesignCameraDom(stage);
      return;
    }

    // 1. Delete / Backspace (normal or Shift+Delete cascade)
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (state.selectedNodeIds.size > 0) {
        e.preventDefault();
        e.stopPropagation();
        deleteSelectedDesignItems(state, callbacks, { cascadeChildren: e.shiftKey });
      }
      return;
    }

    // 2. Rename (F2)
    if (e.key === 'F2' && state.selectedNodeIds.size === 1) {
      e.preventDefault();
      renameDesignItem(state, callbacks, [...state.selectedNodeIds][0]);
      return;
    }

    // 3. Modifier shortcuts (Cmd/Ctrl)
    if (mod) {
      if (k === 'a') {
        e.preventDefault();
        e.stopPropagation();
        state.selectedNodeIds.clear();
        for (const l of scene.flatLayers) state.selectedNodeIds.add(l.sourceNodeId);
        callbacks.refreshAll({ rebuildPreview: false });
        renderDesignCanvasStage(state, callbacks);
        callbacks.showToast?.(`Selected all ${scene.flatLayers.length} design layers`, 'info');
        return;
      }
      if (k === 'd' && state.selectedNodeIds.size > 0) {
        e.preventDefault();
        e.stopPropagation();
        duplicateSelectedDesignLayers(state, callbacks, scene);
        return;
      }
      if (k === 'c' && state.selectedNodeIds.size > 0 && callbacks.copySelection) {
        e.preventDefault();
        e.stopPropagation();
        callbacks.copySelection();
        return;
      }
      if (k === 'x' && state.selectedNodeIds.size > 0 && callbacks.cutSelection) {
        e.preventDefault();
        e.stopPropagation();
        callbacks.cutSelection();
        renderDesignCanvasStage(state, callbacks);
        return;
      }
      if (k === 'v' && callbacks.pasteClipboard && state.clipboard && state.clipboard.nodes.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        callbacks.pasteClipboard();
        renderDesignCanvasStage(state, callbacks);
        return;
      }
      if (k === 'g' && state.selectedNodeIds.size > 0) {
        e.preventDefault();
        e.stopPropagation();
        const graph = buildActiveSpecGraph(state);
        pushHistory(state);
        if (e.shiftKey) {
          const id = [...state.selectedNodeIds][0];
          const res = unwrapDesignContainer(graph, id);
          state.nodes = graph.nodes;
          state.edges = graph.edges;
          if (res.ok) {
            state.selectedNodeIds.clear();
            for (const pid of res.promotedIds) state.selectedNodeIds.add(pid);
            callbacks.showToast?.(`⊟ ${res.summary}`, 'ok');
          }
        } else {
          const res = wrapDesignNodesInFrame(graph, state.selectedNodeIds, 'VERTICAL');
          state.nodes = graph.nodes;
          state.edges = graph.edges;
          if (res.ok && res.wrapperNode) {
            state.selectedNodeIds.clear();
            state.selectedNodeIds.add(res.wrapperNode.id);
            callbacks.showToast?.(`⊞ ${res.summary}`, 'ok');
          }
        }
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        return;
      }
      if ((e.key === '[' || e.key === ']') && state.selectedNodeIds.size === 1) {
        e.preventDefault();
        e.stopPropagation();
        const id = [...state.selectedNodeIds][0];
        const graph = buildActiveSpecGraph(state);
        pushHistory(state);
        const res = reorderDesignLayerStep(graph, id, e.key === '[' ? 'front' : 'back');
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
        return;
      }
      return;
    }

    // 4. Alt+Shift+A → 1-Click Heuristic Auto-Fix
    if (e.altKey && e.shiftKey && k === 'a') {
      e.preventDefault();
      const graph = buildActiveSpecGraph(state);
      pushHistory(state);
      const res = autoFixDesignHeuristics(graph, vpState.activeMode);
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
      callbacks.showToast?.(`✨ Heuristic Auto-Fix: ${res.fixedCount} fixes (${res.scoreBefore} → ${res.scoreAfter}/100)`, 'ok');
      return;
    }

    // 5. Arrow keys: Alt+Arrow reorders in Auto-Layout; plain/Shift nudges 1px / 8px
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && state.selectedNodeIds.size > 0) {
      e.preventDefault();
      const graph = buildActiveSpecGraph(state);
      if (e.altKey && state.selectedNodeIds.size === 1) {
        const id = [...state.selectedNodeIds][0];
        const dir = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? 'up' : 'down';
        pushHistory(state);
        const res = reorderDesignLayerStep(graph, id, dir);
        state.nodes = graph.nodes;
        state.edges = graph.edges;
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
        return;
      }
      const step = e.shiftKey ? 8 : 1;
      const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
      const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
      pushHistory(state);
      for (const id of state.selectedNodeIds) {
        const l = scene.flatLayers.find((x) => x.sourceNodeId === id);
        if (l) applyDesignLayerPatch(graph, id, { designX: Math.round(l.x + dx), designY: Math.round(l.y + dy) });
      }
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
      return;
    }

    if (e.altKey) return;

    // 6. Hierarchy navigation: Enter (child) / Shift+Enter (parent) / Escape
    if (e.key === 'Enter' && state.selectedNodeIds.size === 1) {
      const id = [...state.selectedNodeIds][0];
      const l = scene.flatLayers.find((x) => x.sourceNodeId === id);
      if (l) {
        if (e.shiftKey && l.parentId) {
          e.preventDefault();
          state.selectedNodeIds.clear();
          state.selectedNodeIds.add(l.parentId);
          callbacks.refreshAll({ rebuildPreview: false });
          renderDesignCanvasStage(state, callbacks);
        } else if (!e.shiftKey && l.children.length > 0) {
          e.preventDefault();
          state.selectedNodeIds.clear();
          state.selectedNodeIds.add(l.children[0].sourceNodeId);
          callbacks.refreshAll({ rebuildPreview: false });
          renderDesignCanvasStage(state, callbacks);
        }
      }
      return;
    }
    if (e.key === 'Escape') {
      if (vpState.showAiPrompt) {
        vpState.showAiPrompt = false;
        renderDesignCanvasStage(state, callbacks);
      } else if (vpState.showAuditPopover) {
        vpState.showAuditPopover = false;
        renderDesignCanvasStage(state, callbacks);
      } else if (state.selectedNodeIds.size > 0) {
        state.selectedNodeIds.clear();
        callbacks.refreshAll({ rebuildPreview: false });
        renderDesignCanvasStage(state, callbacks);
      }
      return;
    }

    // 7. Shift+key Designer toggles
    if (e.shiftKey) {
      if (k === 'a' && state.selectedNodeIds.size === 1) {
        e.preventDefault();
        const graph = buildActiveSpecGraph(state);
        pushHistory(state);
        const res = cycleDesignAutoLayout(graph, [...state.selectedNodeIds][0]);
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
        callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
      } else if (k === 'g') {
        e.preventDefault();
        vpState.showGuides = !vpState.showGuides;
        renderDesignCanvasStage(state, callbacks);
        callbacks.showToast?.(vpState.showGuides ? '⊞ Helper Guides ON' : '⊞ Helper Guides OFF', 'info');
      } else if (k === 'l') {
        e.preventDefault();
        vpState.showLayersRail = !vpState.showLayersRail;
        renderDesignCanvasStage(state, callbacks);
      } else if (k === 'p') {
        e.preventDefault();
        vpState.showPropsRail = !vpState.showPropsRail;
        renderDesignCanvasStage(state, callbacks);
      } else if (k === 's') {
        e.preventDefault();
        callbacks.setStageMode(state.centerStageMode === 'design_split' ? 'design' : 'design_split');
      }
      return;
    }

    // 8. Single-key tools, reorder, quick-insert & camera
    if (k === 'h') {
      vpState.tool = 'pan';
      applyDesignCameraDom(stage);
    } else if (k === 'v') {
      vpState.tool = 'select';
      applyDesignCameraDom(stage);
    } else if (k === 'g') {
      e.preventDefault();
      vpState.showGrid = !vpState.showGrid;
      renderDesignCanvasStage(state, callbacks);
    } else if (k === 'f') {
      e.preventDefault();
      addDesignNodeToGraph(state, 'design_frame');
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
    } else if (k === 'r') {
      e.preventDefault();
      addDesignNodeToGraph(state, 'design_vector_atom', 'rectangle');
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
    } else if (k === 'o') {
      e.preventDefault();
      addDesignNodeToGraph(state, 'design_vector_atom', 'ellipse');
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
    } else if (k === 't') {
      e.preventDefault();
      addDesignNodeToGraph(state, 'design_text');
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
    } else if ((e.key === '[' || e.key === ']') && state.selectedNodeIds.size === 1) {
      e.preventDefault();
      const id = [...state.selectedNodeIds][0];
      const graph = buildActiveSpecGraph(state);
      pushHistory(state);
      const res = reorderDesignLayerStep(graph, id, e.key === '[' ? 'up' : 'down');
      state.nodes = graph.nodes;
      state.edges = graph.edges;
      callbacks.refreshAll({ rebuildPreview: true });
      renderDesignCanvasStage(state, callbacks);
      if (res.changed) callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomDesignAtCenter(vp, 1.18);
    } else if (e.key === '-') {
      e.preventDefault();
      zoomDesignAtCenter(vp, 1 / 1.18);
    } else if (e.key === '0') {
      e.preventDefault();
      fitDesignCanvasToContent(vp, activeSceneLayersForFit);
    } else if (e.key === '1') {
      e.preventDefault();
      resetDesignZoom100(vp, activeSceneLayersForFit);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && vpState.spaceHeld) {
      vpState.spaceHeld = false;
      applyDesignCameraDom();
    }
  });

  window.addEventListener('blur', () => {
    if (vpState.spaceHeld) {
      vpState.spaceHeld = false;
      applyDesignCameraDom();
    }
  });
}

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadBlob(fileName: string, content: string | Uint8Array, mime: string): void {
  const part: BlobPart = typeof content === 'string' ? content : new Uint8Array(content);
  const blob = new Blob([part], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function effectsToCss(layer: DesignSceneLayer): { boxShadow: string; backdropFilter: string } {
  const shadows: string[] = [];
  let backdropFilter = '';
  for (const ef of layer.effects) {
    if (!ef.visible) continue;
    if (ef.effectType === 'BACKGROUND_BLUR') {
      backdropFilter = `blur(${ef.radius}px)`;
    } else if (ef.effectType === 'DROP_SHADOW' || ef.effectType === 'INNER_SHADOW') {
      const inset = ef.effectType === 'INNER_SHADOW' ? 'inset ' : '';
      const hex = ef.color.replace('#', '');
      const r = parseInt(hex.slice(0, 2), 16) || 15;
      const g = parseInt(hex.slice(2, 4), 16) || 23;
      const b = parseInt(hex.slice(4, 6), 16) || 42;
      shadows.push(`${inset}${ef.offsetX}px ${ef.offsetY}px ${ef.radius}px ${ef.spread}px rgba(${r},${g},${b},${ef.opacity})`);
    }
  }
  return { boxShadow: shadows.join(', '), backdropFilter };
}

function paintToCssBackground(layer: DesignSceneLayer): string {
  const p = layer.fills[0];
  if (p && p.paintType === 'GRADIENT_LINEAR') {
    return `linear-gradient(${p.gradientAngle ?? 135}deg, ${p.color}, ${p.gradientEndColor || '#7c3aed'})`;
  }
  if (p && p.paintType === 'GRADIENT_RADIAL') {
    return `radial-gradient(circle, ${p.color}, ${p.gradientEndColor || '#7c3aed'})`;
  }
  return layer.fillColor || '#ffffff';
}

function renderLayerTreeRows(
  layers: DesignSceneLayer[],
  selectedIds: Set<string>,
  nodeKindById: Map<string, string>,
  depth = 0
): string {
  return layers
    .map((l) => {
      const sel = selectedIds.has(l.sourceNodeId);
      const sourceKind = nodeKindById.get(l.sourceNodeId);
      const icon = renderDesignLayerIcon(l.layerKind, sourceKind, 13);
      const layoutTag = l.layoutMode === 'HORIZONTAL' ? '→' : l.layoutMode === 'VERTICAL' ? '↓' : '';
      return `
        <button type="button" class="vd-tree-row${sel ? ' active' : ''}" data-vd-select="${esc(l.sourceNodeId)}" style="padding-left:${10 + depth * 14}px">
          <span class="vd-tree-icon" data-kind="${esc(l.layerKind)}">${icon}</span>
          <span class="vd-tree-name">${esc(l.name)}</span>
          ${layoutTag ? `<span class="vd-tree-tag" title="Auto-Layout ${esc(l.layoutMode)}">${layoutTag}</span>` : ''}
        </button>
        ${l.children.length ? renderLayerTreeRows(l.children, selectedIds, nodeKindById, depth + 1) : ''}
      `;
    })
    .join('');
}

function renderArtboardLayerHtml(layer: DesignSceneLayer, selectedIds: Set<string>): string {
  const sel = selectedIds.has(layer.sourceNodeId);
  const { boxShadow, backdropFilter } = effectsToCss(layer);
  const bg = paintToCssBackground(layer);
  const borderCss =
    layer.strokeColor && layer.strokeWeight > 0
      ? `${layer.strokeWeight}px solid ${layer.strokeColor}`
      : layer.layerKind === 'COMPONENT'
        ? '1.5px dashed #8b5cf6'
        : 'none';
  const radiusCss = layer.layerKind === 'ELLIPSE' ? '9999px' : `${layer.cornerRadius}px`;

  const handlesHtml = sel
    ? ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
        .map((h) => `<span class="vd-handle vd-handle-${h}" data-vd-resize="${h}" data-vd-node="${esc(layer.sourceNodeId)}"></span>`)
        .join('') +
      `<span class="vd-size-pill">${Math.round(layer.width)} × ${Math.round(layer.height)}</span>`
    : '';

  const labelBadge =
    !layer.parentId
      ? `<div class="vd-artboard-label${layer.layerKind === 'COMPONENT' ? ' is-comp' : ''}" data-vd-select="${esc(layer.sourceNodeId)}">${layer.layerKind === 'COMPONENT' ? '❖ ' : ''}${esc(layer.name)} <span style="opacity:0.65">${Math.round(layer.width)}×${Math.round(layer.height)}</span></div>`
      : '';

  if (layer.layerKind === 'TEXT') {
    const justify =
      layer.textAlignHorizontal === 'CENTER' ? 'center' : layer.textAlignHorizontal === 'RIGHT' ? 'right' : 'left';
    return `
      <div class="vd-layer vd-layer-text${sel ? ' selected' : ''}"
           data-vd-layer="${esc(layer.sourceNodeId)}"
           style="left:${layer.x}px;top:${layer.y}px;width:${layer.width}px;min-height:${layer.height}px;color:${esc(layer.fillColor)};opacity:${layer.opacity};font-family:${esc(layer.fontFamily || 'Inter, system-ui, sans-serif')};font-size:${layer.fontSize || 15}px;font-weight:${layer.fontWeight || 500};line-height:${layer.lineHeight || 22}px;letter-spacing:${layer.letterSpacing || 0}px;text-align:${justify};">
        <span class="vd-text-content" data-vd-text="${esc(layer.sourceNodeId)}">${esc(layer.characters || '')}</span>
        ${handlesHtml}
      </div>
    `;
  }

  if (layer.layerKind === 'VECTOR' && layer.pathData) {
    return `
      <div class="vd-layer vd-layer-vector${sel ? ' selected' : ''}"
           data-vd-layer="${esc(layer.sourceNodeId)}"
           style="left:${layer.x}px;top:${layer.y}px;width:${layer.width}px;height:${layer.height}px;border-radius:${radiusCss};overflow:hidden;">
        <svg viewBox="0 0 ${layer.width} ${layer.height}" width="${layer.width}" height="${layer.height}" style="display:block;width:100%;height:100%">
          <path d="${esc(layer.pathData)}" fill="${esc(layer.fillColor)}" fill-opacity="${layer.opacity}" stroke="${esc(layer.strokeColor || layer.fillColor)}" stroke-width="${layer.strokeWeight || 2}" />
        </svg>
        ${handlesHtml}
      </div>
    `;
  }

  const isDarkBg = (() => {
    const hex = (layer.fillColor || '#ffffff').replace('#', '');
    if (hex.length !== 6) return false;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 145;
  })();
  const autoTextColor = layer.textColor || (isDarkBg ? '#ffffff' : '#18181b');

  // Labeled Input / Textarea / Select Field — renders identical `.gen-field` anatomy (label above + bordered input box with live value)
  if (layer.semanticVariant === 'field' && layer.children.length === 0) {
    const hasVal = layer.fieldValue !== undefined && layer.fieldValue !== '';
    const displayVal = hasVal ? layer.fieldValue! : layer.fieldPlaceholder || '';
    const isTextarea = layer.sourceNodeKind === 'textarea';
    const isSelect = layer.sourceNodeKind === 'select';
    const labelColor = isDarkBg ? '#a1a1aa' : '#71717a';
    const valColor = hasVal ? autoTextColor : '#71717a';
    return `
      <div class="vd-layer vd-layer-box vd-layer-field${sel ? ' selected' : ''}"
           data-vd-layer="${esc(layer.sourceNodeId)}"
           style="left:${layer.x}px;top:${layer.y}px;width:${layer.width}px;height:${layer.height}px;opacity:${layer.opacity};background:transparent;border:none;display:flex;flex-direction:column;gap:5px;">
        <span style="font-size:12px;font-weight:600;line-height:1.25;color:${labelColor};pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" data-vd-text="${esc(layer.sourceNodeId)}">${esc(layer.fieldLabel || layer.name)}</span>
        <div style="flex:1;min-height:0;box-sizing:border-box;width:100%;background:${esc(bg)};border:${borderCss};border-radius:${radiusCss};padding:7px 11px;font-size:${layer.fontSize || 13.5}px;font-weight:400;color:${valColor};display:flex;align-items:${isTextarea ? 'flex-start' : 'center'};justify-content:space-between;pointer-events:none;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">
          <span style="overflow:hidden;text-overflow:ellipsis;">${esc(displayVal)}</span>
          ${isSelect ? '<span style="opacity:0.6;font-size:10px;margin-left:6px">▾</span>' : ''}
        </div>
        ${handlesHtml}
      </div>
    `;
  }

  // Toggle / Checkbox Field — renders identical `.gen-toggle-row` anatomy
  if (layer.semanticVariant === 'toggle' && layer.children.length === 0) {
    return `
      <div class="vd-layer vd-layer-box vd-layer-toggle${sel ? ' selected' : ''}"
           data-vd-layer="${esc(layer.sourceNodeId)}"
           style="left:${layer.x}px;top:${layer.y}px;width:${layer.width}px;height:${layer.height}px;opacity:${layer.opacity};background:transparent;border:none;display:flex;align-items:center;gap:9px;">
        <span style="width:36px;height:20px;border-radius:99px;background:#d4d4d8;position:relative;flex-shrink:0;pointer-events:none;display:inline-block;">
          <span style="position:absolute;width:16px;height:16px;border-radius:50%;background:#ffffff;top:2px;left:2px;box-shadow:0 1px 2px rgba(9,9,11,0.24);"></span>
        </span>
        <span style="font-size:13px;font-weight:500;color:${autoTextColor};pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" data-vd-text="${esc(layer.sourceNodeId)}">${esc(layer.characters || layer.name)}</span>
        ${handlesHtml}
      </div>
    `;
  }

  const instanceInner =
    layer.layerKind === 'INSTANCE' && layer.children.length === 0 && layer.characters
      ? `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:${layer.fontSize || 13}px;font-weight:600;color:${autoTextColor};pointer-events:none;padding:0 12px">${esc(layer.characters)}</div>`
      : '';

  const componentInner =
    layer.layerKind === 'COMPONENT' && layer.children.length === 0
      ? `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:13px;font-weight:600;color:${autoTextColor};pointer-events:none;padding:0 12px">❖ ${esc(layer.name)}</div>`
      : '';

  const isCenteredLeaf = layer.interactiveRole === 'button' || layer.semanticVariant === 'badge';
  const leafPadX = layer.semanticVariant === 'badge' ? 10 : layer.interactiveRole === 'button' ? 14 : 12;
  const frameLeafInner =
    layer.layerKind === 'FRAME' && layer.children.length === 0 && layer.characters
      ? `<div style="display:flex;align-items:center;justify-content:${isCenteredLeaf ? 'center' : 'flex-start'};width:100%;height:100%;font-family:${esc(layer.fontFamily || 'Inter, system-ui, sans-serif')};font-size:${layer.fontSize || 13}px;font-weight:${layer.fontWeight || (layer.interactiveRole === 'button' ? 600 : 500)};color:${autoTextColor};pointer-events:none;padding:0 ${leafPadX}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" data-vd-text="${esc(layer.sourceNodeId)}">${esc(layer.characters)}</div>`
      : '';

  return `
    <div class="vd-layer vd-layer-box${sel ? ' selected' : ''}${!layer.parentId ? ' is-root' : ''}"
         data-vd-layer="${esc(layer.sourceNodeId)}"
         style="left:${layer.x}px;top:${layer.y}px;width:${layer.width}px;height:${layer.height}px;background:${esc(bg)};border:${borderCss};border-radius:${radiusCss};opacity:${layer.opacity};${boxShadow ? `box-shadow:${boxShadow};` : ''}${backdropFilter ? `backdrop-filter:${backdropFilter};-webkit-backdrop-filter:${backdropFilter};` : ''}${layer.clipContent ? 'overflow:hidden;' : ''}">
      ${labelBadge}
      ${instanceInner}${componentInner}${frameLeafInner}
      ${layer.children.map((ch) => renderArtboardLayerHtml(ch, selectedIds)).join('')}
      ${handlesHtml}
    </div>
  `;
}

function addDesignNodeToGraph(state: StudioState, kind: NodeKind, shapeOverride?: DesignVectorAtomNode['shapeKind']): string {
  pushHistory(state);
  const count = state.nodes.filter((n) => n.kind === kind).length + 1;
  const maxGraphX = state.nodes.reduce((m, n) => Math.max(m, n.x), 80);
  const newNode = createDefaultNode(kind, count, maxGraphX + 260, 120 + (count % 4) * 110);
  if (newNode.kind === 'design_vector_atom' && shapeOverride) {
    newNode.shapeKind = shapeOverride;
    newNode.name = `${shapeOverride[0].toUpperCase()}${shapeOverride.slice(1)}${count}`;
    if (shapeOverride === 'ellipse') {
      newNode.width = 96;
      newNode.height = 96;
      newNode.cornerRadius = 48;
      newNode.fillColor = '#8b5cf6';
    } else if (shapeOverride === 'path') {
      newNode.width = 220;
      newNode.height = 88;
      newNode.pathData = 'M 8 72 Q 56 12, 112 48 T 212 18 L 212 80 L 8 80 Z';
      newNode.fillColor = '#0ea5e9';
      newNode.opacity = 0.3;
      newNode.strokeColor = '#0284c7';
      newNode.strokeWeight = 2;
    }
  }
  state.nodes.push(newNode);

  // If a design_frame or design_component is selected, nest the new layer inside it!
  const selId = [...state.selectedNodeIds][0];
  const selNode = selId ? state.nodes.find((n) => n.id === selId) : null;
  const isChildLayer = ['design_frame', 'design_text', 'design_vector_atom', 'design_instance'].includes(kind);

  if (isChildLayer && selNode && (selNode.kind === 'design_frame' || selNode.kind === 'design_component') && selNode.id !== newNode.id) {
    state.edges.push({
      id: uid('de'),
      fromNode: newNode.id,
      fromPort: 'layer',
      toNode: selNode.id,
      toPort: 'children'
    });
  } else {
    // Wire top-level frames/components/variables into active design_page if present
    const page = state.nodes.find((n) => n.kind === 'design_page');
    if (page && page.id !== newNode.id) {
      if (kind === 'design_variable_atom') {
        state.edges.push({ id: uid('de'), fromNode: newNode.id, fromPort: 'variable', toNode: page.id, toPort: 'variables' });
      } else if (['design_frame', 'design_component', 'design_instance', 'design_text', 'design_vector_atom'].includes(kind)) {
        state.edges.push({ id: uid('de'), fromNode: newNode.id, fromPort: 'layer', toNode: page.id, toPort: 'layers' });
      }
    }
  }

  state.selectedNodeIds.clear();
  state.selectedNodeIds.add(newNode.id);
  return newNode.id;
}

function detectStudioThemeMode(): 'Light' | 'Dark' {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content?.trim();
  if (meta === 'dark') return 'Dark';
  if (meta === 'light') return 'Light';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'Dark' : 'Light';
}

let pendingLiveSyncRaf: number | null = null;
let lastSyncedDesignSig = '';
function computeLiveDesignSig(state: StudioState): string {
  let rt = '';
  try {
    rt = JSON.stringify(state.runtimeState);
  } catch {
    rt = '';
  }
  return `${detectStudioThemeMode()}::${rt}`;
}

/** Lightweight live re-sync so runtime state changes (e.g. clicking buttons in Live Preview) or Light/Dark theme toggles update Design Canvas immediately. */
export function syncDesignCanvasIfVisible(): void {
  if (!activeDesignState || !activeDesignCallbacks) return;
  const host = document.getElementById('designStage');
  if (!host || host.hidden || host.offsetParent === null) return;
  const sig = computeLiveDesignSig(activeDesignState);
  if (sig === lastSyncedDesignSig) return;
  if (pendingLiveSyncRaf !== null) return;
  pendingLiveSyncRaf = requestAnimationFrame(() => {
    pendingLiveSyncRaf = null;
    if (!activeDesignState || !activeDesignCallbacks) return;
    const h = document.getElementById('designStage');
    if (!h || h.hidden || h.offsetParent === null) return;
    const pg = activeDesignState.nodes.find((n) => n.kind === 'design_page');
    if (!pg) vpState.activeMode = detectStudioThemeMode();
    renderDesignCanvasStage(activeDesignState, activeDesignCallbacks);
  });
}

export function renderDesignCanvasStage(state: StudioState, callbacks: DesignStageCallbacks): void {
  const host = document.getElementById('designStage');
  if (!host) return;

  activeDesignState = state;
  activeDesignCallbacks = callbacks;
  ensureGlobalDesignKeybindings();
  const isSplitMode =
    state.centerStageMode === 'design_split' ||
    (state.docSplit.orientation !== 'none' && state.docSplit.orientation !== 'vertical');
  const stageWidth = host.clientWidth || window.innerWidth;
  const isNarrowStage = window.innerWidth <= 900 || stageWidth < 780;

  if (isSplitMode !== vpState.lastSplitMode || vpState.lastNarrowMode !== isNarrowStage) {
    vpState.lastSplitMode = isSplitMode;
    vpState.lastNarrowMode = isNarrowStage;
    if (restoredRailsPending) {
      restoredRailsPending = false;
    } else {
      // On mobile/narrow containers or side-by-side Split mode, default rails collapsed so the Artboard gets 100% width
      const defaultOpen = !isSplitMode && !isNarrowStage;
      vpState.showLayersRail = defaultOpen;
      vpState.showPropsRail = defaultOpen;
      vpState.needsAutoFit = true;
    }
  } else if (restoredRailsPending) {
    restoredRailsPending = false;
  }
  // On narrow screens, rails are mutually exclusive slide-over drawers (never both open side-by-side!)
  if (isNarrowStage && vpState.showLayersRail && vpState.showPropsRail) {
    vpState.showLayersRail = false;
  }

  const graph: SpecGraph = { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges };
  const pageNode = state.nodes.find((n) => n.kind === 'design_page');
  const graphKey = `${state.appTitle || ''}::${pageNode?.id || state.nodes[0]?.id || ''}`;
  if (graphKey !== vpState.lastGraphKey) {
    vpState.lastGraphKey = graphKey;
    vpState.activeMode = pageNode && pageNode.kind === 'design_page' ? pageNode.activeMode : detectStudioThemeMode();
    vpState.needsAutoFit = true;
  }

  const scene = projectGraphToDesignScene(graph, vpState.activeMode, { runtimeState: state.runtimeState });
  lastSyncedDesignSig = computeLiveDesignSig(state);
  activeSceneDoc = scene;
  activeSceneLayersForFit = scene.rootLayers;
  const audit = auditDesignHeuristics(graph, vpState.activeMode);
  const selectedId = [...state.selectedNodeIds][0] || scene.rootLayers[0]?.sourceNodeId || null;
  const selectedLayer = selectedId ? scene.flatLayers.find((l) => l.sourceNodeId === selectedId) || null : null;
  const selectedNode = selectedId ? state.nodes.find((n) => n.id === selectedId) || null : null;

  // Per-Panel Helper Guides for the selected container (or the selected control's parent container!)
  const activePanelForGuides: DesignSceneLayer | null = !vpState.showGuides || !selectedLayer
    ? null
    : isDesignLayerContainer(selectedLayer)
      ? selectedLayer
      : selectedLayer.parentId
        ? scene.flatLayers.find((l) => l.id === selectedLayer.parentId) || null
        : null;
  const restingGuidesHtml = activePanelForGuides
    ? buildGuidesOverlayHtml({ panelGuides: computePanelHelperGuides(activePanelForGuides) })
    : '';

  const scoreToneKind: 'ok' | 'warn' | 'err' = audit.score >= 90 ? 'ok' : audit.score >= 75 ? 'warn' : 'err';
  const bodyRailClass =
    !vpState.showLayersRail && !vpState.showPropsRail
      ? ' hide-both'
      : !vpState.showLayersRail
        ? ' hide-left'
        : !vpState.showPropsRail
          ? ' hide-right'
          : '';

  const getBundle = () =>
    exportGraphToFigmaBundle({ title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges }, vpState.activeMode);

  const insertAndRefresh = (kind: NodeKind, shape?: DesignVectorAtomNode['shapeKind']) => {
    addDesignNodeToGraph(state, kind, shape);
    callbacks.refreshAll({ rebuildPreview: true });
    renderDesignCanvasStage(state, callbacks);
  };

  const setThemeMode = (m: 'Light' | 'Dark' | 'Compact') => {
    vpState.activeMode = m;
    const pg = state.nodes.find((n) => n.kind === 'design_page');
    if (pg && pg.kind === 'design_page') pg.activeMode = vpState.activeMode;
    callbacks.refreshAll({ rebuildPreview: true });
    renderDesignCanvasStage(state, callbacks);
  };

  const runAutoFix = () => {
    pushHistory(state);
    const res = autoFixDesignHeuristics(graph, vpState.activeMode);
    callbacks.refreshAll({ rebuildPreview: true });
    renderDesignCanvasStage(state, callbacks);
    callbacks.showToast?.(`✨ Heuristic Auto-Fix: ${res.fixedCount} improvements (${res.scoreBefore} → ${res.scoreAfter}/100)`, 'ok');
  };

  const designCommandBarSpec: CommandBarSpec = {
    id: 'vdCommandBar',
    ariaLabel: scene.isTemplateScope ? 'Template Visual Design Toolbar' : 'Vector Design Toolbar',
    items: [
      {
        kind: 'button',
        id: 'vdToolSelectTopBtn',
        slot: 'left',
        icon: '↖',
        title: 'Select & Edit Tool',
        shortcut: 'V',
        active: vpState.tool === 'select' && !vpState.spaceHeld,
        priority: 1,
        segmentGroup: 'tools',
        onClick: () => {
          vpState.tool = 'select';
          applyDesignCameraDom(host);
        }
      },
      {
        kind: 'button',
        id: 'vdToolPanTopBtn',
        slot: 'left',
        icon: '✋',
        title: 'Hand / Pan Tool (or hold Space)',
        shortcut: 'H',
        active: vpState.tool === 'pan' || vpState.spaceHeld,
        priority: 1,
        segmentGroup: 'tools',
        onClick: () => {
          vpState.tool = 'pan';
          applyDesignCameraDom(host);
        }
      },
      {
        kind: 'menu',
        id: 'vdInsertMenuBtn',
        slot: 'left',
        icon: '+',
        label: 'Insert',
        title: 'Insert Design Primitives or UI Controls (or drag directly from Left Palette)',
        priority: 1,
        menuScope: 'vd-insert-menu',
        getMenuItems: () => [
          { kind: 'heading', label: 'Vector Design Primitives' },
          { id: 'vdi_frame', icon: 'node:design_frame', label: 'Auto-Layout Frame', shortcut: 'F', onSelect: () => insertAndRefresh('design_frame') },
          { id: 'vdi_rect', icon: 'ico:rectShape', label: 'Rectangle', shortcut: 'R', onSelect: () => insertAndRefresh('design_vector_atom', 'rectangle') },
          { id: 'vdi_ellipse', icon: 'ico:ellipseShape', label: 'Ellipse', shortcut: 'O', onSelect: () => insertAndRefresh('design_vector_atom', 'ellipse') },
          { id: 'vdi_path', icon: 'node:design_vector_atom', label: 'Bezier Vector Path', onSelect: () => insertAndRefresh('design_vector_atom', 'path') },
          { id: 'vdi_text', icon: 'node:design_text', label: 'Text Layer', shortcut: 'T', onSelect: () => insertAndRefresh('design_text') },
          { id: 'vdi_comp', icon: 'node:design_component', label: 'Master Component', onSelect: () => insertAndRefresh('design_component') },
          { id: 'vdi_inst', icon: 'node:design_instance', label: 'Component Instance', onSelect: () => insertAndRefresh('design_instance') },
          { id: 'vdi_var', icon: 'node:design_variable_atom', label: 'Design Variable Token', onSelect: () => insertAndRefresh('design_variable_atom') },
          { kind: 'separator' },
          { kind: 'heading', label: 'UI Controls & Layout Panels' },
          { id: 'vdi_btn', icon: 'node:button', label: 'Button', onSelect: () => insertAndRefresh('button') },
          { id: 'vdi_card', icon: 'node:card', label: 'Card Surface', onSelect: () => insertAndRefresh('card') },
          { id: 'vdi_cont', icon: 'node:container', label: 'Flex Container', onSelect: () => insertAndRefresh('container') },
          { id: 'vdi_input', icon: 'node:input', label: 'Text Input', onSelect: () => insertAndRefresh('input') },
          { id: 'vdi_dock', icon: 'node:dock_layout', label: 'Dock 5-Zone Panel', onSelect: () => insertAndRefresh('dock_layout') },
          { id: 'vdi_grid', icon: 'node:grid', label: 'Grid Layout Panel', onSelect: () => insertAndRefresh('grid') },
          { id: 'vdi_split', icon: 'node:split_view', label: 'Split View Panel', onSelect: () => insertAndRefresh('split_view') }
        ]
      },
      { kind: 'separator', slot: 'left', priority: 2 },
      {
        kind: 'button',
        id: 'vdToggleLayersBtn',
        slot: 'left',
        icon: '◧',
        title: 'Toggle Layers & Variables Rail',
        shortcut: '⇧L',
        active: vpState.showLayersRail,
        priority: 1,
        onClick: () => {
          const next = !vpState.showLayersRail;
          vpState.showLayersRail = next;
          if (next && isNarrowStage) vpState.showPropsRail = false;
          railsUserExplicit = true;
          notifyIdeStateDirty('design_layers_rail');
          renderDesignCanvasStage(state, callbacks);
          if (!isNarrowStage) {
            requestAnimationFrame(() => fitDesignCanvasToContent(host.querySelector<HTMLElement>('#vdViewport'), activeSceneLayersForFit));
          }
        }
      },
      {
        kind: 'button',
        id: 'vdTogglePropsBtn',
        slot: 'left',
        icon: '◨',
        title: 'Toggle Design Properties Rail',
        shortcut: '⇧P',
        active: vpState.showPropsRail,
        priority: 1,
        onClick: () => {
          const next = !vpState.showPropsRail;
          vpState.showPropsRail = next;
          if (next && isNarrowStage) vpState.showLayersRail = false;
          railsUserExplicit = true;
          notifyIdeStateDirty('design_props_rail');
          renderDesignCanvasStage(state, callbacks);
          if (!isNarrowStage) {
            requestAnimationFrame(() => fitDesignCanvasToContent(host.querySelector<HTMLElement>('#vdViewport'), activeSceneLayersForFit));
          }
        }
      },
      {
        kind: 'button',
        id: 'vdGridBtn',
        slot: 'center',
        icon: '⊞',
        title: 'Toggle 8pt Spatial Grid',
        shortcut: 'G',
        active: vpState.showGrid,
        priority: 2,
        onClick: () => {
          vpState.showGrid = !vpState.showGrid;
          notifyIdeStateDirty('design_grid');
          renderDesignCanvasStage(state, callbacks);
        }
      },
      {
        kind: 'button',
        id: 'vdGuidesBtn',
        slot: 'center',
        icon: '📐',
        title: 'Toggle Per-Panel Helper Guides & Alignment Snap Guides',
        shortcut: '⇧G',
        active: vpState.showGuides,
        priority: 1,
        onClick: () => {
          vpState.showGuides = !vpState.showGuides;
          notifyIdeStateDirty('design_guides');
          renderDesignCanvasStage(state, callbacks);
        }
      },
      {
        kind: 'button',
        id: 'vdDiffOverlayBtn',
        slot: 'center',
        icon: 'ico:gitCompare',
        label: 'Diff',
        title: 'Toggle Live Visual Diff Overlay on Design Canvas (Added / Modified / Removed Ghosts)',
        active: state.designDiffOverlayActive || Boolean(state.agentActiveProposalId),
        priority: 1,
        onClick: () => {
          state.designDiffOverlayActive = !state.designDiffOverlayActive;
          syncLiveCanvasDiffOverlay(state);
          renderDesignCanvasStage(state, callbacks);
        }
      },
      {
        kind: 'menu',
        id: 'vdZoomMenuBtn',
        slot: 'center',
        label: `${Math.round(vpState.zoom * 100)}%`,
        title: 'Zoom, Fit & Multi-Mode Theme Variables',
        priority: 1,
        menuScope: 'vd-zoom-menu',
        getMenuItems: () => [
          { kind: 'heading', label: 'Viewport Camera' },
          { id: 'vdz_in', icon: '+', label: 'Zoom In', shortcut: '+', onSelect: () => zoomDesignAtCenter(host.querySelector<HTMLElement>('#vdViewport'), 1.18) },
          { id: 'vdz_out', icon: '−', label: 'Zoom Out', shortcut: '−', onSelect: () => zoomDesignAtCenter(host.querySelector<HTMLElement>('#vdViewport'), 1 / 1.18) },
          { id: 'vdz_fit', icon: '⊞', label: 'Fit Artboards to View', shortcut: '0', onSelect: () => fitDesignCanvasToContent(host.querySelector<HTMLElement>('#vdViewport'), activeSceneLayersForFit) },
          { id: 'vdz_100', icon: '1:1', label: 'Reset Zoom to 100%', shortcut: '1', onSelect: () => resetDesignZoom100(host.querySelector<HTMLElement>('#vdViewport'), activeSceneLayersForFit) },
          { kind: 'separator' },
          { kind: 'heading', label: 'Design Variable Mode' },
          ...(['Light', 'Dark', 'Compact'] as const).map((m) => ({
            id: `vdz_mode_${m}`,
            label: `${m} Mode`,
            checked: vpState.activeMode === m,
            onSelect: () => setThemeMode(m)
          }))
        ]
      },
      {
        kind: 'button',
        id: 'vdAuditBtn',
        slot: 'right',
        icon: audit.score >= 90 ? '✓' : '⚠',
        label: `${audit.score}`,
        title: `10-Rule Heuristic Design Audit (${audit.score}/100 · ${audit.grade}) — Click to inspect or Auto-Fix`,
        active: vpState.showAuditPopover,
        tone: scoreToneKind,
        priority: 2,
        onClick: () => {
          vpState.showAuditPopover = !vpState.showAuditPopover;
          renderDesignCanvasStage(state, callbacks);
        }
      },
      {
        kind: 'button',
        id: 'vdToggleAiBtn',
        slot: 'right',
        icon: '✨',
        label: 'AI',
        title: 'Toggle Heuristic Design Architect Prompt Bar',
        active: vpState.showAiPrompt,
        priority: 3,
        onClick: () => {
          vpState.showAiPrompt = !vpState.showAiPrompt;
          renderDesignCanvasStage(state, callbacks);
          if (vpState.showAiPrompt) {
            requestAnimationFrame(() => host.querySelector<HTMLInputElement>('#vdPromptInput')?.focus());
          }
        }
      },
      {
        kind: 'menu',
        id: 'vdExportMenuBtn',
        slot: 'right',
        icon: '⬇',
        label: 'Export',
        title: 'Import & Export Design (Figma .fig, Sketch .sketch, Figma Plugin ZIP, JSON, W3C Tokens, SVG)',
        priority: 1,
        menuScope: 'vd-export-menu',
        getMenuItems: () => [
          { kind: 'heading', label: 'Import / Export Studio Dialog' },
          {
            id: 'vde_open_interop',
            icon: '⇄',
            label: 'Figma & Sketch Import / Export Dialog…',
            tone: 'accent',
            onSelect: () => {
              window.dispatchEvent(new CustomEvent('leanui:open-design-interop', { detail: { initialTab: 'import' } }));
            }
          },
          { kind: 'separator' },
          { kind: 'heading', label: 'Native Design File Formats' },
          {
            id: 'vde_figma_fig',
            icon: '◈',
            label: 'Figma Native Binary (.fig)',
            onSelect: () => {
              const art = exportDesignFile(
                { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges },
                'figma_fig',
                { mode: vpState.activeMode }
              );
              downloadBlob(art.fileName, art.bytes, art.mimeType);
              callbacks.showToast?.(`⬇ Exported ${art.fileName} (${art.bytes.length} B native fig-kiwi)`, 'ok');
            }
          },
          {
            id: 'vde_sketch_archive',
            icon: '◆',
            label: 'Sketch Native Archive (.sketch)',
            onSelect: () => {
              const art = exportDesignFile(
                { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges },
                'sketch',
                { mode: vpState.activeMode }
              );
              downloadBlob(art.fileName, art.bytes, art.mimeType);
              callbacks.showToast?.(`⬇ Exported ${art.fileName} (${art.bytes.length} B Sketch v146)`, 'ok');
            }
          },
          {
            id: 'vde_figma_plugin',
            icon: '📦',
            label: 'Figma Plugin ZIP (code.js + manifest.json)',
            onSelect: () => {
              const b = getBundle();
              const zip = buildZipArchive({
                'manifest.json': b.figmaPluginManifest,
                'code.js': b.figmaPluginCode,
                [`${b.fileName}.figma.json`]: b.figmaDocumentJson,
                [`${b.fileName}.tokens.json`]: b.dtcgTokensJson,
                [`${b.fileName}.svg`]: b.designSvg
              });
              downloadBlob(`${b.fileName}_figma_plugin.zip`, zip, 'application/zip');
              callbacks.showToast?.(`⬇ Exported Figma Plugin ZIP (${b.stats.frames} frames, ${b.stats.components} components, ${b.stats.variables} variables)`, 'ok');
            }
          },
          {
            id: 'vde_figma_json',
            icon: '{}',
            label: 'Figma REST JSON (.figma.json)',
            onSelect: () => {
              const b = getBundle();
              downloadBlob(`${b.fileName}.figma.json`, b.figmaDocumentJson, 'application/json');
              callbacks.showToast?.(`⬇ Exported ${b.fileName}.figma.json`, 'ok');
            }
          },
          {
            id: 'vde_sketch_json',
            icon: '{}',
            label: 'Sketch JSON Bundle (.sketch.json)',
            onSelect: () => {
              const art = exportDesignFile(
                { title: state.appTitle || 'Design', nodes: state.nodes, edges: state.edges },
                'sketch_json',
                { mode: vpState.activeMode }
              );
              downloadBlob(art.fileName, art.bytes, art.mimeType);
              callbacks.showToast?.(`⬇ Exported ${art.fileName}`, 'ok');
            }
          },
          {
            id: 'vde_tokens',
            icon: '◈',
            label: 'W3C DTCG Design Tokens (.tokens.json)',
            onSelect: () => {
              const b = getBundle();
              downloadBlob(`${b.fileName}.tokens.json`, b.dtcgTokensJson, 'application/json');
              callbacks.showToast?.(`⬇ Exported ${b.fileName}.tokens.json`, 'ok');
            }
          },
          {
            id: 'vde_svg',
            icon: '◇',
            label: 'Vector SVG (.svg)',
            onSelect: () => {
              const b = getBundle();
              downloadBlob(`${b.fileName}.svg`, b.designSvg, 'image/svg+xml');
              callbacks.showToast?.(`⬇ Exported ${b.fileName}.svg`, 'ok');
            }
          },
          { kind: 'separator' },
          {
            id: 'vde_autofix',
            icon: '✨',
            label: 'Run 1-Click Heuristic Auto-Fix',
            shortcut: '⌥⇧A',
            onSelect: runAutoFix
          }
        ]
      },
      ...(isSplitMode
        ? [
            {
              kind: 'button' as const,
              id: 'vdSwapSplitBtn',
              slot: 'right' as const,
              icon: '⇄',
              title: 'Swap Graph & Design Split Sides',
              priority: 3 as const,
              onClick: () => {
                const stageHost = document.querySelector<HTMLElement>('.center-stage-host');
                vpState.splitSwapped = stageHost ? !stageHost.classList.contains('is-swapped') : !vpState.splitSwapped;
                stageHost?.classList.toggle('is-swapped', vpState.splitSwapped);
                notifyIdeStateDirty('design_swap_split');
                requestAnimationFrame(() => fitDesignCanvasToContent(host.querySelector<HTMLElement>('#vdViewport'), activeSceneLayersForFit));
              }
            }
          ]
        : []),
      {
        kind: 'button',
        id: 'vdToggleSplitBtn',
        slot: 'right',
        icon: isSplitMode ? '⤢' : '◫',
        title: isSplitMode ? 'Expand Design Canvas Full-Width' : 'Open Side-by-Side Graph | Design Split View',
        shortcut: '⇧S',
        active: isSplitMode,
        priority: 3,
        onClick: () => callbacks.setStageMode(isSplitMode ? 'design' : 'design_split')
      }
    ]
  };

  host.innerHTML = `
    <div class="vd-shell${isSplitMode ? ' is-split-mode' : ''}">
      <!-- Single-Row 36px Reusable Command Bar (Rule 9 Compliant) -->
      ${renderCommandBarHtml(designCommandBarSpec)}

      ${
        vpState.showAuditPopover
          ? `<div class="vd-audit-drawer">
              <div class="vd-audit-head">
                <strong>✨ 10-Rule Visual Design Heuristic Audit · Score ${audit.score}/100 (Grade ${audit.grade})</strong>
                <div style="display:flex;align-items:center;gap:10px;font-size:11px;color:var(--text-muted)">
                  <span>Auto-Layout: <strong>${audit.metrics.autoLayoutRatioPct}%</strong></span>
                  <span>WCAG: <strong>${audit.metrics.wcagPassRatioPct}%</strong></span>
                  <span>8pt Grid: <strong>${audit.metrics.gridAlignedRatioPct}%</strong></span>
                  <span>Tokens: <strong>${audit.metrics.tokenCoveragePct}%</strong></span>
                  <button type="button" class="vd-btn vd-btn-accent" id="vdAutoFixBtn" title="Apply 1-Click Heuristic Auto-Fix (⌥⇧A)">✨ Auto-Fix</button>
                  <button type="button" class="vd-btn" id="vdCloseAuditBtn" aria-label="Close audit drawer">✕</button>
                </div>
              </div>
              <div class="vd-audit-list">
                ${
                  audit.findings.length === 0
                    ? '<div class="vd-audit-ok">✓ Zero heuristic issues! Ready for production Figma &amp; 5-target CodeGen export.</div>'
                    : audit.findings
                        .slice(0, 8)
                        .map(
                          (f) => `<div class="vd-audit-item sev-${f.severity}">
                            <span class="vd-audit-cat">${esc(f.category)}</span>
                            <span>${esc(f.message)}</span>
                          </div>`
                        )
                        .join('')
                }
              </div>
            </div>`
          : ''
      }

      <!-- 3-Pane Body (Desktop) / Overlay Drawers (Mobile & Narrow Containers) -->
      <div class="vd-body${bodyRailClass}${isNarrowStage ? ' is-narrow' : ''}">
        ${isNarrowStage && (vpState.showLayersRail || vpState.showPropsRail) ? '<div class="vd-drawer-backdrop" id="vdDrawerBackdrop" aria-hidden="true"></div>' : ''}
        <!-- Left Rail: Layers & Variables -->
        <aside class="vd-left-rail" aria-label="Layers and Variables">
          <div class="vd-rail-title">
            <span>LAYERS (${scene.flatLayers.length})</span>
            <button type="button" class="vd-rail-close-btn" data-vd-close-rail="layers" aria-label="Close Layers">✕</button>
          </div>
          <div class="vd-tree-list">
            ${
              scene.rootLayers.length
                ? renderLayerTreeRows(scene.rootLayers, state.selectedNodeIds, new Map(state.nodes.map((n) => [n.id, n.kind])))
                : '<div class="vd-empty-hint">No layers yet. Use <strong>+ Insert</strong> or drag controls from the Left Palette.</div>'
            }
          </div>
          <div class="vd-rail-title" style="margin-top:8px">VARIABLES (${scene.variables.length})</div>
          <div class="vd-vars-list">
            ${
              scene.variables.length
                ? scene.variables
                    .map(
                      (v) => `<button type="button" class="vd-var-row" data-vd-select="${esc(v.sourceNodeId)}">
                        ${v.varType === 'COLOR' ? `<span class="vd-swatch" style="background:${esc(v.activeValue)}"></span>` : `<span class="vd-swatch-num">#</span>`}
                        <span class="vd-var-name">${esc(v.tokenName)}</span>
                        <span class="vd-var-val">${esc(v.activeValue)}</span>
                      </button>`
                    )
                    .join('')
                : '<div class="vd-empty-hint">Use <strong>+ Insert → Design Variable</strong> to add color/spacing tokens.</div>'
            }
          </div>
        </aside>

        <!-- Center Infinite Interactive Artboard Viewport (Free Pan & Cursor-Anchored Zoom) -->
        <div class="vd-viewport${vpState.showGrid ? ' show-grid' : ''}${vpState.tool === 'pan' || vpState.spaceHeld ? ' pan-tool' : ''}" id="vdViewport" style="background-position:${Math.round(vpState.panX)}px ${Math.round(vpState.panY)}px;background-size:${Math.max(8, Math.round(16 * vpState.zoom))}px ${Math.max(8, Math.round(16 * vpState.zoom))}px">
          <!-- On-Demand Floating Heuristic Design Architect Bar (hidden unless invoked via ✨ AI) -->
          <div class="vd-ai-floating-bar" id="vdAiFloatingBar"${vpState.showAiPrompt ? '' : ' hidden'}>
            <span class="vd-prompt-badge">✨ Architect</span>
            <input type="text" class="vd-prompt-input" id="vdPromptInput" value="${esc(vpState.promptText)}" placeholder="Describe a product screen (e.g., 'Dark Mobile Fintech Wallet', 'SaaS Dashboard')…" />
            <button type="button" class="vd-btn vd-btn-accent" id="vdGenerateBtn">Generate</button>
            <button type="button" class="vd-btn" id="vdCloseAiBtn" aria-label="Close AI Architect bar">✕</button>
          </div>
          <div class="vd-stage-world" id="vdStageWorld" style="transform:translate3d(${Math.round(vpState.panX)}px, ${Math.round(vpState.panY)}px, 0) scale(${vpState.zoom});transform-origin:0 0;">
            ${
              scene.rootLayers.length
                ? scene.rootLayers.map((r) => renderArtboardLayerHtml(r, state.selectedNodeIds)).join('')
                : `<div class="vd-empty-canvas">
                    <h3>🎨 Vector Design Canvas</h3>
                    <p>Drag controls from the Left Palette, use <strong>+ Insert</strong>, or generate a starter screen.</p>
                    <div style="display:flex;gap:8px;justify-content:center;margin-top:12px">
                      <button type="button" class="vd-btn vd-btn-accent" data-vd-quickgen="SaaS Analytics Dashboard">⚡ SaaS Dashboard</button>
                      <button type="button" class="vd-btn" data-vd-quickgen="Dark Mobile Fintech Wallet">📱 Mobile Fintech</button>
                    </div>
                  </div>`
            }
            <div class="vd-guides-overlay" id="vdGuidesOverlay">${restingGuidesHtml}</div>
          </div>
          <div class="vd-cam-hud" id="vdCamHud">
            <button type="button" class="vd-btn" id="vdHudZoomOutBtn" title="Zoom Out (−)">−</button>
            <button type="button" class="vd-btn vd-zoom-lbl" id="vdHudZoomResetBtn" data-vd-zoom-lbl title="Reset to 100% (1)">${Math.round(vpState.zoom * 100)}%</button>
            <button type="button" class="vd-btn" id="vdHudZoomInBtn" title="Zoom In (+)">+</button>
            <span class="vd-cam-sep"></span>
            <button type="button" class="vd-btn" id="vdHudFitBtn" title="Fit All Artboards (0)">Fit</button>
            <button type="button" class="vd-btn" id="vdHud100Btn" title="Reset Zoom 100% (1)">1:1</button>
          </div>
        </div>

        <!-- Right Rail: Design Properties (Bidirectional Node Inspector) -->
        <aside class="vd-right-rail" aria-label="Design Inspector">
          <div class="vd-rail-title">
            <span>DESIGN INSPECTOR</span>
            <button type="button" class="vd-rail-close-btn" data-vd-close-rail="props" aria-label="Close Inspector">✕</button>
          </div>
          ${
            selectedLayer && selectedNode
              ? `<div class="vd-prop-form">
                  <div class="vd-prop-head">
                    <span class="vd-prop-kind">${esc(selectedLayer.layerKind)} · <code>${esc(selectedNode.kind)}</code></span>
                    <div style="display:flex;gap:4px">
                      <button type="button" class="vd-btn" id="vdPropGraphBtn" title="Inspect node in Graph Mode">◆ Node</button>
                      <button type="button" class="vd-btn vd-btn-danger" id="vdPropDeleteQuickBtn" title="Delete Layer (Del / ⌫)">🗑</button>
                    </div>
                  </div>
                  <label class="vd-field"><span>Layer Name</span><input class="vd-inp" data-vd-prop="name" value="${esc(selectedLayer.name)}" /></label>
                  <div class="vd-grid-2">
                    <label class="vd-field"><span>X</span><input class="vd-inp" type="number" data-vd-prop="designX" value="${Math.round(selectedLayer.x)}" /></label>
                    <label class="vd-field"><span>Y</span><input class="vd-inp" type="number" data-vd-prop="designY" value="${Math.round(selectedLayer.y)}" /></label>
                    <label class="vd-field"><span>W</span><input class="vd-inp" type="number" data-vd-prop="width" value="${Math.round(selectedLayer.width)}" /></label>
                    <label class="vd-field"><span>H</span><input class="vd-inp" type="number" data-vd-prop="height" value="${Math.round(selectedLayer.height)}" /></label>
                  </div>

                  ${
                    selectedLayer.layerKind === 'FRAME' || selectedLayer.layerKind === 'COMPONENT'
                      ? `<div class="vd-section-lbl">AUTO-LAYOUT</div>
                         <div class="vd-grid-2">
                           <label class="vd-field"><span>Direction</span>
                             <select class="vd-inp" data-vd-prop="layoutMode">
                               ${(['NONE', 'HORIZONTAL', 'VERTICAL'] as const)
                                 .map((m) => `<option value="${m}"${selectedLayer.layoutMode === m ? ' selected' : ''}>${m}</option>`)
                                 .join('')}
                             </select>
                           </label>
                           <label class="vd-field"><span>Gap (px)</span><input class="vd-inp" type="number" data-vd-prop="itemSpacing" value="${selectedLayer.itemSpacing}" /></label>
                           <label class="vd-field"><span>Pad Top/Bot</span><input class="vd-inp" type="number" data-vd-prop="paddingTop" value="${selectedLayer.paddingTop}" /></label>
                           <label class="vd-field"><span>Pad L/R</span><input class="vd-inp" type="number" data-vd-prop="paddingLeft" value="${selectedLayer.paddingLeft}" /></label>
                         </div>`
                      : ''
                  }

                  ${
                    selectedLayer.layerKind === 'TEXT' || selectedNode.kind === 'design_instance' || selectedLayer.characters !== undefined
                      ? `<div class="vd-section-lbl">TYPOGRAPHY</div>
                         <label class="vd-field"><span>Text</span><input class="vd-inp" data-vd-prop="characters" value="${esc(selectedLayer.characters || '')}" /></label>
                         <div class="vd-grid-2">
                           <label class="vd-field"><span>Size</span><input class="vd-inp" type="number" data-vd-prop="fontSize" value="${selectedLayer.fontSize || 15}" /></label>
                           <label class="vd-field"><span>Weight</span>
                             <select class="vd-inp" data-vd-prop="fontWeight">
                               ${[400, 500, 600, 700, 800]
                                 .map((w) => `<option value="${w}"${(selectedLayer.fontWeight || 500) === w ? ' selected' : ''}>${w}</option>`)
                                 .join('')}
                             </select>
                           </label>
                         </div>`
                      : ''
                  }

                  <div class="vd-section-lbl">APPEARANCE</div>
                  <div class="vd-grid-2">
                    <label class="vd-field"><span>Fill</span><input class="vd-inp" type="color" data-vd-prop="fillColor" value="${esc(/^#[0-9a-f]{6}$/i.test(selectedLayer.fillColor) ? selectedLayer.fillColor : '#2563eb')}" /></label>
                    <label class="vd-field"><span>Radius</span><input class="vd-inp" type="number" data-vd-prop="cornerRadius" value="${selectedLayer.cornerRadius}" /></label>
                    <label class="vd-field"><span>Opacity</span><input class="vd-inp" type="number" step="0.05" min="0" max="1" data-vd-prop="opacity" value="${selectedLayer.opacity}" /></label>
                    <label class="vd-field"><span>Stroke W</span><input class="vd-inp" type="number" min="0" max="12" data-vd-prop="strokeWeight" value="${selectedLayer.strokeWeight}" /></label>
                  </div>
                  ${
                    selectedLayer.layerKind === 'FRAME' || selectedLayer.layerKind === 'COMPONENT'
                      ? `<label class="vd-field"><span>Elevation / Effect</span>
                           <select class="vd-inp" data-vd-prop="shadowElevation">
                             ${(['none', 'sm', 'md', 'lg', 'glass'] as const)
                               .map((e) => {
                                 const curElev =
                                   selectedNode.kind === 'design_frame'
                                     ? (selectedNode as DesignFrameNode).shadowElevation
                                     : selectedNode.designMeta?.shadowElevation || 'none';
                                 return `<option value="${e}"${curElev === e ? ' selected' : ''}>${e}</option>`;
                               })
                               .join('')}
                           </select>
                         </label>`
                      : ''
                  }

                  <div class="vd-section-lbl">ALIGN SELECTED</div>
                  <div class="vd-align-row">
                    <button type="button" class="vd-btn" data-vd-align="left" title="Align Left">⫷</button>
                    <button type="button" class="vd-btn" data-vd-align="centerH" title="Align Center H">⫿</button>
                    <button type="button" class="vd-btn" data-vd-align="right" title="Align Right">⫸</button>
                    <button type="button" class="vd-btn" data-vd-align="top" title="Align Top">⊤</button>
                    <button type="button" class="vd-btn" data-vd-align="centerV" title="Align Middle V">┼</button>
                    <button type="button" class="vd-btn" data-vd-align="bottom" title="Align Bottom">⊥</button>
                  </div>

                  <div style="display:flex;gap:6px;margin-top:10px">
                    ${
                      callbacks.openSubProgram && ['design_frame', 'design_component', 'design_text', 'design_instance', 'design_page'].includes(selectedNode.kind)
                        ? `<button type="button" class="vd-btn" style="flex:1" id="vdOpenAtomsBtn">↗ Atomic Internals</button>`
                        : ''
                    }
                    <button type="button" class="vd-btn vd-btn-danger" id="vdDeleteLayerBtn">Delete</button>
                  </div>
                </div>`
              : `<div class="vd-empty-hint" style="padding:14px">Select any layer in the artboard or Layer Tree to edit its geometry, Auto-Layout, fills, typography, and effects bidirectionally.</div>`
          }
        </aside>
      </div>
    </div>
  `;

  // Wire Single-Row Reusable Command Bar (Tools, + Insert, Grid/Guides, Zoom/Mode, Audit, AI, Export, Split & Overflow)
  wireCommandBar(host, designCommandBarSpec);

  // Wire Mobile/Narrow Overlay Drawer Backdrop & Close Buttons
  host.querySelector('#vdDrawerBackdrop')?.addEventListener('click', () => {
    vpState.showLayersRail = false;
    vpState.showPropsRail = false;
    renderDesignCanvasStage(state, callbacks);
  });
  host.querySelectorAll<HTMLButtonElement>('[data-vd-close-rail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.vdCloseRail === 'layers') vpState.showLayersRail = false;
      else vpState.showPropsRail = false;
      renderDesignCanvasStage(state, callbacks);
    });
  });

  // Wire Free Pan & Cursor-Anchored Zoom Camera Controls
  const viewportEl = host.querySelector<HTMLElement>('#vdViewport');
  const stageWorldEl = host.querySelector<HTMLElement>('#vdStageWorld');

  host.querySelector('#vdHudZoomOutBtn')?.addEventListener('click', () => zoomDesignAtCenter(viewportEl, 1 / 1.18));
  host.querySelector('#vdHudZoomInBtn')?.addEventListener('click', () => zoomDesignAtCenter(viewportEl, 1.18));
  host.querySelector('#vdHudZoomResetBtn')?.addEventListener('click', () => resetDesignZoom100(viewportEl, scene.rootLayers));
  host.querySelector('#vdHud100Btn')?.addEventListener('click', () => resetDesignZoom100(viewportEl, scene.rootLayers));
  host.querySelector('#vdHudFitBtn')?.addEventListener('click', () => fitDesignCanvasToContent(viewportEl, scene.rootLayers));

  if (viewportEl) {
    // 1. Smart Wheel Zoom (Cursor-Anchored) + Trackpad 2D Pan + Shift/Alt+Wheel Pan
    viewportEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const action = classifyWheelAction(e, 1.12);
        if (action.kind === 'zoom') {
          zoomDesignAtPoint(viewportEl, vpState.zoom * action.factor, e.clientX, e.clientY);
        } else {
          vpState.panX += action.dx;
          vpState.panY += action.dy;
          applyDesignCameraDom(host);
        }
      },
      { passive: false }
    );

    // 1b. Universal Capture-Phase Pan (Middle-Mouse Anywhere, Space+Drag, Alt+Drag, Right-Drag >= 5px)
    attachUniversalPanGestures(viewportEl, {
      isSpaceHeld: () => vpState.spaceHeld,
      onPanBy: (dx, dy) => {
        vpState.panX += dx;
        vpState.panY += dy;
        applyDesignCameraDom(host);
      }
    });

    // 2. Pointer Free Pan (Empty Canvas Drag, Middle-Mouse Anywhere, Hand Tool, Space+Drag) + Two-Finger Touch Pinch-Zoom
    const activeTouchPts = new Map<number, { x: number; y: number }>();
    let pinchLastDist = 0;
    let pinchLastMid: { x: number; y: number } | null = null;

    viewportEl.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('#vdCamHud, #vdAiFloatingBar')) return;

      if (e.pointerType === 'touch') {
        activeTouchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchPts.size === 2) {
          const [a, b] = [...activeTouchPts.values()];
          pinchLastDist = Math.hypot(b.x - a.x, b.y - a.y);
          pinchLastMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          return;
        }
      }

      const isMiddle = e.button === 1;
      const isPanTool = vpState.tool === 'pan' || vpState.spaceHeld;
      const isEmptyBg = e.button === 0 && (e.target === viewportEl || e.target === stageWorldEl || (e.target as HTMLElement).id === 'vdGuidesOverlay');
      if (!isMiddle && !isPanTool && !isEmptyBg) return;

      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const origPanX = vpState.panX;
      const origPanY = vpState.panY;
      let dragged = false;
      viewportEl.classList.add('panning');
      try {
        viewportEl.setPointerCapture(e.pointerId);
      } catch {
        /* ignore synthetic pointer events */
      }

      const onMove = (me: PointerEvent) => {
        if (me.pointerType === 'touch' && activeTouchPts.has(me.pointerId)) {
          activeTouchPts.set(me.pointerId, { x: me.clientX, y: me.clientY });
          if (activeTouchPts.size === 2) {
            const [a, b] = [...activeTouchPts.values()];
            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            if (pinchLastMid) {
              vpState.panX += mid.x - pinchLastMid.x;
              vpState.panY += mid.y - pinchLastMid.y;
            }
            if (pinchLastDist > 8 && dist > 8) {
              zoomDesignAtPoint(viewportEl, vpState.zoom * (dist / pinchLastDist), mid.x, mid.y);
            }
            pinchLastDist = dist;
            pinchLastMid = mid;
            return;
          }
        }
        const dx = me.clientX - startX;
        const dy = me.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) >= 2) dragged = true;
        vpState.panX = origPanX + dx;
        vpState.panY = origPanY + dy;
        applyDesignCameraDom(host);
      };

      const onUp = (ue: PointerEvent) => {
        activeTouchPts.delete(ue.pointerId);
        if (activeTouchPts.size < 2) {
          pinchLastDist = 0;
          pinchLastMid = null;
        }
        viewportEl.classList.remove('panning');
        try {
          viewportEl.releasePointerCapture(ue.pointerId);
        } catch {
          /* ignore */
        }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    // Empty Canvas Right-Click Context Menu
    viewportEl.addEventListener('contextmenu', (e) => {
      if ((e.target as HTMLElement).closest('[data-vd-layer]')) return;
      e.preventDefault();
      openDesignCanvasContextMenu(e.clientX, e.clientY, state, callbacks, scene);
    });

    // 3. Native HTML5 Drag-and-Drop Fallback (Sub-Palette buttons & external HTML5 drags)
    let html5HighlightEl: HTMLElement | null = null;
    let html5Plan: DesignDropSlotPlan | null = null;
    const clearHtml5Highlight = () => {
      viewportEl.classList.remove('vd-drop-invalid', 'studio-dnd-surface-active');
      if (html5HighlightEl) {
        html5HighlightEl.classList.remove('vd-drop-target', 'studio-dnd-target-paint');
        html5HighlightEl = null;
      }
      html5Plan = null;
      clearDesignGuidesOverlay();
    };
    viewportEl.addEventListener('dragover', (e) => {
      const hasKind = e.dataTransfer?.types.includes('application/x-leanui-node-kind');
      if (!hasKind) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      clearHtml5Highlight();
      html5Plan = previewDesignDropSlotAtClient(state, e.clientX, e.clientY);
      if (html5Plan.targetContainerId) {
        const containerEl = host.querySelector<HTMLElement>(`[data-vd-layer="${html5Plan.targetContainerId}"]`);
        if (containerEl) {
          html5HighlightEl = containerEl;
          containerEl.classList.add('vd-drop-target');
        }
      } else {
        viewportEl.classList.add('studio-dnd-surface-active');
      }
    });
    viewportEl.addEventListener('dragleave', (e) => {
      if (!viewportEl.contains(e.relatedTarget as Node | null)) clearHtml5Highlight();
    });
    viewportEl.addEventListener('drop', (e) => {
      const planSnap = html5Plan;
      clearHtml5Highlight();
      const rawKind = e.dataTransfer?.getData('application/x-leanui-node-kind') as NodeKind | undefined;
      if (!rawKind) return;
      e.preventDefault();
      dropPaletteNodeOntoDesignStage(state, callbacks, {
        kind: rawKind,
        clientX: e.clientX,
        clientY: e.clientY,
        targetLayerNodeId: planSnap?.targetContainerId || null,
        insertIndex: planSnap?.insertIndex,
        dockZone: planSnap?.dockZone
      });
    });

    // Auto-Fit artboards smoothly on first load of a new graph
    if (vpState.needsAutoFit) {
      vpState.needsAutoFit = false;
      requestAnimationFrame(() => fitDesignCanvasToContent(viewportEl, scene.rootLayers));
    }
  }
  host.querySelector('#vdCloseAuditBtn')?.addEventListener('click', () => {
    vpState.showAuditPopover = false;
    renderDesignCanvasStage(state, callbacks);
  });
  host.querySelector('#vdAutoFixBtn')?.addEventListener('click', runAutoFix);
  host.querySelector('#vdCloseAiBtn')?.addEventListener('click', () => {
    vpState.showAiPrompt = false;
    renderDesignCanvasStage(state, callbacks);
  });
  host.querySelector('#vdPropGraphBtn')?.addEventListener('click', () => callbacks.setStageMode('graph'));

  // Wire Heuristic Design Architect Prompt Bar
  const promptInput = host.querySelector<HTMLInputElement>('#vdPromptInput');
  const runPromptGen = (text: string) => {
    const q = text.trim();
    if (!q) return;
    vpState.promptText = q;
    pushHistory(state);
    const res = generateDesignGraphFromPrompt(q);
    state.appTitle = res.graph.title;
    state.nodes = res.graph.nodes;
    state.edges = res.graph.edges;
    state.selectedNodeIds.clear();
    if (state.nodes[0]) state.selectedNodeIds.add(state.nodes[0].id);
    vpState.activeMode = res.theme;
    vpState.needsAutoFit = true;
    callbacks.refreshAll({ rebuildPreview: true });
    renderDesignCanvasStage(state, callbacks);
    callbacks.showToast?.(`⚡ ${res.summary}`, 'ok');
  };
  promptInput?.addEventListener('input', () => {
    vpState.promptText = promptInput.value;
  });
  promptInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runPromptGen(promptInput.value);
  });
  host.querySelector('#vdGenerateBtn')?.addEventListener('click', () => runPromptGen(promptInput?.value || 'SaaS Analytics Dashboard'));
  host.querySelectorAll<HTMLButtonElement>('[data-vd-quickgen]').forEach((btn) => {
    btn.addEventListener('click', () => runPromptGen(btn.dataset.vdQuickgen || 'SaaS Analytics Dashboard'));
  });

  // Wire Layer Tree & Variable Selection + Right-Click Context Menus
  host.querySelectorAll<HTMLElement>('[data-vd-select]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.dataset.vdSelect;
      if (!id) return;
      if (!(e as MouseEvent).shiftKey) state.selectedNodeIds.clear();
      state.selectedNodeIds.add(id);
      callbacks.refreshAll({ rebuildPreview: false });
      renderDesignCanvasStage(state, callbacks);
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.vdSelect;
      if (!id) return;
      if (el.closest('.vd-vars-list')) {
        openDesignVariableContextMenu(e.clientX, e.clientY, state, callbacks, scene, id);
      } else {
        openDesignLayerContextMenu(e.clientX, e.clientY, state, callbacks, scene, id);
      }
    });
  });

  // Wire Direct Manipulation: Container/Panel-Aware In-Designer DnD (Reorder, Reparent, Drop Slots, Panel Guides & Control Snap Guides)
  host.querySelectorAll<HTMLElement>('[data-vd-layer]').forEach((el) => {
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const id = el.dataset.vdLayer;
      if (id) openDesignLayerContextMenu(e.clientX, e.clientY, state, callbacks, scene, id);
    });

    el.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      if (vpState.tool === 'pan' || vpState.spaceHeld || e.button === 1) return;
      if ((e.target as HTMLElement).dataset.vdResize) return;
      e.stopPropagation();
      const id = el.dataset.vdLayer!;
      if (!e.shiftKey && !state.selectedNodeIds.has(id)) {
        state.selectedNodeIds.clear();
      }
      state.selectedNodeIds.add(id);
      const layer = scene.flatLayers.find((l) => l.sourceNodeId === id);
      if (!layer) return;

      const origParent = layer.parentId ? scene.flatLayers.find((l) => l.id === layer.parentId) || null : null;
      const startInAutoLayout = Boolean(
        origParent && (origParent.layoutMode === 'HORIZONTAL' || origParent.layoutMode === 'VERTICAL' || origParent.sourceNodeKind === 'dock_layout' || origParent.sourceNodeKind === 'grid' || origParent.sourceNodeKind === 'split_view')
      );

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const origX = layer.x;
      const origY = layer.y;
      const origAbsX = layer.absX;
      const origAbsY = layer.absY;
      let moved = false;
      let activeDropPlan: DesignDropSlotPlan | null = null;
      let highlightedContainerEl: HTMLElement | null = null;

      const clearContainerHL = () => {
        if (highlightedContainerEl) {
          highlightedContainerEl.classList.remove('vd-drop-target');
          highlightedContainerEl = null;
        }
      };

      const onMove = (me: PointerEvent) => {
        const dx = (me.clientX - startClientX) / vpState.zoom;
        const dy = (me.clientY - startClientY) / vpState.zoom;
        if (!moved && Math.hypot(dx, dy) < 4) return;
        if (!moved) {
          pushHistory(state);
          moved = true;
          el.classList.add('vd-dragging-source');
        }

        const worldPtr = designClientToWorld(me.clientX, me.clientY);
        const grid = vpState.showGrid ? 8 : 1;

        // Evaluate container/panel-aware drop slot live under pointer!
        const plan = computeDesignDropSlot(scene, worldPtr.x, worldPtr.y, {
          draggedNodeId: id,
          previewWidth: layer.width,
          previewHeight: layer.height,
          gridStep: grid
        });

        clearContainerHL();

        const isReparentingOrFlow =
          startInAutoLayout ||
          plan.targetContainerId !== (origParent?.sourceNodeId ?? null) ||
          plan.targetLayoutMode === 'HORIZONTAL' ||
          plan.targetLayoutMode === 'VERTICAL' ||
          plan.panelSubtype === 'dock_panel' ||
          plan.panelSubtype === 'grid_panel' ||
          plan.panelSubtype === 'split_panel';

        if (isReparentingOrFlow) {
          activeDropPlan = plan;
          if (plan.targetContainerId) {
            const cEl = host.querySelector<HTMLElement>(`[data-vd-layer="${plan.targetContainerId}"]`);
            if (cEl) {
              highlightedContainerEl = cEl;
              cEl.classList.add('vd-drop-target');
            }
          }
          renderLiveGuidesDom({
            panelGuides: plan.panelGuides,
            controlGuides: plan.controlGuides,
            dropPlan: plan
          });
        } else {
          // Pure absolute move within same absolute container or root canvas: live Control Alignment & Spacing Guides!
          activeDropPlan = null;
          const peers = origParent ? origParent.children : scene.rootLayers;
          const snapRes = computeControlSnapGuides(
            { x: origAbsX + dx, y: origAbsY + dy, width: layer.width, height: layer.height },
            peers,
            {
              excludeId: id,
              gridStep: grid,
              parentBounds: origParent
                ? { x: origParent.absX, y: origParent.absY, width: origParent.width, height: origParent.height }
                : null
            }
          );
          const nextLocalX = origParent ? Math.round(snapRes.snappedX - origParent.absX) : snapRes.snappedX;
          const nextLocalY = origParent ? Math.round(snapRes.snappedY - origParent.absY) : snapRes.snappedY;
          el.style.left = `${nextLocalX}px`;
          el.style.top = `${nextLocalY}px`;
          applyDesignLayerPatch(graph, id, { designX: nextLocalX, designY: nextLocalY });
          renderLiveGuidesDom({
            panelGuides: origParent ? computePanelHelperGuides(origParent) : [],
            controlGuides: snapRes.guides,
            dropPlan: null
          });
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        el.classList.remove('vd-dragging-source');
        clearContainerHL();
        clearDesignGuidesOverlay();
        if (moved && activeDropPlan) {
          const res = reparentOrReorderDesignLayer(graph, id, activeDropPlan);
          state.edges = graph.edges;
          if (res.ok && res.changed) {
            callbacks.showToast?.(`📐 ${res.summary}`, 'ok');
          }
        }
        callbacks.refreshAll({ rebuildPreview: moved });
        renderDesignCanvasStage(state, callbacks);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });

    el.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const id = el.dataset.vdLayer!;
      const node = state.nodes.find((n) => n.id === id);
      if (node && (node.kind === 'design_text' || node.kind === 'design_instance')) {
        const cur = node.kind === 'design_text' ? node.characters : node.textOverride || node.instanceName;
        const next = window.prompt('Edit layer text (synced live to SpecGraph):', cur);
        if (next !== null) {
          pushHistory(state);
          applyDesignLayerPatch(graph, id, { characters: next });
          callbacks.refreshAll({ rebuildPreview: true });
          renderDesignCanvasStage(state, callbacks);
        }
      }
    });
  });

  // Wire Layout-Aware Smart 8-Handle Resize (Auto-Layout Flow Child Fill / Container Hug / Absolute + Shift Ratio + Alt Center + Control Guides)
  host.querySelectorAll<HTMLElement>('[data-vd-resize]').forEach((handle) => {
    handle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const dir = handle.dataset.vdResize!;
      const id = handle.dataset.vdNode!;
      const layer = scene.flatLayers.find((l) => l.sourceNodeId === id);
      if (!layer) return;
      pushHistory(state);
      const sx = e.clientX;
      const sy = e.clientY;
      const origRect = {
        x: layer.x,
        y: layer.y,
        absX: layer.absX,
        absY: layer.absY,
        width: layer.width,
        height: layer.height
      };
      const snap = vpState.showGrid ? 4 : 1;
      let lastRes: ReturnType<typeof computeSmartResize> | null = null;

      const onMove = (me: PointerEvent) => {
        const dx = (me.clientX - sx) / vpState.zoom;
        const dy = (me.clientY - sy) / vpState.zoom;
        const res = computeSmartResize(scene, id, dir, dx, dy, {
          origRect,
          gridStep: snap,
          shiftLockAspect: me.shiftKey,
          altFromCenter: me.altKey
        });
        lastRes = res;

        const box = host.querySelector<HTMLElement>(`[data-vd-layer="${id}"]`);
        if (box) {
          if (res.mode !== 'layout_child') {
            box.style.left = `${res.x}px`;
            box.style.top = `${res.y}px`;
          }
          box.style.width = `${res.width}px`;
          box.style.height = `${res.height}px`;
          const pill = box.querySelector<HTMLElement>('.vd-size-pill');
          if (pill) pill.textContent = res.badgeText;
        }
        renderLiveGuidesDom({
          panelGuides: res.panelGuides,
          controlGuides: res.guides,
          dropPlan: null
        });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        clearDesignGuidesOverlay();
        if (lastRes) {
          if (lastRes.mode === 'layout_child') {
            applyDesignLayerPatch(graph, id, { width: lastRes.width, height: lastRes.height });
          } else {
            applyDesignLayerPatch(graph, id, {
              designX: lastRes.x,
              designY: lastRes.y,
              width: lastRes.width,
              height: lastRes.height
            });
          }
        }
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  });

  // Wire Right Design Property Inputs (Bidirectional Write-Back)
  if (selectedId) {
    host.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-vd-prop]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const key = inp.dataset.vdProp!;
        const val = inp.value;
        pushHistory(state);
        if (['designX', 'designY', 'width', 'height', 'itemSpacing', 'cornerRadius', 'fontSize', 'fontWeight', 'strokeWeight'].includes(key)) {
          applyDesignLayerPatch(graph, selectedId, { [key]: Number(val) });
        } else if (key === 'opacity') {
          applyDesignLayerPatch(graph, selectedId, { opacity: Number(val) });
        } else if (key === 'paddingTop') {
          const p = Number(val);
          applyDesignLayerPatch(graph, selectedId, { paddingTop: p, paddingBottom: p });
        } else if (key === 'paddingLeft') {
          const p = Number(val);
          applyDesignLayerPatch(graph, selectedId, { paddingLeft: p, paddingRight: p });
        } else {
          applyDesignLayerPatch(graph, selectedId, { [key]: val });
        }
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-vd-align]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ids = state.selectedNodeIds.size >= 2 ? [...state.selectedNodeIds] : scene.rootLayers.map((r) => r.sourceNodeId);
        pushHistory(state);
        alignDesignNodes(graph, ids, btn.dataset.vdAlign as 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom');
        callbacks.refreshAll({ rebuildPreview: true });
        renderDesignCanvasStage(state, callbacks);
      });
    });

    host.querySelector('#vdOpenAtomsBtn')?.addEventListener('click', () => {
      callbacks.openSubProgram?.(selectedId);
    });
    const doDeleteSelected = () => {
      deleteSelectedDesignItems(state, callbacks, {
        nodeIds: state.selectedNodeIds.size > 0 ? [...state.selectedNodeIds] : [selectedId]
      });
    };
    host.querySelector('#vdDeleteLayerBtn')?.addEventListener('click', doDeleteSelected);
    host.querySelector('#vdPropDeleteQuickBtn')?.addEventListener('click', doDeleteSelected);
  }

  // Paint live Visual Diff Overlays on Design Artboard & Layers Tree when active
  applyDesignDiffHighlights(state);
}
