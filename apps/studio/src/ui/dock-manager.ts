import { escapeHtml } from '@leanui/core';
import { positionFloatingMenu } from './context-menu.js';
import { getRequiredEl } from './dom.js';
import { renderDockPanelIcon, renderIcon } from './icons.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';
import {
  animateTabFlip,
  announceTabStatus,
  attachTabStripControls,
  captureTabRects,
  computeHorizontalInsertSlot,
  createEdgeAutoScroller,
  scrollTabIntoView
} from './tab-strip.js';

export type DockZoneId = 'left' | 'right' | 'bottom' | 'centerSplit';
export type DockPanelId =
  | 'explorer'
  | 'palette'
  | 'inspector'
  | 'preview'
  | 'code'
  | 'monitor'
  | 'debug'
  | 'proofs'
  | 'console'
  | 'terminal'
  | 'mcp'
  | 'scm'
  | 'navigate'
  | 'profiler';
export type DockPresetKey = 'ide' | 'graph' | 'design' | 'architecture';

export type DockSplitDirection = 'vertical' | 'horizontal' | 'grid';

interface DockZoneState {
  panels: DockPanelId[];
  active: DockPanelId | null;
  secondaryActive: DockPanelId | null;
  visiblePanels?: DockPanelId[]; // Supports 1..4 simultaneous split tool panels in any dock zone!
  paneWeights?: number[];
  splitDirection?: DockSplitDirection;
  splitRatio: number; // 0.2..0.8 share for primary pane when split
  collapsed: boolean;
  size: number;
}

export interface FloatingPanelState {
  panelId: DockPanelId;
  x: number;
  y: number;
  width: number;
  height: number;
  returnZone: DockZoneId;
  zIndex?: number;
}

export interface DockLayoutState {
  preset: DockPresetKey;
  zones: Record<DockZoneId, DockZoneState>;
  floating: FloatingPanelState[];
}

type DropAction =
  | { kind: 'tab-insert'; zoneId: DockZoneId; insertIndex: number; caretRect: { x: number; y: number; h: number }; label: string; isNoOp?: boolean }
  | { kind: 'zone-merge'; zoneId: DockZoneId; previewRect: DOMRect; label: string }
  | { kind: 'zone-split-first'; zoneId: DockZoneId; previewRect: DOMRect; label: string }
  | { kind: 'zone-split-second'; zoneId: DockZoneId; previewRect: DOMRect; label: string }
  | { kind: 'float'; x: number; y: number; label: string };

const ALL_ZONES: DockZoneId[] = ['left', 'right', 'bottom', 'centerSplit'];

const PANEL_META: Record<DockPanelId, { label: string; short: string; icon: string; elId: string }> = {
  explorer: { label: 'Solution', short: 'Sln', icon: '⊞', elId: 'panel-explorer' },
  palette: { label: 'Palette', short: 'Add', icon: '◈', elId: 'panel-palette' },
  inspector: { label: 'Inspector', short: 'Props', icon: '⚙', elId: 'panel-inspector' },
  preview: { label: 'Preview', short: 'UI', icon: '▶', elId: 'panel-preview' },
  code: { label: 'Code', short: 'Code', icon: '</>', elId: 'panel-code' },
  monitor: { label: 'Timeline', short: 'Trace', icon: '⏱', elId: 'panel-monitor' },
  debug: { label: 'Debug', short: 'Dbg', icon: '⌖', elId: 'panel-debug' },
  proofs: { label: 'Proofs', short: 'Proof', icon: '✓', elId: 'panel-proofs' },
  console: { label: 'Console', short: 'Log', icon: '▤', elId: 'panel-console' },
  terminal: { label: 'Terminal', short: 'Term', icon: '>_', elId: 'panel-terminal' },
  mcp: { label: 'Agent', short: 'Agent', icon: '🤖', elId: 'panel-mcp' },
  scm: { label: 'Changes', short: 'Git', icon: '⎇', elId: 'panel-scm' },
  navigate: { label: 'Symbols', short: 'Find', icon: '⑂', elId: 'panel-navigate' },
  profiler: { label: 'Instruments', short: 'Prof', icon: '📊', elId: 'panel-profiler' }
};

const ZONE_LABELS: Record<DockZoneId, string> = {
  left: 'Left Dock',
  right: 'Right Dock',
  bottom: 'Bottom Dock',
  centerSplit: 'Center Split'
};

const STORAGE_KEY = 'leanui_dock_layout_v13';
const CUSTOM_LAYOUT_STORAGE_KEY = 'leanui_custom_dock_layout_v1';
const MAX_ZONE_SPLIT_PANES = 4;

export function getPresetLayout(preset: DockPresetKey): DockLayoutState {
  switch (preset) {
    case 'graph':
      return {
        preset: 'graph',
        zones: {
          left: { panels: ['palette', 'explorer', 'navigate', 'inspector', 'scm'], active: 'palette', secondaryActive: null, splitRatio: 0.52, collapsed: false, size: 224 },
          right: { panels: ['preview', 'code', 'mcp', 'monitor', 'proofs'], active: 'preview', secondaryActive: null, splitRatio: 0.52, collapsed: true, size: 300 },
          bottom: { panels: ['console', 'terminal', 'debug', 'profiler'], active: 'console', secondaryActive: null, splitRatio: 0.55, collapsed: true, size: 112 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 340 }
        },
        floating: []
      };
    case 'design':
      return {
        preset: 'design',
        zones: {
          left: { panels: ['palette', 'explorer', 'navigate', 'inspector', 'scm'], active: 'palette', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 220 },
          right: { panels: ['preview', 'code', 'mcp', 'monitor', 'proofs'], active: 'preview', secondaryActive: null, splitRatio: 0.52, collapsed: true, size: 300 },
          bottom: { panels: ['console', 'terminal', 'debug', 'profiler'], active: 'console', secondaryActive: null, splitRatio: 0.52, collapsed: true, size: 108 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 340 }
        },
        floating: []
      };
    case 'architecture':
      return {
        preset: 'architecture',
        zones: {
          left: { panels: ['explorer', 'navigate', 'palette', 'inspector', 'scm'], active: 'explorer', secondaryActive: null, splitRatio: 0.54, collapsed: false, size: 232 },
          right: { panels: ['proofs', 'code', 'mcp'], active: 'proofs', secondaryActive: 'code', splitRatio: 0.48, collapsed: false, size: 360 },
          bottom: { panels: ['debug', 'profiler', 'terminal', 'monitor', 'console'], active: 'debug', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 132 },
          centerSplit: { panels: ['preview'], active: 'preview', secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 340 }
        },
        floating: []
      };
    case 'ide':
    default:
      return {
        preset: 'ide',
        zones: {
          left: { panels: ['palette', 'explorer', 'navigate', 'inspector', 'scm'], active: 'palette', secondaryActive: null, splitRatio: 0.54, collapsed: false, size: 224 },
          right: { panels: ['preview', 'code', 'mcp', 'monitor', 'proofs'], active: 'preview', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 292 },
          bottom: { panels: ['console', 'terminal', 'debug', 'profiler'], active: 'console', secondaryActive: null, splitRatio: 0.54, collapsed: false, size: 108 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 340 }
        },
        floating: []
      };
  }
}

export class DockManager {
  public layout: DockLayoutState;
  private onLayoutChange: () => void;
  private preMaximizeSnapshot: Record<DockZoneId, boolean> | null = null;
  private maximizedZone: { zoneId: DockZoneId; prev: Record<DockZoneId, boolean> } | null = null;
  private topFloatZ = 70;
  private lastViewportTier: 'mobile' | 'tablet' | 'desktop' =
    typeof window !== 'undefined'
      ? window.innerWidth <= 900
        ? 'mobile'
        : window.innerWidth <= 1180
          ? 'tablet'
          : 'desktop'
      : 'desktop';

  // Pointer-driven Drag & Drop Live Visual Overlays
  private dragGhostEl: HTMLDivElement;
  private dropPreviewEl: HTMLDivElement;
  private tabCaretEl: HTMLDivElement;
  private compassEl: HTMLDivElement;
  private tabContextMenuEl: HTMLDivElement;
  private tabOverflowMenuEl: HTMLDivElement;
  private zoneTabScrollLeft = new Map<DockZoneId, number>();
  private zoneTabCleanups = new Map<DockZoneId, () => void>();
  private revealNextActive = new Set<DockZoneId>();
  private suppressClickUntil = 0;
  private activeDrag: {
    panelId: DockPanelId;
    sourceZone: DockZoneId | 'floating';
    fromFloating?: FloatingPanelState;
    draggedTabEl?: HTMLElement | null;
    lastPointer: { x: number; y: number };
    currentAction: DropAction | null;
    hoveredZone: DockZoneId | null;
  } | null = null;

