/-!
  # LeanUI.VNode
  Core typed declarative View AST parameterized by ViewModel state `S` and action type `A`.
-/

namespace LeanUI

inductive VNode (S A : Type) where
  | container (tag : String) (layout : String) (children : List (VNode S A))
  | text      (tag : String) (render : S → String)
  | input     (kind : String) (label : String) (value : S → String) (onChange : String → Option A)
  | button    (label : String) (disabled : S → Bool) (onClick : Option A)

end LeanUI
