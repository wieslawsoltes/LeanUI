import { ExprEngine } from '../expr/index.js';
import type {
  Camera3DNode,
  Canvas2DNode,
  DrawCmd2DNode,
  DrawCommandDef,
  DrawCompositeOp,
  DrawGroup2DNode,
  DrawingContextNode,
  GraphEdge,
  GraphNode,
  Light3DNode,
  Material3DDef,
  Material3DNode,
  Material3DPattern,
  Model3DNode,
  Model3DPrimitive,
  RuntimeStateMap,
  Shape2DNode,
  SpecGraph,
  SubProgramNode,
  Transform3DNode,
  Viewport3DNode
} from '../types.js';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Mesh3DGeometry {
  /** Flat array of vertex positions [x0,y0,z0, x1,y1,z1, ...] */
  positions: number[];
  /** Flat array of per-vertex normals [nx0,ny0,nz0, ...] */
  normals: number[];
  /** Triangle vertex indices */
  indices: number[];
  vertexCount: number;
  triangleCount: number;
}

export interface EvaluatedDrawOp {
  op: DrawCommandDef['op'];
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  x2: number;
  y2: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  angle: number;
  startAngle: number;
  endAngle: number;
  sides: number;
  color: string;
  color2: string;
  strokeColor: string;
  lineWidth: number;
  alpha: number;
  lineDash: number[];
  compositeOp: DrawCompositeOp;
  text: string;
  font: string;
  path: string;
  sourceNodeId?: string;
}

export interface EvaluatedCanvas2DScene {
  ops: EvaluatedDrawOp[];
  shapes: Shape2DNode[];
  drawContextCount: number;
  drawCmdNodeCount: number;
  drawGroupCount: number;
  subProgramCount: number;
}

export interface EvaluatedCamera3D {
  nodeId?: string;
  cameraMode: 'perspective' | 'orthographic';
  fovDeg: number;
  eye: [number, number, number];
  target: [number, number, number];
  near: number;
  far: number;
}

export interface EvaluatedMaterial3D {
  colorHex: string;
  secondaryColorHex: string;
  metallic: number;
  roughness: number;
  emissiveHex: string;
  opacity: number;
  wireframe: boolean;
  doubleSided: boolean;
  pattern: Material3DPattern;
  patternScale: number;
}

export interface EvaluatedModel3DInstance {
  instanceKey: string;
  node: Model3DNode;
  transform: {
    posX: number;
    posY: number;
    posZ: number;
    rotXDeg: number;
    rotYDeg: number;
    rotZDeg: number;
    scale: number;
  };
  /** Pre-composed column-major 4×4 world transform matrix (parent Transform3D stack × local TRS). */
  worldMatrix: number[];
  material: EvaluatedMaterial3D;
}

export interface EvaluatedLight3D {
  nodeId?: string;
  lightKind: Light3DNode['lightKind'];
  colorHex: string;
  intensity: number;
  posX: number;
  posY: number;
  posZ: number;
}

export interface EvaluatedScene3D {
  models: EvaluatedModel3DInstance[];
  lights: EvaluatedLight3D[];
  camera: EvaluatedCamera3D | null;
  transformCount: number;
  subProgramCount: number;
}

/* =========================================================================
 * PURE SAFE FLOATING-POINT & TRIG EXPRESSION EVALUATOR FOR 2D / 3D GRAPHICS
 * ========================================================================= */

type MathToken =
  | { kind: 'num'; v: number }
  | { kind: 'id'; v: string }
  | { kind: 'op'; v: string };

