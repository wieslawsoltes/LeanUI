import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/server.js';

test('MCP Raster Graphics Studio tools work end-to-end (119 total tools, Rule 11 parity)', async () => {
  const mcp = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(listRes.result.tools.length >= 119, 'Expected >=119 total MCP tools including 4 Raster Graphics Studio tools');

  for (const name of [
    'leanui_raster_create_or_load',
    'leanui_raster_paint_and_filter',
    'leanui_raster_verify_lean4',
    'leanui_raster_export_png'
  ]) {
    assert.ok(listRes.result.tools.some((t) => t.name === name), `Missing MCP tool ${name}`);
  }

  const loaded = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_raster_create_or_load', arguments: { template: 'studio_portrait_comp' } }
  });
  assert.equal(loaded.result.structuredContent.verification.ok, true);
  assert.equal(loaded.result.structuredContent.verification.provedCount, 10);

  const added = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'leanui_raster_paint_and_filter', arguments: { action: 'add_layer', layerKind: 'pixel', name: 'Highlight Paint' } }
  });
  const layerId = added.result.structuredContent.activeLayerId;
  assert.ok(layerId);

  const painted = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_raster_paint_and_filter',
      arguments: { action: 'paint_stroke', layerId, tip: 'airbrush', color: '#38bdf8', size: 28 }
    }
  });
  assert.equal(painted.result.structuredContent.verification.ok, true);

  const filtered = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: {
      name: 'leanui_raster_paint_and_filter',
      arguments: { action: 'add_filter', layerId, filterKind: 'unsharp_mask', amount: 1 }
    }
  });
  assert.equal(filtered.result.structuredContent.verification.ok, true);

  const synced = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_raster_paint_and_filter', arguments: { action: 'sync_to_graph' } }
  });
  assert.ok(synced.result.structuredContent.detail.includes('SpecGraph'));

  const verified = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_raster_verify_lean4', arguments: { autoRepair: true } }
  });
  assert.equal(verified.result.structuredContent.ok, true);
  assert.equal(verified.result.structuredContent.provedCount, 10);
  assert.ok(!verified.result.structuredContent.lean4Spec.includes('sorry'));

  const exported = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'leanui_raster_export_png', arguments: { includeBase64: true } }
  });
  assert.equal(exported.result.structuredContent.magicHex, '89 50 4e 47 0d 0a 1a 0a');
  assert.ok(exported.result.structuredContent.pngBytes > 1000);
  assert.ok(exported.result.structuredContent.pngBase64.length > 100);
});
