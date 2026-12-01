import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Generates 7 bespoke, deterministic Light + Dark annotated architecture SVG diagrams
 * for the "How LeanUI Works & Architecture" 7-article deep-dive series (`docs/how-it-works/`).
 * Every diagram uses clean vector geometry, WCAG-compliant palettes in both themes,
 * crisp typography, and zero external dependencies.
 */

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
    <marker id="arrowViolet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${c.violet}" />
    </marker>
    <filter id="cardShadow" x="-4%" y="-4%" width="108%" height="114%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0f172a" flood-opacity="${theme === 'dark' ? '0.38' : '0.08'}" />
    </filter>
  </defs>
  <rect width="${width}" height="${height}" rx="16" fill="${c.bg}" />
  <rect width="${width}" height="${height}" rx="16" fill="url(#dotGrid)" />
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="15.5" fill="none" stroke="${c.border}" stroke-width="1.5" />

  <!-- Header Bar -->
  <rect x="24" y="20" width="${width - 48}" height="68" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <rect x="38" y="34" width="40" height="40" rx="10" fill="${c.blue}" />
  <text x="58" y="61" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="22" font-weight="800" fill="#ffffff">λ</text>
  <text x="92" y="49" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="18" font-weight="800" fill="${c.text}">${esc(title)}</text>
  <text x="92" y="71" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="12.5" fill="${c.muted}">${esc(subtitle)}</text>
  <rect x="${width - 284}" y="38" width="244" height="30" rx="15" fill="${c.emeraldBg}" stroke="${c.emerald}" stroke-width="1.1" />
  <text x="${width - 162}" y="57" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="700" fill="${c.emerald}">${esc(badgeText)}</text>

  ${body}
