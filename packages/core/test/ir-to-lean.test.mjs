import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARBITRARY_LLVM_IR_SAMPLES,
  GRAPH_IR_SELF_VERIFIER_PRESET,
  IR_TO_LEAN_OWNERSHIP_VERIFIER_PRESET,
  PRESETS,
  clonePreset,
  convertGraphIrToLean,
  convertLlvmIrToLean,
  liftLlvmIrToSpecGraph,
  lowerSpecGraphToGraphIr
} from '../dist/index.js';

test('lowerSpecGraphToGraphIr & convertGraphIrToLean verify valid graphs and detect cycles/dangling edges', () => {
  const validGraph = clonePreset('graph_ir_self_verifier');
  const gir = lowerSpecGraphToGraphIr(validGraph);
  assert.equal(gir.allValid, true);
  assert.ok(gir.stats.nodeCount >= 18);
  assert.ok(gir.stats.maxTopoRank >= 2, `Expected multi-stage DAG rank >= 2, got ${gir.stats.maxTopoRank}`);
  assert.ok(gir.allocLedger.length >= 3);

  const proof = convertGraphIrToLean(gir);
  assert.ok(proof.leanCode.includes('theorem graph_nodes_unique_ids : nodesUniqueIds graphIr = true := by decide'));
  assert.ok(proof.leanCode.includes('theorem graph_dataflow_acyclic : dataflowAcyclicByRank graphIr = true := by decide'));
  assert.ok(proof.leanCode.includes('theorem graph_ir_well_formed : graphIrWellFormed graphIr = true := by decide'));
  assert.ok(!/\bby\s+sorry\b/m.test(proof.leanCode) && !/^\s*sorry\b/m.test(proof.leanCode));

  // Inject a pure dataflow cycle and dangling edge -> GraphIR must catch both!
  const broken = clonePreset('graph_ir_self_verifier');
  broken.edges.push(
    { id: 'bad_cycle', fromNode: 'gir_cmp_proofs', fromPort: 'out', toNode: 'gir_cmp_ssa', toPort: 'in' },
    { id: 'bad_dangle', fromNode: 'nonexistent_node', fromPort: 'out', toNode: 'gir_cmp_ssa', toPort: 'in' }
  );
  const brokenGir = lowerSpecGraphToGraphIr(broken);
  assert.equal(brokenGir.allValid, false);
  assert.equal(brokenGir.checks.find((c) => c.id === 'graph_dataflow_acyclic')?.ok, false);
  assert.equal(brokenGir.checks.find((c) => c.id === 'graph_edges_endpoints_exist')?.ok, false);
});

test('convertLlvmIrToLean verifies safe arbitrary LLVM IR and catches UAF, Double-Free, Leaks & Div0', () => {
  assert.ok(ARBITRARY_LLVM_IR_SAMPLES.length >= 5);

  const safe = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'safe_heap_ownership');
  assert.ok(safe);
  const safeRes = convertLlvmIrToLean(safe.ir, { moduleName: safe.id });
  assert.equal(safeRes.ownership.memorySafe, true);
  assert.equal(safeRes.ownership.overallSafe, true);
  assert.ok(safeRes.leanCode.includes('theorem ir_memory_ownership_safe : ownershipLedgerSafe allocLedger = true := by decide'));
  assert.ok(safeRes.leanCode.includes('theorem ir_exec_compute_owned_sum_safe'));

  const uaf = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'uaf_bug_demo');
  assert.ok(uaf);
  const uafRes = convertLlvmIrToLean(uaf.ir, { moduleName: uaf.id });
  assert.equal(uafRes.ownership.memorySafe, false);
  assert.equal(uafRes.ownership.uafCount, 1);
  assert.ok(uafRes.ownership.diagnostics.some((d) => d.code === 'LLVM008'));
  assert.ok(uafRes.leanCode.includes('theorem ir_memory_ownership_violation_detected'));

  const df = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'double_free_demo');
  assert.ok(df);
  const dfRes = convertLlvmIrToLean(df.ir, { moduleName: df.id });
  assert.equal(dfRes.ownership.memorySafe, false);
  assert.equal(dfRes.ownership.doubleFreeCount, 1);
  assert.ok(dfRes.ownership.diagnostics.some((d) => d.code === 'LLVM009'));

  // Test heap memory leak (LLVM010) & division-by-zero hazard (LLVM012)
  const leakyIr = `
declare ptr @malloc(i64)
define i64 @leak_and_div0(i64 %x) {
entry:
  %buf = call ptr @malloc(i64 32)
  store i64 %x, ptr %buf
  %bad = sdiv i64 %x, 0
  ret i64 %bad
}`;
  const leakyRes = convertLlvmIrToLean(leakyIr, { moduleName: 'LeakyProgram' });
  assert.equal(leakyRes.ownership.leakCount, 1);
  assert.equal(leakyRes.ownership.hazardCount, 1);
  assert.ok(leakyRes.ownership.diagnostics.some((d) => d.code === 'LLVM010'));
  assert.ok(leakyRes.ownership.diagnostics.some((d) => d.code === 'LLVM012'));
});

test('liftLlvmIrToSpecGraph lifts external LLVM IR and new showcase presets are registered', () => {
  assert.ok(PRESETS.ir_to_lean_ownership_verifier);
  assert.ok(PRESETS.graph_ir_self_verifier);
  assert.equal(IR_TO_LEAN_OWNERSHIP_VERIFIER_PRESET.key, 'ir_to_lean_ownership_verifier');
  assert.equal(GRAPH_IR_SELF_VERIFIER_PRESET.key, 'graph_ir_self_verifier');

  const safe = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'osprey_escrow_kernel');
  const lifted = liftLlvmIrToSpecGraph(safe.ir, 'EscrowKernel');
  assert.equal(lifted.title, 'EscrowKernel');
  assert.ok(lifted.nodes.length >= 6);
  const liftedGir = lowerSpecGraphToGraphIr(lifted);
  assert.equal(liftedGir.allValid, true);
});
