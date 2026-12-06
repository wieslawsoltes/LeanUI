/**
 * Complete Sketch Native File Format (`.sketch` v146 / Sketch Open File Format) Read & Write Codec.
 * Zero external dependencies — works identically in browsers and Node.js.
 *
 * Implements full read & write support for:
 * - PKZIP `.sketch` archive (`document.json`, `meta.json`, `user.json`, `pages/<uuid>.json`, `previews/preview.png`)
 * - Sketch Document, Pages, Artboards, Symbol Masters, Symbol Instances (with overrideValues),
 *   Groups (with MSImmutableInferredGroupLayout -> Auto-Layout), Text (NSAttributedString + font/color/paragraphStyle),
 *   Rectangles, Ovals, ShapePaths, ShapeGroups (bidirectional SVG <-> Sketch curvePoint[] Bezier conversion),
 *   Fills (solid + linear/radial/angular gradients), Borders, Shadows, InnerShadows, Blur, and Shared Color Swatches.
 */

import type { LeanUISolution, SpecGraph } from '../types.js';
import {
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
import { buildMinimalPreviewPng, isZipArchive, readZipArchive, writeZipArchive } from './zip-codec.js';

const UTF8_DEC = new TextDecoder('utf-8');

export interface SketchExportOptions {
  mode?: 'Light' | 'Dark' | 'Compact';
  fileName?: string;
  includePreviewPng?: boolean;
}

export interface SketchJsonBundle {
  document: Record<string, unknown>;
  meta: Record<string, unknown>;
  user: Record<string, unknown>;
  pages: Record<string, Record<string, unknown>>;
  stats: {
    pages: number;
    artboards: number;
    symbols: number;
    instances: number;
    texts: number;
    shapes: number;
    swatches: number;
  };
}

/* =========================================================================
 * 1. DETERMINISTIC SKETCH UUID & COLOR HELPERS
 * ========================================================================= */

function makeSketchUuid(seed: string, seq: number): string {
  // Deterministic valid uppercase UUID v4 format matching Sketch.app
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9 ^ seq;
  const input = `${seed}::${seq}`;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= input.charCodeAt(i) + ((h2 << 6) >>> 0) + (h2 >>> 2);
    h2 = h2 >>> 0;
  }
  const h3 = (Math.imul(h1 ^ 0x5bd1e995, 0x27d4eb2d) ^ seq) >>> 0;
  const h4 = (Math.imul(h2 ^ 0x85ebca6b, 0xc2b2ae35) ^ (seq * 31)) >>> 0;
  const hex = (n: number, len = 8) => (n >>> 0).toString(16).toUpperCase().padStart(len, '0').slice(-len);
  const a = hex(h1, 8);
  const b = hex(h2 >>> 16, 4);
  const c = '4' + hex(h2 & 0x0fff, 3);
  const d = ((8 + ((h3 >>> 28) & 3)).toString(16).toUpperCase()) + hex((h3 >>> 16) & 0x0fff, 3);
  const e = hex(h3 & 0xffff, 4) + hex(h4, 8);
  return `${a}-${b}-${c}-${d}-${e}`;
}

function toSketchColor(hex: string, alpha = 1): Record<string, unknown> {
  const c = hexToRgba01(hex, alpha);
  return {
    _class: 'color',
    alpha: Number(c.a.toFixed(4)),
    blue: Number(c.b.toFixed(4)),
    green: Number(c.g.toFixed(4)),
    red: Number(c.r.toFixed(4))
  };
}

function fromSketchColor(col: unknown): { hex: string; alpha: number } {
  if (!col || typeof col !== 'object') return { hex: '#0f172a', alpha: 1 };
  const c = col as { red?: number; green?: number; blue?: number; alpha?: number };
  return {
    hex: rgba01ToHex(c.red ?? 0, c.green ?? 0, c.blue ?? 0),
    alpha: typeof c.alpha === 'number' ? c.alpha : 1
  };
}

function parseSketchPointString(str: unknown): { x: number; y: number } {
  const m = String(str || '{0, 0}').match(/\{\s*([-+0-9.eE]+)\s*,\s*([-+0-9.eE]+)\s*\}/);
  if (!m) return { x: 0, y: 0 };
  return { x: Number(m[1]) || 0, y: Number(m[2]) || 0 };
}

function formatSketchPoint(x: number, y: number): string {
  const rx = Number(x.toFixed(5));
  const ry = Number(y.toFixed(5));
  return `{${rx}, ${ry}}`;
}

/* =========================================================================
 * 2. BIDIRECTIONAL SVG PATH <-> SKETCH `curvePoint[]` BEZIER CONVERSION
 * ========================================================================= */

function makeRectCurvePoints(cornerRadius = 0): Record<string, unknown>[] {
  const pts: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1]
  ];
  return pts.map(([x, y]) => ({
    _class: 'curvePoint',
    cornerRadius,
    curveFrom: formatSketchPoint(x, y),
    curveMode: 1,
    curveTo: formatSketchPoint(x, y),
    hasCurveFrom: false,
    hasCurveTo: false,
    point: formatSketchPoint(x, y)
  }));
}

function makeOvalCurvePoints(): Record<string, unknown>[] {
  const k = 0.2761423749154; // 0.5 * 4*(sqrt(2)-1)/3
  return [
    {
      _class: 'curvePoint',
      cornerRadius: 0,
      curveFrom: formatSketchPoint(0.5 + k, 1),
      curveMode: 2,
      curveTo: formatSketchPoint(0.5 - k, 1),
      hasCurveFrom: true,
      hasCurveTo: true,
      point: formatSketchPoint(0.5, 1)
    },
    {
      _class: 'curvePoint',
      cornerRadius: 0,
      curveFrom: formatSketchPoint(1, 0.5 - k),
      curveMode: 2,
      curveTo: formatSketchPoint(1, 0.5 + k),
      hasCurveFrom: true,
      hasCurveTo: true,
      point: formatSketchPoint(1, 0.5)
    },
    {
      _class: 'curvePoint',
      cornerRadius: 0,
      curveFrom: formatSketchPoint(0.5 - k, 0),
      curveMode: 2,
      curveTo: formatSketchPoint(0.5 + k, 0),
      hasCurveFrom: true,
      hasCurveTo: true,
      point: formatSketchPoint(0.5, 0)
    },
    {
      _class: 'curvePoint',
      cornerRadius: 0,
      curveFrom: formatSketchPoint(0, 0.5 + k),
      curveMode: 2,
      curveTo: formatSketchPoint(0, 0.5 - k),
      hasCurveFrom: true,
      hasCurveTo: true,
      point: formatSketchPoint(0, 0.5)
    }
  ];
}

