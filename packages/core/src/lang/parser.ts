/**
 * LeanUI Graph Language (`.lui`) Resilient Recursive-Descent Parser.
 *
 * Parses:
 * - `graph <Title> { ... }` (and tolerates top-level declarations without `graph` wrapper)
 * - First-class ViewModel shorthands (`state`, `computed`, `predicate`, `action`, `invariant`, `proof_rule`)
 * - First-class Lean 4 Proof blocks (`lean_type`, `lean_def`, `lean_theorem`)
 * - First-class Declarative UI (`view <kind> <Name> { ... }`) & Tier-0 Atomics (`atomic <kind> <Name> { ... }`)
 * - Universal `node <any_of_246_kinds> <Name> { ... }`
 * - Typed Wires (`wire <from>.<port> -> <to>.<port> @id(...)`)
 * - Trailing annotations (`@id(...)`, `@(x, y)`, `@size(w, h)`, `@cat(...)`)
 * - Full JSON-compatible property values (strings, numbers, booleans, null, arrays, nested objects)
 * - Error recovery so live LSP editing never crashes on incomplete buffers!
 */
import {
  makeSpan,
  type LuiAnnotationAst,
  type LuiDeclForm,
  type LuiDiagnostic,
  type LuiNodeDeclAst,
  type LuiProgramAst,
  type LuiPropAst,
  type LuiSpan,
  type LuiToken,
  type LuiValueAst,
  type LuiWireDeclAst
} from './ast.js';
import { tokenizeLui } from './lexer.js';

const DECL_START_KEYWORDS = new Set<string>([
  'state',
  'computed',
  'predicate',
  'action',
  'invariant',
  'proof_rule',
  'lean_type',
  'lean_def',
  'lean_theorem',
  'view',
  'atomic',
  'node',
  'wire',
  'meta'
]);

