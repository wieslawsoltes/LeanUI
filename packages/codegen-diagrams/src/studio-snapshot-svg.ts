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
  | 'scm'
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
  { id: 'scm', label: 'Source Control & Git', icon: '⎇' },
  { id: 'preview', label: 'Live Preview', icon: '▶' },
  { id: 'monitor', label: 'State & Invariant Timeline', icon: '◷' },
  { id: 'debug', label: 'Omnidirectional Debugger', icon: '⌖' },
  { id: 'proofs', label: 'Formal Proofs & Visualizer', icon: '✓' },
  { id: 'lean', label: 'Lean 4 Specification', icon: 'λ' },
  { id: 'html', label: 'Standalone HTML CodeGen', icon: '◇' },
  { id: 'tsx', label: 'React TSX CodeGen', icon: '⚛' },
  { id: 'console', label: 'Verification Console', icon: '▤' },
  { id: 'mcp', label: 'AI Agent, GenUI & MCP (67)', icon: '✦' },
  { id: 'export_dialog', label: 'Export Diagram Dialog', icon: '⬇' },
  { id: 'topbar', label: 'Studio Top Toolbar & Stage Modes', icon: '☰' }
];

const KIND_ACCENT: Record<string, string> = {
  click: '#25589c',
  drag: '#475569',
  double_click: '#0f766e',
  hover: '#1f7a4c',
  shortcut: '#a16207',
  callout: '#b4232c'
};

/** Crisp 16x16 industrial stroke vector glyph renderer (matching apps/studio/src/ui/icons.ts — zero raw emojis). */
function svgGlyph(kind: string, x: number, y: number, size: number, color: string): string {
  const s = (size / 16).toFixed(3);
  const paths: Record<string, string> = {
    state: '<rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/><path d="M2.5 7h11M6.5 7v5.5"/>',
    collection: '<path d="M3 4.5h10M3 8h10M3 11.5h10"/><circle cx="5" cy="4.5" r="0.8" fill="currentColor"/><circle cx="5" cy="8" r="0.8" fill="currentColor"/>',
    computed: '<path d="M4 12.5 6.8 3.5h3.5M4.8 7.5h4.5M10 9.5l3 3M13 9.5l-3 3"/>',
    action: '<path d="M9 2 3.5 9h4.5l-1 5 5.5-7H8l1-5z"/>',
    invariant: '<path d="M8 2.2 13 4.2v3.6c0 3-2.1 5.1-5 6-2.9-.9-5-3-5-6V4.2L8 2.2z"/><path d="M5.7 8.1l1.6 1.6 3-3.2"/>',
    preview: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M6.8 6.2 10.4 8l-3.6 1.8V6.2z"/>',
    style: '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v11M8 8h5.5"/>',
    resource: '<circle cx="8" cy="8" r="5.5"/><path d="M2.8 8h10.4M8 2.5c1.8 1.8 1.8 9.2 0 11M8 2.5c-1.8 1.8-1.8 9.2 0 11"/>',
    control: '<rect x="2.5" y="4.5" width="11" height="7" rx="2"/><path d="M5.5 8h5"/>',
    table: '<rect x="2.5" y="3" width="11" height="10" rx="1.2"/><path d="M2.5 6.5h11M2.5 9.8h11M6.5 6.5v6.5"/>',
    data: '<ellipse cx="8" cy="4.2" rx="4.8" ry="1.8"/><path d="M3.2 4.2v7.6c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8V4.2M3.2 8c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8"/>',
    sparkle: '<path d="M8 2.2l1.2 3.8 3.8 1.2-3.8 1.2L8 12.2 6.8 8.4 3 7.2l3.8-1.2L8 2.2z"/><path d="M12.5 11l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5z"/>',
    branch: '<circle cx="5" cy="4" r="1.6"/><circle cx="5" cy="12" r="1.6"/><circle cx="11" cy="6.5" r="1.6"/><path d="M5 5.6v4.8M11 8.1c0 2.2-1.8 3-6 3.5"/>',
    folder: '<path d="M2.5 4.2h4l1.3 1.5h5.7v6.8h-11V4.2z"/>',
    file: '<path d="M4 2.5h5.2L12.5 5.8v7.7H4V2.5z"/><path d="M9 2.5v3.5h3.5"/>',
    search: '<circle cx="7.2" cy="7.2" r="4.2"/><path d="M10.4 10.4L13.5 13.5"/>',
    book: '<path d="M2.5 3.5h4.2c.8 0 1.3.5 1.3 1.3v8.2c0-.6-.5-1-1.3-1H2.5V3.5zM13.5 3.5H9.3c-.8 0-1.3.5-1.3 1.3v8.2c0-.6.5-1 1.3-1h4.2V3.5z"/>',
    gear: '<circle cx="8" cy="8" r="2.4"/><path d="M8 2.3v1.5M8 12.2v1.5M2.3 8h1.5M12.2 8h1.5M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9L11 5M5 11l-1.1 1.1"/>',
    sun: '<circle cx="8" cy="8" r="2.8"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1l-1.1 1.1"/>',
    moon: '<path d="M12.6 9.8A5.2 5.2 0 0 1 6.2 3.4a5.4 5.4 0 1 0 6.4 6.4z"/>',
    diff: '<rect x="2.5" y="3" width="4.8" height="10" rx="1"/><rect x="8.7" y="3" width="4.8" height="10" rx="1"/><path d="M4.2 6.5h1.5M4.2 9.5h1.5M10.3 8h1.6M11.1 7.2v1.6"/>',
    check: '<path d="M3.2 8.4l3 3.1 6.6-6.8"/>',
    lock: '<rect x="3.5" y="7" width="9" height="6.2" rx="1.2"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/>',
    desktop: '<rect x="2.2" y="3" width="11.6" height="7.6" rx="1"/><path d="M5.5 13h5M8 10.6V13"/>',
    tablet: '<rect x="3.5" y="2.2" width="9" height="11.6" rx="1.2"/><path d="M7.4 11.5h1.2"/>',
    mobile: '<rect x="4.8" y="2.2" width="6.4" height="11.6" rx="1.2"/><path d="M7.4 11.5h1.2"/>'
  };
  const d = paths[kind] ?? paths.state;
  return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${s})" fill="none" stroke="${color}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
}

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

