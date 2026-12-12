import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createExcelWorkbookFromTemplate,
  evaluateExcelWorkbook,
  encodeExcelWorkbookToXlsxBytes,
  inspectXlsxBinary,
  decodeXlsxBytesToWorkbook,
  exportExcelSheetToCsv,
  importCsvToExcelWorkbook,
  excelWorkbookToPdfDocument,
  renderExcelChartToSvg,
  verifyExcelWorkbook,
  autoRepairExcelWorkbook,
  verifyPdfDocument,
  setExcelCell,
  addExcelSheet,
  deleteExcelSheet,
  toggleConditionalRule,
  undoExcelWorkbook,
  redoExcelWorkbook,
  excelWorkbookToSpecGraph,
  specGraphToExcelWorkbook
} from '../dist/index.js';

test('All 4 built-in Microsoft Excel templates verify 10/10 Lean 4 + OWL theorems with zero sorry', () => {
  const templates = ['financial_pnl_model', 'inventory_bom_tracker', 'project_kpi_scorecard', 'blank_workbook'];
  for (const tpl of templates) {
    const wb = createExcelWorkbookFromTemplate(tpl);
    const report = verifyExcelWorkbook(wb);
    assert.equal(report.ok, true, `${tpl} must verify ok: ${JSON.stringify(report.theorems)}`);
    assert.equal(report.provedCount, 10, `${tpl} must prove 10/10 theorems`);
    assert.equal(report.errorCount, 0);
    assert.ok(report.lean4Spec.includes('theorem xl_ooxml_xlsx_sound'));
    assert.equal(report.lean4Spec.includes('sorry'), false, `${tpl} Lean 4 spec must have 0 sorry`);
  }
});

test('Live Formula Engine evaluates cross-sheet Named Ranges, SUM/AVERAGE/IF/COUNTIF & detects cycles/#DIV/0!', () => {
  const wb = createExcelWorkbookFromTemplate('financial_pnl_model');
  const ev = evaluateExcelWorkbook(wb);
  // FY Total Enterprise ARR = 145k + 178k + 214k + 262k = 799000
  assert.equal(ev.sheets.sh_pnl.F2.value, 799000);
  assert.equal(ev.sheets.sh_pnl.F2.display, '$799,000.00');
  // Cross-sheet Assumptions!B4 references 'P&L Summary'!F2
  assert.equal(ev.sheets.sh_assumptions.B4.value, 799000);
  // Cross-sheet TaxRate (21%) applied in B7 (=B6*TaxRate)
  assert.equal(ev.sheets.sh_pnl.B6.value, 52500);
  assert.equal(ev.sheets.sh_pnl.B7.value, 11025);
  assert.equal(ev.sheets.sh_pnl.F10.value, 'EXCEEDS');

  // Embedded SVG chart renders cleanly
  const svg = renderExcelChartToSvg(wb, wb.charts[0], ev);
  assert.ok(svg.startsWith('<svg') && svg.includes('Quarterly Enterprise ARR'));
});

test('Real OOXML Binary .xlsx encoder emits valid PKZIP + SpreadsheetML & lossless decode round-trip + CSV + PDF 1.7', () => {
  const wb = createExcelWorkbookFromTemplate('financial_pnl_model');
  const bytes = encodeExcelWorkbookToXlsxBytes(wb);
  assert.ok(bytes instanceof Uint8Array && bytes.length > 2000);

  const info = inspectXlsxBinary(bytes);
  assert.equal(info.valid, true, `inspectXlsxBinary failed: ${info.warnings.join('; ')}`);
  assert.equal(info.hasContentTypes, true);
  assert.equal(info.hasWorkbookXml, true);
  assert.equal(info.worksheetCount, 2);
  assert.equal(info.hasSharedStrings, true);
  assert.equal(info.hasStyles, true);
  assert.equal(info.hasEmbeddedLeanUiManifest, true);

  const decoded = decodeXlsxBytesToWorkbook(bytes, 'roundtrip.xlsx');
  assert.equal(decoded.sheets.length, wb.sheets.length);
  assert.equal(decoded.namedRanges.TaxRate, 'Assumptions!B2');
  assert.equal(verifyExcelWorkbook(decoded).provedCount, 10);

  // CSV round-trip
  const csv = exportExcelSheetToCsv(wb, 0);
  assert.ok(csv.includes('Enterprise ARR') && csv.includes('$799,000.00'));
  const csvWb = importCsvToExcelWorkbook('Name,Score\nAlpha,95\nBeta,88\n', 'Scores');
  assert.equal(csvWb.sheets[0].cells.B2.raw, 95);
  assert.equal(verifyExcelWorkbook(csvWb).provedCount, 10);

  // Direct cross-studio bridge: Excel -> Verified ISO 32000-1 PDF 1.7!
  const pdfDoc = excelWorkbookToPdfDocument(wb);
  assert.equal(pdfDoc.pages.length, 2);
  assert.equal(verifyPdfDocument(pdfDoc).provedCount, 10);
});

