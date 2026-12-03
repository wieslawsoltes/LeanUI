import { escapeHtml } from '@leanui/core';
import { renderUiGlyphOrIcon } from './icons.js';

export type StudioContextMenuEntry =
  | { kind: 'separator' }
  | { kind: 'heading'; label: string }
  | {
      kind?: 'item';
      id?: string;
      label: string;
      icon?: string;
      shortcut?: string;
      tone?: 'default' | 'accent' | 'danger';
      checked?: boolean;
      disabled?: boolean;
      title?: string;
      onSelect: () => void;
    };

export interface StudioContextMenuOptions {
  scope?: string;
  minWidth?: number;
  maxHeight?: number;
  onClose?: () => void;
}

let activeMenuEl: HTMLDivElement | null = null;
let activeCleanup: (() => void) | null = null;

export function closeStudioContextMenu(): void {
  if (activeCleanup) {
    const fn = activeCleanup;
    activeCleanup = null;
    fn();
  }
  if (activeMenuEl) {
    activeMenuEl.remove();
    activeMenuEl = null;
  }
}

export function isStudioContextMenuOpen(): boolean {
  return Boolean(activeMenuEl && activeMenuEl.isConnected);
}

/**
 * Dynamically clamps a fixed-position context/popover menu inside the live viewport,
 * flipping above/left of the pointer when space is tighter below/right and enforcing an
 * exact `max-height` so vertical scrolling activates cleanly whenever items don't fit.
 */
export function positionFloatingMenu(
  menu: HTMLElement,
  clientX: number,
  clientY: number,
  opts: { pad?: number; maxHeight?: number; maxWidth?: number } = {}
): void {
  const pad = opts.pad ?? 8;
  const availW = Math.max(160, window.innerWidth - pad * 2);
  const availH = Math.max(120, window.innerHeight - pad * 2);
  const capH = opts.maxHeight ? Math.min(opts.maxHeight, availH) : availH;
  const capW = opts.maxWidth ? Math.min(opts.maxWidth, availW) : availW;

  // Measure natural unconstrained size first
  menu.style.maxHeight = 'none';
  menu.style.maxWidth = `${Math.round(capW)}px`;
  menu.style.left = `${pad}px`;
  menu.style.top = `${pad}px`;

  const rect = menu.getBoundingClientRect();
  const naturalW = Math.min(capW, Math.ceil(Math.max(rect.width, menu.scrollWidth)));
  const naturalH = Math.ceil(Math.max(rect.height, menu.scrollHeight));

  // Horizontal placement: prefer opening right of cursor; flip left if needed, then clamp
  let left = clientX;
  if (left + naturalW > window.innerWidth - pad) {
    if (clientX - naturalW >= pad) left = clientX - naturalW;
    else left = window.innerWidth - pad - naturalW;
  }
  left = Math.max(pad, Math.min(window.innerWidth - pad - naturalW, left));

  // Vertical placement: prefer below cursor; flip above if fits; otherwise use max clamped viewport height
  const spaceBelow = window.innerHeight - clientY - pad;
  const spaceAbove = clientY - pad;
  const finalMaxH = Math.min(capH, availH);
  const renderH = Math.min(naturalH, finalMaxH);

  let top: number;
  if (naturalH <= spaceBelow && naturalH <= finalMaxH) {
    top = clientY;
  } else if (naturalH <= spaceAbove && naturalH <= finalMaxH) {
    top = clientY - naturalH;
  } else if (spaceBelow >= spaceAbove && spaceBelow >= Math.min(renderH, 240)) {
    top = Math.max(pad, Math.min(clientY, window.innerHeight - pad - renderH));
  } else {
    top = Math.max(pad, Math.min(clientY - renderH, window.innerHeight - pad - renderH));
  }

  const maxHAtTop = Math.max(120, Math.min(finalMaxH, window.innerHeight - pad - top));
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
  menu.style.maxHeight = `${Math.round(maxHAtTop)}px`;
  menu.scrollTop = 0;

  // Bind wheel containment once so scrolling inside a menu never zooms/pans underlying canvases
  if (!menu.dataset.wheelContained) {
    menu.dataset.wheelContained = '1';
    menu.addEventListener('wheel', (e) => {
      e.stopPropagation();
    });
  }

  const syncScrollAttr = () => {
    const overflows = menu.scrollHeight > menu.clientHeight + 2;
    menu.dataset.scrollable = overflows ? 'true' : 'false';
  };
  syncScrollAttr();
}

/**
 * Displays a unified, accessible, keyboard-navigable, viewport-clamped Studio context menu
 * across Designer, Graph, Palette, Preview, Explorer, Console, Timeline, Code Panels & Spatial Stages.
 */
