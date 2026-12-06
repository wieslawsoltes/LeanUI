# Testing & E2E Generation Overview · All 44 Targets

LeanUI generates complete, aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, **Property Fuzzing**, and **End-to-End (E2E) Automation** projects for **every single one of its 44 compilation targets** — with multiple selectable testing frameworks per target.

---

## Quick Start (Studio IDE & CLI)

```bash
# Run live headless Unit, UI, Visual Diff, Tree Diff, TUI, A11y & Fuzz tests
leanui test run --solution

# List all 44 targets & their selectable Unit/UI and E2E testing frameworks
leanui test targets

# Generate aligned testing projects for one or many targets
leanui test generate --target react --framework vitest-rtl --e2e playwright
leanui test generate --target flutter,uno_reactor,ratatui,bubbletea,textual --write --out ./tests-out
```

---

## Complete 44-Target Aligned Testing Matrix

| Target | Category | Language | Selectable Unit / Headless UI Frameworks | Selectable E2E Frameworks | Guide |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Lean 4 Formal Spec** (`lean`) | `formal` | Lean 4 | `lean4-theorem`, `plausible-pbt` | `lake-eval-e2e` | [Testing Guide](./testing-lean.md) |
| **Standalone HTML5** (`html`) | `web` | HTML5 / TypeScript | `vitest-jsdom`, `node-test`, `jest-jsdom` | `playwright`, `cypress` | [Testing Guide](./testing-html.md) |
| **Plain JavaScript / HTML (Vanilla ES2022 + CSS)** (`vanilla_js`) | `web` | JavaScript (ES2022) | `vitest-jsdom`, `node-test`, `jest-jsdom` | `playwright`, `cypress` | [Testing Guide](./testing-vanilla-js.md) |
| **React + TypeScript (Vite)** (`react`) | `web` | TypeScript / TSX | `vitest-rtl`, `jest-rtl`, `storybook-test` | `playwright`, `cypress`, `webdriverio` | [Testing Guide](./testing-react.md) |
| **Vue.js 3 (Composition / Options · Pinia)** (`vue`) | `web` | TypeScript / Vue SFC | `vitest-vtu`, `jest-vtu` | `playwright`, `cypress` | [Testing Guide](./testing-vue.md) |
| **Angular 19 (Standalone · Signals / RxJS)** (`angular`) | `web` | TypeScript / Angular | `vitest-analog`, `jest-spectator`, `karma-jasmine` | `playwright`, `cypress` | [Testing Guide](./testing-angular.md) |
| **Svelte 5 (Runes $state/$derived · SvelteKit)** (`svelte`) | `web` | TypeScript / Svelte 5 | `vitest-svelte-tl`, `jest-svelte` | `playwright`, `cypress` | [Testing Guide](./testing-svelte.md) |
| **Solid (SolidJS 1.9 Fine-Grained Signals)** (`solid`) | `web` | TypeScript / Solid JSX | `vitest-solid-tl`, `jest-solid` | `playwright`, `cypress` | [Testing Guide](./testing-solid.md) |
| **Next.js 15 (App Router · Server Actions)** (`nextjs`) | `web` | TypeScript / TSX | `vitest-rtl`, `jest-rtl` | `playwright`, `cypress` | [Testing Guide](./testing-nextjs.md) |
| **Adobe Flash (ActionScript 3.0 / Flex MXML)** (`flash`) | `web` | ActionScript 3.0 | `flexunit4`, `asunit` | `ruffle-playwright`, `air-headless` | [Testing Guide](./testing-flash.md) |
| **Flutter (Dart 3 · Material 3 & Cupertino)** (`flutter`) | `mobile` | Dart 3 | `flutter_test`, `golden_toolkit` | `integration_test`, `patrol`, `maestro` | [Testing Guide](./testing-flutter.md) |
| **React Native (TypeScript / Expo)** (`react_native`) | `mobile` | TypeScript / TSX | `jest-rntl`, `vitest-rntl` | `detox`, `maestro`, `appium` | [Testing Guide](./testing-react-native.md) |
| **Android (Java · Views & XML)** (`android_java`) | `mobile` | Java | `junit5-robolectric`, `junit4-mockito` | `espresso`, `maestro`, `uiautomator` | [Testing Guide](./testing-android-java.md) |
| **Android with Kotlin (Jetpack Compose)** (`android_kotlin`) | `mobile` | Kotlin | `junit5-compose`, `kotest-compose` | `espresso-compose`, `maestro` | [Testing Guide](./testing-android-kotlin.md) |
| **iOS (UIKit · Swift / Objective-C)** (`ios_uikit`) | `mobile` | Swift / Objective-C | `xctest`, `swift-testing` | `xcuitest`, `maestro` | [Testing Guide](./testing-ios-uikit.md) |
| **iOS & macOS with SwiftUI (Swift 6)** (`swiftui`) | `mobile` | Swift 6 | `swift-testing`, `xctest-viewinspector` | `xcuitest`, `maestro` | [Testing Guide](./testing-swiftui.md) |
| **Windows Phone (Silverlight / UWP XAML · C# / VB.NET)** (`windows_phone`) | `mobile` | C# / VB.NET | `mstest`, `xunit` | `winappdriver`, `flaui` | [Testing Guide](./testing-windows-phone.md) |
| **Uno Platform 7 (Reactor / MVVM + XAML · C# / VB.NET)** (`uno_reactor`) | `dotnet` | C# / VB.NET | `xunit`, `nunit`, `mstest` | `uno-uitest`, `playwright-wasm` | [Testing Guide](./testing-uno-reactor.md) |
| **WinUI 3 (Windows App SDK · C# / VB.NET)** (`winui`) | `dotnet` | C# / VB.NET | `mstest`, `xunit`, `nunit` | `flaui`, `winappdriver` | [Testing Guide](./testing-winui.md) |
| **WPF (.NET Desktop XAML · C# / VB.NET)** (`wpf`) | `dotnet` | C# / VB.NET | `xunit`, `nunit`, `mstest` | `flaui`, `winappdriver` | [Testing Guide](./testing-wpf.md) |
| **Windows Forms (.NET · C# / VB.NET)** (`winforms`) | `dotnet` | C# / VB.NET | `xunit`, `nunit`, `mstest` | `flaui`, `winappdriver` | [Testing Guide](./testing-winforms.md) |
| **.NET MAUI (Cross-Platform · C# / VB.NET)** (`maui`) | `dotnet` | C# / VB.NET | `xunit`, `nunit`, `mstest` | `appium-maui`, `maestro` | [Testing Guide](./testing-maui.md) |
| **FerroUI (Rust — rsx! / Builder / MVVM + XAML)** (`ferroui`) | `native` | Rust | `cargo-test-insta`, `cargo-nextest` | `ferroui-headless-e2e` | [Testing Guide](./testing-ferroui.md) |
| **Osprey (LLVM Functional · Effects & WASM)** (`osprey`) | `native` | Osprey / LLVM / WASM | `osprey-test`, `vitest-wasm` | `playwright-wasm` | [Testing Guide](./testing-osprey.md) |
| **Win32 API (Pure C / C++)** (`win32`) | `native` | C / C++ | `googletest`, `catch2` | `flaui-win32`, `winappdriver` | [Testing Guide](./testing-win32.md) |
| **MFC (Microsoft Foundation Classes C++)** (`mfc`) | `native` | C++ (MFC) | `googletest`, `mstest-cpp` | `flaui-mfc`, `winappdriver` | [Testing Guide](./testing-mfc.md) |
| **Visual Basic 6.0 (VB6 Classic)** (`vb6`) | `native` | Visual Basic 6.0 | `vbunit`, `rubberduck` | `winappdriver-vb6`, `autoit-e2e` | [Testing Guide](./testing-vb6.md) |
| **Delphi / Object Pascal (VCL · FMX · Lazarus)** (`delphi`) | `native` | Object Pascal | `dunitx`, `fpcunit` | `dunitx-gui-e2e`, `flaui-delphi` | [Testing Guide](./testing-delphi.md) |
| **macOS AppKit (Native Cocoa)** (`appkit`) | `native` | Swift (AppKit) | `swift-testing`, `xctest` | `xcuitest-macos` | [Testing Guide](./testing-appkit.md) |
| **Qt 6 (C++20 / QML & Widgets)** (`qt`) | `native` | C++20 / QML | `qttest`, `catch2-qt`, `googletest-qt` | `qttest-e2e`, `squish` | [Testing Guide](./testing-qt.md) |
| **GTK 4 (Linux GNOME · gtkmm4 / C)** (`gtk`) | `native` | C++ / C (GTK 4) | `gtest-glib`, `catch2-gtkmm` | `xvfb-gtk-e2e`, `dogtail` | [Testing Guide](./testing-gtk.md) |
| **Linux Native (X11/Motif & Wayland)** (`x11_motif`) | `native` | C | `cmocka`, `check-c` | `xvfb-xdotool` | [Testing Guide](./testing-x11-motif.md) |
| **FLTK 1.4 (Cross-Platform Native C++)** (`fltk`) | `native` | C++ | `catch2`, `googletest` | `xvfb-fltk-e2e` | [Testing Guide](./testing-fltk.md) |
| **Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)** (`tcltk`) | `native` | Tcl / Tk | `tcltest`, `tcltest-tk` | `tk-event-e2e` | [Testing Guide](./testing-tcltk.md) |
| **ncurses (C / C++ POSIX Terminal UI)** (`ncurses`) | `tui` | C / C++ | `cmocka-curses`, `check-c` | `pty-expect` | [Testing Guide](./testing-ncurses.md) |
| **Ratatui (Rust · Crossterm TUI)** (`ratatui`) | `tui` | Rust | `cargo-test-testbackend`, `cargo-nextest` | `pty-rexpect` | [Testing Guide](./testing-ratatui.md) |
| **Bubble Tea (Go · Charmbracelet TUI)** (`bubbletea`) | `tui` | Go | `go-test-teatest`, `testify` | `teatest-e2e`, `vhs-tape` | [Testing Guide](./testing-bubbletea.md) |
| **FTXUI (Modern C++20 Functional TUI)** (`ftxui`) | `tui` | C++20 | `googletest-ftxui`, `catch2-ftxui` | `ftxui-screen-e2e` | [Testing Guide](./testing-ftxui.md) |
| **Textual (Python · Rich Reactive TUI)** (`textual`) | `tui` | Python 3.11+ | `pytest-pilot`, `pytest-hypothesis` | `pytest-textual-snapshot` | [Testing Guide](./testing-textual.md) |
| **Terminal.Gui (.NET · C# / VB.NET TUI)** (`terminal_gui`) | `tui` | C# / VB.NET | `xunit-fakedriver`, `nunit-fakedriver`, `mstest-fakedriver` | `dotnet-fakedriver-e2e` | [Testing Guide](./testing-terminal-gui.md) |
| **Ink (React + TypeScript Node.js TUI)** (`ink`) | `tui` | TypeScript / TSX | `vitest-ink`, `jest-ink` | `node-pty-e2e` | [Testing Guide](./testing-ink.md) |
| **LLVM IR (Raw .ll · SSA · Multi-Arch)** (`llvm_ir`) | `systems` | LLVM IR (.ll) | `llvm-lit-filecheck`, `clang-c-ffi-unit`, `lli-jit-unit` | `clang-native-e2e`, `wasmtime-llvm-e2e` | [Testing Guide](./testing-llvm-ir.md) |
| **Win32 Assembly (x86-64 MASM / NASM)** (`win32_asm`) | `systems` | x86-64 Assembly + C Harness | `cmocka-asm-ffi`, `nasm-selftest` | `wine-flaui-e2e` | [Testing Guide](./testing-win32-asm.md) |
| **COBOL (GnuCOBOL / Enterprise)** (`cobol`) | `systems` | COBOL | `cobolcheck`, `gcunit` | `gnucobol-batch-e2e` | [Testing Guide](./testing-cobol.md) |
| **Fortran (Modern Fortran / gtk-fortran)** (`fortran`) | `systems` | Fortran 2018 | `test-drive`, `pfunit`, `fortuno` | `ctest-fortran-e2e` | [Testing Guide](./testing-fortran.md) |

---

## Related Guides
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing & Verification Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
- [Automated Testing, Visual Diff & E2E Technical Reference](../27-automated-testing-visual-diff-and-e2e-reference.md)
- [44-Target Export Overview](../export/00-export-overview.md)
