import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset, createDefaultSolution } from '@leanui/core';
import {
  ALL_STUDIO_SNAPSHOT_PANELS,
  generateTraceTestSuite,
  renderDiagramSvg,
  simulateSampleTimeline
} from '../dist/index.js';

test('@leanui/codegen-diagrams renders SVG diagrams, Studio snapshots & trace tests', () => {
  const ctr = clonePreset('counter');
  const sln = createDefaultSolution();

  const graphSvg = renderDiagramSvg(ctr, { mode: 'graph', theme: 'light', autoAnnotate: true });
  assert.ok(graphSvg.svg.startsWith('<?xml version="1.0"'));
  assert.ok(graphSvg.svg.includes('</svg>'));

  const appSvg = renderDiagramSvg(ctr, { mode: 'studio_app', solution: sln, theme: 'dark' });
  assert.ok(appSvg.svg.includes('studio-topbar'));
  assert.ok(appSvg.svg.includes('⌘I'));
  assert.equal(ALL_STUDIO_SNAPSHOT_PANELS.length, 15);

  const scmSvg = renderDiagramSvg(ctr, { mode: 'panel', panelId: 'scm', theme: 'light' });
  assert.ok(scmSvg.svg.includes('COMMIT HISTORY DAG'));
  assert.ok(scmSvg.svg.includes('Visual Diff'));

  const agentBarSvg = renderDiagramSvg(ctr, { mode: 'studio_app', solution: sln, showInlineAgentBar: true, theme: 'light' });
  assert.ok(agentBarSvg.svg.includes('Inline Agent'));

  const diffWbSvg = renderDiagramSvg(ctr, { mode: 'studio_app', solution: sln, showVisualDiffWorkbench: true, theme: 'dark' });
  assert.ok(diffWbSvg.svg.includes('Visual Diff Workbench'));

  const frames = simulateSampleTimeline(ctr, 4);
  assert.equal(frames.length, 4);

  const traceCode = generateTraceTestSuite(ctr, [{ step: 0, action: 'initState', stateAfter: { count: 0 }, invariantsOk: true }], 'node');
  assert.ok(traceCode.includes('BoundedCounter'));
});
