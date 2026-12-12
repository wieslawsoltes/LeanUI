/**
 * Rule 11 MCP Parity: 5 Dedicated Dual-Mode HTML5 & Semantic Web Studio Tools
 * (Total MCP Server Tool Count: 140 -> 145)
 */
import {
  autoRepairHtmlDocument,
  createHtmlDocumentFromTemplate,
  createSemanticElementPreset,
  encodePdfDocumentToBytes,
  htmlDocumentToPdfDocument,
  htmlDocumentToSpecGraph,
  insertHtmlElement,
  inspectPdfBinary,
  parseHtmlToDocument,
  serializeCssRules,
  serializeHtmlDocument,
  specGraphToHtmlDocument,
  toggleHtmlTransform,
  updateHtmlElement,
  updateHtmlHead,
  verifyHtmlDocument,
  type HtmlDocument,
  type HtmlTemplateId,
  type HtmlTransformKind,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export const HTML_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_html_create_or_parse',
    description:
      'Create a WCAG 2.2 AA & Lean 4 verified HTML5 document from one of 4 built-in templates (saas_landing_page, semantic_docs_portal, interactive_dashboard_app, blank_html5), OR parse raw HTML5+CSS3 source into a structured editable HtmlDocument.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['saas_landing_page', 'semantic_docs_portal', 'interactive_dashboard_app', 'blank_html5']
        },
        htmlSource: { type: 'string', description: 'Optional raw .html source to parse into an editable HtmlDocument.' },
        docId: { type: 'string' }
      }
    }
  },
  {
    name: 'leanui_html_edit_document',
    description:
      'Apply DOM, metadata, or non-destructive publishing transform edits to an HtmlDocument: insert semantic elements (header/nav/section/h2/p/button/a/img/form/details/table/footer), update element text/attrs, update <head> title/lang, or toggle publishing FX (add_skip_link, inject_csp_meta, enforce_lazy_images, minify_output).',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['saas_landing_page', 'semantic_docs_portal', 'interactive_dashboard_app', 'blank_html5']
        },
        documentJson: { type: 'string' },
        operation: {
          type: 'string',
          enum: ['insert_element', 'update_element', 'update_head', 'toggle_transform']
        },
        elementKind: { type: 'string' },
        parentId: { type: 'string' },
        nodeId: { type: 'string' },
        text: { type: 'string' },
        title: { type: 'string' },
        lang: { type: 'string' },
        transformKind: { type: 'string', enum: ['add_skip_link', 'inject_csp_meta', 'enforce_lazy_images', 'minify_output'] }
      },
      required: ['operation']
    }
  },
  {
    name: 'leanui_html_verify_and_repair',
    description:
      'Verify an HtmlDocument against all 10 formal Lean 4 + WCAG 2.2 AA + XSS + OWL 2 theorems (doctype/lang/viewport, well-formed DOM & unique IDs, single <main> + landmarks, single <h1> monotonic headings, img alt text, accessible interactive labels & tab order, zero-XSS security, valid internal #id anchors, valid CSS3 rules, OWL 2 consistency), optionally run 1-click Auto-Repair, and return the complete 0-sorry Lean 4.14.0 spec.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['saas_landing_page', 'semantic_docs_portal', 'interactive_dashboard_app', 'blank_html5']
        },
        documentJson: { type: 'string' },
        autoRepair: { type: 'boolean' },
        includeLean4: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_html_export',
    description:
      'Export an HtmlDocument to standalone HTML5 (.html), CSS3 stylesheet (.css), real binary ISO 32000-1 PDF 1.7 (.pdf base64 + binary inspection), and/or W3C RDF Turtle (.ttl) DOM knowledge graph.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['saas_landing_page', 'semantic_docs_portal', 'interactive_dashboard_app', 'blank_html5']
        },
        documentJson: { type: 'string' },
        includeCss: { type: 'boolean' },
        includePdfBase64: { type: 'boolean' },
        includeTurtle: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_html_sync_with_graph',
    description:
      '100% Bidirectional lossless sync between an HtmlDocument and the active LeanUI SpecGraph (html_to_graph projects DOM landmarks, headings, interactive controls & Lean 4 invariants into Studio Graph; graph_to_html reconstructs the exact HtmlDocument losslessly).',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['html_to_graph', 'graph_to_html'] },
        template: {
          type: 'string',
          enum: ['saas_landing_page', 'semantic_docs_portal', 'interactive_dashboard_app', 'blank_html5']
        },
        documentJson: { type: 'string' }
      },
      required: ['direction']
    }
  }
];

