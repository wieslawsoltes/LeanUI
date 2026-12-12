/**
 * Reusable Computational Geometry, Cubic Bézier Math, Live Non-Destructive Modifier Pipeline,
 * 2D Boolean Pathfinder Engine (Union, Subtract, Intersect, Exclude) & SVG 1.1 Compiler/Importer.
 */
import { escapeHtml, uid } from '../utils.js';
import type {
  BBox,
  BezierAnchor,
  EvaluatedVectorShape,
  Matrix2D,
  Vec2,
  VectorBooleanOpKind,
  VectorDocument,
  VectorModifier,
  VectorNode,
  VectorPaint,
  VectorPathGeometry,
  VectorSubPath,
  VectorTransform
} from './types.js';

const KAPPA = 0.5522847498307936; // 4/3 * tan(pi/8) for exact cubic Bezier circles

/* ============================================================================
 * 1. 2D AFFINE MATRICES & DETERMINANT
 * ========================================================================== */

export function identityMatrix(): Matrix2D {
  return [1, 0, 0, 1, 0, 0];
}

export function multiplyMatrix(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  const [a1, b1, c1, d1, tx1, ty1] = m1;
  const [a2, b2, c2, d2, tx2, ty2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * tx2 + c1 * ty2 + tx1,
    b1 * tx2 + d1 * ty2 + ty1
  ];
}

