/**
 * Multi-Format Mathematical Proof & Formula Renderers
 *
 * Renders any MathAstNode or Lean/LaTeX string into:
 *  - W3C Presentation MathML Core (<math> with accessible aria-label & TeX semantics)
 *  - Publication-grade LaTeX source
 *  - Unicode pretty mathematical notation
 *  - Spoken accessible mathematical English
 *  - Gentzen Natural Deduction inference-bar trees
 *  - Fitch-style boxed structured proofs
 *  - Full SpecGraph Proof Sheets (HTML+MathML & LaTeX .tex export)
 */
import type {
  FitchLine,
  FitchProofModel,
  GentzenNode,
  MathAstNode,
  MathBigOpKind,
  MathBinder,
  MathProofSheetModel,
  MathRenderOptions,
  ProofSheetTheorem
} from './ast.js';
import { parseMathNotation } from './parser.js';
import { OPERATOR_INFO } from './symbols.js';
import type { SpecGraph } from '../types.js';
import { getNodesByKind } from '../graph/index.js';
import { escapeHtml, sanitizeIdent, toPascalCase } from '../utils.js';

function ensureAst(input: string | MathAstNode): MathAstNode {
  return typeof input === 'string' ? parseMathNotation(input) : input;
}

const BIGOP_META: Record<MathBigOpKind, { unicode: string; latex: string; spoken: string }> = {
  sum: { unicode: '∑', latex: '\\sum', spoken: 'sum' },
  prod: { unicode: '∏', latex: '\\prod', spoken: 'product' },
  int: { unicode: '∫', latex: '\\int', spoken: 'integral' },
  lim: { unicode: 'lim', latex: '\\lim', spoken: 'limit' },
  bigcup: { unicode: '⋃', latex: '\\bigcup', spoken: 'union' },
  bigcap: { unicode: '⋂', latex: '\\bigcap', spoken: 'intersection' },
  bigoplus: { unicode: '⨁', latex: '\\bigoplus', spoken: 'direct sum' }
};

const QUANTIFIER_META = {
  forall: { unicode: '∀', latex: '\\forall', spoken: 'for all' },
  exists: { unicode: '∃', latex: '\\exists', spoken: 'there exists' },
  exists_unique: { unicode: '∃!', latex: '\\exists!', spoken: 'there exists a unique' },
  lambda: { unicode: 'λ', latex: '\\lambda', spoken: 'lambda' }
};

function renderBinderMathML(b: MathBinder, opts: MathRenderOptions): string {
  const varsHtml = b.vars
    .map((v) => `<mi>${escapeHtml(v)}</mi>`)
    .join('<mo rspace="0.18em">,</mo>');
  if (!b.domain) return `<mrow>${varsHtml}</mrow>`;
  const opSym = b.domainOp === '∈' ? '∈' : ':';
  return `<mrow>${varsHtml}<mo lspace="0.16em" rspace="0.16em">${opSym}</mo>${astToMathMLInner(b.domain, opts)}</mrow>`;
}

function renderBinderLatex(b: MathBinder): string {
  const vars = b.vars.join(', ');
  if (!b.domain) return vars;
  const op = b.domainOp === '∈' ? '\\in' : ':';
  return `${vars} ${op} ${astToLatex(b.domain)}`;
}

function renderBinderUnicode(b: MathBinder): string {
  const vars = b.vars.join(', ');
  if (!b.domain) return vars;
  return `${vars} ${b.domainOp ?? ':'} ${astToUnicode(b.domain)}`;
}

function renderBinderSpoken(b: MathBinder): string {
  const vars = b.vars.join(' and ');
  if (!b.domain) return vars;
  return `${vars} in ${astToSpoken(b.domain)}`;
}

