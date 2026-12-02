import { classifyWheelAction, preventMiddleMouseAutoscroll } from './canvas-pan-zoom.js';

export type Quat = [number, number, number, number]; // [w, x, y, z] unit quaternion
export type Mat3 = [number, number, number, number, number, number, number, number, number]; // row-major 3x3

export type SpatialToolMode = 'orbit' | 'ring' | 'pan';
export type OrbitDragConstraint = 'free' | 'axis-h' | 'axis-v' | 'roll' | 'pan';

export interface SpatialCameraState {
  quat: Quat;
  zoom: number; // scale (0.22..2.8)
  panX: number; // screen px offset from viewport center
  panY: number; // screen px offset from viewport center
}

export interface SpatialPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface SpatialBox3D {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  depth?: number;
  /** Optional local X-axis tilt in degrees (matching CSS `rotateX(rotX)`). */
  rotX?: number;
  /** Optional local Y-axis yaw in degrees (matching CSS `rotateY(rotY)`). */
  rotY?: number;
}

export interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
}

export const SPATIAL_MIN_ZOOM = 0.22;
export const SPATIAL_MAX_ZOOM = 2.8;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// =========================================================================
// Front-Based (+Z = FRONT, -Y = TOP/UP, +X = RIGHT) 3D Quaternion Math
// Matches CSS 3D Identity = FRONT with Zero Gimbal Lock & Unlimited 360°
// =========================================================================

export function quatIdentity(): Quat {
  return [1, 0, 0, 0];
}

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
  ];
}

export function quatFromAxisAngle(ax: number, ay: number, az: number, rad: number): Quat {
  const len = Math.hypot(ax, ay, az) || 1;
  const half = rad * 0.5;
  const s = Math.sin(half) / len;
  return [Math.cos(half), ax * s, ay * s, az * s];
}

/**
 * Builds a Front-based camera orientation from intuitive Elevation & Azimuth:
 * - `elevDeg`: +20° looks from above (TOP), 0° is eye-level FRONT, -20° looks from below (BOTTOM).
 * - `azimDeg`: 0° = FRONT (+Z), +90° = RIGHT (+X), -90° = LEFT (-X), ±180° = BACK (-Z).
 */
export function quatFromElevAzim(elevDeg: number, azimDeg: number, rollDeg = 0): Quat {
  // Looking from +azim (+X = RIGHT) means rotating world by Ry(-azimDeg).
  // Looking from +elev (-Y = TOP) means rotating world by Rx(-elevDeg).
  const qY = quatFromAxisAngle(0, 1, 0, -azimDeg * DEG2RAD);
  const qX = quatFromAxisAngle(1, 0, 0, -elevDeg * DEG2RAD);
  let q = quatMul(qX, qY);
  if (rollDeg !== 0) {
    const qR = quatFromAxisAngle(0, 0, 1, rollDeg * DEG2RAD);
    q = quatMul(qR, q);
  }
  return quatNormalize(q);
}

/** Row-major 3x3 rotation matrix from unit quaternion. */
export function quatToMat3(q: Quat): Mat3 {
  const [w, x, y, z] = quatNormalize(q);
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const xy = x * y;
  const xz = x * z;
  const yz = y * z;
  const wx = w * x;
  const wy = w * y;
  const wz = w * z;

  return [
    1 - 2 * (yy + zz), 2 * (xy - wz),     2 * (xz + wy),
    2 * (xy + wz),     1 - 2 * (xx + zz), 2 * (yz - wx),
    2 * (xz - wy),     2 * (yz + wx),     1 - 2 * (xx + yy)
  ];
}

/** Shepperd's method: orthonormal row-major 3x3 matrix to unit quaternion. */
export function mat3ToQuat(m: Mat3): Quat {
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = m;
  const tr = m00 + m11 + m22;
  let w: number;
  let x: number;
  let y: number;
  let z: number;

  if (tr > 0) {
    const s = Math.sqrt(tr + 1.0) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1.0 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1.0 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1.0 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  return quatNormalize([w, x, y, z]);
}

/** Shortest-arc spherical linear interpolation between two quaternions. */
export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let b0 = b[0];
  let b1 = b[1];
  let b2 = b[2];
  let b3 = b[3];
  if (dot < 0) {
    dot = -dot;
    b0 = -b0;
    b1 = -b1;
    b2 = -b2;
    b3 = -b3;
  }
  if (dot > 0.9995) {
    return quatNormalize([
      a[0] + (b0 - a[0]) * t,
      a[1] + (b1 - a[1]) * t,
      a[2] + (b2 - a[2]) * t,
      a[3] + (b3 - a[3]) * t
    ]);
  }
  const theta0 = Math.acos(Math.min(1, dot));
  const theta = theta0 * t;
  const sinTheta0 = Math.sin(theta0);
  const sinTheta = Math.sin(theta);
  const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return quatNormalize([
    s0 * a[0] + s1 * b0,
    s0 * a[1] + s1 * b1,
    s0 * a[2] + s1 * b2,
    s0 * a[3] + s1 * b3
  ]);
}

