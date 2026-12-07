# Welcome to LeanUI Documentation

**LeanUI** is a visual IDE, graph language (`.lui` + LSP 3.17), and formal verification framework for building reliable, accessible applications. Design your app's data, domain, state, logic, UI, OS/hardware/mobile integrations, cross-framework UX patterns, 2D/3D graphics, rich documents, media DSP pipelines, Office Ribbons, banded reports, provable forms, and full Office OpenXML/PDF packages visually or in `.lui` code — **prove invariants mathematically with Lean 4**, inspect in **3D CAD Explode & 3D Orbit**, test at **10,000+ view scale**, and export idiomatic code to **all 45 native targets** (including **Raw LLVM IR**, **Osprey**, **React**, **Vue.js 3**, **Angular 19**, **Svelte 5**, **Solid**, **Next.js 15**, **Plain JS/HTML**, **Flutter Dart 3**, Mobile, .NET C# & VB.NET, Native OS Desktop including **Tcl/Tk** & **Delphi**, **7 Native TUI frameworks**, Rust, VB6, Systems/Mainframe & x86-64 Win32 Assembly) plus native binary **Figma (`.fig`)** and **Sketch (`.sketch`)** files.

> [!TIP]
> **Try LeanUI right now in your browser (zero install):** https://wieslawsoltes.github.io/LeanUI/ — or press **`⌘K`** / **`/`** anywhere in this documentation portal to search all **199 guides & articles**, **45 export targets + 45 aligned testing & E2E guides**, **66 verified presets**, **246 node kinds (16 atomic chapters)**, and **84 MCP tools** instantaneously.

---

## How Everything in LeanUI Connects

Think of LeanUI as one connected workspace where every view looks at the same single source of truth:

```text
  1. DATA, DOMAIN & STATE      2. LOGIC & PROOFS            3. UI, OS/HW & MEDIA
  ┌──────────────────┐         ┌──────────────────┐         ┌────────────────────────┐
  │ Data Sources     │────────▶│ Computed & FSM   │────────▶│ Style & Resource i18n  │
  │ Domain, ORM & DI │         │ Actions & Rules  │         │ OS, Hardware & Mobile  │
  │ State & Lists    │◀────────│ Lean 4 Theorems  │         │ 234 Typed Node Kinds   │
  └──────────────────┘         └──────────────────┘         │ Atomic->Composite->UI  │
           │                            │                   └────────────────────────┘
           └────────────────────────────┼──────────────────────────────┘
                                        ▼
  4. INSPECT, TEST & SHIP (44 CODEGEN TARGETS + VUE · ANGULAR · SVELTE · SOLID · NEXT.JS)
  ┌──────────────────────────────────────────────────────────────────────────────────┐
  │ Live Preview Nodes · ⬡ 10k Flow · ❖ 3D CAD Explode · 🧊 3D Orbit · ✎ Scratchpad  │
  │ ⊞ Multi-View · ▶ Clickable Prototype · ⏱ Time-Travel Debug · 🤖 AI & GenUI       │
  │ 📦 44 Targets: Lean 4 · HTML5 · Plain JS · React · Vue 3 · Angular 19 · Svelte 5 │
  │    Solid · Next.js 15 · Flash · Flutter · RN · Android · iOS/SwiftUI · .NET      │
  │    FerroUI · Osprey · Win32 · MFC · VB6 · Delphi · AppKit · Qt · GTK · FLTK · Tk │
  │    TUI (7): ncurses · Ratatui · Bubble Tea · FTXUI · Textual · Terminal.Gui · Ink│
  │    Systems: Win32 ASM · COBOL · Fortran                                          │
  └──────────────────────────────────────────────────────────────────────────────────┘
```

- **Edit once, see everywhere**: Changing a `state` or `action` node immediately updates Live Preview, Scratchpad boards, 3D CAD Explode layers, 3D Orbit frames, formal proofs, split multi-output code panes, and all 44 CodeGen targets.
- **Safety built in**: Every wire is type-checked, every style is checked for WCAG contrast, every relational Foreign Key and DI lifetime is validated, and **`λ Prove`** runs the real Lean 4 kernel directly in your browser.
- **Export everything in one click**: Use **`Export ▾ → Export Wizard (44 Targets)…`** (or `leanui --targets all --export-all-zip`) to configure per-target options and bundle up to all 44 targets + native `.fig`/`.sketch` designs + SVG/PNG/PDF diagrams.

<!-- diagram: studio-app-overview | Entire LeanUI Studio IDE Workspace — All 4 Dock Zones, Top Toolbar, Live Stage & Core 6-Step Interactions (auto-generated on every build) -->

<!-- diagram: export-26-targets-matrix | LeanUI 44-Target Compilation Pipeline — One Verified SpecGraph → 7 Platform Categories (including Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Tcl/Tk, Delphi, Plain JS, Flutter & 7 Native TUI Frameworks) & Companion Runtimes -->

<!-- diagram: overview-bounded-counter | Live Annotated BoundedCounter Graph — State, Action Reducer, Computed Guard, Lean 4 Invariant & Reactive View -->

---

## Granular Curriculum Map (16 Tracks · 209 Pages · 100% Visual Annotated Coverage)

