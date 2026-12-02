import {
  computeInitialStateMap,
  computeWcagContrastX10,
  evaluateFullEnv,
  formatContrastRatio,
  getAllModules,
  getEffectiveNodeSize,
  getNodeById,
  getNodesByKind,
  type GraphNode,
  type LeanUISolution,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';
import { generateStandaloneHtml } from '@leanui/codegen-html';
import { generateLeanSpec } from '@leanui/codegen-lean';
import { generateReactTsx } from '@leanui/codegen-react';
import type {
  DiagramAnnotation,
  DiagramExportMode,
  DiagramInteraction,
  DiagramRenderOptions,
  DiagramSvgResult,
  DiagramTheme,
  DiagramTimelineFrame
} from './diagram-svg.js';
import {
  PALETTES,
  escXml,
  formatVal,
  getNodeAccent,
  renderDiagramSvg,
  renderMiniLiveUiSvg,
  simulateSampleTimeline,
  trunc,
  wrapSvgDocument
} from './diagram-svg.js';

export type StudioSnapshotPanelId =
  | 'explorer'
  | 'palette'
  | 'inspector'
  | 'preview'
  | 'monitor'
  | 'debug'
  | 'proofs'
  | 'lean'
  | 'html'
  | 'tsx'
  | 'console'
  | 'mcp'
  | 'export_dialog'
  | 'topbar';

export const ALL_STUDIO_SNAPSHOT_PANELS: Array<{ id: StudioSnapshotPanelId; label: string; icon: string }> = [
  { id: 'explorer', label: 'Solution Explorer', icon: '⊞' },
  { id: 'palette', label: 'Node Palette (208 Kinds)', icon: '◈' },
  { id: 'inspector', label: 'Property Inspector', icon: '⚙' },
  { id: 'preview', label: 'Live Preview', icon: '▶' },
  { id: 'monitor', label: 'State & Invariant Timeline', icon: '⏱' },
  { id: 'debug', label: 'Omnidirectional Debugger', icon: '⌖' },
  { id: 'proofs', label: 'Formal Proofs & Visualizer', icon: '✓' },
  { id: 'lean', label: 'Lean 4 Specification', icon: 'λ' },
  { id: 'html', label: 'Standalone HTML CodeGen', icon: '◇' },
  { id: 'tsx', label: 'React TSX CodeGen', icon: '⚛' },
  { id: 'console', label: 'Verification Console', icon: '▤' },
  { id: 'mcp', label: 'AI Agent, GenUI & MCP', icon: '🤖' },
  { id: 'export_dialog', label: 'Export Diagram Dialog', icon: '🖼' },
  { id: 'topbar', label: 'Studio Top Toolbar & Stage Modes', icon: '☰' }
];

const KIND_ACCENT: Record<string, string> = {
  click: '#2563eb',
  drag: '#7c3aed',
  double_click: '#0ea5e9',
  hover: '#059669',
  shortcut: '#d97706',
  callout: '#e11d48'
};

/** Renders vector interaction overlays (highlight boxes, drag paths, click rings + cursor, shortcut keycaps & numbered badges). */
export function renderInteractionsOverlaySvg(
  interactions: DiagramInteraction[] | undefined,
  width: number,
  height: number,
  theme: DiagramTheme
): string {
  if (!interactions || !interactions.length) return '';
  const pal = PALETTES[theme];
  const parts: string[] = [];

  interactions.forEach((it, idx) => {
    const color = it.color || KIND_ACCENT[it.kind] || pal.accentFocus;
    const x = it.relative ? it.x * width : it.x;
    const y = it.relative ? it.y * height : it.y;
    const toX = it.toX !== undefined ? (it.relative ? it.toX * width : it.toX) : undefined;
    const toY = it.toY !== undefined ? (it.relative ? it.toY * height : it.toY) : undefined;

    // Optional highlight target box
    if (it.box) {
      const bx = it.relative ? it.box.x * width : it.box.x;
      const by = it.relative ? it.box.y * height : it.box.y;
      const bw = it.relative ? it.box.width * width : it.box.width;
      const bh = it.relative ? it.box.height * height : it.box.height;
      parts.push(`
        <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="7"
          fill="${color}" fill-opacity="${theme === 'dark' ? '0.10' : '0.07'}"
          stroke="${color}" stroke-width="2" stroke-dasharray="6 3" />`);
    }

    // Drag gesture arrow
    if (it.kind === 'drag' && toX !== undefined && toY !== undefined) {
      const mx = (x + toX) / 2;
      const my = (y + toY) / 2 - Math.min(28, Math.hypot(toX - x, toY - y) * 0.18);
      const angle = Math.atan2(toY - my, toX - mx);
      const ah = 9;
      const a1x = toX - ah * Math.cos(angle - 0.45);
      const a1y = toY - ah * Math.sin(angle - 0.45);
      const a2x = toX - ah * Math.cos(angle + 0.45);
      const a2y = toY - ah * Math.sin(angle + 0.45);
      parts.push(`
        <g>
          <path d="M ${x.toFixed(1)} ${y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${toX.toFixed(1)} ${toY.toFixed(1)}"
            fill="none" stroke="${color}" stroke-width="2.4" stroke-dasharray="6 4" stroke-linecap="round" />
          <polygon points="${toX.toFixed(1)},${toY.toFixed(1)} ${a1x.toFixed(1)},${a1y.toFixed(1)} ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="${color}" />
          <circle cx="${toX.toFixed(1)}" cy="${toY.toFixed(1)}" r="11" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="1.3" stroke-dasharray="3 2" />
        </g>`);
    }

    // Click / Double-Click / Hover target ripple + pointer cursor
    if (it.kind === 'click' || it.kind === 'double_click' || it.kind === 'hover' || it.kind === 'drag') {
      parts.push(`
        <g>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1.4" />
          ${it.kind === 'double_click' ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="19" fill="none" stroke="${color}" stroke-width="1.1" stroke-opacity="0.6" stroke-dasharray="3 2" />` : ''}
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${color}" />
          <g transform="translate(${(x + 2).toFixed(1)}, ${(y + 2).toFixed(1)})" filter="url(#pinShadow)">
            <path d="M 0 0 L 0 13 L 3.4 9.8 L 6 15.2 L 8.2 14.1 L 5.6 8.8 L 10.2 8.8 Z"
              fill="${theme === 'dark' ? '#f8fafc' : '#0f172a'}" stroke="#ffffff" stroke-width="1.1" stroke-linejoin="round" />
          </g>
        </g>`);
    }

    // Optional keyboard shortcut keycap pill
    if (it.shortcut) {
      const kW = Math.max(38, it.shortcut.length * 6.8 + 16);
      const kx = Math.min(width - kW - 10, Math.max(10, x + 16));
      const ky = Math.max(8, y - 24);
      parts.push(`
        <g filter="url(#pinShadow)">
          <rect x="${kx.toFixed(1)}" y="${ky.toFixed(1)}" width="${kW.toFixed(1)}" height="20" rx="5"
            fill="${theme === 'dark' ? '#1e293b' : '#ffffff'}" stroke="${color}" stroke-width="1.3" />
          <text x="${(kx + kW / 2).toFixed(1)}" y="${(ky + 13.5).toFixed(1)}" text-anchor="middle"
            font-family="ui-monospace,monospace" font-size="9.5" font-weight="800" fill="${color}">${escXml(it.shortcut)}</text>
        </g>`);
    }

    // Numbered callout pin (offset slightly up-left so it never blocks the click point)
    const pinX = Math.max(15, Math.min(width - 15, it.kind === 'callout' || it.kind === 'shortcut' ? x : x - 14));
    const pinY = Math.max(15, Math.min(height - 15, it.kind === 'callout' || it.kind === 'shortcut' ? y : y - 14));
    parts.push(`
      <g filter="url(#pinShadow)" data-interaction="${idx}">
        <circle cx="${pinX.toFixed(1)}" cy="${pinY.toFixed(1)}" r="11" fill="${color}" stroke="#ffffff" stroke-width="1.8" />
        <text x="${pinX.toFixed(1)}" y="${(pinY + 3.8).toFixed(1)}" text-anchor="middle"
          font-family="Inter,system-ui,sans-serif" font-size="10.5" font-weight="800" fill="#ffffff">${escXml(it.badge)}</text>
      </g>`);
  });

  return `<g class="diagram-interactions-overlay">${parts.join('\n')}</g>`;
}

/** Converts interactions into legend annotations so every numbered gesture pin is explained clearly at the bottom. */
export function mergeInteractionAnnotations(
  annotations: DiagramAnnotation[] | undefined,
  interactions: DiagramInteraction[] | undefined
): DiagramAnnotation[] {
  const out: DiagramAnnotation[] = [...(annotations ?? [])];
  if (!interactions?.length) return out;
  const kindPrefix: Record<string, string> = {
    click: 'Click · ',
    drag: 'Drag · ',
    double_click: 'Double-Click · ',
    hover: 'Hover · ',
    shortcut: 'Shortcut · ',
    callout: ''
  };
  for (const it of interactions) {
    const kTag = it.shortcut ? `[${it.shortcut}] ` : kindPrefix[it.kind] || '';
    out.push({
      badge: it.badge,
      title: `${kTag}${it.title}`,
      description: it.description,
      color: it.color || KIND_ACCENT[it.kind] || '#2563eb'
    });
  }
  return out;
}

/** Renders the Rule 9 Studio Top IDE Toolbar strip at `(0, 0)` with width `W` and height `40`. */
function renderStudioTopbarSvg(
  graph: SpecGraph,
  W: number,
  theme: DiagramTheme,
  verificationSummary: string,
  highlight = false
): string {
  const pal = PALETTES[theme];
  const chromeBg = theme === 'dark' ? '#141b28' : '#f4f6fa';
  const btnBg = theme === 'dark' ? '#1e293b' : '#ffffff';
  const btnBorder = pal.borderStrong;
  const isOk = !verificationSummary.startsWith('✗');
  const proveBg = theme === 'dark' ? '#f8fafc' : '#0f172a';
  const proveFg = theme === 'dark' ? '#0f172a' : '#ffffff';
  const pillW = Math.min(144, Math.max(104, verificationSummary.length * 5.8 + 20));
  const showMiddle = W >= 860;
  // Right cluster: λ Prove (62) + gap(6) + Verified Pill (pillW) + gap(6) + 4 icon buttons (4*26 = 104) + padding(10)
  const rightW = 62 + 6 + pillW + 6 + 108 + 10;

  return `
  <g class="studio-topbar">
    <rect x="0" y="0" width="${W}" height="40" fill="${chromeBg}" />
    <line x1="0" y1="40" x2="${W}" y2="40" stroke="${highlight ? pal.accentFocus : pal.border}" stroke-width="${highlight ? 2 : 1}" />
    <!-- Brand & Editable Title -->
    <rect x="10" y="9" width="22" height="22" rx="5" fill="${proveBg}" />
    <text x="21" y="24" text-anchor="middle" font-family="ui-monospace,monospace" font-size="12" font-weight="800" fill="${proveFg}">λ</text>
    <text x="38" y="24" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="800" fill="${pal.textPrimary}">LeanUI</text>
    <text x="84" y="24" font-family="Inter,system-ui,sans-serif" font-size="12" fill="${pal.textMuted}">/</text>
    <rect x="94" y="9" width="112" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="102" y="23.5" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(graph.title, 14))}</text>

    <!-- Sample Picker + Universal Quick Actions -->
    <rect x="214" y="9" width="118" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="222" y="23.5" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textSecondary}">${escXml(trunc(graph.title, 14))} ▾</text>

    <rect x="338" y="9" width="56" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="366" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="600" fill="${pal.textPrimary}">+ Node</text>

    <rect x="400" y="9" width="32" height="22" rx="5" fill="${pal.bgSubtle}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="416" y="23.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="${pal.textPrimary}">⌘K</text>

    <rect x="438" y="9" width="46" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="461" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10.5" fill="${pal.textSecondary}">↶  ↷</text>

    ${
      showMiddle
        ? `
    <!-- Progressive Disclosure Menus: Layout ▾ & Export ▾ -->
    <line x1="492" y1="11" x2="492" y2="29" stroke="${pal.border}" stroke-width="1" />
    <rect x="500" y="9" width="76" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="538" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">⊞ Layout ▾</text>

    <rect x="582" y="9" width="74" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="619" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">⬇ Export ▾</text>`
        : ''
    }

    <!-- Right Controls: 1 Primary CTA (λ Prove) + Verified Pill + Icon Utilities (Docs, ?, ⚙, Theme) -->
    <g transform="translate(${W - rightW}, 0)">
      <rect x="0" y="9" width="62" height="22" rx="6" fill="${proveBg}" />
      <text x="31" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.8" font-weight="800" fill="${proveFg}">λ Prove</text>

      <rect x="68" y="9" width="${pillW}" height="22" rx="11" fill="${isOk ? pal.emeraldBg : pal.roseBg}" stroke="${isOk ? pal.emerald : pal.rose}" stroke-opacity="0.45" stroke-width="1" />
      <circle cx="79" cy="20" r="3.2" fill="${isOk ? pal.emerald : pal.rose}" />
      <text x="${79 + (pillW - 14) / 2}" y="23.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${isOk ? pal.emerald : pal.rose}">${escXml(trunc(verificationSummary.replace(/^[✓✗]\s*/, ''), 20))}</text>

      <rect x="${74 + pillW}" y="9" width="24" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      <text x="${86 + pillW}" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" fill="${pal.textPrimary}">📖</text>

      <rect x="${102 + pillW}" y="9" width="24" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      <text x="${114 + pillW}" y="23.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="${pal.textSecondary}">?</text>

      <rect x="${130 + pillW}" y="9" width="24" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      <text x="${142 + pillW}" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10.5" fill="${pal.textSecondary}">⚙</text>

      <rect x="${158 + pillW}" y="9" width="24" height="22" rx="5" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      <text x="${170 + pillW}" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10.5" fill="${pal.textPrimary}">${theme === 'dark' ? '☀' : '☾'}</text>
    </g>
  </g>`;
}

/** Renders the inner body of any of the 12 Studio dock panels at `(x, y)` with `(w, h)`. */
function renderPanelInnerSvg(
  panelId: StudioSnapshotPanelId,
  graph: SpecGraph,
  opts: DiagramRenderOptions,
  x: number,
  y: number,
  w: number,
  h: number,
  clipId: string
): string {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const rt = opts.runtimeState ?? computeInitialStateMap(graph);
  const env = evaluateFullEnv(graph, rt);
  const frames: DiagramTimelineFrame[] =
    opts.timelineFrames && opts.timelineFrames.length ? opts.timelineFrames : simulateSampleTimeline(graph, 4);
  const sln: LeanUISolution | undefined = opts.solution;
  const selNode: GraphNode | undefined =
    (opts.selectedNodeIds?.length ? getNodeById(graph.nodes, opts.selectedNodeIds[0]) : undefined) ??
    graph.nodes.find((n) => n.kind === 'state' || n.kind === 'action' || n.kind === 'style' || n.kind === 'app_preview') ??
    graph.nodes[0];

  let inner = '';

  switch (panelId) {
    case 'explorer': {
      const mods: Array<{ projectName: string; projectColor: string; module: { id: string; name: string; folder: string; kind: string; graph: SpecGraph } }> = sln
        ? getAllModules(sln).map((m) => ({
            projectName: m.project.name,
            projectColor: m.project.color || '#3b82f6',
            module: {
              id: m.module.id,
              name: m.module.name,
              folder: m.module.folder,
              kind: m.module.kind,
              graph: m.module.graph
            }
          }))
        : [
            { projectName: 'CoreViews', projectColor: '#3b82f6', module: { id: 'm1', name: graph.title, folder: 'Screens', kind: 'screen', graph } },
            { projectName: 'CoreViews', projectColor: '#3b82f6', module: { id: 'm2', name: 'ValidatedForm', folder: 'Screens', kind: 'screen', graph } },
            { projectName: 'SharedLogic', projectColor: '#8b5cf6', module: { id: 'm3', name: 'CounterVM', folder: 'ViewModels', kind: 'viewmodel', graph } },
            { projectName: 'DesignSystem', projectColor: '#ec4899', module: { id: 'm4', name: 'PrimaryButtonTpl', folder: 'Templates', kind: 'template', graph } }
          ];
      let cy = 46;
      const rows = mods.slice(0, 7).map((m, idx) => {
        const active = m.module.name === graph.title || idx === 0;
        const rowY = cy;
        cy += 34;
        return `
          <rect x="10" y="${rowY}" width="${w - 20}" height="28" rx="6" fill="${active ? (theme === 'dark' ? 'rgba(59,130,246,0.18)' : 'rgba(37,99,235,0.10)') : pal.bgSurface}" stroke="${active ? pal.accentFocus : pal.border}" stroke-width="${active ? 1.2 : 0.7}" />
          <circle cx="22" cy="${rowY + 14}" r="4" fill="${m.projectColor}" />
          <text x="32" y="${rowY + 12}" font-family="Inter,system-ui,sans-serif" font-size="10.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(m.module.name, Math.floor((w - 110) / 6.2)))}</text>
          <text x="32" y="${rowY + 23}" font-family="ui-monospace,monospace" font-size="8.5" fill="${pal.textMuted}">${escXml(trunc(`${m.projectName} / ${m.module.folder}`, Math.floor((w - 110) / 5.4)))}</text>
          <rect x="${w - 72}" y="${rowY + 6}" width="54" height="16" rx="8" fill="${m.projectColor}" fill-opacity="0.16" />
          <text x="${w - 45}" y="${rowY + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8" font-weight="700" fill="${m.projectColor}">${escXml(String(m.module.kind || 'screen').toUpperCase().slice(0, 7))}</text>`;
      });

      inner = `
        <rect x="10" y="10" width="${w - 92}" height="24" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.9" />
        <text x="18" y="25.5" font-family="Inter,system-ui,sans-serif" font-size="10" fill="${pal.textMuted}">🔍 Filter solution modules…</text>
        <rect x="${w - 76}" y="10" width="66" height="24" rx="5" fill="${pal.accentFocus}" />
        <text x="${w - 43}" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="#ffffff">+ Module</text>
        ${rows.join('\n')}
        <rect x="10" y="${h - 40}" width="${w - 20}" height="28" rx="6" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="20" y="${h - 22}" font-family="ui-monospace,monospace" font-size="9.2" fill="${pal.emerald}">✓ ${mods.length}/${mods.length} Modules Verified · Folder Sync Ready</text>`;
      break;
    }

    case 'palette': {
      const groups: Array<{ title: string; items: Array<{ label: string; color: string; hint: string }> }> = [
        {
          title: 'VIEWMODEL, LOGIC & PROOF RULES',
          items: [
            { label: 'State Field', color: '#3b82f6', hint: 'Typed reactive field' },
            { label: 'Collection (List)', color: '#0284c7', hint: 'Array / List model' },
            { label: 'Computed Prop', color: '#8b5cf6', hint: 'Pure derived formula' },
            { label: 'Action Reducer', color: '#f59e0b', hint: 'Guarded state mutation' },
            { label: 'Invariant Theorem', color: '#10b981', hint: 'Lean 4 safety proof' }
          ]
        },
        {
          title: 'LIVE PREVIEW & DESIGN SYSTEM',
          items: [
            { label: 'Live App Preview', color: '#0ea5e9', hint: 'Resizable canvas preview' },
            { label: 'Style Token (WCAG)', color: '#e11d48', hint: 'Contrast verified token' },
            { label: 'Resource Bundle', color: '#0f766e', hint: 'i18n + Theme tokens' }
          ]
        },
        {
          title: 'VIEW LAYER & DATA SOURCES',
          items: [
            { label: 'Button / Input / Slider', color: '#06b6d4', hint: 'Interactive controls' },
            { label: 'List View / Data Table', color: '#0284c7', hint: 'Bound repeating rows' },
            { label: 'Data Source / Query', color: '#f97316', hint: 'REST · Firebase · SQL' }
          ]
        }
      ];
      const segW = Math.floor((w - 24) / 4);
      const tierLabels = ['All', 'Atom', 'Comp', 'UI'];
      const tierSeg = tierLabels
        .map((lbl, idx) => {
          const sx = 12 + idx * segW;
          const act = idx === 0;
          return `
            <rect x="${sx}" y="39" width="${segW - 2}" height="18" rx="4" fill="${act ? pal.bgSurface : 'transparent'}" />
            <text x="${sx + (segW - 2) / 2}" y="51" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="${act ? 700 : 600}" fill="${act ? pal.textPrimary : pal.textMuted}">${lbl}</text>`;
        })
        .join('\n');
      let cy = 66;
      const chunks: string[] = [];
      for (const g of groups) {
        if (cy + 20 > h - 14) break;
        chunks.push(`<text x="12" y="${cy + 10}" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="800" letter-spacing="0.05em" fill="${pal.textMuted}">${escXml(g.title)}</text>`);
        cy += 18;
        for (const item of g.items) {
          if (cy + 28 > h - 10) break;
          chunks.push(`
            <rect x="10" y="${cy}" width="${w - 20}" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.9" />
            <circle cx="22" cy="${cy + 12}" r="3.8" fill="${item.color}" />
            <text x="32" y="${cy + 15.5}" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="600" fill="${pal.textPrimary}">${escXml(item.label)}</text>
            ${w >= 260 ? `<text x="${w - 18}" y="${cy + 15.5}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="${pal.textMuted}">${escXml(item.hint)}</text>` : ''}`);
          cy += 28;
        }
        cy += 4;
      }
      inner = `
        <rect x="10" y="10" width="${w - 20}" height="24" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.9" />
        <text x="18" y="25.5" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textMuted}">Search 208 nodes…</text>
        <rect x="10" y="37" width="${w - 20}" height="22" rx="6" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        ${tierSeg}
        ${chunks.join('\n')}`;
      break;
    }

    case 'inspector': {
      const node = selNode;
      const accent = node ? getNodeAccent(node) : '#3b82f6';
      const sz = node ? getEffectiveNodeSize(node) : { width: 222, height: 112 };
      const connected = node
        ? graph.edges.filter((e) => e.fromNode === node.id || e.toNode === node.id).slice(0, 4)
        : [];
      const isStyle = node?.kind === 'style';
      const contrastRatio = isStyle
        ? formatContrastRatio(computeWcagContrastX10(node.bgHex || '#0f172a', node.fgHex || '#f8fafc'))
        : null;
      const formulaLabel =
        node?.kind === 'computed' || node?.kind === 'invariant' || node?.kind === 'predicate'
          ? 'Lean 4 Expression (ƒ Visual Logic Editor)'
          : node?.kind === 'action'
            ? 'State Mutation Assignments'
            : node?.kind === 'state'
              ? 'Initial Value & Lean 4 Type'
              : 'Properties & Sizing';
      const formulaVal =
        node?.kind === 'computed' || node?.kind === 'invariant' || node?.kind === 'predicate' || node?.kind === 'action'
          ? node.expr
          : node?.kind === 'state'
            ? `${node.name} : ${node.leanType} := ${node.initValue}`
            : node?.kind === 'style'
              ? `${node.bgHex} / ${node.fgHex} · ${contrastRatio} AAA`
              : `size: ${Math.round(sz.width)} × ${Math.round(sz.height)} px`;

      const edgesSvg = connected
        .map((e, i) => {
          const fn = getNodeById(graph.nodes, e.fromNode);
          const tn = getNodeById(graph.nodes, e.toNode);
          const ey = 264 + i * 24;
          if (ey + 20 > h - 8) return '';
          return `
            <rect x="10" y="${ey}" width="${w - 20}" height="20" rx="4" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.7" />
            <text x="18" y="${ey + 13.5}" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textSecondary}">${escXml(trunc(`${fn?.name ?? '?'}.${e.fromPort} → ${tn?.name ?? '?'}.${e.toPort}`, Math.floor((w - 44) / 5.4)))}</text>
            <text x="${w - 18}" y="${ey + 13.5}" text-anchor="end" font-family="Inter,system-ui,sans-serif" font-size="10" fill="${pal.rose}">×</text>`;
        })
        .join('\n');

      inner = `
        <!-- Selected Node Header -->
        <rect x="10" y="10" width="${w - 20}" height="32" rx="6" fill="${pal.bgHeader}" stroke="${accent}" stroke-width="1.2" />
        <rect x="18" y="17" width="60" height="18" rx="4" fill="${accent}" fill-opacity="0.16" />
        <text x="48" y="29" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="800" fill="${accent}">${escXml((node?.kind || 'state').toUpperCase().slice(0, 9))}</text>
        <text x="86" y="30" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(node?.name || 'count', 18))}</text>
        <rect x="${w - 64}" y="16" width="46" height="20" rx="5" fill="${pal.roseBg}" stroke="${pal.rose}" stroke-opacity="0.4" stroke-width="0.9" />
        <text x="${w - 41}" y="29" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.rose}">Delete</text>

        <!-- Quick Controls: BP + Size + Auto-Size + Aspect Lock -->
        <rect x="10" y="50" width="44" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="32" y="64" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${pal.rose}">● BP</text>
        <rect x="60" y="50" width="96" height="22" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.9" />
        <text x="108" y="64" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textSecondary}">W:${Math.round(sz.width)} H:${Math.round(sz.height)}</text>
        <rect x="162" y="50" width="70" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1" />
        <text x="197" y="64" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.accentFocus}">Auto-Size</text>
        ${w >= 295 ? `<rect x="238" y="50" width="${Math.min(72, w - 248)}" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" /><text x="${238 + Math.min(72, w - 248) / 2}" y="64" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textSecondary}">🔒 Ratio</text>` : ''}

        <!-- Identifier Field -->
        <text x="12" y="90" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.textSecondary}">Name / Lean 4 Identifier</text>
        <rect x="10" y="96" width="${w - 20}" height="26" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="18" y="113" font-family="ui-monospace,monospace" font-size="10.5" fill="${pal.textPrimary}">${escXml(node?.name || 'count')}</text>

        <!-- Formula / Expression / Value -->
        <text x="12" y="138" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.textSecondary}">${escXml(formulaLabel)}</text>
        <rect x="${w - 86}" y="126" width="76" height="17" rx="4" fill="${pal.accentFocus}" fill-opacity="0.14" />
        <text x="${w - 48}" y="137.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="700" fill="${pal.accentFocus}">ƒ Logic UI</text>
        <rect x="10" y="146" width="${w - 20}" height="32" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="18" y="166" font-family="ui-monospace,monospace" font-size="10" fill="${pal.textCode}">${escXml(trunc(formulaVal, Math.floor((w - 36) / 6)))}</text>

        <!-- Sizing / Viewport Presets Strip -->
        <text x="12" y="196" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.textSecondary}">Sizing &amp; Live Device Presets</text>
        <rect x="10" y="203" width="56" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="38" y="217" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textPrimary}">📱 Mob</text>
        <rect x="72" y="203" width="56" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="100" y="217" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textPrimary}">📲 Tab</text>
        <rect x="134" y="203" width="60" height="22" rx="5" fill="${pal.accentFocus}" fill-opacity="0.14" stroke="${pal.accentFocus}" stroke-width="1" />
        <text x="164" y="217" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.accentFocus}">🖥 Desk</text>
        <rect x="200" y="203" width="${Math.max(58, w - 210)}" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="${200 + Math.max(58, w - 210) / 2}" y="217" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textSecondary}">Fit All</text>

        <!-- Connected Edges -->
        <text x="12" y="252" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.textSecondary}">Connected Wires (${connected.length})</text>
        ${edgesSvg || `<text x="12" y="274" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textMuted}">Drag any port dot on canvas to connect wires.</text>`}`;
      break;
    }

    case 'preview': {
      const showUrl = w >= 380;
      const barRight = w - 16;
      inner = `
        <!-- Rule 9 Browser Chrome Bar (icon-only controls; URL auto-hides in narrow docks) -->
        <rect x="10" y="10" width="${w - 20}" height="28" rx="6" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.9" />
        ${
          showUrl
            ? `
        <circle cx="22" cy="24" r="3.5" fill="#ef4444" />
        <circle cx="33" cy="24" r="3.5" fill="#f59e0b" />
        <circle cx="44" cy="24" r="3.5" fill="#10b981" />
        <rect x="56" y="15" width="${Math.max(96, w - 210)}" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
        <text x="64" y="27" font-family="ui-monospace,monospace" font-size="8.8" fill="${pal.textMuted}">leanui://${escXml(trunc(graph.title, 20))}</text>`
            : ''
        }
        <g transform="translate(${showUrl ? barRight - 134 : Math.max(16, (w - 134) / 2)}, 15)">
          <rect x="0" y="0" width="64" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
          <text x="32" y="12.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textPrimary}">🖥  ▭  📱</text>
          <rect x="69" y="0" width="19" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
          <text x="78.5" y="12.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textPrimary}">✎</text>
          <rect x="92" y="0" width="19" height="18" rx="4" fill="${pal.accentFocus}" fill-opacity="0.14" stroke="${pal.accentFocus}" stroke-width="0.9" />
          <text x="101.5" y="12.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.accentFocus}">⌖</text>
          <rect x="115" y="0" width="19" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
          <text x="124.5" y="12.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textSecondary}">↺</text>
        </g>

        <!-- Embedded Live App Preview Frame -->
        ${renderMiniLiveUiSvg(graph, rt, 12, 46, w - 24, h - 88, pal, `${clipId}_live`)}

        <!-- Connected Multi-Screen Quick Jump Footer -->
        <rect x="10" y="${h - 34}" width="${w - 20}" height="24" rx="5" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="18" y="${h - 19}" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${pal.textMuted}">LINKS:</text>
        <rect x="62" y="${h - 30}" width="84" height="16" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="104" y="${h - 19}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" fill="${pal.textPrimary}">→ TaskManager</text>
        ${
          w >= 255
            ? `<rect x="152" y="${h - 30}" width="86" height="16" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
               <text x="195" y="${h - 19}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" fill="${pal.textPrimary}">→ ValidatedForm</text>`
            : ''
        }`;
      break;
    }

    case 'monitor': {
      const curIdx = Math.max(0, frames.length - 1);
      const cur = frames[curIdx];
      const invs = cur?.invariants ?? [];
      const rows = frames.slice(0, 5).map((f, idx) => {
        const ry = 136 + idx * 36;
        if (ry + 32 > h - 8) return '';
        const isActive = idx === curIdx;
        const diffStr = f.diff?.length
          ? f.diff.map((d) => `${d.field}: ${formatVal(d.before)}→${formatVal(d.after)}`).join(', ')
          : 'initial state loaded';
        return `
          <rect x="10" y="${ry}" width="${w - 20}" height="31" rx="6" fill="${isActive ? (theme === 'dark' ? 'rgba(59,130,246,0.18)' : 'rgba(37,99,235,0.10)') : pal.bgSurface}" stroke="${isActive ? pal.accentFocus : pal.border}" stroke-width="${isActive ? 1.2 : 0.8}" />
          <text x="20" y="${ry + 13}" font-family="ui-monospace,monospace" font-size="9.5" font-weight="800" fill="${isActive ? pal.accentFocus : pal.textMuted}">#${f.step}</text>
          <text x="44" y="${ry + 13}" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(f.action, Math.floor((w - 130) / 6.2)))}</text>
          <text x="44" y="${ry + 25}" font-family="ui-monospace,monospace" font-size="8.6" fill="${pal.textSecondary}">${escXml(trunc(diffStr, Math.floor((w - 130) / 5.4)))}</text>
          <rect x="${w - 72}" y="${ry + 7}" width="54" height="17" rx="8.5" fill="${f.allInvariantsHold !== false ? pal.emeraldBg : pal.roseBg}" />
          <text x="${w - 45}" y="${ry + 18.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${f.allInvariantsHold !== false ? pal.emerald : pal.rose}">${f.allInvariantsHold !== false ? '✓ OK' : '✗ FAIL'}</text>`;
      });

      inner = `
        <!-- Rule 9 Compact Timeline Header (#step + ↺ + ⋯) -->
        <text x="12" y="23" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="800" letter-spacing="0.04em" fill="${pal.textMuted}">TIMELINE · #${curIdx}/${curIdx}</text>
        <rect x="${w - 60}" y="10" width="22" height="20" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${w - 49}" y="23" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textSecondary}">↺</text>
        <rect x="${w - 34}" y="10" width="24" height="20" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${w - 22}" y="23" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textPrimary}">⋯</text>

        <!-- Transport + Scrubber Track -->
        <rect x="10" y="36" width="96" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="58" y="50.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10.5" fill="${pal.textPrimary}">⏮ ◀ ▶ ⏭</text>
        <rect x="114" y="44" width="${Math.max(40, w - 128)}" height="6" rx="3" fill="${pal.border}" />
        <rect x="114" y="44" width="${Math.max(32, (w - 128) * 0.85)}" height="6" rx="3" fill="${pal.accentFocus}" />
        <circle cx="${114 + Math.max(32, (w - 128) * 0.85)}" cy="47" r="6" fill="${pal.accentFocus}" stroke="#ffffff" stroke-width="2" />

        <!-- Invariant Status Banner -->
        <rect x="10" y="68" width="${w - 20}" height="24" rx="5" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.4" stroke-width="0.9" />
        <text x="20" y="83.5" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${pal.emerald}">✓ ${escXml(trunc(invs.length ? invs.map((i) => `${i.name}: Holds`).join(' · ') : 'All Invariants Hold (λ)', Math.floor((w - 40) / 5.5)))}</text>

        <text x="12" y="110" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="800" fill="${pal.textMuted}">HISTORY (${frames.length})  ·  All | Changed | Violations</text>
        ${rows.join('\n')}`;
      break;
    }

    case 'debug': {
      const stateNodes = getNodesByKind(graph.nodes, 'state').slice(0, 3);
      const watchRows = stateNodes
        .map((st, idx) => {
          const wy = 148 + idx * 24;
          if (wy + 20 > h - 10) return '';
          return `
            <rect x="10" y="${wy}" width="${w - 20}" height="20" rx="4" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.7" />
            <text x="18" y="${wy + 13.5}" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${pal.accentFocus}">${escXml(st.name)}</text>
            <text x="${w - 18}" y="${wy + 13.5}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9.2" fill="${pal.emerald}">= ${escXml(formatVal(env[st.name]))}</text>`;
        })
        .join('\n');

      inner = `
        <!-- Debugger Toolbar -->
        <rect x="10" y="10" width="68" height="24" rx="5" fill="${pal.accentFocus}" />
        <text x="44" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="#ffffff">▶ Resume</text>
        <rect x="84" y="10" width="58" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="113" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">⤵ Step</text>
        <rect x="148" y="10" width="60" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="178" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" fill="${pal.textSecondary}">↺ Reset</text>
        <rect x="214" y="10" width="${Math.max(96, w - 224)}" height="24" rx="5" fill="${pal.roseBg}" stroke="${pal.rose}" stroke-opacity="0.45" stroke-width="0.9" />
        <text x="${214 + Math.max(96, w - 224) / 2}" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="700" fill="${pal.rose}">● Break on Violation</text>

        <!-- Active Paused Frame -->
        <rect x="10" y="44" width="${w - 20}" height="44" rx="6" fill="${pal.amberBg}" stroke="${pal.amber}" stroke-opacity="0.55" stroke-width="1.1" />
        <text x="20" y="61" font-family="ui-monospace,monospace" font-size="9.5" font-weight="800" fill="${pal.amber}">⏸ PAUSED AT STEP #2 · Action Reducer</text>
        <text x="20" y="77" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textPrimary}">Execution Path: Button (#1) → Action (#2) → State (#3) → Invariant (#4)</text>

        <!-- Breakpoints -->
        <text x="12" y="105" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="800" fill="${pal.textMuted}">BREAKPOINTS (1 ACTIVE)</text>
        <rect x="10" y="111" width="${w - 20}" height="22" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
        <circle cx="22" cy="122" r="4" fill="${pal.rose}" />
        <text x="32" y="125.5" font-family="ui-monospace,monospace" font-size="9.2" fill="${pal.textPrimary}">${escXml(selNode?.name || 'Increment')}  ·  when: true</text>

        <!-- Watch Expressions -->
        <text x="12" y="143" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="800" fill="${pal.textMuted}">LIVE WATCH EXPRESSIONS &amp; STATE</text>
        ${watchRows}`;
      break;
    }

    case 'proofs': {
      const invs = getNodesByKind(graph.nodes, 'invariant');
      const actions = getNodesByKind(graph.nodes, 'action');
      const obligations: Array<{ name: string; kind: string; status: string }> = [
        { name: 'init_preserves_inv', kind: 'Init Safety', status: 'QED (omega)' },
        ...actions.slice(0, 3).map((a) => ({ name: `${a.name}_preserves_inv`, kind: 'Inductive Step', status: 'QED (omega)' })),
        ...invs.slice(0, 2).map((inv) => ({ name: `thm_${inv.name}`, kind: 'Invariant', status: 'QED (simp)' }))
      ];
      const modeTabs = ['Matrix', 'Dep Graph', 'Tactic Tree', 'Counterex', 'AST'];
      const tabW = Math.floor((w - 28) / modeTabs.length);
      const tabSvg = modeTabs
        .map((t, i) => {
          const active = i === 0;
          return `
            <rect x="${10 + i * (tabW + 2)}" y="10" width="${tabW}" height="22" rx="5" fill="${active ? pal.accentFocus : pal.bgSurface}" stroke="${active ? pal.accentFocus : pal.borderStrong}" stroke-width="0.9" />
            <text x="${10 + i * (tabW + 2) + tabW / 2}" y="24.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="${active ? 700 : 500}" fill="${active ? '#ffffff' : pal.textSecondary}">${t}</text>`;
        })
        .join('\n');

      const obRows = obligations
        .slice(0, 5)
        .map((ob, i) => {
          const ry = 82 + i * 32;
          if (ry + 28 > h - 8) return '';
          return `
            <rect x="10" y="${ry}" width="${w - 20}" height="27" rx="5" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
            <circle cx="22" cy="${ry + 13.5}" r="4" fill="${pal.emerald}" />
            <text x="32" y="${ry + 17}" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(ob.name, 26))}</text>
            <text x="${w - 94}" y="${ry + 17}" text-anchor="end" font-family="Inter,system-ui,sans-serif" font-size="8.6" fill="${pal.textMuted}">${ob.kind}</text>
            <rect x="${w - 86}" y="${ry + 5}" width="68" height="17" rx="8.5" fill="${pal.emeraldBg}" />
            <text x="${w - 52}" y="${ry + 16.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.2" font-weight="700" fill="${pal.emerald}">✓ ${ob.status}</text>`;
        })
        .join('\n');

      inner = `
        ${tabSvg}
        <rect x="10" y="40" width="${w - 20}" height="32" rx="6" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.45" stroke-width="1" />
        <text x="20" y="59.5" font-family="Inter,system-ui,sans-serif" font-size="10.5" font-weight="800" fill="${pal.emerald}">✓ ${obligations.length}/${obligations.length} Formal Lean 4 Theorems Proved · 0 sorry</text>
        ${obRows}`;
      break;
    }

    case 'lean':
    case 'html':
    case 'tsx': {
      const rawCode =
        panelId === 'lean'
          ? generateLeanSpec(graph)
          : panelId === 'html'
            ? generateStandaloneHtml(graph)
            : generateReactTsx(graph);
      const badgeText = panelId === 'lean' ? 'Lean 4 (.lean)' : panelId === 'html' ? 'HTML5 (.html)' : 'React (.tsx)';
      const badgeCol = panelId === 'lean' ? '#10b981' : panelId === 'html' ? '#06b6d4' : '#f59e0b';
      const lines = rawCode.split('\n').slice(0, Math.max(8, Math.floor((h - 56) / 16)));
      const maxCols = Math.max(28, Math.floor((w - 54) / 5.7));
      const codeRows = lines
        .map((ln, idx) => {
          const ly = 56 + idx * 16;
          const isKw = /^\s*(theorem|def|structure|inductive|import|export|function|const|<)/.test(ln);
          return `
            <text x="16" y="${ly}" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textMuted}">${String(idx + 1).padStart(2, ' ')}</text>
            <text x="38" y="${ly}" font-family="ui-monospace,monospace" font-size="9.2" fill="${isKw ? pal.accentFocus : pal.textCode}">${escXml(trunc(ln, maxCols))}</text>`;
        })
        .join('\n');
      inner = `
        <rect x="10" y="10" width="${w - 20}" height="26" rx="5" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.9" />
        <rect x="16" y="14" width="88" height="18" rx="4" fill="${badgeCol}" fill-opacity="0.16" />
        <text x="60" y="26" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.8" font-weight="700" fill="${badgeCol}">${badgeText}</text>
        <rect x="${w - 122}" y="14" width="46" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${w - 99}" y="26" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" fill="${pal.textPrimary}">Copy</text>
        <rect x="${w - 70}" y="14" width="54" height="18" rx="4" fill="${pal.accentFocus}" />
        <text x="${w - 43}" y="26" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="700" fill="#ffffff">Download</text>
        <rect x="10" y="42" width="${w - 20}" height="${h - 52}" rx="6" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.8" />
        ${codeRows}`;
      break;
    }

    case 'console': {
      const invCount = getNodesByKind(graph.nodes, 'invariant').length;
      const stCount = getNodesByKind(graph.nodes, 'state').length + getNodesByKind(graph.nodes, 'collection').length;
      const actCount = getNodesByKind(graph.nodes, 'action').length;
      inner = `
        <rect x="10" y="10" width="136" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="18" y="25.5" font-family="Inter,system-ui,sans-serif" font-size="9.2" fill="${pal.textPrimary}">WASM (Browser) ▾</text>
        <rect x="152" y="10" width="110" height="24" rx="5" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.45" stroke-width="0.9" />
        <text x="207" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="700" fill="${pal.emerald}">✓ Verify Solution</text>
        <text x="${w - 14}" y="25.5" text-anchor="end" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="${pal.emerald}">✓ 0 errors · 0 warnings</text>

        <rect x="10" y="44" width="${w - 20}" height="28" rx="5" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.35" stroke-width="0.9" />
        <text x="20" y="62" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="${pal.emerald}">✓ [OK] Lean 4 typecheck passed · ${stCount} State, ${actCount} Actions, ${invCount} Invariants proved</text>

        <rect x="10" y="78" width="${w - 20}" height="26" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="20" y="95" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textSecondary}">✓ [WCAG] Contrast tokens &amp; ARIA labels verified across all view nodes</text>

        ${
          h >= 145
            ? `<rect x="10" y="110" width="${w - 20}" height="26" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.8" />
               <text x="20" y="127" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textSecondary}">ℹ Click any diagnostic row to pan &amp; select the exact offending node &amp; port</text>`
            : ''
        }`;
      break;
    }

    case 'mcp': {
      inner = `
        <!-- Provider & Policy Bar -->
        <rect x="10" y="10" width="132" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="18" y="25.5" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">🤖 Built-In / ACP v2 ▾</text>
        <rect x="148" y="10" width="76" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="186" y="25.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textSecondary}">Ask · Full</text>
        <rect x="${w - 86}" y="10" width="76" height="24" rx="5" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.4" stroke-width="0.9" />
        <text x="${w - 48}" y="25.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700" fill="${pal.emerald}">54 MCP Tools</text>

        <!-- Chat Bubble + Interactive GenUI Card -->
        <rect x="10" y="42" width="${w - 20}" height="32" rx="6" fill="${pal.accentFocus}" fill-opacity="0.10" stroke="${pal.accentFocus}" stroke-opacity="0.35" stroke-width="0.9" />
        <text x="18" y="56" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${pal.accentFocus}">YOU · /verify @${escXml(trunc(graph.title, 16))}</text>
        <text x="18" y="68" font-family="Inter,system-ui,sans-serif" font-size="9.2" fill="${pal.textPrimary}">Add a bounded safety invariant and verify with Lean 4</text>

        <!-- Embedded GenUI Proof & Preview Card -->
        <rect x="10" y="82" width="${w - 20}" height="${Math.max(100, h - 142)}" rx="8" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" />
        <rect x="10" y="82" width="${w - 20}" height="24" rx="8" fill="${pal.bgHeader}" />
        <text x="20" y="97.5" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.textPrimary}">✨ GenUI Card · Proof Matrix &amp; Action Plan</text>
        <rect x="20" y="114" width="${w - 40}" height="22" rx="5" fill="${pal.emeraldBg}" />
        <text x="28" y="128.5" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${pal.emerald}">✓ build_proof_suite() → All theorems proved (0 sorry)</text>
        <rect x="20" y="142" width="84" height="22" rx="5" fill="${pal.accentFocus}" />
        <text x="62" y="156.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="#ffffff">Apply to Graph</text>
        <rect x="110" y="142" width="76" height="22" rx="5" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="148" y="156.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textPrimary}">Inspect Diff</text>

        <!-- Composer Bar -->
        <rect x="10" y="${h - 46}" width="${w - 76}" height="34" rx="7" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="20" y="${h - 25}" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textMuted}">Type /command or @module to build &amp; verify…</text>
        <rect x="${w - 60}" y="${h - 46}" width="50" height="34" rx="7" fill="${pal.accentFocus}" />
        <text x="${w - 35}" y="${h - 25}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="#ffffff">Send</text>`;
      break;
    }

    case 'export_dialog': {
      const mini = renderDiagramSvg(graph, {
        ...opts,
        mode: 'graph',
        showTitle: false,
        annotations: [],
        interactions: [],
        padding: 20
      });
      const prevW = w - 260;
      const prevH = h - 76;
      const sc = Math.min((prevW - 16) / mini.width, (prevH - 16) / mini.height, 0.72);
      const tx = 248 + (prevW - mini.width * sc) / 2;
      const ty = 22 + (prevH - mini.height * sc) / 2;
      const innerSvg = mini.svg
        .replace(/^<\?xml[^>]*>\s*/i, '')
        .replace(/^<svg[^>]*>/i, '')
        .replace(/<\/svg>\s*$/i, '');

      inner = `
        <!-- Left Controls Column -->
        <rect x="10" y="10" width="224" height="${h - 60}" rx="8" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="1" />
        <text x="22" y="30" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="800" fill="${pal.textMuted}">1. FORMAT</text>
        <rect x="22" y="37" width="62" height="22" rx="5" fill="${pal.accentFocus}" />
        <text x="53" y="51.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="#ffffff">SVG</text>
        <rect x="89" y="37" width="62" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="120" y="51.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textPrimary}">PNG</text>
        <rect x="156" y="37" width="64" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="188" y="51.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textPrimary}">PDF</text>

        <text x="22" y="80" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="800" fill="${pal.textMuted}">2. CAPTURE TARGET / MODE</text>
        <rect x="22" y="87" width="198" height="24" rx="5" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1" />
        <text x="30" y="102.5" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="600" fill="${pal.textPrimary}">Entire Studio App / Panel / Stage ▾</text>

        <text x="22" y="132" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="800" fill="${pal.textMuted}">3. STATE SNAPSHOT</text>
        <rect x="22" y="139" width="62" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="53" y="153.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textPrimary}">Clean</text>
        <rect x="89" y="139" width="62" height="22" rx="5" fill="${pal.accentFocus}" fill-opacity="0.16" stroke="${pal.accentFocus}" stroke-width="1" />
        <text x="120" y="153.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.accentFocus}">Current</text>
        <rect x="156" y="139" width="64" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="188" y="153.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textPrimary}">Timeline</text>

        <text x="22" y="182" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="800" fill="${pal.textMuted}">4. OVERLAYS &amp; THEME</text>
        <text x="24" y="200" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textPrimary}">☑ Auto-Generate Help Annotations</text>
        <text x="24" y="218" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textPrimary}">☑ Show Live Runtime Values &amp; #Steps</text>
        <text x="24" y="236" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textPrimary}">☑ Dot Grid · Theme: Light / Dark</text>

        <!-- Right Live Vector Preview -->
        <rect x="244" y="10" width="${prevW}" height="${prevH}" rx="8" fill="${pal.bgCanvas}" stroke="${pal.borderStrong}" stroke-width="1" />
        <g clip-path="url(#${clipId}_prev)">
          <g transform="translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${sc.toFixed(3)})">${innerSvg}</g>
        </g>

        <!-- Footer Action Buttons -->
        <rect x="244" y="${h - 42}" width="110" height="28" rx="6" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="299" y="${h - 24}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="600" fill="${pal.textPrimary}">Copy SVG</text>
        <rect x="${w - 156}" y="${h - 42}" width="146" height="28" rx="6" fill="${pal.accentFocus}" />
        <text x="${w - 83}" y="${h - 24}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="#ffffff">⬇ Download Diagram</text>`;
      break;
    }

    case 'topbar': {
      const stagePills = [
        { lbl: '◈ Graph', w: 64, active: true },
        { lbl: '◫ Split', w: 58, active: false },
        { lbl: '🎨 Design', w: 68, active: false },
        { lbl: 'Views ▾', w: 62, active: false }
      ];
      let px = w - 24 - stagePills.reduce((acc, p) => acc + p.w + 4, 0) - 6;
      const pillsSvg = stagePills
        .map((p) => {
          const x0 = px;
          px += p.w + 4;
          return `
            <rect x="${x0}" y="6" width="${p.w}" height="22" rx="5" fill="${p.active ? pal.accentFocus : pal.bgSurface}" stroke="${p.active ? pal.accentFocus : pal.border}" stroke-width="0.9" />
            <text x="${x0 + p.w / 2}" y="20.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="${p.active ? 700 : 600}" fill="${p.active ? '#ffffff' : pal.textSecondary}">${p.lbl}</text>`;
        })
        .join('\n');
      inner = `
        <g transform="translate(0, 14)">
          ${renderStudioTopbarSvg(graph, w, theme, opts.verificationSummary ?? '✓ Verified (0 err)', true)}
        </g>
        <!-- Rule 9 Stage Mode Switcher Strip (3 Primary Modes + Views ▾ Menu) -->
        <g transform="translate(12, 72)">
          <rect x="0" y="0" width="${w - 24}" height="34" rx="7" fill="${pal.bgHeader}" stroke="${pal.borderStrong}" stroke-width="1" />
          <text x="14" y="21" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textPrimary}">● ${escXml(graph.title)}  ·  ValidatedForm  ·  TaskManager</text>
          ${pillsSvg}
        </g>`;
      break;
    }
  }

  return `
  <g transform="translate(${x}, ${y})">
    <defs>
      <clipPath id="${clipId}"><rect x="0" y="0" width="${w}" height="${h}" rx="6" /></clipPath>
      ${panelId === 'export_dialog' ? `<clipPath id="${clipId}_prev"><rect x="244" y="10" width="${w - 260}" height="${h - 76}" rx="8" /></clipPath>` : ''}
    </defs>
    <rect x="0" y="0" width="${w}" height="${h}" rx="6" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="1" />
    <g clip-path="url(#${clipId})">${inner}</g>
  </g>`;
}