function astToMathMLInner(node: MathAstNode, opts: MathRenderOptions): string {
  const useBB = opts.blackboardTypes !== false;

  switch (node.kind) {
    case 'number':
      return `<mn>${escapeHtml(node.value)}</mn>`;

    case 'string':
      return `<mtext class="math-str">“${escapeHtml(node.value)}”</mtext>`;

    case 'symbol':
      return `<mo>${escapeHtml(node.op)}</mo>`;

    case 'greek':
      return `<mi>${escapeHtml(node.unicode)}</mi>`;

    case 'bb_set':
      if (useBB) {
        return `<mi class="math-bb" mathvariant="double-struck">${escapeHtml(node.unicode)}</mi>`;
      }
      return `<mi mathvariant="normal">${escapeHtml(node.letter)}</mi>`;

    case 'ident': {
      if (!node.name) return '<mrow></mrow>';
      const variant =
        node.style === 'bold'
          ? ' mathvariant="bold"'
          : node.style === 'sans'
            ? ' mathvariant="sans-serif"'
            : node.style === 'cal'
              ? ' mathvariant="script"'
              : node.style === 'bb'
                ? ' mathvariant="double-struck"'
                : node.style === 'roman' || node.name.length > 1
                  ? ' mathvariant="normal"'
                  : '';
      const cls = node.style === 'sans' ? ' class="math-ctor"' : node.style === 'roman' && node.name.length > 1 ? ' class="math-fn"' : '';
      return `<mi${cls}${variant}>${escapeHtml(node.name)}</mi>`;
    }

    case 'unary': {
      const info = OPERATOR_INFO[node.op];
      const sym = info ? info.mathml : node.op;
      return `<mrow><mo form="prefix" rspace="0.12em">${escapeHtml(sym)}</mo>${astToMathMLInner(node.arg, opts)}</mrow>`;
    }

    case 'binary': {
      const info = OPERATOR_INFO[node.op];
      const sym = info ? info.mathml : node.op;
      const cls =
        node.op === '→' || node.op === '⇒' || node.op === '⟹' || node.op === '↔' || node.op === '⟺' || node.op === '∧' || node.op === '∨'
          ? ' class="math-logic-op"'
          : '';
      return `<mrow>${astToMathMLInner(node.left, opts)}<mo${cls} lspace="0.24em" rspace="0.24em">${escapeHtml(sym)}</mo>${astToMathMLInner(node.right, opts)}</mrow>`;
    }

    case 'frac':
      return `<mfrac><mrow>${astToMathMLInner(node.num, opts)}</mrow><mrow>${astToMathMLInner(node.den, opts)}</mrow></mfrac>`;

    case 'sqrt':
      if (node.index) {
        return `<mroot><mrow>${astToMathMLInner(node.radicand, opts)}</mrow><mrow>${astToMathMLInner(node.index, opts)}</mrow></mroot>`;
      }
      return `<msqrt><mrow>${astToMathMLInner(node.radicand, opts)}</mrow></msqrt>`;

    case 'sub':
      return `<msub>${astToMathMLInner(node.base, opts)}<mrow>${astToMathMLInner(node.sub, opts)}</mrow></msub>`;

    case 'sup':
      return `<msup>${astToMathMLInner(node.base, opts)}<mrow>${astToMathMLInner(node.sup, opts)}</mrow></msup>`;

    case 'subsup':
      return `<msubsup>${astToMathMLInner(node.base, opts)}<mrow>${astToMathMLInner(node.sub, opts)}</mrow><mrow>${astToMathMLInner(node.sup, opts)}</mrow></msubsup>`;

    case 'accent': {
      const acc =
        node.accent === 'overline' ? '‾' : node.accent === 'hat' ? '^' : node.accent === 'vec' ? '→' : '˜';
      return `<mover accent="true">${astToMathMLInner(node.body, opts)}<mo stretchy="true">${acc}</mo></mover>`;
    }

    case 'quantifier': {
      const q = QUANTIFIER_META[node.quantifier];
      const binders = node.binders.map((b) => renderBinderMathML(b, opts)).join('<mo rspace="0.2em">,</mo>');
      const sep = node.quantifier === 'lambda' ? '↦' : '.';
      return `<mrow class="math-quant"><mo class="math-quant-sym" rspace="0.16em">${q.unicode}</mo>${binders}<mo lspace="0.06em" rspace="0.28em">${sep}</mo>${astToMathMLInner(node.body, opts)}</mrow>`;
    }

    case 'bigop': {
      const meta = BIGOP_META[node.op];
      const opEl =
        node.op === 'lim'
          ? `<mo class="math-bigop" movablelimits="true">lim</mo>`
          : `<mo class="math-bigop" largeop="true" movablelimits="true">${meta.unicode}</mo>`;
      let core: string;
      if (node.lower && node.upper) {
        core = `<munderover>${opEl}<mrow>${astToMathMLInner(node.lower, opts)}</mrow><mrow>${astToMathMLInner(node.upper, opts)}</mrow></munderover>`;
      } else if (node.lower) {
        core = `<munder>${opEl}<mrow>${astToMathMLInner(node.lower, opts)}</mrow></munder>`;
      } else if (node.upper) {
        core = `<mover>${opEl}<mrow>${astToMathMLInner(node.upper, opts)}</mrow></mover>`;
      } else {
        core = opEl;
      }
      if (node.body) {
        return `<mrow>${core}<mspace width="0.18em"/>${astToMathMLInner(node.body, opts)}</mrow>`;
      }
      return core;
    }

    case 'call': {
      const fnHtml = astToMathMLInner(node.fn, opts);
      if (node.style === 'paren') {
        const argsHtml = node.args.map((a) => astToMathMLInner(a, opts)).join('<mo rspace="0.2em">,</mo>');
        return `<mrow>${fnHtml}<mo stretchy="false">(</mo>${argsHtml}<mo stretchy="false">)</mo></mrow>`;
      }
      const argsHtml = node.args.map((a) => astToMathMLInner(a, opts)).join('<mspace width="0.22em"/>');
      return `<mrow>${fnHtml}<mspace width="0.2em"/>${argsHtml}</mrow>`;
    }

    case 'member':
      return `<mrow>${astToMathMLInner(node.object, opts)}<mo lspace="0em" rspace="0em">.</mo><mi mathvariant="normal">${escapeHtml(node.field)}</mi></mrow>`;

    case 'fence':
      return `<mrow>${node.open ? `<mo stretchy="true">${escapeHtml(node.open)}</mo>` : ''}${astToMathMLInner(node.body, opts)}${node.close ? `<mo stretchy="true">${escapeHtml(node.close)}</mo>` : ''}</mrow>`;

    case 'tuple': {
      const open = node.open ?? '(';
      const close = node.close ?? ')';
      const inner = node.items.map((it) => astToMathMLInner(it, opts)).join('<mo rspace="0.22em">,</mo>');
      return `<mrow><mo stretchy="true">${escapeHtml(open)}</mo>${inner}<mo stretchy="true">${escapeHtml(close)}</mo></mrow>`;
    }

    case 'set_builder':
      return `<mrow class="math-set-builder"><mo stretchy="true">{</mo><mspace width="0.12em"/>${astToMathMLInner(node.elem, opts)}<mspace width="0.25em"/><mo stretchy="true">|</mo><mspace width="0.25em"/>${astToMathMLInner(node.predicate, opts)}<mspace width="0.12em"/><mo stretchy="true">}</mo></mrow>`;

    case 'piecewise': {
      const rows = node.branches
        .map((br) => {
          const alreadyHasIf =
            br.condition !== 'otherwise' &&
            ((br.condition.kind === 'ident' && br.condition.name.trim().toLowerCase().startsWith('if')) ||
              (br.condition.kind === 'call' && br.condition.fn.kind === 'ident' && br.condition.fn.name.trim().toLowerCase() === 'if'));
          const condHtml =
            br.condition === 'otherwise'
              ? `<mtext class="math-cond-kw">otherwise</mtext>`
              : alreadyHasIf
                ? astToMathMLInner(br.condition, opts)
                : `<mrow><mtext class="math-cond-kw">if </mtext><mspace width="0.18em"/>${astToMathMLInner(br.condition, opts)}</mrow>`;
          return `<mtr><mtd class="math-case-val">${astToMathMLInner(br.value, opts)}</mtd><mtd class="math-case-cond">${condHtml}</mtd></mtr>`;
        })
        .join('');
      return `<mrow class="math-piecewise"><mo stretchy="true" symmetric="true">{</mo><mtable columnalign="left left" columnspacing="1.1em" rowspacing="0.35em">${rows}</mtable></mrow>`;
    }

    case 'hoare':
      return `<mrow class="math-hoare"><mrow class="math-hoare-pre"><mo stretchy="true">{</mo>${astToMathMLInner(node.pre, opts)}<mo stretchy="true">}</mo></mrow><mspace width="0.35em"/><mrow class="math-hoare-cmd">${astToMathMLInner(node.command, opts)}</mrow><mspace width="0.35em"/><mrow class="math-hoare-post"><mo stretchy="true">{</mo>${astToMathMLInner(node.post, opts)}<mo stretchy="true">}</mo></mrow></mrow>`;

    case 'sequent': {
      const ts = node.turnstile ?? '⊢';
      const ctxHtml = node.context.map((c) => astToMathMLInner(c, opts)).join('<mo rspace="0.22em">,</mo>');
      return `<mrow class="math-sequent">${ctxHtml ? `${ctxHtml}<mspace width="0.25em"/>` : ''}<mo class="math-turnstile" lspace="0.12em" rspace="0.28em">${ts}</mo>${astToMathMLInner(node.conclusion, opts)}</mrow>`;
    }

    case 'matrix': {
      const [open, close] =
        node.bracket === 'bmatrix' ? ['[', ']'] : node.bracket === 'vmatrix' ? ['|', '|'] : ['(', ')'];
      const rowsHtml = node.rows
        .map((r) => `<mtr>${r.map((c) => `<mtd>${astToMathMLInner(c, opts)}</mtd>`).join('')}</mtr>`)
        .join('');
      return `<mrow><mo stretchy="true">${open}</mo><mtable columnspacing="0.75em" rowspacing="0.35em">${rowsHtml}</mtable><mo stretchy="true">${close}</mo></mrow>`;
    }

    case 'record': {
      const entries = node.fields
        .map(
          (f) =>
            `<mrow><mi mathvariant="normal">${escapeHtml(f.key)}</mi><mo lspace="0.16em" rspace="0.16em">≔</mo>${astToMathMLInner(f.value, opts)}</mrow>`
        )
        .join('<mo rspace="0.24em">,</mo>');
      return `<mrow><mo stretchy="true">{</mo><mspace width="0.1em"/>${entries}<mspace width="0.1em"/><mo stretchy="true">}</mo></mrow>`;
    }

    case 'type_annot':
      return `<mrow>${astToMathMLInner(node.expr, opts)}<mo lspace="0.18em" rspace="0.18em">:</mo>${astToMathMLInner(node.typeExpr, opts)}</mrow>`;

    case 'seq':
      return `<mrow>${node.items.map((it) => astToMathMLInner(it, opts)).join('<mspace width="0.18em"/>')}</mrow>`;
  }
}

function astToLatex(node: MathAstNode): string {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'string':
      return `\\text{“${node.value}”}`;
    case 'symbol':
      return node.latex ?? node.op;
    case 'greek':
      return node.latex;
    case 'bb_set':
      return node.latex;
    case 'ident': {
      if (!node.name) return '';
      const esc = node.name.replace(/_/g, '\\_');
      if (node.style === 'cal') return `\\mathcal{${esc}}`;
      if (node.style === 'bold') return `\\mathbf{${esc}}`;
      if (node.style === 'sans') return `\\mathsf{${esc}}`;
      if (node.style === 'bb') return `\\mathbb{${esc}}`;
      if (node.style === 'roman' || node.name.length > 1) return `\\mathrm{${esc}}`;
      return esc;
    }
    case 'unary': {
      const info = OPERATOR_INFO[node.op];
      return `${info ? info.latex : node.op} ${astToLatex(node.arg)}`;
    }
    case 'binary': {
      const info = OPERATOR_INFO[node.op];
      return `${astToLatex(node.left)} ${info ? info.latex : node.op} ${astToLatex(node.right)}`;
    }
    case 'frac':
      return `\\frac{${astToLatex(node.num)}}{${astToLatex(node.den)}}`;
    case 'sqrt':
      return node.index
        ? `\\sqrt[${astToLatex(node.index)}]{${astToLatex(node.radicand)}}`
        : `\\sqrt{${astToLatex(node.radicand)}}`;
    case 'sub':
      return `${astToLatex(node.base)}_{${astToLatex(node.sub)}}`;
    case 'sup':
      return `${astToLatex(node.base)}^{${astToLatex(node.sup)}}`;
    case 'subsup':
      return `${astToLatex(node.base)}_{${astToLatex(node.sub)}}^{${astToLatex(node.sup)}}`;
    case 'accent':
      return `\\${node.accent}{${astToLatex(node.body)}}`;
    case 'quantifier': {
      const q = QUANTIFIER_META[node.quantifier];
      const binders = node.binders.map(renderBinderLatex).join(', ');
      const sep = node.quantifier === 'lambda' ? '\\mapsto' : ',\\;';
      return `${q.latex} ${binders} ${sep} ${astToLatex(node.body)}`;
    }
    case 'bigop': {
      const meta = BIGOP_META[node.op];
      const lo = node.lower ? `_{${astToLatex(node.lower)}}` : '';
      const hi = node.upper ? `^{${astToLatex(node.upper)}}` : '';
      const body = node.body ? ` ${astToLatex(node.body)}` : '';
      return `${meta.latex}${lo}${hi}${body}`;
    }
    case 'call':
      if (node.style === 'paren') {
        return `${astToLatex(node.fn)}(${node.args.map(astToLatex).join(', ')})`;
      }
      return `${astToLatex(node.fn)}\\;${node.args.map(astToLatex).join('\\;')}`;
    case 'member':
      return `${astToLatex(node.object)}.\\mathrm{${node.field.replace(/_/g, '\\_')}}`;
    case 'fence': {
      const o = node.open === '{' ? '\\{' : node.open === '⌊' ? '\\lfloor ' : node.open === '⌈' ? '\\lceil ' : node.open === '‖' ? '\\|' : node.open;
      const c = node.close === '}' ? '\\}' : node.close === '⌋' ? ' \\rfloor' : node.close === '⌉' ? ' \\rceil' : node.close === '‖' ? '\\|' : node.close;
      return `${o}${astToLatex(node.body)}${c}`;
    }
    case 'tuple': {
      const o = node.open === '{' ? '\\{' : (node.open ?? '(');
      const c = node.close === '}' ? '\\}' : (node.close ?? ')');
      return `${o}${node.items.map(astToLatex).join(', ')}${c}`;
    }
    case 'set_builder':
      return `\\{\\, ${astToLatex(node.elem)} \\mid ${astToLatex(node.predicate)} \\,\\}`;
    case 'piecewise': {
      const rows = node.branches
        .map((br) => {
          const cond = br.condition === 'otherwise' ? '\\text{otherwise}' : `\\text{if } ${astToLatex(br.condition)}`;
          return `${astToLatex(br.value)} & ${cond}`;
        })
        .join(' \\\\ ');
      return `\\begin{cases} ${rows} \\end{cases}`;
    }
    case 'hoare':
      return `\\{${astToLatex(node.pre)}\\}\\; ${astToLatex(node.command)} \\;\\{${astToLatex(node.post)}\\}`;
    case 'sequent': {
      const ts = node.turnstile === '⊨' ? '\\models' : '\\vdash';
      const ctx = node.context.map(astToLatex).join(', ');
      return ctx ? `${ctx} ${ts} ${astToLatex(node.conclusion)}` : `${ts} ${astToLatex(node.conclusion)}`;
    }
    case 'matrix': {
      const rows = node.rows.map((r) => r.map(astToLatex).join(' & ')).join(' \\\\ ');
      return `\\begin{${node.bracket}} ${rows} \\end{${node.bracket}}`;
    }
    case 'record': {
      const fs = node.fields.map((f) => `\\mathrm{${f.key.replace(/_/g, '\\_')}} \\coloneqq ${astToLatex(f.value)}`).join(', ');
      return `\\{\\, ${fs} \\,\\}`;
    }
    case 'type_annot':
      return `${astToLatex(node.expr)} : ${astToLatex(node.typeExpr)}`;
    case 'seq':
      return node.items.map(astToLatex).join(' ');
  }
}

