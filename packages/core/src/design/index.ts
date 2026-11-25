import type { ResourceBundleNode, StyleTokenNode } from '../types.js';

export function isValidHexColor(hex: string): boolean {
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test((hex || '').trim());
}

export function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = (hex || '').trim();
  if (!isValidHexColor(clean)) return null;
  if (clean.length === 4) {
    return [
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
      parseInt(clean[3] + clean[3], 16)
    ];
  }
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16)
  ];
}

function channelLuminance(c8: number): number {
  const s = c8 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Compute exact WCAG 2.1 contrast ratio scaled by 10 as an integer (e.g. 45 = 4.5:1 AA, 70 = 7.0:1 AAA).
 * Using integer x10 representation allows exact decidable `Nat` proofs inside Lean 4 (`contrastX10 >= 45`).
 */
export function computeWcagContrastX10(fgHex: string, bgHex: string): number {
  const fg = parseHexRgb(fgHex);
  const bg = parseHexRgb(bgHex);
  if (!fg || !bg) return 0;
  const l1 = 0.2126 * channelLuminance(fg[0]) + 0.7152 * channelLuminance(fg[1]) + 0.0722 * channelLuminance(fg[2]);
  const l2 = 0.2126 * channelLuminance(bg[0]) + 0.7152 * channelLuminance(bg[1]) + 0.0722 * channelLuminance(bg[2]);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  return Math.round(ratio * 10);
}

export function formatContrastRatio(contrastX10: number): string {
  return `${(contrastX10 / 10).toFixed(1)}:1`;
}

export function resolveResourceValue(
  bundle: ResourceBundleNode | null | undefined,
  key: string | undefined,
  locale = 'en'
): string | null {
  if (!bundle || !key) return null;
  const entry = bundle.entries.find((e) => e.key === key);
  if (!entry) return null;
  if (entry.values[locale] !== undefined && entry.values[locale] !== '') {
    return entry.values[locale];
  }
  const firstLocale = bundle.locales[0];
  return (firstLocale && entry.values[firstLocale]) || Object.values(entry.values)[0] || null;
}

export function getResourceMissingLocales(bundle: ResourceBundleNode): Array<{ key: string; locale: string }> {
  const missing: Array<{ key: string; locale: string }> = [];
  for (const entry of bundle.entries) {
    for (const loc of bundle.locales) {
      const val = entry.values[loc];
      if (!val || !val.trim()) {
        missing.push({ key: entry.key, locale: loc });
      }
    }
  }
  return missing;
}

export function buildStyleInlineCss(style: StyleTokenNode | null | undefined): string {
  if (!style) return '';
  return [
    `background-color:${style.bgHex}`,
    `color:${style.fgHex}`,
    `border-color:${style.borderHex}`,
    `border-radius:${Math.max(0, style.radiusPx)}px`,
    `padding:${Math.max(0, style.paddingPx)}px`,
    `font-size:${Math.max(10, style.fontSizePx)}px`,
    `--lean-accent:${style.accentHex}`
  ].join(';');
}
