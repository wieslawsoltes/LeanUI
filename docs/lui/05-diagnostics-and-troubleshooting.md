# Chapter 5 · Diagnostics Reference (`LUI001`–`LUI012`) & Quick Fixes

Every `.lui` buffer is validated continuously in real time across two merged layers:
1. **Language & Port-Type Diagnostics (`LUI001`–`LUI012`)** from `@leanui/core` (`tokenizeLui`, `parseLui`, `compileLuiToSpecGraph`), and
2. **Static Invariant, Accessibility, WCAG & Data Diagnostics (`[Verifier] ...`)** from `@leanui/verifier`, mapped directly back onto `.lui` line/column spans via `LuiSourceMap`.

---

## 1. Complete Diagnostic Code Catalog

| Code | Severity | Category | Automated LSP Quick Fix |
| :--- | :--- | :--- | :--- |
| **`LUI001`** | Error | Lexical error (unterminated string or block comment) | — |
| **`LUI002`** | Error | Syntax error (unexpected token or unclosed `{`, `[`, `(`) | — |
| **`LUI003`** | Error | Unknown `NodeKind` (not in 246-kind catalog) | Hint listing valid kinds |
| **`LUI004`** | Error | Duplicate `@id(...)` across nodes or wires | Hint to assign unique `@id(...)` |
| **`LUI005`** | Error | Unresolved wire source or target node reference | ✓ **1-click Quick Fix**: declares missing `state` node |
| **`LUI006`** | Error | Incompatible wire port types (`isPortCompatible` failed) | — |
| **`LUI007`** | Error | Unknown output or input port ID on endpoint node | ✓ **1-click Quick Fix**: replaces with valid port ID |
| **`LUI008`** | Info | Rule 8 atomic backing / stratification telemetry | — |
| **`LUI009`** | Hint | Unused / disconnected state or computed node hint | — |
| **`LUI010`** | Error | Invalid expression in `computed`, `predicate`, `invariant`, `proof_rule`, or `action` | — |
| **`LUI011`** | Warning | Self-loop wire (`src.id === dst.id`) | — |
| **`LUI012`** | Error | GraphIR / Lean 4 proof obligation issue | — |

---

## 2. Diagnostic-by-Diagnostic Reference & Fixes

### `LUI001` — Lexical Error

- **Cause**: Unterminated double-quoted string (`"hello`) or unterminated block comment (`/* ...` or `/- ...`).
- **Failing Example**:
  <!-- expect-lui-error: LUI001 -->
  ```lui
  graph BadLex {
    view text Banner {
      staticText: "Unterminated string
    }
  }
  ```
- **Fix**: Close the string literal with `"` or close the block comment with `*/` / `-/`.

---

### `LUI002` — Syntax Error

- **Cause**: Missing `{`, `}`, `[`, `]`, `(`, `)`, missing `:` after a property name, missing `.` or `->` in a `wire`, or unexpected top-level token.
- **Failing Example**:
  <!-- expect-lui-error: LUI002 -->
  ```lui
  graph BadSyntax {
    state count : Nat = 0 @id(st_c)
    wire st_c val -> inv_ok.check
  }
  ```
- **Fix**: Ensure every wire follows `wire <src>.<outPort> -> <dst>.<inPort>` and all blocks/annotations have matching delimiters.

---

### `LUI003` — Unknown `NodeKind`

- **Cause**: The kind following `view`, `atomic`, or `node` is not one of the **246 registered NodeKinds**.
- **Failing Example**:
  <!-- expect-lui-error: LUI003 -->
  ```lui
  graph BadKind {
    view super_mega_widget Hero {} @id(w1)
  }
  ```
- **Fix**: Trigger autocomplete (`Ctrl+Space`) right after `view `, `atomic `, or `node ` to pick a valid registered `NodeKind` (e.g., `view container`, `view text`, `atomic math_op`).

---

### `LUI004` — Duplicate Node or Wire ID

- **Cause**: Two node declarations share the same `@id(...)` (or auto-derived ID), or two wire declarations share the same `@id(...)`.
- **Failing Example**:
  <!-- expect-lui-error: LUI004 -->
  ```lui
  graph DupId {
    state a : Nat = 0 @id(same_id)
    state b : Nat = 1 @id(same_id)
  }
  ```
- **Fix**: Give every node and wire a distinct `@id(...)` (or use `F2` Atomic Rename on one of the declarations).

---

### `LUI005` — Unresolved Wire Endpoint

