import { sanitizeIdent } from '../utils.js';
import { parse } from './parser.js';
import type { ExprAst, ToLeanContext } from './types.js';

function wrapIfNeeded(ast: ExprAst | null | undefined, str: string): string {
  if (!ast) return str;
  if (ast.kind === 'literal' || ast.kind === 'ident' || ast.kind === 'member') return str;
  if (str.startsWith('(') && str.endsWith(')')) return str;
  return `(${str})`;
}

export function toLean(ast: ExprAst | null | undefined, ctx: ToLeanContext = {}): string {
  const { stateNames = new Set<string>(), computedNames = new Set<string>(), asProp = false } = ctx;
  if (!ast) return 'sorry';

  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'string') return JSON.stringify(ast.value);
      if (ast.valueType === 'boolean') {
        return ast.value ? (asProp ? 'True' : 'true') : asProp ? 'False' : 'false';
      }
      return String(ast.value);
    case 'ident':
      if (stateNames.has(ast.name)) {
        return asProp ? `(s.${sanitizeIdent(ast.name)} = true)` : `s.${sanitizeIdent(ast.name)}`;
      }
      if (computedNames.has(ast.name)) {
        return asProp ? `(s.${sanitizeIdent(ast.name)} = true)` : `s.${sanitizeIdent(ast.name)}`;
      }
      return ast.name;
    case 'unary': {
      if (ast.op === '!') {
        if (asProp) {
          const inner = toLean(ast.arg, { ...ctx, asProp: true });
          return `¬${wrapIfNeeded(ast.arg, inner)}`;
        }
        return `!${wrapIfNeeded(ast.arg, toLean(ast.arg, { ...ctx, asProp: false }))}`;
      }
      return `-${wrapIfNeeded(ast.arg, toLean(ast.arg, { ...ctx, asProp: false }))}`;
    }
    case 'binary': {
      if (asProp && (ast.op === '&&' || ast.op === '||')) {
        const l = toLean(ast.left, { ...ctx, asProp: true });
        const r = toLean(ast.right, { ...ctx, asProp: true });
        return `(${l} ${ast.op === '&&' ? '∧' : '∨'} ${r})`;
      }
      const l = toLean(ast.left, { ...ctx, asProp: false });
      const r = toLean(ast.right, { ...ctx, asProp: false });
      const opMap: Record<string, string> = {
        '==': asProp ? '=' : '==',
        '!=': asProp ? '≠' : '!=',
        '<=': '≤',
        '>=': '≥',
        '<': '<',
        '>': '>',
        '&&': '&&',
        '||': '||',
        '+': '+',
        '-': '-',
        '*': '*',
        '/': '/',
        '%': '%'
      };
      const opStr = opMap[ast.op] || ast.op;
      // In Lean 4, ordering operators return Prop; wrap with `decide` when a Bool value is expected.
      if (!asProp && (ast.op === '<=' || ast.op === '>=' || ast.op === '<' || ast.op === '>')) {
        return `decide (${l} ${opStr} ${r})`;
      }
      return `(${l} ${opStr} ${r})`;
    }
    case 'ternary': {
      const t = toLean(ast.test, { ...ctx, asProp: false });
      const c = toLean(ast.consequent, { ...ctx, asProp });
      const a = toLean(ast.alternate, { ...ctx, asProp });
      return `(if ${t} then ${c} else ${a})`;
    }
    case 'member': {
      const obj = toLean(ast.object, { ...ctx, asProp: false });
      if (ast.property === 'length') return `${obj}.length`;
      return `${obj}.${ast.property}`;
    }
    case 'call': {
      let fnName: string | null = null;
      if (ast.callee.kind === 'ident') {
        fnName = ast.callee.name;
      } else if (
        ast.callee.kind === 'member' &&
        ast.callee.object.kind === 'ident' &&
        ast.callee.object.name === 'Math'
      ) {
        fnName = ast.callee.property;
      }
      const leanArgs = ast.args.map((a) => wrapIfNeeded(a, toLean(a, { ...ctx, asProp: false })));
      if (fnName === 'min') return `Nat.min ${leanArgs.join(' ')}`;
      if (fnName === 'max') return `Nat.max ${leanArgs.join(' ')}`;
      if (fnName === 'abs') return `Int.natAbs ${leanArgs.join(' ')}`;
      if (fnName === 'clamp' && leanArgs.length === 3) {
        return `Nat.min ${leanArgs[2]} (Nat.max ${leanArgs[1]} ${leanArgs[0]})`;
      }
      return `${fnName || 'fn'} ${leanArgs.join(' ')}`;
    }
  }
}

export function transformExprToJs(exprStr: string, knownNames: Iterable<string>): string {
  const names = new Set(knownNames);
  try {
    const ast = parse(exprStr);
    const emit = (node: ExprAst): string => {
      switch (node.kind) {
        case 'literal':
          return node.valueType === 'string' ? JSON.stringify(node.value) : String(node.value);
        case 'ident':
          if (names.has(node.name)) return `env.${sanitizeIdent(node.name)}`;
          return node.name;
        case 'unary':
          return `(${node.op}${emit(node.arg)})`;
        case 'binary':
          return `(${emit(node.left)} ${node.op} ${emit(node.right)})`;
        case 'ternary':
          return `(${emit(node.test)} ? ${emit(node.consequent)} : ${emit(node.alternate)})`;
        case 'member':
          return `${emit(node.object)}.${node.property}`;
        case 'call': {
          let fn = emit(node.callee);
          if (node.callee.kind === 'ident' && ['min', 'max', 'abs'].includes(node.callee.name)) {
            fn = `Math.${node.callee.name}`;
          }
          if (node.callee.kind === 'ident' && node.callee.name === 'clamp' && node.args.length === 3) {
            const [v, lo, hi] = node.args.map(emit);
            return `Math.min(${hi}, Math.max(${lo}, ${v}))`;
          }
          return `${fn}(${node.args.map(emit).join(', ')})`;
        }
      }
    };
    return emit(ast);
  } catch {
    return 'false';
  }
}
