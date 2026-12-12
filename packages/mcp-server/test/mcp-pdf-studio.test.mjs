import test from 'node:test';
import assert from 'node:assert/strict';
import { LeanUIMcpServer } from '../dist/index.js';

test('MCP Dual-Mode PDF 1.7 / PDF/A-2b Studio tools work end-to-end (130 total tools, Rule 11 parity)', async () => {
  const srv = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await srv.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const tools = listRes.result.tools;
  assert.ok(tools.length >= 130, `Expected >= 130 total MCP tools, got ${tools.length}`);

  const pdfToolNames = [
    'leanui_pdf_create_or_inspect',
    'leanui_pdf_edit_document',
    'leanui_pdf_verify_and_repair',
    'leanui_pdf_export_binary',
    'leanui_pdf_sync_with_graph'
  ];
  for (const t of pdfToolNames) {
    assert.ok(tools.some((x) => x.name === t), `Missing PDF MCP tool: ${t}`);
  }

  // 1. Create verified 2-page Engineering Spec PDF
  const createRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_pdf_create_or_inspect', arguments: { template: 'technical_spec_report' } }
  });
  const created = JSON.parse(createRes.result.content[0].text);
  assert.equal(created.provedCount, 10);
  assert.equal(created.pageCount, 2);

  // 2. Edit: add page + import Vector Studio artboard
  const editRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'leanui_pdf_edit_document',
      arguments: { documentJson: created.documentJson, operation: 'add_page', pagePreset: 'Letter' }
    }
  });
  const edited = JSON.parse(editRes.result.content[0].text);
  assert.equal(edited.pageCount, 3);
  assert.equal(edited.provedCount, 10);

  // 3. Export real binary PDF 1.7 + inspect + decode back losslessly
  const expRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_pdf_export_binary',
      arguments: { documentJson: edited.documentJson, includeSvg: true, includeTurtle: true }
    }
  });
  const exported = JSON.parse(expRes.result.content[0].text);
  assert.equal(exported.inspection.valid, true);
  assert.equal(exported.inspection.headerVersion, '1.7');
  assert.equal(exported.inspection.pageCount, 3);
  assert.ok(exported.svgPreview.startsWith('<svg'));
  assert.ok(exported.rdfTurtle.includes('@prefix'));

  const decRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_pdf_create_or_inspect', arguments: { pdfBase64: exported.pdfBase64, filename: 'mcp_rt.pdf' } }
  });
  const decoded = JSON.parse(decRes.result.content[0].text);
  assert.equal(decoded.inspection.valid, true);
  assert.equal(decoded.pageCount, 3);
  assert.equal(decoded.provedCount, 10);

  // 4. Verify & check 0 sorry Lean 4 spec
  const verRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_pdf_verify_and_repair', arguments: { documentJson: edited.documentJson, includeLean4: true } }
  });
  const verified = JSON.parse(verRes.result.content[0].text);
  assert.equal(verified.ok, true);
  assert.equal(verified.provedCount, 10);
  assert.equal(verified.lean4Spec.includes('sorry'), false);

  // 5. Bidirectional Graph <-> PDF Sync
  const toGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_pdf_sync_with_graph', arguments: { direction: 'pdf_to_graph', documentJson: edited.documentJson } }
  });
  const toGraph = JSON.parse(toGraphRes.result.content[0].text);
  assert.ok(toGraph.nodeCount >= 10);

  const fromGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'leanui_pdf_sync_with_graph', arguments: { direction: 'graph_to_pdf' } }
  });
  const fromGraph = JSON.parse(fromGraphRes.result.content[0].text);
  assert.equal(fromGraph.pageCount, 3);
  assert.equal(fromGraph.provedCount, 10);
});
