# LeanUI Graph Language (`.lui`) — Overview & 5-Minute Quickstart

> **A first-class textual programming language for formally verified LeanUI Node Graphs** — combining **Slint**-style declarative UI, **Lean 4** embedded machine-checked proofs, **MLIR**-style typed SSA wiring, and **Enso**-style 100% lossless bidirectional **Graph ⇄ `.lui` ⇄ Live UI** synchronization across all **246 NodeKinds**.

---

## 1. Why `.lui` Exists

Visual node graphs excel at revealing dataflow topology, UI hierarchies, and state-machine structure at a glance — while textual code excels at rapid keyboard authoring, Git diffs, pull-request reviews, copy-paste refactoring, AI agent edits, and CI/CD automation.

**LeanUI Graph Language (`.lui`)** eliminates the false trade-off between visual programming and text-based engineering:

| Capability | Visual Canvas | `.lui` Source Code | Live Preview & Proofs |
| :--- | :---: | :---: | :---: |
| **All 246 NodeKinds** (ViewModel, UI, Lean 4, Tier-0 Atomics, DB, Shaders, DCS, Testing) | ✓ | ✓ (100% lossless) | ✓ |
| **Real-time 3-Way Synchronization** | Canvas edits → `.lui` | `.lui` edits → Canvas | Both → Live UI + Verifier |
| **Lean 4 Formal Verification** (`0 sorry`, `Init`-only) | Proofs Dock + Inspector | Embedded `lean_type` / `lean_def` / `lean_theorem` / `invariant` | 8 Compiler + 7 GraphIR + Spec Proofs |
| **Proof-Carrying LLVM IR & 45 CodeGen Targets** | Export Wizard / Preview | `leanui lang prove` / LSP CodeLens | Alive2 TV · CT Crypto · eBPF WCET |
| **External Editor & CI Support** | Browser Studio IDE | `leanui-lsp` (VS Code, Cursor, Neovim, Helix, Zed) | `leanui lang check` / `prove` |

<!-- diagram: lui-3way-sync | 3-Way Bidirectional Synchronization: Visual Node Graph ⇄ LeanUI Language (.lui) ⇄ Live UI, GraphIR & Proof-Carrying LLVM IR -->

---

## 2. Handbook Map (10-Chapter Complete Reference)

Use this handbook sequentially or jump directly to the topic you need:

| Chapter | Title | What You Will Learn |
| :--- | :--- | :--- |
| **Ch 0** | **[Overview & 5-Minute Quickstart](./00-overview-and-quickstart.md)** *(this page)* | Philosophy, 3-way sync architecture, and your first verified `.lui` application |
| **Ch 1** | **[Lexical Structure & Complete EBNF Grammar](./01-lexical-structure-and-grammar.md)** | All 19 token kinds, 18 keywords, comments, literals, EBNF rules, and error recovery |
| **Ch 2** | **[Declarations, Annotations & All 246 NodeKinds](./02-declarations-annotations-and-all-246-nodes.md)** | All 12 declaration forms, shorthands, `@id`/`@(x, y)`/`@size`/`@cat`, auto-layout, and canonical printing |
| **Ch 3** | **[Typed Wires, Port Compatibility & Expressions](./03-typed-wires-ports-and-expressions.md)** | Dual `@id`/name resolution, `isPortCompatible` type widening, `ExprEngine`, and simultaneous actions |
| **Ch 4** | **[Embedded Lean 4 Proofs, Compiler Proofs & GraphIR](./04-embedded-lean4-proofs-and-compiler-verification.md)** | `lean_type`/`lean_def`/`lean_theorem`, 8 Lean 4 compiler self-proofs, 7 GraphIR theorems, and LLVM IR |
| **Ch 5** | **[Diagnostics Reference (`LUI001`–`LUI012`) & Quick Fixes](./05-diagnostics-and-troubleshooting.md)** | Every error/warning code with minimal repros, LSP Quick Fixes, and merged `@leanui/verifier` rules |
| **Ch 6** | **[Studio Bidirectional `λ .lui` Editor & Workflows](./06-studio-bidirectional-editor-and-workflows.md)** | Split vs Full mode, resizable splitter, IntelliSense, Outline, Inlay Hints, and bottom proof drawer |
| **Ch 7** | **[LSP 3.17 Server (`@leanui/lsp-server`) & External Editors](./07-lsp-protocol-and-external-editors.md)** | All 18 LSP methods, 4 `executeCommand` actions, 3 custom RPCs, and VS Code/Neovim/Helix/Zed/Emacs setups |
| **Ch 8** | **[CLI (`leanui lang`), MCP AI Tools & TypeScript SDK](./08-cli-mcp-and-programmatic-api.md)** | Terminal commands, GitHub Actions CI, AI Agent MCP workflows, and `@leanui/core` programmatic API |
| **Ch 9** | **[Cookbook: 8 Production & Domain `.lui` Examples](./09-cookbook-real-world-examples.md)** | Copy-pasteable, compiler-verified programs spanning UI, Atomics, DCS/SCADA, DB, Shaders, LLVM & E2E Tests |

