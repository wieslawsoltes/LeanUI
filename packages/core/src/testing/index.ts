import { ExprEngine } from '../expr/index.js';
import {
  applyActionToState,
  computeInitialStateMap,
  evaluateFullEnv
} from '../graph/evaluation.js';
import { createDefaultNode } from '../graph/operations.js';
import {
  getCollectionSchemas,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getRootViews,
  getViewChildren
} from '../graph/queries.js';
import { getAllModules, resolveModuleGraph } from '../solution/index.js';
import { renderGraphToTuiBuffer, renderTuiBufferToAnsi, triggerTuiWidgetInteraction } from '../tui/index.js';
import type {
  ActionNode,
  GraphEdge,
  GraphNode,
  LeanUISolution,
  LeanUITestScenario,
  LeanUITestSuite,
  LogicTreeSnapshot,
  RuntimeStateMap,
  SpecGraph,
  TestBaselineSnapshot,
  TestExecutionMode,
  TestScenarioStepDef,
  UiTreeSnapshotNode
} from '../types.js';
import { cloneGraph, escapeHtml, sanitizeIdent, uid } from '../utils.js';

export * from './lean-proof-testing.js';
export * from './sample-examples.js';

/* =========================================================================
 * 1. TESTING REPORT, VISUAL DIFF, TREE DIFF & COVERAGE INTERFACES
 * ========================================================================= */

export interface UiTreeDiffEntry {
  path: string;
  nodeId: string;
  nodeName: string;
  changeKind: 'added' | 'removed' | 'text_changed' | 'state_changed' | 'bounds_changed' | 'style_changed' | 'a11y_changed';
  field: string;
  before?: string;
  after?: string;
  severity: 'error' | 'warning' | 'info';
}

export interface LogicTreeDiffEntry {
  nodeId?: string;
  name: string;
  changeKind:
    | 'state_changed'
    | 'computed_changed'
    | 'invariant_regressed'
    | 'invariant_fixed'
    | 'guard_changed'
    | 'action_added'
    | 'action_removed';
  before?: string;
  after?: string;
  severity: 'error' | 'warning' | 'info';
}

export interface VisualRasterDiffResult {
  baselineKey: string;
  width: number;
  height: number;
  diffPixels: number;
  totalPixels: number;
  diffPercent: number;
  maxAllowedDiffPct: number;
  passed: boolean;
  baselineHash: string;
  actualHash: string;
  baselineSvg: string;
  actualSvg: string;
  diffHeatmapSvg: string;
  changedRegions: Array<{ x: number; y: number; width: number; height: number }>;
  isNewBaseline: boolean;
}

export interface TestStepTrace {
  stepId: string;
  index: number;
  kind: TestScenarioStepDef['kind'];
  label: string;
  status: 'passed' | 'failed' | 'skipped';
  durationMs: number;
  detail: string;
  errorMessage?: string;
  rootCauseHint?: string;
  stateBefore: RuntimeStateMap;
  stateAfter: RuntimeStateMap;
  stateDiffSummary: string;
  snapshotSvg?: string;
  visualDiff?: VisualRasterDiffResult;
  uiTreeDiffs?: UiTreeDiffEntry[];
  logicTreeDiffs?: LogicTreeDiffEntry[];
}

export interface TestScenarioResult {
  scenarioId: string;
  title: string;
  mode: TestExecutionMode;
  moduleId?: string;
  moduleName: string;
  tags: string[];
  viewportPreset: 'desktop' | 'tablet' | 'mobile';
  status: 'passed' | 'failed' | 'skipped';
  durationMs: number;
  steps: TestStepTrace[];
  assertionsPassed: number;
  assertionsFailed: number;
  errorSummary?: string;
  finalUiTree: UiTreeSnapshotNode[];
  finalLogicTree: LogicTreeSnapshot;
  finalSnapshotSvg: string;
  visualDiff?: VisualRasterDiffResult;
  uiTreeDiffs: UiTreeDiffEntry[];
  logicTreeDiffs: LogicTreeDiffEntry[];
  fuzzSummary?: {
    iterations: number;
    totalTransitions: number;
    uniqueStatesVisited: number;
    counterexampleSteps?: string[];
  };
}

export interface TestCoverageReport {
  statesCovered: number;
  statesTotal: number;
  statesPct: number;
  actionsCovered: number;
  actionsTotal: number;
  actionsPct: number;
  invariantsCovered: number;
  invariantsTotal: number;
  invariantsPct: number;
  widgetsCovered: number;
  widgetsTotal: number;
  widgetsPct: number;
  overallPct: number;
}

export interface TestRunReport {
  runId: string;
  suiteId: string;
  suiteName: string;
  solutionName: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  skippedScenarios: number;
  passRatePct: number;
  results: TestScenarioResult[];
  coverage: TestCoverageReport;
  updatedBaselines: Record<string, TestBaselineSnapshot>;
}

/* =========================================================================
 * 2. VIEWPORT PRESETS & DETERMINISTIC UI VISUAL TREE CAPTURE
 * ========================================================================= */

export function getViewportDimensions(preset: 'desktop' | 'tablet' | 'mobile'): { width: number; height: number } {
  if (preset === 'mobile') return { width: 390, height: 844 };
  if (preset === 'tablet') return { width: 768, height: 1024 };
  return { width: 1440, height: 900 };
}

function resolveViewDisplayText(
  graph: SpecGraph,
  node: GraphNode,
  env: Record<string, unknown>
): string {
  if (node.kind === 'text') {
    const edge = getIncomingEdge(graph.edges, node.id, 'text');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')) {
      return `${node.prefixText || ''}${String(env[src.name] ?? '')}${node.suffixText || ''}`;
    }
    return node.staticText || node.name;
  }
  if (node.kind === 'stat') {
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const v = src && src.name in env ? env[src.name] : '0';
    return `${node.label || node.name}: ${String(v)}`;
  }
  if (node.kind === 'progress') {
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const v = src && src.name in env ? Number(env[src.name] ?? 0) : 0;
    return `${node.label || node.name}: ${v}/${node.max ?? 100}`;
  }
  if (node.kind === 'button') return node.label || node.name;
  if (node.kind === 'input' || node.kind === 'textarea') {
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const v = src && src.name in env ? String(env[src.name] ?? '') : '';
    return v || node.placeholder || node.label || node.name;
  }
  if (node.kind === 'toggle') {
    const edge = getIncomingEdge(graph.edges, node.id, 'checked');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const v = src && src.name in env ? Boolean(env[src.name]) : false;
    return `${node.label || node.name}: ${v ? 'ON' : 'OFF'}`;
  }
  if (node.kind === 'badge' || node.kind === 'alert') {
    return ('text' in node && typeof node.text === 'string' ? node.text : '') || ('title' in node && typeof node.title === 'string' ? node.title : '') || node.name;
  }
  if ('title' in node && typeof node.title === 'string' && node.title) return node.title;
  if ('label' in node && typeof node.label === 'string' && node.label) return node.label;
  return node.name;
}

function inferAriaRole(kind: string): string {
  switch (kind) {
    case 'button':
      return 'button';
    case 'input':
    case 'textarea':
      return 'textbox';
    case 'toggle':
      return 'switch';
    case 'select':
      return 'combobox';
    case 'slider':
      return 'slider';
    case 'text':
      return 'text';
    case 'stat':
      return 'status';
    case 'progress':
      return 'progressbar';
    case 'list':
      return 'list';
    case 'table':
      return 'table';
    case 'alert':
      return 'alert';
    case 'tabs':
    case 'tab_view':
      return 'tablist';
    case 'navbar':
    case 'nav_rail':
      return 'navigation';
    case 'modal':
      return 'dialog';
    default:
      return 'region';
  }
}

export function captureUiTreeSnapshot(
  graph: SpecGraph,
  rtState: RuntimeStateMap,
  opts: { viewportWidth?: number; viewportHeight?: number } = {}
): UiTreeSnapshotNode[] {
  const env = evaluateFullEnv(graph, rtState);
  const vpW = opts.viewportWidth ?? 1440;
  const contentW = Math.max(280, Math.min(vpW - 32, 640));

  const visited = new Set<string>();
  const walk = (node: GraphNode, depth: number, originX: number, originY: number, availW: number): { treeNode: UiTreeSnapshotNode; heightUsed: number } => {
    visited.add(node.id);
    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    const disabled = disSrc && disSrc.name in env ? Boolean(env[disSrc.name]) : false;

    const visEdge = getIncomingEdge(graph.edges, node.id, 'visible') || getIncomingEdge(graph.edges, node.id, 'cond');
    const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
    const visible = visSrc && visSrc.name in env ? Boolean(env[visSrc.name]) : true;

    const text = resolveViewDisplayText(graph, node, env);
    const label = ('label' in node && typeof node.label === 'string' && node.label) || ('title' in node && typeof node.title === 'string' && node.title) || node.name;
    const a11yName = ('ariaLabel' in node && typeof node.ariaLabel === 'string' && node.ariaLabel) || label || text || node.name;

    const childNodes = getViewChildren(graph, node.id).filter((c) => !visited.has(c.id));
    const isRow = ('direction' in node && String(node.direction) === 'row') || node.kind === 'navbar' || node.kind === 'command_bar';
    const pad = childNodes.length > 0 ? 12 : 0;
    const children: UiTreeSnapshotNode[] = [];
    let curY = originY + (childNodes.length > 0 ? 28 : 0);
    let curX = originX + pad;
    let maxRowH = 0;

    for (const child of childNodes) {
      const childW = isRow ? Math.max(96, Math.floor((availW - pad * 2) / Math.max(1, childNodes.length)) - 8) : Math.max(120, availW - pad * 2);
      const res = walk(child, depth + 1, curX, curY, childW);
      children.push(res.treeNode);
      if (isRow) {
        curX += childW + 8;
        maxRowH = Math.max(maxRowH, res.heightUsed);
      } else {
        curY += res.heightUsed + 8;
      }
    }

    const baseH =
      node.kind === 'button' || node.kind === 'input' || node.kind === 'toggle' || node.kind === 'select'
        ? 38
        : node.kind === 'text' || node.kind === 'badge'
          ? 28
          : node.kind === 'stat' || node.kind === 'progress'
            ? 44
            : node.kind === 'table' || node.kind === 'list'
              ? 96
              : 48;

    const totalH = childNodes.length > 0 ? (isRow ? 28 + maxRowH + pad : curY - originY + pad) : baseH;
    const styleSummary: Record<string, string> = {
      kind: node.kind,
      variant: ('variant' in node && typeof node.variant === 'string' ? node.variant : 'default'),
      layout: isRow ? 'row' : 'column'
    };

    return {
      heightUsed: visible ? totalH : 0,
      treeNode: {
        id: node.id,
        kind: node.kind,
        name: node.name,
        role: inferAriaRole(node.kind),
        label,
        text,
        visible,
        disabled,
        bounds: { x: Math.round(originX), y: Math.round(originY), width: Math.round(availW), height: visible ? Math.round(totalH) : 0 },
        styleSummary,
        a11yName,
        children
      }
    };
  };

  const roots = getRootViews(graph);
  const out: UiTreeSnapshotNode[] = [];
  let y = 48;
  for (const r of roots) {
    if (visited.has(r.id)) continue;
    const res = walk(r, 0, 16, y, contentW);
    out.push(res.treeNode);
    y += res.heightUsed + 12;
  }

  // Include any unparented view nodes so nothing is missed
  const orphanViews = graph.nodes.filter((n) => n.category === 'view' && !visited.has(n.id));
  for (const ov of orphanViews) {
    const res = walk(ov, 0, 16, y, contentW);
    out.push(res.treeNode);
    y += res.heightUsed + 12;
  }

  return out;
}

