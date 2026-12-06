import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FRAMEWORK_UX_STUDIO_PRESET,
  TIER0_ATOMIC_NODE_KINDS,
  applyFrameworkUxEvent,
  computeSpringStep,
  computeVirtualWindow,
  createDefaultNode,
  createInitialFrameworkUxRuntime,
  decomposeComplexNodeToAtomicGraph,
  extractFrameworkUxSummary,
  isAtomicNodeKind,
  uiA11yI18nControllerToSubGraph,
  uiAsyncBoundaryToSubGraph,
  uiMotionControllerToSubGraph,
  uiResponsiveShellToSubGraph,
  uiRouterControllerToSubGraph
} from '../dist/index.js';

const NEW_ATOMS = [
  'ui_animation_atom',
  'ui_route_atom',
  'ui_shortcut_atom',
  'ui_a11y_atom',
  'ui_locale_atom',
  'ui_breakpoint_atom',
  'ui_overlay_atom'
];

const NEW_COMPLEX = [
  'ui_motion_controller',
  'ui_router_controller',
  'ui_a11y_i18n_controller',
  'ui_async_boundary',
  'ui_responsive_shell',
  'ui_virtual_list',
  'ui_framework_workbench'
];

test('All 14 Cross-Framework UX node kinds follow strict Rule-8 atomic stratification', () => {
  for (const k of NEW_ATOMS) {
    assert.equal(TIER0_ATOMIC_NODE_KINDS.has(k), true, `${k} must be Tier 0 Atomic`);
    const n = createDefaultNode(k, 1, 0, 0);
    assert.equal(n.kind, k);
  }
  for (const k of NEW_COMPLEX) {
    assert.equal(TIER0_ATOMIC_NODE_KINDS.has(k), false, `${k} must be Complex`);
    const n = createDefaultNode(k, 1, 0, 0);
    const sub = decomposeComplexNodeToAtomicGraph(n);
    assert.ok(sub.nodes.length >= 2, `${k} must decompose to >=2 atoms`);
    for (const atom of sub.nodes) {
      assert.equal(isAtomicNodeKind(atom.kind), true, `${k} decomposed into non-atomic ${atom.kind}`);
    }
  }

  assert.ok(uiMotionControllerToSubGraph(createDefaultNode('ui_motion_controller', 1, 0, 0)).nodes.length >= 2);
  assert.ok(uiRouterControllerToSubGraph(createDefaultNode('ui_router_controller', 1, 0, 0)).nodes.length >= 2);
  assert.ok(uiA11yI18nControllerToSubGraph(createDefaultNode('ui_a11y_i18n_controller', 1, 0, 0)).nodes.length >= 2);
  assert.ok(uiAsyncBoundaryToSubGraph(createDefaultNode('ui_async_boundary', 1, 0, 0)).nodes.length >= 2);
  assert.ok(uiResponsiveShellToSubGraph(createDefaultNode('ui_responsive_shell', 1, 0, 0)).nodes.length >= 2);
});

test('Framework UX runtime simulates springs, route guards, RTL, breakpoints, async retries & virtual scrolling', () => {
  const sum = extractFrameworkUxSummary(FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(sum.hasFrameworkUx, true);
  assert.equal(sum.activePillars.length, 8);

  let rt = createInitialFrameworkUxRuntime(FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.currentRoute, '/');

  // Auth route guard enforcement
  rt = applyFrameworkUxEvent(rt, { type: 'set_auth', authenticated: false }, FRAMEWORK_UX_STUDIO_PRESET);
  rt = applyFrameworkUxEvent(rt, { type: 'navigate', path: '/settings/:section' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.currentRoute, '/', 'Unauthenticated navigation to guarded route must be blocked');

  rt = applyFrameworkUxEvent(rt, { type: 'set_auth', authenticated: true }, FRAMEWORK_UX_STUDIO_PRESET);
  rt = applyFrameworkUxEvent(rt, { type: 'navigate', path: '/settings/:section' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.currentRoute, '/settings/:section');
  rt = applyFrameworkUxEvent(rt, { type: 'navigate_back' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.currentRoute, '/');

  // Deep link resolution
  rt = applyFrameworkUxEvent(rt, { type: 'open_deep_link', uri: 'leanui://settings/profile' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.currentRoute, '/settings/profile');

  // Spring physics + reduced motion
  const step = computeSpringStep(0, 1, 0, 280, 24);
  assert.ok(step.value > 0 && step.velocity > 0);
  rt = applyFrameworkUxEvent(rt, { type: 'spring_trigger' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.ok(rt.springs[0].value !== 0.94);

  // RTL & Responsive Breakpoint switching
  rt = applyFrameworkUxEvent(rt, { type: 'toggle_rtl' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.direction, 'rtl');
  rt = applyFrameworkUxEvent(rt, { type: 'set_viewport_width', widthPx: 390 }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.activeBreakpoint, 'compact');
  assert.equal(rt.adaptiveNavMode, 'bottom_bar');

  // Async boundary error -> retry recovery
  rt = applyFrameworkUxEvent(rt, { type: 'set_async_status', status: 'error' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.asyncStatus, 'error');
  rt = applyFrameworkUxEvent(rt, { type: 'retry_async' }, FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(rt.asyncStatus, 'success');
  assert.equal(rt.retryAttempts, 1);

  // Virtualized window math
  const win = computeVirtualWindow(220000, 260, 44, 10000, 3);
  assert.equal(win.start, 4997);
  assert.ok(win.end > 5000 && win.end < 10000);
});