  constructor(onLayoutChange: () => void) {
    this.onLayoutChange = onLayoutChange;
    this.layout = this.loadSavedLayout();
    this.ensureAllPanelsPresent();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        const tier: 'mobile' | 'tablet' | 'desktop' =
          window.innerWidth <= 900 ? 'mobile' : window.innerWidth <= 1180 ? 'tablet' : 'desktop';
        if (tier !== this.lastViewportTier) {
          this.lastViewportTier = tier;
          this.apply();
        }
      });
    }

    // Create global 60fps pointer docking overlay layer
    this.dragGhostEl = document.createElement('div');
    this.dragGhostEl.className = 'dock-drag-ghost';
    this.dragGhostEl.hidden = true;
    document.body.appendChild(this.dragGhostEl);

    this.dropPreviewEl = document.createElement('div');
    this.dropPreviewEl.className = 'dock-drop-preview';
    this.dropPreviewEl.hidden = true;
    document.body.appendChild(this.dropPreviewEl);

    this.tabCaretEl = document.createElement('div');
    this.tabCaretEl.className = 'dock-tab-caret';
    this.tabCaretEl.hidden = true;
    document.body.appendChild(this.tabCaretEl);

    this.compassEl = document.createElement('div');
    this.compassEl.className = 'dock-compass';
    this.compassEl.hidden = true;
    this.compassEl.innerHTML = `
      <div class="dock-compass-node c-top" data-compass="top" title="Split Top">↑</div>
      <div class="dock-compass-mid">
        <div class="dock-compass-node c-left" data-compass="left" title="Split Left">←</div>
        <div class="dock-compass-node c-center" data-compass="center" title="Merge as Tab">●</div>
        <div class="dock-compass-node c-right" data-compass="right" title="Split Right">→</div>
      </div>
      <div class="dock-compass-node c-bottom" data-compass="bottom" title="Split Bottom">↓</div>
    `;
    document.body.appendChild(this.compassEl);

    this.tabContextMenuEl = document.createElement('div');
    this.tabContextMenuEl.className = 'dock-tab-ctx-menu';
    this.tabContextMenuEl.hidden = true;
    document.body.appendChild(this.tabContextMenuEl);

    this.tabOverflowMenuEl = document.createElement('div');
    this.tabOverflowMenuEl.className = 'dock-tab-ctx-menu dock-tab-overflow-menu';
    this.tabOverflowMenuEl.setAttribute('role', 'menu');
    this.tabOverflowMenuEl.hidden = true;
    document.body.appendChild(this.tabOverflowMenuEl);

    document.addEventListener('pointerdown', (e) => {
      const target = e.target as Node;
      if (!this.tabContextMenuEl.hidden && !this.tabContextMenuEl.contains(target)) {
        this.tabContextMenuEl.hidden = true;
      }
      if (
        !this.tabOverflowMenuEl.hidden &&
        !this.tabOverflowMenuEl.contains(target) &&
        !(target instanceof HTMLElement && target.closest('[data-tab-overflow]'))
      ) {
        this.tabOverflowMenuEl.hidden = true;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!this.tabContextMenuEl.hidden) this.tabContextMenuEl.hidden = true;
        if (!this.tabOverflowMenuEl.hidden) this.tabOverflowMenuEl.hidden = true;
      }
    });

    this.initSplitters();
    this.apply();
  }

  private loadSavedLayout(): DockLayoutState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DockLayoutState>;
        const def = getPresetLayout(parsed.preset || 'ide');
        if (parsed.zones?.left && parsed.zones?.right && parsed.zones?.bottom) {
          return {
            preset: parsed.preset || 'ide',
            zones: {
              left: { ...def.zones.left, ...parsed.zones.left },
              right: { ...def.zones.right, ...parsed.zones.right },
              bottom: { ...def.zones.bottom, ...parsed.zones.bottom },
              centerSplit: { ...def.zones.centerSplit, ...(parsed.zones.centerSplit || {}) }
            },
            floating: Array.isArray(parsed.floating) ? parsed.floating : []
          };
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return getPresetLayout('ide');
  }

  private ensureAllPanelsPresent(): void {
    const validIds = new Set(Object.keys(PANEL_META) as DockPanelId[]);
    const seen = new Set<DockPanelId>();

    this.layout.floating = (this.layout.floating ?? []).filter((f) => {
      if (!validIds.has(f.panelId) || seen.has(f.panelId)) return false;
      seen.add(f.panelId);
      return true;
    });

    for (const zId of ALL_ZONES) {
      const z = this.layout.zones[zId];
      z.panels = (z.panels ?? []).filter((p) => {
        if (!validIds.has(p) || seen.has(p)) return false;
        seen.add(p);
        return true;
      });
      if (typeof z.splitRatio !== 'number' || Number.isNaN(z.splitRatio)) z.splitRatio = 0.52;
      if (z.active && !z.panels.includes(z.active)) z.active = z.panels[0] ?? null;
      if (!z.active && z.panels.length > 0) z.active = z.panels[0];
      if (z.secondaryActive && (!z.panels.includes(z.secondaryActive) || z.secondaryActive === z.active)) {
        z.secondaryActive = null;
      }
      this.normalizeZoneVisible(z, zId);
    }

    const fallbackZone: Record<DockPanelId, DockZoneId> = {
      explorer: 'left',
      palette: 'left',
      inspector: 'left',
      preview: 'right',
      monitor: 'right',
      debug: 'bottom',
      proofs: 'right',
      code: 'right',
      console: 'bottom',
      terminal: 'bottom',
      mcp: 'bottom',
      scm: 'left',
      navigate: 'left',
      profiler: 'bottom'
    };

    for (const pid of validIds) {
      if (!seen.has(pid)) {
        const z = this.layout.zones[fallbackZone[pid]];
        z.panels.push(pid);
        if (!z.active) z.active = pid;
        this.normalizeZoneVisible(z, fallbackZone[pid]);
      }
    }
  }

  private defaultSplitDirection(zoneId: DockZoneId): DockSplitDirection {
    return zoneId === 'bottom' ? 'horizontal' : 'vertical';
  }

  private normalizeZoneVisible(zone: DockZoneState, zoneId: DockZoneId): DockPanelId[] {
    if (!zone.splitDirection || !['vertical', 'horizontal', 'grid'].includes(zone.splitDirection)) {
      zone.splitDirection = this.defaultSplitDirection(zoneId);
    }
    const raw: DockPanelId[] = [];
    if (Array.isArray(zone.visiblePanels) && zone.visiblePanels.length > 0) {
      for (const p of zone.visiblePanels) {
        if (zone.panels.includes(p) && !raw.includes(p)) raw.push(p);
      }
    } else {
      if (zone.active && zone.panels.includes(zone.active) && !raw.includes(zone.active)) {
        raw.push(zone.active);
      }
      if (zone.secondaryActive && zone.panels.includes(zone.secondaryActive) && !raw.includes(zone.secondaryActive)) {
        raw.push(zone.secondaryActive);
      }
    }
    if (raw.length === 0 && zone.panels.length > 0) {
      raw.push(zone.panels[0]);
    }
    const clamped = raw.slice(0, MAX_ZONE_SPLIT_PANES);
    zone.visiblePanels = clamped;
    zone.active = clamped[0] ?? null;
    zone.secondaryActive = clamped[1] ?? null;

    if (!Array.isArray(zone.paneWeights) || zone.paneWeights.length !== clamped.length) {
      if (clamped.length === 2) {
        const r = Math.min(0.8, Math.max(0.2, zone.splitRatio || 0.52));
        zone.paneWeights = [r, 1 - r];
      } else {
        zone.paneWeights = clamped.map(() => 1);
      }
    }
    return clamped;
  }

  public exportLayoutSnapshot(): DockLayoutState {
    return JSON.parse(JSON.stringify(this.layout)) as DockLayoutState;
  }

  public applyLayoutSnapshot(snapshot: Partial<DockLayoutState> | null | undefined): void {
    if (!snapshot || !snapshot.zones) return;
    const validPreset: DockPresetKey =
      snapshot.preset && ['ide', 'graph', 'design', 'architecture'].includes(snapshot.preset)
        ? snapshot.preset
        : 'ide';
    const def = getPresetLayout(validPreset);
    const validPanelSet = new Set<DockPanelId>(Object.keys(PANEL_META) as DockPanelId[]);

    const sanitizeZone = (zoneId: DockZoneId): DockZoneState => {
      const incoming = snapshot.zones?.[zoneId];
      const base = def.zones[zoneId];
      if (!incoming) return { ...base };
      const panels = Array.isArray(incoming.panels)
        ? incoming.panels.filter((p): p is DockPanelId => validPanelSet.has(p as DockPanelId))
        : [...base.panels];
      const visiblePanels = Array.isArray(incoming.visiblePanels)
        ? incoming.visiblePanels.filter((p): p is DockPanelId => panels.includes(p as DockPanelId))
        : undefined;
      const active =
        incoming.active && panels.includes(incoming.active as DockPanelId)
          ? (incoming.active as DockPanelId)
          : panels[0] ?? null;
      const secondaryActive =
        incoming.secondaryActive && panels.includes(incoming.secondaryActive as DockPanelId) && incoming.secondaryActive !== active
          ? (incoming.secondaryActive as DockPanelId)
          : null;
      return {
        ...base,
        ...incoming,
        panels,
        active,
        secondaryActive,
        visiblePanels: visiblePanels && visiblePanels.length > 0 ? visiblePanels : undefined,
        splitRatio:
          typeof incoming.splitRatio === 'number' && Number.isFinite(incoming.splitRatio)
            ? Math.max(0.2, Math.min(0.8, incoming.splitRatio))
            : base.splitRatio,
        collapsed: typeof incoming.collapsed === 'boolean' ? incoming.collapsed : base.collapsed,
        size:
          typeof incoming.size === 'number' && Number.isFinite(incoming.size)
            ? Math.max(88, Math.min(720, incoming.size))
            : base.size
      };
    };

    const floating = Array.isArray(snapshot.floating)
      ? snapshot.floating
          .filter((f) => f && validPanelSet.has(f.panelId as DockPanelId))
          .map((f) => ({
            panelId: f.panelId,
            x: typeof f.x === 'number' && Number.isFinite(f.x) ? f.x : 120,
            y: typeof f.y === 'number' && Number.isFinite(f.y) ? f.y : 80,
            width: typeof f.width === 'number' && Number.isFinite(f.width) ? Math.max(240, f.width) : 380,
            height: typeof f.height === 'number' && Number.isFinite(f.height) ? Math.max(180, f.height) : 340,
            returnZone: ALL_ZONES.includes(f.returnZone) ? f.returnZone : 'right',
            zIndex: typeof f.zIndex === 'number' ? f.zIndex : undefined
          }))
      : [];

    this.preMaximizeSnapshot = null;
    this.maximizedZone = null;
    this.layout = {
      preset: validPreset,
      zones: {
        left: sanitizeZone('left'),
        right: sanitizeZone('right'),
        bottom: sanitizeZone('bottom'),
        centerSplit: sanitizeZone('centerSplit')
      },
      floating
    };
    this.ensureAllPanelsPresent();
    this.saveLayout();
    this.apply();
  }

  public hasCustomSavedLayout(): boolean {
    try {
      return Boolean(localStorage.getItem(CUSTOM_LAYOUT_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  public saveCustomWorkspaceLayout(): void {
    try {
      localStorage.setItem(CUSTOM_LAYOUT_STORAGE_KEY, JSON.stringify(this.layout));
    } catch {
      // ignore storage quota errors
    }
  }

  public restoreCustomWorkspaceLayout(): boolean {
    try {
      const raw = localStorage.getItem(CUSTOM_LAYOUT_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<DockLayoutState>;
      if (!parsed.zones?.left || !parsed.zones?.right || !parsed.zones?.bottom) return false;
      const def = getPresetLayout(parsed.preset || 'ide');
      this.layout = {
        preset: parsed.preset || 'ide',
        zones: {
          left: { ...def.zones.left, ...parsed.zones.left },
          right: { ...def.zones.right, ...parsed.zones.right },
          bottom: { ...def.zones.bottom, ...parsed.zones.bottom },
          centerSplit: { ...def.zones.centerSplit, ...(parsed.zones.centerSplit || {}) }
        },
        floating: Array.isArray(parsed.floating) ? parsed.floating : []
      };
      this.ensureAllPanelsPresent();
      this.saveLayout();
      this.apply();
      return true;
    } catch {
      return false;
    }
  }

  private saveLayout(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.layout));
    } catch {
      // Ignore quota errors
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('leanui:ide-state-dirty', { detail: { reason: 'dockLayout' } }));
    }
  }

  public applyPreset(preset: DockPresetKey): void {
    this.layout = getPresetLayout(preset);
    this.preMaximizeSnapshot = null;
    this.maximizedZone = null;
    this.saveLayout();
    this.apply();
  }

  public toggleMaximizeCenter(): boolean {
    this.maximizedZone = null;
    const allCollapsed = ALL_ZONES.every((z) => this.layout.zones[z].collapsed);
    if (!allCollapsed) {
      this.preMaximizeSnapshot = {
        left: this.layout.zones.left.collapsed,
        right: this.layout.zones.right.collapsed,
        bottom: this.layout.zones.bottom.collapsed,
        centerSplit: this.layout.zones.centerSplit.collapsed
      };
      for (const z of ALL_ZONES) this.layout.zones[z].collapsed = true;
      this.saveLayout();
      this.apply();
      return true;
    }
    if (this.preMaximizeSnapshot) {
      for (const z of ALL_ZONES) this.layout.zones[z].collapsed = this.preMaximizeSnapshot[z];
      this.preMaximizeSnapshot = null;
    } else {
      this.layout.zones.left.collapsed = false;
      this.layout.zones.right.collapsed = false;
      this.layout.zones.bottom.collapsed = false;
      this.layout.zones.centerSplit.collapsed = this.layout.zones.centerSplit.panels.length === 0;
    }
    this.saveLayout();
    this.apply();
    return false;
  }

  /** Double-click any dock tab bar to zoom/maximize that zone, double-click again to restore! */
  public toggleMaximizeZone(zoneId: DockZoneId): void {
    if (this.maximizedZone && this.maximizedZone.zoneId === zoneId) {
      for (const z of ALL_ZONES) {
        this.layout.zones[z].collapsed = this.maximizedZone.prev[z];
      }
      this.maximizedZone = null;
    } else {
      const prev: Record<DockZoneId, boolean> = {
        left: this.layout.zones.left.collapsed,
        right: this.layout.zones.right.collapsed,
        bottom: this.layout.zones.bottom.collapsed,
        centerSplit: this.layout.zones.centerSplit.collapsed
      };
      this.maximizedZone = { zoneId, prev };
      for (const z of ALL_ZONES) {
        this.layout.zones[z].collapsed = z !== zoneId;
      }
    }
    this.saveLayout();
    this.apply();
  }

  public toggleCenterSplit(preferredPanel?: DockPanelId): boolean {
    const cs = this.layout.zones.centerSplit;
    if (!cs.collapsed && cs.panels.length > 0) {
      const toReturn = [...cs.panels];
      toReturn.forEach((pid) => {
        this.removePanelEverywhere(pid);
        this.layout.zones.right.panels.push(pid);
        if (!this.layout.zones.right.active) this.layout.zones.right.active = pid;
      });
      cs.collapsed = true;
      cs.active = null;
      cs.secondaryActive = null;
      this.saveLayout();
      this.apply();
      return false;
    }
    const pickOrder: DockPanelId[] = preferredPanel
      ? [preferredPanel, 'code', 'preview', 'debug', 'monitor', 'proofs']
      : ['code', 'preview', 'debug', 'monitor', 'proofs'];
    const target = pickOrder.find((p) => p in PANEL_META) ?? 'code';
    this.movePanelToZone(target, 'centerSplit', false);
    return true;
  }

  public toggleZoneSplit(zoneId: DockZoneId): void {
    const zone = this.layout.zones[zoneId];
    const vis = this.normalizeZoneVisible(zone, zoneId);
    if (vis.length > 1) {
      zone.visiblePanels = zone.active ? [zone.active] : [];
      zone.secondaryActive = null;
      zone.paneWeights = zone.visiblePanels.map(() => 1);
    } else {
      let candidate = zone.panels.find((p) => !vis.includes(p)) ?? null;
      if (!candidate) {
        const donorOrder: DockPanelId[] = ['monitor', 'debug', 'inspector', 'proofs', 'code', 'mcp', 'palette', 'preview', 'console'];
        for (const pid of donorOrder) {
          if (!vis.includes(pid)) {
            this.removePanelEverywhere(pid);
            zone.panels.push(pid);
            candidate = pid;
            break;
          }
        }
      }
      if (candidate) {
        zone.visiblePanels = [...vis, candidate];
        zone.secondaryActive = candidate;
        zone.paneWeights = zone.visiblePanels.map(() => 1);
      }
      zone.collapsed = false;
    }
    this.saveLayout();
    this.apply();
  }

  public addPanelToZoneSplit(zoneId: DockZoneId, panelId: DockPanelId): void {
    const zone = this.layout.zones[zoneId];
    const vis = this.normalizeZoneVisible(zone, zoneId);
    if (!zone.panels.includes(panelId)) {
      this.removePanelEverywhere(panelId);
      zone.panels.push(panelId);
    }
    if (vis.includes(panelId)) {
      // Toggle off if already a split pane (keep at least 1 visible)
      if (vis.length > 1) {
        this.removePanelFromZoneSplit(zoneId, panelId);
      }
      return;
    }
    const nextVis = [...vis, panelId].slice(0, MAX_ZONE_SPLIT_PANES);
    zone.visiblePanels = nextVis;
    zone.active = nextVis[0] ?? null;
    zone.secondaryActive = nextVis[1] ?? null;
    zone.paneWeights = nextVis.map(() => 1);
    zone.collapsed = false;
    this.saveLayout();
    this.apply();
  }

  public removePanelFromZoneSplit(zoneId: DockZoneId, panelId: DockPanelId): void {
    const zone = this.layout.zones[zoneId];
    const vis = this.normalizeZoneVisible(zone, zoneId);
    if (vis.length <= 1) return;
    const nextVis = vis.filter((p) => p !== panelId);
    zone.visiblePanels = nextVis;
    zone.active = nextVis[0] ?? null;
    zone.secondaryActive = nextVis[1] ?? null;
    zone.paneWeights = nextVis.map(() => 1);
    this.saveLayout();
    this.apply();
  }

  public replaceZoneSplitSlot(zoneId: DockZoneId, slotIdx: number, nextPanelId: DockPanelId): void {
    const zone = this.layout.zones[zoneId];
    const vis = this.normalizeZoneVisible(zone, zoneId);
    if (slotIdx < 0 || slotIdx >= vis.length) return;
    if (!zone.panels.includes(nextPanelId)) {
      this.removePanelEverywhere(nextPanelId);
      zone.panels.push(nextPanelId);
    }
    const existingIdx = vis.indexOf(nextPanelId);
    const nextVis = [...vis];
    if (existingIdx !== -1) {
      // Swap slots cleanly
      nextVis[existingIdx] = vis[slotIdx];
      nextVis[slotIdx] = nextPanelId;
    } else {
      nextVis[slotIdx] = nextPanelId;
    }
    zone.visiblePanels = nextVis;
    zone.active = nextVis[0] ?? null;
    zone.secondaryActive = nextVis[1] ?? null;
    zone.collapsed = false;
    this.saveLayout();
    this.apply();
  }

  public swapZoneSplitWithPrimary(zoneId: DockZoneId, slotIdx: number): void {
    const zone = this.layout.zones[zoneId];
    const vis = this.normalizeZoneVisible(zone, zoneId);
    if (slotIdx <= 0 || slotIdx >= vis.length) return;
    const nextVis = [...vis];
    const tmp = nextVis[0];
    nextVis[0] = nextVis[slotIdx];
    nextVis[slotIdx] = tmp;
    zone.visiblePanels = nextVis;
    zone.active = nextVis[0] ?? null;
    zone.secondaryActive = nextVis[1] ?? null;
    this.saveLayout();
    this.apply();
  }

  public setZoneSplitDirection(zoneId: DockZoneId, dir: DockSplitDirection): void {
    const zone = this.layout.zones[zoneId];
    zone.splitDirection = dir;
    const vis = this.normalizeZoneVisible(zone, zoneId);
    if (vis.length < 2) {
      this.toggleZoneSplit(zoneId);
      return;
    }
    if ((dir === 'horizontal' || dir === 'grid') && (zoneId === 'left' || zoneId === 'right')) {
      const targetW = Math.min(540, Math.max(420, vis.length * 195));
      if (zone.size < targetW) zone.size = targetW;
    }
    this.saveLayout();
    this.apply();
  }

  public equalizeZoneSplitWeights(zoneId: DockZoneId): void {
    const zone = this.layout.zones[zoneId];
    const vis = this.normalizeZoneVisible(zone, zoneId);
    zone.paneWeights = vis.map(() => 1);
    zone.splitRatio = 0.5;
    this.saveLayout();
    this.apply();
  }

  public setSecondaryPanel(zoneId: DockZoneId, panelId: DockPanelId): void {
    this.addPanelToZoneSplit(zoneId, panelId);
  }

  private removePanelEverywhere(panelId: DockPanelId): void {
    this.layout.floating = (this.layout.floating ?? []).filter((f) => f.panelId !== panelId);
    for (const zId of ALL_ZONES) {
      const z = this.layout.zones[zId];
      const idx = z.panels.indexOf(panelId);
      if (idx !== -1) {
        z.panels.splice(idx, 1);
        if (Array.isArray(z.visiblePanels)) {
          z.visiblePanels = z.visiblePanels.filter((p) => p !== panelId);
        }
        if (z.active === panelId) z.active = z.visiblePanels?.[0] ?? z.panels[0] ?? null;
        if (z.secondaryActive === panelId) z.secondaryActive = z.visiblePanels?.[1] ?? null;
        this.normalizeZoneVisible(z, zId);
      }
      if (zId === 'centerSplit' && z.panels.length === 0) {
        z.collapsed = true;
      }
    }
  }

  public floatPanel(panelId: DockPanelId, fromZone: DockZoneId, coords?: { x: number; y: number }): void {
    this.removePanelEverywhere(panelId);
    const offset = this.layout.floating.length * 24;
    const x = coords
      ? Math.max(16, Math.min(window.innerWidth - 340, Math.round(coords.x)))
      : Math.max(48, Math.round(window.innerWidth * 0.24) + offset);
    const y = coords
      ? Math.max(52, Math.min(window.innerHeight - 260, Math.round(coords.y)))
      : Math.max(72, 104 + offset);
    this.layout.floating.push({
      panelId,
      x,
      y,
      width: 440,
      height: 390,
      returnZone: fromZone === 'centerSplit' ? 'right' : fromZone,
      zIndex: ++this.topFloatZ
    });
    this.saveLayout();
    this.apply();
  }

  public dockFloatingPanel(panelId: DockPanelId, targetZone?: DockZoneId): void {
    const existing = (this.layout.floating ?? []).find((f) => f.panelId === panelId);
    this.movePanelToZone(panelId, targetZone ?? existing?.returnZone ?? 'right', false);
  }

  public focusPanel(panelId: DockPanelId, opts?: { promoteFromSplit?: boolean }): void {
    const floatingMatch = (this.layout.floating ?? []).find((f) => f.panelId === panelId);
    if (floatingMatch) {
      floatingMatch.zIndex = ++this.topFloatZ;
      this.apply();
      return;
    }
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 900;
    for (const zoneId of ALL_ZONES) {
      const zone = this.layout.zones[zoneId];
      if (zone.panels.includes(panelId)) {
        const vis = this.normalizeZoneVisible(zone, zoneId);
        const alreadyIdx = vis.indexOf(panelId);
        if (opts?.promoteFromSplit || isNarrow) {
          zone.visiblePanels = [panelId];
          zone.active = panelId;
          zone.secondaryActive = null;
        } else if (alreadyIdx === -1) {
          zone.visiblePanels = [panelId, ...vis.slice(1)];
          zone.active = panelId;
          zone.secondaryActive = zone.visiblePanels[1] ?? null;
        }
        zone.collapsed = false;
        this.preMaximizeSnapshot = null;
        this.revealNextActive.add(zoneId);
        this.saveLayout();
        this.apply();
        return;
      }
    }
  }

  public reorderPanelInZone(
    zoneId: DockZoneId,
    panelId: DockPanelId,
    targetIndex: number,
    opts?: { focusTab?: boolean }
  ): boolean {
    const zone = this.layout.zones[zoneId];
    const fromIndex = zone.panels.indexOf(panelId);
    if (fromIndex === -1) return false;

    const clamped = Math.max(0, Math.min(zone.panels.length - 1, targetIndex));
    if (clamped === fromIndex) return false;

    const hdr = this.getZoneHeaderEl(zoneId);
    const listBefore = hdr.querySelector<HTMLElement>('.dock-tab-list');
    const prevRects = listBefore ? captureTabRects(listBefore, '.dock-tab', 'data-dock-panel') : new Map<string, number>();

    zone.panels.splice(fromIndex, 1);
    zone.panels.splice(clamped, 0, panelId);
    this.revealNextActive.add(zoneId);
    this.saveLayout();
    this.apply();

    const listAfter = this.getZoneHeaderEl(zoneId).querySelector<HTMLElement>('.dock-tab-list');
    if (listAfter) {
      const movedBtn = listAfter.querySelector<HTMLButtonElement>(`[data-dock-panel="${panelId}"]`);
      if (movedBtn) {
        scrollTabIntoView(movedBtn, { behavior: 'auto' });
        if (opts?.focusTab) movedBtn.focus({ preventScroll: true });
      }
      animateTabFlip(listAfter, '.dock-tab', 'data-dock-panel', prevRects);
    }

    const meta = PANEL_META[panelId];
    announceTabStatus(`${meta.label} moved to position ${clamped + 1} of ${zone.panels.length} in ${ZONE_LABELS[zoneId]}`);
    return true;
  }

  public movePanelByOffset(
    zoneId: DockZoneId,
    panelId: DockPanelId,
    delta: -1 | 1,
    opts?: { focusTab?: boolean }
  ): boolean {
    const zone = this.layout.zones[zoneId];
    const idx = zone.panels.indexOf(panelId);
    if (idx === -1) return false;
    return this.reorderPanelInZone(zoneId, panelId, idx + delta, opts);
  }

  public toggleZoneCollapse(zoneId: DockZoneId): void {
    const zone = this.layout.zones[zoneId];
    zone.collapsed = !zone.collapsed;
    this.preMaximizeSnapshot = null;
    this.maximizedZone = null;
    this.saveLayout();
    this.apply();
  }

  public movePanelToZone(
    panelId: DockPanelId,
    targetZoneId: DockZoneId,
    asSplitSecondary = false,
    opts?: { insertIndex?: number; asSplitPrimary?: boolean }
  ): void {
    const targetBefore = this.layout.zones[targetZoneId];
    const prevActive = targetBefore.active;
    const prevIdx = targetBefore.panels.indexOf(panelId);
    const sameZoneReorder = prevIdx !== -1 && typeof opts?.insertIndex === 'number' && !asSplitSecondary && !opts?.asSplitPrimary;

    const listBefore = sameZoneReorder ? this.getZoneHeaderEl(targetZoneId).querySelector<HTMLElement>('.dock-tab-list') : null;
    const prevRects = listBefore ? captureTabRects(listBefore, '.dock-tab', 'data-dock-panel') : new Map<string, number>();

    this.removePanelEverywhere(panelId);

    const target = this.layout.zones[targetZoneId];
    if (typeof opts?.insertIndex === 'number') {
      let idx = opts.insertIndex;
      if (prevIdx !== -1 && prevIdx < idx) idx = Math.max(0, idx - 1);
      idx = Math.max(0, Math.min(target.panels.length, idx));
      target.panels.splice(idx, 0, panelId);
    } else if (!target.panels.includes(panelId)) {
      target.panels.push(panelId);
    }

    const prevVis = [...(target.visiblePanels ?? (prevActive ? [prevActive] : []))].filter((p) => target.panels.includes(p) && p !== panelId);
    if (asSplitSecondary && prevVis.length > 0) {
      target.visiblePanels = [...prevVis, panelId].slice(0, MAX_ZONE_SPLIT_PANES);
    } else if (opts?.asSplitPrimary && prevVis.length > 0) {
      target.visiblePanels = [panelId, ...prevVis].slice(0, MAX_ZONE_SPLIT_PANES);
    } else {
      target.visiblePanels = [panelId, ...prevVis.slice(1)].slice(0, MAX_ZONE_SPLIT_PANES);
    }
    target.paneWeights = target.visiblePanels.map(() => 1);
    this.normalizeZoneVisible(target, targetZoneId);

    target.collapsed = false;
    this.preMaximizeSnapshot = null;
    this.revealNextActive.add(targetZoneId);
    this.saveLayout();
    this.apply();

    if (prevRects.size > 0) {
      const listAfter = this.getZoneHeaderEl(targetZoneId).querySelector<HTMLElement>('.dock-tab-list');
      if (listAfter) {
        animateTabFlip(listAfter, '.dock-tab', 'data-dock-panel', prevRects);
      }
    }
    const newIdx = target.panels.indexOf(panelId);
    if (newIdx !== -1) {
      announceTabStatus(`${PANEL_META[panelId].label} placed at position ${newIdx + 1} of ${target.panels.length} in ${ZONE_LABELS[targetZoneId]}`);
    }
  }

  private getZoneEl(zoneId: DockZoneId): HTMLElement {
    const map: Record<DockZoneId, string> = {
      left: 'dockLeft',
      right: 'dockRight',
      bottom: 'dockBottom',
      centerSplit: 'dockCenterSplit'
    };
    return getRequiredEl(map[zoneId]);
  }

  private getZoneHeaderEl(zoneId: DockZoneId): HTMLElement {
    const map: Record<DockZoneId, string> = {
      left: 'dockLeftTabs',
      right: 'dockRightTabs',
      bottom: 'dockBottomTabs',
      centerSplit: 'dockCenterSplitTabs'
    };
    return getRequiredEl(map[zoneId]);
  }

  /**
   * Computes exact drop action + live preview rectangle / insertion caret / 5-way compass state
   * at cursor coordinates (clientX, clientY) during pointer drag.
   */
  private computeDropTarget(clientX: number, clientY: number, panelId: DockPanelId): {
    action: DropAction;
    compassZone: DockZoneId | null;
    activeCompassDir: 'top' | 'bottom' | 'left' | 'right' | 'center' | null;
  } {
    // 1. Check if hovering directly over an active 5-way compass button first (pixel-accurate override!)
    if (!this.compassEl.hidden && this.activeDrag?.hoveredZone) {
      const zId = this.activeDrag.hoveredZone;
      const zEl = this.getZoneEl(zId);
      const zRect = zEl.getBoundingClientRect();
      const compassNodes = this.compassEl.querySelectorAll<HTMLElement>('[data-compass]');
      for (const btn of compassNodes) {
        const r = btn.getBoundingClientRect();
        if (clientX >= r.left - 3 && clientX <= r.right + 3 && clientY >= r.top - 3 && clientY <= r.bottom + 3) {
          const dir = btn.dataset.compass as 'top' | 'bottom' | 'left' | 'right' | 'center';
          const isHoriz = zId === 'bottom';
          if (dir === 'center') {
            return {
              action: { kind: 'zone-merge', zoneId: zId, previewRect: zRect, label: `Merge into ${ZONE_LABELS[zId]}` },
              compassZone: zId,
              activeCompassDir: 'center'
            };
          }
          if ((!isHoriz && dir === 'top') || (isHoriz && dir === 'left')) {
            const half = isHoriz
              ? new DOMRect(zRect.left, zRect.top, zRect.width * 0.5, zRect.height)
              : new DOMRect(zRect.left, zRect.top, zRect.width, zRect.height * 0.5);
            return {
              action: { kind: 'zone-split-first', zoneId: zId, previewRect: half, label: `Split ${isHoriz ? 'Left' : 'Top'} of ${ZONE_LABELS[zId]}` },
              compassZone: zId,
              activeCompassDir: dir
            };
          }
          const half2 =
            dir === 'bottom'
              ? new DOMRect(zRect.left, zRect.top + zRect.height * 0.5, zRect.width, zRect.height * 0.5)
              : dir === 'right'
                ? new DOMRect(zRect.left + zRect.width * 0.5, zRect.top, zRect.width * 0.5, zRect.height)
                : dir === 'left'
                  ? new DOMRect(zRect.left, zRect.top, zRect.width * 0.5, zRect.height)
                  : new DOMRect(zRect.left, zRect.top, zRect.width, zRect.height * 0.5);
          const isFirst = dir === 'top' || dir === 'left';
          return {
            action: {
              kind: isFirst ? 'zone-split-first' : 'zone-split-second',
              zoneId: zId,
              previewRect: half2,
              label: `Split ${dir[0].toUpperCase() + dir.slice(1)} of ${ZONE_LABELS[zId]}`
            },
            compassZone: zId,
            activeCompassDir: dir
          };
        }
      }
    }

    // 2. Check Tab Strips for exact in-strip tab reordering / insertion!
    for (const zId of ALL_ZONES) {
      const zEl = this.getZoneEl(zId);
      if (zEl.hidden) continue;
      const hdr = this.getZoneHeaderEl(zId);
      const listEl = hdr.querySelector<HTMLElement>('.dock-tab-list');
      const targetRect = (listEl ?? hdr).getBoundingClientRect();
      const hdrRect = hdr.getBoundingClientRect();
      if (hdrRect.width <= 44 || hdrRect.height <= 0) continue;
      if (
        clientX >= hdrRect.left - 4 &&
        clientX <= hdrRect.right + 4 &&
        clientY >= hdrRect.top - 6 &&
        clientY <= hdrRect.bottom + 6
      ) {
        const clampedX = Math.max(targetRect.left, Math.min(targetRect.right, clientX));
        const draggedEl = listEl?.querySelector<HTMLElement>(`[data-dock-panel="${panelId}"]`) ?? null;
        const slot = computeHorizontalInsertSlot(listEl ?? hdr, '.dock-tab', clampedX, draggedEl);
        const label = slot.isNoOp
          ? 'Current position'
          : slot.beforeLabel
            ? `Insert before '${slot.beforeLabel}'`
            : `Move to end of ${ZONE_LABELS[zId]}`;
        return {
          action: {
            kind: 'tab-insert',
            zoneId: zId,
            insertIndex: slot.insertIndex,
            caretRect: { x: slot.caretX, y: slot.caretY, h: slot.caretH },
            label,
            isNoOp: slot.isNoOp
          },
          compassZone: null,
          activeCompassDir: null
        };
      }
    }

    // 3. Check Dock Zone Bodies (with edge-aware split detection + 5-way compass)
    for (const zId of ALL_ZONES) {
      const zEl = this.getZoneEl(zId);
      if (zEl.hidden) continue;
      const r = zEl.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        const canSplit =
          this.layout.zones[zId].panels.length > 0 &&
          !(this.layout.zones[zId].panels.length === 1 && this.layout.zones[zId].panels[0] === panelId) &&
          !this.layout.zones[zId].collapsed;

        if (!canSplit) {
          return {
            action: { kind: 'zone-merge', zoneId: zId, previewRect: r, label: `Dock into ${ZONE_LABELS[zId]}` },
            compassZone: null,
            activeCompassDir: null
          };
        }

        const relX = (clientX - r.left) / Math.max(1, r.width);
        const relY = (clientY - r.top) / Math.max(1, r.height);
        const isHoriz = zId === 'bottom';

        if (!isHoriz && relY > 0.64) {
          return {
            action: {
              kind: 'zone-split-second',
              zoneId: zId,
              previewRect: new DOMRect(r.left, r.top + r.height * 0.5, r.width, r.height * 0.5),
              label: `Split Bottom of ${ZONE_LABELS[zId]}`
            },
            compassZone: zId,
            activeCompassDir: 'bottom'
          };
        }
        if (!isHoriz && relY < 0.28) {
          return {
            action: {
              kind: 'zone-split-first',
              zoneId: zId,
              previewRect: new DOMRect(r.left, r.top, r.width, r.height * 0.5),
              label: `Split Top of ${ZONE_LABELS[zId]}`
            },
            compassZone: zId,
            activeCompassDir: 'top'
          };
        }
        if (isHoriz && relX > 0.62) {
          return {
            action: {
              kind: 'zone-split-second',
              zoneId: zId,
              previewRect: new DOMRect(r.left + r.width * 0.5, r.top, r.width * 0.5, r.height),
              label: `Split Right of ${ZONE_LABELS[zId]}`
            },
            compassZone: zId,
            activeCompassDir: 'right'
          };
        }
        if (isHoriz && relX < 0.34) {
          return {
            action: {
              kind: 'zone-split-first',
              zoneId: zId,
              previewRect: new DOMRect(r.left, r.top, r.width * 0.5, r.height),
              label: `Split Left of ${ZONE_LABELS[zId]}`
            },
            compassZone: zId,
            activeCompassDir: 'left'
          };
        }

        return {
          action: { kind: 'zone-merge', zoneId: zId, previewRect: r, label: `Merge into ${ZONE_LABELS[zId]}` },
          compassZone: zId,
          activeCompassDir: 'center'
        };
      }
    }

    // 4. Check Canvas Viewport edges (Right edge -> Center Split beside Canvas, Bottom edge -> Bottom Dock, Left edge -> Left Dock)
    const canvasVp = document.getElementById('canvasViewport');
    if (canvasVp && !canvasVp.hidden) {
      const cr = canvasVp.getBoundingClientRect();
      if (clientX >= cr.left && clientX <= cr.right && clientY >= cr.top && clientY <= cr.bottom) {
        const relX = (clientX - cr.left) / Math.max(1, cr.width);
        const relY = (clientY - cr.top) / Math.max(1, cr.height);
        if (relX > 0.68) {
          const splitW = Math.min(360, Math.max(200, cr.width * 0.42));
          return {
            action: {
              kind: 'zone-merge',
              zoneId: 'centerSplit',
              previewRect: new DOMRect(cr.right - splitW, cr.top, splitW, cr.height),
              label: 'Split Beside Canvas'
            },
            compassZone: null,
            activeCompassDir: null
          };
        }
        if (relX < 0.16) {
          const w = Math.min(260, cr.width * 0.3);
          return {
            action: {
              kind: 'zone-merge',
              zoneId: 'left',
              previewRect: new DOMRect(cr.left, cr.top, w, cr.height),
              label: 'Dock into Left Dock'
            },
            compassZone: null,
            activeCompassDir: null
          };
        }
        if (relY > 0.78) {
          const h = Math.min(180, cr.height * 0.34);
          return {
            action: {
              kind: 'zone-merge',
              zoneId: 'bottom',
              previewRect: new DOMRect(cr.left, cr.bottom - h, cr.width, h),
              label: 'Dock into Bottom Dock'
            },
            compassZone: null,
            activeCompassDir: null
          };
        }
      }
    }

    // 5. Open space -> Pop out as Floating Window right where user releases!
    return {
      action: { kind: 'float', x: clientX - 180, y: clientY - 16, label: 'Pop Out as Floating Window' },
      compassZone: null,
      activeCompassDir: null
    };
  }

  /**
   * Starts a 60fps pointer-driven drag session for any Dock Tab, Secondary Split Bar, or Floating Window!
   * - Tracks a single pointerId (ignores multi-touch interference)
   * - On touch over a tab strip, lets horizontal swipes scroll natively via `touch-action: pan-x`
   *   and activates drag via brief hold (~260ms) or deliberate vertical pull
   * - Auto-scrolls overflowing tab strips smoothly when dragging near left/right edges
   * - Supports `Escape` to cancel drag cleanly
   */
  private beginPointerDrag(
    e: PointerEvent,
    panelId: DockPanelId,
    sourceZone: DockZoneId | 'floating',
    opts?: { floatWinEl?: HTMLElement; floatState?: FloatingPanelState; tabEl?: HTMLElement }
  ): void {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.activeDrag) return;

    const pointerId = e.pointerId;
    const isTouchTab = e.pointerType === 'touch' && !opts?.floatWinEl;
    const startX = e.clientX;
    const startY = e.clientY;
    let lastX = startX;
    let lastY = startY;
    const origFloatX = opts?.floatState?.x ?? 0;
    const origFloatY = opts?.floatState?.y ?? 0;
    let dragging = false;
    let touchLongPressTimer: number | null = null;
    let aborted = false;

    const meta = PANEL_META[panelId];

    const findHoveredTabList = (): HTMLElement | null => {
      for (const zId of ALL_ZONES) {
        const zEl = this.getZoneEl(zId);
        if (zEl.hidden) continue;
        const listEl = this.getZoneHeaderEl(zId).querySelector<HTMLElement>('.dock-tab-list');
        if (!listEl) continue;
        const r = listEl.getBoundingClientRect();
        if (lastY >= r.top - 32 && lastY <= r.bottom + 32 && lastX >= r.left - 96 && lastX <= r.right + 96) {
          return listEl;
        }
      }
      return null;
    };

    const updateDragVisuals = (clientX: number, clientY: number) => {
      if (!this.activeDrag) return;
      this.activeDrag.lastPointer = { x: clientX, y: clientY };

      // If dragging a floating window, move the live window directly too
      if (opts?.floatWinEl && opts.floatState) {
        opts.floatState.x = Math.max(8, Math.min(window.innerWidth - 120, origFloatX + (clientX - startX)));
        opts.floatState.y = Math.max(46, Math.min(window.innerHeight - 60, origFloatY + (clientY - startY)));
        opts.floatWinEl.style.left = `${opts.floatState.x}px`;
        opts.floatWinEl.style.top = `${opts.floatState.y}px`;
      }

      const hit = this.computeDropTarget(clientX, clientY, panelId);
      this.activeDrag.currentAction = hit.action;
      this.activeDrag.hoveredZone = hit.compassZone;

      // Update Ghost Pill Preview
      this.dragGhostEl.hidden = false;
      this.dragGhostEl.style.transform = `translate3d(${Math.round(clientX + 14)}px, ${Math.round(clientY + 12)}px, 0)`;
      this.dragGhostEl.innerHTML = `
        <span class="dock-ghost-head">${renderDockPanelIcon(panelId, 13)} <strong>${escapeHtml(meta.label)}</strong></span>
        <span class="dock-ghost-sub">${escapeHtml(hit.action.label)}</span>
      `;

      // Update Tab Caret OR Geometric Drop Preview Rectangle (skip caret on no-op drop)
      if (hit.action.kind === 'tab-insert') {
        this.dropPreviewEl.hidden = true;
        if (hit.action.isNoOp) {
          this.tabCaretEl.hidden = true;
        } else {
          this.tabCaretEl.hidden = false;
          this.tabCaretEl.style.left = `${Math.round(hit.action.caretRect.x)}px`;
          this.tabCaretEl.style.top = `${Math.round(hit.action.caretRect.y)}px`;
          this.tabCaretEl.style.height = `${Math.round(hit.action.caretRect.h)}px`;
        }
      } else if (hit.action.kind === 'float') {
        this.tabCaretEl.hidden = true;
        this.dropPreviewEl.hidden = true;
      } else {
        this.tabCaretEl.hidden = true;
        this.dropPreviewEl.hidden = false;
        const pr = hit.action.previewRect;
        this.dropPreviewEl.style.left = `${Math.round(pr.left + 3)}px`;
        this.dropPreviewEl.style.top = `${Math.round(pr.top + 3)}px`;
        this.dropPreviewEl.style.width = `${Math.max(24, Math.round(pr.width - 6))}px`;
        this.dropPreviewEl.style.height = `${Math.max(24, Math.round(pr.height - 6))}px`;
        this.dropPreviewEl.dataset.dropLabel = hit.action.label;
      }

      // Update 5-Way Dock Compass Overlay
      if (hit.compassZone) {
        const zr = this.getZoneEl(hit.compassZone).getBoundingClientRect();
        this.compassEl.hidden = false;
        this.compassEl.style.left = `${Math.round(zr.left + zr.width / 2)}px`;
        this.compassEl.style.top = `${Math.round(zr.top + zr.height / 2)}px`;
        this.compassEl.querySelectorAll<HTMLElement>('[data-compass]').forEach((el) => {
          el.classList.toggle('active', el.dataset.compass === hit.activeCompassDir);
        });
      } else {
        this.compassEl.hidden = true;
      }
    };

    const autoScroller = createEdgeAutoScroller(
      findHoveredTabList,
      () => (dragging ? { x: lastX, y: lastY } : null),
      () => updateDragVisuals(lastX, lastY)
    );

    const activateDrag = (clientX: number, clientY: number) => {
      if (dragging || aborted) return;
      dragging = true;
      if (touchLongPressTimer !== null) {
        window.clearTimeout(touchLongPressTimer);
        touchLongPressTimer = null;
      }
      document.documentElement.classList.add('dock-dragging');
      document.body.classList.add('dock-dragging');
      opts?.tabEl?.classList.add('dragging');
      if (isTouchTab && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore vibration unsupported
        }
      }
      try {
        opts?.tabEl?.setPointerCapture(pointerId);
      } catch {
        // ignore if pointer capture unavailable
      }
      this.activeDrag = {
        panelId,
        sourceZone,
        fromFloating: opts?.floatState,
        draggedTabEl: opts?.tabEl ?? null,
        lastPointer: { x: clientX, y: clientY },
        currentAction: null,
        hoveredZone: null
      };
      autoScroller.start();
      updateDragVisuals(clientX, clientY);
    };

    if (isTouchTab) {
      touchLongPressTimer = window.setTimeout(() => {
        touchLongPressTimer = null;
        if (!aborted && !dragging) {
          activateDrag(lastX, lastY);
        }
      }, 260);
    }

    const cleanup = () => {
      aborted = true;
      if (touchLongPressTimer !== null) {
        window.clearTimeout(touchLongPressTimer);
        touchLongPressTimer = null;
      }
      autoScroller.stop();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKeyDown, true);
      document.documentElement.classList.remove('dock-dragging');
      document.body.classList.remove('dock-dragging');
      opts?.tabEl?.classList.remove('dragging');
      try {
        if (opts?.tabEl?.hasPointerCapture(pointerId)) {
          opts.tabEl.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore
      }
      this.dragGhostEl.hidden = true;
      this.dropPreviewEl.hidden = true;
      this.tabCaretEl.hidden = true;
      this.compassEl.hidden = true;
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && dragging) {
        ev.preventDefault();
        ev.stopPropagation();
        if (opts?.floatWinEl && opts.floatState) {
          opts.floatState.x = origFloatX;
          opts.floatState.y = origFloatY;
          opts.floatWinEl.style.left = `${origFloatX}px`;
          opts.floatWinEl.style.top = `${origFloatY}px`;
        }
        cleanup();
        this.activeDrag = null;
        this.suppressClickUntil = performance.now() + 240;
        announceTabStatus(`Cancelled moving ${meta.label}`);
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      lastX = ev.clientX;
      lastY = ev.clientY;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const dist = Math.hypot(dx, dy);

      if (!dragging) {
        if (isTouchTab) {
          // If the user is swiping horizontally along the tab strip, let native touch scroll take over!
          if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
            cleanup();
            return;
          }
          // Deliberate vertical pull off the tab bar enters drag immediately
          if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx) * 1.4) {
            activateDrag(ev.clientX, ev.clientY);
          } else {
            return;
          }
        } else {
          if (dist < 5) return;
          activateDrag(ev.clientX, ev.clientY);
        }
      }

      if (ev.cancelable) ev.preventDefault();
      updateDragVisuals(ev.clientX, ev.clientY);
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      this.activeDrag = null;
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const drag = this.activeDrag;
      const wasDragging = dragging;
      cleanup();
      this.activeDrag = null;
      if (!wasDragging) return;
      this.suppressClickUntil = performance.now() + 260;
      if (!drag?.currentAction) return;

      const act = drag.currentAction;
      if (act.kind === 'tab-insert') {
        if (act.isNoOp) return;
        this.movePanelToZone(panelId, act.zoneId, false, { insertIndex: act.insertIndex });
      } else if (act.kind === 'zone-merge') {
        this.movePanelToZone(panelId, act.zoneId, false);
      } else if (act.kind === 'zone-split-second') {
        this.movePanelToZone(panelId, act.zoneId, true);
      } else if (act.kind === 'zone-split-first') {
        this.movePanelToZone(panelId, act.zoneId, false, { asSplitPrimary: true });
      } else if (act.kind === 'float') {
        if (sourceZone === 'floating') {
          this.saveLayout();
        } else {
          this.floatPanel(panelId, sourceZone, { x: act.x, y: act.y });
        }
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKeyDown, true);
  }

  private openTabOverflowMenu(anchorBtn: HTMLButtonElement, zoneId: DockZoneId): void {
    const menu = this.tabOverflowMenuEl;
    if (!menu.hidden && menu.dataset.zoneId === zoneId) {
      menu.hidden = true;
      return;
    }
    this.tabContextMenuEl.hidden = true;
    const state = this.layout.zones[zoneId];
    menu.dataset.zoneId = zoneId;
    menu.innerHTML = `
      <div class="dock-ctx-head">${escapeHtml(ZONE_LABELS[zoneId])} Tabs (${state.panels.length})</div>
      ${state.panels
        .map((pid, idx) => {
          const m = PANEL_META[pid];
          const isActive = !state.collapsed && state.active === pid;
          const isSec = state.secondaryActive === pid;
          return `<div class="dock-overflow-row">
            <button type="button" class="dock-ctx-item dock-overflow-pick${isActive ? ' active' : ''}" role="menuitem" data-pick-panel="${pid}">
              <span style="display:inline-flex;align-items:center;gap:6px">${renderDockPanelIcon(pid, 13)} ${escapeHtml(m.label)}</span>
              <span class="dock-overflow-badges">${isActive ? '●' : ''}${isSec ? ' 2' : ''}</span>
            </button>
            <div class="dock-overflow-reorder">
              <button type="button" class="dock-mini-order-btn" data-ov-move="${pid}" data-ov-dir="-1" title="Move '${escapeHtml(m.label)}' left" aria-label="Move ${escapeHtml(m.label)} left"${idx === 0 ? ' disabled' : ''}>←</button>
              <button type="button" class="dock-mini-order-btn" data-ov-move="${pid}" data-ov-dir="1" title="Move '${escapeHtml(m.label)}' right" aria-label="Move ${escapeHtml(m.label)} right"${idx === state.panels.length - 1 ? ' disabled' : ''}>→</button>
            </div>
          </div>`;
        })
        .join('')}
    `;
    menu.hidden = false;
    const rect = anchorBtn.getBoundingClientRect();
    const menuW = 228;
    const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, rect.right - menuW));
    const estH = Math.min(360, state.panels.length * 30 + 38);
    const top = rect.bottom + estH > window.innerHeight - 12 ? Math.max(8, rect.top - estH - 4) : rect.bottom + 4;
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;

    menu.querySelectorAll<HTMLButtonElement>('[data-pick-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.pickPanel as DockPanelId;
        menu.hidden = true;
        this.focusPanel(pid);
      });
    });

    menu.querySelectorAll<HTMLButtonElement>('[data-ov-move]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.ovMove as DockPanelId;
        const dir = Number(btn.dataset.ovDir) as -1 | 1;
        this.movePanelByOffset(zoneId, pid, dir);
        // Re-open updated menu in place so user can tap multiple times effortlessly
        menu.hidden = true;
        const freshAnchor = this.getZoneHeaderEl(zoneId).querySelector<HTMLButtonElement>('[data-tab-overflow]');
        if (freshAnchor && !freshAnchor.hidden) {
          this.openTabOverflowMenu(freshAnchor, zoneId);
        }
      });
    });
  }

  private openTabContextMenu(clientX: number, clientY: number, panelId: DockPanelId, zoneId: DockZoneId): void {
    this.tabOverflowMenuEl.hidden = true;
    const meta = PANEL_META[panelId];
    const zone = this.layout.zones[zoneId];
    const idx = zone.panels.indexOf(panelId);
    const lastIdx = zone.panels.length - 1;
    const menu = this.tabContextMenuEl;
    const isMax = this.maximizedZone?.zoneId === zoneId;
    menu.innerHTML = `
      <div class="dock-ctx-head" style="display:flex;align-items:center;gap:6px">${renderDockPanelIcon(panelId, 13)} ${escapeHtml(meta.label)} (${idx + 1}/${zone.panels.length})</div>
      ${
        zone.panels.length > 1
          ? `
        <button type="button" class="dock-ctx-item" data-dctx="order:left"${idx <= 0 ? ' disabled' : ''}>← Move Tab Left <span class="dock-ctx-kbd">Alt+←</span></button>
        <button type="button" class="dock-ctx-item" data-dctx="order:right"${idx >= lastIdx ? ' disabled' : ''}>→ Move Tab Right <span class="dock-ctx-kbd">Alt+→</span></button>
        ${
          zone.panels.length > 2
            ? `
          <button type="button" class="dock-ctx-item" data-dctx="order:first"${idx <= 0 ? ' disabled' : ''}>⇤ Move to First</button>
          <button type="button" class="dock-ctx-item" data-dctx="order:last"${idx >= lastIdx ? ' disabled' : ''}>⇥ Move to Last</button>
        `
            : ''
        }
        <div class="dock-ctx-sep"></div>
      `
          : ''
      }
      <button type="button" class="dock-ctx-item" data-dctx="split">⊟ Split Pane in ${escapeHtml(ZONE_LABELS[zoneId])}</button>
      <button type="button" class="dock-ctx-item" data-dctx="float">❐ Pop Out as Floating Window</button>
      <div class="dock-ctx-sep"></div>
      ${ALL_ZONES.filter((z) => z !== zoneId)
        .map((z) => `<button type="button" class="dock-ctx-item" data-dctx="move:${z}">→ Move to ${escapeHtml(ZONE_LABELS[z])}</button>`)
        .join('')}
      <div class="dock-ctx-sep"></div>
      <button type="button" class="dock-ctx-item" data-dctx="tutorial:guided">🎓 Guided Tutorial for ${escapeHtml(PANEL_META[panelId].label)}</button>
      <button type="button" class="dock-ctx-item" data-dctx="tutorial:showcase">🎬 Watch Automated Showcase</button>
      <button type="button" class="dock-ctx-item" data-dctx="tutorial:help">📖 Contextual Help &amp; Shortcuts</button>
      <div class="dock-ctx-sep"></div>
      <button type="button" class="dock-ctx-item" data-dctx="max">${isMax ? '⤡ Restore Zone Size' : '⤢ Maximize Zone'}</button>
      <button type="button" class="dock-ctx-item" data-dctx="reset">↺ Reset Default Dock Layout</button>
    `;
    menu.hidden = false;
    positionFloatingMenu(menu, clientX, clientY);

    menu.querySelectorAll<HTMLButtonElement>('[data-dctx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const act = btn.dataset.dctx!;
        menu.hidden = true;
        if (act === 'order:left') this.movePanelByOffset(zoneId, panelId, -1);
        else if (act === 'order:right') this.movePanelByOffset(zoneId, panelId, 1);
        else if (act === 'order:first') this.reorderPanelInZone(zoneId, panelId, 0);
        else if (act === 'order:last') this.reorderPanelInZone(zoneId, panelId, zone.panels.length - 1);
        else if (act === 'split') this.setSecondaryPanel(zoneId, panelId);
        else if (act === 'float') this.floatPanel(panelId, zoneId);
        else if (act.startsWith('move:')) this.movePanelToZone(panelId, act.slice(5) as DockZoneId, false);
        else if (act === 'tutorial:guided') {
          window.dispatchEvent(new CustomEvent('leanui:open-panel-tutorial', { detail: { panelId, mode: 'guided' } }));
        } else if (act === 'tutorial:showcase') {
          window.dispatchEvent(new CustomEvent('leanui:open-panel-tutorial', { detail: { panelId, mode: 'showcase' } }));
        } else if (act === 'tutorial:help') {
          window.dispatchEvent(new CustomEvent('leanui:open-panel-tutorial', { detail: { panelId, mode: 'help' } }));
        } else if (act === 'max') this.toggleMaximizeZone(zoneId);
        else if (act === 'reset') this.applyPreset('ide');
      });
    });
  }

  public apply(): void {
    const zoneEls: Record<DockZoneId, { el: HTMLElement; header: HTMLElement; body: HTMLElement; resizer: HTMLElement }> = {
      left: { el: getRequiredEl('dockLeft'), header: getRequiredEl('dockLeftTabs'), body: getRequiredEl('dockLeftBody'), resizer: getRequiredEl('leftResizer') },
      right: { el: getRequiredEl('dockRight'), header: getRequiredEl('dockRightTabs'), body: getRequiredEl('dockRightBody'), resizer: getRequiredEl('rightResizer') },
      bottom: { el: getRequiredEl('dockBottom'), header: getRequiredEl('dockBottomTabs'), body: getRequiredEl('dockBottomBody'), resizer: getRequiredEl('bottomResizer') },
      centerSplit: { el: getRequiredEl('dockCenterSplit'), header: getRequiredEl('dockCenterSplitTabs'), body: getRequiredEl('dockCenterSplitBody'), resizer: getRequiredEl('centerSplitResizer') }
    };

    const zoneIcons: Record<DockZoneId, { ico: string; title: string }> = {
      left: { ico: '◧', title: 'Dock to Left' },
      centerSplit: { ico: '◫', title: 'Dock Beside Canvas (Center Split)' },
      right: { ico: '◨', title: 'Dock to Right' },
      bottom: { ico: '⬓', title: 'Dock to Bottom' }
    };

    for (const zoneId of ALL_ZONES) {
      const state = this.layout.zones[zoneId];
      const els = zoneEls[zoneId];

      if (zoneId === 'centerSplit') {
        const hideCenterSplit = state.collapsed || state.panels.length === 0;
        els.el.hidden = hideCenterSplit;
        els.resizer.hidden = hideCenterSplit;
        if (hideCenterSplit) continue;
      }

      const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 900;
      const isTablet = typeof window !== 'undefined' && window.innerWidth > 900 && window.innerWidth <= 1180;
      const collapsed = state.collapsed;
      const visiblePanels = this.normalizeZoneVisible(state, zoneId);
      const isSplit = Boolean(!collapsed && !isNarrow && visiblePanels.length > 1);
      const splitDir: DockSplitDirection = state.splitDirection || this.defaultSplitDirection(zoneId);
      const isHorizontalSplit = splitDir === 'horizontal';
      const isGridSplit = splitDir === 'grid';

      els.el.classList.toggle('collapsed', collapsed);
      els.resizer.classList.toggle('hidden', collapsed);
      els.body.classList.toggle('dock-split-body', isSplit);
      els.body.classList.toggle('dock-split-horizontal', isSplit && isHorizontalSplit);
      els.body.classList.toggle('dock-split-vertical', isSplit && !isHorizontalSplit && !isGridSplit);
      els.body.classList.toggle('dock-split-grid', isSplit && isGridSplit);
      els.body.dataset.splitCount = String(isSplit ? visiblePanels.length : 1);

      if (zoneId === 'bottom') {
        els.el.style.height = collapsed ? '30px' : isNarrow ? '' : `${state.size}px`;
      } else if (isNarrow) {
        els.el.style.width = '';
      } else if (isTablet && !collapsed) {
        const cap = zoneId === 'left' ? 214 : zoneId === 'right' ? 320 : 280;
        els.el.style.width = `${Math.min(state.size, cap)}px`;
      } else {
        els.el.style.width = collapsed ? '40px' : `${state.size}px`;
      }

      const moveTargets = ALL_ZONES.filter((z) => z !== zoneId);

      // Save existing tab-strip scroll position & clean up previous observers before re-render
      const prevTabList = els.header.querySelector<HTMLElement>('.dock-tab-list');
      if (prevTabList) {
        this.zoneTabScrollLeft.set(zoneId, prevTabList.scrollLeft);
      }
      const prevCleanup = this.zoneTabCleanups.get(zoneId);
      if (prevCleanup) {
        prevCleanup();
        this.zoneTabCleanups.delete(zoneId);
      }

      // Collapsed Side Dock Activity Rail
      if (collapsed && (zoneId === 'left' || zoneId === 'right')) {
        const railItems = state.panels
          .map((pid) => {
            const m = PANEL_META[pid];
            const isLast = state.active === pid;
            return `<button type="button" class="dock-rail-btn${isLast ? ' last-active' : ''}" data-rail-open="${pid}" title="Open ${escapeHtml(m.label)}">
              <span class="dock-rail-ico">${renderDockPanelIcon(pid, 13)}</span>
              <span class="dock-rail-lbl">${escapeHtml(m.short)}</span>
            </button>`;
          })
          .join('');
        els.header.innerHTML = `
          <button type="button" class="dock-rail-expand" data-toggle-zone="${zoneId}" title="Expand ${zoneId} dock">${zoneId === 'left' ? '▸' : '◂'}</button>
          <div class="dock-rail-list">${railItems || '<span class="dock-empty-rail">—</span>'}</div>
        `;
      } else {
        const tabsHtml = state.panels
          .map((pid) => {
            const m = PANEL_META[pid];
            const visIdx = !collapsed ? visiblePanels.indexOf(pid) : -1;
            const isActive = visIdx === 0;
            const isSec = isSplit && visIdx > 0;
            return `<button type="button" role="tab" aria-selected="${isActive ? 'true' : 'false'}" class="dock-tab${isActive ? ' active' : ''}${isSec ? ' split-active' : ''}" data-dock-panel="${pid}" title="${escapeHtml(m.label)} — Drag or Alt+←/→ to reorder · Shift+Click to add/toggle multi-split · Right-click for menu">
              <span class="dock-tab-ico">${renderDockPanelIcon(pid, 12)}</span>
              <span class="dock-tab-lbl">${escapeHtml(m.label)}</span>
              ${isSec ? `<span class="dock-tab-split-tag">${visIdx + 1}</span>` : ''}
            </button>`;
          })
          .join('');

        const showDesktopChrome = !isNarrow || zoneId === 'bottom';
        const isMaxZone = this.maximizedZone?.zoneId === zoneId;
        const zoneMenuBtnHtml = showDesktopChrome
          ? `<button type="button" class="dock-icon-btn" data-dock-zone-menu="${zoneId}" aria-haspopup="menu" title="Panel Actions (Split, Float, Move, Maximize, Collapse)">${renderIcon('more', { size: 12 })}</button>`
          : '';
        const closeBtnHtml =
          showDesktopChrome && zoneId === 'centerSplit'
            ? `<button type="button" class="dock-icon-btn" data-close-center-split="1" title="Close Center Split">×</button>`
            : '';

        els.header.innerHTML = `
          <div class="dock-tab-strip-wrap">
            <button type="button" class="dock-scroll-btn" data-tab-scroll="prev" aria-label="Scroll ${ZONE_LABELS[zoneId]} tabs left" title="Scroll tabs left" hidden>‹</button>
            <div class="dock-tab-list tab-strip-scroll" role="tablist" aria-label="${escapeHtml(ZONE_LABELS[zoneId])} panels">${tabsHtml || `<span class="dock-empty-lbl">Drop panel here</span>`}</div>
            <button type="button" class="dock-scroll-btn" data-tab-scroll="next" aria-label="Scroll ${ZONE_LABELS[zoneId]} tabs right" title="Scroll tabs right" hidden>›</button>
            <button type="button" class="dock-scroll-btn dock-overflow-btn" data-tab-overflow="${zoneId}" aria-label="All tabs in ${ZONE_LABELS[zoneId]}" aria-haspopup="menu" title="All ${state.panels.length} tabs in ${ZONE_LABELS[zoneId]}" hidden>▾</button>
          </div>
          <div class="dock-zone-actions">
            ${zoneMenuBtnHtml}
            ${closeBtnHtml}
          </div>
        `;

        els.header.querySelector<HTMLButtonElement>('[data-dock-zone-menu]')?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const btn = ev.currentTarget as HTMLButtonElement;
          const activeMeta = state.active ? PANEL_META[state.active] : null;
          const hiddenInZone = state.panels.filter((p) => !visiblePanels.includes(p));
          const canAddSplit = !collapsed && !isNarrow && visiblePanels.length < MAX_ZONE_SPLIT_PANES;
          openAnchoredToolbarMenu(
            btn,
            [
              { kind: 'heading', label: `${ZONE_LABELS[zoneId]}${activeMeta ? ` · ${activeMeta.label}` : ''} (${visiblePanels.length} visible)` },
              ...(!collapsed && !isNarrow
                ? [
                    {
                      id: `dz_split_${zoneId}`,
                      icon: isHorizontalSplit ? '◫' : '⊟',
                      label: isSplit ? 'Unsplit to Single Panel' : 'Split Tool Panes (2+)',
                      onSelect: () => this.toggleZoneSplit(zoneId)
                    },
                    ...(canAddSplit && hiddenInZone.length
                      ? [
                          { kind: 'heading' as const, label: 'Add Panel to Split' },
                          ...hiddenInZone.slice(0, 5).map((pid) => ({
                            id: `dz_add_split_${zoneId}_${pid}`,
                            icon: '+',
                            label: `Split + ${PANEL_META[pid].label}`,
                            onSelect: () => this.addPanelToZoneSplit(zoneId, pid)
                          }))
                        ]
                      : []),
                    { kind: 'separator' as const },
                    { kind: 'heading' as const, label: 'Tool Split Layout' },
                    {
                      id: `dz_dir_v_${zoneId}`,
                      icon: '⬓',
                      label: 'Stacked Rows (Vertical)',
                      checked: splitDir === 'vertical',
                      onSelect: () => this.setZoneSplitDirection(zoneId, 'vertical')
                    },
                    {
                      id: `dz_dir_h_${zoneId}`,
                      icon: '◫',
                      label: 'Side-by-Side Columns (Horizontal)',
                      checked: splitDir === 'horizontal',
                      onSelect: () => this.setZoneSplitDirection(zoneId, 'horizontal')
                    },
                    {
                      id: `dz_dir_g_${zoneId}`,
                      icon: '⊞',
                      label: '2×2 Tool Grid',
                      checked: splitDir === 'grid',
                      onSelect: () => this.setZoneSplitDirection(zoneId, 'grid')
                    },
                    ...(isSplit
                      ? [
                          {
                            id: `dz_eq_${zoneId}`,
                            icon: '⚖',
                            label: 'Equalize Split Sizes',
                            onSelect: () => this.equalizeZoneSplitWeights(zoneId)
                          }
                        ]
                      : [])
                  ]
                : []),
              ...(state.active && !collapsed && !isNarrow
                ? [
                    { kind: 'separator' as const },
                    {
                      id: `dz_float_${zoneId}`,
                      icon: '❐',
                      label: `Pop Out "${activeMeta?.label}" as Window`,
                      onSelect: () => this.floatPanel(state.active!, zoneId)
                    },
                    { kind: 'heading' as const, label: `Move "${activeMeta?.label}" To` },
                    ...moveTargets.map((tz) => ({
                      id: `dz_move_${zoneId}_${tz}`,
                      icon: zoneIcons[tz].ico,
                      label: ZONE_LABELS[tz],
                      onSelect: () => this.movePanelToZone(state.active!, tz, false)
                    }))
                  ]
                : []),
              { kind: 'separator' },
              {
                id: `dz_max_${zoneId}`,
                icon: isMaxZone ? '⤡' : '⤢',
                label: isMaxZone ? 'Restore Zone Size' : 'Maximize Zone',
                onSelect: () => this.toggleMaximizeZone(zoneId)
              },
              ...(zoneId !== 'centerSplit'
                ? [
                    {
                      id: `dz_col_${zoneId}`,
                      icon: collapsed ? '□' : '—',
                      label: collapsed ? 'Expand Dock' : 'Collapse to Icon Rail',
                      onSelect: () => this.toggleZoneCollapse(zoneId)
                    }
                  ]
                : []),
              { kind: 'separator' },
              {
                id: `dz_save_custom_${zoneId}`,
                icon: '★',
                label: 'Save Custom Tool Layout',
                onSelect: () => {
                  this.saveCustomWorkspaceLayout();
                  announceTabStatus('Saved custom tool panel layout');
                }
              },
              ...(this.hasCustomSavedLayout()
                ? [
                    {
                      id: `dz_restore_custom_${zoneId}`,
                      icon: '↺',
                      label: 'Restore Saved Tool Layout',
                      onSelect: () => this.restoreCustomWorkspaceLayout()
                    }
                  ]
                : []),
              {
                id: `dz_reset_${zoneId}`,
                icon: '↺',
                label: 'Reset Default IDE Layout',
                onSelect: () => this.applyPreset('ide')
              }
            ],
            `dock-zone-menu-${zoneId}`
          );
        });

        const newTabList = els.header.querySelector<HTMLElement>('.dock-tab-list');
        if (newTabList) {
          const savedScroll = this.zoneTabScrollLeft.get(zoneId) ?? 0;
          if (savedScroll > 0) {
            newTabList.scrollLeft = savedScroll;
          }
          const cleanupStrip = attachTabStripControls(newTabList, {
            prevBtn: els.header.querySelector<HTMLButtonElement>('[data-tab-scroll="prev"]'),
            nextBtn: els.header.querySelector<HTMLButtonElement>('[data-tab-scroll="next"]'),
            overflowBtn: els.header.querySelector<HTMLButtonElement>('[data-tab-overflow]'),
            onOpenOverflow: (anchor) => this.openTabOverflowMenu(anchor, zoneId),
            itemSelector: '.dock-tab'
          });
          this.zoneTabCleanups.set(zoneId, cleanupStrip);

          if (this.revealNextActive.has(zoneId)) {
            this.revealNextActive.delete(zoneId);
            const activeTabEl = newTabList.querySelector<HTMLElement>('.dock-tab.active');
            if (activeTabEl) {
              requestAnimationFrame(() => scrollTabIntoView(activeTabEl, { behavior: 'auto' }));
            }
          }
        }
      }

      // Double-click empty space in tab bar to maximize/restore this zone
      els.header.ondblclick = (e) => {
        if ((e.target as HTMLElement).closest('button, select')) return;
        this.toggleMaximizeZone(zoneId);
      };

      els.header.querySelectorAll<HTMLButtonElement>('[data-rail-open]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.dataset.railOpen as DockPanelId;
          state.active = pid;
          state.collapsed = false;
          this.preMaximizeSnapshot = null;
          this.revealNextActive.add(zoneId);
          this.saveLayout();
          this.apply();
        });
      });

      els.header.querySelectorAll<HTMLButtonElement>('[data-dock-panel]').forEach((btn) => {
        const pid = btn.dataset.dockPanel as DockPanelId;
        btn.addEventListener('pointerdown', (e) => {
          this.beginPointerDrag(e, pid, zoneId, { tabEl: btn });
        });
        btn.addEventListener('click', (e) => {
          if (performance.now() < this.suppressClickUntil) {
            e.preventDefault();
            return;
          }
          if (e.shiftKey) {
            this.addPanelToZoneSplit(zoneId, pid);
            return;
          }
          if (state.active === pid && !state.collapsed) {
            scrollTabIntoView(btn, { behavior: 'smooth' });
            return;
          }
          const curVis = this.normalizeZoneVisible(state, zoneId);
          const curIdx = curVis.indexOf(pid);
          if (curIdx > 0) {
            // Swap clicked split pane with primary
            const nextVis = [...curVis];
            nextVis[curIdx] = nextVis[0];
            nextVis[0] = pid;
            state.visiblePanels = nextVis;
          } else {
            state.visiblePanels = [pid, ...curVis.slice(1)];
          }
          this.normalizeZoneVisible(state, zoneId);
          state.collapsed = false;
          this.preMaximizeSnapshot = null;
          this.revealNextActive.add(zoneId);
          this.saveLayout();
          this.apply();
        });
        btn.addEventListener('keydown', (e) => {
          const tabs = [...els.header.querySelectorAll<HTMLButtonElement>('.dock-tab')];
          const idx = tabs.indexOf(btn);
          if (idx === -1) return;

          if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) {
            e.preventDefault();
            const isRtl = getComputedStyle(btn.parentElement || btn).direction === 'rtl';
            if (e.key === 'Home') {
              this.reorderPanelInZone(zoneId, pid, 0, { focusTab: true });
            } else if (e.key === 'End') {
              this.reorderPanelInZone(zoneId, pid, state.panels.length - 1, { focusTab: true });
            } else {
              const dir: -1 | 1 =
                (e.key === 'ArrowLeft' && !isRtl) || (e.key === 'ArrowRight' && isRtl) ? -1 : 1;
              this.movePanelByOffset(zoneId, pid, dir, { focusTab: true });
            }
            return;
          }

          if (!e.altKey && !e.ctrlKey && !e.metaKey) {
            let nextIdx: number | null = null;
            if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
            else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
            else if (e.key === 'Home') nextIdx = 0;
            else if (e.key === 'End') nextIdx = tabs.length - 1;
            if (nextIdx !== null && tabs[nextIdx]) {
              e.preventDefault();
              tabs[nextIdx].focus();
              scrollTabIntoView(tabs[nextIdx], { behavior: 'auto' });
            }
          }
        });
        btn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.openTabContextMenu(e.clientX, e.clientY, pid, zoneId);
        });
      });

      els.header.querySelector<HTMLButtonElement>('[data-split-zone]')?.addEventListener('click', () => {
        this.toggleZoneSplit(zoneId);
      });

      els.header.querySelector<HTMLButtonElement>('[data-float-panel]')?.addEventListener('click', (e) => {
        const b = e.currentTarget as HTMLButtonElement;
        this.floatPanel(b.dataset.floatPanel as DockPanelId, b.dataset.floatFrom as DockZoneId);
      });

      els.header.querySelectorAll<HTMLButtonElement>('[data-move-active]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.movePanelToZone(btn.dataset.moveActive as DockPanelId, btn.dataset.moveTo as DockZoneId, false);
        });
      });

      els.header.querySelector<HTMLButtonElement>('[data-toggle-zone]')?.addEventListener('click', () => {
        this.toggleZoneCollapse(zoneId);
      });

      els.header.querySelector<HTMLButtonElement>('[data-close-center-split]')?.addEventListener('click', () => {
        this.toggleCenterSplit();
      });

      // Clear old inner split bars before mounting active panels
      els.body.querySelectorAll('.dock-inner-splitter, .dock-sec-bar, .dock-grid-cell-bar').forEach((n) => n.remove());

      const renderedVisible = isSplit ? visiblePanels : state.active && !collapsed ? [state.active] : [];
      const weights = state.paneWeights && state.paneWeights.length === renderedVisible.length ? state.paneWeights : renderedVisible.map(() => 1);
      state.paneWeights = weights;

      state.panels.forEach((pid) => {
        const panelEl = document.getElementById(PANEL_META[pid].elId);
        if (!panelEl) return;
        if (panelEl.parentElement !== els.body) {
          els.body.appendChild(panelEl);
        }
        const visIdx = renderedVisible.indexOf(pid);
        const isVisible = visIdx !== -1;
        panelEl.classList.toggle('dock-panel-active', isVisible);
        panelEl.classList.toggle('dock-panel-secondary', isSplit && visIdx > 0);
        panelEl.style.flex = isVisible && !isGridSplit ? `${weights[visIdx] || 1} 1 0px` : '';
        panelEl.style.order = isVisible ? String(visIdx * 2 + 1) : String(renderedVisible.length * 2 + 2);
      });

      if (isSplit && renderedVisible.length > 1) {
        const panelEls = renderedVisible.map((pid) => document.getElementById(PANEL_META[pid].elId));

        for (let i = 1; i < renderedVisible.length; i++) {
          const slotPid = renderedVisible[i];
          const prevEl = panelEls[i - 1];
          const currEl = panelEls[i];
          if (!prevEl || !currEl) continue;

          const secMeta = PANEL_META[slotPid];
          const splitter = document.createElement('div');
          splitter.className = `dock-inner-splitter ${isGridSplit ? 'grid-hdr' : isHorizontalSplit ? 'horizontal' : 'vertical'}`;
          splitter.style.order = String(i * 2);
          splitter.title = isGridSplit
            ? 'Drag title to undock/move panel'
            : 'Drag bar to resize · Double-click to equalize · Drag title to undock/move panel';

          const secBar = document.createElement('div');
          secBar.className = 'dock-sec-bar';
          secBar.innerHTML = `
            <span class="dock-sec-title" data-drag-sec="${slotPid}" title="Drag '${escapeHtml(secMeta.label)}' to any dock zone or float" style="display:inline-flex;align-items:center;gap:5px">${renderDockPanelIcon(slotPid, 12)} ${escapeHtml(secMeta.label)}</span>
            <div class="dock-zone-actions">
              <select class="dock-sec-select" aria-label="Switch split panel ${i + 1}">
                ${(Object.keys(PANEL_META) as DockPanelId[])
                  .map((p) => `<option value="${p}"${p === slotPid ? ' selected' : ''}>${escapeHtml(PANEL_META[p].label)}</option>`)
                  .join('')}
              </select>
              <button type="button" class="dock-icon-btn" data-swap-sec="${i}" title="Swap with primary pane">⇄</button>
              <button type="button" class="dock-icon-btn" data-float-sec="${slotPid}" title="Float ${escapeHtml(secMeta.label)}">❐</button>
              <button type="button" class="dock-icon-btn" data-close-sec="${slotPid}" title="Close split pane">×</button>
            </div>
          `;
          splitter.appendChild(secBar);

          secBar.querySelector<HTMLElement>('[data-drag-sec]')?.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            this.beginPointerDrag(e, slotPid, zoneId);
          });
          secBar.querySelector<HTMLSelectElement>('.dock-sec-select')?.addEventListener('change', (e) => {
            this.replaceZoneSplitSlot(zoneId, i, (e.target as HTMLSelectElement).value as DockPanelId);
          });
          secBar.querySelector<HTMLButtonElement>('[data-swap-sec]')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.swapZoneSplitWithPrimary(zoneId, i);
          });
          secBar.querySelector<HTMLButtonElement>('[data-float-sec]')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.floatPanel(slotPid, zoneId);
          });
          secBar.querySelector<HTMLButtonElement>('[data-close-sec]')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removePanelFromZoneSplit(zoneId, slotPid);
          });

          if (!isGridSplit) {
            const leftIdx = i - 1;
            splitter.addEventListener('dblclick', (e) => {
              if ((e.target as HTMLElement).closest('button, select, [data-drag-sec]')) return;
              this.equalizeZoneSplitWeights(zoneId);
            });
            splitter.addEventListener('pointerdown', (e) => {
              if ((e.target as HTMLElement).closest('button, select, [data-drag-sec]')) return;
              e.preventDefault();
              splitter.classList.add('active');
              const startPos = isHorizontalSplit ? e.clientX : e.clientY;
              const prevRect = prevEl.getBoundingClientRect();
              const currRect = currEl.getBoundingClientRect();
              const prevSize = isHorizontalSplit ? prevRect.width : prevRect.height;
              const currSize = isHorizontalSplit ? currRect.width : currRect.height;
              const combinedPx = Math.max(100, prevSize + currSize);
              const wA = weights[leftIdx] || 1;
              const wB = weights[i] || 1;
              const combinedW = wA + wB;

              const onMove = (ev: PointerEvent) => {
                const delta = (isHorizontalSplit ? ev.clientX : ev.clientY) - startPos;
                const minPx = Math.min(90, combinedPx * 0.25);
                const nextPrevPx = Math.max(minPx, Math.min(combinedPx - minPx, prevSize + delta));
                const frac = nextPrevPx / combinedPx;
                weights[leftIdx] = Math.max(0.15, combinedW * frac);
                weights[i] = Math.max(0.15, combinedW * (1 - frac));
                if (renderedVisible.length === 2) state.splitRatio = frac;
                prevEl.style.flex = `${weights[leftIdx]} 1 0px`;
                currEl.style.flex = `${weights[i]} 1 0px`;
                this.onLayoutChange();
              };
              const onUp = () => {
                splitter.classList.remove('active');
                this.saveLayout();
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
            });
          }

          els.body.appendChild(splitter);
        }
      }
    }

    this.renderFloatingWindows();

    const presetSel = document.getElementById('layoutPresetSelect') as HTMLSelectElement | null;
    if (presetSel) presetSel.value = this.layout.preset;

    const splitCenterBtn = document.getElementById('splitCenterBtn');
    if (splitCenterBtn) {
      const open = !this.layout.zones.centerSplit.collapsed && this.layout.zones.centerSplit.panels.length > 0;
      splitCenterBtn.classList.toggle('btn-primary', open);
    }

    this.onLayoutChange();
  }

  private renderFloatingWindows(): void {
    let host = document.getElementById('floatingDockHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'floatingDockHost';
      host.className = 'floating-dock-host';
      document.body.appendChild(host);
    }
    const pool = document.getElementById('dockPanelsPool');
    host.querySelectorAll('.dock-panel').forEach((p) => {
      if (pool) pool.appendChild(p);
    });
    host.innerHTML = '';

    for (const f of this.layout.floating ?? []) {
      const meta = PANEL_META[f.panelId];
      const panelEl = document.getElementById(meta.elId);
      if (!panelEl) continue;

      const win = document.createElement('section');
      win.className = 'dock-float-win';
      win.style.left = `${f.x}px`;
      win.style.top = `${f.y}px`;
      win.style.width = `${f.width}px`;
      win.style.height = `${f.height}px`;
      win.style.zIndex = String(f.zIndex ?? ++this.topFloatZ);

      win.addEventListener('pointerdown', () => {
        f.zIndex = ++this.topFloatZ;
        win.style.zIndex = String(f.zIndex);
      });

      const hdr = document.createElement('div');
      hdr.className = 'dock-float-header';
      hdr.title = 'Drag header to move or drop onto any dock zone to re-dock';
      hdr.innerHTML = `
        <span class="dock-float-title" style="display:inline-flex;align-items:center;gap:5px">${renderDockPanelIcon(f.panelId, 13)} ${escapeHtml(meta.label)}</span>
        <div class="dock-zone-actions">
          <button type="button" class="dock-icon-btn" data-dock-back="left" title="Dock to Left">${renderIcon('sidebarLeft', { size: 12 })}</button>
          <button type="button" class="dock-icon-btn" data-dock-back="centerSplit" title="Dock Beside Canvas">${renderIcon('splitView', { size: 12 })}</button>
          <button type="button" class="dock-icon-btn" data-dock-back="right" title="Dock to Right">${renderIcon('sidebarRight', { size: 12 })}</button>
          <button type="button" class="dock-icon-btn" data-dock-back="bottom" title="Dock to Bottom">${renderIcon('layout', { size: 12 })}</button>
          <button type="button" class="dock-icon-btn" data-dock-close="1" title="Return to dock">${renderIcon('close', { size: 12 })}</button>
        </div>
      `;

      const body = document.createElement('div');
      body.className = 'dock-float-body';
      panelEl.classList.add('dock-panel-active');
      panelEl.classList.remove('dock-panel-secondary');
      panelEl.style.flex = '1 1 auto';
      panelEl.style.order = '';
      body.appendChild(panelEl);

      win.appendChild(hdr);
      win.appendChild(body);
      const resizerCorner = document.createElement('div');
      resizerCorner.className = 'dock-float-resizer';
      resizerCorner.title = 'Drag to resize floating window';
      resizerCorner.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const startX = e.clientX;
        const startY = e.clientY;
        const startW = f.width;
        const startH = f.height;
        const onMove = (ev: PointerEvent) => {
          f.width = Math.max(260, Math.min(window.innerWidth - 32, Math.round(startW + (ev.clientX - startX))));
          f.height = Math.max(200, Math.min(window.innerHeight - 56, Math.round(startH + (ev.clientY - startY))));
          win.style.width = `${f.width}px`;
          win.style.height = `${f.height}px`;
          this.onLayoutChange();
        };
        const onUp = () => {
          this.saveLayout();
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
      win.appendChild(resizerCorner);
      host.appendChild(win);

      // Drag floating window header to move OR snap-dock into any zone with live preview & compass!
      hdr.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        f.zIndex = ++this.topFloatZ;
        win.style.zIndex = String(f.zIndex);
        this.beginPointerDrag(e, f.panelId, 'floating', { floatWinEl: win, floatState: f });
      });

      hdr.querySelectorAll<HTMLButtonElement>('[data-dock-back]').forEach((b) => {
        b.addEventListener('click', () => {
          this.dockFloatingPanel(f.panelId, b.dataset.dockBack as DockZoneId);
        });
      });
      hdr.querySelector<HTMLButtonElement>('[data-dock-close]')?.addEventListener('click', () => {
        this.dockFloatingPanel(f.panelId);
      });
    }
  }

  private initSplitters(): void {
    const bindResize = (resizerId: string, zoneId: DockZoneId) => {
      const resizer = document.getElementById(resizerId);
      if (!resizer) return;
      resizer.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        resizer.classList.add('active');
        const startX = e.clientX;
        const startY = e.clientY;
        const startSize = this.layout.zones[zoneId].size;

        const onMove = (ev: PointerEvent) => {
          let next = startSize;
          if (zoneId === 'left') next = Math.max(196, Math.min(440, startSize + (ev.clientX - startX)));
          else if (zoneId === 'right') next = Math.max(260, Math.min(760, startSize - (ev.clientX - startX)));
          else if (zoneId === 'centerSplit') next = Math.max(220, Math.min(720, startSize - (ev.clientX - startX)));
          else next = Math.max(96, Math.min(440, startSize - (ev.clientY - startY)));

          this.layout.zones[zoneId].size = Math.round(next);
          const el = this.getZoneEl(zoneId);
          if (zoneId === 'bottom') el.style.height = `${this.layout.zones[zoneId].size}px`;
          else el.style.width = `${this.layout.zones[zoneId].size}px`;
          this.onLayoutChange();
        };

        const onUp = () => {
          resizer.classList.remove('active');
          this.saveLayout();
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    };

    bindResize('leftResizer', 'left');
    bindResize('rightResizer', 'right');
    bindResize('bottomResizer', 'bottom');
    bindResize('centerSplitResizer', 'centerSplit');
  }
}
