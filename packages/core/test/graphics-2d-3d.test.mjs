import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  buildProceduralMesh3D,
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate,
  drawingCommandsToSubGraph,
  evalNumericExpr,
  evaluateCanvas2DGraph,
  evaluateDrawCmd2D,
  evaluateDrawingContext,
  evaluateLight3D,
  evaluateModel3DTransform,
  evaluateScene3DGraph,
  evaluateShape2D,
  findPortDef,
  getNodePorts,
  isPortCompatible,
  parseDrawingContextScript,
  parseObjMesh,
  subGraphToDrawingCommands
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

test('Extended 2D DrawCmd2D, DrawGroup2D, sub-program evaluation, repeat loops, trig math & bidirectional conversion', () => {
  // Math & degree-based trig evaluation
  assert.ok(Math.abs(evalNumericExpr('sin(90) * 100', {}, 0) - 100) < 0.001);
  assert.ok(Math.abs(evalNumericExpr('cos(0) * 50 + abs(-10)', {}, 0) - 60) < 0.001);
  assert.equal(evalNumericExpr('clamp(radius * 2, 10, 80)', { radius: 60 }, 0), 80);

  // Port compatibility for new DrawFlow, DrawCmd, Camera3D, Material3D ports
  const cmd1 = createDefaultNode('draw_cmd_2d', 1, 0, 0);
  const cmd2 = createDefaultNode('draw_cmd_2d', 2, 0, 0);
  const grp = createDefaultNode('draw_group_2d', 1, 0, 0);
  const cv = createDefaultNode('canvas_2d', 1, 0, 0);
  const sub = createDefaultNode('subprogram', 1, 0, 0);
  assert.equal(isPortCompatible(findPortDef(cmd1, 'next', 'out'), findPortDef(cmd2, 'prev', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(cmd2, 'draw', 'out'), findPortDef(cv, 'draw', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(grp, 'draw', 'out'), findPortDef(cv, 'draw', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(sub, 'draw', 'out'), findPortDef(cv, 'draw', 'in')), true);

  // Repeat loop with loop index i
  cmd1.op = 'drawCircle';
  cmd1.xExpr = '20 + i * 15';
  cmd1.yExpr = '40';
  cmd1.repeatCountExpr = '4';
  const repOps = evaluateDrawCmd2D(cmd1, {});
  assert.equal(repOps.length, 4);
  assert.equal(repOps[0].x, 20);
  assert.equal(repOps[3].x, 65);

  // Bidirectional DrawingContext commands <-> Visual Sub-Program SpecGraph
  const subG = drawingCommandsToSubGraph('TestCtx', [
    { op: 'fillRect', xExpr: '10', yExpr: '10', wExpr: '80', hExpr: '40', color: '#3b82f6' },
    { op: 'drawCircle', xExpr: '100', yExpr: '50', rExpr: '20', color: '#10b981' }
  ]);
  assert.equal(subG.nodes.length, 2);
  assert.equal(subG.edges.length, 1);
  const roundTrip = subGraphToDrawingCommands(subG);
  assert.equal(roundTrip.length, 2);
  assert.equal(roundTrip[0].op, 'fillRect');
  assert.equal(roundTrip[1].op, 'drawCircle');

  // Evaluate new draw_ctx_program_studio preset (Main-Program chain + DrawGroup2D sub-program + DrawingContext sub-program)
  const prog = clonePreset('draw_ctx_program_studio');
  const mainCanvas = prog.nodes.find((n) => n.kind === 'canvas_2d');
  assert.ok(mainCanvas);
  const scene2d = evaluateCanvas2DGraph(mainCanvas, prog, { petals: 8, phase: 24, radius: 64 });
  assert.ok(scene2d.ops.length >= 30, `Expected >= 30 evaluated 2D draw ops, got ${scene2d.ops.length}`);
  assert.ok(scene2d.drawCmdNodeCount >= 4);
  assert.equal(scene2d.drawGroupCount, 1);
  assert.equal(scene2d.drawContextCount, 1);
});

test('Extended 3D Transform3D hierarchies, instancing, Camera3D, Material3D & 4 new 3D primitives', () => {
  // New procedural 3D primitives
  for (const prim of ['octahedron', 'capsule', 'prism', 'gear']) {
    const mesh = buildProceduralMesh3D(prim, 20);
    assert.ok(mesh.vertexCount >= 6, `${prim} vertexCount`);
    assert.ok(mesh.triangleCount >= 6, `${prim} triangleCount`);
    assert.equal(mesh.positions.length, mesh.vertexCount * 3);
    assert.equal(mesh.normals.length, mesh.vertexCount * 3);
  }

  const tr = createDefaultNode('transform_3d', 1, 0, 0);
  const cam = createDefaultNode('camera_3d', 1, 0, 0);
  const mat = createDefaultNode('material_3d', 1, 0, 0);
  const m3d = createDefaultNode('model_3d', 1, 0, 0);
  const vp = createDefaultNode('viewport_3d', 1, 0, 0);
  assert.equal(isPortCompatible(findPortDef(mat, 'material', 'out'), findPortDef(m3d, 'material', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(cam, 'camera', 'out'), findPortDef(vp, 'camera', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(tr, 'scene', 'out'), findPortDef(vp, 'scene', 'in')), true);

  // Evaluate procedural_3d_assembly preset (2 main models + 6 instanced satellite pods × 2 sub-meshes = 14 model instances!)
  const p3d = clonePreset('procedural_3d_assembly');
  const vpNode = p3d.nodes.find((n) => n.kind === 'viewport_3d');
  assert.ok(vpNode);
  const scene3d = evaluateScene3DGraph(vpNode, p3d, { satCount: 6, spinDeg: 20, camFov: 46 });
  assert.equal(scene3d.models.length, 14);
  assert.equal(scene3d.lights.length, 2);
  assert.equal(scene3d.transformCount, 1);
  assert.ok(scene3d.camera);
  assert.equal(scene3d.camera.fovDeg, 46);
  assert.ok(scene3d.models.some((m) => m.material.pattern === 'plasma'));
  assert.ok(scene3d.models.some((m) => m.material.pattern === 'fresnel_glow'));

  // Evaluate hybrid_2d_3d_cad_hud preset (SubProgram 2D oscilloscope + main-program DrawCmd HUD + 3D turbine)
  const hyb = clonePreset('hybrid_2d_3d_cad_hud');
  const hudCv = hyb.nodes.find((n) => n.kind === 'canvas_2d');
  const cadVp = hyb.nodes.find((n) => n.kind === 'viewport_3d');
  assert.ok(hudCv && cadVp);
  const hud2d = evaluateCanvas2DGraph(hudCv, hyb, { rpm: 120, blades: 6 });
  assert.equal(hud2d.subProgramCount, 1);
  assert.ok(hud2d.ops.length >= 18);
  const cad3d = evaluateScene3DGraph(cadVp, hyb, { rpm: 120, blades: 6 });
  assert.equal(cad3d.models.length, 7); // 1 gear hub + 6 instanced blades
});
