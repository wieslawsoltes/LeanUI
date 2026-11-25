import type { Token } from './types.js';

export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const src = String(input || '');

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literals
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let val = '';
      i++;
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\' && i + 1 < src.length) {
          i++;
          val += src[i] === 'n' ? '\n' : src[i];
        } else {
          val += src[i];
        }
        i++;
      }
      if (src[i] !== quote) throw new Error('Unterminated string literal');
      i++;
      tokens.push({ type: 'string', value: val });
      continue;
    }

    // Integer numeric literals (Nat / Int)
    if (/[0-9]/.test(ch)) {
      let num = '';
      while (i < src.length && /[0-9]/.test(src[i])) num += src[i++];
      if (src[i] === '.') {
        throw new Error(`Floating-point literal '${num}.' is not supported (LeanUI supports Nat and Int)`);
      }
      const parsed = Number(num);
      if (!Number.isSafeInteger(parsed)) {
        throw new Error(`Numeric literal '${num}' exceeds safe integer range`);
      }
      tokens.push({ type: 'number', value: parsed });
      continue;
    }

    // Identifiers & booleans
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) id += src[i++];
      if (id === 'true' || id === 'false') {
        tokens.push({ type: 'boolean', value: id === 'true' });
      } else {
        tokens.push({ type: 'ident', value: id });
      }
      continue;
    }

    // Unicode formal logic & math aliases (Lean 4 friendly!)
    const unicodeMap: Record<string, { type: 'op' | 'punc'; value: string }> = {
      '≤': { type: 'op', value: '<=' },
      '≥': { type: 'op', value: '>=' },
      '≠': { type: 'op', value: '!=' },
      '∧': { type: 'op', value: '&&' },
      '∨': { type: 'op', value: '||' },
      '¬': { type: 'punc', value: '!' },
      '→': { type: 'op', value: '=>' }
    };
    if (unicodeMap[ch]) {
      tokens.push(unicodeMap[ch]);
      i++;
      continue;
    }

    // Multi-char operators
    const three = src.slice(i, i + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ type: 'op', value: three === '===' ? '==' : '!=' });
      i += 3;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '&&', '||', '=>', '??', '**'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    // Single-char operators & punctuation
    if ('+-*/%<>!?:(),.'.includes(ch)) {
      tokens.push({ type: 'punc', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character '${ch}'`);
  }

  tokens.push({ type: 'eof', value: null });
  return tokens;
}