function svgPathToSketchCurvePoints(
  pathData: string,
  width: number,
  height: number
): { points: Record<string, unknown>[]; isClosed: boolean } {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const tokens = pathData.match(/[MLCQZmlcqz]|[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || [];
  const points: Array<{
    x: number;
    y: number;
    hasFrom: boolean;
    fromX: number;
    fromY: number;
    hasTo: boolean;
    toX: number;
    toY: number;
  }> = [];

  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let isClosed = false;

  const nextNum = () => Number(tokens[i++] || 0);

  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') {
        isClosed = true;
        continue;
      }
    }
    if (cmd === 'M' || cmd === 'L') {
      const x = nextNum();
      const y = nextNum();
      cx = x;
      cy = y;
      points.push({ x, y, hasFrom: false, fromX: x, fromY: y, hasTo: false, toX: x, toY: y });
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'm' || cmd === 'l') {
      const x = cx + nextNum();
      const y = cy + nextNum();
      cx = x;
      cy = y;
      points.push({ x, y, hasFrom: false, fromX: x, fromY: y, hasTo: false, toX: x, toY: y });
      if (cmd === 'm') cmd = 'l';
    } else if (cmd === 'C' || cmd === 'c') {
      const rel = cmd === 'c';
      const x1 = (rel ? cx : 0) + nextNum();
      const y1 = (rel ? cy : 0) + nextNum();
      const x2 = (rel ? cx : 0) + nextNum();
      const y2 = (rel ? cy : 0) + nextNum();
      const x = (rel ? cx : 0) + nextNum();
      const y = (rel ? cy : 0) + nextNum();
      if (points.length > 0) {
        const prev = points[points.length - 1];
        prev.hasFrom = true;
        prev.fromX = x1;
        prev.fromY = y1;
      }
      points.push({ x, y, hasFrom: false, fromX: x, fromY: y, hasTo: true, toX: x2, toY: y2 });
      cx = x;
      cy = y;
    } else if (cmd === 'Q' || cmd === 'q') {
      const rel = cmd === 'q';
      const qx = (rel ? cx : 0) + nextNum();
      const qy = (rel ? cy : 0) + nextNum();
      const x = (rel ? cx : 0) + nextNum();
      const y = (rel ? cy : 0) + nextNum();
      const c1x = cx + (2 / 3) * (qx - cx);
      const c1y = cy + (2 / 3) * (qy - cy);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      if (points.length > 0) {
        const prev = points[points.length - 1];
        prev.hasFrom = true;
        prev.fromX = c1x;
        prev.fromY = c1y;
      }
      points.push({ x, y, hasFrom: false, fromX: x, fromY: y, hasTo: true, toX: c2x, toY: c2y });
      cx = x;
      cy = y;
    } else {
      i++;
    }
  }

  if (points.length === 0) {
    return { points: makeRectCurvePoints(0), isClosed: true };
  }

  return {
    isClosed,
    points: points.map((p) => ({
      _class: 'curvePoint',
      cornerRadius: 0,
      curveFrom: formatSketchPoint(p.fromX / w, p.fromY / h),
      curveMode: p.hasFrom || p.hasTo ? 4 : 1,
      curveTo: formatSketchPoint(p.toX / w, p.toY / h),
      hasCurveFrom: p.hasFrom,
      hasCurveTo: p.hasTo,
      point: formatSketchPoint(p.x / w, p.y / h)
    }))
  };
}

function sketchCurvePointsToSvgPath(points: unknown, width: number, height: number, isClosed: boolean): string | undefined {
  if (!Array.isArray(points) || points.length === 0) return undefined;
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const parsed = (points as Array<Record<string, unknown>>).map((cp) => {
    const pt = parseSketchPointString(cp.point);
    const cf = parseSketchPointString(cp.curveFrom);
    const ct = parseSketchPointString(cp.curveTo);
    return {
      x: Number((pt.x * w).toFixed(2)),
      y: Number((pt.y * h).toFixed(2)),
      fromX: Number((cf.x * w).toFixed(2)),
      fromY: Number((cf.y * h).toFixed(2)),
      toX: Number((ct.x * w).toFixed(2)),
      toY: Number((ct.y * h).toFixed(2)),
      hasFrom: Boolean(cp.hasCurveFrom),
      hasTo: Boolean(cp.hasCurveTo)
    };
  });

  const parts: string[] = [`M ${parsed[0].x} ${parsed[0].y}`];
  const segment = (a: (typeof parsed)[number], b: (typeof parsed)[number]) => {
    if (a.hasFrom || b.hasTo) {
      const c1x = a.hasFrom ? a.fromX : a.x;
      const c1y = a.hasFrom ? a.fromY : a.y;
      const c2x = b.hasTo ? b.toX : b.x;
      const c2y = b.hasTo ? b.toY : b.y;
      parts.push(`C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`);
    } else {
      parts.push(`L ${b.x} ${b.y}`);
    }
  };

  for (let i = 1; i < parsed.length; i++) {
    segment(parsed[i - 1], parsed[i]);
  }
  if (isClosed && parsed.length > 1) {
    segment(parsed[parsed.length - 1], parsed[0]);
    parts.push('Z');
  }
  return parts.join(' ');
}

/* =========================================================================
 * 3. LEANUI DESIGN SCENE -> SKETCH v146 JSON & `.sketch` ARCHIVE (WRITER)
 * ========================================================================= */

