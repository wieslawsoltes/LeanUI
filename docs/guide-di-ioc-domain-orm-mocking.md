# Tutorial · Dependency Injection, IoC, Domain Models, ORM, Node Graphs & Sub-Programs

LeanUI brings **Clean Architecture, Dependency Injection (IoC), Domain Object Models, Database/ORM Mappings, and Live Swappable Mocking** directly into the visual node graph — both as **compact container nodes** AND as **fully visual atomic node graphs & reusable drill-down sub-programs** (`domain_field`, `db_column`, `service_method`, `di_binding`, `mock_stub`, `di_module`, plus `subGraph` on every DI/Domain node and generic `subprogram` modules).

<!-- diagram: studio-di-ioc-clean-arch | Live Studio Snapshot: Clean Architecture Domain Models, SQL/ORM Mapping, IoC Container & Live Mocks -->

<!-- diagram: graph-di-atomic-subprograms | Atomic DI/Domain Sub-Programs: AuthDiModule, BillingDiModule & Reusable AnalyticsSubProgram -->

Every wire, expression, SQL mapping, and IoC lifetime is formally verified by the Verifier and Lean 4 kernel, testable live in **Live Preview** and **Scratchpad**, inspectable in **Flow** and **3D CAD Explode**, and compiled cleanly to **Lean 4, TypeScript/React, HTML, Uno 7 C# (EF Core + `IServiceCollection`), and FerroUI Rust**.

---

## Architecture Overview: Two Ways to Author (Fully Interoperable)

Every DI, Service, Domain, ORM, and Mock construct in LeanUI supports **both** authoring styles and converts cleanly between them with one click:

1. **Main-Program Visual Atomic Nodes** — Drop individual `domain_field`, `db_column`, `service_method`, `di_binding`, and `mock_stub` nodes directly onto the main graph and wire them into their parent containers (`domain_entity.members`, `db_mapping.columns`, `service_contract.members`, `service_class.members`, `di_container.bindings`, `mock_service.stubs`).
2. **Reusable Drill-Down Visual Sub-Programs (`↗`)** — Double-click any of the 7 sub-program-capable DI/Domain nodes (`domain_entity`, `db_mapping`, `service_contract`, `service_class`, `di_container`, `mock_service`, `di_module`) or a generic `subprogram` to open a dedicated inner node canvas, compose its parts visually, and share reusable bounded contexts (`di_module`) across your graph!

> [!TIP]
> **One-Click `⇄ To Nodes` Refactoring**: Select any existing `domain_entity`, `db_mapping`, `service_contract`, `service_class`, `di_container`, or `mock_service` that uses inline Inspector rows and click **`⇄ To Nodes`** in the Inspector (or double-click the node card / click **`↗`**) to automatically materialize every field, column, method, binding, or stub into wired visual nodes inside its `subGraph`!

---

## Part 1 · Simple DI & Mocking Quickstart (`di_simple` & `di_starter`)

If you are new to DI in LeanUI, start with the simple single-graph preset or the 4-module starter solution:

1. **Open the Quickstart Preset**:
   - In the topbar **Preset** dropdown, select **`DI & Mocking Quickstart (Simple)`** (`di_simple`).
   - Or open **`⊞ Solution → + New`** and pick **`DI, IoC & Mocking Starter (Simple)`** (`di_starter`) for a clean 2-project, 4-module Solution.
2. **Trace the 6 Clean Architecture Nodes on the Graph Canvas**:
   - **`Account` (`domain_entity`)**: Defines `id` (PK), `owner`, `balance`, and the domain invariant `balance >= 0`.
   - **`IAccountService` (`service_contract`)**: Declares abstract methods `deposit(amount: Nat): Nat` and `getStatus(): String`.
   - **`AccountService` (`service_class`)**: Concrete `scoped` implementation of `IAccountService`.
   - **`MockAccountService` (`mock_service`)**: Swappable test double targeting `IAccountService` with built-in **`Happy Stub (+100)`** and **`Bank 503 Fault`** presets.
   - **`AppContainer` (`di_container`)**: The IoC Composition Root registering `IAccountService → AccountService` with strict Circular (`DI001`) and Captive Dependency (`DI003`) verification enabled.
   - **`Deposit` (`action`)**: Wired to `AppContainer.resolve → Deposit.di`, mutating `balance` while preserving `balanceNonNegative`.
