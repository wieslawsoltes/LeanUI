import {
  buildProceduralMesh3D,
  composeMat4TRS,
  evaluateCanvas2DGraph,
  evaluateScene3DGraph,
  evaluateShape2D,
  resolveMaterial3D,
  type Canvas2DNode,
  type Canvas2DTool,
  type EvaluatedDrawOp,
  type EvaluatedMaterial3D,
  type EvaluatedModel3DInstance,
  type Material3DPattern,
  type Mesh3DGeometry,
  type Model3DNode,
  type RuntimeStateMap,
  type Shape2DNode,
  type SpecGraph,
  type Viewport3DNode
} from '@leanui/core';

/* =========================================================================
 * SHARED HELPERS & INTERACTIVE STROKE PERSISTENCE
 * ========================================================================= */

interface UserStroke2D {
  tool: Canvas2DTool;
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

const canvasStrokeStore = new Map<string, UserStroke2D[]>();

interface OrbitCameraState {
  yawDeg: number;
  pitchDeg: number;
  dist: number;
  wireframe: boolean;
  autoRotate: boolean;
}

const viewportCameraStore = new Map<string, OrbitCameraState>();

function hexToRgb01(hex: string | undefined, fallback: [number, number, number] = [0.22, 0.74, 0.97]): [number, number, number] {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r / 255, g / 255, b / 255];
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r / 255, g / 255, b / 255];
  }
  return fallback;
}

function patternToUniform(pattern: Material3DPattern | undefined): number {
  switch (pattern) {
    case 'checker':
      return 1;
    case 'stripes':
      return 2;
    case 'grid':
      return 3;
    case 'plasma':
      return 4;
    case 'fresnel_glow':
      return 5;
    default:
      return 0;
  }
}

/**
 * Pause/resume helper implementing modern-web-guidance `efficient-background-processing`:
 * uses `contentvisibilityautostatechange` directly on the `content-visibility: auto` host
 * with `IntersectionObserver` fallback and `document.visibilitychange` gating.
 */
function attachVisibilityPauseController(
  hostEl: HTMLElement,
  onVisibilityChange: (visible: boolean) => void
): () => void {
  let contentVisible = true;
  let intersected = true;
  let tabVisible = typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true;

  const notify = () => onVisibilityChange(contentVisible && intersected && tabVisible && hostEl.isConnected);

  const onContentVis = (ev: Event) => {
    const skipped = (ev as unknown as { skipped?: boolean }).skipped;
    if (typeof skipped === 'boolean') {
      contentVisible = !skipped;
      notify();
    }
  };
  hostEl.addEventListener('contentvisibilityautostatechange', onContentVis);

  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          intersected = entry.isIntersecting;
          notify();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(hostEl);
  }

  const onDocVis = () => {
    tabVisible = document.visibilityState !== 'hidden';
    notify();
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onDocVis);
  }

  return () => {
    hostEl.removeEventListener('contentvisibilityautostatechange', onContentVis);
    if (io) io.disconnect();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onDocVis);
    }
  };
}

/* =========================================================================
 * 2D CANVAS, SHAPES, NODE-GRAPH DRAW COMMANDS & SUB-PROGRAM RENDERER
 * ========================================================================= */

