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

test('All 5 codegen targets + SVG diagrams emit Office Ribbon artifacts for office_ribbon_word & office_ribbon_spreadsheet', () => {
  for (const key of ['office_ribbon_word', 'office_ribbon_spreadsheet']) {
    const g = clonePreset(key);

    const lean = generateLeanSpec(g, { importLeanUI: false });
    assert.ok(lean.includes('structure RibbonSpec'), `${key} Lean RibbonSpec`);
    assert.ok(lean.includes('structure RibbonTabSpec'), `${key} Lean RibbonTabSpec`);
    assert.ok(lean.includes('_has_tabs'), `${key} Lean _has_tabs theorem`);
    assert.ok(lean.includes('_nonempty'), `${key} Lean gallery theorem`);

    const react = generateReactTsx(g);
    assert.ok(react.includes('LeanOfficeRibbonView'), `${key} React LeanOfficeRibbonView`);
    assert.ok(react.includes('OFFICE_RIBBON_TABS'), `${key} React OFFICE_RIBBON_TABS`);

    const html = generateStandaloneHtml(g);
    assert.ok(html.includes('data-lean-ribbon='), `${key} HTML data-lean-ribbon`);
    assert.ok(html.includes('__renderAllRibbons'), `${key} HTML __renderAllRibbons`);
    assert.ok(html.includes('focusgroup="tablist nomemory"'), `${key} HTML focusgroup tablist`);

    const uno = generateUnoReactorCs(g);
    assert.ok(uno.includes('class OfficeRibbonModel'), `${key} Uno OfficeRibbonModel`);
    assert.ok(uno.includes('RibbonTabDefinition'), `${key} Uno RibbonTabDefinition`);

    const ferro = generateFerroUIRs(g);
    assert.ok(ferro.includes('pub struct OfficeRibbon'), `${key} FerroUI OfficeRibbon`);
    assert.ok(ferro.includes('pub fn build_office_ribbon'), `${key} FerroUI build_office_ribbon`);

    const diag = renderDiagramSvg(g, { mode: 'clean' });
    assert.ok(diag.svg.includes('Ribbon') && diag.svg.includes('RibGrp'), `${key} SVG Ribbon badges`);
  }
});
