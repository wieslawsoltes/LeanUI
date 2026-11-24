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

test('Verifier catches invariant step counterexample from Action', () => {
  const counter = clonePreset('counter');
  const inc = counter.nodes.find((n) => n.id === 'act_inc');
  inc.expr = 'count = count + 1';
  const res = verifyGraph(counter);
  assert.ok(res.errorCount > 0);
  assert.ok(res.diagnostics.some((d) => d.code === 'PROOF002'));
});

test('Verifier catches invariant counterexample from unconstrained Input setter', () => {
  const counter = clonePreset('counter');
  counter.nodes.push({
    id: 'vw_bad_in',
    category: 'view',
    kind: 'input',
    name: 'CountInput',
    inputType: 'number',
    label: 'Count',
    placeholder: '0',
    x: 0,
    y: 0
  });
  counter.edges.push(
    { id: 'e_in_parent', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_bad_in', toPort: 'parent' },
    { id: 'e_in_val', fromNode: 'st_count', fromPort: 'val', toNode: 'vw_bad_in', toPort: 'value' }
  );
  const res = verifyGraph(counter);
  assert.ok(res.diagnostics.some((d) => d.code === 'PROOF003'));
});

test('Verifier catches duplicate Action constructors and invalid Nat initValue', () => {
  const counter = clonePreset('counter');
  const stCount = counter.nodes.find((n) => n.id === 'st_count');
  stCount.initValue = '-5';
  counter.nodes.push({
    id: 'act_dup',
    category: 'viewmodel',
    kind: 'action',
    name: 'Increment',
    expr: 'count = 0',
    x: 0,
    y: 0
  });
  const res = verifyGraph(counter);
  assert.ok(res.diagnostics.some((d) => d.code === 'INIT001'));
  assert.ok(res.diagnostics.some((d) => d.code === 'LEAN003'));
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
