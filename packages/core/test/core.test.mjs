import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPONENT_TEMPLATES,
  ExprEngine,
  MODULE_TEMPLATES,
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  PRESETS,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  addWorkflowLink,
  advanceStateMachine,
  alignNodes,
  analyzeSolutionArchitecture,
  applyActionToState,
  applyAutoSizeToNodes,
  applyLayoutMode,
  applyPreviewViewportPreset,
  autoLayoutControlTemplateGraph,
  classifyMacroConnection,
  computeArchitectureLayout,
  computeCausalTrace,
  computeInitialStateMap,
  computeIntrinsicAutoSize,
  computeNeighborhood,
  computeProjectClusterGraph,
  computeSmartResizeRect,
  computeWcagContrastX10,
  controlTemplateToGraph,
  controlTemplateToSpecGraph,
  copySelection,
  createDefaultNode,
  createDefaultSolution,
  createFolderInProject,
  createGroupForSelection,
  createModuleFromTemplate,
  createNewModule,
  createNewProject,
  createProjectFromTemplate,
  createSolutionFromTemplate,
  createTemplateFromSelection,
  deleteFolderInProject,
  deleteProjectFromSolution,
  diffSpecGraphs,
  distanceToPolyline,
  distanceToWirePath,
  distributeNodes,
  getEffectiveNodeSize,
  getNodeSizeConstraints,
  matchNodeSizes,
  resetNodeSizes,
  setNodeSize,
  duplicateModuleInSolution,
  duplicateSelection,
  evaluateFullEnv,
  executeDataQuery,
  exprToLogicGraph,
  extractModuleExports,
  extractSelectionToSubProgram,
  extractIcuPlaceholders,
  extractModuleArchSummary,
  extractTemplatePropRefs,
  extractTemplateResourceKeys,
  fetchDataSourceRows,
  findBestAutoConnect,
  findWireInsertPlan,
  flattenSolutionTree,
  formatIcuMessage,
  generateLargeScaleSolution,
  getAllModules,
  getCollectionSchemas,
  getLeanDefFunctions,
  getNodePorts,
  getProjectFolders,
  getControlTemplateVisualCount,
  getResourceMissingLocales,
  getTemplateChildren,
  getTemplateRootViewChildren,
  graphToControlTemplate,
  healBypassNode,
  insertDataSourceRecord,
  instantiateTemplate,
  interpolateTemplateString,
  isPortCompatible,
  logicGraphToExpr,
  logicGraphToTactics,
  moveModuleToFolder,
  parseAndNormalizeSolution,
  parseCsvText,
  parseLocalDataFile,
  pasteClipboard,
  polylineHitsObstacle,
  renameFolderInProject,
  renameModuleInSolution,
  renameProject,
  renameSolution,
  resolveEffectiveSource,
  resolveEffectiveStyleNode,
  resolveControlTemplateRootLayout,
  resolveResourceToken,
  serializeSolution,
  specGraphToControlTemplate,
  resolveResourceValue,
  routeGraphEdges,
  serializeToCsv,
  simulateSolutionWorkflowStep,
  snapCoord,
  spliceNodeOnEdge,
  spliceRerouteOnEdge,
  splitEdgeWithPortals,
  tacticsToLogicGraph,
  unwrapFirestoreDocument,
  validateForeignKeys
} from '../dist/index.js';

test('ExprEngine parses, evaluates, typechecks, and transpiles to Lean 4', () => {
  const ast = ExprEngine.parse('username.length >= 3 && accepted');
  const errs = [];
  const inferred = ExprEngine.inferType(ast, { username: 'String', accepted: 'Bool' }, errs);
  assert.equal(inferred, 'Bool');
  assert.deepEqual(errs, []);

  assert.equal(ExprEngine.evaluate(ast, { username: 'lean4', accepted: true }), true);
  assert.equal(ExprEngine.evaluate(ast, { username: 'hi', accepted: true }), false);

  const leanBool = ExprEngine.toLean(ast, {
    stateNames: new Set(['username', 'accepted']),
    symbolTypes: { username: 'String', accepted: 'Bool' },
    asProp: false
  });
  assert.equal(leanBool, '(decide (s.username.length ≥ 3) && s.accepted)');

  const leanProp = ExprEngine.toLean(ast, {
    stateNames: new Set(['username', 'accepted']),
    symbolTypes: { username: 'String', accepted: 'Bool' },
    asProp: true
  });
  assert.equal(leanProp, '((s.username.length ≥ 3) ∧ (s.accepted = true))');
});

test('ExprEngine rejects floating-point literals and invalid operand/arity types', () => {
  assert.throws(() => ExprEngine.parse('3.14'), /Floating-point/);

  const errs = [];
  ExprEngine.inferType(ExprEngine.parse('username * 2'), { username: 'String' }, errs);
  assert.ok(errs.some((e) => e.includes("operator '*'")));

  const arityErrs = [];
  ExprEngine.inferType(ExprEngine.parse('Math.min(1)'), {}, arityErrs);
  assert.ok(arityErrs.some((e) => e.includes('expects 2 argument')));

  const cmpErrs = [];
  ExprEngine.inferType(ExprEngine.parse('username == accepted'), { username: 'String', accepted: 'Bool' }, cmpErrs);
  assert.ok(cmpErrs.some((e) => e.includes("cannot compare 'String' with 'Bool'")));
});

test('ExprEngine transpiles String concatenation to ++ and safe JS division/escaping', () => {
  const ast = ExprEngine.parse('"Count: " + count');
  const leanStr = ExprEngine.toLean(ast, {
    stateNames: new Set(['count']),
    symbolTypes: { count: 'Nat' }
  });
  assert.equal(leanStr, '("Count: " ++ toString s.count)');

  const jsDiv = ExprEngine.transformExprToJs('count / 2 == 1', ['count']);
  assert.equal(jsDiv, '(__leanDiv(env.count, 2) === 1)');

  const jsClamp = ExprEngine.transformExprToJs('Math.clamp(count, 0, 10)', ['count']);
  assert.equal(jsClamp, '__leanClamp(env.count, 0, 10)');

  const jsEsc = ExprEngine.transformExprToJs('"</script>"', []);
  assert.ok(!jsEsc.includes('</script>'));
});

test('parseActionAssignments respects semicolons inside quotes and rejects ==', () => {
  const assigns = ExprEngine.parseActionAssignments('label = "a;b"; count = 1');
  assert.equal(assigns.length, 2);
  assert.equal(assigns[0].field, 'label');
  assert.equal(assigns[1].field, 'count');

  assert.throws(() => ExprEngine.parseActionAssignments('count == 1'), /Expected assignment/);
});

test('BoundedCounter preset transitions respect bounds', () => {
  const counter = PRESETS.counter;
  let state = computeInitialStateMap(counter);
  assert.deepEqual(state, { count: 0, maxLimit: 10 });

  const inc = counter.nodes.find((n) => n.id === 'act_inc');
  for (let i = 0; i < 15; i++) {
    state = applyActionToState(counter, inc, state);
  }
  assert.equal(state.count, 10);
  const env = evaluateFullEnv(counter, state);
  assert.equal(env.atLimit, true);
});

test('Port compatibility rejects String -> Bool disabled port', () => {
  const strState = { id: 's', category: 'viewmodel', kind: 'state', name: 'x', leanType: 'String', initValue: '', x: 0, y: 0 };
  const btn = { id: 'b', category: 'view', kind: 'button', name: 'btn', label: 'Go', variant: 'primary', x: 0, y: 0 };
  const outPort = getNodePorts(strState).outputs[0];
  const disabledPort = getNodePorts(btn).inputs.find((p) => p.id === 'disabled');
  assert.equal(isPortCompatible(outPort, disabledPort), false);
});

test('Collection expressions (.length, .count, .sum, push, pop, clear) evaluate and transpile', () => {
  const tasksPreset = PRESETS.tasks;
  const schemas = getCollectionSchemas(tasksPreset.nodes);
  let state = computeInitialStateMap(tasksPreset);
  const env0 = evaluateFullEnv(tasksPreset, state);
  assert.equal(env0.totalCount, 2);
  assert.equal(env0.doneCount, 1);
  assert.equal(env0.canAdd, false);
  assert.equal(env0.cannotAdd, true);

  // Guard blocks AddTask when newTitle is empty
  const addAct = tasksPreset.nodes.find((n) => n.id === 'act_add');
  const blocked = applyActionToState(tasksPreset, addAct, state);
  assert.equal(blocked.tasks.length, 2);

  // With valid title, guard allows push and clears newTitle
  state = { ...state, newTitle: 'Write tests' };
  const afterAdd = applyActionToState(tasksPreset, addAct, state);
  assert.equal(afterAdd.tasks.length, 3);
  assert.equal(afterAdd.newTitle, '');

  const clearAct = tasksPreset.nodes.find((n) => n.id === 'act_clear');
  const cleared = applyActionToState(tasksPreset, clearAct, afterAdd);
  assert.equal(cleared.tasks.length, 0);

  // Lean transpilation of .count and .sum
  const countLean = ExprEngine.toLean(ExprEngine.parse('tasks.count(done)'), {
    stateNames: new Set(['tasks']),
    collectionNames: new Set(['tasks']),
    collectionSchemas: schemas,
    symbolTypes: { tasks: 'List' }
  });
  assert.equal(countLean, '(List.filter (fun item => item.done) s.tasks).length');

  const invSchemas = getCollectionSchemas(PRESETS.inventory.nodes);
  const sumLean = ExprEngine.toLean(ExprEngine.parse('items.sum(stock)'), {
    stateNames: new Set(['items']),
    collectionNames: new Set(['items']),
    collectionSchemas: invSchemas,
    symbolTypes: { items: 'List' }
  });
  assert.equal(sumLean, '(s.items.foldl (fun acc item => acc + item.stock) 0)');
});

