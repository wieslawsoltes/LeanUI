# Full 234-Node & 44-Target Idiomatic Code Generation Architecture

LeanUI treats every visual graph — from **Tier 0 Atomic Primitives** to **Tier 1 Controllers & Domain Engines** and **Tier 2 UI Components & Interactive Workbenches** (**234 total `NodeKind`s**) — as a first-class, formally verified specification that compiles cleanly into **all 44 export targets across 7 platform categories**.

<!-- diagram: export-26-targets-matrix | LeanUI 44-Target Compilation Matrix — SpecGraph → CodegenGraphIR → All 7 Platform Categories -->

## 1. Universal 234-Node Feature Catalog & Atomic Runtime (`@leanui/core`)

Implemented in `packages/core/src/codegen-semantics/index.ts`:

- **`NODE_FEATURE_CATALOG` (`Record<NodeKind, NodeFeatureMeta>`)**: TypeScript-enforced exhaustive registry of all **234** `NodeKind`s across **16** domains (Core ViewModel & Atomic Math, Lean 4 Formal Proof, Domain/ORM/Services/DI/Mocks, Custom Data/Schemas/Queries/Migrations, Styles/Resources/Control Templates, UI Components & Workbenches, 2D/3D Graphics & Rigid-Body Physics, Rich Text, Audio/Video Media DSP, Office Ribbon/Reports/Forms/OpenXML, Industrial DCS/SCADA/HMI, WGSL Shaders & GPU Compute, Matrix Engine & Dynamic Systems ODE RK4, Vector Design & Auto-Layout, OS Integration/Hardware/Mobile/Touch, and Cross-Framework UX Capabilities).
- **`extractFullGraphSemantics(graph)`**: Zero-drop semantic extractor producing structured, target-agnostic specifications for every active domain in any `SpecGraph`.
- **`evaluateAtomicRuntime(graph)`**: Deterministic core runtime that evaluates atomic math DAGs (`math_const`, `math_op`), FSMs (`state_machine`, `fsm_state_atom`), validators (`validator`, `form_rule`), DCS PID control loops (`dcs_pid_controller`, `dcs_tag_atom`), and design tokens (`design_variable_atom`, `style_prop_atom`).
- **`auditGraphFeatureCoverage(graph)`**: Returns exact coverage percentage (`100%` across all **50** built-in presets and all **234** node kinds), atomic/complex counts, and active subsystems.

## 2. Upgraded Shared UI IR & Multi-Language Expression Transpilers (`@leanui/codegen-common`)

- **`ui-ir.ts`**: Classifies all **60+ UI component & domain workbench kinds** (`grid`, `split_view`, `scroll`, `card`, `modal`, `drawer`, `accordion`, `conditional`, `tabs`, `tab_page`, `dock_layout`, `dock_pane`, `navbar`, `nav_rail`, `command_bar`, `stat`, `badge`, `avatar`, `code_block`, `alert`, `textarea`, `date_picker`, `color_picker`, `rating`, `chip_group`, `stepper`, `breadcrumb`, `list`, `table`, `tree_view`, `chart`, `templated_control`, `ui_atom`, and all 21 live domain views) with full component properties (`columns`, `items`, `tabs`, `severity`, `code`, `maxRating`, `chartValues`, `gridColumns`).
- **Expression Transpilers**: Shared AST transpilers for **C#**, **VB.NET**, **VB6**, **C++**, **C**, **Swift**, **Kotlin**, **Java**, **TypeScript / JavaScript**, **ActionScript 3**, **Dart 3**, **Object Pascal / Delphi**, **Tcl**, **Rust**, **Go**, **Python**, **Osprey**, **Fortran**, and **COBOL** — supporting arithmetic, `min`/`max`/`abs`/`clamp`/`pow`, implication `=>`, `??`, `===`/`!==`, string helpers, and automatic `Nat >= 0` floor clamping.
- **`full-feature-emitters.ts`, `os-hardware-emitters.ts`, `framework-ux-emitters.ts`**: Emit runnable, idiomatic multi-domain, OS/hardware, and UX companion modules automatically in `generateSingle`, `generateProject`, AND `generateProjectZip` across **all 44 targets**.

