/**
 * Shared accessible horizontal tab-strip utilities for LeanUI Studio:
 * - Mouse-wheel (vertical + horizontal) scrolling
 * - Native touch horizontal panning (`touch-action: pan-x`) + long-press drag disambiguation
 * - Overflow detection with scroll chevrons, fade-edge fallbacks, and all-tabs picker support
 * - Drag edge auto-scrolling via requestAnimationFrame
 * - Layout-midpoint insertion slot computation with no-op suppression
 * - FLIP reorder animations (respecting prefers-reduced-motion)
 * - Polite live-region announcements for keyboard & pointer reordering
 */

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.(REDUCED_MOTION_QUERY).matches;
}

let liveRegionEl: HTMLDivElement | null = null;
let liveRegionTimer: number | null = null;

export function announceTabStatus(message: string): void {
  if (typeof document === 'undefined' || !message) return;
  if (!liveRegionEl) {
    liveRegionEl = document.createElement('div');
    liveRegionEl.id = 'leanuiTabLiveRegion';
    liveRegionEl.className = 'sr-only';
    liveRegionEl.setAttribute('aria-live', 'polite');
    liveRegionEl.setAttribute('aria-atomic', 'true');
    document.body.appendChild(liveRegionEl);
  }
  if (liveRegionTimer !== null) {
    window.clearTimeout(liveRegionTimer);
  }
  liveRegionEl.textContent = '';
  liveRegionTimer = window.setTimeout(() => {
    if (liveRegionEl) liveRegionEl.textContent = message;
    liveRegionTimer = null;
  }, 40);
}

/**
 * Translates vertical mouse-wheel scrolling (deltaY) and horizontal trackpad scrolling (deltaX)
 * into horizontal scrollLeft movement on an overflowing tab strip.
 */
export function bindHorizontalWheelScroll(listEl: HTMLElement, targetEl: HTMLElement = listEl): () => void {
  const onWheel = (e: WheelEvent) => {
    const maxScroll = listEl.scrollWidth - listEl.clientWidth;
    if (maxScroll <= 1) return;

    const unitScale =
      e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? Math.max(120, listEl.clientWidth * 0.85) : 1;
    const dx = e.deltaX * unitScale;
    const dy = e.deltaY * unitScale;
    const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(delta) < 0.1) return;

    const next = Math.max(0, Math.min(maxScroll, listEl.scrollLeft + delta));
    // Always prevent vertical scroll chaining while wheeling directly on an overflowing tab strip
    e.preventDefault();
    if (Math.abs(next - listEl.scrollLeft) > 0.1) {
      listEl.scrollLeft = next;
    }
  };

  targetEl.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    targetEl.removeEventListener('wheel', onWheel);
  };
}

/**
 * Scrolls a specific tab inside its immediate horizontal scroll container without scrolling the page,
 * keeping a small edge padding so the revealed tab stays clear of fade masks.
 */
export function scrollTabIntoView(
  tabEl: HTMLElement | null | undefined,
  opts?: { behavior?: ScrollBehavior; edgePadding?: number }
): void {
  if (!tabEl) return;
  const listEl = tabEl.parentElement;
  if (!listEl) return;
  const maxScroll = listEl.scrollWidth - listEl.clientWidth;
  if (maxScroll <= 1) return;

  const pad = opts?.edgePadding ?? 24;
  const behavior: ScrollBehavior =
    opts?.behavior === 'smooth' && !prefersReducedMotion() ? 'smooth' : 'auto';

  const listRect = listEl.getBoundingClientRect();
  const tabRect = tabEl.getBoundingClientRect();
  const relLeft = tabRect.left - listRect.left + listEl.scrollLeft;
  const relRight = relLeft + tabRect.width;

  const viewLeft = listEl.scrollLeft + pad;
  const viewRight = listEl.scrollLeft + listEl.clientWidth - pad;

  let target: number | null = null;
  if (relLeft < viewLeft) {
    target = Math.max(0, relLeft - pad);
  } else if (relRight > viewRight) {
    target = Math.min(maxScroll, relRight - listEl.clientWidth + pad);
  }

  if (target !== null && Math.abs(target - listEl.scrollLeft) > 1) {
    listEl.scrollTo({ left: Math.round(target), behavior });
  }
}

export interface TabStripControlElements {
  prevBtn?: HTMLButtonElement | null;
  nextBtn?: HTMLButtonElement | null;
  overflowBtn?: HTMLButtonElement | null;
  onOpenOverflow?: (anchorBtn: HTMLButtonElement) => void;
  itemSelector?: string;
}

