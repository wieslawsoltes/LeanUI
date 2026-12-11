import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_CAPABILITIES,
  BUILTIN_IDE_SNIPPETS,
  BUILTIN_PACKAGE_CATALOG,
  DEFAULT_BUILD_SCHEMES,
  DEFAULT_ENABLED_CAPABILITIES,
  DEFAULT_INSTALLED_PACKAGES,
  DEFAULT_PUBLISH_PROFILES,
  DEFAULT_RUN_DESTINATIONS,
  STATIC_ANALYZER_RULES,
  applyQuickRefactorToGraph,
  applySafeRenameSymbol,
  auditGraphCapabilities,
  buildCallHierarchy,
  buildLiveViewHierarchy,
  buildMemoryOwnershipGraph,
  buildPeekDefinition,
  clonePreset,
  collectSolutionTasks,
  computeExecutionCoverage,
  computeQuickRefactorActions,
  computeSolutionCodeMetrics,
  createDefaultSolution,
  createReleaseArchive,
  diffProfilerHeapSnapshots,
  evaluateImmediateCommand,
  extractAssetAndStringCatalogs,
  findAllSymbolReferences,
  generatePackageManifestSnippet,
  generateProjectDocC,
  indexSolutionSymbols,
  instantiateIdeSnippet,
  previewSafeRenameSymbol,
  profileSolutionGraph,
  replaceInWorkspace,
  runSolutionBuildPipeline,
  runSolutionTestNavigator,
  runStaticAnalyzer,
  searchWorkspace,
  syncStringCatalogToGraph
} from '../dist/index.js';

test('Build Schemes & Run Destinations execute deterministic multi-stage Build Pipeline with Gantt timeline', () => {
  const sln = createDefaultSolution();
  const activeGraph = clonePreset('counter');
  const strictScheme = DEFAULT_BUILD_SCHEMES.find((s) => s.id === 'scheme_formal_strict');
  assert.ok(strictScheme);
  assert.ok(DEFAULT_RUN_DESTINATIONS.length >= 8);

  const report = runSolutionBuildPipeline(sln, activeGraph, strictScheme, 'ios_iphone');
  assert.equal(report.ok, true);
  assert.equal(report.destinationId, 'ios_iphone');
  assert.ok(report.spans.length >= 5);
  assert.ok(report.proofObligationsChecked >= 2);
  assert.ok(report.totalDurationMs > 0);
  assert.ok(report.logs.some((l) => l.level === 'ok'));
});

test('Instruments Profiler & Heap Diff compute flamegraph spans, hot nodes, CoW memory savings & code metrics', () => {
  const sln = createDefaultSolution();
  const g1 = clonePreset('counter');
  const g2 = clonePreset('design_system');

  const snap1 = profileSolutionGraph(g1, [], 'Before');
  const snap2 = profileSolutionGraph(g2, [], 'After');

  assert.equal(snap1.nodeCount, g1.nodes.length);
  assert.ok(snap1.flameSpans.length === 4);
  assert.ok(snap1.estimatedFps >= 30);
  assert.ok(snap2.totalMemoryBytes > snap1.totalMemoryBytes);

  const diff = diffProfilerHeapSnapshots(snap1, snap2);
  assert.ok(diff.length > 0);

  const metrics = computeSolutionCodeMetrics(sln);
  assert.ok(metrics.totalModules >= 1);
  assert.ok(metrics.avgMaintainability >= 18 && metrics.avgMaintainability <= 100);

  const docC = generateProjectDocC(sln);
  assert.ok(docC.includes('Auto-Generated DocC Specification'));
  assert.ok(docC.includes('Module Metrics Summary'));
});

test('Symbol Navigator, Find All References, Call Hierarchy, Workspace Search/Replace, Safe Rename & Quick Refactorings', () => {
  const sln = createDefaultSolution();
  const symbols = indexSolutionSymbols(sln);
  assert.ok(symbols.length >= 10);

  const countSym = symbols.find((s) => s.name === 'count');
  assert.ok(countSym, 'Expected count symbol in default solution');

  const refs = findAllSymbolReferences(sln, 'count');
  assert.ok(refs.length >= 3, `Expected >= 3 references to count, got ${refs.length}`);

  const countNodeId = countSym.id.split('::')[1];
  const hierarchy = buildCallHierarchy(sln, countNodeId);
  assert.equal(hierarchy.target?.name, 'count');
  assert.ok(hierarchy.incoming.length + hierarchy.outgoing.length >= 1);

  const searchHits = searchWorkspace(sln, 'count');
  assert.ok(searchHits.length >= 2);

  // Preview & apply Safe Rename
  const plan = previewSafeRenameSymbol(sln, 'count', 'counterValue');
  assert.equal(plan.valid, true);
  assert.ok(plan.edits.length >= 2);
  applySafeRenameSymbol(sln, 'count', 'counterValue');
  assert.ok(findAllSymbolReferences(sln, 'counterValue').length >= 2);

  // Workspace replace
  const rep = replaceInWorkspace(sln, 'counterValue', 'count');
  assert.ok(rep.replacedCount >= 2);

  // Tasks & Quick Refactorings
  const tasks = collectSolutionTasks(sln);
  assert.ok(Array.isArray(tasks));

  const g = clonePreset('counter');
  const stateNode = g.nodes.find((n) => n.kind === 'state');
  assert.ok(stateNode);
  const actions = computeQuickRefactorActions(g, [stateNode.id]);
  const addInv = actions.find((a) => a.kind === 'add_safety_invariant');
  assert.ok(addInv);
  const refactored = applyQuickRefactorToGraph(g, addInv);
  assert.equal(refactored.graph.nodes.length, g.nodes.length + 1);
  assert.equal(refactored.addedNodeIds.length, 1);
});

