# Chapter 2 · Declarations, Annotations & All 246 NodeKinds

Every single node in LeanUI's **246-NodeKind catalog** — from reactive ViewModel primitives and Lean 4 formal proofs to Tier-0 Atomics, declarative UI widgets, SQL/ORM datasources, WebGPU shaders, DCS/SCADA controllers, Office documents, and Automated E2E test suites — is a first-class citizen in `.lui`.

---

## 1. All 12 Declaration Forms

`.lui` provides **9 first-class declaration keywords** for the most frequent reactive & formal-verification constructs, plus **3 prefixed declaration forms** that span the entire 246-kind catalog:

| Declaration Form | Syntax | Target `NodeKind` | Typical Use |
| :--- | :--- | :--- | :--- |
| **`state`** | `state <Name> : <Type> = <Init>` | `state` | Typed reactive ViewModel state variable (`Nat`, `Int`, `Bool`, `String`) |
| **`computed`** | `computed <Name> : <Type> = <Expr>` | `computed` | Pure DAG derived expression translated to Lean 4 & all 45 targets |
| **`predicate`** | `predicate <Name> = <BoolExpr>` | `predicate` | Reusable boolean guard / UI visibility or disable predicate |
| **`action`** | `action <Name> { expr: "..." }` | `action` | Simultaneous state transition reducer (`count = count + 1; ...`) |
| **`invariant`** | `invariant <Name> = <PropExpr>` | `invariant` | Formal safety invariant proved across `initState` and all actions |
| **`proof_rule`** | `proof_rule <Name> { ... }` | `proof_rule` | User-authored Hoare triple, view constraint, or reachability rule |
| **`lean_type`** | `lean_type <Name> { ... }` | `lean_type` | First-class Lean 4 `inductive`, `structure`, or `abbrev` declaration |
| **`lean_def`** | `lean_def <Name> { ... }` | `lean_def` | First-class Lean 4 pure function (callable from UI/actions via `appExpr`) |
| **`lean_theorem`** | `lean_theorem <Name> { ... }` | `lean_theorem` | First-class Lean 4 machine-checked theorem/lemma verified by kernel |
| **`view`** | `view <kind> <Name> { ... }` | Any view `NodeKind` | Declarative UI components (`container`, `text`, `button`, `slider`, `table`, ...) |
| **`atomic`** | `atomic <kind> <Name> { ... }` | Any of 82 Tier-0 Atomics | Rule 8 Tier-0 atomic primitives (`math_op`, `dcs_tag_atom`, `shader_expr_atom`, ...) |
| **`node`** | `node <kind> <Name> { ... }` | **Any of all 246 NodeKinds** | Universal escape hatch for every registered node kind across all domains |

Plus graph-level metadata:

```lui
meta {
  author: "LeanUI Verification Team"
  version: "1.0.0"
}
```

---

## 2. Exact Shorthand-to-Property Mapping

When you use `: Type` or `= expr` shorthand syntax, `compileLuiToSpecGraph` maps them onto the underlying `GraphNode` properties before applying any `{ ... }` block overrides:

| `NodeKind` | `: Type` Maps To | `= <expr>` Maps To | Example |
| :--- | :--- | :--- | :--- |
| `state` | `leanType` | `initValue` | `state count : Nat = 0` |
| `computed` | `leanType` | `expr` | `computed total : Nat = price * qty` |
| `predicate` | *(unused)* | `expr` | `predicate isReady = count > 0` |
| `invariant` | *(unused)* | `expr` | `invariant safe = count <= maxLimit` |
| `action` | *(unused)* | `expr` | `action Reset = "count = 0"` |
| `proof_rule` | *(unused)* | `expr` | `proof_rule nonNeg = count >= 0` |
| `lean_def` | `returnType` | `body` | `lean_def double : Nat = "x * 2"` |
| `lean_type` | *(unused)* | `body` | `lean_type Mode = "| idle \| active"` |
| `lean_theorem` | *(unused)* | `statement` | `lean_theorem add_zero = "x + 0 = x"` |
| `text` | *(unused)* | `staticText` | `view text Heading = "Dashboard"` |
| `button` | *(unused)* | `label` | `view button SaveBtn = "Save"` |

> [!TIP]
> You can combine shorthand syntax AND a `{ ... }` property block on the same declaration! Explicit `{ ... }` keys always win over shorthand defaults, giving you concise declarations with full lossless control:
> ```lui
> view button SaveBtn = "Save Changes" {
>   variant: "primary"
> } @id(vw_save)
> ```

---

## 3. Annotations Reference (`@id`, `@(x, y)`, `@size`, `@cat`)

Trailing annotations attach layout, identity, and metadata to any node or wire declaration:

| Annotation | Applies To | Arguments | Effect |
| :--- | :--- | :--- | :--- |
| **`@id(stableId)`** | Nodes & Wires | 1 identifier or string | Sets exact `node.id` or `edge.id` for lossless round-trip and stable wire references |
| **`@(x, y)`** (or `@pos(x, y)` / `@at(x, y)`) | Nodes | 2 numbers (`x`, `y`) | Sets exact canvas position in pixels |
| **`@size(w, h)`** | Nodes | 2 positive numbers (`w`, `h`) | Sets explicit node width & height (`node.width`, `node.height`) |
| **`@cat(category)`** | Nodes | 1 identifier or string | Overrides `node.category` if it differs from the default catalog category |

### 3.1 Automatic IDs & Smart Category-Column Auto-Layout

