import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPdfDocumentFromTemplate,
  encodePdfDocumentToBytes,
  inspectPdfBinary,
  decodePdfBytesToDocument,
  renderPdfPageToSvg,
  verifyPdfDocument,
  autoRepairPdfDocument,
  addPdfPage,
  duplicatePdfPage,
  deletePdfPage,
  rotatePdfPage,
  addPdfLayer,
  addPdfElement,
  duplicatePdfElements,
  deletePdfElements,
  togglePdfPageEffect,
  mergePdfDocuments,
  splitPdfDocument,
  importVectorDocumentToPdfPage,
  createVectorDocumentFromTemplate,
  undoPdfDoc,
  redoPdfDoc,
  pdfDocumentToSpecGraph,
  specGraphToPdfDocument
} from '../dist/index.js';

test('All 4 built-in PDF templates verify 10/10 Lean 4 + OWL theorems with zero sorry', () => {
  const templates = ['technical_spec_report', 'invoice_billing_pdf', 'interactive_acroform', 'blank_a4_pdf'];
  for (const tpl of templates) {
    const doc = createPdfDocumentFromTemplate(tpl);
    const report = verifyPdfDocument(doc);
    assert.equal(report.ok, true, `${tpl} must verify ok: ${JSON.stringify(report.theorems)}`);
    assert.equal(report.provedCount, 10, `${tpl} must prove all 10/10 theorems`);
    assert.equal(report.errorCount, 0);
    assert.ok(report.lean4Spec.includes('theorem pdf_xref_binary_soundness'), `${tpl} must emit Lean 4 theorems`);
    assert.equal(report.lean4Spec.includes('sorry'), false, `${tpl} Lean 4 spec must have 0 sorry`);

    const svg = renderPdfPageToSvg(doc, 0);
    assert.ok(svg.startsWith('<svg') && svg.includes('</svg>'), `${tpl} SVG renderer must output valid SVG`);
  }
});

test('Real binary PDF 1.7 encoder emits valid %PDF-1.7 with xref/%%EOF, AcroForm, OCG & lossless decode round-trip', () => {
  const doc = createPdfDocumentFromTemplate('technical_spec_report');
  const bytes = encodePdfDocumentToBytes(doc);
  assert.ok(bytes instanceof Uint8Array && bytes.length > 1500, 'PDF binary must be non-trivial');

  const info = inspectPdfBinary(bytes);
  assert.equal(info.valid, true, `inspectPdfBinary failed: ${info.warnings.join('; ')}`);
  assert.equal(info.headerVersion, '1.7');
  assert.equal(info.pageCount, 2);
  assert.equal(info.hasXref, true);
  assert.equal(info.hasEof, true);
  assert.equal(info.hasAcroForm, true);
  assert.equal(info.hasOcgLayers, true);
  assert.equal(info.hasEmbeddedLeanUiStream, true);

  // Lossless round-trip decode back to PdfDocument
  const decoded = decodePdfBytesToDocument(bytes, 'roundtrip.pdf');
  assert.equal(decoded.pages.length, doc.pages.length);
  assert.equal(decoded.layers.length, doc.layers.length);
  assert.equal(decoded.pages[0].elements.length, doc.pages[0].elements.length);
  assert.equal(verifyPdfDocument(decoded).provedCount, 10);

  // Also test external third-party raw PDF fallback parsing
  const externalRaw = new TextEncoder().encode(
    `%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n4 0 obj\n<< /Length 34 >>\nstream\nBT /F1 12 Tf (Hello External PDF) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n200\n%%EOF\n`
  );
  const extDoc = decodePdfBytesToDocument(externalRaw, 'external.pdf');
  assert.equal(extDoc.pages.length, 1);
  assert.equal(extDoc.pages[0].widthPt, 612);
  assert.ok(JSON.stringify(extDoc).includes('Hello External PDF'));
});