function tokenizeGraphicsExpr(input: string): MathToken[] | null {
  const out: MathToken[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      let dots = 0;
      while (j < input.length && /[0-9.]/.test(input[j])) {
        if (input[j] === '.') dots++;
        j++;
      }
      if (dots > 1) return null;
      const num = Number(input.slice(i, j));
      if (!Number.isFinite(num)) return null;
      out.push({ kind: 'num', v: num });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j++;
      out.push({ kind: 'id', v: input.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/%^(),'.includes(ch)) {
      out.push({ kind: 'op', v: ch });
      i++;
      continue;
    }
    return null;
  }
  return out;
}

function evalGraphicsMathExpr(trimmed: string, env: RuntimeStateMap): number | null {
  const tokens = tokenizeGraphicsExpr(trimmed);
  if (!tokens || tokens.length === 0) return null;
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (peek()?.kind === 'op' && (peek()!.v === '+' || peek()!.v === '-')) {
      const op = consume().v;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parsePow();
    if (left === null) return null;
    while (peek()?.kind === 'op' && (peek()!.v === '*' || peek()!.v === '/' || peek()!.v === '%')) {
      const op = consume().v;
      const right = parsePow();
      if (right === null) return null;
      if (op === '*') left = left * right;
      else if (op === '/') left = right === 0 ? 0 : left / right;
      else left = right === 0 ? 0 : left % right;
    }
    return left;
  };

  const parsePow = (): number | null => {
    const base = parseUnary();
    if (base === null) return null;
    if (peek()?.kind === 'op' && peek()!.v === '^') {
      consume();
      const exp = parsePow();
      if (exp === null) return null;
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number | null => {
    if (peek()?.kind === 'op' && peek()!.v === '-') {
      consume();
      const v = parseUnary();
      return v === null ? null : -v;
    }
    if (peek()?.kind === 'op' && peek()!.v === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const callMathFn = (fn: string, args: number[]): number | null => {
    const a0 = args[0] ?? 0;
    const a1 = args[1] ?? 0;
    const a2 = args[2] ?? 0;
    switch (fn) {
      case 'sin':
        return Math.sin((a0 * Math.PI) / 180);
      case 'cos':
        return Math.cos((a0 * Math.PI) / 180);
      case 'tan':
        return Math.tan((a0 * Math.PI) / 180);
      case 'sinRad':
        return Math.sin(a0);
      case 'cosRad':
        return Math.cos(a0);
      case 'sqrt':
        return Math.sqrt(Math.max(0, a0));
      case 'abs':
        return Math.abs(a0);
      case 'floor':
        return Math.floor(a0);
      case 'ceil':
        return Math.ceil(a0);
      case 'round':
        return Math.round(a0);
      case 'min':
        return Math.min(a0, a1);
      case 'max':
        return Math.max(a0, a1);
      case 'pow':
        return Math.pow(a0, a1);
      case 'clamp':
        return Math.max(a1, Math.min(a2, a0));
      default:
        return null;
    }
  };

  const parsePrimary = (): number | null => {
    const tok = peek();
    if (!tok) return null;
    if (tok.kind === 'num') {
      consume();
      return tok.v;
    }
    if (tok.kind === 'op' && tok.v === '(') {
      consume();
      const inner = parseExpr();
      if (inner === null || peek()?.kind !== 'op' || peek()!.v !== ')') return null;
      consume();
      return inner;
    }
    if (tok.kind === 'id') {
      consume();
      const name = tok.v;
      if (peek()?.kind === 'op' && peek()!.v === '(') {
        consume();
        const args: number[] = [];
        if (!(peek()?.kind === 'op' && peek()!.v === ')')) {
          while (true) {
            const arg = parseExpr();
            if (arg === null) return null;
            args.push(arg);
            if (peek()?.kind === 'op' && peek()!.v === ',') {
              consume();
              continue;
            }
            break;
          }
        }
        if (peek()?.kind !== 'op' || peek()!.v !== ')') return null;
        consume();
        return callMathFn(name, args);
      }
      if (name === 'PI') return Math.PI;
      if (name === 'TAU') return Math.PI * 2;
      const v = env[name];
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (v !== undefined && Number.isFinite(Number(v))) return Number(v);
      return null;
    }
    return null;
  };

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
  return result;
}

export function evalNumericExpr(raw: string | number | undefined, env: RuntimeStateMap, fallback: number): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  if (!raw || !String(raw).trim()) return fallback;
  const trimmed = String(raw).trim();
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);

  // Fast floating-point + trig evaluator (supports sin/cos/tan/sqrt/abs/min/max/clamp/PI + floating division)
  const fastMath = evalGraphicsMathExpr(trimmed, env);
  if (fastMath !== null && Number.isFinite(fastMath)) return fastMath;

  // Fallback to full LeanUI ExprEngine (supports conditionals `if ... then ... else ...`, comparisons, etc.)
  try {
    const ast = ExprEngine.parse(trimmed);
    const val = ExprEngine.evaluate(ast, env);
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Validate a 2D/3D numeric graphics expression (accepts decimals, identifiers, trig/math calls, and LeanUI ExprEngine).
 * Returns `null` when valid, or a diagnostic error message when syntactically invalid.
 */
export function validateGraphicsNumericExpr(raw: string | undefined): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || /^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  // Probe our pure recursive-descent graphics math parser with dummy env bindings for every identifier
  const tokens = tokenizeGraphicsExpr(trimmed);
  if (tokens && tokens.length > 0) {
    const probeEnv: RuntimeStateMap = {};
    for (const t of tokens) {
      if (t.kind === 'id') probeEnv[t.v] = 1;
    }
    if (evalGraphicsMathExpr(trimmed, probeEnv) !== null) return null;
  }
  try {
    ExprEngine.parse(trimmed);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

export function evalStringTemplate(raw: string | undefined, env: RuntimeStateMap): string {
  if (!raw) return '';
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = env[k];
    return v !== undefined ? String(v) : `{${k}}`;
  });
}

function parseLineDash(raw: string | undefined): number[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/[,\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0);
}

/**
 * Evaluate a `Shape2DNode` into concrete numeric coordinates & styles using live `RuntimeStateMap`.
 */
export function evaluateShape2D(node: Shape2DNode, env: RuntimeStateMap) {
  return {
    id: node.id,
    name: node.name,
    shapeKind: node.shapeKind,
    x: evalNumericExpr(node.xExpr, env, 60),
    y: evalNumericExpr(node.yExpr, env, 60),
    width: Math.max(2, evalNumericExpr(node.widthExpr, env, 120)),
    height: Math.max(2, evalNumericExpr(node.heightExpr, env, 80)),
    radius: Math.max(1, evalNumericExpr(node.radiusExpr, env, 42)),
    rotationDeg: evalNumericExpr(node.rotationExpr, env, 0),
    fillHex: node.fillHex || '#3b82f6',
    strokeHex: node.strokeHex || '#1d4ed8',
    strokeWidth: Math.max(0, node.strokeWidth ?? 2),
    opacity: Math.max(0, Math.min(1, node.opacity ?? 1)),
    textContent: evalStringTemplate(node.textContent || node.name, env),
    svgPath: node.svgPath || '',
    points: node.points || [],
    sides: Math.max(3, Math.min(24, Math.round(evalNumericExpr(node.sidesExpr ?? String(node.sides ?? 5), env, node.sides ?? 5))))
  };
}

/**
 * Parse optional lightweight DrawingContext script lines:
 *   fillRect 20 20 120 60 #3b82f6
 *   roundRect 20 20 120 60 12 #3b82f6
 *   drawCircle 160 110 40 #10b981
 *   drawPolygon 180 120 44 6 #8b5cf6
 *   drawLine 10 10 200 100 #f59e0b 3
 *   drawText 30 40 "Hello {count}" #f8fafc
 */
export function parseDrawingContextScript(script: string | undefined): DrawCommandDef[] {
  if (!script || !script.trim()) return [];
  const out: DrawCommandDef[] = [];
  for (const rawLine of script.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) continue;
    const tokens = line.match(/"[^"]*"|\S+/g) || [];
    const op = tokens[0] as DrawCommandDef['op'] | undefined;
    if (!op) continue;
    const unq = (s?: string) => (s ? s.replace(/^"|"$/g, '') : '');
    if (op === 'fillRect' || op === 'strokeRect' || op === 'clearRect' || op === 'clipRect') {
      out.push({ op, xExpr: tokens[1] || '20', yExpr: tokens[2] || '20', wExpr: tokens[3] || '100', hExpr: tokens[4] || '60', color: tokens[5] || '#3b82f6' });
    } else if (op === 'roundRect') {
      out.push({ op, xExpr: tokens[1] || '20', yExpr: tokens[2] || '20', wExpr: tokens[3] || '120', hExpr: tokens[4] || '64', rExpr: tokens[5] || '12', color: tokens[6] || '#3b82f6' });
    } else if (op === 'drawCircle' || op === 'clipCircle') {
      out.push({ op, xExpr: tokens[1] || '100', yExpr: tokens[2] || '100', rExpr: tokens[3] || '36', color: tokens[4] || '#0ea5e9' });
    } else if (op === 'drawPolygon') {
      out.push({ op, xExpr: tokens[1] || '120', yExpr: tokens[2] || '120', rExpr: tokens[3] || '42', sidesExpr: tokens[4] || '6', color: tokens[5] || '#8b5cf6' });
    } else if (op === 'drawLine') {
      out.push({ op, xExpr: tokens[1] || '10', yExpr: tokens[2] || '10', x2Expr: tokens[3] || '180', y2Expr: tokens[4] || '100', strokeColor: tokens[5] || '#f59e0b', lineWidth: Number(tokens[6]) || 2 });
    } else if (op === 'drawText') {
      out.push({ op, xExpr: tokens[1] || '20', yExpr: tokens[2] || '30', text: unq(tokens[3]), color: tokens[4] || '#f8fafc' });
    } else if (op === 'translate' || op === 'scale') {
      out.push({ op, xExpr: tokens[1] || '0', yExpr: tokens[2] || '0' });
    } else if (op === 'rotate') {
      out.push({ op, angleExpr: tokens[1] || '0' });
    } else if (op === 'setAlpha') {
      out.push({ op, alpha: Number(tokens[1]) || 1 });
    } else if (op === 'setLineDash') {
      out.push({ op, lineDash: tokens[1] || '6,4' });
    } else if (op === 'save' || op === 'restore') {
      out.push({ op });
    }
  }
  return out;
}

export function evaluateDrawCommandDef(c: DrawCommandDef, env: RuntimeStateMap, sourceNodeId?: string): EvaluatedDrawOp {
  return {
    op: c.op,
    x: evalNumericExpr(c.xExpr, env, 0),
    y: evalNumericExpr(c.yExpr, env, 0),
    w: evalNumericExpr(c.wExpr, env, 100),
    h: evalNumericExpr(c.hExpr, env, 60),
    r: Math.max(1, evalNumericExpr(c.rExpr, env, 32)),
    x2: evalNumericExpr(c.x2Expr, env, 120),
    y2: evalNumericExpr(c.y2Expr, env, 80),
    cx1: evalNumericExpr(c.cx1Expr, env, 60),
    cy1: evalNumericExpr(c.cy1Expr, env, 20),
    cx2: evalNumericExpr(c.cx2Expr, env, 120),
    cy2: evalNumericExpr(c.cy2Expr, env, 120),
    angle: evalNumericExpr(c.angleExpr, env, 0),
    startAngle: evalNumericExpr(c.startAngleExpr, env, 0),
    endAngle: evalNumericExpr(c.endAngleExpr, env, 360),
    sides: Math.max(3, Math.min(32, Math.round(evalNumericExpr(c.sidesExpr, env, 6)))),
    color: c.color || '#3b82f6',
    color2: c.color2 || '#8b5cf6',
    strokeColor: c.strokeColor || c.color || '#1d4ed8',
    lineWidth: Math.max(0, c.lineWidth ?? 2),
    alpha: Math.max(0, Math.min(1, c.alpha ?? 1)),
    lineDash: parseLineDash(c.lineDash),
    compositeOp: c.compositeOp || 'source-over',
    text: evalStringTemplate(c.text, env),
    font: c.font || '600 14px Inter, system-ui, sans-serif',
    path: c.path || '',
    sourceNodeId
  };
}

/**
 * Evaluate a single `DrawCmd2DNode` (including optional procedural `repeatCountExpr` loop).
 */
export function evaluateDrawCmd2D(node: DrawCmd2DNode, env: RuntimeStateMap): EvaluatedDrawOp[] {
  const count = node.repeatCountExpr?.trim()
    ? Math.max(0, Math.min(128, Math.round(evalNumericExpr(node.repeatCountExpr, env, 1))))
    : 1;
  if (count <= 0) return [];
  if (count === 1 && !node.repeatCountExpr?.trim()) {
    return [evaluateDrawCommandDef(node, env, node.id)];
  }
  const ops: EvaluatedDrawOp[] = [];
  const stepX = evalNumericExpr(node.stepXExpr, env, 0);
  const stepY = evalNumericExpr(node.stepYExpr, env, 0);
  const stepAngle = evalNumericExpr(node.stepAngleExpr, env, 0);
  const stepScale = evalNumericExpr(node.stepScaleExpr, env, 1);
  const hasStepTransform = stepX !== 0 || stepY !== 0 || stepAngle !== 0 || stepScale !== 1;

  for (let i = 0; i < count; i++) {
    const iterEnv: RuntimeStateMap = { ...env, i, n: count };
    if (hasStepTransform) {
      ops.push(evaluateDrawCommandDef({ op: 'save' }, iterEnv, node.id));
      if (stepX !== 0 || stepY !== 0) {
        ops.push(evaluateDrawCommandDef({ op: 'translate', xExpr: String(stepX * i), yExpr: String(stepY * i) }, iterEnv, node.id));
      }
      if (stepAngle !== 0) {
        ops.push(evaluateDrawCommandDef({ op: 'rotate', angleExpr: String(stepAngle * i) }, iterEnv, node.id));
      }
      if (stepScale !== 1 && stepScale > 0) {
        const s = Math.pow(stepScale, i);
        ops.push(evaluateDrawCommandDef({ op: 'scale', xExpr: String(s), yExpr: String(s) }, iterEnv, node.id));
      }
    }
    ops.push(evaluateDrawCommandDef(node, iterEnv, node.id));
    if (hasStepTransform) {
      ops.push(evaluateDrawCommandDef({ op: 'restore' }, iterEnv, node.id));
    }
  }
  return ops;
}

export function evaluateDrawingContext(node: DrawingContextNode, env: RuntimeStateMap): EvaluatedDrawOp[] {
  const out: EvaluatedDrawOp[] = [];
  const allCmds = [...(node.commands || []), ...parseDrawingContextScript(node.script)];
  for (const c of allCmds) {
    out.push(evaluateDrawCommandDef(c, env, node.id));
  }
  if (node.subGraph && node.subGraph.nodes.length > 0) {
    const subRes = evaluateDrawingSubGraph(node.subGraph, env, 1);
    out.push(...subRes.ops);
  }
  return out;
}

/**
 * Convert legacy JSON commands + mini-DSL script on a `DrawingContextNode` into a cleanly wired
 * visual `SpecGraph` sub-program of `draw_cmd_2d` nodes so users can visually inspect & edit them!
 */
export function drawingCommandsToSubGraph(
  title: string,
  commands: DrawCommandDef[] = [],
  script?: string
): SpecGraph {
  const all = [...commands, ...parseDrawingContextScript(script)];
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  all.forEach((cmd, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const id = `dcmd_${idx + 1}`;
    const node: DrawCmd2DNode = {
      id,
      category: 'design',
      kind: 'draw_cmd_2d',
      name: `${cmd.op}_${idx + 1}`,
      ...cmd,
      x: 60 + col * 290,
      y: 60 + row * 170
    };
    nodes.push(node);
    if (idx > 0) {
      edges.push({
        id: `eflow_${idx}`,
        fromNode: `dcmd_${idx}`,
        fromPort: 'next',
        toNode: id,
        toPort: 'prev'
      });
    }
  });
  return { title: `${title} Sub-Program`, nodes, edges };
}

/**
 * Topologically order `draw_cmd_2d` / `draw_group_2d` / `drawing_context` / `subprogram` nodes inside a graph
 * by following `prev -> next` (`DrawFlow`) edges, breaking ties by visual `(x, y)` order.
 */
function orderDrawingFlowNodes(nodes: GraphNode[], edges: GraphEdge[], candidateIds: Set<string>): GraphNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const indeg = new Map<string, number>();
  const adj = new Map<string, string[]>();
  candidateIds.forEach((id) => {
    indeg.set(id, 0);
    adj.set(id, []);
  });
  for (const e of edges) {
    if (e.toPort === 'prev' && candidateIds.has(e.fromNode) && candidateIds.has(e.toNode) && e.fromNode !== e.toNode) {
      adj.get(e.fromNode)!.push(e.toNode);
      indeg.set(e.toNode, (indeg.get(e.toNode) || 0) + 1);
    }
  }
  const byPos = (a: string, b: string) => {
    const na = byId.get(a);
    const nb = byId.get(b);
    if (!na || !nb) return a.localeCompare(b);
    return na.x !== nb.x ? na.x - nb.x : na.y - nb.y;
  };
  const ready = [...candidateIds].filter((id) => (indeg.get(id) || 0) === 0).sort(byPos);
  const ordered: GraphNode[] = [];
  const visited = new Set<string>();
  while (ready.length > 0) {
    const id = ready.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = byId.get(id);
    if (node) ordered.push(node);
    for (const nextId of adj.get(id) || []) {
      const rem = (indeg.get(nextId) || 1) - 1;
      indeg.set(nextId, rem);
      if (rem === 0 && !visited.has(nextId)) {
        ready.push(nextId);
        ready.sort(byPos);
      }
    }
  }
  // Append any cycle residuals deterministically
  [...candidateIds]
    .filter((id) => !visited.has(id))
    .sort(byPos)
    .forEach((id) => {
      const n = byId.get(id);
      if (n) ordered.push(n);
    });
  return ordered;
}

/** Collect upstream `prev -> next` DrawFlow chain reaching `targetId`. */
function collectUpstreamDrawChain(nodes: GraphNode[], edges: GraphEdge[], seedIds: string[]): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const result = new Set<string>();
  const stack = [...seedIds];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (result.has(cur)) continue;
    const node = byId.get(cur);
    if (!node) continue;
    if (
      node.kind === 'draw_cmd_2d' ||
      node.kind === 'draw_group_2d' ||
      node.kind === 'drawing_context' ||
      node.kind === 'subprogram'
    ) {
      result.add(cur);
      for (const e of edges) {
        if (e.toNode === cur && e.toPort === 'prev' && !result.has(e.fromNode)) {
          stack.push(e.fromNode);
        }
      }
    }
  }
  return result;
}

