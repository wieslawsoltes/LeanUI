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

const PRESET_KEYS = ['enterprise_reporting_studio', 'provable_forms_wizard', 'office_suite_publisher'];

test('All 5 CodeGen targets + SVG Diagrams emit Reporting, Provable Forms & Office artifacts cleanly', () => {
  for (const key of PRESET_KEYS) {
    const g = clonePreset(key);

    const lean = generateLeanSpec(g, { importLeanUI: false });
    const react = generateReactTsx(g);
    const html = generateStandaloneHtml(g);
    const uno = generateUnoReactorCs(g);
    const rust = generateFerroUIRs(g);
    const diag = renderDiagramSvg(g, { mode: 'clean' });

    assert.ok(lean.length > 200, `${key}: Lean 4 output non-empty`);
    assert.ok(react.length > 200, `${key}: React TSX output non-empty`);
    assert.ok(html.length > 200, `${key}: Standalone HTML output non-empty`);
    assert.ok(uno.length > 200, `${key}: Uno 7 C# output non-empty`);
    assert.ok(rust.length > 200, `${key}: FerroUI Rust output non-empty`);
    assert.ok(diag.svg.includes('<svg') && diag.svg.includes('</svg>'), `${key}: SVG diagram valid`);
  }

  // Lean 4 decidable bounds theorem for Provable Forms Wizard
  const formLean = generateLeanSpec(clonePreset('provable_forms_wizard'), { importLeanUI: false });
  assert.ok(formLean.includes('theorem ') && formLean.includes('decide'), 'Lean 4 emits decidable form theorems');

  // Lean 4 Excel OpenXML sheetName <= 31 theorem for Office Suite Publisher
  const officeLean = generateLeanSpec(clonePreset('office_suite_publisher'), { importLeanUI: false });
  assert.ok(officeLean.includes('31'), 'Lean 4 emits Excel sheetName <= 31 proof');
});