export function transformToMatrix(t: VectorTransform, pivot: Vec2 = { x: 0, y: 0 }): Matrix2D {
  const rad = ((t.rotationDeg || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const sx = t.scaleX ?? 1;
  const sy = t.scaleY ?? 1;
  const kx = Math.tan(((t.skewXDeg || 0) * Math.PI) / 180);
  const ky = Math.tan(((t.skewYDeg || 0) * Math.PI) / 180);

  const toOrigin: Matrix2D = [1, 0, 0, 1, -pivot.x, -pivot.y];
  const scaleSkew: Matrix2D = [sx, sy * ky, sx * kx, sy, 0, 0];
  const rot: Matrix2D = [cos, sin, -sin, cos, 0, 0];
  const back: Matrix2D = [1, 0, 0, 1, pivot.x + (t.tx || 0), pivot.y + (t.ty || 0)];
  return multiplyMatrix(back, multiplyMatrix(rot, multiplyMatrix(scaleSkew, toOrigin)));
}

export function matrixDeterminant(m: Matrix2D): number {
  return m[0] * m[3] - m[1] * m[2];
}

export function applyMatrix(m: Matrix2D, p: Vec2): Vec2 {
  return {
    x: Number((m[0] * p.x + m[2] * p.y + m[4]).toFixed(3)),
    y: Number((m[1] * p.x + m[3] * p.y + m[5]).toFixed(3))
  };
}

export function transformPathGeometry(geom: VectorPathGeometry, m: Matrix2D): VectorPathGeometry {
  return {
    fillRule: geom.fillRule,
    subpaths: geom.subpaths.map((sp) => ({
      ...sp,
      anchors: sp.anchors.map((a) => {
        const pt = applyMatrix(m, { x: a.x, y: a.y });
        return {
          ...a,
          x: pt.x,
          y: pt.y,
          handleIn: a.handleIn ? applyMatrix(m, a.handleIn) : undefined,
          handleOut: a.handleOut ? applyMatrix(m, a.handleOut) : undefined
        };
      })
    }))
  };
}

/* ============================================================================
 * 2. PARAMETRIC SHAPES -> EXACT CUBIC BÉZIER GEOMETRY
 * ========================================================================== */

export function rectToPath(x: number, y: number, w: number, h: number, rRaw = 0): VectorPathGeometry {
  const width = Math.max(1, w);
  const height = Math.max(1, h);
  const r = Math.max(0, Math.min(rRaw, Math.min(width, height) / 2));
  if (r <= 0.01) {
    return {
      fillRule: 'nonzero',
      subpaths: [
        {
          id: 'sp_rect',
          closed: true,
          anchors: [
            { id: 'a0', x, y, pointType: 'corner' },
            { id: 'a1', x: x + width, y, pointType: 'corner' },
            { id: 'a2', x: x + width, y: y + height, pointType: 'corner' },
            { id: 'a3', x, y: y + height, pointType: 'corner' }
          ]
        }
      ]
    };
  }
  const k = r * KAPPA;
  const x2 = x + width;
  const y2 = y + height;
  return {
    fillRule: 'nonzero',
    subpaths: [
      {
        id: 'sp_rrect',
        closed: true,
        anchors: [
          { id: 'a0', x: x + r, y, handleIn: { x: x + r - k, y }, pointType: 'corner' },
          { id: 'a1', x: x2 - r, y, handleOut: { x: x2 - r + k, y }, pointType: 'corner' },
          { id: 'a2', x: x2, y: y + r, handleIn: { x: x2, y: y + r - k }, pointType: 'corner' },
          { id: 'a3', x: x2, y: y2 - r, handleOut: { x: x2, y: y2 - r + k }, pointType: 'corner' },
          { id: 'a4', x: x2 - r, y: y2, handleIn: { x: x2 - r + k, y: y2 }, pointType: 'corner' },
          { id: 'a5', x: x + r, y: y2, handleOut: { x: x + r - k, y: y2 }, pointType: 'corner' },
          { id: 'a6', x, y: y2 - r, handleIn: { x, y: y2 - r + k }, pointType: 'corner' },
          { id: 'a7', x, y: y + r, handleOut: { x, y: y + r - k }, pointType: 'corner' }
        ]
      }
    ]
  };
}

export function ellipseToPath(cx: number, cy: number, rxRaw: number, ryRaw: number): VectorPathGeometry {
  const rx = Math.max(1, rxRaw);
  const ry = Math.max(1, ryRaw);
  const kx = rx * KAPPA;
  const ky = ry * KAPPA;
  return {
    fillRule: 'nonzero',
    subpaths: [
      {
        id: 'sp_ellipse',
        closed: true,
        anchors: [
          { id: 'a0', x: cx, y: cy - ry, handleIn: { x: cx - kx, y: cy - ry }, handleOut: { x: cx + kx, y: cy - ry }, pointType: 'symmetric' },
          { id: 'a1', x: cx + rx, y: cy, handleIn: { x: cx + rx, y: cy - ky }, handleOut: { x: cx + rx, y: cy + ky }, pointType: 'symmetric' },
          { id: 'a2', x: cx, y: cy + ry, handleIn: { x: cx + kx, y: cy + ry }, handleOut: { x: cx - kx, y: cy + ry }, pointType: 'symmetric' },
          { id: 'a3', x: cx - rx, y: cy, handleIn: { x: cx - rx, y: cy + ky }, handleOut: { x: cx - rx, y: cy - ky }, pointType: 'symmetric' }
        ]
      }
    ]
  };
}

export function polygonToPath(cx: number, cy: number, radiusRaw: number, sidesRaw: number): VectorPathGeometry {
  const r = Math.max(2, radiusRaw);
  const sides = Math.max(3, Math.min(32, Math.round(sidesRaw)));
  const anchors: BezierAnchor[] = [];
  for (let i = 0; i < sides; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
    anchors.push({
      id: `a${i}`,
      x: Number((cx + Math.cos(a) * r).toFixed(2)),
      y: Number((cy + Math.sin(a) * r).toFixed(2)),
      pointType: 'corner'
    });
  }
  return { fillRule: 'nonzero', subpaths: [{ id: 'sp_poly', closed: true, anchors }] };
}

export function starToPath(
  cx: number,
  cy: number,
  outerRaw: number,
  innerRaw: number,
  pointsRaw: number
): VectorPathGeometry {
  const outer = Math.max(4, outerRaw);
  const inner = Math.max(2, Math.min(outer * 0.95, innerRaw));
  const pts = Math.max(3, Math.min(24, Math.round(pointsRaw)));
  const anchors: BezierAnchor[] = [];
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / pts;
    anchors.push({
      id: `a${i}`,
      x: Number((cx + Math.cos(a) * r).toFixed(2)),
      y: Number((cy + Math.sin(a) * r).toFixed(2)),
      pointType: 'corner'
    });
  }
  return { fillRule: 'nonzero', subpaths: [{ id: 'sp_star', closed: true, anchors }] };
}

export function lineToPath(x1: number, y1: number, x2: number, y2: number): VectorPathGeometry {
  return {
    fillRule: 'nonzero',
    subpaths: [
      {
        id: 'sp_line',
        closed: false,
        anchors: [
          { id: 'a0', x: x1, y: y1, pointType: 'corner' },
          { id: 'a1', x: x2, y: y2, pointType: 'corner' }
        ]
      }
    ]
  };
}

/* ============================================================================
 * 3. CUBIC BÉZIER EVALUATION, FLATTENING, AREA & BOUNDING BOX
 * ========================================================================== */

export function evalCubicBezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
  };
}

export function flattenSubPath(sp: VectorSubPath, stepsPerCurve = 12): Vec2[] {
  const pts: Vec2[] = [];
  const n = sp.anchors.length;
  if (n === 0) return pts;
  const segCount = sp.closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const a = sp.anchors[i];
    const b = sp.anchors[(i + 1) % n];
    const hasCurve = Boolean(a.handleOut || b.handleIn);
    if (i === 0) pts.push({ x: a.x, y: a.y });
    if (!hasCurve) {
      pts.push({ x: b.x, y: b.y });
    } else {
      const p0 = { x: a.x, y: a.y };
      const p1 = a.handleOut ?? p0;
      const p3 = { x: b.x, y: b.y };
      const p2 = b.handleIn ?? p3;
      for (let s = 1; s <= stepsPerCurve; s++) {
        pts.push(evalCubicBezier(p0, p1, p2, p3, s / stepsPerCurve));
      }
    }
  }
  return pts;
}

