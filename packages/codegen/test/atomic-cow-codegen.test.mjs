import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 CodeGen targets + SVG diagrams emit Universal Atomic & Copy-on-Write artifacts', () => {
  const g = clonePreset('atomic_block_factory_studio');

  // 1. Lean 4 with decidable Copy-on-Write reference-preservation theorems
  const lean = generateLeanSpec(g, { importLeanUI: false });
  assert.match(lean, /structure AtomicBlockRefSpec/);
  assert.match(lean, /cowBlock_ClonedCustomButton_preserves_ref/);
  assert.match(lean, /cowBlockCatalog_nonempty/);
  assert.match(lean, /universalTier0AtomCount_positive/);
  assert.match(lean, /:= by decide/);

  // 2. React TSX
  const react = generateReactTsx(g);
  assert.match(react, /LEANUI_ATOMIC_COW_BLOCKS/);
  assert.match(react, /cloneAtomicBlockVariant/);

  // 3. Standalone HTML
  const html = generateStandaloneHtml(g);
  assert.match(html, /__LEANUI_ATOMIC_COW_BLOCKS/);
  assert.match(html, /__cloneAtomicBlockRef/);

  // 4. Uno 7 C#
  const uno = generateUnoReactorCs(g);
  assert.match(uno, /LeanUiAtomicCowRegistry/);
  assert.match(uno, /CloneOnTheFly/);

  // 5. FerroUI Rust
  const rust = generateFerroUIRs(g);
  assert.match(rust, /LEANUI_ATOMIC_COW_BLOCKS/);
  assert.match(rust, /fn clone_cow_block/);

  // 6. SVG Diagram
  const svg = renderDiagramSvg(g, { mode: 'graph', theme: 'dark' }).svg;
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'));
});
