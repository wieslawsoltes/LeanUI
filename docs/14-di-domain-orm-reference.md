# Reference · Domain Models, ORM Mapping, Services, DI/IoC, Atomic Nodes & Sub-Programs

Complete technical reference for LeanUI's `'domain'` node category (**12 node kinds**: 6 parent containers with drill-down `subGraph` + 6 atomic/modular nodes), **8** typed architectural ports, the recursive **`compileEffectiveDomainGraph`** compiler, **6** bidirectional `toSubGraph` converters, **9** static/formal verification rules, runtime evaluation semantics, and built-in presets & templates.

<!-- diagram: graph-di-atomic-subprograms | Annotated DI/Domain Graph: Atomic Fields, Bindings, Service Methods & Reusable DI Module Sub-Programs -->

---

## 1. Typed Architectural Ports (8 Ports)

| `PortType` | Color | Semantics |
| :--- | :--- | :--- |
| **`DomainModel`** | `#0ea5e9` | Flows from `domain_entity.model`, `di_module.model`, and `subprogram.model` into `domain_entity.deps`, `domain_field.ref`, `db_mapping.entity`, `db_column.target`, `service_contract.models`, `mock_service.models`, and `di_module.import`. |
| **`DomainMember`** | `#38bdf8` | Flows from `domain_field.field` into `domain_entity.members`, `db_mapping.columns`, and `db_column.field`. |
| **`DbSchemaPart`** | `#14b8a6` | Flows from `db_column.col` into `db_mapping.columns`. |
| **`ServiceContract`** | `#6366f1` | Flows from `service_contract.contract` and `di_module.contract` into `service_class.contract`, `mock_service.contract`, `di_binding.contract`, `di_container.contracts`, and `di_module.import`. |
| **`ServiceMember`** | `#818cf8` | Flows from `service_method.method` into `service_contract.members` or `service_class.members`. |
| **`Service`** | `#8b5cf6` | Flows from `service_class.service`, `db_mapping.repo`, `mock_service.service`, `di_binding.service`, `di_module.module`, `di_container.resolve`, and `subprogram.service` into `service_class.inject`, `service_method.inject`, `di_binding.impl`, `di_container.register`, `di_module.import`, and `action.di`. |
| **`DiBinding`** | `#c084fc` | Flows from `di_binding.binding` and `di_module.binding` into `di_container.bindings`, `di_container.register`, and `di_module.import`. |
| **`MockRule`** | `#fbbf24` | Flows from `mock_stub.stub` into `mock_service.stubs`. |

---

## 2. Node Catalog (`category: 'domain'` — 12 Node Kinds)

### A. Container & Architecture Nodes (All 6 Support Drill-Down `subGraph?: SpecGraph` + `⇄ To Nodes`)

#### `domain_entity` — Domain Object Model / Aggregate Root / Value Object / DTO
- **Fields**: `entityKind` (`'entity' | 'aggregate' | 'value_object' | 'dto'`), `namespace`, `tableName`, `fields: DomainFieldDef[]`, `invariants: string[]`, `methods?: DomainMethodDef[]`, `subGraph?: SpecGraph`.
- **Ports**: In `deps : DomainModel`, `members : DomainMember`, `res : Resource` → Out `model : DomainModel`, `schema : List`.
- **Composition**: Merges inline `fields` + wired `domain_field` nodes (on `members`) + `domain_field` nodes inside `subGraph`.

#### `db_mapping` — Database / ORM Entity Mapping & Repository
- **Fields**: `dialect` (`'postgres' | 'sqlite' | 'sqlserver' | 'ef_core' | 'prisma' | 'diesel'`), `tableName`, `schemaName`, `entityName`, `primaryKey`, `columns: DbColumnMapDef[]`, `relations: DbRelationDef[]` (`one_to_one` / `one_to_many` / `many_to_one` / `many_to_many`), `indexes`, `seedRows`, `subGraph?: SpecGraph`.
- **Ports**: In `entity : DomainModel`, `columns : DbSchemaPart`, `source : List` → Out `repo : Service`, `rows : List`, `ddl : String`.
- **Runtime Env**: Exposes `${name}` (rows), `${name}_count` (Nat), and `${name}_ddl` (live generated SQL DDL string).
- **Composition**: Merges inline `columns` + wired `db_column` nodes (on `columns`) + `db_column` nodes inside `subGraph`.

