/**
 * Complete Figma Read/Write File Format Implementation (Zero Dependencies).
 *
 * Supports:
 * 1. Native binary `.fig` archive (PKZIP container with `canvas.fig` fig-kiwi stream + `meta.json` + `thumbnail.png`)
 * 2. Raw `fig-kiwi` / `fig-jam.` binary Kiwi streams (full schema + message decode & encode)
 * 3. Figma REST API JSON (`.figma.json` — `GET /v1/files/:key` format, multi-page + Variable Collections)
 * 4. Figma Clipboard HTML (`<!--(figmeta)...(/figmeta)--><!--(figma)...(/figma)-->`)
 * 5. Multi-page LeanUI Solution <-> Multi-Canvas `.fig` round-trip
 */

import type { LeanUISolution, SpecGraph } from '../types.js';
import {
  exportGraphToFigmaBundle,
  hexToRgba01,
  projectGraphToDesignScene,
  type DesignResolvedEffect,
  type DesignResolvedPaint,
  type DesignResolvedVariable,
  type DesignSceneDocument,
  type DesignSceneLayer
} from '../vector-design/index.js';
import {
  buildImportResultFromCanonicalDocument,
  normalizeHexColor,
  rgba01ToHex,
  type CanonicalDesignDocument,
  type CanonicalDesignLayer,
  type CanonicalDesignPage,
  type CanonicalDesignVariable,
  type CanonicalEffect,
  type CanonicalLayerKind,
  type CanonicalPaint,
  type DesignImportOptions,
  type DesignImportResult
} from './import-builder.js';
import {
  decodeKiwiMessage,
  decodeKiwiSchema,
  encodeKiwiMessage,
  encodeKiwiSchema,
  FIGMA_KIWI_SCHEMA
} from './kiwi-codec.js';
import {
  buildMinimalPreviewPng,
  deflateRaw,
  inflateAuto,
  isZipArchive,
  readZipArchive,
  writeZipArchive
} from './zip-codec.js';

const UTF8_ENC = new TextEncoder();
const UTF8_DEC = new TextDecoder('utf-8');

export interface FigExportOptions {
  mode?: 'Light' | 'Dark' | 'Compact';
  fileName?: string;
  /** Include companion `document.figma.json` & `canvas.svg` inside the `.fig` ZIP container (default true). */
  includeCompanionJson?: boolean;
  /** Include valid PNG thumbnail preview inside the `.fig` container (default true). */
  includeThumbnail?: boolean;
  /** Kiwi format version header (default 90). */
  kiwiVersion?: number;
}

export interface ParsedFigKiwiStream {
  prelude: string;
  version: number;
  schemaTypeCount: number;
  message: Record<string, unknown>;
}

/* =========================================================================
 * 1. BASE64 HELPERS (Browser + Node Compatible)
 * ========================================================================= */

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(clean, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* =========================================================================
 * 2. RAW `fig-kiwi` STREAM ENCODER & DECODER
 * ========================================================================= */

export function isFigKiwiStream(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false;
  const header = UTF8_DEC.decode(bytes.subarray(0, 8));
  return header === 'fig-kiwi' || header === 'fig-jam.';
}

function isZstdCompressed(chunk: Uint8Array): boolean {
  return chunk.length >= 4 && chunk[0] === 0x28 && chunk[1] === 0xb5 && chunk[2] === 0x2f && chunk[3] === 0xfd;
}

function encodeFractionalIndex(index: number): string {
  // Figma lexicographical child position key (e.g. '!', '"', '#', ... or '!' + base62)
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const hi = Math.floor(index / chars.length);
  const lo = index % chars.length;
  return `!${chars[Math.min(hi, chars.length - 1)]}${chars[lo]}`;
}

export function encodeFigKiwiStream(message: Record<string, unknown>, version = 90): Uint8Array {
  const schemaRaw = encodeKiwiSchema(FIGMA_KIWI_SCHEMA);
  const msgRaw = encodeKiwiMessage(FIGMA_KIWI_SCHEMA, message, 'Message');
  const schemaDeflated = deflateRaw(schemaRaw);
  const msgDeflated = deflateRaw(msgRaw);

  const total = 8 + 4 + 4 + schemaDeflated.length + 4 + msgDeflated.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);

  out.set(UTF8_ENC.encode('fig-kiwi'), 0);
  view.setUint32(8, version >>> 0, true);
  let pos = 12;
  view.setUint32(pos, schemaDeflated.length >>> 0, true);
  pos += 4;
  out.set(schemaDeflated, pos);
  pos += schemaDeflated.length;
  view.setUint32(pos, msgDeflated.length >>> 0, true);
  pos += 4;
  out.set(msgDeflated, pos);

  return out;
}

export function decodeFigKiwiStream(bytes: Uint8Array): ParsedFigKiwiStream {
  if (!isFigKiwiStream(bytes)) {
    throw new Error('Not a valid fig-kiwi binary stream (missing "fig-kiwi" / "fig-jam." header)');
  }
  const prelude = UTF8_DEC.decode(bytes.subarray(0, 8));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(8, true);

  let pos = 12;
  const chunks: Uint8Array[] = [];
  while (pos + 4 <= bytes.length) {
    const len = view.getUint32(pos, true);
    pos += 4;
    if (pos + len > bytes.length) {
      throw new Error(`fig-kiwi chunk length ${len} exceeds stream bounds`);
    }
    const rawChunk = bytes.subarray(pos, pos + len);
    pos += len;
    if (isZstdCompressed(rawChunk)) {
      throw new Error(
        'This .fig file uses Zstandard (zstd) compressed fig-kiwi chunks. Export as Figma REST JSON or deflate-compressed .fig to import in zero-dependency mode.'
      );
    }
    chunks.push(inflateAuto(rawChunk));
  }

  if (chunks.length < 2) {
    throw new Error(`Expected at least 2 fig-kiwi chunks (schema + message), found ${chunks.length}`);
  }

  const schema = decodeKiwiSchema(chunks[0]);
  const message = decodeKiwiMessage(schema, chunks[1], 'Message');
  return {
    prelude,
    version,
    schemaTypeCount: schema.definitions.length,
    message
  };
}

/* =========================================================================
 * 3. LEANUI DESIGN SCENE -> FIGMA KIWI NODE CHANGES (WRITER)
 * ========================================================================= */