/**
 * Computes exact Front-based camera quaternion looking FROM world direction `(dx, dy, dz)` toward the origin:
 * - `+Z` = FRONT, `-Z` = BACK, `+X` = RIGHT, `-X` = LEFT, `-Y` = TOP, `+Y` = BOTTOM.
 * Keeps world UP (`-Y`) pointing straight UP on screen for all non-polar faces, edges, and corners.
 */
export function quatFromViewDirection(dx: number, dy: number, dz: number): Quat {
  const len = Math.hypot(dx, dy, dz) || 1;
  const vx = dx / len;
  const vy = dy / len;
  const vz = dz / len;

  if (vy < -0.999) return quatFromAxisAngle(1, 0, 0, -Math.PI / 2); // TOP (-Y)
  if (vy > 0.999) return quatFromAxisAngle(1, 0, 0, Math.PI / 2); // BOTTOM (+Y)

  // worldDown = (0, 1, 0); right = normalize(cross(worldDown, v)) = normalize(vz, 0, -vx)
  const rLen = Math.hypot(vz, -vx) || 1;
  const rx = vz / rLen;
  const ry = 0;
  const rz = -vx / rLen;

  // down (+Y screen) = cross(v, right)
  const ux = vy * rz - vz * ry;
  const uy = vz * rx - vx * rz;
  const uz = vx * ry - vy * rx;

  return mat3ToQuat([rx, ry, rz, ux, uy, uz, vx, vy, vz]);
}

/** Column-major CSS `matrix3d(...)` corresponding 1:1 to `quatToMat3(q)`. */
export function quatToCssMatrix3d(q: Quat): string {
  const m = quatToMat3(q);
  return `matrix3d(${m[0].toFixed(6)},${m[3].toFixed(6)},${m[6].toFixed(6)},0,${m[1].toFixed(6)},${m[4].toFixed(6)},${m[7].toFixed(6)},0,${m[2].toFixed(6)},${m[5].toFixed(6)},${m[8].toFixed(6)},0,0,0,0,1)`;
}

/**
 * Extracts Front-based human-readable orientation angles:
 * - `elev`: -90° (BOTTOM) .. 0° (FRONT) .. +90° (TOP)
 * - `azimuth`: 0° (FRONT), +90° (RIGHT), -90° (LEFT), ±180° (BACK)
 * - `roll`: -180°..180° screen-Z roll (0° = level horizon)
 */
export function quatToOrientationAngles(q: Quat): { elev: number; azimuth: number; roll: number } {
  const m = quatToMat3(q);
  const elev = Math.round(Math.asin(Math.max(-1, Math.min(1, -m[7]))) * RAD2DEG);
  const horiz = Math.hypot(m[6], m[8]);
  const azimuth =
    horiz > 0.04 ? Math.round(Math.atan2(m[6], m[8]) * RAD2DEG) : Math.round(Math.atan2(-m[2], m[0]) * RAD2DEG);
  const downProj = Math.hypot(m[1], m[4]);
  const roll =
    downProj > 0.06
      ? Math.round(Math.atan2(-m[1], m[4]) * RAD2DEG)
      : Math.round(Math.atan2(m[3], m[0]) * RAD2DEG);
  return { elev, azimuth, roll };
}

/** Exact orthographic 3D projection matching CSS `translate(cx+panX, cy+panY) scale(zoom) matrix3d(quat)`. */
export function projectOrtho3D(
  x: number,
  y: number,
  z: number,
  cam: SpatialCameraState,
  cx: number,
  cy: number,
  precomputedMat?: Mat3
): ProjectedPoint {
  const m = precomputedMat ?? quatToMat3(cam.quat);
  const x2 = m[0] * x + m[1] * y + m[2] * z;
  const y2 = m[3] * x + m[4] * y + m[5] * z;
  const z2 = m[6] * x + m[7] * y + m[8] * z;

  return {
    sx: cx + cam.panX + x2 * cam.zoom,
    sy: cy + cam.panY + y2 * cam.zoom,
    depth: z2
  };
}

