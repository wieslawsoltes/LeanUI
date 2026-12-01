import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset, createDefaultNode } from '@leanui/core';
import { verifyGraph } from '../dist/index.js';

test('Both Custom Data Source flagship presets verify with 0 errors', () => {
  for (const key of ['custom_relational_db_studio', 'custom_document_nosql_studio']) {
    const res = verifyGraph(clonePreset(key));
    assert.equal(res.errorCount, 0, `${key} errors: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`);
  }
});

test('CDS001 catches empty tableName, empty fieldName, and duplicate fieldName', () => {
  const schema = createDefaultNode('data_schema', 1, 0, 0);
  schema.tableName = '';
  const f1 = createDefaultNode('schema_field', 1, 0, 0);
  f1.fieldName = '';
  const res = verifyGraph({ nodes: [schema, f1], edges: [] });
  assert.ok(res.diagnostics.some((d) => d.code === 'CDS001' && d.nodeId === schema.id));
  assert.ok(res.diagnostics.some((d) => d.code === 'CDS001' && d.nodeId === f1.id));

  // Duplicate field in subGraph
  const schema2 = createDefaultNode('data_schema', 2, 0, 0);
  schema2.tableName = 'users';
  const a = createDefaultNode('schema_field', 2, 0, 0);
  a.fieldName = 'email';
  const b = createDefaultNode('schema_field', 3, 0, 0);
  b.fieldName = 'email';
  schema2.subGraph = { title: 'Users', nodes: [a, b], edges: [] };
  const res2 = verifyGraph({ nodes: [schema2], edges: [] });
  assert.ok(res2.diagnostics.some((d) => d.code === 'CDS001' && d.message.includes('duplicate field')));
});

test('CDS002 catches unknown FK targetTable and invalid TTL <= 0', () => {
  const schema = createDefaultNode('data_schema', 1, 0, 0);
  schema.tableName = 'orders';
  const rel = createDefaultNode('schema_relation', 1, 0, 0);
  rel.sourceField = 'customer_id';
  rel.targetTable = 'missing_table';
  rel.targetField = 'id';
  const idx = createDefaultNode('schema_index', 1, 0, 0);
  idx.indexKind = 'ttl';
  idx.ttlSeconds = 0;

  const res = verifyGraph({ nodes: [schema, rel, idx], edges: [] });
  assert.ok(res.diagnostics.some((d) => d.code === 'CDS002' && d.nodeId === rel.id));
  assert.ok(res.diagnostics.some((d) => d.code === 'CDS002' && d.nodeId === idx.id));
});

test('CDS003 catches invalid syntax in validationExpr and checkExpr', () => {
  const f = createDefaultNode('schema_field', 1, 0, 0);
  f.fieldName = 'amount';
  f.validationExpr = 'amount > (';
  const idx = createDefaultNode('schema_index', 1, 0, 0);
  idx.indexKind = 'check_expr';
  idx.checkExpr = 'price + * 2';

  const res = verifyGraph({ nodes: [f, idx], edges: [] });
  assert.ok(res.diagnostics.some((d) => d.code === 'CDS003' && d.nodeId === f.id));
  assert.ok(res.diagnostics.some((d) => d.code === 'CDS003' && d.nodeId === idx.id));
});

test('CDS004 catches empty databaseName, missing custom adapterId, and bad pluginConfigJson', () => {
  const ds = createDefaultNode('custom_datasource', 1, 0, 0);
  ds.databaseName = '';
  ds.driverKind = 'custom_adapter';
  ds.adapterId = '';
  ds.pluginConfigJson = '{broken json';

  const res = verifyGraph({ nodes: [ds], edges: [] });
  const cds4 = res.diagnostics.filter((d) => d.code === 'CDS004');
  assert.ok(cds4.length >= 3, `Expected >=3 CDS004 diagnostics, got ${cds4.length}`);
});
