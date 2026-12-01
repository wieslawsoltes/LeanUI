import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 codegen targets + SVG diagram emit Rich Text Document artifacts for rich_doc_editor & contract_report_builder', () => {
  for (const key of ['rich_doc_editor', 'contract_report_builder']) {
    const g = clonePreset(key);

    const lean = generateLeanSpec(g, { importLeanUI: false });
    assert.ok(lean.includes('structure RichDocumentSpec'), `${key} Lean RichDocumentSpec`);
    assert.ok(lean.includes('structure DocSectionSpec'), `${key} Lean DocSectionSpec`);
    assert.ok(lean.includes('_heading_valid'), `${key} Lean heading theorem`);
    assert.ok(lean.includes('_title_nonempty'), `${key} Lean title theorem`);

    const react = generateReactTsx(g);
    assert.ok(react.includes('LeanRichDocumentView'), `${key} React LeanRichDocumentView`);
    assert.ok(react.includes('RICH_DOC_SECTIONS'), `${key} React sections`);
    assert.ok(react.includes('Export MD'), `${key} React export button`);

    const html = generateStandaloneHtml(g);
    assert.ok(html.includes('data-lean-richdoc='), `${key} HTML richdoc attr`);
    assert.ok(html.includes('__renderAllRichDocs'), `${key} HTML runtime`);

    const uno = generateUnoReactorCs(g);
    assert.ok(uno.includes('class RichDocumentModel'), `${key} Uno RichDocumentModel`);
    assert.ok(uno.includes('ExportMarkdown()'), `${key} Uno ExportMarkdown`);

    const ferro = generateFerroUIRs(g);
    assert.ok(ferro.includes('pub struct RichDocument'), `${key} FerroUI RichDocument`);
    assert.ok(ferro.includes('pub fn export_markdown'), `${key} FerroUI export_markdown`);

    const diag = renderDiagramSvg(g, { mode: 'clean' });
    assert.ok(diag.svg.includes('RichDoc'), `${key} SVG RichDoc badge`);
  }
});

test('All 5 codegen targets + SVG diagrams emit atomic Rich Text nodes & reusable sub-program fragments', () => {
  const g1 = clonePreset('rich_doc_node_graph');
  const lean1 = generateLeanSpec(g1, { importLeanUI: false });
  assert.ok(lean1.includes('structure DocInlineSpec'));
  assert.ok(lean1.includes('structure DocStyleSpec'));
  assert.ok(lean1.includes('def richDocListItemCount'));
  const react1 = generateReactTsx(g1);
  assert.ok(react1.includes('RICH_DOC_INLINES'));
  assert.ok(react1.includes('RICH_DOC_LIST_ITEMS'));
  assert.ok(react1.includes('RICH_DOC_STYLES'));
  const html1 = generateStandaloneHtml(g1);
  assert.ok(html1.includes('__DOC_INLINES__') && html1.includes('__DOC_LIST_ITEMS__'));
  const uno1 = generateUnoReactorCs(g1);
  assert.ok(uno1.includes('public List<InlineRun> InlineRuns'));
  const ferro1 = generateFerroUIRs(g1);
  assert.ok(ferro1.includes('pub struct RichDocument'));
  const svg1 = renderDiagramSvg(g1, { mode: 'clean' });
  assert.ok(/TblHdr|TblRow|DocSty|Check/.test(svg1.svg));

  const g2 = clonePreset('rich_doc_subprograms');
  const lean2 = generateLeanSpec(g2, { importLeanUI: false });
  assert.ok(lean2.includes('structure DocFragmentSpec'));
  assert.ok(lean2.includes('_columns_valid'));
  assert.ok(lean2.includes('ComplianceSection'));
  const react2 = generateReactTsx(g2);
  assert.ok(react2.includes('RICH_DOC_FRAGMENTS') && react2.includes('VolumeDiscountFragment'));
  const uno2 = generateUnoReactorCs(g2);
  assert.ok(uno2.includes('DocumentFragmentSpec') && uno2.includes('VolumeDiscountFragment'));
  const ferro2 = generateFerroUIRs(g2);
  assert.ok(ferro2.includes('DocBlock::Fragment') && ferro2.includes('VolumeDiscountFragment'));
  const svg2 = renderDiagramSvg(g2, { mode: 'clean' });
  assert.ok(svg2.svg.includes('DocFrag'));
});
