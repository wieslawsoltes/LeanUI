import assert from 'node:assert/strict';
import test from 'node:test';
import { LeanUIMcpServer } from '../dist/server.js';

test('MCP 2D/3D CAD (DXF/DWG) & Reusable Semantic Ontology tools work end-to-end (125 total tools)', async () => {
  const mcp = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.ok(listRes.result.tools.length >= 125, `Expected >= 125 total MCP tools including 6 CAD + Ontology tools, got ${listRes.result.tools.length}`);

  for (const name of [
    'leanui_cad_create_or_load',
    'leanui_cad_command_and_edit',
    'leanui_cad_dxf_dwg_interop',
    'leanui_cad_verify_lean4',
    'leanui_ontology_analyze_graph',
    'leanui_ontology_query_and_export'
  ]) {
    assert.ok(listRes.result.tools.some((t) => t.name === name), `Missing MCP tool ${name}`);
  }

  // 1. Analyze Core LeanUI SpecGraph Ontology (Counter preset)
  const coreOnto = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_ontology_analyze_graph', arguments: { scope: 'core_graph' } }
  });
  assert.equal(coreOnto.result.structuredContent.consistencyOk, true);
  assert.ok(coreOnto.result.structuredContent.inferredTripleCount > 0);
  assert.ok(!coreOnto.result.structuredContent.lean4OntologySpec.includes('sorry'));

  // 2. Query & export Core Graph Ontology as RDF Turtle & JSON-LD
  const qRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'leanui_ontology_query_and_export', arguments: { scope: 'core_graph', predicate: 'dependsOn' } }
  });
  assert.ok(qRes.result.structuredContent.matchCount > 0);
  assert.ok(qRes.result.structuredContent.rdfTurtle.includes('@prefix leanui:'));

  // 3. Load 3D CAD template, execute AutoCAD commands, export DXF & Binary DWG, verify 10/10 Lean 4 + OWL!
  const loaded = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'leanui_cad_create_or_load', arguments: { template: 'mechanical_bracket_3d' } }
  });
  assert.equal(loaded.result.structuredContent.verification.ok, true);
  assert.equal(loaded.result.structuredContent.verification.provedCount, 10);

  const cmdRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_cad_command_and_edit', arguments: { command: 'BOX 20,20,0 30 30 15', syncToGraph: true } }
  });
  assert.equal(cmdRes.result.structuredContent.verification.ok, true);

  const dxfRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_cad_dxf_dwg_interop', arguments: { action: 'export_dxf', includePayload: true } }
  });
  assert.ok(dxfRes.result.structuredContent.dxf.includes('3DFACE'));

  const dwgRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_cad_dxf_dwg_interop', arguments: { action: 'export_dwg', includePayload: true } }
  });
  assert.equal(dwgRes.result.structuredContent.header.versionCode, 'AC1032');
  assert.equal(dwgRes.result.structuredContent.header.crcValid, true);

  const verRes = await mcp.handleRequest({
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'leanui_cad_verify_lean4', arguments: { autoRepair: true } }
  });
  assert.equal(verRes.result.structuredContent.ok, true);
  assert.equal(verRes.result.structuredContent.provedCount, 10);
  assert.ok(!verRes.result.structuredContent.lean4Spec.includes('sorry'));
});
