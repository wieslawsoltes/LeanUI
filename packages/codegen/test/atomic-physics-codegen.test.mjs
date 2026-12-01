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

test('All 5 CodeGen targets + SVG Diagrams cover physics_engine_studio & atomic_primitives_showcase', () => {
  for (const key of ['physics_engine_studio', 'atomic_primitives_showcase']) {
    const g = clonePreset(key);
    const lean = generateLeanSpec(g, { importLeanUI: false });
    const react = generateReactTsx(g);
    const html = generateStandaloneHtml(g);
    const uno = generateUnoReactorCs(g);
    const rust = generateFerroUIRs(g);
    const diag = renderDiagramSvg(g, { mode: 'clean' });

    assert.ok(lean.includes('structure MathAtomSpec'), `${key}: Lean MathAtomSpec`);
    assert.ok(react.includes('LeanPhysicsWorldView'), `${key}: React runtime`);
    assert.ok(html.includes('__LEANUI_PHYSICS_WORLDS'), `${key}: HTML runtime`);
    assert.ok(uno.includes('StepEuler2D'), `${key}: Uno 7 C# solver`);
    assert.ok(rust.includes('step_euler_2d'), `${key}: FerroUI Rust solver`);
    assert.ok(diag.svg.includes('<svg') && diag.svg.includes('</svg>'), `${key}: SVG diagram`);
  }

  const physLean = generateLeanSpec(clonePreset('physics_engine_studio'), { importLeanUI: false });
  assert.ok(physLean.includes('_physical_bounds') && physLean.includes(':= by decide'), 'Lean 4 emits decidable physical bounds theorems');

  const atomLean = generateLeanSpec(clonePreset('atomic_primitives_showcase'), { importLeanUI: false });
  assert.ok(atomLean.includes('formRule_') && atomLean.includes('atomicPrimitivesCatalog_nonempty'), 'Lean 4 emits atomic catalog & form rule theorems');
});
