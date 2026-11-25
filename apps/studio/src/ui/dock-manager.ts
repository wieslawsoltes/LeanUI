import { escapeHtml } from '@leanui/core';
import { getRequiredEl } from './dom.js';

export type DockZoneId = 'left' | 'right' | 'bottom' | 'centerSplit';
export type DockPanelId =
  | 'explorer'
  | 'palette'
  | 'inspector'
  | 'preview'
  | 'monitor'
  | 'proofs'
  | 'lean'
  | 'html'
  | 'tsx'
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
}

export interface DockLayoutState {
  preset: DockPresetKey;
  zones: Record<DockZoneId, DockZoneState>;
  floating: FloatingPanelState[];
}

const ALL_ZONES: DockZoneId[] = ['left', 'right', 'bottom', 'centerSplit'];

const PANEL_META: Record<DockPanelId, { label: string; short: string; icon: string; elId: string }> = {
  explorer: { label: 'Solution', short: 'Sln', icon: '⊞', elId: 'panel-explorer' },
  palette: { label: 'Palette', short: 'Add', icon: '◈', elId: 'panel-palette' },
  inspector: { label: 'Inspector', short: 'Props', icon: '⚙', elId: 'panel-inspector' },
  preview: { label: 'Preview', short: 'UI', icon: '▶', elId: 'panel-preview' },
  monitor: { label: 'Timeline', short: 'Trace', icon: '⏱', elId: 'panel-monitor' },
  proofs: { label: 'Proofs', short: 'Proof', icon: '✓', elId: 'panel-proofs' },
  lean: { label: 'Lean 4', short: 'Lean', icon: 'λ', elId: 'panel-lean' },
  html: { label: 'HTML', short: 'HTML', icon: '◇', elId: 'panel-html' },
  tsx: { label: 'React', short: 'TSX', icon: '⚛', elId: 'panel-tsx' },
  console: { label: 'Console', short: 'Log', icon: '▤', elId: 'panel-console' },
  mcp: { label: 'MCP', short: 'MCP', icon: '🔌', elId: 'panel-mcp' }
};

const STORAGE_KEY = 'leanui_dock_layout_v5';

