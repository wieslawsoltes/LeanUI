import { escapeHtml } from '@leanui/core';

/**
 * LeanUI Industrial Workstation SVG Icon System (16×16 pixel-aligned stroke geometry)
 *
 * Design rules:
 * - Uniform 16×16 viewBox, stroke="currentColor", stroke-width="1.4", round caps & joins.
 * - Subtle structural depth via fill="currentColor" fill-opacity="0.11" on primary enclosures.
 * - Monochrome neutral by default (inherits text color); semantic color applied by CSS only on
 *   active/selected/status states (Rule 10: Industrial Grayscale Design System).
 * - Full 1:1 coverage for all 208 NodeKinds, 8 Template Part kinds, 14 Dock Panels, 10 Module
 *   Kinds, Palette Categories, and all IDE chrome / toolbar / context-menu actions.
 */

export interface IconRenderOptions {
  size?: number;
  className?: string;
  title?: string;
}

const SVG_OPEN = (size: number, cls: string, title?: string): string => {
  const titleAttr = title ? ` role="img" aria-label="${escapeHtml(title)}"` : ' aria-hidden="true"';
  return `<svg class="${escapeHtml(cls)}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"${titleAttr}>`;
};

function wrapSvg(body: string, opts: IconRenderOptions = {}): string {
  const size = opts.size ?? 14;
  const cls = opts.className ? `ui-ico ${opts.className}` : 'ui-ico';
  return `${SVG_OPEN(size, cls, opts.title)}${body}</svg>`;
}

// ============================================================================
// 1. CORE UI & CHROME ICON PRIMITIVES (Toolbar, Menus, Panels, Explorer, Stage)
// ============================================================================

