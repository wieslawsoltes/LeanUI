# Tutorial 4 · Visual Custom Data Sources, Relational & Document Schemas

Design, validate, simulate, and initialize **any** Relational SQL or Document/NoSQL database completely visually using LeanUI's bottom-up atomic node graph — run locally in-memory (`virtual`) or persisted in browser `localStorage` (`local_browser`), export production database initialization scripts for **12 built-in engines** (`PostgreSQL`, `SQLite 3`, `MySQL 8`, `SQL Server`, `MS Access`, `MongoDB`, `Cloud Firestore`, `AWS DynamoDB`, `IndexedDB`, `LocalStorage`, `Virtual Memory`, and `Custom Adapter`), or register your own driver plugin at runtime!

---

## Architecture: Atomic-First Stratification

Every custom database in LeanUI follows the mandatory 3-tier bottom-up hierarchy:

| Tier | Node Kinds | Role |
| :--- | :--- | :--- |
| **Tier 0 · Atomic Primitives** | `schema_field`, `schema_relation`, `schema_index`, `data_seed` | Individual columns/nested document paths (`profile.displayName`), Foreign Keys (`ON DELETE CASCADE`/`RESTRICT`/`SET NULL`), indexes/TTL/CHECK expressions, and deterministic or virtual row fixtures. |
| **Tier 1 · Composite & Sub-Programs** | `data_schema`, `custom_datasource`, `data_migration`, `subprogram` | Assemble tables & collections (`↗` drill-down + reusable `AuditTimestampsSubProgram`), select Virtual/Local/Extensible DB drivers, and emit versioned DDL/NoSQL initialization scripts. |
| **Tier 2 · Interactive Studio View** | `db_workbench` | Live 4-tab Database Studio: **Tables & CRUD** (with real-time PK/FK/CHECK enforcement & JSON Document Tree), **Visual Schema ERD**, **Build & Init DB** (12+ dialects + download), and **Extensible Drivers**. |

---

## Step 1 · Build Reusable Atomic Schema Primitives & Sub-Programs

Open LeanUI Studio and load the built-in preset **`Custom Relational DB Schema & Init Studio`** (`custom_relational_db_studio`), or start from a blank canvas and click **`⚛ Atomic`** in the `Node Palette (152 Kinds)`.

1. Create a reusable **`SubProgram`** (`AuditTimestampsSubProgram`) containing two atomic **`schema_field`** nodes (`created_at : Date`, `updated_at : Date`). Because `subprogram` exports `field : SchemaField`, any table in your database can wire it into `data_schema.fields` once and inherit audit columns automatically.
2. Add a **`data_schema`** node (`CustomersSchema`, `tableName: customers`, `schemaModel: relational`) and click **`↗`** to enter its **Visual Table / Document Schema Sub-Palette**.
3. Drop atomic **`schema_field`** (`id` PK Auto-Inc, `email` UNIQUE NOT NULL, `name`, `tier`), **`schema_index`** (`idx_customers_email`), and **`data_seed`** nodes inside the sub-program.

<!-- diagram: tut4-step1-atomic-schema | Step 1 · Bottom-Up Atomic Schema Graph: Reusable AuditTimestampsSubProgram + Atomic SchemaField, SchemaRelation, SchemaIndex & DataSeed Nodes -->

---

## Step 2 · Wire Relational Tables, Foreign Keys (`CASCADE`) & Live CRUD Workbench

Back at the root graph, define a second **`data_schema`** (`OrdersSchema`) using root-level atomic nodes wired directly into its typed ports:

- **`schema_field`**: `id` (PK), `customer_id` (`Nat`), `totalCents` (`Nat`, `validationExpr: totalCents > 0`), `status` (`String`).
- **`schema_relation`**: `customer_id → customers.id` (`many_to_one`, `onDelete: cascade`).
- **`schema_index`**: `chk_orders_positive` (`check_expr`, `checkExpr: totalCents > 0`).
- **`data_seed`**: 3 initial order records referencing customers `1` and `2`.

Wire both `CustomersSchema` and `OrdersSchema` into **`custom_datasource`** (`CommerceRelationalDB`), wire `CommerceRelationalDB` into **`data_migration`** (`InitCommerceSql`) and **`db_workbench`** (`CommerceDbWorkbench`).

