# Multi-Output Split Panels, Export Wizard & Export All

Managing **44 code generation targets** (including **Vue 3**, **Angular 19**, **Svelte 5**, **Solid**, **Next.js 15**, **Tcl/Tk**, **Delphi VCL/FMX/LCL**, **Plain JavaScript / HTML**, **Flutter Dart 3**, **7 Native Terminal UI (TUI) frameworks**, **Osprey LLVM/WASM**, **C# + VB.NET** dual-language .NET targets, and **Visual Basic 6.0**) requires an IDE workflow built for scale. LeanUI Studio combines **flexible split document & tool panels**, a **categorized 44-target Unified Code Inspector**, a guided **Export Wizard** with per-target option configuration, and one-click **Export All ZIP** bundling.

<!-- diagram: export-wizard-and-split-panels | LeanUI Studio Multi-Output Split Panels, Export Wizard & Export All Bundle Architecture -->

---

## 1. Flexible Document Splitting & Tool Panel Docking

LeanUI Studio's docking shell treats **every code target, graph stage, designer canvas, and live preview** as a first-class dockable document tab:

- **Arbitrary Document Splits**: Split the main document workspace **horizontally** or **vertically** into nested panes (2-up, 3-up, 4-up, or asymmetric grids).
- **Live Side-by-Side Target Comparison**: Open **Graph Canvas** on the left, **SwiftUI (`Sources/CartView.swift`)** top-right, and **WinUI 3 (`Views/CartPage.xaml`)** or **Lean 4 (`Cart.lean`)** bottom-right. Dragging a wire or editing an action updates every open code pane live in under 15 ms.
- **Flexible Tool Panel Splits**: Left, Right, and Bottom tool docks also support **nested split groups**, tab reordering, drag-to-dock drop targets, collapse/restore, and floating windows — so you can keep **Inspector**, **Verifier**, **Timeline**, and **Code Output** visible simultaneously on ultrawide displays.
- **Per-Pane Target & Option State**: Each open code document tab stores its own `targetId` and `options` independently. You can inspect **Uno Platform 7 (Reactor)** in one split pane and **Uno Platform 7 (MVVM + XAML)** in an adjacent split pane at the exact same time.

> [!TIP]
> Right-click any document tab header and choose **Split Right**, **Split Down**, **Duplicate Target View**, or **Float Window** to assemble custom multi-target review layouts.

---

## 2. Unified 44-Target Code Panel

The **Code** panel (and full-size **Code Document** tabs) organizes all 44 targets cleanly without overwhelming dropdowns:

1. **7 Category Filter Pills**: Instantly narrow the target list to `All (44)`, `Formal (1)`, `Web (9)`, `Mobile (7)`, `.NET (5)`, `Native OS (12)`, `Terminal UI (TUI) (7)`, or `Systems (3)`.
2. **Instant Search Box**: Type any target name, language, or alias (for example `vue`, `pinia`, `angular`, `ng`, `svelte`, `sveltekit`, `solid`, `nextjs`, `next`, `tcltk`, `tcl`, `delphi`, `js`, `flutter`, `ncurses`, `ratatui`, `compose`, `vbnet`, `osprey`, `wpf`) to jump straight to that target.
3. **Inline Target Options Bar**: Automatically renders typed controls from the active plugin's `optionsSchema` — for example switching **Vue 3** between Composition (`<script setup>`) & Options API / Pinia, **Angular 19** between Signals & RxJS / `@if/@for` & `*ngIf/*ngFor`, **Svelte 5** between Runes & Svelte 4 / SvelteKit, **Solid** between `createStore` & `createSignal`, **Next.js 15** between App Router (`'use server'` Server Actions) & Pages Router / Tailwind v4, or **Tcl/Tk** between `ttk` & Classic Tk.
4. **Live Companion Preview**: When a graph includes OS/hardware integrations, cross-framework UX patterns, or specialized domain nodes, the single-file view displays the merged, syntactically valid output (including companion helpers) with syntax highlighting, copy-to-clipboard, and direct file download.

---

## 3. Guided Export Wizard

Click **`Export ▾ → Export Wizard (44 Targets)…`** in the Studio top command bar (or open it from the Command Palette `⌘⇧P`) to launch the full multi-target **Export Wizard**:

### Step A — Select Targets
- Filter by category (`Formal`, `Web`, `Mobile`, `.NET`, `Native`, `TUI`, `Systems`) or search by keyword.
- Use quick selection presets:
  - **All 44 Targets** — selects every registered exporter.
  - **Web + Mobile** — `html`, `vanilla_js`, `react`, `vue`, `angular`, `svelte`, `solid`, `nextjs`, `flutter`, `react_native`, `android_kotlin`, `swiftui`.
  - **Cross-Platform Desktop** — `winui`, `wpf`, `maui`, `uno_reactor`, `appkit`, `qt`, `gtk`, `fltk`.
  - **Terminal UI (TUI)** — `ncurses`, `ratatui`, `bubbletea`, `ftxui`, `textual`, `terminal_gui`, `ink`.
  - **Systems & Formal** — `lean`, `ferroui`, `osprey`, `win32`, `win32_asm`, `cobol`, `fortran`.
- Toggle individual targets on/off with checkboxes; each card displays its platform summary, language badge, and whether Project/Solution ZIP bundling is supported.

### Step B — Configure Per-Target Options
- Click any selected target in the left configuration list to inspect and override every option declared in its `optionsSchema` (for example: `swiftui.stateMacro = observable`, `winui.targetFramework = net9.0-windows10.0.22621.0`, `gtk.adwaita = true`, `cobol.sourceFormat = fixed`, `fortran.uiDriver = gtk_fortran`).
- Reset any target back to defaults with one click; your configured `CodegenTargetConfigMap` persists in Studio's workspace state and can be copied as exact `@leanui/cli --target-opt` flags!

### Step C — Choose Bundle Format & Export
- **Single-Target Project ZIP**: Downloads a ready-to-open project archive for the highlighted target.
- **Solution ZIP (Multi-Screen)**: When working inside a multi-module `LeanUISolution`, packages every module, shared ViewModel, and navigation workflow into a single multi-screen project for the chosen target.
- **Export All ZIP (`<AppName>-all-targets.zip`)**: Bundles **every selected target** (up to all 26 simultaneously) into one structured archive.

---

## 4. Export All ZIP Bundle Layout

Running **Export All** from the Export Wizard (or via `leanui --export-all-zip <file.zip>`) produces a deterministic, zero-dependency PKZIP archive organized like this:

```text
CartCalculator-all-targets.zip
├── manifest.json                 # Machine-readable metadata: app title, timestamp, targets[], options, file counts
├── README.md                     # Human-readable summary table of every exported target & build command
├── specs/
│   └── CartCalculator.lean       # Formal Lean 4 theorem specification verified before export
├── lean/
│   └── CartCalculator.lean
├── html/
│   └── CartCalculator.html
├── react/
│   ├── package.json
│   ├── vite.config.ts
│   ├── src/components/CartCalculator.tsx
│   └── ...
├── swiftui/
│   ├── Package.swift
│   ├── Sources/CartCalculatorApp.swift
│   ├── Sources/CartCalculatorViewModel.swift
│   ├── Sources/CartCalculatorView.swift
│   └── ...
├── android_kotlin/
│   ├── app/build.gradle.kts
│   └── app/src/main/java/com/leanui/cart_calculator/CartCalculatorScreen.kt
├── winui/
│   ├── CartCalculatorWinUI.csproj
│   ├── Views/CartCalculatorPage.xaml
│   └── ViewModels/CartCalculatorViewModel.cs
├── qt/
│   ├── CMakeLists.txt
│   ├── Main.qml
│   ├── CartCalculatorViewModel.h
│   └── main.cpp
├── win32_asm/
│   ├── CartCalculator_win32.asm
│   └── build.bat
├── cobol/
│   ├── CartCalculator.cob
│   └── Makefile
└── fortran/
    ├── fpm.toml
    ├── CMakeLists.txt
    └── app/cart_calculator.f90
```

### `manifest.json` Schema

```json
{
  "generator": "LeanUI",
  "appTitle": "CartCalculator",
  "targetCount": 26,
  "generatedAt": "2026-12-06T12:00:00.000Z",
  "targets": [
    {
      "id": "swiftui",
      "label": "iOS & macOS with SwiftUI (Swift 6)",
      "category": "mobile",
      "options": {
        "artifact": "all",
        "stateMacro": "observable",
        "minPlatform": "ios17_macos14"
      },
      "files": [
        "swiftui/Package.swift",
        "swiftui/Sources/CartCalculatorApp.swift",
        "swiftui/Sources/CartCalculatorViewModel.swift",
        "swiftui/Sources/CartCalculatorView.swift",
        "swiftui/Spec/CartCalculator.lean",
        "swiftui/README.md"
      ]
    }
  ]
}
```

---

## 5. Verification Gate Before Export

By default, LeanUI runs its static & bounded verifier (`verifyGraph` / `verifySolution`) before exporting:
- If errors exist (type mismatch, missing target port, invalid invariant, WCAG failure, broken DI lifetime), the Export Wizard highlights the exact diagnostics with one-click jump-to-node links.
- Every exported project includes the matching `Spec/<App>.lean` proof artifact so downstream CI pipelines can re-check proofs with `lake build`.

---

## Next Steps
- Automate the exact same 26-target export in terminal & CI: **[02 · CLI Export, CI/CD & MCP Tools →](./02-cli-and-automation-export.md)**
- Explore design & diagram exports (`.fig`, `.sketch`, SVG/PDF, Office): **[03 · Design & Diagram Export →](./03-design-and-diagram-export.md)**
- Browse all 26 dedicated target guides: **[00 · Export Overview & Target Directory →](./00-export-overview.md)**