export const UI_ICONS = {
  // Navigation & Editing
  select: `<path d="M3.5 2.5l8.5 5.2-3.7 1.1-1.9 3.7z" fill="currentColor" fill-opacity="0.12"/><path d="M8.4 9.1l2.8 3.6"/>`,
  pan: `<path d="M5.5 8.5V4.2a1 1 0 0 1 2 0v3.3m0-3.8a1 1 0 0 1 2 0v3.8m0-3a1 1 0 0 1 2 0v4.3m0-2.5a1 1 0 0 1 2 0v3.1a4 4 0 0 1-4 4H8a3.8 3.8 0 0 1-3.3-2l-1.5-2.6a1 1 0 0 1 1.7-1l.6.9"/>`,
  plus: `<path d="M8 3v10M3 8h10"/>`,
  minus: `<path d="M3.5 8h9"/>`,
  close: `<path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/>`,
  check: `<path d="M3.2 8.4l3.1 3.1 6.5-6.8"/>`,
  checkCircle: `<circle cx="8" cy="8" r="6" fill="currentColor" fill-opacity="0.1"/><path d="M5.3 8.2l1.8 1.9 3.7-3.9"/>`,
  alertTriangle: `<path d="M8 2.4L14 13H2z" fill="currentColor" fill-opacity="0.11"/><path d="M8 6.3v3.1M8 11.2h.01"/>`,
  errorCircle: `<circle cx="8" cy="8" r="6" fill="currentColor" fill-opacity="0.1"/><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4"/>`,
  infoCircle: `<circle cx="8" cy="8" r="6" fill="currentColor" fill-opacity="0.1"/><path d="M8 7.2v3.6M8 5.1h.01"/>`,
  undo: `<path d="M4.5 6.5H10a3.5 3.5 0 1 1 0 7H7.5"/><path d="M6.8 4L4.2 6.5 6.8 9"/>`,
  redo: `<path d="M11.5 6.5H6a3.5 3.5 0 1 0 0 7h2.5"/><path d="M9.2 4l2.6 2.5L9.2 9"/>`,
  cut: `<circle cx="4.8" cy="11.5" r="1.8"/><circle cx="11.2" cy="11.5" r="1.8"/><path d="M6 10L11.5 3.2M10 10L4.5 3.2"/>`,
  copy: `<rect x="5.5" y="5.5" width="8" height="8" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M10.5 5.5V3.7a1.2 1.2 0 0 0-1.2-1.2H3.7a1.2 1.2 0 0 0-1.2 1.2v5.6a1.2 1.2 0 0 0 1.2 1.2h1.8"/>`,
  paste: `<rect x="3.5" y="3.5" width="9" height="10.5" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M6 3.5V2.7a.7.7 0 0 1 .7-.7h2.6a.7.7 0 0 1 .7.7v.8"/><path d="M6 7.5h4M6 10.2h3"/>`,
  duplicate: `<rect x="2.5" y="2.5" width="7.2" height="7.2" rx="1.2"/><rect x="6.3" y="6.3" width="7.2" height="7.2" rx="1.2" fill="currentColor" fill-opacity="0.12"/>`,
  trash: `<path d="M3 4.5h10M6 4.5V3.2a.7.7 0 0 1 .7-.7h2.6a.7.7 0 0 1 .7.7v1.3"/><path d="M4.2 4.5l.6 8.3a1.2 1.2 0 0 0 1.2 1.1h4a1.2 1.2 0 0 0 1.2-1.1l.6-8.3" fill="currentColor" fill-opacity="0.08"/><path d="M6.8 7v4.5M9.2 7v4.5"/>`,
  pencil: `<path d="M10.8 2.7l2.5 2.5-7.6 7.6-3 .5.5-3z" fill="currentColor" fill-opacity="0.1"/><path d="M9.4 4.1l2.5 2.5"/>`,
  search: `<circle cx="7" cy="7" r="4.5" fill="currentColor" fill-opacity="0.08"/><path d="M10.4 10.4L13.8 13.8"/>`,
  settings: `<circle cx="8" cy="8" r="2.3" fill="currentColor" fill-opacity="0.12"/><path d="M8 2.2v1.4M8 12.4v1.4M2.2 8h1.4M12.4 8h1.4M3.9 3.9l1 1M11.1 11.1l1 1M12.1 3.9l-1 1M4.9 11.1l-1 1"/>`,
  help: `<circle cx="8" cy="8" r="6" fill="currentColor" fill-opacity="0.08"/><path d="M6.2 6.2a1.9 1.9 0 0 1 3.5.9c0 1.2-1.7 1.5-1.7 2.5M8 11.6h.01"/>`,
  keyboard: `<rect x="1.8" y="4" width="12.4" height="8" rx="1.4" fill="currentColor" fill-opacity="0.1"/><path d="M4.2 6.8h.8M6.6 6.8h.8M9 6.8h.8M11.4 6.8h.8M4.6 9.6h6.8"/>`,
  more: `<circle cx="3.5" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="12.5" cy="8" r="1.1" fill="currentColor" stroke="none"/>`,
  chevronDown: `<path d="M4.2 6.2L8 10l3.8-3.8"/>`,
  chevronRight: `<path d="M6.2 4.2L10 8l-3.8 3.8"/>`,
  arrowUp: `<path d="M8 12.5v-9M4.5 6.8L8 3.3l3.5 3.5"/>`,
  arrowDown: `<path d="M8 3.5v9M4.5 9.2L8 12.7l3.5-3.5"/>`,
  arrowLeft: `<path d="M12.5 8h-9M6.8 4.5L3.3 8l3.5 3.5"/>`,
  arrowRight: `<path d="M3.5 8h9M9.2 4.5L12.7 8l-3.5 3.5"/>`,
  arrowUpRight: `<path d="M4.5 11.5l7-7M6.5 4.5h5v5"/>`,
  toFront: `<path d="M8 13V5M5 8l3-3 3 3M3.5 3h9"/>`,
  toBack: `<path d="M8 3v8M5 8l3 3 3-3M3.5 13h9"/>`,
  swap: `<path d="M3 5.5h10M10.5 3L13 5.5 10.5 8M13 10.5H3M5.5 8L3 10.5 5.5 13"/>`,
  refresh: `<path d="M12.8 8A4.8 4.8 0 1 1 11 4.3"/><path d="M12.8 2.8v2.5h-2.5"/>`,
  maximize: `<path d="M9.5 2.5h4v4M13.5 2.5L9.2 6.8M6.5 13.5h-4v-4M2.5 13.5l4.3-4.3"/>`,
  fit: `<path d="M2.5 5.5V3.5a1 1 0 0 1 1-1h2M10.5 2.5h2a1 1 0 0 1 1 1v2M13.5 10.5v2a1 1 0 0 1-1 1h-2M5.5 13.5h-2a1 1 0 0 1-1-1v-2"/><rect x="5.5" y="5.5" width="5" height="5" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  lock: `<rect x="3.5" y="7" width="9" height="6.5" rx="1.2" fill="currentColor" fill-opacity="0.12"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/>`,
  unlock: `<rect x="3.5" y="7" width="9" height="6.5" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 4.8-1"/>`,
  eye: `<path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4-6.2-4-6.2-4z" fill="currentColor" fill-opacity="0.08"/><circle cx="8" cy="8" r="1.8"/>`,
  crosshair: `<circle cx="8" cy="8" r="4.8"/><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/>`,

  // Layout, Alignment, Grid & Panels
  grid: `<rect x="2.5" y="2.5" width="4.4" height="4.4" rx="0.8" fill="currentColor" fill-opacity="0.1"/><rect x="9.1" y="2.5" width="4.4" height="4.4" rx="0.8" fill="currentColor" fill-opacity="0.1"/><rect x="2.5" y="9.1" width="4.4" height="4.4" rx="0.8" fill="currentColor" fill-opacity="0.1"/><rect x="9.1" y="9.1" width="4.4" height="4.4" rx="0.8" fill="currentColor" fill-opacity="0.1"/>`,
  guides: `<path d="M3 2v12M13 2v12M2 4.5h12M2 11.5h12" stroke-opacity="0.55"/><rect x="5" y="5.5" width="6" height="5" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  layout: `<rect x="2" y="2.2" width="12" height="11.6" rx="1.3" fill="currentColor" fill-opacity="0.08"/><path d="M2 5.6h12M6.2 5.6v8.2"/>`,
  splitView: `<rect x="2" y="2.5" width="12" height="11" rx="1.3" fill="currentColor" fill-opacity="0.08"/><path d="M8 2.5v11"/>`,
  sidebarLeft: `<rect x="2" y="2.5" width="12" height="11" rx="1.3"/><rect x="2" y="2.5" width="4.2" height="11" rx="1" fill="currentColor" fill-opacity="0.18"/>`,
  sidebarRight: `<rect x="2" y="2.5" width="12" height="11" rx="1.3"/><rect x="9.8" y="2.5" width="4.2" height="11" rx="1" fill="currentColor" fill-opacity="0.18"/>`,
  layers: `<path d="M8 2.2L14 5.4 8 8.6 2 5.4z" fill="currentColor" fill-opacity="0.14"/><path d="M2 8.4L8 11.6 14 8.4M2 11.2L8 14.2 14 11.2"/>`,
  groupBox: `<rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.4" stroke-dasharray="2.4 1.6" fill="currentColor" fill-opacity="0.06"/><rect x="4.6" y="4.6" width="3" height="3" rx="0.5"/><rect x="8.4" y="8.4" width="3" height="3" rx="0.5"/>`,
  ungroup: `<rect x="2.2" y="2.2" width="5.2" height="5.2" rx="0.8"/><rect x="8.6" y="8.6" width="5.2" height="5.2" rx="0.8"/><path d="M10.5 4.2l2 2M12.5 4.2l-2 2"/>`,
  alignLeft: `<path d="M2.5 2v12"/><rect x="4.8" y="4" width="8.5" height="2.8" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="4.8" y="9.2" width="5.5" height="2.8" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  alignCenterH: `<path d="M8 2v12"/><rect x="3.2" y="4" width="9.6" height="2.8" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="4.8" y="9.2" width="6.4" height="2.8" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  alignRight: `<path d="M13.5 2v12"/><rect x="2.7" y="4" width="8.5" height="2.8" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="5.7" y="9.2" width="5.5" height="2.8" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  alignTop: `<path d="M2 2.5h12"/><rect x="4" y="4.8" width="2.8" height="8.5" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="9.2" y="4.8" width="2.8" height="5.5" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  alignMiddleV: `<path d="M2 8h12"/><rect x="4" y="3.2" width="2.8" height="9.6" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="9.2" y="4.8" width="2.8" height="6.4" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  alignBottom: `<path d="M2 13.5h12"/><rect x="4" y="2.7" width="2.8" height="8.5" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="9.2" y="5.7" width="2.8" height="5.5" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  distH: `<path d="M2.5 2.5v11M13.5 2.5v11"/><rect x="6.4" y="4.5" width="3.2" height="7" rx="0.6" fill="currentColor" fill-opacity="0.15"/>`,
  distV: `<path d="M2.5 2.5h11M2.5 13.5h11"/><rect x="4.5" y="6.4" width="7" height="3.2" rx="0.6" fill="currentColor" fill-opacity="0.15"/>`,

  // Files, Folders, Export, Devices, Media Transport
  folder: `<path d="M2 4.2a1.2 1.2 0 0 1 1.2-1.2h3.1l1.4 1.5h5.1A1.2 1.2 0 0 1 14 5.7v6.6a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.3z" fill="currentColor" fill-opacity="0.12"/>`,
  folderOpen: `<path d="M2 4.2a1.2 1.2 0 0 1 1.2-1.2h3l1.3 1.4h4.7a1 1 0 0 1 1 1V7H3.3L2 12.2z"/><path d="M2.3 12.5l1.3-5.5h10.8l-1.3 5.5a1 1 0 0 1-1 .8H3.2a.9.9 0 0 1-.9-.8z" fill="currentColor" fill-opacity="0.14"/>`,
  folderPlus: `<path d="M2 4.2a1.2 1.2 0 0 1 1.2-1.2h3l1.3 1.4h5.3A1.2 1.2 0 0 1 14 5.6v6.7a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.3z" fill="currentColor" fill-opacity="0.1"/><path d="M8 7v4M6 9h4"/>`,
  file: `<path d="M4 2.2h5.2L12.5 5.5v8.3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3.2a1 1 0 0 1 1-1z" fill="currentColor" fill-opacity="0.1"/><path d="M9 2.2v3.5h3.5"/>`,
  fileCode: `<path d="M4 2.2h5.2L12.5 5.5v8.3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3.2a1 1 0 0 1 1-1z" fill="currentColor" fill-opacity="0.08"/><path d="M6.4 8.2L5 9.6 6.4 11M9.6 8.2L11 9.6 9.6 11"/>`,
  book: `<path d="M2.5 3.2A1.8 1.8 0 0 1 4.3 2h9.2v11.5H4.3a1.8 1.8 0 0 0-1.8 1.5z" fill="currentColor" fill-opacity="0.1"/><path d="M2.5 13.5A1.5 1.5 0 0 1 4 12h9.5M5.5 5.2h5M5.5 7.8h3.5"/>`,
  download: `<path d="M8 2.5v7.5M5 7.2L8 10.2l3-3M2.8 12.8h10.4"/>`,
  upload: `<path d="M8 10.2V2.7M5 5.5L8 2.5l3 3M2.8 12.8h10.4"/>`,
  packageBox: `<path d="M8 2L13.6 5.1v5.8L8 14 2.4 10.9V5.1z" fill="currentColor" fill-opacity="0.1"/><path d="M2.4 5.1L8 8.2l5.6-3.1M8 8.2V14"/>`,
  archive: `<rect x="2.2" y="2.5" width="11.6" height="3" rx="0.8" fill="currentColor" fill-opacity="0.14"/><path d="M3.2 5.5v7a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1v-7"/><path d="M6.5 8.8h3"/>`,
  save: `<path d="M3 2.5h8.2l2.3 2.3V13a.8.8 0 0 1-.8.8H3.3a.8.8 0 0 1-.8-.8V3.3a.8.8 0 0 1 .5-.8z" fill="currentColor" fill-opacity="0.1"/><path d="M5 2.5v3.5h5V2.5M5 13.5V9.2h6v4.3"/>`,
  diff: `<rect x="2.2" y="2.5" width="5" height="11" rx="0.8" fill="currentColor" fill-opacity="0.08"/><rect x="8.8" y="2.5" width="5" height="11" rx="0.8" fill="currentColor" fill-opacity="0.08"/><path d="M4.7 6.2v3M3.2 7.7h3M9.8 7.7h3"/>`,
  imageExport: `<rect x="2" y="2.8" width="12" height="10.4" rx="1.3" fill="currentColor" fill-opacity="0.08"/><circle cx="5.4" cy="6" r="1.1"/><path d="M2.5 11.8l3.2-3.2 2.4 2.2 2.2-2.2 3.2 3.2"/>`,
  desktop: `<rect x="1.8" y="2.5" width="12.4" height="8.4" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M5.5 13.5h5M8 10.9v2.6"/>`,
  tablet: `<rect x="3" y="1.8" width="10" height="12.4" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M7.3 12.2h1.4"/>`,
  mobile: `<rect x="4.5" y="1.8" width="7" height="12.4" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M7.2 12.2h1.6"/>`,
  play: `<path d="M4.5 3.2L12.8 8l-8.3 4.8z" fill="currentColor" fill-opacity="0.16"/>`,
  pause: `<rect x="4" y="3.2" width="2.8" height="9.6" rx="0.6" fill="currentColor" fill-opacity="0.15"/><rect x="9.2" y="3.2" width="2.8" height="9.6" rx="0.6" fill="currentColor" fill-opacity="0.15"/>`,
  stepFirst: `<path d="M3.5 3.5v9M12.2 3.8L6.2 8l6 4.2z" fill="currentColor" fill-opacity="0.14"/>`,
  stepPrev: `<path d="M11.2 3.6L5 8l6.2 4.4z" fill="currentColor" fill-opacity="0.14"/>`,
  stepNext: `<path d="M4.8 3.6L11 8l-6.2 4.4z" fill="currentColor" fill-opacity="0.14"/>`,
  stepLast: `<path d="M12.5 3.5v9M3.8 3.8L9.8 8l-6 4.2z" fill="currentColor" fill-opacity="0.14"/>`,

  // Domain & IDE Panel Icons
  solution: `<rect x="2" y="2" width="5" height="5" rx="0.9" fill="currentColor" fill-opacity="0.14"/><rect x="9" y="2" width="5" height="5" rx="0.9"/><rect x="2" y="9" width="5" height="5" rx="0.9"/><rect x="9" y="9" width="5" height="5" rx="0.9" fill="currentColor" fill-opacity="0.14"/>`,
  palette: `<path d="M8 2L13.5 5.2v5.6L8 14 2.5 10.8V5.2z" fill="currentColor" fill-opacity="0.12"/><circle cx="8" cy="8" r="2"/>`,
  inspector: `<path d="M3 4.5h10M3 8h10M3 11.5h10"/><circle cx="5.5" cy="4.5" r="1.4" fill="var(--bg-surface, #fff)"/><circle cx="10.5" cy="8" r="1.4" fill="var(--bg-surface, #fff)"/><circle cx="6.5" cy="11.5" r="1.4" fill="var(--bg-surface, #fff)"/>`,
  timeline: `<circle cx="8" cy="8" r="5.8" fill="currentColor" fill-opacity="0.09"/><path d="M8 4.8V8l2.5 1.7"/>`,
  debug: `<circle cx="8" cy="8.5" r="3.6" fill="currentColor" fill-opacity="0.12"/><path d="M6.2 4.8a2 2 0 0 1 3.6 0M2.2 7.5h2.2M11.6 7.5h2.2M2.6 11l2-1M13.4 11l-2-1M8 5v7"/>`,
  proof: `<path d="M8 2L13 4.2v3.6c0 3.2-2.1 5.4-5 6.4-2.9-1-5-3.2-5-6.4V4.2z" fill="currentColor" fill-opacity="0.11"/><path d="M5.7 8.2l1.6 1.6 3.2-3.4"/>`,
  leanLambda: `<path d="M4.2 3.2h2.1l4.8 9.6h1.2M7.5 8.1L4.2 12.8"/>`,
  htmlCode: `<path d="M5.4 4.5L2.2 8l3.2 3.5M10.6 4.5L13.8 8l-3.2 3.5M9.1 3.2L6.9 12.8"/>`,
  reactAtom: `<circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none"/><ellipse cx="8" cy="8" rx="6" ry="2.4"/><ellipse cx="8" cy="8" rx="6" ry="2.4" transform="rotate(60 8 8)"/><ellipse cx="8" cy="8" rx="6" ry="2.4" transform="rotate(120 8 8)"/>`,
  unoBolt: `<path d="M9.2 2L3.5 8.8h4.2L6.8 14l5.7-6.8H8.3z" fill="currentColor" fill-opacity="0.14"/>`,
  rustGear: `<circle cx="8" cy="8" r="4.2" fill="currentColor" fill-opacity="0.1"/><circle cx="8" cy="8" r="1.6"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4"/>`,
  console: `<rect x="2" y="2.8" width="12" height="10.4" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M4.6 6.2L6.8 8l-2.2 1.8M8.2 10h3.2"/>`,
  agent: `<rect x="2.5" y="4" width="11" height="8.5" rx="2" fill="currentColor" fill-opacity="0.1"/><path d="M8 2v2M5.8 8h.01M10.2 8h.01M6.2 10.4h3.6"/>`,
  sparkle: `<path d="M8 2.2l1.2 4.1L13.3 7.5 9.2 8.7 8 12.8 6.8 8.7 2.7 7.5l4.1-1.2z" fill="currentColor" fill-opacity="0.14"/>`,
  graph: `<circle cx="3.8" cy="4.2" r="1.8" fill="currentColor" fill-opacity="0.14"/><circle cx="12.2" cy="4.2" r="1.8" fill="currentColor" fill-opacity="0.14"/><circle cx="8" cy="12" r="1.8" fill="currentColor" fill-opacity="0.14"/><path d="M5.4 5.1l2 5.2M10.6 5.1l-2 5.2M5.6 4.2h4.8"/>`,
  workflow: `<rect x="2" y="3" width="4.2" height="3.6" rx="0.8" fill="currentColor" fill-opacity="0.12"/><rect x="9.8" y="9.4" width="4.2" height="3.6" rx="0.8" fill="currentColor" fill-opacity="0.12"/><path d="M6.2 4.8H11a1 1 0 0 1 1 1v3.6M9.8 11.2H5a1 1 0 0 1-1-1V6.6"/>`,
  template: `<rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.4" stroke-dasharray="2.5 1.5" fill="currentColor" fill-opacity="0.08"/><path d="M8 5l3 3-3 3-3-3z" fill="currentColor" fill-opacity="0.15"/>`,
  database: `<ellipse cx="8" cy="4" rx="5.2" ry="1.9" fill="currentColor" fill-opacity="0.14"/><path d="M2.8 4v8c0 1.1 2.3 2 5.2 2s5.2-.9 5.2-2V4"/><path d="M2.8 8c0 1.1 2.3 2 5.2 2s5.2-.9 5.2-2"/>`,
  cube3d: `<path d="M8 2l5.5 3.1v5.8L8 14 2.5 10.9V5.1z" fill="currentColor" fill-opacity="0.11"/><path d="M2.5 5.1L8 8.2l5.5-3.1M8 8.2V14"/>`,
  atom: `<circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/><ellipse cx="8" cy="8" rx="5.8" ry="2.3" transform="rotate(35 8 8)"/><ellipse cx="8" cy="8" rx="5.8" ry="2.3" transform="rotate(-35 8 8)"/>`,
  functionFx: `<path d="M5.2 13.2l1.6-9a1.8 1.8 0 0 1 2.8-1M4.2 7.5h3.8M9.5 8.8l3 4M12.5 8.8l-3 4"/>`,
  wire: `<circle cx="3" cy="11.5" r="1.5" fill="currentColor" fill-opacity="0.15"/><circle cx="13" cy="4.5" r="1.5" fill="currentColor" fill-opacity="0.15"/><path d="M4.5 11.5C8 11.5 8 4.5 11.5 4.5"/>`,
  bookmark: `<path d="M4 2.5h8v11.3L8 11l-4 2.8z" fill="currentColor" fill-opacity="0.12"/>`,
  star: `<path d="M8 2.2l1.8 3.6 4 .6-2.9 2.8.7 4L8 11.3 4.4 13.2l.7-4-2.9-2.8 4-.6z" fill="currentColor" fill-opacity="0.12"/>`,
  tag: `<path d="M2.5 8.5V3.5a1 1 0 0 1 1-1h5l5 5-5 5-5-5z" fill="currentColor" fill-opacity="0.1"/><circle cx="5.8" cy="5.8" r="0.9" fill="currentColor" stroke="none"/>`,
  compass: `<circle cx="8" cy="8" r="5.8" fill="currentColor" fill-opacity="0.08"/><path d="M10.6 5.4L9 9l-3.6 1.6L7 7z" fill="currentColor" fill-opacity="0.18"/>`,
  document: `<path d="M3.5 2.2h6.2L12.8 5.3v8.5a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V3.2a1 1 0 0 1 1-1z" fill="currentColor" fill-opacity="0.09"/><path d="M9.5 2.2v3.2h3.3M5 8h6M5 10.6h4.2"/>`,
  waveform: `<path d="M2 8h2l1.3-4.2 1.8 8.4 1.8-6.4 1.4 3.4 1.2-1.2H14"/>`,
  film: `<rect x="2" y="2.8" width="12" height="10.4" rx="1.2" fill="currentColor" fill-opacity="0.09"/><path d="M4.8 2.8v10.4M11.2 2.8v10.4M2 6h2.8M2 10h2.8M11.2 6H14M11.2 10H14"/>`,
  ribbonUi: `<rect x="1.8" y="2.5" width="12.4" height="11" rx="1.2" fill="currentColor" fill-opacity="0.08"/><path d="M1.8 5.5h12.4M1.8 9.2h12.4M5.6 2.5v3M9.5 2.5v3"/>`,
  factory: `<path d="M2 13.5V7l3.5 2V7l3.5 2V3.5h3.5l1.5 10z" fill="currentColor" fill-opacity="0.11"/><path d="M5.5 11.2h1.2M8.8 11.2h1.2"/>`,
  gpuChip: `<rect x="4" y="4" width="8" height="8" rx="1.2" fill="currentColor" fill-opacity="0.14"/><path d="M6 1.8v2.2M10 1.8v2.2M6 12v2.2M10 12v2.2M1.8 6h2.2M1.8 10h2.2M12 6h2.2M12 10h2.2"/>`,
  matrix: `<path d="M4.5 2.5H2.8v11h1.7M11.5 2.5h1.7v11h-1.7"/><circle cx="6.2" cy="5.8" r="0.8" fill="currentColor" stroke="none"/><circle cx="9.8" cy="5.8" r="0.8" fill="currentColor" stroke="none"/><circle cx="6.2" cy="10.2" r="0.8" fill="currentColor" stroke="none"/><circle cx="9.8" cy="10.2" r="0.8" fill="currentColor" fill-opacity="0.4" stroke="none"/>`,
  penTool: `<path d="M8.5 2.5l5 5-6.2 6.2-4.8-1.2 1.2-4.8z" fill="currentColor" fill-opacity="0.11"/><path d="M2.5 12.5l3.6-3.6"/><circle cx="7.4" cy="7.6" r="1"/>`,
  frameArtboard: `<path d="M4.8 1.8v12.4M11.2 1.8v12.4M1.8 4.8h12.4M1.8 11.2h12.4"/><rect x="4.8" y="4.8" width="6.4" height="6.4" fill="currentColor" fill-opacity="0.1"/>`,
  componentMaster: `<path d="M8 2.2l2.2 2.2L8 6.6 5.8 4.4zM13.8 8l-2.2 2.2L9.4 8l2.2-2.2zM8 13.8l-2.2-2.2L8 9.4l2.2 2.2zM2.2 8l2.2-2.2L6.6 8 4.4 10.2z" fill="currentColor" fill-opacity="0.16"/>`,
  componentInst: `<path d="M8 2.2L13.8 8 8 13.8 2.2 8z" fill="currentColor" fill-opacity="0.1"/>`,
  textT: `<path d="M3.2 4.2V3h9.6v1.2M8 3v10M5.8 13h4.4"/>`,
  rectShape: `<rect x="2.5" y="3.5" width="11" height="9" rx="1.2" fill="currentColor" fill-opacity="0.12"/>`,
  ellipseShape: `<ellipse cx="8" cy="8" rx="5.5" ry="4.4" fill="currentColor" fill-opacity="0.12"/>`,
  chartBar: `<path d="M2.2 13.2h11.6"/><rect x="3.5" y="8" width="2.2" height="5.2" rx="0.4" fill="currentColor" fill-opacity="0.15"/><rect x="6.9" y="4.8" width="2.2" height="8.4" rx="0.4" fill="currentColor" fill-opacity="0.15"/><rect x="10.3" y="6.6" width="2.2" height="6.6" rx="0.4" fill="currentColor" fill-opacity="0.15"/>`,
  chartLine: `<path d="M2.2 13.2h11.6M2.2 2.8v10.4"/><path d="M3.8 10.6l2.8-3.4 2.4 1.8 3.6-4.8"/>`,
  tableGrid: `<rect x="2" y="2.8" width="12" height="10.4" rx="1.2" fill="currentColor" fill-opacity="0.08"/><path d="M2 6h12M2 9.6h12M6.2 6v7.2M10.2 6v7.2"/>`,
  formCheck: `<rect x="2.5" y="2.5" width="11" height="11" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M5.2 8.2l1.8 1.8 3.8-4"/>`,
  sigma: `<path d="M11.8 3.2H4.4L9 8l-4.6 4.8h7.4"/>`,
  gitBranch: `<circle cx="4.5" cy="3.5" r="1.6" fill="currentColor" fill-opacity="0.16"/><circle cx="4.5" cy="12.5" r="1.6" fill="currentColor" fill-opacity="0.16"/><circle cx="11.5" cy="5.5" r="1.6" fill="currentColor" fill-opacity="0.16"/><path d="M4.5 5.1v5.8M11.5 7.1c0 2.5-2.2 3.4-7 3.4"/>`,
  gitCommit: `<circle cx="8" cy="8" r="2.6" fill="currentColor" fill-opacity="0.16"/><path d="M1.8 8h3.6M10.6 8h3.6"/>`,
  gitMerge: `<circle cx="4.5" cy="3.5" r="1.6" fill="currentColor" fill-opacity="0.16"/><circle cx="4.5" cy="12.5" r="1.6" fill="currentColor" fill-opacity="0.16"/><circle cx="11.5" cy="10.5" r="1.6" fill="currentColor" fill-opacity="0.16"/><path d="M4.5 5.1v5.8M4.5 5.5c0 2.6 2.5 5 5.4 5"/>`,
  gitCompare: `<circle cx="4" cy="4" r="1.5" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="12" r="1.5" fill="currentColor" fill-opacity="0.14"/><path d="M4 5.5v6.5M12 10.5V4M9.8 5.8L12 3.6l2.2 2.2M6.2 10.2L4 12.4l-2.2-2.2"/>`,
  gitStash: `<rect x="2.2" y="3" width="11.6" height="3.2" rx="0.8" fill="currentColor" fill-opacity="0.14"/><path d="M3.2 6.2v6.2a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1V6.2"/><path d="M8 8v3.6M6.4 10L8 11.6 9.6 10"/>`,
  wandFix: `<path d="M2.5 13.5l7.2-7.2M8.4 5l2.6 2.6M11 2.2v1.6M13.8 5h-1.6M6.4 2.4l.8 1.2M13.2 9.4l-1.2-.8"/>`
} as const;

