# LeanUI

**Lean 4 specification-driven UI framework, formal theorem verifier (client-side Lean 4 WASM + native Lean 4), multi-target code generator, MCP server, and industrial docking IDE for large-scale Views and ViewModels.**

> **Full User Documentation:** Start with [`docs/README.md`](./docs/README.md) for step-by-step guides covering all 67 node kinds (including full Lean 4 proof language nodes, FSM/Validator logic, 12 expanded UI elements, Resource-driven Templated Controls, and 5 first-class ControlTemplate visual graph scope nodes), full Data Sources & Relational Queries (Hacker News API, REST, GraphQL, WebSocket, Firebase RTDB/Firestore, MS Access, SQL, Local CSV/JSON), formal Lean 4 proofs, simultaneous Multi-View & Prototype workflows, omnidirectional debugging, pointer docking, themes, CLI, and MCP integration.

---

## Monorepo Structure

```text
LeanUI/
├── .github/workflows/pages.yml  # Zero-server GitHub Pages CI deploy (bundles Lean 4 WASM Init assets)
├── docs/                        # Complete user documentation (Chapters 01–07 + Index)
├── apps/
│   └── studio/                  # @leanui/studio — Vite + TypeScript industrial docking IDE (works statically on GH Pages)
├── packages/
│   ├── core/                    # @leanui/core — 62-node typed graph model, full Lean 4 proof nodes, 49-kind LogicGraph, ControlTemplate/Resource tokens, 9-provider Data Engine, Solution/Workflows, 5 auto-layouts
│   ├── verifier/                # @leanui/verifier — Instant static verifier, bounded invariant checker, Data/FK/WCAG/i18n/A11y & Proof Rules
│   ├── codegen/                 # @leanui/codegen — Multi-target emitters: Lean 4 (.lean), Standalone HTML (.html), React (.tsx), Lakefile
│   ├── lean-wasm/               # @leanui/lean-wasm — Real Lean 4 WebAssembly kernel running 100% client-side in a Web Worker
│   ├── lean-server/             # @leanui/lean-server — Optional local native Lean 4 bridge (`lake env lean --json`)
│   ├── mcp-server/              # @leanui/mcp-server — MCP 2025-03-26 server (STDIO + Streamable HTTP, 20 tools, 8 resources, 3 prompts)
│   └── cli/                     # @leanui/cli — CLI compiler & formal verifier (`--lean-dir`, `--html-dir`, `--tsx-dir`, `--verify-lean`)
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

# Build all 8 workspace packages & LeanUI Studio
npm run build

# Run all 44 unit, real Lean 4 compiler & MCP integration tests
npm test

# Start LeanUI Studio (http://localhost:5173) — Browser Lean 4 WASM + Native Lean 4 + live /mcp endpoint
npm run dev

# Optional: Run MCP server over STDIO or Standalone HTTP (:4178)
npm run mcp:stdio
npm run mcp:http

# Optional: Verify all presets with native Lean 4 and regenerate examples
npm run generate:examples
npm run verify:lean
npm run codegen:lean
```

---

## User Documentation

| Chapter | Guide | Summary |
| :--- | :--- | :--- |
| **Index** | [`docs/README.md`](./docs/README.md) | Full table of contents & role-based reading paths |
| **01** | [`docs/01-getting-started.md`](./docs/01-getting-started.md) | Setup, Studio workspace tour, built-in Enterprise Solution presets & GitHub Pages WASM |
| **02** | [`docs/02-graph-editor-and-nodes.md`](./docs/02-graph-editor-and-nodes.md) | Complete reference for all 67 node kinds (Lean 4 proofs, FSM/Validator, Data Sources, Queries, 5 ControlTemplate scope nodes & 36 UI controls), Visual Logic & Tactic Proof Editor (`ƒ`), groups, sub-programs, templates & 5 auto-layouts |
| **03** | [`docs/03-formal-verification-and-proofs.md`](./docs/03-formal-verification-and-proofs.md) | Static + Real Lean 4 WASM/Native proofs, 12 built-in theorems (including ControlTemplate & Data/FK/Query proofs), full user Lean 4 `inductive`/`def`/`theorem`/`macro` proofs, `proof_rule`, WCAG AA styles & Resource Dictionaries |
| **04** | [`docs/04-multi-view-stages-and-prototype.md`](./docs/04-multi-view-stages-and-prototype.md) | Simultaneous Multi-View & ViewModel Board, Interactive Prototype Runner, Stage Lanes & 1,000+ module Solutions |
| **05** | [`docs/05-debugger-timeline-and-ui-inspector.md`](./docs/05-debugger-timeline-and-ui-inspector.md) | Time-travel Timeline, Breakpoints, Execution Path tracing, Watches, Source Maps & Live UI Element Picker |
| **06** | [`docs/06-docking-ide-and-themes.md`](./docs/06-docking-ide-and-themes.md) | 12 dockable panels, 60fps pointer drag, live previews, 5-way compass, minimizable minimap, industrial Light/Dark themes & shortcuts |
| **07** | [`docs/07-codegen-cli-and-mcp.md`](./docs/07-codegen-cli-and-mcp.md) | Code generation, `@leanui/cli`, Lean-native compiler & full `@leanui/mcp-server` reference (20 tools) |
| **08** | [`docs/08-control-templates-and-visual-verification.md`](./docs/08-control-templates-and-visual-verification.md) | Visual walkthrough of Control Template verification (`TPL001`–`TPL005` & Lean 4 `control_templates_valid`), 8 configurable root containers, nesting all 36 main-scene UI controls inside templates, editable Built-In Templates & showcase samples |

