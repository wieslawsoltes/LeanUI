import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BUILTIN_CODEGEN_PLUGINS,
  defaultCodegenRegistry
} from '../packages/codegen/dist/index.js';
import { clonePreset } from '../packages/core/dist/index.js';

/**
 * Generates deterministic, WCAG-compliant Light + Dark SVG architecture diagrams
 * for the entire Export & 26-Target CodeGen chapter:
 * - 5 Export Chapter Overview & Workflow diagrams
 * - 26 Dedicated Per-Target Compilation Pipeline diagrams
 */

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncate(s, maxLen) {
  const str = String(s);
  return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
}

function palette(theme) {
  if (theme === 'dark') {
    return {
      bg: '#0b1120',
      grid: '#172033',
      surface: '#111827',
      surfaceAlt: '#1e293b',
      border: '#334155',
      text: '#f8fafc',
      text2: '#cbd5e1',
      muted: '#94a3b8',
      blue: '#38bdf8',
      blueBg: '#0c233a',
      indigo: '#818cf8',
      indigoBg: '#1e1b4b',
      emerald: '#34d399',
      emeraldBg: '#063229',
      amber: '#fbbf24',
      amberBg: '#362308',
      violet: '#c084fc',
      violetBg: '#2b1342',
      cyan: '#22d3ee',
      cyanBg: '#082f3a',
      rose: '#fb7185',
      roseBg: '#3b0f1b',
      arrow: '#64748b'
    };
  }
  return {
    bg: '#f8fafc',
    grid: '#e2e8f0',
    surface: '#ffffff',
    surfaceAlt: '#f1f5f9',
    border: '#cbd5e1',
    text: '#0f172a',
    text2: '#334155',
    muted: '#64748b',
    blue: '#0284c7',
    blueBg: '#e0f2fe',
    indigo: '#4f46e5',
    indigoBg: '#eef2ff',
    emerald: '#059669',
    emeraldBg: '#ecfdf5',
    amber: '#d97706',
    amberBg: '#fffbeb',
    violet: '#7c3aed',
    violetBg: '#f5f3ff',
    cyan: '#0891b2',
    cyanBg: '#ecfeff',
    rose: '#e11d48',
    roseBg: '#fff1f2',
    arrow: '#64748b'
  };
}

function catColor(c, cat) {
  switch (cat) {
    case 'formal':
      return { accent: c.violet, bg: c.violetBg, label: 'FORMAL' };
    case 'web':
      return { accent: c.blue, bg: c.blueBg, label: 'WEB' };
    case 'mobile':
      return { accent: c.emerald, bg: c.emeraldBg, label: 'MOBILE' };
    case 'dotnet':
      return { accent: c.indigo, bg: c.indigoBg, label: '.NET' };
    case 'native':
      return { accent: c.cyan, bg: c.cyanBg, label: 'NATIVE OS' };
    case 'tui':
      return { accent: c.rose, bg: c.roseBg, label: 'TUI' };
    case 'systems':
      return { accent: c.amber, bg: c.amberBg, label: 'SYSTEMS' };
    default:
      return { accent: c.blue, bg: c.blueBg, label: 'TARGET' };
  }
}

