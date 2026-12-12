/**
 * Rule 11 MCP Parity: 5 Dedicated Dual-Mode Microsoft Excel Studio Tools
 * (Total MCP Server Tool Count: 135 -> 140)
 */
import {
  addExcelSheet,
  autoRepairExcelWorkbook,
  createExcelWorkbookFromTemplate,
  decodeXlsxBytesToWorkbook,
  encodeExcelWorkbookToXlsxBytes,
  encodePdfDocumentToBytes,
  evaluateExcelWorkbook,
  excelWorkbookToPdfDocument,
  excelWorkbookToSpecGraph,
  exportExcelSheetToCsv,
  importCsvToExcelWorkbook,
  inspectPdfBinary,
  inspectXlsxBinary,
  setExcelCell,
  setExcelNamedRange,
  specGraphToExcelWorkbook,
  toggleConditionalRule,
  verifyExcelWorkbook,
  type ExcelTemplateId,
  type ExcelWorkbook,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export const EXCEL_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_excel_create_or_inspect',
    description:
      'Create a verified Microsoft Excel OOXML (.xlsx) workbook from one of 4 built-in templates (financial_pnl_model, inventory_bom_tracker, project_kpi_scorecard, blank_workbook), OR decode a binary .xlsx (base64) or raw CSV file into an editable ExcelWorkbook with live formula evaluation & Lean 4 verification.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['financial_pnl_model', 'inventory_bom_tracker', 'project_kpi_scorecard', 'blank_workbook']
        },
        xlsxBase64: { type: 'string', description: 'Optional base64-encoded binary .xlsx OOXML archive to decode & inspect.' },
        csvSource: { type: 'string', description: 'Optional raw CSV content to import as a worksheet.' },
        title: { type: 'string' }
      }
    }
  },
  {
    name: 'leanui_excel_edit_workbook',
    description:
      'Apply edits to an ExcelWorkbook: set cell values or Excel formulas (=SUM, =IF, =VLOOKUP, =AVERAGE, cross-sheet refs, Named Ranges), add worksheets, define named ranges, or toggle conditional formatting rules, returning the updated workbook and recalculated formula values.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['financial_pnl_model', 'inventory_bom_tracker', 'project_kpi_scorecard', 'blank_workbook']
        },
        workbookJson: { type: 'string' },
        operation: {
          type: 'string',
          enum: ['set_cell', 'add_sheet', 'set_named_range', 'toggle_conditional_rule']
        },
        sheetIndex: { type: 'number' },
        cellRef: { type: 'string', description: 'A1 reference such as B5 or F12.' },
        rawInput: { type: 'string', description: 'Cell value or Excel formula starting with =.' },
        name: { type: 'string', description: 'Sheet name, Named Range identifier, or conditional rule id.' },
        target: { type: 'string', description: 'Target reference for a Named Range (e.g. Sheet1!B2:E2).' }
      },
      required: ['operation']
    }
  },
  {
    name: 'leanui_excel_verify_and_repair',
    description:
      'Verify an ExcelWorkbook against all 10 formal Lean 4 + OWL 2/SHACL theorems (OOXML conformance, non-empty sheets, valid A1 refs, DAG acyclicity, 0 #DIV/0!, 0 #REF!/#NAME?, valid Named Ranges, Data Validation compliance, formula DAG coverage, OWL ontology consistency), optionally run 1-click Auto-Repair, and return the complete 0-sorry Lean 4.14.0 specification.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['financial_pnl_model', 'inventory_bom_tracker', 'project_kpi_scorecard', 'blank_workbook']
        },
        workbookJson: { type: 'string' },
        autoRepair: { type: 'boolean' },
        includeLean4: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_excel_export',
    description:
      'Export an ExcelWorkbook to real binary ECMA-376 OpenXML .xlsx (base64 + PKZIP/OOXML structural inspection), RFC-4180 CSV, real binary ISO 32000-1 PDF 1.7 (.pdf base64 + binary inspection), and/or W3C RDF Turtle (.ttl) formula knowledge graph.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['financial_pnl_model', 'inventory_bom_tracker', 'project_kpi_scorecard', 'blank_workbook']
        },
        workbookJson: { type: 'string' },
        sheetIndex: { type: 'number' },
        includeXlsxBase64: { type: 'boolean' },
        includeCsv: { type: 'boolean' },
        includePdfBase64: { type: 'boolean' },
        includeTurtle: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_excel_sync_with_graph',
    description:
      '100% Bidirectional lossless sync between an ExcelWorkbook and the active LeanUI SpecGraph (excel_to_graph projects sheets, cells, formula dependency wires, charts & Lean 4 invariants into Studio Graph; graph_to_excel reconstructs the exact ExcelWorkbook losslessly).',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['excel_to_graph', 'graph_to_excel'] },
        template: {
          type: 'string',
          enum: ['financial_pnl_model', 'inventory_bom_tracker', 'project_kpi_scorecard', 'blank_workbook']
        },
        workbookJson: { type: 'string' }
      },
      required: ['direction']
    }
  }
];

