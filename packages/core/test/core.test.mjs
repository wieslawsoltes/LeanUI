import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ExprEngine,
  PRESETS,
  applyActionToState,
  computeInitialStateMap,
  evaluateFullEnv,
  getNodePorts,
  isPortCompatible
} from '../dist/index.js';

test('ExprEngine parses, evaluates, typechecks, and transpiles to Lean 4', () => {
  const ast = ExprEngine.parse('username.length >= 3 && accepted');
  const errs = [];
  const inferred = ExprEngine.inferType(ast, { username: 'String', accepted: 'Bool' }, errs);
  assert.equal(inferred, 'Bool');
  assert.deepEqual(errs, []);

  assert.equal(ExprEngine.evaluate(ast, { username: 'lean4', accepted: true }), true);
  assert.equal(ExprEngine.evaluate(ast, { username: 'hi', accepted: true }), false);

  const leanBool = ExprEngine.toLean(ast, {
    stateNames: new Set(['username', 'accepted']),
    asProp: false
  });
  assert.equal(leanBool, '(decide (s.username.length ≥ 3) && s.accepted)');

  const leanProp = ExprEngine.toLean(ast, {
    stateNames: new Set(['username', 'accepted']),
    asProp: true
  });
  assert.equal(leanProp, '((s.username.length ≥ 3) ∧ (s.accepted = true))');
});

test('BoundedCounter preset transitions respect bounds', () => {
  const counter = PRESETS.counter;
  let state = computeInitialStateMap(counter);
  assert.deepEqual(state, { count: 0, maxLimit: 10 });

  const inc = counter.nodes.find((n) => n.id === 'act_inc');
  for (let i = 0; i < 15; i++) {
    state = applyActionToState(counter, inc, state);
  }
  assert.equal(state.count, 10);
  const env = evaluateFullEnv(counter, state);
  assert.equal(env.atLimit, true);
});

test('Port compatibility rejects String -> Bool disabled port', () => {
  const strState = { id: 's', category: 'viewmodel', kind: 'state', name: 'x', leanType: 'String', initValue: '', x: 0, y: 0 };
  const btn = { id: 'b', category: 'view', kind: 'button', name: 'btn', label: 'Go', variant: 'primary', x: 0, y: 0 };
  const outPort = getNodePorts(strState).outputs[0];
  const disabledPort = getNodePorts(btn).inputs.find((p) => p.id === 'disabled');
  assert.equal(isPortCompatible(outPort, disabledPort), false);
});