function toKiwiColor(hex: string, opacity = 1): { r: number; g: number; b: number; a: number } {
  const c = hexToRgba01(hex, opacity);
  return { r: c.r, g: c.g, b: c.b, a: c.a };
}

function toKiwiPaint(p: DesignResolvedPaint): Record<string, unknown> {
  if (p.paintType === 'GRADIENT_LINEAR' || p.paintType === 'GRADIENT_RADIAL' || p.paintType === 'GRADIENT_ANGULAR') {
    const start = toKiwiColor(p.color, p.opacity);
    const end = toKiwiColor(p.gradientEndColor || '#1d4ed8', p.opacity);
    return {
      type: p.paintType,
      opacity: p.opacity ?? 1,
      visible: true,
      stops: [
        { color: start, position: 0 },
        { color: end, position: 1 }
      ],
      transform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 }
    };
  }
  return {
    type: 'SOLID',
    color: toKiwiColor(p.color, 1),
    opacity: p.opacity ?? 1,
    visible: true
  };
}

function toKiwiEffect(e: DesignResolvedEffect): Record<string, unknown> {
  const mappedType =
    e.effectType === 'LAYER_BLUR'
      ? 'FOREGROUND_BLUR'
      : e.effectType === 'BACKGROUND_BLUR'
        ? 'BACKGROUND_BLUR'
        : e.effectType;
  return {
    type: mappedType,
    color: toKiwiColor(e.color, e.opacity ?? 0.16),
    offset: { x: e.offsetX || 0, y: e.offsetY || 4 },
    radius: e.radius || 12,
    spread: e.spread || 0,
    visible: e.visible !== false
  };
}

function fontWeightToStyleName(w?: number): string {
  const weight = w || 500;
  if (weight >= 700) return 'Bold';
  if (weight >= 600) return 'Semi Bold';
  if (weight >= 500) return 'Medium';
  return 'Regular';
}

function styleNameToFontWeight(style?: string): number {
  const s = String(style || '').toLowerCase();
  if (s.includes('black') || s.includes('heavy')) return 900;
  if (s.includes('extrabold') || s.includes('extra bold')) return 800;
  if (s.includes('semibold') || s.includes('semi bold') || s.includes('demi')) return 600;
  if (s.includes('bold')) return 700;
  if (s.includes('medium')) return 500;
  if (s.includes('light')) return 300;
  if (s.includes('thin')) return 200;
  return 400;
}

function mapLayerKindToKiwiType(kind: DesignSceneLayer['layerKind']): string {
  switch (kind) {
    case 'COMPONENT':
      return 'SYMBOL';
    case 'INSTANCE':
      return 'INSTANCE';
    case 'TEXT':
      return 'TEXT';
    case 'ELLIPSE':
      return 'ELLIPSE';
    case 'RECTANGLE':
      return 'ROUNDED_RECTANGLE';
    case 'VECTOR':
      return 'VECTOR';
    default:
      return 'FRAME';
  }
}