function toSketchStyle(layer: DesignSceneLayer, seq: { n: number }): Record<string, unknown> {
  const fills: Record<string, unknown>[] = [];
  const sourceFills: DesignResolvedPaint[] =
    layer.fills.length > 0
      ? layer.fills
      : layer.fillColor
        ? [{ paintRole: 'fill', paintType: 'SOLID', color: layer.fillColor, opacity: layer.opacity ?? 1 }]
        : [];

  for (const f of sourceFills) {
    if (f.paintType === 'GRADIENT_LINEAR' || f.paintType === 'GRADIENT_RADIAL' || f.paintType === 'GRADIENT_ANGULAR') {
      const gradType = f.paintType === 'GRADIENT_RADIAL' ? 1 : f.paintType === 'GRADIENT_ANGULAR' ? 2 : 0;
      fills.push({
        _class: 'fill',
        isEnabled: true,
        fillType: 1,
        color: toSketchColor(f.color, f.opacity ?? 1),
        contextSettings: { _class: 'graphicsContextSettings', blendMode: 0, opacity: f.opacity ?? 1 },
        gradient: {
          _class: 'gradient',
          elipseLength: 0,
          from: '{0, 0.5}',
          gradientType: gradType,
          to: '{1, 0.5}',
          stops: [
            { _class: 'gradientStop', position: 0, color: toSketchColor(f.color, f.opacity ?? 1) },
            { _class: 'gradientStop', position: 1, color: toSketchColor(f.gradientEndColor || '#1d4ed8', f.opacity ?? 1) }
          ]
        },
        noiseIndex: 0,
        noiseIntensity: 0,
        patternFillType: 1,
        patternTileScale: 1
      });
    } else {
      fills.push({
        _class: 'fill',
        isEnabled: true,
        fillType: 0,
        color: toSketchColor(f.color, f.opacity ?? 1),
        contextSettings: { _class: 'graphicsContextSettings', blendMode: 0, opacity: 1 },
        noiseIndex: 0,
        noiseIntensity: 0,
        patternFillType: 1,
        patternTileScale: 1
      });
    }
  }

  const borders: Record<string, unknown>[] = [];
  const sourceStrokes: DesignResolvedPaint[] =
    layer.strokes.length > 0
      ? layer.strokes
      : layer.strokeColor && layer.strokeWeight > 0
        ? [{ paintRole: 'stroke', paintType: 'SOLID', color: layer.strokeColor, opacity: 1, strokeWeight: layer.strokeWeight }]
        : [];
  for (const st of sourceStrokes) {
    borders.push({
      _class: 'border',
      isEnabled: true,
      fillType: 0,
      color: toSketchColor(st.color, st.opacity ?? 1),
      contextSettings: { _class: 'graphicsContextSettings', blendMode: 0, opacity: 1 },
      position: st.strokeAlign === 'OUTSIDE' ? 2 : st.strokeAlign === 'CENTER' ? 0 : 1,
      thickness: st.strokeWeight || layer.strokeWeight || 1
    });
  }

  const shadows: Record<string, unknown>[] = [];
  const innerShadows: Record<string, unknown>[] = [];
  let blur: Record<string, unknown> = {
    _class: 'blur',
    isEnabled: false,
    center: '{0.5, 0.5}',
    motionAngle: 0,
    radius: 10,
    saturation: 1,
    type: 0
  };

  for (const ef of layer.effects as DesignResolvedEffect[]) {
    if (ef.visible === false) continue;
    if (ef.effectType === 'DROP_SHADOW') {
      shadows.push({
        _class: 'shadow',
        isEnabled: true,
        blurRadius: ef.radius || 12,
        color: toSketchColor(ef.color, ef.opacity ?? 0.16),
        contextSettings: { _class: 'graphicsContextSettings', blendMode: 0, opacity: 1 },
        offsetX: ef.offsetX || 0,
        offsetY: ef.offsetY || 4,
        spread: ef.spread || 0
      });
    } else if (ef.effectType === 'INNER_SHADOW') {
      innerShadows.push({
        _class: 'innerShadow',
        isEnabled: true,
        blurRadius: ef.radius || 8,
        color: toSketchColor(ef.color, ef.opacity ?? 0.16),
        contextSettings: { _class: 'graphicsContextSettings', blendMode: 0, opacity: 1 },
        offsetX: ef.offsetX || 0,
        offsetY: ef.offsetY || 2,
        spread: ef.spread || 0
      });
    } else if (ef.effectType === 'LAYER_BLUR' || ef.effectType === 'BACKGROUND_BLUR') {
      blur = {
        _class: 'blur',
        isEnabled: true,
        center: '{0.5, 0.5}',
        motionAngle: 0,
        radius: ef.radius || 14,
        saturation: 1,
        type: ef.effectType === 'BACKGROUND_BLUR' ? 3 : 0
      };
    }
  }

  return {
    _class: 'style',
    do_objectID: makeSketchUuid(`${layer.id}_style`, ++seq.n),
    endMarkerType: 0,
    miterLimit: 10,
    startMarkerType: 0,
    windingRule: 1,
    blur,
    borderOptions: {
      _class: 'borderOptions',
      isEnabled: true,
      dashPattern: [],
      lineCapStyle: 0,
      lineJoinStyle: 0
    },
    borders,
    colorControls: {
      _class: 'colorControls',
      isEnabled: false,
      brightness: 0,
      contrast: 1,
      hue: 0,
      saturation: 1
    },
    contextSettings: {
      _class: 'graphicsContextSettings',
      blendMode: 0,
      opacity: layer.opacity ?? 1
    },
    fills,
    innerShadows,
    shadows
  };
}

function makeSketchFrame(x: number, y: number, width: number, height: number): Record<string, unknown> {
  return {
    _class: 'rect',
    constrainProportions: false,
    height: Math.max(1, height),
    width: Math.max(1, width),
    x,
    y
  };
}

function makeSketchBaseProps(layer: DesignSceneLayer, objectId: string, style: Record<string, unknown>): Record<string, unknown> {
  return {
    do_objectID: objectId,
    booleanOperation: -1,
    isFixedToViewport: false,
    isFlippedHorizontal: false,
    isFlippedVertical: false,
    isLocked: false,
    isVisible: true,
    layerListExpandedType: 0,
    name: layer.name || 'Layer',
    nameIsFixed: true,
    resizingConstraint: 63,
    resizingType: 0,
    rotation: 0,
    shouldBreakMaskChain: false,
    exportOptions: {
      _class: 'exportOptions',
      exportFormats: [],
      includedLayerIds: [],
      layerOptions: 0,
      shouldTrim: false
    },
    frame: makeSketchFrame(layer.x, layer.y, layer.width, layer.height),
    clippingMaskMode: 0,
    hasClippingMask: false,
    style
  };
}

function toSketchGroupLayout(layer: DesignSceneLayer): Record<string, unknown> {
  if (layer.layoutMode === 'HORIZONTAL' || layer.layoutMode === 'VERTICAL') {
    return {
      _class: 'MSImmutableInferredGroupLayout',
      axis: layer.layoutMode === 'HORIZONTAL' ? 0 : 1,
      layoutAnchor:
        layer.primaryAxisAlignItems === 'CENTER' ? 1 : layer.primaryAxisAlignItems === 'MAX' ? 2 : 0,
      maxSize: 0,
      minSize: 0,
      // Store exact LeanUI stack metadata in standard Sketch userInfo-safe numeric fields too
      itemSpacing: layer.itemSpacing || 0,
      paddingTop: layer.paddingTop || 0,
      paddingRight: layer.paddingRight || 0,
      paddingBottom: layer.paddingBottom || 0,
      paddingLeft: layer.paddingLeft || 0
    };
  }
  return { _class: 'MSImmutableFreeformGroupLayout' };
}

function fontWeightToPostScript(family: string, weight?: number): string {
  const clean = (family || 'Inter').replace(/\s+/g, '');
  const w = weight || 500;
  if (w >= 700) return `${clean}-Bold`;
  if (w >= 600) return `${clean}-SemiBold`;
  if (w >= 500) return `${clean}-Medium`;
  return `${clean}-Regular`;
}

