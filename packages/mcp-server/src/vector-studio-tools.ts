/**
 * Rule 11 MCP Parity Tools for the Reusable Vector Graphics Studio Engine
 * (Dual-Mode Procedural Graph <-> WYSIWYG, 9 Non-Destructive Modifiers, Live Booleans & 10 Lean 4 Proofs).
 */
import {
  addModifierToNode,
  addVectorNode,
  autoRepairVectorDocument,
  convertNodeToCurves,
  createLiveBooleanOp,
  createVectorDocumentFromTemplate,
  defaultStroke,
  defaultTransform,
  evaluateVectorDocument,
  renderVectorDocumentToSvg,
  specGraphToVectorDocument,
  uid,
  vectorDocumentToSpecGraph,
  verifyVectorDocument,
  type SpecGraph,
  type VectorBooleanOpKind,
  type VectorDocument,
  type VectorModifierKind,
  type VectorNode,
  type VectorTemplateId
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export interface VectorStudioMcpContext {
  getActiveGraph: () => SpecGraph;
  setActiveGraph?: (graph: SpecGraph) => void;
}

let activeVectorDoc: VectorDocument = createVectorDocumentFromTemplate('emblem_badge');

export const VECTOR_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_vector_create_or_load',
    description:
      'Create a formally verified VectorDocument from one of 4 built-in templates (emblem_badge, ui_icon_pack, technical_diagram, blank_artboard) or import/sync directly from the active LeanUI SpecGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['emblem_badge', 'ui_icon_pack', 'technical_diagram', 'blank_artboard'],
          description: 'Built-in verified vector template to load (default: emblem_badge).'
        },
        fromGraph: {
          type: 'boolean',
          description: 'If true, synthesize or round-trip load the VectorDocument from the active SpecGraph.'
        }
      }
    }
  },
  {
    name: 'leanui_vector_edit_and_modify',
    description:
      'Perform non-destructive Illustrator/CorelDRAW operations on the active VectorDocument: add parametric shapes, stack any of 9 live modifiers, create live Boolean Pathfinder operations, convert to cubic Bézier curves, or sync the procedural Vector DAG back to SpecGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['add_shape', 'add_modifier', 'boolean_op', 'convert_to_curves', 'sync_to_graph'],
          description: 'Vector editing action to perform.'
        },
        shapeKind: {
          type: 'string',
          enum: ['rect', 'ellipse', 'polygon', 'star', 'line', 'text'],
          description: 'For add_shape: parametric vector shape kind.'
        },
        name: { type: 'string', description: 'Optional shape name or text content.' },
        nodeId: { type: 'string', description: 'Target node ID for add_modifier or convert_to_curves.' },
        modifierKind: {
          type: 'string',
          enum: [
            'offset_path',
            'round_corners',
            'zig_zag',
            'mirror_symmetry',
            'linear_array',
            'radial_array',
            'pucker_bloat',
            'drop_shadow',
            'gaussian_blur'
          ],
          description: 'For add_modifier: live non-destructive modifier kind.'
        },
        amount: { type: 'number', description: 'Optional modifier amount.' },
        count: { type: 'number', description: 'Optional modifier clone/frequency count.' },
        booleanOp: {
          type: 'string',
          enum: ['union', 'subtract', 'intersect', 'exclude'],
          description: 'For boolean_op: live Boolean Pathfinder operator.'
        },
        operandIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'For boolean_op: 2+ source node IDs.'
        }
      },
      required: ['action']
    }
  },
  {
    name: 'leanui_vector_verify_lean4',
    description:
      'Run all 10 formal Lean 4 geometric verification theorems (DAG acyclicity, Bézier finiteness, G¹ smooth tangent collinearity, non-zero contour area, invertible affine matrices, artboard bounds, Boolean arity, bounded modifiers, WCAG contrast, layer closure), optionally auto-repair, and return the sorry-free .lean spec.',
    inputSchema: {
      type: 'object',
      properties: {
        autoRepair: {
          type: 'boolean',
          description: 'If true, run deterministic 1-click Auto-Repair before final verification.'
        }
      }
    }
  },
  {
    name: 'leanui_vector_export_svg',
    description:
      'Compile the active VectorDocument into a clean standalone SVG 1.1 document along with evaluated bounding boxes and bidirectional SpecGraph projection stats.',
    inputSchema: {
      type: 'object',
      properties: {
        includeArtboardBg: {
          type: 'boolean',
          description: 'Whether to include the artboard background rectangle (default: true).'
        }
      }
    }
  }
];

