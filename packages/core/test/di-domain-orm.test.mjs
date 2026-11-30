import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESETS,
  SCRATCHPAD_BOARD_TEMPLATES,
  SOLUTION_TEMPLATES,
  applyActionToState,
  clonePreset,
  compileEffectiveDomainGraph,
  computeInitialStateMap,
  createDefaultNode,
  createScratchpadBoardFromTemplate,
  createSolutionFromTemplate,
  dbMappingToSubGraph,
  diContainerToSubGraph,
  domainEntityToSubGraph,
  evaluateFullEnv,
  generateSqlDdl,
  getNodePorts,
  getNodesByKind,
  mockServiceToSubGraph,
  resolveDiContainerGraph,
  runScratchpadTestSuite,
  serviceClassToSubGraph,
  serviceContractToSubGraph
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

test('Atomic DI/Domain nodes, compileEffectiveDomainGraph & di_node_graph_studio compose seamlessly', () => {
  for (const kind of ['domain_field', 'db_column', 'service_method', 'di_binding', 'di_module', 'mock_stub']) {
    const n = createDefaultNode(kind, 1, 0, 0);
    assert.equal(n.kind, kind);
    const ports = getNodePorts(n);
    assert.ok(ports.outputs.length >= 1, `${kind} should expose at least 1 typed output port`);
  }

  const studio = clonePreset('di_node_graph_studio');
  const compiled = compileEffectiveDomainGraph(studio);
  const totalAtomic =
    compiled.atomicCounts.fields +
    compiled.atomicCounts.columns +
    compiled.atomicCounts.methods +
    compiled.atomicCounts.bindings +
    compiled.atomicCounts.stubs;
  assert.ok(totalAtomic >= 9, `Expected >= 9 atomic DI/Domain nodes, got ${totalAtomic}`);
  assert.equal(compiled.modules.length, 1);

  const invoice = compiled.entities.find((e) => e.name === 'Invoice');
  assert.ok(invoice, 'Invoice entity should compile');
  assert.deepEqual(
    invoice.fields.map((f) => f.name),
    ['id', 'amountCents', 'status']
  );
  assert.ok(invoice.invariants.includes('amountCents >= 0'), 'Field validationExpr should feed entity invariants');

  const invTable = compiled.mappings.find((d) => d.name === 'InvoicesTable');
  assert.ok(invTable && invTable.columns.length === 3, 'InvoicesTable should compile 3 wired db_column nodes');
  const ddl = generateSqlDdl(invTable, invoice);
  assert.match(ddl, /CREATE TABLE IF NOT EXISTS public\.invoices/);
  assert.match(ddl, /amount_cents INTEGER NOT NULL/);

  const pricingContract = compiled.contracts.find((c) => c.interfaceName === 'IPricingService');
  assert.ok(pricingContract && pricingContract.methods.some((m) => m.name === 'calcTotal'));

  const pricingSvc = compiled.services.find((s) => s.className === 'PricingService');
  assert.ok(
    pricingSvc && pricingSvc.methods.some((m) => m.name === 'calcTotal' && m.bodyExpr.includes('taxPct')),
    'PricingService.subGraph service_method should compile into effective service methods'
  );

  const auditSvc = compiled.services.find((s) => s.className === 'ConsoleAuditLogger');
  assert.ok(auditSvc, 'AuditDiModule service should compile into effective domain graph');

  const mockPricing = compiled.mocks.find((m) => m.name === 'MockPricingService');
  assert.ok(mockPricing && mockPricing.stubs.some((s) => s.method === 'calcTotal' && s.returnExpr === '4200'));

  const report = resolveDiContainerGraph(studio);
  assert.equal(report.cycles.length, 0);
  assert.equal(report.missingContracts.length, 0);
  assert.equal(report.captiveDeps.length, 0);
  assert.equal(report.totalDiModules, 1);
  assert.ok(report.totalAtomicNodes >= 9);
  assert.ok(report.bindings.length >= 3, 'Should resolve BindPricing, BindInvoiceRepo & AuditDiModule BindAuditLogger');
});

