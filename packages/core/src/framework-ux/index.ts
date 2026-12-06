/**
 * LeanUI Core — Cross-Framework Modern UI Capabilities Engine
 * (Declarative Springs/Motion, Router/DeepLinks, Shortcuts/Focus/DnD,
 *  Accessibility/ARIA/UIA/VoiceOver, i18n/RTL, Responsive Breakpoints/Overlays,
 *  Async Suspense/ErrorBoundary, and Virtualized Collections).
 *
 * Strictly Rule-8 Atomic-Stratified: all Tier 1 controllers decompose purely into Tier 0 atoms.
 */

import type {
  GraphEdge,
  GraphNode,
  SpecGraph,
  UiA11yAtomNode,
  UiA11yI18nControllerNode,
  UiAnimationAtomNode,
  UiAsyncBoundaryNode,
  UiAsyncStatus,
  UiBreakpointAtomNode,
  UiBreakpointName,
  UiFrameworkWorkbenchNode,
  UiLocaleAtomNode,
  UiMotionControllerNode,
  UiOverlayAtomNode,
  UiResponsiveShellNode,
  UiRouteAtomNode,
  UiRouterControllerNode,
  UiShortcutAtomNode,
  UiVirtualListNode
} from '../types.js';

export interface FrameworkUxGraphSummary {
  hasFrameworkUx: boolean;
  animations: UiAnimationAtomNode[];
  routes: UiRouteAtomNode[];
  shortcuts: UiShortcutAtomNode[];
  a11yNodes: UiA11yAtomNode[];
  locales: UiLocaleAtomNode[];
  breakpoints: UiBreakpointAtomNode[];
  overlays: UiOverlayAtomNode[];
  motionControllers: UiMotionControllerNode[];
  routers: UiRouterControllerNode[];
  a11yControllers: UiA11yI18nControllerNode[];
  asyncBoundaries: UiAsyncBoundaryNode[];
  responsiveShells: UiResponsiveShellNode[];
  virtualLists: UiVirtualListNode[];
  workbenches: UiFrameworkWorkbenchNode[];
  activePillars: string[];
}

export function extractFrameworkUxSummary(graph: Pick<SpecGraph, 'nodes' | 'edges'>): FrameworkUxGraphSummary {
  const animations = graph.nodes.filter((n): n is UiAnimationAtomNode => n.kind === 'ui_animation_atom');
  const routes = graph.nodes.filter((n): n is UiRouteAtomNode => n.kind === 'ui_route_atom');
  const shortcuts = graph.nodes.filter((n): n is UiShortcutAtomNode => n.kind === 'ui_shortcut_atom');
  const a11yNodes = graph.nodes.filter((n): n is UiA11yAtomNode => n.kind === 'ui_a11y_atom');
  const locales = graph.nodes.filter((n): n is UiLocaleAtomNode => n.kind === 'ui_locale_atom');
  const breakpoints = graph.nodes.filter((n): n is UiBreakpointAtomNode => n.kind === 'ui_breakpoint_atom');
  const overlays = graph.nodes.filter((n): n is UiOverlayAtomNode => n.kind === 'ui_overlay_atom');
  const motionControllers = graph.nodes.filter((n): n is UiMotionControllerNode => n.kind === 'ui_motion_controller');
  const routers = graph.nodes.filter((n): n is UiRouterControllerNode => n.kind === 'ui_router_controller');
  const a11yControllers = graph.nodes.filter((n): n is UiA11yI18nControllerNode => n.kind === 'ui_a11y_i18n_controller');
  const asyncBoundaries = graph.nodes.filter((n): n is UiAsyncBoundaryNode => n.kind === 'ui_async_boundary');
  const responsiveShells = graph.nodes.filter((n): n is UiResponsiveShellNode => n.kind === 'ui_responsive_shell');
  const virtualLists = graph.nodes.filter((n): n is UiVirtualListNode => n.kind === 'ui_virtual_list');
  const workbenches = graph.nodes.filter((n): n is UiFrameworkWorkbenchNode => n.kind === 'ui_framework_workbench');

  const activePillars: string[] = [];
  if (animations.length || motionControllers.length) activePillars.push('motion_springs');
  if (routes.length || routers.length) activePillars.push('router_deeplinks');
  if (shortcuts.length) activePillars.push('shortcuts_focus_dnd');
  if (a11yNodes.length || locales.length || a11yControllers.length) activePillars.push('a11y_i18n_rtl');
  if (breakpoints.length || overlays.length || responsiveShells.length) activePillars.push('responsive_overlays');
  if (asyncBoundaries.length) activePillars.push('async_suspense_boundary');
  if (virtualLists.length) activePillars.push('virtualized_collections');
  if (workbenches.length) activePillars.push('framework_ux_workbench');

  return {
    hasFrameworkUx: activePillars.length > 0,
    animations,
    routes,
    shortcuts,
    a11yNodes,
    locales,
    breakpoints,
    overlays,
    motionControllers,
    routers,
    a11yControllers,
    asyncBoundaries,
    responsiveShells,
    virtualLists,
    workbenches,
    activePillars
  };
}