## 3. Native UI Component Matrix Across All 44 Targets (7 Categories)

| Platform Category | Targets | Idiomatic Native Controls Emitted |
|---|---|---|
| **1. Formal (1)** | Lean 4 | Verified `State`, `Action`, `step`, invariants, atomic math defs, FSM inductives, domain structures |
| **2. Web & Rich Media (9)** | HTML5, Plain JS / HTML, React TSX, Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Flash/AS3 | Interactive DOM, Web Components, Pinia/Signals/Runes/Server Actions, Tailwind/CSS, SVG/Canvas/WebAudio/WGSL/Physics/DCS/Office/OS bridges, AS3/Flex MXML |
| **3. Mobile (7)** | Flutter (Dart 3), React Native, Android Kotlin Compose, Android Java, iOS UIKit, SwiftUI, Windows Phone (C#/VB.NET) | Material 3 & Cupertino widgets, `LazyVGrid`/`TabView`/`DatePicker`/`Canvas`, `UITableView`/`UISegmentedControl`, `ElevatedCard`/`FilterChip`/`OutlinedTextField`, `SeekBar`/`RatingBar`, RN `TextInput`/`Pressable`/`Switch`, Pivot XAML |
| **4. Microsoft / .NET (5 · C# & VB.NET)** | Uno 7 (Reactor & MVVM+XAML), WinUI 3, WPF, Windows Forms, .NET MAUI | `Grid`/`SplitView`/`Expander`/`TabView`/`CalendarDatePicker`/`RatingControl`/`InfoBar`/`TreeView`, `DataGrid`/`RichTextBox`, `DataGridView`/`DateTimePicker`, `CollectionView`/`GraphicsView` (both C# & `Option Strict On` VB.NET) |
| **5. Native Desktop (12)** | Rust FerroUI, Osprey LLVM/WASM, Win32, MFC, VB6, Delphi (VCL/FMX/LCL), macOS AppKit, Qt 6, GTK 4, X11/Motif & Wayland, FLTK 1.4, Tcl/Tk | `TabControl`/`Border`/`TextBox`, Osprey algebraic effects, `WC_LISTVIEWW`/`DATETIMEPICK_CLASSW`, `SysListView32`, VB6 `.frm`/`.cls`, `TForm`/`TEdit`/`TTrackBar`/`TPageControl`, `NSDatePicker`/`NSTableView`, QML & Qt Widgets, `GtkEntry`/`GtkScale`/`GtkNotebook`, `xmScaleWidgetClass`, `Fl_Browser`/`Fl_Tabs`, `ttk::notebook`/`ttk::entry` |
| **6. Terminal UI / TUI (7)** | ncurses (C/C++), Ratatui (Rust), Bubble Tea (Go), FTXUI (C++20), Textual (Python), Terminal.Gui (C#/VB.NET), Ink (React TS) | Keyboard-first terminal dashboards, box-drawing panels, OSC-52 clipboard & serial POSIX/Console/Node OS bridges, `.tcss` stylesheets, Elm/TEA reducers |
| **7. Systems & Mainframe (3)** | Win32 x86-64 ASM (MASM/NASM/FASM), COBOL (GnuCOBOL/IBM), Fortran 2018 (Terminal/gtk-fortran) | Native x86-64 Win64 GUI + data tables, ISO COBOL `SCREEN SECTION` & IBM line-mode + copybooks (`LEANFEAT`/`OSHWBRDG`/`FRMWKUX`), Modern Fortran pure `module` + RK4/PID/GTK4 FFI |

## 4. Inspection via CLI, MCP & Studio

- **CLI**: `npx leanui --all --coverage` (or `--preset <name> --coverage --format json`)
- **MCP**: `inspect_codegen_coverage` tool (returns 234-node audit + deterministic atomic runtime outputs) and `generate_code` (`target: "list"` or any of the 44 targets)
- **Studio**: Multi-Target Export Wizard header displays live node coverage, Tier-0 atom count, and active domains across all 44 targets.
