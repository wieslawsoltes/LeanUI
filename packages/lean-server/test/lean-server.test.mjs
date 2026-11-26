import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { PRESET_LIST, clonePreset, controlTemplateToSpecGraph } from '@leanui/core';
import { generateLeanSpec } from '@leanui/codegen';
import { getLeanStatus, verifyLeanCode } from '../dist/index.js';

const LEAN_PROJECT_DIR = resolve(import.meta.dirname, '../../../lean');

test('Real Lean 4 compiler verifies all 13 built-in presets (both Lake & standalone WASM mode) with 0 errors and 0 warnings', async () => {
  const status = getLeanStatus(LEAN_PROJECT_DIR);
  assert.equal(status.available, true, 'Lean 4 toolchain must be installed');

  for (const preset of PRESET_LIST) {
    for (const importLeanUI of [true, false]) {
      const leanSource = generateLeanSpec(preset, { importLeanUI });
      const result = await verifyLeanCode(leanSource, { leanProjectDir: LEAN_PROJECT_DIR });
      assert.equal(
        result.ok,
        true,
        `Lean 4 verification (${importLeanUI ? 'Lake' : 'WASM standalone'}) failed for ${preset.title}: ${JSON.stringify(result.diagnostics)}`
      );
      const warnings = result.diagnostics.filter((d) => d.severity === 'warning');
      assert.equal(
        warnings.length,
        0,
        `Expected 0 Lean 4 warnings (${importLeanUI ? 'Lake' : 'WASM standalone'}) for ${preset.title}, got: ${JSON.stringify(warnings)}`
      );
    }
  }
});

test('Real Lean 4 compiler rejects a broken invariant proof', async () => {
  const broken = clonePreset('counter');
  broken.nodes.find((n) => n.id === 'act_inc').expr = 'count = count + 1';
  const leanSource = generateLeanSpec(broken, { importLeanUI: true });
  const result = await verifyLeanCode(leanSource, { leanProjectDir: LEAN_PROJECT_DIR });
  assert.equal(result.ok, false, 'Unbounded Increment must fail Lean 4 step_preserves_inv proof');
  assert.ok(result.diagnostics.some((d) => d.severity === 'error'));
});

test('Real Lean 4 compiler rejects a false user-authored lean_theorem', async () => {
  const broken = clonePreset('lean_workbench');
  const thm = broken.nodes.find((n) => n.id === 'lthm_cap_pos');
  thm.statement = 'tierLimit t ≥ 999';
  const leanSource = generateLeanSpec(broken, { importLeanUI: true });
  const result = await verifyLeanCode(leanSource, { leanProjectDir: LEAN_PROJECT_DIR });
  assert.equal(result.ok, false, 'False user-authored Lean theorem must be rejected by the Lean 4 kernel');
  assert.ok(result.diagnostics.some((d) => d.severity === 'error'));
});

test('Real Lean 4 compiler verifies unified ControlTemplate SpecGraph scope (Lake & WASM standalone) with 0 errors and 0 warnings', async () => {
  const tk = clonePreset('templated_kit');
  const bundle = tk.nodes.find((n) => n.id === 'res_tokens');
  const metricTpl = tk.nodes.find((n) => n.id === 'tpl_metric');
  const tplSpec = controlTemplateToSpecGraph(metricTpl, bundle);

  for (const importLeanUI of [true, false]) {
    const leanSource = generateLeanSpec(tplSpec, { importLeanUI, contextResourceBundle: bundle });
    assert.ok(leanSource.includes('theorem control_templates_valid'), 'Expected synthesized control_templates_valid theorem');
    const result = await verifyLeanCode(leanSource, { leanProjectDir: LEAN_PROJECT_DIR });
    assert.equal(
      result.ok,
      true,
      `ControlTemplate SpecGraph Lean 4 verification (${importLeanUI ? 'Lake' : 'WASM standalone'}) failed: ${JSON.stringify(result.diagnostics)}`
    );
    const warnings = result.diagnostics.filter((d) => d.severity === 'warning');
    assert.equal(warnings.length, 0, `Expected 0 Lean 4 warnings in ControlTemplate scope, got: ${JSON.stringify(warnings)}`);
  }
});
