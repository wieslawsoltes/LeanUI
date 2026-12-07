# State-of-the-Art LLVM IR Verification, Proof-Carrying CodeGen & Production Use Cases

> **Bridge between visual reactive UI graphs, low-level LLVM 18+/21 SSA IR, and machine-checked Lean 4 proofs** — bringing **Lean-MLIR**, **Alive2**, **Trail of Bits CT-LLVM**, **Linux eBPF PCC**, and **LLVMTA WCET** workflows directly into LeanUI Studio, CLI, MCP, and CodeGen.

---

## 1. State-of-the-Art Landscape: Experimental & Production Uses of Formal LLVM IR

Across systems compilers, cloud infrastructure, cryptography, and safety-critical embedded software, teams increasingly verify **LLVM IR** rather than high-level source languages or raw machine code. Because LLVM IR is strongly typed, target-independent, and in Static Single Assignment (SSA) form, one formal verification pipeline protects every frontend language and every CPU/WASM backend.

| Ecosystem / System | Maturity | Core Formal Technique | Production / Research Use Case | How LeanUI Integrates It |
| :--- | :--- | :--- | :--- | :--- |
| **Lean-MLIR / Trivet** | Experimental → Production (AWS Trainium / Waimea) | Embedding SSA IR semantics & `BitVec` decision procedures inside the Lean 4 kernel | Certifying AI accelerator dialect lowerings and bit-precise compiler rewrites across arbitrary widths | Universal `BitVec 64` peephole theorems (`Init`-only Lean 4, zero Mathlib) verified in Browser WASM & native `lake` |
| **Alive2** | Production (LLVM CI) | Poison/UB value lattice & refinement relation $\text{src} \sqsubseteq \text{tgt}$ | Catching LLVM `InstCombine` / middle-end miscompilations before they ship | `validateLlvmPassRefinement()` + `instcombine` pass + `⊑ Refine (TV)` Studio tab & `.lean` certificate |
| **ct-verif / CT-LLVM / SymCrypt** | Production (Crypto libraries & TLS/HSMs) | Information-flow non-interference over secret inputs (zero secret branches, memory indices, or variable-latency ops) | Preventing timing and L1/L2 cache side-channel extraction of AES, ChaCha20, Ed25519, and HMAC keys | `auditLlvmConstantTime()` (`LLVM013`–`LLVM015`), `const_time_crypto` CodeGen profile & `🛡 CT & WCET` tab |
| **Linux eBPF PCC Verifier** | Production (Linux Kernel / Cloud Networking) | Proof-Carrying Code: static 512-byte stack ceiling, zero heap allocation, bounded loop-free CFG | Running untrusted XDP packet filters and observability probes safely inside ring-0 kernel space | `auditLlvmWcetAndEbpf()` (`LLVM016`–`LLVM018`) & `ebpf_wcet_safe` CodeGen profile |
| **LLVMTA / CompCert / WCET** | Production (Avionics DO-178C, Automotive ISO 26262) | Static longest-path DAG cycle upper bounds & deterministic memory footprint | Proving hard real-time flight-control and braking deadlines are never missed | Exact DAG longest-path WCET cycle budget estimator + Lean 4 `ir_wcet_dag_bounded` theorem |
| **Proof-Carrying `@llvm.assume`** | Production (Clang / Rustc / Osprey) | Injecting proved invariants as `@llvm.assume(i1 ...)`, `noundef nonnull`, and `memory(read)` | Allowing LLVM `-O2`/`-O3` to safely eliminate dead bounds checks and defensive runtime branches | `llvm_ir_lean` provider in `FormalVerificationRegistry` + 4 companion `.lean` proof modules per project |

---

## 2. Mathematical Foundations (Rendered in Native MathML)

### 2.1 Alive2 Poison Value Lattice & Refinement (src ⊑ tgt)

