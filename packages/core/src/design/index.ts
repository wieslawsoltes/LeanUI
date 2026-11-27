import type {
  ControlTemplateGraph,
  ControlTemplateGraphEdge,
  ControlTemplateGraphNode,
  ControlTemplateNode,
  ControlTemplatePart,
  ControlTemplateRootAlign,
  ControlTemplateRootContainer,
  ControlTemplateStateTrigger,
  GraphEdge,
  GraphNode,
  ResourceBundleNode,
  RuntimeStateMap,
  SpecGraph,
  StyleTokenNode,
  TemplatePropDef,
  TplPartNode,
  TplPropNode,
  TplResourceNode,
  TplRootNode,
  TplTriggerNode
} from '../types.js';

export const CONTROL_TEMPLATE_ROOT_CONTAINERS: Array<{
  id: ControlTemplateRootContainer;
  label: string;
  tag: 'div' | 'section' | 'button';
  shortLabel: string;
}> = [
  { id: 'border', label: 'Border (Surface Box)', tag: 'section', shortLabel: 'Border' },
  { id: 'stack', label: 'StackPanel (Vertical)', tag: 'div', shortLabel: 'Stack' },
  { id: 'row', label: 'RowPanel (Horizontal)', tag: 'div', shortLabel: 'Row' },
  { id: 'grid', label: 'Grid (Columns)', tag: 'div', shortLabel: 'Grid' },
  { id: 'scroll', label: 'ScrollView (Bounded)', tag: 'div', shortLabel: 'Scroll' },
  { id: 'card', label: 'Card (Elevated)', tag: 'section', shortLabel: 'Card' },
  { id: 'panel', label: 'Panel (Plain / Chrome-free)', tag: 'div', shortLabel: 'Panel' },
  { id: 'button', label: 'Button (Semantic <button>)', tag: 'button', shortLabel: '<button>' }
];

export interface ResolvedTemplateRootLayout {
  container: ControlTemplateRootContainer;
  htmlTag: 'div' | 'section' | 'button';
  className: string;
  inlineStyles: Record<string, string>;
}

/** Resolve semantic root element tag, CSS class, and inline styles for a ControlTemplate's chosen rootContainer. */
export function resolveControlTemplateRootLayout(
  tpl: Partial<
    Pick<
      ControlTemplateNode,
      | 'rootContainer'
      | 'rootGapPx'
      | 'rootColumns'
      | 'rootMaxHeightPx'
      | 'rootAlign'
      | 'rootBg'
      | 'rootFg'
      | 'rootBorder'
      | 'rootRadius'
      | 'rootPadding'
    >
  > | null | undefined,
  interp: (raw?: string) => string = (v) => v || ''
): ResolvedTemplateRootLayout {
  const container: ControlTemplateRootContainer = tpl?.rootContainer || 'border';
  const meta = CONTROL_TEMPLATE_ROOT_CONTAINERS.find((c) => c.id === container) ?? CONTROL_TEMPLATE_ROOT_CONTAINERS[0];
  const gapPx = typeof tpl?.rootGapPx === 'number' && !Number.isNaN(tpl.rootGapPx) ? Math.max(0, tpl.rootGapPx) : 6;
  const alignMap: Record<ControlTemplateRootAlign, string> = {
    stretch: 'stretch',
    start: 'flex-start',
    center: 'center',
    end: 'flex-end'
  };
  const align = alignMap[tpl?.rootAlign || 'stretch'] || 'stretch';

  const inlineStyles: Record<string, string> = {
    gap: `${gapPx}px`,
    alignItems: align
  };

  if (container === 'grid') {
    const cols = Math.max(1, Math.min(6, Math.floor(tpl?.rootColumns || 2)));
    inlineStyles.display = 'grid';
    inlineStyles.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  } else if (container === 'row') {
    inlineStyles.display = 'flex';
    inlineStyles.flexDirection = 'row';
    inlineStyles.flexWrap = 'wrap';
  } else {
    inlineStyles.display = 'flex';
    inlineStyles.flexDirection = 'column';
  }

  if (container === 'scroll') {
    const maxH = Math.max(80, Math.floor(tpl?.rootMaxHeightPx || 240));
    inlineStyles.maxHeight = `${maxH}px`;
    inlineStyles.overflowY = 'auto';
  }

  const bg = interp(tpl?.rootBg).trim();
  const fg = interp(tpl?.rootFg).trim();
  const border = interp(tpl?.rootBorder).trim();
  const radius = interp(tpl?.rootRadius).trim();
  const padding = interp(tpl?.rootPadding).trim();

  if (bg) inlineStyles.background = bg;
  if (fg) inlineStyles.color = fg;
  if (border) inlineStyles.border = `1px solid ${border}`;
  if (radius) inlineStyles.borderRadius = radius;
  if (padding) inlineStyles.padding = padding;

  return {
    container,
    htmlTag: meta.tag,
    className: `gen-templated-control gen-tpl-root-${container}`,
    inlineStyles
  };
}
import { cloneGraph, uid } from '../utils.js';
import { resolveEffectiveSource } from '../graph/queries.js';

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

/**
 * Formats parameterized i18n strings and ICU plural blocks:
 *   - Simple params: `"Hello {name}!"`
 *   - ICU plurals: `"{count, plural, =0 {No items} one {# item} other {# items}}"`
 */