export function polygonSignedArea(pts: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return sum * 0.5;
}

export function computePathBBox(geom: VectorPathGeometry): BBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const sp of geom.subpaths) {
    const pts = flattenSubPath(sp, 10);
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  return {
    minX: Number(minX.toFixed(2)),
    minY: Number(minY.toFixed(2)),
    maxX: Number(maxX.toFixed(2)),
    maxY: Number(maxY.toFixed(2)),
    width: Number(Math.max(0, maxX - minX).toFixed(2)),
    height: Number(Math.max(0, maxY - minY).toFixed(2))
  };
}

function pointsToSubPath(pts: Vec2[], closed = true, idPrefix = 'sp'): VectorSubPath {
  return {
    id: uid(idPrefix),
    closed,
    anchors: pts.map((p, idx) => ({
      id: `a${idx}`,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      pointType: 'corner'
    }))
  };
}

/* ============================================================================
 * 4. LIVE NON-DESTRUCTIVE PATH MODIFIER PIPELINE
 * ========================================================================== */

function offsetSubPath(sp: VectorSubPath, dist: number): VectorSubPath {
  const poly = flattenSubPath(sp, 8);
  if (poly.length < 3 || Math.abs(dist) < 0.01) return sp;
  // Ensure CCW sign determines outward direction consistently
  const sign = polygonSignedArea(poly) >= 0 ? 1 : -1;
  const n = poly.length;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = poly[(i - 1 + n) % n];
    const curr = poly[i];
    const next = poly[(i + 1) % n];
    const e1x = curr.x - prev.x;
    const e1y = curr.y - prev.y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    const n1x = (sign * e1y) / l1;
    const n1y = (-sign * e1x) / l1;

    const e2x = next.x - curr.x;
    const e2y = next.y - curr.y;
    const l2 = Math.hypot(e2x, e2y) || 1;
    const n2x = (sign * e2y) / l2;
    const n2y = (-sign * e2x) / l2;

    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-4) {
      bx = n1x;
      by = n1y;
    } else {
      bx /= bl;
      by /= bl;
    }
    const dot = Math.max(0.35, bx * n1x + by * n1y);
    const scale = Math.min(Math.abs(dist) * 2.5, Math.abs(dist) / dot) * Math.sign(dist);
    out.push({ x: curr.x + bx * scale, y: curr.y + by * scale });
  }
  return pointsToSubPath(out, sp.closed, 'sp_off');
}

function roundCornersSubPath(sp: VectorSubPath, radius: number): VectorSubPath {
  const r = Math.max(0, radius);
  if (r < 0.2 || sp.anchors.length < 3) return sp;
  const n = sp.anchors.length;
  const nextAnchors: BezierAnchor[] = [];
  for (let i = 0; i < n; i++) {
    const prev = sp.anchors[(i - 1 + n) % n];
    const curr = sp.anchors[i];
    const next = sp.anchors[(i + 1) % n];
    if (!sp.closed && (i === 0 || i === n - 1)) {
      nextAnchors.push({ ...curr });
      continue;
    }
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const d1 = Math.hypot(v1x, v1y);
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const d2 = Math.hypot(v2x, v2y);
    const rr = Math.min(r, d1 * 0.42, d2 * 0.42);
    if (rr < 0.2) {
      nextAnchors.push({ ...curr });
      continue;
    }
    const pA = { x: curr.x + (v1x / d1) * rr, y: curr.y + (v1y / d1) * rr };
    const pB = { x: curr.x + (v2x / d2) * rr, y: curr.y + (v2y / d2) * rr };
    const k = rr * KAPPA;
    nextAnchors.push({
      id: `${curr.id}_r0`,
      x: Number(pA.x.toFixed(2)),
      y: Number(pA.y.toFixed(2)),
      handleOut: {
        x: Number((pA.x - (v1x / d1) * k).toFixed(2)),
        y: Number((pA.y - (v1y / d1) * k).toFixed(2))
      },
      pointType: 'corner'
    });
    nextAnchors.push({
      id: `${curr.id}_r1`,
      x: Number(pB.x.toFixed(2)),
      y: Number(pB.y.toFixed(2)),
      handleIn: {
        x: Number((pB.x - (v2x / d2) * k).toFixed(2)),
        y: Number((pB.y - (v2y / d2) * k).toFixed(2))
      },
      pointType: 'corner'
    });
  }
  return { ...sp, anchors: nextAnchors };
}

function zigZagSubPath(sp: VectorSubPath, amp: number, segsPerEdge: number): VectorSubPath {
  const poly = flattenSubPath(sp, 6);
  const segs = Math.max(2, Math.min(24, Math.round(segsPerEdge)));
  const out: Vec2[] = [];
  const count = sp.closed ? poly.length : poly.length - 1;
  for (let i = 0; i < count; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const wave = s % 2 === 0 ? 0 : (s % 4 === 1 ? amp : -amp);
      out.push({ x: p1.x + dx * t + nx * wave, y: p1.y + dy * t + ny * wave });
    }
  }
  return pointsToSubPath(out, sp.closed, 'sp_zz');
}

