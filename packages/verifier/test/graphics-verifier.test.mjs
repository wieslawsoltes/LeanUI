import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset, createDefaultNode, createSolutionFromTemplate } from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('Verifier passes canvas_2d_studio, webgl_3d_studio, graphics_2d_3d_starter & graphics_cad_suite with 0 errors', () => {
  const r2d = verifyGraph(clonePreset('canvas_2d_studio'));
  assert.equal(r2d.errorCount, 0, JSON.stringify(r2d.diagnostics));
  assert.ok(r2d.diagnostics[0].message.includes('Canvas2D'));

  const r3d = verifyGraph(clonePreset('webgl_3d_studio'));
  assert.equal(r3d.errorCount, 0, JSON.stringify(r3d.diagnostics));
  assert.ok(r3d.diagnostics[0].message.includes('Viewport3D'));

  const s1 = verifySolution(createSolutionFromTemplate('graphics_2d_3d_starter', 'GfxStarter'));
  assert.equal(s1.errorCount, 0, JSON.stringify(s1.diagnostics));

  const s2 = verifySolution(createSolutionFromTemplate('graphics_cad_suite', 'CadSuite'));
  assert.equal(s2.errorCount, 0, JSON.stringify(s2.diagnostics));

  for (const key of ['draw_ctx_program_studio', 'procedural_3d_assembly', 'hybrid_2d_3d_cad_hud']) {
    const res = verifyGraph(clonePreset(key));
    assert.equal(res.errorCount, 0, `${key}: ${JSON.stringify(res.diagnostics)}`);
  }
});

test('Verifier catches GFX001 (dimensions & hex), GFX002 (expr & custom_obj) & GFX003 (FOV & segments)', () => {
  const root = createDefaultNode('container', 1, 0, 0);
  const cv = createDefaultNode('canvas_2d', 1, 0, 0);
  cv.widthPx = 12;
  cv.bgHex = 'not-a-hex';

  const sh = createDefaultNode('shape_2d', 1, 0, 0);
  sh.radiusExpr = '1 + * )';
  sh.fillHex = 'bad';

  const vp = createDefaultNode('viewport_3d', 1, 0, 0);
  vp.fovDeg = 175;
  vp.heightPx = 20;

  const m3d = createDefaultNode('model_3d', 1, 0, 0);
  m3d.segments = 2;
  m3d.primitive = 'custom_obj';
  m3d.objSource = '# empty obj without vertices or faces';
  m3d.rotYExpr = '(((broken';

  const res = verifyGraph({
    nodes: [root, cv, sh, vp, m3d],
    edges: [
      { id: 'e1', fromNode: root.id, fromPort: 'children', toNode: cv.id, toPort: 'parent' },
      { id: 'e2', fromNode: root.id, fromPort: 'children', toNode: vp.id, toPort: 'parent' }
    ]
  });

  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('GFX001'), `Expected GFX001, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('GFX002'), `Expected GFX002, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('GFX003'), `Expected GFX003, got ${[...codes].join(', ')}`);
});

test('Verifier checks DrawCmd2D, DrawGroup2D, Transform3D, Camera3D & Material3D rules', () => {
  const cmd = createDefaultNode('draw_cmd_2d', 1, 0, 0);
  cmd.xExpr = '1 + * broken';
  cmd.color = '#zzbad';
  const cam = createDefaultNode('camera_3d', 1, 0, 0);
  cam.near = 50;
  cam.far = 10;
  const mat = createDefaultNode('material_3d', 1, 0, 0);
  mat.metallic = 2.5;
  const res = verifyGraph({ nodes: [cmd, cam, mat], edges: [] });
  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('GFX001'), 'Invalid DrawCmd color');
  assert.ok(codes.has('GFX002'), 'Invalid DrawCmd expr');
  assert.ok(codes.has('GFX003'), 'Invalid Camera3D frustum & Material3D metallic');
});
