# Export & 44-Target CodeGen Overview

**LeanUI** compiles a single, formally verified visual **`SpecGraph`** (or multi-screen **`LeanUISolution`**) into **44 native target stacks across 7 platform categories** — from **Lean 4 formal proofs**, **Standalone HTML5**, **Plain JavaScript / HTML (Vanilla ES2022 + CSS + Web Components)**, **React**, **Vue.js 3 (Composition / Options · Pinia)**, **Angular 19 (Standalone · Signals / RxJS)**, **Svelte 5 (Runes · SvelteKit)**, **Solid (SolidJS 1.9)**, **Next.js 15 (App Router · Server Actions)**, **Flutter (Dart 3 · Material 3 & Cupertino)**, **iOS SwiftUI**, **Android Jetpack Compose**, and **.NET WinUI 3 / WPF / WinForms / MAUI / Uno 7 (in both C# and VB.NET)** to **Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic Tk)**, **Delphi / Object Pascal (VCL · FMX · Lazarus)**, **7 Native Terminal UI (TUI) frameworks (`ncurses`, `Ratatui`, `Bubble Tea`, `FTXUI`, `Textual`, `Terminal.Gui` C#/VB.NET, `Ink`)**, **Osprey (LLVM Functional · Effects & WASM)**, **Visual Basic 6.0 (VB6 Classic)**, **FerroUI Rust**, **Qt 6**, **GTK 4**, **macOS AppKit**, **Pure Win32 C/C++**, **X11/Wayland**, **x86-64 Win32 Assembly**, **COBOL**, and **Modern Fortran** — plus native binary **Figma (`.fig`)**, **Sketch (`.sketch`)**, **SVG/PNG/PDF diagrams**, and **Office OpenXML (`.docx`/`.xlsx`/`.pptx`)**.

> [!TIP]
> **One graph, 44 verified outputs (including Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Tcl/Tk, Delphi VCL/FMX/LCL, Plain JS / HTML, Flutter Dart 3, 7 native TUI frameworks, C# & VB.NET, VB6, and Osprey LLVM/WASM):** Edit any state field, action expression, guard, collection, OS/hardware integration, or UI control once — every target updates deterministically through the shared **`CodegenGraphIR`** pipeline and bundles its Lean 4 formal proof (`Spec/<App>.lean`) alongside the generated native source code.

<!-- diagram: export-26-targets-matrix | LeanUI 44-Target Compilation Pipeline — Single SpecGraph → CodegenGraphIR → 7 Platform Categories (including Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Tcl/Tk, Delphi, Plain JS, Flutter & 7 TUI Frameworks) + Companion Runtimes + Formal Proofs -->

---

## How the 44-Target Compilation Pipeline Works

Every built-in exporter is implemented as a first-class **`CodegenPlugin`** registered in `defaultCodegenRegistry` (`@leanui/codegen`):

1. **Canonical IR Extraction (`extractCodegenGraphIR`)**: Normalizes all **234 typed node kinds** into a clean target-agnostic intermediate representation containing typed `StateField`s (`Nat`, `Int`, `Bool`, `String`), `ComputedField`s, `Collection`s, guarded `Action`s with full expression trees (`ActionNode.expr`), formal `Invariant`s, reactive `ViewControl` trees, plus feature descriptors for OS/Hardware, Cross-Framework UX, and specialized domains.
2. **Idiom-Preserving Expression Lowering**: Translates `ActionNode.expr`, `ComputedNode.expr`, `guard`, and `InvariantNode.expr` into each target's native expression syntax (TypeScript/Vue/Angular/Svelte/Solid/Next.js, Tcl `expr { ... }`, Object Pascal / Delphi, Plain JavaScript ES2022, Dart 3, C#, VB.NET, VB6, Rust, Go, Python, Osprey, Swift, Kotlin, Java, C/C++, ActionScript 3, Objective-C, Fortran, COBOL `COMPUTE`, and x86-64 Win32 Assembly) — preserving **`Nat` non-negative clamping (`>= 0`)** and **action guard enforcement** everywhere.
3. **Companion Runtime Injection**: When a graph uses advanced atomic/domain subsystems, OS/hardware/mobile integrations, or cross-framework UX patterns, the registry automatically synthesizes and wires idiomatic companion modules (`LeanUIFeatures.*`, `OsHardwareBridge.*`, `FrameworkUx.*`) into both single-file previews and full project build manifests.
4. **Bundle Packaging & Formal Proof Co-Delivery**: Generates single-file previews, runnable per-target **Project ZIP** archives, multi-screen **Solution ZIP** workspaces, or an **Export All ZIP** containing all selected targets with a machine-readable `manifest.json` and `README.md`.

---

## Complete Directory of All 44 Export Targets

Every target below has its own dedicated, in-depth article with its complete options schema, UI & ViewModel mapping, verified generated code preview (including live VB.NET alongside C# on all **7 VB.NET-capable targets**: Uno 7, WinUI 3, WPF, WinForms, MAUI, Windows Phone, and Terminal.Gui), project layout, companion wiring, CLI commands, and native toolchain build steps.

### 1. Formal Verification (`formal` · 1 Target)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Lean 4 Formal Spec** | `lean` (`lean4`) | Lean 4 (`.lean`) | Single file (`lake` / `standalone`) | [Lean 4 Formal Spec Export →](./target-lean.md) |

### 2. Web & Rich Media (`web` · 9 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Standalone HTML5** | `html` (`html5`) | HTML5 / CSS / JS (`.html`) | Zero-dep single file | [Standalone HTML5 Export →](./target-html.md) |
| **Plain JavaScript / HTML (Vanilla ES2022 + CSS)** | `vanilla_js` (`js`, `javascript`, `vanilla`, `plain_js`, `html_js`, `web_components`) | ES2022 JS / HTML5 / CSS (`.js`) | Single file · Project ZIP · Solution ZIP | [Plain JavaScript / HTML Export →](./target-vanilla-js.md) |
| **React + TypeScript (Vite)** | `react` (`tsx`, `react_tsx`) | TypeScript TSX (`.tsx`) | Single file · Project ZIP · Solution ZIP | [React + TypeScript Export →](./target-react.md) |
| **Vue.js 3 (Composition / Options · Pinia)** | `vue` (`vuejs`, `vue3`, `sfc`, `pinia`) | Vue 3 SFC / TS (`.vue`) | Single file · Project ZIP · Solution ZIP | [Vue.js 3 Export →](./target-vue.md) |
| **Angular 19 (Standalone · Signals / RxJS)** | `angular` (`ng`, `angularjs`, `angular19`) | Angular 19 TS (`.ts`) | Single file · Project ZIP · Solution ZIP | [Angular 19 Export →](./target-angular.md) |
| **Svelte 5 (Runes `$state`/`$derived` · SvelteKit)** | `svelte` (`svelte5`, `sveltekit`, `runes`) | Svelte 5 SFC / TS (`.svelte`) | Single file · Project ZIP · Solution ZIP | [Svelte 5 Export →](./target-svelte.md) |
| **Solid (SolidJS 1.9 Fine-Grained Signals)** | `solid` (`solidjs`, `solid_js`, `solidstart`) | SolidJS TSX (`.tsx`) | Single file · Project ZIP · Solution ZIP | [Solid (SolidJS) Export →](./target-solid.md) |
| **Next.js 15 (App Router · Server Actions)** | `nextjs` (`next`, `next_js`, `next15`, `app_router`) | Next.js 15 TSX / TS (`.tsx`) | Single file · Project ZIP · Solution ZIP | [Next.js 15 Export →](./target-nextjs.md) |
| **Adobe Flash (AS3 / Flex)** | `flash` (`as3`, `actionscript`, `flex`) | ActionScript 3 / MXML (`.as`) | Single file · Project ZIP · Solution ZIP | [Adobe Flash AS3 / Flex Export →](./target-flash.md) |

### 3. Mobile & Cross-Platform (`mobile` · 7 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Flutter (Dart 3 · Material 3 & Cupertino)** | `flutter` (`dart`, `flutter_dart`, `material3`, `cupertino`) | Dart 3.5+ (`.dart`) | Single file · Project ZIP · Solution ZIP | [Flutter (Dart 3) Export →](./target-flutter.md) |
| **React Native (TypeScript / Expo)** | `react_native` (`rn`, `expo`) | TypeScript TSX (`.tsx`) | Single file · Project ZIP · Solution ZIP | [React Native Export →](./target-react-native.md) |
| **Android (Java · Views & XML)** | `android_java` (`android`, `java_android`) | Java 17 + XML (`.java`) | Single file · Project ZIP · Solution ZIP | [Android (Java) Export →](./target-android-java.md) |
| **Android with Kotlin (Jetpack Compose)** | `android_kotlin` (`kotlin`, `compose`, `jetpack_compose`) | Kotlin 2.1 (`.kt`) | Single file · Project ZIP · Solution ZIP | [Android with Kotlin Export →](./target-android-kotlin.md) |
| **iOS (UIKit · Swift / Objective-C)** | `ios_uikit` (`ios`, `uikit`) | Swift / Obj-C (`.swift`) | Single file · Project ZIP · Solution ZIP | [iOS (UIKit) Export →](./target-ios-uikit.md) |
| **iOS & macOS with SwiftUI (Swift 6)** | `swiftui` (`ios_swiftui`, `swift`) | Swift 6 (`.swift`) | Single file · Project ZIP · Solution ZIP | [iOS & macOS with SwiftUI Export →](./target-swiftui.md) |
| **Windows Phone (Silverlight / UWP · C# / VB.NET)** | `windows_phone` (`wp8`, `winphone`, `windowsphone`) | XAML + C# / VB.NET (`.xaml`) | Single file · Project ZIP · Solution ZIP | [Windows Phone Export →](./target-windows-phone.md) |

### 4. .NET Ecosystem (`dotnet` · 5 Targets · Full C# & VB.NET)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Uno Platform 7 (Reactor / MVVM + XAML · C# / VB.NET)** | `uno_reactor` (`uno`) | C# / VB.NET / XAML (`.cs`/`.vb`) | Single file · Project ZIP · Solution ZIP | [Uno Platform 7 Export →](./target-uno-reactor.md) |
| **WinUI 3 (Windows App SDK · C# / VB.NET)** | `winui` (`winui3`) | XAML + C# / VB.NET (`.xaml`) | Single file · Project ZIP · Solution ZIP | [WinUI 3 Export →](./target-winui.md) |
| **WPF (.NET Desktop XAML · C# / VB.NET)** | `wpf` | XAML + C# / VB.NET (`.xaml`) | Single file · Project ZIP · Solution ZIP | [WPF (.NET Desktop) Export →](./target-wpf.md) |
| **Windows Forms (.NET · C# / VB.NET)** | `winforms` (`vbnet`, `vb_net`) | C# / VB.NET (`.cs`/`.vb`) | Single file · Project ZIP · Solution ZIP | [Windows Forms (.NET) Export →](./target-winforms.md) |
| **.NET MAUI (Cross-Platform · C# / VB.NET)** | `maui` | XAML + C# / VB.NET (`.xaml`) | Single file · Project ZIP · Solution ZIP | [.NET MAUI Export →](./target-maui.md) |

### 5. Native OS & Desktop (`native` · 12 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **FerroUI (Rust — rsx! / Builder / XAML)** | `ferroui` (`ferro`, `rust`) | Rust (`.rs`) | Single file · Project ZIP · Solution ZIP | [FerroUI (Rust) Export →](./target-ferroui.md) |
| **Osprey (LLVM Functional · Effects & WASM)** | `osprey` (`osp`, `ospreylang`, `ospml`) | Osprey (`.osp`/`.ospml`/`.py`) | Single file · Project ZIP · Solution ZIP | [Osprey (LLVM) Export →](./target-osprey.md) |
| **Win32 API (Pure C / C++)** | `win32` (`win32_api`) | C++17 / C11 (`.cpp`) | Single file · Project ZIP · Solution ZIP | [Win32 API (Pure C/C++) Export →](./target-win32.md) |
| **MFC (Microsoft Foundation Classes)** | `mfc` | C++17/20 + `.rc` (`.cpp`) | Single file · Project ZIP · Solution ZIP | [MFC (C++) Export →](./target-mfc.md) |
| **Visual Basic 6.0 (VB6 Classic)** | `vb6` (`visual_basic_6`, `vbclassic`, `classic_vb`) | VB6 (`.frm`/`.cls`/`.bas`/`.vbp`) | Single file · Project ZIP · Solution ZIP | [Visual Basic 6.0 (VB6) Export →](./target-vb6.md) |
| **Delphi / Object Pascal (VCL · FMX · Lazarus)** | `delphi` (`pascal`, `object_pascal`, `vcl`, `fmx`, `firemonkey`, `lazarus`, `fpc`) | Object Pascal (`.pas`/`.dfm`/`.fmx`/`.lfm`) | Single file · Project ZIP · Solution ZIP | [Delphi / Object Pascal Export →](./target-delphi.md) |
| **macOS AppKit (Native Cocoa)** | `appkit` (`macos`, `cocoa`, `macos_appkit`) | Swift / Obj-C (`.swift`) | Single file · Project ZIP · Solution ZIP | [macOS AppKit Export →](./target-appkit.md) |
| **Qt 6 (C++20 / QML & Widgets)** | `qt` (`qt6`, `qml`) | QML + C++20 (`.qml`) | Single file · Project ZIP · Solution ZIP | [Qt 6 Export →](./target-qt.md) |
| **GTK 4 (Linux GNOME · gtkmm4 / C)** | `gtk` (`gtk4`, `gtkmm`) | C++20 / C + `.ui`/`.blp` (`.cpp`) | Single file · Project ZIP · Solution ZIP | [GTK 4 Export →](./target-gtk.md) |
| **Linux Native (X11/Motif & Wayland)** | `x11_motif` (`x11`, `motif`, `wayland`, `linux`) | Pure C11 (`.c`) | Single file · Project ZIP · Solution ZIP | [Linux Native (X11/Wayland) Export →](./target-x11-motif.md) |
| **FLTK 1.4 (Cross-Platform Native C++)** | `fltk` | C++17 (`.cpp`) | Single file · Project ZIP · Solution ZIP | [FLTK 1.4 Export →](./target-fltk.md) |
| **Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic Tk)** | `tcltk` (`tcl`, `tk`, `wish`, `ttk`, `tcl_tk`) | Tcl/Tk (`.tcl`) | Single file · Project ZIP · Solution ZIP | [Tcl/Tk (Tk 8.6/9.0) Export →](./target-tcltk.md) |

### 6. Terminal UI / TUI (`tui` · 7 Native Frameworks)

> See the dedicated **[Terminal UI (TUI) Export Chapter →](./05-terminal-ui-tui-export.md)** for a full architectural comparison, keyboard-first UX model, SSH/headless deployment, and real `clang -lncurses` / `python3 -m py_compile` verification details.

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **ncurses (C / C++ POSIX TUI)** | `ncurses` (`curses`, `pdcurses`, `ncursesw`) | C11 / C++17 (`.c`/`.cpp`) | Single file · Project ZIP · Solution ZIP | [ncurses (C/C++) Export →](./target-ncurses.md) |
| **Ratatui (Rust · Crossterm / Termion)** | `ratatui` (`rust_tui`, `tui_rs`, `crossterm`) | Rust 2021 (`.rs`) | Single file · Project ZIP · Solution ZIP | [Ratatui (Rust) Export →](./target-ratatui.md) |
| **Bubble Tea (Go · Elm TUI + Lip Gloss)** | `bubbletea` (`go_tui`, `charm`, `golang_tui`) | Go 1.22+ (`.go`) | Single file · Project ZIP · Solution ZIP | [Bubble Tea (Go) Export →](./target-bubbletea.md) |
| **FTXUI (Modern C++20 Functional TUI)** | `ftxui` (`cpp_tui`, `ftx`) | C++20 (`.cpp`) | Single file · Project ZIP · Solution ZIP | [FTXUI (C++20) Export →](./target-ftxui.md) |
| **Textual (Python · Rich Reactive + `.tcss`)** | `textual` (`python_tui`, `rich_tui`, `py_tui`) | Python 3.10+ (`.py`/`.tcss`) | Single file · Project ZIP · Solution ZIP | [Textual (Python) Export →](./target-textual.md) |
| **Terminal.Gui (.NET · C# / VB.NET TUI)** | `terminal_gui` (`gui_cs`, `dotnet_tui`, `csharp_tui`) | C# / VB.NET (`.cs`/`.vb`) | Single file · Project ZIP · Solution ZIP | [Terminal.Gui (.NET) Export →](./target-terminal-gui.md) |
| **Ink (React + TypeScript · Node / Bun TUI)** | `ink` (`react_tui`, `node_tui`, `ink_tui`) | TypeScript TSX (`.tsx`) | Single file · Project ZIP · Solution ZIP | [Ink (React + TS) Export →](./target-ink.md) |

### 7. Systems, Mainframe & Assembly (`systems` · 3 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Win32 Assembly (x86-64 MASM / NASM / FASM)** | `win32_asm` (`asm`, `masm`, `nasm`, `assembly`) | x86-64 ASM (`.asm`) | Single file · Project ZIP · Solution ZIP | [Win32 Assembly Export →](./target-win32-asm.md) |
| **COBOL (GnuCOBOL / Enterprise)** | `cobol` (`gnucobol`, `cob`) | ISO COBOL 2014 (`.cob`) | Single file · Project ZIP · Solution ZIP | [COBOL Export →](./target-cobol.md) |
| **Fortran (Modern Fortran / gtk-fortran)** | `fortran` (`f90`, `f2018`) | Fortran 2018/2023 (`.f90`) | Single file · Project ZIP · Solution ZIP | [Fortran Export →](./target-fortran.md) |

---

## Export Workflows & Deep-Dive Chapter Articles

| Guide | What You Will Learn |
| :--- | :--- |
| **[01 · Multi-Output Split Panels, Export Wizard & Export All](./01-export-wizard-and-multi-output.md)** | Open multiple live code tabs side-by-side in split document panes, configure per-target options in the Export Wizard, and download one-click Export All ZIP archives. |
| **[02 · CLI Export, CI/CD Pipelines & MCP Export Tools](./02-cli-and-automation-export.md)** | Automate all 44 targets via `@leanui/cli`, pass `--target-opt` overrides, build GitHub Actions release pipelines, and invoke MCP export tools from AI agents. |
| **[03 · Figma (.fig), Sketch (.sketch), Diagrams & Office Export](./03-design-and-diagram-export.md)** | Native binary read/write Figma `.fig` & Sketch `.sketch` codecs, Figma Plugins, W3C DTCG tokens, SVG/PNG/PDF diagrams, and Office OpenXML (`.docx`, `.xlsx`, `.pptx`). |
| **[04 · Companion Runtimes, OS/Hardware & UX Feature Parity](./04-companion-runtimes-and-feature-parity.md)** | How `LeanUIFeatures.*`, `OsHardwareBridge.*`, and `FrameworkUx.*` compile across all 44 targets (including Modern Web, Delphi, Tcl/Tk, Flutter, Go, Python & TUI companions) with language-aware merging and real compiler verification. |
| **[05 · Terminal UI (TUI) Export — All 7 Native Frameworks](./05-terminal-ui-tui-export.md)** | Complete guide to exporting verified keyboard-first terminal UIs to `ncurses`, `Ratatui`, `Bubble Tea`, `FTXUI`, `Textual`, `Terminal.Gui` (C# & VB.NET), and `Ink`. |
| **[Full 234-Node & 44-Target Feature Parity Reference](../guide-full-node-and-26-target-codegen.md)** | Deep technical audit of Tier-0 atomic primitives, domain subsystems, and deterministic runtime coverage across every target. |
| **[OS Integration, Hardware & Mobile Capabilities Guide](../guide-os-integration-hardware-and-mobile.md)** | Clipboard, native pickers, windowing, hardware sensors/BLE/USB/MIDI/gamepad, and mobile touch/haptics/safe-area APIs. |
| **[Cross-Framework UI Capabilities Guide](../guide-cross-framework-ui-capabilities.md)** | Responsive layouts, command palettes, undo/redo, focus management, virtual lists, and a11y patterns synthesized across every target. |

---

## Export Modes at a Glance

| Mode | Best For | Produced Artifacts | Supported Targets |
| :--- | :--- | :--- | :--- |
| **Single-File Preview / Download** | Inspecting live code, copying snippets, single-file embeds | 1 self-contained source file (`CartCalculator.vue`, `cart-calculator.component.ts`, `CartCalculator.svelte`, `CartCalculator.tsx`, `CartCalculatorClient.tsx`, `main.tcl`, `uMainForm.pas`, etc.) | All **44 / 44** targets |
| **Target Project ZIP** | Opening directly in Vite (Vue/Svelte/Solid/React), Angular CLI, Next.js, `wish`/`tclsh`, Delphi RAD Studio, Flutter, Xcode, Android Studio, Visual Studio, Cargo, Go, or fpm | Complete buildable project tree + build manifest + companion runtimes + `Spec/<App>.lean` | **42 / 44** targets (all except single-file `lean` & `html`) |
| **Multi-Screen Solution ZIP** | Shipping multi-module / multi-page enterprise apps with shared ViewModels & workflows | Multi-screen project scaffold with navigation router + per-screen views + shared contracts | **42 / 44** targets |
| **Export All ZIP** | Multi-platform releases, cross-stack benchmarking, design-to-code handoff | `manifest.json` + `README.md` + dedicated folder per chosen target (up to all 44 at once, each bundling its own `Spec/<App>.lean`) | All **44 / 44** targets simultaneously |
| **Design / Diagram / Office Export** | Design tool handoff, architectural reviews, executive reports | `.fig`, `.sketch`, `.figma.json`, W3C DTCG JSON, `.svg`, `.png`, `.pdf`, `.docx`, `.xlsx`, `.pptx` | Universal (all graphs & Solutions) |

---

## Real Compiler Verification Guarantee

LeanUI's test suite (`packages/codegen/test/all-targets-functional.test.mjs`, `packages/codegen/test/web-frameworks-targets.test.mjs`, `packages/codegen/test/tcltk-target.test.mjs`, `packages/codegen/test/delphi-target.test.mjs`, `packages/codegen/test/vanilla-js-target.test.mjs`, `packages/codegen/test/tui-targets.test.mjs`, and `packages/codegen/test/vbnet-and-vb6.test.mjs`) does not stop at string assertions — it validates **all 44 targets** across all **50 presets (2,200 compilations)** against structural completeness, expression lowering, invariant clamping, and **real host compilers, interpreters & XML validators** wherever present on the build machine:

- **Modern Web (Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Plain JS & HTML5)**: Real `node --test tests/store.test.mjs` execution across all 5 modern web frameworks + live Node.js TypeScript execution of generated pure stores, Next.js `'use server'` Server Actions (`executeVerified*Action`), and all 3 TypeScript companion modules (`leanuiFeatures.ts`, `osHardwareBridge.ts`, `frameworkUx.ts`)!
- **Tcl/Tk (`tclsh`)**: Real `tclsh tests/store_test.tcl` execution verifying live store dispatch, `Nat` floor clamping, invariants, and all 3 Tcl companion scripts (`lib/leanui_features.tcl`, `lib/os_hardware_bridge.tcl`, `lib/framework_ux.tcl`)!

- **Native C / C++ / ncurses / Obj-C**: `clang -std=c11 -lncurses`, `clang++ -std=c++17 -lncurses`, `g++` (real executable compilation for ncurses C11 & C++17, Win32 C/C++, Qt 6, GTK 4, FLTK, X11/Wayland, AppKit/UIKit)
- **Python & Web/Node TypeScript**: `python3 -m py_compile` (Textual `app.py` + all 3 Python companions) and Node JS / TypeScript syntax checks (HTML5, React TSX, React Native, Ink)
- **Apple Swift, Java & Kotlin**: `swiftc -parse` / `swiftc -typecheck` (SwiftUI, UIKit, AppKit) and `javac` / `kotlinc` (Android Java, Android Kotlin)
- **Rust & .NET (C# & VB.NET)**: `cargo check` / `rustc` (FerroUI, Ratatui) and `dotnet build` / `dotnet run` (WinUI 3, WPF, WinForms, MAUI, Uno Platform 7, Terminal.Gui — both C# & `Option Strict On` VB.NET!)
- **Systems & Formal**: `cobc` (GnuCOBOL), `gfortran` (Modern Fortran), `nasm` (x86-64 Win32 ASM), and `lake` / browser Lean 4 WASM (`.lean`)
