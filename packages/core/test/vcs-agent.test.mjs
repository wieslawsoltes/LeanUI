import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  applyAgentChangeSet,
  buildAgentContextEnvelope,
  checkoutBranch,
  cloneGraph,
  commitChanges,
  computeLineDiff,
  computeWorkingTreeStatus,
  createAgentChangeSet,
  createBranch,
  createDefaultNode,
  createVcsRepository,
  discardUnstagedHunk,
  executeBuiltInAgentCommand,
  formatAgentContextForPrompt,
  formatUnifiedPatch,
  generateConventionalCommitMessage,
  getCommitHistory,
  mergeBranch,
  parseVcsRepository,
  popStash,
  rejectAgentChangeSet,
  revertCommitToGraph,
  serializeVcsRepository,
  stageAllChanges,
  stageHunk,
  stashWorkingTree,
  unstageHunk
} from '../dist/index.js';

test('VCS Revision DAG: per-hunk staging, unstaging, discarding, commit, branch, stash & serialize', () => {
  const base = cloneGraph(PRESETS.counter);
  const repo = createVcsRepository(base, { branch: 'main' });

  // Clean at start
  let status = computeWorkingTreeStatus(repo, base);
  assert.equal(status.isDirty, false);
  assert.equal(status.stagedCount, 0);
  assert.equal(status.unstagedCount, 0);

  // Edit working tree: add a new button and rename a state node
  const working = cloneGraph(base);
  const extraBtn = createDefaultNode('button', working.nodes.length + 1, 400, 200);
  extraBtn.name = 'ResetBtn';
  extraBtn.label = 'Reset';
  working.nodes.push(extraBtn);
  const stNode = working.nodes.find((n) => n.kind === 'state');
  stNode.initValue = '5';

  status = computeWorkingTreeStatus(repo, working);
  assert.equal(status.isDirty, true);
  assert.equal(status.unstagedCount, 2);

  // Stage ONLY the newly added button hunk
  assert.equal(stageHunk(repo, working, `node:${extraBtn.id}`), true);
  status = computeWorkingTreeStatus(repo, working);
  assert.equal(status.stagedCount, 1);
  assert.equal(status.unstagedCount, 1);

  // Unstage it back
  assert.equal(unstageHunk(repo, working, `node:${extraBtn.id}`), true);
  status = computeWorkingTreeStatus(repo, working);
  assert.equal(status.stagedCount, 0);
  assert.equal(status.unstagedCount, 2);

  // Discard the state edit hunk
  const afterDiscard = discardUnstagedHunk(repo, working, `node:${stNode.id}`);
  assert.ok(afterDiscard);
  const afterDiscardState = afterDiscard.nodes.find((n) => n.id === stNode.id);
  assert.notEqual(afterDiscardState.initValue, '5');

  // Stage all & commit
  assert.equal(stageAllChanges(repo, afterDiscard), 1);
  const commitRes = commitChanges(repo, afterDiscard, {
    message: 'feat: add ResetBtn',
    author: { name: 'Tester', kind: 'human' },
    verificationSummary: { errors: 0, warnings: 0, proved: true }
  });
  assert.equal(commitRes.ok, true);
  assert.ok(commitRes.commit);
  assert.equal(commitRes.commit.shortId.length, 7);

  const hist = getCommitHistory(repo, 'main');
  assert.equal(hist.length, 2);

  // Stash & Pop
  const dirty = cloneGraph(afterDiscard);
  dirty.nodes.push(createDefaultNode('text', dirty.nodes.length + 1, 50, 50));
  const stashRes = stashWorkingTree(repo, dirty, 'WIP label');
  assert.equal(stashRes.ok, true);
  assert.equal(repo.stashes.length, 1);
  assert.equal(stashRes.cleanSnapshot.nodes.length, afterDiscard.nodes.length);

  const popRes = popStash(repo);
  assert.equal(popRes.ok, true);
  assert.equal(popRes.snapshot.nodes.length, dirty.nodes.length);

  // Revert commit
  const reverted = revertCommitToGraph(repo, commitRes.commit.id, afterDiscard);
  assert.ok(reverted);
  assert.equal(reverted.nodes.some((n) => n.id === extraBtn.id), false);

  // Serialize / Parse round-trip
  const parsed = parseVcsRepository(serializeVcsRepository(repo));
  assert.ok(parsed);
  assert.equal(parsed.activeBranch, 'main');
  assert.equal(Object.keys(parsed.commits).length, 2);
});

