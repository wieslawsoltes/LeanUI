import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Generates 6 bespoke, deterministic Light + Dark annotated SVG architecture diagrams
 * (12 SVG assets total) for the 10-chapter LeanUI Graph Language (.lui) Handbook (`docs/lui/`).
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
  <rect width="${width}" height="${height}" rx="12" fill="${c.bg}" />
  <rect width="${width}" height="${height}" rx="12" fill="url(#dotGrid)" />
  <rect x="0" y="0" width="${width}" height="64" rx="12" fill="${c.surface}" />
  <line x1="0" y1="64" x2="${width}" y2="64" stroke="${c.border}" stroke-width="1" />
  <text x="24" y="29" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="800" fill="${c.text}">${esc(title)}</text>
  <text x="24" y="49" font-family="Inter, system-ui, sans-serif" font-size="11.5" fill="${c.muted}">${esc(subtitle)}</text>
  <rect x="${width - 196}" y="19" width="174" height="26" rx="13" fill="${c.indigoBg}" stroke="${c.indigo}" stroke-width="1" />
  <text x="${width - 109}" y="36" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700" fill="${c.indigo}">${esc(badgeText)}</text>
  ${body}
</svg>`;
}

function card(c, x, y, w, h, accent, accentBg, kicker, heading, lines) {
  const lineEls = lines
    .map(
      (ln, idx) =>
        `<text x="${x + 14}" y="${y + 62 + idx * 17}" font-family="ui-monospace, monospace" font-size="10.5" fill="${c.text2}">${esc(ln)}</text>`
    )
    .join('\n    ');
  return `
  <g filter="url(#cardShadow)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
    <rect x="${x}" y="${y}" width="${w}" height="24" rx="9" fill="${accentBg}" />
    <rect x="${x}" y="${y + 16}" width="${w}" height="8" fill="${accentBg}" />
    <line x1="${x}" y1="${y + 24}" x2="${x + w}" y2="${y + 24}" stroke="${c.border}" stroke-width="1" />
    <text x="${x + 12}" y="${y + 16}" font-family="ui-monospace, monospace" font-size="9.5" font-weight="800" fill="${accent}">${esc(kicker)}</text>
    <text x="${x + 14}" y="${y + 43}" font-family="Inter, system-ui, sans-serif" font-size="12.5" font-weight="700" fill="${c.text}">${esc(heading)}</text>
    ${lineEls}
  </g>`;
}

function pill(c, x, y, w, text, fg, bg) {
  return `
  <rect x="${x}" y="${y}" width="${w}" height="24" rx="6" fill="${bg}" stroke="${fg}" stroke-width="1" />
  <text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" font-weight="700" fill="${fg}">${esc(text)}</text>`;
}

