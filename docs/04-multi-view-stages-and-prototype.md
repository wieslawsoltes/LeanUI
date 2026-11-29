# 04 · Multi-View, Stages, Prototype & Large-Scale Solutions

LeanUI is engineered for large-scale applications with **1,000+ Views and ViewModels** and provides a 5-mode center Stage Switcher (`◈ Graph | ⬡ Flow | ⊞ Multi | ▶ Proto | ⇄ Stages`) in the document bar so you can fluidly switch between micro node-graph editing, macro multi-view/multi-VM architecture wiring, simultaneous live boards, interactive prototypes, and stage lanes.

---

## 0. Macro App Flow Architecture Editor (`⬡ Flow`)

Switch to **`⬡ Flow`** to edit your **entire multi-view, multi-ViewModel application as an interactive infinite-canvas node graph**:

<!-- diagram: mode-appflow-interactions | Macro App Flow Interactive Guide — Drag Cross-Module Workflow Links & Double-Click Any Module to Edit -->

<!-- diagram: guide-multi-screen-appflow | Live Macro App Flow Architecture — 14-Module Enterprise Solution with Cross-Module Workflow Links -->

- **Views & ViewModels as First-Class Macro Nodes**:
  - **View / Screen / Workflow Nodes** display a project color stripe, entry screen badge (`★ Entry`), live state summary pills, verification status, quick jump buttons (`◈` Micro Graph, `▶` Prototype, `⊞` Multi-View), left input ports (`▸ Route In`, `⇢ VM / Data In`, `⇄ State Sync`, `⚡ Event In`), and right output ports (`⚡ Action`, `⇄ State`, `⇢ Export`).
  - **ViewModel / Proof / Data Nodes** feature a distinct violet/emerald data-hub visual style showing live evaluated state key-value chips, live invariant health (`✓ N/N inv`), and inline clickable **`⚡ Action`** dispatch buttons.
- **3-Tier Semantic Zoom LOD & 1,200-Module Scalability**:
  - **LOD 0 (`◧ Bird's-Eye` Project Cluster Super-Nodes)**: Automatically activates when viewing massive solutions (`> 65` modules across all projects, e.g. the 1,200-module Enterprise Scale benchmark) or on demand — collapsing each `LeanUIProject` into a rich cluster card with weighted inter-project bridges and 1-click drill-down.
  - **LOD 1 (Architecture Overview)**: Clean compact cards with counts and verification dots when zoomed out (`< 62%`).
  - **LOD 2 (Full Port-Level Editing)**: Interactive draggable nodes (persisted to `solution.appFlowLayout.positions`), true port-to-port drag wiring, live state strips, and a 2D hardware minimap.
- **3 Macro Auto-Layouts & Neighborhood Focus**:
  - **`Layered Flow DAG`**: Topological left-to-right flow layout with balanced 2D sub-column wrapping for dense projects.
  - **`MVVM Swimlanes`**: Three labeled horizontal architectural bands (*ViewModels/Proofs/Data* → *Components/ControlTemplates/Design* → *Interactive Views/Workflows*).
  - **`Project Clusters`**: Groups every project inside a translucent C4 domain cluster frame.
  - **`◎ Focus` (`Off` / `1-Hop` / `2-Hop`)** & **Link Kind Filter Pills** (`→ Navigate`, `⚡ Event`, `⇄ State Sync`, `⇢ Dependency`) isolate any user journey inside massive solutions.
- **Port-to-Port Drag Wiring & Connection Inspector**:
  - Drag any output port dot onto any input port dot (or drop onto a target node card) to automatically classify and create `navigate`, `event`, `state_sync`, or `dependency` connections.
  - Click any wire or midpoint badge to edit its **Link Kind**, **Source/Target Ports**, **Guard Expression** (`guardExpr`, e.g. `apiQuota > 0`), **Route Transition** (`none` / `fade` / `slide` / `modal`), and **Label**.
  - **1-Click Connected Scaffolding**: From the Architecture Inspector, click **`+ Connect New View →`** or **`+ Attach ViewModel ←`** to create a verified View or ViewModel positioned next to the selected node and wired automatically.
- **Live Cross-Module Workflow Simulation (`▶ Simulate`) & Formal Reachability**:
  - Enable **`▶ Simulate`** and click any inline **`⚡ Action`** button on a View or ViewModel node to watch live state updates, animated glowing flow pulses across fired edges, active screen halo transitions, and the recorded **Live App Flow Sim** journey trail.
  - Deselect to inspect the **App Flow Architecture Health** dashboard: Entry Screen selector, BFS navigation reachability, clickable **Unreachable / Orphan Screens**, shared ViewModel hubs, and **`WF002` broken port contract** warnings.

---

## 1. Simultaneous Multi-View & Multi-ViewModel Board (`⊞ Multi`)

Switch to **`⊞ Multi`** to view, inspect, and interact with **2 to 4+ Views and ViewModels side-by-side at the exact same time**:

- **Grid & Tile Display Controls**:
  - Layout columns: **`2-Up`**, **`3-Up`**, **`4-Up`** (automatically adapts via CSS `@container` queries when docks narrow the center stage).
  - Tile content: **`UI + VM`** (live interactive UI + ViewModel controls), **`Live UI`**, or **`VM & Nodes`**.