export type UiIconName = keyof typeof UI_ICONS;

export function renderIcon(name: UiIconName, opts?: IconRenderOptions): string {
  return wrapSvg(UI_ICONS[name], opts);
}

// ============================================================================
// 2. COMPLETE 208 NODE-KIND SVG ICON REGISTRY (1:1 Technical Recognition)
// ============================================================================

const NODE_KIND_SVG: Record<string, string> = {
  // --- Control Template Scope Nodes ---
  tpl_prop: `<rect x="2.2" y="4" width="11.6" height="8" rx="1.4" fill="currentColor" fill-opacity="0.1"/><circle cx="5.5" cy="8" r="1.3"/><path d="M8.5 8h3.2"/>`,
  tpl_resource: `<path d="M8 2.2l5.2 3v5.6L8 13.8l-5.2-3V5.2z" fill="currentColor" fill-opacity="0.11"/><circle cx="8" cy="8" r="1.8"/>`,
  tpl_part: `<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="1.4" stroke-dasharray="2.4 1.6" fill="currentColor" fill-opacity="0.08"/><rect x="5.2" y="5.2" width="5.6" height="5.6" rx="0.8"/>`,
  tpl_trigger: `<path d="M9.4 2.2L4 8.6h4l-.8 5.2L12.6 7.4h-4z" fill="currentColor" fill-opacity="0.14"/>`,
  tpl_root: `<rect x="2" y="2.2" width="12" height="11.6" rx="1.4" fill="currentColor" fill-opacity="0.12"/><path d="M2 5.4h12M5 8.8h6"/>`,

  // --- Lean 4 Proof Language ---
  lean_type: `<path d="M3 4.2h10M8 4.2v8.8M5.2 13h5.6" /><path d="M3.2 4.2L2.4 6M12.8 4.2l.8 1.8"/>`,
  lean_def: UI_ICONS.leanLambda,
  lean_theorem: `<path d="M3.2 2.8v10.4M3.2 8h4.2"/><path d="M8.4 8.4l1.7 1.7 3.4-3.8"/>`,
  lean_tactic: `<path d="M2.8 4.2h7.6M2.8 8h5.8M2.8 11.8h4.2"/><path d="M10.8 6.8l2.5 2.5-2.5 2.5"/>`,
  lean_axiom_atom: `<path d="M3.5 2.8v10.4M3.5 8h6.2"/><circle cx="12" cy="8" r="1.8" fill="currentColor" fill-opacity="0.18"/>`,

  // --- Domain Models, ORM, Services, DI/IoC & Mocks ---
  domain_entity: `<path d="M8 2L13.5 5v6L8 14 2.5 11V5z" fill="currentColor" fill-opacity="0.12"/><path d="M5.5 6.8h5M5.5 9.4h3.5"/>`,
  domain_field: `<rect x="2.2" y="5" width="11.6" height="6" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M5.2 8h5.6M5.2 5v6"/>`,
  db_mapping: `<ellipse cx="5.2" cy="4.8" rx="3" ry="1.3" fill="currentColor" fill-opacity="0.12"/><path d="M2.2 4.8v6.2c0 .7 1.3 1.3 3 1.3s3-.6 3-1.3V4.8"/><path d="M9.6 8h4.2M11.8 6l2 2-2 2"/>`,
  db_column: `<rect x="4.5" y="2.2" width="7" height="11.6" rx="1.1" fill="currentColor" fill-opacity="0.1"/><path d="M4.5 5.6h7M4.5 9h7"/>`,
  service_contract: `<path d="M3.5 2.2h7l2.5 2.5v9.1H3.5z" fill="currentColor" fill-opacity="0.09"/><path d="M5.6 6.8h4.8M5.6 9.5h4.8M5.6 12h2.8"/>`,
  service_class: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M2.2 5.8h11.6M5.4 8.6l1.8 1.5-1.8 1.5M8.4 10.6h2.6"/>`,
  service_method: UI_ICONS.functionFx,
  di_container: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.5" fill="currentColor" fill-opacity="0.09"/><circle cx="5.5" cy="8" r="1.6"/><circle cx="10.5" cy="8" r="1.6"/><path d="M7.1 8h1.8"/>`,
  di_binding: `<circle cx="3.5" cy="8" r="1.7" fill="currentColor" fill-opacity="0.14"/><circle cx="12.5" cy="8" r="1.7" fill="currentColor" fill-opacity="0.14"/><path d="M5.2 8h5.6M9 6l2 2-2 2"/>`,
  di_module: `<path d="M8 2.2l5 2.8v6L8 13.8l-5-2.8V5z" fill="currentColor" fill-opacity="0.1"/><circle cx="8" cy="8" r="1.6"/>`,
  mock_service: `<rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.3" stroke-dasharray="2.4 1.5" fill="currentColor" fill-opacity="0.08"/><path d="M5.2 6.8h5.6M5.2 9.5h3.6"/>`,
  mock_stub: `<circle cx="8" cy="8" r="5.2" stroke-dasharray="2.3 1.5" fill="currentColor" fill-opacity="0.08"/><path d="M6.2 8h3.6M8 6.2v3.6"/>`,

  // --- Data Sources, Visual Schemas & Custom DBs ---
  datasource: UI_ICONS.database,
  data_query: `<path d="M2.4 3h11.2L9.4 8v4.8l-2.8-1.4V8z" fill="currentColor" fill-opacity="0.12"/>`,
  schema_field: `<rect x="2.2" y="4.2" width="11.6" height="7.6" rx="1.1" fill="currentColor" fill-opacity="0.1"/><path d="M6.2 4.2v7.6M8.4 8h3.4"/>`,
  schema_relation: `<circle cx="3.5" cy="4.5" r="1.6"/><circle cx="12.5" cy="11.5" r="1.6"/><path d="M5.1 4.5H8v7h2.9"/>`,
  schema_index: `<path d="M5.8 7.5a2.6 2.6 0 1 1 2.1 2.5L6.5 11.4H5.2v1.3H3.8v1.1H2.4v-1.8l3.4-3.4z" fill="currentColor" fill-opacity="0.12"/><circle cx="10.4" cy="5.5" r="1"/>`,
  data_seed: `<path d="M8 13.5V7.5"/><path d="M8 8.2C8 5.2 5.4 3.5 3 4c.2 2.6 2.1 4.4 5 4.2z" fill="currentColor" fill-opacity="0.14"/><path d="M8 7.4C8 4.4 10.6 2.7 13 3.2c-.2 2.6-2.1 4.4-5 4.2z" fill="currentColor" fill-opacity="0.14"/>`,
  data_schema: UI_ICONS.tableGrid,
  custom_datasource: `<ellipse cx="8" cy="3.8" rx="5" ry="1.8" fill="currentColor" fill-opacity="0.14"/><path d="M3 3.8v8.2c0 1 2.2 1.8 5 1.8s5-.8 5-1.8V3.8"/><path d="M6 8.5h4M8 6.5v4"/>`,
  data_migration: `<path d="M3 4.8h7.5L8.3 2.6M13 11.2H5.5l2.2 2.2"/><path d="M3 8h10"/>`,
  db_workbench: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M2 5.8h12M6 5.8v7.8M8 8.6h4M8 11h3"/>`,
  query_op_atom: `<path d="M2.6 3.4h10.8L9.6 7.8v3.8l-3.2 1.6V7.8z" fill="currentColor" fill-opacity="0.12"/><circle cx="12.5" cy="12" r="1.4"/>`,

  // --- ViewModel, Logic & Proof Rules ---
  state: `<rect x="2.6" y="3.4" width="10.8" height="9.2" rx="1.6" fill="currentColor" fill-opacity="0.12"/><circle cx="6.2" cy="8" r="1.5" fill="currentColor" stroke="none"/><path d="M9.2 8h2.2"/>`,
  collection: `<rect x="2.2" y="2.6" width="11.6" height="2.8" rx="0.7" fill="currentColor" fill-opacity="0.12"/><rect x="2.2" y="6.6" width="11.6" height="2.8" rx="0.7" fill="currentColor" fill-opacity="0.12"/><rect x="2.2" y="10.6" width="11.6" height="2.8" rx="0.7" fill="currentColor" fill-opacity="0.12"/>`,
  computed: UI_ICONS.sigma,
  predicate: `<path d="M8 2.4L13.6 8 8 13.6 2.4 8z" fill="currentColor" fill-opacity="0.12"/><path d="M6.4 8l1.2 1.2 2.3-2.5"/>`,
  action: `<path d="M9.4 2L3.6 8.6h4L6.6 14l5.8-6.6h-4z" fill="currentColor" fill-opacity="0.15"/>`,
  state_machine: `<circle cx="4.2" cy="8" r="2.2" fill="currentColor" fill-opacity="0.14"/><circle cx="11.8" cy="8" r="2.2" fill="currentColor" fill-opacity="0.14"/><path d="M6.4 6.8c1-1.3 2.2-1.3 3.2 0M9.6 9.2c-1 1.3-2.2 1.3-3.2 0"/>`,
  fsm_state_atom: `<circle cx="8" cy="8" r="5" fill="currentColor" fill-opacity="0.1"/><circle cx="8" cy="8" r="2.6"/>`,
  validator: UI_ICONS.proof,
  invariant: `<path d="M8 2.2L13 4.3v3.5c0 3-2 5.2-5 6.2-3-1-5-3.2-5-6.2V4.3z" fill="currentColor" fill-opacity="0.12"/><path d="M6 7.5h4M6 9.8h4"/>`,
  proof_rule: `<path d="M2.5 8h11M5 4.8h6M5.6 11.4h4.8"/>`,
  effect: `<path d="M2.6 8c1.4-2.8 3.2-2.8 4.6 0s3.2 2.8 4.6 0M11.6 6.2l2 1.8-2 1.8"/>`,
  subprogram: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.4" fill="currentColor" fill-opacity="0.09"/><rect x="4.5" y="5" width="7" height="6" rx="0.9" fill="currentColor" fill-opacity="0.12"/><path d="M9 7l2-2"/>`,

  // --- Design Resources & Templated Controls ---
  style: `<circle cx="6.2" cy="6.2" r="3.2" fill="currentColor" fill-opacity="0.14"/><circle cx="9.8" cy="9.8" r="3.2" fill="currentColor" fill-opacity="0.08"/>`,
  style_prop_atom: `<path d="M3.2 12.8l3.5-9.6h2.6l3.5 9.6M4.7 9.4h6.6"/>`,
  resource: UI_ICONS.book,
  control_template: UI_ICONS.template,
  templated_control: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.4" fill="currentColor" fill-opacity="0.1"/><path d="M8 5.2L10.8 8 8 10.8 5.2 8z"/>`,

  // --- Live Canvas Previews, Routing & Modules ---
  app_preview: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.4" fill="currentColor" fill-opacity="0.09"/><path d="M2 5.4h12"/><path d="M6.8 7.5l3.2 1.9-3.2 1.9z" fill="currentColor" fill-opacity="0.22"/>`,
  template_preview: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.4" stroke-dasharray="2.4 1.5" fill="currentColor" fill-opacity="0.09"/><path d="M6.8 6.4l3.4 2-3.4 2z" fill="currentColor" fill-opacity="0.2"/>`,
  module_ref: `<rect x="2.2" y="3.2" width="11.6" height="9.6" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M6 10.2l4.2-4.2M7 6h3.2v3.2"/>`,
  group: UI_ICONS.groupBox,
  reroute: `<circle cx="8" cy="8" r="2.6" fill="currentColor" fill-opacity="0.2"/><path d="M2 8h3.4M10.6 8H14"/>`,
  portal_out: `<circle cx="6.2" cy="8" r="3.5" fill="currentColor" fill-opacity="0.12"/><path d="M9.7 8H14M12 5.8L14.2 8 12 10.2"/>`,
  portal_in: `<circle cx="9.8" cy="8" r="3.5" fill="currentColor" fill-opacity="0.12"/><path d="M2 8h4.3M4.2 5.8L6.4 8 4.2 10.2"/>`,

  // --- Navigation, Docking & Tabbed Views ---
  nav_rail: UI_ICONS.sidebarLeft,
  navbar: `<rect x="2" y="3" width="12" height="10" rx="1.2" fill="currentColor" fill-opacity="0.08"/><rect x="2" y="3" width="12" height="3.2" rx="1" fill="currentColor" fill-opacity="0.18"/>`,
  command_bar: `<rect x="1.8" y="4.5" width="12.4" height="7" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M4.2 8h1.8M7.4 8h1.8M10.6 8h1.2"/>`,
  dock_layout: `<rect x="2" y="2.2" width="12" height="11.6" rx="1.3" fill="currentColor" fill-opacity="0.08"/><path d="M5.5 2.2v11.6M5.5 9.6H14"/>`,
  dock_pane: `<rect x="2.2" y="2.4" width="11.6" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M2.2 5.4h11.6M10.8 3.9h1.2"/>`,
  tab_view: `<path d="M2 5.5V3.5a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1v2h6.5v7.3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" fill="currentColor" fill-opacity="0.1"/><path d="M2 5.5h12"/>`,
  tab_page: `<path d="M2.2 4.6V3.4a.9.9 0 0 1 .9-.9h4l1 2.1h4.8a.9.9 0 0 1 .9.9v7.2a.9.9 0 0 1-.9.9H3.1a.9.9 0 0 1-.9-.9z" fill="currentColor" fill-opacity="0.1"/>`,
  tabs: `<rect x="2" y="3.2" width="12" height="9.6" rx="1.2" fill="currentColor" fill-opacity="0.08"/><path d="M2 6.2h12M6 3.2v3M10 3.2v3"/>`,
  breadcrumb: `<path d="M2 8h2.2M5.6 6l1.8 2-1.8 2M8.8 8h1.4M11.6 6l1.8 2-1.8 2"/>`,
  stepper: `<circle cx="3.2" cy="8" r="1.6" fill="currentColor" fill-opacity="0.2"/><circle cx="8" cy="8" r="1.6" fill="currentColor" fill-opacity="0.1"/><circle cx="12.8" cy="8" r="1.6"/><path d="M4.8 8h1.6M9.6 8h1.6"/>`,

  // --- Layout, Surfaces & Data Views ---
  container: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.3" stroke-dasharray="2.5 1.5" fill="currentColor" fill-opacity="0.07"/>`,
  scroll: `<rect x="2.2" y="2.4" width="9.2" height="11.2" rx="1.2" fill="currentColor" fill-opacity="0.08"/><path d="M13.5 3.5v9"/><rect x="12.6" y="5" width="1.8" height="4" rx="0.8" fill="currentColor" stroke="none"/>`,
  grid: UI_ICONS.grid,
  split_view: UI_ICONS.splitView,
  card: `<rect x="2.2" y="3" width="11.6" height="10" rx="1.6" fill="currentColor" fill-opacity="0.11"/><path d="M4.6 6.4h6.8M4.6 9.4h4.4"/>`,
  modal: `<rect x="2" y="2.5" width="12" height="11" rx="1.4" fill="currentColor" fill-opacity="0.1"/><path d="M2 5.4h12M11 4h.8M5 8.5h6M6.5 11h3"/>`,
  drawer: UI_ICONS.sidebarRight,
  accordion: `<rect x="2.2" y="2.6" width="11.6" height="3.2" rx="0.8" fill="currentColor" fill-opacity="0.14"/><rect x="2.2" y="7.2" width="11.6" height="6.2" rx="0.8" fill="currentColor" fill-opacity="0.06"/><path d="M10.4 4.2l1 1 1-1"/>`,
  conditional: `<path d="M8 2.2L13.6 8 8 13.8 2.4 8z" fill="currentColor" fill-opacity="0.11"/><path d="M6.8 6.5a1.2 1.2 0 1 1 1.7 1.1c-.4.2-.5.4-.5.9M8 10.6h.01"/>`,
  list: `<path d="M5.5 4.2h8M5.5 8h8M5.5 11.8h8"/><circle cx="3" cy="4.2" r="0.9" fill="currentColor" stroke="none"/><circle cx="3" cy="8" r="0.9" fill="currentColor" stroke="none"/><circle cx="3" cy="11.8" r="0.9" fill="currentColor" stroke="none"/>`,
  table: UI_ICONS.tableGrid,
  tree_view: `<path d="M3.5 3v9.5h3M3.5 7.5h3"/><rect x="6.5" y="2.2" width="6.5" height="2.4" rx="0.6" fill="currentColor" fill-opacity="0.12"/><rect x="6.5" y="6.3" width="6.5" height="2.4" rx="0.6" fill="currentColor" fill-opacity="0.12"/><rect x="6.5" y="10.4" width="6.5" height="2.4" rx="0.6" fill="currentColor" fill-opacity="0.12"/>`,
  divider: `<path d="M2 8h12M4 5h8M4 11h8" stroke-opacity="0.35"/><path d="M2 8h12"/>`,

  // --- Controls, Charts, Code & Feedback ---
  text: UI_ICONS.textT,
  stat: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.4" fill="currentColor" fill-opacity="0.1"/><path d="M4.5 9.8l2.2-2.6 2 1.5 2.8-3.4"/>`,
  image: UI_ICONS.imageExport,
  input: `<rect x="2" y="4.2" width="12" height="7.6" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M5 6.3v3.4"/>`,
  textarea: `<rect x="2" y="2.8" width="12" height="10.4" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M4.5 5.6h7M4.5 8.2h5.2M10.8 11.4l1.4-1.4"/>`,
  slider: `<path d="M2 8h12"/><circle cx="9.5" cy="8" r="2.2" fill="var(--bg-surface, #fff)"/>`,
  select: `<rect x="2" y="4.2" width="12" height="7.6" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M4.4 8h4.2M10.4 7.2L11.6 8.6l1.2-1.4"/>`,
  toggle: `<rect x="2" y="4.6" width="12" height="6.8" rx="3.4" fill="currentColor" fill-opacity="0.14"/><circle cx="10.4" cy="8" r="2" fill="currentColor" stroke="none"/>`,
  button: `<rect x="2" y="4.4" width="12" height="7.2" rx="1.8" fill="currentColor" fill-opacity="0.16"/><path d="M5.2 8h5.6"/>`,
  date_picker: `<rect x="2.2" y="3.4" width="11.6" height="10.4" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M2.2 6.6h11.6M5.5 2v2.4M10.5 2v2.4M5.4 9.5h1.2M8.4 9.5h1.2"/>`,
  color_picker: `<path d="M10.5 2.4l3.1 3.1-7.4 7.4-3.2.6.6-3.2z" fill="currentColor" fill-opacity="0.12"/><path d="M8.8 4.1l3.1 3.1"/>`,
  rating: UI_ICONS.star,
  chip_group: `<rect x="1.8" y="5.2" width="5.6" height="5.6" rx="2.8" fill="currentColor" fill-opacity="0.14"/><rect x="8.6" y="5.2" width="5.6" height="5.6" rx="2.8" fill="currentColor" fill-opacity="0.09"/>`,
  progress: `<rect x="2" y="5.6" width="12" height="4.8" rx="2.4" fill="currentColor" fill-opacity="0.08"/><rect x="2.4" y="6" width="7.2" height="4" rx="2" fill="currentColor" fill-opacity="0.35" stroke="none"/>`,
  alert: UI_ICONS.alertTriangle,
  badge: `<rect x="2.5" y="4.8" width="11" height="6.4" rx="3.2" fill="currentColor" fill-opacity="0.16"/><circle cx="5.4" cy="8" r="1.1" fill="currentColor" stroke="none"/><path d="M7.8 8h3.4"/>`,
  avatar: `<circle cx="8" cy="5.6" r="2.4" fill="currentColor" fill-opacity="0.14"/><path d="M3.2 13.4a4.8 4.8 0 0 1 9.6 0"/>`,
  chart: UI_ICONS.chartBar,
  chart_series_atom: UI_ICONS.chartLine,
  code_block: UI_ICONS.htmlCode,
  ui_atom: `<rect x="3" y="3" width="10" height="10" rx="1.4" fill="currentColor" fill-opacity="0.1"/><circle cx="8" cy="8" r="1.6"/>`,
  ui_event_atom: `<path d="M4.2 2.8l7.6 4.8-3.3 1-1.6 3.3z" fill="currentColor" fill-opacity="0.14"/><path d="M11 10.5l2.2 2.2"/>`,

  // --- 2D Canvas, DrawingContext & 3D WebGL ---
  canvas_2d: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.08"/><circle cx="5.8" cy="6.6" r="1.8" fill="currentColor" fill-opacity="0.15"/><path d="M8.4 10.8l2-3.8 2 3.8z"/>`,
  shape_2d: `<rect x="2.5" y="2.8" width="6.2" height="6.2" rx="1" fill="currentColor" fill-opacity="0.12"/><circle cx="10.4" cy="10.2" r="3.1" fill="currentColor" fill-opacity="0.12"/>`,
  drawing_context: UI_ICONS.penTool,
  draw_cmd_2d: `<path d="M2.8 12.2C4.5 5 11.5 11 13.2 3.8"/><circle cx="2.8" cy="12.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="13.2" cy="3.8" r="1.2" fill="currentColor" stroke="none"/>`,
  draw_group_2d: `<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="1.2" stroke-dasharray="2.4 1.5"/><path d="M5.5 8h5M8 5.5v5"/>`,
  viewport_3d: UI_ICONS.cube3d,
  model_3d: `<path d="M8 2l5.4 3.1v5.8L8 14l-5.4-3.1V5.1z" fill="currentColor" fill-opacity="0.12"/><path d="M8 2v12M2.6 5.1L13.4 10.9M13.4 5.1L2.6 10.9" stroke-opacity="0.45"/>`,
  mesh_vertex_3d: `<path d="M8 2.6L13.2 12H2.8z" fill="currentColor" fill-opacity="0.1"/><circle cx="8" cy="2.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.2" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="2.8" cy="12" r="1.1" fill="currentColor" stroke="none"/>`,
  shader_op_3d: `<circle cx="8" cy="8" r="5.2" fill="currentColor" fill-opacity="0.12"/><path d="M8 2.8v10.4M4.2 5.2h7.6M4.2 10.8h7.6"/>`,
  transform_3d: `<path d="M8 2.4v11.2M2.4 8h11.2M6.2 4.2L8 2.4l1.8 1.8M11.8 6.2L13.6 8l-1.8 1.8"/>`,
  camera_3d: `<rect x="2" y="4.5" width="8.5" height="7" rx="1.2" fill="currentColor" fill-opacity="0.12"/><path d="M10.5 6.8l3.5-1.8v6l-3.5-1.8"/>`,
  material_3d: `<circle cx="8" cy="8" r="5.4" fill="currentColor" fill-opacity="0.12"/><path d="M5.4 5.2a3.2 3.2 0 0 1 4.2-.6"/>`,
  light_3d: `<circle cx="8" cy="8" r="2.8" fill="currentColor" fill-opacity="0.18"/><path d="M8 1.8v1.8M8 12.4v1.8M1.8 8h1.8M12.4 8h1.8M3.6 3.6l1.2 1.2M11.2 11.2l1.2 1.2M12.4 3.6l-1.2 1.2M4.8 11.2l-1.2 1.2"/>`,

  // --- Rich Text Documents & Primitives ---
  rich_document: UI_ICONS.document,
  doc_section: `<rect x="2.2" y="2.4" width="11.6" height="11.2" rx="1.2" fill="currentColor" fill-opacity="0.08"/><path d="M4.5 5.2h7M4.5 8h7M4.5 10.8h4.5"/>`,
  doc_paragraph: `<path d="M9.8 3.2v9.6M7.2 3.2v9.6M11 3.2H6.4a2.4 2.4 0 0 0 0 4.8h.8"/>`,
  doc_table: UI_ICONS.tableGrid,
  doc_table_row: `<rect x="2" y="5.2" width="12" height="5.6" rx="0.9" fill="currentColor" fill-opacity="0.12"/><path d="M6 5.2v5.6M10 5.2v5.6"/>`,
  doc_callout: `<rect x="2.2" y="3.2" width="11.6" height="9.6" rx="1.2" fill="currentColor" fill-opacity="0.09"/><path d="M4.5 5.4v5.2M7 6.8h4.8M7 9.4h3.5"/>`,
  doc_inline: `<path d="M3 11.5L6.2 4h1.4l3.2 7.5M4.2 9h5.2M11.8 5.2v6.3"/>`,
  doc_list_item: `<path d="M6.2 8h7.2"/><circle cx="3.4" cy="8" r="1.2" fill="currentColor" stroke="none"/>`,
  doc_fragment: `<path d="M3.2 2.5h9.6v11H3.2z" stroke-dasharray="2.4 1.5" fill="currentColor" fill-opacity="0.08"/><path d="M5.5 6.4h5M5.5 9.4h3.5"/>`,
  doc_style: `<path d="M2.6 4h6.8M6 4v8.6M10.4 7.5h3.2M12 7.5v5.1"/>`,

  // --- Audio & Video Media DSP ---
  audio_editor: UI_ICONS.waveform,
  audio_clip: `<rect x="2" y="3.5" width="12" height="9" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M4.4 8v.1M6.4 6v4M8.4 5v6M10.4 6.5v3M12 7.5v1"/>`,
  audio_dsp: `<path d="M4.5 2.5v11M8 2.5v11M11.5 2.5v11"/><circle cx="4.5" cy="6" r="1.4" fill="var(--bg-surface, #fff)"/><circle cx="8" cy="10" r="1.4" fill="var(--bg-surface, #fff)"/><circle cx="11.5" cy="5.5" r="1.4" fill="var(--bg-surface, #fff)"/>`,
  audio_osc: `<path d="M2 8c1.5-4.5 3.5-4.5 5 0s3.5 4.5 5 0c.5-1.5 1.2-2.2 2-2.2"/>`,
  audio_sample_atom: `<path d="M3 11V7M5.5 11V4.5M8 11V6M10.5 11V3.8M13 11V8"/>`,
  video_editor: UI_ICONS.film,
  video_clip: `<rect x="2" y="3.2" width="12" height="9.6" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M6.6 5.8L10.4 8l-3.8 2.2z" fill="currentColor" fill-opacity="0.22"/>`,
  video_dsp: `<rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.2" fill="currentColor" fill-opacity="0.09"/><path d="M6.2 2.8v10.4M9.8 2.8v10.4M2.2 6.4h11.6M2.2 9.8h11.6"/>`,
  video_pixel_op: `<rect x="3" y="3" width="4.4" height="4.4" rx="0.5" fill="currentColor" fill-opacity="0.22"/><rect x="8.6" y="3" width="4.4" height="4.4" rx="0.5" fill="currentColor" fill-opacity="0.08"/><rect x="3" y="8.6" width="4.4" height="4.4" rx="0.5" fill="currentColor" fill-opacity="0.08"/><rect x="8.6" y="8.6" width="4.4" height="4.4" rx="0.5" fill="currentColor" fill-opacity="0.22"/>`,
  video_frame_atom: `<rect x="2" y="3.5" width="12" height="9" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M8 6.2l2 1.8-2 1.8-2-1.8z"/>`,

  // --- Office Ribbon Control Suite ---
  ribbon: UI_ICONS.ribbonUi,
  ribbon_tab: `<path d="M2 6V4a1 1 0 0 1 1-1h4.5a1 1 0 0 1 1 1v2H14v6.5H2z" fill="currentColor" fill-opacity="0.1"/>`,
  ribbon_group: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.2" fill="currentColor" fill-opacity="0.08"/><path d="M2.2 10.6h11.6M4.8 5.2h2.4v3H4.8zM9.2 5.2h2.2M9.2 7.8h2.2"/>`,
  ribbon_button: `<rect x="3" y="2.8" width="10" height="10.4" rx="1.3" fill="currentColor" fill-opacity="0.12"/><path d="M6.2 6.8h3.6M6.8 9.8l1.2 1.2 1.2-1.2"/>`,
  ribbon_gallery: `<rect x="2" y="3.2" width="12" height="9.6" rx="1.2" fill="currentColor" fill-opacity="0.08"/><rect x="3.5" y="5" width="3.5" height="6" rx="0.6" fill="currentColor" fill-opacity="0.14"/><rect x="8.4" y="5" width="3.5" height="6" rx="0.6" fill="currentColor" fill-opacity="0.14"/>`,
  ribbon_command: `<rect x="2.5" y="4.5" width="11" height="7" rx="1.2" fill="currentColor" fill-opacity="0.12"/><path d="M5.5 8h5"/>`,

  // --- Reporting, Provable Forms & Office ---
  report_document: `<path d="M3.5 2.2h6.5l3 3v8.6H3.5z" fill="currentColor" fill-opacity="0.09"/><path d="M5.5 11V8.5M8 11V6.5M10.5 11V7.8"/>`,
  report_band: `<rect x="2" y="3" width="12" height="3" rx="0.7" fill="currentColor" fill-opacity="0.16"/><rect x="2" y="7.5" width="12" height="5.5" rx="0.7" fill="currentColor" fill-opacity="0.07"/>`,
  report_field: `<rect x="2.2" y="4.5" width="11.6" height="7" rx="1" fill="currentColor" fill-opacity="0.1"/><path d="M4.6 8h6.8"/>`,
  report_chart: UI_ICONS.chartBar,
  form_builder: UI_ICONS.formCheck,
  form_section: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.3" fill="currentColor" fill-opacity="0.08"/><path d="M4.5 5.6h7M4.5 8.4h4.5M4.5 11h6"/>`,
  form_field: `<rect x="2" y="5.5" width="12" height="6.5" rx="1.1" fill="currentColor" fill-opacity="0.09"/><path d="M3 3.4h4.5"/>`,
  form_rule: `<path d="M8 2.2L13 4.2v3.6c0 3-2 5.2-5 6.2-3-1-5-3.2-5-6.2V4.2z" fill="currentColor" fill-opacity="0.1"/><path d="M5.8 8.2l1.6 1.6 3-3.2"/>`,
  office_document: UI_ICONS.document,
  office_sheet: `<rect x="2.2" y="2.4" width="11.6" height="11.2" rx="1.2" fill="currentColor" fill-opacity="0.09"/><path d="M2.2 6h11.6M2.2 9.8h11.6M6.5 2.4v11.2"/>`,
  office_slide: `<rect x="1.8" y="3" width="12.4" height="8.4" rx="1.2" fill="currentColor" fill-opacity="0.1"/><path d="M5.2 13.6h5.6M8 11.4v2.2M5 6.8h6"/>`,
  office_section: `<path d="M3 2.4h10v11.2H3z" fill="currentColor" fill-opacity="0.08"/><path d="M3 4.8h10M3 11.2h10"/>`,
  office_cell: `<rect x="2.5" y="4.5" width="11" height="7" rx="0.9" fill="currentColor" fill-opacity="0.12"/><path d="M5.4 8h5.2"/>`,
  office_run: `<path d="M3.5 12l2.8-8h1.4l2.8 8M4.6 9.5h4.8M11.5 12h2"/>`,

  // --- Atomic Math & 2D Physics Engine ---
  math_const: `<path d="M3.2 4.5h9.6M5.8 4.5v7.5M10.2 4.5v6.2a1.3 1.3 0 0 0 1.3 1.3h.8"/>`,
  math_op: `<path d="M3 5.2h4M5 3.2v4M9.4 5.2h3.6M3.4 10.6l3 3M6.4 10.6l-3 3M9.4 12.1h3.6"/>`,
  physics_force: `<path d="M2.5 8h9.5M9 4.8L12.5 8 9 11.2"/><circle cx="3.2" cy="8" r="1.2" fill="currentColor" stroke="none"/>`,
  physics_body: `<circle cx="6.2" cy="9.4" r="3.4" fill="currentColor" fill-opacity="0.14"/><rect x="8.8" y="2.8" width="4.6" height="4.6" rx="0.8" fill="currentColor" fill-opacity="0.1"/>`,
  physics_world: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.4" fill="currentColor" fill-opacity="0.08"/><circle cx="6" cy="6.6" r="1.8" fill="currentColor" fill-opacity="0.18"/><path d="M7.8 7.8l3 2.8M11 8.5v2.2H8.8"/>`,

  // --- Industrial DCS / SCADA / HMI ---
  dcs_tag_atom: UI_ICONS.tag,
  dcs_signal_atom: UI_ICONS.waveform,
  dcs_interlock_atom: `<path d="M8 2.2L13 4.2v3.6c0 3-2 5.2-5 6.2-3-1-5-3.2-5-6.2V4.2z" fill="currentColor" fill-opacity="0.12"/><path d="M6.4 6.4l3.2 3.2M9.6 6.4l-3.2 3.2"/>`,
  dcs_alarm_atom: `<path d="M8 2.5a3.5 3.5 0 0 0-3.5 3.5v2.8L3.2 11h9.6l-1.3-2.2V6A3.5 3.5 0 0 0 8 2.5z" fill="currentColor" fill-opacity="0.12"/><path d="M6.6 12.6a1.6 1.6 0 0 0 2.8 0"/>`,
  dcs_mimic_atom: `<path d="M2.5 5l5.5 3-5.5 3zM13.5 5L8 8l5.5 3z" fill="currentColor" fill-opacity="0.14"/><path d="M8 8V3.5M5.8 3.5h4.4"/>`,
  dcs_pid_controller: `<circle cx="8" cy="8" r="5.4" fill="currentColor" fill-opacity="0.1"/><path d="M4.8 9.8c1-3.6 2.5-3.6 3.2-1.4s2.2.8 3.2-2.2"/>`,
  dcs_process_plant: UI_ICONS.factory,
  dcs_control_loop: `<path d="M3.5 6.5a4.8 4.8 0 0 1 8.5-1.5M12.5 9.5A4.8 4.8 0 0 1 4 11"/><path d="M12.2 2.8v2.5H9.7M3.8 13.2v-2.5h2.5"/>`,
  dcs_historian: `<ellipse cx="8" cy="4" rx="5" ry="1.8" fill="currentColor" fill-opacity="0.12"/><path d="M3 4v8c0 1 2.2 1.8 5 1.8s5-.8 5-1.8V4"/><path d="M5.2 9.4l2-1.8 1.5 1.2 2.1-2.2"/>`,
  dcs_mimic_screen: `<rect x="1.8" y="2.6" width="12.4" height="9.2" rx="1.2" fill="currentColor" fill-opacity="0.09"/><path d="M4 7.2h2.4l1.2-2 1.6 4 1.2-2H12M5.5 13.5h5"/>`,
  hmi_dcs_console: `<rect x="1.8" y="2.4" width="12.4" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M1.8 8.2h12.4M4.5 5.4h3M9.5 5.4h2M4.5 10.8h1.5M8 10.8h3.5"/>`,
  hmi_trend_historian: UI_ICONS.chartLine,

  // --- WGSL Shaders & GPU Pipeline ---
  shader_uniform_atom: `<circle cx="8" cy="8" r="5.2" fill="currentColor" fill-opacity="0.1"/><path d="M5.8 5.2v4a2.2 2.2 0 0 0 4.4 0v-4"/>`,
  shader_expr_atom: UI_ICONS.sparkle,
  shader_vertex_attr_atom: `<circle cx="4" cy="4" r="1.5" fill="currentColor" fill-opacity="0.2"/><circle cx="12" cy="5.5" r="1.5" fill="currentColor" fill-opacity="0.2"/><circle cx="7" cy="12" r="1.5" fill="currentColor" fill-opacity="0.2"/><path d="M5.3 4.4l5.2.8M11.2 6.8l-3.4 4M4.6 5.4l1.8 5.2"/>`,
  shader_buffer_atom: `<rect x="2.2" y="3.2" width="11.6" height="3.2" rx="0.8" fill="currentColor" fill-opacity="0.14"/><rect x="2.2" y="7.6" width="11.6" height="5.2" rx="0.8" fill="currentColor" fill-opacity="0.08"/><path d="M5 10.2h6"/>`,
  shader_workgroup_atom: UI_ICONS.grid,
  shader_vertex_stage: `<path d="M8 2.4L13.4 12.6H2.6z" fill="currentColor" fill-opacity="0.12"/><circle cx="8" cy="2.4" r="1.1" fill="currentColor" stroke="none"/>`,
  shader_fragment_stage: `<rect x="2.4" y="2.4" width="11.2" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M2.4 8h11.2M8 2.4v11.2"/><rect x="2.4" y="2.4" width="5.6" height="5.6" fill="currentColor" fill-opacity="0.2" stroke="none"/>`,
  shader_compute_stage: UI_ICONS.gpuChip,
  shader_pipeline: `<rect x="2" y="4.5" width="3.2" height="7" rx="0.7" fill="currentColor" fill-opacity="0.12"/><rect x="6.4" y="4.5" width="3.2" height="7" rx="0.7" fill="currentColor" fill-opacity="0.12"/><rect x="10.8" y="4.5" width="3.2" height="7" rx="0.7" fill="currentColor" fill-opacity="0.12"/>`,
  ui_shader_effect: `<rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.4" fill="currentColor" fill-opacity="0.09"/><path d="M8 5l.9 2.1L11 8l-2.1.9L8 11l-.9-2.1L5 8l2.1-.9z" fill="currentColor" fill-opacity="0.22"/>`,
  ui_shader_surface: `<rect x="2" y="2.6" width="12" height="10.8" rx="1.3" fill="currentColor" fill-opacity="0.1"/><path d="M2.5 11.2C5.2 6.8 9.2 9.6 13.5 4.8"/>`,
  shader_compute_studio: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.08"/><rect x="5" y="5" width="6" height="6" rx="0.9" fill="currentColor" fill-opacity="0.16"/><path d="M6.8 3.2V5M9.2 3.2V5M6.8 11v1.8M9.2 11v1.8"/>`,

  // --- Matrix Engine & Dynamic Systems ---
  matrix_array_atom: UI_ICONS.matrix,
  matrix_op_atom: `<path d="M3.8 2.8H2.4v10.4h1.4M12.2 2.8h1.4v10.4h-1.4"/><path d="M6 6l4 4M10 6l-4 4"/>`,
  compute_gpu_kernel_atom: UI_ICONS.gpuChip,
  dynsys_signal_atom: `<path d="M2 10.5c1.6-6.5 3.4-6.5 4.6-1.2s2.6 2.8 3.8-1.4c.8-2.4 2-1.8 3.6 0"/>`,
  dynsys_block_atom: `<rect x="3.5" y="3.8" width="9" height="8.4" rx="1.2" fill="currentColor" fill-opacity="0.12"/><path d="M1.8 8h1.7M12.5 8h1.7M6 8h4M8 6v4"/>`,
  matrix_script: UI_ICONS.fileCode,
  numeric_workspace: `<rect x="2" y="2.6" width="12" height="10.8" rx="1.3" fill="currentColor" fill-opacity="0.08"/><path d="M2 6h12M6.2 6v7.4M8.2 8.8h3.6M8.2 11h2.4"/>`,
  dynsys_subsystem: `<rect x="2.2" y="3" width="11.6" height="10" rx="1.3" fill="currentColor" fill-opacity="0.1"/><rect x="4.8" y="5.5" width="6.4" height="5" rx="0.8"/>`,
  ode_solver: `<path d="M4.2 13.2c1.4 0 2-1.8 2.6-5.2s1.2-5.2 2.6-5.2M10.4 8h3.2M12 6.4v3.2"/>`,
  dynsys_model: `<rect x="2" y="4.5" width="3.8" height="7" rx="0.8" fill="currentColor" fill-opacity="0.12"/><rect x="10.2" y="4.5" width="3.8" height="7" rx="0.8" fill="currentColor" fill-opacity="0.12"/><path d="M5.8 8h4.4M8.4 6.2L10.2 8l-1.8 1.8"/>`,
  matrix_workbench_view: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M5 5h1.5M9.5 5H11M5 8h1.5M9.5 8H11M5 11h6"/>`,
  dynsys_scope_view: `<rect x="1.8" y="2.6" width="12.4" height="10.8" rx="1.3" fill="currentColor" fill-opacity="0.09"/><path d="M3.5 9.2c1.4-4.8 3-4.8 4.4 0s3 2.8 4.6-2.8"/>`,

  // --- Vector Design, Auto-Layout, Variables & Figma ---
  design_paint_atom: `<path d="M8 2.4C8 2.4 3.5 7.4 3.5 10a4.5 4.5 0 0 0 9 0C12.5 7.4 8 2.4 8 2.4z" fill="currentColor" fill-opacity="0.15"/>`,
  design_effect_atom: `<rect x="2.6" y="2.6" width="8" height="8" rx="1.3" fill="currentColor" fill-opacity="0.14"/><rect x="5.4" y="5.4" width="8" height="8" rx="1.3" stroke-dasharray="2 1.4"/>`,
  design_vector_atom: UI_ICONS.penTool,
  design_layout_atom: `<rect x="2.2" y="2.4" width="11.6" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.08"/><rect x="4.4" y="4.6" width="7.2" height="2.6" rx="0.6" fill="currentColor" fill-opacity="0.16"/><rect x="4.4" y="8.8" width="7.2" height="2.6" rx="0.6" fill="currentColor" fill-opacity="0.16"/>`,
  design_variable_atom: `<path d="M8 2.2l5.2 3v5.6L8 13.8l-5.2-3V5.2z" fill="currentColor" fill-opacity="0.12"/><path d="M6.2 6.5L8 10.2l1.8-3.7"/>`,
  design_frame: UI_ICONS.frameArtboard,
  design_text: UI_ICONS.textT,
  design_component: UI_ICONS.componentMaster,
  design_instance: UI_ICONS.componentInst,
  design_page: `<rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.3" fill="currentColor" fill-opacity="0.08"/><rect x="4.2" y="4.2" width="3.5" height="4.8" rx="0.5" fill="currentColor" fill-opacity="0.15"/><rect x="8.8" y="4.2" width="3" height="7.6" rx="0.5" fill="currentColor" fill-opacity="0.15"/>`,
  design_artboard_view: `<rect x="2" y="2.4" width="12" height="11.2" rx="1.3" fill="currentColor" fill-opacity="0.08"/><path d="M5 4.8v6.4M11 4.8v6.4M4 6h8M4 10h8"/>`,
  design_system_board: `<rect x="2" y="2.2" width="5.2" height="5.2" rx="0.9" fill="currentColor" fill-opacity="0.15"/><circle cx="11.4" cy="4.8" r="2.6" fill="currentColor" fill-opacity="0.15"/><rect x="2" y="9" width="12" height="4.8" rx="0.9" fill="currentColor" fill-opacity="0.09"/>`
};

