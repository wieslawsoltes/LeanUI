import {
  getNodesByKind,
  sanitizeIdent,
  toPascalCase,
  type Canvas2DNode,
  type DrawingContextNode,
  type Light3DNode,
  type Model3DNode,
  type Shape2DNode,
  type SpecGraph,
  type Viewport3DNode
} from '@leanui/core';

export function hasGraphicsNodes(graph: SpecGraph): boolean {
  return graph.nodes.some(
    (n) =>
      n.kind === 'canvas_2d' ||
      n.kind === 'shape_2d' ||
      n.kind === 'drawing_context' ||
      n.kind === 'viewport_3d' ||
      n.kind === 'model_3d' ||
      n.kind === 'light_3d'
  );
}

function escStr(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

/* =========================================================================
 * 1. LEAN 4 FORMAL SPECIFICATION EMITTER (2D Canvas, DrawingContext & 3D WebGL)
 * ========================================================================= */
export function emitLeanGraphics(graph: SpecGraph): string[] {
  if (!hasGraphicsNodes(graph)) return [];
  const canvases = getNodesByKind(graph.nodes, 'canvas_2d');
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const viewports = getNodesByKind(graph.nodes, 'viewport_3d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');

  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    2D Canvas, Vector Shapes, Low-Level DrawingContext & 3D WebGL Scene Spec',
    '    ========================================================================= -/',
    'structure Shape2DSpec where',
    '  name : String',
    '  shapeKind : String',
    '  fillHex : String',
    '  strokeHex : String',
    '  strokeWidth : Nat',
    '  deriving Repr, BEq',
    '',
    'structure DrawingContextSpec where',
    '  name : String',
    '  commandCount : Nat',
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

  contexts.forEach((dc: DrawingContextNode) => {
    const id = sanitizeIdent(dc.name, 'drawCtx');
    lines.push(
      `def drawCtx_${id} : DrawingContextSpec := { name := ${escStr(dc.name)}, commandCount := ${(dc.commands || []).length}, hasScript := ${Boolean(dc.script?.trim())} }`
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

  if (canvases.length > 0 || viewports.length > 0) {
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
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');

  return `
/* === 2D Canvas, DrawingContext & 3D WebGL Graphics Components === */
export const GRAPHICS_SHAPES_2D = ${JSON.stringify(shapes.map((s) => ({ id: s.id, name: s.name, shapeKind: s.shapeKind, xExpr: s.xExpr, yExpr: s.yExpr, widthExpr: s.widthExpr, heightExpr: s.heightExpr, radiusExpr: s.radiusExpr, rotationExpr: s.rotationExpr, fillHex: s.fillHex, strokeHex: s.strokeHex, strokeWidth: s.strokeWidth, opacity: s.opacity, textContent: s.textContent || '', sides: s.sides || 6, sidesExpr: s.sidesExpr || String(s.sides || 6) })), null, 2)} as const;
export const GRAPHICS_DRAWING_CONTEXTS = ${JSON.stringify(contexts.map((c) => ({ id: c.id, name: c.name, commands: c.commands || [], script: c.script || '' })), null, 2)} as const;
export const GRAPHICS_MODELS_3D = ${JSON.stringify(models.map((m) => ({ id: m.id, name: m.name, primitive: m.primitive, posXExpr: m.posXExpr, posYExpr: m.posYExpr, posZExpr: m.posZExpr, rotXExpr: m.rotXExpr, rotYExpr: m.rotYExpr, rotZExpr: m.rotZExpr, scaleExpr: m.scaleExpr, segments: m.segments, objSource: m.objSource || '', material: m.material })), null, 2)} as const;
export const GRAPHICS_LIGHTS_3D = ${JSON.stringify(lights.map((l) => ({ id: l.id, name: l.name, lightKind: l.lightKind, colorHex: l.colorHex, intensity: l.intensity, posX: l.posX, posY: l.posY, posZ: l.posZ })), null, 2)} as const;

function evalGfxNum(raw: string | number | undefined, env: Record<string, unknown>, fb: number): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fb;
  const t = String(raw ?? '').trim();
  if (!t) return fb;
  if (/^-?\\d+(\\.\\d+)?$/.test(t)) return Number(t);
  try {
    const keys = Object.keys(env);
    const vals = keys.map((k) => env[k]);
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
    for (const dc of GRAPHICS_DRAWING_CONTEXTS) {
      for (const cmd of dc.commands as ReadonlyArray<Record<string, unknown>>) {
        ctx.save();
        const x = evalGfxNum(cmd.xExpr as string, props.env, 20);
        const y = evalGfxNum(cmd.yExpr as string, props.env, 20);
        if (cmd.op === 'fillRect') { ctx.fillStyle = String(cmd.color || '#3b82f6'); ctx.fillRect(x, y, evalGfxNum(cmd.wExpr as string, props.env, 100), evalGfxNum(cmd.hExpr as string, props.env, 60)); }
        else if (cmd.op === 'drawCircle') { ctx.beginPath(); ctx.arc(x, y, evalGfxNum(cmd.rExpr as string, props.env, 30), 0, Math.PI * 2); ctx.fillStyle = String(cmd.color || '#10b981'); ctx.fill(); }
        else if (cmd.op === 'drawLine') { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(evalGfxNum(cmd.x2Expr as string, props.env, 160), evalGfxNum(cmd.y2Expr as string, props.env, 80)); ctx.strokeStyle = String(cmd.strokeColor || '#f59e0b'); ctx.lineWidth = Number(cmd.lineWidth || 2); ctx.stroke(); }
        else if (cmd.op === 'drawText') { ctx.fillStyle = String(cmd.color || '#f8fafc'); ctx.font = String(cmd.font || '600 13px sans-serif'); ctx.fillText(String(cmd.text || '').replace(/\\{(\\w+)\\}/g, (_, k) => String(props.env[k] ?? '')), x, y); }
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
        <span>WebGL 3D Viewport • {GRAPHICS_MODELS_3D.length} models • {GRAPHICS_LIGHTS_3D.length} lights</span>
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
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');

  return `
    /* === 2D Canvas, DrawingContext & WebGL 3D Browser Graphics Runtime === */
    const __GFX_SHAPES__ = ${JSON.stringify(shapes.map((s) => ({ name: s.name, shapeKind: s.shapeKind, xExpr: s.xExpr, yExpr: s.yExpr, widthExpr: s.widthExpr, heightExpr: s.heightExpr, radiusExpr: s.radiusExpr, rotationExpr: s.rotationExpr, fillHex: s.fillHex, strokeHex: s.strokeHex, strokeWidth: s.strokeWidth, sides: s.sides || 6, sidesExpr: s.sidesExpr || String(s.sides || 6), textContent: s.textContent || '' })))};
    const __GFX_DRAW_CTXS__ = ${JSON.stringify(contexts.map((c) => ({ name: c.name, commands: c.commands || [] })))};
    const __GFX_MODELS_3D__ = ${JSON.stringify(models.map((m) => ({ name: m.name, primitive: m.primitive, posXExpr: m.posXExpr, posYExpr: m.posYExpr, posZExpr: m.posZExpr, rotXExpr: m.rotXExpr, rotYExpr: m.rotYExpr, scaleExpr: m.scaleExpr, segments: m.segments, colorHex: m.material?.colorHex || '#38bdf8' })))};
    const __GFX_LIGHTS_3D__ = ${JSON.stringify(lights.map((l) => ({ name: l.name, lightKind: l.lightKind, colorHex: l.colorHex, intensity: l.intensity, posX: l.posX, posY: l.posY, posZ: l.posZ })))};

    function __evalGfxNum(expr, env, fb) {
      if (typeof expr === 'number') return expr;
      const t = String(expr || '').trim();
      if (!t) return fb;
      if (/^-?\\d+(\\.\\d+)?$/.test(t)) return Number(t);
      try { const ks = Object.keys(env); return Number(new Function(...ks, 'return (' + t + ');')(...ks.map(k => env[k]))) || fb; } catch { return fb; }
    }

    function __renderAllGraphics(env) {
      document.querySelectorAll('canvas[data-lean-canvas2d]').forEach((cv) => {
        const ctx = cv.getContext('2d');
        if (!ctx) return;
        const w = cv.width, h = cv.height;
        ctx.fillStyle = cv.dataset.bg || '#0f172a';
        ctx.fillRect(0, 0, w, h);
        __GFX_DRAW_CTXS__.forEach((dc) => {
          (dc.commands || []).forEach((cmd) => {
            ctx.save();
            const x = __evalGfxNum(cmd.xExpr, env, 20), y = __evalGfxNum(cmd.yExpr, env, 20);
            if (cmd.op === 'fillRect') { ctx.fillStyle = cmd.color || '#3b82f6'; ctx.fillRect(x, y, __evalGfxNum(cmd.wExpr, env, 100), __evalGfxNum(cmd.hExpr, env, 60)); }
            else if (cmd.op === 'drawCircle') { ctx.beginPath(); ctx.arc(x, y, __evalGfxNum(cmd.rExpr, env, 30), 0, Math.PI * 2); ctx.fillStyle = cmd.color || '#10b981'; ctx.fill(); }
            else if (cmd.op === 'drawLine') { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(__evalGfxNum(cmd.x2Expr, env, 160), __evalGfxNum(cmd.y2Expr, env, 80)); ctx.strokeStyle = cmd.strokeColor || '#f59e0b'; ctx.lineWidth = cmd.lineWidth || 2; ctx.stroke(); }
            else if (cmd.op === 'drawText') { ctx.fillStyle = cmd.color || '#f8fafc'; ctx.font = cmd.font || '600 13px sans-serif'; ctx.fillText(String(cmd.text || '').replace(/\\{(\\w+)\\}/g, (_, k) => String(env[k] ?? '')), x, y); }
            ctx.restore();
          });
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
  const canvases = getNodesByKind(graph.nodes, 'canvas_2d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');
  const viewports = getNodesByKind(graph.nodes, 'viewport_3d');

  const lines: string[] = [
    '',
    `// === 2D Canvas, Low-Level SkiaSharp DrawingContext & 3D Viewport (${nsName}) ===`,
    `namespace ${nsName}.Graphics;`,
    '',
    'public sealed record Shape2DSpec(string Name, string Kind, string FillHex, string StrokeHex, double StrokeWidth);',
    'public sealed record DrawCommandSpec(string Op, string XExpr, string YExpr, string Color);',
    'public sealed record Model3DAsset(string Name, string Primitive, int Segments, string ColorHex, double Metallic, double Roughness);',
    'public sealed record Light3DDescriptor(string Name, string Kind, string ColorHex, double Intensity);',
    '',
    'public interface IDrawingContext2D',
    '{',
    '    void Save();',
    '    void Restore();',
    '    void Translate(float dx, float dy);',
    '    void Rotate(float degrees);',
    '    void FillRect(float x, float y, float w, float h, string colorHex);',
    '    void DrawCircle(float cx, float cy, float r, string fillHex, string strokeHex);',
    '    void DrawLine(float x1, float y1, float x2, float y2, string strokeHex, float width);',
    '    void DrawText(float x, float y, string text, string colorHex);',
    '}',
    '',
    'public static class GraphicsSceneRegistry',
    '{',
    `    public static readonly Shape2DSpec[] Shapes2D = [${shapes.map((s) => `new(${escStr(s.name)}, ${escStr(s.shapeKind)}, ${escStr(s.fillHex)}, ${escStr(s.strokeHex)}, ${s.strokeWidth ?? 2})`).join(', ')}];`,
    `    public static readonly Model3DAsset[] Models3D = [${models.map((m) => `new(${escStr(m.name)}, ${escStr(m.primitive)}, ${m.segments || 24}, ${escStr(m.material?.colorHex || '#38bdf8')}, ${m.material?.metallic ?? 0.35}, ${m.material?.roughness ?? 0.3})`).join(', ')}];`,
    `    public static readonly Light3DDescriptor[] Lights3D = [${lights.map((l) => `new(${escStr(l.name)}, ${escStr(l.lightKind)}, ${escStr(l.colorHex)}, ${l.intensity ?? 1.2})`).join(', ')}];`,
    `    public static int Canvas2DCount => ${canvases.length};`,
    `    public static int DrawingContextCount => ${contexts.length};`,
    `    public static int Viewport3DCount => ${viewports.length};`,
    '}'
  ];

  contexts.forEach((dc) => {
    const cls = toPascalCase(sanitizeIdent(dc.name, 'DrawingCtx'));
    lines.push('', `public sealed class ${cls}Renderer`);
    lines.push('{');
    lines.push('    public void Render(IDrawingContext2D ctx)');
    lines.push('    {');
    (dc.commands || []).forEach((cmd) => {
      lines.push(`        // ${cmd.op} (${cmd.xExpr || '0'}, ${cmd.yExpr || '0'})`);
      if (cmd.op === 'fillRect') lines.push(`        ctx.FillRect(20f, 20f, 120f, 64f, ${escStr(cmd.color || '#3b82f6')});`);
      else if (cmd.op === 'drawCircle') lines.push(`        ctx.DrawCircle(150f, 120f, 40f, ${escStr(cmd.color || '#10b981')}, ${escStr(cmd.strokeColor || '#a7f3d0')});`);
      else if (cmd.op === 'drawLine') lines.push(`        ctx.DrawLine(20f, 160f, 320f, 160f, ${escStr(cmd.strokeColor || '#f59e0b')}, ${cmd.lineWidth || 2}f);`);
      else if (cmd.op === 'drawText') lines.push(`        ctx.DrawText(24f, 192f, ${escStr(cmd.text || '')}, ${escStr(cmd.color || '#f8fafc')});`);
    });
    lines.push('    }');
    lines.push('}');
  });

  return lines.join('\n');
}

/* =========================================================================
 * 5. FERROUI / RUST DRAWINGCONTEXT & WGPU/WEBGL 3D VIEWPORT EMITTER
 * ========================================================================= */
export function emitRustGraphics(graph: SpecGraph): string {
  if (!hasGraphicsNodes(graph)) return '';
  const shapes = getNodesByKind(graph.nodes, 'shape_2d');
  const contexts = getNodesByKind(graph.nodes, 'drawing_context');
  const canvases = getNodesByKind(graph.nodes, 'canvas_2d');
  const models = getNodesByKind(graph.nodes, 'model_3d');
  const lights = getNodesByKind(graph.nodes, 'light_3d');
  const viewports = getNodesByKind(graph.nodes, 'viewport_3d');

  const lines: string[] = [
    '',
    '// === FerroUI 2D Canvas, Low-Level DrawingContext & 3D WebGL/wgpu Scene ===',
    '#[derive(Debug, Clone)]',
    'pub struct Shape2D { pub name: &\'static str, pub kind: &\'static str, pub fill_hex: &\'static str, pub stroke_hex: &\'static str }',
    '',
    '#[derive(Debug, Clone)]',
    'pub enum DrawOp { Save, Restore, Translate(f32, f32), Rotate(f32), FillRect(f32, f32, f32, f32, &\'static str), DrawCircle(f32, f32, f32, &\'static str), DrawLine(f32, f32, f32, f32, &\'static str), DrawText(f32, f32, &\'static str, &\'static str) }',
    '',
    '#[derive(Debug, Clone, Default)]',
    'pub struct DrawingContext { pub ops: Vec<DrawOp> }',
    'impl DrawingContext {',
    '    pub fn push(&mut self, op: DrawOp) { self.ops.push(op); }',
    '}',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Model3D { pub name: &\'static str, pub primitive: &\'static str, pub segments: u32, pub color_hex: &\'static str, pub metallic: f32, pub roughness: f32 }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Light3D { pub name: &\'static str, pub kind: &\'static str, pub color_hex: &\'static str, pub intensity: f32 }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct Viewport3DConfig { pub name: &\'static str, pub width_px: u32, pub height_px: u32, pub fov_deg: f32, pub enable_orbit: bool }',
    '',
    `pub const CANVAS_2D_COUNT: usize = ${canvases.length};`,
    `pub const DRAWING_CONTEXT_COUNT: usize = ${contexts.length};`,
    `pub const VIEWPORT_3D_COUNT: usize = ${viewports.length};`,
    '',
    'pub fn graphics_shapes_2d() -> Vec<Shape2D> {',
    '    vec![',
    ...shapes.map((s) => `        Shape2D { name: ${escStr(s.name)}, kind: ${escStr(s.shapeKind)}, fill_hex: ${escStr(s.fillHex)}, stroke_hex: ${escStr(s.strokeHex)} },`),
    '    ]',
    '}',
    '',
    'pub fn graphics_models_3d() -> Vec<Model3D> {',
    '    vec![',
    ...models.map((m) => `        Model3D { name: ${escStr(m.name)}, primitive: ${escStr(m.primitive)}, segments: ${Math.max(3, Math.round(m.segments || 24))}, color_hex: ${escStr(m.material?.colorHex || '#38bdf8')}, metallic: ${(m.material?.metallic ?? 0.35).toFixed(2)}, roughness: ${(m.material?.roughness ?? 0.3).toFixed(2)} },`),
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