export async function handleVectorStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: VectorStudioMcpContext
): Promise<{ content: Array<{ type: 'text'; text: string }>; structuredContent: Record<string, unknown> } | null> {
  if (name === 'leanui_vector_create_or_load') {
    if (args.fromGraph) {
      activeVectorDoc = specGraphToVectorDocument(ctx.getActiveGraph());
    } else {
      const tpl = (String(args.template || 'emblem_badge') as VectorTemplateId);
      activeVectorDoc = createVectorDocumentFromTemplate(tpl);
    }
    const report = verifyVectorDocument(activeVectorDoc);
    return {
      content: [
        {
          type: 'text',
          text: `Loaded VectorDocument "${activeVectorDoc.title}" (${activeVectorDoc.layers.length} layers, ${activeVectorDoc.nodes.length} shapes) — ${report.summary}.`
        }
      ],
      structuredContent: {
        id: activeVectorDoc.id,
        title: activeVectorDoc.title,
        artboard: activeVectorDoc.artboard,
        layerCount: activeVectorDoc.layers.length,
        nodeCount: activeVectorDoc.nodes.length,
        nodeIds: activeVectorDoc.nodes.map((n) => ({ id: n.id, kind: n.kind, name: n.name })),
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems, summary: report.summary }
      }
    };
  }

  if (name === 'leanui_vector_edit_and_modify') {
    const action = String(args.action || '');
    let detail = '';
    let createdNodeId: string | undefined;

    if (action === 'add_shape') {
      const shapeKind = String(args.shapeKind || 'rect');
      const id = uid('vec');
      createdNodeId = id;
      const base = {
        id,
        layerId: activeVectorDoc.activeLayerId || activeVectorDoc.layers[0]?.id || 'layer_main',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal' as const,
        fill: { kind: 'solid' as const, color: '#2563eb', opacity: 0.9 },
        stroke: defaultStroke('#0f172a', 2),
        transform: defaultTransform(),
        modifiers: []
      };
      let node: VectorNode;
      if (shapeKind === 'ellipse') {
        node = { ...base, kind: 'ellipse', name: String(args.name || 'MCP Ellipse'), cx: 400, cy: 270, rx: 72, ry: 54 };
      } else if (shapeKind === 'polygon') {
        node = { ...base, kind: 'polygon', name: String(args.name || 'MCP Hexagon'), cx: 400, cy: 270, radius: 68, sides: 6 };
      } else if (shapeKind === 'star') {
        node = { ...base, kind: 'star', name: String(args.name || 'MCP Star'), cx: 400, cy: 270, outerRadius: 68, innerRadius: 30, points: 5 };
      } else if (shapeKind === 'line') {
        node = { ...base, kind: 'line', name: String(args.name || 'MCP Line'), fill: { kind: 'none' }, x1: 200, y1: 270, x2: 600, y2: 270 };
      } else if (shapeKind === 'text') {
        node = {
          ...base,
          kind: 'text',
          name: String(args.name || 'MCP Text'),
          x: 400,
          y: 270,
          content: String(args.name || 'Verified Vector Label'),
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: 0.5,
          textAnchor: 'middle',
          fill: { kind: 'solid', color: '#0f172a', opacity: 1 },
          stroke: defaultStroke('#0f172a', 0)
        };
      } else {
        node = { ...base, kind: 'rect', name: String(args.name || 'MCP Rect'), x: 320, y: 210, width: 160, height: 120, cornerRadius: 12 };
      }
      activeVectorDoc = addVectorNode(activeVectorDoc, node);
      detail = `Added ${node.kind} "${node.name}" (${node.id})`;
    } else if (action === 'add_modifier') {
      const nodeId = String(args.nodeId || activeVectorDoc.selectedIds[0] || activeVectorDoc.nodes[0]?.id || '');
      const modKind = String(args.modifierKind || 'round_corners') as VectorModifierKind;
      const override: Record<string, unknown> = {};
      if (typeof args.amount === 'number') override.amount = args.amount;
      if (typeof args.count === 'number') override.count = args.count;
      activeVectorDoc = addModifierToNode(activeVectorDoc, nodeId, modKind, override);
      detail = `Stacked non-destructive modifier "${modKind}" onto node "${nodeId}"`;
    } else if (action === 'boolean_op') {
      const op = String(args.booleanOp || 'subtract') as VectorBooleanOpKind;
      const operandIds = Array.isArray(args.operandIds)
        ? args.operandIds.map(String)
        : activeVectorDoc.nodes.slice(0, 2).map((n) => n.id);
      activeVectorDoc = createLiveBooleanOp(activeVectorDoc, op, operandIds);
      createdNodeId = activeVectorDoc.selectedIds[0];
      detail = `Created live Boolean "${op}" over [${operandIds.join(', ')}]`;
    } else if (action === 'convert_to_curves') {
      const nodeId = String(args.nodeId || activeVectorDoc.selectedIds[0] || activeVectorDoc.nodes[0]?.id || '');
      activeVectorDoc = convertNodeToCurves(activeVectorDoc, nodeId);
      detail = `Converted node "${nodeId}" to editable cubic Bézier curves`;
    } else if (action === 'sync_to_graph') {
      const graph = vectorDocumentToSpecGraph(activeVectorDoc);
      ctx.setActiveGraph?.(graph);
      detail = `Synced VectorDocument to SpecGraph (${graph.nodes.length} graph nodes, ${graph.edges.length} edges)`;
    }

    const report = verifyVectorDocument(activeVectorDoc);
    return {
      content: [{ type: 'text', text: `${detail} — ${report.summary}` }],
      structuredContent: {
        action,
        detail,
        createdNodeId,
        nodeCount: activeVectorDoc.nodes.length,
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems }
      }
    };
  }

  if (name === 'leanui_vector_verify_lean4') {
    let repairsApplied: string[] = [];
    if (args.autoRepair) {
      const res = autoRepairVectorDocument(activeVectorDoc);
      activeVectorDoc = res.doc;
      repairsApplied = res.repairsApplied;
    }
    const report = verifyVectorDocument(activeVectorDoc);
    return {
      content: [
        {
          type: 'text',
          text: `${report.summary}${repairsApplied.length > 0 ? ` (${repairsApplied.length} auto-repairs applied)` : ''}`
        }
      ],
      structuredContent: {
        ok: report.ok,
        provedCount: report.provedCount,
        totalTheorems: report.totalTheorems,
        warningCount: report.warningCount,
        errorCount: report.errorCount,
        repairsApplied,
        theorems: report.theorems,
        lean4Spec: report.lean4Spec
      }
    };
  }

  if (name === 'leanui_vector_export_svg') {
    const svg = renderVectorDocumentToSvg(activeVectorDoc, {
      includeArtboardBg: args.includeArtboardBg !== false
    });
    const evaluated = evaluateVectorDocument(activeVectorDoc);
    const graph = vectorDocumentToSpecGraph(activeVectorDoc);
    return {
      content: [
        {
          type: 'text',
          text: `Exported standalone SVG 1.1 (${svg.length} bytes, ${evaluated.length} evaluated shapes, ${graph.nodes.length} bidirectional SpecGraph nodes).`
        }
      ],
      structuredContent: {
        title: activeVectorDoc.title,
        width: activeVectorDoc.artboard.width,
        height: activeVectorDoc.artboard.height,
        svgLength: svg.length,
        svg,
        graphProjection: { nodeCount: graph.nodes.length, edgeCount: graph.edges.length }
      }
    };
  }

  return null;
}
