import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, createDefaultSolution } from '@leanui/core';
import { generateLeanSpec, generateSolutionLakefile, generateSolutionLeanIndex, leanCodegenPlugin } from '../dist/index.js';

test('@leanui/codegen-lean generates complete Lean 4 specs & solution Lakefiles', () => {
  for (const preset of PRESET_LIST) {
    const lean = generateLeanSpec(preset);
    assert.ok(lean.includes('import LeanUI'));
    assert.ok(lean.includes(`namespace ${preset.title}`));
    assert.ok(lean.includes('theorem init_preserves_inv'));
    assert.ok(lean.includes('theorem step_preserves_inv'));
  }

  const standalone = leanCodegenPlugin.generateSingle(PRESET_LIST[0], { mode: 'standalone' });
  assert.ok(!standalone.includes('import LeanUI'));
  assert.ok(standalone.includes('inductive VNode'));

  const sln = createDefaultSolution();
  assert.ok(generateSolutionLakefile(sln).includes('import Lake'));
  assert.ok(generateSolutionLeanIndex(sln).includes('Multi-Project LeanUI Solution Index'));
});
