# 03 · The 196-Node Atomic Graph Engine & O(1) Copy-on-Write

Visual programming tools historically fail in one of two ways: either they only give you tiny low-level boxes (making real apps tedious spaghetti), or they give you rigid high-level black boxes (hitting a wall the moment you need custom behavior).

LeanUI solves this tension through **Atomic-First Bottom-Up Stratification** combined with **O(1) Copy-on-Write (CoW) Prototype Cloning** (`packages/core/src/atomic/index.ts`). Every one of LeanUI's **196 typed `NodeKind`s** belongs to one of three explicit tiers, and **every single higher-level block can be opened, inspected, forked, and modified at the atomic level without mutating the original reference**.

<!-- diagram: arch-03-atomic-stratification-cow | Atomic-First Stratification (58 Tier 0 Primitives → 138 CoW-Cloneable Complex Blocks) & 10,000-Scale Graph Engine Internals -->

---

## The Three-Tier Stratification Model

| Tier | Count | Role | Examples |
| :--- | :---: | :--- | :--- |
| **Tier 0 · `⚛ Atomic`** | **58** | Indivisible pure graph primitives (`TIER0_ATOMIC_NODE_KINDS`). Cannot be decomposed further; serve as the universal instruction set of LeanUI. | `math_const`, `math_op`, `ui_atom`, `style_atom`, `event_atom`, `lean_axiom_atom`, `domain_field`, `db_column`, `draw_cmd_2d`, `mesh_vertex_3d`, `audio_osc`, `video_pixel_op`, `doc_inline`, `office_cell`, `dcs_signal_op_atom`, `dcs_pid_atom`, `shader_expr_atom`, `matrix_array_atom`, `matrix_op_atom`, `compute_gpu_kernel_atom`, `dynsys_signal_atom`, `dynsys_block_atom` |
| **Tier 1 · `◈ Composite`** | **~110** | Domain building blocks composed from Tier 0 primitives via typed ports and/or nested `subGraph` Sub-Programs. | `state`, `action`, `computed`, `fsm`, `domain_entity`, `di_container`, `physics_body`, `model_3d`, `doc_table`, `dcs_control_loop`, `shader_stage`, `matrix_script`, `ode_solver`, `dynsys_model` |
| **Tier 2 · `▣ View`** | **~28** | Interactive live surfaces, workbenches, and multi-channel visualizations wired to Tier 1 models. | `panel`, `table`, `canvas_2d`, `viewport_3d`, `physics_world`, `ribbon`, `rich_document`, `report_document`, `dcs_hmi_mimic`, `shader_canvas_view`, `matrix_workbench_view`, `dynsys_scope_view` |

An automated universal test (`Rule 8 Universal Audit` in `packages/core/test/atomic-cow-blocks.test.mjs`) runs on every CI build and proves that:
1. `58` kinds are registered in `TIER0_ATOMIC_NODE_KINDS`.
2. All `138` remaining kinds have a valid, non-empty, **100% pure Tier 0 atomic decomposition** in the canonical prototype registry.

---

## How O(1) Copy-on-Write (CoW) Cloning Works at 10,000+ Scale

If a 10,000-module enterprise Solution duplicated a 12-node atomic sub-graph inside every button, table, PID controller, or shader stage, memory would explode by 120,000+ redundant nodes. Instead, LeanUI implements **structural sharing with sparse overrides**:

```text
  COMPLEX_BLOCK_PROTOTYPE_REGISTRY (138 Frozen Immutable Prototypes — Allocated ONCE)
  ┌──────────────────────────────────────────────────────────────────────┐
  │ proto["dcs_pid_loop"] = Object.freeze({ nodes: [Tier0...], edges })  │
  └──────────────────────────────────┬───────────────────────────────────┘
                                     │  O(1) pointer reference (0 bytes copied)
            ┌────────────────────────┼────────────────────────┐
            ▼                        ▼                        ▼
   Instance #1 (Unmodified)  Instance #2 (CoW Clone)  Instance #3..10,000
   prototypeRef: "dcs_pid"   prototypeRef: "dcs_pid"  prototypeRef: "dcs_pid"
   overrides: undefined      overrides: {             overrides: undefined
                               nodePatches: { kp: 3.2 }
                             }
```

