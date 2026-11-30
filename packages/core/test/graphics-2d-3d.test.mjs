import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  buildProceduralMesh3D,
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate,
  evaluateDrawingContext,
  evaluateLight3D,
  evaluateModel3DTransform,
  evaluateShape2D,
  findPortDef,
  getNodePorts,
  isPortCompatible,
  parseDrawingContextScript,
  parseObjMesh
} from '../dist/index.js';

test('2D/3D graphics node factories & typed ports (DrawShape, DrawCmd, Scene3D)', () => {
  const c2d = createDefaultNode('canvas_2d', 1, 0, 0);
  const s2d = createDefaultNode('shape_2d', 1, 0, 0);
  const ctx = createDefaultNode('drawing_context', 1, 0, 0);
  const v3d = createDefaultNode('viewport_3d', 1, 0, 0);
  const m3d = createDefaultNode('model_3d', 1, 0, 0);
  const l3d = createDefaultNode('light_3d', 1, 0, 0);

  assert.equal(c2d.category, 'view');
  assert.equal(v3d.category, 'view');
  assert.equal(s2d.category, 'design');
  assert.equal(ctx.category, 'design');
  assert.equal(m3d.category, 'design');
  assert.equal(l3d.category, 'design');

  // Typed port compatibility checks
  assert.equal(isPortCompatible(findPortDef(s2d, 'shape', 'out'), findPortDef(c2d, 'shapes', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(ctx, 'draw', 'out'), findPortDef(c2d, 'draw', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(m3d, 'scene', 'out'), findPortDef(v3d, 'scene', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(l3d, 'scene', 'out'), findPortDef(v3d, 'scene', 'in')), true);
  // Cross-domain incompatibility
  assert.equal(isPortCompatible(findPortDef(m3d, 'scene', 'out'), findPortDef(c2d, 'shapes', 'in')), false);
  assert.equal(isPortCompatible(findPortDef(s2d, 'shape', 'out'), findPortDef(v3d, 'scene', 'in')), false);
  assert.ok(getNodePorts(c2d).outputs.some((p) => p.id === 'onDraw'));
  assert.ok(getNodePorts(v3d).outputs.some((p) => p.id === 'onOrbit'));
});

test('Shape2D & DrawingContext reactive expression & script evaluation', () => {
  const s2d = createDefaultNode('shape_2d', 1, 0, 0);
  s2d.radiusExpr = 'radius + 10';
  s2d.rotationExpr = 'angle * 2';
  s2d.textContent = 'R={radius}px';
  const ev = evaluateShape2D(s2d, { radius: 40, angle: 15 });
  assert.equal(ev.radius, 50);
  assert.equal(ev.rotationDeg, 30);
  assert.equal(ev.textContent, 'R=40px');

  const scriptOps = parseDrawingContextScript('fillRect 10 20 80 40 #3b82f6\ndrawCircle 100 100 25 #10b981\ndrawText 12 30 "Hi {user}" #ffffff');
  assert.equal(scriptOps.length, 3);
  const dc = createDefaultNode('drawing_context', 1, 0, 0);
  dc.commands = [{ op: 'drawArc', xExpr: '50', yExpr: '50', rExpr: 'radius', startAngleExpr: '0', endAngleExpr: 'angle' }];
  dc.script = 'drawText 12 30 "Deg {angle}" #ffffff';
  const ops = evaluateDrawingContext(dc, { radius: 44, angle: 90 });
  assert.equal(ops.length, 2);
  assert.equal(ops[0].r, 44);
  assert.equal(ops[0].endAngle, 90);
  assert.equal(ops[1].text, 'Deg 90');
});

test('All 9 procedural 3D meshes & Wavefront .OBJ parser produce valid geometry', () => {
  const prims = ['cube', 'sphere', 'torus', 'cylinder', 'cone', 'pyramid', 'plane', 'icosahedron', 'torus_knot'];
  for (const p of prims) {
    const mesh = buildProceduralMesh3D(p, 16);
    assert.ok(mesh.vertexCount >= 3, `${p} vertexCount`);
    assert.ok(mesh.triangleCount >= 2, `${p} triangleCount`);
    assert.equal(mesh.positions.length, mesh.vertexCount * 3, `${p} positions`);
    assert.equal(mesh.normals.length, mesh.vertexCount * 3, `${p} normals`);
    assert.equal(mesh.indices.length, mesh.triangleCount * 3, `${p} indices`);
  }

  const obj = `
    # Quad pyramid test
    v 0 1 0
    v 1 0 1
    v -1 0 1
    v -1 0 -1
    v 1 0 -1
    f 1/1/1 2/2/2 3/3/3
    f 1 3 4
    f 1 4 5
    f 1 5 2
    f 2 5 4 3
  `;
  const parsed = parseObjMesh(obj);
  // 4 triangles + 1 quad (2 triangles) = 6 triangles
  assert.equal(parsed.triangleCount, 6);
  assert.equal(parsed.vertexCount, 18);

  const m3d = createDefaultNode('model_3d', 1, 0, 0);
  m3d.rotYExpr = 'spinY * 2';
  m3d.scaleExpr = 'scalePct / 100';
  const tr = evaluateModel3DTransform(m3d, { spinY: 45, scalePct: 150 });
  assert.equal(tr.rotYDeg, 90);
  assert.equal(tr.scale, 1.5);

  const l3d = createDefaultNode('light_3d', 1, 0, 0);
  const el = evaluateLight3D(l3d, {});
  assert.equal(el.lightKind, 'directional');
});

test('2D/3D presets & solution templates instantiate cleanly', () => {
  assert.ok(PRESETS.canvas_2d_studio);
  assert.ok(PRESETS.webgl_3d_studio);
  const g2 = clonePreset('canvas_2d_studio');
  const g3 = clonePreset('webgl_3d_studio');
  assert.ok(g2.nodes.some((n) => n.kind === 'canvas_2d'));
  assert.ok(g2.nodes.some((n) => n.kind === 'drawing_context'));
  assert.ok(g3.nodes.some((n) => n.kind === 'viewport_3d'));
  assert.ok(g3.nodes.some((n) => n.kind === 'model_3d' && n.primitive === 'custom_obj'));

  const starter = createSolutionFromTemplate('graphics_2d_3d_starter', 'GfxStarter');
  assert.equal(starter.projects.length, 2);
  const cad = createSolutionFromTemplate('graphics_cad_suite', 'CadSuite');
  assert.equal(cad.projects.length, 3);
  assert.equal(cad.scratchpads.length, 2);
});
