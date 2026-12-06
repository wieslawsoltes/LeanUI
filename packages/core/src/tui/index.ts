import {
  applyActionToState,
  computeInitialStateMap,
  evaluateFullEnv,
  getCollectionSchemas,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getRootViews,
  getViewChildren
} from '../graph/index.js';
import { interpolateTemplateString } from '../design/index.js';
import { ExprEngine } from '../expr/index.js';
import type { ActionNode, GraphNode, RuntimeRecord, RuntimeStateMap, SpecGraph } from '../types.js';
import { cloneGraph, escapeHtml } from '../utils.js';

export type TuiFrameworkStyle =
  | 'ratatui'
  | 'bubbletea'
  | 'ncurses'
  | 'textual'
  | 'ink'
  | 'terminal_gui'
  | 'blessed';

export type TuiColorThemeId =
  | 'dark_ansi'
  | 'dracula'
  | 'nord'
  | 'amber_crt'
  | 'green_phosphor'
  | 'solarized_light';

export interface TuiThemePalette {
  id: TuiColorThemeId;
  label: string;
  bg: string;
  surfaceBg: string;
  fg: string;
  muted: string;
  border: string;
  accent: string;
  accentFg: string;
  focusBg: string;
  focusFg: string;
  ok: string;
  err: string;
  warn: string;
  /** ANSI 24-bit SGR escape helpers */
  ansiReset: string;
}

export const TUI_THEMES: Record<TuiColorThemeId, TuiThemePalette> = {
  dark_ansi: {
    id: 'dark_ansi',
    label: 'Dark ANSI',
    bg: '#0c1017',
    surfaceBg: '#131926',
    fg: '#e2e8f0',
    muted: '#64748b',
    border: '#334155',
    accent: '#38bdf8',
    accentFg: '#0c1017',
    focusBg: '#38bdf8',
    focusFg: '#0c1017',
    ok: '#34d399',
    err: '#f87171',
    warn: '#fbbf24',
    ansiReset: '\x1b[0m'
  },
  dracula: {
    id: 'dracula',
    label: 'Dracula',
    bg: '#1e1f29',
    surfaceBg: '#282a36',
    fg: '#f8f8f2',
    muted: '#6272a4',
    border: '#44475a',
    accent: '#bd93f9',
    accentFg: '#1e1f29',
    focusBg: '#ff79c6',
    focusFg: '#1e1f29',
    ok: '#50fa7b',
    err: '#ff5555',
    warn: '#f1fa8c',
    ansiReset: '\x1b[0m'
  },
  nord: {
    id: 'nord',
    label: 'Nord',
    bg: '#242933',
    surfaceBg: '#2e3440',
    fg: '#eceff4',
    muted: '#7b88a1',
    border: '#4c566a',
    accent: '#88c0d0',
    accentFg: '#242933',
    focusBg: '#81a1c1',
    focusFg: '#242933',
    ok: '#a3be8c',
    err: '#bf616a',
    warn: '#ebcb8b',
    ansiReset: '\x1b[0m'
  },
  amber_crt: {
    id: 'amber_crt',
    label: 'Retro Amber CRT',
    bg: '#140e04',
    surfaceBg: '#1f1606',
    fg: '#ffb000',
    muted: '#996800',
    border: '#805500',
    accent: '#ffd166',
    accentFg: '#140e04',
    focusBg: '#ffb000',
    focusFg: '#140e04',
    ok: '#ffd166',
    err: '#ff6b35',
    warn: '#ffe66d',
    ansiReset: '\x1b[0m'
  },
  green_phosphor: {
    id: 'green_phosphor',
    label: 'Phosphor Green',
    bg: '#041208',
    surfaceBg: '#081f0e',
    fg: '#33ff66',
    muted: '#197a33',
    border: '#1c8c3a',
    accent: '#80ff9f',
    accentFg: '#041208',
    focusBg: '#33ff66',
    focusFg: '#041208',
    ok: '#66ff8c',
    err: '#ff5c5c',
    warn: '#d4ff66',
    ansiReset: '\x1b[0m'
  },
  solarized_light: {
    id: 'solarized_light',
    label: 'Solarized Light',
    bg: '#fdf6e3',
    surfaceBg: '#eee8d5',
    fg: '#073642',
    muted: '#657b83',
    border: '#93a1a1',
    accent: '#268bd2',
    accentFg: '#fdf6e3',
    focusBg: '#268bd2',
    focusFg: '#fdf6e3',
    ok: '#2aa198',
    err: '#dc322f',
    warn: '#b58900',
    ansiReset: '\x1b[0m'
  }
};

