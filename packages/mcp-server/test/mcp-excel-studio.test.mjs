import test from 'node:test';
import assert from 'node:assert/strict';
import { LeanUIMcpServer } from '../dist/index.js';

test('MCP Dual-Mode Microsoft Excel Studio tools work end-to-end (140 total tools, Rule 11 parity)', async () => {
  const srv = new LeanUIMcpServer({ initialPreset: 'counter' });
  const listRes = await srv.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
  const tools = listRes.result.tools;
  assert.ok(tools.length >= 140, `Expected at least 140 total MCP tools, got ${tools.length}`);

  const xlToolNames = [
    'leanui_excel_create_or_inspect',
    'leanui_excel_edit_workbook',
    'leanui_excel_verify_and_repair',
    'leanui_excel_export',
    'leanui_excel_sync_with_graph'
  ];
  for (const t of xlToolNames) {
    assert.ok(tools.some((x) => x.name === t), `Missing Excel MCP tool: ${t}`);
  }

  // 1. Create verified Financial P&L Model workbook
  const createRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'leanui_excel_create_or_inspect', arguments: { template: 'financial_pnl_model' } }
  });
  const created = JSON.parse(createRes.result.content[0].text);
  assert.equal(created.provedCount, 10);
  assert.equal(created.sheetCount, 2);
  assert.equal(created.xlsxInspection.valid, true);

  // 2. Edit: set cell B4 to 150000 and inspect live formula recalculation
  const editRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'leanui_excel_edit_workbook',
      arguments: {
        workbookJson: created.workbookJson,
        operation: 'set_cell',
        sheetIndex: 0,
        cellRef: 'B4',
        rawInput: '150000'
      }
    }
  });
  const edited = JSON.parse(editRes.result.content[0].text);
  assert.equal(edited.evaluatedCell.value, 150000);
  assert.equal(edited.provedCount, 10);

  // 3. Export real binary .xlsx (base64), CSV, binary PDF 1.7 & RDF Turtle
  const expRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'leanui_excel_export',
      arguments: {
        workbookJson: edited.workbookJson,
        includeXlsxBase64: true,
        includeCsv: true,
        includePdfBase64: true,
        includeTurtle: true
      }
    }
  });
  const exported = JSON.parse(expRes.result.content[0].text);
  assert.equal(exported.xlsxInspection.valid, true);
  assert.ok(exported.xlsxByteLength > 1000);
  assert.ok(exported.csv.includes('150000') || exported.csv.includes('150,000'));
  assert.equal(exported.pdfInspection.valid, true);
  assert.equal(exported.pdfInspection.headerVersion, '1.7');
  assert.ok(exported.rdfTurtle.includes('@prefix'));

  // 4. Verify & inspect 0-sorry Lean 4 spec
  const verRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'leanui_excel_verify_and_repair', arguments: { workbookJson: edited.workbookJson, includeLean4: true } }
  });
  const verified = JSON.parse(verRes.result.content[0].text);
  assert.equal(verified.ok, true);
  assert.equal(verified.provedCount, 10);
  assert.equal(verified.lean4Spec.includes('sorry'), false);

  // 5. Bidirectional Graph <-> Excel Sync
  const toGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'leanui_excel_sync_with_graph', arguments: { direction: 'excel_to_graph', workbookJson: edited.workbookJson } }
  });
  const toGraph = JSON.parse(toGraphRes.result.content[0].text);
  assert.ok(toGraph.nodeCount >= 10);

  const fromGraphRes = await srv.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'leanui_excel_sync_with_graph', arguments: { direction: 'graph_to_excel' } }
  });
  const fromGraph = JSON.parse(fromGraphRes.result.content[0].text);
  assert.equal(fromGraph.sheetCount, 2);
  assert.equal(fromGraph.provedCount, 10);
});
