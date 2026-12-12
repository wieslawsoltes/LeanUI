import test from 'node:test';
import assert from 'node:assert/strict';
import { LeanUIMcpServer } from '../dist/index.js';

test('MCP Dual-Mode Microsoft Visio (.vsdx) Studio tools work end-to-end (150 total tools, Rule 11 parity)', async () => {
  const srv = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await srv.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const tools = listRes.result.tools;
  assert.equal(tools.length, 150, `Expected 150 total MCP tools, got ${tools.length}`);

  const vsToolNames = [
    'leanui_visio_create_or_inspect',
    'leanui_visio_edit_diagram',
    'leanui_visio_verify_and_repair',
    'leanui_visio_export',
    'leanui_visio_sync_with_graph'
  ];
  for (const t of vsToolNames) {
    assert.ok(tools.some((x) => x.name === t), `Missing Visio MCP tool: ${t}`);
  }

  // 1. Create verified BPMN Order Fulfillment .vsdx diagram
  const createRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_visio_create_or_inspect', arguments: { template: 'order_fulfillment_bpmn' } }
  });
  const created = JSON.parse(createRes.result.content[0].text);
  assert.equal(created.provedCount, 10);
  assert.equal(created.stats.pageCount, 2);
  assert.equal(created.vsdxInspection.valid, true);

  // 2. Edit: add a new page ("SLA Escalation")
  const editRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'leanui_visio_edit_diagram',
      arguments: { documentJson: created.documentJson, operation: 'add_page', label: 'SLA Escalation' }
    }
  });
  const edited = JSON.parse(editRes.result.content[0].text);
  assert.equal(edited.stats.pageCount, 3);
  assert.equal(edited.provedCount, 10);

  // 3. Export real binary .vsdx (base64), SVG, binary PDF 1.7 & RDF Turtle
  const expRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_visio_export',
      arguments: {
        documentJson: edited.documentJson,
        includeVsdxBase64: true,
        includeSvg: true,
        includePdfBase64: true,
        includeTurtle: true
      }
    }
  });
  const exported = JSON.parse(expRes.result.content[0].text);
  assert.equal(exported.vsdxInspection.valid, true);
  assert.equal(exported.vsdxInspection.pageXmlCount, 3);
  assert.ok(exported.svg.startsWith('<svg'));
  assert.equal(exported.pdfInspection.valid, true);
  assert.equal(exported.pdfInspection.headerVersion, '1.7');
  assert.ok(exported.rdfTurtle.includes('@prefix'));

  // 4. Verify & inspect 0-sorry Lean 4 spec
  const verRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_visio_verify_and_repair', arguments: { documentJson: edited.documentJson, includeLean4: true } }
  });
  const verified = JSON.parse(verRes.result.content[0].text);
  assert.equal(verified.ok, true);
  assert.equal(verified.provedCount, 10);
  assert.equal(verified.lean4Spec.includes('sorry'), false);

  // 5. Bidirectional Graph <-> Visio Sync
  const toGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_visio_sync_with_graph', arguments: { direction: 'visio_to_graph', documentJson: edited.documentJson } }
  });
  const toGraph = JSON.parse(toGraphRes.result.content[0].text);
  assert.ok(toGraph.nodeCount >= 10);

  const fromGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_visio_sync_with_graph', arguments: { direction: 'graph_to_visio' } }
  });
  const fromGraph = JSON.parse(fromGraphRes.result.content[0].text);
  assert.equal(fromGraph.stats.pageCount, 3);
  assert.equal(fromGraph.provedCount, 10);
});
