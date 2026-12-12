# LeanUI

**A formally verified visual application framework, multi-platform compiler, and browser-native docking IDE powered by Lean 4.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](./LICENSE)
[![Live Studio](https://img.shields.io/badge/Live_Studio-Try_in_Browser-0284c7?style=flat-square)](https://wieslawsoltes.github.io/LeanUI/)
[![Documentation](https://img.shields.io/badge/Documentation-Read_the_Docs-10b981?style=flat-square)](https://wieslawsoltes.github.io/LeanUI/docs/)
[![Deploy to GitHub Pages](https://github.com/wieslawsoltes/LeanUI/actions/workflows/pages.yml/badge.svg)](https://github.com/wieslawsoltes/LeanUI/actions/workflows/pages.yml)

---

## Overview

Most software teams maintain separate artifacts that inevitably drift apart over time: design mockups, architecture diagrams, application state and logic, automated test suites, and platform-specific UI implementations. **LeanUI collapses them into one formally typed, executable intermediate representation: the `SpecGraph` and `Solution` model.**

When you wire a state field, refine a layout, adjust a design token, or edit a Lean 4 invariant in LeanUI, there is no translation layer that can go stale. The live interactive preview, vector design canvas, Infinite Spatial Canvas, time-travel debugger, static verifier, real Lean 4 theorem prover, automated testing studio, and multi-platform compilers all read from the exact same source of truth.

LeanUI Studio runs directly in the browser—including real client-side Lean 4 formal verification compiled to WebAssembly—or locally with native Lean, CLI tooling, and AI agent protocols (MCP and ACP).

- **[Launch LeanUI Studio](https://wieslawsoltes.github.io/LeanUI/)** — Zero-install browser IDE with client-side Lean 4 WebAssembly verification
- **[Read the Documentation Portal](https://wieslawsoltes.github.io/LeanUI/docs/)** — Interactive guides, tutorials, visual architecture diagrams, and platform references
- **[How LeanUI Works](./docs/how-it-works/01-how-leanui-works.md)** — Deep-dive series from visual graph model to proved, compiled software
- **[Contributing & Architecture Rules](./CONTRIBUTING.md)** — Design invariants and contribution standards
- **[Implementation Status](./STATUS.md)** — Detailed capability and roadmap overview

---

## How LeanUI Works

Every interaction in LeanUI—whether performed visually in Studio, via the CLI, or by an AI agent over MCP or ACP—operates inside a single closed-loop lifecycle:

| Stage | What Happens | Core Packages |
| :--- | :--- | :--- |
| **1. Author** | Compose typed nodes and ports into a `SpecGraph` or multi-project `Solution`, design visually in bidirectional Vector Design mode, organize complex systems on the Infinite Spatial Canvas, or edit atomic sub-graphs on the fly via copy-on-write cloning. | `@leanui/core`, `@leanui/studio` |
| **2. Prove** | Run instant static and bounded verification across types, accessibility contrast, data schemas, dependency lifetimes, GPU limits, and control safety—then compile state machines and invariants to **Lean 4** and verify theorems inside the real Lean kernel (WebAssembly or native Lake). | `@leanui/verifier`, `@leanui/codegen-lean`, `@leanui/lean-wasm` |
| **3. Execute** | Run live interactive previews (Web, Terminal UI, Mobile, LLVM CFG), simulate physics, shaders, DSP pipelines, or industrial control loops, scrub through recorded state history with the time-travel debugger, and execute visual/tree diffing test suites. | `@leanui/core`, `@leanui/studio` |
| **4. Ship** | Compile the verified specification cleanly into idiomatic source code, project scaffolds, aligned unit and end-to-end test suites, GPU shaders, native design files (`.fig` and `.sketch`), Office/PDF documents, and annotated architecture diagrams. | `@leanui/codegen`, `@leanui/cli` |

### Why a Unified Graph Matters

| Traditional Workflow | LeanUI Unified Architecture |
| :--- | :--- |
| Specs, designs, and architecture diagrams quickly fall out of sync with code | Diagrams, designs, live previews, and formal proofs derive directly from the live `SpecGraph` |
| Logic bugs and regressions surface late in QA or production | Continuous static verification paired with mathematical Lean 4 invariant proofs |
| Separate UI and ViewModel re-implementations per platform | One verified specification compiles across Web, Mobile, Desktop, .NET, TUI, and Raw LLVM IR |
| Visual builders hit a ceiling on complex logic or custom controls | Every high-level block decomposes into inspectable atomic primitives editable via copy-on-write |
| AI coding agents generate inconsistent files across a repository | Agents mutate the typed graph through MCP and ACP tools gated by verification and Lean proofs |

---

## Core Capabilities

- **Formal Verification & Lean 4 Proving** — Real Lean 4 theorem proving directly in the browser via WebAssembly (no backend required) or through a native `lake` bridge, alongside visual tactic authoring, custom Lean types/definitions/theorems, and interactive proof visualization.
- **Visual Graph Editor, Vector Design & Infinite Spatial Canvas** — An infinite typed node-and-wire canvas with obstacle-avoiding routing, copy-on-write block cloning, bidirectional Vector Design mode with native Figma (`.fig`) and Sketch (`.sketch`) import/export, and an Infinite Spatial Canvas with smooth semantic zoom, solution synchronization, and semantic linking.
- **Multi-Platform Compilation & Raw LLVM IR** — Compile a single verified specification into idiomatic projects across **Web** (HTML5, Plain JavaScript, React, Vue, Angular, Svelte, Solid, Next.js), **Mobile** (Flutter, React Native, Android Java/Kotlin, iOS UIKit/SwiftUI), **.NET** (Uno Platform, WinUI, WPF, WinForms, MAUI in C# and VB.NET), **Native Desktop** (Rust FerroUI, Qt, GTK, macOS AppKit, Win32, MFC, Delphi, Tcl/Tk, X11/Wayland, FLTK), **Terminal UI** (`ncurses`, Ratatui, Bubble Tea, FTXUI, Textual, Terminal.Gui, Ink), **Raw LLVM IR** (`.ll` with SSA verification, optimization passes, and CFG visualization), and **GPU Shaders** (`WGSL`, WebGL, Vulkan GLSL, HLSL, Metal MSL, SPIR-V).
- **Automated Testing Studio, Visual Diff & Universal E2E** — Build test scenarios from atomic test nodes or auto-generate suites with visual raster diffing, UI/logic tree diffing, Lean 4 proof verification of test obligations, aligned per-target test projects, and single-graph Universal E2E generation for Appium, Selenium, Playwright, Cypress, WebdriverIO, Puppeteer, TestCafe, and Nightwatch.
- **Full Browser IDE, Integrated Terminals & Versioned State Management** — Flexible docking panels, simultaneous multi-preview windows (Web, TUI, LLVM CFG, Mobile), integrated multi-tab terminals backed by a POSIX virtual file system, built-in semantic version control with visual diffs, and a **versioned IDE State & Snapshot Manager** with Work Projects, selective restore, live diffing, and portable `.leanui-state.json` / `.leanui-projects.json` files.
- **Dual-Mode Creative, CAD & Document Studios (8 Full Studios)** — Bidirectional WYSIWYG ⇄ Procedural Graph editing with Lean 4 formal verification and reusable OWL 2 semantic reasoning across **Vector Graphics** (Illustrator/CorelDRAW SVG), **Raster Graphics** (Photoshop/PHOTO-PAINT pixel/layer stack), **2D/3D CAD & OWL 2 Ontology** (AutoCAD DXF/DWG + Turtle/OWL), **PDF 1.7 / PDF/A-2b** (Acrobat/InDesign + AcroForm), **Markdown** (GFM/Obsidian), **Microsoft Excel** (`.xlsx` OOXML + live formula engine), **HTML5 & Semantic Web** (sandboxed CSS3 + WCAG 2.2 AA), and **Microsoft Visio** (`.vsdx` OPC + 14 stencils & orthogonal swimlanes).
- **Rich Engineering Domains & Interactive Visual Tutorials** — Built-in visual modeling and live runtimes for Domain/ORM/DI architectures, visual relational & NoSQL schemas, 2D/3D graphics and WebGPU compute shaders, matrix linear algebra and ODE dynamic systems, rich text documents, audio/video DSP pipelines, Office Ribbons, banded reports/forms/OpenXML export, industrial DCS/SCADA/HMI control loops, in-browser LLVM native binary compilation, JetBrains-style CPU/Memory profiling, AST-based cross-language refactoring, and **147 interactive Rule 12 guided visual tutorials**.
- **Agentic IDE Integration (MCP & ACP)** — Native Model Context Protocol (MCP) server (**150 tools**) and Agent Client Protocol (ACP) harness allowing AI assistants to inspect, verify, prove, refactor, and export LeanUI solutions through reversible proposals and rich interactive UI cards.

---

## Quick Start

### Try Immediately in the Browser

Open **[https://wieslawsoltes.github.io/LeanUI/](https://wieslawsoltes.github.io/LeanUI/)** in any modern browser. Client-side Lean 4 proving, sample solutions, previews, multi-target code generation, and IDE state snapshots work out of the box with no server setup.

### Run Locally

Requires **Node.js 20+** and **npm 10+** (native Lean 4 and .NET SDKs are optional).

```bash
# Install monorepo dependencies
npm install

# Download client-side Lean 4 WebAssembly runtime assets (gitignored)
npm run fetch:lean-wasm

# Build all packages, Studio IDE, and the static documentation portal
npm run build

# Run the test suite across core, verifier, codegen, CLI, MCP, and ACP
npm test

# Start LeanUI Studio locally (http://localhost:5173)
npm run dev
```

### Optional Tooling Commands

```bash
# Run standalone MCP server (STDIO or Streamable HTTP on port 4178)
npm run mcp:stdio
npm run mcp:http

# Run standalone ACP agent server (STDIO or HTTP+SSE on port 4179)
npm run acp:stdio
npm run acp:http

# Build the static documentation portal only (apps/studio/dist/docs)
npm run build:docs

# Verify and compile examples with native Lean 4 (requires elan / Lean)
npm run generate:examples
npm run verify:lean
npm run codegen:lean

# Run .NET integration tests
npm run test:dotnet
```

---

## Documentation

Browse the searchable **[Hosted Documentation Portal](https://wieslawsoltes.github.io/LeanUI/docs/)** or start directly from the repository guides:

| Track | Entry Point | Focus |
| :--- | :--- | :--- |
| **How It Works** | [How LeanUI Works](./docs/how-it-works/01-how-leanui-works.md) | Architectural deep-dive from `SpecGraph` mental model to verification, compilation, and Studio internals |
| **Getting Started** | [Quick Start & Studio Tour](./docs/01-getting-started.md) | Hands-on tour of Studio, presets, live previews, and step-by-step tutorials |
| **Language & LSP** | [`.lui` 10-Chapter Handbook](./docs/lui/00-overview-and-quickstart.md) · [Cookbook (8 Recipes)](./docs/lui/09-cookbook-real-world-examples.md) · [LSP 3.17 & Editors](./docs/lui/07-lsp-protocol-and-external-editors.md) | Complete EBNF grammar for all 246 NodeKinds, typed wires, 8 Lean 4 compiler self-proofs, `LUI001`–`LUI012` diagnostics, Studio bidirectional editor, reusable `@leanui/lsp-server`, CLI & MCP |
| **Studio IDE & State** | [Studio Panels](./docs/guide-studio-panels.md) · [IDE State Manager](./docs/guide-ide-state-manager.md) | Docking workspace, shortcuts, time-travel debugging, terminals, and versioned project snapshots |
| **Multi-Target Export** | [Export Overview Hub](./docs/export/00-export-overview.md) · [Native Formal Verification](./docs/export/06-native-formal-verification-codegen.md) | Per-target guides across all 45 targets (Web, Mobile, Desktop, .NET, TUI, Osprey, Raw LLVM IR), Figma/Sketch, and CLI export |
| **LLVM IR & Formal Proofs** | [SOTA LLVM IR & Alive2 TV](./docs/guide-sota-llvm-ir-proofs-and-codegen.md) · [IrToLean & GraphIR](./docs/guide-ir-to-lean-and-graph-verification.md) · [Math Proof Workbench](./docs/guide-math-notation-and-proof-workbench.md) | BitVec 64 translation validation, Constant-Time crypto & eBPF/WCET verifiers, self-verifying SSA GraphIR, and native MathML/Gentzen/Fitch proofs |
| **Testing & Proofs** | [Testing Overview](./docs/testing/00-testing-overview.md) · [Lean Proofs in E2E](./docs/testing-proofs/01-why-formal-proofs-plus-e2e-testing.md) | Automated Testing Studio, visual/tree diffs, Universal E2E (Appium/Selenium/Browsers), and Lean 4 proof verification |
| **Complete Index** | [Documentation Curriculum Map](./docs/README.md) | Full 234-page directory of tutorials, 8 Dual-Mode Studios, 10-chapter `.lui` handbook, 246-node catalog chapters, and domain technical references |

---

## Monorepo Structure

```text
LeanUI/
├── apps/
│   └── studio/                 # Browser-native visual docking IDE (Vite + TypeScript)
├── packages/
│   ├── core/                   # SpecGraph & Solution IR, runtimes, VCS, VFS, TUI, testing & IDE state engine
│   ├── verifier/               # Static & bounded verification engine across all domains
│   ├── codegen-common/         # Shared IR lowering, packaging (ZIP/PDF) & extensible target registry
│   ├── codegen-lean/           # Lean 4 specification, theorem & Lakefile compiler
│   ├── codegen-html/           # Standalone HTML & connected prototype compiler
│   ├── codegen-react/          # React + TypeScript & Vite project compiler
│   ├── codegen-uno-reactor/    # Uno Platform (.NET / C# / XAML) compiler
│   ├── codegen-ferroui/        # FerroUI (Rust / XAML / wgpu) compiler
│   ├── codegen-diagrams/       # Light/Dark annotated SVG & PDF diagram renderer
│   ├── codegen/                # Multi-target umbrella compiler (Web, Mobile, Desktop, .NET, TUI, LLVM IR & E2E)
│   ├── lean-wasm/              # Client-side Lean 4 WebAssembly kernel (Web Worker)
│   ├── lean-server/            # Optional native Lean 4 bridge via Lake
│   ├── lsp-server/             # Reusable LSP 3.17 server (`leanui-lsp`) + VS Code/Neovim/Helix/Zed configs
│   ├── mcp-server/             # Model Context Protocol (MCP) server (150 tools)
│   ├── agent-harness/          # Multi-provider Coding Agent Harness & ACP server/client
│   └── cli/                    # Command-line compiler, verifier, interactive shell & scaffolder
├── docs/                       # Markdown guides, architecture series, tutorials & references
├── scripts/                    # Static documentation portal & SVG diagram generators
├── dotnet/                     # .NET / C# integration and source generator packages
├── lean/                       # Native Lean 4 Lake project & formal libraries
├── examples/                   # Generated standalone application examples
├── CONTRIBUTING.md             # Architectural invariants and contribution guidelines
└── LICENSE                     # MIT License
```

---

## Static Deployment

LeanUI Studio and the documentation portal deploy automatically to GitHub Pages via [`.github/workflows/pages.yml`](./.github/workflows/pages.yml). Cross-origin isolation (`coi-serviceworker.js`) enables client-side Lean 4 WebAssembly proving on static hosts without requiring a backend server, and relative asset paths allow hosting on both custom domains and repository subpaths.

---

## License

LeanUI is released under the **MIT License**. See [`LICENSE`](./LICENSE) for details.
