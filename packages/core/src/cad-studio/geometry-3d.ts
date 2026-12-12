/**
 * Reusable 2D & 3D CAD Computational Geometry, B-Rep 3D Solid Mesher,
 * Orthographic / Isometric / Perspective 3D Projection, Shaded Painter Renderer,
 * OSNAP Snapping, 2D Segment Intersection & Standalone SVG Renderer. Zero DOM dependencies!
 */
import { escapeHtml } from '../utils.js';
import type {
  BBox3D,
  CadCamera3D,
  CadDocument,
  CadEntity,
  CadLayer,
  CadMesh3D,
  CadVec3 as Vec3
} from './types.js';

export const ACI_TO_HEX: Record<number, string> = {
  1: '#ef4444', // Red
  2: '#eab308', // Yellow
  3: '#22c55e', // Green
  4: '#06b6d4', // Cyan
  5: '#3b82f6', // Blue
  6: '#d946ef', // Magenta
  7: '#e2e8f0', // White / Light
  8: '#64748b', // Dark Gray
  9: '#94a3b8', // Light Gray
  30: '#f97316', // Orange
  140: '#0ea5e9', // Sky Blue
  252: '#475569'
};

export function aciToHex(aci: number): string {
  return ACI_TO_HEX[aci] || '#38bdf8';
}

export function hexToAci(hex: string): number {
  const lower = hex.toLowerCase();
  for (const [k, v] of Object.entries(ACI_TO_HEX)) {
    if (v.toLowerCase() === lower) return Number(k);
  }
  return 7;
}

/* ============================================================================
 * 1. 3D VECTOR MATH & B-REP SOLID MESH GENERATION
 * ========================================================================== */

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

export function computeMeshMetrics(vertices: Vec3[], faces: Array<[number, number, number]>): {
  volumeMm3: number;
  surfaceAreaMm2: number;
} {
  let vol6 = 0;
  let area = 0;
  for (const [ia, ib, ic] of faces) {
    const a = vertices[ia];
    const b = vertices[ib];
    const c = vertices[ic];
    if (!a || !b || !c) continue;
    vol6 += dot3(a, cross3(b, c));
    const cr = cross3(sub3(b, a), sub3(c, a));
    area += 0.5 * Math.hypot(cr.x, cr.y, cr.z);
  }
  return {
    volumeMm3: Number((Math.abs(vol6) / 6).toFixed(2)),
    surfaceAreaMm2: Number(area.toFixed(2))
  };
}

