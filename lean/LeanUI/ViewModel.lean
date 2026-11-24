import LeanUI.VNode

/-!
  # LeanUI.ViewModel
  Formal specification record bundling ViewModel state, pure reducer,
  state invariants, preservation proofs, and declarative View AST.
-/

namespace LeanUI

structure UISpec (S A : Type) where
  title     : String
  initState : S
  update    : S → A → S
  invariant : S → Prop
  init_ok   : invariant initState
  step_ok   : ∀ (s : S) (a : A), invariant s → invariant (update s a)
  view      : VNode S A

/-- Execute an arbitrary sequence of user actions starting from state `s`. -/
def UISpec.runActions {S A : Type} (spec : UISpec S A) (s : S) : List A → S
  | []      => s
  | a :: as => spec.runActions (spec.update s a) as

/-- Multi-step invariant preservation by structural induction over action traces. -/
theorem UISpec.runActions_preserves_inv {S A : Type} (spec : UISpec S A)
    (actions : List A) (s : S) (h : spec.invariant s) :
    spec.invariant (spec.runActions s actions) := by
  induction actions generalizing s with
  | nil => exact h
  | cons a as ih =>
    exact ih (spec.update s a) (spec.step_ok s a h)

/-- Every state reachable from `initState` satisfies the ViewModel invariant. -/
theorem UISpec.reachable_preserves_inv {S A : Type} (spec : UISpec S A) (actions : List A) :
    spec.invariant (spec.runActions spec.initState actions) :=
  spec.runActions_preserves_inv actions spec.initState spec.init_ok

/-! ## Reactive CodeGen Descriptor (Compiled directly inside Lean 4) -/

structure StateFieldSpec where
  name     : String
  leanType : LeanType
  initExpr : Expr
  deriving Repr, BEq

structure ComputedSpec where
  name     : String
  leanType : LeanType
  expr     : Expr
  deriving Repr, BEq

structure ActionAssignSpec where
  field    : String
  leanType : LeanType
  rhs      : Expr
  deriving Repr, BEq

structure ActionSpec where
  name        : String
  assignments : List ActionAssignSpec
  deriving Repr, BEq

structure InvariantSpec where
  name : String
  expr : Expr
  deriving Repr, BEq

structure ReactiveAppSpec where
  title      : String
  states     : List StateFieldSpec
  computeds  : List ComputedSpec
  actions    : List ActionSpec
  invariants : List InvariantSpec
  roots      : List ReactiveVNode
  deriving Repr, BEq

end LeanUI
