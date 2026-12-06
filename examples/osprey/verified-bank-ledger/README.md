# Verified Bank Ledger — Osprey Built-In Lean 4 Verification Example

This example demonstrates how LeanUI uses **Osprey’s built-in Lean 4 proof kernel** (`verificationMode: native_formal`) to eliminate defensive runtime invariant boilerplate (`checkInvariants()` and redundant post-condition `if/else` error branches inside `update()`).

## Key Files
- `osprey.toml` — Declares `[verification]` with `engine = "lean4"`, `kernel = "osprey-independent"`, `oracle = "proofs/VerifiedBankLedger.lean"`, `ir_to_lean = true`, and `runtime_invariant_checks = false`.
- `src/verified_bank_ledger.osp` — Clean, total Osprey application with zero runtime invariant polling boilerplate.
- `proofs/VerifiedBankLedger.lean` — Authoritative Lean 4 oracle proving conservation of funds (`checking + escrow == totalSupply`) and non-negativity.
- `proofs/verify_kernel.osp` — Osprey independent proof-kernel verification harness.
- `comparison/verified_bank_ledger_runtime_boilerplate.osp` — Same spec emitted with `verificationMode: runtime_boilerplate` for side-by-side diffing.
- `spec/VerifiedBankLedger.leanui.json` — Original LeanUI SpecGraph (load directly into LeanUI Studio).

## Verify & Run
```bash
osprey verify
osprey src/verified_bank_ledger.osp --run
osprey test
```