const TEMPLATE_PART_SVG: Record<string, string> = {
  text: UI_ICONS.textT,
  badge: NODE_KIND_SVG.badge,
  button: NODE_KIND_SVG.button,
  progress: NODE_KIND_SVG.progress,
  icon: UI_ICONS.star,
  content_presenter: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.3" stroke-dasharray="2.4 1.5" fill="currentColor" fill-opacity="0.08"/><path d="M8 5.5v5M5.5 8h5"/>`,
  divider: NODE_KIND_SVG.divider,
  border: `<rect x="2.2" y="2.6" width="11.6" height="10.8" rx="1.4" stroke-width="1.8" fill="currentColor" fill-opacity="0.06"/>`
};

export function renderNodeKindIcon(
  kind: string,
  opts?: IconRenderOptions & { partKind?: string }
): string {
  const body =
    (kind === 'tpl_part' && opts?.partKind && TEMPLATE_PART_SVG[opts.partKind]) ||
    NODE_KIND_SVG[kind] ||
    UI_ICONS.palette;
  const cls = opts?.className ? `node-kind-ico ${opts.className}` : 'node-kind-ico';
  return wrapSvg(body, { size: opts?.size ?? 14, className: cls, title: opts?.title });
}

// ============================================================================
// 3. DOCK PANELS, MODULE KINDS, DESIGN LAYERS & PALETTE CATEGORIES
// ============================================================================

