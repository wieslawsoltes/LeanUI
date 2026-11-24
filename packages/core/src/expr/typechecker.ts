import type { InferredType, LeanType } from '../types.js';
import type { ExprAst } from './types.js';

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
      if (['<', '<=', '>', '>=', '==', '!='].includes(ast.op)) {
        return 'Bool';
      }
      if (ast.op === '+' && (lt === 'String' || rt === 'String')) return 'String';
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
      if (fnName && ['min', 'max', 'abs', 'clamp'].includes(fnName)) {
        return argTypes.includes('Int') ? 'Int' : 'Nat';
      }
      errors.push(`unknown function '${fnName || 'call'}'`);
      return 'Unknown';
    }
  }
}
