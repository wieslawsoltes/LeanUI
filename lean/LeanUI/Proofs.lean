import LeanUI.ViewModel

/-!
  # LeanUI.Proofs
  State-of-the-art formal verification predicates & theorem combinators for
  UI View structural/accessibility correctness, Hoare-triple transitions,
  View-to-State consistency constraints, and constructive reachability.
-/

namespace LeanUI

/-! ## Recursive View Well-Formedness & Accessibility Proof Predicate -/

mutual
  def VNode.wellFormed {S A : Type} (s : S) : VNode S A → Prop
    | .container _ _ children       => VNode.listWellFormed s children
    | .card title _ children        => title.length > 0 ∧ VNode.listWellFormed s children
    | .modal title _ children       => title.length > 0 ∧ VNode.listWellFormed s children
    | .accordion summary _ children => summary.length > 0 ∧ VNode.listWellFormed s children
    | .conditional _ _ children     => VNode.listWellFormed s children
    | .tabs labels _ children       => labels.length > 0 ∧ VNode.listWellFormed s children
    | .text _ _                     => True
    | .stat label _ _               => label.length > 0
    | .image _ alt                  => alt.length > 0
    | .input _ label _ _            => label.length > 0
    | .slider label lo hi _ _       => label.length > 0 ∧ lo < hi
    | .textarea label _ _           => label.length > 0
    | .select label opts _ _        => label.length > 0 ∧ opts.length > 0
    | .toggle label _ _             => label.length > 0
    | .button label _ _             => label.length > 0
    | .progress label _ _           => label.length > 0
    | .alert title _ _ _            => title.length > 0
    | .list _ _ _                   => True
    | .table headers _ _            => headers.length > 0
    | .subprogram name              => name.length > 0

  def VNode.listWellFormed {S A : Type} (s : S) : List (VNode S A) → Prop
    | []      => True
    | c :: cs => VNode.wellFormed s c ∧ VNode.listWellFormed s cs
end

/-! ## User-Defined Formal Verification Combinators -/

/-- Hoare-triple contract for a specific Action transition under the ViewModel Invariant. -/
def HoareTriple {S A : Type} (update : S → A → S) (Inv Pre Post : S → Prop) (a : A) : Prop :=
  ∀ s : S, Inv s → Pre s → Post (update s a)

/-- Formal View-to-State consistency rule holding for every invariant-satisfying state. -/
def ViewConstraint {S : Type} (Inv Pre PropV : S → Prop) : Prop :=
  ∀ s : S, Inv s → Pre s → PropV s

/-- Constructive reachability witness: there exists a finite action trace reaching `Goal`. -/
def ReachableGoal {S A : Type} (spec : UISpec S A) (Goal : S → Prop) : Prop :=
  ∃ trace : List A, Goal (spec.runActions spec.initState trace)

/-- Any proven `ViewConstraint` automatically holds for ALL reachable states from `initState`. -/
theorem UISpec.reachable_satisfies_view_constraint {S A : Type}
    (spec : UISpec S A) (Pre PropV : S → Prop)
    (hRule : ViewConstraint spec.invariant Pre PropV)
    (actions : List A)
    (hPre : Pre (spec.runActions spec.initState actions)) :
    PropV (spec.runActions spec.initState actions) :=
  hRule (spec.runActions spec.initState actions) (spec.reachable_preserves_inv actions) hPre

end LeanUI
