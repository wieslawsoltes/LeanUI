import { createDefaultNode } from '../graph/operations.js';
import { uid } from '../utils.js';
import type {
  DesignArtboardViewNode,
  DesignComponentNode,
  DesignEffectAtomNode,
  DesignFrameNode,
  DesignInstanceNode,
  DesignLayoutAtomNode,
  DesignLayoutMode,
  DesignPageNode,
  DesignPaintAtomNode,
  DesignSystemBoardNode,
  DesignTextNode,
  DesignVariableAtomNode,
  DesignVectorAtomNode,
  GraphEdge,
  GraphNode,
  NodeKind,
  SpecGraph
} from '../types.js';

/* =========================================================================
 * 1. COLOR & WCAG CONTRAST UTILITIES (ZERO DEPENDENCIES)
 * ========================================================================= */

export interface RgbaColor {
  r: number; // 0..1
  g: number; // 0..1
  b: number; // 0..1
  a: number; // 0..1
}

export function hexToRgba01(hex: string, opacity = 1): RgbaColor {
  const raw = String(hex || '#0f172a').trim().replace(/^#/, '');
  let r = 15;
  let g = 23;
  let b = 42;
  let a = opacity;
  if (raw.length === 3) {
    r = parseInt(raw[0] + raw[0], 16);
    g = parseInt(raw[1] + raw[1], 16);
    b = parseInt(raw[2] + raw[2], 16);
  } else if (raw.length === 6 || raw.length === 8) {
    r = parseInt(raw.slice(0, 2), 16);
    g = parseInt(raw.slice(2, 4), 16);
    b = parseInt(raw.slice(4, 6), 16);
    if (raw.length === 8) a = (parseInt(raw.slice(6, 8), 16) / 255) * opacity;
  }
  if (Number.isNaN(r)) r = 15;
  if (Number.isNaN(g)) g = 23;
  if (Number.isNaN(b)) b = 42;
  return {
    r: Math.max(0, Math.min(1, r / 255)),
    g: Math.max(0, Math.min(1, g / 255)),
    b: Math.max(0, Math.min(1, b / 255)),
    a: Math.max(0, Math.min(1, Number.isFinite(a) ? a : 1))
  };
}

export function relativeLuminanceHex(hex: string): number {
  const { r, g, b } = hexToRgba01(hex);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatioHex(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminanceHex(fgHex);
  const l2 = relativeLuminanceHex(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function pickAccessibleTextColor(bgHex: string): string {
  const lum = relativeLuminanceHex(bgHex);
  return lum > 0.35 ? '#0f172a' : '#f8fafc';
}

/* =========================================================================
 * 2. BIDIRECTIONAL DESIGN SCENE PROJECTION & AUTO-LAYOUT FLEXBOX SOLVER
 * ========================================================================= */

export type DesignSceneLayerKind =
  | 'FRAME'
  | 'COMPONENT'
  | 'INSTANCE'
  | 'TEXT'
  | 'RECTANGLE'
  | 'ELLIPSE'
  | 'VECTOR';

export interface DesignResolvedPaint {
  paintRole: 'fill' | 'stroke';
  paintType: 'SOLID' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'IMAGE';
  color: string;
  opacity: number;
  gradientEndColor?: string;
  gradientAngle?: number;
  strokeWeight?: number;
  strokeAlign?: 'INSIDE' | 'CENTER' | 'OUTSIDE';
  boundVariable?: string;
}

export interface DesignResolvedEffect {
  effectType: 'DROP_SHADOW' | 'INNER_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
  color: string;
  opacity: number;
  offsetX: number;
  offsetY: number;
  radius: number;
  spread: number;
  visible: boolean;
}

export interface DesignSceneLayer {
  id: string;
  sourceNodeId: string;
  sourceNodeKind: string;
  name: string;
  layerKind: DesignSceneLayerKind;
  parentId: string | null;
  x: number;
  y: number;
  absX: number;
  absY: number;
  width: number;
  height: number;
  cornerRadius: number;
  opacity: number;
  clipContent: boolean;
  fillColor: string;
  strokeColor?: string;
  strokeWeight: number;
  fills: DesignResolvedPaint[];
  strokes: DesignResolvedPaint[];
  effects: DesignResolvedEffect[];
  layoutMode: DesignLayoutMode;
  primaryAxisSizingMode: 'FIXED' | 'AUTO';
  counterAxisSizingMode: 'FIXED' | 'AUTO';
  primaryAxisAlignItems: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
  counterAxisAlignItems: 'MIN' | 'CENTER' | 'MAX' | 'BASELINE';
  itemSpacing: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  // Text-specific
  characters?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textAlignHorizontal?: 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFIED';
  // Vector-specific
  shapeKind?: string;
  pathData?: string;
  // Component / Instance
  componentRef?: string;
  variantProps?: string;
  boundFillVar?: string;
  interactiveRole?: 'button' | 'input' | 'card' | 'nav' | 'none';
  children: DesignSceneLayer[];
}

export interface DesignResolvedVariable {
  id: string;
  sourceNodeId: string;
  collectionName: string;
  tokenName: string;
  varType: 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
  lightValue: string;
  darkValue: string;
  compactValue?: string;
  activeValue: string;
  description?: string;
}

export interface DesignSceneDocument {
  pageName: string;
  exportFileName: string;
  backgroundColor: string;
  activeMode: 'Light' | 'Dark' | 'Compact';
  gridSize: number;
  variables: DesignResolvedVariable[];
  components: DesignSceneLayer[];
  rootLayers: DesignSceneLayer[];
  flatLayers: DesignSceneLayer[];
  isTemplateScope: boolean;
}

function elevationToEffects(elevation?: string): DesignResolvedEffect[] {
  if (!elevation || elevation === 'none') return [];
  if (elevation === 'sm') {
    return [{ effectType: 'DROP_SHADOW', color: '#0f172a', opacity: 0.08, offsetX: 0, offsetY: 2, radius: 6, spread: 0, visible: true }];
  }
  if (elevation === 'md') {
    return [{ effectType: 'DROP_SHADOW', color: '#0f172a', opacity: 0.14, offsetX: 0, offsetY: 8, radius: 20, spread: -2, visible: true }];
  }
  if (elevation === 'lg') {
    return [{ effectType: 'DROP_SHADOW', color: '#0f172a', opacity: 0.22, offsetX: 0, offsetY: 16, radius: 36, spread: -4, visible: true }];
  }
  if (elevation === 'glass') {
    return [
      { effectType: 'BACKGROUND_BLUR', color: '#ffffff', opacity: 1, offsetX: 0, offsetY: 0, radius: 18, spread: 0, visible: true },
      { effectType: 'DROP_SHADOW', color: '#0f172a', opacity: 0.16, offsetX: 0, offsetY: 10, radius: 28, spread: -4, visible: true }
    ];
  }
  return [];
}

function resolveVariableColor(
  rawColor: string,
  boundVar: string | undefined,
  varMap: Map<string, DesignResolvedVariable>
): string {
  if (boundVar) {
    const v = varMap.get(boundVar) || varMap.get(boundVar.replace(/^\{|\}$/g, ''));
    if (v && v.varType === 'COLOR' && v.activeValue) return v.activeValue;
  }
  return rawColor;
}

function solveAutoLayoutRecursive(layer: DesignSceneLayer, parentAbsX: number, parentAbsY: number): void {
  layer.absX = parentAbsX + layer.x;
  layer.absY = parentAbsY + layer.y;

  if (layer.children.length === 0) return;

  if (layer.layoutMode === 'HORIZONTAL' || layer.layoutMode === 'VERTICAL') {
    const isRow = layer.layoutMode === 'HORIZONTAL';
    const gap = Math.max(0, layer.itemSpacing || 0);
    const pt = Math.max(0, layer.paddingTop || 0);
    const pr = Math.max(0, layer.paddingRight || 0);
    const pb = Math.max(0, layer.paddingBottom || 0);
    const pl = Math.max(0, layer.paddingLeft || 0);

    // Pre-solve child sizes if they hug
    for (const child of layer.children) {
      solveAutoLayoutRecursive(child, 0, 0);
    }

    const totalMainChildren = layer.children.reduce((acc, ch) => acc + (isRow ? ch.width : ch.height), 0);
    const totalGaps = Math.max(0, layer.children.length - 1) * gap;
    const maxCrossChild = layer.children.reduce((acc, ch) => Math.max(acc, isRow ? ch.height : ch.width), 0);

    if (layer.primaryAxisSizingMode === 'AUTO') {
      if (isRow) layer.width = Math.max(layer.width, pl + pr + totalMainChildren + totalGaps);
      else layer.height = Math.max(layer.height, pt + pb + totalMainChildren + totalGaps);
    }
    if (layer.counterAxisSizingMode === 'AUTO') {
      if (isRow) layer.height = Math.max(layer.height, pt + pb + maxCrossChild);
      else layer.width = Math.max(layer.width, pl + pr + maxCrossChild);
    }

    const innerMain = (isRow ? layer.width - pl - pr : layer.height - pt - pb);
    const innerCross = (isRow ? layer.height - pt - pb : layer.width - pl - pr);

    let cursorMain = isRow ? pl : pt;
    let effectiveGap = gap;
    if (layer.primaryAxisAlignItems === 'CENTER') {
      cursorMain += Math.max(0, (innerMain - (totalMainChildren + totalGaps)) / 2);
    } else if (layer.primaryAxisAlignItems === 'MAX') {
      cursorMain += Math.max(0, innerMain - (totalMainChildren + totalGaps));
    } else if (layer.primaryAxisAlignItems === 'SPACE_BETWEEN' && layer.children.length > 1) {
      effectiveGap = Math.max(gap, (innerMain - totalMainChildren) / (layer.children.length - 1));
    }

    for (const child of layer.children) {
      const childCross = isRow ? child.height : child.width;
      let crossPos = isRow ? pt : pl;
      if (layer.counterAxisAlignItems === 'CENTER') {
        crossPos += Math.max(0, (innerCross - childCross) / 2);
      } else if (layer.counterAxisAlignItems === 'MAX') {
        crossPos += Math.max(0, innerCross - childCross);
      }
      if (isRow) {
        child.x = Math.round(cursorMain);
        child.y = Math.round(crossPos);
        cursorMain += child.width + effectiveGap;
      } else {
        child.x = Math.round(crossPos);
        child.y = Math.round(cursorMain);
        cursorMain += child.height + effectiveGap;
      }
      solveAutoLayoutRecursive(child, layer.absX, layer.absY);
    }
  } else {
    for (const child of layer.children) {
      solveAutoLayoutRecursive(child, layer.absX, layer.absY);
    }
  }
}

export function projectGraphToDesignScene(
  graph: SpecGraph,
  modeOverride?: 'Light' | 'Dark' | 'Compact'
): DesignSceneDocument {
  const pageNode = graph.nodes.find((n): n is DesignPageNode => n.kind === 'design_page');
  const activeMode = modeOverride || pageNode?.activeMode || 'Light';
  const isTemplateScope = graph.nodes.some((n) => n.kind === 'tpl_root' || n.kind === 'tpl_part');

  // 1. Collect Variables (native design_variable_atom + auto-projected style / resource_bundle tokens for existing samples)
  const variables: DesignResolvedVariable[] = [];
  const varMap = new Map<string, DesignResolvedVariable>();
  for (const n of graph.nodes) {
    if (n.kind === 'design_variable_atom') {
      const vn = n as DesignVariableAtomNode;
      const activeValue =
        activeMode === 'Dark'
          ? vn.darkValue || vn.lightValue
          : activeMode === 'Compact'
            ? vn.compactValue || vn.lightValue
            : vn.lightValue;
      const rv: DesignResolvedVariable = {
        id: vn.id,
        sourceNodeId: vn.id,
        collectionName: vn.collectionName || 'Design Tokens',
        tokenName: vn.tokenName || vn.name,
        varType: vn.varType,
        lightValue: vn.lightValue,
        darkValue: vn.darkValue,
        compactValue: vn.compactValue,
        activeValue,
        description: vn.description
      };
      variables.push(rv);
      varMap.set(rv.tokenName, rv);
      varMap.set(vn.id, rv);
    } else if (n.kind === 'style') {
      const sn = n as { id: string; name: string; bgHex?: string; fgHex?: string; borderHex?: string };
      const bg = sn.bgHex;
      const fg = sn.fgHex;
      if (bg && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(bg)) {
        const tokenName = `style/${sn.name}/bg`;
        const rv: DesignResolvedVariable = {
          id: `${sn.id}_bg`,
          sourceNodeId: sn.id,
          collectionName: 'App Style Tokens',
          tokenName,
          varType: 'COLOR',
          lightValue: bg,
          darkValue: bg,
          activeValue: bg,
          description: `Background color from Style node "${sn.name}"`
        };
        variables.push(rv);
        varMap.set(tokenName, rv);
      }
      if (fg && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fg)) {
        const tokenName = `style/${sn.name}/fg`;
        const rv: DesignResolvedVariable = {
          id: `${sn.id}_fg`,
          sourceNodeId: sn.id,
          collectionName: 'App Style Tokens',
          tokenName,
          varType: 'COLOR',
          lightValue: fg,
          darkValue: fg,
          activeValue: fg,
          description: `Foreground color from Style node "${sn.name}"`
        };
        variables.push(rv);
        varMap.set(tokenName, rv);
      }
    } else if (n.kind === 'resource') {
      const rn = n as { id: string; name: string; tokens?: Array<{ key: string; lightValue?: string; darkValue?: string }> };
      if (Array.isArray(rn.tokens)) {
        for (const tk of rn.tokens.slice(0, 12)) {
          const val = String(tk.lightValue ?? '');
          const dval = String(tk.darkValue ?? val);
          const isColor = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val);
          const isFloat = /^-?\d+(\.\d+)?(px)?$/i.test(val);
          const rv: DesignResolvedVariable = {
            id: `${rn.id}_${tk.key}`,
            sourceNodeId: rn.id,
            collectionName: rn.name || 'Resource Tokens',
            tokenName: tk.key,
            varType: isColor ? 'COLOR' : isFloat ? 'FLOAT' : 'STRING',
            lightValue: val,
            darkValue: dval,
            activeValue: activeMode === 'Dark' ? dval : val,
            description: `Projected from ResourceBundle "${rn.name}"`
          };
          variables.push(rv);
          varMap.set(tk.key, rv);
        }
      }
    }
  }

  // 2. Collect Paint, Effect, and Layout atoms wired into layers
  const paintsByTarget = new Map<string, DesignResolvedPaint[]>();
  const effectsByTarget = new Map<string, DesignResolvedEffect[]>();
  const layoutByTarget = new Map<string, DesignLayoutAtomNode>();
  const nodeById = new Map<string, GraphNode>(graph.nodes.map((n) => [n.id, n]));

  for (const e of graph.edges) {
    const src = nodeById.get(e.fromNode);
    if (!src) continue;
    if (src.kind === 'design_paint_atom') {
      const pn = src as DesignPaintAtomNode;
      const arr = paintsByTarget.get(e.toNode) || [];
      arr.push({
        paintRole: pn.paintRole,
        paintType: pn.paintType,
        color: resolveVariableColor(pn.color, pn.boundVariable, varMap),
        opacity: pn.opacity,
        gradientEndColor: pn.gradientEndColor,
        gradientAngle: pn.gradientAngle,
        strokeWeight: pn.strokeWeight,
        strokeAlign: pn.strokeAlign,
        boundVariable: pn.boundVariable
      });
      paintsByTarget.set(e.toNode, arr);
    } else if (src.kind === 'design_effect_atom') {
      const en = src as DesignEffectAtomNode;
      const arr = effectsByTarget.get(e.toNode) || [];
      arr.push({
        effectType: en.effectType,
        color: en.color,
        opacity: en.opacity,
        offsetX: en.offsetX,
        offsetY: en.offsetY,
        radius: en.radius,
        spread: en.spread,
        visible: en.visible
      });
      effectsByTarget.set(e.toNode, arr);
    } else if (src.kind === 'design_layout_atom') {
      layoutByTarget.set(e.toNode, src as DesignLayoutAtomNode);
    }
  }

  // 3. Build Scene Layers (Hybrid: supports native design_* nodes, ControlTemplates, AND all existing LeanUI View/Control samples seamlessly!)
  const designLayerKinds = new Set(['design_frame', 'design_text', 'design_vector_atom', 'design_component', 'design_instance']);
  const hasExplicitDesignLayers = graph.nodes.some((n) => designLayerKinds.has(n.kind));

  const layerMap = new Map<string, DesignSceneLayer>();
  const parentEdgeMap = new Map<string, string>(); // childNodeId -> parentNodeId

  // Index connected Style nodes and initial State values so existing samples project faithfully
  const styleByTarget = new Map<string, { bgHex?: string; fgHex?: string; borderHex?: string; radiusPx?: number; paddingPx?: number; fontSizePx?: number }>();
  const stateValByTarget = new Map<string, string>();
  for (const e of graph.edges) {
    const src = nodeById.get(e.fromNode);
    if (!src) continue;
    if (src.kind === 'style') {
      styleByTarget.set(e.toNode, src as unknown as { bgHex?: string; fgHex?: string; borderHex?: string; radiusPx?: number; paddingPx?: number; fontSizePx?: number });
    } else if (src.kind === 'state') {
      const st = src as { name: string; initValue?: string };
      if (st.initValue !== undefined && !stateValByTarget.has(e.toNode)) {
        stateValByTarget.set(e.toNode, `${st.name}: ${st.initValue}`);
      }
    }
  }

  if (hasExplicitDesignLayers) {
    // Parent wiring conventions:
    // - child.layer -> parent.children, OR parent.children -> child.parent
    for (const e of graph.edges) {
      const from = nodeById.get(e.fromNode);
      const to = nodeById.get(e.toNode);
      if (!from || !to) continue;
      if (designLayerKinds.has(from.kind) && designLayerKinds.has(to.kind)) {
        if (e.toPort === 'children' || e.toPort === 'layers' || e.toPort === 'content' || e.fromPort === 'layer') {
          parentEdgeMap.set(from.id, to.id);
        } else {
          parentEdgeMap.set(to.id, from.id);
        }
      }
    }

    const compByRef = new Map<string, DesignComponentNode>();
    for (const n of graph.nodes) {
      if (n.kind === 'design_component') {
        const cn = n as DesignComponentNode;
        compByRef.set(cn.id, cn);
        compByRef.set(cn.componentName, cn);
      }
    }

    for (const n of graph.nodes) {
      const wiredPaints = paintsByTarget.get(n.id) || [];
      const wiredEffects = effectsByTarget.get(n.id) || [];
      const wiredLayout = layoutByTarget.get(n.id);

      if (n.kind === 'design_frame') {
        const fn = n as DesignFrameNode;
        const fillHex = resolveVariableColor(fn.fillColor, fn.boundFillVar, varMap);
        const fills = wiredPaints.filter((p) => p.paintRole === 'fill');
        const strokes = wiredPaints.filter((p) => p.paintRole === 'stroke');
        if (fills.length === 0) {
          fills.push({ paintRole: 'fill', paintType: 'SOLID', color: fillHex, opacity: fn.opacity, boundVariable: fn.boundFillVar });
        }
        if (strokes.length === 0 && fn.strokeColor && fn.strokeWeight > 0) {
          strokes.push({ paintRole: 'stroke', paintType: 'SOLID', color: fn.strokeColor, opacity: 1, strokeWeight: fn.strokeWeight, strokeAlign: 'INSIDE' });
        }
        const effects = wiredEffects.length > 0 ? wiredEffects : elevationToEffects(fn.shadowElevation);
        layerMap.set(n.id, {
          id: n.id,
          sourceNodeId: n.id,
          sourceNodeKind: n.kind,
          name: fn.frameName || fn.name,
          layerKind: 'FRAME',
          parentId: parentEdgeMap.get(n.id) || null,
          x: fn.designX,
          y: fn.designY,
          absX: fn.designX,
          absY: fn.designY,
          width: Math.max(16, fn.width),
          height: Math.max(16, fn.height),
          cornerRadius: Math.max(0, fn.cornerRadius),
          opacity: fn.opacity,
          clipContent: fn.clipContent,
          fillColor: fills[0]?.color || fillHex,
          strokeColor: strokes[0]?.color || fn.strokeColor,
          strokeWeight: strokes[0]?.strokeWeight ?? fn.strokeWeight,
          fills,
          strokes,
          effects,
          layoutMode: wiredLayout?.layoutMode ?? fn.layoutMode,
          primaryAxisSizingMode: wiredLayout?.primaryAxisSizingMode ?? fn.primaryAxisSizingMode,
          counterAxisSizingMode: wiredLayout?.counterAxisSizingMode ?? fn.counterAxisSizingMode,
          primaryAxisAlignItems: wiredLayout?.primaryAxisAlignItems ?? fn.primaryAxisAlignItems,
          counterAxisAlignItems: wiredLayout?.counterAxisAlignItems ?? fn.counterAxisAlignItems,
          itemSpacing: wiredLayout?.itemSpacing ?? fn.itemSpacing,
          paddingTop: wiredLayout?.paddingTop ?? fn.paddingTop,
          paddingRight: wiredLayout?.paddingRight ?? fn.paddingRight,
          paddingBottom: wiredLayout?.paddingBottom ?? fn.paddingBottom,
          paddingLeft: wiredLayout?.paddingLeft ?? fn.paddingLeft,
          boundFillVar: fn.boundFillVar,
          interactiveRole: fn.presetSize === 'card' ? 'card' : 'none',
          children: []
        });
      } else if (n.kind === 'design_component') {
        const cn = n as DesignComponentNode;
        const fills = wiredPaints.filter((p) => p.paintRole === 'fill');
        const strokes = wiredPaints.filter((p) => p.paintRole === 'stroke');
        if (fills.length === 0) fills.push({ paintRole: 'fill', paintType: 'SOLID', color: cn.fillColor, opacity: 1 });
        if (strokes.length === 0 && cn.strokeColor) strokes.push({ paintRole: 'stroke', paintType: 'SOLID', color: cn.strokeColor, opacity: 1, strokeWeight: 1, strokeAlign: 'INSIDE' });
        layerMap.set(n.id, {
          id: n.id,
          sourceNodeId: n.id,
          sourceNodeKind: n.kind,
          name: cn.componentName || cn.name,
          layerKind: 'COMPONENT',
          parentId: parentEdgeMap.get(n.id) || null,
          x: cn.designX,
          y: cn.designY,
          absX: cn.designX,
          absY: cn.designY,
          width: Math.max(24, cn.width),
          height: Math.max(24, cn.height),
          cornerRadius: Math.max(0, cn.cornerRadius),
          opacity: 1,
          clipContent: true,
          fillColor: fills[0]?.color || cn.fillColor,
          strokeColor: strokes[0]?.color || cn.strokeColor,
          strokeWeight: strokes[0]?.strokeWeight ?? (cn.strokeColor ? 1 : 0),
          fills,
          strokes,
          effects: wiredEffects,
          layoutMode: wiredLayout?.layoutMode ?? cn.layoutMode,
          primaryAxisSizingMode: wiredLayout?.primaryAxisSizingMode ?? 'FIXED',
          counterAxisSizingMode: wiredLayout?.counterAxisSizingMode ?? 'FIXED',
          primaryAxisAlignItems: wiredLayout?.primaryAxisAlignItems ?? 'CENTER',
          counterAxisAlignItems: wiredLayout?.counterAxisAlignItems ?? 'CENTER',
          itemSpacing: wiredLayout?.itemSpacing ?? cn.itemSpacing,
          paddingTop: wiredLayout?.paddingTop ?? cn.padding,
          paddingRight: wiredLayout?.paddingRight ?? cn.padding,
          paddingBottom: wiredLayout?.paddingBottom ?? cn.padding,
          paddingLeft: wiredLayout?.paddingLeft ?? cn.padding,
          variantProps: cn.variantProps,
          interactiveRole: /button|btn|cta/i.test(cn.componentName) ? 'button' : /input|field/i.test(cn.componentName) ? 'input' : 'card',
          children: []
        });
      } else if (n.kind === 'design_instance') {
        const inst = n as DesignInstanceNode;
        const master = compByRef.get(inst.componentRef);
        const fillHex = inst.fillOverride || master?.fillColor || '#2563eb';
        layerMap.set(n.id, {
          id: n.id,
          sourceNodeId: n.id,
          sourceNodeKind: n.kind,
          name: inst.instanceName || inst.name,
          layerKind: 'INSTANCE',
          parentId: parentEdgeMap.get(n.id) || null,
          x: inst.designX,
          y: inst.designY,
          absX: inst.designX,
          absY: inst.designY,
          width: Math.max(24, inst.width || master?.width || 144),
          height: Math.max(24, inst.height || master?.height || 44),
          cornerRadius: master?.cornerRadius ?? 10,
          opacity: 1,
          clipContent: true,
          fillColor: fillHex,
          strokeColor: master?.strokeColor,
          strokeWeight: master?.strokeColor ? 1 : 0,
          fills: [{ paintRole: 'fill', paintType: 'SOLID', color: fillHex, opacity: 1 }],
          strokes: master?.strokeColor ? [{ paintRole: 'stroke', paintType: 'SOLID', color: master.strokeColor, opacity: 1, strokeWeight: 1 }] : [],
          effects: wiredEffects,
          layoutMode: master?.layoutMode ?? 'HORIZONTAL',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'FIXED',
          primaryAxisAlignItems: 'CENTER',
          counterAxisAlignItems: 'CENTER',
          itemSpacing: master?.itemSpacing ?? 8,
          paddingTop: master?.padding ?? 10,
          paddingRight: master?.padding ?? 16,
          paddingBottom: master?.padding ?? 10,
          paddingLeft: master?.padding ?? 16,
          characters: inst.textOverride || inst.instanceName,
          fontFamily: 'Inter',
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 20,
          letterSpacing: 0,
          textAlignHorizontal: 'CENTER',
          componentRef: master?.id || inst.componentRef,
          variantProps: inst.variantSelection,
          interactiveRole: /button|btn|cta/i.test(inst.componentRef + ' ' + inst.instanceName) ? 'button' : 'card',
          children: []
        });
      } else if (n.kind === 'design_text') {
        const tn = n as DesignTextNode;
        const fillHex = resolveVariableColor(tn.fillColor, tn.boundVariable, varMap);
        layerMap.set(n.id, {
          id: n.id,
          sourceNodeId: n.id,
          sourceNodeKind: n.kind,
          name: tn.name || tn.characters.slice(0, 24),
          layerKind: 'TEXT',
          parentId: parentEdgeMap.get(n.id) || null,
          x: tn.designX,
          y: tn.designY,
          absX: tn.designX,
          absY: tn.designY,
          width: Math.max(24, tn.width),
          height: Math.max(16, tn.height),
          cornerRadius: 0,
          opacity: tn.opacity,
          clipContent: false,
          fillColor: fillHex,
          strokeWeight: 0,
          fills: [{ paintRole: 'fill', paintType: 'SOLID', color: fillHex, opacity: tn.opacity, boundVariable: tn.boundVariable }],
          strokes: [],
          effects: wiredEffects,
          layoutMode: 'NONE',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'FIXED',
          primaryAxisAlignItems: 'MIN',
          counterAxisAlignItems: 'MIN',
          itemSpacing: 0,
          paddingTop: 0,
          paddingRight: 0,
          paddingBottom: 0,
          paddingLeft: 0,
          characters: tn.characters,
          fontFamily: tn.fontFamily || 'Inter',
          fontSize: tn.fontSize || 15,
          fontWeight: tn.fontWeight || 500,
          lineHeight: tn.lineHeight || Math.round((tn.fontSize || 15) * 1.4),
          letterSpacing: tn.letterSpacing || 0,
          textAlignHorizontal: tn.textAlignHorizontal || 'LEFT',
          boundFillVar: tn.boundVariable,
          interactiveRole: 'none',
          children: []
        });
      } else if (n.kind === 'design_vector_atom') {
        const vn = n as DesignVectorAtomNode;
        const fillHex = resolveVariableColor(vn.fillColor, vn.boundFillVar, varMap);
        const fills = wiredPaints.filter((p) => p.paintRole === 'fill');
        if (fills.length === 0) fills.push({ paintRole: 'fill', paintType: 'SOLID', color: fillHex, opacity: vn.opacity, boundVariable: vn.boundFillVar });
        const strokes = wiredPaints.filter((p) => p.paintRole === 'stroke');
        if (strokes.length === 0 && vn.strokeColor && (vn.strokeWeight ?? 0) > 0) {
          strokes.push({ paintRole: 'stroke', paintType: 'SOLID', color: vn.strokeColor, opacity: 1, strokeWeight: vn.strokeWeight || 1 });
        }
        const layerKind: DesignSceneLayerKind =
          vn.shapeKind === 'ellipse' ? 'ELLIPSE' : vn.shapeKind === 'rectangle' ? 'RECTANGLE' : 'VECTOR';
        layerMap.set(n.id, {
          id: n.id,
          sourceNodeId: n.id,
          sourceNodeKind: n.kind,
          name: vn.name,
          layerKind,
          parentId: parentEdgeMap.get(n.id) || null,
          x: vn.designX,
          y: vn.designY,
          absX: vn.designX,
          absY: vn.designY,
          width: Math.max(8, vn.width),
          height: Math.max(8, vn.height),
          cornerRadius: Math.max(0, vn.cornerRadius),
          opacity: vn.opacity,
          clipContent: false,
          fillColor: fills[0]?.color || fillHex,
          strokeColor: strokes[0]?.color || vn.strokeColor,
          strokeWeight: strokes[0]?.strokeWeight ?? (vn.strokeWeight || 0),
          fills,
          strokes,
          effects: wiredEffects,
          layoutMode: 'NONE',
          primaryAxisSizingMode: 'FIXED',
          counterAxisSizingMode: 'FIXED',
          primaryAxisAlignItems: 'MIN',
          counterAxisAlignItems: 'MIN',
          itemSpacing: 0,
          paddingTop: 0,
          paddingRight: 0,
          paddingBottom: 0,
          paddingLeft: 0,
          shapeKind: vn.shapeKind,
          pathData: vn.pathData,
          boundFillVar: vn.boundFillVar,
          interactiveRole: 'none',
          children: []
        });
      }
    }
  }

  // Hybrid universal projection: project ControlTemplates (`tpl_root`, `tpl_part`) AND all existing LeanUI View/Control nodes
  // (excluding design live-view wrappers `design_artboard_view`, `design_system_board`, `app_preview`, `template_preview` and containers that only host them).
  const excludedMetaViewKinds = new Set(['design_artboard_view', 'design_system_board', 'app_preview', 'template_preview']);
  const designHostChildrenByContainer = new Map<string, Set<string>>();
  for (const e of graph.edges) {
    if (e.fromPort === 'children' || e.toPort === 'parent') {
      const target = nodeById.get(e.toNode);
      if (target) {
        const set = designHostChildrenByContainer.get(e.fromNode) || new Set<string>();
        set.add(target.kind);
        designHostChildrenByContainer.set(e.fromNode, set);
      }
    }
  }
  const isPureDesignPreviewWrapper = (n: GraphNode): boolean => {
    if (!hasExplicitDesignLayers) return false;
    if (excludedMetaViewKinds.has(n.kind)) return true;
    if (n.kind === 'container') {
      const childKinds = designHostChildrenByContainer.get(n.id);
      if (childKinds && childKinds.size > 0 && [...childKinds].every((k) => excludedMetaViewKinds.has(k))) {
        return true;
      }
    }
    return false;
  };

  const uiNodes = graph.nodes.filter(
    (n) =>
      (n.category === 'view' || n.kind === 'tpl_root' || n.kind === 'tpl_part') &&
      !excludedMetaViewKinds.has(n.kind) &&
      !isPureDesignPreviewWrapper(n)
  );

  if (uiNodes.length > 0) {
    const uiIdSet = new Set(uiNodes.map((n) => n.id));
    for (const e of graph.edges) {
      if (!uiIdSet.has(e.fromNode) || !uiIdSet.has(e.toNode)) continue;
      if (e.toPort === 'parent' || e.fromPort === 'children' || e.fromPort === 'parts') {
        parentEdgeMap.set(e.toNode, e.fromNode);
      } else if (e.fromPort === 'parent' || e.toPort === 'children' || e.toPort === 'parts') {
        parentEdgeMap.set(e.fromNode, e.toNode);
      }
    }

    const containerKinds = new Set([
      'container', 'scroll', 'card', 'grid', 'split_view', 'navbar', 'nav_rail', 'command_bar',
      'dock_layout', 'dock_pane', 'tab_view', 'tab_page', 'modal', 'ribbon', 'ribbon_tab',
      'ribbon_group', 'tpl_root', 'form_section'
    ]);
    const horizontalKinds = new Set(['navbar', 'command_bar', 'ribbon', 'ribbon_tab', 'tabs', 'split_view', 'dock_layout']);
    const buttonKinds = new Set(['button', 'ribbon_button']);
    const inputKinds = new Set(['input', 'select', 'slider', 'toggle', 'checkbox', 'date_picker', 'form_field']);
    const textKinds = new Set(['text', 'stat', 'badge', 'progress', 'alert']);
    const surfaceWidgetKinds = new Set([
      'table', 'list', 'chart', 'canvas_2d', 'scene_3d', 'dcs_hmi_mimic', 'dcs_trend_chart',
      'shader_viewport', 'matrix_plot_view', 'dynsys_scope_view', 'rich_doc_view',
      'report_viewer', 'form_viewer', 'audio_deck', 'video_monitor', 'ribbon_gallery', 'code_block'
    ]);

    const existingRootMaxX = [...layerMap.values()].reduce((m, l) => (!l.parentId ? Math.max(m, l.x + l.width + 64) : m), 48);
    let autoX = existingRootMaxX;
    const isDark = activeMode === 'Dark';

    for (const n of uiNodes) {
      const dm = n.designMeta;
      const connectedStyle = styleByTarget.get(n.id);
      const isContainer = containerKinds.has(n.kind);
      const isBtn = buttonKinds.has(n.kind);
      const isInput = inputKinds.has(n.kind);
      const isText = textKinds.has(n.kind);
      const isSurfaceWidget = surfaceWidgetKinds.has(n.kind);
      const nodeAny = n as unknown as Record<string, unknown>;

      const rawLabel =
        (typeof nodeAny.label === 'string' && nodeAny.label) ||
        (typeof nodeAny.staticText === 'string' && `${String(nodeAny.prefixText || '')}${nodeAny.staticText}${String(nodeAny.suffixText || '')}`) ||
        (typeof nodeAny.text === 'string' && nodeAny.text) ||
        (typeof nodeAny.title === 'string' && nodeAny.title) ||
        (typeof nodeAny.appTitle === 'string' && nodeAny.appTitle) ||
        (typeof nodeAny.placeholder === 'string' && nodeAny.placeholder) ||
        (typeof nodeAny.templateName === 'string' && nodeAny.templateName) ||
        (typeof nodeAny.partRole === 'string' && `${n.name} (${nodeAny.partRole})`) ||
        stateValByTarget.get(n.id) ||
        n.name;

      const defaultFill =
        connectedStyle?.bgHex ||
        (isBtn
          ? '#2563eb'
          : isInput
            ? isDark ? '#0f172a' : '#ffffff'
            : n.kind === 'card' || n.kind === 'tpl_root' || n.kind === 'modal'
              ? isDark ? '#1e293b' : '#ffffff'
              : isSurfaceWidget
                ? isDark ? '#0f172a' : '#f8fafc'
                : isContainer
                  ? isDark ? '#111827' : '#ffffff'
                  : isText
                    ? connectedStyle?.fgHex || (isDark ? '#f1f5f9' : '#0f172a')
                    : isDark ? '#1e293b' : '#f1f5f9');

      const fillHex = resolveVariableColor(dm?.fillColor || defaultFill, dm?.boundFillVar, varMap);
      const defaultStroke =
        connectedStyle?.borderHex ||
        (isInput
          ? isDark ? '#475569' : '#cbd5e1'
          : isContainer || isSurfaceWidget
            ? isDark ? '#334155' : '#e2e8f0'
            : undefined);
      const strokeHex = dm?.strokeColor ?? defaultStroke;
      const strokeW = dm?.strokeWeight ?? (strokeHex ? 1 : 0);

      const defaultW = isContainer
        ? horizontalKinds.has(n.kind) ? 560 : 440
        : isSurfaceWidget
          ? 384
          : isBtn
            ? 160
            : isInput
              ? 280
              : isText
                ? 360
                : 240;
      const defaultH = isContainer
        ? horizontalKinds.has(n.kind) ? 64 : 180
        : isSurfaceWidget
          ? 160
          : isBtn
            ? 44
            : isInput
              ? 44
              : n.kind === 'stat'
                ? 40
                : isText
                  ? 28
                  : 48;

      const w = dm?.width ?? defaultW;
      const h = dm?.height ?? defaultH;

      const rawNodeLayout = typeof nodeAny.layout === 'string' ? nodeAny.layout : '';
      const defaultLayoutMode: DesignLayoutMode = isContainer
        ? rawNodeLayout === 'row' || rawNodeLayout === 'hstack' || horizontalKinds.has(n.kind)
          ? 'HORIZONTAL'
          : 'VERTICAL'
        : isBtn || isInput
          ? 'HORIZONTAL'
          : 'NONE';

      const layoutMode = dm?.layoutMode ?? defaultLayoutMode;
      const isRootUi = !parentEdgeMap.has(n.id);
      const defaultRadius =
        connectedStyle?.radiusPx ??
        (isContainer ? 16 : isSurfaceWidget ? 12 : isBtn ? 10 : isInput ? 10 : 8);
      const cornerRadius = dm?.cornerRadius ?? defaultRadius;

      const defaultPad = connectedStyle?.paddingPx ?? (isBtn ? 12 : isInput ? 12 : isContainer ? 20 : isSurfaceWidget ? 16 : 0);
      const padT = dm?.paddingTop ?? defaultPad;
      const padR = dm?.paddingRight ?? (isBtn ? 20 : defaultPad);
      const padB = dm?.paddingBottom ?? defaultPad;
      const padL = dm?.paddingLeft ?? (isBtn ? 20 : defaultPad);

      const elevation = dm?.shadowElevation ?? (n.kind === 'card' || n.kind === 'tpl_root' || n.kind === 'modal' || isRootUi ? 'md' : 'none');

      const displayChars =
        isText || isBtn || isInput || isSurfaceWidget || n.kind === 'tpl_part'
          ? String(isSurfaceWidget ? `${n.kind.replace(/_/g, ' ').toUpperCase()} · ${rawLabel}` : rawLabel)
          : undefined;

      layerMap.set(n.id, {
        id: n.id,
        sourceNodeId: n.id,
        sourceNodeKind: n.kind,
        name: n.name || String(rawLabel),
        layerKind: isText ? 'TEXT' : n.kind === 'tpl_root' ? 'COMPONENT' : 'FRAME',
        parentId: parentEdgeMap.get(n.id) || null,
        x: dm?.x ?? (isRootUi ? autoX : 0),
        y: dm?.y ?? (isRootUi ? 48 : 0),
        absX: dm?.x ?? autoX,
        absY: dm?.y ?? 48,
        width: Math.max(40, w),
        height: Math.max(24, h),
        cornerRadius,
        opacity: dm?.opacity ?? 1,
        clipContent: false,
        fillColor: fillHex,
        strokeColor: strokeHex,
        strokeWeight: strokeW,
        fills: [{ paintRole: 'fill', paintType: 'SOLID', color: fillHex, opacity: dm?.opacity ?? 1, boundVariable: dm?.boundFillVar }],
        strokes: strokeHex && strokeW > 0 ? [{ paintRole: 'stroke', paintType: 'SOLID', color: strokeHex, opacity: 1, strokeWeight: strokeW }] : [],
        effects: elevationToEffects(elevation),
        layoutMode,
        primaryAxisSizingMode: dm?.height !== undefined ? 'FIXED' : isContainer ? 'AUTO' : 'FIXED',
        counterAxisSizingMode: dm?.width !== undefined ? 'FIXED' : isContainer ? 'AUTO' : 'FIXED',
        primaryAxisAlignItems: isBtn ? 'CENTER' : 'MIN',
        counterAxisAlignItems: isBtn || isInput ? 'CENTER' : 'MIN',
        itemSpacing: dm?.itemSpacing ?? 16,
        paddingTop: padT,
        paddingRight: padR,
        paddingBottom: padB,
        paddingLeft: padL,
        characters: displayChars,
        fontFamily: 'Inter',
        fontSize: dm?.fontSize ?? connectedStyle?.fontSizePx ?? (n.kind === 'stat' ? 24 : n.kind === 'text' && isRootUi ? 20 : isBtn ? 14 : 14),
        fontWeight: dm?.fontWeight ?? (isBtn || n.kind === 'stat' ? 700 : 500),
        lineHeight: Math.round((dm?.fontSize ?? (n.kind === 'stat' ? 24 : 14)) * 1.4),
        letterSpacing: 0,
        textAlignHorizontal: isBtn ? 'CENTER' : 'LEFT',
        boundFillVar: dm?.boundFillVar,
        interactiveRole: isBtn ? 'button' : isInput ? 'input' : n.kind === 'card' ? 'card' : 'none',
        children: []
      });
      if (isRootUi) autoX += w + 64;
    }
  }

  // 4. Assemble hierarchy (avoid cycles)
  const rootLayers: DesignSceneLayer[] = [];
  for (const layer of layerMap.values()) {
    if (layer.parentId && layer.parentId !== layer.id && layerMap.has(layer.parentId)) {
      layerMap.get(layer.parentId)!.children.push(layer);
    } else {
      layer.parentId = null;
      rootLayers.push(layer);
    }
  }

  // Solve Auto-Layout for every root layer
  for (const root of rootLayers) {
    solveAutoLayoutRecursive(root, 0, 0);
  }

  const flatLayers: DesignSceneLayer[] = [];
  const collectFlat = (l: DesignSceneLayer) => {
    flatLayers.push(l);
    for (const ch of l.children) collectFlat(ch);
  };
  for (const r of rootLayers) collectFlat(r);

  return {
    pageName: pageNode?.pageName || graph.title || 'Design Page 1',
    exportFileName: pageNode?.exportFileName || `${(graph.title || 'LeanUI_Design').replace(/[^a-zA-Z0-9_-]/g, '_')}`,
    backgroundColor: pageNode?.backgroundColor || (activeMode === 'Dark' ? '#0b1120' : '#f1f5f9'),
    activeMode,
    gridSize: pageNode?.gridSize || 8,
    variables,
    components: flatLayers.filter((l) => l.layerKind === 'COMPONENT'),
    rootLayers,
    flatLayers,
    isTemplateScope
  };
}

/* =========================================================================
 * 3. BIDIRECTIONAL CANVAS → SPECGRAPH MUTATION HELPERS
 * ========================================================================= */

export interface DesignLayerPatch {
  name?: string;
  designX?: number;
  designY?: number;
  width?: number;
  height?: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWeight?: number;
  cornerRadius?: number;
  opacity?: number;
  characters?: string;
  fontSize?: number;
  fontWeight?: number;
  layoutMode?: DesignLayoutMode;
  itemSpacing?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  shadowElevation?: 'none' | 'sm' | 'md' | 'lg' | 'glass';
}

export function applyDesignLayerPatch(graph: SpecGraph, nodeId: string, patch: DesignLayerPatch): boolean {
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node) return false;

  if (patch.name !== undefined) {
    node.name = patch.name;
    if (node.kind === 'design_frame') (node as DesignFrameNode).frameName = patch.name;
    if (node.kind === 'design_component') (node as DesignComponentNode).componentName = patch.name;
    if (node.kind === 'design_instance') (node as DesignInstanceNode).instanceName = patch.name;
  }

  const isNativeDesignLayer =
    node.kind === 'design_frame' ||
    node.kind === 'design_text' ||
    node.kind === 'design_vector_atom' ||
    node.kind === 'design_component' ||
    node.kind === 'design_instance';

  if (isNativeDesignLayer) {
    if (patch.designX !== undefined) node.designX = Math.round(patch.designX);
    if (patch.designY !== undefined) node.designY = Math.round(patch.designY);
    if (patch.width !== undefined) node.width = Math.max(8, Math.round(patch.width));
    if (patch.height !== undefined) node.height = Math.max(8, Math.round(patch.height));

    if (patch.fillColor !== undefined) {
      if (node.kind === 'design_instance') node.fillOverride = patch.fillColor;
      else node.fillColor = patch.fillColor;
    }
    if (patch.strokeColor !== undefined && (node.kind === 'design_frame' || node.kind === 'design_vector_atom' || node.kind === 'design_component')) {
      node.strokeColor = patch.strokeColor;
    }
    if (patch.strokeWeight !== undefined && (node.kind === 'design_frame' || node.kind === 'design_vector_atom')) {
      node.strokeWeight = Math.max(0, patch.strokeWeight);
    }
    if (patch.cornerRadius !== undefined && (node.kind === 'design_frame' || node.kind === 'design_vector_atom' || node.kind === 'design_component')) {
      node.cornerRadius = Math.max(0, Math.round(patch.cornerRadius));
    }
    if (patch.opacity !== undefined && (node.kind === 'design_frame' || node.kind === 'design_text' || node.kind === 'design_vector_atom')) {
      node.opacity = Math.max(0, Math.min(1, patch.opacity));
    }
    if (patch.characters !== undefined) {
      if (node.kind === 'design_text') node.characters = patch.characters;
      else if (node.kind === 'design_instance') node.textOverride = patch.characters;
    }
    if (patch.fontSize !== undefined && node.kind === 'design_text') {
      node.fontSize = Math.max(8, Math.min(256, Math.round(patch.fontSize)));
      node.lineHeight = Math.round(node.fontSize * 1.35);
    }
    if (patch.fontWeight !== undefined && node.kind === 'design_text') {
      node.fontWeight = patch.fontWeight;
    }
    if (node.kind === 'design_frame') {
      if (patch.layoutMode !== undefined) node.layoutMode = patch.layoutMode;
      if (patch.itemSpacing !== undefined) node.itemSpacing = Math.max(0, Math.round(patch.itemSpacing));
      if (patch.paddingTop !== undefined) node.paddingTop = Math.max(0, Math.round(patch.paddingTop));
      if (patch.paddingRight !== undefined) node.paddingRight = Math.max(0, Math.round(patch.paddingRight));
      if (patch.paddingBottom !== undefined) node.paddingBottom = Math.max(0, Math.round(patch.paddingBottom));
      if (patch.paddingLeft !== undefined) node.paddingLeft = Math.max(0, Math.round(patch.paddingLeft));
      if (patch.shadowElevation !== undefined) node.shadowElevation = patch.shadowElevation;
    } else if (node.kind === 'design_component') {
      if (patch.layoutMode !== undefined) node.layoutMode = patch.layoutMode;
      if (patch.itemSpacing !== undefined) node.itemSpacing = Math.max(0, Math.round(patch.itemSpacing));
      if (patch.paddingTop !== undefined) node.padding = Math.max(0, Math.round(patch.paddingTop));
    }
    return true;
  }

  // Non-destructive bidirectional write-back for ALL existing LeanUI View / Control / ControlTemplate nodes!
  // Never mutates Graph Canvas `node.width` / `node.height`; stores visual & layout overrides cleanly in `node.designMeta`
  // while syncing semantic text/label/layout fields directly back into the SpecGraph node.
  const dm = (node.designMeta = { ...(node.designMeta || {}) });
  if (patch.designX !== undefined) dm.x = Math.round(patch.designX);
  if (patch.designY !== undefined) dm.y = Math.round(patch.designY);
  if (patch.width !== undefined) dm.width = Math.max(24, Math.round(patch.width));
  if (patch.height !== undefined) dm.height = Math.max(20, Math.round(patch.height));
  if (patch.fillColor !== undefined) dm.fillColor = patch.fillColor;
  if (patch.strokeColor !== undefined) dm.strokeColor = patch.strokeColor;
  if (patch.strokeWeight !== undefined) dm.strokeWeight = Math.max(0, patch.strokeWeight);
  if (patch.cornerRadius !== undefined) dm.cornerRadius = Math.max(0, Math.round(patch.cornerRadius));
  if (patch.opacity !== undefined) dm.opacity = Math.max(0, Math.min(1, patch.opacity));
  if (patch.fontSize !== undefined) dm.fontSize = Math.max(8, Math.min(256, Math.round(patch.fontSize)));
  if (patch.fontWeight !== undefined) dm.fontWeight = patch.fontWeight;
  if (patch.layoutMode !== undefined) {
    dm.layoutMode = patch.layoutMode;
    if (node.kind === 'container') {
      (node as { layout: string }).layout = patch.layoutMode === 'HORIZONTAL' ? 'row' : 'col';
    }
  }
  if (patch.itemSpacing !== undefined) dm.itemSpacing = Math.max(0, Math.round(patch.itemSpacing));
  if (patch.paddingTop !== undefined) dm.paddingTop = Math.max(0, Math.round(patch.paddingTop));
  if (patch.paddingRight !== undefined) dm.paddingRight = Math.max(0, Math.round(patch.paddingRight));
  if (patch.paddingBottom !== undefined) dm.paddingBottom = Math.max(0, Math.round(patch.paddingBottom));
  if (patch.paddingLeft !== undefined) dm.paddingLeft = Math.max(0, Math.round(patch.paddingLeft));
  if (patch.shadowElevation !== undefined) dm.shadowElevation = patch.shadowElevation;

  if (patch.characters !== undefined) {
    const rec = node as unknown as Record<string, unknown>;
    if (typeof rec.label === 'string') rec.label = patch.characters;
    else if (typeof rec.staticText === 'string') rec.staticText = patch.characters;
    else if (typeof rec.text === 'string') rec.text = patch.characters;
    else if (typeof rec.title === 'string') rec.title = patch.characters;
    else if (typeof rec.placeholder === 'string') rec.placeholder = patch.characters;
  }

  return true;
}

export function alignDesignNodes(
  graph: SpecGraph,
  nodeIds: string[],
  op: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom' | 'distributeH' | 'distributeV'
): number {
  const scene = projectGraphToDesignScene(graph);
  const layerById = new Map<string, DesignSceneLayer>(scene.flatLayers.map((l) => [l.sourceNodeId, l]));
  const targets = nodeIds
    .map((id) => ({ node: graph.nodes.find((n) => n.id === id), layer: layerById.get(id) }))
    .filter((t): t is { node: GraphNode; layer: DesignSceneLayer } => Boolean(t.node && t.layer));
  if (targets.length < 2) return 0;

  const minX = Math.min(...targets.map((t) => t.layer.x));
  const maxR = Math.max(...targets.map((t) => t.layer.x + t.layer.width));
  const midX = (minX + maxR) / 2;
  const minY = Math.min(...targets.map((t) => t.layer.y));
  const maxB = Math.max(...targets.map((t) => t.layer.y + t.layer.height));
  const midY = (minY + maxB) / 2;

  const setPos = (t: { node: GraphNode; layer: DesignSceneLayer }, x?: number, y?: number) => {
    applyDesignLayerPatch(graph, t.node.id, {
      ...(x !== undefined ? { designX: Math.round(x) } : {}),
      ...(y !== undefined ? { designY: Math.round(y) } : {})
    });
  };

  if (op === 'left') targets.forEach((t) => setPos(t, minX));
  else if (op === 'right') targets.forEach((t) => setPos(t, maxR - t.layer.width));
  else if (op === 'centerH') targets.forEach((t) => setPos(t, midX - t.layer.width / 2));
  else if (op === 'top') targets.forEach((t) => setPos(t, undefined, minY));
  else if (op === 'bottom') targets.forEach((t) => setPos(t, undefined, maxB - t.layer.height));
  else if (op === 'centerV') targets.forEach((t) => setPos(t, undefined, midY - t.layer.height / 2));
  else if (op === 'distributeH' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.layer.x - b.layer.x);
    const totalW = sorted.reduce((s, t) => s + t.layer.width, 0);
    const span = sorted[sorted.length - 1].layer.x + sorted[sorted.length - 1].layer.width - sorted[0].layer.x;
    const gap = Math.max(8, (span - totalW) / (sorted.length - 1));
    let cur = sorted[0].layer.x;
    for (const t of sorted) {
      setPos(t, cur);
      cur += t.layer.width + gap;
    }
  } else if (op === 'distributeV' && targets.length >= 3) {
    const sorted = [...targets].sort((a, b) => a.layer.y - b.layer.y);
    const totalH = sorted.reduce((s, t) => s + t.layer.height, 0);
    const span = sorted[sorted.length - 1].layer.y + sorted[sorted.length - 1].layer.height - sorted[0].layer.y;
    const gap = Math.max(8, (span - totalH) / (sorted.length - 1));
    let cur = sorted[0].layer.y;
    for (const t of sorted) {
      setPos(t, undefined, cur);
      cur += t.layer.height + gap;
    }
  }
  return targets.length;
}

