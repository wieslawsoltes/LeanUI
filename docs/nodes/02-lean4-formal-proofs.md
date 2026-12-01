# Node Reference · Chapter 2: Lean 4 Formal Proof Language

First-class visual Lean 4 authoring nodes enabling custom algebraic data types, pure callable functions, interactive tactic-graph proofs, and reusable tactic macros compiled directly by the real Lean 4 WASM & Native Lake kernels.

<!-- diagram: panel-proofs | Formal Proofs, Lean 4 Workbench & Visual Tactic Builder Snapshot -->

---

## Lean 4 Language Nodes (5 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `lean_axiom_atom` | `⚛ Atomic` | `ctx : LeanAtom \| LeanDecl` | `atom : LeanAtom`, `decl : LeanDecl` | Lowest-level Lean 4 term, hypothesis, tactic step, axiom, constructor, or field atom (`atomKind`, `symbolName`, `leanExpr`, `tacticHint`). Foundation for Copy-on-Write Lean 4 blocks! |
| `lean_type` | `◈ Composite (↗)` | `deps : LeanDecl` | `decl : LeanDecl` | Defines custom Lean 4 `inductive`, `structure`, or `class` declarations (`declKind`, `typeParams`, `body`, `deriving`). |
| `lean_def` | `◈ Composite (↗)` | `deps : LeanDecl` | `decl : LeanDecl`, `val : AnyValue` | Pure Lean 4 function (`params`, `returnType`, `body`) directly callable from `computed`, `action`, and `invariant` expressions across all 5 CodeGen targets! |
| `lean_theorem` | `◈ Composite (ƒ, ↗)` | `deps : LeanDecl` | `decl : LeanDecl` | Formal `theorem` or `lemma` (`params`, `statement`, `proofMode: 'tactic' \| 'term'`, `tactics`). Click **`ƒ`** to open the Visual Tactic Proof Builder with live Lean 4 goal checking! |
| `lean_tactic` | `◈ Composite (↗)` | `deps : LeanDecl` | `decl : LeanDecl` | Custom Lean 4 `macro`, `syntax`, or `elab` tactic extension reusable inside theorem proofs. |

> [!TIP]
> See **[Formal Verification & Lean 4 Proofs](../03-formal-verification-and-proofs.md)** for interactive WASM vs Native Lake workflows, all 14 built-in theorems, and the 5-mode Proof Visualizer.