function wrapSvg(theme, width, height, title, subtitle, badgeText, body) {
  const c = palette(theme);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">
  <defs>
    <pattern id="dotGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="1.1" fill="${c.grid}" />
    </pattern>
    <marker id="arrowHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${c.arrow}" />
    </marker>
    <marker id="arrowBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${c.blue}" />
    </marker>
    <marker id="arrowEmerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${c.emerald}" />
    </marker>
    <filter id="cardShadow" x="-4%" y="-4%" width="108%" height="114%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0f172a" flood-opacity="${theme === 'dark' ? '0.38' : '0.08'}" />
    </filter>
  </defs>
  <rect width="${width}" height="${height}" rx="16" fill="${c.bg}" />
  <rect width="${width}" height="${height}" rx="16" fill="url(#dotGrid)" />
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="15.5" fill="none" stroke="${c.border}" stroke-width="1.5" />

  <rect x="24" y="20" width="${width - 48}" height="68" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <rect x="38" y="34" width="40" height="40" rx="10" fill="${c.blue}" />
  <text x="58" y="61" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="22" font-weight="800" fill="#ffffff">λ</text>
  <text x="92" y="49" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="17.5" font-weight="800" fill="${c.text}">${esc(truncate(title, 66))}</text>
  <text x="92" y="70" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="12" fill="${c.muted}">${esc(truncate(subtitle, 88))}</text>
  <rect x="${width - 266}" y="39" width="226" height="28" rx="14" fill="${c.emeraldBg}" stroke="${c.emerald}" stroke-width="1.1" />
  <text x="${width - 153}" y="57" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="700" fill="${c.emerald}">${esc(badgeText)}</text>

  ${body}
</svg>`;
}

function card(c, x, y, w, h, accent, bg, kicker, title, lines, stepBadge = '') {
  const lineEls = lines
    .map(
      (ln, idx) =>
        `<text x="${x + 15}" y="${y + 66 + idx * 18}" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="11.5" fill="${c.text2}">${esc(ln)}</text>`
    )
    .join('\n');
  const badgeEl = stepBadge
    ? `<circle cx="${x + w - 20}" cy="${y + 20}" r="11" fill="${accent}" /><text x="${x + w - 20}" y="${y + 24}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" font-weight="800" fill="#ffffff">${esc(stepBadge)}</text>`
    : '';
  return `<g filter="url(#cardShadow)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
    <rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${accent}" />
    <rect x="${x + 13}" y="${y + 13}" width="${Math.min(w - 48, kicker.length * 6.8 + 18)}" height="18" rx="9" fill="${bg}" />
    <text x="${x + 22}" y="${y + 25}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="700" fill="${accent}">${esc(kicker)}</text>
    <text x="${x + 15}" y="${y + 47}" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="13.5" font-weight="800" fill="${c.text}">${esc(title)}</text>
    ${lineEls}
    ${badgeEl}
  </g>`;
}

function arrow(x1, y1, x2, y2, color, marker = 'arrowHead') {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" marker-end="url(#${marker})" />`;
}