/**
 * Transforms a local offset `(lx, ly, lz)` around a tilted/yawed card center `(cx, cy, cz)` into world 3D space,
 * matching CSS `translate3d(...) rotateY(rotY) rotateX(rotX)`.
 */
export function transformLocalBoxPoint(
  cx: number,
  cy: number,
  cz: number,
  lx: number,
  ly: number,
  lz: number,
  rotXDeg = 0,
  rotYDeg = 0
): SpatialPoint3D {
  let x1 = lx;
  let y1 = ly;
  let z1 = lz;
  if (rotXDeg !== 0) {
    const rx = rotXDeg * DEG2RAD;
    const c = Math.cos(rx);
    const s = Math.sin(rx);
    const ny = y1 * c - z1 * s;
    const nz = y1 * s + z1 * c;
    y1 = ny;
    z1 = nz;
  }
  if (rotYDeg !== 0) {
    const ry = rotYDeg * DEG2RAD;
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const nx = x1 * c + z1 * s;
    const nz = -x1 * s + z1 * c;
    x1 = nx;
    z1 = nz;
  }
  return { x: cx + x1, y: cy + y1, z: cz + z1 };
}

/**
 * Computes exact `(zoom, panX, panY)` that frames ALL given 3D boxes cleanly inside `(vpWidth, vpHeight)`
 * at the target quaternion orientation with comfortable HUD-aware padding.
 */
export function computeAutoFitCamera(
  boxes: SpatialBox3D[],
  quat: Quat,
  vpWidth: number,
  vpHeight: number,
  pad: { top?: number; right?: number; bottom?: number; left?: number } = {}
): SpatialCameraState {
  const padTop = pad.top ?? 52;
  const padRight = pad.right ?? 28;
  const padBottom = pad.bottom ?? 58;
  const padLeft = pad.left ?? 28;
  const normQ = quatNormalize(quat);

  if (!boxes.length || vpWidth < 40 || vpHeight < 40) {
    return { quat: normQ, zoom: 0.72, panX: 0, panY: 0 };
  }

  const unitCam: SpatialCameraState = { quat: normQ, zoom: 1, panX: 0, panY: 0 };
  const mat = quatToMat3(normQ);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const b of boxes) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    const hd = (b.depth ?? 0) / 2;
    const lzs = hd > 0 ? [-hd, hd] : [0];
    const rx = b.rotX ?? 0;
    const ry = b.rotY ?? 0;
    for (const lz of lzs) {
      const localCorners: [number, number][] = [
        [-hw, -hh],
        [hw, -hh],
        [-hw, hh],
        [hw, hh]
      ];
      for (const [lx, ly] of localCorners) {
        const wp =
          rx !== 0 || ry !== 0
            ? transformLocalBoxPoint(b.x, b.y, b.z, lx, ly, lz, rx, ry)
            : { x: b.x + lx, y: b.y + ly, z: b.z + lz };
        const p = projectOrtho3D(wp.x, wp.y, wp.z, unitCam, 0, 0, mat);
        if (p.sx < minX) minX = p.sx;
        if (p.sy < minY) minY = p.sy;
        if (p.sx > maxX) maxX = p.sx;
        if (p.sy > maxY) maxY = p.sy;
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return { quat: normQ, zoom: 0.72, panX: 0, panY: 0 };
  }

  const availW = Math.max(120, vpWidth - padLeft - padRight);
  const availH = Math.max(120, vpHeight - padTop - padBottom);
  const spanW = Math.max(80, maxX - minX);
  const spanH = Math.max(80, maxY - minY);

  const zoom = Math.max(SPATIAL_MIN_ZOOM, Math.min(1.18, Math.min(availW / spanW, availH / spanH)));
  const boxCenterX = (minX + maxX) / 2;
  const boxCenterY = (minY + maxY) / 2;
  const targetCenterOffsetX = (padLeft - padRight) / 2;
  const targetCenterOffsetY = (padTop - padBottom) / 2;

  return {
    quat: normQ,
    zoom,
    panX: Math.round(targetCenterOffsetX - boxCenterX * zoom),
    panY: Math.round(targetCenterOffsetY - boxCenterY * zoom)
  };
}

