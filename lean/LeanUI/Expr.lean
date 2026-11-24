/-!
  # LeanUI.Expr
  Deep-embedded expression AST inside Lean 4 so UI formulas, reducers,
  and invariants can be compiled directly from Lean 4 to JavaScript.
-/

namespace LeanUI

inductive LeanType where
  | nat
  | int
  | string
  | bool
  deriving Repr, BEq

def LeanType.toJsName : LeanType → String
  | .nat    => "Nat"
  | .int    => "Int"
  | .string => "String"
  | .bool   => "Bool"

inductive Expr where
  | litNat  (n : Nat)
  | litInt  (n : Int)
  | litBool (b : Bool)
  | litStr  (s : String)
  | var     (name : String)
  | not     (e : Expr)
  | neg     (e : Expr)
  | add     (a b : Expr)
  | sub     (a b : Expr)
  | mul     (a b : Expr)
  | div     (a b : Expr)
  | mod     (a b : Expr)
  | concat  (a b : Expr)
  | lt      (a b : Expr)
  | le      (a b : Expr)
  | gt      (a b : Expr)
  | ge      (a b : Expr)
  | eq      (a b : Expr)
  | ne      (a b : Expr)
  | and     (a b : Expr)
  | or      (a b : Expr)
  | ite     (cond t e : Expr)
  | strLen  (e : Expr)
  | min     (a b : Expr)
  | max     (a b : Expr)
  | abs     (e : Expr)
  | clamp   (v lo hi : Expr)
  deriving Repr, BEq

def escapeJsString (s : String) : String :=
  let escaped := s.foldl (fun acc ch =>
    match ch with
    | '\\' => acc ++ "\\\\"
    | '"'  => acc ++ "\\\""
    | '\n' => acc ++ "\\n"
    | '\r' => acc ++ "\\r"
    | '\t' => acc ++ "\\t"
    | '<'  => acc ++ "\\u003c"
    | c    => acc.push c
  ) ""
  "\"" ++ escaped ++ "\""

def Expr.toJs : Expr → String
  | .litNat n      => toString n
  | .litInt n      => toString n
  | .litBool b     => if b then "true" else "false"
  | .litStr s      => escapeJsString s
  | .var name      => s!"env.{name}"
  | .not e         => s!"(!{e.toJs})"
  | .neg e         => s!"(-{e.toJs})"
  | .add a b       => s!"({a.toJs} + {b.toJs})"
  | .sub a b       => s!"({a.toJs} - {b.toJs})"
  | .mul a b       => s!"({a.toJs} * {b.toJs})"
  | .div a b       => s!"__leanDiv({a.toJs}, {b.toJs})"
  | .mod a b       => s!"__leanMod({a.toJs}, {b.toJs})"
  | .concat a b    => s!"(String({a.toJs}) + String({b.toJs}))"
  | .lt a b        => s!"({a.toJs} < {b.toJs})"
  | .le a b        => s!"({a.toJs} <= {b.toJs})"
  | .gt a b        => s!"({a.toJs} > {b.toJs})"
  | .ge a b        => s!"({a.toJs} >= {b.toJs})"
  | .eq a b        => s!"({a.toJs} === {b.toJs})"
  | .ne a b        => s!"({a.toJs} !== {b.toJs})"
  | .and a b       => s!"({a.toJs} && {b.toJs})"
  | .or a b        => s!"({a.toJs} || {b.toJs})"
  | .ite c t e     => s!"({c.toJs} ? {t.toJs} : {e.toJs})"
  | .strLen e      => s!"String({e.toJs}).length"
  | .min a b       => s!"Math.min({a.toJs}, {b.toJs})"
  | .max a b       => s!"Math.max({a.toJs}, {b.toJs})"
  | .abs e         => s!"Math.abs({e.toJs})"
  | .clamp v lo hi => s!"__leanClamp({v.toJs}, {lo.toJs}, {hi.toJs})"

end LeanUI
