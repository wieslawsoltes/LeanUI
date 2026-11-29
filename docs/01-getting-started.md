# 01 · Getting Started

LeanUI lets you design interactive user interfaces and their underlying ViewModels visually, **mathematically prove their correctness in Lean 4** (directly in your browser via WebAssembly or via local native Lean 4), inspect and time-travel debug live state transitions, and export zero-dependency **Lean 4 (`.lean`)**, **Standalone HTML/JS (`.html`)**, and **React + TypeScript (`.tsx`)** artifacts.

---

## Prerequisites

- **Node.js 20+** and **npm 10+** (required for TypeScript monorepo packages and Studio).
- **Optional — Native Lean 4 (`v4.14.0`)**: Only needed if you want to run native `lake build` proofs locally (`npm run codegen:lean` / `npm run verify:lean`). Client-side browser proofs via Lean 4 WASM require **zero Lean installation**.

---

## Installation & Running Locally

```bash
# 1. Install all monorepo workspace dependencies
npm install

# 2. Fetch client-side Lean 4 WASM Init assets (~47.7 MiB compressed, gitignored)
npm run fetch:lean-wasm

# 3. Build all 9 workspace packages (core, verifier, codegen, lean-wasm, lean-server, mcp-server, agent-harness, cli, studio)
npm run build

# 4. Run the full verification & integration test suite
npm test

# 5. Start LeanUI Studio (with live /mcp, /acp, /agent & /docs endpoints)
npm run dev
```

Open **`http://localhost:5173/`** in any modern Chromium, Safari, or Firefox browser (and **`http://localhost:5173/docs/`** or click **`Docs`** in the topbar for this manual).

---

## Workspace Tour

LeanUI Studio is organized into three clean industrial layers:

1. **Compact 44px Top Command Bar**:
   - **Left**: Brand mark + editable active module namespace (`LeanUI / BoundedCounter`).
   - **Center**: Specification Preset selector (13 verified presets), `+ Node` menu (all **69 node kinds**, including `app_preview` & `template_preview`), `Templates` (editable Built-In Verified & Custom Component Templates), `⌘K` Command & Module Search Palette, `↶ / ↷` Undo/Redo, Auto-Layout selector (`DAG Layered`, `Swimlanes`, `Auto-Grouped`, `View Tree`, `Compact Grid`) + `Layout`, Docking Layout Preset (`IDE Default`, `Graph Focus`, `Design & UI`, `Proofs & Code`), `Panels ▾` quick-restore menu, and `Export ▾` (Solution JSON, Module JSON, Local Folder Sync, Visual Diff, Lakefile, `.lean`, `.html`, Prototype `.html`, `.tsx`).
   - **Right**: Hero **`λ Prove`** CTA (triggers real Lean 4 formal verification), **`● Verified (0 err)`** live status badge (click to jump to Console), **`Docs`** link (opens full hosted/local documentation portal), **`AAA`** High-Contrast toggle, **Density** preset (`Normal` / `Compact` / `Touch`), and **`☀ / ☾`** Light/Dark theme toggle.
2. **Center Document Bar & 7-Mode Stage Switcher**:
   - Open module tabs on the left (`◈ BoundedCounter`, etc.).
   - Compact 7-mode stage switcher on the right:
     - **`◈ Graph`** — Full node-wire visual editor for the active module (including inline Live App View & Control Template preview nodes).
     - **`⬡ Flow`** — Macro App Flow Architecture Editor showing Views & ViewModels as port-wired nodes across the entire Solution.
     - **`❖ Explode`** — 4-layer 3D **CAD Exploded Assembly View** with live UI parts, Front/Floor tilt, BOM inspector, AutoCAD `3DFORBIT` ring & 3D ViewCube.
     - **`🧊 3D Orbit`** — **3D Isometric Orbit Timeline** stacking recorded state frames with animated flow arcs, Ribbon/Depth Stack layouts, and synchronized playback.
     - **`⊞ Multi`** — Simultaneous Multi-View & Multi-ViewModel side-by-side board.
     - **`▶ Proto`** — Interactive connected multi-screen Prototype Runner.
     - **`⇄ Stages`** — Architectural Stage Lanes & Cross-Module Workflow Flow Graph.
   - Plus **`◫ Split`** (split Center Stage side-by-side with any dockable panel) and **`⤢`** (maximize Center Stage).
