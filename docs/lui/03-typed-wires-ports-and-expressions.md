# Chapter 3 · Typed Wires, Port Compatibility & Expressions

Wires are the statically typed edges that connect ViewModel dataflow, UI view hierarchies, event triggers, formal proof checks, atomic signal buses, and shader/DCS/testing pipelines in `.lui`.

<!-- diagram: lui-wire-port-typing | Typed Wire Resolution, Port Compatibility Rules (isPortCompatible) & SSA Dataflow Graph -->

---

## 1. Wire Declaration Syntax & Node Resolution

```lui
wire <fromNodeRef>.<fromPort> -> <toNodeRef>.<toPort> @id(<edgeId>)
```

### 1.1 Dual Reference Resolution (`@id` or `name`)

Each endpoint (`fromNodeRef` and `toNodeRef`) is resolved in two steps:
1. **Exact `@id(...)` match** (`nodeById.get(ref)`),
2. **Fallback to declared node `name`** (`nodeByName.get(ref)`).

This means hand-written `.lui` can connect nodes cleanly by readable names (`wire count.val -> CountText.text`) while canonical Studio-exported `.lui` uses stable IDs (`wire st_count.val -> vw_count.text @id(e5)`). If neither matches a declared node, the compiler reports **`LUI005`** (with a 1-click LSP Quick Fix to scaffold the missing node!).

### 1.2 Fan-Out, Fan-In & Hierarchy Patterns

- **1-to-Many Fan-Out**: A single output port (such as `st_count.val` or `vw_root.children`) may fan out to arbitrarily many input ports:
  ```lui
  wire vw_root.children -> vw_title.parent
  wire vw_root.children -> vw_body.parent
  wire vw_root.children -> vw_btn.parent
  ```
- **Many-to-1 Fan-In**: Aggregation ports like `computed.in`, `invariant.check`, `test_suite.scenarios`, and `shader_fragment_stage.uniforms` accept multiple incoming wires.
- **Self-Loop Detection**: Wiring a node back to itself (`wire st_count.val -> st_count.mutate`) triggers warning **`LUI011`** (`Self-loop wire on node ...`).

---

## 2. Port Type System & Compatibility Matrix (`isPortCompatible`)

Every `wire` is statically verified against the exact port schemas of both endpoints (`findPortDef` + `isPortCompatible` in `packages/core/src/graph/ports.ts`).

### 2.1 Type Soundness Rules

A wire `src.outPort -> dst.inPort` is **port-type sound** if and only if:
1. `outPort` exists in `getNodePorts(src).outputs` (otherwise **`LUI007`**),
2. `inPort` exists in `getNodePorts(dst).inputs` (otherwise **`LUI007`**), and
3. `isPortCompatible(outPort, inPort)` holds (otherwise **`LUI006`**):

| Source `outPort.portType` | Compatible Target `inPort.accepts` |
| :--- | :--- |
| **`AnyValue`** | **Any input port** (universal wildcard source) |
| **`MathSignal`** | `MathSignal`, `ShaderExpr`, `ShaderUniform`, `Nat`, `Int`, `Display`, `AnyValue` (numeric & shader widening) |
| **`TemplateBinding`** | `TemplateBinding`, `String`, `Nat`, `Int`, `Bool`, `Display`, `Resource`, `AnyValue` (control-template binding coercion) |
| **All other `PortType`s** (`Nat`, `Int`, `Bool`, `String`, `Event`, `Effect`, `VNode`, `Style`, `Resource`, `List`, `LeanDecl`, `DcsSignal`, `DcsAlarm`, `ShaderStage`, `ShaderPipeline`, `DenseMatrix`, `TestDriver`, `TestScenario`, ...) | Exact membership: `inPort.accepts.includes(outPort.portType)` |

### 2.2 Common Port Reference (Core & Domain Nodes)