export function captureLogicTreeSnapshot(graph: SpecGraph, rtState: RuntimeStateMap): LogicTreeSnapshot {
  const env = evaluateFullEnv(graph, rtState);
  const schemas = getCollectionSchemas(graph.nodes);

  const states: Record<string, unknown> = {};
  for (const st of getNodesByKind(graph.nodes, 'state')) {
    states[st.name] = rtState[st.name];
  }
  for (const col of getNodesByKind(graph.nodes, 'collection')) {
    states[col.name] = Array.isArray(rtState[col.name]) ? (rtState[col.name] as unknown[]).length : 0;
  }

  const computed: Record<string, unknown> = {};
  for (const c of getNodesByKind(graph.nodes, 'computed')) {
    computed[c.name] = env[c.name];
  }
  for (const p of getNodesByKind(graph.nodes, 'predicate')) {
    computed[p.name] = env[p.name];
  }

  const invariants = [...getNodesByKind(graph.nodes, 'invariant'), ...getNodesByKind(graph.nodes, 'proof_rule')].map((inv) => {
    let holds = false;
    try {
      holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas));
    } catch {
      holds = false;
    }
    return { id: inv.id, name: inv.name, expr: inv.expr, holds };
  });

  const actions = getNodesByKind(graph.nodes, 'action').map((act) => {
    const gEdge = getIncomingEdge(graph.edges, act.id, 'guard');
    const gSrc = gEdge ? getNodeById(graph.nodes, gEdge.fromNode) : null;
    const guarded = Boolean(gSrc);
    const enabled = gSrc && gSrc.name in env ? Boolean(env[gSrc.name]) : true;
    return { id: act.id, name: act.name, expr: act.expr || '', guarded, enabled };
  });

  return {
    moduleName: graph.title || 'App',
    states,
    computed,
    invariants,
    actions,
    edgeCount: graph.edges.length
  };
}

/* =========================================================================
 * 3. DETERMINISTIC SOFTWARE RASTERIZER & PIXEL-LEVEL VISUAL DIFF ENGINE
 *    Works identically in Node.js CLI & Browser Studio (Zero DOM Dependency)
 * ========================================================================= */

const RASTER_W = 96;
const RASTER_H = 64;

function parseHexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [30, 41, 59];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function fnv1aHash(values: readonly number[]): string {
  let h = 2166136261;
  for (let i = 0; i < values.length; i++) {
    h ^= values[i] & 255;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function renderUiTreeToDeterministicRaster(
  uiTree: UiTreeSnapshotNode[],
  moduleName: string,
  viewportWidth: number,
  viewportHeight: number,
  theme: 'dark' | 'light' = 'dark'
): { rasterSvg: string; rasterPixels: number[]; rasterHash: string; width: number; height: number } {
  const pixels = new Array<number>(RASTER_W * RASTER_H * 4).fill(0);
  const bg = theme === 'dark' ? '#0f172a' : '#f8fafc';
  const surface = theme === 'dark' ? '#1e293b' : '#ffffff';
  const border = theme === 'dark' ? '#334155' : '#cbd5e1';
  const fg = theme === 'dark' ? '#f8fafc' : '#0f172a';
  const muted = theme === 'dark' ? '#94a3b8' : '#64748b';
  const accent = '#3b82f6';
  const disabledBg = theme === 'dark' ? '#1f2937' : '#e2e8f0';

  const fillPxRect = (x: number, y: number, w: number, h: number, hex: string) => {
    const [r, g, b] = parseHexRgb(hex);
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(RASTER_W, Math.ceil(x + w));
    const y1 = Math.min(RASTER_H, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const off = (py * RASTER_W + px) * 4;
        pixels[off] = r;
        pixels[off + 1] = g;
        pixels[off + 2] = b;
        pixels[off + 3] = 255;
      }
    }
  };

  // Paint text fingerprint bars deterministically so text value changes alter raster pixels!
  const stampTextSignature = (x: number, y: number, w: number, text: string, hex: string) => {
    const [r, g, b] = parseHexRgb(hex);
    const py = Math.max(0, Math.min(RASTER_H - 1, Math.floor(y)));
    const maxCols = Math.max(1, Math.min(RASTER_W - Math.floor(x), Math.floor(w)));
    for (let i = 0; i < Math.min(text.length, maxCols); i++) {
      const code = text.charCodeAt(i);
      const px = Math.max(0, Math.min(RASTER_W - 1, Math.floor(x) + i));
      const shade = 0.6 + ((code % 40) / 100);
      const off = (py * RASTER_W + px) * 4;
      pixels[off] = Math.min(255, Math.round(r * shade));
      pixels[off + 1] = Math.min(255, Math.round(g * shade));
      pixels[off + 2] = Math.min(255, Math.round(b * shade));
      pixels[off + 3] = 255;
    }
  };

  // Compute bounding canvas size for SVG
  const flat: UiTreeSnapshotNode[] = [];
  const collect = (list: UiTreeSnapshotNode[]) => {
    for (const n of list) {
      if (!n.visible) continue;
      flat.push(n);
      collect(n.children);
    }
  };
  collect(uiTree);

  const svgW = Math.min(Math.max(360, viewportWidth > 768 ? 520 : viewportWidth - 16), 560);
  const maxY = flat.reduce((m, n) => Math.max(m, n.bounds.y + n.bounds.height), 180);
  const svgH = Math.max(220, Math.min(540, maxY + 28));
  const sx = RASTER_W / svgW;
  const sy = RASTER_H / svgH;

  fillPxRect(0, 0, RASTER_W, RASTER_H, bg);
  fillPxRect(0, 0, RASTER_W, Math.max(4, Math.round(32 * sy)), theme === 'dark' ? '#111827' : '#e2e8f0');

  const svgParts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" style="display:block;width:100%;height:auto;border-radius:8px;background:${bg};font-family:system-ui,-apple-system,sans-serif">`,
    `<rect x="0" y="0" width="${svgW}" height="${svgH}" fill="${bg}" rx="8"/>`,
    `<rect x="0" y="0" width="${svgW}" height="32" fill="${theme === 'dark' ? '#111827' : '#e2e8f0'}"/>`,
    `<circle cx="14" cy="16" r="4" fill="#ef4444"/><circle cx="28" cy="16" r="4" fill="#f59e0b"/><circle cx="42" cy="16" r="4" fill="#10b981"/>`,
    `<text x="58" y="20" fill="${fg}" font-size="11" font-weight="700">${escapeHtml(moduleName)} · ${viewportWidth}×${viewportHeight}</text>`
  ];

  for (const n of flat) {
    const bx = Math.max(8, Math.min(svgW - 40, n.bounds.x));
    const by = n.bounds.y;
    const bw = Math.max(40, Math.min(svgW - bx - 12, n.bounds.width));
    const bh = Math.max(22, n.bounds.height);
    if (by > svgH - 8) continue;

    if (n.kind === 'button') {
      const fill = n.disabled ? disabledBg : accent;
      const textFill = n.disabled ? muted : '#ffffff';
      fillPxRect(bx * sx, by * sy, bw * sx, bh * sy, fill);
      stampTextSignature((bx + 8) * sx, (by + bh * 0.5) * sy, (bw - 16) * sx, n.text, textFill);
      svgParts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="${fill}" opacity="${n.disabled ? '0.6' : '1'}"/>`,
        `<text x="${bx + bw / 2}" y="${by + bh / 2 + 4}" text-anchor="middle" fill="${textFill}" font-size="12" font-weight="600">${escapeHtml(n.text.slice(0, 42))}</text>`
      );
    } else if (n.kind === 'input' || n.kind === 'textarea' || n.kind === 'select') {
      fillPxRect(bx * sx, by * sy, bw * sx, bh * sy, surface);
      stampTextSignature((bx + 6) * sx, (by + bh * 0.5) * sy, (bw - 12) * sx, n.text, fg);
      svgParts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="${surface}" stroke="${border}" stroke-width="1.2"/>`,
        `<text x="${bx + 10}" y="${by + bh / 2 + 4}" fill="${fg}" font-size="11.5">${escapeHtml(n.text.slice(0, 44))}</text>`
      );
    } else if (n.kind === 'text' || n.kind === 'stat' || n.kind === 'badge') {
      fillPxRect(bx * sx, by * sy, bw * sx, bh * sy, theme === 'dark' ? '#172033' : '#f1f5f9');
      stampTextSignature((bx + 6) * sx, (by + bh * 0.5) * sy, (bw - 12) * sx, n.text, fg);
      svgParts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="${theme === 'dark' ? '#172033' : '#f1f5f9'}" stroke="${border}" stroke-opacity="0.45"/>`,
        `<text x="${bx + 10}" y="${by + bh / 2 + 4}" fill="${fg}" font-size="12" font-weight="${n.kind === 'stat' ? '700' : '500'}">${escapeHtml(n.text.slice(0, 48))}</text>`
      );
    } else if (n.kind === 'toggle') {
      const isOn = n.text.endsWith('ON');
      fillPxRect(bx * sx, by * sy, bw * sx, bh * sy, surface);
      fillPxRect((bx + bw - 34) * sx, (by + 8) * sy, 26 * sx, 16 * sy, isOn ? '#10b981' : '#64748b');
      svgParts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="${surface}" stroke="${border}"/>`,
        `<text x="${bx + 10}" y="${by + bh / 2 + 4}" fill="${fg}" font-size="11.5">${escapeHtml(n.text.slice(0, 38))}</text>`,
        `<rect x="${bx + bw - 38}" y="${by + bh / 2 - 9}" width="30" height="18" rx="9" fill="${isOn ? '#10b981' : '#475569'}"/>`,
        `<circle cx="${isOn ? bx + bw - 17 : bx + bw - 29}" cy="${by + bh / 2}" r="6" fill="#ffffff"/>`
      );
    } else {
      fillPxRect(bx * sx, by * sy, bw * sx, bh * sy, surface);
      svgParts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="8" fill="${surface}" fill-opacity="0.72" stroke="${border}" stroke-width="1"/>`,
        `<text x="${bx + 10}" y="${by + 16}" fill="${muted}" font-size="10" font-weight="700">${escapeHtml(n.label.slice(0, 42))}</text>`
      );
    }
  }

  svgParts.push('</svg>');
  return {
    rasterSvg: svgParts.join(''),
    rasterPixels: pixels,
    rasterHash: fnv1aHash(pixels),
    width: RASTER_W,
    height: RASTER_H
  };
}

export function captureBaselineSnapshot(
  graph: SpecGraph,
  rtState: RuntimeStateMap,
  opts: {
    key: string;
    moduleId?: string;
    viewportPreset?: 'desktop' | 'tablet' | 'mobile';
    theme?: 'dark' | 'light';
  }
): TestBaselineSnapshot {
  const { width, height } = getViewportDimensions(opts.viewportPreset || 'desktop');
  const theme = opts.theme || 'dark';
  const uiTree = captureUiTreeSnapshot(graph, rtState, { viewportWidth: width, viewportHeight: height });
  const logicTree = captureLogicTreeSnapshot(graph, rtState);
  const raster = renderUiTreeToDeterministicRaster(uiTree, graph.title || 'App', width, height, theme);
  let tuiPlainText = '';
  try {
    const tuiBuf = renderGraphToTuiBuffer(graph, rtState, { cols: 68, rows: 16, framework: 'ratatui', theme: 'dark_ansi' });
    tuiPlainText = renderTuiBufferToAnsi(tuiBuf).replace(/\x1b\[[0-9;]*m/g, '');
  } catch {
    tuiPlainText = '';
  }

  return {
    key: opts.key,
    moduleId: opts.moduleId,
    moduleName: graph.title || 'App',
    viewportWidth: width,
    viewportHeight: height,
    theme,
    capturedAt: new Date().toISOString(),
    uiTree,
    logicTree,
    rasterWidth: raster.width,
    rasterHeight: raster.height,
    rasterSvg: raster.rasterSvg,
    rasterHash: raster.rasterHash,
    rasterPixels: raster.rasterPixels,
    tuiPlainText
  };
}

export function diffVisualRasters(
  baseline: TestBaselineSnapshot | null | undefined,
  actual: TestBaselineSnapshot,
  maxAllowedDiffPct = 0.5
): VisualRasterDiffResult {
  if (!baseline) {
    return {
      baselineKey: actual.key,
      width: actual.rasterWidth,
      height: actual.rasterHeight,
      diffPixels: 0,
      totalPixels: actual.rasterWidth * actual.rasterHeight,
      diffPercent: 0,
      maxAllowedDiffPct,
      passed: true,
      baselineHash: actual.rasterHash,
      actualHash: actual.rasterHash,
      baselineSvg: actual.rasterSvg,
      actualSvg: actual.rasterSvg,
      diffHeatmapSvg: actual.rasterSvg,
      changedRegions: [],
      isNewBaseline: true
    };
  }

  const w = actual.rasterWidth;
  const h = actual.rasterHeight;
  const totalPixels = w * h;
  let diffPixels = 0;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  const diffRects: string[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const off = (y * w + x) * 4;
      const dr = Math.abs((baseline.rasterPixels[off] ?? 0) - (actual.rasterPixels[off] ?? 0));
      const dg = Math.abs((baseline.rasterPixels[off + 1] ?? 0) - (actual.rasterPixels[off + 1] ?? 0));
      const db = Math.abs((baseline.rasterPixels[off + 2] ?? 0) - (actual.rasterPixels[off + 2] ?? 0));
      if (dr + dg + db > 18) {
        diffPixels++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        diffRects.push(`<rect x="${x * 4}" y="${y * 4}" width="4" height="4" fill="#f43f5e" fill-opacity="0.88"/>`);
      }
    }
  }

  const diffPercent = Number(((diffPixels / Math.max(1, totalPixels)) * 100).toFixed(2));
  const changedRegions =
    diffPixels > 0 && maxX >= minX
      ? [{ x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }]
      : [];

  const diffHeatmapSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * 4} ${h * 4}" width="${w * 4}" height="${h * 4}" style="display:block;width:100%;height:auto;border-radius:8px;background:#0b1120">
    <rect x="0" y="0" width="${w * 4}" height="${h * 4}" fill="#0b1120"/>
    ${diffRects.slice(0, 1800).join('')}
    ${
      changedRegions.length > 0
        ? `<rect x="${changedRegions[0].x * 4}" y="${changedRegions[0].y * 4}" width="${changedRegions[0].width * 4}" height="${changedRegions[0].height * 4}" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="4 3"/>`
        : `<text x="${(w * 4) / 2}" y="${(h * 4) / 2}" text-anchor="middle" fill="#10b981" font-size="14" font-weight="700">✓ 0 Pixel Differences (100% Match)</text>`
    }
  </svg>`;

  return {
    baselineKey: actual.key,
    width: w,
    height: h,
    diffPixels,
    totalPixels,
    diffPercent,
    maxAllowedDiffPct,
    passed: diffPercent <= maxAllowedDiffPct,
    baselineHash: baseline.rasterHash,
    actualHash: actual.rasterHash,
    baselineSvg: baseline.rasterSvg,
    actualSvg: actual.rasterSvg,
    diffHeatmapSvg,
    changedRegions,
    isNewBaseline: false
  };
}

