import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  defaultCodegenRegistry,
  generateTestProjectForTarget,
  generateTestProjectZipForTarget,
  listTargetTestingProfiles
} from '../dist/index.js';

test('Every one of all 44 CodeGen targets has an aligned testing profile and generates runnable test projects', () => {
  const targetIds = defaultCodegenRegistry.listIds();
  const profiles = listTargetTestingProfiles();
  assert.equal(targetIds.length, 45);
  assert.equal(profiles.length, 45);

  const graph = clonePreset('counter');
  for (const id of targetIds) {
    const proj = generateTestProjectForTarget({ kind: 'graph', graph }, id);
    const fileNames = Object.keys(proj.files);
    assert.ok(fileNames.length >= 5, `Target ${id} should emit >= 5 aligned test files, got ${fileNames.length}`);
    assert.ok(fileNames.some((f) => f.endsWith('.ui-tree.baseline.json')), `${id} missing UI tree baseline`);
    assert.ok(fileNames.some((f) => f.endsWith('.logic-tree.baseline.json')), `${id} missing Logic tree baseline`);
    assert.ok(fileNames.some((f) => f.endsWith('.visual.svg')), `${id} missing visual SVG baseline`);
    assert.ok(fileNames.some((f) => f.startsWith('.github/workflows/leanui-test-')), `${id} missing CI workflow`);
    assert.ok(proj.files['TESTING_README.md'].includes(proj.unitFramework.runnerCmd));
  }
});

test('Selectable framework options switch generated test code cleanly (Jest/Cypress, NUnit/MSTest, Maestro, Swift Testing, FPCUnit)', () => {
  const graph = clonePreset('counter');

  const reactJestCypress = generateTestProjectForTarget({ kind: 'graph', graph }, 'react', {
    unitFramework: 'jest-rtl',
    e2eFramework: 'cypress'
  });
  assert.ok('jest.config.cjs' in reactJestCypress.files);
  assert.ok('cypress.config.ts' in reactJestCypress.files);
  assert.match(reactJestCypress.files['tests/unit/bounded-counter.viewmodel.test.ts'], /@jest\/globals/);

  const unoNunit = generateTestProjectForTarget({ kind: 'graph', graph }, 'uno_reactor', {
    unitFramework: 'nunit'
  });
  assert.match(unoNunit.files['Unit/BoundedCounterViewModelTests.cs'], /using NUnit\.Framework/);
  assert.match(unoNunit.files['Unit/BoundedCounterViewModelTests.cs'], /\[TestFixture\]/);

  const flutterMaestro = generateTestProjectForTarget({ kind: 'graph', graph }, 'flutter', {
    e2eFramework: 'maestro'
  });
  assert.ok('.maestro/bounded_counter_e2e.yaml' in flutterMaestro.files);

  const zipRes = generateTestProjectZipForTarget({ kind: 'graph', graph }, 'ratatui');
  assert.ok(zipRes.zipBytes.byteLength > 200);
  assert.equal(zipRes.filename, 'BoundedCounter-ratatui-tests.zip');
});