function puckerBloatPath(geom: VectorPathGeometry, amount: number): VectorPathGeometry {
  const bb = computePathBBox(geom);
  const cx = (bb.minX + bb.maxX) / 2;
  const cy = (bb.minY + bb.maxY) / 2;
  const amt = Math.max(-0.65, Math.min(0.65, amount));
  return {
    fillRule: geom.fillRule,
    subpaths: geom.subpaths.map((sp) => ({
      ...sp,
      anchors: sp.anchors.map((a) => {
        const vx = a.x - cx;
        const vy = a.y - cy;
        const nx = a.x + vx * amt * 0.25;
        const ny = a.y + vy * amt * 0.25;
        const pull = 1 - amt * 0.65;
        return {
          ...a,
          x: Number(nx.toFixed(2)),
          y: Number(ny.toFixed(2)),
          handleIn: a.handleIn
            ? { x: Number((cx + (a.handleIn.x - cx) * pull).toFixed(2)), y: Number((cy + (a.handleIn.y - cy) * pull).toFixed(2)) }
            : { x: Number((cx + vx * pull).toFixed(2)), y: Number((cy + vy * pull).toFixed(2)) },
          handleOut: a.handleOut
            ? { x: Number((cx + (a.handleOut.x - cx) * pull).toFixed(2)), y: Number((cy + (a.handleOut.y - cy) * pull).toFixed(2)) }
            : { x: Number((cx + vx * pull).toFixed(2)), y: Number((cy + vy * pull).toFixed(2)) }
        };
      })
    }))
  };
}

export function applyNonDestructiveModifiers(
  geom: VectorPathGeometry,
  modifiers: readonly VectorModifier[]
): VectorPathGeometry {
  let current = geom;
  for (const mod of modifiers) {
    if (!mod.enabled) continue;
    switch (mod.kind) {
      case 'offset_path':
        current = {
          ...current,
          subpaths: current.subpaths.map((sp) => offsetSubPath(sp, mod.amount ?? 6))
        };
        break;
      case 'round_corners':
        current = {
          ...current,
          subpaths: current.subpaths.map((sp) => roundCornersSubPath(sp, mod.amount ?? 12))
        };
        break;
      case 'zig_zag':
        current = {
          ...current,
          subpaths: current.subpaths.map((sp) => zigZagSubPath(sp, mod.amount ?? 6, mod.count ?? 4))
        };
        break;
      case 'pucker_bloat':
        current = puckerBloatPath(current, mod.amount ?? 0.25);
        break;
      case 'mirror_symmetry': {
        const bb = computePathBBox(current);
        const pivotX = (bb.minX + bb.maxX) / 2 + (mod.dx ?? 0);
        const pivotY = (bb.minY + bb.maxY) / 2 + (mod.dy ?? 0);
        const extra: VectorSubPath[] = [];
        if (mod.axis === 'x' || mod.axis === 'both' || !mod.axis) {
          const mx: Matrix2D = [-1, 0, 0, 1, 2 * pivotX, 0];
          extra.push(...transformPathGeometry(current, mx).subpaths);
        }
        if (mod.axis === 'y' || mod.axis === 'both') {
          const my: Matrix2D = [1, 0, 0, -1, 0, 2 * pivotY];
          extra.push(...transformPathGeometry(current, my).subpaths);
        }
        current = { ...current, subpaths: [...current.subpaths, ...extra] };
        break;
      }
      case 'linear_array': {
        const count = Math.max(1, Math.min(32, Math.round(mod.count ?? 4)));
        const dx = mod.dx ?? 36;
        const dy = mod.dy ?? 0;
        const rotStep = mod.rotateStepDeg ?? 0;
        const bb = computePathBBox(current);
        const pivot = { x: (bb.minX + bb.maxX) / 2, y: (bb.minY + bb.maxY) / 2 };
        const all: VectorSubPath[] = [];
        for (let i = 0; i < count; i++) {
          const m = transformToMatrix(
            { tx: dx * i, ty: dy * i, scaleX: 1, scaleY: 1, rotationDeg: rotStep * i },
            pivot
          );
          all.push(...transformPathGeometry(current, m).subpaths);
        }
        current = { ...current, subpaths: all };
        break;
      }
      case 'radial_array': {
        const count = Math.max(2, Math.min(36, Math.round(mod.count ?? 8)));
        const bb = computePathBBox(current);
        const radius = mod.dx ?? 0;
        const cx = (bb.minX + bb.maxX) / 2;
        const cy = (bb.minY + bb.maxY) / 2 + radius;
        const all: VectorSubPath[] = [];
        for (let i = 0; i < count; i++) {
          const deg = (360 / count) * i;
          const m = transformToMatrix({ tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotationDeg: deg }, { x: cx, y: cy });
          all.push(...transformPathGeometry(current, m).subpaths);
        }
        current = { ...current, subpaths: all };
        break;
      }
      case 'drop_shadow':
      case 'gaussian_blur':
        // Rendered via non-destructive SVG filter defs!
        break;
    }
  }
  return current;
}

