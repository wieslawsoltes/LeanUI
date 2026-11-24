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
    symbolTypes: { username: 'String', accepted: 'Bool' },
    asProp: false
  });
  assert.equal(leanBool, '(decide (s.username.length ≥ 3) && s.accepted)');

  const leanProp = ExprEngine.toLean(ast, {
    stateNames: new Set(['username', 'accepted']),
    symbolTypes: { username: 'String', accepted: 'Bool' },
    asProp: true
  });
  assert.equal(leanProp, '((s.username.length ≥ 3) ∧ (s.accepted = true))');
});

test('ExprEngine rejects floating-point literals and invalid operand/arity types', () => {
  assert.throws(() => ExprEngine.parse('3.14'), /Floating-point/);

  const errs = [];
  ExprEngine.inferType(ExprEngine.parse('username * 2'), { username: 'String' }, errs);
  assert.ok(errs.some((e) => e.includes("operator '*'")));

  const arityErrs = [];
  ExprEngine.inferType(ExprEngine.parse('Math.min(1)'), {}, arityErrs);
  assert.ok(arityErrs.some((e) => e.includes('expects 2 argument')));

  const cmpErrs = [];
  ExprEngine.inferType(ExprEngine.parse('username == accepted'), { username: 'String', accepted: 'Bool' }, cmpErrs);
  assert.ok(cmpErrs.some((e) => e.includes("cannot compare 'String' with 'Bool'")));
});

test('ExprEngine transpiles String concatenation to ++ and safe JS division/escaping', () => {
  const ast = ExprEngine.parse('"Count: " + count');
  const leanStr = ExprEngine.toLean(ast, {
    stateNames: new Set(['count']),
    symbolTypes: { count: 'Nat' }
  });
  assert.equal(leanStr, '("Count: " ++ toString s.count)');

  const jsDiv = ExprEngine.transformExprToJs('count / 2 == 1', ['count']);
  assert.equal(jsDiv, '(__leanDiv(env.count, 2) === 1)');

  const jsClamp = ExprEngine.transformExprToJs('Math.clamp(count, 0, 10)', ['count']);
  assert.equal(jsClamp, '__leanClamp(env.count, 0, 10)');

  const jsEsc = ExprEngine.transformExprToJs('"</script>"', []);
  assert.ok(!jsEsc.includes('</script>'));
});

test('parseActionAssignments respects semicolons inside quotes and rejects ==', () => {
  const assigns = ExprEngine.parseActionAssignments('label = "a;b"; count = 1');
  assert.equal(assigns.length, 2);
  assert.equal(assigns[0].field, 'label');
  assert.equal(assigns[1].field, 'count');

  assert.throws(() => ExprEngine.parseActionAssignments('count == 1'), /Expected assignment/);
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
