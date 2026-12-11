# Track 2 · Workspace, Docking, Split Layouts & IDE States

Master multi-zone panel docking, automatic layout persistence, Reset to Default State, versioned IDE Snapshots, Solution Explorer, and ⌘K Command Palette workflows.

<!-- screen: track-workspace-layout | Track 2 Live Studio Screen · Multi-Zone Docking IDE, Auto-Saved Split Layout & IDE State Manager -->

## Included Feature Tutorials (12 Modules)

1. **Solution Explorer & Multi-Module Projects** (6 steps · 5 showcase beats · `beginner`)
2. **66 Verified Samples & Solution Manager** (6 steps · 5 showcase beats · `beginner`)
3. **Docking Zones & Multi-Pane Document Splits** (6 steps · 5 showcase beats · `intermediate`)
4. **IDE State Manager, Auto-Save & Snapshots** (6 steps · 5 showcase beats · `intermediate`)
5. **Command Palette, Shortcuts & Industrial Themes** (6 steps · 5 showcase beats · `beginner`)
6. **Symbol Navigator, Workspace Search & Safe Refactoring** (6 steps · 5 showcase beats · `beginner`)
7. **Package Manager, Asset Color Sets & String Catalogs** (6 steps · 5 showcase beats · `intermediate`)
8. **Xcode Jump Bar, Navigation History & Peek Definition** (6 steps · 5 showcase beats · `beginner`)
9. **Quick Open Omnibox (⇧⌘O / Go To All)** (6 steps · 5 showcase beats · `beginner`)
10. **Solution Architecture (.dgml), Diagnostics & Git Changes** (6 steps · 5 showcase beats · `advanced`)
11. **JetBrains Structural Search & Replace (SSR) & Code Cleanup** (6 steps · 5 showcase beats · `intermediate`)
12. **JetBrains Refactor This, Safe Delete, Inline & Introduce Variable** (6 steps · 5 showcase beats · `intermediate`)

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

---

## 6. Symbol Navigator, Workspace Search & Safe Refactoring

> **Search & replace across every module, trace Call Hierarchy & References (Shift+F12), Safe Rename (F2), Quick Refactorings (Ctrl+.) & Bookmarks.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Brings Xcode Symbol Navigator, Visual Studio Find & Replace in Files, Find All References (Shift+F12), Call Hierarchy, Safe Rename (F2), Quick Actions (Ctrl+.), Bookmarks, and Task List directly to LeanUI Solutions.

**When to use:** Use whenever navigating multi-module Solutions, refactoring identifiers safely without breaking Lean 4 proofs, or tracking TODO/PROVE tasks.

### Key Concepts

- **Safe Cross-Solution Rename:** Validates Lean 4 identifier rules and updates node names, expressions, actions, invariants, and {var} bindings atomically.
- **Call & Dataflow Hierarchy:** Traces incoming callers/mutators and outgoing readers/proofs/views for any selected node.
- **Quick Refactorings (Ctrl+.):** One-click Add Safety Invariant, Promote Style Token, Ensure A11y Label, and Extract Sub-Program.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Symbols & Search Navigator

Dock Panel "Symbols" unites Visual Studio Find in Files (Ctrl+Shift+F), Xcode Symbol Navigator, Call Hierarchy, and Bookmarks in one fast panel.

- **What:** Solution-wide search, symbol index, reference lookup, refactoring, and TODO/PROVE task list.
- **Why:** Large multi-project Solutions need instant cross-module navigation without hunting through individual graphs.
- **How:** Indexes every SpecGraph node, expression, wire, invariant, and view across all projects in memory.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press Ctrl+Shift+F anytime in your own Solution to jump straight to any symbol or expression.

**Shortcut:** `Ctrl+Shift+F`

<!-- screen: ide-symbols-search | Symbols & Search Navigator — Solution-Wide Find & Replace, Call Hierarchy & Safe Rename -->

#### Step 2: Solution-Wide Find & Replace (Regex & Case)

Type any identifier, expression, or label to search every module at once, toggle Aa (Case) or .* (Regex), and Replace All safely with undo support.

- **What:** Cross-module search across node names, expressions, static text, labels, and Lean 4 code.
- **Why:** Bulk edits across 10–1,000 modules stay atomic and reversible via undo history.
- **How:** searchWorkspace() & replaceInWorkspace() scan every project/module and jump right to the exact node on click.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Search for an identifier or label in your current project to see every occurrence across all modules.

#### Step 3: Symbol Navigator & CodeLens Reference Counts

Switch to the Symbols tab to browse every State, Action, Invariant, and View with live reference counts and λ proof badges.

- **What:** Filterable symbol directory displaying CodeLens-style reference counts and formal proof indicators.
- **Why:** Spot unused nodes or unproven state fields at a glance before shipping.
- **How:** Click any symbol row to focus it on the canvas and open its Call Hierarchy + Find All References view.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your app and press Shift+F12 to inspect all its references and Call Hierarchy.

**Shortcut:** `Shift+F12`

#### Step 4: Call & Dataflow Hierarchy + Safe Rename (F2)

Click Shift+F12 to inspect Incoming Callers/Mutators and Outgoing Callees/Proofs, and use Safe Rename to update every expression & binding atomically.

- **What:** Bidirectional Incoming/Outgoing Call Hierarchy and dry-run Safe Rename preview.
- **Why:** Manual renames break ExprEngine formulas and Lean 4 theorems; Safe Rename guarantees zero broken references.
- **How:** previewSafeRenameSymbol() validates Lean 4 identifier rules and rewrites node names, exprs, and {interpolations}.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click Shift+F12 on your selected node to preview a zero-breakage cross-solution rename.

