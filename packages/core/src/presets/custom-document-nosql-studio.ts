import type { PresetDefinition } from '../types.js';

/**
 * Visual Document / NoSQL Database & Extensible Custom Adapter Studio:
 *   - Users & Workspaces document collections with nested `docPath` fields (`profile.plan`, `billing.seats`, `settings.region`)
 *   - Document ref_id relations, unique + TTL + GIN JSON indexes
 *   - MongoDB (`mongosh` $jsonSchema), Cloud Firestore Rules, AWS DynamoDB JSON, IndexedDB & Local Browser Storage!
 */
export const CUSTOM_DOCUMENT_NOSQL_STUDIO_PRESET: PresetDefinition = {
  key: 'custom_document_nosql_studio',
  label: 'Visual Document / NoSQL Database Studio (MongoDB · Firestore · DynamoDB · Local)',
  title: 'VisualDocumentNoSqlStudio',
  nodes: [
    // Users Document Collection (drill-down subGraph with nested JSON paths + TTL + unique index)
    {
      id: 'doc_users',
      category: 'data',
      kind: 'data_schema',
      name: 'UsersCollection',
      schemaModel: 'document',
      tableName: 'Users',
      namespace: 'saas_docs',
      description: 'Document collection with nested profile.* and billing.* JSON paths',
      subGraph: {
        title: 'Users Document Schema Fields',
        nodes: [
          { id: 'df_uid', category: 'data', kind: 'schema_field', name: 'DocId', fieldName: 'id', fieldType: 'String', primaryKey: true, nullable: false, unique: true, x: 60, y: 40 },
          { id: 'df_uname', category: 'data', kind: 'schema_field', name: 'DisplayName', fieldName: 'displayName', fieldType: 'String', docPath: 'profile.displayName', nullable: false, x: 60, y: 160 },
          { id: 'df_uplan', category: 'data', kind: 'schema_field', name: 'PlanTier', fieldName: 'plan', fieldType: 'String', docPath: 'profile.plan', nullable: false, defaultValue: 'Enterprise', x: 60, y: 280 },
          { id: 'df_useats', category: 'data', kind: 'schema_field', name: 'LicensedSeats', fieldName: 'seats', fieldType: 'Nat', docPath: 'billing.seats', nullable: false, defaultValue: '25', x: 60, y: 400 },
          { id: 'dix_ttl', category: 'data', kind: 'schema_index', name: 'SessionTtlIdx', indexKind: 'ttl', indexName: 'idx_users_session_ttl', fieldsCsv: 'updatedAt', ttlSeconds: 86400, x: 340, y: 100 },
          {
            id: 'dsd_users',
            category: 'data',
            kind: 'data_seed',
            name: 'UserDocSeeds',
            targetTable: 'Users',
            generatorPattern: 'static',
            virtualCount: 2,
            rows: [
              { id: 'usr_1', displayName: 'Elena Vance', plan: 'Enterprise', seats: 60 },
              { id: 'usr_2', displayName: 'Marcus Chen', plan: 'Team', seats: 12 }
            ],
            x: 340,
            y: 250
          }
        ],
        edges: []
      },
      x: 320,
      y: 40
    },
    // Main-canvas atomic document fields for Workspaces collection
    { id: 'df_wid', category: 'data', kind: 'schema_field', name: 'WorkspaceId', fieldName: 'id', fieldType: 'String', primaryKey: true, nullable: false, unique: true, x: 30, y: 210 },
    { id: 'df_wowner', category: 'data', kind: 'schema_field', name: 'OwnerRef', fieldName: 'ownerId', fieldType: 'Ref', nullable: false, indexed: true, x: 30, y: 330 },
    { id: 'df_wname', category: 'data', kind: 'schema_field', name: 'WorkspaceTitle', fieldName: 'title', fieldType: 'String', nullable: false, x: 30, y: 450 },
    { id: 'df_wreg', category: 'data', kind: 'schema_field', name: 'RegionPath', fieldName: 'region', fieldType: 'String', docPath: 'settings.region', nullable: false, defaultValue: 'eu-west-1', x: 30, y: 570 },
    {
      id: 'dr_ws_user',
      category: 'data',
      kind: 'schema_relation',
      name: 'WorkspaceOwnerRef',
      relationKind: 'ref_id',
      sourceField: 'ownerId',
      targetTable: 'Users',
      targetField: 'id',
      onDelete: 'cascade',
      description: 'Document reference linking Workspaces.ownerId -> Users.id',
      x: 320,
      y: 260
    },
    {
      id: 'dix_gin',
      category: 'data',
      kind: 'schema_index',
      name: 'WorkspaceFullTextIdx',
      indexKind: 'fulltext',
      indexName: 'idx_workspaces_text',
      fieldsCsv: 'title',
      x: 320,
      y: 400
    },
    {
      id: 'dsd_ws',
      category: 'data',
      kind: 'data_seed',
      name: 'WorkspaceDocSeeds',
      targetTable: 'Workspaces',
      generatorPattern: 'static',
      virtualCount: 2,
      rows: [
        { id: 'ws_alpha', ownerId: 'usr_1', title: 'Formal Cloud Core', region: 'us-east-1' },
        { id: 'ws_beta', ownerId: 'usr_2', title: 'EU Analytics Hub', region: 'eu-west-1' }
      ],
      x: 320,
      y: 530
    },
    {
      id: 'doc_workspaces',
      category: 'data',
      kind: 'data_schema',
      name: 'WorkspacesCollection',
      schemaModel: 'document',
      tableName: 'Workspaces',
      namespace: 'saas_docs',
      description: 'Document collection with nested settings.region & ref_id to Users',
      x: 620,
      y: 290
    },
    // Extensible Document CustomDataSource (MongoDB / Firestore / DynamoDB / Local Browser / Virtual)
    {
      id: 'cds_doc',
      category: 'data',
      kind: 'custom_datasource',
      name: 'PolyglotDocumentDB',
      driverKind: 'mongodb',
      executionMode: 'local_browser',
      adapterId: 'mongodb',
      databaseName: 'SaasDocDB',
      connectionUri: 'mongodb://localhost:27017/SaasDocDB',
      storageKey: 'leanui_saas_doc_db',
      autoInit: true,
      description: 'Local persisted Document DB with instant MongoDB, Firestore, DynamoDB & IndexedDB init builders',
      x: 920,
      y: 120
    },
    {
      id: 'dm_doc_init',
      category: 'data',
      kind: 'data_migration',
      name: 'InitMongoSchema',
      version: '001_nosql_init',
      targetDialect: 'mongodb',
      includeSeedData: true,
      dropIfExists: false,
      x: 920,
      y: 320
    },
    { id: 'v_root', category: 'view', kind: 'container', name: 'NoSqlDbRoot', tag: 'main', layout: 'col', styleVariant: 'card', x: 1220, y: 40 },
    {
      id: 'v_wb',
      category: 'view',
      kind: 'db_workbench',
      name: 'NoSqlDbWorkbench',
      title: 'Visual Document / NoSQL Database Studio (MongoDB · Firestore · DynamoDB)',
      subtitle: 'Nested JSON Document Tree, Local Browser Persistence, Schema Validation & Multi-NoSQL Init Scripts',
      defaultTab: 'tables',
      allowCrud: true,
      showDocumentJson: true,
      allowExportScript: true,
      accentHex: '#7c3aed',
      ariaLabel: 'Visual Document Database Workbench',
      x: 1500,
      y: 120
    }
  ],
  edges: [
    { id: 'de_1', fromNode: 'df_wid', fromPort: 'field', toNode: 'doc_workspaces', toPort: 'fields' },
    { id: 'de_2', fromNode: 'df_wowner', fromPort: 'field', toNode: 'doc_workspaces', toPort: 'fields' },
    { id: 'de_3', fromNode: 'df_wname', fromPort: 'field', toNode: 'doc_workspaces', toPort: 'fields' },
    { id: 'de_4', fromNode: 'df_wreg', fromPort: 'field', toNode: 'doc_workspaces', toPort: 'fields' },
    { id: 'de_5', fromNode: 'doc_users', fromPort: 'schema', toNode: 'dr_ws_user', toPort: 'target' },
    { id: 'de_6', fromNode: 'dr_ws_user', fromPort: 'constraint', toNode: 'doc_workspaces', toPort: 'constraints' },
    { id: 'de_7', fromNode: 'dix_gin', fromPort: 'constraint', toNode: 'doc_workspaces', toPort: 'constraints' },
    { id: 'de_8', fromNode: 'dsd_ws', fromPort: 'rows', toNode: 'doc_workspaces', toPort: 'seeds' },
    { id: 'de_9', fromNode: 'doc_users', fromPort: 'schema', toNode: 'cds_doc', toPort: 'schemas' },
    { id: 'de_10', fromNode: 'doc_workspaces', fromPort: 'schema', toNode: 'cds_doc', toPort: 'schemas' },
    { id: 'de_11', fromNode: 'doc_users', fromPort: 'schema', toNode: 'dm_doc_init', toPort: 'schemas' },
    { id: 'de_12', fromNode: 'doc_workspaces', fromPort: 'schema', toNode: 'dm_doc_init', toPort: 'schemas' },
    { id: 'de_13', fromNode: 'cds_doc', fromPort: 'adapter', toNode: 'dm_doc_init', toPort: 'adapter' },
    { id: 'de_14', fromNode: 'v_root', fromPort: 'children', toNode: 'v_wb', toPort: 'parent' },
    { id: 'de_15', fromNode: 'cds_doc', fromPort: 'adapter', toNode: 'v_wb', toPort: 'adapter' },
    { id: 'de_16', fromNode: 'doc_users', fromPort: 'schema', toNode: 'v_wb', toPort: 'schemas' },
    { id: 'de_17', fromNode: 'doc_workspaces', fromPort: 'schema', toNode: 'v_wb', toPort: 'schemas' }
  ]
};