#### `service_contract` — Service Interface / Abstraction
- **Fields**: `interfaceName`, `namespace`, `methods: ServiceMethodDef[]` (`name`, `params`, `returnType`, `isAsync`, `summary`, `postcondition`), `subGraph?: SpecGraph`.
- **Ports**: In `models : DomainModel`, `members : ServiceMember` → Out `contract : ServiceContract`.
- **Composition**: Merges inline `methods` + wired `service_method` nodes (on `members`) + `service_method` nodes inside `subGraph`.

#### `service_class` — Concrete Service Implementation
- **Fields**: `className`, `lifetime` (`'singleton' | 'scoped' | 'transient'`), `implementsContract`, `constructorDeps: string[]`, `methods: ServiceImplMethodDef[]`, `subGraph?: SpecGraph`.
- **Ports**: In `contract : ServiceContract`, `inject : Service`, `members : ServiceMember`, `data : List` → Out `service : Service`, `result : AnyValue`.
- **Runtime Env**: Exposes `${name}_mocked` (Bool), `${name}_status` (`LIVE (lifetime)` / `MOCK (mode)` / `FAULT: ...`), and `${name}_${method}`.
- **Composition**: Merges inline `methods` + wired `service_method` nodes (on `members`) + `service_method` nodes inside `subGraph`.

#### `di_container` — IoC / Dependency Injection Container
- **Fields**: `containerName`, `environment` (`'production' | 'staging' | 'test'`), `strictCircularCheck`, `strictCaptiveCheck`, `registrations: DiRegistrationDef[]` (`token`, `implementation`, `lifetime`, `isMock`, `factoryExpr`), `subGraph?: SpecGraph`.
- **Ports**: In `register : Service`, `contracts : ServiceContract`, `bindings : DiBinding` → Out `resolve : Service`, `healthy : Bool`.
- **Runtime Env**: Exposes `${name}_env`, `${name}_bindings`, `${name}_mocks`, and `${name}_healthy`.
- **Composition**: Merges inline `registrations` + wired `di_binding` nodes (on `bindings`) + wired `service_class` / `db_mapping` / `mock_service` / `di_module` / `subprogram` nodes (on `register`) + nested nodes inside `subGraph`.

#### `mock_service` — Mock / Stub / Spy / Fault Injector
- **Fields**: `targetContract`, `mockMode` (`'stub' | 'fake' | 'spy' | 'fault'`), `enabled`, `latencyMs`, `failRate`, `errorMessage`, `stubs: MockStubDef[]`, `activePresetId`, `presets: MockPresetDef[]`, `subGraph?: SpecGraph`.
- **Ports**: In `contract : ServiceContract`, `models : DomainModel`, `stubs : MockRule` → Out `service : Service`, `calls : Nat`.
- **Runtime Env**: Exposes `${name}_enabled`, `${name}_mode`, `${name}_calls` (auto-incremented whenever a DI-wired Action runs while enabled), and `${name}_${stub.method}`.
- **Composition**: Merges inline `stubs` + wired `mock_stub` nodes (on `stubs`) + `mock_stub` nodes inside `subGraph`.

---

### B. Atomic Part & Reusable Sub-Program Nodes (6 Node Kinds)

#### `domain_field` — Atomic Domain Field / Property Node
- **Fields**: `fieldName`, `fieldType` (`LeanType`), `primaryKey?`, `required?`, `unique?`, `nullable?`, `columnName?`, `defaultValue?`, `validationExpr?`, `foreignKey?: DataForeignKeyRef`, `description?`.
- **Ports**: In `ref : DomainModel` → Out `field : DomainMember`.