---

## Feature Matrix — Implemented Capabilities

| Area | Feature | Status | Key Details | Docs |
| :--- | :--- | :---: | :--- | :--- |
| **Formal Verification** | Real Lean 4 WASM Kernel (Browser) | ✅ Implemented | Runs real Lean 4 (`Init`-only WASM) in a persistent Web Worker; zero-server GitHub Pages via `coi-serviceworker.js`. | [Ch. 01](./docs/01-getting-started.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | Native Lean 4 Lake Bridge | ✅ Implemented | `@leanui/lean-server` invokes local `lake env lean --json` & `lake build` (`leanprover/lean4:v4.14.0`). | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | 12 Built-In Lean 4 Theorems | ✅ Implemented | `init_preserves_inv`, `step_preserves_inv`, `reachable_preserves_inv`, state-dependent `view_well_formed`, `reachable_view_well_formed`, `update_deterministic`, `styles_wcag_aa`, `resources_resolved`, `data_sources_valid`, `foreign_keys_valid`, `data_queries_valid`, `control_templates_valid`. | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | Full Lean 4 Proof Language & App Interop (`lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`) | ✅ Implemented | Author `inductive`/`structure`/`class`/`abbrev`, pure `def`/`partial def`/`instance`, `theorem`/`lemma`/`example`/`axiom` (tactic or term mode + Visual Tactic Proof Builder `ƒ`), and `macro`/`syntax`/`notation` right on the canvas; **`lean_def` functions execute directly inside live App Computed/Predicate/Action expressions** and verify in both Lake & browser WASM (`LeanTheoremWorkbench` preset). | [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | User-Defined Verification Rules (`proof_rule`) | ✅ Implemented | Author `ViewConstraint`, `HoareTriple`, and `ReachableGoal` rules visually; checked statically, at runtime, and compiled to Lean 4 `theorem rule_*`. | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Formal Verification** | Formal Proofs Matrix & Interactive Proof Visualizer (`✓ Proofs`) | ✅ Implemented | 5-mode panel: `Matrix`, **Lean Blueprint SVG Dependency DAG**, **Paperproof-style Visual Deduction Tree**, **Lean 4 Infoview Tactic Goal Step-Through**, and **State-Space Induction Safety Envelope**, surfacing built-in theorems, user `lean_theorem`s, `control_templates_valid`, `proof_rule`s, styles & resources. | [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Data Sources & Queries** | Full 9-Provider Data Layer (`datasource` & `data_query`) | ✅ Implemented | Online APIs (`hacker_news`, `rest`, `graphql`, `websocket`), Firebase-like realtime sync (`firebase_rtdb`, `firestore` with live REST + multi-tab `BroadcastChannel` + security rules), MS Access & SQL databases (`ms_access`, `sql_db` with Autonumber PK, Foreign Keys, inline Auto-Form lookup dropdowns, `INNER`/`LEFT JOIN` queries, aggregates), Local Files (`local_file` CSV/TSV/JSON/NDJSON browser upload & export), plus 3 showcase presets (`HackerNewsReader`, `AccessOrderDatabase`, `FirebaseLiveWorkspace`). | [Ch. 01](./docs/01-getting-started.md), [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md) |
| **Graph & Nodes** | 67 Typed Node Kinds | ✅ Implemented | 4 Lean 4 Proof Language (`lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`), 11 ViewModel & Complex Logic (including `state_machine` FSM & `validator` pipeline), 2 Data Source/Query, 4 Design/Resources/Templates (`style`, `resource`, `control_template`, `templated_control`), **5 First-Class ControlTemplate Scope Nodes** (`tpl_prop`, `tpl_resource`, `tpl_part`, `tpl_trigger`, `tpl_root`), 5 Routing/Scale, 36 Visual UI Elements (original 24 + 12 new: `grid`, `split_view`, `drawer`, inline SVG `chart`, `stepper`, `breadcrumb`, `chip_group`, `date_picker`, `color_picker`, `rating`, syntax-highlighted `code_block`, `tree_view`). | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | Expanded Bidirectional Visual Logic & Lean 4 Tactic Proof Editor (`ƒ`) | ✅ Implemented | 49 `LogicNodeKind`s covering expanded Math (`**`, `gcd`, `isEven`, `isOdd`, `between`, `lerp`), Logic (`=>`, `iff`, `xor`, `??`), String ops, Collection aggregates (`.avg`, `.any`, `.all`, `.minOf`, `.maxOf`, `take`, `drop`, `reverse`), clickable **`λ lean_def` Call** nodes, AND full **Visual Lean 4 Tactic Proof Builder** mode for `lean_theorem` nodes. | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | Multi-Selection, Groups, Sub-Programs & Templates | ✅ Implemented | Marquee select, copy/cut/paste, duplicate, 6-way align, H/V distribute, resizable collapsible Groups, nested Sub-Programs with breadcrumbs, reusable Templates library. | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | Infinite Canvas, Palette Drag-Drop & Smart Wiring | ✅ Implemented | True infinite `-∞..+∞` canvas (negative & positive coords, synced dot grid, `(0,0)` origin, `Space+Drag`/middle-click pan, edge auto-pan); Palette & Explorer drag-and-drop with scaled ghost cards, live dashed preview wires, **wire drop-split & tap** (new & existing nodes), **magnetic auto-connect**, dual drag/click wiring, double-click reroute, **Wireless Portal split**, and **Bypass & Heal (`⌥⌫`)**. | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Graph & Nodes** | 5 Auto-Layout Modes & Obstacle-Avoiding Wire Routing | ✅ Implemented | `DAG Layered`, `Swimlanes`, `Auto-Grouped`, `View Tree`, `Compact Grid`; **Libavoid/ELK-inspired obstacle-avoiding router** across `Orthogonal`, `Bezier`, and `Straight` modes (sparse orthogonal visibility grid + direction-aware constrained A* with bend/congestion penalties, Left-Edge parallel segment nudging, miniature crossing bridge hops, pull-string polylines, exact on-wire label placement, and routed-polyline wire drop hit-testing). | [Ch. 02](./docs/02-graph-editor-and-nodes.md) |
| **Design & i18n** | Verified Styles (`style`), Resource Dictionaries (`resource`), **Full-Parity Main-Canvas ControlTemplate (`❖`) & Built-In/Custom Template Scopes** | ✅ Implemented | WCAG AA/AAA luminance contrast proofs; typed Light/Dark **Resource Dictionaries** (`{res:token}`) + multi-locale i18n (`🌐 EN/DE`); **Unified Main-Canvas Node-Based Control Templates** (`controlTemplateToSpecGraph` ↔ `specGraphToControlTemplate`, 5 first-class `tpl_*` node kinds, **8 configurable Root Containers** `border`/`stack`/`row`/`grid`/`scroll`/`card`/`panel`/`button`, wireable root brushes, and **full 36-control arbitrary nesting** via `tpl_root.children → ViewNode.parent` + nested `ContentPresenter`): drills straight into the full infinite Studio Canvas with obstacle-avoiding routing, minimizable minimap, groups, reroutes, wireless portals, undo/redo, 5 auto-layouts, Live Preview WYSIWYG stage (State/Light-Dark/Locale/Slot simulators), live `TPL001`–`TPL005` & real Lean 4 `control_templates_valid` (`λ Prove`); **Full Main-Canvas Visual Editing for ALL Built-In Verified & Custom Templates** (`✓ Save Template`, `⧉ Save Copy`, `↺ Reset Default`, nested drill-down), plus 2 showcase presets (`VerifiedTemplatesStudio`, `CustomLogicEngine`). | [Ch. 02](./docs/02-graph-editor-and-nodes.md), [Ch. 03](./docs/03-formal-verification-and-proofs.md), [Ch. 08](./docs/08-control-templates-and-visual-verification.md) |
| **Large Scale** | Solution / Project / Module Architecture (1,000+ Modules) | ✅ Implemented | Virtualized Solution Explorer (`⚡ 1.2k` benchmark), incremental cached `verifySolution`, 3-tier Zoom LOD, frustum culling, 2D minimap, `module_ref`, wireless `portal_in`/`portal_out`, and `Shift+Click` `reroute` waypoints. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Multi-View & Proto** | Simultaneous Multi-View & ViewModel Board (`⊞ Multi`) | ✅ Implemented | Side-by-side `2-Up`/`3-Up`/`4-Up` live board (`UI + VM`, `Live UI`, `VM & Nodes`) with isolated runtime states, direct ViewModel action triggers, `⇄ Pin Connected`, and route pills. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Multi-View & Proto** | Interactive Connected Prototype Runner (`▶ Proto`) | ✅ Implemented | Navigable multi-screen flows, `Desktop`/`Tablet`/`Mobile` frames, `← Back`/`→ Forward` + breadcrumbs, `Auto-Follow`, Flow Map rail with live shared ViewModels, and inline `+ Connect` route builder. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Multi-View & Proto** | Architectural Stage Lanes & Flow Graph (`⇄ Stages`) | ✅ Implemented | 3-stage Kanban board (`ViewModels`, `Primitives`, `Screens & Flows`) + SVG Workflow Graph + 1-click `◈ Graph` / `⊞ Multi` / `▶ Proto` launchers + Preview `Connected:` strip. | [Ch. 04](./docs/04-multi-view-stages-and-prototype.md) |
| **Debugging** | Dockable State & Invariant Timeline (`⏱ Timeline`) | ✅ Implemented | Full state history snapshots, field-level `Before → After` diffs, per-frame invariants/rules, VCR Play/Pause replay, scrubber, color-coded step pips, time-travel Preview rewind, timeline branching (`⑂ fork`), filters, and `.trace.json` export. | [Ch. 05](./docs/05-debugger-timeline-and-ui-inspector.md) |
| **Debugging** | Omnidirectional Debugger (`⌖ Debug`) & Source Maps | ✅ Implemented | Node & code-gutter breakpoints (`F9`), break-on-invariant-violation, causal Execution Path step-through (`F5`/`F10`) with Canvas step badges (`1..N`) & floating step bar, live Watch expressions, and O(lines) bidirectional SourceMap (`Nodes ⇄ Lean 4 ⇄ HTML ⇄ TSX ⇄ Proofs`). | [Ch. 05](./docs/05-debugger-timeline-and-ui-inspector.md) |
| **Debugging** | Live UI Element Inspector (`⌖ Inspect` / `Alt+Click`) | ✅ Implemented | Pick any rendered Live Preview DOM element to select & trace its View node, connected State/Action nodes, and generated code lines — and highlight bound DOM elements when selecting any node. | [Ch. 05](./docs/05-debugger-timeline-and-ui-inspector.md) |
| **Docking IDE** | State-of-the-Art Pointer Docking (12 Panels) | ✅ Implemented | All 12 panels dockable across 4 zones (`Left`, `Right`, `Bottom`, `Center Split`) + Floating Windows; vertical/horizontal split panes; 60fps pointer drag ghost, geometric drop preview, 5-way dock compass, in-strip tab reordering caret, drag-out-to-float / drag-in-to-dock, tab context menu, double-click zone maximize, and 4 layout presets. | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **UI/UX & Themes** | Industrial Neutral Gray Light / Dark / System Theme | ✅ Implemented | Achromatic graphite dark & drafting-paper light palettes, `light-dark()` + media fallback, FOUC-free boot script, cross-tab sync, 44px zero-overflow topbar, hairline underline tabs, and matte 3px-stripe node cards. | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **CodeGen, CLI & MCP** | Multi-Target CodeGen, CLI & MCP Server (`2025-03-26`) | ✅ Implemented | Generates `.lean`, `.html`, `.tsx`, `lakefile.lean`; `@leanui/cli`; Lean-native `lean/Main.lean`; full `@leanui/mcp-server` (STDIO + HTTP + Vite `/mcp`, 20 tools, 4 resources, 4 templates, 3 prompts, and `🔌 MCP` IDE panel). | [Ch. 07](./docs/07-codegen-cli-and-mcp.md) |

---

## Feature Matrix — Requested Capabilities Not Fully Implemented / Roadmap Gaps

The table below transparently tracks every requested capability that is **partially implemented** or **not yet implemented**, clearly distinguishing what works today from what remains.

| User Request Area | Requested Capability | Status | What Works Today | What Is Not Yet Implemented / Limitation |
| :--- | :--- | :---: | :--- | :--- |
| **Lean 4 Proofs & WASM** | Complex nonlinear / Mathlib tactic proofs in Browser WASM | 🟡 Partial | Client-side Lean 4 WASM (`Init`-only, ~47.7 MiB) proves all linear Nat/Int/Bool/List invariants, A11y, WCAG contrast, and i18n theorems via `omega`/`simp`/`decide`. | Nonlinear arithmetic (`nlinarith`), Mathlib tactics, and external Lean packages are omitted from browser WASM to keep bundle size fast; they require native Lean 4 + Lake. |
| **Lean 4 Proofs & WASM** | Arbitrary user `proof_rule` auto-proof synthesis | 🟡 Partial | Linear inequalities, boolean guards, and bounded properties auto-prove cleanly in Lean 4. | Arbitrary complex/nonlinear/existential user-authored proof rules may not close automatically with `omega`/`simp` and require manual Lean tactic refinement after export. |
| **Lean 4 CodeGen** | Full 41-node parity in pure Lean-native compiler (`lean/Main.lean`) | 🟡 Partial | TypeScript `@leanui/codegen` supports all 41 node kinds for `.lean`, `.html`, and `.tsx`. | Pure Lean-native HTML/JS emitter (`npm run codegen:lean`) currently compiles core example specs (`BoundedCounter`, `CartCalculator`, `ValidatedForm`) rather than all 41 studio widget kinds. |
| **Nodes & Logic Editors** | Full widget rendering inside nested Sub-Programs | 🟡 Partial | Nested Sub-Programs support full graph editing, breadcrumbs, verification, and preview of `container`, `text`, and `button` nodes. | Advanced View widgets (`table`, `list`, `slider`, `accordion`, `modal`) inside a nested Sub-Program preview are not yet rendered recursively (rendered as summary stubs). |
| **Nodes & Logic Editors** | Visual Logic Editor coverage for complex lambdas / nested filters | 🟡 Partial | Visual Logic Node Editor round-trips arithmetic, comparisons, booleans, conditionals, assignments, and collection aggregations. | Complex inline collection filter predicates or multi-branch custom expressions fall back to raw expression text editing. |
| **Large-Scale Solutions** | Joint multi-file Lean 4 `import` proof composition across projects | 🟡 Partial | Static `verifySolution` validates cross-module `module_ref` contracts incrementally; `lakefile.lean` export is supported. | Compiling and mechanically proving cross-module `state_sync` / `event` theorems across multiple generated `.lean` files in a single Lean 4 build is not yet automated. |
| **Large-Scale Solutions** | Local directory / Git-friendly per-module file sync | ⬜ Not Yet Implemented | Full Solutions export/import cleanly as `.leanui-sln.json` and single modules as `.leanui.json`. | Direct browser File System Access API folder sync (reading/writing one file per module directly on disk) is not yet implemented. |
| **Styling & i18n** | Token inheritance, pseudo-state tokens & ICU pluralization | 🟡 Partial | Flat `style` tokens prove WCAG AA contrast; `resource` bundles prove 100% static key coverage across locales. | Nested style inheritance, `:hover`/`:focus` state style tokens, responsive breakpoint style variants, and parameterized ICU message/plural formatting are not yet modeled. |
| **Data Sources & Databases** | Native binary `.accdb` / direct TCP Postgres/MySQL/SQLite wire drivers | 🟡 Partial | Supports live HTTP REST/GraphQL/Hacker News, live Firebase RTDB/Firestore REST + multi-tab `BroadcastChannel` realtime emulator, browser-persisted MS Access/SQL tables (Autonumber PK, FK integrity, inline Auto-Form, `INNER`/`LEFT JOIN` queries, aggregates), and Local CSV/TSV/JSON/NDJSON upload & export. | Direct TCP/binary database drivers (PostgreSQL/MySQL wire protocol, native Microsoft `.accdb` binary files) and OAuth2 token refresh flows require a backend proxy or REST/GraphQL gateway when running inside a browser sandbox. |
| **MCP Support** | MCP tools for Solution workflows, Debugger & Timeline | 🟡 Partial | 20 MCP tools cover presets, graph CRUD, Data Sources & Queries (`list_data_providers`, `query_data_source`), layout, wire trace, WCAG check, static verify, real Lean 4 proof, codegen, and `verify_solution` (over STDIO & HTTP). | Dedicated MCP tools for mutating Solution projects/workflow links, managing debugger breakpoints, or inspecting Timeline state history are not yet exposed (and `/mcp` HTTP is naturally unavailable on static GitHub Pages). |
| **Docking System** | Recursive N-level binary tree splits & OS multi-monitor pop-outs | 🟡 Partial | All 12 panels support 4 dock zones, 2-pane resizable splits per zone, Center Split beside Canvas, 60fps pointer drag with ghost/preview/compass, tab reordering, context menu, and in-viewport Floating Windows. | Arbitrary 3+ nested sub-splits inside a single dock zone (recursive BSP tree), native OS multi-monitor pop-out windows (`window.open`), and closing/hiding individual panels with a `View → Panels` restore checklist are not yet implemented. |
| **Mobile & Touch UX** | Adaptive Responsive Layout (Laptop / Tablet / Mobile) | ✅ Implemented | `100dvh` dynamic viewport, safe-area insets (`env(safe-area-inset-*)`), balanced `901–1180px` tablet 3-column band, container-query dock adaptation, single-row mobile topbar with `⋯` Tools overflow menu & viewport-clamped menus, 6-tab mobile bottom nav (`Sln`, `Add`, `Graph`, `Edit`, `Live`, `Proofs`), auto-collapsed console, full-bleed mobile dialog sheets, stacked Prototype rail, and 44px coarse-pointer touch targets. | [Ch. 06](./docs/06-docking-ide-and-themes.md) |
| **Themes & Accessibility** | Custom theme presets & WCAG AAA High-Contrast mode | 🟡 Partial | Industrial Light, Dark, and System themes with FOUC prevention and cross-tab sync are fully implemented. | Dedicated WCAG AAA High-Contrast mode and user-configurable accent/density presets are not yet implemented. |
| **Debugger & Timeline** | Pre-mutation reducer pause, conditional breakpoints & trace import | 🟡 Partial | Breakpoints pause after transition recording to step node-by-node through the causal execution path (`F5`/`F9`/`F10`), Watches evaluate across timeline frames, and `.trace.json` exports cleanly. | Pausing *before* a state mutation commits, conditional breakpoint expressions (`break when expr`), inline runtime state value editing in the debugger, AST column-level source maps, and importing `.trace.json` for replay are not yet implemented. |
| **Multi-View & Prototype** | Simultaneous side-by-side full Graph Canvas wire editing | 🟡 Partial | `⊞ Multi` runs 2–4+ Live UIs and ViewModels side-by-side with live state, action dispatch, and 1-click jump to edit any module. | Editing **two full interactive node-wire Graph Canvases** side-by-side simultaneously (and dragging a wire directly across two open module canvases) is not yet implemented. |
| **Multi-View & Prototype** | Live reactive cross-module `state_sync` / `event` execution & Prototype export | 🟡 Partial | Prototype Runner navigates connected views with breadcrumbs, viewports, `Auto-Follow` on matching actions, persistent per-module & shared ViewModel states, and inline `+ Connect`. | Automatic reactive cross-module state propagation (Action in Module A automatically mutating State in Module B), explicit `navigateToModuleId` binding in Button Inspector, animated slide/modal route transitions, and exporting an entire connected multi-screen prototype as a single standalone HTML bundle are not yet implemented. |

---

## Zero-Server GitHub Pages Deployment

LeanUI Studio runs **real Lean 4 kernel theorem proving 100% client-side on GitHub Pages with zero backend services**:
- `apps/studio/public/coi-serviceworker.js` enables `SharedArrayBuffer` automatically on static hosts.
- Vite builds with `base: './'` for root domains and `/<repo>/` project subpaths.
- `.github/workflows/pages.yml` builds, tests, caches/fetches `lean-wasm`, and deploys `apps/studio/dist` on push to `main`.