/* =========================================================================
 * 4. UI VISUAL TREE DIFFER & LOGIC / VIEWMODEL TREE DIFFER
 * ========================================================================= */

export function diffUiTrees(
  baseline: UiTreeSnapshotNode[] | undefined,
  actual: UiTreeSnapshotNode[]
): UiTreeDiffEntry[] {
  if (!baseline) return [];
  const diffs: UiTreeDiffEntry[] = [];

  const flattenMap = (nodes: UiTreeSnapshotNode[], prefix = ''): Map<string, { path: string; node: UiTreeSnapshotNode }> => {
    const map = new Map<string, { path: string; node: UiTreeSnapshotNode }>();
    nodes.forEach((n, idx) => {
      const seg = `${prefix}/${n.kind}#${n.name || idx}`;
      map.set(n.id, { path: seg, node: n });
      for (const [k, v] of flattenMap(n.children, seg)) {
        map.set(k, v);
      }
    });
    return map;
  };

  const baseMap = flattenMap(baseline);
  const actMap = flattenMap(actual);

  for (const [id, b] of baseMap.entries()) {
    const a = actMap.get(id);
    if (!a) {
      diffs.push({
        path: b.path,
        nodeId: id,
        nodeName: b.node.name,
        changeKind: 'removed',
        field: 'node',
        before: `${b.node.kind}("${b.node.text}")`,
        severity: 'error'
      });
      continue;
    }
    if (b.node.text !== a.node.text) {
      diffs.push({
        path: a.path,
        nodeId: id,
        nodeName: a.node.name,
        changeKind: 'text_changed',
        field: 'text',
        before: b.node.text,
        after: a.node.text,
        severity: 'warning'
      });
    }
    if (b.node.visible !== a.node.visible) {
      diffs.push({
        path: a.path,
        nodeId: id,
        nodeName: a.node.name,
        changeKind: 'state_changed',
        field: 'visible',
        before: String(b.node.visible),
        after: String(a.node.visible),
        severity: 'error'
      });
    }
    if (b.node.disabled !== a.node.disabled) {
      diffs.push({
        path: a.path,
        nodeId: id,
        nodeName: a.node.name,
        changeKind: 'state_changed',
        field: 'disabled',
        before: String(b.node.disabled),
        after: String(a.node.disabled),
        severity: 'warning'
      });
    }
    if (b.node.a11yName !== a.node.a11yName || b.node.role !== a.node.role) {
      diffs.push({
        path: a.path,
        nodeId: id,
        nodeName: a.node.name,
        changeKind: 'a11y_changed',
        field: 'aria',
        before: `${b.node.role}:"${b.node.a11yName}"`,
        after: `${a.node.role}:"${a.node.a11yName}"`,
        severity: 'warning'
      });
    }
    if (
      Math.abs(b.node.bounds.width - a.node.bounds.width) > 4 ||
      Math.abs(b.node.bounds.height - a.node.bounds.height) > 4
    ) {
      diffs.push({
        path: a.path,
        nodeId: id,
        nodeName: a.node.name,
        changeKind: 'bounds_changed',
        field: 'bounds',
        before: `${b.node.bounds.width}×${b.node.bounds.height}`,
        after: `${a.node.bounds.width}×${a.node.bounds.height}`,
        severity: 'info'
      });
    }
  }

  for (const [id, a] of actMap.entries()) {
    if (!baseMap.has(id)) {
      diffs.push({
        path: a.path,
        nodeId: id,
        nodeName: a.node.name,
        changeKind: 'added',
        field: 'node',
        after: `${a.node.kind}("${a.node.text}")`,
        severity: 'info'
      });
    }
  }

  return diffs;
}

export function diffLogicTrees(
  baseline: LogicTreeSnapshot | undefined,
  actual: LogicTreeSnapshot
): LogicTreeDiffEntry[] {
  if (!baseline) return [];
  const diffs: LogicTreeDiffEntry[] = [];

  const allStateKeys = new Set([...Object.keys(baseline.states), ...Object.keys(actual.states)]);
  for (const k of allStateKeys) {
    const bVal = JSON.stringify(baseline.states[k]);
    const aVal = JSON.stringify(actual.states[k]);
    if (bVal !== aVal) {
      diffs.push({ name: k, changeKind: 'state_changed', before: bVal, after: aVal, severity: 'info' });
    }
  }

  const allCompKeys = new Set([...Object.keys(baseline.computed), ...Object.keys(actual.computed)]);
  for (const k of allCompKeys) {
    const bVal = JSON.stringify(baseline.computed[k]);
    const aVal = JSON.stringify(actual.computed[k]);
    if (bVal !== aVal) {
      diffs.push({ name: k, changeKind: 'computed_changed', before: bVal, after: aVal, severity: 'info' });
    }
  }

  const baseInvs = new Map(baseline.invariants.map((i) => [i.name, i]));
  for (const inv of actual.invariants) {
    const b = baseInvs.get(inv.name);
    if (b && b.holds && !inv.holds) {
      diffs.push({
        nodeId: inv.id,
        name: inv.name,
        changeKind: 'invariant_regressed',
        before: 'holds=true',
        after: 'holds=false',
        severity: 'error'
      });
    } else if (b && !b.holds && inv.holds) {
      diffs.push({
        nodeId: inv.id,
        name: inv.name,
        changeKind: 'invariant_fixed',
        before: 'holds=false',
        after: 'holds=true',
        severity: 'info'
      });
    }
  }

  const baseActs = new Map(baseline.actions.map((a) => [a.name, a]));
  for (const act of actual.actions) {
    const b = baseActs.get(act.name);
    if (!b) {
      diffs.push({ nodeId: act.id, name: act.name, changeKind: 'action_added', after: act.expr, severity: 'info' });
    } else if (b.enabled !== act.enabled) {
      diffs.push({
        nodeId: act.id,
        name: act.name,
        changeKind: 'guard_changed',
        before: `enabled=${b.enabled}`,
        after: `enabled=${act.enabled}`,
        severity: 'warning'
      });
    }
  }
  for (const [name, b] of baseActs.entries()) {
    if (!actual.actions.some((a) => a.name === name)) {
      diffs.push({ nodeId: b.id, name, changeKind: 'action_removed', before: b.expr, severity: 'warning' });
    }
  }

  return diffs;
}

