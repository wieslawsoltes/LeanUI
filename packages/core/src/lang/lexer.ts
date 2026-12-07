/**
 * LeanUI Graph Language (`.lui`) Lexer with exact 0-based LSP line/character spans.
 * Zero external dependencies. Supports `--` and `//` line comments, `/* ... *\/` and `/- ... -/`
 * block comments, escaped double-quoted strings, signed numbers, `@` decorators, and `->` wires.
 */
import {
  LUI_KEYWORDS,
  makePos,
  makeSpan,
  type LuiDiagnostic,
  type LuiToken
} from './ast.js';

export interface LuiLexResult {
  tokens: LuiToken[];
  comments: LuiToken[];
  diagnostics: LuiDiagnostic[];
  lineStarts: number[];
}

export function computeLineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

export function offsetToPosition(lineStarts: number[], offset: number): { line: number; character: number; offset: number } {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) lo = mid + 1;
    else hi = mid - 1;
  }
  const line = Math.max(0, hi);
  return { line, character: Math.max(0, offset - lineStarts[line]), offset };
}

export function positionToOffset(lineStarts: number[], line: number, character: number, sourceLength: number): number {
  const clampedLine = Math.max(0, Math.min(line, lineStarts.length - 1));
  const base = lineStarts[clampedLine] ?? 0;
  return Math.max(0, Math.min(sourceLength, base + Math.max(0, character)));
}

function isIdentStart(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
}

function isIdentPart(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return isIdentStart(ch) || (c >= 48 && c <= 57) || c === 45; // allow `-` inside identifiers only when not followed by `>`
}

function isDigit(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return c >= 48 && c <= 57;
}

