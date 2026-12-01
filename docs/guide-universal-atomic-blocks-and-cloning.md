# Tutorial 5 · Universal Atomic Blocks & Copy-on-Write Cloning at 10k Scale

In LeanUI, **every single one of the 160 node kinds** is either a **Tier 0 Atomic Primitive** (`43` kinds covering every domain) or a **Complex Block built 100% from Tier 0 Atomic Primitives** (`117` kinds). Even better: **every complex block is editable and cloneable on the fly** using an O(1)-memory **Copy-on-Write (CoW) Prototype Registry** so you can customize any button, card, table, chart, state machine, query, or database schema live while keeping the original immutable blueprint intact as a reference — even across **10,000+ complex nodes**!

---

## Step 1 · Explore All 43 Tier 0 Atomic Primitives (`160` Total Kinds)

Open LeanUI Studio and click **`⚛ Atomic`** in the **`Node Palette (160 Kinds)`** (or load the built-in preset **`⚛ Universal Atomic Block Factory & Copy-on-Write Clone Studio`** — `atomic_block_factory_studio`).

Alongside existing math, physics, schema, 2D/3D, document, ribbon, and office atoms, LeanUI now includes the **8 final Tier 0 Atomic Primitives** closing every remaining domain:

| Atom Kind | Domain | What It Composes |
| :--- | :--- | :--- |
| `fsm_state_atom` | ViewModel / FSM | Atomic state & guarded event transition (`state_machine`) |
| `query_op_atom` | Data Queries | Atomic `filter`, `sort`, `project`, `join`, `aggregate`, `limit`, `map` (`data_query`, `datasource`) |
| `style_prop_atom` | Design / CSS | Atomic CSS & token property (`style`, `resource`, all UI views) |
| `ui_event_atom` | UI Controls | Atomic gesture, ARIA role & event binding (`button`, `input`, `slider`, `table`, etc.) |
| `chart_series_atom` | Data Viz | Atomic `bar_mark`, `line_mark`, `point_mark`, `arc_slice`, `axis_tick`, `legend_item` (`chart`, `report_chart`) |
| `lean_axiom_atom` | Lean 4 Proofs | Atomic term, hypothesis, tactic step, axiom, ctor/field (`lean_type`, `lean_def`, `lean_theorem`, `invariant`) |
| `audio_sample_atom` | Audio Media | Atomic PCM frame, biquad tap, delay line, cue marker, FFT bin (`audio_clip`, `audio_editor`) |
| `video_frame_atom` | Video Media | Atomic keyframe, RGBA raster layer, blend pass, chroma mask (`video_clip`, `video_editor`) |

<!-- diagram: tut5-step1-all-atomic-primitives | Step 1 · All 8 Newly Extracted Tier 0 Atomic Primitives & Side-by-Side Original Reference vs Cloned Complex Blocks -->

---

## Step 2 · Clone & Edit Any Complex Block on the Fly (Original Kept as Reference)

Select **`OriginalRefButton`** (or ANY complex block on any canvas — `button`, `card`, `table`, `state_machine`, `chart`, `data_query`, `style`, `lean_theorem`, etc.).

1. In the **Node Inspector**, look at the **`⚛ Atomic Block (Copy-on-Write)`** panel:
   - It shows **`🔒 Shared Immutable Reference (O(1))`** with `Original Ref: proto:button (immutable)` and `3 atoms`.
2. Click **`⧉ Clone & Edit Atoms ↗`** (or click **`↗`** directly on the node card!).
3. Studio performs a **Copy-on-Write clone** onto `node.atomicBlockRef.customAtomicGraph` and opens the block's live **Atomic Sub-Graph** (`ui_atom`, `style_prop_atom`, `ui_event_atom`) along with its tailored **Contextual Atomic Sub-Palette** and live CoW status banner:
   > `✎ Copy-on-Write Clone · Original Ref: proto:button preserved`
4. Add a new `ui_atom` badge or edit a `style_prop_atom` color, then click the root breadcrumb to return.
5. Select the node again: Inspector now shows **`✎ Cloned & Editable (+1 / ~0 / -0 vs Ref)`** — and the canonical `proto:button` reference (used by `OriginalRefButton` and every other button in your solution) is **100% untouched**!
6. Click **`↺ Reset Ref`** at any time to revert cleanly back to the untouched original reference prototype in O(1).

<!-- diagram: tut5-step2-cow-clone-on-the-fly | Step 2 · Studio Inspector Copy-on-Write Controls: Clone & Edit Atoms, Live Diff vs Original Ref & One-Click Reset -->

---

## Step 3 · Fork Reusable Variants & Scale to 10,000+ Complex Blocks in O(1) Memory

Once you customize a cloned complex block on the fly, click **`★ Save Variant`** in the Inspector (or call `forkComplexBlockAsReusableVariant(node, 'GlowPrimaryButton')` in code):

- LeanUI registers a new frozen immutable prototype `proto:custom:glowprimarybutton` in `defaultAtomicBlockRegistry`, recording `derivedFromId: 'proto:button'` while keeping `proto:button` pristine!
- You can stamp **10,000+ instances** of `proto:button` or `proto:custom:glowprimarybutton` via `defaultAtomicBlockRegistry.instantiate(...)` — all 10,000 share the single frozen prototype (`~60 bytes` per `atomicBlockRef`) with WeakMap O(1) resolution caching and **zero** redundant sub-graph duplication!

<!-- diagram: tut5-step3-reusable-variant-10k | Step 3 · Large-Scale 10,000+ Instance Architecture: O(1) Shared Frozen Prototypes + Lazy Sparse/Full CoW Clones -->

---

## Step 4 · Formal Lean 4 Reference-Preservation Proofs & 5-Target CodeGen

Every Copy-on-Write cloned complex block is statically verified (`COW001`–`COW003` + `ATM004`) and exported across all 5 maintained CodeGen targets:
- **Lean 4**: emits `AtomicBlockRefSpec`, `cowBlock_*_atomic_nonempty`, and `theorem cowBlock_<name>_preserves_ref : cowBlock_<name>.clonedFromId.length > 0 := by decide`!
- **React TSX / Standalone HTML / Uno 7 C# / FerroUI Rust**: emit the `AtomicBlockRefSpec` catalog plus `cloneAtomicBlockVariant` / `CloneOnTheFly` / `clone_cow_block` runtime helpers.

<!-- diagram: tut5-step4-cow-lean4-codegen | Step 4 · Formal Lean 4 Reference-Preservation Theorems (COW001-003) & Full 5-Target CodeGen Output -->
