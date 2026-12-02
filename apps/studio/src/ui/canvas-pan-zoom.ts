/**
 * Shared Universal Pan & Zoom Ergonomics for all LeanUI Studio Infinite Canvases
 * (Graph Canvas, Vector Design Canvas, App Flow, Scratchpad, Logic Node Editor).
 *
 * Supported gestures across every canvas:
 *  - Middle-Mouse Drag (button === 1) ANYWHERE (even over nodes, ports, layers, handles)
 *    with native browser autoscroll suppressed via capture-phase mousedown + auxclick.
 *  - Space + Left-Drag & Alt + Left-Drag ANYWHERE.
 *  - Right-Click Drag (>= 5px threshold) to pan smoothly across macOS, Windows & Linux,
 *    while preserving short Right-Click (< 5px) to open every existing Context Menu!
 *  - Smart Wheel & Trackpad classification:
 *      · Ctrl/Cmd + Wheel or Trackpad Pinch -> smooth cursor-anchored zoom
 *      · Shift + Wheel -> horizontal pan
 *      · Alt + Wheel -> vertical / 2D pan
 *      · 2-Finger Trackpad Scroll -> smooth 2D pan
 *      · Discrete Mouse Wheel -> cursor-anchored zoom
 */

export type WheelAction =
  | { kind: 'zoom'; factor: number }
  | { kind: 'pan'; dx: number; dy: number };

let globalSpaceHeld = false;
let globalSpaceTrackerInstalled = false;

/** Returns whether Space is currently held outside text inputs/buttons for universal Space+Drag panning. */
export function isGlobalSpacePanHeld(): boolean {
  if (!globalSpaceTrackerInstalled && typeof window !== 'undefined') {
    globalSpaceTrackerInstalled = true;
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const active = document.activeElement as HTMLElement | null;
      const tag = (active?.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select', 'button'].includes(tag) || active?.isContentEditable) return;
      globalSpaceHeld = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') globalSpaceHeld = false;
    });
    window.addEventListener('blur', () => {
      globalSpaceHeld = false;
    });
  }
  return globalSpaceHeld;
}

export function classifyWheelAction(e: WheelEvent, _discreteStep = 1.1): WheelAction {
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const rawX = e.deltaX * unit;
  const rawY = e.deltaY * unit;

  // 1. Pinch-to-zoom (browser synthesizes ctrlKey) or Ctrl/Cmd + Wheel -> fine smooth zoom
  if (e.ctrlKey || e.metaKey) {
    const clamped = Math.max(-180, Math.min(180, rawY));
    return { kind: 'zoom', factor: Math.exp(-clamped * 0.0085) };
  }

  // 2. Shift + Wheel -> Horizontal Pan
  if (e.shiftKey) {
    const horiz = Math.abs(rawX) > Math.abs(rawY) ? rawX : rawY;
    return { kind: 'pan', dx: -horiz, dy: 0 };
  }

  // 3. Alt + Wheel -> Vertical / 2D Pan
  if (e.altKey) {
    return { kind: 'pan', dx: -rawX, dy: -rawY };
  }

  // 4. Genuine horizontal or 2D diagonal trackpad / tilt-wheel swipe (never triggered by vertical mouse wheel where deltaX === 0)
  const isHorizontalOr2DPan =
    e.deltaMode === 0 &&
    Math.abs(rawX) > 0 &&
    (Math.abs(rawY) === 0 || Math.abs(rawX) >= Math.abs(rawY) * 0.35);
  if (isHorizontalOr2DPan) {
    return { kind: 'pan', dx: -rawX, dy: -rawY };
  }

  // 5. Vertical Wheel -> Smooth, proportional, exact-inverse Cursor-Anchored Zoom
  //    Using Math.exp(-clamped * k) ensures zoom-in(+d) followed by zoom-out(-d) is an exact mathematical inverse
  //    and works seamlessly for both macOS fine-delta smooth wheels and Windows/Linux discrete notches!
  if (rawY === 0) return { kind: 'pan', dx: -rawX, dy: 0 };
  const clamped = Math.max(-240, Math.min(240, rawY));
  return { kind: 'zoom', factor: Math.exp(-clamped * 0.00125) };
}

/** Suppresses native browser middle-mouse autoscroll circle inside an interactive canvas viewport. */
export function preventMiddleMouseAutoscroll(el: HTMLElement): void {
  el.addEventListener(
    'mousedown',
    (e) => {
      if (e.button === 1) e.preventDefault();
    },
    true
  );
  el.addEventListener(
    'auxclick',
    (e) => {
      if (e.button === 1) e.preventDefault();
    },
    true
  );
}

export interface UniversalPanOptions {
  /** Called with incremental pointer delta (dx, dy) in viewport pixels while panning. */
  onPanBy: (dx: number, dy: number) => void;
  /** Optional hook returning true when Space-to-Pan is held. */
  isSpaceHeld?: () => boolean;
  /** Optional hook to disable gestures when a modal or blocking state is active. */
  canPan?: (e: PointerEvent) => boolean;
  /** CSS selector for overlay HUD controls / inputs that should NOT trigger pan. */
  ignoreSelector?: string;
  /** Called when panning begins/ends (e.g. toggle cursor class). */
  onPanStateChange?: (panning: boolean) => void;
  /** Right-click drag distance threshold in px before switching from contextmenu to pan (default 5). */
  rightDragThreshold?: number;
  /** Allow Alt + Left-Drag panning anywhere (default true). */
  enableAltDrag?: boolean;
  /** Allow Right-Click Drag panning anywhere (default true). */
  enableRightDrag?: boolean;
}