test('LogicGraph bidirectional conversion round-trips expressions and actions', () => {
  const g1 = exprToLogicGraph('count >= maxLimit && !locked', 'expression');
  assert.ok(g1.nodes.length >= 4);
  const compiled1 = logicGraphToExpr(g1, 'expression');
  assert.equal(
    ExprEngine.evaluate(ExprEngine.parse(compiled1), { count: 10, maxLimit: 10, locked: false }),
    true
  );
  assert.equal(
    ExprEngine.evaluate(ExprEngine.parse(compiled1), { count: 5, maxLimit: 10, locked: false }),
    false
  );

  const g2 = exprToLogicGraph('tasks = push(tasks, newTitle, priority, false); newTitle = ""', 'action');
  const compiled2 = logicGraphToExpr(g2, 'action');
  const assigns = ExprEngine.parseActionAssignments(compiled2);
  assert.equal(assigns.length, 2);
  assert.equal(assigns[0].field, 'tasks');
  assert.equal(assigns[1].field, 'newTitle');
});

test('Multi-selection operations: duplicate, copy/paste, group, align, distribute, extract, templates', () => {
  const graph = structuredClone(PRESETS.counter);
  const sel = new Set(['st_count', 'st_max']);

  const clip = copySelection(graph, sel);
  assert.equal(clip.nodes.length, 2);
  const pasted = pasteClipboard(graph.nodes, clip, 40, 40);
  assert.equal(pasted.nodes.length, 2);

  const dup = duplicateSelection(graph, sel);
  assert.equal(dup.nodes.length, 2);
  assert.notEqual(dup.nodes[0].id, 'st_count');

  const grp = createGroupForSelection(graph.nodes, sel, 'State Group');
  assert.ok(grp);
  assert.equal(grp.kind, 'group');

  alignNodes(graph.nodes, new Set(['st_count', 'cmp_limit']), 'left');
  assert.equal(
    graph.nodes.find((n) => n.id === 'st_count').x,
    graph.nodes.find((n) => n.id === 'cmp_limit').x
  );

  distributeNodes(graph.nodes, new Set(['st_count', 'st_max', 'act_inc']), 'vertical');

  const extracted = extractSelectionToSubProgram(graph, sel, 'ExtractedSub');
  assert.ok(extracted);
  assert.equal(extracted.subProgram.kind, 'subprogram');
  assert.equal(extracted.subProgram.subGraph.nodes.length, 2);

  const tpl = COMPONENT_TEMPLATES[0];
  const inst = instantiateTemplate(tpl, 200, 200, graph.nodes);
  assert.equal(inst.nodes.length, tpl.nodes.length);
  assert.equal(inst.edges.length, tpl.edges.length);
});

test('Large-scale Solution model handles 1,200 modules, virtual tree flattening, reroutes & portals', () => {
  const sln = createDefaultSolution();
  assert.equal(sln.projects.length, 5);
  assert.ok(getAllModules(sln).length >= 10);
  const newProj = createNewProject(sln, 'Analytics');
  const newMod = createNewModule(sln, newProj.id, 'MetricsBoard', 'screen', 'KPI');
  assert.ok(newMod);
  assert.ok(extractModuleExports(newMod).length >= 2);

  // 1,200-module scale benchmark generation & virtual tree flattening
  const t0 = performance.now();
  const big = generateLargeScaleSolution(1200);
  const elapsed = performance.now() - t0;
  assert.equal(getAllModules(big).length, 1200);
  assert.ok(elapsed < 1500, `1,200-module generation should be fast, took ${elapsed.toFixed(1)}ms`);

  const expanded = new Set(big.projects.map((p) => p.id));
  const collapsedRows = flattenSolutionTree(big, expanded);
  assert.ok(collapsedRows.length > 12 && collapsedRows.length < 100);
  const searchRows = flattenSolutionTree(big, new Set(), 'StressGrid');
  assert.ok(searchRows.some((r) => r.label === 'StressGrid_240Nodes'));

  // Reroute splicing & transparent source resolution
  const g = structuredClone(PRESETS.counter);
  const textEdge = g.edges.find((e) => e.toNode === 'vw_count' && e.toPort === 'text');
  assert.ok(textEdge);
  const reroute = spliceRerouteOnEdge(g, textEdge.id, 400, 150);
  assert.ok(reroute);
  const resolved = resolveEffectiveSource(g, 'vw_count', 'text');
  assert.equal(resolved?.id, 'st_count');
});

test('Design system WCAG contrast, i18n resources, 4 auto-layout algorithms & causal wiring trace', () => {
  // WCAG AA contrast (x10)
  assert.ok(computeWcagContrastX10('#f8fafc', '#0f172a') >= 150);
  assert.ok(computeWcagContrastX10('#94a3b8', '#cbd5e1') < 45);

  const portal = structuredClone(PRESETS.design_system);
  const resNode = portal.nodes.find((n) => n.kind === 'resource');
  assert.equal(resolveResourceValue(resNode, 'heading', 'es'), 'Controlador de Energía Verificado');
  assert.deepEqual(getResourceMissingLocales(resNode), []);

  // All 4 auto-layout algorithms execute cleanly without NaN coordinates
  for (const mode of ['layered', 'hierarchical', 'tree', 'grid']) {
    const copy = structuredClone(portal);
    applyLayoutMode(copy.nodes, copy.edges, mode);
    for (const n of copy.nodes) {
      assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y), `Layout '${mode}' produced valid coords`);
    }
  }

  // Causal wiring trace
  const trace = computeCausalTrace(portal, ['st_power']);
  assert.ok(trace.downstreamNodeIds.has('pred_at_max'));
  assert.ok(trace.downstreamNodeIds.has('vw_stat'));
  assert.ok(trace.upstreamNodeIds.has('act_boost'));
});

test('Infinite negative coordinates work in snapCoord, paste, group, and spliceReroute', () => {
  assert.equal(snapCoord(-43, 20), -40);
  assert.equal(snapCoord(-1200, 20), -1200);
  assert.equal(Object.is(snapCoord(-4, 20), 0), true);

  const g = structuredClone(PRESETS.counter);
  const st = g.nodes.find((n) => n.id === 'st_count');
  st.x = -640;
  st.y = -480;

  const clip = copySelection(g, new Set(['st_count']));
  const pasted = pasteClipboard(g.nodes, clip, -100, -100);
  assert.equal(pasted.nodes[0].x, -740);
  assert.equal(pasted.nodes[0].y, -580);

  const grp = createGroupForSelection(g.nodes, new Set(['st_count']), 'NegGroup');
  assert.ok(grp && grp.x < -640 && grp.y < -480);

  const textEdge = g.edges.find((e) => e.toNode === 'vw_count' && e.toPort === 'text');
  const reroute = spliceRerouteOnEdge(g, textEdge.id, -320, -220);
  assert.ok(reroute && reroute.x < -300 && reroute.y < -200);
  assert.equal(reroute.portType, 'Nat');
});

test('Wire insertion supports pass-through split, signal tap, portal split, and bypass-heal', () => {
  // 1. Pass-through SPLIT: inserting a Computed node onto State.val -> Text.text wire
  const g1 = structuredClone(PRESETS.counter);
  const stToText = g1.edges.find((e) => e.fromNode === 'st_count' && e.toNode === 'vw_count' && e.toPort === 'text');
  assert.ok(stToText);
  const comp = createDefaultNode('computed', 1, 300, 120);
  const planSplit = findWireInsertPlan(g1, stToText, comp);
  assert.ok(planSplit);
  assert.equal(planSplit.mode, 'split');
  assert.equal(planSplit.inPortId, 'in');
  assert.equal(planSplit.outPortId, 'out');
  spliceNodeOnEdge(g1, stToText.id, comp, planSplit);
  assert.ok(!g1.edges.some((e) => e.id === stToText.id), 'Original edge replaced');
  assert.ok(g1.edges.some((e) => e.fromNode === 'st_count' && e.toNode === comp.id && e.toPort === 'in'));
  assert.ok(g1.edges.some((e) => e.fromNode === comp.id && e.fromPort === 'out' && e.toNode === 'vw_count' && e.toPort === 'text'));

  // 2. Bypass & Heal restores direct st_count -> vw_count edge
  const { healedCount } = healBypassNode(g1, comp.id);
  assert.equal(healedCount, 1);
  assert.ok(!g1.nodes.some((n) => n.id === comp.id));
  assert.ok(g1.edges.some((e) => e.fromNode === 'st_count' && e.toNode === 'vw_count' && e.toPort === 'text'));

  // 3. View wrapping SPLIT: dropping a Conditional or Card onto Container.children -> Text.parent
  const parentEdge = g1.edges.find((e) => e.fromPort === 'children' && e.toPort === 'parent');
  assert.ok(parentEdge);
  const card = createDefaultNode('card', 1, 500, 200);
  const wrapPlan = findWireInsertPlan(g1, parentEdge, card);
  assert.ok(wrapPlan && wrapPlan.mode === 'split' && wrapPlan.inPortId === 'parent' && wrapPlan.outPortId === 'children');

  // 4. Signal TAP: dropping an Invariant sink onto State.val -> Text.text preserves original edge & branches
  const stEdgeNow = g1.edges.find((e) => e.fromNode === 'st_count' && e.toNode === 'vw_count' && e.toPort === 'text');
  const inv = createDefaultNode('invariant', 9, 320, 40);
  const tapPlan = findWireInsertPlan(g1, stEdgeNow, inv);
  assert.ok(tapPlan && tapPlan.mode === 'tap' && tapPlan.inPortId === 'check');
  spliceNodeOnEdge(g1, stEdgeNow.id, inv, tapPlan);
  assert.ok(g1.edges.some((e) => e.id === stEdgeNow.id), 'Original wire preserved on tap');
  assert.ok(g1.edges.some((e) => e.fromNode === 'st_count' && e.toNode === inv.id && e.toPort === 'check'));

  // 5. Split wire into Wireless Portal Pair
  const portals = splitEdgeWithPortals(g1, stEdgeNow.id, 300, 200);
  assert.ok(portals);
  assert.equal(portals.sendNode.channel, portals.recvNode.channel);
  assert.ok(g1.edges.some((e) => e.fromNode === 'st_count' && e.toNode === portals.sendNode.id));
  assert.ok(g1.edges.some((e) => e.fromNode === portals.recvNode.id && e.toNode === 'vw_count'));
});