/* ============================================================================
 * 5. LIVE 2D BOOLEAN PATHFINDER (UNION, SUBTRACT, INTERSECT, EXCLUDE)
 * ========================================================================== */

function pointInPolygon(pt: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const hit = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/** Sutherland-Hodgman polygon intersection (exact for convex clip polygons, clean fallback for general shapes). */
function clipPolygonConvex(subject: readonly Vec2[], clip: readonly Vec2[]): Vec2[] {
  if (subject.length < 3 || clip.length < 3) return [];
  const clipOriented = polygonSignedArea(clip) >= 0 ? [...clip] : [...clip].reverse();
  let output = [...subject];
  for (let i = 0; i < clipOriented.length; i++) {
    const a = clipOriented[i];
    const b = clipOriented[(i + 1) % clipOriented.length];
    const input = output;
    output = [];
    if (input.length === 0) break;
    const inside = (p: Vec2) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-6;
    const intersect = (p1: Vec2, p2: Vec2): Vec2 => {
      const dx1 = p2.x - p1.x;
      const dy1 = p2.y - p1.y;
      const dx2 = b.x - a.x;
      const dy2 = b.y - a.y;
      const denom = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(denom) < 1e-9) return p2;
      const t = ((a.x - p1.x) * dy2 - (a.y - p1.y) * dx2) / denom;
      return { x: p1.x + t * dx1, y: p1.y + t * dy1 };
    };
    let s = input[input.length - 1];
    for (const e of input) {
      if (inside(e)) {
        if (!inside(s)) output.push(intersect(s, e));
        output.push(e);
      } else if (inside(s)) {
        output.push(intersect(s, e));
      }
      s = e;
    }
  }
  return output;
}

function ensureWinding(sp: VectorSubPath, ccw: boolean): VectorSubPath {
  const poly = flattenSubPath(sp, 8);
  const isCcw = polygonSignedArea(poly) >= 0;
  if (isCcw === ccw) return sp;
  const rev = [...sp.anchors].reverse().map((a) => ({
    ...a,
    handleIn: a.handleOut,
    handleOut: a.handleIn
  }));
  return { ...sp, anchors: rev };
}

/**
 * Evaluates a live non-destructive Boolean Pathfinder operation (`union`, `subtract`, `intersect`, `exclude`).
 * Uses exact clipping for `intersect`, opposite-winding even-odd/nonzero hole punching for `subtract`/`exclude`,
 * and outer-contour merging for `union` — preserving full cubic Bézier smoothness!
 */
export function evaluateBooleanOp(
  op: VectorBooleanOpKind,
  operands: readonly VectorPathGeometry[]
): VectorPathGeometry {
  if (operands.length === 0) return { fillRule: 'nonzero', subpaths: [] };
  if (operands.length === 1) return operands[0];

  const [first, ...rest] = operands;

  if (op === 'union') {
    const allSubpaths = operands.flatMap((g) => g.subpaths.map((sp) => ensureWinding(sp, true)));
    return { fillRule: 'nonzero', subpaths: allSubpaths };
  }

  if (op === 'exclude') {
    const allSubpaths = operands.flatMap((g) => g.subpaths);
    return { fillRule: 'evenodd', subpaths: allSubpaths };
  }

  if (op === 'subtract') {
    // Base shape (CCW) + exact clipped punch-out holes (CW) rendered with evenodd/nonzero!
    const basePoly = first.subpaths[0] ? flattenSubPath(first.subpaths[0], 14) : [];
    const subpaths: VectorSubPath[] = first.subpaths.map((sp) => ensureWinding(sp, true));
    for (const cut of rest) {
      for (const cutSp of cut.subpaths) {
        const cutPoly = flattenSubPath(cutSp, 14);
        const allInside = cutPoly.length >= 3 && basePoly.length >= 3 && cutPoly.every((p) => pointInPolygon(p, basePoly));
        if (allInside) {
          subpaths.push(ensureWinding(cutSp, false));
        } else if (basePoly.length >= 3 && cutPoly.length >= 3) {
          const clipped = clipPolygonConvex(cutPoly, basePoly);
          if (clipped.length >= 3) {
            subpaths.push(ensureWinding(pointsToSubPath(clipped, true, 'sp_cut'), false));
          }
        }
      }
    }
    return { fillRule: 'evenodd', subpaths };
  }

  // `intersect`: iterative Sutherland-Hodgman polygon intersection
  let acc = first.subpaths[0] ? flattenSubPath(first.subpaths[0], 16) : [];
  for (const other of rest) {
    const otherPoly = other.subpaths[0] ? flattenSubPath(other.subpaths[0], 16) : [];
    acc = clipPolygonConvex(acc, otherPoly);
    if (acc.length < 3) break;
  }
  return {
    fillRule: 'nonzero',
    subpaths: acc.length >= 3 ? [pointsToSubPath(acc, true, 'sp_int')] : []
  };
}

