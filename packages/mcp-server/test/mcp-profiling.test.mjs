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

test('MCP JetBrains dotTrace & dotMemory profiling tools work end-to-end (104 total tools)', async () => {
  const server = new LeanUIMcpServer('counter');

  // 1. dotTrace CPU Profile + Speedscope + Run Comparison
  const dt1 = await callTool(server, 'leanui_profile_dottrace_cpu', {
    mode: 'timeline',
    frameCount: 24,
    includeSpeedscope: true
  });
  assert.equal(dt1.isError, false);
  assert.ok(dt1.data.estimatedFps >= 30);
  assert.equal(dt1.data.frames.length, 24);
  assert.ok(dt1.data.speedscopeJson.includes('speedscope.app/file-format-schema.json'));

  const dt2 = await callTool(server, 'leanui_profile_dottrace_cpu', {
    mode: 'tracing',
    frameCount: 24,
    compareWithPrevious: true
  });
  assert.equal(dt2.isError, false);
  assert.ok(dt2.data.comparison);

  // 2. dotMemory Heap Snapshot, Dominators, Retention Path & Snapshot Diff
  const dm1 = await callTool(server, 'leanui_profile_dotmemory_heap', {
    label: 'MCP Baseline'
  });
  assert.equal(dm1.isError, false);
  assert.ok(dm1.data.totalShallowBytes > 1000);
  assert.ok(dm1.data.dominators.length >= 1);
  assert.ok(dm1.data.retentionPath?.hops?.length >= 2);

  // 3. dotMemory Automatic Inspections & MEM002 CoW StyleToken Auto-Fix
  const insp = await callTool(server, 'leanui_profile_memory_inspections', {
    autoFixRuleId: 'MEM002'
  });
  assert.equal(insp.isError, false);
  assert.equal(insp.data.ok, true);
  assert.ok(insp.data.reclaimedBytes > 0);

  const dm2 = await callTool(server, 'leanui_profile_dotmemory_heap', {
    label: 'MCP Post-Fix',
    compareWithPrevious: true
  });
  assert.equal(dm2.isError, false);
  assert.ok(dm2.data.diff);
  assert.ok(dm2.data.diff.newObjectCount >= 1);
});