| NodeKind | Input Ports (`id: portType`) | Output Ports (`id: portType`) |
| :--- | :--- | :--- |
| **`state`** | `mutate: Effect` | `val: Nat \| Int \| Bool \| String` |
| **`computed`** | `in: AnyValue` | `out: Nat \| Int \| Bool \| String` |
| **`predicate`** | `in: AnyValue` | `out: Bool` |
| **`action`** | `trigger: Event`, `guard: Bool`, `di: Service` | `effect: Effect` |
| **`invariant`** | `check: AnyValue` | *(none)* |
| **`proof_rule`** | `subject: AnyValue` | `proved: Bool` |
| **`lean_type`** | `deps: LeanDecl` | `type: LeanDecl` |
| **`lean_def`** | `deps: LeanDecl`, `in: AnyValue` | `fn: LeanDecl`, `out: Nat` |
| **`lean_theorem`** | `deps: LeanDecl` | `proof: LeanDecl`, `proved: Bool` |
| **`container`** | `parent: VNode`, `style: Style` | `children: VNode` |
| **`text`** | `parent: VNode`, `text: Display`, `style: Style`, `res: Resource` | *(none)* |
| **`button`** | `parent: VNode`, `disabled: Bool`, `style: Style`, `res: Resource` | `onClick: Event` |
| **`slider`** | `parent: VNode`, `value: Nat`, `style: Style` | *(none)* |
| **`progress`** | `parent: VNode`, `value: Nat`, `max: Nat` | *(none)* |
| **`input`** | `parent: VNode`, `value: String` | *(none)* |
| **`datasource`** | `refresh: Event`, `mutate: Effect`, `param: AnyValue` | `rows: List`, `count: Nat`, `loading: Bool`, `error: String` |
| **`data_query`** | `source: List`, `joinWith: List`, `filter: AnyValue` | `rows: List`, `count: Nat`, `sum: Nat` |
| **`table`** | `parent: VNode`, `rows: List` | `onAction: Event` |
| **`math_const`** / **`math_op`** | *(none)* / `a`, `b`, `c: MathSignal` | `val` / `out: MathSignal` |
| **`dcs_tag_atom`** / **`dcs_pid_controller`** | `raw: DcsSignal` / `pv`, `spExt`, `ff: DcsSignal`, `trip: DcsAlarm` | `tag`, `pv` / `mv: DcsSignal`, `loop: DcsLoop` |
| **`shader_uniform_atom`** / **`shader_pipeline`** | `bind: AnyValue` / `vertex`, `fragment`, `compute`, `uniforms` | `uniform`, `expr` / `pipeline: ShaderPipeline`, `style: Style` |
| **`test_driver_atom`** / **`test_suite`** | *(none)* / `driver: TestDriver`, `scenarios: TestScenario` | `driver: TestDriver` / `report: TestReport` |

> [!TIP]
> In Studio's `λ .lui` editor or any LSP 3.17 editor, typing `wire st_count.` triggers **port autocomplete** listing valid outputs, and typing `-> vw_btn.` **automatically ranks compatible input ports at the top** with `✓` badges!

---

## 3. Expression Language (`ExprEngine`)

Expressions inside **`computed`**, **`predicate`**, **`invariant`**, and **`proof_rule`** (`expr` & `preconditionExpr`) are parsed and validated during `.lui` compilation by `ExprEngine.parse(...)` (reporting **`LUI010`** on syntax errors) and automatically translated into **Lean 4**, **LLVM IR**, **JavaScript/TypeScript**, **Rust**, **C#**, **Osprey**, and all 45 targets.

### 3.1 Supported Operators & Built-Ins

| Category | Syntax | Lean 4 Lowering |
| :--- | :--- | :--- |
| **Arithmetic** | `+`, `-`, `*`, `/`, `%` | `+`, `-`, `*`, `/`, `%` (saturating `Nat` or signed `Int`) |
| **Comparisons** | `==`, `!=`, `<`, `<=`, `>`, `>=` | `=`, `≠`, `<`, `≤`, `>`, `≥` |
| **Boolean Logic** | `&&`, `\|\|`, `!` | `∧`, `∨`, `¬` (in `Prop`) / `&&`, `\|\|`, `!` (in `Bool`) |
| **Conditional** | `cond ? thenExpr : elseExpr` | `if cond then thenExpr else elseExpr` |
| **Clamping & Math** | `Math.min(a, b)`, `Math.max(a, b)`, `Math.abs(x)` | `Nat.min`, `Nat.max`, `Int.natAbs` |
| **User `lean_def` Calls** | `clampInc(count, maxLimit)` | Direct call to declared `lean_def` in Lean 4 + `appExpr` at runtime |
| **String & Member Access** | `title.length`, `items.length` | `String.length`, `List.length` |

---

## 4. Simultaneous Action Assignments (`parseActionAssignments`)

Inside **`action`** nodes, `expr` contains one or more semicolon-separated state assignments parsed by `parseActionAssignments(...)` (validated with **`LUI010`**):

```lui
graph BankTransfer {
  state checking : Nat = 500     @id(st_chk)
  state savings : Nat = 500      @id(st_sav)
  invariant conserved = checking + savings == 1000 @id(inv_cons)

  -- Simultaneous assignment: both RHS expressions read pre-action state!
  action Transfer100 {
    expr: "checking = checking >= 100 ? checking - 100 : checking; savings = checking >= 100 ? savings + 100 : savings"
  } @id(act_xfer)

  wire st_chk.val -> inv_cons.check
  wire st_sav.val -> inv_cons.check
  wire act_xfer.effect -> st_chk.mutate
  wire act_xfer.effect -> st_sav.mutate
}
```

> [!IMPORTANT]
> Assignments in an `action` execute **simultaneously** against the pre-transition state `s` (matching Lean 4's pure functional struct update `{ s with checking := ..., savings := ... }`). In the example above, `savings` evaluates `checking >= 100` against the original `checking` before decrementing — guaranteeing conservation `checking + savings == 1000` is provable by Lean 4 `omega`!

---

## Next Chapter

Continue to **[Chapter 4 · Embedded Lean 4 Proofs, Compiler Self-Proofs & GraphIR](./04-embedded-lean4-proofs-and-compiler-verification.md)** →
