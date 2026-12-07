import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  clonePreset,
  createDefaultSolution,
  parseAndAnalyzeLlvmIr,
  runLlvmIrPasses
} from '../../core/dist/index.js';
import {
  defaultCodegenRegistry,
  generateTestProjectForTarget,
  highlightLlvmIrLine
} from '../dist/index.js';

function hasClang() {
  try {
    execFileSync('clang', ['--version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

test('Target #45 llvm_ir generates valid SSA LLVM IR, project, solution, ZIP, highlighting & aligned testing project', () => {
  const plugin = defaultCodegenRegistry.require('llvm_ir');
  assert.equal(plugin.id, 'llvm_ir');
  assert.equal(plugin.fileExtension, '.ll');

  const graph = clonePreset('llvm_ir_compiler_workbench');
  const ir = defaultCodegenRegistry.generateSingle('llvm_ir', graph);
  assert.ok(ir.includes('source_filename ='));
  assert.ok(ir.includes('%struct.LlvmIrCompilerWorkbenchState = type'));
  assert.ok(ir.includes('define dso_local void @LlvmIrCompilerWorkbench_init'));
  assert.ok(ir.includes('define dso_local i1 @LlvmIrCompilerWorkbench_check_invariants'));
  assert.ok(ir.includes('define dso_local i1 @LlvmIrCompilerWorkbench_dispatch'));

  const analysis = parseAndAnalyzeLlvmIr(ir);
  assert.equal(analysis.metrics.isValid, true);
  assert.ok(analysis.metrics.functionCount >= 6);

  const piped = runLlvmIrPasses(ir, ['verify', 'mem2reg', 'constprop', 'dce', 'simplifycfg']);
  assert.equal(piped.analysis.metrics.isValid, true);

  const hl = highlightLlvmIrLine('  %add.1 = add nsw i64 %a, 1 ; comment');
  assert.ok(hl.includes('tok-attr') && hl.includes('tok-kw') && hl.includes('tok-type') && hl.includes('tok-cm'));

  const proj = defaultCodegenRegistry.generateProject('llvm_ir', graph);
  assert.ok(proj['src/llvm-ir-compiler-workbench.ll']);
  assert.ok(proj['src/llvm-ir-compiler-workbench_lib.ll']);
  assert.ok(proj['include/LlvmIrCompilerWorkbench.h']);
  assert.ok(proj['src/llvm-ir-compiler-workbench_ui_bridge.c']);
  assert.ok(proj['Makefile'] && proj['CMakeLists.txt']);
  assert.ok(proj['proofs/LlvmIrCompilerWorkbench_ir_proof.lean']);
  assert.ok(proj['proofs/LlvmIrCompilerWorkbench_graph_ir.lean']);
  assert.ok(proj['proofs/LlvmIrCompilerWorkbench_translation_validation.lean']);
  assert.ok(proj['proofs/LlvmIrCompilerWorkbench_security_wcet.lean']);
  assert.ok(ir.includes('declare void @llvm.assume(i1)'));
  assert.ok(ir.includes('ptr noundef nonnull %state'));
  assert.ok(ir.includes('memory(read)'));
  assert.equal(plugin.formalVerification?.backendKind, 'llvm_ir_lean');

  // Verify Constant-Time Crypto & eBPF/WCET Proof-Carrying Profiles
  const ctIr = defaultCodegenRegistry.generateSingle('llvm_ir', graph, { proofCarryingProfile: 'const_time_crypto' });
  assert.ok(ctIr.includes('_ct_select'));
  assert.ok(ctIr.includes('"constant-time-verified"="lean4"'));
  const ebpfIr = defaultCodegenRegistry.generateSingle('llvm_ir', graph, { proofCarryingProfile: 'ebpf_wcet_safe' });
  assert.ok(ebpfIr.includes('_ebpf_entry'));
  assert.ok(ebpfIr.includes('"ebpf-stack-limit"="512"'));
  assert.ok(!ebpfIr.includes('@printf'));

  const zip = defaultCodegenRegistry.generateProjectZip('llvm_ir', graph);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);

  const slnFiles = defaultCodegenRegistry.generateSolutionProject('llvm_ir', createDefaultSolution());
  assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('_link.ll')));

  const tstProj = generateTestProjectForTarget({ kind: 'graph', graph }, 'llvm_ir');
  assert.equal(tstProj.targetId, 'llvm_ir');
  assert.ok(Object.keys(tstProj.files).some((k) => k.endsWith('.filecheck.ll')));
  assert.ok(Object.keys(tstProj.files).includes('tests/test_llvm_ffi.c'));
});

test('Real host Clang compiles & executes generated raw LLVM IR (.ll), SIMD, DWARF & C11 FFI bridge', () => {
  if (!hasClang()) return;
  const dir = mkdtempSync(join(tmpdir(), 'leanui-llvm-real-test-'));
  try {
    for (const key of ['counter', 'llvm_ir_compiler_workbench', 'llvm_ir_wasm_native_kernel']) {
      const ir = defaultCodegenRegistry.generateSingle('llvm_ir', clonePreset(key));
      const ll = join(dir, `${key}.ll`);
      const bin = join(dir, `${key}.bin`);
      writeFileSync(ll, ir, 'utf8');
      execFileSync('clang', ['-x', 'ir', '-O2', ll, '-o', bin], { stdio: 'pipe' });
      const out = execFileSync(bin, { encoding: 'utf8' });
      assert.match(out, /init_inv=1 post_step_inv=1/);
    }

    // Also compile SIMD & DWARF variants to native object files
    for (const opts of [{ vectorizeSimd: 'simd_4xi32' }, { vectorizeSimd: 'simd_4xf64' }, { debugInfo: 'dwarf_minimal' }]) {
      const ir = defaultCodegenRegistry.generateSingle('llvm_ir', clonePreset('counter'), opts);
      const ll = join(dir, `var_${Object.values(opts)[0]}.ll`);
      writeFileSync(ll, ir, 'utf8');
      execFileSync('clang', ['-c', '-x', 'ir', '-O2', ll, '-o', `${ll}.o`], { stdio: 'pipe' });
    }

    // Link generated C11 FFI bridge against *_lib.ll and run
    const proj = defaultCodegenRegistry.generateProject('llvm_ir', clonePreset('llvm_ir_wasm_native_kernel'));
    mkdirSync(join(dir, 'proj/src'), { recursive: true });
    mkdirSync(join(dir, 'proj/include'), { recursive: true });
    for (const [k, v] of Object.entries(proj)) {
      if (k.startsWith('src/') || k.startsWith('include/')) writeFileSync(join(dir, 'proj', k), v, 'utf8');
    }
    execFileSync(
      'clang',
      [
        '-O2',
        join(dir, 'proj/src/llvm-ir-multi-arch-kernel_lib.ll'),
        join(dir, 'proj/src/llvm-ir-multi-arch-kernel_ui_bridge.c'),
        '-I' + join(dir, 'proj/include'),
        '-o',
        join(dir, 'proj/kernel_bridge')
      ],
      { stdio: 'pipe' }
    );
    const bridgeOut = execFileSync(join(dir, 'proj/kernel_bridge'), { encoding: 'utf8' });
    assert.match(bridgeOut, /invariants = PROVED/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
