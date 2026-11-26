# 04 · Multi-View, Stages, Prototype & Large-Scale Solutions

LeanUI is engineered for large-scale applications with **1,000+ Views and ViewModels** and lets you work across multiple connected views and ViewModels simultaneously using the compact 4-mode Stage Switcher (`◈ Graph | ⊞ Multi | ▶ Proto | ⇄ Stages`) in the center document bar.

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

## 5. Large-Scale Enterprise Solutions (1,000+ Views & ViewModels)

LeanUI structures large applications as a 3-level hierarchy: **`LeanUISolution` → `LeanUIProject` → `LeanUIModule`**:

- **Virtualized Solution Explorer (`⊞ Solution`)**:
  - Renders 1,000+ modules at 60 FPS using virtual row windowing (`explorerRows`), instant full-text search across names/folders/tags, and kind filters (`All`, `Screens`, `VMs`, `Comp`, `Flow`).
  - Click **`⚡ 1.2k`** to generate a deterministic **1,200-module, 12-project + 249-node Stress Benchmark** solution on demand.
- **Incremental Solution Verification**:
  - Click **`✓ Verify Solution`** in the Verification Console to incrementally verify every module and cross-module `module_ref` contract using per-module version caching (`solutionCache`).
- **Save / Load, Local Git Folder Sync & Visual Graph Diff**:
  - Under **`Export ▾`**: Save/load full multi-project solutions (`.leanui-sln.json`), individual modules (`.leanui.json`), export a multi-project **`lakefile.lean`**, or export a standalone connected prototype (`-prototype.html`).
  - **Local Git Folder Sync (`Sync Local Git Folder…` / `Pull Folder Changes`)**: Uses the browser File System Access API to write one clean Git-friendly `.leanui.json` per module (`specs/<Project>/<Module>.leanui.json`) plus generated `.lean` / `.html` / `.tsx` artifacts (`generated/<Project>/`) and `lakefile.lean`, and pull external edits back into Studio.
  - **Visual Spec Diff & Proof Regression Viewer (`Visual Graph Diff…`)**: Compares the active module against any built-in baseline preset or saved `.leanui.json` file, highlighting added (green) and modified (amber) nodes directly on the canvas and listing added/modified/removed formal proofs & invariants.