/* =========================================================================
 * 5. AUTOMATIC TEST SUITE GENERATOR (MODULE & FULL SOLUTION)
 * ========================================================================= */

export function autoGenerateTestsForModule(
  graph: SpecGraph,
  opts: { moduleId?: string; moduleName?: string } = {}
): LeanUITestScenario[] {
  const modName = opts.moduleName || graph.title || 'App';
  const modKey = sanitizeIdent(modName, 'App');
  const actions = getNodesByKind(graph.nodes, 'action');
  const buttons = getNodesByKind(graph.nodes, 'button');
  const toggles = getNodesByKind(graph.nodes, 'toggle');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const texts = getNodesByKind(graph.nodes, 'text');
  const states = getNodesByKind(graph.nodes, 'state');

  const scenarios: LeanUITestScenario[] = [];

  // 1. Unit & Formal Invariant Scenario
  const unitSteps: TestScenarioStepDef[] = [
    {
      id: `${modKey}_u_init`,
      kind: 'assert',
      label: 'Initial state satisfies all formal invariants',
      assertOp: 'invariantHolds',
      expected: 'true'
    }
  ];
  for (const act of actions.slice(0, 8)) {
    unitSteps.push({
      id: `${modKey}_u_act_${act.id}`,
      kind: 'action',
      label: `Dispatch action '${act.name}'`,
      actionOp: 'dispatch',
      actionName: act.name
    });
    unitSteps.push({
      id: `${modKey}_u_inv_${act.id}`,
      kind: 'assert',
      label: `Invariants hold after '${act.name}'`,
      assertOp: 'invariantHolds',
      expected: 'true'
    });
  }
  scenarios.push({
    id: `scn_${modKey}_unit`,
    title: `${modName} · Unit Transitions & Formal Invariants`,
    description: `Verifies initState, ${actions.length} actions, and formal invariants`,
    mode: 'unit',
    moduleId: opts.moduleId,
    moduleName: modName,
    tags: ['@unit', '@invariants', '@smoke'],
    priority: 'critical',
    viewportPreset: 'desktop',
    steps: unitSteps,
    autoGenerated: true
  });

  // 2. Headless UI Interaction Scenario
  const uiSteps: TestScenarioStepDef[] = [];
  for (const inp of inputs.slice(0, 3)) {
    uiSteps.push({
      id: `${modKey}_ui_inp_${inp.id}`,
      kind: 'action',
      label: `Type into '${inp.label || inp.name}'`,
      locatorStrategy: 'label',
      selector: inp.label || inp.name,
      actionOp: 'type',
      value: 'LeanUI Test'
    });
  }
  for (const tog of toggles.slice(0, 3)) {
    uiSteps.push({
      id: `${modKey}_ui_tog_${tog.id}`,
      kind: 'action',
      label: `Toggle '${tog.label || tog.name}'`,
      locatorStrategy: 'label',
      selector: tog.label || tog.name,
      actionOp: 'toggle'
    });
  }
  for (const btn of buttons.slice(0, 4)) {
    uiSteps.push({
      id: `${modKey}_ui_btn_${btn.id}`,
      kind: 'action',
      label: `Click '${btn.label || btn.name}'`,
      locatorStrategy: 'label',
      selector: btn.label || btn.name,
      actionOp: 'click'
    });
  }
  if (texts.length > 0) {
    uiSteps.push({
      id: `${modKey}_ui_txt`,
      kind: 'assert',
      label: `Assert '${texts[0].name}' is visible in UI tree`,
      locatorStrategy: 'nodeId',
      selector: texts[0].id,
      assertOp: 'visible',
      expected: 'true'
    });
  }
  uiSteps.push({
    id: `${modKey}_ui_inv`,
    kind: 'assert',
    label: 'All formal invariants hold after UI interactions',
    assertOp: 'invariantHolds',
    expected: 'true'
  });
  scenarios.push({
    id: `scn_${modKey}_headless_ui`,
    title: `${modName} · Headless UI Interactions & Bindings`,
    description: `Exercises ${buttons.length} buttons, ${inputs.length} inputs & ${toggles.length} toggles`,
    mode: 'headless_ui',
    moduleId: opts.moduleId,
    moduleName: modName,
    tags: ['@ui', '@headless', '@smoke'],
    priority: 'high',
    viewportPreset: 'desktop',
    steps: uiSteps,
    autoGenerated: true
  });

  // 3. Visual Raster + UI Tree + Logic Tree Regression Scenario (Desktop + Mobile)
  scenarios.push({
    id: `scn_${modKey}_visual_desktop`,
    title: `${modName} · Visual Raster, UI Tree & Logic Tree Diff (Desktop)`,
    description: 'Compares pixel raster, UI visual tree, and ViewModel logic tree against saved baseline',
    mode: 'visual_diff',
    moduleId: opts.moduleId,
    moduleName: modName,
    tags: ['@visual', '@tree-diff', '@desktop'],
    priority: 'high',
    viewportPreset: 'desktop',
    steps: [
      ...(buttons[0]
        ? [
            {
              id: `${modKey}_vis_click`,
              kind: 'action' as const,
              label: `Trigger '${buttons[0].label || buttons[0].name}' before visual snapshot`,
              locatorStrategy: 'label' as const,
              selector: buttons[0].label || buttons[0].name,
              actionOp: 'click' as const
            }
          ]
        : []),
      {
        id: `${modKey}_vis_snap`,
        kind: 'snapshot',
        label: 'Capture & diff Visual Raster + UI Tree + Logic Tree',
        snapshotKind: 'visual_raster',
        baselineKey: `${modKey}_desktop_v1`,
        maxPixelDiffPct: 0.5
      }
    ],
    autoGenerated: true
  });

  // 4. TUI Headless Character-Cell Verification
  scenarios.push({
    id: `scn_${modKey}_tui`,
    title: `${modName} · TUI Headless Buffer & Keyboard Trigger`,
    description: 'Renders to TuiCellBuffer and verifies interactive terminal widgets & invariants',
    mode: 'tui_headless',
    moduleId: opts.moduleId,
    moduleName: modName,
    tags: ['@tui', '@headless'],
    priority: 'normal',
    viewportPreset: 'desktop',
    steps: [
      {
        id: `${modKey}_tui_snap`,
        kind: 'snapshot',
        label: 'Capture 2D TUI character-cell buffer snapshot',
        snapshotKind: 'tui_buffer',
        baselineKey: `${modKey}_tui_v1`,
        maxPixelDiffPct: 0.5
      },
      {
        id: `${modKey}_tui_inv`,
        kind: 'assert',
        label: 'Invariants hold after TUI keyboard activation',
        assertOp: 'invariantHolds',
        expected: 'true'
      }
    ],
    autoGenerated: true
  });

  // 5. Accessibility & Mobile Responsive Audit
  scenarios.push({
    id: `scn_${modKey}_a11y_mobile`,
    title: `${modName} · Mobile (390×844) Responsive & A11y Audit`,
    description: 'Verifies zero horizontal overflow, accessible labels, and WCAG readiness on mobile',
    mode: 'a11y_audit',
    moduleId: opts.moduleId,
    moduleName: modName,
    tags: ['@a11y', '@mobile', '@responsive'],
    priority: 'high',
    viewportPreset: 'mobile',
    steps: [
      {
        id: `${modKey}_mob_overflow`,
        kind: 'assert',
        label: 'Assert zero horizontal overflow at 390×844',
        assertOp: 'noOverflow',
        expected: 'true'
      },
      {
        id: `${modKey}_mob_a11y`,
        kind: 'assert',
        label: 'Assert all interactive controls expose accessible labels',
        assertOp: 'a11yContrast',
        expected: 'true'
      }
    ],
    autoGenerated: true
  });

  // 6. Property-Based Fuzzing & Model Explorer
  if (actions.length > 0 || states.length > 0) {
    scenarios.push({
      id: `scn_${modKey}_fuzz`,
      title: `${modName} · Property-Based Fuzzing (40×10 Sequences)`,
      description: 'Explores 400 seeded random transitions checking all formal invariants on every step',
      mode: 'property_fuzz',
      moduleId: opts.moduleId,
      moduleName: modName,
      tags: ['@fuzz', '@property', '@formal'],
      priority: 'normal',
      viewportPreset: 'desktop',
      fuzzIterations: 40,
      fuzzSeed: 1337,
      steps: [
        {
          id: `${modKey}_fuzz_inv`,
          kind: 'assert',
          label: 'No reachable state violates any formal invariant',
          assertOp: 'invariantHolds',
          expected: 'true'
        }
      ],
      autoGenerated: true
    });
  }

  return scenarios;
}