export function syncTabStripOverflow(listEl: HTMLElement, els?: TabStripControlElements): void {
  const maxScroll = Math.max(0, listEl.scrollWidth - listEl.clientWidth);
  const overflowing = maxScroll > 2;
  const atStart = listEl.scrollLeft <= 1;
  const atEnd = listEl.scrollLeft >= maxScroll - 1;

  listEl.dataset.overflowing = overflowing ? 'true' : 'false';
  listEl.classList.toggle('more-start', overflowing && !atStart);
  listEl.classList.toggle('more-end', overflowing && !atEnd);

  if (els?.prevBtn) {
    els.prevBtn.hidden = !overflowing;
    els.prevBtn.disabled = !overflowing || atStart;
  }
  if (els?.nextBtn) {
    els.nextBtn.hidden = !overflowing;
    els.nextBtn.disabled = !overflowing || atEnd;
  }
  if (els?.overflowBtn) {
    els.overflowBtn.hidden = !overflowing;
  }
}

/**
 * Enhances a horizontal tab list with:
 * - Mouse wheel horizontal scrolling
 * - Scroll chevrons (`‹` / `›`) and overflow dropdown button visibility/state sync
 * - Scroll-fade edge class fallback when scroll-driven animations are unsupported
 * - Focus-visible auto-reveal for keyboard navigation
 */
export function attachTabStripControls(
  listEl: HTMLElement,
  els: TabStripControlElements
): () => void {
  const cleanups: Array<() => void> = [];
  const wheelHost =
    listEl.closest<HTMLElement>('.dock-tab-strip-wrap, .doc-tabs-strip-wrap') ?? listEl;
  cleanups.push(bindHorizontalWheelScroll(listEl, wheelHost));

  const sync = () => syncTabStripOverflow(listEl, els);
  const onScroll = () => sync();
  listEl.addEventListener('scroll', onScroll, { passive: true });
  cleanups.push(() => listEl.removeEventListener('scroll', onScroll));

  // Keep focused tab fully visible when keyboard navigating via Tab / Arrow keys
  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const item = els.itemSelector ? target.closest<HTMLElement>(els.itemSelector) : target;
    if (!item || !listEl.contains(item)) return;
    if (item.matches(':focus-visible') || target.matches(':focus-visible')) {
      scrollTabIntoView(item, { behavior: 'auto' });
    }
  };
  listEl.addEventListener('focusin', onFocusIn);
  cleanups.push(() => listEl.removeEventListener('focusin', onFocusIn));

  const stepScroll = (dir: -1 | 1) => {
    const step = Math.max(120, Math.round(listEl.clientWidth * 0.68));
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    listEl.scrollBy({ left: dir * step, behavior });
  };

  if (els.prevBtn) {
    const onPrev = (e: MouseEvent) => {
      e.stopPropagation();
      stepScroll(-1);
    };
    els.prevBtn.addEventListener('click', onPrev);
    cleanups.push(() => els.prevBtn?.removeEventListener('click', onPrev));
  }

  if (els.nextBtn) {
    const onNext = (e: MouseEvent) => {
      e.stopPropagation();
      stepScroll(1);
    };
    els.nextBtn.addEventListener('click', onNext);
    cleanups.push(() => els.nextBtn?.removeEventListener('click', onNext));
  }

  if (els.overflowBtn && els.onOpenOverflow) {
    const onOverflow = (e: MouseEvent) => {
      e.stopPropagation();
      els.onOpenOverflow!(els.overflowBtn!);
    };
    els.overflowBtn.addEventListener('click', onOverflow);
    cleanups.push(() => els.overflowBtn?.removeEventListener('click', onOverflow));
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => sync());
    ro.observe(listEl);
    cleanups.push(() => ro.disconnect());
  }

  // IntersectionObserver fallback for fade hints when CSS scroll-driven animations are unavailable
  const supportsScrollTimeline =
    typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline', 'scroll()');
  if (!supportsScrollTimeline && typeof IntersectionObserver !== 'undefined') {
    const first = listEl.firstElementChild;
    const last = listEl.lastElementChild;
    if (first && last) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const { target, intersectionRatio } of entries) {
            if (target === first) listEl.classList.toggle('more-start', intersectionRatio < 1);
            if (target === last) listEl.classList.toggle('more-end', intersectionRatio < 1);
          }
        },
        { root: listEl, threshold: 1, rootMargin: '1px' }
      );
      io.observe(first);
      io.observe(last);
      cleanups.push(() => io.disconnect());
    }
  }

  // Initial sync (and one post-layout frame to catch webfont/flex width settle)
  sync();
  const rafId = requestAnimationFrame(sync);
  cleanups.push(() => cancelAnimationFrame(rafId));

  return () => {
    for (const fn of cleanups) fn();
  };
}

export interface HorizontalInsertSlot {
  insertIndex: number;
  caretX: number;
  caretY: number;
  caretH: number;
  isNoOp: boolean;
  beforeLabel: string | null;
}

/**
 * Computes exact drop insertion index and clamped caret coordinates inside a horizontal tab list.
 * Detects no-op drops (dropping an item in its own slot) so no misleading caret is drawn.
 */