export interface SpringStepSample {
  name: string;
  value: number;
  target: number;
  velocity: number;
  stiffness: number;
  damping: number;
  settled: boolean;
}

export interface ToastItem {
  id: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
}

export interface FrameworkUxRuntimeSnapshot {
  currentRoute: string;
  backStack: string[];
  authenticated: boolean;
  locale: string;
  direction: 'ltr' | 'rtl';
  reducedMotion: boolean;
  highContrast: boolean;
  viewportWidthPx: number;
  activeBreakpoint: UiBreakpointName;
  adaptiveNavMode: 'bottom_bar' | 'nav_rail' | 'drawer' | 'top_bar';
  asyncStatus: UiAsyncStatus;
  retryAttempts: number;
  virtualScrollTopPx: number;
  virtualVisibleRange: { start: number; end: number; total: number; itemHeightPx: number };
  springs: SpringStepSample[];
  toasts: ToastItem[];
  announcements: string[];
  activeOverlay: string | null;
  eventLog: string[];
}

export function resolveBreakpointForWidth(
  widthPx: number,
  breakpoints: readonly UiBreakpointAtomNode[]
): { name: UiBreakpointName; navMode: 'bottom_bar' | 'nav_rail' | 'drawer' | 'top_bar' } {
  for (const bp of breakpoints) {
    if (widthPx >= bp.minWidthPx && widthPx <= bp.maxWidthPx) {
      return {
        name: bp.breakpointName,
        navMode: bp.layoutMode === 'split_view' ? 'top_bar' : bp.layoutMode
      };
    }
  }
  if (widthPx < 600) return { name: 'compact', navMode: 'bottom_bar' };
  if (widthPx < 960) return { name: 'medium', navMode: 'nav_rail' };
  if (widthPx < 1320) return { name: 'expanded', navMode: 'drawer' };
  return { name: 'large', navMode: 'top_bar' };
}

export function computeSpringStep(
  current: number,
  target: number,
  velocity: number,
  stiffness: number,
  damping: number,
  mass = 1,
  dt = 0.016
): { value: number; velocity: number; settled: boolean } {
  const safeMass = Math.max(0.1, mass);
  const accel = (-stiffness * (current - target) - damping * velocity) / safeMass;
  const nextVel = velocity + accel * dt;
  const nextVal = current + nextVel * dt;
  const settled = Math.abs(target - nextVal) < 0.01 && Math.abs(nextVel) < 0.01;
  return {
    value: Number((settled ? target : nextVal).toFixed(3)),
    velocity: Number((settled ? 0 : nextVel).toFixed(3)),
    settled
  };
}

export function computeVirtualWindow(
  scrollTopPx: number,
  viewportHeightPx: number,
  itemHeightPx: number,
  totalItems: number,
  overscan = 3
): { start: number; end: number; total: number; itemHeightPx: number } {
  const safeH = Math.max(12, itemHeightPx);
  const rawStart = Math.floor(Math.max(0, scrollTopPx) / safeH);
  const visibleCount = Math.ceil(Math.max(safeH, viewportHeightPx) / safeH);
  const start = Math.max(0, rawStart - overscan);
  const end = Math.min(Math.max(0, totalItems - 1), rawStart + visibleCount + overscan);
  return { start, end, total: totalItems, itemHeightPx: safeH };
}