export function formatIcuMessage(template: string, params?: Record<string, unknown>): string {
  if (!template) return '';
  if (!params) return template;

  // 1. Evaluate `{var, plural, ...}` blocks (balanced single-level braces inside options)
  let out = '';
  let i = 0;
  while (i < template.length) {
    const start = template.indexOf('{', i);
    if (start === -1) {
      out += template.slice(i);
      break;
    }
    const headerMatch = template.slice(start).match(/^\{([a-zA-Z_][a-zA-Z0-9_]*)\s*,\s*plural\s*,/);
    if (!headerMatch) {
      out += template.slice(i, start + 1);
      i = start + 1;
      continue;
    }
    out += template.slice(i, start);
    const varName = headerMatch[1];
    let pos = start + headerMatch[0].length;
    let depth = 1;
    let bodyEnd = -1;
    while (pos < template.length) {
      if (template[pos] === '{') depth++;
      else if (template[pos] === '}') {
        depth--;
        if (depth === 0) {
          bodyEnd = pos;
          break;
        }
      }
      pos++;
    }
    if (bodyEnd === -1) {
      out += template.slice(start);
      break;
    }
    const body = template.slice(start + headerMatch[0].length, bodyEnd);
    const forms = new Map<string, string>();
    const formRe = /(=-?\d+|zero|one|two|few|many|other)\s*\{([^{}]*)\}/g;
    let fm: RegExpExecArray | null;
    while ((fm = formRe.exec(body)) !== null) {
      forms.set(fm[1], fm[2]);
    }
    const rawNum = Number(params[varName]);
    const n = Number.isFinite(rawNum) ? rawNum : 0;
    const chosen =
      forms.get(`=${n}`) ??
      (n === 0 ? forms.get('zero') : undefined) ??
      (n === 1 ? forms.get('one') : undefined) ??
      (n === 2 ? forms.get('two') : undefined) ??
      forms.get('other') ??
      '';
    out += chosen.replace(/#/g, String(n));
    i = bodyEnd + 1;
  }

  // 2. Interpolate simple `{param}` placeholders (skip `{tpl:...}` and `{res:...}`)
  return out.replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (full, ident: string) => {
    if (Object.prototype.hasOwnProperty.call(params, ident) && params[ident] !== undefined) {
      return String(params[ident]);
    }
    return full;
  });
}

/** Extract unique placeholder variable names from an i18n/ICU message (e.g. `{name}`, `{count, plural, ...}`). */
export function extractIcuPlaceholders(template: string): string[] {
  if (!template) return [];
  const vars = new Set<string>();
  let stripped = '';
  let i = 0;
  while (i < template.length) {
    const start = template.indexOf('{', i);
    if (start === -1) {
      stripped += template.slice(i);
      break;
    }
    const headerMatch = template.slice(start).match(/^\{([a-zA-Z_][a-zA-Z0-9_]*)\s*,\s*plural\s*,/);
    if (!headerMatch) {
      stripped += template.slice(i, start + 1);
      i = start + 1;
      continue;
    }
    stripped += template.slice(i, start);
    vars.add(headerMatch[1]);
    let pos = start + headerMatch[0].length;
    let depth = 1;
    let bodyEnd = -1;
    while (pos < template.length) {
      if (template[pos] === '{') depth++;
      else if (template[pos] === '}') {
        depth--;
        if (depth === 0) {
          bodyEnd = pos;
          break;
        }
      }
      pos++;
    }
    if (bodyEnd === -1) break;
    i = bodyEnd + 1;
  }
  const simpleRe = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = simpleRe.exec(stripped)) !== null) vars.add(m[1]);
  return [...vars].sort();
}

export function getResourcePlaceholderMismatches(
  bundle: ResourceBundleNode
): Array<{ key: string; baseLocale: string; locale: string; expected: string[]; actual: string[] }> {
  const mismatches: Array<{ key: string; baseLocale: string; locale: string; expected: string[]; actual: string[] }> = [];
  const locales = bundle.locales || [];
  if (locales.length < 2) return mismatches;
  const baseLoc = locales[0];
  for (const entry of bundle.entries || []) {
    const baseVal = entry.values?.[baseLoc];
    if (!baseVal) continue;
    const expected = extractIcuPlaceholders(baseVal);
    for (const loc of locales.slice(1)) {
      const val = entry.values?.[loc];
      if (!val) continue;
      const actual = extractIcuPlaceholders(val);
      if (expected.join(',') !== actual.join(',')) {
        mismatches.push({ key: entry.key, baseLocale: baseLoc, locale: loc, expected, actual });
      }
    }
  }
  return mismatches;
}