function buildSketchBundleForScenes(
  docName: string,
  scenes: DesignSceneDocument[]
): SketchJsonBundle {
  const seq = { n: 1 };
  const stats = {
    pages: scenes.length,
    artboards: 0,
    symbols: 0,
    instances: 0,
    texts: 0,
    shapes: 0,
    swatches: 0
  };

  const getSceneExportRoots = (sc: DesignSceneDocument): DesignSceneLayer[] => {
    const topIds = new Set(sc.rootLayers.map((l) => l.id));
    return [...sc.rootLayers, ...sc.components.filter((c) => !topIds.has(c.id))];
  };

  // Pre-assign SymbolIDs for all Master Components across all scenes
  const componentSymbolIdMap = new Map<string, string>();
  const scanComponents = (layers: DesignSceneLayer[]) => {
    for (const l of layers) {
      if (l.layerKind === 'COMPONENT' && !componentSymbolIdMap.has(l.id)) {
        componentSymbolIdMap.set(l.id, makeSketchUuid(`sym_${l.id}`, ++seq.n));
      }
      scanComponents(l.children);
    }
  };
  for (const sc of scenes) scanComponents(getSceneExportRoots(sc));

  // Shared Swatches from LeanUI COLOR variables
  const swatchMap = new Map<string, Record<string, unknown>>();
  for (const sc of scenes) {
    for (const v of sc.variables as DesignResolvedVariable[]) {
      if (v.varType !== 'COLOR') continue;
      if (swatchMap.has(v.tokenName)) continue;
      const swatchId = makeSketchUuid(`swatch_${v.tokenName}`, ++seq.n);
      swatchMap.set(v.tokenName, {
        _class: 'swatch',
        do_objectID: swatchId,
        name: v.tokenName,
        value: toSketchColor(v.lightValue, 1)
      });
      stats.swatches++;
    }
  }

  const convertLayer = (layer: DesignSceneLayer, isTopLevel: boolean): Record<string, unknown> => {
    const objId = makeSketchUuid(layer.id, ++seq.n);
    const style = toSketchStyle(layer, seq);
    const base = makeSketchBaseProps(layer, objId, style);

    if (layer.layerKind === 'COMPONENT') {
      stats.symbols++;
      const symbolID = componentSymbolIdMap.get(layer.id) || makeSketchUuid(`sym_${layer.id}`, ++seq.n);
      return {
        ...base,
        _class: 'symbolMaster',
        symbolID,
        allowsOverrides: true,
        backgroundColor: toSketchColor(layer.fillColor || '#ffffff', layer.opacity ?? 1),
        hasBackgroundColor: Boolean(layer.fillColor),
        hasClickThrough: false,
        includeBackgroundColorInExport: true,
        includeBackgroundColorInInstance: true,
        includeInCloudUpload: true,
        isFlowHome: false,
        resizesContent: true,
        groupLayout: toSketchGroupLayout(layer),
        overrideProperties: [],
        layers: layer.children.map((ch) => convertLayer(ch, false))
      };
    }

    if (layer.layerKind === 'INSTANCE') {
      stats.instances++;
      const symId =
        (layer.componentRef && componentSymbolIdMap.get(layer.componentRef)) ||
        makeSketchUuid(`sym_${layer.componentRef || layer.id}`, ++seq.n);
      const overrideValues: Record<string, unknown>[] = [];
      if (layer.characters) {
        overrideValues.push({
          _class: 'overrideValue',
          overrideName: `${symId}_stringValue`,
          value: layer.characters
        });
      }
      return {
        ...base,
        _class: 'symbolInstance',
        symbolID: symId,
        scale: 1,
        horizontalSpacing: 0,
        verticalSpacing: 0,
        overrideValues
      };
    }

    if (layer.layerKind === 'TEXT') {
      stats.texts++;
      const textStr = layer.characters || '';
      const alignMap: Record<string, number> = { LEFT: 0, RIGHT: 1, CENTER: 2, JUSTIFIED: 3 };
      const alignment = alignMap[layer.textAlignHorizontal || 'LEFT'] ?? 0;
      const fs = layer.fontSize || 15;
      const lh = layer.lineHeight || Math.round(fs * 1.4);
      const psFont = fontWeightToPostScript(layer.fontFamily || 'Inter', layer.fontWeight);
      const textColor = toSketchColor(layer.textColor || layer.fillColor || '#0f172a', layer.opacity ?? 1);

      const textStyle = {
        ...style,
        fills: [],
        textStyle: {
          _class: 'textStyle',
          verticalAlignment: 0,
          encodedAttributes: {
            MSAttributedStringFontAttribute: {
              _class: 'fontDescriptor',
              attributes: { name: psFont, size: fs }
            },
            MSAttributedStringColorAttribute: textColor,
            kerning: layer.letterSpacing || 0,
            paragraphStyle: {
              _class: 'paragraphStyle',
              alignment,
              maximumLineHeight: lh,
              minimumLineHeight: lh
            }
          }
        }
      };

      return {
        ...base,
        _class: 'text',
        style: textStyle,
        automaticallyDrawOnUnderlyingPath: false,
        dontSynchroniseWithSymbol: false,
        glyphBounds: `{{0, 0}, {${layer.width}, ${layer.height}}}`,
        lineSpacingBehaviour: 2,
        textBehaviour: 1,
        attributedString: {
          _class: 'attributedString',
          string: textStr,
          attributes: [
            {
              _class: 'stringAttribute',
              location: 0,
              length: textStr.length,
              attributes: {
                MSAttributedStringFontAttribute: {
                  _class: 'fontDescriptor',
                  attributes: { name: psFont, size: fs }
                },
                MSAttributedStringColorAttribute: textColor,
                kerning: layer.letterSpacing || 0,
                paragraphStyle: {
                  _class: 'paragraphStyle',
                  alignment,
                  maximumLineHeight: lh,
                  minimumLineHeight: lh
                }
              }
            }
          ]
        }
      };
    }

    if (layer.layerKind === 'ELLIPSE') {
      stats.shapes++;
      return {
        ...base,
        _class: 'oval',
        edited: false,
        isClosed: true,
        pointRadiusBehaviour: 1,
        points: makeOvalCurvePoints()
      };
    }

    if (layer.layerKind === 'RECTANGLE') {
      stats.shapes++;
      return {
        ...base,
        _class: 'rectangle',
        edited: false,
        isClosed: true,
        fixedRadius: layer.cornerRadius || 0,
        hasConvertedToNewRoundCorners: true,
        needsConvertionToNewRoundCorners: false,
        pointRadiusBehaviour: 1,
        points: makeRectCurvePoints(layer.cornerRadius || 0)
      };
    }

    if (layer.layerKind === 'VECTOR') {
      stats.shapes++;
      const converted = layer.pathData
        ? svgPathToSketchCurvePoints(layer.pathData, layer.width, layer.height)
        : { points: makeRectCurvePoints(layer.cornerRadius || 0), isClosed: true };
      return {
        ...base,
        _class: 'shapePath',
        edited: true,
        isClosed: converted.isClosed,
        pointRadiusBehaviour: 1,
        points: converted.points
      };
    }

    // FRAME -> Top-level `artboard` or nested `group` (with optional styled background rect + groupLayout)
    if (isTopLevel) {
      stats.artboards++;
      return {
        ...base,
        _class: 'artboard',
        backgroundColor: toSketchColor(layer.fillColor || '#ffffff', layer.opacity ?? 1),
        hasBackgroundColor: true,
        hasClickThrough: false,
        includeBackgroundColorInExport: true,
        includeInCloudUpload: true,
        isFlowHome: false,
        resizesContent: true,
        groupLayout: toSketchGroupLayout(layer),
        layers: layer.children.map((ch) => convertLayer(ch, false))
      };
    }

    const childLayers = layer.children.map((ch) => convertLayer(ch, false));
    // Preserve frame fill/border/cornerRadius visually on nested Sketch groups via a tagged background rectangle
    const hasBgStyle = Boolean(layer.fillColor || (layer.strokeColor && layer.strokeWeight > 0) || layer.cornerRadius > 0);
    const groupLayers = hasBgStyle
      ? [
          {
            ...makeSketchBaseProps(
              { ...layer, id: `${layer.id}_bg`, name: `${layer.name} Background`, x: 0, y: 0 },
              makeSketchUuid(`${layer.id}_bg`, ++seq.n),
              style
            ),
            _class: 'rectangle',
            edited: false,
            isClosed: true,
            fixedRadius: layer.cornerRadius || 0,
            hasConvertedToNewRoundCorners: true,
            pointRadiusBehaviour: 1,
            points: makeRectCurvePoints(layer.cornerRadius || 0),
            userInfo: { 'com.leanui': { role: 'frameBackground' } }
          },
          ...childLayers
        ]
      : childLayers;

    return {
      ...base,
      _class: 'group',
      hasClickThrough: false,
      groupLayout: toSketchGroupLayout(layer),
      userInfo: {
        'com.leanui': {
          cornerRadius: layer.cornerRadius || 0,
          layoutMode: layer.layoutMode,
          itemSpacing: layer.itemSpacing || 0,
          paddingTop: layer.paddingTop || 0,
          paddingRight: layer.paddingRight || 0,
          paddingBottom: layer.paddingBottom || 0,
          paddingLeft: layer.paddingLeft || 0,
          primaryAxisAlignItems: layer.primaryAxisAlignItems,
          counterAxisAlignItems: layer.counterAxisAlignItems
        }
      },
      layers: groupLayers
    };
  };

  const pages: Record<string, Record<string, unknown>> = {};
  const pageRefs: Record<string, unknown>[] = [];
  const pagesAndArtboards: Record<string, { name: string; artboards: Record<string, { name: string }> }> = {};
  const userObj: Record<string, unknown> = {
    document: { pageListHeight: 110, pageListCollapsed: 0 }
  };

  scenes.forEach((scene, idx) => {
    const pageUuid = makeSketchUuid(`page_${idx}_${scene.pageName}`, ++seq.n);
    const sketchLayers = getSceneExportRoots(scene).map((r) => convertLayer(r, true));

    const artboardMeta: Record<string, { name: string }> = {};
    for (const l of sketchLayers) {
      if (l._class === 'artboard' || l._class === 'symbolMaster') {
        artboardMeta[String(l.do_objectID)] = { name: String(l.name) };
      }
    }

    pages[`pages/${pageUuid}.json`] = {
      _class: 'page',
      do_objectID: pageUuid,
      booleanOperation: -1,
      isFixedToViewport: false,
      isFlippedHorizontal: false,
      isFlippedVertical: false,
      isLocked: false,
      isVisible: true,
      layerListExpandedType: 0,
      name: scene.pageName || `Page ${idx + 1}`,
      nameIsFixed: true,
      resizingConstraint: 63,
      resizingType: 0,
      rotation: 0,
      shouldBreakMaskChain: false,
      exportOptions: { _class: 'exportOptions', exportFormats: [], includedLayerIds: [], layerOptions: 0, shouldTrim: false },
      frame: makeSketchFrame(0, 0, 1440, 900),
      hasClickThrough: true,
      horizontalRulerData: { _class: 'rulerData', base: 0, guides: [] },
      verticalRulerData: { _class: 'rulerData', base: 0, guides: [] },
      includeInCloudUpload: true,
      style: {
        _class: 'style',
        do_objectID: makeSketchUuid(`pstyle_${pageUuid}`, ++seq.n),
        endMarkerType: 0,
        miterLimit: 10,
        startMarkerType: 0,
        windingRule: 1
      },
      userInfo: { 'com.leanui': { backgroundColor: scene.backgroundColor, activeMode: scene.activeMode } },
      layers: sketchLayers
    };

    pageRefs.push({
      _class: 'MSJSONFileReference',
      _ref_class: 'MSImmutablePage',
      _ref: `pages/${pageUuid}`
    });
    pagesAndArtboards[pageUuid] = {
      name: scene.pageName || `Page ${idx + 1}`,
      artboards: artboardMeta
    };
    userObj[pageUuid] = { scrollOrigin: '{0, 0}', zoomValue: 1 };
  });

  const docUuid = makeSketchUuid(`doc_${docName}`, ++seq.n);
  const documentJson: Record<string, unknown> = {
    _class: 'document',
    do_objectID: docUuid,
    colorSpace: 0,
    currentPageIndex: 0,
    assets: {
      _class: 'assetCollection',
      do_objectID: makeSketchUuid(`assets_${docName}`, ++seq.n),
      colorAssets: [],
      gradientAssets: [],
      imageCollection: { _class: 'imageCollection', images: {} },
      images: []
    },
    foreignLayerStyles: [],
    foreignSwatches: [],
    foreignSymbols: [],
    foreignTextStyles: [],
    layerStyles: { _class: 'sharedStyleContainer', objects: [] },
    layerTextStyles: { _class: 'sharedTextStyleContainer', objects: [] },
    sharedSwatches: {
      _class: 'swatchContainer',
      do_objectID: makeSketchUuid(`swatches_${docName}`, ++seq.n),
      objects: [...swatchMap.values()]
    },
    pages: pageRefs
  };

  const metaJson: Record<string, unknown> = {
    commit: 'leanui-sketch-v146',
    pagesAndArtboards,
    version: 146,
    fonts: ['Inter'],
    compatibilityVersion: 99,
    app: 'com.bohemiancoding.sketch3',
    autosaved: 0,
    variant: 'NONAPPSTORE',
    created: {
      commit: 'leanui-sketch-v146',
      appVersion: '100.3',
      build: 180120,
      app: 'com.bohemiancoding.sketch3',
      compatibilityVersion: 99,
      version: 146,
      variant: 'NONAPPSTORE'
    },
    saveHistory: ['NONAPPSTORE.180120'],
    appVersion: '100.3',
    build: 180120
  };

  return { document: documentJson, meta: metaJson, user: userObj, pages, stats };
}

