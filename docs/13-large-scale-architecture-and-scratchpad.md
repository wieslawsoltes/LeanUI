# 10,000+ Views/ViewModels Scalability & Interactive Scratchpad Guide

LeanUI is engineered from the ground up to design, formally verify, inspect, and prototype **hyper-scale enterprise applications with 10,000+ Views, ViewModels, Components, Templates, and Workflows** — while pairing that macro scale with **`✎ Scratchpad`**, a freeform multi-view live preview canvas where you can drop **any number of live view instances** and **wire live test data** (Fixtures, Scenario Matrices, Boundary Sweep Generators, and Cross-View Preview Bindings) with real-time Lean 4 invariant feedback.

<!-- diagram: studio-10k-scale | Hyper-Scale 10,000+ Module Flow Architecture with SpatialGridIndex, Folder Clusters & 4-Tier Semantic Zoom -->

<!-- diagram: studio-scratchpad-testing | Interactive Scratchpad Multi-View Canvas with Live Fixtures, Generators & Automated Assertions -->

---

## 1. Architectural Foundations for 10,000+ Views & ViewModels

Traditional node-graph UIs collapse beyond ~300–500 modules because of `O(N²)` graph scans, unindexed DOM rendering, synchronous `localStorage` serialization, and redundant verification loops. LeanUI eliminates every one of those bottlenecks across `@leanui/core`, `@leanui/verifier`, and `@leanui/studio`:

```text
  Solution (10,000+ Views / VMs across 20 Domains × 5 Folders)
     │
     ├──▶ WeakMap SolutionGraphIndex         O(1) moduleById / projectById / outLinks / inLinks
     │                                        <2ms ranked full-text search across 10,000 modules
     │
     ├──▶ 2D Uniform SpatialGridIndex        <0.2ms camera frustum culling & O(1) hit-testing
     │
     ├──▶ Structural-Signature Verifier      Verifies all 10,000 modules in ~250–350ms (0 errors)
     │
     └──▶ 4-Tier Semantic Zoom Pyramid (⬡ Flow):
            LOD 0   Domain / Project Galaxy       (20 Domain Super-Nodes + Aggregated Edges)
            LOD 0.5 Folder Sub-Clusters           (5–20 Bounded-Context Folder Super-Nodes)
            LOD 1   60fps High-DPI Canvas World   (All 10,000+ Nodes + 4 Live Heatmaps + Hover)
            LOD 2   Virtualized Interactive DOM   (Frustum-Culled Macro Cards + Live Port Wiring)
```

### Core Performance Primitives (`@leanui/core` & `@leanui/verifier`)

| Primitive | File | Algorithmic Complexity | Role at 10,000+ Scale |
| :--- | :--- | :--- | :--- |
| **`SolutionGraphIndex`** | `packages/core/src/solution/scale-index.ts` | `O(1)` lookup, `O(1)` adjacency, WeakMap-cached | Powers `findModuleInSolution`, `analyzeSolutionArchitecture`, `computeNeighborhood`, and `<2ms` ranked search across 10k+ modules |
| **`SpatialGridIndex<T>`** | `packages/core/src/solution/scale-index.ts` | `O(1)` amortized insert, `<0.2ms` `queryRect` & `hitTestPoint` | Culls camera frustum for 60fps Canvas World + Virtualized DOM cards and instant hover/click selection |
| **`computeFolderClusterGraph`** | `packages/core/src/solution/scale-index.ts` | `O(M + E)` | Builds **LOD 0.5 Folder Sub-Clusters** bridging Domain Galaxy (20 projects) and individual modules (500/project) |
| **`computeFastWorldLayout`** | `packages/core/src/solution/scale-index.ts` | `O(V + E)` (head-pointer BFS, zero `Array.shift()`) | Computes deterministic `clusters`, `swimlanes`, or `layered` layouts + populates `SpatialGridIndex` for 10,000 modules in `<100ms` |
| **Structural Signature Verification** | `packages/verifier/src/solution-verifier.ts` | Memoized by `(moduleId, version)` + graph signature | Formally verifies 10,000 modules with 0 errors in **~330ms** without skipping any contract, `module_ref`, or `WorkflowLink` checks |
| **Offscreen-Cached Minimap** | `apps/studio/src/ui/app-flow-stage.ts` | `<0.1ms` per pan frame | Pre-renders all 10,000 node dots to an offscreen canvas bitmap and composites only the viewport rectangle on pan/zoom |
| **CSS Layout Containment** | `apps/studio/src/styles/app-flow.css` & `scratchpad.css` | `content-visibility: auto; contain-intrinsic-size` | Isolates layout and paint per Multi-View tile and Scratchpad preview card so mutating one preview never triggers full-board reflow |