function astToUnicode(node: MathAstNode): string {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'string':
      return `“${node.value}”`;
    case 'symbol':
      return node.op;
    case 'greek':
      return node.unicode;
    case 'bb_set':
      return node.unicode;
    case 'ident':
      return node.name;
    case 'unary':
      return `${OPERATOR_INFO[node.op]?.unicode ?? node.op}${astToUnicode(node.arg)}`;
    case 'binary':
      return `${astToUnicode(node.left)} ${OPERATOR_INFO[node.op]?.unicode ?? node.op} ${astToUnicode(node.right)}`;
    case 'frac':
      return `(${astToUnicode(node.num)}) / (${astToUnicode(node.den)})`;
    case 'sqrt':
      return node.index
        ? `${astToUnicode(node.index)}√(${astToUnicode(node.radicand)})`
        : `√(${astToUnicode(node.radicand)})`;
    case 'sub':
      return `${astToUnicode(node.base)}_${astToUnicode(node.sub)}`;
    case 'sup':
      return `${astToUnicode(node.base)}^${astToUnicode(node.sup)}`;
    case 'subsup':
      return `${astToUnicode(node.base)}_${astToUnicode(node.sub)}^${astToUnicode(node.sup)}`;
    case 'accent':
      return `${astToUnicode(node.body)}`;
    case 'quantifier': {
      const q = QUANTIFIER_META[node.quantifier];
      const binders = node.binders.map(renderBinderUnicode).join(', ');
      const sep = node.quantifier === 'lambda' ? ' ↦ ' : ', ';
      return `${q.unicode} ${binders}${sep}${astToUnicode(node.body)}`;
    }
    case 'bigop': {
      const meta = BIGOP_META[node.op];
      const lo = node.lower ? `_${astToUnicode(node.lower)}` : '';
      const hi = node.upper ? `^${astToUnicode(node.upper)}` : '';
      return `${meta.unicode}${lo}${hi}${node.body ? ` ${astToUnicode(node.body)}` : ''}`;
    }
    case 'call':
      if (node.style === 'paren') {
        return `${astToUnicode(node.fn)}(${node.args.map(astToUnicode).join(', ')})`;
      }
      return `${astToUnicode(node.fn)} ${node.args.map(astToUnicode).join(' ')}`;
    case 'member':
      return `${astToUnicode(node.object)}.${node.field}`;
    case 'fence':
      return `${node.open}${astToUnicode(node.body)}${node.close}`;
    case 'tuple':
      return `${node.open ?? '('}${node.items.map(astToUnicode).join(', ')}${node.close ?? ')'}`;
    case 'set_builder':
      return `{ ${astToUnicode(node.elem)} | ${astToUnicode(node.predicate)} }`;
    case 'piecewise':
      return node.branches
        .map((br) => (br.condition === 'otherwise' ? `else ${astToUnicode(br.value)}` : `if ${astToUnicode(br.condition)} then ${astToUnicode(br.value)}`))
        .join(' ');
    case 'hoare':
      return `{${astToUnicode(node.pre)}} ${astToUnicode(node.command)} {${astToUnicode(node.post)}}`;
    case 'sequent': {
      const ts = node.turnstile ?? '⊢';
      const ctx = node.context.map(astToUnicode).join(', ');
      return ctx ? `${ctx} ${ts} ${astToUnicode(node.conclusion)}` : `${ts} ${astToUnicode(node.conclusion)}`;
    }
    case 'matrix':
      return `[${node.rows.map((r) => r.map(astToUnicode).join(', ')).join('; ')}]`;
    case 'record':
      return `{ ${node.fields.map((f) => `${f.key} ≔ ${astToUnicode(f.value)}`).join(', ')} }`;
    case 'type_annot':
      return `${astToUnicode(node.expr)} : ${astToUnicode(node.typeExpr)}`;
    case 'seq':
      return node.items.map(astToUnicode).join(' ');
  }
}

function astToSpoken(node: MathAstNode): string {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'string':
      return `string ${node.value}`;
    case 'symbol':
      return node.spoken ?? node.op;
    case 'greek':
      return node.spoken;
    case 'bb_set':
      return node.spoken;
    case 'ident':
      return node.name.replace(/_/g, ' ');
    case 'unary':
      return `${OPERATOR_INFO[node.op]?.spoken ?? node.op} ${astToSpoken(node.arg)}`;
    case 'binary':
      return `${astToSpoken(node.left)} ${OPERATOR_INFO[node.op]?.spoken ?? node.op} ${astToSpoken(node.right)}`;
    case 'frac':
      return `${astToSpoken(node.num)} divided by ${astToSpoken(node.den)}`;
    case 'sqrt':
      return node.index
        ? `${astToSpoken(node.index)} root of ${astToSpoken(node.radicand)}`
        : `square root of ${astToSpoken(node.radicand)}`;
    case 'sub':
      return `${astToSpoken(node.base)} sub ${astToSpoken(node.sub)}`;
    case 'sup':
      return `${astToSpoken(node.base)} to the power of ${astToSpoken(node.sup)}`;
    case 'subsup':
      return `${astToSpoken(node.base)} sub ${astToSpoken(node.sub)} to the power of ${astToSpoken(node.sup)}`;
    case 'accent':
      return `${node.accent} ${astToSpoken(node.body)}`;
    case 'quantifier': {
      const q = QUANTIFIER_META[node.quantifier];
      const binders = node.binders.map(renderBinderSpoken).join(', ');
      return `${q.spoken} ${binders}, ${astToSpoken(node.body)}`;
    }
    case 'bigop': {
      const meta = BIGOP_META[node.op];
      const lo = node.lower ? ` from ${astToSpoken(node.lower)}` : '';
      const hi = node.upper ? ` to ${astToSpoken(node.upper)}` : '';
      const body = node.body ? ` of ${astToSpoken(node.body)}` : '';
      return `${meta.spoken}${lo}${hi}${body}`;
    }
    case 'call':
      return `${astToSpoken(node.fn)} of ${node.args.map(astToSpoken).join(', ')}`;
    case 'member':
      return `${astToSpoken(node.object)} dot ${node.field}`;
    case 'fence':
      if (node.open === '|' && node.close === '|') return `absolute value of ${astToSpoken(node.body)}`;
      if (node.open === '⌊') return `floor of ${astToSpoken(node.body)}`;
      if (node.open === '⌈') return `ceiling of ${astToSpoken(node.body)}`;
      if (node.open === '‖') return `norm of ${astToSpoken(node.body)}`;
      return astToSpoken(node.body);
    case 'tuple':
      return node.items.map(astToSpoken).join(', ');
    case 'set_builder':
      return `the set of ${astToSpoken(node.elem)} such that ${astToSpoken(node.predicate)}`;
    case 'piecewise':
      return node.branches
        .map((br) =>
          br.condition === 'otherwise'
            ? `otherwise ${astToSpoken(br.value)}`
            : `${astToSpoken(br.value)} if ${astToSpoken(br.condition)}`
        )
        .join('; ');
    case 'hoare':
      return `Hoare triple: precondition ${astToSpoken(node.pre)}, command ${astToSpoken(node.command)}, postcondition ${astToSpoken(node.post)}`;
    case 'sequent': {
      const ctx = node.context.map(astToSpoken).join(', ');
      return ctx ? `${ctx} proves ${astToSpoken(node.conclusion)}` : `proves ${astToSpoken(node.conclusion)}`;
    }
    case 'matrix':
      return `matrix with ${node.rows.length} rows`;
    case 'record':
      return `record with ${node.fields.map((f) => `${f.key} equals ${astToSpoken(f.value)}`).join(', ')}`;
    case 'type_annot':
      return `${astToSpoken(node.expr)} of type ${astToSpoken(node.typeExpr)}`;
    case 'seq':
      return node.items.map(astToSpoken).join(' ');
  }
}