test('Immediate Window REPL, Live View Hierarchy, Asset/String Catalogs & Multi-Ecosystem Package Manager', () => {
  const g = clonePreset('counter');
  const runtimeState = { count: 3, maxLimit: 10 };

  const evalExpr = evaluateImmediateCommand(g, runtimeState, 'count + maxLimit');
  assert.equal(evalExpr.ok, true);
  assert.equal(evalExpr.output, '13');

  const invCheck = evaluateImmediateCommand(g, runtimeState, ':invariants');
  assert.equal(invCheck.ok, true);
  assert.ok(invCheck.output.includes('✓'));

  const setRes = evaluateImmediateCommand(g, runtimeState, ':set count = 7');
  assert.equal(setRes.ok, true);
  assert.equal(setRes.mutatedState?.count, 7);

  const dispRes = evaluateImmediateCommand(g, runtimeState, ':dispatch Increment');
  assert.equal(dispRes.ok, true);
  assert.equal(dispRes.dispatchedAction, 'Increment');

  // Live View Hierarchy
  const tree = buildLiveViewHierarchy(g);
  assert.ok(tree.length >= 1);
  assert.ok(tree[0].bounds.width > 0);

  // Asset & String Catalogs bidirectional sync
  const catalogs = extractAssetAndStringCatalogs(g);
  assert.ok(catalogs.colors.length >= 1);
  assert.ok(catalogs.strings.length >= 1);
  const synced = syncStringCatalogToGraph(g, 'ui.TitleHeading', 'es', 'Contador Verificado');
  const afterCat = extractAssetAndStringCatalogs(synced);
  const titleEntry = afterCat.strings.find((s) => s.key === 'ui.TitleHeading');
  assert.equal(titleEntry?.translations.es, 'Contador Verificado');

  // Packages & manifests
  assert.ok(BUILTIN_PACKAGE_CATALOG.length >= 10);
  const lakeManifest = generatePackageManifestSnippet([...DEFAULT_INSTALLED_PACKAGES], 'lean-lake');
  assert.ok(lakeManifest.includes('LeanUI.Formal.OmegaTactics'));
});

test('Round 2: Static Analyzer Ruleset (ANA001-008), Execution Coverage, Capabilities Audit, Release Archives, Snippets, Test Navigator, Peek & Memory Ownership', () => {
  const sln = createDefaultSolution();
  const g = clonePreset('counter');

  // 1. Static Analyzer with severity overrides
  assert.equal(STATIC_ANALYZER_RULES.length, 8);
  const analysis = runStaticAnalyzer(sln, g, {
    ruleOverrides: { ANA003: 'off' },
    enabledCapabilities: [...DEFAULT_ENABLED_CAPABILITIES]
  });
  assert.ok(analysis.score >= 20 && analysis.score <= 100);
  assert.equal(analysis.rulesApplied.find((r) => r.id === 'ANA003')?.effectiveSeverity, 'off');

  // 2. Execution Coverage
  const cov = computeExecutionCoverage(g, [{ executionSteps: g.nodes.slice(0, 4).map((n) => ({ nodeId: n.id })) }]);
  assert.equal(cov.totalNodes, g.nodes.length);
  assert.ok(cov.nodeCoveragePct > 0);

  // 3. Capabilities & Release Archive Organizer
  assert.ok(APP_CAPABILITIES.length >= 8);
  assert.ok(DEFAULT_PUBLISH_PROFILES.length >= 6);
  const capAudit = auditGraphCapabilities(clonePreset('hacker_news'), DEFAULT_ENABLED_CAPABILITIES);
  assert.ok(capAudit.missingCapabilities.includes('network_client'));

  const arc = createReleaseArchive({
    solution: sln,
    activeGraph: g,
    profileId: 'pub_app_store',
    version: '2.1.0',
    buildNumber: 42,
    enabledCapabilities: DEFAULT_ENABLED_CAPABILITIES
  });
  assert.equal(arc.version, '2.1.0');
  assert.equal(arc.buildNumber, 42);
  assert.ok(arc.contentHash.length === 16);
  assert.ok(arc.releaseNotes.includes('v2.1.0'));

  // 4. Snippets Library instantiation
  assert.ok(BUILTIN_IDE_SNIPPETS.length >= 6);
  const inserted = instantiateIdeSnippet(g, BUILTIN_IDE_SNIPPETS[0], 140, 140);
  assert.equal(inserted.graph.nodes.length, g.nodes.length + BUILTIN_IDE_SNIPPETS[0].nodesToAdd.length);
  assert.equal(inserted.addedNodeIds.length, BUILTIN_IDE_SNIPPETS[0].nodesToAdd.length);

  // 5. Test Navigator (Invariants & Proof Rules)
  const testRep = runSolutionTestNavigator(sln, { count: 2, maxLimit: 10 });
  assert.ok(testRep.total >= 1);
  assert.ok(testRep.passed >= 1);

  // 6. Peek Definition & Memory Ownership Graph
  const firstState = g.nodes.find((n) => n.kind === 'state');
  assert.ok(firstState);
  const peek = buildPeekDefinition(g, firstState.id, 'BoundedCounter');
  assert.ok(peek);
  assert.ok(peek.luiExcerpt.includes(firstState.name));

  const memGraph = buildMemoryOwnershipGraph(g);
  assert.ok(memGraph.ownershipChains.length >= 1);
  assert.equal(memGraph.totalEdges, g.edges.length);
});