/** Renders a focused, high-detail snapshot of a single selected LeanUI Studio panel (`mode === 'panel'`). */
export function renderStudioPanelSvg(graph: SpecGraph, opts: DiagramRenderOptions = {}): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const panelId: StudioSnapshotPanelId = opts.panelId ?? 'inspector';
  const meta = ALL_STUDIO_SNAPSHOT_PANELS.find((p) => p.id === panelId) ?? ALL_STUDIO_SNAPSHOT_PANELS[2];

  const W = panelId === 'topbar' ? 1040 : panelId === 'export_dialog' ? 860 : panelId === 'console' ? 820 : 780;
  const H = panelId === 'topbar' ? 132 : panelId === 'console' ? 210 : panelId === 'export_dialog' ? 370 : 390;

  const pad = 18;
  const panelW = W - pad * 2;
  const panelH = H - pad * 2 - 28;

  const panelFrame = `
  <g filter="url(#nodeShadow)">
    <!-- Rule 9 Dock Panel Tab Header (clean tab + single ⋯ menu) -->
    <rect x="${pad}" y="${pad}" width="${panelW}" height="28" rx="7" fill="${pal.bgHeader}" stroke="${pal.borderStrong}" stroke-width="1" />
    <rect x="${pad + 6}" y="${pad + 4}" width="192" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1" />
    <text x="${pad + 16}" y="${pad + 18.5}" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textPrimary}">${escXml(`${meta.icon} ${meta.label}`)}</text>
    <rect x="${pad + panelW - 30}" y="${pad + 5}" width="22" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
    <text x="${pad + panelW - 19}" y="${pad + 17.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(panelId, graph, opts, pad, pad + 26, panelW, panelH, `pnl_${panelId}`)}
  </g>`;

  const interactionsSvg = renderInteractionsOverlaySvg(opts.interactions, W, H, theme);
  const mergedAnns = mergeInteractionAnnotations(opts.annotations, opts.interactions);

  const doc = wrapSvgDocument({
    width: W,
    height: H,
    theme,
    background: opts.background ?? 'solid',
    title: opts.title ?? `${meta.icon} ${meta.label} — Panel Snapshot`,
    subtitle: opts.subtitle ?? `${graph.title} · Interactive Panel Guide & Controls`,
    verificationSummary: opts.verificationSummary ?? '✓ Lean 4 Verified',
    showTitle: opts.showTitle !== false,
    bodySvg: `${panelFrame}\n${interactionsSvg}`,
    annotations: mergedAnns
  });
  return {
    ...doc,
    mode: 'panel',
    stateCapture: opts.stateCapture ?? 'current',
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length
  };
}

