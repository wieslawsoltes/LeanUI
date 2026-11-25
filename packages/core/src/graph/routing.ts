import type { WireRoutingMode } from '../types.js';

export interface Point2D {
  x: number;
  y: number;
}

export interface RouteObstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RouteEdgeInput {
  id: string;
  fromNode: string;
  toNode: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RoutedEdge {
  id: string;
  mode: WireRoutingMode;
  /** Collision-free polyline points (also used for exact hit-testing & drop-splitting). */
  points: Point2D[];
  /** Ready-to-render SVG `d` attribute (with rounded corners, crossing bridge hops, or smooth splines). */
  svgPath: string;
  /** Exact world point along the routed wire for port-type labels & delete badges (never floating off-wire). */
  labelPoint: Point2D;
  /** True if the router detoured around at least one obstacle or back-edge loop. */
  detoured: boolean;
  /** Number of 90-degree bends (for orthogonal/detour quality telemetry). */
  bends: number;
  /** Number of edge-edge crossings along this routed wire. */
  crossings: number;
}

export interface RouteGraphOptions {
  mode: WireRoutingMode;
  /** Clearance padding around every node obstacle box in world px (default: 14). */
  margin?: number;
  /** Port exit/entry straight stub length in world px (default: 22). */
  stubLength?: number;
  /** Enable Libavoid-style parallel segment nudging / track separation (default: true). */
  enableNudging?: boolean;
  /** Enable miniature bridge hops where orthogonal wires cross (default: true). */
  enableCrossingHops?: boolean;
  /** Corner rounding radius for orthogonal mode (default: 9). */
  cornerRadius?: number;
}

interface InflatedRect {
  id: string;
  l: number;
  t: number;
  r: number;
  b: number;
  rawL: number;
  rawT: number;
  rawR: number;
  rawB: number;
}

const EPS = 0.5;
const BEND_PENALTY = 56;
const REVERSE_PENALTY = 64;
const CONGESTION_PENALTY = 18;
const CORRIDOR_WEIGHT = 0.92;
const CROSS_HOP_RADIUS = 5;

/* =========================================================================
 * Geometry Helpers
 * ========================================================================= */

function inflateObstacles(obstacles: readonly RouteObstacle[], margin: number): InflatedRect[] {
  return obstacles.map((o) => ({
    id: o.id,
    l: o.x - margin,
    t: o.y - margin,
    r: o.x + o.width + margin,
    b: o.y + o.height + margin,
    rawL: o.x,
    rawT: o.y,
    rawR: o.x + o.width,
    rawB: o.y + o.height
  }));
}

/** Strict interior check: returns true if point `(x, y)` lies strictly inside `rect`. */
function pointStrictlyInside(x: number, y: number, rect: InflatedRect, inset = EPS): boolean {
  return x > rect.l + inset && x < rect.r - inset && y > rect.t + inset && y < rect.b - inset;
}

/** Returns true if an axis-aligned segment `(x1, y1) -> (x2, y2)` crosses strictly through `rect`'s interior. */
function orthoSegmentHitsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: InflatedRect,
  inset = EPS
): boolean {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  if (Math.abs(y1 - y2) <= 0.5) {
    // Horizontal segment
    if (y1 <= rect.t + inset || y1 >= rect.b - inset) return false;
    return maxX > rect.l + inset && minX < rect.r - inset;
  }
  if (Math.abs(x1 - x2) <= 0.5) {
    // Vertical segment
    if (x1 <= rect.l + inset || x1 >= rect.r - inset) return false;
    return maxY > rect.t + inset && minY < rect.b - inset;
  }
  return generalSegmentHitsRect(x1, y1, x2, y2, rect, inset);
}

/** Liang–Barsky line-segment vs AABB intersection test (strict interior). */
export function generalSegmentHitsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: { l: number; t: number; r: number; b: number },
  inset = EPS
): boolean {
  const l = rect.l + inset;
  const r = rect.r - inset;
  const t = rect.t + inset;
  const b = rect.b - inset;
  if (l >= r || t >= b) return false;

  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [x1 - l, r - x1, y1 - t, b - y1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] <= 0) return false;
    } else {
      const u = q[i] / p[i];
      if (p[i] < 0) {
        if (u > t1) return false;
        if (u > t0) t0 = u;
      } else {
        if (u < t0) return false;
        if (u < t1) t1 = u;
      }
    }
  }
  return t0 < t1 - 1e-6;
}

/** Public check: returns true if ANY segment of `points` intersects the interior of `obstacle` (excluding first/last port attachment stubs). */
export function polylineHitsObstacle(
  points: readonly Point2D[],
  obstacle: RouteObstacle,
  padding = 0
): boolean {
  if (points.length < 2) return false;
  const rect = {
    l: obstacle.x - padding,
    t: obstacle.y - padding,
    r: obstacle.x + obstacle.width + padding,
    b: obstacle.y + obstacle.height + padding
  };
  for (let i = 0; i < points.length - 1; i++) {
    if (generalSegmentHitsRect(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, rect, 0.5)) {
      return true;
    }
  }
  return false;
}

function segmentHitsAnyRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rects: readonly InflatedRect[],
  ignoreIds?: Set<string>,
  useRawBounds = false
): boolean {
  for (const r of rects) {
    if (ignoreIds && ignoreIds.has(r.id)) continue;
    const box = useRawBounds
      ? { id: r.id, l: r.rawL - 2, t: r.rawT - 2, r: r.rawR + 2, b: r.rawB + 2, rawL: r.rawL, rawT: r.rawT, rawR: r.rawR, rawB: r.rawB }
      : r;
    if (orthoSegmentHitsRect(x1, y1, x2, y2, box)) return true;
  }
  return false;
}

function simplifyOrthoPoints(pts: readonly Point2D[]): Point2D[] {
  if (pts.length <= 2) return pts.map((p) => ({ x: p.x, y: p.y }));
  const dedup: Point2D[] = [{ x: pts[0].x, y: pts[0].y }];
  for (let i = 1; i < pts.length; i++) {
    const prev = dedup[dedup.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.75) {
      dedup.push({ x: pts[i].x, y: pts[i].y });
    }
  }
  if (dedup.length <= 2) return dedup;

  const out: Point2D[] = [dedup[0]];
  for (let i = 1; i < dedup.length - 1; i++) {
    const a = out[out.length - 1];
    const b = dedup[i];
    const c = dedup[i + 1];
    const sameX = Math.abs(a.x - b.x) <= 0.75 && Math.abs(b.x - c.x) <= 0.75;
    const sameY = Math.abs(a.y - b.y) <= 0.75 && Math.abs(b.y - c.y) <= 0.75;
    if (sameX || sameY) continue;
    out.push(b);
  }
  out.push(dedup[dedup.length - 1]);
  return out;
}