/* =========================================================================
 * 4. 10-RULE VISUAL DESIGN HEURISTIC AUDITOR & 1-CLICK AUTO-FIXER
 * ========================================================================= */

export type DesignHeuristicCategory =
  | 'grid_rhythm'
  | 'typography_scale'
  | 'wcag_contrast'
  | 'touch_target'
  | 'overlap_clipping'
  | 'auto_layout'
  | 'whitespace_padding'
  | 'corner_harmony'
  | 'token_adoption'
  | 'figma_readiness';

export interface DesignHeuristicFinding {
  id: string;
  category: DesignHeuristicCategory;
  severity: 'error' | 'warning' | 'tip';
  nodeId?: string;
  layerName?: string;
  message: string;
  autoFixable: boolean;
}

export interface DesignHeuristicAudit {
  score: number; // 0..100
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  findings: DesignHeuristicFinding[];
  metrics: {
    totalLayers: number;
    autoLayoutRatioPct: number;
    tokenCoveragePct: number;
    wcagPassRatioPct: number;
    gridAlignedRatioPct: number;
    componentCount: number;
  };
}

export function auditDesignHeuristics(graph: SpecGraph, mode?: 'Light' | 'Dark' | 'Compact'): DesignHeuristicAudit {
  const scene = projectGraphToDesignScene(graph, mode);
  const findings: DesignHeuristicFinding[] = [];
  const layerById = new Map<string, DesignSceneLayer>(scene.flatLayers.map((l) => [l.id, l]));

  let gridAlignedCount = 0;
  let contrastChecked = 0;
  let contrastPassed = 0;
  let containerCount = 0;
  let autoLayoutContainers = 0;
  let tokenizedCount = 0;

  const seenNames = new Set<string>();
  const textSizes: number[] = [];

  for (const layer of scene.flatLayers) {
    // 1. 8pt / 4pt Spatial Grid Rhythm
    const onGrid =
      layer.x % 4 === 0 &&
      layer.y % 4 === 0 &&
      layer.width % 4 === 0 &&
      layer.height % 4 === 0 &&
      layer.itemSpacing % 4 === 0;
    if (onGrid) {
      gridAlignedCount++;
    } else {
      findings.push({
        id: `grid_${layer.id}`,
        category: 'grid_rhythm',
        severity: 'tip',
        nodeId: layer.sourceNodeId,
        layerName: layer.name,
        message: `Layer "${layer.name}" (${layer.width}×${layer.height} @ ${layer.x},${layer.y}) is off the 4pt/8pt spatial grid.`,
        autoFixable: true
      });
    }

    // 2. Typography Scale & Minimum Readability
    if (layer.layerKind === 'TEXT' && layer.fontSize !== undefined) {
      textSizes.push(layer.fontSize);
      if (layer.fontSize < 12) {
        findings.push({
          id: `typo_min_${layer.id}`,
          category: 'typography_scale',
          severity: 'warning',
          nodeId: layer.sourceNodeId,
          layerName: layer.name,
          message: `Text "${layer.name}" uses ${layer.fontSize}px (< 12px minimum readable body size).`,
          autoFixable: true
        });
      }
    }

    // 3. WCAG AA/AAA Contrast
    if (layer.layerKind === 'TEXT') {
      const parent = layer.parentId ? layerById.get(layer.parentId) : null;
      const bgHex = parent?.fillColor || scene.backgroundColor;
      const ratio = contrastRatioHex(layer.fillColor, bgHex);
      contrastChecked++;
      const minRequired = (layer.fontSize ?? 14) >= 18 ? 3.0 : 4.5;
      if (ratio >= minRequired) {
        contrastPassed++;
      } else {
        findings.push({
          id: `wcag_${layer.id}`,
          category: 'wcag_contrast',
          severity: 'error',
          nodeId: layer.sourceNodeId,
          layerName: layer.name,
          message: `Low contrast (${ratio}:1 < ${minRequired}:1 WCAG AA) on "${layer.name}" (${layer.fillColor} on ${bgHex}).`,
          autoFixable: true
        });
      }
    }

    // 4. Touch / Hit-Target Ergonomics
    if ((layer.interactiveRole === 'button' || layer.interactiveRole === 'input') && layer.height < 40) {
      findings.push({
        id: `touch_${layer.id}`,
        category: 'touch_target',
        severity: 'warning',
        nodeId: layer.sourceNodeId,
        layerName: layer.name,
        message: `Interactive control "${layer.name}" height is ${layer.height}px (< 40px ergonomic hit target).`,
        autoFixable: true
      });
    }

    // 5. Auto-Layout & Whitespace Padding on Containers
    if ((layer.layerKind === 'FRAME' || layer.layerKind === 'COMPONENT') && layer.children.length > 0) {
      containerCount++;
      if (layer.layoutMode !== 'NONE') {
        autoLayoutContainers++;
      } else {
        findings.push({
          id: `autolayout_${layer.id}`,
          category: 'auto_layout',
          severity: 'tip',
          nodeId: layer.sourceNodeId,
          layerName: layer.name,
          message: `Container "${layer.name}" has ${layer.children.length} children without Auto-Layout enabled.`,
          autoFixable: true
        });
      }

      if (layer.layoutMode !== 'NONE' && layer.paddingLeft === 0 && layer.paddingTop === 0 && layer.width >= 200) {
        findings.push({
          id: `padding_${layer.id}`,
          category: 'whitespace_padding',
          severity: 'tip',
          nodeId: layer.sourceNodeId,
          layerName: layer.name,
          message: `Frame "${layer.name}" has 0px internal padding; add 16–24px breathing room.`,
          autoFixable: true
        });
      }

      // 6. Sibling Overlap Check (for absolute-positioned containers)
      if (layer.layoutMode === 'NONE' && layer.children.length >= 2) {
        for (let i = 0; i < layer.children.length; i++) {
          for (let j = i + 1; j < layer.children.length; j++) {
            const a = layer.children[i];
            const b = layer.children[j];
            const overlap =
              a.x < b.x + b.width - 2 &&
              a.x + a.width > b.x + 2 &&
              a.y < b.y + b.height - 2 &&
              a.y + a.height > b.y + 2;
            if (overlap) {
              findings.push({
                id: `overlap_${a.id}_${b.id}`,
                category: 'overlap_clipping',
                severity: 'warning',
                nodeId: layer.sourceNodeId,
                layerName: layer.name,
                message: `Sibling layers "${a.name}" and "${b.name}" overlap inside "${layer.name}".`,
                autoFixable: true
              });
              break;
            }
          }
        }
      }
    }

    // 7. Nested Corner Radius Harmony (innerRadius <= outerRadius when both > 0; circular ellipses & pills exempt)
    if (layer.parentId && layer.cornerRadius > 0 && layer.layerKind !== 'ELLIPSE') {
      const parent = layerById.get(layer.parentId);
      if (parent && parent.cornerRadius > 0 && layer.cornerRadius > parent.cornerRadius) {
        findings.push({
          id: `radius_${layer.id}`,
          category: 'corner_harmony',
          severity: 'tip',
          nodeId: layer.sourceNodeId,
          layerName: layer.name,
          message: `Nested radius (${layer.cornerRadius}px) on "${layer.name}" exceeds parent "${parent.name}" (${parent.cornerRadius}px).`,
          autoFixable: true
        });
      }
    }

    // 8. Token Adoption
    if (layer.boundFillVar || scene.variables.some((v) => v.activeValue.toLowerCase() === layer.fillColor.toLowerCase())) {
      tokenizedCount++;
    }

    // 9. Export Readiness (duplicate names / invalid sizes)
    const nameKey = `${layer.parentId || 'root'}::${layer.name}`;
    if (seenNames.has(nameKey)) {
      findings.push({
        id: `dupname_${layer.id}`,
        category: 'figma_readiness',
        severity: 'tip',
        nodeId: layer.sourceNodeId,
        layerName: layer.name,
        message: `Duplicate sibling layer name "${layer.name}" reduces export cleanliness.`,
        autoFixable: true
      });
    }
    seenNames.add(nameKey);
  }

  // 10. Global Token Variable Presence Check
  if (scene.flatLayers.length >= 3 && scene.variables.length === 0) {
    findings.push({
      id: 'tokens_missing',
      category: 'token_adoption',
      severity: 'tip',
      message: 'No Design Variable tokens defined yet; add Color/Spacing variables for Light & Dark modes.',
      autoFixable: true
    });
  }

  // Typographic Hierarchy Check
  if (textSizes.length >= 2) {
    const maxFont = Math.max(...textSizes);
    const minFont = Math.min(...textSizes);
    if (maxFont / Math.max(1, minFont) < 1.2) {
      findings.push({
        id: 'typo_hierarchy',
        category: 'typography_scale',
        severity: 'tip',
        message: `Weak typographic hierarchy (${minFont}px–${maxFont}px). Use ≥ 1.25× heading-to-body scale.`,
        autoFixable: false
      });
    }
  }

  // Score Calculation (100 minus weighted deductions)
  let deduction = 0;
  for (const f of findings) {
    deduction += f.severity === 'error' ? 12 : f.severity === 'warning' ? 5 : 2;
  }
  const score = Math.max(0, Math.min(100, Math.round(100 - deduction)));
  const grade: DesignHeuristicAudit['grade'] =
    score >= 95 ? 'A+' : score >= 88 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D';

  const totalLayers = scene.flatLayers.length;
  return {
    score,
    grade,
    findings,
    metrics: {
      totalLayers,
      autoLayoutRatioPct: containerCount ? Math.round((autoLayoutContainers / containerCount) * 100) : 100,
      tokenCoveragePct: totalLayers ? Math.round((tokenizedCount / totalLayers) * 100) : 100,
      wcagPassRatioPct: contrastChecked ? Math.round((contrastPassed / contrastChecked) * 100) : 100,
      gridAlignedRatioPct: totalLayers ? Math.round((gridAlignedCount / totalLayers) * 100) : 100,
      componentCount: scene.components.length
    }
  };
}