#### Step 5: Visual Studio Quick Actions & Refactorings (Ctrl+.)

Press Ctrl+. or click 💡 Ctrl+. to trigger contextual refactorings: Add Safety Invariant, Promote Style Token, Ensure A11y Label, or Extract Sub-Program.

- **What:** Context-sensitive lightbulb refactorings tailored to the selected node kind.
- **Why:** Eliminates repetitive manual wiring when hardening state invariants or extracting design tokens.
- **How:** computeQuickRefactorActions() & applyQuickRefactorToGraph() emit undoable SpecGraph edits in one click.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select a State or View node in your own app and press Ctrl+. to add a safety invariant or style token instantly.

**Shortcut:** `Ctrl+.`

#### Step 6: Bookmarks & Solution Task List (TODO / FIXME / PROVE)

Pin important nodes as persistent Bookmarks (Alt+Shift+B) and track every TODO, FIXME, or unproven State module in the Task List.

- **What:** Persisted Bookmarks + automated TODO / FIXME / PROVE / sorry scanner across the Solution.
- **Why:** Keeps complex refactors and formal proof obligations organized across page reloads and IDE snapshots.
- **How:** Bookmarks persist inside the ideWorkbench IDE State slice and jump straight to the exact module & node.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Bookmark key nodes in your app and clear any PROVE reminders in the Task List before release.

**Shortcut:** `Alt+Shift+B`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Symbols & Search Navigator (Ctrl+Shift+F) | `#panel-navigate, #dockLeft` | 1800ms |
| 2 | Switch to Symbol Navigator & CodeLens reference counts | `[data-nav-tab="symbols"], #panel-navigate` | 1900ms |
| 3 | Inspect Call Hierarchy & All References (Shift+F12) | `#idewFindSelRefsBtn, #panel-navigate` | 2100ms |
| 4 | Trigger Quick Actions & Refactorings (Ctrl+.) | `#idewQuickActBtn, #panel-navigate` | 1800ms |
| 5 | Track Bookmarks & TODO/PROVE Tasks across the Solution | `[data-nav-tab="bookmarks"], #panel-navigate` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl+Shift+F / ⇧⌘F` | Open Solution-Wide Find & Replace |
| `Shift+F12` | Find All References & Call Hierarchy for selected node |
| `Ctrl+. / ⌘.` | Open Quick Actions & Refactorings menu |
| `Alt+Shift+B` | Toggle Bookmark on selected node |

- **Pro Tip:** Use the PROVE filter in the Marks/Tasks tab to immediately spot any module with State nodes but zero formal Invariants.
- **Pro Tip:** All search, reference, and Safe Rename operations are also exposed to AI agents via leanui_search_workspace and leanui_refactor_rename_symbol MCP tools.

---

## 7. Package Manager, Asset Color Sets & String Catalogs

> **Manage Lake/SPM/NuGet/npm/Cargo packages, inspect Light/Dark/High-Contrast Color Sets with WCAG checks, and edit multi-locale String Catalogs synced to your graph.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Brings Visual Studio NuGet, Xcode SwiftPM, Lean Lake package management, Xcode Asset Color Sets (.xcassets), and String Catalogs (.xcstrings) natively into LeanUI Studio.

**When to use:** Use to manage cross-platform dependencies, inspect Light/Dark/High-Contrast WCAG color sets, and edit multi-locale strings synced directly to your SpecGraph.

### Key Concepts

- **Multi-Ecosystem Packages:** Unified catalog across Lean Lake, npm, NuGet, SwiftPM, and Cargo with λ Proof-Verified badges.
- **Color Asset Sets:** Light, Dark, and High-Contrast swatches paired with live WCAG 2.2 contrast ratios.
- **String Catalog Sync:** Inline translation matrix that writes directly to ResourceBundleNode in your graph.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Packages & Catalogs Workbench

The Packages & Catalogs tab unites Visual Studio NuGet / Xcode SwiftPM / Lean Lake package management with Xcode Asset & String Catalogs.

- **What:** Unified dependency catalog, auto-generated platform manifests, Color Asset Sets, and String Catalogs.
- **Why:** Keeps cross-platform dependencies, Light/Dark color tokens, and translations synchronized with your SpecGraph.
- **How:** Reads and writes directly into ideWorkbench state and your graph’s ResourceBundleNode & StyleNodes.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open Packages & Catalogs in your project to audit dependencies, WCAG colors, and localization completeness.

<!-- screen: ide-packages-catalogs | Packages & Catalogs — Multi-Ecosystem Dependencies, Asset Color Sets & String Catalogs -->

#### Step 2: Filter Across 5 Ecosystems (Lake, npm, NuGet, SPM, Cargo)

Filter packages by ecosystem to inspect proof-verified libraries (`λ OK`), versions, licenses, and install/remove them in one click.

- **What:** Curated formally verified package catalog spanning Lean 4 Lake, TypeScript npm, .NET NuGet, SwiftPM, and Rust Cargo.
- **Why:** LeanUI compiles to 45 targets; managing dependencies per ecosystem keeps exported projects build-ready.
- **How:** Installed packages persist across reloads and auto-update generated manifests.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Install only the verified packages your target platforms require.

#### Step 3: Live Generated Manifests (lakefile.lean, Package.swift, .csproj)

Switch the manifest dropdown to inspect real-time dependency snippets for lakefile.lean, Package.swift, .csproj, package.json, or Cargo.toml.

- **What:** Zero-drift package manifest snippets matching your installed packages.
- **Why:** Eliminates manual dependency copy-paste errors across multi-target exports.
- **How:** generatePackageManifestSnippet() formats exact ecosystem syntax on every install/remove.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between lean-lake, spm, nuget, and cargo to preview exported dependency manifests.

#### Step 4: Xcode-Style Asset Color Sets (Light / Dark / High-Contrast)

Inspect every StyleNode projected as a multi-appearance Color Set (Light, Dark, High-Contrast swatches) paired with live WCAG 2.2 AA contrast ratios.

- **What:** Visual 3-appearance swatch matrix with automated contrast verification.
- **Why:** Guarantees readable contrast across Light, Dark, and Forced-Colors accessibility modes.
- **How:** extractAssetAndStringCatalogs() computes exact WCAG contrast ratios via computeWcagContrastX10().

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check for any Low-contrast badges on your app’s StyleNodes and tighten contrast before shipping.

#### Step 5: String Localization Catalog (.xcstrings) with Live Graph Sync

View every UI label & resource key with translation completion %, and edit translations inline to sync directly back into a verified ResourceBundleNode.

- **What:** Multi-locale translation matrix (`en`, `es`, `de`, `ar`) with inline editing and % translated badge.
- **Why:** Makes internationalization visual and catches missing translations before release.
- **How:** Editing any cell calls syncStringCatalogToGraph(), updating or creating a ResourceBundleNode cleanly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Add an ES or AR translation in the String Catalog, then switch Preview Locale to verify it live!

#### Step 6: Agentic MCP Parity (leanui_manage_packages_and_catalogs)

External and built-in AI agents can audit your packages, generate manifests, and fill missing String Catalog translations through the unified MCP tool.

- **What:** Rule 11 full-stack parity between Studio UI and MCP/ACP automation.
- **Why:** Lets agents localize entire apps or audit dependency licenses automatically.
- **How:** Exposed via leanui_manage_packages_and_catalogs in @leanui/mcp-server.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Agent panel to translate missing String Catalog keys into Spanish or German.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Packages & Catalogs workbench inside Instruments panel | `[data-prof-tab="packages"], #panel-profiler` | 1800ms |
| 2 | Filter Lean 4 Lake formally verified packages | `[data-pkg-eco="lean-lake"], #panel-profiler` | 1700ms |
| 3 | Inspect SwiftPM & NuGet packages across ecosystems | `[data-pkg-eco="all"], #panel-profiler` | 1700ms |
| 4 | Review Light / Dark / High-Contrast Color Sets & WCAG contrast | `#panel-profiler .idew-swatch-pair, #panel-profiler` | 1900ms |
| 5 | Edit String Catalog translations synced directly to ResourceBundleNode | `[data-str-key], #panel-profiler` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `⌘K → Packages` | Jump directly to Packages & Asset/String Catalogs |

