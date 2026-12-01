# 02 · Monorepo & 16-Package System Architecture

LeanUI is engineered as a **strictly layered TypeScript npm workspaces monorepo** consisting of **15 focused library/service packages under `packages/*`** and **1 browser IDE application under `apps/studio`**, plus a zero-dependency documentation and diagram generator under `scripts/`.

The single most important architectural invariant of the repository is **zero-dependency purity at the bottom**: `@leanui/core` has **zero runtime npm dependencies**. Every graph algorithm, expression parser, physics solver, DCS PID simulator, WGSL shader transpiler, OpenXML/PDF binary writer, and SIMD matrix/ODE45 engine runs identically in browsers, Web Workers, Node.js CLI, MCP servers, and headless CI.

<!-- diagram: arch-02-monorepo-package-dag | LeanUI Monorepo — 16-Workspace Layered Dependency DAG from Zero-Dependency @leanui/core to CodeGen, Provers, CLI, MCP/ACP & Studio -->

---

## All 16 Workspaces at a Glance

### Layer 1 · Core Foundation & Shared Compiler Primitives

| Workspace | Path | Role & Key Internals |
| :--- | :--- | :--- |
| **`@leanui/core`** | `packages/core/` | Zero-dependency foundation: `types.ts` (196 `NodeKind`s, 45+ `PortType`s), `graph/` (operations, ports, layouts, obstacle wire router, diffing), `atomic/` (58 Tier 0 primitives + 138 frozen CoW prototypes), `expr/` (`ExprEngine` + bidirectional `LogicGraph`), `solution/` (10k `SolutionGraphIndex`, `SpatialGridIndex`, 32/18/52 templates, scratchpad), domain engines (`physics/`, `graphics/`, `richtext/`, `media/`, `office/`, `datasource/`, `dcs/`, `shaders/`, `matrix-dynsys/`), and `presets/` (46 verified showcase presets). |
| **`@leanui/codegen-common`** | `packages/codegen-common/` | Shared code-generation utilities reused across all 5 targets: identifier sanitizers, domain/DI/DCS/shader/matrix emitters, zero-dependency ZIP archive writer, vector PDF & Office OpenXML builders, and CodeGen target plugin registry. |

### Layer 2 · Static/Bounded Verifier & 6 Specialized Emitters

