import type {
  ControlTemplateGraph,
  ControlTemplateGraphEdge,
  ControlTemplateGraphNode,
  ControlTemplateNode,
  ControlTemplatePart,
  ControlTemplateStateTrigger,
  ResourceBundleNode,
  RuntimeStateMap,
  StyleTokenNode,
  TemplatePropDef
} from '../types.js';
import { uid } from '../utils.js';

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
