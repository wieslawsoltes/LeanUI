/**
 * Comprehensive Mathematical Symbol & Operator Tables for Lean 4, LaTeX & MathML
 */
import type { MathSymbolEntry } from './ast.js';

export interface GreekInfo {
  unicode: string;
  latex: string;
  spoken: string;
}

export const GREEK_LETTERS: Record<string, GreekInfo> = {
  alpha: { unicode: 'α', latex: '\\alpha', spoken: 'alpha' },
  beta: { unicode: 'β', latex: '\\beta', spoken: 'beta' },
  gamma: { unicode: 'γ', latex: '\\gamma', spoken: 'gamma' },
  delta: { unicode: 'δ', latex: '\\delta', spoken: 'delta' },
  epsilon: { unicode: 'ε', latex: '\\epsilon', spoken: 'epsilon' },
  varepsilon: { unicode: 'ε', latex: '\\varepsilon', spoken: 'epsilon' },
  zeta: { unicode: 'ζ', latex: '\\zeta', spoken: 'zeta' },
  eta: { unicode: 'η', latex: '\\eta', spoken: 'eta' },
  theta: { unicode: 'θ', latex: '\\theta', spoken: 'theta' },
  iota: { unicode: 'ι', latex: '\\iota', spoken: 'iota' },
  kappa: { unicode: 'κ', latex: '\\kappa', spoken: 'kappa' },
  lambda: { unicode: 'λ', latex: '\\lambda', spoken: 'lambda' },
  mu: { unicode: 'μ', latex: '\\mu', spoken: 'mu' },
  nu: { unicode: 'ν', latex: '\\nu', spoken: 'nu' },
  xi: { unicode: 'ξ', latex: '\\xi', spoken: 'xi' },
  pi: { unicode: 'π', latex: '\\pi', spoken: 'pi' },
  rho: { unicode: 'ρ', latex: '\\rho', spoken: 'rho' },
  sigma: { unicode: 'σ', latex: '\\sigma', spoken: 'sigma' },
  tau: { unicode: 'τ', latex: '\\tau', spoken: 'tau' },
  upsilon: { unicode: 'υ', latex: '\\upsilon', spoken: 'upsilon' },
  phi: { unicode: 'φ', latex: '\\phi', spoken: 'phi' },
  varphi: { unicode: 'φ', latex: '\\varphi', spoken: 'phi' },
  chi: { unicode: 'χ', latex: '\\chi', spoken: 'chi' },
  psi: { unicode: 'ψ', latex: '\\psi', spoken: 'psi' },
  omega: { unicode: 'ω', latex: '\\omega', spoken: 'omega' },
  Gamma: { unicode: 'Γ', latex: '\\Gamma', spoken: 'capital gamma' },
  Delta: { unicode: 'Δ', latex: '\\Delta', spoken: 'capital delta' },
  Theta: { unicode: 'Θ', latex: '\\Theta', spoken: 'capital theta' },
  Lambda: { unicode: 'Λ', latex: '\\Lambda', spoken: 'capital lambda' },
  Xi: { unicode: 'Ξ', latex: '\\Xi', spoken: 'capital xi' },
  Pi: { unicode: 'Π', latex: '\\Pi', spoken: 'capital pi' },
  Sigma: { unicode: 'Σ', latex: '\\Sigma', spoken: 'capital sigma' },
  Phi: { unicode: 'Φ', latex: '\\Phi', spoken: 'capital phi' },
  Psi: { unicode: 'Ψ', latex: '\\Psi', spoken: 'capital psi' },
  Omega: { unicode: 'Ω', latex: '\\Omega', spoken: 'capital omega' }
};

export const UNICODE_TO_GREEK: Record<string, { name: string } & GreekInfo> = Object.fromEntries(
  Object.entries(GREEK_LETTERS).map(([name, info]) => [info.unicode, { name, ...info }])
);

export interface BlackboardSetInfo {
  letter: string;
  unicode: string;
  latex: string;
  spoken: string;
}