export interface DesignAutoFixResult {
  scoreBefore: number;
  scoreAfter: number;
  fixedCount: number;
  appliedFixes: string[];
}

export function autoFixDesignHeuristics(graph: SpecGraph, mode?: 'Light' | 'Dark' | 'Compact'): DesignAutoFixResult {
  const before = auditDesignHeuristics(graph, mode);
  const scene = projectGraphToDesignScene(graph, mode);
  const layerById = new Map<string, DesignSceneLayer>(scene.flatLayers.map((l) => [l.id, l]));
  const appliedFixes: string[] = [];

  const snap4 = (v: number) => Math.max(4, Math.round(v / 4) * 4);
  const snap8 = (v: number) => Math.round(v / 8) * 8;

  for (const finding of before.findings) {
    if (!finding.autoFixable) continue;
    const node = finding.nodeId ? graph.nodes.find((n) => n.id === finding.nodeId) : undefined;
    const layer = finding.nodeId ? layerById.get(finding.nodeId) : undefined;

    if (finding.category === 'grid_rhythm' && node && layer) {
      applyDesignLayerPatch(graph, node.id, {
        designX: snap8(layer.x),
        designY: snap8(layer.y),
        width: snap4(layer.width),
        height: snap4(layer.height),
        ...(layer.layoutMode !== 'NONE' ? { itemSpacing: snap4(layer.itemSpacing || 16) } : {})
      });
      appliedFixes.push(`Snapped "${node.name}" to 4pt/8pt grid`);
    } else if (finding.category === 'typography_scale' && node && layer) {
      applyDesignLayerPatch(graph, node.id, { fontSize: Math.max(12, layer.fontSize || 14) });
      appliedFixes.push(`Raised "${node.name}" fontSize to ${Math.max(12, layer.fontSize || 14)}px`);
    } else if (finding.category === 'wcag_contrast' && node && layer) {
      const parent = layer.parentId ? layerById.get(layer.parentId) : null;
      const bgHex = parent?.fillColor || scene.backgroundColor;
      const fixedColor = pickAccessibleTextColor(bgHex);
      applyDesignLayerPatch(graph, node.id, { fillColor: fixedColor });
      appliedFixes.push(`Fixed WCAG contrast on "${node.name}" → ${fixedColor}`);
    } else if (finding.category === 'touch_target' && node && layer) {
      const nextH = Math.max(44, layer.height);
      applyDesignLayerPatch(graph, node.id, { height: nextH });
      appliedFixes.push(`Expanded "${node.name}" height to ${nextH}px touch target`);
    } else if ((finding.category === 'auto_layout' || finding.category === 'overlap_clipping') && node && layer) {
      const gap = Math.max(12, snap4(layer.itemSpacing || 16));
      applyDesignLayerPatch(graph, node.id, {
        layoutMode: 'VERTICAL',
        itemSpacing: gap,
        paddingTop: Math.max(16, layer.paddingTop),
        paddingRight: Math.max(16, layer.paddingRight),
        paddingBottom: Math.max(16, layer.paddingBottom),
        paddingLeft: Math.max(16, layer.paddingLeft)
      });
      appliedFixes.push(`Enabled VERTICAL Auto-Layout (gap ${gap}px) on "${node.name}"`);
    } else if (finding.category === 'whitespace_padding' && node) {
      applyDesignLayerPatch(graph, node.id, { paddingTop: 20, paddingRight: 20, paddingBottom: 20, paddingLeft: 20 });
      appliedFixes.push(`Added 20px breathing room padding to "${node.name}"`);
    } else if (finding.category === 'corner_harmony' && node && layer?.parentId) {
      const parent = layerById.get(layer.parentId);
      if (parent) {
        const nextR = Math.max(4, parent.cornerRadius - 4);
        applyDesignLayerPatch(graph, node.id, { cornerRadius: nextR });
        appliedFixes.push(`Harmonized nested radius on "${node.name}" → ${nextR}px`);
      }
    } else if (finding.category === 'figma_readiness' && node) {
      const suffix = node.id.slice(-3);
      node.name = `${node.name}_${suffix}`;
      if (node.kind === 'design_frame') node.frameName = node.name;
      appliedFixes.push(`Disambiguated duplicate layer name → "${node.name}"`);
    } else if (finding.category === 'token_adoption') {
      if (!graph.nodes.some((n) => n.kind === 'design_variable_atom')) {
        const varNode: DesignVariableAtomNode = {
          id: `dvar_auto_brand_${Date.now().toString(36).slice(-4)}`,
          category: 'design',
          kind: 'design_variable_atom',
          name: 'BrandPrimaryVar',
          x: 40,
          y: 40,
          collectionName: 'Theme Tokens',
          tokenName: 'color/brand/primary',
          varType: 'COLOR',
          lightValue: '#2563eb',
          darkValue: '#60a5fa',
          description: 'Auto-extracted primary brand token'
        };
        graph.nodes.push(varNode);
        appliedFixes.push('Added Design Variable collection token color/brand/primary');
      }
    }
  }

  const after = auditDesignHeuristics(graph, mode);
  return {
    scoreBefore: before.score,
    scoreAfter: after.score,
    fixedCount: appliedFixes.length,
    appliedFixes
  };
}

