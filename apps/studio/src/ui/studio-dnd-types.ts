import type { GraphNode, ModuleKind, NodeKind } from '@leanui/core';

/**
 * Unified discriminated payload for EVERY draggable item in LeanUI Studio:
 * Solution Explorer items, Node Palette items, Runtime State/Computed/Collection/Predicate/Invariant chips,
 * Action triggers, Inspector Properties & Resource/Style Tokens, Schema fields, Live Preview widgets,
 * Multi-View tiles, and Workflow Stage cards.
 */
export type StudioDragPayload =
  | {
      type: 'solution_module';
      moduleId: string;
      projectId: string;
      moduleName: string;
      moduleKind: ModuleKind;
      color: string;
      folder: string;
    }
  | {
      type: 'solution_folder';
      projectId: string;
      projectName: string;
      folderPath: string;
      color: string;
      moduleIds: string[];
    }
  | {
      type: 'solution_project';
      projectId: string;
      projectName: string;
      color: string;
      moduleIds: string[];
    }
  | {
      type: 'palette_node';
      kind: NodeKind;
      label: string;
      color: string;
      extraProps?: Partial<GraphNode>;
    }
  | {
      type: 'state_field';
      nodeId: string;
      moduleId?: string;
      fieldName: string;
      valueKind: 'state' | 'computed' | 'collection' | 'datasource' | 'data_query' | 'predicate';
      currentValue: unknown;
      leanType?: string;
    }
  | {
      type: 'action_node';
      nodeId: string;
      moduleId?: string;
      actionName: string;
      expr?: string;
    }
  | {
      type: 'invariant_node';
      nodeId: string;
      moduleId?: string;
      invariantName: string;
      expr?: string;
    }
  | {
      type: 'property_value';
      sourceNodeId: string;
      sourceNodeName: string;
      propKey: string;
      propLabel: string;
      value: string;
      isResourceToken?: boolean;
      resourceTokenName?: string;
      isStyleNode?: boolean;
      styleNodeId?: string;
    }
  | {
      type: 'schema_field';
      sourceNodeId: string;
      sourceNodeName: string;
      fieldName: string;
      fieldType: string;
    }
  | {
      type: 'preview_widget';
      nodeId: string;
      nodeName: string;
      nodeKind: NodeKind;
    }
  | {
      type: 'multiview_tile';
      moduleId: string;
      moduleName: string;
      color: string;
    }
  | {
      type: 'workflow_card';
      moduleId: string;
      moduleName: string;
      moduleKind: ModuleKind;
      color: string;
    }
  | {
      type: 'scratchpad_card_field';
      cardId: string;
      cardTitle: string;
      fieldName: string;
      currentValue: unknown;
    };

let liveRegionEl: HTMLElement | null = null;
let liveRegionTimer: number | null = null;

/**
 * Ensures a persistent polite ARIA live region exists on page load / first use
 * and announces drag-and-drop & keyboard reorder updates cleanly to screen readers.
 */
export function announceDndStatus(message: string, delayMs = 0): void {
  if (!liveRegionEl) {
    liveRegionEl = document.getElementById('studioDndLiveRegion');
    if (!liveRegionEl) {
      liveRegionEl = document.createElement('div');
      liveRegionEl.id = 'studioDndLiveRegion';
      liveRegionEl.className = 'visually-hidden';
      liveRegionEl.setAttribute('aria-live', 'polite');
      liveRegionEl.setAttribute('aria-atomic', 'true');
      document.body.appendChild(liveRegionEl);
    }
  }
  if (liveRegionTimer !== null) {
    window.clearTimeout(liveRegionTimer);
    liveRegionTimer = null;
  }
  const region = liveRegionEl;
  region.textContent = '';
  const commit = () => {
    region.textContent = message;
    liveRegionTimer = window.setTimeout(() => {
      if (region.textContent === message) region.textContent = '';
      liveRegionTimer = null;
    }, 2400);
  };
  if (delayMs > 0) {
    liveRegionTimer = window.setTimeout(commit, delayMs);
  } else {
    requestAnimationFrame(commit);
  }
}

/**
 * Moves a live DOM element atomically using Element.prototype.moveBefore() when available,
 * falling back to referenceNode.before(item) / container.append(item) in Safari & older browsers.
 */
export function moveElementPreservingState(
  container: HTMLElement,
  item: HTMLElement,
  referenceNode: ChildNode | null
): void {
  const maybeMoveBefore = (container as HTMLElement & {
    moveBefore?: (node: Node, child: Node | null) => void;
  }).moveBefore;
  if (typeof maybeMoveBefore === 'function') {
    maybeMoveBefore.call(container, item, referenceNode);
  } else if (referenceNode && referenceNode.parentNode === container) {
    (referenceNode as ChildNode & { before: (...nodes: Node[]) => void }).before(item);
  } else {
    container.append(item);
  }
}

/**
 * Wires single-axis accessible pointer + keyboard (`Alt+ArrowUp`/`Alt+ArrowDown`) list reordering
 * onto any container whose items have a `.dnd-handle` button.
 * Uses CSS `::before`/`::after` drop markers (`data-drop` + `--drop-x/y/w`) and respects reduced motion.
 */
