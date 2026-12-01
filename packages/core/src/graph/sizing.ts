import type {
  AppPreviewNode,
  AutoSizeDensity,
  GraphNode,
  GroupNode,
  NodeSizingMode,
  PreviewViewportPreset,
  ResizeHandleDir,
  TemplatePreviewNode
} from '../types.js';
import { getNodePorts } from './ports.js';

export const DEFAULT_NODE_WIDTH = 222;
export const DEFAULT_NODE_HEIGHT = 112;
export const APP_PREVIEW_CHROME_H = 110;
export const TPL_PREVIEW_CHROME_H = 136;

/** Vector Design layer nodes whose `width`/`height` fields represent Design Artboard pixel geometry rather than Graph Canvas card size. */
const DESIGN_ARTBOARD_KINDS = new Set<string>([
  'design_frame',
  'design_text',
  'design_vector_atom',
  'design_component',
  'design_instance'
]);

export function isDesignArtboardNode(node: Pick<GraphNode, 'kind'>): boolean {
  return DESIGN_ARTBOARD_KINDS.has(node.kind);
}

export interface NodeSizeConstraints {
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  defaultWidth: number;
  defaultHeight: number;
  resizable: boolean;
}

export interface EffectiveNodeSize {
  width: number;
  height: number;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  resizable: boolean;
  sizingMode: NodeSizingMode;
}

export interface PreviewViewportPresetDef {
  id: Exclude<PreviewViewportPreset, 'custom'>;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  scale: number;
}

export const APP_PREVIEW_VIEWPORT_PRESETS: PreviewViewportPresetDef[] = [
  { id: 'compact', label: 'Compact Card', shortLabel: 'Cmp', width: 280, height: 210, scale: 0.72 },
  { id: 'mobile', label: 'Mobile (375×520)', shortLabel: 'Mob', width: 375, height: 520, scale: 0.88 },
  { id: 'tablet', label: 'Tablet (560×440)', shortLabel: 'Tab', width: 560, height: 440, scale: 0.82 },
  { id: 'desktop', label: 'Desktop (760×500)', shortLabel: 'Desk', width: 760, height: 500, scale: 0.78 },
  { id: 'wide', label: 'Wide (960×580)', shortLabel: 'Wide', width: 960, height: 580, scale: 0.74 }
];

export const TEMPLATE_PREVIEW_VIEWPORT_PRESETS: PreviewViewportPresetDef[] = [
  { id: 'compact', label: 'Compact (240×148)', shortLabel: 'Cmp', width: 240, height: 148, scale: 1 },
  { id: 'mobile', label: 'Card (320×200)', shortLabel: 'Card', width: 320, height: 200, scale: 1 },
  { id: 'tablet', label: 'Medium (440×260)', shortLabel: 'Med', width: 440, height: 260, scale: 1 },
  { id: 'desktop', label: 'Showcase (580×340)', shortLabel: 'Show', width: 580, height: 340, scale: 1 },
  { id: 'wide', label: 'Wide (720×400)', shortLabel: 'Wide', width: 720, height: 400, scale: 1 }
];

