# 01 · How LeanUI Works: From Visual Graph to Proved Software

Most software teams maintain **five separate artifacts that drift apart over time**: design mockups, architecture diagrams, application state/logic code, automated tests or specifications, and multi-platform UI implementations. **LeanUI collapses all five into one formally typed, executable Intermediate Representation (IR): the `SpecGraph` and `Solution` model.**

When you add a node, wire a typed port, tweak a design token, or edit a Lean 4 invariant in LeanUI, there is **no translation step that can go stale** — the live interactive preview, 3D inspection views, time-travel debugger, static verifier, real Lean 4 theorem prover, and all 5 maintained CodeGen targets read the exact same graph.

<!-- diagram: arch-01-end-to-end-pipeline | How LeanUI Works — Single-Source-of-Truth Loop from Typed SpecGraph to Static/Lean 4 Verification, Live Runtime & 5-Target CodeGen -->

---

## The Core Mental Model: Four Closed-Loop Stages

Every interaction in LeanUI — whether performed by a human engineer dragging nodes in Studio or an AI agent calling MCP / ACP v2 tools — executes inside a deterministic four-stage loop:

| Stage | What Happens | Primary Engine | Latency |
| :--- | :--- | :--- | :--- |
| **1. Author** | Compose typed nodes & ports into a `SpecGraph` (or multi-project `Solution`), optionally drilling into nested `subGraph` Sub-Programs or cloning complex blocks via Copy-on-Write. | `@leanui/core` | Instant (in-memory) |
| **2. Prove** | Run 128 instant static/bounded diagnostic rules across 42 domain families, then compile the graph to Lean 4 and typecheck theorems inside the **real Lean 4.14 kernel** (WebAssembly Worker or native Lake). | `@leanui/verifier`, `@leanui/codegen-lean`, `@leanui/lean-wasm` | `< 10 ms` static · ~1–2 s WASM kernel |
| **3. Execute** | Evaluate expressions, state transitions, physics, GPU shaders, DSP audio/video, industrial DCS PID loops, or Matrix/ODE45 simulations live in the browser with full time-travel history. | `@leanui/core` runtimes + `@leanui/studio` | 60 fps / interactive |
| **4. Ship** | Compile the verified graph into clean, idiomatic artifacts across **5 maintained CodeGen targets**, **6 GPU shader formats**, **Office OpenXML/PDF documents**, and **annotated SVG/PNG/PDF diagrams**. | `@leanui/codegen-*` + `@leanui/cli` | `< 100 ms` |

---

## Anatomy of a Single `SpecGraph`

At its core (`packages/core/src/types.ts`), every module in LeanUI is a plain, serializable TypeScript object containing:

```ts
interface SpecGraph {
  title: string;
  nodes: SpecNode[];     // 196 strongly typed NodeKinds (58 Tier 0 Atomic + 138 Atomic-Backed Complex)
  edges: SpecEdge[];     // Port-to-port wires validated by 45+ typed PortTypes
  groups?: NodeGroup[];  // Semantic visual frames / architectural layers
  breakpoints?: ...;     // Debugger & conditional trace points
  designSystem?: ...;    // WCAG contrast-verified tokens & i18n resource dictionaries
}
```

A **`Solution`** (`packages/core/src/solution/`) organizes anywhere from **1 to 10,000+ `SpecGraph` modules** into nested projects and folders, connected by typed cross-module **`WorkflowLink`** edges (`navigate`, `state_sync`, `event_bus`, `data_feed`, `di_inject`).

<!-- diagram: overview-bounded-counter | Real Live SpecGraph Example — BoundedCounter connecting State, Action Reducer, Computed Guard, Lean 4 Invariant & Reactive View -->

---

## Trace of a Single Edit (Step by Step)

To make "how LeanUI works" concrete, follow what happens the millisecond you change a `state` node's initial value or drag a wire between two ports:

1. **Port Algebra Gate (`packages/core/src/graph/ports.ts`)**: Before a wire even connects, LeanUI checks port direction (`in` vs `out`) and type compatibility across 45+ `PortType` domains (`Nat`, `Bool`, `VNode`, `Style`, `DenseMatrix`, `DynamicSignal`, `ShaderStage`, `DcsSignal`, `DomainEntity`, `ServiceContract`, etc.). Illegal connections are rejected visually at drag time.
2. **Immutable Snapshot & Undo Stack (`apps/studio/src/state.ts`)**: The graph mutation commits cleanly to the centralized reactive store, pushing a lightweight history entry and keeping multi-document tabs and Solution Explorer synchronized.
3. **Instant Verification (`@leanui/verifier`)**: All 128 static & bounded checks run immediately (`< 10 ms`), validating expression types, initial invariant satisfaction, WCAG contrast ratios, relational foreign keys, DI container lifetimes, WebGPU workgroup limits (`≤ 1024`), and algebraic-loop freedom.
4. **Live Multi-Modal Re-Render**:
   - **2D Graph Canvas** re-routes obstacle-avoiding wires and updates live node values.
   - **Live Preview Panel** re-evaluates the pure reducer/runtime (`ExprEngine`, `PhysicsEngine`, `DcsRuntimeEngine`, `Matrix/ODE45 Engine`, WebGPU/WebGL2 surface) and patches the interactive UI.
   - **3D CAD Explode / 3D Orbit / Multi-View / Scratchpad** reflect the exact same change without manual refresh.
5. **On-Demand Lean 4 Kernel Proof (`λ Prove`)**: `@leanui/codegen-lean` deterministically emits a `.lean` module containing `structure State`, `inductive Action`, `def update`, and decidable theorems (`by decide` / `by omega`), then hands it to `@leanui/lean-wasm` running the real Lean 4.14 kernel in a Web Worker — zero server required.
6. **Multi-Target Export**: At any moment, `@leanui/codegen` or `@leanui/cli` compiles the exact same `SpecGraph` into Lean 4, Standalone HTML, React TSX, Uno Platform 7 (C#), or FerroUI (Rust).

---

## Why This Design Matters

| Traditional Workflow | LeanUI Unified Architecture |
| :--- | :--- |
| Hand-written specs & diagrams go out of date within days | Every diagram and proof is generated directly from the live `SpecGraph` |
| Bugs caught late in QA or production | Static checks run in `< 10 ms` + Lean 4 proves invariants mathematically |
| Re-implementing UI & logic separately for Web, .NET & Rust | One verified graph compiles to 5 maintained targets + 6 GPU shader formats |
| Visual builders hit a "black-box ceiling" on complex features | **Rule 1 & Rule 8**: All 196 kinds are built from 58 Tier 0 atomics and are CoW-editable on the fly |
| AI coding agents hallucinate inconsistent files | Agents mutate the typed graph via **54 MCP tools / ACP v2**, gated by the verifier and Lean 4 kernel |

---

## Read the Complete Architecture Series

1. **01 · How LeanUI Works** *(you are here)* — The unified graph mental model and closed-loop execution lifecycle.
2. **[02 · Monorepo & 16-Package System Architecture](./02-monorepo-and-package-architecture.md)** — How all 15 packages and Studio are layered with zero circularity.
3. **[03 · The 196-Node Atomic Graph Engine & O(1) Copy-on-Write](./03-atomic-graph-engine-and-cow.md)** — Bottom-up stratification, frozen prototypes, CoW cloning, routing & layouts.
4. **[04 · Formal Verification: 128 Static Rules & Browser Lean 4 WASM](./04-formal-verification-and-lean4-pipeline.md)** — Inside `@leanui/verifier`, `@leanui/codegen-lean`, WASM Web Workers & native Lake.
5. **[05 · Multi-Target Compilation, WGSL Shaders & WebGPU/SIMD Compute](./05-multi-target-codegen-and-gpu-compute.md)** — How 1 IR compiles to 5 stacks, 6 shader languages & hardware-accelerated math/ODE kernels.
6. **[06 · Inside LeanUI Studio: Docking IDE, 8 Stage Modes & 10k Scale](./06-how-studio-ide-is-built.md)** — Studio's reactive shell, 12 panels, 3D CAD/Orbit views, SpatialGridIndex & docs generator.
7. **[07 · Capabilities Panorama: What LeanUI Enables](./07-capabilities-and-real-world-domains.md)** — All 10 engineering domains unlocked by LeanUI today.
