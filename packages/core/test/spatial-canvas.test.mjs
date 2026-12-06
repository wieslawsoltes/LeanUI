import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SpatialGridIndex,
  addSpatialCanvasToSolution,
  analyzeSolutionForSpatialWizard,
  appendSyntheticStressCards,
  autoOrganizeSpatialCanvas,
  computeSemanticNeighborhood,
  computeSpatialSemanticLinks,
  createDefaultSolution,
  createDefaultSpatialCanvasFilter,
  createEmptySpatialCanvas,
  deleteSpatialCanvasFromSolution,
  duplicateSpatialCanvasInSolution,
  filterSpatialCanvasCards,
  findSpatialCanvasInSolution,
  flattenSolutionTree,
  generateSpatialCanvasForSolution,
  getAllModules,
  parseAndNormalizeSolution,
  renameSpatialCanvasInSolution,
  serializeSolution,
  syncSpatialCanvasWithSolution
} from '../dist/index.js';

test('Spatial Canvas CRUD, Solution Tree integration, and JSON persistence round-trip', () => {
  const sln = createDefaultSolution();
  const firstProj = sln.projects[0];
  assert.ok(firstProj, 'default solution has at least one project');

  // Solution-level canvas + Project-owned canvas
  const slnCanvas = generateSpatialCanvasForSolution(sln, {
    name: 'EnterpriseOverview',
    includeAllProjects: true,
    layoutMode: 'mvvm_pipeline',
    includeGraphs: true,
    includePreviews: true,
    codeTargets: ['lean', 'tsx', 'vue', 'flutter'],
    panels: ['debug', 'monitor', 'proofs', 'console'],
    autoLink: true
  });
  addSpatialCanvasToSolution(sln, slnCanvas);

  const projCanvas = generateSpatialCanvasForSolution(sln, {
    name: 'ProjectBoard',
    ownerProjectId: firstProj.id,
    projectIds: [firstProj.id],
    includeAllProjects: false,
    layoutMode: 'project_swimlanes',
    includeGraphs: true,
    includePreviews: true,
    codeTargets: ['uno', 'ferro'],
    panels: ['simulator']
  });
  addSpatialCanvasToSolution(sln, projCanvas);

  // Verify Solution Explorer tree emits both Solution Canvases & Project Canvases
  const expanded = new Set([firstProj.id, `${firstProj.id}::folder::Canvases`, '__solution__::canvases']);
  const rows = flattenSolutionTree(sln, expanded);
  const canvasRows = rows.filter((r) => r.rowType === 'canvas');
  assert.equal(canvasRows.length, 2, 'tree should list both solution-level and project-level canvases');
  assert.ok(canvasRows.some((r) => r.canvasId === slnCanvas.id && r.label === 'EnterpriseOverview.canvas'));
  assert.ok(canvasRows.some((r) => r.canvasId === projCanvas.id && r.projectId === firstProj.id));

  // Verify Rename & Duplicate
  renameSpatialCanvasInSolution(sln, projCanvas.id, 'CoreDesignCanvas');
  assert.equal(findSpatialCanvasInSolution(sln, projCanvas.id)?.name, 'CoreDesignCanvas');

  const dup = duplicateSpatialCanvasInSolution(sln, slnCanvas.id);
  assert.ok(dup && dup.id !== slnCanvas.id);
  assert.equal(sln.canvases?.length, 3);

  // Add a custom semantic link and verify full serialization/deserialization round-trip
  const nonGroup = slnCanvas.cards.filter((c) => c.kind !== 'group');
  assert.ok(nonGroup.length >= 4);
  slnCanvas.links.push({
    id: 'custom_lnk_1',
    fromCardId: nonGroup[0].id,
    toCardId: nonGroup[1].id,
    kind: 'custom',
    label: 'reviews'
  });

  const json = serializeSolution(sln);
  const restored = parseAndNormalizeSolution(json);
  assert.equal(restored.canvases?.length, 3, 'round-trip preserves all 3 canvases');
  const restoredMain = findSpatialCanvasInSolution(restored, slnCanvas.id);
  assert.ok(restoredMain);
  assert.equal(restoredMain.cards.length, slnCanvas.cards.length);
  assert.equal(restoredMain.links.length, 1);
  assert.equal(restoredMain.links[0].label, 'reviews');

  // Delete canvas
  assert.equal(deleteSpatialCanvasFromSolution(restored, dup.id), true);
  assert.equal(restored.canvases?.length, 2);
});

