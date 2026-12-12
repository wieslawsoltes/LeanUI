import test from 'node:test';
import assert from 'node:assert/strict';
import { LeanUIMcpServer } from '../dist/index.js';

test('MCP Dual-Mode Markdown Studio tools work end-to-end (135 total tools, Rule 11 parity)', async () => {
  const srv = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await srv.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const tools = listRes.result.tools;
  assert.ok(tools.length >= 135, `Expected at least 135 total MCP tools, got ${tools.length}`);

  const mdToolNames = [
    'leanui_markdown_create_or_parse',
    'leanui_markdown_edit_document',
    'leanui_markdown_verify_and_repair',
    'leanui_markdown_export',
    'leanui_markdown_sync_with_graph'
  ];
  for (const t of mdToolNames) {
    assert.ok(tools.some((x) => x.name === t), `Missing Markdown MCP tool: ${t}`);
  }

  // 1. Create verified RFC-042 Markdown document
  const createRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_markdown_create_or_parse', arguments: { template: 'architecture_rfc' } }
  });
  const created = JSON.parse(createRes.result.content[0].text);
  assert.equal(created.provedCount, 10);
  assert.ok(created.blockCount >= 10);

  // 2. Edit: insert H2 section & toggle section numbering transform
  const editRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'leanui_markdown_edit_document',
      arguments: { documentJson: created.documentJson, operation: 'add_heading', level: 2, text: 'Security Audit' }
    }
  });
  const edited = JSON.parse(editRes.result.content[0].text);
  assert.equal(edited.blockCount, created.blockCount + 1);
  assert.equal(edited.provedCount, 10);

  // 3. Export .md, standalone HTML5, real binary PDF 1.7 & RDF Turtle
  const expRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_markdown_export',
      arguments: { documentJson: edited.documentJson, includeHtml: true, includePdfBase64: true, includeTurtle: true }
    }
  });
  const exported = JSON.parse(expRes.result.content[0].text);
  assert.ok(exported.markdown.includes('## Security Audit'));
  assert.ok(exported.html.includes('<!DOCTYPE html>'));
  assert.equal(exported.pdfInspection.valid, true);
  assert.equal(exported.pdfInspection.headerVersion, '1.7');
  assert.ok(exported.rdfTurtle.includes('@prefix'));

  // 4. Verify & inspect 0-sorry Lean 4 spec
  const verRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_markdown_verify_and_repair', arguments: { documentJson: edited.documentJson, includeLean4: true } }
  });
  const verified = JSON.parse(verRes.result.content[0].text);
  assert.equal(verified.ok, true);
  assert.equal(verified.provedCount, 10);
  assert.equal(verified.lean4Spec.includes('sorry'), false);

  // 5. Bidirectional Graph <-> Markdown Sync
  const toGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_markdown_sync_with_graph', arguments: { direction: 'markdown_to_graph', documentJson: edited.documentJson } }
  });
  const toGraph = JSON.parse(toGraphRes.result.content[0].text);
  assert.ok(toGraph.nodeCount >= 12);

  const fromGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_markdown_sync_with_graph', arguments: { direction: 'graph_to_markdown' } }
  });
  const fromGraph = JSON.parse(fromGraphRes.result.content[0].text);
  assert.equal(fromGraph.blockCount, edited.blockCount);
  assert.equal(fromGraph.provedCount, 10);
});
