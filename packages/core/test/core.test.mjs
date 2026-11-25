import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPONENT_TEMPLATES,
  ExprEngine,
  PRESETS,
  alignNodes,
  applyActionToState,
  applyLayoutMode,
  computeCausalTrace,
  computeInitialStateMap,
  computeWcagContrastX10,
  copySelection,
  createDefaultSolution,
  createGroupForSelection,
  createNewModule,
  createNewProject,
  distributeNodes,
  duplicateSelection,
  evaluateFullEnv,
  exprToLogicGraph,
  extractModuleExports,
  extractSelectionToSubProgram,
  flattenSolutionTree,
  generateLargeScaleSolution,
  getAllModules,
  getCollectionSchemas,
  getNodePorts,
  getResourceMissingLocales,
  instantiateTemplate,
  isPortCompatible,
  logicGraphToExpr,
  pasteClipboard,
  resolveEffectiveSource,
  resolveResourceValue,
  spliceRerouteOnEdge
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
  assert.equal(sln.projects.length, 4);
  assert.ok(getAllModules(sln).length >= 6);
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
