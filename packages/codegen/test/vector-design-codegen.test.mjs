import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset, createDefaultNode, exportGraphToFigmaBundle } from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('Verifier (DES001-DES004) + ALL 5 CodeGen Targets + SVG + Real Figma Export for Vector Design presets', () => {
  for (const key of ['vector_design_saas_studio', 'design_component_kit_studio']) {
    const g = clonePreset(key);
    const ver = verifyGraph(g);
    const errors = ver.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errors.length, 0, `${key} must verify with 0 errors (got ${errors.map((e) => e.message).join('; ')})`);

    // 1. Lean 4 decidable bounds proofs
    const lean = generateLeanSpec(g);
    assert.ok(lean.includes('DesignFrameSpec') && lean.includes('_bounds_valid'), `${key} Lean 4 must emit decidable frame bounds proofs`);
    assert.ok(lean.includes('design_audit_score_bounded'), `${key} Lean 4 must emit design audit theorem`);

    // 2. React TSX
    const tsx = generateReactTsx(g);
    assert.ok(tsx.includes('LeanUiDesignArtboardView') && tsx.includes('LEANUI_FIGMA_PLUGIN_CODE'), `${key} React TSX must emit design view + Figma plugin export`);

    // 3. Standalone HTML
    const html = generateStandaloneHtml(g);
    assert.ok(html.includes('__LEANUI_VECTOR_DESIGN__') && html.includes('figmaDocumentJson'), `${key} HTML must embed vector design runtime`);

    // 4. Uno 7 C#
    const uno = generateUnoReactorCs(g);
    assert.ok(uno.includes('LeanUiVectorDesignSystem') && uno.includes('DesignTokenRecord'), `${key} Uno C# must emit typed design token records`);

    // 5. FerroUI Rust
    const rust = generateFerroUIRs(g);
    assert.ok(rust.includes('DesignTokenSpec') && rust.includes('DESIGN_HEURISTIC_SCORE'), `${key} FerroUI Rust must emit typed token specs`);

    // 6. SVG Diagram
    const svg = renderDiagramSvg(g, { mode: 'graph', theme: 'light' });
    assert.ok(svg.svg.includes('<svg'), `${key} SVG diagram must render cleanly`);

    // 7. Real Figma Export Bundle
    const fig = exportGraphToFigmaBundle(g);
    assert.ok(fig.stats.frames >= 1 && fig.stats.components >= 1 && fig.stats.variables >= 4);
  }

  // Verify DES001, DES002, DES003 & DES004 catch invalid inputs
  const bad = {
    title: 'BadDesign',
    nodes: [
      { ...createDefaultNode('design_frame', 1, 0, 0), width: 0, height: 100 },
      { ...createDefaultNode('design_text', 1, 0, 0), fontSize: 4 },
      { ...createDefaultNode('design_variable_atom', 1, 0, 0), lightValue: 'not-a-hex' },
      { ...createDefaultNode('design_paint_atom', 1, 0, 0), opacity: 2.5 }
    ],
    edges: []
  };
  const diagCodes = new Set(verifyGraph(bad).diagnostics.map((d) => d.code));
  assert.ok(diagCodes.has('DES001'));
  assert.ok(diagCodes.has('DES002'));
  assert.ok(diagCodes.has('DES003'));
  assert.ok(diagCodes.has('DES004'));
});
