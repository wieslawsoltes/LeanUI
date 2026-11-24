import { sanitizeIdent } from '../utils.js';
import { parse } from './parser.js';
import { inferType } from './typechecker.js';
import type { ExprAst, ToLeanContext } from './types.js';

function wrapIfNeeded(ast: ExprAst | null | undefined, str: string): string {
  if (!ast) return str;
  if (ast.kind === 'literal' || ast.kind === 'ident' || ast.kind === 'member') return str;
  if (str.startsWith('(') && str.endsWith(')')) return str;
  return `(${str})`;
}

export function escapeInlineScriptString(val: string): string {
  return JSON.stringify(val).replace(/</g, '\\u003c');
}

export function toLean(ast: ExprAst | null | undefined, ctx: ToLeanContext = {}): string {
  const {
    stateNames = new Set<string>(),
    computedNames = new Set<string>(),
    symbolTypes = {},
    asProp = false
  } = ctx;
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

      if (ast.op === '+') {
        const lt = inferType(ast.left, symbolTypes, []);
        const rt = inferType(ast.right, symbolTypes, []);
        if (lt === 'String' || rt === 'String') {
          const lStr = lt === 'String' ? l : `toString ${wrapIfNeeded(ast.left, l)}`;
          const rStr = rt === 'String' ? r : `toString ${wrapIfNeeded(ast.right, r)}`;
          return `(${lStr} ++ ${rStr})`;
        }
      }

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
      const argTypes = ast.args.map((a) => inferType(a, symbolTypes, []));
      const isIntCall = argTypes.includes('Int');
      const leanArgs = ast.args.map((a) => wrapIfNeeded(a, toLean(a, { ...ctx, asProp: false })));
      if (fnName === 'min') return `${isIntCall ? 'min' : 'Nat.min'} ${leanArgs.join(' ')}`;
      if (fnName === 'max') return `${isIntCall ? 'max' : 'Nat.max'} ${leanArgs.join(' ')}`;
      if (fnName === 'abs') return `Int.natAbs ${leanArgs.join(' ')}`;
      if (fnName === 'clamp' && leanArgs.length === 3) {
        const minFn = isIntCall ? 'min' : 'Nat.min';
        const maxFn = isIntCall ? 'max' : 'Nat.max';
        return `${minFn} ${leanArgs[2]} (${maxFn} ${leanArgs[1]} ${leanArgs[0]})`;
      }
      return `${fnName || 'fn'} ${leanArgs.join(' ')}`;
    }
  }
}

export function toLeanExprAst(
  ast: ExprAst | null | undefined,
  symbolTypes: Record<string, import('../types.js').LeanType> = {}
): string {
  if (!ast) return '.litBool false';
  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'string') return `(.litStr ${JSON.stringify(ast.value)})`;
      if (ast.valueType === 'boolean') return `(.litBool ${ast.value ? 'true' : 'false'})`;
      return (ast.value as number) < 0 ? `(.litInt (${ast.value}))` : `(.litNat ${ast.value})`;
    case 'ident':
      return `(.var ${JSON.stringify(sanitizeIdent(ast.name))})`;
    case 'unary': {
      const inner = toLeanExprAst(ast.arg, symbolTypes);
      return ast.op === '!' ? `(.not ${inner})` : `(.neg ${inner})`;
    }
    case 'binary': {
      const l = toLeanExprAst(ast.left, symbolTypes);
      const r = toLeanExprAst(ast.right, symbolTypes);
      if (ast.op === '+') {
        const lt = inferType(ast.left, symbolTypes, []);
        const rt = inferType(ast.right, symbolTypes, []);
        return lt === 'String' || rt === 'String' ? `(.concat ${l} ${r})` : `(.add ${l} ${r})`;
      }
      const ctorMap: Record<string, string> = {
        '-': '.sub',
        '*': '.mul',
        '/': '.div',
        '%': '.mod',
        '<': '.lt',
        '<=': '.le',
        '>': '.gt',
        '>=': '.ge',
        '==': '.eq',
        '!=': '.ne',
        '&&': '.and',
        '||': '.or'
      };
      return `(${ctorMap[ast.op] ?? '.eq'} ${l} ${r})`;
    }
    case 'ternary':
      return `(.ite ${toLeanExprAst(ast.test, symbolTypes)} ${toLeanExprAst(ast.consequent, symbolTypes)} ${toLeanExprAst(ast.alternate, symbolTypes)})`;
    case 'member':
      if (ast.property === 'length') return `(.strLen ${toLeanExprAst(ast.object, symbolTypes)})`;
      return `(.var ${JSON.stringify(ast.property)})`;
    case 'call': {
      let fnName: string | null = null;
      if (ast.callee.kind === 'ident') fnName = ast.callee.name;
      else if (
        ast.callee.kind === 'member' &&
        ast.callee.object.kind === 'ident' &&
        ast.callee.object.name === 'Math'
      ) {
        fnName = ast.callee.property;
      }
      const args = ast.args.map((a) => toLeanExprAst(a, symbolTypes));
      if (fnName === 'min' && args.length >= 2) return `(.min ${args[0]} ${args[1]})`;
      if (fnName === 'max' && args.length >= 2) return `(.max ${args[0]} ${args[1]})`;
      if (fnName === 'abs' && args.length >= 1) return `(.abs ${args[0]})`;
      if (fnName === 'clamp' && args.length >= 3) return `(.clamp ${args[0]} ${args[1]} ${args[2]})`;
      return '.litNat 0';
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
          return node.valueType === 'string' ? escapeInlineScriptString(String(node.value)) : String(node.value);
        case 'ident':
          if (names.has(node.name)) return `env.${sanitizeIdent(node.name)}`;
          return node.name;
        case 'unary':
          return `(${node.op}${emit(node.arg)})`;
        case 'binary': {
          const l = emit(node.left);
          const r = emit(node.right);
          if (node.op === '/') return `__leanDiv(${l}, ${r})`;
          if (node.op === '%') return `__leanMod(${l}, ${r})`;
          if (node.op === '==') return `(${l} === ${r})`;
          if (node.op === '!=') return `(${l} !== ${r})`;
          return `(${l} ${node.op} ${r})`;
        }
        case 'ternary':
          return `(${emit(node.test)} ? ${emit(node.consequent)} : ${emit(node.alternate)})`;
        case 'member':
          return `${emit(node.object)}.${node.property}`;
        case 'call': {
          let fnName: string | null = null;
          if (node.callee.kind === 'ident') {
            fnName = node.callee.name;
          } else if (
            node.callee.kind === 'member' &&
            node.callee.object.kind === 'ident' &&
            node.callee.object.name === 'Math'
          ) {
            fnName = node.callee.property;
          }
          if (fnName === 'clamp' && node.args.length === 3) {
            const [v, lo, hi] = node.args.map(emit);
            return `__leanClamp(${v}, ${lo}, ${hi})`;
          }
          if (fnName && ['min', 'max', 'abs'].includes(fnName)) {
            return `Math.${fnName}(${node.args.map(emit).join(', ')})`;
          }
          return `${emit(node.callee)}(${node.args.map(emit).join(', ')})`;
        }
      }
    };
    return emit(ast);
  } catch {
    return 'false';
  }
}
