# Reference · Domain Models, ORM Mapping, Services, DI/IoC & Mocking

Complete technical reference for LeanUI's `'domain'` node category (6 node kinds), 3 typed architectural ports, 9 static/formal verification rules, runtime evaluation semantics, and solution/scratchpad templates.

---

## 1. Typed Architectural Ports

| `PortType` | Color | Semantics |
| :--- | :--- | :--- |
| **`DomainModel`** | `#0ea5e9` | Flows from `domain_entity.model` into other entities (`deps`), `db_mapping.entity`, `service_contract.models`, and `mock_service.models`. |
| **`ServiceContract`** | `#6366f1` | Flows from `service_contract.contract` into `service_class.contract`, `mock_service.contract`, and `di_container.contracts`. |
| **`Service`** | `#8b5cf6` | Flows from `service_class.service`, `db_mapping.repo`, `mock_service.service`, and `di_container.resolve` into `service_class.inject`, `di_container.register`, and `action.di`. |

---

## 2. Node Catalog (`category: 'domain'`)

### `domain_entity` — Domain Object Model / Aggregate Root / Value Object / DTO
- **Fields**: `entityKind` (`'entity' | 'aggregate' | 'value_object' | 'dto'`), `namespace`, `tableName`, `fields: DomainFieldDef[]` (`name`, `type`, `primaryKey`, `required`, `unique`, `nullable`, `columnName`, `defaultValue`, `validationExpr`, `foreignKey`), `invariants: string[]`, `methods?: DomainMethodDef[]`.
- **Ports**: In `deps : DomainModel`, `res : Resource` → Out `model : DomainModel`, `schema : List`.

### `db_mapping` — Database / ORM Entity Mapping & Repository
- **Fields**: `dialect` (`'postgres' | 'sqlite' | 'sqlserver' | 'ef_core' | 'prisma' | 'diesel'`), `tableName`, `schemaName`, `entityName`, `primaryKey`, `columns: DbColumnMapDef[]`, `relations: DbRelationDef[]` (`one_to_one` / `one_to_many` / `many_to_one` / `many_to_many`), `indexes`, `seedRows`.
- **Ports**: In `entity : DomainModel`, `source : List` → Out `repo : Service`, `rows : List`, `ddl : String`.
- **Runtime Env**: Exposes `${name}` (rows), `${name}_count` (Nat), and `${name}_ddl` (live generated SQL DDL string).

### `service_contract` — Service Interface / Abstraction
- **Fields**: `interfaceName`, `namespace`, `methods: ServiceMethodDef[]` (`name`, `params`, `returnType`, `isAsync`, `summary`, `postcondition`).
- **Ports**: In `models : DomainModel` → Out `contract : ServiceContract`.

### `service_class` — Concrete Service Implementation
- **Fields**: `className`, `lifetime` (`'singleton' | 'scoped' | 'transient'`), `implementsContract`, `constructorDeps: string[]`, `methods: ServiceImplMethodDef[]`.
- **Ports**: In `contract : ServiceContract`, `inject : Service`, `data : List` → Out `service : Service`, `result : AnyValue`.
- **Runtime Env**: Exposes `${name}_mocked` (Bool), `${name}_status` (`LIVE (lifetime)` / `MOCK (mode)` / `FAULT: ...`), and `${name}_${method}`.

### `di_container` — IoC / Dependency Injection Container
- **Fields**: `containerName`, `environment` (`'production' | 'staging' | 'test'`), `strictCircularCheck`, `strictCaptiveCheck`, `registrations: DiRegistrationDef[]` (`token`, `implementation`, `lifetime`, `isMock`, `factoryExpr`).
- **Ports**: In `register : Service`, `contracts : ServiceContract` → Out `resolve : Service`, `healthy : Bool`.
- **Runtime Env**: Exposes `${name}_env`, `${name}_bindings`, `${name}_mocks`, and `${name}_healthy`.

### `mock_service` — Mock / Stub / Spy / Fault Injector
- **Fields**: `targetContract`, `mockMode` (`'stub' | 'fake' | 'spy' | 'fault'`), `enabled`, `latencyMs`, `failRate`, `errorMessage`, `stubs: MockStubDef[]`, `activePresetId`, `presets: MockPresetDef[]`.
- **Ports**: In `contract : ServiceContract`, `models : DomainModel` → Out `service : Service`, `calls : Nat`.
- **Runtime Env**: Exposes `${name}_enabled`, `${name}_mode`, `${name}_calls` (auto-incremented whenever a DI-wired Action runs while enabled!), and `${name}_${stub.method}`.

---

## 3. Formal & Static Verifier Diagnostics

| Code | Severity | Rule Description |
| :--- | :--- | :--- |
| **`DI001`** | Error (or Warning if non-strict) | **Circular Dependency** detected in the IoC service graph (`A → B → A`). |
| **`DI002`** | Error | **Unregistered Dependency**: a `service_class` or `di_container` references a contract token with no registered implementation, repository, or mock. |
| **`DI003`** | Error (strict) / Warning | **Captive Dependency**: a `singleton` service injects a shorter-lived `scoped` or `transient` dependency. |
| **`DI004`** | Warning | **Duplicate Registration**: multiple non-mock implementations registered for the same contract token in one `di_container`. |
| **`DOM001`** | Error | `domain_entity` of kind `entity` or `aggregate` is missing a `primaryKey` field, or declares duplicate field names. |
| **`DOM002`** | Error | Domain invariant expression on a `domain_entity` has a syntax error or does not evaluate to `Bool`. |
| **`ORM001`** | Error | `db_mapping` has an empty `tableName` or maps a column to a property that does not exist on its linked `domain_entity`. |
| **`ORM002`** | Error / Warning | `db_mapping` relation references an unmapped foreign-key column (Error) or an external/unknown target entity (Warning). |
| **`MOCK001`** | Warning | `mock_service` targets an undeclared contract or stubs a method not present on the linked `service_contract`. |

### DI Lifetime Compatibility Matrix (`DI003`)

| Consumer Lifetime \ Dependency Lifetime | `singleton` | `scoped` | `transient` |
| :--- | :---: | :---: | :---: |
| **`singleton`** | ✓ Safe | **✗ `DI003` Captive** | **✗ `DI003` Captive** |
| **`scoped`** | ✓ Safe | ✓ Safe | ✓ Safe |
| **`transient`** | ✓ Safe | ✓ Safe | ✓ Safe |

---

## 4. Built-In Samples & Templates

- **Graph Presets**: `di_simple` (*DI & Mocking Quickstart*), `clean_arch_orm` (*Clean Architecture: Domain, ORM, DI/IoC & Mocks*).
- **Solution Templates**: `di_starter` (*2 Projects · 4 Modules · Mock Harness*), `enterprise_di_orm` (*4 Projects · 8 Modules · 10 Flow Wires · 2 Mock Boards*).
- **Project Template**: `domain_di_layer` (*Domain, ORM & DI/IoC Services Layer*).
- **Item Templates**: `domain_entity_model`, `db_orm_repository`, `di_service_container`, `mock_fault_double`.
- **Scratchpad Board Template**: `di_mock_harness` (*DI Container & Mock Fault-Injection Harness*).
