import type { PresetDefinition } from '../types.js';

/**
 * Visual Relational Database & Custom SQL Data Source Studio:
 *   - Reusable AuditTimestampsSubProgram exporting SchemaField
 *   - CustomersSchema (drill-down subGraph) + OrdersSchema (main-canvas atomic fields, FK CASCADE, CHECK constraint)
 *   - Extensible CustomDataSource (Virtual / Local / PostgreSQL / SQLite / MySQL / SQL Server / MS Access)
 *   - DataMigration initializer + Interactive DbWorkbench surface
 */
export const CUSTOM_RELATIONAL_DB_STUDIO_PRESET: PresetDefinition = {
  key: 'custom_relational_db_studio',
  label: 'Visual Relational Database & Custom SQL Schema Studio (Virtual / Local / Init)',
  title: 'VisualRelationalDbStudio',
  nodes: [
    // Reusable Sub-Program exporting atomic audit SchemaFields!
    {
      id: 'sub_audit',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'AuditTimestampsSubProgram',
      description: 'Reusable Sub-Program exporting createdAt SchemaField across multiple visual tables',
      subGraph: {
        title: 'AuditTimestampsSubProgram',
        nodes: [
          { id: 'sf_created', category: 'data', kind: 'schema_field', name: 'CreatedAtCol', fieldName: 'createdAt', fieldType: 'Date', nullable: false, defaultValue: '2026-12-01', x: 60, y: 70 }
        ],
        edges: []
      },
      x: 30,
      y: 30
    },
    // Customers Table Schema (with drill-down subGraph containing atomic fields, unique index & seed rows!)
    {
      id: 'ds_customers',
      category: 'data',
      kind: 'data_schema',
      name: 'CustomersSchema',
      schemaModel: 'relational',
      tableName: 'Customers',
      namespace: 'commerce',
      description: 'Relational Customers table (double-click ↗ to inspect atomic columns & unique email index)',
      subGraph: {
        title: 'Customers Table Atomic Fields',
        nodes: [
          { id: 'sf_cid', category: 'data', kind: 'schema_field', name: 'CustomerId', fieldName: 'id', fieldType: 'Nat', primaryKey: true, autoIncrement: true, nullable: false, unique: true, indexed: true, x: 60, y: 40 },
          { id: 'sf_cname', category: 'data', kind: 'schema_field', name: 'CustomerName', fieldName: 'name', fieldType: 'String', nullable: false, x: 60, y: 160 },
          { id: 'sf_cemail', category: 'data', kind: 'schema_field', name: 'CustomerEmail', fieldName: 'email', fieldType: 'String', nullable: false, unique: true, indexed: true, x: 60, y: 280 },
          { id: 'sf_ctier', category: 'data', kind: 'schema_field', name: 'CustomerTier', fieldName: 'tier', fieldType: 'String', nullable: false, defaultValue: 'Pro', x: 60, y: 400 },
          { id: 'six_cemail', category: 'data', kind: 'schema_index', name: 'UniqueEmailIdx', indexKind: 'unique', indexName: 'idx_customers_email', fieldsCsv: 'email', x: 340, y: 140 },
          {
            id: 'sd_cust',
            category: 'data',
            kind: 'data_seed',
            name: 'CustomerSeeds',
            targetTable: 'Customers',
            generatorPattern: 'static',
            virtualCount: 3,
            rows: [
              { id: 1, name: 'Ada Lovelace', email: 'ada@analytical.io', tier: 'Enterprise', createdAt: '2026-11-01' },
              { id: 2, name: 'Alan Turing', email: 'alan@bletchley.org', tier: 'Enterprise', createdAt: '2026-11-10' },
              { id: 3, name: 'Grace Hopper', email: 'grace@compiler.dev', tier: 'Pro', createdAt: '2026-11-18' }
            ],
            x: 340,
            y: 280
          }
        ],
        edges: []
      },
      x: 330,
      y: 40
    },
    // Main-canvas atomic fields, FK relation, CHECK constraint & seeds for Orders table!
    { id: 'sf_oid', category: 'data', kind: 'schema_field', name: 'OrderIdCol', fieldName: 'id', fieldType: 'Nat', primaryKey: true, autoIncrement: true, nullable: false, unique: true, indexed: true, x: 30, y: 200 },
    { id: 'sf_ocust', category: 'data', kind: 'schema_field', name: 'OrderCustomerIdCol', fieldName: 'customer_id', fieldType: 'Nat', nullable: false, indexed: true, x: 30, y: 320 },
    { id: 'sf_otot', category: 'data', kind: 'schema_field', name: 'OrderTotalCol', fieldName: 'totalUsd', fieldType: 'Nat', nullable: false, defaultValue: '100', x: 30, y: 440 },
    { id: 'sf_ostat', category: 'data', kind: 'schema_field', name: 'OrderStatusCol', fieldName: 'status', fieldType: 'String', nullable: false, defaultValue: 'Paid', x: 30, y: 560 },
    {
      id: 'sr_ord_cust',
      category: 'data',
      kind: 'schema_relation',
      name: 'OrdersToCustomersFK',
      relationKind: 'many_to_one',
      sourceField: 'customer_id',
      targetTable: 'Customers',
      targetField: 'id',
      onDelete: 'cascade',
      description: 'Foreign Key enforcing valid Customers.id with ON DELETE CASCADE',
      x: 330,
      y: 230
    },
    {
      id: 'six_ord_chk',
      category: 'data',
      kind: 'schema_index',
      name: 'OrderPositiveTotalCheck',
      indexKind: 'check_expr',
      indexName: 'chk_orders_total_positive',
      fieldsCsv: 'totalUsd',
      checkExpr: 'totalUsd > 0',
      x: 330,
      y: 370
    },
    {
      id: 'sd_orders',
      category: 'data',
      kind: 'data_seed',
      name: 'OrderSeeds',
      targetTable: 'Orders',
      generatorPattern: 'static',
      virtualCount: 4,
      rows: [
        { id: 101, customer_id: 1, totalUsd: 4800, status: 'Paid', createdAt: '2026-11-20' },
        { id: 102, customer_id: 1, totalUsd: 2400, status: 'Shipped', createdAt: '2026-11-22' },
        { id: 103, customer_id: 2, totalUsd: 9600, status: 'Paid', createdAt: '2026-11-25' },
        { id: 104, customer_id: 3, totalUsd: 1250, status: 'Pending', createdAt: '2026-11-28' }
      ],
      x: 330,
      y: 500
    },
    {
      id: 'ds_orders',
      category: 'data',
      kind: 'data_schema',
      name: 'OrdersSchema',
      schemaModel: 'relational',
      tableName: 'Orders',
      namespace: 'commerce',
      description: 'Relational Orders table with FK CASCADE to Customers & CHECK totalUsd > 0',
      x: 640,
      y: 280
    },
    // Extensible Custom Data Source + DB Init Migration
    {
      id: 'cds_main',
      category: 'data',
      kind: 'custom_datasource',
      name: 'CommerceRelationalDB',
      driverKind: 'postgres',
      executionMode: 'virtual',
      adapterId: 'postgres',
      databaseName: 'CommerceDB',
      connectionUri: 'postgres://localhost:5432/CommerceDB',
      autoInit: true,
      description: 'Virtual in-memory runtime + PostgreSQL / SQLite / MySQL / SQL Server / MS Access init builder',
      x: 940,
      y: 120
    },
    {
      id: 'dm_init',
      category: 'data',
      kind: 'data_migration',
      name: 'InitCommerceSql',
      version: '001_commerce_init',
      targetDialect: 'postgres',
      includeSeedData: true,
      dropIfExists: false,
      x: 940,
      y: 320
    },
    // Interactive Tier 2 View Workbench
    { id: 'v_root', category: 'view', kind: 'container', name: 'RelationalDbRoot', tag: 'main', layout: 'col', styleVariant: 'card', x: 1240, y: 40 },
    {
      id: 'v_wb',
      category: 'view',
      kind: 'db_workbench',
      name: 'CommerceDbWorkbench',
      title: 'Visual Relational Database Studio (Virtual · Local · SQL Init)',
      subtitle: 'Live FK-enforced CRUD, Visual Schema ERD, PostgreSQL/SQLite/MySQL/SQL Server/Access Init Scripts & Extensible Drivers',
      defaultTab: 'tables',
      allowCrud: true,
      showDocumentJson: false,
      allowExportScript: true,
      accentHex: '#0f766e',
      ariaLabel: 'Visual Relational Database Workbench',
      x: 1520,
      y: 120
    }
  ],
  edges: [
    // Reusable AuditTimestampsSubProgram wired into BOTH Customers & Orders!
    { id: 're_1', fromNode: 'sub_audit', fromPort: 'field', toNode: 'ds_customers', toPort: 'fields' },
    { id: 're_2', fromNode: 'sub_audit', fromPort: 'field', toNode: 'ds_orders', toPort: 'fields' },
    // Orders atomic fields, FK, CHECK & seeds
    { id: 're_3', fromNode: 'sf_oid', fromPort: 'field', toNode: 'ds_orders', toPort: 'fields' },
    { id: 're_4', fromNode: 'sf_ocust', fromPort: 'field', toNode: 'ds_orders', toPort: 'fields' },
    { id: 're_5', fromNode: 'sf_otot', fromPort: 'field', toNode: 'ds_orders', toPort: 'fields' },
    { id: 're_6', fromNode: 'sf_ostat', fromPort: 'field', toNode: 'ds_orders', toPort: 'fields' },
    { id: 're_7', fromNode: 'ds_customers', fromPort: 'schema', toNode: 'sr_ord_cust', toPort: 'target' },
    { id: 're_8', fromNode: 'sr_ord_cust', fromPort: 'constraint', toNode: 'ds_orders', toPort: 'constraints' },
    { id: 're_9', fromNode: 'six_ord_chk', fromPort: 'constraint', toNode: 'ds_orders', toPort: 'constraints' },
    { id: 're_10', fromNode: 'sd_orders', fromPort: 'rows', toNode: 'ds_orders', toPort: 'seeds' },
    // Schemas -> CustomDataSource & DataMigration
    { id: 're_11', fromNode: 'ds_customers', fromPort: 'schema', toNode: 'cds_main', toPort: 'schemas' },
    { id: 're_12', fromNode: 'ds_orders', fromPort: 'schema', toNode: 'cds_main', toPort: 'schemas' },
    { id: 're_13', fromNode: 'ds_customers', fromPort: 'schema', toNode: 'dm_init', toPort: 'schemas' },
    { id: 're_14', fromNode: 'ds_orders', fromPort: 'schema', toNode: 'dm_init', toPort: 'schemas' },
    { id: 're_15', fromNode: 'cds_main', fromPort: 'adapter', toNode: 'dm_init', toPort: 'adapter' },
    // Workbench view
    { id: 're_16', fromNode: 'v_root', fromPort: 'children', toNode: 'v_wb', toPort: 'parent' },
    { id: 're_17', fromNode: 'cds_main', fromPort: 'adapter', toNode: 'v_wb', toPort: 'adapter' },
    { id: 're_18', fromNode: 'ds_customers', fromPort: 'schema', toNode: 'v_wb', toPort: 'schemas' },
    { id: 're_19', fromNode: 'ds_orders', fromPort: 'schema', toNode: 'v_wb', toPort: 'schemas' }
  ]
};
