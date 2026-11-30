import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset, createDefaultSolution } from '@leanui/core';
import {
  generateUnoReactorCs,
  generateUnoReactorProject,
  generateUnoReactorProjectZip,
  generateUnoReactorSolutionProject,
  unoReactorCodegenPlugin
} from '../dist/index.js';

test('@leanui/codegen-uno-reactor emits Uno Platform 7 Reactor C#, .NET 10 projects & PKZIP archives', () => {
  for (const preset of PRESET_LIST) {
    const cs = generateUnoReactorCs(preset);
    assert.ok(cs.includes('using Microsoft.UI.Reactor;'));
    assert.ok(cs.includes('using LeanUI.Runtime;'));
    assert.ok(cs.includes(': Component'));
  }

  const ide = clonePreset('workspace_ide');
  const files = generateUnoReactorProject(ide);
  assert.ok(files['global.json'].includes('"Uno.Sdk": "7.0.22"'));
  assert.ok(files['WorkspaceIDE/WorkspaceIDE.csproj'].includes('<UnoFeatures>Reactor</UnoFeatures>'));

  const slnFiles = generateUnoReactorSolutionProject(createDefaultSolution());
  assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('AppShellComponent.cs')));

  const zip = generateUnoReactorProjectZip(ide);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(unoReactorCodegenPlugin.id, 'uno_reactor');
});
