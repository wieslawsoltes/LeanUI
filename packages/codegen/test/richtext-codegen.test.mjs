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