export function parseLui(source: string): LuiProgramAst {
  const lex = tokenizeLui(source);
  const tokens = lex.tokens;
  const diagnostics: LuiDiagnostic[] = [...lex.diagnostics];
  let idx = 0;

  const peek = (offset = 0): LuiToken => tokens[Math.min(idx + offset, tokens.length - 1)];
  const advance = (): LuiToken => {
    const t = peek();
    if (idx < tokens.length - 1) idx++;
    return t;
  };
  const atEof = () => peek().kind === 'eof';

  const errorAt = (span: LuiSpan, message: string) => {
    diagnostics.push({ code: 'LUI002', severity: 'error', message, span });
  };

  const expectIdentOrString = (what: string): { value: string; span: LuiSpan } => {
    const t = peek();
    if (t.kind === 'ident' || t.kind === 'string' || t.kind === 'keyword' || t.kind === 'boolean' || t.kind === 'null') {
      advance();
      return { value: t.value, span: t.span };
    }
    errorAt(t.span, `Expected ${what}, got '${t.raw || 'EOF'}'`);
    return { value: '', span: t.span };
  };

  const parseValue = (): LuiValueAst => {
    const t = peek();
    if (t.kind === 'string') {
      advance();
      return { kind: 'string', value: t.value, span: t.span };
    }
    if (t.kind === 'number') {
      advance();
      return { kind: 'number', value: Number(t.value), span: t.span };
    }
    if (t.kind === 'boolean') {
      advance();
      return { kind: 'boolean', value: t.value === 'true', span: t.span };
    }
    if (t.kind === 'null') {
      advance();
      return { kind: 'null', value: null, span: t.span };
    }
    if (t.kind === 'ident' || t.kind === 'keyword') {
      advance();
      return { kind: 'ident', value: t.value, span: t.span };
    }
    if (t.kind === 'lbracket') {
      const open = advance();
      const items: LuiValueAst[] = [];
      while (!atEof() && peek().kind !== 'rbracket') {
        items.push(parseValue());
        if (peek().kind === 'comma') advance();
        else if (peek().kind !== 'rbracket') {
          // Allow newline-separated array entries gracefully
          if (peek().span.start.line === (items[items.length - 1]?.span.end.line ?? open.span.end.line)) {
            errorAt(peek().span, `Expected ',' or ']' in array literal`);
            advance();
          }
        }
      }
      const close = peek().kind === 'rbracket' ? advance() : peek();
      if (close.kind !== 'rbracket') errorAt(close.span, `Expected ']' to close array`);
      return { kind: 'array', items, span: makeSpan(open.span.start, close.span.end) };
    }
    if (t.kind === 'lbrace') {
      const open = advance();
      const entries: Array<{ key: string; keySpan: LuiSpan; value: LuiValueAst; span: LuiSpan }> = [];
      while (!atEof() && peek().kind !== 'rbrace') {
        const k = expectIdentOrString('object key');
        if (!k.value) {
          advance();
          continue;
        }
        if (peek().kind === 'colon' || peek().kind === 'assign') {
          advance();
        } else {
          errorAt(peek().span, `Expected ':' after key '${k.value}'`);
        }
        const v = parseValue();
        entries.push({ key: k.value, keySpan: k.span, value: v, span: makeSpan(k.span.start, v.span.end) });
        if (peek().kind === 'comma') advance();
      }
      const close = peek().kind === 'rbrace' ? advance() : peek();
      if (close.kind !== 'rbrace') errorAt(close.span, `Expected '}' to close object`);
      return { kind: 'object', entries, span: makeSpan(open.span.start, close.span.end) };
    }

    errorAt(t.span, `Unexpected token '${t.raw || 'EOF'}' where value was expected`);
    advance();
    return { kind: 'null', value: null, span: t.span };
  };

  const parseAnnotations = (): LuiAnnotationAst[] => {
    const anns: LuiAnnotationAst[] = [];
    while (!atEof() && peek().kind === 'decorator') {
      const dec = advance();
      const args: LuiValueAst[] = [];
      let endPos = dec.span.end;
      if (peek().kind === 'lparen') {
        advance();
        while (!atEof() && peek().kind !== 'rparen') {
          args.push(parseValue());
          if (peek().kind === 'comma') advance();
          else break;
        }
        if (peek().kind === 'rparen') {
          endPos = advance().span.end;
        } else {
          errorAt(peek().span, `Expected ')' to close '@${dec.value}' annotation`);
        }
      }
      anns.push({
        name: dec.value,
        args,
        span: makeSpan(dec.span.start, endPos)
      });
    }
    return anns;
  };

  const parsePropBlock = (): { props: LuiPropAst[]; endSpan: LuiSpan } => {
    const open = advance(); // '{'
    const props: LuiPropAst[] = [];
    while (!atEof() && peek().kind !== 'rbrace') {
      if (peek().kind === 'comma') {
        advance();
        continue;
      }
      const k = expectIdentOrString('property name');
      if (!k.value) {
        // Recover to next line or '}'
        const errLine = peek().span.start.line;
        while (!atEof() && peek().kind !== 'rbrace' && peek().span.start.line === errLine) advance();
        continue;
      }
      if (peek().kind === 'colon' || peek().kind === 'assign') {
        advance();
      } else {
        errorAt(peek().span, `Expected ':' after property '${k.value}'`);
      }
      const v = parseValue();
      props.push({
        key: k.value,
        keySpan: k.span,
        value: v,
        span: makeSpan(k.span.start, v.span.end)
      });
      if (peek().kind === 'comma') advance();
    }
    const close = peek().kind === 'rbrace' ? advance() : peek();
    if (close.kind !== 'rbrace') errorAt(close.span, `Expected '}' to close property block`);
    return { props, endSpan: makeSpan(open.span.start, close.span.end) };
  };

  /**
   * Captures a free-form inline expression after `=` up to the end of the current line,
   * `@` annotation, or `{` block start (so `computed dbl : Nat = count * 2 @id(c1)` parses effortlessly!).
   */
  const parseShorthandRhs = (assignTok: LuiToken): { rawExpr: string; value?: LuiValueAst; endPos: LuiSpan['end'] } => {
    const rhsLine = assignTok.span.end.line;
    const first = peek();
    // If single quoted string literal on RHS, also return parsed string value
    if (
      first.kind === 'string' &&
      (peek(1).span.start.line > rhsLine || peek(1).kind === 'decorator' || peek(1).kind === 'lbrace' || peek(1).kind === 'rbrace' || peek(1).kind === 'eof')
    ) {
      advance();
      return {
        rawExpr: first.value,
        value: { kind: 'string', value: first.value, span: first.span },
        endPos: first.span.end
      };
    }

    const startOffset = first.span.start.offset;
    let lastTok: LuiToken = assignTok;
    while (!atEof()) {
      const t = peek();
      if (t.span.start.line > rhsLine) break;
      if (t.kind === 'decorator' || t.kind === 'lbrace' || t.kind === 'rbrace') break;
      lastTok = advance();
    }
    const rawExpr =
      lastTok === assignTok ? '' : source.slice(startOffset, lastTok.span.end.offset).trim();
    return { rawExpr, endPos: lastTok.span.end };
  };

  const parseNodeDecl = (declTok: LuiToken): LuiNodeDeclAst => {
    const form = declTok.value as LuiDeclForm;
    let nodeKind = form as string;
    let nodeKindSpan = declTok.span;

    if (form === 'view' || form === 'atomic' || form === 'node') {
      const k = expectIdentOrString('node kind');
      nodeKind = k.value || 'text';
      nodeKindSpan = k.span;
    }

    const nameTok = expectIdentOrString('node name');
    let endPos = nameTok.span.end;
    let typeAnnotation: string | undefined;
    let typeSpan: LuiSpan | undefined;
    let shorthandExpr: string | undefined;
    let shorthandValue: LuiValueAst | undefined;
    let props: LuiPropAst[] = [];

    // Optional `: Type` annotation (e.g. `state count : Nat = 0`)
    if (peek().kind === 'colon') {
      advance();
      const tyStart = peek().span.start;
      let tyEnd = tyStart;
      const parts: string[] = [];
      while (!atEof()) {
        const t = peek();
        if (t.kind === 'assign' || t.kind === 'lbrace' || t.kind === 'decorator' || t.kind === 'rbrace') break;
        if (t.span.start.line > nameTok.span.end.line) break;
        parts.push(advance().raw);
        tyEnd = t.span.end;
      }
      typeAnnotation = parts.join(' ').trim();
      typeSpan = makeSpan(tyStart, tyEnd);
      endPos = tyEnd;
    }

    // Optional `= <expr>` shorthand
    if (peek().kind === 'assign') {
      const assignTok = advance();
      const rhs = parseShorthandRhs(assignTok);
      shorthandExpr = rhs.rawExpr;
      shorthandValue = rhs.value;
      endPos = rhs.endPos;
    }

    // Optional `{ key: value ... }` block
    if (peek().kind === 'lbrace') {
      const blk = parsePropBlock();
      props = blk.props;
      endPos = blk.endSpan.end;
    }

    // Trailing annotations (`@id(...) @(x, y) @size(w, h)`)
    const annotations = parseAnnotations();
    if (annotations.length > 0) {
      endPos = annotations[annotations.length - 1].span.end;
    }

    return {
      declForm: form,
      nodeKind,
      nodeKindSpan,
      name: nameTok.value || `${nodeKind}_node`,
      nameSpan: nameTok.span,
      typeAnnotation,
      typeSpan,
      shorthandExpr,
      shorthandValue,
      props,
      annotations,
      span: makeSpan(declTok.span.start, endPos)
    };
  };

  const parseWireDecl = (wireTok: LuiToken): LuiWireDeclAst => {
    const fromNode = expectIdentOrString('source node id/name');
    if (peek().kind === 'dot') advance();
    else errorAt(peek().span, `Expected '.' between source node and port in wire`);
    const fromPort = expectIdentOrString('source port');

    if (peek().kind === 'arrow') advance();
    else errorAt(peek().span, `Expected '->' in wire declaration`);

    const toNode = expectIdentOrString('target node id/name');
    if (peek().kind === 'dot') advance();
    else errorAt(peek().span, `Expected '.' between target node and port in wire`);
    const toPort = expectIdentOrString('target port');

    const annotations = parseAnnotations();
    const endPos =
      annotations.length > 0 ? annotations[annotations.length - 1].span.end : toPort.span.end;

    return {
      fromNodeRef: fromNode.value,
      fromNodeSpan: fromNode.span,
      fromPort: fromPort.value,
      fromPortSpan: fromPort.span,
      toNodeRef: toNode.value,
      toNodeSpan: toNode.span,
      toPort: toPort.value,
      toPortSpan: toPort.span,
      annotations,
      span: makeSpan(wireTok.span.start, endPos)
    };
  };

  const progStart = peek().span.start;
  let title = 'UntitledGraph';
  let titleSpan = peek().span;
  let hasGraphBlock = false;
  const nodes: LuiNodeDeclAst[] = [];
  const wires: LuiWireDeclAst[] = [];
  const metaProps: LuiPropAst[] = [];

  if (peek().kind === 'keyword' && peek().value === 'graph') {
    advance();
    const t = expectIdentOrString('graph name');
    title = t.value || 'UntitledGraph';
    titleSpan = t.span;
    if (peek().kind === 'lbrace') {
      advance();
      hasGraphBlock = true;
    } else {
      errorAt(peek().span, `Expected '{' after 'graph ${title}'`);
    }
  }

  while (!atEof()) {
    const t = peek();
    if (hasGraphBlock && t.kind === 'rbrace') {
      advance();
      break;
    }
    if (t.kind === 'keyword' && DECL_START_KEYWORDS.has(t.value)) {
      const kw = advance();
      if (kw.value === 'wire') {
        wires.push(parseWireDecl(kw));
      } else if (kw.value === 'meta') {
        if (peek().kind === 'lbrace') {
          metaProps.push(...parsePropBlock().props);
        } else {
          errorAt(peek().span, `Expected '{' after 'meta'`);
        }
      } else {
        nodes.push(parseNodeDecl(kw));
      }
      continue;
    }

    errorAt(t.span, `Unexpected token '${t.raw}' in graph body (expected node declaration or 'wire')`);
    advance();
  }

  const headerComments = lex.comments
    .filter((c) => c.span.start.offset < progStart.offset)
    .map((c) => c.value);

  const progEnd = peek().span.end;
  return {
    title,
    titleSpan,
    headerComments,
    nodes,
    wires,
    metaProps,
    diagnostics,
    span: makeSpan(progStart, progEnd)
  };
}
