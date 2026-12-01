import { ExprEngine } from '../expr/index.js';
import type {
  CustomDataDriverKind,
  CustomDataExecutionMode,
  CustomDataSourceNode,
  DataMigrationNode,
  DataSchemaModel,
  DataSchemaNode,
  DataSeedNode,
  DbWorkbenchNode,
  GraphNode,
  RuntimePrimitive,
  RuntimeRecord,
  SchemaFieldNode,
  SchemaFieldType,
  SchemaIndexNode,
  SchemaRelationNode,
  SpecGraph
} from '../types.js';

/* =========================================================================
 * 1. COMPILED VISUAL SCHEMA & CUSTOM DATA SOURCE IR
 * ========================================================================= */

export interface CompiledDataSchema {
  id: string;
  name: string;
  tableName: string;
  namespace: string;
  schemaModel: DataSchemaModel;
  description: string;
  fields: SchemaFieldNode[];
  relations: SchemaRelationNode[];
  indexes: SchemaIndexNode[];
  seedRows: RuntimeRecord[];
  primaryKeyField: string;
}

export interface EffectiveCustomDataGraph {
  schemas: CompiledDataSchema[];
  schemaNodes: DataSchemaNode[];
  fields: SchemaFieldNode[];
  relations: SchemaRelationNode[];
  indexes: SchemaIndexNode[];
  seeds: DataSeedNode[];
  dataSources: CustomDataSourceNode[];
  migrations: DataMigrationNode[];
  workbenches: DbWorkbenchNode[];
  allNodes: GraphNode[];
}

function generateVirtualSeedRows(seed: DataSeedNode, fields: SchemaFieldNode[]): RuntimeRecord[] {
  if (seed.generatorPattern === 'static' || (seed.rows && seed.rows.length > 0 && seed.generatorPattern !== 'sequential')) {
    return (seed.rows || []).map((r) => ({ ...r }));
  }
  const count = Math.max(1, Math.min(50, seed.virtualCount || 3));
  const sampleNames = ['Ada Lovelace', 'Alan Turing', 'Grace Hopper', 'Emmy Noether', 'Donald Knuth', 'Barbara Liskov'];
  const samplePlans = ['Starter', 'Team', 'Enterprise'];
  const out: RuntimeRecord[] = [];
  for (let i = 1; i <= count; i++) {
    const rec: RuntimeRecord = {};
    for (const f of fields) {
      const k = f.fieldName;
      if (f.primaryKey || k === 'id') rec[k] = i;
      else if (f.fieldType === 'Bool') rec[k] = i % 2 === 1;
      else if (f.fieldType === 'Nat' || f.fieldType === 'Int') rec[k] = i * 100;
      else if (k.toLowerCase().includes('email')) rec[k] = `user${i}@leanui.dev`;
      else if (k.toLowerCase().includes('plan') || k.toLowerCase().includes('tier')) rec[k] = samplePlans[(i - 1) % samplePlans.length];
      else if (f.fieldType === 'Date') rec[k] = `2026-12-0${Math.min(9, i)}`;
      else rec[k] = sampleNames[(i - 1) % sampleNames.length];
    }
    out.push(rec);
  }
  return out;
}

