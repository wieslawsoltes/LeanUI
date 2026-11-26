import type { CollectionFieldDef, RuntimePrimitive, RuntimeRecord } from '../types.js';
import { coerceInitValue } from '../utils.js';
import { parse } from './parser.js';
import type { CollectionSchemaInfo, ExprAst, LeanDefFunctionInfo } from './types.js';

const BUILTIN_FUNCS = new Set([
  'min',
  'max',
  'abs',
  'clamp',
  'pow',
  'gcd',
  'isEven',
  'isOdd',
  'sign',
  'between',
  'lerp',
  'implies',
  'iff',
  'xor',
  'contains',
  'startsWith',
  'endsWith',
  'toUpper',
  'toLower',
  'trim',
  'replace',
  'slice',
  'strConcat',
  'push',
  'pop',
  'clear',
  'removeAt',
  'take',
  'drop',
  'reverse',
  'match'
]);

const COLLECTION_AGG_METHODS = new Set(['count', 'sum', 'avg', 'any', 'all', 'minOf', 'maxOf', 'filter', 'map']);

function computeGcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function collectIdents(
  ast: ExprAst | null | undefined,
  set = new Set<string>(),
  customFuncs: Record<string, LeanDefFunctionInfo> = {}
): Set<string> {
  if (!ast) return set;
  switch (ast.kind) {
    case 'ident':
      if (ast.name !== 'Math' && !BUILTIN_FUNCS.has(ast.name) && !customFuncs[ast.name]) {
        set.add(ast.name);
      }
      break;
    case 'unary':
      collectIdents(ast.arg, set, customFuncs);
      break;
    case 'binary':
      collectIdents(ast.left, set, customFuncs);
      collectIdents(ast.right, set, customFuncs);
      break;
    case 'ternary':
      collectIdents(ast.test, set, customFuncs);
      collectIdents(ast.consequent, set, customFuncs);
      collectIdents(ast.alternate, set, customFuncs);
      break;
    case 'member':
      if (!(ast.object.kind === 'ident' && ast.object.name === 'Math')) {
        collectIdents(ast.object, set, customFuncs);
      }
      break;
    case 'call':
      if (ast.callee.kind === 'member' && COLLECTION_AGG_METHODS.has(ast.callee.property)) {
        collectIdents(ast.callee.object, set, customFuncs);
        break;
      }
      if (
        !(ast.callee.kind === 'ident' && (BUILTIN_FUNCS.has(ast.callee.name) || Boolean(customFuncs[ast.callee.name]))) &&
        !(ast.callee.kind === 'member' && ast.callee.object.kind === 'ident' && ast.callee.object.name === 'Math')
      ) {
        collectIdents(ast.callee, set, customFuncs);
      }
      ast.args.forEach((a) => collectIdents(a, set, customFuncs));
      break;
  }
  return set;
}

