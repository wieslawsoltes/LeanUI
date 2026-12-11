import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LiveProfilerCollector,
  applyDotMemoryAutoFix,
  captureDotMemorySnapshot,
  clonePreset,
  compareDotMemorySnapshots,
  compareDotTraceRuns,
  createDefaultNode,
  createDefaultSolution,
  findShortestRetentionPath,
  runDotTraceProfile
} from '../dist/index.js';

test('JetBrains dotTrace engine records live spans, builds FlameGraph, Timeline Swimlanes, CallTree, Speedscope & Run Diff', () => {
  const sln = createDefaultSolution();
  const g = clonePreset('counter');

  // 1. LiveProfilerCollector measures real work
  const collector = new LiveProfilerCollector();
  collector.start('tracing');
  const val = collector.measure('GraphEval', 'evalCount', () => 42, {
    nodeId: g.nodes[0].id,
    nodeName: g.nodes[0].name,
    allocBytes: 512,
    cowReusedBytes: 256
  });
  assert.equal(val, 42);
  const liveSpans = collector.stop();
  assert.equal(liveSpans.length, 1);
  assert.equal(liveSpans[0].subsystem, 'GraphEval');

  // 2. Run dotTrace CPU Profile
  const run1 = runDotTraceProfile(sln, g, { mode: 'timeline', liveSpans, frameCount: 24 });
  assert.ok(run1.totalDurationMs > 0);
  assert.equal(run1.frames.length, 24);
  assert.ok(run1.flameRoot.children.length >= 3);
  assert.ok(run1.callTree.length >= g.nodes.length);
  assert.ok(run1.hotSpots.length >= 1);
  assert.ok(run1.speedscopeJson.includes('speedscope.app/file-format-schema.json'));

  // 3. Compare two runs after adding extra nodes
  const bigger = clonePreset('counter');
  bigger.nodes.push(createDefaultNode('table', bigger.nodes.length, 600, 200));
  const run2 = runDotTraceProfile(sln, bigger, { mode: 'timeline', frameCount: 24 });
  const cmp = compareDotTraceRuns(run1, run2);
  assert.ok(cmp.durationDeltaMs > 0);
  assert.ok(cmp.regressions.length >= 1);
});

test('JetBrains dotMemory engine computes Dominator Tree, Shortest Retention Paths, Snapshot Diff & Leak Auto-Fix', () => {
  const sln = createDefaultSolution();
  const g1 = clonePreset('counter');

  const snap1 = captureDotMemorySnapshot(sln, g1, { label: 'Snap #1 Baseline', runtimeState: { count: 0, maxLimit: 10 } });
  assert.ok(snap1.totalShallowBytes > 1000);
  assert.ok(snap1.dominators.length >= 1);
  assert.ok(snap1.categorySummary.length >= 3);
  assert.ok(snap1.cowDeduplicationPct > 0);

  // Shortest Retention Path to GC Root
  const countNode = g1.nodes.find((n) => n.name === 'count');
  assert.ok(countNode);
  const path = findShortestRetentionPath(snap1, countNode.id);
  assert.ok(path);
  assert.equal(path.hops[0].objectId, 'gc_root::solution');
  assert.ok(path.hops.length >= 3);

  // Add an orphan leaked node & take Snap #2
  const g2 = clonePreset('counter');
  const orphan = createDefaultNode('state', g2.nodes.length, 700, 120);
  orphan.name = 'leakedBuffer';
  g2.nodes.push(orphan);

  const snap2 = captureDotMemorySnapshot(sln, g2, { label: 'Snap #2 With Leak', runtimeState: { count: 5, maxLimit: 10 } });
  const diff = compareDotMemorySnapshots(snap1, snap2);
  assert.equal(diff.newObjectCount, 1);
  assert.ok(diff.totalByteDelta > 0);
  assert.ok(diff.topGrowingObjects.some((o) => o.label.includes('leakedBuffer')));

  // Automatic MEM003 Leak Inspection + Auto-Fix
  const leakFinding = snap2.inspections.find((f) => f.ruleId === 'MEM003' && f.nodeName === 'leakedBuffer');
  assert.ok(leakFinding);
  assert.equal(leakFinding.canAutoFix, true);

  const fixed = applyDotMemoryAutoFix(g2, leakFinding);
  assert.equal(fixed.graph.nodes.some((n) => n.id === orphan.id), false);
  assert.ok(fixed.reclaimedBytes > 0);

  // MEM002 CoW StyleToken Auto-Fix
  const styleFinding = snap1.inspections.find((f) => f.ruleId === 'MEM002');
  assert.ok(styleFinding);
  const fixedStyle = applyDotMemoryAutoFix(g1, styleFinding);
  assert.ok(fixedStyle.graph.nodes.some((n) => n.kind === 'style'));
});