function countBends(pts: readonly Point2D[]): number {
  return Math.max(0, pts.length - 2);
}

/* =========================================================================
 * Binary Min-Heap for Fast Direction-Aware A*
 * ========================================================================= */

class MinHeap {
  private keys: number[] = [];
  private vals: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, val: number): void {
    this.keys.push(key);
    this.vals.push(val);
    let i = this.keys.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= this.keys[i]) break;
      this.swap(p, i);
      i = p;
    }
  }

  pop(): number {
    const top = this.vals[0];
    const lastK = this.keys.pop()!;
    const lastV = this.vals.pop()!;
    if (this.keys.length > 0) {
      this.keys[0] = lastK;
      this.vals[0] = lastV;
      let i = 0;
      const n = this.keys.length;
      while (true) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let smallest = i;
        if (l < n && this.keys[l] < this.keys[smallest]) smallest = l;
        if (r < n && this.keys[r] < this.keys[smallest]) smallest = r;
        if (smallest === i) break;
        this.swap(i, smallest);
        i = smallest;
      }
    }
    return top;
  }

  private swap(i: number, j: number): void {
    const tk = this.keys[i];
    this.keys[i] = this.keys[j];
    this.keys[j] = tk;
    const tv = this.vals[i];
    this.vals[i] = this.vals[j];
    this.vals[j] = tv;
  }
}

/* =========================================================================
 * Sparse Orthogonal Visibility Grid (Hanan + Corridor Midlines)
 * ========================================================================= */

interface OrthoGrid {
  xs: number[];
  ys: number[];
  xCorridor: boolean[];
  yCorridor: boolean[];
  /** Edge usage count for soft congestion avoidance: key = `${dir}:${a}:${b}:${c}` */
  usage: Map<string, number>;
}

function mergeSortedRails(items: Array<{ v: number; corridor: boolean }>, tol = 3): { vals: number[]; corridor: boolean[] } {
  if (!items.length) return { vals: [], corridor: [] };
  items.sort((a, b) => a.v - b.v);
  const vals: number[] = [Math.round(items[0].v * 2) / 2];
  const corridor: boolean[] = [items[0].corridor];
  for (let i = 1; i < items.length; i++) {
    const v = Math.round(items[i].v * 2) / 2;
    if (Math.abs(v - vals[vals.length - 1]) <= tol) {
      // Prefer keeping exact non-corridor port coordinate, OR preserve corridor flag
      corridor[corridor.length - 1] = corridor[corridor.length - 1] || items[i].corridor;
    } else {
      vals.push(v);
      corridor.push(items[i].corridor);
    }
  }
  return { vals, corridor };
}

function buildVisibilityGrid(
  rects: readonly InflatedRect[],
  edges: readonly RouteEdgeInput[],
  stubLength: number
): OrthoGrid {
  const rawX: Array<{ v: number; corridor: boolean }> = [];
  const rawY: Array<{ v: number; corridor: boolean }> = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const r of rects) {
    rawX.push({ v: r.l, corridor: false }, { v: r.r, corridor: false });
    rawY.push({ v: r.t, corridor: false }, { v: r.b, corridor: false });
    if (r.l < minX) minX = r.l;
    if (r.r > maxX) maxX = r.r;
    if (r.t < minY) minY = r.t;
    if (r.b > maxY) maxY = r.b;
  }

  for (const e of edges) {
    const ex = e.x1 + stubLength;
    const en = e.x2 - stubLength;
    rawX.push({ v: ex, corridor: false }, { v: en, corridor: false });
    rawY.push({ v: e.y1, corridor: false }, { v: e.y2, corridor: false });
    minX = Math.min(minX, e.x1, e.x2, ex, en);
    maxX = Math.max(maxX, e.x1, e.x2, ex, en);
    minY = Math.min(minY, e.y1, e.y2);
    maxY = Math.max(maxY, e.y1, e.y2);
  }

  if (!Number.isFinite(minX)) {
    return { xs: [], ys: [], xCorridor: [], yCorridor: [], usage: new Map() };
  }

  // Outer perimeter rails for clean wrap-around routing
  const outerPad = 24;
  rawX.push({ v: minX - outerPad, corridor: true }, { v: maxX + outerPad, corridor: true });
  rawY.push({ v: minY - outerPad, corridor: true }, { v: maxY + outerPad, corridor: true });

  // Inject clean Corridor Midlines between separated columns & rows so wires float in the center of alleys!
  const rights = rects.map((r) => r.rawR).sort((a, b) => a - b);
  const lefts = rects.map((r) => r.rawL).sort((a, b) => a - b);
  for (const rVal of rights) {
    const nextLeft = lefts.find((lVal) => lVal > rVal + 18);
    if (nextLeft !== undefined && nextLeft - rVal <= 280) {
      rawX.push({ v: (rVal + nextLeft) / 2, corridor: true });
    }
  }

  const bottoms = rects.map((r) => r.rawB).sort((a, b) => a - b);
  const tops = rects.map((r) => r.rawT).sort((a, b) => a - b);
  for (const bVal of bottoms) {
    const nextTop = tops.find((tVal) => tVal > bVal + 14);
    if (nextTop !== undefined && nextTop - bVal <= 220) {
      rawY.push({ v: (bVal + nextTop) / 2, corridor: true });
    }
  }

  const mx = mergeSortedRails(rawX, 3);
  const my = mergeSortedRails(rawY, 3);

  return {
    xs: mx.vals,
    ys: my.vals,
    xCorridor: mx.corridor,
    yCorridor: my.corridor,
    usage: new Map()
  };
}

function findNearestIndex(sorted: readonly number[], target: number): number {
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(sorted[lo - 1] - target) < Math.abs(sorted[lo] - target)) {
    return lo - 1;
  }
  return lo;
}

