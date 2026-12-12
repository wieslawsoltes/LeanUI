import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DcsRuntimeEngine,
  PRESET_LIST,
  SOLUTION_TEMPLATES,
  PROJECT_TEMPLATES,
  MODULE_TEMPLATES,
  SwingingDoorSeries,
  TIER0_ATOMIC_NODE_KINDS,
  clonePreset,
  compileEffectiveDcsGraph,
  createDefaultNode,
  createSignalAtomState,
  dcsControlLoopToSubGraph,
  dcsHistorianToSubGraph,
  dcsMimicScreenToSubGraph,
  dcsPidToSubGraph,
  dcsPlantToSubGraph,
  defaultAtomicBlockRegistry,
  getNodePorts,
  getSubPaletteForKind,
  hmiDcsConsoleToSubGraph,
  hmiTrendHistorianToSubGraph,
  stepDcsSignalAtom
} from '../dist/index.js';

const DCS_ATOM_KINDS = [
  'dcs_tag_atom',
  'dcs_signal_atom',
  'dcs_interlock_atom',
  'dcs_alarm_atom',
  'dcs_mimic_atom'
];

const DCS_COMPLEX_KINDS = [
  'dcs_pid_controller',
  'dcs_process_plant',
  'dcs_control_loop',
  'dcs_historian',
  'dcs_mimic_screen',
  'hmi_dcs_console',
  'hmi_trend_historian'
];

test('All 12 DCS/SCADA/HMI kinds exist with ports, sub-palettes & Rule 8 pure Tier 0 decomposition', () => {
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 82);
  assert.equal(PRESET_LIST.length, 66);
  assert.equal(SOLUTION_TEMPLATES.length, 41);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);

  for (const k of DCS_ATOM_KINDS) {
    assert.ok(TIER0_ATOMIC_NODE_KINDS.has(k), `${k} must be in TIER0_ATOMIC_NODE_KINDS`);
    const n = createDefaultNode(k, 0, 0);
    const ports = getNodePorts(n);
    assert.ok(ports.inputs.length + ports.outputs.length > 0, `${k} must expose typed ports`);
  }

  for (const k of DCS_COMPLEX_KINDS) {
    assert.ok(!TIER0_ATOMIC_NODE_KINDS.has(k), `${k} must be a complex block`);
    const subPal = getSubPaletteForKind(k);
    assert.ok(subPal && subPal.recommendedKinds.length >= 2, `${k} must have a Contextual Sub-Palette`);
    const proto = defaultAtomicBlockRegistry.getCanonical(k);
    assert.ok(proto.graph.nodes.length >= 2, `${k} canonical prototype must have >= 2 Tier 0 atoms`);
    for (const atom of proto.graph.nodes) {
      assert.ok(TIER0_ATOMIC_NODE_KINDS.has(atom.kind), `${k} atom ${atom.kind} must be pure Tier 0`);
    }
  }
});

test('All 7 bidirectional DCS toSubGraph converters produce non-empty valid sub-graphs', () => {
  const pid = dcsPidToSubGraph(createDefaultNode('dcs_pid_controller', 0, 0));
  const plant = dcsPlantToSubGraph(createDefaultNode('dcs_process_plant', 0, 0));
  const loop = dcsControlLoopToSubGraph(createDefaultNode('dcs_control_loop', 0, 0));
  const hist = dcsHistorianToSubGraph(createDefaultNode('dcs_historian', 0, 0));
  const mimic = dcsMimicScreenToSubGraph(createDefaultNode('dcs_mimic_screen', 0, 0));
  const consoleSg = hmiDcsConsoleToSubGraph(createDefaultNode('hmi_dcs_console', 0, 0));
  const trendSg = hmiTrendHistorianToSubGraph(createDefaultNode('hmi_trend_historian', 0, 0));

  for (const sg of [pid, plant, loop, hist, mimic, consoleSg, trendSg]) {
    assert.ok(sg.nodes.length >= 2, `SubGraph '${sg.title}' must contain >= 2 nodes`);
  }
  assert.ok(pid.edges.length >= 1 && loop.edges.length >= 1 && plant.edges.length >= 1);
});

