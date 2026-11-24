import type { InferredType, LeanType } from '../types.js';
import type { CollectionSchemaInfo, ExprAst } from './types.js';

function isNumeric(t: InferredType): boolean {
  return t === 'Nat' || t === 'Int' || t === 'Unknown';
}

function areCompatibleTypes(a: InferredType, b: InferredType): boolean {
  if (a === 'Unknown' || b === 'Unknown') return true;
  if (a === b) return true;
  return (a === 'Nat' && b === 'Int') || (a === 'Int' && b === 'Nat');
}

export function inferType(
  ast: ExprAst | null | undefined,
  symbolTypes: Record<string, LeanType | 'List'>,
  errors: string[] = [],
  collectionSchemas: Record<string, CollectionSchemaInfo> = {}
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
      const t = inferType(ast.arg, symbolTypes, errors, collectionSchemas);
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
      const lt = inferType(ast.left, symbolTypes, errors, collectionSchemas);
      const rt = inferType(ast.right, symbolTypes, errors, collectionSchemas);
      if (ast.op === '&&' || ast.op === '||') {
        if (lt !== 'Bool' && lt !== 'Unknown') {
          errors.push(`operator '${ast.op}' left operand expects Bool, got ${lt}`);
        }
        if (rt !== 'Bool' && rt !== 'Unknown') {
          errors.push(`operator '${ast.op}' right operand expects Bool, got ${rt}`);
        }
        return 'Bool';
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
      const tt = inferType(ast.test, symbolTypes, errors, collectionSchemas);
      if (tt !== 'Bool' && tt !== 'Unknown') {
        errors.push(`ternary condition expects Bool, got ${tt}`);
      }
      const ct = inferType(ast.consequent, symbolTypes, errors, collectionSchemas);
      const at = inferType(ast.alternate, symbolTypes, errors, collectionSchemas);
      if (!areCompatibleTypes(ct, at)) {
        errors.push(`ternary branches have incompatible types '${ct}' and '${at}'`);
      }
      if (ct === 'Int' || at === 'Int') return 'Int';
      return ct !== 'Unknown' ? ct : at;
    }
    case 'member': {
      const ot = inferType(ast.object, symbolTypes, errors, collectionSchemas);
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
      // Collection methods: coll.count(field), coll.sum(field)
      if (ast.callee.kind === 'member' && (ast.callee.property === 'count' || ast.callee.property === 'sum')) {
        const ot = inferType(ast.callee.object, symbolTypes, errors, collectionSchemas);
        if (ot !== 'List' && ot !== 'Unknown') {
          errors.push(`'.${ast.callee.property}()' expects List collection, got ${ot}`);
        }
        if (ast.args.length !== 1) {
          errors.push(`'.${ast.callee.property}()' expects 1 field argument, got ${ast.args.length}`);
          return 'Nat';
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
          errors.push(`'.${ast.callee.property}()' expects a field name identifier`);
          return 'Nat';
        }
        if (schema) {
          const fieldDef = schema.find((f) => f.name === fieldName);
          if (!fieldDef) {
            errors.push(`collection '${collName}' has no field '${fieldName}'`);
          } else if (ast.callee.property === 'count' && fieldDef.type !== 'Bool') {
            errors.push(`'.count(${fieldName})' expects a Bool field, got '${fieldDef.type}'`);
          } else if (ast.callee.property === 'sum') {
            if (fieldDef.type !== 'Nat' && fieldDef.type !== 'Int') {
              errors.push(`'.sum(${fieldName})' expects a Nat or Int field, got '${fieldDef.type}'`);
            }
            return fieldDef.type === 'Int' ? 'Int' : 'Nat';
          }
        }
        return 'Nat';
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

      // Collection mutation helpers: push(coll, ...fields), pop(coll), clear(coll), removeAt(coll, idx)
      if (fnName === 'push') {
        if (ast.args.length < 1) {
          errors.push(`function 'push' expects at least 1 argument (collection)`);
          return 'List';
        }
        const lt = inferType(ast.args[0], symbolTypes, errors, collectionSchemas);
        if (lt !== 'List' && lt !== 'Unknown') {
          errors.push(`function 'push' argument #1 expects List, got ${lt}`);
        }
        const collName = ast.args[0].kind === 'ident' ? ast.args[0].name : '';
        const schema = collectionSchemas[collName]?.schema;
        if (schema) {
          if (ast.args.length !== schema.length + 1) {
            errors.push(`function 'push(${collName}, ...)' expects ${schema.length} field value(s), got ${ast.args.length - 1}`);
          }
          schema.forEach((f, idx) => {
            if (ast.args[idx + 1]) {
              const ft = inferType(ast.args[idx + 1], symbolTypes, errors, collectionSchemas);
              if (ft !== 'Unknown' && ft !== f.type && !(ft === 'Nat' && f.type === 'Int')) {
                errors.push(`function 'push(${collName}, ...)' field '${f.name}' expects ${f.type}, got ${ft}`);
              }
            }
          });
        } else {
          ast.args.slice(1).forEach((a) => inferType(a, symbolTypes, errors, collectionSchemas));
        }
        return 'List';
      }
      if (fnName === 'pop' || fnName === 'clear') {
        if (ast.args.length !== 1) {
          errors.push(`function '${fnName}' expects 1 argument (collection), got ${ast.args.length}`);
        } else {
          const lt = inferType(ast.args[0], symbolTypes, errors, collectionSchemas);
          if (lt !== 'List' && lt !== 'Unknown') {
            errors.push(`function '${fnName}' expects List, got ${lt}`);
          }
        }
        return 'List';
      }
      if (fnName === 'removeAt') {
        if (ast.args.length !== 2) {
          errors.push(`function 'removeAt' expects 2 arguments (collection, index), got ${ast.args.length}`);
        } else {
          const lt = inferType(ast.args[0], symbolTypes, errors, collectionSchemas);
          const it = inferType(ast.args[1], symbolTypes, errors, collectionSchemas);
          if (lt !== 'List' && lt !== 'Unknown') errors.push(`function 'removeAt' argument #1 expects List, got ${lt}`);
          if (!isNumeric(it)) errors.push(`function 'removeAt' argument #2 expects Nat, got ${it}`);
        }
        return 'List';
      }

      const argTypes = ast.args.map((a) => inferType(a, symbolTypes, errors, collectionSchemas));
      const expectedArity: Record<string, number> = { min: 2, max: 2, abs: 1, clamp: 3 };
      if (fnName && Object.prototype.hasOwnProperty.call(expectedArity, fnName)) {
        if (ast.args.length !== expectedArity[fnName]) {
          errors.push(`function '${fnName}' expects ${expectedArity[fnName]} argument(s), got ${ast.args.length}`);
        }
        argTypes.forEach((at, idx) => {
          if (!isNumeric(at)) {
            errors.push(`function '${fnName}' argument #${idx + 1} expects Nat or Int, got ${at}`);
          }
        });
        if (fnName === 'abs') return 'Nat';
        return argTypes.includes('Int') ? 'Int' : 'Nat';
      }
      errors.push(`unknown function '${fnName || 'call'}'`);
      return 'Unknown';
    }
  }
}
