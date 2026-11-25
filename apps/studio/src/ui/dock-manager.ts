import { escapeHtml } from '@leanui/core';
import { getRequiredEl } from './dom.js';

export type DockZoneId = 'left' | 'right' | 'bottom';
export type DockPanelId =
  | 'explorer'
  | 'palette'
  | 'inspector'
  | 'preview'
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
  secondaryActive?: DockPanelId | null;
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
  floating?: FloatingPanelState[];
}

const PANEL_META: Record<DockPanelId, { label: string; short: string; icon: string; elId: string }> = {
  explorer: { label: 'Solution', short: 'Sln', icon: '⊞', elId: 'panel-explorer' },
  palette: { label: 'Palette', short: 'Add', icon: '◈', elId: 'panel-palette' },
  inspector: { label: 'Inspector', short: 'Props', icon: '⚙', elId: 'panel-inspector' },
  preview: { label: 'Preview', short: 'UI', icon: '▶', elId: 'panel-preview' },
  proofs: { label: 'Proofs', short: 'Proof', icon: '✓', elId: 'panel-proofs' },
  lean: { label: 'Lean 4', short: 'Lean', icon: 'λ', elId: 'panel-lean' },
  html: { label: 'HTML', short: 'HTML', icon: '◇', elId: 'panel-html' },
  tsx: { label: 'React', short: 'TSX', icon: '⚛', elId: 'panel-tsx' },
  console: { label: 'Console', short: 'Log', icon: '▤', elId: 'panel-console' },
  mcp: { label: 'MCP', short: 'MCP', icon: '🔌', elId: 'panel-mcp' }
};

const STORAGE_KEY = 'leanui_dock_layout_v3';

