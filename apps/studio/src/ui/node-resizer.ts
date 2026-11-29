import {
  APP_PREVIEW_CHROME_H,
  TPL_PREVIEW_CHROME_H,
  computeIntrinsicAutoSize,
  computeSmartResizeRect,
  getEffectiveNodeSize,
  getNodeSizeConstraints,
  setNodeSize,
  type AppPreviewNode,
  type GraphNode,
  type ResizeHandleDir,
  type SmartResizeGuide,
  type TemplatePreviewNode
} from '@leanui/core';
import {
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';

export const RESIZE_HANDLES: ResizeHandleDir[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

const HANDLE_TITLES: Record<ResizeHandleDir, string> = {
  nw: 'Drag to resize · Shift: aspect ratio · Alt: from center · Double-click: fit content',
  n: 'Drag top edge · Double-click: fit height',
  ne: 'Drag to resize · Shift: aspect ratio · Alt: from center · Double-click: fit content',
  e: 'Drag right edge · Double-click: fit width',
  se: 'Drag to resize · Shift: aspect ratio · Alt: from center · Double-click: fit content',
  s: 'Drag bottom edge · Double-click: fit height',
  sw: 'Drag to resize · Shift: aspect ratio · Alt: from center · Double-click: fit content',
  w: 'Drag left edge · Double-click: fit width'
};

/** Computes effective preview zoom scale for an `app_preview` card given its width & resizeFitMode. */
export function computePreviewCardScale(node: AppPreviewNode, cardWidth: number): number {
  const baseScale = Math.max(0.4, Math.min(1.35, Number(node.previewScale) || 0.78));
  if (node.resizeFitMode === 'scale') {
    return Math.max(0.42, Math.min(1.35, +(cardWidth / 420).toFixed(3)));
  }
  return baseScale;
}

/**
 * Synchronizes the layout-clamping `.pnode-scale-sizer` and `.pnode-scaled-canvas`
 * inside an `app_preview` node so CSS `transform: scale(s)` never causes bogus
 * horizontal scrollbars or phantom vertical scroll whitespace.
 */
export function syncAppPreviewViewportLayout(
  viewportEl: HTMLElement | null,
  sizerEl: HTMLElement | null,
  stageEl: HTMLElement | null,
  scale: number,
  fallbackCardWidth: number
): void {
  if (!viewportEl || !sizerEl || !stageEl) return;
  const effScale = Math.max(0.4, Math.min(1.35, Number(scale) || 0.78));
  const cs = typeof getComputedStyle === 'function' ? getComputedStyle(viewportEl) : null;
  const padX = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 16;

  const computeAvailW = () =>
    viewportEl.clientWidth > padX + 40
      ? Math.max(120, Math.floor(viewportEl.clientWidth - padX))
      : Math.max(120, Math.floor(fallbackCardWidth - 42));

  const applyPass = (availW: number) => {
    const unscaledW = Math.max(160, Math.floor(availW / effScale));
    stageEl.style.width = `${unscaledW}px`;
    stageEl.style.transform = `scale(${effScale})`;
    stageEl.style.transformOrigin = 'top left';

    const rawW = Math.max(stageEl.scrollWidth, stageEl.offsetWidth, unscaledW);
    const rawH = Math.max(stageEl.scrollHeight, stageEl.offsetHeight, 32);
    const scaledW = rawW <= unscaledW + 2 ? availW : Math.ceil(rawW * effScale);
    const scaledH = Math.max(24, Math.ceil(rawH * effScale));
    sizerEl.style.width = `${scaledW}px`;
    sizerEl.style.height = `${scaledH}px`;
  };

  const firstAvailW = computeAvailW();
  applyPass(firstAvailW);

  // If vertical overflow just added a vertical scrollbar that narrowed clientWidth,
  // re-fit once to the narrower inner width so a horizontal scrollbar never appears.
  const afterAvailW = computeAvailW();
  if (afterAvailW < firstAvailW - 1) {
    applyPass(afterAvailW);
  }
}

/** Measures real DOM content dimensions for a mounted node (especially `app_preview` & `template_preview`). */
export function measureNodeLiveContentHint(node: GraphNode): { width?: number; height?: number } | undefined {
  const card = document.querySelector<HTMLElement>(`.graph-node[data-node-id="${node.id}"]`);
  if (!card) return undefined;

  if (node.kind === 'app_preview') {
    const viewport = card.querySelector<HTMLElement>('.pnode-viewport');
    const sizer = card.querySelector<HTMLElement>('.pnode-scale-sizer');
    const stage = card.querySelector<HTMLElement>('.pnode-scaled-canvas');
    if (!stage) return undefined;
    const cardW = card.offsetWidth > 20 ? card.offsetWidth : Number(node.width ?? node.previewWidth) || 320;
    const scale = computePreviewCardScale(node, cardW);

    // Measure natural unscaled layout size accurately without transform distortion
    const prevW = stage.style.width;
    const prevTransform = stage.style.transform;
    const prevPos = stage.style.position;
    stage.style.transform = 'none';
    stage.style.position = 'static';
    stage.style.width = 'max-content';
    const rawNaturalW = Math.ceil(stage.scrollWidth);
    const targetUnscaledW = Math.max(280, Math.min(760, rawNaturalW));
    stage.style.width = `${targetUnscaledW}px`;
    const naturalH = Math.max(120, Math.min(920, Math.ceil(stage.scrollHeight)));

    stage.style.position = prevPos;
    stage.style.width = prevW;
    stage.style.transform = prevTransform;
    syncAppPreviewViewportLayout(viewport, sizer, stage, scale, cardW);
    return { width: targetUnscaledW, height: naturalH };
  }

  if (node.kind === 'template_preview') {
    const liveRoot = card.querySelector<HTMLElement>('.ctp-live-root');
    if (!liveRoot) return undefined;
    const prevW = liveRoot.style.width;
    liveRoot.style.width = 'max-content';
    const naturalW = Math.max(180, Math.min(720, Math.ceil(liveRoot.scrollWidth)));
    liveRoot.style.width = `${naturalW}px`;
    const naturalH = Math.max(88, Math.min(640, Math.ceil(liveRoot.scrollHeight)));
    liveRoot.style.width = prevW;
    return { width: naturalW, height: naturalH };
  }

  return undefined;
}

/** Collects live DOM content measurements for all currently mounted preview nodes on the canvas. */
export function measureAllLiveContentHints(state: StudioState): Map<string, { width?: number; height?: number }> {
  const hints = new Map<string, { width?: number; height?: number }>();
  for (const n of state.nodes) {
    if (n.kind === 'app_preview' || n.kind === 'template_preview') {
      const hint = measureNodeLiveContentHint(n);
      if (hint) hints.set(n.id, hint);
    }
  }
  return hints;
}

/** Renders live magnetic alignment & equal-size guides into `#resizeGuidesLayer`. */
export function renderResizeGuides(guides: SmartResizeGuide[]): void {
  const layer = document.getElementById('resizeGuidesLayer');
  if (!layer) return;
  layer.innerHTML = '';
  if (!guides.length) return;

  for (const g of guides) {
    const isMatch = g.kind === 'match-size';
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('class', `resize-guide-line ${isMatch ? 'match-size' : 'align'}`);
    if (g.orientation === 'vertical') {
      line.setAttribute('x1', String(g.coord));
      line.setAttribute('y1', String(g.start));
      line.setAttribute('x2', String(g.coord));
      line.setAttribute('y2', String(g.end));
    } else {
      line.setAttribute('x1', String(g.start));
      line.setAttribute('y1', String(g.coord));
      line.setAttribute('x2', String(g.end));
      line.setAttribute('y2', String(g.coord));
    }
    layer.appendChild(line);

    if (isMatch && g.label) {
      const mx = g.orientation === 'horizontal' ? (g.start + g.end) / 2 : g.coord;
      const my = g.orientation === 'vertical' ? (g.start + g.end) / 2 : g.coord;
      const grp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      grp.setAttribute('class', 'resize-guide-badge');
      grp.setAttribute('transform', `translate(${mx.toFixed(1)}, ${my.toFixed(1)})`);
      const pillW = Math.max(46, g.label.length * 6.4 + 10);
      grp.innerHTML = `
        <rect x="${-pillW / 2}" y="-9" width="${pillW}" height="17" rx="8.5"></rect>
        <text x="0" y="3" text-anchor="middle">${g.label}</text>
      `;
      layer.appendChild(grp);
    }
  }
}

export function clearResizeGuides(): void {
  const layer = document.getElementById('resizeGuidesLayer');
  if (layer) layer.innerHTML = '';
  const hud = document.getElementById('resizeDimHud');
  if (hud) hud.hidden = true;
}

function updateResizeDimensionHud(
  state: StudioState,
  rect: { x: number; y: number; width: number; height: number },
  flags: {
    keepRatio: boolean;
    centerAnchor: boolean;
    bypassSnap: boolean;
    matchedW: boolean;
    matchedH: boolean;
    previewViewportH?: number;
  }
): void {
  const hud = document.getElementById('resizeDimHud');
  const vp = document.getElementById('canvasViewport');
  if (!hud || !vp) return;

  const vpRect = vp.getBoundingClientRect();
  const screenX = (rect.x + rect.width / 2) * state.zoom + state.panX;
  const screenY = (rect.y + rect.height) * state.zoom + state.panY + 12;

  const clampedX = Math.max(72, Math.min(vpRect.width - 72, screenX));
  const clampedY = Math.max(36, Math.min(vpRect.height - 46, screenY));

  const tags: string[] = [];
  if (flags.previewViewportH !== undefined) {
    tags.push(`VP ${Math.round(rect.width)}×${Math.round(flags.previewViewportH)}`);
  }
  if (flags.keepRatio) tags.push('🔒 Ratio');
  if (flags.centerAnchor) tags.push('⊕ Center');
  if (flags.matchedW) tags.push('=W');
  if (flags.matchedH) tags.push('=H');
  if (flags.bypassSnap) tags.push('Free');

  hud.innerHTML = `
    <span class="resize-hud-dim">${Math.round(rect.width)} × ${Math.round(rect.height)}</span>
    ${tags.length ? `<span class="resize-hud-tags">${tags.join(' · ')}</span>` : ''}
  `;
  hud.style.left = `${Math.round(clampedX)}px`;
  hud.style.top = `${Math.round(clampedY)}px`;
  hud.hidden = false;
}

/** Updates a node's live DOM element geometry smoothly at 60fps during drag (without full DOM rebuild). */
function applyLiveDomGeometry(
  el: HTMLElement,
  node: GraphNode,
  rect: { x: number; y: number; width: number; height: number }
): void {
  el.style.left = `${rect.x}px`;
  el.style.top = `${rect.y}px`;
  el.style.width = `${rect.width}px`;

  if (node.kind === 'group') {
    el.style.height = `${rect.height}px`;
    return;
  }

  if (node.kind === 'app_preview') {
    const vpH = Math.max(140, rect.height - APP_PREVIEW_CHROME_H);
    const vp = el.querySelector<HTMLElement>('.pnode-viewport');
    const sizer = el.querySelector<HTMLElement>('.pnode-scale-sizer');
    const stage = el.querySelector<HTMLElement>('.pnode-scaled-canvas');
    if (vp) vp.style.height = `${vpH}px`;
    const effScale = computePreviewCardScale(node, rect.width);
    syncAppPreviewViewportLayout(vp, sizer, stage, effScale, rect.width);
    const dimPill = el.querySelector<HTMLElement>('[data-pnode-dim]');
    if (dimPill) dimPill.textContent = `${rect.width}×${vpH}`;
    const scaleBtn = el.querySelector<HTMLElement>('[data-pnode-act="cycle-scale"]');
    if (scaleBtn) scaleBtn.textContent = `${Math.round(effScale * 100)}%`;
    return;
  }

  if (node.kind === 'template_preview') {
    const vpH = Math.max(110, rect.height - TPL_PREVIEW_CHROME_H);
    const vp = el.querySelector<HTMLElement>('.pnode-viewport');
    if (vp) {
      vp.style.height = `${vpH}px`;
    }
    const dimPill = el.querySelector<HTMLElement>('[data-pnode-dim]');
    if (dimPill) dimPill.textContent = `${rect.width}×${vpH}`;
    return;
  }

  el.style.minHeight = `${rect.height}px`;
  el.classList.add('is-custom-sized');
  el.classList.toggle('is-tall-node', rect.height >= 150);
}

/** Double-clicking any resize handle instantly fits width (`e`/`w`), height (`n`/`s`), or both (corners) to content! */
export function handleResizeDoubleClick(
  state: StudioState,
  node: GraphNode,
  handle: ResizeHandleDir,
  callbacks: StudioCallbacks
): void {
  if (node.sizeLocked) {
    showToast(`'${node.name}' size is locked — unlock in Inspector to resize`);
    return;
  }
  const constraints = getNodeSizeConstraints(node);
  if (!constraints.resizable) return;

  callbacks.recordHistory();
  const hint = measureNodeLiveContentHint(node);
  const ideal = computeIntrinsicAutoSize(node, {
    density: 'comfortable',
    contentHint: hint,
    allNodes: state.nodes
  });
  const cur = getEffectiveNodeSize(node);

  const fitW = handle.includes('e') || handle.includes('w');
  const fitH = handle.includes('n') || handle.includes('s');

  if (node.kind === 'group') {
    const prevW = node.width;
    const prevH = node.height;
    node.width = fitW ? ideal.width : prevW;
    node.height = fitH ? ideal.height : prevH;
    node.sizingMode = 'auto';
  } else {
    setNodeSize(node, {
      width: fitW ? ideal.width : cur.width,
      height: fitH ? ideal.height : cur.height,
      sizingMode: 'auto'
    });
  }

  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);
  callbacks.renderNodes();
  callbacks.renderEdges();
  callbacks.renderInspector();
  const nextSz = getEffectiveNodeSize(node);
  showToast(`⊡ Fitted '${node.name}' to ${nextSz.width}×${nextSz.height}`);
}

/** Begins an interactive 8-handle smart resize drag with live guides, HUD, Escape cancel & 60fps wire updates. */
export function startNodeResize(
  e: PointerEvent,
  state: StudioState,
  node: GraphNode,
  handle: ResizeHandleDir,
  callbacks: StudioCallbacks,
  renderMinimapFn: (s: StudioState) => void
): void {
  if (e.button !== 0) return;
  e.stopPropagation();
  e.preventDefault();

  if (node.sizeLocked) {
    showToast(`'${node.name}' size is locked — unlock in Inspector to resize`);
    return;
  }
  const constraints = getNodeSizeConstraints(node);
  if (!constraints.resizable) return;

  const selector = node.kind === 'group' ? `.graph-group[data-node-id="${node.id}"]` : `.graph-node[data-node-id="${node.id}"]`;
  const cardEl = document.querySelector<HTMLElement>(selector);
  if (!cardEl) return;

  // Ensure the node being resized is selected
  if (!state.selectedNodeIds.has(node.id)) {
    callbacks.selectNode(node.id);
  }

  const eff = getEffectiveNodeSize(node);
  const measuredW = cardEl.offsetWidth > 20 ? Math.round(cardEl.offsetWidth) : eff.width;
  const measuredH = cardEl.offsetHeight > 20 ? Math.round(cardEl.offsetHeight) : eff.height;
  const origRect = {
    x: node.x,
    y: node.y,
    width: node.kind === 'group' ? node.width : node.kind === 'app_preview' || node.kind === 'template_preview' ? eff.width : measuredW,
    height: node.kind === 'group' ? node.height : node.kind === 'app_preview' || node.kind === 'template_preview' ? eff.height : measuredH
  };

  // Snapshot original properties for clean Escape-to-cancel rollback
  const origSnapshot = {
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    sizingMode: node.sizingMode,
    previewWidth: node.kind === 'app_preview' || node.kind === 'template_preview' ? node.previewWidth : undefined,
    previewHeight: node.kind === 'app_preview' || node.kind === 'template_preview' ? node.previewHeight : undefined,
    viewportPreset: node.kind === 'app_preview' || node.kind === 'template_preview' ? node.viewportPreset : undefined
  };

  const neighbors = state.nodes
    .filter((n) => n.id !== node.id && n.kind !== 'reroute' && (node.kind === 'group' ? n.kind === 'group' : n.kind !== 'group'))
    .map((n) => {
      const sz = getEffectiveNodeSize(n);
      const nEl = document.querySelector<HTMLElement>(`[data-node-id="${n.id}"]`);
      return {
        id: n.id,
        x: n.x,
        y: n.y,
        width: nEl && nEl.offsetWidth > 20 ? Math.round(nEl.offsetWidth) : sz.width,
        height: nEl && nEl.offsetHeight > 20 ? Math.round(nEl.offsetHeight) : sz.height
      };
    });

  const startClientX = e.clientX;
  const startClientY = e.clientY;
  let lastClientX = startClientX;
  let lastClientY = startClientY;
  let shiftHeld = e.shiftKey;
  let altHeld = e.altKey;
  let bypassHeld = e.metaKey || e.ctrlKey;
  let moved = false;
  let cancelled = false;
  let edgeRaf: number | null = null;

  cardEl.classList.add('resizing');
  document.body.classList.add('is-resizing-node');

  const scheduleEdgeAndMinimap = () => {
    if (edgeRaf !== null) return;
    edgeRaf = requestAnimationFrame(() => {
      edgeRaf = null;
      callbacks.renderEdges();
      renderMinimapFn(state);
    });
  };

  const applyCurrentResize = () => {
    const dx = (lastClientX - startClientX) / state.zoom;
    const dy = (lastClientY - startClientY) / state.zoom;
    const keepRatio = Boolean(node.aspectRatioLocked) !== shiftHeld;

    const solved = computeSmartResizeRect({
      handle,
      origRect,
      dx,
      dy,
      constraints,
      keepAspectRatio: keepRatio,
      centerAnchor: altHeld,
      snapToGrid: state.snapToGrid,
      gridSize: 20,
      bypassSnap: bypassHeld,
      snapThreshold: 8 / Math.max(0.4, state.zoom),
      neighbors
    });

    node.x = solved.x;
    node.y = solved.y;
    setNodeSize(node, {
      width: solved.width,
      height: solved.height,
      sizingMode: 'fixed'
    });

    applyLiveDomGeometry(cardEl, node, solved);
    renderResizeGuides(solved.guides);
    updateResizeDimensionHud(state, solved, {
      keepRatio,
      centerAnchor: altHeld,
      bypassSnap: bypassHeld,
      matchedW: solved.matchedW,
      matchedH: solved.matchedH,
      previewViewportH:
        node.kind === 'app_preview'
          ? (node as AppPreviewNode).previewHeight
          : node.kind === 'template_preview'
            ? (node as TemplatePreviewNode).previewHeight
            : undefined
    });
    scheduleEdgeAndMinimap();
  };

  const onMove = (ev: PointerEvent) => {
    lastClientX = ev.clientX;
    lastClientY = ev.clientY;
    shiftHeld = ev.shiftKey;
    altHeld = ev.altKey;
    bypassHeld = ev.metaKey || ev.ctrlKey;
    if (!moved && Math.hypot(lastClientX - startClientX, lastClientY - startClientY) > 2) {
      moved = true;
      callbacks.recordHistory();
    }
    if (!moved) return;
    applyCurrentResize();
  };

  const onKeyChange = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cancelled = true;
      // Restore original geometry
      node.x = origSnapshot.x;
      node.y = origSnapshot.y;
      if (node.kind === 'group') {
        node.width = origSnapshot.width ?? origRect.width;
        node.height = origSnapshot.height ?? origRect.height;
      } else {
        node.width = origSnapshot.width;
        node.height = origSnapshot.height;
      }
      node.sizingMode = origSnapshot.sizingMode;
      if (node.kind === 'app_preview' || node.kind === 'template_preview') {
        node.previewWidth = origSnapshot.previewWidth ?? origRect.width;
        node.previewHeight = origSnapshot.previewHeight ?? origRect.height;
        node.viewportPreset = origSnapshot.viewportPreset;
      }
      finishResize();
      showToast('Resize cancelled');
      return;
    }
    const nextShift = ev.shiftKey;
    const nextAlt = ev.altKey;
    const nextBypass = ev.metaKey || ev.ctrlKey;
    if (moved && (nextShift !== shiftHeld || nextAlt !== altHeld || nextBypass !== bypassHeld)) {
      shiftHeld = nextShift;
      altHeld = nextAlt;
      bypassHeld = nextBypass;
      applyCurrentResize();
    }
  };

  const finishResize = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('keydown', onKeyChange);
    window.removeEventListener('keyup', onKeyChange);
    if (edgeRaf !== null) {
      cancelAnimationFrame(edgeRaf);
      edgeRaf = null;
    }
    cardEl.classList.remove('resizing');
    document.body.classList.remove('is-resizing-node');
    clearResizeGuides();

    if (cancelled) {
      callbacks.renderNodes();
      callbacks.renderEdges();
      return;
    }

    if (moved) {
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      // Full clean re-render for live previews (so Scale mode updates label/scale) and inspector sync
      if (node.kind === 'app_preview' && node.resizeFitMode === 'scale') {
        node.previewScale = computePreviewCardScale(node, node.previewWidth);
      }
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderInspector();
      renderMinimapFn(state);
    }
  };

  const onUp = () => finishResize();

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKeyChange);
  window.addEventListener('keyup', onKeyChange);
}

