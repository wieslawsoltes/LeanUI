import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESETS, clonePreset, createDefaultSolution } from '@leanui/core';
import { defaultCodegenRegistry } from '../dist/index.js';

test('Osprey (osprey) target emits authentic .osp/.ospml/.py flavors, algebraic effects, Result safety, WASM/C-ABI & test suites', () => {
  const cart = clonePreset('cart');
  const sln = createDefaultSolution();

  // Alias resolution
  assert.equal(defaultCodegenRegistry.resolveId('osp'), 'osprey');
  assert.equal(defaultCodegenRegistry.resolveId('ospreylang'), 'osprey');
  assert.equal(defaultCodegenRegistry.resolveId('ospml'), 'osprey');

  const plugin = defaultCodegenRegistry.require('osprey');
  assert.equal(plugin.fileExtension, '.osp');

  // Default (.osp) flavor with effects, exhaustive match & Result safety
  const ospDefault = defaultCodegenRegistry.generateSingle('osprey', cart, { flavor: 'default', compileTarget: 'native' });
  assert.ok(ospDefault.includes('type CartCalculatorState = {'));
  assert.ok(ospDefault.includes('type CartCalculatorAction = '));
  assert.ok(ospDefault.includes('effect UiRender {'));
  assert.ok(ospDefault.includes('effect Log {'));
  assert.ok(ospDefault.includes('fn update(state, action) = match action {'));
  assert.ok(ospDefault.includes('Success { value: next }'));
  assert.ok(ospDefault.includes('Error { message:'));
  assert.ok(ospDefault.includes('handler UiRender {'));
  assert.ok(ospDefault.includes('fn clampNat(x) = if x < 0 then 0 else x'));

  // ML (.ospml) and Python (.py) flavors
  const ospMl = defaultCodegenRegistry.generateSingle('osprey', cart, { flavor: 'ml' });
  assert.ok(ospMl.includes('ML Layout Flavor (.ospml)'));
  assert.equal(plugin.getFileName(cart, { flavor: 'ml' }), 'cart_calculator.ospml');

  const ospPy = defaultCodegenRegistry.generateSingle('osprey', cart, { flavor: 'python' });
  assert.ok(ospPy.startsWith('# osprey: flavor=python'));
  assert.equal(plugin.getFileName(cart, { flavor: 'python' }), 'cart_calculator.py');

  // WASM32 and C-ABI targets
  const ospWasm = defaultCodegenRegistry.generateSingle('osprey', cart, { compileTarget: 'wasm32' });
  assert.ok(ospWasm.includes('fn wasmBootstrap()'));
  const ospCAbi = defaultCodegenRegistry.generateSingle('osprey', cart, { compileTarget: 'c_abi' });
  assert.ok(ospCAbi.includes('fn cAbiVerifyInitialState()'));

  // Built-in algebraic-effect test suite artifact
  const ospTests = defaultCodegenRegistry.generateSingle('osprey', cart, { artifact: 'tests' });
  assert.ok(ospTests.includes('test("CartCalculator:'));
  assert.ok(ospTests.includes('handle UiRender {'));
  assert.ok(ospTests.includes('expect(checkInvariants(initState), true)'));

  // Syntax highlighter
  const hl = plugin.highlightLine('fn update(state, action) = match action {');
  assert.ok(hl.includes('tok-kw'));

  // Full project scaffold + osprey.toml + companions
  const proj = defaultCodegenRegistry.generateProject('osprey', cart, { compileTarget: 'wasm32' });
  assert.ok(proj['osprey.toml'].includes('target = "wasm32"'));
  assert.ok(proj['src/cart_calculator.osp']);
  assert.ok(proj['tests/cart_calculator_test.osp']);
  assert.ok(proj['Spec/CartCalculator.lean']);
  assert.ok(proj['README.md'].includes('osprey build --target=wasm32'));

  const osProj = defaultCodegenRegistry.generateProject('osprey', clonePreset('os_hardware_mobile_studio'));
  assert.ok(osProj['src/os_hardware_bridge.osp']?.includes('effect OsHardware'));
  const uxProj = defaultCodegenRegistry.generateProject('osprey', clonePreset('framework_ux_studio'));
  assert.ok(uxProj['src/framework_ux.osp']?.includes('effect FrameworkUx'));
  const featProj = defaultCodegenRegistry.generateProject('osprey', clonePreset('custom_document_nosql_studio'));
  assert.ok(featProj['src/leanui_features.osp']?.includes('evalAtomicMath'));

  // Multi-screen Solution
  const slnFiles = defaultCodegenRegistry.generateSolutionProject('osprey', sln);
  assert.ok(slnFiles['osprey.toml']);
  assert.ok(slnFiles['src/main.osp']?.includes('type AppRoute ='));

  // All 50 presets compile cleanly to Osprey
  for (const [key, g] of Object.entries(PRESETS)) {
    const out = defaultCodegenRegistry.generateSingle('osprey', g);
    assert.ok(out.includes('fn update(') && out.includes('effect UiRender'), `Osprey failed on preset ${key}`);
  }
});