test('Magnetic auto-connect and wire curve hit-testing find accurate matches', () => {
  const g = structuredClone(PRESETS.counter);
  const st = g.nodes.find((n) => n.id === 'st_count');
  const inv = createDefaultNode('invariant', 5, st.x + 230, st.y - 120);
  const suggestions = findBestAutoConnect(g, inv);
  assert.ok(suggestions.length >= 1);
  assert.equal(suggestions[0].fromNodeId, 'st_count');
  assert.equal(suggestions[0].toPortId, 'check');

  // Wire curve distance tests across all 3 routing modes
  const dStraight = distanceToWirePath(50, 50, 0, 0, 100, 100, 'straight');
  assert.ok(dStraight.distance < 0.01);
  const dBezier = distanceToWirePath(100, 50, 0, 0, 200, 100, 'bezier');
  assert.ok(dBezier.distance < 2);
  const dOrtho = distanceToWirePath(100, 50, 0, 0, 200, 100, 'orthogonal');
  assert.ok(dOrtho.distance < 0.01);
});

test('DataSource engine: CSV/JSON files, Hacker News live fetch, Firestore unwrapping, MS Access FK & Joins', async () => {
  // 1. RFC-4180 CSV parse & serialize round-trip (with commas & quotes inside fields)
  const csvSample = 'id,name,region,seats\n1,"Acme, ""Inc.""",EU,42\n2,Veritas Labs,US,15\n';
  const parsedCsv = parseCsvText(csvSample);
  assert.equal(parsedCsv.length, 2);
  assert.equal(parsedCsv[0].name, 'Acme, "Inc."');
  const schema = [
    { name: 'id', type: 'Nat' },
    { name: 'name', type: 'String' },
    { name: 'region', type: 'String' },
    { name: 'seats', type: 'Nat' }
  ];
  const typedRows = parseLocalDataFile(csvSample, 'csv', schema);
  assert.equal(typedRows[0].seats, 42);
  const roundTrip = serializeToCsv(typedRows, schema);
  assert.ok(roundTrip.includes('"Acme, ""Inc."""'));

  // 2. Firestore REST document unwrapping
  const fsDoc = unwrapFirestoreDocument({
    name: 'projects/demo/databases/(default)/documents/tickets/doc_7',
    fields: {
      title: { stringValue: 'Sync issue' },
      votes: { integerValue: '12' },
      resolved: { booleanValue: false }
    }
  });
  assert.equal(fsDoc.id, 'doc_7');
  assert.equal(fsDoc.title, 'Sync issue');
  assert.equal(fsDoc.votes, 12);
  assert.equal(fsDoc.resolved, false);

  // 3. Live Hacker News fetch adapter (via deterministic mock fetchImpl)
  const hnPreset = PRESETS.hacker_news;
  const hnNode = hnPreset.nodes.find((n) => n.id === 'ds_hn');
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.endsWith('/topstories.json')) {
      return { ok: true, status: 200, json: async () => [9001, 9002] };
    }
    if (u.endsWith('/item/9001.json')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 9001, title: 'Lean 4 Story', by: 'pg', score: 310, descendants: 88, url: 'https://lean-lang.org' })
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: 9002, title: 'Second Story', by: 'dang', score: 95, descendants: 14 })
    };
  };
  const liveHn = await fetchDataSourceRows(hnNode, { fetchImpl: mockFetch, paramValue: 'top' });
  assert.equal(liveHn.ok, true);
  assert.equal(liveHn.source, 'live');
  assert.equal(liveHn.rows.length, 2);
  assert.equal(liveHn.rows[0].title, 'Lean 4 Story');
  assert.equal(liveHn.rows[0].comments, 88);
  assert.equal(liveHn.rows[0].domain, 'lean-lang.org');

  // 4. MS Access Relational FK validation, Autonumber insert & INNER JOIN DataQuery
  const acc = PRESETS.access_crm;
  const accInit = computeInitialStateMap(acc);
  assert.deepEqual(validateForeignKeys(acc, accInit), []);

  const ordersDs = acc.nodes.find((n) => n.id === 'ds_orders');
  const badInsert = insertDataSourceRecord(ordersDs, { customerId: 999, product: 'Bad FK', amount: 50, paid: true }, acc, accInit);
  assert.equal(badInsert.ok, false);
  assert.ok(badInsert.error.includes('FK violation'));

  const goodInsert = insertDataSourceRecord(ordersDs, { customerId: 1, product: 'New Kit', amount: 300, paid: true }, acc, accInit);
  assert.equal(goodInsert.ok, true);
  assert.equal(goodInsert.record.orderId, 106);

  const joinQuery = acc.nodes.find((n) => n.id === 'dq_order_join');
  const qRes = executeDataQuery(joinQuery, accInit.orders, accInit.customers, { minAmount: 400 }, '');
  assert.equal(qRes.count, 3);
  assert.equal(qRes.rows[0].customerName, 'Nordic Aero');
  assert.equal(qRes.rows[0].amount, 750);
  assert.equal(qRes.sum, 750 + 610 + 480);

  // 5. evaluateFullEnv populates DataQuery outputs automatically
  const fullEnv = evaluateFullEnv(acc, accInit);
  assert.equal(Array.isArray(fullEnv.orderCustomerReport), true);
  assert.equal(fullEnv.orderCustomerReport_count, 5);
});

test('Obstacle-avoiding wire router routes around nodes across Ortho, Bezier & Straight modes with nudging, crossing hops & on-wire labels', () => {
  // Reproduces the exact layout from the user screenshot where naive wires passed under nodes
  const obstacles = [
    { id: 'value', x: 60, y: 80, width: 220, height: 112 },
    { id: 'within', x: 350, y: 80, width: 220, height: 112 },
    { id: 'container', x: 650, y: 80, width: 220, height: 126 },
    { id: 'valuetext', x: 960, y: 80, width: 220, height: 148 },
    { id: 'increment', x: 80, y: 260, width: 220, height: 132 },
    { id: 'incbtn', x: 960, y: 260, width: 220, height: 148 }
  ];

  const edges = [
    { id: 'e_val_chk', fromNode: 'value', toNode: 'within', x1: 280, y1: 162, x2: 350, y2: 162 },
    { id: 'e_val_txt', fromNode: 'value', toNode: 'valuetext', x1: 280, y1: 162, x2: 960, y2: 184 },
    { id: 'e_btn_act', fromNode: 'incbtn', toNode: 'increment', x1: 1180, y1: 358, x2: 80, y2: 332 },
    { id: 'e_act_val', fromNode: 'increment', toNode: 'value', x1: 300, y1: 332, x2: 60, y2: 162 },
    { id: 'e_con_txt', fromNode: 'container', toNode: 'valuetext', x1: 870, y1: 162, x2: 960, y2: 162 },
    { id: 'e_con_btn', fromNode: 'container', toNode: 'incbtn', x1: 870, y1: 162, x2: 960, y2: 338 }
  ];

  for (const mode of ['orthogonal', 'bezier', 'straight']) {
    const routed = routeGraphEdges(edges, obstacles, { mode, margin: 14, stubLength: 20 });
    assert.equal(routed.size, edges.length);

    for (const edge of edges) {
      const r = routed.get(edge.id);
      assert.ok(r && r.svgPath.startsWith('M '), `${mode}:${edge.id} must produce valid SVG path`);

      // Verify ZERO interior segments cross underneath ANY obstacle node (neither intermediate nor self!)
      const interiorPts = r.points.length > 2 ? r.points.slice(1, -1) : r.points;
      for (const obs of obstacles) {
        if (r.points.length > 2) {
          assert.equal(
            polylineHitsObstacle(interiorPts, obs, 0),
            false,
            `${mode} wire '${edge.id}' must NOT route underneath node '${obs.id}' (pts=${JSON.stringify(r.points)})`
          );
        } else if (obs.id !== edge.fromNode && obs.id !== edge.toNode) {
          assert.equal(
            polylineHitsObstacle(r.points, obs, 0),
            false,
            `${mode} direct wire '${edge.id}' must NOT cross intermediate node '${obs.id}'`
          );
        }
      }

      // Verify labelPoint sits cleanly ON the routed path and NOT inside any node card
      const distToWire = distanceToPolyline(r.labelPoint.x, r.labelPoint.y, r.points);
      assert.ok(
        distToWire.distance <= 14,
        `${mode} label for '${edge.id}' should sit near routed wire (got dist=${distToWire.distance})`
      );
      for (const obs of obstacles) {
        const inside =
          r.labelPoint.x > obs.x &&
          r.labelPoint.x < obs.x + obs.width &&
          r.labelPoint.y > obs.y &&
          r.labelPoint.y < obs.y + obs.height;
        assert.equal(inside, false, `${mode} label for '${edge.id}' must not sit inside node '${obs.id}'`);
      }
    }
  }

  // Verify orthogonal crossing bridge hops emit SVG arc command `A 5 5`
  const crossObs = [
    { id: 'a', x: 0, y: 100, width: 100, height: 80 },
    { id: 'b', x: 400, y: 100, width: 100, height: 80 },
    { id: 'c', x: 180, y: 0, width: 100, height: 60 },
    { id: 'd', x: 220, y: 260, width: 100, height: 60 }
  ];
  const crossEdges = [
    { id: 'horiz', fromNode: 'a', toNode: 'b', x1: 100, y1: 140, x2: 400, y2: 140 },
    { id: 'vert', fromNode: 'c', toNode: 'd', x1: 280, y1: 30, x2: 220, y2: 290 }
  ];
  const crossRouted = routeGraphEdges(crossEdges, crossObs, { mode: 'orthogonal', enableCrossingHops: true });
  const horizR = crossRouted.get('horiz');
  assert.ok(horizR.crossings >= 1, 'Crossing horizontal segment should detect vertical intersection');
  assert.ok(horizR.svgPath.includes('A 5 5'), `Expected SVG crossing hop arc in '${horizR.svgPath}'`);

  // Verify all 9 built-in presets route cleanly with 0 errors in < 50ms each
  for (const preset of PRESET_LIST) {
    const g = structuredClone(preset);
    applyLayoutMode(g.nodes, g.edges, 'layered');
    const obs = g.nodes
      .filter((n) => n.kind !== 'group' && n.kind !== 'reroute')
      .map((n) => ({ id: n.id, x: n.x, y: n.y, width: NODE_CARD_WIDTH, height: NODE_CARD_HEIGHT }));
    const edgeInputs = g.edges
      .map((e) => {
        const fn = g.nodes.find((n) => n.id === e.fromNode);
        const tn = g.nodes.find((n) => n.id === e.toNode);
        if (!fn || !tn) return null;
        return {
          id: e.id,
          fromNode: fn.id,
          toNode: tn.id,
          x1: fn.x + (fn.kind === 'reroute' ? 28 : NODE_CARD_WIDTH),
          y1: fn.y + (fn.kind === 'reroute' ? 16 : 72),
          x2: tn.x + (tn.kind === 'reroute' ? 4 : 0),
          y2: tn.y + (tn.kind === 'reroute' ? 16 : 72)
        };
      })
      .filter(Boolean);

    const t0 = performance.now();
    const res = routeGraphEdges(edgeInputs, obs, { mode: 'orthogonal' });
    const dt = performance.now() - t0;
    assert.equal(res.size, edgeInputs.length, `All edges routed for ${preset.title}`);
    assert.ok(dt < 120, `Routing ${preset.title} should stay fast (${dt.toFixed(1)}ms)`);
  }
});

