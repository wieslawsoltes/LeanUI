# Custom Data Sources & Visual Schemas Reference

Complete technical specification for LeanUI's extensible visual database & custom data source subsystem: **8 node kinds** (`4` Tier 0 Atomic + `3` Tier 1 Composite + `1` Tier 2 Interactive View), **4 typed ports**, **12 built-in drivers**, open-ended **`DataSourceRegistry`** plugin API, **`VirtualDatabaseStore`** constraint engine, **4 bidirectional `toSubGraph` converters**, **`CDS001`–`CDS004` verifier rules**, and **all 5 CodeGen targets**.

<!-- diagram: tut4-step2-relational-db-studio | Custom Data Sources Architecture: Atomic Schema Primitives, Virtual/Local Store & 12-Dialect Init Builder -->

---

## 1. The 8 Custom Data Source & Schema Node Kinds

| Kind | Tier | Category | Inputs | Outputs | Key Fields |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `schema_field` | `⚛ Atomic (ƒ)` | `data` | — | `field : SchemaField` | `fieldName`, `fieldType` (`String\|Nat\|Int\|Bool\|Date\|Json\|Array\|Ref`), `primaryKey`, `autoIncrement`, `nullable`, `unique`, `defaultValue`, `docPath`, `validationExpr` |
| `schema_relation` | `⚛ Atomic` | `data` | `target : DataSchema` | `constraint : SchemaConstraint` | `relationKind` (`one_to_one\|one_to_many\|many_to_one\|many_to_many\|embed_doc\|ref_id`), `sourceField`, `targetTable`, `targetField`, `onDelete` (`restrict\|cascade\|set_null`) |
| `schema_index` | `⚛ Atomic (ƒ)` | `data` | — | `constraint : SchemaConstraint` | `indexKind` (`btree\|unique\|fulltext\|gin_json\|ttl\|check_expr`), `indexName`, `fieldsCsv`, `checkExpr`, `ttlSeconds` |
| `data_seed` | `⚛ Atomic` | `data` | — | `rows : List` | `targetTable`, `generatorPattern` (`static\|sequential\|realistic_virtual`), `virtualCount`, `rows` |
| `data_schema` | `◈ Composite (↗)` | `data` | `fields : SchemaField`, `constraints : SchemaConstraint`, `seeds : List` | `schema : DataSchema`, `rows : List`, `ddl : String` | `schemaModel` (`relational\|document\|key_value\|graph`), `tableName`, `namespace`, `subGraph` |
| `custom_datasource` | `◈ Composite (↗)` | `data` | `schemas : DataSchema` | `adapter : DataAdapter`, `rows : List`, `initScript : String`, `status : String` | `driverKind`, `executionMode` (`virtual\|local_browser\|init_script\|live_connector`), `adapterId`, `databaseName`, `connectionUri`, `storageKey`, `autoInit`, `pluginConfigJson`, `subGraph` |
| `data_migration` | `◈ Composite (↗)` | `data` | `adapter : DataAdapter`, `schemas : DataSchema` | `script : String`, `status : String` | `version`, `targetDialect`, `includeSeedData`, `dropIfExists`, `customUpSql`, `customDownSql`, `subGraph` |
| `db_workbench` | `▣ View (↗)` | `view` | `parent : VNode`, `adapter : DataAdapter`, `schemas : DataSchema`, `style : Style` | `onMutate : Action`, `onInitDb : Action` | `title`, `subtitle`, `defaultTab` (`tables\|schema\|init_script\|adapters`), `allowCrud`, `showDocumentJson`, `allowExportScript`, `accentHex`, `subGraph` |

---

## 2. Typed Ports & Reusable Sub-Program Exports

4 new typed ports enforce compile-time schema graph integrity:
- `SchemaField` — connects atomic `schema_field` or reusable `subprogram` outputs to `data_schema.fields`.
- `SchemaConstraint` — connects `schema_relation` and `schema_index` to `data_schema.constraints`.
- `DataSchema` — connects `data_schema` (or `subprogram`) to `custom_datasource.schemas`, `data_migration.schemas`, `schema_relation.target`, and `db_workbench.schemas`.
- `DataAdapter` — connects `custom_datasource` (or `subprogram`) to `data_migration.adapter` and `db_workbench.adapter`.

---

## 3. Built-in Drivers (12) & Extensible Plugin API

`defaultDataSourceRegistry` (`packages/core/src/data/custom-datasource.ts`) ships with **12 built-in drivers**:

