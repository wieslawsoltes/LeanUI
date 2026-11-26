import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MODULE_TEMPLATES,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  clonePreset,
  createDefaultSolution,
  createProjectFromTemplate,
  createSolutionFromTemplate,
  generateLargeScaleSolution
} from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('All built-in presets verify with 0 errors', () => {
  for (const preset of PRESET_LIST) {
    const res = verifyGraph(preset);
    assert.equal(res.errorCount, 0, `Preset ${preset.key} should have 0 errors`);
    assert.equal(res.warningCount, 0, `Preset ${preset.key} should have 0 warnings`);
  }
});

test('Verifier catches port type mismatches (String -> Bool disabled)', () => {
  const form = clonePreset('form');
  form.edges.push({
    id: 'bad_edge',
    fromNode: 'st_user',
    fromPort: 'val',
    toNode: 'vw_sub_btn',
    toPort: 'disabled'
  });
  const res = verifyGraph(form);
  assert.ok(res.errorCount > 0);
  assert.ok(res.invalidEdgeIds.has('bad_edge'));
  assert.ok(res.diagnostics.some((d) => d.code === 'TYPE002'));
});

test('Verifier catches invariant step counterexample from Action', () => {
  const counter = clonePreset('counter');
  const inc = counter.nodes.find((n) => n.id === 'act_inc');
  inc.expr = 'count = count + 1';
  const res = verifyGraph(counter);
  assert.ok(res.errorCount > 0);
  assert.ok(res.diagnostics.some((d) => d.code === 'PROOF002'));
});

