/**
 * True AST-Based Expression Analyzer, Rewriter & Precedence-Aware Pretty-Printer
 * Built directly on top of LeanUI's `ExprEngine` (`parse` / `parseActionAssignments` / `ExprAst`).
 *
 * Unlike regex replacements, every transformation operates on the parsed AST so:
 *  - String literals ("count") and object member properties (item.count) are NEVER corrupted.
 *  - Inlined expressions receive minimal, mathematically exact parentheses based on operator precedence.
 *  - Boolean negation applies true De Morgan's Laws and relational operator flips.
 *  - Algebraic & boolean simplification folds constants and eliminates redundant identities.
 */
import { parseActionAssignments } from '../expr/actions.js';
import { parse } from '../expr/parser.js';
import type { ExprAst } from '../expr/types.js';

const BIN_PREC: Record<string, number> = {
  '=>': 1,
  '??': 2,
  '||': 3,
  '&&': 4,
  '==': 5,
  '!=': 5,
  '<': 6,
  '<=': 6,
  '>': 6,
  '>=': 6,
  '+': 7,
  '-': 7,
  '*': 8,
  '/': 8,
  '%': 8,
  '**': 9
};

function getPrec(ast: ExprAst): number {
  switch (ast.kind) {
    case 'ternary':
      return 0;
    case 'binary':
      return BIN_PREC[ast.op] ?? 5;
    case 'unary':
      return 10;
    case 'member':
    case 'call':
      return 11;
    case 'ident':
    case 'literal':
      return 12;
  }
}

export function printExprAst(ast: ExprAst, parentPrec = -1): string {
  const myPrec = getPrec(ast);
  let out: string;
  switch (ast.kind) {
    case 'literal':
      if (ast.valueType === 'string') out = JSON.stringify(ast.value);
      else out = String(ast.value);
      break;
    case 'ident':
      out = ast.name;
      break;
    case 'unary': {
      const argStr = printExprAst(ast.arg, myPrec);
      out = `${ast.op}${argStr}`;
      break;
    }
    case 'binary': {
      const leftStr = printExprAst(ast.left, myPrec);
      const rightMin = ast.op === '**' || ast.op === '=>' ? myPrec : myPrec + 1;
      const rightStr = printExprAst(ast.right, rightMin);
      out = `${leftStr} ${ast.op} ${rightStr}`;
      break;
    }
    case 'ternary': {
      const t = printExprAst(ast.test, 1);
      const c = printExprAst(ast.consequent, 0);
      const a = printExprAst(ast.alternate, 0);
      out = `${t} ? ${c} : ${a}`;
      break;
    }
    case 'member': {
      const obj = printExprAst(ast.object, 11);
      out = `${obj}.${ast.property}`;
      break;
    }
    case 'call': {
      const callee = printExprAst(ast.callee, 11);
      const args = ast.args.map((a) => printExprAst(a, -1)).join(', ');
      out = `${callee}(${args})`;
      break;
    }
  }
  return myPrec < parentPrec ? `(${out})` : out;
}

export function astEquals(a: ExprAst, b: ExprAst): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'literal':
      return b.kind === 'literal' && a.valueType === b.valueType && a.value === b.value;
    case 'ident':
      return b.kind === 'ident' && a.name === b.name;
    case 'unary':
      return b.kind === 'unary' && a.op === b.op && astEquals(a.arg, b.arg);
    case 'binary':
      return b.kind === 'binary' && a.op === b.op && astEquals(a.left, b.left) && astEquals(a.right, b.right);
    case 'ternary':
      return (
        b.kind === 'ternary' &&
        astEquals(a.test, b.test) &&
        astEquals(a.consequent, b.consequent) &&
        astEquals(a.alternate, b.alternate)
      );
    case 'member':
      return b.kind === 'member' && a.property === b.property && astEquals(a.object, b.object);
    case 'call':
      return (
        b.kind === 'call' &&
        astEquals(a.callee, b.callee) &&
        a.args.length === b.args.length &&
        a.args.every((arg, i) => astEquals(arg, b.args[i]))
      );
  }
}

export function mapExprAst(ast: ExprAst, fn: (node: ExprAst) => ExprAst): ExprAst {
  let mapped: ExprAst;
  switch (ast.kind) {
    case 'literal':
    case 'ident':
      mapped = ast;
      break;
    case 'unary':
      mapped = { ...ast, arg: mapExprAst(ast.arg, fn) };
      break;
    case 'binary':
      mapped = { ...ast, left: mapExprAst(ast.left, fn), right: mapExprAst(ast.right, fn) };
      break;
    case 'ternary':
      mapped = {
        ...ast,
        test: mapExprAst(ast.test, fn),
        consequent: mapExprAst(ast.consequent, fn),
        alternate: mapExprAst(ast.alternate, fn)
      };
      break;
    case 'member':
      // IMPORTANT: Only traverse object; never mutate member property name as a standalone variable!
      mapped = { ...ast, object: mapExprAst(ast.object, fn) };
      break;
    case 'call':
      mapped = {
        ...ast,
        callee: mapExprAst(ast.callee, fn),
        args: ast.args.map((a) => mapExprAst(a, fn))
      };
      break;
  }
  return fn(mapped);
}

