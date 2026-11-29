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
    | .scroll _ maxHeightPx _ children => maxHeightPx ≥ 80 ∧ VNode.listWellFormed s children
    | .card title _ children        => title.length > 0 ∧ VNode.listWellFormed s children
    | .modal title _ children       => title.length > 0 ∧ VNode.listWellFormed s children
    | .accordion summary _ children => summary.length > 0 ∧ VNode.listWellFormed s children
    | .conditional _ _ children     => VNode.listWellFormed s children
    | .tabs labels _ children       => labels.length > 0 ∧ VNode.listWellFormed s children
    | .text _ _                     => True
    | .stat label _ _               => label.length > 0
    | .image _ alt                  => alt.length > 0
    | .input _ label _ _            => label.length > 0
    | .slider label lo hi value _   => label.length > 0 ∧ lo < hi ∧ lo ≤ value s ∧ value s ≤ hi
    | .textarea label _ _           => label.length > 0
    | .select label opts _ _        => label.length > 0 ∧ opts.length > 0
    | .toggle label _ _             => label.length > 0
    | .button label _ _             => label.length > 0
    | .progress label _ _           => label.length > 0
    | .alert title _ _ _            => title.length > 0
    | .list _ _ _                   => True
    | .table headers _ _            => headers.length > 0
    | .navbar brand links           => brand.length > 0 ∧ links.length > 0
    | .badge label _                => label.length > 0
    | .avatar _ _ alt sizePx        => alt.length > 0 ∧ sizePx ≥ 16
    | .divider _ _                  => True
    | .grid cols _ children         => cols ≥ 1 ∧ VNode.listWellFormed s children
    | .splitView _ ratio children   => ratio ≥ 10 ∧ ratio ≤ 90 ∧ VNode.listWellFormed s children
    | .drawer title _ _ children    => title.length > 0 ∧ VNode.listWellFormed s children
    | .navRail _ _ items _ children => items.length > 0 ∧ VNode.listWellFormed s children
    | .commandBar title items children => title.length > 0 ∧ items.length > 0 ∧ VNode.listWellFormed s children
    | .dockLayout _ l r b children  => l ≥ 100 ∧ r ≥ 100 ∧ b ≥ 60 ∧ VNode.listWellFormed s children
    | .dockPane title _ _ children  => title.length > 0 ∧ VNode.listWellFormed s children
    | .tabView _ _ labels _ children => labels.length > 0 ∧ VNode.listWellFormed s children
    | .tabPage title _ children     => title.length > 0 ∧ VNode.listWellFormed s children
    | .chart _ title _              => title.length > 0
    | .stepper steps _              => steps.length > 0
    | .breadcrumb items _           => items.length > 0
    | .chipGroup label opts _ _     => label.length > 0 ∧ opts.length > 0
    | .datePicker label _ _ _       => label.length > 0
    | .colorPicker label _ _        => label.length > 0
    | .rating label maxStars _ _    => label.length > 0 ∧ maxStars ≥ 1
    | .codeBlock title _ _          => title.length > 0
    | .treeView title _             => title.length > 0
    | .templatedControl tpl _ _ _ children => tpl.length > 0 ∧ VNode.listWellFormed s children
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

/-- Any proven `VNode.wellFormed` theorem lifts automatically to ALL reachable states from `initState`. -/
theorem UISpec.reachable_view_well_formed {S A : Type}
    (spec : UISpec S A)
    (hView : ∀ s, spec.invariant s → VNode.wellFormed s spec.view)
    (actions : List A) :
    VNode.wellFormed (spec.runActions spec.initState actions) spec.view :=
  hView (spec.runActions spec.initState actions) (spec.reachable_preserves_inv actions)

/-- Pure state reducer determinism: identical state + action always yields identical next state. -/
theorem UISpec.update_deterministic {S A : Type} (spec : UISpec S A)
    (s : S) (a : A) (s₁ s₂ : S)
    (h₁ : spec.update s a = s₁) (h₂ : spec.update s a = s₂) :
    s₁ = s₂ := by
  rw [← h₁, ← h₂]

end LeanUI
