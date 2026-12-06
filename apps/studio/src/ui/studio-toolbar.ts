import { escapeHtml } from '@leanui/core';
import {
  closeStudioContextMenu,
  showStudioContextMenu,
  type StudioContextMenuEntry,
  type StudioContextMenuOptions
} from './context-menu.js';
import { renderIcon, renderUiGlyphOrIcon } from './icons.js';

/**
 * Reusable Single-Row Command Bar System (Mandatory Rule 9 UI/UX Architecture)
 *
 * Enforces:
 * - Guaranteed single 36px non-wrapping toolbar row (zero multi-row button soup)
 * - Strict 3-tier action hierarchy:
 *     1. `icon` / `segmented` — universal everyday operations (Select, Pan, Undo, Grid, Guides, Zoom)
 *     2. `primary` — at most ONE prominent primary CTA per toolbar
 *     3. `menu` — infrequent / domain-specific operations tucked behind clean popover menus (+ Insert, Export, Views)
 * - Automatic ResizeObserver overflow collapse into a single `⋯` menu when horizontal space tightens
 */

export type CommandBarSlot = 'left' | 'center' | 'right';

export interface CommandBarButtonItem {
  kind: 'button';
  id: string;
  slot?: CommandBarSlot;
  icon?: string;
  label?: string;
  title: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  tone?: 'default' | 'primary' | 'subtle' | 'ok' | 'warn' | 'err';
  /** 1 = always visible, 2 = collapses on narrow width, 3 = collapses first */
  priority?: 1 | 2 | 3;
  /** Group consecutive buttons in a segmented pill */
  segmentGroup?: string;
  onClick: (btn: HTMLButtonElement) => void;
}

export interface CommandBarMenuItem {
  kind: 'menu';
  id: string;
  slot?: CommandBarSlot;
  icon?: string;
  label?: string;
  title: string;
  active?: boolean;
  disabled?: boolean;
  tone?: 'default' | 'primary' | 'subtle' | 'ok' | 'warn' | 'err';
  priority?: 1 | 2 | 3;
  menuScope?: string;
  getMenuItems: () => StudioContextMenuEntry[];
}

export interface CommandBarSeparatorItem {
  kind: 'separator';
  id?: string;
  slot?: CommandBarSlot;
  priority?: 1 | 2 | 3;
}

export type CommandBarItem = CommandBarButtonItem | CommandBarMenuItem | CommandBarSeparatorItem;

export interface CommandBarSpec {
  id: string;
  ariaLabel: string;
  items: CommandBarItem[];
  compact?: boolean;
}

export interface CommandBarAuditReport {
  ok: boolean;
  primaryCtaCount: number;
  visibleActionCount: number;
  menuCount: number;
  warnings: string[];
}

/**
 * Audits a declarative CommandBarSpec against LeanUI Mandatory Rule 9 UI/UX standards.
 */
export function auditCommandBarErgonomics(spec: CommandBarSpec): CommandBarAuditReport {
  const warnings: string[] = [];
  let primaryCtaCount = 0;
  let visibleActionCount = 0;
  let menuCount = 0;

  for (const item of spec.items) {
    if (item.kind === 'separator') continue;
    visibleActionCount++;
    if (item.tone === 'primary') primaryCtaCount++;
    if (item.kind === 'menu') menuCount++;
  }

  if (primaryCtaCount > 1) {
    warnings.push(`CommandBar "${spec.id}" has ${primaryCtaCount} primary CTAs (Rule 9 max: 1).`);
  }
  if (visibleActionCount > 14) {
    warnings.push(`CommandBar "${spec.id}" exposes ${visibleActionCount} top-level controls (Rule 9 target: <= 14; move infrequent actions into menus).`);
  }

  return {
    ok: warnings.length === 0,
    primaryCtaCount,
    visibleActionCount,
    menuCount,
    warnings
  };
}