#### `db_column` — Atomic Database / ORM Column Mapping & Relation Node
- **Fields**: `property`, `column`, `sqlType` (e.g. `INTEGER`, `VARCHAR(255)`, `TEXT`, `BOOLEAN`, `TIMESTAMPTZ`), `primaryKey?`, `autoIncrement?`, `nullable?`, `unique?`, `indexed?`, `relationKind?`, `targetEntity?`, `cascadeDelete?`.
- **Ports**: In `field : DomainMember`, `target : DomainModel` → Out `col : DbSchemaPart`.

#### `service_method` — Atomic Service Method Signature or Implementation Node
- **Fields**: `methodName`, `params: string`, `returnType` (`LeanType | 'List'`), `bodyExpr` (editable in the **`ƒ` Visual Logic Node Editor**!), `postcondition?`, `isAsync?`, `latencyMs?`, `summary?`, `logicGraph?: LogicGraph`.
- **Ports**: In `inject : Service`, `data : AnyValue` → Out `method : ServiceMember`, `result : <returnType>`.

#### `di_binding` — Atomic IoC Service Registration Node
- **Fields**: `token`, `implementation`, `lifetime` (`'singleton' | 'scoped' | 'transient'`), `isMock?`, `factoryExpr?`, `tags?`.
- **Ports**: In `contract : ServiceContract`, `impl : Service` → Out `binding : DiBinding`, `service : Service`.

#### `mock_stub` — Atomic Mock Stub / Spy Assertion Node
- **Fields**: `method`, `returnExpr` (editable in the **`ƒ` Visual Logic Node Editor**!), `returnRows?`, `assertMinCalls?`, `latencyMs?`, `logicGraph?: LogicGraph`.
- **Ports**: In `data : AnyValue` → Out `stub : MockRule`, `out : AnyValue`.

#### `di_module` — Reusable DI / Domain Sub-Program Module
- **Fields**: `moduleName`, `namespace?`, `exportedTokens?: string[]`, `description?`, `subGraph: SpecGraph` (editable via double-click / **`↗ Edit Sub-Program`**).
- **Ports**: In `import : Service | DiBinding | DomainModel | ServiceContract`, `data : AnyValue` → Out `module : Service`, `binding : DiBinding`, `model : DomainModel`, `contract : ServiceContract`.
- **Semantics**: Encapsulates a complete bounded context (entities, ORM mappings, contracts, implementations, bindings, mocks, or nested `di_module`s) that can be composed into one or more `di_container`s with full cross-module dependency resolution and verification.

#### Generic `subprogram` Integration
- Generic `subprogram` nodes expose optional **`service : Service`** and **`model : DomainModel`** outputs in addition to `out : AnyValue`, `view : UIElement`, `draw : DrawFlow`, and `scene : Scene3D`. Any DI/Domain nodes placed inside a `subprogram.subGraph` are automatically discovered and unified by `compileEffectiveDomainGraph(graph)`.

---

## 3. Effective Domain Graph Compiler & Bidirectional Converters (`@leanui/core`)

All verification, runtime evaluation, Live Preview DI controls, and 5-target CodeGen share one canonical compiler in `packages/core/src/domain/index.ts`:

| Exported Function | Purpose |
| :--- | :--- |
| **`compileEffectiveDomainGraph(graph)`** | Recursively flattens main-program atomic nodes, all 6 parent `subGraph`s, `di_module.subGraph`s, and domain-bearing `subprogram.subGraph`s into unified `{ entities, mappings, contracts, services, containers, mocks, modules, atomicCounts }`. |
| **`resolveDiContainerGraph(graph)`** | Runs static IoC analysis on the compiled effective domain graph (`bindings`, `bindingsByToken`, `cycles`, `captiveDeps`, `missingContracts`, `duplicateRegistrations`, `activeMockCount`, `totalDiModules`, `totalAtomicNodes`). |
| **`evaluateDomainRuntimeIntoEnv(graph, env, mockOverrides)`** | Evaluates compiled entities, SQL DDL, services, containers, and mocks (including those inside `di_module` / `subprogram`) into the live runtime environment. |
| **`domainEntityToSubGraph(node)`** | Materializes `node.fields` into wired `domain_field` nodes inside `SpecGraph`. |
| **`dbMappingToSubGraph(node)`** | Materializes `node.columns` into wired `db_column` nodes inside `SpecGraph`. |
| **`serviceContractToSubGraph(node)`** | Materializes `node.methods` into signature `service_method` nodes inside `SpecGraph`. |
| **`serviceClassToSubGraph(node)`** | Materializes `node.methods` into implementation `service_method` nodes inside `SpecGraph`. |
| **`diContainerToSubGraph(node)`** | Materializes `node.registrations` into `di_binding` nodes inside `SpecGraph`. |
| **`mockServiceToSubGraph(node)`** | Materializes `node.stubs` into `mock_stub` nodes inside `SpecGraph`. |

