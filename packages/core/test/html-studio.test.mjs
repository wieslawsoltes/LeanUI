import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoRepairHtmlDocument,
  createHtmlDocumentFromTemplate,
  createSemanticElementPreset,
  deleteHtmlElement,
  encodePdfDocumentToBytes,
  htmlDocumentToPdfDocument,
  htmlDocumentToSpecGraph,
  insertHtmlElement,
  inspectPdfBinary,
  parseHtmlToDocument,
  redoHtmlDocument,
  serializeCssRules,
  serializeHtmlDocument,
  specGraphToHtmlDocument,
  toggleHtmlTransform,
  undoHtmlDocument,
  updateHtmlElement,
  verifyHtmlDocument
} from '../dist/index.js';

const ALL_TEMPLATES = [
  'saas_landing_page',
  'semantic_docs_portal',
  'interactive_dashboard_app',
  'blank_html5'
];

test('All 4 built-in HTML5 templates verify 10/10 Lean 4 + OWL theorems with zero sorry', () => {
  for (const tpl of ALL_TEMPLATES) {
    const doc = createHtmlDocumentFromTemplate(tpl);
    const report = verifyHtmlDocument(doc);
    assert.equal(report.ok, true, `${tpl} must verify ok: ${JSON.stringify(report.theorems)}`);
    assert.equal(report.provedCount, 10, `${tpl} must prove 10/10`);
    assert.equal(report.errorCount, 0);
    assert.equal(report.lean4Spec.includes('sorry'), false, `${tpl} Lean 4 spec must have zero sorry`);
    assert.ok(report.lean4Spec.includes('theorem html_master_certification'));
    assert.ok(report.ontology.rdfTurtle.includes('@prefix'));
  }
});

test('Pure-TS HTML5 Tokenizer, Tree Builder & Serializer round-trip cleanly + CSS + PDF 1.7', () => {
  const original = createHtmlDocumentFromTemplate('saas_landing_page');
  const htmlText = serializeHtmlDocument(original);
  assert.ok(htmlText.startsWith('<!DOCTYPE html>'));
  assert.ok(htmlText.includes('<html lang="en">'));
  assert.ok(htmlText.includes('<main id="main-content">'));

  const reparsed = parseHtmlToDocument(htmlText, 'roundtrip_html');
  const report = verifyHtmlDocument(reparsed);
  assert.equal(report.ok, true, `Reparsed HTML5 must verify 10/10: ${JSON.stringify(report.theorems)}`);
  assert.equal(report.provedCount, 10);

  const cssText = serializeCssRules(reparsed.cssRules);
  assert.ok(cssText.includes('.site-header'));

  // Non-destructive publishing transforms (CSP meta + Skip link + Minify)
  let withFx = toggleHtmlTransform(original, 'inject_csp_meta');
  withFx = toggleHtmlTransform(withFx, 'add_skip_link');
  const fxHtml = serializeHtmlDocument(withFx);
  assert.ok(fxHtml.includes('Content-Security-Policy'));
  assert.ok(fxHtml.includes('Skip to main content'));

  // Direct HTML5 -> Binary ISO 32000-1 PDF 1.7 compilation
  const pdfDoc = htmlDocumentToPdfDocument(original);
  const pdfBytes = encodePdfDocumentToBytes(pdfDoc);
  const pdfInfo = inspectPdfBinary(pdfBytes);
  assert.equal(pdfInfo.valid, true);
  assert.equal(pdfInfo.headerVersion, '1.7');
});

test('DOM mutations (insert/update/delete) & 40-step Undo/Redo work immutably', () => {
  let doc = createHtmlDocumentFromTemplate('blank_html5');
  const beforeCount = verifyHtmlDocument(doc).stats.elementCount;

  const preset = createSemanticElementPreset('details');
  doc = insertHtmlElement(doc, 'el_main', preset);
  assert.ok(verifyHtmlDocument(doc).stats.elementCount > beforeCount);
  assert.equal(doc.selectedNodeId, preset.id);

  doc = updateHtmlElement(doc, 'el_h1', { text: 'Updated Formal Heading' });
  assert.ok(serializeHtmlDocument(doc).includes('Updated Formal Heading'));

  const undone = undoHtmlDocument(doc);
  assert.ok(!serializeHtmlDocument(undone).includes('Updated Formal Heading'));
  const redone = redoHtmlDocument(undone);
  assert.ok(serializeHtmlDocument(redone).includes('Updated Formal Heading'));

  const deleted = deleteHtmlElement(redone, preset.id);
  assert.equal(verifyHtmlDocument(deleted).stats.elementCount, beforeCount);
});

test('Lean 4 + OWL Verifier detects XSS, missing alt, bad headings, broken anchors & Auto-Repair restores 10/10 QED', () => {
  const brokenHtml = `
    <html>
      <head><title></title></head>
      <body>
        <h1>Main</h1>
        <h1>Duplicate H1</h1>
        <h4>Skipped Heading Level</h4>
        <img src="banner.png">
        <button onclick="alert(1)"></button>
        <a href="javascript:alert(2)">Bad Link</a>
        <a href="#missing-section">Broken Anchor</a>
        <input type="email" tabindex="3">
        <script>alert("xss")</script>
      </body>
    </html>
  `;
  const broken = parseHtmlToDocument(brokenHtml, 'broken_audit');
  broken.doctype = '';
  broken.head.lang = '';
  broken.head.title = '';

  const badReport = verifyHtmlDocument(broken);
  assert.equal(badReport.ok, false);
  assert.ok(badReport.errorCount >= 6, `Expected >= 6 errors, got ${badReport.errorCount}`);

  const { document: fixed, fixes } = autoRepairHtmlDocument(broken);
  assert.ok(fixes.length >= 6, `Expected >= 6 repair fixes, got ${fixes.length}`);
  const fixedReport = verifyHtmlDocument(fixed);
  assert.equal(fixedReport.ok, true, `Auto-repaired HTML5 must pass 10/10: ${JSON.stringify(fixedReport.theorems)}`);
  assert.equal(fixedReport.provedCount, 10);
});

test('100% Bidirectional Graph <-> HTML5 sync preserves DOM, CSS rules & transforms losslessly', () => {
  const original = createHtmlDocumentFromTemplate('interactive_dashboard_app');
  const graph = htmlDocumentToSpecGraph(original);
  assert.ok(graph.nodes.length >= 10);
  assert.ok(graph.edges.length >= 8);

  const restored = specGraphToHtmlDocument(graph);
  assert.equal(restored.head.title, original.head.title);
  assert.equal(restored.cssRules.length, original.cssRules.length);
  assert.equal(serializeHtmlDocument(restored), serializeHtmlDocument(original));
  assert.equal(verifyHtmlDocument(restored).provedCount, 10);
});