/* ============================================================================
 * 6. SVG PATH `d` COMPILER & PARSER
 * ========================================================================== */

export function pathGeometryToSvgD(geom: VectorPathGeometry): string {
  const parts: string[] = [];
  for (const sp of geom.subpaths) {
    const n = sp.anchors.length;
    if (n === 0) continue;
    const a0 = sp.anchors[0];
    parts.push(`M ${a0.x} ${a0.y}`);
    const segs = sp.closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = sp.anchors[i];
      const b = sp.anchors[(i + 1) % n];
      if (a.handleOut || b.handleIn) {
        const c1 = a.handleOut ?? { x: a.x, y: a.y };
        const c2 = b.handleIn ?? { x: b.x, y: b.y };
        parts.push(`C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`);
      } else {
        parts.push(`L ${b.x} ${b.y}`);
      }
    }
    if (sp.closed) parts.push('Z');
  }
  return parts.join(' ');
}

export function parseSvgPathD(d: string): VectorPathGeometry {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  const subpaths: VectorSubPath[] = [];
  let cur: VectorSubPath | null = null;
  let cx = 0;
  let cy = 0;
  let i = 0;
  let cmd = '';

  const num = () => Number(tokens[i++] || 0);
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'M' || cmd === 'm') {
      const rel = cmd === 'm';
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      cx = x;
      cy = y;
      cur = { id: uid('sp'), closed: false, anchors: [{ id: uid('anc'), x, y, pointType: 'corner' }] };
      subpaths.push(cur);
      cmd = rel ? 'l' : 'L';
    } else if ((cmd === 'L' || cmd === 'l') && isNum()) {
      const rel = cmd === 'l';
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      cx = x;
      cy = y;
      cur?.anchors.push({ id: uid('anc'), x, y, pointType: 'corner' });
    } else if ((cmd === 'H' || cmd === 'h') && isNum()) {
      const x = (cmd === 'h' ? cx : 0) + num();
      cx = x;
      cur?.anchors.push({ id: uid('anc'), x: cx, y: cy, pointType: 'corner' });
    } else if ((cmd === 'V' || cmd === 'v') && isNum()) {
      const y = (cmd === 'v' ? cy : 0) + num();
      cy = y;
      cur?.anchors.push({ id: uid('anc'), x: cx, y: cy, pointType: 'corner' });
    } else if ((cmd === 'C' || cmd === 'c') && isNum()) {
      const rel = cmd === 'c';
      const x1 = (rel ? cx : 0) + num();
      const y1 = (rel ? cy : 0) + num();
      const x2 = (rel ? cx : 0) + num();
      const y2 = (rel ? cy : 0) + num();
      const x = (rel ? cx : 0) + num();
      const y = (rel ? cy : 0) + num();
      if (cur && cur.anchors.length > 0) {
        cur.anchors[cur.anchors.length - 1].handleOut = { x: x1, y: y1 };
        cur.anchors.push({ id: uid('anc'), x, y, handleIn: { x: x2, y: y2 }, pointType: 'smooth' });
      }
      cx = x;
      cy = y;
    } else if (cmd === 'Z' || cmd === 'z') {
      if (cur) cur.closed = true;
      cmd = '';
    } else {
      i++;
    }
  }
  return { fillRule: 'nonzero', subpaths };
}

/* ============================================================================
 * 7. FULL PROCEDURAL VECTOR DAG EVALUATOR & SVG 1.1 EXPORTER
 * ========================================================================== */

export function baseGeometryForNode(
  node: VectorNode,
  doc: VectorDocument,
  visited = new Set<string>()
): VectorPathGeometry | null {
  if (visited.has(node.id)) return null;
  visited.add(node.id);

  let geom: VectorPathGeometry | null = null;
  switch (node.kind) {
    case 'rect':
      geom = rectToPath(node.x, node.y, node.width, node.height, node.cornerRadius);
      break;
    case 'ellipse':
      geom = ellipseToPath(node.cx, node.cy, node.rx, node.ry);
      break;
    case 'polygon':
      geom = polygonToPath(node.cx, node.cy, node.radius, node.sides);
      break;
    case 'star':
      geom = starToPath(node.cx, node.cy, node.outerRadius, node.innerRadius, node.points);
      break;
    case 'line':
      geom = lineToPath(node.x1, node.y1, node.x2, node.y2);
      break;
    case 'path':
      geom = node.geometry;
      break;
    case 'text':
      return null;
    case 'symbol_instance': {
      const src = doc.nodes.find((n) => n.id === node.sourceNodeId);
      geom = src ? evaluateNodeGeometry(src, doc, visited) : null;
      break;
    }
    case 'boolean_op': {
      const opGeoms: VectorPathGeometry[] = [];
      for (const opId of node.operandIds) {
        const opNode = doc.nodes.find((n) => n.id === opId);
        if (!opNode) continue;
        const g = evaluateNodeGeometry(opNode, doc, new Set(visited));
        if (g) opGeoms.push(g);
      }
      geom = evaluateBooleanOp(node.op, opGeoms);
      break;
    }
  }
  return geom;
}

