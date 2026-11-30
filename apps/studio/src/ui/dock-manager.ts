import { escapeHtml } from '@leanui/core';
import { getRequiredEl } from './dom.js';

export type DockZoneId = 'left' | 'right' | 'bottom' | 'centerSplit';
export type DockPanelId =
  | 'explorer'
  | 'palette'
  | 'inspector'
  | 'preview'
  | 'monitor'
  | 'debug'
  | 'proofs'
  | 'lean'
  | 'html'
  | 'tsx'
  | 'uno'
  | 'ferro'
  | 'console'
  | 'mcp';
export type DockPresetKey = 'ide' | 'graph' | 'design' | 'architecture';

interface DockZoneState {
  panels: DockPanelId[];
  active: DockPanelId | null;
  secondaryActive: DockPanelId | null;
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
  | { kind: 'tab-insert'; zoneId: DockZoneId; insertIndex: number; caretRect: { x: number; y: number; h: number }; label: string }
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
  monitor: { label: 'Timeline', short: 'Trace', icon: '⏱', elId: 'panel-monitor' },
  debug: { label: 'Debug', short: 'Dbg', icon: '⌖', elId: 'panel-debug' },
  proofs: { label: 'Proofs', short: 'Proof', icon: '✓', elId: 'panel-proofs' },
  lean: { label: 'Lean 4', short: 'Lean', icon: 'λ', elId: 'panel-lean' },
  html: { label: 'HTML', short: 'HTML', icon: '◇', elId: 'panel-html' },
  tsx: { label: 'React', short: 'TSX', icon: '⚛', elId: 'panel-tsx' },
  uno: { label: 'Uno 7', short: 'Uno', icon: '⚡', elId: 'panel-uno' },
  ferro: { label: 'FerroUI', short: 'Ferro', icon: '🦀', elId: 'panel-ferro' },
  console: { label: 'Console', short: 'Log', icon: '▤', elId: 'panel-console' },
  mcp: { label: 'Agent & MCP', short: 'AI/MCP', icon: '🤖', elId: 'panel-mcp' }
};

const ZONE_LABELS: Record<DockZoneId, string> = {
  left: 'Left Dock',
  right: 'Right Dock',
  bottom: 'Bottom Dock',
  centerSplit: 'Center Split'
};

const STORAGE_KEY = 'leanui_dock_layout_v9';