/** Render a Lean 4 / LeanUI / LaTeX mathematical formula into native W3C Presentation MathML Core. */
export function renderMathML(input: string | MathAstNode, options: MathRenderOptions = {}): string {
  const ast = ensureAst(input);
  const display = options.display ?? 'inline';
  const cls = ['leanui-math', display === 'block' ? 'leanui-math-block' : 'leanui-math-inline', options.className || '']
    .filter(Boolean)
    .join(' ');
  const inner = astToMathMLInner(ast, options);
  const tex = astToLatex(ast);
  const spoken = astToSpoken(ast).replace(/\s+/g, ' ').trim();
  const body =
    options.includeTexAnnotation !== false
      ? `<semantics>${inner}<annotation encoding="application/x-tex">${escapeHtml(tex)}</annotation></semantics>`
      : inner;
  return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${display}" class="${cls}" aria-label="${escapeHtml(spoken || tex)}">${body}</math>`;
}

interface MathFlowSegment {
  leadingOp?: string;
  leadingOpClass?: string;
  innerHtml: string;
  trailingText?: string;
  preferBlock?: boolean;
}

function astHasDisplayConstruct(node: MathAstNode): boolean {
  switch (node.kind) {
    case 'frac':
    case 'bigop':
    case 'matrix':
    case 'piecewise':
      return true;
    case 'unary':
      return astHasDisplayConstruct(node.arg);
    case 'binary':
      return astHasDisplayConstruct(node.left) || astHasDisplayConstruct(node.right);
    case 'fence':
    case 'accent':
      return astHasDisplayConstruct(node.body);
    case 'quantifier':
      return astHasDisplayConstruct(node.body);
    case 'sequent':
      return astHasDisplayConstruct(node.conclusion);
    case 'type_annot':
      return astHasDisplayConstruct(node.expr) || astHasDisplayConstruct(node.typeExpr);
    default:
      return false;
  }
}

const SOFT_BREAK_BINARY_OPS = new Set(['∧', '∨', '→', '⇒', '⟹', '↔', '⟺', '≔', ':=', '=']);

function flattenSoftBreakAst(node: MathAstNode, opts: MathRenderOptions, depth = 0): MathFlowSegment[] {
  const uni = astToUnicode(node);
  if (uni.length <= 26 || depth > 4) {
    return [
      {
        innerHtml: astToMathMLInner(node, opts),
        preferBlock: astHasDisplayConstruct(node)
      }
    ];
  }

  // 1. Sequent: Γ₁, Γ₂ ⊢ Conclusion
  if (node.kind === 'sequent') {
    const segs: MathFlowSegment[] = [];
    const ts = node.turnstile ?? '⊢';
    node.context.forEach((c, idx) => {
      const isLastCtx = idx === node.context.length - 1;
      const cSegs = flattenSoftBreakAst(c, opts, depth + 1);
      if (!isLastCtx && cSegs.length > 0) {
        cSegs[cSegs.length - 1] = {
          ...cSegs[cSegs.length - 1],
          innerHtml: `<mrow>${cSegs[cSegs.length - 1].innerHtml}<mo rspace="0.18em">,</mo></mrow>`
        };
      }
      segs.push(...cSegs);
    });
    const concSegs = flattenSoftBreakAst(node.conclusion, opts, depth + 1);
    if (concSegs.length > 0) {
      concSegs[0] = {
        ...concSegs[0],
        leadingOp: ts,
        leadingOpClass: 'math-turnstile'
      };
    }
    segs.push(...concSegs);
    return segs;
  }

  // 2. Quantifier: ∀ (binders). body
  if (node.kind === 'quantifier') {
    const q = QUANTIFIER_META[node.quantifier];
    const sep = node.quantifier === 'lambda' ? '↦' : '.';
    const segs: MathFlowSegment[] = [];
    if (node.binders.length > 1 && node.binders.map(renderBinderUnicode).join(', ').length > 28) {
      node.binders.forEach((b, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === node.binders.length - 1;
        const prefix = isFirst ? `<mo class="math-quant-sym" rspace="0.16em">${q.unicode}</mo>` : '';
        const suffix = isLast ? `<mo lspace="0.06em" rspace="0.18em">${sep}</mo>` : '<mo rspace="0.16em">,</mo>';
        segs.push({ innerHtml: `<mrow class="math-quant">${prefix}${renderBinderMathML(b, opts)}${suffix}</mrow>` });
      });
    } else {
      const binders = node.binders.map((b) => renderBinderMathML(b, opts)).join('<mo rspace="0.2em">,</mo>');
      segs.push({
        innerHtml: `<mrow class="math-quant"><mo class="math-quant-sym" rspace="0.16em">${q.unicode}</mo>${binders}<mo lspace="0.06em" rspace="0.18em">${sep}</mo></mrow>`
      });
    }
    segs.push(...flattenSoftBreakAst(node.body, opts, depth + 1));
    return segs;
  }

  // 3. Top-level binary logical/definition chains (∧, ∨, →, ⟹, ↔, ≔, =)
  if (node.kind === 'binary' && SOFT_BREAK_BINARY_OPS.has(node.op)) {
    const info = OPERATOR_INFO[node.op];
    const sym = info ? info.mathml : node.op;
    const isLogic =
      node.op === '→' || node.op === '⇒' || node.op === '⟹' || node.op === '↔' || node.op === '⟺' || node.op === '∧' || node.op === '∨';
    const leftSegs = flattenSoftBreakAst(node.left, opts, depth + 1);
    const rightSegs = flattenSoftBreakAst(node.right, opts, depth + 1);
    if (rightSegs.length > 0 && !rightSegs[0].leadingOp) {
      rightSegs[0] = {
        ...rightSegs[0],
        leadingOp: sym,
        leadingOpClass: isLogic ? 'math-logic-op' : undefined
      };
    } else {
      rightSegs.unshift({
        innerHtml: `<mo${isLogic ? ' class="math-logic-op"' : ''}>${escapeHtml(sym)}</mo>`
      });
    }
    return [...leftSegs, ...rightSegs];
  }

  // 4. Hoare triple: {P} c {Q}
  if (node.kind === 'hoare' && uni.length > 34) {
    return [
      { innerHtml: `<mrow class="math-hoare-pre"><mo stretchy="true">{</mo>${astToMathMLInner(node.pre, opts)}<mo stretchy="true">}</mo></mrow>` },
      { innerHtml: `<mrow class="math-hoare-cmd">${astToMathMLInner(node.command, opts)}</mrow>` },
      { innerHtml: `<mrow class="math-hoare-post"><mo stretchy="true">{</mo>${astToMathMLInner(node.post, opts)}<mo stretchy="true">}</mo></mrow>` }
    ];
  }

  // 5. Long Record { k₁ ≔ v₁, k₂ ≔ v₂, ... }
  if (node.kind === 'record' && node.fields.length >= 2 && uni.length > 32) {
    return node.fields.map((f, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === node.fields.length - 1;
      const open = isFirst ? '<mo stretchy="false">{</mo><mspace width="0.08em"/>' : '';
      const close = isLast ? '<mspace width="0.08em"/><mo stretchy="false">}</mo>' : '<mo rspace="0.16em">,</mo>';
      return {
        innerHtml: `<mrow>${open}<mi mathvariant="normal">${escapeHtml(f.key)}</mi><mo lspace="0.14em" rspace="0.14em">≔</mo>${astToMathMLInner(f.value, opts)}${close}</mrow>`
      };
    });
  }

  // 6. Long Tuple (a : T₁, b : T₂, ...)
  if (node.kind === 'tuple' && node.items.length >= 2 && uni.length > 32) {
    const openSym = escapeHtml(node.open ?? '(');
    const closeSym = escapeHtml(node.close ?? ')');
    return node.items.map((it, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === node.items.length - 1;
      const open = isFirst ? `<mo stretchy="false">${openSym}</mo>` : '';
      const close = isLast ? `<mo stretchy="false">${closeSym}</mo>` : '<mo rspace="0.16em">,</mo>';
      return {
        innerHtml: `<mrow>${open}${astToMathMLInner(it, opts)}${close}</mrow>`
      };
    });
  }

  // 7. Long type annotation: expr : typeExpr
  if (node.kind === 'type_annot' && uni.length > 34) {
    const leftSegs = flattenSoftBreakAst(node.expr, opts, depth + 1);
    const rightSegs = flattenSoftBreakAst(node.typeExpr, opts, depth + 1);
    if (rightSegs.length > 0 && !rightSegs[0].leadingOp) {
      rightSegs[0] = { ...rightSegs[0], leadingOp: ':' };
    }
    return [...leftSegs, ...rightSegs];
  }

  // 8. Long parenthesized/fenced expression: (inner...) -> wrap inner segments with outer fences
  if (node.kind === 'fence' && uni.length > 30) {
    const innerSegs = flattenSoftBreakAst(node.body, opts, depth + 1);
    if (innerSegs.length > 1) {
      if (node.open) {
        const first = innerSegs[0];
        const openMo = `<mo stretchy="false">${escapeHtml(node.open)}</mo>`;
        innerSegs[0] = { ...first, innerHtml: `<mrow>${openMo}${first.innerHtml}</mrow>` };
      }
      if (node.close) {
        const lastIdx = innerSegs.length - 1;
        const closeMo = `<mo stretchy="false">${escapeHtml(node.close)}</mo>`;
        innerSegs[lastIdx] = {
          ...innerSegs[lastIdx],
          innerHtml: `<mrow>${innerSegs[lastIdx].innerHtml}${closeMo}</mrow>`
        };
      }
      return innerSegs;
    }
  }

  // 9. Long function application: VNode.wellFormed (runActions initState trace) rootView
  if (node.kind === 'call' && uni.length > 28 && node.args.length >= 1) {
    if (node.style === 'paren') {
      const segs: MathFlowSegment[] = [];
      const fnHtml = astToMathMLInner(node.fn, opts);
      node.args.forEach((arg, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === node.args.length - 1;
        const argSegs = flattenSoftBreakAst(arg, opts, depth + 1);
        if (isFirst && argSegs.length > 0) {
          argSegs[0] = { ...argSegs[0], innerHtml: `<mrow>${fnHtml}<mo stretchy="false">(</mo>${argSegs[0].innerHtml}</mrow>` };
        }
        if (argSegs.length > 0) {
          const lastIdx = argSegs.length - 1;
          const suffix = isLast ? '<mo stretchy="false">)</mo>' : '<mo rspace="0.16em">,</mo>';
          argSegs[lastIdx] = { ...argSegs[lastIdx], innerHtml: `<mrow>${argSegs[lastIdx].innerHtml}${suffix}</mrow>` };
        }
        segs.push(...argSegs);
      });
      return segs;
    }

    const segs: MathFlowSegment[] = [{ innerHtml: astToMathMLInner(node.fn, opts) }];
    node.args.forEach((arg) => {
      segs.push(...flattenSoftBreakAst(arg, opts, depth + 1));
    });
    return segs;
  }

  // 10. Long flat token sequence
  if (node.kind === 'seq' && node.items.length >= 2 && uni.length > 26) {
    return node.items.flatMap((it) => flattenSoftBreakAst(it, opts, depth + 1));
  }

  return [
    {
      innerHtml: astToMathMLInner(node, opts),
      preferBlock: astHasDisplayConstruct(node)
    }
  ];
}