/** Export a LeanUI SpecGraph as structured Sketch JSON (`document`, `meta`, `user`, `pages`). */
export function exportGraphToSketchJsonBundle(
  graph: SpecGraph,
  options: SketchExportOptions = {}
): SketchJsonBundle {
  const scene = projectGraphToDesignScene(graph, options.mode);
  return buildSketchBundleForScenes(options.fileName || scene.exportFileName || graph.title, [scene]);
}

/** Export a LeanUI SpecGraph as a real native `.sketch` PKZIP archive. */
export function exportGraphToSketchArchive(
  graph: SpecGraph,
  options: SketchExportOptions = {}
): Uint8Array {
  const scene = projectGraphToDesignScene(graph, options.mode);
  const bundle = buildSketchBundleForScenes(options.fileName || scene.exportFileName || graph.title, [scene]);
  const files: Record<string, string | Uint8Array> = {
    'document.json': JSON.stringify(bundle.document, null, 2),
    'meta.json': JSON.stringify(bundle.meta, null, 2),
    'user.json': JSON.stringify(bundle.user, null, 2)
  };
  for (const [pagePath, pageObj] of Object.entries(bundle.pages)) {
    files[pagePath] = JSON.stringify(pageObj, null, 2);
  }
  if (options.includePreviewPng !== false) {
    const bg = hexToRgba01(scene.backgroundColor, 1);
    files['previews/preview.png'] = buildMinimalPreviewPng(
      160,
      100,
      [Math.round(bg.r * 255), Math.round(bg.g * 255), Math.round(bg.b * 255)],
      [245, 158, 11]
    );
  }
  return writeZipArchive(files, { compress: true });
}