LLVM IR uses **poison values** (produced by signed/unsigned overflow on `nsw`/`nuw`, overshifts $\ge 64$, or division by zero) to give optimizers freedom without sacrificing soundness. A transformation from source program $\text{src}$ to optimized target $\text{tgt}$ is sound if and only if $\text{tgt}$ refines $\text{src}$:

$$
\text{src} \sqsubseteq \text{tgt} \iff \forall \vec{x} \in (\text{BitVec } 64)^k,\; \text{eval}(\text{src}, \vec{x}) = \bot_{\text{poison}} \;\lor\; \text{eval}(\text{src}, \vec{x}) = \text{eval}(\text{tgt}, \vec{x})
$$

- **Poison bottom ($\bot_{\text{poison}} \sqsubseteq y$)**: If the unoptimized source produces `poison`, the optimizer is allowed to refine it to any defined 64-bit value.
- **No new UB ($\text{val}(a) \not\sqsubseteq \bot_{\text{poison}}$)**: If the source produces a defined bitvector `a`, the optimized target **must** produce the exact same 64-bit pattern `a`. Introducing `poison` is immediately flagged as a **miscompilation**.

### 2.2 Certified `BitVec 64` Peephole Algebraic Laws (`instcombine`)

Every rewrite applied by LeanUI's `instcombine` pass maps 1:1 to a universal Lean 4 `BitVec 64` theorem checked over all $2^{64}$ inputs:

$$
\forall x \in \text{BitVec } 64,\quad x + 0 = x \;\land\; x \cdot 2 = (x \ll 1) \;\land\; (x \oplus x) = 0 \;\land\; (\text{if } c \text{ then } x \text{ else } x) = x
$$

### 2.3 Constant-Time Cryptographic Non-Interference (`LLVM013`–`LLVM015`)

Let $\mathcal{S} \subseteq \text{Regs}(f)$ be the fixed-point taint closure of secret parameters (`%secret*`, `%key*`, `%sk*`, `%priv*`, `%nonce*`, `%token*`, `%hmac*`, or explicit `secretParams`). A function $f$ is constant-time safe iff:

$$
\text{CTSafe}(f) \iff \text{SecretBranches}(f) = 0 \;\land\; \text{SecretMemIdx}(f) = 0 \;\land\; \text{SecretVarDiv}(f) = 0
$$

- **`LLVM013`**: Conditional `br i1 %tainted` or `switch` on a secret register leaks control flow via branch predictors. Replace with branchless `select` or bitwise masking (`(a & mask) | (b & ~mask)`).
- **`LLVM014`**: `getelementptr` index operand derived from a secret leaks L1/L2 cache lines.
- **`LLVM015`**: Hardware integer dividers (`sdiv`, `udiv`, `srem`, `urem`) have data-dependent cycle latency and must never consume secret operands.

### 2.4 Linux eBPF & Hard Real-Time WCET Policy (`LLVM016`–`LLVM018`)

For every function $f$ in an eBPF / hard real-time module with stack ceiling $B_{\text{stack}}$ (default `512` bytes for Linux eBPF) and cycle ceiling $B_{\text{wcet}}$ (default `4096` cycles):

$$
\text{WcetSafe}(f) \iff \text{StackBytes}(f) \le B_{\text{stack}} \;\land\; \text{HeapCalls}(f) = 0 \;\land\; \text{Acyclic}(\text{CFG}(f)) \;\land\; \text{WCET}_{\text{DAG}}(f) \le B_{\text{wcet}}
$$

where the longest-path WCET recurrence over basic blocks $b \in V(\text{CFG}(f))$ is:

$$
\text{WCET}(b) = \sum_{\iota \in b} \text{cycles}(\iota) + \max_{b' \in \text{succ}(b)} \text{WCET}(b')
$$

---

## 3. Proof-Carrying LLVM IR CodeGen (`llvm_ir` Target)

Target `#45` (`llvm_ir`) is now a first-class formal verification target registered in `FormalVerificationRegistry` under **`llvm_ir_lean`**. You can select from 4 **Proof-Carrying IR Profiles** in the Studio Workbench, Export Wizard, CLI, or MCP:

1. **`proof_carrying_assume` (Default)**:
   - Emits `ptr noundef nonnull %state` parameter attributes on state structs.
   - Marks read-only computed & invariant functions with `memory(read) willreturn nounwind mustprogress`.
   - Injects `call void @llvm.assume(i1 %inv.ok)` directly into `@<App>_dispatch` backed by proved Lean 4 preservation theorems, enabling LLVM `-O2`/`-O3` to safely eliminate dead bounds/error branches.
2. **`const_time_crypto`**:
   - Emits a branchless bitwise `@<App>_ct_select(i64 %secret_cond, i64 %a, i64 %b)` barrier with `"constant-time-verified"="lean4"` and `memory(none)` attributes.
3. **`ebpf_wcet_safe`**:
   - Suppresses `libc` / `printf` dependencies and emits a zero-heap, sub-512B stack `@<App>_ebpf_entry(ptr noundef %ctx)` kernel entry with `"ebpf-stack-limit"="512"`.
4. **`standard`**:
   - Emits portable baseline LLVM 18+/21 IR without proof-carrying intrinsics.

### Generated Multi-File Project Proofs

Exporting an `llvm_ir` project ZIP (`defaultCodegenRegistry.generateProject('llvm_ir', graph)`) automatically bundles **4 standalone, zero-sorry Lean 4 proof modules** alongside the `.ll` sources, C11 FFI bridge, and `Makefile`:

- `proofs/<App>_ir_proof.lean` — Osprey-style `IrToLean` SSA & Allocation-Ledger ownership proof (`LLVM008`–`LLVM012`)
- `proofs/<App>_graph_ir.lean` — Self-Verifying SSA `GraphIR` proof (7 structural & pure/effect barrier theorems)
- `proofs/<App>_translation_validation.lean` — Alive2 / Lean-MLIR `BitVec 64` poison refinement certificate
- `proofs/<App>_security_wcet.lean` — Constant-Time Crypto & Linux eBPF/WCET resource proof

Run all 4 proofs natively with one command:

```bash
make prove-lean
```

---

## 4. Upgraded Self-Verifying SSA `GraphIR` (7 Machine-Checked Properties)

`lowerSpecGraphToGraphIr()` and `convertGraphIrToLean()` now verify **7 structural, semantic, and resource properties** over the visual Node Graph itself:

1. `graph_nodes_unique_ids` — Unique node identifiers across all vertices.
2. `graph_edges_endpoints_exist` — Zero dangling wires.
3. `graph_ports_type_sound` — Strict port type compatibility on every edge.
4. `graph_dataflow_acyclic` — Strict Kahn topological rank witness ($\text{rank}(u) < \text{rank}(v)$).
5. `graph_ssa_single_assignment` — Every lowered SSA register defined exactly once.
6. `graph_memory_ownership_safe` — Every state/collection/datasource allocation slot uniquely owned and cleanly released.
7. `graph_effect_isolation_safe` — Pure `computed`/`predicate` nodes never take direct edges from impure `effect`/`action` nodes, alongside static `estimatedStackBytes`, `estimatedWcetCycles`, and `secretNodeCount` accounting.

---

## 5. Using the Upgraded Studio Workbench, CLI & MCP Tools

### 5.1 Studio `⚙ LLVM IR / Lean` Workbench

Open **Multi-Preview → `⚙ LLVM IR / Lean`** in LeanUI Studio to access all 7 tabs:

