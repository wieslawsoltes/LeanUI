import type { InferredType, LeanType } from '../types.js';
import type { CollectionSchemaInfo, ExprAst, LeanDefFunctionInfo } from './types.js';

function isNumeric(t: InferredType): boolean {
  return t === 'Nat' || t === 'Int' || t === 'Unknown';
}

function areCompatibleTypes(a: InferredType, b: InferredType): boolean {
  if (a === 'Unknown' || b === 'Unknown') return true;
  if (a === b) return true;
  return (a === 'Nat' && b === 'Int') || (a === 'Int' && b === 'Nat');
}

const AGG_METHODS = new Set(['count', 'sum', 'avg', 'any', 'all', 'minOf', 'maxOf', 'filter', 'map']);

export function inferType(
  ast: ExprAst | null | undefined,
  symbolTypes: Record<string, LeanType | 'List'>,
  errors: string[] = [],
  collectionSchemas: Record<string, CollectionSchemaInfo> = {},
  customFuncs: Record<string, LeanDefFunctionInfo> = {}
): InferredType {
  if (!ast) return 'Unknown';
  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'number') return (ast.value as number) < 0 ? 'Int' : 'Nat';
      if (ast.valueType === 'string') return 'String';
      if (ast.valueType === 'boolean') return 'Bool';
      return 'Unknown';
    case 'ident':
      if (symbolTypes[ast.name]) return symbolTypes[ast.name];
      errors.push(`unknown identifier '${ast.name}'`);
      return 'Unknown';
    case 'unary': {
      const t = inferType(ast.arg, symbolTypes, errors, collectionSchemas, customFuncs);
      if (ast.op === '!') {
        if (t !== 'Bool' && t !== 'Unknown') {
          errors.push(`operator '!' expects Bool, got ${t}`);
        }
        return 'Bool';
      }
      if (!isNumeric(t)) {
        errors.push(`unary '-' expects Nat or Int, got ${t}`);
      }
      return 'Int';
    }
    case 'binary': {
      const lt = inferType(ast.left, symbolTypes, errors, collectionSchemas, customFuncs);
      const rt = inferType(ast.right, symbolTypes, errors, collectionSchemas, customFuncs);
      if (ast.op === '&&' || ast.op === '||' || ast.op === '=>') {
        if (lt !== 'Bool' && lt !== 'Unknown') {
          errors.push(`operator '${ast.op}' left operand expects Bool, got ${lt}`);
        }
        if (rt !== 'Bool' && rt !== 'Unknown') {
          errors.push(`operator '${ast.op}' right operand expects Bool, got ${rt}`);
        }
        return 'Bool';
      }
      if (ast.op === '??') {
        if (!areCompatibleTypes(lt, rt)) {
          errors.push(`operator '??' expects compatible types, got '${lt}' and '${rt}'`);
        }
        return lt !== 'Unknown' ? lt : rt;
      }
      if (['<', '<=', '>', '>='].includes(ast.op)) {
        if (!isNumeric(lt)) errors.push(`operator '${ast.op}' left operand expects Nat or Int, got ${lt}`);
        if (!isNumeric(rt)) errors.push(`operator '${ast.op}' right operand expects Nat or Int, got ${rt}`);
        return 'Bool';
      }
      if (ast.op === '==' || ast.op === '!=') {
        if (!areCompatibleTypes(lt, rt)) {
          errors.push(`operator '${ast.op}' cannot compare '${lt}' with '${rt}'`);
        }
        return 'Bool';
      }
      if (ast.op === '+') {
        if (lt === 'String' || rt === 'String') return 'String';
        if (!isNumeric(lt)) errors.push(`operator '+' left operand expects Nat, Int, or String, got ${lt}`);
        if (!isNumeric(rt)) errors.push(`operator '+' right operand expects Nat, Int, or String, got ${rt}`);
        if (lt === 'Int' || rt === 'Int') return 'Int';
        return 'Nat';
      }
      if (!isNumeric(lt)) errors.push(`operator '${ast.op}' left operand expects Nat or Int, got ${lt}`);
      if (!isNumeric(rt)) errors.push(`operator '${ast.op}' right operand expects Nat or Int, got ${rt}`);
      if (lt === 'Int' || rt === 'Int') return 'Int';
      return 'Nat';
    }
    case 'ternary': {
      const tt = inferType(ast.test, symbolTypes, errors, collectionSchemas, customFuncs);
      if (tt !== 'Bool' && tt !== 'Unknown') {
        errors.push(`ternary condition expects Bool, got ${tt}`);
      }
      const ct = inferType(ast.consequent, symbolTypes, errors, collectionSchemas, customFuncs);
      const at = inferType(ast.alternate, symbolTypes, errors, collectionSchemas, customFuncs);
      if (!areCompatibleTypes(ct, at)) {
        errors.push(`ternary branches have incompatible types '${ct}' and '${at}'`);
      }
      if (ct === 'Int' || at === 'Int') return 'Int';
      return ct !== 'Unknown' ? ct : at;
    }
    case 'member': {
      const ot = inferType(ast.object, symbolTypes, errors, collectionSchemas, customFuncs);
      if (ast.property === 'length') {
        if (ot !== 'String' && ot !== 'List' && ot !== 'Unknown') {
          errors.push(`'.length' expects String or List, got ${ot}`);
        }
        return 'Nat';
      }
      errors.push(`unknown field '.${ast.property}'`);
      return 'Unknown';
    }
    case 'call': {
      // Collection methods: count, sum, avg, any, all, minOf, maxOf
      if (ast.callee.kind === 'member' && AGG_METHODS.has(ast.callee.property)) {
        const prop = ast.callee.property;
        const ot = inferType(ast.callee.object, symbolTypes, errors, collectionSchemas, customFuncs);
        if (ot !== 'List' && ot !== 'Unknown') {
          errors.push(`'.${prop}()' expects List collection, got ${ot}`);
        }
        if (ast.args.length !== 1) {
          errors.push(`'.${prop}()' expects 1 field argument, got ${ast.args.length}`);
          return prop === 'any' || prop === 'all' ? 'Bool' : 'Nat';
        }
        const collName = ast.callee.object.kind === 'ident' ? ast.callee.object.name : '';
        const schema = collectionSchemas[collName]?.schema;
        const fieldArg = ast.args[0];
        const fieldName =
          fieldArg.kind === 'ident'
            ? fieldArg.name
            : fieldArg.kind === 'literal' && fieldArg.valueType === 'string'
              ? String(fieldArg.value)
              : null;
        if (!fieldName) {
          errors.push(`'.${prop}()' expects a field name identifier`);
          return prop === 'any' || prop === 'all' ? 'Bool' : 'Nat';
        }
        if (schema) {
          const fieldDef = schema.find((f) => f.name === fieldName);
          if (!fieldDef) {
            errors.push(`collection '${collName}' has no field '${fieldName}'`);
          } else if ((prop === 'count' || prop === 'any' || prop === 'all' || prop === 'filter') && fieldDef.type !== 'Bool') {
            errors.push(`'.${prop}(${fieldName})' expects a Bool field, got '${fieldDef.type}'`);
          } else if (prop === 'sum' || prop === 'avg' || prop === 'minOf' || prop === 'maxOf') {
            if (fieldDef.type !== 'Nat' && fieldDef.type !== 'Int') {
              errors.push(`'.${prop}(${fieldName})' expects a Nat or Int field, got '${fieldDef.type}'`);
            }
            return fieldDef.type === 'Int' ? 'Int' : 'Nat';
          }
        }
        if (prop === 'filter' || prop === 'map') return 'List';
        return prop === 'any' || prop === 'all' ? 'Bool' : 'Nat';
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

      if (fnName === 'match') {
        if (ast.args.length < 4 || ast.args.length % 2 !== 0) {
          errors.push(`function 'match' expects (value, pat1, res1, ..., fallback) with even argument count >= 4`);
          return 'Unknown';
        }
        const valT = inferType(ast.args[0], symbolTypes, errors, collectionSchemas, customFuncs);
        let resT: InferredType = 'Unknown';
        for (let i = 1; i + 1 < ast.args.length; i += 2) {
          const patT = inferType(ast.args[i], symbolTypes, errors, collectionSchemas, customFuncs);
          if (!areCompatibleTypes(valT, patT)) {
            errors.push(`match pattern #${(i + 1) / 2} type '${patT}' incompatible with scrutinee '${valT}'`);
          }
          const branchT = inferType(ast.args[i + 1], symbolTypes, errors, collectionSchemas, customFuncs);
          if (resT === 'Unknown') resT = branchT;
          else if (!areCompatibleTypes(resT, branchT)) {
            errors.push(`match branch #${(i + 1) / 2} type '${branchT}' incompatible with '${resT}'`);
          } else if (branchT === 'Int') resT = 'Int';
        }
        const fbT = inferType(ast.args[ast.args.length - 1], symbolTypes, errors, collectionSchemas, customFuncs);
        if (resT === 'Unknown') resT = fbT;
        else if (!areCompatibleTypes(resT, fbT)) {
          errors.push(`match fallback type '${fbT}' incompatible with '${resT}'`);
        } else if (fbT === 'Int') resT = 'Int';
        return resT;
      }

      // Collection mutation helpers
      if (fnName === 'push') {
        if (ast.args.length < 1) {
          errors.push(`function 'push' expects at least 1 argument (collection)`);
          return 'List';
        }
        const lt = inferType(ast.args[0], symbolTypes, errors, collectionSchemas, customFuncs);
        if (lt !== 'List' && lt !== 'Unknown') errors.push(`function 'push' argument #1 expects List, got ${lt}`);
        const collName = ast.args[0].kind === 'ident' ? ast.args[0].name : '';
        const schema = collectionSchemas[collName]?.schema;
        if (schema) {
          if (ast.args.length !== schema.length + 1) {
            errors.push(`function 'push(${collName}, ...)' expects ${schema.length} field value(s), got ${ast.args.length - 1}`);
          }
          schema.forEach((f, idx) => {
            if (ast.args[idx + 1]) {
              const ft = inferType(ast.args[idx + 1], symbolTypes, errors, collectionSchemas, customFuncs);
              if (ft !== 'Unknown' && ft !== f.type && !(ft === 'Nat' && f.type === 'Int')) {
                errors.push(`function 'push(${collName}, ...)' field '${f.name}' expects ${f.type}, got ${ft}`);
              }
            }
          });
        } else {
          ast.args.slice(1).forEach((a) => inferType(a, symbolTypes, errors, collectionSchemas, customFuncs));
        }
        return 'List';
      }
      if (fnName === 'pop' || fnName === 'clear' || fnName === 'reverse') {
        if (ast.args.length !== 1) {
          errors.push(`function '${fnName}' expects 1 argument (collection), got ${ast.args.length}`);
        } else {
          const lt = inferType(ast.args[0], symbolTypes, errors, collectionSchemas, customFuncs);
          if (lt !== 'List' && lt !== 'Unknown') errors.push(`function '${fnName}' expects List, got ${lt}`);
        }
        return 'List';
      }
      if (fnName === 'removeAt' || fnName === 'take' || fnName === 'drop') {
        if (ast.args.length !== 2) {
          errors.push(`function '${fnName}' expects 2 arguments (collection, index/count), got ${ast.args.length}`);
        } else {
          const lt = inferType(ast.args[0], symbolTypes, errors, collectionSchemas, customFuncs);
          const it = inferType(ast.args[1], symbolTypes, errors, collectionSchemas, customFuncs);
          if (lt !== 'List' && lt !== 'Unknown') errors.push(`function '${fnName}' argument #1 expects List, got ${lt}`);
          if (!isNumeric(it)) errors.push(`function '${fnName}' argument #2 expects Nat, got ${it}`);
        }
        return 'List';
      }

      const argTypes = ast.args.map((a) => inferType(a, symbolTypes, errors, collectionSchemas, customFuncs));
      // Numeric builtins
      const numericArity: Record<string, number> = {
        min: 2,
        max: 2,
        abs: 1,
        clamp: 3,
        pow: 2,
        gcd: 2,
        sign: 1,
        lerp: 3
      };
      if (fnName && Object.prototype.hasOwnProperty.call(numericArity, fnName)) {
        if (ast.args.length !== numericArity[fnName]) {
          errors.push(`function '${fnName}' expects ${numericArity[fnName]} argument(s), got ${ast.args.length}`);
        }
        argTypes.forEach((at, idx) => {
          if (!isNumeric(at)) errors.push(`function '${fnName}' argument #${idx + 1} expects Nat or Int, got ${at}`);
        });
        if (fnName === 'abs' || fnName === 'gcd') return 'Nat';
        if (fnName === 'sign') return 'Int';
        return argTypes.includes('Int') ? 'Int' : 'Nat';
      }
      if (fnName === 'isEven' || fnName === 'isOdd') {
        if (ast.args.length !== 1) errors.push(`function '${fnName}' expects 1 argument, got ${ast.args.length}`);
        if (argTypes[0] && !isNumeric(argTypes[0])) errors.push(`function '${fnName}' expects Nat or Int, got ${argTypes[0]}`);
        return 'Bool';
      }
      if (fnName === 'between') {
        if (ast.args.length !== 3) errors.push(`function 'between' expects 3 arguments, got ${ast.args.length}`);
        argTypes.forEach((at, idx) => {
          if (!isNumeric(at)) errors.push(`function 'between' argument #${idx + 1} expects Nat or Int, got ${at}`);
        });
        return 'Bool';
      }
      if (fnName === 'implies' || fnName === 'iff' || fnName === 'xor') {
        if (ast.args.length !== 2) errors.push(`function '${fnName}' expects 2 arguments, got ${ast.args.length}`);
        argTypes.forEach((at, idx) => {
          if (at !== 'Bool' && at !== 'Unknown') errors.push(`function '${fnName}' argument #${idx + 1} expects Bool, got ${at}`);
        });
        return 'Bool';
      }
      // String builtins
      if (fnName === 'contains' || fnName === 'startsWith' || fnName === 'endsWith') {
        if (ast.args.length !== 2) errors.push(`function '${fnName}' expects 2 arguments, got ${ast.args.length}`);
        return 'Bool';
      }
      if (fnName === 'toUpper' || fnName === 'toLower' || fnName === 'trim') {
        if (ast.args.length !== 1) errors.push(`function '${fnName}' expects 1 argument, got ${ast.args.length}`);
        return 'String';
      }
      if (fnName === 'replace') {
        if (ast.args.length !== 3) errors.push(`function 'replace' expects 3 arguments, got ${ast.args.length}`);
        return 'String';
      }
      if (fnName === 'slice') {
        if (ast.args.length < 2 || ast.args.length > 3) errors.push(`function 'slice' expects 2 or 3 arguments, got ${ast.args.length}`);
        return 'String';
      }
      if (fnName === 'strConcat') {
        if (ast.args.length !== 2) errors.push(`function 'strConcat' expects 2 arguments, got ${ast.args.length}`);
        return 'String';
      }

      // User-defined Lean 4 `lean_def` function call
      if (fnName && customFuncs[fnName]) {
        const def = customFuncs[fnName];
        if (def.params.length > 0 && ast.args.length !== def.params.length) {
          errors.push(`Lean def '${fnName}' expects ${def.params.length} argument(s), got ${ast.args.length}`);
        }
        def.params.forEach((p, idx) => {
          const at = argTypes[idx];
          if (at && p.type !== 'Unknown' && !areCompatibleTypes(at, p.type)) {
            errors.push(`Lean def '${fnName}' parameter '${p.name}' expects ${p.type}, got ${at}`);
          }
        });
        return def.returnType;
      }

      errors.push(`unknown function '${fnName || 'call'}'`);
      return 'Unknown';
    }
  }
}
