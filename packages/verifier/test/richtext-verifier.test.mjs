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
