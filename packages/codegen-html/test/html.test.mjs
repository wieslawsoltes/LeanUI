import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, createDefaultSolution } from '@leanui/core';
import { generatePrototypeHtml, generateStandaloneHtml, htmlCodegenPlugin } from '../dist/index.js';

test('@leanui/codegen-html generates standalone HTML apps & multi-screen prototypes', () => {
  for (const preset of PRESET_LIST) {
    const html = generateStandaloneHtml(preset);
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(html.includes('function dispatch('));
  }

  const proto = generatePrototypeHtml(createDefaultSolution());
  assert.ok(proto.includes('Connected LeanUI Prototype'));
  assert.equal(htmlCodegenPlugin.id, 'html');
});
