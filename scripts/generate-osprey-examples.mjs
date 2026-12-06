#!/usr/bin/env node
/**
 * Generates runnable Osprey showcase projects in `examples/osprey/` demonstrating
 * Osprey's built-in Lean 4 formal verification (`verificationMode: 'native_formal'`)
 * eliminating defensive runtime invariant boilerplate.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clonePreset, serializeSolution } from '../packages/core/dist/index.js';
import {
  generateOspreyBundle,
  generateOspreySolutionProject
} from '../packages/codegen/dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outRoot = path.join(rootDir, 'examples', 'osprey');

function writeFiles(baseDir, files) {
  fs.rmSync(baseDir, { recursive: true, force: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(baseDir, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
}

/** Showcase 1: Verified Bank Ledger (conservation of funds + non-negativity invariants). */
function buildVerifiedBankLedgerGraph() {
  return {
    title: 'VerifiedBankLedger',
    nodes: [
      { id: 's_checking', kind: 'state', name: 'checking', leanType: 'Nat', initValue: 1000, x: 40, y: 40 },
      { id: 's_escrow', kind: 'state', name: 'escrow', leanType: 'Nat', initValue: 250, x: 40, y: 140 },
      { id: 's_total', kind: 'state', name: 'totalSupply', leanType: 'Nat', initValue: 1250, x: 40, y: 240 },
      {
        id: 'c_avail',
        kind: 'computed',
        name: 'availableFunds',
        leanType: 'Nat',
        expr: 'checking',
        x: 300,
        y: 60
      },
      {
        id: 'c_conserved',
        kind: 'computed',
        name: 'ledgerBalanced',
        leanType: 'Bool',
        expr: 'checking + escrow == totalSupply',
        x: 300,
        y: 160
      },
      {
        id: 'a_lock',
        category: 'viewmodel',
        kind: 'action',
        name: 'LockToEscrow',
        guardExpr: 'checking >= 100',
        expr: 'checking = checking - 100; escrow = escrow + 100',
        x: 300,
        y: 280
      },
      {
        id: 'a_release',
        category: 'viewmodel',
        kind: 'action',
        name: 'ReleaseFromEscrow',
        guardExpr: 'escrow >= 100',
        expr: 'checking = checking + 100; escrow = escrow - 100',
        x: 300,
        y: 380
      },
      {
        id: 'inv_conserve',
        kind: 'invariant',
        name: 'funds_conserved',
        expr: 'checking + escrow == totalSupply',
        x: 560,
        y: 100
      },
      {
        id: 'inv_nonneg',
        kind: 'invariant',
        name: 'balances_non_negative',
        expr: 'checking >= 0 && escrow >= 0',
        x: 560,
        y: 200
      },
      { id: 'v_root', kind: 'container', name: 'LedgerRoot', label: 'Verified Bank Ledger', x: 820, y: 60 },
      { id: 'v_bal', kind: 'stat', name: 'CheckingStat', label: 'Checking Balance', x: 820, y: 170 },
      { id: 'v_btn_lock', kind: 'button', name: 'LockBtn', label: 'Lock 100 to Escrow', x: 820, y: 280 },
      { id: 'v_btn_rel', kind: 'button', name: 'ReleaseBtn', label: 'Release 100 from Escrow', x: 820, y: 380 }
    ],
    edges: [
      { id: 'e1', fromNode: 's_checking', fromPort: 'value', toNode: 'c_avail', toPort: 'in' },
      { id: 'e2', fromNode: 's_checking', fromPort: 'value', toNode: 'inv_conserve', toPort: 'in' },
      { id: 'e3', fromNode: 's_escrow', fromPort: 'value', toNode: 'inv_conserve', toPort: 'in' },
      { id: 'e4', fromNode: 's_total', fromPort: 'value', toNode: 'inv_conserve', toPort: 'in' },
      { id: 'e5', fromNode: 'v_root', fromPort: 'children', toNode: 'v_bal', toPort: 'parent' },
      { id: 'e6', fromNode: 'v_root', fromPort: 'children', toNode: 'v_btn_lock', toPort: 'parent' },
      { id: 'e7', fromNode: 'v_root', fromPort: 'children', toNode: 'v_btn_rel', toPort: 'parent' },
      { id: 'e8', fromNode: 'c_avail', fromPort: 'value', toNode: 'v_bal', toPort: 'value' },
      { id: 'e9', fromNode: 'v_btn_lock', fromPort: 'onClick', toNode: 'a_lock', toPort: 'trigger' },
      { id: 'e10', fromNode: 'v_btn_rel', fromPort: 'onClick', toNode: 'a_release', toPort: 'trigger' }
    ]
  };
}