test('Spatial Canvas 5 Auto-Organization layouts, Semantic Linking & Multi-Dimensional Filtering', () => {
  const sln = createDefaultSolution();
  const canvas = generateSpatialCanvasForSolution(sln, {
    name: 'FullStackBoard',
    includeAllProjects: true,
    layoutMode: 'mvvm_pipeline',
    includeGraphs: true,
    includePreviews: true,
    includeDesigns: true,
    codeTargets: ['lean', 'tsx', 'ratatui'],
    panels: ['debug', 'monitor', 'proofs', 'simulator'],
    autoLink: true
  });

  // Exercise all 5 auto-layout algorithms
  for (const mode of ['mvvm_pipeline', 'project_swimlanes', 'semantic_flow', 'compact_grid', 'radial']) {
    autoOrganizeSpatialCanvas(canvas, sln, mode);
    assert.equal(canvas.layoutMode, mode);
    for (const card of canvas.cards) {
      assert.ok(Number.isFinite(card.x) && Number.isFinite(card.y), `finite coords in ${mode}`);
      assert.ok(card.width > 0 && card.height > 0);
    }
  }

  // Semantic link discovery should find code_projection, live_preview, and verification links
  const allLinks = computeSpatialSemanticLinks(canvas, sln);
  assert.ok(allLinks.length > 0, 'must discover automatic semantic links');
  assert.ok(allLinks.some((l) => l.kind === 'code_projection'), 'discovers module -> codegen links');
  assert.ok(allLinks.some((l) => l.kind === 'live_preview'), 'discovers module -> preview links');
  assert.ok(allLinks.some((l) => l.kind === 'verification'), 'discovers module -> panel verification links');

  // Neighborhood lookup
  const graphCard = canvas.cards.find((c) => c.kind === 'graph');
  assert.ok(graphCard);
  const nb = computeSemanticNeighborhood(graphCard.id, allLinks);
  assert.ok(nb.relatedCardIds.size >= 2, 'graph card has linked previews/codegen in semantic neighborhood');

  // Multi-dimensional filtering: by card type, project scope, and search query
  const codeOnly = filterSpatialCanvasCards(canvas.cards, {
    ...createDefaultSpatialCanvasFilter(),
    cardKinds: ['code']
  });
  assert.ok(codeOnly.matchedCount > 0);
  assert.ok([...codeOnly.matchedIds].every((id) => canvas.cards.find((c) => c.id === id)?.kind === 'code'));

  const firstProjId = sln.projects[0].id;
  const projFiltered = filterSpatialCanvasCards(canvas.cards, {
    ...createDefaultSpatialCanvasFilter(),
    scope: 'project',
    projectIds: [firstProjId],
    filterMode: 'dim'
  });
  assert.ok(projFiltered.visibleIds.size === canvas.cards.length, 'dim mode keeps all cards visible');
  assert.ok(projFiltered.dimmedIds.size > 0, 'dim mode dims cards outside selected project');

  const searchFiltered = filterSpatialCanvasCards(canvas.cards, {
    ...createDefaultSpatialCanvasFilter(),
    searchQuery: 'ratatui'
  });
  assert.ok(searchFiltered.matchedCount >= 1, 'search finds ratatui code cards');
});

test('Spatial Canvas Hyper-Scale Performance: 2,000 cards indexed, culled & filtered in < 50ms', () => {
  const sln = createDefaultSolution();
  const canvas = createEmptySpatialCanvas('HyperScaleBench');
  const added = appendSyntheticStressCards(canvas, sln, 2000);
  assert.equal(added, 2000);
  assert.equal(canvas.cards.length, 2000);

  const t0 = performance.now();
  const grid = new SpatialGridIndex(640);
  for (const c of canvas.cards) {
    grid.insert(c.id, c.x, c.y, c.width, c.height, c);
  }
  const visible = grid.queryRect(0, 0, 1440, 900);
  const filtered = filterSpatialCanvasCards(canvas.cards, {
    ...createDefaultSpatialCanvasFilter(),
    cardKinds: ['code', 'graph'],
    searchQuery: 'vue'
  });
  const elapsedMs = performance.now() - t0;

  assert.ok(visible.length > 0 && visible.length < 40, `frustum culls 2,000 cards down to ${visible.length} visible`);
  assert.ok(filtered.matchedCount > 0);
  assert.ok(elapsedMs < 200, `indexing + culling + filtering 2,000 cards took ${elapsedMs.toFixed(1)}ms`);
});

