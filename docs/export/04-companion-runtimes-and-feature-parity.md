# Companion Runtimes, OS/Hardware & Cross-Framework UX Parity

A real application is more than counters and buttons — it talks to the **operating system**, **hardware peripherals**, **mobile touch & haptics**, **responsive UX patterns**, and **domain engines** (math/physics, 2D/3D graphics, DSP, schemas, shaders, reporting). LeanUI delivers full parity across **all 44 codegen targets** (including **Vue 3**, **Angular 19**, **Svelte 5**, **Solid**, **Next.js 15**, **Tcl/Tk**, **Delphi VCL/FMX/LCL**, **Plain JavaScript / HTML**, **Flutter Dart 3**, and all **7 Terminal UI frameworks**) through three automatically synthesized, language-idiomatic companion runtimes.

<!-- diagram: export-companion-parity | LeanUI Companion Runtime Injection — LeanUIFeatures, OsHardwareBridge & FrameworkUx Across All 44 Targets -->

---

## 1. The Three Companion Runtime Families

Whenever your `SpecGraph` contains nodes from any of these capability families, `@leanui/codegen` automatically generates the corresponding native companion module in the target's language and wires it into both the **single-file output** and the **project build manifest**:

| Companion Module | Triggered By | What It Emits |
| :--- | :--- | :--- |
| **`LeanUIFeatures.*`** | Any of LeanUI's 234 node families beyond basic state/UI (DI/ORM, Custom DB Schemas, Atomic Math & Physics, 2D/3D Canvas, Rich Docs, Audio/Video DSP, Office Ribbon, Reporting/Forms/OpenXML, DCS/SCADA/HMI, WGSL Shaders, Matrix/ODE GPU, Vector Design). | Strongly-typed native runtime registry, evaluated atomic formula outputs, active domain manifests, and callable feature hooks tailored to the target language. |
| **`OsHardwareBridge.*`** | Any OS, hardware, or mobile node (`os_clipboard`, `os_file_picker`, `os_window`, `os_tray`, `os_notification`, `hw_camera`, `hw_biometrics`, `hw_bluetooth`, `hw_usb_serial`, `hw_sensors`, `hw_gamepad`, `mobile_haptics`, `mobile_safe_area`, `mobile_touch_gesture`, `mobile_share`, `mobile_deep_link`, etc.). | Real platform API bindings: Win32 `OpenClipboard`/`GetOpenFileNameW`, macOS/iOS `UIPasteboard`/`NSPasteboard`/`LAContext`/`UIImpactFeedbackGenerator`, Android `ClipboardManager`/`BiometricPrompt`/`VibrationEffect`, Linux `wl-copy`/`xclip`/D-Bus/evdev, Web Clipboard/WebBluetooth/WebHID/Gamepad APIs, plus POSIX/Win64 stubs for COBOL/Fortran/ASM. |
| **`FrameworkUx.*`** | Any cross-framework UX pattern (`ux_breakpoint`, `ux_command_palette`, `ux_undo_redo`, `ux_toast`, `ux_dialog`, `ux_drawer`, `ux_focus_trap`, `ux_virtual_list`, `ux_shortcut`, `ux_a11y_theme`, etc.). | Native undo/redo command stacks, responsive breakpoint classifiers, command palette search dispatchers, keyboard shortcut maps, focus-trap/a11y controllers, and toast/sheet state managers. |

---

## 2. Exact Companion Filenames Across All 44 Targets

Every target emits companion files following its ecosystem's exact naming, directory, and build-manifest conventions:

| Target Family | Targets | `LeanUIFeatures` File | `OsHardwareBridge` File | `FrameworkUx` File | Build Manifest Auto-Wiring |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Modern Web Frameworks (TS)** | `vue`, `angular`, `svelte`, `solid`, `nextjs` | `src/leanuiFeatures.ts` / `src/app/leanui-features.ts` / `src/lib/leanuiFeatures.ts` / `lib/leanuiFeatures.ts` | `src/osHardwareBridge.ts` / `src/app/os-hardware-bridge.ts` / `src/lib/osHardwareBridge.ts` / `lib/osHardwareBridge.ts` | `src/frameworkUx.ts` / `src/app/framework-ux.ts` / `src/lib/frameworkUx.ts` / `lib/frameworkUx.ts` | Auto re-exported in `src/main.ts` / `src/App.tsx` / `lib/store.ts`; SFC-aware injection before `</script>` for `.vue` & `.svelte`; verified in Node TypeScript runtime |
| **Tcl/Tk (Tcl 8.5+ / Tk)** | `tcltk` | `lib/leanui_features.tcl` | `lib/os_hardware_bridge.tcl` | `lib/framework_ux.tcl` | Auto-`source`d in `main.tcl` (`::LeanUI::*` namespaces, `clipboard`/`tk_getOpenFile`), verified in real `tclsh` |
| **Delphi / Object Pascal** | `delphi` | `src/uLeanUIFeatures.pas` | `src/uOsHardwareBridge.pas` | `src/uFrameworkUx.pas` | Auto-wired into `.dpr`/`.lpr` `uses` clause and `.dproj` `<DCCReference>` items (`Vcl.Clipbrd` / `FMX.Platform`) |
| **Plain JavaScript (ES2022 / IIFE)** | `vanilla_js` | `js/leanui-features.js` | `js/os-hardware-bridge.js` | `js/framework-ux.js` | Re-exported in `js/app.js` (ESM) or `<script defer>` in `index.html` (IIFE); verified with `node --check` |
| **Flutter (Dart 3)** | `flutter` | `lib/leanui_features.dart` | `lib/os_hardware_bridge.dart` | `lib/framework_ux.dart` | Auto-exported in `lib/main.dart` (`Clipboard`, `HapticFeedback`, `MethodChannel`, `SpringDescription`) |
| **TypeScript / Web & TUI** | `react`, `react_native`, `ink` | `src/leanuiFeatures.ts` | `src/osHardwareBridge.ts` | `src/frameworkUx.ts` | Imported directly by TS/Vite/Expo/tsx/Bun (`ink` emits Node.js OSC-52 TUI bridge) |
| **HTML5 / Lean 4** | `html`, `lean` | Inline `<script>` / Lean `namespace` | Inline `<script>` / Lean `structure` | Inline `<script>` / Lean `structure` | Self-contained single file |
| **ActionScript 3** | `flash` | `src/<App>Features.as` | `src/<App>OsHardwareBridge.as` | `src/<App>FrameworkUx.as` | `src/` classpath in `build.sh` (`mxmlc`) |
| **.NET (C# & VB.NET)** | `uno_reactor` (`<App>/`), `winui`, `wpf`, `winforms`, `maui`, `windows_phone`, `terminal_gui` | `LeanUIFeatures.cs` / `.vb` | `OsHardwareBridge.cs` / `.vb` | `FrameworkUx.cs` / `.vb` | Auto-included by SDK-style `.csproj` / `.vbproj` + `using`/`Imports` wired (`terminal_gui` uses cross-platform .NET Console OSC-52 bridge) |
| **Visual Basic 6.0** | `vb6` | `modLeanUIFeatures.bas` | `modOsHardware.bas` | `modFrameworkUx.bas` | Auto-registered as `Module=mod...; mod....bas` in `<App>.vbp` |
| **Osprey (LLVM)** | `osprey` | `src/leanui_features.osp` | `src/os_hardware_bridge.osp` | `src/framework_ux.osp` | Checked `effect OsHardware` / `effect FrameworkUx` wired in `src/` & `osprey.toml` |
| **Swift / Apple** | `swiftui`, `ios_uikit`, `appkit` | `Sources/LeanUIFeatures.swift` (`.h` Obj-C) | `Sources/OsHardwareBridge.swift` (`.h` Obj-C) | `Sources/FrameworkUx.swift` (`.h` Obj-C) | Auto-compiled by `Package.swift` target |
| **Android Java / Kotlin** | `android_java`, `android_kotlin` | `app/src/main/java/<pkg>/<App>Features.{java,kt}` | `app/src/main/java/<pkg>/<App>OsHardwareBridge.{java,kt}` | `app/src/main/java/<pkg>/<App>FrameworkUx.{java,kt}` | Auto-compiled by Gradle `app/src/main` |
| **Rust (GUI & TUI)** | `ferroui`, `ratatui` | `src/leanui_features.rs` | `src/os_hardware_bridge.rs` | `src/framework_ux.rs` | Declared `mod ...;` in `src/main.rs` & `Cargo.toml` |
| **Go (Bubble Tea TUI)** | `bubbletea` | `leanui_features.go` | `os_hardware_bridge.go` | `framework_ux.go` | Compiled automatically in `package main` (`go.mod`) |
| **Python (Textual TUI)** | `textual` | `leanui_features.py` | `os_hardware_bridge.py` | `framework_ux.py` | Verified with `python3 -m py_compile` alongside `app.py` (injected after `from __future__ import annotations`) |
| **C++ Native & FTXUI** | `win32`, `mfc`, `qt`, `gtk`, `fltk`, `ftxui` | `src/leanui_features.hpp` | `src/os_hardware_bridge.hpp` | `src/framework_ux.hpp` | Include dir wired in `CMakeLists.txt` / `meson.build` / `build.bat` (`ftxui` uses POSIX OSC-52 C++ bridge) |
| **Pure C & ncurses** | `x11_motif`, `ncurses`, `win32 (c)`, `gtk (gtk4_c)` | `src/leanui_features.h` | `src/os_hardware_bridge.h` | `src/framework_ux.h` | Include path wired in `Makefile` / `CMakeLists.txt` / `meson.build` (`ncurses` uses POSIX OSC-52 C bridge) |
| **Win32 Assembly** | `win32_asm` | `src/leanui_features.asm` | `src/os_hardware_bridge.asm` | `src/framework_ux.asm` | Assembled & linked in `build.bat` / included safely before `END` |
| **COBOL** | `cobol` | `src/LEANFEAT.cpy` | `src/OSHWBRDG.cpy` | `src/FRMWKUX.cpy` | Copybook search path `-I src` wired in `Makefile` |
| **Fortran** | `fortran` | `src/leanui_features.f90` | `src/os_hardware_bridge.f90` | `src/framework_ux.f90` | Auto-discovered by `fpm.toml` & listed in `CMakeLists.txt` |

---

## 3. Language-Aware Single-File Merging

When viewing or downloading a **single-file** preview for any target, naively concatenating companion code at the end of a source file would break strict compilers (for example, code after `END` in MASM, a second `MODULE` after `PROGRAM` in Fortran, duplicate `IDENTIFICATION DIVISION` in COBOL, or code after `</html>` in HTML).

LeanUI solves this with **`mergeSingleFileCompanion`** in `@leanui/codegen-common`:

- **HTML (`html`)**: Injects companion `<script>` blocks right before `</body>`.
- **XAML (`winui`, `wpf`, `maui`, `windows_phone`)**: Places companion metadata cleanly inside XML comments when viewing `.xaml`, and emits full compiled C# / VB.NET companion classes in `ViewModel` and `All Combined` views.
- **Win32 Assembly (`win32_asm`)**: Inserts companion `.data`/`.code` symbols cleanly **before** the terminal `END` directive (MASM) or at safe section boundaries (NASM/FASM).
- **Fortran (`fortran`)**: Emits companion `MODULE` definitions cleanly **before** `PROGRAM` (or appends `MODULE` cleanly outside `END PROGRAM`) so `gfortran` compiles the single `.f90` file directly with zero errors.
- **COBOL (`cobol`)**: Embeds companion copybook definitions in `WORKING-STORAGE` (before `SCREEN SECTION.` / `PROCEDURE DIVISION.`) without emitting illegal duplicate `IDENTIFICATION DIVISION` headers.
- **Java / Kotlin / Swift / C# / VB.NET / Rust / Go / Python / C / C++**: Hoists `import`/`from __future__` cleanly, demotes secondary `public class` declarations in single-file Java, and namespaces companion types so there are zero duplicate `package`, `import`, `#include`, or top-level entry conflicts.

---

## 4. Shared Behavioral Semantics Across All 44 Targets

Every single target implements the **exact same verified state machine semantics** extracted from `SpecGraph`:

1. **Typed State & Initial Values**: `Nat` (`uint64`/`int64` clamped `>= 0`), `Int`, `Bool`, and `String` initialize to the exact values in the graph.
2. **Action Guards (`ActionNode.guard`)**: Before any action mutates state, its boolean guard expression is evaluated. If false, the transition is a safe no-op.
3. **Full Action Expressions (`ActionNode.expr`)**: Arbitrary arithmetic (`+`, `-`, `*`, `/`, `%`, `**`), `min`/`max`/`abs`/`clamp`, ternary conditionals (`cond ? a : b`), boolean & implication operators (`&&`, `||`, `!`, `=>`), nullish coalescing (`??`), and comparisons (`==`, `===`, `!=`, `!==`, `<`, `<=`, `>`, `>=`) compile into native target expressions.
4. **Automatic `Nat` Floor Clamping**: Any mutation targeting a `Nat` field is automatically clamped at `0` (`std::max(0LL, ...)`, `max(0, ...)`, `saturating_sub`, `IF val < 0 MOVE 0 TO val`, `MAX(0, ...)`, `cmovs` in x86-64 ASM) — matching Lean 4's `Nat` semantics mathematically.
5. **Collections (`CollectionNode`)**: Graphs with dynamic lists (`tasks`, `inventory`, etc.) emit real native collection storage (`ObservableCollection`, `std::vector`, `Vec<T>`, `ArrayList`, `MutableStateFlow<List<T>>`, `@Observable var items`, `ListView`/`RecyclerView`/`UITableView`/`FlatList`, fixed-capacity COBOL `OCCURS` tables, Fortran allocatable arrays) along with item count and append/remove actions.
6. **Live Invariant Verification (`checkInvariants()`)**: Every generated ViewModel/Controller includes a live `invariantsHold` / `checkInvariants()` check reflecting every `InvariantNode` in the graph and surfaced in the UI status bar.

---

## Deep-Dive References
- **[OS Integration, Hardware & Mobile Guide](../guide-os-integration-hardware-and-mobile.md)**
- **[Cross-Framework UI Capabilities Guide](../guide-cross-framework-ui-capabilities.md)**
- **[Full 234-Node & 44-Target Feature Parity Guide](../guide-full-node-and-26-target-codegen.md)**
- **[Back to Export Overview & All 44 Targets →](./00-export-overview.md)**