### λ LeanUI Graph Language (`.lui`) Handbook (10 Chapters), Verified Compiler, LSP 3.17 & Formal Proofs
- **Complete 10-Chapter `.lui` Language Handbook** (with live `.lui` syntax highlighting & 6 Light/Dark SVG architecture diagrams):
  0. [Ch 0 · Overview & 5-Minute Quickstart](./lui/00-overview-and-quickstart.md)
  1. [Ch 1 · Lexical Structure, Tokens & Complete EBNF Grammar](./lui/01-lexical-structure-and-grammar.md)
  2. [Ch 2 · Declarations, Annotations & All 246 NodeKinds](./lui/02-declarations-annotations-and-all-246-nodes.md)
  3. [Ch 3 · Typed Wires, Port Compatibility & Expressions](./lui/03-typed-wires-ports-and-expressions.md)
  4. [Ch 4 · Embedded Lean 4 Proofs, 8 Compiler Self-Proofs & GraphIR](./lui/04-embedded-lean4-proofs-and-compiler-verification.md)
  5. [Ch 5 · Complete Diagnostics Reference (`LUI001`–`LUI012`) & Quick Fixes](./lui/05-diagnostics-and-troubleshooting.md)
  6. [Ch 6 · Studio Bidirectional `λ .lui` Editor & Split Workflows](./lui/06-studio-bidirectional-editor-and-workflows.md)
  7. [Ch 7 · Reusable LSP 3.17 Server (`@leanui/lsp-server`) & External Editors](./lui/07-lsp-protocol-and-external-editors.md)
  8. [Ch 8 · CLI (`leanui lang`), MCP AI Tools & TypeScript SDK](./lui/08-cli-mcp-and-programmatic-api.md)
  9. [Ch 9 · Cookbook: 8 Verified Production & Domain `.lui` Examples](./lui/09-cookbook-real-world-examples.md)
- **[Quick Guide · LeanUI Graph Language (`.lui`) & Lean 4 Verified Compiler](./guide-leanui-language-and-compiler.md)** — Compact single-page specification overview.
- **[Quick Guide · Reusable LSP 3.17 Server (`@leanui/lsp-server`) & External Editor Setup](./guide-lui-lsp-and-editor-integration.md)** — Compact single-page editor quickstart.
- **[Guide · Mathematical Notation (MathML, Gentzen, Fitch, LaTeX) & Proof Workbench](./guide-math-notation-and-proof-workbench.md)** — Native W3C MathML Core typography, Gentzen inference trees, Fitch natural deduction, and publication LaTeX export.
- **[Guide · Native Formal Verification CodeGen (Osprey, Rust Kani, .NET, C++, LLVM)](./export/06-native-formal-verification-codegen.md)** — Zero-boilerplate native formal contract emission across 18 verifiable targets.
- **[Guide · Versioned Full IDE State & Snapshot Manager](./guide-ide-state-manager.md)** — Work Projects, versioned snapshots, selective restore, live diffing, and portable state archives.

