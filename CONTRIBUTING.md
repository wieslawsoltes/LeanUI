# Contributing to LeanUI — Mandatory Architectural & Documentation Rules

Welcome to **LeanUI**! Every feature, subsystem, node kind, and documentation page in this repository MUST follow the **8 Mandatory Rules** defined below. Pull requests and automated agent contributions are reviewed against these invariants before merging.

---

## Rule 1 · Atomic-First Bottom-Up Stratification (Mandatory for ALL Subsystems)

**Every feature in LeanUI MUST be built from the lowest-level atomic graph primitives upward into higher-level composite abstractions and interactive view surfaces.** Monolithic black-box nodes without atomic building blocks are forbidden.

```text
  TIER 0 · ATOMIC PRIMITIVES         TIER 1 · COMPOSITE / SUB-PROGRAM      TIER 2 · INTERACTIVE VIEW
  ┌────────────────────────────┐     ┌────────────────────────────────┐    ┌───────────────────────────┐
  │ Math: math_const, math_op  │────▶│ physics_force, physics_body    │───▶│ physics_world             │
  │ 2D: draw_cmd_2d            │────▶│ draw_group_2d, shape_2d, ctx   │───▶│ canvas_2d                 │
  │ 3D: mesh_vertex_3d,        │────▶│ model_3d, material_3d,         │───▶│ viewport_3d               │
  │     shader_op_3d           │     │ transform_3d, camera_3d        │    │                           │
  │ Media: audio_osc,          │────▶│ audio_clip, audio_dsp,         │───▶│ audio_editor,             │
  │        video_pixel_op      │     │ video_clip, video_dsp          │    │ video_editor              │
  │ RichDoc: doc_inline,       │────▶│ doc_section, doc_paragraph,    │───▶│ rich_document             │
  │   doc_list_item, row, style│     │ doc_table, doc_callout, frag   │    │                           │
  │ Ribbon: ribbon_command     │────▶│ ribbon_button, gallery, grp/tab│───▶│ ribbon                    │
  │ Office/Forms: office_cell, │────▶│ report_field/band, form_field, │───▶│ report_document,          │
  │   office_run, form_rule    │     │ office_sheet/slide/section     │    │ form_builder, office_doc  │
  │ Domain/DI: domain_field,   │────▶│ domain_entity, db_mapping,     │───▶│ ViewModel & Live Views    │
  │   db_column, method, bind  │     │ service_class, di_container    │    │                           │
  │ UI: ui_atom, tpl_part      │────▶│ control_template, container    │───▶│ templated_control / Views │
  └────────────────────────────┘     └────────────────────────────────┘    └───────────────────────────┘
```

1. **Always start at Tier 0 (Atomic)**: Before introducing a high-level engine or widget (e.g. a Physics Engine, 3D Mesh, Audio Synthesizer, Video Filter, Excel Sheet, or Form), first expose its lowest-level pure graph nodes (`math_const`, `math_op`, `mesh_vertex_3d`, `shader_op_3d`, `audio_osc`, `video_pixel_op`, `office_cell`, `office_run`, `form_rule`, `ui_atom`, etc.).
2. **Compose Tier 1 & Tier 2 via Typed Ports & Sub-Programs (`↗`)**: Higher-level nodes MUST accept atomic child nodes through strongly typed ports AND/OR support embedded drill-down `subGraph` editing + bidirectional `⇄ To Nodes` conversion.
3. **Reusable `SubProgram` Exports**: Generic `subprogram` nodes must export typed domain ports (`math`, `force`, `body`, `draw`, `scene`, `doc`, `band`, `form`, `office`, `service`, `model`) so any atomic circuit can be packaged and reused across modules.

---

## Rule 2 · Main Palette, Tier Filters & Contextual Sub-Palettes Parity

Every node kind (Tier 0 Atomic, Tier 1 Composite, and Tier 2 View) MUST be registered in **all four** Studio authoring surfaces:

1. **Main Node Palette (`#panel-palette` in `apps/studio/index.html`)** — grouped by domain, labeled with accurate kind count, tagged with `data-tier="atomic" | "composite" | "view"`, and searchable via `#paletteSearchInput` + Tier Filter chips.
2. **Contextual Sub-Palettes (`CONTEXTUAL_SUB_PALETTES` in `packages/core/src/physics/index.ts`)** — whenever a user drills into ANY container sub-program (`↗`), Studio MUST display a pinned Contextual Sub-Palette recommending the exact atomic and child node kinds for that scope with full click-to-add and drag-and-drop support.
3. **`+ Node` Toolbar Menu (`#quickAddMenu`)** and **Property Inspector (`apps/studio/src/ui/inspector.ts`)** with full property editing, `↗` sub-program entry, `⇄ To Nodes` conversion, and `ƒ` Visual Logic Editor where expressions exist.
4. **Canvas & Live Preview (`canvas.ts`, `preview.ts`, `module-live-renderer.ts`)** so every node works across Graph, Flow, Scratchpad, Multi-View, and Prototype modes.