</svg>`;
}

function card(c, x, y, w, h, accent, bg, kicker, title, lines, stepBadge = '') {
  const lineEls = lines
    .map(
      (ln, idx) =>
        `<text x="${x + 16}" y="${y + 68 + idx * 19}" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="12" fill="${c.text2}">${esc(ln)}</text>`
    )
    .join('\n');
  const badgeEl = stepBadge
    ? `<circle cx="${x + w - 22}" cy="${y + 22}" r="12" fill="${accent}" />
       <text x="${x + w - 22}" y="${y + 26.5}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11.5" font-weight="800" fill="#ffffff">${esc(stepBadge)}</text>`
    : '';
  return `<g filter="url(#cardShadow)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
    <rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${accent}" />
    <rect x="${x + 14}" y="${y + 16}" width="${Math.min(w - 56, kicker.length * 7.2 + 20)}" height="20" rx="10" fill="${bg}" />
    <text x="${x + 24}" y="${y + 29.5}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="700" fill="${accent}">${esc(kicker)}</text>
    ${badgeEl}
    <text x="${x + 16}" y="${y + 51}" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="14.5" font-weight="800" fill="${c.text}">${esc(title)}</text>
    ${lineEls}
  </g>`;
}

function pill(c, x, y, w, h, accent, bg, label, sub = '') {
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${bg}" stroke="${accent}" stroke-width="1.2" />
    <text x="${x + w / 2}" y="${y + (sub ? 18 : h / 2 + 4.5)}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="700" fill="${accent}">${esc(label)}</text>
    ${sub ? `<text x="${x + w / 2}" y="${y + 33}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="10.5" fill="${c.text2}">${esc(sub)}</text>` : ''}
  </g>`;
}

function buildArch01(theme) {
  const c = palette(theme);
  const body = `
  <!-- 4-Stage Horizontal Pipeline -->
  ${card(c, 28, 114, 276, 224, c.blue, c.blueBg, 'STAGE 1 · AUTHOR', 'Single Source of Truth', [
    '• Typed SpecGraph & Solution IR',
    '• 196 NodeKinds (58 Atomic + 138 CoW)',
    '• Strongly typed Port Algebra',
    '• Infinite canvas, SubPrograms &',
    '  bidirectional ⇄ To Nodes',
    '• Human IDE + 54-Tool MCP / ACP v2',
    '• Lossless JSON (.leanui-sln.json)'
  ], '1')}

  ${card(c, 336, 114, 276, 224, c.emerald, c.emeraldBg, 'STAGE 2 · PROVE', 'Static + Lean 4 Verification', [
    '• 128 Static & Bounded Rules',
    '  across 42 domain families (<10ms)',
    '• WCAG AA/AAA contrast & layout',
    '• Relational FK, DI lifetime &',
    '  algebraic-loop checks',
    '• Real Lean 4.14 Kernel in browser',
    '  WASM Worker or Native Lake'
  ], '2')}

  ${card(c, 644, 114, 276, 224, c.violet, c.violetBg, 'STAGE 3 · EXECUTE', 'Live Multi-Modal Runtime', [
    '• Instant Live Preview & WYSIWYG',
    '• Time-Travel Debugger & Timeline',
    '• 8 Stage Modes (Graph, 10k Flow,',
    '  Explode, 3D Orbit, Scratchpad…)',
    '• WebGPU @compute + Float64 SIMD',
    '• 2D/3D, Media DSP, DCS/SCADA,',
    '  Matrix Engine & ODE45/RK4 Solvers'
  ], '3')}

  ${card(c, 952, 114, 300, 224, c.amber, c.amberBg, 'STAGE 4 · SHIP', '5-Target Verified CodeGen', [
    '• Lean 4 (.lean + decidable proofs)',
    '• Standalone HTML + Prototypes',
    '• React + TypeScript TSX (Vite)',
    '• Uno Platform 7 (C# / .NET 10)',
    '• FerroUI (Rust / rsx! / wgpu)',
    '• 6 GPU Shader Targets from WGSL',
    '• Vector PDF, Office OpenXML & SVG'
  ], '4')}

  <!-- Connecting Arrows -->
  <line x1="304" y1="226" x2="332" y2="226" stroke="${c.blue}" stroke-width="2.4" marker-end="url(#arrowBlue)" />
  <line x1="612" y1="226" x2="640" y2="226" stroke="${c.emerald}" stroke-width="2.4" marker-end="url(#arrowEmerald)" />
  <line x1="920" y1="226" x2="948" y2="226" stroke="${c.violet}" stroke-width="2.4" marker-end="url(#arrowViolet)" />

  <!-- Feedback Loop Bar -->
  <rect x="28" y="366" width="1224" height="106" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <text x="48" y="394" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14" font-weight="800" fill="${c.text}">Closed-Loop Edit-Once Guarantee (Zero Drift Between Spec, Proof, Preview &amp; Export)</text>
  <text x="48" y="416" font-family="ui-sans-serif, system-ui, sans-serif" font-size="12.5" fill="${c.text2}">Every graph mutation flows through one immutable SpecGraph state → triggers incremental verification, live preview re-render, timeline diff, and deterministic code generation.</text>
  ${pill(c, 48, 430, 225, 28, c.blue, c.blueBg, '0-Backend Client-Side WASM')}
  ${pill(c, 288, 430, 225, 28, c.emerald, c.emeraldBg, '100% Atomic-Backed CoW')}
  ${pill(c, 528, 430, 225, 28, c.violet, c.violetBg, '10,000+ Module Spatial Scale')}
  ${pill(c, 768, 430, 225, 28, c.amber, c.amberBg, '46 Presets · 102 Templates')}
  ${pill(c, 1008, 430, 224, 28, c.cyan, c.cyanBg, '54 MCP Tools · ACP v2')}
  `;
  return wrapSvg(theme, 1280, 496, 'How LeanUI Works — End-to-End Architecture Loop', 'One formally typed graph IR powering live visual execution, Lean 4 proofs, and multi-target native/web compilation', 'SPEC → PROOF → RUNTIME → CODE', body);
}

function buildArch02(theme) {
  const c = palette(theme);
  const body = `
  <!-- Layer 4: Surfaces -->
  <rect x="28" y="108" width="1224" height="92" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
  <text x="44" y="130" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="800" fill="${c.violet}">LAYER 4 · APPLICATIONS, CLI &amp; AI AGENT INTERFACES</text>
  ${pill(c, 44, 142, 275, 44, c.violet, c.violetBg, '@leanui/studio', 'Vite + TS 12-Panel 2D/3D IDE')}
  ${pill(c, 335, 142, 220, 44, c.violet, c.violetBg, '@leanui/cli', 'CI Check, Export & Zip CLI')}
  ${pill(c, 571, 142, 290, 44, c.violet, c.violetBg, '@leanui/mcp-server', '54 Tools · STDIO & Streamable HTTP')}
  ${pill(c, 877, 142, 355, 44, c.violet, c.violetBg, '@leanui/agent-harness', 'ACP v2 + 16 GenUI Widgets + 9 Providers')}

  <!-- Layer 3: Provers & Umbrella Codegen -->
  <rect x="28" y="218" width="1224" height="92" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
  <text x="44" y="240" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="800" fill="${c.emerald}">LAYER 3 · VERIFICATION BRIDGES &amp; UMBRELLA CODEGEN ORCHESTRATOR</text>
  ${pill(c, 44, 252, 355, 44, c.emerald, c.emeraldBg, '@leanui/lean-wasm', 'Client-Side Lean 4.14 WASM Web Worker')}
  ${pill(c, 415, 252, 355, 44, c.emerald, c.emeraldBg, '@leanui/lean-server', 'Native Lake HTTP/WebSocket Bridge')}
  ${pill(c, 786, 252, 446, 44, c.amber, c.amberBg, '@leanui/codegen (Umbrella)', 'Unified Multi-Target API + Timeline Simulator')}

  <!-- Layer 2: 6 Specialized CodeGen Targets + Verifier -->
  <rect x="28" y="328" width="1224" height="106" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
  <text x="44" y="350" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="800" fill="${c.amber}">LAYER 2 · STATIC/BOUNDED VERIFIER &amp; 6 SPECIALIZED CODEGEN PACKAGES</text>
  ${pill(c, 44, 362, 185, 56, c.emerald, c.emeraldBg, '@leanui/verifier', '128 Rules · 42 Families')}
  ${pill(c, 241, 362, 152, 56, c.amber, c.amberBg, 'codegen-lean', 'Lean 4 + Proofs')}
  ${pill(c, 405, 362, 152, 56, c.amber, c.amberBg, 'codegen-html', 'HTML + Protos')}
  ${pill(c, 569, 362, 152, 56, c.amber, c.amberBg, 'codegen-react', 'React TSX')}
  ${pill(c, 733, 362, 165, 56, c.amber, c.amberBg, 'codegen-uno-reactor', 'Uno 7 C# / XAML')}
  ${pill(c, 910, 362, 152, 56, c.amber, c.amberBg, 'codegen-ferroui', 'FerroUI Rust')}
  ${pill(c, 1074, 362, 158, 56, c.amber, c.amberBg, 'codegen-diagrams', 'SVG / PNG / PDF')}

  <!-- Layer 1: Shared CodeGen Common & Core Foundation -->
  <rect x="28" y="452" width="1224" height="106" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
  <text x="44" y="474" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="800" fill="${c.blue}">LAYER 1 · ZERO-DEPENDENCY CORE ENGINE &amp; SHARED COMPILER UTILITIES</text>
  ${pill(c, 44, 486, 820, 56, c.blue, c.blueBg, '@leanui/core (Pure TypeScript · Zero Runtime Dependencies)', '196 NodeKinds · CoW Registry · ExprEngine · Layout & Wire Router · Physics · Shaders · DCS · Matrix/ODE · Office OpenXML · 46 Presets')}
  ${pill(c, 880, 486, 352, 56, c.cyan, c.cyanBg, '@leanui/codegen-common', 'Shared Emitters · ZIP/PDF · Shader Transpiler')}

  <!-- Upward Dependency Arrows -->
  <line x1="640" y1="218" x2="640" y2="202" stroke="${c.arrow}" stroke-width="2" marker-end="url(#arrowHead)" />
  <line x1="640" y1="328" x2="640" y2="312" stroke="${c.arrow}" stroke-width="2" marker-end="url(#arrowHead)" />
  <line x1="640" y1="452" x2="640" y2="436" stroke="${c.arrow}" stroke-width="2" marker-end="url(#arrowHead)" />
  `;
  return wrapSvg(theme, 1280, 582, 'LeanUI Monorepo — 16-Workspace Layered Dependency Architecture', 'Strict acyclic layering: zero-dependency @leanui/core at base, isolated CodeGen & Prover plugins in middle, IDE/CLI/MCP/ACP on top', '15 PACKAGES + 1 STUDIO APP', body);
}

function buildArch03(theme) {
  const c = palette(theme);
  const body = `
  <!-- Left: 3-Tier Atomic Stratification -->
  ${card(c, 28, 112, 372, 382, c.blue, c.blueBg, 'TIER 0 · 58 KINDS', 'Pure Atomic Primitives', [
    'Lowest indivisible graph operations:',
    '• Math/Logic: math_const, math_op, expr',
    '• UI/Style: ui_atom, style_atom, event_atom',
    '• Lean 4: lean_axiom_atom, lean_tactic',
    '• Data/DI: domain_field, db_column, di_binding',
    '• Graphics: draw_cmd_2d, mesh_vertex_3d',
    '• Media/Docs: audio_osc, video_pixel_op,',
    '  doc_inline, office_cell, form_rule',
    '• Industrial: dcs_signal_op_atom, dcs_pid_atom',
    '• GPU: shader_expr_atom, gpu_buffer_atom',
    '• Matrix/ODE: matrix_array_atom,',
    '  matrix_op_atom, compute_gpu_kernel_atom,',
    '  dynsys_signal_atom, dynsys_block_atom'
  ], 'T0')}

  ${card(c, 428, 112, 386, 382, c.violet, c.violetBg, 'TIER 1 & 2 · 138 KINDS', '100% Atomic-Backed Complex Blocks', [
    'Every single composite & view kind is',
    'decomposed into a frozen canonical Tier 0',
    'prototype in COMPLEX_BLOCK_PROTOTYPE_REGISTRY:',
    '',
    '• Frozen Reference Prototype (Shared O(1))',
    '  - 10,000 blocks share 1 frozen graph',
    '  - Zero duplicated sub-graph RAM',
    '• Copy-on-Write (CoW) Live Cloning:',
    '  - Edit ANY complex block on the fly',
    '  - Sparse override map (node/edge deltas)',
    '  - Original reference stays immutable',
    '  - Diff, Fork Variant & 1-Click Reset',
    '• Rule 8 Automated Audit verifies all 196'
  ], 'T1/2')}

  ${card(c, 842, 112, 410, 382, c.emerald, c.emeraldBg, 'SCALE & ROUTING', 'Graph Engine Internals', [
    'Engineered for 1 to 10,000+ modules:',
    '• Typed Port Algebra (45+ PortTypes)',
    '  prevents invalid wires at drag time',
    '• Bidirectional ⇄ To Nodes + ↗ Drill-Down',
    '  opens Contextual Sub-Palettes per scope',
    '• Obstacle-Avoiding Wire Router:',
    '  Ortho, Bezier & Straight + nudging +',
    '  crossing hops + on-wire signal labels',
    '• 5 Auto-Layouts: Layered DAG, Grid,',
    '  Force-Directed, Radial, Grouped',
    '• SpatialGridIndex O(1) viewport culling',
    '• SolutionGraphIndex cross-module DAG',
    '• Infinite -∞..+∞ coordinate workspace'
  ], '10k')}

  <line x1="400" y1="303" x2="424" y2="303" stroke="${c.blue}" stroke-width="2.4" marker-end="url(#arrowBlue)" />
  <line x1="814" y1="303" x2="838" y2="303" stroke="${c.violet}" stroke-width="2.4" marker-end="url(#arrowViolet)" />
  `;
  return wrapSvg(theme, 1280, 520, 'Atomic-First Graph Engine & O(1) Copy-on-Write Block Architecture', 'Rule 1 & Rule 8: All 196 NodeKinds stratify cleanly from 58 Tier 0 primitives into 138 CoW-cloneable complex blocks', '196 KINDS · O(1) COW MEMORY', body);
}

function buildArch04(theme) {
  const c = palette(theme);
  const body = `
  <!-- Tier 1: Instant Verifier -->
  ${card(c, 28, 112, 384, 344, c.blue, c.blueBg, 'PASS 1 · <10ms IN-PROCESS', '@leanui/verifier (128 Rules)', [
    'Runs continuously on every graph edit:',
    '• Type & Port Soundness (TYPE/EXPR/BIND)',
    '• Bounded Invariant Checks (INV/INIT/FSM)',
    '• WCAG AA/AAA Contrast & Layout (STYLE/TPL)',
    '• Relational FK, ORM & DI Lifetimes',
    '  (DATA/CDS/DOM/ORM/DI001–DI004/MOCK)',
    '• Graphics, Rich Docs, Media & Office',
    '  (GFX/DOC/MED/RIB/RPT/FRM/OFF)',
    '• Universal Atomic & CoW (ATM/COW001–003)',
    '• Industrial DCS/SIL & GPU Workgroups',
    '  (DCS001–004 · SHD001–004)',
    '• Matrix & Dynamic Systems (MAT/DYN001–003)'
  ], '1')}

  <!-- Tier 2: Lean 4 Compiler -->
  ${card(c, 444, 112, 384, 344, c.indigo, c.indigoBg, 'PASS 2 · DETERMINISTIC EMIT', '@leanui/codegen-lean (.lean)', [
    'Compiles SpecGraph into pure Lean 4.14:',
    '• structure State & inductive Action',
    '• def initState & pure def update',
    '• Custom lean_type, lean_def, lean_theorem,',
    '  lean_tactic & lean_axiom_atom nodes',
    '• Auto-generated decidable theorems:',
    '  - State & transition preservation',
    '  - Matrix dimensions (rows > 0 ∧ cols > 0)',
    '  - WebGPU workgroup bounds (<= 1024)',
    '  - ODE solver horizon & batch limits',
    '  - DCS alarm/SIL interlock bounds',
    '  - CoW immutable reference preservation'
  ], '2')}

  <!-- Tier 3: Real Lean 4 Kernel -->
  ${card(c, 860, 112, 392, 344, c.emerald, c.emeraldBg, 'PASS 3 · KERNEL CHECK', 'Dual Execution: WASM + Native', [
    'Verified by the REAL Lean 4.14 Kernel:',
    '',
    '1) Browser WebAssembly (@leanui/lean-wasm)',
    '   • Runs inside dedicated Web Worker',
    '   • Zero backend required (GitHub Pages)',
    '   • Cached Init .olean bundle (~47 MiB)',
    '   • Non-blocking UI with live diagnostics',
    '',
    '2) Native Lake Server (@leanui/lean-server)',
    '   • Local lake / lean CLI for full Mathlib',
    '   • Used by CI, CLI (--verify-lean) & MCP',
    '   • Identical .lean artifact checked in both'
  ], '3')}

  <line x1="412" y1="284" x2="440" y2="284" stroke="${c.blue}" stroke-width="2.4" marker-end="url(#arrowBlue)" />
  <line x1="828" y1="284" x2="856" y2="284" stroke="${c.emerald}" stroke-width="2.4" marker-end="url(#arrowEmerald)" />
  `;
  return wrapSvg(theme, 1280, 484, 'Three-Pass Formal Verification & Browser Lean 4 WASM Pipeline', 'Millisecond static diagnostics coupled with real mathematical theorem checking in WebAssembly or Native Lake', '128 RULES + REAL LEAN 4.14', body);
}

function buildArch05(theme) {
  const c = palette(theme);
  const body = `
  <!-- Left: Canonical SpecGraph + WGSL IR -->
  ${card(c, 28, 124, 290, 326, c.blue, c.blueBg, 'CANONICAL IR', 'Verified SpecGraph', [
    'One single typed AST:',
    '• State, Actions, Computed, FSM',
    '• Views, Templates & Themes',
    '• Domain, ORM, DI & Schemas',
    '• Canonical WGSL Shader Graph',
    '• Matrix & ODE Block Diagrams',
    '• Industrial DCS / SCADA Loops',
    '• Reports, Forms & Office Docs',
    '',
    'Shared Emitter Utilities:',
    '@leanui/codegen-common',
    '(ZIP, PDF, OpenXML, WGSL)'
  ], 'IR')}

  <!-- Middle Top: 5 Maintained App CodeGen Targets -->
  <rect x="356" y="112" width="896" height="162" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <text x="374" y="136" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="800" fill="${c.amber}">RULE 3 · 5 MAINTAINED APPLICATION CODEGEN TARGETS + DIAGRAM RENDERER</text>
  ${pill(c, 374, 150, 162, 54, c.indigo, c.indigoBg, 'Lean 4 (.lean)', 'Proofs & Lakefile')}
  ${pill(c, 548, 150, 162, 54, c.blue, c.blueBg, 'HTML (.html)', 'Zero-Dep Bundle')}
  ${pill(c, 722, 150, 162, 54, c.cyan, c.cyanBg, 'React (.tsx)', 'TS + Vite Project')}
  ${pill(c, 896, 150, 168, 54, c.violet, c.violetBg, 'Uno 7 (C#)', '.NET 10 / XAML')}
  ${pill(c, 1076, 150, 160, 54, c.rose, c.roseBg, 'FerroUI (Rust)', 'rsx! + wgpu')}
  ${pill(c, 374, 214, 862, 42, c.emerald, c.emeraldBg, 'Document & Visual Outputs: Vector PDF · Word (.docx) · Excel (.xlsx) · PowerPoint (.pptx) · SVG/PNG/PDF Decks · .m Scripts')}

  <!-- Middle Bottom: 6 GPU Shader Formats + WebGPU/SIMD Compute -->
  <rect x="356" y="294" width="896" height="168" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <text x="374" y="318" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="800" fill="${c.violet}">HARDWARE-ACCELERATED GPU SHADER TRANSPILER &amp; COMPUTE ENGINE</text>
  ${pill(c, 374, 332, 134, 52, c.violet, c.violetBg, 'WebGPU WGSL', 'Canonical IR')}
  ${pill(c, 520, 332, 134, 52, c.blue, c.blueBg, 'WebGL 2 GLSL', 'ES 3.00')}
  ${pill(c, 666, 332, 134, 52, c.emerald, c.emeraldBg, 'Vulkan GLSL', '450 Core')}
  ${pill(c, 812, 332, 134, 52, c.amber, c.amberBg, 'DX12 HLSL', 'SM 6.0')}
  ${pill(c, 958, 332, 134, 52, c.cyan, c.cyanBg, 'Apple Metal', 'MSL 2.4')}
  ${pill(c, 1104, 332, 132, 52, c.rose, c.roseBg, 'SPIR-V ASM', 'Portable IR')}
  ${pill(c, 374, 396, 424, 48, c.blue, c.blueBg, 'WebGPU @compute Pipeline', '16×16 Tiled GEMM · Radix-2 FFT · Batch RK4 ODE')}
  ${pill(c, 812, 396, 424, 48, c.emerald, c.emeraldBg, '4-Wide Float64Array SIMD Fallback', 'Deterministic CPU Vector Kernel (Zero Dependencies)')}

  <!-- Fan-out Arrows -->
  <path d="M 318 240 C 336 240, 336 196, 352 196" fill="none" stroke="${c.amber}" stroke-width="2.4" marker-end="url(#arrowHead)" />
  <path d="M 318 330 C 336 330, 336 376, 352 376" fill="none" stroke="${c.violet}" stroke-width="2.4" marker-end="url(#arrowViolet)" />
  `;
  return wrapSvg(theme, 1280, 488, 'Multi-Target Compilation, 6-Format Shader Transpiler & WebGPU/SIMD Engine', 'Compile one verified graph into 5 native/web stacks, 6 GPU shader languages, Office OpenXML/PDF documents & SIMD/WebGPU kernels', '5 TARGETS · 6 SHADERS · WEBGPU', body);
}

function buildArch06(theme) {
  const c = palette(theme);
  const body = `
  <!-- Top: Reactive Studio Shell -->
  <rect x="28" y="108" width="1224" height="74" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <text x="44" y="132" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="800" fill="${c.blue}">CENTRAL REACTIVE IDE STORE (apps/studio/src/state.ts) · UNDO/REDO · MULTI-DOCUMENT TABS · SOLUTION PERSISTENCE</text>
  ${pill(c, 44, 142, 224, 28, c.blue, c.blueBg, 'Split-Pane New Wizards')}
  ${pill(c, 282, 142, 224, 28, c.emerald, c.emeraldBg, 'Searchable 46-Sample Picker')}
  ${pill(c, 520, 142, 224, 28, c.violet, c.violetBg, 'Universal WYSIWYG DnD')}
  ${pill(c, 758, 142, 224, 28, c.amber, c.amberBg, 'WCAG AAA High-Contrast')}
  ${pill(c, 996, 142, 240, 28, c.cyan, c.cyanBg, 'Light/Dark Theme Sync')}

  <!-- Left Dock -->
  ${card(c, 28, 200, 274, 274, c.cyan, c.cyanBg, 'LEFT DOCK', 'Authoring & Discovery', [
    '• Solution Explorer (virtualized',
    '  tree for 10,000+ modules)',
    '• Main Node Palette (196 kinds)',
    '  + Tier Filters (Atomic/Comp/View)',
    '• Pinned Contextual Sub-Palette',
    '  inside every ↗ Sub-Program',
    '• Property Inspector + CoW Clone',
    '  Diff/Fork/Reset + ƒ Logic Editor',
    '• 8-Handle Universal Node Resizer'
  ], 'L')}

  <!-- Center Stage: 8 Modes -->
  <rect x="320" y="200" width="600" height="274" rx="12" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" filter="url(#cardShadow)" />
  <rect x="320" y="200" width="600" height="6" rx="3" fill="${c.blue}" />
  <text x="338" y="228" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="800" fill="${c.blue}">CENTER STAGE · 8 SYNCHRONIZED VISUALIZATION &amp; EXECUTION MODES</text>
  ${pill(c, 338, 242, 134, 48, c.blue, c.blueBg, '◆ Graph', 'Infinite Node Canvas')}
  ${pill(c, 482, 242, 134, 48, c.emerald, c.emeraldBg, '⬡ Flow', '10k App Architecture')}
  ${pill(c, 626, 242, 134, 48, c.violet, c.violetBg, '❖ Explode', '4-Plane CAD 3D')}
  ${pill(c, 770, 242, 134, 48, c.indigo, c.indigoBg, '🧊 3D Orbit', 'Isometric Timeline')}
  ${pill(c, 338, 302, 134, 48, c.cyan, c.cyanBg, '⊞ Multi', 'Side-by-Side Board')}
  ${pill(c, 482, 302, 134, 48, c.amber, c.amberBg, '✎ Scratchpad', 'Live Test Matrix')}
  ${pill(c, 626, 302, 134, 48, c.rose, c.roseBg, '▶ Proto', 'Clickable Devices')}
  ${pill(c, 770, 302, 134, 48, c.blue, c.blueBg, '⇄ Stages', '3-Stage MVVM Audit')}
  <rect x="338" y="364" width="566" height="94" rx="10" fill="${c.surfaceAlt}" stroke="${c.border}" stroke-width="1" />
  <text x="354" y="387" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="800" fill="${c.text}">Zero-Dependency Docs &amp; Diagram Engine (scripts/build-docs.mjs)</text>
  <text x="354" y="408" font-family="ui-sans-serif, system-ui, sans-serif" font-size="12" fill="${c.text2}">• Compiles Markdown → 3-column HTML portal with Cmd+K search &amp; scrollspy</text>
  <text x="354" y="427" font-family="ui-sans-serif, system-ui, sans-serif" font-size="12" fill="${c.text2}">• Auto-renders live Light + Dark annotated SVGs directly from real SpecGraphs</text>
  <text x="354" y="446" font-family="ui-sans-serif, system-ui, sans-serif" font-size="12" fill="${c.text2}">• Deployed statically with Lean 4 WASM to GitHub Pages (zero servers)</text>

  <!-- Right & Bottom Docks -->
  ${card(c, 938, 200, 314, 274, c.emerald, c.emeraldBg, 'RIGHT & BOTTOM DOCKS', 'Live Preview, Debug & AI', [
    '• Live Interactive Preview:',
    '  - Full HTML/UI + Shader Effects',
    '  - 2D/3D, Audio/Video DSP, DCS HMI',
    '  - Matrix REPL & ODE45 Scope',
    '• Time-Travel Timeline & Breakpoints',
    '• 5-Mode Lean 4 Proof Visualizer',
    '• AI Agent Panel (16 GenUI Cards)',
    '• Multi-Target Code Preview & Export',
    '• Console & Verification Diagnostics'
  ], 'R')}
  `;
  return wrapSvg(theme, 1280, 498, 'Inside LeanUI Studio — Dockable IDE, 8 Stage Modes & Docs Engine', 'How the Vite + TypeScript client-side IDE unifies 12 dockable panels, 8 visual stages, live preview & zero-backend proofs', '12 PANELS · 8 STAGE MODES', body);
}

function buildArch07(theme) {
  const c = palette(theme);
  const domains = [
    { x: 28, y: 112, accent: c.blue, bg: c.blueBg, k: '01 · SAAS & MVVM', t: 'Verified Web & Desktop', l: ['State, Actions, Computed, FSM', 'Control Templates & WCAG AAA', 'Multi-screen clickable Protos'] },
    { x: 278, y: 112, accent: c.emerald, bg: c.emeraldBg, k: '02 · DATA & DI', t: 'Custom DBs, ORM & IoC', l: ['Visual SQL & NoSQL schemas', '12+ dialect DB init & CRUD', 'DI/IoC lifetime & Mock sweeps'] },
    { x: 528, y: 112, accent: c.amber, bg: c.amberBg, k: '03 · OFFICE & DOCS', t: 'Reports, Forms & Office', l: ['Banded Reports + SVG Charts', 'Provable multi-step Forms', 'Native .docx/.xlsx/.pptx & PDF'] },
    { x: 778, y: 112, accent: c.violet, bg: c.violetBg, k: '04 · RICH UI', t: 'Ribbon & Rich Text', l: ['Office-class Ribbon controls', 'Node-graph Rich Documents', 'Reusable SubProgram clauses'] },
    { x: 1028, y: 112, accent: c.cyan, bg: c.cyanBg, k: '05 · GRAPHICS', t: '2D/3D & Media DSP', l: ['27-op DrawCtx & 15 3D meshes', 'Atomic Math & 2D Physics', 'PCM Audio & RGBA Video DSP'] },
    { x: 28, y: 298, accent: c.rose, bg: c.roseBg, k: '06 · GPU SHADERS', t: 'WGSL Shader Pipeline', l: ['Vertex, Fragment & Compute', 'Attach GPU effects to any UI', 'WGSL → GLSL/HLSL/MSL/SPIR-V'] },
    { x: 278, y: 298, accent: c.amber, bg: c.amberBg, k: '07 · INDUSTRIAL', t: 'DCS, SCADA & HMI', l: ['16-op zero-GC DSP & PID', 'L1–L4 Mimics & ISA-18.2', 'SIL-3 SIS & SDT Historian'] },
    { x: 528, y: 298, accent: c.blue, bg: c.blueBg, k: '08 · NUMERIC GPU', t: 'Matrix & Dynamic Sys', l: ['Float64 SIMD + WebGPU GEMM', 'Live >> REPL & .m export', 'ODE45/RK4 + 64-Run Envelope'] },
    { x: 778, y: 298, accent: c.indigo, bg: c.indigoBg, k: '09 · PROOFS', t: 'Mathematical Safety', l: ['Real Lean 4.14 in WASM', '128 static/bounded rules', 'Decidable domain theorems'] },
    { x: 1028, y: 298, accent: c.emerald, bg: c.emeraldBg, k: '10 · AI & 10K SCALE', t: 'Agentic & 10k Scale', l: ['54 MCP Tools · ACP v2 · GenUI', '10k-module Flow & CoW clones', '5-target native/web CodeGen'] }
  ];
  const body = domains.map((d) => card(c, d.x, d.y, 224, 166, d.accent, d.bg, d.k, d.t, d.l)).join('\n');
  return wrapSvg(theme, 1280, 492, 'LeanUI Capabilities Panorama — 10 Unified Engineering Domains', 'One atomic node-graph substrate enabling everything from formally proved SaaS UIs to WebGPU compute & industrial DCS', '10 DOMAINS · 1 UNIFIED PLATFORM', body);
}

export function generateArchitectureDiagrams(diagDir) {
  const builders = [
    ['arch-01-end-to-end-pipeline', buildArch01],
    ['arch-02-monorepo-package-dag', buildArch02],
    ['arch-03-atomic-stratification-cow', buildArch03],
    ['arch-04-verification-lean4-wasm', buildArch04],
    ['arch-05-codegen-shader-compute', buildArch05],
    ['arch-06-studio-ide-internals', buildArch06],
    ['arch-07-capabilities-matrix', buildArch07]
  ];

  let count = 0;
  for (const [id, fn] of builders) {
    writeFileSync(join(diagDir, `${id}.svg`), fn('light'), 'utf8');
    writeFileSync(join(diagDir, `${id}-dark.svg`), fn('dark'), 'utf8');
    count += 2;
  }
  return count;
}