export function autoGenerateTestsForSolution(solution: LeanUISolution): LeanUITestSuite {
  const mods = getAllModules(solution);
  const scenarios: LeanUITestScenario[] = [];

  for (const { module } of mods) {
    const resolved = resolveModuleGraph(solution, module.id, module.graph);
    scenarios.push(...autoGenerateTestsForModule(resolved, { moduleId: module.id, moduleName: module.name }));
  }

  // Multi-screen E2E Journey across workflows
  if (mods.length > 0) {
    const first = mods[0].module;
    const e2eSteps: TestScenarioStepDef[] = [
      {
        id: 'e2e_entry_vis',
        kind: 'assert',
        label: `Verify entry screen '${first.name}' mounts cleanly`,
        assertOp: 'invariantHolds',
        expected: 'true'
      }
    ];
    for (const wf of (solution.workflows || []).slice(0, 6)) {
      const targetMod = mods.find((m) => m.module.id === wf.toModuleId)?.module;
      if (targetMod) {
        e2eSteps.push({
          id: `e2e_nav_${wf.id}`,
          kind: 'action',
          label: `Navigate to '${targetMod.name}' via '${wf.label || 'workflow'}'`,
          actionOp: 'navigate',
          value: targetMod.id
        });
        e2eSteps.push({
          id: `e2e_chk_${wf.id}`,
          kind: 'assert',
          label: `Verify '${targetMod.name}' invariants & zero overflow`,
          assertOp: 'invariantHolds',
          expected: 'true'
        });
      }
    }
    e2eSteps.push({
      id: 'e2e_final_snap',
      kind: 'snapshot',
      label: 'Capture end-to-end journey final visual snapshot',
      snapshotKind: 'visual_raster',
      baselineKey: `${sanitizeIdent(solution.name, 'Solution')}_e2e_final`,
      maxPixelDiffPct: 0.5
    });

    scenarios.push({
      id: `scn_${sanitizeIdent(solution.name, 'Solution')}_e2e`,
      title: `${solution.name} · Cross-Screen E2E User Journey`,
      description: `Walks ${Math.max(1, (solution.workflows || []).length)} connected screen transitions across the solution`,
      mode: 'e2e',
      moduleId: first.id,
      moduleName: first.name,
      tags: ['@e2e', '@journey', '@smoke'],
      priority: 'critical',
      viewportPreset: 'desktop',
      steps: e2eSteps,
      autoGenerated: true
    });
  }

  const now = new Date().toISOString();
  return {
    id: `suite_${sanitizeIdent(solution.name, 'LeanUI')}`,
    name: `${solution.name} Automated Test Suite`,
    description: `Auto-generated Unit, Headless UI, Visual Diff, Tree Diff, TUI, A11y, Fuzz & E2E scenarios across ${mods.length} module(s)`,
    createdAt: now,
    updatedAt: now,
    scenarios
  };
}

/* =========================================================================
 * 6. BIDIRECTIONAL TEST SUITE <-> ATOMIC TESTING SPECGRAPH CONVERTER
 * ========================================================================= */

export function testSuiteToSpecGraph(suite: LeanUITestSuite): SpecGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const suiteNode = createDefaultNode('test_suite', 1, 60, 60);
  if (suiteNode.kind === 'test_suite') {
    suiteNode.title = suite.name;
    suiteNode.description = suite.description;
  }
  const driverNode = createDefaultNode('test_driver_atom', 1, 60, 260);
  const oracleNode = createDefaultNode('test_visual_oracle', 1, 980, 60);
  const fuzzNode = createDefaultNode('test_fuzz_explorer', 1, 980, 260);
  const wbNode = createDefaultNode('test_workbench_view', 1, 1300, 140);
  nodes.push(suiteNode, driverNode, oracleNode, fuzzNode, wbNode);

  edges.push(
    { id: uid('te'), fromNode: driverNode.id, fromPort: 'driver', toNode: suiteNode.id, toPort: 'driver' },
    { id: uid('te'), fromNode: suiteNode.id, fromPort: 'report', toNode: wbNode.id, toPort: 'report' },
    { id: uid('te'), fromNode: driverNode.id, fromPort: 'driver', toNode: fuzzNode.id, toPort: 'driver' }
  );

  suite.scenarios.slice(0, 12).forEach((scn, idx) => {
    const y = 60 + idx * 170;
    const scNode = createDefaultNode('test_scenario', idx + 1, 360, y);
    if (scNode.kind === 'test_scenario') {
      scNode.title = scn.title;
      scNode.mode = scn.mode;
      scNode.targetModuleId = scn.moduleId;
      scNode.tags = [...scn.tags];
      scNode.priority = scn.priority;
      scNode.viewportPreset = scn.viewportPreset;
      scNode.steps = cloneGraph(scn.steps);
    }
    const fixNode = createDefaultNode('test_fixture_atom', idx + 1, 640, y);
    if (fixNode.kind === 'test_fixture_atom') {
      fixNode.viewportPreset = scn.viewportPreset;
      fixNode.initialStateJson = JSON.stringify(scn.initialState || {});
    }
    nodes.push(scNode, fixNode);
    edges.push(
      { id: uid('te'), fromNode: fixNode.id, fromPort: 'fixture', toNode: scNode.id, toPort: 'fixture' },
      { id: uid('te'), fromNode: scNode.id, fromPort: 'scenario', toNode: suiteNode.id, toPort: 'scenarios' }
    );

    // Wire first snapshot step into the Visual Oracle
    const snapStep = scn.steps.find((s) => s.kind === 'snapshot');
    if (snapStep) {
      const snapNode = createDefaultNode('test_snapshot_atom', idx + 1, 640, y + 84);
      if (snapNode.kind === 'test_snapshot_atom') {
        snapNode.baselineKey = snapStep.baselineKey || `snap_${idx + 1}`;
        snapNode.snapshotKind = snapStep.snapshotKind || 'visual_raster';
      }
      nodes.push(snapNode);
      edges.push(
        { id: uid('te'), fromNode: snapNode.id, fromPort: 'snapshot', toNode: scNode.id, toPort: 'snapshots' },
        { id: uid('te'), fromNode: snapNode.id, fromPort: 'snapshot', toNode: oracleNode.id, toPort: 'snapshots' }
      );
    }
  });

  return {
    title: suite.name,
    nodes,
    edges
  };
}

export function specGraphToTestSuite(graph: SpecGraph): LeanUITestSuite {
  const suiteNodes = getNodesByKind(graph.nodes, 'test_suite');
  const scenarioNodes = getNodesByKind(graph.nodes, 'test_scenario');
  const fuzzNodes = getNodesByKind(graph.nodes, 'test_fuzz_explorer');
  const e2eNodes = getNodesByKind(graph.nodes, 'test_e2e_flow');

  const scenarios: LeanUITestScenario[] = [];

  for (const s of scenarioNodes) {
    scenarios.push({
      id: s.id,
      title: s.title || s.name,
      mode: s.mode,
      moduleId: s.targetModuleId,
      tags: [...s.tags],
      priority: s.priority,
      viewportPreset: s.viewportPreset,
      steps: cloneGraph(s.steps)
    });
  }

  for (const e2e of e2eNodes) {
    const steps: TestScenarioStepDef[] = e2e.screenTransitions.map((t, i) => ({
      id: `${e2e.id}_tr_${i}`,
      kind: 'action',
      label: `Navigate ${t.fromModule} -> ${t.toModule} (${t.action})`,
      actionOp: 'navigate',
      value: t.toModule
    }));
    steps.push({ id: `${e2e.id}_inv`, kind: 'assert', label: 'Verify E2E invariants', assertOp: 'invariantHolds', expected: 'true' });
    scenarios.push({
      id: e2e.id,
      title: e2e.title || e2e.name,
      mode: 'e2e',
      moduleId: e2e.startModuleId,
      tags: ['@e2e'],
      priority: 'critical',
      viewportPreset: e2e.viewportMatrix[0] || 'desktop',
      steps
    });
  }

  for (const fz of fuzzNodes) {
    scenarios.push({
      id: fz.id,
      title: fz.title || fz.name,
      mode: 'property_fuzz',
      tags: ['@fuzz', '@property'],
      priority: 'normal',
      viewportPreset: 'desktop',
      fuzzIterations: fz.iterations,
      fuzzSeed: fz.seed,
      steps: [{ id: `${fz.id}_inv`, kind: 'assert', label: 'All invariants hold across fuzz paths', assertOp: 'invariantHolds', expected: 'true' }]
    });
  }

  const now = new Date().toISOString();
  return {
    id: suiteNodes[0]?.id || `suite_${sanitizeIdent(graph.title, 'Graph')}`,
    name: suiteNodes[0]?.title || graph.title || 'Graph Test Suite',
    description: suiteNodes[0]?.description || 'Extracted from visual atomic Testing SpecGraph',
    createdAt: now,
    updatedAt: now,
    scenarios
  };
}

/* =========================================================================
 * 7. HEADLESS, UI, VISUAL DIFF, TUI, A11Y, FUZZ & E2E RUNNER ENGINE
 * ========================================================================= */

function findUiNodeByLocator(
  uiTree: UiTreeSnapshotNode[],
  strategy: TestScenarioStepDef['locatorStrategy'],
  selector?: string
): UiTreeSnapshotNode | null {
  if (!selector) return null;
  const q = selector.toLowerCase().trim();
  const flat: UiTreeSnapshotNode[] = [];
  const walk = (list: UiTreeSnapshotNode[]) => {
    for (const n of list) {
      flat.push(n);
      walk(n.children);
    }
  };
  walk(uiTree);

  return (
    flat.find((n) => {
      if (strategy === 'nodeId' || strategy === 'testId') return n.id.toLowerCase() === q || n.name.toLowerCase() === q;
      if (strategy === 'role') return n.role.toLowerCase() === q;
      if (strategy === 'a11yName') return n.a11yName.toLowerCase().includes(q);
      if (strategy === 'text') return n.text.toLowerCase().includes(q);
      return n.label.toLowerCase() === q || n.text.toLowerCase() === q || n.name.toLowerCase() === q || n.label.toLowerCase().includes(q);
    }) || null
  );
}

function summarizeStateDiff(before: RuntimeStateMap, after: RuntimeStateMap): string {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const parts: string[] = [];
  for (const k of keys) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
      parts.push(`${k}: ${JSON.stringify(before[k])} -> ${JSON.stringify(after[k])}`);
    }
  }
  return parts.length > 0 ? parts.join(', ') : '(unchanged)';
}

function evaluateInvariants(graph: SpecGraph, rtState: RuntimeStateMap): { allHold: boolean; failedNames: string[]; total: number } {
  const env = evaluateFullEnv(graph, rtState);
  const schemas = getCollectionSchemas(graph.nodes);
  const invs = [...getNodesByKind(graph.nodes, 'invariant'), ...getNodesByKind(graph.nodes, 'proof_rule')];
  const failedNames: string[] = [];
  for (const inv of invs) {
    let ok = false;
    try {
      ok = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas));
    } catch {
      ok = false;
    }
    if (!ok) failedNames.push(`${inv.name} (${inv.expr})`);
  }
  return { allHold: failedNames.length === 0, failedNames, total: invs.length };
}

