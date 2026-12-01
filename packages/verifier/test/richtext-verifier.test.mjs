import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset, createDefaultNode, createSolutionFromTemplate } from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('Verifier passes rich_doc_editor, contract_report_builder, rich_doc_starter & enterprise_doc_publishing_suite with 0 errors', () => {
  const r1 = verifyGraph(clonePreset('rich_doc_editor'));
  assert.equal(r1.errorCount, 0, JSON.stringify(r1.diagnostics));
  assert.ok(r1.diagnostics[0].message.includes('RichDoc'));

  const r2 = verifyGraph(clonePreset('contract_report_builder'));
  assert.equal(r2.errorCount, 0, JSON.stringify(r2.diagnostics));

  const s1 = verifySolution(createSolutionFromTemplate('rich_doc_starter', 'DocStarter'));
  assert.equal(s1.errorCount, 0, JSON.stringify(s1.diagnostics));

  const s2 = verifySolution(createSolutionFromTemplate('enterprise_doc_publishing_suite', 'EnterprisePub'));
  assert.equal(s2.errorCount, 0, JSON.stringify(s2.diagnostics));
});

test('Verifier catches DOC001 (empty title), DOC002 (bad headingLevel/headers/hex) & DOC003 (bad expr & javascript: link)', () => {
  const root = createDefaultNode('container', 1, 0, 0);
  const rd = createDefaultNode('rich_document', 1, 0, 0);
  rd.title = '   ';

  const sec = createDefaultNode('doc_section', 1, 0, 0);
  sec.headingLevel = 9;
  sec.columns = 5;

  const para = createDefaultNode('doc_paragraph', 1, 0, 0);
  para.linkHref = 'javascript:alert(1)';
  para.text = 'Broken {1 + * )} expr';
  para.colorHex = 'not-hex';

  const tbl = createDefaultNode('doc_table', 1, 0, 0);
  tbl.headers = [];

  const res = verifyGraph({
    nodes: [root, rd, sec, para, tbl],
    edges: [{ id: 'e1', fromNode: root.id, fromPort: 'children', toNode: rd.id, toPort: 'parent' }]
  });

  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('DOC001'), `Expected DOC001, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('DOC002'), `Expected DOC002, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('DOC003'), `Expected DOC003, got ${[...codes].join(', ')}`);
});

test('Verifier passes rich_doc_node_graph & rich_doc_subprograms with 0 errors and checks atomic/fragment rules', () => {
  for (const key of ['rich_doc_node_graph', 'rich_doc_subprograms']) {
    const r = verifyGraph(clonePreset(key));
    assert.equal(r.errorCount, 0, `${key} should verify with 0 errors: ${JSON.stringify(r.diagnostics)}`);
  }

  const badInl = createDefaultNode('doc_inline', 1, 0, 0);
  badInl.inlineKind = 'variable';
  badInl.expr = '1 + * )';
  badInl.href = 'javascript:alert(1)';

  const badLi = createDefaultNode('doc_list_item', 1, 0, 0);
  badLi.checkedExpr = 'seats >=';

  const badTr = createDefaultNode('doc_table_row', 1, 0, 0);
  badTr.cells = [];

  const badFrag = createDefaultNode('doc_fragment', 1, 0, 0);
  badFrag.columns = 9;
  badFrag.conditionExpr = 'discountPct >=';

  const badSty = createDefaultNode('doc_style', 1, 0, 0);
  badSty.baseFontSizePx = 3;
  badSty.accentHex = 'not-a-hex';

  const res = verifyGraph({ nodes: [badInl, badLi, badTr, badFrag, badSty], edges: [] });
  assert.ok(res.diagnostics.some((d) => d.nodeId === badInl.id && d.code === 'DOC003'));
  assert.ok(res.diagnostics.some((d) => d.nodeId === badLi.id && d.code === 'DOC003'));
  assert.ok(res.diagnostics.some((d) => d.nodeId === badTr.id && d.code === 'DOC002'));
  assert.ok(res.diagnostics.some((d) => d.nodeId === badFrag.id && d.code === 'DOC002'));
  assert.ok(res.diagnostics.some((d) => d.nodeId === badFrag.id && d.code === 'DOC003'));
  assert.ok(res.diagnostics.some((d) => d.nodeId === badSty.id && d.code === 'DOC002'));
});
