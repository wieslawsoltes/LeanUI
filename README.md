# LeanUI

**Lean 4 specification-driven UI framework, formal theorem verifier (client-side Lean 4 WASM + native Lean 4), multi-target code generator, MCP server, and industrial docking IDE for large-scale Views and ViewModels.**

> **Live Studio & Full User Documentation:**
> - **Live LeanUI Studio (GitHub Pages + Client-Side Lean 4 WASM):** https://wieslawsoltes.github.io/LeanUI/
> - **Hosted User Docs Portal:** https://wieslawsoltes.github.io/LeanUI/docs/ (or [`docs/README.md`](./docs/README.md))
>
> Covers all **69 node kinds** (Lean 4 proof language nodes, FSM/Validator logic, 12 expanded UI elements, Resource-driven Templated Controls, 5 ControlTemplate visual scope nodes, and inline Live App View / Control Template preview nodes), **CAD Exploded Assembly View (`❖ Explode`)**, **3D Isometric Orbit Timeline (`🧊 3D Orbit`)**, **AutoCAD ViewCube & `3DFORBIT` Ring**, full Data Sources & Relational Queries, formal Lean 4 proofs, **54 MCP tools**, **16-widget reusable GenUI**, and **ACP Latest (v2)**.

---

## Monorepo Structure

```text
LeanUI/
├── .github/workflows/pages.yml  # Zero-server GitHub Pages CI deploy (bundles Lean 4 WASM Init assets)
├── docs/                        # Complete user documentation (Chapters 01–07 + Index)
├── apps/
│   └── studio/                  # @leanui/studio — Vite + TypeScript industrial docking IDE (works statically on GH Pages)
├── packages/
│   ├── core/                    # @leanui/core — 67-node typed graph model, full Lean 4 proof nodes, 52-kind LogicGraph, ControlTemplate/Resource tokens, 9-provider Data Engine, Diff, Solution/Workflows, 5 auto-layouts
│   ├── verifier/                # @leanui/verifier — Instant static verifier, bounded invariant checker, Data/FK/WCAG/i18n/ICU/A11y/Style-Inheritance & Proof Rules
│   ├── codegen/                 # @leanui/codegen — Multi-target emitters: Lean 4 (.lean), Standalone HTML (.html), Connected Prototype (.html), React (.tsx), Trace Test Suites, Lakefile
│   ├── lean-wasm/               # @leanui/lean-wasm — Real Lean 4 WebAssembly kernel running 100% client-side in a Web Worker
│   ├── lean-server/             # @leanui/lean-server — Optional local native Lean 4 bridge (`lake env lean --json`)
│   ├── mcp-server/              # @leanui/mcp-server — Full-IDE MCP 2025-03-26 server (STDIO + Streamable HTTP, 41 tools, 67-node catalog, 6 resources, 4 templates, 4 prompts)
│   ├── agent-harness/           # @leanui/agent-harness — Coding Agent Harness (Gemini/Codex/Claude API + Claude Code/Codex/Gemini Sub CLIs + Offline Architect) & ACP v1 Server/Client (Local STDIO & Remote HTTP+Bearer)
│   └── cli/                     # @leanui/cli — CLI compiler & formal verifier (`--preset`, `--all`, `--new-solution`, `--solution`, `--prototype`, `--watch`, `--format json`, `--verify-lean`)
├── lean/                        # Real Lean 4.14.0 Lake project (core library, verified examples, Lean-native HTML/JS compiler)
└── examples/                    # Generated standalone HTML, React TSX, and Lean-compiled HTML apps
```

---

## Quick Start

```bash
# Install workspace dependencies
npm install

# Fetch Lean 4 WASM Init assets (~47.7 MiB compressed, gitignored) for client-side browser proofs
npm run fetch:lean-wasm

# Build all 9 workspace packages & LeanUI Studio
npm run build

# Run all unit, CLI, real Lean 4 compiler, 41-tool MCP & Agent Harness / ACP v1 tests
npm test

# Start LeanUI Studio (http://localhost:5173) — Browser Lean 4 WASM + Native Lean 4 + live /mcp, /acp & /agent endpoints
npm run dev

# Optional: Run MCP server over STDIO or Standalone HTTP (:4178)
npm run mcp:stdio
npm run mcp:http

# Optional: Run ACP v1 Coding Agent Server over STDIO or Remote HTTP+Bearer (:4179)
npm run acp:stdio
npm run acp:http

# Optional: Verify all presets with native Lean 4 and regenerate examples
npm run generate:examples
npm run verify:lean
npm run codegen:lean
```

