# Xcode & Visual Studio Pro IDE Workbench (The LeanUI Way)

LeanUI Studio unites the highest-productivity engineering workflows from **Apple Xcode** and **Microsoft Visual Studio**—re-imagined natively around LeanUI's **verified `SpecGraph`**, **Lean 4 formal proofs**, **Rule 8 Copy-on-Write atomic engine**, and **45-target CodeGen**.

---

## 1. Capability Comparison Matrix

| Xcode / Visual Studio Capability | LeanUI Studio Implementation | Shortcut / Location |
| :--- | :--- | :--- |
| **Xcode Schemes & Run Destinations / VS Build Configurations** | 4 Built-in Schemes (`Debug`, `Release`, `FormalStrict`, `Profile`) + 8 Target Destinations (`Web`, `iOS 18 iPhone`, `iPadOS`, `macOS`, `Android Compose`, `WinUI 3`, `Rust FerroUI`, `WASM/LLVM`) + deterministic **Gantt Build Timeline** | Topbar `⚙ Debug · Web ▾` or **`⇧⌘B` / `Ctrl+Shift+B`** |
| **Xcode Instruments / VS Diagnostic Tools** | Live Frame Budget (FPS / ms), Execution Flamegraph, Hot-Node Detector, **Rule 8 CoW Memory Savings**, **Before/After Heap Snapshot Diff**, and 1-click **Ask Agent to Optimize** | Bottom Dock **`📊 Instruments`** or **`Alt+Shift+I`** |
| **Xcode Symbol Navigator & VS Find in Files / Refactoring** | Solution-wide **Find & Replace** (Case + Regex), **Symbol Navigator** with CodeLens reference counts & `λ` proof badges, **Find All References**, **Call & Dataflow Hierarchy**, **Safe Cross-Solution Rename**, **Quick Actions (`Ctrl+.`)**, **Bookmarks**, and **Task List (`TODO`/`FIXME`/`PROVE`)** | Left Dock **`⑂ Symbols`** · **`⇧⌘F`**, **`Shift+F12`**, **`Ctrl+.`**, **`Alt+Shift+B`** |
| **VS Immediate Window / LLDB & Tracepoints** | Interactive **Immediate Window REPL** (`<expr>`, `:state`, `:invariants`, `:set`, `:dispatch` with `↑`/`↓` history), non-blocking `log: {var}` **Tracepoints / Logpoints**, and **Mute All Breakpoints** | Bottom Dock **`⌖ Debug`** |
| **Xcode Debug View Hierarchy & A11y Constraints** | Live nested **View Hierarchy Tree** showing HTML tags, bounds (`W×H`), reactive binding lineage (`text ← count.val`), WCAG A11y pass/warn badges, and click-to-focus owning graph node | Bottom Dock **`⌖ Debug`** |
| **Xcode Canvas Preview Environment Overrides & Variants** | Non-destructive **Environment Overrides Bar** (`Light/Dark`, **Dynamic Type `85%–150%`**, **Locale & RTL**, High Contrast, Reduced Motion) + **Side-by-Side Variant Matrix (`Light \| Dark`, `LTR \| RTL`)** | Preview Toolbar **`🎛`** button |
| **VS NuGet / Xcode SPM / Lake Packages + Asset & String Catalogs** | 5-ecosystem **Package Manager** (`Lean Lake`, `npm`, `NuGet`, `SwiftPM`, `Cargo`) with `λ OK` proof-verified badges & live manifests + **Asset Color Sets** (`Light`/`Dark`/`HC` WCAG contrast) + **String Catalog (`.xcstrings`)** synced live to `ResourceBundleNode` | **`📊 Instruments` → `📚 Packages`** |
| **VS Code Metrics & Xcode DocC Compiler** | Per-module **Maintainability Index (`0–100`, `A–D`)**, Cyclomatic Complexity, Proof Coverage %, Atomic Ratio %, and 1-click **Generate & Download Project DocC (`.md`)** | **`📊 Instruments` → `📐 Metrics`** |
| **Xcode Jump Bar & VS Peek Definition (`Alt+F12`)** | Ultra-slim `26px` **Jump Bar** (`Solution › Project › Module › Symbol ▾`), **Back/Forward Navigation History (`Alt+←`/`Alt+→`)**, and viewport-clamped floating **Peek Definition** card with `.lui` source, proof summary & clickable wire hops | Editor Jump Bar · **`Alt+F12`**, **`Alt+←/→`** |
| **Xcode Static Analyzer / VS Roslyn Ruleset + Coverage & Memory Graph** | Configurable **`ANA001–ANA008`** ruleset (`error`/`warning`/`info`/`off`) with 1-click Auto-Fixes, **Live Execution Coverage (`Node %`, `Action %`, `Invariant %`)**, **🎨 Canvas Coverage Overlay**, and **Memory & Dependency Ownership Matrix** (cycle detector) | **`📊 Instruments` → `🔬 Analyzer`** or **`Alt+Shift+A`** |
| **Xcode Organizer (Archives, Signing & Capabilities) & VS Publish Profiles** | 8 declarative **App Capabilities** audited for least-privilege compliance, 6 **Publish Profiles** (`GitHub Pages`, `App Store`, `MS Store MSIX`, `Google Play`, `Native Cargo`, `Docker Cloud`), and **SHA-Verified Release Archives** with `.md`/`.json` export | **`📊 Instruments` → `📦 Organizer`** or **`Alt+Shift+O`** |
| **Xcode Library / VS Code Snippets & Test Navigator (`⌘6`)** | 6 curated verified **Graph & `.lui` Snippets** with 1-click undoable canvas insertion + Solution-wide **Test Navigator** running all Invariants, Proof Rules, Lean 4 Theorems & Validators with Pass/Fail diamonds | **`⑂ Symbols` → `🧩 Snippets` / `✓ Tests`** · **`⇧⌘L`**, **`Alt+Shift+T`** |
| **Xcode Open Quickly (`⇧⌘O`) / VS Go To All (`Ctrl+T`)** | Unified keyboard-first **Fuzzy Omnibox** spanning Symbols (`@`), Modules (`m:`), Verified Snippets (`n:`), and all 120 Rule-12 Tutorials (`?`) with `Alt+Enter` inline Peek Definition | Jump Bar **`⌘O Quick`** · **`⇧⌘O` / `Ctrl+T`** |
| **VS Watch Expressions, LLDB Data Watchpoints & Exception Settings** | Live **Watch Expressions**, **Data Breakpoints / Watchpoints** (`Break` or `Log` on any State write with optional condition & hit counter), and 4 persistent **Exception & Invariant Break Settings** | Bottom Dock **`⌖ Debug`** |
| **VS Solution Architecture (`.dgml`) & Xcode Crash/Proof Triage** | Live interactive **SVG Dependency Diagram**, Martin Coupling (`Ca`, `Ce`, Instability `I`), Layer Boundary Validation (`ARCH001`/`ARCH002`), **`.dgml` & Mermaid export**, and symbolicated **Crash & Counterexample Triage** | **`📊 Instruments` → `🏛 Architecture`** or **`Alt+Shift+D`** |
| **Xcode Code Review / VS Git Changes & Stash Shelf** | Structural SpecGraph diff (`+ Added`, `~ Modified`, `- Removed`, `⚡ Wire Deltas`), Conventional Commit generator, **1-click per-node Revert**, and persistent named **Stash / Pop Shelf** | **`⑂ Symbols` → `🔀 Changes`** or **`Alt+Shift+C`** |

