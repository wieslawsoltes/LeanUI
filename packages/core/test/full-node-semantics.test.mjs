import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_NODE_KINDS,
  NODE_FEATURE_CATALOG,
  PRESETS,
  TIER0_ATOMIC_NODE_KINDS,
  auditGraphFeatureCoverage,
  createDefaultNode,
  evaluateAtomicRuntime,
  extractFullGraphSemantics
} from '../dist/index.js';

test('NODE_FEATURE_CATALOG exhaustively covers all 246 NodeKinds across 17 domains', () => {
  assert.equal(ALL_NODE_KINDS.length, 246);
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 82);

  const nodes = ALL_NODE_KINDS.map((kind, i) => createDefaultNode(kind, i + 1, (i % 10) * 260, Math.floor(i / 10) * 160));
  const megaGraph = { title: 'All246NodesMegaSpec', nodes, edges: [] };

  const audit = auditGraphFeatureCoverage(megaGraph);
  assert.equal(audit.totalNodes, 246);
  assert.equal(audit.coveredNodes, 246);
  assert.equal(audit.uncoveredKinds.length, 0);
  assert.equal(audit.coveragePct, 100);
  assert.equal(audit.atomicCount, 82);
  assert.equal(audit.complexCount, 164);
  assert.equal(audit.activeDomains.length, 17);

  const sem = extractFullGraphSemantics(megaGraph);
  assert.ok(sem.mathNodes.length >= 2);
  assert.ok(sem.fsms.length >= 2);
  assert.ok(sem.validators.length >= 2);
  assert.ok(sem.collections.length >= 1);
  assert.ok(sem.leanDecls.length >= 5);
  assert.ok(sem.domain.entities.length >= 1);
  assert.ok(sem.domain.services.length >= 1);
  assert.ok(sem.data.schemas.length >= 1);
  assert.ok(sem.styleDesign.tokens.length >= 4);
  assert.ok(sem.graphicsPhysics.shapes2d.length >= 2);
  assert.ok(sem.graphicsPhysics.physicsBodies.length >= 1);
  assert.ok(sem.richText.sections.length >= 1);
  assert.ok(sem.mediaDsp.audioNodes.length >= 2);
  assert.ok(sem.office.ribbonCommands.length >= 2);
  assert.ok(sem.dcs.pids.length >= 1);
  assert.ok(sem.shaders.stages.length >= 3);
  assert.ok(sem.matrixDynSys.matrices.length >= 1);
  assert.ok(sem.matrixDynSys.odeModels.length >= 1);
  assert.equal(sem.osHardware.hasOsHardware, true);
});

test('evaluateAtomicRuntime executes atomic math DAGs, FSMs, validators, DCS PIDs and design tokens', () => {
  const c1 = Object.assign(createDefaultNode('math_const', 1, 0, 0), { id: 'c1', name: 'baseA', value: 12 });
  const c2 = Object.assign(createDefaultNode('math_const', 2, 0, 100), { id: 'c2', name: 'baseB', value: 8 });
  const op = Object.assign(createDefaultNode('math_op', 3, 240, 40), { id: 'op1', name: 'sumAB', op: 'mul' });
  const fsm = createDefaultNode('state_machine', 4, 0, 220);
  const pid = Object.assign(createDefaultNode('dcs_pid_controller', 5, 0, 340), { id: 'pid1', name: 'pressurePid', kp: 2, ki: 0.5, kd: 0, setpoint: 80 });
  const tag = Object.assign(createDefaultNode('dcs_tag_atom', 6, 0, 420), { id: 't1', name: 'pvPressure', initialValue: 60 });
  const tok = Object.assign(createDefaultNode('design_variable_atom', 7, 0, 500), { id: 'v1', name: 'brandPrimary', value: '#2563eb' });

  const graph = {
    title: 'AtomicEvalTest',
    nodes: [c1, c2, op, fsm, pid, tag, tok],
    edges: [
      { id: 'e1', fromNode: 'c1', fromPort: 'out', toNode: 'op1', toPort: 'a' },
      { id: 'e2', fromNode: 'c2', fromPort: 'out', toNode: 'op1', toPort: 'b' }
    ]
  };

  const rt = evaluateAtomicRuntime(graph);
  assert.equal(rt.mathOutputs.baseA, 12);
  assert.equal(rt.mathOutputs.baseB, 8);
  assert.equal(rt.mathOutputs.sumAB, 96);
  assert.ok(Object.keys(rt.fsmStates).length >= 1);
  assert.ok(rt.pidOutputs.pressurePid > 0);
  assert.equal(Object.values(rt.resolvedTokens).includes('#2563eb'), true);
});

test('All 50 built-in presets achieve 100% node feature coverage', () => {
  const keys = Object.keys(PRESETS);
  assert.equal(keys.length, 57);
  for (const key of keys) {
    const audit = auditGraphFeatureCoverage(PRESETS[key]);
    assert.equal(audit.coveragePct, 100, `Preset ${key} has uncovered kinds: ${audit.uncoveredKinds.join(', ')}`);
    assert.equal(audit.uncoveredKinds.length, 0);
  }
});