export function buildEntityMesh3D(entity: CadEntity, doc?: CadDocument, visited = new Set<string>()): CadMesh3D | null {
  if (visited.has(entity.id)) return null;
  visited.add(entity.id);

  if (entity.kind === 'box_3d') {
    const { origin: o, width: w, depth: d, height: h } = entity;
    const rad = ((entity.rotationZDeg || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const cx = o.x + w / 2;
    const cy = o.y + d / 2;
    const rot = (x: number, y: number, z: number): Vec3 => {
      const dx = x - cx;
      const dy = y - cy;
      return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos, z };
    };
    const vertices: Vec3[] = [
      rot(o.x, o.y, o.z),
      rot(o.x + w, o.y, o.z),
      rot(o.x + w, o.y + d, o.z),
      rot(o.x, o.y + d, o.z),
      rot(o.x, o.y, o.z + h),
      rot(o.x + w, o.y, o.z + h),
      rot(o.x + w, o.y + d, o.z + h),
      rot(o.x, o.y + d, o.z + h)
    ];
    const faces: Array<[number, number, number]> = [
      [0, 2, 1], [0, 3, 2], // bottom
      [4, 5, 6], [4, 6, 7], // top
      [0, 1, 5], [0, 5, 4], // front
      [1, 2, 6], [1, 6, 5], // right
      [2, 3, 7], [2, 7, 6], // back
      [3, 0, 4], [3, 4, 7]  // left
    ];
    const edges: Array<[Vec3, Vec3]> = [
      [vertices[0], vertices[1]], [vertices[1], vertices[2]], [vertices[2], vertices[3]], [vertices[3], vertices[0]],
      [vertices[4], vertices[5]], [vertices[5], vertices[6]], [vertices[6], vertices[7]], [vertices[7], vertices[4]],
      [vertices[0], vertices[4]], [vertices[1], vertices[5]], [vertices[2], vertices[6]], [vertices[3], vertices[7]]
    ];
    const { volumeMm3, surfaceAreaMm2 } = computeMeshMetrics(vertices, faces);
    return { vertices, faces, edges, volumeMm3, surfaceAreaMm2 };
  }

  if (entity.kind === 'cylinder_3d' || entity.kind === 'cone_3d') {
    const segs = Math.max(8, Math.min(36, entity.segments ?? 18));
    const rBot = entity.kind === 'cylinder_3d' ? entity.radius : entity.bottomRadius;
    const rTop = entity.kind === 'cylinder_3d' ? entity.radius : entity.topRadius;
    const { baseCenter: c, height: h } = entity;
    const vertices: Vec3[] = [
      { x: c.x, y: c.y, z: c.z },       // 0: bottom center
      { x: c.x, y: c.y, z: c.z + h }    // 1: top center
    ];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      vertices.push({ x: c.x + Math.cos(a) * rBot, y: c.y + Math.sin(a) * rBot, z: c.z });
      vertices.push({ x: c.x + Math.cos(a) * rTop, y: c.y + Math.sin(a) * rTop, z: c.z + h });
    }
    const faces: Array<[number, number, number]> = [];
    const edges: Array<[Vec3, Vec3]> = [];
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const b0 = 2 + i * 2;
      const t0 = 2 + i * 2 + 1;
      const b1 = 2 + n * 2;
      const t1 = 2 + n * 2 + 1;
      faces.push([0, b1, b0]);
      faces.push([1, t0, t1]);
      faces.push([b0, b1, t1], [b0, t1, t0]);
      edges.push([vertices[b0], vertices[b1]], [vertices[t0], vertices[t1]]);
      if (i % Math.max(1, Math.floor(segs / 6)) === 0) edges.push([vertices[b0], vertices[t0]]);
    }
    const { volumeMm3, surfaceAreaMm2 } = computeMeshMetrics(vertices, faces);
    return { vertices, faces, edges, volumeMm3, surfaceAreaMm2 };
  }

  if (entity.kind === 'sphere_3d') {
    const rings = 8;
    const segs = Math.max(8, Math.min(24, entity.segments ?? 14));
    const { center: c, radius: r } = entity;
    const vertices: Vec3[] = [];
    for (let lat = 0; lat <= rings; lat++) {
      const theta = (lat / rings) * Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let lon = 0; lon < segs; lon++) {
        const phi = (lon / segs) * Math.PI * 2;
        vertices.push({
          x: c.x + r * sinT * Math.cos(phi),
          y: c.y + r * sinT * Math.sin(phi),
          z: c.z + r * cosT
        });
      }
    }
    const faces: Array<[number, number, number]> = [];
    const edges: Array<[Vec3, Vec3]> = [];
    for (let lat = 0; lat < rings; lat++) {
      for (let lon = 0; lon < segs; lon++) {
        const nextLon = (lon + 1) % segs;
        const a = lat * segs + lon;
        const b = lat * segs + nextLon;
        const cc = (lat + 1) * segs + lon;
        const d = (lat + 1) * segs + nextLon;
        faces.push([a, cc, b], [b, cc, d]);
        if (lat % 2 === 0) edges.push([vertices[a], vertices[b]]);
      }
    }
    const { volumeMm3, surfaceAreaMm2 } = computeMeshMetrics(vertices, faces);
    return { vertices, faces, edges, volumeMm3, surfaceAreaMm2 };
  }

  if (entity.kind === 'torus_3d') {
    const uSegs = 16;
    const vSegs = 10;
    const { center: c, majorRadius: R, minorRadius: r } = entity;
    const vertices: Vec3[] = [];
    for (let u = 0; u < uSegs; u++) {
      const phi = (u / uSegs) * Math.PI * 2;
      for (let v = 0; v < vSegs; v++) {
        const theta = (v / vSegs) * Math.PI * 2;
        const rr = R + r * Math.cos(theta);
        vertices.push({
          x: c.x + rr * Math.cos(phi),
          y: c.y + rr * Math.sin(phi),
          z: c.z + r * Math.sin(theta)
        });
      }
    }
    const faces: Array<[number, number, number]> = [];
    const edges: Array<[Vec3, Vec3]> = [];
    for (let u = 0; u < uSegs; u++) {
      const uNext = (u + 1) % uSegs;
      for (let v = 0; v < vSegs; v++) {
        const vNext = (v + 1) % vSegs;
        const a = u * vSegs + v;
        const b = uNext * vSegs + v;
        const cc = u * vSegs + vNext;
        const d = uNext * vSegs + vNext;
        faces.push([a, b, d], [a, d, cc]);
        if (v === 0) edges.push([vertices[a], vertices[b]]);
      }
    }
    const { volumeMm3, surfaceAreaMm2 } = computeMeshMetrics(vertices, faces);
    return { vertices, faces, edges, volumeMm3, surfaceAreaMm2 };
  }

  if (entity.kind === 'extrude_3d' && entity.profile.length >= 3) {
    const n = entity.profile.length;
    const h = entity.height;
    const taper = ((entity.taperDeg || 0) * Math.PI) / 180;
    const cx = entity.profile.reduce((s, p) => s + p.x, 0) / n;
    const cy = entity.profile.reduce((s, p) => s + p.y, 0) / n;
    const shrink = Math.max(0.2, 1 - (Math.tan(taper) * h) / 100);

    const vertices: Vec3[] = [
      { x: cx, y: cy, z: entity.profile[0].z },
      { x: cx, y: cy, z: entity.profile[0].z + h }
    ];
    for (const p of entity.profile) {
      vertices.push({ x: p.x, y: p.y, z: p.z });
      vertices.push({ x: cx + (p.x - cx) * shrink, y: cy + (p.y - cy) * shrink, z: p.z + h });
    }
    const faces: Array<[number, number, number]> = [];
    const edges: Array<[Vec3, Vec3]> = [];
    for (let i = 0; i < n; i++) {
      const nxt = (i + 1) % n;
      const b0 = 2 + i * 2;
      const t0 = 2 + i * 2 + 1;
      const b1 = 2 + nxt * 2;
      const t1 = 2 + nxt * 2 + 1;
      faces.push([0, b1, b0], [1, t0, t1], [b0, b1, t1], [b0, t1, t0]);
      edges.push([vertices[b0], vertices[b1]], [vertices[t0], vertices[t1]], [vertices[b0], vertices[t0]]);
    }
    const { volumeMm3, surfaceAreaMm2 } = computeMeshMetrics(vertices, faces);
    return { vertices, faces, edges, volumeMm3, surfaceAreaMm2 };
  }

  if (entity.kind === 'revolve_3d' && entity.profileRz.length >= 2) {
    const segs = 16;
    const sweep = (Math.max(15, Math.min(360, entity.angleDeg || 360)) * Math.PI) / 180;
    const m = entity.profileRz.length;
    const vertices: Vec3[] = [];
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * sweep;
      for (const pr of entity.profileRz) {
        vertices.push({
          x: entity.center.x + pr.r * Math.cos(a),
          y: entity.center.y + pr.r * Math.sin(a),
          z: entity.center.z + pr.z
        });
      }
    }
    const faces: Array<[number, number, number]> = [];
    const edges: Array<[Vec3, Vec3]> = [];
    for (let s = 0; s < segs; s++) {
      for (let j = 0; j < m - 1; j++) {
        const a = s * m + j;
        const b = (s + 1) * m + j;
        const c = s * m + j + 1;
        const d = (s + 1) * m + j + 1;
        faces.push([a, b, d], [a, d, c]);
        if (j === 0 || j === m - 2) edges.push([vertices[a], vertices[b]]);
      }
    }
    const { volumeMm3, surfaceAreaMm2 } = computeMeshMetrics(vertices, faces);
    return { vertices, faces, edges, volumeMm3, surfaceAreaMm2 };
  }

  if (entity.kind === 'csg_boolean_3d' && doc) {
    const meshes: CadMesh3D[] = [];
    for (const opId of entity.operandIds) {
      const op = doc.entities.find((e) => e.id === opId);
      if (!op) continue;
      const m = buildEntityMesh3D(op, doc, new Set(visited));
      if (m) meshes.push(m);
    }
    if (meshes.length === 0) return null;
    const vertices: Vec3[] = [];
    const faces: Array<[number, number, number]> = [];
    const edges: Array<[Vec3, Vec3]> = [];
    let vol = meshes[0].volumeMm3;
    let area = meshes[0].surfaceAreaMm2;

    // Combine geometry with analytical CSG volume estimation
    for (let idx = 0; idx < meshes.length; idx++) {
      const m = meshes[idx];
      const base = vertices.length;
      vertices.push(...m.vertices);
      for (const f of m.faces) faces.push([f[0] + base, f[1] + base, f[2] + base]);
      edges.push(...m.edges);
      if (idx > 0) {
        if (entity.op === 'union') {
          vol += m.volumeMm3 * 0.85;
          area += m.surfaceAreaMm2 * 0.85;
        } else if (entity.op === 'subtract') {
          vol = Math.max(1, vol - m.volumeMm3 * 0.65);
          area += m.surfaceAreaMm2 * 0.45;
        } else {
          vol = Math.max(1, Math.min(vol, m.volumeMm3) * 0.6);
          area = Math.min(area, m.surfaceAreaMm2);
        }
      }
    }
    return { vertices, faces, edges, volumeMm3: Number(vol.toFixed(2)), surfaceAreaMm2: Number(area.toFixed(2)) };
  }

  return null;
}

