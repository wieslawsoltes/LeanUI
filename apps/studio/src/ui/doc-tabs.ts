import { escapeHtml } from '@leanui/core';
import type { EditorTab } from '../state.js';
import { positionFloatingMenu } from './context-menu.js';
import {
  hitTestDocSplitDropZone,
  renderDropPreviewOverlay,
  type DocSplitDropHit
} from './doc-split.js';
import { renderIcon } from './icons.js';
import {
  animateTabFlip,
  announceTabStatus,
  attachTabStripControls,
  captureTabRects,
  computeHorizontalInsertSlot,
  createEdgeAutoScroller,
  scrollTabIntoView
} from './tab-strip.js';

export interface DocumentTabsCallbacks {
  getTabs: () => EditorTab[];
  getActiveTabId: () => string;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onReorderTab: (fromIndex: number, toIndex: number) => void;
  onCloseOtherTabs: (keepTabId: string) => void;
  onCloseAllTabs: () => void;
  onSplitTab?: (tabId: string, orientation: 'horizontal' | 'vertical') => void;
  onDropTabOnPane?: (tabId: string, paneId: string, zone: 'left' | 'right' | 'top' | 'bottom' | 'center') => void;
}

export class DocumentTabsController {
  private listEl: HTMLElement;
  private prevBtn: HTMLButtonElement | null;
  private nextBtn: HTMLButtonElement | null;
  private overflowBtn: HTMLButtonElement | null;
  private callbacks: DocumentTabsCallbacks;
  private cleanupStrip: (() => void) | null = null;
  private savedScrollLeft = 0;
  private lastActiveTabId: string | null = null;
  private suppressClickUntil = 0;
  private dragging = false;

  private caretEl: HTMLDivElement;
  private ghostEl: HTMLDivElement;
  private menuEl: HTMLDivElement;

  constructor(
    els: {
      listEl: HTMLElement;
      prevBtn: HTMLButtonElement | null;
      nextBtn: HTMLButtonElement | null;
      overflowBtn: HTMLButtonElement | null;
    },
    callbacks: DocumentTabsCallbacks
  ) {
    this.listEl = els.listEl;
    this.prevBtn = els.prevBtn;
    this.nextBtn = els.nextBtn;
    this.overflowBtn = els.overflowBtn;
    this.callbacks = callbacks;

    this.caretEl = document.createElement('div');
    this.caretEl.className = 'dock-tab-caret';
    this.caretEl.hidden = true;
    document.body.appendChild(this.caretEl);

    this.ghostEl = document.createElement('div');
    this.ghostEl.className = 'dock-drag-ghost';
    this.ghostEl.hidden = true;
    document.body.appendChild(this.ghostEl);

    this.menuEl = document.createElement('div');
    this.menuEl.className = 'dock-tab-ctx-menu';
    this.menuEl.setAttribute('role', 'menu');
    this.menuEl.hidden = true;
    document.body.appendChild(this.menuEl);

    document.addEventListener('pointerdown', (e) => {
      const target = e.target as Node;
      if (
        !this.menuEl.hidden &&
        !this.menuEl.contains(target) &&
        !(target instanceof HTMLElement && target === this.overflowBtn)
      ) {
        this.menuEl.hidden = true;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.menuEl.hidden) {
        this.menuEl.hidden = true;
      }
    });
  }

