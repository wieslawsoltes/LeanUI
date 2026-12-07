import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ARBITRARY_LLVM_IR_SAMPLES,
  PRESETS,
  PRESET_LIST,
  VERIFIED_PEEPHOLE_RULES,
  applyInstCombinePass,
  auditLlvmConstantTime,
  auditLlvmSecurityAndWcet,
  auditLlvmWcetAndEbpf,
  bitPreciseRefines,
  convertGraphIrToLean,
  lowerSpecGraphToGraphIr,
  runLlvmIrPasses,
  validateLlvmPassRefinement
} from '../dist/index.js';

function hasLeanOnPath() {
  try {
    execFileSync('lean', ['--version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

test('Certified instcombine pass applies BitVec 64 peephole rules and passes Alive2 Translation Validation', () => {
  const sample = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'peephole_tv_showcase');
  assert.ok(sample, 'peephole_tv_showcase sample exists');

  const ic = applyInstCombinePass(sample.ir);
  assert.ok(ic.rewrites >= 4, `Expected >= 4 peephole rewrites, got ${ic.rewrites}`);
  assert.ok(ic.appliedRules.some((r) => r.ruleId === 'peephole_mul_two_shl'));
  assert.ok(ic.appliedRules.some((r) => r.ruleId === 'peephole_xor_self'));
  assert.ok(ic.appliedRules.some((r) => r.ruleId === 'peephole_select_same'));

  const pipe = runLlvmIrPasses(sample.ir, ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']);
  assert.ok(pipe.instructionDelta > 0);
  const tv = validateLlvmPassRefinement(sample.ir, pipe.outputIr, {
    moduleName: 'PeepholeShowcase',
    appliedRules: pipe.appliedPeepholeRules
  });
  assert.equal(tv.refined, true);
  assert.equal(tv.miscompilations.length, 0);
  assert.ok(tv.vectorsPassed === tv.vectorsTested && tv.vectorsTested >= 6);
  assert.match(tv.leanCode, /theorem tv_differential_refinement_sound/);
  assert.match(tv.leanCode, /theorem peephole_mul_two_shl/);
  assert.ok(!/\bby\s+sorry\b/m.test(tv.leanCode));
  assert.equal(VERIFIED_PEEPHOLE_RULES.length, 13);
});

test('Alive2 Translation Validation detects miscompilation and respects poison refinement lattice', () => {
  // Lattice checks: poison ⊑ val, val ⋢ poison, val(x) ⊑ val(x)
  assert.equal(bitPreciseRefines({ kind: 'poison', reason: 'nsw' }, { kind: 'val', bits: 42n }), true);
  assert.equal(bitPreciseRefines({ kind: 'val', bits: 42n }, { kind: 'poison', reason: 'ub' }), false);
  assert.equal(bitPreciseRefines({ kind: 'val', bits: 7n }, { kind: 'val', bits: 7n }), true);
  assert.equal(bitPreciseRefines({ kind: 'val', bits: 7n }, { kind: 'val', bits: 8n }), false);

  const srcIr = `define i64 @calc(i64 %x) {\nentry:\n  %r = add i64 %x, 1\n  ret i64 %r\n}`;
  const badTgtIr = `define i64 @calc(i64 %x) {\nentry:\n  %r = add i64 %x, 2\n  ret i64 %r\n}`;
  const tv = validateLlvmPassRefinement(srcIr, badTgtIr, { moduleName: 'BadOpt' });
  assert.equal(tv.refined, false);
  assert.ok(tv.miscompilations.length > 0);
  assert.match(tv.leanCode, /theorem tv_miscompilation_detected/);
});

test('Constant-Time Crypto verifier catches LLVM013/014/015 leaks and certifies branchless kernels', () => {
  const safeSample = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'const_time_hmac_cmp');
  assert.ok(safeSample);
  const safeRes = auditLlvmConstantTime(safeSample.ir, { moduleName: 'SafeCrypto' });
  assert.equal(safeRes.constantTimeSafe, true);
  assert.equal(safeRes.diagnostics.length, 0);
  assert.match(safeRes.leanCode, /theorem ir_constant_time_noninterference/);

  const leakyIr = `
define i64 @all_leaks(i64 %secret_key, ptr %tbl, i64 %pub) {
entry:
  %idx_ptr = getelementptr inbounds i64, ptr %tbl, i64 %secret_key
  %v = load i64, ptr %idx_ptr
  %q = sdiv i64 %pub, %secret_key
  %cmp = icmp eq i64 %secret_key, 0
  br i1 %cmp, label %a, label %b
a:
  ret i64 %v
b:
  ret i64 %q
}`;
  const leakRes = auditLlvmConstantTime(leakyIr, { moduleName: 'LeakyCrypto' });
  assert.equal(leakRes.constantTimeSafe, false);
  assert.ok(leakRes.diagnostics.some((d) => d.code === 'LLVM013'));
  assert.ok(leakRes.diagnostics.some((d) => d.code === 'LLVM014'));
  assert.ok(leakRes.diagnostics.some((d) => d.code === 'LLVM015'));
});

test('Embedded / eBPF WCET verifier enforces 512B stack ceiling (LLVM016), zero heap (LLVM017), and DAG WCET (LLVM018)', () => {
  const ebpfSample = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'ebpf_packet_filter');
  assert.ok(ebpfSample);
  const okRes = auditLlvmWcetAndEbpf(ebpfSample.ir, { moduleName: 'EbpfOk' });
  assert.equal(okRes.overallSafe, true);
  assert.ok(okRes.maxObservedStackBytes <= 512);
  assert.equal(okRes.totalHeapCalls, 0);
  assert.equal(okRes.cyclicFunctions.length, 0);

  const badEbpfIr = `
declare ptr @malloc(i64)
define i64 @bad_ebpf(i64 %n) {
entry:
  %big = alloca [128 x i64]
  %p = call ptr @malloc(i64 64)
  br label %loop
loop:
  %cond = icmp sgt i64 %n, 0
  br i1 %cond, label %loop, label %done
done:
  ret i64 0
}`;
  const badRes = auditLlvmWcetAndEbpf(badEbpfIr, { moduleName: 'BadEbpf', maxStackBytes: 512 });
  assert.equal(badRes.overallSafe, false);
  assert.ok(badRes.diagnostics.some((d) => d.code === 'LLVM016'));
  assert.ok(badRes.diagnostics.some((d) => d.code === 'LLVM017'));
  assert.ok(badRes.diagnostics.some((d) => d.code === 'LLVM018'));
});

test('GraphIR v2 verifies pure/effect barrier isolation and all 3 new SOTA presets', () => {
  assert.equal(PRESET_LIST.length, 64);
  for (const key of [
    'llvm_alive2_translation_validation_lab',
    'llvm_constant_time_crypto_lab',
    'llvm_ebpf_wcet_embedded_verifier'
  ]) {
    const preset = PRESETS[key];
    assert.ok(preset, `Preset ${key} must exist`);
    const gir = lowerSpecGraphToGraphIr(preset);
    assert.equal(gir.allValid, true, `GraphIR for ${key} must be valid`);
    assert.ok(gir.checks.some((c) => c.id === 'graph_effect_isolation_safe' && c.ok));
    assert.ok(gir.stats.estimatedStackBytes > 0);
    assert.ok(gir.stats.estimatedWcetCycles > 0);
    const leanRes = convertGraphIrToLean(gir);
    assert.match(leanRes.leanCode, /theorem graph_effect_isolation_safe/);
    assert.match(leanRes.leanCode, /theorem graph_ir_well_formed/);
  }
});

test('Real Lean 4 kernel proves generated TV, Constant-Time, WCET & GraphIR modules (when lean is installed)', (t) => {
  if (!hasLeanOnPath()) {
    t.skip('lean binary not found on PATH');
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'leanui-sota-test-'));
  try {
    const sample = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === 'peephole_tv_showcase');
    const pipe = runLlvmIrPasses(sample.ir, ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']);
    const tv = validateLlvmPassRefinement(sample.ir, pipe.outputIr, { moduleName: 'KernelTv', appliedRules: pipe.appliedPeepholeRules });
    const sec = auditLlvmSecurityAndWcet(pipe.outputIr, { moduleName: 'KernelSec' });
    const gir = convertGraphIrToLean(PRESETS.llvm_alive2_translation_validation_lab);

    for (const [fname, code] of [
      ['tv.lean', tv.leanCode],
      ['sec.lean', sec.leanCode],
      ['gir.lean', gir.leanCode]
    ]) {
      const fpath = path.join(tmp, fname);
      fs.writeFileSync(fpath, code);
      execFileSync('lean', [fpath], { stdio: 'pipe' });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