In the live **`DbWorkbench`** preview:
- Switch between `customers` and `orders` pills and click **`+ Quick Sample Row`** to insert validated rows.
- Try inserting an order with `customer_id = 999` or `totalCents = 0` — the live `VirtualDatabaseStore` immediately rejects it with a clear FK / CHECK constraint diagnostic!
- Click **`✕`** on Customer #1 in `customers` and watch **`ON DELETE CASCADE`** automatically remove their dependent rows in `orders`.
- Switch to **`⚙ Build & Init DB`** and toggle between **PostgreSQL**, **SQLite 3**, **MySQL 8**, **SQL Server**, and **MS Access** to inspect or download the ready-to-run `.sql` script!

<!-- diagram: tut4-step2-relational-db-studio | Step 2 · Relational DB Studio Snapshot: Visual Schema Graph, Live FK CASCADE CRUD & Multi-Dialect SQL Init Builder -->

---

## Step 3 · Define Nested Document / NoSQL Databases & Local Browser Persistence

Load **`Custom Document NoSQL & Local DB Studio`** (`custom_document_nosql_studio`) to see how the exact same atomic primitives model rich **Document / NoSQL** stores:

1. On `schema_field`, set **`docPath`** to dot-separated nested JSON paths such as `profile.displayName`, `profile.avatarUrl`, `billing.plan`, and `billing.seats`!
2. Add a **`schema_index`** with `indexKind: ttl` (`ttlSeconds: 86400`) for automatic document expiration and `indexKind: fulltext` for text search.
3. Add a **`schema_relation`** with `relationKind: ref_id` linking `workspaces.ownerId → users._id`.
4. Configure **`custom_datasource`** with `driverKind: mongodb` and `executionMode: local_browser` so every CRUD edit persists across browser reloads in `localStorage`!
5. In the live **`DbWorkbench`**, toggle **JSON Document Tree** to inspect `expandRowToDocument()` rendering real nested JSON objects, then open **`⚙ Build & Init DB`** and switch between:
   - **MongoDB** (`db.createCollection(..., { validator: { $jsonSchema: ... } })`, TTL & text indexes, `insertMany`)
   - **Cloud Firestore** (`rules_version = '2'; service cloud.firestore { ... }` security rules + JSON collection seed)
   - **AWS DynamoDB** (`CreateTable` JSON schema with `KeySchema`, `AttributeDefinitions`, and `GlobalSecondaryIndexes`)

<!-- diagram: tut4-step3-document-nosql-studio | Step 3 · Document NoSQL & Local DB Studio: Nested docPath JSON Trees, TTL/Fulltext Indexes & MongoDB/Firestore/DynamoDB Init Builders -->

---

## Step 4 · Extend to ANY Custom Database Engine via `DataSourceRegistry`

LeanUI's custom data source engine is **100% open-ended** — you are never limited to the 12 built-in drivers. Implement the `DataSourceDriverPlugin` interface and register it with `defaultDataSourceRegistry.register(plugin)`:

```ts
import { defaultDataSourceRegistry, buildDatabaseInitScript } from '@leanui/core';

defaultDataSourceRegistry.register({
  id: 'duckdb_analytics',
  label: 'DuckDB Analytics',
  model: 'relational',
  fileExt: 'sql',
  language: 'sql',
  supportsLocalVirtual: true,
  description: 'Columnar OLAP SQL initializer for DuckDB.',
  buildInitScript: (schemas, opts) =>
    schemas
      .map((s) => `CREATE TABLE IF NOT EXISTS "${s.tableName}" (${s.fields.map((f) => `"${f.fieldName}" VARCHAR`).join(', ')});`)
      .join('\n')
});
```

You can test this live right inside Studio: open the **`🔌 Drivers`** tab in any `DbWorkbench` preview and click **`+ Register Custom DuckDB Plugin`** — `duckdb_analytics` immediately appears in **`⚙ Build & Init DB`** and generates custom DuckDB DDL on the fly!

<!-- diagram: tut4-step4-extensible-drivers | Step 4 · Extensible Driver Registry, Live Plugin Registration, CDS001-004 Verification & 5-Target CodeGen Parity -->

---

## Next Steps

- Read the full **[Custom Data Sources & Visual Schemas Technical Reference](./20-custom-datasources-and-schemas-reference.md)** for every port type, `CDS001`–`CDS004` verifier rule, and 5-target CodeGen output.
- Explore **[Node Catalog Chapter 3 · Data, Domain, ORM & DI](./nodes/03-data-domain-orm-di.md)** for the full port & property table of all 22 Data & Domain node kinds.
