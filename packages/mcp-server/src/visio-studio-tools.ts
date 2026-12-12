/**
 * Rule 11 MCP Parity: 5 Dedicated Dual-Mode Microsoft Visio (.vsdx) Studio Tools
 * (Total MCP Server Tool Count: 145 -> 150)
 */
import {
  addVisioPage,
  addVisioShape,
  autoRepairVisioDocument,
  connectVisioShapes,
  createVisioDocumentFromTemplate,
  decodeVsdxBytesToDocument,
  encodePdfDocumentToBytes,
  encodeVisioDocumentToVsdxBytes,
  inspectPdfBinary,
  inspectVsdxBinary,
  renderVisioPageToSvg,
  specGraphToVisioDocument,
  toggleVisioLayer,
  verifyVisioDocument,
  visioDocumentToPdfDocument,
  visioDocumentToSpecGraph,
  type SpecGraph,
  type VisioDocument,
  type VisioMasterKind,
  type VisioTemplateId
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export const VISIO_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_visio_create_or_inspect',
    description:
      'Create a verified Microsoft Visio (.vsdx OPC/OpenXML) diagram from one of 4 built-in templates (order_fulfillment_bpmn, cloud_microservices_arch, org_chart_hierarchy, blank_diagram), OR decode a binary .vsdx archive (base64) into an editable VisioDocument with live Lean 4 & OWL verification.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['order_fulfillment_bpmn', 'cloud_microservices_arch', 'org_chart_hierarchy', 'blank_diagram']
        },
        vsdxBase64: { type: 'string', description: 'Optional base64-encoded binary .vsdx OPC archive to decode & inspect.' },
        title: { type: 'string' }
      }
    }
  },
  {
    name: 'leanui_visio_edit_diagram',
    description:
      'Apply structural edits to a VisioDocument: add Visio stencil shapes (terminator, process, decision, subprocess, data_io, database, document, cloud, server, service, actor, swimlane, callout), connect shapes with orthogonal/curved/straight connectors, add pages, or toggle layers.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['order_fulfillment_bpmn', 'cloud_microservices_arch', 'org_chart_hierarchy', 'blank_diagram']
        },
        documentJson: { type: 'string' },
        operation: {
          type: 'string',
          enum: ['add_shape', 'connect_shapes', 'add_page', 'toggle_layer']
        },
        master: { type: 'string' },
        label: { type: 'string' },
        fromShapeId: { type: 'string' },
        toShapeId: { type: 'string' },
        layerId: { type: 'string' }
      },
      required: ['operation']
    }
  },
  {
    name: 'leanui_visio_verify_and_repair',
    description:
      'Verify a VisioDocument against all 10 formal Lean 4 + OPC .vsdx + OWL 2 theorems (OPC ZIP/XML soundness, unique pages, bounds safety, zero dangling connectors, zero self-loops, flow connectivity, decision branching >= 2, layer integrity, label completeness, OWL consistency), optionally run 1-click Auto-Repair, and return the complete 0-sorry Lean 4.14.0 spec.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['order_fulfillment_bpmn', 'cloud_microservices_arch', 'org_chart_hierarchy', 'blank_diagram']
        },
        documentJson: { type: 'string' },
        autoRepair: { type: 'boolean' },
        includeLean4: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_visio_export',
    description:
      'Export a VisioDocument to real binary Microsoft Visio OPC .vsdx (base64 + PKZIP/OPC inspection), vector SVG (.svg), real binary ISO 32000-1 PDF 1.7 (.pdf base64 + binary inspection), and/or W3C RDF Turtle (.ttl) process knowledge graph.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['order_fulfillment_bpmn', 'cloud_microservices_arch', 'org_chart_hierarchy', 'blank_diagram']
        },
        documentJson: { type: 'string' },
        pageIndex: { type: 'number' },
        includeVsdxBase64: { type: 'boolean' },
        includeSvg: { type: 'boolean' },
        includePdfBase64: { type: 'boolean' },
        includeTurtle: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_visio_sync_with_graph',
    description:
      '100% Bidirectional lossless sync between a VisioDocument and the active LeanUI SpecGraph (visio_to_graph projects pages, shapes, connectors & Lean 4 invariants into Studio Graph; graph_to_visio reconstructs the exact VisioDocument losslessly).',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['visio_to_graph', 'graph_to_visio'] },
        template: {
          type: 'string',
          enum: ['order_fulfillment_bpmn', 'cloud_microservices_arch', 'org_chart_hierarchy', 'blank_diagram']
        },
        documentJson: { type: 'string' }
      },
      required: ['direction']
    }
  }
];

function resolveVisioDoc(args: Record<string, unknown>): VisioDocument {
  if (typeof args.documentJson === 'string' && args.documentJson.trim()) {
    return JSON.parse(args.documentJson) as VisioDocument;
  }
  const tpl = (typeof args.template === 'string' ? args.template : 'order_fulfillment_bpmn') as VisioTemplateId;
  return createVisioDocumentFromTemplate(tpl);
}

