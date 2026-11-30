import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset, createDefaultSolution } from '@leanui/core';
import {
  generateReactProject,
  generateReactProjectZip,
  generateReactSolutionProject,
  generateReactTsx,
  reactCodegenPlugin
} from '../dist/index.js';

test('@leanui/codegen-react emits typed TSX components, Vite projects & PKZIP archives', () => {
  for (const preset of PRESET_LIST) {
    const tsx = generateReactTsx(preset);
    assert.ok(tsx.includes('export interface '));
    assert.ok(tsx.includes(`export function ${preset.title}`));
  }

  const nav = clonePreset('nav_dashboard');
  const files = generateReactProject(nav);
  assert.ok(files['package.json'].includes('"vite"'));
  assert.ok(files['specs/NavAnalyticsPortal.lean'].includes('theorem init_preserves_inv'));

  const slnFiles = generateReactSolutionProject(createDefaultSolution());
  assert.ok(slnFiles['src/App.tsx'].includes('SCREENS'));

  const zip = generateReactProjectZip(nav);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(reactCodegenPlugin.id, 'react');
});