- **Pro Tip:** Combine String Catalog edits with Preview Environment Overrides (🎛) to verify RTL Arabic layouts immediately.
- **Pro Tip:** Use the generated manifest snippets when exporting to Uno (.csproj), SwiftUI (Package.swift), or FerroUI (Cargo.toml).

---

## 8. Xcode Jump Bar, Navigation History & Peek Definition

> **Navigate Solution › Project › Module › Symbol breadcrumbs, step Back/Forward (Alt+←/→), and inspect inline Peek Definition (Alt+F12) without moving your canvas.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Brings Xcode’s ultra-slim Jump Bar breadcrumbs, Back/Forward navigation history (Alt+←/Alt+→), and Visual Studio’s floating Peek Definition (Alt+F12) natively to LeanUI.

**When to use:** Use whenever exploring multi-module Solutions, tracing connected wires without panning away, or toggling live Canvas Coverage.

### Key Concepts

- **Jump Bar Breadcrumbs:** 26px bar showing Solution › Project › Module › Symbol with instant dropdown pickers.
- **Peek Definition (Alt+F12):** Viewport-clamped floating card displaying .lui source, signature, proof summary, and clickable wire chips.
- **Back/Forward Stack:** 40-entry cross-module and cross-node navigation stack controlled via Alt+← and Alt+→.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Meet the Ultra-Slim Xcode Jump Bar

Right below the Document Tab bar sits the 26px Jump Bar displaying Solution › Project › Module › Symbol breadcrumbs without shrinking your canvas.

- **What:** Hierarchical Solution › Project › Module › Symbol selector strip with Back/Forward history.
- **Why:** Lets you switch modules or jump directly to any State, Action, Invariant, or View in two clicks.
- **How:** renderJumpBar() stays synchronized with your active module, primary selection, and navigation history stack.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any breadcrumb segment in your own project to switch modules or symbols instantly.

#### Step 2: Jump Directly to Any Symbol in the Active Module

Click the rightmost Symbol dropdown to list every node in the active graph, select one to pan/focus, and automatically record a history entry.

- **What:** Instant symbol dropdown right above the graph canvas.
- **Why:** Eliminates manual panning when working on large graphs with dozens of nodes.
- **How:** Each jump pushes a `{ moduleId, nodeId }` entry onto the 40-step navigation stack.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use the Symbol dropdown to jump between State, Action, and View nodes cleanly.

#### Step 3: Visual Studio Peek Definition (Alt+F12)

Press Alt+F12 or click 👁 Peek in the Jump Bar to open a floating Peek Definition card showing signature, .lui source excerpt, formal proof summary, and connected wires.

- **What:** Non-disruptive floating Peek Definition dialog with live .lui source & wire chips.
- **Why:** Inspect any node’s definition, proof obligations, and connected dependencies without losing your current canvas pan/zoom.
- **How:** buildPeekDefinition() extracts exact signature, .lui lines, incoming/outgoing wires, and guarding invariants.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your app and press Alt+F12 to peek its .lui source and connected wires inline.

