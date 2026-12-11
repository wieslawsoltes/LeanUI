import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_LIVE_TEMPLATES,
  BUILTIN_SSR_TEMPLATES,
  DEFAULT_HTTP_SCRATCH_SCRIPT,
  applyStructuralReplace,
  auditSafeDeleteNode,
  clonePreset,
  createDefaultSolution,
  executeJetBrainsHttpRequest,
  executeSafeDeleteNode,
  expandLiveTemplate,
  generateDataSourceFromHttpResult,
  inlineComputedNode,
  introduceStateVariable,
  parseJetBrainsHttpFile,
  previewLiveTemplateLui,
  recordLocalHistoryRevision,
  runJetBrainsCodeCleanup,
  runStructuralSearch
} from '../dist/index.js';

test('JetBrains Structural Search & Replace (SSR) finds patterns and batch-transforms safely', () => {
  const sln = createDefaultSolution();
  const g = clonePreset('counter');

  assert.equal(BUILTIN_SSR_TEMPLATES.length, 5);
  const btnMatches = runStructuralSearch(sln, g, { templateId: 'ssr_unlabeled_buttons' });
  assert.ok(btnMatches.length >= 1);

  const replaced = applyStructuralReplace(g, 'ssr_unlabeled_buttons');
  assert.ok(replaced.modifiedCount >= 1);
  assert.ok(replaced.summary.includes('ariaLabel'));

  const customMatches = runStructuralSearch(sln, g, { kind: 'state', namePattern: 'count' });
  assert.ok(customMatches.some((m) => m.nodeName === 'count'));
});

test('JetBrains Safe Delete, Inline Computed, Introduce Variable & Batch Code Cleanup', () => {
  const sln = createDefaultSolution();
  const g = clonePreset('counter');

  // 1. Safe Delete detects active usages on `count`
  const countNode = g.nodes.find((n) => n.name === 'count');
  assert.ok(countNode);
  const audit = auditSafeDeleteNode(sln, g, countNode.id);
  assert.ok(audit);
  assert.equal(audit.safeToDelete, false);
  assert.ok(audit.usageCount >= 2);

  // Execute delete removes node + incident wires cleanly
  const afterDel = executeSafeDeleteNode(g, countNode.id);
  assert.equal(afterDel.nodes.some((n) => n.id === countNode.id), false);
  assert.equal(afterDel.edges.some((e) => e.fromNode === countNode.id || e.toNode === countNode.id), false);

  // 2. Inline Computed (`atLimit`)
  const comp = g.nodes.find((n) => n.kind === 'computed');
  assert.ok(comp);
  const inlined = inlineComputedNode(g, comp.id);
  assert.equal(inlined.ok, true);
  assert.equal(inlined.graph.nodes.some((n) => n.id === comp.id), false);

  // 3. Introduce State Variable
  const inv = g.nodes.find((n) => n.kind === 'invariant');
  assert.ok(inv);
  const intro = introduceStateVariable(g, inv.id, 'minBound', 0);
  assert.equal(intro.ok, true);
  assert.ok(intro.addedNodeId);
  assert.equal(intro.graph.nodes.length, g.nodes.length + 1);

  // 4. Batch Code Cleanup
  const cleanup = runJetBrainsCodeCleanup(sln, g);
  assert.ok(cleanup.fixedCount >= 1);
  assert.ok(cleanup.afterScore >= cleanup.beforeScore);
});

test('JetBrains Local History Time Machine & Parameterized Live Templates', () => {
  const g = clonePreset('counter');
  let hist = recordLocalHistoryRevision([], g, 'Initial Checkpoint', 'manual');
  assert.equal(hist.length, 1);

  assert.equal(BUILTIN_LIVE_TEMPLATES.length, 5);
  const tpl = BUILTIN_LIVE_TEMPLATES[0]; // state.inv
  const preview = previewLiveTemplateLui(tpl, { varName: 'shield', maxVal: '250' });
  assert.ok(preview.includes('state shield : Nat = 0'));
  assert.ok(preview.includes('shield <= 250'));

  const expanded = expandLiveTemplate(g, tpl, { varName: 'shield', maxVal: '250' }, 320, 120);
  assert.equal(expanded.addedNodeIds.length, 3);
  assert.equal(expanded.graph.nodes.length, g.nodes.length + 3);
  assert.ok(expanded.graph.nodes.some((n) => n.name === 'shield'));

  hist = recordLocalHistoryRevision(hist, expanded.graph, 'Expanded state.inv', 'template');
  assert.equal(hist.length, 2);
  assert.ok(hist[0].deltaSummary.includes('+3n'));
});

test('JetBrains .http Client parses, executes, asserts & generates typed DataSourceNode', () => {
  const g = clonePreset('counter');
  const reqs = parseJetBrainsHttpFile(DEFAULT_HTTP_SCRATCH_SCRIPT);
  assert.equal(reqs.length, 3);
  assert.equal(reqs[0].method, 'GET');
  assert.equal(reqs[1].method, 'POST');

  const execRes = executeJetBrainsHttpRequest(reqs[0]);
  assert.equal(execRes.status, 200);
  assert.ok(execRes.assertions.every((a) => a.passed));
  assert.ok(execRes.inferredSchema.length >= 3);
  assert.ok(execRes.inferredRows.length >= 2);

  const gen = generateDataSourceFromHttpResult(g, execRes, 420, 140);
  assert.equal(gen.graph.nodes.length, g.nodes.length + 1);
  const added = gen.graph.nodes.find((n) => n.id === gen.addedNodeId);
  assert.equal(added?.kind, 'datasource');
});
