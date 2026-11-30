-- Sample standalone Lean 4 specification verified by LeanUI.Runtime & LeanUI.Lean.Build

namespace CounterSample

structure State where
  count : Nat
  maxLimit : Nat
  deriving Repr, DecidableEq

def initState : State := { count := 0, maxLimit := 10 }

inductive Action where
  | Increment
  | Decrement
  | Reset
  deriving Repr, DecidableEq

def update (s : State) (a : Action) : State :=
  match a with
  | .Increment => { s with count := min s.maxLimit (s.count + 1) }
  | .Decrement => { s with count := s.count - 1 }
  | .Reset => { s with count := 0 }

def withinBounds (s : State) : Prop := s.count ≤ s.maxLimit

theorem init_preserves_inv : withinBounds initState := by
  simp [withinBounds, initState]

theorem step_preserves_inv (s : State) (a : Action) (h : withinBounds s) :
    withinBounds (update s a) := by
  cases a <;> simp_all [withinBounds, update] <;> omega

end CounterSample