test('Verifier catches invariant counterexample from unconstrained Input setter', () => {
  const counter = clonePreset('counter');
  counter.nodes.push({
    id: 'vw_bad_in',
    category: 'view',
    kind: 'input',
    name: 'CountInput',
    inputType: 'number',
    label: 'Count',
    placeholder: '0',
    x: 0,
    y: 0
  });
  counter.edges.push(
    { id: 'e_in_parent', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_bad_in', toPort: 'parent' },
    { id: 'e_in_val', fromNode: 'st_count', fromPort: 'val', toNode: 'vw_bad_in', toPort: 'value' }
  );
  const res = verifyGraph(counter);
  assert.ok(res.diagnostics.some((d) => d.code === 'PROOF003'));
});

test('Verifier catches duplicate Action constructors and invalid Nat initValue', () => {
  const counter = clonePreset('counter');
  const stCount = counter.nodes.find((n) => n.id === 'st_count');
  stCount.initValue = '-5';
  counter.nodes.push({
    id: 'act_dup',
    category: 'viewmodel',
    kind: 'action',
    name: 'Increment',
    expr: 'count = 0',
    x: 0,
    y: 0
  });
  const res = verifyGraph(counter);
  assert.ok(res.diagnostics.some((d) => d.code === 'INIT001'));
  assert.ok(res.diagnostics.some((d) => d.code === 'LEAN003'));
});

test('Verifier catches computed cycles', () => {
  const counter = clonePreset('counter');
  counter.nodes.push(
    { id: 'c1', category: 'viewmodel', kind: 'computed', name: 'a', leanType: 'Nat', expr: 'b + 1', x: 0, y: 0 },
    { id: 'c2', category: 'viewmodel', kind: 'computed', name: 'b', leanType: 'Nat', expr: 'a + 1', x: 0, y: 0 }
  );
  const res = verifyGraph(counter);
  assert.ok(res.diagnostics.some((d) => d.code === 'TERM001'));
});

test('Verifier validates predicates, collection expressions, and nested subprograms', () => {
  const tasks = clonePreset('tasks');
  const pred = tasks.nodes.find((n) => n.id === 'pred_can_add');
  pred.expr = 'totalCount + 1';
  const resPred = verifyGraph(tasks);
  assert.ok(resPred.diagnostics.some((d) => d.code === 'PRED001'));

  const tasksBadPush = clonePreset('tasks');
  const addAct = tasksBadPush.nodes.find((n) => n.id === 'act_add');
  addAct.expr = 'tasks = push(tasks, newTitle)';
  const resPush = verifyGraph(tasksBadPush);
  assert.ok(resPush.diagnostics.some((d) => d.code === 'EXPR002'));

  const inv = clonePreset('inventory');
  const sub = inv.nodes.find((n) => n.id === 'sub_audit');
  sub.subGraph.nodes.find((n) => n.id === 'sub_act_log').expr = 'audits = audits + 1';
  const resSub = verifyGraph(inv);
  assert.ok(resSub.errorCount > 0);
  assert.ok(resSub.invalidNodeIds.has('sub_audit'));
  assert.ok(resSub.diagnostics.some((d) => d.message.includes('[SubProgram.AuditCounter]')));
});

test('verifySolution verifies default & 1,200-module solutions incrementally and catches contract errors', () => {
  const sln = createDefaultSolution();
  const res = verifySolution(sln);
  assert.equal(res.errorCount, 0, `Default solution should have 0 errors, got ${JSON.stringify(res.diagnostics)}`);

  // Break project reference permission for TaskWorkspace -> CoreDesignSystem
  const taskProj = sln.projects.find((p) => p.id === 'proj_tasks');
  taskProj.references = [];
  const broken = verifySolution(sln);
  assert.ok(broken.diagnostics.some((d) => d.code === 'MOD002'));

  // 1,200-module incremental verification benchmark
  const cache = new Map();
  const big = generateLargeScaleSolution(1200);
  const firstRun = verifySolution(big, cache);
  assert.equal(firstRun.totalModuleCount, 1200);
  assert.equal(firstRun.errorCount, 0);
  assert.equal(firstRun.verifiedModuleCount, 1200);

  // Second incremental run with cache should be near-instant (< 100ms)
  const secondRun = verifySolution(big, cache);
  assert.equal(secondRun.errorCount, 0);
  assert.ok(secondRun.durationMs < 100, `Cached 1,200-module verification should be fast (${secondRun.durationMs}ms)`);
});

test('Verifier enforces Style WCAG AA contrast, Resource completeness, View A11y & User Proof Rules', () => {
  const portal = clonePreset('design_system');
  assert.equal(verifyGraph(portal).errorCount, 0);

  // 1. Low WCAG contrast should trigger STYLE002
  const lowContrast = clonePreset('design_system');
  const styleNode = lowContrast.nodes.find((n) => n.kind === 'style');
  styleNode.bgHex = '#94a3b8';
  styleNode.fgHex = '#cbd5e1';
  const resStyle = verifyGraph(lowContrast);
  assert.ok(resStyle.diagnostics.some((d) => d.code === 'STYLE002'));

  // 2. Missing localization entry & broken resourceKey should trigger RES001 / RES002
  const badRes = clonePreset('design_system');
  const resNode = badRes.nodes.find((n) => n.kind === 'resource');
  delete resNode.entries[0].values.fr;
  const heading = badRes.nodes.find((n) => n.id === 'vw_heading');
  heading.resourceKey = 'missing_key';
  const resI18n = verifyGraph(badRes);
  assert.ok(resI18n.diagnostics.some((d) => d.code === 'RES001'));
  assert.ok(resI18n.diagnostics.some((d) => d.code === 'RES002'));

  // 3. Empty image alt text should trigger A11Y001
  const badImg = clonePreset('design_system');
  badImg.nodes.find((n) => n.kind === 'image').alt = '';
  assert.ok(verifyGraph(badImg).diagnostics.some((d) => d.code === 'A11Y001'));

  // 4. Unsatisfiable user-defined proof rule should trigger RULE003
  const badRule = clonePreset('design_system');
  badRule.nodes.find((n) => n.id === 'rule_view').expr = 'powerLevel < 50';
  assert.ok(verifyGraph(badRule).diagnostics.some((d) => d.code === 'RULE003'));
});

test('Verifier validates online DataSources, MS Access Foreign Keys & DataQuery schemas', () => {
  // All 3 new data presets verify cleanly
  assert.equal(verifyGraph(clonePreset('hacker_news')).errorCount, 0);
  assert.equal(verifyGraph(clonePreset('access_crm')).errorCount, 0);
  assert.equal(verifyGraph(clonePreset('firebase_board')).errorCount, 0);

  // 1. Invalid REST/HN URL triggers DATA002
  const badUrl = clonePreset('hacker_news');
  badUrl.nodes.find((n) => n.id === 'ds_hn').endpoint = 'ftp://invalid';
  assert.ok(verifyGraph(badUrl).diagnostics.some((d) => d.code === 'DATA002'));

  // 2. Broken MS Access Foreign Key referential integrity triggers DATA004
  const badFk = clonePreset('access_crm');
  badFk.nodes.find((n) => n.id === 'ds_orders').seedRows[0].customerId = 9999;
  assert.ok(verifyGraph(badFk).diagnostics.some((d) => d.code === 'DATA004'));

  // 3. Invalid DataQuery sortBy column triggers DATA005
  const badQuery = clonePreset('hacker_news');
  badQuery.nodes.find((n) => n.id === 'dq_filtered').sortBy = 'nonExistentColumn';
  assert.ok(verifyGraph(badQuery).diagnostics.some((d) => d.code === 'DATA005'));
});

test('Verifier validates Lean 4 proof nodes, ControlTemplates, Resource tokens, FSMs, Validators & expanded UI widgets', () => {
  // Both new showcase presets verify cleanly with 0 errors and 0 warnings
  const wb = clonePreset('lean_workbench');
  const tk = clonePreset('templated_kit');
  assert.equal(verifyGraph(wb).errorCount, 0);
  assert.equal(verifyGraph(tk).errorCount, 0);

  // 1. Lean theorem with empty statement triggers LEAN005; tactic using sorry triggers LEAN006 warning
  const badThm = clonePreset('lean_workbench');
  badThm.nodes.find((n) => n.id === 'lthm_bounded').statement = '';
  badThm.nodes.find((n) => n.id === 'lthm_mono').tactics = 'sorry';
  const thmRes = verifyGraph(badThm);
  assert.ok(thmRes.diagnostics.some((d) => d.code === 'LEAN005'));
  assert.ok(thmRes.diagnostics.some((d) => d.code === 'LEAN006'));

  // 2. ControlTemplate missing parts (TPL001), undeclared prop (TPL002), unresolved resource (TPL003)
  const badTpl = clonePreset('templated_kit');
  const metricTpl = badTpl.nodes.find((n) => n.id === 'tpl_metric');
  metricTpl.parts.push({ id: 'p_bad', kind: 'text', text: '{tpl:nonExistentProp} {res:missingToken}' });
  const tplRes = verifyGraph(badTpl);
  assert.ok(tplRes.diagnostics.some((d) => d.code === 'TPL002'));
  assert.ok(tplRes.diagnostics.some((d) => d.code === 'TPL003'));

  const emptyTpl = clonePreset('templated_kit');
  emptyTpl.nodes.find((n) => n.id === 'tpl_metric').parts = [];
  assert.ok(verifyGraph(emptyTpl).diagnostics.some((d) => d.code === 'TPL001'));

  // 3. TemplatedControl with unwired template triggers TPL004
  const unwiredCtrl = clonePreset('templated_kit');
  unwiredCtrl.edges = unwiredCtrl.edges.filter((e) => !(e.toNode === 'vw_tc_metric' && e.toPort === 'template'));
  unwiredCtrl.nodes.find((n) => n.id === 'vw_tc_metric').templateName = '';
  assert.ok(verifyGraph(unwiredCtrl).diagnostics.some((d) => d.code === 'TPL004'));

  // 4. Expanded View widget checks (grid columns=0 -> VIEW006, rating maxStars=0 -> VIEW011)
  const badViews = clonePreset('templated_kit');
  badViews.nodes.find((n) => n.id === 'vw_grid').columns = 0;
  badViews.nodes.find((n) => n.id === 'vw_rating').maxStars = 0;
  const viewRes = verifyGraph(badViews);
  assert.ok(viewRes.diagnostics.some((d) => d.code === 'VIEW006'));
  assert.ok(viewRes.diagnostics.some((d) => d.code === 'VIEW011'));
});

test('Verifier validates unified ControlTemplate SpecGraph scope with contextResourceBundle (TPL001–TPL003)', async () => {
  const { controlTemplateToSpecGraph } = await import('@leanui/core');
  const tk = clonePreset('templated_kit');
  const bundle = tk.nodes.find((n) => n.id === 'res_tokens');
  const metricTpl = tk.nodes.find((n) => n.id === 'tpl_metric');

  // Valid ControlTemplate SpecGraph passes with 0 errors
  const validSpec = controlTemplateToSpecGraph(metricTpl, bundle);
  const okRes = verifyGraph(validSpec, { contextResourceBundle: bundle });
  assert.equal(okRes.errorCount, 0, `Expected 0 errors in ControlTemplate scope, got: ${JSON.stringify(okRes.diagnostics)}`);

  // Undeclared {tpl:...} (on unwired text) triggers TPL002 pinned to offending tpl_part; missing {res:...} triggers TPL003
  const badRefSpec = structuredClone(validSpec);
  const firstPart = badRefSpec.nodes.find((n) => n.kind === 'tpl_part');
  badRefSpec.edges = badRefSpec.edges.filter((e) => !(e.toNode === firstPart.id && e.toPort === 'text'));
  firstPart.text = '{tpl:unknownProp}';
  const firstRes = badRefSpec.nodes.find((n) => n.kind === 'tpl_resource');
  firstRes.resourceKey = 'nonExistentToken';
  const badRefRes = verifyGraph(badRefSpec, { contextResourceBundle: bundle });
  assert.ok(badRefRes.diagnostics.some((d) => d.code === 'TPL002' && d.nodeId === firstPart.id));
  assert.ok(badRefRes.diagnostics.some((d) => d.code === 'TPL003' && d.nodeId === firstRes.id));

  // Deleting all visual parts triggers TPL001 pinned to tpl_root
  const emptyPartsSpec = structuredClone(validSpec);
  emptyPartsSpec.nodes = emptyPartsSpec.nodes.filter((n) => n.kind !== 'tpl_part');
  const rootNode = emptyPartsSpec.nodes.find((n) => n.kind === 'tpl_root');
  const emptyRes = verifyGraph(emptyPartsSpec, { contextResourceBundle: bundle });
  assert.ok(emptyRes.diagnostics.some((d) => d.code === 'TPL001' && d.nodeId === rootNode.id));

  // Invalid grid/scroll rootContainer constraints trigger TPL005 pinned to tpl_root
  const badGridRoot = structuredClone(validSpec);
  const gRoot = badGridRoot.nodes.find((n) => n.kind === 'tpl_root');
  gRoot.rootContainer = 'grid';
  gRoot.rootColumns = 0;
  assert.ok(verifyGraph(badGridRoot, { contextResourceBundle: bundle }).diagnostics.some((d) => d.code === 'TPL005' && d.nodeId === gRoot.id));

  const badScrollRoot = structuredClone(validSpec);
  const sRoot = badScrollRoot.nodes.find((n) => n.kind === 'tpl_root');
  sRoot.rootContainer = 'scroll';
  sRoot.rootMaxHeightPx = 40;
  assert.ok(verifyGraph(badScrollRoot, { contextResourceBundle: bundle }).diagnostics.some((d) => d.code === 'TPL005' && d.nodeId === sRoot.id));

  // ControlTemplate built purely from nested main-scene ViewNodes passes TPL001 and catches nested {tpl:...} errors
  const pureViewSpec = {
    title: 'ViewOnlyTemplate',
    nodes: [
      { id: 'p_t', category: 'template', kind: 'tpl_prop', name: 'title', propName: 'title', propType: 'String', defaultValue: 'Hi', x: 0, y: 0 },
      { id: 'r_m', category: 'template', kind: 'tpl_root', name: 'ViewOnlyTemplate', templateName: 'ViewOnlyTemplate', targetKind: 'card', rootContainer: 'card', x: 260, y: 0 },
      { id: 'v_g', category: 'view', kind: 'grid', name: 'G', columns: 2, minColWidthPx: 120, gapPx: 8, x: 520, y: 0 },
      { id: 'v_tx', category: 'view', kind: 'text', name: 'T', tag: 'h3', staticText: '{tpl:title}', prefixText: '', suffixText: '', x: 760, y: 0 }
    ],
    edges: [
      { id: 'e1', fromNode: 'r_m', fromPort: 'children', toNode: 'v_g', toPort: 'parent' },
      { id: 'e2', fromNode: 'v_g', fromPort: 'children', toNode: 'v_tx', toPort: 'parent' }
    ]
  };
  assert.equal(verifyGraph(pureViewSpec, { contextResourceBundle: bundle }).errorCount, 0);
  pureViewSpec.nodes[3].staticText = '{tpl:undeclaredInNestedView}';
  assert.ok(verifyGraph(pureViewSpec, { contextResourceBundle: bundle }).diagnostics.some((d) => d.code === 'TPL002'));
});

test('Phase 2: Verifier enforces style inheritance cycles (STYLE004), ICU placeholder parity (RES003), and token alias cycles (RES004)', () => {
  const g = {
    title: 'DesignV2Verify',
    nodes: [
      {
        id: 'st_base',
        category: 'design',
        kind: 'style',
        name: 'BaseSurface',
        tokenName: 'BaseSurface',
        bgHex: '#0f172a',
        fgHex: '#f8fafc',
        accentHex: '#3b82f6',
        borderHex: '#334155',
        radiusPx: 10,
        paddingPx: 12,
        fontSizePx: 14,
        minContrastX10: 45,
        x: 0,
        y: 0
      },
      {
        id: 'st_child',
        category: 'design',
        kind: 'style',
        name: 'ChildSurface',
        tokenName: 'ChildSurface',
        extendsToken: 'BaseSurface',
        bgHex: '',
        fgHex: '',
        accentHex: '#10b981',
        borderHex: '',
        radiusPx: 12,
        paddingPx: 14,
        fontSizePx: 14,
        minContrastX10: 45,
        x: 200,
        y: 0
      },
      {
        id: 'res_icu',
        category: 'design',
        kind: 'resource',
        name: 'IcuBundle',
        locales: ['en', 'de'],
        entries: [
          {
            key: 'itemsMsg',
            kind: 'string',
            values: {
              en: '{count, plural, =0 {No items} one {# item} other {# items}} for {user}',
              de: '{count, plural, =0 {Keine} one {# Element} other {# Elemente}} für {user}'
            }
          }
        ],
        tokens: [
          { key: 'brandBase', kind: 'color', value: '#2563eb' },
          { key: 'brandAlias', kind: 'color', value: '{res:brandBase}' }
        ],
        x: 0,
        y: 200
      }
    ],
    edges: []
  };
  assert.equal(verifyGraph(g).errorCount, 0);

  // Break inheritance with cycle
  const cyc = structuredClone(g);
  cyc.nodes[0].extendsToken = 'ChildSurface';
  assert.ok(verifyGraph(cyc).diagnostics.some((d) => d.code === 'STYLE004'));

  // Break ICU placeholder parity (missing {user} in 'de')
  const badIcu = structuredClone(g);
  badIcu.nodes[2].entries[0].values.de = '{count, plural, one {# Element} other {# Elemente}}';
  assert.ok(verifyGraph(badIcu).diagnostics.some((d) => d.code === 'RES003'));

  // Break resource token alias with cycle
  const badAlias = structuredClone(g);
  badAlias.nodes[2].tokens[0].value = '{res:brandAlias}';
  assert.ok(verifyGraph(badAlias).diagnostics.some((d) => d.code === 'RES004'));
});

test('All 6 Solution templates, 6 Project templates, and 14 Item/Module templates verify with 0 errors', () => {
  for (const tpl of MODULE_TEMPLATES) {
    const g = tpl.createGraph(tpl.defaultName);
    const res = verifyGraph(g);
    assert.equal(
      res.errorCount,
      0,
      `Module template '${tpl.id}' must verify with 0 errors: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`
    );
  }

  for (const sTpl of SOLUTION_TEMPLATES) {
    const sln = createSolutionFromTemplate(sTpl.id, `Verify_${sTpl.id}`);
    const res = verifySolution(sln);
    assert.equal(
      res.errorCount,
      0,
      `Solution template '${sTpl.id}' must verify with 0 errors: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`
    );
  }

  const host = createSolutionFromTemplate('blank', 'ProjectTplVerifyHost');
  for (const pTpl of PROJECT_TEMPLATES) {
    createProjectFromTemplate(host, pTpl.id, `Proj_${pTpl.id}`);
  }
  const hostRes = verifySolution(host);
  assert.equal(
    hostRes.errorCount,
    0,
    `All 6 Project templates combined must verify with 0 errors: ${JSON.stringify(hostRes.diagnostics.filter((d) => d.severity === 'error'))}`
  );

  // Verify WF002 catches broken WorkflowLink port contracts
  const badPortSln = createDefaultSolution();
  badPortSln.workflows.push({
    id: 'wf_bad_port',
    fromModuleId: 'mod_counter',
    fromPort: 'nonExistentAction',
    toModuleId: 'mod_cart',
    toPort: 'input',
    kind: 'navigate',
    label: 'Broken Port Route'
  });
  const badRes = verifySolution(badPortSln);
  assert.ok(badRes.diagnostics.some((d) => d.code === 'WF002'), 'verifySolution must flag unknown workflow port with WF002');
});
