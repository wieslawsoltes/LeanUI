# Chapter 4 · Embedded Lean 4 Proofs, Compiler Self-Proofs & GraphIR

`.lui` is built from the ground up on **machine-checked Lean 4 formal verification**. Every `.lui` program doesn't just describe a UI or state graph — it carries embedded Lean 4 theorems AND automatically generates formal proofs certifying **the `.lui` compiler itself, the SSA GraphIR lowering, and Proof-Carrying LLVM IR**.

<!-- diagram: lui-compiler-proof-pipeline | Full .lui Compilation & Formal Proof Pipeline: .lui AST → 8 Compiler Self-Proofs → 7 SSA GraphIR Theorems → Proof-Carrying LLVM IR & 45 Targets -->

---

## 1. Authoring Embedded Lean 4 Proofs Inside `.lui`

You can embed full Lean 4 types, pure definitions, theorems, invariants, and Hoare-triple proof rules directly alongside your UI nodes in the same `.lui` file:

```lui
graph VerifiedThermostat {
  -- 1. Custom Lean 4 inductive type
  lean_type HvacMode {
    declKind: "inductive"
    body: "| off\n| heating\n| cooling"
    derivingList: "Repr, BEq, DecidableEq"
  } @id(lt_mode)

  -- 2. Verified pure helper function (bridged to runtime via appExpr)
  lean_def clampTemp {
    params: "(t : Nat)"
    returnType: "Nat"
    body: "if t < 16 then 16 else if t > 30 then 30 else t"
    attributes: "@[simp]"
    appExpr: "t < 16 ? 16 : (t > 30 ? 30 : t)"
  } @id(ld_clamp)

  -- 3. Standalone machine-checked Lean 4 theorem
  lean_theorem clampTemp_in_range {
    params: "(t : Nat)"
    statement: "16 ≤ clampTemp t ∧ clampTemp t ≤ 30"
    proofMode: "tactic"
    tactics: "simp only [clampTemp]\nsplit <;> try split <;> omega"
  } @id(thm_range)

  -- 4. ViewModel state, safety invariant & Hoare-triple proof rule
  state targetTemp : Nat = 22 @id(st_temp)
  invariant safeRange = targetTemp >= 16 && targetTemp <= 30 @id(inv_range)

  action Warmer {
    expr: "targetTemp = clampTemp(targetTemp + 1)"
  } @id(act_warm)

  proof_rule hoare_warmer_safe {
    ruleKind: "transition"
    targetActionName: "Warmer"
    preconditionExpr: "targetTemp >= 16 && targetTemp <= 30"
    expr: "targetTemp >= 16 && targetTemp <= 30"
    description: "Hoare triple certifying Warmer keeps targetTemp inside [16, 30]"
  } @id(pr_warm)

  wire st_temp.val -> inv_range.check
  wire act_warm.effect -> st_temp.mutate
}
```

### 1.1 Key Properties of Lean 4 Proof Declarations

| Declaration | Important Properties |
| :--- | :--- |
| **`lean_type`** | `declKind` (`"inductive"`, `"structure"`, `"abbrev"`), `typeParams`, `body`, `derivingList`, `docComment` |
| **`lean_def`** | `declKind` (`"def"`), `params`, `returnType`, `body`, `attributes` (`"@[simp]"`), `appExpr` (JS/runtime mirror), `docComment` |
| **`lean_theorem`** | `declKind` (`"theorem"`, `"lemma"`, `"example"`), `params`, `statement`, `proofMode` (`"tactic"` or `"term"`), `tactics`, `description` |
| **`proof_rule`** | `ruleKind` (`"transition"`, `"view_constraint"`, `"invariant"`, `"reachability"`), `targetActionName`, `preconditionExpr`, `expr`, `witnessActions`, `description` |

---

## 2. The 8 Machine-Checked `.lui` Compiler Self-Proofs

Calling `generateLuiCompilerLeanProof(source)` or `compileLuiFullPipeline(source)` emits a standalone, **`Init`-only** Lean 4 module (`*_lui_compiler_proof.lean` — **zero Mathlib dependencies, zero `sorry`**, verifiable in both browser Lean 4 WASM and native `lake`).

### 2.1 Formal Certificate Data Structures

```lean
structure LuiNodeCert where
  id           : String
  kind         : String
  registered   : Bool
  atomicBacked : Bool
  roundTripOk  : Bool
  lspIndexed   : Bool
  deriving Repr, BEq, DecidableEq

structure LuiWireCert where
  id             : String
  endpointsValid : Bool
  portTypeSound  : Bool
  roundTripOk    : Bool
  deriving Repr, BEq, DecidableEq
```

### 2.2 All 8 Certified Compiler Theorems