test('VCS Semantic 3-Way Graph Merge merges non-conflicting edits & detects field conflicts', () => {
  const base = cloneGraph(PRESETS.cart);
  const repo = createVcsRepository(base, { branch: 'main' });

  // Create feature branch from main
  assert.equal(createBranch(repo, 'feature/badge', { checkout: true }).ok, true);
  const featGraph = cloneGraph(base);
  const badge = createDefaultNode('badge', featGraph.nodes.length + 1, 600, 120);
  badge.name = 'PromoBadge';
  featGraph.nodes.push(badge);
  assert.equal(commitChanges(repo, featGraph, { message: 'feat: add PromoBadge' }).ok, true);

  // Switch back to main and make a non-conflicting edit
  const mainCheckout = checkoutBranch(repo, 'main');
  assert.equal(mainCheckout.ok, true);
  const mainGraph = cloneGraph(mainCheckout.snapshot);
  const alertNode = createDefaultNode('alert', mainGraph.nodes.length + 1, 600, 260);
  alertNode.name = 'StockAlert';
  mainGraph.nodes.push(alertNode);
  assert.equal(commitChanges(repo, mainGraph, { message: 'feat: add StockAlert' }).ok, true);

  // Merge feature/badge into main — clean 3-way merge!
  const mergeClean = mergeBranch(repo, 'feature/badge');
  assert.equal(mergeClean.ok, true);
  assert.equal(mergeClean.conflicts.length, 0);
  assert.equal(mergeClean.mergedGraph.nodes.some((n) => n.id === badge.id), true);
  assert.equal(mergeClean.mergedGraph.nodes.some((n) => n.id === alertNode.id), true);

  // Now create a genuine conflicting branch editing the SAME node field
  const targetId = mergeClean.mergedGraph.nodes[0].id;
  assert.equal(createBranch(repo, 'feature/conflict', { checkout: true }).ok, true);
  const confA = cloneGraph(mergeClean.mergedGraph);
  confA.nodes.find((n) => n.id === targetId).name = 'BranchAName';
  assert.equal(commitChanges(repo, confA, { message: 'rename on branch A' }).ok, true);

  const mainAgain = checkoutBranch(repo, 'main');
  const confB = cloneGraph(mainAgain.snapshot);
  confB.nodes.find((n) => n.id === targetId).name = 'MainBName';
  assert.equal(commitChanges(repo, confB, { message: 'rename on main' }).ok, true);

  const mergeConflict = mergeBranch(repo, 'feature/conflict');
  assert.equal(mergeConflict.ok, false);
  assert.equal(mergeConflict.conflicts.length, 1);
  assert.equal(mergeConflict.conflicts[0].targetId, targetId);
});

test('Unified Line Diff & Git Patch Formatter compute accurate minimal line hunks', () => {
  const before = ['line 1', 'line 2', 'old value', 'line 4', 'line 5'].join('\n');
  const after = ['line 1', 'line 2', 'new value', 'added line', 'line 4', 'line 5'].join('\n');

  const diff = computeLineDiff(before, after);
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.addedCount, 2);
  assert.equal(diff.removedCount, 1);
  assert.equal(diff.hunks.length, 1);

  const patch = formatUnifiedPatch('Counter.lean', before, after);
  assert.match(patch, /^diff --git a\/Counter\.lean b\/Counter\.lean/m);
  assert.match(patch, /^-old value$/m);
  assert.match(patch, /^\+new value$/m);
  assert.match(patch, /^\+added line$/m);
});

test('Agentic Context Envelope, ChangeSet partial/full apply & Built-in Slash Commands', () => {
  const base = cloneGraph(PRESETS.cart);
  const repo = createVcsRepository(base, { branch: 'main' });
  const selectedId = base.nodes.find((n) => n.kind === 'state')?.id || base.nodes[0].id;

  const ctx = buildAgentContextEnvelope({
    solutionName: 'CartSuite',
    moduleId: 'mod_cart',
    moduleName: 'CartCalculator',
    stageMode: 'graph',
    graph: base,
    selectedNodeIds: [selectedId],
    diagnostics: [],
    vcsRepo: repo
  });
  assert.equal(ctx.selectedNodes.length, 1);
  assert.equal(ctx.vcsSummary.branch, 'main');
  assert.match(formatAgentContextForPrompt(ctx), /CartCalculator/);

  // Built-in /prove command produces a non-destructive reviewable AgentChangeSet
  const proveRes = executeBuiltInAgentCommand('/prove', ctx, base, repo);
  assert.equal(proveRes.ok, true);
  assert.ok(proveRes.changeSet);
  assert.equal(proveRes.changeSet.status, 'pending');
  assert.ok(proveRes.changeSet.diff.addedNodes.some((n) => n.kind === 'invariant'));

  // Apply ChangeSet cleanly
  const applied = applyAgentChangeSet(base, proveRes.changeSet);
  assert.equal(applied.status, 'applied');
  assert.equal(applied.nextGraph.nodes.length, base.nodes.length + 1);

  // Conventional commit message reflects proof change
  const msg = generateConventionalCommitMessage(proveRes.changeSet.diff);
  assert.match(msg, /^proof:/);

  // Reject test on a separate ChangeSet
  const addRes = executeBuiltInAgentCommand('/add button "Checkout"', ctx, applied.nextGraph, repo);
  assert.equal(addRes.ok, true);
  assert.ok(addRes.changeSet);
  rejectAgentChangeSet(addRes.changeSet);
  assert.equal(addRes.changeSet.status, 'rejected');

  // Verify direct createAgentChangeSet partial hunk accept
  const twoChanges = cloneGraph(base);
  const n1 = createDefaultNode('badge', twoChanges.nodes.length + 1, 100, 100);
  const n2 = createDefaultNode('text', twoChanges.nodes.length + 2, 200, 200);
  twoChanges.nodes.push(n1, n2);
  const cs = createAgentChangeSet(base, twoChanges, {
    title: 'Add 2 nodes',
    summary: 'Two UI nodes',
    rationale: 'Test partial accept',
    command: '/add two',
    actionKind: 'generate_variant'
  });
  const partial = applyAgentChangeSet(base, cs, { selectedHunkIds: [`node:${n1.id}`] });
  assert.equal(partial.status, 'partial');
  assert.equal(partial.nextGraph.nodes.some((n) => n.id === n1.id), true);
  assert.equal(partial.nextGraph.nodes.some((n) => n.id === n2.id), false);
});
