import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  MODULE_TEMPLATES,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  applyActionToState,
  clonePreset,
  collectEffectiveOfficeReportFormNodes,
  computeInitialStateMap,
  createDefaultNode,
  createSolutionFromTemplate,
  evaluateExcelFormula,
  evaluateFormDocument,
  evaluateFullEnv,
  evaluateOfficeDocument,
  evaluateReportDocument,
  exportFormToFormat,
  exportReportToFormat,
  formBuilderToSubGraph,
  formSectionToSubGraph,
  getNodePorts,
  officeDocumentToSubGraph,
  officeSectionToSubGraph,
  officeSheetToSubGraph,
  officeSlideToSubGraph,
  reportBandToSubGraph,
  reportDocumentToSubGraph
} from '../dist/index.js';

const ALL_11_NEW_KINDS = [
  'report_document',
  'report_band',
  'report_field',
  'report_chart',
  'form_builder',
  'form_section',
  'form_field',
  'office_document',
  'office_sheet',
  'office_slide',
  'office_section'
];

function startsWithPkZip(bytes) {
  return bytes.length > 30 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

test('All 11 Reporting, Forms & Office node kinds create valid defaults and typed ports + subprogram exports', () => {
  for (let i = 0; i < ALL_11_NEW_KINDS.length; i++) {
    const kind = ALL_11_NEW_KINDS[i];
    const node = createDefaultNode(kind, i + 1, 100, 100);
    assert.equal(node.kind, kind);
    const ports = getNodePorts(node);
    assert.ok(ports.inputs.length + ports.outputs.length > 0, `${kind} must expose ports`);
  }

  const sp = createDefaultNode('subprogram', 99, 0, 0);
  const spOutNames = getNodePorts(sp).outputs.map((p) => `${p.id}:${p.portType}`);
  assert.ok(spOutNames.includes('band:ReportBand'), 'subprogram exports band:ReportBand');
  assert.ok(spOutNames.includes('form:FormSection'), 'subprogram exports form:FormSection');
  assert.ok(spOutNames.includes('office:OfficePart'), 'subprogram exports office:OfficePart');
});

test('Enterprise Reporting Studio evaluates bands, sub-reports, SVG charts, live deal mutation & binary PDF/DOCX/XLSX/PPTX/CSV exports', () => {
  const g = clonePreset('enterprise_reporting_studio');
  const eff = collectEffectiveOfficeReportFormNodes(g);
  assert.equal(eff.reports.length, 1);
  assert.ok(eff.reportBands.length >= 2, 'includes main + sub-program bands');
  assert.ok(eff.reportFields.length >= 5, 'includes nested detail fields');
  assert.ok(eff.reportCharts.length >= 2);

  const reportNode = eff.reports[0];
  const initState = computeInitialStateMap(g);
  const env = evaluateFullEnv(g, initState);
  const model = evaluateReportDocument(reportNode, g, env);

  assert.ok(model.rows.length >= 5);
  assert.ok(model.groups.length >= 3, 'grouped by region');
  assert.ok(model.kpis.length >= 2);
  assert.ok(model.charts.length >= 2);
  assert.ok(model.charts[0].svg.includes('<svg'), 'inline vector SVG chart generated');

  // Trigger live RecordEnterpriseDeal action & verify deal count increases
  const dealAction = g.nodes.find((n) => n.kind === 'action' && n.name === 'RecordEnterpriseDeal');
  assert.ok(dealAction, 'RecordEnterpriseDeal action exists');
  const nextState = applyActionToState(g, dealAction, initState);
  const nextEnv = evaluateFullEnv(g, nextState);
  const nextModel = evaluateReportDocument(reportNode, g, nextEnv);
  assert.equal(nextModel.rows.length, model.rows.length + 1);

  // Genuine binary PDF 1.4 export
  const pdf = exportReportToFormat(nextModel, 'pdf');
  const pdfText = new TextDecoder('latin1').decode(pdf.bytes);
  assert.ok(pdfText.startsWith('%PDF-1.4'), 'PDF starts with %PDF-1.4');
  assert.ok(pdfText.includes('%%EOF'), 'PDF ends with %%EOF');

  // Genuine Word OpenXML (.docx)
  const docx = exportReportToFormat(nextModel, 'docx');
  assert.ok(startsWithPkZip(docx.bytes), 'DOCX is valid PKZIP archive');
  assert.ok(docx.files && 'word/document.xml' in docx.files);

  // Genuine Excel OpenXML (.xlsx)
  const xlsx = exportReportToFormat(nextModel, 'xlsx');
  assert.ok(startsWithPkZip(xlsx.bytes), 'XLSX is valid PKZIP archive');
  assert.ok(xlsx.files && 'xl/worksheets/sheet1.xml' in xlsx.files);

  // Genuine PowerPoint OpenXML (.pptx)
  const pptx = exportReportToFormat(nextModel, 'pptx');
  assert.ok(startsWithPkZip(pptx.bytes), 'PPTX is valid PKZIP archive');
  assert.ok(pptx.files && 'ppt/slides/slide1.xml' in pptx.files);

  // CSV export
  const csv = exportReportToFormat(nextModel, 'csv');
  const csvStr = new TextDecoder().decode(csv.bytes);
  assert.ok(csvStr.split('\n').length >= nextModel.rows.length + 1);
});

test('Provable Multi-Step Forms Wizard evaluates sub-forms, conditional visibility, computed pricing, bounds & PDF/DOCX export', () => {
  const g = clonePreset('provable_forms_wizard');
  const eff = collectEffectiveOfficeReportFormNodes(g);
  assert.equal(eff.forms.length, 1);
  assert.equal(eff.formSections.length, 3, '2 main steps + 1 SubProgram compliance step');
  assert.ok(eff.formFields.length >= 7);

  const formNode = eff.forms[0];
  const env = evaluateFullEnv(g, computeInitialStateMap(g));

  // Default Enterprise tier -> EnterpriseSsoField visible, AnnualEstimateField = 25 * 49 * 12 = 14700
  const m1 = evaluateFormDocument(formNode, g, env);
  assert.equal(m1.sections.length, 3);
  assert.equal(m1.isValid, true, `Expected valid defaults, got errors: ${JSON.stringify(m1.errors)}`);
  const allFields1 = m1.sections.flatMap((s) => s.fields);
  const sso1 = allFields1.find((f) => f.fieldKey === 'enableSso');
  const est1 = allFields1.find((f) => f.fieldKey === 'annualTotal');
  assert.ok(sso1 && sso1.visible === true, 'SSO toggle visible for Enterprise tier');
  assert.ok(est1 && Number(est1.value) === 14700, `Expected 14700, got ${est1?.value}`);

  // Switch planTier to Starter -> SSO toggle hides automatically!
  const m2 = evaluateFormDocument(formNode, g, env, { planTier: 'Starter', seats: 10 });
  const allFields2 = m2.sections.flatMap((s) => s.fields);
  const sso2 = allFields2.find((f) => f.fieldKey === 'enableSso');
  const est2 = allFields2.find((f) => f.fieldKey === 'annualTotal');
  assert.equal(sso2?.visible, false, 'SSO toggle hidden when planTier is Starter');
  assert.equal(Number(est2?.value), 5880, '10 * 49 * 12 = 5880');
  assert.equal(m2.isValid, true);

  // Violate [1..500] seat bound -> fails provable validation
  const m3 = evaluateFormDocument(formNode, g, env, { seats: 999 });
  assert.equal(m3.isValid, false);
  assert.ok(m3.errors.some((e) => e.fieldKey === 'seats'));

  // Export PDF, DOCX & JSON
  const pdf = exportFormToFormat(m1, 'pdf');
  assert.ok(new TextDecoder('latin1').decode(pdf.bytes).startsWith('%PDF-1.4'));
  const docx = exportFormToFormat(m1, 'docx');
  assert.ok(startsWithPkZip(docx.bytes));
  const json = exportFormToFormat(m1, 'json');
  const parsed = JSON.parse(new TextDecoder().decode(json.bytes));
  assert.equal(parsed.isValid, true);
});

test('Full Office Suite Publisher builds genuine .docx, .xlsx (live formulas), .pptx & Vector PDF + OpenXML package tree', () => {
  const g = clonePreset('office_suite_publisher');
  const eff = collectEffectiveOfficeReportFormNodes(g);
  assert.equal(eff.officeDocs.length, 1);
  assert.ok(eff.officeSections.length >= 1);
  assert.ok(eff.officeSheets.length >= 1);
  assert.ok(eff.officeSlides.length >= 2);

  const officeNode = eff.officeDocs[0];
  const env = evaluateFullEnv(g, computeInitialStateMap(g));
  const model = evaluateOfficeDocument(officeNode, g, env);

  assert.ok(model.sections.length >= 1);
  assert.ok(model.sheets.length >= 1);
  assert.ok(model.slides.length >= 2);
  assert.ok(model.docxPackage.files['word/document.xml'].includes('Board Governance'), 'includes SubProgram governance callout');

  // Live Excel formula evaluation
  assert.equal(evaluateExcelFormula('=SUM(B2:B4)', [['A', 100], ['B', 250], ['C', 150]]), 500);
  assert.equal(evaluateExcelFormula('=AVERAGE(B2:B4)', [['A', 10], ['B', 20], ['C', 30]]), 20);
  assert.equal(evaluateExcelFormula('=COUNT(B2:B4)', [['A', 10], ['B', 20], ['C', 30]]), 3);
  assert.ok(model.sheets[0].evaluatedFormulaRows.length >= 1);

  // All 4 genuine binary packages
  assert.ok(startsWithPkZip(model.docxPackage.bytes));
  assert.ok('word/document.xml' in model.docxPackage.files);
  assert.ok(startsWithPkZip(model.xlsxPackage.bytes));
  assert.ok('xl/worksheets/sheet1.xml' in model.xlsxPackage.files);
  assert.ok(model.xlsxPackage.files['xl/worksheets/sheet1.xml'].includes('<f>'), 'Excel XML emits real <f> formula cells');
  assert.ok(startsWithPkZip(model.pptxPackage.bytes));
  assert.ok('ppt/slides/slide1.xml' in model.pptxPackage.files);
  assert.ok(new TextDecoder('latin1').decode(model.pdfBytes).startsWith('%PDF-1.4'));
});

test('All 8 bidirectional "⇄ To Nodes" sub-program converters produce non-empty subGraphs', () => {
  assert.ok(reportDocumentToSubGraph(createDefaultNode('report_document', 1, 0, 0)).nodes.length >= 2);
  assert.ok(reportBandToSubGraph(createDefaultNode('report_band', 2, 0, 0)).nodes.length >= 1);
  assert.ok(formBuilderToSubGraph(createDefaultNode('form_builder', 3, 0, 0)).nodes.length >= 2);
  assert.ok(formSectionToSubGraph(createDefaultNode('form_section', 4, 0, 0)).nodes.length >= 1);
  assert.ok(officeDocumentToSubGraph(createDefaultNode('office_document', 5, 0, 0)).nodes.length >= 2);
  assert.ok(officeSheetToSubGraph(createDefaultNode('office_sheet', 6, 0, 0)).nodes.length >= 1);
  assert.ok(officeSlideToSubGraph(createDefaultNode('office_slide', 7, 0, 0)).nodes.length >= 1);
  assert.ok(officeSectionToSubGraph(createDefaultNode('office_section', 8, 0, 0)).nodes.length >= 1);
});

test('Reporting, Forms & Office Solution, Project & Item Templates instantiate cleanly', () => {
  assert.equal(Object.keys(PRESETS).length, 55);
  assert.equal(SOLUTION_TEMPLATES.length, 39);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);

  const starter = createSolutionFromTemplate('reporting_forms_starter', 'AcmeReportingStarter');
  assert.equal(starter.projects.length, 2);
  assert.equal(starter.projects.reduce((s, p) => s + p.modules.length, 0), 3);

  const enterprise = createSolutionFromTemplate('enterprise_office_reporting_suite', 'AcmeOfficeEnterprise');
  assert.equal(enterprise.projects.length, 3);
  assert.equal(enterprise.projects.reduce((s, p) => s + p.modules.length, 0), 6);
  assert.ok(enterprise.workflows.length >= 5);
  assert.ok(enterprise.scratchpads.length >= 2);
});
