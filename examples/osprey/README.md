# Osprey Built-In Lean 4 Verification Example Projects

These example projects showcase LeanUI’s extensible **Native Formal Verification** code generation pipeline targeting **[Osprey](https://www.ospreylang.dev/)**, which uses Lean 4 as its authoritative mathematical oracle and verifies proofs independently via Osprey’s proof kernel and `IrToLean` LLVM verification.

Instead of emitting defensive runtime `checkInvariants()` polling boilerplate, LeanUI emits clean, total Osprey code paired with `proofs/*.lean` oracles and `osprey.toml` `[verification]` manifests.

| Example Project | Flavor & Target | Highlights |
| :--- | :--- | :--- |
| [`verified-bank-ledger/`](./verified-bank-ledger/) | Default (`.osp`) · Native LLVM | Conservation-of-funds & non-negativity Lean 4 proofs + side-by-side `comparison/` diff against `runtime_boilerplate` |
| [`verified-reactor-safety/`](./verified-reactor-safety/) | ML Layout (`.ospml`) · WebAssembly (`wasm32`) | Bounded thermal & coolant safety invariants with SCRAM transition proofs |
| [`verified-enterprise-solution/`](./verified-enterprise-solution/) | Multi-Module Solution · Native LLVM | Multi-oracle `[verification]` workspace + loadable `OspreyVerifiedSuite.leanui-sln.json` for LeanUI Studio |

Regenerate anytime from the repository root with:

```bash
node scripts/generate-osprey-examples.mjs
```