/** Export an entire multi-module LeanUI Solution as a multi-page `.sketch` native archive. */
export function exportSolutionToSketchArchive(
  solution: LeanUISolution,
  options: SketchExportOptions = {}
): Uint8Array {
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
  const bundle = buildSketchBundleForScenes(options.fileName || solution.name, scenes);
  const files: Record<string, string | Uint8Array> = {
    'document.json': JSON.stringify(bundle.document, null, 2),
    'meta.json': JSON.stringify(bundle.meta, null, 2),
    'user.json': JSON.stringify(bundle.user, null, 2)
  };
  for (const [pagePath, pageObj] of Object.entries(bundle.pages)) {
    files[pagePath] = JSON.stringify(pageObj, null, 2);
  }
  if (options.includePreviewPng !== false) {
    files['previews/preview.png'] = buildMinimalPreviewPng(160, 100, [248, 250, 252], [245, 158, 11]);
  }
  return writeZipArchive(files, { compress: true });
}

/* =========================================================================
 * 4. SKETCH READER (`.sketch` PKZIP ARCHIVE OR RAW SKETCH JSON -> CANONICAL)
 * ========================================================================= */

function parseSketchStyle(styleObj: unknown): {
  fills: CanonicalPaint[];
  strokes: CanonicalPaint[];
  effects: CanonicalEffect[];
  opacity: number;
} {
  const style = (styleObj && typeof styleObj === 'object' ? styleObj : {}) as Record<string, unknown>;
  const ctx = (style.contextSettings || {}) as { opacity?: number };
  const opacity = typeof ctx.opacity === 'number' ? ctx.opacity : 1;

  const fills: CanonicalPaint[] = [];
  if (Array.isArray(style.fills)) {
    for (const raw of style.fills as Array<Record<string, unknown>>) {
      if (raw.isEnabled === false) continue;
      const fillType = Number(raw.fillType ?? 0);
      const fCtx = (raw.contextSettings || {}) as { opacity?: number };
      const fOp = typeof fCtx.opacity === 'number' ? fCtx.opacity : 1;
      if (fillType === 1 && raw.gradient && typeof raw.gradient === 'object') {
        const grad = raw.gradient as { gradientType?: number; stops?: Array<{ color?: unknown }> };
        const stops = Array.isArray(grad.stops) ? grad.stops : [];
        const c0 = fromSketchColor(stops[0]?.color);
        const c1 = fromSketchColor(stops[stops.length - 1]?.color);
        fills.push({
          role: 'fill',
          type: grad.gradientType === 1 ? 'GRADIENT_RADIAL' : grad.gradientType === 2 ? 'GRADIENT_ANGULAR' : 'GRADIENT_LINEAR',
          color: c0.hex,
          gradientEndColor: c1.hex,
          opacity: c0.alpha * fOp
        });
      } else if (fillType === 4) {
        fills.push({ role: 'fill', type: 'IMAGE', color: '#e2e8f0', opacity: fOp });
      } else {
        const col = fromSketchColor(raw.color);
        fills.push({ role: 'fill', type: 'SOLID', color: col.hex, opacity: col.alpha * fOp });
      }
    }
  }

  const strokes: CanonicalPaint[] = [];
  if (Array.isArray(style.borders)) {
    for (const raw of style.borders as Array<Record<string, unknown>>) {
      if (raw.isEnabled === false) continue;
      const col = fromSketchColor(raw.color);
      const pos = Number(raw.position ?? 1);
      strokes.push({
        role: 'stroke',
        type: 'SOLID',
        color: col.hex,
        opacity: col.alpha,
        strokeWeight: Number(raw.thickness ?? 1),
        strokeAlign: pos === 2 ? 'OUTSIDE' : pos === 0 ? 'CENTER' : 'INSIDE'
      });
    }
  }

  const effects: CanonicalEffect[] = [];
  if (Array.isArray(style.shadows)) {
    for (const s of style.shadows as Array<Record<string, unknown>>) {
      if (s.isEnabled === false) continue;
      const col = fromSketchColor(s.color);
      effects.push({
        type: 'DROP_SHADOW',
        color: col.hex,
        opacity: col.alpha,
        offsetX: Number(s.offsetX ?? 0),
        offsetY: Number(s.offsetY ?? 4),
        radius: Number(s.blurRadius ?? 12),
        spread: Number(s.spread ?? 0),
        visible: true
      });
    }
  }
  if (Array.isArray(style.innerShadows)) {
    for (const s of style.innerShadows as Array<Record<string, unknown>>) {
      if (s.isEnabled === false) continue;
      const col = fromSketchColor(s.color);
      effects.push({
        type: 'INNER_SHADOW',
        color: col.hex,
        opacity: col.alpha,
        offsetX: Number(s.offsetX ?? 0),
        offsetY: Number(s.offsetY ?? 2),
        radius: Number(s.blurRadius ?? 8),
        spread: Number(s.spread ?? 0),
        visible: true
      });
    }
  }
  if (style.blur && typeof style.blur === 'object') {
    const b = style.blur as { isEnabled?: boolean; radius?: number; type?: number };
    if (b.isEnabled) {
      effects.push({
        type: b.type === 3 ? 'BACKGROUND_BLUR' : 'LAYER_BLUR',
        color: '#ffffff',
        opacity: 1,
        offsetX: 0,
        offsetY: 0,
        radius: Number(b.radius ?? 10),
        spread: 0,
        visible: true
      });
    }
  }

  return { fills, strokes, effects, opacity };
}

function parsePostScriptFont(psName: string): { family: string; weight: number } {
  const raw = String(psName || 'Inter-Regular');
  const [familyPart, ...rest] = raw.split('-');
  const weightTag = rest.join('-').toLowerCase();
  let weight = 400;
  if (weightTag.includes('black') || weightTag.includes('heavy')) weight = 900;
  else if (weightTag.includes('extrabold') || weightTag.includes('ultrabold')) weight = 800;
  else if (weightTag.includes('semibold') || weightTag.includes('demibold')) weight = 600;
  else if (weightTag.includes('bold')) weight = 700;
  else if (weightTag.includes('medium')) weight = 500;
  else if (weightTag.includes('light')) weight = 300;
  else if (weightTag.includes('thin')) weight = 200;
  return { family: familyPart || 'Inter', weight };
}

