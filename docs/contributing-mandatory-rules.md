# Contributing & Mandatory Architectural Rules

> [!IMPORTANT]
> This page mirrors LeanUI's root [`CONTRIBUTING.md`](https://github.com/wieslawsoltes/LeanUI/blob/main/CONTRIBUTING.md). Every human contributor and AI agent building features, nodes, CodeGen targets, samples, or documentation in LeanUI MUST satisfy all **7 Mandatory Rules** below.

<!-- diagram: studio-app-overview | Mandatory Full-Stack Parity: Every Atomic & Composite Node Works Across Palette, Contextual Sub-Palettes, Live Preview, Verifier & All 5 CodeGen Targets -->

---

## 1. Atomic-First Bottom-Up Stratification (Rule 1)

Every subsystem in LeanUI MUST start from **Tier 0 Atomic Primitives**, compose upward into **Tier 1 Composite / Sub-Program Nodes**, and culminate in **Tier 2 Interactive View Surfaces**:

| Domain | Tier 0 · Atomic Primitives (`⚛`) | Tier 1 · Composite & Sub-Program (`◈`) | Tier 2 · Interactive View (`▣`) |
| :--- | :--- | :--- | :--- |
| **Math & Physics** | `math_const`, `math_op` | `physics_force`, `physics_body` | `physics_world` |
| **2D / 3D Graphics** | `draw_cmd_2d`, `mesh_vertex_3d`, `shader_op_3d` | `draw_group_2d`, `shape_2d`, `drawing_context`, `model_3d`, `material_3d`, `transform_3d`, `camera_3d`, `light_3d` | `canvas_2d`, `viewport_3d` |
| **Audio & Video DSP** | `audio_osc`, `video_pixel_op` | `audio_clip`, `audio_dsp`, `video_clip`, `video_dsp` | `audio_editor`, `video_editor` |
| **Rich Text Documents** | `doc_inline`, `doc_list_item`, `doc_table_row`, `doc_style` | `doc_section`, `doc_paragraph`, `doc_table`, `doc_callout`, `doc_fragment` | `rich_document` |
| **Office Ribbon** | `ribbon_command` | `ribbon_button`, `ribbon_gallery`, `ribbon_group`, `ribbon_tab` | `ribbon` |
| **Reporting, Forms & Office** | `report_field`, `form_field`, `form_rule`, `office_cell`, `office_run` | `report_band`, `report_chart`, `form_section`, `office_sheet`, `office_slide`, `office_section` | `report_document`, `form_builder`, `office_document` |
| **Domain, ORM & DI/IoC** | `domain_field`, `db_column`, `service_method`, `di_binding`, `mock_stub` | `domain_entity`, `db_mapping`, `service_contract`, `service_class`, `di_container`, `di_module`, `mock_service` | Live ViewModels & Views |
| **UI & Control Templates** | `ui_atom`, `tpl_prop`, `tpl_resource`, `tpl_part`, `tpl_trigger` | `control_template`, `tpl_root`, `style`, `resource` | `templated_control` & UI Controls |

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

Every single node kind MUST be documented in its category chapter under **`docs/nodes/`** (11 chapters covering all 152 kinds):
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