export function getPresetLayout(preset: DockPresetKey): DockLayoutState {
  switch (preset) {
    case 'graph':
      return {
        preset: 'graph',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'palette', secondaryActive: null, splitRatio: 0.52, collapsed: false, size: 244 },
          right: { panels: ['preview', 'mcp', 'monitor', 'proofs', 'lean', 'html', 'tsx', 'uno', 'ferro'], active: 'preview', secondaryActive: 'monitor', splitRatio: 0.52, collapsed: true, size: 420 },
          bottom: { panels: ['console', 'debug'], active: 'console', secondaryActive: null, splitRatio: 0.55, collapsed: true, size: 156 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 360 }
        },
        floating: []
      };
    case 'design':
      return {
        preset: 'design',
        zones: {
          left: { panels: ['explorer', 'palette'], active: 'palette', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 248 },
          right: { panels: ['preview', 'mcp', 'monitor', 'inspector', 'proofs', 'lean', 'html', 'tsx', 'uno', 'ferro'], active: 'preview', secondaryActive: 'monitor', splitRatio: 0.52, collapsed: false, size: 470 },
          bottom: { panels: ['debug', 'console'], active: 'debug', secondaryActive: 'console', splitRatio: 0.52, collapsed: false, size: 164 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 360 }
        },
        floating: []
      };
    case 'architecture':
      return {
        preset: 'architecture',
        zones: {
          left: { panels: ['explorer', 'inspector', 'palette'], active: 'explorer', secondaryActive: 'inspector', splitRatio: 0.54, collapsed: false, size: 272 },
          right: { panels: ['proofs', 'mcp', 'lean', 'html', 'tsx', 'uno', 'ferro'], active: 'proofs', secondaryActive: 'lean', splitRatio: 0.48, collapsed: false, size: 468 },
          bottom: { panels: ['debug', 'monitor', 'console'], active: 'debug', secondaryActive: 'monitor', splitRatio: 0.5, collapsed: false, size: 185 },
          centerSplit: { panels: ['preview'], active: 'preview', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 360 }
        },
        floating: []
      };
    case 'ide':
    default:
      return {
        preset: 'ide',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'explorer', secondaryActive: 'inspector', splitRatio: 0.54, collapsed: false, size: 264 },
          right: { panels: ['preview', 'mcp', 'monitor', 'proofs', 'lean', 'html', 'tsx', 'uno', 'ferro'], active: 'preview', secondaryActive: 'monitor', splitRatio: 0.48, collapsed: false, size: 438 },
          bottom: { panels: ['console', 'debug'], active: 'console', secondaryActive: null, splitRatio: 0.54, collapsed: false, size: 154 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 360 }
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
  private activeDrag: {
    panelId: DockPanelId;
    sourceZone: DockZoneId | 'floating';
    fromFloating?: FloatingPanelState;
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

    document.addEventListener('pointerdown', (e) => {
      if (!this.tabContextMenuEl.hidden && !this.tabContextMenuEl.contains(e.target as Node)) {
        this.tabContextMenuEl.hidden = true;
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
    }

    const fallbackZone: Record<DockPanelId, DockZoneId> = {
      explorer: 'left',
      palette: 'left',
      inspector: 'left',
      preview: 'right',
      monitor: 'right',
      debug: 'bottom',
      proofs: 'right',
      lean: 'right',
      html: 'right',
      tsx: 'right',
      uno: 'right',
      ferro: 'right',
      console: 'bottom',
      mcp: 'bottom'
    };

    for (const pid of validIds) {
      if (!seen.has(pid)) {
        const z = this.layout.zones[fallbackZone[pid]];
        z.panels.push(pid);
        if (!z.active) z.active = pid;
      }
    }
  }

  private saveLayout(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.layout));
    } catch {
      // Ignore quota errors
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
      ? [preferredPanel, 'lean', 'preview', 'debug', 'monitor', 'proofs', 'html', 'tsx']
      : ['lean', 'preview', 'debug', 'monitor', 'proofs', 'html', 'tsx'];
    const target = pickOrder.find((p) => p in PANEL_META) ?? 'lean';
    this.movePanelToZone(target, 'centerSplit', false);
    return true;
  }

  public toggleZoneSplit(zoneId: DockZoneId): void {
    const zone = this.layout.zones[zoneId];
    if (zone.secondaryActive) {
      zone.secondaryActive = null;
    } else {
      let candidate = zone.panels.find((p) => p !== zone.active) ?? null;
      if (!candidate) {
        const donorOrder: DockPanelId[] = ['monitor', 'debug', 'inspector', 'proofs', 'lean', 'mcp', 'palette', 'preview', 'console'];
        for (const pid of donorOrder) {
          if (pid !== zone.active) {
            this.removePanelEverywhere(pid);
            zone.panels.push(pid);
            candidate = pid;
            break;
          }
        }
      }
      zone.secondaryActive = candidate;
      zone.collapsed = false;
    }
    this.saveLayout();
    this.apply();
  }

  public setSecondaryPanel(zoneId: DockZoneId, panelId: DockPanelId): void {
    const zone = this.layout.zones[zoneId];
    if (!zone.panels.includes(panelId)) {
      this.removePanelEverywhere(panelId);
      zone.panels.push(panelId);
    }
    if (zone.active === panelId) {
      zone.active = zone.panels.find((p) => p !== panelId) ?? panelId;
    }
    zone.secondaryActive = zone.active === panelId ? null : panelId;
    zone.collapsed = false;
    this.saveLayout();
    this.apply();
  }

  private removePanelEverywhere(panelId: DockPanelId): void {
    this.layout.floating = (this.layout.floating ?? []).filter((f) => f.panelId !== panelId);
    for (const zId of ALL_ZONES) {
      const z = this.layout.zones[zId];
      const idx = z.panels.indexOf(panelId);
      if (idx !== -1) {
        z.panels.splice(idx, 1);
        if (z.active === panelId) z.active = z.panels[0] ?? null;
        if (z.secondaryActive === panelId) z.secondaryActive = null;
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
        if (opts?.promoteFromSplit || isNarrow || zone.secondaryActive !== panelId) {
          if (zone.secondaryActive === panelId && (opts?.promoteFromSplit || isNarrow)) {
            zone.secondaryActive = zone.active !== panelId ? zone.active : null;
          }
          zone.active = panelId;
        }
        zone.collapsed = false;
        this.preMaximizeSnapshot = null;
        this.saveLayout();
        this.apply();
        return;
      }
    }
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

    if (asSplitSecondary && prevActive && prevActive !== panelId && target.panels.includes(prevActive)) {
      target.active = prevActive;
      target.secondaryActive = panelId;
    } else if (opts?.asSplitPrimary && prevActive && prevActive !== panelId && target.panels.includes(prevActive)) {
      target.active = panelId;
      target.secondaryActive = prevActive;
    } else {
      target.active = panelId;
      if (target.secondaryActive === panelId) target.secondaryActive = null;
    }

    target.collapsed = false;
    this.preMaximizeSnapshot = null;
    this.saveLayout();
    this.apply();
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
      const hr = hdr.getBoundingClientRect();
      if (hr.width <= 44 || hr.height <= 0) continue;
      if (clientX >= hr.left && clientX <= hr.right && clientY >= hr.top - 4 && clientY <= hr.bottom + 4) {
        const tabs = [...hdr.querySelectorAll<HTMLElement>('.dock-tab')];
        let insertIndex = tabs.length;
        let caretX = hr.left + 8;
        for (let i = 0; i < tabs.length; i++) {
          const tr = tabs[i].getBoundingClientRect();
          const mid = tr.left + tr.width / 2;
          if (clientX < mid) {
            insertIndex = i;
            caretX = tr.left - 1;
            break;
          }
          caretX = tr.right + 1;
        }
        const beforeName = tabs[insertIndex]?.textContent?.trim();
        const label = beforeName ? `Insert before '${beforeName}'` : `Add tab to ${ZONE_LABELS[zId]}`;
        return {
          action: {
            kind: 'tab-insert',
            zoneId: zId,
            insertIndex,
            caretRect: { x: caretX, y: hr.top + 4, h: hr.height - 8 },
            label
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
   */
  private beginPointerDrag(
    e: PointerEvent,
    panelId: DockPanelId,
    sourceZone: DockZoneId | 'floating',
    opts?: { floatWinEl?: HTMLElement; floatState?: FloatingPanelState }
  ): void {
    if (e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origFloatX = opts?.floatState?.x ?? 0;
    const origFloatY = opts?.floatState?.y ?? 0;
    let dragging = false;

    const meta = PANEL_META[panelId];

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!dragging && dist < 6) return;
      if (!dragging) {
        dragging = true;
        document.body.classList.add('dock-dragging');
        this.activeDrag = {
          panelId,
          sourceZone,
          fromFloating: opts?.floatState,
          currentAction: null,
          hoveredZone: null
        };
      }

      // If dragging a floating window, move the live window directly too
      if (opts?.floatWinEl && opts.floatState) {
        opts.floatState.x = Math.max(8, Math.min(window.innerWidth - 120, origFloatX + (ev.clientX - startX)));
        opts.floatState.y = Math.max(46, Math.min(window.innerHeight - 60, origFloatY + (ev.clientY - startY)));
        opts.floatWinEl.style.left = `${opts.floatState.x}px`;
        opts.floatWinEl.style.top = `${opts.floatState.y}px`;
      }

      const hit = this.computeDropTarget(ev.clientX, ev.clientY, panelId);
      this.activeDrag!.currentAction = hit.action;
      this.activeDrag!.hoveredZone = hit.compassZone;

      // Update Ghost Pill Preview
      this.dragGhostEl.hidden = false;
      this.dragGhostEl.style.transform = `translate3d(${Math.round(ev.clientX + 14)}px, ${Math.round(ev.clientY + 12)}px, 0)`;
      this.dragGhostEl.innerHTML = `
        <span class="dock-ghost-head">${meta.icon} <strong>${escapeHtml(meta.label)}</strong></span>
        <span class="dock-ghost-sub">${escapeHtml(hit.action.label)}</span>
      `;

      // Update Tab Caret OR Geometric Drop Preview Rectangle
      if (hit.action.kind === 'tab-insert') {
        this.dropPreviewEl.hidden = true;
        this.tabCaretEl.hidden = false;
        this.tabCaretEl.style.left = `${Math.round(hit.action.caretRect.x)}px`;
        this.tabCaretEl.style.top = `${Math.round(hit.action.caretRect.y)}px`;
        this.tabCaretEl.style.height = `${Math.round(hit.action.caretRect.h)}px`;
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

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      document.body.classList.remove('dock-dragging');
      this.dragGhostEl.hidden = true;
      this.dropPreviewEl.hidden = true;
      this.tabCaretEl.hidden = true;
      this.compassEl.hidden = true;
    };

    const onCancel = () => {
      cleanup();
      this.activeDrag = null;
    };

    const onUp = () => {
      const drag = this.activeDrag;
      cleanup();
      this.activeDrag = null;
      if (!dragging || !drag?.currentAction) return;

      const act = drag.currentAction;
      if (act.kind === 'tab-insert') {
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

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  private openTabContextMenu(clientX: number, clientY: number, panelId: DockPanelId, zoneId: DockZoneId): void {
    const meta = PANEL_META[panelId];
    const menu = this.tabContextMenuEl;
    const isMax = this.maximizedZone?.zoneId === zoneId;
    menu.innerHTML = `
      <div class="dock-ctx-head">${meta.icon} ${escapeHtml(meta.label)}</div>
      <button type="button" class="dock-ctx-item" data-dctx="split">⊟ Split Pane in ${escapeHtml(ZONE_LABELS[zoneId])}</button>
      <button type="button" class="dock-ctx-item" data-dctx="float">❐ Pop Out as Floating Window</button>
      <div class="dock-ctx-sep"></div>
      ${ALL_ZONES.filter((z) => z !== zoneId)
        .map((z) => `<button type="button" class="dock-ctx-item" data-dctx="move:${z}">→ Move to ${escapeHtml(ZONE_LABELS[z])}</button>`)
        .join('')}
      <div class="dock-ctx-sep"></div>
      <button type="button" class="dock-ctx-item" data-dctx="max">${isMax ? '⤡ Restore Zone Size' : '⤢ Maximize Zone'}</button>
      <button type="button" class="dock-ctx-item" data-dctx="reset">↺ Reset Default Dock Layout</button>
    `;
    menu.hidden = false;
    menu.style.left = `${Math.min(window.innerWidth - 216, clientX)}px`;
    menu.style.top = `${Math.min(window.innerHeight - 260, clientY)}px`;

    menu.querySelectorAll<HTMLButtonElement>('[data-dctx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.dctx!;
        menu.hidden = true;
        if (act === 'split') this.setSecondaryPanel(zoneId, panelId);
        else if (act === 'float') this.floatPanel(panelId, zoneId);
        else if (act.startsWith('move:')) this.movePanelToZone(panelId, act.slice(5) as DockZoneId, false);
        else if (act === 'max') this.toggleMaximizeZone(zoneId);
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
      const isSplit = Boolean(!collapsed && !isNarrow && state.secondaryActive && state.secondaryActive !== state.active);
      const isHorizontalSplit = zoneId === 'bottom';

      els.el.classList.toggle('collapsed', collapsed);
      els.resizer.classList.toggle('hidden', collapsed);
      els.body.classList.toggle('dock-split-body', isSplit);
      els.body.classList.toggle('dock-split-horizontal', isSplit && isHorizontalSplit);
      els.body.classList.toggle('dock-split-vertical', isSplit && !isHorizontalSplit);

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

      // Collapsed Side Dock Activity Rail
      if (collapsed && (zoneId === 'left' || zoneId === 'right')) {
        const railItems = state.panels
          .map((pid) => {
            const m = PANEL_META[pid];
            const isLast = state.active === pid;
            return `<button type="button" class="dock-rail-btn${isLast ? ' last-active' : ''}" data-rail-open="${pid}" title="Open ${escapeHtml(m.label)}">
              <span class="dock-rail-ico">${m.icon}</span>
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
            const isActive = !collapsed && state.active === pid;
            const isSec = isSplit && state.secondaryActive === pid;
            return `<button type="button" class="dock-tab${isActive ? ' active' : ''}${isSec ? ' split-active' : ''}" data-dock-panel="${pid}" title="${escapeHtml(m.label)} — Drag to reorder/dock/float · Shift+Click to split · Right-click for menu">
              <span class="dock-tab-ico">${m.icon}</span>
              <span class="dock-tab-lbl">${escapeHtml(m.label)}</span>
              ${isSec ? `<span class="dock-tab-split-tag">2</span>` : ''}
            </button>`;
          })
          .join('');

        const showDesktopChrome = !isNarrow || zoneId === 'bottom';
        const splitBtnHtml =
          !collapsed && !isNarrow
            ? `<button type="button" class="dock-icon-btn${isSplit ? ' active' : ''}" data-split-zone="${zoneId}" title="${isSplit ? 'Unsplit panes' : isHorizontalSplit ? 'Split horizontally (2 panes side-by-side)' : 'Split vertically (2 panes stacked)'}">${isHorizontalSplit ? '◫' : '⊟'}</button>`
            : '';

        const floatBtnHtml =
          state.active && !collapsed && !isNarrow
            ? `<button type="button" class="dock-icon-btn" data-float-panel="${state.active}" data-float-from="${zoneId}" title="Pop out '${PANEL_META[state.active].label}' as floating window">❐</button>`
            : '';

        const moveBtnsHtml =
          state.active && !collapsed && !isNarrow
            ? moveTargets
                .map(
                  (tz) =>
                    `<button type="button" class="dock-icon-btn" data-move-active="${state.active}" data-move-to="${tz}" title="Move '${PANEL_META[state.active!].label}' → ${zoneIcons[tz].title}">${zoneIcons[tz].ico}</button>`
                )
                .join('')
            : '';

        const closeBtnHtml = !showDesktopChrome
          ? ''
          : zoneId === 'centerSplit'
            ? `<button type="button" class="dock-icon-btn" data-close-center-split="1" title="Close Center Split">×</button>`
            : `<button type="button" class="dock-icon-btn" data-toggle-zone="${zoneId}" title="${collapsed ? 'Expand dock' : 'Collapse to icon rail'}">${collapsed ? '□' : '—'}</button>`;

        els.header.innerHTML = `
          <div class="dock-tab-list">${tabsHtml || `<span class="dock-empty-lbl">Drop panel here</span>`}</div>
          <div class="dock-zone-actions">
            ${moveBtnsHtml ? `<span class="dock-move-cluster">${moveBtnsHtml}</span>` : ''}
            ${splitBtnHtml}
            ${floatBtnHtml}
            ${closeBtnHtml}
          </div>
        `;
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
          this.saveLayout();
          this.apply();
        });
      });

      els.header.querySelectorAll<HTMLButtonElement>('[data-dock-panel]').forEach((btn) => {
        const pid = btn.dataset.dockPanel as DockPanelId;
        btn.addEventListener('pointerdown', (e) => {
          this.beginPointerDrag(e, pid, zoneId);
        });
        btn.addEventListener('click', (e) => {
          if (e.shiftKey) {
            this.setSecondaryPanel(zoneId, pid);
            return;
          }
          if (state.active === pid && !state.collapsed) return;
          if (state.secondaryActive === pid) {
            state.secondaryActive = state.active;
          }
          state.active = pid;
          state.collapsed = false;
          this.preMaximizeSnapshot = null;
          this.saveLayout();
          this.apply();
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
      els.body.querySelectorAll('.dock-inner-splitter, .dock-sec-bar').forEach((n) => n.remove());

      const primaryEl = state.active ? document.getElementById(PANEL_META[state.active].elId) : null;
      const secondaryEl = isSplit && state.secondaryActive ? document.getElementById(PANEL_META[state.secondaryActive].elId) : null;

      state.panels.forEach((pid) => {
        const panelEl = document.getElementById(PANEL_META[pid].elId);
        if (!panelEl) return;
        if (panelEl.parentElement !== els.body) {
          els.body.appendChild(panelEl);
        }
        const isPrimary = !collapsed && state.active === pid;
        const isSecondary = isSplit && state.secondaryActive === pid;
        panelEl.classList.toggle('dock-panel-active', isPrimary || isSecondary);
        panelEl.classList.toggle('dock-panel-secondary', isSecondary);
        panelEl.style.flex = '';
        panelEl.style.order = isPrimary ? '1' : isSecondary ? '3' : '4';
      });

      if (isSplit && primaryEl && secondaryEl && state.secondaryActive) {
        const ratio = Math.min(0.8, Math.max(0.2, state.splitRatio || 0.52));
        primaryEl.style.flex = `${ratio} 1 0px`;
        secondaryEl.style.flex = `${1 - ratio} 1 0px`;

        const splitter = document.createElement('div');
        splitter.className = `dock-inner-splitter ${isHorizontalSplit ? 'horizontal' : 'vertical'}`;
        splitter.style.order = '2';
        splitter.title = 'Drag bar to resize · Drag title to undock/move panel';

        const secMeta = PANEL_META[state.secondaryActive];
        const secBar = document.createElement('div');
        secBar.className = 'dock-sec-bar';
        secBar.innerHTML = `
          <span class="dock-sec-title" data-drag-sec="${state.secondaryActive}" title="Drag '${escapeHtml(secMeta.label)}' to any dock zone or float">${secMeta.icon} ${escapeHtml(secMeta.label)}</span>
          <div class="dock-zone-actions">
            <select class="dock-sec-select" aria-label="Switch secondary split panel">
              ${(Object.keys(PANEL_META) as DockPanelId[])
                .filter((p) => p !== state.active)
                .map((p) => `<option value="${p}"${p === state.secondaryActive ? ' selected' : ''}>${PANEL_META[p].icon} ${escapeHtml(PANEL_META[p].label)}</option>`)
                .join('')}
            </select>
            <button type="button" class="dock-icon-btn" data-float-sec="${state.secondaryActive}" title="Float ${escapeHtml(secMeta.label)}">❐</button>
            <button type="button" class="dock-icon-btn" data-close-sec="1" title="Close split pane">×</button>
          </div>
        `;
        splitter.appendChild(secBar);

        secBar.querySelector<HTMLElement>('[data-drag-sec]')?.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          this.beginPointerDrag(e, state.secondaryActive!, zoneId);
        });
        secBar.querySelector<HTMLSelectElement>('.dock-sec-select')?.addEventListener('change', (e) => {
          this.setSecondaryPanel(zoneId, (e.target as HTMLSelectElement).value as DockPanelId);
        });
        secBar.querySelector<HTMLButtonElement>('[data-float-sec]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          this.floatPanel((e.currentTarget as HTMLButtonElement).dataset.floatSec as DockPanelId, zoneId);
        });
        secBar.querySelector<HTMLButtonElement>('[data-close-sec]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          state.secondaryActive = null;
          this.saveLayout();
          this.apply();
        });

        splitter.addEventListener('pointerdown', (e) => {
          if ((e.target as HTMLElement).closest('button, select, [data-drag-sec]')) return;
          e.preventDefault();
          splitter.classList.add('active');
          const rect = els.body.getBoundingClientRect();
          const onMove = (ev: PointerEvent) => {
            const rawRatio = isHorizontalSplit
              ? (ev.clientX - rect.left) / Math.max(120, rect.width)
              : (ev.clientY - rect.top) / Math.max(120, rect.height);
            const clamped = Math.min(0.8, Math.max(0.2, rawRatio));
            state.splitRatio = clamped;
            primaryEl.style.flex = `${clamped} 1 0px`;
            secondaryEl.style.flex = `${1 - clamped} 1 0px`;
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

        els.body.appendChild(splitter);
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
        <span class="dock-float-title">${meta.icon} ${escapeHtml(meta.label)}</span>
        <div class="dock-zone-actions">
          <button type="button" class="dock-icon-btn" data-dock-back="left" title="Dock to Left">◧</button>
          <button type="button" class="dock-icon-btn" data-dock-back="centerSplit" title="Dock Beside Canvas">◫</button>
          <button type="button" class="dock-icon-btn" data-dock-back="right" title="Dock to Right">◨</button>
          <button type="button" class="dock-icon-btn" data-dock-back="bottom" title="Dock to Bottom">⬓</button>
          <button type="button" class="dock-icon-btn" data-dock-close="1" title="Return to dock">×</button>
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