function buildMatrixOverviewSvg(theme) {
  const c = palette(theme);
  const body = [
    card(c, 28, 110, 260, 148, c.blue, c.blueBg, '1. SINGLE SOURCE', 'Verified SpecGraph', [
      '• 234 Typed Node Kinds',
      '• State, Computed, Collections',
      '• Action Expr + Guards + Nat',
      '• OS, Hardware, UX & Proofs'
    ], '1'),
    arrow(288, 184, 336, 184, c.blue, 'arrowBlue'),
    card(c, 340, 110, 280, 148, c.violet, c.violetBg, '2. SHARED IR', 'CodegenGraphIR', [
      '• Canonical Expr & Guard AST',
      '• Nat Floor Clamping (>= 0)',
      '• Companion Runtime Injection',
      '• Language-Aware File Merge'
    ], '2'),
    arrow(620, 184, 668, 184, c.emerald, 'arrowEmerald'),
    card(c, 672, 110, 300, 148, c.emerald, c.emeraldBg, '3. CO-DELIVERED PROOF', 'Packages & Verification', [
      '• Single File · Project · Solution',
      '• Export All ZIP + manifest.json',
      '• Spec/<App>.lean Bundled Always',
      '• Verified via Real Host Compilers'
    ], '3'),

    // 7 category cards across bottom grid (3 + 3 + full-width TUI banner)
    card(c, 28, 284, 302, 110, c.violet, c.violetBg, 'FORMAL (1)', 'Lean 4 Theorem Prover', [
      '• lean (Lake Library & Standalone)',
      '• Machine-checked init/step proofs'
    ]),
    card(c, 349, 284, 302, 110, c.blue, c.blueBg, 'WEB & MEDIA (9)', 'React · Vue 3 · Angular · Svelte · Solid · Next', [
      '• html, vanilla_js, react, vue, angular',
      '• svelte, solid, nextjs, flash (AS3/MXML)'
    ]),
    card(c, 670, 284, 302, 110, c.emerald, c.emeraldBg, 'MOBILE & CROSS-PLATFORM (7)', 'Flutter · iOS · Android · RN · WinPhone', [
      '• flutter (Dart 3), swiftui, ios_uikit',
      '• android_kotlin, android_java, rn, wp'
    ]),
    card(c, 28, 410, 302, 110, c.indigo, c.indigoBg, '.NET ECOSYSTEM (5 · C# & VB.NET)', 'Uno 7 · WinUI 3 · WPF · WinForms · MAUI', [
      '• Dual-language C# (.csproj) & VB.NET (.vbproj)',
      '• Option Strict On · MVVM · xUnit Tests'
    ]),
    card(c, 349, 410, 302, 110, c.cyan, c.cyanBg, 'NATIVE OS (12)', 'Tcl/Tk · Delphi · Rust · Osprey · Qt · GTK', [
      '• tcltk (Ttk/Classic), delphi, ferroui, osprey, vb6',
      '• win32, mfc, appkit, qt, gtk, x11, fltk'
    ]),
    card(c, 670, 410, 302, 110, c.amber, c.amberBg, 'SYSTEMS & ASM (3)', 'Win32 x64 ASM · COBOL · Fortran', [
      '• win32_asm (MASM / NASM / FASM)',
      '• cobol (ISO 2014) · fortran (F2018)'
    ]),
    card(c, 28, 536, 944, 102, c.rose, c.roseBg, 'TERMINAL UI / TUI (7 NATIVE FRAMEWORKS)', 'ncurses (C/C++) · Ratatui (Rust) · Bubble Tea (Go) · FTXUI (C++20) · Textual (Python) · Terminal.Gui (.NET C#/VB.NET) · Ink (React+TS)', [
      '• Keyboard-first navigation (↑/↓/Enter, 1–9 hotkeys, q quit) · ANSI 16/256-color · SSH & headless servers · Full Go/Python/C/Rust/.NET/TS companions'
    ])
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    662,
    'LeanUI 44-Target Export Architecture',
    'One formally verified SpecGraph compiles deterministically into 7 platform categories, Vue, Angular, Svelte, Solid, Next.js, Tcl/Tk, Delphi, Flutter & 44 targets',
    '44 TARGETS · VUE · NEXT.JS',
    body
  );
}

function buildTuiOverviewSvg(theme) {
  const c = palette(theme);
  const body = [
    card(c, 28, 112, 294, 240, c.rose, c.roseBg, 'SYSTEMS & NATIVE TUI (3)', 'ncurses · Ratatui · FTXUI', [
      '• ncurses: Pure C11 & C++17 (-lncurses)',
      '  Makefile + CMakeLists · 16/256-color',
      '• ratatui: Rust 2021 + Crossterm/Termion',
      '  Immediate-mode Layout/Block/List UI',
      '• ftxui: Modern C++20 functional DOM',
      '  vbox/hbox/border + CMake FetchContent',
      '• Zero-bloat static binaries & SSH ready'
    ], '1'),
    card(c, 353, 112, 294, 240, c.cyan, c.cyanBg, 'CLOUD & SCRIPTING TUI (2)', 'Bubble Tea (Go) · Textual (Py)', [
      '• bubbletea: Go 1.22+ Elm Architecture',
      '  Init / Update(tea.Msg) / View() + Lip Gloss',
      '• textual: Python 3.10+ Rich Reactive TUI',
      '  compose(), reactive attrs & .tcss themes',
      '• Dedicated Go & Python expression',
      '  transpilers + syntax highlighters',
      '• Real python3 py_compile verified'
    ], '2'),
    card(c, 678, 112, 294, 240, c.indigo, c.indigoBg, '.NET & REACT TUI (2)', 'Terminal.Gui · Ink (React+TS)', [
      '• terminal_gui: .NET 9 C# & VB.NET',
      '  Window, FrameView, StatusBar, v2 & v1',
      '  Full Option Strict On VB.NET support',
      '• ink: React 18 + TypeScript 5 Flexbox',
      '  <Box>, <Text>, useInput · Node & Bun',
      '• Auto-wired LeanUIFeatures, OsBridge',
      '  & FrameworkUx companion runtimes'
    ], '3')
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    382,
    'LeanUI Terminal UI (TUI) — 7 Native Frameworks',
    'Verified keyboard-first terminal apps across C/C++, Rust, Go, Python, .NET (C#/VB.NET) & React/TypeScript',
    '7 TUI TARGETS · SSH & CLI READY',
    body
  );
}

