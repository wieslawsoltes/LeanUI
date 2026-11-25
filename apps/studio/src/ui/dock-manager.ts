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
  | 'console';
export type DockPresetKey = 'ide' | 'graph' | 'design' | 'architecture';

interface DockZoneState {
  panels: DockPanelId[];
  active: DockPanelId | null;
  collapsed: boolean;
  size: number;
}

export interface DockLayoutState {
  preset: DockPresetKey;
  zones: Record<DockZoneId, DockZoneState>;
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
  console: { label: 'Console', short: 'Log', icon: '▤', elId: 'panel-console' }
};

const STORAGE_KEY = 'leanui_dock_layout_v2';

export function getPresetLayout(preset: DockPresetKey): DockLayoutState {
  switch (preset) {
    case 'graph':
      return {
        preset: 'graph',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'palette', collapsed: false, size: 244 },
          right: { panels: ['preview', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', collapsed: true, size: 420 },
          bottom: { panels: ['console'], active: 'console', collapsed: true, size: 150 }
        }
      };
    case 'design':
      return {
        preset: 'design',
        zones: {
          left: { panels: ['explorer', 'palette'], active: 'palette', collapsed: false, size: 248 },
          right: { panels: ['preview', 'inspector', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', collapsed: false, size: 470 },
          bottom: { panels: ['console'], active: 'console', collapsed: false, size: 140 }
        }
      };
    case 'architecture':
      return {
        preset: 'architecture',
        zones: {
          left: { panels: ['explorer', 'inspector', 'palette'], active: 'explorer', collapsed: false, size: 276 },
          right: { panels: ['proofs', 'lean', 'html', 'tsx', 'preview'], active: 'proofs', collapsed: false, size: 468 },
          bottom: { panels: ['console'], active: 'console', collapsed: false, size: 164 }
        }
      };
    case 'ide':
    default:
      return {
        preset: 'ide',
        zones: {
          left: { panels: ['explorer', 'palette', 'inspector'], active: 'explorer', collapsed: false, size: 268 },
          right: { panels: ['preview', 'proofs', 'lean', 'html', 'tsx'], active: 'preview', collapsed: false, size: 432 },
          bottom: { panels: ['console'], active: 'console', collapsed: false, size: 152 }
        }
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
    (Object.keys(PANEL_META) as DockPanelId[]).forEach((pid) => {
      if (!present.has(pid)) {
        const defaultZone: DockZoneId =
          pid === 'explorer' || pid === 'palette' || pid === 'inspector'
            ? 'left'
            : pid === 'console'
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

  public focusPanel(panelId: DockPanelId): void {
    for (const zoneId of ['left', 'right', 'bottom'] as DockZoneId[]) {
      const zone = this.layout.zones[zoneId];
      if (zone.panels.includes(panelId)) {
        zone.active = panelId;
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
    for (const zId of ['left', 'right', 'bottom'] as DockZoneId[]) {
      const z = this.layout.zones[zId];
      const idx = z.panels.indexOf(panelId);
      if (idx !== -1) {
        z.panels.splice(idx, 1);
        if (z.active === panelId) {
          z.active = z.panels[0] ?? null;
        }
      }
    }
    const target = this.layout.zones[targetZoneId];
    if (!target.panels.includes(panelId)) {
      target.panels.push(panelId);
    }
    target.active = panelId;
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

      els.wrap.classList.toggle('collapsed', collapsed);
      els.resizer.classList.toggle('hidden', collapsed);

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

      // Render collapsed vertical Icon Rail for Left/Right zones, or sleek tab strip when open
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
            const isActive = state.active === pid && !collapsed;
            return `<button type="button" class="dock-tab${isActive ? ' active' : ''}" draggable="true" data-dock-panel="${pid}" data-dock-zone="${zoneId}" title="Drag to re-dock '${meta.label}'">
              <span class="dock-tab-ico">${meta.icon}</span>
              <span class="dock-tab-lbl">${escapeHtml(meta.label)}</span>
            </button>`;
          })
          .join('');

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
          if (state.active === pid && !state.collapsed) {
            return;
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

      els.header.querySelectorAll<HTMLButtonElement>('[data-move-active]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.movePanelToZone(btn.dataset.moveActive as DockPanelId, btn.dataset.moveTo as DockZoneId);
        });
      });

      els.header.querySelector<HTMLButtonElement>('[data-toggle-zone]')?.addEventListener('click', () => {
        this.toggleZoneCollapse(zoneId);
      });

      // Move panel DOM nodes into this dock zone's body and toggle active state
      state.panels.forEach((pid) => {
        const panelEl = document.getElementById(PANEL_META[pid].elId);
        if (!panelEl) return;
        if (panelEl.parentElement !== els.body) {
          els.body.appendChild(panelEl);
        }
        panelEl.classList.toggle('dock-panel-active', !collapsed && state.active === pid);
      });
    });

    // Sync preset selector & maximize button state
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
