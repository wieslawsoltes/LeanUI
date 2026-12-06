# Part 2 — Proving State Invariants & Action Guards in Lean 4

> **Series: Lean 4 Formal Proof Verification for Automated Testing & Universal E2E**
> [← Part 1](./01-why-formal-proofs-plus-e2e-testing.md) · **Part 2 of 6** · [Part 3 — Compiling E2E Scenarios to Lean 4 Theorems →](./03-compiling-e2e-scenarios-to-lean-theorems.md)

---

## 1. Anatomy of an Inductive Invariant Proof

Whenever you run **`λ Lean 4 Proofs`** in Automated Testing Studio or execute `leanui test prove`, LeanUI translates your ViewModel graph into a self-contained Lean 4 theory with four canonical artifacts:

1. **`structure State`**: Every `StateNode` becomes a typed Lean 4 field (`Nat`, `Int`, `Bool`, `String`).
2. **`inductive Action`**: Every `ActionNode` becomes an explicit constructor of a closed sum type.
3. **`def Inv (s : State) : Prop`**: The conjunction of every `InvariantNode` expression in the graph.
4. **`def step (s : State) (a : Action) : State`**: Total, deterministic transition semantics for each action.

From those four definitions, LeanUI proves **base case + inductive step**:

```lean
theorem init_satisfies_invariants : Inv init := by
  simp [Inv, init]

theorem step_preserves_invariants (s : State) (a : Action) (h : Inv s) :
    Inv (step s a) := by
  cases a <;> simp [step, Inv] at h ⊢ <;> omega
```

Notice the power of `cases a`: Lean 4 forces you to prove invariant preservation across **every single action** in your application — if a developer adds a new button or action tomorrow that forgets a bounds guard, the proof fails at compile time before PR review.

---

## 2. Three Real-World Proof Patterns Included as Live LeanUI Samples

### Pattern A — Financial Conservation of Funds (`appium_mobile_banking_testing`)
In the **Appium 2 Mobile Banking E2E Sample**, a user moves money between `checkingBalance` and `savingsBalance` subject to `biometricOk` and `dailyLimit`.

- **Invariants**:
  - `conservationOfFunds`: `checkingBalance + savingsBalance == totalReserve`
  - `dailyTransferWithinLimit`: `dailyUsed <= dailyLimit`
- **Why Testing Alone Misses Edge Cases**: A test that transfers `$100` twice passes, even if a rounding or double-debit bug breaks conservation when `checkingBalance < transferAmount`.
- **Lean 4 Proof Obligation**: `step_preserves_invariants` proves that for *every* starting ledger satisfying `checking + savings = 1500`, neither `TransferToSavings`, `TransferToChecking`, nor `ResetLedger` can create or destroy a single dollar.

### Pattern B — Security Lockout & RBAC Privilege Escalation (`e2e_auth_rbac_security_testing`)
In the **Auth, MFA & RBAC Security Testing Sample**:
- **Invariants**:
  - `attemptsWithinLimit`: `failedAttempts <= maxAttempts`
  - `lockedCannotAuth`: `!isLocked || !isAuthenticated`
  - `adminRequiresMfa`: `roleLevel < 2 || (isAuthenticated && mfaVerified)`
- **Guard Safety Theorem (`guard_prevents_invalid_transition`)**: Proves that calling `VerifyPasswordAndMfa` when `isLocked == true` or calling `ElevateToAdmin` before MFA verification leaves privileged fields safely unchanged.

### Pattern C — Safety Interlocks (`lean_proof_driven_testing_lab`)
In the **Lean 4 Proof-Driven Testing & Fuzz Lab**:
- **Invariants**:
  - `pressureNeverExceedsSafeMax`: `pressureBar <= maxSafeBar`
  - `alarmRequiresReliefValve`: `!alarmTripped || valveOpen`
- **Combined With 250-Run Fuzzing**: Even across 250 randomized sequences of `InjectPressure`, `OpenReliefValve`, `EmergencyScram`, and `ResetSafetyController`, both the Lean 4 proof engine and the fuzzer confirm 0 violations.

---

## 3. What Happens When a Guard Is Missing?

Suppose you weaken `InjectPressure` so it omits clamping at `maxSafeBar`. Immediately:
1. **`λ Lean 4 Proofs` flips to `⚠ REFUTED`** on `step_preserves_invariants` and `guard_prevents_invalid_transition`.
2. **Concrete Counterexample**: LeanUI's symbolic + bounded model checker produces the minimal violating state (e.g., `pressureBar = 95 → InjectPressure → pressureBar = 110 > maxSafeBar (100)`).
3. **Zero Wasted E2E Minutes**: CI rejects the faulty state machine in `< 500ms` instead of spinning up Selenium Grid 4 containers or Android emulators.

---

## 4. Try It Now

```bash
leanui test sample e2e_auth_rbac_security_testing
leanui test sample appium_mobile_banking_testing
leanui test sample lean_proof_driven_testing_lab
```

Next: [Part 3 — Compiling E2E Scenarios to Lean 4 Trace Soundness Theorems →](./03-compiling-e2e-scenarios-to-lean-theorems.md)
