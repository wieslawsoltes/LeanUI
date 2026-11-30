import { ExprEngine } from '../expr/index.js';
import type {
  DrawCommandDef,
  DrawingContextNode,
  Light3DNode,
  Model3DNode,
  Model3DPrimitive,
  RuntimeStateMap,
  Shape2DNode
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
  angle: number;
  startAngle: number;
  endAngle: number;
  color: string;
  color2: string;
  strokeColor: string;
  lineWidth: number;
  alpha: number;
  text: string;
  font: string;
  path: string;
}

export function evalNumericExpr(raw: string | number | undefined, env: RuntimeStateMap, fallback: number): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  if (!raw || !String(raw).trim()) return fallback;
  const trimmed = String(raw).trim();
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  try {
    const ast = ExprEngine.parse(trimmed);
    // Floating-point recursive evaluator so graphics expressions like `scalePct / 100`
    // evaluate to `1.5` instead of Lean Nat integer division `1`.
    const evalFloat = (node: unknown): number | null => {
      if (!node || typeof node !== 'object') return null;
      const n = node as Record<string, unknown>;
      if (n.kind === 'literal' && n.valueType === 'number') return Number(n.value);
      if (n.kind === 'ident') {
        const v = env[String(n.name)];
        return typeof v === 'number' ? v : Number.isFinite(Number(v)) ? Number(v) : null;
      }
      if (n.kind === 'unary' && n.op === '-') {
        const inner = evalFloat(n.arg);
        return inner !== null ? -inner : null;
      }
      if (n.kind === 'binary') {
        const l = evalFloat(n.left);
        const r = evalFloat(n.right);
        if (l === null || r === null) return null;
        if (n.op === '+') return l + r;
        if (n.op === '-') return l - r;
        if (n.op === '*') return l * r;
        if (n.op === '/') return r === 0 ? 0 : l / r;
        if (n.op === '%') return r === 0 ? 0 : l % r;
      }
      return null;
    };
    const flt = evalFloat(ast);
    if (flt !== null && Number.isFinite(flt)) return flt;
    const val = ExprEngine.evaluate(ast, env);
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

export function evalStringTemplate(raw: string | undefined, env: RuntimeStateMap): string {
  if (!raw) return '';
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = env[k];
    return v !== undefined ? String(v) : `{${k}}`;
  });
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
 *   drawCircle 160 110 40 #10b981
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
    if (op === 'fillRect' || op === 'strokeRect') {
      out.push({ op, xExpr: tokens[1] || '20', yExpr: tokens[2] || '20', wExpr: tokens[3] || '100', hExpr: tokens[4] || '60', color: tokens[5] || '#3b82f6' });
    } else if (op === 'drawCircle') {
      out.push({ op, xExpr: tokens[1] || '100', yExpr: tokens[2] || '100', rExpr: tokens[3] || '36', color: tokens[4] || '#0ea5e9' });
    } else if (op === 'drawLine') {
      out.push({ op, xExpr: tokens[1] || '10', yExpr: tokens[2] || '10', x2Expr: tokens[3] || '180', y2Expr: tokens[4] || '100', strokeColor: tokens[5] || '#f59e0b', lineWidth: Number(tokens[6]) || 2 });
    } else if (op === 'drawText') {
      out.push({ op, xExpr: tokens[1] || '20', yExpr: tokens[2] || '30', text: unq(tokens[3]), color: tokens[4] || '#f8fafc' });
    } else if (op === 'translate' || op === 'scale') {
      out.push({ op, xExpr: tokens[1] || '0', yExpr: tokens[2] || '0' });
    } else if (op === 'rotate') {
      out.push({ op, angleExpr: tokens[1] || '0' });
    } else if (op === 'save' || op === 'restore') {
      out.push({ op });
    }
  }
  return out;
}

export function evaluateDrawingContext(node: DrawingContextNode, env: RuntimeStateMap): EvaluatedDrawOp[] {
  const allCmds = [...(node.commands || []), ...parseDrawingContextScript(node.script)];
  return allCmds.map((c) => ({
    op: c.op,
    x: evalNumericExpr(c.xExpr, env, 0),
    y: evalNumericExpr(c.yExpr, env, 0),
    w: evalNumericExpr(c.wExpr, env, 100),
    h: evalNumericExpr(c.hExpr, env, 60),
    r: Math.max(1, evalNumericExpr(c.rExpr, env, 32)),
    x2: evalNumericExpr(c.x2Expr, env, 120),
    y2: evalNumericExpr(c.y2Expr, env, 80),
    angle: evalNumericExpr(c.angleExpr, env, 0),
    startAngle: evalNumericExpr(c.startAngleExpr, env, 0),
    endAngle: evalNumericExpr(c.endAngleExpr, env, 360),
    color: c.color || '#3b82f6',
    color2: c.color2 || '#8b5cf6',
    strokeColor: c.strokeColor || c.color || '#1d4ed8',
    lineWidth: Math.max(0.5, c.lineWidth ?? 2),
    alpha: Math.max(0, Math.min(1, c.alpha ?? 1)),
    text: evalStringTemplate(c.text, env),
    font: c.font || '600 14px Inter, system-ui, sans-serif',
    path: c.path || ''
  }));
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

export function evaluateLight3D(node: Light3DNode, env: RuntimeStateMap) {
  return {
    lightKind: node.lightKind,
    colorHex: node.colorHex || '#ffffff',
    intensity: Math.max(0, Math.min(5, evalNumericExpr(String(node.intensity ?? 1.1), env, 1.1))),
    posX: evalNumericExpr(String(node.posX ?? 4), env, 4),
    posY: evalNumericExpr(String(node.posY ?? 6), env, 6),
    posZ: evalNumericExpr(String(node.posZ ?? 5), env, 5)
  };
}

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
      // Triangulate polygon via fan
      for (let i = 1; i < faceVerts.length - 1; i++) {
        rawIndices.push(faceVerts[0], faceVerts[i], faceVerts[i + 1]);
      }
    }
  }

  if (rawVerts.length < 9 || rawIndices.length < 3) {
    return buildProceduralMesh3D('pyramid', 12);
  }

  // Center & normalize bounding radius to 1.0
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
 * for all 9 built-in primitives (`cube`, `sphere`, `torus`, `cylinder`, `cone`, `pyramid`,
 * `plane`, `icosahedron`, `torus_knot`) PLUS custom `.obj` models!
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
      // +Z
      -0.8, -0.8, 0.8, 0.8, -0.8, 0.8, 0.8, 0.8, 0.8, -0.8, 0.8, 0.8,
      // -Z
      0.8, -0.8, -0.8, -0.8, -0.8, -0.8, -0.8, 0.8, -0.8, 0.8, 0.8, -0.8,
      // +Y
      -0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, -0.8, -0.8, 0.8, -0.8,
      // -Y
      -0.8, -0.8, -0.8, 0.8, -0.8, -0.8, 0.8, -0.8, 0.8, -0.8, -0.8, 0.8,
      // +X
      0.8, -0.8, 0.8, 0.8, -0.8, -0.8, 0.8, 0.8, -0.8, 0.8, 0.8, 0.8,
      // -X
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
    // Bottom cap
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