export function clampNum(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Returns size bounds and defaults for any of the 69 node kinds, honoring per-node custom constraints. */
export function getNodeSizeConstraints(node: GraphNode): NodeSizeConstraints {
  let base: NodeSizeConstraints;
  if (node.kind === 'reroute') {
    base = {
      minWidth: 32,
      maxWidth: 32,
      minHeight: 32,
      maxHeight: 32,
      defaultWidth: 32,
      defaultHeight: 32,
      resizable: false
    };
  } else if (node.kind === 'group') {
    base = {
      minWidth: 220,
      maxWidth: 3600,
      minHeight: 140,
      maxHeight: 2600,
      defaultWidth: 520,
      defaultHeight: 360,
      resizable: true
    };
  } else if (node.kind === 'app_preview') {
    base = {
      minWidth: 220,
      maxWidth: 1400,
      minHeight: 140 + APP_PREVIEW_CHROME_H,
      maxHeight: 1000 + APP_PREVIEW_CHROME_H,
      defaultWidth: 320,
      defaultHeight: 240 + APP_PREVIEW_CHROME_H,
      resizable: true
    };
  } else if (node.kind === 'template_preview') {
    base = {
      minWidth: 200,
      maxWidth: 960,
      minHeight: 110 + TPL_PREVIEW_CHROME_H,
      maxHeight: 760 + TPL_PREVIEW_CHROME_H,
      defaultWidth: 280,
      defaultHeight: 168 + TPL_PREVIEW_CHROME_H,
      resizable: true
    };
  } else {
    const ports = getNodePorts(node);
    const maxPorts = Math.max(ports.inputs.length, ports.outputs.length, 1);
    const portMinH = Math.max(88, 68 + maxPorts * 21);
    base = {
      minWidth: 172,
      maxWidth: 920,
      minHeight: portMinH,
      maxHeight: 680,
      defaultWidth: DEFAULT_NODE_WIDTH,
      defaultHeight: Math.max(DEFAULT_NODE_HEIGHT, portMinH),
      resizable: true
    };
  }

  const minWidth = node.minWidth !== undefined ? Math.max(base.minWidth, node.minWidth) : base.minWidth;
  const maxWidth = node.maxWidth !== undefined ? Math.max(minWidth, Math.min(base.maxWidth, node.maxWidth)) : base.maxWidth;
  const minHeight = node.minHeight !== undefined ? Math.max(base.minHeight, node.minHeight) : base.minHeight;
  const maxHeight =
    node.maxHeight !== undefined ? Math.max(minHeight, Math.min(base.maxHeight, node.maxHeight)) : base.maxHeight;

  return { ...base, minWidth, maxWidth, minHeight, maxHeight };
}

/** Authoritative world-space dimensions for layout, routing, culling, minimap, groups & resizing. */
export function getEffectiveNodeSize(node: GraphNode): EffectiveNodeSize {
  const c = getNodeSizeConstraints(node);
  const designArtboard = isDesignArtboardNode(node);
  const rawW = designArtboard ? node.cardWidth : node.width;
  const rawH = designArtboard ? node.cardHeight : node.height;
  const sizingMode: NodeSizingMode = node.sizingMode ?? (rawW || rawH ? 'fixed' : 'hug');

  if (node.kind === 'reroute') {
    return { width: 32, height: 32, ...c, sizingMode: 'fixed' };
  }
  if (node.kind === 'group') {
    const width = clampNum(Math.round(node.width || c.defaultWidth), c.minWidth, c.maxWidth);
    const height = node.collapsed ? 42 : clampNum(Math.round(node.height || c.defaultHeight), c.minHeight, c.maxHeight);
    return { width, height, ...c, sizingMode: node.sizingMode ?? 'fixed' };
  }
  if (node.kind === 'app_preview') {
    const pw = clampNum(Math.round(node.width ?? node.previewWidth ?? 320), c.minWidth, c.maxWidth);
    const ph = clampNum(
      Math.round(node.height ?? (Number(node.previewHeight) || 240) + APP_PREVIEW_CHROME_H),
      c.minHeight,
      c.maxHeight
    );
    return { width: pw, height: ph, ...c, sizingMode };
  }
  if (node.kind === 'template_preview') {
    const pw = clampNum(Math.round(node.width ?? node.previewWidth ?? 280), c.minWidth, c.maxWidth);
    const ph = clampNum(
      Math.round(node.height ?? (Number(node.previewHeight) || 168) + TPL_PREVIEW_CHROME_H),
      c.minHeight,
      c.maxHeight
    );
    return { width: pw, height: ph, ...c, sizingMode };
  }

  const width =
    rawW !== undefined && rawW > 0
      ? clampNum(Math.round(rawW), c.minWidth, c.maxWidth)
      : c.defaultWidth;
  const height =
    rawH !== undefined && rawH > 0
      ? clampNum(Math.round(rawH), c.minHeight, c.maxHeight)
      : c.defaultHeight;
  return { width, height, ...c, sizingMode };
}

/** Updates a node's dimensions cleanly, syncing `previewWidth`/`previewHeight` for live preview nodes and keeping Design Artboard geometry intact. */
export function setNodeSize(
  node: GraphNode,
  next: { width?: number; height?: number; sizingMode?: NodeSizingMode }
): { width: number; height: number } {
  const c = getNodeSizeConstraints(node);
  if (!c.resizable) return { width: c.defaultWidth, height: c.defaultHeight };

  const cur = getEffectiveNodeSize(node);
  const w = next.width !== undefined ? clampNum(Math.round(next.width), c.minWidth, c.maxWidth) : cur.width;
  const h = next.height !== undefined ? clampNum(Math.round(next.height), c.minHeight, c.maxHeight) : cur.height;

  if (node.kind === 'group') {
    node.width = w;
    node.height = h;
  } else if (node.kind === 'app_preview') {
    node.width = w;
    node.height = h;
    node.previewWidth = w;
    node.previewHeight = Math.max(140, h - APP_PREVIEW_CHROME_H);
    node.viewportPreset = 'custom';
  } else if (node.kind === 'template_preview') {
    node.width = w;
    node.height = h;
    node.previewWidth = w;
    node.previewHeight = Math.max(110, h - TPL_PREVIEW_CHROME_H);
    node.viewportPreset = 'custom';
  } else if (isDesignArtboardNode(node)) {
    if (next.width !== undefined) node.cardWidth = w;
    if (next.height !== undefined) node.cardHeight = h;
  } else {
    if (next.width !== undefined) node.width = w;
    if (next.height !== undefined) node.height = h;
  }

  if (next.sizingMode !== undefined) {
    node.sizingMode = next.sizingMode;
  }
  return { width: w, height: h };
}

/** Applies a responsive device viewport preset (`compact` | `mobile` | `tablet` | `desktop` | `wide`) to a preview node. */
export function applyPreviewViewportPreset(
  node: AppPreviewNode | TemplatePreviewNode,
  presetId: Exclude<PreviewViewportPreset, 'custom'>
): { width: number; height: number } {
  const list = node.kind === 'app_preview' ? APP_PREVIEW_VIEWPORT_PRESETS : TEMPLATE_PREVIEW_VIEWPORT_PRESETS;
  const preset = list.find((p) => p.id === presetId) ?? list[0];
  const chromeH = node.kind === 'app_preview' ? APP_PREVIEW_CHROME_H : TPL_PREVIEW_CHROME_H;
  node.previewWidth = preset.width;
  node.previewHeight = preset.height;
  node.width = preset.width;
  node.height = preset.height + chromeH;
  node.sizingMode = 'fixed';
  node.viewportPreset = preset.id;
  if (node.kind === 'app_preview') {
    node.previewScale = preset.scale;
  }
  return { width: node.width, height: node.height };
}

/** Extracts representative content text length & line count to compute smart intrinsic auto-sizes. */
function measureNodeTextSummary(node: GraphNode): { primaryLen: number; extraLines: number } {
  switch (node.kind) {
    case 'lean_type':
      return { primaryLen: Math.max(node.name.length + 14, (node.body || '').split('\n')[0]?.length || 24), extraLines: Math.min(4, (node.body || '').split('\n').length - 1) };
    case 'lean_def':
      return { primaryLen: `${node.params || ''} : ${node.returnType || ''} := ${node.body || ''}`.length, extraLines: Math.min(3, (node.body || '').split('\n').length - 1) };
    case 'lean_theorem':
      return { primaryLen: Math.max((node.statement || '').length + 6, (node.tactics || '').length), extraLines: Math.min(3, (node.tactics || '').split('\n').length - 1) };
    case 'lean_tactic':
      return { primaryLen: `${node.pattern || ''} => ${node.expansion || ''}`.length, extraLines: 0 };
    case 'computed':
    case 'predicate':
    case 'action':
    case 'invariant':
      return { primaryLen: (node.expr || '').length + 4, extraLines: (node.expr || '').includes(';') ? 1 : 0 };
    case 'proof_rule':
      return { primaryLen: (node.expr || '').length + 8, extraLines: 0 };
    case 'state_machine':
      return { primaryLen: (node.states || []).join(' → ').length + 8, extraLines: Math.min(2, Math.floor((node.transitions?.length || 0) / 3)) };
    case 'validator':
      return { primaryLen: Math.max(24, ...(node.rules || []).map((r) => `${r.label}: ${r.expr}`.length)), extraLines: Math.min(2, Math.max(0, (node.rules?.length || 1) - 1)) };
    case 'datasource':
      return { primaryLen: Math.max((node.endpoint || '').length, (node.itemName || '').length + 18), extraLines: 1 };
    case 'data_query':
      return { primaryLen: `${node.whereExpr || ''} ${node.sortBy || ''} ${node.joinType || ''}`.length + 14, extraLines: 0 };
    case 'control_template':
      return { primaryLen: `${node.templateName || node.name} (${node.parts?.length || 0} parts)`.length + 8, extraLines: 1 };
    case 'code_block':
      return { primaryLen: Math.max(28, ...(node.staticCode || '').split('\n').slice(0, 4).map((l) => l.length)), extraLines: Math.min(4, (node.staticCode || '').split('\n').length - 1) };
    case 'table':
      return { primaryLen: (node.columns || []).map((c) => c.header).join(' | ').length + 10, extraLines: 0 };
    case 'text':
      return { primaryLen: `${node.prefixText || ''}${node.staticText || ''}${node.suffixText || ''}`.length + 8, extraLines: 0 };
    case 'alert':
      return { primaryLen: `${node.title || ''} ${node.staticText || ''}`.length + 6, extraLines: 0 };
    case 'nav_rail':
      return { primaryLen: `${node.brand || ''} ${(node.items || []).map((i) => i.label).join(' · ')}`.length + 8, extraLines: 0 };
    case 'command_bar':
      return { primaryLen: `${node.title || ''} ${(node.items || []).map((i) => i.label).join(' | ')}`.length + 8, extraLines: 0 };
    case 'dock_layout':
      return { primaryLen: `${node.title || ''} L:${node.leftSizePx} R:${node.rightSizePx} B:${node.bottomSizePx}`.length + 8, extraLines: 0 };
    case 'dock_pane':
      return { primaryLen: `${node.zone.toUpperCase()} · ${node.title || node.name}`.length + 10, extraLines: 0 };
    case 'tab_view':
      return { primaryLen: `${node.variant} [${(node.tabs || []).map((t) => t.label).join(' | ')}]`.length + 8, extraLines: 0 };
    case 'tab_page':
      return { primaryLen: `${node.title || node.name} (${node.layout})`.length + 10, extraLines: 0 };
    case 'ribbon':
      return { primaryLen: `${node.appTitle || node.name} · ${node.layoutMode} · ${node.theme}`.length + 10, extraLines: 0 };
    case 'ribbon_tab':
      return { primaryLen: `${node.label || node.name} [${node.keyTip || ''}]`.length + 10, extraLines: 0 };
    case 'ribbon_group':
      return { primaryLen: `${node.label || node.name} ${node.showDialogLauncher ? '↘' : ''}`.length + 10, extraLines: 0 };
    case 'ribbon_button':
      return { primaryLen: `${node.icon || ''} ${node.label || node.name} (${node.buttonKind})`.length + 8, extraLines: 0 };
    case 'ribbon_gallery':
      return { primaryLen: `${node.title || node.name} (${(node.items || []).length} items)`.length + 8, extraLines: 0 };
    default:
      return { primaryLen: Math.max(18, node.name.length + 12), extraLines: 0 };
  }
}

/**
 * Computes the ideal content-aware size for any node (`compact`, `comfortable`, or `expanded`),
 * optionally guided by real DOM measurement (`contentHint`) for live preview cards.
 */
export function computeIntrinsicAutoSize(
  node: GraphNode,
  opts: {
    density?: AutoSizeDensity;
    contentHint?: { width?: number; height?: number };
    allNodes?: readonly GraphNode[];
  } = {}
): { width: number; height: number } {
  const c = getNodeSizeConstraints(node);
  if (!c.resizable) return { width: c.defaultWidth, height: c.defaultHeight };
  const density = opts.density ?? 'comfortable';
  const padScale = density === 'compact' ? 0.88 : density === 'expanded' ? 1.18 : 1.0;

  if (node.kind === 'group') {
    const members = (opts.allNodes || []).filter((n) => {
      if (n.id === node.id || n.kind === 'group') return false;
      const sz = getEffectiveNodeSize(n);
      const cx = n.x + sz.width / 2;
      const cy = n.y + sz.height / 2;
      return cx >= node.x && cx <= node.x + node.width && cy >= node.y && cy <= node.y + node.height;
    });
    if (!members.length) return { width: c.defaultWidth, height: c.defaultHeight };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of members) {
      const sz = getEffectiveNodeSize(m);
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + sz.width);
      maxY = Math.max(maxY, m.y + sz.height);
    }
    const px = density === 'compact' ? 20 : density === 'expanded' ? 42 : 30;
    const pt = density === 'compact' ? 38 : 48;
    const pb = density === 'compact' ? 20 : 32;
    return {
      width: clampNum(Math.round(maxX - minX + px * 2), c.minWidth, c.maxWidth),
      height: clampNum(Math.round(maxY - minY + pt + pb), c.minHeight, c.maxHeight)
    };
  }

  if (node.kind === 'app_preview') {
    if (opts.contentHint?.width || opts.contentHint?.height) {
      const scale = clampNum(Number(node.previewScale) || 0.78, 0.4, 1.35);
      const targetW = opts.contentHint.width
        ? Math.round(opts.contentHint.width * scale + 46)
        : Math.round((node.previewWidth || 340) * padScale);
      const targetViewportH = opts.contentHint.height
        ? Math.round(opts.contentHint.height * scale + 24)
        : Math.round((node.previewHeight || 260) * padScale);
      return {
        width: clampNum(targetW, c.minWidth, c.maxWidth),
        height: clampNum(targetViewportH + APP_PREVIEW_CHROME_H, c.minHeight, c.maxHeight)
      };
    }
    const presetW = density === 'compact' ? 280 : density === 'expanded' ? 520 : 360;
    const presetH = density === 'compact' ? 200 : density === 'expanded' ? 380 : 260;
    return {
      width: clampNum(presetW, c.minWidth, c.maxWidth),
      height: clampNum(presetH + APP_PREVIEW_CHROME_H, c.minHeight, c.maxHeight)
    };
  }

  if (node.kind === 'template_preview') {
    if (opts.contentHint?.width || opts.contentHint?.height) {
      const targetW = opts.contentHint.width ? Math.round(opts.contentHint.width + 48) : 300;
      const targetH = opts.contentHint.height ? Math.round(opts.contentHint.height + 28) : 180;
      return {
        width: clampNum(targetW, c.minWidth, c.maxWidth),
        height: clampNum(targetH + TPL_PREVIEW_CHROME_H, c.minHeight, c.maxHeight)
      };
    }
    const presetW = density === 'compact' ? 240 : density === 'expanded' ? 400 : 300;
    const presetH = density === 'compact' ? 144 : density === 'expanded' ? 230 : 176;
    return {
      width: clampNum(presetW, c.minWidth, c.maxWidth),
      height: clampNum(presetH + TPL_PREVIEW_CHROME_H, c.minHeight, c.maxHeight)
    };
  }

  const ports = getNodePorts(node);
  const maxInLbl = ports.inputs.reduce((m, p) => Math.max(m, p.label.length), 0);
  const maxOutLbl = ports.outputs.reduce((m, p) => Math.max(m, p.label.length), 0);
  const portRowW = (maxInLbl + maxOutLbl) * 6.8 + 72;
  const headerW = (node.kind.length + node.name.length) * 7.2 + 96;
  const summary = measureNodeTextSummary(node);
  const codeW = Math.min(480, summary.primaryLen * 6.4 + 34);
  const rawW = Math.max(c.minWidth, portRowW, headerW, codeW) * padScale;

  const maxPorts = Math.max(ports.inputs.length, ports.outputs.length, 1);
  const rawH =
    (74 + maxPorts * 21 + (density === 'expanded' ? summary.extraLines * 18 + 14 : density === 'comfortable' ? summary.extraLines * 10 : 0)) *
    (density === 'compact' ? 0.94 : density === 'expanded' ? 1.08 : 1.0);

  return {
    width: clampNum(Math.round(rawW / 10) * 10, c.minWidth, Math.min(c.maxWidth, 540)),
    height: clampNum(Math.round(rawH / 4) * 4, c.minHeight, c.maxHeight)
  };
}