function convertSketchLayer(raw: Record<string, unknown>): CanonicalDesignLayer | null {
  const cls = String(raw._class || '').toLowerCase();
  if (cls === 'slice') return null;

  const frame = (raw.frame || {}) as { x?: number; y?: number; width?: number; height?: number };
  const x = Number(frame.x ?? 0);
  const y = Number(frame.y ?? 0);
  const width = Math.max(1, Number(frame.width ?? 120));
  const height = Math.max(1, Number(frame.height ?? 40));

  const parsedStyle = parseSketchStyle(raw.style);
  const userInfo = ((raw.userInfo as Record<string, unknown> | undefined)?.['com.leanui'] || {}) as Record<string, unknown>;
  const gl = (raw.groupLayout || {}) as Record<string, unknown>;

  let layoutMode: CanonicalDesignLayer['layoutMode'] = 'NONE';
  if (userInfo.layoutMode === 'HORIZONTAL' || userInfo.layoutMode === 'VERTICAL') {
    layoutMode = userInfo.layoutMode;
  } else if (gl._class === 'MSImmutableInferredGroupLayout') {
    layoutMode = Number(gl.axis) === 0 ? 'HORIZONTAL' : 'VERTICAL';
  }

  const rawLayers = Array.isArray(raw.layers) ? (raw.layers as Record<string, unknown>[]) : [];
  let effectiveFills = parsedStyle.fills;
  let effectiveStrokes = parsedStyle.strokes;
  let effectiveEffects = parsedStyle.effects;
  let cornerRadius = Number(raw.fixedRadius ?? userInfo.cornerRadius ?? 0);

  // If this is a Sketch group with a tagged background rectangle from LeanUI, hoist its fill/stroke/radius back onto the frame
  let filteredChildren = rawLayers;
  if (cls === 'group' && rawLayers.length > 0) {
    const first = rawLayers[0];
    const firstMeta = ((first.userInfo as Record<string, unknown> | undefined)?.['com.leanui'] || {}) as Record<string, unknown>;
    if (first._class === 'rectangle' && firstMeta.role === 'frameBackground') {
      const bgStyle = parseSketchStyle(first.style);
      if (effectiveFills.length === 0) effectiveFills = bgStyle.fills;
      if (effectiveStrokes.length === 0) effectiveStrokes = bgStyle.strokes;
      if (effectiveEffects.length === 0) effectiveEffects = bgStyle.effects;
      if (!cornerRadius) cornerRadius = Number(first.fixedRadius ?? 0);
      filteredChildren = rawLayers.slice(1);
    }
  }

  // Handle artboard / symbolMaster backgroundColor
  if ((cls === 'artboard' || cls === 'symbolmaster') && raw.hasBackgroundColor && raw.backgroundColor && effectiveFills.length === 0) {
    const bgCol = fromSketchColor(raw.backgroundColor);
    effectiveFills = [{ role: 'fill', type: 'SOLID', color: bgCol.hex, opacity: bgCol.alpha }];
  }

  let kind: CanonicalLayerKind = 'FRAME';
  if (cls === 'symbolmaster') kind = 'COMPONENT';
  else if (cls === 'symbolinstance') kind = 'INSTANCE';
  else if (cls === 'text') kind = 'TEXT';
  else if (cls === 'oval') kind = 'ELLIPSE';
  else if (cls === 'rectangle') kind = 'RECTANGLE';
  else if (cls === 'shapepath' || cls === 'shapegroup' || cls === 'star' || cls === 'polygon' || cls === 'triangle') kind = 'VECTOR';
  else if (cls === 'bitmap') kind = 'RECTANGLE';
  else if (cls === 'group') kind = 'GROUP';
  else kind = 'FRAME';

  const base: CanonicalDesignLayer = {
    sourceId: String(cls === 'symbolmaster' && raw.symbolID ? raw.symbolID : raw.do_objectID || `sk_${Math.random().toString(36).slice(2, 8)}`),
    name: String(raw.name || kind),
    kind,
    x,
    y,
    width,
    height,
    cornerRadius,
    opacity: parsedStyle.opacity,
    visible: raw.isVisible !== false,
    clipContent: cls === 'artboard' || cls === 'symbolmaster',
    rotation: typeof raw.rotation === 'number' ? raw.rotation : 0,
    fillColor: effectiveFills[0]?.color,
    strokeColor: effectiveStrokes[0]?.color,
    strokeWeight: effectiveStrokes[0]?.strokeWeight || 0,
    fills: effectiveFills,
    strokes: effectiveStrokes,
    effects: effectiveEffects,
    layoutMode,
    itemSpacing: Number(userInfo.itemSpacing ?? gl.itemSpacing ?? 0),
    paddingTop: Number(userInfo.paddingTop ?? gl.paddingTop ?? 0),
    paddingRight: Number(userInfo.paddingRight ?? gl.paddingRight ?? 0),
    paddingBottom: Number(userInfo.paddingBottom ?? gl.paddingBottom ?? 0),
    paddingLeft: Number(userInfo.paddingLeft ?? gl.paddingLeft ?? 0),
    primaryAxisAlignItems: (['MIN', 'CENTER', 'MAX', 'SPACE_BETWEEN'].includes(String(userInfo.primaryAxisAlignItems))
      ? String(userInfo.primaryAxisAlignItems)
      : Number(gl.layoutAnchor) === 1
        ? 'CENTER'
        : Number(gl.layoutAnchor) === 2
          ? 'MAX'
          : 'MIN') as CanonicalDesignLayer['primaryAxisAlignItems'],
    counterAxisAlignItems: (['MIN', 'CENTER', 'MAX', 'BASELINE'].includes(String(userInfo.counterAxisAlignItems))
      ? String(userInfo.counterAxisAlignItems)
      : 'MIN') as CanonicalDesignLayer['counterAxisAlignItems'],
    children: []
  };

  if (cls === 'text') {
    const attrStr = (raw.attributedString || {}) as {
      string?: string;
      attributes?: Array<{ attributes?: Record<string, unknown> }>;
    };
    const styleTextAttrs = (
      ((raw.style as Record<string, unknown> | undefined)?.textStyle as Record<string, unknown> | undefined)
        ?.encodedAttributes || {}
    ) as Record<string, unknown>;
    const firstAttrs = attrStr.attributes?.[0]?.attributes || styleTextAttrs;
    const fontDesc = (firstAttrs.MSAttributedStringFontAttribute as { attributes?: { name?: string; size?: number } } | undefined)
      ?.attributes;
    const { family, weight } = parsePostScriptFont(fontDesc?.name || 'Inter-Regular');
    const colorAttr = firstAttrs.MSAttributedStringColorAttribute;
    const textCol = colorAttr ? fromSketchColor(colorAttr) : { hex: effectiveFills[0]?.color || '#0f172a', alpha: 1 };
    const pStyle = (firstAttrs.paragraphStyle || {}) as { alignment?: number; minimumLineHeight?: number; maximumLineHeight?: number };
    const alignIdx = Number(pStyle.alignment ?? 0);
    const align: CanonicalDesignLayer['textAlignHorizontal'] =
      alignIdx === 1 ? 'RIGHT' : alignIdx === 2 ? 'CENTER' : alignIdx === 3 ? 'JUSTIFIED' : 'LEFT';
    const fontSize = Number(fontDesc?.size ?? 15);

    base.characters = typeof attrStr.string === 'string' ? attrStr.string : String(raw.name || '');
    base.fontFamily = family;
    base.fontWeight = weight;
    base.fontSize = fontSize;
    base.lineHeight = Number(pStyle.minimumLineHeight || pStyle.maximumLineHeight || Math.round(fontSize * 1.4));
    base.letterSpacing = Number(firstAttrs.kerning ?? 0);
    base.textAlignHorizontal = align;
    base.fillColor = textCol.hex;
    base.opacity = textCol.alpha * parsedStyle.opacity;
  } else if (cls === 'symbolinstance') {
    base.componentRef = String(raw.symbolID || '');
    const overrides = Array.isArray(raw.overrideValues) ? (raw.overrideValues as Array<{ overrideName?: string; value?: unknown }>) : [];
    const strOv = overrides.find((o) => String(o.overrideName || '').includes('stringValue') && typeof o.value === 'string');
    if (strOv) base.textOverride = String(strOv.value);
  } else if (cls === 'shapepath' || cls === 'star' || cls === 'polygon' || cls === 'triangle') {
    base.shapeKind = cls === 'star' ? 'star' : cls === 'polygon' || cls === 'triangle' ? 'polygon' : 'path';
    if (cls === 'star') base.sides = Number(raw.numberOfPoints ?? 5);
    if (cls === 'polygon') base.sides = Number(raw.numberOfPoints ?? 6);
    if (cls === 'triangle') base.sides = 3;
    const svgPath = sketchCurvePointsToSvgPath(raw.points, width, height, raw.isClosed !== false);
    if (svgPath) base.pathData = svgPath;
  } else if (cls === 'shapegroup') {
    // Flatten single-child shapeGroup path data cleanly
    const subPath = rawLayers.find((l) => l._class === 'shapePath' || l._class === 'rectangle' || l._class === 'oval');
    if (subPath) {
      if (subPath._class === 'oval') {
        base.kind = 'ELLIPSE';
        base.shapeKind = 'ellipse';
      } else if (subPath._class === 'rectangle') {
        base.kind = 'RECTANGLE';
        base.shapeKind = 'rectangle';
        base.cornerRadius = Number(subPath.fixedRadius ?? cornerRadius);
      } else {
        base.shapeKind = 'path';
        base.pathData = sketchCurvePointsToSvgPath(subPath.points, width, height, subPath.isClosed !== false);
      }
    }
  } else if (cls === 'artboard' || cls === 'symbolmaster' || cls === 'group') {
    base.children = filteredChildren
      .map((ch) => convertSketchLayer(ch))
      .filter((ch): ch is CanonicalDesignLayer => ch !== null);
  }

  return base;
}

