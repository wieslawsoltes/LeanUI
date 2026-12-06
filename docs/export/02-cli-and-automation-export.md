# CLI Export, CI/CD Pipelines & MCP Export Tools

Every export workflow available in LeanUI Studio is also exposed headlessly through **`@leanui/cli`** (for terminal workflows and CI/CD pipelines) and **`@leanui/mcp-server`** (for AI coding agents and IDE automation).

<!-- diagram: export-cli-and-ci-pipeline | LeanUI Headless Export Pipeline — @leanui/cli Flags, GitHub Actions Matrix & MCP Export Tools -->

---

## 1. Discovering Targets & Auditing Coverage

List all **44 registered targets** (including **Vue 3**, **Angular 19**, **Svelte 5**, **Solid**, **Next.js 15**, **Tcl/Tk**, **Delphi VCL/FMX/LCL**, **Plain JavaScript / HTML**, **Flutter Dart 3**, and all **7 native TUI frameworks**), their aliases, categories, and configurable options in human-readable text or machine-readable JSON:

```bash
# List all 44 targets with aliases & optionsSchema
leanui --list-targets

# Emit structured JSON for CI scripts or dashboards
leanui --list-targets --format json

# Audit 234-node feature coverage & deterministic atomic runtime output for a preset or file
leanui --preset os_hardware_mobile_studio --coverage
leanui --input ./my-app.leanui.json --coverage --format json
```

---

## 2. Exporting Single Targets, Custom Subsets, or All 44 Targets

### Export Specific Targets to a Directory

```bash
# Export Modern Web + Desktop + Mobile + TUI targets (IDs or aliases both work!) into ./dist-export/<targetId>/
leanui --preset cart \
  --targets vue,angular,svelte,solid,nextjs,tcltk,delphi,flutter,swiftui,ncurses \
  --target-opt vue.stateManagement=pinia \
  --target-opt angular.stateStyle=signals \
  --target-opt svelte.kit=sveltekit \
  --target-opt nextjs.styling=tailwind \
  --export-dir ./dist-export

# Export ALL 44 built-in targets into ./dist-all/<targetId>/
leanui --input ./my-app.leanui.json \
  --targets all \
  --export-dir ./dist-all
```

### Export All (or Selected) Targets as a Single ZIP Bundle

```bash
# Export all 44 targets into one archive with manifest.json + README.md
leanui --preset cart \
  --targets all \
  --export-all-zip ./artifacts/CartCalculator-all-44.zip

# Export all 7 native TUI frameworks into one ZIP archive
leanui --preset cart \
  --targets ncurses,ratatui,bubbletea,ftxui,textual,terminal_gui,ink \
  --export-all-zip ./artifacts/CartCalculator-tui-suite.zip
```

### Export a Single Target Project (Directory or `.zip`)

Every target supports both `--target-project <id>:<out>` and the shorthand `--<id>-project <out>`:

```bash
# Using --target-project (works for any target ID or alias)
leanui --preset cart --target-project swiftui:./out/CartSwiftUI
leanui --preset cart --target-project win32_asm:./out/CartAsm.zip
leanui --preset cart --target-project cobol:./out/CartCobol

# Using shorthand --<target>-project flags (hyphens or underscores both work)
leanui --preset cart --winui-project ./out/CartWinUI
leanui --preset cart --wpf-project ./out/CartWpf.zip
leanui --preset cart --maui-project ./out/CartMaui
leanui --preset cart --swiftui-project ./out/CartSwiftUI
leanui --preset cart --qt-project ./out/CartQt
leanui --preset cart --gtk-project ./out/CartGtk
leanui --preset cart --react-project ./out/CartReact
leanui --preset cart --uno-project ./out/CartUno --uno-mode mvvm_xaml
leanui --preset cart --ferro-project ./out/CartFerro --ferro-syntax builder
```

---

## 3. Configuring Per-Target Options (`--target-opt`)

Pass any option defined in a plugin's `optionsSchema` using repeatable `--target-opt <targetId>.<optionKey>=<value>` flags (aliases like `rn`, `compose`, `asm`, `wp8` are resolved automatically):

```bash
leanui --preset cart \
  --targets swiftui,winui,winforms,vb6,osprey,qt,gtk,win32_asm,cobol,fortran \
  --target-opt swiftui.stateMacro=observable \
  --target-opt winui.language=vbnet \
  --target-opt winforms.language=vbnet \
  --target-opt vb6.compileTarget=native_code \
  --target-opt osprey.flavor=default \
  --target-opt osprey.compileTarget=wasm32 \
  --target-opt qt.mode=widgets \
  --target-opt gtk.binding=gtk4_c \
  --target-opt win32_asm.assembler=nasm \
  --target-opt cobol.sourceFormat=fixed \
  --target-opt fortran.uiDriver=gtk_fortran \
  --export-dir ./out-configured
```

> [!NOTE]
> Dedicated legacy convenience flags `--uno-mode <reactor|mvvm_xaml>` and `--ferro-syntax <rsx|builder|mvvm_xaml>` continue to work and map directly to `uno_reactor.mode` and `ferroui.syntax`.

---

## 4. Complete `@leanui/cli` Flag Reference