/** Lightly pushes overlapping sibling nodes apart after bulk auto-sizing so cards never stack on top of each other. */
export function resolveNodeSizeOverlaps(nodes: GraphNode[], gapX = 28, gapY = 22): number {
  const active = nodes
    .filter((n) => n.kind !== 'group' && n.kind !== 'reroute')
    .sort((a, b) => (Math.abs(a.x - b.x) < 40 ? a.y - b.y : a.x - b.x));

  let moved = 0;
  for (let pass = 0; pass < 3; pass++) {
    let passMoved = 0;
    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      const sa = getEffectiveNodeSize(a);
      for (let j = i + 1; j < active.length; j++) {
        const b = active[j];
        const sb = getEffectiveNodeSize(b);
        const overlapX = Math.min(a.x + sa.width + gapX, b.x + sb.width + gapX) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + sa.height + gapY, b.y + sb.height + gapY) - Math.max(a.y, b.y);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapY <= overlapX) {
            b.y = Math.round(a.y + sa.height + gapY);
          } else {
            b.x = Math.round(a.x + sa.width + gapX);
          }
          passMoved++;
          moved++;
        }
      }
    }
    if (passMoved === 0) break;
  }
  return moved;
}

/** Auto-sizes selected nodes (or ALL nodes if `targetIds` is omitted/empty) and optionally resolves overlaps & refits groups. */
export function applyAutoSizeToNodes(
  nodes: GraphNode[],
  targetIds?: Set<string> | null,
  opts: {
    density?: AutoSizeDensity;
    contentHints?: Map<string, { width?: number; height?: number }>;
    resolveOverlaps?: boolean;
    respectLock?: boolean;
  } = {}
): number {
  const onlySelected = Boolean(targetIds && targetIds.size > 0);
  const respectLock = opts.respectLock !== false;
  let updated = 0;

  for (const n of nodes) {
    if (n.kind === 'group' || n.kind === 'reroute') continue;
    if (onlySelected && !targetIds!.has(n.id)) continue;
    if (respectLock && n.sizeLocked) continue;

    const hint = opts.contentHints?.get(n.id);
    const ideal = computeIntrinsicAutoSize(n, { density: opts.density, contentHint: hint, allNodes: nodes });
    setNodeSize(n, { width: ideal.width, height: ideal.height, sizingMode: 'auto' });
    updated++;
  }

  if (opts.resolveOverlaps) {
    resolveNodeSizeOverlaps(nodes);
  }

  // Re-wrap targeted (or all) groups cleanly around their resized members
  for (const grp of nodes) {
    if (grp.kind !== 'group') continue;
    if (onlySelected && !targetIds!.has(grp.id)) continue;
    if (respectLock && grp.sizeLocked) continue;
    const members = nodes.filter((m) => {
      if (m.id === grp.id || m.kind === 'group') return false;
      const sz = getEffectiveNodeSize(m);
      const cx = m.x + sz.width / 2;
      const cy = m.y + sz.height / 2;
      return cx >= grp.x && cx <= grp.x + grp.width && cy >= grp.y && cy <= grp.y + grp.height;
    });
    if (!members.length) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const m of members) {
      const sz = getEffectiveNodeSize(m);
      minX = Math.min(minX, m.x);
      minY = Math.min(minY, m.y);
      maxX = Math.max(maxX, m.x + sz.width);
      maxY = Math.max(maxY, m.y + sz.height);
    }
    grp.x = Math.round(minX - 30);
    grp.y = Math.round(minY - 46);
    grp.width = Math.max(260, Math.round(maxX - minX + 60));
    grp.height = Math.max(180, Math.round(maxY - minY + 80));
    grp.sizingMode = 'auto';
    updated++;
  }

  return updated;
}

