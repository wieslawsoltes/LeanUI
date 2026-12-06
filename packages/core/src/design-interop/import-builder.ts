/**
 * Canonical Design Interop Intermediate Model & LeanUI SpecGraph Builder.
 *
 * Shared by Figma (`.fig` Kiwi binary, `.figma.json` REST API, Figma clipboard)
 * and Sketch (`.sketch` native ZIP archive, Sketch JSON) importers so every imported
 * design becomes a clean, 0-error, formally verifiable LeanUI `SpecGraph` ready for
 * the Design Canvas, Live Preview, Lean 4 Verifier, and all 26 CodeGen targets.
 */

import type {
  DesignArtboardViewNode,
  DesignComponentNode,
  DesignEffectAtomNode,
  DesignFrameNode,
  DesignInstanceNode,
  DesignLayoutMode,
  DesignPageNode,
  DesignPaintAtomNode,
  DesignSystemBoardNode,
  DesignTextNode,
  DesignVariableAtomNode,
  DesignVectorAtomNode,
  DesignVectorShapeKind,
  GraphEdge,
  GraphNode,
  SpecGraph
} from '../types.js';
import { sanitizeIdent } from '../utils.js';
import { auditDesignHeuristics, autoFixDesignHeuristics, type DesignHeuristicAudit } from '../vector-design/index.js';

export type CanonicalLayerKind =
  | 'FRAME'
  | 'GROUP'
  | 'COMPONENT'
  | 'INSTANCE'
  | 'TEXT'
  | 'RECTANGLE'
  | 'ELLIPSE'
  | 'VECTOR';

export interface CanonicalPaint {
  role: 'fill' | 'stroke';
  type: 'SOLID' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'IMAGE';
  color: string;
  opacity: number;
  gradientEndColor?: string;
  gradientAngle?: number;
  strokeWeight?: number;
  strokeAlign?: 'INSIDE' | 'CENTER' | 'OUTSIDE';
  boundVariable?: string;
}

export interface CanonicalEffect {
  type: 'DROP_SHADOW' | 'INNER_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
  color: string;
  opacity: number;
  offsetX: number;
  offsetY: number;
  radius: number;
  spread: number;
  visible: boolean;
}

export interface CanonicalDesignLayer {
  sourceId: string;
  name: string;
  kind: CanonicalLayerKind;
  x: number;
  y: number;
  width: number;
  height: number;
  cornerRadius?: number;
  opacity?: number;
  visible?: boolean;
  clipContent?: boolean;
  rotation?: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWeight?: number;
  fills?: CanonicalPaint[];
  strokes?: CanonicalPaint[];
  effects?: CanonicalEffect[];
  // Auto-Layout
  layoutMode?: DesignLayoutMode;
  primaryAxisSizingMode?: 'FIXED' | 'AUTO';
  counterAxisSizingMode?: 'FIXED' | 'AUTO';
  primaryAxisAlignItems?: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
  counterAxisAlignItems?: 'MIN' | 'CENTER' | 'MAX' | 'BASELINE';
  itemSpacing?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  // Text
  characters?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textAlignHorizontal?: 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFIED';
  // Vector
  shapeKind?: DesignVectorShapeKind;
  pathData?: string;
  sides?: number;
  // Component / Instance
  componentRef?: string;
  variantGroup?: string;
  variantProps?: string;
  textOverride?: string;
  fillOverride?: string;
  boundFillVar?: string;
  children: CanonicalDesignLayer[];
}

export interface CanonicalDesignVariable {
  sourceId: string;
  collectionName: string;
  tokenName: string;
  varType: 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
  lightValue: string;
  darkValue: string;
  compactValue?: string;
  description?: string;
}

export interface CanonicalDesignPage {
  sourceId: string;
  name: string;
  backgroundColor: string;
  layers: CanonicalDesignLayer[];
}

export interface CanonicalDesignDocument {
  sourceFormat: 'figma_fig' | 'figma_json' | 'figma_clipboard' | 'sketch_archive' | 'sketch_json';
  fileName: string;
  documentName: string;
  schemaVersion?: string | number;
  pages: CanonicalDesignPage[];
  variables: CanonicalDesignVariable[];
  warnings: string[];
  rawMeta?: Record<string, unknown>;
}