export function createInitialFrameworkUxRuntime(graph: Pick<SpecGraph, 'nodes' | 'edges'>): FrameworkUxRuntimeSnapshot {
  const sum = extractFrameworkUxSummary(graph);
  const router = sum.routers[0];
  const initialRoute = router?.initialRoute || sum.routes.find((r) => r.isDefault)?.path || sum.routes[0]?.path || '/';
  const a11y = sum.a11yControllers[0];
  const locale = a11y?.defaultLocale || sum.locales[0]?.localeCode || 'en-US';
  const direction: 'ltr' | 'rtl' = a11y?.rtlEnabled || locale.startsWith('ar') || locale.startsWith('he') ? 'rtl' : 'ltr';
  const shell = sum.responsiveShells[0];
  const vpW = shell?.viewportWidthPx ?? 1280;
  const bp = resolveBreakpointForWidth(vpW, sum.breakpoints);
  const asyncB = sum.asyncBoundaries[0];
  const vl = sum.virtualLists[0];
  const springs: SpringStepSample[] = (sum.animations.length
    ? sum.animations
    : [{ name: 'CardScaleSpring', fromValue: 0.94, toValue: 1, stiffness: 280, damping: 24 } as UiAnimationAtomNode]
  ).map((a) => ({
    name: a.name,
    value: a.fromValue,
    target: a.toValue,
    velocity: 0,
    stiffness: a.stiffness || 260,
    damping: a.damping || 22,
    settled: a.fromValue === a.toValue
  }));

  return {
    currentRoute: initialRoute,
    backStack: [initialRoute],
    authenticated: true,
    locale,
    direction,
    reducedMotion: Boolean(a11y?.reducedMotion),
    highContrast: Boolean(a11y?.highContrast),
    viewportWidthPx: vpW,
    activeBreakpoint: bp.name,
    adaptiveNavMode: bp.navMode,
    asyncStatus: asyncB?.status ?? 'success',
    retryAttempts: 0,
    virtualScrollTopPx: 0,
    virtualVisibleRange: computeVirtualWindow(0, 260, vl?.itemHeightPx ?? 44, vl?.itemCount ?? 10000, vl?.overscan ?? 3),
    springs,
    toasts: sum.overlays
      .filter((o) => o.overlayKind === 'toast' || o.overlayKind === 'snackbar')
      .slice(0, 2)
      .map((o, i) => ({ id: `toast_${i}`, message: o.message || o.name, severity: o.severity })),
    announcements: [`Initialized Cross-Framework UX runtime (${sum.activePillars.length} pillars)`],
    activeOverlay: null,
    eventLog: [`Booted route "${initialRoute}" · locale=${locale} (${direction.toUpperCase()}) · bp=${bp.name}`]
  };
}

export type FrameworkUxSimEvent =
  | { type: 'navigate'; path: string }
  | { type: 'navigate_back' }
  | { type: 'open_deep_link'; uri: string }
  | { type: 'set_auth'; authenticated: boolean }
  | { type: 'spring_trigger'; name?: string; target?: number }
  | { type: 'set_locale'; locale: string; direction?: 'ltr' | 'rtl' }
  | { type: 'toggle_rtl' }
  | { type: 'toggle_reduced_motion' }
  | { type: 'toggle_high_contrast' }
  | { type: 'announce_a11y'; message: string }
  | { type: 'trigger_shortcut'; keys: string }
  | { type: 'set_viewport_width'; widthPx: number }
  | { type: 'push_toast'; message: string; severity?: 'info' | 'success' | 'warning' | 'error' }
  | { type: 'dismiss_toast'; id?: string }
  | { type: 'toggle_overlay'; kind: string | null }
  | { type: 'set_async_status'; status: UiAsyncStatus }
  | { type: 'retry_async' }
  | { type: 'virtual_scroll'; scrollTopPx: number };