/** Resets selected (or all) nodes back to default Hug Content sizing. */
export function resetNodeSizes(nodes: GraphNode[], targetIds?: Set<string> | null): number {
  const onlySelected = Boolean(targetIds && targetIds.size > 0);
  let count = 0;
  for (const n of nodes) {
    if (n.kind === 'reroute') continue;
    if (onlySelected && !targetIds!.has(n.id)) continue;
    if (n.sizeLocked) continue;

    if (n.kind === 'app_preview') {
      n.previewWidth = 320;
      n.previewHeight = 240;
      n.previewScale = 0.78;
      n.width = undefined;
      n.height = undefined;
      n.viewportPreset = 'custom';
      n.sizingMode = 'hug';
      count++;
    } else if (n.kind === 'template_preview') {
      n.previewWidth = 280;
      n.previewHeight = 168;
      n.width = undefined;
      n.height = undefined;
      n.viewportPreset = 'custom';
      n.sizingMode = 'hug';
      count++;
    } else if (n.kind === 'group') {
      const ideal = computeIntrinsicAutoSize(n, { allNodes: nodes });
      n.width = ideal.width;
      n.height = ideal.height;
      n.sizingMode = 'hug';
      count++;
    } else if (isDesignArtboardNode(n)) {
      n.cardWidth = undefined;
      n.cardHeight = undefined;
      n.sizingMode = 'hug';
      count++;
    } else {
      n.width = undefined;
      n.height = undefined;
      n.sizingMode = 'hug';
      count++;
    }
  }
  return count;
}

