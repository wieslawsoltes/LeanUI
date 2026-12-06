# Full 220-Node & 26-Target Idiomatic Code Generation Architecture

LeanUI treats every visual graph — from **Tier 0 Atomic Primitives** (`69` kinds) to **Tier 1 Controllers & Domain Engines** and **Tier 2 UI Components & Interactive Workbenches** (`151` complex kinds, **220 total `NodeKind`s**) — as a first-class, formally verified specification that compiles cleanly into **all 26 export targets**.

<!-- diagram: export-26-targets-matrix | LeanUI 26-Target Compilation Matrix — SpecGraph → CodegenGraphIR → All 6 Platform Categories -->

## 1. Universal 220-Node Feature Catalog & Atomic Runtime (`@leanui/core`)

Implemented in `packages/core/src/codegen-semantics/index.ts`:

- **`NODE_FEATURE_CATALOG` (`Record<NodeKind, NodeFeatureMeta>`)**: TypeScript-enforced exhaustive registry of all **220** `NodeKind`s across **15** domains (Core ViewModel & Atomic Math, Lean 4 Formal Proof, Domain/ORM/Services/DI/Mocks, Custom Data/Schemas/Queries/Migrations, Styles/Resources/Control Templates, 67 UI Components & Workbenches, 2D/3D Graphics & Rigid-Body Physics, Rich Text, Audio/Video Media DSP, Office Ribbon/Reports/Forms/OpenXML, Industrial DCS/SCADA/HMI, WGSL Shaders & GPU Compute, Matrix Engine & Dynamic Systems ODE RK4, Vector Design & Auto-Layout, and OS Integration/Hardware/Mobile/Touch).
- **`extractFullGraphSemantics(graph)`**: Zero-drop semantic extractor producing structured, target-agnostic specifications for every active domain in any `SpecGraph`.
- **`evaluateAtomicRuntime(graph)`**: Deterministic core runtime that evaluates atomic math DAGs (`math_const`, `math_op`), FSMs (`state_machine`, `fsm_state_atom`), validators (`validator`, `form_rule`), DCS PID control loops (`dcs_pid_controller`, `dcs_tag_atom`), and design tokens (`design_variable_atom`, `style_prop_atom`).
- **`auditGraphFeatureCoverage(graph)`**: Returns exact coverage percentage (`100%` across all 49 built-in presets and all 220 node kinds), atomic/complex counts, and active subsystems.

## 2. Upgraded Shared UI IR & Multi-Language Expression Transpilers (`@leanui/codegen-common`)

- **`ui-ir.ts`**: Classifies all **60+ UI component & domain workbench kinds** (`grid`, `split_view`, `scroll`, `card`, `modal`, `drawer`, `accordion`, `conditional`, `tabs`, `tab_page`, `dock_layout`, `dock_pane`, `navbar`, `nav_rail`, `command_bar`, `stat`, `badge`, `avatar`, `code_block`, `alert`, `textarea`, `date_picker`, `color_picker`, `rating`, `chip_group`, `stepper`, `breadcrumb`, `list`, `table`, `tree_view`, `chart`, `templated_control`, `ui_atom`, and all 21 live domain views) with full component properties (`columns`, `items`, `tabs`, `severity`, `code`, `maxRating`, `chartValues`, `gridColumns`).
- **Expression Transpilers**: Shared AST transpilers for **C#**, **C++**, **C**, **Swift**, **Kotlin**, **Java**, **TypeScript / React Native / AS3**, **Rust**, **Fortran**, and **COBOL**.
- **`full-feature-emitters.ts`**: Emits runnable, idiomatic multi-domain & atomic feature modules (`LeanUIFeatures.*`) automatically in BOTH `generateSingle` AND `generateProject` across **all 26 targets**.

## 3. Native UI Component Matrix Across All 26 Targets

| Platform Group | Targets | Idiomatic Native Controls Emitted |
|---|---|---|
| **Formal** | Lean 4 | Verified `State`, `Action`, `step`, invariants, atomic math defs, FSM inductives, domain structures |
| **Web & Rich Media** | HTML5, React TSX, Flash/AS3 | Full interactive HTML5/React DOM + SVG/Canvas/WebAudio/WGSL/Physics/DCS/Office/OS bridges |
| **Mobile** | SwiftUI, iOS UIKit, Android Kotlin Compose, Android Java, React Native, Windows Phone | `LazyVGrid`/`TabView`/`DatePicker`/`ColorPicker`/`Canvas`, `UITableView`/`UIDatePicker`/`UISegmentedControl`, `ElevatedCard`/`FilterChip`/`OutlinedTextField`, `SeekBar`/`RatingBar`/`SurfaceView`, RN `TextInput`/`Pressable`/`Switch` |
| **Microsoft / .NET** | Uno 7 Reactor, WinUI 3, WPF, Windows Forms, .NET MAUI | `Grid`/`SplitView`/`Expander`/`TabView`/`CalendarDatePicker`/`RatingControl`/`InfoBar`/`TreeView`, `DataGrid`/`RichTextBox`, `DataGridView`/`DateTimePicker`, `CollectionView`/`GraphicsView` |
| **Native Desktop** | Rust FerroUI, macOS AppKit, Win32, MFC, Qt 6, GTK 4, X11/Motif, FLTK | `TabControl`/`Border`/`TextBox`, `NSDatePicker`/`NSColorWell`/`NSTableView`, `WC_LISTVIEWW`/`WC_TREEVIEWW`/`DATETIMEPICK_CLASSW`, `SysListView32`/`SysTreeView32`, `TextArea`/`ComboBox`/`TabBar`/`Canvas`, `GtkTextView`/`GtkCalendar`/`GtkNotebook`/`GtkDrawingArea`, `xmTextWidgetClass`/`xmScaleWidgetClass`/`xmListWidgetClass`, `Fl_Multiline_Input`/`Fl_Choice`/`Fl_Browser`/`Fl_Tabs` |
| **Systems** | Win32 x86-64 ASM, COBOL, Fortran 2018 | Native x86-64 Win64 GUI + data tables, ISO COBOL `SCREEN SECTION` + copybook features, Modern Fortran pure `module` + RK4/PID/feature module |

## 4. Inspection via CLI, MCP & Studio

- **CLI**: `npx leanui --preset all --coverage` (or `--preset <name> --coverage --format json`)
- **MCP**: `inspect_codegen_coverage` tool (returns 220-node audit + deterministic atomic runtime outputs)
- **Studio**: Multi-Target Export Wizard header displays live node coverage, Tier-0 atom count, and active domains across all 26 targets.