---

## User Documentation

| Chapter | Guide | Summary |
| :--- | :--- | :--- |
| **Index** | [`docs/README.md`](./docs/README.md) · [Online](https://wieslawsoltes.github.io/LeanUI/docs/) | Full table of contents & role-based reading paths |
| **01** | [`docs/01-getting-started.md`](./docs/01-getting-started.md) | Setup, Studio workspace tour, built-in Enterprise Solution presets & GitHub Pages WASM |
| **02** | [`docs/02-graph-editor-and-nodes.md`](./docs/02-graph-editor-and-nodes.md) | Complete reference for all **69 node kinds** (Lean 4 proofs, FSM/Validator, Data Sources, 5 ControlTemplate scope nodes, `app_preview`/`template_preview` & 36 UI controls), Visual Logic & Tactic Proof Editor (`ƒ`), groups, sub-programs, templates & 5 auto-layouts |
| **03** | [`docs/03-formal-verification-and-proofs.md`](./docs/03-formal-verification-and-proofs.md) | Static + Real Lean 4 WASM/Native proofs, 14 built-in theorems, full user Lean 4 `inductive`/`def`/`theorem`/`macro` proofs, `proof_rule`, WCAG AA styles & Resource Dictionaries |
| **04** | [`docs/04-multi-view-stages-and-prototype.md`](./docs/04-multi-view-stages-and-prototype.md) | Macro App Flow (`⬡ Flow`), Simultaneous Multi-View & ViewModel Board, Interactive Prototype Runner, Stage Lanes & 1,000+ module Solutions |
| **05** | [`docs/05-debugger-timeline-and-ui-inspector.md`](./docs/05-debugger-timeline-and-ui-inspector.md) | Time-travel Timeline, Breakpoints, Execution Path tracing, Watches, Source Maps & Live UI Element Picker |
| **06** | [`docs/06-docking-ide-and-themes.md`](./docs/06-docking-ide-and-themes.md) | 12 dockable panels, 60fps pointer drag, live previews, 5-way compass, minimizable minimap, Light/Dark/AAA themes, density presets & shortcuts |
| **07** | [`docs/07-codegen-cli-and-mcp.md`](./docs/07-codegen-cli-and-mcp.md) | CodeGen, `@leanui/cli`, full-IDE `@leanui/mcp-server` (**54 tools**, 69 node kinds), **16-widget GenUI**, `@leanui/agent-harness` & **ACP Latest (v2)** |
| **08** | [`docs/08-control-templates-and-visual-verification.md`](./docs/08-control-templates-and-visual-verification.md) | Visual walkthrough of Control Template verification (`TPL001`–`TPL005` & Lean 4 `control_templates_valid`), 8 configurable root containers, nesting all 36 main-scene controls, editable Built-In Templates & showcase samples |
| **09** | [`docs/09-architecture-and-agent-guidelines.md`](./docs/09-architecture-and-agent-guidelines.md) | Multi-project Solution architecture, canonical folders, ViewModel/FSM & View hygiene, Lean 4 proof practices & high-velocity Agent/GenUI workflows |
| **10** | [`docs/10-live-preview-nodes-cad-explode-and-3d-orbit.md`](./docs/10-live-preview-nodes-cad-explode-and-3d-orbit.md) | Live Preview canvas nodes (`app_preview`, `template_preview`), 4-plane **CAD Exploded Assembly (`❖ Explode`)**, **3D Isometric Orbit Timeline (`🧊 3D Orbit`)**, Front-based 360° camera, AutoCAD `3DFORBIT` ring & 3D ViewCube |

---

## Feature Matrix — Implemented Capabilities

| Area | Feature | Status | Key Details | Docs |
| :--- | :--- | :---: | :--- | :--- |
| **Formal Verification** | Real Lean 4 WASM Kernel (Browser) | ✅ Implemented | Runs real Lean 4 (`Init`-only WASM) in a persistent Web Worker; zero-server GitHub Pages via `coi-serviceworker.js`. | [Ch. 01](./docs/01-getting-started.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | Native Lean 4 Lake Bridge | ✅ Implemented | `@leanui/lean-server` invokes local `lake env lean --json` & `lake build` (`leanprover/lean4:v4.14.0`). | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | 14 Built-In Lean 4 Theorems | ✅ Implemented | `init_preserves_inv`, `step_preserves_inv`, `reachable_preserves_inv`, state-dependent `view_well_formed`, `reachable_view_well_formed`, `update_deterministic`, `styles_wcag_aa`, `resources_resolved`, `data_sources_valid`, `foreign_keys_valid`, `data_queries_valid`, `control_templates_valid`, `state_machines_valid`, `validators_valid`. | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | Full Lean 4 Proof Language & App Interop (`lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`) | ✅ Implemented | Author `inductive`/`structure`/`class`/`abbrev`, pure `def`/`partial def`/`instance`, `theorem`/`lemma`/`example`/`axiom` (tactic or term mode + Visual Tactic Proof Builder `ƒ`), and `macro`/`syntax`/`notation` right on the canvas; **`lean_def` functions execute directly inside live App Computed/Predicate/Action expressions** and verify in both Lake & browser WASM (`LeanTheoremWorkbench` preset). | [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | User-Defined Verification Rules (`proof_rule`) | ✅ Implemented | Author `ViewConstraint`, `HoareTriple`, and `ReachableGoal` rules visually; checked statically, at runtime, and compiled to Lean 4 `theorem rule_*`. | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | Formal Proofs Matrix & Interactive Proof Visualizer (`✓ Proofs`) | ✅ Implemented | 5-mode panel: `Matrix`, **Lean Blueprint SVG Dependency DAG**, **Paperproof-style Visual Deduction Tree**, **Lean 4 Infoview Tactic Goal Step-Through**, and **State-Space Induction Safety Envelope**, surfacing built-in theorems, user `lean_theorem`s, `control_templates_valid`, `proof_rule`s, styles & resources. | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Data Sources & Queries** | Full 9-Provider Data Layer (`datasource` & `data_query`) | ✅ Implemented | Online APIs (`hacker_news`, `rest`, `graphql`, `websocket`), Firebase-like realtime sync (`firebase_rtdb`, `firestore` with live REST + multi-tab `BroadcastChannel` + security rules), MS Access & SQL databases (`ms_access`, `sql_db` with Autonumber PK, Foreign Keys, inline Auto-Form lookup dropdowns, `INNER`/`LEFT JOIN` queries, aggregates), Local Files (`local_file` CSV/TSV/JSON/NDJSON browser upload & export), plus 3 showcase presets (`HackerNewsReader`, `AccessOrderDatabase`, `FirebaseLiveWorkspace`). | [Ch. 01](./docs/01-getting-started.md), [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Graph & Nodes** | 69 Typed Node Kinds (incl. Live Canvas Previews) | ✅ Implemented | 4 Lean 4 Proof Language (`lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`), 11 ViewModel & Complex Logic (`state_machine` FSM, `validator`), 2 Data Source/Query, 4 Design/Resources/Templates, **5 ControlTemplate Scope Nodes**, 5 Routing/Scale, **2 Live Canvas Preview Nodes (`app_preview`, `template_preview`)**, and 36 Visual UI Elements. | [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 10](./docs/10-live-preview-nodes-cad-explode-and-3d-orbit.md) |
| **3D Spatial CAD & Orbit** | CAD Exploded Assembly (`❖ Explode`), 3D Orbit Timeline (`🧊 3D Orbit`), AutoCAD ViewCube & `3DFORBIT` Ring | ✅ Implemented | 4-plane CAD Exploded Assembly (`◈ Module CAD` & `⬡ App Flow CAD`, live UI cards, BOM, Front/Floor `0°–90°` tilt), 3D Isometric Orbit Timeline (`⬒ Ribbon` & `☰ Depth Stack`, animated Action/State/Computed flow arcs, `Tilt`/`Angle` sliders), Front-based unlimited 360° quaternion camera, Level Turntable orbit, AutoCAD `3DFORBIT` ring, and 26-zone interactive 3D ViewCube + `N/E/S/W` compass. | [Ch. 10](./docs/10-live-preview-nodes-cad-explode-and-3d-orbit.md) |
| **Graph & Nodes** | Expanded Bidirectional Visual Logic & Live Lean 4 Tactic Proof Editor (`ƒ`) | ✅ Implemented | 52 `LogicNodeKind`s covering expanded Math (`**`, `gcd`, `isEven`, `isOdd`, `between`, `lerp`), Logic (`=>`, `iff`, `xor`, `??`, **`match(...)` pattern matching**), String ops, Collection aggregates & lambdas (**`.filter(f)`**, **`.map(f)`**, `.avg`, `.any`, `.all`, `.minOf`, `.maxOf`, `take`, `drop`, `reverse`), clickable **`λ lean_def` Call** nodes, AND full **Visual Lean 4 Tactic Proof Builder** with **`λ Check Proof`** live Lean 4 kernel goal feedback & 1-click **⚡ Quick-Fix Tactics** (`+ omega`, `+ simp`, `+ decide`, `+ rfl`, `+ intro`, `+ cases`). | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | Multi-Selection, Groups, Sub-Programs & Templates | ✅ Implemented | Marquee select, copy/cut/paste, duplicate, 6-way align, H/V distribute, resizable collapsible Groups, nested Sub-Programs with breadcrumbs, reusable Templates library. | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | Infinite Canvas, Palette Drag-Drop & Smart Wiring | ✅ Implemented | True infinite `-∞..+∞` canvas (negative & positive coords, synced dot grid, `(0,0)` origin, `Space+Drag`/middle-click pan, edge auto-pan); Palette & Explorer drag-and-drop with scaled ghost cards, live dashed preview wires, **wire drop-split & tap** (new & existing nodes), **magnetic auto-connect**, dual drag/click wiring, double-click reroute, **Wireless Portal split**, and **Bypass & Heal (`⌥⌫`)**. | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | 5 Auto-Layout Modes & Obstacle-Avoiding Wire Routing | ✅ Implemented | `DAG Layered`, `Swimlanes`, `Auto-Grouped`, `View Tree`, `Compact Grid`; **Libavoid/ELK-inspired obstacle-avoiding router** across `Orthogonal`, `Bezier`, and `Straight` modes (sparse orthogonal visibility grid + direction-aware constrained A* with bend/congestion penalties, Left-Edge parallel segment nudging, miniature crossing bridge hops, pull-string polylines, exact on-wire label placement, and routed-polyline wire drop hit-testing). | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Design & i18n** | Verified Styles (`style`), Resource Dictionaries (`resource`), **Full-Parity Main-Canvas ControlTemplate (`❖`) & Built-In/Custom Template Scopes** | ✅ Implemented | WCAG AA/AAA luminance contrast proofs; typed Light/Dark **Resource Dictionaries** (`{res:token}`) + multi-locale i18n (`🌐 EN/DE`); **Unified Main-Canvas Node-Based Control Templates** (`controlTemplateToSpecGraph` ↔ `specGraphToControlTemplate`, 5 first-class `tpl_*` node kinds, **8 configurable Root Containers** `border`/`stack`/`row`/`grid`/`scroll`/`card`/`panel`/`button`, wireable root brushes, and **full 36-control arbitrary nesting** via `tpl_root.children → ViewNode.parent` + nested `ContentPresenter`): drills straight into the full infinite Studio Canvas with obstacle-avoiding routing, minimizable minimap, groups, reroutes, wireless portals, undo/redo, 5 auto-layouts, Live Preview WYSIWYG stage (State/Light-Dark/Locale/Slot simulators), live `TPL001`–`TPL005` & real Lean 4 `control_templates_valid` (`λ Prove`); **Full Main-Canvas Visual Editing for ALL Built-In Verified & Custom Templates** (`✓ Save Template`, `⧉ Save Copy`, `↺ Reset Default`, nested drill-down), plus 2 showcase presets (`VerifiedTemplatesStudio`, `CustomLogicEngine`). | [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md), [Ch. 08](./docs/08-control-templates-and-visual-verification.md) |
| **Large Scale** | **Macro App Flow Architecture Editor (`⬡ Flow`)** — Views & ViewModels as Interactive Nodes | ✅ Implemented | Infinite zoomable/pannable macro canvas where Views & ViewModels are draggable port-wired nodes; **3-tier Semantic Zoom LOD** (`Bird's-Eye` 1,200-module Project Clusters → Compact → Full Port-Level); **3 macro layouts** (`Layered Flow DAG`, `MVVM Swimlanes`, `Project Clusters`); **port-to-port drag wiring** (`navigate`, `event`, `state_sync`, `dependency`) with guard expressions & transitions; **1-Hop / 2-Hop Neighborhood Focus**; **Live Cross-Module Flow Simulation (`▶ Simulate`)** with animated edge pulses & journey strip; **1-Click Connected View/VM Scaffolding**; formal BFS reachability & **`WF002` port contract verification**; persisted in `.leanui-sln.json`. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Large Scale** | Full Solution Manager, 26 Solution/Project/Item Templates, Nested Folders & Persistence | ✅ Implemented | **Solution Manager Hub** (`+ New` / `Open` / `Save` / `Cmd+S`), **6 Solution Templates**, **6 Project Templates**, **14 Item Templates** across all **8 `ModuleKind`s** (`screen`, `viewmodel`, `component`, `control_template`, `proof`, `design`, `data`, `workflow`), true **nested & empty folders**, drag-and-drop reorganization, OS file drop, browser workspace auto-save & library, in-place File System Access `.leanui-sln.json` Save/Open, bidirectional Local Folder Save/Open, Virtualized Explorer (`⚡ 1.2k`), and incremental `verifySolution`. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Multi-View & Proto** | Simultaneous Multi-View & ViewModel Board (`⊞ Multi`) | ✅ Implemented | Side-by-side `2-Up`/`3-Up`/`4-Up` live board (`UI + VM`, `Live UI`, `VM & Nodes`) rendering all 36 View controls + recursive Sub-Programs with live cross-module `state_sync` & `event` propagation, direct ViewModel action triggers, `⇄ Pin Connected`, and route pills. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Multi-View & Proto** | Interactive Connected Prototype Runner & HTML Export (`▶ Proto`) | ✅ Implemented | Navigable multi-screen flows, `Desktop`/`Tablet`/`Mobile` frames, `← Back`/`→ Forward` + breadcrumbs, `Auto-Follow`, direct button/templated-control `navigateToModuleId` with animated transitions (`fade`/`slide`/`modal`), live `state_sync`/`event` sync, Flow Map rail with live shared ViewModels, inline `+ Connect` route builder, and **`⬇ Export Proto`** self-contained multi-screen HTML bundle. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Multi-View & Proto** | Architectural Stage Lanes & Flow Graph (`⇄ Stages`) | ✅ Implemented | 3-stage Kanban board (`ViewModels`, `Primitives`, `Screens & Flows`) + SVG Workflow Graph + 1-click `◈ Graph` / `⊞ Multi` / `▶ Proto` launchers + Preview `Connected:` strip. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Debugging** | Dockable State & Invariant Timeline (`⏱ Timeline`) & Trace-to-Test Export | ✅ Implemented | Full state history snapshots with **inline state editing (`✎`)**, field-level `Before → After` diffs, per-frame invariants/rules, VCR Play/Pause replay, scrubber, color-coded step pips, time-travel Preview rewind, timeline branching (`⑂ fork`), filters, **`.trace.json` export & import (`⬆ Import`)**, and **1-click automated regression test export (`🧪 Test` via `generateTraceTestSuite`)**. | [Ch. 05](./docs/05-debugger-timeline-and-ui-inspector.md) |
| **Debugging** | Omnidirectional Debugger (`⌖ Debug`), Conditional Breakpoints & Source Maps | ✅ Implemented | Node & code-gutter breakpoints (`F9`) with **per-node conditional breakpoint expressions** (e.g. `count > 5`), break-on-invariant-violation, causal Execution Path step-through (`F5`/`F10`) with Canvas step badges (`1..N`) & floating step bar, live Watch expressions, and O(lines) bidirectional SourceMap (`Nodes ⇄ Lean 4 ⇄ HTML ⇄ TSX ⇄ Proofs`). | [Ch. 05](./docs/05-debugger-timeline-and-ui-inspector.md) |
| **Debugging** | Live UI Element Inspector (`⌖ Inspect` / `Alt+Click`) | ✅ Implemented | Pick any rendered Live Preview DOM element to select & trace its View node, connected State/Action nodes, and generated code lines — and highlight bound DOM elements when selecting any node. | [Ch. 05](./docs/05-debugger-timeline-and-ui-inspector.md) |
| **Docking IDE** | State-of-the-Art Pointer Docking (12 Panels) + `Panels ▾` Menu & Code-Split Bundles | ✅ Implemented | All 12 panels dockable across 4 zones (`Left`, `Right`, `Bottom`, `Center Split`) + Floating Windows; topbar **`Panels ▾`** quick-focus/restore menu; vertical/horizontal split panes; 60fps pointer drag ghost, geometric drop preview, 5-way dock compass, 4 layout presets, **Local Git Folder Sync** (File System Access API), **Visual Graph Diff & Proof Regression Viewer**, and Vite `manualChunks` code-splitting (<300 kB per chunk). | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **UI/UX & Themes** | Industrial Neutral Gray Light / Dark / System, **WCAG AAA High-Contrast & Density Presets** | ✅ Implemented | Achromatic graphite dark, drafting-paper light, **High-Contrast WCAG AAA (`AAA`)**, and **`Compact / Normal / Touch` density presets**, `light-dark()` + media fallback, FOUC-free boot script, cross-tab sync, **responsive `Desk | Tab | Mob` Preview viewport switcher** with `grid`/`container`/`split_view` breakpoints, and matte 3px-stripe node cards. | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **CodeGen, CLI, MCP, GenUI & ACP v2** | Multi-Target CodeGen, Pure Lean-Native Compiler, CLI, **54-Tool Full-IDE MCP (`2025-03-26`)**, **16-Widget GenUI**, **Agentic Harness** & **ACP Latest (v2)** | ✅ Implemented | Generates `.lean`, `.html`, connected prototype `.html`, `.tsx`, Node/Playwright trace tests, `lakefile.lean`; pure Lean 4 `LeanUI/CodeGen.lean`; `@leanui/cli`; `@leanui/mcp-server` (**54 tools** = 41 core + 13 macro/GenUI tools, 7 resources, 4 templates, 6 prompts); **16 reusable interactive GenUI widgets** in Studio Agent chat; `@leanui/agent-harness` supporting Gemini/Codex/Claude APIs, Claude Code/Codex/Gemini Subscription CLIs, live model discovery, offline Architect, and full **ACP v2 (Latest)** (`session/list`, `fork`, `resume`, `load`, `close`, bidirectional permissions, Streamable HTTP SSE). | [Ch. 07](./docs/07-codegen-cli-and-mcp.md), [Ch. 09](./docs/09-architecture-and-agent-guidelines.md) |

---

## Feature Matrix — Requested Capabilities Not Fully Implemented / Roadmap Gaps

The table below transparently tracks every requested capability that is **partially implemented** or **not yet implemented**, clearly distinguishing what works today from what remains.

| User Request Area | Requested Capability | Status | What Works Today | What Is Not Yet Implemented / Limitation |
| :--- | :--- | :---: | :--- | :--- |
| **Lean 4 Proofs & WASM** | Complex nonlinear / Mathlib tactic proofs in Browser WASM | 🟡 Partial | Client-side Lean 4 WASM (`Init`-only, ~47.7 MiB) proves all linear Nat/Int/Bool/List invariants, A11y, WCAG contrast, and i18n theorems via `omega`/`simp`/`decide`. | Nonlinear arithmetic (`nlinarith`), Mathlib tactics, and external Lean packages are omitted from browser WASM to keep bundle size fast; they require native Lean 4 + Lake. |
| **Lean 4 Proofs & WASM** | Arbitrary user `proof_rule` auto-proof synthesis | 🟡 Partial | Linear inequalities, boolean guards, and bounded properties auto-prove cleanly in Lean 4. | Arbitrary complex/nonlinear/existential user-authored proof rules may not close automatically with `omega`/`simp` and require manual Lean tactic refinement after export. |
| **Large-Scale Solutions** | Joint multi-file Lean 4 `import` proof composition across projects | 🟡 Partial | Static `verifySolution` validates cross-module `module_ref` contracts incrementally; `lakefile.lean` export, Local Git Folder Sync, and `lean_theorem.customImports` are supported. | Compiling and mechanically proving cross-module `state_sync` / `event` theorems across multiple generated `.lean` files in a single Lean 4 build is not yet automated. |
| **Data Sources & Databases** | Native binary `.accdb` / direct TCP Postgres/MySQL/SQLite wire drivers | 🟡 Partial | Supports live HTTP REST/GraphQL/Hacker News, live Firebase RTDB/Firestore REST + multi-tab `BroadcastChannel` realtime emulator, browser-persisted MS Access/SQL tables (Autonumber PK, FK integrity, inline Auto-Form, `INNER`/`LEFT JOIN` queries, aggregates), and Local CSV/TSV/JSON/NDJSON upload & export. | Direct TCP/binary database drivers (PostgreSQL/MySQL wire protocol, native Microsoft `.accdb` binary files) and OAuth2 token refresh flows require a backend proxy or REST/GraphQL gateway when running inside a browser sandbox. |
| **MCP, Agents & ACP v1** | Full-IDE 41-Tool MCP + API/Subscription Agent Harness + Local/Remote ACP v1 | ✅ Implemented | All 41 MCP tools cover full multi-project Solution CRUD & multi-target builds, atomic batch graph edits, subprograms/groups/templates, design system, ControlTemplates, Lean 4 proof nodes, interactive Debugger sessions, App Flow analysis, Data Sources, real Lean 4 proofs, and live Solution Push/Pull; `@leanui/agent-harness` integrates Gemini/Codex/Claude APIs, Claude Code/Codex/Gemini subscription CLIs, and Local STDIO + Remote HTTP+Bearer ACP v1 (`/mcp`, `/acp`, `/agent` HTTP endpoints require a local/remote Node host and are unavailable on static GitHub Pages). | [Ch. 07](./docs/07-codegen-cli-and-mcp.md) |
| **Docking System** | Recursive N-level binary tree splits & OS multi-monitor pop-outs | 🟡 Partial | All 12 panels support 4 dock zones, 2-pane resizable splits per zone, Center Split beside Canvas, 60fps pointer drag with ghost/preview/compass, tab reordering, context menu, topbar `Panels ▾` quick-focus/reset menu, and in-viewport Floating Windows. | Arbitrary 3+ nested sub-splits inside a single dock zone (recursive BSP tree) and native OS multi-monitor pop-out windows (`window.open`) are not yet implemented. |
| **Mobile & Touch UX** | Adaptive Responsive Layout (Laptop / Tablet / Mobile) | ✅ Implemented | `100dvh` dynamic viewport, safe-area insets (`env(safe-area-inset-*)`), balanced `901–1180px` tablet 3-column band, container-query dock adaptation, single-row mobile topbar with `⋯` Tools overflow menu & viewport-clamped menus, 6-tab mobile bottom nav (`Sln`, `Add`, `Graph`, `Edit`, `Live`, `Proofs`), auto-collapsed console, full-bleed mobile dialog sheets, stacked Prototype rail, and 44px coarse-pointer touch targets. | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **Themes & Accessibility** | WCAG AAA High-Contrast & Density Presets | ✅ Implemented | Industrial Light, Dark, System, **WCAG AAA High-Contrast (`AAA`)**, and **`Compact / Normal / Touch` density presets** with FOUC prevention, cross-tab sync, and responsive `Desk \| Tab \| Mob` Preview switcher. | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **Debugger & Timeline** | Pre-mutation reducer pause & AST column-level source maps | 🟡 Partial | Breakpoints with **per-node conditional expressions**, break-on-invariant-violation, causal Execution Path step-through (`F5`/`F9`/`F10`), inline runtime state editing (`✎`), Watches, `.trace.json` export & import, and 1-click Node/Playwright test suite export are implemented. | Pausing *before* a state mutation commits and AST column-level (sub-line) source maps are not yet implemented. |
| **Multi-View & Prototype** | Simultaneous side-by-side full Graph Canvas wire editing | 🟡 Partial | `⊞ Multi` runs 2–4+ Live UIs and ViewModels side-by-side with live reactive cross-module `state_sync` / `event` propagation, direct `navigateToModuleId` transitions, and connected standalone Prototype HTML export. | Editing **two full interactive node-wire Graph Canvases** side-by-side simultaneously (and dragging a wire directly across two open module canvases) is not yet implemented. |

---

## Zero-Server GitHub Pages Deployment

LeanUI Studio runs **real Lean 4 kernel theorem proving 100% client-side on GitHub Pages with zero backend services**:
- `apps/studio/public/coi-serviceworker.js` enables `SharedArrayBuffer` automatically on static hosts.
- Vite builds with `base: './'` for root domains and `/<repo>/` project subpaths.
- `.github/workflows/pages.yml` builds, tests, caches/fetches `lean-wasm`, and deploys `apps/studio/dist` on push to `main`.