/** Multi-select Match Width / Match Height / Match Size (Figma / Miro / Visio standard). */
export function matchNodeSizes(
  nodes: GraphNode[],
  selectedIds: Set<string>,
  axis: 'width' | 'height' | 'both',
  strategy: 'max' | 'min' | 'average' | 'first' = 'max'
): number {
  const targets = nodes.filter(
    (n) => selectedIds.has(n.id) && n.kind !== 'reroute' && n.kind !== 'group' && !n.sizeLocked
  );
  if (targets.length < 2) return 0;

  const sizes = targets.map((n) => getEffectiveNodeSize(n));
  const pick = (vals: number[]): number => {
    if (strategy === 'first') return vals[0];
    if (strategy === 'min') return Math.min(...vals);
    if (strategy === 'average') return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    return Math.max(...vals);
  };

  const targetW = pick(sizes.map((s) => s.width));
  const targetH = pick(sizes.map((s) => s.height));

  for (const n of targets) {
    setNodeSize(n, {
      width: axis === 'width' || axis === 'both' ? targetW : undefined,
      height: axis === 'height' || axis === 'both' ? targetH : undefined,
      sizingMode: 'fixed'
    });
  }
  return targets.length;
}

export interface SmartResizeGuide {
  orientation: 'vertical' | 'horizontal';
  kind: 'align' | 'match-size';
  /** World-space coordinate along the orthogonal axis (x for vertical line, y for horizontal line). */
  coord: number;
  start: number;
  end: number;
  label?: string;
}