test('Lean 4 def app-interop, expanded ExprEngine, visual tactic graph round-trip, FSM/Validator & ControlTemplates', () => {
  // 1. Expanded ExprEngine operators & stdlib functions
  const env = {
    x: 6,
    y: 9,
    msg: '  LeanUI Studio  ',
    scores: [
      { name: 'a', v: 10 },
      { name: 'b', v: 20 },
      { name: 'c', v: 30 }
    ]
  };
  const schemas = { scores: { itemName: 'Row', fields: { name: 'String', v: 'Nat' } } };
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('2 ** 5'), env, schemas), 32);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('false => false'), env, schemas), true);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('true => false'), env, schemas), false);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('gcd(18, 24)'), env, schemas), 6);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('isEven(x) && isOdd(y)'), env, schemas), true);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('between(x, 1, 10)'), env, schemas), true);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('toUpper(trim(msg))'), env, schemas), 'LEANUI STUDIO');
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('contains(msg, "LeanUI")'), env, schemas), true);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('scores.avg(v)'), env, schemas), 20);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('scores.minOf(v)'), env, schemas), 10);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('scores.maxOf(v)'), env, schemas), 30);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('scores.any(v >= 25)'), env, schemas), true);
  assert.equal(ExprEngine.evaluate(ExprEngine.parse('scores.all(v >= 10)'), env, schemas), true);

  // 2. Lean 4 pure `lean_def` functions execute directly inside App Expressions & Actions
  const wb = structuredClone(PRESETS.lean_workbench);
  const customFuncs = getLeanDefFunctions(wb.nodes);
  assert.ok(customFuncs.tierLimit && customFuncs.safeConsume);
  const initState = computeInitialStateMap(wb);
  const env0 = evaluateFullEnv(wb, initState);
  assert.equal(env0.activeCap, 50); // tier = 1 -> tierLimit(1) = 50
  assert.equal(env0.remaining, 50);
  const consumeAct = wb.nodes.find((n) => n.id === 'act_consume');
  const nextState = applyActionToState(wb, consumeAct, initState);
  assert.equal(nextState.used, 10);
  const env1 = evaluateFullEnv(wb, nextState);
  assert.equal(env1.remaining, 40);

  // 3. Bidirectional Visual Tactic Proof Builder round-trip
  const tacticText = 'intro x\nsimp only [safeConsume]\nsplit <;> omega';
  const tGraph = tacticsToLogicGraph(tacticText);
  assert.ok(tGraph.nodes.length >= 3);
  assert.ok(tGraph.nodes.some((n) => n.kind.startsWith('tactic_')));
  const rebuilt = logicGraphToTactics(tGraph);
  assert.ok(rebuilt.includes('intro x'));
  assert.ok(rebuilt.includes('simp'));
  assert.ok(rebuilt.includes('omega'));

  // 4. StateMachineNode + ValidatorNode runtime evaluation
  const fsmGraph = {
    title: 'FsmTest',
    nodes: [
      { id: 'st_ok', category: 'viewmodel', kind: 'state', name: 'approved', leanType: 'Bool', initValue: 'true', x: 0, y: 0 },
      {
        id: 'fsm_order',
        category: 'viewmodel',
        kind: 'state_machine',
        name: 'orderFsm',
        states: ['draft', 'submitted', 'shipped'],
        initialState: 'draft',
        terminalStates: ['shipped'],
        transitions: [
          { from: 'draft', event: 'submit', to: 'submitted', guardExpr: 'approved' },
          { from: 'submitted', event: 'ship', to: 'shipped' }
        ],
        x: 200,
        y: 0
      },
      {
        id: 'val_check',
        category: 'viewmodel',
        kind: 'validator',
        name: 'orderValidator',
        rules: [
          { id: 'r1', label: 'Must be approved', expr: 'approved', errorMessage: 'Approval required' }
        ],
        x: 400,
        y: 0
      }
    ],
    edges: []
  };
  let fsmState = computeInitialStateMap(fsmGraph);
  assert.equal(evaluateFullEnv(fsmGraph, fsmState).orderValidator, true);
  fsmState = advanceStateMachine(fsmGraph, 'fsm_order', fsmState, 'submit');
  assert.equal(fsmState.orderFsm, 'submitted');
  fsmState = advanceStateMachine(fsmGraph, 'fsm_order', fsmState, 'ship');
  assert.equal(fsmState.orderFsm, 'shipped');
  assert.equal(fsmState.orderFsm_done, true);

  // 5. Resource Dictionary tokens (Light/Dark + i18n) & ControlTemplate interpolation
  const tk = structuredClone(PRESETS.templated_kit);
  const bundle = tk.nodes.find((n) => n.id === 'res_tokens');
  const metricTpl = tk.nodes.find((n) => n.id === 'tpl_metric');
  assert.equal(resolveResourceToken(bundle, 'surfaceBg', { darkMode: false }), '#f8fafc');
  assert.equal(resolveResourceToken(bundle, 'surfaceBg', { darkMode: true }), '#161b26');
  assert.equal(resolveResourceToken(bundle, 'brandTitle', { locale: 'de' }), 'Vorlagen-Baukasten');
  assert.deepEqual(extractTemplatePropRefs(metricTpl).sort(), ['accent', 'badge', 'subtitle', 'title']);
  assert.ok(extractTemplateResourceKeys(metricTpl).includes('brandAccent'));
  const resolvedTitle = interpolateTemplateString('{tpl:title}', {
    template: metricTpl,
    propValues: { title: '{res:brandTitle}' },
    resourceBundle: bundle,
    locale: 'de',
    darkMode: true
  });
  assert.equal(resolvedTitle, 'Vorlagen-Baukasten');

  // 6. Custom Component Template capture from canvas selection + re-instantiation round-trip
  const captured = createTemplateFromSelection({
    name: 'Captured Metric Kit',
    category: 'Design & Templates',
    description: 'Captured Resource + ControlTemplate pair',
    nodes: tk.nodes,
    edges: tk.edges,
    selectedNodeIds: new Set(['res_tokens', 'tpl_metric'])
  });
  assert.equal(captured.nodes.length, 2);
  assert.equal(captured.edges.length, 1);
  assert.equal(Math.min(...captured.nodes.map((n) => n.x)), 0);
  assert.equal(Math.min(...captured.nodes.map((n) => n.y)), 0);
  const instantiated = instantiateTemplate(captured, 500, 300, tk.nodes);
  assert.equal(instantiated.nodes.length, 2);
  assert.equal(instantiated.edges.length, 1);
  assert.ok(instantiated.nodes.every((n) => !tk.nodes.some((orig) => orig.id === n.id)));

  // 7. Node-Based ControlTemplateGraph bidirectional compiler & Y-order reordering
  const ctGraph = controlTemplateToGraph(metricTpl, bundle);
  assert.ok(ctGraph.nodes.some((n) => n.kind === 'tpl_root'));
  assert.equal(ctGraph.nodes.filter((n) => n.kind === 'tpl_prop').length, 4);
  assert.equal(ctGraph.nodes.filter((n) => n.kind === 'tpl_part').length, 4);
  assert.equal(ctGraph.nodes.filter((n) => n.kind === 'tpl_trigger').length, 2);
  assert.ok(ctGraph.edges.some((e) => e.toPort === 'text'), 'Prop wired into Visual Part text port');
  assert.ok(ctGraph.edges.some((e) => e.toPort === 'parts'), 'Visual Parts wired into Template Root');

  // Reorder parts vertically by dragging second part above first part
  const partNodes = ctGraph.nodes.filter((n) => n.kind === 'tpl_part').sort((a, b) => a.y - b.y);
  const origFirstKind = partNodes[0].partKind;
  const origSecondKind = partNodes[1].partKind;
  const tmpY = partNodes[0].y;
  partNodes[0].y = partNodes[1].y;
  partNodes[1].y = tmpY;

  const recompiled = graphToControlTemplate(ctGraph);
  assert.equal(recompiled.props.length, 4);
  assert.equal(recompiled.parts.length, 4);
  assert.equal(recompiled.stateTriggers.length, 2);
  assert.equal(recompiled.parts[0].kind, origSecondKind);
  assert.equal(recompiled.parts[1].kind, origFirstKind);
  assert.equal(recompiled.parts[0].text, '{tpl:badge}');

  autoLayoutControlTemplateGraph(ctGraph);
  assert.ok(ctGraph.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));
});

