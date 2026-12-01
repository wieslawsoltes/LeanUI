import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTEXTUAL_SUB_PALETTES,
  MODULE_TEMPLATES,
  PRESETS,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  audioDspToSubGraph,
  clonePreset,
  collectEffectivePhysicsAndAtoms,
  computeInitialStateMap,
  createDefaultNode,
  createPhysicsSimulation,
  createSolutionFromTemplate,
  evaluateFullEnv,
  evaluateMathGraph,
  getNodePorts,
  getSubPaletteForKind,
  material3DToSubGraph,
  model3DToSubGraph,
  physicsBodyToSubGraph,
  physicsForceToSubGraph,
  physicsWorldToSubGraph,
  ribbonContainerToSubGraph,
  stepPhysicsSimulation,
  videoDspToSubGraph
} from '../dist/index.js';

const ALL_14_NEW_KINDS = [
  'math_const',
  'math_op',
  'physics_force',
  'physics_body',
  'physics_world',
  'mesh_vertex_3d',
  'shader_op_3d',
  'audio_osc',
  'video_pixel_op',
  'ribbon_command',
  'office_cell',
  'office_run',
  'form_rule',
  'ui_atom'
];

test('All 14 Atomic & Physics node kinds create valid defaults, typed ports & subprogram exports', () => {
  for (let i = 0; i < ALL_14_NEW_KINDS.length; i++) {
    const k = ALL_14_NEW_KINDS[i];
    const node = createDefaultNode(k, i + 1, 80, 80);
    assert.equal(node.kind, k);
    const ports = getNodePorts(node);
    assert.ok(ports.inputs.length + ports.outputs.length > 0, `${k} exposes ports`);
  }
  const sp = createDefaultNode('subprogram', 50, 0, 0);
  const outKeys = getNodePorts(sp).outputs.map((p) => `${p.id}:${p.portType}`);
  assert.ok(outKeys.includes('math:MathSignal'));
  assert.ok(outKeys.includes('force:PhysicsForce'));
  assert.ok(outKeys.includes('body:PhysicsBody'));
});

test('Atomic Math DAG & 2D Physics Engine simulate gravity, Hooke spring, collisions & telemetry', () => {
  const g = clonePreset('physics_engine_studio');
  const eff = collectEffectivePhysicsAndAtoms(g);
  assert.ok(eff.mathConsts.length >= 2);
  assert.ok(eff.mathOps.length >= 6);
  assert.equal(eff.physicsForces.length, 2);
  assert.equal(eff.physicsBodies.length, 3);
  assert.equal(eff.physicsWorlds.length, 1);

  const env = evaluateFullEnv(g, computeInitialStateMap(g));
  const mathVals = evaluateMathGraph(g, env);
  const velVec = mathVals.get('mo_vel');
  assert.ok(velVec && velVec.isVec, 'LaunchVec2 produces a 2D vector');
  assert.ok(velVec.x > 200 && velVec.y < -100, `Expected launch vector (+x, -y), got (${velVec.x}, ${velVec.y})`);

  const sim = createPhysicsSimulation(eff.physicsWorlds[0], g, env);
  assert.equal(sim.bodies.length, 3);
  const startX = sim.bodies[0].x;
  for (let i = 0; i < 60; i++) stepPhysicsSimulation(sim, 0.016);
  assert.equal(sim.stepCount, 60);
  assert.notEqual(sim.bodies[0].x, startX, 'Projectile moves under simulation');
  assert.ok(sim.kineticEnergy >= 0 && sim.potentialEnergy >= 0);
});

test('Bottom-Up Atomic Primitives Lab collects all 9 cross-domain atomic kinds', () => {
  const g = clonePreset('atomic_primitives_showcase');
  const eff = collectEffectivePhysicsAndAtoms(g);
  assert.equal(eff.meshVertices3d.length, 1);
  assert.equal(eff.shaderOps3d.length, 1);
  assert.equal(eff.audioOscs.length, 1);
  assert.equal(eff.videoPixelOps.length, 1);
  assert.equal(eff.ribbonCommands.length, 1);
  assert.equal(eff.officeCells.length, 1);
  assert.equal(eff.officeRuns.length, 1);
  assert.equal(eff.formRules.length, 1);
  assert.equal(eff.uiAtoms.length, 1);
});

test('All 8 new bidirectional toSubGraph converters & Contextual Sub-Palettes work cleanly', () => {
  assert.ok(physicsWorldToSubGraph(createDefaultNode('physics_world', 1, 0, 0)).nodes.length >= 3);
  assert.ok(physicsForceToSubGraph(createDefaultNode('physics_force', 2, 0, 0)).nodes.length >= 3);
  assert.ok(physicsBodyToSubGraph(createDefaultNode('physics_body', 3, 0, 0)).nodes.length >= 3);
  assert.ok(model3DToSubGraph(createDefaultNode('model_3d', 4, 0, 0)).nodes.length >= 3);
  assert.ok(material3DToSubGraph(createDefaultNode('material_3d', 5, 0, 0)).nodes.length >= 2);
  assert.ok(audioDspToSubGraph(createDefaultNode('audio_dsp', 6, 0, 0)).nodes.length >= 2);
  assert.ok(videoDspToSubGraph(createDefaultNode('video_dsp', 7, 0, 0)).nodes.length >= 2);
  assert.ok(ribbonContainerToSubGraph(createDefaultNode('ribbon', 8, 0, 0)).nodes.length >= 2);

  assert.ok(Object.keys(CONTEXTUAL_SUB_PALETTES).length >= 30);
  assert.ok(getSubPaletteForKind('physics_force')?.recommendedKinds.includes('math_op'));
  assert.ok(getSubPaletteForKind('model_3d')?.recommendedKinds.includes('mesh_vertex_3d'));
  assert.ok(getSubPaletteForKind('office_sheet')?.recommendedKinds.includes('office_cell'));
  assert.ok(getSubPaletteForKind('form_section')?.recommendedKinds.includes('form_rule'));
});

test('Updated Preset (39), Solution (24), Project (14) & Item (44) Templates instantiate cleanly', () => {
  assert.equal(Object.keys(PRESETS).length, 39);
  assert.equal(SOLUTION_TEMPLATES.length, 24);
  assert.equal(PROJECT_TEMPLATES.length, 14);
  assert.equal(MODULE_TEMPLATES.length, 44);

  const sln = createSolutionFromTemplate('physics_and_atomic_studio', 'AcmePhysicsLab');
  assert.equal(sln.projects.length, 2);
  assert.equal(sln.projects.reduce((s, p) => s + p.modules.length, 0), 3);
});