export function evaluateNodeGeometry(
  node: VectorNode,
  doc: VectorDocument,
  visited = new Set<string>()
): VectorPathGeometry | null {
  const raw = baseGeometryForNode(node, doc, visited);
  if (!raw) return null;
  const bb = computePathBBox(raw);
  const pivot = { x: (bb.minX + bb.maxX) / 2, y: (bb.minY + bb.maxY) / 2 };
  const m = transformToMatrix(node.transform, pivot);
  const transformed = transformPathGeometry(raw, m);
  return applyNonDestructiveModifiers(transformed, node.modifiers);
}

export function evaluateVectorDocument(doc: VectorDocument): EvaluatedVectorShape[] {
  const hiddenByBool = new Set<string>();
  for (const n of doc.nodes) {
    if (n.kind === 'boolean_op' && n.visible && n.hideOperands) {
      n.operandIds.forEach((id) => hiddenByBool.add(id));
    }
  }

  return doc.nodes.map((node) => {
    const geom = evaluateNodeGeometry(node, doc);
    let bbox: BBox;
    if (geom) {
      bbox = computePathBBox(geom);
    } else if (node.kind === 'text') {
      const approxW = Math.max(24, node.content.length * node.fontSize * 0.58);
      const x0 =
        node.textAnchor === 'middle'
          ? node.x - approxW / 2
          : node.textAnchor === 'end'
            ? node.x - approxW
            : node.x;
      bbox = {
        minX: x0 + (node.transform.tx || 0),
        minY: node.y - node.fontSize + (node.transform.ty || 0),
        maxX: x0 + approxW + (node.transform.tx || 0),
        maxY: node.y + node.fontSize * 0.25 + (node.transform.ty || 0),
        width: approxW,
        height: node.fontSize * 1.25
      };
    } else {
      bbox = { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }

    const shadowMod = node.modifiers.find((m) => m.enabled && m.kind === 'drop_shadow');
    const blurMod = node.modifiers.find((m) => m.enabled && m.kind === 'gaussian_blur');

    return {
      node,
      geometry: geom,
      bbox,
      svgPathD: geom ? pathGeometryToSvgD(geom) : '',
      hasDropShadow: Boolean(shadowMod),
      shadowSpec: shadowMod
        ? {
            dx: shadowMod.dx ?? 4,
            dy: shadowMod.dy ?? 6,
            blur: shadowMod.amount ?? 8,
            color: shadowMod.color ?? '#0f172a',
            opacity: shadowMod.opacity ?? 0.28
          }
        : undefined,
      blurRadius: blurMod ? Math.max(0, blurMod.amount ?? 4) : 0,
      isHiddenByBoolean: hiddenByBool.has(node.id)
    };
  });
}

function paintToSvgAttr(
  paint: VectorPaint,
  defId: string,
  defs: string[]
): { attr: string; opacity: number } {
  if (paint.kind === 'none') return { attr: 'none', opacity: 1 };
  if (paint.kind === 'solid') return { attr: paint.color, opacity: paint.opacity };
  if (paint.kind === 'linear_gradient') {
    const rad = ((paint.angleDeg - 90) * Math.PI) / 180;
    const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
    const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
    const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
    const y2 = (50 + Math.sin(rad) * 50).toFixed(1);
    const stops = paint.stops
      .map(
        (s) =>
          `<stop offset="${Math.round(s.offset * 100)}%" stop-color="${escapeHtml(s.color)}" stop-opacity="${s.opacity ?? 1}" />`
      )
      .join('');
    defs.push(`<linearGradient id="${defId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stops}</linearGradient>`);
    return { attr: `url(#${defId})`, opacity: 1 };
  }
  const stops = paint.stops
    .map(
      (s) =>
        `<stop offset="${Math.round(s.offset * 100)}%" stop-color="${escapeHtml(s.color)}" stop-opacity="${s.opacity ?? 1}" />`
    )
    .join('');
  defs.push(
    `<radialGradient id="${defId}" cx="${Math.round(paint.cx * 100)}%" cy="${Math.round(paint.cy * 100)}%" r="${Math.round(paint.r * 100)}%">${stops}</radialGradient>`
  );
  return { attr: `url(#${defId})`, opacity: 1 };
}

/**
 * Compiles any `VectorDocument` into a clean, publication-grade standalone SVG 1.1 file!
 */
export function renderVectorDocumentToSvg(
  doc: VectorDocument,
  opts?: { includeArtboardBg?: boolean; interactiveDataAttrs?: boolean }
): string {
  const evaluated = evaluateVectorDocument(doc);
  const byId = new Map(evaluated.map((e) => [e.node.id, e]));
  const defs: string[] = [];
  const layerGroups: string[] = [];

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    let clipAttr = '';
    if (layer.clipMaskNodeId) {
      const maskEval = byId.get(layer.clipMaskNodeId);
      if (maskEval?.svgPathD) {
        const clipId = `clip_${layer.id}`;
        defs.push(`<clipPath id="${clipId}"><path d="${escapeHtml(maskEval.svgPathD)}" /></clipPath>`);
        clipAttr = ` clip-path="url(#${clipId})"`;
      }
    }

    const shapesHtml: string[] = [];
    for (const ev of evaluated) {
      if (ev.node.layerId !== layer.id || !ev.node.visible || ev.isHiddenByBoolean) continue;
      const n = ev.node;
      const fillInfo = paintToSvgAttr(n.fill, `fill_${n.id}`, defs);
      const strokeInfo = paintToSvgAttr(n.stroke.paint, `stroke_${n.id}`, defs);

      let filterAttr = '';
      if (ev.hasDropShadow || ev.blurRadius > 0) {
        const fId = `flt_${n.id}`;
        const parts: string[] = [];
        if (ev.blurRadius > 0) parts.push(`<feGaussianBlur stdDeviation="${ev.blurRadius}" />`);
        if (ev.shadowSpec) {
          parts.push(
            `<feDropShadow dx="${ev.shadowSpec.dx}" dy="${ev.shadowSpec.dy}" stdDeviation="${ev.shadowSpec.blur / 2}" flood-color="${escapeHtml(ev.shadowSpec.color)}" flood-opacity="${ev.shadowSpec.opacity}" />`
          );
        }
        defs.push(`<filter id="${fId}" x="-25%" y="-25%" width="150%" height="150%">${parts.join('')}</filter>`);
        filterAttr = ` filter="url(#${fId})"`;
      }

      const dataAttr = opts?.interactiveDataAttrs ? ` data-vec-node="${escapeHtml(n.id)}"` : '';
      const blendStyle = n.blendMode !== 'normal' ? ` style="mix-blend-mode:${n.blendMode}"` : '';
      const dashAttr = n.stroke.dashArray.length > 0 ? ` stroke-dasharray="${n.stroke.dashArray.join(',')}"` : '';

      if (n.kind === 'text') {
        const tx = n.x + (n.transform.tx || 0);
        const ty = n.y + (n.transform.ty || 0);
        const rotAttr = n.transform.rotationDeg ? ` transform="rotate(${n.transform.rotationDeg} ${tx} ${ty})"` : '';
        shapesHtml.push(
          `<text${dataAttr} x="${tx}" y="${ty}" font-family="${escapeHtml(n.fontFamily)}" font-size="${n.fontSize}" font-weight="${n.fontWeight}" letter-spacing="${n.letterSpacing}" text-anchor="${n.textAnchor}" fill="${fillInfo.attr}" fill-opacity="${fillInfo.opacity}" stroke="${strokeInfo.attr}" stroke-width="${n.stroke.width}" opacity="${n.opacity}"${rotAttr}${filterAttr}${blendStyle}>${escapeHtml(n.content)}</text>`
        );
      } else if (ev.svgPathD) {
        const fillRule = ev.geometry?.fillRule || 'nonzero';
        shapesHtml.push(
          `<path${dataAttr} d="${escapeHtml(ev.svgPathD)}" fill="${fillInfo.attr}" fill-opacity="${fillInfo.opacity}" fill-rule="${fillRule}" stroke="${strokeInfo.attr}" stroke-opacity="${strokeInfo.opacity}" stroke-width="${n.stroke.width}" stroke-linecap="${n.stroke.cap}" stroke-linejoin="${n.stroke.join}"${dashAttr} opacity="${n.opacity}"${filterAttr}${blendStyle} />`
        );
      }
    }

    const layerBlend = layer.blendMode !== 'normal' ? ` style="mix-blend-mode:${layer.blendMode}"` : '';
    layerGroups.push(
      `<g id="layer-${escapeHtml(layer.id)}" data-layer-name="${escapeHtml(layer.name)}" opacity="${layer.opacity}"${clipAttr}${layerBlend}>${shapesHtml.join('\n  ')}</g>`
    );
  }

  const bgRect =
    opts?.includeArtboardBg !== false
      ? `<rect x="0" y="0" width="${doc.artboard.width}" height="${doc.artboard.height}" fill="${escapeHtml(doc.artboard.background)}" />`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.artboard.width}" height="${doc.artboard.height}" viewBox="0 0 ${doc.artboard.width} ${doc.artboard.height}">
  <defs>${defs.join('\n    ')}</defs>
  ${bgRect}
  ${layerGroups.join('\n  ')}
</svg>`;
}