You **never** have to write `@id(...)` or `@(x, y)` when authoring `.lui` by hand:

- **Default Node ID**: If `@id(...)` is omitted, the compiler synthesizes `${effectiveKind}_${sanitizeIdent(name).toLowerCase()}` (e.g., `state count` → `state_count`).
- **Default Wire ID**: If `@id(...)` is omitted on a wire, the compiler assigns `e_1`, `e_2`, `e_3`, ... in declaration order.
- **Automatic Canvas Layout**: If `@(x, y)` is omitted, `compileLuiToSpecGraph` automatically places nodes into clean, non-overlapping category columns (`145px` vertical spacing):

| Node Group | Auto Column `x` | Starting `y` |
| :--- | :---: | :---: |
| `lean_*` (`lean_type`, `lean_def`, `lean_theorem`, ...) | `40` | `40` |
| `state`, `collection` | `40` | `320` |
| `computed`, `predicate`, `invariant`, `proof_rule` | `340` | `320` |
| `action`, `effect` | `640` | `320` |
| All other nodes (`view`, `atomic`, domain nodes) | `960` | `320` |

---

## 4. Covering All 246 NodeKinds & 82 Tier-0 Atomics (Rule 8)

Under LeanUI's **Rule 8 Universal Atomic Stratification**, every one of the 246 registered NodeKinds is either:
- One of the **82 Tier-0 Atomic Primitives** (checked via `TIER0_ATOMIC_NODE_KINDS`, canonically printed with `atomic <kind>`), or
- One of the **164 Atomic-Backed Complex Nodes** whose canonical prototype decomposes 100% into Tier-0 primitives (printed with `view <kind>`, first-class keyword, or `node <kind>`).

### 4.1 Representative `.lui` Declarations Across Every Domain

```lui
graph MultiDomainShowcase {
  -- Tier-0 Atomic Math Primitives
  atomic math_const PiConst {
    value: 3.14159
  } @id(mc_pi)

  atomic math_op ScaleOp {
    op: "mul"
  } @id(mo_scale)

  -- Industrial DCS / SCADA Control Loop
  atomic dcs_tag_atom ReactorTemp {
    tagName: "TI-101"
    engUnit: "degC"
  } @id(dcs_ti101)

  atomic dcs_interlock_atom OverTempTrip {
    highLimit: 95
  } @id(dcs_trip)

  node dcs_pid_controller TempPid {
    setpoint: 72
    kp: 1.5
    ki: 0.2
  } @id(dcs_pid1)

  -- WebGPU Shader Pipeline
  atomic shader_uniform_atom TimeUniform {
    uniformName: "u_time"
  } @id(sh_time)

  node shader_fragment_stage GlowFrag {} @id(sh_frag)
  node shader_pipeline GlowPipe {} @id(sh_pipe)

  -- DataSource & Declarative Query
  node datasource OrdersDb {
    provider: "sql"
    endpoint: "sqlite://orders.db"
    primaryKeyField: "id"
  } @id(ds_orders)

  node data_query ActiveOrders {
    whereExpr: "status == 'open'"
  } @id(dq_active)

  -- Automated E2E Testing Atoms & Suite
  atomic test_driver_atom PlaywrightDriver {} @id(td_pw)
  node test_scenario SmokeFlow {} @id(ts_smoke)
  node test_suite CoreSuite {} @id(suite_core)

  -- Typed Cross-Domain Wires
  wire mc_pi.val -> mo_scale.a
  wire dcs_ti101.pv -> dcs_trip.pv
  wire dcs_ti101.pv -> dcs_pid1.pv
  wire dcs_trip.trip -> dcs_pid1.trip
  wire sh_time.uniform -> sh_frag.uniforms
  wire sh_frag.stage -> sh_pipe.fragment
  wire ds_orders.rows -> dq_active.source
  wire td_pw.driver -> suite_core.driver
  wire ts_smoke.scenario -> suite_core.scenarios
}
```

---

## 5. Canonical Printing & Lossless Round-Trip Rules

`printSpecGraphToLui(graph, options)` guarantees **100% lossless Graph ⇄ `.lui` serialization** through four deterministic rules:

1. **Default-Diff Minimization**: For every node, the printer instantiates `createDefaultNode(node.kind)` and omits properties whose JSON value equals the catalog default — keeping `.lui` files remarkably compact while preserving every non-default property verbatim!
2. **Reserved Key Filtering**: Internal metadata keys (`id`, `kind`, `category`, `name`, `x`, `y`, `width`, `height`) are emitted via declaration headers and `@id` / `@(x, y)` / `@size` / `@cat` annotations rather than duplicated inside `{ ... }`.
3. **Canonical Section Ordering** (when `sectionComments: true`, the default):
   1. `-- Formal Lean 4 Proofs & Types`
   2. `-- ViewModel State, Actions & Invariants`
   3. `-- Tier-0 Atomic Primitives`
   4. `-- Declarative UI Views`
   5. `-- Domain & Extended Nodes`
   6. `-- Typed Dataflow & UI Hierarchy Wires`
4. **Compact Value Formatting**: Short scalar arrays (≤ 6 primitives) and small objects (≤ 3 scalar entries) print inline; larger collections pretty-print across indented lines automatically.

---

## Next Chapter

Continue to **[Chapter 3 · Typed Wires, Port Compatibility & Expressions](./03-typed-wires-ports-and-expressions.md)** →