- **Isolated & Live Cross-Module Reactive Execution**:
  - Every pinned module renders **all 36 View controls** (including `grid`, `split_view`, `drawer`, `textarea`, `select`, `stepper`, `breadcrumb`, `chip_group`, `date_picker`, `color_picker`, `rating`, `code_block`, `tree_view`, `chart`, `templated_control`, interactive `tabs`, and recursive `subprogram`s) with its own persistent `RuntimeStateMap`.
  - **Live `state_sync` & `event` Propagation**: Whenever a module mutates state or dispatches an action, outgoing `state_sync` WorkflowLinks automatically synchronize matching state fields into connected modules, and outgoing `event` WorkflowLinks trigger matching target Actions or State Machines live (with cycle protection and toast trace notifications).
  - Pure **ViewModel modules** (like `SessionStore`) display live State/Computed chips, Invariant badges (`✓ quotaNonNeg`), and clickable **`⚡ Action`** dispatch buttons (`⚡ ConsumeQuota`) right beside UI screens.
- **Pinning & Connected Navigation**:
  - Use **`+ Pin`** dropdown to add any module from the Solution, or click **`⇄ Pin Connected`** to pin the active module plus every module connected to it via `workflows` or `module_ref`.
  - Click any connected route pill (`→ CartCalculator`, `← SessionStore`) in a tile's footer to pin that connected module side-by-side (or highlight & scroll to it if already pinned).
  - Click any state/computed chip or **`◈`** in a tile header to jump directly to its node in the full Graph Editor & Inspector, or click **`▶`** to launch the Interactive Prototype on that module.

---

## 2. Interactive Connected Prototype Runner (`▶ Proto`)

Switch to **`▶ Proto`** to test connected multi-screen user journeys and shared ViewModels interactively:

- **Device Viewport Frames**: Toggle **`Desktop`**, **`Tablet`**, and **`Mobile`** frames to preview responsive presentation.
- **Connected Screen Navigation, Direct Button Routes & Animated Transitions**:
  - Click any outgoing transition card under the device frame (e.g., `navigate · Open Cart Calculator → CartCalculator`, `navigate · Proceed to Checkout Form → ValidatedForm`) to transition smoothly between views.
  - Configure **`Navigate Screen` (`navigateToModuleId`)** and **`Transition` (`none` / `fade` / `slide` / `modal`)** directly in the Inspector of any `button` or `templated_control` to navigate directly from UI controls with animated frame transitions.
  - Use **`← Back`**, **`→ Forward`**, and the interactive **Breadcrumb Trail** (`BoundedCounter › CartCalculator › ValidatedForm`) to move anywhere along your navigation history.
  - Enable **`Auto-Follow`** to automatically follow wired `navigate` routes when clicking matching action buttons inside the live UI.
- **Standalone Multi-Screen Prototype Export (`⬇ Export Proto`)**:
  - Click **`⬇ Export Proto`** in the Prototype toolbar (or **`Export ▾ → Export Connected Prototype (.html)`**) to generate a single self-contained, offline-runnable HTML file bundling every screen in the Solution with Back/Forward history, Desktop/Tablet/Mobile viewport toggles, animated fade/slide transitions, and interactive route navigation.
- **Flow Map Rail & Shared ViewModels (`◧ Flow Map`)**:
  - Lists every screen/component in the Solution with outgoing route counts (`2→`) and highlights modules directly connected to the current view.
  - Displays live **Shared ViewModels** (e.g., `λ SessionStore`) with persistent state (`apiQuota := 49`) and clickable action triggers across screen transitions.
- **Inline View-to-View Route Wiring (`+ Connect`)**:
  - Right inside Prototype mode, select a target View, link kind (`navigate`, `event`, `state_sync`), and route label, then click **`Link View`** — the new route is immediately added to `solution.workflows`, verified, and clickable.

---

## 3. Architectural Stage Lanes & Flow Graph (`⇄ Stages`)

Switch to **`⇄ Stages`** to organize and connect your entire Solution architecture:

- **`Stage Lanes` View**: Automatically groups modules into 3 architectural stages:
  1. **Stage 1 · Shared ViewModels & Stores** (`viewmodel`)
  2. **Stage 2 · Primitives & Reusable Components** (`component`)
  3. **Stage 3 · Interactive Screens & Flows** (`screen` / `workflow`)
  - Every card displays its verification status (`✓ Verified` / `✗ N err`), clickable outgoing route pills, and 1-click **`◈ Graph`**, **`⊞ Multi`**, and **`▶ Proto`** buttons.
- **`Flow Graph` View**: Visual SVG architecture graph displaying cross-module `navigate`, `event`, `state_sync`, and `dependency` edges (and automatically switches to a Macro Project Graph when inspecting solutions with >48 modules unless filtered to a single project).
- **Connect & Disconnect Modules**: Use the top toolbar (`Source → Target · Kind · + Connect`) to wire cross-module workflows and click `×` on any link pill to remove it.

---

## 4. Connected Views Strip in Live Preview