- **`⚙ Raw IR`** — Live syntax-highlighted Proof-Carrying LLVM IR with pass pipeline checkboxes (`verify`, `mem2reg`, `instcombine`, `constprop`, `dce`, `simplifycfg`), **Proof-Carrying Profile** selector, and SIMD vector toggle.
- **`🔀 CFG`** — Interactive SVG Control-Flow Graph per function.
- **`⊑ Refine (TV)`** — Alive2 / Lean-MLIR `BitVec 64` Translation Validation dashboard showing applied `instcombine` peephole laws, a differential `BitVec 64` vector table (`Before Opt` vs `After Opt`), and one-click **`λ Prove Refinement in Real Lean 4`** + **`⬇ tv.lean`**.
- **`🛡 CT & WCET`** — Production Constant-Time Crypto (`LLVM013`–`LLVM015`) & eBPF/WCET (`LLVM016`–`LLVM018`) dashboard with live **Static Stack Ceiling** and **DAG WCET Cycle** budget meters, per-function audit table, and one-click **`λ Prove CT & WCET in Real Lean 4`** + **`⬇ security_wcet.lean`**.
- **`λ IR → Lean 4`** — Osprey-style `IrToLean` ownership & executable semantics verification.
- **`⬡ Graph IR`** — Self-verifying SSA Node Graph IR proof.
- **`✎ Edit IR`** — Paste any raw `.ll` from Clang, Rustc, or Osprey — or click one of the **9 built-in samples** (including *Constant-Time Crypto Select*, *Timing Side-Channel Leak*, *eBPF Packet Filter*, and *Alive2 Peephole Opt Showcase*).

### 5.2 Unified CLI & Desktop Shell

```bash
# Emit Proof-Carrying LLVM IR with Constant-Time or eBPF profile
leanui llvm emit --profile const_time_crypto
leanui llvm emit --profile ebpf_wcet_safe

# Run optimization passes including certified BitVec 64 instcombine
leanui llvm opt --passes verify,mem2reg,instcombine,constprop,dce,simplifycfg

# Run Alive2-style Translation Validation & emit Lean 4 refinement certificate
leanui llvm tv --out /workspace/proofs/tv.lean

# Audit Constant-Time side-channels & eBPF/WCET stack/cycle budgets
leanui llvm audit-ct
leanui llvm wcet --max-stack 512 --max-wcet 4096
```

### 5.3 AI Agent MCP Server Tools (81 Total Tools)

- `validate_llvm_translation` — Runs passes on the active graph (or arbitrary `rawIr`), validates bit-precise `BitVec 64` + `poison` refinement, and returns the `.lean` refinement certificate.
- `audit_llvm_security_wcet` — Runs Constant-Time Crypto + eBPF/WCET audits with configurable `secretParams`, `maxStackBytes`, and `maxWcetCycles`, returning structured diagnostics and a unified `.lean` proof module.

---

## 6. Flagship Showcase Samples

Explore all 3 new presets from the **Samples Gallery (`Testing & E2E Proofs`)**:

1. **`LLVM Alive2 BitVec 64 Translation Validation Lab`** (`llvm_alive2_translation_validation_lab`) — Demonstrates universal Lean 4 `BitVec 64` peephole laws (`x + 0#64 = x`, `x * 2#64 = x <<< 1`, `x ^^^ x = 0#64`) and monotonic pass savings invariants.
2. **`Constant-Time Crypto LLVM IR Verifier (CT-LLVM)`** (`llvm_constant_time_crypto_lab`) — Demonstrates branchless bitwise constant-time masking (`ctSelectBv`) and non-interference proofs (`secretBranches = 0 ∧ secretCacheIdx = 0 ∧ secretDivs = 0`).
3. **`eBPF & Hard Real-Time WCET Stack Verifier`** (`llvm_ebpf_wcet_embedded_verifier`) — Demonstrates Linux eBPF 512-byte static stack ceiling proofs (`boundedStackPush cur delta ≤ 512`), zero heap allocation, and deterministic 4096-cycle DAG WCET headroom.

## See Also

- [LLVM IR → Lean 4 (`IrToLean`) & Self-Verifying SSA Graph IR Guide](./guide-ir-to-lean-and-graph-verification.md)
- [Raw LLVM IR Workbench & CodeGen Guide](./guide-llvm-ir-workbench.md)
- [Mathematical Notation & Proof Workbench Guide](./guide-math-notation-and-proof-workbench.md)