/** Lean 4 / mathematical standard blackboard-bold sets. */
export const BLACKBOARD_TYPES: Record<string, BlackboardSetInfo> = {
  Nat: { letter: 'N', unicode: 'ℕ', latex: '\\mathbb{N}', spoken: 'natural numbers' },
  Int: { letter: 'Z', unicode: 'ℤ', latex: '\\mathbb{Z}', spoken: 'integers' },
  Rat: { letter: 'Q', unicode: 'ℚ', latex: '\\mathbb{Q}', spoken: 'rational numbers' },
  Real: { letter: 'R', unicode: 'ℝ', latex: '\\mathbb{R}', spoken: 'real numbers' },
  Float: { letter: 'R', unicode: 'ℝ', latex: '\\mathbb{R}', spoken: 'real numbers' },
  Complex: { letter: 'C', unicode: 'ℂ', latex: '\\mathbb{C}', spoken: 'complex numbers' },
  Bool: { letter: 'B', unicode: '𝔹', latex: '\\mathbb{B}', spoken: 'booleans' },
  Prop: { letter: 'P', unicode: 'ℙ', latex: '\\mathbb{P}', spoken: 'propositions' }
};

export const BLACKBOARD_LETTER_MAP: Record<string, BlackboardSetInfo> = {
  N: BLACKBOARD_TYPES.Nat,
  Z: BLACKBOARD_TYPES.Int,
  Q: BLACKBOARD_TYPES.Rat,
  R: BLACKBOARD_TYPES.Real,
  C: BLACKBOARD_TYPES.Complex,
  B: BLACKBOARD_TYPES.Bool,
  P: BLACKBOARD_TYPES.Prop,
  F: { letter: 'F', unicode: '𝔽', latex: '\\mathbb{F}', spoken: 'field F' },
  K: { letter: 'K', unicode: '𝕂', latex: '\\mathbb{K}', spoken: 'field K' },
  S: { letter: 'S', unicode: '𝕊', latex: '\\mathbb{S}', spoken: 'state space S' },
  T: { letter: 'T', unicode: '𝕋', latex: '\\mathbb{T}', spoken: 'type T' },
  V: { letter: 'V', unicode: '𝕍', latex: '\\mathbb{V}', spoken: 'view model space' }
};

export const UNICODE_TO_BLACKBOARD: Record<string, BlackboardSetInfo> = {
  'ℕ': BLACKBOARD_TYPES.Nat,
  'ℤ': BLACKBOARD_TYPES.Int,
  'ℚ': BLACKBOARD_TYPES.Rat,
  'ℝ': BLACKBOARD_TYPES.Real,
  'ℂ': BLACKBOARD_TYPES.Complex,
  '𝔹': BLACKBOARD_TYPES.Bool,
  'ℙ': BLACKBOARD_TYPES.Prop,
  '𝔽': BLACKBOARD_LETTER_MAP.F,
  '𝕊': BLACKBOARD_LETTER_MAP.S,
  '𝕍': BLACKBOARD_LETTER_MAP.V
};

export interface OperatorRenderInfo {
  mathml: string;
  unicode: string;
  latex: string;
  spoken: string;
}

