# Track 2 · Workspace, Docking, Split Layouts & IDE States

Master multi-zone panel docking, automatic layout persistence, Reset to Default State, versioned IDE Snapshots, Solution Explorer, and ⌘K Command Palette workflows.

<!-- screen: track-workspace-layout | Track 2 Live Studio Screen · Multi-Zone Docking IDE, Auto-Saved Split Layout & IDE State Manager -->

## Included Feature Tutorials (5 Modules)

1. **Solution Explorer & Multi-Module Projects** (6 steps · 5 showcase beats · `beginner`)
2. **66 Verified Samples & Solution Manager** (6 steps · 5 showcase beats · `beginner`)
3. **Docking Zones & Multi-Pane Document Splits** (6 steps · 5 showcase beats · `intermediate`)
4. **IDE State Manager, Auto-Save & Snapshots** (6 steps · 5 showcase beats · `intermediate`)
5. **Command Palette, Shortcuts & Industrial Themes** (6 steps · 5 showcase beats · `beginner`)

---

## 1. Solution Explorer & Multi-Module Projects

> **Organize multi-project solutions, nested folders, screens, components, services & canvases.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A Visual Studio-class hierarchical Solution Explorer supporting multi-project solutions, nested folders, 1,200+ module virtualized trees, per-module verification badges, and 49 Item Templates.

**When to use:** Use Solution Explorer when building multi-screen apps, organizing shared components/services, or switching between modules in large solutions.

### Key Concepts

- **Solution → Project → Module:** Solutions group multiple Projects (UI, Services, Domain, Tests), each containing nested folders and SpecGraph Modules.
- **Incremental Solution Verifier:** Each module caches its verification result and displays a live green/red status indicator in the tree.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Browse Projects, Folders & Verified Modules

The Solution Explorer displays your entire multi-project Solution hierarchy—complete with live per-module verification badges and fast virtualized scrolling for 1,000+ modules.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Organize, search, and verify all projects & modules inside your active Solution.

#### Step 2: Open Multiple Module Tabs Simultaneously

Click any module in the tree to open it in the Document Tab Bar. Switch seamlessly between Screens, Shared Components, Services, and Spatial Canvases.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Organize, search, and verify all projects & modules inside your active Solution.

**Tip:** You can drag or split open document tabs side-by-side using the ◫ Split Document button.

#### Step 3: Filter Modules & Create New Projects or Items

Use the Explorer search bar and toolbar buttons to filter by name/kind, add new Projects, create Modules from 49 Item Templates, or verify the entire Solution at once.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Organize, search, and verify all projects & modules inside your active Solution.

#### Step 4: Per-Module Incremental Verification Badges

Every module in Solution Explorer caches its verification result independently—green badges mean 0 errors across types, wiring, and invariants.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Scan your Solution tree for any red/amber badges to locate modules needing attention.

#### Step 5: Compare Two Modules Side-by-Side

Open multiple modules as tabs, then use the ◫ Document Split menu to view a Screen module next to its Shared Service or Component module.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Split your current app to inspect a ViewModel service alongside the Screen consuming it.

#### Step 6: Jump from Tree Hierarchy to Macro App Flow

Want to see how all modules in your Solution wire together? Switch to Views ▾ → ⬡ Flow to visualize every cross-module link.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Organize, search, and verify all projects & modules inside your active Solution.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Solution Explorer in the Left Dock | `#panel-explorer, #dockLeft` | 2000ms |
| 2 | Inspect multi-project folders and live per-module verification badges | `#solutionTree, #panel-explorer` | 2200ms |
| 3 | Open modules appear as tabs in the multi-document tab bar | `#docTabsBar` | 2000ms |
| 4 | Inspect the macro cross-module wiring of your Solution in App Flow | `#appFlowStage, #moreStagesMenuBtn` | 2200ms |
| 5 | Return to Graph Mode with your Solution Explorer ready in the Left Dock | `#stageGraphBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Click Module` | Open or focus module in Document Tabs |
| `Right-Click Tree Item` | Rename, Duplicate, Delete, Add Folder, or Open in Split Pane |