export interface TuiBoxChars {
  tl: string;
  tr: string;
  bl: string;
  br: string;
  h: string;
  v: string;
  titlePrefix: string;
  titleSuffix: string;
}

export const TUI_FRAMEWORK_CHROME: Record<TuiFrameworkStyle, { label: string; badge: string; box: TuiBoxChars }> = {
  ratatui: {
    label: 'Ratatui (Rust)',
    badge: 'ratatui',
    box: { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', titlePrefix: '─ ', titleSuffix: ' ─' }
  },
  bubbletea: {
    label: 'Bubble Tea (Go)',
    badge: 'lipgloss',
    box: { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', titlePrefix: ' ', titleSuffix: ' ' }
  },
  ncurses: {
    label: 'ncurses (C/C++)',
    badge: 'ncurses',
    box: { tl: '┌', tr: '┐', bl: '└', br: '┘', h: '─', v: '│', titlePrefix: '[ ', titleSuffix: ' ]' }
  },
  textual: {
    label: 'Textual (Python)',
    badge: 'textual',
    box: { tl: '┏', tr: '┓', bl: '┗', br: '┛', h: '━', v: '┃', titlePrefix: ' ', titleSuffix: ' ' }
  },
  ink: {
    label: 'Ink (React CLI)',
    badge: 'ink',
    box: { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', titlePrefix: ' ', titleSuffix: ' ' }
  },
  terminal_gui: {
    label: 'Terminal.Gui (.NET)',
    badge: 'Terminal.Gui',
    box: { tl: '╔', tr: '╗', bl: '╚', br: '╝', h: '═', v: '║', titlePrefix: '╡ ', titleSuffix: ' ╞' }
  },
  blessed: {
    label: 'Blessed (Node.js)',
    badge: 'blessed',
    box: { tl: '┌', tr: '┐', bl: '└', br: '┘', h: '─', v: '│', titlePrefix: ' ', titleSuffix: ' ' }
  }
};

export interface TuiCell {
  ch: string;
  fg: string;
  bg: string;
  bold?: boolean;
  dim?: boolean;
  underline?: boolean;
  widgetId?: string;
}

export interface TuiInteractiveWidget {
  id: string;
  nodeId: string;
  kind: 'button' | 'input' | 'toggle' | 'action' | 'list_item';
  label: string;
  actionName?: string;
  stateField?: string;
  hotkey?: string;
  disabled?: boolean;
  col: number;
  row: number;
  width: number;
  height: number;
}

/**
 * Real 2D Character-Cell Terminal Screen Buffer for authentic, interactive TUI rendering
 * across both Browser Preview Panels (HTML/CSS cell grid) and real Desktop Terminals (ANSI escape sequences).
 */
export class TuiCellBuffer {
  public readonly cols: number;
  public readonly rows: number;
  public readonly cells: TuiCell[][];
  public readonly widgets: TuiInteractiveWidget[] = [];
  public readonly theme: TuiThemePalette;
  public readonly framework: TuiFrameworkStyle;

  constructor(cols: number, rows: number, theme: TuiThemePalette, framework: TuiFrameworkStyle) {
    this.cols = Math.max(36, Math.min(160, Math.floor(cols)));
    this.rows = Math.max(12, Math.min(60, Math.floor(rows)));
    this.theme = theme;
    this.framework = framework;
    this.cells = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => ({ ch: ' ', fg: theme.fg, bg: theme.bg }))
    );
  }

  public setCell(col: number, row: number, patch: Partial<TuiCell>): void {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return;
    const cell = this.cells[row][col];
    if (patch.ch !== undefined) cell.ch = patch.ch.slice(0, 1) || ' ';
    if (patch.fg !== undefined) cell.fg = patch.fg;
    if (patch.bg !== undefined) cell.bg = patch.bg;
    if (patch.bold !== undefined) cell.bold = patch.bold;
    if (patch.dim !== undefined) cell.dim = patch.dim;
    if (patch.underline !== undefined) cell.underline = patch.underline;
    if (patch.widgetId !== undefined) cell.widgetId = patch.widgetId;
  }

  public fillRect(col: number, row: number, w: number, h: number, bg: string, fg?: string, widgetId?: string): void {
    for (let r = row; r < row + h; r++) {
      for (let c = col; c < col + w; c++) {
        this.setCell(c, r, { ch: ' ', bg, ...(fg ? { fg } : {}), ...(widgetId ? { widgetId } : {}) });
      }
    }
  }

  public drawText(
    col: number,
    row: number,
    text: string,
    opts: { fg?: string; bg?: string; bold?: boolean; dim?: boolean; underline?: boolean; maxWidth?: number; widgetId?: string } = {}
  ): void {
    if (row < 0 || row >= this.rows) return;
    const limit = opts.maxWidth !== undefined ? Math.min(this.cols - col, opts.maxWidth) : this.cols - col;
    if (limit <= 0) return;
    let str = text;
    if (str.length > limit && limit >= 2) {
      str = `${str.slice(0, limit - 1)}…`;
    }
    for (let i = 0; i < str.length && i < limit; i++) {
      this.setCell(col + i, row, {
        ch: str[i],
        fg: opts.fg ?? this.theme.fg,
        ...(opts.bg !== undefined ? { bg: opts.bg } : {}),
        ...(opts.bold !== undefined ? { bold: opts.bold } : {}),
        ...(opts.dim !== undefined ? { dim: opts.dim } : {}),
        ...(opts.underline !== undefined ? { underline: opts.underline } : {}),
        ...(opts.widgetId !== undefined ? { widgetId: opts.widgetId } : {})
      });
    }
  }

  public drawBox(
    col: number,
    row: number,
    w: number,
    h: number,
    opts: { title?: string; borderFg?: string; fillBg?: string; titleFg?: string } = {}
  ): void {
    if (w < 2 || h < 2) return;
    const box = TUI_FRAMEWORK_CHROME[this.framework].box;
    const bfg = opts.borderFg ?? this.theme.border;
    const bg = opts.fillBg ?? this.theme.surfaceBg;

    this.fillRect(col, row, w, h, bg);
    this.setCell(col, row, { ch: box.tl, fg: bfg, bg });
    this.setCell(col + w - 1, row, { ch: box.tr, fg: bfg, bg });
    this.setCell(col, row + h - 1, { ch: box.bl, fg: bfg, bg });
    this.setCell(col + w - 1, row + h - 1, { ch: box.br, fg: bfg, bg });

    for (let c = col + 1; c < col + w - 1; c++) {
      this.setCell(c, row, { ch: box.h, fg: bfg, bg });
      this.setCell(c, row + h - 1, { ch: box.h, fg: bfg, bg });
    }
    for (let r = row + 1; r < row + h - 1; r++) {
      this.setCell(col, r, { ch: box.v, fg: bfg, bg });
      this.setCell(col + w - 1, r, { ch: box.v, fg: bfg, bg });
    }

    if (opts.title) {
      const label = `${box.titlePrefix}${opts.title}${box.titleSuffix}`;
      this.drawText(col + 2, row, label, {
        fg: opts.titleFg ?? this.theme.accent,
        bg,
        bold: true,
        maxWidth: Math.max(0, w - 4)
      });
    }
  }

  public drawProgressBar(col: number, row: number, width: number, ratio: number, label = ''): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const barW = Math.max(6, width - (label ? label.length + 2 : 0));
    const filled = Math.round(barW * clamped);
    const bar = `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, barW - filled))}`;
    this.drawText(col, row, bar, { fg: this.theme.accent, maxWidth: barW });
    if (label) {
      this.drawText(col + barW + 1, row, label, { fg: this.theme.muted, maxWidth: width - barW - 1 });
    }
  }
}