/* =========================================================================
 * 5. REAL FIGMA EXPORT SUITE (REST JSON + RUNNABLE FIGMA PLUGIN + DTCG + SVG)
 * ========================================================================= */

export interface FigmaExportBundle {
  fileName: string;
  figmaDocumentJson: string;
  figmaPluginManifest: string;
  figmaPluginCode: string;
  dtcgTokensJson: string;
  designSvg: string;
  stats: {
    pages: number;
    frames: number;
    components: number;
    instances: number;
    texts: number;
    vectors: number;
    variables: number;
  };
}

function toFigmaColor(hex: string, opacity = 1): { r: number; g: number; b: number; a: number } {
  const c = hexToRgba01(hex, opacity);
  return {
    r: Number(c.r.toFixed(4)),
    g: Number(c.g.toFixed(4)),
    b: Number(c.b.toFixed(4)),
    a: Number(c.a.toFixed(4))
  };
}

function toFigmaPaints(paints: DesignResolvedPaint[], varIdMap: Map<string, string>): Record<string, unknown>[] {
  return paints.map((p) => {
    const rgba = toFigmaColor(p.color, p.opacity);
    if (p.paintType === 'GRADIENT_LINEAR' || p.paintType === 'GRADIENT_RADIAL') {
      const endRgba = toFigmaColor(p.gradientEndColor || '#7c3aed', p.opacity);
      return {
        type: p.paintType,
        visible: true,
        opacity: p.opacity,
        blendMode: 'NORMAL',
        gradientHandlePositions: [
          { x: 0, y: 0.5 },
          { x: 1, y: 0.5 },
          { x: 0, y: 1 }
        ],
        gradientStops: [
          { position: 0, color: rgba },
          { position: 1, color: endRgba }
        ]
      };
    }
    const out: Record<string, unknown> = {
      type: 'SOLID',
      visible: true,
      opacity: p.opacity,
      blendMode: 'NORMAL',
      color: { r: rgba.r, g: rgba.g, b: rgba.b }
    };
    if (p.boundVariable && varIdMap.has(p.boundVariable)) {
      out.boundVariables = {
        color: { type: 'VARIABLE_ALIAS', id: varIdMap.get(p.boundVariable) }
      };
    }
    return out;
  });
}