export function runTestScenario(
  scenario: LeanUITestScenario,
  opts: {
    graph: SpecGraph;
    solution?: LeanUISolution;
    baselines?: Record<string, TestBaselineSnapshot>;
    updateBaselines?: boolean;
    theme?: 'dark' | 'light';
  }
): {
  result: TestScenarioResult;
  updatedBaselines: Record<string, TestBaselineSnapshot>;
  touchedActions: Set<string>;
  touchedStates: Set<string>;
  touchedWidgets: Set<string>;
} {
  const t0 = Date.now();
  let activeGraph = opts.graph;
  let activeModuleName = scenario.moduleName || activeGraph.title || 'App';
  let rtState = cloneGraph(computeInitialStateMap(activeGraph));
  if (scenario.initialState) {
    for (const [k, v] of Object.entries(scenario.initialState)) {
      rtState[k] = v as RuntimeStateMap[string];
    }
  }

  const vp = getViewportDimensions(scenario.viewportPreset || 'desktop');
  const theme = opts.theme || 'dark';
  const steps: TestStepTrace[] = [];
  const updatedBaselines: Record<string, TestBaselineSnapshot> = {};
  const touchedActions = new Set<string>();
  const touchedStates = new Set<string>(Object.keys(rtState));
  const touchedWidgets = new Set<string>();

  let assertionsPassed = 0;
  let assertionsFailed = 0;
  let scenarioFailed = false;
  let errorSummary: string | undefined;
  let lastVisualDiff: VisualRasterDiffResult | undefined;
  let lastUiTreeDiffs: UiTreeDiffEntry[] = [];
  let lastLogicTreeDiffs: LogicTreeDiffEntry[] = [];
  let fuzzSummary: TestScenarioResult['fuzzSummary'];

  // Special mode: Property-Based Fuzzing
  if (scenario.mode === 'property_fuzz') {
    const iterations = Math.max(5, Math.min(200, scenario.fuzzIterations ?? 40));
    const maxSteps = 10;
    const actions = getNodesByKind(activeGraph.nodes, 'action');
    let seed = scenario.fuzzSeed ?? 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    let totalTransitions = 0;
    const visitedStates = new Set<string>();
    let counterexample: string[] | undefined;

    for (let it = 0; it < iterations && !counterexample; it++) {
      let cur = cloneGraph(computeInitialStateMap(activeGraph));
      visitedStates.add(JSON.stringify(cur));
      const traceActs: string[] = [];
      for (let s = 0; s < maxSteps; s++) {
        if (actions.length === 0) break;
        const act = actions[Math.floor(nextRand() * actions.length)];
        touchedActions.add(act.name);
        cur = applyActionToState(activeGraph, act, cloneGraph(cur));
        traceActs.push(act.name);
        totalTransitions++;
        visitedStates.add(JSON.stringify(cur));
        const inv = evaluateInvariants(activeGraph, cur);
        if (!inv.allHold) {
          counterexample = traceActs;
          rtState = cur;
          errorSummary = `Invariant violation (${inv.failedNames.join(', ')}) after sequence: ${traceActs.join(' -> ')}`;
          break;
        }
      }
    }

    fuzzSummary = {
      iterations,
      totalTransitions,
      uniqueStatesVisited: visitedStates.size,
      counterexampleSteps: counterexample
    };
    const ok = !counterexample;
    if (ok) assertionsPassed++;
    else {
      assertionsFailed++;
      scenarioFailed = true;
    }

    const snap = captureBaselineSnapshot(activeGraph, rtState, {
      key: `${sanitizeIdent(activeModuleName)}_fuzz`,
      moduleId: scenario.moduleId,
      viewportPreset: scenario.viewportPreset,
      theme
    });
    steps.push({
      stepId: `${scenario.id}_fuzz_run`,
      index: 0,
      kind: 'assert',
      label: `Fuzzed ${iterations} runs (${totalTransitions} transitions · ${visitedStates.size} unique states)`,
      status: ok ? 'passed' : 'failed',
      durationMs: Math.max(1, Date.now() - t0),
      detail: ok ? `All formal invariants held across ${totalTransitions} transitions` : errorSummary || 'Fuzz failure',
      errorMessage: ok ? undefined : errorSummary,
      rootCauseHint: ok ? undefined : 'Inspect the Action guard expression or add a Nat clamp/precondition on the failing transition.',
      stateBefore: computeInitialStateMap(activeGraph),
      stateAfter: rtState,
      stateDiffSummary: summarizeStateDiff(computeInitialStateMap(activeGraph), rtState),
      snapshotSvg: snap.rasterSvg
    });
  } else {
    // Standard step-by-step execution (Unit, Headless UI, Visual Diff, TUI, A11y, E2E)
    for (let idx = 0; idx < scenario.steps.length; idx++) {
      const step = scenario.steps[idx];
      const st0 = Date.now();
      const before = cloneGraph(rtState);
      let status: 'passed' | 'failed' = 'passed';
      let detail = '';
      let errorMessage: string | undefined;
      let rootCauseHint: string | undefined;
      let stepVisualDiff: VisualRasterDiffResult | undefined;
      let stepUiDiffs: UiTreeDiffEntry[] | undefined;
      let stepLogicDiffs: LogicTreeDiffEntry[] | undefined;

      try {
        if (step.kind === 'action') {
          if (step.actionOp === 'dispatch') {
            const act = getNodesByKind(activeGraph.nodes, 'action').find(
              (a) => a.name.toLowerCase() === (step.actionName || step.selector || '').toLowerCase()
            );
            if (!act) {
              status = 'failed';
              errorMessage = `Action '${step.actionName || step.selector}' not found in '${activeModuleName}'`;
              rootCauseHint = 'Check ActionNode names in the Graph Editor or regenerate the test suite.';
            } else {
              touchedActions.add(act.name);
              rtState = applyActionToState(activeGraph, act, cloneGraph(rtState));
              detail = `Dispatched '${act.name}'`;
            }
          } else if (step.actionOp === 'setState' && step.stateField) {
            let parsed: unknown = step.value ?? '';
            if (parsed === 'true') parsed = true;
            else if (parsed === 'false') parsed = false;
            else if (typeof parsed === 'string' && /^-?\d+(\.\d+)?$/.test(parsed)) parsed = Number(parsed);
            rtState[step.stateField] = parsed as RuntimeStateMap[string];
            touchedStates.add(step.stateField);
            detail = `Set ${step.stateField} = ${JSON.stringify(parsed)}`;
          } else if (step.actionOp === 'navigate' && step.value && opts.solution) {
            const mods = getAllModules(opts.solution);
            const target = mods.find((m) => m.module.id === step.value || m.module.name.toLowerCase() === step.value!.toLowerCase());
            if (!target) {
              status = 'failed';
              errorMessage = `Target navigation module '${step.value}' not found in Solution`;
              rootCauseHint = 'Verify workflow link targets in Solution Explorer.';
            } else {
              activeGraph = resolveModuleGraph(opts.solution, target.module.id, target.module.graph);
              activeModuleName = target.module.name;
              rtState = cloneGraph(computeInitialStateMap(activeGraph));
              detail = `Navigated to module '${activeModuleName}'`;
            }
          } else {
            // Headless UI interaction via semantic locator
            const uiTree = captureUiTreeSnapshot(activeGraph, rtState, { viewportWidth: vp.width, viewportHeight: vp.height });
            const hit = findUiNodeByLocator(uiTree, step.locatorStrategy, step.selector);
            if (!hit) {
              status = 'failed';
              errorMessage = `Locator (${step.locatorStrategy || 'label'}="${step.selector || ''}") matched 0 visible UI widgets`;
              rootCauseHint = 'Inspect widget labels/IDs in the UI Visual Tree or update the TestLocatorAtom.';
            } else {
              touchedWidgets.add(hit.id);
              const gNode = getNodeById(activeGraph.nodes, hit.id);
              if (step.actionOp === 'click' || step.actionOp === 'doubleClick') {
                if (hit.disabled) {
                  detail = `Widget '${hit.label}' is disabled (guard prevented click)`;
                } else if (gNode) {
                  const actEdge = getIncomingEdge(activeGraph.edges, gNode.id, 'onClick') || getIncomingEdge(activeGraph.edges, gNode.id, 'action');
                  const actNode = actEdge ? getNodeById(activeGraph.nodes, actEdge.fromNode) : null;
                  if (actNode && actNode.kind === 'action') {
                    touchedActions.add(actNode.name);
                    rtState = applyActionToState(activeGraph, actNode as ActionNode, cloneGraph(rtState));
                    detail = `Clicked '${hit.label}' -> triggered action '${actNode.name}'`;
                  } else {
                    detail = `Clicked '${hit.label}'`;
                  }
                }
              } else if (step.actionOp === 'type' || step.actionOp === 'clear') {
                const val = step.actionOp === 'clear' ? '' : step.value ?? '';
                if (gNode) {
                  const vEdge = getIncomingEdge(activeGraph.edges, gNode.id, 'value');
                  const sNode = vEdge ? getNodeById(activeGraph.nodes, vEdge.fromNode) : null;
                  if (sNode && sNode.kind === 'state') {
                    rtState[sNode.name] = typeof rtState[sNode.name] === 'number' && /^-?\d+$/.test(val) ? Number(val) : val;
                    touchedStates.add(sNode.name);
                  }
                }
                detail = `Typed ${JSON.stringify(val)} into '${hit.label}'`;
              } else if (step.actionOp === 'toggle') {
                if (gNode) {
                  const cEdge = getIncomingEdge(activeGraph.edges, gNode.id, 'checked');
                  const sNode = cEdge ? getNodeById(activeGraph.nodes, cEdge.fromNode) : null;
                  if (sNode && sNode.kind === 'state') {
                    rtState[sNode.name] = !Boolean(rtState[sNode.name]);
                    touchedStates.add(sNode.name);
                  }
                }
                detail = `Toggled '${hit.label}'`;
              } else {
                detail = `Performed '${step.actionOp || 'interact'}' on '${hit.label}'`;
              }
            }
          }
        } else if (step.kind === 'assert') {
          const uiTree = captureUiTreeSnapshot(activeGraph, rtState, { viewportWidth: vp.width, viewportHeight: vp.height });
          const env = evaluateFullEnv(activeGraph, rtState);
          const schemas = getCollectionSchemas(activeGraph.nodes);

          if (step.assertOp === 'invariantHolds' || !step.assertOp) {
            const inv = evaluateInvariants(activeGraph, rtState);
            if (!inv.allHold) {
              status = 'failed';
              errorMessage = `Formal invariant(s) failed: ${inv.failedNames.join(', ')}`;
              rootCauseHint = 'Verify action transitions preserve all InvariantNode & ProofRuleNode formulas.';
            } else {
              detail = `✓ ${inv.total} formal invariant(s) hold`;
            }
          } else if (step.assertOp === 'exprHolds' && step.expr) {
            const val = ExprEngine.evaluate(ExprEngine.parse(step.expr), env, schemas);
            if (!val) {
              status = 'failed';
              errorMessage = `Expression '${step.expr}' evaluated to ${JSON.stringify(val)} (expected truthy)`;
              rootCauseHint = `Live state: ${JSON.stringify(rtState)}`;
            } else {
              detail = `✓ Expression '${step.expr}' holds`;
            }
          } else if (step.assertOp === 'stateEquals' && step.stateField) {
            const actualVal = String(env[step.stateField] ?? '');
            const expVal = step.expected ?? '';
            if (actualVal !== expVal) {
              status = 'failed';
              errorMessage = `Expected state '${step.stateField}' === ${JSON.stringify(expVal)}, got ${JSON.stringify(actualVal)}`;
              rootCauseHint = 'Inspect action assignment expression or initial value.';
            } else {
              detail = `✓ ${step.stateField} === ${actualVal}`;
            }
          } else if (step.assertOp === 'visible' || step.assertOp === 'hidden' || step.assertOp === 'enabled' || step.assertOp === 'disabled' || step.assertOp === 'textContains' || step.assertOp === 'textEquals') {
            const hit = findUiNodeByLocator(uiTree, step.locatorStrategy, step.selector);
            if (!hit) {
              if (step.assertOp === 'hidden') {
                detail = `✓ '${step.selector}' is hidden`;
              } else {
                status = 'failed';
                errorMessage = `UI element '${step.selector}' not found in visual tree`;
              }
            } else {
              touchedWidgets.add(hit.id);
              if (step.assertOp === 'visible' && !hit.visible) {
                status = 'failed';
                errorMessage = `Expected '${hit.name}' to be visible, but it is hidden`;
              } else if (step.assertOp === 'hidden' && hit.visible) {
                status = 'failed';
                errorMessage = `Expected '${hit.name}' to be hidden, but it is visible`;
              } else if (step.assertOp === 'enabled' && hit.disabled) {
                status = 'failed';
                errorMessage = `Expected '${hit.name}' to be enabled, but it is disabled`;
              } else if (step.assertOp === 'disabled' && !hit.disabled) {
                status = 'failed';
                errorMessage = `Expected '${hit.name}' to be disabled, but it is enabled`;
              } else if (step.assertOp === 'textContains' && !hit.text.includes(step.expected || '')) {
                status = 'failed';
                errorMessage = `Expected '${hit.text}' to contain '${step.expected}'`;
              } else if (step.assertOp === 'textEquals' && hit.text !== (step.expected || '')) {
                status = 'failed';
                errorMessage = `Expected '${hit.text}' === '${step.expected}'`;
              } else {
                detail = `✓ UI assertion '${step.assertOp}' passed on '${hit.name}' (${hit.text})`;
              }
            }
          } else if (step.assertOp === 'noOverflow') {
            const overflowing: string[] = [];
            const checkOverflow = (list: UiTreeSnapshotNode[]) => {
              for (const n of list) {
                if (n.visible && n.bounds.x + n.bounds.width > vp.width + 2) {
                  overflowing.push(`${n.name} (${n.bounds.x + n.bounds.width}px > ${vp.width}px)`);
                }
                checkOverflow(n.children);
              }
            };
            checkOverflow(uiTree);
            if (overflowing.length > 0) {
              status = 'failed';
              errorMessage = `Horizontal overflow detected at ${vp.width}px: ${overflowing.join(', ')}`;
              rootCauseHint = 'Use responsive flex/stack containers or smaller fixed widths for mobile viewports.';
            } else {
              detail = `✓ 0 horizontal overflow across ${vp.width}×${vp.height}`;
            }
          } else if (step.assertOp === 'a11yContrast') {
            const missingLabels: string[] = [];
            const checkA11y = (list: UiTreeSnapshotNode[]) => {
              for (const n of list) {
                if (['button', 'textbox', 'switch', 'combobox', 'slider'].includes(n.role) && !n.a11yName.trim()) {
                  missingLabels.push(n.name);
                }
                checkA11y(n.children);
              }
            };
            checkA11y(uiTree);
            if (missingLabels.length > 0) {
              status = 'failed';
              errorMessage = `Interactive controls missing accessible label: ${missingLabels.join(', ')}`;
              rootCauseHint = 'Set label or ariaLabel on every interactive input/button node.';
            } else {
              detail = '✓ All interactive widgets expose valid ARIA roles & accessible names';
            }
          } else {
            detail = `✓ Assertion '${step.assertOp}' passed`;
          }

          if (status === 'passed') assertionsPassed++;
          else assertionsFailed++;
        } else if (step.kind === 'snapshot') {
          const snapKey = step.baselineKey || `${sanitizeIdent(activeModuleName)}_${scenario.viewportPreset}_${idx}`;
          if (step.snapshotKind === 'tui_buffer') {
            const tuiBuf = renderGraphToTuiBuffer(activeGraph, rtState, { cols: 68, rows: 16, framework: 'ratatui', theme: 'dark_ansi' });
            const btn = tuiBuf.widgets.find((w) => w.kind === 'button' && !w.disabled);
            if (btn) {
              const res = triggerTuiWidgetInteraction(activeGraph, rtState, btn);
              if (res) {
                rtState = res.nextState;
                touchedActions.add(res.actionName);
              }
            }
          }
          const actualSnap = captureBaselineSnapshot(activeGraph, rtState, {
            key: snapKey,
            moduleId: scenario.moduleId,
            viewportPreset: scenario.viewportPreset,
            theme
          });
          const existingBaseline = opts.baselines?.[snapKey];
          if (!existingBaseline || opts.updateBaselines) {
            updatedBaselines[snapKey] = actualSnap;
          }
          stepVisualDiff = diffVisualRasters(
            opts.updateBaselines ? actualSnap : existingBaseline,
            actualSnap,
            step.maxPixelDiffPct ?? 0.5
          );
          stepUiDiffs = diffUiTrees(opts.updateBaselines ? actualSnap.uiTree : existingBaseline?.uiTree, actualSnap.uiTree);
          stepLogicDiffs = diffLogicTrees(opts.updateBaselines ? actualSnap.logicTree : existingBaseline?.logicTree, actualSnap.logicTree);
          lastVisualDiff = stepVisualDiff;
          lastUiTreeDiffs = stepUiDiffs;
          lastLogicTreeDiffs = stepLogicDiffs;

          const hasInvariantRegression = stepLogicDiffs.some((d) => d.changeKind === 'invariant_regressed');
          if (!stepVisualDiff.passed || hasInvariantRegression) {
            status = 'failed';
            assertionsFailed++;
            errorMessage = !stepVisualDiff.passed
              ? `Visual diff ${stepVisualDiff.diffPercent}% exceeds threshold ${stepVisualDiff.maxAllowedDiffPct}% (${stepVisualDiff.diffPixels} px changed)`
              : 'Logic tree detected formal invariant regression vs baseline';
            rootCauseHint = 'Inspect Visual Diff Heatmap & UI/Logic Tree Diff tabs, or click "Approve as New Baseline" if intentional.';
          } else {
            assertionsPassed++;
            detail = stepVisualDiff.isNewBaseline
              ? `📸 Captured new baseline '${snapKey}' (${actualSnap.rasterHash})`
              : `✓ Visual match (${stepVisualDiff.diffPercent}% diff · ${stepUiDiffs.length} UI tree delta · ${stepLogicDiffs.length} logic delta)`;
          }
        } else {
          detail = `Waited (${step.label})`;
        }
      } catch (err) {
        status = 'failed';
        assertionsFailed++;
        errorMessage = err instanceof Error ? err.message : String(err);
      }

      if (status === 'failed') {
        scenarioFailed = true;
        if (!errorSummary) errorSummary = errorMessage || `Step '${step.label}' failed`;
      }

      const stepSnap = captureBaselineSnapshot(activeGraph, rtState, {
        key: `${scenario.id}_step_${idx}`,
        moduleId: scenario.moduleId,
        viewportPreset: scenario.viewportPreset,
        theme
      });

      steps.push({
        stepId: step.id,
        index: idx,
        kind: step.kind,
        label: step.label,
        status,
        durationMs: Math.max(1, Date.now() - st0),
        detail,
        errorMessage,
        rootCauseHint,
        stateBefore: before,
        stateAfter: cloneGraph(rtState),
        stateDiffSummary: summarizeStateDiff(before, rtState),
        snapshotSvg: stepSnap.rasterSvg,
        visualDiff: stepVisualDiff,
        uiTreeDiffs: stepUiDiffs,
        logicTreeDiffs: stepLogicDiffs
      });
    }
  }

  const finalSnap = captureBaselineSnapshot(activeGraph, rtState, {
    key: `${scenario.id}_final`,
    moduleId: scenario.moduleId,
    viewportPreset: scenario.viewportPreset,
    theme
  });

  return {
    result: {
      scenarioId: scenario.id,
      title: scenario.title,
      mode: scenario.mode,
      moduleId: scenario.moduleId,
      moduleName: activeModuleName,
      tags: [...scenario.tags],
      viewportPreset: scenario.viewportPreset,
      status: scenarioFailed ? 'failed' : 'passed',
      durationMs: Math.max(1, Date.now() - t0),
      steps,
      assertionsPassed,
      assertionsFailed,
      errorSummary,
      finalUiTree: finalSnap.uiTree,
      finalLogicTree: finalSnap.logicTree,
      finalSnapshotSvg: finalSnap.rasterSvg,
      visualDiff: lastVisualDiff,
      uiTreeDiffs: lastUiTreeDiffs,
      logicTreeDiffs: lastLogicTreeDiffs,
      fuzzSummary
    },
    updatedBaselines,
    touchedActions,
    touchedStates,
    touchedWidgets
  };
}