export const OPERATOR_INFO: Record<string, OperatorRenderInfo> = {
  '∧': { mathml: '∧', unicode: '∧', latex: '\\land', spoken: 'and' },
  '∨': { mathml: '∨', unicode: '∨', latex: '\\lor', spoken: 'or' },
  '¬': { mathml: '¬', unicode: '¬', latex: '\\neg', spoken: 'not' },
  '→': { mathml: '→', unicode: '→', latex: '\\to', spoken: 'implies' },
  '⇒': { mathml: '⇒', unicode: '⇒', latex: '\\implies', spoken: 'implies' },
  '⟹': { mathml: '⟹', unicode: '⟹', latex: '\\implies', spoken: 'implies' },
  '↔': { mathml: '↔', unicode: '↔', latex: '\\leftrightarrow', spoken: 'if and only if' },
  '⇔': { mathml: '⇔', unicode: '⇔', latex: '\\iff', spoken: 'if and only if' },
  '⟺': { mathml: '⟺', unicode: '⟺', latex: '\\iff', spoken: 'if and only if' },
  '⊕': { mathml: '⊕', unicode: '⊕', latex: '\\oplus', spoken: 'exclusive or' },
  '⊗': { mathml: '⊗', unicode: '⊗', latex: '\\otimes', spoken: 'tensor product' },
  '∘': { mathml: '∘', unicode: '∘', latex: '\\circ', spoken: 'composed with' },
  '↦': { mathml: '↦', unicode: '↦', latex: '\\mapsto', spoken: 'maps to' },
  '⊢': { mathml: '⊢', unicode: '⊢', latex: '\\vdash', spoken: 'proves' },
  '⊨': { mathml: '⊨', unicode: '⊨', latex: '\\models', spoken: 'models' },
  '≤': { mathml: '≤', unicode: '≤', latex: '\\le', spoken: 'less than or equal to' },
  '≥': { mathml: '≥', unicode: '≥', latex: '\\ge', spoken: 'greater than or equal to' },
  '≠': { mathml: '≠', unicode: '≠', latex: '\\ne', spoken: 'not equal to' },
  '=': { mathml: '=', unicode: '=', latex: '=', spoken: 'equals' },
  '≡': { mathml: '≡', unicode: '≡', latex: '\\equiv', spoken: 'is equivalent to' },
  '≈': { mathml: '≈', unicode: '≈', latex: '\\approx', spoken: 'approximately equals' },
  '≅': { mathml: '≅', unicode: '≅', latex: '\\cong', spoken: 'is isomorphic to' },
  '<': { mathml: '<', unicode: '<', latex: '<', spoken: 'less than' },
  '>': { mathml: '>', unicode: '>', latex: '>', spoken: 'greater than' },
  '∈': { mathml: '∈', unicode: '∈', latex: '\\in', spoken: 'in' },
  '∉': { mathml: '∉', unicode: '∉', latex: '\\notin', spoken: 'not in' },
  '⊆': { mathml: '⊆', unicode: '⊆', latex: '\\subseteq', spoken: 'subset or equal to' },
  '⊂': { mathml: '⊂', unicode: '⊂', latex: '\\subset', spoken: 'strict subset of' },
  '∪': { mathml: '∪', unicode: '∪', latex: '\\cup', spoken: 'union' },
  '∩': { mathml: '∩', unicode: '∩', latex: '\\cap', spoken: 'intersection' },
  '∖': { mathml: '∖', unicode: '∖', latex: '\\setminus', spoken: 'set minus' },
  '×': { mathml: '×', unicode: '×', latex: '\\times', spoken: 'times' },
  '·': { mathml: '·', unicode: '·', latex: '\\cdot', spoken: 'times' },
  '+': { mathml: '+', unicode: '+', latex: '+', spoken: 'plus' },
  '−': { mathml: '−', unicode: '−', latex: '-', spoken: 'minus' },
  '-': { mathml: '−', unicode: '−', latex: '-', spoken: 'minus' },
  '±': { mathml: '±', unicode: '±', latex: '\\pm', spoken: 'plus or minus' },
  '÷': { mathml: '÷', unicode: '÷', latex: '\\div', spoken: 'divided by' },
  'mod': { mathml: 'mod', unicode: 'mod', latex: '\\bmod', spoken: 'modulo' },
  ':=': { mathml: '≔', unicode: '≔', latex: '\\coloneqq', spoken: 'defined as' },
  '≔': { mathml: '≔', unicode: '≔', latex: '\\coloneqq', spoken: 'defined as' },
  '::': { mathml: '∷', unicode: '::', latex: '::', spoken: 'cons' },
  '++': { mathml: '⧺', unicode: '⧺', latex: '\\mathbin{++}', spoken: 'concat' },
  ':': { mathml: ':', unicode: ':', latex: ':', spoken: 'of type' }
};