function buildKiwiMessageForScenes(
  documentName: string,
  scenes: DesignSceneDocument[]
): Record<string, unknown> {
  let localId = 1;
  const nextGuid = () => ({ sessionID: 1, localID: localId++ });
  const nodeChanges: Record<string, unknown>[] = [];
  const docGuid = { sessionID: 0, localID: 0 };

  nodeChanges.push({
    guid: docGuid,
    type: 'DOCUMENT',
    name: documentName || 'LeanUI Document',
    visible: true,
    opacity: 1
  });

  // Track global variables (deduplicated across pages)
  const emittedVars = new Set<string>();
  const componentGuidMap = new Map<string, { sessionID: number; localID: number }>();

  // Helper: hoist standalone master components from scene.components to page top-level (Figma forbids SYMBOL inside INSTANCE)
  const getSceneExportRoots = (sc: DesignSceneDocument): DesignSceneLayer[] => {
    const topIds = new Set(sc.rootLayers.map((l) => l.id));
    return [...sc.rootLayers, ...sc.components.filter((c) => !topIds.has(c.id))];
  };

  // Pre-assign component GUIDs so instances can point to them even if ordered before master
  const preAssignComponents = (layers: DesignSceneLayer[]) => {
    for (const l of layers) {
      if (l.layerKind === 'COMPONENT' && !componentGuidMap.has(l.id)) {
        componentGuidMap.set(l.id, nextGuid());
      }
      preAssignComponents(l.children);
    }
  };
  for (const sc of scenes) preAssignComponents(getSceneExportRoots(sc));

  scenes.forEach((scene, pageIdx) => {
    const canvasGuid = { sessionID: 0, localID: pageIdx + 1 };
    nodeChanges.push({
      guid: canvasGuid,
      parentIndex: { guid: docGuid, position: encodeFractionalIndex(pageIdx) },
      type: 'CANVAS',
      name: scene.pageName || `Page ${pageIdx + 1}`,
      visible: true,
      opacity: 1,
      backgroundColor: toKiwiColor(scene.backgroundColor, 1)
    });

    // Emit Variables attached to the document
    scene.variables.forEach((v: DesignResolvedVariable, vIdx: number) => {
      const key = `${v.collectionName}::${v.tokenName}`;
      if (emittedVars.has(key)) return;
      emittedVars.add(key);
      nodeChanges.push({
        guid: nextGuid(),
        parentIndex: { guid: docGuid, position: encodeFractionalIndex(100 + emittedVars.size) },
        type: 'VARIABLE',
        name: v.tokenName,
        visible: true,
        variableSetName: v.collectionName || 'Design Tokens',
        variableResolvedDataType: v.varType,
        variableModes: [
          { modeID: 'light', modeName: 'Light', valueString: v.lightValue },
          { modeID: 'dark', modeName: 'Dark', valueString: v.darkValue },
          ...(v.compactValue ? [{ modeID: 'compact', modeName: 'Compact', valueString: v.compactValue }] : [])
        ],
        description: v.description || `LeanUI token ${vIdx + 1}`
      });
    });

    const emitLayer = (layer: DesignSceneLayer, parentGuid: { sessionID: number; localID: number }, childIdx: number) => {
      const guid =
        layer.layerKind === 'COMPONENT' && componentGuidMap.has(layer.id)
          ? componentGuidMap.get(layer.id)!
          : nextGuid();

      const fillPaints =
        layer.fills.length > 0
          ? layer.fills.map(toKiwiPaint)
          : layer.fillColor
            ? [{ type: 'SOLID', color: toKiwiColor(layer.fillColor, 1), opacity: layer.opacity ?? 1, visible: true }]
            : [];

      const strokePaints =
        layer.strokes.length > 0
          ? layer.strokes.map(toKiwiPaint)
          : layer.strokeColor && layer.strokeWeight > 0
            ? [{ type: 'SOLID', color: toKiwiColor(layer.strokeColor, 1), opacity: 1, visible: true }]
            : [];

      const nc: Record<string, unknown> = {
        guid,
        parentIndex: { guid: parentGuid, position: encodeFractionalIndex(childIdx) },
        type: mapLayerKindToKiwiType(layer.layerKind),
        name: layer.name || 'Layer',
        visible: true,
        opacity: layer.opacity ?? 1,
        size: { x: layer.width, y: layer.height },
        transform: { m00: 1, m01: 0, m02: layer.x, m10: 0, m11: 1, m12: layer.y },
        cornerRadius: layer.cornerRadius || 0,
        fillPaints,
        strokePaints,
        strokeWeight: layer.strokeWeight || 0,
        strokeAlign: 'INSIDE',
        effects: layer.effects.map(toKiwiEffect),
        frameMaskDisabled: !layer.clipContent
      };

      if (layer.layoutMode === 'HORIZONTAL' || layer.layoutMode === 'VERTICAL') {
        nc.stackMode = layer.layoutMode;
        nc.stackSpacing = layer.itemSpacing || 0;
        nc.stackHorizontalPadding = layer.paddingLeft || 0;
        nc.stackVerticalPadding = layer.paddingTop || 0;
        nc.stackPaddingRight = layer.paddingRight || 0;
        nc.stackPaddingBottom = layer.paddingBottom || 0;
        nc.stackPrimarySizing = layer.primaryAxisSizingMode === 'AUTO' ? 'RESIZE_TO_FIT' : 'FIXED';
        nc.stackCounterSizing = layer.counterAxisSizingMode === 'AUTO' ? 'RESIZE_TO_FIT' : 'FIXED';
        nc.stackPrimaryAlignItems = layer.primaryAxisAlignItems || 'MIN';
        nc.stackCounterAlignItems = layer.counterAxisAlignItems || 'MIN';
      }

      if (layer.layerKind === 'TEXT') {
        const fam = layer.fontFamily || 'Inter';
        const sty = fontWeightToStyleName(layer.fontWeight);
        nc.textData = { characters: layer.characters || '' };
        nc.fontSize = layer.fontSize || 15;
        nc.fontName = { family: fam, style: sty, postscript: `${fam.replace(/\s+/g, '')}-${sty.replace(/\s+/g, '')}` };
        nc.textAlignHorizontal = layer.textAlignHorizontal || 'LEFT';
        nc.letterSpacing = { value: layer.letterSpacing || 0, units: 'PIXELS' };
        nc.lineHeight = { value: layer.lineHeight || Math.round((layer.fontSize || 15) * 1.4), units: 'PIXELS' };
      }

      if (layer.layerKind === 'VECTOR' && layer.pathData) {
        nc.fillGeometry = [{ windingRule: 'NONZERO', commandsBlob: 0, svgPath: layer.pathData }];
      }

      if (layer.layerKind === 'INSTANCE' && layer.componentRef) {
        const masterGuid = componentGuidMap.get(layer.componentRef);
        if (masterGuid) {
          nc.symbolData = { symbolID: masterGuid };
        }
      }

      nodeChanges.push(nc);

      const childLayers =
        layer.layerKind === 'INSTANCE'
          ? layer.children.filter((ch) => ch.layerKind !== 'COMPONENT')
          : layer.children;
      childLayers.forEach((ch, idx) => emitLayer(ch, guid, idx));
    };

    getSceneExportRoots(scene).forEach((root, idx) => emitLayer(root, canvasGuid, idx));
  });

  return {
    type: 'NODE_CHANGES',
    sessionID: 1,
    ackID: 0,
    nodeChanges,
    blobs: []
  };
}

/** Export a LeanUI SpecGraph as a raw `fig-kiwi` binary stream (`canvas.fig`). */
export function exportGraphToRawFigKiwi(graph: SpecGraph, options: FigExportOptions = {}): Uint8Array {
  const scene = projectGraphToDesignScene(graph, options.mode);
  const message = buildKiwiMessageForScenes(options.fileName || scene.exportFileName || graph.title, [scene]);
  return encodeFigKiwiStream(message, options.kiwiVersion ?? 90);
}

/** Export a LeanUI SpecGraph as a complete native `.fig` binary archive (PKZIP containing `canvas.fig`, `meta.json`, `thumbnail.png`). */
export function exportGraphToFigBinary(graph: SpecGraph, options: FigExportOptions = {}): Uint8Array {
  const scene = projectGraphToDesignScene(graph, options.mode);
  const fileName = options.fileName || scene.exportFileName || graph.title || 'LeanUI_Design';
  const canvasFig = exportGraphToRawFigKiwi(graph, options);
  const metaJson = JSON.stringify(
    {
      client_meta: {
        background_color: toKiwiColor(scene.backgroundColor, 1),
        thumbnail_size: { width: 160, height: 100 },
        render_coordinates: { x: 0, y: 0, width: 1440, height: 900 }
      },
      file_name: fileName,
      developer_related_links: [],
      exported_at: new Date().toISOString(),
      generator: 'LeanUI Studio Native .fig Codec'
    },
    null,
    2
  );

  const files: Record<string, string | Uint8Array> = {
    'canvas.fig': canvasFig,
    'meta.json': metaJson
  };

  if (options.includeThumbnail !== false) {
    const bg = hexToRgba01(scene.backgroundColor, 1);
    files['thumbnail.png'] = buildMinimalPreviewPng(
      160,
      100,
      [Math.round(bg.r * 255), Math.round(bg.g * 255), Math.round(bg.b * 255)],
      [37, 99, 235]
    );
  }

  if (options.includeCompanionJson !== false) {
    const bundle = exportGraphToFigmaBundle(graph, options.mode);
    files['document.figma.json'] = bundle.figmaDocumentJson;
    files['canvas.svg'] = bundle.designSvg;
  }

  return writeZipArchive(files, { compress: true });
}

