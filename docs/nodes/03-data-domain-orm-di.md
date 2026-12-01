# Node Reference · Chapter 3: Data Sources, Domain Models, ORM, DI/IoC & Mocking

Bottom-up Clean Architecture nodes starting from atomic fields, columns, methods, bindings, and stubs, composing upward into Domain Entities, SQL/ORM Mappings, Service Classes, IoC Containers, Reusable `di_module` Sub-Programs, and Live Data Sources.

<!-- diagram: studio-di-ioc-clean-arch | Clean Architecture Studio Snapshot: Domain Entities, SQL/ORM Mappings, DI/IoC Container & Live Mock Overrides -->

---

## Tier 0 · Atomic Domain, ORM, Service & DI Primitives

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `domain_field` | `⚛ Atomic` | `ref : DomainModel` | `field : DomainMember` | Atomic entity property (`fieldName`, `fieldType`, `primaryKey`, `required`, `unique`, `validationExpr`, `foreignKey`). |
| `db_column` | `⚛ Atomic` | `ref : DomainModel` | `col : DbSchemaPart` | Atomic SQL/ORM column, index, or foreign-key relation (`property`, `column`, `sqlType`, `indexed`, `relationKind`, `targetEntity`). |
| `service_method` | `⚛ Atomic (ƒ)` | `deps : Service` | `member : ServiceMember` | Atomic method signature or pure implementation (`methodName`, `params`, `returnType`, `bodyExpr`, `postcondition`). Editable via Visual Logic Editor `ƒ`! |
| `di_binding` | `⚛ Atomic` | `contract : ServiceContract`, `impl : Service`, `mock : Service` | `binding : DiBinding` | Atomic IoC registration (`token`, `implementation`, `lifetime: singleton \| scoped \| transient`, `isMock`, `factoryExpr`). |
| `mock_stub` | `⚛ Atomic (ƒ)` | — | `stub : MockRule` | Atomic test double return rule & spy assertion (`method`, `returnExpr`, `assertMinCalls`, `latencyMs`). |
| `schema_field` | `⚛ Atomic (ƒ)` | — | `field : SchemaField` | Atomic database column or nested document field (`fieldName`, `fieldType`, `primaryKey`, `autoIncrement`, `unique`, `nullable`, `docPath`, `validationExpr`). |
| `schema_relation` | `⚛ Atomic` | `target : DataSchema` | `constraint : SchemaConstraint` | Atomic Foreign Key / document reference / embed (`relationKind`, `sourceField`, `targetTable`, `targetField`, `onDelete: restrict \| cascade \| set_null`). |
| `schema_index` | `⚛ Atomic (ƒ)` | — | `constraint : SchemaConstraint` | Atomic database index, UNIQUE key, fulltext/GIN index, TTL expiry, or CHECK expression (`indexKind`, `indexName`, `fieldsCsv`, `checkExpr`, `ttlSeconds`). |
| `data_seed` | `⚛ Atomic` | — | `rows : List` | Atomic static or virtual fixture row generator (`targetTable`, `generatorPattern: static \| sequential \| realistic_virtual`, `virtualCount`, `rows`). |
| `query_op_atom` | `⚛ Atomic (ƒ)` | `source : List \| QueryOp \| DataSchema` | `op : QueryOp`, `rows : List` | Atomic relational/stream query operator (`opKind: filter \| sort \| project \| join \| aggregate \| limit \| map`, `fieldExpr`, `conditionExpr`, `direction`, `limitCount`). Foundation for `data_query` & `datasource`! |