/** Compute safe exit/entry stub X coordinates that stay clear of tightly packed neighbors. */
function computeSafeStubs(
  edge: RouteEdgeInput,
  rects: readonly InflatedRect[],
  desiredStub: number
): { exitX: number; entryX: number } {
  let exitStub = desiredStub;
  let entryStub = desiredStub;

  for (const r of rects) {
    if (r.id !== edge.fromNode && edge.y1 > r.rawT - 4 && edge.y1 < r.rawB + 4) {
      if (r.rawL > edge.x1 && r.rawL - edge.x1 < exitStub * 2) {
        exitStub = Math.max(8, Math.floor((r.rawL - edge.x1) * 0.45));
      }
    }
    if (r.id !== edge.toNode && edge.y2 > r.rawT - 4 && edge.y2 < r.rawB + 4) {
      if (r.rawR < edge.x2 && edge.x2 - r.rawR < entryStub * 2) {
        entryStub = Math.max(8, Math.floor((edge.x2 - r.rawR) * 0.45));
      }
    }
  }

  return {
    exitX: edge.x1 + exitStub,
    entryX: edge.x2 - entryStub
  };
}

/** Fast direct Z-path check: if a clean 3-segment forward route hits zero obstacles, use it immediately! */
function tryFastForwardOrtho(
  edge: RouteEdgeInput,
  exitX: number,
  entryX: number,
  rects: readonly InflatedRect[]
): Point2D[] | null {
  if (entryX < exitX - 2) return null;

  // Case 1: Straight horizontal line (ports aligned at same Y)
  if (Math.abs(edge.y1 - edge.y2) <= 2) {
    if (!segmentHitsAnyRect(exitX, edge.y1, entryX, edge.y2, rects)) {
      return simplifyOrthoPoints([
        { x: edge.x1, y: edge.y1 },
        { x: edge.x2, y: edge.y2 }
      ]);
    }
    return null;
  }

  // Case 2: Standard midpoint Z-route
  const midX = (exitX + entryX) / 2;
  const seg1Clear = !segmentHitsAnyRect(exitX, edge.y1, midX, edge.y1, rects);
  const seg2Clear = !segmentHitsAnyRect(midX, edge.y1, midX, edge.y2, rects);
  const seg3Clear = !segmentHitsAnyRect(midX, edge.y2, entryX, edge.y2, rects);
  if (seg1Clear && seg2Clear && seg3Clear) {
    return simplifyOrthoPoints([
      { x: edge.x1, y: edge.y1 },
      { x: midX, y: edge.y1 },
      { x: midX, y: edge.y2 },
      { x: edge.x2, y: edge.y2 }
    ]);
  }
  return null;
}

/**
 * Direction-Aware Constrained A* Search on the Sparse Orthogonal Visibility Grid.
 * Strictly avoids every node obstacle, minimizes bends, prefers center-of-corridor rails,
 * and discourages segment congestion.
 */
