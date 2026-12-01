import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset, createDefaultNode, createSolutionFromTemplate } from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('physics_engine_studio, atomic_primitives_showcase & physics_and_atomic_studio verify with 0 errors', () => {
  for (const key of ['physics_engine_studio', 'atomic_primitives_showcase']) {
    const res = verifyGraph(clonePreset(key));
    const errs = res.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errs.length, 0, `Preset '${key}' expected 0 errors, got: ${JSON.stringify(errs)}`);
  }

  const sln = createSolutionFromTemplate('physics_and_atomic_studio', 'VerifyPhysicsSln');
  const slnRes = verifySolution(sln);
  const slnErrs = slnRes.diagnostics.filter((d) => d.severity === 'error');
  assert.equal(slnErrs.length, 0, `Solution expected 0 errors, got: ${JSON.stringify(slnErrs)}`);
});

test('Verifier catches PHY001, PHY002, PHY003 & ATM001, ATM002, ATM003 defects', () => {
  const op = createDefaultNode('math_op', 1, 0, 0);
  op.op = 'div';
  op.bExpr = '0';
  op.aExpr = '1 + * 2';

  const body = createDefaultNode('physics_body', 2, 100, 0);
  body.mass = 0;
  body.restitution = 1.5;

  const osc = createDefaultNode('audio_osc', 3, 200, 0);
  osc.freqExpr = '-10';

  const cell = createDefaultNode('office_cell', 4, 300, 0);
  cell.cellRef = 'NOT_A_CELL';
  cell.formulaExpr = '=SUM(B2:B5';

  const rule = createDefaultNode('form_rule', 5, 400, 0);
  rule.minBound = 500;
  rule.maxBound = 10;
  rule.expr = 'seats == ==';

  const res = verifyGraph({ title: 'BadPhysicsAtoms', nodes: [op, body, osc, cell, rule], edges: [] });
  const codes = new Set(res.diagnostics.map((d) => d.code));
  assert.ok(codes.has('PHY001'), 'Expected PHY001');
  assert.ok(codes.has('PHY002'), 'Expected PHY002');
  assert.ok(codes.has('PHY003'), 'Expected PHY003');
  assert.ok(codes.has('ATM001'), 'Expected ATM001');
  assert.ok(codes.has('ATM002'), 'Expected ATM002');
  assert.ok(codes.has('ATM003'), 'Expected ATM003');
});