function evaluateDrawNodeRecursive(
  node: GraphNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  depth: number,
  seenShapes: Set<string>,
  shapesOut: Shape2DNode[],
  stats: { drawContextCount: number; drawCmdNodeCount: number; drawGroupCount: number; subProgramCount: number }
): EvaluatedDrawOp[] {
  if (depth > 8) return [];
  const ops: EvaluatedDrawOp[] = [];

  if (node.kind === 'draw_cmd_2d') {
    stats.drawCmdNodeCount++;
    ops.push(...evaluateDrawCmd2D(node, env));
    return ops;
  }

  if (node.kind === 'draw_group_2d') {
    stats.drawGroupCount++;
    const count = node.repeatCountExpr?.trim()
      ? Math.max(0, Math.min(128, Math.round(evalNumericExpr(node.repeatCountExpr, env, 1))))
      : 1;
    const tx = evalNumericExpr(node.translateXExpr, env, 0);
    const ty = evalNumericExpr(node.translateYExpr, env, 0);
    const rot = evalNumericExpr(node.rotateExpr, env, 0);
    const sx = evalNumericExpr(node.scaleXExpr, env, 1);
    const sy = evalNumericExpr(node.scaleYExpr, env, 1);
    const grpAlpha = Math.max(0, Math.min(1, evalNumericExpr(node.alphaExpr, env, 1)));
    const stepX = evalNumericExpr(node.stepXExpr, env, 0);
    const stepY = evalNumericExpr(node.stepYExpr, env, 0);
    const stepAngle = evalNumericExpr(node.stepAngleExpr, env, 0);
    const stepScale = evalNumericExpr(node.stepScaleExpr, env, 1);

    // Gather wired child command chains on parent graph
    const wiredSeeds = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'cmds')
      .map((e) => e.fromNode);
    const wiredChainSet = collectUpstreamDrawChain(graph.nodes, graph.edges, wiredSeeds);
    const wiredOrdered = orderDrawingFlowNodes(graph.nodes, graph.edges, wiredChainSet);

    // Gather wired shapes on parent graph
    for (const se of graph.edges.filter((e) => e.toNode === node.id && e.toPort === 'shapes')) {
      const sNode = graph.nodes.find((n) => n.id === se.fromNode);
      if (sNode && sNode.kind === 'shape_2d' && !seenShapes.has(sNode.id)) {
        seenShapes.add(sNode.id);
        shapesOut.push(sNode);
      }
    }

    for (let i = 0; i < count; i++) {
      const iterEnv: RuntimeStateMap = { ...env, i, n: count };
      ops.push(evaluateDrawCommandDef({ op: 'save' }, iterEnv, node.id));
      if (tx !== 0 || ty !== 0) {
        ops.push(evaluateDrawCommandDef({ op: 'translate', xExpr: String(tx), yExpr: String(ty) }, iterEnv, node.id));
      }
      if (stepX !== 0 || stepY !== 0) {
        ops.push(evaluateDrawCommandDef({ op: 'translate', xExpr: String(stepX * i), yExpr: String(stepY * i) }, iterEnv, node.id));
      }
      const totalRot = rot + stepAngle * i;
      if (totalRot !== 0) {
        ops.push(evaluateDrawCommandDef({ op: 'rotate', angleExpr: String(totalRot) }, iterEnv, node.id));
      }
      const iterScale = stepScale > 0 && stepScale !== 1 ? Math.pow(stepScale, i) : 1;
      if (sx * iterScale !== 1 || sy * iterScale !== 1) {
        ops.push(evaluateDrawCommandDef({ op: 'scale', xExpr: String(sx * iterScale), yExpr: String(sy * iterScale) }, iterEnv, node.id));
      }
      if (grpAlpha < 1) {
        ops.push(evaluateDrawCommandDef({ op: 'setAlpha', alpha: grpAlpha }, iterEnv, node.id));
      }
      if (node.clipEnabled) {
        const cw = evalNumericExpr(node.clipWExpr, iterEnv, 200);
        const ch = evalNumericExpr(node.clipHExpr, iterEnv, 200);
        ops.push(evaluateDrawCommandDef({ op: 'clipRect', xExpr: '0', yExpr: '0', wExpr: String(cw), hExpr: String(ch) }, iterEnv, node.id));
      }
      for (const child of wiredOrdered) {
        ops.push(...evaluateDrawNodeRecursive(child, graph, iterEnv, depth + 1, seenShapes, shapesOut, stats));
      }
      if (node.subGraph && node.subGraph.nodes.length > 0) {
        const sub = evaluateDrawingSubGraph(node.subGraph, iterEnv, depth + 1, stats);
        ops.push(...sub.ops);
        for (const s of sub.shapes) {
          if (!seenShapes.has(s.id)) {
            seenShapes.add(s.id);
            shapesOut.push(s);
          }
        }
      }
      ops.push(evaluateDrawCommandDef({ op: 'restore' }, iterEnv, node.id));
    }
    return ops;
  }

  if (node.kind === 'drawing_context') {
    stats.drawContextCount++;
    // 1. JSON commands & mini-DSL script
    const directCmds = [...(node.commands || []), ...parseDrawingContextScript(node.script)];
    for (const c of directCmds) {
      ops.push(evaluateDrawCommandDef(c, env, node.id));
    }
    // 2. Embedded visual sub-program (`drawing_context.subGraph`)
    if (node.subGraph && node.subGraph.nodes.length > 0) {
      const sub = evaluateDrawingSubGraph(node.subGraph, env, depth + 1, stats);
      ops.push(...sub.ops);
      for (const s of sub.shapes) {
        if (!seenShapes.has(s.id)) {
          seenShapes.add(s.id);
          shapesOut.push(s);
        }
      }
    }
    // 3. Main-program `draw_cmd_2d` / `draw_group_2d` / `subprogram` nodes wired into `drawing_context.cmds`
    const wiredSeeds = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'cmds')
      .map((e) => e.fromNode);
    if (wiredSeeds.length > 0) {
      const chainSet = collectUpstreamDrawChain(graph.nodes, graph.edges, wiredSeeds);
      const ordered = orderDrawingFlowNodes(graph.nodes, graph.edges, chainSet);
      for (const child of ordered) {
        ops.push(...evaluateDrawNodeRecursive(child, graph, env, depth + 1, seenShapes, shapesOut, stats));
      }
    }
    // 4. Wired shapes on `drawing_context.shapes`
    for (const se of graph.edges.filter((e) => e.toNode === node.id && e.toPort === 'shapes')) {
      const sSrc = graph.nodes.find((n) => n.id === se.fromNode);
      if (sSrc && sSrc.kind === 'shape_2d' && !seenShapes.has(sSrc.id)) {
        seenShapes.add(sSrc.id);
        shapesOut.push(sSrc);
      }
    }
    return ops;
  }

  if (node.kind === 'subprogram' && node.subGraph && node.subGraph.nodes.length > 0) {
    stats.subProgramCount++;
    const sub = evaluateDrawingSubGraph(node.subGraph, env, depth + 1, stats);
    ops.push(...sub.ops);
    for (const s of sub.shapes) {
      if (!seenShapes.has(s.id)) {
        seenShapes.add(s.id);
        shapesOut.push(s);
      }
    }
    return ops;
  }

  return ops;
}