function routeSingleEdgeAStar(
  edge: RouteEdgeInput,
  exitX: number,
  entryX: number,
  rects: readonly InflatedRect[],
  grid: OrthoGrid,
  softObstacles = false
): Point2D[] | null {
  // Build local sorted X/Y arrays guaranteeing exact inclusion of exitX, entryX, y1, y2
  const xs = grid.xs.slice();
  const xCorridor = grid.xCorridor.slice();
  const ys = grid.ys.slice();
  const yCorridor = grid.yCorridor.slice();

  const insertRail = (arr: number[], cor: boolean[], val: number) => {
    const idx = findNearestIndex(arr, val);
    if (arr.length && Math.abs(arr[idx] - val) <= 1.5) return;
    let pos = 0;
    while (pos < arr.length && arr[pos] < val) pos++;
    arr.splice(pos, 0, val);
    cor.splice(pos, 0, false);
  };

  insertRail(xs, xCorridor, exitX);
  insertRail(xs, xCorridor, entryX);
  insertRail(ys, yCorridor, edge.y1);
  insertRail(ys, yCorridor, edge.y2);

  const nx = xs.length;
  const ny = ys.length;
  if (nx < 2 || ny < 2) return null;

  const sIx = findNearestIndex(xs, exitX);
  const sIy = findNearestIndex(ys, edge.y1);
  const eIx = findNearestIndex(xs, entryX);
  const eIy = findNearestIndex(ys, edge.y2);

  const tx = xs[eIx];
  const ty = ys[eIy];

  // State encoding: ((ix * ny + iy) << 1) | dir   (dir: 0 = horizontal, 1 = vertical)
  const totalStates = nx * ny * 2;
  const gScore = new Float64Array(totalStates);
  gScore.fill(Infinity);
  const parent = new Int32Array(totalStates);
  parent.fill(-1);
  const closed = new Uint8Array(totalStates);

  const startState = ((sIx * ny + sIy) << 1) | 0; // arrived horizontally (+X) from output port
  gScore[startState] = 0;

  const heap = new MinHeap();
  const h0 = (Math.abs(xs[sIx] - tx) + Math.abs(ys[sIy] - ty)) * CORRIDOR_WEIGHT;
  heap.push(h0, startState);

  const dirs: ReadonlyArray<[number, number, number]> = [
    [1, 0, 0],  // right (H)
    [-1, 0, 0], // left (H)
    [0, 1, 1],  // down (V)
    [0, -1, 1]  // up (V)
  ];

  // Precompute obstacle-blocking bitmasks for single grid steps (lazy cached per cell-edge)
  const hBlocked = new Int8Array(nx * ny); // 0=unknown, 1=free, 2=blocked (step from (ix,iy) -> (ix+1,iy))
  const vBlocked = new Int8Array(nx * ny); // 0=unknown, 1=free, 2=blocked (step from (ix,iy) -> (ix,iy+1))

  const isStepBlocked = (ax: number, ay: number, bx: number, by: number): boolean => {
    if (ay === by) {
      const lx = Math.min(ax, bx);
      const key = lx * ny + ay;
      let v = hBlocked[key];
      if (v === 0) {
        const hit = segmentHitsAnyRect(xs[lx], ys[ay], xs[lx + 1], ys[ay], rects, undefined, softObstacles);
        v = hit ? 2 : 1;
        hBlocked[key] = v;
      }
      return v === 2;
    } else {
      const ly = Math.min(ay, by);
      const key = ax * ny + ly;
      let v = vBlocked[key];
      if (v === 0) {
        const hit = segmentHitsAnyRect(xs[ax], ys[ly], xs[ax], ys[ly + 1], rects, undefined, softObstacles);
        v = hit ? 2 : 1;
        vBlocked[key] = v;
      }
      return v === 2;
    }
  };

  let goalState = -1;
  let bestGoalCost = Infinity;
  let expanded = 0;
  const maxExpansions = Math.min(18000, totalStates * 2);

  while (heap.size > 0 && expanded < maxExpansions) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    expanded++;

    const curG = gScore[cur];
    if (curG >= bestGoalCost) break;

    const dir = cur & 1;
    const cell = cur >> 1;
    const ix = Math.floor(cell / ny);
    const iy = cell - ix * ny;

    if (ix === eIx && iy === eIy) {
      // Account for final turn if arriving vertically into horizontal input stub
      const finishPenalty = dir === 1 ? BEND_PENALTY * 0.5 : 0;
      const totalC = curG + finishPenalty;
      if (totalC < bestGoalCost) {
        bestGoalCost = totalC;
        goalState = cur;
      }
      continue;
    }

    const cx = xs[ix];
    const cy = ys[iy];

    for (let d = 0; d < 4; d++) {
      const [dx, dy, ndir] = dirs[d];
      const nix = ix + dx;
      const niy = iy + dy;
      if (nix < 0 || nix >= nx || niy < 0 || niy >= ny) continue;

      const blocked = isStepBlocked(ix, iy, nix, niy);
      if (blocked && !softObstacles) continue;

      const nextState = ((nix * ny + niy) << 1) | ndir;
      if (closed[nextState]) continue;

      const stepDist = Math.abs(xs[nix] - cx) + Math.abs(ys[niy] - cy);
      const isCorridor = ndir === 0 ? yCorridor[iy] : xCorridor[ix];
      let stepCost = stepDist * (isCorridor ? CORRIDOR_WEIGHT : 1.0);

      // Bend penalty for switching between H and V
      if (ndir !== dir) {
        stepCost += BEND_PENALTY;
      }

      // Discourage immediate U-turn right on top of the output port stub
      if (ix === sIx && iy === sIy && dx === -1) {
        stepCost += REVERSE_PENALTY * 2.5;
      }
      // Discourage entering input stub backwards (from the right)
      if (nix === eIx && niy === eIy && dx === -1) {
        stepCost += REVERSE_PENALTY * 2.5;
      }

      // Soft congestion penalty so parallel wires diversify into clean neighboring tracks
      const uKey =
        ndir === 0
          ? `H:${Math.round(cy)}:${Math.round(Math.min(cx, xs[nix]))}:${Math.round(Math.max(cx, xs[nix]))}`
          : `V:${Math.round(cx)}:${Math.round(Math.min(cy, ys[niy]))}:${Math.round(Math.max(cy, ys[niy]))}`;
      const used = grid.usage.get(uKey) ?? 0;
      if (used > 0) {
        stepCost += used * CONGESTION_PENALTY;
      }

      if (blocked && softObstacles) {
        stepCost += stepDist * 40 + 4000;
      }

      const candG = curG + stepCost;
      if (candG < gScore[nextState]) {
        gScore[nextState] = candG;
        parent[nextState] = cur;
        const h = (Math.abs(xs[nix] - tx) + Math.abs(ys[niy] - ty)) * CORRIDOR_WEIGHT;
        heap.push(candG + h, nextState);
      }
    }
  }

  if (goalState === -1) return null;

  // Reconstruct waypoint sequence
  const rev: Point2D[] = [];
  let cur = goalState;
  while (cur !== -1) {
    const cell = cur >> 1;
    const ix = Math.floor(cell / ny);
    const iy = cell - ix * ny;
    rev.push({ x: xs[ix], y: ys[iy] });
    cur = parent[cur];
  }
  rev.reverse();

  // Record segment usage for soft congestion awareness on subsequent edges
  for (let i = 0; i < rev.length - 1; i++) {
    const a = rev[i];
    const b = rev[i + 1];
    const isH = Math.abs(a.y - b.y) <= 0.5;
    const uKey = isH
      ? `H:${Math.round(a.y)}:${Math.round(Math.min(a.x, b.x))}:${Math.round(Math.max(a.x, b.x))}`
      : `V:${Math.round(a.x)}:${Math.round(Math.min(a.y, b.y))}:${Math.round(Math.max(a.y, b.y))}`;
    grid.usage.set(uKey, (grid.usage.get(uKey) ?? 0) + 1);
  }

  const full: Point2D[] = [
    { x: edge.x1, y: edge.y1 },
    ...rev,
    { x: edge.x2, y: edge.y2 }
  ];
  return simplifyOrthoPoints(full);
}

/* =========================================================================
 * Libavoid-Style Post-Processing: Parallel Segment Nudging (Track Separation)
 * ========================================================================= */

interface OrthoSegmentRef {
  edgeIdx: number;
  segIdx: number;
  coord: number; // shared Y for H segments, shared X for V segments
  minSpan: number;
  maxSpan: number;
}