export interface TuiRenderOptions {
  cols?: number;
  rows?: number;
  framework?: TuiFrameworkStyle;
  theme?: TuiColorThemeId;
  focusedIndex?: number;
  statusMessage?: string;
}

/**
 * Compiles any LeanUI `SpecGraph` + live `RuntimeStateMap` into a rich, interactive `TuiCellBuffer`
 * showing title chrome, View hierarchy (text, stats, progress, inputs, toggles, lists/tables, buttons),
 * live State/Computed telemetry, formal Invariant status bar, and interactive focusable widgets.
 */
export function renderGraphToTuiBuffer(
  graph: SpecGraph,
  rtStateInput?: RuntimeStateMap,
  opts: TuiRenderOptions = {}
): TuiCellBuffer {
  const framework = opts.framework ?? 'ratatui';
  const theme = TUI_THEMES[opts.theme ?? 'dark_ansi'] || TUI_THEMES.dark_ansi;
  const cols = opts.cols ?? 76;
  const rows = opts.rows ?? 24;
  const buf = new TuiCellBuffer(cols, rows, theme, framework);

  const rtState = rtStateInput ?? computeInitialStateMap(graph);
  const env = evaluateFullEnv(graph, rtState);
  const schemas = getCollectionSchemas(graph.nodes);
  const chrome = TUI_FRAMEWORK_CHROME[framework];

  // Top Header Bar
  buf.fillRect(0, 0, cols, 1, theme.accent, theme.accentFg);
  const titleText = ` ${graph.title || 'LeanUI TUI'} `;
  buf.drawText(1, 0, titleText, { fg: theme.accentFg, bg: theme.accent, bold: true });
  const rightBadge = ` [${chrome.badge}] ${cols}x${rows} `;
  buf.drawText(Math.max(titleText.length + 2, cols - rightBadge.length), 0, rightBadge, {
    fg: theme.accentFg,
    bg: theme.accent,
    bold: true
  });

  // Main layout split: Left UI Viewport (~62%) | Right Live State & Invariants (~38%) when wide enough
  const splitWide = cols >= 64;
  const bodyTop = 1;
  const bodyH = Math.max(8, rows - 3);
  const leftW = splitWide ? Math.floor(cols * 0.61) : cols;
  const rightX = leftW;
  const rightW = cols - leftW;

  buf.drawBox(0, bodyTop, leftW, bodyH, {
    title: 'Interactive TUI View',
    borderFg: theme.accent,
    fillBg: theme.surfaceBg
  });

  let curRow = bodyTop + 1;
  const innerX = 2;
  const innerW = Math.max(12, leftW - 4);
  const maxContentRow = bodyTop + bodyH - 2;

  const focusedIdx = opts.focusedIndex ?? 0;
  let widgetCounter = 0;

  const evalNodeText = (raw?: string): string => {
    if (!raw) return '';
    return interpolateTemplateString(raw, env);
  };

  const renderViewNode = (node: GraphNode, depth: number) => {
    if (curRow > maxContentRow) return;
    const indent = Math.min(6, depth * 2);
    const x = innerX + indent;
    const w = Math.max(10, innerW - indent);

    if (node.kind === 'text') {
      const tn = node as { staticText?: string; prefixText?: string; suffixText?: string; tag?: string };
      const bindEdge = getIncomingEdge(graph.edges, node.id, 'text');
      const bindSrc = bindEdge ? getNodeById(graph.nodes, bindEdge.fromNode) : null;
      const boundVal =
        bindSrc && 'name' in bindSrc && env[(bindSrc as { name: string }).name] !== undefined
          ? String(env[(bindSrc as { name: string }).name])
          : '';
      const rawTxt = boundVal
        ? `${evalNodeText(tn.prefixText)}${boundVal}${evalNodeText(tn.suffixText)}`
        : evalNodeText(tn.staticText) || node.id;
      const isHeading = tn.tag === 'h1' || tn.tag === 'h2';
      buf.drawText(x, curRow, isHeading ? `◆ ${rawTxt}` : rawTxt, {
        fg: isHeading ? theme.accent : theme.fg,
        bg: theme.surfaceBg,
        bold: isHeading,
        maxWidth: w
      });
      curRow++;
    } else if (node.kind === 'stat') {
      const sn = node as { label?: string; staticText?: string };
      const bindEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const bindSrc = bindEdge ? getNodeById(graph.nodes, bindEdge.fromNode) : null;
      const lbl = evalNodeText(sn.label) || 'Metric';
      const val =
        bindSrc && 'name' in bindSrc
          ? String(env[(bindSrc as { name: string }).name] ?? '')
          : evalNodeText(sn.staticText);
      buf.drawText(x, curRow, `${lbl}: `, { fg: theme.muted, bg: theme.surfaceBg, maxWidth: Math.floor(w * 0.5) });
      buf.drawText(x + Math.min(lbl.length + 2, Math.floor(w * 0.5)), curRow, val, {
        fg: theme.ok,
        bg: theme.surfaceBg,
        bold: true,
        maxWidth: Math.floor(w * 0.5)
      });
      curRow++;
    } else if (node.kind === 'progress') {
      const bindEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const bindSrc = bindEdge ? getNodeById(graph.nodes, bindEdge.fromNode) : null;
      const maxVal = Number((node as { max?: number }).max) || 100;
      const rawNum =
        bindSrc && 'name' in bindSrc
          ? Number(env[(bindSrc as { name: string }).name]) || 0
          : 50;
      const ratio = maxVal > 0 ? rawNum / maxVal : 0;
      buf.drawProgressBar(x, curRow, w, ratio, `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`);
      curRow++;
    } else if (node.kind === 'input' || node.kind === 'textarea') {
      const bindEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = bindEdge ? getNodeById(graph.nodes, bindEdge.fromNode) : null;
      const fieldName = src && src.kind === 'state' ? src.name : undefined;
      const curVal = fieldName ? String(rtState[fieldName] ?? '') : '';
      const placeholder = (node as { placeholder?: string }).placeholder || fieldName || 'input';
      const wid = `tui_w_${widgetCounter}`;
      const isFocused = widgetCounter === focusedIdx;
      const boxTxt = `[ ${curVal || placeholder} ]`;
      buf.drawText(x, curRow, boxTxt.padEnd(Math.min(w, Math.max(boxTxt.length, 24)), ' '), {
        fg: isFocused ? theme.focusFg : curVal ? theme.fg : theme.muted,
        bg: isFocused ? theme.focusBg : theme.bg,
        bold: isFocused,
        maxWidth: w,
        widgetId: wid
      });
      buf.widgets.push({
        id: wid,
        nodeId: node.id,
        kind: 'input',
        label: placeholder,
        stateField: fieldName,
        col: x,
        row: curRow,
        width: Math.min(w, Math.max(boxTxt.length, 24)),
        height: 1
      });
      widgetCounter++;
      curRow++;
    } else if (node.kind === 'toggle') {
      const bindEdge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = bindEdge ? getNodeById(graph.nodes, bindEdge.fromNode) : null;
      const fieldName = src && src.kind === 'state' ? src.name : undefined;
      const on = fieldName ? Boolean(rtState[fieldName]) : false;
      const lbl = evalNodeText((node as { label?: string; text?: string }).label || (node as { text?: string }).text) || fieldName || 'Toggle';
      const wid = `tui_w_${widgetCounter}`;
      const isFocused = widgetCounter === focusedIdx;
      const txt = `${on ? '[x]' : '[ ]'} ${lbl}`;
      buf.drawText(x, curRow, txt, {
        fg: isFocused ? theme.focusFg : on ? theme.ok : theme.fg,
        bg: isFocused ? theme.focusBg : theme.surfaceBg,
        bold: isFocused,
        maxWidth: w,
        widgetId: wid
      });
      buf.widgets.push({
        id: wid,
        nodeId: node.id,
        kind: 'toggle',
        label: lbl,
        stateField: fieldName,
        col: x,
        row: curRow,
        width: Math.min(w, txt.length),
        height: 1
      });
      widgetCounter++;
      curRow++;
    } else if (node.kind === 'button') {
      const actEdge =
        getIncomingEdge(graph.edges, node.id, 'onClick') ||
        getIncomingEdge(graph.edges, node.id, 'action') ||
        graph.edges.find((e) => e.fromNode === node.id && getNodeById(graph.nodes, e.toNode)?.kind === 'action');
      const actNode = actEdge
        ? getNodeById(graph.nodes, actEdge.fromNode === node.id ? actEdge.toNode : actEdge.fromNode)
        : null;
      const actionName = actNode && actNode.kind === 'action' ? actNode.name : undefined;
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disNode = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const disabled = disNode && 'name' in disNode ? Boolean(env[(disNode as { name: string }).name]) : false;
      const lbl = evalNodeText((node as { text?: string; label?: string }).text || (node as { label?: string }).label) || actionName || 'Button';
      const hotkey = widgetCounter < 9 ? String(widgetCounter + 1) : undefined;
      const wid = `tui_w_${widgetCounter}`;
      const isFocused = widgetCounter === focusedIdx;
      const btnTxt = hotkey ? `[${hotkey}:${lbl}]` : `[ ${lbl} ]`;
      buf.drawText(x, curRow, btnTxt, {
        fg: disabled ? theme.muted : isFocused ? theme.focusFg : theme.accent,
        bg: isFocused && !disabled ? theme.focusBg : theme.bg,
        bold: !disabled,
        maxWidth: w,
        widgetId: wid
      });
      buf.widgets.push({
        id: wid,
        nodeId: node.id,
        kind: 'button',
        label: lbl,
        actionName,
        hotkey,
        disabled,
        col: x,
        row: curRow,
        width: Math.min(w, btnTxt.length),
        height: 1
      });
      widgetCounter++;
      curRow++;
    } else if (node.kind === 'list' || node.kind === 'table') {
      const itemsEdge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = itemsEdge ? getNodeById(graph.nodes, itemsEdge.fromNode) : null;
      const rowsData = src && 'name' in src ? rtState[(src as { name: string }).name] : [];
      const arr = Array.isArray(rowsData) ? (rowsData as RuntimeRecord[]) : [];
      buf.drawText(x, curRow, `▸ ${(src as { name?: string })?.name || 'Items'} (${arr.length})`, {
        fg: theme.accent,
        bg: theme.surfaceBg,
        bold: true,
        maxWidth: w
      });
      curRow++;
      for (const item of arr.slice(0, 4)) {
        if (curRow > maxContentRow) break;
        const summary = Object.entries(item)
          .slice(0, 3)
          .map(([k, v]) => `${k}:${String(v)}`)
          .join(' · ');
        buf.drawText(x + 2, curRow, `• ${summary}`, { fg: theme.fg, bg: theme.surfaceBg, maxWidth: w - 2 });
        curRow++;
      }
    } else if (node.kind === 'divider') {
      buf.drawText(x, curRow, '─'.repeat(Math.max(4, w)), { fg: theme.border, bg: theme.surfaceBg, maxWidth: w });
      curRow++;
    }

    const children = getViewChildren(graph, node.id);
    for (const ch of children) {
      renderViewNode(ch, node.kind === 'container' || node.kind === 'card' || node.kind === 'grid' ? depth + 1 : depth);
    }
  };

  const roots = getRootViews(graph);
  if (roots.length > 0) {
    for (const r of roots) renderViewNode(r, 0);
  } else {
    buf.drawText(innerX, curRow++, 'Pure ViewModel / Logic Module (no View tree)', {
      fg: theme.muted,
      bg: theme.surfaceBg,
      maxWidth: innerW
    });
  }

  // Always expose any unattached Actions as interactive TUI hotkey buttons if room remains
  const actionNodes = getNodesByKind(graph.nodes, 'action');
  const wiredActions = new Set(buf.widgets.map((w) => w.actionName).filter(Boolean));
  const extraActions = actionNodes.filter((a) => !wiredActions.has(a.name));
  if (extraActions.length > 0 && curRow <= maxContentRow) {
    if (curRow < maxContentRow) curRow++;
    buf.drawText(innerX, curRow++, 'Actions:', { fg: theme.muted, bg: theme.surfaceBg, bold: true });
    let btnX = innerX;
    for (const act of extraActions) {
      if (curRow > maxContentRow) break;
      const hotkey = widgetCounter < 9 ? String(widgetCounter + 1) : undefined;
      const wid = `tui_w_${widgetCounter}`;
      const isFocused = widgetCounter === focusedIdx;
      const txt = hotkey ? `[${hotkey}:${act.name}]` : `[${act.name}]`;
      if (btnX + txt.length > innerX + innerW && btnX > innerX) {
        curRow++;
        btnX = innerX;
        if (curRow > maxContentRow) break;
      }
      buf.drawText(btnX, curRow, txt, {
        fg: isFocused ? theme.focusFg : theme.accent,
        bg: isFocused ? theme.focusBg : theme.bg,
        bold: true,
        maxWidth: innerW,
        widgetId: wid
      });
      buf.widgets.push({
        id: wid,
        nodeId: act.id,
        kind: 'action',
        label: act.name,
        actionName: act.name,
        hotkey,
        col: btnX,
        row: curRow,
        width: txt.length,
        height: 1
      });
      widgetCounter++;
      btnX += txt.length + 2;
    }
  }

  // Right Pane: Live State, Computed & Formal Invariants
  const invariants = [...getNodesByKind(graph.nodes, 'invariant'), ...getNodesByKind(graph.nodes, 'proof_rule')];
  let allHold = true;
  const invResults = invariants.map((inv) => {
    let holds = true;
    try {
      holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas));
    } catch {
      holds = false;
    }
    if (!holds) allHold = false;
    return { name: inv.name, expr: inv.expr, holds };
  });

  if (splitWide && rightW >= 20) {
    const stateBoxH = Math.max(5, Math.floor(bodyH * 0.56));
    const invBoxH = Math.max(4, bodyH - stateBoxH);
    buf.drawBox(rightX, bodyTop, rightW, stateBoxH, {
      title: 'Live State',
      borderFg: theme.border,
      fillBg: theme.surfaceBg
    });

    let sr = bodyTop + 1;
    const sw = rightW - 4;
    for (const [k, v] of Object.entries(rtState)) {
      if (sr >= bodyTop + stateBoxH - 1) break;
      const valTxt = Array.isArray(v) ? `[${v.length} rows]` : String(v);
      buf.drawText(rightX + 2, sr, `${k}:`, { fg: theme.muted, bg: theme.surfaceBg, maxWidth: Math.floor(sw * 0.52) });
      buf.drawText(rightX + 2 + Math.min(k.length + 2, Math.floor(sw * 0.52)), sr, valTxt, {
        fg: theme.ok,
        bg: theme.surfaceBg,
        bold: true,
        maxWidth: Math.floor(sw * 0.48)
      });
      sr++;
    }
    for (const comp of getNodesByKind(graph.nodes, 'computed')) {
      if (sr >= bodyTop + stateBoxH - 1) break;
      buf.drawText(rightX + 2, sr, `Σ ${comp.name}:`, { fg: theme.accent, bg: theme.surfaceBg, maxWidth: Math.floor(sw * 0.55) });
      buf.drawText(rightX + 2 + Math.min(comp.name.length + 4, Math.floor(sw * 0.55)), sr, String(env[comp.name] ?? ''), {
        fg: theme.fg,
        bg: theme.surfaceBg,
        maxWidth: Math.floor(sw * 0.45)
      });
      sr++;
    }

    const invTop = bodyTop + stateBoxH;
    buf.drawBox(rightX, invTop, rightW, invBoxH, {
      title: allHold ? 'Proofs ✓' : 'Proofs ✗',
      borderFg: allHold ? theme.ok : theme.err,
      titleFg: allHold ? theme.ok : theme.err,
      fillBg: theme.surfaceBg
    });
    let ir = invTop + 1;
    for (const r of invResults) {
      if (ir >= invTop + invBoxH - 1) break;
      buf.drawText(rightX + 2, ir, `${r.holds ? '✓' : '✗'} ${r.name}`, {
        fg: r.holds ? theme.ok : theme.err,
        bg: theme.surfaceBg,
        bold: !r.holds,
        maxWidth: sw
      });
      ir++;
    }
    if (invResults.length === 0 && ir < invTop + invBoxH - 1) {
      buf.drawText(rightX + 2, ir, 'No invariants', { fg: theme.muted, bg: theme.surfaceBg, maxWidth: sw });
    }
  }

  // Bottom Status / Keybindings Bar
  const statusRow = rows - 2;
  const helpRow = rows - 1;
  buf.fillRect(0, statusRow, cols, 1, theme.bg);
  const statusTxt =
    opts.statusMessage ||
    (allHold
      ? `✓ Verified (${invResults.length} invariant${invResults.length === 1 ? '' : 's'} hold)`
      : '✗ Invariant violated!');
  buf.drawText(1, statusRow, statusTxt, {
    fg: allHold ? theme.ok : theme.err,
    bg: theme.bg,
    bold: true,
    maxWidth: cols - 2
  });

  buf.fillRect(0, helpRow, cols, 1, theme.surfaceBg);
  buf.drawText(1, helpRow, '[Tab] Focus  [Enter/1-9] Trigger  [Click] Interact  [R] Reset', {
    fg: theme.muted,
    bg: theme.surfaceBg,
    maxWidth: cols - 2
  });

  return buf;
}