---

## 3. 5-Minute Quickstart: Your First Verified `.lui` App

Let's write a **Safe Bounded Counter** completely in `.lui` — complete with typed reactive state, a pure computed expression, an inductive Lean 4 safety invariant, a Hoare-triple transition proof rule, and an accessible interactive UI.

### Step 1 — Open `λ .lui` in LeanUI Studio

1. Open **LeanUI Studio** and click **`λ .lui`** in the center-stage mode strip (`Graph | Split | Design | λ .lui | Code`).
2. Click **`Split`** in the `.lui` toolbar (left side) to view the **Visual Node Graph** and **`.lui` Code Editor** side by side, with the live **Preview** or **Proofs** panel docked on the right.

### Step 2 — Write a Complete `.lui` Program

Paste or type the following `.lui` specification. Notice that canvas coordinates `@(x, y)` are completely optional when hand-writing `.lui` — the compiler automatically computes clean, non-overlapping category columns!

```lui
-- Safe Bounded Counter in LeanUI Graph Language (.lui)
graph SafeCounter {
  -- 1. Embedded Lean 4 helper & theorem
  lean_def clampInc {
    params: "(c maxV : Nat)"
    returnType: "Nat"
    body: "if c < maxV then c + 1 else c"
    attributes: "@[simp]"
    appExpr: "c < maxV ? c + 1 : c"
  } @id(ld_clamp)

  lean_theorem clampInc_bounded {
    params: "(c maxV : Nat) (h : c ≤ maxV)"
    statement: "clampInc c maxV ≤ maxV"
    tactics: "simp only [clampInc]\nsplit <;> omega"
  } @id(thm_clamp)

  -- 2. Reactive ViewModel state, computed value & invariant
  state count : Nat = 0                  @id(st_count)
  state maxLimit : Nat = 10              @id(st_max)
  computed remaining : Nat = maxLimit - count @id(cmp_rem)
  invariant withinBounds = count <= maxLimit  @id(inv_ok)

  -- 3. Simultaneous state transition actions
  action Increment {
    expr: "count = clampInc(count, maxLimit)"
  } @id(act_inc)

  action Reset {
    expr: "count = 0"
  } @id(act_reset)

  -- 4. Declarative UI view hierarchy
  view container RootCard {
    tag: "section"
    layout: "col"
    styleVariant: "card"
  } @id(vw_root)

  view text CountText {
    tag: "p"
    prefixText: "Count: "
    suffixText: " / 10"
  } @id(vw_count)

  view text RemainingText {
    tag: "p"
    prefixText: "Remaining capacity: "
  } @id(vw_rem)

  view button IncBtn {
    label: "+ Increment"
    variant: "primary"
  } @id(vw_inc)

  view button ResetBtn {
    label: "Reset"
    variant: "secondary"
  } @id(vw_reset)

  -- 5. Typed dataflow & UI hierarchy wires
  wire st_count.val -> cmp_rem.in
  wire st_max.val -> cmp_rem.in
  wire st_count.val -> inv_ok.check
  wire st_max.val -> inv_ok.check
  wire vw_root.children -> vw_count.parent
  wire vw_root.children -> vw_rem.parent
  wire vw_root.children -> vw_inc.parent
  wire vw_root.children -> vw_reset.parent
  wire st_count.val -> vw_count.text
  wire cmp_rem.out -> vw_rem.text
  wire vw_inc.onClick -> act_inc.trigger
  wire vw_reset.onClick -> act_reset.trigger
}
```