/** Renders a full-IDE **Entire Studio App** snapshot (`mode === 'studio_app'`) with live embedded stage + all 4 dock zones! */
export function renderStudioAppSvg(graph: SpecGraph, opts: DiagramRenderOptions = {}): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const stageMode = opts.studioStageMode ?? 'graph';
  const leftPanel = opts.activeLeftPanel ?? 'palette';
  const rightPanel = opts.activeRightPanel ?? 'preview';
  const bottomPanel = opts.activeBottomPanel ?? 'console';
  const hl = opts.highlightZone;

  const W = 1280;
  const H = 740;
  const topH = 40;
  // Rule 9 Spatial Budget: compact matte docks give the Center Work Area maximum breathing room
  const leftW = 236;
  const rightW = 290;
  const bottomH = 142;
  const centerX = leftW;
  const centerW = W - leftW - rightW;
  const stageTopH = 30;
  const stageCanvasH = H - topH - bottomH - stageTopH;
  const toolboxBg = theme === 'dark' ? '#121824' : '#eef2f8';
  const inspectorBg = theme === 'dark' ? '#141b28' : '#f3f6fa';

  // Render REAL stage SVG embedded inside the center stage!
  const embedded = renderDiagramSvg(graph, {
    ...opts,
    mode: stageMode,
    showTitle: false,
    annotations: [],
    interactions: [],
    padding: 28
  });
  const innerStageSvg = embedded.svg
    .replace(/^<\?xml[^>]*>\s*/i, '')
    .replace(/^<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '');
  const sc = Math.min((centerW - 20) / embedded.width, (stageCanvasH - 36) / embedded.height, 0.85);
  const stageOffX = centerX + (centerW - embedded.width * sc) / 2;
  const stageOffY = topH + stageTopH + (stageCanvasH - 26 - embedded.height * sc) / 2;

  const leftTabs: Array<{ id: 'explorer' | 'palette' | 'inspector'; lbl: string }> = [
    { id: 'palette', lbl: '◈ Palette' },
    { id: 'explorer', lbl: '⊞ Solution' },
    { id: 'inspector', lbl: '⚙ Inspect' }
  ];
  const rightTabs: Array<{ id: 'preview' | 'mcp' | 'monitor' | 'proofs' | 'lean'; lbl: string }> = [
    { id: 'preview', lbl: '▶ Preview' },
    { id: 'mcp', lbl: '🤖 Agent' },
    { id: 'monitor', lbl: '⏱ Time' },
    { id: 'proofs', lbl: '✓ Proof' }
  ];
  const stagePrimaryModes: Array<{ id: string; lbl: string; w: number; active: boolean }> = [
    { id: 'graph', lbl: '◈ Graph', w: 62, active: stageMode === 'graph' },
    { id: 'split', lbl: '◫ Split', w: 54, active: false },
    { id: 'design', lbl: '🎨 Design', w: 66, active: false },
    {
      id: 'views',
      lbl: stageMode === 'graph' ? 'Views ▾' : `${stageMode.slice(0, 6)} ▾`,
      w: 62,
      active: stageMode !== 'graph'
    }
  ];

  const zoneRing = (zx: number, zy: number, zw: number, zh: number) =>
    `<rect x="${zx + 1.5}" y="${zy + 1.5}" width="${zw - 3}" height="${zh - 3}" rx="4" fill="none" stroke="${pal.accentFocus}" stroke-width="2.5" stroke-dasharray="6 3" />`;

  let stagePillX = centerX + centerW - stagePrimaryModes.reduce((acc, m) => acc + m.w + 4, 0) - 6;
  const stagePillsHtml = stagePrimaryModes
    .map((m) => {
      const mx = stagePillX;
      stagePillX += m.w + 4;
      return `
        <rect x="${mx}" y="${topH + 5}" width="${m.w}" height="20" rx="5" fill="${m.active ? pal.accentFocus : pal.bgSurface}" stroke="${m.active ? pal.accentFocus : pal.border}" stroke-width="0.8" />
        <text x="${mx + m.w / 2}" y="${topH + 18}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="${m.active ? 700 : 600}" fill="${m.active ? '#ffffff' : pal.textSecondary}">${m.lbl}</text>`;
    })
    .join('\n');

  const body = `
  <defs>
    <clipPath id="studioCenterClip">
      <rect x="${centerX}" y="${topH + stageTopH}" width="${centerW}" height="${stageCanvasH}" />
    </clipPath>
  </defs>

  <!-- 1. TOP IDE TOOLBAR (Rule 9 Matte Chrome) -->
  ${renderStudioTopbarSvg(graph, W, theme, opts.verificationSummary ?? '✓ Verified (0 err)', hl === 'topbar')}

  <!-- 2. LEFT DOCK (Rule 9 Matte Toolbox Surface + Clean Tabs + Single ⋯ Menu) -->
  <g class="studio-left-dock">
    <rect x="0" y="${topH}" width="${leftW}" height="${H - topH}" fill="${toolboxBg}" />
    <line x1="${leftW}" y1="${topH}" x2="${leftW}" y2="${H}" stroke="${pal.borderStrong}" stroke-width="1" />
    ${leftTabs
      .map((t, i) => {
        const tx = 6 + i * 67;
        const active = t.id === leftPanel;
        return `
          <rect x="${tx}" y="${topH + 4}" width="65" height="22" rx="4" fill="${active ? pal.bgSurface : 'transparent'}" stroke="${active ? pal.borderStrong : 'none'}" stroke-width="0.8" />
          <text x="${tx + 32.5}" y="${topH + 18.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="${active ? 700 : 500}" fill="${active ? pal.textPrimary : pal.textMuted}">${t.lbl}</text>`;
      })
      .join('\n')}
    <rect x="${leftW - 24}" y="${topH + 6}" width="18" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
    <text x="${leftW - 15}" y="${topH + 18}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(leftPanel, graph, opts, 6, topH + 28, leftW - 12, 312, 'app_left_top')}
    <text x="12" y="${topH + 356}" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="800" fill="${pal.textMuted}">⚙ INSPECTOR</text>
    ${renderPanelInnerSvg('inspector', graph, opts, 6, topH + 362, leftW - 12, H - topH - 368, 'app_left_bot')}
    ${hl === 'left' ? zoneRing(0, topH, leftW, H - topH) : ''}
  </g>

  <!-- 3. CENTER DOCUMENT STAGE (Primary Work Area + Clean 3-Mode Stage Bar + Compact Bottom HUD) -->
  <g class="studio-center-stage">
    <rect x="${centerX}" y="${topH}" width="${centerW}" height="${stageTopH}" fill="${inspectorBg}" />
    <line x1="${centerX}" y1="${topH + stageTopH}" x2="${centerX + centerW}" y2="${topH + stageTopH}" stroke="${pal.border}" stroke-width="1" />
    <rect x="${centerX + 8}" y="${topH + 4}" width="136" height="22" rx="5" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1" />
    <text x="${centerX + 18}" y="${topH + 18.5}" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.textPrimary}">● ${escXml(trunc(graph.title, 17))}</text>
    ${stagePillsHtml}

    <!-- Live Stage Background & Embedded Vector Diagram -->
    <rect x="${centerX}" y="${topH + stageTopH}" width="${centerW}" height="${stageCanvasH}" fill="${pal.bgCanvas}" />
    <rect x="${centerX}" y="${topH + stageTopH}" width="${centerW}" height="${stageCanvasH}" fill="url(#leanuiDotGrid)" />
    <g clip-path="url(#studioCenterClip)">
      <g transform="translate(${stageOffX.toFixed(1)}, ${stageOffY.toFixed(1)}) scale(${sc.toFixed(3)})">
        ${innerStageSvg}
      </g>
    </g>

    <!-- Rule 9 Compact Floating Bottom Canvas HUD (Universal Icon Controls + ⋯ Options Menu) -->
    <rect x="${centerX + centerW / 2 - 124}" y="${topH + stageTopH + stageCanvasH - 34}" width="248" height="26" rx="13" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" filter="url(#nodeShadow)" />
    <text x="${centerX + centerW / 2}" y="${topH + stageTopH + stageCanvasH - 17.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">✋   ↖   ⊞   |   −  100%  +  Fit   |   ⋯</text>
    ${hl === 'center' ? zoneRing(centerX, topH, centerW, stageTopH + stageCanvasH) : ''}
  </g>

  <!-- 4. BOTTOM DOCK (Recessed Console & Debugger + Single ⋯ Menu) -->
  <g class="studio-bottom-dock">
    <rect x="${centerX}" y="${H - bottomH}" width="${centerW}" height="${bottomH}" fill="${inspectorBg}" />
    <line x1="${centerX}" y1="${H - bottomH}" x2="${centerX + centerW}" y2="${H - bottomH}" stroke="${pal.borderStrong}" stroke-width="1" />
    <rect x="${centerX + 8}" y="${H - bottomH + 4}" width="76" height="20" rx="4" fill="${bottomPanel === 'console' ? pal.bgSurface : 'transparent'}" stroke="${bottomPanel === 'console' ? pal.borderStrong : 'none'}" stroke-width="0.8" />
    <text x="${centerX + 46}" y="${H - bottomH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="${bottomPanel === 'console' ? 700 : 500}" fill="${bottomPanel === 'console' ? pal.textPrimary : pal.textMuted}">▤ Console</text>
    <rect x="${centerX + 90}" y="${H - bottomH + 4}" width="72" height="20" rx="4" fill="${bottomPanel === 'debug' ? pal.bgSurface : 'transparent'}" stroke="${bottomPanel === 'debug' ? pal.borderStrong : 'none'}" stroke-width="0.8" />
    <text x="${centerX + 126}" y="${H - bottomH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="${bottomPanel === 'debug' ? 700 : 500}" fill="${bottomPanel === 'debug' ? pal.textPrimary : pal.textMuted}">⌖ Debug</text>
    <rect x="${centerX + centerW - 26}" y="${H - bottomH + 5}" width="18" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
    <text x="${centerX + centerW - 17}" y="${H - bottomH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(bottomPanel, graph, opts, centerX + 6, H - bottomH + 26, centerW - 12, bottomH - 32, 'app_bottom')}
    ${hl === 'bottom' ? zoneRing(centerX, H - bottomH, centerW, bottomH) : ''}
  </g>

  <!-- 5. RIGHT DOCK (Rule 9 Matte Inspector/Preview Surface + Readable Tabs + Single ⋯ Menu) -->
  <g class="studio-right-dock">
    <rect x="${W - rightW}" y="${topH}" width="${rightW}" height="${H - topH}" fill="${inspectorBg}" />
    <line x1="${W - rightW}" y1="${topH}" x2="${W - rightW}" y2="${H}" stroke="${pal.borderStrong}" stroke-width="1" />
    ${rightTabs
      .map((t, i) => {
        const tx = W - rightW + 6 + i * 64;
        const active = t.id === rightPanel;
        return `
          <rect x="${tx}" y="${topH + 4}" width="62" height="22" rx="4" fill="${active ? pal.bgSurface : 'transparent'}" stroke="${active ? pal.borderStrong : 'none'}" stroke-width="0.8" />
          <text x="${tx + 31}" y="${topH + 18.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="${active ? 700 : 500}" fill="${active ? pal.textPrimary : pal.textMuted}">${t.lbl}</text>`;
      })
      .join('\n')}
    <rect x="${W - 24}" y="${topH + 6}" width="18" height="18" rx="4" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
    <text x="${W - 15}" y="${topH + 18}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(rightPanel, graph, opts, W - rightW + 6, topH + 28, rightW - 12, 344, 'app_right_top')}
    <text x="${W - rightW + 12}" y="${topH + 388}" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="800" fill="${pal.textMuted}">⏱ TIMELINE</text>
    ${renderPanelInnerSvg('monitor', graph, opts, W - rightW + 6, topH + 394, rightW - 12, H - topH - 400, 'app_right_bot')}
    ${hl === 'right' ? zoneRing(W - rightW, topH, rightW, H - topH) : ''}
  </g>

  ${renderInteractionsOverlaySvg(opts.interactions, W, H, theme)}`;

  const mergedAnns = mergeInteractionAnnotations(opts.annotations, opts.interactions);
  const doc = wrapSvgDocument({
    width: W,
    height: H,
    theme,
    background: 'solid',
    title: opts.title ?? `LeanUI Studio — Full Workspace (${graph.title})`,
    subtitle: opts.subtitle ?? `Active Stage: ${stageMode.toUpperCase()} · Left: ${leftPanel} · Right: ${rightPanel} + Timeline · Bottom: ${bottomPanel}`,
    verificationSummary: opts.verificationSummary ?? '✓ Lean 4 Verified (0 err)',
    showTitle: opts.showTitle !== false,
    bodySvg: body,
    annotations: mergedAnns
  });
  return {
    ...doc,
    mode: 'studio_app',
    stateCapture: opts.stateCapture ?? 'current',
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length
  };
}