/** Showcase 2: Verified Thermal Safety Controller (ML layout `.ospml` + WASM32 target). */
function buildReactorSafetyGraph() {
  return {
    title: 'ReactorSafetyController',
    nodes: [
      { id: 's_temp', kind: 'state', name: 'coreTemp', leanType: 'Nat', initValue: 320, x: 40, y: 40 },
      { id: 's_cool', kind: 'state', name: 'coolantFlow', leanType: 'Nat', initValue: 50, x: 40, y: 140 },
      { id: 's_scram', kind: 'state', name: 'scramActive', leanType: 'Bool', initValue: false, x: 40, y: 240 },
      {
        id: 'c_margin',
        kind: 'computed',
        name: 'thermalMargin',
        leanType: 'Nat',
        expr: '800 - coreTemp',
        x: 300,
        y: 60
      },
      {
        id: 'a_boost',
        category: 'viewmodel',
        kind: 'action',
        name: 'StepPowerUp',
        guardExpr: 'coreTemp <= 740 && coolantFlow >= 20 && !scramActive',
        expr: 'coreTemp = coreTemp + 40',
        x: 300,
        y: 180
      },
      {
        id: 'a_cool',
        category: 'viewmodel',
        kind: 'action',
        name: 'IncreaseCoolant',
        guardExpr: 'coolantFlow <= 90 && coreTemp >= 40',
        expr: 'coolantFlow = coolantFlow + 10; coreTemp = coreTemp - 30',
        x: 300,
        y: 280
      },
      {
        id: 'a_scram',
        category: 'viewmodel',
        kind: 'action',
        name: 'EngageScram',
        guardExpr: 'true',
        expr: 'scramActive = true; coreTemp = 250; coolantFlow = 100',
        x: 300,
        y: 380
      },
      {
        id: 'inv_temp',
        kind: 'invariant',
        name: 'core_temp_bounded',
        expr: 'coreTemp <= 800',
        x: 560,
        y: 100
      },
      {
        id: 'inv_flow',
        kind: 'invariant',
        name: 'min_coolant_flow',
        expr: 'coolantFlow >= 10 && coolantFlow <= 100',
        x: 560,
        y: 200
      },
      { id: 'v_root', kind: 'container', name: 'SafetyRoot', label: 'Reactor Safety Controller', x: 820, y: 60 },
      { id: 'v_margin', kind: 'stat', name: 'MarginStat', label: 'Thermal Margin (K)', x: 820, y: 170 },
      { id: 'v_scram', kind: 'button', name: 'ScramBtn', label: 'Engage SCRAM', x: 820, y: 280 }
    ],
    edges: [
      { id: 'e1', fromNode: 's_temp', fromPort: 'value', toNode: 'c_margin', toPort: 'in' },
      { id: 'e2', fromNode: 's_temp', fromPort: 'value', toNode: 'inv_temp', toPort: 'in' },
      { id: 'e3', fromNode: 's_cool', fromPort: 'value', toNode: 'inv_flow', toPort: 'in' },
      { id: 'e4', fromNode: 'v_root', fromPort: 'children', toNode: 'v_margin', toPort: 'parent' },
      { id: 'e5', fromNode: 'v_root', fromPort: 'children', toNode: 'v_scram', toPort: 'parent' },
      { id: 'e6', fromNode: 'c_margin', fromPort: 'value', toNode: 'v_margin', toPort: 'value' },
      { id: 'e7', fromNode: 'v_scram', fromPort: 'onClick', toNode: 'a_scram', toPort: 'trigger' }
    ]
  };
}

// 1. Verified Bank Ledger (.osp · native_formal + side-by-side runtime_boilerplate comparison)
const ledgerGraph = buildVerifiedBankLedgerGraph();
const ledgerNative = generateOspreyBundle(ledgerGraph, {
  flavor: 'default',
  compileTarget: 'native',
  verificationMode: 'native_formal'
});
const ledgerLegacy = generateOspreyBundle(ledgerGraph, {
  flavor: 'default',
  compileTarget: 'native',
  verificationMode: 'runtime_boilerplate'
});

writeFiles(path.join(outRoot, 'verified-bank-ledger'), {
  ...ledgerNative.projectFiles,
  'spec/VerifiedBankLedger.leanui.json': JSON.stringify(ledgerGraph, null, 2),
  'comparison/verified_bank_ledger_runtime_boilerplate.osp': ledgerLegacy.appCode,
  'README.md': [
    '# Verified Bank Ledger — Osprey Built-In Lean 4 Verification Example',
    '',
    'This example demonstrates how LeanUI uses **Osprey’s built-in Lean 4 proof kernel** (`verificationMode: native_formal`) to eliminate defensive runtime invariant boilerplate (`checkInvariants()` and redundant post-condition `if/else` error branches inside `update()`).',
    '',
    '## Key Files',
    '- `osprey.toml` — Declares `[verification]` with `engine = "lean4"`, `kernel = "osprey-independent"`, `oracle = "proofs/VerifiedBankLedger.lean"`, `ir_to_lean = true`, and `runtime_invariant_checks = false`.',
    '- `src/verified_bank_ledger.osp` — Clean, total Osprey application with zero runtime invariant polling boilerplate.',
    '- `proofs/VerifiedBankLedger.lean` — Authoritative Lean 4 oracle proving conservation of funds (`checking + escrow == totalSupply`) and non-negativity.',
    '- `proofs/verify_kernel.osp` — Osprey independent proof-kernel verification harness.',
    '- `comparison/verified_bank_ledger_runtime_boilerplate.osp` — Same spec emitted with `verificationMode: runtime_boilerplate` for side-by-side diffing.',
    '- `spec/VerifiedBankLedger.leanui.json` — Original LeanUI SpecGraph (load directly into LeanUI Studio).',
    '',
    '## Verify & Run',
    '```bash',
    'osprey verify',
    'osprey src/verified_bank_ledger.osp --run',
    'osprey test',
    '```',
    ''
  ].join('\n')
});

