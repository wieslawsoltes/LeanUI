import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/server.js';

test('MCP Vector Graphics Studio tools work end-to-end (115 total tools, Rule 11 parity)', async () => {
  const mcp = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(listRes.result.tools.length >= 115, 'Expected >=115 total MCP tools including 4 Vector Graphics Studio tools');

  for (const name of [
    'leanui_vector_create_or_load',
    'leanui_vector_edit_and_modify',
    'leanui_vector_verify_lean4',
    'leanui_vector_export_svg'
  ]) {
    assert.ok(listRes.result.tools.some((t) => t.name === name), `Missing MCP tool ${name}`);
  }

  const loaded = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_vector_create_or_load', arguments: { template: 'emblem_badge' } }
  });
  assert.equal(loaded.result.structuredContent.verification.ok, true);
  assert.equal(loaded.result.structuredContent.verification.provedCount, 10);

  const added = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'leanui_vector_edit_and_modify', arguments: { action: 'add_shape', shapeKind: 'star', name: 'Hero Star' } }
  });
  const starId = added.result.structuredContent.createdNodeId;
  assert.ok(starId);

  const modded = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_vector_edit_and_modify',
      arguments: { action: 'add_modifier', nodeId: starId, modifierKind: 'round_corners', amount: 6 }
    }
  });
  assert.equal(modded.result.structuredContent.verification.ok, true);

  const synced = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_vector_edit_and_modify', arguments: { action: 'sync_to_graph' } }
  });
  assert.ok(synced.result.structuredContent.detail.includes('SpecGraph'));

  const verified = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_vector_verify_lean4', arguments: { autoRepair: true } }
  });
  assert.equal(verified.result.structuredContent.ok, true);
  assert.equal(verified.result.structuredContent.provedCount, 10);
  assert.ok(!verified.result.structuredContent.lean4Spec.includes('sorry'));

  const exported = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_vector_export_svg', arguments: { includeArtboardBg: true } }
  });
  assert.ok(exported.result.structuredContent.svg.startsWith('<svg '));
  assert.ok(exported.result.structuredContent.graphProjection.nodeCount > 0);
});