/** Zooms smoothly around a specific viewport-relative cursor coordinate `(mx, my)` from viewport center `(cx, cy)`. */
export function zoomCameraAtPoint(
  cam: SpatialCameraState,
  nextZoomRaw: number,
  cursorRelX: number,
  cursorRelY: number,
  cx: number,
  cy: number
): SpatialCameraState {
  const nextZoom = Math.max(SPATIAL_MIN_ZOOM, Math.min(SPATIAL_MAX_ZOOM, nextZoomRaw));
  const ratio = nextZoom / Math.max(0.01, cam.zoom);
  const dx = cursorRelX - cx;
  const dy = cursorRelY - cy;
  return {
    ...cam,
    zoom: nextZoom,
    panX: dx - (dx - cam.panX) * ratio,
    panY: dy - (dy - cam.panY) * ratio
  };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export interface SpatialCameraRigOptions {
  initial: SpatialCameraState;
  homeQuat?: Quat;
  onUpdate: (cam: SpatialCameraState) => void;
  getFitBoxes: () => SpatialBox3D[];
  getFitPadding?: () => { top?: number; right?: number; bottom?: number; left?: number };
}

/**
 * Reusable Front-based (+Z = FRONT, -Y = UP) AutoCAD-grade 3D camera rig with:
 * - Intuitive Level 360° Turntable default orbit (horizontal spins around World Y-Up with zero unwanted roll, vertical flips freely 360°)
 * - AutoCAD 3DFORBIT interactive Ring overlay (Inside = Free Trackball, Outside = Z-Roll, 4 Quadrant handles = Single-Axis Orbit)
 * - Direct ViewCube dragging & shortest-arc SLERP face/edge/corner transitions
 * - 5px drag threshold (`wasDragRecently()`) + cursor-anchored zoom + ResizeObserver live re-projection
 */
export class SpatialCameraRig {
  public cam: SpatialCameraState;
  public homeQuat: Quat;
  public toolMode: SpatialToolMode = 'orbit';

  private onUpdate: (cam: SpatialCameraState) => void;
  private getFitBoxes: () => SpatialBox3D[];
  private getFitPadding?: () => { top?: number; right?: number; bottom?: number; left?: number };

  private viewportEl: HTMLElement | null = null;
  private orbitRingEl: HTMLElement | null = null;
  private resizeObs: ResizeObserver | null = null;
  private animRaf: number | null = null;
  private dragging = false;
  private activeConstraint: OrbitDragConstraint = 'free';
  private dragUseTurntable = true;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragStartCam: SpatialCameraState;
  private dragMovedPx = 0;
  private lastDragEndTime = 0;
  private spaceDown = false;
  private activeTouches = new Map<number, { x: number; y: number }>();
  private pinchStart: { dist: number; midX: number; midY: number; cam: SpatialCameraState } | null = null;
  private globalsBound = false;

  constructor(opts: SpatialCameraRigOptions) {
    this.cam = { ...opts.initial, quat: quatNormalize(opts.initial.quat) };
    this.homeQuat = quatNormalize(opts.homeQuat ?? opts.initial.quat);
    this.dragStartCam = { ...this.cam, quat: [...this.cam.quat] as Quat };
    this.onUpdate = opts.onUpdate;
    this.getFitBoxes = opts.getFitBoxes;
    this.getFitPadding = opts.getFitPadding;
  }

  public setHomeQuat(q: Quat): void {
    this.homeQuat = quatNormalize(q);
  }

  public wasDragRecently(): boolean {
    return this.dragMovedPx > 5 || performance.now() - this.lastDragEndTime < 140;
  }

  public cancelAnimation(): void {
    if (this.animRaf !== null) {
      cancelAnimationFrame(this.animRaf);
      this.animRaf = null;
    }
  }

  public setToolMode(mode: SpatialToolMode): void {
    this.toolMode = mode;
    if (this.viewportEl) {
      this.viewportEl.classList.toggle('pan-cursor', mode === 'pan' || this.spaceDown);
      this.viewportEl.classList.toggle('orbit-ring-active', mode === 'ring');
    }
    this.updateOrbitRingVisual(null);
  }

  /**
   * Intuitive Front-based Level Turntable 360° Orbit:
   * - Horizontal drag spins smoothly around World vertical axis (Y) — keeping the horizon 100% level with zero roll!
   * - Vertical drag tilts freely around Screen horizontal axis (X) all 360° (over TOP, across FRONT, under BOTTOM, up BACK!).
   */
  public orbitTurntableDelta(dx: number, dy: number): void {
    const sens = 0.0068;
    let q = this.cam.quat;
    if (dx !== 0) {
      const m = quatToMat3(q);
      // World DOWN is +Y; when right-side-up m[4] >= 0. If flipped upside-down (m[4] < -0.05), invert sign so drag stays natural.
      const upSign = m[4] < -0.05 ? -1 : 1;
      const qWorldY = quatFromAxisAngle(0, 1, 0, dx * sens * upSign);
      q = quatMul(q, qWorldY);
    }
    if (dy !== 0) {
      const qScreenX = quatFromAxisAngle(1, 0, 0, -dy * sens);
      q = quatMul(qScreenX, q);
    }
    this.cam = { ...this.cam, quat: quatNormalize(q) };
    this.onUpdate(this.cam);
  }

  /** Applies an incremental screen-space free 360° trackball orbit delta (used by AutoCAD 3DFORBIT Ring). */
  public orbitByScreenDelta(dx: number, dy: number, constraint: OrbitDragConstraint = 'free'): void {
    const sens = 0.0068;
    let q = this.cam.quat;
    if (constraint === 'free' || constraint === 'axis-h') {
      if (dx !== 0) {
        const qY = quatFromAxisAngle(0, 1, 0, dx * sens);
        q = quatMul(qY, q);
      }
    }
    if (constraint === 'free' || constraint === 'axis-v') {
      if (dy !== 0) {
        const qX = quatFromAxisAngle(1, 0, 0, -dy * sens);
        q = quatMul(qX, q);
      }
    }
    this.cam = { ...this.cam, quat: quatNormalize(q) };
    this.onUpdate(this.cam);
  }

  /** Rolls the camera around the viewing (screen Z) axis by `rad` radians. */
  public rollByRadians(rad: number, animate = false): void {
    const qRoll = quatFromAxisAngle(0, 0, 1, rad);
    const nextQ = quatNormalize(quatMul(qRoll, this.cam.quat));
    if (animate) {
      this.animateTo({ quat: nextQ }, 220);
    } else {
      this.cam = { ...this.cam, quat: nextQ };
      this.onUpdate(this.cam);
    }
  }

  /** Levels the horizon (removes any sideways camera roll while keeping current viewing direction). */
  public levelHorizon(animate = true): void {
    const m = quatToMat3(this.cam.quat);
    const leveled = quatFromViewDirection(m[6], m[7], m[8]);
    this.animateTo({ quat: leveled }, animate ? 220 : 0);
  }

  /** Smoothly SLERPs camera to target quaternion / zoom / pan. */
  public animateTo(target: Partial<SpatialCameraState>, durationMs = 280): void {
    this.cancelAnimation();
    const start: SpatialCameraState = {
      quat: [...this.cam.quat] as Quat,
      zoom: this.cam.zoom,
      panX: this.cam.panX,
      panY: this.cam.panY
    };
    const end: SpatialCameraState = {
      quat: quatNormalize(target.quat ?? start.quat),
      zoom: Math.max(SPATIAL_MIN_ZOOM, Math.min(SPATIAL_MAX_ZOOM, target.zoom ?? start.zoom)),
      panX: target.panX ?? start.panX,
      panY: target.panY ?? start.panY
    };

    if (durationMs <= 0) {
      this.cam = end;
      this.onUpdate(this.cam);
      return;
    }

    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / durationMs);
      const e = easeOutCubic(t);
      this.cam = {
        quat: quatSlerp(start.quat, end.quat, e),
        zoom: start.zoom + (end.zoom - start.zoom) * e,
        panX: start.panX + (end.panX - start.panX) * e,
        panY: start.panY + (end.panY - start.panY) * e
      };
      this.onUpdate(this.cam);
      if (t < 1) {
        this.animRaf = requestAnimationFrame(step);
      } else {
        this.animRaf = null;
      }
    };
    this.animRaf = requestAnimationFrame(step);
  }

  /** Smoothly snaps to a quaternion orientation (or elev/azimuth) and auto-fits all boxes. */
  public fitToView(
    opts: { quat?: Quat; elev?: number; azimuth?: number; animate?: boolean; boxes?: SpatialBox3D[] } = {}
  ): void {
    const vp = this.viewportEl;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const targetQuat =
      opts.quat ??
      (opts.elev !== undefined || opts.azimuth !== undefined
        ? quatFromElevAzim(opts.elev ?? 18, opts.azimuth ?? -26)
        : this.cam.quat);

    const boxes = opts.boxes ?? this.getFitBoxes();
    const next = computeAutoFitCamera(boxes, targetQuat, rect.width, rect.height, this.getFitPadding?.());
    this.animateTo(next, opts.animate === false ? 0 : 280);
  }

  public snapToDirection(dx: number, dy: number, dz: number, animate = true): void {
    this.fitToView({ quat: quatFromViewDirection(dx, dy, dz), animate });
  }

  public resetHome(animate = true): void {
    this.fitToView({ quat: this.homeQuat, animate });
  }

  public zoomByFactor(factor: number, animate = true): void {
    const nextZoom = Math.max(SPATIAL_MIN_ZOOM, Math.min(SPATIAL_MAX_ZOOM, this.cam.zoom * factor));
    if (animate) {
      this.animateTo({ zoom: nextZoom }, 160);
    } else {
      this.cam = { ...this.cam, zoom: nextZoom };
      this.onUpdate(this.cam);
    }
  }

  private hitTestOrbitRing(clientX: number, clientY: number): OrbitDragConstraint {
    const vp = this.viewportEl;
    if (!vp) return 'free';
    const rect = vp.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = this.getOrbitRingRadius(rect.width, rect.height);

    const handleHit = 18;
    if (
      Math.hypot(clientX - cx, clientY - (cy - radius)) <= handleHit ||
      Math.hypot(clientX - cx, clientY - (cy + radius)) <= handleHit
    ) {
      return 'axis-v';
    }
    if (
      Math.hypot(clientX - (cx - radius), clientY - cy) <= handleHit ||
      Math.hypot(clientX - (cx + radius), clientY - cy) <= handleHit
    ) {
      return 'axis-h';
    }
    const dist = Math.hypot(clientX - cx, clientY - cy);
    return dist <= radius ? 'free' : 'roll';
  }

  private getOrbitRingRadius(vpW: number, vpH: number): number {
    return Math.max(68, Math.min(182, Math.min(vpW, vpH) * 0.34));
  }

  private updateOrbitRingVisual(zone: OrbitDragConstraint | null): void {
    const ring = this.orbitRingEl;
    const vp = this.viewportEl;
    if (!ring || !vp) return;

    const show = this.toolMode === 'ring';
    ring.hidden = !show;
    if (!show) {
      vp.classList.remove('cursor-axis-h', 'cursor-axis-v', 'cursor-roll');
      return;
    }

    const rect = vp.getBoundingClientRect();
    const radius = this.getOrbitRingRadius(rect.width, rect.height);
    const size = Math.round(radius * 2);
    ring.style.width = `${size}px`;
    ring.style.height = `${size}px`;

    ring.dataset.zone = zone ?? '';
    const badge = ring.querySelector<HTMLElement>('.autocad-ring-badge');
    if (badge) {
      const label =
        zone === 'axis-h'
          ? 'Horizontal Axis Orbit (360°)'
          : zone === 'axis-v'
            ? 'Vertical Axis Orbit (360°)'
            : zone === 'roll'
              ? 'Screen-Z Roll (360°)'
              : zone === 'free'
                ? 'Free 3D Trackball Orbit'
                : '3DFORBIT · Inside: Free · Handles: Axis · Outside: Roll';
      badge.textContent = label;
    }

    vp.classList.toggle('cursor-axis-h', zone === 'axis-h');
    vp.classList.toggle('cursor-axis-v', zone === 'axis-v');
    vp.classList.toggle('cursor-roll', zone === 'roll');
  }

  private ensureOrbitRingElement(vp: HTMLElement): void {
    let ring = vp.querySelector<HTMLElement>('.autocad-orbit-ring');
    if (!ring) {
      ring = document.createElement('div');
      ring.className = 'autocad-orbit-ring';
      ring.setAttribute('aria-hidden', 'true');
      ring.innerHTML = `
        <div class="autocad-ring-circle"></div>
        <div class="autocad-ring-cross-h"></div>
        <div class="autocad-ring-cross-v"></div>
        <span class="autocad-ring-handle h-top" title="Drag vertically for X-axis 360° flip"></span>
        <span class="autocad-ring-handle h-bottom" title="Drag vertically for X-axis 360° flip"></span>
        <span class="autocad-ring-handle h-left" title="Drag horizontally for Y-axis 360° spin"></span>
        <span class="autocad-ring-handle h-right" title="Drag horizontally for Y-axis 360° spin"></span>
        <span class="autocad-ring-badge mono">3DFORBIT · Inside: Free · Handles: Axis · Outside: Roll</span>
      `;
      vp.appendChild(ring);
    }
    this.orbitRingEl = ring;
    this.updateOrbitRingVisual(null);
  }

  private bindGlobalsOnce(): void {
    if (this.globalsBound) return;
    this.globalsBound = true;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (!['input', 'textarea', 'select', 'button'].includes(tag)) {
          this.spaceDown = true;
          this.viewportEl?.classList.add('pan-cursor');
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.spaceDown = false;
        if (this.toolMode !== 'pan') {
          this.viewportEl?.classList.remove('pan-cursor');
        }
      }
    });
    window.addEventListener('blur', () => {
      this.spaceDown = false;
      this.dragging = false;
      this.activeTouches.clear();
      this.pinchStart = null;
      this.viewportEl?.classList.remove('pan-cursor', 'dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && this.activeTouches.has(e.pointerId)) {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activeTouches.size === 2 && this.pinchStart && this.viewportEl) {
          const pts = [...this.activeTouches.values()];
          const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          const rect = this.viewportEl.getBoundingClientRect();
          const cx = rect.width / 2;
          const cy = rect.height / 2;
          const base = {
            ...this.pinchStart.cam,
            panX: this.pinchStart.cam.panX + (midX - this.pinchStart.midX),
            panY: this.pinchStart.cam.panY + (midY - this.pinchStart.midY)
          };
          this.cam = zoomCameraAtPoint(
            base,
            this.pinchStart.cam.zoom * (dist / this.pinchStart.dist),
            midX - rect.left,
            midY - rect.top,
            cx,
            cy
          );
          this.onUpdate(this.cam);
          return;
        }
      }

      if (!this.dragging) return;
      const totalDx = e.clientX - this.dragStartX;
      const totalDy = e.clientY - this.dragStartY;
      const stepDx = e.clientX - this.lastPointerX;
      const stepDy = e.clientY - this.lastPointerY;
      this.dragMovedPx = Math.max(this.dragMovedPx, Math.hypot(totalDx, totalDy));

      if (this.activeConstraint === 'pan') {
        this.cam = {
          ...this.cam,
          panX: this.dragStartCam.panX + totalDx,
          panY: this.dragStartCam.panY + totalDy
        };
        this.onUpdate(this.cam);
      } else if (this.activeConstraint === 'roll' && this.viewportEl) {
        const rect = this.viewportEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const a0 = Math.atan2(this.lastPointerY - cy, this.lastPointerX - cx);
        const a1 = Math.atan2(e.clientY - cy, e.clientX - cx);
        let dTheta = a1 - a0;
        if (dTheta > Math.PI) dTheta -= Math.PI * 2;
        if (dTheta < -Math.PI) dTheta += Math.PI * 2;
        this.rollByRadians(dTheta, false);
      } else if (this.dragUseTurntable && this.activeConstraint === 'free') {
        this.orbitTurntableDelta(stepDx, stepDy);
      } else {
        this.orbitByScreenDelta(stepDx, stepDy, this.activeConstraint);
      }

      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });

    const endPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        this.activeTouches.delete(e.pointerId);
        if (this.activeTouches.size < 2) this.pinchStart = null;
      }
      if (this.dragging) {
        if (this.dragMovedPx > 5) {
          this.lastDragEndTime = performance.now();
        }
        this.dragging = false;
        this.viewportEl?.classList.remove('dragging');
        if (this.toolMode === 'ring') {
          this.updateOrbitRingVisual(null);
        }
      }
    };

    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
  }

  public attachViewport(vp: HTMLElement): void {
    this.bindGlobalsOnce();
    this.viewportEl = vp;
    vp.tabIndex = 0;
    vp.classList.toggle('pan-cursor', this.toolMode === 'pan' || this.spaceDown);
    vp.classList.toggle('orbit-ring-active', this.toolMode === 'ring');
    this.ensureOrbitRingElement(vp);

    this.resizeObs?.disconnect();
    this.resizeObs = new ResizeObserver(() => {
      if (!this.viewportEl || this.viewportEl.offsetWidth === 0) return;
      if (this.toolMode === 'ring') this.updateOrbitRingVisual(null);
      this.onUpdate(this.cam);
    });
    this.resizeObs.observe(vp);

    vp.addEventListener('pointermove', (e) => {
      if (this.dragging || this.toolMode !== 'ring') return;
      if ((e.target as HTMLElement).closest('button, input, select, .spatial-cam-hud, .vc-container')) {
        this.updateOrbitRingVisual(null);
        return;
      }
      const zone = this.hitTestOrbitRing(e.clientX, e.clientY);
      this.updateOrbitRingVisual(zone);
    });

    vp.addEventListener('pointerleave', () => {
      if (!this.dragging && this.toolMode === 'ring') {
        this.updateOrbitRingVisual(null);
      }
    });

    vp.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button, input, select, .spatial-cam-hud, .vc-container')) return;
      this.cancelAnimation();

      if (e.pointerType === 'touch') {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activeTouches.size === 2) {
          const pts = [...this.activeTouches.values()];
          this.pinchStart = {
            dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
            midX: (pts[0].x + pts[1].x) / 2,
            midY: (pts[0].y + pts[1].y) / 2,
            cam: { ...this.cam, quat: [...this.cam.quat] as Quat }
          };
          this.dragging = false;
          return;
        }
      }

      this.dragging = true;
      this.dragMovedPx = 0;
      const forcePan = e.button === 1 || e.button === 2 || e.shiftKey || this.spaceDown || this.toolMode === 'pan';
      if (forcePan) {
        this.activeConstraint = 'pan';
        this.dragUseTurntable = false;
      } else if (e.altKey) {
        this.activeConstraint = 'roll';
        this.dragUseTurntable = false;
      } else if (this.toolMode === 'ring') {
        this.activeConstraint = this.hitTestOrbitRing(e.clientX, e.clientY);
        this.dragUseTurntable = false;
        this.updateOrbitRingVisual(this.activeConstraint);
      } else {
        this.activeConstraint = 'free';
        this.dragUseTurntable = true;
      }
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.dragStartCam = { ...this.cam, quat: [...this.cam.quat] as Quat };
      vp.classList.add('dragging');
    });

    preventMiddleMouseAutoscroll(vp);
    vp.addEventListener('contextmenu', (e) => e.preventDefault());

    vp.addEventListener('dblclick', (e) => {
      if (
        (e.target as HTMLElement).closest(
          'button, input, select, .cad-part-card, .orbit-frame-slab, .spatial-cam-hud, .vc-container'
        )
      ) {
        return;
      }
      this.fitToView({ animate: true });
    });

    vp.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.cancelAnimation();
        if (e.shiftKey || e.altKey) {
          const action = classifyWheelAction(e, 1.15);
          if (action.kind === 'pan') {
            this.cam = { ...this.cam, panX: this.cam.panX + action.dx, panY: this.cam.panY + action.dy };
            this.onUpdate(this.cam);
            return;
          }
        }
        const rect = vp.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const intensity = e.ctrlKey ? 0.0085 : 0.0018;
        const factor = Math.exp(-e.deltaY * intensity);
        this.cam = zoomCameraAtPoint(this.cam, this.cam.zoom * factor, mx, my, cx, cy);
        this.onUpdate(this.cam);
      },
      { passive: false }
    );

    vp.addEventListener('keydown', (e) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        this.fitToView({ animate: true });
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.resetHome(true);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        this.levelHorizon(true);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        this.zoomByFactor(1.18, true);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        this.zoomByFactor(0.84, true);
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        this.rollByRadians(-Math.PI / 6, true);
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        this.rollByRadians(Math.PI / 6, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.animateTo({ quat: quatNormalize(quatMul(this.cam.quat, quatFromAxisAngle(0, 1, 0, -15 * DEG2RAD))) }, 140);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.animateTo({ quat: quatNormalize(quatMul(this.cam.quat, quatFromAxisAngle(0, 1, 0, 15 * DEG2RAD))) }, 140);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.animateTo({ quat: quatNormalize(quatMul(quatFromAxisAngle(1, 0, 0, -15 * DEG2RAD), this.cam.quat)) }, 140);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.animateTo({ quat: quatNormalize(quatMul(quatFromAxisAngle(1, 0, 0, 15 * DEG2RAD), this.cam.quat)) }, 140);
      }
    });
  }
}
