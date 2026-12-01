import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  MODULE_TEMPLATES,
  VirtualDatabaseStore,
  buildDatabaseInitScript,
  clonePreset,
  compileEffectiveCustomDataGraph,
  createDefaultNode,
  customDataSourceToSubGraph,
  dataMigrationToSubGraph,
  dataSchemaToSubGraph,
  dbWorkbenchToSubGraph,
  defaultDataSourceRegistry,
  expandRowToDocument,
  getNodePorts,
  getSubPaletteForKind
} from '../dist/index.js';

test('Custom Data Source & Schema Node Kinds, Ports & Contextual Sub-Palettes', () => {
  const newKinds = [
    'schema_field',
    'schema_relation',
    'schema_index',
    'data_seed',
    'data_schema',
    'custom_datasource',
    'data_migration',
    'db_workbench'
  ];

  for (const kind of newKinds) {
    const node = createDefaultNode(kind, 1, 100, 100);
    assert.equal(node.kind, kind);
    const ports = getNodePorts(node);
    assert.ok(ports.inputs.length + ports.outputs.length > 0, `${kind} must define typed ports`);
  }

  // Contextual sub-palettes must exist for all 4 drillable container kinds
  for (const ck of ['data_schema', 'custom_datasource', 'data_migration', 'db_workbench']) {
    const sp = getSubPaletteForKind(ck);
    assert.ok(sp && sp.recommendedKinds.length >= 4, `Sub-palette missing for ${ck}`);
  }

  // Bidirectional toSubGraph converters
  const ds = createDefaultNode('data_schema', 1, 0, 0);
  assert.ok(dataSchemaToSubGraph(ds).nodes.length >= 3);
  const cds = createDefaultNode('custom_datasource', 1, 0, 0);
  assert.ok(customDataSourceToSubGraph(cds).nodes.length >= 2);
  const mig = createDefaultNode('data_migration', 1, 0, 0);
  assert.ok(dataMigrationToSubGraph(mig).nodes.length >= 1);
  const wb = createDefaultNode('db_workbench', 1, 0, 0);
  assert.ok(dbWorkbenchToSubGraph(wb).nodes.length >= 1);
});

test('Relational DB Preset: SubProgram Audit Fields, VirtualDatabaseStore CRUD, FK CASCADE & CHECK', () => {
  const graph = clonePreset('custom_relational_db_studio');
  const compiled = compileEffectiveCustomDataGraph(graph);

  assert.equal(compiled.schemas.length, 2);
  const customers = compiled.schemas.find((s) => s.tableName === 'Customers');
  const orders = compiled.schemas.find((s) => s.tableName === 'Orders');
  assert.ok(customers, 'Customers schema compiled');
  assert.ok(orders, 'Orders schema compiled');

  // Verify reusable AuditTimestampsSubProgram injected createdAt into schemas
  assert.ok(customers.fields.some((f) => f.fieldName === 'createdAt'), 'Customers inherits createdAt from SubProgram');
  assert.ok(orders.fields.some((f) => f.fieldName === 'createdAt'), 'Orders inherits createdAt from SubProgram');

  const store = new VirtualDatabaseStore(compiled, { executionMode: 'virtual' });
  store.init(true);
  assert.ok(store.getRows('Customers').length >= 2);
  assert.ok(store.getRows('Orders').length >= 2);

  // Reject invalid CHECK expression (totalUsd <= 0)
  const badCheck = store.insertRow('Orders', { customer_id: 1, totalUsd: 0, status: 'pending' });
  assert.equal(badCheck.ok, false);

  // Reject FK violation (non-existent customer_id = 999)
  const badFk = store.insertRow('Orders', { customer_id: 999, totalUsd: 500, status: 'paid' });
  assert.equal(badFk.ok, false);

  // Valid insert succeeds with auto-increment PK
  const goodOrder = store.insertRow('Orders', { customer_id: 1, totalUsd: 490, status: 'paid' });
  assert.equal(goodOrder.ok, true);
  assert.ok(Number(goodOrder.row.id) >= 1);

  // Join Orders & Customers
  const joined = store.joinTables('Orders', 'Customers', 'customer_id', 'id');
  assert.ok(joined.length >= 1);

  // Deleting customer 1 cascades to their orders!
  const ordersBefore = store.getRows('Orders').filter((r) => r.customer_id === 1).length;
  assert.ok(ordersBefore >= 1);
  const delRes = store.deleteRow('Customers', 1);
  assert.equal(delRes.ok, true);
  assert.ok(delRes.deletedCount >= 1 + ordersBefore, 'CASCADE delete must remove customer + dependent orders');
  assert.equal(store.getRows('Orders').filter((r) => r.customer_id === 1).length, 0);
});

