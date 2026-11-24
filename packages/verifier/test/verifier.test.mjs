import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset } from '@leanui/core';
import { verifyGraph } from '../dist/index.js';

test('All built-in presets verify with 0 errors', () => {
  for (const preset of PRESET_LIST) {
    const res = verifyGraph(preset);
    assert.equal(res.errorCount, 0, `Preset ${preset.key} should have 0 errors`);
    assert.equal(res.warningCount, 0, `Preset ${preset.key} should have 0 warnings`);
  }
});

test('Verifier catches port type mismatches (String -> Bool disabled)', () => {
  const form = clonePreset('form');
  form.edges.push({
    id: 'bad_edge',
    fromNode: 'st_user',
    fromPort: 'val',
    toNode: 'vw_sub_btn',
    toPort: 'disabled'
  });
  const res = verifyGraph(form);
  assert.ok(res.errorCount > 0);
  assert.ok(res.invalidEdgeIds.has('bad_edge'));
  assert.ok(res.diagnostics.some((d) => d.code === 'TYPE002'));
});

test('Verifier catches invariant step counterexample', () => {
  const counter = clonePreset('counter');
  const inc = counter.nodes.find((n) => n.id === 'act_inc');
  inc.expr = 'count = count + 1'; // Unbounded increment violates count <= maxLimit after 11 steps
  const res = verifyGraph(counter);
  assert.ok(res.errorCount > 0);
  assert.ok(res.diagnostics.some((d) => d.code === 'PROOF002'));
});

test('Verifier catches computed cycles', () => {
  const counter = clonePreset('counter');
  counter.nodes.push(
    { id: 'c1', category: 'viewmodel', kind: 'computed', name: 'a', leanType: 'Nat', expr: 'b + 1', x: 0, y: 0 },
    { id: 'c2', category: 'viewmodel', kind: 'computed', name: 'b', leanType: 'Nat', expr: 'a + 1', x: 0, y: 0 }
  );
  const res = verifyGraph(counter);
  assert.ok(res.diagnostics.some((d) => d.code === 'TERM001'));
});
