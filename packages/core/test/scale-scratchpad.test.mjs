import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCRATCHPAD_BOARD_TEMPLATES,
  analyzeSolutionArchitecture,
  computeFastWorldLayout,
  computeFolderClusterGraph,
  computeNeighborhood,
  computeProjectClusterGraph,
  createAutoScratchpadBoard,
  createScratchpadBoardFromTemplate,
  createSolutionFromTemplate,
  evaluateScratchpadAssertions,
  evaluateScratchpadBoard,
  evaluateScratchpadTransform,
  findModuleInSolution,
  generateLargeScaleSolution,
  generateScratchpadTestCode,
  getAllModules,
  getSolutionGraphIndex,
  parseAndNormalizeSolution,
  runScratchpadTestSuite,
  serializeSolution,
  SpatialGridIndex,
  stepScratchpadGenerator
} from '../dist/index.js';

test('10,000-module Hyper-Scale Engine: O(1) SolutionGraphIndex, SpatialGridIndex, Folder Sub-Clusters & fast layout', () => {
  const tGen0 = performance.now();
  const sln = createSolutionFromTemplate('hyper_scale_10k', 'HyperScale10kBench');
  const genMs = performance.now() - tGen0;

  const all = getAllModules(sln);
  assert.equal(all.length, 10000, 'hyper_scale_10k must contain exactly 10,000 modules');
  assert.equal(sln.projects.length, 20, 'hyper_scale_10k must organize across 20 domain projects');
  assert.ok(sln.workflows.length > 2000, 'hyper_scale_10k must include rich intra-domain & cross-domain workflows');
  assert.ok((sln.scratchpads?.length ?? 0) >= 1, 'hyper_scale_10k must include pre-wired scratchpad boards');

  // WeakMap-cached SolutionGraphIndex
  const tIdx0 = performance.now();
  const idx = getSolutionGraphIndex(sln);
  const idxMs = performance.now() - tIdx0;
  assert.equal(idx.allModules.length, 10000);
  assert.equal(getSolutionGraphIndex(sln), idx, 'SolutionGraphIndex must be WeakMap-cached for the same solution reference');

  // O(1) lookup via findModuleInSolution
  const lastMod = all[all.length - 1].module;
  const tLookup0 = performance.now();
  for (let i = 0; i < 1000; i++) {
    const found = findModuleInSolution(sln, lastMod.id);
    assert.ok(found && found.module.id === lastMod.id);
  }
  const lookup1000Ms = performance.now() - tLookup0;
  assert.ok(lookup1000Ms < 250, `1,000 O(1) module lookups should be fast (was ${lookup1000Ms.toFixed(1)}ms)`);

  // Ranked search across 10,000 modules
  const tSearch0 = performance.now();
  const hits = idx.search('BillingInvoices', { limit: 25 });
  const searchMs = performance.now() - tSearch0;
  assert.ok(hits.length > 0 && hits.length <= 25);
  assert.ok(hits[0].module.name.toLowerCase().includes('billinginvoices'));
  assert.ok(searchMs < 150, `10k search should be fast (was ${searchMs.toFixed(1)}ms)`);

  // LOD 0 Project Clusters + LOD 0.5 Folder Sub-Clusters
  const projClusters = computeProjectClusterGraph(sln);
  assert.equal(projClusters.clusters.length, 20);
  assert.ok(projClusters.edges.length >= 19);

  const billingProj = sln.projects.find((p) => p.name === 'BillingLedger');
  assert.ok(billingProj);
  const folderGraph = computeFolderClusterGraph(sln, billingProj.id);
  assert.equal(folderGraph.clusters.length, 5, 'BillingLedger should have 5 folder sub-clusters');
  assert.ok(folderGraph.edges.length >= 4, 'Folder sub-clusters should have aggregated inter-folder edges');

  // O(V + E) Architecture Analysis at 10,000 modules
  const tArch0 = performance.now();
  const arch = analyzeSolutionArchitecture(sln);
  const archMs = performance.now() - tArch0;
  assert.equal(arch.totalModules, 10000);
  assert.ok(arch.reachableModuleIds.length > 0);
  assert.equal(arch.brokenPortLinks.length, 0, 'Generated 10k solution must have 0 broken workflow ports');
  assert.ok(archMs < 2500, `analyzeSolutionArchitecture at 10k should be fast (was ${archMs.toFixed(1)}ms)`);

  // Fast 10k World Layout + SpatialGridIndex frustum query & hit-testing
  const tLay0 = performance.now();
  const world = computeFastWorldLayout(sln, 'clusters', 'all');
  const layMs = performance.now() - tLay0;
  assert.equal(world.positions.size, 10000);
  assert.equal(world.spatialIndex.size, 10000);
  assert.ok(layMs < 2500, `computeFastWorldLayout at 10k should be fast (was ${layMs.toFixed(1)}ms)`);

  const firstModId = all[0].module.id;
  const firstPos = world.positions.get(firstModId);
  const hit = world.spatialIndex.hitTestPoint(firstPos.x + 10, firstPos.y + 10);
  assert.ok(hit && hit.id === firstModId, 'SpatialGridIndex hitTestPoint must hit exact module');

  const frustum = world.spatialIndex.queryRect(firstPos.x - 10, firstPos.y - 10, firstPos.x + 800, firstPos.y + 600);
  assert.ok(frustum.length >= 1 && frustum.length < 200, 'Frustum query should return only local slice, not all 10k');

  // O(deg) Neighborhood focus on 10k graph
  const hood = computeNeighborhood(sln, sln.projects[1].modules[0].id, 2);
  assert.ok(hood.moduleIds.size >= 2);

  // Explicit sanity log thresholds
  assert.ok(genMs < 5000, `10k generation took ${genMs.toFixed(1)}ms`);
  assert.ok(idxMs < 500, `10k index build took ${idxMs.toFixed(1)}ms`);
});

