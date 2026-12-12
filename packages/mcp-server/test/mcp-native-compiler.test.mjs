import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/server.js';

test('MCP In-Browser LLVM Native Binary Compiler tools work end-to-end (111 total tools, Rule 11 parity)', async () => {
  const mcp = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(listRes.result.tools.length >= 111, 'Expected >=111 total MCP tools including 3 native compiler tools');

  for (const name of ['leanui_native_list_targets', 'leanui_native_compile', 'leanui_native_build_matrix']) {
    assert.ok(listRes.result.tools.some((t) => t.name === name), `Missing MCP tool ${name}`);
  }

  const listTargets = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_native_list_targets', arguments: {} }
  });
  assert.equal(listTargets.result.structuredContent.count, 9);

  const compRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'leanui_native_compile', arguments: { target: 'android-apk', optLevel: 'O3' } }
  });
  const comp = compRes.result.structuredContent;
  assert.equal(comp.emulation.ok, true);
  assert.equal(comp.emulation.stateAfterStep.count, 1);
  assert.ok(comp.bundleEntries.some((b) => b.path === 'classes.dex'));

  const matRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'leanui_native_build_matrix', arguments: { optLevel: 'O2' } }
  });
  const mat = matRes.result.structuredContent;
  assert.equal(mat.allVerified, true);
  assert.equal(mat.artifacts.length, 6);
});