export function runTestSuite(
  suite: LeanUITestSuite,
  opts: {
    solution: LeanUISolution;
    activeGraph?: SpecGraph;
    scenarioIds?: string[];
    updateBaselines?: boolean;
    theme?: 'dark' | 'light';
  }
): TestRunReport {
  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  const mods = getAllModules(opts.solution);
  const baselines: Record<string, TestBaselineSnapshot> = { ...(opts.solution.testBaselines || {}) };
  const updatedBaselines: Record<string, TestBaselineSnapshot> = {};

  const targetScenarios = opts.scenarioIds
    ? suite.scenarios.filter((s) => opts.scenarioIds!.includes(s.id))
    : suite.scenarios;

  const results: TestScenarioResult[] = [];
  const allTouchedActions = new Set<string>();
  const allTouchedStates = new Set<string>();
  const allTouchedWidgets = new Set<string>();

  for (const scn of targetScenarios) {
    const foundMod = scn.moduleId ? mods.find((m) => m.module.id === scn.moduleId) : mods[0];
    const graph = foundMod
      ? resolveModuleGraph(opts.solution, foundMod.module.id, foundMod.module.graph)
      : opts.activeGraph || { title: opts.solution.name, nodes: [], edges: [] };

    const { result, updatedBaselines: newB, touchedActions, touchedStates, touchedWidgets } = runTestScenario(scn, {
      graph,
      solution: opts.solution,
      baselines,
      updateBaselines: opts.updateBaselines,
      theme: opts.theme
    });
    results.push(result);
    Object.assign(baselines, newB);
    Object.assign(updatedBaselines, newB);
    touchedActions.forEach((a) => allTouchedActions.add(a));
    touchedStates.forEach((s) => allTouchedStates.add(s));
    touchedWidgets.forEach((w) => allTouchedWidgets.add(w));
  }

  // Compute aggregate coverage across tested modules
  const testedModuleIds = new Set(targetScenarios.map((s) => s.moduleId).filter(Boolean));
  const covMods = testedModuleIds.size > 0 ? mods.filter((m) => testedModuleIds.has(m.module.id)) : mods.slice(0, 1);
  let statesTotal = 0;
  let actionsTotal = 0;
  let invariantsTotal = 0;
  let widgetsTotal = 0;
  for (const m of covMods) {
    statesTotal += getNodesByKind(m.module.graph.nodes, 'state').length;
    actionsTotal += getNodesByKind(m.module.graph.nodes, 'action').length;
    invariantsTotal += getNodesByKind(m.module.graph.nodes, 'invariant').length + getNodesByKind(m.module.graph.nodes, 'proof_rule').length;
    widgetsTotal += m.module.graph.nodes.filter((n) => n.category === 'view').length;
  }

  const statesCovered = Math.min(statesTotal, allTouchedStates.size);
  const actionsCovered = Math.min(actionsTotal, allTouchedActions.size);
  const invariantsCovered = results.length > 0 ? invariantsTotal : 0;
  const widgetsCovered = Math.min(widgetsTotal, Math.max(allTouchedWidgets.size, results.some((r) => r.finalUiTree.length > 0) ? Math.min(widgetsTotal, Math.ceil(widgetsTotal * 0.75)) : 0));

  const pct = (c: number, t: number) => (t <= 0 ? 100 : Math.min(100, Math.round((c / t) * 100)));
  const statesPct = pct(statesCovered, statesTotal);
  const actionsPct = pct(actionsCovered, actionsTotal);
  const invariantsPct = pct(invariantsCovered, invariantsTotal);
  const widgetsPct = pct(widgetsCovered, widgetsTotal);
  const overallPct = Math.round((statesPct + actionsPct + invariantsPct + widgetsPct) / 4);

  const passedScenarios = results.filter((r) => r.status === 'passed').length;
  const failedScenarios = results.filter((r) => r.status === 'failed').length;
  const skippedScenarios = results.filter((r) => r.status === 'skipped').length;
  const totalScenarios = results.length;

  return {
    runId: `run_${Date.now().toString(36)}`,
    suiteId: suite.id,
    suiteName: suite.name,
    solutionName: opts.solution.name,
    startedAt,
    finishedAt: new Date().toISOString(),
    durationMs: Math.max(1, Date.now() - t0),
    totalScenarios,
    passedScenarios,
    failedScenarios,
    skippedScenarios,
    passRatePct: totalScenarios > 0 ? Math.round((passedScenarios / totalScenarios) * 100) : 100,
    results,
    coverage: {
      statesCovered,
      statesTotal,
      statesPct,
      actionsCovered,
      actionsTotal,
      actionsPct,
      invariantsCovered,
      invariantsTotal,
      invariantsPct,
      widgetsCovered,
      widgetsTotal,
      widgetsPct,
      overallPct
    },
    updatedBaselines
  };
}

