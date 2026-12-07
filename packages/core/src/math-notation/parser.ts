/**
 * Unified Lean 4 + LeanUI + LaTeX Mathematical Expression Parser
 *
 * Converts Lean 4 theorem statements, tactic goals, ViewModel invariants,
 * Hoare triples, piecewise conditionals, and LaTeX formulas into a clean
 * semantic MathAstNode tree. Never throws on partial/user-edited input.
 */
import type { MathAstNode, MathBigOpKind, MathBinder, MathQuantifierKind } from './ast.js';
import {
  BLACKBOARD_LETTER_MAP,
  BLACKBOARD_TYPES,
  GREEK_LETTERS,
  UNICODE_TO_BLACKBOARD,
  UNICODE_TO_GREEK
} from './symbols.js';

interface MathToken {
  kind: 'num' | 'ident' | 'str' | 'cmd' | 'op' | 'punct' | 'eof';
  value: string;
  pos: number;
}

const UNICODE_SUB_MAP: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-', '₌': '=', '₍': '(', '₎': ')',
  'ₐ': 'a', 'ₑ': 'e', 'ₕ': 'h', 'ᵢ': 'i', 'ⱼ': 'j',
  'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₒ': 'o',
  'ₚ': 'p', 'ᵣ': 'r', 'ₛ': 's', 'ₜ': 't', 'ᵤ': 'u',
  'ᵥ': 'v', 'ₓ': 'x'
};

const UNICODE_SUP_MAP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=', '⁽': '(', '⁾': ')',
  'ⁿ': 'n', 'ⁱ': 'i'
};

const MULTI_CHAR_OPS = [
  '<==>', '<=>', '<->', '==>', '-->', '|->', ':=', '==', '!=', '<=', '>=',
  '&&', '||', '++', '::', '->', '=>', '|-', '|=', '∃!', '\\|'
];

const SINGLE_CHAR_OPS = new Set([
  '∀', '∃', 'λ', '∧', '∨', '¬', '→', '⇒', '⟹', '↔', '⇔', '⟺', '⊕', '⊗', '∘', '↦',
  '⊢', '⊨', '≤', '≥', '≠', '=', '≡', '≈', '≅', '<', '>', '∈', '∉', '⊆', '⊂',
  '∪', '∩', '∖', '×', '·', '+', '-', '−', '±', '÷', '*', '/', '%', '^', '_',
  '!', '?', ':', '∑', '∏', '∫', '∞', '∅', '⊤', '⊥', '⌊', '⌋', '⌈', '⌉', '‖'
]);

const PUNCT_CHARS = new Set(['(', ')', '[', ']', '{', '}', ',', ';', '.', '|', '&']);

