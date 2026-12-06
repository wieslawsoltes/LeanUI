import assert from 'node:assert/strict';
import test from 'node:test';
import { FRAMEWORK_UX_STUDIO_PRESET, createDefaultNode } from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import { defaultCodegenRegistry } from '../dist/index.js';

test('ALL 38 CodeGen targets emit native Cross-Framework UX layers (Motion, Router, A11y, i18n/RTL, Breakpoints, VirtualList)', () => {
  const v = verifyGraph(FRAMEWORK_UX_STUDIO_PRESET);
  assert.equal(v.errorCount, 0, `Preset failed verify: ${v.diagnostics.map((d) => `${d.code}:${d.message}`).join('; ')}`);

  const targets = defaultCodegenRegistry.listIds();
  assert.equal(targets.length, 38);

  for (const tid of targets) {
    const single = defaultCodegenRegistry.generateSingle(tid, FRAMEWORK_UX_STUDIO_PRESET);
    assert.ok(
      /FrameworkUx|framework_ux|FRMWKUX|SPRING_STIFFNESS|springStiffness|leanui-framework-ux-runtime|LeanUI Cross-Framework Modern UI Layer/i.test(single),
      `${tid}: single output missing Framework UX layer`
    );

    const project = defaultCodegenRegistry.generateProject(tid, FRAMEWORK_UX_STUDIO_PRESET);
    const hasUxFile = Object.keys(project).some((k) => /framework.?ux|FRMWKUX/i.test(k));
    assert.ok(hasUxFile, `${tid}: project missing companion FrameworkUx file (${Object.keys(project).join(', ')})`);
  }
});

test('Verifier UXF001-UXF004 catches unstable springs, invalid/duplicate routes, WCAG a11y failures & bad breakpoints/virtual lists', () => {
  const badAnim = Object.assign(createDefaultNode('ui_animation_atom', 1, 0, 0), { stiffness: 0, damping: -2 });
  const badRoute1 = Object.assign(createDefaultNode('ui_route_atom', 2, 0, 100), { path: 'no-leading-slash' });
  const dupRoute1 = Object.assign(createDefaultNode('ui_route_atom', 3, 0, 200), { path: '/dup' });
  const dupRoute2 = Object.assign(createDefaultNode('ui_route_atom', 4, 0, 300), { path: '/dup' });
  const badA11y = Object.assign(createDefaultNode('ui_a11y_atom', 5, 0, 400), { ariaLabel: '', minTargetPx: 16 });
  const badBp = Object.assign(createDefaultNode('ui_breakpoint_atom', 6, 0, 500), { minWidthPx: 1000, maxWidthPx: 500 });
  const badVl = Object.assign(createDefaultNode('ui_virtual_list', 7, 0, 600), { itemHeightPx: 0, overscan: 0 });
  const badAsync = Object.assign(createDefaultNode('ui_async_boundary', 8, 0, 700), { timeoutMs: 0 });

  const res = verifyGraph({
    title: 'BadFrameworkUxSpec',
    nodes: [badAnim, badRoute1, dupRoute1, dupRoute2, badA11y, badBp, badVl, badAsync],
    edges: []
  });
  const codes = new Set(res.diagnostics.map((d) => d.code));
  assert.ok(codes.has('UXF001'), 'Expected UXF001 for unstable spring');
  assert.ok(codes.has('UXF002'), 'Expected UXF002 for invalid/duplicate routes');
  assert.ok(codes.has('UXF003'), 'Expected UXF003 for WCAG a11y violations');
  assert.ok(codes.has('UXF004'), 'Expected UXF004 for invalid breakpoint/virtual list/async bounds');
});