3. **12 Universally Dockable, Splittable & Floatable Panels**:
   - Mounted across **Left**, **Right**, **Bottom**, **Center Split**, and **Floating Windows**: `Solution`, `Palette`, `Inspector`, `Preview`, `Agent & MCP` (with 16-widget GenUI & ACP v2), `Timeline`, `Debug`, `Proofs`, `Lean 4`, `HTML`, `React`, and `Console`.

---

## Built-In Verified Presets & Default Enterprise Solution

When Studio boots, it loads the **LeanUI Enterprise Suite** multi-project solution containing 5 projects and 14 interconnected modules (covering all 13 built-in verified presets plus shared `SessionStore`):

| Module | Project | Kind | Highlights |
| :--- | :--- | :--- | :--- |
| **BoundedCounter** | `CoreDesignSystem` | Component | Bounded `Nat` counter (`0 ≤ count ≤ maxLimit`) with formal invariant & disabled guard. |
| **SessionStore** | `CoreDesignSystem` | ViewModel | Shared operator session & `apiQuota` store imported across modules via `module_ref`. |
| **VerifiedDesignPortal** | `CoreDesignSystem` | Screen | Verified WCAG AA `style` tokens, multi-locale `resource` i18n bundle (`en`/`de`/`pl`), `slider` bounds, `accordion`, and user `proof_rule` theorems. |
| **LeanTheoremWorkbench** | `CoreDesignSystem` | Screen | Full Lean 4 proof language workbench (`inductive`, `macro`, `def`, `theorem`/`lemma`) bridged directly into live App UI expressions. |
| **TemplatedDesignStudio** | `CoreDesignSystem` | Screen | Reusable `control_template` blueprints with Light/Dark & EN/DE Resource Dictionaries, `ContentPresenter`, and expanded UI widgets. |
| **VerifiedTemplatesStudio** | `CoreDesignSystem` | Screen | Multi-root `control_template` blueprints (`card`, `grid` with nested `stat`/`badge` View controls, semantic `<button>` root) verified with WCAG AAA, Hoare triples, view constraints, and Lean 4 `control_templates_valid`. |
| **CustomLogicEngine** | `CoreDesignSystem` | Screen | Custom Lean 4 pricing functions (`discountPct`, `applyDiscount`), algebraic theorems, 3-rule `orderValidator`, and 4-state `orderFsm` workflow stepper. |
| **TaskManager** | `TaskWorkspace` | Screen | Typed `collection` list, filter predicates, `List.length_filter_le` invariant, and `SessionRef` import. |
| **InventoryDashboard** | `InventoryOps` | Screen | Sortable Data Table + nested `AuditCounter` **Sub-Program** module. |
| **CartCalculator** | `CommerceSuite` | Screen | Reactive quantity/price computed expressions + non-negative total invariant. |
| **ValidatedForm** | `CommerceSuite` | Screen | Username & terms boolean validation predicate guarding form submission. |
| **HackerNewsReader** | `DataConnectors` | Screen | Live official Hacker News Firebase REST API reader (`top`/`new`/`best`/`ask`/`show`), reactive `data_query` search & score filter, clickable story URLs, and formal `data_sources_valid` + `data_queries_valid` proofs. |
| **AccessOrderDatabase** | `DataConnectors` | Screen | MS Access–style relational `customers` + `orders` database with Autonumber PK, verified Foreign Key (`orders.customerId → customers.id`), `INNER JOIN` query, inline Auto-Form with FK lookup dropdown, and CSV export. |
| **FirebaseLiveWorkspace** | `DataConnectors` | Screen | Modern Firebase Cloud Firestore realtime multi-tab synced workspace (`BroadcastChannel` + `localStorage` + security rules) paired with a Local CSV/JSON file importer (`local_file`). |

You can switch between modules from the **Solution Explorer** (`⊞ Solution`), the **Topbar Preset Selector**, **Command Palette (`⌘K`)**, or by following **Connected View links** in Preview / Multi-View / Prototype mode.

---

## Zero-Server GitHub Pages Deployment

LeanUI Studio deploys as a 100% static site on GitHub Pages with real client-side Lean 4 proving:

- **COOP/COEP via Service Worker**: `apps/studio/public/coi-serviceworker.js` enables `SharedArrayBuffer` automatically on static hosts so the Lean 4 WebAssembly kernel runs in a Web Worker with zero backend services.
- **Relative Asset Paths**: Vite builds with `base: './'` so Studio works on both root domains and `/<repo>/` GitHub Pages subpaths.
- **Automated CI**: `.github/workflows/pages.yml` builds all packages, runs tests, caches/fetches the `lean-wasm` assets, and publishes `apps/studio/dist` on push to `main`.