function nudgeAxisSegments(
  polylines: Point2D[][],
  rects: readonly InflatedRect[],
  axis: 'H' | 'V'
): void {
  const segs: OrthoSegmentRef[] = [];
  for (let eIdx = 0; eIdx < polylines.length; eIdx++) {
    const pts = polylines[eIdx];
    // Only nudge interior segments (index 1 .. pts.length - 3) so port exit/entry stubs stay pinned to port dots!
    for (let i = 1; i < pts.length - 2; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (axis === 'H' && Math.abs(a.y - b.y) <= 0.75 && Math.abs(b.x - a.x) > 8) {
        segs.push({ edgeIdx: eIdx, segIdx: i, coord: a.y, minSpan: Math.min(a.x, b.x), maxSpan: Math.max(a.x, b.x) });
      } else if (axis === 'V' && Math.abs(a.x - b.x) <= 0.75 && Math.abs(b.y - a.y) > 8) {
        segs.push({ edgeIdx: eIdx, segIdx: i, coord: a.x, minSpan: Math.min(a.y, b.y), maxSpan: Math.max(a.y, b.y) });
      }
    }
  }

  if (segs.length < 2) return;
  segs.sort((a, b) => a.coord - b.coord || a.minSpan - b.minSpan);

  // Cluster segments sharing approximately the same rail coordinate (<= 4px apart)
  let start = 0;
  while (start < segs.length) {
    let end = start + 1;
    while (end < segs.length && Math.abs(segs[end].coord - segs[start].coord) <= 4) {
      end++;
    }
    const group = segs.slice(start, end);
    start = end;
    if (group.length < 2) continue;

    // Greedy interval coloring (Left-Edge algorithm) to separate overlapping parallel segments
    group.sort((a, b) => a.minSpan - b.minSpan || a.maxSpan - b.maxSpan);
    const trackEnds: number[] = [];
    const assignedTrack: number[] = [];
    for (const s of group) {
      let chosen = -1;
      for (let t = 0; t < trackEnds.length; t++) {
        if (trackEnds[t] + 6 <= s.minSpan) {
          chosen = t;
          trackEnds[t] = s.maxSpan;
          break;
        }
      }
      if (chosen === -1) {
        chosen = trackEnds.length;
        trackEnds.push(s.maxSpan);
      }
      assignedTrack.push(chosen);
    }

    const numTracks = trackEnds.length;
    if (numTracks < 2) continue;

    // Compute available safe corridor clearance around the group so nudging NEVER hits a node!
    const baseCoord = group.reduce((sum, s) => sum + s.coord, 0) / group.length;
    const spanMin = Math.min(...group.map((s) => s.minSpan));
    const spanMax = Math.max(...group.map((s) => s.maxSpan));
    let minSafe = baseCoord - 24;
    let maxSafe = baseCoord + 24;

    for (const r of rects) {
      if (axis === 'H') {
        if (r.rawR > spanMin - 4 && r.rawL < spanMax + 4) {
          if (r.rawB <= baseCoord + 2) minSafe = Math.max(minSafe, r.rawB + 6);
          if (r.rawT >= baseCoord - 2) maxSafe = Math.min(maxSafe, r.rawT - 6);
        }
      } else {
        if (r.rawB > spanMin - 4 && r.rawT < spanMax + 4) {
          if (r.rawR <= baseCoord + 2) minSafe = Math.max(minSafe, r.rawR + 6);
          if (r.rawL >= baseCoord - 2) maxSafe = Math.min(maxSafe, r.rawL - 6);
        }
      }
    }

    const avail = Math.max(4, maxSafe - minSafe);
    const step = Math.min(9, avail / (numTracks + 0.5));
    const center = (minSafe + maxSafe) / 2;
    const anchor = Math.abs(center - baseCoord) <= avail * 0.35 ? center : baseCoord;

    for (let i = 0; i < group.length; i++) {
      const s = group[i];
      const track = assignedTrack[i];
      const target = Math.max(minSafe, Math.min(maxSafe, anchor + (track - (numTracks - 1) / 2) * step));
      const pts = polylines[s.edgeIdx];
      if (axis === 'H') {
        pts[s.segIdx].y = target;
        pts[s.segIdx + 1].y = target;
      } else {
        pts[s.segIdx].x = target;
        pts[s.segIdx + 1].x = target;
      }
    }
  }
}

/* =========================================================================
 * Crossing Detection & SVG Path Builders (Ortho + Hops, Smooth Spline, Polyline)
 * ========================================================================= */

interface VerticalSeg {
  edgeIdx: number;
  x: number;
  minY: number;
  maxY: number;
}

function collectVerticalSegments(polylines: readonly Point2D[][]): VerticalSeg[] {
  const out: VerticalSeg[] = [];
  for (let eIdx = 0; eIdx < polylines.length; eIdx++) {
    const pts = polylines[eIdx];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (Math.abs(a.x - b.x) <= 0.75 && Math.abs(b.y - a.y) > 4) {
        out.push({ edgeIdx: eIdx, x: a.x, minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y) });
      }
    }
  }
  return out;
}

function buildRoundedOrthogonalSvg(
  pts: readonly Point2D[],
  edgeIdx: number,
  verticals: readonly VerticalSeg[],
  cornerRadius: number,
  enableHops: boolean
): { d: string; crossings: number } {
  if (pts.length < 2) return { d: '', crossings: 0 };
  if (pts.length === 2 && !enableHops) {
    return { d: `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`, crossings: 0 };
  }

  let crossings = 0;
  const cmds: string[] = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];

  // Emit segment from (ax, ay) to (bx, by), inserting miniature bridge hops if horizontal and crossing vertical wires
  const emitSegment = (ax: number, ay: number, bx: number, by: number) => {
    if (!enableHops || Math.abs(ay - by) > 0.75 || Math.abs(bx - ax) < 22) {
      cmds.push(`L ${bx.toFixed(1)} ${by.toFixed(1)}`);
      return;
    }
    const dir = bx >= ax ? 1 : -1;
    const minX = Math.min(ax, bx);
    const maxX = Math.max(ax, bx);
    const hits: number[] = [];
    for (const v of verticals) {
      if (v.edgeIdx === edgeIdx) continue;
      if (v.x > minX + 10 && v.x < maxX - 10 && ay > v.minY + 4 && ay < v.maxY - 4) {
        hits.push(v.x);
      }
    }
    if (!hits.length) {
      cmds.push(`L ${bx.toFixed(1)} ${by.toFixed(1)}`);
      return;
    }
    hits.sort((u, v) => (dir > 0 ? u - v : v - u));
    // Deduplicate hops closer than 12px
    const filtered: number[] = [];
    for (const hx of hits) {
      if (!filtered.length || Math.abs(hx - filtered[filtered.length - 1]) >= 12) {
        filtered.push(hx);
      }
    }
    crossings += filtered.length;
    const r = CROSS_HOP_RADIUS;
    const sweep = dir > 0 ? 1 : 0; // always arch upward cleanly
    for (const hx of filtered) {
      const preX = hx - dir * r;
      const postX = hx + dir * r;
      cmds.push(`L ${preX.toFixed(1)} ${ay.toFixed(1)}`);
      cmds.push(`A ${r} ${r} 0 0 ${sweep} ${postX.toFixed(1)} ${ay.toFixed(1)}`);
    }
    cmds.push(`L ${bx.toFixed(1)} ${by.toFixed(1)}`);
  };

  let curX = pts[0].x;
  let curY = pts[0].y;

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const corner = pts[i];
    const next = pts[i + 1];

    const v1x = corner.x - prev.x;
    const v1y = corner.y - prev.y;
    const l1 = Math.hypot(v1x, v1y);
    const v2x = next.x - corner.x;
    const v2y = next.y - corner.y;
    const l2 = Math.hypot(v2x, v2y);

    const r = Math.min(cornerRadius, l1 * 0.45, l2 * 0.45);
    if (r < 1.5) {
      emitSegment(curX, curY, corner.x, corner.y);
      curX = corner.x;
      curY = corner.y;
    } else {
      const pBeforeX = corner.x - (v1x / l1) * r;
      const pBeforeY = corner.y - (v1y / l1) * r;
      const pAfterX = corner.x + (v2x / l2) * r;
      const pAfterY = corner.y + (v2y / l2) * r;
      emitSegment(curX, curY, pBeforeX, pBeforeY);
      cmds.push(`Q ${corner.x.toFixed(1)} ${corner.y.toFixed(1)} ${pAfterX.toFixed(1)} ${pAfterY.toFixed(1)}`);
      curX = pAfterX;
      curY = pAfterY;
    }
  }

  const last = pts[pts.length - 1];
  emitSegment(curX, curY, last.x, last.y);
  return { d: cmds.join(' '), crossings };
}

