/**
 * Rule 11 MCP Parity: 5 Dedicated Dual-Mode Markdown Studio Tools
 * (Total MCP Server Tool Count: 130 -> 135)
 */
import {
  addMarkdownBlock,
  autoRepairMarkdownDocument,
  createMarkdownDocumentFromTemplate,
  encodePdfDocumentToBytes,
  inspectPdfBinary,
  markdownDocumentToPdfDocument,
  markdownDocumentToSpecGraph,
  parseMarkdownToDocument,
  renderMarkdownToHtml,
  serializeMarkdownDocument,
  slugifyMarkdownHeading,
  specGraphToMarkdownDocument,
  toggleMarkdownTransform,
  toggleTaskListItem,
  uid,
  verifyMarkdownDocument,
  type MarkdownDocument,
  type MarkdownTemplateId,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export const MARKDOWN_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_markdown_create_or_parse',
    description:
      'Create a verified GFM Markdown document from one of 4 built-in templates (architecture_rfc, api_reference_doc, release_changelog, blank_markdown) OR parse raw CommonMark/GFM Markdown source (with YAML frontmatter, tables, callouts, mermaid, math & footnotes) into a structured MarkdownDocument.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['architecture_rfc', 'api_reference_doc', 'release_changelog', 'blank_markdown']
        },
        markdownSource: { type: 'string', description: 'Optional raw .md content to parse into an editable MarkdownDocument.' },
        docId: { type: 'string' }
      }
    }
  },
  {
    name: 'leanui_markdown_edit_document',
    description:
      'Apply non-destructive or structural edits to a MarkdownDocument: insert heading/paragraph/code/callout/table/mermaid/math blocks, toggle GFM task checkboxes, or toggle non-destructive publishing transforms (auto_toc, number_headings, reading_time_banner, link_footer_index).',
    inputSchema: {
      type: 'object',
      properties: {
        template: { type: 'string', enum: ['architecture_rfc', 'api_reference_doc', 'release_changelog', 'blank_markdown'] },
        documentJson: { type: 'string' },
        operation: {
          type: 'string',
          enum: ['add_heading', 'add_paragraph', 'add_code', 'add_callout', 'toggle_task', 'toggle_transform']
        },
        text: { type: 'string' },
        level: { type: 'number' },
        language: { type: 'string' },
        transformKind: { type: 'string', enum: ['auto_toc', 'number_headings', 'reading_time_banner', 'strip_drafts', 'link_footer_index'] }
      },
      required: ['operation']
    }
  },
  {
    name: 'leanui_markdown_verify_and_repair',
    description:
      'Verify a MarkdownDocument against all 10 formal Lean 4 + OWL 2/SHACL theorems (frontmatter, single H1, monotonic heading hierarchy, unique slugs, image alt-text, valid internal anchors/footnotes, XSS-safe URLs, tagged code fences, rectangular GFM tables, OWL consistency), optionally run 1-click Auto-Repair, and return the complete Lean 4 specification.',
    inputSchema: {
      type: 'object',
      properties: {
        template: { type: 'string', enum: ['architecture_rfc', 'api_reference_doc', 'release_changelog', 'blank_markdown'] },
        documentJson: { type: 'string' },
        autoRepair: { type: 'boolean' },
        includeLean4: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_markdown_export',
    description:
      'Export a MarkdownDocument to lossless CommonMark+GFM (.md), XSS-safe standalone HTML5 (.html), real binary ISO 32000-1 PDF 1.7 (.pdf base64 + binary inspection), and/or W3C RDF Turtle (.ttl).',
    inputSchema: {
      type: 'object',
      properties: {
        template: { type: 'string', enum: ['architecture_rfc', 'api_reference_doc', 'release_changelog', 'blank_markdown'] },
        documentJson: { type: 'string' },
        includeHtml: { type: 'boolean' },
        includePdfBase64: { type: 'boolean' },
        includeTurtle: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_markdown_sync_with_graph',
    description:
      '100% Bidirectional sync between a MarkdownDocument and the active LeanUI SpecGraph (markdown_to_graph projects headings, blocks, transforms & Lean 4 invariants into Studio Graph; graph_to_markdown reconstructs the exact MarkdownDocument losslessly).',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['markdown_to_graph', 'graph_to_markdown'] },
        template: { type: 'string', enum: ['architecture_rfc', 'api_reference_doc', 'release_changelog', 'blank_markdown'] },
        documentJson: { type: 'string' }
      },
      required: ['direction']
    }
  }
];

function resolveMdDoc(args: Record<string, unknown>): MarkdownDocument {
  if (typeof args.documentJson === 'string' && args.documentJson.trim()) {
    return JSON.parse(args.documentJson) as MarkdownDocument;
  }
  const tpl = (typeof args.template === 'string' ? args.template : 'architecture_rfc') as MarkdownTemplateId;
  return createMarkdownDocumentFromTemplate(tpl);
}