function resolveHtmlDoc(args: Record<string, unknown>): HtmlDocument {
  if (typeof args.documentJson === 'string' && args.documentJson.trim()) {
    return JSON.parse(args.documentJson) as HtmlDocument;
  }
  const tpl = (typeof args.template === 'string' ? args.template : 'saas_landing_page') as HtmlTemplateId;
  return createHtmlDocumentFromTemplate(tpl);
}

export async function handleHtmlStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: { getActiveGraph: () => SpecGraph; setActiveGraph: (g: SpecGraph) => void }
): Promise<{ content: Array<{ type: 'text'; text: string }> } | null> {
  if (name === 'leanui_html_create_or_parse') {
    const doc =
      typeof args.htmlSource === 'string' && args.htmlSource.trim()
        ? parseHtmlToDocument(args.htmlSource, typeof args.docId === 'string' ? args.docId : 'html_mcp_parsed')
        : resolveHtmlDoc(args);
    const report = verifyHtmlDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              id: doc.id,
              title: doc.head.title,
              lang: doc.head.lang,
              stats: report.stats,
              provedCount: report.provedCount,
              ok: report.ok,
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

  if (name === 'leanui_html_edit_document') {
    let doc = resolveHtmlDoc(args);
    const op = String(args.operation || '');
    if (op === 'insert_element') {
      const preset = createSemanticElementPreset(typeof args.elementKind === 'string' ? args.elementKind : 'section');
      if (typeof args.text === 'string' && args.text.trim()) preset.text = args.text;
      doc = insertHtmlElement(doc, typeof args.parentId === 'string' ? args.parentId : 'el_main', preset);
    } else if (op === 'update_element') {
      const nid = typeof args.nodeId === 'string' ? args.nodeId : doc.selectedNodeId || 'el_h1';
      doc = updateHtmlElement(doc, nid, { text: typeof args.text === 'string' ? args.text : undefined });
    } else if (op === 'update_head') {
      doc = updateHtmlHead(doc, {
        ...(typeof args.title === 'string' ? { title: args.title } : {}),
        ...(typeof args.lang === 'string' ? { lang: args.lang } : {})
      });
    } else if (op === 'toggle_transform') {
      const kind = (typeof args.transformKind === 'string' ? args.transformKind : 'inject_csp_meta') as HtmlTransformKind;
      doc = toggleHtmlTransform(doc, kind);
    }
    const report = verifyHtmlDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              operation: op,
              title: doc.head.title,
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

  if (name === 'leanui_html_verify_and_repair') {
    let doc = resolveHtmlDoc(args);
    let fixes: string[] = [];
    if (args.autoRepair === true) {
      const res = autoRepairHtmlDocument(doc);
      doc = res.document;
      fixes = res.fixes;
    }
    const report = verifyHtmlDocument(doc);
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

  if (name === 'leanui_html_export') {
    const doc = resolveHtmlDoc(args);
    const html = serializeHtmlDocument(doc);
    const report = verifyHtmlDocument(doc);
    const out: Record<string, unknown> = {
      title: doc.head.title,
      html,
      htmlByteLength: report.stats.htmlByteLength,
      provedCount: report.provedCount
    };
    if (args.includeCss) {
      out.css = serializeCssRules(doc.cssRules);
    }
    if (args.includePdfBase64) {
      const pdfBytes = encodePdfDocumentToBytes(htmlDocumentToPdfDocument(doc));
      out.pdfByteLength = pdfBytes.length;
      out.pdfInspection = inspectPdfBinary(pdfBytes);
      out.pdfBase64 = Buffer.from(pdfBytes).toString('base64');
    }
    if (args.includeTurtle) {
      out.rdfTurtle = report.ontology.rdfTurtle;
    }
    return { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] };
  }

  if (name === 'leanui_html_sync_with_graph') {
    const dir = String(args.direction || 'html_to_graph');
    if (dir === 'html_to_graph') {
      const doc = resolveHtmlDoc(args);
      const graph = htmlDocumentToSpecGraph(doc);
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
      const doc = specGraphToHtmlDocument(ctx.getActiveGraph());
      const report = verifyHtmlDocument(doc);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                direction: dir,
                title: doc.head.title,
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
