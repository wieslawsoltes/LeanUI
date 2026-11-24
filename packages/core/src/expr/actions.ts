import { parse } from './parser.js';
import type { ActionAssignment } from './types.js';

function splitStatementsOutsideQuotes(src: string): string[] {
  const stmts: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < src.length) {
        current += src[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ';') {
      const trimmed = current.trim();
      if (trimmed) stmts.push(trimmed);
      current = '';
      continue;
    }
    current += ch;
  }

  const tail = current.trim();
  if (tail) stmts.push(tail);
  return stmts;
}

function findAssignmentEquals(stmt: string): number {
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < stmt.length; i++) {
    const ch = stmt[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '=') {
      const prev = stmt[i - 1];
      const next = stmt[i + 1];
      if (prev !== '!' && prev !== '<' && prev !== '>' && prev !== '=' && next !== '=') {
        return i;
      }
    }
  }
  return -1;
}

export function parseActionAssignments(exprStr: string): ActionAssignment[] {
  const raw = String(exprStr || '').trim();
  if (!raw) return [];
  const stmts = splitStatementsOutsideQuotes(raw);

  return stmts.map((stmt) => {
    const eqIdx = findAssignmentEquals(stmt);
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
