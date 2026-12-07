import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESETS,
  PRESET_LIST,
  SOLUTION_TEMPLATES,
  buildTestingExampleForPreset,
  buildTestingExampleForSolutionTemplate,
  clonePreset,
  executeAndProveSampleTestingExample,
  listAllSampleTestingExamples,
  verifyTestSuiteWithLeanProofs
} from '../dist/index.js';
import { verifyGraph } from '../../verifier/dist/index.js';

const NEW_TESTING_PRESETS = [
  'e2e_ecommerce_checkout_testing',
  'e2e_auth_rbac_security_testing',
  'appium_mobile_banking_testing',
  'visual_diff_design_system_testing',
  'lean_proof_driven_testing_lab'
];

test('5 new flagship Testing, Universal E2E & Lean 4 Proof presets pass verifier with 0 errors', () => {
  assert.equal(PRESET_LIST.length, 64);
  assert.equal(SOLUTION_TEMPLATES.length, 41);

  for (const key of NEW_TESTING_PRESETS) {
    const graph = clonePreset(key);
    assert.ok(graph, `Preset ${key} must exist`);
    const v = verifyGraph(graph);
    const errors = v.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errors.length, 0, `Preset ${key} verifier errors: ${errors.map((e) => e.message).join('; ')}`);
  }
});

test('Lean 4 Proof Verification proves all obligations for flagship testing presets and detects refuted invariants', () => {
  for (const key of NEW_TESTING_PRESETS) {
    const ex = buildTestingExampleForPreset(key);
    const exec = executeAndProveSampleTestingExample(ex);
    assert.equal(exec.headlessResult.failedScenarios, 0, `${key} headless testing example should have 0 failures`);
    assert.ok(exec.leanProofReport.allProved, `${key} Lean 4 proof obligations should all be proved`);
    assert.ok(exec.leanProofReport.totalCount >= 3);
    assert.ok(exec.leanProofReport.leanCode.includes('theorem init_satisfies_invariants'));
    assert.ok(exec.leanProofReport.leanCode.includes('theorem step_preserves_invariants'));
    assert.ok(exec.leanProofReport.leanCode.includes('theorem trace_preserves_invariants'));
  }

  // Negative test: intentionally break an invariant in counter and confirm counterexample detection
  const broken = clonePreset('counter');
  const inv = broken.nodes.find((n) => n.kind === 'invariant');
  inv.expr = 'count > 999';
  const ex = buildTestingExampleForPreset('counter');
  const proof = verifyTestSuiteWithLeanProofs(broken, ex.suite);
  assert.equal(proof.allProved, false);
  assert.ok(proof.failedCount >= 1);
});

test('Universal Sample Testing Examples Registry covers 100% of all 55 presets AND all 39 solution templates (94 total)', () => {
  const all = listAllSampleTestingExamples();
  assert.equal(all.presets.length, 64);
  assert.equal(all.solutions.length, 41);
  assert.equal(all.totalCount, 105);

  for (const p of all.presets) {
    assert.ok(p.suite.scenarios.length >= 2, `Preset example ${p.key} should have scenarios`);
    assert.ok(p.recommendedDrivers.length >= 3, `Preset example ${p.key} should list recommended drivers`);
    assert.ok(p.leanProofFocus.length > 10);
  }

  for (const s of all.solutions) {
    assert.ok(s.suite.scenarios.length >= 2, `Solution example ${s.key} should have scenarios`);
    assert.ok(s.recommendedDrivers.length >= 3);
  }

  // Execute & prove representative solutions including our 5 new Testing & E2E solution templates
  const newSlnIds = [
    'universal_e2e_ecommerce_testing_suite',
    'universal_e2e_auth_rbac_security_suite',
    'appium_mobile_banking_e2e_suite',
    'visual_diff_design_system_qa_suite',
    'lean_proof_driven_testing_workbench_suite'
  ];
  for (const id of newSlnIds) {
    const ex = buildTestingExampleForSolutionTemplate(id);
    const exec = executeAndProveSampleTestingExample(ex);
    assert.equal(exec.headlessResult.failedScenarios, 0, `Solution ${id} should pass headlessly`);
    assert.ok(exec.leanProofReport.allProved, `Solution ${id} should prove all Lean 4 obligations`);
  }
});