- **Pro Tip:** Drag modules directly from Solution Explorer onto an Infinite Spatial Canvas to compose interactive architecture boards.
- **Pro Tip:** Click "Verify Solution" to run incremental type & proof checks across every project in milliseconds.

---

## 2. 66 Verified Samples & Solution Manager

> **Explore 66 formally verified apps—from Counters & Figma Kits to LLVM IR, Osprey & DCS SCADA.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A rich built-in library of 66 formally verified single-module presets, 39 multi-project Solution Templates, 19 Project Templates, and 55 Item Templates—plus local disk folder synchronization.

**When to use:** Use the Sample Browser to learn patterns by example, benchmark code generation across targets, or kick-start a new verified application.

### Key Concepts

- **Verified Showcases:** Every preset ships with typed ViewModels, invariants, visual layouts, and passing Lean 4 proofs.
- **.leanui-sln.json & Folder Sync:** Persist complete multi-project solutions as a single portable JSON file or synced directory tree.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Verified Sample Browser (66 Apps)

Click the Sample Picker pill in the topbar to browse all 66 built-in verified presets, searchable by domain—UI, Design Systems, Osprey/Lean Proofs, LLVM IR, Shaders, Physics, DCS & more.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Browse reference patterns or save/sync your current Solution to disk cleanly.

#### Step 2: Create Blank or Multi-Project Solutions

Open Export ▾ to start a New Solution Wizard (39 Solution Templates), create a clean Blank Solution, or save/load `.leanui-sln.json` workspace files.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Browse reference patterns or save/sync your current Solution to disk cleanly.

#### Step 3: Sync Solutions Directly with Local Git Folders

Use Save / Sync Local Folder inside Export ▾ to map your Solution bidirectionally to `.leanui.json` files on disk for standard Git workflows.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Browse reference patterns or save/sync your current Solution to disk cleanly.

**Tip:** Every sample passes 100% static verification and generates verified Lean 4 proofs out of the box.

#### Step 4: Filter Samples Across Every Engineering Domain

Inside the Sample Selector, filter by Web UI, Design Systems, Osprey Formal Verification, LLVM IR, Shaders/WebGPU, DCS/SCADA, Matrix/DynSys, or Testing Suites.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open a sample in Learning Sandbox Mode whenever you want to study a pattern without overwriting your current app.

#### Step 5: Save Portable `.leanui-sln.json` Solution Files

Use Export ▾ → Save Solution (.leanui-sln.json) to save every project, module, Spatial Canvas, Scratchpad board, and test suite into a single versionable JSON file.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Export a `.leanui-sln.json` backup of your active app before sharing with teammates.

#### Step 6: Export a Full Multi-Module Lean 4 Lakefile Project