/**
 * Evaluate a standalone 2D Drawing Sub-Program `SpecGraph` (embedded inside `DrawingContextNode.subGraph`,
 * `DrawGroup2DNode.subGraph`, or `SubProgramNode.subGraph`) into flat `EvaluatedDrawOp[]` + `Shape2DNode[]`.
 */
export function evaluateDrawingSubGraph(
  subGraph: SpecGraph,
  env: RuntimeStateMap,
  depth = 0,
  stats = { drawContextCount: 0, drawCmdNodeCount: 0, drawGroupCount: 0, subProgramCount: 0 }
): { ops: EvaluatedDrawOp[]; shapes: Shape2DNode[] } {
  if (depth > 8 || !subGraph || !subGraph.nodes.length) return { ops: [], shapes: [] };

  // Merge any local state defaults inside the sub-program without clobbering parent live env
  const mergedEnv: RuntimeStateMap = { ...env };
  for (const n of subGraph.nodes) {
    if (n.kind === 'state' && mergedEnv[n.name] === undefined) {
      const parsed = Number(n.initValue);
      mergedEnv[n.name] = n.leanType === 'Bool' ? n.initValue === 'true' : Number.isFinite(parsed) && n.leanType !== 'String' ? parsed : n.initValue;
    }
  }

  // Exclude nodes that are fed into a `draw_group_2d.cmds` or `drawing_context.cmds` inside this same subGraph
  // so they only execute inside their parent group/context, not twice!
  const consumedAsChild = new Set<string>();
  for (const e of subGraph.edges) {
    if (e.toPort === 'cmds') {
      const upstream = collectUpstreamDrawChain(subGraph.nodes, subGraph.edges, [e.fromNode]);
      upstream.forEach((id) => consumedAsChild.add(id));
    }
  }

  const rootCandidateIds = new Set<string>();
  for (const n of subGraph.nodes) {
    if (
      (n.kind === 'draw_cmd_2d' ||
        n.kind === 'draw_group_2d' ||
        n.kind === 'drawing_context' ||
        n.kind === 'subprogram') &&
      !consumedAsChild.has(n.id)
    ) {
      rootCandidateIds.add(n.id);
    }
  }

  const orderedRoots = orderDrawingFlowNodes(subGraph.nodes, subGraph.edges, rootCandidateIds);
  const ops: EvaluatedDrawOp[] = [];
  const shapes: Shape2DNode[] = [];
  const seenShapes = new Set<string>();

  for (const root of orderedRoots) {
    ops.push(...evaluateDrawNodeRecursive(root, subGraph, mergedEnv, depth + 1, seenShapes, shapes, stats));
  }

  for (const n of subGraph.nodes) {
    if (n.kind === 'shape_2d' && !seenShapes.has(n.id)) {
      seenShapes.add(n.id);
      shapes.push(n);
    }
  }
  return { ops, shapes };
}

