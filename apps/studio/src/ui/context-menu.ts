import { escapeHtml } from '@leanui/core';
import { renderUiGlyphOrIcon } from './icons.js';

export type StudioContextMenuEntry =
  | { kind: 'separator'; filterGroup?: string | string[] }
  | { kind: 'heading'; label: string; filterGroup?: string | string[] }
  | {
      kind?: 'item';
      id?: string;
      label: string;
      /** Optional muted right-aligned secondary metadata (e.g. filename or runtime tag). */
      meta?: string;
      icon?: string;
      shortcut?: string;
      tone?: 'default' | 'accent' | 'danger';
      checked?: boolean;
      disabled?: boolean;
      title?: string;
      /** Category tab id(s) this item belongs to when `filterTabs` is used. */
      filterGroup?: string | string[];
      /** Extra searchable keywords (full target name, aliases, category, filename). */
      keywords?: string;
      onSelect: () => void;
    };

export interface StudioContextMenuFilterTab {
  id: string;
  label: string;
  count?: number;
}

export interface StudioContextMenuOptions {
  scope?: string;
  minWidth?: number;
  maxWidth?: number;
  maxHeight?: number;
  searchable?: boolean;
  searchPlaceholder?: string;
  filterTabs?: StudioContextMenuFilterTab[];
  defaultFilterTab?: string;
  align?: 'left' | 'right';
  onClose?: () => void;
}

const DEFAULT_MENU_MAX_WIDTH = 340;
const DEFAULT_CHROME_MENU_MAX_WIDTH = 376;
const DEFAULT_MENU_MAX_HEIGHT = 508;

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
  opts: { pad?: number; maxHeight?: number; maxWidth?: number; alignRight?: boolean } = {}
): void {
  const pad = opts.pad ?? 8;
  const availW = Math.max(180, window.innerWidth - pad * 2);
  const availH = Math.max(140, window.innerHeight - pad * 2);
  const capH = opts.maxHeight ? Math.min(opts.maxHeight, availH) : Math.min(DEFAULT_MENU_MAX_HEIGHT, availH);
  const capW = opts.maxWidth ? Math.min(opts.maxWidth, availW) : Math.min(DEFAULT_MENU_MAX_WIDTH, availW);

  // Measure natural unconstrained size first (respecting capW)
  menu.style.maxHeight = `${Math.round(capH)}px`;
  menu.style.maxWidth = `${Math.round(capW)}px`;
  menu.style.left = `${pad}px`;
  menu.style.top = `${pad}px`;

  const rect = menu.getBoundingClientRect();
  const naturalW = Math.min(capW, Math.ceil(Math.max(rect.width, menu.scrollWidth)));
  const naturalH = Math.min(capH, Math.ceil(Math.max(rect.height, menu.scrollHeight)));

  // Horizontal placement: align right edge if requested, else open right of pointer and flip if needed
  let left = opts.alignRight ? clientX - naturalW : clientX;
  if (!opts.alignRight && left + naturalW > window.innerWidth - pad) {
    if (clientX - naturalW >= pad) left = clientX - naturalW;
    else left = window.innerWidth - pad - naturalW;
  }
  left = Math.max(pad, Math.min(window.innerWidth - pad - naturalW, left));

  // Vertical placement: prefer below anchor; flip above if fits; otherwise use max clamped height
  const spaceBelow = window.innerHeight - clientY - pad;
  const spaceAbove = clientY - pad;
  const finalMaxH = Math.min(capH, availH);
  const renderH = Math.min(naturalH, finalMaxH);

  let top: number;
  if (renderH <= spaceBelow) {
    top = clientY;
  } else if (renderH <= spaceAbove) {
    top = clientY - renderH;
  } else if (spaceBelow >= spaceAbove && spaceBelow >= Math.min(renderH, 240)) {
    top = Math.max(pad, Math.min(clientY, window.innerHeight - pad - renderH));
  } else {
    top = Math.max(pad, Math.min(clientY - renderH, window.innerHeight - pad - renderH));
  }

  const maxHAtTop = Math.max(140, Math.min(finalMaxH, window.innerHeight - pad - top));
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

  const scrollTarget = menu.querySelector<HTMLElement>('.studio-ctx-body') || menu;
  const syncScrollAttr = () => {
    const overflows = scrollTarget.scrollHeight > scrollTarget.clientHeight + 2;
    menu.dataset.scrollable = overflows ? 'true' : 'false';
  };
  syncScrollAttr();
}

function matchesFilterGroup(fg: string | string[] | undefined, tabId: string): boolean {
  if (!fg) return true;
  return Array.isArray(fg) ? fg.includes(tabId) : fg === tabId;
}

