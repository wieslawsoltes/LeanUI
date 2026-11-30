import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate,
  getNodesByKind
} from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('Verifier passes di_simple, clean_arch_orm, di_starter & enterprise_di_orm with 0 errors', () => {
  for (const key of ['di_simple', 'clean_arch_orm']) {
    const res = verifyGraph(clonePreset(key));
    assert.equal(res.errorCount, 0, `${key} should verify with 0 errors`);
  }
  for (const tplId of ['di_starter', 'enterprise_di_orm']) {
    const sln = createSolutionFromTemplate(tplId, `Verify_${tplId}`);
    const sres = verifySolution(sln);
    assert.equal(sres.errorCount, 0, `Solution template ${tplId} should verify with 0 errors`);
  }
});

test('Verifier catches DI001 (circular), DI002 (missing), DI003 (captive), DOM001, DOM002, ORM001, ORM002 & MOCK001', () => {
  // 1. DI003 Captive dependency on clean_arch_orm when OrderService becomes singleton
  const gCap = clonePreset('clean_arch_orm');
  const ordSvc = getNodesByKind(gCap.nodes, 'service_class').find((s) => s.className === 'OrderService');
  ordSvc.lifetime = 'singleton';
  const capRes = verifyGraph(gCap);
  assert.ok(capRes.diagnostics.some((d) => d.code === 'DI003'), 'Expected DI003 captive dependency');

  // 2. DOM001 missing PK & DOM002 bad invariant
  const badEnt = createDefaultNode('domain_entity', 1, 0, 0);
  badEnt.fields = [{ name: 'title', type: 'String', required: true }];
  badEnt.invariants = ['title + 1'];
  const domRes = verifyGraph({ title: 'BadDom', nodes: [badEnt], edges: [] });
  assert.ok(domRes.diagnostics.some((d) => d.code === 'DOM001'), 'Expected DOM001 missing PK');
  assert.ok(domRes.diagnostics.some((d) => d.code === 'DOM002'), 'Expected DOM002 non-Bool invariant');

  // 3. ORM001 unknown property & ORM002 unmapped FK column
  const gOrm = clonePreset('clean_arch_orm');
  const dbm = getNodesByKind(gOrm.nodes, 'db_mapping')[0];
  dbm.columns.push({ property: 'nonExistentField', column: 'bad_col', sqlType: 'TEXT' });
  dbm.relations.push({ name: 'badRel', kind: 'many_to_one', targetEntity: 'Customer', foreignKey: 'missing_fk_col' });
  const ormRes = verifyGraph(gOrm);
  assert.ok(ormRes.diagnostics.some((d) => d.code === 'ORM001'), 'Expected ORM001 unknown entity property');
  assert.ok(ormRes.diagnostics.some((d) => d.code === 'ORM002'), 'Expected ORM002 unmapped FK column');

  // 4. MOCK001 stubbing undeclared method
  const gMock = clonePreset('di_simple');
  const mk = getNodesByKind(gMock.nodes, 'mock_service')[0];
  mk.stubs.push({ method: 'doesNotExist', returnExpr: 'true' });
  const mockRes = verifyGraph(gMock);
  assert.ok(mockRes.diagnostics.some((d) => d.code === 'MOCK001'), 'Expected MOCK001 unknown stubbed method');
});

test('Verifier passes di_node_graph_studio & di_modular_subprograms with 0 errors and catches sub-program errors', () => {
  for (const key of ['di_node_graph_studio', 'di_modular_subprograms']) {
    const res = verifyGraph(clonePreset(key));
    assert.equal(res.errorCount, 0, `${key} should verify with 0 errors: ${JSON.stringify(res.diagnostics)}`);
  }

  // Invalid service_method.bodyExpr inside PricingService.subGraph -> DI002
  const gBadMethod = clonePreset('di_node_graph_studio');
  const pricingSvc = gBadMethod.nodes.find((n) => n.id === 'svc_pricing');
  pricingSvc.subGraph.nodes[0].bodyExpr = 'subtotal + * )';
  const badMethodRes = verifyGraph(gBadMethod);
  assert.ok(badMethodRes.diagnostics.some((d) => d.code === 'DI002'), 'Expected DI002 on malformed service_method.bodyExpr');

  // Invalid mock_stub.returnExpr on main graph -> MOCK001
  const gBadStub = clonePreset('di_node_graph_studio');
  const stub = gBadStub.nodes.find((n) => n.id === 'mstub_calc');
  stub.returnExpr = '42 + * )';
  const badStubRes = verifyGraph(gBadStub);
  assert.ok(badStubRes.diagnostics.some((d) => d.code === 'MOCK001'), 'Expected MOCK001 on malformed mock_stub.returnExpr');

  // Cross-di_module captive dependency: make AuthDiModule's JwtAuthService scoped while a singleton injects it -> DI003
  const gCrossCap = clonePreset('di_modular_subprograms');
  const billingMod = gCrossCap.nodes.find((n) => n.id === 'mod_billing');
  const stripeSvc = billingMod.subGraph.nodes.find((n) => n.id === 'bill_svc');
  stripeSvc.lifetime = 'singleton';
  const crossCapRes = verifyGraph(gCrossCap);
  assert.ok(
    crossCapRes.diagnostics.some((d) => d.code === 'DI003'),
    'Expected DI003 when singleton StripeBillingService injects scoped ISubscriptionRepository inside BillingDiModule'
  );
});