/** Renders the Latest Dense Matte Studio Top IDE Toolbar strip at `(0, 0)` with width `W` and height `36`. */
function renderStudioTopbarSvg(
  graph: SpecGraph,
  W: number,
  theme: DiagramTheme,
  verificationSummary: string,
  highlight = false
): string {
  const pal = PALETTES[theme];
  const chromeBg = theme === 'dark' ? '#202328' : '#eceef1';
  const btnBg = theme === 'dark' ? '#262a31' : '#ffffff';
  const btnBorder = pal.borderStrong;
  const isOk = !verificationSummary.startsWith('✗');
  const proveBg = pal.accentFocus;
  const proveFg = '#ffffff';
  const pillW = Math.min(138, Math.max(102, verificationSummary.length * 5.6 + 18));
  const showMiddle = W >= 940;
  // Right cluster: λ Prove (60) + gap(5) + Verified Pill (pillW) + gap(6) + 4 icon buttons (4*24 = 96 + 9) + pad(10)
  const rightW = 60 + 5 + pillW + 6 + 106 + 8;

  return `
  <g class="studio-topbar">
    <rect x="0" y="0" width="${W}" height="36" fill="${chromeBg}" />
    <line x1="0" y1="36" x2="${W}" y2="36" stroke="${highlight ? pal.accentFocus : pal.borderStrong}" stroke-width="${highlight ? 2 : 1}" />
    <!-- Brand & Editable Title -->
    <rect x="8" y="7" width="22" height="22" rx="3" fill="${theme === 'dark' ? '#e2e5ea' : '#1a1e24'}" />
    <text x="19" y="22" text-anchor="middle" font-family="ui-monospace,monospace" font-size="12" font-weight="800" fill="${theme === 'dark' ? '#16181c' : '#ffffff'}">λ</text>
    <text x="36" y="22" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="800" fill="${pal.textPrimary}">LeanUI</text>
    <text x="80" y="22" font-family="Inter,system-ui,sans-serif" font-size="11.5" fill="${pal.textMuted}">/</text>
    <rect x="89" y="7" width="106" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="96" y="21.5" font-family="ui-monospace,monospace" font-size="9.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(graph.title, 13))}</text>

    <!-- Sample Picker + Universal Quick Actions -->
    <rect x="201" y="7" width="112" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="209" y="21.5" font-family="Inter,system-ui,sans-serif" font-size="9.2" fill="${pal.textSecondary}">${escXml(trunc(graph.title, 13))} ▾</text>

    <rect x="319" y="7" width="54" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="346" y="21.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">+ Node</text>

    <rect x="378" y="7" width="32" height="22" rx="3" fill="${pal.bgSubtle}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="394" y="21.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${pal.textPrimary}">⌘K</text>

    <!-- Rule 11 Inline Contextual Agent Trigger (⌘I) -->
    <rect x="415" y="7" width="46" height="22" rx="3" fill="${btnBg}" stroke="${pal.accentFocus}" stroke-opacity="0.7" stroke-width="1" />
    ${svgGlyph('sparkle', 420, 12, 12, pal.accentFocus)}
    <text x="444" y="21.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${pal.accentFocus}">⌘I</text>

    <!-- Source Control Branch Pill -->
    <rect x="466" y="7" width="66" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    ${svgGlyph('branch', 471, 12, 12, pal.textSecondary)}
    <text x="486" y="21.5" font-family="ui-monospace,monospace" font-size="9.2" font-weight="600" fill="${pal.textPrimary}">main</text>
    <circle cx="523" cy="18" r="2.8" fill="${pal.amber}" />

    <rect x="537" y="7" width="42" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="558" y="21.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" fill="${pal.textSecondary}">↶ ↷</text>

    ${
      showMiddle
        ? `
    <!-- Progressive Disclosure Menus: Layout ▾ & Export ▾ -->
    <line x1="585" y1="9" x2="585" y2="27" stroke="${pal.border}" stroke-width="1" />
    <rect x="592" y="7" width="68" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="626" y="21.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textPrimary}">Layout ▾</text>

    <rect x="665" y="7" width="66" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
    <text x="698" y="21.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textPrimary}">Export ▾</text>`
        : ''
    }

    <!-- Right Controls: Engineering Steel-Blue Primary CTA (λ Prove) + Verified Pill + Crisp Stroke SVG Utilities -->
    <g transform="translate(${W - rightW}, 0)">
      <rect x="0" y="7" width="60" height="22" rx="3" fill="${proveBg}" />
      <text x="30" y="21.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="800" fill="${proveFg}">λ Prove</text>

      <rect x="65" y="7" width="${pillW}" height="22" rx="3" fill="${isOk ? pal.emeraldBg : pal.roseBg}" stroke="${isOk ? pal.emerald : pal.rose}" stroke-opacity="0.45" stroke-width="1" />
      <circle cx="75" cy="18" r="3" fill="${isOk ? pal.emerald : pal.rose}" />
      <text x="${75 + (pillW - 12) / 2}" y="21.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${isOk ? pal.emerald : pal.rose}">${escXml(trunc(verificationSummary.replace(/^[✓✗]\s*/, ''), 20))}</text>

      <rect x="${71 + pillW}" y="7" width="24" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      ${svgGlyph('book', 77 + pillW, 12, 12, pal.textPrimary)}

      <rect x="${98 + pillW}" y="7" width="24" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      <text x="${110 + pillW}" y="21.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="${pal.textSecondary}">?</text>

      <rect x="${125 + pillW}" y="7" width="24" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      ${svgGlyph('gear', 131 + pillW, 12, 12, pal.textSecondary)}

      <rect x="${152 + pillW}" y="7" width="24" height="22" rx="3" fill="${btnBg}" stroke="${btnBorder}" stroke-width="0.9" />
      ${svgGlyph(theme === 'dark' ? 'sun' : 'moon', 158 + pillW, 12, 12, pal.textPrimary)}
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
      const mods: Array<{ projectName: string; module: { id: string; name: string; folder: string; kind: string; graph: SpecGraph } }> = sln
        ? getAllModules(sln).map((m) => ({
            projectName: m.project.name,
            module: {
              id: m.module.id,
              name: m.module.name,
              folder: m.module.folder,
              kind: m.module.kind,
              graph: m.module.graph
            }
          }))
        : [
            { projectName: 'CoreViews', module: { id: 'm1', name: graph.title, folder: 'Screens', kind: 'screen', graph } },
            { projectName: 'CoreViews', module: { id: 'm2', name: 'ValidatedForm', folder: 'Screens', kind: 'screen', graph } },
            { projectName: 'SharedLogic', module: { id: 'm3', name: 'CounterVM', folder: 'ViewModels', kind: 'viewmodel', graph } },
            { projectName: 'DesignSystem', module: { id: 'm4', name: 'PrimaryButtonTpl', folder: 'Templates', kind: 'template', graph } }
          ];
      let cy = 44;
      const rows = mods.slice(0, 7).map((m, idx) => {
        const active = m.module.name === graph.title || idx === 0;
        const rowY = cy;
        cy += 32;
        return `
          <rect x="8" y="${rowY}" width="${w - 16}" height="27" rx="3" fill="${active ? (theme === 'dark' ? 'rgba(91,144,216,0.16)' : 'rgba(37,88,156,0.09)') : pal.bgSurface}" stroke="${active ? pal.accentFocus : pal.border}" stroke-width="${active ? 1.1 : 0.7}" />
          ${svgGlyph('file', 14, rowY + 7.5, 12, active ? pal.accentFocus : pal.textMuted)}
          <text x="31" y="${rowY + 12}" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(m.module.name, Math.floor((w - 108) / 6.1)))}</text>
          <text x="31" y="${rowY + 22.5}" font-family="ui-monospace,monospace" font-size="8.2" fill="${pal.textMuted}">${escXml(trunc(`${m.projectName} / ${m.module.folder}`, Math.floor((w - 108) / 5.3)))}</text>
          <rect x="${w - 68}" y="${rowY + 5.5}" width="54" height="16" rx="2.5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.6" />
          <text x="${w - 41}" y="${rowY + 16.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.8" font-weight="700" fill="${pal.textSecondary}">${escXml(String(m.module.kind || 'screen').toUpperCase().slice(0, 7))}</text>`;
      });

      inner = `
        <rect x="8" y="8" width="${w - 86}" height="24" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.9" />
        ${svgGlyph('search', 13, 14, 12, pal.textMuted)}
        <text x="29" y="23.5" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textMuted}">Filter solution modules…</text>
        <rect x="${w - 74}" y="8" width="66" height="24" rx="3" fill="${pal.accentFocus}" />
        <text x="${w - 41}" y="23.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="700" fill="#ffffff">+ Module</text>
        ${rows.join('\n')}
        <rect x="8" y="${h - 36}" width="${w - 16}" height="26" rx="3" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="16" y="${h - 19.5}" font-family="ui-monospace,monospace" font-size="8.8" fill="${pal.emerald}">✓ ${mods.length}/${mods.length} Modules Verified · Folder Sync Ready</text>`;
      break;
    }

    case 'palette': {
      const groups: Array<{ title: string; items: Array<{ label: string; icon: string; signal?: string; hint: string }> }> = [
        {
          title: 'VIEWMODEL, LOGIC & PROOF RULES',
          items: [
            { label: 'State Field', icon: 'state', hint: 'Typed reactive field' },
            { label: 'Collection (List)', icon: 'collection', hint: 'Array / List model' },
            { label: 'Computed Prop', icon: 'computed', hint: 'Pure derived formula' },
            { label: 'Action Reducer', icon: 'action', signal: pal.amber, hint: 'Guarded mutation' },
            { label: 'Invariant Theorem', icon: 'invariant', signal: pal.emerald, hint: 'Lean 4 safety proof' }
          ]
        },
        {
          title: 'LIVE PREVIEW & DESIGN SYSTEM',
          items: [
            { label: 'Live App Preview', icon: 'preview', hint: 'Resizable preview' },
            { label: 'Style Token (WCAG)', icon: 'style', hint: 'Contrast verified' },
            { label: 'Resource Bundle', icon: 'resource', hint: 'i18n + Tokens' }
          ]
        },
        {
          title: 'VIEW LAYER & DATA SOURCES',
          items: [
            { label: 'Button / Input / Slider', icon: 'control', hint: 'Interactive controls' },
            { label: 'List View / Data Table', icon: 'table', hint: 'Bound repeating rows' },
            { label: 'Data Source / Query', icon: 'data', hint: 'REST · SQL · GraphQL' }
          ]
        }
      ];
      const segW = Math.floor((w - 20) / 4);
      const tierLabels = ['All', 'Atom', 'Comp', 'UI'];
      const tierSeg = tierLabels
        .map((lbl, idx) => {
          const sx = 10 + idx * segW;
          const act = idx === 0;
          return `
            <rect x="${sx}" y="37" width="${segW - 2}" height="17" rx="2.5" fill="${act ? pal.bgSurface : 'transparent'}" stroke="${act ? pal.borderStrong : 'none'}" stroke-width="0.7" />
            <text x="${sx + (segW - 2) / 2}" y="48.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="${act ? 700 : 600}" fill="${act ? pal.textPrimary : pal.textMuted}">${lbl}</text>`;
        })
        .join('\n');
      let cy = 62;
      const chunks: string[] = [];
      for (const g of groups) {
        if (cy + 18 > h - 12) break;
        chunks.push(`<text x="10" y="${cy + 9}" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="800" letter-spacing="0.05em" fill="${pal.textMuted}">${escXml(g.title)}</text>`);
        cy += 16;
        for (const item of g.items) {
          if (cy + 25 > h - 8) break;
          chunks.push(`
            <rect x="8" y="${cy}" width="${w - 16}" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
            ${svgGlyph(item.icon, 14, cy + 5, 12, item.signal ?? pal.textSecondary)}
            <text x="31" y="${cy + 14.2}" font-family="Inter,system-ui,sans-serif" font-size="9.6" font-weight="600" fill="${pal.textPrimary}">${escXml(item.label)}</text>
            ${w >= 260 ? `<text x="${w - 16}" y="${cy + 14.2}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.2" fill="${pal.textMuted}">${escXml(item.hint)}</text>` : ''}`);
          cy += 25;
        }
        cy += 4;
      }
      inner = `
        <rect x="8" y="8" width="${w - 16}" height="23" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.9" />
        ${svgGlyph('search', 13, 13.5, 12, pal.textMuted)}
        <text x="29" y="23" font-family="Inter,system-ui,sans-serif" font-size="9.2" fill="${pal.textMuted}">Search 208 nodes…</text>
        <rect x="8" y="35" width="${w - 16}" height="21" rx="3" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        ${tierSeg}
        ${chunks.join('\n')}`;
      break;
    }

    case 'scm': {
      const hunks: Array<{ status: 'A' | 'M' | 'D'; kind: string; icon: string; name: string; detail: string; col: string }> = [
        { status: 'A', kind: 'invariant', icon: 'invariant', name: 'inv_nonneg', detail: 'count >= 0 && count <= maxLimit', col: pal.emerald },
        { status: 'M', kind: 'action', icon: 'action', name: 'Increment', detail: 'expr: Math.min(maxLimit, count + 1)', col: pal.amber },
        { status: 'M', kind: 'state', icon: 'state', name: 'maxLimit', detail: 'initValue: 10 → 25', col: pal.amber }
      ];
      const hunkRows = hunks
        .map((hk, i) => {
          const hy = 152 + i * 28;
          if (hy + 24 > h - 56) return '';
          return `
            <rect x="8" y="${hy}" width="${w - 16}" height="24" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
            <rect x="13" y="${hy + 4.5}" width="15" height="15" rx="2.5" fill="${hk.col}" fill-opacity="0.16" />
            <text x="20.5" y="${hy + 15}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="800" fill="${hk.col}">${hk.status}</text>
            ${svgGlyph(hk.icon, 33, hy + 6, 12, pal.textSecondary)}
            <text x="50" y="${hy + 15}" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${pal.textPrimary}">${escXml(hk.name)}</text>
            ${w >= 320 ? `<text x="${w - 86}" y="${hy + 15}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.2" fill="${pal.textMuted}">${escXml(trunc(hk.detail, Math.floor((w - 220) / 5.2)))}</text>` : ''}
            <rect x="${w - 78}" y="${hy + 4}" width="32" height="16" rx="2.5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.7" />
            <text x="${w - 62}" y="${hy + 14.8}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8" font-weight="600" fill="${pal.textSecondary}">Diff</text>
            <rect x="${w - 42}" y="${hy + 4}" width="28" height="16" rx="2.5" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.7" />
            <text x="${w - 28}" y="${hy + 14.8}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${pal.textPrimary}">+</text>`;
        })
        .join('\n');

      inner = `
        <!-- Branch, Merge, Canvas Overlay & Visual Diff Bar -->
        <rect x="8" y="8" width="84" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        ${svgGlyph('branch', 13, 13, 12, pal.textSecondary)}
        <text x="29" y="22.5" font-family="ui-monospace,monospace" font-size="9.2" font-weight="700" fill="${pal.textPrimary}">main ▾</text>
        <rect x="96" y="8" width="22" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="107" y="22.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10.5" font-weight="700" fill="${pal.textPrimary}">+</text>
        ${w >= 260 ? `<rect x="122" y="8" width="54" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" /><text x="149" y="22.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="600" fill="${pal.textSecondary}">Overlay</text>` : ''}
        <rect x="${w - 78}" y="8" width="70" height="22" rx="3" fill="${pal.accentFocus}" />
        <text x="${w - 43}" y="22.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="700" fill="#ffffff">Visual Diff</text>

        <!-- Local Git Bridge Status Strip -->
        <rect x="8" y="35" width="${w - 16}" height="20" rx="3" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.35" stroke-width="0.8" />
        <circle cx="17" cy="45" r="2.8" fill="${pal.emerald}" />
        <text x="25" y="48.5" font-family="ui-monospace,monospace" font-size="8.4" font-weight="700" fill="${pal.emerald}">Git: main@a6c7cb0 · Local Dev Bridge Connected</text>

        <!-- Commit Input + Agent Draft + Verify Guard -->
        <rect x="8" y="61" width="${w - 16}" height="24" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="15" y="76.5" font-family="ui-monospace,monospace" font-size="8.8" fill="${pal.textPrimary}">proof(counter): add non-negative bound invariant</text>
        <rect x="8" y="90" width="78" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="0.9" />
        ${svgGlyph('sparkle', 13, 95, 11, pal.accentFocus)}
        <text x="53" y="104.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="700" fill="${pal.accentFocus}">Agent Draft</text>
        <rect x="91" y="90" width="${Math.max(64, w - 164)}" height="22" rx="3" fill="${pal.accentFocus}" />
        <text x="${91 + Math.max(64, w - 164) / 2}" y="104.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="700" fill="#ffffff">✓ Commit (⌘↵)</text>
        <rect x="${w - 68}" y="90" width="60" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="${w - 38}" y="104.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" fill="${pal.textSecondary}">☑ Verify</text>

        <!-- Pending Agent Proposal Callout -->
        <rect x="8" y="118" width="${w - 16}" height="22" rx="3" fill="${theme === 'dark' ? 'rgba(91,144,216,0.14)' : 'rgba(37,88,156,0.08)'}" stroke="${pal.accentFocus}" stroke-opacity="0.5" stroke-width="0.8" />
        ${svgGlyph('sparkle', 13, 123.5, 11, pal.accentFocus)}
        <text x="28" y="132" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="700" fill="${pal.accentFocus}">1 Pending Agent Proposal · Accept | Diff | Reject</text>

        <text x="10" y="149" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="800" letter-spacing="0.04em" fill="${pal.textMuted}">CHANGES (3 HUNKS · STAGE PER NODE/WIRE)</text>
        ${hunkRows}

        <!-- Commit History DAG Footer -->
        <rect x="8" y="${h - 46}" width="${w - 16}" height="38" rx="3" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="15" y="${h - 32}" font-family="Inter,system-ui,sans-serif" font-size="8" font-weight="800" fill="${pal.textMuted}">COMMIT HISTORY DAG</text>
        <text x="15" y="${h - 17}" font-family="ui-monospace,monospace" font-size="8.6" fill="${pal.textPrimary}"><tspan font-weight="800" fill="${pal.accentFocus}">a6c7cb0</tspan>  ✓ Verified · feat: initial BoundedCounter spec (Human)</text>`;
      break;
    }

    case 'inspector': {
      const node = selNode;
      const accent = node ? getNodeAccent(node) : '#3b82f6';
      const sz = node ? getEffectiveNodeSize(node) : { width: 196, height: 96 };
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
        <!-- Selected Node Header + Rule 11 Contextual Agent Trigger -->
        <rect x="8" y="8" width="${w - 16}" height="30" rx="3" fill="${pal.bgHeader}" stroke="${accent}" stroke-width="1.1" />
        <rect x="14" y="14" width="54" height="18" rx="2.5" fill="${accent}" fill-opacity="0.16" />
        <text x="41" y="26" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.2" font-weight="800" fill="${accent}">${escXml((node?.kind || 'state').toUpperCase().slice(0, 8))}</text>
        <text x="74" y="27" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(node?.name || 'count', 14))}</text>
        ${w >= 260 ? `<rect x="${w - 110}" y="13" width="46" height="20" rx="3" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="0.9" />${svgGlyph('sparkle', w - 106, 17.5, 11, pal.accentFocus)}<text x="${w - 81}" y="26" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="700" fill="${pal.accentFocus}">Agent</text>` : ''}
        <rect x="${w - 58}" y="13" width="44" height="20" rx="3" fill="${pal.roseBg}" stroke="${pal.rose}" stroke-opacity="0.4" stroke-width="0.9" />
        <text x="${w - 36}" y="26" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="700" fill="${pal.rose}">Delete</text>

        <!-- Quick Controls: BP + Size + Auto-Size + Ratio Lock -->
        <rect x="8" y="46" width="42" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="29" y="60" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.8" font-weight="700" fill="${pal.rose}">● BP</text>
        <rect x="55" y="46" width="92" height="22" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.9" />
        <text x="101" y="60" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.8" fill="${pal.textSecondary}">W:${Math.round(sz.width)} H:${Math.round(sz.height)}</text>
        <rect x="152" y="46" width="66" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="0.9" />
        <text x="185" y="60" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="700" fill="${pal.accentFocus}">Auto-Size</text>
        ${w >= 285 ? `<rect x="223" y="46" width="${Math.min(68, w - 231)}" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />${svgGlyph('lock', 229, 51, 11, pal.textSecondary)}<text x="245" y="60" font-family="Inter,system-ui,sans-serif" font-size="8.8" fill="${pal.textSecondary}">Ratio</text>` : ''}

        <!-- Dense 2-Column Property Grid -->
        <text x="10" y="85" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.textSecondary}">Name / Lean 4 Identifier</text>
        <rect x="8" y="91" width="${w - 16}" height="24" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="15" y="106.5" font-family="ui-monospace,monospace" font-size="10" fill="${pal.textPrimary}">${escXml(node?.name || 'count')}</text>

        <!-- Formula / Expression / Value -->
        <text x="10" y="132" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.textSecondary}">${escXml(formulaLabel)}</text>
        <rect x="${w - 82}" y="121" width="74" height="16" rx="3" fill="${pal.accentFocus}" fill-opacity="0.14" />
        <text x="${w - 45}" y="132" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="700" fill="${pal.accentFocus}">ƒ Logic UI</text>
        <rect x="8" y="140" width="${w - 16}" height="30" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="15" y="159" font-family="ui-monospace,monospace" font-size="9.6" fill="${pal.textCode}">${escXml(trunc(formulaVal, Math.floor((w - 32) / 5.9)))}</text>

        <!-- Sizing / Viewport Presets Strip -->
        <text x="10" y="188" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.textSecondary}">Sizing &amp; Live Device Presets</text>
        <rect x="8" y="195" width="54" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        ${svgGlyph('mobile', 13, 200, 11, pal.textSecondary)}
        <text x="38" y="209" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" fill="${pal.textPrimary}">Mob</text>
        <rect x="67" y="195" width="54" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        ${svgGlyph('tablet', 72, 200, 11, pal.textSecondary)}
        <text x="97" y="209" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" fill="${pal.textPrimary}">Tab</text>
        <rect x="126" y="195" width="58" height="22" rx="3" fill="${pal.accentFocus}" fill-opacity="0.14" stroke="${pal.accentFocus}" stroke-width="0.9" />
        ${svgGlyph('desktop', 131, 200, 11, pal.accentFocus)}
        <text x="159" y="209" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="700" fill="${pal.accentFocus}">Desk</text>
        <rect x="189" y="195" width="${Math.max(54, w - 197)}" height="22" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="${189 + Math.max(54, w - 197) / 2}" y="209" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" fill="${pal.textSecondary}">Fit All</text>

        <!-- Connected Edges -->
        <text x="10" y="244" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.textSecondary}">Connected Wires (${connected.length})</text>
        ${edgesSvg || `<text x="10" y="266" font-family="Inter,system-ui,sans-serif" font-size="9.2" fill="${pal.textMuted}">Drag any port dot on canvas to connect wires.</text>`}`;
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
          <rect x="0" y="0" width="64" height="18" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
          ${svgGlyph('desktop', 6, 3.5, 11, pal.textPrimary)}
          ${svgGlyph('tablet', 26, 3.5, 11, pal.textMuted)}
          ${svgGlyph('mobile', 47, 3.5, 11, pal.textMuted)}
          <rect x="69" y="0" width="19" height="18" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
          <text x="78.5" y="12.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textPrimary}">✎</text>
          <rect x="92" y="0" width="19" height="18" rx="3" fill="${pal.accentFocus}" fill-opacity="0.14" stroke="${pal.accentFocus}" stroke-width="0.9" />
          <text x="101.5" y="12.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="${pal.accentFocus}">⌖</text>
          <rect x="115" y="0" width="19" height="18" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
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
        <rect x="8" y="8" width="134" height="23" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        ${svgGlyph('sparkle', 13, 13.5, 11, pal.accentFocus)}
        <text x="29" y="23" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textPrimary}">Built-In / ACP v2 ▾</text>
        <rect x="147" y="8" width="66" height="23" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="180" y="23" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" fill="${pal.textSecondary}">Ask · Full</text>
        <rect x="${w - 86}" y="8" width="78" height="23" rx="3" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.4" stroke-width="0.9" />
        <text x="${w - 47}" y="23" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.4" font-weight="700" fill="${pal.emerald}">67 MCP Tools</text>

        <!-- Rule 11 Live Bidirectional Context Strip (#mcpLiveContextStrip) -->
        <rect x="8" y="36" width="${w - 16}" height="21" rx="3" fill="${pal.bgHeader}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="14" y="49.5" font-family="ui-monospace,monospace" font-size="8.2" fill="${pal.textSecondary}">CTX: <tspan font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(graph.title, 12))}</tspan> · Sel: <tspan fill="${pal.accentFocus}">${escXml(selNode?.name || 'count')}</tspan> · 0 err · main</text>

        <!-- Chat Bubble -->
        <rect x="8" y="63" width="${w - 16}" height="30" rx="3" fill="${pal.accentFocus}" fill-opacity="0.09" stroke="${pal.accentFocus}" stroke-opacity="0.35" stroke-width="0.9" />
        <text x="15" y="75.5" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700" fill="${pal.accentFocus}">YOU · /prove @${escXml(trunc(graph.title, 14))}</text>
        <text x="15" y="87" font-family="Inter,system-ui,sans-serif" font-size="8.8" fill="${pal.textPrimary}">Add a bounded safety invariant and verify with Lean 4</text>

        <!-- Reviewable AgentChangeSet & GenUI Proof Card -->
        <rect x="8" y="99" width="${w - 16}" height="${Math.max(88, h - 154)}" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" />
        <rect x="8" y="99" width="${w - 16}" height="22" rx="4" fill="${pal.bgHeader}" />
        ${svgGlyph('sparkle', 14, 104.5, 11, pal.accentFocus)}
        <text x="30" y="113.5" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.textPrimary}">AgentChangeSet · +1 Invariant · +1 Wire</text>
        <rect x="16" y="127" width="${w - 32}" height="20" rx="3" fill="${pal.emeraldBg}" />
        <text x="23" y="140.5" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700" fill="${pal.emerald}">✓ leanui_agent_propose_changeset() → 0 sorry</text>
        <rect x="16" y="153" width="76" height="21" rx="3" fill="${pal.accentFocus}" />
        <text x="54" y="167" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="700" fill="#ffffff">Accept All</text>
        <rect x="97" y="153" width="68" height="21" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="0.9" />
        <text x="131" y="167" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" fill="${pal.textPrimary}">Visual Diff</text>
        ${w >= 245 ? `<rect x="170" y="153" width="52" height="21" rx="3" fill="${pal.roseBg}" stroke="${pal.rose}" stroke-opacity="0.4" stroke-width="0.8" /><text x="196" y="167" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="600" fill="${pal.rose}">Reject</text>` : ''}

        <!-- Composer Bar -->
        <rect x="8" y="${h - 42}" width="${w - 70}" height="32" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="16" y="${h - 22.5}" font-family="Inter,system-ui,sans-serif" font-size="9" fill="${pal.textMuted}">Type /fix, /prove, /review or press ⌘I…</text>
        <rect x="${w - 57}" y="${h - 42}" width="49" height="32" rx="3" fill="${pal.accentFocus}" />
        <text x="${w - 32.5}" y="${h - 22.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="#ffffff">Send</text>`;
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
        { lbl: '⊞ Design', w: 66, active: false },
        { lbl: 'Views ▾', w: 62, active: false }
      ];
      let px = w - 24 - stagePills.reduce((acc, p) => acc + p.w + 4, 0) - 6;
      const pillsSvg = stagePills
        .map((p) => {
          const x0 = px;
          px += p.w + 4;
          return `
            <rect x="${x0}" y="6" width="${p.w}" height="22" rx="3" fill="${p.active ? pal.accentFocus : pal.bgSurface}" stroke="${p.active ? pal.accentFocus : pal.border}" stroke-width="0.9" />
            <text x="${x0 + p.w / 2}" y="20.5" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.8" font-weight="${p.active ? 700 : 600}" fill="${p.active ? '#ffffff' : pal.textSecondary}">${p.lbl}</text>`;
        })
        .join('\n');
      inner = `
        <g transform="translate(0, 14)">
          ${renderStudioTopbarSvg(graph, w, theme, opts.verificationSummary ?? '✓ Verified (0 err)', true)}
        </g>
        <!-- Rule 9 Stage Mode Switcher Strip (3 Primary Modes + Views ▾ Menu) -->
        <g transform="translate(12, 68)">
          <rect x="0" y="0" width="${w - 24}" height="34" rx="4" fill="${pal.bgHeader}" stroke="${pal.borderStrong}" stroke-width="1" />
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
  const topH = 36;
  // Rule 9/10 Dense Classic Matte Workstation Spatial Budget
  const leftW = 248;
  const rightW = 292;
  const bottomH = 142;
  const centerX = leftW;
  const centerW = W - leftW - rightW;
  const stageTopH = 28;
  const stageCanvasH = H - topH - bottomH - stageTopH;
  const toolboxBg = theme === 'dark' ? '#1b1e23' : '#e6e9ed';
  const inspectorBg = theme === 'dark' ? '#1d2025' : '#eef0f3';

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

  const leftTabs: Array<{ id: 'explorer' | 'palette' | 'inspector' | 'scm'; lbl: string }> = [
    { id: 'palette', lbl: 'Palette' },
    { id: 'explorer', lbl: 'Solution' },
    { id: 'inspector', lbl: 'Inspect' },
    { id: 'scm', lbl: 'Changes' }
  ];
  const rightTabs: Array<{ id: 'preview' | 'mcp' | 'monitor' | 'proofs' | 'lean'; lbl: string }> = [
    { id: 'preview', lbl: '▶ Preview' },
    { id: 'mcp', lbl: '✦ Agent' },
    { id: 'monitor', lbl: '◷ Time' },
    { id: 'proofs', lbl: '✓ Proof' }
  ];
  const stagePrimaryModes: Array<{ id: string; lbl: string; w: number; active: boolean }> = [
    { id: 'graph', lbl: '◈ Graph', w: 62, active: stageMode === 'graph' },
    { id: 'split', lbl: '◫ Split', w: 54, active: false },
    { id: 'design', lbl: '⊞ Design', w: 64, active: false },
    {
      id: 'views',
      lbl: stageMode === 'graph' ? 'Views ▾' : `${stageMode.slice(0, 6)} ▾`,
      w: 62,
      active: stageMode !== 'graph'
    }
  ];

  const zoneRing = (zx: number, zy: number, zw: number, zh: number) =>
    `<rect x="${zx + 1.5}" y="${zy + 1.5}" width="${zw - 3}" height="${zh - 3}" rx="3" fill="none" stroke="${pal.accentFocus}" stroke-width="2.2" stroke-dasharray="6 3" />`;

  let stagePillX = centerX + centerW - stagePrimaryModes.reduce((acc, m) => acc + m.w + 4, 0) - 6;
  const stagePillsHtml = stagePrimaryModes
    .map((m) => {
      const mx = stagePillX;
      stagePillX += m.w + 4;
      return `
        <rect x="${mx}" y="${topH + 4}" width="${m.w}" height="20" rx="3" fill="${m.active ? pal.accentFocus : pal.bgSurface}" stroke="${m.active ? pal.accentFocus : pal.border}" stroke-width="0.8" />
        <text x="${mx + m.w / 2}" y="${topH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="${m.active ? 700 : 600}" fill="${m.active ? '#ffffff' : pal.textSecondary}">${m.lbl}</text>`;
    })
    .join('\n');

  const inlineAgentOverlaySvg = opts.showInlineAgentBar
    ? (() => {
        const bx = centerX + Math.round((centerW - 540) / 2);
        const by = topH + stageTopH + 16;
        const bw = 540;
        return `
      <!-- Floating Rule 11 Inline Contextual Agent Bar (⌘I) + Canvas Proposal Banner -->
      <g filter="url(#nodeShadow)">
        <rect x="${bx}" y="${by}" width="${bw}" height="122" rx="5" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1.4" />
        <!-- Context Chips Row -->
        <rect x="${bx}" y="${by}" width="${bw}" height="28" rx="5" fill="${pal.bgHeader}" />
        <line x1="${bx}" y1="${by + 28}" x2="${bx + bw}" y2="${by + 28}" stroke="${pal.border}" stroke-width="0.9" />
        ${svgGlyph('sparkle', bx + 10, by + 8, 12, pal.accentFocus)}
        <text x="${bx + 26}" y="${by + 17.5}" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="800" fill="${pal.textPrimary}">Inline Agent (⌘I)</text>
        <rect x="${bx + 124}" y="${by + 5.5}" width="108" height="17" rx="3" fill="${pal.accentFocus}" fill-opacity="0.14" stroke="${pal.accentFocus}" stroke-opacity="0.45" stroke-width="0.8" />
        <text x="${bx + 178}" y="${by + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.2" font-weight="700" fill="${pal.accentFocus}">Sel: st_count</text>
        <rect x="${bx + 237}" y="${by + 5.5}" width="64" height="17" rx="3" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.4" stroke-width="0.8" />
        <text x="${bx + 269}" y="${by + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.2" font-weight="700" fill="${pal.emerald}">0 Errors</text>
        <rect x="${bx + 306}" y="${by + 5.5}" width="76" height="17" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${bx + 344}" y="${by + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.2" fill="${pal.textSecondary}">main (dirty)</text>
        <rect x="${bx + bw - 82}" y="${by + 5.5}" width="72" height="17" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${bx + bw - 46}" y="${by + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="600" fill="${pal.textPrimary}">Workbench →</text>

        <!-- Prompt Input Row -->
        <rect x="${bx + 10}" y="${by + 36}" width="${bw - 94}" height="28" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="${bx + 18}" y="${by + 53.5}" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textPrimary}">/prove Ensure count stays between 0 and maxLimit</text>
        <rect x="${bx + bw - 78}" y="${by + 36}" width="68" height="28" rx="3" fill="${pal.accentFocus}" />
        <text x="${bx + bw - 44}" y="${by + 53.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="700" fill="#ffffff">Run ↵</text>

        <!-- Deterministic Quick Slash Commands -->
        <text x="${bx + 12}" y="${by + 80}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.textMuted}">/fix   /prove   /design   /layout   /add   /explain   /review   /commit</text>

        <!-- Non-Destructive AgentChangeSet Proposal Strip -->
        <rect x="${bx + 10}" y="${by + 90}" width="${bw - 20}" height="24" rx="3" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.45" stroke-width="0.9" />
        <text x="${bx + 18}" y="${by + 105.5}" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700" fill="${pal.emerald}">Proposal Ready: +1 Invariant (inv_bounds) · +1 Wire · 0 sorry</text>
        <rect x="${bx + bw - 196}" y="${by + 93.5}" width="54" height="17" rx="2.5" fill="${pal.emerald}" />
        <text x="${bx + bw - 169}" y="${by + 105}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="700" fill="#ffffff">Accept</text>
        <rect x="${bx + bw - 137}" y="${by + 93.5}" width="64" height="17" rx="2.5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${bx + bw - 105}" y="${by + 105}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="600" fill="${pal.textPrimary}">Visual Diff</text>
        <rect x="${bx + bw - 68}" y="${by + 93.5}" width="50" height="17" rx="2.5" fill="${pal.roseBg}" stroke="${pal.rose}" stroke-opacity="0.45" stroke-width="0.8" />
        <text x="${bx + bw - 43}" y="${by + 105}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="700" fill="${pal.rose}">Reject</text>
      </g>`;
      })()
    : '';

  const visualDiffOverlaySvg = opts.showVisualDiffWorkbench
    ? (() => {
        const mx = 148;
        const my = 62;
        const mw = W - 296;
        const mh = H - 118;
        const leftPaneW = Math.round((mw - 30) * 0.56);
        const rightPaneX = mx + 20 + leftPaneW;
        const rightPaneW = mw - 30 - leftPaneW;
        return `
      <!-- 4-Tab Visual Diff Workbench Overlay -->
      <rect x="0" y="${topH}" width="${W}" height="${H - topH}" fill="#0b0e14" fill-opacity="0.42" />
      <g filter="url(#nodeShadow)">
        <rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="5" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1.2" />
        <!-- Modal Header -->
        <rect x="${mx}" y="${my}" width="${mw}" height="34" rx="5" fill="${pal.bgHeader}" />
        <line x1="${mx}" y1="${my + 34}" x2="${mx + mw}" y2="${my + 34}" stroke="${pal.borderStrong}" stroke-width="1" />
        ${svgGlyph('diff', mx + 12, my + 10, 14, pal.accentFocus)}
        <text x="${mx + 32}" y="${my + 21}" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="800" fill="${pal.textPrimary}">Visual Diff Workbench</text>
        <rect x="${mx + 174}" y="${my + 7}" width="116" height="20" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${mx + 232}" y="${my + 20}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.6" fill="${pal.textSecondary}">HEAD (a6c7cb0) ▾</text>
        <text x="${mx + 301}" y="${my + 21}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" fill="${pal.textMuted}">→</text>
        <rect x="${mx + 312}" y="${my + 7}" width="128" height="20" rx="3" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="0.9" />
        <text x="${mx + 376}" y="${my + 20}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700" fill="${pal.accentFocus}">Working Tree (3) ▾</text>
        <rect x="${mx + mw - 178}" y="${my + 7}" width="78" height="20" rx="3" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="0.8" />
        <text x="${mx + mw - 139}" y="${my + 20}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.4" font-weight="600" fill="${pal.textPrimary}">Copy .patch</text>
        <rect x="${mx + mw - 94}" y="${my + 7}" width="82" height="20" rx="3" fill="${pal.accentFocus}" />
        <text x="${mx + mw - 53}" y="${my + 20}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="700" fill="#ffffff">Stage All (3)</text>

        <!-- 4 Workbench Tabs -->
        <rect x="${mx}" y="${my + 34}" width="${mw}" height="28" fill="${pal.bgSubtle}" />
        <line x1="${mx}" y1="${my + 62}" x2="${mx + mw}" y2="${my + 62}" stroke="${pal.border}" stroke-width="1" />
        <rect x="${mx + 12}" y="${my + 38}" width="114" height="24" rx="3" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1" />
        <text x="${mx + 69}" y="${my + 53.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${pal.accentFocus}">1. Visual Graph</text>
        <text x="${mx + 190}" y="${my + 53.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textSecondary}">2. Nodes &amp; Props (3)</text>
        <text x="${mx + 336}" y="${my + 53.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textSecondary}">3. Generated Code (5 Targets)</text>
        <text x="${mx + 492}" y="${my + 53.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textSecondary}">4. Proofs &amp; Audit</text>
        <text x="${mx + mw - 16}" y="${my + 53.5}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700"><tspan fill="${pal.emerald}">+1 Added</tspan>  <tspan fill="${pal.amber}">~2 Modified</tspan>  <tspan fill="${pal.rose}">-1 Ghost</tspan></text>

        <!-- Left Pane: Spatial Visual Graph Diff -->
        <rect x="${mx + 12}" y="${my + 72}" width="${leftPaneW}" height="${mh - 116}" rx="4" fill="${pal.bgCanvas}" stroke="${pal.border}" stroke-width="1" />
        <rect x="${mx + 12}" y="${my + 72}" width="${leftPaneW}" height="${mh - 116}" rx="4" fill="url(#leanuiDotGrid)" />
        <!-- Added Invariant Node (Emerald) -->
        <rect x="${mx + 36}" y="${my + 104}" width="188" height="68" rx="4" fill="${pal.bgNode}" stroke="${pal.emerald}" stroke-width="1.8" />
        <rect x="${mx + 36}" y="${my + 104}" width="188" height="20" rx="4" fill="${pal.emeraldBg}" />
        <text x="${mx + 45}" y="${my + 117.5}" font-family="ui-monospace,monospace" font-size="8.5" font-weight="800" fill="${pal.emerald}">+ ADDED · inv_nonneg</text>
        <text x="${mx + 45}" y="${my + 142}" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textPrimary}">⊢ count &gt;= 0 &amp;&amp; count &lt;= max</text>
        <text x="${mx + 45}" y="${my + 158}" font-family="Inter,system-ui,sans-serif" font-size="8.2" fill="${pal.emerald}">✓ Lean 4 QED (omega)</text>
        <!-- Modified Action Node (Amber) -->
        <rect x="${mx + 274}" y="${my + 112}" width="194" height="72" rx="4" fill="${pal.bgNode}" stroke="${pal.amber}" stroke-width="1.8" />
        <rect x="${mx + 274}" y="${my + 112}" width="194" height="20" rx="4" fill="${pal.amberBg}" />
        <text x="${mx + 283}" y="${my + 125.5}" font-family="ui-monospace,monospace" font-size="8.5" font-weight="800" fill="${pal.amber}">~ MODIFIED · Increment</text>
        <text x="${mx + 283}" y="${my + 148}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.rose}">- count + 1</text>
        <text x="${mx + 283}" y="${my + 163}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.emerald}">+ Math.min(maxLimit, count+1)</text>
        <!-- Unchanged State Node -->
        <rect x="${mx + 36}" y="${my + 220}" width="174" height="58" rx="4" fill="${pal.bgNode}" stroke="${pal.borderStrong}" stroke-width="1" />
        <text x="${mx + 46}" y="${my + 240}" font-family="ui-monospace,monospace" font-size="8.8" font-weight="700" fill="${pal.textSecondary}">STATE · count : Nat</text>
        <text x="${mx + 46}" y="${my + 258}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.textMuted}">init := 0 (unchanged)</text>
        <!-- Removed Ghost Node (Red Dashed) -->
        <rect x="${mx + 274}" y="${my + 224}" width="184" height="58" rx="4" fill="${pal.roseBg}" stroke="${pal.rose}" stroke-width="1.5" stroke-dasharray="5 3" />
        <text x="${mx + 284}" y="${my + 244}" font-family="ui-monospace,monospace" font-size="8.6" font-weight="800" fill="${pal.rose}">− REMOVED GHOST · debug_btn</text>
        <text x="${mx + 284}" y="${my + 262}" font-family="ui-monospace,monospace" font-size="8.2" fill="${pal.textSecondary}">Deleted at original (274, 224)</text>
        <!-- Connecting Diff Wires -->
        <path d="M ${mx + 224} ${my + 138} C ${mx + 248} ${my + 138}, ${mx + 250} ${my + 148}, ${mx + 274} ${my + 148}" fill="none" stroke="${pal.emerald}" stroke-width="1.8" />
        <path d="M ${mx + 122} ${my + 220} L ${mx + 122} ${my + 172}" fill="none" stroke="${pal.emerald}" stroke-width="1.6" stroke-dasharray="4 2" />

        <!-- Right Pane: Generated Code LCS Diff (Lean 4 / React / HTML / Uno / FerroUI) -->
        <rect x="${rightPaneX}" y="${my + 72}" width="${rightPaneW}" height="${mh - 116}" rx="4" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="1" />
        <rect x="${rightPaneX}" y="${my + 72}" width="${rightPaneW}" height="24" rx="4" fill="${pal.bgHeader}" />
        <text x="${rightPaneX + 10}" y="${my + 87.5}" font-family="ui-monospace,monospace" font-size="8.6" font-weight="700" fill="${pal.textPrimary}">Code Diff: Lean 4 | HTML | React | Uno | FerroUI</text>
        <text x="${rightPaneX + 10}" y="${my + 114}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.textMuted}">@@ -14,5 +14,9 @@ BoundedCounter.lean</text>
        <rect x="${rightPaneX + 6}" y="${my + 122}" width="${rightPaneW - 12}" height="18" fill="${pal.roseBg}" />
        <text x="${rightPaneX + 12}" y="${my + 134}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.rose}">- def update (s : State) := { s with count := s.count + 1 }</text>
        <rect x="${rightPaneX + 6}" y="${my + 142}" width="${rightPaneW - 12}" height="18" fill="${pal.emeraldBg}" />
        <text x="${rightPaneX + 12}" y="${my + 154}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.emerald}">+ def update (s : State) := { s with count := min s.max (s.count+1) }</text>
        <rect x="${rightPaneX + 6}" y="${my + 164}" width="${rightPaneW - 12}" height="18" fill="${pal.emeraldBg}" />
        <text x="${rightPaneX + 12}" y="${my + 176}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.emerald}">+ def inv_nonneg (s : State) : Prop := 0 ≤ s.count ∧ s.count ≤ s.max</text>
        <rect x="${rightPaneX + 6}" y="${my + 184}" width="${rightPaneW - 12}" height="18" fill="${pal.emeraldBg}" />
        <text x="${rightPaneX + 12}" y="${my + 196}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.emerald}">+ theorem inc_preserves_inv : inv_nonneg s → inv_nonneg (update s) := by omega</text>

        <!-- Property Hunk Table Below Code Diff -->
        <line x1="${rightPaneX}" y1="${my + 220}" x2="${rightPaneX + rightPaneW}" y2="${my + 220}" stroke="${pal.border}" stroke-width="0.9" />
        <text x="${rightPaneX + 10}" y="${my + 236}" font-family="Inter,system-ui,sans-serif" font-size="8.5" font-weight="800" fill="${pal.textMuted}">PROPERTY HUNKS · PER-HUNK STAGE / ACCEPT</text>
        <rect x="${rightPaneX + 8}" y="${my + 244}" width="${rightPaneW - 16}" height="24" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="${rightPaneX + 14}" y="${my + 259}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.amber}">~ maxLimit.initValue: 10 → 25</text>
        <text x="${rightPaneX + rightPaneW - 16}" y="${my + 259}" text-anchor="end" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="700" fill="${pal.accentFocus}">[Stage] [Focus]</text>
        <rect x="${rightPaneX + 8}" y="${my + 273}" width="${rightPaneW - 16}" height="24" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="${rightPaneX + 14}" y="${my + 288}" font-family="ui-monospace,monospace" font-size="8.4" fill="${pal.emerald}">+ inv_nonneg.expr: count &gt;= 0 &amp;&amp; count &lt;= max</text>
        <text x="${rightPaneX + rightPaneW - 16}" y="${my + 288}" text-anchor="end" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="700" fill="${pal.accentFocus}">[Stage] [Focus]</text>

        <!-- Footer Summary Bar -->
        <rect x="${mx}" y="${my + mh - 34}" width="${mw}" height="34" rx="5" fill="${pal.bgHeader}" />
        <line x1="${mx}" y1="${my + mh - 34}" x2="${mx + mw}" y2="${my + mh - 34}" stroke="${pal.border}" stroke-width="1" />
        <text x="${mx + 14}" y="${my + mh - 13}" font-family="ui-monospace,monospace" font-size="8.8" fill="${pal.emerald}">✓ Proof Delta: 0 → 0 errors · +1 Verified Lean 4 Theorem · Unified .patch ready</text>
      </g>`;
      })()
    : '';

  const body = `
  <defs>
    <clipPath id="studioCenterClip">
      <rect x="${centerX}" y="${topH + stageTopH}" width="${centerW}" height="${stageCanvasH}" />
    </clipPath>
  </defs>

  <!-- 1. TOP IDE TOOLBAR (Dense Matte Workstation Chrome) -->
  ${renderStudioTopbarSvg(graph, W, theme, opts.verificationSummary ?? '✓ Verified (0 err)', hl === 'topbar')}

  <!-- 2. LEFT DOCK (Matte Toolbox Surface + 4 Readable Tabs incl. Changes SCM + Single ⋯ Menu) -->
  <g class="studio-left-dock">
    <rect x="0" y="${topH}" width="${leftW}" height="${H - topH}" fill="${toolboxBg}" />
    <line x1="${leftW}" y1="${topH}" x2="${leftW}" y2="${H}" stroke="${pal.borderStrong}" stroke-width="1" />
    ${leftTabs
      .map((t, i) => {
        const tx = 5 + i * 54;
        const active = t.id === leftPanel;
        return `
          <rect x="${tx}" y="${topH + 4}" width="52" height="20" rx="3" fill="${active ? pal.bgSurface : 'transparent'}" stroke="${active ? pal.borderStrong : 'none'}" stroke-width="0.8" />
          <text x="${tx + 26}" y="${topH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="${active ? 700 : 500}" fill="${active ? pal.textPrimary : pal.textMuted}">${t.lbl}</text>`;
      })
      .join('\n')}
    <rect x="${leftW - 23}" y="${topH + 5}" width="18" height="18" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
    <text x="${leftW - 14}" y="${topH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(leftPanel, graph, opts, 6, topH + 26, leftW - 12, 316, 'app_left_top')}
    <text x="12" y="${topH + 357}" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="800" fill="${pal.textMuted}">⚙ INSPECTOR</text>
    ${renderPanelInnerSvg('inspector', graph, opts, 6, topH + 363, leftW - 12, H - topH - 369, 'app_left_bot')}
    ${hl === 'left' ? zoneRing(0, topH, leftW, H - topH) : ''}
  </g>

  <!-- 3. CENTER DOCUMENT STAGE (Primary Work Area + Clean 3-Mode Stage Bar + Compact Bottom HUD) -->
  <g class="studio-center-stage">
    <rect x="${centerX}" y="${topH}" width="${centerW}" height="${stageTopH}" fill="${inspectorBg}" />
    <line x1="${centerX}" y1="${topH + stageTopH}" x2="${centerX + centerW}" y2="${topH + stageTopH}" stroke="${pal.border}" stroke-width="1" />
    <rect x="${centerX + 8}" y="${topH + 4}" width="132" height="20" rx="3" fill="${pal.bgSurface}" stroke="${pal.accentFocus}" stroke-width="1" />
    <text x="${centerX + 17}" y="${topH + 17}" font-family="Inter,system-ui,sans-serif" font-size="9.2" font-weight="700" fill="${pal.textPrimary}">● ${escXml(trunc(graph.title, 16))}</text>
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
    <rect x="${centerX + centerW / 2 - 120}" y="${topH + stageTopH + stageCanvasH - 32}" width="240" height="24" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" filter="url(#nodeShadow)" />
    <text x="${centerX + centerW / 2}" y="${topH + stageTopH + stageCanvasH - 16.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="600" fill="${pal.textPrimary}">Pan   Select   Grid   |   −  100%  +  Fit   |   ⋯</text>
    ${hl === 'center' ? zoneRing(centerX, topH, centerW, stageTopH + stageCanvasH) : ''}
  </g>

  <!-- 4. BOTTOM DOCK (Recessed Console & Debugger + Single ⋯ Menu) -->
  <g class="studio-bottom-dock">
    <rect x="${centerX}" y="${H - bottomH}" width="${centerW}" height="${bottomH}" fill="${inspectorBg}" />
    <line x1="${centerX}" y1="${H - bottomH}" x2="${centerX + centerW}" y2="${H - bottomH}" stroke="${pal.borderStrong}" stroke-width="1" />
    <rect x="${centerX + 8}" y="${H - bottomH + 4}" width="74" height="20" rx="3" fill="${bottomPanel === 'console' ? pal.bgSurface : 'transparent'}" stroke="${bottomPanel === 'console' ? pal.borderStrong : 'none'}" stroke-width="0.8" />
    <text x="${centerX + 45}" y="${H - bottomH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="${bottomPanel === 'console' ? 700 : 500}" fill="${bottomPanel === 'console' ? pal.textPrimary : pal.textMuted}">▤ Console</text>
    <rect x="${centerX + 88}" y="${H - bottomH + 4}" width="70" height="20" rx="3" fill="${bottomPanel === 'debug' ? pal.bgSurface : 'transparent'}" stroke="${bottomPanel === 'debug' ? pal.borderStrong : 'none'}" stroke-width="0.8" />
    <text x="${centerX + 123}" y="${H - bottomH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.6" font-weight="${bottomPanel === 'debug' ? 700 : 500}" fill="${bottomPanel === 'debug' ? pal.textPrimary : pal.textMuted}">⌖ Debug</text>
    <rect x="${centerX + centerW - 26}" y="${H - bottomH + 5}" width="18" height="18" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
    <text x="${centerX + centerW - 17}" y="${H - bottomH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(bottomPanel, graph, opts, centerX + 6, H - bottomH + 26, centerW - 12, bottomH - 32, 'app_bottom')}
    ${hl === 'bottom' ? zoneRing(centerX, H - bottomH, centerW, bottomH) : ''}
  </g>

  <!-- 5. RIGHT DOCK (Matte Inspector/Preview Surface + Readable Tabs + Single ⋯ Menu) -->
  <g class="studio-right-dock">
    <rect x="${W - rightW}" y="${topH}" width="${rightW}" height="${H - topH}" fill="${inspectorBg}" />
    <line x1="${W - rightW}" y1="${topH}" x2="${W - rightW}" y2="${H}" stroke="${pal.borderStrong}" stroke-width="1" />
    ${rightTabs
      .map((t, i) => {
        const tx = W - rightW + 6 + i * 64;
        const active = t.id === rightPanel;
        return `
          <rect x="${tx}" y="${topH + 4}" width="62" height="20" rx="3" fill="${active ? pal.bgSurface : 'transparent'}" stroke="${active ? pal.borderStrong : 'none'}" stroke-width="0.8" />
          <text x="${tx + 31}" y="${topH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="8.2" font-weight="${active ? 700 : 500}" fill="${active ? pal.textPrimary : pal.textMuted}">${t.lbl}</text>`;
      })
      .join('\n')}
    <rect x="${W - 24}" y="${topH + 5}" width="18" height="18" rx="3" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="0.7" />
    <text x="${W - 15}" y="${topH + 17}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textSecondary}">⋯</text>
    ${renderPanelInnerSvg(rightPanel, graph, opts, W - rightW + 6, topH + 26, rightW - 12, 348, 'app_right_top')}
    <text x="${W - rightW + 12}" y="${topH + 389}" font-family="Inter,system-ui,sans-serif" font-size="8.4" font-weight="800" fill="${pal.textMuted}">◷ TIMELINE</text>
    ${renderPanelInnerSvg('monitor', graph, opts, W - rightW + 6, topH + 395, rightW - 12, H - topH - 401, 'app_right_bot')}
    ${hl === 'right' ? zoneRing(W - rightW, topH, rightW, H - topH) : ''}
  </g>

  ${inlineAgentOverlaySvg}
  ${visualDiffOverlaySvg}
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