/** 1. 3-Way Bidirectional Sync Architecture */
function svg3WaySync(theme) {
  const c = palette(theme);
  const body = `
    ${card(c, 28, 92, 260, 146, c.blue, c.blueBg, 'SURFACE 1 · VISUAL', 'Visual Node Graph Canvas', [
      '• 246 NodeKinds (82 Tier-0)',
      '• Drag/Drop, Multi-Select, Zoom',
      '• Inspector Property Editing',
      '• Emits canonical SpecGraph'
    ])}
    ${card(c, 350, 92, 280, 146, c.violet, c.violetBg, 'SURFACE 2 · TEXTUAL DSL', 'LeanUI Graph Language (.lui)', [
      '• Lexer + Resilient Parser',
      '• 100% Lossless Bijection',
      '• LSP 3.17 (Studio + External)',
      '• Exact LuiSourceMap Spans'
    ])}
    ${card(c, 692, 92, 260, 146, c.emerald, c.emeraldBg, 'SURFACE 3 · RUNTIME & PROOFS', 'Live UI + Formal Proofs', [
      '• Interactive Live App Preview',
      '• 128 Static Verifier Rules',
      '• Lean 4 WASM / Native Kernel',
      '• 45 Native CodeGen Targets'
    ])}

    <!-- Bidirectional arrows -->
    <line x1="292" y1="150" x2="346" y2="150" stroke="${c.blue}" stroke-width="2.2" marker-end="url(#arrowBlue)" />
    <line x1="346" y1="176" x2="292" y2="176" stroke="${c.violet}" stroke-width="2.2" marker-end="url(#arrowViolet)" />
    <text x="319" y="143" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" font-weight="700" fill="${c.blue}">print</text>
    <text x="319" y="191" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" font-weight="700" fill="${c.violet}">compile</text>

    <line x1="634" y1="150" x2="688" y2="150" stroke="${c.emerald}" stroke-width="2.2" marker-end="url(#arrowEmerald)" />
    <line x1="688" y1="176" x2="634" y2="176" stroke="${c.blue}" stroke-width="2.2" marker-end="url(#arrowBlue)" />
    <text x="661" y="143" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" font-weight="700" fill="${c.emerald}">eval</text>
    <text x="661" y="191" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" font-weight="700" fill="${c.blue}">select</text>

    <!-- Verification Spine -->
    <line x1="490" y1="240" x2="490" y2="274" stroke="${c.violet}" stroke-width="2" marker-end="url(#arrowViolet)" />
    ${card(c, 28, 280, 924, 114, c.emerald, c.emeraldBg, 'FORMAL VERIFICATION SPINE · 0 SORRY · INIT-ONLY LEAN 4', 'Machine-Checked Lowering & Certification Chain', [
      'LuiCompilerProof (8 Thms)  ──►  Canonical SSA GraphIR (7 Thms)  ──►  Proof-Carrying LLVM IR (@llvm.assume)',
      '  • lui_lex_parse_clean           • AcyclicByRank & SsaUnique         • Alive2 BitVec 64 TV (src ⊑ tgt)',
      '  • lui_roundtrip_bijection       • OwnershipSafe (0 UAF/Leak)        • Constant-Time Crypto & eBPF WCET'
    ])}
  `;
  return wrapSvg(theme, 980, 418, '3-Way Bidirectional Graph ⇄ .lui ⇄ Live UI Sync', 'One canonical SpecGraph authored visually, textually, or programmatically with machine-checked Lean 4 proofs', 'LUI · 100% LOSSLESS', body);
}

