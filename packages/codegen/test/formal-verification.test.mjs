import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clonePreset, createDefaultSolution } from '@leanui/core';
import {
  defaultCodegenRegistry,
  defaultFormalVerificationRegistry,
  generateOspreyBundle,
  generateOspreySolutionProject
} from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');

test('Osprey uses built-in Lean 4 formal verification by default and eliminates runtime boilerplate across all 3 flavors', () => {
  const graph = clonePreset('counter');

  // 1. Default (.osp) in native_formal mode (default)
  const ospNative = generateOspreyBundle(graph);
  assert.equal(ospNative.verificationMode, 'native_formal');
  assert.equal(ospNative.fv?.boilerplateEliminated, true);
  assert.ok(!ospNative.appCode.includes('fn checkInvariants('), 'native_formal eliminates runtime checkInvariants() function');
  assert.ok(!ospNative.appCode.includes('Invariant violation in '), 'native_formal eliminates defensive post-condition error branches');
  assert.ok(ospNative.appCode.includes('@verify(lean: "proofs/BoundedCounter.lean#'), 'emits Lean 4 proof obligation links');
  assert.ok(ospNative.ospreyToml.includes('[verification]'), 'osprey.toml declares [verification] section');
  assert.ok(ospNative.ospreyToml.includes('engine = "lean4"'));
  assert.ok(ospNative.ospreyToml.includes('runtime_invariant_checks = false'));
  assert.ok(ospNative.projectFiles['proofs/BoundedCounter.lean'], 'emits Lean 4 oracle under proofs/');
  assert.ok(ospNative.projectFiles['proofs/verify_kernel.osp'], 'emits Osprey independent proof kernel harness');

  // 2. ML (.ospml) and Python (.py) flavors also eliminate runtime boilerplate in native_formal
  const mlNative = generateOspreyBundle(graph, { flavor: 'ml', verificationMode: 'native_formal' });
  assert.ok(!mlNative.appCode.includes('checkInvariants state ='), 'ML flavor omits runtime checkInvariants in native_formal');
  assert.ok(mlNative.appCode.includes('@verify(lean: "proofs/BoundedCounter.lean#'));

  const pyNative = generateOspreyBundle(graph, { flavor: 'python', verificationMode: 'native_formal' });
  assert.ok(!pyNative.appCode.includes('def check_invariants('), 'Python flavor omits runtime check_invariants in native_formal');
  assert.ok(pyNative.appCode.includes('Osprey Built-In Lean 4 Proof Kernel'));

  // 3. Opting into runtime_boilerplate or hybrid restores runtime checks cleanly
  const ospLegacy = generateOspreyBundle(graph, { verificationMode: 'runtime_boilerplate' });
  assert.ok(ospLegacy.appCode.includes('fn checkInvariants(state)'), 'runtime_boilerplate mode retains checkInvariants');
  assert.ok(!ospLegacy.ospreyToml.includes('[verification]'), 'runtime_boilerplate omits [verification] manifest');

  const ospHybrid = generateOspreyBundle(graph, { verificationMode: 'hybrid' });
  assert.ok(ospHybrid.appCode.includes('fn checkInvariants(state)'), 'hybrid retains runtime checks');
  assert.ok(ospHybrid.ospreyToml.includes('runtime_invariant_checks = true'), 'hybrid sets runtime_invariant_checks = true');
  assert.ok(ospHybrid.projectFiles['proofs/BoundedCounter.lean'], 'hybrid still emits Lean 4 oracle');

  // 4. Multi-screen Solution project includes multi-oracle [verification] manifest
  const sln = createDefaultSolution();
  const slnFiles = generateOspreySolutionProject(sln, { verificationMode: 'native_formal' });
  assert.ok(slnFiles['osprey.toml'].includes('[verification]'));
  assert.ok(slnFiles['osprey.toml'].includes('oracles = ['));
  assert.ok(Object.keys(slnFiles).some((k) => k.startsWith('proofs/') && k.endsWith('.lean')));
});