const DOCK_PANEL_ICONS: Record<string, UiIconName> = {
  explorer: 'solution',
  palette: 'palette',
  inspector: 'inspector',
  preview: 'play',
  monitor: 'timeline',
  debug: 'debug',
  proofs: 'proof',
  code: 'htmlCode',
  lean: 'leanLambda',
  html: 'htmlCode',
  tsx: 'reactAtom',
  uno: 'unoBolt',
  ferro: 'rustGear',
  console: 'console',
  terminal: 'console',
  mcp: 'agent',
  scm: 'gitBranch',
  navigate: 'search',
  profiler: 'timeline'
};

export function renderDockPanelIcon(panelId: string, size = 13): string {
  const key = DOCK_PANEL_ICONS[panelId] || 'layout';
  return renderIcon(key, { size, className: 'dock-panel-svg' });
}

const MODULE_KIND_ICONS: Record<string, UiIconName> = {
  screen: 'desktop',
  viewmodel: 'leanLambda',
  component: 'componentMaster',
  control_template: 'template',
  proof: 'proof',
  design: 'penTool',
  data: 'database',
  workflow: 'workflow',
  domain: 'cube3d',
  service: 'settings'
};

export function renderModuleKindIcon(kind: string, size = 13): string {
  const key = MODULE_KIND_ICONS[kind] || 'file';
  return renderIcon(key, { size, className: 'module-kind-svg' });
}