Every Solution can also export a complete `lakefile.lean` bundle so `lake build` verifies all modules together in native Lean 4 CI.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use Export Solution Lakefile (.lean) when setting up CI formal verification for your app.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Click the Sample Picker in the topbar to explore all 66 verified apps | `#samplePickerBtn` | 2000ms |
| 2 | Search by category—Web, Mobile, TUI, Design Systems, Osprey, LLVM IR & Shaders | `dialog[open], #samplePickerBtn` | 2400ms |
| 3 | Manage Solution Templates, Blank Solutions & Local Folder Sync in Export ▾ | `#exportMenuBtn` | 2000ms |
| 4 | Browse all 66 presets cleanly—each includes live UI, proofs & multi-target code | `#samplePickerBtn` | 2000ms |
| 5 | Verify all modules across the loaded Solution in the Verification Console | `#panel-console, #dockBottom` | 2100ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Click Sample Pill` | Open searchable Sample Selector Dialog |
| `⌘K → "Sample"` | Jump straight to Sample Selector from Command Palette |

- **Pro Tip:** Try the Osprey Formal Verification presets to see zero-boilerplate native verification codegen.
- **Pro Tip:** Try the LLVM IR Showcase presets to test SSA CFG analysis, Alive2 translation validation, and IrToLean proofs.

---

## 3. Docking Zones & Multi-Pane Document Splits

> **Drag dock tabs, split up to 4 panes per zone, float panels, and resize recursive document splits.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A full desktop-grade docking manager with 4 dock zones, up to 4 simultaneous split panels per zone, tear-off floating windows, recursive multi-pane document splits, and automatic reload persistence.

**When to use:** Use Docking & Splits whenever comparing multiple views (such as Graph + .lui + Proofs + Preview) or tailoring workspace ergonomics to ultrawide or compact screens.

### Key Concepts

- **Docking Compass & Floating Panels:** Drag any tab to dock Left/Right/Bottom, split an existing zone, or detach into a resizable floating window.
- **Recursive Document Splits:** Split the center document area arbitrarily into horizontal, vertical, or multi-pane grids with live draggable resizers.
- **Auto-Saved Layout:** All dock sizes, tabs, split CSS ratios, swapped sides, and floating positions persist automatically.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Drag-and-Drop 4-Zone Docking System

Drag any dock tab (Palette, Inspector, Preview, Code, Proofs, Console, Terminal) between Left, Right, Bottom, or CenterSplit zones—or drop it onto the docking compass to split a zone or float it.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Customize your current workspace docks & split ratios—everything auto-saves across reloads.

#### Step 2: Recursive Multi-Pane Document Splits (◫)

Click ◫ in the document tab bar to split your center editor horizontally, vertically, or in a nested grid—comparing Graph, Design, Preview, and Code documents side-by-side.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Customize your current workspace docks & split ratios—everything auto-saves across reloads.

**Tip:** Every split ratio, dock zone width, and collapsed state is automatically saved across page refreshes.

#### Step 3: Maximize Work Area & Layout Presets

Click ⤢ to instantly maximize the center stage (collapsing all docks), or open Layout ▾ to switch between IDE Default, Graph Focus, Design & UI, and Proofs & Code presets.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Customize your current workspace docks & split ratios—everything auto-saves across reloads.

**Shortcut:** `Alt+L (Layout Menu)`

#### Step 4: Right-Click Any Dock Tab for Power Actions

Right-click any dock tab to Split inside its zone, Pop Out as a floating window, Move to another dock zone, Maximize that zone, or open its contextual Panel Tutorial & Showcase.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Right-click Proofs or Code in your current app to float it or dock it alongside your canvas.

#### Step 5: Resizable Graph | Design AND Graph | .lui Splits

Both Design Split (`Alt+2`) and λ `.lui` Split share the same smooth draggable splitter (`#designSplitResizer`) and side-swap toggle—each remembering its own exact percentage.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Customize your current workspace docks & split ratios—everything auto-saves across reloads.

#### Step 6: Reset Layout Anytime Without Touching Your Solution