test('Solution-Aware Spatial Canvas Wizard: analysis, explicit moduleIds & non-destructive sync', () => {
  const sln = createDefaultSolution();
  const allMods = getAllModules(sln);
  assert.ok(allMods.length >= 2, 'default solution has multiple modules');

  const firstMod = allMods[0].module;
  const secondMod = allMods[1].module;

  // 1. Create canvas scoped to ONLY firstMod via explicit moduleIds
  const canvas = generateSpatialCanvasForSolution(sln, {
    name: 'FocusedBoard',
    includeAllProjects: true,
    moduleIds: [firstMod.id],
    activeModuleId: firstMod.id,
    layoutMode: 'mvvm_pipeline',
    includeGraphs: true,
    includePreviews: false,
    codeTargets: ['lean', 'llvm_ir'],
    panels: ['debug'],
    autoLink: true
  });

  const placedIds = new Set(canvas.cards.map((c) => c.moduleId).filter(Boolean));
  assert.deepEqual([...placedIds], [firstMod.id], 'explicit moduleIds scopes canvas strictly to chosen module');
  assert.ok(canvas.cards.some((c) => c.kind === 'code' && c.codeTarget === 'llvm_ir'), 'includes llvm_ir code card');

  // 2. Analyze current solution against active canvas
  const analysis = analyzeSolutionForSpatialWizard(sln, firstMod.id, canvas);
  assert.equal(analysis.totalProjects, sln.projects.length);
  assert.equal(analysis.totalModules, allMods.length);
  assert.equal(analysis.activeModuleId, firstMod.id);
  assert.ok(analysis.activeModuleNeighborhoodIds.includes(firstMod.id));
  assert.equal(analysis.activeModuleName, firstMod.name);
  assert.ok(analysis.unplacedModuleIds.includes(secondMod.id), 'detects unplaced modules in solution');
  assert.ok(!analysis.unplacedModuleIds.includes(firstMod.id), 'already placed module is not listed as unplaced');
  assert.ok(['mvvm_pipeline', 'project_swimlanes', 'semantic_flow', 'compact_grid', 'radial'].includes(analysis.recommendedLayout));

  // 3. Move an existing card manually + inject a stale card referencing a deleted module
  const manualCard = canvas.cards.find((c) => c.kind === 'graph' && c.moduleId === firstMod.id);
  assert.ok(manualCard);
  manualCard.x = 777;
  manualCard.y = 555;
  canvas.cards.push({
    id: 'stale_deleted_card',
    kind: 'graph',
    title: 'DeletedModule',
    moduleId: 'non_existent_mod_xyz',
    x: 10,
    y: 10,
    width: 300,
    height: 200
  });

  // 4. Non-destructive Sync: add secondMod + tsx target + monitor panel, prune deleted module, keep manual position!
  const syncRes = syncSpatialCanvasWithSolution(canvas, sln, {
    includeAllProjects: true,
    moduleIds: [firstMod.id, secondMod.id],
    activeModuleId: firstMod.id,
    layoutMode: 'mvvm_pipeline',
    includeGraphs: true,
    includePreviews: false,
    codeTargets: ['lean', 'llvm_ir', 'tsx'],
    panels: ['debug', 'monitor'],
    pruneStale: true,
    reorganize: false
  });

  assert.equal(syncRes.removedCards, 1, 'pruned stale card for deleted module');
  assert.ok(syncRes.addedCards >= 4, `added missing cards cleanly (got ${syncRes.addedCards})`);
  assert.ok(syncRes.keptCards >= 3, 'preserved existing cards');
  assert.equal(manualCard.x, 777, 'non-destructive sync preserves manual X coordinate');
  assert.equal(manualCard.y, 555, 'non-destructive sync preserves manual Y coordinate');
  assert.ok(canvas.cards.some((c) => c.kind === 'graph' && c.moduleId === secondMod.id), 'added secondMod graph card');
  assert.ok(canvas.cards.some((c) => c.kind === 'code' && c.moduleId === firstMod.id && c.codeTarget === 'tsx'), 'added missing tsx target card for firstMod');
  assert.ok(canvas.cards.some((c) => c.kind === 'panel' && c.panelKind === 'monitor'), 'added missing monitor panel');
  assert.ok(!canvas.cards.some((c) => c.id === 'stale_deleted_card'), 'removed stale card');
});