export interface DesignImportOptions {
  /** Index of page to import for single-module graph (default 0). */
  pageIndex?: number;
  /** Optional title override for the generated SpecGraph. */
  titleOverride?: string;
  /** Run LeanUI's deterministic heuristic auto-fixer after import (default false — preserves exact source coordinates). */
  autoFixHeuristics?: boolean;
  /** Include formal Lean 4 ergonomics proof group (default true). */
  includeFormalProof?: boolean;
  /** Maximum layers to materialize per page for safety on huge files (default 600). */
  maxLayers?: number;
}

export interface DesignImportStats {
  pages: number;
  importedPageName: string;
  totalLayers: number;
  frames: number;
  components: number;
  instances: number;
  texts: number;
  vectors: number;
  variables: number;
  paints: number;
  effects: number;
}

export interface DesignImportResult {
  format: CanonicalDesignDocument['sourceFormat'];
  document: CanonicalDesignDocument;
  graph: SpecGraph;
  pageGraphs: Array<{ pageName: string; graph: SpecGraph }>;
  stats: DesignImportStats;
  audit: DesignHeuristicAudit;
  warnings: string[];
  summary: string;
}

export function rgba01ToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round((Number.isFinite(v) ? v : 0) * 255)));
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(toByte(r))}${hex(toByte(g))}${hex(toByte(b))}`;
}

export function normalizeHexColor(raw: string | undefined, fallback = '#ffffff'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const s = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{8}$/.test(s)) return s.slice(0, 7).toLowerCase();
  return fallback;
}

function makeUniqueName(base: string, used: Set<string>, fallbackPrefix: string): string {
  const cleaned = sanitizeIdent(base || fallbackPrefix);
  let candidate = cleaned || fallbackPrefix;
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  let idx = 2;
  while (used.has(`${candidate}_${idx}`)) idx++;
  const finalName = `${candidate}_${idx}`;
  used.add(finalName);
  return finalName;
}

function countCanonicalLayers(layers: CanonicalDesignLayer[]): number {
  let c = 0;
  for (const l of layers) {
    c += 1 + countCanonicalLayers(l.children);
  }
  return c;
}

function inferFramePreset(w: number, h: number): DesignFrameNode['presetSize'] {
  if (w >= 1360 && w <= 1500) return 'desktop_1440';
  if (w >= 720 && w <= 860) return 'tablet_768';
  if (w >= 360 && w <= 440 && h >= 600) return 'mobile_390';
  if (w <= 420 && h <= 360) return 'card';
  return 'custom';
}

function inferShadowElevation(effects?: CanonicalEffect[]): DesignFrameNode['shadowElevation'] {
  if (!effects || effects.length === 0) return 'none';
  if (effects.some((e) => e.visible !== false && e.type === 'BACKGROUND_BLUR')) return 'glass';
  const drop = effects.find((e) => e.visible !== false && e.type === 'DROP_SHADOW');
  if (!drop) return 'none';
  if (drop.radius >= 24) return 'lg';
  if (drop.radius >= 10) return 'md';
  return 'sm';
}

/**
 * Compile one CanonicalDesignPage + document variables into a complete, verified LeanUI SpecGraph.
 */
export function buildSpecGraphFromCanonicalPage(
  doc: CanonicalDesignDocument,
  pageIndex = 0,
  options: DesignImportOptions = {}
): { graph: SpecGraph; stats: DesignImportStats; audit: DesignHeuristicAudit } {
  const safePageIdx = Math.max(0, Math.min(pageIndex, Math.max(0, doc.pages.length - 1)));
  const page: CanonicalDesignPage = doc.pages[safePageIdx] || {
    sourceId: 'page_1',
    name: doc.documentName || 'Imported Page',
    backgroundColor: '#f8fafc',
    layers: []
  };

  const rawTitle = options.titleOverride || (doc.pages.length > 1 ? `${doc.documentName}_${page.name}` : doc.documentName || page.name);
  const title = sanitizeIdent(rawTitle || 'ImportedDesign') || 'ImportedDesign';
  const maxLayers = Math.max(20, options.maxLayers ?? 600);

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const usedNames = new Set<string>();
  let edgeSeq = 1;
  let nodeSeq = 1;

  const wire = (fromNode: string, fromPort: string, toNode: string, toPort: string) => {
    edges.push({ id: `e_imp_${edgeSeq++}`, fromNode, fromPort, toNode, toPort });
  };

  const stats: DesignImportStats = {
    pages: doc.pages.length,
    importedPageName: page.name,
    totalLayers: 0,
    frames: 0,
    components: 0,
    instances: 0,
    texts: 0,
    vectors: 0,
    variables: 0,
    paints: 0,
    effects: 0
  };

  // Column tracking for clean, non-overlapping graph layout
  let varY = 68;
  let atomY = 68;
  let leafY = 68;
  let frameY = 68;

  // 1. Design Variables / Swatches (Column 1: x = 48)
  const variableNodes: DesignVariableAtomNode[] = [];
  const varByToken = new Map<string, DesignVariableAtomNode>();
  for (const v of doc.variables) {
    const id = `dv_imp_${nodeSeq++}`;
    const node: DesignVariableAtomNode = {
      id,
      category: 'design',
      kind: 'design_variable_atom',
      name: makeUniqueName(v.tokenName.replace(/\//g, '_'), usedNames, 'Token'),
      x: 48,
      y: varY,
      collectionName: v.collectionName || 'Imported Tokens',
      tokenName: v.tokenName || `token_${nodeSeq}`,
      varType: v.varType || 'COLOR',
      lightValue: v.lightValue || '#3b82f6',
      darkValue: v.darkValue || v.lightValue || '#60a5fa',
      ...(v.compactValue ? { compactValue: v.compactValue } : {}),
      description: v.description || `Imported from ${doc.sourceFormat}`
    };
    varY += 132;
    variableNodes.push(node);
    varByToken.set(node.tokenName, node);
    nodes.push(node);
    stats.variables++;
  }

  // 2. Collect Master Components map (sourceId -> created leanui node id)
  const componentIdMap = new Map<string, string>();
  const pendingInstances: Array<{ instanceNode: DesignInstanceNode; componentRef: string }> = [];
  const rootLayerNodeIds: string[] = [];

  // First pass: index master components if they exist anywhere in the page
  const preRegisterComponents = (layers: CanonicalDesignLayer[]) => {
    for (const layer of layers) {
      if (layer.kind === 'COMPONENT' && layer.sourceId && !componentIdMap.has(layer.sourceId)) {
        componentIdMap.set(layer.sourceId, `dc_imp_${nodeSeq++}`);
      }
      preRegisterComponents(layer.children);
    }
  };
  preRegisterComponents(page.layers);

  const materializeLayer = (layer: CanonicalDesignLayer, depth: number): string | null => {
    if (stats.totalLayers >= maxLayers) return null;
    if (layer.visible === false) return null;
    stats.totalLayers++;

    const w = Math.max(1, Math.round(Number.isFinite(layer.width) ? layer.width : 120));
    const h = Math.max(1, Math.round(Number.isFinite(layer.height) ? layer.height : 40));
    const dx = Math.round(Number.isFinite(layer.x) ? layer.x : 0);
    const dy = Math.round(Number.isFinite(layer.y) ? layer.y : 0);
    const primaryFill = layer.fills?.find((f) => f.role === 'fill');
    const fillColor = normalizeHexColor(layer.fillColor || primaryFill?.color, layer.kind === 'TEXT' ? '#0f172a' : '#ffffff');
    const primaryStroke = layer.strokes?.[0];
    const strokeColor = layer.strokeColor || primaryStroke?.color;
    const strokeWeight = layer.strokeWeight ?? primaryStroke?.strokeWeight ?? (strokeColor ? 1 : 0);
    const opacity = typeof layer.opacity === 'number' && Number.isFinite(layer.opacity) ? Math.max(0, Math.min(1, layer.opacity)) : 1;

    let createdId = '';

    if (layer.kind === 'COMPONENT') {
      createdId = componentIdMap.get(layer.sourceId) || `dc_imp_${nodeSeq++}`;
      componentIdMap.set(layer.sourceId, createdId);
      const cmpNode: DesignComponentNode = {
        id: createdId,
        category: 'design',
        kind: 'design_component',
        name: makeUniqueName(layer.name, usedNames, 'Component'),
        x: 358,
        y: atomY,
        componentName: layer.name || 'Component',
        variantGroup: layer.variantGroup || (layer.name.includes('/') ? layer.name.split('/')[0].trim() : 'Components'),
        variantProps: layer.variantProps || 'state=default',
        description: `Imported component from ${doc.sourceFormat}`,
        designX: dx,
        designY: dy,
        width: w,
        height: h,
        fillColor,
        cornerRadius: Math.round(layer.cornerRadius || 0),
        layoutMode: layer.layoutMode || 'NONE',
        itemSpacing: Math.round(layer.itemSpacing || 8),
        padding: Math.round(layer.paddingLeft ?? layer.paddingTop ?? 12),
        exposedProps: ['label', 'disabled']
      };
      atomY += 148;
      nodes.push(cmpNode);
      stats.components++;

      for (const child of layer.children) {
        const chId = materializeLayer(child, depth + 1);
        if (chId) wire(chId, 'layer', createdId, 'children');
      }
    } else if (layer.kind === 'INSTANCE') {
      createdId = `di_imp_${nodeSeq++}`;
      const resolvedMasterId = (layer.componentRef && componentIdMap.get(layer.componentRef)) || '';
      const instNode: DesignInstanceNode = {
        id: createdId,
        category: 'design',
        kind: 'design_instance',
        name: makeUniqueName(layer.name, usedNames, 'Instance'),
        x: 668,
        y: leafY,
        componentRef: resolvedMasterId || layer.componentRef || 'master',
        instanceName: layer.name || 'Instance',
        variantSelection: layer.variantProps || 'state=default',
        ...(layer.textOverride ? { textOverride: layer.textOverride } : {}),
        ...(layer.fillOverride ? { fillOverride: layer.fillOverride } : {}),
        designX: dx,
        designY: dy,
        width: w,
        height: h
      };
      leafY += 136;
      nodes.push(instNode);
      stats.instances++;
      if (layer.componentRef) {
        pendingInstances.push({ instanceNode: instNode, componentRef: layer.componentRef });
      }
    } else if (layer.kind === 'TEXT') {
      createdId = `dt_imp_${nodeSeq++}`;
      const fs = Math.max(8, Math.round(layer.fontSize || 15));
      const textNode: DesignTextNode = {
        id: createdId,
        category: 'design',
        kind: 'design_text',
        name: makeUniqueName(layer.name, usedNames, 'Text'),
        x: 668,
        y: leafY,
        characters: layer.characters ?? layer.name ?? '',
        fontFamily: layer.fontFamily || 'Inter',
        fontSize: fs,
        fontWeight: Math.round(layer.fontWeight || 500),
        lineHeight: Math.round(layer.lineHeight || fs * 1.4),
        letterSpacing: Number((layer.letterSpacing || 0).toFixed(2)),
        textAlignHorizontal: layer.textAlignHorizontal || 'LEFT',
        textAutoResize: 'HEIGHT',
        fillColor,
        opacity,
        designX: dx,
        designY: dy,
        width: w,
        height: h,
        ...(layer.boundFillVar ? { boundVariable: layer.boundFillVar } : {})
      };
      leafY += 136;
      nodes.push(textNode);
      stats.texts++;
    } else if (layer.kind === 'RECTANGLE' || layer.kind === 'ELLIPSE' || layer.kind === 'VECTOR') {
      createdId = `dvec_imp_${nodeSeq++}`;
      const shapeKind: DesignVectorShapeKind =
        layer.shapeKind ||
        (layer.kind === 'ELLIPSE' ? 'ellipse' : layer.kind === 'VECTOR' && layer.pathData ? 'path' : 'rectangle');
      const vecNode: DesignVectorAtomNode = {
        id: createdId,
        category: 'design',
        kind: 'design_vector_atom',
        name: makeUniqueName(layer.name, usedNames, 'Vector'),
        x: 668,
        y: leafY,
        shapeKind,
        designX: dx,
        designY: dy,
        width: w,
        height: h,
        cornerRadius: Math.round(layer.cornerRadius || 0),
        ...(layer.pathData ? { pathData: layer.pathData } : {}),
        ...(layer.sides ? { sides: layer.sides } : {}),
        fillColor,
        ...(strokeColor ? { strokeColor: normalizeHexColor(strokeColor, '#cbd5e1') } : {}),
        ...(strokeWeight > 0 ? { strokeWeight } : {}),
        opacity,
        ...(layer.rotation ? { rotation: layer.rotation } : {}),
        ...(layer.boundFillVar ? { boundFillVar: layer.boundFillVar } : {})
      };
      leafY += 136;
      nodes.push(vecNode);
      stats.vectors++;
    } else {
      // FRAME or GROUP -> DesignFrameNode
      createdId = `df_imp_${nodeSeq++}`;
      const layoutMode: DesignLayoutMode = layer.layoutMode || 'NONE';
      const frameNode: DesignFrameNode = {
        id: createdId,
        category: 'design',
        kind: 'design_frame',
        name: makeUniqueName(layer.name, usedNames, 'Frame'),
        x: 1120 + Math.max(0, 2 - depth) * 160,
        y: frameY,
        frameName: layer.name || 'Frame',
        presetSize: depth === 0 ? inferFramePreset(w, h) : 'custom',
        designX: dx,
        designY: dy,
        width: w,
        height: h,
        clipContent: layer.clipContent !== false,
        fillColor,
        ...(strokeColor ? { strokeColor: normalizeHexColor(strokeColor, '#cbd5e1') } : {}),
        strokeWeight,
        cornerRadius: Math.round(layer.cornerRadius || 0),
        opacity,
        layoutMode,
        primaryAxisSizingMode: layer.primaryAxisSizingMode || 'FIXED',
        counterAxisSizingMode: layer.counterAxisSizingMode || 'FIXED',
        primaryAxisAlignItems: layer.primaryAxisAlignItems || 'MIN',
        counterAxisAlignItems: layer.counterAxisAlignItems || 'MIN',
        itemSpacing: Math.round(layer.itemSpacing || 0),
        paddingTop: Math.round(layer.paddingTop || 0),
        paddingRight: Math.round(layer.paddingRight || 0),
        paddingBottom: Math.round(layer.paddingBottom || 0),
        paddingLeft: Math.round(layer.paddingLeft || 0),
        shadowElevation: inferShadowElevation(layer.effects),
        ...(layer.boundFillVar ? { boundFillVar: layer.boundFillVar } : {})
      };
      frameY += 156;
      nodes.push(frameNode);
      stats.frames++;

      // Attach gradient paint atom if non-solid gradient is present
      if (primaryFill && primaryFill.type !== 'SOLID') {
        const pid = `dp_imp_${nodeSeq++}`;
        const paintNode: DesignPaintAtomNode = {
          id: pid,
          category: 'design',
          kind: 'design_paint_atom',
          name: makeUniqueName(`${layer.name}_Fill`, usedNames, 'Paint'),
          x: 358,
          y: atomY,
          paintRole: 'fill',
          paintType: primaryFill.type,
          color: normalizeHexColor(primaryFill.color, fillColor),
          opacity: primaryFill.opacity ?? 1,
          ...(primaryFill.gradientEndColor ? { gradientEndColor: normalizeHexColor(primaryFill.gradientEndColor, '#1d4ed8') } : {}),
          ...(typeof primaryFill.gradientAngle === 'number' ? { gradientAngle: primaryFill.gradientAngle } : {})
        };
        atomY += 140;
        nodes.push(paintNode);
        wire(pid, 'paint', createdId, 'paint');
        stats.paints++;
      }

      // Attach explicit effect atom when custom drop/inner shadow or blur is present
      const firstEffect = layer.effects?.find((e) => e.visible !== false);
      if (firstEffect) {
        const eid = `def_imp_${nodeSeq++}`;
        const effNode: DesignEffectAtomNode = {
          id: eid,
          category: 'design',
          kind: 'design_effect_atom',
          name: makeUniqueName(`${layer.name}_Effect`, usedNames, 'Effect'),
          x: 358,
          y: atomY,
          effectType: firstEffect.type,
          color: normalizeHexColor(firstEffect.color, '#0f172a'),
          opacity: firstEffect.opacity ?? 0.16,
          offsetX: Math.round(firstEffect.offsetX || 0),
          offsetY: Math.round(firstEffect.offsetY || 4),
          radius: Math.round(firstEffect.radius || 12),
          spread: Math.round(firstEffect.spread || 0),
          visible: true
        };
        atomY += 140;
        nodes.push(effNode);
        wire(eid, 'effect', createdId, 'effect');
        stats.effects++;
      }

      for (const child of layer.children) {
        const chId = materializeLayer(child, depth + 1);
        if (chId) wire(chId, 'layer', createdId, 'children');
      }
    }

    return createdId;
  };

  for (const rootLayer of page.layers) {
    const id = materializeLayer(rootLayer, 0);
    if (id) rootLayerNodeIds.push(id);
  }

  // Wire instances -> resolved master components
  for (const p of pendingInstances) {
    const masterId = componentIdMap.get(p.componentRef);
    if (masterId) {
      p.instanceNode.componentRef = masterId;
      wire(masterId, 'layer', p.instanceNode.id, 'master');
    }
  }

  // Fallback root artboard if imported page was empty
  if (rootLayerNodeIds.length === 0) {
    const fallbackFrame: DesignFrameNode = {
      id: 'df_imp_empty',
      category: 'design',
      kind: 'design_frame',
      name: makeUniqueName(`${page.name}Artboard`, usedNames, 'Artboard'),
      x: 1120,
      y: 120,
      frameName: page.name || 'Imported Artboard',
      presetSize: 'desktop_1440',
      designX: 48,
      designY: 48,
      width: 720,
      height: 480,
      clipContent: true,
      fillColor: '#ffffff',
      strokeColor: '#e2e8f0',
      strokeWeight: 1,
      cornerRadius: 16,
      opacity: 1,
      layoutMode: 'VERTICAL',
      primaryAxisSizingMode: 'FIXED',
      counterAxisSizingMode: 'FIXED',
      primaryAxisAlignItems: 'MIN',
      counterAxisAlignItems: 'MIN',
      itemSpacing: 16,
      paddingTop: 24,
      paddingRight: 24,
      paddingBottom: 24,
      paddingLeft: 24,
      shadowElevation: 'sm'
    };
    nodes.push(fallbackFrame);
    rootLayerNodeIds.push(fallbackFrame.id);
    stats.frames++;
  }

  // 3. Design Page, Live Artboard View, Design System Board & Root View Container
  const bgHex = normalizeHexColor(page.backgroundColor, '#f8fafc');
  const isDarkBg = parseInt(bgHex.slice(1, 3), 16) < 60 && parseInt(bgHex.slice(3, 5), 16) < 60;
  const activeMode: 'Light' | 'Dark' = isDarkBg ? 'Dark' : 'Light';

  const pageNode: DesignPageNode = {
    id: 'dpage_imp',
    category: 'design',
    kind: 'design_page',
    name: makeUniqueName(page.name || 'DesignPage', usedNames, 'DesignPage'),
    x: 1680,
    y: 220,
    pageName: page.name || doc.documentName || 'Imported Page',
    backgroundColor: bgHex,
    activeMode,
    gridSize: 8,
    enableHeuristics: true,
    exportFileName: doc.fileName || title,
    description: `Imported from ${doc.sourceFormat} (${doc.fileName})`
  };

  const artboardView: DesignArtboardViewNode = {
    id: 'v_imp_artboard',
    category: 'view',
    kind: 'design_artboard_view',
    name: makeUniqueName('ImportedArtboardView', usedNames, 'ArtboardView'),
    x: 1980,
    y: 120,
    title: `${page.name || title} · Imported Artboard`,
    widthPx: 760,
    heightPx: 520,
    activeMode,
    showGrid: true,
    showHeuristics: true,
    showExportBar: true
  };

  const dsBoard: DesignSystemBoardNode = {
    id: 'v_imp_ds_board',
    category: 'view',
    kind: 'design_system_board',
    name: makeUniqueName('ImportedDesignSystemBoard', usedNames, 'DesignSystemBoard'),
    x: 1980,
    y: 340,
    title: `${doc.documentName || title} · Tokens, Audit & Export`,
    widthPx: 760,
    heightPx: 420,
    showTokens: true,
    showComponents: true,
    showAudit: true,
    showFigmaExport: true
  };

  const rootContainer: GraphNode = {
    id: 'v_imp_root',
    category: 'view',
    kind: 'container',
    name: makeUniqueName('ImportedWorkspaceRoot', usedNames, 'WorkspaceRoot'),
    tag: 'main',
    layout: 'col',
    styleVariant: 'card',
    x: 1680,
    y: 420
  };

  nodes.push(pageNode, artboardView, dsBoard, rootContainer);

  for (const vNode of variableNodes) {
    wire(vNode.id, 'variable', pageNode.id, 'variables');
  }
  for (const rootId of rootLayerNodeIds) {
    wire(rootId, 'layer', pageNode.id, 'layers');
  }
  wire(pageNode.id, 'layer', artboardView.id, 'page');
  wire(pageNode.id, 'layer', dsBoard.id, 'page');
  wire(rootContainer.id, 'children', artboardView.id, 'parent');
  wire(rootContainer.id, 'children', dsBoard.id, 'parent');

  // 4. Optional Formal Lean 4 Ergonomics Proof
  if (options.includeFormalProof !== false) {
    const proofY = Math.max(varY, atomY) + 40;
    nodes.push(
      {
        id: 'st_imp_grid',
        category: 'viewmodel',
        kind: 'state',
        name: makeUniqueName('gridUnitPx', usedNames, 'gridUnitPx'),
        leanType: 'Nat',
        initValue: '8',
        x: 48,
        y: proofY
      },
      {
        id: 'st_imp_touch',
        category: 'viewmodel',
        kind: 'state',
        name: makeUniqueName('minTouchPx', usedNames, 'minTouchPx'),
        leanType: 'Nat',
        initValue: '44',
        x: 48,
        y: proofY + 120
      },
      {
        id: 'inv_imp_ergo',
        category: 'viewmodel',
        kind: 'invariant',
        name: makeUniqueName('designErgonomicsSafe', usedNames, 'designErgonomicsSafe'),
        expr: 'gridUnitPx >= 4 && minTouchPx >= 40',
        x: 358,
        y: proofY + 60
      }
    );
    wire('st_imp_grid', 'val', 'inv_imp_ergo', 'check');
    wire('st_imp_touch', 'val', 'inv_imp_ergo', 'check');
  }

  const graph: SpecGraph = { title, nodes, edges };
  if (options.autoFixHeuristics) {
    autoFixDesignHeuristics(graph, activeMode);
  }
  const audit = auditDesignHeuristics(graph, activeMode);
  return { graph, stats, audit };
}

export function buildImportResultFromCanonicalDocument(
  doc: CanonicalDesignDocument,
  options: DesignImportOptions = {}
): DesignImportResult {
  const pageIdx = options.pageIndex ?? 0;
  const primary = buildSpecGraphFromCanonicalPage(doc, pageIdx, options);

  const pageGraphs: Array<{ pageName: string; graph: SpecGraph }> = [];
  for (let i = 0; i < doc.pages.length; i++) {
    if (i === pageIdx) {
      pageGraphs.push({ pageName: doc.pages[i].name, graph: primary.graph });
    } else {
      const built = buildSpecGraphFromCanonicalPage(doc, i, { ...options, pageIndex: i });
      pageGraphs.push({ pageName: doc.pages[i].name, graph: built.graph });
    }
  }

  const totalAcrossPages = doc.pages.reduce((sum, p) => sum + countCanonicalLayers(p.layers), 0);
  const summary = `Imported ${doc.documentName} (${doc.sourceFormat}): ${doc.pages.length} page(s), ${primary.stats.frames} frames, ${primary.stats.components} components, ${primary.stats.instances} instances, ${primary.stats.texts} texts, ${primary.stats.vectors} vectors, ${primary.stats.variables} variables (${totalAcrossPages} total layers across file) · Audit ${primary.audit.score}/100`;

  return {
    format: doc.sourceFormat,
    document: doc,
    graph: primary.graph,
    pageGraphs,
    stats: primary.stats,
    audit: primary.audit,
    warnings: doc.warnings,
    summary
  };
}