export function applyFrameworkUxEvent(
  prev: FrameworkUxRuntimeSnapshot,
  ev: FrameworkUxSimEvent,
  graph?: Pick<SpecGraph, 'nodes' | 'edges'>
): FrameworkUxRuntimeSnapshot {
  const next: FrameworkUxRuntimeSnapshot = {
    ...prev,
    backStack: [...prev.backStack],
    springs: prev.springs.map((s) => ({ ...s })),
    toasts: [...prev.toasts],
    announcements: [...prev.announcements],
    eventLog: [...prev.eventLog]
  };
  const sum = graph ? extractFrameworkUxSummary(graph) : null;
  const log = (msg: string) => {
    next.eventLog.unshift(msg);
    if (next.eventLog.length > 24) next.eventLog.length = 24;
  };

  switch (ev.type) {
    case 'navigate': {
      const route = sum?.routes.find((r) => r.path === ev.path);
      if (route?.requiresAuth && !next.authenticated) {
        log(`Route guard blocked "${ev.path}" (auth required)`);
        next.announcements.unshift(`Access denied to ${ev.path}`);
        return next;
      }
      next.currentRoute = ev.path;
      next.backStack.push(ev.path);
      log(`Navigated -> ${ev.path} (stack=${next.backStack.length})`);
      return next;
    }
    case 'navigate_back': {
      if (next.backStack.length > 1) {
        next.backStack.pop();
        next.currentRoute = next.backStack[next.backStack.length - 1];
        log(`Back -> ${next.currentRoute}`);
      }
      return next;
    }
    case 'open_deep_link': {
      const cleaned = ev.uri.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '/').replace(/^\/+/, '/');
      next.currentRoute = cleaned;
      next.backStack.push(cleaned);
      log(`DeepLink resolved "${ev.uri}" -> ${cleaned}`);
      return next;
    }
    case 'set_auth': {
      next.authenticated = ev.authenticated;
      log(`Auth state -> ${ev.authenticated ? 'signed-in' : 'signed-out'}`);
      return next;
    }
    case 'spring_trigger': {
      next.springs = next.springs.map((s) => {
        if (ev.name && s.name !== ev.name) return s;
        const target = ev.target ?? (Math.abs(s.value - s.target) < 0.05 ? (s.target === 1 ? 0 : 1) : s.target);
        if (next.reducedMotion) {
          return { ...s, value: target, target, velocity: 0, settled: true };
        }
        let val = s.value;
        let vel = s.velocity;
        let settled = false;
        for (let i = 0; i < 6; i++) {
          const step = computeSpringStep(val, target, vel, s.stiffness, s.damping);
          val = step.value;
          vel = step.velocity;
          settled = step.settled;
        }
        return { ...s, value: val, target, velocity: vel, settled };
      });
      log(`Spring motion stepped (${next.reducedMotion ? 'reduced-motion snap' : 'damped harmonic'})`);
      return next;
    }
    case 'set_locale': {
      next.locale = ev.locale;
      next.direction = ev.direction ?? (ev.locale.startsWith('ar') || ev.locale.startsWith('he') ? 'rtl' : 'ltr');
      log(`Locale -> ${next.locale} (${next.direction.toUpperCase()})`);
      return next;
    }
    case 'toggle_rtl': {
      next.direction = next.direction === 'rtl' ? 'ltr' : 'rtl';
      log(`BiDi direction -> ${next.direction.toUpperCase()}`);
      return next;
    }
    case 'toggle_reduced_motion': {
      next.reducedMotion = !next.reducedMotion;
      log(`prefers-reduced-motion -> ${next.reducedMotion}`);
      return next;
    }
    case 'toggle_high_contrast': {
      next.highContrast = !next.highContrast;
      log(`High Contrast -> ${next.highContrast}`);
      return next;
    }
    case 'announce_a11y': {
      next.announcements.unshift(ev.message);
      if (next.announcements.length > 10) next.announcements.length = 10;
      log(`A11y LiveRegion: "${ev.message}"`);
      return next;
    }
    case 'trigger_shortcut': {
      const matched = sum?.shortcuts.find((s) => s.keys.toLowerCase() === ev.keys.toLowerCase());
      log(`Shortcut [${ev.keys}] -> ${matched ? matched.commandName : 'dispatched'}`);
      if (ev.keys.toLowerCase().includes('k')) next.activeOverlay = 'command_palette';
      return next;
    }
    case 'set_viewport_width': {
      next.viewportWidthPx = Math.max(320, Math.round(ev.widthPx));
      const bp = resolveBreakpointForWidth(next.viewportWidthPx, sum?.breakpoints ?? []);
      next.activeBreakpoint = bp.name;
      next.adaptiveNavMode = bp.navMode;
      log(`Viewport ${next.viewportWidthPx}px -> ${bp.name} (${bp.navMode})`);
      return next;
    }
    case 'push_toast': {
      const id = `toast_${Date.now()}_${next.toasts.length}`;
      next.toasts.unshift({ id, message: ev.message, severity: ev.severity ?? 'info' });
      if (next.toasts.length > 4) next.toasts.length = 4;
      log(`Toast queued: "${ev.message}"`);
      return next;
    }
    case 'dismiss_toast': {
      next.toasts = ev.id ? next.toasts.filter((t) => t.id !== ev.id) : next.toasts.slice(1);
      return next;
    }
    case 'toggle_overlay': {
      next.activeOverlay = next.activeOverlay === ev.kind ? null : ev.kind;
      log(`Overlay -> ${next.activeOverlay ?? 'closed'}`);
      return next;
    }
    case 'set_async_status': {
      next.asyncStatus = ev.status;
      log(`AsyncBoundary -> ${ev.status}`);
      return next;
    }
    case 'retry_async': {
      next.retryAttempts += 1;
      next.asyncStatus = 'success';
      log(`AsyncBoundary recovered after retry #${next.retryAttempts}`);
      return next;
    }
    case 'virtual_scroll': {
      next.virtualScrollTopPx = Math.max(0, Math.round(ev.scrollTopPx));
      next.virtualVisibleRange = computeVirtualWindow(
        next.virtualScrollTopPx,
        260,
        next.virtualVisibleRange.itemHeightPx,
        next.virtualVisibleRange.total,
        3
      );
      log(`VirtualList window [${next.virtualVisibleRange.start}..${next.virtualVisibleRange.end}] / ${next.virtualVisibleRange.total}`);
      return next;
    }
    default:
      return next;
  }
}