  public render(opts?: { revealActive?: boolean; focusTabId?: string; prevRects?: Map<string, number> }): void {
    const tabs = this.callbacks.getTabs();
    const activeTabId = this.callbacks.getActiveTabId();

    this.savedScrollLeft = this.listEl.scrollLeft;
    if (this.cleanupStrip) {
      this.cleanupStrip();
      this.cleanupStrip = null;
    }

    this.listEl.innerHTML = tabs
      .map((tab) => {
        const isActive = tab.id === activeTabId;
        const codeIconMap: Record<string, Parameters<typeof renderIcon>[0]> = {
          lean: 'leanLambda',
          html: 'htmlCode',
          tsx: 'reactAtom',
          uno: 'unoBolt',
          ferro: 'rustGear'
        };
        const icoName =
          tab.kind === 'code'
            ? codeIconMap[tab.codeTarget || 'lean'] || 'htmlCode'
            : tab.kind === 'workflow'
              ? 'workflow'
              : 'graph';
        const ico =
          tab.kind === 'canvas'
            ? '<span style="font-size:12px;line-height:1;color:#818cf8" aria-hidden="true">∞</span>'
            : renderIcon(icoName, { size: 12 });
        const dot =
          tab.kind !== 'code' && tab.projectColor
            ? `<span class="doc-tab-dot" style="background:${escapeHtml(tab.projectColor)}"></span>`
            : '';
        return `<div class="doc-tab${isActive ? ' active' : ''}${tab.kind === 'code' ? ' is-code-tab' : ''}" role="tab" tabindex="${isActive ? '0' : '-1'}" aria-selected="${isActive ? 'true' : 'false'}" data-doc-tab="${escapeHtml(tab.id)}" title="${escapeHtml(tab.title)} — Drag or Alt+←/→ to reorder · Wheel/Swipe to scroll · Right-click for menu">
          ${dot}<span class="doc-tab-ico">${ico}</span>
          <span class="doc-tab-title">${escapeHtml(tab.title)}</span>
          <button type="button" class="doc-tab-close" data-close-tab="${escapeHtml(tab.id)}" aria-label="Close ${escapeHtml(tab.title)}" tabindex="-1">×</button>
        </div>`;
      })
      .join('');

    if (this.savedScrollLeft > 0) {
      this.listEl.scrollLeft = this.savedScrollLeft;
    }

    this.cleanupStrip = attachTabStripControls(this.listEl, {
      prevBtn: this.prevBtn,
      nextBtn: this.nextBtn,
      overflowBtn: this.overflowBtn,
      onOpenOverflow: (anchor) => this.openOverflowMenu(anchor),
      itemSelector: '.doc-tab'
    });

    this.listEl.querySelectorAll<HTMLElement>('[data-doc-tab]').forEach((el) => {
      const tabId = el.dataset.docTab!;
      el.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('[data-close-tab]')) return;
        this.beginDrag(e, tabId, el);
      });
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-close-tab]')) return;
        if (performance.now() < this.suppressClickUntil) {
          e.preventDefault();
          return;
        }
        if (tabId === this.callbacks.getActiveTabId()) {
          scrollTabIntoView(el, { behavior: 'smooth' });
          return;
        }
        this.callbacks.onSwitchTab(tabId);
      });
      el.addEventListener('auxclick', (e) => {
        if (e.button === 1) {
          e.preventDefault();
          this.callbacks.onCloseTab(tabId);
        }
      });
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.openContextMenu(e.clientX, e.clientY, tabId);
      });
      el.addEventListener('keydown', (e) => {
        const items = [...this.listEl.querySelectorAll<HTMLElement>('.doc-tab')];
        const idx = items.indexOf(el);
        if (idx === -1) return;

        if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) {
          e.preventDefault();
          const currentTabs = this.callbacks.getTabs();
          const isRtl = getComputedStyle(this.listEl).direction === 'rtl';
          let targetIdx = idx;
          if (e.key === 'Home') targetIdx = 0;
          else if (e.key === 'End') targetIdx = currentTabs.length - 1;
          else {
            const delta = (e.key === 'ArrowLeft' && !isRtl) || (e.key === 'ArrowRight' && isRtl) ? -1 : 1;
            targetIdx = Math.max(0, Math.min(currentTabs.length - 1, idx + delta));
          }
          if (targetIdx !== idx) {
            this.performReorder(idx, targetIdx, tabId, true);
          }
          return;
        }

        if (!e.altKey && !e.ctrlKey && !e.metaKey) {
          let nextIdx: number | null = null;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = items.length - 1;
          if (nextIdx !== null && items[nextIdx]) {
            e.preventDefault();
            items[nextIdx].focus();
            scrollTabIntoView(items[nextIdx], { behavior: 'auto' });
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.callbacks.onSwitchTab(tabId);
          }
        }
      });
    });

    this.listEl.querySelectorAll<HTMLButtonElement>('[data-close-tab]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onCloseTab(btn.dataset.closeTab!);
      });
    });

    const activeChanged = this.lastActiveTabId !== activeTabId;
    this.lastActiveTabId = activeTabId;

    if (opts?.focusTabId) {
      const focused = this.listEl.querySelector<HTMLElement>(`[data-doc-tab="${CSS.escape(opts.focusTabId)}"]`);
      if (focused) {
        scrollTabIntoView(focused, { behavior: 'auto' });
        focused.focus({ preventScroll: true });
      }
    } else if (opts?.revealActive || activeChanged) {
      const activeEl = this.listEl.querySelector<HTMLElement>('.doc-tab.active');
      if (activeEl) {
        requestAnimationFrame(() => scrollTabIntoView(activeEl, { behavior: 'auto' }));
      }
    }

    if (opts?.prevRects && opts.prevRects.size > 0) {
      animateTabFlip(this.listEl, '.doc-tab', 'data-doc-tab', opts.prevRects);
    }
  }

  private performReorder(fromIndex: number, toIndex: number, tabId: string, focusMoved: boolean): void {
    const tabs = this.callbacks.getTabs();
    const clamped = Math.max(0, Math.min(tabs.length - 1, toIndex));
    if (fromIndex === clamped || fromIndex < 0 || fromIndex >= tabs.length) return;
    const prevRects = captureTabRects(this.listEl, '.doc-tab', 'data-doc-tab');
    const title = tabs[fromIndex]?.title ?? 'Tab';
    this.callbacks.onReorderTab(fromIndex, clamped);
    this.render({ revealActive: !focusMoved, focusTabId: focusMoved ? tabId : undefined, prevRects });
    announceTabStatus(`${title} moved to tab ${clamped + 1} of ${tabs.length}`);
  }

  private beginDrag(e: PointerEvent, tabId: string, tabEl: HTMLElement): void {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const tabs = this.callbacks.getTabs();
    if ((tabs.length < 2 && !this.callbacks.onSplitTab) || this.dragging) return;

    const fromIndex = tabs.findIndex((t) => t.id === tabId);
    if (fromIndex === -1) return;
    const tabTitle = tabs[fromIndex].title;

    const pointerId = e.pointerId;
    const isTouch = e.pointerType === 'touch';
    const startX = e.clientX;
    const startY = e.clientY;
    let lastX = startX;
    let lastY = startY;
    let active = false;
    let aborted = false;
    let touchTimer: number | null = null;
    let latestSlot: ReturnType<typeof computeHorizontalInsertSlot> | null = null;
    let latestSplitHit: DocSplitDropHit | null = null;
    const dropPreviewEl = document.getElementById('docSplitDropPreview');

    const detectSplitHit = (clientX: number, clientY: number): DocSplitDropHit | null => {
      if (!this.callbacks.onSplitTab && !this.callbacks.onDropTabOnPane) return null;
      const shell = document.getElementById('docSplitShell');
      if (!shell) return null;
      const hit = hitTestDocSplitDropZone(clientX, clientY, shell);
      if (!hit) return null;
      // Dropping onto center of Primary while dragging from Primary is a no-op (keep reordering in tab strip!)
      if (hit.paneId === 'primary' && hit.zone === 'center') return null;
      return hit;
    };

    const updateVisuals = (clientX: number, clientY: number) => {
      const splitHit = detectSplitHit(clientX, clientY);
      latestSplitHit = splitHit;
      const shell = document.getElementById('docSplitShell');

      if (splitHit && dropPreviewEl && shell) {
        this.caretEl.hidden = true;
        renderDropPreviewOverlay(dropPreviewEl, shell, splitHit, tabTitle);
        this.ghostEl.hidden = false;
        this.ghostEl.style.transform = `translate3d(${Math.round(clientX + 12)}px, ${Math.round(clientY + 12)}px, 0)`;
        this.ghostEl.innerHTML = `
          <span class="dock-ghost-head">◫ <strong>${escapeHtml(tabTitle)}</strong></span>
          <span class="dock-ghost-sub">${splitHit.zone === 'center' ? 'Drop to dock into pane' : `Drop to split ${splitHit.zone}`}</span>
        `;
        return;
      }

      if (dropPreviewEl) dropPreviewEl.hidden = true;
      const listRect = this.listEl.getBoundingClientRect();
      const clampedX = Math.max(listRect.left, Math.min(listRect.right, clientX));
      const slot = computeHorizontalInsertSlot(this.listEl, '.doc-tab', clampedX, tabEl);
      latestSlot = slot;

      this.ghostEl.hidden = false;
      this.ghostEl.style.transform = `translate3d(${Math.round(clientX + 12)}px, ${Math.round(clientY + 12)}px, 0)`;
      const sub = slot.isNoOp
        ? 'Drag to right or bottom edge to split'
        : slot.beforeLabel
          ? `Insert before '${slot.beforeLabel}'`
          : 'Move to end';
      this.ghostEl.innerHTML = `
        <span class="dock-ghost-head">◈ <strong>${escapeHtml(tabTitle)}</strong></span>
        <span class="dock-ghost-sub">${escapeHtml(sub)}</span>
      `;

      if (slot.isNoOp) {
        this.caretEl.hidden = true;
      } else {
        this.caretEl.hidden = false;
        this.caretEl.style.left = `${Math.round(slot.caretX)}px`;
        this.caretEl.style.top = `${Math.round(slot.caretY)}px`;
        this.caretEl.style.height = `${Math.round(slot.caretH)}px`;
      }
    };

    const autoScroller = createEdgeAutoScroller(
      () => (active ? this.listEl : null),
      () => (active ? { x: lastX, y: lastY } : null),
      () => updateVisuals(lastX, lastY)
    );

    const activate = (clientX: number, clientY: number) => {
      if (active || aborted) return;
      active = true;
      this.dragging = true;
      if (touchTimer !== null) {
        window.clearTimeout(touchTimer);
        touchTimer = null;
      }
      document.documentElement.classList.add('dock-dragging');
      document.body.classList.add('dock-dragging');
      tabEl.classList.add('dragging');
      if (isTouch && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore
        }
      }
      try {
        tabEl.setPointerCapture(pointerId);
      } catch {
        // ignore
      }
      autoScroller.start();
      updateVisuals(clientX, clientY);
    };

    if (isTouch) {
      touchTimer = window.setTimeout(() => {
        touchTimer = null;
        if (!aborted && !active) activate(lastX, lastY);
      }, 260);
    }

    const cleanup = () => {
      aborted = true;
      this.dragging = false;
      if (touchTimer !== null) {
        window.clearTimeout(touchTimer);
        touchTimer = null;
      }
      autoScroller.stop();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKeyDown, true);
      document.documentElement.classList.remove('dock-dragging');
      document.body.classList.remove('dock-dragging');
      tabEl.classList.remove('dragging');
      try {
        if (tabEl.hasPointerCapture(pointerId)) tabEl.releasePointerCapture(pointerId);
      } catch {
        // ignore
      }
      this.caretEl.hidden = true;
      this.ghostEl.hidden = true;
      if (dropPreviewEl) dropPreviewEl.hidden = true;
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && active) {
        ev.preventDefault();
        ev.stopPropagation();
        cleanup();
        this.suppressClickUntil = performance.now() + 240;
        announceTabStatus(`Cancelled moving ${tabTitle}`);
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      lastX = ev.clientX;
      lastY = ev.clientY;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (!active) {
        if (isTouch) {
          if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
            cleanup();
            return;
          }
          return;
        }
        if (Math.hypot(dx, dy) < 5) return;
        activate(ev.clientX, ev.clientY);
      }

      if (ev.cancelable) ev.preventDefault();
      updateVisuals(ev.clientX, ev.clientY);
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const wasActive = active;
      const slot = latestSlot;
      const splitHit = latestSplitHit;
      cleanup();
      if (!wasActive) return;
      this.suppressClickUntil = performance.now() + 260;
      if (splitHit) {
        if (this.callbacks.onDropTabOnPane) {
          this.callbacks.onDropTabOnPane(tabId, splitHit.paneId, splitHit.zone);
          return;
        }
        if (this.callbacks.onSplitTab && splitHit.zone !== 'center') {
          this.callbacks.onSplitTab(tabId, splitHit.zone === 'left' || splitHit.zone === 'right' ? 'horizontal' : 'vertical');
          return;
        }
      }
      if (!slot || slot.isNoOp) return;

      let toIndex = slot.insertIndex;
      if (fromIndex < toIndex) toIndex -= 1;
      this.performReorder(fromIndex, toIndex, tabId, false);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKeyDown, true);
  }

  private openOverflowMenu(anchorBtn: HTMLButtonElement): void {
    if (!this.menuEl.hidden && this.menuEl.dataset.mode === 'overflow') {
      this.menuEl.hidden = true;
      return;
    }
    const tabs = this.callbacks.getTabs();
    const activeId = this.callbacks.getActiveTabId();
    this.menuEl.dataset.mode = 'overflow';
    this.menuEl.classList.add('dock-tab-overflow-menu');
    this.menuEl.innerHTML = `
      <div class="dock-ctx-head">Open Documents (${tabs.length})</div>
      ${tabs
        .map((tab, idx) => {
          const isActive = tab.id === activeId;
          const ico = tab.kind === 'workflow' ? '⇄' : tab.kind === 'canvas' ? '∞' : '◈';
          return `<div class="dock-overflow-row">
            <button type="button" class="dock-ctx-item dock-overflow-pick${isActive ? ' active' : ''}" role="menuitem" data-doc-pick="${escapeHtml(tab.id)}">
              <span>${ico} ${escapeHtml(tab.title)}</span>
              <span class="dock-overflow-badges">${isActive ? '●' : ''}</span>
            </button>
            <div class="dock-overflow-reorder">
              <button type="button" class="dock-mini-order-btn" data-doc-ov-move="${idx}" data-dir="-1" title="Move left" aria-label="Move ${escapeHtml(tab.title)} left"${idx === 0 ? ' disabled' : ''}>←</button>
              <button type="button" class="dock-mini-order-btn" data-doc-ov-move="${idx}" data-dir="1" title="Move right" aria-label="Move ${escapeHtml(tab.title)} right"${idx === tabs.length - 1 ? ' disabled' : ''}>→</button>
            </div>
          </div>`;
        })
        .join('')}
      ${
        tabs.length > 0
          ? `<div class="dock-ctx-sep"></div>
             <button type="button" class="dock-ctx-item" role="menuitem" data-doc-ov-close-all="1">× Close All Open Documents (${tabs.length})</button>`
          : ''
      }
    `;
    this.menuEl.hidden = false;
    const rect = anchorBtn.getBoundingClientRect();
    positionFloatingMenu(this.menuEl, rect.right - 228, rect.bottom + 4);

    this.menuEl.querySelector<HTMLButtonElement>('[data-doc-ov-close-all]')?.addEventListener('click', () => {
      this.menuEl.hidden = true;
      this.callbacks.onCloseAllTabs();
    });

    this.menuEl.querySelectorAll<HTMLButtonElement>('[data-doc-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.menuEl.hidden = true;
        this.callbacks.onSwitchTab(btn.dataset.docPick!);
      });
    });

    this.menuEl.querySelectorAll<HTMLButtonElement>('[data-doc-ov-move]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.docOvMove);
        const dir = Number(btn.dataset.dir);
        const tab = this.callbacks.getTabs()[idx];
        if (!tab) return;
        this.performReorder(idx, idx + dir, tab.id, false);
        this.menuEl.hidden = true;
        if (this.overflowBtn && !this.overflowBtn.hidden) {
          this.openOverflowMenu(this.overflowBtn);
        }
      });
    });
  }

  private openContextMenu(clientX: number, clientY: number, tabId: string): void {
    const tabs = this.callbacks.getTabs();
    const idx = tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const tab = tabs[idx];
    const lastIdx = tabs.length - 1;

    this.menuEl.dataset.mode = 'ctx';
    this.menuEl.classList.remove('dock-tab-overflow-menu');
    this.menuEl.innerHTML = `
      <div class="dock-ctx-head">◈ ${escapeHtml(tab.title)} (${idx + 1}/${tabs.length})</div>
      ${
        this.callbacks.onSplitTab
          ? `
        <button type="button" class="dock-ctx-item" data-doc-ctx="split-right">◫ Split Right (Left | Right)</button>
        <button type="button" class="dock-ctx-item" data-doc-ctx="split-down">⬓ Split Down (Top / Bottom)</button>
        <div class="dock-ctx-sep"></div>
      `
          : ''
      }
      ${
        tabs.length > 1
          ? `
        <button type="button" class="dock-ctx-item" data-doc-ctx="left"${idx <= 0 ? ' disabled' : ''}>← Move Tab Left <span class="dock-ctx-kbd">Alt+←</span></button>
        <button type="button" class="dock-ctx-item" data-doc-ctx="right"${idx >= lastIdx ? ' disabled' : ''}>→ Move Tab Right <span class="dock-ctx-kbd">Alt+→</span></button>
        ${
          tabs.length > 2
            ? `
          <button type="button" class="dock-ctx-item" data-doc-ctx="first"${idx <= 0 ? ' disabled' : ''}>⇤ Move to First</button>
          <button type="button" class="dock-ctx-item" data-doc-ctx="last"${idx >= lastIdx ? ' disabled' : ''}>⇥ Move to Last</button>
        `
            : ''
        }
        <div class="dock-ctx-sep"></div>
        <button type="button" class="dock-ctx-item" data-doc-ctx="close">× Close Tab</button>
        <button type="button" class="dock-ctx-item" data-doc-ctx="close-others">Close Other Tabs</button>
        <button type="button" class="dock-ctx-item" data-doc-ctx="close-all">× Close All Open Documents</button>
      `
          : `
        <button type="button" class="dock-ctx-item" data-doc-ctx="close">× Close Tab</button>
        <button type="button" class="dock-ctx-item" data-doc-ctx="close-all">× Close All Open Documents</button>
      `
      }
    `;
    this.menuEl.hidden = false;
    positionFloatingMenu(this.menuEl, clientX, clientY);

    this.menuEl.querySelectorAll<HTMLButtonElement>('[data-doc-ctx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const act = btn.dataset.docCtx!;
        this.menuEl.hidden = true;
        if (act === 'split-right') this.callbacks.onSplitTab?.(tabId, 'horizontal');
        else if (act === 'split-down') this.callbacks.onSplitTab?.(tabId, 'vertical');
        else if (act === 'left') this.performReorder(idx, idx - 1, tabId, false);
        else if (act === 'right') this.performReorder(idx, idx + 1, tabId, false);
        else if (act === 'first') this.performReorder(idx, 0, tabId, false);
        else if (act === 'last') this.performReorder(idx, lastIdx, tabId, false);
        else if (act === 'close') this.callbacks.onCloseTab(tabId);
        else if (act === 'close-others') this.callbacks.onCloseOtherTabs(tabId);
        else if (act === 'close-all') this.callbacks.onCloseAllTabs();
      });
    });
  }
}