function pruneEntries(raw: StudioContextMenuEntry[]): StudioContextMenuEntry[] {
  // Drop headings that have no items before the next heading/separator/end, and clean separators
  const withoutEmptyHeadings: StudioContextMenuEntry[] = [];
  for (let i = 0; i < raw.length; i++) {
    const cur = raw[i];
    if (cur.kind === 'heading') {
      let hasItem = false;
      for (let j = i + 1; j < raw.length; j++) {
        const nxt = raw[j];
        if (nxt.kind === 'heading' || nxt.kind === 'separator') break;
        hasItem = true;
        break;
      }
      if (!hasItem) continue;
    }
    withoutEmptyHeadings.push(cur);
  }

  const cleaned: StudioContextMenuEntry[] = [];
  for (const entry of withoutEmptyHeadings) {
    if (entry.kind === 'separator') {
      if (cleaned.length === 0 || cleaned[cleaned.length - 1].kind === 'separator') continue;
    }
    cleaned.push(entry);
  }
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].kind === 'separator') {
    cleaned.pop();
  }
  return cleaned;
}

/**
 * Displays a unified, accessible, keyboard-navigable, viewport-clamped Studio context menu
 * with optional live search filtering, category tabs, and right-aligned metadata across all stages.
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

  const filterTabs = opts.filterTabs && opts.filterTabs.length > 0 ? opts.filterTabs : undefined;
  const hasTabs = Boolean(filterTabs);
  const rawEntries = hasTabs ? entries : pruneEntries(entries);
  if (rawEntries.length === 0) return;

  const clickableItems = rawEntries.filter(
    (e): e is Extract<StudioContextMenuEntry, { onSelect: () => void }> =>
      e.kind !== 'separator' && e.kind !== 'heading'
  );
  if (clickableItems.length === 0) return;

  const enableSearch = opts.searchable ?? (hasTabs || clickableItems.length >= 18);
  const hasChrome = hasTabs || enableSearch;

  let activeTab =
    hasTabs && filterTabs
      ? (opts.defaultFilterTab && filterTabs.some((t) => t.id === opts.defaultFilterTab)
          ? opts.defaultFilterTab
          : filterTabs[0].id)
      : '';
  let searchQuery = '';

  const menu = document.createElement('div');
  menu.id = 'studioCtxMenu';
  menu.className = hasChrome ? 'studio-ctx-menu studio-ctx-has-chrome' : 'studio-ctx-menu scroller';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('tabindex', '-1');
  if (opts.scope) menu.dataset.ctxScope = opts.scope;
  if (opts.minWidth) menu.style.minWidth = `${opts.minWidth}px`;

  const maxW = opts.maxWidth ?? (hasChrome ? DEFAULT_CHROME_MENU_MAX_WIDTH : DEFAULT_MENU_MAX_WIDTH);
  const maxH = opts.maxHeight ?? DEFAULT_MENU_MAX_HEIGHT;
  if (hasChrome) {
    const fixedW = Math.min(maxW, Math.max(240, window.innerWidth - 16));
    menu.style.width = `${Math.round(fixedW)}px`;
  }

  const actionMap = new Map<string, () => void>();
  const keyMap = new WeakMap<Extract<StudioContextMenuEntry, { onSelect: () => void }>, string>();
  let actionIdx = 0;
  for (const item of clickableItems) {
    const key = item.id || `act_${actionIdx++}`;
    actionMap.set(key, item.onSelect);
    keyMap.set(item, key);
  }

  const renderEntryListHtml = (list: StudioContextMenuEntry[]): string => {
    const parts: string[] = [];
    for (const entry of list) {
      if (entry.kind === 'separator') {
        parts.push('<div class="studio-ctx-sep" role="separator"></div>');
        continue;
      }
      if (entry.kind === 'heading') {
        parts.push(`<div class="studio-ctx-heading">${escapeHtml(entry.label)}</div>`);
        continue;
      }
      const key = keyMap.get(entry) || entry.id || `act_${actionIdx++}`;
      const toneClass =
        entry.tone === 'danger' ? ' danger' : entry.tone === 'accent' ? ' accent' : '';
      const activeClass = entry.checked === true ? ' is-checked' : '';
      const checkPrefix =
        entry.checked === true ? '✓ ' : entry.checked === false && !entry.icon ? '○ ' : '';
      const iconHtml = entry.icon
        ? `<span class="studio-ctx-ico" aria-hidden="true">${renderUiGlyphOrIcon(entry.icon, 13)}</span>`
        : '';
      const metaHtml = entry.meta
        ? `<span class="studio-ctx-meta">${escapeHtml(entry.meta)}</span>`
        : '';
      const kbdHtml = entry.shortcut
        ? `<span class="studio-ctx-kbd">${escapeHtml(entry.shortcut)}</span>`
        : '';
      const trailHtml =
        metaHtml || kbdHtml ? `<span class="studio-ctx-trail">${metaHtml}${kbdHtml}</span>` : '';
      const tooltip = entry.title || (entry.meta ? `${entry.label} — ${entry.meta}` : undefined);
      const titleAttr = tooltip ? ` title="${escapeHtml(tooltip)}"` : '';
      parts.push(
        `<button type="button" class="studio-ctx-item${toneClass}${activeClass}" role="menuitem" data-studio-ctx="${escapeHtml(key)}"${entry.disabled ? ' disabled aria-disabled="true"' : ''}${titleAttr}><span class="studio-ctx-main">${iconHtml}<span class="studio-ctx-lbl">${escapeHtml(checkPrefix + entry.label)}</span></span>${trailHtml}</button>`
      );
    }
    return parts.join('');
  };

  let bodyEl: HTMLElement = menu;
  let searchInput: HTMLInputElement | null = null;
  let clearBtn: HTMLButtonElement | null = null;
  let countEl: HTMLSpanElement | null = null;

  const getFilteredEntries = (): StudioContextMenuEntry[] => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (trimmed) {
      const tokens = trimmed.split(/\s+/).filter(Boolean);
      const matched: StudioContextMenuEntry[] = [];
      for (const entry of rawEntries) {
        if (entry.kind === 'heading' || entry.kind === 'separator') {
          matched.push(entry);
          continue;
        }
        const hay = `${entry.label} ${entry.meta ?? ''} ${entry.keywords ?? ''} ${entry.shortcut ?? ''}`.toLowerCase();
        if (tokens.every((tok) => hay.includes(tok))) {
          matched.push(entry);
        }
      }
      return pruneEntries(matched);
    }

    if (hasTabs && activeTab) {
      const tabbed = rawEntries.filter((entry) => matchesFilterGroup(entry.filterGroup, activeTab));
      return pruneEntries(tabbed);
    }

    return pruneEntries(rawEntries);
  };

  const renderFilteredBody = () => {
    const filtered = getFilteredEntries();
    const visibleCount = filtered.filter((e) => e.kind !== 'separator' && e.kind !== 'heading').length;
    const isSearching = searchQuery.trim().length > 0;

    if (countEl) {
      countEl.textContent = isSearching
        ? `${visibleCount}/${clickableItems.length}`
        : `${visibleCount}`;
    }
    if (clearBtn) {
      clearBtn.hidden = !isSearching;
    }

    if (visibleCount === 0) {
      bodyEl.innerHTML = `<div class="studio-ctx-empty"><span>No matches for “${escapeHtml(searchQuery.trim())}”</span><button type="button" class="studio-ctx-empty-reset">Clear filter</button></div>`;
    } else {
      bodyEl.innerHTML = renderEntryListHtml(filtered);
    }
    bodyEl.scrollTop = 0;

    const overflows = bodyEl.scrollHeight > bodyEl.clientHeight + 2;
    menu.dataset.scrollable = overflows ? 'true' : 'false';
  };

  if (hasChrome) {
    const header = document.createElement('div');
    header.className = 'studio-ctx-header';

    if (enableSearch) {
      const placeholder = opts.searchPlaceholder || `Filter ${clickableItems.length} items…`;
      const searchWrap = document.createElement('div');
      searchWrap.className = 'studio-ctx-search-wrap';
      searchWrap.innerHTML = `
        <span class="studio-ctx-search-ico" aria-hidden="true">${renderUiGlyphOrIcon('ico:search', 12)}</span>
        <input type="text" class="studio-ctx-search" placeholder="${escapeHtml(placeholder)}" aria-label="${escapeHtml(placeholder)}" autocomplete="off" spellcheck="false" />
        <span class="studio-ctx-count" aria-live="polite">${clickableItems.length}</span>
        <button type="button" class="studio-ctx-clear" aria-label="Clear filter" title="Clear filter" hidden>×</button>
      `;
      header.appendChild(searchWrap);
      searchInput = searchWrap.querySelector<HTMLInputElement>('.studio-ctx-search');
      countEl = searchWrap.querySelector<HTMLSpanElement>('.studio-ctx-count');
      clearBtn = searchWrap.querySelector<HTMLButtonElement>('.studio-ctx-clear');
    }

    if (hasTabs && filterTabs) {
      const tabsEl = document.createElement('div');
      tabsEl.className = 'studio-ctx-tabs';
      tabsEl.setAttribute('role', 'tablist');
      tabsEl.innerHTML = filterTabs
        .map((tab) => {
          const isActive = tab.id === activeTab;
          const cntHtml = typeof tab.count === 'number' ? `<span class="studio-ctx-tab-n">${tab.count}</span>` : '';
          return `<button type="button" role="tab" class="studio-ctx-tab${isActive ? ' active' : ''}" aria-selected="${isActive ? 'true' : 'false'}" data-ctx-tab="${escapeHtml(tab.id)}">${escapeHtml(tab.label)}${cntHtml}</button>`;
        })
        .join('');
      header.appendChild(tabsEl);

      tabsEl.addEventListener('click', (e) => {
        const tabBtn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ctx-tab]');
        if (!tabBtn) return;
        e.stopPropagation();
        activeTab = tabBtn.dataset.ctxTab || activeTab;
        if (searchInput && searchQuery) {
          searchQuery = '';
          searchInput.value = '';
        }
        tabsEl.querySelectorAll<HTMLButtonElement>('[data-ctx-tab]').forEach((b) => {
          const on = b.dataset.ctxTab === activeTab;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderFilteredBody();
      });
    }

    const body = document.createElement('div');
    body.className = 'studio-ctx-body scroller';
    menu.appendChild(header);
    menu.appendChild(body);
    bodyEl = body;

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput!.value;
        const isSearching = searchQuery.trim().length > 0;
        menu.classList.toggle('is-searching', isSearching);
        renderFilteredBody();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        searchQuery = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        menu.classList.remove('is-searching');
        renderFilteredBody();
      });
    }

    renderFilteredBody();
  } else {
    menu.innerHTML = renderEntryListHtml(rawEntries);
  }

  document.body.appendChild(menu);
  activeMenuEl = menu;

  // Clamp cleanly within viewport bounds & enforce sensible max-height and max-width
  positionFloatingMenu(menu, clientX, clientY, {
    maxHeight: maxH,
    maxWidth: maxW,
    alignRight: opts.align === 'right'
  });

  const getEnabledItems = (): HTMLButtonElement[] =>
    Array.from(bodyEl.querySelectorAll<HTMLButtonElement>('.studio-ctx-item:not(:disabled)'));

  const invokeItem = (btn: HTMLButtonElement) => {
    if (btn.disabled) return;
    const key = btn.dataset.studioCtx;
    const fn = key ? actionMap.get(key) : undefined;
    closeStudioContextMenu();
    fn?.();
  };

  menu.addEventListener('click', (e) => {
    const resetBtn = (e.target as HTMLElement).closest<HTMLButtonElement>('.studio-ctx-empty-reset');
    if (resetBtn) {
      e.stopPropagation();
      searchQuery = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      menu.classList.remove('is-searching');
      renderFilteredBody();
      return;
    }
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
    const inSearch = searchInput && document.activeElement === searchInput;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (searchInput && searchQuery.trim().length > 0) {
        searchQuery = '';
        searchInput.value = '';
        menu.classList.remove('is-searching');
        renderFilteredBody();
        searchInput.focus();
        return;
      }
      closeStudioContextMenu();
      return;
    }

    const enabled = getEnabledItems();
    if (e.key === 'Enter' && inSearch) {
      if (enabled.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        invokeItem(enabled[0]);
      }
      return;
    }

    if (enabled.length === 0) return;
    const curIdx = enabled.indexOf(document.activeElement as HTMLButtonElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      const target = inSearch ? enabled[0] : enabled[(curIdx + 1 + enabled.length) % enabled.length];
      target?.focus();
      target?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      if (curIdx === 0 && searchInput) {
        searchInput.focus();
      } else {
        const target = inSearch
          ? enabled[enabled.length - 1]
          : enabled[(curIdx - 1 + enabled.length) % enabled.length];
        target?.focus();
        target?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'Home' && !inSearch) {
      e.preventDefault();
      e.stopPropagation();
      enabled[0]?.focus();
      enabled[0]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'End' && !inSearch) {
      e.preventDefault();
      e.stopPropagation();
      const last = enabled[enabled.length - 1];
      last?.focus();
      last?.scrollIntoView({ block: 'nearest' });
    } else if ((e.key === 'Enter' || e.key === ' ') && !inSearch) {
      const focused = document.activeElement as HTMLButtonElement | null;
      if (focused && menu.contains(focused) && focused.classList.contains('studio-ctx-item')) {
        e.preventDefault();
        e.stopPropagation();
        invokeItem(focused);
      }
    }
  };

  const onResizeOrBlur = () => closeStudioContextMenu();

  // Defer pointerdown listener by one tick so the opening click never immediately closes it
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

  // On desktop (fine pointer & wide screen), auto-focus search input so typing filters immediately;
  // on touch/mobile, avoid popping up the software keyboard automatically.
  const isCoarseOrSmall =
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    window.innerWidth <= 768;
  if (searchInput && !isCoarseOrSmall) {
    searchInput.focus({ preventScroll: true });
  } else {
    menu.focus({ preventScroll: true });
  }
}
