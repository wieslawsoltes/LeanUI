/**
 * Rule 11 MCP Parity Tools for 2D/3D AutoCAD-Class CAD (DXF/DWG + Destructive Commands + Lean 4)
 * AND the Reusable Graph-Based Semantic OWL 2 RL / SHACL Ontology Engine (CAD + Entire LeanUI Core Graph)!
 */
import {
  analyzeCadOntology,
  analyzeSpecGraphOntology,
  autoRepairCadDocument,
  cadDocumentToSpecGraph,
  createCadDocumentFromTemplate,
  executeCadCommand,
  exportCadToDwg,
  exportCadToDxf,
  importDwgToCad,
  importDxfToCad,
  inspectDwgHeader,
  queryKnowledgeGraph,
  specGraphToCadDocument,
  verifyCadDocument,
  type CadDocument,
  type CadTemplateId,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export interface CadOntologyMcpContext {
  getActiveGraph: () => SpecGraph;
  setActiveGraph?: (graph: SpecGraph) => void;
}

let activeCadDoc: CadDocument = createCadDocumentFromTemplate('mechanical_bracket_3d');

export const CAD_ONTOLOGY_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_cad_create_or_load',
    description:
      'Create a formally verified 2D/3D CAD document from 4 built-in AutoCAD templates (mechanical_bracket_3d, architectural_floorplan_2d, gear_assembly_3d, blank_drawing) or sync directly from the active LeanUI SpecGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['mechanical_bracket_3d', 'architectural_floorplan_2d', 'gear_assembly_3d', 'blank_drawing'],
          description: 'CAD template to load (default: mechanical_bracket_3d).'
        },
        fromGraph: {
          type: 'boolean',
          description: 'If true, round-trip load or synthesize the CAD document from the active SpecGraph.'
        }
      }
    }
  },
  {
    name: 'leanui_cad_command_and_edit',
    description:
      'Execute AutoCAD destructive & parametric commands on the active 2D/3D CAD drawing (LINE, CIRCLE, RECT, BOX, CYL, SPHERE, EXTRUDE, FILLET, OFFSET, TRIM, EXPLODE, ERASE, UNDO, REDO) or sync the CAD + Ontology DAG into SpecGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'AutoCAD command line string (e.g., "BOX 0,0,0 50 40 25", "FILLET 8", "EXTRUDE 24", "EXPLODE").'
        },
        syncToGraph: {
          type: 'boolean',
          description: 'If true, sync the CAD document into the active LeanUI SpecGraph.'
        }
      }
    }
  },
  {
    name: 'leanui_cad_dxf_dwg_interop',
    description:
      'Full AutoCAD ASCII DXF (R12–R2018 / AC1032) and Binary DWG (AC1015–AC1032) export, import, and binary header/CRC-32 inspection.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['export_dxf', 'import_dxf', 'export_dwg', 'import_dwg', 'inspect_dwg'],
          description: 'DXF/DWG interop operation.'
        },
        dxfText: { type: 'string', description: 'For import_dxf: ASCII DXF text payload.' },
        dwgBase64: { type: 'string', description: 'For import_dwg / inspect_dwg: base64-encoded binary DWG.' },
        includePayload: { type: 'boolean', description: 'Include full DXF text or DWG base64 in structuredContent.' }
      },
      required: ['action']
    }
  },
  {
    name: 'leanui_cad_verify_lean4',
    description:
      'Run all 10 formal Lean 4 CAD + OWL 2 Ontology verification theorems (DAG acyclicity, finite 3D coordinates, positive 3D B-Rep volume, closed layer table, resolved BLOCK/INSERT refs, dimension consistency, DXF/DWG AC1032 compliance, non-degenerate sketches, OWL consistency & SHACL constraints), optionally auto-repair, and return sorry-free .lean spec.',
    inputSchema: {
      type: 'object',
      properties: {
        autoRepair: { type: 'boolean', description: 'Run deterministic 1-click Auto-Repair before final verification.' }
      }
    }
  },
  {
    name: 'leanui_ontology_analyze_graph',
    description:
      'Run the reusable OWL 2 RL / RDFS / SHACL Semantic & Ontology Reasoner on EITHER the active LeanUI Core SpecGraph (`scope="core_graph"`) OR the active 2D/3D CAD Knowledge Graph (`scope="cad"`). Returns inferred triple counts, class hierarchy metrics, centrality, contradictions, SHACL violations & Lean 4 ontology spec.',
    inputSchema: {
      type: 'object',
      properties: {
        scope: {
          type: 'string',
          enum: ['core_graph', 'cad'],
          description: 'Target graph to reason over (default: core_graph).'
        }
      }
    }
  },
  {
    name: 'leanui_ontology_query_and_export',
    description:
      'Execute SPARQL-style triple pattern queries over the inferred Semantic Knowledge Graph (Core SpecGraph or CAD) and export W3C RDF Turtle (.ttl) and JSON-LD.',
    inputSchema: {
      type: 'object',
      properties: {
        scope: { type: 'string', enum: ['core_graph', 'cad'], description: 'Target knowledge graph (default: core_graph).' },
        subject: { type: 'string', description: 'Optional subject IRI substring filter.' },
        predicate: { type: 'string', description: 'Optional predicate IRI substring filter (e.g. dependsOn, matesWith, partOf).' },
        object: { type: 'string', description: 'Optional object IRI substring filter.' },
        classIri: { type: 'string', description: 'Optional OWL class IRI filter (e.g. leanui:State, cad:StructuralMember).' },
        includeInferred: { type: 'boolean', description: 'Include RDFS/OWL inferred triples (default: true).' }
      }
    }
  }
];