test('Extensible FormalVerificationRegistry works across Rust, .NET, C++ and supports custom runtime provers', () => {
  const graph = clonePreset('counter');

  // Built-in discovery across multiple languages
  const formalPlugins = defaultCodegenRegistry.listFormalVerificationPlugins();
  const ids = formalPlugins.map((x) => x.plugin.id);
  for (const expected of ['lean', 'osprey', 'ferroui', 'ratatui', 'uno_reactor', 'qt']) {
    assert.ok(ids.includes(expected), `expected ${expected} to expose native formal verification capability`);
  }

  // Automatic verificationMode option schema exposure
  const qtSchema = defaultCodegenRegistry.getEffectiveOptionsSchema('qt');
  assert.ok(qtSchema.some((o) => o.key === 'verificationMode'), 'qt automatically exposes verificationMode option');

  // Rust Kani companion harness emitted when verificationMode=native_formal
  const ferroFiles = defaultCodegenRegistry.generateProject('ferroui', graph, { verificationMode: 'native_formal' });
  assert.ok(ferroFiles['proofs/bounded_counter_kani.rs']?.includes('#[kani::proof]'), 'Rust emits Kani proof harness');

  // .NET Code Contracts emitted when verificationMode=native_formal
  const unoFiles = defaultCodegenRegistry.generateProject('uno_reactor', graph, { verificationMode: 'native_formal' });
  assert.ok(
    unoFiles['Contracts/BoundedCounterFormalContracts.cs']?.includes('Contract.Invariant'),
    '.NET emits System.Diagnostics.Contracts file'
  );

  // C++26 Contracts header emitted when verificationMode=native_formal
  const qtFiles = defaultCodegenRegistry.generateProject('qt', graph, { verificationMode: 'native_formal' });
  assert.ok(
    qtFiles['contracts/bounded_counter_contracts.hpp']?.includes('holds_invariants'),
    'C++ emits C++26 contracts header'
  );

  // Runtime extensibility: register a custom formal verification provider (e.g. Dafny / custom prover)
  defaultFormalVerificationRegistry.register({
    id: 'custom_dafny_test',
    targetIds: ['vanilla_js'],
    support: {
      backendKind: 'custom_dafny_test',
      label: 'Custom Dafny Verifier',
      shortLabel: 'Dafny',
      description: 'Custom test formal verifier plugin',
      eliminatesRuntimeBoilerplate: true,
      supportedModes: ['runtime_boilerplate', 'native_formal'],
      defaultMode: 'runtime_boilerplate',
      verifyCommand: 'dafny verify',
      nativeConstructs: ['ensures', 'invariant']
    },
    emit(ir, _g, mode) {
      return {
        backendKind: 'custom_dafny_test',
        mode,
        boilerplateEliminated: mode === 'native_formal',
        inlineHeader: mode === 'native_formal' ? '// Formal Verification: Custom Dafny Verifier' : '',
        invariantSection: '',
        actionContracts: {},
        companionFiles: mode === 'native_formal' ? { [`proofs/${ir.appIdent}.dfy`]: `module ${ir.appIdent} {}` } : {},
        verifyCommand: 'dafny verify',
        eliminatedBoilerplateSummary: ['Verified via custom Dafny plugin']
      };
    }
  });

  try {
    const customFiles = defaultCodegenRegistry.generateProject('vanilla_js', graph, { verificationMode: 'native_formal' });
    assert.equal(customFiles['proofs/BoundedCounter.dfy'], 'module BoundedCounter {}');
  } finally {
    defaultFormalVerificationRegistry.unregister('custom_dafny_test');
  }
});

test('Generated Osprey showcase example projects exist in examples/osprey/ with native Lean 4 verification', () => {
  const expectedFiles = [
    'examples/osprey/README.md',
    'examples/osprey/verified-bank-ledger/osprey.toml',
    'examples/osprey/verified-bank-ledger/src/verified_bank_ledger.osp',
    'examples/osprey/verified-bank-ledger/proofs/VerifiedBankLedger.lean',
    'examples/osprey/verified-bank-ledger/proofs/verify_kernel.osp',
    'examples/osprey/verified-bank-ledger/comparison/verified_bank_ledger_runtime_boilerplate.osp',
    'examples/osprey/verified-reactor-safety/osprey.toml',
    'examples/osprey/verified-reactor-safety/src/reactor_safety_controller.ospml',
    'examples/osprey/verified-reactor-safety/proofs/ReactorSafetyController.lean',
    'examples/osprey/verified-enterprise-solution/osprey.toml',
    'examples/osprey/verified-enterprise-solution/src/main.osp',
    'examples/osprey/verified-enterprise-solution/OspreyVerifiedSuite.leanui-sln.json'
  ];

  for (const rel of expectedFiles) {
    const abs = path.join(repoRoot, rel);
    assert.ok(fs.existsSync(abs), `expected Osprey example file ${rel}`);
  }

  const ledgerSrc = fs.readFileSync(path.join(repoRoot, 'examples/osprey/verified-bank-ledger/src/verified_bank_ledger.osp'), 'utf8');
  assert.ok(!ledgerSrc.includes('fn checkInvariants('), 'VerifiedBankLedger example eliminates runtime checkInvariants()');
  assert.ok(ledgerSrc.includes('proofs/VerifiedBankLedger.lean#lock_to_escrow_preserves_inv'));
});