export function renderDesignLayerIcon(layerKind: string, sourceKind?: string, size = 13): string {
  if (sourceKind && NODE_KIND_SVG[sourceKind]) {
    if (
      sourceKind === 'button' ||
      sourceKind === 'input' ||
      sourceKind === 'textarea' ||
      sourceKind === 'select' ||
      sourceKind === 'toggle' ||
      sourceKind === 'slider' ||
      sourceKind === 'badge' ||
      sourceKind === 'card' ||
      sourceKind === 'table' ||
      sourceKind === 'list' ||
      sourceKind === 'chart' ||
      sourceKind === 'image' ||
      sourceKind === 'progress' ||
      sourceKind === 'navbar' ||
      sourceKind === 'tabs' ||
      sourceKind === 'divider'
    ) {
      return renderNodeKindIcon(sourceKind, { size, className: 'vd-layer-svg' });
    }
  }
  switch (layerKind) {
    case 'FRAME':
      return renderIcon('frameArtboard', { size, className: 'vd-layer-svg' });
    case 'COMPONENT':
      return renderIcon('componentMaster', { size, className: 'vd-layer-svg' });
    case 'INSTANCE':
      return renderIcon('componentInst', { size, className: 'vd-layer-svg' });
    case 'TEXT':
      return renderIcon('textT', { size, className: 'vd-layer-svg' });
    case 'ELLIPSE':
      return renderIcon('ellipseShape', { size, className: 'vd-layer-svg' });
    case 'VECTOR':
      return renderIcon('penTool', { size, className: 'vd-layer-svg' });
    default:
      return renderIcon('rectShape', { size, className: 'vd-layer-svg' });
  }
}