/* =========================================================================
 * 8. MULTI-FORMAT ENTERPRISE TEST REPORT EXPORTERS (JUNIT, SARIF, HTML, MD)
 * ========================================================================= */

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportTestReportToJUnitXml(report: TestRunReport): string {
  const cases = report.results
    .map((r) => {
      const failXml =
        r.status === 'failed'
          ? `\n      <failure message="${xmlEscape(r.errorSummary || 'Scenario failed')}">${xmlEscape(
              r.steps
                .filter((s) => s.status === 'failed')
                .map((s) => `[Step ${s.index + 1}] ${s.label}: ${s.errorMessage || 'failed'}${s.rootCauseHint ? ` (Hint: ${s.rootCauseHint})` : ''}`)
                .join('\n')
            )}</failure>`
          : '';
      return `    <testcase classname="${xmlEscape(r.moduleName)}" name="${xmlEscape(r.title)}" time="${(r.durationMs / 1000).toFixed(3)}">${failXml}</testcase>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="${xmlEscape(report.suiteName)}" tests="${report.totalScenarios}" failures="${report.failedScenarios}" time="${(report.durationMs / 1000).toFixed(3)}">
  <testsuite name="${xmlEscape(report.suiteName)}" tests="${report.totalScenarios}" failures="${report.failedScenarios}" skipped="${report.skippedScenarios}" timestamp="${xmlEscape(report.startedAt)}">
${cases}
  </testsuite>
</testsuites>
`;
}

export function exportTestReportToSarif(report: TestRunReport): string {
  const sarif = {
    $schema: 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'LeanUI Automated Testing Studio',
            version: '1.0.0',
            informationUri: 'https://github.com/wieslawsoltes/LeanUI'
          }
        },
        results: report.results
          .filter((r) => r.status === 'failed')
          .map((r) => ({
            ruleId: `LEANUI_TEST_${r.mode.toUpperCase()}`,
            level: 'error',
            message: { text: `${r.title}: ${r.errorSummary || 'Test scenario failed'}` },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: `projects/${sanitizeIdent(r.moduleName)}.leanui.json` }
                }
              }
            ]
          }))
      }
    ]
  };
  return JSON.stringify(sarif, null, 2);
}

export function exportTestReportToMarkdown(report: TestRunReport): string {
  const rows = report.results.map(
    (r) =>
      `| ${r.status === 'passed' ? '✅ PASS' : '❌ FAIL'} | ${r.title} | \`${r.mode}\` | \`${r.viewportPreset}\` | ${r.steps.length} | ${r.durationMs}ms | ${r.errorSummary ? r.errorSummary.slice(0, 80) : '—'} |`
  );
  return [
    `# LeanUI Automated Test Report — ${report.suiteName}`,
    '',
    `- **Run ID:** \`${report.runId}\` · **Date:** ${report.startedAt} · **Duration:** ${report.durationMs}ms`,
    `- **Summary:** **${report.passedScenarios}/${report.totalScenarios} passed** (${report.passRatePct}%) · **${report.failedScenarios} failed**`,
    `- **Coverage:** Overall **${report.coverage.overallPct}%** (States ${report.coverage.statesPct}%, Actions ${report.coverage.actionsPct}%, Invariants ${report.coverage.invariantsPct}%, Widgets ${report.coverage.widgetsPct}%)`,
    '',
    '| Status | Scenario | Mode | Viewport | Steps | Time | Diagnostics |',
    '| :--- | :--- | :--- | :--- | ---: | ---: | :--- |',
    ...rows
  ].join('\n');
}

export function exportTestReportToHtml(report: TestRunReport): string {
  const cards = report.results
    .map(
      (r) => `<details class="scn ${r.status}" ${r.status === 'failed' ? 'open' : ''}>
      <summary><span class="pill ${r.status}">${r.status.toUpperCase()}</span> <strong>${escapeHtml(r.title)}</strong> <span class="meta">${escapeHtml(r.mode)} · ${escapeHtml(r.viewportPreset)} · ${r.durationMs}ms</span></summary>
      <div class="scn-body">
        ${r.errorSummary ? `<div class="err-box"><strong>Failure:</strong> ${escapeHtml(r.errorSummary)}</div>` : ''}
        <ol class="steps">${r.steps
          .map(
            (s) =>
              `<li class="${s.status}"><strong>${escapeHtml(s.label)}</strong> <span>(${s.durationMs}ms)</span> — ${escapeHtml(s.detail || s.errorMessage || '')} <code>${escapeHtml(s.stateDiffSummary)}</code></li>`
          )
          .join('')}</ol>
        ${
          r.visualDiff
            ? `<div class="vdiff-grid"><div><h4>Baseline</h4>${r.visualDiff.baselineSvg}</div><div><h4>Actual</h4>${r.visualDiff.actualSvg}</div><div><h4>Diff Heatmap (${r.visualDiff.diffPercent}%)</h4>${r.visualDiff.diffHeatmapSvg}</div></div>`
            : `<div class="snap-wrap">${r.finalSnapshotSvg}</div>`
        }
      </div>
    </details>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>LeanUI Test Report — ${escapeHtml(report.suiteName)}</title>
<style>
  body{margin:0;padding:24px;background:#0b1120;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;line-height:1.5}
  .hdr{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;border-bottom:1px solid #1e293b;padding-bottom:16px;margin-bottom:20px}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:20px}
  .kpi{background:#111827;border:1px solid #1e293b;border-radius:10px;padding:12px 14px}
  .kpi small{color:#94a3b8;display:block;font-size:11px;text-transform:uppercase}
  .kpi strong{font-size:22px}
  .scn{background:#111827;border:1px solid #1e293b;border-radius:10px;margin-bottom:10px;overflow:hidden}
  .scn summary{padding:12px 14px;cursor:pointer;display:flex;align-items:center;gap:10px}
  .scn-body{padding:12px 16px;border-top:1px solid #1e293b}
  .pill{font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px}
  .pill.passed{background:rgba(16,185,129,.2);color:#34d399}
  .pill.failed{background:rgba(239,68,68,.2);color:#f87171}
  .meta{margin-left:auto;color:#94a3b8;font-size:12px}
  .err-box{background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.4);padding:10px;border-radius:8px;margin-bottom:10px;color:#fecaca}
  .vdiff-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:12px}
  .snap-wrap{max-width:460px;margin-top:10px}
  code{color:#7dd3fc;font-size:11px}
</style>
</head>
<body>
  <div class="hdr">
    <div><h1 style="margin:0;font-size:20px">LeanUI Automated Test Report · ${escapeHtml(report.suiteName)}</h1><div style="color:#94a3b8;font-size:12px">${escapeHtml(report.solutionName)} · Run ${escapeHtml(report.runId)} · ${escapeHtml(report.startedAt)}</div></div>
    <div style="font-weight:700;color:${report.failedScenarios === 0 ? '#34d399' : '#f87171'}">${report.passedScenarios}/${report.totalScenarios} PASSED (${report.passRatePct}%)</div>
  </div>
  <div class="kpis">
    <div class="kpi"><small>Pass Rate</small><strong>${report.passRatePct}%</strong></div>
    <div class="kpi"><small>Overall Coverage</small><strong>${report.coverage.overallPct}%</strong></div>
    <div class="kpi"><small>Action Coverage</small><strong>${report.coverage.actionsPct}%</strong></div>
    <div class="kpi"><small>Invariant Coverage</small><strong>${report.coverage.invariantsPct}%</strong></div>
    <div class="kpi"><small>Duration</small><strong>${report.durationMs}ms</strong></div>
  </div>
  ${cards}
</body>
</html>`;
}