function buildWizardSplitSvg(theme) {
  const c = palette(theme);
  const body = [
    card(c, 28, 112, 300, 240, c.blue, c.blueBg, 'FLEXIBLE DOCKING', 'Multi-Output Split Panes', [
      '• Split document workspace H / V',
      '• Compare SwiftUI + WinUI + Lean 4',
      '  side-by-side live as you edit',
      '• Independent target & option state',
      '  per split code tab',
      '• Nested split tool docks (Inspector,',
      '  Verifier, Timeline, Code Panel)',
      '• Category pills + instant alias filter'
    ], '1'),
    arrow(328, 232, 362, 232, c.blue, 'arrowBlue'),
    card(c, 366, 112, 290, 240, c.violet, c.violetBg, 'EXPORT WIZARD', 'Per-Target Configuration', [
      '• Quick Presets: All 44, Web+Mobile,',
      '  Desktop, TUI, Systems & Formal',
      '• Auto-generated UI from each plugin',
      '  optionsSchema (dialects, SDKs, UI)',
      '• Real-time verification gate check',
      '• One-click copy as @leanui/cli',
      '  --target-opt flags',
      '• Single File / Project / Solution'
    ], '2'),
    arrow(656, 232, 690, 232, c.emerald, 'arrowEmerald'),
    card(c, 694, 112, 278, 240, c.emerald, c.emeraldBg, 'EXPORT ALL ZIP', 'Multi-Target Release Bundle', [
      '• manifest.json (targets + options)',
      '• README.md (build matrix)',
      '• specs/<App>.lean (formal proofs)',
      '• lean/ · html/ · react/ · swiftui/',
      '• android_kotlin/ · winui/ · wpf/',
      '• ferroui/ · qt/ · gtk/ · appkit/',
      '• win32_asm/ · cobol/ · fortran/',
      '• Zero-dep deterministic PKZIP'
    ], '3')
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    382,
    'Studio Multi-Output Split Panels & Export Wizard',
    'Live side-by-side code comparison, declarative per-target options & one-click Export All ZIP archives',
    'STUDIO UX · EXPORT ALL',
    body
  );
}

function buildCliCiSvg(theme) {
  const c = palette(theme);
  const body = [
    card(c, 28, 112, 290, 230, c.cyan, c.cyanBg, '@leanui/cli', 'Headless CLI Flags', [
      '• --list-targets [--format json]',
      '• --targets all | swiftui,qt,winui',
      '• --target-opt <id>.<key>=<val>',
      '• --export-dir ./dist',
      '• --export-all-zip ./bundle.zip',
      '• --import-figma / --export-sketch',
      '• --coverage · --check · --watch'
    ], '1'),
    arrow(318, 227, 354, 227, c.blue, 'arrowBlue'),
    card(c, 358, 112, 290, 230, c.emerald, c.emeraldBg, 'GITHUB ACTIONS CI', 'Automated Proof & Release', [
      '• Gate PRs with --check & --verify-lean',
      '• Generate all 44 targets + .fig/.sketch',
      '• Compile-test outputs with real host',
      '  toolchains (tclsh, clang -lncurses, swiftc,',
      '  python3, cobc, gfortran, dotnet, cargo)',
      '• Upload deterministic release ZIP',
      '  artifacts per commit'
    ], '2'),
    arrow(648, 227, 684, 227, c.emerald, 'arrowEmerald'),
    card(c, 688, 112, 284, 230, c.violet, c.violetBg, '@leanui/mcp-server', '76 AI Agent MCP Tools', [
      '• generate_code (all 26 targets)',
      '• build_solution_targets (multi-app)',
      '• inspect_codegen_coverage (234 kinds)',
      '• export_figma_design / import_figma',
      '• export_sketch_design / import_sketch',
      '• inspect_design_file (auto-detect)',
      '• leanui_vcs_diff (code & graph diff)'
    ], '3')
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    372,
    'CLI Export, CI/CD Pipelines & MCP Automation',
    'Run identical 44-target exports from terminal scripts, GitHub Actions CI, or AI coding agents',
    'CLI · CI/CD · 76 MCP TOOLS',
    body
  );
}