export function getPaletteGroupIconName(labelText: string): UiIconName {
  const t = labelText.toLowerCase();
  if (t.includes('template')) return 'template';
  if (t.includes('lean 4')) return 'leanLambda';
  if (t.includes('domain') || t.includes('di/ioc')) return 'cube3d';
  if (t.includes('data source') || t.includes('schema') || t.includes('database')) return 'database';
  if (t.includes('viewmodel') || t.includes('logic')) return 'functionFx';
  if (t.includes('resource')) return 'book';
  if (t.includes('preview') || t.includes('routing')) return 'wire';
  if (t.includes('navigation') || t.includes('docking')) return 'sidebarLeft';
  if (t.includes('layout') || t.includes('surface')) return 'layout';
  if (t.includes('control') || t.includes('chart')) return 'inspector';
  if (t.includes('2d') || t.includes('3d') || t.includes('webgl')) return 'cube3d';
  if (t.includes('rich text') || t.includes('document')) return 'document';
  if (t.includes('audio') || t.includes('video') || t.includes('media')) return 'waveform';
  if (t.includes('ribbon')) return 'ribbonUi';
  if (t.includes('report') || t.includes('form') || t.includes('office')) return 'formCheck';
  if (t.includes('physics') || t.includes('math')) return 'atom';
  if (t.includes('atomic')) return 'atom';
  if (t.includes('dcs') || t.includes('scada') || t.includes('hmi')) return 'factory';
  if (t.includes('shader') || t.includes('gpu') || t.includes('wgsl')) return 'gpuChip';
  if (t.includes('matrix') || t.includes('dynamic')) return 'matrix';
  if (t.includes('vector design') || t.includes('figma')) return 'penTool';
  return 'palette';
}

// ============================================================================
// 4. UNIVERSAL GLYPH-TO-SVG UPGRADER (for CommandBars & Context Menus)
// ============================================================================

const LEGACY_GLYPH_MAP: Record<string, UiIconName> = {
  '↖': 'select',
  '✋': 'pan',
  '+': 'plus',
  '×': 'close',
  '✕': 'close',
  '✓': 'check',
  '↶': 'undo',
  '↷': 'redo',
  '✂': 'cut',
  '⧉': 'duplicate',
  '📋': 'paste',
  '🗑': 'trash',
  '✎': 'pencil',
  '⚙': 'settings',
  '⌨': 'keyboard',
  '⋯': 'more',
  '↑': 'arrowUp',
  '↓': 'arrowDown',
  '←': 'arrowLeft',
  '→': 'arrowRight',
  '↗': 'arrowUpRight',
  '⤒': 'toFront',
  '⤓': 'toBack',
  '⇄': 'swap',
  '↺': 'refresh',
  '⤢': 'maximize',
  '⊡': 'fit',
  '🔒': 'lock',
  '🔓': 'unlock',
  '⌖': 'crosshair',
  '⊞': 'grid',
  '⊟': 'ungroup',
  '◫': 'splitView',
  '◧': 'sidebarLeft',
  '◨': 'sidebarRight',
  '▦': 'grid',
  '📁': 'folder',
  '📂': 'folderOpen',
  '⬇': 'download',
  '📦': 'packageBox',
  '🖼': 'imageExport',
  '📖': 'book',
  '📚': 'book',
  '🖥': 'desktop',
  '📱': 'mobile',
  '▶': 'play',
  '⏸': 'pause',
  '⏮': 'stepFirst',
  '◀': 'stepPrev',
  '⏭': 'stepLast',
  'λ': 'leanLambda',
  '◇': 'componentInst',
  '◈': 'palette',
  '❖': 'componentMaster',
  '◆': 'graph',
  '⚛': 'reactAtom',
  '⚡': 'unoBolt',
  '🦀': 'rustGear',
  '▤': 'console',
  '🤖': 'agent',
  '✨': 'sparkle',
  '▢': 'frameArtboard',
  '▬': 'rectShape',
  '▭': 'rectShape',
  '◯': 'ellipseShape',
  'T': 'textT',
  '▣': 'button' as UiIconName,
  '☑': 'formCheck',
  '〰': 'wire',
  '↔': 'swap',
  '↕': 'distV',
  '⇤': 'alignLeft',
  '⇹': 'alignCenterH',
  '⇡': 'alignTop',
  '⋮': 'distV',
  '🔌': 'agent',
  '⏱': 'timeline',
  '⊢': 'proof',
  '⛁': 'database',
  '⬡': 'cube3d',
  '🧭': 'compass'
};

/**
 * Renders an icon token for CommandBar & ContextMenu items:
 * - Already raw `<svg...>` markup -> returned as-is
 * - `node:<kind>` -> dedicated NodeKind SVG icon
 * - `ico:<name>` -> dedicated UI_ICONS SVG icon
 * - Known Unicode/emoji glyph (`✂`, `📋`, `🗑`, `⊞`, `✨`, etc.) -> crisp SVG upgrade
 * - Short text token (`1:1`, `W`, etc.) -> escaped text
 */
export function renderUiGlyphOrIcon(raw: string, size = 14): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('<svg')) return trimmed;
  if (trimmed.startsWith('node:')) {
    return renderNodeKindIcon(trimmed.slice(5), { size });
  }
  if (trimmed.startsWith('ico:')) {
    const key = trimmed.slice(4) as UiIconName;
    if (key in UI_ICONS) return renderIcon(key, { size });
  }
  if (trimmed === '▣') {
    return renderNodeKindIcon('button', { size });
  }
  const mapped = LEGACY_GLYPH_MAP[trimmed];
  if (mapped && mapped in UI_ICONS) {
    return renderIcon(mapped, { size });
  }
  return escapeHtml(raw);
}

// ============================================================================
// 5. STATIC STUDIO DOM HYDRATOR (Palette, QuickAdd, Topbar, Menus, HUD, Nav)
// ============================================================================

const LEADING_EMOJI_RE = /^(?:[\p{Extended_Pictographic}\u2600-\u27BF\u2300-\u23FF\u25A0-\u25FF\u2B00-\u2BFF\uFE0F\u200D])+\s*/u;

function stripLeadingDecoration(text: string): string {
  return text.replace(LEADING_EMOJI_RE, '').trim();
}

function setBtnIcon(id: string, icon: UiIconName, size = 14, label?: string, suffix?: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const icoHtml = renderIcon(icon, { size });
  if (label) {
    el.innerHTML = `${icoHtml}<span>${escapeHtml(label)}</span>${suffix ? `<span class="btn-caret" aria-hidden="true">${suffix}</span>` : ''}`;
  } else {
    el.innerHTML = icoHtml;
  }
}

/**
 * Hydrates all static HTML buttons, palette items (all 208 NodeKinds), dropdown menus,
 * canvas HUD controls, preview controls, timeline transport, code headers, and mobile nav
 * with crisp uniform 16×16 industrial stroke SVG icons matching LeanUI's design system.
 */
