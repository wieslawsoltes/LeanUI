import LeanUI.Expr

/-!
  # LeanUI.VNode
  Core typed declarative View AST (`VNode S A`) and serializable reactive view AST (`ReactiveVNode`)
  for direct Lean 4 -> HTML/JS code generation.
-/

namespace LeanUI

inductive VNode (S A : Type) where
  | container (tag : String) (layout : String) (children : List (VNode S A))
  | text      (tag : String) (render : S → String)
  | input     (kind : String) (label : String) (value : S → String) (onChange : String → Option A)
  | button    (label : String) (disabled : S → Bool) (onClick : Option A)

inductive ReactiveVNode where
  | container (tag : String) (layout : String) (styleVariant : String) (children : List ReactiveVNode)
  | text      (tag : String) (staticText : String) (prefixText : String) (suffixText : String) (bindKey : Option String)
  | input     (kind : String) (label : String) (placeholder : String) (bindState : Option String) (bindType : LeanType)
  | button    (label : String) (variant : String) (disabledKey : Option String) (actionName : Option String)
  deriving Repr, BEq

end LeanUI