If your workspace ever feels cluttered, click Layout ▾ → ↺ Reset Default IDE Layout (or ↺ Reset Layout inside 💾 States) to restore clean defaults while keeping all your graphs untouched.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Customize your current workspace docks & split ratios—everything auto-saves across reloads.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Drag any dock tab across Left, Right, or Bottom zones—or right-click to float/split | `#dockRightTabs, #dockRight` | 2200ms |
| 2 | Open Split Mode and drag the center splitter to adjust pane ratios live | `#designSplitResizer, #stageDesignSplitBtn` | 2400ms |
| 3 | Use ◫ Document Split or ⤢ Maximize Center Stage for distraction-free focus | `#docSplitMenuBtn` | 2000ms |
| 4 | Switch to λ .lui Split—each split mode persists its own custom width & swap state | `#stageLuiSplitBtn` | 2200ms |
| 5 | Open Layout ▾ anytime to switch dock presets or Reset Default IDE Layout | `#layoutMenuBtn` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+L` | Open Layout & Docking Presets menu |
| `Double-Click Split Resizer` | Reset Graph\|Design or Graph\|.lui split ratio back to default |
| `Right-Click Dock Tab` | Split, Float, Close, Reset Layout, or Open Panel Tutorial & Help |

- **Pro Tip:** Use "Reset Default IDE Layout" in Layout ▾ or IDE State Manager anytime to return cleanly to the balanced default workspace.
- **Pro Tip:** On screens <= 760px wide, Split modes automatically stack vertically for comfortable tablet/mobile editing.

---

## 4. IDE State Manager, Auto-Save & Snapshots

> **Auto-save every layout change, take instant snapshots, diff live state, export files & reset safely.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A versioned, backward- and forward-compatible IDE State & Snapshot Manager capturing all 18 feature slices in IndexedDB + synchronous localStorage mirror, with Work Projects, live diffs, selective restore, and safe resets.

**When to use:** Use IDE States before risky refactors, to switch between Debug vs Design workspace setups, to share reproducible bug states as `.leanui-state.json`, or to reset layouts cleanly.

### Key Concepts

- **Dual Sync + IndexedDB Auto-Save:** Every UI/layout edit flushes cleanly and restores automatically on page refresh—even on instant reload.
- **Selective Slice Restore:** Restore only Dock Layout or Proof Workbench settings from a snapshot without touching your active graph.
- **Safety Checkpoints & Reset Controls:** Automatic checkpoints guard every restore or factory reset so work is never accidentally lost.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the IDE State & Snapshot Manager

Click 💾 States in the topbar (or press Alt+Shift+S) to manage Work Projects, versioned IDE snapshots (all 18 feature slices), and portable `.leanui-state.json` files.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Snapshot your current app state, compare live diffs, or reset layout safely.

**Shortcut:** `Alt+Shift+S`

#### Step 2: Take Named Snapshots & Selective Restore

Capture your exact running IDE (solution, layout, split ratios, simulation step, debugger breakpoints, proofs & terminals) with one click. Restore everything—or selectively restore only specific slices.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Snapshot your current app state, compare live diffs, or reset layout safely.

#### Step 3: Automatic Reload Persistence & Safe Resets

Auto-Save & Restore Layout saves every change synchronously + to IndexedDB. Use ↺ Reset Layout (keeps your Solution) or ↺ Reset to Default State (with automatic Pre-Reset Checkpoint) in the footer.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Snapshot your current app state, compare live diffs, or reset layout safely.

#### Step 4: Organize Snapshots into Color-Coded Work Projects

Use the left Work Projects rail inside IDE State Manager to group snapshots by task (e.g., "Auth Refactor", "LLVM Audit", "Demo Layouts") and export entire project archives (`.leanui-projects.json`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Snapshot your current app state, compare live diffs, or reset layout safely.

#### Step 5: Diff Any Saved Snapshot Against Your Live IDE

Click ⇄ Diff Live on any saved snapshot to inspect slice-by-slice differences across Solution modules, active stage, zoom, runtime step, proofs, and preferences before restoring.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Take a snapshot of your current app first, make edits, then use Diff Live to review every changed slice.

#### Step 6: Instant Keyboard Quick Snapshots (`Alt+Shift+K`)

You don’t even need to open the dialog—press `Alt+Shift+K` anytime during work to capture a timestamped snapshot in one keystroke.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Snapshot your current app state, compare live diffs, or reset layout safely.

**Shortcut:** `Alt+Shift+K`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the IDE State & Snapshot Manager from 💾 States (Alt+Shift+S) | `#ideStateBtn` | 2000ms |
| 2 | Auto-Save & Restore Layout keeps every split, dock, theme & panel synced on reload | `#ismAutoSaveChk, .ism-live-toggles` | 2400ms |
| 3 | Take Snapshots, Diff Live, or use Reset Layout / Reset to Default State cleanly | `#ismResetLayoutBtn, .ism-foot-acts` | 2400ms |
| 4 | Organize snapshots into Work Projects and export portable `.leanui-projects.json` archives | `#ismNewProjectBtn, #ideStateManagerDialog` | 2200ms |
| 5 | Close cleanly—all 18 feature slices continue auto-saving on every change | `#ideStateBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+S` | Open IDE State & Snapshot Manager |
| `Alt+Shift+K` | Take an instant Quick Snapshot of the live IDE |