| Driver ID | Model | Language / Ext | Generated Init Output |
| :--- | :--- | :--- | :--- |
| `postgres` | `relational` | `sql` (`.sql`) | `CREATE TABLE`, `BIGSERIAL`, `UNIQUE`, `CHECK`, `FOREIGN KEY ... ON DELETE`, `CREATE INDEX`, `INSERT INTO` |
| `sqlite` | `relational` | `sql` (`.sql`) | `PRAGMA foreign_keys = ON;`, `INTEGER PRIMARY KEY AUTOINCREMENT`, `CHECK`, `FOREIGN KEY`, indexes & seeds |
| `mysql` | `relational` | `sql` (`.sql`) | `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`, `AUTO_INCREMENT`, `FULLTEXT INDEX`, FK & seeds |
| `sqlserver` | `relational` | `sql` (`.sql`) | `NVARCHAR(255)`, `IDENTITY(1,1)`, `BIT`, `CREATE TABLE [dbo].[...]`, FK & seeds |
| `ms_access` | `relational` | `sql` (`.sql`) | `COUNTER PRIMARY KEY`, `TEXT(255)`, `YESNO`, `LONG`, Access SQL `CREATE TABLE` & seeds |
| `mongodb` | `document` | `javascript` (`.js`) | `db.createCollection(..., { validator: { $jsonSchema } })`, `createIndex` (unique, text, `expireAfterSeconds` TTL), `insertMany` |
| `firestore` | `document` | `rules` (`.rules`) | `rules_version = '2'; service cloud.firestore { ... }` per-collection schema validators & seed snapshot |
| `dynamodb` | `document` | `json` (`.json`) | AWS DynamoDB `CreateTable` definitions with `KeySchema`, `AttributeDefinitions`, and `GlobalSecondaryIndexes` |
| `indexed_db` | `document` | `javascript` (`.js`) | Browser `indexedDB.open()` `onupgradeneeded` `createObjectStore` + `createIndex` + initial transaction |
| `local_storage` | `document` | `json` (`.json`) | Browser `localStorage` key schema manifest + initial JSON document payload |
| `virtual_memory` | `document` | `json` (`.json`) | Deterministic in-memory virtual store JSON blueprint for testing & prototyping |
| `custom_adapter` | `document` | `json` (`.json`) | Fallback declarative JSON adapter spec when no custom `adapterId` plugin is registered yet |

Register any additional database engine (e.g. `duckdb_analytics`, `snowflake`, `neo4j`, `clickhouse`, `supabase`, `redis`):

```ts
defaultDataSourceRegistry.register({
  id: 'my_custom_db',
  label: 'My Custom Engine',
  model: 'relational',
  fileExt: 'sql',
  language: 'sql',
  supportsLocalVirtual: true,
  description: 'Custom database initializer plugin.',
  buildInitScript: (schemas, opts) => { /* return script string */ }
});
```

---

## 4. `VirtualDatabaseStore` Runtime Engine

`new VirtualDatabaseStore(compiledGraph, { executionMode, storageKey })` executes visual schemas directly in JS/TS without an external server:
- **`init(forceReset)`** — populates tables/collections from compiled `data_seed` nodes (or restores from `localStorage` when `executionMode === 'local_browser'` and `forceReset === false`).
- **`insertRow(tableName, row)`** — auto-increments integer PKs, enforces `NOT NULL`, `PRIMARY KEY` uniqueness, `UNIQUE` fields & unique indexes, Foreign Key referential existence, `schema_field.validationExpr`, and `schema_index.checkExpr` via `ExprEngine`.
- **`deleteRow(tableName, pkValue)`** — enforces incoming Foreign Key delete policies (`restrict` rejects deletion if children exist, `cascade` recursively deletes dependent rows, `set_null` nulls the child FK column).
- **`getDocuments(tableName)` / `expandRowToDocument(row, fields)`** — projects flat rows with dot-separated `docPath` metadata into nested JSON document trees.
- **`joinTables(leftTable, rightTable, leftKey, rightKey)`** — computes in-memory relational joins across compiled tables.

---

## 5. Static Verifier Diagnostics (`CDS001`–`CDS004`)

| Code | Severity | Checked Condition |
| :--- | :--- | :--- |
| `CDS001` | `error` | Empty `tableName` on `data_schema`, empty `fieldName` on `schema_field`, or duplicate `fieldName`/`docPath` within the same `data_schema`. |
| `CDS002` | `error` | `schema_relation` missing `sourceField`/`targetTable`/`targetField` or referencing an unknown `targetTable` not defined in the graph; or `schema_index` with `indexKind: 'ttl'` missing positive `ttlSeconds > 0`. |
| `CDS003` | `error` | Syntax error in `schema_field.validationExpr` or `schema_index.checkExpr` (parsed via `ExprEngine.parse`). |
| `CDS004` | `error` | Empty `databaseName` on `custom_datasource`, missing `adapterId` when `driverKind === 'custom_adapter'`, or invalid JSON in `pluginConfigJson`. |

---

## 6. All 5 Maintained CodeGen Targets

Every custom data source graph compiles cleanly across all 5 targets:
1. **Lean 4 (`@leanui/codegen-lean`)**: Emits `DataSchemaSpec`, `SchemaRelationSpec`, `CustomDataSourceSpec`, `customDataSchemaCatalog`, and decidable theorems (`schema_<name>_fields_nonempty`, `schema_<name>_has_pk`, `customDataSchemaCatalog_nonempty`) proved by `:= by decide`.
2. **React TSX (`@leanui/codegen-react`)**: Emits `LEANUI_CUSTOM_DATA_SCHEMAS`, `LEANUI_CUSTOM_DB_SCRIPTS`, and an interactive `<LeanDbWorkbenchView />` component with live CRUD & multi-dialect init script switcher.
3. **Standalone HTML (`@leanui/codegen-html`)**: Emits `<section data-lean-dbworkbench>` plus self-contained `__LEANUI_CUSTOM_DB` runtime mounting seeded records and DB init scripts.
4. **Uno Platform 7 C# (`@leanui/codegen-uno-reactor`)**: Emits `namespace <App>.CustomData` with `SchemaTableSpec`, extensible `IDataSourceDriver` interface, `BuiltInDrivers`, `Tables`, and `DefaultInitScript`.
5. **FerroUI Rust (`@leanui/codegen-ferroui`)**: Emits `SchemaTableSpec`, extensible `pub trait DataSourceDriver`, `LEANUI_CUSTOM_SCHEMAS`, and `LEANUI_DEFAULT_DB_INIT_SCRIPT`.