export function compileEffectiveCustomDataGraph(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>
): EffectiveCustomDataGraph {
  const res: EffectiveCustomDataGraph = {
    schemas: [],
    schemaNodes: [],
    fields: [],
    relations: [],
    indexes: [],
    seeds: [],
    dataSources: [],
    migrations: [],
    workbenches: [],
    allNodes: []
  };
  const seen = new Set<string>();

  const walk = (nodes: readonly GraphNode[], depth: number) => {
    if (depth > 6) return;
    for (const n of nodes) {
      if (!seen.has(n.id)) {
        seen.add(n.id);
        if (n.kind === 'schema_field') { res.fields.push(n); res.allNodes.push(n); }
        else if (n.kind === 'schema_relation') { res.relations.push(n); res.allNodes.push(n); }
        else if (n.kind === 'schema_index') { res.indexes.push(n); res.allNodes.push(n); }
        else if (n.kind === 'data_seed') { res.seeds.push(n); res.allNodes.push(n); }
        else if (n.kind === 'data_schema') { res.schemaNodes.push(n); res.allNodes.push(n); }
        else if (n.kind === 'custom_datasource') { res.dataSources.push(n); res.allNodes.push(n); }
        else if (n.kind === 'data_migration') { res.migrations.push(n); res.allNodes.push(n); }
        else if (n.kind === 'db_workbench') { res.workbenches.push(n); res.allNodes.push(n); }
      }
      if ('subGraph' in n && n.subGraph?.nodes?.length) {
        walk(n.subGraph.nodes, depth + 1);
      }
    }
  };
  walk(graph.nodes, 0);

  // Compile each DataSchemaNode by collecting wired fields/relations/indexes/seeds + subGraph + wired SubPrograms!
  const collectForSchema = (schemaNode: DataSchemaNode, scope: Pick<SpecGraph, 'nodes' | 'edges'>): CompiledDataSchema => {
    const fields: SchemaFieldNode[] = [];
    const relations: SchemaRelationNode[] = [];
    const indexes: SchemaIndexNode[] = [];
    const seedNodes: DataSeedNode[] = [];
    const seenFieldNames = new Set<string>();

    const absorbNode = (n: GraphNode, depth: number) => {
      if (depth > 5) return;
      if (n.kind === 'schema_field') {
        if (!seenFieldNames.has(n.fieldName)) {
          seenFieldNames.add(n.fieldName);
          fields.push(n);
        }
      } else if (n.kind === 'schema_relation') {
        if (!relations.some((r) => r.id === n.id)) relations.push(n);
      } else if (n.kind === 'schema_index') {
        if (!indexes.some((ix) => ix.id === n.id)) indexes.push(n);
      } else if (n.kind === 'data_seed') {
        if (!seedNodes.some((sd) => sd.id === n.id)) seedNodes.push(n);
      } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
        n.subGraph.nodes.forEach((sn) => absorbNode(sn, depth + 1));
      }
    };

    if (schemaNode.subGraph?.nodes?.length) {
      [...schemaNode.subGraph.nodes].sort((a, b) => a.y - b.y || a.x - b.x).forEach((sn) => absorbNode(sn, 0));
    }

    scope.edges
      .filter((e) => e.toNode === schemaNode.id && (e.toPort === 'fields' || e.toPort === 'constraints' || e.toPort === 'seeds'))
      .map((e) => scope.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is GraphNode => Boolean(n))
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .forEach((n) => absorbNode(n, 0));

    // Also include matching targetTable DataSeedNodes in scope
    for (const sd of res.seeds) {
      if (sd.targetTable && sd.targetTable.toLowerCase() === (schemaNode.tableName || schemaNode.name).toLowerCase()) {
        absorbNode(sd, 0);
      }
    }

    const seedRows: RuntimeRecord[] = [];
    for (const sd of seedNodes) {
      seedRows.push(...generateVirtualSeedRows(sd, fields));
    }

    const pk = fields.find((f) => f.primaryKey)?.fieldName || fields[0]?.fieldName || 'id';
    return {
      id: schemaNode.id,
      name: schemaNode.name,
      tableName: schemaNode.tableName || schemaNode.name,
      namespace: schemaNode.namespace || 'public',
      schemaModel: schemaNode.schemaModel || 'relational',
      description: schemaNode.description || '',
      fields,
      relations,
      indexes,
      seedRows,
      primaryKeyField: pk
    };
  };

  // Search both root and nested subGraphs for DataSchemaNodes
  const findScopeForSchema = (schemaId: string, scope: Pick<SpecGraph, 'nodes' | 'edges'>, depth: number): Pick<SpecGraph, 'nodes' | 'edges'> => {
    if (scope.nodes.some((n) => n.id === schemaId)) return scope;
    if (depth < 5) {
      for (const n of scope.nodes) {
        if ('subGraph' in n && n.subGraph?.nodes?.length) {
          const found = findScopeForSchema(schemaId, n.subGraph, depth + 1);
          if (found.nodes.some((x) => x.id === schemaId)) return found;
        }
      }
    }
    return scope;
  };

  for (const sn of res.schemaNodes) {
    const scope = findScopeForSchema(sn.id, graph, 0);
    res.schemas.push(collectForSchema(sn, scope));
  }

  return res;
}

/* =========================================================================
 * 2. EXTENSIBLE DATA SOURCE DRIVER PLUGIN CONTRACT & REGISTRY
 * ========================================================================= */

export interface InitScriptOptions {
  databaseName?: string;
  includeSeedData?: boolean;
  dropIfExists?: boolean;
  version?: string;
}

export interface DataSourceDriverPlugin {
  id: string;
  label: string;
  model: DataSchemaModel;
  fileExt: string;
  language: 'sql' | 'javascript' | 'json' | 'rules';
  supportsLocalVirtual: boolean;
  description: string;
  buildInitScript: (schemas: readonly CompiledDataSchema[], opts?: InitScriptOptions) => string;
}

function sqlTypeFor(t: SchemaFieldType, dialect: CustomDataDriverKind): string {
  if (dialect === 'postgres') {
    if (t === 'Nat' || t === 'Int') return 'INTEGER';
    if (t === 'Bool') return 'BOOLEAN';
    if (t === 'Date') return 'TIMESTAMPTZ';
    if (t === 'Json' || t === 'Array') return 'JSONB';
    return 'TEXT';
  }
  if (dialect === 'mysql') {
    if (t === 'Nat' || t === 'Int') return 'INT';
    if (t === 'Bool') return 'TINYINT(1)';
    if (t === 'Date') return 'DATETIME';
    if (t === 'Json' || t === 'Array') return 'JSON';
    return 'VARCHAR(255)';
  }
  if (dialect === 'sqlserver') {
    if (t === 'Nat' || t === 'Int') return 'INT';
    if (t === 'Bool') return 'BIT';
    if (t === 'Date') return 'DATETIME2';
    return 'NVARCHAR(MAX)';
  }
  if (dialect === 'ms_access') {
    if (t === 'Nat' || t === 'Int') return 'LONG';
    if (t === 'Bool') return 'YESNO';
    if (t === 'Date') return 'DATETIME';
    return 'TEXT(255)';
  }
  // sqlite default
  if (t === 'Nat' || t === 'Int') return 'INTEGER';
  if (t === 'Bool') return 'INTEGER';
  return 'TEXT';
}