test('Unified ControlTemplate SpecGraph compiler supports full main-canvas parity (reroutes, portals, Y-order, 5 auto-layouts)', () => {
  const tk = structuredClone(PRESETS.templated_kit);
  const bundle = tk.nodes.find((n) => n.id === 'res_tokens');
  const metricTpl = tk.nodes.find((n) => n.id === 'tpl_metric');
  const tplSpec = controlTemplateToSpecGraph(metricTpl, bundle);

  assert.ok(tplSpec.nodes.every((n) => n.category === 'template'));
  assert.equal(tplSpec.nodes.filter((n) => n.kind === 'tpl_root').length, 1);
  assert.equal(tplSpec.nodes.filter((n) => n.kind === 'tpl_prop').length, 4);
  assert.equal(tplSpec.nodes.filter((n) => n.kind === 'tpl_part').length, 4);
  assert.equal(tplSpec.nodes.filter((n) => n.kind === 'tpl_trigger').length, 2);

  // 1. Splice a main-canvas reroute waypoint onto a prop -> part.text wire
  const textEdge = tplSpec.edges.find((e) => e.toPort === 'text');
  assert.ok(textEdge, 'Expected a wired text binding edge');
  const targetPartId = textEdge.toNode;
  const origSrcProp = tplSpec.nodes.find((n) => n.id === textEdge.fromNode);
  const rer = spliceRerouteOnEdge(tplSpec, textEdge.id, 240, 120);
  assert.ok(rer && rer.kind === 'reroute');

  // 2. Split a resource -> part.bg (or fg) wire into wireless portals (portal_out -> portal_in)
  const brushEdge = tplSpec.edges.find((e) => e.toPort === 'bg' || e.toPort === 'fg');
  assert.ok(brushEdge, 'Expected a wired brush binding edge');
  const brushTargetId = brushEdge.toNode;
  const brushPort = brushEdge.toPort;
  const origResNode = tplSpec.nodes.find((n) => n.id === brushEdge.fromNode);
  const portals = splitEdgeWithPortals(tplSpec, brushEdge.id, 260, 220);
  assert.ok(portals && portals.sendNode.kind === 'portal_out' && portals.recvNode.kind === 'portal_in');

  // 3. Reorder first two tpl_part nodes vertically
  const partsByY = tplSpec.nodes.filter((n) => n.kind === 'tpl_part').sort((a, b) => a.y - b.y);
  const firstKind = partsByY[0].partKind;
  const secondKind = partsByY[1].partKind;
  [partsByY[0].y, partsByY[1].y] = [partsByY[1].y, partsByY[0].y];

  // Clear inline fallbacks on the rerouted & portal-split parts to prove resolution traverses reroute & portals!
  const targetPartNode = tplSpec.nodes.find((n) => n.id === targetPartId);
  targetPartNode.text = '';
  const brushPartNode = tplSpec.nodes.find((n) => n.id === brushTargetId);
  brushPartNode[brushPort] = '';

  const compiled = specGraphToControlTemplate(tplSpec, metricTpl);
  assert.equal(compiled.props.length, 4);
  assert.equal(compiled.parts.length, 4);
  assert.equal(compiled.stateTriggers.length, 2);
  assert.equal(compiled.parts[0].kind, secondKind);
  assert.equal(compiled.parts[1].kind, firstKind);

  const recompiledTextPart = compiled.parts.find((p) => p.id === targetPartId);
  assert.equal(recompiledTextPart?.text, `{tpl:${origSrcProp.propName}}`, 'Rerouted binding must resolve through reroute node');
  const recompiledBrushPart = compiled.parts.find((p) => p.id === brushTargetId);
  assert.equal(recompiledBrushPart?.[brushPort], `{res:${origResNode.resourceKey}}`, 'Wireless portal binding must resolve through portal_out/portal_in');

  // 4. All 5 main Studio Auto-Layouts work cleanly on a ControlTemplate SpecGraph
  for (const mode of ['layered', 'hierarchical', 'grouped', 'tree', 'grid']) {
    const copy = structuredClone(tplSpec);
    applyLayoutMode(copy.nodes, copy.edges, mode);
    assert.ok(copy.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)), `Layout '${mode}' failed on ControlTemplate SpecGraph`);
  }

  // 5. Configurable Root Containers (border/stack/row/grid/scroll/card/panel/button) + wired tpl_root brushes
  const rootNode = tplSpec.nodes.find((n) => n.kind === 'tpl_root');
  rootNode.rootContainer = 'grid';
  rootNode.rootColumns = 3;
  rootNode.rootGapPx = 10;
  rootNode.rootAlign = 'center';
  const resNode = tplSpec.nodes.find((n) => n.kind === 'tpl_resource');
  tplSpec.edges.push({ id: 'e_root_bg', fromNode: resNode.id, fromPort: 'val', toNode: rootNode.id, toPort: 'bg' });
  const compiledGrid = specGraphToControlTemplate(tplSpec, metricTpl);
  assert.equal(compiledGrid.rootContainer, 'grid');
  assert.equal(compiledGrid.rootColumns, 3);
  assert.equal(compiledGrid.rootGapPx, 10);
  assert.equal(compiledGrid.rootAlign, 'center');
  assert.equal(compiledGrid.rootBg, `{res:${resNode.resourceKey}}`);

  const gridLayout = resolveControlTemplateRootLayout(compiledGrid);
  assert.equal(gridLayout.htmlTag, 'div');
  assert.equal(gridLayout.inlineStyles.display, 'grid');
  assert.equal(gridLayout.inlineStyles.gridTemplateColumns, 'repeat(3, minmax(0, 1fr))');

  const btnLayout = resolveControlTemplateRootLayout({ rootContainer: 'button', rootGapPx: 4 });
  assert.equal(btnLayout.htmlTag, 'button');
  assert.equal(btnLayout.container, 'button');

  const scrollLayout = resolveControlTemplateRootLayout({ rootContainer: 'scroll', rootMaxHeightPx: 180 });
  assert.equal(scrollLayout.inlineStyles.maxHeight, '180px');
  assert.equal(scrollLayout.inlineStyles.overflowY, 'auto');

  const rowLayout = resolveControlTemplateRootLayout({ rootContainer: 'row' });
  assert.equal(rowLayout.inlineStyles.flexDirection, 'row');
});