function normalizeUnicodeSubSup(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch in UNICODE_SUB_MAP) {
      let sub = '';
      while (i < input.length && input[i] in UNICODE_SUB_MAP) {
        sub += UNICODE_SUB_MAP[input[i]];
        i++;
      }
      out += `_{${sub}}`;
      continue;
    }
    if (ch in UNICODE_SUP_MAP) {
      let sup = '';
      while (i < input.length && input[i] in UNICODE_SUP_MAP) {
        sup += UNICODE_SUP_MAP[input[i]];
        i++;
      }
      out += `^{${sup}}`;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function tokenizeMath(rawInput: string): MathToken[] {
  const input = normalizeUnicodeSubSup(rawInput.trim());
  const tokens: MathToken[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal "..."
    if (ch === '"') {
      const start = i;
      i++;
      let val = '';
      while (i < input.length && input[i] !== '"') {
        if (input[i] === '\\' && i + 1 < input.length) {
          val += input[i + 1];
          i += 2;
        } else {
          val += input[i++];
        }
      }
      if (i < input.length && input[i] === '"') i++;
      tokens.push({ kind: 'str', value: val, pos: start });
      continue;
    }

    // LaTeX command \foo or \\ or \{ \} \| \, \; \!
    if (ch === '\\') {
      const start = i;
      i++;
      if (i < input.length && /[a-zA-Z]/.test(input[i])) {
        let name = '';
        while (i < input.length && /[a-zA-Z]/.test(input[i])) {
          name += input[i++];
        }
        tokens.push({ kind: 'cmd', value: name, pos: start });
      } else if (i < input.length) {
        const sym = input[i++];
        if (sym === ',' || sym === ';' || sym === '!' || sym === ' ') {
          // Spacing command — skip
        } else {
          tokens.push({ kind: 'cmd', value: sym, pos: start });
        }
      }
      continue;
    }

    // Numbers (int or float)
    if (/[0-9]/.test(ch)) {
      const start = i;
      let val = '';
      while (i < input.length && /[0-9]/.test(input[i])) val += input[i++];
      if (i + 1 < input.length && input[i] === '.' && /[0-9]/.test(input[i + 1])) {
        val += input[i++];
        while (i < input.length && /[0-9]/.test(input[i])) val += input[i++];
      }
      tokens.push({ kind: 'num', value: val, pos: start });
      continue;
    }

    // Multi-char operators
    let matchedMulti = '';
    for (const op of MULTI_CHAR_OPS) {
      if (input.startsWith(op, i)) {
        matchedMulti = op;
        break;
      }
    }
    if (matchedMulti) {
      tokens.push({ kind: 'op', value: matchedMulti, pos: i });
      i += matchedMulti.length;
      continue;
    }

    // Unicode Greek / Blackboard single chars as ident
    if (ch in UNICODE_TO_GREEK || ch in UNICODE_TO_BLACKBOARD) {
      tokens.push({ kind: 'ident', value: ch, pos: i });
      i++;
      continue;
    }

    // Single-char operators
    if (SINGLE_CHAR_OPS.has(ch)) {
      tokens.push({ kind: 'op', value: ch, pos: i });
      i++;
      continue;
    }

    // Punctuation
    if (PUNCT_CHARS.has(ch)) {
      tokens.push({ kind: 'punct', value: ch, pos: i });
      i++;
      continue;
    }

    // Identifiers (letters, underscores inside names, trailing primes ')
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      let val = '';
      while (i < input.length && /[a-zA-Z0-9']/.test(input[i])) {
        val += input[i++];
      }
      // Keep snake_case identifiers intact ONLY if underscore is followed by letters (e.g. step_preserves_inv),
      // while treating single-letter_sub (e.g. x_i, s_0, a_k) as subscript!
      while (
        i < input.length &&
        input[i] === '_' &&
        val.length >= 2 &&
        i + 1 < input.length &&
        /[a-zA-Z0-9]/.test(input[i + 1]) &&
        input[i + 1] !== '{'
      ) {
        // Lookahead: if it's a long identifier like `init_preserves_inv`, absorb `_word`
        val += input[i++];
        while (i < input.length && /[a-zA-Z0-9']/.test(input[i])) {
          val += input[i++];
        }
      }
      tokens.push({ kind: 'ident', value: val, pos: start });
      continue;
    }

    // Any other char (e.g. °, %, §, emoji, ellipsis …)
    tokens.push({ kind: 'ident', value: ch, pos: i });
    i++;
  }

  tokens.push({ kind: 'eof', value: '', pos: input.length });
  return tokens;
}

const LATEX_OP_COMMANDS: Record<string, string> = {
  land: '∧', wedge: '∧',
  lor: '∨', vee: '∨',
  neg: '¬', lnot: '¬',
  to: '→', rightarrow: '→',
  implies: '⟹', Rightarrow: '⇒',
  iff: '⟺', leftrightarrow: '↔', Leftrightarrow: '⇔',
  oplus: '⊕', otimes: '⊗', circ: '∘', mapsto: '↦',
  vdash: '⊢', models: '⊨',
  le: '≤', leq: '≤',
  ge: '≥', geq: '≥',
  ne: '≠', neq: '≠',
  equiv: '≡', approx: '≈', cong: '≅',
  in: '∈', notin: '∉', subseteq: '⊆', subset: '⊂',
  cup: '∪', cap: '∩', setminus: '∖',
  times: '×', cdot: '·', pm: '±', div: '÷', bmod: 'mod', mod: 'mod',
  coloneqq: '≔'
};

const LATEX_SYMBOL_COMMANDS: Record<string, { op: string; latex: string; spoken: string }> = {
  infty: { op: '∞', latex: '\\infty', spoken: 'infinity' },
  emptyset: { op: '∅', latex: '\\emptyset', spoken: 'empty set' },
  varnothing: { op: '∅', latex: '\\emptyset', spoken: 'empty set' },
  top: { op: '⊤', latex: '\\top', spoken: 'true' },
  bot: { op: '⊥', latex: '\\bot', spoken: 'false' },
  dots: { op: '…', latex: '\\dots', spoken: 'ellipsis' },
  ldots: { op: '…', latex: '\\ldots', spoken: 'ellipsis' },
  cdots: { op: '⋯', latex: '\\cdots', spoken: 'ellipsis' },
  qed: { op: '∎', latex: '\\blacksquare', spoken: 'Q.E.D.' },
  blacksquare: { op: '∎', latex: '\\blacksquare', spoken: 'Q.E.D.' },
  langle: { op: '⟨', latex: '\\langle', spoken: 'left angle' },
  rangle: { op: '⟩', latex: '\\rangle', spoken: 'right angle' },
  quad: { op: ' ', latex: '\\quad', spoken: '' },
  qquad: { op: ' ', latex: '\\qquad', spoken: '' }
};

const LATEX_BIGOPS: Record<string, MathBigOpKind> = {
  sum: 'sum',
  prod: 'prod',
  int: 'int',
  lim: 'lim',
  bigcup: 'bigcup',
  bigcap: 'bigcap',
  bigoplus: 'bigoplus'
};

const KEYWORDS_STOPPING_JUXTAPOSITION = new Set([
  'then', 'else', 'with', 'where', 'by', 'in', 'do', 'end', 'of', 'otherwise', 'for', 'and', 'or', 'if'
]);

const KNOWN_ROMAN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'log', 'ln', 'exp', 'min', 'max', 'gcd', 'lcm',
  'det', 'dim', 'ker', 'deg', 'arg', 'sup', 'inf', 'Pr', 'clamp', 'mod', 'div'
]);

class MathParser {
  private tokens: MathToken[];
  private pos = 0;