function resolveExcelWb(args: Record<string, unknown>): ExcelWorkbook {
  if (typeof args.workbookJson === 'string' && args.workbookJson.trim()) {
    return JSON.parse(args.workbookJson) as ExcelWorkbook;
  }
  const tpl = (typeof args.template === 'string' ? args.template : 'financial_pnl_model') as ExcelTemplateId;
  return createExcelWorkbookFromTemplate(tpl);
}

export async function handleExcelStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: { getActiveGraph: () => SpecGraph; setActiveGraph: (g: SpecGraph) => void }
): Promise<{ content: Array<{ type: 'text'; text: string }> } | null> {
  if (name === 'leanui_excel_create_or_inspect') {
    let wb: ExcelWorkbook;
    if (typeof args.xlsxBase64 === 'string' && args.xlsxBase64.trim()) {
      const bytes = new Uint8Array(Buffer.from(args.xlsxBase64, 'base64'));
      wb = decodeXlsxBytesToWorkbook(bytes, typeof args.title === 'string' ? args.title : 'Imported.xlsx');
    } else if (typeof args.csvSource === 'string' && args.csvSource.trim()) {
      wb = importCsvToExcelWorkbook(args.csvSource, typeof args.title === 'string' ? args.title : 'Imported CSV');
    } else {
      wb = resolveExcelWb(args);
    }
    const report = verifyExcelWorkbook(wb);
    const xlsxBytes = encodeExcelWorkbookToXlsxBytes(wb);
    const inspection = inspectXlsxBinary(xlsxBytes);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              id: wb.id,
              title: wb.title,
              sheetCount: wb.sheets.length,
              sheetNames: wb.sheets.map((s) => s.name),
              cellCount: report.cellCount,
              formulaCount: report.formulaCount,
              provedCount: report.provedCount,
              ok: report.ok,
              xlsxInspection: inspection,
              verificationSummary: report.summary,
              workbookJson: JSON.stringify(wb)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_excel_edit_workbook') {
    let wb = resolveExcelWb(args);
    const op = String(args.operation || '');
    const sheetIdx = typeof args.sheetIndex === 'number' ? args.sheetIndex : wb.activeSheetIndex;
    if (op === 'set_cell') {
      const ref = typeof args.cellRef === 'string' ? args.cellRef.toUpperCase() : 'A1';
      const raw = typeof args.rawInput === 'string' ? args.rawInput : '';
      wb = setExcelCell(wb, ref, raw, undefined, sheetIdx);
    } else if (op === 'add_sheet') {
      wb = addExcelSheet(wb, typeof args.name === 'string' ? args.name : undefined);
    } else if (op === 'set_named_range') {
      wb = setExcelNamedRange(
        wb,
        typeof args.name === 'string' ? args.name : 'CustomRange',
        typeof args.target === 'string' ? args.target : `${wb.sheets[sheetIdx]?.name || 'Sheet1'}!A1`
      );
    } else if (op === 'toggle_conditional_rule') {
      const ruleId = typeof args.name === 'string' ? args.name : wb.conditionalRules[0]?.id || '';
      if (ruleId) wb = toggleConditionalRule(wb, ruleId);
    }
    const evaluated = evaluateExcelWorkbook(wb);
    const report = verifyExcelWorkbook(wb);
    const cellRef = typeof args.cellRef === 'string' ? args.cellRef.toUpperCase() : undefined;
    const sheetId = wb.sheets[sheetIdx]?.id || wb.sheets[0]?.id || '';
    const evaluatedCell = cellRef ? evaluated.sheets[sheetId]?.[cellRef] : undefined;
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              operation: op,
              sheetCount: wb.sheets.length,
              evaluatedCell,
              cellCount: report.cellCount,
              formulaCount: report.formulaCount,
              provedCount: report.provedCount,
              ok: report.ok,
              workbookJson: JSON.stringify(wb)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_excel_verify_and_repair') {
    let wb = resolveExcelWb(args);
    let fixes: string[] = [];
    if (args.autoRepair === true) {
      const res = autoRepairExcelWorkbook(wb);
      wb = res.workbook;
      fixes = res.fixes;
    }
    const report = verifyExcelWorkbook(wb);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              ok: report.ok,
              provedCount: report.provedCount,
              summary: report.summary,
              fixes,
              cellCount: report.cellCount,
              formulaCount: report.formulaCount,
              theorems: report.theorems.map((t) => ({ id: t.id, title: t.title, status: t.status, detail: t.detail })),
              ontologySummary: report.ontology.summary,
              ...(args.includeLean4 ? { lean4Spec: report.lean4Spec } : {}),
              workbookJson: JSON.stringify(wb)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_excel_export') {
    const wb = resolveExcelWb(args);
    const sheetIdx = typeof args.sheetIndex === 'number' ? args.sheetIndex : wb.activeSheetIndex;
    const xlsxBytes = encodeExcelWorkbookToXlsxBytes(wb);
    const xlsxInspection = inspectXlsxBinary(xlsxBytes);
    const report = verifyExcelWorkbook(wb);
    const out: Record<string, unknown> = {
      title: wb.title,
      xlsxByteLength: xlsxBytes.length,
      xlsxInspection,
      provedCount: report.provedCount
    };
    if (args.includeXlsxBase64 !== false) {
      out.xlsxBase64 = Buffer.from(xlsxBytes).toString('base64');
    }
    if (args.includeCsv) {
      out.csv = exportExcelSheetToCsv(wb, sheetIdx);
    }
    if (args.includePdfBase64) {
      const pdfDoc = excelWorkbookToPdfDocument(wb);
      const pdfBytes = encodePdfDocumentToBytes(pdfDoc);
      out.pdfByteLength = pdfBytes.length;
      out.pdfInspection = inspectPdfBinary(pdfBytes);
      out.pdfBase64 = Buffer.from(pdfBytes).toString('base64');
    }
    if (args.includeTurtle) {
      out.rdfTurtle = report.ontology.rdfTurtle;
    }
    return { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] };
  }

  if (name === 'leanui_excel_sync_with_graph') {
    const dir = String(args.direction || 'excel_to_graph');
    if (dir === 'excel_to_graph') {
      const wb = resolveExcelWb(args);
      const graph = excelWorkbookToSpecGraph(wb);
      ctx.setActiveGraph(graph);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                direction: dir,
                title: graph.title,
                nodeCount: graph.nodes.length,
                edgeCount: graph.edges.length,
                sheetCount: wb.sheets.length
              },
              null,
              2
            )
          }
        ]
      };
    } else {
      const wb = specGraphToExcelWorkbook(ctx.getActiveGraph());
      const report = verifyExcelWorkbook(wb);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                direction: dir,
                title: wb.title,
                sheetCount: wb.sheets.length,
                cellCount: report.cellCount,
                formulaCount: report.formulaCount,
                provedCount: report.provedCount,
                workbookJson: JSON.stringify(wb)
              },
              null,
              2
            )
          }
        ]
      };
    }
  }

  return null;
}