---

## Rule 3 · Full Core + Verifier + ALL 5 Maintained CodeGen Targets Parity

Every new feature or node kind MUST be implemented completely across **all maintained packages** before completion:

| Layer | Package(s) | Mandatory Requirement |
| :--- | :--- | :--- |
| **Core Model & Runtime** | `@leanui/core` | Types (`types.ts`), Typed Ports (`ports.ts`), Default Factory (`operations.ts`), Auto-Layout Rank (`layout.ts`), Runtime Evaluator, and Bidirectional `toSubGraph` Converter |
| **Static & Formal Verifier** | `@leanui/verifier` | Domain-specific diagnostic codes (e.g. `PHY001`–`PHY003`, `ATM001`–`ATM003`, `RPT`/`FRM`/`OFF`, `DI`/`DOM`/`ORM`) + summary counters |
| **Lean 4 CodeGen** | `@leanui/codegen-lean` | Typed Lean 4 structures + **decidable theorems** (`by decide` / `by omega`) proving domain invariants |
| **React TSX CodeGen** | `@leanui/codegen-react` | Strongly typed interactive React TSX components & runtime helpers |
| **Standalone HTML CodeGen** | `@leanui/codegen-html` | Zero-dependency self-contained HTML/CSS/JS output |
| **Uno 7 Platform (C#)** | `@leanui/codegen-uno-reactor` | C# MVUX/Markup views, records & engine helpers |
| **FerroUI (Rust)** | `@leanui/codegen-ferroui` | Idiomatic Rust structs, validators & `rsx!`/builder views |
| **SVG Diagrams** | `@leanui/codegen-diagrams` | Badge label, color & clean/current diagram rendering in `diagram-svg.ts` |

---

## Rule 4 · Granular Per-Node Documentation Split by Category

Every single node kind MUST be documented in its category sub-chapter under **`docs/nodes/`**:

- `docs/nodes/01-viewmodel-state-logic.md`
- `docs/nodes/02-lean4-formal-proofs.md`
- `docs/nodes/03-data-domain-orm-di.md`
- `docs/nodes/04-ui-layout-navigation-controls.md`
- `docs/nodes/05-design-templates-resources.md`
- `docs/nodes/06-math-and-physics-engine.md`
- `docs/nodes/07-graphics-2d-3d-primitives.md`
- `docs/nodes/08-rich-text-documents.md`
- `docs/nodes/09-media-audio-video-dsp.md`
- `docs/nodes/10-office-ribbon-controls.md`
- `docs/nodes/11-reporting-forms-office-openxml.md`
- `docs/nodes/12-dcs-scada-hmi-industrial.md`
- `docs/nodes/13-shaders-webgpu-webgl-gpu-pipeline.md`
- `docs/nodes/14-matrix-dynsys-webgpu.md`
- `docs/nodes/15-vector-design-autolayout-tokens.md`

Each node entry MUST specify: **Tier (`⚛ Atomic` / `◈ Composite` / `▣ View`)**, **Input Ports**, **Output Ports**, **Key Properties**, **Sub-Program / `⇄ To Nodes` support**, **Verifier Rules**, and **5-Target CodeGen notes**.

---

## Rule 5 · Mandatory Real App Snapshots & Guided Annotated Visuals in ALL Documentation

**No guide, tutorial, or technical reference page may ship without live visual snapshots.**

1. Every guide and reference page MUST embed at least one live-rendered Studio app snapshot or annotated graph diagram using the deterministic `<!-- diagram: <id> | <caption> -->` directive compiled by `scripts/build-docs.mjs`.
2. Step-by-step tutorials MUST include progressive multi-step visual snapshots generated in `scripts/doc-tutorial-diagrams.mjs` and/or `scripts/doc-studio-snapshots.mjs` in **both Light and Dark themes** with numbered click/drag/node callout annotations (`annotations` / `interactions`).
3. Never commit hand-drawn stale screenshots when the live SVG generator can render directly from real verified `SpecGraph` presets!

---

## Rule 6 · Showcase Presets & Solution / Project / Item Templates

Every major subsystem MUST provide:
- At least one **built-in verified Showcase Preset** (`packages/core/src/presets/` registered in `PRESETS`, `PRESET_LIST`, and `apps/studio/index.html`) that verifies with **0 errors**.
- Matching **Item, Project, and/or Solution Templates** in `packages/core/src/solution/templates.ts` so users can scaffold full multi-project workspaces in one click.

---

## Rule 7 · Automated Tests, Live Browser E2E & Green CI Before Merging

Before committing or opening a PR, contributors MUST run and pass:
1. Full monorepo build & docs portal build:
   ```bash
   npm run build && node scripts/build-docs.mjs apps/studio/.vite/docs-site
   ```
2. All workspace unit tests (`@leanui/core`, `@leanui/verifier`, all 8 `@leanui/codegen-*` packages, and `@leanui/mcp-server`):
   ```bash
   npm test --workspace=@leanui/core && npm test --workspace=@leanui/verifier && npm run test:codegen && npm test --workspace=@leanui/mcp-server
   ```
3. Live browser E2E check on `http://localhost:5173/` and `http://localhost:5173/docs/` verifying **0 console errors**, **0 uncaught page errors**, interactive Live Preview behavior, Sub-Palette activation inside sub-programs, and visual inspection of generated documentation diagrams.
4. Confirm GitHub Actions CI (`Deploy LeanUI Studio to GitHub Pages`) passes green on push.

---

## Rule 8 · Universal Atomic Composition & Large-Scale Copy-on-Write Cloneable Complex Blocks (Mandatory)

**ALL nodes in LeanUI MUST be either a Tier 0 Atomic Primitive OR a Complex Block composed 100% from Tier 0 Atomic Primitives — and EVERY Complex Block MUST be editable and cloneable on the fly while preserving the original as an immutable reference at 10,000+ node scale.**

1. **Zero Unbacked Complex Nodes (`100% Atomic Coverage`)**:
   - Every `NodeKind` in `packages/core/src/types.ts` MUST belong to either `TIER0_ATOMIC_NODE_KINDS` (`43` Tier 0 Atomic Primitives covering every domain: State/FSM/Math, Lean 4 Proofs, Data/Schemas/Queries, Domain/ORM/DI/Mocks, Design/Styles/Templates, UI/Events/Charts, 2D/3D Graphics, Rich Text, Audio/Video Media, Office Ribbon, and Reporting/Forms/Office) OR decompose strictly into Tier 0 Atomic Primitives via `decomposeComplexNodeToAtomicGraph(node)` in `packages/core/src/atomic/index.ts`.
   - Canonical prototype blueprints MUST contain **zero** non-atomic nodes (`blueprint.nodes.every(n => isAtomicNodeKind(n.kind))`).
2. **Immutable Reference Prototypes + On-The-Fly Copy-on-Write Cloning**:
   - Original prototypes stored in `AtomicBlockPrototypeRegistry` MUST be deeply frozen (`Object.freeze`) so editing or cloning a complex block NEVER mutates the original reference.
   - Complex blocks carry a lightweight `atomicBlockRef?: AtomicBlockReference` (`~60 bytes`) linking to their canonical or user-forked prototype (`proto:<kind>` or `proto:custom:<slug>`).
   - Whenever a user clicks **`⧉ Clone & Edit Atoms ↗`** (or drills into any complex block via `↗`), Studio MUST perform **Copy-on-Write** cloning (`cloneComplexBlockOnTheFly`), keeping `clonedFromId` pointing to the untouched original reference, exposing live structural diffs (`diffAtomicBlockAgainstReference`), supporting one-click **`★ Save Variant`** (`forkComplexBlockAsReusableVariant`), and supporting one-click **`↺ Reset Ref`** (`resetComplexBlockToReference`).
3. **Large-Scale O(1) Memory & Speed Requirement (10,000+ Instances)**:
   - Unmodified complex blocks MUST share their canonical or custom prototype by reference (`O(1)` memory per prototype — NEVER eagerly deep-cloning sub-graphs for untouched nodes!).
   - Resolution (`resolveEffectiveAtomicGraph`) MUST use WeakMap/version-keyed memoization so 10,000 shared complex blocks + hundreds of Copy-on-Write cloned variants instantiate, resolve, and verify in well under `250ms`.
4. **Verifier & CodeGen Enforcement**:
   - `@leanui/verifier` MUST enforce `ATM004` (all Tier 0 atomic primitives valid) and `COW001`–`COW003` (valid prototype reference, `clonedFromId` preserved on every clone, non-empty `customAtomicGraph`).
   - All 5 CodeGen targets (Lean 4 decidable `cowBlock_*_preserves_ref` theorems, React TSX, Standalone HTML, Uno 7 C#, and FerroUI Rust) MUST emit Copy-on-Write prototype specs cleanly.


---

## 9. Mandatory UI/UX Visual Hierarchy, Work-Area Dominance & Progressive Disclosure Standard (Rule 9)

Every Studio view, toolbar, panel, stage, dialog, and feature added to LeanUI MUST obey the **9-Point UI/UX Visual Hierarchy Standard** below. Never dump newly requested features onto permanently visible toolbar buttons ("AI button soup").

1. **Work-Area Dominance (`≥ 70%` Focal Area)**:
   - The primary creative work area (Graph Canvas, Vector Design Artboard, or Split Canvas) MUST dominate the viewport immediately on load (`~70%+` of workspace space).
   - Default dock widths MUST remain disciplined (`left <= 232px`, `right <= 300px` without splitting vertically by default, `bottom <= 116px`), and Designer/Graph chrome MUST NOT exceed a single `36px` stage toolbar row.
2. **4-Tier Visual Surface Separation**:
   - Every surface MUST use the semantic tokens in `apps/studio/src/styles/ui-hierarchy.css` so the eye immediately separates tools from content in both Light and Dark themes:
     - `--ui-surface-chrome`: Topbar, Document Tab bar, Single-Row Command Bars, Bottom Console.
     - `--ui-surface-toolbox`: Left draggable Palette / Toolbox & Layer Tree (distinct matte surface with comfortable padding and readable labels).
     - `--ui-surface-inspector`: Right Properties Inspector & Preview dock.
     - `--ui-surface-workarea`: Primary Canvas / Artboard work area.
3. **Zero Multi-Row Wrapping Toolbars (`height: 36px; flex-wrap: nowrap;`)**:
   - Every stage toolbar MUST use the reusable Command Bar system (`apps/studio/src/ui/studio-toolbar.ts` — `renderCommandBarHtml` + `wireCommandBar` + `auditCommandBarErgonomics`).
   - Toolbars MUST remain a single `36px` row at all viewport widths and in Split Mode; lower-priority items (`priority: 3`, then `priority: 2`) automatically collapse into the built-in `⋯` overflow menu via `ResizeObserver`.
4. **3-Tier Action Hierarchy & Progressive Disclosure**:
   - **Tier 1 (Universal Icon-Only Tools)**: Operations every user already recognizes (`Select`, `Pan`, `Undo`, `Redo`, `Grid`, `Guides`, `Zoom`, `Docs`, `?`, `Theme`) use crisp icons + tooltips + keyboard shortcuts — never verbose text pills.
   - **Tier 2 (At Most ONE Primary CTA per Bar)**: Only one button per toolbar may carry primary accent weight (e.g., `λ Prove` in the topbar). Never put 2–4 competing glowing accent buttons side-by-side.
   - **Tier 3 (Menus & On-Demand Drawers for Infrequent / Domain Ops)**: Export formats (`Export ▾`), Primitive insertion (`+ Insert ▾`), Layout/Dock presets (`Layout ▾`), Secondary inspection stages (`Views ▾`), Preferences (`⚙`), and AI prompt bars (`✨ AI` toggleable floating drawer) MUST live behind clean menus or collapsible drawers — NEVER permanently exposed as 4 separate export buttons or an always-visible prompt strip.
5. **Toolbox / Left Palette Ergonomics**:
   - Elements dragged onto the work area belong in the left Toolbox/Palette with generous hit targets, clear labels, category grouping, and distinct background contrast from the canvas.
6. **Viewport-Clamped, Scrollable Context & Toolbar Menus**:
   - Every context menu, dropdown, and anchored toolbar menu MUST use `showStudioContextMenu` / `positionFloatingMenu` (`apps/studio/src/ui/context-menu.ts`), with `flex-shrink: 0` on items, dynamic `max-height`, visible scrollbars, wheel containment (never zooming/panning underlying canvases), and full `↑`/`↓`/`Home`/`End`/`Enter`/`Escape` keyboard navigation.
7. **Command Bar Ergonomics Audit**:
   - All new `CommandBarSpec` definitions MUST pass `auditCommandBarErgonomics(spec)` (`primaryCtaCount <= 1`, `visibleActionCount <= 14`).
8. **Clear First-Glance Focus**:
   - Within 1 second of opening any screen, it MUST be obvious what the tool does, where the user works, and where to drag or act — free of floating tutorial banners permanently covering the canvas.
9. **Documentation Parity**:
   - **Mobile & Small-Screen Usability (`320px–900px`)**: Side rails (Designer Layers/Inspector) MUST auto-collapse and open as mutually exclusive slide-over drawers with `minmax(0, 1fr)` grids on narrow screens; Split Mode MUST stack vertically at `<= 760px`; ALL 14 Studio panels MUST remain reachable via the touch-friendly mobile bottom nav & Panels menu; and ALL `<dialog>` modals MUST adapt to single-column mobile sheets with `≥ 44px` touch targets on coarse pointers.
   - See `docs/guide-ui-ux-hierarchy-and-toolbar-system.md` for full architecture patterns, anti-patterns, and code examples for `studio-toolbar.ts`.

10. **Industrial Grayscale Design System & Universal Non-Diverging Exports (Mandatory)**:
    - **92–95% Achromatic Neutral Grayscale**: All Studio chrome, docks, toolbars, drafting canvases, resting graph nodes, group frames, wires, palette indicators, and Docs Portal chrome MUST use the pure zinc-graphite neutral ramp defined in `apps/studio/src/styles/tokens.css` (Light & Dark modes via `color-scheme: light dark` and `light-dark()`) — **NEVER** blue/purple-tinted slate washes, rainbow node stripes, or decorative gradients.
    - **Color Strictly for Important Signals ("One Color, One Meaning")**: Restrict chromatic colors exclusively to the 4 semantic signals (`--signal-focus`, `--signal-success`, `--signal-warning`, `--signal-danger`) and explicit user-authored `StyleNode` / `DesignVariableAtom` tokens. Always pair color with an icon, badge, or shape (WCAG 1.4.1) and maintain WCAG 2.2 AA/AAA contrast + `@media (forced-colors: active)` support.
    - **Safe Neutral Color Mixing**: Use `color-mix(in oklab, ...)` — never `in oklch` with low-chroma neutrals.
    - **Universal Stock-Default Exports (Zero Unnecessary Theme Bloat)**: Generated code targets (`@leanui/codegen-html`, `@leanui/codegen-react`, `@leanui/codegen-uno-reactor`, `@leanui/codegen-ferroui`) MUST use native stock platform controls by default and MUST NOT emit custom theme frameworks unless explicitly modeled by `StyleNode`/`DesignVariableAtom`/`ControlTemplate` nodes in the graph. Any minimal fallback styling across targets MUST use the exact same coherent industrial neutral palette (`#18181b`, `#ffffff`, `#fafafa`, `#d4d4d8`, `#09090b`, `#15803d`, `#b91c1c`) so outputs never visually diverge.
    - See `docs/guide-industrial-grayscale-design-system.md` for the complete Light & Dark token tables, contrast matrix, and mandatory pre-merge checklist.

11. **Full-Stack Bidirectional Agentic Integration & Revision Control Contract (HARD MANDATORY RULE)**:
    - **Zero Siloed Features**: Every new feature, updated panel, canvas stage, node kind, codegen target, verifier diagnostic, or workflow change in LeanUI MUST integrate **both bottom-to-top (IDE → Agent) and top-to-bottom (Agent → IDE)** — never leaving AI isolated inside a disconnected chat sidebar.
    - **Bottom-to-Top Context Envelope (`AgentContextEnvelope`)**: Every interactive workspace surface (Graph, Vector Designer, Solution Explorer, Inspector, Verification Console, Proofs, Code Panels, Source Control, and any future stage/panel) MUST feed its active selection, diagnostics, and revision state into `buildAgentContextEnvelope` (`packages/core/src/agent/index.ts`) and expose quiet, Rule 9-compliant contextual triggers (`⌘I` inline bar, context menu `Ask Agent…`, diagnostic `Fix`, or header icon trigger) without adding permanent screen clutter.
    - **Top-to-Bottom Reversible `AgentChangeSet` & Visual Feedback**: Every AI/Agent mutation MUST produce a non-destructive, per-hunk reviewable `AgentChangeSet` (`createAgentChangeSet`) that previews visually on the live Canvas/Workbench (`applyCanvasDiffHighlights` / `openGraphDiffDialog`), supports partial/full Accept, Reject, and optional verified Revision Control checkpoints, and jumps/highlights affected nodes or lines on completion.
    - **Revision Control & Visual Diff Coverage (`packages/core/src/vcs/index.ts`)**: Every stateful spec/graph/codegen change MUST participate cleanly in LeanUI's content-addressed Revision Control DAG (`VcsRepositoryState`), per-hunk staging/discarding, 3-way semantic merge, 4-tab Visual Diff Workbench (Graph, Nodes/Props, 5-Target Code Diff + `.patch`, Proofs), and local Git bridge.
    - **MCP & ACP Tool Parity**: Any new domain capability or Studio workflow MUST expose corresponding typed tools in `packages/mcp-server` (`VCS_AGENT_MCP_TOOLS` / `EXTRA_MCP_TOOLS`) so external AI agents and the built-in Studio Agent share one unified contract.
    - **Pre-Merge Enforcement**: PRs that introduce or modify UI panels, nodes, workflows, or code generators without Agentic Context/ChangeSet integration, Visual Diff compatibility, and MCP parity MUST NOT be merged.
    - See `docs/25-agentic-ide-and-context-protocol-reference.md` and `docs/26-revision-control-visual-diff-and-git-reference.md`.

12. **Mandatory Interactive Guided Visual Tutorial, Contextual Feature Help, From-Scratch Labs & Automated Showcase Coverage (Rule 12 — HARD MANDATORY RULE)**:
    - **Zero Undocumented or Un-Guided Features or Samples**: Every new or significantly updated Studio feature — including every `CenterStageMode`, every `DockPanelId`, every language/compiler workbench, every codegen/export workflow, every formal verification visualizer, every IDE tool, AND every built-in `PRESET_LIST` Sample Project — MUST register a complete `FeatureTutorialModule` in `packages/core/src/tutorials/` (`featureTutorialRegistry`) covering ALL FOUR mandatory pillars:
      1. **Deep Interactive Guided Visual Tutorial (`steps`)**: At least `6` concrete visual spotlight steps targeting live Studio DOM selectors (with comma-separated resilient fallbacks), structured **What / Why / How** pedagogical callouts, `liveAppHint` guidance for Live Workspace Assist mode, `prepareActions` (including `build_preset_phase` for from-scratch builds), and optional interactive `tryItActions`.
      2. **Contextual Feature Help (`help`)**: Structured in-IDE help metadata (`summary`, `whenToUse`, `>= 2` `keyConcepts`, `>= 1` keyboard `shortcuts`, `>= 2` `proTips`, `relatedFeatureIds`, and a valid `docsPath` deep-linking to the Docs Portal) accessible from the Learning Hub (`Alt+G`), any Dock Panel menu, the Sample Gallery (`🎓 Build Tour`), and the Command Palette (`⌘K`).
      3. **Automated Interactive Showcase (`showcase`)**: At least `5` timed, narrated `ShowcaseBeat` actions that drive the live IDE hands-free via the ultra-compact draggable/minimizable bottom-right Showcase Mini-Player (`#leanuiShowcaseBar`), animated pointer cursor, and click ripples.
      4. **Dual Workspace Modes & Docs Portal Mirroring**: Every tutorial MUST work safely in both **🧪 Learning Sandbox Mode** (auto-snapshots & restores the user's real live workspace without data loss) and **⚡ Live App Assist Mode** (never overwrites the user's open solution), AND MUST be reflected in the Documentation Portal's **Visual Tutorials & From-Scratch Labs** section (`docs/tutorials/*.md`) with real captured live Studio screenshots (`scripts/generate-tutorial-docs.mjs`).
    - **Rule 9 & Rule 10 Compliance**: Tutorials and showcases MUST open on demand (via `#tutorialsHubBtn`, `Alt+G`, dock menus, Sample Gallery, or `⌘K`) — NEVER via permanent floating banners blocking the 70%+ canvas work area on startup — and MUST strictly follow the Industrial Grayscale Design System in both Light and Dark themes plus mobile responsive layouts.
    - **Machine-Enforced CI Gate (`packages/core/test/tutorials.test.mjs`)**: `featureTutorialRegistry.auditRule12Coverage()` runs automatically on every CI build and verifies `100%` coverage across all `15/15` `CenterStageMode`s, all `12/12` `DockPanelId`s, all `66/66` `PRESET_LIST` Sample Projects, and all registered feature & from-scratch modules (`>= 6` steps, `>= 5` beats). PRs failing Rule 12 coverage MUST NOT be merged.
    - See `docs/guide-guided-tutorials-and-showcases.md` and `docs/tutorials/00-visual-tutorials-hub.md`.
