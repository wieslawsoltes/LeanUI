# LLVM IR → Lean 4 Converter (`IrToLean`) & Self-Verifying SSA Graph IR

Inspired by Osprey's **`IrToLean`** (`[IR-LEAN]` / `LlvmSubset`) verification pipeline, LeanUI now provides two tightly integrated formal IR-to-Lean engines:

1. **Universal LLVM IR → Lean 4 Converter (`convertLlvmIrToLean`)**: Translates **any** arbitrary LLVM IR (`.ll`) program — whether compiled from a LeanUI graph or authored externally in C, Rust, Clang, or Osprey — into an executable Lean 4 `LlvmSubset` specification with an **Allocation-Ledger Memory & Ownership Model**.
2. **Self-Verifying SSA Node Graph IR (`lowerSpecGraphToGraphIr` + `convertGraphIrToLean`)**: Lowers the LeanUI **Node Graph itself** into a canonical typed SSA intermediate representation (`GraphIR`) and proves graph well-formedness, port type soundness, Kahn topological DAG acyclicity, SSA single-assignment, and slot ownership directly inside the **real Lean 4 kernel** with zero `sorry`s.

$$
\mathrm{SpecGraph} \;\xrightarrow{\text{lower}}\; \mathrm{GraphIR} \;\xrightarrow{\text{codegen}}\; \mathrm{LLVM\ IR}\;(.ll) \;\xrightarrow{\mathrm{IrToLean}}\; \mathrm{LlvmSubset}\;(.lean) \;\xrightarrow{\text{Lean 4 Kernel}}\; \mathrm{Q.E.D.}
$$

---

## 1. Self-Verifying SSA Node Graph IR (`GraphIR`)

Every LeanUI `SpecGraph` lowers into a formal `GraphIrModule` that models the graph itself with explicit SSA registers (`%n_<id>`), Kahn topological rank witnesses, port compatibility certificates, and an allocation-ledger for stateful resources (`state`, `collection`, `datasource`).

Calling `convertGraphIrToLean(graph)` emits a standalone, `Init`-only Lean 4 module proving **seven machine-checked theorems** over the graph itself:

| Lean 4 Theorem | Formal Property | What It Guarantees |
| :--- | :--- | :--- |
| `graph_nodes_unique_ids` | $\forall u, v \in V,\; u.\mathrm{idx} \neq v.\mathrm{idx} \to u.\mathrm{id} \neq v.\mathrm{id}$ | Zero colliding node identifiers |
| `graph_edges_endpoints_exist` | $\forall e \in E,\; e.\mathrm{from} \in V \land e.\mathrm{to} \in V$ | Zero dangling wires |
| `graph_ports_type_sound` | $\forall e \in E,\; \mathrm{PortCompat}(e.\mathrm{fromType}, e.\mathrm{toType})$ | Every wire obeys strict port typing |
| `graph_dataflow_acyclic` | $\forall e \in E_{\mathrm{data}},\; \mathrm{rank}(e.\mathrm{from}) < \mathrm{rank}(e.\mathrm{to})$ | Pure dataflow subgraph is a strict DAG (zero cycles) |
| `graph_ssa_single_assignment` | $\forall r \in \mathrm{SSA}(G),\; \mathrm{defCount}(r) = 1$ | Every lowered graph SSA value is defined once |
| `graph_memory_ownership_safe` | $\forall a \in \mathrm{Ledger}(G),\; \mathrm{owned}(a) \land \mathrm{released}(a)$ | Every state/collection/datasource slot is uniquely owned |
| `graph_ir_well_formed` | Conjunction of all 6 theorems | Single kernel certificate for the entire Node Graph |

`graph_ir_well_formed` is also surfaced live in the Studio **`✓ Proofs`** panel Matrix in native MathML notation.

---

## 2. Universal LLVM IR → Lean 4 (`IrToLean` & Allocation-Ledger Memory Model)

Following Osprey's `[IR-LEAN-MEMORY]` and Lean-MLIR's SLLVM model, LeanUI's `IrToLean` represents memory as a **monotonically growing list of allocations** (`AllocRecord`), and represents pointers as `(allocId : Nat, offset : Int)` pairs rather than raw untyped integers:

$$
\mathrm{MemState} := \langle \mathrm{nextId} : \mathbb{N},\; \mathrm{allocs} : \mathrm{List}\;\mathrm{AllocRecord},\; \mathrm{cells} : \mathrm{List}\;(\mathbb{N} \times \mathbb{Z} \times \mathbb{Z}) \rangle
$$

This model makes memory-safety faults immediately decidable both statically and inside executable Lean 4 `execFunc` proofs:

| Diagnostic | Severity | Fault Class | Detection Rule |
| :--- | :--- | :--- | :--- |
| **`LLVM008`** | Error | **Use-After-Free (UAF)** | `load`, `store`, or `getelementptr` through a pointer whose `allocId` was already freed |
| **`LLVM009`** | Error | **Double-Free** | Calling `@free` / `@osprey_free` / `@leanui_free` more than once on the same `allocId` |
| **`LLVM010`** | Error | **Heap Memory Leak** | Heap allocation (`@malloc` / `@osprey_alloc`) neither freed nor transferred via `ret` |
| **`LLVM011`** | Error | **Undefined SSA Register** | SSA operand `%r` used without any definition in the function |
| **`LLVM012`** | Error | **Arithmetic Hazard** | Literal division/remainder by zero (`sdiv`/`udiv`/`srem`/`urem ... 0`) |