/**
 * Evaluate the complete 2D scene wired into a `Canvas2DNode` — seamlessly supporting:
 * 1) Main-program chained `draw_cmd_2d` nodes wired directly to `canvas_2d.draw` or `drawing_context.cmds`
 * 2) Main-program `draw_group_2d` transform/loop groups & embedded `subGraph` sub-programs
 * 3) `drawing_context` nodes (JSON commands + script + `subGraph` + wired `cmds`)
 * 4) Generic `subprogram` nodes wired to `canvas_2d.draw`
 * 5) Declarative `shape_2d` nodes wired to `canvas_2d.shapes` / `drawing_context.shapes` / `draw_group_2d.shapes`
 */
export function evaluateCanvas2DGraph(
  canvasNode: Canvas2DNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): EvaluatedCanvas2DScene {
  const stats = { drawContextCount: 0, drawCmdNodeCount: 0, drawGroupCount: 0, subProgramCount: 0 };
  const ops: EvaluatedDrawOp[] = [];
  const shapes: Shape2DNode[] = [];
  const seenShapes = new Set<string>();

  const drawSeeds = graph.edges
    .filter((e) => e.toNode === canvasNode.id && e.toPort === 'draw')
    .map((e) => e.fromNode);
  const chainSet = collectUpstreamDrawChain(graph.nodes, graph.edges, drawSeeds);
  const orderedDrawNodes = orderDrawingFlowNodes(graph.nodes, graph.edges, chainSet);

  for (const dNode of orderedDrawNodes) {
    ops.push(...evaluateDrawNodeRecursive(dNode, graph, env, 0, seenShapes, shapes, stats));
  }

  for (const e of graph.edges.filter((ed) => ed.toNode === canvasNode.id && ed.toPort === 'shapes')) {
    const src = graph.nodes.find((n) => n.id === e.fromNode);
    if (src && src.kind === 'shape_2d' && !seenShapes.has(src.id)) {
      seenShapes.add(src.id);
      shapes.push(src);
    }
  }

  return {
    ops,
    shapes,
    ...stats
  };
}

/**
 * Flatten a visual `subGraph` of `draw_cmd_2d` nodes into serializable `DrawCommandDef[]` (for export/inspector).
 */
export function subGraphToDrawingCommands(subGraph: SpecGraph | undefined): DrawCommandDef[] {
  if (!subGraph || !subGraph.nodes.length) return [];
  const drawCmdIds = new Set(subGraph.nodes.filter((n) => n.kind === 'draw_cmd_2d').map((n) => n.id));
  const ordered = orderDrawingFlowNodes(subGraph.nodes, subGraph.edges, drawCmdIds);
  return ordered
    .filter((n): n is DrawCmd2DNode => n.kind === 'draw_cmd_2d')
    .map((n) => ({
      op: n.op,
      xExpr: n.xExpr,
      yExpr: n.yExpr,
      wExpr: n.wExpr,
      hExpr: n.hExpr,
      rExpr: n.rExpr,
      x2Expr: n.x2Expr,
      y2Expr: n.y2Expr,
      cx1Expr: n.cx1Expr,
      cy1Expr: n.cy1Expr,
      cx2Expr: n.cx2Expr,
      cy2Expr: n.cy2Expr,
      angleExpr: n.angleExpr,
      startAngleExpr: n.startAngleExpr,
      endAngleExpr: n.endAngleExpr,
      sidesExpr: n.sidesExpr,
      color: n.color,
      color2: n.color2,
      strokeColor: n.strokeColor,
      lineWidth: n.lineWidth,
      alpha: n.alpha,
      lineDash: n.lineDash,
      compositeOp: n.compositeOp,
      text: n.text,
      font: n.font,
      path: n.path
    }));
}

/* =========================================================================
 * 3D MATRIX MATH, SCENE GRAPH, HIERARCHICAL TRANSFORMS, CAMERAS & MATERIALS
 * ========================================================================= */

export function mat4IdentityArr(): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