export function hydrateStaticStudioIcons(root: ParentNode = document): void {
  // 1. Hydrate ALL 208+ Palette items in #panel-palette (replace .badge-dot + strip emojis)
  root.querySelectorAll<HTMLButtonElement>('#panel-palette .palette-btn[data-add-kind]').forEach((btn) => {
    const kind = btn.dataset.addKind || '';
    const partKind = btn.dataset.partKind;
    const isAtomic = btn.dataset.tier === 'atomic' || btn.textContent?.includes('⚛');
    const cleanText = stripLeadingDecoration(btn.textContent || '');
    const ico = renderNodeKindIcon(kind, { size: 14, partKind, className: 'palette-node-ico' });
    const tierBadge = isAtomic ? `<span class="palette-tier-tag" title="Tier 0 Atomic Primitive">A</span>` : '';
    btn.innerHTML = `${ico}<span class="palette-btn-lbl">${escapeHtml(cleanText)}</span>${tierBadge}`;
  });

  // 2. Hydrate Palette group headings (strip emojis + add subtle monochrome group icon)
  root.querySelectorAll<HTMLElement>('#panel-palette .palette-group-label').forEach((lbl) => {
    lbl.style.removeProperty('color');
    const cleanText = stripLeadingDecoration(lbl.textContent || '');
    const icoName = getPaletteGroupIconName(cleanText);
    lbl.innerHTML = `${renderIcon(icoName, { size: 12, className: 'palette-grp-ico' })}<span>${escapeHtml(cleanText)}</span>`;
  });

  // 3. Hydrate ALL 208+ Quick-Add menu items (#quickAddMenu)
  root.querySelectorAll<HTMLButtonElement>('#quickAddMenu .dropdown-item[data-add-kind]').forEach((btn) => {
    const kind = btn.dataset.addKind || '';
    const partKind = btn.dataset.partKind;
    const cleanText = stripLeadingDecoration(btn.textContent || '');
    const ico = renderNodeKindIcon(kind, { size: 14, partKind, className: 'menu-node-ico' });
    btn.innerHTML = `${ico}<span class="dropdown-item-lbl">${escapeHtml(cleanText)}</span>`;
  });
  root.querySelectorAll<HTMLElement>('#quickAddMenu .dropdown-heading, #quickAddMenu .dropdown-header').forEach((hd) => {
    const cleanText = stripLeadingDecoration(hd.textContent || '');
    const icoName = getPaletteGroupIconName(cleanText);
    hd.innerHTML = `${renderIcon(icoName, { size: 12, className: 'dropdown-hd-ico' })}<span>${escapeHtml(cleanText)}</span>`;
  });

  // 4. Hydrate Topbar controls
  const sampleBtn = root.querySelector<HTMLButtonElement>('#samplePickerBtn');
  if (sampleBtn) {
    const firstSpan = sampleBtn.querySelector('span[aria-hidden="true"]');
    if (firstSpan) firstSpan.innerHTML = renderIcon('book', { size: 13 });
  }
  setBtnIcon('undoBtn', 'undo', 14);
  setBtnIcon('redoBtn', 'redo', 14);
  setBtnIcon('layoutMenuBtn', 'layout', 13, 'Layout', '▾');
  setBtnIcon('exportMenuBtn', 'download', 13, 'Export', '▾');
  setBtnIcon('mobileToolsBtn', 'more', 14);
  setBtnIcon('shortcutsHelpBtn', 'help', 14);
  setBtnIcon('viewPrefsMenuBtn', 'settings', 14);
  setBtnIcon('maximizeCenterBtn', 'maximize', 13);
  const tbAgentIco = root.querySelector<HTMLElement>('#topbarAgentBtn .tb-agent-ico');
  if (tbAgentIco) tbAgentIco.innerHTML = renderIcon('sparkle', { size: 13 });
  const tbBranchIco = root.querySelector<HTMLElement>('#topbarBranchPill .tb-branch-ico');
  if (tbBranchIco) tbBranchIco.innerHTML = renderIcon('gitBranch', { size: 13 });

  // 5. Hydrate Panels Menu (#panelsMenu)
  root.querySelectorAll<HTMLButtonElement>('#panelsMenu .dropdown-item[data-focus-panel]').forEach((btn) => {
    const pid = btn.dataset.focusPanel || '';
    const cleanText = stripLeadingDecoration(btn.textContent || '');
    btn.innerHTML = `${renderDockPanelIcon(pid, 13)}<span class="dropdown-item-lbl">${escapeHtml(cleanText)}</span>`;
  });
  const resetDockBtn = root.querySelector<HTMLButtonElement>('#resetDockPanelsBtn');
  if (resetDockBtn) {
    resetDockBtn.innerHTML = `${renderIcon('refresh', { size: 13 })}<span class="dropdown-item-lbl">Reset Default IDE Layout</span>`;
  }

  // 6. Hydrate Export Menu (#exportMenu)
  const exportIconMap: Record<string, UiIconName> = {
    newSolutionMenuBtn: 'plus',
    newBlankSolutionMenuBtn: 'file',
    browseSamplesMenuBtn: 'book',
    openSolutionHubMenuBtn: 'solution',
    saveSolutionBtn: 'save',
    loadSolutionBtn: 'folderOpen',
    closeAllDocsMenuBtn: 'close',
    closeSolutionMenuBtn: 'close',
    exportLakefileBtn: 'leanLambda',
    openLocalFolderMenuBtn: 'folderOpen',
    syncGitFolderBtn: 'refresh',
    pullGitFolderBtn: 'download',
    visualDiffBtn: 'diff',
    saveJsonBtn: 'save',
    loadJsonBtn: 'upload',
    exportDiagramBtn: 'imageExport',
    exportLeanBtn: 'leanLambda',
    exportHtmlBtn: 'htmlCode',
    exportPrototypeBtn: 'play',
    exportTsxBtn: 'reactAtom',
    exportReactZipBtn: 'packageBox',
    exportReactSolutionZipBtn: 'archive',
    exportUnoBtn: 'unoBolt',
    exportUnoZipBtn: 'packageBox',
    exportUnoMvvmZipBtn: 'packageBox',
    exportUnoSolutionZipBtn: 'archive',
    exportUnoMvvmSolutionZipBtn: 'archive',
    exportFerroBtn: 'rustGear',
    exportFerroZipBtn: 'packageBox',
    exportFerroMvvmZipBtn: 'packageBox',
    exportFerroSolutionZipBtn: 'archive',
    exportFerroMvvmSolutionZipBtn: 'archive'
  };
  Object.entries(exportIconMap).forEach(([id, ico]) => {
    const el = root.querySelector<HTMLElement>(`#${id}`);
    if (!el) return;
    const cleanText = stripLeadingDecoration(el.textContent || '').replace(/^[+×⊘]\s*/, '');
    el.innerHTML = `${renderIcon(ico, { size: 13 })}<span class="dropdown-item-lbl">${escapeHtml(cleanText)}</span>`;
  });

  // 7. Hydrate Mobile Tools Menu (#mobileToolsMenu)
  const mobileToolIcons: Record<string, UiIconName> = {
    undo: 'undo',
    redo: 'redo',
    layout: 'layout',
    templates: 'template',
    console: 'console',
    'export-diagram': 'imageExport',
    'export-lean': 'leanLambda',
    'export-html': 'htmlCode',
    'export-tsx': 'reactAtom',
    'export-react-zip': 'packageBox',
    'export-uno': 'unoBolt',
    'export-uno-zip': 'packageBox',
    'export-ferro': 'rustGear',
    'export-ferro-zip': 'packageBox',
    'save-json': 'save'
  };
  root.querySelectorAll<HTMLElement>('#mobileToolsMenu .dropdown-item').forEach((el) => {
    const key = el.dataset.mtool;
    const ico: UiIconName = (key && mobileToolIcons[key]) || 'book';
    const cleanText = stripLeadingDecoration(el.textContent || '');
    el.innerHTML = `${renderIcon(ico, { size: 13 })}<span class="dropdown-item-lbl">${escapeHtml(cleanText)}</span>`;
  });

  // 8. Hydrate Canvas HUD Bottom & Selection Action Bar
  setBtnIcon('modePanBtn', 'pan', 13);
  setBtnIcon('modeSelectBtn', 'select', 13);
  setBtnIcon('snapGridBtn', 'grid', 13);
  setBtnIcon('zoomOutBtn', 'minus', 13);
  setBtnIcon('zoomInBtn', 'plus', 13);
  setBtnIcon('canvasMenuBtn', 'more', 13);
  setBtnIcon('selBarDup', 'duplicate', 12, 'Dup');
  setBtnIcon('selBarGroup', 'groupBox', 12, 'Group');
  setBtnIcon('selBarExtract', 'arrowUpRight', 12, 'Sub');
  setBtnIcon('selBarAutoSize', 'fit', 12, 'Fit');
  setBtnIcon('selBarDel', 'trash', 13);
  const alignAttrIcons: Array<[string, UiIconName]> = [
    ['[data-bar-align="left"]', 'alignLeft'],
    ['[data-bar-align="center"]', 'alignCenterH'],
    ['[data-bar-align="top"]', 'alignTop'],
    ['[data-bar-dist="horizontal"]', 'distH'],
    ['[data-bar-dist="vertical"]', 'distV']
  ];
  alignAttrIcons.forEach(([sel, ico]) => {
    const btn = root.querySelector<HTMLButtonElement>(sel);
    if (btn) btn.innerHTML = renderIcon(ico, { size: 13 });
  });

  // 9. Hydrate Preview Bar & Timeline Controls
  const vpMap: Array<[string, UiIconName]> = [
    ['[data-preview-vp="desktop"]', 'desktop'],
    ['[data-preview-vp="tablet"]', 'tablet'],
    ['[data-preview-vp="mobile"]', 'mobile']
  ];
  vpMap.forEach(([sel, ico]) => {
    const btn = root.querySelector<HTMLButtonElement>(sel);
    if (btn) btn.innerHTML = renderIcon(ico, { size: 13 });
  });
  setBtnIcon('previewDesignBtn', 'pencil', 13);
  setBtnIcon('previewInspectBtn', 'crosshair', 13);
  setBtnIcon('previewDiffOverlayBtn', 'gitCompare', 13);
  setBtnIcon('docSplitMenuBtn', 'splitView', 13);
  setBtnIcon('resetRuntimeBtn', 'refresh', 13);
  setBtnIcon('monitorReturnLiveBtn', 'stepLast', 13);
  setBtnIcon('monitorResetBtn', 'refresh', 13);
  setBtnIcon('monitorActionsMenuBtn', 'more', 13);
  setBtnIcon('traceFirstBtn', 'stepFirst', 13);
  setBtnIcon('tracePrevBtn', 'stepPrev', 13);
  setBtnIcon('tracePlayBtn', 'play', 13);
  setBtnIcon('traceNextBtn', 'stepNext', 13);
  setBtnIcon('traceLastBtn', 'stepLast', 13);

  // 10. Hydrate Solution Explorer Header Buttons
  setBtnIcon('explorerRenameSlnBtn', 'pencil', 12);
  setBtnIcon('explorerToggleExpandBtn', 'layout', 13);
  setBtnIcon('explorerActionsMenuBtn', 'more', 13);

  // 11. Hydrate Code Panel Filename Badges (replace colored dots with crisp language icons)
  const codePanelIcons: Array<[string, UiIconName]> = [
    ['#panel-lean .code-filename .dot', 'leanLambda'],
    ['#panel-html .code-filename .dot', 'htmlCode'],
    ['#panel-tsx .code-filename .dot', 'reactAtom'],
    ['#panel-uno .code-filename .dot', 'unoBolt'],
    ['#panel-ferro .code-filename .dot', 'rustGear']
  ];
  codePanelIcons.forEach(([sel, ico]) => {
    const dot = root.querySelector<HTMLElement>(sel);
    if (!dot) return;
    const span = document.createElement('span');
    span.className = 'code-lang-ico';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = renderIcon(ico, { size: 13 });
    dot.replaceWith(span);
  });

  // 12. Hydrate Mobile Bottom Navigation Bar
  const mobileNavMap: Array<[string, UiIconName]> = [
    ['[data-mobile-panel="canvas"] .mnav-ico', 'graph'],
    ['[data-mobile-panel="palette"] .mnav-ico', 'palette'],
    ['[data-mobile-panel="inspector"] .mnav-ico', 'inspector'],
    ['[data-mobile-panel="preview"] .mnav-ico', 'play'],
    ['[data-mobile-panel="explorer"] .mnav-ico', 'solution'],
    ['[data-mobile-panel="more"] .mnav-ico', 'more']
  ];
  mobileNavMap.forEach(([sel, ico]) => {
    const el = root.querySelector<HTMLElement>(sel);
    if (el) el.innerHTML = renderIcon(ico, { size: 16 });
  });
}
