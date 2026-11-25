import { tokenize } from './lexer.js';
import type { ExprAst, Token } from './types.js';

export function parse(input: string): ExprAst {
  const tokens = tokenize(input);
  let pos = 0;

  const peek = (): Token => tokens[pos];
  const consume = (): Token => tokens[pos++];
  const match = (type: Token['type'], val?: string): boolean => {
    const t = peek();
    if (t.type === type && (val === undefined || t.value === val)) {
      pos++;
      return true;
    }
    return false;
  };

  function parseTernary(): ExprAst {
    const expr = parseImplies();
    if (match('punc', '?')) {
      const consequent = parseTernary();
      if (!match('punc', ':')) throw new Error("Expected ':' in conditional expression");
      const alternate = parseTernary();
      return { kind: 'ternary', test: expr, consequent, alternate };
    }
    return expr;
  }

  function parseImplies(): ExprAst {
    const left = parseCoalesce();
    if (match('op', '=>')) {
      return { kind: 'binary', op: '=>', left, right: parseImplies() };
    }
    return left;
  }

  function parseCoalesce(): ExprAst {
    let left = parseOr();
    while (match('op', '??')) {
      left = { kind: 'binary', op: '??', left, right: parseOr() };
    }
    return left;
  }

  function parseOr(): ExprAst {
    let left = parseAnd();
    while (match('op', '||')) {
      left = { kind: 'binary', op: '||', left, right: parseAnd() };
    }
    return left;
  }

  function parseAnd(): ExprAst {
    let left = parseEquality();
    while (match('op', '&&')) {
      left = { kind: 'binary', op: '&&', left, right: parseEquality() };
    }
    return left;
  }

  function parseEquality(): ExprAst {
    let left = parseComparison();
    while (peek().type === 'op' && (peek().value === '==' || peek().value === '!=')) {
      const op = String(consume().value);
      left = { kind: 'binary', op, left, right: parseComparison() };
    }
    return left;
  }

  function parseComparison(): ExprAst {
    let left = parseAdditive();
    while (
      (peek().type === 'op' && (peek().value === '<=' || peek().value === '>=')) ||
      (peek().type === 'punc' && (peek().value === '<' || peek().value === '>'))
    ) {
      const op = String(consume().value);
      left = { kind: 'binary', op, left, right: parseAdditive() };
    }
    return left;
  }

  function parseAdditive(): ExprAst {
    let left = parseMultiplicative();
    while (peek().type === 'punc' && (peek().value === '+' || peek().value === '-')) {
      const op = String(consume().value);
      left = { kind: 'binary', op, left, right: parseMultiplicative() };
    }
    return left;
  }

  function parseMultiplicative(): ExprAst {
    let left = parsePower();
    while (peek().type === 'punc' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = String(consume().value);
      left = { kind: 'binary', op, left, right: parsePower() };
    }
    return left;
  }

  function parsePower(): ExprAst {
    const left = parseUnary();
    if (match('op', '**')) {
      return { kind: 'binary', op: '**', left, right: parsePower() };
    }
    return left;
  }

  function parseUnary(): ExprAst {
    if (peek().type === 'punc' && (peek().value === '!' || peek().value === '-')) {
      const op = consume().value as '!' | '-';
      return { kind: 'unary', op, arg: parseUnary() };
    }
    return parsePostfix();
  }

  function parsePostfix(): ExprAst {
    let expr = parsePrimary();
    while (true) {
      if (match('punc', '.')) {
        const prop = consume();
        if (prop.type !== 'ident') throw new Error("Expected property name after '.'");
        expr = { kind: 'member', object: expr, property: prop.value };
      } else if (match('punc', '(')) {
        const args: ExprAst[] = [];
        if (!match('punc', ')')) {
          do {
            args.push(parseTernary());
          } while (match('punc', ','));
          if (!match('punc', ')')) throw new Error("Expected ')' after function arguments");
        }
        expr = { kind: 'call', callee: expr, args };
      } else {
        break;
      }
    }
    return expr;
  }

  function parsePrimary(): ExprAst {
    const t = peek();
    if (t.type === 'number' || t.type === 'string' || t.type === 'boolean') {
      consume();
      return { kind: 'literal', valueType: t.type, value: t.value };
    }
    if (t.type === 'ident') {
      consume();
      return { kind: 'ident', name: t.value };
    }
    if (match('punc', '(')) {
      const inner = parseTernary();
      if (!match('punc', ')')) throw new Error("Expected closing ')'");
      return inner;
    }
    throw new Error(`Unexpected token '${t.value ?? 'EOF'}'`);
  }

  const ast = parseTernary();
  if (peek().type !== 'eof') {
    throw new Error(`Unexpected trailing token '${peek().value}'`);
  }
  return ast;
}