/**
 * Triggers a widget interaction on a `TuiCellBuffer`, returning the mutated `RuntimeStateMap` + action summary.
 */
export function triggerTuiWidgetInteraction(
  graph: SpecGraph,
  rtState: RuntimeStateMap,
  widget: TuiInteractiveWidget,
  inputValue?: string
): { nextState: RuntimeStateMap; actionName: string; actionNodeId?: string } | null {
  if (widget.disabled) return null;
  if ((widget.kind === 'button' || widget.kind === 'action') && widget.actionName) {
    const actNode = getNodesByKind(graph.nodes, 'action').find((a) => a.name === widget.actionName) as ActionNode | undefined;
    if (!actNode) return null;
    const nextState = applyActionToState(graph, actNode, cloneGraph(rtState));
    return { nextState, actionName: actNode.name, actionNodeId: actNode.id };
  }
  if (widget.kind === 'toggle' && widget.stateField) {
    const nextState = cloneGraph(rtState);
    nextState[widget.stateField] = !Boolean(nextState[widget.stateField]);
    return { nextState, actionName: `toggle:${widget.stateField}`, actionNodeId: widget.nodeId };
  }
  if (widget.kind === 'input' && widget.stateField && inputValue !== undefined) {
    const nextState = cloneGraph(rtState);
    const cur = nextState[widget.stateField];
    nextState[widget.stateField] = typeof cur === 'number' && /^-?\d+(\.\d+)?$/.test(inputValue) ? Number(inputValue) : inputValue;
    return { nextState, actionName: `input:${widget.stateField}`, actionNodeId: widget.nodeId };
  }
  return null;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [226, 232, 240];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Serializes a `TuiCellBuffer` into a real 24-bit TrueColor ANSI escape string for real desktop terminals
 * (`@leanui/cli`) and Studio's in-browser ANSI Terminal emulator!
 */
export function renderTuiBufferToAnsi(buf: TuiCellBuffer): string {
  const outLines: string[] = [];
  for (let r = 0; r < buf.rows; r++) {
    let line = '';
    let prevFg = '';
    let prevBg = '';
    let prevBold = false;
    for (let c = 0; c < buf.cols; c++) {
      const cell = buf.cells[r][c];
      if (cell.fg !== prevFg || cell.bg !== prevBg || Boolean(cell.bold) !== prevBold) {
        const [fr, fg, fb] = hexToRgbTuple(cell.fg);
        const [br, bg, bb] = hexToRgbTuple(cell.bg);
        line += `\x1b[0;${cell.bold ? '1;' : ''}38;2;${fr};${fg};${fb};48;2;${br};${bg};${bb}m`;
        prevFg = cell.fg;
        prevBg = cell.bg;
        prevBold = Boolean(cell.bold);
      }
      line += cell.ch;
    }
    outLines.push(`${line}\x1b[0m`);
  }
  return outLines.join('\n');
}

/**
 * Serializes a `TuiCellBuffer` into a compact, span-merged HTML grid with clickable `data-tui-widget`
 * spans for ultra-fast interactive rendering inside Studio's Multi-Preview TUI Engine!
 */
export function renderTuiBufferToHtml(buf: TuiCellBuffer): string {
  const rowsHtml: string[] = [];
  for (let r = 0; r < buf.rows; r++) {
    let rowStr = '';
    let runText = '';
    let runFg = '';
    let runBg = '';
    let runBold = false;
    let runWidget: string | undefined;

    const flush = () => {
      if (!runText) return;
      const cls = runWidget ? ' class="tui-w"' : '';
      const dataAttr = runWidget ? ` data-tui-widget="${escapeHtml(runWidget)}"` : '';
      const style = `color:${runFg};background:${runBg}${runBold ? ';font-weight:700' : ''}`;
      rowStr += `<span${cls}${dataAttr} style="${style}">${escapeHtml(runText)}</span>`;
      runText = '';
    };

    for (let c = 0; c < buf.cols; c++) {
      const cell = buf.cells[r][c];
      if (
        runText &&
        (cell.fg !== runFg || cell.bg !== runBg || Boolean(cell.bold) !== runBold || cell.widgetId !== runWidget)
      ) {
        flush();
      }
      if (!runText) {
        runFg = cell.fg;
        runBg = cell.bg;
        runBold = Boolean(cell.bold);
        runWidget = cell.widgetId;
      }
      runText += cell.ch;
    }
    flush();
    rowsHtml.push(`<div class="tui-row">${rowStr}</div>`);
  }
  return `<div class="tui-screen" style="background:${buf.theme.bg};color:${buf.theme.fg}" data-tui-theme="${buf.theme.id}" data-tui-fw="${buf.framework}">${rowsHtml.join('')}</div>`;
}