/** 2. Syntax Anatomy Diagram */
function svgSyntaxAnatomy(theme) {
  const c = palette(theme);
  const body = `
    <g filter="url(#cardShadow)">
      <rect x="28" y="88" width="560" height="312" rx="10" fill="${c.surface}" stroke="${c.border}" stroke-width="1.3" />
      <rect x="28" y="88" width="560" height="28" rx="10" fill="${c.surfaceAlt}" />
      <line x1="28" y1="116" x2="588" y2="116" stroke="${c.border}" stroke-width="1" />
      <text x="42" y="106" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="${c.muted}">counter.lui — Annotated Syntax Breakdown</text>

      <text x="42" y="142" font-family="ui-monospace, monospace" font-size="11.5" fill="${c.muted}">-- Header comment preserved by formatter</text>
      <text x="42" y="164" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}"><tspan fill="${c.violet}" font-weight="700">graph</tspan> <tspan fill="${c.blue}" font-weight="700">SafeCounter</tspan> {</text>
      <text x="42" y="188" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  <tspan fill="${c.violet}" font-weight="700">state</tspan> count : <tspan fill="${c.cyan}" font-weight="700">Nat</tspan> = <tspan fill="${c.amber}">0</tspan> <tspan fill="${c.emerald}" font-weight="700">@id(st_c)</tspan> <tspan fill="${c.emerald}">@(40, 260)</tspan></text>
      <text x="42" y="212" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  <tspan fill="${c.violet}" font-weight="700">invariant</tspan> ok = count &lt;= 10 <tspan fill="${c.emerald}" font-weight="700">@id(inv_ok)</tspan></text>
      <text x="42" y="236" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  <tspan fill="${c.violet}" font-weight="700">lean_theorem</tspan> step_ok {</text>
      <text x="42" y="256" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">    <tspan fill="${c.blue}">statement</tspan>: <tspan fill="${c.emerald}">"c ≤ 10 → c ≤ 10"</tspan></text>
      <text x="42" y="276" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">    <tspan fill="${c.blue}">tactics</tspan>: <tspan fill="${c.emerald}">"omega"</tspan></text>
      <text x="42" y="296" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  } <tspan fill="${c.emerald}" font-weight="700">@id(thm_1)</tspan></text>
      <text x="42" y="320" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  <tspan fill="${c.violet}" font-weight="700">view</tspan> <tspan fill="${c.cyan}" font-weight="700">button</tspan> IncBtn { <tspan fill="${c.blue}">label</tspan>: <tspan fill="${c.emerald}">"+1"</tspan> } <tspan fill="${c.emerald}" font-weight="700">@id(vw_b)</tspan></text>
      <text x="42" y="344" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  <tspan fill="${c.violet}" font-weight="700">atomic</tspan> <tspan fill="${c.cyan}" font-weight="700">math_op</tspan> Sum { <tspan fill="${c.blue}">op</tspan>: <tspan fill="${c.emerald}">"add"</tspan> } <tspan fill="${c.emerald}" font-weight="700">@id(m1)</tspan></text>
      <text x="42" y="368" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">  <tspan fill="${c.violet}" font-weight="700">wire</tspan> st_c.<tspan fill="${c.blue}">val</tspan> <tspan fill="${c.amber}" font-weight="700">-&gt;</tspan> inv_ok.<tspan fill="${c.blue}">check</tspan> <tspan fill="${c.emerald}">@id(e1)</tspan></text>
      <text x="42" y="388" font-family="ui-monospace, monospace" font-size="12" fill="${c.text}">}</text>
    </g>

    <!-- Callout Cards on Right -->
    ${card(c, 622, 88, 330, 68, c.violet, c.violetBg, '1 · FIRST-CLASS SHORTHANDS', '9 Built-In Reactive & Proof Keywords', [
      'state · computed · predicate · action · invariant'
    ])}
    ${card(c, 622, 168, 330, 68, c.cyan, c.cyanBg, '2 · PREFIXED FORMS (ALL 246 KINDS)', 'view / atomic / node + NodeKind', [
      '82 Tier-0 Atomics + 164 Atomic-Backed Kinds'
    ])}
    ${card(c, 622, 248, 330, 68, c.emerald, c.emeraldBg, '3 · ANNOTATIONS (OPTIONAL)', '@id · @(x, y) · @size(w, h) · @cat', [
      'Omit @(x, y) for clean auto-column layout'
    ])}
    ${card(c, 622, 328, 330, 72, c.amber, c.amberBg, '4 · TYPED WIRES', 'wire src.outPort -> dst.inPort', [
      'Resolves @id or name; checks isPortCompatible'
    ])}

    <line x1="588" y1="184" x2="620" y2="122" stroke="${c.violet}" stroke-width="1.5" stroke-dasharray="4 3" />
    <line x1="588" y1="316" x2="620" y2="202" stroke="${c.cyan}" stroke-width="1.5" stroke-dasharray="4 3" />
    <line x1="588" y1="208" x2="620" y2="282" stroke="${c.emerald}" stroke-width="1.5" stroke-dasharray="4 3" />
    <line x1="588" y1="364" x2="620" y2="364" stroke="${c.amber}" stroke-width="1.5" stroke-dasharray="4 3" />
  `;
  return wrapSvg(theme, 980, 422, 'Anatomy of a LeanUI Graph Language (.lui) Program', '19 lexical token kinds, 18 reserved keywords, resilient parser & exact 0-based LSP spans', 'EBNF · 12 FORMS', body);
}

