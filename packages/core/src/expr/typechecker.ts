import type { InferredType, LeanType } from '../types.js';
import type { ExprAst } from './types.js';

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
  symbolTypes: Record<string, LeanType>,
  errors: string[] = []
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
      const t = inferType(ast.arg, symbolTypes, errors);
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
      const lt = inferType(ast.left, symbolTypes, errors);
      const rt = inferType(ast.right, symbolTypes, errors);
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
      // -, *, /, %
      if (!isNumeric(lt)) errors.push(`operator '${ast.op}' left operand expects Nat or Int, got ${lt}`);
      if (!isNumeric(rt)) errors.push(`operator '${ast.op}' right operand expects Nat or Int, got ${rt}`);
      if (lt === 'Int' || rt === 'Int') return 'Int';
      return 'Nat';
    }
    case 'ternary': {
      const tt = inferType(ast.test, symbolTypes, errors);
      if (tt !== 'Bool' && tt !== 'Unknown') {
        errors.push(`ternary condition expects Bool, got ${tt}`);
      }
      const ct = inferType(ast.consequent, symbolTypes, errors);
      const at = inferType(ast.alternate, symbolTypes, errors);
      if (!areCompatibleTypes(ct, at)) {
        errors.push(`ternary branches have incompatible types '${ct}' and '${at}'`);
      }
      if (ct === 'Int' || at === 'Int') return 'Int';
      return ct !== 'Unknown' ? ct : at;
    }
    case 'member': {
      const ot = inferType(ast.object, symbolTypes, errors);
      if (ast.property === 'length') {
        if (ot !== 'String' && ot !== 'Unknown') {
          errors.push(`'.length' expects String, got ${ot}`);
        }
        return 'Nat';
      }
      errors.push(`unknown field '.${ast.property}'`);
      return 'Unknown';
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
      const argTypes = ast.args.map((a) => inferType(a, symbolTypes, errors));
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