function buildDesignOfficeSvg(theme) {
  const c = palette(theme);
  const body = [
    card(c, 28, 112, 294, 226, c.rose, c.roseBg, 'NATIVE BINARY FIGMA', '.fig & fig-kiwi Codec', [
      '• Full PKZIP + Kiwi binary read/write',
      '• Auto-Layout, Variables (Light/Dark)',
      '• Multi-page Solution export',
      '• Runnable Figma Plugin (code.js)',
      '• Figma REST JSON & W3C DTCG tokens',
      '• Zero third-party binary deps'
    ], '1'),
    card(c, 353, 112, 294, 226, c.amber, c.amberBg, 'NATIVE BINARY SKETCH', '.sketch v146 Codec', [
      '• Genuine PKZIP archive read/write',
      '• document.json, meta.json, pages/*.json',
      '• Artboards, Symbols & Shared Styles',
      '• Cross-convert .fig ↔ .sketch ↔ Code',
      '• CLI --import-sketch / --export-sketch',
      '• Preserves verified bindings'
    ], '2'),
    card(c, 678, 112, 294, 226, c.blue, c.blueBg, 'DIAGRAMS & OFFICE', 'SVG · PDF · OpenXML', [
      '• Annotated SVG / PNG / PDF Decks',
      '• Graph, Timeline, AppFlow, 3D Explode',
      '• Word (.docx) rich styled documents',
      '• Excel (.xlsx) with live formulas',
      '• PowerPoint (.pptx) decks & Vector PDF',
      '• Clickable multi-screen HTML Prototype'
    ], '3')
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    368,
    'Figma (.fig), Sketch (.sketch), Diagrams & Office Export',
    'Zero-dependency binary design file codecs, publication-grade visual diagrams & native Office OpenXML',
    '.FIG · .SKETCH · OPENXML',
    body
  );
}

function buildCompanionParitySvg(theme) {
  const c = palette(theme);
  const body = [
    card(c, 28, 112, 294, 228, c.blue, c.blueBg, '234-NODE ENGINE', 'LeanUIFeatures.*', [
      '• Math/Physics, 2D/3D, Audio/Video DSP',
      '• Rich Docs, Ribbon, Reports & Office',
      '• DCS/SCADA, WGSL Shaders, Matrix GPU',
      '• DI/IoC, Domain/ORM & Custom DBs',
      '• Emits native typed registries &',
      '  deterministic atomic runtime values'
    ], '1'),
    card(c, 353, 112, 294, 228, c.emerald, c.emeraldBg, 'OS & HARDWARE', 'OsHardwareBridge.*', [
      '• Clipboard, File/Folder/Color Pickers',
      '• Windowing, Tray, MenuBar, DragDrop',
      '• Camera, Biometrics, BLE, USB, Serial',
      '• MIDI, Gamepad & Motion Sensors',
      '• Mobile Haptics, SafeArea, Gestures,',
      '  Deep Links & Native Share Sheets'
    ], '2'),
    card(c, 678, 112, 294, 228, c.violet, c.violetBg, 'CROSS-FRAMEWORK UX', 'FrameworkUx.*', [
      '• Responsive Breakpoint Classifiers',
      '• Command Palette & Shortcut Registry',
      '• Undo/Redo History Command Stack',
      '• Modal Dialogs, Drawers & Toasts',
      '• Focus Traps, Virtual Lists & A11y',
      '• Wired into CMake/Meson/Cargo/csproj'
    ], '3')
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    370,
    'Companion Runtimes & 44-Target Feature Parity',
    'Language-aware single-file merging + automatic build-manifest wiring across all 44 targets',
    '3 COMPANIONS · 44 TARGETS',
    body
  );
}