/** 3. Typed Wire Resolution & Port Compatibility */
function svgWirePortTyping(theme) {
  const c = palette(theme);
  const body = `
    ${card(c, 28, 92, 250, 128, c.blue, c.blueBg, 'SOURCE NODE', 'st_count (state)', [
      'OUT val : Nat',
      'IN  mutate : Effect',
      'GraphIR: %st_count (rank 0)'
    ])}
    ${card(c, 360, 92, 260, 128, c.amber, c.amberBg, 'TYPE CHECKER (LUI005–007)', 'isPortCompatible(out, in)', [
      '1. Resolve @id -> fallback name',
      '2. findPortDef(src, "val", out)',
      '3. findPortDef(dst, "in", in)',
      '4. Check accepts[] / widening'
    ])}
    ${card(c, 702, 92, 250, 128, c.emerald, c.emeraldBg, 'TARGET NODE', 'cmp_rem (computed)', [
      'IN  in : AnyValue',
      'OUT out : Nat',
      'GraphIR: %cmp_rem (rank 1)'
    ])}

    <line x1="280" y1="156" x2="356" y2="156" stroke="${c.blue}" stroke-width="2.2" marker-end="url(#arrowBlue)" />
    <line x1="622" y1="156" x2="698" y2="156" stroke="${c.emerald}" stroke-width="2.2" marker-end="url(#arrowEmerald)" />

    ${card(c, 28, 250, 924, 134, c.violet, c.violetBg, 'PORT COMPATIBILITY & WIDENING RULES (packages/core/src/graph/ports.ts)', 'Static Soundness Guaranteed Before Canvas Sync & Lean 4 Lowering', [
      '• AnyValue source        ──►  Compatible with ANY target input port',
      '• MathSignal source      ──►  Widens to MathSignal | ShaderExpr | ShaderUniform | Nat | Int | Display | AnyValue',
      '• TemplateBinding source ──►  Coerces to TemplateBinding | String | Nat | Int | Bool | Display | Resource | AnyValue',
      '• All other PortTypes    ──►  Strict membership: inPort.accepts.includes(outPort.portType)   (else LUI006 Error)'
    ])}
  `;
  return wrapSvg(theme, 980, 408, 'Typed Wire Resolution & Static Port Compatibility', 'Every wire is checked at edit time, surfaced via LSP Inlay Hints, and certified in Lean 4', 'LUI005 · 006 · 007', body);
}

/** 4. Compiler Self-Proof, GraphIR & LLVM IR Pipeline */
function svgCompilerProofPipeline(theme) {
  const c = palette(theme);
  const body = `
    ${card(c, 28, 92, 200, 148, c.violet, c.violetBg, 'STAGE 1 · FRONTEND', '.lui Source & AST', [
      'tokenizeLui()',
      'parseLui()',
      'compileLuiToSpecGraph()',
      'LuiSourceMap (LSP)'
    ])}
    ${card(c, 266, 92, 218, 148, c.emerald, c.emeraldBg, 'STAGE 2 · SELF-PROOF', 'LuiCompilerProof (8 Thms)', [
      '• lui_lex_parse_clean',
      '• lui_all_node_kinds_valid',
      '• lui_wire_port_types_sound',
      '• lui_roundtrip_*_bijection'
    ])}
    ${card(c, 522, 92, 206, 148, c.blue, c.blueBg, 'STAGE 3 · SSA IR', 'GraphIR (7 Theorems)', [
      '• UniqueIds & Closed',
      '• AcyclicByRank (DAG)',
      '• SsaUnique (%v_i)',
      '• Ownership & Budget'
    ])}
    ${card(c, 766, 92, 186, 148, c.amber, c.amberBg, 'STAGE 4 · BACKEND', 'LLVM IR & 45 Targets', [
      '• @llvm.assume hints',
      '• Alive2 BitVec 64 TV',
      '• CT Crypto & WCET',
      '• 45 Native Targets'
    ])}

    <line x1="230" y1="166" x2="262" y2="166" stroke="${c.violet}" stroke-width="2" marker-end="url(#arrowViolet)" />
    <line x1="486" y1="166" x2="518" y2="166" stroke="${c.emerald}" stroke-width="2" marker-end="url(#arrowEmerald)" />
    <line x1="730" y1="166" x2="762" y2="166" stroke="${c.blue}" stroke-width="2" marker-end="url(#arrowBlue)" />

    <g filter="url(#cardShadow)">
      <rect x="28" y="268" width="924" height="106" rx="9" fill="${c.surface}" stroke="${c.border}" stroke-width="1.2" />
      <text x="44" y="294" font-family="Inter, system-ui, sans-serif" font-size="12.5" font-weight="800" fill="${c.text}">Zero-Sorry Lean 4 Verification Certificates (Init-Only · Browser WASM + Native Lake)</text>
      ${pill(c, 44, 310, 210, '8 Compiler Self-Proofs', c.emerald, c.emeraldBg)}
      ${pill(c, 268, 310, 206, '7 SSA GraphIR Theorems', c.blue, c.blueBg)}
      ${pill(c, 488, 310, 216, 'App Spec + User Theorems', c.violet, c.violetBg)}
      ${pill(c, 718, 310, 218, 'BitVec 64 TV + CT/WCET', c.amber, c.amberBg)}
      <text x="44" y="356" font-family="ui-monospace, monospace" font-size="10.5" fill="${c.muted}">Entry point: compileLuiFullPipeline(source)  |  CLI: leanui lang prove  |  LSP: leanui/verifyFullPipeline</text>
    </g>
  `;
  return wrapSvg(theme, 980, 398, 'End-to-End .lui Compiler Proof & Lowering Pipeline', 'From .lui source text through machine-checked Lean 4 certificates to Proof-Carrying LLVM IR & 45 CodeGen targets', '15+ LEAN 4 PROOFS', body);
}