const DEFAULT_IGNORE =
  'input, textarea, select, option, [contenteditable="true"], .canvas-hud, #vdCamHud, #vdAiFloatingBar, .minimap-wrap, .canvas-selection-bar, .af-hud, .sp-hud, .context-menu';

/**
 * Attaches capture-phase universal panning to any canvas viewport:
 *  - Middle-mouse drag ANYWHERE (overrides node/port/layer drag cleanly)
 *  - Space + Left-drag ANYWHERE
 *  - Alt + Left-drag ANYWHERE
 *  - Right-click drag (>= 5px) ANYWHERE while keeping short right-click Context Menus intact
 *    on macOS, Windows, and Linux!
 */
export function attachUniversalPanGestures(el: HTMLElement, opts: UniversalPanOptions): void {
  preventMiddleMouseAutoscroll(el);

  const ignoreSelector = opts.ignoreSelector ?? DEFAULT_IGNORE;
  const threshold = opts.rightDragThreshold ?? 5;
  const enableAltDrag = opts.enableAltDrag ?? true;
  const enableRightDrag = opts.enableRightDrag ?? true;

  const isIgnored = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest(ignoreSelector));
  };

  const setPanning = (active: boolean) => {
    el.classList.toggle('panning', active);
    opts.onPanStateChange?.(active);
  };

  let rightDown = false;
  let rightDragged = false;
  let rightDeferredMenu = false;
  let rightTarget: EventTarget | null = null;
  let suppressContextMenuUntil = 0;

  // Capture-phase contextmenu arbiter so Right-Drag Pan works identically on macOS + Windows + Linux
  if (enableRightDrag) {
    el.addEventListener(
      'contextmenu',
      (e) => {
        if ((e as MouseEvent & { __leanuiReplayed?: boolean }).__leanuiReplayed) return;
        if (performance.now() < suppressContextMenuUntil) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        // On macOS, contextmenu fires on mousedown while button 2 is still held down.
        // Defer it until pointerup: if dragged >= threshold -> pan; else replay contextmenu!
        if (rightDown) {
          e.preventDefault();
          e.stopPropagation();
          rightDeferredMenu = true;
        }
      },
      true
    );
  }

  // Capture-phase pointerdown so Middle-Click, Space+Drag, Alt+Drag & Right-Drag work right through nodes/ports/layers!
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (isIgnored(e.target)) return;
      if (opts.canPan && !opts.canPan(e)) return;

      const isMiddle = e.button === 1;
      const isSpaceDrag = e.button === 0 && Boolean(opts.isSpaceHeld?.());
      const onResizeHandle =
        e.target instanceof Element && Boolean(e.target.closest('.resize-handle, .vd-resize-handle'));
      const isAltDrag = enableAltDrag && !onResizeHandle && e.button === 0 && e.altKey && !e.ctrlKey && !e.metaKey;

      if (isMiddle || isSpaceDrag || isAltDrag) {
        e.preventDefault();
        e.stopPropagation();
        let lastX = e.clientX;
        let lastY = e.clientY;
        setPanning(true);

        const onMove = (me: PointerEvent) => {
          const dx = me.clientX - lastX;
          const dy = me.clientY - lastY;
          lastX = me.clientX;
          lastY = me.clientY;
          if (dx !== 0 || dy !== 0) opts.onPanBy(dx, dy);
        };

        const onUp = () => {
          setPanning(false);
          window.removeEventListener('pointermove', onMove, true);
          window.removeEventListener('pointerup', onUp, true);
          window.removeEventListener('pointercancel', onUp, true);
        };

        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onUp, true);
        return;
      }

      if (enableRightDrag && e.button === 2) {
        rightDown = true;
        rightDragged = false;
        rightDeferredMenu = false;
        rightTarget = e.target;
        const startX = e.clientX;
        const startY = e.clientY;
        let lastX = startX;
        let lastY = startY;

        const onMove = (me: PointerEvent) => {
          if (!rightDragged) {
            if (Math.hypot(me.clientX - startX, me.clientY - startY) < threshold) return;
            rightDragged = true;
            setPanning(true);
            // Apply initial threshold delta smoothly so there is no jump
            const initDx = me.clientX - startX;
            const initDy = me.clientY - startY;
            lastX = me.clientX;
            lastY = me.clientY;
            opts.onPanBy(initDx, initDy);
            return;
          }
          const dx = me.clientX - lastX;
          const dy = me.clientY - lastY;
          lastX = me.clientX;
          lastY = me.clientY;
          if (dx !== 0 || dy !== 0) opts.onPanBy(dx, dy);
        };

        const onUp = (ue: PointerEvent) => {
          window.removeEventListener('pointermove', onMove, true);
          window.removeEventListener('pointerup', onUp, true);
          window.removeEventListener('pointercancel', onUp, true);

          const wasDragged = rightDragged;
          const wasDeferred = rightDeferredMenu;
          const target = rightTarget;
          rightDown = false;
          rightDragged = false;
          rightDeferredMenu = false;
          rightTarget = null;

          if (wasDragged) {
            setPanning(false);
            suppressContextMenuUntil = performance.now() + 400;
          } else if (wasDeferred && target instanceof EventTarget) {
            const replay = new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: ue.clientX,
              clientY: ue.clientY,
              screenX: ue.screenX,
              screenY: ue.screenY,
              button: 2
            }) as MouseEvent & { __leanuiReplayed?: boolean };
            replay.__leanuiReplayed = true;
            target.dispatchEvent(replay);
          }
        };

        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onUp, true);
      }
    },
    true
  );
}
