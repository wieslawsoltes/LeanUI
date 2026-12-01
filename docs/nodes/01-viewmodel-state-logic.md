# Node Reference · Chapter 1: ViewModel, State, Logic & Organization

Core reactive state, typed collections, derived computations, reducers, finite state machines, validation, invariants, reusable sub-programs, and canvas organization nodes.

<!-- diagram: overview-bounded-counter | Annotated ViewModel Graph: State, Computed Guard, Action Reducer, Lean 4 Invariant & Reactive View -->

---

## Reactive State & Data Collections

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `state` | `⚛ Atomic` | `mutate : Effect` | `val : Nat/Int/String/Bool` | Typed reactive state field with Lean 4 type (`Nat`, `Int`, `String`, `Bool`) and `initValue`. |
| `fsm_state_atom` | `⚛ Atomic (ƒ)` | `prev : FsmAtom \| Event` | `atom : FsmAtom`, `active : Bool` | Atomic Finite State Machine state & guarded transition primitive (`stateKey`, `eventName`, `targetState`, `guardExpr`, `isInitial`, `isTerminal`). Foundation for Copy-on-Write `state_machine` blocks! |
| `collection` | `◈ Composite` | `mutate : Effect`, `source : List` | `items : List` | Typed record list with `itemName`, `schema: CollectionFieldDef[]`, and `initialRows`. Supports `.length`, `.sum(...)`, `.filter(...)`, `push(...)`. |

## Derived Expressions, Logic & Reducers

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `computed` | `◈ Composite` | `in : AnyValue` | `out : LeanType` | Pure derived value (`expr` + Visual Logic Editor `ƒ`). Transpiles to pure Lean 4 `def`. |
| `predicate` | `◈ Composite` | `in : AnyValue` | `out : Bool` | Named boolean guard (`expr` + `ƒ`) reusable across button `disabled`, `conditional`, and invariants. |
| `action` | `◈ Composite` | `trigger : Event` | `effect : Effect` | Pure state transition reducer (`expr` assignments + `ƒ`). Proved to preserve every `invariant` in Lean 4! |
| `state_machine` | `◈ Composite` | `trigger : Event` | `state : String`, `effect : Effect` | Formal Finite State Machine (`states`, `initialState`, `transitions`) with reachability & deadlock verification. |
| `validator` | `◈ Composite` | `in : AnyValue` | `valid : Bool`, `errors : String` | Declarative multi-rule validation engine (`rules[]`) with live error summaries. |
| `invariant` | `◈ Composite` | `check : AnyValue` | — | Formal safety property (`expr` + `ƒ`) proven across initial state and all reachable transitions by Lean 4. |
| `proof_rule` | `◈ Composite` | `check : AnyValue` | — | Extended theorem rule (`invariant`, `transition`, `view_constraint`, `reachability`) checked by the Lean 4 kernel. |
| `effect` | `◈ Composite` | `run : Effect` | — | Side-effect sink (`log`, `notify`, `persist`) triggered after verified state transitions. |

## Modularity, Sub-Programs & Canvas Organization

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `subprogram` | `◈ Composite (↗)` | `parent`, `trigger`, `data` | `out`, `service`, `model`, `draw`, `scene`, `doc`, `inline`, `band`, `form`, `office`, `math`, `force`, `body` | Universal reusable drill-down visual sub-graph (`↗`). Exports typed ports for EVERY domain! |
| `module_ref` | `◈ Composite` | Dynamic module inputs | Dynamic module outputs | Cross-module reference binding into another ViewModel or Component inside the active Solution. |
| `group` | `Organization` | — | — | Named color-coded visual region frame (`label`, `color`) grouping related nodes on canvas. |
| `reroute` | `⚛ Atomic` | `in : AnyValue` | `out : AnyValue` | Zero-overhead wire junction dot for clean Manhattan/Bezier routing. |
| `portal_out` | `⚛ Atomic` | `in : AnyValue` | — | Named wireless signal transmitter (`portalName`) eliminating long cross-canvas wire spaghetti. |
| `portal_in` | `⚛ Atomic` | — | `out : AnyValue` | Matching wireless signal receiver (`portalName`) preserving full typechecking & causal trace. |
| `app_preview` | `▣ View` | `data : AnyValue` | — | Resizable live embedded application preview frame directly on the node canvas (Desktop/Tablet/Mobile presets). |
| `template_preview` | `▣ View` | `template : Template` | — | Live embedded `ControlTemplate` preview card with Normal/Hover/Active/Disabled state simulation. |
