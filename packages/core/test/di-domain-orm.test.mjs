import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESETS,
  SCRATCHPAD_BOARD_TEMPLATES,
  SOLUTION_TEMPLATES,
  applyActionToState,
  clonePreset,
  computeInitialStateMap,
  createDefaultNode,
  createScratchpadBoardFromTemplate,
  createSolutionFromTemplate,
  evaluateFullEnv,
  generateSqlDdl,
  getNodesByKind,
  resolveDiContainerGraph,
  runScratchpadTestSuite
} from '../dist/index.js';

test('DI/IoC Engine resolves clean_arch_orm & di_simple with 0 cycles, 0 missing & 0 captive deps', () => {
  for (const key of ['di_simple', 'clean_arch_orm']) {
    const graph = clonePreset(key);
    const report = resolveDiContainerGraph(graph);
    assert.equal(report.cycles.length, 0, `${key} should have 0 cycles`);
    assert.equal(report.missingContracts.length, 0, `${key} should have 0 missing contracts`);
    assert.equal(report.captiveDeps.length, 0, `${key} should have 0 captive deps`);
    assert.ok(report.bindings.length >= 1, `${key} should have resolved bindings`);
  }
});

test('DI/IoC Engine detects circular (DI001), missing (DI002), captive (DI003) & mock overrides', () => {
  const svcA = createDefaultNode('service_class', 1, 0, 0);
  svcA.className = 'ServiceA';
  svcA.implementsContract = 'IServiceA';
  svcA.lifetime = 'singleton';
  svcA.constructorDeps = ['IServiceB', 'IMissing'];

  const svcB = createDefaultNode('service_class', 2, 0, 0);
  svcB.className = 'ServiceB';
  svcB.implementsContract = 'IServiceB';
  svcB.lifetime = 'scoped';
  svcB.constructorDeps = ['IServiceA'];

  const report = resolveDiContainerGraph({ nodes: [svcA, svcB], edges: [] });
  assert.ok(report.cycles.length >= 1, 'Expected circular dependency cycle');
  assert.ok(report.missingContracts.some((m) => m.contractToken === 'IMissing'), 'Expected missing IMissing');
  assert.ok(
    report.captiveDeps.some((c) => c.consumerName === 'ServiceA' && c.dependencyToken === 'IServiceB'),
    'Expected captive dependency singleton -> scoped'
  );
});

test('generateSqlDdl emits CREATE TABLE, PRIMARY KEY, FOREIGN KEY & INDEX across dialects', () => {
  const graph = clonePreset('clean_arch_orm');
  const dbm = getNodesByKind(graph.nodes, 'db_mapping')[0];
  const ent = getNodesByKind(graph.nodes, 'domain_entity').find((e) => e.name === 'Order');
  const ddlPg = generateSqlDdl(dbm, ent);
  assert.match(ddlPg, /CREATE TABLE IF NOT EXISTS public\.orders/);
  assert.match(ddlPg, /SERIAL PRIMARY KEY/);
  assert.match(ddlPg, /FOREIGN KEY \(customer_id\) REFERENCES customers\(id\)/);
  assert.match(ddlPg, /CREATE INDEX IF NOT EXISTS/);

  dbm.dialect = 'sqlite';
  const ddlSq = generateSqlDdl(dbm, ent);
  assert.match(ddlSq, /CREATE TABLE IF NOT EXISTS orders/);
  assert.match(ddlSq, /PRIMARY KEY AUTOINCREMENT/);
});

test('Live runtime evaluation exposes DB rows/DDL, Mock override status, and Spy call counter', () => {
  const graph = clonePreset('di_simple');
  const mock = getNodesByKind(graph.nodes, 'mock_service')[0];
  mock.enabled = true;
  mock.mockMode = 'stub';

  const init = computeInitialStateMap(graph);
  const env0 = evaluateFullEnv(graph, init);
  assert.equal(env0.AccountService_mocked, true);
  assert.match(String(env0.AccountService_status), /MOCK/);
  assert.equal(env0.MockAccountService_calls, 0);

  const deposit = getNodesByKind(graph.nodes, 'action').find((a) => a.name === 'Deposit');
  const after = applyActionToState(graph, deposit, init);
  assert.equal(after.balance, 125);
  assert.equal(after.MockAccountService_calls, 1, 'Expected spy call count to increment on DI action');
});

test('Solution templates di_starter & enterprise_di_orm + Scratchpad di_mock_harness run automated mock sweeps', () => {
  assert.ok(SOLUTION_TEMPLATES.some((t) => t.id === 'di_starter'));
  assert.ok(SOLUTION_TEMPLATES.some((t) => t.id === 'enterprise_di_orm'));
  assert.ok(SCRATCHPAD_BOARD_TEMPLATES.some((t) => t.id === 'di_mock_harness'));

  const starter = createSolutionFromTemplate('di_starter', 'MyDiStarter');
  assert.equal(starter.projects.length, 2);
  assert.ok(starter.scratchpads && starter.scratchpads.length >= 1);

  const ent = createSolutionFromTemplate('enterprise_di_orm', 'EnterpriseCommerce');
  assert.equal(ent.projects.length, 4);
  assert.equal(ent.workflows.length, 10);

  const mockBoard = createScratchpadBoardFromTemplate(ent, 'di_mock_harness');
  const report = runScratchpadTestSuite(ent, mockBoard);
  assert.ok(report.totalCases >= 4, 'Should sweep Current + 3 Mock presets (Live, Stub, Fault)');
  assert.equal(report.failedCases, 0, 'All Clean Architecture mock sweep cases should pass invariants');
});
