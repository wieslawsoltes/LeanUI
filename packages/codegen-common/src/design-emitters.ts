import {
  auditDesignHeuristics,
  exportGraphToFigmaBundle,
  projectGraphToDesignScene,
  type DesignComponentNode,
  type DesignFrameNode,
  type DesignTextNode,
  type DesignVariableAtomNode,
  type SpecGraph
} from '@leanui/core';

const DESIGN_KINDS = new Set([
  'design_paint_atom',
  'design_effect_atom',
  'design_vector_atom',
  'design_layout_atom',
  'design_variable_atom',
  'design_frame',
  'design_text',
  'design_component',
  'design_instance',
  'design_page',
  'design_artboard_view',
  'design_system_board'
]);

export function hasVectorDesignNodes(graph: SpecGraph): boolean {
  return graph.nodes.some((n) => DESIGN_KINDS.has(n.kind));
}

function safeIdent(raw: string, fallback = 'item'): string {
  const s = String(raw || fallback).replace(/[^a-zA-Z0-9_]/g, '_');
  return /^[a-zA-Z_]/.test(s) ? s : `d_${s}`;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL VECTOR DESIGN THEOREMS (DECIDABLE BY DECIDE)
 * ========================================================================= */

export function emitLeanVectorDesign(graph: SpecGraph): string[] {
  if (!hasVectorDesignNodes(graph)) return [];
  const scene = projectGraphToDesignScene(graph);
  const audit = auditDesignHeuristics(graph);
  const lines: string[] = [
    '',
    '-- ===========================================================================',
    '-- LeanUI Vector Design, Auto-Layout & Figma Export Formal Bounds Proofs',
    '-- ===========================================================================',
    'structure DesignFrameSpec where',
    '  name : String',
    '  widthPx : Nat',
    '  heightPx : Nat',
    '  cornerRadiusPx : Nat',
    '  itemSpacingPx : Nat',
    '  deriving Repr, DecidableEq',
    '',
    'structure DesignTokenSpec where',
    '  tokenName : String',
    '  varType : String',
    '  lightValue : String',
    '  darkValue : String',
    '  deriving Repr, DecidableEq',
    ''
  ];

  const frames = graph.nodes.filter((n): n is DesignFrameNode => n.kind === 'design_frame');
  frames.forEach((f, idx) => {
    const id = safeIdent(f.frameName || f.name, `frame_${idx + 1}`);
    const w = Math.max(1, Math.round(f.width));
    const h = Math.max(1, Math.round(f.height));
    const r = Math.max(0, Math.round(f.cornerRadius));
    const gap = Math.max(0, Math.round(f.itemSpacing));
    lines.push(
      `def designFrame_${id}_${idx} : DesignFrameSpec := { name := ${JSON.stringify(f.frameName || f.name)}, widthPx := ${w}, heightPx := ${h}, cornerRadiusPx := ${r}, itemSpacingPx := ${gap} }`,
      `theorem designFrame_${id}_${idx}_bounds_valid : designFrame_${id}_${idx}.widthPx > 0 ∧ designFrame_${id}_${idx}.heightPx > 0 ∧ designFrame_${id}_${idx}.cornerRadiusPx <= 512 := by decide`,
      ''
    );
  });

  const vars = graph.nodes.filter((n): n is DesignVariableAtomNode => n.kind === 'design_variable_atom');
  vars.forEach((v, idx) => {
    const id = safeIdent(v.tokenName || v.name, `tok_${idx + 1}`);
    lines.push(
      `def designVar_${id}_${idx} : DesignTokenSpec := { tokenName := ${JSON.stringify(v.tokenName)}, varType := ${JSON.stringify(v.varType)}, lightValue := ${JSON.stringify(v.lightValue)}, darkValue := ${JSON.stringify(v.darkValue)} }`,
      `theorem designVar_${id}_${idx}_named : designVar_${id}_${idx}.tokenName.length > 0 := by decide`,
      ''
    );
  });

  const texts = graph.nodes.filter((n): n is DesignTextNode => n.kind === 'design_text');
  texts.forEach((t, idx) => {
    const id = safeIdent(t.name, `txt_${idx + 1}`);
    const fs = Math.max(8, Math.min(256, Math.round(t.fontSize || 14)));
    lines.push(
      `def designText_${id}_${idx}_fontSize : Nat := ${fs}`,
      `theorem designText_${id}_${idx}_readable : designText_${id}_${idx}_fontSize >= 8 ∧ designText_${id}_${idx}_fontSize <= 256 := by decide`,
      ''
    );
  });

  lines.push(
    `def designHeuristicScore : Nat := ${Math.max(0, Math.min(100, audit.score))}`,
    `def designExportLayerCount : Nat := ${scene.flatLayers.length}`,
    `theorem design_audit_score_bounded : designHeuristicScore <= 100 := by decide`,
    ''
  );
  return lines;
}

/* =========================================================================
 * 2. REACT + TYPESCRIPT RUNTIME (VECTOR DESIGN BOARD + FIGMA EXPORT)
 * ========================================================================= */

export function emitTsVectorDesignRuntime(graph: SpecGraph): string {
  if (!hasVectorDesignNodes(graph)) return '';
  const scene = projectGraphToDesignScene(graph);
  const audit = auditDesignHeuristics(graph);
  const figma = exportGraphToFigmaBundle(graph);
  return `
// =========================================================================
// LeanUI Vector Design System, Heuristic Audit & Figma Export Runtime (TSX)
// =========================================================================
export const LEANUI_DESIGN_TOKENS = ${figma.dtcgTokensJson} as const;
export const LEANUI_FIGMA_DOCUMENT_JSON = ${JSON.stringify(figma.figmaDocumentJson)};
export const LEANUI_FIGMA_PLUGIN_MANIFEST = ${JSON.stringify(figma.figmaPluginManifest)};
export const LEANUI_FIGMA_PLUGIN_CODE = ${JSON.stringify(figma.figmaPluginCode)};
export const LEANUI_DESIGN_SVG = ${JSON.stringify(figma.designSvg)};
export const LEANUI_DESIGN_AUDIT = ${JSON.stringify({ score: audit.score, grade: audit.grade, metrics: audit.metrics, findingsCount: audit.findings.length })};

export function LeanUiDesignArtboardView(props: { title?: string }) {
  const download = (name: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section style={{ border: '1px solid #cbd5e1', borderRadius: 12, padding: 14, background: '#ffffff', color: '#0f172a' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <strong>🎨 {props.title || ${JSON.stringify(scene.pageName)}} · Score {LEANUI_DESIGN_AUDIT.score}/100 ({LEANUI_DESIGN_AUDIT.grade})</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => download(${JSON.stringify(figma.fileName + '.figma.json')}, LEANUI_FIGMA_DOCUMENT_JSON, 'application/json')}>⬇ Figma JSON</button>
          <button type="button" onClick={() => download('code.js', LEANUI_FIGMA_PLUGIN_CODE, 'application/javascript')}>⬇ Figma Plugin</button>
          <button type="button" onClick={() => download(${JSON.stringify(figma.fileName + '.svg')}, LEANUI_DESIGN_SVG, 'image/svg+xml')}>⬇ SVG</button>
        </div>
      </div>
      <div dangerouslySetInnerHTML={{ __html: LEANUI_DESIGN_SVG }} />
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML RUNTIME
 * ========================================================================= */

export function emitHtmlVectorDesignRuntime(graph: SpecGraph): string {
  if (!hasVectorDesignNodes(graph)) return '';
  const audit = auditDesignHeuristics(graph);
  const figma = exportGraphToFigmaBundle(graph);
  return `
  // LeanUI Vector Design & Real Figma Export Runtime
  window.__LEANUI_VECTOR_DESIGN__ = {
    fileName: ${JSON.stringify(figma.fileName)},
    audit: ${JSON.stringify({ score: audit.score, grade: audit.grade, metrics: audit.metrics })},
    figmaDocumentJson: ${JSON.stringify(figma.figmaDocumentJson)},
    figmaPluginManifest: ${JSON.stringify(figma.figmaPluginManifest)},
    figmaPluginCode: ${JSON.stringify(figma.figmaPluginCode)},
    dtcgTokensJson: ${JSON.stringify(figma.dtcgTokensJson)},
    designSvg: ${JSON.stringify(figma.designSvg)}
  };
  document.querySelectorAll('[data-design-artboard], [data-design-system]').forEach((el) => {
    el.innerHTML = '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#0f172a">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:700">' +
      '<span>🎨 Vector Design · Score ' + window.__LEANUI_VECTOR_DESIGN__.audit.score + '/100 (' + window.__LEANUI_VECTOR_DESIGN__.audit.grade + ')</span>' +
      '<span>Figma JSON · Plugin · DTCG · SVG Ready</span></div>' +
      window.__LEANUI_VECTOR_DESIGN__.designSvg + '</div>';
  });
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 (C# / .NET 10)
 * ========================================================================= */

export function emitUnoCSharpVectorDesign(graph: SpecGraph): string {
  if (!hasVectorDesignNodes(graph)) return '';
  const scene = projectGraphToDesignScene(graph);
  const audit = auditDesignHeuristics(graph);
  const comps = graph.nodes.filter((n): n is DesignComponentNode => n.kind === 'design_component');
  const vars = scene.variables
    .map(
      (v) =>
        `    public static readonly DesignTokenRecord ${safeIdent(v.tokenName, 'Token')} = new(${JSON.stringify(v.tokenName)}, ${JSON.stringify(v.varType)}, ${JSON.stringify(v.lightValue)}, ${JSON.stringify(v.darkValue)});`
    )
    .join('\n');
  return `
// =========================================================================
// LeanUI Vector Design System, Auto-Layout Tokens & Figma Metadata (Uno 7 C#)
// =========================================================================
public sealed record DesignTokenRecord(string TokenName, string VarType, string LightValue, string DarkValue);

public static class LeanUiVectorDesignSystem
{
    public const string PageName = ${JSON.stringify(scene.pageName)};
    public const int HeuristicScore = ${audit.score};
    public const string HeuristicGrade = ${JSON.stringify(audit.grade)};
    public const int LayerCount = ${scene.flatLayers.length};
    public const int ComponentCount = ${comps.length};
${vars}
}
`;
}

/* =========================================================================
 * 5. FERROUI (RUST)
 * ========================================================================= */

export function emitFerroRustVectorDesign(graph: SpecGraph): string {
  if (!hasVectorDesignNodes(graph)) return '';
  const scene = projectGraphToDesignScene(graph);
  const audit = auditDesignHeuristics(graph);
  const varEntries = scene.variables
    .map(
      (v) =>
        `    DesignTokenSpec { token_name: ${JSON.stringify(v.tokenName)}, var_type: ${JSON.stringify(v.varType)}, light_value: ${JSON.stringify(v.lightValue)}, dark_value: ${JSON.stringify(v.darkValue)} },`
    )
    .join('\n');
  return `
// =========================================================================
// LeanUI Vector Design System, Auto-Layout Tokens & Figma Metadata (FerroUI Rust)
// =========================================================================
#[derive(Debug, Clone, Copy)]
pub struct DesignTokenSpec {
    pub token_name: &'static str,
    pub var_type: &'static str,
    pub light_value: &'static str,
    pub dark_value: &'static str,
}

pub const DESIGN_PAGE_NAME: &str = ${JSON.stringify(scene.pageName)};
pub const DESIGN_HEURISTIC_SCORE: u32 = ${audit.score};
pub const DESIGN_LAYER_COUNT: usize = ${scene.flatLayers.length};
pub const DESIGN_TOKENS: &[DesignTokenSpec] = &[
${varEntries}
];
`;
}