export function getPresetLayout(preset: DockPresetKey): DockLayoutState {
  switch (preset) {
    case 'graph':
      return {
        preset: 'graph',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'palette', secondaryActive: null, splitRatio: 0.52, collapsed: false, size: 244 },
          right: { panels: ['preview', 'monitor', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', secondaryActive: 'monitor', splitRatio: 0.52, collapsed: true, size: 420 },
          bottom: { panels: ['console', 'mcp'], active: 'console', secondaryActive: null, splitRatio: 0.55, collapsed: true, size: 156 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 360 }
        },
        floating: []
      };
    case 'design':
      return {
        preset: 'design',
        zones: {
          left: { panels: ['explorer', 'palette'], active: 'palette', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 248 },
          right: { panels: ['preview', 'monitor', 'inspector', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', secondaryActive: 'monitor', splitRatio: 0.52, collapsed: false, size: 470 },
          bottom: { panels: ['console', 'mcp'], active: 'console', secondaryActive: 'mcp', splitRatio: 0.55, collapsed: false, size: 156 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 360 }
        },
        floating: []
      };
    case 'architecture':
      return {
        preset: 'architecture',
        zones: {
          left: { panels: ['explorer', 'inspector', 'palette'], active: 'explorer', secondaryActive: 'inspector', splitRatio: 0.54, collapsed: false, size: 276 },
          right: { panels: ['proofs', 'lean', 'html', 'tsx'], active: 'proofs', secondaryActive: 'lean', splitRatio: 0.48, collapsed: false, size: 468 },
          bottom: { panels: ['console', 'monitor', 'mcp'], active: 'console', secondaryActive: 'monitor', splitRatio: 0.5, collapsed: false, size: 185 },
          centerSplit: { panels: ['preview'], active: 'preview', secondaryActive: null, splitRatio: 0.5, collapsed: false, size: 360 }
        },
        floating: []
      };
    case 'ide':
    default:
      return {
        preset: 'ide',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'explorer', secondaryActive: 'inspector', splitRatio: 0.54, collapsed: false, size: 268 },
          right: { panels: ['preview', 'monitor', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', secondaryActive: 'monitor', splitRatio: 0.48, collapsed: false, size: 444 },
          bottom: { panels: ['console', 'mcp'], active: 'console', secondaryActive: null, splitRatio: 0.54, collapsed: false, size: 156 },
          centerSplit: { panels: [], active: null, secondaryActive: null, splitRatio: 0.5, collapsed: true, size: 360 }
        },
        floating: []
      };
  }
}

export class DockManager {
  public layout: DockLayoutState;
  private onLayoutChange: () => void;
  private draggingPanel: DockPanelId | null = null;
  private dropSplitIntent = false;
  private preMaximizeSnapshot: Record<DockZoneId, boolean> | null = null;

  constructor(onLayoutChange: () => void) {
    this.onLayoutChange = onLayoutChange;
    this.layout = this.loadSavedLayout();
    this.ensureAllPanelsPresent();
    this.initSplitters();
    this.initZoneDropTargets();
    this.apply();
  }

  private ensureAllPanelsPresent(): void {
    const present = new Set<DockPanelId>();
    ALL_ZONES.forEach((z) => {
      if (!this.layout.zones[z]) {
        this.layout.zones[z] = {
          panels: [],
          active: null,
          secondaryActive: null,
          splitRatio: 0.52,
          collapsed: z === 'centerSplit',
          size: z === 'bottom' ? 156 : 360
        };
      }
      if (typeof this.layout.zones[z].splitRatio !== 'number') {
        this.layout.zones[z].splitRatio = 0.52;
      }
      this.layout.zones[z].panels.forEach((p) => present.add(p));
    });
    (this.layout.floating ?? []).forEach((f) => present.add(f.panelId));
    (Object.keys(PANEL_META) as DockPanelId[]).forEach((pid) => {
      if (!present.has(pid)) {
        const defaultZone: DockZoneId =
          pid === 'explorer' || pid === 'palette' || pid === 'inspector'
            ? 'left'
            : pid === 'console' || pid === 'mcp'
              ? 'bottom'
              : 'right';
        this.layout.zones[defaultZone].panels.push(pid);
      }
    });
  }

  private loadSavedLayout(): DockLayoutState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DockLayoutState;
        if (parsed?.zones?.left && parsed?.zones?.right && parsed?.zones?.bottom) {
          parsed.floating = parsed.floating ?? [];
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return getPresetLayout('ide');
  }

  private saveLayout(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.layout));
    } catch {
      // ignore
    }
  }

  public applyPreset(preset: DockPresetKey): void {
    this.preMaximizeSnapshot = null;
    this.layout = getPresetLayout(preset);
    this.saveLayout();
    this.apply();
  }

  public isCenterMaximized(): boolean {
    return (
      this.layout.zones.left.collapsed &&
      this.layout.zones.right.collapsed &&
      this.layout.zones.bottom.collapsed &&
      this.layout.zones.centerSplit.collapsed
    );
  }

  public toggleMaximizeCenter(): boolean {
    if (this.isCenterMaximized() && this.preMaximizeSnapshot) {
      ALL_ZONES.forEach((z) => {
        this.layout.zones[z].collapsed = this.preMaximizeSnapshot![z];
      });
      this.preMaximizeSnapshot = null;
    } else if (this.isCenterMaximized()) {
      this.layout.zones.left.collapsed = false;
      this.layout.zones.right.collapsed = false;
      this.layout.zones.bottom.collapsed = false;
      this.layout.zones.centerSplit.collapsed = this.layout.zones.centerSplit.panels.length === 0;
    } else {
      this.preMaximizeSnapshot = {
        left: this.layout.zones.left.collapsed,
        right: this.layout.zones.right.collapsed,
        bottom: this.layout.zones.bottom.collapsed,
        centerSplit: this.layout.zones.centerSplit.collapsed
      };
      ALL_ZONES.forEach((z) => {
        this.layout.zones[z].collapsed = true;
      });
    }
    this.saveLayout();
    this.apply();
    return this.isCenterMaximized();
  }

  /** Toggle side-by-side split pane inside the Center Canvas stage (e.g. Canvas + Preview or Lean 4). */
  public toggleCenterSplit(preferredPanel: DockPanelId = 'lean'): boolean {
    const cs = this.layout.zones.centerSplit;
    if (!cs.collapsed && cs.panels.length > 0) {
      // Dock its panels neatly back to right zone when closing center split
      const toReturn = [...cs.panels];
      cs.panels = [];
      cs.active = null;
      cs.secondaryActive = null;
      cs.collapsed = true;
      toReturn.forEach((pid) => {
        if (!this.layout.zones.right.panels.includes(pid)) {
          this.layout.zones.right.panels.push(pid);
        }
      });
      if (!this.layout.zones.right.active && toReturn[0]) {
        this.layout.zones.right.active = toReturn[0];
      }
      this.saveLayout();
      this.apply();
      return false;
    }
    this.movePanelToZone(preferredPanel, 'centerSplit', false);
    return true;
  }

  /** Split ANY dock zone (left, right, bottom, centerSplit) to display two panels simultaneously! */
  public toggleZoneSplit(zoneId: DockZoneId): void {
    const zone = this.layout.zones[zoneId];
    if (zone.secondaryActive) {
      zone.secondaryActive = null;
    } else {
      let candidate = zone.panels.find((p) => p !== zone.active) ?? null;
      // If zone only has 1 panel, borrow a complementary panel from another zone so ANY zone can split in 1 click!
      if (!candidate) {
        const donorOrder: DockPanelId[] = ['inspector', 'proofs', 'lean', 'mcp', 'palette', 'preview', 'console'];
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

  public floatPanel(panelId: DockPanelId, fromZone: DockZoneId): void {
    this.removePanelEverywhere(panelId);
    const offset = this.layout.floating.length * 26;
    this.layout.floating.push({
      panelId,
      x: Math.max(48, Math.round(window.innerWidth * 0.24) + offset),
      y: Math.max(76, 110 + offset),
      width: 440,
      height: 390,
      returnZone: fromZone === 'centerSplit' ? 'right' : fromZone
    });
    this.saveLayout();
    this.apply();
  }

  public dockFloatingPanel(panelId: DockPanelId, targetZone?: DockZoneId): void {
    const existing = (this.layout.floating ?? []).find((f) => f.panelId === panelId);
    this.movePanelToZone(panelId, targetZone ?? existing?.returnZone ?? 'right', false);
  }

  public focusPanel(panelId: DockPanelId): void {
    const floatingMatch = (this.layout.floating ?? []).find((f) => f.panelId === panelId);
    if (floatingMatch) {
      this.apply();
      return;
    }
    for (const zoneId of ALL_ZONES) {
      const zone = this.layout.zones[zoneId];
      if (zone.panels.includes(panelId)) {
        if (zone.secondaryActive !== panelId) {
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
    this.saveLayout();
    this.apply();
  }

  public movePanelToZone(panelId: DockPanelId, targetZoneId: DockZoneId, asSplitSecondary = false): void {
    const targetBefore = this.layout.zones[targetZoneId];
    const prevActive = targetBefore.active;

    this.removePanelEverywhere(panelId);

    const target = this.layout.zones[targetZoneId];
    if (!target.panels.includes(panelId)) {
      target.panels.push(panelId);
    }

    if (asSplitSecondary && prevActive && prevActive !== panelId && target.panels.includes(prevActive)) {
      target.active = prevActive;
      target.secondaryActive = panelId;
    } else {
      target.active = panelId;
      if (target.secondaryActive === panelId) target.secondaryActive = null;
    }
    target.collapsed = false;
    this.preMaximizeSnapshot = null;
    this.saveLayout();
    this.apply();
  }

  public apply(): void {
    const zoneEls: Record<DockZoneId, { wrap: HTMLElement; header: HTMLElement; body: HTMLElement; resizer: HTMLElement }> = {
      left: {
        wrap: getRequiredEl('dockLeft'),
        header: getRequiredEl('dockLeftTabs'),
        body: getRequiredEl('dockLeftBody'),
        resizer: getRequiredEl('leftResizer')
      },
      right: {
        wrap: getRequiredEl('dockRight'),
        header: getRequiredEl('dockRightTabs'),
        body: getRequiredEl('dockRightBody'),
        resizer: getRequiredEl('rightResizer')
      },
      bottom: {
        wrap: getRequiredEl('dockBottom'),
        header: getRequiredEl('dockBottomTabs'),
        body: getRequiredEl('dockBottomBody'),
        resizer: getRequiredEl('bottomResizer')
      },
      centerSplit: {
        wrap: getRequiredEl('dockCenterSplit'),
        header: getRequiredEl('dockCenterSplitTabs'),
        body: getRequiredEl('dockCenterSplitBody'),
        resizer: getRequiredEl('centerSplitResizer')
      }
    };

    ALL_ZONES.forEach((zoneId) => {
      const state = this.layout.zones[zoneId];
      const els = zoneEls[zoneId];
      const isEmpty = state.panels.length === 0;
      const collapsed = state.collapsed || isEmpty;

      // Validate active & secondaryActive
      if (state.active && !state.panels.includes(state.active)) {
        state.active = state.panels[0] ?? null;
      }
      if (!state.active && state.panels.length > 0) {
        state.active = state.panels[0];
      }
      if (state.secondaryActive && (!state.panels.includes(state.secondaryActive) || state.secondaryActive === state.active)) {
        state.secondaryActive = null;
      }

      if (zoneId === 'centerSplit') {
        els.wrap.hidden = collapsed;
        els.resizer.hidden = collapsed;
      }

      els.wrap.classList.toggle('collapsed', collapsed);
      els.resizer.classList.toggle('hidden', collapsed);

      const isHorizontalSplit = zoneId === 'bottom';
      const isSplit = !collapsed && Boolean(state.secondaryActive);
      els.body.classList.toggle('dock-split-body', isSplit);
      els.body.classList.toggle('dock-split-horizontal', isSplit && isHorizontalSplit);
      els.body.classList.toggle('dock-split-vertical', isSplit && !isHorizontalSplit);

      if (!collapsed) {
        if (zoneId === 'bottom') {
          els.wrap.style.height = `${state.size}px`;
        } else {
          els.wrap.style.width = `${state.size}px`;
        }
      } else {
        els.wrap.style.width = '';
        els.wrap.style.height = '';
      }

      const isVerticalRail = collapsed && (zoneId === 'left' || zoneId === 'right');

      if (isVerticalRail) {
        const railButtons = state.panels
          .map((pid) => {
            const meta = PANEL_META[pid];
            return `<button type="button" class="dock-rail-btn${state.active === pid ? ' last-active' : ''}" data-rail-open="${pid}" title="Expand ${meta.label}">
              <span class="dock-rail-ico">${meta.icon}</span>
              <span class="dock-rail-lbl">${escapeHtml(meta.short)}</span>
            </button>`;
          })
          .join('');
        els.header.innerHTML = `
          <div class="dock-icon-rail">
            <button type="button" class="dock-rail-expand" data-toggle-zone="${zoneId}" title="Expand ${zoneId} dock">${zoneId === 'left' ? '›' : '‹'}</button>
            ${railButtons || `<span class="dock-empty-rail">·</span>`}
          </div>
        `;
      } else {
        const moveTargets = ALL_ZONES.filter((z) => z !== zoneId);
        const zoneIcons: Record<DockZoneId, { ico: string; title: string }> = {
          left: { ico: '◧', title: 'Dock to Left' },
          right: { ico: '◨', title: 'Dock to Right' },
          bottom: { ico: '⬓', title: 'Dock to Bottom' },
          centerSplit: { ico: '◫', title: 'Dock Beside Canvas (Center Split)' }
        };

        const tabsHtml = state.panels
          .map((pid) => {
            const meta = PANEL_META[pid];
            const isPrimary = state.active === pid && !collapsed;
            const isSec = state.secondaryActive === pid && !collapsed;
            return `<button type="button" class="dock-tab${isPrimary ? ' active' : ''}${isSec ? ' split-active' : ''}" draggable="true" data-dock-panel="${pid}" data-dock-zone="${zoneId}" title="Click to focus • Shift+Click to split • Drag onto any zone or split edge">
              <span class="dock-tab-ico">${meta.icon}</span>
              <span class="dock-tab-lbl">${escapeHtml(meta.label)}</span>
              ${isSec ? `<span class="dock-tab-split-tag">2</span>` : ''}
            </button>`;
          })
          .join('');

        const splitIcon = isHorizontalSplit ? '◫' : '⊟';
        const splitBtnHtml = !collapsed
          ? `<button type="button" class="dock-icon-btn${state.secondaryActive ? ' active' : ''}" data-split-zone="${zoneId}" title="${state.secondaryActive ? 'Close split pane' : isHorizontalSplit ? 'Split horizontally (2 panes side-by-side)' : 'Split vertically (2 panes stacked)'}">${splitIcon}</button>`
          : '';

        const floatBtnHtml =
          state.active && !collapsed
            ? `<button type="button" class="dock-icon-btn" data-float-panel="${state.active}" data-float-from="${zoneId}" title="Pop out '${PANEL_META[state.active].label}' as floating window">❐</button>`
            : '';

        const moveBtnsHtml =
          state.active && !collapsed
            ? moveTargets
                .map(
                  (tz) =>
                    `<button type="button" class="dock-icon-btn" data-move-active="${state.active}" data-move-to="${tz}" title="Move '${PANEL_META[state.active!].label}' → ${zoneIcons[tz].title}">${zoneIcons[tz].ico}</button>`
                )
                .join('')
            : '';

        const closeBtnHtml =
          zoneId === 'centerSplit'
            ? `<button type="button" class="dock-icon-btn" data-close-center-split="1" title="Close Center Split (returns panels to Right Dock)">×</button>`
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
        btn.addEventListener('click', (e) => {
          if (e.shiftKey) {
            // Shift+Click any tab to split it directly as the 2nd pane of this zone!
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
        btn.addEventListener('dragstart', (e) => {
          this.draggingPanel = pid;
          e.dataTransfer?.setData('text/plain', pid);
          document.body.classList.add('dock-dragging');
        });
        btn.addEventListener('dragend', () => {
          this.draggingPanel = null;
          this.dropSplitIntent = false;
          document.body.classList.remove('dock-dragging');
          document.querySelectorAll('.dock-drop-hover, .dock-drop-split').forEach((el) => {
            el.classList.remove('dock-drop-hover', 'dock-drop-split');
          });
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

      // Remove old inner split bar before ordering active panels
      els.body.querySelectorAll('.dock-inner-splitter, .dock-sec-bar').forEach((n) => n.remove());

      const primaryEl = state.active ? document.getElementById(PANEL_META[state.active].elId) : null;
      const secondaryEl = isSplit && state.secondaryActive ? document.getElementById(PANEL_META[state.secondaryActive].elId) : null;

      // Ensure all zone panels live in els.body & toggle visibility/flex ratios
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

        // Insert interactive draggable inner splitter bar with quick secondary panel switcher & close
        const splitter = document.createElement('div');
        splitter.className = `dock-inner-splitter ${isHorizontalSplit ? 'horizontal' : 'vertical'}`;
        splitter.style.order = '2';
        splitter.title = 'Drag to resize split panes';

        const secMeta = PANEL_META[state.secondaryActive];
        const secBar = document.createElement('div');
        secBar.className = 'dock-sec-bar';
        secBar.innerHTML = `
          <span class="dock-sec-title">${secMeta.icon} ${escapeHtml(secMeta.label)}</span>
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
          if ((e.target as HTMLElement).closest('button, select')) return;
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
    });

    this.renderFloatingWindows();

    const sel = document.getElementById('layoutPresetSelect') as HTMLSelectElement | null;
    if (sel) sel.value = this.layout.preset;
    const maxBtn = document.getElementById('maximizeCenterBtn');
    if (maxBtn) {
      const maxed = this.isCenterMaximized();
      maxBtn.classList.toggle('active', maxed);
      maxBtn.title = maxed ? 'Restore docked panels' : 'Maximize Center Canvas';
    }
    const splitCenterBtn = document.getElementById('splitCenterBtn');
    if (splitCenterBtn) {
      const active = !this.layout.zones.centerSplit.collapsed && this.layout.zones.centerSplit.panels.length > 0;
      splitCenterBtn.classList.toggle('active', active);
    }

    requestAnimationFrame(() => this.onLayoutChange());
  }

  private renderFloatingWindows(): void {
    const host = document.getElementById('floatingDockHost');
    if (!host) return;
    const activeFloatIds = new Set((this.layout.floating ?? []).map((f) => f.panelId));

    host.querySelectorAll<HTMLElement>('.dock-float-win').forEach((win) => {
      const pid = win.dataset.floatWin as DockPanelId;
      if (!activeFloatIds.has(pid)) {
        win.remove();
      }
    });

    (this.layout.floating ?? []).forEach((fl) => {
      const meta = PANEL_META[fl.panelId];
      const panelEl = document.getElementById(meta.elId);
      if (!panelEl) return;

      let win = host.querySelector<HTMLElement>(`.dock-float-win[data-float-win="${fl.panelId}"]`);
      if (!win) {
        win = document.createElement('div');
        win.className = 'dock-float-win';
        win.dataset.floatWin = fl.panelId;
        win.innerHTML = `
          <div class="dock-float-header">
            <span class="dock-float-title">${meta.icon} ${escapeHtml(meta.label)}</span>
            <div class="dock-zone-actions">
              <button type="button" class="dock-icon-btn" data-float-dock="left" title="Dock to Left">◧</button>
              <button type="button" class="dock-icon-btn" data-float-dock="centerSplit" title="Dock Beside Canvas">◫</button>
              <button type="button" class="dock-icon-btn" data-float-dock="right" title="Dock to Right">◨</button>
              <button type="button" class="dock-icon-btn" data-float-dock="bottom" title="Dock to Bottom">⬓</button>
            </div>
          </div>
          <div class="dock-float-body"></div>
        `;

        const hdr = win.querySelector<HTMLElement>('.dock-float-header')!;
        hdr.addEventListener('pointerdown', (e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          e.preventDefault();
          const sx = e.clientX;
          const sy = e.clientY;
          const ox = fl.x;
          const oy = fl.y;
          const onMove = (ev: PointerEvent) => {
            fl.x = Math.max(8, Math.min(window.innerWidth - 160, Math.round(ox + (ev.clientX - sx))));
            fl.y = Math.max(58, Math.min(window.innerHeight - 100, Math.round(oy + (ev.clientY - sy))));
            win!.style.left = `${fl.x}px`;
            win!.style.top = `${fl.y}px`;
          };
          const onUp = () => {
            this.saveLayout();
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });

        win.querySelectorAll<HTMLButtonElement>('[data-float-dock]').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.dockFloatingPanel(fl.panelId, btn.dataset.floatDock as DockZoneId);
          });
        });

        host.appendChild(win);
      }

      win.style.left = `${fl.x}px`;
      win.style.top = `${fl.y}px`;
      win.style.width = `${fl.width}px`;
      win.style.height = `${fl.height}px`;

      const body = win.querySelector<HTMLElement>('.dock-float-body')!;
      if (panelEl.parentElement !== body) {
        body.appendChild(panelEl);
      }
      panelEl.classList.add('dock-panel-active');
      panelEl.classList.remove('dock-panel-secondary');
      panelEl.style.flex = '1 1 auto';
      panelEl.style.order = '';
    });
  }

  private initZoneDropTargets(): void {
    const idMap: Record<DockZoneId, string> = {
      left: 'dockLeft',
      right: 'dockRight',
      bottom: 'dockBottom',
      centerSplit: 'dockCenterSplit'
    };

    ALL_ZONES.forEach((zoneId) => {
      const targetEl = getRequiredEl(idMap[zoneId]);
      targetEl.addEventListener('dragover', (e) => {
        if (!this.draggingPanel) return;
        e.preventDefault();
        const rect = targetEl.getBoundingClientRect();
        // Dropping in the second half (bottom half of vertical dock or right half of bottom dock) triggers Split!
        const inSplitHalf =
          zoneId === 'bottom'
            ? e.clientX - rect.left > rect.width * 0.55
            : e.clientY - rect.top > rect.height * 0.55;
        const canSplit = this.layout.zones[zoneId].panels.length > 0 && !this.layout.zones[zoneId].collapsed;
        this.dropSplitIntent = inSplitHalf && canSplit;
        targetEl.dataset.dockDropLabel = this.dropSplitIntent
          ? `Split ${zoneId} (Pane 2)`
          : `Dock into ${zoneId}`;
        targetEl.classList.add('dock-drop-hover');
        targetEl.classList.toggle('dock-drop-split', this.dropSplitIntent);
      });
      targetEl.addEventListener('dragleave', () => {
        targetEl.classList.remove('dock-drop-hover', 'dock-drop-split');
      });
      targetEl.addEventListener('drop', (e) => {
        e.preventDefault();
        const split = this.dropSplitIntent;
        targetEl.classList.remove('dock-drop-hover', 'dock-drop-split');
        const pid = (this.draggingPanel || e.dataTransfer?.getData('text/plain')) as DockPanelId | undefined;
        if (pid && PANEL_META[pid]) {
          this.movePanelToZone(pid, zoneId, split);
        }
      });
    });

    // Also allow dropping any dragged tab onto the right edge of the Canvas Stage to open Center Split!
    const canvasVp = document.getElementById('canvasViewport');
    if (canvasVp) {
      canvasVp.addEventListener('dragover', (e) => {
        if (!this.draggingPanel) return;
        const rect = canvasVp.getBoundingClientRect();
        if (e.clientX > rect.right - Math.min(220, rect.width * 0.35)) {
          e.preventDefault();
          canvasVp.classList.add('canvas-split-drop-hover');
        } else {
          canvasVp.classList.remove('canvas-split-drop-hover');
        }
      });
      canvasVp.addEventListener('dragleave', () => {
        canvasVp.classList.remove('canvas-split-drop-hover');
      });
      canvasVp.addEventListener('drop', (e) => {
        if (!this.draggingPanel) return;
        const rect = canvasVp.getBoundingClientRect();
        canvasVp.classList.remove('canvas-split-drop-hover');
        if (e.clientX > rect.right - Math.min(220, rect.width * 0.35)) {
          e.preventDefault();
          const pid = this.draggingPanel;
          this.movePanelToZone(pid, 'centerSplit', false);
        }
      });
    }
  }

  private initSplitters(): void {
    const bindHorizontalSplitter = (resizerId: string, zoneId: 'left' | 'right' | 'centerSplit') => {
      const resizer = getRequiredEl(resizerId);
      const targetId = zoneId === 'left' ? 'dockLeft' : zoneId === 'right' ? 'dockRight' : 'dockCenterSplit';
      resizer.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        resizer.classList.add('active');
        const sx = e.clientX;
        const startSize = this.layout.zones[zoneId].size;
        const onMove = (ev: PointerEvent) => {
          const delta = zoneId === 'left' ? ev.clientX - sx : sx - ev.clientX;
          const next = Math.min(720, Math.max(204, Math.round(startSize + delta)));
          this.layout.zones[zoneId].size = next;
          getRequiredEl(targetId).style.width = `${next}px`;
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

    bindHorizontalSplitter('leftResizer', 'left');
    bindHorizontalSplitter('rightResizer', 'right');
    bindHorizontalSplitter('centerSplitResizer', 'centerSplit');

    const bottomResizer = getRequiredEl('bottomResizer');
    bottomResizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      bottomResizer.classList.add('active');
      const sy = e.clientY;
      const startH = this.layout.zones.bottom.size;
      const onMove = (ev: PointerEvent) => {
        const delta = sy - ev.clientY;
        const next = Math.min(460, Math.max(96, Math.round(startH + delta)));
        this.layout.zones.bottom.size = next;
        getRequiredEl('dockBottom').style.height = `${next}px`;
        this.onLayoutChange();
      };
      const onUp = () => {
        bottomResizer.classList.remove('active');
        this.saveLayout();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }
}
