import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST } from '@leanui/core';
import { generateLeanSpec, generateStandaloneHtml, highlightLeanLine } from '../dist/index.js';

test('generateLeanSpec produces complete Lean 4 specs for all presets', () => {
  for (const preset of PRESET_LIST) {
    const lean = generateLeanSpec(preset);
    assert.ok(lean.includes('import LeanUI'));
    assert.ok(lean.includes(`namespace ${preset.title}`));
    assert.ok(lean.includes('structure ViewModel where'));
    assert.ok(lean.includes('inductive Action where'));
    assert.ok(lean.includes('theorem init_preserves_inv'));
    assert.ok(lean.includes('theorem step_preserves_inv'));
    assert.ok(lean.includes('def rootView : VNode ViewModel Action'));
    assert.ok(lean.includes('#eval CodeGen.emitHtmlDocument'));
  }
});

test('generateStandaloneHtml produces self-contained HTML apps', () => {
  for (const preset of PRESET_LIST) {
    const html = generateStandaloneHtml(preset);
    assert.ok(html.startsWith('<!DOCTYPE html>'));
    assert.ok(html.includes(preset.title));
    assert.ok(html.includes('function deriveEnv()'));
    assert.ok(html.includes('function dispatch(actionName)'));
  }
});

test('highlightLeanLine wraps keywords and types safely', () => {
  const out = highlightLeanLine('def update (s : ViewModel) (a : Action) : ViewModel :=');
  assert.ok(out.includes('tok-kw'));
  assert.ok(out.includes('tok-type'));
});