export function evaluate(
  ast: ExprAst | null | undefined,
  env: Record<string, unknown>,
  collectionSchemas: Record<string, CollectionSchemaInfo> = {},
  customFuncs: Record<string, LeanDefFunctionInfo> = {},
  depth = 0
): unknown {
  if (!ast || depth > 24) return undefined;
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
      const v = evaluate(ast.arg, env, collectionSchemas, customFuncs, depth);
      return ast.op === '!' ? !v : -Number(v);
    }
    case 'binary': {
      if (ast.op === '&&') {
        return (
          Boolean(evaluate(ast.left, env, collectionSchemas, customFuncs, depth)) &&
          Boolean(evaluate(ast.right, env, collectionSchemas, customFuncs, depth))
        );
      }
      if (ast.op === '||') {
        return (
          Boolean(evaluate(ast.left, env, collectionSchemas, customFuncs, depth)) ||
          Boolean(evaluate(ast.right, env, collectionSchemas, customFuncs, depth))
        );
      }
      if (ast.op === '=>') {
        return (
          !Boolean(evaluate(ast.left, env, collectionSchemas, customFuncs, depth)) ||
          Boolean(evaluate(ast.right, env, collectionSchemas, customFuncs, depth))
        );
      }
      if (ast.op === '??') {
        const lv = evaluate(ast.left, env, collectionSchemas, customFuncs, depth);
        if (lv !== undefined && lv !== null && lv !== '') return lv;
        return evaluate(ast.right, env, collectionSchemas, customFuncs, depth);
      }
      const l = evaluate(ast.left, env, collectionSchemas, customFuncs, depth);
      const r = evaluate(ast.right, env, collectionSchemas, customFuncs, depth);
      switch (ast.op) {
        case '+':
          return typeof l === 'string' || typeof r === 'string' ? String(l) + String(r) : Number(l) + Number(r);
        case '-':
          return Number(l) - Number(r);
        case '*':
          return Number(l) * Number(r);
        case '**':
          return Math.trunc(Math.pow(Number(l), Math.max(0, Math.min(30, Math.trunc(Number(r))))));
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
      return evaluate(ast.test, env, collectionSchemas, customFuncs, depth)
        ? evaluate(ast.consequent, env, collectionSchemas, customFuncs, depth)
        : evaluate(ast.alternate, env, collectionSchemas, customFuncs, depth);
    case 'member': {
      if (ast.object.kind === 'ident' && ast.object.name === 'Math') {
        return { __mathFn: ast.property };
      }
      const obj = evaluate(ast.object, env, collectionSchemas, customFuncs, depth);
      if (ast.property === 'length') {
        if (Array.isArray(obj)) return obj.length;
        return String(obj ?? '').length;
      }
      return undefined;
    }
    case 'call': {
      // Collection aggregation methods: count, sum, avg, any, all, minOf, maxOf
      if (ast.callee.kind === 'member' && COLLECTION_AGG_METHODS.has(ast.callee.property)) {
        const listVal = evaluate(ast.callee.object, env, collectionSchemas, customFuncs, depth);
        const rows = Array.isArray(listVal) ? (listVal as RuntimeRecord[]) : [];
        const fieldArg = ast.args[0];
        const fieldName =
          fieldArg?.kind === 'ident'
            ? fieldArg.name
            : fieldArg?.kind === 'literal' && fieldArg.valueType === 'string'
              ? String(fieldArg.value)
              : '';
        const evalRowPred = (row: RuntimeRecord): boolean => {
          if (fieldName) return Boolean(row[fieldName]);
          if (!fieldArg) return false;
          return Boolean(evaluate(fieldArg, { ...env, ...row }, collectionSchemas, customFuncs, depth + 1));
        };
        switch (ast.callee.property) {
          case 'count':
            return rows.filter(evalRowPred).length;
          case 'sum':
            return rows.reduce((acc, row) => acc + (Number(row[fieldName]) || 0), 0);
          case 'avg':
            return rows.length === 0
              ? 0
              : Math.trunc(rows.reduce((acc, row) => acc + (Number(row[fieldName]) || 0), 0) / rows.length);
          case 'any':
            return rows.some(evalRowPred);
          case 'all':
            return rows.every(evalRowPred);
          case 'minOf':
            return rows.length === 0 ? 0 : Math.min(...rows.map((row) => Number(row[fieldName]) || 0));
          case 'maxOf':
            return rows.length === 0 ? 0 : Math.max(...rows.map((row) => Number(row[fieldName]) || 0));
          case 'filter':
            return rows.filter(evalRowPred);
          case 'map':
            return rows.map((row) =>
              fieldName
                ? row[fieldName]
                : fieldArg
                  ? evaluate(fieldArg, { ...env, ...row }, collectionSchemas, customFuncs, depth + 1)
                  : row
            );
        }
      }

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

      if (fnName === 'match' && ast.args.length >= 2) {
        const scrutinee = evaluate(ast.args[0], env, collectionSchemas, customFuncs, depth);
        for (let i = 1; i + 1 < ast.args.length; i += 2) {
          const pat = evaluate(ast.args[i], env, collectionSchemas, customFuncs, depth);
          if (scrutinee === pat) {
            return evaluate(ast.args[i + 1], env, collectionSchemas, customFuncs, depth);
          }
        }
        return ast.args.length % 2 === 0
          ? evaluate(ast.args[ast.args.length - 1], env, collectionSchemas, customFuncs, depth)
          : undefined;
      }
      if (fnName === 'push') {
        const listExpr = ast.args[0];
        const listVal = evaluate(listExpr, env, collectionSchemas, customFuncs, depth);
        const rows = Array.isArray(listVal) ? [...(listVal as RuntimeRecord[])] : [];
        const collName = listExpr?.kind === 'ident' ? listExpr.name : '';
        const schema: CollectionFieldDef[] = collectionSchemas[collName]?.schema ?? [];
        const item: RuntimeRecord = {};
        schema.forEach((f, idx) => {
          const rawVal = ast.args[idx + 1] ? evaluate(ast.args[idx + 1], env, collectionSchemas, customFuncs, depth) : '';
          item[f.name] = coerceInitValue(rawVal, f.type) as RuntimePrimitive;
        });
        rows.push(item);
        return rows;
      }
      if (fnName === 'pop') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas, customFuncs, depth);
        return Array.isArray(listVal) ? listVal.slice(0, -1) : [];
      }
      if (fnName === 'clear') return [];
      if (fnName === 'removeAt') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas, customFuncs, depth);
        const idx = Math.floor(Number(evaluate(ast.args[1], env, collectionSchemas, customFuncs, depth)) || 0);
        return Array.isArray(listVal) ? listVal.filter((_, i) => i !== idx) : [];
      }
      if (fnName === 'take') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas, customFuncs, depth);
        const n = Math.max(0, Math.floor(Number(evaluate(ast.args[1], env, collectionSchemas, customFuncs, depth)) || 0));
        return Array.isArray(listVal) ? listVal.slice(0, n) : [];
      }
      if (fnName === 'drop') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas, customFuncs, depth);
        const n = Math.max(0, Math.floor(Number(evaluate(ast.args[1], env, collectionSchemas, customFuncs, depth)) || 0));
        return Array.isArray(listVal) ? listVal.slice(n) : [];
      }
      if (fnName === 'reverse') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas, customFuncs, depth);
        return Array.isArray(listVal) ? [...listVal].reverse() : [];
      }

      const args = ast.args.map((a) => evaluate(a, env, collectionSchemas, customFuncs, depth));
      // Math builtins
      if (fnName === 'min') return Math.min(...args.map(Number));
      if (fnName === 'max') return Math.max(...args.map(Number));
      if (fnName === 'abs') return Math.abs(Number(args[0] ?? 0));
      if (fnName === 'clamp') return Math.min(Number(args[2] ?? 0), Math.max(Number(args[1] ?? 0), Number(args[0] ?? 0)));
      if (fnName === 'pow') return Math.trunc(Math.pow(Number(args[0] ?? 0), Math.max(0, Math.min(30, Math.trunc(Number(args[1] ?? 0))))));
      if (fnName === 'gcd') return computeGcd(Number(args[0] ?? 0), Number(args[1] ?? 0));
      if (fnName === 'isEven') return Math.trunc(Number(args[0] ?? 0)) % 2 === 0;
      if (fnName === 'isOdd') return Math.abs(Math.trunc(Number(args[0] ?? 0)) % 2) === 1;
      if (fnName === 'sign') {
        const n = Number(args[0] ?? 0);
        return n > 0 ? 1 : n < 0 ? -1 : 0;
      }
      if (fnName === 'between') return Number(args[0] ?? 0) >= Number(args[1] ?? 0) && Number(args[0] ?? 0) <= Number(args[2] ?? 0);
      if (fnName === 'lerp') {
        const a = Number(args[0] ?? 0);
        const b = Number(args[1] ?? 0);
        const pct = Math.max(0, Math.min(100, Number(args[2] ?? 0)));
        return Math.trunc(a + ((b - a) * pct) / 100);
      }
      // Logic builtins
      if (fnName === 'implies') return !Boolean(args[0]) || Boolean(args[1]);
      if (fnName === 'iff') return Boolean(args[0]) === Boolean(args[1]);
      if (fnName === 'xor') return Boolean(args[0]) !== Boolean(args[1]);
      // String builtins
      if (fnName === 'contains') return String(args[0] ?? '').includes(String(args[1] ?? ''));
      if (fnName === 'startsWith') return String(args[0] ?? '').startsWith(String(args[1] ?? ''));
      if (fnName === 'endsWith') return String(args[0] ?? '').endsWith(String(args[1] ?? ''));
      if (fnName === 'toUpper') return String(args[0] ?? '').toUpperCase();
      if (fnName === 'toLower') return String(args[0] ?? '').toLowerCase();
      if (fnName === 'trim') return String(args[0] ?? '').trim();
      if (fnName === 'replace') return String(args[0] ?? '').split(String(args[1] ?? '')).join(String(args[2] ?? ''));
      if (fnName === 'slice') {
        const s = String(args[0] ?? '');
        const start = Math.max(0, Math.trunc(Number(args[1] ?? 0)));
        const end = args[2] !== undefined ? Math.max(start, Math.trunc(Number(args[2]))) : s.length;
        return s.slice(start, end);
      }
      if (fnName === 'strConcat') return String(args[0] ?? '') + String(args[1] ?? '');

      // User-defined Lean 4 `lean_def` function execution in live apps!
      if (fnName && customFuncs[fnName]) {
        const def = customFuncs[fnName];
        if (def.appExpr) {
          const localEnv: Record<string, unknown> = { ...env };
          def.params.forEach((p, idx) => {
            localEnv[p.name] = args[idx];
          });
          const bodyAst = parse(def.appExpr);
          return evaluate(bodyAst, localEnv, collectionSchemas, customFuncs, depth + 1);
        }
        return def.returnType === 'Bool' ? false : def.returnType === 'String' ? '' : 0;
      }

      throw new Error(`Unknown function '${fnName || 'call'}'`);
    }
  }
}
