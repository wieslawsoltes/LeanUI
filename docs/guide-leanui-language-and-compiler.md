# LeanUI Graph Language (`.lui`) Specification, Compiler & Lean 4 Self-Verification

> **A first-class textual programming language for LeanUI Node Graphs** — combining **Slint**-style declarative UI, **Lean 4** embedded formal proofs, **MLIR**-style typed SSA wiring, and **Enso**-style 100% lossless bidirectional Graph ⇄ Code ⇄ UI synchronization across all **246 NodeKinds**.

> [!TIP]
> **Full 10-Chapter `.lui` Language Handbook Available!**
> Start with **[Ch 0 · Overview & 5-Minute Quickstart](./lui/00-overview-and-quickstart.md)** or jump straight to **[Ch 1 · Lexical & EBNF Grammar](./lui/01-lexical-structure-and-grammar.md)**, **[Ch 2 · Declarations & 246 NodeKinds](./lui/02-declarations-annotations-and-all-246-nodes.md)**, **[Ch 3 · Typed Wires & Expressions](./lui/03-typed-wires-ports-and-expressions.md)**, **[Ch 4 · Lean 4 Proofs & GraphIR](./lui/04-embedded-lean4-proofs-and-compiler-verification.md)**, **[Ch 5 · Diagnostics (`LUI001`–`LUI012`)](./lui/05-diagnostics-and-troubleshooting.md)**, **[Ch 6 · Studio `λ .lui` Editor](./lui/06-studio-bidirectional-editor-and-workflows.md)**, **[Ch 7 · LSP 3.17 & External Editors](./lui/07-lsp-protocol-and-external-editors.md)**, **[Ch 8 · CLI, MCP & TS SDK](./lui/08-cli-mcp-and-programmatic-api.md)**, or **[Ch 9 · 8 Verified Cookbook Recipes](./lui/09-cookbook-real-world-examples.md)**.

---

## 1. Overview & Full End-to-End Architecture