- **Cause**: A `wire` references a source or target node ID/name that is not declared anywhere in the graph.
- **Failing Example**:
  <!-- expect-lui-error: LUI005 -->
  ```lui
  graph MissingNode {
    invariant ok = count <= 10 @id(inv_ok)
    wire missing_state.val -> inv_ok.check
  }
  ```
- **LSP Quick Fix**: Place the cursor on the diagnostic and apply **`Quick Fix: Declare missing state node 'missing_state'`** (inserts `state missing_state : Nat = 0 @id(missing_state)` automatically!), or rename the reference to an existing `@id` / node name.

---

### `LUI006` — Incompatible Wire Port Types

- **Cause**: Both ports exist on their respective nodes, but `isPortCompatible(outPort, inPort)` returned `false` (for example, wiring an `Event` output like `button.onClick` into a `VNode` hierarchy input like `text.parent`).
- **Failing Example**:
  <!-- expect-lui-error: LUI006 -->
  ```lui
  graph BadPortType {
    view button GoBtn { label: "Go" } @id(vw_btn)
    view text Output { staticText: "Hi" } @id(vw_txt)
    wire vw_btn.onClick -> vw_txt.parent
  }
  ```
- **Fix**: Hover over the wire to see exact source/target `PortType`s, or delete the target port and trigger `.` autocomplete — compatible ports are sorted first with `✓`.

---

### `LUI007` — Unknown Port ID

- **Cause**: The port name after `.` does not exist on the referenced node's outputs (source side) or inputs (target side). The error message lists all valid ports on that node.
- **Failing Example**:
  <!-- expect-lui-error: LUI007 -->
  ```lui
  graph BadPortName {
    state count : Nat = 0 @id(st_c)
    invariant ok = count <= 10 @id(inv_ok)
    wire st_c.value_typo -> inv_ok.check
  }
  ```
- **LSP Quick Fix**: Apply **`Quick Fix: Change port to 'val'`** (auto-suggested from the node's valid output/input port list).

---

### `LUI010` — Invalid Expression Syntax

- **Cause**: `ExprEngine.parse(...)` failed on `computed`, `predicate`, `invariant`, or `proof_rule` (`expr` / `preconditionExpr`), or `parseActionAssignments(...)` failed on `action.expr`.
- **Failing Example**:
  <!-- expect-lui-error: LUI010 -->
  ```lui
  graph BadExpr {
    state count : Nat = 0 @id(st_c)
    computed broken : Nat = "count + * 2" @id(cmp_bad)
  }
  ```
- **Fix**: Correct the arithmetic/boolean expression syntax or ensure `action.expr` uses valid `var = expr` assignments separated by `;`.

---

### `LUI011` — Self-Loop Wire Warning

- **Severity**: Warning (does not block compilation, but warns of cyclic wiring).
- **Cause**: Source and target resolve to the exact same node (`src.id === dst.id`).
- **Example**:
  <!-- expect-lui-warning: LUI011 -->
  ```lui
  graph SelfLoopWarn {
    action Tick { expr: "count = count + 1" } @id(act_t)
    state count : Nat = 0 @id(st_c)
    wire st_c.val -> st_c.mutate
  }
  ```
- **Fix**: Route state mutations through an explicit `action` (`wire act_t.effect -> st_c.mutate`) rather than wiring a node directly to itself.

---

## 3. Merged `@leanui/verifier` Diagnostics in `.lui`

When you open a `.lui` file in **`leanui-lsp`** or LeanUI Studio, all **128 static verification rules** from `@leanui/verifier` also run automatically whenever `.lui` compilation succeeds, projecting errors onto the exact node or wire line via `LuiSourceMap`:

- **`PROOF001`–`PROOF003`**: Initial state or action violates a declared `invariant` (with concrete counterexample values!).
- **`A11Y001`–`A11Y005` / `VIEW001`**: Missing image `alt`, invalid slider `min < max` bounds, empty button label, or invalid scroll container height.
- **`STYLE001`–`STYLE003`**: WCAG 2.1 AA luminance contrast ratio below `4.5:1` or unresolved style token.
- **`RES001`–`RES002`**: Missing i18n locale translation key.
- **`DATA001`–`DATA005`**: Invalid DataSource schema, Primary Key, Foreign Key integrity, or SQL `DataQuery` column reference.
- **`CYCLE001`**: Cycle detected in pure `computed` / `predicate` DAG.

---

## Next Chapter

Continue to **[Chapter 6 · Studio Bidirectional `λ .lui` Editor & Workflows](./06-studio-bidirectional-editor-and-workflows.md)** →