| Workspace | Path | Role & Key Internals |
| :--- | :--- | :--- |
| **`@leanui/verifier`** | `packages/verifier/` | Runs **128 diagnostic rules across 42 families** (`TYPE`, `EXPR`, `INV`, `STYLE`, `DI`, `ORM`, `CDS`, `COW`, `DCS`, `SHD`, `MAT`, `DYN`, etc.) plus bounded invariant counterexample search and Solution-wide cross-module verification. |
| **`@leanui/codegen-lean`** | `packages/codegen-lean/` | Compiles `SpecGraph` to Lean 4.14 (`structure State`, `inductive Action`, `def update`, custom proof nodes, decidable domain theorems, and `lakefile.lean`). |
| **`@leanui/codegen-html`** | `packages/codegen-html/` | Compiles single modules into zero-dependency self-contained `.html` apps and full multi-screen Solutions into clickable interactive prototypes. |
| **`@leanui/codegen-react`** | `packages/codegen-react/` | Emits strongly typed React + TypeScript `.tsx` components, hooks, shaders, and complete runnable Vite project archives. |
| **`@leanui/codegen-uno-reactor`** | `packages/codegen-uno-reactor/` | Emits Uno Platform 7 (C# / .NET 10) MVUX/Markup or MVVM+XAML Views, ViewModels, typed records, and `.csproj` project bundles. |
| **`@leanui/codegen-ferroui`** | `packages/codegen-ferroui/` | Emits FerroUI (Rust) structs, reactive state reducers, `rsx!`/builder UI, `wgpu` shader modules, and Cargo project bundles. |
| **`@leanui/codegen-diagrams`** | `packages/codegen-diagrams/` | Deterministic Light + Dark SVG / PNG / PDF architecture renderer supporting `graph`, `studio_app`, `appflow`, `explode` (CAD 3D), `orbit3d` (timeline stack), and numbered callout annotations. |

### Layer 3 · Prover Bridges & Umbrella CodeGen

| Workspace | Path | Role & Key Internals |
| :--- | :--- | :--- |
| **`@leanui/codegen`** | `packages/codegen/` | Umbrella facade re-exporting all 6 emitters, runtime timeline simulator (`simulateSampleTimeline`), and multi-target ZIP packaging. |
| **`@leanui/lean-wasm`** | `packages/lean-wasm/` | Browser-side **Lean 4.14 WebAssembly kernel** running inside an isolated Web Worker with cached Init `.olean` assets (~47 MiB compressed) so proofs execute with zero backend. |
| **`@leanui/lean-server`** | `packages/lean-server/` | Optional local Node.js HTTP/WebSocket bridge invoking native `lake` / `lean` for full Mathlib projects, CI verification, and heavy tactic proofs. |

### Layer 4 · Applications, CLI & AI Agent Platforms

| Workspace | Path | Role & Key Internals |
| :--- | :--- | :--- |
| **`@leanui/studio`** | `apps/studio/` | Vite + TypeScript visual docking IDE: 12 panels, 8 stage modes, live preview, WYSIWYG drag-and-drop, time-travel debugger, 3D ViewCube, AI chat + 16 GenUI cards, and live `/docs` mount. |
| **`@leanui/cli`** | `packages/cli/` | Headless CLI (`--all --check --format json`, `--solution --prototype`, `--react-project`, `--uno-project`, `--ferro-project`, `--verify-lean`) for CI pipelines and build automation. |
| **`@leanui/mcp-server`** | `packages/mcp-server/` | Model Context Protocol (`2025-03-26`) server exposing **54 graph/solution/verification/build tools**, 7 resources, and 6 prompts over both STDIO and Streamable HTTP (`:4178`). |
| **`@leanui/agent-harness`** | `packages/agent-harness/` | Autonomous agent runtime & **ACP Latest (v2)** server (`:4179` HTTP+SSE & STDIO) supporting 9 AI providers (Gemini, OpenAI/Codex, Claude, local CLIs, Built-in Architect) and 16 interactive GenUI widgets. |

---

## How the Build & CI Pipeline Works

Because dependencies strictly flow downward (Layer 4 → Layer 3 → Layer 2 → Layer 1), the root `npm run build` executes in clean topological order:

```bash
@leanui/core
  └─▶ @leanui/verifier
  └─▶ @leanui/codegen-common
        └─▶ codegen-lean, codegen-html, codegen-react,
            codegen-uno-reactor, codegen-ferroui, codegen-diagrams
              └─▶ @leanui/codegen
  └─▶ @leanui/lean-wasm, @leanui/lean-server
  └─▶ @leanui/mcp-server, @leanui/agent-harness, @leanui/cli
  └─▶ @leanui/studio (tsc --noEmit && vite build)
  └─▶ scripts/build-docs.mjs (Static Docs Portal + Live Annotated SVGs)
```

### Zero-Server GitHub Pages Deployment (`.github/workflows/pages.yml`)

Every push to `main` runs a completely self-contained CI workflow:
1. Compiles all 16 TypeScript workspaces.
2. Runs the full unit, verifier, 5-target CodeGen, CLI, MCP, and ACP v2 test suites.
3. Fetches and caches the Lean 4.14 WASM Init `.olean` archive into `apps/studio/dist/lean-wasm/`.
4. Builds the production Vite bundle (`apps/studio/dist/`).
5. Generates the entire static documentation portal + all Light/Dark annotated SVG diagrams into `apps/studio/dist/docs/`.
6. Publishes the unified static artifact directly to GitHub Pages — delivering **both LeanUI Studio (with live browser Lean 4 proofs) and the full Docs Portal with zero backend infrastructure**.

---

## Architectural Rules Enforced by CI (`CONTRIBUTING.md`)

Every new subsystem in LeanUI must pass **8 Mandatory Rules** verified by automated tests:
- **Rule 1 & Rule 8 (Atomic-First + Universal CoW)**: No black-box monoliths. Every feature starts with Tier 0 atomic nodes; all 138 complex node kinds decompose into frozen Tier 0 prototypes and support O(1) Copy-on-Write editing.
- **Rule 2 (Palette & Sub-Palette Parity)**: Every node kind appears in the Main Palette, Contextual Sub-Palettes, Quick-Add menu, Inspector, Canvas, and Live Preview.
- **Rule 3 (5-Target CodeGen + Verifier Parity)**: Every feature ships simultaneously across Core, Verifier, Lean 4, HTML, React TSX, Uno 7 C#, FerroUI Rust, and SVG Diagrams.
- **Rule 4 & Rule 5 (Granular Docs + Live Visuals)**: Every node kind is documented by category chapter, and every guide embeds auto-generated Light/Dark annotated diagrams.
- **Rule 6 & Rule 7 (Presets, Templates, Tests & E2E)**: Verified showcase presets, scaffolding templates, full unit tests, live browser E2E, and green CI.

---

**Next in series:** [03 · The 196-Node Atomic Graph Engine & O(1) Copy-on-Write →](./03-atomic-graph-engine-and-cow.md)