**Shortcut:** `Alt+F12`

<!-- screen: ide-jumpbar-peek | Xcode Jump Bar Breadcrumbs & Visual Studio Peek Definition (Alt+F12) with .lui Source & Wires -->

#### Step 4: Hop Across Connected Wires Inside Peek

Click any incoming (←) or outgoing (→) wire chip inside the Peek card to inspect the connected node in place, or click ↗ Go to Def / ⑂ Refs.

- **What:** Recursive inline definition traversal + one-click Go to Definition and Find References.
- **Why:** Trace multi-hop reactive dataflow chains in seconds without cluttering your viewport.
- **How:** Clicking a wire chip re-renders the viewport-clamped Peek card for the neighbor node.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Follow incoming/outgoing wire chips to trace how a button click reaches a Lean 4 invariant.

#### Step 5: Navigate Back & Forward (Alt+← / Alt+→)

Use the [←] and [→] Jump Bar buttons or press Alt+← / Alt+→ to retrace your exact module & symbol visit history.

- **What:** IDE-grade Back/Forward navigation stack across modules and nodes.
- **Why:** After inspecting a distant definition or invariant, one keystroke returns you right to where you were working.
- **How:** navigateBack() and navigateForward() replay visits without overwriting the forward stack.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use Alt+← after jumping to a reference to snap back to your previous node immediately.

**Shortcut:** `Alt+← / Alt+→`

#### Step 6: One-Click Canvas Coverage Toggle in Jump Bar

Click 🎨 Cov on the right edge of the Jump Bar to highlight live-covered nodes green and uncovered nodes amber directly on the canvas.

- **What:** Instant canvas coverage heat overlay accessible right from the Jump Bar.
- **Why:** Visually confirm which actions and invariants have been exercised during simulation.
- **How:** Applies semantic `.cov-hit` and `.cov-miss` outlines directly from computeExecutionCoverage().

> **⚡ In Live Workspace Assist Mode (Your Open App):** Toggle 🎨 Cov while clicking through your live Preview to watch uncovered nodes turn green.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Inspect Solution › Project › Module › Symbol in the 26px Xcode Jump Bar | `#ideJumpBar` | 1800ms |
| 2 | Open Visual Studio Peek Definition (Alt+F12) directly from the Jump Bar | `#idewJumpPeekBtn, #ideJumpBar` | 2100ms |
| 3 | Review .lui source excerpt, formal proof summary & clickable connected wires | `#idewPeekCard` | 2200ms |
| 4 | Close Peek and toggle Live Execution Coverage Overlay (🎨 Cov) on Canvas | `#idewJumpCovBtn, #ideJumpBar` | 2000ms |
| 5 | Use Back/Forward history (Alt+← / Alt+→) to retrace module & symbol visits | `#idewNavBackBtn, #ideJumpBar` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+F12` | Open Visual Studio Peek Definition card for selected node |
| `Alt+← / Alt+→` | Navigate Back / Forward in Jump Bar history |
| `Esc` | Dismiss open Peek Definition card |

- **Pro Tip:** Click any connected wire chip inside Peek Definition to walk the entire reactive chain in place.
- **Pro Tip:** AI agents can also call `leanui_run_test_navigator_and_peek` with `action: "peek_definition"`.

---

## 9. Quick Open Omnibox (⇧⌘O / Go To All)

> **Jump instantaneously across Symbols (@), Modules (m:), Snippets (n:), and Tutorials (?) with keyboard navigation and inline Alt+Enter Peek Definition.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Unifies Apple Xcode’s Open Quickly (⇧⌘O) and Microsoft Visual Studio’s Go To All (Ctrl+T) into a single keyboard-first fuzzy omnibox covering Symbols, Modules, Verified Snippets, and all 120 Guided Tutorials.

**When to use:** Use constantly as your primary navigation hub across large Solutions, snippet insertion, and inline symbol peeking.

### Key Concepts

- **Prefix Filters (@, m:, n:, ?):** Scope fuzzy search instantaneously to Symbols (@ or s:), Modules (m:), Snippets (n:), or Tutorials (?).
- **Alt+Enter Peek Integration:** Opens Visual Studio Peek Definition on the highlighted symbol without changing your canvas viewport.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch Xcode Open Quickly / VS Go To All

Press ⇧⌘O (macOS), Ctrl+T (Visual Studio), or click ⌘O Quick in the Jump Bar to open the unified fuzzy navigation omnibox.

- **What:** Keyboard-first fuzzy search dialog spanning every symbol, module, snippet, and tutorial in LeanUI.
- **Why:** Navigates 100+ module Solutions in under a second without reaching for the mouse.
- **How:** searchQuickOpen() ranks exact, prefix, substring, and subsequence matches deterministically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press ⇧⌘O or Ctrl+T anytime in your own Solution to jump straight to any symbol or module.

**Shortcut:** `⇧⌘O / Ctrl+T`

<!-- screen: ide-quick-open | Xcode Open Quickly (⇧⌘O) / Visual Studio Go To All (Ctrl+T) — Unified Fuzzy Omnibox -->

#### Step 2: Filter Symbols Across All Modules with @ or s:

Prefix your query with @ or click the @ Symbols pill to filter every State, Action, Computed, Invariant, Theorem, and View across the entire Solution.

- **What:** Solution-wide symbol filtering with λ formal-proof badges and active-module boosting.
- **Why:** Jump straight to any state or invariant definition without remembering which module owns it.
- **How:** Uses indexSolutionSymbols() across all projects and ranks active-module matches first.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Type @count or @inv in Quick Open to list matching symbols across every project.

#### Step 3: Switch Modules & Projects with m:

Type m: followed by a module or project name (or click m: Modules) to switch editor tabs and record a Jump Bar history entry automatically.

- **What:** Instant cross-project module switcher inside Quick Open.
- **Why:** Eliminates hunting through deep Solution Explorer trees.
- **How:** Pressing Enter calls jumpToModuleAndNode() and pushes the visit onto Back/Forward history.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use m: to switch between Core, ViewModel, and Screen modules in one keystroke.

#### Step 4: Insert Verified Snippets Directly via n:

Type n: (e.g. n:sdiv or n:bnd) to search verified multi-node Graph & .lui snippets and insert them straight onto your active canvas with Enter.

- **What:** Direct snippet instantiation without leaving the keyboard.
- **Why:** Drops formally verified State + Action + Invariant patterns onto your graph in two seconds.
- **How:** Calls instantiateIdeSnippet() with clean non-overlapping coordinates and full undo support.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Try typing n:bnd in Quick Open to drop a Bounded Counter pattern cleanly.

#### Step 5: Search All 120 Rule-12 Tutorials with ?

Type ? followed by any topic (e.g. ?peek, ?llvm, ?analyzer) to launch any interactive Guided Visual Tutorial directly from Quick Open.

- **What:** Instant access to LeanUI’s entire 120-module interactive learning library.
- **Why:** Keeps contextual learning one keystroke away while staying in flow.
- **How:** Pressing Enter on a tutorial row launches tutorialController.startGuidedTutorial().

> **⚡ In Live Workspace Assist Mode (Your Open App):** Whenever you forget a workflow, press ⇧⌘O and type ? followed by the feature name.

#### Step 6: Peek Any Symbol Inline with Alt+Enter

Highlight any symbol result in Quick Open and press Alt+Enter (or Alt+Click) to open Visual Studio Peek Definition right on top of your current canvas.

- **What:** Zero-navigation symbol preview directly from Quick Open.
- **Why:** Verify a formula or invariant signature without losing your current canvas pan/zoom.
- **How:** Invokes openPeekDefinition(nodeId) instead of navigating away.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use Alt+Enter on any symbol in Quick Open to inspect its .lui source and wires inline.

**Shortcut:** `Alt+Enter`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Xcode Open Quickly / VS Go To All (⇧⌘O / Ctrl+T) from the Jump Bar | `#idewJumpQuickOpenBtn, #ideJumpBar` | 1800ms |
| 2 | Filter Solution-wide symbols using the @ Symbols category pill | `#idewQuickOpenFilters` | 1900ms |
| 3 | Switch to m: Modules to browse every project module in the Solution | `#idewQuickOpenFilters` | 1900ms |
| 4 | Filter n: Snippets to insert verified patterns straight from the keyboard | `#idewQuickOpenFilters` | 1900ms |
| 5 | Close Quick Open cleanly with Esc | `#idewQuickOpenCloseBtn` | 1500ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `⇧⌘O / Ctrl+T` | Open Quick Open / Go To All Omnibox |
| `↑ / ↓ / Enter` | Select and open highlighted result |
| `Alt+Enter` | Peek Definition for highlighted symbol |