/* =========================================================================
 * RULE 8 BIDIRECTIONAL TIER-1 -> TIER-0 ATOMIC SUBGRAPH DECOMPOSERS
 * ========================================================================= */

export function uiMotionControllerToSubGraph(node: UiMotionControllerNode): SpecGraph {
  const a1: UiAnimationAtomNode = {
    id: `${node.id}_spring`,
    category: 'design',
    kind: 'ui_animation_atom',
    name: `${node.name}_Spring`,
    animKind: 'spring',
    property: 'scale',
    fromValue: 0.94,
    toValue: 1,
    durationMs: node.timelineDurationMs || 280,
    stiffness: node.defaultStiffness || 280,
    damping: node.defaultDamping || 24,
    mass: 1,
    easing: 'spring',
    respectReducedMotion: node.reducedMotionPolicy !== 'always_animate',
    x: 80,
    y: 90
  };
  const a2: UiAnimationAtomNode = {
    id: `${node.id}_shared`,
    category: 'design',
    kind: 'ui_animation_atom',
    name: `${node.name}_SharedElement`,
    animKind: 'shared_element',
    property: 'bounds',
    fromValue: 0,
    toValue: 1,
    durationMs: node.timelineDurationMs || 320,
    stiffness: node.defaultStiffness || 280,
    damping: node.defaultDamping || 24,
    mass: 1,
    easing: 'cubic_bezier',
    sharedTag: node.activeTransition || 'hero_card',
    respectReducedMotion: true,
    x: 360,
    y: 90
  };
  const edges: GraphEdge[] = [{ id: `${node.id}_e1`, fromNode: a1.id, fromPort: 'motion', toNode: a2.id, toPort: 'chain' }];
  return { title: `${node.name} · Atomic Motion`, nodes: [a1, a2], edges };
}

