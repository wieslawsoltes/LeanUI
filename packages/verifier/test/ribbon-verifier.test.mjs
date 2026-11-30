import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset, createDefaultNode, createSolutionFromTemplate } from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('Verifier passes office_ribbon_word, office_ribbon_spreadsheet, office_ribbon_starter & enterprise_office_ribbon_suite with 0 errors', () => {
  const r1 = verifyGraph(clonePreset('office_ribbon_word'));
  assert.equal(r1.errorCount, 0, JSON.stringify(r1.diagnostics));
  assert.ok(r1.diagnostics[0].message.includes('Ribbon'));

  const r2 = verifyGraph(clonePreset('office_ribbon_spreadsheet'));
  assert.equal(r2.errorCount, 0, JSON.stringify(r2.diagnostics));

  const s1 = verifySolution(createSolutionFromTemplate('office_ribbon_starter', 'RibbonStarter'));
  assert.equal(s1.errorCount, 0, JSON.stringify(s1.diagnostics));

  const s2 = verifySolution(createSolutionFromTemplate('enterprise_office_ribbon_suite', 'EnterpriseOffice'));
  assert.equal(s2.errorCount, 0, JSON.stringify(s2.diagnostics));
});

test('Verifier catches RIB001 (no tabs / bad accentHex), RIB002 (empty label / empty gallery / bad contextualColorHex) & RIB003 (invalid ViewModel expr)', () => {
  const root = createDefaultNode('container', 1, 0, 0);
  const rib = createDefaultNode('ribbon', 1, 0, 0);
  rib.accentHex = 'not-hex'; // RIB001 + no wired tabs -> RIB001

  const tab = createDefaultNode('ribbon_tab', 1, 0, 0);
  tab.label = '   '; // RIB002
  tab.contextualGroup = 'Picture Tools';
  tab.contextualColorHex = 'invalid'; // RIB002
  tab.visibleWhenExpr = '1 + * )'; // RIB003

  const btn = createDefaultNode('ribbon_button', 1, 0, 0);
  btn.label = ''; // RIB002
  btn.checkedExpr = 'broken ==='; // RIB003

  const gal = createDefaultNode('ribbon_gallery', 1, 0, 0);
  gal.items = []; // RIB002
  gal.selectedExpr = '(unclosed'; // RIB003

  const res = verifyGraph({
    nodes: [root, rib, tab, btn, gal],
    edges: [{ id: 'e1', fromNode: root.id, fromPort: 'children', toNode: rib.id, toPort: 'parent' }]
  });

  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('RIB001'), `Expected RIB001, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('RIB002'), `Expected RIB002, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('RIB003'), `Expected RIB003, got ${[...codes].join(', ')}`);
});