- **Pro Tip:** Fuzzy subsequence matching works with initials—typing `wb` matches `withinBounds` immediately.
- **Pro Tip:** AI agents share identical search semantics via the `leanui_quick_open_search` MCP tool.

---

## 10. Solution Architecture (.dgml), Diagnostics & Git Changes

> **Visualize Solution module dependencies & Martin coupling (.dgml/Mermaid), triage Crash/Counterexample reports, and review structural Git Changes with per-node Revert & Stash.**
> **Difficulty:** `advanced` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Combines Visual Studio’s Solution Architecture Dependency Graph (.dgml, Martin Coupling Metrics, Layer Boundary Validation), Xcode’s Crash & Proof Counterexample Triage, and Structural Git Changes with per-node Revert & Stash/Pop Shelf.

**When to use:** Use Architecture to keep multi-module dependencies clean and export .dgml diagrams; use Changes to review edits, generate commit messages, revert individual nodes, or stash WIP graphs.

### Key Concepts

- **Martin Instability (I = Ce / (Ca + Ce)):** Measures module stability from 0 (maximally stable core) to 1 (volatile leaf UI) alongside ARCH001/ARCH002 layer rules.
- **Structural Graph Diff & Stash:** Semantic node/wire diff against baseline with surgical per-node Revert and persistent named Stashes.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Solution Architecture & Dependency Graph (Alt+⇧+D)

Press Alt+Shift+D or click 🏛 Architecture inside Instruments to view a live SVG dependency diagram of every module in your Solution.

- **What:** Interactive Solution-wide module dependency graph with layer classification (Domain, ViewModel, UI, Infra, Shared).
- **Why:** Prevents architectural spaghetti and circular dependencies as Solutions scale to dozens of modules.
- **How:** buildSolutionDependencyArchitecture() discovers references, imports, and shared symbols across all projects.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any module box in the SVG diagram to jump straight to that module in your Solution.

**Shortcut:** `Alt+Shift+D`

<!-- screen: ide-architecture-dgml | Solution Architecture Dependency Graph (.dgml), Martin Coupling & Crash/Proof Counterexample Triage -->

#### Step 2: Audit Martin Coupling (Ca, Ce, I) & Export .dgml / Mermaid

Inspect Afferent (Ca), Efferent (Ce), and Instability (I) per module, check ARCH001/ARCH002 layer rules, and export standard Visual Studio .dgml XML or Mermaid.

