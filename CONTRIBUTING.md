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