---

## 2. Navigating 10,000+ Views in `⬡ Flow` Mode

### Quick Launch: Load the 10,000-Module Hyper-Scale Sample
1. **1-Click Explorer Benchmark**: Click **`⚡ 10k`** in the left **Solution Explorer** toolbar (hold `Shift + Click` for the classic 1,200-module benchmark).
2. **From Solution Hub**: Click **`+ New`** in Solution Explorer → select **`Hyper-Scale Enterprise Cloud (10,000 Views/VMs)`** (`hyper_scale_10k`).
3. **From CLI**:
   ```bash
   npx @leanui/cli --new-solution hyper_scale_10k --name AcmeCloud --out acme-10k.leanui-sln.json
   ```

### Mastering the 4-Tier Semantic Zoom Pyramid
Switch to **`⬡ Flow`** in the Center Stage header bar:

1. **LOD 0 — Domain / Project Galaxy (`Galaxy`)**
   - Displays all **20 Enterprise Domains** (`CoreDesignSystem`, `IdentityAuth`, `BillingLedger`, `OrderFulfillment`, `InventoryWMS`, `CustomerCRM`, `AnalyticsBI`, `WorkflowEngine`, `CatalogPIM`, `ComplianceAudit`, `NotificationsHub`, `AdminConsole`, `PaymentsGateway`, `SupplyChainERP`, `SupportDesk`, `TelemetryAPM`, `AIFeatureStudio`, `PartnerPortal`, `MobileFieldOps`, `EnterpriseSecurity`) with aggregated cross-domain edge counts and per-project verification status.
   - Click any Domain card (e.g. `BillingLedger (500 mod)`) to drill down.
2. **LOD 0.5 — Folder Sub-Clusters (`Folders`)**
   - Automatically activates when entering any large Project (>48 modules with multiple folders).
   - Displays bounded-context **Folder Sub-Clusters** (e.g. `Invoices`, `Subscriptions`, `Tax`, `Payouts`, `Disputes` — 100 modules each) with aggregated inter-folder workflow counts.
   - Click any folder cluster to drill straight into its interactive cards, **or** click **`Canvas 10k`** in the breadcrumb bar to view all modules simultaneously!
3. **LOD 1 — 60fps High-DPI Canvas World (`Canvas 10k`) + Architecture Heatmaps**
   - Renders **all 10,000 Views & ViewModels live on one interactive High-DPI `<canvas>`** at 60fps!
   - Switch **`Heatmap:`** in the breadcrumb bar to inspect architecture health across the entire 10,000-module enterprise instantaneously:
     - **`Domain`**: Project color coding across all 20 bounded contexts.
     - **`Health`**: Emerald = Verified (`0 err`), Red = Verification Errors, Amber = Unreachable Orphan Screen.
     - **`MVVM Layer`**: Cyan = Views & Flows, Violet = ViewModels & Data, Magenta = Components & Control Templates.
     - **`Reachability`**: Blue = Entry Screen, Emerald = Reachable from Entry, Amber = Dead-End Screen, Slate = Unreachable.
   - **Hover** any node for an instant spatial tooltip; **Click** to inspect live state/links in the right Architecture Inspector; **Double-click** to open its micro Node Graph; **Click the Minimap** to teleport anywhere across the 10k world!
