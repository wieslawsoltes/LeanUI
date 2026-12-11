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
});