export async function handleVisioStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: { getActiveGraph: () => SpecGraph; setActiveGraph: (g: SpecGraph) => void }
): Promise<{ content: Array<{ type: 'text'; text: string }> } | null> {
  if (name === 'leanui_visio_create_or_inspect') {
    const doc =
      typeof args.vsdxBase64 === 'string' && args.vsdxBase64.trim()
        ? decodeVsdxBytesToDocument(new Uint8Array(Buffer.from(args.vsdxBase64, 'base64')), typeof args.title === 'string' ? args.title : 'Imported.vsdx')
        : resolveVisioDoc(args);
    const report = verifyVisioDocument(doc);
    const bytes = encodeVisioDocumentToVsdxBytes(doc);
    const vsdxInspection = inspectVsdxBinary(bytes);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              id: doc.id,
              title: doc.title,
              pageNames: doc.pages.map((p) => p.name),
              stats: report.stats,
              provedCount: report.provedCount,
              ok: report.ok,
              vsdxInspection,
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

  if (name === 'leanui_visio_edit_diagram') {
    let doc = resolveVisioDoc(args);
    const op = String(args.operation || '');
    if (op === 'add_shape') {
      const master = (typeof args.master === 'string' ? args.master : 'process') as VisioMasterKind;
      doc = addVisioShape(doc, master, { label: typeof args.label === 'string' ? args.label : undefined });
    } else if (op === 'connect_shapes') {
      const pg = doc.pages[doc.activePageIndex];
      const fromId = typeof args.fromShapeId === 'string' ? args.fromShapeId : pg?.shapes[0]?.id || '';
      const toId = typeof args.toShapeId === 'string' ? args.toShapeId : pg?.shapes[1]?.id || '';
      if (fromId && toId) {
        doc = connectVisioShapes(doc, fromId, toId, typeof args.label === 'string' ? args.label : undefined);
      }
    } else if (op === 'add_page') {
      doc = addVisioPage(doc, typeof args.label === 'string' ? args.label : undefined);
    } else if (op === 'toggle_layer') {
      const lid = typeof args.layerId === 'string' ? args.layerId : doc.layers[0]?.id || '';
      if (lid) doc = toggleVisioLayer(doc, lid);
    }
    const report = verifyVisioDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              operation: op,
              selectedShapeId: doc.selectedShapeId,
              stats: report.stats,
              provedCount: report.provedCount,
              ok: report.ok,
              documentJson: JSON.stringify(doc)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_visio_verify_and_repair') {
    let doc = resolveVisioDoc(args);
    let fixes: string[] = [];
    if (args.autoRepair === true) {
      const res = autoRepairVisioDocument(doc);
      doc = res.document;
      fixes = res.fixes;
    }
    const report = verifyVisioDocument(doc);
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
              stats: report.stats,
              ontologySummary: report.ontology.summary,
              theorems: report.theorems.map((t) => ({ id: t.id, title: t.title, status: t.status, detail: t.detail })),
              ...(args.includeLean4 ? { lean4Spec: report.lean4Spec } : {}),
              documentJson: JSON.stringify(doc)
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_visio_export') {
    const doc = resolveVisioDoc(args);
    const pageIdx = typeof args.pageIndex === 'number' ? args.pageIndex : doc.activePageIndex;
    const vsdxBytes = encodeVisioDocumentToVsdxBytes(doc);
    const vsdxInspection = inspectVsdxBinary(vsdxBytes);
    const report = verifyVisioDocument(doc);
    const out: Record<string, unknown> = {
      title: doc.title,
      vsdxByteLength: vsdxBytes.length,
      vsdxInspection,
      provedCount: report.provedCount
    };
    if (args.includeVsdxBase64 !== false) {
      out.vsdxBase64 = Buffer.from(vsdxBytes).toString('base64');
    }
    if (args.includeSvg) {
      out.svg = renderVisioPageToSvg(doc, pageIdx, false);
    }
    if (args.includePdfBase64) {
      const pdfBytes = encodePdfDocumentToBytes(visioDocumentToPdfDocument(doc));
      out.pdfByteLength = pdfBytes.length;
      out.pdfInspection = inspectPdfBinary(pdfBytes);
      out.pdfBase64 = Buffer.from(pdfBytes).toString('base64');
    }
    if (args.includeTurtle) {
      out.rdfTurtle = report.ontology.rdfTurtle;
    }
    return { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] };
  }

  if (name === 'leanui_visio_sync_with_graph') {
    const dir = String(args.direction || 'visio_to_graph');
    if (dir === 'visio_to_graph') {
      const doc = resolveVisioDoc(args);
      const graph = visioDocumentToSpecGraph(doc);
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
                edgeCount: graph.edges.length
              },
              null,
              2
            )
          }
        ]
      };
    } else {
      const doc = specGraphToVisioDocument(ctx.getActiveGraph());
      const report = verifyVisioDocument(doc);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                direction: dir,
                title: doc.title,
                stats: report.stats,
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
  }

  return null;
}