## Tier 1 · Composite Domain, ORM, Services, DI Modules, Visual Schemas & Custom Data Sources

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `domain_entity` | `◈ Composite (↗)` | `fields : DomainMember`, `deps : DomainModel`, `res` | `model : DomainModel`, `schema : List` | Aggregate, Entity, Value Object, or DTO (`entityKind`, `tableName`, `fields`, `invariants`). Supports `↗` drill-down & `⇄ To Nodes`. |
| `db_mapping` | `◈ Composite (↗)` | `entity : DomainModel`, `columns : DbSchemaPart`, `source : List` | `repo : Service`, `rows : List`, `ddl : String` | ORM table mapping generating live SQL DDL (`sqlite`, `postgres`, `sqlserver`, `ef_core`, `prisma`, `diesel`). Supports `↗` & `⇄ To Nodes`. |
| `service_contract` | `◈ Composite (↗)` | `methods : ServiceMember` | `contract : ServiceContract` | Formal service interface (`interfaceName`, `methods`). Supports `↗` & `⇄ To Nodes`. |
| `service_class` | `◈ Composite (↗)` | `contract`, `deps : Service`, `methods : ServiceMember` | `service : Service` | Concrete service implementation with `lifetime` (`singleton`/`scoped`/`transient`) checked for circular (`DI001`) & captive (`DI003`) dependencies! |
| `di_container` | `◈ Composite (↗)` | `bindings : DiBinding`, `services : Service`, `mocks : Service` | `container : Service`, `resolved : Bool` | Composition root (`environment: production \| staging \| test`) with strict cycle & lifetime verification. Supports `↗` & `⇄ To Nodes`. |
| `di_module` | `◈ Composite (↗)` | `deps : Service` | `bindings : DiBinding`, `service : Service`, `model : DomainModel` | Reusable multi-node DI sub-program packaging entities, contracts, services, and mocks for clean reuse across solutions! |
| `mock_service` | `◈ Composite (↗)` | `contract`, `stubs : MockRule` | `mock : Service`, `calls : Nat` | Live test double (`stub`, `fake`, `spy`, `fault`) with latency/failure injection & call-count spy verification. |
| `datasource` | `◈ Composite` | — | `rows : List`, `status : String` | Live external data connector (`rest`, `graphql`, `hacker_news`, `firebase_rtdb`, `firestore`, `ms_access`, `sql_db`, `local_file`, `websocket`). |
| `data_query` | `◈ Composite` | `source : List`, `joinSource : List` | `rows : List`, `count : Nat` | Relational filter, sort, projection, and `inner`/`left` Foreign-Key JOIN query engine. |
| `data_schema` | `◈ Composite (↗)` | `fields : SchemaField`, `constraints : SchemaConstraint`, `seeds : List` | `schema : DataSchema`, `rows : List`, `ddl : String` | Visual relational table or NoSQL document collection (`schemaModel`, `tableName`, `namespace`, `subGraph`). Supports `↗` sub-palette & reusable `SubProgram` field packs. |
| `custom_datasource` | `◈ Composite (↗)` | `schemas : DataSchema` | `adapter : DataAdapter`, `rows : List`, `initScript : String`, `status : String` | Extensible custom database definition (`driverKind`: 12 built-in + `custom_adapter`, `executionMode: virtual \| local_browser \| init_script \| live_connector`, `databaseName`, `adapterId`). |
| `data_migration` | `◈ Composite (↗)` | `adapter : DataAdapter`, `schemas : DataSchema` | `script : String`, `status : String` | Versioned database initializer & DDL/NoSQL script builder (`version`, `targetDialect`, `includeSeedData`, `dropIfExists`). |

## Tier 2 · Interactive Custom Database Studio View

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `db_workbench` | `▣ View (↗)` | `parent : VNode`, `adapter : DataAdapter`, `schemas : DataSchema`, `style : Style` | `onMutate : Action`, `onInitDb : Action` | Interactive 4-tab Database Studio: live PK/FK/CHECK CRUD + JSON Document Tree, Visual Schema ERD, 12+ dialect Build & Init DB exporter, and runtime Extensible Driver Registry. |

<!-- diagram: graph-di-atomic-subprograms | Atomic DI/Domain Nodes & Reusable DI Module Sub-Program Graph -->

<!-- diagram: tut4-step1-atomic-schema | Bottom-Up Custom Data Source & Visual Relational/Document Schema Graph -->