---

## 2. Symbol Navigator, Workspace Search & Safe Refactoring

Search and replace across every project and module in your Solution (`Ctrl+Shift+F`), inspect incoming callers & outgoing callees (`Shift+F12`), run dry-run validated **Safe Rename** without breaking Lean 4 theorems, apply contextual **`Ctrl+.` Quick Refactorings**, and pin persistent **Bookmarks** & **`TODO`/`FIXME`/`PROVE` Tasks**.

<!-- screen: ide-symbols-search | Symbols & Search Navigator — Solution-Wide Find & Replace, CodeLens Reference Counts, Call Hierarchy & Safe Rename -->

---

## 3. Instruments Profiler, Heap Snapshot Diff & Build Timeline

Measure real deterministic evaluator cost, canvas wire routing budget, hot-node render triggers, and **Rule 8 Copy-on-Write memory savings**. Capture multiple **Heap Snapshots** to diff per-category memory deltas before and after architectural changes.

<!-- screen: ide-instruments-profiler | Instruments Performance Profiler — Live FPS/ms Flamegraph, Hot Nodes, Rule 8 CoW Memory Savings & Heap Diff -->

Switch **Build Schemes** (`Debug`, `Release`, `FormalStrict`, `Profile`) and **Run Destinations** (`Web`, `iOS`, `macOS`, `Android`, `WinUI`, `FerroUI`, `WASM/LLVM`) right from the topbar pill or press **`⇧⌘B`** to execute the full multi-stage build pipeline with a live Gantt **Build Timeline**.

<!-- screen: ide-build-schemes | Build Schemes & Run Destinations — Multi-Stage GraphIR, Static Verify, Lean 4 Proofs & Multi-Target CodeGen Gantt Timeline -->