/**
 * Render a mathematical formula with semantic W3C MathML Core soft-wrapping at
 * logical connectives (∧, ∨, →, ⊢, ∀, ≔, record/tuple commas).
 *
 * On wide panes the formula flows on a single crisp line; inside narrow IDE docks
 * it wraps naturally across operator boundaries without forcing horizontal scrollbars.
 */
export function renderResponsiveMathHtml(
  input: string | MathAstNode,
  options: MathRenderOptions & { align?: 'start' | 'center' } = {}
): string {
  const ast = ensureAst(input);
  const display = options.display ?? 'inline';
  const alignCls = options.align === 'center' ? ' is-centered' : '';
  const blockCls = display === 'block' ? ' is-block' : '';
  const extraCls = options.className ? ` ${options.className}` : '';
  const tex = astToLatex(ast);
  const spoken = astToSpoken(ast).replace(/\s+/g, ' ').trim();
  const segments = flattenSoftBreakAst(ast, options, 0);

  if (segments.length <= 1) {
    return `<span class="leanui-math-flow${blockCls}${alignCls}${extraCls}" data-tex="${escapeHtml(tex)}">${renderMathML(ast, {
      ...options,
      display
    })}</span>`;
  }

  const segsHtml = segments
    .map((seg) => {
      const opHtml = seg.leadingOp
        ? `<mo${seg.leadingOpClass ? ` class="${seg.leadingOpClass}"` : ''} lspace="0.04em" rspace="0.22em">${escapeHtml(seg.leadingOp)}</mo>`
        : '';
      const segDisplay = display === 'block' && seg.preferBlock ? 'block' : 'inline';
      const segCls = segDisplay === 'block' ? 'leanui-math leanui-math-block math-seg-block' : 'leanui-math leanui-math-inline';
      const inner = opHtml ? `<mrow>${opHtml}${seg.innerHtml}</mrow>` : seg.innerHtml;
      return `<span class="math-seg"><math xmlns="http://www.w3.org/1998/Math/MathML" display="${segDisplay}" class="${segCls}" aria-hidden="true">${inner}</math></span>`;
    })
    .join('');

  return `<span class="leanui-math-flow is-wrappable${blockCls}${alignCls}${extraCls}" role="math" aria-label="${escapeHtml(spoken || tex)}" data-tex="${escapeHtml(tex)}">${segsHtml}</span>`;
}

/** Render a Lean 4 / LeanUI / LaTeX formula into canonical LaTeX source. */
export function renderLatex(input: string | MathAstNode): string {
  return astToLatex(ensureAst(input)).replace(/\s+/g, ' ').trim();
}

/** Render a Lean 4 / LeanUI / LaTeX formula into clean single-line Unicode math notation. */
export function renderUnicodeMath(input: string | MathAstNode): string {
  return astToUnicode(ensureAst(input)).replace(/\s+/g, ' ').trim();
}

/** Render accessible spoken English math for screen readers and tooltips. */
export function renderSpokenMath(input: string | MathAstNode): string {
  return astToSpoken(ensureAst(input)).replace(/\s+/g, ' ').trim();
}

/**
 * Render a Gentzen Natural Deduction inference-bar derivation tree as semantic HTML + MathML.
 *
 *      Premise₁     Premise₂
 *    ───────────────────────── [ruleName]
 *          Γ ⊢ Conclusion
 */
export function renderGentzenTreeHtml(node: GentzenNode): string {
  const hasPremises = node.premises.length > 0;
  const premisesHtml = hasPremises
    ? `<div class="gentzen-premises">${node.premises.map((p) => renderGentzenTreeHtml(p)).join('')}</div>`
    : '';
  const sequentText = node.context && node.context.length > 0
    ? `${node.context.join(', ')} ⊢ ${node.conclusion.replace(/^⊢\s*/, '')}`
    : node.conclusion;
  const conclusionMath = renderResponsiveMathHtml(sequentText, { display: 'inline', align: 'center' });
  const nodeAttr = node.nodeId ? ` data-proof-select="${escapeHtml(node.nodeId)}"` : '';
  const titleAttr = node.detail ? ` title="${escapeHtml(node.detail)}"` : '';
  return `
    <div class="gentzen-node ${hasPremises ? 'has-premises' : 'is-leaf'} status-${node.status}"${nodeAttr}${titleAttr}>
      ${node.label ? `<div class="gentzen-branch-lbl">${escapeHtml(node.label)}</div>` : ''}
      ${premisesHtml}
      <div class="gentzen-bar-row">
        <span class="gentzen-bar" aria-hidden="true"></span>
        <span class="gentzen-rule-tag">${escapeHtml(node.ruleName)}</span>
      </div>
      <div class="gentzen-conclusion">${conclusionMath}</div>
      ${node.detail ? `<div class="gentzen-err-detail">${escapeHtml(node.detail)}</div>` : ''}
    </div>
  `;
}

function renderStackedPremiseBranch(node: GentzenNode, depth: number): string {
  const nodeAttr = node.nodeId ? ` data-proof-select="${escapeHtml(node.nodeId)}"` : '';
  const titleAttr = node.detail ? ` title="${escapeHtml(node.detail)}"` : '';
  const statusTxt = node.status === 'err' ? '✗ Refuted' : node.status === 'proved' ? '✓ QED' : '✓ Ready';
  const hasCtx = Boolean(node.context && node.context.length > 0);
  const ctxHtml = hasCtx
    ? `<div class="sd-ctx-row"><span class="sd-ctx-tag">Given</span><div class="sd-ctx-math">${renderResponsiveMathHtml(node.context!.join(', '), { display: 'inline' })}</div></div>`
    : '';
  const cleanGoal = node.conclusion.trim().startsWith('⊢') || node.conclusion.trim().startsWith('⊨')
    ? node.conclusion
    : `⊢ ${node.conclusion}`;
  const subPremisesHtml = node.premises.length
    ? `<div class="sd-sub-branches" role="group">${node.premises.map((p) => renderStackedPremiseBranch(p, depth + 1)).join('')}</div>`
    : '';

  return `
    <div class="sd-branch status-${node.status} depth-${Math.min(depth, 3)}" role="treeitem"${nodeAttr}${titleAttr}>
      <div class="sd-branch-top">
        <span class="sd-branch-title">${escapeHtml(node.label || 'Subgoal')}</span>
        <span class="sd-status-pill status-${node.status}">${statusTxt}</span>
      </div>
      ${subPremisesHtml}
      ${ctxHtml}
      <div class="sd-goal-row">${renderResponsiveMathHtml(cleanGoal, { display: 'inline' })}</div>
      <div class="sd-branch-foot">
        <span class="sd-rule-tag">${escapeHtml(node.ruleName)}</span>
      </div>
      ${node.detail ? `<div class="sd-err-detail">${escapeHtml(node.detail)}</div>` : ''}
    </div>
  `;
}

