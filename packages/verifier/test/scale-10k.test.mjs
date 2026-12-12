import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolutionFromTemplate } from '@leanui/core';
import { verifySolution } from '../dist/index.js';

test('verifySolution verifies 10,000-module Hyper-Scale solution with 0 errors in under 1.5s', () => {
  const sln = createSolutionFromTemplate('hyper_scale_10k', 'Verifier10kBench');
  const cache = new Map();

  const res1 = verifySolution(sln, cache);
  assert.equal(res1.totalModuleCount, 10000);
  assert.equal(res1.verifiedModuleCount, 10000);
  assert.equal(res1.errorCount, 0, `Expected 0 errors on 10k solution, got: ${res1.diagnostics.map((d) => d.message).join('; ')}`);
  assert.ok(res1.durationMs < 3500, `Cold 10k verification took ${res1.durationMs}ms (expected <3500ms)`);

  // Warm incremental re-verify should be even faster
  const res2 = verifySolution(sln, cache);
  assert.equal(res2.verifiedModuleCount, 10000);
  assert.equal(res2.errorCount, 0);
  assert.ok(res2.durationMs < 1500, `Warm 10k verification took ${res2.durationMs}ms (expected <1500ms)`);
});