/** Parse a `.sketch` PKZIP archive OR raw Sketch JSON bundle/page into a CanonicalDesignDocument. */
export function parseSketchInput(
  input: Uint8Array | string | Record<string, unknown>,
  fileName = 'design.sketch'
): CanonicalDesignDocument {
  let docJson: Record<string, unknown> = {};
  let metaJson: Record<string, unknown> = {};
  const pageObjects: Record<string, unknown>[] = [];
  const warnings: string[] = [];
  let sourceFormat: 'sketch_archive' | 'sketch_json' = 'sketch_archive';
  let archiveFiles: string[] = [];

  if (input instanceof Uint8Array && isZipArchive(input)) {
    const files = readZipArchive(input);
    archiveFiles = Object.keys(files);
    if (!files['document.json']) {
      throw new Error('ZIP archive is missing document.json (not a valid .sketch archive)');
    }
    docJson = JSON.parse(UTF8_DEC.decode(files['document.json']));
    if (files['meta.json']) {
      try {
        metaJson = JSON.parse(UTF8_DEC.decode(files['meta.json']));
      } catch {}
    }

    const refs = Array.isArray(docJson.pages) ? (docJson.pages as Array<{ _ref?: string }>) : [];
    const loadedPaths = new Set<string>();
    for (const ref of refs) {
      const refPath = ref._ref ? `${ref._ref.replace(/\.json$/i, '')}.json` : '';
      if (refPath && files[refPath]) {
        pageObjects.push(JSON.parse(UTF8_DEC.decode(files[refPath])));
        loadedPaths.add(refPath);
      }
    }
    // Also discover any unreferenced pages/*.json
    for (const [k, v] of Object.entries(files)) {
      if (k.startsWith('pages/') && k.endsWith('.json') && !loadedPaths.has(k)) {
        pageObjects.push(JSON.parse(UTF8_DEC.decode(v)));
      }
    }
  } else {
    sourceFormat = 'sketch_json';
    const rawText = input instanceof Uint8Array ? UTF8_DEC.decode(input) : typeof input === 'string' ? input : '';
    const parsed = (typeof input === 'object' && !(input instanceof Uint8Array) ? input : JSON.parse(rawText)) as Record<string, unknown>;
    if (parsed.document && parsed.pages && typeof parsed.pages === 'object') {
      docJson = parsed.document as Record<string, unknown>;
      metaJson = (parsed.meta || {}) as Record<string, unknown>;
      const pgMap = parsed.pages as Record<string, Record<string, unknown>>;
      for (const pg of Object.values(pgMap)) {
        if (pg && typeof pg === 'object') pageObjects.push(pg);
      }
    } else if (parsed._class === 'page') {
      pageObjects.push(parsed);
    } else if (parsed._class === 'artboard' || parsed._class === 'symbolMaster' || parsed._class === 'group') {
      pageObjects.push({ _class: 'page', do_objectID: 'page_1', name: String(parsed.name || 'Imported Sketch'), layers: [parsed] });
    } else if (parsed._class === 'document') {
      docJson = parsed;
      warnings.push('Raw Sketch document.json provided without pages/*.json files.');
    } else {
      throw new Error('Unrecognized Sketch JSON structure (expected Sketch bundle, page, or artboard)');
    }
  }

  // Extract Shared Swatches -> LeanUI Color Variables
  const variables: CanonicalDesignVariable[] = [];
  const sharedSwatches = (docJson.sharedSwatches as { objects?: Array<Record<string, unknown>> } | undefined)?.objects;
  if (Array.isArray(sharedSwatches)) {
    for (const sw of sharedSwatches) {
      const col = fromSketchColor(sw.value);
      variables.push({
        sourceId: String(sw.do_objectID || `sw_${variables.length + 1}`),
        collectionName: 'Sketch Swatches',
        tokenName: String(sw.name || `swatch_${variables.length + 1}`),
        varType: 'COLOR',
        lightValue: col.hex,
        darkValue: col.hex,
        description: 'Imported from Sketch Shared Swatches'
      });
    }
  }

  const pages: CanonicalDesignPage[] = pageObjects.map((pg, idx) => {
    const pgMeta = ((pg.userInfo as Record<string, unknown> | undefined)?.['com.leanui'] || {}) as Record<string, unknown>;
    const rawLayers = Array.isArray(pg.layers) ? (pg.layers as Record<string, unknown>[]) : [];
    const layers = rawLayers
      .map((l) => convertSketchLayer(l))
      .filter((l): l is CanonicalDesignLayer => l !== null);
    return {
      sourceId: String(pg.do_objectID || `sketch_page_${idx + 1}`),
      name: String(pg.name || `Page ${idx + 1}`),
      backgroundColor: typeof pgMeta.backgroundColor === 'string' ? pgMeta.backgroundColor : '#f8fafc',
      layers
    };
  });

  const docName = fileName.replace(/\.sketch(\.json)?$|\.json$/i, '') || pages[0]?.name || 'SketchDesign';

  return {
    sourceFormat,
    fileName,
    documentName: docName,
    schemaVersion: typeof metaJson.version === 'number' ? metaJson.version : 146,
    pages,
    variables,
    warnings,
    rawMeta: {
      app: metaJson.app || 'com.bohemiancoding.sketch3',
      appVersion: metaJson.appVersion || '100.3',
      sketchVersion: metaJson.version || 146,
      archiveFiles
    }
  };
}

/** Import ANY Sketch file (`.sketch` native archive or Sketch JSON) into a LeanUI SpecGraph. */
export function importSketchToGraph(
  input: Uint8Array | string | Record<string, unknown>,
  options: DesignImportOptions & { fileName?: string } = {}
): DesignImportResult {
  const doc = parseSketchInput(input, options.fileName || 'design.sketch');
  return buildImportResultFromCanonicalDocument(doc, options);
}