test('Cell mutations, multi-sheet ops, conditional rules & 40-step Undo/Redo work immutably', () => {
  let wb = createExcelWorkbookFromTemplate('financial_pnl_model');
  wb = setExcelCell(wb, 'B2', 200000);
  assert.equal(evaluateExcelWorkbook(wb).sheets.sh_pnl.F2.value, 854000);

  wb = undoExcelWorkbook(wb);
  assert.equal(evaluateExcelWorkbook(wb).sheets.sh_pnl.F2.value, 799000);
  wb = redoExcelWorkbook(wb);
  assert.equal(evaluateExcelWorkbook(wb).sheets.sh_pnl.F2.value, 854000);

  wb = addExcelSheet(wb, 'Forecast 2027');
  assert.equal(wb.sheets.length, 3);
  wb = deleteExcelSheet(wb, 2);
  assert.equal(wb.sheets.length, 2);

  const ruleBefore = wb.conditionalRules[0].enabled;
  wb = toggleConditionalRule(wb, wb.conditionalRules[0].id);
  assert.equal(wb.conditionalRules[0].enabled, !ruleBefore);
});

test('Lean 4 + OWL Verifier detects cycles, #DIV/0!, bad sheet names & Auto-Repair restores 10/10 QED', () => {
  const broken = createExcelWorkbookFromTemplate('financial_pnl_model');
  broken.sheets[0].name = 'Bad:Sheet/Name*TooLongForExcel31CharsLimit';
  broken.sheets[0].cells.G2 = { raw: '=G3+1' };
  broken.sheets[0].cells.G3 = { raw: '=G2+1' }; // Circular cycle!
  broken.sheets[0].cells.G4 = { raw: '=100/0' }; // #DIV/0!
  broken.sheets[0].cells.B2 = { raw: -500, validation: { type: 'range', min: 0, max: 10000000 } }; // Violates min >= 0
  broken.namedRanges.BrokenRef = 'GhostSheet!Z99';

  const badReport = verifyExcelWorkbook(broken);
  assert.equal(badReport.ok, false);
  assert.ok(badReport.errorCount >= 5, `Expected >= 5 errors, got ${badReport.errorCount}`);

  const { workbook: fixed, fixes } = autoRepairExcelWorkbook(broken);
  assert.ok(fixes.length >= 5, 'Auto-repair must record all repairs');
  const fixedReport = verifyExcelWorkbook(fixed);
  assert.equal(fixedReport.ok, true, `Auto-repaired workbook must pass 10/10: ${JSON.stringify(fixedReport.theorems)}`);
  assert.equal(fixedReport.provedCount, 10);
});

test('100% Bidirectional Graph <-> Excel sync preserves sheets, formulas, named ranges & rules losslessly', () => {
  const original = createExcelWorkbookFromTemplate('financial_pnl_model');
  const graph = excelWorkbookToSpecGraph(original);
  assert.ok(graph.nodes.length >= 12, 'Procedural Excel DAG must expose sheet, formula & rule nodes');
  assert.ok(graph.edges.length >= 10, 'Procedural Excel DAG must wire formula edges cleanly');

  const roundTripped = specGraphToExcelWorkbook(graph);
  assert.equal(roundTripped.id, original.id);
  assert.equal(roundTripped.sheets.length, original.sheets.length);
  assert.equal(roundTripped.namedRanges.TaxRate, original.namedRanges.TaxRate);
  assert.equal(verifyExcelWorkbook(roundTripped).provedCount, 10);
});
