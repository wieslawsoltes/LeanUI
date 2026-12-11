# Unified AST Refactoring Engine & Transactional Undo/Redo Preview

LeanUI provides a compiler-grade, **AST-based Refactoring Engine** that operates atomically across **all three synchronized representations**:

1. **Visual Graph (`SpecGraph`)** — nodes, ports, wires, sub-programs, containers, and Rule 8 CoW StyleTokens.
2. **LeanUI Graph Language (`.lui` AST)** — lossless `LuiProgramAst`, source spans, LSP 3.17 `refactor.rewrite` code actions, and canonical formatting.
3. **Lean 4 Proofs (`Lean4FileAst`)** — dedicated Lean 4 lexer, recursive-descent AST parser, binder/tactic analyzer, and proof-preserving rewriter.

Every refactoring runs through a pure **Transactional Dry-Run Planner (`planRefactoring`)** that computes exact **Graph structural diffs**, **`.lui` Myers unified diffs**, **Lean 4 unified diffs**, **safety precondition checks**, **formal proof impact**, and **live Canvas Ghost overlays** before mutating a single node — and records a **labeled Undo/Redo transaction** you can inspect and time-travel through at any moment!

---

## 1. Unified AST Refactoring Workbench & Live Diff Preview (`Ctrl+Alt+T`)

Open the AST Refactoring Workbench from:
- **`Ctrl+Alt+T`** anywhere in Studio
- **Navigator → `⚡ JetBrains` → `🛠 Refactor` → `🛠 AST Refactor & Preview`**
- **`.lui` Code Editor Toolbar → `🛠 Refactor`**
- **Proofs Panel Header → `🛠 Refactor`** (pre-filtered to Lean 4 AST)
- **Code Panel Right-Click Context Menu → `🛠 AST Refactor & Preview…`**
- **Command Palette (`⌘K`) → `AST Refactoring Workbench`**

<!-- screen: refactor-preview-diff -->

### Key Capabilities
- **Capture-Avoiding AST Safe Rename (`F2`)**: Walks `ExprAst`, Action LHS/RHS assignments, view `{interpolation}` bindings, `.lui` declarations/wires, and Lean 4 AST tokens — **never corrupting string literals, `--` comments, or `.property` member accesses**.
- **Checkable Atomic Edits**: Inspect every individual AST edit with before/after inline diff snippets and toggle checkboxes to cherry-pick exact changes.
- **Safety & Proof Impact Audit**: Blocks symbol collisions and unsafe deletions with clear diagnostics while reporting how many Lean 4 proofs & invariants remain preserved.
- **Canvas Ghost Preview (`👁 Ghost Preview on Canvas`)**: Highlights modified (`~ MOD`), removed (`− DEL`), and added (`+ ADD`) nodes live on the Visual Graph canvas before committing.

---

## 2. All 22 First-Class AST Refactorings

