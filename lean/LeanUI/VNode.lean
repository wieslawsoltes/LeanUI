import LeanUI.Expr

/-!
  # LeanUI.VNode
  Core typed declarative View AST (`VNode S A`) and serializable reactive view AST (`ReactiveVNode`)
  for direct Lean 4 -> HTML/JS code generation.
-/

namespace LeanUI

inductive VNode (S A : Type) where
  | container   (tag : String) (layout : String) (children : List (VNode S A))
  | conditional (invert : Bool) (whenCond : S → Bool) (children : List (VNode S A))
  | tabs        (labels : List String) (active : S → Nat) (children : List (VNode S A))
  | text        (tag : String) (render : S → String)
  | input       (kind : String) (label : String) (value : S → String) (onChange : String → Option A)
  | textarea    (label : String) (value : S → String) (onChange : String → Option A)
  | select      (label : String) (options : List String) (value : S → String) (onChange : String → Option A)
  | toggle      (label : String) (checked : S → Bool) (onChange : Bool → Option A)
  | button      (label : String) (disabled : S → Bool) (onClick : Option A)
  | progress    (label : String) (value : S → Nat) (maxVal : S → Nat)
  | alert       (title : String) (variant : String) (visible : S → Bool) (body : S → String)
  | list        (ordered : Bool) (emptyText : String) (items : S → List String)
  | table       (headers : List String) (emptyText : String) (rows : S → List (List String))
  | subprogram  (name : String)

inductive ReactiveVNode where
  | container   (tag : String) (layout : String) (styleVariant : String) (children : List ReactiveVNode)
  | conditional (invert : Bool) (whenKey : Option String) (children : List ReactiveVNode)
  | tabs        (labels : List String) (activeKey : Option String) (children : List ReactiveVNode)
  | text        (tag : String) (staticText : String) (prefixText : String) (suffixText : String) (bindKey : Option String)
  | input       (kind : String) (label : String) (placeholder : String) (bindState : Option String) (bindType : LeanType)
  | textarea    (label : String) (placeholder : String) (rows : Nat) (bindState : Option String)
  | select      (label : String) (options : List String) (bindState : Option String)
  | toggle      (label : String) (bindState : Option String)
  | button      (label : String) (variant : String) (disabledKey : Option String) (actionName : Option String)
  | progress    (label : String) (maxStatic : Nat) (valueKey : Option String) (maxKey : Option String)
  | alert       (title : String) (staticText : String) (variant : String) (visibleKey : Option String)
  | list        (ordered : Bool) (itemTemplate : String) (emptyText : String) (itemsKey : Option String)
  | table       (headers : List String) (keys : List String) (emptyText : String) (rowsKey : Option String)
  | subprogram  (name : String)
  deriving Repr, BEq

end LeanUI