---

## 4. Package Manager, Asset Color Sets & String Catalogs

Install formally verified packages across **Lean 4 Lake**, **npm**, **NuGet**, **SwiftPM**, and **Cargo** with instant manifest generation (`lakefile.lean`, `Package.swift`, `.csproj`, `package.json`, `Cargo.toml`). Audit **Light / Dark / High-Contrast Color Sets** with WCAG 2.2 contrast ratios and edit **String Catalogs (`.xcstrings`)** that write directly back into your graph's `ResourceBundleNode`.

<!-- screen: ide-packages-catalogs | Packages & Catalogs — Multi-Ecosystem Dependencies, Generated Manifests, Asset Color Sets & Live String Catalog -->

---

## 5. Immediate Window REPL, Tracepoints & Debug View Hierarchy

Evaluate arbitrary `ExprEngine` formulas, check `:invariants`, mutate live state with `:set count = 5`, or `:dispatch Increment` directly inside the **Immediate Window REPL**, silence breakpoints globally with **Mute All**, log non-blocking `log: count={count}` **Tracepoints**, and inspect the live **View Hierarchy & A11y Tree**.

<!-- screen: ide-debug-repl-hierarchy | Debugger — Visual Studio Immediate Window REPL, Mute/Tracepoints & Xcode Live View Hierarchy with A11y Audits -->

---

## 6. Preview Environment Overrides & Side-by-Side Variant Matrix

Click **`🎛`** in the Live Preview toolbar to test **Light/Dark overrides**, **Dynamic Type (`85%–150%`)**, **Arabic RTL / Pseudo-Localization**, **High Contrast**, and **Side-by-Side `Light | Dark` or `LTR | RTL` Variant Matrices** in real time.

<!-- screen: ide-preview-variants | Xcode Canvas Preview Environment Overrides — Side-by-Side Light | Dark Variant Matrix & Dynamic Type Scaling -->

---

## 7. Xcode Jump Bar, Navigation History & Visual Studio Peek Definition (`Alt+F12`)

Navigate across projects, modules, and symbols from the `26px` **Jump Bar**, jump backward/forward (`Alt+←` / `Alt+→`) across your 40-step visit stack, and press **`Alt+F12`** (or click **`👁 Peek`**) to inspect any node's `.lui` source excerpt, formal proof obligations, and connected wires inline without moving your canvas.

<!-- screen: ide-jumpbar-peek | Xcode Jump Bar Breadcrumbs & Visual Studio Peek Definition (Alt+F12) with .lui Source, Proof Summary & Connected Wires -->

---

## 8. Static Analyzer Ruleset (`ANA001–ANA008`), Live Canvas Coverage & Memory Ownership

Audit your Solution with 8 configurable Roslyn-style rules (`error` / `warning` / `info` / `off`) and 1-click Auto-Fixes, toggle the **🎨 Live Canvas Coverage Overlay** (outlining covered nodes green vs uncovered nodes amber directly on the graph canvas), and inspect the **Xcode Memory Graph & Dependency Ownership Matrix** to verify zero reactive cycles and full invariant guarding.

<!-- screen: ide-analyzer-coverage | Static Analyzer Ruleset (ANA001–ANA008), Live Canvas Coverage Overlay & Memory Ownership Matrix -->

---

## 9. Xcode Organizer (Signing & Capabilities, Release Archives) & Publish Profiles

Audit 8 declarative **Signing & Capabilities** entitlements against your graph's real nodes for least-privilege compliance, pick from 6 **Visual Studio Publish Profiles** (`GitHub Pages`, `App Store`, `Microsoft Store MSIX`, `Google Play`, `Native Rust/Cargo`, `Docker Cloud WASM`), and cut SHA-verified **Release Archives** with auto-generated Release Notes (`.md`) and JSON manifests.

<!-- screen: ide-organizer-capabilities | Xcode Organizer — Signing & Capabilities Least-Privilege Audit, Publish Profiles & Release Archives -->

---

## 10. Verified Code Snippets (`⇧⌘L`) & Xcode Test Navigator (`Alt+Shift+T`)

Drop curated multi-node Graph & `.lui` patterns onto your canvas in one undoable click (**Bounded Counter**, **Validated Input**, **WCAG Card**, **FSM Workflow**, **Safe Division Theorem**, **REST DataSource**), and run every Invariant, Proof Rule, Lean 4 Theorem, and Validator across your Solution with live Pass/Fail test diamonds.

<!-- screen: ide-snippets-tests | Verified Code Snippets Library (⇧⌘L) & Xcode Test Navigator Pass/Fail Diamonds -->

---

