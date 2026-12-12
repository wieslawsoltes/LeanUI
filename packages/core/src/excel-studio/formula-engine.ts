/**
 * Pure-TypeScript Microsoft Excel Formula Parser, Dependency DAG Builder,
 * Cycle Detector & Live Recalculation Engine (Zero DOM Dependencies).
 *
 * Supports A1/Range/Cross-Sheet refs, Named Ranges, arithmetic/comparison/concat operators,
 * 25+ standard Excel functions (SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTIF, SUMIF,
 * PRODUCT, MEDIAN, IF, AND, OR, NOT, IFERROR, ROUND, ABS, FLOOR, CEIL, SQRT, POWER, MOD,
 * CONCAT, LEN, UPPER, LOWER, TRIM, LEFT, RIGHT, VLOOKUP, INDEX, MATCH), and number formatting.
 */
import type {
  ExcelCell,
  ExcelConditionalFormatRule,
  ExcelEvaluatedCell,
  ExcelEvaluatedWorkbook,
  ExcelFormulaError,
  ExcelNumberFormat,
  ExcelSheet,
  ExcelWorkbook
} from './types.js';

export function colIndexToLetter(col: number): string {
  let n = col + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function letterToColIndex(letters: string): number {
  const s = letters.toUpperCase();
  let col = 0;
  for (let i = 0; i < s.length; i++) {
    col = col * 26 + (s.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function toA1(row: number, col: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

export function parseA1(ref: string): { row: number; col: number } | null {
  const m = ref.trim().replace(/\$/g, '').match(/^([A-Z]+)(\d+)$/i);
  if (!m) return null;
  const col = letterToColIndex(m[1]);
  const row = parseInt(m[2], 10) - 1;
  if (row < 0 || col < 0) return null;
  return { row, col };
}

export function expandA1Range(rangeStr: string): string[] {
  const parts = rangeStr.trim().split(':');
  if (parts.length === 1) {
    const p = parseA1(parts[0]);
    return p ? [toA1(p.row, p.col)] : [];
  }
  const a = parseA1(parts[0]);
  const b = parseA1(parts[1]);
  if (!a || !b) return [];
  const r1 = Math.min(a.row, b.row);
  const r2 = Math.max(a.row, b.row);
  const c1 = Math.min(a.col, b.col);
  const c2 = Math.max(a.col, b.col);
  const out: string[] = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      out.push(toA1(r, c));
    }
  }
  return out;
}

export function formatExcelValue(value: number | string | boolean | null, fmt?: ExcelNumberFormat): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'string') return value;
  if (!Number.isFinite(value)) return '#VALUE!';
  if (fmt === 'currency') {
    const neg = value < 0;
    const abs = Math.abs(value);
    return `${neg ? '-' : ''}$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (fmt === 'percent') {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (fmt === 'integer') {
    return Math.round(value).toLocaleString('en-US');
  }
  if (fmt === 'number') {
    return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
}

class FormulaEvalError extends Error {
  code: ExcelFormulaError;
  constructor(code: ExcelFormulaError) {
    super(code);
    this.code = code;
  }
}

type Val = number | string | boolean | null;

function toNum(v: Val): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === null || v === '') return 0;
  const n = Number(String(v).replace(/[$,%]/g, ''));
  if (!Number.isFinite(n)) throw new FormulaEvalError('#VALUE!');
  return n;
}

function toBool(v: Val): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.toUpperCase() === 'TRUE' || (v.length > 0 && v !== '0' && v.toUpperCase() !== 'FALSE');
  return false;
}

function splitTopLevelArgs(s: string): string[] {
  const args: string[] = [];
  let cur = '';
  let depth = 0;
  let inStr = false;
  let inSingle = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' && !inSingle) {
      inStr = !inStr;
      cur += ch;
    } else if (ch === "'" && !inStr) {
      inSingle = !inSingle;
      cur += ch;
    } else if (!inStr && !inSingle && ch === '(') {
      depth++;
      cur += ch;
    } else if (!inStr && !inSingle && ch === ')') {
      depth--;
      cur += ch;
    } else if (!inStr && !inSingle && depth === 0 && ch === ',') {
      args.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) args.push(cur.trim());
  return args;
}

function findTopLevelOp(expr: string, ops: string[]): { idx: number; op: string } | null {
  let depth = 0;
  let inStr = false;
  let inSingle = false;
  // Scan right-to-left for left-associative binary ops
  for (let i = expr.length - 1; i >= 0; i--) {
    const ch = expr[i];
    if (ch === '"' && !inSingle) inStr = !inStr;
    else if (ch === "'" && !inStr) inSingle = !inSingle;
    if (inStr || inSingle) continue;
    if (ch === ')') depth++;
    else if (ch === '(') depth--;
    if (depth !== 0) continue;
    for (const op of ops) {
      if (i - op.length + 1 >= 0 && expr.slice(i - op.length + 1, i + 1) === op) {
        const prevIdx = i - op.length;
        // Avoid treating unary +/- or scientific notation as binary
        if ((op === '+' || op === '-') && (prevIdx < 0 || /[+\-*/^(&<>=,eE]/.test(expr[prevIdx]))) {
          continue;
        }
        return { idx: i - op.length + 1, op };
      }
    }
  }
  return null;
}

function resolveSheetByName(wb: ExcelWorkbook, name: string): ExcelSheet | undefined {
  const clean = name.replace(/^'|'$/g, '').trim().toLowerCase();
  return wb.sheets.find((s) => s.name.toLowerCase() === clean || s.id.toLowerCase() === clean);
}

/** Evaluates every cell across all worksheets with full dependency tracking & cycle detection */
export function evaluateExcelWorkbook(wb: ExcelWorkbook): ExcelEvaluatedWorkbook {
  const resultSheets: Record<string, Record<string, ExcelEvaluatedCell>> = {};
  for (const s of wb.sheets) resultSheets[s.id] = {};

  const visiting = new Set<string>();
  const memo = new Map<string, ExcelEvaluatedCell>();

  const evalCellKey = (sheet: ExcelSheet, refUpper: string): ExcelEvaluatedCell => {
    const key = `${sheet.id}!${refUpper}`;
    const cached = memo.get(key);
    if (cached) return cached;

    if (visiting.has(key)) {
      throw new FormulaEvalError('#CYCLE!');
    }

    const cell: ExcelCell | undefined = sheet.cells[refUpper];
    if (!cell) {
      const empty: ExcelEvaluatedCell = { ref: refUpper, raw: '', isFormula: false, value: null, display: '', dependencies: [] };
      memo.set(key, empty);
      return empty;
    }

    const raw = cell.raw;
    const isFormula = typeof raw === 'string' && raw.trim().startsWith('=');
    if (!isFormula) {
      const numTry = typeof raw === 'string' && raw.trim() !== '' && /^-?\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) : raw;
      const ev: ExcelEvaluatedCell = {
        ref: refUpper,
        raw,
        isFormula: false,
        value: numTry,
        display: formatExcelValue(numTry, cell.format),
        dependencies: []
      };
      memo.set(key, ev);
      resultSheets[sheet.id][refUpper] = ev;
      return ev;
    }

    visiting.add(key);
    const deps = new Set<string>();

    const resolveRefToken = (token: string, curSheet: ExcelSheet): Val => {
      const t = token.trim();
      // Named Range lookup
      if (wb.namedRanges[t]) {
        const mapped = wb.namedRanges[t];
        return evalExpr(mapped, curSheet);
      }
      // Cross-sheet cell reference: Sheet2!B3 or 'P&L Summary'!B3
      const cross = t.match(/^('[^']+'|[A-Za-z0-9_ -]+)!(\$?[A-Z]+\$?\d+)$/i);
      if (cross) {
        const targetSheet = resolveSheetByName(wb, cross[1]);
        if (!targetSheet) throw new FormulaEvalError('#REF!');
        const p = parseA1(cross[2]);
        if (!p) throw new FormulaEvalError('#REF!');
        const a1 = toA1(p.row, p.col);
        deps.add(`${targetSheet.name}!${a1}`);
        const sub = evalCellKey(targetSheet, a1);
        if (sub.error) throw new FormulaEvalError(sub.error);
        return sub.value;
      }
      const p = parseA1(t);
      if (!p) throw new FormulaEvalError('#NAME?');
      const a1 = toA1(p.row, p.col);
      deps.add(`${curSheet.name}!${a1}`);
      const sub = evalCellKey(curSheet, a1);
      if (sub.error) throw new FormulaEvalError(sub.error);
      return sub.value;
    };

    const resolveRangeValues = (rangeToken: string, curSheet: ExcelSheet): Val[] => {
      let targetSheet = curSheet;
      let rng = rangeToken.trim();
      if (wb.namedRanges[rng]) rng = wb.namedRanges[rng];
      const cross = rng.match(/^('[^']+'|[A-Za-z0-9_ -]+)!(.+)$/);
      if (cross) {
        const found = resolveSheetByName(wb, cross[1]);
        if (!found) throw new FormulaEvalError('#REF!');
        targetSheet = found;
        rng = cross[2].trim();
      }
      const refs = expandA1Range(rng);
      if (refs.length === 0) return [evalExpr(rangeToken, curSheet)];
      return refs.map((r) => {
        deps.add(`${targetSheet.name}!${r}`);
        const sub = evalCellKey(targetSheet, r);
        if (sub.error) throw new FormulaEvalError(sub.error);
        return sub.value;
      });
    };

    const evalFunc = (fnName: string, rawArgs: string[], curSheet: ExcelSheet): Val => {
      const fn = fnName.toUpperCase();
      const collectAll = () => rawArgs.flatMap((a) => (a.includes(':') ? resolveRangeValues(a, curSheet) : [evalExpr(a, curSheet)]));
      const collectNums = () =>
        collectAll()
          .filter((v) => typeof v === 'number' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())))
          .map((v) => Number(v));

      if (fn === 'SUM') return collectNums().reduce((a, b) => a + b, 0);
      if (fn === 'AVERAGE' || fn === 'AVG') {
        const nums = collectNums();
        if (nums.length === 0) throw new FormulaEvalError('#DIV/0!');
        return nums.reduce((a, b) => a + b, 0) / nums.length;
      }
      if (fn === 'MIN') {
        const nums = collectNums();
        return nums.length ? Math.min(...nums) : 0;
      }
      if (fn === 'MAX') {
        const nums = collectNums();
        return nums.length ? Math.max(...nums) : 0;
      }
      if (fn === 'PRODUCT') {
        const nums = collectNums();
        return nums.length ? nums.reduce((a, b) => a * b, 1) : 0;
      }
      if (fn === 'MEDIAN') {
        const nums = collectNums().sort((a, b) => a - b);
        if (nums.length === 0) return 0;
        const mid = Math.floor(nums.length / 2);
        return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      }
      if (fn === 'COUNT') return collectNums().length;
      if (fn === 'COUNTA') return collectAll().filter((v) => v !== null && String(v).trim() !== '').length;
      if (fn === 'COUNTIF') {
        const vals = resolveRangeValues(rawArgs[0] || '', curSheet);
        const crit = String(evalExpr(rawArgs[1] || '""', curSheet) ?? '');
        return vals.filter((v) => matchesCriteria(v, crit)).length;
      }
      if (fn === 'SUMIF') {
        const critVals = resolveRangeValues(rawArgs[0] || '', curSheet);
        const crit = String(evalExpr(rawArgs[1] || '""', curSheet) ?? '');
        const sumVals = rawArgs[2] ? resolveRangeValues(rawArgs[2], curSheet) : critVals;
        let sum = 0;
        critVals.forEach((v, idx) => {
          if (matchesCriteria(v, crit)) sum += toNum(sumVals[idx] ?? 0);
        });
        return sum;
      }
      if (fn === 'IF') {
        const cond = toBool(evalExpr(rawArgs[0] || 'FALSE', curSheet));
        return cond ? evalExpr(rawArgs[1] ?? 'TRUE', curSheet) : evalExpr(rawArgs[2] ?? 'FALSE', curSheet);
      }
      if (fn === 'IFERROR') {
        try {
          return evalExpr(rawArgs[0] || '0', curSheet);
        } catch {
          return evalExpr(rawArgs[1] || '0', curSheet);
        }
      }
      if (fn === 'AND') return rawArgs.every((a) => toBool(evalExpr(a, curSheet)));
      if (fn === 'OR') return rawArgs.some((a) => toBool(evalExpr(a, curSheet)));
      if (fn === 'NOT') return !toBool(evalExpr(rawArgs[0] || 'FALSE', curSheet));
      if (fn === 'ISBLANK') {
        const v = evalExpr(rawArgs[0] || '', curSheet);
        return v === null || v === '';
      }
      if (fn === 'ISNUMBER') return typeof evalExpr(rawArgs[0] || '', curSheet) === 'number';
      if (fn === 'ROUND') {
        const v = toNum(evalExpr(rawArgs[0] || '0', curSheet));
        const digits = toNum(evalExpr(rawArgs[1] || '0', curSheet));
        const f = Math.pow(10, digits);
        return Math.round(v * f) / f;
      }
      if (fn === 'ABS') return Math.abs(toNum(evalExpr(rawArgs[0] || '0', curSheet)));
      if (fn === 'FLOOR') return Math.floor(toNum(evalExpr(rawArgs[0] || '0', curSheet)));
      if (fn === 'CEIL' || fn === 'CEILING') return Math.ceil(toNum(evalExpr(rawArgs[0] || '0', curSheet)));
      if (fn === 'SQRT') {
        const v = toNum(evalExpr(rawArgs[0] || '0', curSheet));
        if (v < 0) throw new FormulaEvalError('#VALUE!');
        return Math.sqrt(v);
      }
      if (fn === 'POWER') return Math.pow(toNum(evalExpr(rawArgs[0] || '0', curSheet)), toNum(evalExpr(rawArgs[1] || '1', curSheet)));
      if (fn === 'MOD') {
        const a = toNum(evalExpr(rawArgs[0] || '0', curSheet));
        const b = toNum(evalExpr(rawArgs[1] || '1', curSheet));
        if (b === 0) throw new FormulaEvalError('#DIV/0!');
        return a % b;
      }
      if (fn === 'CONCAT' || fn === 'CONCATENATE') return collectAll().map((v) => String(v ?? '')).join('');
      if (fn === 'LEN') return String(evalExpr(rawArgs[0] || '""', curSheet) ?? '').length;
      if (fn === 'UPPER') return String(evalExpr(rawArgs[0] || '""', curSheet) ?? '').toUpperCase();
      if (fn === 'LOWER') return String(evalExpr(rawArgs[0] || '""', curSheet) ?? '').toLowerCase();
      if (fn === 'TRIM') return String(evalExpr(rawArgs[0] || '""', curSheet) ?? '').trim();
      if (fn === 'LEFT') return String(evalExpr(rawArgs[0] || '""', curSheet) ?? '').slice(0, toNum(evalExpr(rawArgs[1] || '1', curSheet)));
      if (fn === 'RIGHT') {
        const s = String(evalExpr(rawArgs[0] || '""', curSheet) ?? '');
        const n = toNum(evalExpr(rawArgs[1] || '1', curSheet));
        return s.slice(Math.max(0, s.length - n));
      }
      if (fn === 'INDEX') {
        const vals = resolveRangeValues(rawArgs[0] || '', curSheet);
        const idx = Math.max(1, Math.round(toNum(evalExpr(rawArgs[1] || '1', curSheet)))) - 1;
        return vals[idx] ?? null;
      }
      if (fn === 'MATCH') {
        const needle = evalExpr(rawArgs[0] || '""', curSheet);
        const vals = resolveRangeValues(rawArgs[1] || '', curSheet);
        const found = vals.findIndex((v) => String(v).toLowerCase() === String(needle).toLowerCase());
        if (found < 0) throw new FormulaEvalError('#REF!');
        return found + 1;
      }
      if (fn === 'VLOOKUP') {
        const needle = evalExpr(rawArgs[0] || '""', curSheet);
        const rangeStr = (rawArgs[1] || '').trim();
        const colOffset = Math.max(1, Math.round(toNum(evalExpr(rawArgs[2] || '1', curSheet)))) - 1;
        const parts = rangeStr.split(':');
        const a = parseA1(parts[0] || '');
        const b = parseA1(parts[1] || '');
        if (!a || !b) throw new FormulaEvalError('#REF!');
        for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++) {
          const kRef = toA1(r, Math.min(a.col, b.col));
          deps.add(`${curSheet.name}!${kRef}`);
          const kv = evalCellKey(curSheet, kRef).value;
          if (String(kv).toLowerCase() === String(needle).toLowerCase()) {
            const vRef = toA1(r, Math.min(a.col, b.col) + colOffset);
            deps.add(`${curSheet.name}!${vRef}`);
            return evalCellKey(curSheet, vRef).value;
          }
        }
        throw new FormulaEvalError('#REF!');
      }
      throw new FormulaEvalError('#NAME?');
    };

    const evalExpr = (rawExpr: string, curSheet: ExcelSheet): Val => {
      let expr = rawExpr.trim();
      if (!expr) return null;

      // Strip balanced outer parentheses
      while (expr.startsWith('(') && expr.endsWith(')')) {
        let depth = 0;
        let wrapsAll = true;
        for (let i = 0; i < expr.length - 1; i++) {
          if (expr[i] === '(') depth++;
          else if (expr[i] === ')') depth--;
          if (depth === 0) {
            wrapsAll = false;
            break;
          }
        }
        if (wrapsAll) expr = expr.slice(1, -1).trim();
        else break;
      }

      // Comparisons
      const cmp = findTopLevelOp(expr, ['>=', '<=', '<>', '=', '>', '<']);
      if (cmp) {
        const lhs = evalExpr(expr.slice(0, cmp.idx), curSheet);
        const rhs = evalExpr(expr.slice(cmp.idx + cmp.op.length), curSheet);
        if (cmp.op === '=') return lhs === rhs || String(lhs).toLowerCase() === String(rhs).toLowerCase();
        if (cmp.op === '<>') return lhs !== rhs && String(lhs).toLowerCase() !== String(rhs).toLowerCase();
        const ln = toNum(lhs);
        const rn = toNum(rhs);
        if (cmp.op === '>') return ln > rn;
        if (cmp.op === '<') return ln < rn;
        if (cmp.op === '>=') return ln >= rn;
        if (cmp.op === '<=') return ln <= rn;
      }

      // String concat &
      const cat = findTopLevelOp(expr, ['&']);
      if (cat) {
        return String(evalExpr(expr.slice(0, cat.idx), curSheet) ?? '') + String(evalExpr(expr.slice(cat.idx + 1), curSheet) ?? '');
      }

      // Addition / Subtraction
      const add = findTopLevelOp(expr, ['+', '-']);
      if (add) {
        const l = toNum(evalExpr(expr.slice(0, add.idx), curSheet));
        const r = toNum(evalExpr(expr.slice(add.idx + 1), curSheet));
        return add.op === '+' ? l + r : l - r;
      }

      // Multiplication / Division
      const mul = findTopLevelOp(expr, ['*', '/']);
      if (mul) {
        const l = toNum(evalExpr(expr.slice(0, mul.idx), curSheet));
        const r = toNum(evalExpr(expr.slice(mul.idx + 1), curSheet));
        if (mul.op === '/') {
          if (Math.abs(r) < 1e-12) throw new FormulaEvalError('#DIV/0!');
          return l / r;
        }
        return l * r;
      }

      // Exponent ^
      const pow = findTopLevelOp(expr, ['^']);
      if (pow) {
        return Math.pow(toNum(evalExpr(expr.slice(0, pow.idx), curSheet)), toNum(evalExpr(expr.slice(pow.idx + 1), curSheet)));
      }

      // Unary minus / plus
      if (expr.startsWith('-')) return -toNum(evalExpr(expr.slice(1), curSheet));
      if (expr.startsWith('+')) return toNum(evalExpr(expr.slice(1), curSheet));

      // String literal
      if (expr.startsWith('"') && expr.endsWith('"')) {
        return expr.slice(1, -1).replace(/""/g, '"');
      }

      // Booleans & numbers
      if (/^TRUE$/i.test(expr)) return true;
      if (/^FALSE$/i.test(expr)) return false;
      if (/^-?\d+(\.\d+)?%$/.test(expr)) return Number(expr.slice(0, -1)) / 100;
      if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);

      // Function call: NAME(arg1, arg2)
      const fnMatch = expr.match(/^([A-Z0-9_.]+)\(([\s\S]*)\)$/i);
      if (fnMatch) {
        const args = splitTopLevelArgs(fnMatch[2]);
        return evalFunc(fnMatch[1], args, curSheet);
      }

      // Cell reference or Named Range
      return resolveRefToken(expr, curSheet);
    };

    let ev: ExcelEvaluatedCell;
    try {
      const val = evalExpr(String(raw).trim().slice(1), sheet);
      ev = {
        ref: refUpper,
        raw,
        isFormula: true,
        value: val,
        display: formatExcelValue(val, cell.format),
        dependencies: [...deps]
      };
    } catch (err) {
      const code: ExcelFormulaError = err instanceof FormulaEvalError ? err.code : '#VALUE!';
      ev = {
        ref: refUpper,
        raw,
        isFormula: true,
        value: code,
        display: code,
        error: code,
        dependencies: [...deps]
      };
    } finally {
      visiting.delete(key);
    }

    memo.set(key, ev);
    resultSheets[sheet.id][refUpper] = ev;
    return ev;
  };

  let formulaCount = 0;
  let cellCount = 0;
  let cycleCount = 0;
  let divZeroCount = 0;
  let otherErrorCount = 0;

  for (const s of wb.sheets) {
    for (const ref of Object.keys(s.cells)) {
      const ev = evalCellKey(s, ref.toUpperCase());
      cellCount++;
      if (ev.isFormula) formulaCount++;
      if (ev.error === '#CYCLE!') cycleCount++;
      else if (ev.error === '#DIV/0!') divZeroCount++;
      else if (ev.error) otherErrorCount++;
    }
  }

  return {
    sheets: resultSheets,
    formulaCount,
    cellCount,
    cycleCount,
    divZeroCount,
    otherErrorCount
  };
}

function matchesCriteria(val: Val, crit: string): boolean {
  const c = crit.trim();
  const numVal = typeof val === 'number' ? val : Number(val);
  if (c.startsWith('>=')) return Number.isFinite(numVal) && numVal >= Number(c.slice(2));
  if (c.startsWith('<=')) return Number.isFinite(numVal) && numVal <= Number(c.slice(2));
  if (c.startsWith('<>')) return String(val ?? '').toLowerCase() !== c.slice(2).toLowerCase();
  if (c.startsWith('>')) return Number.isFinite(numVal) && numVal > Number(c.slice(1));
  if (c.startsWith('<')) return Number.isFinite(numVal) && numVal < Number(c.slice(1));
  return String(val ?? '').toLowerCase() === c.toLowerCase();
}

/** Check if an evaluated cell matches an active non-destructive conditional formatting rule */
export function matchConditionalFormat(
  wb: ExcelWorkbook,
  sheetId: string,
  ref: string,
  val: Val
): ExcelConditionalFormatRule | null {
  for (const r of wb.conditionalRules) {
    if (!r.enabled || r.sheetId !== sheetId) continue;
    const refs = expandA1Range(r.range);
    if (!refs.includes(ref.toUpperCase())) continue;
    if (r.operator === 'contains') {
      if (String(val ?? '').toLowerCase().includes(String(r.threshold).toLowerCase())) return r;
      continue;
    }
    const nv = typeof val === 'number' ? val : Number(val);
    const th = Number(r.threshold);
    if (!Number.isFinite(nv) || !Number.isFinite(th)) continue;
    if (r.operator === 'gt' && nv > th) return r;
    if (r.operator === 'gte' && nv >= th) return r;
    if (r.operator === 'lt' && nv < th) return r;
    if (r.operator === 'lte' && nv <= th) return r;
    if (r.operator === 'eq' && Math.abs(nv - th) < 1e-9) return r;
  }
  return null;
}