3. **Toggle Live ↔ Stub ↔ Fault Directly in Live Preview**:
   - Look at the **IoC / DI Control Strip** at the bottom of **Live Preview**:
     - **`✓ IoC Verified (1 bindings)`** confirms zero circular, missing, or captive dependencies.
     - Click **`🎭 IAccountService: LIVE (0)`** to switch instantly to **`STUB`** mode, click **`+ Deposit $25 via DI Service`** and watch the live **Spy Call Counter** increment (`(1)`, `(2)`…), then click again to inject a **`FAULT`**!
4. **Inspect the Generated Code Across All 5 Targets**:
   - Switch right-dock tabs (`λ Lean 4`, `⚛ React`, `◇ HTML`, `◈ Uno`, `🦀 FerroUI`) to see the generated Lean 4 `structure` + `theorem AppContainer_di_verified`, TypeScript `AppContainer` + `createAppContainer(useMocks)`, C# `record Account` + `RegisterLeanUiServices`, and Rust `pub trait IAccountService` + `ServiceContainer`!

---

## Part 2 · Tutorial A: Building Every DI, ORM, Domain & Service Part as Visual Graph Nodes (`di_node_graph_studio`)

Follow this step-by-step walkthrough to see how every single field, SQL column, service method, mock stub, DI registration, and reusable DI module is modeled visually on the node graph.

### Step 1 — Load the Composable Node-Graph Showcase
1. Open the topbar **Preset** dropdown and select **`Visual Node-Graph DI/IoC, Service Methods & Sub-Programs`** (`di_node_graph_studio`).
   - *(You can also add this as a reusable module inside any Solution via **`+ Module → Visual Node-Graph DI/IoC & Atomic Parts`** (`di_node_graph_composable`).)*
2. Notice the **Node Palette → `Domain / DI`** section now exposes all **12** visual nodes:
   - **Containers (6)**: `Domain Entity`, `DB Mapping`, `Service Contract`, `Service Class`, `DI Container`, `Mock Service`
   - **Atomic Parts & Reusable Modules (6)**: `Domain Field`, `DB Column`, `Service Method`, `DI Binding`, `Mock Stub`, `DI Module`

### Step 2 — Compose a Domain Entity from `domain_field` Nodes
1. Inspect the left column of the graph:
   - **`InvoiceIdField` (`domain_field`)** (`fieldName: id`, `primaryKey: true`, `fieldType: Nat`, `columnName: id`)
   - **`AmountCentsField` (`domain_field`)** (`fieldName: amountCents`, `required: true`, `fieldType: Nat`, `defaultValue: 2500`, `validationExpr: amountCents >= 0`)
   - **`StatusField` (`domain_field`)** (`fieldName: status`, `fieldType: String`, `defaultValue: Paid`, `columnName: status`)
2. Each `domain_field.field` (`DomainMember`) output wires directly into **`Invoice` (`domain_entity`).`members`**!
3. Click **`Invoice`** in the canvas: `compileEffectiveDomainGraph` automatically merges all wired `domain_field` nodes (plus any `domain_field` nodes inside `Invoice.subGraph`) into `Invoice.fields` and collects field-level `validationExpr` rules into `Invoice.invariants`.
4. Try adding a new field visually:
   - Drag **`Domain Field`** from the Palette onto the canvas (or click **`+ Add Node → Domain Field`**).
   - Set `fieldName: currency`, `fieldType: String`, `defaultValue: "USD"` in Inspector.
   - Drag a wire from its **`field`** output to **`Invoice.members`**.
   - Check the **`λ Lean 4`** / **`⚛ React`** / **`◈ Uno`** CodeGen tabs — `currency : String` appears immediately on `Invoice`!

### Step 3 — Map SQL Columns Visually with `db_column` Nodes
1. Below the Domain Entity, inspect the 3 **`db_column`** nodes:
   - **`ColInvoiceId`** (`id → id`, `INTEGER`, PK, AutoIncrement)
   - **`ColAmountCents`** (`amountCents → amount_cents`, `INTEGER`, Indexed)
   - **`ColStatus`** (`status → status`, `VARCHAR(32)`, Indexed)
2. All three wire via `col : DbSchemaPart → InvoicesTable.columns` (`db_mapping`).
3. Click **`InvoicesTable`** and inspect its live generated PostgreSQL DDL (or click **`🗄 InvoicesTable`** in the Live Preview DI strip) — every `db_column` node contributes directly to the `CREATE TABLE public.invoices (...)` and `CREATE INDEX` statements, AND is verified by **`ORM001`** against `Invoice`'s composed `domain_field`s!