export function wireAccessibleVerticalListReorder(opts: {
  container: HTMLElement;
  itemSelector: string;
  handleSelector?: string;
  getLabel: (item: HTMLElement, index: number) => string;
  onCommitOrder: (fromIndex: number, toIndex: number) => void;
}): void {
  const { container, itemSelector, handleSelector = '.dnd-handle', getLabel, onCommitOrder } = opts;
  container.classList.add('dnd-reorder-list');

  const getItems = () => Array.from(container.querySelectorAll<HTMLElement>(itemSelector));

  // Keyboard Alt+ArrowUp / Alt+ArrowDown on handles
  container.addEventListener('keydown', (e) => {
    const handle = (e.target as HTMLElement).closest<HTMLElement>(handleSelector);
    if (!handle || !container.contains(handle)) return;
    const item = handle.closest<HTMLElement>(itemSelector);
    if (!item) return;
    const items = getItems();
    const idx = items.indexOf(item);
    if (idx < 0) return;

    if ((e.altKey || handle.getAttribute('aria-pressed') === 'true') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const targetIdx = e.key === 'ArrowUp' ? Math.max(0, idx - 1) : Math.min(items.length - 1, idx + 1);
      if (targetIdx === idx) return;
      const label = getLabel(item, idx);
      onCommitOrder(idx, targetIdx);
      announceDndStatus(`Moved ${label} to position ${targetIdx + 1} of ${items.length}`, 120);
      requestAnimationFrame(() => {
        const nextHandles = container.querySelectorAll<HTMLElement>(handleSelector);
        nextHandles[targetIdx]?.focus({ preventScroll: true });
      });
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (handle.tagName === 'BUTTON') {
        e.preventDefault();
        const grabbed = handle.getAttribute('aria-pressed') === 'true';
        handle.setAttribute('aria-pressed', grabbed ? 'false' : 'true');
        const label = getLabel(item, idx);
        announceDndStatus(
          grabbed
            ? `Dropped ${label} at position ${idx + 1}`
            : `Grabbed ${label}. Use Arrow Up or Arrow Down to move, Space to drop, Escape to cancel.`
        );
      }
    } else if (e.key === 'Escape' && handle.getAttribute('aria-pressed') === 'true') {
      e.preventDefault();
      handle.setAttribute('aria-pressed', 'false');
      announceDndStatus('Cancelled reorder');
    }
  });

  // Pointer drag reordering with single pointerId, pointer capture, and layout midpoints
  container.addEventListener('pointerdown', (startEvent) => {
    if (startEvent.button !== 0) return;
    const handle = (startEvent.target as HTMLElement).closest<HTMLElement>(handleSelector);
    if (!handle || !container.contains(handle)) return;
    const item = handle.closest<HTMLElement>(itemSelector);
    if (!item) return;
    const items = getItems();
    const fromIdx = items.indexOf(item);
    if (fromIdx < 0 || items.length < 2) return;

    startEvent.preventDefault();
    startEvent.stopPropagation();

    const pointerId = startEvent.pointerId;
    const startY = startEvent.clientY;
    let active = false;
    let dropIndex = fromIdx;

    const clearMarker = () => {
      container.removeAttribute('data-drop');
      container.style.removeProperty('--drop-x');
      container.style.removeProperty('--drop-y');
      container.style.removeProperty('--drop-w');
    };

    const updateDropSpot = (clientY: number) => {
      const currentItems = getItems();
      const cRect = container.getBoundingClientRect();
      let candidate = currentItems.length;
      for (let i = 0; i < currentItems.length; i++) {
        const r = currentItems[i].getBoundingClientRect();
        if (clientY < r.top + r.height / 2) {
          candidate = i;
          break;
        }
      }
      // Skip no-op drop (own slot or immediately after own slot)
      if (candidate === fromIdx || candidate === fromIdx + 1) {
        dropIndex = fromIdx;
        clearMarker();
        return;
      }
      dropIndex = candidate > fromIdx ? candidate - 1 : candidate;
      const lineY =
        candidate === 0
          ? currentItems[0].getBoundingClientRect().top - 2
          : candidate >= currentItems.length
            ? currentItems[currentItems.length - 1].getBoundingClientRect().bottom + 2
            : (currentItems[candidate - 1].getBoundingClientRect().bottom +
                currentItems[candidate].getBoundingClientRect().top) /
              2;

      container.setAttribute('data-drop', 'true');
      container.style.setProperty('--drop-x', `${Math.round(cRect.left + 4)}px`);
      container.style.setProperty('--drop-y', `${Math.round(lineY)}px`);
      container.style.setProperty('--drop-w', `${Math.round(Math.max(40, cRect.width - 8))}px`);
    };

    const cleanup = (cancelled: boolean) => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('studio-dnd-grabbing');
      item.classList.remove('dnd-source-dragging');
      clearMarker();
      if (cancelled && active) {
        announceDndStatus('Cancelled reorder');
      }
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        cleanup(true);
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!active) {
        if (Math.abs(ev.clientY - startY) < 4) return;
        active = true;
        document.documentElement.classList.add('studio-dnd-grabbing');
        item.classList.add('dnd-source-dragging');
      }
      updateDropSpot(ev.clientY);
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const committed = active && dropIndex !== fromIdx;
      const finalIdx = dropIndex;
      const label = getLabel(item, fromIdx);
      cleanup(false);
      if (committed) {
        onCommitOrder(fromIdx, finalIdx);
        announceDndStatus(`Moved ${label} to position ${finalIdx + 1} of ${items.length}`);
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup(true);
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
  });
}