/**
 * Render a vertical-first Stacked Natural Deduction derivation ideal for narrow
 * IDE dock panes and wide proof sheets alike — zero horizontal overflow, with
 * every premise branch stacked cleanly above the full-width Gentzen inference bar.
 */
export function renderStackedDeductionHtml(node: GentzenNode): string {
  const hasPremises = node.premises.length > 0;
  const premisesHtml = hasPremises
    ? `<div class="sd-premises" role="group" aria-label="Proof premises (${node.premises.length})">
        ${node.premises.map((p) => renderStackedPremiseBranch(p, 1)).join('')}
      </div>`
    : '';
  const hasCtx = Boolean(node.context && node.context.length > 0);
  const ctxHtml = hasCtx
    ? `<div class="sd-ctx-row"><span class="sd-ctx-tag">Context</span><div class="sd-ctx-math">${renderResponsiveMathHtml(node.context!.join(', '), { display: 'inline' })}</div></div>`
    : '';
  const cleanConc = node.conclusion.trim().startsWith('⊢') || node.conclusion.trim().startsWith('⊨')
    ? node.conclusion
    : `⊢ ${node.conclusion}`;
  const statusTxt = node.status === 'err' ? '✗ Refuted' : node.status === 'proved' ? '∎ Lean 4 QED' : '✓ Ready';

  return `
    <div class="stacked-deduction status-${node.status}" role="tree" aria-label="Natural deduction derivation">
      ${node.label ? `<div class="sd-root-lbl">${escapeHtml(node.label)}</div>` : ''}
      ${premisesHtml}
      <div class="sd-infer-divider">
        <span class="sd-infer-bar" aria-hidden="true"></span>
        <span class="sd-rule-tag root">${escapeHtml(node.ruleName)}</span>
      </div>
      <div class="sd-conclusion-box status-${node.status}">
        <div class="sd-conclusion-head">
          <span class="sd-conc-kicker">Conclusion</span>
          <span class="sd-status-pill status-${node.status}">${statusTxt}</span>
        </div>
        ${ctxHtml}
        <div class="sd-conclusion-math">${renderResponsiveMathHtml(cleanConc, { display: 'inline' })}</div>
        ${node.detail ? `<div class="sd-err-detail">${escapeHtml(node.detail)}</div>` : ''}
      </div>
    </div>
  `;
}

/**
 * Render a classic Fitch-style structured proof box with vertical scope lines,
 * assumption bars, numbered derivation lines, typeset MathML, and justifications.
 */
