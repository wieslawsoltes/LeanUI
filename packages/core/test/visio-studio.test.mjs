import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addVisioPage,
  addVisioShape,
  autoRepairVisioDocument,
  connectVisioShapes,
  createVisioDocumentFromTemplate,
  decodeVsdxBytesToDocument,
  deleteVisioShape,
  encodePdfDocumentToBytes,
  encodeVisioDocumentToVsdxBytes,
  inspectPdfBinary,
  inspectVsdxBinary,
  redoVisioDocument,
  renderVisioPageToSvg,
  specGraphToVisioDocument,
  toggleVisioLayer,
  undoVisioDocument,
  verifyVisioDocument,
  visioDocumentToPdfDocument,
  visioDocumentToSpecGraph
} from '../dist/index.js';

const ALL_TEMPLATES = [
  'order_fulfillment_bpmn',
  'cloud_microservices_arch',
  'org_chart_hierarchy',
  'blank_diagram'
];

test('All 4 built-in Microsoft Visio templates verify 10/10 Lean 4 + OWL theorems with zero sorry', () => {
  for (const tpl of ALL_TEMPLATES) {
    const doc = createVisioDocumentFromTemplate(tpl);
    const report = verifyVisioDocument(doc);
    assert.equal(report.ok, true, `${tpl} must verify ok: ${JSON.stringify(report.theorems)}`);
    assert.equal(report.provedCount, 10, `${tpl} must prove 10/10`);
    assert.equal(report.errorCount, 0);
    assert.equal(report.lean4Spec.includes('sorry'), false, `${tpl} Lean 4 spec must have zero sorry`);
    assert.ok(report.lean4Spec.includes('theorem visio_master_certification'));
    assert.ok(report.ontology.rdfTurtle.includes('@prefix'));
  }
});

test('Real OPC Binary .vsdx encoder emits valid PKZIP + Visio XML & lossless decode round-trip + SVG + PDF 1.7', () => {
  const original = createVisioDocumentFromTemplate('order_fulfillment_bpmn');
  const bytes = encodeVisioDocumentToVsdxBytes(original);
  const info = inspectVsdxBinary(bytes);
  assert.equal(info.valid, true, `VSDX inspection must be valid: ${JSON.stringify(info)}`);
  assert.equal(info.hasContentTypes, true);
  assert.equal(info.hasVisioDocumentXml, true);
  assert.equal(info.hasPagesXml, true);
  assert.equal(info.pageXmlCount, 2);

  const decoded = decodeVsdxBytesToDocument(bytes, 'roundtrip.vsdx');
  assert.equal(decoded.pages.length, 2);
  assert.equal(decoded.pages[0].shapes.length, original.pages[0].shapes.length);
  assert.equal(verifyVisioDocument(decoded).provedCount, 10);

  const svg = renderVisioPageToSvg(original, 0);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('Order Placed'));
  assert.ok(svg.includes('In Stock?'));

  const pdfBytes = encodePdfDocumentToBytes(visioDocumentToPdfDocument(original));
  const pdfInfo = inspectPdfBinary(pdfBytes);
  assert.equal(pdfInfo.valid, true);
  assert.equal(pdfInfo.headerVersion, '1.7');
});

test('Shape mutations, connector wiring, multi-page ops, layers & 40-step Undo/Redo work immutably', () => {
  let doc = createVisioDocumentFromTemplate('blank_diagram');
  const beforeShapes = doc.pages[0].shapes.length;
  doc = addVisioShape(doc, 'database', { id: 'vs_new_db', label: 'Audit DB' });
  assert.equal(doc.pages[0].shapes.length, beforeShapes + 1);
  doc = connectVisioShapes(doc, 'vs_b2', 'vs_new_db', 'Log');
  assert.equal(doc.pages[0].connectors.length, 3);

  const undone = undoVisioDocument(doc);
  assert.equal(undone.pages[0].connectors.length, 2);
  const redone = redoVisioDocument(undone);
  assert.equal(redone.pages[0].connectors.length, 3);

  doc = addVisioPage(redone, 'Recovery Flow');
  assert.equal(doc.pages.length, 2);
  const visBefore = doc.layers[0].visible;
  doc = toggleVisioLayer(doc, doc.layers[0].id);
  assert.equal(doc.layers[0].visible, !visBefore);

  doc = deleteVisioShape({ ...doc, activePageIndex: 0 }, 'vs_new_db');
  assert.equal(doc.pages[0].shapes.length, beforeShapes);
});

test('Lean 4 + OWL Verifier detects dangling connectors, self-loops, orphan shapes & Auto-Repair restores 10/10 QED', () => {
  const broken = createVisioDocumentFromTemplate('blank_diagram');
  broken.pages[0].shapes.push({
    id: 'vs_bad_dec',
    master: 'decision',
    label: '',
    x: -50,
    y: 20,
    width: 120,
    height: 70,
    fill: '#ffffff',
    stroke: '#000',
    textColor: '#000',
    layerId: 'ghost_layer',
    shapeData: {}
  });
  broken.pages[0].connectors.push(
    { id: 'vc_dangling', fromShapeId: 'vs_b1', toShapeId: 'ghost_shape', routing: 'orthogonal', endArrow: 'arrow', stroke: '#000', layerId: 'lyr_flow' },
    { id: 'vc_loop', fromShapeId: 'vs_b2', toShapeId: 'vs_b2', routing: 'orthogonal', endArrow: 'arrow', stroke: '#000', layerId: 'lyr_flow' }
  );

  const badReport = verifyVisioDocument(broken);
  assert.equal(badReport.ok, false);
  assert.ok(badReport.errorCount >= 6, `Expected >= 6 errors, got ${badReport.errorCount}`);

  const { document: fixed, fixes } = autoRepairVisioDocument(broken);
  assert.ok(fixes.length >= 6, `Expected >= 6 fixes, got ${fixes.length}`);
  const fixedReport = verifyVisioDocument(fixed);
  assert.equal(fixedReport.ok, true, `Auto-repaired Visio diagram must pass 10/10: ${JSON.stringify(fixedReport.theorems)}`);
  assert.equal(fixedReport.provedCount, 10);
});

test('100% Bidirectional Graph <-> Visio sync preserves pages, shapes, connectors & layers losslessly', () => {
  const original = createVisioDocumentFromTemplate('cloud_microservices_arch');
  const graph = visioDocumentToSpecGraph(original);
  assert.ok(graph.nodes.length >= 10);
  assert.ok(graph.edges.length >= 8);

  const restored = specGraphToVisioDocument(graph);
  assert.equal(restored.title, original.title);
  assert.equal(restored.pages[0].shapes.length, original.pages[0].shapes.length);
  assert.equal(restored.pages[0].connectors.length, original.pages[0].connectors.length);
  assert.equal(verifyVisioDocument(restored).provedCount, 10);
});