function renderSingleItemHtml(item: CommandBarItem): string {
  const prio = item.priority ?? 2;
  if (item.kind === 'separator') {
    return `<span class="studio-cmd-sep" data-cmd-prio="${prio}" aria-hidden="true"></span>`;
  }
  const iconOnly = Boolean(item.icon && !item.label);
  const toneCls = item.tone && item.tone !== 'default' ? ` tone-${item.tone}` : '';
  const activeCls = item.active ? ' active' : '';
  const iconCls = iconOnly ? ' icon-only' : '';
  const caret = item.kind === 'menu' ? '<span class="studio-cmd-caret" aria-hidden="true">▾</span>' : '';
  const iconHtml = item.icon ? `<span class="studio-cmd-ico" aria-hidden="true">${renderUiGlyphOrIcon(item.icon, 13)}</span>` : '';
  const lblHtml = item.label ? `<span class="studio-cmd-lbl">${escapeHtml(item.label)}</span>` : '';
  const tip = item.kind === 'button' && item.shortcut ? `${item.title} (${item.shortcut})` : item.title;
  const pressedAttr = item.active !== undefined ? ` aria-pressed="${item.active ? 'true' : 'false'}"` : '';
  const menuAttr = item.kind === 'menu' ? ' aria-haspopup="menu"' : '';

  return `<button type="button" id="${escapeHtml(item.id)}" class="studio-cmd-btn${iconCls}${toneCls}${activeCls}" data-cmd-id="${escapeHtml(item.id)}" data-cmd-prio="${prio}" title="${escapeHtml(tip)}" aria-label="${escapeHtml(item.title)}"${pressedAttr}${menuAttr}${item.disabled ? ' disabled' : ''}>${iconHtml}${lblHtml}${caret}</button>`;
}

function renderSlotItems(items: CommandBarItem[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < items.length) {
    const it = items[i];
    if (it.kind === 'button' && it.segmentGroup) {
      const grp = it.segmentGroup;
      const segParts: string[] = [];
      const minPrio = it.priority ?? 1;
      while (i < items.length && items[i].kind === 'button' && (items[i] as CommandBarButtonItem).segmentGroup === grp) {
        segParts.push(renderSingleItemHtml(items[i]));
        i++;
      }
      out.push(`<div class="studio-cmd-seg" data-cmd-seg="${escapeHtml(grp)}" data-cmd-prio="${minPrio}">${segParts.join('')}</div>`);
    } else {
      out.push(renderSingleItemHtml(it));
      i++;
    }
  }
  return out.join('');
}

export function renderCommandBarHtml(spec: CommandBarSpec): string {
  const left = spec.items.filter((it) => (it.slot ?? 'left') === 'left');
  const center = spec.items.filter((it) => it.slot === 'center');
  const right = spec.items.filter((it) => it.slot === 'right');

  return `
    <div class="studio-cmdbar${spec.compact ? ' is-compact' : ''}" id="${escapeHtml(spec.id)}" role="toolbar" aria-label="${escapeHtml(spec.ariaLabel)}">
      <div class="studio-cmd-slot studio-cmd-left">${renderSlotItems(left)}</div>
      ${center.length ? `<div class="studio-cmd-slot studio-cmd-center">${renderSlotItems(center)}</div>` : ''}
      <div class="studio-cmd-slot studio-cmd-right">
        ${renderSlotItems(right)}
        <button type="button" class="studio-cmd-btn icon-only studio-cmd-overflow-btn" data-cmd-overflow="${escapeHtml(spec.id)}" title="More tools" aria-label="More toolbar actions" aria-haspopup="menu" hidden>${renderIcon('more', { size: 13 })}</button>
      </div>
    </div>
  `;
}

/**
 * Anchors a unified scrollable StudioContextMenu directly below (or above) a toolbar trigger button.
 */
export function openAnchoredToolbarMenu(
  anchorBtn: HTMLElement,
  entries: StudioContextMenuEntry[],
  scope: string,
  opts: Omit<StudioContextMenuOptions, 'scope'> = {}
): void {
  const existing = document.getElementById('studioCtxMenu');
  if (existing && existing.dataset.ctxScope === scope && existing.dataset.anchorId === anchorBtn.id) {
    closeStudioContextMenu();
    return;
  }
  const rect = anchorBtn.getBoundingClientRect();
  const align = opts.align ?? (rect.left > window.innerWidth * 0.52 ? 'right' : 'left');
  const anchorX = align === 'right' ? rect.right : rect.left;
  showStudioContextMenu(anchorX, rect.bottom + 4, entries, { ...opts, scope, align });
  const menu = document.getElementById('studioCtxMenu');
  if (menu) menu.dataset.anchorId = anchorBtn.id;
}