export function multiplyMat4Arr(a: number[], b: number[]): number[] {
  const out = new Array<number>(16).fill(0);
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

export function composeMat4TRS(
  tx: number,
  ty: number,
  tz: number,
  rxDeg: number,
  ryDeg: number,
  rzDeg: number,
  s: number
): number[] {
  const rx = (rxDeg * Math.PI) / 180;
  const ry = (ryDeg * Math.PI) / 180;
  const rz = (rzDeg * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  const r00 = cy * cz;
  const r01 = sx * sy * cz - cx * sz;
  const r02 = cx * sy * cz + sx * sz;
  const r10 = cy * sz;
  const r11 = sx * sy * sz + cx * cz;
  const r12 = cx * sy * sz - sx * cz;
  const r20 = -sy;
  const r21 = sx * cy;
  const r22 = cx * cy;

  return [
    r00 * s, r10 * s, r20 * s, 0,
    r01 * s, r11 * s, r21 * s, 0,
    r02 * s, r12 * s, r22 * s, 0,
    tx, ty, tz, 1
  ];
}

/**
 * Evaluate a `Model3DNode`'s reactive transform against live `RuntimeStateMap`.
 */
export function evaluateModel3DTransform(node: Model3DNode, env: RuntimeStateMap) {
  return {
    posX: evalNumericExpr(node.posXExpr, env, 0),
    posY: evalNumericExpr(node.posYExpr, env, 0),
    posZ: evalNumericExpr(node.posZExpr, env, 0),
    rotXDeg: evalNumericExpr(node.rotXExpr, env, 0),
    rotYDeg: evalNumericExpr(node.rotYExpr, env, 0),
    rotZDeg: evalNumericExpr(node.rotZExpr, env, 0),
    scale: Math.max(0.05, evalNumericExpr(node.scaleExpr, env, 1))
  };
}

export function evaluateLight3D(node: Light3DNode, env: RuntimeStateMap): EvaluatedLight3D {
  return {
    nodeId: node.id,
    lightKind: node.lightKind,
    colorHex: node.colorHex || '#ffffff',
    intensity: Math.max(0, Math.min(5, evalNumericExpr(String(node.intensity ?? 1.1), env, 1.1))),
    posX: evalNumericExpr(String(node.posX ?? 4), env, 4),
    posY: evalNumericExpr(String(node.posY ?? 6), env, 6),
    posZ: evalNumericExpr(String(node.posZ ?? 5), env, 5)
  };
}

export function evaluateCamera3D(node: Camera3DNode, env: RuntimeStateMap): EvaluatedCamera3D {
  return {
    nodeId: node.id,
    cameraMode: node.cameraMode || 'perspective',
    fovDeg: Math.max(10, Math.min(150, evalNumericExpr(node.fovExpr, env, 45))),
    eye: [
      evalNumericExpr(node.eyeXExpr, env, 3.2),
      evalNumericExpr(node.eyeYExpr, env, 2.1),
      evalNumericExpr(node.eyeZExpr, env, 4.2)
    ],
    target: [
      evalNumericExpr(node.targetXExpr, env, 0),
      evalNumericExpr(node.targetYExpr, env, 0),
      evalNumericExpr(node.targetZExpr, env, 0)
    ],
    near: Math.max(0.01, node.near ?? 0.1),
    far: Math.max(10, node.far ?? 120)
  };
}

export function resolveMaterial3D(def: Material3DDef | undefined, matNode?: Material3DNode): EvaluatedMaterial3D {
  if (matNode) {
    return {
      colorHex: matNode.colorHex || '#38bdf8',
      secondaryColorHex: matNode.secondaryColorHex || '#1e293b',
      metallic: Math.max(0, Math.min(1, matNode.metallic ?? 0.35)),
      roughness: Math.max(0.05, Math.min(1, matNode.roughness ?? 0.3)),
      emissiveHex: matNode.emissiveHex || '#0f172a',
      opacity: Math.max(0.05, Math.min(1, matNode.opacity ?? 1)),
      wireframe: Boolean(matNode.wireframe),
      doubleSided: Boolean(matNode.doubleSided),
      pattern: matNode.pattern || 'solid',
      patternScale: Math.max(0.5, Math.min(32, matNode.patternScale ?? 4))
    };
  }
  return {
    colorHex: def?.colorHex || '#38bdf8',
    secondaryColorHex: def?.secondaryColorHex || '#1e293b',
    metallic: Math.max(0, Math.min(1, def?.metallic ?? 0.35)),
    roughness: Math.max(0.05, Math.min(1, def?.roughness ?? 0.3)),
    emissiveHex: def?.emissiveHex || '#0f172a',
    opacity: Math.max(0.05, Math.min(1, def?.opacity ?? 1)),
    wireframe: Boolean(def?.wireframe),
    doubleSided: Boolean(def?.doubleSided),
    pattern: def?.pattern || 'solid',
    patternScale: Math.max(0.5, Math.min(32, def?.patternScale ?? 4))
  };
}

function walkScene3DNode(
  node: GraphNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  parentMat: number[],
  prefixKey: string,
  depth: number,
  out: EvaluatedScene3D
): void {
  if (depth > 8) return;

  if (node.kind === 'model_3d') {
    const t = evaluateModel3DTransform(node, env);
    const localMat = composeMat4TRS(t.posX, t.posY, t.posZ, t.rotXDeg, t.rotYDeg, t.rotZDeg, t.scale);
    const worldMatrix = multiplyMat4Arr(parentMat, localMat);
    const matEdge = graph.edges.find((e) => e.toNode === node.id && e.toPort === 'material');
    const matNode = matEdge ? graph.nodes.find((n): n is Material3DNode => n.id === matEdge.fromNode && n.kind === 'material_3d') : undefined;
    out.models.push({
      instanceKey: `${prefixKey}/${node.id}`,
      node,
      transform: t,
      worldMatrix,
      material: resolveMaterial3D(node.material, matNode)
    });
    return;
  }

  if (node.kind === 'light_3d') {
    out.lights.push(evaluateLight3D(node, env));
    return;
  }

  if (node.kind === 'camera_3d') {
    if (!out.camera) out.camera = evaluateCamera3D(node, env);
    return;
  }

  if (node.kind === 'transform_3d') {
    out.transformCount++;
    const count = node.repeatCountExpr?.trim()
      ? Math.max(0, Math.min(64, Math.round(evalNumericExpr(node.repeatCountExpr, env, 1))))
      : 1;
    const baseTx = evalNumericExpr(node.posXExpr, env, 0);
    const baseTy = evalNumericExpr(node.posYExpr, env, 0);
    const baseTz = evalNumericExpr(node.posZExpr, env, 0);
    const baseRx = evalNumericExpr(node.rotXExpr, env, 0);
    const baseRy = evalNumericExpr(node.rotYExpr, env, 0);
    const baseRz = evalNumericExpr(node.rotZExpr, env, 0);
    const baseSc = Math.max(0.05, evalNumericExpr(node.scaleExpr, env, 1));
    const stepTx = evalNumericExpr(node.stepPosXExpr, env, 0);
    const stepTy = evalNumericExpr(node.stepPosYExpr, env, 0);
    const stepTz = evalNumericExpr(node.stepPosZExpr, env, 0);
    const stepRy = evalNumericExpr(node.stepRotYExpr, env, 0);
    const stepSc = evalNumericExpr(node.stepScaleExpr, env, 1);

    const wiredChildren = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'scene')
      .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is GraphNode => Boolean(n));

    for (let i = 0; i < count; i++) {
      const iterEnv: RuntimeStateMap = { ...env, i, n: count };
      const iterScale = stepSc > 0 && stepSc !== 1 ? Math.pow(stepSc, i) : 1;
      const localMat = composeMat4TRS(
        baseTx + stepTx * i,
        baseTy + stepTy * i,
        baseTz + stepTz * i,
        baseRx,
        baseRy + stepRy * i,
        baseRz,
        baseSc * iterScale
      );
      const nextWorld = multiplyMat4Arr(parentMat, localMat);
      const iterKey = `${prefixKey}/${node.id}[${i}]`;
      for (const ch of wiredChildren) {
        walkScene3DNode(ch, graph, iterEnv, nextWorld, iterKey, depth + 1, out);
      }
      if (node.subGraph && node.subGraph.nodes.length > 0) {
        walkScene3DSubGraph(node.subGraph, iterEnv, nextWorld, iterKey, depth + 1, out);
      }
    }
    return;
  }

  if (node.kind === 'subprogram' && node.subGraph && node.subGraph.nodes.length > 0) {
    out.subProgramCount++;
    walkScene3DSubGraph(node.subGraph, env, parentMat, `${prefixKey}/${node.id}`, depth + 1, out);
  }
}

function walkScene3DSubGraph(
  subGraph: SpecGraph,
  env: RuntimeStateMap,
  parentMat: number[],
  prefixKey: string,
  depth: number,
  out: EvaluatedScene3D
): void {
  if (depth > 8 || !subGraph.nodes.length) return;
  const mergedEnv: RuntimeStateMap = { ...env };
  for (const n of subGraph.nodes) {
    if (n.kind === 'state' && mergedEnv[n.name] === undefined) {
      const parsed = Number(n.initValue);
      mergedEnv[n.name] = n.leanType === 'Bool' ? n.initValue === 'true' : Number.isFinite(parsed) && n.leanType !== 'String' ? parsed : n.initValue;
    }
  }
  const childConsumed = new Set<string>();
  for (const e of subGraph.edges) {
    if (e.toPort === 'scene') childConsumed.add(e.fromNode);
  }
  for (const n of subGraph.nodes) {
    if (
      (n.kind === 'model_3d' ||
        n.kind === 'light_3d' ||
        n.kind === 'transform_3d' ||
        n.kind === 'camera_3d' ||
        n.kind === 'subprogram') &&
      !childConsumed.has(n.id)
    ) {
      walkScene3DNode(n, subGraph, mergedEnv, parentMat, prefixKey, depth + 1, out);
    }
  }
}

