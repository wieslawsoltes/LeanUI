import type { LeanType, RuntimePrimitive, RuntimeValue } from './types.js';

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeIdent(str: unknown, fallback = 'item'): string {
  const cleaned = String(str ?? '').replace(/[^a-zA-Z0-9_]/g, '');
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `_${cleaned}` : cleaned;
}

export function toPascalCase(str: unknown): string {
  const parts = String(str || 'Action')
    .replace(/[^a-zA-Z0-9_ ]/g, ' ')
    .split(/[\s_]+/)
    .filter(Boolean);
  if (!parts.length) return 'Action';
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
}

export function coerceInitValue(raw: unknown, leanType: LeanType): RuntimePrimitive {
  if (leanType === 'Nat') {
    const n = Math.floor(Number(raw));
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  if (leanType === 'Int') {
    const n = Math.trunc(Number(raw));
    return Number.isFinite(n) ? n : 0;
  }
  if (leanType === 'Bool') {
    if (typeof raw === 'boolean') return raw;
    return String(raw ?? '').trim().toLowerCase() === 'true';
  }
  return String(raw ?? '');
}

export function leanLiteral(val: RuntimeValue, leanType: LeanType): string {
  if (leanType === 'String') return JSON.stringify(String(val ?? ''));
  if (leanType === 'Bool') return val ? 'true' : 'false';
  if (leanType === 'Int' && Number(val) < 0) return `(${val})`;
  return String(val);
}

export function cloneGraph<T>(data: T): T {
  return structuredClone(data);
}