export function renderFitchProofHtml(fitch: FitchProofModel): string {
  const rowsHtml = fitch.lines
    .map((ln) => {
      const bars = Array.from({ length: Math.max(1, ln.depth) })
        .map((_, idx) => `<span class="fitch-bar${idx === ln.depth - 1 && ln.isAssumption ? ' assume-edge' : ''}" aria-hidden="true"></span>`)
        .join('');
      const refsTxt = ln.refs && ln.refs.length > 0 ? ` (${ln.refs.join(', ')})` : '';
      return `
        <div class="fitch-row${ln.isAssumption ? ' is-assumption' : ''} status-${ln.status ?? fitch.status}">
          <span class="fitch-num">${ln.lineNo}.</span>
          <div class="fitch-scope">${bars}<div class="fitch-formula${ln.isAssumption ? ' fitch-assume-underline' : ''}">${renderResponsiveMathHtml(ln.formula, { display: 'inline' })}</div></div>
          <span class="fitch-just">${escapeHtml(ln.justification)}${escapeHtml(refsTxt)}</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="fitch-proof status-${fitch.status}" role="group" aria-label="Fitch proof for ${escapeHtml(fitch.theoremName)}">
      <div class="fitch-header">
        <span class="fitch-thm-title">${escapeHtml(fitch.theoremName)}</span>
        <span class="fitch-stmt">${renderResponsiveMathHtml(fitch.statement, { display: 'inline' })}</span>
      </div>
      <div class="fitch-body">${rowsHtml}</div>
      <div class="fitch-qed-foot">${fitch.status === 'err' ? '✗ Refuted' : '∎ Q.E.D.'}</div>
    </div>
  `;
}

/**
 * Build a complete mathematical Proof Sheet model from any LeanUI SpecGraph.
 */
export function buildMathProofSheet(
  graph: SpecGraph,
  options?: { kernelVerified?: boolean; errorNodeIds?: Set<string>; errorCodes?: Set<string> }
): MathProofSheetModel {
  const states = getNodesByKind(graph.nodes, 'state');
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const proofRules = getNodesByKind(graph.nodes, 'proof_rule');
  const leanDefs = getNodesByKind(graph.nodes, 'lean_def');
  const leanTheorems = getNodesByKind(graph.nodes, 'lean_theorem');
  const kernelVerified = Boolean(options?.kernelVerified);
  const errorNodeIds = options?.errorNodeIds ?? new Set<string>();
  const errorCodes = options?.errorCodes ?? new Set<string>();
  const hasErrPrefix = (prefixes: string[]) =>
    Array.from(errorCodes).some((c) => prefixes.some((p) => c.startsWith(p)));

  const invExpr = invariants.length ? invariants.map((i) => i.expr).join(' ∧ ') : 'True';
  const initRecord = states.length
    ? `{ ${states.slice(0, 6).map((s) => `${s.name} := ${s.initValue}`).join(', ')} }`
    : '{}';

  const theorems: ProofSheetTheorem[] = [];

  // 1. init_preserves_inv
  const initOk = !hasErrPrefix(['PROOF001', 'INIT']);
  const initStatus = !initOk ? 'err' : kernelVerified ? 'proved' : 'ok';
  const initPremises: GentzenNode[] = invariants.length
    ? invariants.map((inv) => ({
        label: inv.name,
        ruleName: 'simp; ω',
        conclusion: `⊢ ${inv.expr}`,
        premises: [],
        status: errorNodeIds.has(inv.id) ? 'err' : initStatus,
        nodeId: inv.id
      }))
    : [{ label: 'Trivial', ruleName: '⊤-I', conclusion: '⊢ True', premises: [], status: initStatus }];

  theorems.push({
    name: 'init_preserves_inv',
    kind: 'Theorem',
    scope: 'Induction Base Case · Initial State Safety',
    formula: `Invariant initState`,
    hypotheses: [{ name: 's₀', type: `ViewModel ≔ ${initRecord}` }],
    tacticSummary: 'unfold Invariant initState; simp; omega',
    status: initStatus,
    gentzen: {
      ruleName: invariants.length > 1 ? '∧-Intro' : 'Unfold s₀',
      conclusion: `⊢ Invariant initState`,
      premises: initPremises,
      status: initStatus
    },
    fitch: {
      theoremName: 'init_preserves_inv',
      statement: `Invariant initState`,
      status: initStatus,
      lines: [
        { lineNo: 1, depth: 1, isAssumption: true, formula: `s_0 := ${initRecord}`, justification: 'Def. initState', status: initStatus },
        ...invariants.map((inv, idx): FitchLine => ({
          lineNo: idx + 2,
          depth: 1,
          formula: inv.expr,
          justification: 'Eval / ω',
          refs: [1],
          status: errorNodeIds.has(inv.id) ? 'err' : initStatus
        })),
        {
          lineNo: invariants.length + 2,
          depth: 1,
          formula: `Invariant initState`,
          justification: invariants.length > 1 ? '∧-Intro' : 'Def. Invariant',
          refs: invariants.length ? invariants.map((_, idx) => idx + 2) : [1],
          status: initStatus
        }
      ]
    },
    proseSteps: [
      `Evaluate the initial state s₀ ≔ ${initRecord}.`,
      invariants.length
        ? `Check each invariant conjunct (${invariants.map((i) => i.expr).join(', ')}) by arithmetic decision procedure (ω / decide).`
        : 'Since no invariants are restricted, Invariant(s₀) holds trivially (⊤).',
      `Therefore Invariant(initState) holds before any user event.`
    ]
  });

  // 2. step_preserves_inv
  const stepOk = !hasErrPrefix(['PROOF002', 'PROOF003', 'EXPR']);
  const stepStatus = !stepOk ? 'err' : kernelVerified ? 'proved' : 'ok';
  const actList = actions.length
    ? actions.map((a) => ({ name: `.${toPascalCase(a.name)}`, expr: a.expr || 's', id: a.id }))
    : [{ name: '.noop', expr: 's', id: '' }];

  const stepPremises: GentzenNode[] = actList.map((a) => {
    const aStatus = a.id && errorNodeIds.has(a.id) ? 'err' : stepStatus;
    return {
      label: `case ${a.name}`,
      ruleName: 'simp; ω',
      context: [`I(s)`],
      conclusion: `⊢ Invariant (update s ${a.name})`,
      premises: [],
      status: aStatus,
      nodeId: a.id || undefined
    };
  });

  const stepFitchLines: FitchLine[] = [
    { lineNo: 1, depth: 1, isAssumption: true, formula: `s : ViewModel`, justification: '∀-Intro', status: stepStatus },
    { lineNo: 2, depth: 1, isAssumption: true, formula: `a : Action`, justification: '∀-Intro', status: stepStatus },
    { lineNo: 3, depth: 1, isAssumption: true, formula: `Invariant s`, justification: '→-Intro (hInv)', status: stepStatus }
  ];
  let lineNo = 4;
  const caseEndLines: number[] = [];
  actList.forEach((a) => {
    const aStatus = a.id && errorNodeIds.has(a.id) ? 'err' : stepStatus;
    const assumeLn = lineNo++;
    stepFitchLines.push({
      lineNo: assumeLn,
      depth: 2,
      isAssumption: true,
      formula: `a = ${a.name}`,
      justification: 'Case Split',
      status: aStatus
    });
    const resLn = lineNo++;
    stepFitchLines.push({
      lineNo: resLn,
      depth: 2,
      formula: `Invariant (update s ${a.name})`,
      justification: 'simp [update]; ω',
      refs: [3, assumeLn],
      status: aStatus
    });
    caseEndLines.push(resLn);
  });
  stepFitchLines.push({
    lineNo: lineNo++,
    depth: 1,
    formula: `∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)`,
    justification: 'Cases + ∀-I + →-I',
    refs: caseEndLines,
    status: stepStatus
  });

  theorems.push({
    name: 'step_preserves_inv',
    kind: 'Theorem',
    scope: 'Inductive Step · Exhaustive Action Preservation',
    formula: `∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)`,
    hypotheses: [
      { name: 's', type: 'ViewModel' },
      { name: 'a', type: 'Action' },
      { name: 'hInv', type: `Invariant s  (${invExpr})` }
    ],
    tacticSummary: `intro s a hInv; cases a <;> simp [update, Invariant]; omega`,
    status: stepStatus,
    gentzen: {
      ruleName: '∀-I, →-I, Cases(a)',
      conclusion: `⊢ ∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)`,
      premises: stepPremises,
      status: stepStatus
    },
    fitch: {
      theoremName: 'step_preserves_inv',
      statement: `∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)`,
      status: stepStatus,
      lines: stepFitchLines
    },
    proseSteps: [
      `Assume arbitrary state s ∈ ViewModel, action a ∈ Action, and hypothesis hInv : ${invExpr}.`,
      `Perform exhaustive case analysis over all ${actList.length} action constructor(s): ${actList.map((a) => a.name).join(', ')}.`,
      `In each case, unfold update(s, a) and discharge the arithmetic/logical inequalities using ω / decide.`
    ]
  });

  // 3. reachable_preserves_inv
  const reachOk = !hasErrPrefix(['PROOF']);
  const reachStatus = !reachOk ? 'err' : kernelVerified ? 'proved' : 'ok';
  theorems.push({
    name: 'uiSpec.reachable_preserves_inv',
    kind: 'Corollary',
    scope: 'Universal Trace Safety (Structural Induction on List Action)',
    formula: `∀ (trace : List Action), Invariant (runActions initState trace)`,
    hypotheses: [
      { name: 'init_preserves_inv', type: 'Invariant initState' },
      { name: 'step_preserves_inv', type: '∀ s a, Invariant s → Invariant (update s a)' }
    ],
    tacticSummary: 'induction trace with | nil => exact init_preserves_inv | cons a rest ih => exact step_preserves_inv _ a ih',
    status: reachStatus,
    gentzen: {
      ruleName: 'List-Ind',
      conclusion: `⊢ ∀ (trace : List Action), Invariant (runActions initState trace)`,
      premises: [
        {
          label: 'Base: trace = []',
          ruleName: 'init_preserves_inv',
          conclusion: `⊢ Invariant initState`,
          premises: [],
          status: initStatus
        },
        {
          label: 'Step: trace = a :: rest',
          ruleName: 'step_preserves_inv',
          context: ['ih : Invariant s_n'],
          conclusion: `⊢ Invariant (update s_n a)`,
          premises: [],
          status: stepStatus
        }
      ],
      status: reachStatus
    },
    fitch: {
      theoremName: 'uiSpec.reachable_preserves_inv',
      statement: `∀ (trace : List Action), Invariant (runActions initState trace)`,
      status: reachStatus,
      lines: [
        { lineNo: 1, depth: 1, formula: `Invariant initState`, justification: 'Thm init_preserves_inv', status: initStatus },
        { lineNo: 2, depth: 2, isAssumption: true, formula: `Invariant (runActions initState rest)`, justification: 'Ind. Hyp. (ih)', status: reachStatus },
        { lineNo: 3, depth: 2, formula: `Invariant (update (runActions initState rest) a)`, justification: 'Thm step_preserves_inv', refs: [2], status: stepStatus },
        { lineNo: 4, depth: 1, formula: `∀ (trace : List Action), Invariant (runActions initState trace)`, justification: 'List Induction', refs: [1, 3], status: reachStatus }
      ]
    },
    proseSteps: [
      `Proceed by structural induction on the finite interaction trace τ ∈ List Action.`,
      `Base case (τ = []): runActions(initState, []) = initState, which satisfies Invariant by init_preserves_inv.`,
      `Inductive step (τ = a :: rest): by induction hypothesis I(sₙ) holds, and step_preserves_inv yields I(update(sₙ, a)).`
    ]
  });

  // 4. User Lean 4 Theorems
  leanTheorems.forEach((thm) => {
    const thmName = sanitizeIdent(thm.name, 'user_theorem');
    const ok = !errorNodeIds.has(thm.id);
    const st: 'proved' | 'ok' | 'err' = !ok ? 'err' : kernelVerified ? 'proved' : 'ok';
    const fullFormula = thm.params ? `∀ ${thm.params}, ${thm.statement || 'True'}` : (thm.statement || 'True');
    const tacLines = (thm.tactics || 'omega')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('--'));

    const fitchLines: FitchLine[] = [
      ...(thm.params
        ? [{ lineNo: 1, depth: 1, isAssumption: true, formula: thm.params, justification: 'Parameters', status: st }]
        : []),
      ...tacLines.map((tac, idx): FitchLine => ({
        lineNo: (thm.params ? 2 : 1) + idx,
        depth: 1,
        formula: idx === tacLines.length - 1 ? (thm.statement || 'True') : `⊢ ${thm.statement || 'True'}`,
        justification: `by ${tac}`,
        status: st
      }))
    ];

    theorems.push({
      name: thmName,
      kind: thm.declKind === 'lemma' ? 'Lemma' : 'Theorem',
      scope: thm.description || `User Lean 4 ${thm.declKind} (${thm.proofMode})`,
      formula: fullFormula,
      hypotheses: thm.params ? [{ name: 'params', type: thm.params }] : [],
      tacticSummary: tacLines.join('; ') || 'rfl',
      status: st,
      gentzen: {
        ruleName: tacLines[tacLines.length - 1] || 'Lean 4',
        conclusion: `⊢ ${fullFormula}`,
        premises: tacLines.slice(0, -1).map((tac, i) => ({
          label: `Step ${i + 1}`,
          ruleName: tac,
          conclusion: `⊢ ${thm.statement || 'True'}`,
          premises: [],
          status: st,
          nodeId: thm.id
        })),
        status: st,
        nodeId: thm.id
      },
      fitch: {
        theoremName: thmName,
        statement: fullFormula,
        status: st,
        lines: fitchLines
      },
      proseSteps: [
        thm.description || `Prove ${thmName}: ${fullFormula}.`,
        `Discharged via Lean 4 ${thm.proofMode} proof: ${tacLines.join(' ; ') || 'rfl'}.`
      ],
      nodeId: thm.id
    });
  });

  // 5. User Proof Rules (Hoare Triples / ViewConstraints / Reachability)
  proofRules.forEach((rule) => {
    const thmName = `rule_${sanitizeIdent(rule.name, 'userRule')}`;
    const ok = !errorNodeIds.has(rule.id);
    const st: 'proved' | 'ok' | 'err' = !ok ? 'err' : kernelVerified ? 'proved' : 'ok';
    const pre = rule.preconditionExpr || 'True';
    const post = rule.expr || 'True';
    const formula =
      rule.ruleKind === 'transition'
        ? `{ ${pre} } .${rule.targetActionName || 'Action'} { ${post} }`
        : `∀ s, Invariant s → ${pre} → ${post}`;

    theorems.push({
      name: thmName,
      kind: rule.ruleKind === 'transition' ? 'Hoare Triple' : 'Proposition',
      scope: rule.description || `User ${rule.ruleKind} proof rule`,
      formula,
      hypotheses: [
        { name: 'hInv', type: `Invariant s` },
        { name: 'hPre', type: pre }
      ],
      tacticSummary: 'intro s hInv hPre; simp [Invariant, update]; omega',
      status: st,
      gentzen: {
        ruleName: rule.ruleKind === 'transition' ? 'Hoare-Step' : '→-Intro; ω',
        conclusion: `⊢ ${formula}`,
        premises: [
          {
            label: 'Under Invariant & Precondition',
            ruleName: 'simp; ω',
            context: ['Invariant s', pre],
            conclusion: `⊢ ${post}`,
            premises: [],
            status: st,
            nodeId: rule.id
          }
        ],
        status: st,
        nodeId: rule.id
      },
      fitch: {
        theoremName: thmName,
        statement: formula,
        status: st,
        lines: [
          { lineNo: 1, depth: 1, isAssumption: true, formula: `Invariant s`, justification: 'Assume Inv', status: st },
          { lineNo: 2, depth: 1, isAssumption: true, formula: pre, justification: 'Precondition', status: st },
          { lineNo: 3, depth: 1, formula: post, justification: 'simp; ω', refs: [1, 2], status: st },
          { lineNo: 4, depth: 1, formula, justification: rule.ruleKind === 'transition' ? 'Hoare-Intro' : '→-Intro', refs: [1, 2, 3], status: st }
        ]
      },
      proseSteps: [
        `Assume Invariant(s) and precondition ${pre}.`,
        rule.ruleKind === 'transition'
          ? `Apply action .${rule.targetActionName || 'Action'} and verify postcondition ${post}.`
          : `Deduce ${post} directly via simplification and arithmetic solving.`
      ],
      nodeId: rule.id
    });
  });

  return {
    title: graph.title || 'LeanUISpec',
    stateFields: states.map((s) => ({ name: s.name, type: s.leanType, initValue: String(s.initValue) })),
    actions: actions.map((a) => ({ name: `.${toPascalCase(a.name)}`, transition: a.expr || 's' })),
    invariants: invariants.map((i) => ({ name: i.name, expr: i.expr })),
    leanDefs: leanDefs.map((d) => ({
      name: d.name,
      params: d.params || '',
      returnType: d.returnType || 'Nat',
      body: d.body || '0'
    })),
    theorems,
    kernelVerified
  };
}

/** Export a complete MathProofSheetModel as a publication-ready LaTeX (.tex) document. */
export function exportProofSheetLatex(sheet: MathProofSheetModel): string {
  const safeTitle = sheet.title.replace(/[_&#%$]/g, '\\$&');
  const lines: string[] = [
    `% Generated by LeanUI Mathematical Proof Workbench`,
    `\\documentclass[11pt,a4paper]{article}`,
    `\\usepackage{amsmath,amssymb,amsthm,mathtools}`,
    `\\usepackage{bussproofs}`,
    `\\newtheorem{theorem}{Theorem}`,
    `\\newtheorem{lemma}[theorem]{Lemma}`,
    `\\newtheorem{corollary}[theorem]{Corollary}`,
    `\\newtheorem{proposition}[theorem]{Proposition}`,
    `\\title{Formal Specification \\& Machine-Checked Proofs: ${safeTitle}}`,
    `\\author{LeanUI + Lean 4 Kernel}`,
    `\\begin{document}`,
    `\\maketitle`,
    ``,
    `\\section{Formal State-Transition Model}`,
    `\\begin{align*}`
  ];

  if (sheet.stateFields.length > 0) {
    const fieldsTex = sheet.stateFields
      .map((f) => `${renderLatex(f.name)} : ${renderLatex(f.type)}`)
      .join(',\\; ');
    lines.push(`  \\mathcal{S} &\\coloneqq \\langle ${fieldsTex} \\rangle \\\\`);
    const initTex = sheet.stateFields
      .map((f) => `${renderLatex(f.name)} = ${renderLatex(f.initValue)}`)
      .join(',\\; ');
    lines.push(`  s_0 &\\coloneqq \\{\\, ${initTex} \\,\\} \\\\`);
  }
  if (sheet.invariants.length > 0) {
    const invTex = sheet.invariants.map((i) => renderLatex(i.expr)).join(' \\land ');
    lines.push(`  \\mathrm{Invariant}(s) &\\coloneqq ${invTex}`);
  } else {
    lines.push(`  \\mathrm{Invariant}(s) &\\coloneqq \\top`);
  }
  lines.push(`\\end{align*}`, ``);

  if (sheet.leanDefs.length > 0) {
    lines.push(`\\section{Verified Mathematical Definitions}`);
    sheet.leanDefs.forEach((d) => {
      lines.push(`\\begin{equation*}`);
      lines.push(`  \\mathrm{${d.name.replace(/_/g, '\\_')}}(${renderLatex(d.params)}) : ${renderLatex(d.returnType)} \\coloneqq ${renderLatex(d.body)}`);
      lines.push(`\\end{equation*}`);
    });
    lines.push(``);
  }

  lines.push(`\\section{Machine-Checked Theorems \\& Derivations}`);
  sheet.theorems.forEach((thm) => {
    const env =
      thm.kind === 'Lemma'
        ? 'lemma'
        : thm.kind === 'Corollary'
          ? 'corollary'
          : thm.kind === 'Proposition'
            ? 'proposition'
            : 'theorem';
    lines.push(`\\begin{${env}}[\\texttt{${thm.name.replace(/_/g, '\\_')}} — ${thm.scope.replace(/[_&#%$]/g, '\\$&')}]`);
    lines.push(`  \\[${renderLatex(thm.formula)}\\]`);
    lines.push(`\\end{${env}}`);
    lines.push(`\\begin{proof}`);
    thm.proseSteps.forEach((p) => lines.push(`  ${p.replace(/[_&#%$]/g, '\\$&')}`));
    lines.push(`  \\emph{Lean 4 tactic script:} \\texttt{${thm.tacticSummary.replace(/[_&#%$]/g, '\\$&')}}`);
    lines.push(`\\end{proof}`, ``);
  });

  lines.push(`\\end{document}`, ``);
  return lines.join('\n');
}

/** Export a complete standalone HTML + Native MathML Proof Paper ready to view or print/PDF. */
export function exportProofSheetHtml(sheet: MathProofSheetModel): string {
  const thmCards = sheet.theorems
    .map(
      (thm) => `
    <article class="paper-thm">
      <h3><span class="thm-kind">${escapeHtml(thm.kind)}</span> <code>${escapeHtml(thm.name)}</code> <span class="thm-scope">— ${escapeHtml(thm.scope)}</span></h3>
      <div class="paper-eq">${renderMathML(thm.formula, { display: 'block' })}</div>
      <div class="paper-gentzen">${renderGentzenTreeHtml(thm.gentzen)}</div>
      <p class="paper-prose">${thm.proseSteps.map((s) => escapeHtml(s)).join(' ')} <span class="paper-qed">∎</span></p>
    </article>`
    )
    .join('\n');

  const invExpr = sheet.invariants.length ? sheet.invariants.map((i) => i.expr).join(' ∧ ') : 'True';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Formal Proof Paper — ${escapeHtml(sheet.title)}</title>
  <style>
    body { font-family: 'STIX Two Text', 'Cambria', Georgia, serif; max-width: 880px; margin: 36px auto; padding: 0 24px; color: #18181b; line-height: 1.65; }
    math { font-family: 'STIX Two Math', 'Cambria Math', 'Latin Modern Math', serif; font-size: 1.06em; }
    h1 { font-size: 1.8rem; border-bottom: 2px solid #27272a; padding-bottom: 10px; }
    h2 { font-size: 1.25rem; margin-top: 28px; color: #27272a; }
    .meta { color: #52525b; font-size: 0.9rem; margin-bottom: 24px; }
    .paper-thm { border: 1px solid #d4d4d8; border-left: 4px solid #059669; border-radius: 6px; padding: 14px 18px; margin: 16px 0; background: #fafafa; }
    .paper-thm h3 { margin: 0 0 8px; font-size: 1.05rem; }
    .thm-kind { color: #059669; font-weight: 700; }
    .thm-scope { color: #71717a; font-weight: 400; font-size: 0.9rem; }
    .paper-eq { padding: 10px 14px; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 4px; overflow-x: auto; margin: 8px 0; }
    .paper-gentzen { overflow-x: auto; padding: 10px 0; }
    .leanui-math-flow { display: inline-flex; flex-wrap: wrap; align-items: baseline; column-gap: 0.34em; row-gap: 0.2em; max-width: 100%; }
    .leanui-math-flow.is-centered { justify-content: center; }
    .math-seg { display: inline-flex; align-items: baseline; max-width: 100%; }
    .gentzen-node { display: inline-flex; flex-direction: column; align-items: center; margin: 4px 6px; max-width: 100%; }
    .gentzen-premises { display: flex; align-items: flex-end; justify-content: center; flex-wrap: wrap; gap: 12px 18px; margin-bottom: 4px; max-width: 100%; }
    .gentzen-bar-row { display: flex; align-items: center; width: 100%; gap: 6px; }
    .gentzen-bar { flex: 1; height: 1.5px; background: #18181b; min-width: 48px; }
    .gentzen-rule-tag { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 0.72rem; color: #52525b; }
    .gentzen-branch-lbl { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 0.72rem; color: #059669; font-weight: 600; margin-bottom: 2px; }
    .paper-prose { margin: 8px 0 0; font-size: 0.95rem; color: #3f3f46; }
    .paper-qed { float: right; font-weight: 700; color: #059669; }
  </style>
</head>
<body>
  <h1>Formal Mathematical Proof Sheet: ${escapeHtml(sheet.title)}</h1>
  <div class="meta">Generated by LeanUI Mathematical Proof Workbench · ${sheet.theorems.length} theorem(s) · ${sheet.kernelVerified ? '✓ Lean 4 Kernel Verified (0 sorry)' : 'Static Verified'}</div>
  <h2>1. State Space &amp; Invariant</h2>
  <div class="paper-eq">${renderMathML(`Invariant s := ${invExpr}`, { display: 'block' })}</div>
  <h2>2. Machine-Checked Theorems &amp; Gentzen Derivations</h2>
  ${thmCards}
</body>
</html>`;
}