// 2. Verified Reactor Safety Controller (.ospml · wasm32 · native_formal)
const safetyGraph = buildReactorSafetyGraph();
const safetyNative = generateOspreyBundle(safetyGraph, {
  flavor: 'ml',
  compileTarget: 'wasm32',
  verificationMode: 'native_formal'
});
writeFiles(path.join(outRoot, 'verified-reactor-safety'), {
  ...safetyNative.projectFiles,
  'spec/ReactorSafetyController.leanui.json': JSON.stringify(safetyGraph, null, 2)
});

// 3. Multi-Screen Osprey Verified Solution
const counterGraph = clonePreset('counter');
const now = new Date().toISOString();
const ospreySolution = {
  id: 'sln_osprey_verified_suite',
  name: 'OspreyVerifiedSuite',
  description: 'Multi-module Osprey solution verified statically by Osprey’s built-in Lean 4 proof kernel',
  version: '1.0.0',
  createdAt: now,
  updatedAt: now,
  activeModuleId: 'mod_bank_ledger',
  workflows: [
    { id: 'wf_1', fromModuleId: 'mod_bank_ledger', toModuleId: 'mod_reactor_safety', kind: 'navigate', label: 'Safety Monitor' }
  ],
  projects: [
    {
      id: 'proj_osprey_core',
      name: 'VerifiedCore',
      kind: 'application',
      color: '#6366f1',
      modules: [
        {
          id: 'mod_bank_ledger',
          name: 'VerifiedBankLedger',
          kind: 'screen',
          folder: 'Finance',
          tags: ['osprey', 'lean4', 'verified'],
          version: 1,
          graph: ledgerGraph
        },
        {
          id: 'mod_reactor_safety',
          name: 'ReactorSafetyController',
          kind: 'screen',
          folder: 'Safety',
          tags: ['osprey', 'lean4', 'wasm32'],
          version: 1,
          graph: safetyGraph
        },
        {
          id: 'mod_bounded_counter',
          name: 'BoundedCounter',
          kind: 'component',
          folder: 'Core',
          tags: ['osprey', 'lean4'],
          version: 1,
          graph: counterGraph
        }
      ]
    }
  ]
};

const solutionFiles = generateOspreySolutionProject(ospreySolution, {
  flavor: 'default',
  compileTarget: 'native',
  verificationMode: 'native_formal'
});

writeFiles(path.join(outRoot, 'verified-enterprise-solution'), {
  ...solutionFiles,
  'OspreyVerifiedSuite.leanui-sln.json': serializeSolution(ospreySolution)
});

// Hub README for examples/osprey/
fs.writeFileSync(
  path.join(outRoot, 'README.md'),
  [
    '# Osprey Built-In Lean 4 Verification Example Projects',
    '',
    'These example projects showcase LeanUI’s extensible **Native Formal Verification** code generation pipeline targeting **[Osprey](https://www.ospreylang.dev/)**, which uses Lean 4 as its authoritative mathematical oracle and verifies proofs independently via Osprey’s proof kernel and `IrToLean` LLVM verification.',
    '',
    'Instead of emitting defensive runtime `checkInvariants()` polling boilerplate, LeanUI emits clean, total Osprey code paired with `proofs/*.lean` oracles and `osprey.toml` `[verification]` manifests.',
    '',
    '| Example Project | Flavor & Target | Highlights |',
    '| :--- | :--- | :--- |',
    '| [`verified-bank-ledger/`](./verified-bank-ledger/) | Default (`.osp`) · Native LLVM | Conservation-of-funds & non-negativity Lean 4 proofs + side-by-side `comparison/` diff against `runtime_boilerplate` |',
    '| [`verified-reactor-safety/`](./verified-reactor-safety/) | ML Layout (`.ospml`) · WebAssembly (`wasm32`) | Bounded thermal & coolant safety invariants with SCRAM transition proofs |',
    '| [`verified-enterprise-solution/`](./verified-enterprise-solution/) | Multi-Module Solution · Native LLVM | Multi-oracle `[verification]` workspace + loadable `OspreyVerifiedSuite.leanui-sln.json` for LeanUI Studio |',
    '',
    'Regenerate anytime from the repository root with:',
    '',
    '```bash',
    'node scripts/generate-osprey-examples.mjs',
    '```',
    ''
  ].join('\n'),
  'utf8'
);

console.log('Generated 3 Osprey built-in Lean verification example projects into:', outRoot);