/** Export an entire multi-module LeanUI Solution as a multi-page native `.fig` archive. */
export function exportSolutionToFigBinary(solution: LeanUISolution, options: FigExportOptions = {}): Uint8Array {
  const scenes: DesignSceneDocument[] = [];
  for (const proj of solution.projects) {
    for (const mod of proj.modules) {
      const sc = projectGraphToDesignScene(mod.graph, options.mode);
      sc.pageName = `${proj.name} / ${mod.name}`;
      scenes.push(sc);
    }
  }
  if (scenes.length === 0) {
    scenes.push(projectGraphToDesignScene({ title: solution.name, nodes: [], edges: [] }, options.mode));
  }
  const fileName = options.fileName || solution.name || 'LeanUI_Solution';
  const msg = buildKiwiMessageForScenes(fileName, scenes);
  const canvasFig = encodeFigKiwiStream(msg, options.kiwiVersion ?? 90);

  const files: Record<string, string | Uint8Array> = {
    'canvas.fig': canvasFig,
    'meta.json': JSON.stringify(
      {
        client_meta: {
          background_color: toKiwiColor(scenes[0].backgroundColor, 1),
          thumbnail_size: { width: 160, height: 100 }
        },
        file_name: fileName,
        pages: scenes.map((s) => s.pageName),
        exported_at: new Date().toISOString(),
        generator: 'LeanUI Studio Multi-Page .fig Codec'
      },
      null,
      2
    )
  };
  if (options.includeThumbnail !== false) {
    files['thumbnail.png'] = buildMinimalPreviewPng(160, 100);
  }
  return writeZipArchive(files, { compress: true });
}