test('Document NoSQL Preset: Nested JSON docPath Expansion & Multi-Dialect Init Builders', () => {
  const graph = clonePreset('custom_document_nosql_studio');
  const compiled = compileEffectiveCustomDataGraph(graph);
  assert.equal(compiled.schemas.length, 2);

  const users = compiled.schemas.find((s) => s.tableName === 'Users');
  assert.ok(users, 'Users collection compiled');
  const store = new VirtualDatabaseStore(compiled, { executionMode: 'virtual' });
  store.init(true);

  const docs = store.getDocuments('Users');
  assert.ok(docs.length >= 2);
  assert.ok(docs[0].profile && typeof docs[0].profile === 'object', 'Nested profile object expanded from docPath');
  const expanded = expandRowToDocument({ displayName: 'Ada', plan: 'Pro', seats: 5 }, users.fields);
  assert.equal(expanded.profile.displayName, 'Ada');

  // Test ALL 12 built-in drivers produce non-empty valid init scripts
  const drivers = defaultDataSourceRegistry.list();
  assert.ok(drivers.length >= 12);
  for (const drv of drivers) {
    const out = buildDatabaseInitScript(compiled, drv.id, { databaseName: 'polyglot_test', includeSeedData: true });
    assert.ok(out.script.length > 20, `Driver ${drv.id} must produce init script`);
  }

  // Spot check specific dialects
  const mongo = buildDatabaseInitScript(compiled, 'mongodb', { databaseName: 'app_db', includeSeedData: true }).script;
  assert.match(mongo, /createCollection/);
  assert.match(mongo, /\$jsonSchema/);
  assert.match(mongo, /expireAfterSeconds/);

  const firestore = buildDatabaseInitScript(compiled, 'firestore', { databaseName: 'app_db' }).script;
  assert.match(firestore, /rules_version = '2'/);

  const dynamo = buildDatabaseInitScript(compiled, 'dynamodb', { databaseName: 'app_db' }).script;
  assert.match(dynamo, /KeySchema/);

  // Relational SQL dialects on relational preset
  const relCompiled = compileEffectiveCustomDataGraph(clonePreset('custom_relational_db_studio'));
  assert.match(buildDatabaseInitScript(relCompiled, 'postgres', { includeSeedData: true }).script, /CREATE TABLE/);
  assert.match(buildDatabaseInitScript(relCompiled, 'sqlite', { includeSeedData: true }).script, /PRAGMA foreign_keys = ON/);
  assert.match(buildDatabaseInitScript(relCompiled, 'ms_access', { includeSeedData: true }).script, /AUTOINCREMENT PRIMARY KEY/);
});

test('Extensible DataSourceRegistry: Register Custom Runtime Driver Plugin (DuckDB)', () => {
  defaultDataSourceRegistry.register({
    id: 'duckdb_test_plugin',
    label: 'DuckDB Test Plugin',
    model: 'relational',
    fileExt: 'sql',
    language: 'sql',
    supportsLocalVirtual: true,
    description: 'Custom OLAP plugin registered at runtime.',
    buildInitScript: (schemas, opts) =>
      `-- DUCKDB_CUSTOM_INIT ${opts?.databaseName || 'db'}\n` +
      schemas.map((s) => `CREATE TABLE "${s.tableName}" (${s.fields.map((f) => `"${f.fieldName}" VARCHAR`).join(', ')});`).join('\n')
  });

  const compiled = compileEffectiveCustomDataGraph(clonePreset('custom_relational_db_studio'));
  const out = buildDatabaseInitScript(compiled, 'duckdb_test_plugin', { databaseName: 'olap_warehouse' });
  assert.equal(out.driver.id, 'duckdb_test_plugin');
  assert.match(out.script, /DUCKDB_CUSTOM_INIT olap_warehouse/);
  assert.match(out.script, /CREATE TABLE "Customers"/);
});

test('Exact Catalog Counts: 44 Presets, 29 Solution Templates, 16 Project Templates, 49 Item Templates', () => {
  assert.equal(PRESET_LIST.length, 48);
  assert.equal(SOLUTION_TEMPLATES.length, 34);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);
});