export function showStudioContextMenu(
  clientX: number,
  clientY: number,
  entries: StudioContextMenuEntry[],
  opts: StudioContextMenuOptions = {}
): void {
  // Close any legacy canvas popover or existing unified menu first
  closeStudioContextMenu();
  const legacyPopover = document.getElementById('canvasContextMenu');
  if (legacyPopover) {
    try {
      if (legacyPopover.matches(':popover-open')) legacyPopover.hidePopover();
    } catch {
      legacyPopover.style.display = 'none';
    }
  }

  // Strip redundant leading/trailing/duplicate separators
  const normalized: StudioContextMenuEntry[] = [];
  for (const entry of entries) {
    if (entry.kind === 'separator') {
      if (normalized.length === 0 || normalized[normalized.length - 1].kind === 'separator') continue;
    }
    normalized.push(entry);
  }
  while (normalized.length > 0 && normalized[normalized.length - 1].kind === 'separator') {
    normalized.pop();
  }
  if (normalized.length === 0) return;

  const menu = document.createElement('div');
  menu.id = 'studioCtxMenu';
  menu.className = 'studio-ctx-menu scroller';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('tabindex', '-1');
  if (opts.scope) menu.dataset.ctxScope = opts.scope;
  if (opts.minWidth) menu.style.minWidth = `${opts.minWidth}px`;
  if (opts.maxHeight) menu.style.maxHeight = `${opts.maxHeight}px`;

  const actionMap = new Map<string, () => void>();
  let actionIdx = 0;

  const htmlParts: string[] = [];
  for (const entry of normalized) {
    if (entry.kind === 'separator') {
      htmlParts.push('<div class="studio-ctx-sep" role="separator"></div>');
      continue;
    }
    if (entry.kind === 'heading') {
      htmlParts.push(`<div class="studio-ctx-heading">${escapeHtml(entry.label)}</div>`);
      continue;
    }
    const key = entry.id || `act_${actionIdx++}`;
    actionMap.set(key, entry.onSelect);
    const toneClass =
      entry.tone === 'danger' ? ' danger' : entry.tone === 'accent' ? ' accent' : '';
    const checkPrefix =
      entry.checked === true ? '✓ ' : entry.checked === false ? '○ ' : '';
    const iconHtml = entry.icon
      ? `<span class="studio-ctx-ico" aria-hidden="true">${renderUiGlyphOrIcon(entry.icon, 13)}</span>`
      : '';
    const kbdHtml = entry.shortcut
      ? `<span class="studio-ctx-kbd">${escapeHtml(entry.shortcut)}</span>`
      : '';
    const titleAttr = entry.title ? ` title="${escapeHtml(entry.title)}"` : '';
    htmlParts.push(
      `<button type="button" class="studio-ctx-item${toneClass}" role="menuitem" data-studio-ctx="${escapeHtml(key)}"${entry.disabled ? ' disabled aria-disabled="true"' : ''}${titleAttr}><span class="studio-ctx-main">${iconHtml}<span class="studio-ctx-lbl">${escapeHtml(checkPrefix + entry.label)}</span></span>${kbdHtml}</button>`
    );
  }

  menu.innerHTML = htmlParts.join('');
  document.body.appendChild(menu);
  activeMenuEl = menu;

  // Clamp cleanly within viewport bounds & enforce dynamic max-height for vertical scrolling
  positionFloatingMenu(menu, clientX, clientY, { maxHeight: opts.maxHeight });

  const getEnabledItems = (): HTMLButtonElement[] =>
    Array.from(menu.querySelectorAll<HTMLButtonElement>('.studio-ctx-item:not(:disabled)'));

  const invokeItem = (btn: HTMLButtonElement) => {
    if (btn.disabled) return;
    const key = btn.dataset.studioCtx;
    const fn = key ? actionMap.get(key) : undefined;
    closeStudioContextMenu();
    fn?.();
  };

  menu.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.studio-ctx-item');
    if (btn) {
      e.stopPropagation();
      invokeItem(btn);
    }
  });

  menu.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  const onPointerDown = (e: PointerEvent) => {
    if (!menu.contains(e.target as Node)) {
      closeStudioContextMenu();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!activeMenuEl) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeStudioContextMenu();
      return;
    }
    const enabled = getEnabledItems();
    if (enabled.length === 0) return;
    const curIdx = enabled.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      const target = enabled[(curIdx + 1 + enabled.length) % enabled.length];
      target?.focus();
      target?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const target = enabled[(curIdx - 1 + enabled.length) % enabled.length];
      target?.focus();
      target?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      enabled[0]?.focus();
      enabled[0]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      const last = enabled[enabled.length - 1];
      last?.focus();
      last?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' || e.key === ' ') {
      const focused = document.activeElement as HTMLButtonElement | null;
      if (focused && menu.contains(focused) && focused.classList.contains('studio-ctx-item')) {
        e.preventDefault();
        e.stopPropagation();
        invokeItem(focused);
      }
    }
  };

  const onResizeOrBlur = () => closeStudioContextMenu();

  // Defer pointerdown listener by one tick so the opening right-click never immediately closes it
  const timerId = window.setTimeout(() => {
    window.addEventListener('pointerdown', onPointerDown, true);
  }, 0);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('resize', onResizeOrBlur);
  window.addEventListener('blur', onResizeOrBlur);

  activeCleanup = () => {
    window.clearTimeout(timerId);
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', onResizeOrBlur);
    window.removeEventListener('blur', onResizeOrBlur);
    opts.onClose?.();
  };

  menu.focus({ preventScroll: true });
}