- **Pro Tip:** Export an entire Work Project archive (.leanui-projects.json) to back up or share multiple snapshots with teammates.
- **Pro Tip:** Unknown slices from newer LeanUI versions are preserved losslessly when re-saving snapshots.

---

## 5. Command Palette, Shortcuts & Industrial Themes

> **Drive the entire IDE from ⌘K, browse shortcuts (?), toggle Light/Dark, Density & WCAG AAA contrast.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Keyboard-first productivity powered by the Command Palette (⌘K), complete Keyboard Shortcuts modal (?), and Rule-10 Industrial Grayscale Light/Dark/AAA themes with Compact, Normal, and Touch densities.

**When to use:** Use ⌘K for rapid keyboard navigation, ? whenever learning shortcuts, and ⚙ / Theme Toggle to adapt Studio contrast and density to your display.

### Key Concepts

- **Industrial Grayscale (Rule 10):** 92–95% neutral zinc-graphite chrome reserves color strictly for semantic focus, verified, warning, and error signals.
- **WCAG AAA & Touch Density:** High-contrast borders and >= 44px touch targets make Studio comfortable on both desktop monitors and tablets.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Universal Command Palette (⌘K / Ctrl+K)

Press ⌘K (or click the Command Palette icon) to search and execute any Studio action, switch stages, open panels, load samples, or launch any guided tutorial without touching the mouse.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.

**Shortcut:** `⌘K / Ctrl+K`

#### Step 2: Industrial Grayscale Light & Dark Themes

Click the Moon/Sun icon in the topbar to toggle seamlessly between crisp Matte Light and Industrial Dark themes across every canvas, SVG diagram, .lui editor, and proof panel.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.

#### Step 3: UI Density (Compact / Normal / Touch) & WCAG AAA

Click ⚙ View Preferences to switch UI density or enable High-Contrast WCAG AAA mode for maximum readability and forced-colors accessibility compliance.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.

**Shortcut:** `? / F1 (Shortcuts)`

#### Step 4: Launch Any Tutorial or Showcase Straight from ⌘K

Press `⌘K` (or `Ctrl+K`) and type "tutorial:" or "showcase:" followed by any topic (e.g., "llvm", "figma", "proofs") to launch its interactive walkthrough immediately.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.

**Shortcut:** `⌘K → "tutorial:"`

#### Step 5: Tailor Density: Compact, Normal & Touch Modes

Open ⚙ View Preferences to pick Compact (maximum information density on dense screens), Normal, or Touch (`≥ 44px` hit targets for tablets & touch displays).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.

#### Step 6: Built-In 210-Page Offline Documentation Portal

Click the Book icon next to 🎓 to open the full Light/Dark Docs Portal complete with 324 annotated SVG diagrams, live `.lui` syntax highlighting, and full-text search.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use ⌘K and theme/contrast controls to optimize Studio ergonomics for your current task.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Keyboard Shortcuts & Context Menus anytime via ? (F1) | `#shortcutsHelpBtn` | 2000ms |
| 2 | Close dialogs and inspect ⚙ View Preferences for Density & WCAG AAA Contrast | `#viewPrefsMenuBtn` | 2000ms |
| 3 | Toggle Industrial Light & Dark themes cleanly across every canvas and proof panel | `#themeToggleBtn` | 2200ms |
| 4 | Press ⌘K to search nodes, modules, IDE commands, tutorials & showcases | `#searchNodesBtn, .topbar` | 2100ms |
| 5 | Open the 210-page Docs Portal or 🎓 Learning Hub anytime from the topbar | `#tutorialsHubBtn, #docsLinkBtn` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `⌘K / Ctrl+K` | Open universal Command Palette |
| `? or F1` | Open Keyboard Shortcuts & Context Menus reference |
| `Alt+G` | Open Guided Tutorials & Automated Showcases Hub |

- **Pro Tip:** Type "tutorial:" or "showcase:" inside ⌘K to launch any feature guide or animated showcase directly.
- **Pro Tip:** Theme, contrast, and density preferences persist automatically with your IDE state.

