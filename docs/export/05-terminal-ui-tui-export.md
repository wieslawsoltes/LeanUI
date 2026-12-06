# Terminal UI (TUI) Export — 7 Native Terminal Frameworks

**LeanUI** compiles any formally verified **`SpecGraph`** (or multi-screen **`LeanUISolution`**) directly into **7 production-grade native Terminal UI (TUI) frameworks** spanning **C11 / C++17 / C++20, Rust, Go, Python, .NET (C# & VB.NET), and Node.js / Bun TypeScript**. Every exported terminal application preserves your typed `State`, `Computed` derivations, guarded `Action` transitions, `Nat` non-negative clamping, and live Lean 4 invariant status — running over SSH, inside Docker containers, on embedded Linux kiosks, or as zero-bloat developer CLIs.

> [!TIP]
> **One verified graph → 7 idiomatic TUI stacks:** Switch seamlessly between **ncurses** (POSIX C11 / C++17), **Ratatui** (Rust), **Bubble Tea** (Go + Lip Gloss), **FTXUI** (Modern C++20), **Textual** (Python + `.tcss`), **Terminal.Gui** (.NET C# & VB.NET), and **Ink** (React + TypeScript) — each with full project scaffolding, native build manifests, and automatically wired `LeanUIFeatures`, `OsHardwareBridge`, and `FrameworkUx` companion runtimes.

<!-- diagram: export-tui-frameworks | LeanUI Terminal UI (TUI) Export Architecture — SpecGraph → CodegenGraphIR → 7 Native TUI Frameworks (ncurses, Ratatui, Bubble Tea, FTXUI, Textual, Terminal.Gui C#/VB.NET & Ink) -->

---

## Comparison of All 7 Native TUI Targets

| Target | Target ID & Aliases | Language & Runtime | Rendering Architecture | Configurable Options | Build Manifest | Dedicated Guide |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ncurses (C / C++)** | `ncurses` (`curses`, `pdcurses`, `ncursesw`) | Pure C11 or C++17 (`-lncurses`) | Classic POSIX double-buffered `stdscr` cell grid (`initscr`, `box`, `mvprintw`) | `language` (`c` / `cpp`), `colorScheme` (`ansi_16` / `color_256`) | `Makefile` + `CMakeLists.txt` | [ncurses Export Guide →](./target-ncurses.md) |
| **Ratatui (Rust)** | `ratatui` (`rust_tui`, `tui_rs`, `crossterm`) | Rust 2021 (`ratatui 0.29`) | Immediate-mode widget frames (`Layout`, `Block`, `List`, `Paragraph`) | `backend` (`crossterm` / `termion`), `theme` (`dark` / `high_contrast`) | `Cargo.toml` | [Ratatui Export Guide →](./target-ratatui.md) |
| **Bubble Tea (Go)** | `bubbletea` (`go_tui`, `charm`, `golang_tui`) | Go 1.22+ (`charmbracelet/bubbletea`) | Elm Architecture (`Init` / `Update(tea.Msg)` / `View() string`) + Lip Gloss | `altScreen` (`true` / `false`), `styling` (`lipgloss` / `plain`) | `go.mod` | [Bubble Tea Export Guide →](./target-bubbletea.md) |
| **FTXUI (C++20)** | `ftxui` (`cpp_tui`, `ftx`) | Modern C++20 (`ftxui::dom` + `component`) | Functional DOM (`vbox`/`hbox`/`border`) + `ScreenInteractive` | `screenMode` (`fullscreen` / `fit`), `buildSystem` (`cmake` / `pkg_config`) | `CMakeLists.txt` (FetchContent) | [FTXUI Export Guide →](./target-ftxui.md) |
| **Textual (Python)** | `textual` (`python_tui`, `rich_tui`, `py_tui`) | Python 3.10+ (`textual` + `rich`) | Reactive DOM (`compose`, `reactive` attrs, CSS `.tcss` themes, `BINDINGS`) | `artifact` (`app` / `tcss` / `all`), `theme` (`textual_dark` / `textual_light`) | `pyproject.toml` + `app.tcss` | [Textual Export Guide →](./target-textual.md) |
| **Terminal.Gui (.NET)** | `terminal_gui` (`gui_cs`, `dotnet_tui`, `csharp_tui`) | **.NET 9 C# or VB.NET** (`Terminal.Gui`) | Classic TUI Window / FrameView / Label / Button / StatusBar event loop | `language` (`csharp` / `vbnet`), `version` (`v2` / `v1`) | `.csproj` or `.vbproj` | [Terminal.Gui Export Guide →](./target-terminal-gui.md) |
| **Ink (React + TS)** | `ink` (`react_tui`, `node_tui`, `ink_tui`) | TypeScript 5 + React 18 (`ink 5`) | React reconciler over Flexbox (`<Box>`, `<Text>`, `useInput`, `useApp`) | `runtime` (`node_tsx` / `bun`), `borderStyle` (`round` / `single` / `double`) | `package.json` + `tsconfig.json` | [Ink Export Guide →](./target-ink.md) |

---

## Shared Terminal UX & Keyboard Navigation Model

Every LeanUI TUI generator lowers your visual `SpecGraph` into an accessible, keyboard-first terminal experience that works reliably across `xterm-256color`, macOS Terminal, iTerm2, Kitty, Alacritty, Ghostty, Windows Terminal, `tmux`, and headless `ssh` sessions:

1. **Deterministic State & Computed Display**: Every `StateNode` and `ComputedNode` is rendered cleanly with live formatted values (`Int`, `Nat`, `Bool`, `String`) and immediately refreshed on state transitions.
2. **Keyboard-First Action Dispatch**:
   - **`↑` / `↓` (or `j` / `k`) + `Enter` / `Space`**: Navigate through all graph `ActionNode` items with high-contrast selection styling (`A_REVERSE`, Lip Gloss highlight, Ratatui `Modifier::REVERSED`, Textual `:focus`).
   - **Direct Numeric Hotkeys (`1`–`9`)**: Trigger actions in a single keystroke without moving cursor focus.
   - **Clean Terminal Restoration (`q` / `Esc` / `Ctrl+C`)**: Restores canonical mode, cursor visibility, and alternate screen buffer cleanly (`endwin()`, `disable_raw_mode()`, `Application.Shutdown()`, `exit()`) so the user's shell is never left corrupted.
3. **Live Formal Invariant Status Bar**: A dedicated footer/status bar evaluates all Lean 4 `InvariantNode` predicates on every update and renders an unmistakable verified (green) vs. violated (red) indicator.
4. **Full Companion Runtime Parity**: Even in a terminal environment, graphs using advanced domain subsystems, OS/hardware integrations (serial UART, clipboard, notifications, HID/BLE), or cross-framework UX patterns automatically receive native companion modules in **C/C++, Rust, Go, Python, C#, VB.NET, or TypeScript** — wired directly into `Makefile`, `CMakeLists.txt`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `.csproj`/`.vbproj`, and `package.json`.

---

## How to Choose the Right TUI Target

- **Choose `ncurses`** when targeting minimal POSIX servers, embedded Linux/BSD images, retro terminals, or legacy C/C++ codebases where `libncurses` is pre-installed and zero runtime overhead is essential.
- **Choose `ratatui`** when shipping a high-FPS, memory-safe static Rust binary (infrastructure dashboards, log viewers, DevOps consoles, observability tools) with full Cargo ecosystem integration.
- **Choose `bubbletea`** when building cloud-native Go CLIs (Kubernetes, Terraform, Docker, SSH apps via Charm Wish) using the clean Elm `Model` / `Update` / `View` pattern and Lip Gloss styling.
- **Choose `ftxui`** when you want modern C++20 functional layout composition (`vbox`, `hbox`, `gauge`, `border`) with zero legacy curses global state and turnkey CMake `FetchContent`.
- **Choose `textual`** when iterating fast in Python with Rich tables, reactive CSS stylesheets (`.tcss`), built-in command palettes, and seamless integration with scientific/AI Python pipelines.
- **Choose `terminal_gui`** when your team builds on **.NET 9 (C# or VB.NET)** and wants familiar Window/Dialog/MenuBar/Button/StatusBar semantics with full `Option Strict On` VB.NET parity.
- **Choose `ink`** when your team already writes **React + TypeScript** and wants interactive Node.js or Bun developer CLIs using standard React hooks (`useState`, `useMemo`, `useInput`).

---

## Exporting All 7 TUI Targets via Studio & CLI

### In LeanUI Studio
1. Open the **Code** dock panel (or right-click any document tab → **Split Right** → **Code View**).
2. Click the **`Terminal UI (TUI)`** category filter pill to browse all 7 TUI frameworks live.
3. Or open **`Export ▾ → Export Wizard (44 Targets)…`**, select any combination of TUI targets, customize options (`language`, `colorScheme`, `backend`, `styling`, `artifact`, `theme`, `version`, `runtime`), and click **Download Project ZIP** or **Export All ZIP**.

### From `@leanui/cli`
```bash
# List all 44 built-in targets (including the 7 TUI frameworks)
leanui --list-targets

# Export all 7 TUI targets together into one deterministic release archive
leanui --preset cart \
  --targets ncurses,ratatui,bubbletea,ftxui,textual,terminal_gui,ink \
  --export-all-zip ./tui-all-7.zip

# Customize specific TUI target options via --target-opt
leanui --preset cart \
  --targets ncurses,textual,terminal_gui \
  --target-opt ncurses.language=cpp \
  --target-opt ncurses.colorScheme=color_256 \
  --target-opt textual.theme=textual_light \
  --target-opt terminal_gui.language=vbnet \
  --export-dir ./out-tui
```

---

## Real Compiler Verification

LeanUI’s automated test suite (`packages/codegen/test/tui-targets.test.mjs`) verifies all **7 TUI targets across all 50 built-in presets (350 TUI compilations)** plus full 234-node kitchen-sink graphs and compiles emitted code with real host toolchains whenever installed:

- **`clang -std=c11 -Wall -Wextra -lncurses`** — compiles and links emitted Pure C11 `ncurses` applications cleanly into a native POSIX executable.
- **`clang++ -std=c++17 -Wall -Wextra -lncurses`** — compiles and links emitted C++17 `ncurses` applications cleanly.
- **`python3 -m py_compile`** — byte-compiles emitted Textual `app.py` and all three Python companion modules (`leanui_features.py`, `os_hardware_bridge.py`, `framework_ux.py`) with zero syntax errors.
- **`dotnet build` / `cargo` / `go` / `cmake` / `tsc`** — verified project manifests and companion module wiring across `terminal_gui` (C# & VB.NET), `ratatui`, `bubbletea`, `ftxui`, and `ink`.

---

## Dedicated Per-Target TUI Guides

- **[ncurses (C / C++ POSIX Terminal UI)](./target-ncurses.md)**
- **[Ratatui (Rust · Crossterm / Termion TUI)](./target-ratatui.md)**
- **[Bubble Tea (Go · Charmbracelet Elm TUI)](./target-bubbletea.md)**
- **[FTXUI (Modern C++20 Functional TUI)](./target-ftxui.md)**
- **[Textual (Python · Rich Reactive TUI)](./target-textual.md)**
- **[Terminal.Gui (.NET · C# / VB.NET TUI)](./target-terminal-gui.md)**
- **[Ink (React + TypeScript · Node.js / Bun TUI)](./target-ink.md)**
- **[Back to Export & 44-Target Overview Hub →](./00-export-overview.md)**