/** Export a LeanUI SpecGraph as Figma Clipboard HTML (`<!--(figmeta)...(/figmeta)--><!--(figma)...(/figma)-->`). */
export function exportGraphToFigmaClipboardHtml(graph: SpecGraph, options: FigExportOptions = {}): string {
  const scene = projectGraphToDesignScene(graph, options.mode);
  const rawKiwi = exportGraphToRawFigKiwi(graph, options);
  const meta = {
    fileKey: `leanui_${(options.fileName || scene.exportFileName || 'design').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    pasteID: Date.now() % 1_000_000_000,
    dataType: 'scene'
  };
  const figmetaB64 = bytesToBase64(UTF8_ENC.encode(JSON.stringify(meta)));
  const figmaB64 = bytesToBase64(rawKiwi);
  return `<meta charset='utf-8'><div><span data-metadata="<!--(figmeta)${figmetaB64}(/figmeta)-->"></span><span data-buffer="<!--(figma)${figmaB64}(/figma)-->"></span><span style="white-space:pre-wrap;"></span></div>`;
}

/* =========================================================================
 * 4. FIGMA READERS (.fig ZIP, RAW `fig-kiwi`, CLIPBOARD HTML, REST JSON)
 * ========================================================================= */

function guidKey(guid: unknown): string {
  if (!guid || typeof guid !== 'object') return '';
  const g = guid as { sessionID?: number; localID?: number };
  return `${g.sessionID ?? 0}:${g.localID ?? 0}`;
}

function mapFigmaTypeToCanonicalKind(rawType: unknown): CanonicalLayerKind {
  const t = String(rawType || 'FRAME').toUpperCase();
  if (t === 'SYMBOL' || t === 'COMPONENT' || t === 'COMPONENT_SET') return 'COMPONENT';
  if (t === 'INSTANCE') return 'INSTANCE';
  if (t === 'TEXT') return 'TEXT';
  if (t === 'ELLIPSE') return 'ELLIPSE';
  if (t === 'RECTANGLE' || t === 'ROUNDED_RECTANGLE') return 'RECTANGLE';
  if (t === 'VECTOR' || t === 'STAR' || t === 'REGULAR_POLYGON' || t === 'LINE' || t === 'BOOLEAN_OPERATION') {
    return 'VECTOR';
  }
  if (t === 'GROUP') return 'GROUP';
  return 'FRAME';
}

function parseFigmaPaintList(paints: unknown, role: 'fill' | 'stroke', strokeWeight?: number): CanonicalPaint[] {
  if (!Array.isArray(paints)) return [];
  const out: CanonicalPaint[] = [];
  for (const item of paints) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (p.visible === false) continue;
    const typeRaw = String(p.type || 'SOLID').toUpperCase();
    const opacity = typeof p.opacity === 'number' ? p.opacity : 1;

    if (typeRaw.startsWith('GRADIENT_')) {
      const stops = (Array.isArray(p.stops) ? p.stops : Array.isArray(p.gradientStops) ? p.gradientStops : []) as Array<{
        color?: { r: number; g: number; b: number; a?: number };
        position?: number;
      }>;
      const c0 = stops[0]?.color;
      const c1 = stops[stops.length - 1]?.color;
      out.push({
        role,
        type:
          typeRaw === 'GRADIENT_RADIAL'
            ? 'GRADIENT_RADIAL'
            : typeRaw === 'GRADIENT_ANGULAR'
              ? 'GRADIENT_ANGULAR'
              : 'GRADIENT_LINEAR',
        color: c0 ? rgba01ToHex(c0.r, c0.g, c0.b) : '#3b82f6',
        gradientEndColor: c1 ? rgba01ToHex(c1.r, c1.g, c1.b) : '#1d4ed8',
        opacity,
        strokeWeight
      });
    } else if (typeRaw === 'IMAGE') {
      out.push({ role, type: 'IMAGE', color: '#e2e8f0', opacity, strokeWeight });
    } else {
      const col = p.color as { r?: number; g?: number; b?: number; a?: number } | undefined;
      if (col) {
        out.push({
          role,
          type: 'SOLID',
          color: rgba01ToHex(col.r ?? 0, col.g ?? 0, col.b ?? 0),
          opacity: (col.a ?? 1) * opacity,
          strokeWeight
        });
      }
    }
  }
  return out;
}

function parseFigmaEffects(effects: unknown): CanonicalEffect[] {
  if (!Array.isArray(effects)) return [];
  const out: CanonicalEffect[] = [];
  for (const item of effects) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (e.visible === false) continue;
    const rawType = String(e.type || 'DROP_SHADOW').toUpperCase();
    const type: CanonicalEffect['type'] =
      rawType === 'INNER_SHADOW'
        ? 'INNER_SHADOW'
        : rawType === 'BACKGROUND_BLUR'
          ? 'BACKGROUND_BLUR'
          : rawType === 'FOREGROUND_BLUR' || rawType === 'LAYER_BLUR'
            ? 'LAYER_BLUR'
            : 'DROP_SHADOW';
    const col = (e.color || {}) as { r?: number; g?: number; b?: number; a?: number };
    const off = (e.offset || {}) as { x?: number; y?: number };
    out.push({
      type,
      color: rgba01ToHex(col.r ?? 0.06, col.g ?? 0.09, col.b ?? 0.16),
      opacity: typeof col.a === 'number' ? col.a : 0.16,
      offsetX: Number(off.x ?? 0),
      offsetY: Number(off.y ?? 4),
      radius: Number(e.radius ?? 12),
      spread: Number(e.spread ?? 0),
      visible: true
    });
  }
  return out;
}

function kiwiMessageToCanonicalDocument(
  parsed: ParsedFigKiwiStream,
  fileName: string,
  meta?: Record<string, unknown>
): CanonicalDesignDocument {
  const nodeChanges = Array.isArray(parsed.message.nodeChanges)
    ? (parsed.message.nodeChanges as Record<string, unknown>[])
    : [];

  const byId = new Map<string, Record<string, unknown>>();
  const childrenByParent = new Map<string, Array<{ pos: string; node: Record<string, unknown> }>>();
  const variables: CanonicalDesignVariable[] = [];
  let docNode: Record<string, unknown> | null = null;

  for (const nc of nodeChanges) {
    const id = guidKey(nc.guid);
    if (id) byId.set(id, nc);
    const type = String(nc.type || '').toUpperCase();
    if (type === 'DOCUMENT') {
      docNode = nc;
      continue;
    }
    if (type === 'VARIABLE') {
      const modes = Array.isArray(nc.variableModes)
        ? (nc.variableModes as Array<{ modeName?: string; valueString?: string }>)
        : [];
      const lightVal = modes.find((m) => /light/i.test(m.modeName || ''))?.valueString || modes[0]?.valueString || '#3b82f6';
      const darkVal = modes.find((m) => /dark/i.test(m.modeName || ''))?.valueString || lightVal;
      const compactVal = modes.find((m) => /compact/i.test(m.modeName || ''))?.valueString;
      const dt = String(nc.variableResolvedDataType || 'COLOR').toUpperCase();
      variables.push({
        sourceId: id,
        collectionName: String(nc.variableSetName || 'Figma Variables'),
        tokenName: String(nc.name || `var_${variables.length + 1}`),
        varType: dt === 'FLOAT' || dt === 'STRING' || dt === 'BOOLEAN' ? dt : 'COLOR',
        lightValue: lightVal,
        darkValue: darkVal,
        ...(compactVal ? { compactValue: compactVal } : {}),
        description: nc.description ? String(nc.description) : undefined
      });
      continue;
    }
    if (type === 'VARIABLE_SET') continue;

    const pi = nc.parentIndex as { guid?: unknown; position?: string } | undefined;
    const parentId = guidKey(pi?.guid);
    if (parentId) {
      const list = childrenByParent.get(parentId) || [];
      list.push({ pos: String(pi?.position || ''), node: nc });
      childrenByParent.set(parentId, list);
    }
  }

  // Sort every parent's children by Figma fractional index position
  for (const list of childrenByParent.values()) {
    list.sort((a, b) => (a.pos < b.pos ? -1 : a.pos > b.pos ? 1 : 0));
  }

  const convertNode = (nc: Record<string, unknown>): CanonicalDesignLayer => {
    const id = guidKey(nc.guid) || `node_${Math.random().toString(36).slice(2, 8)}`;
    const kind = mapFigmaTypeToCanonicalKind(nc.type);
    const size = (nc.size || {}) as { x?: number; y?: number };
    const tf = (nc.transform || {}) as { m02?: number; m12?: number };
    const fills = parseFigmaPaintList(nc.fillPaints, 'fill');
    const sw = typeof nc.strokeWeight === 'number' ? nc.strokeWeight : 0;
    const strokes = parseFigmaPaintList(nc.strokePaints, 'stroke', sw);
    const effects = parseFigmaEffects(nc.effects);
    const stackModeRaw = String(nc.stackMode || 'NONE').toUpperCase();
    const layoutMode =
      stackModeRaw === 'HORIZONTAL' || stackModeRaw === 'VERTICAL' ? stackModeRaw : 'NONE';
    const fontName = (nc.fontName || {}) as { family?: string; style?: string };
    const textData = (nc.textData || {}) as { characters?: string };
    const lh = nc.lineHeight as { value?: number; units?: string } | undefined;
    const ls = nc.letterSpacing as { value?: number; units?: string } | undefined;
    const geom = Array.isArray(nc.fillGeometry) ? (nc.fillGeometry as Array<{ svgPath?: string }>) : [];
    const symData = nc.symbolData as { symbolID?: unknown } | undefined;

    const kids = (childrenByParent.get(id) || [])
      .filter((c) => {
        const t = String(c.node.type || '').toUpperCase();
        return t !== 'VARIABLE' && t !== 'VARIABLE_SET' && t !== 'CANVAS' && t !== 'DOCUMENT';
      })
      .map((c) => convertNode(c.node));

    const alignPrimRaw = String(nc.stackPrimaryAlignItems || 'MIN').toUpperCase();
    const alignCntRaw = String(nc.stackCounterAlignItems || 'MIN').toUpperCase();

    return {
      sourceId: id,
      name: String(nc.name || kind),
      kind,
      x: Number(tf.m02 ?? 0),
      y: Number(tf.m12 ?? 0),
      width: Math.max(1, Number(size.x ?? 120)),
      height: Math.max(1, Number(size.y ?? 40)),
      cornerRadius: Number(nc.cornerRadius ?? 0),
      opacity: typeof nc.opacity === 'number' ? nc.opacity : 1,
      visible: nc.visible !== false,
      clipContent: nc.frameMaskDisabled !== true,
      fillColor: fills[0]?.color,
      strokeColor: strokes[0]?.color,
      strokeWeight: sw,
      fills,
      strokes,
      effects,
      layoutMode,
      primaryAxisSizingMode: String(nc.stackPrimarySizing || '').toUpperCase() === 'RESIZE_TO_FIT' ? 'AUTO' : 'FIXED',
      counterAxisSizingMode: String(nc.stackCounterSizing || '').toUpperCase() === 'RESIZE_TO_FIT' ? 'AUTO' : 'FIXED',
      primaryAxisAlignItems:
        alignPrimRaw === 'CENTER' || alignPrimRaw === 'MAX' || alignPrimRaw === 'SPACE_BETWEEN' ? alignPrimRaw : 'MIN',
      counterAxisAlignItems:
        alignCntRaw === 'CENTER' || alignCntRaw === 'MAX' || alignCntRaw === 'BASELINE' ? alignCntRaw : 'MIN',
      itemSpacing: Number(nc.stackSpacing ?? 0),
      paddingTop: Number(nc.stackVerticalPadding ?? 0),
      paddingLeft: Number(nc.stackHorizontalPadding ?? 0),
      paddingRight: Number(nc.stackPaddingRight ?? nc.stackHorizontalPadding ?? 0),
      paddingBottom: Number(nc.stackPaddingBottom ?? nc.stackVerticalPadding ?? 0),
      ...(kind === 'TEXT'
        ? {
            characters: typeof textData.characters === 'string' ? textData.characters : String(nc.name || ''),
            fontFamily: fontName.family || 'Inter',
            fontSize: Number(nc.fontSize ?? 15),
            fontWeight: styleNameToFontWeight(fontName.style),
            lineHeight: lh?.value ? Number(lh.value) : Math.round(Number(nc.fontSize ?? 15) * 1.4),
            letterSpacing: ls?.value ? Number(ls.value) : 0,
            textAlignHorizontal: (['LEFT', 'CENTER', 'RIGHT', 'JUSTIFIED'].includes(String(nc.textAlignHorizontal))
              ? String(nc.textAlignHorizontal)
              : 'LEFT') as CanonicalDesignLayer['textAlignHorizontal']
          }
        : {}),
      ...(kind === 'VECTOR'
        ? {
            shapeKind: geom[0]?.svgPath ? 'path' : 'rectangle',
            pathData: geom[0]?.svgPath
          }
        : {}),
      ...(kind === 'INSTANCE' && symData?.symbolID ? { componentRef: guidKey(symData.symbolID) } : {}),
      children: kids
    };
  };

  // Extract CANVAS pages
  const canvases = nodeChanges.filter((nc) => String(nc.type || '').toUpperCase() === 'CANVAS');
  const pages: CanonicalDesignPage[] = canvases.map((canvas, idx) => {
    const cid = guidKey(canvas.guid);
    const bgCol = canvas.backgroundColor as { r?: number; g?: number; b?: number } | undefined;
    const bgHex = bgCol ? rgba01ToHex(bgCol.r ?? 0.97, bgCol.g ?? 0.98, bgCol.b ?? 0.99) : '#f8fafc';
    const rootChildren = (childrenByParent.get(cid) || []).map((c) => convertNode(c.node));
    return {
      sourceId: cid || `canvas_${idx + 1}`,
      name: String(canvas.name || `Page ${idx + 1}`),
      backgroundColor: bgHex,
      layers: rootChildren
    };
  });

  // Handle clipboard snippets where root nodes have no CANVAS parent
  if (pages.length === 0) {
    const roots = nodeChanges.filter((nc) => {
      const t = String(nc.type || '').toUpperCase();
      if (t === 'DOCUMENT' || t === 'CANVAS' || t === 'VARIABLE' || t === 'VARIABLE_SET') return false;
      const pid = guidKey((nc.parentIndex as { guid?: unknown } | undefined)?.guid);
      return !pid || !byId.has(pid) || String(byId.get(pid)?.type || '').toUpperCase() === 'DOCUMENT';
    });
    pages.push({
      sourceId: 'canvas_clipboard',
      name: String(meta?.file_name || docNode?.name || 'Imported Canvas'),
      backgroundColor: '#f8fafc',
      layers: roots.map(convertNode)
    });
  }

  const docName = String(meta?.file_name || docNode?.name || fileName.replace(/\.(fig|json)$/i, '') || 'FigmaDesign');
  return {
    sourceFormat: 'figma_fig',
    fileName,
    documentName: docName,
    schemaVersion: parsed.version,
    pages,
    variables,
    warnings: [],
    rawMeta: {
      prelude: parsed.prelude,
      kiwiVersion: parsed.version,
      kiwiSchemaTypes: parsed.schemaTypeCount,
      nodeChangeCount: nodeChanges.length,
      ...(meta || {})
    }
  };
}

/** Parse a Figma REST API JSON payload (`GET /v1/files/:key` or `.figma.json`) into a CanonicalDesignDocument. */
export function parseFigmaRestJson(
  input: string | Record<string, unknown>,
  fileName = 'design.figma.json'
): CanonicalDesignDocument {
  const root = (typeof input === 'string' ? JSON.parse(input) : input) as Record<string, unknown>;
  const warnings: string[] = [];

  const variables: CanonicalDesignVariable[] = [];
  if (Array.isArray(root.variableCollections)) {
    for (const col of root.variableCollections as Array<Record<string, unknown>>) {
      const colName = String(col.name || 'Figma Variables');
      const modes = Array.isArray(col.modes) ? (col.modes as Array<{ modeId: string; name: string }>) : [];
      const lightModeId = modes.find((m) => /light/i.test(m.name))?.modeId || modes[0]?.modeId;
      const darkModeId = modes.find((m) => /dark/i.test(m.name))?.modeId || modes[1]?.modeId || lightModeId;
      const compactModeId = modes.find((m) => /compact/i.test(m.name))?.modeId;

      for (const v of (Array.isArray(col.variables) ? col.variables : []) as Array<Record<string, unknown>>) {
        const vals = (v.valuesByMode || {}) as Record<string, unknown>;
        const formatVal = (raw: unknown, rType: string): string => {
          if (rType === 'COLOR' && raw && typeof raw === 'object') {
            const c = raw as { r?: number; g?: number; b?: number };
            return rgba01ToHex(c.r ?? 0, c.g ?? 0, c.b ?? 0);
          }
          return String(raw ?? '');
        };
        const rType = String(v.resolvedType || 'COLOR').toUpperCase();
        const varType = rType === 'FLOAT' || rType === 'STRING' || rType === 'BOOLEAN' ? rType : 'COLOR';
        const lightRaw = lightModeId ? vals[lightModeId] : Object.values(vals)[0];
        const darkRaw = darkModeId ? vals[darkModeId] : lightRaw;
        const compactRaw = compactModeId ? vals[compactModeId] : undefined;
        variables.push({
          sourceId: String(v.id || `var_${variables.length + 1}`),
          collectionName: colName,
          tokenName: String(v.name || `token_${variables.length + 1}`),
          varType,
          lightValue: formatVal(lightRaw, varType) || (varType === 'COLOR' ? '#3b82f6' : '0'),
          darkValue: formatVal(darkRaw, varType) || (varType === 'COLOR' ? '#60a5fa' : '0'),
          ...(compactRaw !== undefined ? { compactValue: formatVal(compactRaw, varType) } : {}),
          description: v.description ? String(v.description) : undefined
        });
      }
    }
  }

  const convertRestNode = (
    node: Record<string, unknown>,
    parentAbsX = 0,
    parentAbsY = 0
  ): CanonicalDesignLayer => {
    const kind = mapFigmaTypeToCanonicalKind(node.type);
    const bbox = (node.absoluteBoundingBox || node.size || {}) as { x?: number; y?: number; width?: number; height?: number };
    const absX = typeof bbox.x === 'number' ? bbox.x : parentAbsX;
    const absY = typeof bbox.y === 'number' ? bbox.y : parentAbsY;
    const relX = typeof node.x === 'number' ? node.x : absX - parentAbsX;
    const relY = typeof node.y === 'number' ? node.y : absY - parentAbsY;
    const width = Math.max(1, Number(bbox.width ?? node.width ?? 120));
    const height = Math.max(1, Number(bbox.height ?? node.height ?? 40));

    const fills = parseFigmaPaintList(node.fills, 'fill');
    const sw = typeof node.strokeWeight === 'number' ? node.strokeWeight : 0;
    const strokes = parseFigmaPaintList(node.strokes, 'stroke', sw);
    const effects = parseFigmaEffects(node.effects);
    const style = (node.style || {}) as Record<string, unknown>;
    const fillGeom = Array.isArray(node.fillGeometry) ? (node.fillGeometry as Array<{ path?: string }>) : [];

    const layoutRaw = String(node.layoutMode || 'NONE').toUpperCase();
    const layoutMode = layoutRaw === 'HORIZONTAL' || layoutRaw === 'VERTICAL' ? layoutRaw : 'NONE';

    const rawChildren = Array.isArray(node.children) ? (node.children as Record<string, unknown>[]) : [];
    const children = rawChildren.map((ch) => convertRestNode(ch, absX, absY));

    return {
      sourceId: String(node.id || `rest_${Math.random().toString(36).slice(2, 8)}`),
      name: String(node.name || kind),
      kind,
      x: relX,
      y: relY,
      width,
      height,
      cornerRadius: Number(node.cornerRadius ?? 0),
      opacity: typeof node.opacity === 'number' ? node.opacity : 1,
      visible: node.visible !== false,
      clipContent: node.clipsContent !== false,
      fillColor: fills[0]?.color,
      strokeColor: strokes[0]?.color,
      strokeWeight: sw,
      fills,
      strokes,
      effects,
      layoutMode,
      primaryAxisSizingMode: String(node.primaryAxisSizingMode || 'FIXED').toUpperCase() === 'AUTO' ? 'AUTO' : 'FIXED',
      counterAxisSizingMode: String(node.counterAxisSizingMode || 'FIXED').toUpperCase() === 'AUTO' ? 'AUTO' : 'FIXED',
      primaryAxisAlignItems: (['MIN', 'CENTER', 'MAX', 'SPACE_BETWEEN'].includes(String(node.primaryAxisAlignItems))
        ? String(node.primaryAxisAlignItems)
        : 'MIN') as CanonicalDesignLayer['primaryAxisAlignItems'],
      counterAxisAlignItems: (['MIN', 'CENTER', 'MAX', 'BASELINE'].includes(String(node.counterAxisAlignItems))
        ? String(node.counterAxisAlignItems)
        : 'MIN') as CanonicalDesignLayer['counterAxisAlignItems'],
      itemSpacing: Number(node.itemSpacing ?? 0),
      paddingTop: Number(node.paddingTop ?? 0),
      paddingRight: Number(node.paddingRight ?? 0),
      paddingBottom: Number(node.paddingBottom ?? 0),
      paddingLeft: Number(node.paddingLeft ?? 0),
      ...(kind === 'TEXT'
        ? {
            characters: String(node.characters ?? node.name ?? ''),
            fontFamily: String(style.fontFamily || 'Inter'),
            fontSize: Number(style.fontSize ?? 15),
            fontWeight: Number(style.fontWeight ?? 500),
            lineHeight: Number(style.lineHeightPx ?? Math.round(Number(style.fontSize ?? 15) * 1.4)),
            letterSpacing: Number(style.letterSpacing ?? 0),
            textAlignHorizontal: (['LEFT', 'CENTER', 'RIGHT', 'JUSTIFIED'].includes(String(style.textAlignHorizontal))
              ? String(style.textAlignHorizontal)
              : 'LEFT') as CanonicalDesignLayer['textAlignHorizontal']
          }
        : {}),
      ...(kind === 'VECTOR'
        ? {
            shapeKind: fillGeom[0]?.path ? 'path' : 'rectangle',
            pathData: fillGeom[0]?.path
          }
        : {}),
      ...(kind === 'INSTANCE' && node.componentId ? { componentRef: String(node.componentId) } : {}),
      children
    };
  };

  const docObj = (root.document && typeof root.document === 'object' ? root.document : root) as Record<string, unknown>;
  const rawPages = Array.isArray(docObj.children) ? (docObj.children as Record<string, unknown>[]) : [];

  const pages: CanonicalDesignPage[] = [];
  if (rawPages.length > 0 && rawPages.some((p) => String(p.type || '').toUpperCase() === 'CANVAS')) {
    for (const p of rawPages) {
      const bg = p.backgroundColor as { r?: number; g?: number; b?: number } | undefined;
      const pChildren = Array.isArray(p.children) ? (p.children as Record<string, unknown>[]) : [];
      pages.push({
        sourceId: String(p.id || `page_${pages.length + 1}`),
        name: String(p.name || `Page ${pages.length + 1}`),
        backgroundColor: bg ? rgba01ToHex(bg.r ?? 0.97, bg.g ?? 0.98, bg.b ?? 0.99) : '#f8fafc',
        layers: pChildren.map((ch) => convertRestNode(ch, 0, 0))
      });
    }
  } else if (Array.isArray(root.rootLayers)) {
    // Support LeanUI Plugin payload JSON directly as well
    pages.push({
      sourceId: 'page_plugin',
      name: String(root.pageName || 'Imported Page'),
      backgroundColor: '#f8fafc',
      layers: (root.rootLayers as Record<string, unknown>[]).map((ch) => convertRestNode(ch, 0, 0))
    });
  } else if (rawPages.length > 0) {
    pages.push({
      sourceId: 'page_1',
      name: String(root.name || 'Page 1'),
      backgroundColor: '#f8fafc',
      layers: rawPages.map((ch) => convertRestNode(ch, 0, 0))
    });
  } else if (docObj.type && String(docObj.type).toUpperCase() !== 'DOCUMENT') {
    pages.push({
      sourceId: 'page_single',
      name: String(docObj.name || 'Imported Layer'),
      backgroundColor: '#f8fafc',
      layers: [convertRestNode(docObj, 0, 0)]
    });
  } else {
    warnings.push('No CANVAS pages or layers found in Figma JSON document.');
  }

  return {
    sourceFormat: 'figma_json',
    fileName,
    documentName: String(root.name || fileName.replace(/\.figma\.json$|\.json$/i, '') || 'FigmaDesign'),
    schemaVersion: typeof root.schemaVersion === 'number' ? root.schemaVersion : 0,
    pages,
    variables,
    warnings,
    rawMeta: {
      lastModified: root.lastModified,
      version: root.version,
      generator: root.generator
    }
  };
}

/** Parse Figma HTML Clipboard payload (`<!--(figmeta)...(/figmeta)--><!--(figma)...(/figma)-->`). */
export function parseFigmaClipboardHtml(html: string, fileName = 'clipboard.fig'): CanonicalDesignDocument {
  const figMatch = html.match(/<!--\(figma\)([A-Za-z0-9+/=\s]+)\(\/figma\)-->/);
  if (!figMatch) {
    throw new Error('No Figma clipboard binary payload <!--(figma)...(/figma)--> found');
  }
  const metaMatch = html.match(/<!--\(figmeta\)([A-Za-z0-9+/=\s]+)\(\/figmeta\)-->/);
  let meta: Record<string, unknown> = {};
  if (metaMatch) {
    try {
      meta = JSON.parse(UTF8_DEC.decode(base64ToBytes(metaMatch[1])));
    } catch {}
  }
  const rawBytes = base64ToBytes(figMatch[1]);
  const parsed = decodeFigKiwiStream(rawBytes);
  const doc = kiwiMessageToCanonicalDocument(parsed, fileName, meta);
  doc.sourceFormat = 'figma_clipboard';
  return doc;
}

/** Parse ANY Figma input: `.fig` ZIP archive, raw `fig-kiwi` stream, Figma Clipboard HTML, or Figma REST JSON. */
export function parseFigmaInput(
  input: Uint8Array | string | Record<string, unknown>,
  fileName = 'design.fig'
): CanonicalDesignDocument {
  if (input instanceof Uint8Array) {
    // 1. PKZIP `.fig` container
    if (isZipArchive(input)) {
      const files = readZipArchive(input);
      let meta: Record<string, unknown> = {};
      if (files['meta.json']) {
        try {
          meta = JSON.parse(UTF8_DEC.decode(files['meta.json']));
        } catch {}
      }
      if (files['canvas.fig']) {
        try {
          const parsed = decodeFigKiwiStream(files['canvas.fig']);
          const doc = kiwiMessageToCanonicalDocument(parsed, fileName, meta);
          doc.rawMeta = { ...(doc.rawMeta || {}), archiveFiles: Object.keys(files) };
          return doc;
        } catch (err) {
          // If canvas.fig uses zstd but a companion document.figma.json exists, recover gracefully
          if (files['document.figma.json']) {
            const doc = parseFigmaRestJson(UTF8_DEC.decode(files['document.figma.json']), fileName);
            doc.sourceFormat = 'figma_fig';
            doc.warnings.push(`Recovered from companion document.figma.json (${String((err as Error)?.message || err)})`);
            return doc;
          }
          throw err;
        }
      }
      if (files['document.figma.json']) {
        const doc = parseFigmaRestJson(UTF8_DEC.decode(files['document.figma.json']), fileName);
        doc.sourceFormat = 'figma_fig';
        return doc;
      }
      throw new Error('ZIP archive is missing canvas.fig (not a valid Figma .fig package)');
    }

    // 2. Raw `fig-kiwi` / `fig-jam.` binary
    if (isFigKiwiStream(input)) {
      const parsed = decodeFigKiwiStream(input);
      return kiwiMessageToCanonicalDocument(parsed, fileName);
    }

    // 3. UTF-8 text (JSON or Clipboard HTML)
    const text = UTF8_DEC.decode(input).trim();
    if (text.includes('<!--(figma)')) {
      return parseFigmaClipboardHtml(text, fileName);
    }
    return parseFigmaRestJson(text, fileName);
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.includes('<!--(figma)')) {
      return parseFigmaClipboardHtml(trimmed, fileName);
    }
    return parseFigmaRestJson(trimmed, fileName);
  }

  return parseFigmaRestJson(input, fileName);
}

/** Import ANY Figma file (`.fig` binary, raw `fig-kiwi`, `.figma.json`, or clipboard HTML) into a LeanUI SpecGraph. */
export function importFigmaToGraph(
  input: Uint8Array | string | Record<string, unknown>,
  options: DesignImportOptions & { fileName?: string } = {}
): DesignImportResult {
  const doc = parseFigmaInput(input, options.fileName || 'design.fig');
  return buildImportResultFromCanonicalDocument(doc, options);
}

export { normalizeHexColor };
