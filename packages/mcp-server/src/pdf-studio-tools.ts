/**
 * Rule 11 MCP Parity: 5 Dedicated Dual-Mode PDF 1.7 / PDF/A-2b / PDF/UA-1 Studio Tools
 * (Total MCP Server Tool Count: 125 -> 130)
 */
import {
  addPdfElement,
  addPdfLayer,
  addPdfPage,
  addPdfPageEffect,
  autoRepairPdfDocument,
  createPdfDocumentFromTemplate,
  createVectorDocumentFromTemplate,
  decodePdfBytesToDocument,
  deletePdfPage,
  duplicatePdfPage,
  encodePdfDocumentToBytes,
  importVectorDocumentToPdfPage,
  inspectPdfBinary,
  pdfDocumentToSpecGraph,
  renderPdfPageToSvg,
  rotatePdfPage,
  specGraphToPdfDocument,
  togglePdfPageEffect,
  uid,
  verifyPdfDocument,
  type PdfDocument,
  type PdfPagePreset,
  type PdfTemplateId,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export const PDF_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_pdf_create_or_inspect',
    description:
      'Create a verified multi-page PDF 1.7 / PDF/A-2b document from one of 4 built-in templates (technical_spec_report, invoice_billing_pdf, interactive_acroform, blank_a4_pdf) OR inspect/decode an existing base64-encoded binary .pdf file.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['technical_spec_report', 'invoice_billing_pdf', 'interactive_acroform', 'blank_a4_pdf'],
          description: 'Built-in PDF template to create (default: technical_spec_report).'
        },
        pdfBase64: {
          type: 'string',
          description: 'Optional base64-encoded binary .pdf to inspect and decode into an editable PdfDocument.'
        },
        filename: { type: 'string', description: 'Optional filename label when decoding pdfBase64.' }
      }
    }
  },
  {
    name: 'leanui_pdf_edit_document',
    description:
      'Apply non-destructive or structural edits to a PdfDocument: add/duplicate/delete/rotate pages, add OCG layers, insert text/note/AcroForm/QR elements, add/toggle watermarks/Bates stamps, or import a Vector Studio artboard directly onto a PDF page.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['technical_spec_report', 'invoice_billing_pdf', 'interactive_acroform', 'blank_a4_pdf']
        },
        documentJson: { type: 'string', description: 'Optional JSON-serialized PdfDocument to edit.' },
        operation: {
          type: 'string',
          enum: ['add_page', 'duplicate_page', 'delete_page', 'rotate_page', 'add_layer', 'add_text', 'add_acroform', 'add_bates', 'toggle_watermark', 'import_vector'],
          description: 'Edit operation to apply.'
        },
        pagePreset: { type: 'string', enum: ['A4', 'Letter', 'Legal', 'A3', 'Tabloid'] },
        pageIndex: { type: 'number' },
        text: { type: 'string' },
        fieldName: { type: 'string' },
        layerName: { type: 'string' }
      },
      required: ['operation']
    }
  },
  {
    name: 'leanui_pdf_verify_and_repair',
    description:
      'Verify a PdfDocument against all 10 formal Lean 4 + OWL 2/SHACL PDF theorems (MediaBox, OCG layers, unique IDs, clipping, ≥6pt legibility, PDF/UA alt-text, unique AcroForm names, bookmarks, binary xref/%%EOF, OWL consistency), optionally apply 1-click Auto-Repair, and return the sorry-free Lean 4 specification.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['technical_spec_report', 'invoice_billing_pdf', 'interactive_acroform', 'blank_a4_pdf']
        },
        documentJson: { type: 'string' },
        autoRepair: { type: 'boolean', description: 'Apply 1-click formal Auto-Repair before verifying.' },
        includeLean4: { type: 'boolean', description: 'Include full generated sorry-free Lean 4 spec (default: true).' }
      }
    }
  },
  {
    name: 'leanui_pdf_export_binary',
    description:
      'Encode a PdfDocument into a real ISO 32000-1 binary PDF 1.7 (.pdf) base64 payload with structural binary inspection (header, xref, %%EOF, AcroForm, OCG layers), plus optional print-accurate SVG page preview and W3C RDF Turtle ontology.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['technical_spec_report', 'invoice_billing_pdf', 'interactive_acroform', 'blank_a4_pdf']
        },
        documentJson: { type: 'string' },
        pageIndex: { type: 'number', description: 'Page index to render to SVG preview (default: 0).' },
        includeSvg: { type: 'boolean' },
        includeTurtle: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_pdf_sync_with_graph',
    description:
      '100% Bidirectional sync between a multi-page PdfDocument and the active LeanUI SpecGraph (pdf_to_graph projects pages/elements/effects/Lean 4 invariants into Studio Graph; graph_to_pdf reconstructs the exact PdfDocument losslessly).',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['pdf_to_graph', 'graph_to_pdf'] },
        template: {
          type: 'string',
          enum: ['technical_spec_report', 'invoice_billing_pdf', 'interactive_acroform', 'blank_a4_pdf']
        },
        documentJson: { type: 'string' }
      },
      required: ['direction']
    }
  }
];

