import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate
} from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('All 3 Reporting, Forms & Office presets verify with 0 errors', () => {
  for (const key of ['enterprise_reporting_studio', 'provable_forms_wizard', 'office_suite_publisher']) {
    const g = clonePreset(key);
    const res = verifyGraph(g);
    const errs = res.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errs.length, 0, `Preset '${key}' should have 0 errors, got: ${JSON.stringify(errs)}`);
  }
});

test('Both new Reporting & Office Solution Templates verify with 0 errors', () => {
  for (const tplId of ['reporting_forms_starter', 'enterprise_office_reporting_suite']) {
    const sln = createSolutionFromTemplate(tplId, `Verify_${tplId}`);
    const res = verifySolution(sln);
    const errs = res.diagnostics.filter((d) => d.severity === 'error');
    assert.equal(errs.length, 0, `Solution template '${tplId}' should have 0 errors, got: ${JSON.stringify(errs)}`);
  }
});

test('Verifier catches RPT001, RPT002, and RPT003 defects', () => {
  const rep = createDefaultNode('report_document', 1, 0, 0);
  rep.title = '';
  rep.themeHex = 'not-a-hex';

  const fld = createDefaultNode('report_field', 2, 100, 0);
  fld.expr = 'revenue + * 5';

  const chart = createDefaultNode('report_chart', 3, 200, 0);
  chart.labelField = '';
  chart.valueField = '';

  const res = verifyGraph({ title: 'BadReport', nodes: [rep, fld, chart], edges: [] });
  const codes = new Set(res.diagnostics.map((d) => d.code));
  assert.ok(codes.has('RPT001'), 'Expected RPT001 for empty ReportDocument title');
  assert.ok(codes.has('RPT002'), 'Expected RPT002 for invalid themeHex / empty chart fields');
  assert.ok(codes.has('RPT003'), 'Expected RPT003 for invalid ReportField expr');
});

test('Verifier catches FRM001 (duplicate fieldKey), FRM002 (min > max & bad regex), and FRM003 (bad expr)', () => {
  const fm = createDefaultNode('form_builder', 1, 0, 0);
  const f1 = createDefaultNode('form_field', 2, 100, 0);
  f1.fieldKey = 'seats';
  f1.fieldType = 'number';
  f1.min = 100;
  f1.max = 10;

  const f2 = createDefaultNode('form_field', 3, 200, 0);
  f2.fieldKey = 'seats';
  f2.pattern = '[unclosed';
  f2.visibleExpr = 'tier == ==';

  const res = verifyGraph({ title: 'BadForm', nodes: [fm, f1, f2], edges: [] });
  const codes = new Set(res.diagnostics.map((d) => d.code));
  assert.ok(codes.has('FRM001'), 'Expected FRM001 for duplicate fieldKey');
  assert.ok(codes.has('FRM002'), 'Expected FRM002 for min > max and invalid regex');
  assert.ok(codes.has('FRM003'), 'Expected FRM003 for invalid visibleExpr');
});

test('Verifier catches OFF001 (sheetName > 31 chars), OFF002 (unbalanced Excel formula), and OFF003 (bad template expr)', () => {
  const doc = createDefaultNode('office_document', 1, 0, 0);
  doc.title = 'Broken {1 + * 2}';

  const sh = createDefaultNode('office_sheet', 2, 100, 0);
  sh.sheetName = 'ThisExcelSheetNameIsWayTooLongExceeding31Chars';
  sh.formulaRows = [{ label: 'Total', formulas: ['Total', '=SUM(B2:B10'] }];

  const res = verifyGraph({ title: 'BadOffice', nodes: [doc, sh], edges: [] });
  const codes = new Set(res.diagnostics.map((d) => d.code));
  assert.ok(codes.has('OFF001'), 'Expected OFF001 for Excel sheetName > 31 chars');
  assert.ok(codes.has('OFF002'), 'Expected OFF002 for unbalanced Excel formula');
  assert.ok(codes.has('OFF003'), 'Expected OFF003 for broken OfficeDocument template expr');
});