4. **LOD 2 — Frustum-Culled Virtualized Interactive DOM Cards (`Cards`)**
   - Zoom in past `58%` (or click **`Cards`** / drill into a folder) to seamlessly promote only the cards inside your camera viewport into full interactive DOM Macro Cards with live state chips, Lean 4 invariant badges, `⚡ Action` simulation triggers, and drag-and-drop port wiring.
   - Pan freely across hundreds or thousands of modules — cards stream smoothly in and out of the DOM via `SpatialGridIndex.queryRect(...)` with zero truncation!
5. **Instant 10k Jump-to-Node Search**
   - Type any module, project, or folder name into **`Jump across 10,000 views…`** in the Flow toolbar.
   - Ranked results appear in `<2ms`; click any match (or press `Enter`) to teleport straight to that module in interactive LOD 2!

---

## 3. Every Other Studio Mode Upgraded for 10,000+ Scale

| Stage Mode | 10,000+ Scale Upgrade |
| :--- | :--- |
| **`⊞ Multi` (Multi-View Board)** | Replaces the 60-item dropdown with a **`<2ms` 10k-scale Instant Searchable Quick-Pin Picker**, adds **`⇄ Connected`** and **`📁 Folder`** batch pinning, and isolates per-tile layout/paint with `content-visibility: auto`. |
| **`▶ Proto` (Interactive Prototype)** | Upgrades the Left Flow Rail with a live **10,000-view search box** prioritizing connected neighbors so any screen in a 10k app can be launched, simulated, and wired. |
| **`⇄ Stages` (Solution Stage Board)** | Uses `O(1)` `SolutionGraphIndex` lookups, live search filtering, and paginated stage lanes (`‹ 1/11 ›`) so every module is accessible without truncation. |
| **`❖ Explode` (3D CAD Explode)** | Automatically slices `solution` scope on huge apps (>36 modules) to the active module's **2-hop neighborhood + active folder** (capped at 36 3D planes) for guaranteed 60fps 3D orbit. |
| **Solution Explorer** | Virtualized `O(1)` row-slicing tree + instant search + **`⚡ 10k`** 1-click Hyper-Scale generator. |
| **Auto-Save Protection** | `saveSolutionToBrowser()` uses `O(1)` module counting and automatically skips synchronous `localStorage` serialization on huge (>250 module) solutions to prevent UI stalls and quota exhaustion (Disk Save `.leanui-sln.json` always works losslessly). |

---

## 4. `✎ Scratchpad` Mode — Freeform Multi-View Previews & Live Test-Data Wiring

Switch to **`✎ Scratchpad`** in the Center Stage header bar (or open the curated **`Scratchpad Multi-View & Test-Data Lab`** template via `+ New` or the **`🧪 Lab Sample`** button inside Scratchpad!).

`✎ Scratchpad` is an infinite freeform design & testing canvas where you can:
1. **Insert ANY number of Live View Preview Cards** — including **multiple independent instances of the exact same View** side-by-side (e.g., Mobile `340px`, Tablet `480px`, and Desktop `640px`, or "Valid Input" vs "Edge Case" vs "Invariant Breach").
2. **Create Live Test Data Nodes** and wire them visually to Preview Cards:
   - **`+ Fixture`** (`▤`, cyan): Editable typed key-value test payloads (`Nat`, `Int`, `Bool`, `String`) — edit any field inline and watch every wired preview update immediately.
   - **`+ Scenario`** (`◈`, violet): Multi-preset scenario switcher chips (e.g., *Empty Cart*, *Standard Order*, *Bulk Cap*, *Invariant Breach*) to flip an entire board of views between states in one click.
   - **`+ Generator`** (`⟳`, emerald): Live range sweeper supporting **`boundary`**, **`linear`**, and **`random`** modes with an interactive slider, **`⏭ Step`** button, and **`▶ Sweep`** auto-play timer!