/** Interactive Math Symbol Palette for LeanUI Proof Workbench & Node Inspector */
export const MATH_SYMBOL_CATALOG: MathSymbolEntry[] = [
  // Quantifiers & Logic
  { symbol: '∀', name: 'For All', category: 'Quantifiers & Logic', lean: '∀', latex: '\\forall', spoken: 'for all', snippet: '∀ x : Nat, ', description: 'Universal quantifier' },
  { symbol: '∃', name: 'Exists', category: 'Quantifiers & Logic', lean: '∃', latex: '\\exists', spoken: 'there exists', snippet: '∃ x : Nat, ', description: 'Existential quantifier' },
  { symbol: '∧', name: 'Logical And', category: 'Quantifiers & Logic', lean: '∧', latex: '\\land', spoken: 'and', snippet: ' ∧ ', description: 'Conjunction' },
  { symbol: '∨', name: 'Logical Or', category: 'Quantifiers & Logic', lean: '∨', latex: '\\lor', spoken: 'or', snippet: ' ∨ ', description: 'Disjunction' },
  { symbol: '¬', name: 'Logical Not', category: 'Quantifiers & Logic', lean: '¬', latex: '\\neg', spoken: 'not', snippet: '¬', description: 'Negation' },
  { symbol: '→', name: 'Implies', category: 'Quantifiers & Logic', lean: '→', latex: '\\to', spoken: 'implies', snippet: ' → ', description: 'Implication / function type' },
  { symbol: '↔', name: 'Iff', category: 'Quantifiers & Logic', lean: '↔', latex: '\\iff', spoken: 'if and only if', snippet: ' ↔ ', description: 'Logical biconditional' },
  { symbol: '⊤', name: 'True (Top)', category: 'Quantifiers & Logic', lean: 'True', latex: '\\top', spoken: 'true', snippet: 'True', description: 'Tautology / provable truth' },
  { symbol: '⊥', name: 'False (Bottom)', category: 'Quantifiers & Logic', lean: 'False', latex: '\\bot', spoken: 'false', snippet: 'False', description: 'Contradiction / absurdity' },

  // Relations & Order
  { symbol: '≤', name: 'Less or Equal', category: 'Relations & Order', lean: '≤', latex: '\\le', spoken: 'less than or equal', snippet: ' ≤ ', description: 'Non-strict inequality' },
  { symbol: '≥', name: 'Greater or Equal', category: 'Relations & Order', lean: '≥', latex: '\\ge', spoken: 'greater than or equal', snippet: ' ≥ ', description: 'Non-strict inequality' },
  { symbol: '≠', name: 'Not Equal', category: 'Relations & Order', lean: '≠', latex: '\\ne', spoken: 'not equal', snippet: ' ≠ ', description: 'Inequality' },
  { symbol: '≡', name: 'Equivalent', category: 'Relations & Order', lean: '≡', latex: '\\equiv', spoken: 'equivalent to', snippet: ' ≡ ', description: 'Definitional equivalence / congruence' },
  { symbol: '≈', name: 'Approx', category: 'Relations & Order', lean: '≈', latex: '\\approx', spoken: 'approximately', snippet: ' ≈ ', description: 'Approximation' },

  // Set Theory & Types
  { symbol: 'ℕ', name: 'Naturals', category: 'Set Theory & Types', lean: 'Nat', latex: '\\mathbb{N}', spoken: 'natural numbers', snippet: 'Nat', description: 'Non-negative integers {0, 1, 2, ...}' },
  { symbol: 'ℤ', name: 'Integers', category: 'Set Theory & Types', lean: 'Int', latex: '\\mathbb{Z}', spoken: 'integers', snippet: 'Int', description: 'Signed integers' },
  { symbol: 'ℝ', name: 'Reals', category: 'Set Theory & Types', lean: 'Real', latex: '\\mathbb{R}', spoken: 'real numbers', snippet: 'Real', description: 'Real numbers' },
  { symbol: '𝔹', name: 'Booleans', category: 'Set Theory & Types', lean: 'Bool', latex: '\\mathbb{B}', spoken: 'booleans', snippet: 'Bool', description: 'Boolean truth values' },
  { symbol: '∈', name: 'Element Of', category: 'Set Theory & Types', lean: '∈', latex: '\\in', spoken: 'element of', snippet: ' ∈ ', description: 'Set or list membership' },
  { symbol: '⊆', name: 'Subset', category: 'Set Theory & Types', lean: '⊆', latex: '\\subseteq', spoken: 'subset of', snippet: ' ⊆ ', description: 'Subset inclusion' },
  { symbol: '∪', name: 'Union', category: 'Set Theory & Types', lean: '∪', latex: '\\cup', spoken: 'union', snippet: ' ∪ ', description: 'Set union' },
  { symbol: '∩', name: 'Intersection', category: 'Set Theory & Types', lean: '∩', latex: '\\cap', spoken: 'intersection', snippet: ' ∩ ', description: 'Set intersection' },
  { symbol: '∅', name: 'Empty Set', category: 'Set Theory & Types', lean: '∅', latex: '\\emptyset', spoken: 'empty set', snippet: '∅', description: 'Empty set' },

  // Arithmetic & Analysis
  { symbol: 'a/b', name: 'Fraction', category: 'Arithmetic & Analysis', lean: 'a / b', latex: '\\frac{a}{b}', spoken: 'a over b', snippet: '(a) / (b)', description: 'Typeset fraction' },
  { symbol: '√x', name: 'Square Root', category: 'Arithmetic & Analysis', lean: 'sqrt(x)', latex: '\\sqrt{x}', spoken: 'square root of x', snippet: 'sqrt(x)', description: 'Square root radical' },
  { symbol: '∑', name: 'Summation', category: 'Arithmetic & Analysis', lean: 'sum(i, 0, n, f(i))', latex: '\\sum_{i=0}^{n} f(i)', spoken: 'sum from i equals 0 to n', snippet: '\\sum_{i=1}^{n} i', description: 'Indexed summation with limits' },
  { symbol: '∏', name: 'Product', category: 'Arithmetic & Analysis', lean: 'prod(i, 1, n, f(i))', latex: '\\prod_{i=1}^{n} f(i)', spoken: 'product from i equals 1 to n', snippet: '\\prod_{i=1}^{n} i', description: 'Indexed product with limits' },
  { symbol: '∫', name: 'Integral', category: 'Arithmetic & Analysis', lean: '\\int_{a}^{b} f(x) dx', latex: '\\int_{a}^{b} f(x)\\,dx', spoken: 'integral from a to b', snippet: '\\int_{0}^{t} v(u) du', description: 'Definite integral' },
  { symbol: 'xⁿ', name: 'Exponent', category: 'Arithmetic & Analysis', lean: 'x ^ n', latex: 'x^{n}', spoken: 'x to the n', snippet: 'x ^ 2', description: 'Power / superscript' },
  { symbol: '|x|', name: 'Absolute Value', category: 'Arithmetic & Analysis', lean: 'abs(x)', latex: '|x|', spoken: 'absolute value of x', snippet: 'abs(x)', description: 'Magnitude / absolute value' },
  { symbol: '∞', name: 'Infinity', category: 'Arithmetic & Analysis', lean: '∞', latex: '\\infty', spoken: 'infinity', snippet: '∞', description: 'Infinity symbol' },

  // Greek Letters
  { symbol: 'λ', name: 'Lambda', category: 'Greek Letters', lean: 'fun x => ', latex: '\\lambda', spoken: 'lambda', snippet: 'λ x => ', description: 'Lambda abstraction' },
  { symbol: 'α', name: 'Alpha', category: 'Greek Letters', lean: 'α', latex: '\\alpha', spoken: 'alpha', snippet: 'α', description: 'Greek lowercase alpha' },
  { symbol: 'β', name: 'Beta', category: 'Greek Letters', lean: 'β', latex: '\\beta', spoken: 'beta', snippet: 'β', description: 'Greek lowercase beta' },
  { symbol: 'δ', name: 'Delta', category: 'Greek Letters', lean: 'δ', latex: '\\delta', spoken: 'delta', snippet: 'δ', description: 'State transition / delta' },
  { symbol: 'ε', name: 'Epsilon', category: 'Greek Letters', lean: 'ε', latex: '\\varepsilon', spoken: 'epsilon', snippet: 'ε', description: 'Error tolerance epsilon' },
  { symbol: 'σ', name: 'Sigma', category: 'Greek Letters', lean: 'σ', latex: '\\sigma', spoken: 'sigma', snippet: 'σ', description: 'State / standard deviation' },
  { symbol: 'Γ', name: 'Gamma', category: 'Greek Letters', lean: 'Γ', latex: '\\Gamma', spoken: 'context Gamma', snippet: 'Γ', description: 'Typing/proof context Gamma' },
  { symbol: 'Δ', name: 'Cap Delta', category: 'Greek Letters', lean: 'Δ', latex: '\\Delta', spoken: 'Delta', snippet: 'Δ', description: 'Change / difference' },

  // Proof & Hoare
  { symbol: '⊢', name: 'Turnstile', category: 'Proof & Hoare', lean: '⊢', latex: '\\vdash', spoken: 'proves', snippet: 'Γ ⊢ ', description: 'Syntactic entailment / goal turnstile' },
  { symbol: '{P} c {Q}', name: 'Hoare Triple', category: 'Proof & Hoare', lean: '{P} Action {Q}', latex: '\\{P\\}\\;c\\;\\{Q\\}', spoken: 'Hoare triple', snippet: '{Invariant s} update s a {Invariant s\'}', description: 'Hoare logic precondition-action-postcondition' },
  { symbol: '{x | P}', name: 'Set Builder', category: 'Proof & Hoare', lean: '{ s : ViewModel | P s }', latex: '\\{ s \\in \\mathbb{V} \\mid P(s) \\}', spoken: 'set of s such that P of s', snippet: '{ s : ViewModel | 0 ≤ s.count ∧ s.count ≤ 10 }', description: 'Set comprehension' },
  { symbol: 'cases', name: 'Piecewise', category: 'Proof & Hoare', lean: 'if c then a else b', latex: '\\begin{cases} a & c \\\\ b & \\text{otherwise} \\end{cases}', spoken: 'piecewise cases', snippet: 'if x ≤ cap then x else cap', description: 'Piecewise mathematical definition' }
];
