# Tutorial · `▶ Proto` & `⇄ Stages` Modes Step-by-Step (Interactive Prototypes & Architecture Auditing)

Once your Views and ViewModels are connected in **`⬡ Flow`**, use **`▶ Proto`** to walk through real end-to-end user journeys in responsive device frames and export zero-dependency stakeholder prototypes — and use **`⇄ Stages`** to audit your entire Solution grouped by architectural tier.

---

## Part 1 · `▶ Proto` (Interactive Connected Prototype Runner)

<!-- diagram: mode-prototype-interactions | Stage Mode 6 · Interactive Prototype — Multi-Screen Navigation Hotspots & Standalone Prototype Export -->

### Step 1: Launch a Multi-Screen Journey
1. Load **Connected Multi-View SaaS Showcase (18 Views & VMs)** (or **LeanUI Enterprise Suite**).
2. Click **`▶ Proto`** in the Center Stage header bar.
3. Switch device frames using **`Desktop`**, **`Tablet`**, and **`Mobile`** in the toolbar.
4. Notice the live device status bar displaying `prototype://Namespace/ModuleName`, the module kind badge, and a real-time **`✓ Invariants`** formal health pill!

### Step 2: Enable Auto-Follow & Walk Through Wired Screens
1. Check **`Auto-Follow`** in the prototype toolbar.
2. Click an action button inside the live screen (for example **`+ Increment`** on `LaunchpadHome` or **`+1`** on `CheckoutCart`).
3. Studio executes the ViewModel action, propagates all **`state_sync`** and **`event`** links across shared ViewModels, and **automatically navigates with a smooth `slide`/`fade`/`modal` transition** to the destination screen wired on that action!
4. Use the top-left **`←` / `→` History Arrows** or clickable **Breadcrumb Trail** to step back and forth through visited screens.

### Step 3: Interact with Live Shared ViewModels & Search 10,000 Views
1. Keep **`◧ Flow Map`** open on the left rail:
   - **Live Shared ViewModels**: Inspect shared stores (`SessionStore`, `AuthSessionVM`, `BillingLedgerVM`) live while navigating screens, and click **`⚡ Action`** buttons directly on a shared ViewModel to watch the current screen react immediately!
   - **10k-Scale Searchable Views List**: Type any view name into **`Search … views…`** to jump to any screen even in a 10,000-module enterprise cloud!
2. **Wire a New Route Inline**: Under **Connected View Transitions** below the device frame, use **`+ Connect:`** to pick a target view, select `navigate` / `event` / `state_sync`, enter a label, and click **`Link View`** without leaving Prototype mode!

### Step 4: Export a Zero-Dependency Clickable HTML Prototype
1. Click **`⬇ Export Proto`** in the Prototype toolbar.
2. Studio generates a single self-contained `<SolutionName>-prototype.html` bundling all screens, ViewModel reducers, and navigation transitions — anyone can double-click and test it offline in a browser!

---

## Part 2 · `⇄ Stages` (Solution Stage Board & Architectural Audit)

<!-- diagram: mode-stages-split-interactions | Stage Mode 7 · Solution Stages Audit Board & Split-Screen Synchronized Editing -->

### Step 5: Audit Every Module by Architectural Stage
1. Click **`⇄ Stages`** in the Center Stage header bar.
2. Inspect the **3 canonical MVVM architectural lanes** in **`Stage Lanes`** view:
   - **Stage 1 · ViewModels, Proofs & Data**: Shared state stores, Lean 4 theorem modules, and relational/API data connectors.
   - **Stage 2 · Components, Templates & Design**: Reusable widgets, multi-root ControlTemplates, and WCAG AA/AAA design token dictionaries.
   - **Stage 3 · Interactive Screens & Workflows**: User-facing screens, forms, dashboards, and state machines.
3. Every card shows its project accent stripe, folder path, node count, outgoing route pills, `✓ Verified` status, and 1-click **`◈ Graph`**, **`⊞ Multi`**, and **`▶ Proto`** buttons.

### Step 6: Filter, Paginate & Manage Cross-Module Links at 10,000+ Scale
1. Filter by **Project** using the project dropdown, or type into **`Filter … mod…`** for instant indexed search across 10,000+ modules.
2. Browse large projects cleanly with the **`‹ 1/N ›`** page controls (48 modules per page) or switch to **`Flow Graph`** view for a macro project-level dependency canvas.
3. Use the top-right **`+ Connect`** bar to add cross-module links, or click `×` on any pill in the links strip to remove obsolete links.


---

## WYSIWYG Drag & Drop in Prototype & Stages Modes

- **Prototype Device Frame**: Drag any module from **Solution Explorer** or the **Left Flow Rail** onto the Device Frame to navigate immediately.
- **Prototype Connected Transitions**: Drag any module onto the **Connected View Transitions** card below the Device Frame (purple halo) to wire a new clickable transition from the current screen.
- **Prototype ViewModel Chips**: Drag live Shared ViewModel state chips directly onto **Scratchpad**, **Live Preview**, or **Inspector** inputs.
- **Workflow Stages Lanes (`⇄ Stages`)**: Drag any stage card between **Stage 1 (`viewmodel`)**, **Stage 2 (`component`)**, and **Stage 3 (`screen`)** to reclassify its module kind visually — or drop one card directly onto another card to wire a `WorkflowLink`.

See the complete **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** for all cross-panel gestures.