export function getPresetLayout(preset: DockPresetKey): DockLayoutState {
  switch (preset) {
    case 'graph':
      return {
        preset: 'graph',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'palette', secondaryActive: null, collapsed: false, size: 244 },
          right: { panels: ['preview', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', secondaryActive: null, collapsed: true, size: 420 },
          bottom: { panels: ['console', 'mcp'], active: 'console', collapsed: true, size: 156 }
        },
        floating: []
      };
    case 'design':
      return {
        preset: 'design',
        zones: {
          left: { panels: ['explorer', 'palette'], active: 'palette', secondaryActive: null, collapsed: false, size: 248 },
          right: { panels: ['preview', 'inspector', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', secondaryActive: 'inspector', collapsed: false, size: 470 },
          bottom: { panels: ['console', 'mcp'], active: 'console', collapsed: false, size: 146 }
        },
        floating: []
      };
    case 'architecture':
      return {
        preset: 'architecture',
        zones: {
          left: { panels: ['explorer', 'inspector', 'palette'], active: 'explorer', secondaryActive: 'inspector', collapsed: false, size: 276 },
          right: { panels: ['proofs', 'lean', 'html', 'tsx', 'preview'], active: 'proofs', secondaryActive: null, collapsed: false, size: 468 },
          bottom: { panels: ['console', 'mcp'], active: 'mcp', collapsed: false, size: 170 }
        },
        floating: []
      };
    case 'ide':
    default:
      return {
        preset: 'ide',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'explorer', secondaryActive: 'inspector', collapsed: false, size: 268 },
          right: { panels: ['preview', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', secondaryActive: null, collapsed: false, size: 432 },
          bottom: { panels: ['console', 'mcp'], active: 'console', collapsed: false, size: 156 }
        },
        floating: []
      };
  }
}

export class DockManager {
  public layout: DockLayoutState;
  private onLayoutChange: () => void;
  private draggingPanel: DockPanelId | null = null;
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
    (['left', 'right', 'bottom'] as DockZoneId[]).forEach((z) => {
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
      this.layout.zones.bottom.collapsed
    );
  }

  public toggleMaximizeCenter(): boolean {
    if (this.isCenterMaximized() && this.preMaximizeSnapshot) {
      this.layout.zones.left.collapsed = this.preMaximizeSnapshot.left;
      this.layout.zones.right.collapsed = this.preMaximizeSnapshot.right;
      this.layout.zones.bottom.collapsed = this.preMaximizeSnapshot.bottom;
      this.preMaximizeSnapshot = null;
    } else if (this.isCenterMaximized()) {
      this.layout.zones.left.collapsed = false;
      this.layout.zones.right.collapsed = false;
      this.layout.zones.bottom.collapsed = false;
    } else {
      this.preMaximizeSnapshot = {
        left: this.layout.zones.left.collapsed,
        right: this.layout.zones.right.collapsed,
        bottom: this.layout.zones.bottom.collapsed
      };
      this.layout.zones.left.collapsed = true;
      this.layout.zones.right.collapsed = true;
      this.layout.zones.bottom.collapsed = true;
    }
    this.saveLayout();
    this.apply();
    return this.isCenterMaximized();
  }

  public toggleZoneSplit(zoneId: 'left' | 'right'): void {
    const zone = this.layout.zones[zoneId];
    if (zone.secondaryActive) {
      zone.secondaryActive = null;
    } else {
      const candidate = zone.panels.find((p) => p !== zone.active) ?? null;
      zone.secondaryActive = candidate;
    }
    this.saveLayout();
    this.apply();
  }

  public floatPanel(panelId: DockPanelId, fromZone: DockZoneId): void {
    const z = this.layout.zones[fromZone];
    const idx = z.panels.indexOf(panelId);
    if (idx !== -1) z.panels.splice(idx, 1);
    if (z.active === panelId) z.active = z.panels[0] ?? null;
    if (z.secondaryActive === panelId) z.secondaryActive = null;

    this.layout.floating = (this.layout.floating ?? []).filter((f) => f.panelId !== panelId);
    const offset = this.layout.floating.length * 26;
    this.layout.floating.push({
      panelId,
      x: Math.max(48, Math.round(window.innerWidth * 0.24) + offset),
      y: Math.max(76, 110 + offset),
      width: 420,
      height: 380,
      returnZone: fromZone
    });
    this.saveLayout();
    this.apply();
  }

  public dockFloatingPanel(panelId: DockPanelId, targetZone?: DockZoneId): void {
    const existing = (this.layout.floating ?? []).find((f) => f.panelId === panelId);
    this.layout.floating = (this.layout.floating ?? []).filter((f) => f.panelId !== panelId);
    this.movePanelToZone(panelId, targetZone ?? existing?.returnZone ?? 'right');
  }

  public focusPanel(panelId: DockPanelId): void {
    const floatingMatch = (this.layout.floating ?? []).find((f) => f.panelId === panelId);
    if (floatingMatch) {
      this.apply();
      return;
    }
    for (const zoneId of ['left', 'right', 'bottom'] as DockZoneId[]) {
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

  public movePanelToZone(panelId: DockPanelId, targetZoneId: DockZoneId): void {
    this.layout.floating = (this.layout.floating ?? []).filter((f) => f.panelId !== panelId);
    for (const zId of ['left', 'right', 'bottom'] as DockZoneId[]) {
      const z = this.layout.zones[zId];
      const idx = z.panels.indexOf(panelId);
      if (idx !== -1) {
        z.panels.splice(idx, 1);
        if (z.active === panelId) z.active = z.panels[0] ?? null;
        if (z.secondaryActive === panelId) z.secondaryActive = null;
      }
    }
    const target = this.layout.zones[targetZoneId];
    if (!target.panels.includes(panelId)) {
      target.panels.push(panelId);
    }
    target.active = panelId;
    if (target.secondaryActive === panelId) target.secondaryActive = null;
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
      }
    };

    (['left', 'right', 'bottom'] as DockZoneId[]).forEach((zoneId) => {
      const state = this.layout.zones[zoneId];
      const els = zoneEls[zoneId];
      const isEmpty = state.panels.length === 0;
      const collapsed = state.collapsed || isEmpty;

      // Validate secondaryActive belongs to this zone & differs from primary
      if (state.secondaryActive && (!state.panels.includes(state.secondaryActive) || state.secondaryActive === state.active)) {
        state.secondaryActive = null;
      }

      els.wrap.classList.toggle('collapsed', collapsed);
      els.resizer.classList.toggle('hidden', collapsed);
      els.body.classList.toggle('dock-split-body', !collapsed && Boolean(state.secondaryActive));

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
        const moveTargets = (['left', 'right', 'bottom'] as DockZoneId[]).filter((z) => z !== zoneId);
        const zoneIcons: Record<DockZoneId, string> = { left: '◧', right: '◨', bottom: '⬓' };

        const tabsHtml = state.panels
          .map((pid) => {
            const meta = PANEL_META[pid];
            const isPrimary = state.active === pid && !collapsed;
            const isSec = state.secondaryActive === pid && !collapsed;
            return `<button type="button" class="dock-tab${isPrimary ? ' active' : ''}${isSec ? ' split-active' : ''}" draggable="true" data-dock-panel="${pid}" data-dock-zone="${zoneId}" title="Click to focus • Drag to re-dock '${meta.label}'">
              <span class="dock-tab-ico">${meta.icon}</span>
              <span class="dock-tab-lbl">${escapeHtml(meta.label)}</span>
            </button>`;
          })
          .join('');

        const splitBtnHtml =
          (zoneId === 'left' || zoneId === 'right') && state.panels.length >= 2 && !collapsed
            ? `<button type="button" class="dock-icon-btn${state.secondaryActive ? ' active' : ''}" data-split-zone="${zoneId}" title="${state.secondaryActive ? 'Close split pane' : 'Split dock vertically (stack 2 panels)'}">⊟</button>`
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
                    `<button type="button" class="dock-icon-btn" data-move-active="${state.active}" data-move-to="${tz}" title="Move '${PANEL_META[state.active!].label}' to ${tz} dock">${zoneIcons[tz]}</button>`
                )
                .join('')
            : '';

        els.header.innerHTML = `
          <div class="dock-tab-list">${tabsHtml || `<span class="dock-empty-lbl">Drop panel here</span>`}</div>
          <div class="dock-zone-actions">
            ${splitBtnHtml}
            ${floatBtnHtml}
            ${moveBtnsHtml}
            <button type="button" class="dock-icon-btn" data-toggle-zone="${zoneId}" title="${collapsed ? 'Expand dock' : 'Collapse to icon rail'}">${collapsed ? '□' : '—'}</button>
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
        btn.addEventListener('click', () => {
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
          document.body.classList.remove('dock-dragging');
          document.querySelectorAll('.dock-drop-hover').forEach((el) => el.classList.remove('dock-drop-hover'));
        });
      });

      els.header.querySelector<HTMLButtonElement>('[data-split-zone]')?.addEventListener('click', () => {
        if (zoneId === 'left' || zoneId === 'right') this.toggleZoneSplit(zoneId);
      });

      els.header.querySelector<HTMLButtonElement>('[data-float-panel]')?.addEventListener('click', (e) => {
        const b = e.currentTarget as HTMLButtonElement;
        this.floatPanel(b.dataset.floatPanel as DockPanelId, b.dataset.floatFrom as DockZoneId);
      });

      els.header.querySelectorAll<HTMLButtonElement>('[data-move-active]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.movePanelToZone(btn.dataset.moveActive as DockPanelId, btn.dataset.moveTo as DockZoneId);
        });
      });

      els.header.querySelector<HTMLButtonElement>('[data-toggle-zone]')?.addEventListener('click', () => {
        this.toggleZoneCollapse(zoneId);
      });

      state.panels.forEach((pid) => {
        const panelEl = document.getElementById(PANEL_META[pid].elId);
        if (!panelEl) return;
        if (panelEl.parentElement !== els.body) {
          els.body.appendChild(panelEl);
        }
        const isPrimary = !collapsed && state.active === pid;
        const isSecondary = !collapsed && state.secondaryActive === pid;
        panelEl.classList.toggle('dock-panel-active', isPrimary || isSecondary);
        panelEl.classList.toggle('dock-panel-secondary', isSecondary);
      });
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

    requestAnimationFrame(() => this.onLayoutChange());
  }

  private renderFloatingWindows(): void {
    const host = document.getElementById('floatingDockHost');
    if (!host) return;
    const activeFloatIds = new Set((this.layout.floating ?? []).map((f) => f.panelId));

    // Remove closed floating wrappers (move their panel safely back if needed)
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
              <button type="button" class="dock-icon-btn" data-dock-back="${fl.panelId}" title="Dock back to ${fl.returnZone}">⊡</button>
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

        win.querySelector<HTMLButtonElement>('[data-dock-back]')?.addEventListener('click', () => {
          this.dockFloatingPanel(fl.panelId);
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
    });
  }

  private initZoneDropTargets(): void {
    (['left', 'right', 'bottom'] as DockZoneId[]).forEach((zoneId) => {
      const targetEl = getRequiredEl(zoneId === 'left' ? 'dockLeft' : zoneId === 'right' ? 'dockRight' : 'dockBottom');
      targetEl.dataset.dockDropLabel = `Drop to dock ${zoneId}`;
      targetEl.addEventListener('dragover', (e) => {
        if (!this.draggingPanel) return;
        e.preventDefault();
        targetEl.classList.add('dock-drop-hover');
      });
      targetEl.addEventListener('dragleave', () => {
        targetEl.classList.remove('dock-drop-hover');
      });
      targetEl.addEventListener('drop', (e) => {
        e.preventDefault();
        targetEl.classList.remove('dock-drop-hover');
        const pid = (this.draggingPanel || e.dataTransfer?.getData('text/plain')) as DockPanelId | undefined;
        if (pid && PANEL_META[pid]) {
          this.movePanelToZone(pid, zoneId);
        }
      });
    });
  }

  private initSplitters(): void {
    const bindHorizontalSplitter = (resizerId: string, zoneId: 'left' | 'right') => {
      const resizer = getRequiredEl(resizerId);
      resizer.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        resizer.classList.add('active');
        const sx = e.clientX;
        const startSize = this.layout.zones[zoneId].size;
        const onMove = (ev: PointerEvent) => {
          const delta = zoneId === 'left' ? ev.clientX - sx : sx - ev.clientX;
          const next = Math.min(680, Math.max(204, Math.round(startSize + delta)));
          this.layout.zones[zoneId].size = next;
          getRequiredEl(zoneId === 'left' ? 'dockLeft' : 'dockRight').style.width = `${next}px`;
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

    const bottomResizer = getRequiredEl('bottomResizer');
    bottomResizer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      bottomResizer.classList.add('active');
      const sy = e.clientY;
      const startH = this.layout.zones.bottom.size;
      const onMove = (ev: PointerEvent) => {
        const delta = sy - ev.clientY;
        const next = Math.min(440, Math.max(96, Math.round(startH + delta)));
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