### ⚙ Raw LLVM IR, Alive2 Translation Validation, CT Crypto, eBPF/WCET, IrToLean & GraphIR (Target #45)
- **[Target #45 · Raw LLVM IR Export Reference](./export/target-llvm-ir.md)** — Spec-compliant LLVM 18+/21 IR with opaque pointers (`ptr`), multi-arch target triples (`x86_64`, `aarch64`, `win64`, `wasm32`, `riscv64`), SIMD `<4 x i32>` / `<4 x double>` vector kernels, DWARF v4 metadata, C11 FFI bridge & real Clang compilation.
- **[Guide · SOTA LLVM IR Verification: Alive2 BitVec TV, Constant-Time Crypto, eBPF/WCET & Proof-Carrying CodeGen](./guide-sota-llvm-ir-proofs-and-codegen.md)** — Bit-precise `BitVec 64` + `poison` translation validation, `instcombine` certified peepholes, `LLVM013`–`LLVM018` timing/stack/WCET audits, and `@llvm.assume` proof-carrying IR.
- **[Guide · Osprey-Style IrToLean Converter & Self-Verifying SSA GraphIR](./guide-ir-to-lean-and-graph-verification.md)** — Translate arbitrary LLVM IR into executable Lean 4 `LlvmSubset` proofs with Allocation-Ledger ownership checks (`LLVM008`–`LLVM012`) and verify the node graph itself via canonical SSA GraphIR.
- **[Guide · Working with Raw LLVM IR, SSA Verifier, Pass Pipeline & CFG Workbench](./guide-llvm-ir-workbench.md)** — Live Studio Multi-Preview **`⚙ LLVM IR / CFG`** workbench, `LLVM001`–`LLVM007` SSA/CFG diagnostics, `mem2reg`/`instcombine`/`constprop`/`dce`/`simplifycfg` passes, CLI (`leanui llvm ...`), and MCP (`inspect_llvm_ir`).
- **[LLVM IR Testing Guide (`llvm-lit` · `FileCheck` · Clang FFI · `lli`)](./testing/testing-llvm-ir.md)** — Automated verification and native/WASM32 E2E testing for raw LLVM IR modules.

### 🧪 Automated Testing, Universal E2E (Appium · Selenium · Browsers) & Lean 4 Proof Verification Hub
- **[Universal Generic E2E Testing · 8 Drivers from ONE Node Graph](./testing/01-universal-e2e-one-graph-all-drivers.md)** — Generate runnable **Appium 2** (iOS/Android/Windows/macOS), **Selenium WebDriver 4 & Grid 4** (TS/Python/Java/C#), **Playwright**, **Cypress**, **WebdriverIO**, **Puppeteer**, **TestCafe**, and **Nightwatch** suites from a single graph!
- **Dedicated Driver Deep-Dives**: [Appium 2 Guide](./testing/e2e-appium.md) · [Selenium WebDriver 4 & Grid 4 Guide](./testing/e2e-selenium.md) · [All-Browser E2E Runners Guide](./testing/e2e-browser-runners.md)
- **[All 107 Sample Project Testing Examples Catalog](./testing/02-all-sample-projects-testing-catalog.md)** — Verified Unit, Headless UI, Visual/Tree Diff, Universal E2E & Lean 4 Proof examples for all **66 Verified Presets + 41 Solution Templates**.
- **λ 6-Part Engineering Series — Lean 4 Formal Proof Verification in Automated Testing & E2E**:
  1. [Part 1 · Why Formal Proofs + Automated E2E Testing Beat Either Alone](./testing-proofs/01-why-formal-proofs-plus-e2e-testing.md)
  2. [Part 2 · Proving State Invariants & Action Guards in Lean 4](./testing-proofs/02-proving-state-invariants-and-guards.md)
  3. [Part 3 · Compiling E2E Scenarios to Lean 4 Trace Soundness Theorems](./testing-proofs/03-compiling-e2e-scenarios-to-lean-theorems.md)
  4. [Part 4 · Property-Based Fuzzing Meets Formal Counterexamples](./testing-proofs/04-property-fuzzing-meets-formal-counterexamples.md)
  5. [Part 5 · Visual Raster, UI Tree & Logic Tree Contract Proofs](./testing-proofs/05-visual-and-logic-tree-contract-proofs.md)
  6. [Part 6 · Production CI/CD: Gating Appium 2, Selenium Grid 4 & Browser E2E on Lean 4 Proofs](./testing-proofs/06-ci-cd-pipelines-lean-proofs-appium-selenium.md)
- **[Testing & E2E Generation Overview Hub · All 44 Targets](./testing/00-testing-overview.md)** — Complete 44-target aligned testing matrix with selectable Unit/Headless UI and E2E frameworks per target.
- **[Guide · Automated Testing Studio IDE](./guide-automated-testing-studio.md)** — Step-by-step trace playback, Visual Raster Diff Studio (Side-by-Side, Heatmap, Swipe Slider, Overlay), UI Visual Tree & Logic Tree Diffing, Atomic Test Node Graphs, and JUnit/SARIF/HTML reporting.
- **[Automated Testing, Visual Diff & E2E Technical Reference](./27-automated-testing-visual-diff-and-e2e-reference.md)** — Market research synthesis, deterministic RGBA software rasterizer, dual-tree differs, `TST001`–`TST006` rules, and CLI/VFS commands.
- **[Chapter 16 · Atomic Testing & Verification Nodes (12 Kinds)](./nodes/16-automated-testing-and-verification.md)** — 6 Tier 0 Atomic Primitives (`test_locator_atom`, `test_action_atom`, `test_assert_atom`, `test_snapshot_atom`, `test_fixture_atom`, `test_driver_atom`) + 5 Tier 1 Composites + `test_workbench_view`.
- **All 44 Dedicated Per-Target Testing Guides**: [Lean 4](./testing/testing-lean.md) · [HTML5](./testing/testing-html.md) · [Plain JS](./testing/testing-vanilla-js.md) · [React](./testing/testing-react.md) · [Vue 3](./testing/testing-vue.md) · [Angular 19](./testing/testing-angular.md) · [Svelte 5](./testing/testing-svelte.md) · [Solid](./testing/testing-solid.md) · [Next.js 15](./testing/testing-nextjs.md) · [Flash](./testing/testing-flash.md) · [Flutter](./testing/testing-flutter.md) · [React Native](./testing/testing-react-native.md) · [Android Java](./testing/testing-android-java.md) · [Android Kotlin](./testing/testing-android-kotlin.md) · [iOS UIKit](./testing/testing-ios-uikit.md) · [SwiftUI](./testing/testing-swiftui.md) · [Windows Phone](./testing/testing-windows-phone.md) · [Uno Platform 7](./testing/testing-uno-reactor.md) · [WinUI 3](./testing/testing-winui.md) · [WPF](./testing/testing-wpf.md) · [WinForms](./testing/testing-winforms.md) · [.NET MAUI](./testing/testing-maui.md) · [FerroUI](./testing/testing-ferroui.md) · [Osprey](./testing/testing-osprey.md) · [Win32](./testing/testing-win32.md) · [MFC](./testing/testing-mfc.md) · [VB6](./testing/testing-vb6.md) · [Delphi](./testing/testing-delphi.md) · [AppKit](./testing/testing-appkit.md) · [Qt 6](./testing/testing-qt.md) · [GTK 4](./testing/testing-gtk.md) · [X11/Motif](./testing/testing-x11-motif.md) · [FLTK 1.4](./testing/testing-fltk.md) · [Tcl/Tk](./testing/testing-tcltk.md) · [ncurses](./testing/testing-ncurses.md) · [Ratatui](./testing/testing-ratatui.md) · [Bubble Tea](./testing/testing-bubbletea.md) · [FTXUI](./testing/testing-ftxui.md) · [Textual](./testing/testing-textual.md) · [Terminal.Gui](./testing/testing-terminal-gui.md) · [Ink](./testing/testing-ink.md) · [Win32 ASM](./testing/testing-win32-asm.md) · [COBOL](./testing/testing-cobol.md) · [Fortran](./testing/testing-fortran.md)

### 📦 Export & 44-Target CodeGen Chapter (6 Core Guides + 44 Dedicated Per-Target Articles)
- **[Export & 44-Target Overview Hub](./export/00-export-overview.md)** — Complete 7-category architecture overview, `CodegenGraphIR`, Export Modes matrix, Vue.js 3, Angular 19, Svelte 5, Solid, Next.js 15, Tcl/Tk (Ttk & Classic Tk), Delphi (VCL · FMX · Lazarus), Plain JS / HTML, Flutter (Dart 3), 7 native TUI frameworks, Osprey LLVM/WASM, C# / VB.NET dual-language .NET support, VB6, and real compiler verification guarantees.
- **[Multi-Output Split Panels, Export Wizard & Export All](./export/01-export-wizard-and-multi-output.md)** — Flexible document & tool panel splits, side-by-side live code views, per-target option configuration, and Export All ZIP bundle layout.
- **[CLI Export, CI/CD Pipelines & MCP Export Tools](./export/02-cli-and-automation-export.md)** — Complete `@leanui/cli` flag reference (`--targets all`, `--target-opt`, `--export-all-zip`), GitHub Actions CI recipes, and MCP export tools.
- **[Figma (.fig), Sketch (.sketch), Diagrams & Office OpenXML Export](./export/03-design-and-diagram-export.md)** — Native binary `.fig` & `.sketch` read/write codecs, Figma Plugins, SVG/PNG/PDF decks, and `.docx`/`.xlsx`/`.pptx`.
- **[Companion Runtimes, OS/Hardware & Cross-Framework UX Parity](./export/04-companion-runtimes-and-feature-parity.md)** — Automatic `LeanUIFeatures.*`, `OsHardwareBridge.*`, and `FrameworkUx.*` wiring across all 44 targets with language-aware single-file merging.
- **[Terminal UI (TUI) Export — All 7 Native Frameworks](./export/05-terminal-ui-tui-export.md)** — Complete guide to compiling verified keyboard-first terminal UIs for `ncurses`, `Ratatui`, `Bubble Tea`, `FTXUI`, `Textual`, `Terminal.Gui` (C# & VB.NET), and `Ink`.
- **All 44 Dedicated Per-Target Articles**:
  - **Formal (1)**: [Lean 4](./export/target-lean.md)
  - **Web & Rich Media (9)**: [Standalone HTML5](./export/target-html.md) · [Plain JavaScript / HTML (ES2022 + CSS)](./export/target-vanilla-js.md) · [React + TypeScript](./export/target-react.md) · [Vue.js 3 (Composition / Pinia)](./export/target-vue.md) · [Angular 19 (Standalone / Signals)](./export/target-angular.md) · [Svelte 5 (Runes / SvelteKit)](./export/target-svelte.md) · [Solid (SolidJS 1.9)](./export/target-solid.md) · [Next.js 15 (App Router / Server Actions)](./export/target-nextjs.md) · [Adobe Flash (AS3 / Flex)](./export/target-flash.md)
  - **Mobile & Cross-Platform (7)**: [Flutter (Dart 3)](./export/target-flutter.md) · [React Native](./export/target-react-native.md) · [Android (Java)](./export/target-android-java.md) · [Android with Kotlin (Compose)](./export/target-android-kotlin.md) · [iOS (UIKit)](./export/target-ios-uikit.md) · [iOS & macOS with SwiftUI](./export/target-swiftui.md) · [Windows Phone (C# / VB.NET)](./export/target-windows-phone.md)
  - **.NET (5 · C# & VB.NET)**: [Uno Platform 7](./export/target-uno-reactor.md) · [WinUI 3](./export/target-winui.md) · [WPF](./export/target-wpf.md) · [Windows Forms](./export/target-winforms.md) · [.NET MAUI](./export/target-maui.md)
  - **Native OS & Desktop (12)**: [FerroUI (Rust)](./export/target-ferroui.md) · [Osprey (LLVM Effects & WASM)](./export/target-osprey.md) · [Win32 API (C/C++)](./export/target-win32.md) · [MFC (C++)](./export/target-mfc.md) · [Visual Basic 6.0 (VB6)](./export/target-vb6.md) · [Delphi / Object Pascal (VCL · FMX · Lazarus)](./export/target-delphi.md) · [macOS AppKit](./export/target-appkit.md) · [Qt 6](./export/target-qt.md) · [GTK 4](./export/target-gtk.md) · [Linux Native (X11/Wayland)](./export/target-x11-motif.md) · [FLTK 1.4](./export/target-fltk.md) · [Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)](./export/target-tcltk.md)
  - **Terminal UI / TUI (7)**: [ncurses (C/C++)](./export/target-ncurses.md) · [Ratatui (Rust)](./export/target-ratatui.md) · [Bubble Tea (Go)](./export/target-bubbletea.md) · [FTXUI (C++20)](./export/target-ftxui.md) · [Textual (Python)](./export/target-textual.md) · [Terminal.Gui (.NET C#/VB.NET)](./export/target-terminal-gui.md) · [Ink (React + TS)](./export/target-ink.md)
  - **Systems, Mainframe & ASM (3)**: [Win32 Assembly (x86-64)](./export/target-win32-asm.md) · [COBOL](./export/target-cobol.md) · [Fortran](./export/target-fortran.md)

### 1. 🏛️ How LeanUI Works — 7-Part Architecture & Capabilities Series
- **[01 · How LeanUI Works: From Visual Graph to Proved Software](./how-it-works/01-how-leanui-works.md)** — Single-source-of-truth `SpecGraph` mental model, the 4-stage Author → Prove → Execute → Ship loop, and trace of a single edit.
- **[02 · Monorepo & 16-Package System Architecture](./how-it-works/02-monorepo-and-package-architecture.md)** — Exact layered dependency DAG across all 15 packages + Studio, zero-dependency `@leanui/core`, build pipeline & zero-server GitHub Pages CI.
- **[03 · The 196-Node Atomic Graph Engine & O(1) Copy-on-Write](./how-it-works/03-atomic-graph-engine-and-cow.md)** — Bottom-up Tier 0/1/2 stratification (`58` atomic + `138` complex), frozen canonical prototypes, O(1) CoW cloning at 10k scale, wire routing & layouts.
- **[04 · Formal Verification: 128 Static Rules & Browser Lean 4 WASM](./how-it-works/04-formal-verification-and-lean4-pipeline.md)** — Inside the 42-family static/bounded verifier, deterministic Lean 4 theorem compiler, browser WASM Web Worker & native Lake bridge.
- **[05 · Multi-Target Compilation, WGSL Shaders & WebGPU/SIMD Compute](./how-it-works/05-multi-target-codegen-and-gpu-compute.md)** — Single-IR compilation to 5 stacks (Lean 4, HTML, React TSX, Uno 7 C#, FerroUI Rust), 6 GPU shader formats, and WebGPU `@compute` + Float64 SIMD.
- **[06 · Inside LeanUI Studio: Docking IDE, 8 Stage Modes & 10k Scale](./how-it-works/06-how-studio-ide-is-built.md)** — Centralized reactive IDE shell, 12 dockable panels, all 8 visual stages (`Graph` → `10k Flow` → `CAD Explode` → `3D Orbit`), and the zero-dependency live docs engine.
- **[07 · Capabilities Panorama: What LeanUI Enables](./how-it-works/07-capabilities-and-real-world-domains.md)** — Complete tour of all 10 real-world engineering domains unlocked by LeanUI today.

### 2. 🚀 Getting Started & Mandatory Rules
- **[Quick Start & Studio Tour](./01-getting-started.md)** — Open LeanUI Studio, explore the workspace with annotated full-app snapshots, and try all 46 verified presets.
- **[Tutorial 1 · Server Load Monitor (First Verified App)](./guide-build-first-app.md)** — 11 progressive snapshots from blank canvas to Lean 4 proved, debugged, 3D-exploded, and exported app.
- **[Tutorial 2 · Styled Task Tracker](./guide-build-task-app.md)** — 7 progressive snapshots covering `Collection`, `ListView`/Table, WCAG AAA `StyleToken`, Live Testing, and `3D Orbit` time-travel.
- **[Tutorial 3 · Atomic Math Primitives → 2D Physics Engine](./guide-math-and-physics-engine.md)** — Progressive step-by-step visual guide building a real-time verified 2D Physics Engine from Tier 0 atomic math ops (`math_const`, `math_op`) up through forces, rigid bodies & `physics_world`.
- **[Tutorial 4 · Custom Data Sources, Relational & Document Schemas](./guide-custom-datasources-and-schemas.md)** — Visual node-graph schemas for SQL & NoSQL DBs, live Virtual/Local `DbWorkbench`, 12+ dialect init script builders, and extensible `DataSourceRegistry` plugins.
- **[Tutorial 5 · Universal Atomic Blocks & Copy-on-Write Cloning (10k Scale)](./guide-universal-atomic-blocks-and-cloning.md)** — All 58 Tier 0 Atomic Primitives, editing & cloning ANY complex block on the fly while preserving its immutable reference, forking reusable O(1) variants, and Lean 4 reference-preservation proofs.
- **[Tutorial 6 · Industrial DCS, SCADA & ISA-101 HMI Control Systems](./guide-dcs-scada-hmi-control-systems.md)** — Build high-performance Open/Closed PID loops, Cascade loops, 16-op DSP signal chains, Multi-Mimic ISA-101 HMIs (L1–L4), ISA-18.2 Alarms, SIL-3 SIS Interlocks, and Swinging-Door Trending Historians.
- **[Tutorial 7 · WGSL-First Shaders (Vertex, Pixel, Compute) & UI Pipeline](./guide-shaders-webgpu-webgl-ui-pipeline.md)** — Build Vertex, Pixel/Fragment, and Compute GPU shaders coupled with Math, Physics, and UI controls, transpiling canonical WebGPU WGSL to WebGL 2, Vulkan GLSL, HLSL SM 6.0, Metal MSL & SPIR-V.
- **[Tutorial 8 · Matrix Engine & Dynamic Systems (WebGPU Compute + SIMD)](./guide-matrix-dynsys-gpu.md)** — Build WebGPU `@compute` tiled GEMM/FFT matrix workbenches and ODE45/RK4 closed-loop dynamic systems with 64-run GPU uncertainty envelopes.
- **[Tutorial 9 · Vector Design Canvas, Auto-Layout, Heuristic AI & Real Figma Export](./guide-vector-design-and-figma-export.md)** — Design visually in bidirectional **🎨 Design** mode (Main Graph & ControlTemplates), run the 10-rule Heuristic Design Auditor + AI Design Architect, and export runnable **Figma Plugins** (`manifest.json` + `code.js`), **Figma REST JSON**, **W3C DTCG Tokens**, and **SVG**.
- **[Contributing & Mandatory Architectural Rules](./contributing-mandatory-rules.md)** — The 8 mandatory rules governing universal atomic composition, Copy-on-Write cloneable complex blocks, main + contextual sub-palettes, 5-target CodeGen parity, category-split node chapters, and live visual snapshots on every doc page.

### 2. 🖥️ Studio IDE & Debugging
- **[Interactive Guided Visual Tutorials, Help & Automated Showcases (Rule 12)](./guide-guided-tutorials-and-showcases.md)** — Built-in Learning Hub (`Alt+G`), interactive spotlight coachmarks, contextual feature help & hands-free animated showcases covering 100% of all 38 Studio features.
- **[All 12 Studio Panels & Interactions](./guide-studio-panels.md)** — Live annotated snapshot + click, drag, and shortcut playbook for every dockable panel and export dialog.
- **[UI/UX Visual Hierarchy & Reusable Command Bar System (Rule 9)](./guide-ui-ux-hierarchy-and-toolbar-system.md)** — Mandatory 4-tier surface separation, 70%+ work-area dominance, progressive disclosure menus, and single-row `36px` Command Bar architecture.
- **[Keyboard Shortcuts & Context Menus Reference](./guide-keyboard-shortcuts-and-context-menus.md)** — Complete keybinding cheat-sheet and right-click context menu catalog across Vector Designer, Split Mode, Graph Canvas, Palette, Live Preview, Explorer, Tabs, Console, Timeline, and 3D Stages.
- **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** — Complete source × target matrix for dragging Solution items, Palette controls, States, Actions, Inspector properties, and Live Preview widgets.
- **[Docking Workspace, Themes & Shortcuts](./06-docking-ide-and-themes.md)** — Customize all 12 dockable/floatable panels, High-Contrast WCAG AAA mode, density presets, mobile mode, and shortcuts.
- **[Time-Travel Debugger, Timeline & UI Inspector](./05-debugger-timeline-and-ui-inspector.md)** — Record traces, scrub/fork history (`⏱ Timeline`), set conditional breakpoints, pick live UI elements, and export regression tests.

### 3. 🧭 Stage Modes & Multi-View
- **[All 8 Stage Modes — Overview](./guide-studio-modes.md)** — Visual map & quick comparison of `Graph`, `Flow`, `Explode`, `3D Orbit`, `Multi`, `Scratchpad`, `Proto`, `Stages`, and `Split`.
- **[Flow Mode (5–10k Views)](./guide-flow-mode.md)** — Connect 18-View SaaS & 10,000-Module Cloud apps with port wiring, Auto-Walk, 4-tier semantic zoom, and 4 live Heatmaps.
- **[Scratchpad Live Testing Mode](./guide-scratchpad-testing.md)** — Freeform multi-view live previews, Fixtures/Scenarios/Generators, 6 Testing Templates, Assertions, `▶ Run Tests` Matrix, and Diff Snapshots.
- **[Multi-View Board Side-by-Side](./guide-multi-view-mode.md)** — Run Views & ViewModels side-by-side (`2-Up`/`3-Up`/`4-Up`), 10k quick-pin search, `⇄ Connected` & `📁 Folder` sets.
- **[Prototypes & 3-Stage MVVM](./guide-prototype-and-stages.md)** — Interactive multi-screen device prototypes, Auto-Follow transitions, Shared VMs rail, and 3-Stage MVVM auditing.
- **[3D CAD Explode & 3D Orbit](./guide-explode-and-3d-orbit.md)** — 4-plane 3D CAD assembly inspection, ViewCube & `3DFORBIT` arcball, live 3D buttons, and historical 3D state stacks.

### 4. 🎨 Controls, Ribbon, Docs & Media
- **[Reporting, Provable Forms & Full Office OpenXML](./guide-reporting-forms-and-office.md)** — Build data-driven banded reports, inline SVG charts, provable multi-step wizard forms, reusable sub-programs, and genuine Word (`.docx`), Excel (`.xlsx` with live formulas), PowerPoint (`.pptx`) & Vector PDF documents.
- **[Office-Compatible Ribbon Control](./guide-office-ribbon-control.md)** — Build Microsoft Word & Excel-compatible node-based Ribbons with File Backstage, QAT, Contextual Tabs, Split Buttons, Styles Galleries, KeyTips & ControlTemplates.
- **[Audio & Video Media DSP Stack](./guide-media-audio-video-dsp.md)** — Low-level PCM Audio DSP pipelines (RBJ Biquad, EQ3, Compressor, Reverb, FFT, WAV) and Frame-by-Frame RGBA Video editors (Sobel, Chroma Key, LUTs, Pixel Paint, PNG/WebM).
- **[Rich Text Documents, Node Graphs & Sub-Programs](./guide-rich-text-documents.md)** — Compose documents from 10 visual node kinds (`DocInline`, `DocListItem`, `DocTableRow`, `DocFragment`, `DocStyle`, `Section`, `Table`, `Callout`), drill-down sub-programs, conditional clauses, WYSIWYG editing, and 5-format export.
- **[2D Canvas, Node-Graph DrawingContext & 3D WebGL](./guide-canvas-drawing-and-3d.md)** — Interactive 2D canvases, main-program `DrawCmd 2D` chains, drill-down 2D/3D visual sub-programs, `Transform3D` instancing, `Camera3D`, procedural `Material3D` shaders, and 15 WebGL 3D primitives.
- **[Control Templates & Visual Verification](./08-control-templates-and-visual-verification.md)** — Reusable multi-root Control Templates, Light/Dark & i18n Resource Dictionaries, and WCAG AA/AAA contrast checking.
- **[Live Preview Nodes & ViewCube](./10-live-preview-nodes-cad-explode-and-3d-orbit.md)** — Embed resizable live app/template previews directly on canvas and master 3D CAD inspection.

### 5. 🗄️ Data, Domain, ORM & DI/IoC
- **[Visual Custom Data Sources, Relational & Document Schemas](./guide-custom-datasources-and-schemas.md)** — Build SQL & NoSQL schemas visually from atomic fields/FKs/indexes/seeds, run locally/virtually in `DbWorkbench`, build 12+ dialect DB init scripts, and register custom driver plugins.
- **[DI, IoC, Domain, ORM & Mocking](./guide-di-ioc-domain-orm-mocking.md)** — Clean Architecture Domain Entities, ORM Mappings, Services, IoC Containers, Atomic Graph Nodes (`domain_field`, `db_column`, `service_method`, `di_binding`, `mock_stub`), Reusable `di_module` Sub-Programs & Live Mocks.
- **[Connect Real Data & Relational Tables](./guide-data-and-queries.md)** — Wire Hacker News / REST APIs, Firebase realtime sync, MS Access / SQL Foreign Keys & JOINs, and CSV files.
- **[Multi-Screen Apps & Workflows](./04-multi-view-stages-and-prototype.md)** — Connect multiple Views & ViewModels, configure workflow transitions, and export clickable Prototypes.

### 6. λ Proofs, AI Agents & Hyper-Scale
- **[Formal Verification & Lean 4 Proofs](./03-formal-verification-and-proofs.md)** — Browser WASM vs Native Lake, 14 built-in theorems, custom Lean 4 `inductive`/`def`/`theorem`/`macro`, Visual Tactic Proof Builder, and 5-mode Proof Visualizer.
- **[AI Agents, 16-Widget GenUI & ACP v2](./guide-agents-and-genui.md)** — Build with Studio's AI Agent panel, `/` commands, `@` mentions, Gemini/Codex/Claude/CLI/ACP v2 providers, and all 16 GenUI cards.
- **[10,000+ Module Scalability & Scratchpad Architecture](./13-large-scale-architecture-and-scratchpad.md)** — Deep reference for `SolutionGraphIndex`, `SpatialGridIndex`, 10k verification deduplication, and Scratchpad internals.
- **[Architecture & Large-Scale Team Guidelines](./09-architecture-and-agent-guidelines.md)** — Canonical multi-project Solution layering, ViewModel/View hygiene, Lean 4 proof practices, and team/agent workflows.

### 8. ⚛ Category-Split Node Catalog (All 196 Kinds · 14 Chapters)
- **[Ch 1 · ViewModel, State, FSM & Logic](./nodes/01-viewmodel-state-logic.md)** (19 kinds) · **[Ch 2 · Lean 4 Proof Language](./nodes/02-lean4-formal-proofs.md)** (5 kinds) · **[Ch 3 · Data, Custom DBs, Domain, ORM & DI](./nodes/03-data-domain-orm-di.md)** (23 kinds)
- **[Ch 4 · UI, Event & Chart Atoms, Layout & Controls](./nodes/04-ui-layout-navigation-controls.md)** (45 kinds) · **[Ch 5 · Design, Style Atoms & Templates](./nodes/05-design-templates-resources.md)** (10 kinds) · **[Ch 6 · Atomic Math & Physics](./nodes/06-math-and-physics-engine.md)** (5 kinds)
- **[Ch 7 · 2D Canvas & 3D WebGL](./nodes/07-graphics-2d-3d-primitives.md)** (13 kinds) · **[Ch 8 · Rich Text Documents](./nodes/08-rich-text-documents.md)** (10 kinds) · **[Ch 9 · Audio & Video Media DSP](./nodes/09-media-audio-video-dsp.md)** (10 kinds)
- **[Ch 10 · Office Ribbon Controls](./nodes/10-office-ribbon-controls.md)** (6 kinds) · **[Ch 11 · Reporting, Forms & Office](./nodes/11-reporting-forms-office-openxml.md)** (14 kinds) · **[Ch 12 · Industrial DCS / SCADA / HMI](./nodes/12-dcs-scada-hmi-industrial.md)** (12 kinds)
- **[Ch 13 · WGSL Shaders & GPU Pipeline](./nodes/13-shaders-webgpu-webgl-gpu-pipeline.md)** (12 kinds) · **[Ch 14 · Matrix Engine & Dynamic Systems GPU](./nodes/14-matrix-dynsys-webgpu.md)** (12 kinds) · **[Ch 15 · Vector Design & Auto-Layout](./nodes/15-vector-design-autolayout-tokens.md)** (12 kinds)

### 9. 📚 Technical Reference
| Reference | What You Can Look Up |
| :--- | :--- |
| **[Node Catalog Hub (All 208 Node Kinds)](./02-graph-editor-and-nodes.md)** | Complete 15-chapter directory, port-by-port summary, Visual Logic Editor (`ƒ`), Contextual Sub-Palettes & 5 auto-layouts. |
| **[Vector Design, 10-Rule Heuristics & Figma Export Reference](./24-vector-design-heuristics-and-figma-export-reference.md)** | 12 `design_*` kinds, 5 typed ports, Auto-Layout solver, 10-rule Heuristic Audit/Auto-Fix, 3 MCP tools, Agent GenUI card, `DES001`–`DES004` & Real Figma Plugin/REST JSON Export. |
| **[Bidirectional Agentic IDE & Context Protocol Reference (Rule 11)](./25-agentic-ide-and-context-protocol-reference.md)** | Bottom-to-top `AgentContextEnvelope`, non-obstructive `⌘I` inline command bar, reversible `AgentChangeSet` proposals, contextual triggers everywhere, and 67-tool MCP/ACP parity. |
| **[Revision Control (VCS), Visual Diff & Local Git Reference](./26-revision-control-visual-diff-and-git-reference.md)** | Content-addressed commit DAG, per-hunk staging/discard, 3-way semantic graph merge, 4-tab Visual Diff Workbench (Graph, Nodes, 5-Target Code Diff + `.patch`, Proofs), Canvas Diff Overlay & Local Git Bridge. |
| **[WGSL-First Shaders, WebGPU & UI Pipeline Reference](./23-shaders-webgpu-webgl-reference.md)** | 12 GPU shader kinds, 5 typed ports, canonical WebGPU WGSL → WebGL 2 / Vulkan / HLSL / MSL / SPIR-V transpiler, UI shader effects, `@compute` physics, `SHD001`–`SHD004` & 5-target CodeGen. |
| **[Industrial DCS, SCADA & HMI Reference](./22-dcs-scada-hmi-reference.md)** | 12 industrial node kinds, 5 typed ports, 16 zero-GC DSP ops, Open/Closed PID & Cascade loops, FOPDT/CSTR plant sims, ISA-101 multi-mimic HMI, ISA-18.2 alarms, SIL-3 SIS, Swinging-Door Historian, `DCS001`–`DCS004` & 5-target CodeGen. |
| **[Universal Atomic Blocks & CoW Registry Reference](./21-universal-atomic-blocks-cow-reference.md)** | All 53 Tier 0 Atomic Primitives, 131 frozen canonical prototypes, O(1) Copy-on-Write cloning & diffing at 10k scale, `COW001`–`COW003` + `ATM004` & 5-target CodeGen. |
| **[Custom Data Sources & Visual Schemas Reference](./20-custom-datasources-and-schemas-reference.md)** | 8 schema/DB node kinds, 4 typed ports, 12 built-in SQL/NoSQL drivers, extensible `DataSourceRegistry` plugin API, `VirtualDatabaseStore`, `CDS001`–`CDS004` & 5-target CodeGen. |
| **[Reporting, Forms & Office OpenXML Reference](./19-reporting-forms-office-reference.md)** | 11 Reporting/Form/Office node kinds, 6 typed ports, zero-dep `.pdf`/`.docx`/`.xlsx`/`.pptx` writers, 8 `toSubGraph` converters, `RPT001`–`OFF003` & 5-target CodeGen. |
| **[Office Ribbon Control Reference](./18-office-ribbon-control-reference.md)** | 5 Office Ribbon nodes, `RibbonTab`/`RibbonGroup`/`RibbonItem` ports, Backstage, QAT, Contextual Tabs, Galleries, `RIB001`–`RIB003` & 5-target CodeGen. |
| **[Audio & Video Media DSP Reference](./17-media-audio-video-dsp-reference.md)** | 6 Media nodes, `AudioSignal`/`VideoStream`/`MediaTimeline` ports, PCM & RGBA DSP kernels, RIFF/WAV codec, `MED001`–`MED003` & 5-target CodeGen. |
| **[Rich Text Documents & Sub-Programs Reference](./16-rich-text-documents-reference.md)** | 10 visual node kinds (containers + atomic parts + `doc_fragment` + `doc_style`), 5 typed ports, 5 `toSubGraph` converters, `DOC001`–`DOC003` & 5-format exporter. |
| **[2D Canvas, Node-Graph DrawingContext & 3D WebGL Reference](./15-graphics-2d-3d-reference.md)** | 11 graphics node kinds, 6 typed ports (`DrawFlow`/`DrawCmd`/`Camera3D`/`Material3D`), 27 draw ops, visual sub-programs, 15 3D primitives, `GFX001`–`GFX003` & 5-target CodeGen. |
| **[Domain, ORM, DI/IoC & Mocking Reference](./14-di-domain-orm-reference.md)** | 12 node kinds (containers + atomic parts + `di_module`), 8 typed ports, `compileEffectiveDomainGraph`, `DI001`–`DI004`/`DOM`/`ORM`/`MOCK` rules & lifetime matrix. |
| **[CodeGen, CLI, 76-Tool MCP & ACP v2 Reference](./07-codegen-cli-and-mcp.md)** | 44-target emitters, `@leanui/cli` flags, all 76 MCP tools, 7 resources, 6 prompts, and external IDE configs. |
