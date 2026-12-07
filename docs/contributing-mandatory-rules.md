# Contributing & Mandatory Architectural Rules

> [!IMPORTANT]
> This page mirrors LeanUI's root [`CONTRIBUTING.md`](https://github.com/wieslawsoltes/LeanUI/blob/main/CONTRIBUTING.md). Every human contributor and AI agent building features, nodes, CodeGen targets, samples, UI chrome, or documentation in LeanUI MUST satisfy all **9 Mandatory Rules** below.

<!-- diagram: studio-app-overview | Mandatory Full-Stack Parity: Every Atomic & Composite Node Works Across Palette, Contextual Sub-Palettes, Live Preview, Verifier & All 5 CodeGen Targets -->

---

## 1. Atomic-First Bottom-Up Stratification (Rule 1)

Every subsystem in LeanUI MUST start from **Tier 0 Atomic Primitives**, compose upward into **Tier 1 Composite / Sub-Program Nodes**, and culminate in **Tier 2 Interactive View Surfaces**:

| Domain | Tier 0 · Atomic Primitives (`⚛`) | Tier 1 · Composite & Sub-Program (`◈`) | Tier 2 · Interactive View (`▣`) |
| :--- | :--- | :--- | :--- |
| **Math, FSM & ViewModel** | `state`, `fsm_state_atom`, `math_const`, `math_op`, `reroute`, `portal_out`, `portal_in` | `state_machine`, `computed`, `predicate`, `action`, `validator`, `collection`, `physics_force`, `physics_body` | `physics_world` |
| **Lean 4 Proofs** | `lean_axiom_atom` | `lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`, `invariant`, `proof_rule` | Proof Visualizer & Console |
| **Data, Schemas & Custom DBs** | `schema_field`, `schema_relation`, `schema_index`, `data_seed`, `query_op_atom` | `data_schema`, `custom_datasource`, `data_migration`, `datasource`, `data_query` | `db_workbench` |
| **2D / 3D Graphics** | `draw_cmd_2d`, `mesh_vertex_3d`, `shader_op_3d` | `draw_group_2d`, `shape_2d`, `drawing_context`, `model_3d`, `material_3d`, `transform_3d`, `camera_3d`, `light_3d` | `canvas_2d`, `viewport_3d` |
| **Audio & Video DSP** | `audio_osc`, `audio_sample_atom`, `video_pixel_op`, `video_frame_atom` | `audio_clip`, `audio_dsp`, `video_clip`, `video_dsp` | `audio_editor`, `video_editor` |
| **Rich Text Documents** | `doc_inline`, `doc_list_item`, `doc_table_row`, `doc_style` | `doc_section`, `doc_paragraph`, `doc_table`, `doc_callout`, `doc_fragment` | `rich_document` |
| **Office Ribbon** | `ribbon_command` | `ribbon_button`, `ribbon_gallery`, `ribbon_group`, `ribbon_tab` | `ribbon` |
| **Reporting, Forms & Office** | `report_field`, `form_field`, `form_rule`, `office_cell`, `office_run` | `report_band`, `report_chart`, `form_section`, `office_sheet`, `office_slide`, `office_section` | `report_document`, `form_builder`, `office_document` |
| **Domain, ORM & DI/IoC** | `domain_field`, `db_column`, `service_method`, `di_binding`, `mock_stub` | `domain_entity`, `db_mapping`, `service_contract`, `service_class`, `di_container`, `di_module`, `mock_service` | Live ViewModels & Views |
| **UI, Charts, Styles & Templates** | `ui_atom`, `ui_event_atom`, `chart_series_atom`, `style_prop_atom`, `tpl_prop`, `tpl_resource`, `tpl_part`, `tpl_trigger` | `control_template`, `tpl_root`, `style`, `resource` | `templated_control`, `chart` & All UI Controls |

<!-- diagram: tut3-step3-physics-world-studio | Example of Bottom-Up Stratification: Atomic MathConst & MathOp Primitives Driving PhysicsForce, PhysicsBody & Live PhysicsWorld -->

---

## 2. Main Palette & Contextual Sub-Palettes Parity (Rule 2)

- Every node kind MUST be registered in **`#panel-palette`** (searchable + filterable by `All`, `⚛ Atomic`, `◈ Composite`, `▣ Views`), **`#quickAddMenu` (`+ Node`)**, and **`inspector.ts`**.
- Every drillable container (`↗`) MUST register its recommended child/atomic node kinds in **`CONTEXTUAL_SUB_PALETTES`** (`packages/core/src/physics/index.ts`) so Studio automatically pins the exact Sub-Palette whenever a user enters that sub-program!