export async function handleMarkdownStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: { getActiveGraph: () => SpecGraph; setActiveGraph: (g: SpecGraph) => void }
): Promise<{ content: Array<{ type: 'text'; text: string }> } | null> {
  if (name === 'leanui_markdown_create_or_parse') {
    const doc =
      typeof args.markdownSource === 'string' && args.markdownSource.trim()
        ? parseMarkdownToDocument(args.markdownSource, typeof args.docId === 'string' ? args.docId : 'md_mcp_parsed')
        : resolveMdDoc(args);
    const report = verifyMarkdownDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              id: doc.id,
              title: doc.frontmatter.title,
              blockCount: doc.blocks.length,
              stats: report.stats,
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

  if (name === 'leanui_markdown_edit_document') {
    let doc = resolveMdDoc(args);
    const op = String(args.operation || '');
    if (op === 'add_heading') {
      const text = typeof args.text === 'string' ? args.text : 'New Section';
      const level = Math.max(2, Math.min(6, Number(args.level) || 2)) as 2 | 3 | 4 | 5 | 6;
      doc = addMarkdownBlock(doc, { id: uid('hd'), kind: 'heading', level, text, slug: slugifyMarkdownHeading(text) });
    } else if (op === 'add_paragraph') {
      doc = addMarkdownBlock(doc, { id: uid('p'), kind: 'paragraph', text: typeof args.text === 'string' ? args.text : 'Added via MCP.' });
    } else if (op === 'add_code') {
      doc = addMarkdownBlock(doc, {
        id: uid('cod'),
        kind: 'code_fence',
        language: typeof args.language === 'string' ? args.language : 'typescript',
        code: typeof args.text === 'string' ? args.text : 'export const ok = true;'
      });
    } else if (op === 'add_callout') {
      doc = addMarkdownBlock(doc, {
        id: uid('bq'),
        kind: 'blockquote',
        callout: 'NOTE',
        text: typeof args.text === 'string' ? args.text : 'Verified note.'
      });
    } else if (op === 'toggle_task') {
      const lst = doc.blocks.find((b) => b.kind === 'list' && b.items.some((i) => i.checked !== undefined));
      if (lst) doc = toggleTaskListItem(doc, lst.id, 0);
    } else if (op === 'toggle_transform') {
      const kind = String(args.transformKind || 'number_headings');
      const tr = doc.transforms.find((t) => t.kind === kind);
      if (tr) doc = toggleMarkdownTransform(doc, tr.id);
    }

    const report = verifyMarkdownDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              operation: op,
              blockCount: doc.blocks.length,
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

  if (name === 'leanui_markdown_verify_and_repair') {
    let doc = resolveMdDoc(args);
    let fixes: string[] = [];
    if (args.autoRepair === true) {
      const res = autoRepairMarkdownDocument(doc);
      doc = res.doc;
      fixes = res.fixes;
    }
    const report = verifyMarkdownDocument(doc);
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

  if (name === 'leanui_markdown_export') {
    const doc = resolveMdDoc(args);
    const markdown = serializeMarkdownDocument(doc);
    const report = verifyMarkdownDocument(doc);
    let pdfBase64: string | undefined;
    let pdfInspection: ReturnType<typeof inspectPdfBinary> | undefined;
    if (args.includePdfBase64) {
      const pdfDoc = markdownDocumentToPdfDocument(doc);
      const bytes = encodePdfDocumentToBytes(pdfDoc);
      pdfBase64 = Buffer.from(bytes).toString('base64');
      pdfInspection = inspectPdfBinary(bytes);
    }
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              filename: `${doc.id || 'document'}.md`,
              provedCount: report.provedCount,
              markdown,
              html: args.includeHtml ? renderMarkdownToHtml(doc, { standalone: true }) : undefined,
              pdfInspection,
              pdfBase64,
              rdfTurtle: args.includeTurtle ? report.ontology.rdfTurtle : undefined
            },
            null,
            2
          )
        }
      ]
    };
  }

  if (name === 'leanui_markdown_sync_with_graph') {
    const dir = String(args.direction || 'markdown_to_graph');
    if (dir === 'markdown_to_graph') {
      const doc = resolveMdDoc(args);
      const graph = markdownDocumentToSpecGraph(doc);
      ctx.setActiveGraph(graph);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                direction: 'markdown_to_graph',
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
    const doc = specGraphToMarkdownDocument(graph);
    const report = verifyMarkdownDocument(doc);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              direction: 'graph_to_markdown',
              id: doc.id,
              title: doc.frontmatter.title,
              blockCount: doc.blocks.length,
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