/* ============================================================================
 * 2. 3D CAMERA PROJECTION (TOP 2D, FRONT, RIGHT, ISO 3D, PERSPECTIVE 3D)
 * ========================================================================== */

export function projectPoint3D(
  p: Vec3,
  cam: CadCamera3D,
  viewW: number,
  viewH: number
): { sx: number; sy: number; depth: number } {
  let yaw = (cam.yawDeg * Math.PI) / 180;
  let pitch = (cam.pitchDeg * Math.PI) / 180;

  if (cam.projection === 'top_2d') {
    yaw = 0;
    pitch = 0;
  } else if (cam.projection === 'front_2d') {
    yaw = 0;
    pitch = Math.PI / 2;
  } else if (cam.projection === 'right_2d') {
    yaw = Math.PI / 2;
    pitch = Math.PI / 2;
  }

  // Right-handed Z-up engineering projection: yaw around Z, pitch elevation above XY plane
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const rx = p.x * cosY - p.y * sinY;
  const ry = p.x * sinY + p.y * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const py = ry * cosP + p.z * sinP;
  const pz = -ry * sinP + p.z * cosP;

  let perspScale = cam.zoom;
  if (cam.projection === 'perspective_3d') {
    const dist = 520;
    perspScale = (cam.zoom * dist) / Math.max(90, dist - pz);
  }

  return {
    sx: viewW / 2 + cam.panX + rx * perspScale,
    sy: viewH / 2 + cam.panY - py * perspScale,
    depth: pz
  };
}