export function tokenizeLui(source: string): LuiLexResult {
  const tokens: LuiToken[] = [];
  const comments: LuiToken[] = [];
  const diagnostics: LuiDiagnostic[] = [];
  const lineStarts = computeLineStarts(source);

  let i = 0;
  let line = 0;
  let col = 0;
  const n = source.length;

  const curPos = () => makePos(line, col, i);
  const advance = (): string => {
    const ch = source[i++];
    if (ch === '\n') {
      line++;
      col = 0;
    } else {
      col++;
    }
    return ch;
  };

  while (i < n) {
    const ch = source[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance();
      continue;
    }

    const start = curPos();

    // Line comments: `-- ...` or `// ...`
    if ((ch === '-' && source[i + 1] === '-') || (ch === '/' && source[i + 1] === '/')) {
      advance();
      advance();
      let text = '';
      while (i < n && source[i] !== '\n') {
        text += advance();
      }
      const end = curPos();
      comments.push({
        kind: 'comment',
        value: text.trim(),
        raw: source.slice(start.offset, end.offset),
        span: makeSpan(start, end)
      });
      continue;
    }

    // Block comments: `/* ... */` or Lean-style `/- ... -/`
    if ((ch === '/' && source[i + 1] === '*') || (ch === '/' && source[i + 1] === '-')) {
      const closeChar = source[i + 1];
      advance();
      advance();
      let closed = false;
      while (i < n) {
        if (source[i] === closeChar && source[i + 1] === '/') {
          advance();
          advance();
          closed = true;
          break;
        }
        advance();
      }
      const end = curPos();
      if (!closed) {
        diagnostics.push({
          code: 'LUI001',
          severity: 'error',
          message: `Unterminated block comment`,
          span: makeSpan(start, end)
        });
      }
      comments.push({
        kind: 'comment',
        value: source.slice(start.offset + 2, closed ? end.offset - 2 : end.offset).trim(),
        raw: source.slice(start.offset, end.offset),
        span: makeSpan(start, end)
      });
      continue;
    }

    // Wire arrow `->`
    if (ch === '-' && source[i + 1] === '>') {
      advance();
      advance();
      tokens.push({ kind: 'arrow', value: '->', raw: '->', span: makeSpan(start, curPos()) });
      continue;
    }

    // Assign `:=` or `=`
    if (ch === ':' && source[i + 1] === '=') {
      advance();
      advance();
      tokens.push({ kind: 'assign', value: ':=', raw: ':=', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === '=') {
      advance();
      tokens.push({ kind: 'assign', value: '=', raw: '=', span: makeSpan(start, curPos()) });
      continue;
    }

    // Single-char punctuation
    if (ch === ':') {
      advance();
      tokens.push({ kind: 'colon', value: ':', raw: ':', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === ',') {
      advance();
      tokens.push({ kind: 'comma', value: ',', raw: ',', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === '.') {
      advance();
      tokens.push({ kind: 'dot', value: '.', raw: '.', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === '{') {
      advance();
      tokens.push({ kind: 'lbrace', value: '{', raw: '{', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === '}') {
      advance();
      tokens.push({ kind: 'rbrace', value: '}', raw: '}', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === '[') {
      advance();
      tokens.push({ kind: 'lbracket', value: '[', raw: '[', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === ']') {
      advance();
      tokens.push({ kind: 'rbracket', value: ']', raw: ']', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === '(') {
      advance();
      tokens.push({ kind: 'lparen', value: '(', raw: '(', span: makeSpan(start, curPos()) });
      continue;
    }
    if (ch === ')') {
      advance();
      tokens.push({ kind: 'rparen', value: ')', raw: ')', span: makeSpan(start, curPos()) });
      continue;
    }

    // Decorator `@id`, `@size`, `@cat`, or coordinate shorthand `@(x, y)`
    if (ch === '@') {
      advance();
      let name = '';
      if (i < n && isIdentStart(source[i])) {
        while (i < n && isIdentPart(source[i]) && !(source[i] === '-' && source[i + 1] === '>')) {
          name += advance();
        }
      }
      const end = curPos();
      tokens.push({
        kind: 'decorator',
        value: name || 'pos',
        raw: source.slice(start.offset, end.offset),
        span: makeSpan(start, end)
      });
      continue;
    }

    // Double-quoted string literal (supports `\n`, `\t`, `\"`, `\\`, `\r`, `\uXXXX`)
    if (ch === '"') {
      advance();
      let val = '';
      let closed = false;
      while (i < n) {
        const c = advance();
        if (c === '"') {
          closed = true;
          break;
        }
        if (c === '\\' && i < n) {
          const esc = advance();
          if (esc === 'n') val += '\n';
          else if (esc === 'r') val += '\r';
          else if (esc === 't') val += '\t';
          else if (esc === '"') val += '"';
          else if (esc === '\\') val += '\\';
          else if (esc === 'u' && i + 4 <= n) {
            const hex = source.slice(i, i + 4);
            if (/^[0-9a-fA-F]{4}$/.test(hex)) {
              for (let k = 0; k < 4; k++) advance();
              val += String.fromCharCode(parseInt(hex, 16));
            } else {
              val += '\\u';
            }
          } else {
            val += esc;
          }
        } else {
          val += c;
        }
      }
      const end = curPos();
      if (!closed) {
        diagnostics.push({
          code: 'LUI001',
          severity: 'error',
          message: 'Unterminated string literal',
          span: makeSpan(start, end)
        });
      }
      tokens.push({
        kind: 'string',
        value: val,
        raw: source.slice(start.offset, end.offset),
        span: makeSpan(start, end)
      });
      continue;
    }

    // Signed or unsigned number literal (integer or float)
    if (isDigit(ch) || (ch === '-' && i + 1 < n && isDigit(source[i + 1]))) {
      let rawNum = '';
      if (ch === '-') rawNum += advance();
      while (i < n && isDigit(source[i])) rawNum += advance();
      if (i < n && source[i] === '.' && i + 1 < n && isDigit(source[i + 1])) {
        rawNum += advance();
        while (i < n && isDigit(source[i])) rawNum += advance();
      }
      if (i < n && (source[i] === 'e' || source[i] === 'E')) {
        rawNum += advance();
        if (i < n && (source[i] === '+' || source[i] === '-')) rawNum += advance();
        while (i < n && isDigit(source[i])) rawNum += advance();
      }
      const end = curPos();
      tokens.push({ kind: 'number', value: rawNum, raw: rawNum, span: makeSpan(start, end) });
      continue;
    }

    // Identifiers and keywords
    if (isIdentStart(ch)) {
      let ident = '';
      while (i < n && isIdentPart(source[i])) {
        if (source[i] === '-' && source[i + 1] === '>') break;
        if (source[i] === '-' && source[i + 1] === '-') break;
        ident += advance();
      }
      const end = curPos();
      if (ident === 'true' || ident === 'false') {
        tokens.push({ kind: 'boolean', value: ident, raw: ident, span: makeSpan(start, end) });
      } else if (ident === 'null') {
        tokens.push({ kind: 'null', value: 'null', raw: 'null', span: makeSpan(start, end) });
      } else if (LUI_KEYWORDS.has(ident)) {
        tokens.push({ kind: 'keyword', value: ident, raw: ident, span: makeSpan(start, end) });
      } else {
        tokens.push({ kind: 'ident', value: ident, raw: ident, span: makeSpan(start, end) });
      }
      continue;
    }

    // Any other punctuation / symbol token (kept for shorthand expression capture & error reporting)
    const bad = advance();
    const end = curPos();
    tokens.push({ kind: 'unknown', value: bad, raw: bad, span: makeSpan(start, end) });
  }

  const eofPos = curPos();
  tokens.push({ kind: 'eof', value: '', raw: '', span: makeSpan(eofPos, eofPos) });

  return { tokens, comments, diagnostics, lineStarts };
}