- **What:** Quantitative architecture health metrics + zero-friction .dgml and .mmd export.
- **Why:** Shares live verified architecture diagrams directly with Visual Studio teams and technical RFC docs.
- **How:** Generates valid `http://schemas.microsoft.com/vs/2009/dgml` XML and Mermaid flowchart markup.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Export .dgml to inspect your LeanUI Solution architecture directly inside Visual Studio.

#### Step 3: Xcode Diagnostics & Proof Counterexample Triage

Review symbolicated crash reports, invariant violations, and unfinished `sorry` proofs with stack frames, state snapshots, Jump to Node, and Ask Agent to Fix.

- **What:** Unified formal counterexample & runtime crash triage feed across the entire Solution.
- **Why:** Turns cryptic runtime failures into clickable node references and 1-click AI root-cause fixes.
- **How:** collectDiagnosticReports() evaluates every invariant and Lean theorem against live state.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test a failing state in Immediate REPL (`:set count = 99`) and watch the counterexample report appear here.

#### Step 4: Open Structural Git Changes & Code Review (Alt+⇧+C)

Press Alt+Shift+C or open 🔀 Changes in the Symbols panel to inspect structural graph diffs (+ Added, ~ Modified, - Removed, ⚡ Wire Deltas) against baseline.

- **What:** Semantic SpecGraph diff viewer with AI-ready Conventional Commit message generation.
- **Why:** Reviewing raw JSON diffs is noisy; structural graph diffs show exact node and wire intent cleanly.
- **How:** computeStructuralGraphDiff() compares live nodes & wires against your clean module baseline.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Insert a snippet or edit a node in your app and open 🔀 Changes to review the live structural diff.

**Shortcut:** `Alt+Shift+C`

<!-- screen: ide-git-changes-stash | Structural Git Changes, AI-Ready Commit Summary, Per-Node Revert & Persistent Stash Shelf -->

#### Step 5: Revert Individual Nodes or Accept Clean Baseline

Click ↺ on any added, modified, or removed node entry to undo just that node’s change cleanly without rolling back the rest of your work.

- **What:** Surgical single-node undo (Xcode Discard Change / VS Undo Pending Change).
- **Why:** Lets you keep good graph edits while discarding an experimental node or property tweak.
- **How:** revertNodeChange() restores the node (and incident baseline wires) undoably.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click ✓ Accept Baseline after committing so your working tree returns to 0 changes.

#### Step 6: Stash & Pop Work-In-Progress Graph Snapshots

Name your current work-in-progress graph and click 📦 Stash to shelve it persistently, then click Pop anytime to restore it cleanly.

