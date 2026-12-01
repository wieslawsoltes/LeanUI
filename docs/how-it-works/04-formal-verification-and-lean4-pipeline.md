# 04 · Formal Verification: 128 Static Rules & Browser Lean 4 WASM

Traditional visual builders treat correctness as an afterthought — you only discover broken bindings, contrast violations, cyclic DI containers, or out-of-bounds states after shipping. LeanUI embeds **a three-pass formal verification pipeline** directly into the authoring loop so mathematical guarantees happen *as you build*.

<!-- diagram: arch-04-verification-lean4-wasm | Three-Pass Formal Verification Pipeline — 128 Static/Bounded Rules, Deterministic Lean 4 Compiler & Dual WASM/Native Kernel Execution -->

---

## Pass 1 · Instant Static & Bounded Verifier (`@leanui/verifier`)

On every edit (typically completing in **`< 10 ms`**), `verifyGraph(graph)` and `verifySolution(solution)` run **128 diagnostic rules organized into 42 domain families**:

| Domain Area | Rule Families | What It Guarantees Automatically |
| :--- | :--- | :--- |
| **Core State, Logic & Types** | `TYPE`, `EXPR`, `SYNTAX`, `ACT`, `BIND`, `COLL`, `FSM`, `VAL`, `INIT`, `INV`, `PRED`, `TERM` | Expression type soundness, valid action assignments, bounded initial & step invariant satisfaction, FSM state reachability, and termination guards. |
| **UI, Accessibility & Templates** | `VIEW`, `PROP`, `STYLE`, `RES`, `TPL`, `PORTAL` | WCAG AA/AAA foreground-background contrast ratios, valid `{res:...}` theme token lookups, `ContentPresenter` slot integrity, and portal resolution. |
| **Data, Schemas, ORM & DI/IoC** | `DATA`, `TABLE`, `CDS`, `DOM`, `ORM`, `DI`, `MOCK` | Relational Foreign Key & `CHECK` constraint consistency, non-empty SQL/NoSQL schemas, circular & captive DI lifetime detection (`DI001`–`DI004`), and mock contract coverage. |
| **Docs, Ribbon, Reports & Office** | `DOC`, `RIB`, `RPT`, `FRM`, `OFF`, `RULE` | Valid document hierarchy, Ribbon QAT/command bindings, report band data bindings, form validation rules, and Office OpenXML sheet/slide integrity. |
| **Graphics, Media & Physics** | `GFX`, `MED`, `PHY` | Valid 2D/3D draw & camera bindings, PCM/RGBA DSP parameter bounds, positive rigid-body mass, and non-zero physics timestep safety. |
| **Universal Atomic & CoW** | `ATM`, `COW` | Tier 0 decomposition completeness, valid `prototypeRef` pointers, non-corrupted sparse override deltas, and immutable reference preservation (`COW001`–`COW003`). |
| **Industrial DCS & GPU Shaders** | `DCS`, `SHD` | PID gain & sample-time bounds, ISA-18.2 alarm hi/lo ordering, SIL-3 interlock wiring (`DCS001`–`DCS004`), and WebGPU `@workgroup_size` ≤ 1024 + binding checks (`SHD001`–`SHD004`). |
| **Matrix & Dynamic Systems** | `MAT`, `DYN` | Matrix dimension bounds (`1 ≤ rows, cols ≤ 4096`), WebGPU tile/workgroup bounds, memory ceilings (`MAT001`–`MAT003`), ODE solver `stopTime > startTime`, `fixedStep > 0`, saturation `upper > lower`, and zero algebraic loops (`DYN001`–`DYN003`). |
| **Lean 4 Proof Nodes** | `LEAN`, `PROOF` | Syntax & dependency soundness of visual `lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`, and `lean_axiom_atom` nodes. |

At 10,000-module scale, `@leanui/verifier` hashes canonical module signatures so identical or unmodified modules reuse cached verification results cleanly.

---

## Pass 2 · Deterministic Lean 4 Compiler (`@leanui/codegen-lean`)

Clicking **`λ Prove`** (or running `leanui --verify-lean`) compiles the `SpecGraph` into a self-contained **Lean 4.14** specification:

```lean
namespace LeanUI

structure State where
  count : Nat
  maxLimit : Nat
  deriving Repr, DecidableEq

inductive Action where
  | increment
  | decrement
  deriving Repr, DecidableEq

def initState : State := { count := 0, maxLimit := 10 }

def update (s : State) (a : Action) : State :=
  match a with
  | .increment => if s.count < s.maxLimit then { s with count := s.count + 1 } else s
  | .decrement => if s.count > 0 then { s with count := s.count - 1 } else s

theorem inv_init : initState.count <= initState.maxLimit := by decide

theorem inv_preserved (s : State) (a : Action)
    (h : s.count <= s.maxLimit) :
    (update s a).count <= (update s a).maxLimit := by
  cases a <;> simp [update] <;> split <;> omega

end LeanUI
```

Beyond state machines, `@leanui/codegen-lean` automatically emits **decidable domain theorems (`by decide`)** for every active subsystem in the graph — proving matrix dimensions are positive, WebGPU compute workgroups obey hardware limits, ODE batch sweeps stay bounded, CoW clones preserve canonical prototypes, and industrial DCS safety thresholds stay strictly ordered.

---

## Pass 3 · Real Lean 4.14 Kernel Execution (Browser WASM + Native Lake)

LeanUI never fakes theorem proving with regexes or mocks. Both execution paths run the **genuine Lean 4.14 compiler & typechecking kernel**:

### 1. Zero-Backend Browser WebAssembly (`@leanui/lean-wasm`)
- Loads the compiled Lean 4.14 WebAssembly binary + compressed `Init` `.olean` library (~47 MiB, cached in browser storage / served from GitHub Pages).
- Runs inside a dedicated **Web Worker** so the 60 fps Studio canvas never freezes during proof checking.
- Streams exact Lean 4 line/column diagnostics, goal states, and tactic errors back to the Studio Console, Node Inspector, and **5-Mode Proof Visualizer** (Proof Tree, Dependency DAG, Tactic Stepper, Invariant Matrix, Raw Lean 4).

### 2. Native Lake Bridge (`@leanui/lean-server`)
- Connects Studio, `@leanui/cli`, or `@leanui/mcp-server` to a local `elan` / `lake` toolchain when you need full **Mathlib**, native multi-core speed, or CI gate verification (`npm run verify:lean`).
- Because both WASM and Native Lake check the exact same emitted `.lean` file, proofs verified in the browser remain 100% reproducible in native CI.

---

**Next in series:** [05 · Multi-Target Compilation, WGSL Shaders & WebGPU/SIMD Compute →](./05-multi-target-codegen-and-gpu-compute.md)
