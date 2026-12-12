/**
 * Rule 11 MCP Parity Tools for the Reusable Raster Graphics Studio Engine
 * (Photoshop / Corel PHOTO-PAINT Dual-Mode Graph <-> WYSIWYG, 16 Blend Modes, 12 Smart Filters & 10 Lean 4 Proofs).
 */
import {
  addFilterToLayer,
  addRasterLayer,
  appendBrushStroke,
  autoRepairRasterDocument,
  compositeRasterDocument,
  createRasterDocumentFromTemplate,
  encodeRgbaToPng,
  rasterDocumentToSpecGraph,
  setLayerBlendMode,
  specGraphToRasterDocument,
  toggleLayerMask,
  verifyRasterDocument,
  type BrushTipKind,
  type RasterBlendMode,
  type RasterDocument,
  type RasterFilterKind,
  type RasterTemplateId,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export interface RasterStudioMcpContext {
  getActiveGraph: () => SpecGraph;
  setActiveGraph?: (graph: SpecGraph) => void;
}

let activeRasterDoc: RasterDocument = createRasterDocumentFromTemplate('studio_portrait_comp');

export const RASTER_STUDIO_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_raster_create_or_load',
    description:
      'Create a formally verified RasterDocument from 4 built-in templates (studio_portrait_comp, sunset_landscape_grade, cyber_poster_fx, blank_canvas) or import/sync directly from the active LeanUI SpecGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        template: {
          type: 'string',
          enum: ['studio_portrait_comp', 'sunset_landscape_grade', 'cyber_poster_fx', 'blank_canvas'],
          description: 'Built-in verified raster composition template (default: studio_portrait_comp).'
        },
        fromGraph: {
          type: 'boolean',
          description: 'If true, synthesize or round-trip load the RasterDocument from the active SpecGraph.'
        }
      }
    }
  },
  {
    name: 'leanui_raster_paint_and_filter',
    description:
      'Perform non-destructive Photoshop/Corel operations on the active RasterDocument: add pixel or adjustment layers, paint pressure-sensitive brush strokes, change blend mode (16 modes), toggle soft layer masks, stack any of 12 live Smart Filters, or sync the compositing DAG back into SpecGraph.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['add_layer', 'paint_stroke', 'add_filter', 'set_blend_mode', 'toggle_mask', 'sync_to_graph'],
          description: 'Non-destructive raster action to perform.'
        },
        layerKind: { type: 'string', enum: ['pixel', 'adjustment'], description: 'For add_layer.' },
        layerId: { type: 'string', description: 'Optional target layer ID (defaults to active layer).' },
        name: { type: 'string', description: 'Optional layer name.' },
        tip: {
          type: 'string',
          enum: ['soft_round', 'hard_round', 'airbrush', 'calligraphy', 'chalk', 'smudge', 'eraser', 'clone_stamp', 'dodge', 'burn'],
          description: 'For paint_stroke: brush tip preset.'
        },
        color: { type: 'string', description: 'Hex brush color (e.g. #38bdf8).' },
        size: { type: 'number', description: 'Brush size in px.' },
        filterKind: {
          type: 'string',
          enum: [
            'brightness_contrast',
            'hue_saturation',
            'levels',
            'curves',
            'color_balance',
            'gaussian_blur',
            'unsharp_mask',
            'vignette',
            'chromatic_aberration',
            'posterize',
            'grayscale_bw',
            'sepia_tone'
          ],
          description: 'For add_filter: live Smart Filter kind.'
        },
        amount: { type: 'number', description: 'Optional filter primary intensity.' },
        blendMode: {
          type: 'string',
          enum: [
            'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
            'color_dodge', 'color_burn', 'hard_light', 'soft_light',
            'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'
          ],
          description: 'For set_blend_mode: Photoshop/Corel blend mode.'
        }
      },
      required: ['action']
    }
  },
  {
    name: 'leanui_raster_verify_lean4',
    description:
      'Run all 10 formal Lean 4 raster compositing theorems (DAG acyclicity, canvas/DPI bounds, RGBA channel clamping, Porter-Duff alpha bounds, smart filter termination, selection bounds, clipping-mask closure, histogram balance, color profile/depth, finite brush strokes), optionally auto-repair, and return the sorry-free .lean spec + live histogram stats.',
    inputSchema: {
      type: 'object',
      properties: {
        autoRepair: { type: 'boolean', description: 'If true, run deterministic 1-click Auto-Repair before final verification.' }
      }
    }
  },
  {
    name: 'leanui_raster_export_png',
    description:
      'Composite the active multi-layer RasterDocument into an RGBA buffer, encode a spec-compliant lossless PNG binary, and return PNG size, magic header, optional base64 payload, histogram summary, and bidirectional SpecGraph stats.',
    inputSchema: {
      type: 'object',
      properties: {
        includeBase64: { type: 'boolean', description: 'Include base64-encoded PNG bytes in structuredContent.' }
      }
    }
  }
];

