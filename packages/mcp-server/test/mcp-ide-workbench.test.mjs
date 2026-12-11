import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/index.js';

async function callTool(server, name, args = {}) {
  const res = await server.handleRequest({
    jsonrpc: '2.0',
    id: Math.floor(Math.random() * 100000),
    method: 'tools/call',
    params: { name, arguments: args }
  });
  assert.ok(!res.error, `MCP RPC error for ${name}: ${JSON.stringify(res.error)}`);
  const text = res.result?.content?.[0]?.text;
  assert.ok(text, `Missing MCP text payload for ${name}`);
  return { isError: Boolean(res.result?.isError), data: JSON.parse(text) };
}

test('MCP Xcode & Visual Studio Pro IDE Workbench tools work end-to-end (Rule 11 parity)', async () => {
  const server = new LeanUIMcpServer('counter');

  // 1. Workspace Search, Symbols, References & Tasks
  const symRes = await callTool(server, 'leanui_search_workspace', { mode: 'symbols', query: 'count' });
  assert.equal(symRes.isError, false);
  assert.ok(symRes.data.total >= 1);

  const refRes = await callTool(server, 'leanui_search_workspace', { mode: 'references', query: 'count' });
  assert.equal(refRes.isError, false);
  assert.ok(refRes.data.count >= 2);

  // 2. Safe Rename Preview & Quick Refactoring
  const renamePrev = await callTool(server, 'leanui_refactor_rename_symbol', {
    action: 'preview_rename',
    oldName: 'count',
    newName: 'counterVal'
  });
  assert.equal(renamePrev.isError, false);
  assert.equal(renamePrev.data.valid, true);
  assert.ok(renamePrev.data.edits.length >= 2);

  // 3. Build Scheme & Run Destination Pipeline
  const buildRes = await callTool(server, 'leanui_run_build_scheme', {
    action: 'build',
    schemeId: 'scheme_formal_strict',
    destinationId: 'ios_iphone'
  });
  assert.equal(buildRes.isError, false);
  assert.equal(buildRes.data.ok, true);
  assert.equal(buildRes.data.destinationId, 'ios_iphone');
  assert.ok(buildRes.data.spans.length >= 5);

  // 4. Instruments Profiler, Code Metrics & DocC
  const profRes = await callTool(server, 'leanui_profile_performance', { includeDocC: true });
  assert.equal(profRes.isError, false);
  assert.ok(profRes.data.profile.estimatedFps >= 30);
  assert.ok(profRes.data.metrics.avgMaintainability >= 18);
  assert.ok(profRes.data.docCMarkdown.includes('Auto-Generated DocC Specification'));

  // 5. Packages, Catalogs, View Hierarchy & Immediate Window REPL
  const pkgRes = await callTool(server, 'leanui_manage_packages_and_catalogs', {
    action: 'manifest',
    ecosystem: 'lean-lake'
  });
  assert.equal(pkgRes.isError, false);
  assert.ok(pkgRes.data.manifest.includes('LeanUI.Formal.OmegaTactics'));

  const vhRes = await callTool(server, 'leanui_manage_packages_and_catalogs', { action: 'view_hierarchy' });
  assert.equal(vhRes.isError, false);
  assert.ok(vhRes.data.roots.length >= 1);

  const replRes = await callTool(server, 'leanui_manage_packages_and_catalogs', {
    action: 'immediate_eval',
    command: ':invariants'
  });
  assert.equal(replRes.isError, false);
  assert.equal(replRes.data.ok, true);

  // 6. Round 2: Static Analyzer + Coverage + Memory Ownership Graph
  const anaRes = await callTool(server, 'leanui_run_static_analyzer', {
    includeCoverage: true,
    includeMemoryOwnership: true
  });
  assert.equal(anaRes.isError, false);
  assert.equal(anaRes.data.rules.length, 8);
  assert.ok(anaRes.data.analysis.score >= 0 && anaRes.data.analysis.score <= 100);
  assert.ok(anaRes.data.coverage.totalNodes >= 5);
  assert.ok(Array.isArray(anaRes.data.memoryOwnership.ownershipChains));

  // 7. Round 2: Organizer Capabilities Audit + Release Archive Creation
  const orgAudit = await callTool(server, 'leanui_archive_and_capabilities', {
    action: 'audit_capabilities'
  });
  assert.equal(orgAudit.isError, false);
  assert.equal(orgAudit.data.compliant, true);

  const arcRes = await callTool(server, 'leanui_archive_and_capabilities', {
    action: 'create_archive',
    profileId: 'pub_app_store',
    version: '2.1.0',
    buildNumber: 14
  });
  assert.equal(arcRes.isError, false);
  assert.equal(arcRes.data.ok, true);
  assert.equal(arcRes.data.archive.version, '2.1.0');
  assert.equal(arcRes.data.archive.contentHash.length, 16);

  // 8. Round 2: Code Snippets List & 1-Click Insertion
  const snipList = await callTool(server, 'leanui_insert_code_snippet', { action: 'list' });
  assert.equal(snipList.isError, false);
  assert.equal(snipList.data.count, 6);

  const snipIns = await callTool(server, 'leanui_insert_code_snippet', {
    action: 'insert',
    snippetId: 'snip_safe_div_theorem'
  });
  assert.equal(snipIns.isError, false);
  assert.equal(snipIns.data.ok, true);
  assert.equal(snipIns.data.addedNodeIds.length, 3);

  // 9. Round 2: Test Navigator & Peek Definition
  const testRes = await callTool(server, 'leanui_run_test_navigator_and_peek', { action: 'run_tests' });
  assert.equal(testRes.isError, false);
  assert.ok(testRes.data.total >= 2);
  assert.equal(testRes.data.failed, 0);

  const peekRes = await callTool(server, 'leanui_run_test_navigator_and_peek', { action: 'peek_definition' });
  assert.equal(peekRes.isError, false);
  assert.equal(peekRes.data.ok, true);
  assert.ok(peekRes.data.peek.luiExcerpt.length > 5);

  // 10. Round 3: Quick Open Omnibox
  const qoRes = await callTool(server, 'leanui_quick_open_search', { query: '@count' });
  assert.equal(qoRes.isError, false);
  assert.ok(qoRes.data.count >= 1);
  assert.equal(qoRes.data.matches[0].category, 'symbol');

  // 11. Round 3: Watch Expressions & Data Watchpoints
  const wRes = await callTool(server, 'leanui_debug_watch_and_watchpoints', {
    action: 'eval_watches',
    expressions: ['maxLimit - count', 'count <= maxLimit']
  });
  assert.equal(wRes.isError, false);
  assert.equal(wRes.data.count, 2);

  const wpRes = await callTool(server, 'leanui_debug_watch_and_watchpoints', {
    action: 'check_watchpoints',
    prevState: { count: 1, maxLimit: 10 },
    nextState: { count: 8, maxLimit: 10 },
    watchpoints: [{ stateName: 'count', condition: 'count > 5', mode: 'break' }]
  });
  assert.equal(wpRes.isError, false);
  assert.equal(wpRes.data.triggeredCount, 1);

  // 12. Round 3: Solution Architecture (.dgml) & Crash/Counterexample Triage
  const archRes = await callTool(server, 'leanui_analyze_solution_architecture', {
    includeDgml: true,
    includeDiagnostics: true,
    overrideRuntimeState: { count: 99, maxLimit: 10 }
  });
  assert.equal(archRes.isError, false);
  assert.ok(archRes.data.moduleCount >= 2);
  assert.ok(archRes.data.dgmlXml.includes('<DirectedGraph'));
  assert.ok(archRes.data.diagnostics.some((d) => d.severity === 'invariant_violation'));

  // 13. Round 3: Structural Diff & Stash
  const stashRes = await callTool(server, 'leanui_structural_diff_and_stash', {
    action: 'create_stash',
    stashName: 'MCP Round 3 Stash'
  });
  assert.equal(stashRes.isError, false);
  assert.equal(stashRes.data.ok, true);
  assert.equal(stashRes.data.stash.name, 'MCP Round 3 Stash');
});