/**
 * Scope-aware AST identifier rename for both expressions (`count + 1`) and
 * multi-statement Action assignments (`count = Math.min(maxLimit, count + 1); active = true`).
 */
export function renameIdentInExprAst(
  expr: string,
  oldName: string,
  newName: string,
  isAction = false
): { expr: string; count: number; changed: boolean } {
  const src = expr.trim();
  if (!src || !oldName || !newName || oldName === newName) {
    return { expr, count: 0, changed: false };
  }

  // Handle Action assignments (`lhs = rhs; lhs2 = rhs2`)
  if (isAction || /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)/.test(src)) {
    const assignments = parseActionAssignments(src);
    if (assignments.length > 0) {
      let count = 0;
      const rewritten = assignments.map((a) => {
        const nextField = a.field === oldName ? (count++, newName) : a.field;
        const nextAst = mapExprAst(a.ast, (node) => {
          if (node.kind === 'ident' && node.name === oldName) {
            count++;
            return { kind: 'ident', name: newName };
          }
          return node;
        });
        return `${nextField} = ${printExprAst(nextAst)}`;
      });
      const out = rewritten.join('; ');
      return { expr: out, count, changed: count > 0 && out !== expr };
    }
  }

  try {
    const ast = parse(src);
    let count = 0;
    const nextAst = mapExprAst(ast, (node) => {
      if (node.kind === 'ident' && node.name === oldName) {
        count++;
        return { kind: 'ident', name: newName };
      }
      return node;
    });
    const out = printExprAst(nextAst);
    return { expr: out, count, changed: count > 0 && out !== expr };
  } catch {
    return { expr, count: 0, changed: false };
  }
}

/**
 * AST-safe substitution of an identifier with a full replacement expression
 * (automatically inserts minimal parentheses only when precedence requires them).
 */
export function substituteIdentInExprAst(
  expr: string,
  ident: string,
  replacementExpr: string,
  isAction = false
): { expr: string; count: number; changed: boolean } {
  const src = expr.trim();
  if (!src || !ident || !replacementExpr.trim()) {
    return { expr, count: 0, changed: false };
  }
  let repAst: ExprAst;
  try {
    repAst = parse(replacementExpr.trim());
  } catch {
    return { expr, count: 0, changed: false };
  }

  if (isAction || /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)/.test(src)) {
    const assignments = parseActionAssignments(src);
    if (assignments.length > 0) {
      let count = 0;
      const rewritten = assignments.map((a) => {
        const nextAst = mapExprAst(a.ast, (node) => {
          if (node.kind === 'ident' && node.name === ident) {
            count++;
            return repAst;
          }
          return node;
        });
        return `${a.field} = ${printExprAst(nextAst)}`;
      });
      const out = rewritten.join('; ');
      return { expr: out, count, changed: count > 0 };
    }
  }

  try {
    const ast = parse(src);
    let count = 0;
    const nextAst = mapExprAst(ast, (node) => {
      if (node.kind === 'ident' && node.name === ident) {
        count++;
        return repAst;
      }
      return node;
    });
    return { expr: printExprAst(nextAst), count, changed: count > 0 };
  } catch {
    return { expr, count: 0, changed: false };
  }
}

/**
 * Extracts all structural AST matches of `subExpr` inside `expr` and replaces them with `newIdent`.
 */
export function extractSubExprAst(
  expr: string,
  subExpr: string,
  newIdent: string,
  isAction = false
): { expr: string; count: number; changed: boolean } {
  const src = expr.trim();
  const targetStr = subExpr.trim();
  if (!src || !targetStr || !newIdent) return { expr, count: 0, changed: false };

  let targetAst: ExprAst;
  try {
    targetAst = parse(targetStr);
  } catch {
    return { expr, count: 0, changed: false };
  }

  if (isAction || /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)/.test(src)) {
    const assignments = parseActionAssignments(src);
    if (assignments.length > 0) {
      let count = 0;
      const rewritten = assignments.map((a) => {
        const nextAst = mapExprAst(a.ast, (node) => {
          if (astEquals(node, targetAst)) {
            count++;
            return { kind: 'ident', name: newIdent };
          }
          return node;
        });
        return `${a.field} = ${printExprAst(nextAst)}`;
      });
      return { expr: rewritten.join('; '), count, changed: count > 0 };
    }
  }

  try {
    const ast = parse(src);
    let count = 0;
    const nextAst = mapExprAst(ast, (node) => {
      if (astEquals(node, targetAst)) {
        count++;
        return { kind: 'ident', name: newIdent };
      }
      return node;
    });
    return { expr: printExprAst(nextAst), count, changed: count > 0 };
  } catch {
    return { expr, count: 0, changed: false };
  }
}