### Step 3 — Watch Live 3-Way Sync & Prove in Lean 4

As you type:
- **Visual Canvas** immediately renders all 12 nodes and 12 typed wires in organized columns (`Lean 4` → `State` → `Computed / Invariant` → `Actions` → `Views`).
- **Live Preview** renders an interactive **SafeCounter** app — click **`+ Increment`** 15 times and watch `count` saturate safely at `10`.
- **Bottom Drawer (`λ Proofs (8/8)`)** certifies syntax soundness, 246-kind registration, Rule 8 atomic backing, wire port-type soundness, lossless `Graph ⇄ .lui` bijection, and LSP source-map coverage.
- Click **`λ Prove`** to run both the generated **Lean 4 App Spec** (`init_preserves_inv`, `step_preserves_inv`, `reachable_preserves_inv`, `clampInc_bounded`) and the **8 `.lui` Compiler Self-Proofs** inside the real Lean 4 kernel (`0 sorry`).

> [!TIP]
> Want to explore richer pre-built `.lui` projects right away? Load the built-in presets **`LeanUI Language (.lui) Compiler & LSP 3.17 Studio`** (`lui_language_compiler_studio`) or **`Full-Stack .lui → GraphIR → LLVM IR → Lean 4 Pipeline`** (`lui_verified_fullstack_pipeline`) from the Studio preset selector, then switch to **`λ .lui`**!

---

## 4. Core Design Guarantees

Every `.lui` program benefits from five mathematical guarantees enforced by `@leanui/core`:

1. **100% NodeKind Completeness**: Every one of the **246 registered NodeKinds** (82 Tier-0 Atomic primitives + 164 atomic-backed complex nodes) is expressible in `.lui` with zero loss of properties, ports, or metadata.
2. **Exact Bidirectional Bijection**: For any valid `SpecGraph`, printing with `includeLayout: true` and recompiling reproduces the exact node IDs, kinds, properties, coordinates, sizes, and wires.
3. **Zero-Crash Resilient Parsing**: The recursive-descent parser recovers cleanly from incomplete lines, unclosed blocks, and partial wire expressions so live LSP IntelliSense and syntax highlighting stay responsive on every keystroke.
4. **Isomorphic LSP 3.17 Engine**: The exact same zero-dependency language service (`packages/core/src/lang/lsp-service.ts`) runs at 0ms latency inside the browser Studio IDE and over JSON-RPC 2.0 STDIO inside `@leanui/lsp-server` (`leanui-lsp`).
5. **Proof-Carrying Lowering**: Every valid `.lui` program lowers directly into canonical SSA `GraphIR` (7 Lean 4 structural theorems), Proof-Carrying LLVM IR (`@llvm.assume`, Alive2 BitVec 64 TV, Constant-Time Crypto, eBPF/WCET), and all **45 CodeGen targets**.

$$
\forall G \in \text{SpecGraph},\quad \text{compile}(\text{print}(G)).\text{nodes} = G.\text{nodes} \;\land\; \text{compile}(\text{print}(G)).\text{edges} = G.\text{edges}
$$

---

## Next Chapter

Continue to **[Chapter 1 · Lexical Structure, Tokens & Complete EBNF Grammar](./01-lexical-structure-and-grammar.md)** →