test('Verified Control Templates and Custom Logic showcase presets evaluate cleanly', () => {
  // 1. Verified Control Templates preset exercises card, grid, and button root containers
  const vt = structuredClone(PRESETS.verified_templates);
  const tpls = vt.nodes.filter((n) => n.kind === 'control_template');
  assert.deepEqual(
    tpls.map((t) => t.rootContainer).sort(),
    ['button', 'card', 'grid']
  );
  let vtState = computeInitialStateMap(vt);
  assert.equal(vtState.health, 70);
  const boostAct = vt.nodes.find((n) => n.id === 'act_boost');
  vtState = applyActionToState(vt, boostAct, vtState);
  assert.equal(vtState.health, 80);
  assert.equal(vtState.checks, 4);

  // 2. Custom Logic preset bridges Lean 4 defs (discountPct, applyDiscount), multi-rule Validator & FSM
  const cl = structuredClone(PRESETS.custom_logic);
  let clState = computeInitialStateMap(cl);
  let env = evaluateFullEnv(cl, clState);
  assert.equal(env.grossTotal, 75);
  assert.equal(env.appliedPct, 0);
  assert.equal(env.netTotal, 75);
  assert.equal(env.orderValidator, true);

  // Enable VIP -> 20% discount via custom lean_def
  clState.vip = true;
  env = evaluateFullEnv(cl, clState);
  assert.equal(env.appliedPct, 20);
  assert.equal(env.netTotal, 60);
  assert.equal(env.discountActive, true);

  // Advance OrderWorkflow FSM
  clState = advanceStateMachine(cl, 'fsm_order', clState, 'next');
  assert.equal(clState.orderFsm, 'reviewed');

  // 3. ControlTemplates support ANY of the 36 main-scene ViewNodes in nested parent -> child configurations
  const nestedTpl = {
    id: 'tpl_nested',
    category: 'design',
    kind: 'control_template',
    name: 'CompositeCard',
    templateName: 'CompositeCard',
    targetKind: 'card',
    rootContainer: 'card',
    props: [{ name: 'heading', propType: 'String', defaultValue: 'Telemetry' }],
    parts: [],
    templateSpecGraph: {
      title: 'CompositeCard',
      nodes: [
        { id: 'p_h', category: 'template', kind: 'tpl_prop', name: 'heading', propName: 'heading', propType: 'String', defaultValue: 'Telemetry', x: 0, y: 0 },
        { id: 'r_root', category: 'template', kind: 'tpl_root', name: 'CompositeCard', templateName: 'CompositeCard', targetKind: 'card', rootContainer: 'card', x: 260, y: 0 },
        { id: 'v_grid', category: 'view', kind: 'grid', name: 'InnerGrid', columns: 2, minColWidthPx: 140, gapPx: 8, x: 520, y: 0 },
        { id: 'v_stat', category: 'view', kind: 'stat', name: 'Metric', label: '{tpl:heading}', staticValue: '99', unit: '%', trend: 'up', x: 780, y: 0 },
        { id: 'v_slot', category: 'template', kind: 'tpl_part', name: 'Slot', partKind: 'content_presenter', x: 780, y: 140 }
      ],
      edges: [
        { id: 'ne1', fromNode: 'r_root', fromPort: 'children', toNode: 'v_grid', toPort: 'parent' },
        { id: 'ne2', fromNode: 'v_grid', fromPort: 'children', toNode: 'v_stat', toPort: 'parent' },
        { id: 'ne3', fromNode: 'v_grid', fromPort: 'children', toNode: 'v_slot', toPort: 'parent' },
        { id: 'ne4', fromNode: 'p_h', fromPort: 'val', toNode: 'v_stat', toPort: 'value' }
      ]
    },
    x: 0,
    y: 0
  };
  assert.equal(getControlTemplateVisualCount(nestedTpl), 2);
  assert.equal(getTemplateRootViewChildren(nestedTpl.templateSpecGraph).length, 1);
  assert.equal(getTemplateChildren(nestedTpl.templateSpecGraph, 'v_grid').length, 2);
  assert.deepEqual(extractTemplatePropRefs(nestedTpl), ['heading']);
  const pPorts = getNodePorts(nestedTpl.templateSpecGraph.nodes[0]);
  const statPorts = getNodePorts(nestedTpl.templateSpecGraph.nodes[3]);
  assert.equal(isPortCompatible(pPorts.outputs[0], statPorts.inputs.find((p) => p.id === 'value')), true);

  // 4. Phase 1: Two-way template prop mode + custom named events round-trip & dynamic TemplatedControl event ports
  const interactiveTpl = {
    id: 'tpl_interactive',
    category: 'design',
    kind: 'control_template',
    name: 'ConfirmDialog',
    templateName: 'ConfirmDialog',
    targetKind: 'card',
    rootContainer: 'card',
    props: [{ name: 'note', propType: 'String', defaultValue: 'Draft', mode: 'twoWay' }],
    events: ['onConfirm', 'onDismiss'],
    parts: [
      { id: 'pt_ok', kind: 'button', text: 'Confirm', eventName: 'onConfirm' },
      { id: 'pt_cancel', kind: 'button', text: 'Cancel', eventName: 'onDismiss' }
    ],
    x: 0,
    y: 0
  };
  const sg = controlTemplateToSpecGraph(interactiveTpl);
  const compiled = specGraphToControlTemplate(sg);
  assert.equal(compiled.props[0].mode, 'twoWay');
  assert.deepEqual(compiled.events, ['onConfirm', 'onDismiss']);
  assert.equal(compiled.parts[0].eventName, 'onConfirm');
  assert.equal(compiled.parts[1].eventName, 'onDismiss');

  const tcInstance = {
    id: 'tc_confirm',
    category: 'view',
    kind: 'templated_control',
    name: 'ConfirmBox',
    templateName: 'ConfirmDialog',
    propValues: { note: '{draftNote}' },
    templateEvents: compiled.events,
    x: 0,
    y: 0
  };
  const tcPorts = getNodePorts(tcInstance);
  const outIds = tcPorts.outputs.map((p) => p.id);
  assert.ok(outIds.includes('onClick') && outIds.includes('onConfirm') && outIds.includes('onDismiss'));
});

test('Phase 2: Style inheritance, semantic token aliases, ICU pluralization & filter/map/match in ExprEngine + LogicGraph', () => {
  // 1. Style inheritance resolution
  const baseSt = { id: 's1', category: 'design', kind: 'style', name: 'Base', tokenName: 'Base', bgHex: '#0f172a', fgHex: '#f8fafc', accentHex: '#3b82f6', borderHex: '#334155', radiusPx: 10, paddingPx: 12, fontSizePx: 14, minContrastX10: 45, x: 0, y: 0 };
  const childSt = { id: 's2', category: 'design', kind: 'style', name: 'Child', tokenName: 'Child', extendsToken: 'Base', bgHex: '', fgHex: '', accentHex: '#10b981', borderHex: '', radiusPx: 16, paddingPx: 12, fontSizePx: 14, minContrastX10: 45, x: 0, y: 0 };
  const resStyle = resolveEffectiveStyleNode(childSt, [baseSt, childSt]);
  assert.equal(resStyle.hasCycle, false);
  assert.equal(resStyle.effective.bgHex, '#0f172a');
  assert.equal(resStyle.effective.accentHex, '#10b981');
  assert.equal(resStyle.effective.radiusPx, 16);

  // 2. Semantic {res:alias} chain & ICU pluralization
  const bundle = {
    id: 'rb',
    category: 'design',
    kind: 'resource',
    name: 'Tokens',
    locales: ['en'],
    entries: [{ key: 'cart', kind: 'string', values: { en: '{count, plural, =0 {Empty} one {# item} other {# items}} for {user}' } }],
    tokens: [
      { key: 'blue', kind: 'color', value: '#2563eb' },
      { key: 'primary', kind: 'color', value: '{res:blue}' }
    ],
    x: 0,
    y: 0
  };
  assert.equal(resolveResourceToken(bundle, 'primary'), '#2563eb');
  assert.equal(formatIcuMessage(bundle.entries[0].values.en, { count: 0, user: 'Ada' }), 'Empty for Ada');
  assert.equal(formatIcuMessage(bundle.entries[0].values.en, { count: 1, user: 'Ada' }), '1 item for Ada');
  assert.equal(formatIcuMessage(bundle.entries[0].values.en, { count: 5, user: 'Ada' }), '5 items for Ada');
  assert.deepEqual(extractIcuPlaceholders(bundle.entries[0].values.en), ['count', 'user']);

  // 3. Collection .filter(), .map() & pattern match() in ExprEngine + Lean 4 transpiler + LogicGraph round-trip
  const rows = [
    { title: 'A', done: true },
    { title: 'B', done: false },
    { title: 'C', done: true }
  ];
  const schemas = { items: { itemName: 'Item', schema: [{ name: 'title', type: 'String' }, { name: 'done', type: 'Bool' }] } };
  const syms = { items: 'List', status: 'String' };

  const filterAst = ExprEngine.parse('items.filter(done)');
  assert.equal(ExprEngine.inferType(filterAst, syms, [], schemas), 'List');
  assert.equal(ExprEngine.evaluate(filterAst, { items: rows }, schemas).length, 2);
  assert.equal(
    ExprEngine.toLean(filterAst, { stateNames: new Set(), computedNames: new Set(), collectionNames: new Set(['items']), collectionSchemas: schemas, symbolTypes: syms }),
    '(List.filter (fun item => item.done) s.items)'
  );

  const mapAst = ExprEngine.parse('items.map(title)');
  assert.deepEqual(ExprEngine.evaluate(mapAst, { items: rows }, schemas), ['A', 'B', 'C']);

  const matchExprStr = 'match(status, "draft", 0, "done", 2, 1)';
  const matchAst = ExprEngine.parse(matchExprStr);
  assert.equal(ExprEngine.inferType(matchAst, syms, [], schemas), 'Nat');
  assert.equal(ExprEngine.evaluate(matchAst, { status: 'done' }, schemas), 2);
  assert.equal(ExprEngine.evaluate(matchAst, { status: 'other' }, schemas), 1);
  assert.ok(
    ExprEngine.toLean(matchAst, { stateNames: new Set(['status']), computedNames: new Set(), collectionNames: new Set(), collectionSchemas: {}, symbolTypes: syms }).includes('match s.status with | "draft" => 0 | "done" => 2 | _ => 1')
  );
  const lg = exprToLogicGraph(matchExprStr, 'expr');
  assert.equal(logicGraphToExpr(lg, 'expr'), matchExprStr);
});

test('Phase 3: diffSpecGraphs detects added, modified, removed nodes, edges & proof regressions while ignoring layout coords', () => {
  const base = structuredClone(PRESETS.counter);
  const head = structuredClone(PRESETS.counter);
  // Pure x/y move produces NO semantic diff
  head.nodes[0].x += 120;
  head.nodes[0].y -= 60;
  assert.equal(diffSpecGraphs(base, head).hasChanges, false);

  // Modify invariant, add a new node, remove an edge
  const inv = head.nodes.find((n) => n.kind === 'invariant');
  inv.expr = 'count <= maxLimit && count >= 0';
  head.nodes.push(createDefaultNode('text', 99, 500, 400));
  head.edges.pop();

  const d = diffSpecGraphs(base, head);
  assert.equal(d.hasChanges, true);
  assert.equal(d.addedNodes.length, 1);
  assert.equal(d.modifiedNodes.length, 1);
  assert.equal(d.removedEdges.length, 1);
  assert.equal(d.proofChanges.length, 1);
  assert.equal(d.proofChanges[0].status, 'modified');
  assert.equal(d.statusByNodeId[inv.id], 'modified');
});