const activeObservers = new WeakMap<HTMLElement, ResizeObserver>();

/**
 * Wires click actions, anchored popover menus, and responsive single-row overflow collapsing
 * for any command bar rendered via `renderCommandBarHtml`.
 */
export function wireCommandBar(container: HTMLElement, spec: CommandBarSpec): void {
  const bar = container.querySelector<HTMLElement>(`#${CSS.escape(spec.id)}`) || (container.id === spec.id ? container : null);
  if (!bar) return;

  const itemById = new Map<string, CommandBarButtonItem | CommandBarMenuItem>();
  for (const it of spec.items) {
    if (it.kind === 'button' || it.kind === 'menu') itemById.set(it.id, it);
  }

  bar.querySelectorAll<HTMLButtonElement>('[data-cmd-id]').forEach((btn) => {
    const id = btn.dataset.cmdId!;
    const item = itemById.get(id);
    if (!item) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (item.kind === 'button') {
        item.onClick(btn);
      } else {
        openAnchoredToolbarMenu(btn, item.getMenuItems(), item.menuScope || `cmdbar-${item.id}`);
      }
    });
  });

  const overflowBtn = bar.querySelector<HTMLButtonElement>(`[data-cmd-overflow="${spec.id}"]`);
  const hiddenIds = new Set<string>();

  const recomputeOverflow = () => {
    if (!overflowBtn) return;
    // Reset all collapsible items to visible before measuring
    hiddenIds.clear();
    const collapsible = Array.from(bar.querySelectorAll<HTMLElement>('[data-cmd-prio]')).filter(
      (el) => !el.classList.contains('studio-cmd-overflow-btn')
    );
    for (const el of collapsible) el.hidden = false;
    overflowBtn.hidden = true;

    const isOverflowing = () => bar.scrollWidth > bar.clientWidth + 1;
    if (!isOverflowing()) return;

    // Collapse priority 3 first, then priority 2, and finally priority 1 right/center items on ultra-narrow screens
    for (const tier of [3, 2, 1]) {
      const tierEls = collapsible
        .filter((el) => {
          const p = Number(el.dataset.cmdPrio || '2');
          if (p !== tier) return false;
          if (tier === 1) {
            // Keep left-slot primary tools visible; allow center/right priority-1 items to overflow cleanly on <400px phones
            return Boolean(el.closest('.studio-cmd-center, .studio-cmd-right'));
          }
          return true;
        })
        .reverse();
      for (const el of tierEls) {
        if (!isOverflowing()) break;
        el.hidden = true;
        overflowBtn.hidden = false;
        const cid = el.dataset.cmdId;
        if (cid) hiddenIds.add(cid);
        el.querySelectorAll<HTMLElement>('[data-cmd-id]').forEach((sub) => {
          if (sub.dataset.cmdId) hiddenIds.add(sub.dataset.cmdId);
        });
      }
    }
  };

  if (overflowBtn) {
    overflowBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const overflowEntries: StudioContextMenuEntry[] = [];
      for (const it of spec.items) {
        if (it.kind === 'separator') continue;
        if (!hiddenIds.has(it.id)) continue;
        if (it.kind === 'button') {
          overflowEntries.push({
            id: `ov_${it.id}`,
            icon: it.icon,
            label: it.label || it.title,
            shortcut: it.shortcut,
            checked: it.active,
            disabled: it.disabled,
            onSelect: () => {
              const btn = bar.querySelector<HTMLButtonElement>(`[data-cmd-id="${it.id}"]`);
              it.onClick(btn || overflowBtn);
            }
          });
        } else if (it.kind === 'menu') {
          overflowEntries.push({ kind: 'heading', label: it.label || it.title });
          overflowEntries.push(...it.getMenuItems());
          overflowEntries.push({ kind: 'separator' });
        }
      }
      if (overflowEntries.length > 0) {
        openAnchoredToolbarMenu(overflowBtn, overflowEntries, `cmdbar-overflow-${spec.id}`);
      }
    });
  }

  activeObservers.get(bar)?.disconnect();
  if (typeof ResizeObserver !== 'undefined') {
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        recomputeOverflow();
      });
    });
    ro.observe(bar);
    activeObservers.set(bar, ro);
  }
  requestAnimationFrame(() => recomputeOverflow());
}