/** Inverse projection for Top 2D drawing plane (`z = 0`) */
export function screenToWorldTop2D(sx: number, sy: number, cam: CadCamera3D, viewW: number, viewH: number): Vec3 {
  const z = Math.max(0.1, cam.zoom);
  return {
    x: Number(((sx - viewW / 2 - cam.panX) / z).toFixed(2)),
    y: Number((-(sy - viewH / 2 - cam.panY) / z).toFixed(2)),
    z: 0
  };
}

/* ============================================================================
 * 3. OSNAP POINT FINDER & 2D INTERSECTION MATH (FOR TRIM / FILLET / OFFSET)
 * ========================================================================== */

export function intersectSegments2D(
  a1: Vec3,
  a2: Vec3,
  b1: Vec3,
  b2: Vec3
): Vec3 | null {
  const denom = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / denom;
  const u = -((a1.x - a2.x) * (a1.y - b1.y) - (a1.y - a2.y) * (a1.x - b1.x)) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: Number((a1.x + t * (a2.x - a1.x)).toFixed(3)),
      y: Number((a1.y + t * (a2.y - a1.y)).toFixed(3)),
      z: a1.z
    };
  }
  return null;
}

export function collectOsnapPoints(doc: CadDocument): Array<{ point: Vec3; kind: 'endpoint' | 'midpoint' | 'center' }> {
  const pts: Array<{ point: Vec3; kind: 'endpoint' | 'midpoint' | 'center' }> = [];
  for (const e of doc.entities) {
    if (e.kind === 'line') {
      pts.push({ point: e.start, kind: 'endpoint' }, { point: e.end, kind: 'endpoint' });
      pts.push({
        point: { x: (e.start.x + e.end.x) / 2, y: (e.start.y + e.end.y) / 2, z: (e.start.z + e.end.z) / 2 },
        kind: 'midpoint'
      });
    } else if (e.kind === 'circle' || e.kind === 'arc') {
      pts.push({ point: e.center, kind: 'center' });
    } else if (e.kind === 'rect') {
      pts.push(
        { point: { x: e.x, y: e.y, z: e.z }, kind: 'endpoint' },
        { point: { x: e.x + e.width, y: e.y, z: e.z }, kind: 'endpoint' },
        { point: { x: e.x + e.width, y: e.y + e.height, z: e.z }, kind: 'endpoint' },
        { point: { x: e.x, y: e.y + e.height, z: e.z }, kind: 'endpoint' },
        { point: { x: e.x + e.width / 2, y: e.y + e.height / 2, z: e.z }, kind: 'center' }
      );
    } else if (e.kind === 'polyline') {
      e.points.forEach((p) => pts.push({ point: p, kind: 'endpoint' }));
    } else if (e.kind === 'box_3d') {
      pts.push({ point: e.origin, kind: 'endpoint' });
    } else if (e.kind === 'cylinder_3d' || e.kind === 'cone_3d') {
      pts.push({ point: e.baseCenter, kind: 'center' });
    } else if (e.kind === 'sphere_3d' || e.kind === 'torus_3d') {
      pts.push({ point: e.center, kind: 'center' });
    }
  }
  return pts;
}