- **What:** Persistent named Git Stash / Visual Studio Shelveset manager for SpecGraphs.
- **Why:** Safely pause an experiment, switch context, and pop your exact graph back later—even across browser reloads.
- **How:** Persisted inside `graphStashes` in the `ideWorkbench` slice and callable via `leanui_structural_diff_and_stash`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Stash your current graph before trying a bold refactor so you can Pop it back in one click.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 🏛 Architecture (Alt+Shift+D) to inspect the live SVG Solution Dependency Graph | `[data-prof-tab="architecture"], #panel-profiler` | 2000ms |
| 2 | Inspect Martin Coupling metrics & Visual Studio .dgml / Mermaid export | `#idewExportDgmlBtn, #panel-profiler` | 1900ms |
| 3 | Review Xcode Diagnostics & Proof Counterexample Triage feed | `#idewProfBody .idew-list, #panel-profiler` | 1900ms |
| 4 | Open 🔀 Changes (Alt+Shift+C) to inspect structural graph diffs & Conventional Commits | `[data-nav-tab="changes"], #panel-navigate` | 2000ms |
| 5 | Create a named Graph Stash snapshot in the persistent Stash Shelf | `#idewCreateStashBtn, #panel-navigate` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+D` | Open Solution Architecture (.dgml) & Diagnostics Triage |
| `Alt+Shift+C` | Open Structural Git Changes, Revert & Stash Shelf |

- **Pro Tip:** Use Copy next to the AI-ready Conventional Commit box to get an instant accurate commit message summarizing node and wire deltas.
- **Pro Tip:** AI agents can audit architecture violations and generate `.dgml` or stashes via `leanui_analyze_solution_architecture` and `leanui_structural_diff_and_stash`.

---

## 11. JetBrains Structural Search & Replace (SSR) & Code Cleanup

> **Search Solution graphs by AST/structural anti-patterns, batch-replace safely, launch Double-Shift Search Everywhere, and run JetBrains Code Cleanup.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Brings JetBrains Structural Search & Replace (SSR), iconic Double-Shift Search Everywhere, and single-click Batch Code Cleanup natively to LeanUI Solutions.

**When to use:** Use whenever auditing a Solution for structural anti-patterns (unguarded states, missing ARIA labels, raw division) or performing one-click pre-release cleanup.

### Key Concepts

- **Structural Search & Replace (SSR):** Matches graph topology, wire presence, and expression AST patterns—then transforms all matches atomically.
- **Double-Shift Search Everywhere:** Tap Shift twice quickly anywhere on the canvas to open the unified fuzzy omnibox.
- **JetBrains Code Cleanup:** Applies all safe formal proof, WCAG A11y, and total arithmetic auto-fixes in one undoable pass.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the ⚡ JetBrains Workbench Tab

Switch to ⚡ JetBrains in the Symbols dock panel to access Structural Search & Replace (SSR), Refactor This, Parameterized Live Templates, and Local History.

- **What:** Dedicated JetBrains engineering hub natively integrated with LeanUI’s verified SpecGraph.
- **Why:** Brings IntelliJ IDEA & Rider’s signature structural refactoring workflows without cluttering the top toolbar.
- **How:** All SSR templates, refactors, templates, and Local History checkpoints run deterministically on SpecGraph.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open ⚡ JetBrains anytime in your own project to scan for structural anti-patterns across every module.

<!-- screen: jb-structural-search | JetBrains Structural Search & Replace (SSR) — AST/Graph Pattern Matching & Atomic Batch Replace -->

#### Step 2: Choose a Structural Search Pattern (AST / Graph)

Pick from 5 built-in structural patterns (Unguarded States, Unguarded Actions, Unlabeled Buttons, Unsafe Division, Unused Computed) or build a Custom Structural Pattern.

- **What:** Declarative graph-structure search matching topology, missing wires, and expression operators—not just text.
- **Why:** Plain text search cannot find "every State node with 0 guarding Invariants" or "every Button lacking an ariaLabel".
- **How:** runStructuralSearch() inspects node kinds, incoming/outgoing ports, and ExprEngine expressions Solution-wide.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select "Unguarded State Nodes" on your own Solution to find any state lacking a Lean 4 invariant.

#### Step 3: Execute Atomic Batch Structural Replace

Click ⚡ Batch Replace All to transform every matching node atomically (e.g. populate WCAG ariaLabels or wire Lean 4 safety invariants) with full undo & Local History.

- **What:** One-click structural transformation across all matches in the active module.
- **Why:** Fixes entire classes of accessibility or formal safety issues in seconds instead of editing node by node.
- **How:** applyStructuralReplace() clones the graph, applies typed edits, and records a Local History checkpoint automatically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run Batch Replace on Unlabeled Buttons to achieve instant WCAG 2.2 ariaLabel coverage.

#### Step 4: Iconic JetBrains Double-Shift ("Search Everywhere")

Tap Shift twice quickly anywhere outside an input field to launch the Unified Search Everywhere / Quick Open Omnibox across Symbols, Modules, Snippets, and Tutorials.

- **What:** Classic IntelliJ/Rider Double-Shift muscle memory mapped directly to LeanUI’s fuzzy omnibox.
- **Why:** Zero re-learning curve for JetBrains engineers switching to formal visual architecture.
- **How:** Window keyup listener detects clean double-Shift taps (40–340ms) without interfering with typing.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Tap Shift twice rapidly right now on your workspace to jump to any symbol or module.

**Shortcut:** `Shift, Shift`

#### Step 5: Run JetBrains Code Cleanup (Batch Inspection Fix-All)

Open 🌐 HTTP & Cleanup in Instruments (Alt+Shift+H) and click 🧹 Run Code Cleanup to auto-fix all safe formal, A11y, and division inspections at once.

- **What:** Single-pass automated Code Cleanup showing Before → After Static Quality Score.
- **Why:** Hardens an entire module to release quality before opening a PR or cutting a Release Archive.
- **How:** runJetBrainsCodeCleanup() combines SSR safety invariants, WCAG labels, and total division guards.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run 🧹 Code Cleanup before archiving to maximize your Static Quality Score cleanly.

**Shortcut:** `Alt+Shift+H`

#### Step 6: Automate SSR & Code Cleanup via MCP (101 Tools)

External AI agents and the built-in Studio Agent can invoke `leanui_jb_structural_search_replace` and `leanui_jb_refactor_and_safe_delete` (`code_cleanup`) directly.

- **What:** Full Rule 11 agentic parity for structural pattern queries and automated batch refactoring.
- **Why:** Lets autonomous agents enforce architectural invariants across every module deterministically.
- **How:** Backed by the exact same `@leanui/core` SSR and Cleanup functions powering Studio UI.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Studio Agent to run SSR for unguarded states and batch-attach Lean 4 invariants.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open ⚡ JetBrains → 🔎 SSR to search Solution graphs by structural pattern | `[data-nav-tab="jetbrains"], #panel-navigate` | 1900ms |
| 2 | Inspect structural matches & click ⚡ Batch Replace All to fix atomically | `#jbSsrReplaceBtn, #panel-navigate` | 2100ms |
| 3 | Open 🌐 HTTP & Cleanup (Alt+Shift+H) to run JetBrains Code Cleanup | `[data-prof-tab="http_cleanup"], #panel-profiler` | 2000ms |
| 4 | Execute 🧹 Run Code Cleanup to raise Static Quality Score automatically | `#jbRunCleanupBtn, #panel-profiler` | 2100ms |
| 5 | Review Before → After quality score delta and clean badge | `#idewProfBody, #panel-profiler` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Shift, Shift` | JetBrains Search Everywhere (Quick Open Omnibox) |
| `Alt+Shift+H` | Open JetBrains .http Client & Code Cleanup |

- **Pro Tip:** Use Custom Structural Pattern to filter by any `NodeKind` + substring name match across every project.
- **Pro Tip:** Every SSR Replace and Code Cleanup automatically records a Local History checkpoint so you can revert anytime.

---

## 12. JetBrains Refactor This, Safe Delete, Inline & Introduce Variable

> **Audit all cross-solution usages with Safe Delete (Alt+Delete), Inline Computed/Predicate nodes (Ctrl+Alt+N), and Introduce typed State Variables (Ctrl+Alt+V).**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Delivers JetBrains Refactor This (Ctrl+Alt+T), Safe Delete Usages Audit (Alt+Delete), Inline Computed/Predicate (Ctrl+Alt+N), Introduce Typed State Variable (Ctrl+Alt+V), and Extract Sub-Program.

**When to use:** Use whenever safely deleting nodes, simplifying redundant computed nodes, or extracting magic literals into typed State nodes.

### Key Concepts

- **Safe Delete Usage Audit:** Scans wires, ExprEngine formulas, and string bindings across every module before allowing deletion.
- **Inline Computed (Ctrl+Alt+N):** Substitutes a computed/predicate expression into consumers safely with parentheses and removes the intermediate node.
- **Introduce State Variable:** Extracts literals into a dedicated typed StateNode wired cleanly into its target.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch JetBrains Refactor This / Safe Delete

Press Ctrl+Alt+T (Refactor This) or Alt+Delete (Safe Delete) to open the 🛠 Refactor workbench tailored to your currently selected node.

- **What:** Unified JetBrains refactoring center combining Safe Delete, Inline, Introduce Variable, Rename, and Extract.
- **Why:** Prevents accidental deletion of referenced state variables and automates tedious graph rewiring.
- **How:** Inspects the entire Solution for wires, ExprEngine references, and {interpolations} before mutating.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your app and press Alt+Delete to check if it is truly safe to delete.

**Shortcut:** `Ctrl+Alt+T / Alt+Delete`

<!-- screen: jb-refactor-safe-delete | JetBrains Refactor This & Safe Delete Audit — Cross-Solution Usages, Inline Computed & Introduce State -->

#### Step 2: Review the Cross-Solution Safe Delete Usages Audit

Before deleting a node, Safe Delete lists every incoming wire, outgoing wire, expression reference, and view binding across all modules—click any usage to jump straight to it.

- **What:** Exact usage inventory with ✓ Safe to Delete (0 usages) vs ⚠ Usages Found warning.
- **Why:** Eliminates broken Lean 4 proofs and dangling expressions caused by blind deletion.
- **How:** auditSafeDeleteNode() scans all edges and tokenizes every module’s expressions and text bindings.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any row in the Safe Delete usage list to inspect every consumer before removing a node.

#### Step 3: Inline Computed or Predicate Node (Ctrl+Alt+N)

Click ↳ Inline Computed to substitute a Computed or Predicate node’s formula directly into all downstream expressions and remove the redundant intermediate node.

- **What:** JetBrains Inline Variable/Method refactoring adapted for reactive SpecGraphs.
- **Why:** Simplifies over-fragmented graphs while preserving exact mathematical semantics.
- **How:** inlineComputedNode() parenthesizes `(${expr})` during substitution to preserve operator precedence.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select an unnecessary intermediate Computed node and click ↳ Inline Computed to simplify your graph.

**Shortcut:** `Ctrl+Alt+N`

#### Step 4: Introduce Typed State Variable (Ctrl+Alt+V)

Enter a variable name and initial value (e.g. `threshold = 10`) and click + Introduce to extract a magic literal into a dedicated wired State node.

- **What:** JetBrains Introduce Variable refactoring creating a typed Nat/String StateNode.
- **Why:** Turns hardcoded magic numbers in actions or invariants into live, inspectable, verifiable state.
- **How:** introduceStateVariable() creates the State, replaces matching numeric literals, and wires `val -> in/check`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Extract hardcoded bounds like `100` into a named State variable so both UI and Lean 4 share one source of truth.

**Shortcut:** `Ctrl+Alt+V`

#### Step 5: Safe Rename (F2) & Extract Sub-Program (Ctrl+Alt+M)

Use ✎ Safe Rename (F2) for atomic cross-solution renaming or ↗ Extract Sub-Program to encapsulate multi-node selections into reusable sub-programs.

- **What:** Full JetBrains Refactor This menu covering every major structural refactoring.
- **Why:** Keeps large ViewModel and UI graphs modular, clean, and formally verified.
- **How:** Every refactoring automatically records a Local History checkpoint and undo stack entry.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Combine Introduce State + Extract Sub-Program to turn repeated logic into reusable verified components.

#### Step 6: AI Agent Parity via `leanui_jb_refactor_and_safe_delete`

AI agents can run Safe Delete audits, inline nodes, introduce variables, and run Code Cleanup through one typed MCP tool.

- **What:** Complete Rule 11 agentic refactoring API.
- **Why:** Lets agents verify 0 usages before deleting nodes during automated code reviews.
- **How:** Exposed in `@leanui/mcp-server` as `leanui_jb_refactor_and_safe_delete`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Studio Agent to audit unused nodes with Safe Delete before deleting anything.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Select a node and open 🛠 Refactor (Ctrl+Alt+T / Alt+Delete) | `[data-jb-sub="refactor"], #panel-navigate` | 1900ms |
| 2 | Inspect the live Safe Delete Cross-Solution Usages Audit | `#jbExecSafeDelBtn, #panel-navigate` | 2100ms |
| 3 | Introduce a new typed State Variable (Ctrl+Alt+V) with 1 click | `#jbIntroVarBtn, #panel-navigate` | 2100ms |
| 4 | Review Inline Computed & Extract Sub-Program transforms | `#jbInlineBtn, #panel-navigate` | 1900ms |
| 5 | Verify automatic Local History revision recorded for the refactor | `[data-jb-sub="history"], #panel-navigate` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Delete / Alt+Backspace` | Run Safe Delete Usages Audit on selected node |
| `Ctrl+Alt+T` | Open JetBrains Refactor This panel |

- **Pro Tip:** Always check the Safe Delete usage list before removing a State node so you never break a Lean 4 theorem.
- **Pro Tip:** If a refactor doesn’t match your expectation, either press Cmd/Ctrl+Z or restore from JetBrains Local History.

