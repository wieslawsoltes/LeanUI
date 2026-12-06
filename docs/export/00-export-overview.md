# Export & 28-Target CodeGen Overview

**LeanUI** compiles a single, formally verified visual **`SpecGraph`** (or multi-screen **`LeanUISolution`**) into **28 native target stacks across 6 platform categories** — from **Lean 4 formal proofs**, **HTML5/React**, **iOS SwiftUI**, **Android Jetpack Compose**, and **.NET WinUI 3 / WPF / WinForms / MAUI / Uno 7 (in both C# and VB.NET)** all the way to **Osprey (LLVM Functional · Effects & WASM)**, **Visual Basic 6.0 (VB6 Classic)**, **FerroUI Rust**, **Qt 6**, **GTK 4**, **macOS AppKit**, **Pure Win32 C/C++**, **X11/Wayland**, **x86-64 Win32 Assembly**, **COBOL**, and **Modern Fortran** — plus native binary **Figma (`.fig`)**, **Sketch (`.sketch`)**, **SVG/PNG/PDF diagrams**, and **Office OpenXML (`.docx`/`.xlsx`/`.pptx`)**.

> [!TIP]
> **One graph, 28 verified outputs (including C# & VB.NET, VB6, and Osprey LLVM/WASM):** Edit any state field, action expression, guard, collection, OS/hardware integration, or UI control once — every target updates deterministically through the shared **`CodegenGraphIR`** pipeline and bundles its Lean 4 formal proof (`Spec/<App>.lean`) alongside the generated native source code.

<!-- diagram: export-26-targets-matrix | LeanUI 28-Target Compilation Pipeline — Single SpecGraph → CodegenGraphIR → 6 Platform Categories (C#, VB.NET, VB6, Osprey & Native) + Companion Runtimes + Formal Proofs -->

---

## How the 26-Target Compilation Pipeline Works

Every built-in exporter is implemented as a first-class **`CodegenPlugin`** registered in `defaultCodegenRegistry` (`@leanui/codegen`):

1. **Canonical IR Extraction (`extractCodegenGraphIR`)**: Normalizes all **234 typed node kinds** into a clean target-agnostic intermediate representation containing typed `StateField`s (`Nat`, `Int`, `Bool`, `String`), `ComputedField`s, `Collection`s, guarded `Action`s with full expression trees (`ActionNode.expr`), formal `Invariant`s, reactive `ViewControl` trees, plus feature descriptors for OS/Hardware, Cross-Framework UX, and specialized domains.
2. **Idiom-Preserving Expression Lowering**: Translates `ActionNode.expr`, `ComputedNode.expr`, `guard`, and `InvariantNode.expr` into each target's native expression syntax (JavaScript/TypeScript, C#, Rust, Swift, Kotlin, Java, C/C++, ActionScript 3, Objective-C, Fortran, COBOL `COMPUTE`, and x86-64 Win32 Assembly) — preserving **`Nat` non-negative clamping (`>= 0`)** and **action guard enforcement** everywhere.
3. **Companion Runtime Injection**: When a graph uses advanced atomic/domain subsystems, OS/hardware/mobile integrations, or cross-framework UX patterns, the registry automatically synthesizes and wires idiomatic companion modules (`LeanUIFeatures.*`, `OsHardwareBridge.*`, `FrameworkUx.*`) into both single-file previews and full project build manifests.
4. **Bundle Packaging & Formal Proof Co-Delivery**: Generates single-file previews, runnable per-target **Project ZIP** archives, multi-screen **Solution ZIP** workspaces, or an **Export All ZIP** containing all selected targets with a machine-readable `manifest.json` and `README.md`.

---

## Complete Directory of All 28 Export Targets

Every target below has its own dedicated, in-depth article with its complete options schema, UI & ViewModel mapping, verified generated code preview (including live VB.NET alongside C# on all 6 .NET targets), project layout, companion wiring, CLI commands, and native toolchain build steps.

### 1. Formal Verification (`formal` · 1 Target)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Lean 4 Formal Spec** | `lean` (`lean4`) | Lean 4 (`.lean`) | Single file (`lake` / `standalone`) | [Lean 4 Formal Spec Export →](./target-lean.md) |

### 2. Web & Rich Media (`web` · 3 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Standalone HTML5** | `html` (`html5`) | HTML5 / CSS / JS (`.html`) | Zero-dep single file | [Standalone HTML5 Export →](./target-html.md) |
| **React + TypeScript (Vite)** | `react` (`tsx`, `react_tsx`) | TypeScript TSX (`.tsx`) | Single file · Project ZIP · Solution ZIP | [React + TypeScript Export →](./target-react.md) |
| **Adobe Flash (AS3 / Flex)** | `flash` (`as3`, `actionscript`, `flex`) | ActionScript 3 / MXML (`.as`) | Single file · Project ZIP · Solution ZIP | [Adobe Flash AS3 / Flex Export →](./target-flash.md) |

### 3. Mobile Platforms (`mobile` · 6 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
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

### 5. Native OS & Desktop (`native` · 10 Targets)

| Target | ID & Aliases | Language | Output Modes | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- |
| **FerroUI (Rust — rsx! / Builder / XAML)** | `ferroui` (`ferro`, `rust`) | Rust (`.rs`) | Single file · Project ZIP · Solution ZIP | [FerroUI (Rust) Export →](./target-ferroui.md) |
| **Osprey (LLVM Functional · Effects & WASM)** | `osprey` (`osp`, `ospreylang`, `ospml`) | Osprey (`.osp`/`.ospml`/`.py`) | Single file · Project ZIP · Solution ZIP | [Osprey (LLVM) Export →](./target-osprey.md) |
| **Win32 API (Pure C / C++)** | `win32` (`win32_api`) | C++17 / C11 (`.cpp`) | Single file · Project ZIP · Solution ZIP | [Win32 API (Pure C/C++) Export →](./target-win32.md) |
| **MFC (Microsoft Foundation Classes)** | `mfc` | C++17/20 + `.rc` (`.cpp`) | Single file · Project ZIP · Solution ZIP | [MFC (C++) Export →](./target-mfc.md) |
| **Visual Basic 6.0 (VB6 Classic)** | `vb6` (`visual_basic_6`, `vbclassic`, `classic_vb`) | VB6 (`.frm`/`.cls`/`.bas`/`.vbp`) | Single file · Project ZIP · Solution ZIP | [Visual Basic 6.0 (VB6) Export →](./target-vb6.md) |
| **macOS AppKit (Native Cocoa)** | `appkit` (`macos`, `cocoa`, `macos_appkit`) | Swift / Obj-C (`.swift`) | Single file · Project ZIP · Solution ZIP | [macOS AppKit Export →](./target-appkit.md) |
| **Qt 6 (C++20 / QML & Widgets)** | `qt` (`qt6`, `qml`) | QML + C++20 (`.qml`) | Single file · Project ZIP · Solution ZIP | [Qt 6 Export →](./target-qt.md) |
| **GTK 4 (Linux GNOME · gtkmm4 / C)** | `gtk` (`gtk4`, `gtkmm`) | C++20 / C + `.ui`/`.blp` (`.cpp`) | Single file · Project ZIP · Solution ZIP | [GTK 4 Export →](./target-gtk.md) |
| **Linux Native (X11/Motif & Wayland)** | `x11_motif` (`x11`, `motif`, `wayland`, `linux`) | Pure C11 (`.c`) | Single file · Project ZIP · Solution ZIP | [Linux Native (X11/Wayland) Export →](./target-x11-motif.md) |
| **FLTK 1.4 (Cross-Platform Native C++)** | `fltk` | C++17 (`.cpp`) | Single file · Project ZIP · Solution ZIP | [FLTK 1.4 Export →](./target-fltk.md) |

### 6. Systems, Mainframe & Assembly (`systems` · 3 Targets)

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
| **[02 · CLI Export, CI/CD Pipelines & MCP Export Tools](./02-cli-and-automation-export.md)** | Automate all 26 targets via `@leanui/cli`, pass `--target-opt` overrides, build GitHub Actions release pipelines, and invoke MCP export tools from AI agents. |
| **[03 · Figma (.fig), Sketch (.sketch), Diagrams & Office Export](./03-design-and-diagram-export.md)** | Native binary read/write Figma `.fig` & Sketch `.sketch` codecs, Figma Plugins, W3C DTCG tokens, SVG/PNG/PDF diagrams, and Office OpenXML (`.docx`, `.xlsx`, `.pptx`). |
| **[04 · Companion Runtimes, OS/Hardware & UX Feature Parity](./04-companion-runtimes-and-feature-parity.md)** | How `LeanUIFeatures.*`, `OsHardwareBridge.*`, and `FrameworkUx.*` compile across all 26 targets with language-aware merging and real compiler verification. |
| **[Full 234-Node & 26-Target Feature Parity Reference](../guide-full-node-and-26-target-codegen.md)** | Deep technical audit of Tier-0 atomic primitives, domain subsystems, and deterministic runtime coverage across every target. |
| **[OS Integration, Hardware & Mobile Capabilities Guide](../guide-os-integration-hardware-and-mobile.md)** | Clipboard, native pickers, windowing, hardware sensors/BLE/USB/MIDI/gamepad, and mobile touch/haptics/safe-area APIs. |
| **[Cross-Framework UI Capabilities Guide](../guide-cross-framework-ui-capabilities.md)** | Responsive layouts, command palettes, undo/redo, focus management, virtual lists, and a11y patterns synthesized across every target. |

---

## Export Modes at a Glance

| Mode | Best For | Produced Artifacts | Supported Targets |
| :--- | :--- | :--- | :--- |
| **Single-File Preview / Download** | Inspecting live code, copying snippets, single-file embeds | 1 self-contained source file (`CartCalculator.swift`, `CartCalculator.html`, etc.) | All **26 / 26** targets |
| **Target Project ZIP** | Opening directly in Xcode, Android Studio, Visual Studio, CLion, Cargo, Vite, or fpm | Complete buildable project tree + build manifest + companion runtimes + `Spec/<App>.lean` | **24 / 26** targets (all except single-file `lean` & `html`) |
| **Multi-Screen Solution ZIP** | Shipping multi-module / multi-page enterprise apps with shared ViewModels & workflows | Multi-screen project scaffold with navigation router + per-screen views + shared contracts | **24 / 26** targets |
| **Export All ZIP** | Multi-platform releases, cross-stack benchmarking, design-to-code handoff | `manifest.json` + `README.md` + `specs/` + dedicated folder per chosen target (up to all 26 at once) | All **26 / 26** targets simultaneously |
| **Design / Diagram / Office Export** | Design tool handoff, architectural reviews, executive reports | `.fig`, `.sketch`, `.figma.json`, W3C DTCG JSON, `.svg`, `.png`, `.pdf`, `.docx`, `.xlsx`, `.pptx` | Universal (all graphs & Solutions) |

---

## Real Compiler Verification Guarantee

LeanUI's test suite (`packages/codegen/src/real-compilers.test.ts` and `packages/codegen/src/all-targets-compile.test.ts`) does not stop at string assertions — it validates **all 26 targets** against structural completeness, expression lowering, invariant clamping, and **real host compilers** wherever present on the build machine:

- **Native C / C++ / Obj-C**: `clang`, `clang++`, `g++` (syntax & full compilation checks for Win32 C/C++, Qt 6, GTK 4, FLTK, X11/Wayland, AppKit/UIKit Obj-C)
- **Apple Swift**: `swiftc -parse` / `swiftc -typecheck` (SwiftUI, UIKit Swift, macOS AppKit Swift)
- **Java & Kotlin**: `javac` / `kotlinc` (Android Java, Android Kotlin)
- **Web & Mobile TypeScript**: `tsc --noEmit` & Node JS syntax parser (HTML5 inline JS, React TSX, React Native TSX)
- **Rust & .NET**: `cargo check` / `rustc` (FerroUI) and `dotnet build` (WinUI 3, WPF, WinForms, MAUI, Uno Platform 7)
- **Systems & Formal**: `cobc` (GnuCOBOL), `gfortran` (Modern Fortran), `nasm` (x86-64 Win32 ASM), and `lake` / browser Lean 4 WASM (`.lean`)
