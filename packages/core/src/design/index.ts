import type { ControlTemplateNode, ResourceBundleNode, RuntimeStateMap, StyleTokenNode } from '../types.js';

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

/** Resolve a `{res:key}` design/theme token or localized string entry from a ResourceBundleNode. */
export function resolveResourceToken(
  bundle: ResourceBundleNode | null | undefined,
  key: string | undefined,
  opts?: { locale?: string; darkMode?: boolean }
): string | null {
  if (!bundle || !key) return null;
  const tok = (bundle.tokens ?? []).find((t) => t.key === key);
  if (tok) {
    if (opts?.darkMode && tok.darkValue && tok.darkValue.trim()) return tok.darkValue.trim();
    return tok.value;
  }
  return resolveResourceValue(bundle, key, opts?.locale ?? 'en');
}

/** Collect all `{res:...}` keys referenced across a ControlTemplate's parts, default props, and state triggers. */
export function extractTemplateResourceKeys(tpl: ControlTemplateNode): string[] {
  const keys = new Set<string>();
  const scan = (val?: string) => {
    if (!val) return;
    const re = /\{res:([a-zA-Z0-9_.-]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(val)) !== null) keys.add(m[1]);
  };
  (tpl.props ?? []).forEach((p) => scan(p.defaultValue));
  (tpl.parts ?? []).forEach((part) => {
    scan(part.text);
    scan(part.bg);
    scan(part.fg);
    scan(part.border);
    scan(part.radius);
    scan(part.padding);
    scan(part.fontSize);
  });
  (tpl.stateTriggers ?? []).forEach((tr) => {
    scan(tr.bg);
    scan(tr.fg);
    scan(tr.border);
  });
  return [...keys];
}

/** Collect all `{tpl:...}` TemplateBinding property names referenced inside a ControlTemplate. */
export function extractTemplatePropRefs(tpl: ControlTemplateNode): string[] {
  const refs = new Set<string>();
  const scan = (val?: string) => {
    if (!val) return;
    const re = /\{tpl:([a-zA-Z0-9_]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(val)) !== null) refs.add(m[1]);
  };
  (tpl.parts ?? []).forEach((part) => {
    scan(part.text);
    scan(part.bg);
    scan(part.fg);
    scan(part.border);
    scan(part.radius);
    scan(part.padding);
    scan(part.fontSize);
    if (part.visibleProp) refs.add(part.visibleProp);
  });
  return [...refs];
}

/** Interpolate `{tpl:prop}`, `{res:token}`, and `{stateField}` expressions cleanly for templated controls. */
export function interpolateTemplateString(
  raw: string | undefined,
  opts: {
    template?: ControlTemplateNode | null;
    propValues?: Record<string, string>;
    resourceBundle?: ResourceBundleNode | null;
    env?: RuntimeStateMap;
    locale?: string;
    darkMode?: boolean;
    dataValue?: unknown;
  }
): string {
  if (!raw) return '';
  const defaults = new Map<string, string>(
    (opts.template?.props ?? []).map((p) => [p.name, p.defaultValue ?? ''])
  );
  const resolveSinglePass = (input: string): string =>
    input
      .replace(/\{tpl:([a-zA-Z0-9_]+)\}/g, (_, propName: string) => {
        if (opts.propValues && opts.propValues[propName] !== undefined) {
          return String(opts.propValues[propName]);
        }
        return defaults.get(propName) ?? '';
      })
      .replace(/\{res:([a-zA-Z0-9_.-]+)\}/g, (_, key: string) => {
        const resolved = resolveResourceToken(opts.resourceBundle, key, {
          locale: opts.locale,
          darkMode: opts.darkMode
        });
        return resolved ?? key;
      })
      .replace(/\{data\}/g, () => (opts.dataValue !== undefined ? String(opts.dataValue) : ''))
      .replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (full, ident: string) => {
        if (opts.env && Object.prototype.hasOwnProperty.call(opts.env, ident)) {
          return String(opts.env[ident]);
        }
        return full;
      });
  // Two passes so `{tpl:title}` -> `"{res:heroTitle}"` -> localized/themed resource value!
  return resolveSinglePass(resolveSinglePass(raw));
}