### Step 4 — Define Contracts, Implementations & Visual Method Logic (`service_method` + `ƒ`)
1. Look at **`SigCalcTotal` (`service_method`)** wired via `method : ServiceMember → IPricingService.members` (`service_contract`), declaring `calcTotal(subtotal : Nat, taxPct : Nat) : Nat` with postcondition `subtotal >= 0`.
2. Now look at **`PricingService` (`service_class`)**: instead of putting implementation code in a raw Inspector text box, its implementation lives inside a **visual drill-down sub-program**:
   - **Double-click `PricingService`** (or click its **`↗`** badge, or click **`↗ Edit Sub-Program`** in Inspector).
   - Inside `PricingService`'s sub-program canvas, select **`ImplCalcTotal` (`service_method`)**.
   - Click the **`ƒ`** badge on `ImplCalcTotal` (or **`ƒ Edit Logic Graph`** in Inspector) to open the **Visual Logic Node Editor**!
   - Edit `bodyExpr` (`subtotal + (subtotal * taxPct) / 100`) visually using arithmetic/comparison/branch logic nodes, then close the Logic Editor and click the top breadcrumb **`← Main Graph`** to return.

### Step 5 — Wire Atomic `mock_stub` & `di_binding` Nodes
1. Inspect **`StubCalcTotal` (`mock_stub`)** wired via `stub : MockRule → MockPricingService.stubs`:
   - Like `service_method`, every `mock_stub` supports the **`ƒ` Visual Logic Node Editor** for its `returnExpr` (`4200`), plus `assertMinCalls` and `latencyMs` settings!
2. Inspect **`BindPricing` (`di_binding`)** and **`BindInvoiceRepo` (`di_binding`)** wired into **`AppDiContainer.bindings`** (`di_binding.binding : DiBinding → di_container.bindings`), alongside **`AuditDiModule.binding → AppDiContainer.bindings`**:
   - Each `di_binding` explicitly declares `token`, `implementation`, `lifetime` (`singleton | scoped | transient`), `isMock`, and optional `factoryExpr`.
3. Look at the Live Preview DI Strip:
   - Confirm **`✓ IoC Verified`** (counting bindings from both main-graph `di_binding` nodes AND `AuditDiModule`!).
   - Click **`🎭 IPricingService: LIVE (0)`** to toggle **`LIVE` → `STUB` → `FAULT`**, then click **`+ $10.00 Line Item`** to verify the live spy call counter and stub override.

---

## Part 3 · Tutorial B: Drill-Down Sub-Programs & One-Click `⇄ To Nodes` Refactoring

Every one of the **6 parent DI/Domain nodes** (`domain_entity`, `db_mapping`, `service_contract`, `service_class`, `di_container`, `mock_service`) plus **`di_module`** supports a full nested `subGraph`:

| Parent Node | What Lives Inside Its Drill-Down Sub-Program (`↗`) | One-Click `⇄ To Nodes` Behavior |
| :--- | :--- | :--- |
| **`domain_entity`** | `domain_field` nodes wired to an inner anchor or standalone | Converts every inline `fields[]` entry into a `domain_field` node |
| **`db_mapping`** | `db_column` nodes defining SQL types, PK/Unique/Index/FK flags | Converts every inline `columns[]` entry into a `db_column` node |
| **`service_contract`** | `service_method` (`role: 'signature'`) nodes | Converts every inline `methods[]` entry into a signature `service_method` node |
| **`service_class`** | `service_method` (`role: 'implementation'`) nodes with `ƒ` Logic Graphs | Converts every inline `methods[]` entry into an implementation `service_method` node |
| **`di_container`** | `di_binding`, `service_class`, `mock_service`, and nested `di_module` nodes | Converts every inline `registrations[]` entry into a `di_binding` node |
| **`mock_service`** | `mock_stub` nodes with `ƒ` Logic Graphs | Converts every inline `stubs[]` entry into a `mock_stub` node |
| **`di_module`** | Complete reusable bounded context (entities, ORM, contracts, services, bindings, mocks) | Pre-seeded with starter contract + service + binding on creation |