export async function handleCadOntologyMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: CadOntologyMcpContext
): Promise<{ content: Array<{ type: 'text'; text: string }>; structuredContent: Record<string, unknown> } | null> {
  if (name === 'leanui_cad_create_or_load') {
    if (args.fromGraph) {
      activeCadDoc = specGraphToCadDocument(ctx.getActiveGraph());
    } else {
      const tpl = String(args.template || 'mechanical_bracket_3d') as CadTemplateId;
      activeCadDoc = createCadDocumentFromTemplate(tpl);
    }
    const report = verifyCadDocument(activeCadDoc);
    return {
      content: [
        {
          type: 'text',
          text: `Loaded CAD "${activeCadDoc.title}" (${activeCadDoc.dxfVersion}, ${activeCadDoc.layers.length} layers, ${activeCadDoc.entities.length} entities, ${report.totalVolumeMm3} ${activeCadDoc.units}³) — ${report.summary}.`
        }
      ],
      structuredContent: {
        id: activeCadDoc.id,
        title: activeCadDoc.title,
        units: activeCadDoc.units,
        dxfVersion: activeCadDoc.dxfVersion,
        layerCount: activeCadDoc.layers.length,
        entityCount: activeCadDoc.entities.length,
        totalVolumeMm3: report.totalVolumeMm3,
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems, summary: report.summary }
      }
    };
  }

  if (name === 'leanui_cad_command_and_edit') {
    let output = '';
    if (typeof args.command === 'string' && args.command.trim()) {
      const res = executeCadCommand(activeCadDoc, args.command);
      activeCadDoc = res.doc;
      output = res.output;
    }
    if (args.syncToGraph) {
      const g = cadDocumentToSpecGraph(activeCadDoc);
      ctx.setActiveGraph?.(g);
      output = `${output ? `${output} · ` : ''}Synced to SpecGraph (${g.nodes.length}n/${g.edges.length}e)`;
    }
    const report = verifyCadDocument(activeCadDoc);
    return {
      content: [{ type: 'text', text: `${output || 'No-op'} — ${report.summary}` }],
      structuredContent: {
        output,
        entityCount: activeCadDoc.entities.length,
        selectedIds: activeCadDoc.selectedIds,
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems }
      }
    };
  }

  if (name === 'leanui_cad_dxf_dwg_interop') {
    const action = String(args.action || 'export_dxf');
    if (action === 'export_dxf') {
      const dxf = exportCadToDxf(activeCadDoc);
      return {
        content: [{ type: 'text', text: `Exported ASCII DXF (${activeCadDoc.dxfVersion}, ${dxf.length} chars).` }],
        structuredContent: {
          version: activeCadDoc.dxfVersion,
          dxfLength: dxf.length,
          dxf: args.includePayload !== false ? dxf : undefined
        }
      };
    }
    if (action === 'import_dxf') {
      activeCadDoc = importDxfToCad(String(args.dxfText || ''), 'MCP Imported DXF');
      const report = verifyCadDocument(activeCadDoc);
      return {
        content: [{ type: 'text', text: `Imported DXF (${activeCadDoc.entities.length} entities, ${activeCadDoc.layers.length} layers) — ${report.summary}` }],
        structuredContent: { entityCount: activeCadDoc.entities.length, layerCount: activeCadDoc.layers.length, ok: report.ok }
      };
    }
    if (action === 'export_dwg') {
      const bytes = exportCadToDwg(activeCadDoc);
      const hdr = inspectDwgHeader(bytes);
      return {
        content: [{ type: 'text', text: `Exported Binary DWG (${hdr.versionCode} · ${hdr.versionLabel}, ${bytes.length} bytes, CRC32:${hdr.crc32Hex}).` }],
        structuredContent: {
          header: hdr,
          dwgBase64: args.includePayload ? Buffer.from(bytes).toString('base64') : undefined
        }
      };
    }
    if (action === 'import_dwg' || action === 'inspect_dwg') {
      const bytes = new Uint8Array(Buffer.from(String(args.dwgBase64 || ''), 'base64'));
      const hdr = inspectDwgHeader(bytes);
      if (action === 'import_dwg') {
        activeCadDoc = importDwgToCad(bytes, 'MCP Imported DWG');
      }
      return {
        content: [{ type: 'text', text: `${action}: ${hdr.versionCode} (${hdr.versionLabel}), valid=${hdr.valid}, crcValid=${hdr.crcValid}.` }],
        structuredContent: { header: hdr, entityCount: activeCadDoc.entities.length }
      };
    }
  }

  if (name === 'leanui_cad_verify_lean4') {
    let repairsApplied: string[] = [];
    if (args.autoRepair) {
      const res = autoRepairCadDocument(activeCadDoc);
      activeCadDoc = res.doc;
      repairsApplied = res.repairsApplied;
    }
    const report = verifyCadDocument(activeCadDoc);
    return {
      content: [{ type: 'text', text: `${report.summary}${repairsApplied.length > 0 ? ` (${repairsApplied.length} repairs)` : ''}` }],
      structuredContent: {
        ok: report.ok,
        provedCount: report.provedCount,
        totalTheorems: report.totalTheorems,
        totalVolumeMm3: report.totalVolumeMm3,
        totalSurfaceAreaMm2: report.totalSurfaceAreaMm2,
        repairsApplied,
        theorems: report.theorems,
        lean4Spec: report.lean4Spec
      }
    };
  }

  if (name === 'leanui_ontology_analyze_graph') {
    const scope = args.scope === 'cad' ? 'cad' : 'core_graph';
    const report = scope === 'cad' ? analyzeCadOntology(activeCadDoc) : analyzeSpecGraphOntology(ctx.getActiveGraph());
    return {
      content: [{ type: 'text', text: `[${scope}] ${report.summary}` }],
      structuredContent: {
        scope,
        consistencyOk: report.consistencyOk,
        individualCount: report.individualCount,
        explicitTripleCount: report.explicitTripleCount,
        inferredTripleCount: report.inferredTripleCount,
        totalTripleCount: report.totalTripleCount,
        contradictions: report.contradictions,
        violations: report.violations,
        classMetrics: report.classMetrics,
        topCentralIndividuals: report.topCentralIndividuals,
        lean4OntologySpec: report.lean4OntologySpec
      }
    };
  }

  if (name === 'leanui_ontology_query_and_export') {
    const scope = args.scope === 'cad' ? 'cad' : 'core_graph';
    const report = scope === 'cad' ? analyzeCadOntology(activeCadDoc) : analyzeSpecGraphOntology(ctx.getActiveGraph());
    const matches = queryKnowledgeGraph(report.graph, {
      subject: args.subject ? String(args.subject) : undefined,
      predicate: args.predicate ? String(args.predicate) : undefined,
      object: args.object ? String(args.object) : undefined,
      classIri: args.classIri ? String(args.classIri) : undefined,
      includeInferred: args.includeInferred !== false
    });
    return {
      content: [{ type: 'text', text: `[${scope}] Query matched ${matches.length} triple(s); exported RDF Turtle & JSON-LD.` }],
      structuredContent: {
        scope,
        matchCount: matches.length,
        matches: matches.slice(0, 60),
        rdfTurtle: report.rdfTurtle,
        jsonLd: report.jsonLd
      }
    };
  }

  return null;
}
