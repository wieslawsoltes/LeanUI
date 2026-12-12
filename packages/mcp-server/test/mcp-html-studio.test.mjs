import test from 'node:test';
import assert from 'node:assert/strict';
import { LeanUIMcpServer } from '../dist/index.js';

test('MCP Dual-Mode HTML5 & Semantic Web Studio tools work end-to-end (145 total tools, Rule 11 parity)', async () => {
  const srv = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await srv.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const tools = listRes.result.tools;
  assert.ok(tools.length >= 145, `Expected at least 145 total MCP tools, got ${tools.length}`);

  const htmlToolNames = [
    'leanui_html_create_or_parse',
    'leanui_html_edit_document',
    'leanui_html_verify_and_repair',
    'leanui_html_export',
    'leanui_html_sync_with_graph'
  ];
  for (const t of htmlToolNames) {
    assert.ok(tools.some((x) => x.name === t), `Missing HTML MCP tool: ${t}`);
  }

  // 1. Create verified SaaS Landing HTML5 document
  const createRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_html_create_or_parse', arguments: { template: 'saas_landing_page' } }
  });
  const created = JSON.parse(createRes.result.content[0].text);
  assert.equal(created.provedCount, 10);
  assert.ok(created.stats.elementCount >= 20);

  // 2. Edit: insert semantic details disclosure & toggle strict CSP meta
  const editRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'leanui_html_edit_document',
      arguments: {
        documentJson: created.documentJson,
        operation: 'toggle_transform',
        transformKind: 'inject_csp_meta'
      }
    }
  });
  const edited = JSON.parse(editRes.result.content[0].text);
  assert.equal(edited.provedCount, 10);

  // 3. Export standalone .html, .css, binary PDF 1.7 & RDF Turtle
  const expRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_html_export',
      arguments: {
        documentJson: edited.documentJson,
        includeCss: true,
        includePdfBase64: true,
        includeTurtle: true
      }
    }
  });
  const exported = JSON.parse(expRes.result.content[0].text);
  assert.ok(exported.html.startsWith('<!DOCTYPE html>'));
  assert.ok(exported.html.includes('Content-Security-Policy'));
  assert.ok(exported.css.includes('.site-header'));
  assert.equal(exported.pdfInspection.valid, true);
  assert.equal(exported.pdfInspection.headerVersion, '1.7');
  assert.ok(exported.rdfTurtle.includes('@prefix'));

  // 4. Verify & inspect 0-sorry Lean 4 spec
  const verRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_html_verify_and_repair', arguments: { documentJson: edited.documentJson, includeLean4: true } }
  });
  const verified = JSON.parse(verRes.result.content[0].text);
  assert.equal(verified.ok, true);
  assert.equal(verified.provedCount, 10);
  assert.equal(verified.lean4Spec.includes('sorry'), false);

  // 5. Bidirectional Graph <-> HTML5 Sync
  const toGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_html_sync_with_graph', arguments: { direction: 'html_to_graph', documentJson: edited.documentJson } }
  });
  const toGraph = JSON.parse(toGraphRes.result.content[0].text);
  assert.ok(toGraph.nodeCount >= 10);

  const fromGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_html_sync_with_graph', arguments: { direction: 'graph_to_html' } }
  });
  const fromGraph = JSON.parse(fromGraphRes.result.content[0].text);
  assert.equal(fromGraph.provedCount, 10);
  assert.equal(fromGraph.title, created.title);
});