### Proved Lean 4 Theorems Emitted per `.ll` Module
Every converted `.ll` file emits a complete `LlvmSubset` Lean 4 proof module with:
- `ir_ssa_well_formed` — SSA single-assignment & dominance check
- `ir_cfg_terminators_valid` — every basic block ends in a valid terminator targeting an existing block
- `ir_memory_ownership_safe` — proves zero UAF, zero double-free, and zero heap leaks (`ownershipLedgerSafe allocLedger = true := by decide`)
- `ir_no_arithmetic_hazards` — proves zero division-by-zero hazards
- `ir_exec_<fn>_safe` — runs the total fuel-bounded Lean 4 interpreter `execFunc` inside the kernel and proves `.fault = none`!
- `ir_graph_refinement_sound` *(for LeanUI graphs)* — certifies `SpecGraph ↔ LLVM IR ↔ Lean 4` translation soundness

---

## 3. Interactive Tooling Across Studio, Terminal CLI & AI Agent MCP

### A. Studio `⚙ Raw LLVM IR, IrToLean & GraphIR Workbench`
Open **Multi-Preview → `⚙ LLVM IR / Lean`** on any project:
- **`λ IR → Lean 4`**: Inspect the live Osprey-style `LlvmSubset` Lean 4 proof module, Allocation-Ledger badge (`0 UAF · 0 Double-Free · 0 Leaks`), MathML theorem cards, and click **`λ Prove in Real Lean 4`** to run the real Lean 4 WASM or Native Lake kernel on the converted IR.
- **`⬡ Graph IR Verify`**: Inspect all 6 Graph Self-Verification theorems in MathML, topological DAG rank metrics, and click **`λ Prove GraphIR in Real Lean 4`** to mechanically verify the Node Graph itself.
- **`✎ Edit Raw IR`**: Load any of 5 built-in arbitrary LLVM IR samples (*Safe Heap Ownership*, *Use-After-Free Bug*, *Double-Free Bug*, *Bounded Saturating Clamp*, *Osprey Escrow Kernel*) — or paste any external `.ll` file from Clang, Rust, or Osprey — and click **`λ Convert to Lean 4 (IrToLean)`**.

### B. Unified Terminal & Desktop CLI (`leanui llvm`)
```bash
# Convert the active module (or ANY external .ll file) to executable Lean 4 via IrToLean
leanui llvm to-lean
leanui llvm to-lean /workspace/external_kernel.ll --out /workspace/proofs/kernel_proof.lean

# Lower the active Node Graph to typed SSA GraphIR and emit self-verification Lean 4 proofs
leanui llvm verify-graph --out /workspace/proofs/graph_ir_verify.lean
```

### C. AI Agent MCP Tools (`@leanui/mcp-server`)
- **`convert_llvm_ir_to_lean`**: Accepts arbitrary `rawIr` (or compiles the active graph), runs `LLVM008`–`LLVM012` ownership analysis, and returns the complete `LlvmSubset` Lean 4 proof module.
- **`verify_graph_ir`**: Lowers the active `SpecGraph` to SSA `GraphIR` and returns all 6 structural checks, the allocation ledger, and the zero-`sorry` Lean 4 self-verification module.

---

## 4. Flagship Showcase Samples

Open **Sample Gallery** (`File → Open Sample`) to explore:
1. **`LLVM IR → Lean 4 Ownership Verifier (Osprey IrToLean)`** (`ir_to_lean_ownership_verifier`) — Models Osprey's monotonic Allocation-Ledger memory ownership invariant (`liveAllocs <= 32 ∧ uafFaults = 0 ∧ doubleFreeFaults = 0`) with a Hoare triple on `HeapFree`, verified end-to-end by Lean 4.
2. **`Self-Verifying SSA Graph IR & Lean 4 Compiler`** (`graph_ir_self_verifier`) — Models multi-stage pure dataflow topological DAG rank ordering (`u < v → u + 1 ≤ v`) and SSA GraphIR lowering verified directly in Lean 4.

---

## 5. Programmatic API (`@leanui/core`)

```ts
import {
  lowerSpecGraphToGraphIr,
  convertGraphIrToLean,
  convertLlvmIrToLean,
  liftLlvmIrToSpecGraph,
  ARBITRARY_LLVM_IR_SAMPLES
} from '@leanui/core';

// 1. Self-verify any LeanUI Node Graph in Lean 4
const graphIr = lowerSpecGraphToGraphIr(specGraph);
const graphProof = convertGraphIrToLean(graphIr);
// -> graphProof.leanCode compiles cleanly in Lean 4 with 0 sorry!

// 2. Verify ANY arbitrary LLVM IR (.ll) program via Osprey-style IrToLean
const irProof = convertLlvmIrToLean(rawLlvmIrText, { moduleName: 'MyKernel' });
console.log(irProof.ownership.memorySafe, irProof.ownership.diagnostics);
// -> irProof.leanCode compiles cleanly in Lean 4 with 0 sorry!

// 3. Lift an external .ll program into a LeanUI SpecGraph
const liftedGraph = liftLlvmIrToSpecGraph(rawLlvmIrText, 'ExternalKernel');
```