/** 5. Studio Bidirectional Editor Layout */
function svgStudioEditorLayout(theme) {
  const c = palette(theme);
  const body = `
    <!-- Outer Studio Frame -->
    <g filter="url(#cardShadow)">
      <rect x="28" y="86" width="924" height="314" rx="10" fill="${c.surface}" stroke="${c.border}" stroke-width="1.3" />
      <!-- Top 32px Compact Toolbar -->
      <rect x="28" y="86" width="924" height="34" rx="10" fill="${c.surfaceAlt}" />
      <line x1="28" y1="120" x2="952" y2="120" stroke="${c.border}" stroke-width="1" />
      ${pill(c, 40, 91, 66, 'Split', c.blue, c.blueBg)}
      ${pill(c, 114, 91, 92, 'From Graph', c.text2, c.surface)}
      ${pill(c, 214, 91, 76, 'Format', c.text2, c.surface)}
      ${pill(c, 298, 91, 76, 'Rename', c.text2, c.surface)}
      ${pill(c, 382, 91, 66, 'Hints', c.text2, c.surface)}
      ${pill(c, 456, 91, 76, 'Outline', c.text2, c.surface)}
      ${pill(c, 738, 91, 94, '✓ 11n/14w', c.emerald, c.emeraldBg)}
      ${pill(c, 840, 91, 98, 'λ Prove', c.violet, c.violetBg)}

      <!-- Left: Visual Canvas Split -->
      <rect x="40" y="132" width="330" height="256" rx="8" fill="${c.bg}" stroke="${c.border}" stroke-width="1" />
      <text x="54" y="152" font-family="ui-monospace, monospace" font-size="10" font-weight="700" fill="${c.blue}">VISUAL NODE CANVAS (50%)</text>
      <rect x="58" y="168" width="124" height="54" rx="6" fill="${c.surface}" stroke="${c.blue}" stroke-width="1.4" />
      <text x="70" y="188" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700" fill="${c.text}">count : Nat</text>
      <text x="70" y="206" font-family="ui-monospace, monospace" font-size="9.5" fill="${c.muted}">init := 0</text>
      <rect x="218" y="218" width="134" height="58" rx="6" fill="${c.surface}" stroke="${c.emerald}" stroke-width="1.4" />
      <text x="230" y="238" font-family="ui-monospace, monospace" font-size="10.5" font-weight="700" fill="${c.text}">withinBounds</text>
      <text x="230" y="256" font-family="ui-monospace, monospace" font-size="9.5" fill="${c.emerald}">⊢ count ≤ 10</text>
      <path d="M 182 195 C 202 195, 200 245, 218 245" fill="none" stroke="${c.blue}" stroke-width="1.8" marker-end="url(#arrowBlue)" />
      <text x="54" y="372" font-family="Inter, system-ui, sans-serif" font-size="10" fill="${c.muted}">Click node → highlights .lui line</text>

      <!-- Draggable Grid Splitter -->
      <rect x="378" y="132" width="8" height="256" rx="4" fill="${c.blueBg}" stroke="${c.blue}" stroke-width="1" />
      <text x="382" y="264" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="${c.blue}">⋮</text>

      <!-- Right: .lui Code Editor + Collapsible Drawer -->
      <rect x="394" y="132" width="546" height="156" rx="8" fill="${c.bg}" stroke="${c.border}" stroke-width="1" />
      <text x="408" y="152" font-family="ui-monospace, monospace" font-size="10" font-weight="700" fill="${c.violet}">.LUI LSP 3.17 EDITOR (50% · RESIZABLE 18%–82%)</text>
      <text x="408" y="176" font-family="ui-monospace, monospace" font-size="11" fill="${c.text}">1  <tspan fill="${c.violet}" font-weight="700">graph</tspan> BoundedCounter {</text>
      <text x="408" y="196" font-family="ui-monospace, monospace" font-size="11" fill="${c.text}">2    <tspan fill="${c.violet}" font-weight="700">state</tspan> count : <tspan fill="${c.cyan}">Nat</tspan> = <tspan fill="${c.amber}">0</tspan> <tspan fill="${c.emerald}">@id(st_count)</tspan> <tspan fill="${c.muted}">/* T0 · rank:0 */</tspan></text>
      <text x="408" y="216" font-family="ui-monospace, monospace" font-size="11" fill="${c.text}">3    <tspan fill="${c.violet}" font-weight="700">invariant</tspan> withinBounds = count &lt;= 10 <tspan fill="${c.emerald}">@id(inv_ok)</tspan></text>
      <text x="408" y="236" font-family="ui-monospace, monospace" font-size="11" fill="${c.text}">4    <tspan fill="${c.violet}" font-weight="700">wire</tspan> st_count.val <tspan fill="${c.amber}">-&gt;</tspan> inv_ok.check <tspan fill="${c.emerald}">✓ Nat → AnyValue</tspan></text>
      <text x="408" y="256" font-family="ui-monospace, monospace" font-size="11" fill="${c.text}">5  }</text>
      <text x="408" y="278" font-family="ui-monospace, monospace" font-size="9.5" fill="${c.muted}">Ctrl+Space IntelliSense · F12 Go-to-Def · F2 Rename · Shift+Alt+F Format</text>

      <!-- Bottom Collapsible Drawer -->
      <rect x="394" y="296" width="546" height="92" rx="8" fill="${c.surfaceAlt}" stroke="${c.border}" stroke-width="1" />
      ${pill(c, 404, 304, 118, 'λ Proofs (8/8)', c.emerald, c.emeraldBg)}
      ${pill(c, 530, 304, 102, 'Problems (0)', c.text2, c.surface)}
      ${pill(c, 640, 304, 96, '⚙ Pipeline', c.text2, c.surface)}
      <text x="408" y="348" font-family="ui-monospace, monospace" font-size="10.5" fill="${c.emerald}">✓ lui_lex_parse_clean   ✓ lui_all_node_kinds_valid   ✓ lui_wire_port_types_sound</text>
      <text x="408" y="368" font-family="ui-monospace, monospace" font-size="10.5" fill="${c.emerald}">✓ lui_roundtrip_node_bijection   ✓ lui_lsp_source_map_complete   [QED 8/8]</text>
    </g>
  `;
  return wrapSvg(theme, 980, 422, 'LeanUI Studio Bidirectional λ .lui Editor Architecture', 'Rule 10 Industrial Grayscale Light + Dark theme parity, resizable split pane & live verification drawer', 'STUDIO · LSP 3.17', body);
}