export async function handleRasterStudioMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: RasterStudioMcpContext
): Promise<{ content: Array<{ type: 'text'; text: string }>; structuredContent: Record<string, unknown> } | null> {
  if (name === 'leanui_raster_create_or_load') {
    if (args.fromGraph) {
      activeRasterDoc = specGraphToRasterDocument(ctx.getActiveGraph());
    } else {
      const tpl = String(args.template || 'studio_portrait_comp') as RasterTemplateId;
      activeRasterDoc = createRasterDocumentFromTemplate(tpl);
    }
    const report = verifyRasterDocument(activeRasterDoc);
    return {
      content: [
        {
          type: 'text',
          text: `Loaded RasterDocument "${activeRasterDoc.title}" (${activeRasterDoc.canvas.width}×${activeRasterDoc.canvas.height}px, ${activeRasterDoc.layers.length} layers) — ${report.summary}.`
        }
      ],
      structuredContent: {
        id: activeRasterDoc.id,
        title: activeRasterDoc.title,
        canvas: activeRasterDoc.canvas,
        layerCount: activeRasterDoc.layers.length,
        layers: activeRasterDoc.layers.map((l) => ({ id: l.id, name: l.name, kind: l.kind, blendMode: l.blendMode })),
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems, summary: report.summary }
      }
    };
  }

  if (name === 'leanui_raster_paint_and_filter') {
    const action = String(args.action || '');
    const targetLayerId = String(args.layerId || activeRasterDoc.activeLayerId || activeRasterDoc.layers[0]?.id || '');
    let detail = '';

    if (action === 'add_layer') {
      const kind = (args.layerKind === 'adjustment' ? 'adjustment' : 'pixel') as 'pixel' | 'adjustment';
      activeRasterDoc = addRasterLayer(activeRasterDoc, kind, args.name ? String(args.name) : undefined);
      detail = `Added ${kind} layer "${activeRasterDoc.layers[activeRasterDoc.layers.length - 1]?.name}" (${activeRasterDoc.activeLayerId})`;
    } else if (action === 'paint_stroke') {
      const tip = String(args.tip || 'soft_round') as BrushTipKind;
      const color = String(args.color || activeRasterDoc.foregroundColor);
      const size = typeof args.size === 'number' ? args.size : 24;
      const w = activeRasterDoc.canvas.width;
      const h = activeRasterDoc.canvas.height;
      activeRasterDoc = appendBrushStroke(
        activeRasterDoc,
        targetLayerId,
        [
          { x: Math.round(w * 0.25), y: Math.round(h * 0.5), pressure: 0.7 },
          { x: Math.round(w * 0.5), y: Math.round(h * 0.35), pressure: 1.0 },
          { x: Math.round(w * 0.75), y: Math.round(h * 0.52), pressure: 0.75 }
        ],
        { tip, color, size }
      );
      detail = `Painted ${tip} stroke (${color}, ${size}px) on layer "${targetLayerId}"`;
    } else if (action === 'add_filter') {
      const flt = String(args.filterKind || 'unsharp_mask') as RasterFilterKind;
      const override = typeof args.amount === 'number' ? { amount: args.amount } : undefined;
      activeRasterDoc = addFilterToLayer(activeRasterDoc, targetLayerId, flt, override);
      detail = `Stacked live Smart Filter "${flt}" onto layer "${targetLayerId}"`;
    } else if (action === 'set_blend_mode') {
      const bm = String(args.blendMode || 'screen') as RasterBlendMode;
      activeRasterDoc = setLayerBlendMode(activeRasterDoc, targetLayerId, bm);
      detail = `Set layer "${targetLayerId}" blend mode to "${bm}"`;
    } else if (action === 'toggle_mask') {
      activeRasterDoc = toggleLayerMask(activeRasterDoc, targetLayerId);
      detail = `Toggled soft alpha layer mask on "${targetLayerId}"`;
    } else if (action === 'sync_to_graph') {
      const graph = rasterDocumentToSpecGraph(activeRasterDoc);
      ctx.setActiveGraph?.(graph);
      detail = `Synced RasterDocument to SpecGraph (${graph.nodes.length} graph nodes, ${graph.edges.length} edges)`;
    }

    const report = verifyRasterDocument(activeRasterDoc);
    return {
      content: [{ type: 'text', text: `${detail} — ${report.summary}` }],
      structuredContent: {
        action,
        detail,
        activeLayerId: activeRasterDoc.activeLayerId,
        layerCount: activeRasterDoc.layers.length,
        verification: { ok: report.ok, provedCount: report.provedCount, totalTheorems: report.totalTheorems }
      }
    };
  }

  if (name === 'leanui_raster_verify_lean4') {
    let repairsApplied: string[] = [];
    if (args.autoRepair) {
      const res = autoRepairRasterDocument(activeRasterDoc);
      activeRasterDoc = res.doc;
      repairsApplied = res.repairsApplied;
    }
    const report = verifyRasterDocument(activeRasterDoc);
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
        histogram: {
          meanLuminance: report.histogram.meanLuminance,
          dynamicRangePct: report.histogram.dynamicRangePct,
          shadowClipPct: report.histogram.shadowClipPct,
          highlightClipPct: report.histogram.highlightClipPct
        },
        theorems: report.theorems,
        lean4Spec: report.lean4Spec
      }
    };
  }

  if (name === 'leanui_raster_export_png') {
    const buf = compositeRasterDocument(activeRasterDoc);
    const png = encodeRgbaToPng(buf);
    const graph = rasterDocumentToSpecGraph(activeRasterDoc);
    const magicHex = Array.from(png.subarray(0, 8))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(' ');
    const payload: Record<string, unknown> = {
      title: activeRasterDoc.title,
      width: buf.width,
      height: buf.height,
      pngBytes: png.length,
      magicHex,
      graphProjection: { nodeCount: graph.nodes.length, edgeCount: graph.edges.length }
    };
    if (args.includeBase64) {
      payload.pngBase64 = Buffer.from(png).toString('base64');
    }
    return {
      content: [
        {
          type: 'text',
          text: `Exported lossless PNG (${buf.width}×${buf.height}px, ${png.length} bytes, magic ${magicHex}, ${graph.nodes.length} SpecGraph nodes).`
        }
      ],
      structuredContent: payload
    };
  }

  return null;
}