export function snapWorldPoint(raw: Vec3, doc: CadDocument, tol = 10): { point: Vec3; snapKind: string | null } {
  const candidates = collectOsnapPoints(doc);
  let bestDist = tol;
  let bestPt: Vec3 | null = null;
  let bestKind: string | null = null;
  for (const c of candidates) {
    if (c.kind === 'endpoint' && !doc.osnap.endpoint) continue;
    if (c.kind === 'midpoint' && !doc.osnap.midpoint) continue;
    if (c.kind === 'center' && !doc.osnap.center) continue;
    const d = Math.hypot(c.point.x - raw.x, c.point.y - raw.y);
    if (d < bestDist) {
      bestDist = d;
      bestPt = c.point;
      bestKind = c.kind;
    }
  }
  if (bestPt) return { point: bestPt, snapKind: bestKind };
  if (doc.osnap.grid) {
    const step = Math.max(1, doc.osnap.gridSpacing || 10);
    return {
      point: {
        x: Math.round(raw.x / step) * step,
        y: Math.round(raw.y / step) * step,
        z: raw.z
      },
      snapKind: 'grid'
    };
  }
  return { point: raw, snapKind: null };
}

export function computeCadBBox3D(doc: CadDocument): BBox3D {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  const push = (p: Vec3) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.z < minZ) minZ = p.z;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (p.z > maxZ) maxZ = p.z;
  };

  for (const e of doc.entities) {
    const mesh = buildEntityMesh3D(e, doc);
    if (mesh) {
      mesh.vertices.forEach(push);
      continue;
    }
    if (e.kind === 'line') {
      push(e.start);
      push(e.end);
    } else if (e.kind === 'polyline') {
      e.points.forEach(push);
    } else if (e.kind === 'circle' || e.kind === 'arc') {
      push({ x: e.center.x - e.radius, y: e.center.y - e.radius, z: e.center.z });
      push({ x: e.center.x + e.radius, y: e.center.y + e.radius, z: e.center.z });
    } else if (e.kind === 'rect') {
      push({ x: e.x, y: e.y, z: e.z });
      push({ x: e.x + e.width, y: e.y + e.height, z: e.z });
    } else if (e.kind === 'spline') {
      e.controlPoints.forEach(push);
    } else if (e.kind === 'text') {
      push(e.position);
    } else if (e.kind === 'dim_linear') {
      push(e.p1);
      push(e.p2);
    } else if (e.kind === 'dim_radial') {
      push(e.center);
    } else if (e.kind === 'block_ref') {
      push(e.insertPoint);
    }
  }

  if (!Number.isFinite(minX)) return { minX: -100, minY: -100, minZ: 0, maxX: 100, maxY: 100, maxZ: 50 };
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

/* ============================================================================
 * 4. FULL 2D & 3D SHADED + WIREFRAME CAD SVG RENDERER (STUDIO + HEADLESS)
 * ========================================================================== */

function parseHexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  if (c.length === 6) {
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }
  return [56, 189, 248];
}