$$
\forall G \in \text{SpecGraph},\quad \text{compile}(\text{print}(G)).\text{nodes} = G.\text{nodes} \;\land\; \text{compile}(\text{print}(G)).\text{edges} = G.\text{edges}
$$

$$
\forall w \in \text{Wires}(G),\quad \text{EndpointsExist}(w) \;\land\; \text{PortCompat}(w.\text{from}, w.\text{to})
$$

$$
\forall n \in \text{AST},\quad n.\text{kind} \in \text{Catalog}(246) \;\land\; (\text{Tier0Atomic}(n) \lor \text{AtomicBacked}(n)) \;\land\; \exists s \in \text{SourceMap},\; \text{LSPIndexed}(n, s)
$$

| # | Theorem Name | Formal Obligation | Proof Term |
| :-: | :--- | :--- | :--- |
| 1 | **`lui_lex_parse_clean`** | `parseErrorCount = 0` | `rfl` |
| 2 | **`lui_all_node_kinds_valid`** | `allKindsValid compiledNodes = true` (every kind ∈ 246 catalog) | `by decide` |
| 3 | **`lui_all_nodes_atomic_backed`** | `allAtomicBacked compiledNodes = true` (Rule 8 stratification) | `by decide` |
| 4 | **`lui_wire_port_types_sound`** | `allWiresTypeSound compiledWires = true` (`LUI005`/`006`/`007` = 0) | `by decide` |
| 5 | **`lui_roundtrip_node_bijection`** | `roundTripNodeBijection compiledNodes = true` | `by decide` |
| 6 | **`lui_roundtrip_wire_bijection`** | `roundTripWireBijection compiledWires = true` | `by decide` |
| 7 | **`lui_lsp_source_map_complete`** | `lspSourceMapComplete compiledNodes = true` | `by decide` |
| 8 | **`lui_compiler_pipeline_certified`** | `luiCompilerPipelineCertified = true` (master conjunction) | `by decide` |

> [!NOTE]
> When a `.lui` buffer contains an intentional fault (e.g., an unknown NodeKind or incompatible wire), the proof generator emits the dual **counterexample theorem** (`lui_unknown_node_kind_detected`, `lui_wire_port_error_detected`, `lui_compiler_pipeline_rejected`) rather than silently succeeding or emitting `sorry`.

---

## 3. Canonical SSA `GraphIR` (7 Structural Theorems) & Proof-Carrying LLVM IR

`compileLuiFullPipeline(source)` immediately lowers the compiled `SpecGraph` through **three additional verification layers**:

1. **Canonical SSA `GraphIR` (`lowerSpecGraphToGraphIr` + `convertGraphIrToLean`)** — certifies 7 structural theorems in Lean 4:
   - `graph_ir_unique_node_ids` — No duplicate node identifiers
   - `graph_ir_endpoints_closed` — Every edge connects existing nodes
   - `graph_ir_port_types_sound` — Every SSA edge satisfies `isPortCompatible`
   - `graph_ir_acyclic_by_rank` — Pure dataflow DAG has a strict topological rank order (`rank(u) < rank(v)`)
   - `graph_ir_ssa_unique` — Every SSA register `%v_i` is assigned at most once
   - `graph_ir_ownership_safe` — Linear allocation ledger has 0 use-after-free, 0 double-free, 0 leaks
   - `graph_ir_budget_bounded` — Static stack ceiling ≤ 512 bytes (eBPF compatible) and bounded DAG WCET cycles

2. **Proof-Carrying LLVM IR (`llvm_ir` target with `proofCarryingProfile: 'proof_carrying_assume'`)**:
   - Emits Lean 4-proved invariants as `@llvm.assume(i1 ...)` hints, `nsw`/`nuw` arithmetic flags, and `inbounds` GEP bounds.
   - Verified end-to-end by **Alive2-style BitVec 64 Translation Validation** (`src ⊑ tgt`), **Constant-Time Crypto Taint Analysis (`LLVM013`–`015`)**, **eBPF/WCET Resource Bounds (`LLVM016`–`018`)**, and **Osprey-style `IrToLean` Ownership Proofs**.

3. **All 45 CodeGen Targets**:
   - Because `.lui` compiles directly into a canonical `SpecGraph`, every `.lui` file exports cleanly to **Lean 4, Osprey, Raw LLVM IR, React, Vue 3, Angular 19, Svelte 5, Solid, Next.js 15, Flutter, SwiftUI, Kotlin Compose, .NET (WinUI/WPF/MAUI/Uno), FerroUI (Rust), Qt 6, GTK 4, Delphi, Tcl/Tk, 7 TUI frameworks, Win32 ASM, COBOL, Fortran**, and more!

---

## Next Chapter

Continue to **[Chapter 5 · Complete Diagnostics Reference (`LUI001`–`LUI012`) & Quick Fixes](./05-diagnostics-and-troubleshooting.md)** →