function buildPerTargetSvg(theme, plugin, cartGraph) {
  const c = palette(theme);
  const cc = catColor(c, plugin.category);
  const defaults = defaultCodegenRegistry.getDefaultOptions(plugin.id);
  const projFiles = Object.keys(defaultCodegenRegistry.generateProject(plugin.id, cartGraph, defaults));
  const opts = plugin.optionsSchema || [];

  const optLines =
    opts.length > 0
      ? opts.slice(0, 4).map((o) => `• ${o.key}: ${o.defaultValue}`)
      : ['• Zero-config idiomatic defaults', `• Extension: ${plugin.fileExtension}`, `• Language: ${plugin.language}`];
  if (opts.length > 4) optLines.push(`• +${opts.length - 4} more options`);

  const fileLines = projFiles.slice(0, 5).map((f) => `• ${truncate(f, 32)}`);
  if (projFiles.length > 5) fileLines.push(`• +${projFiles.length - 5} more project files`);

  const body = [
    card(c, 28, 112, 270, 210, c.blue, c.blueBg, '1. SPECGRAPH + IR', 'Verified Input Model', [
      '• Typed State (Nat/Int/Bool/Str)',
      '• Computed & Collections',
      '• Action Expr + Guards + Clamping',
      '• Formal Invariants (Lean 4)',
      '• OS, Hardware & UX Nodes'
    ], '1'),
    arrow(298, 217, 336, 217, c.blue, 'arrowBlue'),
    card(c, 340, 112, 290, 210, cc.accent, cc.bg, `2. ${cc.label} EMITTER`, `${plugin.shortLabel} (${plugin.id})`, [
      `• Lang: ${plugin.language} (${plugin.fileExtension})`,
      `• Aliases: ${(plugin.aliases || []).slice(0, 3).join(', ') || 'none'}`,
      ...optLines.slice(0, 3)
    ], '2'),
    arrow(630, 217, 668, 217, c.emerald, 'arrowEmerald'),
    card(c, 672, 112, 300, 210, c.emerald, c.emeraldBg, '3. EMITTED ARTIFACTS', plugin.supportsProjectZip ? 'Runnable Project + Companions' : 'Self-Contained Artifact', [
      ...fileLines.slice(0, 4),
      '• + LeanUIFeatures / OsBridge / Ux'
    ], '3')
  ].join('\n');

  return wrapSvg(
    theme,
    1000,
    350,
    `${plugin.label} — Export Pipeline`,
    plugin.platformSummary || `Compiles verified LeanUI SpecGraphs to ${plugin.label}`,
    `${cc.label} · ${plugin.fileExtension.toUpperCase()}`,
    body
  );
}

export function generateExportDiagrams(diagDir) {
  let count = 0;
  const writePair = (id, fn) => {
    writeFileSync(join(diagDir, `${id}.svg`), fn('light'), 'utf8');
    writeFileSync(join(diagDir, `${id}-dark.svg`), fn('dark'), 'utf8');
    count += 2;
  };

  writePair('export-26-targets-matrix', buildMatrixOverviewSvg);
  writePair('export-wizard-and-split-panels', buildWizardSplitSvg);
  writePair('export-cli-and-ci-pipeline', buildCliCiSvg);
  writePair('export-figma-sketch-office', buildDesignOfficeSvg);
  writePair('export-companion-parity', buildCompanionParitySvg);
  writePair('export-tui-frameworks', buildTuiOverviewSvg);

  const cartGraph = clonePreset('cart');
  for (const plugin of BUILTIN_CODEGEN_PLUGINS) {
    const slug = plugin.id.replace(/_/g, '-');
    writePair(`export-target-${slug}`, (theme) => buildPerTargetSvg(theme, plugin, cartGraph));
  }

  return count;
}