/** Appends crisp 8-direction resize handles (4 invisible edge rails + 4 corner dots) to any resizable node/group. */
export function attachNodeResizeHandles(
  el: HTMLElement,
  state: StudioState,
  node: GraphNode,
  callbacks: StudioCallbacks,
  renderMinimapFn: (s: StudioState) => void
): void {
  const c = getNodeSizeConstraints(node);
  if (!c.resizable) return;
  if (node.kind === 'group' && node.collapsed) return;

  const container = document.createElement('div');
  container.className = `node-resizer${node.sizeLocked ? ' is-locked' : ''}`;
  container.dataset.resizerNode = node.id;

  for (const dir of RESIZE_HANDLES) {
    const h = document.createElement('div');
    const isCorner = dir.length === 2;
    h.className = `resize-handle resize-handle-${dir} ${isCorner ? 'resize-corner' : 'resize-edge'}`;
    h.dataset.resizeDir = dir;
    h.title = node.sizeLocked ? 'Size locked (unlock in Inspector)' : HANDLE_TITLES[dir];

    h.addEventListener('pointerdown', (e) => {
      startNodeResize(e, state, node, dir, callbacks, renderMinimapFn);
    });
    h.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      e.preventDefault();
      handleResizeDoubleClick(state, node, dir, callbacks);
    });

    container.appendChild(h);
  }

  el.appendChild(container);
}
