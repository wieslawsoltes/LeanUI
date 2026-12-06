import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TIER0_ATOMIC_NODE_KINDS,
  autoGenerateTestsForModule,
  autoGenerateTestsForSolution,
  captureBaselineSnapshot,
  clonePreset,
  computeInitialStateMap,
  createDefaultNode,
  createDefaultSolution,
  decomposeComplexNodeToAtomicGraph,
  diffLogicTrees,
  diffUiTrees,
  diffVisualRasters,
  exportTestReportToHtml,
  exportTestReportToJUnitXml,
  exportTestReportToMarkdown,
  exportTestReportToSarif,
  getNodePorts,
  runTestSuite,
  specGraphToTestSuite,
  testSuiteToSpecGraph
} from '../dist/index.js';

const ATOMIC_TEST_KINDS = [
  'test_locator_atom',
  'test_action_atom',
  'test_assert_atom',
  'test_snapshot_atom',
  'test_fixture_atom',
  'test_driver_atom'
];

const COMPOSITE_TEST_KINDS = [
  'test_scenario',
  'test_suite',
  'test_e2e_flow',
  'test_visual_oracle',
  'test_fuzz_explorer',
  'test_workbench_view'
];

test('All 12 Testing NodeKinds obey Rule 8 stratification with valid ports and atomic decomposition', () => {
  for (const kind of ATOMIC_TEST_KINDS) {
    assert.equal(TIER0_ATOMIC_NODE_KINDS.has(kind), true, `${kind} must be Tier 0 Atomic`);
    const node = createDefaultNode(kind, 1, 100, 100);
    const ports = getNodePorts(node);
    assert.ok(ports.outputs.length >= 1, `${kind} should expose outputs`);
  }

  for (const kind of COMPOSITE_TEST_KINDS) {
    assert.equal(TIER0_ATOMIC_NODE_KINDS.has(kind), false, `${kind} must be Tier 1/2 Complex`);
    const node = createDefaultNode(kind, 1, 100, 100);
    const decomp = decomposeComplexNodeToAtomicGraph(node);
    assert.ok(decomp.nodes.length >= 6, `${kind} should decompose into >= 6 atomic nodes`);
    for (const atom of decomp.nodes) {
      assert.equal(TIER0_ATOMIC_NODE_KINDS.has(atom.kind), true, `${kind} decomposed into non-atomic ${atom.kind}`);
    }
  }
});

test('Deterministic Visual Raster Diff, UI Visual Tree Diff & Logic Tree Diff detect regressions accurately', () => {
  const g = clonePreset('counter');
  const s0 = computeInitialStateMap(g);
  const s1 = { ...s0, count: 5 };

  const base = captureBaselineSnapshot(g, s0, { key: 'counter_v1', viewportPreset: 'desktop', theme: 'dark' });
  const same = captureBaselineSnapshot(g, s0, { key: 'counter_v1', viewportPreset: 'desktop', theme: 'dark' });
  const changed = captureBaselineSnapshot(g, s1, { key: 'counter_v1', viewportPreset: 'desktop', theme: 'dark' });

  const sameDiff = diffVisualRasters(base, same, 0.5);
  assert.equal(sameDiff.passed, true);
  assert.equal(sameDiff.diffPixels, 0);
  assert.equal(sameDiff.diffPercent, 0);

  const changedDiff = diffVisualRasters(base, changed, 0.0);
  assert.ok(changedDiff.diffPixels > 0, 'Changing counter text should change deterministic raster pixels');
  assert.ok(changedDiff.diffHeatmapSvg.includes('<svg'));

  const uiDiffs = diffUiTrees(base.uiTree, changed.uiTree);
  assert.ok(uiDiffs.some((d) => d.changeKind === 'text_changed'), 'UI visual tree diff should detect bound text change');

  const logicDiffs = diffLogicTrees(base.logicTree, changed.logicTree);
  assert.ok(logicDiffs.some((d) => d.changeKind === 'state_changed' && d.name === 'count'), 'Logic tree diff should detect state change');
});

test('Auto-generation, Test-Graph round-trip, full suite execution & JUnit/SARIF/HTML/MD reporting work end-to-end', () => {
  const sln = createDefaultSolution();
  const fullSuite = autoGenerateTestsForSolution(sln);
  assert.ok(fullSuite.scenarios.length >= 6);
  assert.ok(fullSuite.scenarios.some((s) => s.mode === 'e2e'));
  assert.ok(fullSuite.scenarios.some((s) => s.mode === 'property_fuzz'));
  assert.ok(fullSuite.scenarios.some((s) => s.mode === 'visual_diff'));

  const g = clonePreset('counter');
  const modScns = autoGenerateTestsForModule(g, { moduleName: 'BoundedCounter' });
  const modSuite = {
    id: 'suite_counter',
    name: 'BoundedCounter Suite',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    scenarios: modScns
  };

  // Bidirectional Suite <-> Atomic Testing SpecGraph round-trip
  const testGraph = testSuiteToSpecGraph(modSuite);
  assert.ok(testGraph.nodes.some((n) => n.kind === 'test_suite'));
  assert.ok(testGraph.nodes.some((n) => n.kind === 'test_scenario'));
  assert.ok(testGraph.nodes.some((n) => n.kind === 'test_visual_oracle'));
  const roundTripped = specGraphToTestSuite(testGraph);
  assert.ok(roundTripped.scenarios.length >= modScns.length);

  // Execute suite & verify coverage + reports
  const report = runTestSuite(modSuite, { solution: sln, activeGraph: g });
  assert.equal(report.failedScenarios, 0);
  assert.equal(report.passRatePct, 100);
  assert.ok(report.coverage.overallPct >= 80);

  const junit = exportTestReportToJUnitXml(report);
  assert.match(junit, /<testsuites/);
  assert.match(junit, /<testcase/);

  const sarif = JSON.parse(exportTestReportToSarif(report));
  assert.equal(sarif.version, '2.1.0');

  const html = exportTestReportToHtml(report);
  assert.match(html, /LeanUI Automated Test Report/);

  const md = exportTestReportToMarkdown(report);
  assert.match(md, /Overall \*\*/);
});