/**
 * Discovers non-trivial extractable sub-expressions from an expression's AST.
 */
export function listExtractableSubExprs(expr: string, isAction = false): string[] {
  const src = expr.trim();
  if (!src) return [];
  const candidates: string[] = [];
  const seen = new Set<string>();

  const visit = (node: ExprAst, isRoot: boolean) => {
    if (!isRoot && (node.kind === 'binary' || node.kind === 'call' || node.kind === 'ternary')) {
      const s = printExprAst(node);
      if (!seen.has(s) && s.length >= 3) {
        seen.add(s);
        candidates.push(s);
      }
    }
    switch (node.kind) {
      case 'unary':
        visit(node.arg, false);
        break;
      case 'binary':
        visit(node.left, false);
        visit(node.right, false);
        break;
      case 'ternary':
        visit(node.test, false);
        visit(node.consequent, false);
        visit(node.alternate, false);
        break;
      case 'member':
        visit(node.object, false);
        break;
      case 'call':
        node.args.forEach((a) => visit(a, false));
        break;
      default:
        break;
    }
  };

  if (isAction || /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)/.test(src)) {
    const assignments = parseActionAssignments(src);
    for (const a of assignments) {
      const fullRhs = printExprAst(a.ast);
      if (a.ast.kind !== 'ident' && a.ast.kind !== 'literal' && !seen.has(fullRhs)) {
        seen.add(fullRhs);
        candidates.push(fullRhs);
      }
      visit(a.ast, true);
    }
    return candidates.slice(0, 8);
  }

  try {
    const ast = parse(src);
    visit(ast, true);
    if (candidates.length === 0 && ast.kind !== 'ident' && ast.kind !== 'literal') {
      candidates.push(printExprAst(ast));
    }
  } catch {
    // ignore invalid partial expressions
  }
  return candidates.slice(0, 8);
}

const FLIP_REL: Record<string, string> = {
  '<': '>=',
  '<=': '>',
  '>': '<=',
  '>=': '<',
  '==': '!=',
  '!=': '=='
};

function negateAst(ast: ExprAst): ExprAst {
  if (ast.kind === 'unary' && ast.op === '!') return ast.arg;
  if (ast.kind === 'literal' && ast.valueType === 'boolean') {
    return { kind: 'literal', valueType: 'boolean', value: !ast.value };
  }
  if (ast.kind === 'binary') {
    if (FLIP_REL[ast.op]) {
      return { kind: 'binary', op: FLIP_REL[ast.op], left: ast.left, right: ast.right };
    }
    if (ast.op === '&&') {
      return { kind: 'binary', op: '||', left: negateAst(ast.left), right: negateAst(ast.right) };
    }
    if (ast.op === '||') {
      return { kind: 'binary', op: '&&', left: negateAst(ast.left), right: negateAst(ast.right) };
    }
  }
  return { kind: 'unary', op: '!', arg: ast };
}

/**
 * Negates a boolean expression using De Morgan's Laws and relational operator flipping.
 */
export function invertBooleanExprAst(expr: string): { expr: string; changed: boolean } {
  const src = expr.trim();
  if (!src) return { expr, changed: false };
  try {
    const ast = parse(src);
    const inv = negateAst(ast);
    const out = printExprAst(inv);
    return { expr: out, changed: out !== src };
  } catch {
    return { expr, changed: false };
  }
}