### Step-by-Step: Refactor Any Inline DI Node into Visual Nodes
1. Load **`di_simple`** (or **`clean_arch_orm`**).
2. Click **`Account` (`domain_entity`)** or **`AppContainer` (`di_container`)**.
3. In the Inspector, click **`⇄ To Nodes`**:
   - LeanUI automatically converts all inline rows into typed atomic nodes inside that node's `subGraph` and **immediately opens the drill-down sub-program canvas**.
4. Drag, duplicate, rewire, or edit any atomic node inside the sub-program.
5. Click the breadcrumb **`← Main Graph`**:
   - LeanUI automatically syncs the sub-program back into the parent node, re-runs `compileEffectiveDomainGraph`, re-verifies all `DI001`–`DI004` / `DOM` / `ORM` / `MOCK` rules, and updates Live Preview and all 5 CodeGen targets!

---

## Part 4 · Tutorial C: Composing Reusable Multi-Module DI Sub-Programs (`di_modular_subprograms`)

In real applications, you rarely register 50 services flat in one container. LeanUI lets you encapsulate each bounded context inside a reusable **`di_module`** — or a generic **`subprogram`** — and compose them into one root IoC container with full cross-module dependency verification!

### Step 1 — Load the Modular DI Sub-Programs Showcase
1. Select **`Reusable Multi-Module DI Sub-Programs & Mock Composition`** (`di_modular_subprograms`) from the **Preset** dropdown.
   - *(Also available as Solution Item Template **`Modular DI Sub-Programs Stack`** (`di_modular_subprogram_stack`).)*
2. Inspect the 4 top-level architectural blocks on the main canvas:
   - **`AuthDiModule` (`di_module`)** — Encapsulates the `UserAccount` domain entity, `IAuthService` contract, `JwtAuthService` (`singleton`), `BindAuth` (`di_binding`), and `MockAuthService` (`mock_service`).
   - **`BillingDiModule` (`di_module`)** — Encapsulates `Subscription` (`domain_entity`), `SubscriptionsTable` (`db_mapping` with SQLite DDL), `IBillingService` (`service_contract`), `StripeBillingService` (`scoped`, **injecting `IAuthService` from `AuthDiModule`!**), `BindBilling`, and `MockBillingService`.
   - **`AnalyticsSubProgram` (`subprogram`)** — Demonstrates that **generic `subprogram` nodes** can also export `service : Service` and `model : DomainModel` ports! Inside it live `IAnalyticsSink` and `TelemetryAnalyticsSink`.
   - **`RootCompositionContainer` (`di_container`)** — Receives `AuthDiModule.binding`, `BillingDiModule.binding` on `bindings` and `AnalyticsSubProgram.service` on `register` to form a single verified root IoC graph!

### Step 2 — Inspect Cross-Module Dependency Verification
1. **Double-click `BillingDiModule`** (`↗`) and select **`StripeBillingService`**.
   - Notice `constructorDeps: ['IAuthService']` — `IAuthService` is NOT defined inside `BillingDiModule`; it is exported by `AuthDiModule`!
   - Because `compileEffectiveDomainGraph` recursively compiles every `di_module` and domain-bearing `subprogram`, the Verifier resolves `IAuthService` across module boundaries and verifies both **`DI001` (no cycles)** and **`DI003` (scoped `StripeBillingService` safely injecting singleton `IAuthService`)**!
2. Try breaking the lifetime rule across modules:
   - Inside `BillingDiModule`, change `StripeBillingService` to `singleton` while injecting a `scoped` dependency — `DI003` fires immediately even across `di_module` boundaries!
3. Click **`← Main Graph`** to return.

### Step 3 — Drive Multi-Module Mocks & DDL in Live Preview
1. Look at the Live Preview **IoC / DI Control Strip**:
   - Even though `MockAuthService`, `MockBillingService`, and `SubscriptionsTable` all live inside nested `di_module` sub-programs, Live Preview automatically discovers them via `compileEffectiveDomainGraph`!
   - You see **`✓ IoC Verified (3 bindings · 2 modules)`**, **`🗄 subscriptions`** DDL preview button, and **both** **`🎭 IAuthService`** and **`🎭 IBillingService`** live mock toggles side by side!
2. Click **`+ Provision Seat via DI`** and toggle **`IAuthService`** or **`IBillingService`** between **`LIVE`**, **`STUB`**, and **`FAULT`** to test cross-module fault isolation instantaneously.

---

## Part 5 · Full Clean Architecture & Scratchpad Mock Testing (`clean_arch_orm` & `enterprise_di_orm`)