test('Solution templates (30), Project templates (17), Item templates (49), blank solution, nested folders & lossless save/load round-trip', () => {
  assert.equal(SOLUTION_TEMPLATES.length, 30);
  assert.equal(PROJECT_TEMPLATES.length, 17);
  assert.equal(MODULE_TEMPLATES.length, 49);

  // 1. Create a solution from every Solution Template
  for (const tpl of SOLUTION_TEMPLATES) {
    const sln = createSolutionFromTemplate(tpl.id, `Test_${tpl.id}`, 'Automated check');
    if (tpl.id === 'blank_empty') {
      assert.equal(sln.projects.length, 0, 'blank_empty must start with 0 projects');
      assert.equal(getAllModules(sln).length, 0, 'blank_empty must start with 0 modules');
    } else {
      assert.ok(sln.projects.length >= 1, `Solution template ${tpl.id} must create >= 1 project`);
      assert.ok(getAllModules(sln).length >= 1, `Solution template ${tpl.id} must create >= 1 module`);
    }
    assert.equal(sln.schemaVersion, 2);
  }

  // 1b. Blank project & granular scaffold options (includeStarterModules: false + extraFolders)
  const emptySln = createSolutionFromTemplate('blank_empty', 'GranularBlankSuite');
  const blankProj = createProjectFromTemplate(emptySln, 'blank_project', 'EmptyShell', {
    namespace: 'EmptyNs',
    extraFolders: ['Views/Custom', 'Proofs/Specs']
  });
  assert.equal(blankProj.modules.length, 0);
  assert.ok(getProjectFolders(blankProj).includes('Views/Custom'));
  assert.ok(getProjectFolders(blankProj).includes('Proofs/Specs'));
  const scaffoldOnly = createProjectFromTemplate(emptySln, 'app_ui', 'ScaffoldOnly', {
    includeStarterModules: false,
    extraFolders: ['Views/Admin']
  });
  assert.equal(scaffoldOnly.modules.length, 0);
  assert.ok(getProjectFolders(scaffoldOnly).includes('Views/Admin'));

  // 2. Test nested folders, explicit empty folders, CRUD, and tree flattening
  const sln = createSolutionFromTemplate('blank', 'AcmeSuite');
  const appProj = sln.projects[0];
  assert.ok(createFolderInProject(sln, appProj.id, 'Views/Admin/Billing'));
  assert.ok(createFolderInProject(sln, appProj.id, 'Proofs/EmptyDrafts'));

  const folders = getProjectFolders(appProj);
  assert.ok(folders.includes('Views/Admin'));
  assert.ok(folders.includes('Views/Admin/Billing'));
  assert.ok(folders.includes('Proofs/EmptyDrafts'));

  // Add all 6 project templates and all 14 module templates
  const proofProj = createProjectFromTemplate(sln, 'proofs_lib', 'CoreProofs');
  assert.ok(proofProj.modules.length >= 2);
  const tplMod = createModuleFromTemplate(sln, appProj.id, 'interactive_button_template', 'PrimaryBtnTpl', 'Views/Admin/Billing');
  assert.equal(tplMod.kind, 'control_template');
  assert.equal(tplMod.folder, 'Views/Admin/Billing');

  // Nested folder tree depths: Project(0) -> Views(1) -> Admin(2) -> Billing(3) -> PrimaryBtnTpl(4)
  const expanded = new Set([
    appProj.id,
    `${appProj.id}::folder::Views`,
    `${appProj.id}::folder::Views/Admin`,
    `${appProj.id}::folder::Views/Admin/Billing`,
    `${appProj.id}::folder::Proofs`
  ]);
  const rows = flattenSolutionTree(sln, expanded);
  const billingRow = rows.find((r) => r.rowType === 'folder' && r.folderPath === 'Views/Admin/Billing');
  const modRow = rows.find((r) => r.rowType === 'module' && r.moduleId === tplMod.id);
  const emptyRow = rows.find((r) => r.rowType === 'folder' && r.folderPath === 'Proofs/EmptyDrafts');
  assert.equal(billingRow?.depth, 3);
  assert.equal(modRow?.depth, 4);
  assert.ok(emptyRow, 'Explicit empty folders must appear in the Solution Explorer tree');
  assert.equal(emptyRow.count, 0);

  // Rename folder updates nested module paths
  renameFolderInProject(sln, appProj.id, 'Views/Admin', 'Views/Enterprise');
  assert.equal(tplMod.folder, 'Views/Enterprise/Billing');

  // Rename, duplicate, and move module across projects
  renameSolution(sln, 'AcmeVerifiedSuite');
  renameProject(sln, proofProj.id, 'VerificationCore', 'VerifyCore');
  renameModuleInSolution(sln, tplMod.id, 'VerifiedCtaButton');
  assert.equal(tplMod.graph.title, 'VerifiedCtaButton');

  const dup = duplicateModuleInSolution(sln, tplMod.id);
  assert.ok(dup && dup.name === 'VerifiedCtaButtonCopy');
  assert.equal(moveModuleToFolder(sln, dup.id, proofProj.id, 'Controls/Custom'), true);
  assert.equal(dup.projectId, proofProj.id);
  assert.equal(dup.folder, 'Controls/Custom');

  // Delete folder moves child modules safely to parent
  const delF = deleteFolderInProject(sln, appProj.id, 'Views/Enterprise/Billing');
  assert.equal(delF.deleted, true);
  assert.equal(delF.movedModules, 1);
  assert.equal(tplMod.folder, 'Views/Enterprise');

  // Lossless serialize & parse/normalize round-trip
  const json = serializeSolution(sln);
  const restored = parseAndNormalizeSolution(json);
  assert.equal(restored.name, 'AcmeVerifiedSuite');
  assert.equal(restored.projects.length, sln.projects.length);
  assert.equal(getAllModules(restored).length, getAllModules(sln).length);
  assert.ok(getProjectFolders(restored.projects[0]).includes('Proofs/EmptyDrafts'));

  // Delete project cleans up cleanly
  assert.equal(deleteProjectFromSolution(restored, proofProj.id), true);
  assert.equal(restored.projects.length, 1);
});

test('App Flow Architecture Engine: macro ports, 3 layouts, 1.2k clusters, reachability, neighborhood focus & live cross-module simulation', () => {
  const sln = createDefaultSolution();

  // 1. Port extraction & smart macro link classification
  const counterMod = sln.projects[0].modules.find((m) => m.id === 'mod_counter');
  const cartMod = sln.projects.find((p) => p.id === 'proj_commerce').modules.find((m) => m.id === 'mod_cart');
  const cSummary = extractModuleArchSummary(counterMod);
  const cartSummary = extractModuleArchSummary(cartMod);
  assert.ok(cSummary.actionNames.includes('Increment'));
  assert.ok(cSummary.stateNames.includes('count'));
  assert.ok(cartSummary.inputs.some((p) => p.id === 'route_in'));

  const outActPort = cSummary.outputs.find((p) => p.id === 'action_out:Increment');
  const inRoutePort = cartSummary.inputs.find((p) => p.id === 'route_in');
  const classified = classifyMacroConnection(counterMod, outActPort, cartMod, inRoutePort);
  assert.equal(classified.kind, 'navigate');
  assert.equal(classified.transition, 'slide');

  // 2. All 3 macro layout algorithms produce finite coordinates & frames
  for (const mode of ['layered', 'swimlanes', 'clusters']) {
    const lay = computeArchitectureLayout(sln, mode);
    assert.equal(Object.keys(lay.positions).length, getAllModules(sln).length);
    if (mode !== 'layered') {
      assert.ok(lay.frames.length >= 2, `Mode '${mode}' should generate architectural frames`);
    }
  }

  // 3. 1,200-module solution collapses into 12 Bird's-Eye Project Cluster super-nodes rapidly
  const big = generateLargeScaleSolution(1200);
  const { clusters, edges } = computeProjectClusterGraph(big);
  assert.equal(clusters.length, 12);
  assert.ok(edges.length >= 11);

  // 4. Neighborhood focus (1-hop & 2-hop)
  const n1 = computeNeighborhood(sln, 'mod_counter', 1);
  assert.ok(n1.moduleIds.has('mod_cart'));
  const n2 = computeNeighborhood(sln, 'mod_counter', 2);
  assert.ok(n2.moduleIds.has('mod_form'), '2-hop neighborhood should reach mod_form via mod_cart');

  // 5. Formal reachability analysis + broken port detection
  const analysis = analyzeSolutionArchitecture(sln);
  assert.equal(analysis.entryModuleId, 'mod_counter');
  assert.ok(analysis.reachableModuleIds.includes('mod_cart'));
  assert.ok(analysis.reachableModuleIds.includes('mod_form'));
  assert.equal(analysis.brokenPortLinks.length, 0);

  // 6. Live cross-module workflow simulation with guard expression
  const guardedSln = createSolutionFromTemplate('mvvm_app', 'SimGuardApp');
  const dash = getAllModules(guardedSln).find((x) => x.module.name === 'OverviewDashboard').module;
  const form = getAllModules(guardedSln).find((x) => x.module.name === 'SettingsForm').module;
  guardedSln.workflows[0].guardExpr = 'cpuLoad >= 40';
  guardedSln.workflows[0].transition = 'fade';
  guardedSln.entryModuleId = dash.id;
  guardedSln.appFlowLayout = { mode: 'swimlanes', positions: { [dash.id]: { x: 120, y: 240 } } };

  const rtMap = new Map();
  // Initial cpuLoad is 35; AddLoad increments to 45 (>= 40) so guarded navigate fires!
  const step = simulateSolutionWorkflowStep(guardedSln, rtMap, dash.id, 'AddLoad');
  assert.equal(rtMap.get(dash.id).cpuLoad, 45);
  assert.equal(step.navigatedToModuleId, form.id);
  assert.equal(step.activeTransition, 'fade');
  assert.ok(step.firedLinkIds.length >= 1);

  // 7. Lossless round-trip of entryModuleId, appFlowLayout, guardExpr & transition
  const restored = parseAndNormalizeSolution(serializeSolution(guardedSln));
  assert.equal(restored.entryModuleId, dash.id);
  assert.equal(restored.appFlowLayout?.mode, 'swimlanes');
  assert.deepEqual(restored.appFlowLayout?.positions?.[dash.id], { x: 120, y: 240 });
  assert.equal(restored.workflows[0].guardExpr, 'cpuLoad >= 40');
  assert.equal(restored.workflows[0].transition, 'fade');
});