| Domain | Refactoring Kind | Description |
|---|---|---|
| **Cross-AST** | `ast_rename_symbol` | Capture-avoiding AST rename across Graph, `ExprAst`, `{bindings}`, `.lui`, and Lean 4 across the Solution. |
| **Cross-AST** | `extract_computed_ast` | Parse `ExprAst`, extract a sub-expression into a typed `computed` node, rewrite consumers & wire ports. |
| **Cross-AST** | `inline_computed_ast` | Precedence-safe AST substitution into all consumers (minimal parentheses) + clean node removal. |
| **Cross-AST** | `introduce_state_ast` | Extract a literal/constant into a typed reactive `state` node and substitute AST references. |
| **Cross-AST** | `change_state_type_ast` | Change State `LeanType` (`Nat`/`Int`/`Bool`/`String`), coerce initial value, and update Lean 4 `ViewModel`. |
| **Cross-AST** | `invert_boolean_ast` | De Morgan laws & relational operator negation (`<= ↔ >`, `&& ↔ \|\|`, `== ↔ !=`) via `ExprAst`. |
| **Cross-AST** | `simplify_expr_ast` | Constant folding & algebraic/boolean identities (`+ 0`, `* 1`, `!!p`, `true && p`, `a <= a`). |
| **Cross-AST** | `safe_delete_ast` | Cross-Solution usage audit across wires, expressions, `{bindings}`, and Lean 4 proofs before deletion. |
| **Graph AST** | `extract_subprogram_ast` | Encapsulate selected multi-node subgraph into a composable `subprogram` preserving boundary wires. |
| **Graph AST** | `wrap_in_container_ast` | Wrap selected View node(s) in a flex `container` and re-parent `children` wires automatically. |
| **Graph AST** | `promote_style_token_ast` | Extract a reusable Rule 8 CoW WCAG `style` token wired to target View node(s). |
| **Graph AST** | `split_action_ast` | Split multi-assignment Action (`a = ...; b = ...`) into atomic single-responsibility Action nodes. |
| **Graph AST** | `merge_predicates_ast` | Combine 2+ `predicate`/`invariant` nodes into a simplified conjunctive (`&&`) AST node. |
| **`.lui` AST** | `lui_normalize_and_sort_ast` | Reorder `.lui` AST into canonical verified layers (`state → computed → action → proofs → views → wires`). |
| **`.lui` AST** | `lui_add_explicit_types_ast` | Run `ExprEngine.inferType` over all Computed/State nodes and annotate exact `LeanType`s. |
| **`.lui` AST** | `lui_convert_decl_form_ast` | Convert losslessly between concise `.lui` shorthand and explicit `{ ... }` block declarations. |
| **Lean 4 AST** | `lean_promote_invariant_to_theorem_ast` | Synthesize a standalone `lean_theorem` node with `ViewModel` binder, `Prop` statement & proof tactics. |
| **Lean 4 AST** | `lean_extract_lemma_ast` | Parse Lean 4 tactic AST, extract a `have` or proof step into a reusable `lemma` node, and invoke `exact`. |
| **Lean 4 AST** | `lean_generalize_param_ast` | Generalize a concrete numeric constant into a universally quantified Lean 4 binder `(bound : Nat)`. |
| **Lean 4 AST** | `lean_toggle_decl_kind_ast` | Refactor Lean 4 declaration keywords (`theorem ↔ lemma ↔ example`, `def ↔ noncomputable_def`, `structure ↔ inductive`). |
| **Lean 4 AST** | `lean_convert_proof_mode_ast` | Convert Lean 4 theorems cleanly between `by ...` tactic scripts and concise term proofs. |
| **Lean 4 AST** | `lean_harden_tactics_ast` | Upgrade incomplete `sorry`, bare `simp`, and `decide` into scoped `simp [Invariant, update]; omega`. |

<!-- screen: refactor-lean4-lui-workbench -->

---

## 3. Transactional Undo / Redo Timeline & Live Diff Preview (`Ctrl+Alt+Z`)

Every AST refactoring and graph edit pushes a **labeled semantic checkpoint** onto `state.history`. Click the compact **`▾`** chevron beside `↶ ↷` in the top bar (or press **`Ctrl+Alt+Z`**) to open the **Transactional Undo / Redo Timeline Preview**:

- Browse the complete **Redo Stack (Future)**, **Current Live Workspace (`HEAD`)**, and **Undo Stack (Past)** with semantic transaction labels (`AST Renamed 'count' → 'clickCount'`, `Promoted Invariant → Lean 4 theorem`, etc.).
- Click any past or future entry to preview the **exact Graph structural delta, `.lui` unified diff, and Lean 4 proof diff** — plus live **Canvas Ghost highlights** showing which nodes will change!
- Click **`↶ Undo N Step(s)`** or **`↷ Redo N Step(s)`** to jump directly across multiple steps in one atomic transaction without losing any intermediate checkpoints.

<!-- screen: refactor-undo-redo-preview -->

---

## 4. CLI, LSP 3.17 & MCP Server Integration (Rule 11 Parity)

### CLI (`@leanui/cli`)
```bash
# List all 22 AST refactorings applicable to a preset
leanui refactor counter --list

# Dry-run preview of AST Safe Rename with .lui & Lean 4 diffs
leanui refactor counter --kind ast_rename_symbol --node count --new-name clickCount

# Promote Invariant to Lean 4 theorem and output machine-readable JSON
leanui refactor counter --kind lean_promote_invariant_to_theorem_ast --lemma-name counter_safe --apply --json
```

### LSP 3.17 (`@leanui/lsp-server`)
- `textDocument/rename` performs AST-safe rename across `.lui` declarations, wires, `expr` properties, `{bindings}`, and Lean 4 string fields.
- `textDocument/codeAction` advertises `refactor`, `refactor.extract`, `refactor.inline`, and `refactor.rewrite` actions including AST expression simplification, De Morgan negation, and canonical `.lui` AST sorting.

### MCP Server (`@leanui/mcp-server` — 108 Total Tools)
- `leanui_refactor_discover` — List applicable AST refactorings across `all`, `cross`, `graph`, `lui`, and `lean4`.
- `leanui_refactor_preview` — Dry-run any refactoring and inspect safety checks, Graph delta, `.lui` diff, Lean 4 diff, and proof impact.
- `leanui_refactor_apply` — Execute verified AST refactorings atomically with optional per-edit filtering.
- `leanui_refactor_lean4_ast` — Parse any Lean 4 source into `Lean4FileAst` (imports, declarations, binders, tactics, `sorry` diagnostics) and run capture-avoiding AST renames.