/** Sample a standard single cubic Bezier curve to check if it stays obstacle-free. */
function sampleStandardBezier(x1: number, y1: number, x2: number, y2: number, steps = 18): Point2D[] {
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(54, Math.min(180, dx * 0.52));
  const c1x = x1 + offset;
  const c1y = y1;
  const c2x = x2 - offset;
  const c2y = y2;
  const pts: Point2D[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    pts.push({
      x: mt2 * mt * x1 + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * x2,
      y: mt2 * mt * y1 + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * y2
    });
  }
  return pts;
}

/**
 * Convert a collision-free orthogonal waypoint polyline into a smooth organic cubic Bezier spline
 * that stays strictly inside the convex corridor (zero obstacle overshoot!).
 */
function buildSmoothSplineFromWaypoints(pts: readonly Point2D[]): { d: string; sampled: Point2D[] } {
  if (pts.length <= 2) {
    const [a, b] = pts;
    const dx = Math.abs(b.x - a.x);
    const offset = Math.max(48, Math.min(160, dx * 0.5));
    const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${(a.x + offset).toFixed(1)} ${a.y.toFixed(1)}, ${(b.x - offset).toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    return { d, sampled: sampleStandardBezier(a.x, a.y, b.x, b.y, 16) };
  }

  const cmds: string[] = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];
  const sampled: Point2D[] = [{ x: pts[0].x, y: pts[0].y }];

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const corner = pts[i];
    const next = pts[i + 1];
    const v1x = corner.x - prev.x;
    const v1y = corner.y - prev.y;
    const l1 = Math.hypot(v1x, v1y);
    const v2x = next.x - corner.x;
    const v2y = next.y - corner.y;
    const l2 = Math.hypot(v2x, v2y);

    // Generous cubic corner fillet radius creates fluid Bezier arcs guaranteed inside the safe corridor!
    const r = Math.min(28, l1 * 0.48, l2 * 0.48);
    if (r < 2) {
      cmds.push(`L ${corner.x.toFixed(1)} ${corner.y.toFixed(1)}`);
      sampled.push({ x: corner.x, y: corner.y });
    } else {
      const p0x = corner.x - (v1x / l1) * r;
      const p0y = corner.y - (v1y / l1) * r;
      const p3x = corner.x + (v2x / l2) * r;
      const p3y = corner.y + (v2y / l2) * r;
      // Cubic Bézier quarter-arc handle ratio (0.58 blends smoothly into straight corridor runs)
      const k = r * 0.58;
      const c1x = p0x + (v1x / l1) * k;
      const c1y = p0y + (v1y / l1) * k;
      const c2x = p3x - (v2x / l2) * k;
      const c2y = p3y - (v2y / l2) * k;

      cmds.push(`L ${p0x.toFixed(1)} ${p0y.toFixed(1)}`);
      cmds.push(
        `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p3x.toFixed(1)} ${p3y.toFixed(1)}`
      );
      sampled.push({ x: p0x, y: p0y });
      // Sample 3 intermediate points along the smooth corner arc for accurate hit-testing
      for (const t of [0.25, 0.5, 0.75, 1]) {
        const mt = 1 - t;
        const mt2 = mt * mt;
        const t2 = t * t;
        sampled.push({
          x: mt2 * mt * p0x + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * p3x,
          y: mt2 * mt * p0y + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * p3y
        });
      }
    }
  }

  const last = pts[pts.length - 1];
  cmds.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  sampled.push({ x: last.x, y: last.y });
  return { d: cmds.join(' '), sampled };
}

