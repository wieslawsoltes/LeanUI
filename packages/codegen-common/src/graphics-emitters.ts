import {
  getNodesByKind,
  sanitizeIdent,
  subGraphToDrawingCommands,
  toPascalCase,
  type Camera3DNode,
  type Canvas2DNode,
  type DrawCmd2DNode,
  type DrawGroup2DNode,
  type DrawingContextNode,
  type Light3DNode,
  type Material3DNode,
  type Model3DNode,
  type Shape2DNode,
  type SpecGraph,
  type Transform3DNode,
  type Viewport3DNode
} from '@leanui/core';

export function hasGraphicsNodes(graph: SpecGraph): boolean {
  return graph.nodes.some(
    (n) =>
      n.kind === 'canvas_2d' ||
      n.kind === 'shape_2d' ||
      n.kind === 'drawing_context' ||
      n.kind === 'draw_cmd_2d' ||
      n.kind === 'draw_group_2d' ||
      n.kind === 'viewport_3d' ||
      n.kind === 'model_3d' ||
      n.kind === 'light_3d' ||
      n.kind === 'transform_3d' ||
      n.kind === 'camera_3d' ||
      n.kind === 'material_3d'
  );
}

function escStr(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

function collectAllDrawCommandsForExport(graph: SpecGraph): Array<{
  owner: string;
  op: string;
  xExpr?: string;
  yExpr?: string;
  wExpr?: string;
  hExpr?: string;
  rExpr?: string;
  x2Expr?: string;
  y2Expr?: string;
  cx1Expr?: string;
  cy1Expr?: string;
  cx2Expr?: string;
  cy2Expr?: string;
  angleExpr?: string;
  startAngleExpr?: string;
  endAngleExpr?: string;
  sidesExpr?: string;
  color?: string;
  color2?: string;
  strokeColor?: string;
  lineWidth?: number;
  alpha?: number;
  lineDash?: string;
  compositeOp?: string;
  text?: string;
  font?: string;
  path?: string;
  repeatCountExpr?: string;
  stepXExpr?: string;
  stepYExpr?: string;
  stepAngleExpr?: string;
  stepScaleExpr?: string;
}> {
  const out: Array<Record<string, unknown>> = [];
  for (const dc of getNodesByKind(graph.nodes, 'drawing_context')) {
    for (const c of dc.commands || []) {
      out.push({ owner: dc.name, ...c });
    }
    if (dc.subGraph?.nodes.length) {
      for (const c of subGraphToDrawingCommands(dc.subGraph)) {
        out.push({ owner: `${dc.name}.subGraph`, ...c });
      }
    }
  }
  for (const cmd of getNodesByKind(graph.nodes, 'draw_cmd_2d')) {
    out.push({
      owner: cmd.name,
      op: cmd.op,
      xExpr: cmd.xExpr,
      yExpr: cmd.yExpr,
      wExpr: cmd.wExpr,
      hExpr: cmd.hExpr,
      rExpr: cmd.rExpr,
      x2Expr: cmd.x2Expr,
      y2Expr: cmd.y2Expr,
      cx1Expr: cmd.cx1Expr,
      cy1Expr: cmd.cy1Expr,
      cx2Expr: cmd.cx2Expr,
      cy2Expr: cmd.cy2Expr,
      angleExpr: cmd.angleExpr,
      startAngleExpr: cmd.startAngleExpr,
      endAngleExpr: cmd.endAngleExpr,
      sidesExpr: cmd.sidesExpr,
      color: cmd.color,
      color2: cmd.color2,
      strokeColor: cmd.strokeColor,
      lineWidth: cmd.lineWidth,
      alpha: cmd.alpha,
      lineDash: cmd.lineDash,
      compositeOp: cmd.compositeOp,
      text: cmd.text,
      font: cmd.font,
      path: cmd.path,
      repeatCountExpr: cmd.repeatCountExpr,
      stepXExpr: cmd.stepXExpr,
      stepYExpr: cmd.stepYExpr,
      stepAngleExpr: cmd.stepAngleExpr,
      stepScaleExpr: cmd.stepScaleExpr
    });
  }
  for (const grp of getNodesByKind(graph.nodes, 'draw_group_2d')) {
    if (grp.subGraph?.nodes.length) {
      for (const c of subGraphToDrawingCommands(grp.subGraph)) {
        out.push({ owner: `${grp.name}.subGraph`, ...c });
      }
    }
  }
  return out as ReturnType<typeof collectAllDrawCommandsForExport>;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL SPECIFICATION EMITTER (2D Canvas, DrawCmd Nodes, Sub-Programs & 3D WebGL)
 * ========================================================================= */
export function emitLeanGraphics(graph: SpecGraph): string[] {
  if (!hasGraphicsNodes(graph)) return [];
  const canvases = getNodesByKind(graph.nodes, 'canvas_2d');
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const drawCmds = getNodesByKind(graph.nodes, 'draw_cmd_2d');
  const drawGroups = getNodesByKind(graph.nodes, 'draw_group_2d');
  const viewports = getNodesByKind(graph.nodes, 'viewport_3d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');
  const transforms3d = getNodesByKind(graph.nodes, 'transform_3d');
  const cameras3d = getNodesByKind(graph.nodes, 'camera_3d');
  const materials3d = getNodesByKind(graph.nodes, 'material_3d');

  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    2D Canvas, Node-Graph DrawingContext Sub-Programs & 3D WebGL Scene Spec',
    '    ========================================================================= -/',
    'structure Shape2DSpec where',
    '  name : String',
    '  shapeKind : String',
    '  fillHex : String',
    '  strokeHex : String',
    '  strokeWidth : Nat',
    '  deriving Repr, BEq',
    '',
    'structure DrawCmd2DSpec where',
    '  name : String',
    '  op : String',
    '  color : String',
    '  hasRepeat : Bool',
    '  deriving Repr, BEq',
    '',
    'structure DrawGroup2DSpec where',
    '  name : String',
    '  subGraphNodeCount : Nat',
    '  hasRepeat : Bool',
    '  deriving Repr, BEq',
    '',
    'structure DrawingContextSpec where',
    '  name : String',
    '  commandCount : Nat',
    '  subProgramNodes : Nat',
    '  hasScript : Bool',
    '  deriving Repr, BEq',
    '',
    'structure Canvas2DSpec where',
    '  name : String',
    '  widthPx : Nat',
    '  heightPx : Nat',
    '  bgHex : String',
    '  interactiveDraw : Bool',
    '  deriving Repr, BEq',
    '',
    'structure Model3DSpec where',
    '  name : String',
    '  primitive : String',
    '  segments : Nat',
    '  colorHex : String',
    '  deriving Repr, BEq',
    '',
    'structure Transform3DSpec where',
    '  name : String',
    '  subProgramNodes : Nat',
    '  hasInstancing : Bool',
    '  deriving Repr, BEq',
    '',
    'structure Camera3DSpec where',
    '  name : String',
    '  cameraMode : String',
    '  nearX100 : Nat',
    '  farX100 : Nat',
    '  deriving Repr, BEq',
    '',
    'structure Material3DSpec where',
    '  name : String',
    '  pattern : String',
    '  colorHex : String',
    '  metallicPct : Nat',
    '  roughnessPct : Nat',
    '  deriving Repr, BEq',
    '',
    'structure Light3DSpec where',
    '  name : String',
    '  lightKind : String',
    '  colorHex : String',
    '  deriving Repr, BEq',
    '',
    'structure Viewport3DSpec where',
    '  name : String',
    '  widthPx : Nat',
    '  heightPx : Nat',
    '  fovDeg : Nat',
    '  shading : String',
    '  enableOrbit : Bool',
    '  deriving Repr, BEq',
    ''
  ];

  shapes.forEach((sh: Shape2DNode) => {
    const id = sanitizeIdent(sh.name, 'shape2d');
    lines.push(
      `def shape_${id} : Shape2DSpec := { name := ${escStr(sh.name)}, shapeKind := ${escStr(sh.shapeKind)}, fillHex := ${escStr(sh.fillHex)}, strokeHex := ${escStr(sh.strokeHex)}, strokeWidth := ${Math.max(0, Math.round(sh.strokeWidth || 0))} }`
    );
  });

  drawCmds.forEach((cmd: DrawCmd2DNode) => {
    const id = sanitizeIdent(cmd.name, 'drawCmd');
    lines.push(
      `def drawCmd_${id} : DrawCmd2DSpec := { name := ${escStr(cmd.name)}, op := ${escStr(cmd.op)}, color := ${escStr(cmd.color || cmd.strokeColor || '#38bdf8')}, hasRepeat := ${Boolean(cmd.repeatCountExpr?.trim())} }`
    );
  });

  drawGroups.forEach((grp: DrawGroup2DNode) => {
    const id = sanitizeIdent(grp.name, 'drawGrp');
    lines.push(
      `def drawGroup_${id} : DrawGroup2DSpec := { name := ${escStr(grp.name)}, subGraphNodeCount := ${grp.subGraph?.nodes.length ?? 0}, hasRepeat := ${Boolean(grp.repeatCountExpr?.trim())} }`
    );
  });

  contexts.forEach((dc: DrawingContextNode) => {
    const id = sanitizeIdent(dc.name, 'drawCtx');
    lines.push(
      `def drawCtx_${id} : DrawingContextSpec := { name := ${escStr(dc.name)}, commandCount := ${(dc.commands || []).length}, subProgramNodes := ${dc.subGraph?.nodes.length ?? 0}, hasScript := ${Boolean(dc.script?.trim())} }`
    );
  });

  canvases.forEach((cv: Canvas2DNode) => {
    const id = sanitizeIdent(cv.name, 'canvas2d');
    lines.push(
      `def canvas_${id} : Canvas2DSpec := { name := ${escStr(cv.name)}, widthPx := ${Math.max(32, Math.round(cv.widthPx || 460))}, heightPx := ${Math.max(32, Math.round(cv.heightPx || 260))}, bgHex := ${escStr(cv.bgHex)}, interactiveDraw := ${Boolean(cv.interactiveDraw)} }`
    );
  });

  models.forEach((m: Model3DNode) => {
    const id = sanitizeIdent(m.name, 'model3d');
    lines.push(
      `def model3d_${id} : Model3DSpec := { name := ${escStr(m.name)}, primitive := ${escStr(m.primitive)}, segments := ${Math.max(3, Math.round(m.segments || 24))}, colorHex := ${escStr(m.material?.colorHex || '#38bdf8')} }`
    );
  });

  transforms3d.forEach((tr: Transform3DNode) => {
    const id = sanitizeIdent(tr.name, 'xform3d');
    lines.push(
      `def transform3d_${id} : Transform3DSpec := { name := ${escStr(tr.name)}, subProgramNodes := ${tr.subGraph?.nodes.length ?? 0}, hasInstancing := ${Boolean(tr.repeatCountExpr?.trim())} }`
    );
  });

  cameras3d.forEach((cam: Camera3DNode) => {
    const id = sanitizeIdent(cam.name, 'cam3d');
    const nearX100 = Math.max(1, Math.round((cam.near ?? 0.1) * 100));
    const farX100 = Math.max(nearX100 + 100, Math.round((cam.far ?? 100) * 100));
    lines.push(
      `def camera3d_${id} : Camera3DSpec := { name := ${escStr(cam.name)}, cameraMode := ${escStr(cam.cameraMode)}, nearX100 := ${nearX100}, farX100 := ${farX100} }`
    );
  });

  materials3d.forEach((mat: Material3DNode) => {
    const id = sanitizeIdent(mat.name, 'mat3d');
    lines.push(
      `def material3d_${id} : Material3DSpec := { name := ${escStr(mat.name)}, pattern := ${escStr(mat.pattern || 'solid')}, colorHex := ${escStr(mat.colorHex)}, metallicPct := ${Math.max(0, Math.min(100, Math.round((mat.metallic ?? 0.35) * 100)))}, roughnessPct := ${Math.max(0, Math.min(100, Math.round((mat.roughness ?? 0.3) * 100)))} }`
    );
  });

  lights.forEach((l: Light3DNode) => {
    const id = sanitizeIdent(l.name, 'light3d');
    lines.push(
      `def light3d_${id} : Light3DSpec := { name := ${escStr(l.name)}, lightKind := ${escStr(l.lightKind)}, colorHex := ${escStr(l.colorHex)} }`
    );
  });

  viewports.forEach((vp: Viewport3DNode) => {
    const id = sanitizeIdent(vp.name, 'viewport3d');
    lines.push(
      `def viewport3d_${id} : Viewport3DSpec := { name := ${escStr(vp.name)}, widthPx := ${Math.max(64, Math.round(vp.widthPx || 460))}, heightPx := ${Math.max(64, Math.round(vp.heightPx || 280))}, fovDeg := ${Math.max(10, Math.min(150, Math.round(vp.fovDeg || 45)))}, shading := ${escStr(vp.shading)}, enableOrbit := ${Boolean(vp.enableOrbit)} }`
    );
  });

  if (canvases.length > 0 || viewports.length > 0 || cameras3d.length > 0 || materials3d.length > 0) {
    lines.push('');
    canvases.forEach((cv) => {
      const id = sanitizeIdent(cv.name, 'canvas2d');
      lines.push(
        `theorem canvas_${id}_bounds : canvas_${id}.widthPx >= 32 ∧ canvas_${id}.heightPx >= 32 := by decide`
      );
    });
    viewports.forEach((vp) => {
      const id = sanitizeIdent(vp.name, 'viewport3d');
      lines.push(
        `theorem viewport3d_${id}_fov_safe : viewport3d_${id}.fovDeg >= 10 ∧ viewport3d_${id}.fovDeg <= 150 := by decide`
      );
    });
    cameras3d.forEach((cam) => {
      const id = sanitizeIdent(cam.name, 'cam3d');
      lines.push(
        `theorem camera3d_${id}_frustum_valid : camera3d_${id}.nearX100 > 0 ∧ camera3d_${id}.nearX100 < camera3d_${id}.farX100 := by decide`
      );
    });
    materials3d.forEach((mat) => {
      const id = sanitizeIdent(mat.name, 'mat3d');
      lines.push(
        `theorem material3d_${id}_pbr_range : material3d_${id}.metallicPct <= 100 ∧ material3d_${id}.roughnessPct <= 100 := by decide`
      );
    });
  }

  return lines;
}

/* =========================================================================
 * 2. REACT / TYPESCRIPT GRAPHICS RUNTIME EMITTER
 * ========================================================================= */
export function emitTsGraphicsRuntime(graph: SpecGraph): string {
  if (!hasGraphicsNodes(graph)) return '';
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const drawCmds = collectAllDrawCommandsForExport(graph);
  const drawGroups = getNodesByKind(graph.nodes, 'draw_group_2d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');
  const transforms3d = getNodesByKind(graph.nodes, 'transform_3d');
  const cameras3d = getNodesByKind(graph.nodes, 'camera_3d');
  const materials3d = getNodesByKind(graph.nodes, 'material_3d');

  return `
/* === 2D Canvas, Node-Graph DrawingContext Sub-Programs & 3D WebGL Graphics Components === */
export const GRAPHICS_SHAPES_2D = ${JSON.stringify(shapes.map((s) => ({ id: s.id, name: s.name, shapeKind: s.shapeKind, xExpr: s.xExpr, yExpr: s.yExpr, widthExpr: s.widthExpr, heightExpr: s.heightExpr, radiusExpr: s.radiusExpr, rotationExpr: s.rotationExpr, fillHex: s.fillHex, strokeHex: s.strokeHex, strokeWidth: s.strokeWidth, opacity: s.opacity, textContent: s.textContent || '', sides: s.sides || 6, sidesExpr: s.sidesExpr || String(s.sides || 6) })), null, 2)} as const;
export const GRAPHICS_DRAWING_CONTEXTS = ${JSON.stringify(contexts.map((c) => ({ id: c.id, name: c.name, commands: c.commands || [], script: c.script || '', subGraphNodeCount: c.subGraph?.nodes.length ?? 0 })), null, 2)} as const;
export const GRAPHICS_DRAW_COMMANDS_2D = ${JSON.stringify(drawCmds, null, 2)} as const;
export const GRAPHICS_DRAW_GROUPS_2D = ${JSON.stringify(drawGroups.map((g) => ({ id: g.id, name: g.name, translateXExpr: g.translateXExpr, translateYExpr: g.translateYExpr, rotateExpr: g.rotateExpr, repeatCountExpr: g.repeatCountExpr, subGraphNodeCount: g.subGraph?.nodes.length ?? 0 })), null, 2)} as const;
export const GRAPHICS_MODELS_3D = ${JSON.stringify(models.map((m) => ({ id: m.id, name: m.name, primitive: m.primitive, posXExpr: m.posXExpr, posYExpr: m.posYExpr, posZExpr: m.posZExpr, rotXExpr: m.rotXExpr, rotYExpr: m.rotYExpr, rotZExpr: m.rotZExpr, scaleExpr: m.scaleExpr, segments: m.segments, objSource: m.objSource || '', material: m.material })), null, 2)} as const;
export const GRAPHICS_TRANSFORMS_3D = ${JSON.stringify(transforms3d.map((t) => ({ id: t.id, name: t.name, posXExpr: t.posXExpr, posYExpr: t.posYExpr, posZExpr: t.posZExpr, rotYExpr: t.rotYExpr, repeatCountExpr: t.repeatCountExpr, subGraphNodeCount: t.subGraph?.nodes.length ?? 0 })), null, 2)} as const;
export const GRAPHICS_CAMERAS_3D = ${JSON.stringify(cameras3d.map((c) => ({ id: c.id, name: c.name, cameraMode: c.cameraMode, fovExpr: c.fovExpr, eyeXExpr: c.eyeXExpr, eyeYExpr: c.eyeYExpr, eyeZExpr: c.eyeZExpr })), null, 2)} as const;
export const GRAPHICS_MATERIALS_3D = ${JSON.stringify(materials3d.map((m) => ({ id: m.id, name: m.name, colorHex: m.colorHex, secondaryColorHex: m.secondaryColorHex || '#1e293b', metallic: m.metallic, roughness: m.roughness, pattern: m.pattern, patternScale: m.patternScale })), null, 2)} as const;
export const GRAPHICS_LIGHTS_3D = ${JSON.stringify(lights.map((l) => ({ id: l.id, name: l.name, lightKind: l.lightKind, colorHex: l.colorHex, intensity: l.intensity, posX: l.posX, posY: l.posY, posZ: l.posZ })), null, 2)} as const;

function evalGfxNum(raw: string | number | undefined, env: Record<string, unknown>, fb: number): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fb;
  const t = String(raw ?? '').trim();
  if (!t) return fb;
  if (/^-?\\d+(\\.\\d+)?$/.test(t)) return Number(t);
  try {
    const mathHelpers: Record<string, unknown> = {
      sin: (d: number) => Math.sin((d * Math.PI) / 180),
      cos: (d: number) => Math.cos((d * Math.PI) / 180),
      tan: (d: number) => Math.tan((d * Math.PI) / 180),
      sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, pow: Math.pow,
      clamp: (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)),
      PI: Math.PI, TAU: Math.PI * 2
    };
    const merged = { ...mathHelpers, ...env };
    const keys = Object.keys(merged);
    const vals = keys.map((k) => merged[k]);
    const out = Number(new Function(...keys, \`return (\${t});\`)(...vals));
    return Number.isFinite(out) ? out : fb;
  } catch { return fb; }
}

export function LeanCanvas2DView(props: { widthPx: number; heightPx: number; bgHex: string; showGrid: boolean; interactiveDraw: boolean; brushColor: string; ariaLabel?: string; env: Record<string, unknown> }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const strokesRef = React.useRef<Array<Array<{ x: number; y: number }>>>([]);
  const drawingRef = React.useRef(false);

  const drawScene = React.useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = props.bgHex || '#0f172a';
    ctx.fillRect(0, 0, props.widthPx, props.heightPx);
    if (props.showGrid) {
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      for (let x = 24; x < props.widthPx; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, props.heightPx); ctx.stroke(); }
      for (let y = 24; y < props.heightPx; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(props.widthPx, y); ctx.stroke(); }
    }
    for (const cmd of GRAPHICS_DRAW_COMMANDS_2D as ReadonlyArray<Record<string, unknown>>) {
      const count = cmd.repeatCountExpr ? Math.max(0, Math.min(128, Math.round(evalGfxNum(cmd.repeatCountExpr as string, props.env, 1)))) : 1;
      for (let i = 0; i < count; i++) {
        const iterEnv = { ...props.env, i, n: count };
        ctx.save();
        if (typeof cmd.alpha === 'number') ctx.globalAlpha = cmd.alpha;
        const x = evalGfxNum(cmd.xExpr as string, iterEnv, 20);
        const y = evalGfxNum(cmd.yExpr as string, iterEnv, 20);
        const w = evalGfxNum(cmd.wExpr as string, iterEnv, 100);
        const h = evalGfxNum(cmd.hExpr as string, iterEnv, 60);
        const r = Math.max(1, evalGfxNum(cmd.rExpr as string, iterEnv, 30));
        if (cmd.op === 'setGradient') { const g = ctx.createLinearGradient(x, y, evalGfxNum(cmd.x2Expr as string, iterEnv, props.widthPx), evalGfxNum(cmd.y2Expr as string, iterEnv, props.heightPx)); g.addColorStop(0, String(cmd.color || '#0f172a')); g.addColorStop(1, String(cmd.color2 || '#1e1b4b')); ctx.fillStyle = g; ctx.fillRect(0, 0, props.widthPx, props.heightPx); }
        else if (cmd.op === 'setRadialGradient') { const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, String(cmd.color || '#38bdf8')); g.addColorStop(1, String(cmd.color2 || '#0f172a')); ctx.fillStyle = g; ctx.fillRect(0, 0, props.widthPx, props.heightPx); }
        else if (cmd.op === 'fillRect') { ctx.fillStyle = String(cmd.color || '#3b82f6'); ctx.fillRect(x, y, w, h); }
        else if (cmd.op === 'strokeRect') { ctx.strokeStyle = String(cmd.strokeColor || '#38bdf8'); ctx.lineWidth = Number(cmd.lineWidth || 2); ctx.strokeRect(x, y, w, h); }
        else if (cmd.op === 'roundRect') { ctx.beginPath(); ctx.roundRect?.(x, y, w, h, r); ctx.fillStyle = String(cmd.color || '#3b82f6'); ctx.fill(); }
        else if (cmd.op === 'drawCircle') { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = String(cmd.color || '#10b981'); ctx.fill(); }
        else if (cmd.op === 'drawArc') { ctx.beginPath(); ctx.arc(x, y, r, (evalGfxNum(cmd.startAngleExpr as string, iterEnv, 0) * Math.PI) / 180, (evalGfxNum(cmd.endAngleExpr as string, iterEnv, 270) * Math.PI) / 180); ctx.strokeStyle = String(cmd.strokeColor || '#f59e0b'); ctx.lineWidth = Number(cmd.lineWidth || 2.5); ctx.stroke(); }
        else if (cmd.op === 'drawPolygon') { const sides = Math.max(3, Math.round(evalGfxNum(cmd.sidesExpr as string, iterEnv, 6))); ctx.beginPath(); for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2 - Math.PI / 2; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.closePath(); ctx.fillStyle = String(cmd.color || '#8b5cf6'); ctx.fill(); }
        else if (cmd.op === 'drawLine') { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(evalGfxNum(cmd.x2Expr as string, iterEnv, 160), evalGfxNum(cmd.y2Expr as string, iterEnv, 80)); ctx.strokeStyle = String(cmd.strokeColor || '#f59e0b'); ctx.lineWidth = Number(cmd.lineWidth || 2); ctx.stroke(); }
        else if (cmd.op === 'drawBezier') { ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(evalGfxNum(cmd.cx1Expr as string, iterEnv, 80), evalGfxNum(cmd.cy1Expr as string, iterEnv, 20), evalGfxNum(cmd.cx2Expr as string, iterEnv, 160), evalGfxNum(cmd.cy2Expr as string, iterEnv, 140), evalGfxNum(cmd.x2Expr as string, iterEnv, 240), evalGfxNum(cmd.y2Expr as string, iterEnv, 80)); ctx.strokeStyle = String(cmd.strokeColor || '#38bdf8'); ctx.lineWidth = Number(cmd.lineWidth || 2.5); ctx.stroke(); }
        else if (cmd.op === 'drawText') { ctx.fillStyle = String(cmd.color || '#f8fafc'); ctx.font = String(cmd.font || '600 13px sans-serif'); ctx.fillText(String(cmd.text || '').replace(/\\{(\\w+)\\}/g, (_, k) => String(iterEnv[k] ?? '')), x, y); }
        ctx.restore();
      }
    }
    for (const sh of GRAPHICS_SHAPES_2D) {
      ctx.save();
      const x = evalGfxNum(sh.xExpr, props.env, 80);
      const y = evalGfxNum(sh.yExpr, props.env, 80);
      const r = evalGfxNum(sh.radiusExpr, props.env, 40);
      const rot = evalGfxNum(sh.rotationExpr, props.env, 0);
      ctx.fillStyle = sh.fillHex;
      ctx.strokeStyle = sh.strokeHex;
      ctx.lineWidth = sh.strokeWidth;
      ctx.translate(x, y);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.beginPath();
      if (sh.shapeKind === 'circle') { ctx.arc(0, 0, r, 0, Math.PI * 2); }
      else if (sh.shapeKind === 'star' || sh.shapeKind === 'polygon') {
        const sides = Math.max(3, Math.round(evalGfxNum(sh.sidesExpr, props.env, sh.sides)));
        const pts = sh.shapeKind === 'star' ? sides * 2 : sides;
        for (let i = 0; i < pts; i++) {
          const rad = sh.shapeKind === 'star' && i % 2 === 1 ? r * 0.46 : r;
          const a = (i / pts) * Math.PI * 2 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
      } else {
        ctx.rect(-evalGfxNum(sh.widthExpr, props.env, 120) / 2, -evalGfxNum(sh.heightExpr, props.env, 70) / 2, evalGfxNum(sh.widthExpr, props.env, 120), evalGfxNum(sh.heightExpr, props.env, 70));
      }
      ctx.fill();
      if (sh.strokeWidth > 0) ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = props.brushColor || '#38bdf8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const s of strokesRef.current) {
      if (s.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
      ctx.stroke();
    }
  }, [props]);

  React.useEffect(() => { drawScene(); }, [drawScene]);

  return (
    <div style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 280px', padding: 8, borderRadius: 10, border: '1px solid #334155', background: '#0f172a' }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={props.ariaLabel || '2D Drawing Canvas'}
        width={props.widthPx}
        height={props.heightPx}
        style={{ width: '100%', maxWidth: props.widthPx, borderRadius: 6, cursor: props.interactiveDraw ? 'crosshair' : 'default' }}
        onPointerDown={(e) => {
          if (!props.interactiveDraw) return;
          drawingRef.current = true;
          const r = e.currentTarget.getBoundingClientRect();
          strokesRef.current.push([{ x: ((e.clientX - r.left) / r.width) * props.widthPx, y: ((e.clientY - r.top) / r.height) * props.heightPx }]);
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current) return;
          const r = e.currentTarget.getBoundingClientRect();
          strokesRef.current[strokesRef.current.length - 1]?.push({ x: ((e.clientX - r.left) / r.width) * props.widthPx, y: ((e.clientY - r.top) / r.height) * props.heightPx });
          drawScene();
        }}
        onPointerUp={() => { drawingRef.current = false; }}
      />
    </div>
  );
}

export function LeanViewport3DView(props: { widthPx: number; heightPx: number; bgHex: string; fovDeg: number; enableOrbit: boolean; ariaLabel?: string; env: Record<string, unknown> }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [yaw, setYaw] = React.useState(32);
  React.useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const gl = cv.getContext('webgl2') || cv.getContext('webgl');
    if (gl) {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0.04, 0.07, 0.13, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
  }, [yaw, props.env]);

  return (
    <div style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 300px', padding: 8, borderRadius: 10, border: '1px solid #334155', background: props.bgHex || '#0b1120' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#38bdf8', marginBottom: 4 }}>
        <span>WebGL 3D Viewport • {GRAPHICS_MODELS_3D.length} models • {GRAPHICS_TRANSFORMS_3D.length} xforms • {GRAPHICS_MATERIALS_3D.length} mats • {GRAPHICS_LIGHTS_3D.length} lights</span>
        <button type="button" onClick={() => setYaw((y) => (y + 20) % 360)} style={{ fontSize: 11 }}>Orbit +20°</button>
      </div>
      <canvas ref={canvasRef} role="img" aria-label={props.ariaLabel || 'WebGL 3D Viewport'} width={props.widthPx} height={props.heightPx} style={{ width: '100%', maxWidth: props.widthPx, borderRadius: 6 }} />
    </div>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE BROWSER HTML / JS RUNTIME EMITTER (2D Canvas & WebGL 3D)
 * ========================================================================= */
export function emitJsGraphicsRuntime(graph: SpecGraph): string {
  if (!hasGraphicsNodes(graph)) return '';
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const drawCmds = collectAllDrawCommandsForExport(graph);
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const transforms3d = getNodesByKind(graph.nodes, 'transform_3d');
  const cameras3d = getNodesByKind(graph.nodes, 'camera_3d');
  const materials3d = getNodesByKind(graph.nodes, 'material_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');

  return `
    /* === 2D Canvas, Node-Graph DrawingContext Sub-Programs & WebGL 3D Browser Graphics Runtime === */
    const __GFX_SHAPES__ = ${JSON.stringify(shapes.map((s) => ({ name: s.name, shapeKind: s.shapeKind, xExpr: s.xExpr, yExpr: s.yExpr, widthExpr: s.widthExpr, heightExpr: s.heightExpr, radiusExpr: s.radiusExpr, rotationExpr: s.rotationExpr, fillHex: s.fillHex, strokeHex: s.strokeHex, strokeWidth: s.strokeWidth, sides: s.sides || 6, sidesExpr: s.sidesExpr || String(s.sides || 6), textContent: s.textContent || '' })))};
    const __GFX_DRAW_CMDS__ = ${JSON.stringify(drawCmds)};
    const __GFX_MODELS_3D__ = ${JSON.stringify(models.map((m) => ({ name: m.name, primitive: m.primitive, posXExpr: m.posXExpr, posYExpr: m.posYExpr, posZExpr: m.posZExpr, rotXExpr: m.rotXExpr, rotYExpr: m.rotYExpr, scaleExpr: m.scaleExpr, segments: m.segments, colorHex: m.material?.colorHex || '#38bdf8' })))};
    const __GFX_TRANSFORMS_3D__ = ${JSON.stringify(transforms3d.map((t) => ({ name: t.name, posXExpr: t.posXExpr, posYExpr: t.posYExpr, posZExpr: t.posZExpr, rotYExpr: t.rotYExpr, repeatCountExpr: t.repeatCountExpr })))};
    const __GFX_CAMERAS_3D__ = ${JSON.stringify(cameras3d.map((c) => ({ name: c.name, cameraMode: c.cameraMode, fovExpr: c.fovExpr })))};
    const __GFX_MATERIALS_3D__ = ${JSON.stringify(materials3d.map((m) => ({ name: m.name, colorHex: m.colorHex, pattern: m.pattern, metallic: m.metallic, roughness: m.roughness })))};
    const __GFX_LIGHTS_3D__ = ${JSON.stringify(lights.map((l) => ({ name: l.name, lightKind: l.lightKind, colorHex: l.colorHex, intensity: l.intensity, posX: l.posX, posY: l.posY, posZ: l.posZ })))};

    function __evalGfxNum(expr, env, fb) {
      if (typeof expr === 'number') return expr;
      const t = String(expr || '').trim();
      if (!t) return fb;
      if (/^-?\\d+(\\.\\d+)?$/.test(t)) return Number(t);
      try {
        const helpers = { sin: (d) => Math.sin(d * Math.PI / 180), cos: (d) => Math.cos(d * Math.PI / 180), tan: (d) => Math.tan(d * Math.PI / 180), sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, pow: Math.pow, clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), PI: Math.PI, TAU: Math.PI * 2 };
        const merged = Object.assign({}, helpers, env);
        const ks = Object.keys(merged);
        const res = Number(new Function(...ks, 'return (' + t + ');')(...ks.map(k => merged[k])));
        return Number.isFinite(res) ? res : fb;
      } catch { return fb; }
    }

    function __renderAllGraphics(env) {
      document.querySelectorAll('canvas[data-lean-canvas2d]').forEach((cv) => {
        const ctx = cv.getContext('2d');
        if (!ctx) return;
        const w = cv.width, h = cv.height;
        ctx.fillStyle = cv.dataset.bg || '#0f172a';
        ctx.fillRect(0, 0, w, h);
        __GFX_DRAW_CMDS__.forEach((cmd) => {
          const cnt = cmd.repeatCountExpr ? Math.max(0, Math.min(128, Math.round(__evalGfxNum(cmd.repeatCountExpr, env, 1)))) : 1;
          for (let i = 0; i < cnt; i++) {
            const ie = Object.assign({}, env, { i, n: cnt });
            ctx.save();
            if (typeof cmd.alpha === 'number') ctx.globalAlpha = cmd.alpha;
            const x = __evalGfxNum(cmd.xExpr, ie, 20), y = __evalGfxNum(cmd.yExpr, ie, 20), r = Math.max(1, __evalGfxNum(cmd.rExpr, ie, 30));
            if (cmd.op === 'setGradient') { const g = ctx.createLinearGradient(x, y, __evalGfxNum(cmd.x2Expr, ie, w), __evalGfxNum(cmd.y2Expr, ie, h)); g.addColorStop(0, cmd.color || '#0f172a'); g.addColorStop(1, cmd.color2 || '#1e1b4b'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
            else if (cmd.op === 'setRadialGradient') { const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, cmd.color || '#38bdf8'); g.addColorStop(1, cmd.color2 || '#0f172a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
            else if (cmd.op === 'fillRect') { ctx.fillStyle = cmd.color || '#3b82f6'; ctx.fillRect(x, y, __evalGfxNum(cmd.wExpr, ie, 100), __evalGfxNum(cmd.hExpr, ie, 60)); }
            else if (cmd.op === 'roundRect') { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, __evalGfxNum(cmd.wExpr, ie, 100), __evalGfxNum(cmd.hExpr, ie, 60), r); else ctx.rect(x, y, __evalGfxNum(cmd.wExpr, ie, 100), __evalGfxNum(cmd.hExpr, ie, 60)); ctx.fillStyle = cmd.color || '#3b82f6'; ctx.fill(); }
            else if (cmd.op === 'drawCircle') { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = cmd.color || '#10b981'; ctx.fill(); }
            else if (cmd.op === 'drawArc') { ctx.beginPath(); ctx.arc(x, y, r, __evalGfxNum(cmd.startAngleExpr, ie, 0) * Math.PI / 180, __evalGfxNum(cmd.endAngleExpr, ie, 270) * Math.PI / 180); ctx.strokeStyle = cmd.strokeColor || '#f59e0b'; ctx.lineWidth = cmd.lineWidth || 2.5; ctx.stroke(); }
            else if (cmd.op === 'drawPolygon') { const sides = Math.max(3, Math.round(__evalGfxNum(cmd.sidesExpr, ie, 6))); ctx.beginPath(); for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2 - Math.PI / 2; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.closePath(); ctx.fillStyle = cmd.color || '#8b5cf6'; ctx.fill(); }
            else if (cmd.op === 'drawLine') { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(__evalGfxNum(cmd.x2Expr, ie, 160), __evalGfxNum(cmd.y2Expr, ie, 80)); ctx.strokeStyle = cmd.strokeColor || '#f59e0b'; ctx.lineWidth = cmd.lineWidth || 2; ctx.stroke(); }
            else if (cmd.op === 'drawBezier') { ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(__evalGfxNum(cmd.cx1Expr, ie, 80), __evalGfxNum(cmd.cy1Expr, ie, 20), __evalGfxNum(cmd.cx2Expr, ie, 160), __evalGfxNum(cmd.cy2Expr, ie, 140), __evalGfxNum(cmd.x2Expr, ie, 240), __evalGfxNum(cmd.y2Expr, ie, 80)); ctx.strokeStyle = cmd.strokeColor || '#38bdf8'; ctx.lineWidth = cmd.lineWidth || 2.5; ctx.stroke(); }
            else if (cmd.op === 'drawText') { ctx.fillStyle = cmd.color || '#f8fafc'; ctx.font = cmd.font || '600 13px sans-serif'; ctx.fillText(String(cmd.text || '').replace(/\\{(\\w+)\\}/g, (_, k) => String(ie[k] ?? '')), x, y); }
            ctx.restore();
          }
        });
        __GFX_SHAPES__.forEach((sh) => {
          ctx.save();
          const x = __evalGfxNum(sh.xExpr, env, 80), y = __evalGfxNum(sh.yExpr, env, 80), r = __evalGfxNum(sh.radiusExpr, env, 40), rot = __evalGfxNum(sh.rotationExpr, env, 0);
          ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180);
          ctx.fillStyle = sh.fillHex || '#38bdf8'; ctx.strokeStyle = sh.strokeHex || '#bae6fd'; ctx.lineWidth = sh.strokeWidth || 2;
          ctx.beginPath();
          if (sh.shapeKind === 'circle') ctx.arc(0, 0, r, 0, Math.PI * 2);
          else ctx.rect(-r, -r * 0.6, r * 2, r * 1.2);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        });
      });
      document.querySelectorAll('canvas[data-lean-viewport3d]').forEach((cv) => {
        const gl = cv.getContext('webgl2') || cv.getContext('webgl');
        if (gl) {
          gl.viewport(0, 0, cv.width, cv.height);
          gl.clearColor(0.04, 0.07, 0.13, 1.0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        }
      });
    }
`;
}

/* =========================================================================
 * 4. UNO PLATFORM / C# SKIASHARP DRAWINGCONTEXT & 3D VIEWPORT EMITTER
 * ========================================================================= */
export function emitCSharpGraphics(graph: SpecGraph, nsName: string): string {
  if (!hasGraphicsNodes(graph)) return '';
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const drawCmds = getNodesByKind(graph.nodes, 'draw_cmd_2d');
  const drawGroups = getNodesByKind(graph.nodes, 'draw_group_2d');
  const canvases = getNodesByKind(graph.nodes, 'canvas_2d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const transforms3d = getNodesByKind(graph.nodes, 'transform_3d');
  const cameras3d = getNodesByKind(graph.nodes, 'camera_3d');
  const materials3d = getNodesByKind(graph.nodes, 'material_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');
  const viewports = getNodesByKind(graph.nodes, 'viewport_3d');

  const lines: string[] = [
    '',
    `// === 2D Canvas, Node-Graph DrawingContext Sub-Programs & 3D Scene Graph (${nsName}) ===`,
    `namespace ${nsName}.Graphics;`,
    '',
    'public sealed record Shape2DSpec(string Name, string Kind, string FillHex, string StrokeHex, double StrokeWidth);',
    'public sealed record DrawCommandSpec(string Name, string Op, string XExpr, string YExpr, string Color);',
    'public sealed record DrawGroupSpec(string Name, int SubProgramNodeCount, string RepeatExpr);',
    'public sealed record Model3DAsset(string Name, string Primitive, int Segments, string ColorHex, double Metallic, double Roughness);',
    'public sealed record Transform3DSpec(string Name, int SubProgramNodeCount, string RepeatExpr);',
    'public sealed record Camera3DSpec(string Name, string Mode, string FovExpr);',
    'public sealed record Material3DSpec(string Name, string Pattern, string ColorHex, double Metallic, double Roughness);',
    'public sealed record Light3DDescriptor(string Name, string Kind, string ColorHex, double Intensity);',
    '',
    'public interface IDrawingContext2D',
    '{',
    '    void Save();',
    '    void Restore();',
    '    void Translate(float dx, float dy);',
    '    void Rotate(float degrees);',
    '    void Scale(float sx, float sy);',
    '    void FillRect(float x, float y, float w, float h, string colorHex);',
    '    void RoundRect(float x, float y, float w, float h, float r, string colorHex);',
    '    void DrawCircle(float cx, float cy, float r, string fillHex, string strokeHex);',
    '    void DrawPolygon(float cx, float cy, float r, int sides, string fillHex);',
    '    void DrawArc(float cx, float cy, float r, float startDeg, float endDeg, string strokeHex, float width);',
    '    void DrawBezier(float x1, float y1, float cx1, float cy1, float cx2, float cy2, float x2, float y2, string strokeHex, float width);',
    '    void DrawLine(float x1, float y1, float x2, float y2, string strokeHex, float width);',
    '    void DrawText(float x, float y, string text, string colorHex);',
    '}',
    '',
    'public static class GraphicsSceneRegistry',
    '{',
    `    public static readonly Shape2DSpec[] Shapes2D = [${shapes.map((s) => `new(${escStr(s.name)}, ${escStr(s.shapeKind)}, ${escStr(s.fillHex)}, ${escStr(s.strokeHex)}, ${s.strokeWidth ?? 2})`).join(', ')}];`,
    `    public static readonly DrawCommandSpec[] DrawCmdNodes = [${drawCmds.map((c) => `new(${escStr(c.name)}, ${escStr(c.op)}, ${escStr(c.xExpr || '0')}, ${escStr(c.yExpr || '0')}, ${escStr(c.color || c.strokeColor || '#38bdf8')})`).join(', ')}];`,
    `    public static readonly DrawGroupSpec[] DrawGroups2D = [${drawGroups.map((g) => `new(${escStr(g.name)}, ${g.subGraph?.nodes.length ?? 0}, ${escStr(g.repeatCountExpr || '1')})`).join(', ')}];`,
    `    public static readonly Model3DAsset[] Models3D = [${models.map((m) => `new(${escStr(m.name)}, ${escStr(m.primitive)}, ${m.segments || 24}, ${escStr(m.material?.colorHex || '#38bdf8')}, ${m.material?.metallic ?? 0.35}, ${m.material?.roughness ?? 0.3})`).join(', ')}];`,
    `    public static readonly Transform3DSpec[] Transforms3D = [${transforms3d.map((t) => `new(${escStr(t.name)}, ${t.subGraph?.nodes.length ?? 0}, ${escStr(t.repeatCountExpr || '1')})`).join(', ')}];`,
    `    public static readonly Camera3DSpec[] Cameras3D = [${cameras3d.map((c) => `new(${escStr(c.name)}, ${escStr(c.cameraMode)}, ${escStr(c.fovExpr || '45')})`).join(', ')}];`,
    `    public static readonly Material3DSpec[] Materials3D = [${materials3d.map((m) => `new(${escStr(m.name)}, ${escStr(m.pattern || 'solid')}, ${escStr(m.colorHex)}, ${m.metallic ?? 0.35}, ${m.roughness ?? 0.3})`).join(', ')}];`,
    `    public static readonly Light3DDescriptor[] Lights3D = [${lights.map((l) => `new(${escStr(l.name)}, ${escStr(l.lightKind)}, ${escStr(l.colorHex)}, ${l.intensity ?? 1.2})`).join(', ')}];`,
    `    public static int Canvas2DCount => ${canvases.length};`,
    `    public static int DrawingContextCount => ${contexts.length};`,
    `    public static int Viewport3DCount => ${viewports.length};`,
    '}'
  ];

  const emitCmdLines = (cmds: Array<{ op: string; xExpr?: string; yExpr?: string; color?: string; strokeColor?: string; lineWidth?: number; text?: string }>) => {
    cmds.forEach((cmd) => {
      lines.push(`        // ${cmd.op} (${cmd.xExpr || '0'}, ${cmd.yExpr || '0'})`);
      if (cmd.op === 'fillRect') lines.push(`        ctx.FillRect(20f, 20f, 120f, 64f, ${escStr(cmd.color || '#3b82f6')});`);
      else if (cmd.op === 'roundRect') lines.push(`        ctx.RoundRect(20f, 20f, 120f, 64f, 12f, ${escStr(cmd.color || '#3b82f6')});`);
      else if (cmd.op === 'drawCircle') lines.push(`        ctx.DrawCircle(150f, 120f, 40f, ${escStr(cmd.color || '#10b981')}, ${escStr(cmd.strokeColor || '#a7f3d0')});`);
      else if (cmd.op === 'drawPolygon') lines.push(`        ctx.DrawPolygon(150f, 120f, 42f, 6, ${escStr(cmd.color || '#8b5cf6')});`);
      else if (cmd.op === 'drawArc') lines.push(`        ctx.DrawArc(150f, 120f, 48f, 0f, 270f, ${escStr(cmd.strokeColor || '#f59e0b')}, ${cmd.lineWidth || 2.5}f);`);
      else if (cmd.op === 'drawBezier') lines.push(`        ctx.DrawBezier(20f, 160f, 100f, 60f, 220f, 220f, 320f, 120f, ${escStr(cmd.strokeColor || '#38bdf8')}, ${cmd.lineWidth || 2.5}f);`);
      else if (cmd.op === 'drawLine') lines.push(`        ctx.DrawLine(20f, 160f, 320f, 160f, ${escStr(cmd.strokeColor || '#f59e0b')}, ${cmd.lineWidth || 2}f);`);
      else if (cmd.op === 'drawText') lines.push(`        ctx.DrawText(24f, 192f, ${escStr(cmd.text || '')}, ${escStr(cmd.color || '#f8fafc')});`);
    });
  };

  contexts.forEach((dc) => {
    const cls = toPascalCase(sanitizeIdent(dc.name, 'DrawingCtx'));
    lines.push('', `public sealed class ${cls}Renderer`);
    lines.push('{');
    lines.push('    public void Render(IDrawingContext2D ctx)');
    lines.push('    {');
    emitCmdLines([...(dc.commands || []), ...subGraphToDrawingCommands(dc.subGraph)]);
    lines.push('    }');
    lines.push('}');
  });

  if (drawCmds.length > 0) {
    lines.push('', 'public sealed class MainGraphDrawProgramRenderer');
    lines.push('{');
    lines.push('    public void Render(IDrawingContext2D ctx)');
    lines.push('    {');
    emitCmdLines(drawCmds);
    lines.push('    }');
    lines.push('}');
  }

  return lines.join('\n');
}

/* =========================================================================
 * 5. FERROUI / RUST DRAWINGCONTEXT & WGPU/WEBGL 3D VIEWPORT EMITTER
 * ========================================================================= */
export function emitRustGraphics(graph: SpecGraph): string {
  if (!hasGraphicsNodes(graph)) return '';
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const drawCmds = getNodesByKind(graph.nodes, 'draw_cmd_2d');
  const drawGroups = getNodesByKind(graph.nodes, 'draw_group_2d');
  const canvases = getNodesByKind(graph.nodes, 'canvas_2d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const transforms3d = getNodesByKind(graph.nodes, 'transform_3d');
  const cameras3d = getNodesByKind(graph.nodes, 'camera_3d');
  const materials3d = getNodesByKind(graph.nodes, 'material_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');
  const viewports = getNodesByKind(graph.nodes, 'viewport_3d');

  const lines: string[] = [
    '',
    '// === FerroUI 2D Canvas, Node-Graph DrawingContext Sub-Programs & 3D WebGL/wgpu Scene ===',
    '#[derive(Debug, Clone)]',
    'pub struct Shape2D { pub name: &\'static str, pub kind: &\'static str, pub fill_hex: &\'static str, pub stroke_hex: &\'static str }',
    '',
    '#[derive(Debug, Clone)]',
    'pub enum DrawOp { Save, Restore, Translate(f32, f32), Rotate(f32), Scale(f32, f32), FillRect(f32, f32, f32, f32, &\'static str), RoundRect(f32, f32, f32, f32, f32, &\'static str), DrawCircle(f32, f32, f32, &\'static str), DrawPolygon(f32, f32, f32, u32, &\'static str), DrawArc(f32, f32, f32, f32, f32, &\'static str), DrawBezier(f32, f32, f32, f32, f32, f32, f32, f32, &\'static str), DrawLine(f32, f32, f32, f32, &\'static str), DrawText(f32, f32, &\'static str, &\'static str) }',
    '',
    '#[derive(Debug, Clone, Default)]',
    'pub struct DrawingContext { pub ops: Vec<DrawOp> }',
    'impl DrawingContext {',
    '    pub fn push(&mut self, op: DrawOp) { self.ops.push(op); }',
    '}',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct DrawCmdNodeSpec { pub name: &\'static str, pub op: &\'static str, pub color_hex: &\'static str }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct DrawGroupSpec { pub name: &\'static str, pub sub_program_nodes: usize }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Model3D { pub name: &\'static str, pub primitive: &\'static str, pub segments: u32, pub color_hex: &\'static str, pub metallic: f32, pub roughness: f32 }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Transform3DNodeSpec { pub name: &\'static str, pub sub_program_nodes: usize }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Material3DSpec { pub name: &\'static str, pub pattern: &\'static str, pub color_hex: &\'static str, pub metallic: f32, pub roughness: f32 }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Camera3DSpec { pub name: &\'static str, pub mode: &\'static str }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Light3D { pub name: &\'static str, pub kind: &\'static str, pub color_hex: &\'static str, pub intensity: f32 }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Viewport3DConfig { pub name: &\'static str, pub width_px: u32, pub height_px: u32, pub fov_deg: f32, pub enable_orbit: bool }',
    '',
    `pub const CANVAS_2D_COUNT: usize = ${canvases.length};`,
    `pub const DRAWING_CONTEXT_COUNT: usize = ${contexts.length};`,
    `pub const DRAW_CMD_2D_COUNT: usize = ${drawCmds.length};`,
    `pub const DRAW_GROUP_2D_COUNT: usize = ${drawGroups.length};`,
    `pub const TRANSFORM_3D_COUNT: usize = ${transforms3d.length};`,
    `pub const CAMERA_3D_COUNT: usize = ${cameras3d.length};`,
    `pub const MATERIAL_3D_COUNT: usize = ${materials3d.length};`,
    `pub const VIEWPORT_3D_COUNT: usize = ${viewports.length};`,
    '',
    'pub fn graphics_shapes_2d() -> Vec<Shape2D> {',
    '    vec![',
    ...shapes.map((s) => `        Shape2D { name: ${escStr(s.name)}, kind: ${escStr(s.shapeKind)}, fill_hex: ${escStr(s.fillHex)}, stroke_hex: ${escStr(s.strokeHex)} },`),
    '    ]',
    '}',
    '',
    'pub fn graphics_draw_cmds_2d() -> Vec<DrawCmdNodeSpec> {',
    '    vec![',
    ...drawCmds.map((c) => `        DrawCmdNodeSpec { name: ${escStr(c.name)}, op: ${escStr(c.op)}, color_hex: ${escStr(c.color || c.strokeColor || '#38bdf8')} },`),
    '    ]',
    '}',
    '',
    'pub fn graphics_draw_groups_2d() -> Vec<DrawGroupSpec> {',
    '    vec![',
    ...drawGroups.map((g) => `        DrawGroupSpec { name: ${escStr(g.name)}, sub_program_nodes: ${g.subGraph?.nodes.length ?? 0} },`),
    '    ]',
    '}',
    '',
    'pub fn graphics_models_3d() -> Vec<Model3D> {',
    '    vec![',
    ...models.map((m) => `        Model3D { name: ${escStr(m.name)}, primitive: ${escStr(m.primitive)}, segments: ${Math.max(3, Math.round(m.segments || 24))}, color_hex: ${escStr(m.material?.colorHex || '#38bdf8')}, metallic: ${(m.material?.metallic ?? 0.35).toFixed(2)}, roughness: ${(m.material?.roughness ?? 0.3).toFixed(2)} },`),
    '    ]',
    '}',
    '',
    'pub fn graphics_materials_3d() -> Vec<Material3DSpec> {',
    '    vec![',
    ...materials3d.map((m) => `        Material3DSpec { name: ${escStr(m.name)}, pattern: ${escStr(m.pattern || 'solid')}, color_hex: ${escStr(m.colorHex)}, metallic: ${(m.metallic ?? 0.35).toFixed(2)}, roughness: ${(m.roughness ?? 0.3).toFixed(2)} },`),
    '    ]',
    '}',
    '',
    'pub fn graphics_lights_3d() -> Vec<Light3D> {',
    '    vec![',
    ...lights.map((l) => `        Light3D { name: ${escStr(l.name)}, kind: ${escStr(l.lightKind)}, color_hex: ${escStr(l.colorHex)}, intensity: ${(l.intensity ?? 1.2).toFixed(2)} },`),
    '    ]',
    '}'
  ];

  return lines.join('\n');
}