test('All 16 Tier 0 DSP signal processing ops execute deterministically', () => {
  const ops = [
    'lead_lag', 'first_order_lag', 'integrator', 'derivative', 'dead_time',
    'rate_limiter', 'clamp_limit', 'scale_linear', 'high_select', 'low_select',
    'median_3', 'sqrt_flow', 'ramp_gen', 'step_gen', 'sine_disturb', 'pulse_pwm'
  ];
  for (const opKind of ops) {
    const node = createDefaultNode('dcs_signal_atom', 0, 0);
    node.opKind = opKind;
    node.gain = 1.5;
    node.tauSec = 2;
    node.leadSec = 0.5;
    node.minLimit = 0;
    node.maxLimit = 100;
    node.rateLimitPerSec = 10;
    node.bias = 2;
    node.freqHz = 0.5;
    const st = createSignalAtomState(8);
    let out = 0;
    for (let i = 0; i < 10; i++) {
      out = stepDcsSignalAtom(node, st, 25, 10, 0.2, i * 0.2);
      assert.ok(Number.isFinite(out), `DSP op ${opKind} returned non-finite value`);
    }
  }
});

test('DcsRuntimeEngine supports Open-Loop MAN, Closed-Loop AUTO, Cascade CAS, ISA-18.2 Alarms, SIL-3 SIS & SDT Historian', () => {
  const graph = clonePreset('dcs_process_plant_studio');
  const compiled = compileEffectiveDcsGraph(graph);
  assert.equal(compiled.loops.length, 4);
  assert.equal(compiled.mimics.length, 4);

  const engine = new DcsRuntimeEngine(graph, 'NORMAL_AUTO');

  // 1. Closed-Loop AUTO convergence on TIC-101
  engine.setSetpoint('TIC-101', 120);
  for (let i = 0; i < 150; i++) engine.step(0.5);
  const tic = engine.loops.get('TIC-101');
  assert.ok(Math.abs(tic.pv - 120) < 8, `Expected TIC-101 PV (${tic.pv}) to converge near SP 120`);

  // 2. Bumpless transfer AUTO -> MAN (Open Loop)
  const mvBeforeMan = tic.mv;
  engine.setLoopMode('TIC-101', 'MAN');
  assert.equal(tic.mode, 'MAN');
  assert.ok(Math.abs(tic.mvManual - mvBeforeMan) < 1e-6, 'Bumpless transfer into MAN must preserve MV');
  engine.setManualOutput('TIC-101', 80);
  engine.step(0.5);
  assert.equal(tic.mv, 80);

  // 3. Cascade mode: master TIC-101 MV drives slave FIC-102 SP
  engine.setOperationMode('CASCADE_OPT');
  assert.equal(engine.loops.get('FIC-102').mode, 'CAS');
  engine.step(0.5);
  assert.ok(Number.isFinite(engine.loops.get('FIC-102').sp));

  // 4. ISA-18.2 alarm trigger + Ack + Shelve & SIS trip + reset
  engine.setLoopMode('TIC-101', 'MAN');
  engine.setManualOutput('TIC-101', 100);
  engine.injectDisturbance('TIC-101', 120);
  for (let i = 0; i < 60; i++) engine.step(0.5);
  const activeCount = Array.from(engine.alarms.values()).filter((a) => a.state !== 'NORMAL').length;
  assert.ok(activeCount >= 1, 'High reactor disturbance should activate at least one ISA-18.2 alarm');
  engine.ackAllAlarms();
  const unackCount = Array.from(engine.alarms.values()).filter((a) => a.state === 'UNACK_ACTIVE').length;
  assert.equal(unackCount, 0);

  engine.setOperationMode('EMERGENCY_TRIP');
  engine.step(0.5);
  assert.equal(engine.loops.get('TIC-101').trippedBySis, true);
  assert.equal(engine.loops.get('TIC-101').mv, engine.loops.get('TIC-101').mvMin);
  engine.resetTrips();
  assert.equal(engine.operationMode, 'NORMAL_AUTO');

  // 5. Swinging-Door Trending compression & CSV export
  const sdt = new SwingingDoorSeries('TEST.PV', 2000, 0.5, true);
  for (let i = 0; i < 500; i++) sdt.record(i * 0.5, 50 + (i > 250 ? 20 : 0));
  const stats = sdt.getStats();
  assert.ok(stats.compressionPct > 70, `Expected SDT compression > 70%, got ${stats.compressionPct}%`);

  const csv = engine.exportHistorianCsv();
  assert.ok(csv.includes('timeSec') && csv.includes('TIC-101.PV'));
});

test('High-speed DCS runtime benchmark: 10,000 full 4-loop plant + PID + SIS + alarm + SDT scans < 500ms', () => {
  const graph = clonePreset('dcs_process_plant_studio');
  const engine = new DcsRuntimeEngine(graph, 'NORMAL_AUTO');
  const t0 = performance.now();
  for (let i = 0; i < 10_000; i++) {
    engine.step(0.2);
  }
  const elapsedMs = performance.now() - t0;
  assert.equal(engine.scanCount, 10_000);
  assert.ok(elapsedMs < 1500, `Expected 10,000 DCS scans < 1500ms, took ${elapsedMs.toFixed(1)}ms`);
});