When a user clicks **`Clone & Edit Internals`** on any complex block in Studio:
1. LeanUI attaches a lightweight `cowClone` delta record (`prototypeRef`, `nodePatches`, `addedNodes`, `removedNodeIds`, `addedEdges`, `removedEdgeIds`) — **never mutating the frozen canonical prototype**.
2. `resolveEffectiveAtomicSubGraph(node)` merges the prototype + sparse delta lazily in O(|overrides|) time.
3. Users can inspect the exact diff (`diffCowClone`), fork the customized block into a new reusable variant (`forkCowVariant`), or click **Reset to Canonical Reference** at any time.
4. Our scale benchmark verifies **10,000 shared complex blocks + 500 live CoW clones resolve in under 200 ms with O(1) prototype memory**.

---

## Typed Port Algebra & Contextual Sub-Palettes

Every `NodeKind` declares exact input and output ports in `packages/core/src/graph/ports.ts` using **45+ semantic `PortType`s** (including `Nat`, `Int`, `Bool`, `String`, `List`, `Event`, `VNode`, `Style`, `Resource`, `DrawCmd`, `Scene3D`, `AudioSignal`, `VideoStream`, `DocNode`, `ReportBand`, `OfficePart`, `DomainEntity`, `ServiceContract`, `DcsSignal`, `ShaderStage`, `GpuBuffer`, `DenseMatrix`, `NumericWorkspace`, `ComputeKernel`, `DynamicSignal`, `DynSysModel`).

- **Drag-Time Type Checking**: `isPortCompatible(sourcePort, targetPort)` validates connections before an edge can drop, preventing invalid cross-domain wiring.
- **Bidirectional `⇄ To Nodes` & `↗` Drill-Down**: Any composite node (such as an expression, rich-text document, 2D drawing context, DI container, shader pipeline, or matrix script) can expand into an editable nested `subGraph`.
- **Contextual Sub-Palettes (`packages/core/src/physics/index.ts`)**: Drilling into a `subGraph` automatically pins a scope-aware sub-palette recommending the exact atomic and child primitives for that domain.

---

## Wire Routing, Auto-Layouts & Spatial Indexing

To keep graphs legible from 5 nodes up to 10,000+ modules, `@leanui/core` ships with three dedicated geometry engines:

1. **Obstacle-Avoiding Wire Router (`packages/core/src/graph/wire-router.ts`)**:
   - Routes wires around node bounding boxes in **Orthogonal**, **Cubic Bezier**, and **Straight** styles.
   - Applies automatic parallel-wire **nudging** (preventing overlapping segments), **crossing bridge hops**, and clean **on-wire signal labels**.
   - Supports live **wire insertion**: drop any node onto an existing wire to split and auto-connect it, or insert pass-through **Reroutes** and **Portals**.
2. **5 Deterministic Auto-Layouts (`packages/core/src/graph/layout.ts`)**:
   - **Layered DAG** (Sugiyama-style topological rank assignment), **Grid**, **Force-Directed**, **Radial**, and **Architectural Grouped** — all **size-aware** to respect custom 8-handle resized nodes and inline live previews.
3. **Hyper-Scale Indexing (`packages/core/src/solution/scale-index.ts`)**:
   - **`SpatialGridIndex`**: Buckets nodes into fixed spatial cells so hit-testing, marquee selection, and viewport culling stay **O(1)** even with thousands of nodes on an infinite `-∞..+∞` canvas.
   - **`SolutionGraphIndex`**: Precomputes cross-module adjacency, reachability, folder clusters, and cycle checks across 10,000+ modules in milliseconds.

---

**Next in series:** [04 · Formal Verification: 128 Static Rules & Browser Lean 4 WASM →](./04-formal-verification-and-lean4-pipeline.md)