function sqlLiteral(v: RuntimePrimitive | undefined): string {
  if (v === undefined || v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  return `'${String(v).replace(/'/g, "''")}'`;
}

function buildSqlInitScript(
  schemas: readonly CompiledDataSchema[],
  dialect: CustomDataDriverKind,
  opts: InitScriptOptions = {}
): string {
  const lines: string[] = [
    `-- =========================================================================`,
    `-- LeanUI Database Init Script (${dialect.toUpperCase()}) · DB: ${opts.databaseName || 'LeanAppDB'}`,
    `-- Migration: ${opts.version || '001_init_schema'} · Tables: ${schemas.length}`,
    `-- =========================================================================`
  ];
  if (dialect === 'sqlite') lines.push('PRAGMA foreign_keys = ON;');
  lines.push('');

  for (const s of schemas) {
    if (opts.dropIfExists) {
      lines.push(`DROP TABLE IF EXISTS ${s.tableName};`);
    }
    const cols: string[] = s.fields.map((f) => {
      const parts = [`  ${f.fieldName}`];
      if (f.primaryKey && f.autoIncrement && dialect === 'postgres') {
        parts.push('SERIAL PRIMARY KEY');
      } else if (f.primaryKey && f.autoIncrement && dialect === 'ms_access') {
        parts.push('AUTOINCREMENT PRIMARY KEY');
      } else {
        parts.push(sqlTypeFor(f.fieldType, dialect));
        if (f.primaryKey) {
          parts.push('PRIMARY KEY');
          if (f.autoIncrement && dialect === 'sqlite') parts.push('AUTOINCREMENT');
          if (f.autoIncrement && dialect === 'mysql') parts.push('AUTO_INCREMENT');
          if (f.autoIncrement && dialect === 'sqlserver') parts.push('IDENTITY(1,1)');
        }
      }
      if (!f.nullable && !f.primaryKey) parts.push('NOT NULL');
      if (f.unique && !f.primaryKey) parts.push('UNIQUE');
      if (f.defaultValue !== undefined && f.defaultValue !== '') {
        parts.push(`DEFAULT ${f.fieldType === 'String' || f.fieldType === 'Date' ? sqlLiteral(f.defaultValue) : f.defaultValue}`);
      }
      return parts.join(' ');
    });

    for (const rel of s.relations) {
      if (rel.relationKind === 'embed_doc') continue;
      const onDel = rel.onDelete === 'cascade' ? 'ON DELETE CASCADE' : rel.onDelete === 'set_null' ? 'ON DELETE SET NULL' : 'ON DELETE RESTRICT';
      cols.push(`  FOREIGN KEY (${rel.sourceField}) REFERENCES ${rel.targetTable}(${rel.targetField}) ${onDel}`);
    }

    for (const ix of s.indexes) {
      if (ix.indexKind === 'check_expr' && ix.checkExpr?.trim()) {
        cols.push(`  CONSTRAINT ${ix.indexName} CHECK (${ix.checkExpr})`);
      }
    }

    lines.push(`CREATE TABLE IF NOT EXISTS ${s.tableName} (`);
    lines.push(cols.join(',\n'));
    lines.push(`);`);

    for (const ix of s.indexes) {
      if (ix.indexKind === 'check_expr' || ix.indexKind === 'ttl') continue;
      const uniq = ix.indexKind === 'unique' ? 'UNIQUE ' : '';
      const using = ix.indexKind === 'gin_json' && dialect === 'postgres' ? ' USING GIN' : '';
      lines.push(`CREATE ${uniq}INDEX IF NOT EXISTS ${ix.indexName} ON ${s.tableName}${using} (${ix.fieldsCsv});`);
    }

    if (opts.includeSeedData !== false && s.seedRows.length > 0) {
      lines.push(`-- Seed rows for ${s.tableName} (${s.seedRows.length})`);
      const colNames = s.fields.length ? s.fields.map((f) => f.fieldName) : Object.keys(s.seedRows[0]);
      for (const row of s.seedRows) {
        const vals = colNames.map((k) => sqlLiteral(row[k]));
        lines.push(`INSERT INTO ${s.tableName} (${colNames.join(', ')}) VALUES (${vals.join(', ')});`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

function buildMongoInitScript(schemas: readonly CompiledDataSchema[], opts: InitScriptOptions = {}): string {
  const lines: string[] = [
    `// =========================================================================`,
    `// LeanUI MongoDB Initialization Script (mongosh) · DB: ${opts.databaseName || 'LeanDocDB'}`,
    `// =========================================================================`,
    `const db = connect("mongodb://localhost:27017/${opts.databaseName || 'LeanDocDB'}");`,
    ''
  ];
  for (const s of schemas) {
    const props: Record<string, { bsonType: string }> = {};
    const required: string[] = [];
    for (const f of s.fields) {
      const bsonType =
        f.fieldType === 'Nat' || f.fieldType === 'Int'
          ? 'int'
          : f.fieldType === 'Bool'
            ? 'bool'
            : f.fieldType === 'Array'
              ? 'array'
              : f.fieldType === 'Json'
                ? 'object'
                : 'string';
      props[f.docPath || f.fieldName] = { bsonType };
      if (!f.nullable) required.push(f.docPath || f.fieldName);
    }
    if (opts.dropIfExists) lines.push(`db.${s.tableName}.drop();`);
    lines.push(`db.createCollection(${JSON.stringify(s.tableName)}, {`);
    lines.push(`  validator: { $jsonSchema: ${JSON.stringify({ bsonType: 'object', required, properties: props }, null, 2)} }`);
    lines.push(`});`);
    for (const ix of s.indexes) {
      const keys: Record<string, number | string> = {};
      ix.fieldsCsv.split(',').map((k) => k.trim()).filter(Boolean).forEach((k) => {
        keys[k] = ix.indexKind === 'fulltext' ? 'text' : 1;
      });
      const optsObj: Record<string, unknown> = { name: ix.indexName };
      if (ix.indexKind === 'unique') optsObj.unique = true;
      if (ix.indexKind === 'ttl' && ix.ttlSeconds) optsObj.expireAfterSeconds = ix.ttlSeconds;
      lines.push(`db.${s.tableName}.createIndex(${JSON.stringify(keys)}, ${JSON.stringify(optsObj)});`);
    }
    if (opts.includeSeedData !== false && s.seedRows.length > 0) {
      const docs = s.seedRows.map((r) => expandRowToDocument(r, s.fields));
      lines.push(`db.${s.tableName}.insertMany(${JSON.stringify(docs, null, 2)});`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function buildFirestoreInitScript(schemas: readonly CompiledDataSchema[], opts: InitScriptOptions = {}): string {
  const lines: string[] = [
    `// LeanUI Cloud Firestore Security Rules & Collection Initializer (${opts.databaseName || 'LeanFirestore'})`,
    `rules_version = '2';`,
    `service cloud.firestore {`,
    `  match /databases/{database}/documents {`
  ];
  for (const s of schemas) {
    lines.push(`    match /${s.tableName}/{docId} {`);
    lines.push(`      allow read: if request.auth != null;`);
    const reqChecks = s.fields.filter((f) => !f.nullable && !f.docPath).map((f) => `('${f.fieldName}' in request.resource.data)`);
    lines.push(`      allow write: if request.auth != null${reqChecks.length ? ` && ${reqChecks.join(' && ')}` : ''};`);
    lines.push(`    }`);
  }
  lines.push(`  }`, `}`, '', `// Seed Batch (Firestore Admin SDK / Emulator)`);
  for (const s of schemas) {
    if (opts.includeSeedData !== false && s.seedRows.length > 0) {
      const docs = s.seedRows.map((r) => expandRowToDocument(r, s.fields));
      lines.push(`// Collection: ${s.tableName} (${docs.length} documents)`);
      lines.push(`export const SEED_${s.tableName.toUpperCase()} = ${JSON.stringify(docs, null, 2)};`);
    }
  }
  return lines.join('\n');
}

function buildDynamoDbInitScript(schemas: readonly CompiledDataSchema[], opts: InitScriptOptions = {}): string {
  const tables = schemas.map((s) => ({
    TableName: `${opts.databaseName || 'LeanApp'}_${s.tableName}`,
    BillingMode: 'PAY_PER_REQUEST',
    AttributeDefinitions: [{ AttributeName: s.primaryKeyField, AttributeType: s.fields.find((f) => f.fieldName === s.primaryKeyField)?.fieldType === 'String' ? 'S' : 'N' }],
    KeySchema: [{ AttributeName: s.primaryKeyField, KeyType: 'HASH' }],
    GlobalSecondaryIndexes: s.indexes
      .filter((ix) => ix.indexKind !== 'check_expr' && ix.indexKind !== 'ttl')
      .map((ix) => ({
        IndexName: ix.indexName,
        KeySchema: [{ AttributeName: ix.fieldsCsv.split(',')[0].trim(), KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' }
      })),
    SeedItems: opts.includeSeedData !== false ? s.seedRows.map((r) => expandRowToDocument(r, s.fields)) : []
  }));
  return JSON.stringify({ database: opts.databaseName || 'LeanDynamoDB', version: opts.version || '001', Tables: tables }, null, 2);
}

function buildIndexedDbInitScript(schemas: readonly CompiledDataSchema[], opts: InitScriptOptions = {}): string {
  const lines: string[] = [
    `// LeanUI Browser IndexedDB Initializer · DB: ${opts.databaseName || 'LeanLocalIDB'}`,
    `export function initIndexedDb(dbName = ${JSON.stringify(opts.databaseName || 'LeanLocalIDB')}, version = 1) {`,
    `  return new Promise((resolve, reject) => {`,
    `    const req = indexedDB.open(dbName, version);`,
    `    req.onupgradeneeded = () => {`,
    `      const db = req.result;`
  ];
  for (const s of schemas) {
    lines.push(`      if (!db.objectStoreNames.contains(${JSON.stringify(s.tableName)})) {`);
    lines.push(`        const store = db.createObjectStore(${JSON.stringify(s.tableName)}, { keyPath: ${JSON.stringify(s.primaryKeyField)}, autoIncrement: true });`);
    for (const ix of s.indexes) {
      if (ix.indexKind === 'check_expr' || ix.indexKind === 'ttl') continue;
      const fld = ix.fieldsCsv.split(',')[0].trim();
      lines.push(`        store.createIndex(${JSON.stringify(ix.indexName)}, ${JSON.stringify(fld)}, { unique: ${ix.indexKind === 'unique'} });`);
    }
    lines.push(`      }`);
  }
  lines.push(`    };`, `    req.onsuccess = () => resolve(req.result);`, `    req.onerror = () => reject(req.error);`, `  });`, `}`);
  return lines.join('\n');
}

function buildVirtualStoreScript(schemas: readonly CompiledDataSchema[], opts: InitScriptOptions = {}): string {
  const payload = Object.fromEntries(
    schemas.map((s) => [
      s.tableName,
      {
        model: s.schemaModel,
        primaryKey: s.primaryKeyField,
        fields: s.fields.map((f) => ({ name: f.fieldName, type: f.fieldType, docPath: f.docPath, pk: Boolean(f.primaryKey), unique: Boolean(f.unique) })),
        relations: s.relations.map((r) => ({ kind: r.relationKind, from: r.sourceField, toTable: r.targetTable, toField: r.targetField, onDelete: r.onDelete })),
        rows: opts.includeSeedData !== false ? s.seedRows : []
      }
    ])
  );
  return JSON.stringify({ engine: 'LeanUI Virtual/Local Store', database: opts.databaseName || 'LeanVirtualDB', schemas: payload }, null, 2);
}

export class DataSourceRegistry {
  private drivers = new Map<string, DataSourceDriverPlugin>();

  register(plugin: DataSourceDriverPlugin): void {
    this.drivers.set(plugin.id, plugin);
  }

  get(id: string): DataSourceDriverPlugin | undefined {
    return this.drivers.get(id);
  }

  list(): DataSourceDriverPlugin[] {
    return [...this.drivers.values()];
  }

  has(id: string): boolean {
    return this.drivers.has(id);
  }
}

export const defaultDataSourceRegistry = new DataSourceRegistry();

const BUILTIN_DRIVERS: DataSourceDriverPlugin[] = [
  { id: 'virtual_memory', label: 'Virtual In-Memory DB', model: 'relational', fileExt: 'json', language: 'json', supportsLocalVirtual: true, description: 'Zero-setup reactive in-memory relational & document database with live FK & CHECK enforcement', buildInitScript: buildVirtualStoreScript },
  { id: 'local_storage', label: 'Local Browser Storage DB', model: 'document', fileExt: 'json', language: 'json', supportsLocalVirtual: true, description: 'Persistent browser localStorage store for offline-first local databases', buildInitScript: buildVirtualStoreScript },
  { id: 'indexed_db', label: 'Browser IndexedDB', model: 'document', fileExt: 'js', language: 'javascript', supportsLocalVirtual: true, description: 'Transactional client-side IndexedDB store with object stores & indexes', buildInitScript: buildIndexedDbInitScript },
  { id: 'sqlite', label: 'SQLite 3', model: 'relational', fileExt: 'sql', language: 'sql', supportsLocalVirtual: true, description: 'Embedded relational SQLite 3 database with PRAGMA foreign_keys, indexes & seeds', buildInitScript: (s, o) => buildSqlInitScript(s, 'sqlite', o) },
  { id: 'postgres', label: 'PostgreSQL', model: 'relational', fileExt: 'sql', language: 'sql', supportsLocalVirtual: true, description: 'Production PostgreSQL DDL with SERIAL, JSONB, GIN indexes, FK cascades & seeds', buildInitScript: (s, o) => buildSqlInitScript(s, 'postgres', o) },
  { id: 'mysql', label: 'MySQL 8 (InnoDB)', model: 'relational', fileExt: 'sql', language: 'sql', supportsLocalVirtual: true, description: 'MySQL 8 InnoDB relational DDL with AUTO_INCREMENT, JSON columns & foreign keys', buildInitScript: (s, o) => buildSqlInitScript(s, 'mysql', o) },
  { id: 'sqlserver', label: 'Microsoft SQL Server', model: 'relational', fileExt: 'sql', language: 'sql', supportsLocalVirtual: true, description: 'T-SQL / SQL Server DDL with IDENTITY(1,1), NVARCHAR & referential constraints', buildInitScript: (s, o) => buildSqlInitScript(s, 'sqlserver', o) },
  { id: 'ms_access', label: 'Microsoft Access (ACE/Jet)', model: 'relational', fileExt: 'sql', language: 'sql', supportsLocalVirtual: true, description: 'MS Access DDL with AUTOINCREMENT primary keys, YESNO flags & table relations', buildInitScript: (s, o) => buildSqlInitScript(s, 'ms_access', o) },
  { id: 'mongodb', label: 'MongoDB (Document DB)', model: 'document', fileExt: 'js', language: 'javascript', supportsLocalVirtual: true, description: 'MongoDB mongosh initializer with $jsonSchema validation, TTL/text indexes & insertMany', buildInitScript: buildMongoInitScript },
  { id: 'firestore', label: 'Cloud Firestore (NoSQL)', model: 'document', fileExt: 'rules', language: 'rules', supportsLocalVirtual: true, description: 'Firebase Cloud Firestore Security Rules + document collection seed batches', buildInitScript: buildFirestoreInitScript },
  { id: 'dynamodb', label: 'AWS DynamoDB (NoSQL)', model: 'key_value', fileExt: 'json', language: 'json', supportsLocalVirtual: true, description: 'DynamoDB CreateTable definitions, GSIs & BatchWriteItem seed JSON', buildInitScript: buildDynamoDbInitScript },
  { id: 'custom_adapter', label: 'Custom Extensible Adapter', model: 'document', fileExt: 'json', language: 'json', supportsLocalVirtual: true, description: 'Pluggable custom DataSourceDriverPlugin registered via defaultDataSourceRegistry.register()', buildInitScript: buildVirtualStoreScript }
];

BUILTIN_DRIVERS.forEach((d) => defaultDataSourceRegistry.register(d));

export function buildDatabaseInitScript(
  compiled: EffectiveCustomDataGraph,
  driverId: string,
  opts: InitScriptOptions = {}
): { script: string; driver: DataSourceDriverPlugin } {
  const driver = defaultDataSourceRegistry.get(driverId) ?? defaultDataSourceRegistry.get('virtual_memory')!;
  return {
    driver,
    script: driver.buildInitScript(compiled.schemas, opts)
  };
}

/* =========================================================================
 * 3. DOCUMENT NESTING & VIRTUAL / LOCAL LIVE DATABASE STORE
 * ========================================================================= */

export function expandRowToDocument(
  row: RuntimeRecord,
  fields: readonly SchemaFieldNode[]
): Record<string, unknown> {
  const doc: Record<string, unknown> = {};
  const pathByField = new Map<string, string>();
  for (const f of fields) {
    if (f.docPath && f.docPath.includes('.')) pathByField.set(f.fieldName, f.docPath);
  }
  for (const [k, v] of Object.entries(row)) {
    const dotted = pathByField.get(k);
    if (dotted) {
      const parts = dotted.split('.');
      let cur = doc;
      for (let i = 0; i < parts.length - 1; i++) {
        if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
        cur = cur[parts[i]] as Record<string, unknown>;
      }
      cur[parts[parts.length - 1]] = v;
    } else {
      doc[k] = v;
    }
  }
  return doc;
}

export class VirtualDatabaseStore {
  readonly compiled: EffectiveCustomDataGraph;
  readonly executionMode: CustomDataExecutionMode;
  readonly storageKey: string;
  private tables = new Map<string, RuntimeRecord[]>();

  constructor(
    compiled: EffectiveCustomDataGraph,
    opts: { executionMode?: CustomDataExecutionMode; storageKey?: string } = {}
  ) {
    this.compiled = compiled;
    this.executionMode = opts.executionMode || compiled.dataSources[0]?.executionMode || 'virtual';
    this.storageKey = opts.storageKey || compiled.dataSources[0]?.storageKey || `leanui_local_db_${compiled.dataSources[0]?.databaseName || 'default'}`;
    this.init(false);
  }

  init(forceReset = false): void {
    if (!forceReset && this.executionMode === 'local_browser' && typeof globalThis.localStorage !== 'undefined') {
      try {
        const raw = globalThis.localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, RuntimeRecord[]>;
          this.tables.clear();
          for (const s of this.compiled.schemas) {
            this.tables.set(s.tableName, Array.isArray(parsed[s.tableName]) ? parsed[s.tableName] : s.seedRows.map((r) => ({ ...r })));
          }
          return;
        }
      } catch {
        // fallback to fresh seed init
      }
    }
    this.tables.clear();
    for (const s of this.compiled.schemas) {
      this.tables.set(s.tableName, s.seedRows.map((r) => ({ ...r })));
    }
    this.persist();
  }

  private persist(): void {
    if (this.executionMode === 'local_browser' && typeof globalThis.localStorage !== 'undefined') {
      try {
        const obj: Record<string, RuntimeRecord[]> = {};
        for (const [k, v] of this.tables.entries()) obj[k] = v;
        globalThis.localStorage.setItem(this.storageKey, JSON.stringify(obj));
      } catch {
        // ignore quota errors
      }
    }
  }

  getTableNames(): string[] {
    return this.compiled.schemas.map((s) => s.tableName);
  }

  getRows(tableName: string): RuntimeRecord[] {
    return (this.tables.get(tableName) || []).map((r) => ({ ...r }));
  }

  getDocuments(tableName: string): Array<Record<string, unknown>> {
    const schema = this.compiled.schemas.find((s) => s.tableName === tableName);
    const rows = this.tables.get(tableName) || [];
    return rows.map((r) => expandRowToDocument(r, schema?.fields || []));
  }

  insertRow(tableName: string, input: RuntimeRecord): { ok: boolean; error?: string; row?: RuntimeRecord } {
    const schema = this.compiled.schemas.find((s) => s.tableName === tableName);
    if (!schema) return { ok: false, error: `Unknown table/collection '${tableName}'` };
    const rows = this.tables.get(tableName) || [];
    const rec: RuntimeRecord = { ...input };

    // Auto-increment primary key if omitted
    const pkField = schema.fields.find((f) => f.primaryKey);
    if (pkField && (rec[pkField.fieldName] === undefined || rec[pkField.fieldName] === '')) {
      if (pkField.fieldType === 'Nat' || pkField.fieldType === 'Int') {
        const maxId = rows.reduce((m, r) => Math.max(m, Number(r[pkField.fieldName]) || 0), 0);
        rec[pkField.fieldName] = maxId + 1;
      } else {
        rec[pkField.fieldName] = `${tableName.toLowerCase()}_${rows.length + 1}`;
      }
    }

    // Fill schema field defaultValue when omitted
    for (const f of schema.fields) {
      if ((rec[f.fieldName] === undefined || rec[f.fieldName] === '') && f.defaultValue !== undefined && f.defaultValue !== '') {
        if (f.fieldType === 'Nat' || f.fieldType === 'Int') {
          const num = Number(f.defaultValue);
          rec[f.fieldName] = Number.isFinite(num) ? num : 0;
        } else if (f.fieldType === 'Bool') {
          rec[f.fieldName] = f.defaultValue === 'true' || f.defaultValue === '1';
        } else {
          rec[f.fieldName] = f.defaultValue;
        }
      }
    }

    // PK & Unique checks
    for (const f of schema.fields) {
      if ((f.primaryKey || f.unique) && rec[f.fieldName] !== undefined) {
        if (rows.some((r) => r[f.fieldName] === rec[f.fieldName])) {
          return { ok: false, error: `Unique/PK violation on ${tableName}.${f.fieldName} = ${String(rec[f.fieldName])}` };
        }
      }
      if (!f.nullable && (rec[f.fieldName] === undefined || rec[f.fieldName] === '')) {
        return { ok: false, error: `NOT NULL violation: ${tableName}.${f.fieldName} is required` };
      }
    }

    // Foreign-key referential integrity check
    for (const rel of schema.relations) {
      if (rel.relationKind === 'embed_doc') continue;
      const fkVal = rec[rel.sourceField];
      if (fkVal !== undefined && fkVal !== '') {
        const targetRows = this.tables.get(rel.targetTable);
        if (targetRows && !targetRows.some((tr) => tr[rel.targetField] === fkVal)) {
          return { ok: false, error: `Foreign key violation: ${tableName}.${rel.sourceField} (${String(fkVal)}) not found in ${rel.targetTable}.${rel.targetField}` };
        }
      }
    }

    // CHECK expression constraints
    for (const ix of schema.indexes) {
      if (ix.indexKind === 'check_expr' && ix.checkExpr?.trim()) {
        try {
          const ast = ExprEngine.parse(ix.checkExpr);
          const ok = Boolean(ExprEngine.evaluate(ast, rec, {}));
          if (!ok) return { ok: false, error: `CHECK constraint '${ix.indexName}' failed (${ix.checkExpr})` };
        } catch {
          // caught by verifier CDS003
        }
      }
    }

    rows.push(rec);
    this.tables.set(tableName, rows);
    this.persist();
    return { ok: true, row: { ...rec } };
  }

  deleteRow(tableName: string, pkVal: RuntimePrimitive): { ok: boolean; error?: string; deletedCount: number } {
    const schema = this.compiled.schemas.find((s) => s.tableName === tableName);
    if (!schema) return { ok: false, error: `Unknown table '${tableName}'`, deletedCount: 0 };
    const pkKey = schema.primaryKeyField;

    // Enforce referencing child FK policies (restrict / cascade / set_null)
    let cascadedCount = 0;
    for (const child of this.compiled.schemas) {
      for (const rel of child.relations) {
        if (rel.targetTable === tableName && rel.targetField === pkKey && rel.relationKind !== 'embed_doc') {
          const childRows = this.tables.get(child.tableName) || [];
          const matches = childRows.filter((cr) => cr[rel.sourceField] === pkVal);
          if (matches.length > 0) {
            if (rel.onDelete === 'restrict') {
              return { ok: false, error: `RESTRICT: ${child.tableName} still references ${tableName}.${pkKey}=${String(pkVal)}`, deletedCount: 0 };
            }
            if (rel.onDelete === 'cascade') {
              cascadedCount += matches.length;
              this.tables.set(child.tableName, childRows.filter((cr) => cr[rel.sourceField] !== pkVal));
            } else if (rel.onDelete === 'set_null') {
              matches.forEach((m) => { m[rel.sourceField] = ''; });
            }
          }
        }
      }
    }

    const rows = this.tables.get(tableName) || [];
    const next = rows.filter((r) => r[pkKey] !== pkVal);
    const deletedCount = rows.length - next.length + cascadedCount;
    this.tables.set(tableName, next);
    this.persist();
    return { ok: true, deletedCount };
  }

  joinTables(leftTable: string, rightTable: string, fkField: string): RuntimeRecord[] {
    const rightSchema = this.compiled.schemas.find((s) => s.tableName === rightTable);
    const leftRows = this.tables.get(leftTable) || [];
    const rightRows = this.tables.get(rightTable) || [];
    const rightPk = rightSchema?.primaryKeyField || 'id';
    return leftRows.map((lr) => {
      const match = rightRows.find((rr) => rr[rightPk] === lr[fkField]);
      if (!match) return { ...lr };
      const merged: RuntimeRecord = { ...lr };
      for (const [k, v] of Object.entries(match)) {
        merged[`${rightTable}_${k}`] = v;
      }
      return merged;
    });
  }
}

/* =========================================================================
 * 4. BIDIRECTIONAL "⇄ TO NODES" CONVERTERS FOR SCHEMA & CUSTOM DATA NODES
 * ========================================================================= */

export function dataSchemaToSubGraph(node: DataSchemaNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.tableName || node.name} Schema Fields`,
    nodes: [
      { id: `${node.id}_id`, category: 'data', kind: 'schema_field', name: 'IdField', fieldName: 'id', fieldType: 'Nat', primaryKey: true, autoIncrement: true, nullable: false, unique: true, indexed: true, x: 60, y: 50 },
      { id: `${node.id}_name`, category: 'data', kind: 'schema_field', name: 'NameField', fieldName: 'name', fieldType: 'String', nullable: false, x: 60, y: 185 },
      { id: `${node.id}_seed`, category: 'data', kind: 'data_seed', name: 'InitialSeeds', targetTable: node.tableName, generatorPattern: 'static', virtualCount: 2, rows: [{ id: 1, name: 'Sample Alpha' }, { id: 2, name: 'Sample Beta' }], x: 60, y: 320 }
    ],
    edges: []
  };
}

export function customDataSourceToSubGraph(node: CustomDataSourceNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const tblId = `${node.id}_tbl`;
  const fldId = `${node.id}_fld`;
  return {
    title: `${node.databaseName || node.name} Schemas`,
    nodes: [
      { id: fldId, category: 'data', kind: 'schema_field', name: 'IdCol', fieldName: 'id', fieldType: 'Nat', primaryKey: true, autoIncrement: true, nullable: false, x: 60, y: 70 },
      { id: tblId, category: 'data', kind: 'data_schema', name: 'ItemsTable', schemaModel: node.driverKind === 'mongodb' || node.driverKind === 'firestore' ? 'document' : 'relational', tableName: 'Items', namespace: 'public', x: 340, y: 70 }
    ],
    edges: [{ id: `${node.id}_e1`, fromNode: fldId, fromPort: 'field', toNode: tblId, toPort: 'fields' }]
  };
}

export function dataMigrationToSubGraph(node: DataMigrationNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.version || node.name} Migration Steps`,
    nodes: [
      { id: `${node.id}_ix`, category: 'data', kind: 'schema_index', name: 'PrimaryLookupIdx', indexKind: 'btree', indexName: 'idx_primary_lookup', fieldsCsv: 'id', x: 80, y: 80 }
    ],
    edges: []
  };
}

export function dbWorkbenchToSubGraph(node: DbWorkbenchNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  return {
    title: `${node.name} Embedded Database`,
    nodes: [
      { id: `${node.id}_ds`, category: 'data', kind: 'custom_datasource', name: 'LocalVirtualDb', driverKind: 'virtual_memory', executionMode: 'virtual', adapterId: 'virtual_memory', databaseName: 'WorkbenchDB', connectionUri: 'virtual://WorkbenchDB', autoInit: true, x: 80, y: 80 }
    ],
    edges: []
  };
}
