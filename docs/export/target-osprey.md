# Osprey (LLVM Functional · Effects & WASM) Export

The **Osprey (LLVM Functional · Effects & WASM)** exporter compiles formally verified LeanUI specs into idiomatic **[Osprey](https://www.ospreylang.dev/)** (`Nimblesite/osprey`) — a modern, statically typed functional programming language written in Rust and compiling natively via **LLVM** to **Native binaries**, **WebAssembly (`wasm32`)**, and **C ABI libraries**. LeanUI’s pure state machines, guarded transitions, UI rendering, and OS/Hardware/UX boundaries map naturally to Osprey’s **algebraic data types (`type`)**, **panic-free `Result<T, E>` + exhaustive `match`**, and **compile-time checked Algebraic Effects (`effect` / `perform` / `handle` / `handler`)** across all **3 official Osprey surface syntax flavors** (`Default .osp`, `ML .ospml`, and `Python .py`).

<!-- diagram: export-target-osprey | Osprey (LLVM Functional · Effects & WASM) Compilation Pipeline — SpecGraph → CodegenGraphIR → Osprey Native Artifacts & Companion Runtimes -->

---

## Target Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `osprey` |
| **CLI Aliases** | `osp`, `ospreylang`, `ospml` |
| **Category** | Native OS & Desktop (`native`) |
| **Primary Language** | `osprey` (`.osp`) |
| **Default File Name** | `cart_calculator.osp` |
| **Platform Summary** | LLVM Native · WebAssembly (wasm32) · C ABI · Algebraic Effects & Result Safety |
| **Single-File Preview & Download** | Yes (`118` lines on `CartCalculator` preset) |
| **Runnable Project ZIP** | Yes (full buildable project scaffold) |
| **Multi-Screen Solution ZIP** | Yes (multi-module navigation + shared state) |

### When to Choose Osprey
- Compile verified LeanUI state machines to native LLVM binaries, WebAssembly (`wasm32`), or C ABI shared libraries with zero runtime panics (`Result<State, string>`).
- Model UI rendering (`effect UiRender`), logging (`effect Log`), OS/Hardware bridges (`effect OsHardware`), and Cross-Framework UX (`effect FrameworkUx`) as compile-time checked algebraic effects — automatically testable with zero manual DI via built-in `test("...", fn() => { handle ... expect(...) })`.
- Switch surface syntax freely between **Default (`.osp`)**, **ML offside layout (`.ospml`)**, and **Python flavor (`.py`)** — all lowering to the exact same Osprey AST.

---

## Configurable Export Options (`optionsSchema`)

Configure these options live in **Studio’s Unified Code Panel**, inside the **Export Wizard**, or via repeatable `--target-opt` flags in `@leanui/cli`:

| Option Key | Label | Allowed Values | Default | CLI Override Example |
| :--- | :--- | :--- | :--- | :--- |
| `verificationMode` | Verification Strategy | `native_formal` (Native Formal Verification — Zero Runtime Boilerplate)<br>`hybrid` (Native Formal + Runtime Guards)<br>`runtime_boilerplate` (Runtime Boilerplate Only) | `native_formal` | `--target-opt osprey.verificationMode=native_formal` |
| `flavor` | Syntax Flavor | `default` (Default (.osp))<br>`ml` (ML Layout (.ospml))<br>`python` (Python Flavor (.py)) | `default` | `--target-opt osprey.flavor=ml` |
| `compileTarget` | LLVM Target | `native` (Native LLVM Binary)<br>`wasm32` (WebAssembly (wasm32))<br>`c_abi` (C ABI Shared Library) | `native` | `--target-opt osprey.compileTarget=wasm32` |
| `artifact` | Artifact | `app` (Application Source)<br>`proof` (Lean 4 Proof Oracle (.lean))<br>`manifest` (`osprey.toml [verification]`)<br>`tests` (Effect-Mocked Test Suite)<br>`all` (All Combined) | `app` | `--target-opt osprey.artifact=proof` |

### Built-In Lean 4 Verification & Zero Runtime Boilerplate

Osprey natively uses **Lean 4** as its authoritative proof oracle, paired with Osprey's independent proof kernel and `IrToLean` LLVM verification. In the default `verificationMode: native_formal` mode, LeanUI **eliminates defensive runtime `checkInvariants()` polling and post-condition error branches** from generated Osprey code and instead emits:

- `proofs/<App>.lean` — Lean 4 specification and invariant preservation theorems
- `proofs/verify_kernel.osp` — Osprey independent proof-kernel verification harness
- `osprey.toml` `[verification]` — `engine = "lean4"`, `kernel = "osprey-independent"`, `ir_to_lean = true`, `strict_reject = true`, `runtime_invariant_checks = false`
- `@verify(lean: "proofs/<App>.lean#<action>_preserves_inv", kernel: "osprey-independent")` annotations on transitions

See the runnable showcase projects in `examples/osprey/` (`verified-bank-ledger`, `verified-reactor-safety`, and `verified-enterprise-solution`) and the [Native Formal Verification CodeGen Guide](./06-native-formal-verification-codegen.md).

---

## LeanUI Graph → Osprey Mapping

| LeanUI Graph Construct | Generated Osprey Idiom |
| :--- | :--- |
| `StateNode` (`Nat`/`Int`/`Bool`/`String`) | Immutable record `type <App>State = { ... }` with `initState` and `clampNat` enforcing `Nat >= 0` |
| `ComputedNode` | Pure Hindley–Milner inferred functions `fn <name>(state) = ...` |
| `ActionNode` + `guard` | Sum type `type <App>Action = ...` + total exhaustive `fn update(state, action) = match action { ... }` returning `Success { value: next }` or `Error { message }` |
| `CollectionNode` | Immutable `list<string>` fields on `<App>State` |
| `InvariantNode` | `fn checkInvariants(state)` checked on every transition + automated `tests/<app>_test.osp` regression tests using `test(...)` and `expect(...)` |
| UI Controls & Side Effects | Checked `effect UiRender { emitNode, emitStatus }` performed by `renderView(state)` and satisfied by production or mock `handler UiRender { ... }` |

---

## Live Generated Code Example (`CartCalculator` Preset)

Below is actual live output emitted by `defaultCodegenRegistry.generateSingle('osprey', clonePreset('cart'))` with default options:

```rust
// Auto-generated by LeanUI Osprey CodeGen (https://www.ospreylang.dev/)
// Spec: CartCalculator (2 state, 1 computed, 2 actions, 1 invariants)
// Target: native · Flavor: Default (.osp)

// =========================================================================
// 1. Safe Arithmetic Helpers (Nat Floor Clamping & Total Division)
// =========================================================================
fn clampNat(x) = if x < 0 then 0 else x
fn minInt(a, b) = if a < b then a else b
fn maxInt(a, b) = if a > b then a else b
fn absInt(x) = if x < 0 then (0 - x) else x

// =========================================================================
// 2. Algebraic Data Types (State & Action Sum Type)
// =========================================================================
type CartCalculatorState = {
    unitPrice: int
    qty: int
    items: list<string>
}

type CartCalculatorAction = AddOne | RemoveOne

let initState = CartCalculatorState {
    unitPrice: 25
    qty: 2
    items: []
}

// =========================================================================
// 3. Derived Computed Properties
// =========================================================================
fn subtotal(state) = clampNat((state.unitPrice * state.qty))

// =========================================================================
// 4. Formal Lean 4 Invariant Predicate (Runtime Mirror)
// =========================================================================
fn checkInvariants(state) = {
    ((subtotal(state) >= 0))
}

fn invariantSummary(state) =
    if checkInvariants(state) then "All 1 Lean 4 invariants verified"
    else "Invariant violation detected"

// =========================================================================
// 5. Checked Algebraic Effects (UI Rendering & Logging Boundary)
// =========================================================================
effect UiRender {
    emitNode: fn(string, string) -> Unit
    emitStatus: fn(string, bool) -> Unit
}

effect Log {
    info: fn(string) -> Unit
}

// =========================================================================
// 6. Total, Panic-Free Transition Reducer (Exhaustive match + Result)
// =========================================================================
fn update(state, action) = match action {
    AddOne => {
        let next = CartCalculatorState {
            unitPrice: state.unitPrice
            qty: clampNat((state.qty + 1))
            items: state.items
        }
        if checkInvariants(next) then Success { value: next }
... (50 more lines in full generated cart_calculator.osp)
```

> [!TIP]
> You can inspect the complete live output for any of LeanUI’s **50 presets** (or your own custom graph) directly inside **LeanUI Studio → Code Panel → Native OS & Desktop → Osprey**, or open it in a split document pane alongside the Graph Canvas.

---

## Exported Project Layout & Companion Runtimes

### Standard Project Files (`CartCalculator`)

| File Path | Role |
| :--- | :--- |
| `osprey.toml` | Generated source / configuration artifact |
| `src/cart_calculator.osp` | Generated source / configuration artifact |
| `tests/cart_calculator_test.osp` | Generated automated invariant verification test suite |
| `Spec/CartCalculator.lean` | Formal Lean 4 invariant specification bundled alongside native code |
| `README.md` | Generated target quickstart & build instructions |

### Automatic Companion Runtimes (`LeanUIFeatures`, `OsHardwareBridge`, `FrameworkUx`)

Generates idiomatic Osprey modules (`src/leanui_features.osp` with atomic math & exhaustive FSMs, `src/os_hardware_bridge.osp` declaring checked `effect OsHardware` + `defaultOsHardwareHandler`, and `src/framework_ux.osp` declaring `type <App>Route`, `effect FrameworkUx`, and `classifyBreakpoint`), all wired cleanly alongside `osprey.toml`.

| Companion Module | Emitted File(s) | Trigger Condition |
| :--- | :--- | :--- |
| **234-Node Feature Runtime** | `src/leanui_features.osp` | Auto-emitted when graph uses specialized atomic/domain nodes |
| **OS / Hardware / Mobile Bridge** | `src/os_hardware_bridge.osp` | Auto-emitted when graph uses OS/hardware/mobile integration nodes |
| **Cross-Framework UX Runtime** | `src/framework_ux.osp` | Auto-emitted when graph uses responsive UX / command / undo / a11y nodes |

---

## Studio, CLI & Native Toolchain Commands

### Export in LeanUI Studio
1. **Live Preview**: Open the **Code** dock panel (or right-click any document tab → **Split Right** → **Code View**), filter by **Native OS & Desktop**, and select **Osprey**.
2. **Export Wizard**: Click **`Export ▾ → Export Wizard (44 Targets)…`**, check **Osprey (LLVM Functional · Effects & WASM)**, adjust options if needed, and click **Download Project ZIP** (or include it in **Export All ZIP**).

### Export & Build from Command Line

**Prerequisites**: Osprey compiler & CLI (`osprey` from https://www.ospreylang.dev/ / `https://github.com/Nimblesite/osprey`) with LLVM toolchain.

```bash
# Export full Osprey project (osprey.toml, src/*.osp, tests/*_test.osp, Spec/*.lean)
leanui --preset cart --target-project osprey:./out-osprey

# Export ML layout (.ospml) or WebAssembly (wasm32) target
leanui --preset cart --targets osprey \
  --target-opt osprey.flavor=ml \
  --target-opt osprey.compileTarget=wasm32 \
  --export-dir ./out-osprey-wasm

# Run, test, and build with the Osprey toolchain
cd ./out-osprey
osprey src/cart_calculator.osp --run
osprey test
osprey build --target=wasm32
```

---

## Best Practices & Target Notes

- CLI aliases `osp`, `ospreylang`, and `ospml` all resolve directly to `osprey`.
- Use `artifact=tests` in Studio or CLI to inspect the generated effect-mocked `test("...", fn() => { handle UiRender { ... } expect(...) })` invariant suite directly.

---

## Related Export Guides

- **[FerroUI (Rust — rsx! / Builder / MVVM + XAML)](./target-ferroui.md)** — FerroUI Rust · rsx! / Builder / Compiled XAML
- **[Lean 4 Formal Spec](./target-lean.md)** — Lean 4 Theorem Prover · Machine-Checked Invariants & Proofs
- **[Standalone HTML5](./target-html.md)** — Zero-Dependency Standalone HTML5 + CSS + Vanilla JS
- **[Export & 44-Target Overview Hub](./00-export-overview.md)**
- **[Multi-Output Split Panels & Export Wizard](./01-export-wizard-and-multi-output.md)**
- **[CLI Export, CI/CD & MCP Tools](./02-cli-and-automation-export.md)**
- **[Companion Runtimes & Feature Parity](./04-companion-runtimes-and-feature-parity.md)**