test('SpatialGridIndex handles negative coordinates, empty bounds, and limit caps', () => {
  const grid = new SpatialGridIndex(200);
  assert.equal(grid.getBounds(), null);
  grid.insert('a', -500, -300, 100, 80, { tag: 'neg' });
  grid.insert('b', 400, 400, 100, 80, { tag: 'pos' });
  const bounds = grid.getBounds();
  assert.deepEqual(bounds, { minX: -500, minY: -300, maxX: 500, maxY: 480 });
  assert.equal(grid.hitTestPoint(-450, -260)?.id, 'a');
  assert.equal(grid.hitTestPoint(0, 0), null);
  assert.equal(grid.queryRect(-600, -400, 600, 600, 1).length, 1);
});

test('Scratchpad Evaluator: fixtures, scenarios, generators, transforms, preview-to-preview wiring & JSON round-trip', () => {
  const sln = createSolutionFromTemplate('scratchpad_showcase', 'ScratchpadTest');
  assert.equal(sln.scratchpads?.length, 5, 'scratchpad_showcase should include 5 pre-wired test boards');

  // Board 1: Responsive & Boundary Matrix
  const board1 = sln.scratchpads[0];
  const eval1 = evaluateScratchpadBoard(sln, board1);
  const mobCard = eval1.get('sp_rm_counter_mob');
  const deskCard = eval1.get('sp_rm_counter_desk');
  const cartCard = eval1.get('sp_rm_cart_desk');

  assert.ok(mobCard && deskCard && cartCard);
  // Generator starts at count=2 -> mobCard.count=2, deskCard.count=Math.min(10, 2*2)=4, cartCard.qty wired from mobCard.count=2
  assert.equal(mobCard.effectiveState.count, 2);
  assert.equal(deskCard.effectiveState.count, 4);
  assert.equal(cartCard.effectiveState.qty, 2);
  assert.equal(cartCard.effectiveState.unitPrice, 25);

  // Step generator in boundary mode and re-evaluate
  const genNode = board1.dataNodes.find((n) => n.id === 'sp_rm_gen');
  assert.ok(genNode?.generator);
  const nextVal = stepScratchpadGenerator(genNode);
  const eval2 = evaluateScratchpadBoard(sln, board1);
  assert.equal(eval2.get('sp_rm_counter_mob').effectiveState.count, nextVal);
  assert.equal(eval2.get('sp_rm_counter_desk').effectiveState.count, Math.min(10, nextVal * 2));
  assert.equal(eval2.get('sp_rm_cart_desk').effectiveState.qty, nextVal);

  // Switch scenario preset on Checkout Scenarios
  const scenNode = board1.dataNodes.find((n) => n.id === 'sp_rm_scen');
  scenNode.activeScenarioId = 'rm_bulk';
  const eval3 = evaluateScratchpadBoard(sln, board1);
  assert.equal(eval3.get('sp_rm_cart_desk').effectiveState.unitPrice, 45);

  // Pure transform evaluator
  assert.equal(evaluateScratchpadTransform(5, 'x * 3 + 1'), 16);
  assert.equal(evaluateScratchpadTransform(5, ''), 5);

  // Auto-board builder works cleanly on any solution
  const autoBoard = createAutoScratchpadBoard(sln, 'Auto Board');
  assert.ok(autoBoard.cards.length >= 2);
  assert.ok(autoBoard.dataNodes.length >= 1);
  assert.ok(autoBoard.wires.length >= 1);

  // Lossless JSON serialization round-trip preserves scratchpads
  const json = serializeSolution(sln);
  const parsed = parseAndNormalizeSolution(json);
  assert.equal(parsed.scratchpads?.length, 5);
  assert.equal(parsed.scratchpads?.[0].wires.length, board1.wires.length);

  // Automated Scratchpad Test Runner, Assertions (positive + negative) & Code Export
  const fuzzBoard = sln.scratchpads.find((b) => b.id === 'sp_board_fuzz_stress');
  assert.ok(fuzzBoard);
  const fuzzEval = evaluateScratchpadBoard(sln, fuzzBoard);
  const { assertionResults } = evaluateScratchpadAssertions(sln, fuzzBoard, fuzzEval);
  assert.equal(assertionResults.length, 2);
  assert.ok(assertionResults.every((r) => r.passed), 'Both clamped invariant_holds & breach probe invariant_fails should pass');

  const suiteReport = runScratchpadTestSuite(sln, fuzzBoard);
  assert.ok(suiteReport.totalCases >= 5, 'Should sweep current + boundary generator stops');
  assert.equal(suiteReport.failedCases, 0, 'Every sweep stop on fuzz board should satisfy both positive & negative assertions');

  const exportedCode = generateScratchpadTestCode(sln, fuzzBoard);
  assert.ok(exportedCode.includes('runScratchpadTestSuite') && exportedCode.includes(fuzzBoard.id));

  // All 6 Scratchpad Board Templates instantiate cleanly & run test suites
  assert.equal(SCRATCHPAD_BOARD_TEMPLATES.length, 7);
  for (const tpl of SCRATCHPAD_BOARD_TEMPLATES) {
    const b = createScratchpadBoardFromTemplate(sln, tpl.id);
    assert.ok(b.cards.length >= 2, `Template ${tpl.id} must create >= 2 preview cards`);
    assert.ok(b.wires.length >= 2, `Template ${tpl.id} must create >= 2 wires`);
    const rep = runScratchpadTestSuite(sln, b);
    assert.ok(rep.totalCases >= 1);
  }

  // Flagship Connected Multi-View SaaS Showcase (18 Views & VMs, 25+ wires, 0 broken ports, 3 Scratchpad suites)
  const saas = createSolutionFromTemplate('enterprise_connected_app', 'ConnectedSaaSBench');
  assert.equal(saas.projects.length, 4);
  assert.equal(getAllModules(saas).length, 18);
  assert.ok(saas.workflows.length >= 25);
  const saasArch = analyzeSolutionArchitecture(saas);
  assert.equal(saasArch.brokenPortLinks.length, 0, 'Connected SaaS Showcase must have 0 broken workflow ports');
  assert.equal(saasArch.unreachableViewIds.length, 0, 'Every screen in Connected SaaS Showcase must be reachable from entry');
  assert.equal(saas.scratchpads?.length, 3);

  // Backwards compatibility: generateLargeScaleSolution(1200) still produces 1,200 modules across 12 projects
  const sln1200 = generateLargeScaleSolution(1200);
  assert.equal(getAllModules(sln1200).length, 1200);
  assert.equal(sln1200.projects.length, 12);
});