---

## 3. Core + Verifier + ALL 5 CodeGen Targets + SVG Diagrams Parity (Rule 3)

No feature is complete until it ships across **every maintained package**:
1. **`@leanui/core`** — TypeScript types, typed ports, default factory, layout rank, live runtime evaluator, and bidirectional `toSubGraph` converter.
2. **`@leanui/verifier`** — Static & formal diagnostic rules with dedicated codes (`PHY`/`ATM`/`RPT`/`FRM`/`OFF`/`DI`/`GFX`/`DOC`/`MED`/`RIB`).
3. **All 5 Maintained CodeGen Targets**:
   - **`@leanui/codegen-lean`** (Lean 4 specs + decidable `by decide` / `by omega` theorems)
   - **`@leanui/codegen-react`** (typed React TSX components)
   - **`@leanui/codegen-html`** (zero-dependency standalone HTML/JS)
   - **`@leanui/codegen-uno-reactor`** (Uno Platform 7 C# MVUX/Markup)
   - **`@leanui/codegen-ferroui`** (FerroUI Rust structs & views)
4. **`@leanui/codegen-diagrams`** — Badge label, color & clean/current SVG rendering.

---

## 4. Category-Split Per-Node Documentation (Rule 4)

Every single node kind MUST be documented in its category chapter under **`docs/nodes/`** (11 chapters covering all 160 kinds):
- See **[Node Catalog Hub](./02-graph-editor-and-nodes.md)** and the **Node Reference (11 Chapters)** section in the left sidebar.

---

## 5. Mandatory Real App Snapshots & Guided Annotated Visuals (Rule 5)

**Every guide, tutorial, and technical reference page MUST contain real live-rendered Studio snapshots and/or annotated step-by-step diagrams** via `<!-- diagram: <id> | <caption> -->`:
- Generate Light + Dark SVG pairs automatically in `scripts/doc-studio-snapshots.mjs` and `scripts/doc-tutorial-diagrams.mjs`.
- Annotate interactive workflows with numbered callouts (`annotations` and `interactions`) so readers can follow visually without guessing.

---

## 6. Presets, Templates & End-to-End Verification (Rules 6 & 7)

- Ship verified Showcase Presets (`0 errors`) and Solution / Project / Item Templates.
- Pass all unit tests (`@leanui/core`, `@leanui/verifier`, `test:codegen`, `@leanui/mcp-server`), verify live in the browser (`0 console/page errors`), and confirm GitHub Actions CI passes green!

---

## 7. Universal Atomic Composition & Copy-on-Write Cloneable Complex Blocks (Rule 8 — Mandatory)

**Every single node in LeanUI MUST be atomic or built 100% from Tier 0 Atomic Primitives, and every complex block MUST be editable and cloneable on the fly while preserving the original as an immutable reference at 10,000+ node scale:**

- **Zero Unbacked Complex Kinds**: All `53` Tier 0 Atomic Primitives live in `TIER0_ATOMIC_NODE_KINDS`, and all `131` complex kinds decompose strictly into Tier 0 Atoms via `AtomicBlockPrototypeRegistry.getCanonical(kind)`.
- **Copy-on-Write Immutability**: Canonical and user-forked prototypes are deeply frozen (`Object.freeze`). Clicking **`⧉ Clone & Edit Atoms ↗`** or drilling into ANY complex block via `↗` detaches a mutable clone (`atomicBlockRef.customAtomicGraph`, `clonedFromId`, `isCloned: true`) while leaving the original reference untouched!
- **O(1) Large-Scale Efficiency**: 10,000+ complex blocks share frozen prototypes by reference (`~60 bytes` per `atomicBlockRef`) with WeakMap version-keyed resolution caching, live structural diffs (`diffAtomicBlockAgainstReference`), reusable variant forking (`★ Save Variant`), and one-click reset (`↺ Reset Ref`).
- See **[Tutorial 5 · Universal Atomic Blocks & Copy-on-Write Cloning](./guide-universal-atomic-blocks-and-cloning.md)** and **[Reference · Universal Atomic Blocks & CoW Engine](./21-universal-atomic-blocks-cow-reference.md)**.

<!-- diagram: tut5-step2-cow-clone-on-the-fly | Rule 8 in Action: Copy-on-Write Cloned Complex Block with Live Diff, Reusable Variant Forking & Untouched Immutable Original Reference -->


---

## 8. Visual Hierarchy, Work-Area Dominance & Progressive Disclosure UI/UX Standard (Rule 9 — Mandatory)

Every Studio workspace, toolbar, stage mode, panel, and dialog MUST preserve strict visual hierarchy and NEVER devolve into multi-row "AI button soup":

| Principle | Mandatory Requirement | Reusable Implementation |
| :--- | :--- | :--- |
| **Work-Area Dominance** | Primary Canvas / Artboard MUST command `≥ 70%` of the workspace focus on load; default sidebars stay compact (`left ≤ 232px`, `right ≤ 300px`, `bottom ≤ 116px`). | `apps/studio/src/ui/dock-manager.ts` (`getPresetLayout`) |
| **4-Tier Surface Separation** | Visually separate Chrome (`--ui-surface-chrome`), Draggable Toolbox (`--ui-surface-toolbox`), Inspector (`--ui-surface-inspector`), and Work Area (`--ui-surface-workarea`). | `apps/studio/src/styles/ui-hierarchy.css` |
| **Single-Row `36px` Toolbars** | Toolbars MUST NEVER wrap into 2–4 rows of buttons. Use `renderCommandBarHtml` + `wireCommandBar` with `priority: 1 \| 2 \| 3` automatic `⋯` overflow collapsing. | `apps/studio/src/ui/studio-toolbar.ts` |
| **3-Tier Action Hierarchy** | **Tier 1**: Icon-only common operations (`Select`, `Pan`, `Undo`, `Redo`, `Grid`, `Guides`, `Zoom`). **Tier 2**: At most **1** primary CTA per bar (`primaryCtaCount ≤ 1`). **Tier 3**: Infrequent / domain ops hidden in menus (`+ Insert ▾`, `Export ▾`, `Layout ▾`, `Views ▾`, `⚙`) or on-demand floating drawers (`✨ AI`). | `auditCommandBarErgonomics(spec)` |
| **Scrollable, Clamped Menus** | Every context menu, toolbar popover & dropdown MUST clamp inside the live viewport with `flex-shrink: 0` items, smooth scrolling, wheel containment & keyboard navigation. | `apps/studio/src/ui/context-menu.ts` (`positionFloatingMenu`) |

See the complete guide: **[UI/UX Visual Hierarchy & Reusable Command Bar System →](./guide-ui-ux-hierarchy-and-toolbar-system.md)**.

---

## Rule 10 · Industrial Grayscale Design System & Universal Non-Diverging Exports

LeanUI enforces an **ISA-101 High-Performance HMI + Linear/Geist Industrial Grayscale Design System** across Light and Dark modes, flagship samples, Docs Portal, and all generated code targets:

1. **92–95% Achromatic Neutral Grayscale**: Use pure matte neutral surfaces (`apps/studio/src/styles/tokens.css` & `ui-hierarchy.css`) with zero neon/violet wash, zero rainbow node/palette clutter, and zero decorative gradients.
2. **One Color, One Meaning**: Reserve chromatic signals strictly for **Focus/Selection** (`--signal-focus`), **Verified/Proofs** (`--signal-success`), **Caution/Guarded Actions** (`--signal-warning`), and **Critical Errors/Destructive Actions** (`--signal-danger`). Always pair color with iconography/text (WCAG 1.4.1) and preserve `@media (forced-colors: active)` + AAA contrast.
3. **Unified `16×16` Industrial SVG Icon System (`apps/studio/src/ui/icons.ts`)**: Every new `NodeKind`, dock panel, module kind, layer kind, toolbar action, and context menu item MUST register a matching `16×16` stroke SVG icon (`stroke="currentColor"`, `stroke-width="1.35"`) rather than raw emojis or rainbow dots.
4. **Universal Stock-Default CodeGen**: Generated exports (`HTML`, `React`, `Uno Platform`, `FerroUI`) MUST NOT generate unnecessary theme boilerplate — rely on stock platform controls + explicit graph-modeled styles, and share identical industrial neutral fallbacks so generated targets never diverge.

See the complete specification: **[Industrial Grayscale Design System & Mandatory Rules (Rule 10) →](./guide-industrial-grayscale-design-system.md)**.

---

## Rule 11 · Mandatory Full-Stack Bidirectional Agentic Integration & Revision Control (Hard Rule)

Every new feature, updated panel, stage mode, node kind, diagnostic, or code generator in LeanUI MUST follow the **Bottom-to-Top & Top-to-Bottom Agentic IDE + Revision Control Contract**:

1. **Bottom-to-Top Context (`AgentContextEnvelope`)**: Every interactive surface MUST report its active selection, stage, diagnostics, and revision status into `packages/core/src/agent/index.ts` and offer quiet, non-obstructive contextual Agent triggers (`⌘I` inline command bar, context menu `Ask Agent…`, diagnostic `Fix`, Inspector `Agent` button) with zero permanent toolbar clutter.
2. **Top-to-Bottom Reversible Proposals (`AgentChangeSet`)**: Every AI mutation MUST emit a reviewable, per-hunk `AgentChangeSet` that highlights affected nodes/wires on the live canvas, opens cleanly in the 4-Tab Visual Diff Workbench, supports Accept / Partial Accept / Accept & Checkpoint / Reject, and never mutates graphs silently.
3. **Revision Control, Visual Diff & Git Coverage (`packages/core/src/vcs/index.ts`)**: All graph, property, proof, and 5-target generated code changes MUST diff cleanly across `HEAD`, `Staged`, `Working Tree`, branches (3-way semantic merge), `.patch` exports, and the Local Git Bridge (`#panel-scm`).
4. **MCP / ACP Tool Parity (`packages/mcp-server`)**: Every new capability MUST ship matching MCP tools so external agents and built-in Studio agents share the exact same foundation.

See the complete references:
- **[Bidirectional Agentic IDE & Context Protocol Reference (Rule 11) →](./25-agentic-ide-and-context-protocol-reference.md)**
- **[Revision Control (VCS), Visual Diff Workbench & Local Git Reference →](./26-revision-control-visual-diff-and-git-reference.md)**

---

## Rule 12 · Mandatory Interactive Guided Visual Tutorial, Contextual Feature Help, From-Scratch Labs & Automated Showcase (Hard Rule)

Every feature and built-in sample project in LeanUI Studio — from basic node graph editing to advanced Lean 4 proofs, `.lui` language tooling, LLVM IR verification, Spatial Canvas, 45-platform code generation, and all 66 sample projects — MUST be immediately discoverable and learnable interactively inside the IDE and in the Docs Portal:

| Pillar | Mandatory Requirement | Enforcement |
| :--- | :--- | :--- |
| **1. Deep Guided Visual Tutorial** | Every registered feature & sample MUST include `>= 6` live spotlight coachmark steps targeting real DOM elements with **What / Why / How** callouts, `liveAppHint` guidance, auto-preparation actions (`set_stage`, `focus_dock`, `build_preset_phase`), and interactive `Try It` actions. | `featureTutorialRegistry.auditRule12Coverage()` |
| **2. Contextual Feature Help** | Every feature MUST ship structured in-IDE help (`summary`, `whenToUse`, `keyConcepts`, `shortcuts`, `proTips`, `docsPath`) reachable from the Learning Hub (`Alt+G`), Dock Panel menus, Sample Gallery, and Command Palette (`⌘K`). | `packages/core/test/tutorials.test.mjs` |
| **3. Compact Automated Showcase** | Every feature & sample MUST provide `>= 5` narrated, self-playing `ShowcaseBeat` animations driven through the ultra-compact bottom-right draggable & minimizable Mini-Player (`#leanuiShowcaseBar`) with animated cursor & click ripples. | `packages/core/test/tutorials.test.mjs` |
| **4. 100% Surface & Sample Coverage** | 100% of `CenterStageMode`s (`15/15`), `DockPanelId`s (`12/12`), all `66/66` `PRESET_LIST` Sample Projects, and 6 end-to-end From-Scratch Full-Solution Workshops (`110` total modules) MUST pass CI coverage and mirror into `docs/tutorials/*.md` with captured live Studio screens. | Automated CI Gate (`npm test -w @leanui/core`) |

See the complete guide: **[Interactive Guided Tutorials, Contextual Help & Automated Showcases (Rule 12) →](./guide-guided-tutorials-and-showcases.md)** and the **[Visual Tutorials & From-Scratch Labs Section →](./tutorials-00-visual-tutorials-hub.html)**.