export function resolveResourceValue(
  bundle: ResourceBundleNode | null | undefined,
  key: string | undefined,
  locale = 'en',
  params?: Record<string, unknown>
): string | null {
  if (!bundle || !key) return null;
  const entry = bundle.entries.find((e) => e.key === key);
  if (!entry) return null;
  let raw: string | null = null;
  if (entry.values[locale] !== undefined && entry.values[locale] !== '') {
    raw = entry.values[locale];
  } else {
    const firstLocale = bundle.locales[0];
    raw = (firstLocale && entry.values[firstLocale]) || Object.values(entry.values)[0] || null;
  }
  if (raw === null) return null;
  return params ? formatIcuMessage(raw, params) : raw;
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

/**
 * Resolves a StyleTokenNode along its `extendsToken` inheritance chain with cycle detection.
 */
export function resolveEffectiveStyleNode(
  style: StyleTokenNode,
  allStyles: StyleTokenNode[] = []
): {
  effective: StyleTokenNode;
  chain: string[];
  hasCycle: boolean;
  missingParent: string | null;
} {
  const byToken = new Map<string, StyleTokenNode>();
  allStyles.forEach((s) => {
    if (s.tokenName) byToken.set(s.tokenName, s);
    if (s.name) byToken.set(s.name, s);
  });

  const lineage: StyleTokenNode[] = [style];
  const seen = new Set<string>([style.tokenName || style.name || style.id]);
  let hasCycle = false;
  let missingParent: string | null = null;
  let cur: StyleTokenNode = style;

  while (cur.extendsToken && cur.extendsToken.trim()) {
    const parentName = cur.extendsToken.trim();
    if (seen.has(parentName)) {
      hasCycle = true;
      break;
    }
    const parent = byToken.get(parentName);
    if (!parent) {
      missingParent = parentName;
      break;
    }
    seen.add(parentName);
    lineage.push(parent);
    cur = parent;
  }

  // Merge base-first so child overrides parent when non-empty
  let merged: StyleTokenNode = { ...lineage[lineage.length - 1] };
  for (let idx = lineage.length - 2; idx >= 0; idx--) {
    const child = lineage[idx];
    merged = {
      ...merged,
      ...child,
      bgHex: child.bgHex?.trim() ? child.bgHex : merged.bgHex,
      fgHex: child.fgHex?.trim() ? child.fgHex : merged.fgHex,
      accentHex: child.accentHex?.trim() ? child.accentHex : merged.accentHex,
      borderHex: child.borderHex?.trim() ? child.borderHex : merged.borderHex,
      radiusPx: typeof child.radiusPx === 'number' && !Number.isNaN(child.radiusPx) ? child.radiusPx : merged.radiusPx,
      paddingPx: typeof child.paddingPx === 'number' && !Number.isNaN(child.paddingPx) ? child.paddingPx : merged.paddingPx,
      fontSizePx: typeof child.fontSizePx === 'number' && !Number.isNaN(child.fontSizePx) ? child.fontSizePx : merged.fontSizePx,
      minContrastX10: child.minContrastX10 || merged.minContrastX10
    };
  }

  return {
    effective: merged,
    chain: lineage.map((s) => s.tokenName || s.name),
    hasCycle,
    missingParent
  };
}

export function buildStyleInlineCss(
  style: StyleTokenNode | null | undefined,
  allStyles?: StyleTokenNode[]
): string {
  return Object.entries(buildStyleProperties(style, allStyles))
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`)
    .join(';');
}

export function buildStyleProperties(
  style: StyleTokenNode | null | undefined,
  allStyles?: StyleTokenNode[]
): Record<string, string> {
  if (!style) return {};
  const eff = allStyles && style.extendsToken ? resolveEffectiveStyleNode(style, allStyles).effective : style;
  return {
    backgroundColor: eff.bgHex,
    color: eff.fgHex,
    borderColor: eff.borderHex,
    borderRadius: `${Math.max(0, eff.radiusPx)}px`,
    padding: `${Math.max(0, eff.paddingPx)}px`,
    fontSize: `${Math.max(10, eff.fontSizePx)}px`,
    ...(eff.fontFamily ? { fontFamily: eff.fontFamily } : {}),
    '--lean-accent': eff.accentHex
  };
}

/** Detect circular `{res:alias}` chains among a ResourceBundleNode's design tokens. */
export function detectResourceTokenCycles(bundle: ResourceBundleNode): string[][] {
  const cycles: string[][] = [];
  const tokens = bundle.tokens ?? [];
  const byKey = new Map(tokens.map((t) => [t.key, t]));
  const aliasRe = /^\{res:([a-zA-Z0-9_.-]+)\}$/;

  for (const tok of tokens) {
    for (const raw of [tok.value, tok.darkValue].filter((v): v is string => Boolean(v?.trim()))) {
      const path: string[] = [tok.key];
      let curRaw = raw.trim();
      for (let step = 0; step < 12; step++) {
        const m = curRaw.match(aliasRe);
        if (!m) break;
        const nextKey = m[1];
        if (path.includes(nextKey)) {
          cycles.push([...path, nextKey]);
          break;
        }
        const nextTok = byKey.get(nextKey);
        if (!nextTok) break;
        path.push(nextKey);
        curRaw = (nextTok.value || '').trim();
      }
    }
  }
  return cycles;
}

/** Resolve a `{res:key}` design/theme token (following semantic `{res:alias}` chains) or localized string entry. */
export function resolveResourceToken(
  bundle: ResourceBundleNode | null | undefined,
  key: string | undefined,
  opts?: { locale?: string; darkMode?: boolean; params?: Record<string, unknown> }
): string | null {
  if (!bundle || !key) return null;
  const aliasRe = /^\{res:([a-zA-Z0-9_.-]+)\}$/;
  const visited = new Set<string>();
  let curKey = key;

  for (let depth = 0; depth < 8; depth++) {
    if (visited.has(curKey)) return null; // Cycle guard
    visited.add(curKey);
    const tok = (bundle.tokens ?? []).find((t) => t.key === curKey);
    if (tok) {
      const raw = opts?.darkMode && tok.darkValue && tok.darkValue.trim() ? tok.darkValue.trim() : tok.value;
      const m = (raw || '').trim().match(aliasRe);
      if (m) {
        curKey = m[1];
        continue;
      }
      return raw;
    }
    return resolveResourceValue(bundle, curKey, opts?.locale ?? 'en', opts?.params);
  }
  return null;
}

/** Scan every string property of all nested ViewNodes inside a ControlTemplate's SpecGraph. */
function scanTemplateViewNodes(
  tpl: ControlTemplateNode,
  scan: (val?: string) => void,
  onPropRef?: (propName: string) => void,
  onResKey?: (resKey: string) => void
): void {
  const sg = tpl.templateSpecGraph;
  if (!sg) return;
  for (const n of sg.nodes) {
    if (n.category !== 'view') continue;
    const rec = n as unknown as Record<string, unknown>;
    const strFields = [
      'staticText',
      'prefixText',
      'suffixText',
      'label',
      'title',
      'subtitle',
      'footerText',
      'summary',
      'staticValue',
      'unit',
      'placeholder',
      'emptyText',
      'itemTemplate',
      'brand',
      'initials',
      'alt',
      'src',
      'staticCode',
      'ariaLabel',
      'separator'
    ];
    for (const f of strFields) {
      if (typeof rec[f] === 'string') scan(rec[f] as string);
    }
    if (typeof rec.resourceKey === 'string' && (rec.resourceKey as string).trim()) {
      onResKey?.((rec.resourceKey as string).trim());
    }
    if (n.kind === 'templated_control' && n.propValues) {
      Object.values(n.propValues).forEach((v) => scan(v));
    }
    if (Array.isArray(rec.options)) (rec.options as string[]).forEach((v) => scan(v));
    if (Array.isArray(rec.tabs)) (rec.tabs as string[]).forEach((v) => scan(v));
    if (Array.isArray(rec.steps)) (rec.steps as string[]).forEach((v) => scan(v));
    if (Array.isArray(rec.links)) (rec.links as string[]).forEach((v) => scan(v));
    if (Array.isArray(rec.items)) {
      (rec.items as unknown[]).forEach((it) => {
        if (typeof it === 'string') scan(it);
        else if (it && typeof it === 'object') {
          const obj = it as Record<string, unknown>;
          if (typeof obj.label === 'string') scan(obj.label);
          if (typeof obj.badge === 'string') scan(obj.badge);
        }
      });
    }
    // Also detect direct wires from tpl_prop / tpl_resource into any port of this ViewNode
    for (const e of sg.edges) {
      if (e.toNode !== n.id) continue;
      const src = resolveEffectiveSource(sg, n.id, e.toPort);
      if (src?.kind === 'tpl_prop' && (src.propName || src.name)) {
        onPropRef?.(src.propName || src.name);
      } else if (src?.kind === 'tpl_resource' && (src.resourceKey || src.name)) {
        onResKey?.(src.resourceKey || src.name);
      }
    }
  }
}

/** Count how many visual elements (flat tpl_parts + nested ViewNodes) a ControlTemplate defines. */
export function getControlTemplateVisualCount(tpl: ControlTemplateNode): number {
  const partCount = (tpl.parts ?? []).length;
  const viewCount = (tpl.templateSpecGraph?.nodes ?? []).filter((n) => n.category === 'view').length;
  return partCount + viewCount;
}

/** Collect all `{res:...}` keys referenced across a ControlTemplate's root, parts, nested ViewNodes, default props, and triggers. */
export function extractTemplateResourceKeys(tpl: ControlTemplateNode): string[] {
  const keys = new Set<string>();
  const scan = (val?: string) => {
    if (!val) return;
    const re = /\{res:([a-zA-Z0-9_.-]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(val)) !== null) keys.add(m[1]);
  };
  scan(tpl.rootBg);
  scan(tpl.rootFg);
  scan(tpl.rootBorder);
  scan(tpl.rootRadius);
  scan(tpl.rootPadding);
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
  scanTemplateViewNodes(tpl, scan, undefined, (rk) => keys.add(rk));
  return [...keys];
}

/** Collect all `{tpl:...}` TemplateBinding property names referenced inside a ControlTemplate (root, parts & nested ViewNodes). */
export function extractTemplatePropRefs(tpl: ControlTemplateNode): string[] {
  const refs = new Set<string>();
  const scan = (val?: string) => {
    if (!val) return;
    const re = /\{tpl:([a-zA-Z0-9_]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(val)) !== null) refs.add(m[1]);
  };
  scan(tpl.rootBg);
  scan(tpl.rootFg);
  scan(tpl.rootBorder);
  scan(tpl.rootRadius);
  scan(tpl.rootPadding);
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
  scanTemplateViewNodes(tpl, scan, (pn) => refs.add(pn));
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
          darkMode: opts.darkMode,
          params: opts.env
        });
        return resolved ?? key;
      })
      .replace(/\{data\}/g, () => (opts.dataValue !== undefined ? String(opts.dataValue) : ''));
  // Two passes so `{tpl:title}` -> `"{res:heroTitle}"` -> localized/themed/ICU resource value!
  const twoPass = resolveSinglePass(resolveSinglePass(raw));
  return opts.env ? formatIcuMessage(twoPass, opts.env) : twoPass;
}

/** Auto-layout a ControlTemplateGraph into 3 clean topological columns (Sources → Parts/Triggers → Template Root). */
export function autoLayoutControlTemplateGraph(graph: ControlTemplateGraph): void {
  const props = graph.nodes.filter((n) => n.kind === 'tpl_prop');
  const resources = graph.nodes.filter((n) => n.kind === 'tpl_resource');
  const parts = graph.nodes.filter((n) => n.kind === 'tpl_part');
  const triggers = graph.nodes.filter((n) => n.kind === 'tpl_trigger');
  const roots = graph.nodes.filter((n) => n.kind === 'tpl_root');

  let leftY = 28;
  props.forEach((n) => {
    n.x = 24;
    n.y = leftY;
    leftY += 76;
  });
  if (props.length && resources.length) leftY += 14;
  resources.forEach((n) => {
    n.x = 24;
    n.y = leftY;
    leftY += 68;
  });

  let midY = 28;
  parts.forEach((n) => {
    n.x = 280;
    n.y = midY;
    midY += 126;
  });
  if (parts.length && triggers.length) midY += 14;
  triggers.forEach((n) => {
    n.x = 280;
    n.y = midY;
    midY += 96;
  });

  const centerY = Math.max(80, Math.round(Math.max(leftY, midY) / 2 - 58));
  roots.forEach((n, idx) => {
    n.x = 560;
    n.y = centerY + idx * 120;
  });
}

/** Convert a ControlTemplateNode into an editable, wired Node-Based ControlTemplateGraph. */
export function controlTemplateToGraph(
  tpl: ControlTemplateNode,
  bundle?: ResourceBundleNode | null
): ControlTemplateGraph {
  const nodes: ControlTemplateGraphNode[] = [];
  const edges: ControlTemplateGraphEdge[] = [];

  const rootId = 'ct_root';
  nodes.push({
    id: rootId,
    kind: 'tpl_root',
    label: tpl.templateName || tpl.name || 'ControlTemplate',
    x: 560,
    y: 120
  });

  const propNodeByName = new Map<string, string>();
  (tpl.props || []).forEach((p, idx) => {
    const id = `ct_prop_${idx}`;
    propNodeByName.set(p.name, id);
    nodes.push({
      id,
      kind: 'tpl_prop',
      label: p.name,
      propName: p.name,
      propType: p.propType,
      defaultValue: p.defaultValue,
      x: 24,
      y: 28 + idx * 76
    });
  });

  // Collect all referenced `{res:key}` keys (plus key tokens if none referenced yet)
  const refResKeys = extractTemplateResourceKeys(tpl);
  const availKeys = new Set<string>([
    ...(bundle?.tokens || []).map((t) => t.key),
    ...(bundle?.entries || []).map((e) => e.key)
  ]);
  const resKeysToCreate = [...new Set(refResKeys)];
  if (resKeysToCreate.length === 0 && availKeys.size > 0) {
    resKeysToCreate.push(...[...availKeys].slice(0, 3));
  }

  const resNodeByKey = new Map<string, string>();
  resKeysToCreate.forEach((key, idx) => {
    const id = `ct_res_${idx}`;
    resNodeByKey.set(key, id);
    nodes.push({
      id,
      kind: 'tpl_resource',
      label: key,
      resourceKey: key,
      x: 24,
      y: 300 + idx * 68
    });
  });

  const tryWireToken = (raw: string | undefined, toNode: string, toPort: string): void => {
    if (!raw) return;
    const trimmed = raw.trim();
    const tplMatch = trimmed.match(/^\{tpl:([a-zA-Z0-9_]+)\}$/);
    if (tplMatch && propNodeByName.has(tplMatch[1])) {
      edges.push({
        id: uid('cte'),
        fromNode: propNodeByName.get(tplMatch[1])!,
        fromPort: 'val',
        toNode,
        toPort
      });
      return;
    }
    const resMatch = trimmed.match(/^\{res:([a-zA-Z0-9_.-]+)\}$/);
    if (resMatch && resNodeByKey.has(resMatch[1])) {
      edges.push({
        id: uid('cte'),
        fromNode: resNodeByKey.get(resMatch[1])!,
        fromPort: 'val',
        toNode,
        toPort
      });
    }
  };

  (tpl.parts || []).forEach((part, idx) => {
    const id = part.id || `ct_part_${idx}`;
    nodes.push({
      id,
      kind: 'tpl_part',
      partId: id,
      partKind: part.kind,
      label: part.kind,
      text: part.text,
      bg: part.bg,
      fg: part.fg,
      border: part.border,
      radius: part.radius,
      padding: part.padding,
      fontSize: part.fontSize,
      valueExpr: part.valueExpr,
      visibleProp: part.visibleProp,
      x: 280,
      y: 28 + idx * 126
    });
    tryWireToken(part.text, id, 'text');
    tryWireToken(part.bg, id, 'bg');
    tryWireToken(part.fg, id, 'fg');
    tryWireToken(part.border, id, 'border');
    if (part.visibleProp && propNodeByName.has(part.visibleProp)) {
      edges.push({
        id: uid('cte'),
        fromNode: propNodeByName.get(part.visibleProp)!,
        fromPort: 'val',
        toNode: id,
        toPort: 'visible'
      });
    }
    edges.push({
      id: uid('cte'),
      fromNode: id,
      fromPort: 'part',
      toNode: rootId,
      toPort: 'parts'
    });
  });

  (tpl.stateTriggers || []).forEach((tr, idx) => {
    const id = `ct_trig_${idx}`;
    nodes.push({
      id,
      kind: 'tpl_trigger',
      label: `:${tr.state}`,
      triggerState: tr.state,
      bg: tr.bg,
      fg: tr.fg,
      border: tr.border,
      triggerOpacity: tr.opacity,
      x: 280,
      y: 420 + idx * 96
    });
    tryWireToken(tr.bg, id, 'bg');
    tryWireToken(tr.fg, id, 'fg');
    tryWireToken(tr.border, id, 'border');
    edges.push({
      id: uid('cte'),
      fromNode: id,
      fromPort: 'trigger',
      toNode: rootId,
      toPort: 'triggers'
    });
  });

  const graph: ControlTemplateGraph = { nodes, edges };
  autoLayoutControlTemplateGraph(graph);
  return graph;
}

/** Compile a Node-Based ControlTemplateGraph back into canonical ControlTemplateNode props, parts & stateTriggers. */
export function graphToControlTemplate(
  graph: ControlTemplateGraph
): {
  props: TemplatePropDef[];
  parts: ControlTemplatePart[];
  stateTriggers: ControlTemplateStateTrigger[];
} {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const rootNode = graph.nodes.find((n) => n.kind === 'tpl_root') || null;

  const resolveWiredBinding = (targetNodeId: string, toPort: string): string | null => {
    const edge = graph.edges.find((e) => e.toNode === targetNodeId && e.toPort === toPort);
    if (!edge) return null;
    const src = nodeById.get(edge.fromNode);
    if (!src) return null;
    if (src.kind === 'tpl_prop' && src.propName) return `{tpl:${src.propName}}`;
    if (src.kind === 'tpl_resource' && src.resourceKey) return `{res:${src.resourceKey}}`;
    return null;
  };

  const resolveWiredPropName = (targetNodeId: string, toPort: string): string | undefined => {
    const edge = graph.edges.find((e) => e.toNode === targetNodeId && e.toPort === toPort);
    if (!edge) return undefined;
    const src = nodeById.get(edge.fromNode);
    return src && src.kind === 'tpl_prop' && src.propName ? src.propName : undefined;
  };

  const props: TemplatePropDef[] = graph.nodes
    .filter((n) => n.kind === 'tpl_prop')
    .sort((a, b) => a.y - b.y)
    .map((n) => ({
      name: (n.propName || n.label || 'prop').trim() || 'prop',
      propType: n.propType || 'String',
      defaultValue: n.defaultValue ?? ''
    }));

  // Parts wired into Template Root (or all tpl_part nodes if root has no wires yet), ordered top-to-bottom by Y!
  const wiredPartIds = rootNode
    ? new Set(
        graph.edges
          .filter((e) => e.toNode === rootNode.id && e.toPort === 'parts')
          .map((e) => e.fromNode)
      )
    : new Set<string>();

  const partNodes = graph.nodes
    .filter((n) => n.kind === 'tpl_part' && (wiredPartIds.size === 0 || wiredPartIds.has(n.id)))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const parts: ControlTemplatePart[] = partNodes.map((n) => {
    const part: ControlTemplatePart = {
      id: n.partId || n.id,
      kind: n.partKind || 'text'
    };
    const textVal = resolveWiredBinding(n.id, 'text') ?? n.text;
    const bgVal = resolveWiredBinding(n.id, 'bg') ?? n.bg;
    const fgVal = resolveWiredBinding(n.id, 'fg') ?? n.fg;
    const borderVal = resolveWiredBinding(n.id, 'border') ?? n.border;
    const visProp = resolveWiredPropName(n.id, 'visible') ?? n.visibleProp;

    if (textVal) part.text = textVal;
    if (bgVal) part.bg = bgVal;
    if (fgVal) part.fg = fgVal;
    if (borderVal) part.border = borderVal;
    if (n.radius) part.radius = n.radius;
    if (n.padding) part.padding = n.padding;
    if (n.fontSize) part.fontSize = n.fontSize;
    if (n.valueExpr) part.valueExpr = n.valueExpr;
    if (visProp) part.visibleProp = visProp;
    return part;
  });

  const wiredTriggerIds = rootNode
    ? new Set(
        graph.edges
          .filter((e) => e.toNode === rootNode.id && e.toPort === 'triggers')
          .map((e) => e.fromNode)
      )
    : new Set<string>();

  const triggerNodes = graph.nodes
    .filter((n) => n.kind === 'tpl_trigger' && (wiredTriggerIds.size === 0 || wiredTriggerIds.has(n.id)))
    .sort((a, b) => a.y - b.y);

  const stateTriggers: ControlTemplateStateTrigger[] = triggerNodes.map((n) => {
    const tr: ControlTemplateStateTrigger = {
      state: n.triggerState || 'hover'
    };
    const bgVal = resolveWiredBinding(n.id, 'bg') ?? n.bg;
    const fgVal = resolveWiredBinding(n.id, 'fg') ?? n.fg;
    const borderVal = resolveWiredBinding(n.id, 'border') ?? n.border;
    if (bgVal) tr.bg = bgVal;
    if (fgVal) tr.fg = fgVal;
    if (borderVal) tr.border = borderVal;
    if (typeof n.triggerOpacity === 'number' && !Number.isNaN(n.triggerOpacity)) {
      tr.opacity = n.triggerOpacity;
    }
    return tr;
  });

  return { props, parts, stateTriggers };
}

/**
 * Convert a ControlTemplateNode into a full main-canvas SpecGraph using first-class
 * `tpl_prop`, `tpl_resource`, `tpl_part`, `tpl_trigger`, and `tpl_root` nodes.
 * Preserves any saved `templateSpecGraph` (including Groups, Reroutes & Wireless Portals).
 */
export function controlTemplateToSpecGraph(
  tpl: ControlTemplateNode,
  bundle?: ResourceBundleNode | null,
  initialSampleValues?: Record<string, string>
): SpecGraph {
  if (tpl.templateSpecGraph && tpl.templateSpecGraph.nodes.some((n) => n.kind === 'tpl_root')) {
    const saved = cloneGraph(tpl.templateSpecGraph);
    saved.nodes.forEach((n) => {
      if (n.kind === 'tpl_root') {
        n.templateName = tpl.templateName || n.templateName;
        n.targetKind = tpl.targetKind || n.targetKind;
        if (tpl.rootContainer) n.rootContainer = tpl.rootContainer;
        if (tpl.rootGapPx !== undefined) n.rootGapPx = tpl.rootGapPx;
        if (tpl.rootColumns !== undefined) n.rootColumns = tpl.rootColumns;
        if (tpl.rootMaxHeightPx !== undefined) n.rootMaxHeightPx = tpl.rootMaxHeightPx;
        if (tpl.rootAlign) n.rootAlign = tpl.rootAlign;
        if (tpl.rootBg !== undefined) n.rootBg = tpl.rootBg;
        if (tpl.rootFg !== undefined) n.rootFg = tpl.rootFg;
        if (tpl.rootBorder !== undefined) n.rootBorder = tpl.rootBorder;
        if (tpl.rootRadius !== undefined) n.rootRadius = tpl.rootRadius;
        if (tpl.rootPadding !== undefined) n.rootPadding = tpl.rootPadding;
        if (tpl.events) n.events = [...tpl.events];
      } else if (initialSampleValues && n.kind === 'tpl_prop' && initialSampleValues[n.propName] !== undefined) {
        n.sampleValue = initialSampleValues[n.propName];
      }
    });
    return saved;
  }

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const rootId = 'tpl_root_main';
  const rootNode: TplRootNode = {
    id: rootId,
    category: 'template',
    kind: 'tpl_root',
    name: tpl.templateName || tpl.name || 'TemplateRoot',
    templateName: tpl.templateName || tpl.name || 'CustomTemplate',
    targetKind: tpl.targetKind || 'card',
    rootContainer: tpl.rootContainer || 'border',
    rootGapPx: tpl.rootGapPx ?? 6,
    rootColumns: tpl.rootColumns ?? 2,
    rootMaxHeightPx: tpl.rootMaxHeightPx ?? 240,
    rootAlign: tpl.rootAlign || 'stretch',
    rootBg: tpl.rootBg,
    rootFg: tpl.rootFg,
    rootBorder: tpl.rootBorder,
    rootRadius: tpl.rootRadius,
    rootPadding: tpl.rootPadding,
    events: tpl.events ? [...tpl.events] : [],
    description: tpl.description || '',
    x: 680,
    y: 160
  };
  nodes.push(rootNode);

  const propNodeByName = new Map<string, string>();
  let leftY = 50;
  (tpl.props || []).forEach((p, idx) => {
    const id = `tpl_prop_${idx}`;
    propNodeByName.set(p.name, id);
    const pn: TplPropNode = {
      id,
      category: 'template',
      kind: 'tpl_prop',
      name: p.name,
      propName: p.name,
      propType: p.propType,
      defaultValue: p.defaultValue,
      sampleValue: initialSampleValues?.[p.name] ?? p.defaultValue,
      mode: p.mode || 'oneWay',
      x: 40,
      y: leftY
    };
    nodes.push(pn);
    leftY += 155;
  });

  const refResKeys = extractTemplateResourceKeys(tpl);
  const availKeys = [
    ...(bundle?.tokens || []).map((t) => t.key),
    ...(bundle?.entries || []).map((e) => e.key)
  ];
  const resKeysToCreate = [...new Set(refResKeys)];
  if (resKeysToCreate.length === 0 && availKeys.length > 0) {
    resKeysToCreate.push(...availKeys.slice(0, 3));
  }

  const resNodeByKey = new Map<string, string>();
  if (propsOrAny(tpl.props) && resKeysToCreate.length > 0) leftY += 20;
  resKeysToCreate.forEach((key, idx) => {
    const id = `tpl_res_${idx}`;
    resNodeByKey.set(key, id);
    const rn: TplResourceNode = {
      id,
      category: 'template',
      kind: 'tpl_resource',
      name: key,
      resourceKey: key,
      x: 40,
      y: leftY
    };
    nodes.push(rn);
    leftY += 145;
  });

  const tryWireToken = (raw: string | undefined, toNode: string, toPort: string): void => {
    if (!raw) return;
    const trimmed = raw.trim();
    const tplMatch = trimmed.match(/^\{tpl:([a-zA-Z0-9_]+)\}$/);
    if (tplMatch && propNodeByName.has(tplMatch[1])) {
      edges.push({
        id: uid('te'),
        fromNode: propNodeByName.get(tplMatch[1])!,
        fromPort: 'val',
        toNode,
        toPort
      });
      return;
    }
    const resMatch = trimmed.match(/^\{res:([a-zA-Z0-9_.-]+)\}$/);
    if (resMatch && resNodeByKey.has(resMatch[1])) {
      edges.push({
        id: uid('te'),
        fromNode: resNodeByKey.get(resMatch[1])!,
        fromPort: 'val',
        toNode,
        toPort
      });
    }
  };

  let midY = 50;
  (tpl.parts || []).forEach((part, idx) => {
    const id = part.id || `tpl_part_${idx}`;
    const partNode: TplPartNode = {
      id,
      category: 'template',
      kind: 'tpl_part',
      name: `${part.kind}_${idx + 1}`,
      partKind: part.kind,
      text: part.text,
      bg: part.bg,
      fg: part.fg,
      border: part.border,
      radius: part.radius,
      padding: part.padding,
      fontSize: part.fontSize,
      valueExpr: part.valueExpr,
      visibleProp: part.visibleProp,
      eventName: part.eventName,
      x: 360,
      y: midY
    };
    nodes.push(partNode);
    midY += 178;

    tryWireToken(part.text, id, 'text');
    tryWireToken(part.bg, id, 'bg');
    tryWireToken(part.fg, id, 'fg');
    tryWireToken(part.border, id, 'border');
    if (part.visibleProp && propNodeByName.has(part.visibleProp)) {
      edges.push({
        id: uid('te'),
        fromNode: propNodeByName.get(part.visibleProp)!,
        fromPort: 'val',
        toNode: id,
        toPort: 'visible'
      });
    }
    edges.push({
      id: uid('te'),
      fromNode: id,
      fromPort: 'part',
      toNode: rootId,
      toPort: 'parts'
    });
  });

  if ((tpl.parts || []).length > 0 && (tpl.stateTriggers || []).length > 0) midY += 20;
  (tpl.stateTriggers || []).forEach((tr, idx) => {
    const id = `tpl_trig_${idx}`;
    const trigNode: TplTriggerNode = {
      id,
      category: 'template',
      kind: 'tpl_trigger',
      name: `on_${tr.state}`,
      triggerState: tr.state,
      bg: tr.bg,
      fg: tr.fg,
      border: tr.border,
      opacity: tr.opacity,
      x: 360,
      y: midY
    };
    nodes.push(trigNode);
    midY += 160;

    tryWireToken(tr.bg, id, 'bg');
    tryWireToken(tr.fg, id, 'fg');
    tryWireToken(tr.border, id, 'border');
    edges.push({
      id: uid('te'),
      fromNode: id,
      fromPort: 'trigger',
      toNode: rootId,
      toPort: 'triggers'
    });
  });

  tryWireToken(tpl.rootBg, rootId, 'bg');
  tryWireToken(tpl.rootFg, rootId, 'fg');
  tryWireToken(tpl.rootBorder, rootId, 'border');

  rootNode.y = Math.max(90, Math.round(Math.max(leftY, midY) / 2 - 70));

  return {
    title: tpl.templateName || tpl.name || 'ControlTemplate',
    nodes,
    edges
  };
}

function propsOrAny(arr?: unknown[]): boolean {
  return Boolean(arr && arr.length > 0);
}

/**
 * Compile a full main-canvas ControlTemplate SpecGraph back into canonical ControlTemplateNode fields.
 * Transparently resolves bindings routed through Reroute waypoints & Wireless Portals (`portal_out`/`portal_in`).
 */
export function specGraphToControlTemplate(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  baseTpl?: Partial<ControlTemplateNode>
): {
  templateName: string;
  targetKind: ControlTemplateNode['targetKind'];
  rootContainer: ControlTemplateRootContainer;
  rootGapPx?: number;
  rootColumns?: number;
  rootMaxHeightPx?: number;
  rootAlign?: ControlTemplateRootAlign;
  rootBg?: string;
  rootFg?: string;
  rootBorder?: string;
  rootRadius?: string;
  rootPadding?: string;
  description: string;
  props: TemplatePropDef[];
  parts: ControlTemplatePart[];
  events: string[];
  stateTriggers: ControlTemplateStateTrigger[];
  samplePropValues: Record<string, string>;
  viewNodeCount: number;
} {
  const rootNode = graph.nodes.find((n): n is TplRootNode => n.kind === 'tpl_root') || null;

  const resolveBinding = (targetNodeId: string, toPort: string): string | null => {
    const src = resolveEffectiveSource(graph, targetNodeId, toPort);
    if (!src) return null;
    if (src.kind === 'tpl_prop') return `{tpl:${src.propName || src.name}}`;
    if (src.kind === 'tpl_resource') return `{res:${src.resourceKey || src.name}}`;
    return null;
  };

  const resolveVisibleProp = (targetNodeId: string): string | undefined => {
    const src = resolveEffectiveSource(graph, targetNodeId, 'visible');
    if (src && src.kind === 'tpl_prop') return src.propName || src.name;
    return undefined;
  };

  // Resolve ALL effective upstream nodes wired into a multi-input port (supporting reroutes & wireless portals!)
  const collectMultiInputSources = (targetNodeId: string, toPort: string): Set<string> => {
    const result = new Set<string>();
    const visited = new Set<string>();
    const walk = (nodeId: string, portId: string): void => {
      const key = `${nodeId}:${portId}`;
      if (visited.has(key)) return;
      visited.add(key);
      for (const edge of graph.edges) {
        if (edge.toNode !== nodeId || edge.toPort !== portId) continue;
        const src = graph.nodes.find((n) => n.id === edge.fromNode);
        if (!src) continue;
        if (src.kind === 'reroute') {
          walk(src.id, 'in');
        } else if (src.kind === 'portal_in') {
          const sender = graph.nodes.find((n) => n.kind === 'portal_out' && n.channel === src.channel);
          if (sender) walk(sender.id, 'in');
        } else {
          result.add(src.id);
        }
      }
    };
    walk(targetNodeId, toPort);
    return result;
  };

  const propNodes = graph.nodes
    .filter((n): n is TplPropNode => n.kind === 'tpl_prop')
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const samplePropValues: Record<string, string> = {};
  const props: TemplatePropDef[] = propNodes.map((pn) => {
    const pName = (pn.propName || pn.name || 'prop').trim() || 'prop';
    samplePropValues[pName] = pn.sampleValue ?? pn.defaultValue ?? '';
    return {
      name: pName,
      propType: pn.propType || 'String',
      defaultValue: pn.defaultValue ?? '',
      mode: pn.mode || 'oneWay'
    };
  });

  const connectedPartIds = rootNode ? collectMultiInputSources(rootNode.id, 'parts') : new Set<string>();
  const parentedPartIds = new Set(
    graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode)
  );
  const partNodes = graph.nodes
    .filter(
      (n): n is TplPartNode =>
        n.kind === 'tpl_part' &&
        !parentedPartIds.has(n.id) &&
        (connectedPartIds.size === 0 || connectedPartIds.has(n.id))
    )
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const viewNodeCount = graph.nodes.filter((n) => n.category === 'view').length;

  const parts: ControlTemplatePart[] = partNodes.map((pn) => {
    const part: ControlTemplatePart = {
      id: pn.id,
      kind: pn.partKind || 'text'
    };
    const textVal = resolveBinding(pn.id, 'text') ?? pn.text;
    const bgVal = resolveBinding(pn.id, 'bg') ?? pn.bg;
    const fgVal = resolveBinding(pn.id, 'fg') ?? pn.fg;
    const borderVal = resolveBinding(pn.id, 'border') ?? pn.border;
    const visProp = resolveVisibleProp(pn.id) ?? pn.visibleProp;

    if (textVal) part.text = textVal;
    if (bgVal) part.bg = bgVal;
    if (fgVal) part.fg = fgVal;
    if (borderVal) part.border = borderVal;
    if (pn.radius) part.radius = pn.radius;
    if (pn.padding) part.padding = pn.padding;
    if (pn.fontSize) part.fontSize = pn.fontSize;
    if (pn.valueExpr) part.valueExpr = pn.valueExpr;
    if (visProp) part.visibleProp = visProp;
    if (pn.eventName) part.eventName = pn.eventName;
    return part;
  });

  const connectedTrigIds = rootNode ? collectMultiInputSources(rootNode.id, 'triggers') : new Set<string>();
  const trigNodes = graph.nodes
    .filter((n): n is TplTriggerNode => n.kind === 'tpl_trigger' && (connectedTrigIds.size === 0 || connectedTrigIds.has(n.id)))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const stateTriggers: ControlTemplateStateTrigger[] = trigNodes.map((tn) => {
    const tr: ControlTemplateStateTrigger = {
      state: tn.triggerState || 'hover'
    };
    const bgVal = resolveBinding(tn.id, 'bg') ?? tn.bg;
    const fgVal = resolveBinding(tn.id, 'fg') ?? tn.fg;
    const borderVal = resolveBinding(tn.id, 'border') ?? tn.border;
    if (bgVal) tr.bg = bgVal;
    if (fgVal) tr.fg = fgVal;
    if (borderVal) tr.border = borderVal;
    if (typeof tn.opacity === 'number' && !Number.isNaN(tn.opacity)) tr.opacity = tn.opacity;
    return tr;
  });

  const rootBg = (rootNode ? resolveBinding(rootNode.id, 'bg') : null) ?? rootNode?.rootBg ?? baseTpl?.rootBg;
  const rootFg = (rootNode ? resolveBinding(rootNode.id, 'fg') : null) ?? rootNode?.rootFg ?? baseTpl?.rootFg;
  const rootBorder = (rootNode ? resolveBinding(rootNode.id, 'border') : null) ?? rootNode?.rootBorder ?? baseTpl?.rootBorder;

  const declaredEvents = new Set<string>(rootNode?.events ?? baseTpl?.events ?? []);
  graph.nodes.forEach((n) => {
    if (n.kind === 'tpl_part' && n.eventName?.trim() && n.eventName.trim() !== 'onClick') {
      declaredEvents.add(n.eventName.trim());
    } else if (n.kind === 'button' && n.eventName?.trim() && n.eventName.trim() !== 'onClick') {
      declaredEvents.add(n.eventName.trim());
    }
  });

  return {
    templateName: (rootNode?.templateName || baseTpl?.templateName || baseTpl?.name || 'CustomTemplate').trim(),
    targetKind: rootNode?.targetKind || baseTpl?.targetKind || 'card',
    rootContainer: rootNode?.rootContainer || baseTpl?.rootContainer || 'border',
    rootGapPx: rootNode?.rootGapPx ?? baseTpl?.rootGapPx,
    rootColumns: rootNode?.rootColumns ?? baseTpl?.rootColumns,
    rootMaxHeightPx: rootNode?.rootMaxHeightPx ?? baseTpl?.rootMaxHeightPx,
    rootAlign: rootNode?.rootAlign || baseTpl?.rootAlign,
    rootBg: rootBg || undefined,
    rootFg: rootFg || undefined,
    rootBorder: rootBorder || undefined,
    rootRadius: rootNode?.rootRadius ?? baseTpl?.rootRadius,
    rootPadding: rootNode?.rootPadding ?? baseTpl?.rootPadding,
    description: rootNode?.description ?? baseTpl?.description ?? '',
    props,
    parts,
    events: [...declaredEvents],
    stateTriggers,
    samplePropValues,
    viewNodeCount
  };
}
