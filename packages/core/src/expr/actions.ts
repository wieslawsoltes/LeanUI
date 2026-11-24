import { parse } from './parser.js';
import type { ActionAssignment } from './types.js';

export function parseActionAssignments(exprStr: string): ActionAssignment[] {
  const raw = String(exprStr || '').trim();
  if (!raw) return [];
  const stmts = raw
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  return stmts.map((stmt) => {
    const eqIdx = stmt.indexOf('=');
    if (eqIdx === -1) {
      throw new Error(`Expected assignment 'field = expr' in '${stmt}'`);
    }
    const field = stmt.slice(0, eqIdx).trim();
    const rhs = stmt.slice(eqIdx + 1).trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(field)) {
      throw new Error(`Invalid target state field '${field}'`);
    }
    const ast = parse(rhs);
    return { field, rhs, ast };
  });
}
