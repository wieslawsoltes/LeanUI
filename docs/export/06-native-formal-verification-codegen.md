# Native Formal Verification in Code Generation

Many target languages do not need defensive runtime invariant-checking boilerplate (`checkInvariants()` and redundant post-condition error branches) because they support **native compile-time formal verification** — led by **[Osprey](https://www.ospreylang.dev/)** (which integrates Lean 4 as its authoritative proof oracle, an independent proof kernel, and `IrToLean` LLVM verification), **Lean 4**, **Rust** (Kani / Creusot), **.NET** (`System.Diagnostics.Contracts`), and **C++26 Contracts**.

LeanUI exposes this as an **extensible, registry-driven capability** (`FormalVerificationRegistry` in `@leanui/codegen-common`) that any built-in or third-party codegen target can adopt.

---

## Verification Strategies (`verificationMode`)

Every formal-verification-capable target exposes a unified **Verification Strategy** option in Studio's Code Panel, Export Wizard, and CLI (`--target-opt <target>.verificationMode=<mode>`):

| Mode | Behavior | When to Use |
| :--- | :--- | :--- |
| **`native_formal`** | Uses the target's built-in formal verification constructs and **eliminates defensive runtime invariant boilerplate** (`checkInvariants()`, redundant post-condition branches). Default for **Osprey** and **Lean 4**. | Production builds where static proofs guarantee invariant preservation. |
| **`hybrid`** | Emits native formal verification files/contracts **plus** defensive runtime guards. | FFI boundaries or untrusted host integrations requiring defense-in-depth. |
| **`runtime_boilerplate`** | Emits only traditional runtime invariant checks. | Legacy environments or side-by-side comparison against `native_formal`. |

---

## Built-In Formal Verification Providers

| Provider ID | Bound Targets | Default Mode | Native Artifacts & Verification Command |
| :--- | :--- | :--- | :--- |
| `osprey_lean` | `osprey` | `native_formal` | `proofs/<App>.lean`, `proofs/verify_kernel.osp`, `osprey.toml [verification]`, `@verify(lean: ...)` · `osprey verify` |
| `lean_native` | `lean` | `native_formal` | Kernel-checked Lean 4 theorems (`by decide` / `by omega`) · `lake env lean` |
| `rust_contracts` | `ferroui`, `ratatui` | `runtime_boilerplate` | `proofs/<app>_kani.rs` (`#[kani::proof]`), `#[cfg_attr(kani, kani::requires/ensures)]` · `cargo kani` |
| `dotnet_contracts` | `uno_reactor`, `winui`, `wpf`, `winforms`, `maui`, `terminal_gui` | `runtime_boilerplate` | `Contracts/<App>FormalContracts.cs`, `[ContractInvariantMethod]`, `Contract.Invariant` · `dotnet build -p:CodeContractsRunCodeAnalysis=true` |
| `cpp_contracts` | `qt`, `gtk`, `win32`, `mfc`, `fltk`, `ftxui`, `ncurses` | `runtime_boilerplate` | `contracts/<app>_contracts.hpp`, C++26 `pre(...)` / `post(...)` · `clang++ -std=c++26 -fcontracts` |

---

## Extending with a New Formal-Verification Language

Any target plugin or runtime script can register a new formal verification provider (for example **Ada/SPARK**, **Dafny**, **F\***, or **Liquid Haskell**) using `defaultFormalVerificationRegistry`:

```ts
import { defaultFormalVerificationRegistry } from '@leanui/codegen-common';

defaultFormalVerificationRegistry.register({
  id: 'spark_contracts',
  targetIds: ['ada_spark'],
  support: {
    backendKind: 'spark_contracts',
    label: 'Ada / SPARK GNATprove',
    shortLabel: 'SPARK',
    description: 'Emits Ada/SPARK Pre/Post and Type_Invariant aspects verified by GNATprove.',
    eliminatesRuntimeBoilerplate: true,
    supportedModes: ['native_formal', 'hybrid', 'runtime_boilerplate'],
    defaultMode: 'native_formal',
    verifyCommand: 'gnatprove -P app.gpr',
    nativeConstructs: ['Pre =>', 'Post =>', 'Type_Invariant']
  },
  emit(ir, graph, mode) {
    return {
      backendKind: 'spark_contracts',
      mode,
      boilerplateEliminated: mode === 'native_formal',
      inlineHeader: '-- Formal Verification: Ada/SPARK GNATprove',
      invariantSection: '',
      actionContracts: {},
      companionFiles: {},
      verifyCommand: 'gnatprove -P app.gpr',
      eliminatedBoilerplateSummary: ['Replaced runtime checks with SPARK Pre/Post contracts']
    };
  }
});
```

Once registered, `defaultCodegenRegistry.getEffectiveOptionsSchema(targetId)` automatically exposes the **Verification Strategy** control in Studio's Code Panel, Export Wizard, and CLI, and `defaultCodegenRegistry.generateProject(...)` automatically bundles the provider's companion verification files.

---

## Osprey Showcase Example Projects

Explore three complete generated Osprey projects in [`examples/osprey/`](https://github.com/wieslawsoltes/LeanUI/tree/main/examples/osprey):

1. **`examples/osprey/verified-bank-ledger/`** — Conservation-of-funds & non-negativity Lean 4 proofs (`Default .osp`, Native LLVM) with a side-by-side `comparison/` file showing the exact runtime boilerplate eliminated.
2. **`examples/osprey/verified-reactor-safety/`** — Thermal & coolant safety invariants compiled with ML Layout (`.ospml`) targeting WebAssembly (`wasm32`).
3. **`examples/osprey/verified-enterprise-solution/`** — Multi-module Osprey workspace with multi-oracle `[verification]` manifest and a Studio-loadable `OspreyVerifiedSuite.leanui-sln.json`.