| Flag | Argument | Description |
| :--- | :--- | :--- |
| `--list-targets` | — | Print all 44 targets, aliases, categories, and options (`--format text\|json`). |
| `--preset` | `<key>` | Load any of the 50 built-in verified presets (`cart`, `tasks`, `os_hardware_mobile_studio`, `framework_ux_studio`, etc.). |
| `--input` | `<spec.leanui.json>` | Load a single-screen LeanUI spec file from disk. |
| `--solution` | `<app.leanui-sln.json>` | Load a multi-project, multi-screen LeanUI Solution. |
| `--default-solution` | — | Load the built-in Enterprise SaaS multi-screen Solution. |
| `--new-solution` | `<template>` | Scaffold a new Solution (`--name <Name> --out <file>`). |
| `--targets` | `all` \| `id1,id2,...` | Select which CodeGen targets to emit (supports IDs and aliases). |
| `--target-opt` | `<target>.<key>=<val>` | Override any per-target option (repeatable). |
| `--export-dir` | `<dir>` | Write each selected target's generated project into `<dir>/<targetId>/`. |
| `--export-all-zip` | `<out.zip>` | Package all selected targets + `manifest.json` + `README.md` into one ZIP. |
| `--target-project` | `<target>:<dir\|zip>` | Emit a single target project to a folder or `.zip` file (repeatable). |
| `--<id>-project` | `<dir\|zip>` | Shorthand for `--target-project <id>:<dir\|zip>`. |
| `--prototype` | `<out.html>` | Export a multi-screen Solution as a clickable standalone HTML prototype. |
| `--import-figma` | `<file.fig\|.figma.json>` | Import a native binary `.fig` or Figma REST JSON into a verified `SpecGraph`. |
| `--import-sketch` | `<file.sketch\|.sketch.json>` | Import a native binary `.sketch` archive or Sketch JSON into a `SpecGraph`. |
| `--export-fig` | `<out.fig>` | Export the active graph or Solution as a native binary Figma `.fig` file. |
| `--export-figma-json` | `<out.figma.json>` | Export as Figma REST API JSON. |
| `--export-sketch` | `<out.sketch>` | Export the active graph or Solution as a native binary Sketch v146 `.sketch` file. |
| `--export-sketch-json` | `<out.sketch.json>` | Export as Sketch JSON bundle. |
| `--design-mode` | `Light\|Dark\|Compact` | Theme/density mode used when exporting `.fig` / `.sketch` designs. |
| `--page-index` | `<n>` | Select which page index to import from multi-page `.fig` / `.sketch` files. |
| `--svg-dir` | `<dir>` | Emit annotated visual SVG diagrams (`--svg-mode`, `--theme`, `--annotate`). |
| `--check` | — | Run verification only without writing output files (exits non-zero on errors). |
| `--verify-lean` | — | Invoke local `lake build` (`--lean-project <dir>`) to machine-check Lean 4 proofs. |
| `--watch` / `-w` | — | Watch input spec/Solution files and re-verify/re-export on every save. |
| `--format` | `text\|json` | Switch CLI output between human-readable text and structured JSON. |

---

## 5. GitHub Actions CI/CD Recipe

Add a single workflow to gate pull requests on formal verification AND publish a 44-target build bundle artifact:

```yaml
name: LeanUI Verify & 44-Target Export
on: [push, pull_request]

jobs:
  verify-and-export:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm run build

      - name: Verify SpecGraph & Audit Coverage
        run: |
          npx leanui --input ./specs/app.leanui.json --check --coverage --format json

      - name: Export All 44 Targets Bundle + Native Design Files
        run: |
          npx leanui --input ./specs/app.leanui.json \
            --targets all \
            --export-all-zip ./release/app-all-44-targets.zip \
            --export-fig ./release/app.fig \
            --export-sketch ./release/app.sketch

      - uses: actions/upload-artifact@v4
        with:
          name: leanui-44-target-release
          path: ./release/
```

---

## 6. MCP Server Export Tools (76 Tools Total)

When connecting AI agents (Claude, Codex, Gemini, Cursor, Antigravity) to **`@leanui/mcp-server`**, the following export & verification tools are exposed directly over stdio or HTTP:

| MCP Tool | Purpose |
| :--- | :--- |
| `generate_code` | Generate verified code for ANY of the 44 registered targets (single file, `project: true` full scaffold with wired companions, or `target: "list"` to inspect all 44 schemas) with per-target `options`. |
| `build_solution_targets` | Build and emit code across an entire multi-project `LeanUISolution` for any combination of the 44 targets + Lean 4 Lakefiles + Connected Prototype HTML (`targetOptions` supported). |
| `inspect_codegen_coverage` | Audit 234-node feature coverage, Tier-0 atomic primitives, active subsystems, and deterministic atomic runtime evaluation. |
| `export_figma_design` | Export active graph or Solution to native binary `.fig` (base64), Figma REST JSON, Plugin bundle, or W3C DTCG tokens. |
| `import_figma_design` | Import `.fig`, raw `fig-kiwi`, or Figma REST JSON directly into Studio's active `SpecGraph`. |
| `export_sketch_design` | Export active graph or multi-page Solution to native binary Sketch v146 `.sketch` or JSON. |
| `import_sketch_design` | Import `.sketch` or Sketch JSON directly into Studio's active `SpecGraph`. |
| `inspect_design_file` | Auto-detect and inspect any `.fig` / `.figma.json` / `.sketch` file without mutating the current workspace. |
| `leanui_vcs_diff` | Compute semantic graph diffs and line-by-line generated code diffs across any of the 44 registered targets. |

---

## Next Steps
- Learn how native `.fig`, `.sketch`, diagram, and Office exports work under the hood: **[03 · Design & Diagram Export →](./03-design-and-diagram-export.md)**
- Inspect how companion runtimes (`LeanUIFeatures`, `OsHardwareBridge`, `FrameworkUx`) work: **[04 · Companion Runtimes & Parity →](./04-companion-runtimes-and-feature-parity.md)**