function toFigmaEffects(effects: DesignResolvedEffect[]): Record<string, unknown>[] {
  return effects.map((ef) => {
    if (ef.effectType === 'LAYER_BLUR' || ef.effectType === 'BACKGROUND_BLUR') {
      return { type: ef.effectType, visible: ef.visible, radius: ef.radius };
    }
    return {
      type: ef.effectType,
      visible: ef.visible,
      color: toFigmaColor(ef.color, ef.opacity),
      offset: { x: ef.offsetX, y: ef.offsetY },
      radius: ef.radius,
      spread: ef.spread,
      blendMode: 'NORMAL'
    };
  });
}

function layerToFigmaRestNode(
  layer: DesignSceneLayer,
  idSeq: { n: number },
  idMap: Map<string, string>,
  varIdMap: Map<string, string>
): Record<string, unknown> {
  const figId = `1:${++idSeq.n}`;
  idMap.set(layer.id, figId);

  const base: Record<string, unknown> = {
    id: figId,
    name: layer.name,
    type: layer.layerKind,
    visible: true,
    opacity: layer.opacity,
    blendMode: 'NORMAL',
    absoluteBoundingBox: {
      x: layer.absX,
      y: layer.absY,
      width: layer.width,
      height: layer.height
    },
    constraints: { vertical: 'TOP', horizontal: 'LEFT' },
    fills: toFigmaPaints(layer.fills, varIdMap),
    strokes: toFigmaPaints(layer.strokes, varIdMap),
    strokeWeight: layer.strokeWeight,
    strokeAlign: 'INSIDE',
    effects: toFigmaEffects(layer.effects)
  };

  if (layer.layerKind === 'FRAME' || layer.layerKind === 'COMPONENT' || layer.layerKind === 'INSTANCE') {
    base.clipsContent = layer.clipContent;
    base.cornerRadius = layer.cornerRadius;
    base.layoutMode = layer.layoutMode;
    if (layer.layoutMode !== 'NONE') {
      base.primaryAxisSizingMode = layer.primaryAxisSizingMode;
      base.counterAxisSizingMode = layer.counterAxisSizingMode;
      base.primaryAxisAlignItems = layer.primaryAxisAlignItems;
      base.counterAxisAlignItems = layer.counterAxisAlignItems;
      base.itemSpacing = layer.itemSpacing;
      base.paddingTop = layer.paddingTop;
      base.paddingRight = layer.paddingRight;
      base.paddingBottom = layer.paddingBottom;
      base.paddingLeft = layer.paddingLeft;
    }
    if (layer.layerKind === 'COMPONENT') {
      base.key = `leanui_cmp_${layer.id}`;
    }
    if (layer.layerKind === 'INSTANCE') {
      base.componentId = (layer.componentRef && idMap.get(layer.componentRef)) || `leanui_cmp_${layer.componentRef || 'master'}`;
    }
    base.children = layer.children.map((ch) => layerToFigmaRestNode(ch, idSeq, idMap, varIdMap));
  } else if (layer.layerKind === 'TEXT') {
    base.characters = layer.characters || '';
    base.style = {
      fontFamily: layer.fontFamily || 'Inter',
      fontPostScriptName: `${(layer.fontFamily || 'Inter').replace(/\s+/g, '')}-${(layer.fontWeight || 500) >= 700 ? 'Bold' : (layer.fontWeight || 500) >= 600 ? 'SemiBold' : 'Regular'}`,
      fontWeight: layer.fontWeight || 500,
      fontSize: layer.fontSize || 15,
      textAlignHorizontal: layer.textAlignHorizontal || 'LEFT',
      textAlignVertical: 'TOP',
      letterSpacing: layer.letterSpacing || 0,
      lineHeightPx: layer.lineHeight || Math.round((layer.fontSize || 15) * 1.4),
      lineHeightUnit: 'PIXELS'
    };
  } else if (layer.layerKind === 'RECTANGLE') {
    base.cornerRadius = layer.cornerRadius;
  } else if (layer.layerKind === 'VECTOR') {
    base.fillGeometry = layer.pathData ? [{ path: layer.pathData, windingRule: 'NONZERO' }] : [];
  }

  return base;
}