---

## 4. Formal & Static Verifier Diagnostics

All 9 rules operate on the full effective domain graph — catching errors across main-graph atomic nodes, parent `subGraph`s, `di_module`s, and `subprogram`s:

| Code | Severity | Rule Description |
| :--- | :--- | :--- |
| **`DI001`** | Error (or Warning if non-strict) | **Circular Dependency** detected in the IoC service graph (`A → B → A`), including across `di_module` boundaries. |
| **`DI002`** | Error | **Unregistered Dependency** or **Invalid `service_method.bodyExpr` Syntax**: a `service_class` or `di_container` references an unregistered contract token, or an implementation `service_method` has a malformed expression. |
| **`DI003`** | Error (strict) / Warning | **Captive Dependency**: a `singleton` service injects a shorter-lived `scoped` or `transient` dependency (checked across `di_module` & `subprogram` boundaries). |
| **`DI004`** | Warning | **Duplicate Registration**: multiple non-mock implementations registered for the same contract token in one `di_container`. |
| **`DOM001`** | Error | `domain_entity` of kind `entity` or `aggregate` is missing a `primaryKey` field (inline or via `domain_field`), or declares duplicate field names. |
| **`DOM002`** | Error | Domain invariant expression on a `domain_entity` has a syntax error or does not evaluate to `Bool`. |
| **`ORM001`** | Error | `db_mapping` has an empty `tableName` or maps a column (inline or via `db_column`) to a property that does not exist on its linked `domain_entity`. |
| **`ORM002`** | Error / Warning | `db_mapping` relation references an unmapped foreign-key column (Error) or an external/unknown target entity (Warning). |
| **`MOCK001`** | Error / Warning | `mock_service` targets an undeclared contract (Warning), stubs a method not present on the linked `service_contract` (Warning), or contains a `mock_stub` with an invalid `returnExpr` syntax (Error). |

### DI Lifetime Compatibility Matrix (`DI003`)

| Consumer Lifetime \ Dependency Lifetime | `singleton` | `scoped` | `transient` |
| :--- | :---: | :---: | :---: |
| **`singleton`** | ✓ Safe | **✗ `DI003` Captive** | **✗ `DI003` Captive** |
| **`scoped`** | ✓ Safe | ✓ Safe | ✓ Safe |
| **`transient`** | ✓ Safe | ✓ Safe | ✓ Safe |

---

## 5. Built-In Samples & Templates

- **Graph Presets (4)**:
  - `di_simple` — *DI & Mocking Quickstart (Simple)*
  - `clean_arch_orm` — *Clean Architecture: Domain, ORM, DI/IoC & Mocks*
  - `di_node_graph_studio` — *DI Node-Graph Studio (Atomic Parts & Sub-Programs)*
  - `di_modular_subprograms` — *Modular DI Sub-Programs (Auth + Billing + Analytics)*
- **Solution Templates (2)**:
  - `di_starter` — *2 Projects · 4 Modules · Mock Harness*
  - `enterprise_di_orm` — *4 Projects · 8 Modules · 10 Flow Wires · 2 Mock Boards*
- **Project Template (1)**:
  - `domain_di_layer` — *Domain, ORM & DI/IoC Services Layer*
- **Item / Module Templates (6)**:
  - `domain_entity_model`, `db_orm_repository`, `di_service_container`, `mock_fault_double`, `di_node_graph_composable`, `di_modular_subprogram_stack`
- **Scratchpad Board Template (1)**:
  - `di_mock_harness` — *DI Container & Mock Fault-Injection Harness*