/** Pull-string line-of-sight smoothing for obstacle-avoiding Straight/Polyline mode. */
function pullStringVisibilitySmooth(
  pts: readonly Point2D[],
  rects: readonly InflatedRect[]
): Point2D[] {
  if (pts.length <= 3) return pts.map((p) => ({ ...p }));
  // Preserve port exit stub (pts[0] -> pts[1]) and entry stub (pts[n-2] -> pts[n-1]) so wires exit/enter ports cleanly
  const out: Point2D[] = [pts[0], pts[1]];
  let anchorIdx = 1;
  const lastInner = pts.length - 2;

  while (anchorIdx < lastInner) {
    let farthest = anchorIdx + 1;
    for (let cand = lastInner; cand > anchorIdx + 1; cand--) {
      const a = pts[anchorIdx];
      const b = pts[cand];
      let blocked = false;
      for (const r of rects) {
        // Interior waypoints are outside ALL obstacles (including endpoints), so check every inflated rect!
        if (generalSegmentHitsRect(a.x, a.y, b.x, b.y, r, 0.5)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        farthest = cand;
        break;
      }
    }
    out.push(pts[farthest]);
    anchorIdx = farthest;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* =========================================================================
 * True Arc-Length Label Point Placement (Never Floats Off-Wire!)
 * ========================================================================= */

/** Compute the best unobstructed label point directly ON the routed wire. */
export function computeRoutedLabelPoint(pts: readonly Point2D[], rects: readonly InflatedRect[]): Point2D {
  if (!pts.length) return { x: 0, y: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y };

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(l);
    totalLen += l;
  }

  if (totalLen < 1) {
    return { x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2 };
  }

  // Prefer the midpoint of the longest unobstructed segment near the middle of the wire
  let bestPt: Point2D | null = null;
  let bestScore = -Infinity;
  let acc = 0;

  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i];
    const midFrac = (acc + l * 0.5) / totalLen;
    acc += l;
    if (l < 16) continue;
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    const insideObstacle = rects.some((r) => pointStrictlyInside(mx, my, r, -2));
    const isHorizontal = Math.abs(pts[i].y - pts[i + 1].y) <= 1;
    const centerBias = 1 - Math.abs(midFrac - 0.5) * 1.4;
    const score = l * 0.8 + (isHorizontal ? 28 : 0) + centerBias * 60 - (insideObstacle ? 500 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestPt = { x: mx, y: my };
    }
  }

  if (bestPt) return bestPt;

  // Exact 50% arc-length fallback
  const half = totalLen * 0.5;
  let walked = 0;
  for (let i = 0; i < segLens.length; i++) {
    if (walked + segLens[i] >= half) {
      const t = segLens[i] > 1e-6 ? (half - walked) / segLens[i] : 0.5;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * t
      };
    }
    walked += segLens[i];
  }
  return pts[Math.floor(pts.length / 2)];
}

/* =========================================================================
 * Exact Polyline Hit-Testing for Drag-and-Drop Wire Splitting
 * ========================================================================= */

export function distanceToPolyline(
  px: number,
  py: number,
  pts: readonly Point2D[]
): { distance: number; t: number; closestX: number; closestY: number } {
  if (pts.length === 0) return { distance: Infinity, t: 0, closestX: 0, closestY: 0 };
  if (pts.length === 1) return { distance: Math.hypot(px - pts[0].x, py - pts[0].y), t: 0, closestX: pts[0].x, closestY: pts[0].y };

  let best = { distance: Infinity, t: 0.5, closestX: pts[0].x, closestY: pts[0].y };
  const segCount = pts.length - 1;
  for (let i = 0; i < segCount; i++) {
    const ax = pts[i].x;
    const ay = pts[i].y;
    const bx = pts[i + 1].x;
    const by = pts[i + 1].y;
    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    const localT = lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
    const cx = ax + vx * localT;
    const cy = ay + vy * localT;
    const d = Math.hypot(px - cx, py - cy);
    if (d < best.distance) {
      best = { distance: d, t: (i + localT) / segCount, closestX: cx, closestY: cy };
    }
  }
  return best;
}

/* =========================================================================
 * Main Batch Router (`routeGraphEdges`)
 * ========================================================================= */

/**
 * Route all visible edges in a graph using a Libavoid / ELK-inspired pipeline:
 * 1. Exact inflated obstacle boxes + safe port escape stubs
 * 2. Fast clear-path check (O(N)) -> Sparse Orthogonal Visibility Grid + Direction-Aware A*
 * 3. Libavoid-style Parallel Segment Nudging (Left-Edge interval coloring inside safe corridors)
 * 4. Mode-specific SVG generation:
 *    - `orthogonal`: rounded corners + crossing bridge hops
 *    - `bezier`: classic 1-cubic when unobstructed, smooth corridor spline when obstacles intervene
 *    - `straight`: direct line when clear, pull-string visibility polyline when blocked
 * 5. Exact arc-length unobstructed label placement on the routed wire.
 */