3. **Wire Data → View AND View → View**:
   - Drag from any right output dot (**`* All Matching Fields`** or a specific field like `count`, `qty`, `username`) on a Test Data Node or Preview Card → drop onto any left input dot on a Preview Card!
   - **Pure Transform Expressions (`ƒ(x)`)**: Click any wire pill to open the Wire Inspector and add a deterministic LeanUI `ExprEngine` transform in `x` (for example `Math.min(100, x * 2)`, `x + 10`, or `x * 3`).
   - **Cross-View Preview-to-Preview Binding**: Wire an output state from Preview Card A (e.g., `BoundedCounter.count`) directly into an input state of Preview Card B (e.g., `CartCalculator.qty`) — clicking `+ Increment` inside Card A updates Card B live!
4. **Real-Time Lean 4 Invariant Feedback on Every Card**:
   - Each preview card displays a live **`✓ N inv`** emerald badge — and immediately flashes **`✗ Breach`** with a crimson border if a wired Scenario or Boundary Generator drives the view outside its formally specified invariant!
5. **Persisted Multi-Board Workspace**:
   - Every Scratchpad board (`cards`, `dataNodes`, `wires`, `scenarios`, `generator` configs) is persisted cleanly inside `solution.scratchpads` in `.leanui-sln.json`.

### Built-In Scratchpad Sample Boards (`scratchpad_showcase`)
Load **`Scratchpad Multi-View & Test-Data Lab`** (`+ New → Scratchpad Multi-View & Test-Data Lab` or click **`🧪 Lab Sample`** inside Scratchpad) to explore **3 turnkey pre-wired boards**:

1. **Board 1 · Responsive & Boundary Matrix**:
   - Compares `BoundedCounter` (Mobile 340px), `BoundedCounter` (Desktop with `Math.min(10, x * 2)` transform wire!), and `CartCalculator` (Desktop 640px).
   - Driven simultaneously by **Checkout Scenarios** + **Count Boundary Sweeper** + a live cross-view wire (`BoundedCounter.count → CartCalculator.qty`).
2. **Board 2 · Cross-View Master-Detail Pipeline**:
   - Wires **Operator Fixture** → `SessionStore` alongside live `TaskManager` and `InventoryDashboard` previews.
3. **Board 3 · Form Validation & Stress Lab**:
   - Runs **two independent instances of `ValidatedForm` side-by-side** — one wired to a *Valid Registration Fixture* (`GraceHopper`, terms checked) and one wired to an *Invalid / Boundary Scenarios* switcher (*Empty*, *Too Short*, *Terms Unchecked*, *Valid Override*) — next to `CustomLogicEngine`.

---

## 5. Automation via CLI & MCP Server

### CLI
```bash
# Generate and verify a 10,000-module Hyper-Scale Enterprise Cloud solution
npx @leanui/cli --new-solution hyper_scale_10k --name Cloud10k --out cloud-10k.leanui-sln.json
npx @leanui/cli --solution cloud-10k.leanui-sln.json --check

# Generate the 3-board Scratchpad Lab solution
npx @leanui/cli --new-solution scratchpad_showcase --name ScratchpadLab --out scratchpad-lab.leanui-sln.json
```

### MCP Server Tools (for AI Agents)
- **`inspect_folder_clusters`**: Returns LOD 0.5 Folder Sub-Clusters and aggregated inter-folder workflow counts for any project in a 10k+ solution.
- **`manage_scratchpad`**: Programmatically `list`, `create_board`, `add_card`, `add_data` (`fixture`/`scenario`/`generator`), `add_wire` (with `transformExpr`), `set_scenario`, `step_generator`, and `evaluate` effective state across all cards on a board.
- **`search_solution`**: Fast indexed search across 10,000+ modules, folders, kinds, and diagnostics.