function executeDrawOp(ctx: CanvasRenderingContext2D, op: EvaluatedDrawOp, width: number, height: number): void {
  // Stack / state-mutating ops execute directly on the active Canvas2D context stack
  switch (op.op) {
    case 'save':
      ctx.save();
      return;
    case 'restore':
      ctx.restore();
      return;
    case 'translate':
      ctx.translate(op.x, op.y);
      return;
    case 'rotate':
      ctx.rotate((op.angle * Math.PI) / 180);
      return;
    case 'scale':
      ctx.scale(op.x || 1, op.y || 1);
      return;
    case 'setAlpha':
      ctx.globalAlpha = Math.max(0, Math.min(1, op.alpha));
      return;
    case 'setComposite':
      ctx.globalCompositeOperation = op.compositeOp || 'source-over';
      return;
    case 'setLineDash':
      if (typeof ctx.setLineDash === 'function') ctx.setLineDash(op.lineDash || []);
      return;
    case 'setShadow':
      ctx.shadowColor = op.color;
      ctx.shadowBlur = Math.max(0, op.r);
      ctx.shadowOffsetX = op.x;
      ctx.shadowOffsetY = op.y;
      return;
    case 'setStyle':
      ctx.fillStyle = op.color;
      ctx.strokeStyle = op.strokeColor;
      ctx.lineWidth = op.lineWidth;
      return;
    case 'clipRect':
      ctx.beginPath();
      ctx.rect(op.x, op.y, op.w, op.h);
      ctx.clip();
      return;
    case 'clipCircle':
      ctx.beginPath();
      ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2);
      ctx.clip();
      return;
  }

  // Geometry / paint ops preserve active transform/clip while isolating local alpha & dash
  ctx.save();
  if (op.alpha < 1) ctx.globalAlpha = ctx.globalAlpha * op.alpha;
  if (op.lineDash.length > 0 && typeof ctx.setLineDash === 'function') {
    ctx.setLineDash(op.lineDash);
  }
  switch (op.op) {
    case 'clearRect':
      ctx.clearRect(op.x, op.y, op.w, op.h);
      break;
    case 'setGradient': {
      const grad = ctx.createLinearGradient(op.x, op.y, op.x2, op.y2);
      grad.addColorStop(0, op.color);
      grad.addColorStop(1, op.color2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'setRadialGradient': {
      const grad = ctx.createRadialGradient(op.x, op.y, Math.max(1, op.r * 0.08), op.x, op.y, Math.max(2, op.r));
      grad.addColorStop(0, op.color);
      grad.addColorStop(1, op.color2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'fillRect':
      ctx.fillStyle = op.color;
      ctx.fillRect(op.x, op.y, op.w, op.h);
      break;
    case 'strokeRect':
      ctx.strokeStyle = op.strokeColor;
      ctx.lineWidth = op.lineWidth;
      ctx.strokeRect(op.x, op.y, op.w, op.h);
      break;
    case 'roundRect': {
      const rr = Math.min(op.r, Math.abs(op.w) / 2, Math.abs(op.h) / 2);
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(op.x, op.y, op.w, op.h, rr);
      } else {
        ctx.rect(op.x, op.y, op.w, op.h);
      }
      ctx.fillStyle = op.color;
      ctx.fill();
      if (op.lineWidth > 0 && op.strokeColor) {
        ctx.strokeStyle = op.strokeColor;
        ctx.lineWidth = op.lineWidth;
        ctx.stroke();
      }
      break;
    }
    case 'drawCircle':
      ctx.beginPath();
      ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2);
      ctx.fillStyle = op.color;
      ctx.fill();
      if (op.lineWidth > 0 && op.strokeColor) {
        ctx.strokeStyle = op.strokeColor;
        ctx.lineWidth = op.lineWidth;
        ctx.stroke();
      }
      break;
    case 'drawEllipse':
      ctx.beginPath();
      ctx.ellipse(op.x, op.y, Math.max(1, op.w / 2), Math.max(1, op.h / 2), (op.angle * Math.PI) / 180, 0, Math.PI * 2);
      ctx.fillStyle = op.color;
      ctx.fill();
      if (op.lineWidth > 0) {
        ctx.strokeStyle = op.strokeColor;
        ctx.lineWidth = op.lineWidth;
        ctx.stroke();
      }
      break;
    case 'drawPolygon': {
      const sides = Math.max(3, op.sides || 6);
      const baseAngle = (op.angle * Math.PI) / 180 - Math.PI / 2;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = baseAngle + (i / sides) * Math.PI * 2;
        const px = op.x + Math.cos(a) * op.r;
        const py = op.y + Math.sin(a) * op.r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = op.color;
      ctx.fill();
      if (op.lineWidth > 0 && op.strokeColor) {
        ctx.strokeStyle = op.strokeColor;
        ctx.lineWidth = op.lineWidth;
        ctx.stroke();
      }
      break;
    }
    case 'drawLine':
      ctx.beginPath();
      ctx.moveTo(op.x, op.y);
      ctx.lineTo(op.x2, op.y2);
      ctx.strokeStyle = op.strokeColor;
      ctx.lineWidth = op.lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    case 'drawArc':
      ctx.beginPath();
      ctx.arc(op.x, op.y, op.r, (op.startAngle * Math.PI) / 180, (op.endAngle * Math.PI) / 180);
      ctx.strokeStyle = op.strokeColor;
      ctx.lineWidth = op.lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    case 'drawBezier':
      ctx.beginPath();
      ctx.moveTo(op.x, op.y);
      ctx.bezierCurveTo(op.cx1, op.cy1, op.cx2, op.cy2, op.x2, op.y2);
      ctx.strokeStyle = op.strokeColor;
      ctx.lineWidth = op.lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    case 'drawQuadratic':
      ctx.beginPath();
      ctx.moveTo(op.x, op.y);
      ctx.quadraticCurveTo(op.cx1, op.cy1, op.x2, op.y2);
      ctx.strokeStyle = op.strokeColor;
      ctx.lineWidth = op.lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    case 'drawPath':
      if (op.path && typeof Path2D !== 'undefined') {
        const p2d = new Path2D(op.path);
        ctx.fillStyle = op.color;
        ctx.fill(p2d);
        if (op.lineWidth > 0) {
          ctx.strokeStyle = op.strokeColor;
          ctx.lineWidth = op.lineWidth;
          ctx.stroke(p2d);
        }
      }
      break;
    case 'drawText':
      ctx.fillStyle = op.color;
      ctx.font = op.font;
      ctx.fillText(op.text, op.x, op.y);
      break;
  }
  ctx.restore();
}

function drawShape2D(ctx: CanvasRenderingContext2D, shapeNode: Shape2DNode, env: RuntimeStateMap): void {
  const s = evaluateShape2D(shapeNode, env);
  ctx.save();
  ctx.globalAlpha = s.opacity;
  ctx.fillStyle = s.fillHex;
  ctx.strokeStyle = s.strokeHex;
  ctx.lineWidth = s.strokeWidth;

  const isCentered = s.shapeKind === 'circle' || s.shapeKind === 'ellipse' || s.shapeKind === 'polygon' || s.shapeKind === 'star';
  const cx = isCentered ? s.x : s.x + s.width / 2;
  const cy = isCentered ? s.y : s.y + s.height / 2;
  if (s.rotationDeg !== 0) {
    ctx.translate(cx, cy);
    ctx.rotate((s.rotationDeg * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  ctx.beginPath();
  switch (s.shapeKind) {
    case 'rect':
      ctx.rect(s.x, s.y, s.width, s.height);
      ctx.fill();
      if (s.strokeWidth > 0) ctx.stroke();
      break;
    case 'rounded_rect': {
      const r = Math.min(s.radius, s.width / 2, s.height / 2);
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(s.x, s.y, s.width, s.height, r);
      } else {
        ctx.rect(s.x, s.y, s.width, s.height);
      }
      ctx.fill();
      if (s.strokeWidth > 0) ctx.stroke();
      break;
    }
    case 'circle':
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      if (s.strokeWidth > 0) ctx.stroke();
      break;
    case 'ellipse':
      ctx.ellipse(s.x, s.y, s.width / 2, s.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (s.strokeWidth > 0) ctx.stroke();
      break;
    case 'line':
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.width, s.y + s.height);
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    case 'polygon': {
      const sides = s.sides;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
        const px = s.x + Math.cos(a) * s.radius;
        const py = s.y + Math.sin(a) * s.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      if (s.strokeWidth > 0) ctx.stroke();
      break;
    }
    case 'star': {
      const pts = s.sides;
      const innerR = s.radius * 0.46;
      for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? s.radius : innerR;
        const px = s.x + Math.cos(a) * rad;
        const py = s.y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      if (s.strokeWidth > 0) ctx.stroke();
      break;
    }
    case 'bezier':
      ctx.moveTo(s.x, s.y + s.height);
      ctx.bezierCurveTo(s.x + s.width * 0.3, s.y, s.x + s.width * 0.7, s.y + s.height * 1.1, s.x + s.width, s.y);
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    case 'path':
      if (s.svgPath && typeof Path2D !== 'undefined') {
        const p2d = new Path2D(s.svgPath);
        ctx.translate(s.x, s.y);
        ctx.fill(p2d);
        if (s.strokeWidth > 0) ctx.stroke(p2d);
      }
      break;
    case 'text':
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.fillText(s.textContent, s.x, s.y);
      break;
  }

  if (shapeNode.textContent && (s.shapeKind === 'rect' || s.shapeKind === 'rounded_rect' || s.shapeKind === 'circle')) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.textContent, cx, cy);
  }
  ctx.restore();
}

function drawUserStroke(ctx: CanvasRenderingContext2D, stroke: UserStroke2D, bgHex: string): void {
  if (!stroke.points.length) return;
  ctx.save();
  ctx.strokeStyle = stroke.tool === 'eraser' ? bgHex : stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.tool === 'eraser' ? stroke.width * 3 : stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const p0 = stroke.points[0];
  const pEnd = stroke.points[stroke.points.length - 1];
  ctx.beginPath();
  if (stroke.tool === 'pen' || stroke.tool === 'eraser') {
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    ctx.stroke();
  } else if (stroke.tool === 'line') {
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();
  } else if (stroke.tool === 'rect') {
    ctx.strokeRect(p0.x, p0.y, pEnd.x - p0.x, pEnd.y - p0.y);
  } else if (stroke.tool === 'circle') {
    const r = Math.hypot(pEnd.x - p0.x, pEnd.y - p0.y);
    ctx.arc(p0.x, p0.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export interface MountGraphicsOptions {
  compact?: boolean;
  onUserDraw?: () => void;
  onUserOrbit?: () => void;
}

export function mountCanvas2DControl(
  hostEl: HTMLElement,
  node: Canvas2DNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: MountGraphicsOptions = {}
): void {
  hostEl.className = 'gfx-viewport-host gfx-canvas2d-host';
  hostEl.innerHTML = '';

  const width = Math.max(180, node.widthPx || 460);
  const height = Math.max(120, node.heightPx || 260);
  const bgHex = node.bgHex || '#0f172a';

  // Evaluate complete 2D node-graph: main-program DrawCmd2D chains, DrawGroup2D loops/sub-programs,
  // DrawingContext (JSON + script + subGraph + wired cmds), SubProgram 2D graphs, and Shape2D nodes!
  const evaluated = evaluateCanvas2DGraph(node, graph, env);

  let activeTool: Canvas2DTool = node.activeTool || 'pen';
  let brushColor = node.brushColor || '#38bdf8';
  let brushWidth = node.brushWidth || 3;
  const strokes = canvasStrokeStore.get(node.id) ?? [];
  canvasStrokeStore.set(node.id, strokes);

  if (node.interactiveDraw && !opts.compact) {
    const bar = document.createElement('div');
    bar.className = 'gfx-toolbar';

    const badge = document.createElement('span');
    badge.className = 'gfx-badge gfx-badge-2d';
    const subCount = evaluated.drawContextCount + evaluated.drawGroupCount + evaluated.subProgramCount;
    badge.textContent = `2D Canvas • ${evaluated.ops.length} ops • ${evaluated.shapes.length} shapes${subCount > 0 ? ` • ${subCount} prog` : ''}`;
    bar.appendChild(badge);

    const tools: Array<{ id: Canvas2DTool; label: string }> = [
      { id: 'pen', label: '✏ Pen' },
      { id: 'rect', label: '▭ Rect' },
      { id: 'circle', label: '◯ Circle' },
      { id: 'line', label: '╱ Line' },
      { id: 'eraser', label: '⌫ Erase' }
    ];
    const toolBtns: HTMLButtonElement[] = [];
    for (const t of tools) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gfx-tool-btn${activeTool === t.id ? ' active' : ''}`;
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        activeTool = t.id;
        toolBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
      toolBtns.push(btn);
      bar.appendChild(btn);
    }

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'gfx-color-input';
    colorInput.value = brushColor;
    colorInput.title = 'Brush color';
    colorInput.addEventListener('input', () => {
      brushColor = colorInput.value;
    });
    bar.appendChild(colorInput);

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'gfx-tool-btn';
    undoBtn.textContent = '↶ Undo';
    undoBtn.addEventListener('click', () => {
      strokes.pop();
      redraw();
    });
    bar.appendChild(undoBtn);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'gfx-tool-btn';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
      strokes.length = 0;
      redraw();
    });
    bar.appendChild(clearBtn);

    const pngBtn = document.createElement('button');
    pngBtn.type = 'button';
    pngBtn.className = 'gfx-tool-btn';
    pngBtn.textContent = '⬇ PNG';
    pngBtn.addEventListener('click', () => {
      try {
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `${node.name || 'canvas-2d'}.png`;
        a.click();
      } catch {
        // Ignore security error in headless sandbox
      }
    });
    bar.appendChild(pngBtn);

    hostEl.appendChild(bar);
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'gfx-canvas-surface';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', node.ariaLabel || node.name || '2D Drawing Canvas');
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = '100%';
  canvas.style.maxWidth = `${width}px`;
  canvas.style.aspectRatio = `${width} / ${height}`;
  canvas.style.background = bgHex;
  hostEl.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let draftStroke: UserStroke2D | null = null;

  const redraw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, width, height);

    // 1. Optional coordinate grid under drawing ops if no full-bleed gradient background
    const hasBgGrad = evaluated.ops.some((o) => o.op === 'setGradient' || o.op === 'setRadialGradient');
    const drawGrid = () => {
      if (!node.showGrid) return;
      const step = Math.max(8, node.gridStepPx || 24);
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = step; gx < width; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = step; gy < height; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }
      ctx.restore();
    };

    if (!hasBgGrad) drawGrid();

    // 2. Execute evaluated DrawingContext / DrawCmd2D / DrawGroup2D / SubProgram ops
    ctx.save();
    for (const op of evaluated.ops) {
      executeDrawOp(ctx, op, width, height);
    }
    ctx.restore();

    if (hasBgGrad) drawGrid();

    // 3. Declarative Shape2D nodes
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const sh of evaluated.shapes) {
      drawShape2D(ctx, sh, env);
    }

    // 4. Interactive User Drawn Strokes
    for (const st of strokes) {
      drawUserStroke(ctx, st, bgHex);
    }
    if (draftStroke) {
      drawUserStroke(ctx, draftStroke, bgHex);
    }
  };

  redraw();

  if (node.interactiveDraw) {
    const toCanvasPt = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * width,
        y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * height
      };
    };

    canvas.style.cursor = 'crosshair';
    canvas.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      canvas.setPointerCapture(ev.pointerId);
      const pt = toCanvasPt(ev);
      draftStroke = { tool: activeTool, color: brushColor, width: brushWidth, points: [pt] };
      redraw();
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!draftStroke) return;
      ev.stopPropagation();
      const pt = toCanvasPt(ev);
      if (draftStroke.tool === 'pen' || draftStroke.tool === 'eraser') {
        draftStroke.points.push(pt);
      } else {
        draftStroke.points = [draftStroke.points[0], pt];
      }
      redraw();
    });
    const finishStroke = () => {
      if (!draftStroke) return;
      strokes.push(draftStroke);
      draftStroke = null;
      redraw();
      opts.onUserDraw?.();
    };
    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
  }
}

/* =========================================================================
 * HARDWARE-ACCELERATED WEBGL / WEBGL2 3D VIEWPORT + 2D SOFTWARE FALLBACK
 * ========================================================================= */

type Mat4 = Float32Array;

function mat4Identity(): Mat4 {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function mat4Mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function mat4Perspective(fovRad: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function mat4Ortho(halfH: number, aspect: number, near: number, far: number): Mat4 {
  const halfW = halfH * aspect;
  const m = new Float32Array(16);
  m[0] = 1 / halfW;
  m[5] = 1 / halfH;
  m[10] = -2 / (far - near);
  m[14] = -(far + near) / (far - near);
  m[15] = 1;
  return m;
}

function mat4LookAt(eye: [number, number, number], target: [number, number, number], up: [number, number, number]): Mat4 {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const m = mat4Identity();
  m[0] = xx; m[4] = xy; m[8] = xz; m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[1] = yx; m[5] = yy; m[9] = yz; m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[2] = zx; m[6] = zy; m[10] = zz; m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  return m;
}

const VERT_SRC = `
attribute vec3 aPos;
attribute vec3 aNorm;
uniform mat4 uMVP;
uniform mat4 uModel;
varying vec3 vNorm;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vNorm = normalize(mat3(uModel) * aNorm);
  gl_Position = uMVP * vec4(aPos, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec3 vNorm;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
uniform vec3 uColor;
uniform vec3 uColor2;
uniform vec3 uEmissive;
uniform vec3 uAmbient;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uRimDir;
uniform vec3 uRimColor;
uniform vec3 uEyePos;
uniform float uRoughness;
uniform float uMetallic;
uniform float uUnlit;
uniform float uPattern;
uniform float uPatternScale;
uniform float uOpacity;

vec3 computePatternColor(vec3 baseCol, vec3 altCol, vec3 p, float pat, float sc, float fresnel) {
  if (pat < 0.5) return baseCol;
  if (pat < 1.5) {
    float c = mod(floor(p.x * sc) + floor(p.y * sc) + floor(p.z * sc), 2.0);
    return mix(baseCol, altCol, step(0.5, c));
  }
  if (pat < 2.5) {
    float s = step(0.5, fract((p.y + p.x * 0.35) * sc));
    return mix(baseCol, altCol, s);
  }
  if (pat < 3.5) {
    vec3 g = abs(fract(p * sc - 0.5) - 0.5);
    float line = 1.0 - smoothstep(0.04, 0.09, min(g.x, min(g.y, g.z)));
    return mix(baseCol, altCol, line);
  }
  if (pat < 4.5) {
    float w = 0.5 + 0.5 * sin(p.x * sc * 2.1 + sin(p.y * sc * 1.9) + cos(p.z * sc * 2.3));
    return mix(baseCol, altCol, w);
  }
  return mix(baseCol, altCol, clamp(fresnel * 1.4, 0.0, 1.0));
}

void main() {
  if (uUnlit > 0.5) {
    gl_FragColor = vec4(uColor, uOpacity);
    return;
  }
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uEyePos - vWorldPos);
  vec3 L1 = normalize(uKeyDir);
  vec3 L2 = normalize(uRimDir);

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0) * 0.45;
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 surfCol = computePatternColor(uColor, uColor2, vLocalPos, uPattern, max(0.5, uPatternScale), fresnel);

  vec3 H1 = normalize(L1 + V);
  float shininess = mix(96.0, 8.0, clamp(uRoughness, 0.05, 1.0));
  float spec = pow(max(dot(N, H1), 0.0), shininess) * mix(0.28, 0.88, clamp(uMetallic, 0.0, 1.0));

  vec3 col = uAmbient * surfCol
           + surfCol * uKeyColor * diff1
           + surfCol * uRimColor * diff2
           + mix(vec3(1.0), surfCol, uMetallic) * spec
           + uRimColor * fresnel * (0.2 + 0.4 * uMetallic) * 0.45
           + uEmissive * 0.35;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
}
`;

interface PreparedModel3D {
  instance: EvaluatedModel3DInstance;
  mesh: Mesh3DGeometry;
  worldMat: Float32Array;
  material: EvaluatedMaterial3D;
  posBuf?: WebGLBuffer | null;
  normBuf?: WebGLBuffer | null;
  idxBuf?: WebGLBuffer | null;
  wireIdxBuf?: WebGLBuffer | null;
  wireCount?: number;
}

function buildWireframeIndices(indices: number[]): Uint16Array {
  const out: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    out.push(a, b, b, c, c, a);
  }
  return new Uint16Array(out);
}

function buildGridLines(extent = 3, step = 0.5): Float32Array {
  const pts: number[] = [];
  for (let i = -extent; i <= extent + 0.001; i += step) {
    pts.push(i, -1.25, -extent, i, -1.25, extent);
    pts.push(-extent, -1.25, i, extent, -1.25, i);
  }
  return new Float32Array(pts);
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function render2DSoftwareFallback(
  canvas: HTMLCanvasElement,
  models: PreparedModel3D[],
  bgHex: string,
  cam: OrbitCameraState,
  target: [number, number, number],
  fovDeg: number,
  width: number,
  height: number,
  dpr: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  const yaw = (cam.yawDeg * Math.PI) / 180;
  const pitch = (cam.pitchDeg * Math.PI) / 180;
  const eye: [number, number, number] = [
    target[0] + cam.dist * Math.cos(pitch) * Math.sin(yaw),
    target[1] + cam.dist * Math.sin(pitch),
    target[2] + cam.dist * Math.cos(pitch) * Math.cos(yaw)
  ];
  const view = mat4LookAt(eye, target, [0, 1, 0]);
  const proj = mat4Perspective((fovDeg * Math.PI) / 180, width / height, 0.1, 100);
  const vp = mat4Mul(proj, view);

  const tris: Array<{ z: number; pts: Array<[number, number]>; fill: string; stroke: string }> = [];
  const lightDir = [0.55, 0.72, 0.42];

  for (const pm of models) {
    const mvp = mat4Mul(vp, pm.worldMat);
    const [r0, g0, b0] = hexToRgb01(pm.material.colorHex);
    const pos = pm.mesh.positions;
    const norm = pm.mesh.normals;
    const idx = pm.mesh.indices;

    const project = (vx: number, vy: number, vz: number): [number, number, number] => {
      const x = mvp[0] * vx + mvp[4] * vy + mvp[8] * vz + mvp[12];
      const y = mvp[1] * vx + mvp[5] * vy + mvp[9] * vz + mvp[13];
      const z = mvp[2] * vx + mvp[6] * vy + mvp[10] * vz + mvp[14];
      const w = mvp[3] * vx + mvp[7] * vy + mvp[11] * vz + mvp[15] || 1;
      return [((x / w) * 0.5 + 0.5) * width, (0.5 - (y / w) * 0.5) * height, z / w];
    };

    for (let i = 0; i < idx.length; i += 3) {
      const i0 = idx[i] * 3, i1 = idx[i + 1] * 3, i2 = idx[i + 2] * 3;
      const p0 = project(pos[i0], pos[i0 + 1], pos[i0 + 2]);
      const p1 = project(pos[i1], pos[i1 + 1], pos[i1 + 2]);
      const p2 = project(pos[i2], pos[i2 + 1], pos[i2 + 2]);
      const nx = norm[i0], ny = norm[i0 + 1], nz = norm[i0 + 2];
      const ndotl = Math.max(0.18, Math.min(1, nx * lightDir[0] + ny * lightDir[1] + nz * lightDir[2] + 0.28));
      const fill = `rgb(${Math.round(r0 * ndotl * 255)}, ${Math.round(g0 * ndotl * 255)}, ${Math.round(b0 * ndotl * 255)})`;
      tris.push({
        z: (p0[2] + p1[2] + p2[2]) / 3,
        pts: [[p0[0], p0[1]], [p1[0], p1[1]], [p2[0], p2[1]]],
        fill,
        stroke: pm.material.colorHex || '#38bdf8'
      });
    }
  }

  tris.sort((a, b) => b.z - a.z);
  for (const tr of tris) {
    ctx.beginPath();
    ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
    ctx.lineTo(tr.pts[1][0], tr.pts[1][1]);
    ctx.lineTo(tr.pts[2][0], tr.pts[2][1]);
    ctx.closePath();
    if (!cam.wireframe) {
      ctx.fillStyle = tr.fill;
      ctx.fill();
    } else {
      ctx.strokeStyle = tr.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

export function mountViewport3DControl(
  hostEl: HTMLElement,
  node: Viewport3DNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: MountGraphicsOptions = {}
): void {
  hostEl.className = 'gfx-viewport-host gfx-viewport3d-host';
  hostEl.innerHTML = '';

  const width = Math.max(200, node.widthPx || 460);
  const height = Math.max(150, node.heightPx || 280);
  const bgHex = node.bgHex || '#0b1120';

  // Evaluate complete 3D scene graph: Model3D, Light3D, Transform3D hierarchies/arrays/subGraphs,
  // Material3D overrides, Camera3D reactive cameras, and wired SubProgram 3D assemblies!
  const evaluatedScene = evaluateScene3DGraph(node, graph, env);

  const fallbackCube: Model3DNode = {
    id: 'default_cube',
    category: 'design',
    kind: 'model_3d',
    name: 'DefaultCube',
    primitive: 'cube',
    posXExpr: '0',
    posYExpr: '0',
    posZExpr: '0',
    rotXExpr: '18',
    rotYExpr: '32',
    rotZExpr: '0',
    scaleExpr: '1',
    segments: 16,
    objSource: '',
    material: { colorHex: '#38bdf8', metallic: 0.35, roughness: 0.3, emissiveHex: '#0f172a' },
    x: 0,
    y: 0
  };

  const instances: EvaluatedModel3DInstance[] =
    evaluatedScene.models.length > 0
      ? evaluatedScene.models
      : [
          {
            instanceKey: 'default_cube',
            node: fallbackCube,
            transform: { posX: 0, posY: 0, posZ: 0, rotXDeg: 18, rotYDeg: 32, rotZDeg: 0, scale: 1 },
            worldMatrix: composeMat4TRS(0, 0, 0, 18, 32, 0, 1),
            material: resolveMaterial3D(fallbackCube.material)
          }
        ];

  const meshCache = new Map<string, Mesh3DGeometry>();
  const preparedModels: PreparedModel3D[] = instances.map((inst) => {
    const cacheKey = `${inst.node.primitive}:${inst.node.segments || 24}:${inst.node.objSource || ''}`;
    let mesh = meshCache.get(cacheKey);
    if (!mesh) {
      mesh = buildProceduralMesh3D(inst.node.primitive, inst.node.segments || 24, inst.node.objSource);
      meshCache.set(cacheKey, mesh);
    }
    return {
      instance: inst,
      mesh,
      worldMat: new Float32Array(inst.worldMatrix),
      material: inst.material
    };
  });

  const totalTriangles = preparedModels.reduce((acc, m) => acc + m.mesh.triangleCount, 0);

  // Derive initial orbit pose from wired Camera3D if present
  const wiredCam = evaluatedScene.camera;
  let defaultYaw = node.cameraYawDeg ?? 32;
  let defaultPitch = node.cameraPitchDeg ?? 20;
  let defaultDist = Math.max(1.5, node.cameraDist ?? 4.6);
  const camTarget: [number, number, number] = wiredCam ? wiredCam.target : [0, 0, 0];
  const camMode = wiredCam?.cameraMode || node.cameraMode || 'perspective';
  const camFov = wiredCam?.fovDeg ?? node.fovDeg ?? 45;
  const camNear = wiredCam?.near ?? 0.1;
  const camFar = wiredCam?.far ?? 120;

  if (wiredCam) {
    const dx = wiredCam.eye[0] - camTarget[0];
    const dy = wiredCam.eye[1] - camTarget[1];
    const dz = wiredCam.eye[2] - camTarget[2];
    defaultDist = Math.max(1.5, Math.hypot(dx, dy, dz));
    defaultYaw = (Math.atan2(dx, dz) * 180) / Math.PI;
    defaultPitch = (Math.asin(Math.max(-0.98, Math.min(0.98, dy / defaultDist))) * 180) / Math.PI;
  }

  const camState: OrbitCameraState = viewportCameraStore.get(node.id) ?? {
    yawDeg: defaultYaw,
    pitchDeg: defaultPitch,
    dist: defaultDist,
    wireframe: Boolean(node.wireframe || node.shading === 'wireframe'),
    autoRotate: Boolean(node.autoRotate)
  };
  viewportCameraStore.set(node.id, camState);

  const canvas = document.createElement('canvas');
  canvas.className = 'gfx-canvas-surface gfx-webgl-surface';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', node.ariaLabel || node.name || 'Interactive 3D WebGL Viewport');
  canvas.tabIndex = 0;
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = '100%';
  canvas.style.maxWidth = `${width}px`;
  canvas.style.aspectRatio = `${width} / ${height}`;
  canvas.style.background = bgHex;

  let gl: WebGLRenderingContext | null = null;
  let rendererLabel = '2D-3D';
  try {
    if (node.renderer !== 'webgl') {
      gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true }) as WebGLRenderingContext | null;
      if (gl) rendererLabel = 'WebGL2';
    }
    if (!gl) {
      gl = (canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true }) ||
        canvas.getContext('experimental-webgl', { antialias: true, preserveDrawingBuffer: true })) as WebGLRenderingContext | null;
      if (gl) rendererLabel = 'WebGL';
    }
  } catch {
    gl = null;
  }

  if (!opts.compact) {
    const bar = document.createElement('div');
    bar.className = 'gfx-toolbar';

    const badge = document.createElement('span');
    badge.className = 'gfx-badge gfx-badge-3d';
    const xformTag = evaluatedScene.transformCount > 0 ? ` • ${evaluatedScene.transformCount} xform` : '';
    badge.textContent = `${rendererLabel} • ${preparedModels.length} inst • ${totalTriangles} tris${xformTag}`;
    bar.appendChild(badge);

    const wireBtn = document.createElement('button');
    wireBtn.type = 'button';
    wireBtn.className = `gfx-tool-btn${camState.wireframe ? ' active' : ''}`;
    wireBtn.textContent = 'Wireframe';
    wireBtn.addEventListener('click', () => {
      camState.wireframe = !camState.wireframe;
      wireBtn.classList.toggle('active', camState.wireframe);
      renderOnce();
    });
    bar.appendChild(wireBtn);

    const spinBtn = document.createElement('button');
    spinBtn.type = 'button';
    spinBtn.className = `gfx-tool-btn${camState.autoRotate ? ' active' : ''}`;
    spinBtn.textContent = 'Auto-Spin';
    spinBtn.addEventListener('click', () => {
      camState.autoRotate = !camState.autoRotate;
      spinBtn.classList.toggle('active', camState.autoRotate);
      scheduleLoop();
    });
    bar.appendChild(spinBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'gfx-tool-btn';
    resetBtn.textContent = 'Reset Cam';
    resetBtn.addEventListener('click', () => {
      camState.yawDeg = defaultYaw;
      camState.pitchDeg = defaultPitch;
      camState.dist = defaultDist;
      renderOnce();
    });
    bar.appendChild(resetBtn);

    hostEl.appendChild(bar);
  }

  hostEl.appendChild(canvas);

  let program: WebGLProgram | null = null;
  let aPosLoc = -1, aNormLoc = -1;
  let uMVPLoc: WebGLUniformLocation | null = null;
  let uModelLoc: WebGLUniformLocation | null = null;
  let uColorLoc: WebGLUniformLocation | null = null;
  let uColor2Loc: WebGLUniformLocation | null = null;
  let uEmissiveLoc: WebGLUniformLocation | null = null;
  let uAmbientLoc: WebGLUniformLocation | null = null;
  let uKeyDirLoc: WebGLUniformLocation | null = null;
  let uKeyColorLoc: WebGLUniformLocation | null = null;
  let uRimDirLoc: WebGLUniformLocation | null = null;
  let uRimColorLoc: WebGLUniformLocation | null = null;
  let uEyePosLoc: WebGLUniformLocation | null = null;
  let uRoughnessLoc: WebGLUniformLocation | null = null;
  let uMetallicLoc: WebGLUniformLocation | null = null;
  let uUnlitLoc: WebGLUniformLocation | null = null;
  let uPatternLoc: WebGLUniformLocation | null = null;
  let uPatternScaleLoc: WebGLUniformLocation | null = null;
  let uOpacityLoc: WebGLUniformLocation | null = null;
  let gridBuf: WebGLBuffer | null = null;
  let gridVertCount = 0;
  let axisBuf: WebGLBuffer | null = null;

  if (gl) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (vs && fs) {
      program = gl.createProgram();
      if (program) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.deleteProgram(program);
          program = null;
        }
      }
    }
    if (program) {
      aPosLoc = gl.getAttribLocation(program, 'aPos');
      aNormLoc = gl.getAttribLocation(program, 'aNorm');
      uMVPLoc = gl.getUniformLocation(program, 'uMVP');
      uModelLoc = gl.getUniformLocation(program, 'uModel');
      uColorLoc = gl.getUniformLocation(program, 'uColor');
      uColor2Loc = gl.getUniformLocation(program, 'uColor2');
      uEmissiveLoc = gl.getUniformLocation(program, 'uEmissive');
      uAmbientLoc = gl.getUniformLocation(program, 'uAmbient');
      uKeyDirLoc = gl.getUniformLocation(program, 'uKeyDir');
      uKeyColorLoc = gl.getUniformLocation(program, 'uKeyColor');
      uRimDirLoc = gl.getUniformLocation(program, 'uRimDir');
      uRimColorLoc = gl.getUniformLocation(program, 'uRimColor');
      uEyePosLoc = gl.getUniformLocation(program, 'uEyePos');
      uRoughnessLoc = gl.getUniformLocation(program, 'uRoughness');
      uMetallicLoc = gl.getUniformLocation(program, 'uMetallic');
      uUnlitLoc = gl.getUniformLocation(program, 'uUnlit');
      uPatternLoc = gl.getUniformLocation(program, 'uPattern');
      uPatternScaleLoc = gl.getUniformLocation(program, 'uPatternScale');
      uOpacityLoc = gl.getUniformLocation(program, 'uOpacity');

      for (const pm of preparedModels) {
        pm.posBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, pm.posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pm.mesh.positions), gl.STATIC_DRAW);

        pm.normBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, pm.normBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pm.mesh.normals), gl.STATIC_DRAW);

        pm.idxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pm.idxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(pm.mesh.indices), gl.STATIC_DRAW);

        const wireIndices = buildWireframeIndices(pm.mesh.indices);
        pm.wireIdxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pm.wireIdxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wireIndices, gl.STATIC_DRAW);
        pm.wireCount = wireIndices.length;
      }

      const gridData = buildGridLines(3, 0.6);
      gridBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
      gl.bufferData(gl.ARRAY_BUFFER, gridData, gl.STATIC_DRAW);
      gridVertCount = gridData.length / 3;

      axisBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, axisBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([
          0, 0, 0, 1.5, 0, 0,
          0, 0, 0, 0, 1.5, 0,
          0, 0, 0, 0, 0, 1.5
        ]),
        gl.STATIC_DRAW
      );
    }
  }

  const evalLights = evaluatedScene.lights;
  const keyLight = evalLights.find((l) => l.lightKind === 'directional') || evalLights[0];
  const rimLight = evalLights.find((l) => l.lightKind === 'point') || evalLights[1];
  const ambLight = evalLights.find((l) => l.lightKind === 'ambient' || l.lightKind === 'hemisphere');
  const ambRgb = hexToRgb01(ambLight?.colorHex || node.ambientLightHex, [0.4, 0.45, 0.55]);
  const ambInt = ambLight?.intensity ?? node.ambientIntensity ?? 0.35;
  const keyRgb = hexToRgb01(keyLight?.colorHex || node.keyLightHex, [1, 0.98, 0.94]);
  const keyInt = keyLight?.intensity ?? 1.25;
  const keyPos: [number, number, number] = keyLight
    ? [keyLight.posX, keyLight.posY, keyLight.posZ]
    : node.keyLightPos || [4, 6, 5];
  const rimRgb = hexToRgb01(rimLight?.colorHex || '#38bdf8', [0.22, 0.74, 0.97]);
  const rimInt = rimLight?.intensity ?? 0.85;
  const rimPos: [number, number, number] = rimLight ? [rimLight.posX, rimLight.posY, rimLight.posZ] : [-4, 3, -3];
  const bgRgb = hexToRgb01(bgHex, [0.04, 0.07, 0.13]);

  const renderOnce = () => {
    if (!gl || !program) {
      render2DSoftwareFallback(canvas, preparedModels, bgHex, camState, camTarget, camFov, width, height, dpr);
      return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(bgRgb[0], bgRgb[1], bgRgb[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);

    const yaw = (camState.yawDeg * Math.PI) / 180;
    const pitch = Math.max(-1.42, Math.min(1.42, (camState.pitchDeg * Math.PI) / 180));
    const eye: [number, number, number] = [
      camTarget[0] + camState.dist * Math.cos(pitch) * Math.sin(yaw),
      camTarget[1] + camState.dist * Math.sin(pitch),
      camTarget[2] + camState.dist * Math.cos(pitch) * Math.cos(yaw)
    ];

    const aspect = width / height;
    const proj =
      camMode === 'orthographic'
        ? mat4Ortho(camState.dist * 0.48, aspect, camNear, camFar)
        : mat4Perspective((camFov * Math.PI) / 180, aspect, camNear, camFar);
    const view = mat4LookAt(eye, camTarget, [0, 1, 0]);
    const vp = mat4Mul(proj, view);

    gl.uniform3f(uAmbientLoc, ambRgb[0] * ambInt, ambRgb[1] * ambInt, ambRgb[2] * ambInt);
    gl.uniform3f(uKeyDirLoc, keyPos[0], keyPos[1], keyPos[2]);
    gl.uniform3f(uKeyColorLoc, keyRgb[0] * keyInt, keyRgb[1] * keyInt, keyRgb[2] * keyInt);
    gl.uniform3f(uRimDirLoc, rimPos[0], rimPos[1], rimPos[2]);
    gl.uniform3f(uRimColorLoc, rimRgb[0] * rimInt, rimRgb[1] * rimInt, rimRgb[2] * rimInt);
    gl.uniform3f(uEyePosLoc, eye[0], eye[1], eye[2]);
    gl.uniform1f(uOpacityLoc, 1.0);

    // Ground grid
    if (node.showGrid && gridBuf && aPosLoc >= 0) {
      const idMat = mat4Identity();
      gl.uniformMatrix4fv(uModelLoc, false, idMat);
      gl.uniformMatrix4fv(uMVPLoc, false, vp);
      gl.uniform1f(uUnlitLoc, 1.0);
      gl.uniform3f(uColorLoc, 0.22, 0.3, 0.42);
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
      gl.enableVertexAttribArray(aPosLoc);
      gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);
      if (aNormLoc >= 0) gl.disableVertexAttribArray(aNormLoc);
      gl.drawArrays(gl.LINES, 0, gridVertCount);
    }

    // 3D XYZ Axis Gizmo
    if (node.showAxes && axisBuf && aPosLoc >= 0) {
      const idMat = mat4Identity();
      gl.uniformMatrix4fv(uModelLoc, false, idMat);
      gl.uniformMatrix4fv(uMVPLoc, false, vp);
      gl.uniform1f(uUnlitLoc, 1.0);
      gl.bindBuffer(gl.ARRAY_BUFFER, axisBuf);
      gl.enableVertexAttribArray(aPosLoc);
      gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);
      if (aNormLoc >= 0) gl.disableVertexAttribArray(aNormLoc);
      gl.uniform3f(uColorLoc, 0.96, 0.28, 0.38);
      gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform3f(uColorLoc, 0.2, 0.85, 0.52);
      gl.drawArrays(gl.LINES, 2, 2);
      gl.uniform3f(uColorLoc, 0.22, 0.68, 0.98);
      gl.drawArrays(gl.LINES, 4, 2);
    }

    // Draw Models (pre-composed Transform3D hierarchies + instanced arrays + procedural shader patterns)
    gl.uniform1f(uUnlitLoc, 0.0);
    for (const pm of preparedModels) {
      if (!pm.posBuf || !pm.normBuf || !pm.idxBuf) continue;
      const mvp = mat4Mul(vp, pm.worldMat);
      const col = hexToRgb01(pm.material.colorHex, [0.22, 0.74, 0.97]);
      const col2 = hexToRgb01(pm.material.secondaryColorHex, [0.12, 0.16, 0.28]);
      const em = hexToRgb01(pm.material.emissiveHex, [0.05, 0.08, 0.16]);

      gl.uniformMatrix4fv(uModelLoc, false, pm.worldMat);
      gl.uniformMatrix4fv(uMVPLoc, false, mvp);
      gl.uniform3f(uColorLoc, col[0], col[1], col[2]);
      gl.uniform3f(uColor2Loc, col2[0], col2[1], col2[2]);
      gl.uniform3f(uEmissiveLoc, em[0], em[1], em[2]);
      gl.uniform1f(uRoughnessLoc, pm.material.roughness);
      gl.uniform1f(uMetallicLoc, pm.material.metallic);
      gl.uniform1f(uPatternLoc, patternToUniform(pm.material.pattern));
      gl.uniform1f(uPatternScaleLoc, pm.material.patternScale);
      gl.uniform1f(uOpacityLoc, pm.material.opacity);

      gl.bindBuffer(gl.ARRAY_BUFFER, pm.posBuf);
      gl.enableVertexAttribArray(aPosLoc);
      gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);

      if (aNormLoc >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, pm.normBuf);
        gl.enableVertexAttribArray(aNormLoc);
        gl.vertexAttribPointer(aNormLoc, 3, gl.FLOAT, false, 0, 0);
      }

      if ((camState.wireframe || pm.material.wireframe) && pm.wireIdxBuf && pm.wireCount) {
        gl.uniform1f(uUnlitLoc, 1.0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pm.wireIdxBuf);
        gl.drawElements(gl.LINES, pm.wireCount, gl.UNSIGNED_SHORT, 0);
        gl.uniform1f(uUnlitLoc, 0.0);
      } else {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pm.idxBuf);
        gl.drawElements(gl.TRIANGLES, pm.mesh.indices.length, gl.UNSIGNED_SHORT, 0);
      }
    }
  };

  renderOnce();

  let rafId = 0;
  let lastTs = 0;
  let isVisible = true;
  let isDragging = false;

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = (ts: number) => {
    rafId = 0;
    if (!hostEl.isConnected) {
      cleanupVisibility();
      return;
    }
    if (!isVisible || !camState.autoRotate) return;
    if (lastTs === 0) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (!isDragging) {
      camState.yawDeg = (camState.yawDeg + dt * (node.autoRotateSpeed || 22)) % 360;
      renderOnce();
    }
    rafId = requestAnimationFrame(tick);
  };

  const scheduleLoop = () => {
    if (camState.autoRotate && isVisible && hostEl.isConnected && !rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    } else if (!camState.autoRotate || !isVisible) {
      stopLoop();
    }
  };

  const cleanupVisibility = attachVisibilityPauseController(hostEl, (vis) => {
    isVisible = vis;
    if (vis) {
      renderOnce();
      scheduleLoop();
    } else {
      stopLoop();
    }
  });

  if (camState.autoRotate && !opts.compact) {
    scheduleLoop();
  }

  if (node.enableOrbit) {
    let lastX = 0, lastY = 0;
    canvas.style.cursor = 'grab';

    canvas.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      isDragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!isDragging) return;
      ev.stopPropagation();
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      camState.yawDeg = (camState.yawDeg - dx * 0.65) % 360;
      camState.pitchDeg = Math.max(-80, Math.min(80, camState.pitchDeg + dy * 0.55));
      renderOnce();
    });
    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      canvas.style.cursor = 'grab';
      opts.onUserOrbit?.();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener(
      'wheel',
      (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        camState.dist = Math.max(1.6, Math.min(18, camState.dist + ev.deltaY * 0.006));
        renderOnce();
      },
      { passive: false }
    );

    canvas.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowLeft') { camState.yawDeg -= 10; ev.preventDefault(); renderOnce(); }
      else if (ev.key === 'ArrowRight') { camState.yawDeg += 10; ev.preventDefault(); renderOnce(); }
      else if (ev.key === 'ArrowUp') { camState.pitchDeg = Math.min(80, camState.pitchDeg + 8); ev.preventDefault(); renderOnce(); }
      else if (ev.key === 'ArrowDown') { camState.pitchDeg = Math.max(-80, camState.pitchDeg - 8); ev.preventDefault(); renderOnce(); }
      else if (ev.key === '+' || ev.key === '=') { camState.dist = Math.max(1.6, camState.dist - 0.4); ev.preventDefault(); renderOnce(); }
      else if (ev.key === '-') { camState.dist = Math.min(18, camState.dist + 0.4); ev.preventDefault(); renderOnce(); }
      else if (ev.key.toLowerCase() === 'w') { camState.wireframe = !camState.wireframe; renderOnce(); }
      else if (ev.key === ' ') { camState.autoRotate = !camState.autoRotate; ev.preventDefault(); scheduleLoop(); }
    });
  }
}