/**
 * Evaluate the complete 3D scene graph wired into a `Viewport3DNode` — resolving hierarchical `transform_3d`
 * stacks, instanced procedural arrays, embedded 3D sub-programs (`transform_3d.subGraph` / `subprogram.subGraph`),
 * reusable `material_3d` nodes, reactive `camera_3d` nodes, `model_3d` meshes, and `light_3d` lights.
 */
export function evaluateScene3DGraph(
  viewportNode: Viewport3DNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): EvaluatedScene3D {
  const out: EvaluatedScene3D = {
    models: [],
    lights: [],
    camera: null,
    transformCount: 0,
    subProgramCount: 0
  };
  const identity = mat4IdentityArr();

  // Check dedicated `camera` input port first
  for (const e of graph.edges.filter((ed) => ed.toNode === viewportNode.id && ed.toPort === 'camera')) {
    const src = graph.nodes.find((n) => n.id === e.fromNode);
    if (src && src.kind === 'camera_3d') {
      out.camera = evaluateCamera3D(src, env);
    }
  }

  for (const e of graph.edges.filter((ed) => ed.toNode === viewportNode.id && ed.toPort === 'scene')) {
    const src = graph.nodes.find((n) => n.id === e.fromNode);
    if (!src) continue;
    walkScene3DNode(src, graph, env, identity, viewportNode.id, 0, out);
  }

  return out;
}

/* =========================================================================
 * PROCEDURAL 3D MESH GENERATOR (15 PRIMITIVES + WAVEFRONT .OBJ PARSER)
 * ========================================================================= */

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function computeFlatNormals(positions: number[], indices: number[]): Mesh3DGeometry {
  const outPos: number[] = [];
  const outNorm: number[] = [];
  const outIdx: number[] = [];

  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const [nx, ny, nz] = normalize3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);

    const base = outPos.length / 3;
    outPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    outNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    outIdx.push(base, base + 1, base + 2);
  }
  return {
    positions: outPos,
    normals: outNorm,
    indices: outIdx,
    vertexCount: outPos.length / 3,
    triangleCount: outIdx.length / 3
  };
}

/**
 * Pure TypeScript Wavefront `.obj` 3D model parser supporting `v x y z`, `f a b c [d ...]`,
 * negative relative indices, automatic centering, bounding-radius normalization, and normal generation.
 */
export function parseObjMesh(objSource: string): Mesh3DGeometry {
  const rawVerts: number[] = [];
  const rawIndices: number[] = [];

  for (const lineRaw of (objSource || '').split('\n')) {
    const line = lineRaw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    if (parts[0] === 'v' && parts.length >= 4) {
      const x = Number(parts[1]);
      const y = Number(parts[2]);
      const z = Number(parts[3]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        rawVerts.push(x, y, z);
      }
    } else if (parts[0] === 'f' && parts.length >= 4) {
      const vCount = rawVerts.length / 3;
      const faceVerts: number[] = [];
      for (let i = 1; i < parts.length; i++) {
        const idxStr = parts[i].split('/')[0];
        const parsed = Number.parseInt(idxStr, 10);
        if (!Number.isFinite(parsed) || parsed === 0) continue;
        const zeroBased = parsed > 0 ? parsed - 1 : vCount + parsed;
        if (zeroBased >= 0 && zeroBased < vCount) faceVerts.push(zeroBased);
      }
      for (let i = 1; i < faceVerts.length - 1; i++) {
        rawIndices.push(faceVerts[0], faceVerts[i], faceVerts[i + 1]);
      }
    }
  }

  if (rawVerts.length < 9 || rawIndices.length < 3) {
    return buildProceduralMesh3D('pyramid', 12);
  }

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < rawVerts.length; i += 3) {
    minX = Math.min(minX, rawVerts[i]);
    maxX = Math.max(maxX, rawVerts[i]);
    minY = Math.min(minY, rawVerts[i + 1]);
    maxY = Math.max(maxY, rawVerts[i + 1]);
    minZ = Math.min(minZ, rawVerts[i + 2]);
    maxZ = Math.max(maxZ, rawVerts[i + 2]);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const scale = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.001) / 1.8;
  const normalized = rawVerts.map((v, idx) => (v - (idx % 3 === 0 ? cx : idx % 3 === 1 ? cy : cz)) / scale);
  return computeFlatNormals(normalized, rawIndices);
}

/**
 * Generates watertight procedural 3D triangle meshes with exact positions & normals
 * for all 13 built-in procedural primitives (`cube`, `sphere`, `torus`, `cylinder`, `cone`, `pyramid`,
 * `plane`, `icosahedron`, `octahedron`, `capsule`, `prism`, `gear`, `torus_knot`) PLUS custom `.obj` models!
 */