## 11. Xcode Open Quickly (`⇧⌘O`) / Visual Studio Go To All (`Ctrl+T`)

Press **`⇧⌘O`**, **`Ctrl+T`**, or click **`⌘O Quick`** in the Jump Bar to search across every Symbol (`@`), Module (`m:`), Verified Snippet (`n:`), and Rule-12 Tutorial (`?`) in one keyboard-first fuzzy omnibox—and press **`Alt+Enter`** on any symbol to open **Peek Definition** inline without moving your canvas.

<!-- screen: ide-quick-open | Xcode Open Quickly (⇧⌘O) / Visual Studio Go To All (Ctrl+T) — Unified Fuzzy Omnibox -->

---

## 12. Data Watchpoints (LLDB), Watch Expressions & Exception Settings

Monitor derived `ExprEngine` formulas in **Watch Expressions**, attach **Data Breakpoints / Watchpoints** (`watch state.count if count > 5`) with `Break` / `Log` modes and live hit counters, and tune persistent **Visual Studio Exception & Invariant Settings** directly inside the Debugger.

<!-- screen: ide-debug-watches | Debugger — Watch Expressions, Data Breakpoints (LLDB Watchpoints) & Visual Studio Exception Settings -->

---

## 13. Solution Architecture (`.dgml`), Martin Coupling & Crash/Proof Triage

Visualize all Solution modules and cross-project links in a live interactive **SVG Dependency Graph** (`Alt+Shift+D`), audit Martin Coupling (`Ca`, `Ce`, Instability `I`) and Clean Architecture layer rules, export standard **Visual Studio `.dgml` XML** or **Mermaid**, and triage symbolicated **Crash & Formal Counterexample Reports** with 1-click jump & Agent root-cause fixes.

<!-- screen: ide-architecture-dgml | Solution Architecture Dependency Graph (.dgml), Martin Coupling & Crash/Proof Counterexample Triage -->

---

## 14. Structural Git Changes, Per-Node Revert & Persistent Stash Shelf

Review semantic graph edits (`+ Added`, `~ Modified`, `- Removed`, `⚡ Wire Deltas`) in **`🔀 Changes`** (`Alt+Shift+C`), copy auto-generated Conventional Commit summaries, revert any single node cleanly back to baseline, and **Stash / Pop** named work-in-progress graph snapshots persistently across sessions.

<!-- screen: ide-git-changes-stash | Structural Git Changes, AI-Ready Commit Summary, Per-Node Revert & Persistent Stash Shelf -->

---

## 15. Rule 11 Agentic IDE & MCP Tool Parity (13 Workbench Tools · 97 Total)

Every single capability above is exposed to both the built-in Studio Agent and external MCP/ACP clients via **13 typed tools** in `@leanui/mcp-server`:

- `leanui_search_workspace` — Search, Symbol Index, Find All References, Call Hierarchy & Task List.
- `leanui_refactor_rename_symbol` — Safe Cross-Solution Rename preview/apply, Workspace Replace All & Quick Refactorings.
- `leanui_run_build_scheme` — List or execute Build Schemes & Run Destinations with full Gantt Build Timeline output.
- `leanui_profile_performance` — Instruments CPU/CoW Profiler, Visual Studio Code Metrics & Project DocC Markdown generation.
- `leanui_manage_packages_and_catalogs` — Package catalog/manifests, Asset & String Catalog sync, Live View Hierarchy & Immediate Window REPL evaluation.
- `leanui_run_static_analyzer` — Configurable `ANA001–ANA008` Static Analyzer, Live Execution Coverage & Memory/Dependency Ownership Matrix.
- `leanui_archive_and_capabilities` — Signing & Capabilities least-privilege audit, Publish Profiles & SHA-verified Release Archive generation.
- `leanui_insert_code_snippet` — List or instantiate verified multi-node Graph & `.lui` Code Snippets onto the active graph.
- `leanui_run_test_navigator_and_peek` — Solution-wide Test Navigator execution (Pass/Fail diamonds) & Peek Definition `.lui` inspection.
- `leanui_quick_open_search` — Unified fuzzy search across Symbols (`@`), Modules (`m:`), Snippets (`n:`) & Rule-12 Tutorials (`?`).
- `leanui_debug_watch_and_watchpoints` — Evaluate Watch Expressions, test Data Watchpoints on state transitions & query Exception Settings.
- `leanui_analyze_solution_architecture` — Solution Dependency Graph, Martin Coupling, Layer Validation, `.dgml` / Mermaid export & Diagnostic Triage.
- `leanui_structural_diff_and_stash` — Structural Graph Diff vs baseline, Conventional Commit summary & named Graph Stash snapshots.