export function computeHorizontalInsertSlot(
  listEl: HTMLElement,
  itemSelector: string,
  clientX: number,
  draggedEl?: HTMLElement | null
): HorizontalInsertSlot {
  const listRect = listEl.getBoundingClientRect();
  const tabs = [...listEl.querySelectorAll<HTMLElement>(itemSelector)];
  const isRtl = getComputedStyle(listEl).direction === 'rtl';

  let insertIndex = tabs.length;
  let rawCaretX = isRtl ? listRect.right - 2 : listRect.left + 2;

  for (let i = 0; i < tabs.length; i++) {
    const tr = tabs[i].getBoundingClientRect();
    const mid = tr.left + tr.width / 2;
    const pastMid = isRtl ? clientX > mid : clientX < mid;
    if (pastMid) {
      insertIndex = i;
      const prevRect = i > 0 ? tabs[i - 1].getBoundingClientRect() : null;
      if (prevRect) {
        rawCaretX = isRtl ? (tr.right + prevRect.left) / 2 : (prevRect.right + tr.left) / 2;
      } else {
        rawCaretX = isRtl ? tr.right + 1 : tr.left - 1;
      }
      break;
    }
    rawCaretX = isRtl ? tr.left - 1 : tr.right + 1;
  }

  const caretX = Math.max(listRect.left + 1, Math.min(listRect.right - 3, rawCaretX));
  const draggedIdx = draggedEl ? tabs.indexOf(draggedEl) : -1;
  const isNoOp = draggedIdx !== -1 && (insertIndex === draggedIdx || insertIndex === draggedIdx + 1);
  const beforeLabel = tabs[insertIndex]?.textContent?.trim() || null;

  return {
    insertIndex,
    caretX,
    caretY: listRect.top + 4,
    caretH: Math.max(14, listRect.height - 8),
    isNoOp,
    beforeLabel
  };
}

/**
 * Captures horizontal screen positions of tabs before a DOM reorder for FLIP animation.
 */
export function captureTabRects(
  listEl: HTMLElement,
  itemSelector: string,
  keyAttr: string
): Map<string, number> {
  const map = new Map<string, number>();
  if (prefersReducedMotion()) return map;
  listEl.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
    const key = el.getAttribute(keyAttr);
    if (key) map.set(key, el.getBoundingClientRect().left);
  });
  return map;
}

/**
 * Plays a smooth FLIP horizontal slide animation from previously captured tab positions.
 */
export function animateTabFlip(
  listEl: HTMLElement,
  itemSelector: string,
  keyAttr: string,
  prevLefts: Map<string, number>
): void {
  if (prefersReducedMotion() || prevLefts.size === 0) return;
  listEl.querySelectorAll<HTMLElement>(itemSelector).forEach((el) => {
    const key = el.getAttribute(keyAttr);
    if (!key) return;
    const oldLeft = prevLefts.get(key);
    if (oldLeft === undefined) return;
    const newLeft = el.getBoundingClientRect().left;
    const dx = oldLeft - newLeft;
    if (Math.abs(dx) < 1) return;
    el.getAnimations().forEach((a) => a.finish());
    el.animate(
      [
        { translate: `${Math.round(dx)}px 0` },
        { translate: '0 0' }
      ],
      {
        duration: 180,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
      }
    );
  });
}

/**
 * Edge auto-scroller during pointer tab drags: scrolls a horizontal tab strip smoothly
 * when the pointer nears or passes its left/right edges, re-invoking onScrolled each frame.
 */
export interface EdgeAutoScroller {
  start: () => void;
  stop: () => void;
}

export function createEdgeAutoScroller(
  getTargetList: () => HTMLElement | null,
  getPointer: () => { x: number; y: number } | null,
  onScrolled: () => void
): EdgeAutoScroller {
  let rafId = 0;
  let lastTs = 0;

  const tick = (ts: number) => {
    const dt = lastTs ? Math.min(48, ts - lastTs) : 16;
    lastTs = ts;

    const listEl = getTargetList();
    const pt = getPointer();
    if (listEl && pt) {
      const maxScroll = listEl.scrollWidth - listEl.clientWidth;
      if (maxScroll > 1) {
        const rect = listEl.getBoundingClientRect();
        if (pt.y >= rect.top - 32 && pt.y <= rect.bottom + 32) {
          const edgeW = Math.min(54, Math.max(24, rect.width / 3));
          let speed = 0; // px per second
          if (pt.x < rect.left + edgeW && pt.x >= rect.left - 96 && listEl.scrollLeft > 0) {
            const depth = Math.min(2.2, (rect.left + edgeW - pt.x) / edgeW);
            speed = -(110 + depth * 280);
          } else if (pt.x > rect.right - edgeW && pt.x <= rect.right + 96 && listEl.scrollLeft < maxScroll) {
            const depth = Math.min(2.2, (pt.x - (rect.right - edgeW)) / edgeW);
            speed = 110 + depth * 280;
          }
          if (speed !== 0) {
            const prev = listEl.scrollLeft;
            listEl.scrollLeft = Math.max(0, Math.min(maxScroll, prev + (speed * dt) / 1000));
            if (Math.abs(listEl.scrollLeft - prev) > 0.2) {
              onScrolled();
            }
          }
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  };

  return {
    start() {
      if (rafId) return;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
    }
  };
}