export function buildProceduralMesh3D(
  primitive: Model3DPrimitive,
  segmentsInput = 24,
  objSource?: string
): Mesh3DGeometry {
  if (primitive === 'custom_obj' && objSource?.trim()) {
    return parseObjMesh(objSource);
  }

  const seg = Math.max(6, Math.min(48, Math.round(segmentsInput || 24)));

  if (primitive === 'cube') {
    const p = [
      -0.8, -0.8, 0.8, 0.8, -0.8, 0.8, 0.8, 0.8, 0.8, -0.8, 0.8, 0.8,
      0.8, -0.8, -0.8, -0.8, -0.8, -0.8, -0.8, 0.8, -0.8, 0.8, 0.8, -0.8,
      -0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, -0.8, -0.8, 0.8, -0.8,
      -0.8, -0.8, -0.8, 0.8, -0.8, -0.8, 0.8, -0.8, 0.8, -0.8, -0.8, 0.8,
      0.8, -0.8, 0.8, 0.8, -0.8, -0.8, 0.8, 0.8, -0.8, 0.8, 0.8, 0.8,
      -0.8, -0.8, -0.8, -0.8, -0.8, 0.8, -0.8, 0.8, 0.8, -0.8, 0.8, -0.8
    ];
    const n = [
      0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
      0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
      0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
      0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
      1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
      -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0
    ];
    const idx: number[] = [];
    for (let f = 0; f < 6; f++) {
      const b = f * 4;
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return { positions: p, normals: n, indices: idx, vertexCount: 24, triangleCount: 12 };
  }

  if (primitive === 'plane') {
    const p = [-1.2, 0, 1.2, 1.2, 0, 1.2, 1.2, 0, -1.2, -1.2, 0, -1.2];
    const n = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    return { positions: p, normals: n, indices: [0, 1, 2, 0, 2, 3], vertexCount: 4, triangleCount: 2 };
  }

  if (primitive === 'pyramid') {
    const v = [
      0, 1.0, 0,
      -0.9, -0.7, 0.9,
      0.9, -0.7, 0.9,
      0.9, -0.7, -0.9,
      -0.9, -0.7, -0.9
    ];
    const idx = [
      0, 1, 2,
      0, 2, 3,
      0, 3, 4,
      0, 4, 1,
      1, 4, 3,
      1, 3, 2
    ];
    return computeFlatNormals(v, idx);
  }

  if (primitive === 'octahedron') {
    const v = [
      0, 1.05, 0,
      0.95, 0, 0,
      0, 0, 0.95,
      -0.95, 0, 0,
      0, 0, -0.95,
      0, -1.05, 0
    ];
    const idx = [
      0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
      5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1
    ];
    return computeFlatNormals(v, idx);
  }

  if (primitive === 'prism') {
    const sides = Math.max(3, Math.min(12, Math.round(seg / 4) || 6));
    const r = 0.85;
    const h = 1.4;
    const verts: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      verts.push(Math.cos(a) * r, h / 2, Math.sin(a) * r);
      verts.push(Math.cos(a) * r, -h / 2, Math.sin(a) * r);
    }
    const topCenter = verts.length / 3;
    verts.push(0, h / 2, 0);
    const botCenter = verts.length / 3;
    verts.push(0, -h / 2, 0);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const t0 = i * 2, b0 = i * 2 + 1;
      const t1 = next * 2, b1 = next * 2 + 1;
      idx.push(t0, b0, t1, b0, b1, t1);
      idx.push(topCenter, t1, t0);
      idx.push(botCenter, b0, b1);
    }
    return computeFlatNormals(verts, idx);
  }

  if (primitive === 'gear') {
    const teeth = Math.max(6, Math.min(20, Math.round(seg / 2) || 12));
    const rInner = 0.62;
    const rOuter = 0.96;
    const h = 0.34;
    const steps = teeth * 4;
    const verts: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const phase = i % 4;
      const rad = phase === 1 || phase === 2 ? rOuter : rInner;
      verts.push(Math.cos(a) * rad, h / 2, Math.sin(a) * rad);
      verts.push(Math.cos(a) * rad, -h / 2, Math.sin(a) * rad);
    }
    const topC = verts.length / 3;
    verts.push(0, h / 2, 0);
    const botC = verts.length / 3;
    verts.push(0, -h / 2, 0);
    for (let i = 0; i < steps; i++) {
      const next = (i + 1) % steps;
      const t0 = i * 2, b0 = i * 2 + 1;
      const t1 = next * 2, b1 = next * 2 + 1;
      idx.push(t0, b0, t1, b0, b1, t1);
      idx.push(topC, t1, t0);
      idx.push(botC, b0, b1);
    }
    return computeFlatNormals(verts, idx);
  }

  if (primitive === 'capsule') {
    const rings = Math.max(6, Math.round(seg * 0.5));
    const r = 0.52;
    const halfCyl = 0.45;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const totalRows = rings * 2 + 1;
    for (let row = 0; row <= totalRows; row++) {
      let y: number;
      let ringR: number;
      let ny: number;
      if (row <= rings) {
        const phi = (row / rings) * (Math.PI / 2);
        ringR = Math.sin(phi) * r;
        y = halfCyl + Math.cos(phi) * r;
        ny = Math.cos(phi);
      } else {
        const phi = ((row - rings - 1) / rings) * (Math.PI / 2);
        ringR = Math.cos(phi) * r;
        y = -halfCyl - Math.sin(phi) * r;
        ny = -Math.sin(phi);
      }
      const nHoriz = Math.sqrt(Math.max(0, 1 - ny * ny));
      for (let s = 0; s <= seg; s++) {
        const theta = (s / seg) * Math.PI * 2;
        const c = Math.cos(theta), sn = Math.sin(theta);
        positions.push(c * ringR, y, sn * ringR);
        normals.push(c * nHoriz, ny, sn * nHoriz);
      }
    }
    const stride = seg + 1;
    for (let row = 0; row < totalRows; row++) {
      for (let s = 0; s < seg; s++) {
        const a = row * stride + s;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { positions, normals, indices, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
  }

  if (primitive === 'icosahedron') {
    const t = (1 + Math.sqrt(5)) / 2;
    const raw = [
      -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0,
      0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t,
      t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1
    ];
    const verts: number[] = [];
    for (let i = 0; i < raw.length; i += 3) {
      const [nx, ny, nz] = normalize3(raw[i], raw[i + 1], raw[i + 2]);
      verts.push(nx * 0.95, ny * 0.95, nz * 0.95);
    }
    const idx = [
      0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
      1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
      4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1
    ];
    return computeFlatNormals(verts, idx);
  }

  if (primitive === 'sphere') {
    const rings = Math.max(8, Math.round(seg * 0.75));
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    for (let r = 0; r <= rings; r++) {
      const phi = (r / rings) * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      for (let s = 0; s <= seg; s++) {
        const theta = (s / seg) * Math.PI * 2;
        const nx = sinP * Math.cos(theta);
        const ny = cosP;
        const nz = sinP * Math.sin(theta);
        positions.push(nx * 0.92, ny * 0.92, nz * 0.92);
        normals.push(nx, ny, nz);
      }
    }
    const stride = seg + 1;
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < seg; s++) {
        const a = r * stride + s;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { positions, normals, indices, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
  }

  if (primitive === 'cylinder' || primitive === 'cone') {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const rTop = primitive === 'cone' ? 0.001 : 0.72;
    const rBot = 0.72;
    const h = 1.5;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const [nx, ny, nz] = normalize3(c, primitive === 'cone' ? 0.48 : 0, s);
      positions.push(c * rTop, h / 2, s * rTop, c * rBot, -h / 2, s * rBot);
      normals.push(nx, ny, nz, nx, ny, nz);
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const botCenter = positions.length / 3;
    positions.push(0, -h / 2, 0);
    normals.push(0, -1, 0);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      positions.push(Math.cos(a) * rBot, -h / 2, Math.sin(a) * rBot);
      normals.push(0, -1, 0);
    }
    for (let i = 0; i < seg; i++) {
      indices.push(botCenter, botCenter + 1 + i + 1, botCenter + 1 + i);
    }
    if (primitive === 'cylinder') {
      const topCenter = positions.length / 3;
      positions.push(0, h / 2, 0);
      normals.push(0, 1, 0);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        positions.push(Math.cos(a) * rTop, h / 2, Math.sin(a) * rTop);
        normals.push(0, 1, 0);
      }
      for (let i = 0; i < seg; i++) {
        indices.push(topCenter, topCenter + 1 + i, topCenter + 1 + i + 1);
      }
    }
    return { positions, normals, indices, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
  }

  if (primitive === 'torus_knot') {
    const tubular = Math.max(48, seg * 3);
    const radial = Math.max(8, Math.round(seg * 0.5));
    const p = 2, q = 3;
    const tubeR = 0.22;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const knotPt = (u: number): Vec3 => {
      const cu = Math.cos(u), su = Math.sin(u);
      const r = 0.65 * (2 + Math.cos((q / p) * u)) * 0.48;
      return { x: r * cu, y: 0.45 * Math.sin((q / p) * u), z: r * su };
    };

    for (let i = 0; i <= tubular; i++) {
      const u = (i / tubular) * p * Math.PI * 2;
      const pt = knotPt(u);
      const ptNext = knotPt(u + 0.01);
      const [tx, ty, tz] = normalize3(ptNext.x - pt.x, ptNext.y - pt.y, ptNext.z - pt.z);
      const [bx, by, bz] = normalize3(pt.x, pt.y, pt.z);
      const [nx0, ny0, nz0] = normalize3(ty * bz - tz * by, tz * bx - tx * bz, tx * by - ty * bx);
      const [bx2, by2, bz2] = normalize3(ty * nz0 - tz * ny0, tz * nx0 - tx * nz0, tx * ny0 - ty * nx0);

      for (let j = 0; j <= radial; j++) {
        const v = (j / radial) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const nx = nx0 * cv + bx2 * sv;
        const ny = ny0 * cv + by2 * sv;
        const nz = nz0 * cv + bz2 * sv;
        const [nnx, nny, nnz] = normalize3(nx, ny, nz);
        positions.push(pt.x + nnx * tubeR, pt.y + nny * tubeR, pt.z + nnz * tubeR);
        normals.push(nnx, nny, nnz);
      }
    }
    const stride = radial + 1;
    for (let i = 0; i < tubular; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * stride + j;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { positions, normals, indices, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
  }

  // Default: Torus
  const R = 0.72;
  const r = 0.28;
  const radial = Math.max(10, Math.round(seg * 0.65));
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = (i / seg) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const x = (R + r * cv) * cu;
      const y = r * sv;
      const z = (R + r * cv) * su;
      positions.push(x, y, z);
      normals.push(cv * cu, sv, cv * su);
    }
  }
  const stride = radial + 1;
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions, normals, indices, vertexCount: positions.length / 3, triangleCount: indices.length / 3 };
}