export interface SmartResizeResult {
  x: number;
  y: number;
  width: number;
  height: number;
  guides: SmartResizeGuide[];
  snappedW: boolean;
  snappedH: boolean;
  matchedW: boolean;
  matchedH: boolean;
}

/**
 * Pure 8-handle geometric resize solver with:
 * - Corner & edge handles (`nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w`)
 * - Dynamic mid-drag aspect-ratio locking (`keepAspectRatio`)
 * - Symmetric center-anchored resizing (`centerAnchor`)
 * - Grid snapping (20px) + Magnetic Smart Alignment & Equal-Dimension (`=W` / `=H`) Guides
 */
export function computeSmartResizeRect(params: {
  handle: ResizeHandleDir;
  origRect: { x: number; y: number; width: number; height: number };
  dx: number;
  dy: number;
  constraints: NodeSizeConstraints;
  keepAspectRatio?: boolean;
  centerAnchor?: boolean;
  snapToGrid?: boolean;
  gridSize?: number;
  bypassSnap?: boolean;
  snapThreshold?: number;
  neighbors?: Array<{ id: string; x: number; y: number; width: number; height: number }>;
}): SmartResizeResult {
  const {
    handle,
    origRect,
    dx,
    dy,
    constraints,
    keepAspectRatio = false,
    centerAnchor = false,
    snapToGrid = false,
    gridSize = 20,
    bypassSnap = false,
    snapThreshold = 7,
    neighbors = []
  } = params;

  const hasW = handle.includes('w');
  const hasE = handle.includes('e');
  const hasN = handle.includes('n');
  const hasS = handle.includes('s');

  const mult = centerAnchor ? 2 : 1;
  let width = origRect.width;
  let height = origRect.height;

  if (hasE) width = origRect.width + dx * mult;
  else if (hasW) width = origRect.width - dx * mult;

  if (hasS) height = origRect.height + dy * mult;
  else if (hasN) height = origRect.height - dy * mult;

  width = clampNum(width, constraints.minWidth, constraints.maxWidth);
  height = clampNum(height, constraints.minHeight, constraints.maxHeight);

  // Dynamic Aspect Ratio Locking (Figma / React Flow standard)
  if (keepAspectRatio && origRect.height > 0 && origRect.width > 0) {
    const ratio = origRect.width / origRect.height;
    if ((hasE || hasW) && (hasN || hasS)) {
      const dwRatio = Math.abs(width - origRect.width) / origRect.width;
      const dhRatio = Math.abs(height - origRect.height) / origRect.height;
      if (dwRatio >= dhRatio) {
        height = clampNum(width / ratio, constraints.minHeight, constraints.maxHeight);
        width = clampNum(height * ratio, constraints.minWidth, constraints.maxWidth);
      } else {
        width = clampNum(height * ratio, constraints.minWidth, constraints.maxWidth);
        height = clampNum(width / ratio, constraints.minHeight, constraints.maxHeight);
      }
    } else if (hasE || hasW) {
      height = clampNum(width / ratio, constraints.minHeight, constraints.maxHeight);
      width = clampNum(height * ratio, constraints.minWidth, constraints.maxWidth);
    } else if (hasN || hasS) {
      width = clampNum(height * ratio, constraints.minWidth, constraints.maxWidth);
      height = clampNum(width / ratio, constraints.minHeight, constraints.maxHeight);
    }
  }

  let x = origRect.x;
  let y = origRect.y;

  if (centerAnchor) {
    x = origRect.x + (origRect.width - width) / 2;
    y = origRect.y + (origRect.height - height) / 2;
  } else {
    if (hasW) x = origRect.x + (origRect.width - width);
    if (hasN) y = origRect.y + (origRect.height - height);
  }

  const guides: SmartResizeGuide[] = [];
  let snappedW = false;
  let snappedH = false;
  let matchedW = false;
  let matchedH = false;

  // Smart Magnetic Guides (Edge alignment + Equal-Size matching)
  if (!bypassSnap && neighbors.length > 0) {
    const movingRight = hasE && !centerAnchor;
    const movingLeft = hasW && !centerAnchor;
    const movingBottom = hasS && !centerAnchor;
    const movingTop = hasN && !centerAnchor;

    // 1. Horizontal edge alignment & equal-width snap
    if (hasE || hasW) {
      let bestXDist = snapThreshold + 1;
      let bestXApply: (() => void) | null = null;
      let bestXGuide: SmartResizeGuide | null = null;

      for (const nb of neighbors) {
        const nbEdgesX = [nb.x, nb.x + nb.width, nb.x + nb.width / 2];
        if (movingRight) {
          const curR = x + width;
          for (const target of nbEdgesX) {
            const d = Math.abs(curR - target);
            if (d < bestXDist && target - x >= constraints.minWidth && target - x <= constraints.maxWidth) {
              bestXDist = d;
              bestXApply = () => {
                width = target - x;
                snappedW = true;
              };
              bestXGuide = {
                orientation: 'vertical',
                kind: 'align',
                coord: target,
                start: Math.min(y, nb.y) - 14,
                end: Math.max(y + height, nb.y + nb.height) + 14
              };
            }
          }
        } else if (movingLeft) {
          const curR = origRect.x + origRect.width;
          for (const target of nbEdgesX) {
            const d = Math.abs(x - target);
            const newW = curR - target;
            if (d < bestXDist && newW >= constraints.minWidth && newW <= constraints.maxWidth) {
              bestXDist = d;
              bestXApply = () => {
                x = target;
                width = newW;
                snappedW = true;
              };
              bestXGuide = {
                orientation: 'vertical',
                kind: 'align',
                coord: target,
                start: Math.min(y, nb.y) - 14,
                end: Math.max(y + height, nb.y + nb.height) + 14
              };
            }
          }
        }

        // Equal-width match snap (`=W`)
        const dwMatch = Math.abs(width - nb.width);
        if (dwMatch < bestXDist && nb.width >= constraints.minWidth && nb.width <= constraints.maxWidth) {
          bestXDist = dwMatch;
          bestXApply = () => {
            width = nb.width;
            if (centerAnchor) x = origRect.x + (origRect.width - width) / 2;
            else if (hasW) x = origRect.x + (origRect.width - width);
            snappedW = true;
            matchedW = true;
          };
          bestXGuide = {
            orientation: 'horizontal',
            kind: 'match-size',
            coord: nb.y - 10,
            start: nb.x,
            end: nb.x + nb.width,
            label: `=W ${Math.round(nb.width)}px`
          };
        }
      }

      if (bestXApply) {
        bestXApply();
        if (bestXGuide) guides.push(bestXGuide);
      }
    }

    // 2. Vertical edge alignment & equal-height snap
    if (hasN || hasS) {
      let bestYDist = snapThreshold + 1;
      let bestYApply: (() => void) | null = null;
      let bestYGuide: SmartResizeGuide | null = null;

      for (const nb of neighbors) {
        const nbEdgesY = [nb.y, nb.y + nb.height, nb.y + nb.height / 2];
        if (movingBottom) {
          const curB = y + height;
          for (const target of nbEdgesY) {
            const d = Math.abs(curB - target);
            if (d < bestYDist && target - y >= constraints.minHeight && target - y <= constraints.maxHeight) {
              bestYDist = d;
              bestYApply = () => {
                height = target - y;
                snappedH = true;
              };
              bestYGuide = {
                orientation: 'horizontal',
                kind: 'align',
                coord: target,
                start: Math.min(x, nb.x) - 14,
                end: Math.max(x + width, nb.x + nb.width) + 14
              };
            }
          }
        } else if (movingTop) {
          const curB = origRect.y + origRect.height;
          for (const target of nbEdgesY) {
            const d = Math.abs(y - target);
            const newH = curB - target;
            if (d < bestYDist && newH >= constraints.minHeight && newH <= constraints.maxHeight) {
              bestYDist = d;
              bestYApply = () => {
                y = target;
                height = newH;
                snappedH = true;
              };
              bestYGuide = {
                orientation: 'horizontal',
                kind: 'align',
                coord: target,
                start: Math.min(x, nb.x) - 14,
                end: Math.max(x + width, nb.x + nb.width) + 14
              };
            }
          }
        }

        // Equal-height match snap (`=H`)
        const dhMatch = Math.abs(height - nb.height);
        if (dhMatch < bestYDist && nb.height >= constraints.minHeight && nb.height <= constraints.maxHeight) {
          bestYDist = dhMatch;
          bestYApply = () => {
            height = nb.height;
            if (centerAnchor) y = origRect.y + (origRect.height - height) / 2;
            else if (hasN) y = origRect.y + (origRect.height - height);
            snappedH = true;
            matchedH = true;
          };
          bestYGuide = {
            orientation: 'vertical',
            kind: 'match-size',
            coord: nb.x - 10,
            start: nb.y,
            end: nb.y + nb.height,
            label: `=H ${Math.round(nb.height)}px`
          };
        }
      }

      if (bestYApply) {
        bestYApply();
        if (bestYGuide) guides.push(bestYGuide);
      }
    }
  }

  // Grid snapping fallback (for unsnapped axes)
  if (!bypassSnap && snapToGrid && gridSize > 1) {
    if ((hasE || hasW) && !snappedW) {
      const snapW = clampNum(Math.round(width / gridSize) * gridSize, constraints.minWidth, constraints.maxWidth);
      if (centerAnchor) x = origRect.x + (origRect.width - snapW) / 2;
      else if (hasW) x = origRect.x + (origRect.width - snapW);
      width = snapW;
    }
    if ((hasN || hasS) && !snappedH) {
      const snapH = clampNum(Math.round(height / gridSize) * gridSize, constraints.minHeight, constraints.maxHeight);
      if (centerAnchor) y = origRect.y + (origRect.height - snapH) / 2;
      else if (hasN) y = origRect.y + (origRect.height - snapH);
      height = snapH;
    }
  }

  // Re-enforce aspect ratio if locked and a single axis snapped
  if (keepAspectRatio && origRect.height > 0 && origRect.width > 0) {
    const ratio = origRect.width / origRect.height;
    height = clampNum(width / ratio, constraints.minHeight, constraints.maxHeight);
    width = clampNum(height * ratio, constraints.minWidth, constraints.maxWidth);
    if (centerAnchor) {
      x = origRect.x + (origRect.width - width) / 2;
      y = origRect.y + (origRect.height - height) / 2;
    } else {
      if (hasW) x = origRect.x + (origRect.width - width);
      if (hasN) y = origRect.y + (origRect.height - height);
    }
  }

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(clampNum(width, constraints.minWidth, constraints.maxWidth)),
    height: Math.round(clampNum(height, constraints.minHeight, constraints.maxHeight)),
    guides,
    snappedW,
    snappedH,
    matchedW,
    matchedH
  };
}