export function routeGraphEdges(
  edges: readonly RouteEdgeInput[],
  obstacles: readonly RouteObstacle[],
  options: RouteGraphOptions
): Map<string, RoutedEdge> {
  const result = new Map<string, RoutedEdge>();
  if (!edges.length) return result;

  const margin = options.margin ?? 14;
  const stubLength = options.stubLength ?? 22;
  const enableNudging = options.enableNudging !== false;
  const enableCrossingHops = options.enableCrossingHops !== false;
  const cornerRadius = options.cornerRadius ?? 9;
  const mode = options.mode;

  const rects = inflateObstacles(obstacles, margin);

  // For massive 150+ node stress graphs, skip global grid construction and use fast local obstacle checks
  const largeGraph = obstacles.length > 90;
  const sharedGrid = largeGraph ? null : buildVisibilityGrid(rects, edges, stubLength);

  // Phase 1: Compute collision-free orthogonal polylines for all edges (or fast unobstructed curves)
  const orthoPolylines: Point2D[][] = [];
  const directBezierFlags: boolean[] = [];
  const directStraightFlags: boolean[] = [];
  const detouredFlags: boolean[] = [];

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const { exitX, entryX } = computeSafeStubs(edge, rects, stubLength);

    // Check if Straight mode has a completely clear direct line-of-sight (with full obstacle margin!)
    if (mode === 'straight') {
      const ignoreEnds = new Set([edge.fromNode, edge.toNode]);
      const directClear =
        edge.x2 >= edge.x1 + 8 &&
        !rects.some((r) => {
          if (ignoreEnds.has(r.id)) return false;
          return generalSegmentHitsRect(edge.x1, edge.y1, edge.x2, edge.y2, r, 0.5);
        });
      if (directClear) {
        orthoPolylines.push([
          { x: edge.x1, y: edge.y1 },
          { x: edge.x2, y: edge.y2 }
        ]);
        directBezierFlags.push(false);
        directStraightFlags.push(true);
        detouredFlags.push(false);
        continue;
      }
    }

    // Check if Bezier mode's standard smooth S-curve stays completely outside every obstacle (with margin)!
    if (mode === 'bezier' && edge.x2 >= edge.x1 + 24) {
      const samples = sampleStandardBezier(edge.x1, edge.y1, edge.x2, edge.y2, 16);
      const ignoreEnds = new Set([edge.fromNode, edge.toNode]);
      let bezierBlocked = false;
      for (let s = 1; s < samples.length - 2; s++) {
        for (const r of rects) {
          if (ignoreEnds.has(r.id)) continue;
          const pad = Math.max(8, margin - 4);
          const box = { l: r.rawL - pad, t: r.rawT - pad, r: r.rawR + pad, b: r.rawB + pad };
          if (generalSegmentHitsRect(samples[s].x, samples[s].y, samples[s + 1].x, samples[s + 1].y, box, 0.5)) {
            bezierBlocked = true;
            break;
          }
        }
        if (bezierBlocked) break;
      }
      if (!bezierBlocked) {
        orthoPolylines.push(samples);
        directBezierFlags.push(true);
        directStraightFlags.push(false);
        detouredFlags.push(false);
        continue;
      }
    }

    // Try fast clear forward Z-route first
    const fastZ = tryFastForwardOrtho(edge, exitX, entryX, rects);
    if (fastZ) {
      orthoPolylines.push(fastZ);
      directBezierFlags.push(false);
      directStraightFlags.push(false);
      detouredFlags.push(false);
      continue;
    }

    // Run full Obstacle-Avoiding Visibility Grid + Constrained A*
    const localRects = largeGraph
      ? rects.filter(
          (r) =>
            r.r >= Math.min(edge.x1, edge.x2) - 240 &&
            r.l <= Math.max(edge.x1, edge.x2) + 240 &&
            r.b >= Math.min(edge.y1, edge.y2) - 240 &&
            r.t <= Math.max(edge.y1, edge.y2) + 240
        )
      : rects;
    const grid = sharedGrid ?? buildVisibilityGrid(localRects, [edge], stubLength);

    let routed = routeSingleEdgeAStar(edge, exitX, entryX, localRects, grid, false);
    if (!routed) {
      // Soft-obstacle fallback if user overlapped two nodes directly on top of a port
      routed = routeSingleEdgeAStar(edge, exitX, entryX, localRects, grid, true);
    }
    if (!routed) {
      // Ultimate safe back-loop fallback below all local obstacles
      const maxB = localRects.reduce((m, r) => Math.max(m, r.b), Math.max(edge.y1, edge.y2) + 46);
      routed = simplifyOrthoPoints([
        { x: edge.x1, y: edge.y1 },
        { x: exitX, y: edge.y1 },
        { x: exitX, y: maxB },
        { x: entryX, y: maxB },
        { x: entryX, y: edge.y2 },
        { x: edge.x2, y: edge.y2 }
      ]);
    }

    orthoPolylines.push(routed);
    directBezierFlags.push(false);
    directStraightFlags.push(false);
    detouredFlags.push(true);
  }

  // Phase 2: Libavoid-style Parallel Segment Nudging (separate coincident segments cleanly inside corridors)
  if (enableNudging && !largeGraph) {
    // Only nudge true orthogonal polylines (skip already-sampled direct Beziers / direct Straights)
    const nudgeIndices: number[] = [];
    const nudgeSubset: Point2D[][] = [];
    for (let i = 0; i < orthoPolylines.length; i++) {
      if (!directBezierFlags[i] && !directStraightFlags[i]) {
        nudgeIndices.push(i);
        nudgeSubset.push(orthoPolylines[i]);
      }
    }
    if (nudgeSubset.length >= 2) {
      nudgeAxisSegments(nudgeSubset, rects, 'H');
      nudgeAxisSegments(nudgeSubset, rects, 'V');
      for (let k = 0; k < nudgeSubset.length; k++) {
        orthoPolylines[nudgeIndices[k]] = simplifyOrthoPoints(nudgeSubset[k]);
      }
    }
  }

  // Phase 3: Build mode-specific SVG paths, crossing hops, and exact arc-length label points
  const verticals = mode === 'orthogonal' && enableCrossingHops ? collectVerticalSegments(orthoPolylines) : [];

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const pts = orthoPolylines[i];

    if (mode === 'bezier') {
      if (directBezierFlags[i]) {
        const dx = Math.abs(edge.x2 - edge.x1);
        const offset = Math.max(54, Math.min(180, dx * 0.52));
        const d = `M ${edge.x1.toFixed(1)} ${edge.y1.toFixed(1)} C ${(edge.x1 + offset).toFixed(1)} ${edge.y1.toFixed(1)}, ${(edge.x2 - offset).toFixed(1)} ${edge.y2.toFixed(1)}, ${edge.x2.toFixed(1)} ${edge.y2.toFixed(1)}`;
        const labelPoint = computeRoutedLabelPoint(pts, rects);
        result.set(edge.id, {
          id: edge.id,
          mode,
          points: pts,
          svgPath: d,
          labelPoint,
          detoured: false,
          bends: 0,
          crossings: 0
        });
      } else {
        const { d, sampled } = buildSmoothSplineFromWaypoints(pts);
        const labelPoint = computeRoutedLabelPoint(pts, rects);
        result.set(edge.id, {
          id: edge.id,
          mode,
          points: sampled,
          svgPath: d,
          labelPoint,
          detoured: detouredFlags[i],
          bends: countBends(pts),
          crossings: 0
        });
      }
      continue;
    }

    if (mode === 'straight') {
      if (directStraightFlags[i]) {
        const d = `M ${edge.x1.toFixed(1)} ${edge.y1.toFixed(1)} L ${edge.x2.toFixed(1)} ${edge.y2.toFixed(1)}`;
        const labelPoint = computeRoutedLabelPoint(pts, rects);
        result.set(edge.id, {
          id: edge.id,
          mode,
          points: pts,
          svgPath: d,
          labelPoint,
          detoured: false,
          bends: 0,
          crossings: 0
        });
      } else {
        const taut = pullStringVisibilitySmooth(pts, rects);
        const { d } = buildRoundedOrthogonalSvg(taut, i, [], 5, false);
        const labelPoint = computeRoutedLabelPoint(taut, rects);
        result.set(edge.id, {
          id: edge.id,
          mode,
          points: taut,
          svgPath: d,
          labelPoint,
          detoured: true,
          bends: countBends(taut),
          crossings: 0
        });
      }
      continue;
    }

    // Orthogonal mode (rounded corners + crossing bridge hops!)
    const { d, crossings } = buildRoundedOrthogonalSvg(pts, i, verticals, cornerRadius, enableCrossingHops);
    const labelPoint = computeRoutedLabelPoint(pts, rects);
    result.set(edge.id, {
      id: edge.id,
      mode,
      points: pts,
      svgPath: d,
      labelPoint,
      detoured: detouredFlags[i],
      bends: countBends(pts),
      crossings
    });
  }

  return result;
}