export function uiRouterControllerToSubGraph(node: UiRouterControllerNode): SpecGraph {
  const r1: UiRouteAtomNode = {
    id: `${node.id}_home`,
    category: 'viewmodel',
    kind: 'ui_route_atom',
    name: 'HomeRoute',
    path: node.initialRoute || '/',
    title: 'Home',
    deepLinkUri: `${node.urlScheme || 'leanui'}://home`,
    params: [],
    transitionKind: 'fade',
    requiresAuth: false,
    guardExpr: 'true',
    isDefault: true,
    x: 80,
    y: 90
  };
  const r2: UiRouteAtomNode = {
    id: `${node.id}_detail`,
    category: 'viewmodel',
    kind: 'ui_route_atom',
    name: 'DetailRoute',
    path: '/items/:id',
    title: 'Item Detail',
    deepLinkUri: `${node.urlScheme || 'leanui'}://items/:id`,
    params: ['id'],
    transitionKind: 'slide',
    requiresAuth: true,
    guardExpr: 'isAuthenticated',
    isDefault: false,
    x: 360,
    y: 90
  };
  return { title: `${node.name} · Atomic Routes`, nodes: [r1, r2], edges: [] };
}

export function uiA11yI18nControllerToSubGraph(node: UiA11yI18nControllerNode): SpecGraph {
  const a11y: UiA11yAtomNode = {
    id: `${node.id}_a11y`,
    category: 'design',
    kind: 'ui_a11y_atom',
    name: 'PrimaryLandmarkA11y',
    role: 'region',
    ariaLabel: 'Main application region',
    liveRegion: 'polite',
    hint: 'Use Tab or arrow keys to navigate',
    keyboardFocusable: true,
    highContrastBorder: node.highContrast,
    minTargetPx: 44,
    x: 80,
    y: 90
  };
  const loc: UiLocaleAtomNode = {
    id: `${node.id}_loc`,
    category: 'design',
    kind: 'ui_locale_atom',
    name: 'DefaultLocaleEntry',
    localeCode: node.defaultLocale || 'en-US',
    direction: node.rtlEnabled ? 'rtl' : 'ltr',
    messageKey: 'app.welcome',
    singular: '{count} item ready',
    plural: '{count} items ready',
    currency: 'USD',
    dateFormat: 'YYYY-MM-DD',
    x: 360,
    y: 90
  };
  return { title: `${node.name} · Atomic A11y & i18n`, nodes: [a11y, loc], edges: [] };
}

export function uiAsyncBoundaryToSubGraph(node: UiAsyncBoundaryNode): SpecGraph {
  const ov: UiOverlayAtomNode = {
    id: `${node.id}_err_toast`,
    category: 'design',
    kind: 'ui_overlay_atom',
    name: 'AsyncErrorToast',
    overlayKind: 'toast',
    placement: 'bottom_end',
    dismissible: true,
    autoDismissMs: 4000,
    items: ['Retry'],
    message: node.fallbackMessage || 'Request failed — tap to retry',
    severity: 'error',
    x: 80,
    y: 90
  };
  const a11y: UiA11yAtomNode = {
    id: `${node.id}_busy`,
    category: 'design',
    kind: 'ui_a11y_atom',
    name: 'AsyncBusyLiveRegion',
    role: 'status',
    ariaLabel: 'Loading content',
    liveRegion: 'polite',
    hint: 'Content updates automatically',
    keyboardFocusable: false,
    highContrastBorder: false,
    minTargetPx: 44,
    x: 360,
    y: 90
  };
  return { title: `${node.name} · Atomic Async Boundary`, nodes: [ov, a11y], edges: [] };
}

export function uiResponsiveShellToSubGraph(node: UiResponsiveShellNode): SpecGraph {
  const bp1: UiBreakpointAtomNode = {
    id: `${node.id}_compact`,
    category: 'design',
    kind: 'ui_breakpoint_atom',
    name: 'CompactBreakpoint',
    breakpointName: 'compact',
    minWidthPx: 0,
    maxWidthPx: 599,
    columns: 4,
    layoutMode: 'bottom_bar',
    queryScope: 'viewport',
    x: 80,
    y: 90
  };
  const bp2: UiBreakpointAtomNode = {
    id: `${node.id}_expanded`,
    category: 'design',
    kind: 'ui_breakpoint_atom',
    name: 'ExpandedBreakpoint',
    breakpointName: 'expanded',
    minWidthPx: 960,
    maxWidthPx: 2560,
    columns: 12,
    layoutMode: 'drawer',
    queryScope: 'container',
    x: 360,
    y: 90
  };
  return { title: `${node.name} · Atomic Breakpoints`, nodes: [bp1, bp2], edges: [] };
}