test('Live canvas preview nodes (app_preview & template_preview) expose typed ports & layout cleanly', () => {
  const g = structuredClone(PRESETS.templated_kit);
  const appPrev = createDefaultNode('app_preview', 1, 900, 80);
  const tplPrev = createDefaultNode('template_preview', 1, 900, 360);

  assert.equal(appPrev.kind, 'app_preview');
  assert.equal(appPrev.category, 'organization');
  assert.equal(appPrev.interactive, true);
  assert.equal(tplPrev.kind, 'template_preview');
  assert.equal(tplPrev.category, 'organization');
  assert.equal(tplPrev.simState, 'normal');

  const apPorts = getNodePorts(appPrev);
  assert.ok(apPorts.inputs.some((p) => p.id === 'source'));
  assert.ok(apPorts.outputs.some((p) => p.id === 'preview'));

  const tpPorts = getNodePorts(tplPrev);
  assert.ok(tpPorts.inputs.some((p) => p.id === 'template' && p.portType === 'Template'));
  assert.ok(tpPorts.inputs.some((p) => p.id === 'res' && p.portType === 'Resource'));
  assert.ok(tpPorts.outputs.some((p) => p.id === 'preview'));

  // Wire a control_template node directly into template_preview.template
  const ct = g.nodes.find((n) => n.kind === 'control_template');
  assert.ok(ct, 'Expected control_template in templated_kit preset');
  const ctOut = getNodePorts(ct).outputs.find((p) => p.id === 'template');
  const tpIn = tpPorts.inputs.find((p) => p.id === 'template');
  assert.equal(isPortCompatible(ctOut, tpIn), true);

  g.nodes.push(appPrev, tplPrev);
  g.edges.push({ id: 'e_tp_prev', fromNode: ct.id, fromPort: 'template', toNode: tplPrev.id, toPort: 'template' });

  for (const mode of ['layered', 'hierarchical', 'grouped']) {
    const copy = structuredClone(g);
    applyLayoutMode(copy.nodes, copy.edges, mode);
    const p1 = copy.nodes.find((n) => n.id === appPrev.id);
    const p2 = copy.nodes.find((n) => n.id === tplPrev.id);
    assert.ok(p1 && Number.isFinite(p1.x) && Number.isFinite(p1.y), `app_preview layout valid in ${mode}`);
    assert.ok(p2 && Number.isFinite(p2.x) && Number.isFinite(p2.y), `template_preview layout valid in ${mode}`);
  }
});

test('Universal node sizing, preview presets, 8-handle smart resize, auto-size all, match-size & size-aware layout', () => {
  const g = structuredClone(PRESETS.counter);
  const appPrev = createDefaultNode('app_preview', 1, 800, 60);
  const tplPrev = createDefaultNode('template_preview', 1, 800, 480);
  g.nodes.push(appPrev, tplPrev);

  // 1. Device viewport presets sync width/height/previewWidth/previewHeight/scale
  const mob = applyPreviewViewportPreset(appPrev, 'mobile');
  assert.equal(appPrev.previewWidth, 375);
  assert.equal(appPrev.previewHeight, 520);
  assert.equal(appPrev.width, 375);
  assert.equal(mob.width, 375);
  assert.equal(appPrev.viewportPreset, 'mobile');
  assert.equal(appPrev.sizingMode, 'fixed');

  const desk = applyPreviewViewportPreset(appPrev, 'desktop');
  assert.equal(appPrev.previewWidth, 760);
  assert.equal(appPrev.previewHeight, 500);
  assert.equal(desk.width, 760);

  // 2. Manual setNodeSize clamps and updates preview dimensions + standard nodes
  setNodeSize(appPrev, { width: 520, height: 420, sizingMode: 'fixed' });
  assert.equal(appPrev.width, 520);
  assert.equal(appPrev.previewWidth, 520);
  assert.equal(appPrev.previewHeight, 310);

  const stNode = g.nodes.find((n) => n.kind === 'state');
  const actNode = g.nodes.find((n) => n.kind === 'action');
  setNodeSize(stNode, { width: 340, height: 180, sizingMode: 'fixed' });
  assert.equal(getEffectiveNodeSize(stNode).width, 340);
  assert.equal(getEffectiveNodeSize(stNode).height, 180);

  // 3. Multi-select Match Width / Height / Size
  const matched = matchNodeSizes(g.nodes, new Set([stNode.id, actNode.id]), 'both', 'max');
  assert.equal(matched, 2);
  assert.equal(getEffectiveNodeSize(actNode).width, 340);
  assert.equal(getEffectiveNodeSize(actNode).height, 180);

  // 4. 8-handle smart resize: NW corner, Aspect Ratio lock, Center anchor, Magnetic =W snap
  const constraints = getNodeSizeConstraints(appPrev);
  const nwRes = computeSmartResizeRect({
    handle: 'nw',
    origRect: { x: 200, y: 200, width: 400, height: 300 },
    dx: -40,
    dy: -30,
    constraints,
    keepAspectRatio: true
  });
  assert.equal(nwRes.x, 160);
  assert.equal(nwRes.y, 170);
  assert.equal(nwRes.width, 440);
  assert.equal(nwRes.height, 330);

  const centerRes = computeSmartResizeRect({
    handle: 'e',
    origRect: { x: 200, y: 200, width: 400, height: 300 },
    dx: 25,
    dy: 0,
    constraints,
    centerAnchor: true
  });
  assert.equal(centerRes.width, 450);
  assert.equal(centerRes.x, 175); // shifted left by half the delta

  const snapRes = computeSmartResizeRect({
    handle: 'e',
    origRect: { x: 100, y: 100, width: 300, height: 260 },
    dx: 42, // brings width to 342 -> within 7px of neighbor width 340!
    dy: 0,
    constraints,
    neighbors: [{ id: 'nb1', x: 500, y: 100, width: 340, height: 260 }]
  });
  assert.equal(snapRes.width, 340);
  assert.equal(snapRes.matchedW, true);
  assert.ok(snapRes.guides.some((gd) => gd.kind === 'match-size'));

  // 5. Auto-Size All Nodes respects sizeLocked & updates unlocked nodes + size-aware layout
  stNode.sizeLocked = true;
  const lockedW = stNode.width;
  const autoCount = applyAutoSizeToNodes(g.nodes, null, {
    density: 'comfortable',
    contentHints: new Map([[appPrev.id, { width: 460, height: 320 }]]),
    resolveOverlaps: true
  });
  assert.ok(autoCount >= 5);
  assert.equal(stNode.width, lockedW, 'Locked node must not be resized by Auto-Size All');
  assert.equal(appPrev.sizingMode, 'auto');
  assert.ok(computeIntrinsicAutoSize(actNode, { density: 'expanded' }).width >= computeIntrinsicAutoSize(actNode, { density: 'compact' }).width);

  // 6. Size-aware layout keeps large app_preview non-overlapping
  stNode.sizeLocked = false;
  applyPreviewViewportPreset(appPrev, 'desktop'); // 760px wide
  applyLayoutMode(g.nodes, g.edges, 'layered', { autoSizeNodes: false });
  for (let i = 0; i < g.nodes.length; i++) {
    const a = g.nodes[i];
    if (a.kind === 'group' || a.kind === 'reroute') continue;
    const sa = getEffectiveNodeSize(a);
    for (let j = i + 1; j < g.nodes.length; j++) {
      const b = g.nodes[j];
      if (b.kind === 'group' || b.kind === 'reroute') continue;
      const sb = getEffectiveNodeSize(b);
      const ovX = Math.min(a.x + sa.width, b.x + sb.width) - Math.max(a.x, b.x);
      const ovY = Math.min(a.y + sa.height, b.y + sb.height) - Math.max(a.y, b.y);
      assert.equal(ovX > 0 && ovY > 0, false, `Layout must prevent overlap between ${a.name} and ${b.name}`);
    }
  }

  // 7. Reset Sizes restores Hug mode cleanly
  const resetCount = resetNodeSizes(g.nodes);
  assert.ok(resetCount >= 5);
  assert.equal(actNode.width, undefined);
  assert.equal(actNode.sizingMode, 'hug');
  assert.equal(appPrev.previewWidth, 320);
});

test('Navigation, Docking & Tabbed View controls (nav_rail, command_bar, dock_layout, dock_pane, tab_view, tab_page) & showcase presets', () => {
  const kinds = ['nav_rail', 'command_bar', 'dock_layout', 'dock_pane', 'tab_view', 'tab_page'];
  for (const kind of kinds) {
    const n = createDefaultNode(kind, 1, 100, 100);
    assert.equal(n.kind, kind);
    const ports = getNodePorts(n);
    assert.ok(ports.inputs.some((p) => p.id === 'parent'), `${kind} exposes parent input port`);
    assert.ok(ports.outputs.some((p) => p.id === 'children'), `${kind} exposes children output port`);
  }

  const ide = structuredClone(PRESETS.workspace_ide);
  assert.equal(ide.title, 'WorkspaceIDE');
  assert.ok(ide.nodes.some((n) => n.kind === 'command_bar'));
  assert.ok(ide.nodes.some((n) => n.kind === 'dock_layout'));
  assert.equal(ide.nodes.filter((n) => n.kind === 'dock_pane').length, 4);
  assert.ok(ide.nodes.some((n) => n.kind === 'tab_view'));
  assert.equal(ide.nodes.filter((n) => n.kind === 'tab_page').length, 3);

  const nav = structuredClone(PRESETS.nav_dashboard);
  assert.equal(nav.title, 'NavAnalyticsPortal');
  assert.ok(nav.nodes.some((n) => n.kind === 'nav_rail'));
  assert.ok(nav.nodes.some((n) => n.kind === 'command_bar'));
  assert.ok(nav.nodes.some((n) => n.kind === 'tab_view'));
  assert.equal(nav.nodes.filter((n) => n.kind === 'tab_page').length, 3);
});