function simplifyNode(node: ExprAst): ExprAst {
  if (node.kind === 'unary') {
    if (node.op === '!' && node.arg.kind === 'unary' && node.arg.op === '!') {
      return node.arg.arg;
    }
    if (node.op === '!' && node.arg.kind === 'literal' && node.arg.valueType === 'boolean') {
      return { kind: 'literal', valueType: 'boolean', value: !node.arg.value };
    }
    if (node.op === '-' && node.arg.kind === 'unary' && node.arg.op === '-') {
      return node.arg.arg;
    }
    if (node.op === '-' && node.arg.kind === 'literal' && node.arg.valueType === 'number') {
      return { kind: 'literal', valueType: 'number', value: -(node.arg.value as number) };
    }
    return node;
  }

  if (node.kind === 'binary') {
    const { op, left, right } = node;
    // Constant folding on numeric literals
    if (left.kind === 'literal' && right.kind === 'literal' && left.valueType === 'number' && right.valueType === 'number') {
      const a = left.value as number;
      const b = right.value as number;
      if (op === '+') return { kind: 'literal', valueType: 'number', value: a + b };
      if (op === '-') return { kind: 'literal', valueType: 'number', value: a - b };
      if (op === '*') return { kind: 'literal', valueType: 'number', value: a * b };
      if (op === '/' && b !== 0 && Number.isInteger(a / b)) return { kind: 'literal', valueType: 'number', value: a / b };
      if (op === '==') return { kind: 'literal', valueType: 'boolean', value: a === b };
      if (op === '!=') return { kind: 'literal', valueType: 'boolean', value: a !== b };
      if (op === '<') return { kind: 'literal', valueType: 'boolean', value: a < b };
      if (op === '<=') return { kind: 'literal', valueType: 'boolean', value: a <= b };
      if (op === '>') return { kind: 'literal', valueType: 'boolean', value: a > b };
      if (op === '>=') return { kind: 'literal', valueType: 'boolean', value: a >= b };
    }
    // Algebraic identities
    if (op === '+' && right.kind === 'literal' && right.value === 0) return left;
    if (op === '+' && left.kind === 'literal' && left.value === 0) return right;
    if (op === '-' && right.kind === 'literal' && right.value === 0) return left;
    if (op === '*' && right.kind === 'literal' && right.value === 1) return left;
    if (op === '*' && left.kind === 'literal' && left.value === 1) return right;
    if (op === '*' && ((right.kind === 'literal' && right.value === 0) || (left.kind === 'literal' && left.value === 0))) {
      return { kind: 'literal', valueType: 'number', value: 0 };
    }
    // Boolean identities
    if (op === '&&' && left.kind === 'literal' && left.value === true) return right;
    if (op === '&&' && right.kind === 'literal' && right.value === true) return left;
    if (op === '&&' && ((left.kind === 'literal' && left.value === false) || (right.kind === 'literal' && right.value === false))) {
      return { kind: 'literal', valueType: 'boolean', value: false };
    }
    if (op === '||' && left.kind === 'literal' && left.value === false) return right;
    if (op === '||' && right.kind === 'literal' && right.value === false) return left;
    if (op === '||' && ((left.kind === 'literal' && left.value === true) || (right.kind === 'literal' && right.value === true))) {
      return { kind: 'literal', valueType: 'boolean', value: true };
    }
    if ((op === '==' || op === '<=' || op === '>=') && astEquals(left, right)) {
      return { kind: 'literal', valueType: 'boolean', value: true };
    }
    if (op === '!=' && astEquals(left, right)) {
      return { kind: 'literal', valueType: 'boolean', value: false };
    }
    if (op === '==' && right.kind === 'literal' && right.value === true) return left;
    if (op === '==' && right.kind === 'literal' && right.value === false) return negateAst(left);
    return node;
  }

  if (node.kind === 'ternary') {
    if (node.test.kind === 'literal' && node.test.valueType === 'boolean') {
      return node.test.value ? node.consequent : node.alternate;
    }
    if (astEquals(node.consequent, node.alternate)) {
      return node.consequent;
    }
  }

  return node;
}

/**
 * Applies algebraic & boolean AST simplification + canonical formatting.
 */
export function simplifyExprAst(expr: string, isAction = false): { expr: string; changed: boolean } {
  const src = expr.trim();
  if (!src) return { expr, changed: false };

  if (isAction || /^[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)/.test(src)) {
    const assignments = parseActionAssignments(src);
    if (assignments.length > 0) {
      const rewritten = assignments.map((a) => {
        const simplified = mapExprAst(a.ast, simplifyNode);
        return `${a.field} = ${printExprAst(simplified)}`;
      });
      const out = rewritten.join('; ');
      return { expr: out, changed: out !== src };
    }
  }

  try {
    const ast = parse(src);
    const simplified = mapExprAst(ast, simplifyNode);
    const out = printExprAst(simplified);
    return { expr: out, changed: out !== src };
  } catch {
    return { expr, changed: false };
  }
}

/**
 * Rewrites view template interpolations `{oldName}` and `{oldName + 1}` safely via AST!
 */
export function renameIdentInTemplateText(
  text: string,
  oldName: string,
  newName: string
): { text: string; count: number; changed: boolean } {
  if (!text || !oldName || !newName || oldName === newName) {
    return { text, count: 0, changed: false };
  }
  let count = 0;
  const out = text.replace(/\{([^}]+)\}/g, (full, inner: string) => {
    const trimmed = inner.trim();
    if (trimmed === oldName) {
      count++;
      return `{${newName}}`;
    }
    const r = renameIdentInExprAst(trimmed, oldName, newName, false);
    if (r.changed) {
      count += r.count;
      return `{${r.expr}}`;
    }
    return full;
  });
  return { text: out, count, changed: count > 0 };
}