/** 6. Isomorphic LSP 3.17 Architecture */
function svgLspArchitecture(theme) {
  const c = palette(theme);
  const body = `
    ${card(c, 28, 92, 290, 292, c.violet, c.violetBg, 'SHARED CORE ENGINE', '@leanui/core/lang/lsp-service.ts', [
      'Zero external dependencies',
      '• getLuiDiagnostics()',
      '• getLuiSemanticTokens() (11 types)',
      '• getLuiCompletions() (246 kinds)',
      '• getLuiHover() (GraphIR + Ports)',
      '• getLuiDefinition() & References()',
      '• getLuiRenameEdits() (Atomic)',
      '• getLuiDocumentSymbols()',
      '• getLuiInlayHints() & CodeActions()',
      '• getLuiFoldingRanges() & CodeLens()',
      '• getLuiFormatEdits() (Lossless)'
    ])}

    ${card(c, 376, 92, 260, 128, c.blue, c.blueBg, 'BROWSER RUNTIME (0ms)', 'LeanUI Studio IDE', [
      'Direct in-process imports',
      'Live Graph ⇄ .lui ⇄ UI sync',
      'MathML Proof Drawer + WASM',
      'Zero server round-trips'
    ])}

    ${card(c, 376, 246, 260, 138, c.emerald, c.emeraldBg, 'STANDALONE SERVER', '@leanui/lsp-server (leanui-lsp)', [
      'JSON-RPC 2.0 Content-Length STDIO',
      'Merges @leanui/verifier diagnostics',
      '4 workspace/executeCommand actions',
      '3 leanui/* verification RPCs'
    ])}

    ${card(c, 692, 92, 260, 128, c.amber, c.amberBg, 'EXTERNAL EDITORS', 'Universal Editor Clients', [
      '• VS Code & Cursor (tmLanguage)',
      '• Neovim >= 0.11 (vim.lsp.config)',
      '• Helix & Zed (native LSP)',
      '• Emacs eglot & Sublime LSP'
    ])}

    ${card(c, 692, 246, 260, 138, c.cyan, c.cyanBg, 'AUTOMATION & AI AGENTS', 'CLI, CI/CD & MCP Server', [
      '• leanui lang emit|check|prove',
      '• MCP: compile_lui_code',
      '• MCP: export_graph_to_lui',
      '• MCP: inspect_lui_lsp'
    ])}

    <line x1="320" y1="156" x2="372" y2="156" stroke="${c.blue}" stroke-width="2" marker-end="url(#arrowBlue)" />
    <line x1="320" y1="312" x2="372" y2="312" stroke="${c.emerald}" stroke-width="2" marker-end="url(#arrowEmerald)" />
    <line x1="638" y1="286" x2="688" y2="164" stroke="${c.amber}" stroke-width="2" marker-end="url(#arrowHead)" />
    <line x1="638" y1="324" x2="688" y2="324" stroke="${c.cyan}" stroke-width="2" marker-end="url(#arrowBlue)" />
  `;
  return wrapSvg(theme, 980, 408, 'Isomorphic LSP 3.17 Engine & Universal Editor Ecosystem', 'One verified language service powering Browser Studio, STDIO external editors, CLI & AI Agent MCP tools', 'JSON-RPC 2.0 · LSP', body);
}

export function generateLuiDiagrams(diagDir) {
  const specs = [
    ['lui-3way-sync', svg3WaySync],
    ['lui-syntax-anatomy', svgSyntaxAnatomy],
    ['lui-wire-port-typing', svgWirePortTyping],
    ['lui-compiler-proof-pipeline', svgCompilerProofPipeline],
    ['lui-studio-editor-layout', svgStudioEditorLayout],
    ['lui-lsp-architecture', svgLspArchitecture]
  ];
  let count = 0;
  for (const [id, fn] of specs) {
    writeFileSync(join(diagDir, `${id}.svg`), fn('light'), 'utf8');
    writeFileSync(join(diagDir, `${id}-dark.svg`), fn('dark'), 'utf8');
    count += 2;
  }
  return count;
}