Even while editing in standard **`◈ Graph`** mode, whenever the active module has incoming or outgoing connections, a compact single-line **`Connected:`** strip appears at the bottom of the **Live Preview** panel with 1-click pills to jump to connected modules, open them side-by-side in **`⊞ Multi`**, or run **`▶ Proto`**.

---

## 5. Solution Management, Templates, Nested Folders & Save / Open

LeanUI structures applications as a clean, lossless hierarchy: **`LeanUISolution` → `LeanUIProject` → Nested Folders (`Views/Admin/Billing`) → `LeanUIModule`**, covering all **8 supported `ModuleKind`s** (`screen`, `viewmodel`, `component`, `control_template`, `proof`, `design`, `data`, `workflow`):

- **Solution Explorer (`⊞ Solution`)**:
  - **Easy Create, Open & Save Header**: 1-click **`+ New`** (Create New Solution wizard), **`Open`** (Open & Saved Solutions Hub), **`Save`** (`Cmd/Ctrl+S` in-place `.leanui-sln.json` save), and **`📁`** (Local Folder Sync), plus inline Solution rename (`✎`), **`+ Proj`**, **`+ Item`**, **`+ Dir`**, Expand/Collapse All (`⊞`), Workflow Map (`⇄`), and **`⚡`** 1,200-module Stress Benchmark.
  - **True Nested & Explicit Empty Folders**: Supports multi-level slash paths (`Views/Checkout/Buttons`, `Proofs/Logic`) and persists explicit empty folders (`project.folders`) across save/load.
  - **All 8 Kind Filter Chips**: Filter instantaneously across `All`, `Views`, `VMs`, `Comp`, `Tpl`, `Proofs`, `Design`, `Data`, and `Flow`, plus full-text search across 1,000+ modules at 60 FPS via virtualized row rendering.
  - **Drag-and-Drop & Context Menus**: Drag any module onto any folder or project in the tree to reorganize; drop `.leanui-sln.json` or `.leanui.json` files directly from your OS onto the Solution Explorer; right-click any Project, Folder, or Module for Rename, Duplicate, Move to Project/Folder, Add Item/Subfolder, Export, and Delete.
- **Turnkey Solution, Project & Item Templates (26 Formally Verified Templates)**:
  - **6 Solution Templates (`+ New`)**: *Blank Verified Solution*, *MVVM Multi-Layer Application* (3 projects), *Verified Design System & Templates*, *Lean 4 Formal Verification Lab*, *Data-Driven App Suite*, and *LeanUI Enterprise Suite (Full Showcase)*.
  - **6 Project Templates (`+ Proj`)**: *Application UI Project*, *ViewModel & Logic Library*, *Control Templates & UI Kit*, *Design System & i18n Library*, *Lean 4 Formal Proofs Library*, and *Data Connectors & Queries* — each with accent color, Lean 4 namespace, project references, and pre-organized folders.
  - **14 Item / Module Templates (`+ Item`)**: Categorized across **Views** (Blank Screen, KPI Dashboard, Validated Form, Data Table & Sub-Program), **ViewModels** (State Store VM, Typed Collection VM), **Components** (Reusable Widget), **Control Templates** (Verified Multi-Root Suite, Interactive `<button>` Template), **Proofs** (Lean 4 Types/Defs/Theorems, Hoare Triples), **Design** (WCAG Tokens & i18n Dictionary), **Data** (Relational DataSource & JOIN Query), and **Workflows** (FSM & Multi-Rule Validator).
- **Effortless Save, Open & Auto-Persistence**:
  - **Browser Workspace Auto-Save**: Edits automatically persist to the browser's Saved Solutions library (`Open` tab lists all saved solutions with timestamps, 1-click Open, Export, and Delete) and restore automatically on reload.
  - **File Save / Open (`.leanui-sln.json`, `Cmd/Ctrl+S` / `Cmd/Ctrl+Shift+S`)**: Uses the File System Access API (`showSaveFilePicker` / `showOpenFilePicker`) for true in-place saves when supported, with seamless download / file-input fallback everywhere else, and lossless v1→v2 normalization (`parseAndNormalizeSolution`).
  - **Full Bidirectional Local Folder Save & Open (`Open Solution from Local Folder…` / `Save / Sync Local Folder…`)**: Writes `solution.leanui-sln.json`, `lakefile.lean`, nested `projects/<Namespace>/<Folder>/<Module>.leanui.json` (preserving empty folders!), and `generated/<Namespace>/<Folder>/<Module>.{lean,html,tsx}` — and re-opens entire solutions (or imports arbitrary folders of `.leanui.json` specs) back into Studio.
- **Incremental Solution Verification & Visual Diff**:
  - Click **`✓ Verify Solution`** in the Verification Console to incrementally verify every module and cross-module `module_ref` contract using per-module version caching (`solutionCache`).
  - **Visual Spec Diff & Proof Regression Viewer (`Export ▾ → Visual Graph Diff…`)**: Compares the active module against any built-in baseline preset or saved `.leanui.json` file, highlighting added (green) and modified (amber) nodes directly on the canvas and listing added/modified/removed formal proofs & invariants.