function resolvePdfDoc(args: Record<string, unknown>): PdfDocument {
  if (typeof args.documentJson === 'string' && args.documentJson.trim()) {
    return JSON.parse(args.documentJson) as PdfDocument;
  }
  const tpl = (typeof args.template === 'string' ? args.template : 'technical_spec_report') as PdfTemplateId;
  return createPdfDocumentFromTemplate(tpl);
}

export async function handlePdfStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: { getActiveGraph: () => SpecGraph; setActiveGraph: (g: SpecGraph) => void }
): Promise<{ content: Array<{ type: 'text'; text: string }> } | null> {
  if (name === 'leanui_pdf_create_or_inspect') {
    if (typeof args.pdfBase64 === 'string' && args.pdfBase64.trim()) {
      const bytes = new Uint8Array(Buffer.from(args.pdfBase64, 'base64'));
      const inspection = inspectPdfBinary(bytes);
      const doc = decodePdfBytesToDocument(bytes, typeof args.filename === 'string' ? args.filename : 'Imported.pdf');
      const verification = verifyPdfDocument(doc);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                mode: 'inspect_and_decode',
                inspection,
                verificationSummary: verification.summary,
                provedCount: verification.provedCount,
                pageCount: doc.pages.length,
                layerCount: doc.layers.length,
                documentJson: JSON.stringify(doc)
              },
              null,
              2
            )
          }
        ]
      };
    }
    const doc = resolvePdfDoc(args);
    const verification = verifyPdfDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              mode: 'create_template',
              id: doc.id,
              title: doc.metadata.title,
              conformance: doc.metadata.conformance,
              pageCount: doc.pages.length,
              layerCount: doc.layers.length,
              elementCount: verification.elementCount,
              acroFormFieldCount: verification.acroFormFieldCount,
              pdfByteLength: verification.pdfByteLength,
              verificationSummary: verification.summary,
              provedCount: verification.provedCount,
              documentJson: JSON.stringify(doc)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_pdf_edit_document') {
    let doc = resolvePdfDoc(args);
    const op = String(args.operation || '');
    const pageIndex = typeof args.pageIndex === 'number' ? args.pageIndex : doc.activePageIndex;

    if (op === 'add_page') {
      doc = addPdfPage(doc, (args.pagePreset as PdfPagePreset) || 'A4');
    } else if (op === 'duplicate_page') {
      doc = duplicatePdfPage(doc, pageIndex);
    } else if (op === 'delete_page') {
      doc = deletePdfPage(doc, pageIndex);
    } else if (op === 'rotate_page') {
      doc = rotatePdfPage(doc, pageIndex);
    } else if (op === 'add_layer') {
      doc = addPdfLayer(doc, typeof args.layerName === 'string' ? args.layerName : 'Custom OCG Layer');
    } else if (op === 'add_text') {
      doc = addPdfElement(
        doc,
        {
          id: uid('txt'),
          kind: 'text_block',
          name: 'MCP Text Block',
          layerId: doc.activeLayerId || doc.layers[0]?.id || 'lyr_content',
          x: 42,
          y: 200,
          width: 480,
          height: 44,
          semanticTag: 'P',
          text: typeof args.text === 'string' ? args.text : 'Added via LeanUI PDF MCP tool.',
          fontFamily: 'Helvetica',
          fontSize: 10.5,
          color: '#0f172a'
        },
        pageIndex
      );
    } else if (op === 'add_acroform') {
      doc = addPdfElement(
        doc,
        {
          id: uid('ftx'),
          kind: 'form_text',
          name: 'MCP AcroForm Input',
          layerId: doc.activeLayerId || doc.layers[0]?.id || 'lyr_forms',
          x: 42,
          y: 260,
          width: 240,
          height: 26,
          semanticTag: 'Form',
          fieldName: typeof args.fieldName === 'string' ? args.fieldName : `mcp_field_${Date.now().toString(36)}`,
          label: 'MCP Form Input',
          value: typeof args.text === 'string' ? args.text : ''
        },
        pageIndex
      );
    } else if (op === 'add_bates') {
      doc = addPdfPageEffect(doc, {
        id: uid('fx'),
        kind: 'bates_stamp',
        name: 'Bates Stamp',
        enabled: true,
        prefix: typeof args.text === 'string' ? args.text : 'MCP-',
        startNumber: 1
      });
    } else if (op === 'toggle_watermark') {
      const wm = doc.effects.find((e) => e.kind === 'watermark');
      if (wm) doc = togglePdfPageEffect(doc, wm.id);
    } else if (op === 'import_vector') {
      const vec = createVectorDocumentFromTemplate('emblem_badge');
      doc = importVectorDocumentToPdfPage(doc, vec, pageIndex);
    }

    const report = verifyPdfDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              operation: op,
              pageCount: doc.pages.length,
              layerCount: doc.layers.length,
              elementCount: report.elementCount,
              provedCount: report.provedCount,
              verificationSummary: report.summary,
              documentJson: JSON.stringify(doc)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_pdf_verify_and_repair') {
    let doc = resolvePdfDoc(args);
    let fixes: string[] = [];
    if (args.autoRepair === true) {
      const res = autoRepairPdfDocument(doc);
      doc = res.doc;
      fixes = res.fixes;
    }
    const report = verifyPdfDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              ok: report.ok,
              provedCount: report.provedCount,
              errorCount: report.errorCount,
              summary: report.summary,
              fixesApplied: fixes,
              ontologySummary: report.ontology.summary,
              theorems: report.theorems,
              lean4Spec: args.includeLean4 === false ? undefined : report.lean4Spec,
              documentJson: fixes.length > 0 ? JSON.stringify(doc) : undefined
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_pdf_export_binary') {
    const doc = resolvePdfDoc(args);
    const bytes = encodePdfDocumentToBytes(doc);
    const inspection = inspectPdfBinary(bytes);
    const report = verifyPdfDocument(doc);
    const pageIndex = typeof args.pageIndex === 'number' ? args.pageIndex : 0;
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              filename: `${doc.id || 'document'}.pdf`,
              inspection,
              provedCount: report.provedCount,
              pdfBase64: Buffer.from(bytes).toString('base64'),
              svgPreview: args.includeSvg ? renderPdfPageToSvg(doc, pageIndex, { interactive: false, showSelection: false }) : undefined,
              rdfTurtle: args.includeTurtle ? report.ontology.rdfTurtle : undefined
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_pdf_sync_with_graph') {
    const dir = String(args.direction || 'pdf_to_graph');
    if (dir === 'pdf_to_graph') {
      const doc = resolvePdfDoc(args);
      const graph = pdfDocumentToSpecGraph(doc);
      ctx.setActiveGraph(graph);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                direction: 'pdf_to_graph',
                title: graph.title,
                nodeCount: graph.nodes.length,
                edgeCount: graph.edges.length
              },
              null,
              2
            )
          }
        ]
      };
    }
    const graph = ctx.getActiveGraph();
    const doc = specGraphToPdfDocument(graph);
    const report = verifyPdfDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              direction: 'graph_to_pdf',
              id: doc.id,
              title: doc.metadata.title,
              pageCount: doc.pages.length,
              layerCount: doc.layers.length,
              provedCount: report.provedCount,
              documentJson: JSON.stringify(doc)
            },
            null,
            2
          )
        }
      ]
    };
  }

  return null;
}