1. **Load the Enterprise Showcase**:
   - Choose **`Clean Architecture: Domain, ORM, DI/IoC & Mocks`** (`clean_arch_orm`) from the Preset dropdown — OR open **`Solution Hub → Full Clean Architecture: DI, IoC, Domain, ORM & Mocking`** (`enterprise_di_orm`, 4 Projects, 8 Modules, 10 Flow Wires, 2 Mock Scratchpad Boards).
2. **Switch ORM Dialects Live**:
   - Select **`OrdersTable` (`db_mapping`)** and switch **ORM / SQL Dialect** between `postgres`, `sqlite`, `sqlserver`, `ef_core`, `prisma`, and `diesel` to inspect real-time SQL DDL updates.
3. **Run Scratchpad Mock & Fault-Injection Matrices**:
   - Switch center stage to **`✎ Scratchpad`**, pick **`DI Container & Mock Fault-Injection Harness`** (`di_mock_harness`), and click **`+ Template`** (or drag a **`Mock Service`** or **`DI Module`** straight from **Node Palette** onto Scratchpad!).
   - Click between **`Live Production DI`**, **`Deterministic Stub`**, and **`504 Fault Injection`** chips and click **`▶ Run Tests`** to sweep every mock preset automatically, then **`⬇ Tests`** to export a standalone `node:test` regression suite.
4. **Explore in `⬡ Flow` and `❖ 3D CAD Explode`**:
   - In **`enterprise_di_orm`**, switch to **`⬡ Flow`** to inspect all 4 layered projects (`Domain.Models` → `Infrastructure.Database` → `Application.Services` → `Presentation.Views`).
   - Switch to **`❖ Explode`** to see `Domain` + `ORM` + atomic `domain_field`/`db_column` on Plane L0, `Contracts` + `Services` + `IoC` + `Mocks` + `DI Modules` on Plane L1, and Live UI on Plane L3!

---

## Part 6 · Multi-Target Code Generation Summary

All 5 CodeGen targets call **`compileEffectiveDomainGraph(graph)`**, so atomic nodes on the main canvas, nested parent `subGraph`s, `di_module`s, and domain-bearing `subprogram`s all compile cleanly into idiomatic target code:

| Feature | Lean 4 (`λ`) | React / TS (`⚛`) | HTML / JS (`◇`) | Uno / C# (`◈`) | FerroUI / Rust (`🦀`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`domain_entity` + `domain_field`** | `structure` + `.invariantOk` | `export interface` | Runtime schema | `public sealed record` | `#[derive(Debug, Clone)] pub struct` |
| **`db_mapping` + `db_column`** | `*_table`, `*_dialect`, `*_ddl` | `*_DDL` + `*Repository` class | `LEANUI_DI.ddl` | `*Configuration` + `I*Repository` + SQL DDL | `pub const *_DDL: &str` |
| **`service_contract` + `service_method`** | `structure *Contract` | `export interface I*` | Contract token | `public interface I*` | `pub trait *: Send + Sync` |
| **`service_class` + `service_method`** | `def *_impl` | `export class *` + ctor DI | `LEANUI_DI.services` | `public sealed class *(deps)` | `pub struct *` + `impl Trait` |
| **`mock_service` + `mock_stub`** | `def *_mock` | `export class Mock*` + `callCount` | `LEANUI_DI.mocks` | `public sealed class Mock*` + `CallCount` | `pub struct Mock* { calls: AtomicUsize }` |
| **`di_module` / `subprogram`** | `*_module_exports` defs | `export const *Module` registry | `LEANUI_DI.modules` | `Add*Module(IServiceCollection)` | `pub fn register_*_module(...)` |
| **`di_container` + `di_binding`** | `*_bindings` + `theorem *_di_verified` | `class AppContainer` + `createAppContainer(useMocks)` | `diContainer.resolve(token)` | `LeanUiDependencyInjectionExtensions.RegisterLeanUiServices` | `pub struct ServiceContainer` |

---

## Next Steps

- Look up every port, field, compiler API, and diagnostic code (`DI001`–`DI004`, `DOM001`–`DOM002`, `ORM001`–`ORM002`, `MOCK001`) in **[Domain, ORM, DI/IoC & Mocking Reference](./14-di-domain-orm-reference.md)**.
- Learn how to drag and drop Services, DI Modules, Atomic Parts, Mocks, States, and Properties across every mode in **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)**.