function escapeXml(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderLayerToSvg(layer: DesignSceneLayer): string {
  const parts: string[] = [];
  const fill = layer.fills[0]?.color || layer.fillColor || '#ffffff';
  const stroke = layer.strokes[0]?.color || layer.strokeColor;
  const sw = layer.strokeWeight || 0;

  if (layer.layerKind === 'TEXT') {
    const fs = layer.fontSize || 15;
    const fw = layer.fontWeight || 500;
    const anchor = layer.textAlignHorizontal === 'CENTER' ? 'middle' : layer.textAlignHorizontal === 'RIGHT' ? 'end' : 'start';
    const tx =
      anchor === 'middle' ? layer.absX + layer.width / 2 : anchor === 'end' ? layer.absX + layer.width : layer.absX;
    parts.push(
      `<text x="${tx}" y="${layer.absY + fs}" text-anchor="${anchor}" font-family="${escapeXml(layer.fontFamily || 'Inter, system-ui, sans-serif')}" font-size="${fs}" font-weight="${fw}" fill="${escapeXml(fill)}" opacity="${layer.opacity}">${escapeXml(layer.characters || '')}</text>`
    );
  } else if (layer.layerKind === 'ELLIPSE') {
    parts.push(
      `<ellipse cx="${layer.absX + layer.width / 2}" cy="${layer.absY + layer.height / 2}" rx="${layer.width / 2}" ry="${layer.height / 2}" fill="${escapeXml(fill)}" opacity="${layer.opacity}"${stroke && sw > 0 ? ` stroke="${escapeXml(stroke)}" stroke-width="${sw}"` : ''} />`
    );
  } else if (layer.layerKind === 'VECTOR' && layer.pathData) {
    parts.push(
      `<g transform="translate(${layer.absX}, ${layer.absY})"><path d="${escapeXml(layer.pathData)}" fill="${escapeXml(fill)}" opacity="${layer.opacity}"${stroke && sw > 0 ? ` stroke="${escapeXml(stroke)}" stroke-width="${sw}"` : ''} /></g>`
    );
  } else {
    parts.push(
      `<rect x="${layer.absX}" y="${layer.absY}" width="${layer.width}" height="${layer.height}" rx="${layer.cornerRadius}" fill="${escapeXml(fill)}" opacity="${layer.opacity}"${stroke && sw > 0 ? ` stroke="${escapeXml(stroke)}" stroke-width="${sw}"` : ''} />`
    );
    if ((layer.layerKind === 'INSTANCE' || layer.layerKind === 'FRAME' || layer.layerKind === 'COMPONENT') && layer.characters && layer.children.length === 0) {
      const txtColor = pickAccessibleTextColor(fill);
      const isCentered = layer.layerKind === 'INSTANCE' || layer.interactiveRole === 'button';
      const tx = isCentered ? layer.absX + layer.width / 2 : layer.absX + 14;
      const anchor = isCentered ? 'middle' : 'start';
      parts.push(
        `<text x="${tx}" y="${layer.absY + layer.height / 2 + 5}" text-anchor="${anchor}" font-family="Inter, system-ui, sans-serif" font-size="${layer.fontSize || 14}" font-weight="${isCentered ? 600 : 500}" fill="${txtColor}">${escapeXml(layer.characters)}</text>`
      );
    }
  }

  for (const ch of layer.children) {
    parts.push(renderLayerToSvg(ch));
  }
  return parts.join('\n  ');
}

export function exportGraphToFigmaBundle(graph: SpecGraph, mode?: 'Light' | 'Dark' | 'Compact'): FigmaExportBundle {
  const scene = projectGraphToDesignScene(graph, mode);
  const idSeq = { n: 10 };
  const idMap = new Map<string, string>();
  const varIdMap = new Map<string, string>();

  // Build Variable Collection IDs
  const collections = new Map<string, DesignResolvedVariable[]>();
  for (const v of scene.variables) {
    const list = collections.get(v.collectionName) || [];
    list.push(v);
    collections.set(v.collectionName, list);
    varIdMap.set(v.tokenName, `VariableID:${v.id}`);
  }

  // First pass: register components so instances link cleanly
  const restRootChildren = scene.rootLayers.map((r) => layerToFigmaRestNode(r, idSeq, idMap, varIdMap));

  const componentsMeta: Record<string, unknown> = {};
  for (const c of scene.components) {
    const fid = idMap.get(c.id) || `1:${++idSeq.n}`;
    componentsMeta[fid] = {
      key: `leanui_cmp_${c.id}`,
      name: c.name,
      description: c.variantProps || 'LeanUI Verified Design Component'
    };
  }

  const variableCollectionsJson = [...collections.entries()].map(([colName, vars], idx) => ({
    id: `VariableCollectionId:${idx + 1}`,
    name: colName,
    defaultModeId: `mode_light_${idx + 1}`,
    modes: [
      { modeId: `mode_light_${idx + 1}`, name: 'Light' },
      { modeId: `mode_dark_${idx + 1}`, name: 'Dark' }
    ],
    variables: vars.map((v) => ({
      id: `VariableID:${v.id}`,
      name: v.tokenName,
      resolvedType: v.varType,
      description: v.description || '',
      valuesByMode: {
        [`mode_light_${idx + 1}`]: v.varType === 'COLOR' ? toFigmaColor(v.lightValue, 1) : v.varType === 'FLOAT' ? Number(v.lightValue) || 0 : v.lightValue,
        [`mode_dark_${idx + 1}`]: v.varType === 'COLOR' ? toFigmaColor(v.darkValue, 1) : v.varType === 'FLOAT' ? Number(v.darkValue) || 0 : v.darkValue
      }
    }))
  }));

  const figmaDoc = {
    name: scene.exportFileName,
    schemaVersion: 0,
    lastModified: new Date().toISOString(),
    generator: 'LeanUI Vector Design Engine (Figma-Compatible REST JSON)',
    document: {
      id: '0:0',
      name: 'Document',
      type: 'DOCUMENT',
      children: [
        {
          id: '0:1',
          name: scene.pageName,
          type: 'CANVAS',
          backgroundColor: toFigmaColor(scene.backgroundColor, 1),
          children: restRootChildren
        }
      ]
    },
    components: componentsMeta,
    variableCollections: variableCollectionsJson
  };

  // Executable Figma Plugin Manifest + Code (uses official Figma Plugin API)
  const manifest = {
    name: `LeanUI Importer — ${scene.exportFileName}`,
    id: `leanui-figma-import-${scene.exportFileName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'app'}`,
    api: '1.0.0',
    main: 'code.js',
    editorType: ['figma'],
    documentAccess: 'dynamic-page'
  };

  const payloadJson = JSON.stringify({
    pageName: scene.pageName,
    backgroundColor: toFigmaColor(scene.backgroundColor, 1),
    variableCollections: variableCollectionsJson,
    rootLayers: scene.rootLayers
  }, null, 2);

  const figmaPluginCode = `// LeanUI -> Real Figma Plugin Importer (Official Figma Plugin API)
// Usage: In Figma -> Plugins -> Development -> Import plugin from manifest.json -> Run
const LEANUI_PAYLOAD = ${payloadJson};

function hexToRgb(hex) {
  const raw = String(hex || '#0f172a').replace('#', '');
  const r = parseInt(raw.slice(0, 2), 16) / 255 || 0;
  const g = parseInt(raw.slice(2, 4), 16) / 255 || 0;
  const b = parseInt(raw.slice(4, 6), 16) / 255 || 0;
  return { r, g, b };
}

async function runLeanUiImport() {
  const varMap = new Map();
  const componentMap = new Map();

  // 1. Create Figma Variable Collections & Light/Dark Modes
  if (figma.variables && Array.isArray(LEANUI_PAYLOAD.variableCollections)) {
    for (const col of LEANUI_PAYLOAD.variableCollections) {
      const vc = figma.variables.createVariableCollection(col.name);
      const lightId = vc.modes[0].modeId;
      vc.renameMode(lightId, 'Light');
      let darkId = lightId;
      try { darkId = vc.addMode('Dark'); } catch (_) {}
      for (const v of col.variables || []) {
        const fv = figma.variables.createVariable(v.name, vc, v.resolvedType);
        const vals = Object.values(v.valuesByMode || {});
        if (vals[0] !== undefined) fv.setValueForMode(lightId, vals[0]);
        if (vals[1] !== undefined && darkId !== lightId) fv.setValueForMode(darkId, vals[1]);
        varMap.set(v.name, fv);
      }
    }
  }

  // 2. Load Inter fonts cleanly before creating Text nodes
  const weights = ['Regular', 'Medium', 'Semi Bold', 'Bold'];
  for (const style of weights) {
    try { await figma.loadFontAsync({ family: 'Inter', style }); } catch (_) {}
  }

  function buildNode(layer, parent) {
    let node;
    if (layer.layerKind === 'COMPONENT') {
      node = figma.createComponent();
      componentMap.set(layer.id, node);
    } else if (layer.layerKind === 'INSTANCE' && layer.componentRef && componentMap.has(layer.componentRef)) {
      node = componentMap.get(layer.componentRef).createInstance();
    } else if (layer.layerKind === 'TEXT') {
      node = figma.createText();
      const w = layer.fontWeight || 500;
      const style = w >= 700 ? 'Bold' : w >= 600 ? 'Semi Bold' : w >= 500 ? 'Medium' : 'Regular';
      try { node.fontName = { family: 'Inter', style }; } catch (_) {}
      node.characters = layer.characters || '';
      node.fontSize = layer.fontSize || 15;
      node.textAlignHorizontal = layer.textAlignHorizontal || 'LEFT';
    } else if (layer.layerKind === 'ELLIPSE') {
      node = figma.createEllipse();
    } else if (layer.layerKind === 'RECTANGLE') {
      node = figma.createRectangle();
      node.cornerRadius = layer.cornerRadius || 0;
    } else if (layer.layerKind === 'VECTOR' && layer.pathData) {
      node = figma.createVector();
      try { node.vectorPaths = [{ windingRule: 'NONZERO', data: layer.pathData }]; } catch (_) {}
    } else {
      node = figma.createFrame();
    }

    node.name = layer.name || 'Layer';
    if (typeof node.resize === 'function' && layer.width > 0 && layer.height > 0) {
      node.resize(layer.width, layer.height);
    }
    node.x = layer.x || 0;
    node.y = layer.y || 0;
    node.opacity = layer.opacity ?? 1;

    if ('fills' in node && layer.fillColor) {
      const solid = { type: 'SOLID', color: hexToRgb(layer.fillColor), opacity: layer.opacity ?? 1 };
      node.fills = [solid];
    }
    if ('strokes' in node && layer.strokeColor && layer.strokeWeight > 0) {
      node.strokes = [{ type: 'SOLID', color: hexToRgb(layer.strokeColor), opacity: 1 }];
      node.strokeWeight = layer.strokeWeight;
      node.strokeAlign = 'INSIDE';
    }
    if ('cornerRadius' in node && typeof layer.cornerRadius === 'number' && layer.layerKind !== 'TEXT') {
      node.cornerRadius = layer.cornerRadius;
    }
    if ('effects' in node && Array.isArray(layer.effects) && layer.effects.length > 0) {
      node.effects = layer.effects.map((ef) =>
        ef.effectType === 'BACKGROUND_BLUR' || ef.effectType === 'LAYER_BLUR'
          ? { type: ef.effectType, radius: ef.radius, visible: ef.visible }
          : {
              type: ef.effectType,
              color: { ...hexToRgb(ef.color), a: ef.opacity ?? 0.15 },
              offset: { x: ef.offsetX || 0, y: ef.offsetY || 4 },
              radius: ef.radius || 12,
              spread: ef.spread || 0,
              visible: ef.visible !== false,
              blendMode: 'NORMAL'
            }
      );
    }
    if ('layoutMode' in node && (layer.layoutMode === 'HORIZONTAL' || layer.layoutMode === 'VERTICAL')) {
      node.layoutMode = layer.layoutMode;
      node.primaryAxisSizingMode = layer.primaryAxisSizingMode || 'FIXED';
      node.counterAxisSizingMode = layer.counterAxisSizingMode || 'FIXED';
      node.primaryAxisAlignItems = layer.primaryAxisAlignItems || 'MIN';
      node.counterAxisAlignItems = layer.counterAxisAlignItems || 'MIN';
      node.itemSpacing = layer.itemSpacing || 0;
      node.paddingTop = layer.paddingTop || 0;
      node.paddingRight = layer.paddingRight || 0;
      node.paddingBottom = layer.paddingBottom || 0;
      node.paddingLeft = layer.paddingLeft || 0;
    }

    if (parent && 'appendChild' in parent) parent.appendChild(node);
    else figma.currentPage.appendChild(node);

    for (const ch of layer.children || []) {
      buildNode(ch, node);
    }
    return node;
  }

  figma.currentPage.name = LEANUI_PAYLOAD.pageName || 'LeanUI Import';
  const created = LEANUI_PAYLOAD.rootLayers.map((r) => buildNode(r, null));
  if (created.length) figma.viewport.scrollAndZoomIntoView(created);
  figma.notify('Imported ' + created.length + ' LeanUI artboards into Figma!');
  figma.closePlugin();
}

runLeanUiImport();
`;

  // W3C Design Tokens Community Group (.tokens.json)
  const dtcg: Record<string, unknown> = {
    $schema: 'https://tr.designtokens.org/format/',
    $description: `${scene.pageName} — Exported by LeanUI Vector Design Engine`
  };
  for (const v of scene.variables) {
    const parts = v.tokenName.split('/').filter(Boolean);
    let cursor = dtcg as Record<string, unknown>;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') cursor[parts[i]] = {};
      cursor = cursor[parts[i]] as Record<string, unknown>;
    }
    const leafKey = parts[parts.length - 1] || v.tokenName;
    cursor[leafKey] = {
      $value: v.varType === 'FLOAT' ? `${v.lightValue}px` : v.lightValue,
      $type: v.varType === 'COLOR' ? 'color' : v.varType === 'FLOAT' ? 'dimension' : 'string',
      $description: v.description || '',
      $extensions: {
        'com.leanui.modes': { Light: v.lightValue, Dark: v.darkValue, ...(v.compactValue ? { Compact: v.compactValue } : {}) }
      }
    };
  }

  // Production Vector SVG
  const maxX = Math.max(800, ...scene.flatLayers.map((l) => l.absX + l.width + 48));
  const maxY = Math.max(520, ...scene.flatLayers.map((l) => l.absY + l.height + 48));
  const designSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${maxX} ${maxY}" width="${maxX}" height="${maxY}" role="img" aria-label="${escapeXml(scene.pageName)}">
  <rect width="${maxX}" height="${maxY}" fill="${escapeXml(scene.backgroundColor)}" />
  ${scene.rootLayers.map((r) => renderLayerToSvg(r)).join('\n  ')}
</svg>`;

  return {
    fileName: scene.exportFileName,
    figmaDocumentJson: JSON.stringify(figmaDoc, null, 2),
    figmaPluginManifest: JSON.stringify(manifest, null, 2),
    figmaPluginCode,
    dtcgTokensJson: JSON.stringify(dtcg, null, 2),
    designSvg,
    stats: {
      pages: 1,
      frames: scene.flatLayers.filter((l) => l.layerKind === 'FRAME').length,
      components: scene.flatLayers.filter((l) => l.layerKind === 'COMPONENT').length,
      instances: scene.flatLayers.filter((l) => l.layerKind === 'INSTANCE').length,
      texts: scene.flatLayers.filter((l) => l.layerKind === 'TEXT').length,
      vectors: scene.flatLayers.filter((l) => l.layerKind === 'RECTANGLE' || l.layerKind === 'ELLIPSE' || l.layerKind === 'VECTOR').length,
      variables: scene.variables.length
    }
  };
}

/* =========================================================================
 * 6. HEURISTIC & AGENT-POWERED REAL PRODUCT DESIGN GENERATOR
 * ========================================================================= */

export type DesignPromptArchetype =
  | 'saas_dashboard'
  | 'mobile_fintech'
  | 'landing_pricing'
  | 'design_system_kit'
  | 'ecommerce_checkout';

export interface GeneratedDesignResult {
  archetype: DesignPromptArchetype;
  theme: 'Light' | 'Dark';
  brandColor: string;
  graph: SpecGraph;
  audit: DesignHeuristicAudit;
  summary: string;
}

export function generateDesignGraphFromPrompt(prompt: string, titleOverride?: string): GeneratedDesignResult {
  const q = (prompt || 'SaaS Analytics Dashboard').toLowerCase();
  const archetype: DesignPromptArchetype =
    /mobile|fintech|wallet|bank|pay|ios|iphone/.test(q)
      ? 'mobile_fintech'
      : /pricing|landing|hero|marketing|waitlist/.test(q)
        ? 'landing_pricing'
        : /system|kit|token|component|library|button/.test(q)
          ? 'design_system_kit'
          : /shop|store|cart|checkout|ecommerce|product/.test(q)
            ? 'ecommerce_checkout'
            : 'saas_dashboard';

  const isDark =
    (/\b(dark|midnight|obsidian|cyber|neon|glass)\b/.test(q) && !/\blight\s*(and|&|\/)\s*dark\b/.test(q));
  const theme: 'Light' | 'Dark' = isDark ? 'Dark' : 'Light';
  const lightBrandColor = /emerald|green|mint/.test(q)
    ? '#059669'
    : /violet|purple|indigo/.test(q)
      ? '#7c3aed'
      : /amber|orange|gold/.test(q)
        ? '#d97706'
        : /rose|pink|red/.test(q)
          ? '#e11d48'
          : '#2563eb';
  const darkBrandColor = /emerald|green|mint/.test(q)
    ? '#34d399'
    : /violet|purple|indigo/.test(q)
      ? '#a78bfa'
      : /amber|orange|gold/.test(q)
        ? '#fbbf24'
        : /rose|pink|red/.test(q)
          ? '#fb7185'
          : '#60a5fa';
  const brandColor = isDark ? darkBrandColor : lightBrandColor;

  const bgCanvas = isDark ? '#0b1120' : '#f1f5f9';
  const bgSurface = isDark ? '#111827' : '#ffffff';
  const bgElevated = isDark ? '#1e293b' : '#f8fafc';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#475569';
  const borderCol = isDark ? '#334155' : '#e2e8f0';

  const title =
    titleOverride ||
    (archetype === 'mobile_fintech'
      ? 'MobileFintechDesign'
      : archetype === 'landing_pricing'
        ? 'SaaSLandingPricingDesign'
        : archetype === 'design_system_kit'
          ? 'AtomicDesignSystemKit'
          : archetype === 'ecommerce_checkout'
            ? 'CommerceCheckoutDesign'
            : 'SaaSAnalyticsDesign');

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  let eSeq = 1;
  const wire = (fromNode: string, fromPort: string, toNode: string, toPort: string) => {
    edges.push({ id: `de_${eSeq++}`, fromNode, fromPort, toNode, toPort });
  };

  // Visual Organization Groups (Left-to-Right Story Columns — Zero Overlap!)
  const grpTokens: GraphNode = {
    id: 'grp_vd_tokens',
    category: 'organization',
    kind: 'group',
    name: '1 · Design Tokens (Light & Dark)',
    color: '#6366f1',
    x: 20,
    y: 16,
    width: 280,
    height: 620
  };
  const grpAtoms: GraphNode = {
    id: 'grp_vd_atoms',
    category: 'organization',
    kind: 'group',
    name: '2 · Atomic Styles & Auto-Layout',
    color: '#8b5cf6',
    x: 330,
    y: 16,
    width: 280,
    height: 620
  };
  const grpContent: GraphNode = {
    id: 'grp_vd_content',
    category: 'organization',
    kind: 'group',
    name: '3 · Leaf Text, CTA & Sparkline',
    color: '#0ea5e9',
    x: 640,
    y: 16,
    width: 560,
    height: 620
  };
  const grpHierarchy: GraphNode = {
    id: 'grp_vd_hierarchy',
    category: 'organization',
    kind: 'group',
    name: '4 · Auto-Layout Artboard Tree',
    color: '#10b981',
    x: 1230,
    y: 16,
    width: 560,
    height: 620
  };
  const grpViews: GraphNode = {
    id: 'grp_vd_views',
    category: 'organization',
    kind: 'group',
    name: '5 · Page & Live Design Previews',
    color: '#f59e0b',
    x: 1820,
    y: 16,
    width: 560,
    height: 620
  };

  // Column 1: Design Variables (Light & Dark modes)
  const vBrand: DesignVariableAtomNode = {
    id: 'dv_brand',
    category: 'design',
    kind: 'design_variable_atom',
    name: 'BrandPrimary',
    x: 48,
    y: 68,
    collectionName: 'Semantic Theme',
    tokenName: 'color/brand/primary',
    varType: 'COLOR',
    lightValue: lightBrandColor,
    darkValue: darkBrandColor,
    description: 'Primary interactive accent'
  };
  const vSurface: DesignVariableAtomNode = {
    id: 'dv_surface',
    category: 'design',
    kind: 'design_variable_atom',
    name: 'SurfaceCard',
    x: 48,
    y: 210,
    collectionName: 'Semantic Theme',
    tokenName: 'color/surface/card',
    varType: 'COLOR',
    lightValue: '#ffffff',
    darkValue: '#111827',
    description: 'Primary artboard & card surface'
  };
  const vText: DesignVariableAtomNode = {
    id: 'dv_text',
    category: 'design',
    kind: 'design_variable_atom',
    name: 'TextPrimary',
    x: 48,
    y: 352,
    collectionName: 'Semantic Theme',
    tokenName: 'color/text/primary',
    varType: 'COLOR',
    lightValue: '#0f172a',
    darkValue: '#f8fafc',
    description: 'High-contrast body & heading ink'
  };
  const vSpace: DesignVariableAtomNode = {
    id: 'dv_space',
    category: 'design',
    kind: 'design_variable_atom',
    name: 'SpaceMd',
    x: 48,
    y: 494,
    collectionName: 'Spacing Scale',
    tokenName: 'spacing/md',
    varType: 'FLOAT',
    lightValue: '16',
    darkValue: '16',
    compactValue: '12',
    description: 'Base 8pt layout rhythm'
  };

  // Column 2: Atomic Paint, Elevation Effect, Auto-Layout & Master Component
  const pBrand: DesignPaintAtomNode = {
    id: 'dp_brand',
    category: 'design',
    kind: 'design_paint_atom',
    name: 'BrandGradient',
    x: 358,
    y: 68,
    paintRole: 'fill',
    paintType: 'GRADIENT_LINEAR',
    color: brandColor,
    gradientEndColor: '#7c3aed',
    gradientAngle: 135,
    opacity: 1,
    boundVariable: 'color/brand/primary'
  };
  const effCard: DesignEffectAtomNode = {
    id: 'def_card',
    category: 'design',
    kind: 'design_effect_atom',
    name: 'CardElevation',
    x: 358,
    y: 210,
    effectType: /glass/.test(q) ? 'BACKGROUND_BLUR' : 'DROP_SHADOW',
    color: '#0f172a',
    opacity: 0.14,
    offsetX: 0,
    offsetY: 8,
    radius: 20,
    spread: -2,
    visible: true
  };
  const layCol: DesignLayoutAtomNode = {
    id: 'dl_col',
    category: 'design',
    kind: 'design_layout_atom',
    name: 'AutoLayoutCol',
    x: 358,
    y: 352,
    layoutMode: 'VERTICAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'MIN',
    itemSpacing: 20,
    paddingTop: 24,
    paddingRight: 24,
    paddingBottom: 24,
    paddingLeft: 24,
    layoutWrap: 'NO_WRAP',
    constraintH: 'STRETCH',
    constraintV: 'MIN'
  };

  // Master CTA Button Component (bottom of Col 2)
  const cmpBtn: DesignComponentNode = {
    id: 'dc_btn_primary',
    category: 'design',
    kind: 'design_component',
    name: 'ButtonPrimary',
    x: 358,
    y: 494,
    componentName: 'Button / Primary',
    variantGroup: 'Button',
    variantProps: 'size=md,state=default',
    description: 'Accessible 44px primary CTA component',
    designX: 820,
    designY: 48,
    width: 168,
    height: 44,
    fillColor: brandColor,
    cornerRadius: 10,
    layoutMode: 'HORIZONTAL',
    itemSpacing: 8,
    padding: 12,
    exposedProps: ['label', 'disabled', 'icon']
  };

  // Primary Artboard Frame
  const isMobile = archetype === 'mobile_fintech';
  const mainFrame: DesignFrameNode = {
    id: 'df_main',
    category: 'design',
    kind: 'design_frame',
    name: 'PrimaryArtboard',
    x: 540,
    y: 200,
    frameName: isMobile ? 'iPhone 16 Pro · Wallet' : `${title} · Desktop 720`,
    presetSize: isMobile ? 'mobile_390' : 'desktop_1440',
    designX: 48,
    designY: 48,
    width: isMobile ? 392 : 720,
    height: isMobile ? 640 : 480,
    clipContent: true,
    fillColor: bgSurface,
    strokeColor: borderCol,
    strokeWeight: 1,
    cornerRadius: 20,
    opacity: 1,
    layoutMode: 'VERTICAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'MIN',
    itemSpacing: 20,
    paddingTop: 24,
    paddingRight: 24,
    paddingBottom: 24,
    paddingLeft: 24,
    shadowElevation: /glass/.test(q) ? 'glass' : 'md',
    boundFillVar: 'color/surface/card'
  };

  // Header Frame
  const headerFrame: DesignFrameNode = {
    id: 'df_header',
    category: 'design',
    kind: 'design_frame',
    name: 'HeaderRow',
    x: 820,
    y: 120,
    frameName: 'HeaderBar',
    presetSize: 'custom',
    designX: 0,
    designY: 0,
    width: isMobile ? 344 : 672,
    height: 56,
    clipContent: false,
    fillColor: bgElevated,
    strokeColor: borderCol,
    strokeWeight: 1,
    cornerRadius: 12,
    opacity: 1,
    layoutMode: 'HORIZONTAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'SPACE_BETWEEN',
    counterAxisAlignItems: 'CENTER',
    itemSpacing: 16,
    paddingTop: 8,
    paddingRight: 16,
    paddingBottom: 8,
    paddingLeft: 16,
    shadowElevation: 'none'
  };

  const headingTxt: DesignTextNode = {
    id: 'dt_heading',
    category: 'design',
    kind: 'design_text',
    name: 'HeroHeading',
    x: 1080,
    y: 80,
    characters:
      archetype === 'mobile_fintech'
        ? 'NovaPay Balance'
        : archetype === 'landing_pricing'
          ? 'Plans Built for Verified Teams'
          : archetype === 'design_system_kit'
            ? 'Atomic Design System v2'
            : archetype === 'ecommerce_checkout'
              ? 'Express Checkout'
              : 'Revenue & Telemetry Overview',
    fontFamily: 'Inter',
    fontSize: isMobile ? 20 : 24,
    fontWeight: 700,
    lineHeight: 32,
    letterSpacing: -0.3,
    textAlignHorizontal: 'LEFT',
    textAutoResize: 'NONE',
    fillColor: textPrimary,
    opacity: 1,
    designX: 0,
    designY: 0,
    width: isMobile ? 192 : 420,
    height: 32,
    boundVariable: 'color/text/primary'
  };

  const ctaInst: DesignInstanceNode = {
    id: 'di_cta',
    category: 'design',
    kind: 'design_instance',
    name: 'PrimaryCTAInstance',
    x: 1080,
    y: 200,
    componentRef: 'dc_btn_primary',
    instanceName: archetype === 'mobile_fintech' ? 'Send Money' : archetype === 'ecommerce_checkout' ? 'Pay Now' : 'Export Report',
    variantSelection: 'size=md,state=default',
    textOverride: archetype === 'mobile_fintech' ? 'Send Money' : archetype === 'ecommerce_checkout' ? 'Pay Now' : 'Export Report',
    fillOverride: brandColor,
    designX: 0,
    designY: 0,
    width: 144,
    height: 44
  };

  // KPI / Feature Row Frame
  const kpiRow: DesignFrameNode = {
    id: 'df_kpi_row',
    category: 'design',
    kind: 'design_frame',
    name: 'MetricsRow',
    x: 820,
    y: 280,
    frameName: 'MetricsGrid',
    presetSize: 'custom',
    designX: 0,
    designY: 0,
    width: isMobile ? 344 : 672,
    height: 120,
    clipContent: false,
    fillColor: bgSurface,
    strokeWeight: 0,
    cornerRadius: 12,
    opacity: 1,
    layoutMode: 'HORIZONTAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'SPACE_BETWEEN',
    counterAxisAlignItems: 'CENTER',
    itemSpacing: 16,
    paddingTop: 8,
    paddingRight: 8,
    paddingBottom: 8,
    paddingLeft: 8,
    shadowElevation: 'none'
  };

  const cardW = isMobile ? 156 : 316;
  const kpi1: DesignFrameNode = {
    id: 'df_kpi_1',
    category: 'design',
    kind: 'design_frame',
    name: 'MetricCard1',
    x: 1080,
    y: 320,
    frameName: 'KPI_Revenue',
    presetSize: 'card',
    designX: 0,
    designY: 0,
    width: cardW,
    height: 104,
    clipContent: true,
    fillColor: bgElevated,
    strokeColor: borderCol,
    strokeWeight: 1,
    cornerRadius: 12,
    opacity: 1,
    layoutMode: 'VERTICAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'CENTER',
    counterAxisAlignItems: 'MIN',
    itemSpacing: 8,
    paddingTop: 16,
    paddingRight: 16,
    paddingBottom: 16,
    paddingLeft: 16,
    shadowElevation: 'sm'
  };

  const kpi1Val: DesignTextNode = {
    id: 'dt_kpi_1_val',
    category: 'design',
    kind: 'design_text',
    name: 'KpiValue1',
    x: 1320,
    y: 280,
    characters: archetype === 'mobile_fintech' ? '$18,420.50' : archetype === 'landing_pricing' ? '$49 / mo' : '$142,800',
    fontFamily: 'Inter',
    fontSize: 28,
    fontWeight: 800,
    lineHeight: 36,
    letterSpacing: -0.5,
    textAlignHorizontal: 'LEFT',
    textAutoResize: 'NONE',
    fillColor: textPrimary,
    opacity: 1,
    designX: 0,
    designY: 0,
    width: cardW - 32,
    height: 36,
    boundVariable: 'color/text/primary'
  };

  const kpi1Lbl: DesignTextNode = {
    id: 'dt_kpi_1_lbl',
    category: 'design',
    kind: 'design_text',
    name: 'KpiLabel1',
    x: 1320,
    y: 380,
    characters: archetype === 'mobile_fintech' ? 'Available Balance (+4.2%)' : 'Monthly Recurring Revenue',
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: 500,
    lineHeight: 20,
    letterSpacing: 0,
    textAlignHorizontal: 'LEFT',
    textAutoResize: 'NONE',
    fillColor: textMuted,
    opacity: 1,
    designX: 0,
    designY: 0,
    width: cardW - 32,
    height: 20
  };

  const kpi2: DesignFrameNode = {
    id: 'df_kpi_2',
    category: 'design',
    kind: 'design_frame',
    name: 'MetricCard2',
    x: 1080,
    y: 440,
    frameName: 'KPI_Growth',
    presetSize: 'card',
    designX: 0,
    designY: 0,
    width: cardW,
    height: 104,
    clipContent: true,
    fillColor: bgElevated,
    strokeColor: borderCol,
    strokeWeight: 1,
    cornerRadius: 12,
    opacity: 1,
    layoutMode: 'VERTICAL',
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'CENTER',
    counterAxisAlignItems: 'MIN',
    itemSpacing: 8,
    paddingTop: 16,
    paddingRight: 16,
    paddingBottom: 16,
    paddingLeft: 16,
    shadowElevation: 'sm'
  };

  const kpi2Val: DesignTextNode = {
    id: 'dt_kpi_2_val',
    category: 'design',
    kind: 'design_text',
    name: 'KpiValue2',
    x: 1320,
    y: 480,
    characters: '99.98%',
    fontFamily: 'Inter',
    fontSize: 28,
    fontWeight: 800,
    lineHeight: 36,
    letterSpacing: -0.5,
    textAlignHorizontal: 'LEFT',
    textAutoResize: 'NONE',
    fillColor: brandColor,
    opacity: 1,
    designX: 0,
    designY: 0,
    width: cardW - 32,
    height: 36,
    boundVariable: 'color/brand/primary'
  };

  const kpi2Lbl: DesignTextNode = {
    id: 'dt_kpi_2_lbl',
    category: 'design',
    kind: 'design_text',
    name: 'KpiLabel2',
    x: 1320,
    y: 560,
    characters: 'Verified Proof Coverage',
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: 500,
    lineHeight: 20,
    letterSpacing: 0,
    textAlignHorizontal: 'LEFT',
    textAutoResize: 'NONE',
    fillColor: textMuted,
    opacity: 1,
    designX: 0,
    designY: 0,
    width: cardW - 32,
    height: 20
  };

  // Vector Sparkline Banner
  const sparkVec: DesignVectorAtomNode = {
    id: 'dv_sparkline',
    category: 'design',
    kind: 'design_vector_atom',
    name: 'TelemetrySparkline',
    x: 820,
    y: 440,
    shapeKind: 'path',
    designX: 0,
    designY: 0,
    width: isMobile ? 344 : 672,
    height: 120,
    cornerRadius: 12,
    pathData: 'M 12 96 L 92 72 L 172 82 L 252 44 L 332 52 L 420 20 L 540 30 L 656 12 L 656 112 L 12 112 Z',
    fillColor: brandColor,
    strokeColor: brandColor,
    strokeWeight: 2,
    opacity: 0.22,
    boundFillVar: 'color/brand/primary'
  };

  // Page + Live Views
  const pageNode: DesignPageNode = {
    id: 'dpage_main',
    category: 'design',
    kind: 'design_page',
    name: 'DesignPage',
    x: 1320,
    y: 40,
    pageName: `${title} · Page 1`,
    backgroundColor: bgCanvas,
    activeMode: theme,
    gridSize: 8,
    enableHeuristics: true,
    exportFileName: title
  };

  const artboardView: DesignArtboardViewNode = {
    id: 'v_artboard',
    category: 'view',
    kind: 'design_artboard_view',
    name: 'VectorArtboardView',
    x: 1580,
    y: 80,
    title: `${title} · Live Vector Artboard`,
    widthPx: 760,
    heightPx: 520,
    activeMode: theme,
    showGrid: true,
    showHeuristics: true,
    showExportBar: true
  };

  const dsBoard: DesignSystemBoardNode = {
    id: 'v_ds_board',
    category: 'view',
    kind: 'design_system_board',
    name: 'DesignSystemBoard',
    x: 1580,
    y: 280,
    title: `${title} · Tokens, Audit & Figma Export`,
    widthPx: 760,
    heightPx: 420,
    showTokens: true,
    showComponents: true,
    showAudit: true,
    showFigmaExport: true
  };

  const rootContainer: GraphNode = {
    id: 'v_design_root',
    category: 'view',
    kind: 'container',
    name: 'DesignWorkspaceRoot',
    tag: 'main',
    layout: 'col',
    styleVariant: 'card',
    x: 1860,
    y: 160
  };

  // Clean, non-overlapping left-to-right story coordinates inside the 5 visual groups
  // Group 3 (640..1200): Leaf content — Hero Text, CTA Instance, Sparkline, KPI Text Leaves
  headingTxt.x = 668; headingTxt.y = 68;
  ctaInst.x = 668; ctaInst.y = 210;
  sparkVec.x = 668; sparkVec.y = 352;
  kpi1Val.x = 948; kpi1Val.y = 68;
  kpi1Lbl.x = 948; kpi1Lbl.y = 210;
  kpi2Val.x = 948; kpi2Val.y = 352;
  kpi2Lbl.x = 948; kpi2Lbl.y = 494;

  // Group 4 (1230..1790): Auto-Layout Artboard Tree (Cards -> Rows -> Main Artboard)
  headerFrame.x = 1258; headerFrame.y = 68;
  kpi1.x = 1258; kpi1.y = 210;
  kpi2.x = 1258; kpi2.y = 352;
  kpiRow.x = 1258; kpiRow.y = 494;
  mainFrame.x = 1538; mainFrame.y = 250;

  // Group 5 (1820..2380): Design Page & Live Interactive Views
  pageNode.x = 1848; pageNode.y = 250;
  rootContainer.x = 1848; rootContainer.y = 430;
  artboardView.x = 2128; artboardView.y = 170;
  dsBoard.x = 2128; dsBoard.y = 370;

  nodes.push(
    grpTokens, grpAtoms, grpContent, grpHierarchy, grpViews,
    vBrand, vSurface, vText, vSpace,
    pBrand, effCard, layCol,
    cmpBtn, mainFrame, headerFrame, headingTxt, ctaInst,
    kpiRow, kpi1, kpi1Val, kpi1Lbl, kpi2, kpi2Val, kpi2Lbl,
    sparkVec, pageNode, artboardView, dsBoard, rootContainer
  );

  // Wire atomics -> composites -> hierarchy -> page -> views
  wire('dv_brand', 'variable', 'dp_brand', 'varIn');
  wire('dp_brand', 'paint', 'dc_btn_primary', 'paint');
  wire('def_card', 'effect', 'df_main', 'effect');
  wire('dl_col', 'layout', 'df_main', 'layout');
  wire('dc_btn_primary', 'layer', 'di_cta', 'master');

  // Layer containment edges (child.layer -> parent.children)
  wire('dt_heading', 'layer', 'df_header', 'children');
  wire('di_cta', 'layer', 'df_header', 'children');
  wire('df_header', 'layer', 'df_main', 'children');
  wire('dt_kpi_1_val', 'layer', 'df_kpi_1', 'children');
  wire('dt_kpi_1_lbl', 'layer', 'df_kpi_1', 'children');
  wire('dt_kpi_2_val', 'layer', 'df_kpi_2', 'children');
  wire('dt_kpi_2_lbl', 'layer', 'df_kpi_2', 'children');
  wire('df_kpi_1', 'layer', 'df_kpi_row', 'children');
  wire('df_kpi_2', 'layer', 'df_kpi_row', 'children');
  wire('df_kpi_row', 'layer', 'df_main', 'children');
  wire('dv_sparkline', 'layer', 'df_main', 'children');

  // Wire into page & live views
  wire('dv_brand', 'variable', 'dpage_main', 'variables');
  wire('dv_surface', 'variable', 'dpage_main', 'variables');
  wire('dv_text', 'variable', 'dpage_main', 'variables');
  wire('dv_space', 'variable', 'dpage_main', 'variables');
  wire('df_main', 'layer', 'dpage_main', 'layers');
  wire('dc_btn_primary', 'layer', 'dpage_main', 'layers');
  wire('dpage_main', 'layer', 'v_artboard', 'page');
  wire('dpage_main', 'layer', 'v_ds_board', 'page');
  wire('v_design_root', 'children', 'v_artboard', 'parent');
  wire('v_design_root', 'children', 'v_ds_board', 'parent');

  const graph: SpecGraph = { title, nodes, edges };
  autoFixDesignHeuristics(graph, theme);
  const audit = auditDesignHeuristics(graph, theme);

  return {
    archetype,
    theme,
    brandColor,
    graph,
    audit,
    summary: `Synthesized ${title} (${archetype}, ${theme} mode, ${nodes.length} nodes, Heuristic Score ${audit.score}/100 Grade ${audit.grade})`
  };
}

/* =========================================================================
 * 7. BIDIRECTIONAL toSubGraph CONVERTERS (ALL 7 COMPOSITE/VIEW DESIGN KINDS)
 * ========================================================================= */

export function designFrameToSubGraph(node: DesignFrameNode): SpecGraph {
  const paint: DesignPaintAtomNode = {
    id: `${node.id}_paint`,
    category: 'design',
    kind: 'design_paint_atom',
    name: `${node.frameName}_Fill`,
    x: 60,
    y: 60,
    paintRole: 'fill',
    paintType: 'SOLID',
    color: node.fillColor,
    opacity: node.opacity,
    boundVariable: node.boundFillVar
  };
  const layout: DesignLayoutAtomNode = {
    id: `${node.id}_layout`,
    category: 'design',
    kind: 'design_layout_atom',
    name: `${node.frameName}_AutoLayout`,
    x: 60,
    y: 200,
    layoutMode: node.layoutMode,
    primaryAxisSizingMode: node.primaryAxisSizingMode,
    counterAxisSizingMode: node.counterAxisSizingMode,
    primaryAxisAlignItems: node.primaryAxisAlignItems,
    counterAxisAlignItems: node.counterAxisAlignItems,
    itemSpacing: node.itemSpacing,
    paddingTop: node.paddingTop,
    paddingRight: node.paddingRight,
    paddingBottom: node.paddingBottom,
    paddingLeft: node.paddingLeft,
    layoutWrap: 'NO_WRAP',
    constraintH: 'MIN',
    constraintV: 'MIN'
  };
  const effect: DesignEffectAtomNode = {
    id: `${node.id}_effect`,
    category: 'design',
    kind: 'design_effect_atom',
    name: `${node.frameName}_Elevation`,
    x: 340,
    y: 120,
    effectType: node.shadowElevation === 'glass' ? 'BACKGROUND_BLUR' : 'DROP_SHADOW',
    color: '#0f172a',
    opacity: 0.14,
    offsetX: 0,
    offsetY: 8,
    radius: 18,
    spread: 0,
    visible: node.shadowElevation !== 'none'
  };
  const rect: DesignVectorAtomNode = {
    id: `${node.id}_bounds`,
    category: 'design',
    kind: 'design_vector_atom',
    name: `${node.frameName}_Bounds`,
    x: 620,
    y: 120,
    shapeKind: 'rectangle',
    designX: 0,
    designY: 0,
    width: node.width,
    height: node.height,
    cornerRadius: node.cornerRadius,
    fillColor: node.fillColor,
    strokeColor: node.strokeColor,
    strokeWeight: node.strokeWeight,
    opacity: node.opacity
  };
  return {
    title: `${node.frameName} Internals`,
    nodes: [paint, layout, effect, rect],
    edges: [
      { id: `${node.id}_e1`, fromNode: paint.id, fromPort: 'paint', toNode: rect.id, toPort: 'paint' },
      { id: `${node.id}_e2`, fromNode: effect.id, fromPort: 'effect', toNode: rect.id, toPort: 'effect' }
    ]
  };
}

export function designTextToSubGraph(node: DesignTextNode): SpecGraph {
  const paint: DesignPaintAtomNode = {
    id: `${node.id}_ink`,
    category: 'design',
    kind: 'design_paint_atom',
    name: `${node.name}_Ink`,
    x: 80,
    y: 100,
    paintRole: 'fill',
    paintType: 'SOLID',
    color: node.fillColor,
    opacity: node.opacity,
    boundVariable: node.boundVariable
  };
  const vTok: DesignVariableAtomNode = {
    id: `${node.id}_font_var`,
    category: 'design',
    kind: 'design_variable_atom',
    name: `${node.name}_FontSize`,
    x: 340,
    y: 100,
    collectionName: 'Typography',
    tokenName: `typography/${node.name.toLowerCase()}/size`,
    varType: 'FLOAT',
    lightValue: String(node.fontSize),
    darkValue: String(node.fontSize)
  };
  return {
    title: `${node.name} Typography`,
    nodes: [paint, vTok],
    edges: [{ id: `${node.id}_te1`, fromNode: vTok.id, fromPort: 'variable', toNode: paint.id, toPort: 'varIn' }]
  };
}

export function designComponentToSubGraph(node: DesignComponentNode): SpecGraph {
  const paint: DesignPaintAtomNode = {
    id: `${node.id}_fill`,
    category: 'design',
    kind: 'design_paint_atom',
    name: `${node.componentName}_Fill`,
    x: 60,
    y: 80,
    paintRole: 'fill',
    paintType: 'SOLID',
    color: node.fillColor,
    opacity: 1
  };
  const layout: DesignLayoutAtomNode = {
    id: `${node.id}_lay`,
    category: 'design',
    kind: 'design_layout_atom',
    name: `${node.componentName}_Layout`,
    x: 60,
    y: 220,
    layoutMode: node.layoutMode,
    primaryAxisSizingMode: 'FIXED',
    counterAxisSizingMode: 'FIXED',
    primaryAxisAlignItems: 'CENTER',
    counterAxisAlignItems: 'CENTER',
    itemSpacing: node.itemSpacing,
    paddingTop: node.padding,
    paddingRight: node.padding,
    paddingBottom: node.padding,
    paddingLeft: node.padding,
    layoutWrap: 'NO_WRAP',
    constraintH: 'MIN',
    constraintV: 'MIN'
  };
  const bg: DesignVectorAtomNode = {
    id: `${node.id}_bg`,
    category: 'design',
    kind: 'design_vector_atom',
    name: `${node.componentName}_Surface`,
    x: 360,
    y: 120,
    shapeKind: 'rectangle',
    designX: 0,
    designY: 0,
    width: node.width,
    height: node.height,
    cornerRadius: node.cornerRadius,
    fillColor: node.fillColor,
    strokeColor: node.strokeColor,
    strokeWeight: node.strokeColor ? 1 : 0,
    opacity: 1
  };
  return {
    title: `${node.componentName} Master`,
    nodes: [paint, layout, bg],
    edges: [{ id: `${node.id}_ce1`, fromNode: paint.id, fromPort: 'paint', toNode: bg.id, toPort: 'paint' }]
  };
}

export function designInstanceToSubGraph(node: DesignInstanceNode): SpecGraph {
  const paint: DesignPaintAtomNode = {
    id: `${node.id}_ovr_fill`,
    category: 'design',
    kind: 'design_paint_atom',
    name: `${node.instanceName}_OverrideFill`,
    x: 80,
    y: 100,
    paintRole: 'fill',
    paintType: 'SOLID',
    color: node.fillOverride || '#2563eb',
    opacity: 1
  };
  const bounds: DesignVectorAtomNode = {
    id: `${node.id}_ovr_box`,
    category: 'design',
    kind: 'design_vector_atom',
    name: `${node.instanceName}_Slot`,
    x: 360,
    y: 100,
    shapeKind: 'rectangle',
    designX: 0,
    designY: 0,
    width: node.width,
    height: node.height,
    cornerRadius: 10,
    fillColor: node.fillOverride || '#2563eb',
    opacity: 1
  };
  return {
    title: `${node.instanceName} Overrides`,
    nodes: [paint, bounds],
    edges: [{ id: `${node.id}_ie1`, fromNode: paint.id, fromPort: 'paint', toNode: bounds.id, toPort: 'paint' }]
  };
}

export function designPageToSubGraph(node: DesignPageNode): SpecGraph {
  const vBg: DesignVariableAtomNode = {
    id: `${node.id}_bg_var`,
    category: 'design',
    kind: 'design_variable_atom',
    name: 'CanvasBackground',
    x: 80,
    y: 80,
    collectionName: 'Page Canvas',
    tokenName: 'color/canvas/bg',
    varType: 'COLOR',
    lightValue: node.backgroundColor,
    darkValue: '#0b1120'
  };
  const gridVar: DesignVariableAtomNode = {
    id: `${node.id}_grid_var`,
    category: 'design',
    kind: 'design_variable_atom',
    name: 'GridUnit',
    x: 360,
    y: 80,
    collectionName: 'Page Canvas',
    tokenName: 'spacing/grid',
    varType: 'FLOAT',
    lightValue: String(node.gridSize),
    darkValue: String(node.gridSize)
  };
  return {
    title: `${node.pageName} Settings`,
    nodes: [vBg, gridVar],
    edges: []
  };
}

export function designArtboardViewToSubGraph(node: DesignArtboardViewNode): SpecGraph {
  const box: DesignVectorAtomNode = {
    id: `${node.id}_vp`,
    category: 'design',
    kind: 'design_vector_atom',
    name: `${node.name}_Viewport`,
    x: 120,
    y: 100,
    shapeKind: 'rectangle',
    designX: 0,
    designY: 0,
    width: node.widthPx,
    height: node.heightPx,
    cornerRadius: 12,
    fillColor: node.activeMode === 'Dark' ? '#0b1120' : '#f8fafc',
    opacity: 1
  };
  return { title: `${node.name} Artboard`, nodes: [box], edges: [] };
}

export function designSystemBoardToSubGraph(node: DesignSystemBoardNode): SpecGraph {
  const tok: DesignVariableAtomNode = {
    id: `${node.id}_tok`,
    category: 'design',
    kind: 'design_variable_atom',
    name: 'PrimaryAccent',
    x: 100,
    y: 100,
    collectionName: 'System Board',
    tokenName: 'color/accent',
    varType: 'COLOR',
    lightValue: '#2563eb',
    darkValue: '#60a5fa'
  };
  return { title: `${node.name} Spec`, nodes: [tok], edges: [] };
}

/* =========================================================================
 * 8. PALETTE DRAG & DROP CLASSIFIER & SMART AUTO-WIRING ENGINE FOR DESIGNER
 * ========================================================================= */

export type DesignPaletteRole =
  | 'design_layer'
  | 'design_modifier'
  | 'design_variable'
  | 'style_token'
  | 'ui_container'
  | 'ui_control'
  | 'template_part'
  | 'invalid';

export interface DesignPaletteDropCapability {
  valid: boolean;
  role: DesignPaletteRole;
  acceptChildren: boolean;
  category: string;
  reason?: string;
}

const DESIGN_LAYER_KIND_SET = new Set<string>([
  'design_frame',
  'design_text',
  'design_vector_atom',
  'design_component',
  'design_instance'
]);
const DESIGN_MODIFIER_KIND_SET = new Set<string>([
  'design_paint_atom',
  'design_effect_atom',
  'design_layout_atom'
]);
const DESIGN_VARIABLE_KIND_SET = new Set<string>(['design_variable_atom', 'resource']);
const DESIGN_META_PREVIEW_EXCLUDED = new Set<string>([
  'app_preview',
  'template_preview',
  'design_artboard_view',
  'design_system_board'
]);
const DESIGN_UI_CONTAINER_KINDS = new Set<string>([
  'container',
  'scroll',
  'card',
  'grid',
  'split_view',
  'navbar',
  'nav_rail',
  'command_bar',
  'dock_layout',
  'dock_pane',
  'tab_view',
  'tab_page',
  'modal',
  'ribbon',
  'ribbon_tab',
  'ribbon_group',
  'form_section'
]);

const nodeCategoryCache = new Map<string, string>();
function getCategoryForNodeKind(kind: NodeKind): string {
  const cached = nodeCategoryCache.get(kind);
  if (cached) return cached;
  try {
    const sample = createDefaultNode(kind, 1, 0, 0);
    nodeCategoryCache.set(kind, sample.category);
    return sample.category;
  } catch {
    return 'unknown';
  }
}

/**
 * Classifies whether ANY LeanUI NodeKind from the Node Palette is valid for dropping onto
 * the WYSIWYG Vector Design Canvas (Main Graph & ControlTemplate editing).
 * Automatically supports ALL visual Design nodes, ALL `category === 'view'` UI/Control/Domain View nodes,
 * Style/Resource design tokens, and ControlTemplate parts while rejecting non-UI logic/backend/proof nodes.
 */
export function classifyNodeForDesignCanvas(
  kind: NodeKind,
  isTemplateScope = false
): DesignPaletteDropCapability {
  if (DESIGN_LAYER_KIND_SET.has(kind)) {
    return {
      valid: true,
      role: 'design_layer',
      acceptChildren: kind === 'design_frame' || kind === 'design_component',
      category: 'design'
    };
  }
  if (DESIGN_MODIFIER_KIND_SET.has(kind)) {
    return { valid: true, role: 'design_modifier', acceptChildren: false, category: 'design' };
  }
  if (DESIGN_VARIABLE_KIND_SET.has(kind)) {
    return { valid: true, role: 'design_variable', acceptChildren: false, category: 'design' };
  }
  if (kind === 'style') {
    return { valid: true, role: 'style_token', acceptChildren: false, category: 'design' };
  }
  if (kind === 'tpl_root' || kind === 'tpl_part') {
    return isTemplateScope
      ? { valid: true, role: 'template_part', acceptChildren: kind === 'tpl_root', category: 'template' }
      : {
          valid: false,
          role: 'invalid',
          acceptChildren: false,
          category: 'template',
          reason: 'Template parts can only be dropped while editing a ControlTemplate'
        };
  }
  if (DESIGN_META_PREVIEW_EXCLUDED.has(kind)) {
    return {
      valid: false,
      role: 'invalid',
      acceptChildren: false,
      category: 'view',
      reason: 'Live preview workbenches belong on the ◈ Graph Canvas'
    };
  }

  const category = getCategoryForNodeKind(kind);
  if (category === 'view') {
    const isContainer = DESIGN_UI_CONTAINER_KINDS.has(kind);
    return {
      valid: true,
      role: isContainer ? 'ui_container' : 'ui_control',
      acceptChildren: isContainer,
      category: 'view'
    };
  }

  return {
    valid: false,
    role: 'invalid',
    acceptChildren: false,
    category,
    reason: `Non-UI node (${category}) — drop onto ◈ Graph Canvas instead`
  };
}

export function isNodeKindValidForDesignCanvas(kind: NodeKind, isTemplateScope = false): boolean {
  return classifyNodeForDesignCanvas(kind, isTemplateScope).valid;
}

export interface DropNodeOntoDesignCanvasOpts {
  kind: NodeKind;
  worldX: number;
  worldY: number;
  targetLayerNodeId?: string | null;
  snapGrid?: number;
  extraProps?: Partial<GraphNode>;
  isTemplateScope?: boolean;
}

export interface DropNodeOntoDesignCanvasResult {
  ok: boolean;
  node?: GraphNode;
  addedEdgeIds: string[];
  nestedIntoName?: string;
  appliedToName?: string;
  summary: string;
  reason?: string;
}

/**
 * Drops ANY UI-valid palette node onto the WYSIWYG Vector Design Canvas, placing it cleanly in BOTH
 * Design Artboard world coordinates AND Graph Canvas coordinates, and auto-wiring semantic parent/style/page edges.
 */
export function dropNodeOntoDesignCanvas(
  graph: SpecGraph,
  opts: DropNodeOntoDesignCanvasOpts
): DropNodeOntoDesignCanvasResult {
  const isTpl =
    opts.isTemplateScope ?? graph.nodes.some((n) => n.kind === 'tpl_root' || n.kind === 'tpl_part');
  const cap = classifyNodeForDesignCanvas(opts.kind, isTpl);
  if (!cap.valid) {
    return {
      ok: false,
      addedEdgeIds: [],
      summary: cap.reason || `'${opts.kind}' is not valid for the Design Canvas`,
      reason: cap.reason
    };
  }

  const snap = Math.max(1, opts.snapGrid ?? 8);
  const wx = Math.round(opts.worldX / snap) * snap;
  const wy = Math.round(opts.worldY / snap) * snap;

  const targetNode = opts.targetLayerNodeId
    ? graph.nodes.find((n) => n.id === opts.targetLayerNodeId) || null
    : null;

  // Choose tidy Graph Canvas coordinates near target parent (or clean open right slot)
  const count = graph.nodes.filter((n) => n.kind === opts.kind).length + 1;
  let graphX: number;
  let graphY: number;
  if (targetNode) {
    const siblingsNear = graph.nodes.filter(
      (n) => Math.abs(n.x - (targetNode.x + 270)) < 120
    ).length;
    graphX = Math.round(targetNode.x + 270);
    graphY = Math.round(targetNode.y + siblingsNear * 124);
  } else {
    const maxX = graph.nodes.reduce((m, n) => (n.kind === 'group' ? m : Math.max(m, n.x)), 80);
    graphX = Math.round(maxX + 270);
    graphY = Math.round(80 + ((count - 1) % 5) * 128);
  }

  const newNode = Object.assign(
    createDefaultNode(opts.kind, count, graphX, graphY),
    opts.extraProps || {}
  ) as GraphNode;

  // Apply exact Design Artboard world position (non-destructive designMeta for standard UI/View nodes)
  if (
    newNode.kind === 'design_frame' ||
    newNode.kind === 'design_text' ||
    newNode.kind === 'design_vector_atom' ||
    newNode.kind === 'design_component' ||
    newNode.kind === 'design_instance'
  ) {
    newNode.designX = wx;
    newNode.designY = wy;
  } else if (cap.role === 'ui_container' || cap.role === 'ui_control' || cap.role === 'template_part') {
    newNode.designMeta = { ...(newNode.designMeta || {}), x: wx, y: wy };
  }

  graph.nodes.push(newNode);
  const addedEdgeIds: string[] = [];
  const addEdge = (fromNode: string, fromPort: string, toNode: string, toPort: string) => {
    const id = uid('de');
    graph.edges.push({ id, fromNode, fromPort, toNode, toPort });
    addedEdgeIds.push(id);
  };

  let nestedIntoName: string | undefined;
  let appliedToName: string | undefined;
  const pageNode = graph.nodes.find((n) => n.kind === 'design_page');

  if (cap.role === 'design_layer') {
    if (targetNode && (targetNode.kind === 'design_frame' || targetNode.kind === 'design_component') && targetNode.id !== newNode.id) {
      addEdge(newNode.id, 'layer', targetNode.id, 'children');
      nestedIntoName = targetNode.name;
    } else if (pageNode && pageNode.id !== newNode.id) {
      addEdge(newNode.id, 'layer', pageNode.id, 'layers');
    }
  } else if (cap.role === 'design_modifier') {
    const portPair =
      newNode.kind === 'design_paint_atom'
        ? ['paint', 'paint']
        : newNode.kind === 'design_effect_atom'
          ? ['effect', 'effect']
          : ['layout', 'layout'];
    if (targetNode && DESIGN_LAYER_KIND_SET.has(targetNode.kind)) {
      addEdge(newNode.id, portPair[0], targetNode.id, portPair[1]);
      appliedToName = targetNode.name;
    }
  } else if (cap.role === 'design_variable') {
    if (newNode.kind === 'design_variable_atom' && pageNode) {
      addEdge(newNode.id, 'variable', pageNode.id, 'variables');
    }
  } else if (cap.role === 'style_token') {
    if (targetNode && targetNode.category === 'view') {
      addEdge(newNode.id, 'style', targetNode.id, 'style');
      appliedToName = targetNode.name;
    }
  } else if (cap.role === 'template_part') {
    const tplRoot =
      (targetNode && targetNode.kind === 'tpl_root' ? targetNode : null) ||
      graph.nodes.find((n) => n.kind === 'tpl_root') ||
      null;
    if (newNode.kind === 'tpl_part' && tplRoot && tplRoot.id !== newNode.id) {
      addEdge(tplRoot.id, 'parts', newNode.id, 'parent');
      nestedIntoName = tplRoot.name;
    }
  } else if (cap.role === 'ui_container' || cap.role === 'ui_control') {
    // Find nearest compatible UI container parent if dropped over a UI container or inside one of its children
    let parentContainer: GraphNode | null = null;
    if (targetNode && DESIGN_UI_CONTAINER_KINDS.has(targetNode.kind) && targetNode.id !== newNode.id) {
      parentContainer = targetNode;
    } else if (targetNode && targetNode.category === 'view') {
      const parentEdge = graph.edges.find(
        (e) => e.toNode === targetNode.id && (e.toPort === 'parent' || e.fromPort === 'children')
      );
      if (parentEdge) {
        const p = graph.nodes.find((n) => n.id === parentEdge.fromNode);
        if (p && DESIGN_UI_CONTAINER_KINDS.has(p.kind)) parentContainer = p;
      }
    }
    if (parentContainer) {
      addEdge(parentContainer.id, 'children', newNode.id, 'parent');
      nestedIntoName = parentContainer.name;
    }
  }

  const summary = nestedIntoName
    ? `Dropped ${newNode.name} (${newNode.kind}) inside "${nestedIntoName}"`
    : appliedToName
      ? `Applied ${newNode.name} (${newNode.kind}) → "${appliedToName}"`
      : `Dropped ${newNode.name} (${newNode.kind}) onto Design Canvas (${wx}, ${wy})`;

  return { ok: true, node: newNode, addedEdgeIds, nestedIntoName, appliedToName, summary };
}