Every LeanUI specification can now be authored and edited interchangeably as:
1. A **Visual Node Graph** (infinite spatial canvas + drag-and-drop wires + Inspector),
2. **LeanUI Language (`.lui`)** textual source code (in Studio's built-in LSP 3.17 Code Editor or any external editor via `leanui-lsp`), and
3. A **Live Interactive UI** — all kept in real-time 3-way bidirectional synchronization!

```
  ┌─────────────────────────────────────────────────────────────────────┐
  │                 3-WAY BIDIRECTIONAL LIVE SYNC                       │
  │                                                                     │
  │   Visual Node Graph  ⇄  LeanUI Language (.lui)  ⇄  Live Rendered UI │
  └───────────────┬───────────────────────────────────┬─────────────────┘
                  ▼                                   ▼
   LuiProgramAst + LuiSourceMap             LSP 3.17 Language Services
   (246 NodeKinds · Rule 8 Atomic)          (Semantic Tokens · Inlay Hints)
                  │
                  ▼
   Canonical SSA GraphIR (7 Lean 4 Theorems) + LuiCompilerProof (8 Theorems)
                  │
                  ▼
   Proof-Carrying LLVM IR (@llvm.assume · BitVec 64 TV · CT Crypto · eBPF WCET)
                  │
                  ▼
   45 CodeGen Targets (Lean 4 · HTML · React · Rust · .NET · Osprey · LLVM IR ...)
```

---

## 2. EBNF Grammar & Idiomatic `.lui` Syntax

### 2.1 Concise Formal Grammar

```ebnf
Program       := HeaderComments* ("graph" IdentOrStr "{")? Statement* "}"?
Statement     := NodeDecl | WireDecl | MetaBlock
NodeDecl      := FirstClassDecl | PrefixedDecl
FirstClassDecl:= ("state" | "computed" | "predicate" | "action" | "invariant"
                | "proof_rule" | "lean_type" | "lean_def" | "lean_theorem")
                 IdentOrStr (":" TypeExpr)? ("=" InlineExpr)? PropBlock? Annotation*
PrefixedDecl  := ("view" | "atomic" | "node") NodeKind IdentOrStr PropBlock? Annotation*
WireDecl      := "wire" NodeRef "." PortId "->" NodeRef "." PortId Annotation*
PropBlock     := "{" (IdentOrStr ":" Value ","?)* "}"
Annotation    := "@" Ident? "(" (Value ("," Value)*)? ")"
Value         := String | Number | "true" | "false" | "null" | Ident | Array | Object
```

### 2.2 Complete Idiomatic Example

```lui
-- Bounded Counter in LeanUI Graph Language (.lui)
graph BoundedCounter {
  -- 1. First-class Lean 4 Formal Proofs
  lean_type Phase {
    declKind: "inductive"
    body: "| idle\n| active\n| maxed"
    derivingList: "Repr, BEq, DecidableEq"
  } @id(lt_phase) @(40, 40)

  lean_theorem step_stays_bounded {
    params: "(c : Nat) (h : c ≤ 10)"
    statement: "(if c < 10 then c + 1 else c) ≤ 10"
    tactics: "split <;> omega"
  } @id(thm_step) @(340, 40)

  -- 2. Reactive ViewModel State, Computeds, Actions & Invariants
  state count : Nat = 0                  @id(st_count) @(40, 260)
  computed doubled : Nat = count * 2     @id(cmp_dbl)  @(340, 260)
  predicate isFull = count >= 10         @id(pred_full) @(340, 380)
  invariant withinBounds = count <= 10   @id(inv_ok)   @(340, 500)

  action Increment {
    expr: "count = count < 10 ? count + 1 : count"
  } @id(act_inc) @(640, 260)

  -- 3. Tier-0 Atomic Primitives & Declarative UI Views
  view container RootCard {
    tag: "section"
    layout: "col"
    styleVariant: "card"
  } @id(vw_root) @(940, 220)

  view text CountLabel {
    tag: "p"
    prefixText: "Count: "
    suffixText: " / 10"
  } @id(vw_lbl) @(1220, 220)

  view button IncBtn {
    label: "+ Increment"
    variant: "primary"
  } @id(vw_btn) @(1220, 340)

  -- 4. Typed Port-to-Port Wires (resolves either @id or node name!)
  wire st_count.val -> cmp_dbl.in         @id(e1)
  wire st_count.val -> inv_ok.check       @id(e2)
  wire vw_root.children -> vw_lbl.parent  @id(e3)
  wire vw_root.children -> vw_btn.parent  @id(e4)
  wire st_count.val -> vw_lbl.text        @id(e5)
  wire vw_btn.onClick -> act_inc.trigger  @id(e6)
}
```

### 2.3 Universal 100% Coverage of All 246 NodeKinds

- **`state` / `computed` / `predicate` / `action` / `invariant` / `proof_rule`**: First-class ViewModel & Hoare-triple syntax.
- **`lean_type` / `lean_def` / `lean_theorem`**: First-class Lean 4 mathematical definitions & theorems.
- **`view <kind> <Name> { ... }`**: Any declarative UI widget (`container`, `text`, `button`, `input`, `slider`, `progress`, `table`, `chart`, `code_block`, `ribbon_bar`, `canvas_2d`, `webgl_3d`, etc.).
- **`atomic <kind> <Name> { ... }`**: Any of the **82 Tier-0 Atomic Primitives** (`math_const`, `math_op`, `dcs_tag_atom`, `dcs_interlock_atom`, `shader_uniform_atom`, `shader_expr_atom`, `matrix_op_atom`, `test_driver_atom`, `ui_atom`, etc.).
- **`node <kind> <Name> { ... }`**: Universal syntax supporting all **246 registered NodeKinds** (including Testing E2E, Shaders, Matrix/DynSys, DCS/SCADA, Audio/Video DSP, Office/Forms, Database, Vector Design, OS/Hardware, Framework UX).
- **Optional Coordinates**: Omit `@(x, y)` when hand-writing `.lui` — the compiler automatically computes clean non-overlapping category-column canvas coordinates!

---

## 3. Mathematical Formalization & Lean 4 Compiler Proofs

Every compilation of a `.lui` file (`compileLuiFullPipeline`) generates a standalone, `Init`-only (zero Mathlib, zero `sorry`) Lean 4 module (`*_lui_compiler_proof.lean`) certifying **8 mathematical theorems** over the language, compiler, round-trip printer, atomic stratification, and LSP source map:

$$
\forall G \in \text{SpecGraph},\quad \text{compile}(\text{print}(G)).\text{nodes} = G.\text{nodes} \;\land\; \text{compile}(\text{print}(G)).\text{edges} = G.\text{edges}
$$

$$
\forall w \in \text{Wires}(G),\quad w.\text{from} \in V(G) \;\land\; w.\text{to} \in V(G) \;\land\; \text{PortCompat}(w.\text{fromPort}, w.\text{toPort})
$$

$$
\forall n \in \text{AST},\quad (\text{Tier0Atomic}(n) \lor \text{AtomicBacked}(n)) \;\land\; \exists s \in \text{LspSourceMap},\; \text{Indexed}(n, s)
$$

| Machine-Checked Theorem | Formal Guarantee |
| :--- | :--- |
| `lui_lex_parse_clean` | Zero lexical (`LUI001`) or syntactic (`LUI002`) errors |
| `lui_all_node_kinds_valid` | Every node declaration belongs to the 246-kind registered catalog (`LUI003`) |
| `lui_all_nodes_atomic_backed` | Rule 8 universal stratification satisfied (Tier-0 Atomic or atomic-backed) |
| `lui_wire_port_types_sound` | Every wire endpoint resolves (`LUI005`), ports exist (`LUI007`), and port types match (`LUI006`) |
| `lui_roundtrip_node_bijection` | Lossless Graph ⇄ `.lui` bijection over all node IDs and kinds |
| `lui_roundtrip_wire_bijection` | Lossless Graph ⇄ `.lui` bijection over all wire IDs and endpoints |
| `lui_lsp_source_map_complete` | Every compiled node carries an exact LSP 3.17 source span for bidirectional cursor sync |
| `lui_compiler_pipeline_certified` | Master conjunction certifying the entire `.lui` compiler pass |

---

## 4. Diagnostic Codes (`LUI001`–`LUI012`)

- **`LUI001`**: Lexical error (unterminated string literal or block comment).
- **`LUI002`**: Syntax error (unexpected token or unclosed `{` / `[` / `(` delimiter).
- **`LUI003`**: Unknown `NodeKind` not registered in the 246-kind LeanUI catalog.
- **`LUI004`**: Duplicate `@id(...)` across nodes or wires.
- **`LUI005`**: Unresolved wire endpoint node reference (offers 1-click Quick Fix to scaffold missing node).
- **`LUI006`**: Incompatible wire port types (checked via `findPortDef` & `isPortCompatible`).
- **`LUI007`**: Unknown port ID on source or target node (lists valid ports + 1-click Quick Fix).
- **`LUI010`**: Invalid expression syntax in `computed`, `predicate`, or `invariant`.
- **`LUI011`**: Self-loop wire warning (`src.id == dst.id`).

---

## 5. CLI & MCP Commands

### Unified CLI (`leanui lang` / `leanui lui`)

```bash
leanui lang emit --out /workspace/src/app.lui     # Decompile active SpecGraph -> .lui
leanui lang check /workspace/src/app.lui          # Parse, typecheck & audit Rule 8 atomics
leanui lang format /workspace/src/app.lui         # Canonical pretty-print formatting
leanui lang prove /workspace/src/app.lui          # Emit Lean 4 compiler & GraphIR proofs
leanui lang lsp-info /workspace/src/app.lui       # Inspect LSP 3.17 symbols, hints & tokens
```

### AI Agent MCP Tools (84 Total Tools)

- `compile_lui_code` — Compiles `.lui` source, verifies GraphIR & round-trip bijection, emits Lean 4 proofs, and optionally applies the graph live to the IDE (`applyToActiveGraph: true`).
- `export_graph_to_lui` — Decompiles the active canvas into canonical `.lui` source.
- `inspect_lui_lsp` — Queries completions, hover docs, document symbols, inlay hints, and semantic token telemetry.

## See Also

- [LeanUI Language LSP 3.17 Server & Universal Code Editor Integration](./guide-lui-lsp-and-editor-integration.md)
- [State-of-the-Art LLVM IR Verification: Alive2 BitVec TV, CT Crypto & eBPF WCET](./guide-sota-llvm-ir-proofs-and-codegen.md)
- [LLVM IrToLean & Self-Verifying SSA GraphIR Guide](./guide-ir-to-lean-and-graph-verification.md)
