# Tutorial · `⬡ Flow` Mode Step-by-Step (Connecting Views & ViewModels from 5 to 10,000+ Modules)

**`⬡ Flow`** is LeanUI Studio's macro architecture editor for designing, connecting, simulating, and auditing multi-view, multi-ViewModel applications — from a clean 5-screen MVVM app all the way to a **10,000-module enterprise cloud** running at 60fps.

<!-- diagram: mode-appflow-interactions | Stage Mode 2 · Macro App Flow — Cross-Module Workflow Links & Per-Module Verification Badges -->

---

## Part 1 · Explore a Deeply Connected Multi-View Architecture (18 Views & VMs)

LeanUI ships with a flagship showcase specifically designed to demonstrate how many Views, Shared ViewModels, Design Templates, Workflows, and Data Connectors work together cleanly.

### Step 1: Launch the 18-View SaaS Showcase
1. Click **`⬡ Flow`** in the Center Stage mode bar.
2. Click **`⬡ 18-View SaaS`** in the Flow toolbar (or open **Solution Explorer → `+ New` → `Connected Multi-View SaaS Showcase (18 Views & VMs)`**).
3. Observe the 4 cleanly separated projects wired together by **27 typed Flow connections** (`0 err`, `0 broken ports`, `100%` screen reachability):
   - **`SharedViewModels`** (violet): `AuthSessionVM`, `BillingLedgerVM`, `TenantQuotaVM`, `TaskBacklogVM`
   - **`DesignSystemKit`** (magenta): `BrandTokens`, `VerifiedCards`, `ActionButton`, `KpiScoreWidget`
   - **`DomainWorkflows`** (emerald): `PricingSafetyProofs`, `OrderPipelineFSM`, `OrdersSQL`, `LiveTelemetryFeed`
   - **`ApplicationViews`** (cyan): `LaunchpadHome` (`★ Entry`), `OperationsDashboard`, `CheckoutCart`, `CustomerOnboarding`, `InventoryOps`, `AdminSettings`

### Step 2: Switch Between the 3 Macro Architecture Layouts
Use the **`Layout:`** dropdown in the top Flow toolbar and click **`Auto-Layout`**:
1. **`Layered Flow DAG`**: Topological left-to-right flow placing Shared ViewModels on the left and downstream Interactive Views on the right.
2. **`MVVM Swimlanes`**: Three clean horizontal bands separating **ViewModels / Proofs / Data**, **Components / ControlTemplates / Design**, and **Interactive Screens / Workflows**.
3. **`Domain Clusters`**: Groups every module inside dashed project frames matching C4 bounded contexts.

### Step 3: Filter Wire Channels & Focus on One User Journey
1. Click the colored channel filter pills (`→ Navigate`, `⚡ Event`, `⇄ State Sync`, `⇢ Dependency`) to isolate navigation routes vs shared ViewModel dependencies.
2. Click any View or ViewModel card (for example `OperationsDashboard`), then click **`◎ Focus: Off`** to cycle:
   - **`1-Hop`**: Highlights only direct incoming/outgoing neighbors and dims the rest of the canvas.
   - **`2-Hop`**: Reveals the full 2-step causal neighborhood across ViewModels and sibling screens.
   - **`Off`**: Restores full architecture visibility.

---

## Part 2 · Wire Views & ViewModels Visually (Port-to-Port & 1-Click Scaffolding)

### Step 4: Drag a Live Wire Between Two Modules
1. Hover over any colored **right output port dot** on a View or ViewModel card (e.g. `AddLoad` on `OperationsDashboard`, or `balance` on `BillingLedgerVM`).
2. Drag the dashed wire onto any **left input port dot** on another module:
   - Drop onto **`Route In`** → auto-classifies as **`→ Navigate`** (`slide` transition).
   - Drop onto an **`Action` / `Event`** port → auto-classifies as **`⚡ Event`**.
   - Drop onto a **`State`** port → auto-classifies as **`⇄ State Sync`**.
   - Drop onto **`VM / Data In`** → auto-classifies as **`⇢ Dependency`**.
3. Click the midpoint label pill of any wire to edit its **Connection Kind**, **Label**, **Source/Target Ports**, optional **Guard Expression** (e.g. `apiQuota > 0`), and **Route Transition** (`none` / `fade` / `slide` / `modal`) in the right **Connection Inspector**.

