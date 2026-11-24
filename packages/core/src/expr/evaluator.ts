import type { CollectionFieldDef, RuntimePrimitive, RuntimeRecord } from '../types.js';
import { coerceInitValue } from '../utils.js';
import type { CollectionSchemaInfo, ExprAst } from './types.js';

const BUILTIN_FUNCS = new Set(['min', 'max', 'abs', 'clamp', 'push', 'pop', 'clear', 'removeAt']);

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
      if (ast.callee.kind === 'member' && (ast.callee.property === 'count' || ast.callee.property === 'sum')) {
        collectIdents(ast.callee.object, set);
        // The argument is a schema field name on the collection item, not a top-level ViewModel ident
        break;
      }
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

export function evaluate(
  ast: ExprAst | null | undefined,
  env: Record<string, unknown>,
  collectionSchemas: Record<string, CollectionSchemaInfo> = {}
): unknown {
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
      const v = evaluate(ast.arg, env, collectionSchemas);
      return ast.op === '!' ? !v : -Number(v);
    }
    case 'binary': {
      if (ast.op === '&&') {
        return Boolean(evaluate(ast.left, env, collectionSchemas)) && Boolean(evaluate(ast.right, env, collectionSchemas));
      }
      if (ast.op === '||') {
        return Boolean(evaluate(ast.left, env, collectionSchemas)) || Boolean(evaluate(ast.right, env, collectionSchemas));
      }
      const l = evaluate(ast.left, env, collectionSchemas);
      const r = evaluate(ast.right, env, collectionSchemas);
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
      return evaluate(ast.test, env, collectionSchemas)
        ? evaluate(ast.consequent, env, collectionSchemas)
        : evaluate(ast.alternate, env, collectionSchemas);
    case 'member': {
      if (ast.object.kind === 'ident' && ast.object.name === 'Math') {
        return { __mathFn: ast.property };
      }
      const obj = evaluate(ast.object, env, collectionSchemas);
      if (ast.property === 'length') {
        if (Array.isArray(obj)) return obj.length;
        return String(obj ?? '').length;
      }
      return undefined;
    }
    case 'call': {
      // Collection aggregation methods: coll.count(boolField), coll.sum(numField)
      if (ast.callee.kind === 'member' && (ast.callee.property === 'count' || ast.callee.property === 'sum')) {
        const listVal = evaluate(ast.callee.object, env, collectionSchemas);
        const rows = Array.isArray(listVal) ? (listVal as RuntimeRecord[]) : [];
        const fieldArg = ast.args[0];
        const fieldName =
          fieldArg?.kind === 'ident'
            ? fieldArg.name
            : fieldArg?.kind === 'literal' && fieldArg.valueType === 'string'
              ? String(fieldArg.value)
              : '';
        if (ast.callee.property === 'count') {
          return rows.filter((row) => Boolean(row[fieldName])).length;
        }
        return rows.reduce((acc, row) => acc + (Number(row[fieldName]) || 0), 0);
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

      if (fnName === 'push') {
        const listExpr = ast.args[0];
        const listVal = evaluate(listExpr, env, collectionSchemas);
        const rows = Array.isArray(listVal) ? [...(listVal as RuntimeRecord[])] : [];
        const collName = listExpr?.kind === 'ident' ? listExpr.name : '';
        const schema: CollectionFieldDef[] = collectionSchemas[collName]?.schema ?? [];
        const item: RuntimeRecord = {};
        schema.forEach((f, idx) => {
          const rawVal = ast.args[idx + 1] ? evaluate(ast.args[idx + 1], env, collectionSchemas) : '';
          item[f.name] = coerceInitValue(rawVal, f.type) as RuntimePrimitive;
        });
        rows.push(item);
        return rows;
      }
      if (fnName === 'pop') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas);
        return Array.isArray(listVal) ? listVal.slice(0, -1) : [];
      }
      if (fnName === 'clear') {
        return [];
      }
      if (fnName === 'removeAt') {
        const listVal = evaluate(ast.args[0], env, collectionSchemas);
        const idx = Math.floor(Number(evaluate(ast.args[1], env, collectionSchemas)) || 0);
        return Array.isArray(listVal) ? listVal.filter((_, i) => i !== idx) : [];
      }

      const args = ast.args.map((a) => evaluate(a, env, collectionSchemas));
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
