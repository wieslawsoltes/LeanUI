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
| **VS NuGet / Xcode SPM / Lake Packages + Asset & String Catalogs** | 5-ecosystem **Package Manager** (`Lean Lake`, `npm`, `NuGet`, `SwiftPM`, `Cargo`) with `λ OK` proof-verified badges & live manifests + **Asset Color Sets** (`Light`/`Dark`/`HC` WCAG contrast) + **String Catalog (`.xcstrings`)** synced live to `ResourceBundleNode` | **`📊 Instruments` → `📦 Packages & Catalogs`** |
| **VS Code Metrics & Xcode DocC Compiler** | Per-module **Maintainability Index (`0–100`, `A–D`)**, Cyclomatic Complexity, Proof Coverage %, Atomic Ratio %, and 1-click **Generate & Download Project DocC (`.md`)** | **`📊 Instruments` → `📐 Metrics & DocC`** |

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

## 7. Rule 11 Agentic IDE & MCP Tool Parity

Every single capability above is exposed to both the built-in Studio Agent and external MCP/ACP clients via 5 typed tools in `@leanui/mcp-server`:

- `leanui_search_workspace` — Search, Symbol Index, Find All References, Call Hierarchy & Task List.
- `leanui_refactor_rename_symbol` — Safe Cross-Solution Rename preview/apply, Workspace Replace All & Quick Refactorings.
- `leanui_run_build_scheme` — List or execute Build Schemes & Run Destinations with full Gantt Build Timeline output.
- `leanui_profile_performance` — Instruments CPU/CoW Profiler, Visual Studio Code Metrics & Project DocC Markdown generation.
- `leanui_manage_packages_and_catalogs` — Package catalog/manifests, Asset & String Catalog sync, Live View Hierarchy & Immediate Window REPL evaluation.