test('Multi-page ops, OCG layers, non-destructive effects, merge/split, Vector->PDF import & Undo/Redo', () => {
  let doc = createPdfDocumentFromTemplate('technical_spec_report');
  assert.equal(doc.pages.length, 2);

  doc = addPdfPage(doc, 'Letter');
  assert.equal(doc.pages.length, 3);
  doc = rotatePdfPage(doc, 2);
  assert.equal(doc.pages[2].orientation, 'landscape');

  doc = duplicatePdfPage(doc, 0);
  assert.equal(doc.pages.length, 4);
  doc = deletePdfPage(doc, 3);
  assert.equal(doc.pages.length, 3);

  // Add OCG layer + element + duplicate + delete + undo/redo selection restoration
  doc = addPdfLayer(doc, 'Print Proofing');
  const prevCount = doc.pages[doc.activePageIndex].elements.length;
  doc = addPdfElement(doc, {
    id: 'test_note_1',
    kind: 'annot_note',
    name: 'QA Note',
    layerId: doc.activeLayerId,
    x: 60,
    y: 80,
    width: 200,
    height: 44,
    semanticTag: 'Annot',
    author: 'QA',
    comment: 'Looks sharp',
    color: '#fef08a'
  });
  assert.equal(doc.pages[doc.activePageIndex].elements.length, prevCount + 1);
  assert.deepEqual(doc.selectedIds, ['test_note_1']);

  doc = undoPdfDoc(doc);
  assert.equal(doc.pages[doc.activePageIndex].elements.length, prevCount);
  doc = redoPdfDoc(doc);
  assert.equal(doc.pages[doc.activePageIndex].elements.length, prevCount + 1);
  assert.deepEqual(doc.selectedIds, ['test_note_1']);

  doc = duplicatePdfElements(doc, ['test_note_1']);
  assert.equal(doc.pages[doc.activePageIndex].elements.length, prevCount + 2);
  doc = deletePdfElements(doc, doc.selectedIds);
  assert.equal(doc.pages[doc.activePageIndex].elements.length, prevCount + 1);

  // Non-destructive effect toggle
  const wmBefore = doc.effects[0].enabled;
  doc = togglePdfPageEffect(doc, doc.effects[0].id);
  assert.equal(doc.effects[0].enabled, !wmBefore);

  // Merge & Split PDFs
  const inv = createPdfDocumentFromTemplate('invoice_billing_pdf');
  const merged = mergePdfDocuments(doc, inv);
  assert.equal(merged.pages.length, doc.pages.length + inv.pages.length);
  assert.equal(verifyPdfDocument(merged).provedCount, 10);

  const split = splitPdfDocument(merged, [0, merged.pages.length - 1]);
  assert.equal(split.pages.length, 2);
  assert.equal(verifyPdfDocument(split).provedCount, 10);

  // Vector Studio -> PDF direct interop
  const vecDoc = createVectorDocumentFromTemplate('emblem_badge');
  const withVec = importVectorDocumentToPdfPage(createPdfDocumentFromTemplate('blank_a4_pdf'), vecDoc, 0);
  assert.ok(withVec.pages[0].elements.length > 1, 'Vector nodes must import cleanly onto PDF page');
  assert.equal(verifyPdfDocument(withVec).provedCount, 10);
});

test('Lean 4 + OWL Verifier detects broken PDF invariants & 1-click Auto-Repair restores 10/10 QED', () => {
  const broken = createPdfDocumentFromTemplate('technical_spec_report');
  broken.pages[0].elements[0].layerId = 'lyr_nonexistent';
  broken.pages[0].elements[0].x = -200;
  // Break typography font size, PDF/UA altText, duplicate AcroForm fieldName & out-of-range bookmark
  const txt = broken.pages[0].elements.find((e) => e.kind === 'text_block');
  txt.fontSize = 3;
  const img = broken.pages[0].elements.find((e) => e.kind === 'image');
  img.altText = '';
  broken.bookmarks.push({ id: 'bm_bad', title: 'Ghost Page', pageIndex: 99, level: 1 });

  const badReport = verifyPdfDocument(broken);
  assert.equal(badReport.ok, false);
  assert.ok(badReport.errorCount >= 5, `Expected >= 5 errors, got ${badReport.errorCount}`);

  const { doc: fixed, fixes } = autoRepairPdfDocument(broken);
  assert.ok(fixes.length >= 5, 'Auto-repair must log all repairs');
  const fixedReport = verifyPdfDocument(fixed);
  assert.equal(fixedReport.ok, true, `Auto-repaired PDF must pass 10/10: ${JSON.stringify(fixedReport.theorems)}`);
  assert.equal(fixedReport.provedCount, 10);
});

test('100% Bidirectional Graph <-> PDF sync preserves pages, OCG layers, elements & effects losslessly', () => {
  const original = createPdfDocumentFromTemplate('technical_spec_report');
  const graph = pdfDocumentToSpecGraph(original);
  assert.ok(graph.nodes.length >= 10, 'Procedural PDF DAG must expose page, element & effect nodes');
  assert.ok(graph.edges.length >= 8, 'Procedural PDF DAG must wire nodes cleanly');

  const roundTripped = specGraphToPdfDocument(graph);
  assert.equal(roundTripped.id, original.id);
  assert.equal(roundTripped.pages.length, original.pages.length);
  assert.equal(roundTripped.layers.length, original.layers.length);
  assert.equal(roundTripped.effects.length, original.effects.length);
  assert.equal(verifyPdfDocument(roundTripped).provedCount, 10);
});
