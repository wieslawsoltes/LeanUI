import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTestingExampleForPreset,
  clonePreset,
  executeAndProveSampleTestingExample,
  parseAndAnalyzeLlvmIr,
  renderLlvmCfgAscii,
  renderLlvmCfgSvg,
  runLlvmIrPasses
} from '../dist/index.js';
import { verifyGraph } from '../../verifier/dist/index.js';

test('LLVM IR SSA/CFG analyzer validates valid IR and catches LLVM001-LLVM005 structural errors', () => {
  const brokenIr = `
define dso_local i64 @broken_fn(i64 %x) {
entry:
  %a = add i64 %x, 1
  %a = add i64 %x, 2
  %dead = mul i64 %x, 3
  br label %nonexistent
orphan:
  %u = add i64 2, 3
}
`;
  const analysis = parseAndAnalyzeLlvmIr(brokenIr);
  assert.equal(analysis.metrics.isValid, false);
  const codes = new Set(analysis.diagnostics.map((d) => d.code));
  assert.ok(codes.has('LLVM001'), 'Should detect missing terminator in orphan block');
  assert.ok(codes.has('LLVM002'), 'Should detect duplicate SSA register %a');
  assert.ok(codes.has('LLVM003'), 'Should detect missing branch target %nonexistent');
  assert.ok(codes.has('LLVM004'), 'Should detect unreachable orphan block');
  assert.ok(codes.has('LLVM005'), 'Should detect dead SSA register %dead');
});

test('LLVM IR optimization pass pipeline (mem2reg, constprop, dce, simplifycfg) reduces IR cleanly', () => {
  const unoptIr = `
define dso_local i64 @fold_demo() {
entry:
  %slot = alloca i64, align 8
  store i64 7, ptr %slot, align 8
  %v = load i64, ptr %slot, align 8
  %c1 = add i64 10, 20
  %unused = mul i64 %c1, 99
  %res = add i64 %v, %c1
  ret i64 %res
}
`;
  const pipe = runLlvmIrPasses(unoptIr, ['verify', 'mem2reg', 'constprop', 'dce', 'simplifycfg']);
  assert.equal(pipe.analysis.metrics.isValid, true);
  assert.ok(pipe.instructionDelta >= 4, `Expected >= 4 ops eliminated, got ${pipe.instructionDelta}`);
  assert.ok(pipe.outputIr.includes('ret i64 37'), `Expected folded return 37, got:\n${pipe.outputIr}`);

  const svg = renderLlvmCfgSvg(pipe.analysis, '@fold_demo', 'dark');
  assert.ok(svg.includes('<svg') && svg.includes('@fold_demo'));
  const ascii = renderLlvmCfgAscii(pipe.analysis);
  assert.ok(ascii.includes('Function @fold_demo'));
});

test('Both flagship LLVM IR sample presets pass verifier with 0 errors and prove all Lean 4 obligations', () => {
  for (const key of ['llvm_ir_compiler_workbench', 'llvm_ir_wasm_native_kernel']) {
    const g = clonePreset(key);
    const v = verifyGraph(g);
    const errors = v.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errors.length, 0, `${key} verifier errors: ${errors.map((e) => e.message).join('; ')}`);

    const ex = buildTestingExampleForPreset(key);
    const exec = executeAndProveSampleTestingExample(ex);
    assert.equal(exec.headlessResult.failedScenarios, 0);
    assert.ok(exec.leanProofReport.allProved);
  }
});
