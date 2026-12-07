/**
 * Semantic Mathematical Notation AST & Proof Structure Types
 *
 * Powers native W3C MathML Core rendering, LaTeX export, Unicode pretty-printing,
 * accessible spoken mathematics, Gentzen natural deduction trees, Fitch-style
 * structured proofs, and publication-grade Proof Sheets across LeanUI.
 */

export type MathDisplayStyle = 'inline' | 'block';

export type ProofNotationMode = 'math' | 'split' | 'lean' | 'latex';

export type ProofPresentationStyle = 'stacked' | 'gentzen' | 'fitch' | 'textbook';

export type MathBigOpKind = 'sum' | 'prod' | 'int' | 'lim' | 'bigcup' | 'bigcap' | 'bigoplus';

export type MathQuantifierKind = 'forall' | 'exists' | 'exists_unique' | 'lambda';

export interface MathBinder {
  vars: string[];
  domain?: MathAstNode;
  domainOp?: ':' | '∈';
}

export type MathAstNode =
  | { kind: 'number'; value: string }
  | { kind: 'ident'; name: string; style?: 'italic' | 'roman' | 'bold' | 'sans' | 'cal' | 'bb' }
  | { kind: 'string'; value: string }
  | { kind: 'symbol'; op: string; latex?: string; spoken?: string }
  | { kind: 'greek'; name: string; unicode: string; latex: string; spoken: string }
  | { kind: 'bb_set'; letter: string; unicode: string; latex: string; spoken: string }
  | { kind: 'unary'; op: string; arg: MathAstNode }
  | { kind: 'binary'; op: string; left: MathAstNode; right: MathAstNode }
  | { kind: 'frac'; num: MathAstNode; den: MathAstNode }
  | { kind: 'sqrt'; radicand: MathAstNode; index?: MathAstNode }
  | { kind: 'sub'; base: MathAstNode; sub: MathAstNode }
  | { kind: 'sup'; base: MathAstNode; sup: MathAstNode }
  | { kind: 'subsup'; base: MathAstNode; sub: MathAstNode; sup: MathAstNode }
  | { kind: 'accent'; accent: 'overline' | 'hat' | 'vec' | 'tilde'; body: MathAstNode }
  | { kind: 'quantifier'; quantifier: MathQuantifierKind; binders: MathBinder[]; body: MathAstNode }
  | {
      kind: 'bigop';
      op: MathBigOpKind;
      lower?: MathAstNode;
      upper?: MathAstNode;
      body?: MathAstNode;
    }
  | { kind: 'call'; fn: MathAstNode; args: MathAstNode[]; style?: 'paren' | 'space' }
  | { kind: 'member'; object: MathAstNode; field: string }
  | { kind: 'fence'; open: string; close: string; body: MathAstNode }
  | { kind: 'tuple'; items: MathAstNode[]; open?: string; close?: string }
  | { kind: 'set_builder'; elem: MathAstNode; predicate: MathAstNode }
  | { kind: 'piecewise'; branches: Array<{ value: MathAstNode; condition: MathAstNode | 'otherwise' }> }
  | { kind: 'hoare'; pre: MathAstNode; command: MathAstNode; post: MathAstNode }
  | { kind: 'sequent'; context: MathAstNode[]; conclusion: MathAstNode; turnstile?: '⊢' | '⊨' }
  | { kind: 'matrix'; bracket: 'pmatrix' | 'bmatrix' | 'vmatrix'; rows: MathAstNode[][] }
  | { kind: 'record'; fields: Array<{ key: string; value: MathAstNode }> }
  | { kind: 'type_annot'; expr: MathAstNode; typeExpr: MathAstNode }
  | { kind: 'seq'; items: MathAstNode[] };

export interface MathRenderOptions {
  display?: MathDisplayStyle;
  /** Render Lean types like Nat/Int/Real/Bool/Prop as blackboard bold (ℕ, ℤ, ℝ, 𝔹, ℙ). Defaults to true. */
  blackboardTypes?: boolean;
  /** Include <semantics><annotation encoding="application/x-tex"> inside MathML. Defaults to true. */
  includeTexAnnotation?: boolean;
  /** Extra CSS class names added to the root <math> element. */
  className?: string;
}

export interface GentzenNode {
  /** Optional branch label (e.g. "Base Case", "case .Increment") */
  label?: string;
  /** Inference rule name shown to the right of the horizontal bar (e.g. "∀-I", "ω", "decide", "cases") */
  ruleName: string;
  /** Conclusion sequent/formula below the inference bar */
  conclusion: string;
  /** Optional hypotheses context Γ shown left of ⊢ */
  context?: string[];
  /** Premise derivations stacked horizontally above the inference bar */
  premises: GentzenNode[];
  /** Verification status */
  status: 'proved' | 'ok' | 'err';
  /** Optional diagnostic error or explainer tooltip */
  detail?: string;
  /** Optional backing SpecGraph node id for click-to-focus */
  nodeId?: string;
}

export interface FitchLine {
  lineNo: number;
  depth: number;
  isAssumption?: boolean;
  formula: string;
  justification: string;
  refs?: number[];
  status?: 'proved' | 'ok' | 'err';
}

export interface FitchProofModel {
  theoremName: string;
  statement: string;
  lines: FitchLine[];
  status: 'proved' | 'ok' | 'err';
}

export interface MathSymbolEntry {
  symbol: string;
  name: string;
  category:
    | 'Quantifiers & Logic'
    | 'Relations & Order'
    | 'Set Theory & Types'
    | 'Arithmetic & Analysis'
    | 'Greek Letters'
    | 'Proof & Hoare';
  lean: string;
  latex: string;
  spoken: string;
  snippet: string;
  description: string;
}

export interface ProofSheetTheorem {
  name: string;
  kind: 'Theorem' | 'Lemma' | 'Invariant' | 'Hoare Triple' | 'Corollary' | 'Proposition';
  scope: string;
  formula: string;
  hypotheses: Array<{ name: string; type: string }>;
  tacticSummary: string;
  status: 'proved' | 'ok' | 'err';
  gentzen: GentzenNode;
  fitch: FitchProofModel;
  proseSteps: string[];
  nodeId?: string;
}

export interface MathProofSheetModel {
  title: string;
  stateFields: Array<{ name: string; type: string; initValue: string }>;
  actions: Array<{ name: string; transition: string }>;
  invariants: Array<{ name: string; expr: string }>;
  leanDefs: Array<{ name: string; params: string; returnType: string; body: string }>;
  theorems: ProofSheetTheorem[];
  kernelVerified: boolean;
}