  constructor(tokens: MathToken[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): MathToken {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private next(): MathToken {
    const t = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }

  private match(kind: MathToken['kind'], value?: string): boolean {
    const t = this.peek();
    if (t.kind !== kind) return false;
    if (value !== undefined && t.value !== value) return false;
    this.next();
    return true;
  }

  private peekOp(): string | null {
    const t = this.peek();
    if (t.kind === 'op') return this.normalizeAsciiOp(t.value);
    if (t.kind === 'cmd' && t.value in LATEX_OP_COMMANDS) {
      return LATEX_OP_COMMANDS[t.value];
    }
    if (t.kind === 'ident' && t.value === 'mod') return 'mod';
    return null;
  }

  private normalizeAsciiOp(op: string): string {
    switch (op) {
      case '<=': return '≤';
      case '>=': return '≥';
      case '!=': return '≠';
      case '==': return '=';
      case '&&': return '∧';
      case '||': return '∨';
      case '!': return '¬';
      case '->': return '→';
      case '-->': return '→';
      case '=>': return '⇒';
      case '==>': return '⟹';
      case '<->': return '↔';
      case '<=>': return '⇔';
      case '<==>': return '⟺';
      case '|->': return '↦';
      case '|-': return '⊢';
      case '|=': return '⊨';
      case '*': return '·';
      case '-': return '−';
      default: return op;
    }
  }

  parseTopLevel(): MathAstNode {
    if (this.peek().kind === 'eof') {
      return { kind: 'ident', name: '' };
    }
    // Strip optional leading Lean theorem/lemma/def/example keyword header if present
    // e.g. "theorem foo (n : Nat) : n + 0 = n" -> keep clean statement if requested, or parse sequent
    const first = this.parseSequent();
    if (this.peek().kind === 'eof') return first;

    // Collect remaining unconsumed items gracefully so we never lose content
    const items: MathAstNode[] = [first];
    let guard = 0;
    while (this.peek().kind !== 'eof' && guard++ < 120) {
      if (this.match('punct', ';') || this.match('punct', ',')) {
        if (this.peek().kind === 'eof') break;
        items.push({ kind: 'symbol', op: ', ', latex: ',\\; ', spoken: ',' });
      }
      const prevPos = this.pos;
      items.push(this.parseSequent());
      if (this.pos === prevPos) {
        const stray = this.next();
        items.push({ kind: 'ident', name: stray.value });
      }
    }
    return items.length === 1 ? items[0] : { kind: 'seq', items };
  }

  private parseSequent(): MathAstNode {
    // Leading turnstile: ⊢ Goal
    const leadOp = this.peekOp();
    if (leadOp === '⊢' || leadOp === '⊨') {
      this.next();
      const conclusion = this.parseQuantifierOrIff();
      return { kind: 'sequent', context: [], conclusion, turnstile: leadOp };
    }

    const left = this.parseQuantifierOrIff();
    const op = this.peekOp();
    if (op === '⊢' || op === '⊨') {
      this.next();
      const conclusion = this.parseQuantifierOrIff();
      return { kind: 'sequent', context: [left], conclusion, turnstile: op };
    }
    return left;
  }

  private parseQuantifierOrIff(): MathAstNode {
    const t = this.peek();
    const isForall = (t.kind === 'op' && t.value === '∀') || (t.kind === 'cmd' && t.value === 'forall') || (t.kind === 'ident' && t.value === 'forall');
    const isExistsUnique = (t.kind === 'op' && t.value === '∃!');
    const isExists = !isExistsUnique && ((t.kind === 'op' && t.value === '∃') || (t.kind === 'cmd' && t.value === 'exists') || (t.kind === 'ident' && t.value === 'exists'));
    const isLambda = (t.kind === 'op' && t.value === 'λ') || (t.kind === 'ident' && t.value === 'fun');

    if (isForall || isExists || isExistsUnique || isLambda) {
      const qKind: MathQuantifierKind = isForall
        ? 'forall'
        : isExistsUnique
          ? 'exists_unique'
          : isExists
            ? 'exists'
            : 'lambda';
      this.next();
      return this.parseQuantifierTail(qKind);
    }

    // Piecewise `if cond then a else b`
    if (t.kind === 'ident' && t.value === 'if') {
      return this.parseIfPiecewise();
    }

    return this.parseIff();
  }

  private parseQuantifierTail(quantifier: MathQuantifierKind): MathAstNode {
    const binders: MathBinder[] = [];
    let guard = 0;

    while (this.peek().kind !== 'eof' && guard++ < 20) {
      // Stop on `,` or `=>` or `⇒` or `.` separating binders from body
      if (this.match('punct', ',')) break;
      if (quantifier === 'lambda' && (this.peekOp() === '⇒' || this.peekOp() === '↦')) {
        this.next();
        break;
      }

      // Parenthesized typed binder: (s : ViewModel) or (used delta cap : Nat) or (x ∈ S)
      if (this.peek().kind === 'punct' && this.peek().value === '(') {
        const saved = this.pos;
        this.next(); // consume '('
        const vars: string[] = [];
        while (this.peek().kind === 'ident') {
          vars.push(this.next().value);
        }
        const sepOp = this.peekOp();
        if (vars.length > 0 && (sepOp === ':' || sepOp === '∈')) {
          this.next();
          const domain = this.parseImplies();
          this.match('punct', ')');
          binders.push({ vars, domain, domainOp: sepOp === '∈' ? '∈' : ':' });
          continue;
        } else {
          this.pos = saved;
          break;
        }
      }

      // Bare binder: `x : Nat`, `x ∈ S`, or `s a`
      if (this.peek().kind === 'ident') {
        const vars: string[] = [];
        while (this.peek().kind === 'ident' && !KEYWORDS_STOPPING_JUXTAPOSITION.has(this.peek().value)) {
          vars.push(this.next().value);
          // Check if followed by `:` or `∈`
          const nextOp = this.peekOp();
          if (nextOp === ':' || nextOp === '∈') {
            this.next();
            const domain = this.parseAdditive();
            binders.push({ vars: [...vars], domain, domainOp: nextOp === '∈' ? '∈' : ':' });
            vars.length = 0;
            break;
          }
          // Stop collecting bare vars if next is `,` or `=>` or `(`
          if (this.peek().kind === 'punct' && (this.peek().value === ',' || this.peek().value === '(')) {
            break;
          }
          if (quantifier === 'lambda' && (this.peekOp() === '⇒' || this.peekOp() === '↦')) {
            break;
          }
        }
        if (vars.length > 0) {
          binders.push({ vars });
        }
        if (this.match('punct', ',')) break;
        if (quantifier === 'lambda' && (this.peekOp() === '⇒' || this.peekOp() === '↦')) {
          this.next();
          break;
        }
        continue;
      }

      break;
    }

    const body = this.parseSequent();
    return { kind: 'quantifier', quantifier, binders, body };
  }

  private parseIfPiecewise(): MathAstNode {
    const branches: Array<{ value: MathAstNode; condition: MathAstNode | 'otherwise' }> = [];
    let guard = 0;
    while (this.peek().kind === 'ident' && this.peek().value === 'if' && guard++ < 10) {
      this.next(); // consume 'if'
      const cond = this.parseIff();
      if (this.peek().kind === 'ident' && this.peek().value === 'then') this.next();
      const thenVal = this.parseIff();
      branches.push({ value: thenVal, condition: cond });
      if (this.peek().kind === 'ident' && this.peek().value === 'else') {
        this.next();
        if (this.peek().kind === 'ident' && this.peek().value === 'if') {
          continue;
        }
        const elseVal = this.parseIff();
        branches.push({ value: elseVal, condition: 'otherwise' });
        break;
      } else {
        break;
      }
    }
    return { kind: 'piecewise', branches };
  }

  private parseIff(): MathAstNode {
    let left = this.parseImplies();
    while (true) {
      const op = this.peekOp();
      if (op === '↔' || op === '⇔' || op === '⟺') {
        this.next();
        const right = this.parseImplies();
        left = { kind: 'binary', op, left, right };
      } else {
        break;
      }
    }
    // Support C/JS ternary `cond ? a : b` as piecewise!
    if (this.peek().kind === 'op' && this.peek().value === '?') {
      this.next();
      const thenVal = this.parseImplies();
      if (this.peek().kind === 'op' && this.peek().value === ':') {
        this.next();
        const elseVal = this.parseIff();
        if (elseVal.kind === 'piecewise') {
          return {
            kind: 'piecewise',
            branches: [{ value: thenVal, condition: left }, ...elseVal.branches]
          };
        }
        return {
          kind: 'piecewise',
          branches: [
            { value: thenVal, condition: left },
            { value: elseVal, condition: 'otherwise' }
          ]
        };
      }
    }
    return left;
  }

  private parseImplies(): MathAstNode {
    const left = this.parseOr();
    const op = this.peekOp();
    if (op === '→' || op === '⇒' || op === '⟹') {
      this.next();
      const right = this.parseQuantifierOrIff();
      return { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseOr(): MathAstNode {
    let left = this.parseAnd();
    while (this.peekOp() === '∨') {
      this.next();
      const right = this.parseAnd();
      left = { kind: 'binary', op: '∨', left, right };
    }
    return left;
  }

  private parseAnd(): MathAstNode {
    let left = this.parseAssign();
    while (this.peekOp() === '∧') {
      this.next();
      const right = this.parseAssign();
      left = { kind: 'binary', op: '∧', left, right };
    }
    return left;
  }

  private parseAssign(): MathAstNode {
    let left = this.parseRelation();
    const op = this.peekOp();
    if (op === ':=' || op === '≔' || op === '↦') {
      this.next();
      const right = this.parseQuantifierOrIff();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseRelation(): MathAstNode {
    let left = this.parseSetOp();
    const REL_OPS = new Set(['=', '≠', '<', '>', '≤', '≥', '≡', '≈', '≅', '∈', '∉', '⊆', '⊂']);
    while (true) {
      const op = this.peekOp();
      if (op && REL_OPS.has(op)) {
        this.next();
        const right = this.parseSetOp();
        left = { kind: 'binary', op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseSetOp(): MathAstNode {
    let left = this.parseAdditive();
    const SET_OPS = new Set(['∪', '∩', '∖', '++', '::']);
    while (true) {
      const op = this.peekOp();
      if (op && SET_OPS.has(op)) {
        this.next();
        const right = this.parseAdditive();
        left = { kind: 'binary', op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseAdditive(): MathAstNode {
    let left = this.parseMultiplicative();
    while (true) {
      const op = this.peekOp();
      if (op === '+' || op === '−' || op === '±' || op === '⊕') {
        this.next();
        const right = this.parseMultiplicative();
        left = { kind: 'binary', op, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseMultiplicative(): MathAstNode {
    let left = this.parseUnary();
    while (true) {
      const op = this.peekOp();
      if (op === '/') {
        this.next();
        const right = this.parseUnary();
        left = { kind: 'frac', num: unwrapParen(left), den: unwrapParen(right) };
      } else if (op === '·' || op === '×' || op === '⊗' || op === '∘' || op === '÷' || op === '%' || op === 'mod') {
        this.next();
        const right = this.parseUnary();
        left = { kind: 'binary', op: op === '%' ? 'mod' : op, left, right };
      } else if (
        left.kind === 'number' &&
        (this.peek().kind === 'ident' ||
          (this.peek().kind === 'punct' && this.peek().value === '(') ||
          (this.peek().kind === 'cmd' && (this.peek().value in GREEK_LETTERS || this.peek().value === 'sqrt'))) &&
        !(this.peek().kind === 'ident' && KEYWORDS_STOPPING_JUXTAPOSITION.has(this.peek().value))
      ) {
        // Implicit algebraic multiplication: e.g. 4ac, 2a, 2(n+1), 2\pi
        const right = this.parsePower();
        left = { kind: 'binary', op: '·', left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): MathAstNode {
    const op = this.peekOp();
    if (op === '¬' || op === '−' || op === '±') {
      this.next();
      const arg = this.parseUnary();
      return { kind: 'unary', op, arg };
    }
    return this.parseBigOpOrApplication();
  }

  private parseBigOpOrApplication(): MathAstNode {
    // Check Big Operators: ∑, ∏, ∫, \sum, \prod, \int, \lim, \bigcup, \bigcap
    const t = this.peek();
    let bigOp: MathBigOpKind | null = null;
    if (t.kind === 'op' && t.value === '∑') bigOp = 'sum';
    else if (t.kind === 'op' && t.value === '∏') bigOp = 'prod';
    else if (t.kind === 'op' && t.value === '∫') bigOp = 'int';
    else if (t.kind === 'cmd' && t.value in LATEX_BIGOPS) bigOp = LATEX_BIGOPS[t.value];

    if (bigOp) {
      this.next();
      let lower: MathAstNode | undefined;
      let upper: MathAstNode | undefined;
      for (let k = 0; k < 2; k++) {
        if (this.peek().kind === 'op' && this.peek().value === '_') {
          this.next();
          lower = this.parseScriptArg();
        } else if (this.peek().kind === 'op' && this.peek().value === '^') {
          this.next();
          upper = this.parseScriptArg();
        }
      }
      // Parse body if an operand follows
      let body: MathAstNode | undefined;
      if (this.canStartAtom()) {
        body = this.parseMultiplicative();
      }
      return { kind: 'bigop', op: bigOp, lower, upper, body };
    }

    return this.parseApplication();
  }

  private parseApplication(): MathAstNode {
    let head = this.parsePower();

    // Check Lean juxtaposition application: e.g. `Invariant initState`, `update s a`, `VNode.wellFormed s rootView`
    // Only apply juxtaposition when head is an identifier, member access, or dot-constructor (not a number or binary op)
    if (head.kind === 'ident' || head.kind === 'member') {
      const fnName = head.kind === 'ident' ? head.name : `${astHeadName(head.object)}.${head.field}`;
      // Special Lean/JS mathematical constructors with juxtaposition arguments
      if (fnName === 'Real.sqrt' || fnName === 'Nat.sqrt' || fnName === 'sqrt') {
        if (this.canStartJuxtaposedArg()) {
          const arg = this.parsePower();
          return { kind: 'sqrt', radicand: unwrapParen(arg) };
        }
      }
      if (fnName === 'Nat.min' || fnName === 'Nat.max' || fnName === 'Int.min' || fnName === 'Int.max') {
        const shortName = fnName.endsWith('min') ? 'min' : 'max';
        const args: MathAstNode[] = [];
        while (this.canStartJuxtaposedArg() && args.length < 2) {
          args.push(unwrapParen(this.parsePower()));
        }
        if (args.length > 0) {
          return { kind: 'call', fn: { kind: 'ident', name: shortName, style: 'roman' }, args, style: 'paren' };
        }
      }
      if (fnName === 'Int.natAbs' || fnName === 'abs') {
        if (this.canStartJuxtaposedArg()) {
          const arg = this.parsePower();
          return { kind: 'fence', open: '|', close: '|', body: unwrapParen(arg) };
        }
      }

      // General Lean function application: `Invariant (update s a)`, `List Action`
      const args: MathAstNode[] = [];
      while (this.canStartJuxtaposedArg() && args.length < 8) {
        // Don't consume if next token is a closing delimiter or keyword
        const nextTok = this.peek();
        if (nextTok.kind === 'ident' && KEYWORDS_STOPPING_JUXTAPOSITION.has(nextTok.value)) break;
        args.push(this.parsePower());
      }
      if (args.length > 0) {
        return { kind: 'call', fn: head, args, style: 'space' };
      }
    }

    return head;
  }

  private canStartAtom(): boolean {
    const t = this.peek();
    if (t.kind === 'num' || t.kind === 'ident' || t.kind === 'str') {
      if (t.kind === 'ident' && KEYWORDS_STOPPING_JUXTAPOSITION.has(t.value)) return false;
      return true;
    }
    if (t.kind === 'punct' && (t.value === '(' || t.value === '[' || t.value === '{' || t.value === '.')) return true;
    if (t.kind === 'cmd') {
      if (t.value in LATEX_OP_COMMANDS) return false;
      if (t.value === 'right' || t.value === 'end' || t.value === '\\' || t.value === 'rfloor' || t.value === 'rceil' || t.value === '}' || t.value === 'mid') return false;
      return true;
    }
    if (t.kind === 'op' && (t.value === '⌊' || t.value === '⌈' || t.value === '‖' || t.value === '∞' || t.value === '∅' || t.value === '⊤' || t.value === '⊥')) {
      return true;
    }
    return false;
  }

  private canStartJuxtaposedArg(): boolean {
    const t = this.peek();
    if (t.kind === 'ident' && KEYWORDS_STOPPING_JUXTAPOSITION.has(t.value)) return false;
    if (t.kind === 'ident' && t.value === 'mod') return false;
    if (t.kind === 'punct' && t.value === '.') return true; // Lean constructor `.Increment`
    return this.canStartAtom();
  }

  private parsePower(): MathAstNode {
    let base = this.parsePostfix();
    let sub: MathAstNode | undefined;
    let sup: MathAstNode | undefined;

    for (let k = 0; k < 2; k++) {
      if (this.peek().kind === 'op' && this.peek().value === '_') {
        this.next();
        sub = this.parseScriptArg();
      } else if (this.peek().kind === 'op' && this.peek().value === '^') {
        this.next();
        sup = this.parseScriptArg();
      }
    }

    if (sub && sup) return { kind: 'subsup', base, sub, sup };
    if (sub) return { kind: 'sub', base, sub };
    if (sup) return { kind: 'sup', base, sup };
    return base;
  }

  private parseScriptArg(): MathAstNode {
    if (this.peek().kind === 'punct' && this.peek().value === '{') {
      this.next();
      const inner = this.parseSequent();
      this.match('punct', '}');
      return inner;
    }
    return this.parsePrimary();
  }

  private parsePostfix(): MathAstNode {
    let expr = this.parsePrimary();
    let guard = 0;
    while (guard++ < 16) {
      // Member access: `s.count`, `VNode.wellFormed`, `Math.max`
      if (this.peek().kind === 'punct' && this.peek().value === '.' && this.peek(1).kind === 'ident') {
        this.next();
        const field = this.next().value;
        // Normalize `Math.fn` -> `fn`
        if (expr.kind === 'ident' && expr.name === 'Math') {
          expr = { kind: 'ident', name: field, style: KNOWN_ROMAN_FUNCTIONS.has(field) ? 'roman' : 'italic' };
        } else {
          expr = { kind: 'member', object: expr, field };
        }
        continue;
      }

      // Parenthesized call: `f(x, y)` or `sqrt(x)` or `sum(i, 0, n, body)`
      if (
        this.peek().kind === 'punct' &&
        this.peek().value === '(' &&
        (expr.kind === 'ident' || expr.kind === 'member')
      ) {
        const fnName = expr.kind === 'ident' ? expr.name : `${astHeadName(expr.object)}.${expr.field}`;
        // Don't treat a capitalised quantifier/type identifier followed by `(x : T)` as a function call
        this.next(); // consume '('
        const args: MathAstNode[] = [];
        if (!(this.peek().kind === 'punct' && this.peek().value === ')')) {
          args.push(this.parseSequent());
          while (this.match('punct', ',')) {
            args.push(this.parseSequent());
          }
        }
        this.match('punct', ')');

        // Special math functions -> rich AST nodes!
        const lower = fnName.toLowerCase();
        if ((lower === 'sqrt' || fnName === 'Real.sqrt' || fnName === 'Nat.sqrt') && args.length === 1) {
          expr = { kind: 'sqrt', radicand: args[0] };
          continue;
        }
        if ((lower === 'abs' || fnName === 'Int.natAbs') && args.length === 1) {
          expr = { kind: 'fence', open: '|', close: '|', body: args[0] };
          continue;
        }
        if (lower === 'floor' && args.length === 1) {
          expr = { kind: 'fence', open: '⌊', close: '⌋', body: args[0] };
          continue;
        }
        if (lower === 'ceil' && args.length === 1) {
          expr = { kind: 'fence', open: '⌈', close: '⌉', body: args[0] };
          continue;
        }
        if (lower === 'norm' && args.length === 1) {
          expr = { kind: 'fence', open: '‖', close: '‖', body: args[0] };
          continue;
        }
        if ((lower === 'pow' || fnName === 'Nat.pow') && args.length === 2) {
          expr = { kind: 'sup', base: args[0], sup: args[1] };
          continue;
        }
        if (lower === 'frac' && args.length === 2) {
          expr = { kind: 'frac', num: args[0], den: args[1] };
          continue;
        }
        if (lower === 'sum' && args.length === 4) {
          // sum(i, 0, n, body)
          expr = {
            kind: 'bigop',
            op: 'sum',
            lower: { kind: 'binary', op: '=', left: args[0], right: args[1] },
            upper: args[2],
            body: args[3]
          };
          continue;
        }
        if (lower === 'prod' && args.length === 4) {
          expr = {
            kind: 'bigop',
            op: 'prod',
            lower: { kind: 'binary', op: '=', left: args[0], right: args[1] },
            upper: args[2],
            body: args[3]
          };
          continue;
        }
        if (expr.kind === 'ident' && KNOWN_ROMAN_FUNCTIONS.has(expr.name)) {
          expr = { kind: 'call', fn: { ...expr, style: 'roman' }, args, style: 'paren' };
        } else {
          expr = { kind: 'call', fn: expr, args, style: 'paren' };
        }
        continue;
      }

      // Indexing `a[i]`
      if (this.peek().kind === 'punct' && this.peek().value === '[' && (expr.kind === 'ident' || expr.kind === 'member')) {
        this.next();
        const idx = this.parseSequent();
        this.match('punct', ']');
        expr = { kind: 'sub', base: expr, sub: idx };
        continue;
      }

      break;
    }
    return expr;
  }

  private parsePrimary(): MathAstNode {
    const t = this.peek();

    // Number
    if (t.kind === 'num') {
      this.next();
      return { kind: 'number', value: t.value };
    }

    // String
    if (t.kind === 'str') {
      this.next();
      return { kind: 'string', value: t.value };
    }

    // Lean dot-constructor `.Increment`, `.setCount`
    if (t.kind === 'punct' && t.value === '.' && this.peek(1).kind === 'ident') {
      this.next();
      const ctor = this.next().value;
      return { kind: 'ident', name: `.${ctor}`, style: 'sans' };
    }

    // Special standalone symbols
    if (t.kind === 'op') {
      if (t.value === '∞') {
        this.next();
        return { kind: 'symbol', op: '∞', latex: '\\infty', spoken: 'infinity' };
      }
      if (t.value === '∅') {
        this.next();
        return { kind: 'symbol', op: '∅', latex: '\\emptyset', spoken: 'empty set' };
      }
      if (t.value === '⊤') {
        this.next();
        return { kind: 'symbol', op: '⊤', latex: '\\top', spoken: 'true' };
      }
      if (t.value === '⊥') {
        this.next();
        return { kind: 'symbol', op: '⊥', latex: '\\bot', spoken: 'false' };
      }
      if (t.value === '⌊') {
        this.next();
        const body = this.parseSequent();
        this.match('op', '⌋');
        return { kind: 'fence', open: '⌊', close: '⌋', body };
      }
      if (t.value === '⌈') {
        this.next();
        const body = this.parseSequent();
        this.match('op', '⌉');
        return { kind: 'fence', open: '⌈', close: '⌉', body };
      }
      if (t.value === '‖') {
        this.next();
        const body = this.parseSequent();
        this.match('op', '‖');
        return { kind: 'fence', open: '‖', close: '‖', body };
      }
    }

    // LaTeX commands
    if (t.kind === 'cmd') {
      return this.parseLatexCommand();
    }

    // Parenthesized expression, tuple, or type annotation `(s : ViewModel)`
    if (t.kind === 'punct' && t.value === '(') {
      this.next();
      if (this.match('punct', ')')) {
        return { kind: 'tuple', items: [], open: '(', close: ')' };
      }
      const first = this.parseSequent();
      if (this.peek().kind === 'op' && this.peek().value === ':') {
        this.next();
        const typeExpr = this.parseSequent();
        this.match('punct', ')');
        return { kind: 'fence', open: '(', close: ')', body: { kind: 'type_annot', expr: first, typeExpr } };
      }
      if (this.match('punct', ',')) {
        const items: MathAstNode[] = [first];
        items.push(this.parseSequent());
        while (this.match('punct', ',')) items.push(this.parseSequent());
        this.match('punct', ')');
        return { kind: 'tuple', items, open: '(', close: ')' };
      }
      this.match('punct', ')');
      return { kind: 'fence', open: '(', close: ')', body: first };
    }

    // Brackets `[a, b]`
    if (t.kind === 'punct' && t.value === '[') {
      this.next();
      if (this.match('punct', ']')) {
        return { kind: 'tuple', items: [], open: '[', close: ']' };
      }
      const items: MathAstNode[] = [this.parseSequent()];
      while (this.match('punct', ',')) items.push(this.parseSequent());
      this.match('punct', ']');
      return { kind: 'tuple', items, open: '[', close: ']' };
    }

    // Braces: Hoare triple `{P} cmd {Q}`, Set Builder `{ x | P }`, Record `{ a := 1 }`, or Set literal `{1, 2}`
    if (t.kind === 'punct' && t.value === '{') {
      return this.parseBraceConstruct();
    }

    // Absolute value bars `|x|`
    if (t.kind === 'punct' && t.value === '|') {
      this.next();
      const body = this.parseAdditive();
      this.match('punct', '|');
      return { kind: 'fence', open: '|', close: '|', body };
    }

    // Identifiers, Greek, Blackboard Sets
    if (t.kind === 'ident') {
      this.next();
      const name = t.value;
      if (name in UNICODE_TO_GREEK) {
        const g = UNICODE_TO_GREEK[name];
        return { kind: 'greek', name: g.name, unicode: g.unicode, latex: g.latex, spoken: g.spoken };
      }
      if (name in UNICODE_TO_BLACKBOARD) {
        const b = UNICODE_TO_BLACKBOARD[name];
        return { kind: 'bb_set', letter: b.letter, unicode: b.unicode, latex: b.latex, spoken: b.spoken };
      }
      if (name in BLACKBOARD_TYPES) {
        const b = BLACKBOARD_TYPES[name];
        return { kind: 'bb_set', letter: b.letter, unicode: b.unicode, latex: b.latex, spoken: b.spoken };
      }
      if (name === 'True') {
        return { kind: 'symbol', op: '⊤', latex: '\\top', spoken: 'true' };
      }
      if (name === 'False') {
        return { kind: 'symbol', op: '⊥', latex: '\\bot', spoken: 'false' };
      }
      if (KNOWN_ROMAN_FUNCTIONS.has(name)) {
        return { kind: 'ident', name, style: 'roman' };
      }
      return { kind: 'ident', name, style: name.length > 1 ? 'roman' : 'italic' };
    }

    // Fallback: consume one token safely
    const fallback = this.next();
    return { kind: 'ident', name: fallback.value || '' };
  }

  private parseBraceConstruct(): MathAstNode {
    this.next(); // consume '{'
    if (this.match('punct', '}')) {
      return { kind: 'symbol', op: '∅', latex: '\\emptyset', spoken: 'empty set' };
    }

    // Check for record `{ key := val, ... }`
    if (this.peek().kind === 'ident' && this.peek(1).kind === 'op' && this.peek(1).value === ':=') {
      const fields: Array<{ key: string; value: MathAstNode }> = [];
      let guard = 0;
      while (this.peek().kind === 'ident' && this.peek(1).kind === 'op' && this.peek(1).value === ':=' && guard++ < 20) {
        const key = this.next().value;
        this.next(); // :=
        const value = this.parseSequent();
        fields.push({ key, value });
        if (!this.match('punct', ',')) break;
      }
      this.match('punct', '}');
      return { kind: 'record', fields };
    }

    // Parse first expression inside braces
    const first = this.parseSequent();

    // Optional type annotation inside set builder: `{ s : ViewModel | P s }`
    let elemNode: MathAstNode = first;
    if (this.peek().kind === 'op' && this.peek().value === ':') {
      this.next();
      const typeExpr = this.parseSetOp();
      elemNode = { kind: 'type_annot', expr: first, typeExpr };
    }

    // Set Builder `{ x | P }` or `{ x \mid P }`
    if (
      (this.peek().kind === 'punct' && this.peek().value === '|') ||
      (this.peek().kind === 'cmd' && this.peek().value === 'mid')
    ) {
      this.next();
      const predicate = this.parseSequent();
      this.match('punct', '}');
      return { kind: 'set_builder', elem: elemNode, predicate };
    }

    // Set literal `{ a, b, c }`
    if (this.match('punct', ',')) {
      const items: MathAstNode[] = [elemNode];
      items.push(this.parseSequent());
      while (this.match('punct', ',')) items.push(this.parseSequent());
      this.match('punct', '}');
      return { kind: 'tuple', items, open: '{', close: '}' };
    }

    this.match('punct', '}');

    // Lookahead for Hoare Triple `{ P } cmd { Q }`!
    // Check if followed by a command token (not an operator/eof/closing delim) and eventually `{ Q }`
    if (this.canStartAtom() && this.hasUpcomingBracePair()) {
      const cmd = this.parseHoareCommand();
      if (this.peek().kind === 'punct' && this.peek().value === '{') {
        this.next();
        const post = this.parseSequent();
        this.match('punct', '}');
        return { kind: 'hoare', pre: elemNode, command: cmd, post };
      }
    }

    return { kind: 'fence', open: '{', close: '}', body: elemNode };
  }

  private hasUpcomingBracePair(): boolean {
    let depth = 0;
    for (let k = 0; k < 24; k++) {
      const tok = this.peek(k);
      if (tok.kind === 'eof') return false;
      if (tok.kind === 'punct' && tok.value === '(') depth++;
      if (tok.kind === 'punct' && tok.value === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && tok.kind === 'punct' && tok.value === '{') return true;
    }
    return false;
  }

  private hasUpcomingLatexBracePair(): boolean {
    for (let k = 0; k < 24; k++) {
      const tok = this.peek(k);
      if (tok.kind === 'eof') return false;
      if (tok.kind === 'cmd' && tok.value === '{') return true;
    }
    return false;
  }

  private parseHoareCommand(): MathAstNode {
    const parts: MathAstNode[] = [];
    let guard = 0;
    while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === '{') && guard++ < 12) {
      parts.push(this.parsePower());
    }
    if (parts.length === 1) return parts[0];
    return { kind: 'call', fn: parts[0], args: parts.slice(1), style: 'space' };
  }

  private parseBraceGroup(): MathAstNode {
    if (this.match('punct', '{')) {
      const inner = this.parseSequent();
      this.match('punct', '}');
      return inner;
    }
    return this.parsePrimary();
  }

  private parseLatexCommand(): MathAstNode {
    const cmd = this.next().value;

    // Greek letters
    if (cmd in GREEK_LETTERS) {
      const g = GREEK_LETTERS[cmd];
      return { kind: 'greek', name: cmd, unicode: g.unicode, latex: g.latex, spoken: g.spoken };
    }

    // Standalone symbols
    if (cmd in LATEX_SYMBOL_COMMANDS) {
      const s = LATEX_SYMBOL_COMMANDS[cmd];
      return { kind: 'symbol', op: s.op, latex: s.latex, spoken: s.spoken };
    }

    // \frac{a}{b}
    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
      const num = this.parseBraceGroup();
      const den = this.parseBraceGroup();
      return { kind: 'frac', num, den };
    }

    // \sqrt[n]{x} or \sqrt{x}
    if (cmd === 'sqrt') {
      let index: MathAstNode | undefined;
      if (this.match('punct', '[')) {
        index = this.parseSequent();
        this.match('punct', ']');
      }
      const radicand = this.parseBraceGroup();
      return { kind: 'sqrt', radicand, index };
    }

    // \mathbb{N}
    if (cmd === 'mathbb') {
      const inner = this.parseBraceGroup();
      const letter = inner.kind === 'ident' ? inner.name : 'S';
      const bb = BLACKBOARD_LETTER_MAP[letter];
      if (bb) {
        return { kind: 'bb_set', letter: bb.letter, unicode: bb.unicode, latex: bb.latex, spoken: bb.spoken };
      }
      return { kind: 'ident', name: letter, style: 'bb' };
    }

    // \mathcal{S}, \mathrm{...}, \text{...}, \mathbf{...}, \mathsf{...}
    if (cmd === 'mathcal' || cmd === 'mathrm' || cmd === 'text' || cmd === 'textbf' || cmd === 'mathbf' || cmd === 'mathsf' || cmd === 'operatorname') {
      const rawText = this.readRawBraceText();
      const style =
        cmd === 'mathcal'
          ? 'cal'
          : cmd === 'mathbf' || cmd === 'textbf'
            ? 'bold'
            : cmd === 'mathsf'
              ? 'sans'
              : 'roman';
      return { kind: 'ident', name: rawText, style };
    }

    // Accents: \overline, \bar, \hat, \vec, \tilde
    if (cmd === 'overline' || cmd === 'bar' || cmd === 'hat' || cmd === 'vec' || cmd === 'tilde') {
      const body = this.parseBraceGroup();
      const accent = cmd === 'bar' ? 'overline' : cmd;
      return { kind: 'accent', accent, body };
    }

    // \xrightarrow{label}
    if (cmd === 'xrightarrow' || cmd === 'xleftarrow') {
      const lbl = this.parseBraceGroup();
      const arrow = cmd === 'xleftarrow' ? '←' : '→';
      return { kind: 'sup', base: { kind: 'symbol', op: arrow, latex: `\\${cmd}`, spoken: 'maps via' }, sup: lbl };
    }

    // \lfloor ... \rfloor, \lceil ... \rceil
    if (cmd === 'lfloor') {
      const body = this.parseSequent();
      if (this.peek().kind === 'cmd' && this.peek().value === 'rfloor') this.next();
      return { kind: 'fence', open: '⌊', close: '⌋', body };
    }
    if (cmd === 'lceil') {
      const body = this.parseSequent();
      if (this.peek().kind === 'cmd' && this.peek().value === 'rceil') this.next();
      return { kind: 'fence', open: '⌈', close: '⌉', body };
    }

    // \left( ... \right) or \left| ... \right|
    if (cmd === 'left') {
      const openTok = this.next();
      const open = openTok.value === '{' ? '{' : openTok.value === '|' ? '|' : openTok.value === '\\|' ? '‖' : openTok.value;
      const body = this.parseSequent();
      if (this.peek().kind === 'cmd' && this.peek().value === 'right') {
        this.next();
        const closeTok = this.next();
        const close = closeTok.value === '}' ? '}' : closeTok.value === '|' ? '|' : closeTok.value === '\\|' ? '‖' : closeTok.value;
        return { kind: 'fence', open: open === '.' ? '' : open, close: close === '.' ? '' : close, body };
      }
      return { kind: 'fence', open, close: '', body };
    }

    // \{ ... \} — supports LaTeX set-builder \{ x \mid P \} and LaTeX Hoare triples \{ P \} cmd \{ Q \}
    if (cmd === '{') {
      const first = this.parseSequent();
      let elemNode: MathAstNode = first;
      if (this.peek().kind === 'op' && this.peek().value === ':') {
        this.next();
        const typeExpr = this.parseSetOp();
        elemNode = { kind: 'type_annot', expr: first, typeExpr };
      }
      if (
        (this.peek().kind === 'punct' && this.peek().value === '|') ||
        (this.peek().kind === 'cmd' && this.peek().value === 'mid')
      ) {
        this.next();
        const predicate = this.parseSequent();
        if (this.peek().kind === 'cmd' && this.peek().value === '}') this.next();
        return { kind: 'set_builder', elem: elemNode, predicate };
      }
      if (this.peek().kind === 'cmd' && this.peek().value === '}') this.next();
      // Check for LaTeX Hoare triple \{P\} cmd \{Q\}
      if (this.canStartAtom() && this.hasUpcomingLatexBracePair()) {
        const parts: MathAstNode[] = [];
        let guard = 0;
        while (
          this.peek().kind !== 'eof' &&
          !(this.peek().kind === 'cmd' && this.peek().value === '{') &&
          guard++ < 12
        ) {
          parts.push(this.parsePower());
        }
        const cmdNode: MathAstNode = parts.length === 1 ? parts[0] : { kind: 'call', fn: parts[0], args: parts.slice(1), style: 'space' };
        if (this.peek().kind === 'cmd' && this.peek().value === '{') {
          this.next();
          const post = this.parseSequent();
          if (this.peek().kind === 'cmd' && this.peek().value === '}') this.next();
          return { kind: 'hoare', pre: elemNode, command: cmdNode, post };
        }
      }
      return { kind: 'fence', open: '{', close: '}', body: elemNode };
    }

    // \begin{cases|pmatrix|bmatrix|vmatrix} ... \end{...}
    if (cmd === 'begin') {
      const env = this.readRawBraceText();
      return this.parseLatexEnvironment(env);
    }

    // Known roman function commands like \sin, \cos, \min, \max, \log, \ln, \exp
    if (KNOWN_ROMAN_FUNCTIONS.has(cmd)) {
      return { kind: 'ident', name: cmd, style: 'roman' };
    }

    // Operator command used in primary position
    if (cmd in LATEX_OP_COMMANDS) {
      return { kind: 'symbol', op: LATEX_OP_COMMANDS[cmd], latex: `\\${cmd}` };
    }

    return { kind: 'ident', name: cmd, style: 'roman' };
  }

  private readRawBraceText(): string {
    if (!this.match('punct', '{')) {
      return this.next().value;
    }
    const parts: string[] = [];
    let depth = 1;
    let guard = 0;
    while (this.peek().kind !== 'eof' && depth > 0 && guard++ < 60) {
      const t = this.next();
      if (t.kind === 'punct' && t.value === '{') {
        depth++;
        parts.push('{');
      } else if (t.kind === 'punct' && t.value === '}') {
        depth--;
        if (depth > 0) parts.push('}');
      } else {
        parts.push(t.value);
      }
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  private parseLatexEnvironment(env: string): MathAstNode {
    const rows: MathAstNode[][] = [];
    let currentRow: MathAstNode[] = [];
    let guard = 0;

    while (this.peek().kind !== 'eof' && guard++ < 64) {
      if (this.peek().kind === 'cmd' && this.peek().value === 'end') {
        this.next();
        this.readRawBraceText();
        break;
      }
      const cell = this.parseSequent();
      currentRow.push(cell);
      if (this.match('punct', '&')) {
        continue;
      }
      if (this.peek().kind === 'cmd' && this.peek().value === '\\') {
        this.next();
        rows.push(currentRow);
        currentRow = [];
        continue;
      }
    }
    if (currentRow.length > 0) rows.push(currentRow);

    if (env === 'cases') {
      const branches = rows.map((r) => {
        const val = r[0] ?? { kind: 'ident' as const, name: '' };
        const cond = r[1];
        if (!cond || (cond.kind === 'ident' && cond.name.toLowerCase().includes('otherwise'))) {
          return { value: val, condition: 'otherwise' as const };
        }
        return { value: val, condition: cond };
      });
      return { kind: 'piecewise', branches };
    }

    const bracket = env === 'bmatrix' ? 'bmatrix' : env === 'vmatrix' ? 'vmatrix' : 'pmatrix';
    return { kind: 'matrix', bracket, rows };
  }
}

function unwrapParen(node: MathAstNode): MathAstNode {
  if (node.kind === 'fence' && node.open === '(' && node.close === ')') {
    return node.body;
  }
  return node;
}

function astHeadName(node: MathAstNode): string {
  if (node.kind === 'ident') return node.name;
  if (node.kind === 'member') return `${astHeadName(node.object)}.${node.field}`;
  return '';
}

/**
 * Parse any Lean 4 theorem statement, ViewModel invariant, Hoare triple,
 * or LaTeX formula into a semantic MathAstNode.
 */
export function parseMathNotation(input: string): MathAstNode {
  const trimmed = (input ?? '').trim();
  if (!trimmed) return { kind: 'ident', name: '' };
  try {
    const tokens = tokenizeMath(trimmed);
    const parser = new MathParser(tokens);
    return parser.parseTopLevel();
  } catch {
    return { kind: 'ident', name: trimmed, style: 'roman' };
  }
}
