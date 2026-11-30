# Tutorial · Dependency Injection, IoC, Domain Models, ORM & Mocking

LeanUI brings **Clean Architecture, Dependency Injection (IoC), Domain Object Models, Database/ORM Mappings, and Live Swappable Mocking** directly into the visual node graph, formally verified by the Verifier and Lean 4 kernel, testable live in **Live Preview** and **Scratchpad**, inspectable in **Flow** and **3D CAD Explode**, and compilable to **Lean 4, TypeScript/React, HTML, Uno C# (EF Core + `IServiceCollection`), and FerroUI Rust**.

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

## Part 2 · Full Clean Architecture: Domain, ORM, IoC & Mocks (`clean_arch_orm` & `enterprise_di_orm`)

Ready to see every piece working together at enterprise scale?

1. **Load the Full Showcase**:
   - Choose **`Clean Architecture: Domain, ORM, DI/IoC & Mocks`** (`clean_arch_orm`) from the Preset dropdown — OR open **`Solution Hub → Full Clean Architecture: DI, IoC, Domain, ORM & Mocking`** (`enterprise_di_orm`, 4 Projects, 8 Modules, 10 Flow Wires, 2 Mock Scratchpad Boards).
2. **Model Domain Aggregates & Foreign Keys**:
   - Select **`Order` (`domain_entity`)** in the Graph Canvas.
   - In **Inspector**, inspect its `entityKind: aggregate`, `namespace: Commerce.Domain`, primary key (`id`), FK field (`customerId → Customer.id`), and domain invariant `totalCents >= 0`.
3. **Map Entities to SQL / EF Core / Prisma / Diesel (`db_mapping`)**:
   - Select **`OrdersTable` (`db_mapping`)**.
   - In **Inspector**, switch **ORM / SQL Dialect** between `postgres`, `sqlite`, `sqlserver`, `ef_core`, `prisma`, and `diesel` and watch the **Generated SQL DDL** (`CREATE TABLE`, `PRIMARY KEY`, `FOREIGN KEY`, `CREATE INDEX`) update in real time!
   - Notice `OrdersTable.rows` wires directly into **`OrdersGrid` (`table`)** so seed repository rows render live in Preview, while `OrdersTable.repo` wires as an injectable `Service` (`IOrderRepository`) into **`OrderService`** and **`EnterpriseContainer`**!
4. **Verify IoC Health Statically (`DI001`–`DI004`)**:
   - Try changing **`OrderService`** (`scoped`) to **`singleton`** in Inspector while it depends on `scoped` `IOrderRepository`:
     - The Verifier immediately flags **`DI003 — Captive dependency: singleton 'OrderService' injects shorter-lived scoped 'IOrderRepository'`**!
   - Switch it back to `scoped` and watch the status return to **`✓ Verified (0 err)`**.
5. **Explore in `⬡ Flow` and `❖ 3D CAD Explode`**:
   - In **`enterprise_di_orm`**, switch to **`⬡ Flow`** to see all 4 projects (`Domain.Models` → `Infrastructure.Database` → `Application.Services` → `Presentation.Views`) connected by 10 typed dependency/event/state-sync wires.
   - Switch to **`❖ Explode`** to inspect `Domain` + `ORM` on Plane L0, `Contracts` + `Services` + `IoC` + `Mocks` on Plane L1, and Live UI on Plane L3!

---

## Part 3 · Scratchpad Mock & Fault-Injection Testing

1. Switch the center stage to **`✎ Scratchpad`**.
2. Pick **`DI Container & Mock Fault-Injection Harness`** (`di_mock_harness`) from the Template dropdown and click **`+ Template`** (or click **`+ Mock`** in the Scratchpad toolbar, or drag a **`Mock Service`** node straight from **Node Palette** onto the Scratchpad canvas!).
3. On the amber **`🎭 Mock DI`** card, click between **`Live Production DI`**, **`Deterministic Stub`**, and **`504 Fault Injection`** chips to watch the wired Preview Card update live side-by-side against the unmocked Live IoC card.
4. Click **`▶ Run Tests`**:
   - The Automated Test Matrix sweeps **Current State + every Mock Preset (Live, Stub, 504 Fault)** and reports exact pass/fail results for every Lean 4 invariant and custom assertion.
5. Click **`⬇ Tests`** to export a standalone `node:test` regression test suite.

---

## Part 4 · Multi-Target Code Generation Summary

| Feature | Lean 4 (`λ`) | React / TS (`⚛`) | HTML / JS (`◇`) | Uno / C# (`◈`) | FerroUI / Rust (`🦀`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`domain_entity`** | `structure` + `.invariantOk` | `export interface` | Runtime schema | `public sealed record` | `#[derive(Debug, Clone)] pub struct` |
| **`db_mapping`** | `*_table`, `*_dialect`, `*_ddl` | `*_DDL` + `*Repository` class | `LEANUI_DI.ddl` | `*Configuration` + `I*Repository` + SQL DDL | `pub const *_DDL: &str` |
| **`service_contract`** | `structure *Contract` | `export interface I*` | Contract token | `public interface I*` | `pub trait *: Send + Sync` |
| **`service_class`** | `def *_impl` | `export class *` + ctor DI | `LEANUI_DI.services` | `public sealed class *(deps)` | `pub struct *` + `impl Trait` |
| **`mock_service`** | `def *_mock` | `export class Mock*` + `callCount` | `LEANUI_DI.mocks` | `public sealed class Mock*` + `CallCount` | `pub struct Mock* { calls: AtomicUsize }` |
| **`di_container`** | `*_bindings` + `theorem *_di_verified` | `class AppContainer` + `createAppContainer(useMocks)` | `diContainer.resolve(token)` | `LeanUiDependencyInjectionExtensions.RegisterLeanUiServices` | `pub struct ServiceContainer` |

---

## Next Steps

- Look up every field, port, and diagnostic code (`DI001`–`DI004`, `DOM001`–`DOM002`, `ORM001`–`ORM002`, `MOCK001`) in **[Domain, ORM, DI/IoC & Mocking Reference](./14-di-domain-orm-reference.md)**.
- Learn how to drag and drop Services, Mocks, Modules, States, and Properties across every mode in **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)**.