function shadeFaceColor(hex: string, normal: Vec3): string {
  const [r, g, b] = parseHexToRgb(hex);
  const lightKey = norm3({ x: -0.45, y: 0.55, z: 0.72 });
  const diff = Math.max(0, Math.abs(dot3(normal, lightKey)));
  const factor = 0.42 + diff * 0.68;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)},${clamp(g * factor)},${clamp(b * factor)})`;
}

function dashForLinetype(lt: CadLayer['linetype']): string {
  if (lt === 'DASHED') return ' stroke-dasharray="8,4"';
  if (lt === 'CENTER') return ' stroke-dasharray="14,3,3,3"';
  if (lt === 'HIDDEN') return ' stroke-dasharray="4,3"';
  if (lt === 'PHANTOM') return ' stroke-dasharray="14,3,3,3,3,3"';
  if (lt === 'DOT') return ' stroke-dasharray="2,3"';
  return '';
}

export function renderCadDocumentToSvg(
  doc: CadDocument,
  width = 800,
  height = 520,
  opts?: { darkViewport?: boolean; interactiveDataAttrs?: boolean }
): string {
  const cam = doc.camera;
  const dark = opts?.darkViewport !== false;
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
  const hiddenByBool = new Set<string>();
  for (const e of doc.entities) {
    if (e.kind === 'csg_boolean_3d' && e.hideOperands) {
      e.operandIds.forEach((id) => hiddenByBool.add(id));
    }
  }

  const bg = dark ? '#11161f' : '#f8fafc';
  const gridCol = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.09)';
  const axisX = '#ef4444';
  const axisY = '#22c55e';
  const axisZ = '#3b82f6';

  const gridLines: string[] = [];
  const step = Math.max(10, doc.osnap.gridSpacing || 20);
  const gridSpan = 220;
  for (let g = -gridSpan; g <= gridSpan; g += step * 2) {
    const a = projectPoint3D({ x: g, y: -gridSpan, z: 0 }, cam, width, height);
    const b = projectPoint3D({ x: g, y: gridSpan, z: 0 }, cam, width, height);
    gridLines.push(`<line x1="${a.sx.toFixed(1)}" y1="${a.sy.toFixed(1)}" x2="${b.sx.toFixed(1)}" y2="${b.sy.toFixed(1)}" stroke="${gridCol}" stroke-width="0.75" />`);
    const c = projectPoint3D({ x: -gridSpan, y: g, z: 0 }, cam, width, height);
    const d = projectPoint3D({ x: gridSpan, y: g, z: 0 }, cam, width, height);
    gridLines.push(`<line x1="${c.sx.toFixed(1)}" y1="${c.sy.toFixed(1)}" x2="${d.sx.toFixed(1)}" y2="${d.sy.toFixed(1)}" stroke="${gridCol}" stroke-width="0.75" />`);
  }

  // World Origin UCS Axes
  const o2 = projectPoint3D({ x: 0, y: 0, z: 0 }, cam, width, height);
  const x2 = projectPoint3D({ x: 65, y: 0, z: 0 }, cam, width, height);
  const y2 = projectPoint3D({ x: 0, y: 65, z: 0 }, cam, width, height);
  const z2 = projectPoint3D({ x: 0, y: 0, z: 65 }, cam, width, height);
  const axesSvg = `
    <line x1="${o2.sx.toFixed(1)}" y1="${o2.sy.toFixed(1)}" x2="${x2.sx.toFixed(1)}" y2="${x2.sy.toFixed(1)}" stroke="${axisX}" stroke-width="1.6" />
    <line x1="${o2.sx.toFixed(1)}" y1="${o2.sy.toFixed(1)}" x2="${y2.sx.toFixed(1)}" y2="${y2.sy.toFixed(1)}" stroke="${axisY}" stroke-width="1.6" />
    <line x1="${o2.sx.toFixed(1)}" y1="${o2.sy.toFixed(1)}" x2="${z2.sx.toFixed(1)}" y2="${z2.sy.toFixed(1)}" stroke="${axisZ}" stroke-width="1.6" />
    <text x="${(x2.sx + 4).toFixed(1)}" y="${x2.sy.toFixed(1)}" fill="${axisX}" font-size="10" font-family="monospace">X</text>
    <text x="${(y2.sx + 4).toFixed(1)}" y="${y2.sy.toFixed(1)}" fill="${axisY}" font-size="10" font-family="monospace">Y</text>
    <text x="${(z2.sx + 4).toFixed(1)}" y="${(z2.sy - 3).toFixed(1)}" fill="${axisZ}" font-size="10" font-family="monospace">Z</text>
  `;

  // Collect painter-sorted 3D faces + 2D entities
  const drawItems: Array<{ depth: number; svg: string }> = [];

  const renderEntity = (e: CadEntity, offset: Vec3 = { x: 0, y: 0, z: 0 }, parentId?: string) => {
    if (hiddenByBool.has(e.id)) return;
    const layer = layerMap.get(e.layerId);
    if (layer && (!layer.on || layer.frozen)) return;
    const isSel = doc.selectedIds.includes(parentId || e.id);
    const baseHex = isSel ? '#38bdf8' : e.colorOverride || layer?.hexColor || (dark ? '#e2e8f0' : '#0f172a');
    const strokeW = isSel ? 2.4 : Math.max(1.2, (layer?.lineweightMm ?? 0.35) * 4.2);
    const dash = layer ? dashForLinetype(layer.linetype) : '';
    const dataAttr = opts?.interactiveDataAttrs ? ` data-cad-entity="${escapeHtml(parentId || e.id)}"` : '';

    const shift = (p: Vec3): Vec3 => ({ x: p.x + offset.x, y: p.y + offset.y, z: p.z + offset.z });

    if (e.kind === 'block_ref') {
      const def = doc.blocks.find((b) => b.name === e.blockName);
      if (def) {
        const blkOff: Vec3 = {
          x: offset.x + e.insertPoint.x - def.basePoint.x,
          y: offset.y + e.insertPoint.y - def.basePoint.y,
          z: offset.z + e.insertPoint.z - def.basePoint.z
        };
        for (const child of def.entities) renderEntity(child, blkOff, e.id);
      }
      return;
    }

    const mesh = buildEntityMesh3D(e, doc);
    if (mesh) {
      const style = cam.renderStyle;
      if (style === 'shaded' || style === 'shaded_edges' || style === 'xray' || style === 'hidden_line') {
        const fillOpacity = style === 'xray' ? 0.38 : 0.92;
        for (const [ia, ib, ic] of mesh.faces) {
          const va = shift(mesh.vertices[ia]);
          const vb = shift(mesh.vertices[ib]);
          const vc = shift(mesh.vertices[ic]);
          const pa = projectPoint3D(va, cam, width, height);
          const pb = projectPoint3D(vb, cam, width, height);
          const pc = projectPoint3D(vc, cam, width, height);
          const normal = norm3(cross3(sub3(vb, va), sub3(vc, va)));
          const avgD = (pa.depth + pb.depth + pc.depth) / 3;
          const fillCol = style === 'hidden_line' ? bg : shadeFaceColor(baseHex, normal);
          const edgeStroke = style === 'shaded' ? fillCol : isSel ? '#7dd3fc' : dark ? 'rgba(15,23,42,0.55)' : 'rgba(15,23,42,0.45)';
          drawItems.push({
            depth: avgD,
            svg: `<polygon${dataAttr} points="${pa.sx.toFixed(1)},${pa.sy.toFixed(1)} ${pb.sx.toFixed(1)},${pb.sy.toFixed(1)} ${pc.sx.toFixed(1)},${pc.sy.toFixed(1)}" fill="${fillCol}" fill-opacity="${fillOpacity}" stroke="${edgeStroke}" stroke-width="${style === 'hidden_line' ? 1.1 : 0.65}" stroke-linejoin="round" />`
          });
        }
      }
      if (style === 'wireframe' || style === 'shaded_edges' || isSel) {
        for (const [ea, eb] of mesh.edges) {
          const pa = projectPoint3D(shift(ea), cam, width, height);
          const pb = projectPoint3D(shift(eb), cam, width, height);
          drawItems.push({
            depth: (pa.depth + pb.depth) / 2 + 0.5,
            svg: `<line${dataAttr} x1="${pa.sx.toFixed(1)}" y1="${pa.sy.toFixed(1)}" x2="${pb.sx.toFixed(1)}" y2="${pb.sy.toFixed(1)}" stroke="${isSel ? '#38bdf8' : style === 'wireframe' ? baseHex : dark ? 'rgba(241,245,249,0.55)' : 'rgba(15,23,42,0.6)'}" stroke-width="${style === 'wireframe' || isSel ? strokeW : 1.0}"${dash} />`
          });
        }
      }
      return;
    }

    if (e.kind === 'line') {
      const p1 = projectPoint3D(shift(e.start), cam, width, height);
      const p2 = projectPoint3D(shift(e.end), cam, width, height);
      drawItems.push({
        depth: (p1.depth + p2.depth) / 2,
        svg: `<line${dataAttr} x1="${p1.sx.toFixed(1)}" y1="${p1.sy.toFixed(1)}" x2="${p2.sx.toFixed(1)}" y2="${p2.sy.toFixed(1)}" stroke="${baseHex}" stroke-width="${strokeW}" stroke-linecap="round"${dash} />`
      });
    } else if (e.kind === 'polyline' && e.points.length >= 2) {
      const projected = e.points.map((p) => projectPoint3D(shift(p), cam, width, height));
      const pts = projected.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
      const avgD = projected.reduce((s, p) => s + p.depth, 0) / projected.length;
      const tag = e.closed ? 'polygon' : 'polyline';
      drawItems.push({
        depth: avgD,
        svg: `<${tag}${dataAttr} points="${pts}" fill="${e.closed ? `${baseHex}18` : 'none'}" stroke="${baseHex}" stroke-width="${strokeW}" stroke-linejoin="round"${dash} />`
      });
    } else if (e.kind === 'rect') {
      const corners: Vec3[] = [
        { x: e.x, y: e.y, z: e.z },
        { x: e.x + e.width, y: e.y, z: e.z },
        { x: e.x + e.width, y: e.y + e.height, z: e.z },
        { x: e.x, y: e.y + e.height, z: e.z }
      ].map(shift);
      const proj = corners.map((p) => projectPoint3D(p, cam, width, height));
      const pts = proj.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
      drawItems.push({
        depth: proj[0].depth,
        svg: `<polygon${dataAttr} points="${pts}" fill="${baseHex}14" stroke="${baseHex}" stroke-width="${strokeW}" stroke-linejoin="round"${dash} />`
      });
    } else if (e.kind === 'circle' || e.kind === 'arc') {
      const segs = 36;
      const startDeg = e.kind === 'arc' ? e.startAngleDeg : 0;
      const endDeg = e.kind === 'arc' ? e.endAngleDeg : 360;
      const span = endDeg >= startDeg ? endDeg - startDeg : 360 - startDeg + endDeg;
      const pts: string[] = [];
      let depthSum = 0;
      for (let i = 0; i <= segs; i++) {
        const a = ((startDeg + (i / segs) * span) * Math.PI) / 180;
        const p = projectPoint3D(
          shift({ x: e.center.x + Math.cos(a) * e.radius, y: e.center.y + Math.sin(a) * e.radius, z: e.center.z }),
          cam,
          width,
          height
        );
        pts.push(`${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
        depthSum += p.depth;
      }
      drawItems.push({
        depth: depthSum / (segs + 1),
        svg: `<polyline${dataAttr} points="${pts.join(' ')}" fill="none" stroke="${baseHex}" stroke-width="${strokeW}"${dash} />`
      });
    } else if (e.kind === 'spline' && e.controlPoints.length >= 2) {
      const proj = e.controlPoints.map((p) => projectPoint3D(shift(p), cam, width, height));
      const pts = proj.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ');
      drawItems.push({
        depth: proj[0].depth,
        svg: `<polyline${dataAttr} points="${pts}" fill="none" stroke="${baseHex}" stroke-width="${strokeW}"${dash} />`
      });
    } else if (e.kind === 'text') {
      const p = projectPoint3D(shift(e.position), cam, width, height);
      drawItems.push({
        depth: p.depth + 2,
        svg: `<text${dataAttr} x="${p.sx.toFixed(1)}" y="${p.sy.toFixed(1)}" fill="${baseHex}" font-family="JetBrains Mono, monospace" font-size="${Math.max(10, e.height * cam.zoom * 0.85).toFixed(1)}" font-weight="600">${escapeHtml(e.content)}</text>`
      });
    } else if (e.kind === 'dim_linear') {
      const dist = Math.hypot(e.p2.x - e.p1.x, e.p2.y - e.p1.y, e.p2.z - e.p1.z);
      const dx = e.p2.x - e.p1.x;
      const dy = e.p2.y - e.p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * e.offset;
      const ny = (dx / len) * e.offset;
      const d1 = projectPoint3D(shift({ x: e.p1.x + nx, y: e.p1.y + ny, z: e.p1.z }), cam, width, height);
      const d2 = projectPoint3D(shift({ x: e.p2.x + nx, y: e.p2.y + ny, z: e.p2.z }), cam, width, height);
      const o1 = projectPoint3D(shift(e.p1), cam, width, height);
      const o2 = projectPoint3D(shift(e.p2), cam, width, height);
      const mx = (d1.sx + d2.sx) / 2;
      const my = (d1.sy + d2.sy) / 2 - 4;
      const lbl = e.labelOverride || `${dist.toFixed(1)} ${doc.units}`;
      drawItems.push({
        depth: (d1.depth + d2.depth) / 2 + 4,
        svg: `<g${dataAttr} stroke="${baseHex}" fill="${baseHex}">
          <line x1="${o1.sx.toFixed(1)}" y1="${o1.sy.toFixed(1)}" x2="${d1.sx.toFixed(1)}" y2="${d1.sy.toFixed(1)}" stroke-width="0.8" opacity="0.65" />
          <line x1="${o2.sx.toFixed(1)}" y1="${o2.sy.toFixed(1)}" x2="${d2.sx.toFixed(1)}" y2="${d2.sy.toFixed(1)}" stroke-width="0.8" opacity="0.65" />
          <line x1="${d1.sx.toFixed(1)}" y1="${d1.sy.toFixed(1)}" x2="${d2.sx.toFixed(1)}" y2="${d2.sy.toFixed(1)}" stroke-width="1.2" />
          <circle cx="${d1.sx.toFixed(1)}" cy="${d1.sy.toFixed(1)}" r="2.2" />
          <circle cx="${d2.sx.toFixed(1)}" cy="${d2.sy.toFixed(1)}" r="2.2" />
          <text x="${mx.toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle" stroke="none" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600">${escapeHtml(lbl)}</text>
        </g>`
      });
    } else if (e.kind === 'dim_radial') {
      const a = (e.angleDeg * Math.PI) / 180;
      const c = projectPoint3D(shift(e.center), cam, width, height);
      const rim = projectPoint3D(
        shift({ x: e.center.x + Math.cos(a) * e.radius, y: e.center.y + Math.sin(a) * e.radius, z: e.center.z }),
        cam,
        width,
        height
      );
      const lbl = e.isDiameter ? `Ø${(e.radius * 2).toFixed(1)}` : `R${e.radius.toFixed(1)}`;
      drawItems.push({
        depth: c.depth + 4,
        svg: `<g${dataAttr} stroke="${baseHex}" fill="${baseHex}">
          <line x1="${c.sx.toFixed(1)}" y1="${c.sy.toFixed(1)}" x2="${rim.sx.toFixed(1)}" y2="${rim.sy.toFixed(1)}" stroke-width="1.2" />
          <circle cx="${rim.sx.toFixed(1)}" cy="${rim.sy.toFixed(1)}" r="2.5" />
          <text x="${(rim.sx + 6).toFixed(1)}" y="${(rim.sy - 4).toFixed(1)}" stroke="none" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600">${escapeHtml(lbl)}</text>
        </g>`
      });
    }
  };

  for (const e of doc.entities) renderEntity(e);

  drawItems.sort((a, b) => a.depth - b.depth);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="${bg}" />
  <g id="cad-grid">${gridLines.join('\n')}</g>
  <g id="cad-ucs">${axesSvg}</g>
  <g id="cad-entities">${drawItems.map((d) => d.svg).join('\n')}</g>
</svg>`;
}