test('di_modular_subprograms composes AuthDiModule, BillingDiModule & generic AnalyticsSubProgram across module boundaries', () => {
  const graph = clonePreset('di_modular_subprograms');
  const compiled = compileEffectiveDomainGraph(graph);
  assert.equal(compiled.modules.length, 2);
  assert.ok(compiled.entities.some((e) => e.name === 'UserAccount'));
  assert.ok(compiled.entities.some((e) => e.name === 'Subscription'));
  assert.ok(compiled.mappings.some((d) => d.name === 'SubscriptionsTable'));
  assert.ok(compiled.services.some((s) => s.className === 'JwtAuthService'));
  assert.ok(compiled.services.some((s) => s.className === 'StripeBillingService'));
  assert.ok(
    compiled.services.some((s) => s.className === 'TelemetryAnalyticsSink'),
    'Generic subprogram service should compile into effective domain graph'
  );
  assert.equal(compiled.mocks.length, 2, 'Both nested mocks (Auth + Billing) should be discovered');

  const report = resolveDiContainerGraph(graph);
  assert.equal(report.cycles.length, 0);
  assert.equal(report.missingContracts.length, 0, 'Cross-module IAuthService dependency should resolve cleanly');
  assert.equal(report.captiveDeps.length, 0);
  assert.equal(report.totalDiModules, 2);

  // Enable nested MockBillingService inside BillingDiModule and verify live runtime evaluation + spy counter
  const billingMod = graph.nodes.find((n) => n.id === 'mod_billing');
  const billingMock = billingMod.subGraph.nodes.find((n) => n.id === 'bill_mock');
  billingMock.enabled = true;
  const init = computeInitialStateMap(graph);
  const env0 = evaluateFullEnv(graph, init);
  assert.equal(env0.StripeBillingService_mocked, true);
  assert.equal(env0.MockBillingService_calls, 0);
  assert.match(String(env0.SubscriptionsTable_ddl), /CREATE TABLE IF NOT EXISTS subscriptions/);

  const provSeat = getNodesByKind(graph.nodes, 'action').find((a) => a.name === 'ProvisionSeat');
  const after = applyActionToState(graph, provSeat, init);
  assert.equal(after.activeSeats, 34);
  assert.equal(after.MockBillingService_calls, 1, 'Spy call count should increment on nested di_module mock');
});

test('All 6 bidirectional toSubGraph converters preserve effective domain semantics', () => {
  const graph = clonePreset('clean_arch_orm');
  const entity = getNodesByKind(graph.nodes, 'domain_entity')[0];
  const dbm = getNodesByKind(graph.nodes, 'db_mapping')[0];
  const contract = getNodesByKind(graph.nodes, 'service_contract')[0];
  const svc = getNodesByKind(graph.nodes, 'service_class')[0];
  const ctr = getNodesByKind(graph.nodes, 'di_container')[0];
  const mk = getNodesByKind(graph.nodes, 'mock_service')[0];

  const entSub = domainEntityToSubGraph(entity);
  assert.equal(entSub.nodes.filter((n) => n.kind === 'domain_field').length, entity.fields.length);
  entity.fields = [];
  entity.subGraph = entSub;

  const dbSub = dbMappingToSubGraph(dbm);
  assert.equal(dbSub.nodes.filter((n) => n.kind === 'db_column').length, dbm.columns.length);
  dbm.columns = [];
  dbm.subGraph = dbSub;

  const scSub = serviceContractToSubGraph(contract);
  assert.equal(scSub.nodes.filter((n) => n.kind === 'service_method').length, contract.methods.length);
  contract.methods = [];
  contract.subGraph = scSub;

  const svcSub = serviceClassToSubGraph(svc);
  assert.equal(svcSub.nodes.filter((n) => n.kind === 'service_method').length, svc.methods.length);
  svc.methods = [];
  svc.subGraph = svcSub;

  const ctrSub = diContainerToSubGraph(ctr);
  assert.equal(ctrSub.nodes.filter((n) => n.kind === 'di_binding').length, ctr.registrations.length);
  ctr.registrations = [];
  ctr.subGraph = ctrSub;

  const mkSub = mockServiceToSubGraph(mk);
  assert.equal(mkSub.nodes.filter((n) => n.kind === 'mock_stub').length, mk.stubs.length);
  mk.stubs = [];
  mk.subGraph = mkSub;

  const report = resolveDiContainerGraph(graph);
  assert.equal(report.cycles.length, 0);
  assert.equal(report.missingContracts.length, 0);
  assert.equal(report.captiveDeps.length, 0);
  assert.ok(report.bindings.length >= 2);
});
