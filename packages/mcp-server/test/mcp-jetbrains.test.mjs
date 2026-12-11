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

test('MCP JetBrains Pro IDE Workbench tools work end-to-end (101 total tools, Rule 11 parity)', async () => {
  const server = new LeanUIMcpServer('counter');

  // 1. Structural Search & Replace (SSR)
  const ssrSearch = await callTool(server, 'leanui_jb_structural_search_replace', {
    action: 'search',
    templateId: 'ssr_unlabeled_buttons'
  });
  assert.equal(ssrSearch.isError, false);
  assert.ok(ssrSearch.data.count >= 1);

  const ssrReplace = await callTool(server, 'leanui_jb_structural_search_replace', {
    action: 'replace',
    templateId: 'ssr_unlabeled_buttons'
  });
  assert.equal(ssrReplace.isError, false);
  assert.ok(ssrReplace.data.modifiedCount >= 1);

  // 2. Safe Delete Usage Audit, Introduce State & Batch Code Cleanup
  const safeAudit = await callTool(server, 'leanui_jb_refactor_and_safe_delete', {
    action: 'audit_safe_delete'
  });
  assert.equal(safeAudit.isError, false);
  assert.equal(safeAudit.data.ok, true);

  const intro = await callTool(server, 'leanui_jb_refactor_and_safe_delete', {
    action: 'introduce_state',
    varName: 'jbThreshold',
    initialValue: '25'
  });
  assert.equal(intro.isError, false);
  assert.equal(intro.data.ok, true);

  const cleanup = await callTool(server, 'leanui_jb_refactor_and_safe_delete', {
    action: 'code_cleanup'
  });
  assert.equal(cleanup.isError, false);
  assert.equal(cleanup.data.ok, true);

  // 3. Parameterized Live Templates & Local History Checkpoint
  const tplPrev = await callTool(server, 'leanui_jb_local_history_and_live_templates', {
    action: 'preview_template',
    templateId: 'lt_bounded_state',
    params: { varName: 'shield', maxVal: '250' }
  });
  assert.equal(tplPrev.isError, false);
  assert.ok(tplPrev.data.luiPreview.includes('shield <= 250'));

  const tplExp = await callTool(server, 'leanui_jb_local_history_and_live_templates', {
    action: 'expand_template',
    templateId: 'lt_bounded_state',
    params: { varName: 'shield', maxVal: '250' }
  });
  assert.equal(tplExp.isError, false);
  assert.equal(tplExp.data.addedNodeIds.length, 3);

  const lh = await callTool(server, 'leanui_jb_local_history_and_live_templates', {
    action: 'record_checkpoint',
    label: 'Post Shield Template'
  });
  assert.equal(lh.isError, false);
  assert.equal(lh.data.ok, true);

  // 4. JetBrains .http Client Execution & Typed DataSource Generation
  const httpGen = await callTool(server, 'leanui_jb_http_client_and_schema', {
    action: 'generate_datasource',
    requestIndex: 0
  });
  assert.equal(httpGen.isError, false);
  assert.equal(httpGen.data.ok, true);
  assert.equal(httpGen.data.httpResult.status, 200);
  assert.ok(httpGen.data.addedNodeId);
});