### Step 5: 1-Click Connected Scaffolding
1. Select any Screen card (e.g. `CheckoutCart`).
2. In the right **Inspector** under **1-Click Connected Scaffolding & Testing**:
   - Click **`+ Connect New View →`** to generate a new verified screen right beside it and automatically wire a `navigate` link!
   - Click **`+ Attach ViewModel ←`** to generate a new shared State Store ViewModel and wire a `dependency` link!
   - Click **`✎ Test Cluster in Scratchpad`** to immediately pull the selected module + its connected 1-hop neighbors into a pre-wired **`✎ Scratchpad`** live test board!

---

## Part 3 · Live Cross-Module Workflow Simulation & Auto-Walk

### Step 6: Simulate Actions Live on the Flow Canvas
1. Click **`▶ Simulate`** in the Flow toolbar. Inline **`⚡ Action`** buttons appear directly on every View and ViewModel card, and the green **Live App Flow Sim** journey strip opens above the canvas.
2. Click **`⚡ Increment`** on `LaunchpadHome` or **`⚡ Deposit`** on `BillingLedgerVM`.
3. Watch the fired SVG wire animate with a pulsing green flow dash, downstream ViewModel state badges update live, and each hop append to the Journey Strip!
4. Click **`⏭ Auto-Walk`** to watch Studio automatically step through connected Views & ViewModels every 1.2 seconds along wired routes — click **`⏸ Stop Walk`** or **`↺ Reset Sim`** anytime.

---

## Part 4 · Scaling to 10,000+ Views & ViewModels at 60 FPS

### Step 7: Generate & Navigate the 10,000-Module Hyper-Scale Cloud
1. Click **`⚡ 10k`** in the Solution Explorer toolbar (or **`+ New` → `Hyper-Scale Enterprise Cloud (10,000 Views/VMs)`**).
2. Watch `20 proj • 10,000 mod • 0 err` verify in milliseconds and switch to **`⬡ Flow`**:
   - **LOD 0 — Domain Galaxy (`Galaxy`)**: Inspect all **20 enterprise domain super-nodes** and inter-domain edge bundles.
   - **LOD 0.5 — Folder Sub-Clusters (`Folders`)**: Click any domain (e.g. **`BillingLedger`**) to reveal its **5 bounded-context folder clusters** (`Disputes`, `Invoices`, `Payouts`, `Subscriptions`, `Tax` — 100 modules each).
   - **LOD 1 — 60fps Canvas World (`Canvas 10k`) + 4 Heatmaps**: Click **`All Domains (10,000)`** in the breadcrumb bar, then click **`Canvas 10k`**. All 10,000 Views & ViewModels render live on a High-DPI HTML5 `<canvas>`.
     - Switch **`Heatmap:`** between **`Domain`**, **`Health`**, **`MVVM Layer`**, and **`Reachability`** to audit the entire enterprise in one glance.
     - Hover any pixel/card for an instant spatial tooltip; click the bottom-right **Minimap** to teleport anywhere across the 10,000-node world.
   - **LOD 2 — Instant Jump Search & Frustum-Culled Cards (`Cards`)**: Type `BillingInvoices` into **`Jump across 10,000 views…`** and press `Enter` (or click a result). Studio teleports straight to that module in interactive **LOD 2 Virtualized Cards** where only viewport-visible cards exist in the DOM!

---

## Next Steps
- Test any connected Flow cluster with live fixtures, scenarios, and automated assertions in **[Tutorial · `✎ Scratchpad` Testing Mode](./guide-scratchpad-testing.md)**.
- Run connected Views side-by-side in **[Tutorial · `⊞ Multi` Mode](./guide-multi-view-mode.md)**.
- Walk through clickable device frames in **[Tutorial · `▶ Proto` & `⇄ Stages` Modes](./guide-prototype-and-stages.md)**.


---

## WYSIWYG Drag & Drop in Flow Mode

- **Drag any Module from Solution Explorer onto open Flow Canvas**: Positions and focuses that module at exact world coordinates `(x, y)`.
- **Drag any Module directly onto an existing Flow Node** (purple halo `⇄ Wire A → B`): Instantly creates a typed `WorkflowLink` (`navigate`, `state_sync`, or `dependency`) and re-verifies port contracts.
- **Drag a Folder or Project from Solution Explorer onto Flow**: Filters and zooms directly into that project or folder cluster.
- **Drag any Node Palette item onto Flow**: Scaffolds a brand-new module of the matching kind (`mvvm_screen`, `viewmodel_store`, `lean_proof_module`, `data_connector`, `workflow_fsm`, or `design_tokens`) right at `(x, y)`.

See the complete **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** for all cross-panel gestures.
