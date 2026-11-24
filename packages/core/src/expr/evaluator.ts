import type { ExprAst } from './types.js';

const BUILTIN_FUNCS = new Set(['min', 'max', 'abs', 'clamp']);

export function collectIdents(ast: ExprAst | null | undefined, set = new Set<string>()): Set<string> {
  if (!ast) return set;
  switch (ast.kind) {
    case 'ident':
      if (ast.name !== 'Math' && !BUILTIN_FUNCS.has(ast.name)) {
        set.add(ast.name);
      }
      break;
    case 'unary':
      collectIdents(ast.arg, set);
      break;
    case 'binary':
      collectIdents(ast.left, set);
      collectIdents(ast.right, set);
      break;
    case 'ternary':
      collectIdents(ast.test, set);
      collectIdents(ast.consequent, set);
      collectIdents(ast.alternate, set);
      break;
    case 'member':
      if (!(ast.object.kind === 'ident' && ast.object.name === 'Math')) {
        collectIdents(ast.object, set);
      }
      break;
    case 'call':
      if (
        !(ast.callee.kind === 'ident' && BUILTIN_FUNCS.has(ast.callee.name)) &&
        !(ast.callee.kind === 'member' && ast.callee.object.kind === 'ident' && ast.callee.object.name === 'Math')
      ) {
        collectIdents(ast.callee, set);
      }
      ast.args.forEach((a) => collectIdents(a, set));
      break;
  }
  return set;
}

export function evaluate(ast: ExprAst | null | undefined, env: Record<string, unknown>): unknown {
  if (!ast) return undefined;
  switch (ast.kind) {
    case 'literal':
      return ast.value;
    case 'ident':
      if (ast.name === 'Math') return Math;
      if (Object.prototype.hasOwnProperty.call(env, ast.name)) {
        return env[ast.name];
      }
      return undefined;
    case 'unary': {
      const v = evaluate(ast.arg, env);
      return ast.op === '!' ? !v : -Number(v);
    }
    case 'binary': {
      if (ast.op === '&&') return Boolean(evaluate(ast.left, env)) && Boolean(evaluate(ast.right, env));
      if (ast.op === '||') return Boolean(evaluate(ast.left, env)) || Boolean(evaluate(ast.right, env));
      const l = evaluate(ast.left, env);
      const r = evaluate(ast.right, env);
      switch (ast.op) {
        case '+':
          return typeof l === 'string' || typeof r === 'string'
            ? String(l) + String(r)
            : Number(l) + Number(r);
        case '-':
          return Number(l) - Number(r);
        case '*':
          return Number(l) * Number(r);
        case '/':
          return Number(r) === 0 ? 0 : Math.trunc(Number(l) / Number(r));
        case '%':
          return Number(r) === 0 ? 0 : Number(l) % Number(r);
        case '<':
          return (l as number | string) < (r as number | string);
        case '<=':
          return (l as number | string) <= (r as number | string);
        case '>':
          return (l as number | string) > (r as number | string);
        case '>=':
          return (l as number | string) >= (r as number | string);
        case '==':
          return l === r;
        case '!=':
          return l !== r;
      }
      return undefined;
    }
    case 'ternary':
      return evaluate(ast.test, env) ? evaluate(ast.consequent, env) : evaluate(ast.alternate, env);
    case 'member': {
      if (ast.object.kind === 'ident' && ast.object.name === 'Math') {
        return { __mathFn: ast.property };
      }
      const obj = evaluate(ast.object, env);
      if (ast.property === 'length') return String(obj ?? '').length;
      return undefined;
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
      const args = ast.args.map((a) => evaluate(a, env));
      if (fnName === 'min') return Math.min(...args.map(Number));
      if (fnName === 'max') return Math.max(...args.map(Number));
      if (fnName === 'abs') return Math.abs(Number(args[0] ?? 0));
      if (fnName === 'clamp') {
        return Math.min(Number(args[2] ?? 0), Math.max(Number(args[1] ?? 0), Number(args[0] ?? 0)));
      }
      throw new Error(`Unknown function '${fnName || 'call'}'`);
    }
  }
}
