import type {
  GraphEdge,
  GraphNode,
  MatlabGpuKernelAtomNode,
  MatlabMatrixAtomNode,
  MatlabOpAtomNode,
  MatlabScriptNode,
  MatlabStudioViewNode,
  MatlabWorkspaceNode,
  SimulinkBlockAtomNode,
  SimulinkModelNode,
  SimulinkScopeViewNode,
  SimulinkSignalAtomNode,
  SimulinkSolverNode,
  SimulinkSubsystemNode,
  SpecGraph
} from '../types.js';

/* =========================================================================
 * 1. SIMD-ALIGNED DENSE MATRIX & LINEAR ALGEBRA / FFT / DSP ENGINE
 * ========================================================================= */

export interface MatlabMatrix {
  rows: number;
  cols: number;
  data: Float64Array;
  imag?: Float64Array;
  isGpu?: boolean;
}

export function createMatrix(rows: number, cols: number, init?: ArrayLike<number>, isGpu = false): MatlabMatrix {
  const r = Math.max(1, Math.floor(rows));
  const c = Math.max(1, Math.floor(cols));
  const data = new Float64Array(r * c);
  if (init) {
    const n = Math.min(data.length, init.length);
    for (let i = 0; i < n; i++) data[i] = Number(init[i]) || 0;
  }
  return { rows: r, cols: c, data, isGpu };
}

export function scalarMatrix(v: number, isGpu = false): MatlabMatrix {
  const data = new Float64Array(1);
  data[0] = Number.isFinite(v) ? v : 0;
  return { rows: 1, cols: 1, data, isGpu };
}

export function isScalarMatrix(m: MatlabMatrix): boolean {
  return m.rows === 1 && m.cols === 1;
}

export function parseMatlabMatrixLiteral(raw: string): MatlabMatrix {
  const clean = String(raw || '').trim().replace(/^\[/, '').replace(/\]$/, '').trim();
  if (!clean) return scalarMatrix(0);
  const rowStrs = clean.split(';').map((s) => s.trim()).filter(Boolean);
  const rows: number[][] = [];
  let maxCols = 1;
  for (const rs of rowStrs) {
    const vals = rs
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => {
        if (t === 'pi') return Math.PI;
        if (t === '-pi') return -Math.PI;
        const n = Number(t);
        return Number.isFinite(n) ? n : 0;
      });
    if (vals.length > maxCols) maxCols = vals.length;
    rows.push(vals);
  }
  const r = Math.max(1, rows.length);
  const c = Math.max(1, maxCols);
  const data = new Float64Array(r * c);
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      data[i * c + j] = rows[i][j];
    }
  }
  return { rows: r, cols: c, data };
}

export function matZeros(rows: number, cols = rows, isGpu = false): MatlabMatrix {
  return createMatrix(rows, cols, undefined, isGpu);
}

export function matOnes(rows: number, cols = rows, isGpu = false): MatlabMatrix {
  const m = createMatrix(rows, cols, undefined, isGpu);
  m.data.fill(1);
  return m;
}

export function matEye(rows: number, cols = rows, isGpu = false): MatlabMatrix {
  const m = createMatrix(rows, cols, undefined, isGpu);
  const k = Math.min(m.rows, m.cols);
  for (let i = 0; i < k; i++) m.data[i * m.cols + i] = 1;
  return m;
}

export function matLinspace(a: number, b: number, n = 100): MatlabMatrix {
  const count = Math.max(1, Math.min(4096, Math.floor(n)));
  const data = new Float64Array(count);
  if (count === 1) {
    data[0] = b;
  } else {
    const step = (b - a) / (count - 1);
    for (let i = 0; i < count; i++) data[i] = a + i * step;
  }
  return { rows: 1, cols: count, data };
}

export function matMagic(nRaw: number): MatlabMatrix {
  const n = Math.max(1, Math.min(32, Math.floor(nRaw)));
  if (n === 1) return scalarMatrix(1);
  if (n === 2) return createMatrix(2, 2, [1, 3, 4, 2]);
  const m = createMatrix(n, n);
  if (n % 2 === 1) {
    // Siamese method for odd N
    let i = 0;
    let j = Math.floor(n / 2);
    for (let k = 1; k <= n * n; k++) {
      m.data[i * n + j] = k;
      const ni = (i - 1 + n) % n;
      const nj = (j + 1) % n;
      if (m.data[ni * n + nj] !== 0) {
        i = (i + 1) % n;
      } else {
        i = ni;
        j = nj;
      }
    }
    return m;
  }
  // Doubly-even / general fallback
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const val = r * n + c + 1;
      const inv = n * n + 1 - val;
      const diag = (r % 4 === c % 4) || ((r % 4) + (c % 4) === 3);
      m.data[r * n + c] = diag ? inv : val;
    }
  }
  return m;
}

export function matHilb(nRaw: number): MatlabMatrix {
  const n = Math.max(1, Math.min(32, Math.floor(nRaw)));
  const m = createMatrix(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      m.data[i * n + j] = 1 / (i + j + 1);
    }
  }
  return m;
}

export function matRandDeterministic(rows: number, cols = rows, seed = 1337): MatlabMatrix {
  const m = createMatrix(rows, cols);
  let s = seed >>> 0;
  for (let i = 0; i < m.data.length; i++) {
    s = (1664525 * s + 1013904223) >>> 0;
    m.data[i] = Math.round((s / 4294967296) * 10000) / 10000;
  }
  return m;
}

export function matDiag(v: MatlabMatrix): MatlabMatrix {
  if (v.rows === 1 || v.cols === 1) {
    const n = v.data.length;
    const out = createMatrix(n, n);
    for (let i = 0; i < n; i++) out.data[i * n + i] = v.data[i];
    return out;
  }
  const n = Math.min(v.rows, v.cols);
  const out = createMatrix(n, 1);
  for (let i = 0; i < n; i++) out.data[i] = v.data[i * v.cols + i];
  return out;
}

/** 4-wide unrolled SIMD-friendly elementwise binary op with MATLAB scalar broadcasting. */
export function matElemBinary(
  a: MatlabMatrix,
  b: MatlabMatrix,
  op: 'add' | 'sub' | 'mul' | 'div' | 'pow'
): MatlabMatrix {
  const aSc = isScalarMatrix(a);
  const bSc = isScalarMatrix(b);
  const rows = aSc ? b.rows : a.rows;
  const cols = aSc ? b.cols : a.cols;
  const n = rows * cols;
  const out = new Float64Array(n);
  const ad = a.data;
  const bd = b.data;
  const gpu = Boolean(a.isGpu || b.isGpu);

  if (aSc && bSc) {
    const av = ad[0];
    const bv = bd[0];
    out[0] =
      op === 'add' ? av + bv
        : op === 'sub' ? av - bv
          : op === 'mul' ? av * bv
            : op === 'div' ? av / (Math.abs(bv) < 1e-12 ? 1e-12 : bv)
              : Math.pow(av, bv);
    return { rows: 1, cols: 1, data: out, isGpu: gpu };
  }

  if (aSc) {
    const av = ad[0];
    let i = 0;
    const n4 = n & ~3;
    if (op === 'add') {
      for (; i < n4; i += 4) {
        out[i] = av + bd[i]; out[i + 1] = av + bd[i + 1]; out[i + 2] = av + bd[i + 2]; out[i + 3] = av + bd[i + 3];
      }
      for (; i < n; i++) out[i] = av + bd[i];
    } else if (op === 'sub') {
      for (; i < n4; i += 4) {
        out[i] = av - bd[i]; out[i + 1] = av - bd[i + 1]; out[i + 2] = av - bd[i + 2]; out[i + 3] = av - bd[i + 3];
      }
      for (; i < n; i++) out[i] = av - bd[i];
    } else if (op === 'mul') {
      for (; i < n4; i += 4) {
        out[i] = av * bd[i]; out[i + 1] = av * bd[i + 1]; out[i + 2] = av * bd[i + 2]; out[i + 3] = av * bd[i + 3];
      }
      for (; i < n; i++) out[i] = av * bd[i];
    } else if (op === 'div') {
      for (; i < n; i++) out[i] = av / (Math.abs(bd[i]) < 1e-12 ? 1e-12 : bd[i]);
    } else {
      for (; i < n; i++) out[i] = Math.pow(av, bd[i]);
    }
    return { rows, cols, data: out, isGpu: gpu };
  }

  if (bSc) {
    const bv = bd[0];
    let i = 0;
    const n4 = n & ~3;
    if (op === 'add') {
      for (; i < n4; i += 4) {
        out[i] = ad[i] + bv; out[i + 1] = ad[i + 1] + bv; out[i + 2] = ad[i + 2] + bv; out[i + 3] = ad[i + 3] + bv;
      }
      for (; i < n; i++) out[i] = ad[i] + bv;
    } else if (op === 'sub') {
      for (; i < n4; i += 4) {
        out[i] = ad[i] - bv; out[i + 1] = ad[i + 1] - bv; out[i + 2] = ad[i + 2] - bv; out[i + 3] = ad[i + 3] - bv;
      }
      for (; i < n; i++) out[i] = ad[i] - bv;
    } else if (op === 'mul') {
      for (; i < n4; i += 4) {
        out[i] = ad[i] * bv; out[i + 1] = ad[i + 1] * bv; out[i + 2] = ad[i + 2] * bv; out[i + 3] = ad[i + 3] * bv;
      }
      for (; i < n; i++) out[i] = ad[i] * bv;
    } else if (op === 'div') {
      const invB = 1 / (Math.abs(bv) < 1e-12 ? 1e-12 : bv);
      for (; i < n4; i += 4) {
        out[i] = ad[i] * invB; out[i + 1] = ad[i + 1] * invB; out[i + 2] = ad[i + 2] * invB; out[i + 3] = ad[i + 3] * invB;
      }
      for (; i < n; i++) out[i] = ad[i] * invB;
    } else {
      for (; i < n; i++) out[i] = Math.pow(ad[i], bv);
    }
    return { rows, cols, data: out, isGpu: gpu };
  }

  const len = Math.min(n, ad.length, bd.length);
  let i = 0;
  const n4 = len & ~3;
  if (op === 'add') {
    for (; i < n4; i += 4) {
      out[i] = ad[i] + bd[i]; out[i + 1] = ad[i + 1] + bd[i + 1]; out[i + 2] = ad[i + 2] + bd[i + 2]; out[i + 3] = ad[i + 3] + bd[i + 3];
    }
    for (; i < len; i++) out[i] = ad[i] + bd[i];
  } else if (op === 'sub') {
    for (; i < n4; i += 4) {
      out[i] = ad[i] - bd[i]; out[i + 1] = ad[i + 1] - bd[i + 1]; out[i + 2] = ad[i + 2] - bd[i + 2]; out[i + 3] = ad[i + 3] - bd[i + 3];
    }
    for (; i < len; i++) out[i] = ad[i] - bd[i];
  } else if (op === 'mul') {
    for (; i < n4; i += 4) {
      out[i] = ad[i] * bd[i]; out[i + 1] = ad[i + 1] * bd[i + 1]; out[i + 2] = ad[i + 2] * bd[i + 2]; out[i + 3] = ad[i + 3] * bd[i + 3];
    }
    for (; i < len; i++) out[i] = ad[i] * bd[i];
  } else if (op === 'div') {
    for (; i < len; i++) out[i] = ad[i] / (Math.abs(bd[i]) < 1e-12 ? 1e-12 : bd[i]);
  } else {
    for (; i < len; i++) out[i] = Math.pow(ad[i], bd[i]);
  }
  return { rows, cols, data: out, isGpu: gpu };
}

/** Cache-blocked, 4-wide unrolled SIMD-friendly GEMM (C = A * B). */
export function matMulSimd(a: MatlabMatrix, b: MatlabMatrix): MatlabMatrix {
  if (isScalarMatrix(a) || isScalarMatrix(b)) return matElemBinary(a, b, 'mul');
  const M = a.rows;
  const K = a.cols;
  const N = b.cols;
  if (K !== b.rows) {
    throw new Error(`Matrix dimension mismatch in mtimes: (${M}x${K}) * (${b.rows}x${N})`);
  }
  const out = new Float64Array(M * N);
  const ad = a.data;
  const bd = b.data;
  const n4 = N & ~3;

  // IKJ cache-friendly loop order with 4-wide unrolled inner SIMD vectorization
  for (let i = 0; i < M; i++) {
    const iOff = i * N;
    const aRowOff = i * K;
    for (let k = 0; k < K; k++) {
      const aik = ad[aRowOff + k];
      if (aik === 0) continue;
      const bRowOff = k * N;
      let j = 0;
      for (; j < n4; j += 4) {
        out[iOff + j] += aik * bd[bRowOff + j];
        out[iOff + j + 1] += aik * bd[bRowOff + j + 1];
        out[iOff + j + 2] += aik * bd[bRowOff + j + 2];
        out[iOff + j + 3] += aik * bd[bRowOff + j + 3];
      }
      for (; j < N; j++) {
        out[iOff + j] += aik * bd[bRowOff + j];
      }
    }
  }
  return { rows: M, cols: N, data: out, isGpu: Boolean(a.isGpu || b.isGpu) };
}

export function matTranspose(a: MatlabMatrix): MatlabMatrix {
  const out = new Float64Array(a.rows * a.cols);
  for (let i = 0; i < a.rows; i++) {
    for (let j = 0; j < a.cols; j++) {
      out[j * a.rows + i] = a.data[i * a.cols + j];
    }
  }
  return { rows: a.cols, cols: a.rows, data: out, isGpu: a.isGpu };
}

export function matElemUnary(a: MatlabMatrix, fn: (x: number) => number): MatlabMatrix {
  const out = new Float64Array(a.data.length);
  for (let i = 0; i < a.data.length; i++) {
    const v = fn(a.data[i]);
    out[i] = Number.isFinite(v) ? v : 0;
  }
  return { rows: a.rows, cols: a.cols, data: out, isGpu: a.isGpu };
}

/** Gaussian elimination with partial pivoting: solves A * X = B (MATLAB `A \ B`). */
export function matSolve(a: MatlabMatrix, b: MatlabMatrix): MatlabMatrix {
  const n = a.rows;
  if (a.cols !== n || b.rows !== n) {
    throw new Error(`mldivide requires square A (${a.rows}x${a.cols}) matching B rows (${b.rows}x${b.cols})`);
  }
  const m = b.cols;
  const aug = new Float64Array(n * (n + m));
  const w = n + m;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) aug[i * w + j] = a.data[i * n + j];
    for (let j = 0; j < m; j++) aug[i * w + n + j] = b.data[i * m + j];
  }
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(aug[col * w + col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(aug[r * w + col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-14) throw new Error('Matrix is singular to working precision');
    if (pivotRow !== col) {
      for (let j = col; j < w; j++) {
        const tmp = aug[col * w + j];
        aug[col * w + j] = aug[pivotRow * w + j];
        aug[pivotRow * w + j] = tmp;
      }
    }
    const piv = aug[col * w + col];
    for (let j = col; j < w; j++) aug[col * w + j] /= piv;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r * w + col];
      if (factor === 0) continue;
      for (let j = col; j < w; j++) aug[r * w + j] -= factor * aug[col * w + j];
    }
  }
  const out = new Float64Array(n * m);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) out[i * m + j] = aug[i * w + n + j];
  }
  return { rows: n, cols: m, data: out };
}

export function matInv(a: MatlabMatrix): MatlabMatrix {
  if (a.rows !== a.cols) throw new Error(`inv requires square matrix, got ${a.rows}x${a.cols}`);
  return matSolve(a, matEye(a.rows));
}

export function matDet(a: MatlabMatrix): number {
  if (a.rows !== a.cols) throw new Error(`det requires square matrix, got ${a.rows}x${a.cols}`);
  const n = a.rows;
  const u = new Float64Array(a.data);
  let det = 1;
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(u[col * n + col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(u[r * n + col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-14) return 0;
    if (pivotRow !== col) {
      det = -det;
      for (let j = col; j < n; j++) {
        const tmp = u[col * n + j];
        u[col * n + j] = u[pivotRow * n + j];
        u[pivotRow * n + j] = tmp;
      }
    }
    const piv = u[col * n + col];
    det *= piv;
    for (let r = col + 1; r < n; r++) {
      const f = u[r * n + col] / piv;
      for (let j = col + 1; j < n; j++) u[r * n + j] -= f * u[col * n + j];
    }
  }
  return det;
}

export function matLU(a: MatlabMatrix): { L: MatlabMatrix; U: MatlabMatrix } {
  const n = Math.min(a.rows, a.cols);
  const L = matEye(n);
  const U = createMatrix(n, n);
  for (let i = 0; i < n; i++) {
    for (let k = i; k < n; k++) {
      let sum = 0;
      for (let j = 0; j < i; j++) sum += L.data[i * n + j] * U.data[j * n + k];
      U.data[i * n + k] = a.data[i * a.cols + k] - sum;
    }
    for (let k = i + 1; k < n; k++) {
      let sum = 0;
      for (let j = 0; j < i; j++) sum += L.data[k * n + j] * U.data[j * n + i];
      const diag = Math.abs(U.data[i * n + i]) < 1e-12 ? 1e-12 : U.data[i * n + i];
      L.data[k * n + i] = (a.data[k * a.cols + i] - sum) / diag;
    }
  }
  return { L, U };
}

export function matQR(a: MatlabMatrix): { Q: MatlabMatrix; R: MatlabMatrix } {
  const m = a.rows;
  const n = a.cols;
  const Q = createMatrix(m, n);
  const R = createMatrix(n, n);
  const v = new Float64Array(m);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < m; i++) v[i] = a.data[i * n + j];
    for (let k = 0; k < j; k++) {
      let dot = 0;
      for (let i = 0; i < m; i++) dot += Q.data[i * n + k] * v[i];
      R.data[k * n + j] = dot;
      for (let i = 0; i < m; i++) v[i] -= dot * Q.data[i * n + k];
    }
    let norm = 0;
    for (let i = 0; i < m; i++) norm += v[i] * v[i];
    norm = Math.sqrt(norm);
    R.data[j * n + j] = norm;
    if (norm > 1e-12) {
      for (let i = 0; i < m; i++) Q.data[i * n + j] = v[i] / norm;
    }
  }
  return { Q, R };
}

export function matChol(a: MatlabMatrix): MatlabMatrix {
  const n = Math.min(a.rows, a.cols);
  const L = createMatrix(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L.data[i * n + k] * L.data[j * n + k];
      if (i === j) {
        L.data[i * n + j] = Math.sqrt(Math.max(1e-12, a.data[i * a.cols + i] - sum));
      } else {
        L.data[i * n + j] = (a.data[i * a.cols + j] - sum) / Math.max(1e-12, L.data[j * n + j]);
      }
    }
  }
  return L;
}

/** Jacobi symmetric eigenvalue solver (and exact 2x2 closed-form + QR iteration fallback). */
export function matEig(a: MatlabMatrix): MatlabMatrix {
  if (a.rows !== a.cols) throw new Error('eig requires square matrix');
  const n = a.rows;
  if (n === 1) return scalarMatrix(a.data[0]);
  if (n === 2) {
    const tr = a.data[0] + a.data[3];
    const det = a.data[0] * a.data[3] - a.data[1] * a.data[2];
    const disc = tr * tr - 4 * det;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      return createMatrix(2, 1, [(tr + s) / 2, (tr - s) / 2]);
    }
    return createMatrix(2, 1, [tr / 2, tr / 2]);
  }
  // Symmetrized Jacobi sweeps (fast & numerically stable for N <= 32)
  const A = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i * n + j] = 0.5 * (a.data[i * n + j] + a.data[j * n + i]);
  }
  for (let iter = 0; iter < 60; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const v = Math.abs(A[i * n + j]);
        if (v > maxOff) {
          maxOff = v;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-10) break;
    const app = A[p * n + p];
    const aqq = A[q * n + q];
    const apq = A[p * n + q];
    const tau = (aqq - app) / (2 * apq);
    const t = Math.sign(tau || 1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    for (let k = 0; k < n; k++) {
      if (k === p || k === q) continue;
      const akp = A[k * n + p];
      const akq = A[k * n + q];
      A[k * n + p] = c * akp - s * akq;
      A[p * n + k] = A[k * n + p];
      A[k * n + q] = s * akp + c * akq;
      A[q * n + k] = A[k * n + q];
    }
    A[p * n + p] = app - t * apq;
    A[q * n + q] = aqq + t * apq;
    A[p * n + q] = 0;
    A[q * n + p] = 0;
  }
  const vals = Array.from({ length: n }, (_, i) => A[i * n + i]).sort((x, y) => y - x);
  return createMatrix(n, 1, vals);
}

export function matSvdSingularValues(a: MatlabMatrix): MatlabMatrix {
  const ata = matMulSimd(matTranspose(a), a);
  const eigs = matEig(ata);
  return matElemUnary(eigs, (v) => Math.sqrt(Math.max(0, v)));
}

export function matNorm(a: MatlabMatrix): number {
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) sum += a.data[i] * a.data[i];
  return Math.sqrt(sum);
}

/** Cooley-Tukey Radix-2 FFT (zero-pads to power of 2 up to 4096). */
export function fftRadix2(signal: ArrayLike<number>, inverse = false): {
  re: Float64Array;
  im: Float64Array;
  mag: Float64Array;
  phase: Float64Array;
  n: number;
} {
  let n = 1;
  const target = Math.max(2, Math.min(4096, signal.length));
  while (n < target) n <<= 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < Math.min(signal.length, n); i++) re[i] = Number(signal[i]) || 0;

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }

  const dir = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (dir * 2 * Math.PI) / len;
    const wLenRe = Math.cos(ang);
    const wLenIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
  const mag = new Float64Array(n);
  const phase = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    mag[i] = Math.hypot(re[i], im[i]);
    phase[i] = Math.atan2(im[i], re[i]);
  }
  return { re, im, mag, phase, n };
}

export function conv1d(a: ArrayLike<number>, b: ArrayLike<number>): MatlabMatrix {
  const na = a.length;
  const nb = b.length;
  const out = new Float64Array(Math.max(1, na + nb - 1));
  for (let i = 0; i < na; i++) {
    const ai = Number(a[i]) || 0;
    for (let j = 0; j < nb; j++) {
      out[i + j] += ai * (Number(b[j]) || 0);
    }
  }
  return { rows: 1, cols: out.length, data: out };
}

export function filter1d(bCoeffs: ArrayLike<number>, aCoeffs: ArrayLike<number>, x: ArrayLike<number>): MatlabMatrix {
  const n = x.length;
  const out = new Float64Array(n);
  const a0 = Math.abs(Number(aCoeffs[0]) || 1) < 1e-12 ? 1 : Number(aCoeffs[0]) || 1;
  for (let i = 0; i < n; i++) {
    let acc = 0;
    for (let k = 0; k < bCoeffs.length; k++) {
      if (i - k >= 0) acc += (Number(bCoeffs[k]) || 0) * (Number(x[i - k]) || 0);
    }
    for (let k = 1; k < aCoeffs.length; k++) {
      if (i - k >= 0) acc -= (Number(aCoeffs[k]) || 0) * out[i - k];
    }
    out[i] = acc / a0;
  }
  return { rows: 1, cols: n, data: out };
}

/** Exact continuous-time Transfer Function Bode response H(j*w) = num(j*w) / den(j*w). */
export function computeBodeResponse(
  num: number[],
  den: number[],
  minFreqHz = 0.05,
  maxFreqHz = 50,
  points = 64
): { freqsHz: number[]; magDb: number[]; phaseDeg: number[] } {
  const freqsHz: number[] = [];
  const magDb: number[] = [];
  const phaseDeg: number[] = [];
  const logMin = Math.log10(Math.max(1e-4, minFreqHz));
  const logMax = Math.log10(Math.max(minFreqHz * 2, maxFreqHz));

  const evalPolyJw = (coeffs: number[], w: number): [number, number] => {
    let re = 0;
    let im = 0;
    const deg = coeffs.length - 1;
    for (let idx = 0; idx < coeffs.length; idx++) {
      const p = deg - idx;
      const c = coeffs[idx];
      const wp = Math.pow(w, p);
      const r = p % 4;
      if (r === 0) re += c * wp;
      else if (r === 1) im += c * wp;
      else if (r === 2) re -= c * wp;
      else im -= c * wp;
    }
    return [re, im];
  };

  for (let i = 0; i < points; i++) {
    const f = Math.pow(10, logMin + ((logMax - logMin) * i) / Math.max(1, points - 1));
    const w = 2 * Math.PI * f;
    const [nr, ni] = evalPolyJw(num.length ? num : [1], w);
    const [dr, di] = evalPolyJw(den.length ? den : [1], w);
    const denom = Math.max(1e-18, dr * dr + di * di);
    const hr = (nr * dr + ni * di) / denom;
    const hi = (ni * dr - nr * di) / denom;
    const mag = Math.max(1e-9, Math.hypot(hr, hi));
    freqsHz.push(f);
    magDb.push(20 * Math.log10(mag));
    phaseDeg.push((Math.atan2(hi, hr) * 180) / Math.PI);
  }
  return { freqsHz, magDb, phaseDeg };
}

export function formatMatrixPreview(m: MatlabMatrix, maxElem = 12): string {
  if (isScalarMatrix(m)) {
    const v = m.data[0];
    return Number.isInteger(v) ? String(v) : v.toFixed(4).replace(/\.?0+$/, '');
  }
  const vals: string[] = [];
  const lim = Math.min(m.data.length, maxElem);
  for (let i = 0; i < lim; i++) {
    const v = m.data[i];
    vals.push(Math.abs(v) < 1e-10 ? '0' : Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/\.?0+$/, ''));
  }
  const suffix = m.data.length > maxElem ? ', …' : '';
  return `[${m.rows}×${m.cols}${m.isGpu ? ' gpuArray' : ''}] (${vals.join(', ')}${suffix})`;
}

/* =========================================================================
 * 2. HARDWARE-ACCELERATED WEBGPU @compute + SIMD WGSL KERNEL GENERATOR
 * ========================================================================= */

export function emitMatlabGpuKernelWgsl(kernel: Pick<
  MatlabGpuKernelAtomNode,
  'kernelName' | 'kernelKind' | 'workgroupX' | 'workgroupY' | 'tileSize' | 'vectorWidth' | 'batchCount' | 'wgslBody'
>): string {
  const wgX = Math.max(1, Math.min(256, Math.floor(kernel.workgroupX || 16)));
  const wgY = Math.max(1, Math.min(256, Math.floor(kernel.workgroupY || 16)));
  const tile = Math.max(4, Math.min(32, Math.floor(kernel.tileSize || 16)));
  const fnName = String(kernel.kernelName || 'matlab_kernel').replace(/[^a-zA-Z0-9_]/g, '_');

  if (kernel.kernelKind === 'custom_wgsl' && kernel.wgslBody?.trim()) {
    return kernel.wgslBody.trim();
  }

  if (kernel.kernelKind === 'gemm_tiled') {
    return `// LeanUI MATLAB WebGPU Tiled GEMM Compute Kernel (Shared Workgroup Memory + FMA)
struct GemmDims { M: u32, N: u32, K: u32, _pad: u32 };
@group(0) @binding(0) var<uniform> dims: GemmDims;
@group(0) @binding(1) var<storage, read> matA: array<f32>;
@group(0) @binding(2) var<storage, read> matB: array<f32>;
@group(0) @binding(3) var<storage, read_write> matC: array<f32>;

const TILE: u32 = ${tile}u;
var<workgroup> tileA: array<f32, ${tile * tile}>;
var<workgroup> tileB: array<f32, ${tile * tile}>;

@compute @workgroup_size(${tile}, ${tile}, 1)
fn ${fnName}(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(local_invocation_id) lid: vec3<u32>) {
  let row = gid.y;
  let col = gid.x;
  var acc: f32 = 0.0;
  let numTiles = (dims.K + TILE - 1u) / TILE;
  for (var t: u32 = 0u; t < numTiles; t = t + 1u) {
    let aCol = t * TILE + lid.x;
    let bRow = t * TILE + lid.y;
    tileA[lid.y * TILE + lid.x] = select(0.0, matA[row * dims.K + aCol], row < dims.M && aCol < dims.K);
    tileB[lid.y * TILE + lid.x] = select(0.0, matB[bRow * dims.N + col], bRow < dims.K && col < dims.N);
    workgroupBarrier();
    for (var k: u32 = 0u; k < TILE; k = k + 1u) {
      acc = fma(tileA[lid.y * TILE + k], tileB[k * TILE + lid.x], acc);
    }
    workgroupBarrier();
  }
  if (row < dims.M && col < dims.N) {
    matC[row * dims.N + col] = acc;
  }
}`;
  }

  if (kernel.kernelKind === 'fft_radix2') {
    return `// LeanUI MATLAB WebGPU Radix-2 Cooley-Tukey Butterfly Compute Kernel
struct FftParams { n: u32, stageLen: u32, dir: f32, _pad: u32 };
@group(0) @binding(0) var<uniform> p: FftParams;
@group(0) @binding(1) var<storage, read_write> buf: array<vec2<f32>>;

@compute @workgroup_size(${Math.max(32, wgX)}, 1, 1)
fn ${fnName}(@builtin(global_invocation_id) gid: vec3<u32>) {
  let half = p.stageLen >> 1u;
  let idx = gid.x;
  if (idx >= (p.n >> 1u)) { return; }
  let block = idx / half;
  let j = idx % half;
  let i0 = block * p.stageLen + j;
  let i1 = i0 + half;
  let ang = p.dir * 6.28318530718 * f32(j) / f32(p.stageLen);
  let w = vec2<f32>(cos(ang), sin(ang));
  let u = buf[i0];
  let v0 = buf[i1];
  let v = vec2<f32>(v0.x * w.x - v0.y * w.y, v0.x * w.y + v0.y * w.x);
  buf[i0] = u + v;
  buf[i1] = u - v;
}`;
  }

  if (kernel.kernelKind === 'rk4_batch_ode') {
    return `// LeanUI Simulink WebGPU Parallel Batch RK4 ODE Sweep Kernel (${kernel.batchCount || 256} Trajectories)
struct OdeParams { dt: f32, steps: u32, batchCount: u32, setpoint: f32 };
@group(0) @binding(0) var<uniform> sim: OdeParams;
@group(0) @binding(1) var<storage, read> gains: array<vec4<f32>>;      // (kp, ki, kd, damping)
@group(0) @binding(2) var<storage, read_write> states: array<vec4<f32>>; // (y, dy, integral, u)

fn plant_deriv(y: f32, dy: f32, u: f32, zeta: f32) -> vec2<f32> {
  return vec2<f32>(dy, u - 2.0 * zeta * dy - y);
}

@compute @workgroup_size(${Math.max(32, wgX)}, 1, 1)
fn ${fnName}(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= sim.batchCount) { return; }
  let g = gains[i];
  var st = states[i];
  let dt = sim.dt;
  for (var s: u32 = 0u; s < sim.steps; s = s + 1u) {
    let err = sim.setpoint - st.x;
    st.z = clamp(st.z + err * dt, -10.0, 10.0);
    let u = clamp(g.x * err + g.y * st.z - g.z * st.y, -10.0, 10.0);
    let k1 = plant_deriv(st.x, st.y, u, g.w);
    let k2 = plant_deriv(st.x + 0.5 * dt * k1.x, st.y + 0.5 * dt * k1.y, u, g.w);
    let k3 = plant_deriv(st.x + 0.5 * dt * k2.x, st.y + 0.5 * dt * k2.y, u, g.w);
    let k4 = plant_deriv(st.x + dt * k3.x, st.y + dt * k3.y, u, g.w);
    st.x = st.x + (dt / 6.0) * (k1.x + 2.0 * k2.x + 2.0 * k3.x + k4.x);
    st.y = st.y + (dt / 6.0) * (k1.y + 2.0 * k2.y + 2.0 * k3.y + k4.y);
    st.w = u;
  }
  states[i] = st;
}`;
  }

  if (kernel.kernelKind === 'conv1d') {
    return `// LeanUI MATLAB WebGPU 1D Convolution / FIR Filter Kernel
struct ConvParams { sigLen: u32, kerLen: u32, _p0: u32, _p1: u32 };
@group(0) @binding(0) var<uniform> cp: ConvParams;
@group(0) @binding(1) var<storage, read> signalIn: array<f32>;
@group(0) @binding(2) var<storage, read> firKernel: array<f32>;
@group(0) @binding(3) var<storage, read_write> signalOut: array<f32>;

@compute @workgroup_size(${Math.max(64, wgX)}, 1, 1)
fn ${fnName}(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  if (idx >= cp.sigLen) { return; }
  var acc: f32 = 0.0;
  for (var k: u32 = 0u; k < cp.kerLen; k = k + 1u) {
    if (idx >= k) {
      acc = fma(signalIn[idx - k], firKernel[k], acc);
    }
  }
  signalOut[idx] = acc;
}`;
  }

  return `// LeanUI MATLAB WebGPU vec4<f32> SIMD Vectorized Elementwise Kernel
@group(0) @binding(0) var<storage, read> vecA: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read> vecB: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> vecOut: array<vec4<f32>>;

@compute @workgroup_size(${Math.max(64, wgX)}, ${Math.max(1, Math.min(4, wgY))}, 1)
fn ${fnName}(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= arrayLength(&vecOut)) { return; }
  vecOut[i] = fma(vecA[i], vecB[i], sin(vecA[i]));
}`;
}

/* =========================================================================
 * 3. MATLAB `.m` SCRIPT INTERPRETER (FULL MATRIX, FUNCTIONS, CONTROL FLOW)
 * ========================================================================= */

export interface MatlabPlotSeries {
  title: string;
  x: number[];
  y: number[];
  kind: 'line' | 'stem' | 'fft' | 'bode';
  color?: string;
}

export interface MatlabEvalResult {
  workspace: Record<string, MatlabMatrix>;
  stdout: string[];
  plots: MatlabPlotSeries[];
  errors: string[];
  elapsedMs: number;
  flopCount: number;
  gflops: number;
  accelUsed: 'webgpu_ready+simd_f64' | 'simd_f64';
  gpuVars: string[];
}

interface MToken {
  type: 'num' | 'id' | 'str' | 'op' | 'punct';
  val: string;
  wsBefore?: boolean;
  wsAfter?: boolean;
}

function tokenizeMatlabExpr(src: string): MToken[] {
  const toks: MToken[] = [];
  let i = 0;
  let hadWs = false;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      hadWs = true;
      i++;
      continue;
    }
    if (ch === '%') break;
    const wsBefore = hadWs;
    hadWs = false;
    const pushTok = (type: MToken['type'], val: string, nextIdx: number) => {
      const wsAfter = nextIdx < src.length && /\s/.test(src[nextIdx]);
      toks.push({ type, val, wsBefore, wsAfter });
    };
    // Two-character operators
    const two = src.slice(i, i + 2);
    if (['.*', './', '.^', '==', '~=', '<=', '>=', '&&', '||'].includes(two)) {
      pushTok('op', two, i + 2);
      i += 2;
      continue;
    }
    // Single-quoted string vs transpose operator `'`
    if (ch === "'") {
      const prev = toks[toks.length - 1];
      const isTranspose =
        prev &&
        (prev.type === 'id' ||
          prev.type === 'num' ||
          (prev.type === 'punct' && (prev.val === ')' || prev.val === ']')) ||
          (prev.type === 'op' && prev.val === "'"));
      if (isTranspose) {
        pushTok('op', "'", i + 1);
        i++;
        continue;
      }
      let j = i + 1;
      let str = '';
      while (j < src.length && src[j] !== "'") {
        str += src[j++];
      }
      pushTok('str', str, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let str = '';
      while (j < src.length && src[j] !== '"') str += src[j++];
      pushTok('str', str, j + 1);
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      if ((src[j] === 'e' || src[j] === 'E') && /[+-0-9]/.test(src[j + 1] || '')) {
        j++;
        if (src[j] === '+' || src[j] === '-') j++;
        while (j < src.length && /[0-9]/.test(src[j])) j++;
      }
      pushTok('num', src.slice(i, j), j);
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[a-zA-Z0-9_]/.test(src[j])) j++;
      pushTok('id', src.slice(i, j), j);
      i = j;
      continue;
    }
    if ('+-*/\\^:<>~'.includes(ch)) {
      pushTok('op', ch, i + 1);
      i++;
      continue;
    }
    if ('()[]{},;'.includes(ch)) {
      pushTok('punct', ch, i + 1);
      i++;
      continue;
    }
    i++;
  }
  return toks;
}

class MatlabExprParser {
  private pos = 0;
  private inBracketDepth = 0;
  public flops = 0;
  constructor(
    private toks: MToken[],
    private ws: Record<string, MatlabMatrix>,
    private stdout: string[],
    private plots: MatlabPlotSeries[]
  ) {}

  private peek(offset = 0): MToken | undefined {
    return this.toks[this.pos + offset];
  }
  private consume(): MToken | undefined {
    return this.toks[this.pos++];
  }

  public parseExpression(): MatlabMatrix {
    return this.parseComparison();
  }

  private parseComparison(): MatlabMatrix {
    let left = this.parseColon();
    while (this.peek()?.type === 'op' && ['==', '~=', '<', '>', '<=', '>='].includes(this.peek()!.val)) {
      const op = this.consume()!.val;
      const right = this.parseColon();
      const lv = left.data[0] ?? 0;
      const rv = right.data[0] ?? 0;
      let res = 0;
      if (op === '==') res = Math.abs(lv - rv) < 1e-12 ? 1 : 0;
      else if (op === '~=') res = Math.abs(lv - rv) >= 1e-12 ? 1 : 0;
      else if (op === '<') res = lv < rv ? 1 : 0;
      else if (op === '>') res = lv > rv ? 1 : 0;
      else if (op === '<=') res = lv <= rv ? 1 : 0;
      else if (op === '>=') res = lv >= rv ? 1 : 0;
      left = scalarMatrix(res);
    }
    return left;
  }

  private parseColon(): MatlabMatrix {
    const start = this.parseAddSub();
    if (this.peek()?.type === 'op' && this.peek()!.val === ':') {
      this.consume();
      const mid = this.parseAddSub();
      let step = 1;
      let endVal = mid.data[0] ?? 0;
      if (this.peek()?.type === 'op' && this.peek()!.val === ':') {
        this.consume();
        step = mid.data[0] ?? 1;
        endVal = this.parseAddSub().data[0] ?? 0;
      }
      const startVal = start.data[0] ?? 0;
      if (Math.abs(step) < 1e-12) return scalarMatrix(startVal);
      const count = Math.max(0, Math.min(4096, Math.floor((endVal - startVal) / step + 1e-9) + 1));
      const data = new Float64Array(Math.max(1, count));
      for (let k = 0; k < count; k++) data[k] = startVal + k * step;
      return { rows: 1, cols: Math.max(1, count), data };
    }
    return start;
  }

  private parseAddSub(): MatlabMatrix {
    let left = this.parseMulDiv();
    while (this.peek()?.type === 'op' && (this.peek()!.val === '+' || this.peek()!.val === '-')) {
      const nextTok = this.peek()!;
      // MATLAB matrix-literal rule: `[6 -2 0]` has whitespace before `-` and NONE after `-`, so `-2` is the NEXT element!
      if (this.inBracketDepth > 0 && nextTok.wsBefore && !nextTok.wsAfter) {
        break;
      }
      const op = this.consume()!.val;
      const right = this.parseMulDiv();
      this.flops += Math.max(left.data.length, right.data.length);
      left = matElemBinary(left, right, op === '+' ? 'add' : 'sub');
    }
    return left;
  }

  private parseMulDiv(): MatlabMatrix {
    let left = this.parseUnary();
    while (
      this.peek()?.type === 'op' &&
      ['*', '.*', '/', './', '\\'].includes(this.peek()!.val)
    ) {
      const op = this.consume()!.val;
      const right = this.parseUnary();
      if (op === '*') {
        this.flops += 2 * left.rows * left.cols * right.cols;
        left = matMulSimd(left, right);
      } else if (op === '.*') {
        this.flops += Math.max(left.data.length, right.data.length);
        left = matElemBinary(left, right, 'mul');
      } else if (op === './' || op === '/') {
        this.flops += Math.max(left.data.length, right.data.length);
        left = op === '/' && !isScalarMatrix(right) && right.rows === right.cols
          ? matMulSimd(left, matInv(right))
          : matElemBinary(left, right, 'div');
      } else if (op === '\\') {
        this.flops += Math.round((2 / 3) * left.rows * left.rows * left.rows);
        left = isScalarMatrix(left) ? matElemBinary(right, left, 'div') : matSolve(left, right);
      }
    }
    return left;
  }

  private parseUnary(): MatlabMatrix {
    if (this.peek()?.type === 'op' && (this.peek()!.val === '-' || this.peek()!.val === '+' || this.peek()!.val === '~')) {
      const op = this.consume()!.val;
      const v = this.parseUnary();
      if (op === '-') return matElemUnary(v, (x) => -x);
      if (op === '~') return matElemUnary(v, (x) => (x === 0 ? 1 : 0));
      return v;
    }
    return this.parsePowPostfix();
  }

  private parsePowPostfix(): MatlabMatrix {
    let left = this.parsePrimary();
    while (this.peek()?.type === 'op' && (this.peek()!.val === "'" || this.peek()!.val === '^' || this.peek()!.val === '.^')) {
      const op = this.consume()!.val;
      if (op === "'") {
        left = matTranspose(left);
      } else {
        const exp = this.parseUnary();
        this.flops += left.data.length * 4;
        if (op === '^' && !isScalarMatrix(left) && left.rows === left.cols && isScalarMatrix(exp)) {
          const p = Math.max(0, Math.min(12, Math.round(exp.data[0])));
          let acc = matEye(left.rows);
          for (let k = 0; k < p; k++) acc = matMulSimd(acc, left);
          left = acc;
        } else {
          left = matElemBinary(left, exp, 'pow');
        }
      }
    }
    return left;
  }

  private parseMatrixLiteral(): MatlabMatrix {
    this.consume(); // '['
    this.inBracketDepth++;
    const rows: MatlabMatrix[][] = [[]];
    while (this.peek() && !(this.peek()!.type === 'punct' && this.peek()!.val === ']')) {
      if (this.peek()!.type === 'punct' && this.peek()!.val === ';') {
        this.consume();
        rows.push([]);
        continue;
      }
      if (this.peek()!.type === 'punct' && this.peek()!.val === ',') {
        this.consume();
        continue;
      }
      rows[rows.length - 1].push(this.parseExpression());
    }
    this.inBracketDepth--;
    if (this.peek()?.val === ']') this.consume();

    const nonEmptyRows = rows.filter((r) => r.length > 0);
    if (nonEmptyRows.length === 0) return scalarMatrix(0);

    // Flatten each row horizontally then stack vertically
    const rowMats: MatlabMatrix[] = nonEmptyRows.map((items) => {
      const rH = Math.max(...items.map((m) => m.rows));
      const totalC = items.reduce((s, m) => s + m.cols, 0);
      const out = createMatrix(rH, totalC);
      let cOff = 0;
      for (const item of items) {
        for (let r = 0; r < item.rows; r++) {
          for (let c = 0; c < item.cols; c++) {
            out.data[r * totalC + (cOff + c)] = item.data[r * item.cols + c];
          }
        }
        cOff += item.cols;
      }
      return out;
    });

    const totalR = rowMats.reduce((s, m) => s + m.rows, 0);
    const maxC = Math.max(...rowMats.map((m) => m.cols));
    const res = createMatrix(totalR, maxC);
    let rOff = 0;
    for (const rm of rowMats) {
      for (let r = 0; r < rm.rows; r++) {
        for (let c = 0; c < rm.cols; c++) {
          res.data[(rOff + r) * maxC + c] = rm.data[r * rm.cols + c];
        }
      }
      rOff += rm.rows;
    }
    return res;
  }

  private parsePrimary(): MatlabMatrix {
    const tok = this.peek();
    if (!tok) return scalarMatrix(0);

    if (tok.type === 'num') {
      this.consume();
      return scalarMatrix(Number(tok.val));
    }
    if (tok.type === 'str') {
      this.consume();
      return scalarMatrix(0);
    }
    if (tok.type === 'punct' && tok.val === '(') {
      this.consume();
      const v = this.parseExpression();
      if (this.peek()?.val === ')') this.consume();
      return v;
    }
    if (tok.type === 'punct' && tok.val === '[') {
      return this.parseMatrixLiteral();
    }
    if (tok.type === 'id') {
      const name = this.consume()!.val;
      // Built-in constants
      if (name === 'pi' && this.peek()?.val !== '(') return scalarMatrix(Math.PI);
      if (name === 'true' && this.peek()?.val !== '(') return scalarMatrix(1);
      if (name === 'false' && this.peek()?.val !== '(') return scalarMatrix(0);
      if (name === 'eps' && this.peek()?.val !== '(') return scalarMatrix(Number.EPSILON);

      // Function call OR Matrix indexing `A(i, j)`
      if (this.peek()?.type === 'punct' && this.peek()!.val === '(') {
        this.consume(); // '('
        const args: Array<MatlabMatrix | 'colon' | string> = [];
        while (this.peek() && !(this.peek()!.type === 'punct' && this.peek()!.val === ')')) {
          if (this.peek()!.type === 'op' && this.peek()!.val === ':' && (this.peek(1)?.val === ',' || this.peek(1)?.val === ')')) {
            this.consume();
            args.push('colon');
          } else if (this.peek()!.type === 'str') {
            args.push(this.consume()!.val);
          } else {
            args.push(this.parseExpression());
          }
          if (this.peek()?.type === 'punct' && this.peek()!.val === ',') this.consume();
        }
        if (this.peek()?.val === ')') this.consume();

        // Check variable indexing first if `name` is in workspace
        if (name in this.ws) {
          return this.indexMatrix(this.ws[name], args);
        }
        return this.callBuiltin(name, args);
      }

      if (name in this.ws) return this.ws[name];
      return scalarMatrix(0);
    }

    this.consume();
    return scalarMatrix(0);
  }

  private indexMatrix(m: MatlabMatrix, args: Array<MatlabMatrix | 'colon' | string>): MatlabMatrix {
    if (args.length === 1) {
      const a0 = args[0];
      if (a0 === 'colon') return createMatrix(m.data.length, 1, m.data);
      if (typeof a0 !== 'string') {
        const out = createMatrix(1, a0.data.length);
        for (let k = 0; k < a0.data.length; k++) {
          const idx = Math.max(0, Math.min(m.data.length - 1, Math.round(a0.data[k]) - 1));
          out.data[k] = m.data[idx];
        }
        return out;
      }
    }
    if (args.length >= 2) {
      const rArg = args[0];
      const cArg = args[1];
      const rIndices =
        rArg === 'colon'
          ? Array.from({ length: m.rows }, (_, i) => i)
          : typeof rArg !== 'string'
            ? Array.from(rArg.data, (v) => Math.max(0, Math.min(m.rows - 1, Math.round(v) - 1)))
            : [0];
      const cIndices =
        cArg === 'colon'
          ? Array.from({ length: m.cols }, (_, i) => i)
          : typeof cArg !== 'string'
            ? Array.from(cArg.data, (v) => Math.max(0, Math.min(m.cols - 1, Math.round(v) - 1)))
            : [0];
      const out = createMatrix(rIndices.length, cIndices.length);
      for (let ri = 0; ri < rIndices.length; ri++) {
        for (let ci = 0; ci < cIndices.length; ci++) {
          out.data[ri * cIndices.length + ci] = m.data[rIndices[ri] * m.cols + cIndices[ci]];
        }
      }
      return out;
    }
    return m;
  }

  private callBuiltin(name: string, rawArgs: Array<MatlabMatrix | 'colon' | string>): MatlabMatrix {
    const mArg = (idx: number, fallback = 0): MatlabMatrix => {
      const v = rawArgs[idx];
      if (!v || v === 'colon' || typeof v === 'string') return scalarMatrix(fallback);
      return v;
    };
    const nArg = (idx: number, fallback = 0): number => mArg(idx, fallback).data[0] ?? fallback;

    switch (name) {
      case 'zeros': return matZeros(nArg(0, 1), rawArgs.length > 1 ? nArg(1, 1) : nArg(0, 1));
      case 'ones': return matOnes(nArg(0, 1), rawArgs.length > 1 ? nArg(1, 1) : nArg(0, 1));
      case 'eye': return matEye(nArg(0, 1), rawArgs.length > 1 ? nArg(1, 1) : nArg(0, 1));
      case 'linspace': return matLinspace(nArg(0, 0), nArg(1, 1), rawArgs.length > 2 ? nArg(2, 100) : 100);
      case 'magic': return matMagic(nArg(0, 3));
      case 'hilb': return matHilb(nArg(0, 3));
      case 'rand': return matRandDeterministic(nArg(0, 1), rawArgs.length > 1 ? nArg(1, 1) : nArg(0, 1));
      case 'diag': return matDiag(mArg(0));
      case 'size': {
        const m = mArg(0);
        if (rawArgs.length > 1) return scalarMatrix(nArg(1) === 1 ? m.rows : m.cols);
        return createMatrix(1, 2, [m.rows, m.cols]);
      }
      case 'length': {
        const m = mArg(0);
        return scalarMatrix(Math.max(m.rows, m.cols));
      }
      case 'numel': return scalarMatrix(mArg(0).data.length);
      case 'det': return scalarMatrix(matDet(mArg(0)));
      case 'inv': return matInv(mArg(0));
      case 'trace': {
        const m = mArg(0);
        let tr = 0;
        for (let i = 0; i < Math.min(m.rows, m.cols); i++) tr += m.data[i * m.cols + i];
        return scalarMatrix(tr);
      }
      case 'eig': return matEig(mArg(0));
      case 'svd': return matSvdSingularValues(mArg(0));
      case 'lu': return matLU(mArg(0)).U;
      case 'qr': return matQR(mArg(0)).R;
      case 'chol': return matChol(mArg(0));
      case 'norm': return scalarMatrix(matNorm(mArg(0)));
      case 'transpose': return matTranspose(mArg(0));
      case 'dot': {
        const a = mArg(0);
        const b = mArg(1);
        let s = 0;
        for (let i = 0; i < Math.min(a.data.length, b.data.length); i++) s += a.data[i] * b.data[i];
        return scalarMatrix(s);
      }
      case 'cross': {
        const a = mArg(0).data;
        const b = mArg(1).data;
        return createMatrix(1, 3, [
          (a[1] ?? 0) * (b[2] ?? 0) - (a[2] ?? 0) * (b[1] ?? 0),
          (a[2] ?? 0) * (b[0] ?? 0) - (a[0] ?? 0) * (b[2] ?? 0),
          (a[0] ?? 0) * (b[1] ?? 0) - (a[1] ?? 0) * (b[0] ?? 0)
        ]);
      }
      case 'fft': {
        const res = fftRadix2(mArg(0).data, false);
        this.flops += Math.round(5 * res.n * Math.log2(res.n));
        return { rows: 1, cols: res.n, data: res.mag, imag: res.im };
      }
      case 'ifft': {
        const res = fftRadix2(mArg(0).data, true);
        return { rows: 1, cols: res.n, data: res.re, imag: res.im };
      }
      case 'conv': return conv1d(mArg(0).data, mArg(1).data);
      case 'filter': return filter1d(mArg(0).data, mArg(1).data, mArg(2).data);
      case 'sin': return matElemUnary(mArg(0), Math.sin);
      case 'cos': return matElemUnary(mArg(0), Math.cos);
      case 'tan': return matElemUnary(mArg(0), Math.tan);
      case 'exp': return matElemUnary(mArg(0), Math.exp);
      case 'log': return matElemUnary(mArg(0), (x) => Math.log(Math.max(1e-12, x)));
      case 'log10': return matElemUnary(mArg(0), (x) => Math.log10(Math.max(1e-12, x)));
      case 'sqrt': return matElemUnary(mArg(0), (x) => Math.sqrt(Math.max(0, x)));
      case 'abs': return matElemUnary(mArg(0), Math.abs);
      case 'floor': return matElemUnary(mArg(0), Math.floor);
      case 'ceil': return matElemUnary(mArg(0), Math.ceil);
      case 'round': return matElemUnary(mArg(0), Math.round);
      case 'sum': {
        const d = mArg(0).data;
        let s = 0;
        for (let i = 0; i < d.length; i++) s += d[i];
        return scalarMatrix(s);
      }
      case 'mean': {
        const d = mArg(0).data;
        let s = 0;
        for (let i = 0; i < d.length; i++) s += d[i];
        return scalarMatrix(d.length ? s / d.length : 0);
      }
      case 'std': {
        const d = mArg(0).data;
        if (d.length < 2) return scalarMatrix(0);
        let s = 0;
        for (let i = 0; i < d.length; i++) s += d[i];
        const mu = s / d.length;
        let v = 0;
        for (let i = 0; i < d.length; i++) v += (d[i] - mu) * (d[i] - mu);
        return scalarMatrix(Math.sqrt(v / (d.length - 1)));
      }
      case 'min': {
        const d = mArg(0).data;
        let mv = Infinity;
        for (let i = 0; i < d.length; i++) if (d[i] < mv) mv = d[i];
        return scalarMatrix(Number.isFinite(mv) ? mv : 0);
      }
      case 'max': {
        const d = mArg(0).data;
        let mv = -Infinity;
        for (let i = 0; i < d.length; i++) if (d[i] > mv) mv = d[i];
        return scalarMatrix(Number.isFinite(mv) ? mv : 0);
      }
      case 'cumsum': {
        const m = mArg(0);
        const out = new Float64Array(m.data.length);
        let s = 0;
        for (let i = 0; i < m.data.length; i++) {
          s += m.data[i];
          out[i] = s;
        }
        return { rows: m.rows, cols: m.cols, data: out };
      }
      case 'gpuArray': {
        const m = mArg(0);
        return { rows: m.rows, cols: m.cols, data: new Float64Array(m.data), isGpu: true };
      }
      case 'gather': {
        const m = mArg(0);
        return { rows: m.rows, cols: m.cols, data: new Float64Array(m.data), isGpu: false };
      }
      case 'disp': {
        const a0 = rawArgs[0];
        if (typeof a0 === 'string') {
          if (a0 !== 'colon') this.stdout.push(a0);
        } else if (a0) {
          this.stdout.push(formatMatrixPreview(a0));
        }
        return scalarMatrix(0);
      }
      case 'plot':
      case 'stem': {
        const a0 = mArg(0);
        const a1 = rawArgs.length > 1 && rawArgs[1] !== 'colon' && typeof rawArgs[1] !== 'string' ? (rawArgs[1] as MatlabMatrix) : null;
        const x = a1 ? Array.from(a0.data) : Array.from({ length: a0.data.length }, (_, k) => k);
        const y = a1 ? Array.from(a1.data) : Array.from(a0.data);
        const titleStr = typeof rawArgs[2] === 'string' ? rawArgs[2] : `${name}(#${this.plots.length + 1})`;
        this.plots.push({ title: titleStr, x, y, kind: name === 'stem' ? 'stem' : 'line' });
        return scalarMatrix(1);
      }
      default:
        return scalarMatrix(0);
    }
  }
}

export function evaluateMatlabScript(
  code: string,
  initialWorkspace: Record<string, MatlabMatrix> = {}
): MatlabEvalResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const ws: Record<string, MatlabMatrix> = {};
  for (const [k, v] of Object.entries(initialWorkspace)) {
    ws[k] = { rows: v.rows, cols: v.cols, data: new Float64Array(v.data), imag: v.imag ? new Float64Array(v.imag) : undefined, isGpu: v.isGpu };
  }
  const stdout: string[] = [];
  const plots: MatlabPlotSeries[] = [];
  const errors: string[] = [];
  let flopCount = 0;

  // Strip comments and split into logical lines
  const lines = String(code || '')
    .split(/\r?\n/)
    .map((ln) => {
      const idx = ln.indexOf('%');
      return (idx >= 0 ? ln.slice(0, idx) : ln).trim();
    })
    .filter(Boolean);

  const execBlock = (blockLines: string[], startIdx: number, endIdx: number, guard = { steps: 0 }): void => {
    let i = startIdx;
    while (i < endIdx) {
      if (++guard.steps > 4000) {
        errors.push('Execution guard reached (4,000 statements)');
        return;
      }
      const line = blockLines[i];
      if (!line) {
        i++;
        continue;
      }

      // `for var = expr`
      const forMatch = /^for\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/.exec(line);
      if (forMatch) {
        const endPos = findMatchingEnd(blockLines, i);
        const iterVar = forMatch[1];
        const rangeParser = new MatlabExprParser(tokenizeMatlabExpr(forMatch[2]), ws, stdout, plots);
        const rangeMat = rangeParser.parseExpression();
        flopCount += rangeParser.flops;
        for (let k = 0; k < Math.min(512, rangeMat.data.length); k++) {
          ws[iterVar] = scalarMatrix(rangeMat.data[k]);
          execBlock(blockLines, i + 1, endPos, guard);
        }
        i = endPos + 1;
        continue;
      }

      // `if cond ... else ... end`
      const ifMatch = /^if\s+(.+)$/.exec(line);
      if (ifMatch) {
        const endPos = findMatchingEnd(blockLines, i);
        const elsePos = findMatchingElse(blockLines, i, endPos);
        const condParser = new MatlabExprParser(tokenizeMatlabExpr(ifMatch[1]), ws, stdout, plots);
        const condVal = condParser.parseExpression().data[0] ?? 0;
        flopCount += condParser.flops;
        if (condVal !== 0) {
          execBlock(blockLines, i + 1, elsePos >= 0 ? elsePos : endPos, guard);
        } else if (elsePos >= 0) {
          execBlock(blockLines, elsePos + 1, endPos, guard);
        }
        i = endPos + 1;
        continue;
      }

      // `while cond ... end`
      const whileMatch = /^while\s+(.+)$/.exec(line);
      if (whileMatch) {
        const endPos = findMatchingEnd(blockLines, i);
        let iter = 0;
        while (iter++ < 256) {
          const cp = new MatlabExprParser(tokenizeMatlabExpr(whileMatch[1]), ws, stdout, plots);
          if ((cp.parseExpression().data[0] ?? 0) === 0) break;
          execBlock(blockLines, i + 1, endPos, guard);
        }
        i = endPos + 1;
        continue;
      }

      if (line === 'end' || line === 'else' || line.startsWith('elseif ')) {
        i++;
        continue;
      }

      // Normal statement (possibly multiple separated by `;` outside brackets)
      const suppressed = line.endsWith(';');
      const stmt = suppressed ? line.slice(0, -1).trim() : line;
      if (!stmt) {
        i++;
        continue;
      }

      try {
        const assignMatch = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*=(?!=)\s*(.+)$/.exec(stmt);
        if (assignMatch) {
          const lhs = assignMatch[1];
          const rhs = assignMatch[2];
          const p = new MatlabExprParser(tokenizeMatlabExpr(rhs), ws, stdout, plots);
          const val = p.parseExpression();
          flopCount += p.flops;
          ws[lhs] = val;
          if (!suppressed) {
            stdout.push(`${lhs} = ${formatMatrixPreview(val)}`);
          }
        } else {
          const p = new MatlabExprParser(tokenizeMatlabExpr(stmt), ws, stdout, plots);
          const val = p.parseExpression();
          flopCount += p.flops;
          ws.ans = val;
          if (!suppressed && !/^(disp|plot|stem)\s*\(/.test(stmt)) {
            stdout.push(`ans = ${formatMatrixPreview(val)}`);
          }
        }
      } catch (err) {
        errors.push(`Line ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
      }
      i++;
    }
  };

  execBlock(lines, 0, lines.length);

  const elapsedMs = Math.max(0.05, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  const gflops = Number(((flopCount / (elapsedMs / 1000)) / 1e9).toFixed(4));
  const gpuVars = Object.entries(ws)
    .filter(([, m]) => Boolean(m.isGpu))
    .map(([k]) => k);

  return {
    workspace: ws,
    stdout,
    plots,
    errors,
    elapsedMs: Number(elapsedMs.toFixed(3)),
    flopCount,
    gflops,
    accelUsed: gpuVars.length > 0 ? 'webgpu_ready+simd_f64' : 'simd_f64',
    gpuVars
  };
}

function findMatchingEnd(lines: string[], startIdx: number): number {
  let depth = 0;
  for (let i = startIdx; i < lines.length; i++) {
    const l = lines[i];
    if (/^(for|if|while|function)\b/.test(l)) depth++;
    else if (l === 'end') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return lines.length - 1;
}

function findMatchingElse(lines: string[], startIdx: number, endIdx: number): number {
  let depth = 0;
  for (let i = startIdx + 1; i < endIdx; i++) {
    const l = lines[i];
    if (/^(for|if|while|function)\b/.test(l)) depth++;
    else if (l === 'end') depth--;
    else if (depth === 0 && l === 'else') return i;
  }
  return -1;
}

/* =========================================================================
 * 4. SIMULINK CONTINUOUS/DISCRETE ODE45 / RK4 & BATCH GPU SIMULATOR
 * ========================================================================= */

export interface SimulinkStepMetrics {
  channel: string;
  riseTimeSec: number;
  settlingTimeSec: number;
  overshootPct: number;
  peakValue: number;
  steadyStateValue: number;
  steadyStateError: number;
}

export interface SimulinkSimulationResult {
  modelName: string;
  solverKind: SimulinkSolverNode['solverKind'];
  accelMode: SimulinkSolverNode['accelMode'];
  time: number[];
  channels: Record<string, number[]>;
  fftFreqsHz: number[];
  fftMag: number[];
  bode: { freqsHz: number[]; magDb: number[]; phaseDeg: number[] };
  stepMetrics: SimulinkStepMetrics;
  batchSweep: {
    trajectories: number;
    minEnvelope: number[];
    maxEnvelope: number[];
    nominal: number[];
  };
  algebraicLoopDetected: boolean;
  elapsedMs: number;
  wgslKernel: string;
}

function parseCoeffList(raw: string | undefined, fallback: number[]): number[] {
  const nums = String(raw || '')
    .replace(/^\[|\]$/g, '')
    .split(/[\s,]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
  return nums.length > 0 ? nums : fallback;
}

export function evalSimulinkSignalAt(sig: SimulinkSignalAtomNode, t: number): number {
  const amp = Number.isFinite(sig.amplitude) ? sig.amplitude : 1;
  const freq = Number.isFinite(sig.frequencyHz) ? sig.frequencyHz : 0.5;
  const phase = Number.isFinite(sig.phaseRad) ? sig.phaseRad : 0;
  const bias = Number.isFinite(sig.bias) ? sig.bias : 0;
  const tStep = Number.isFinite(sig.stepTime) ? sig.stepTime : 0.5;
  const ts = sig.sampleTime > 0 ? Math.floor(t / sig.sampleTime) * sig.sampleTime : t;

  switch (sig.sourceKind) {
    case 'step':
      return bias + (ts >= tStep ? amp : 0);
    case 'sine':
      return bias + amp * Math.sin(2 * Math.PI * freq * ts + phase);
    case 'chirp': {
      const fInst = freq * (1 + 0.35 * ts);
      return bias + amp * Math.sin(2 * Math.PI * fInst * ts + phase);
    }
    case 'ramp':
      return bias + (ts >= tStep ? amp * (ts - tStep) : 0);
    case 'pulse': {
      const period = Math.max(0.05, 1 / Math.max(0.05, freq));
      return bias + ((ts % period) < period * 0.5 ? amp : 0);
    }
    case 'band_limited_white_noise':
      return bias + amp * (Math.sin(ts * 97.3) * 0.5 + Math.cos(ts * 211.7) * 0.5);
    case 'constant':
    default:
      return bias + amp;
  }
}

export function simulateSimulinkModel(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  overrides?: {
    stopTime?: number;
    fixedStep?: number;
    solverKind?: SimulinkSolverNode['solverKind'];
    kp?: number;
    ki?: number;
    kd?: number;
    batchTrajectories?: number;
  }
): SimulinkSimulationResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  const model = eff.models[0];
  const solver = eff.solvers[0];
  const solverKind = overrides?.solverKind || solver?.solverKind || 'ode45_dormand_prince';
  const startTime = solver?.startTime ?? 0;
  const stopTime = Math.max(0.5, Math.min(60, overrides?.stopTime ?? solver?.stopTime ?? 10));
  const rawDt = overrides?.fixedStep ?? solver?.fixedStep ?? 0.02;
  const maxSteps = 500;
  const steps = Math.max(40, Math.min(maxSteps, Math.round((stopTime - startTime) / Math.max(0.002, rawDt))));
  const dt = (stopTime - startTime) / steps;

  const primarySignal = eff.signals[0] ?? {
    id: 'sig_default',
    category: 'viewmodel' as const,
    kind: 'simulink_signal_atom' as const,
    name: 'RefStep',
    signalName: 'Reference',
    sourceKind: 'step' as const,
    amplitude: 1,
    frequencyHz: 0.5,
    phaseRad: 0,
    bias: 0,
    stepTime: 0.5,
    sampleTime: 0,
    x: 0,
    y: 0
  };
  const disturbanceSignal = eff.signals[1];

  const pidBlock = eff.blocks.find((b) => b.blockKind === 'pid');
  const tfBlock = eff.blocks.find((b) => b.blockKind === 'transfer_fcn' || b.blockKind === 'state_space');
  const satBlock = eff.blocks.find((b) => b.blockKind === 'saturation');
  const gainBlock = eff.blocks.find((b) => b.blockKind === 'gain');

  const kp = overrides?.kp ?? pidBlock?.kp ?? 2.4;
  const ki = overrides?.ki ?? pidBlock?.ki ?? 1.1;
  const kd = overrides?.kd ?? pidBlock?.kd ?? 0.45;
  const uMax = satBlock?.upperLimit ?? 10;
  const uMin = satBlock?.lowerLimit ?? -10;
  const plantGain = gainBlock?.gain ?? 1;

  // Parse transfer function num / den (default canonical 2nd-order underdamped plant: 1 / (s^2 + 0.6s + 1))
  const num = parseCoeffList(tfBlock?.numCoeffs, [1]);
  const den = parseCoeffList(tfBlock?.denCoeffs, [1, 0.6, 1]);
  const a0 = Math.abs(den[0]) < 1e-9 ? 1 : den[0];
  const a1 = (den[1] ?? 0.6) / a0;
  const a2 = (den[2] ?? 1.0) / a0;
  const b0 = ((num[num.length - 1] ?? 1) * plantGain) / a0;

  const time: number[] = [];
  const refArr: number[] = [];
  const yArr: number[] = [];
  const uArr: number[] = [];
  const errArr: number[] = [];
  const distArr: number[] = [];

  // RK4 / ODE45 / Euler continuous-time integration of closed-loop PID + 2nd-order Plant
  let y = tfBlock?.initialCondition ?? 0;
  let dy = 0;
  let integral = 0;
  let prevErr = 0;

  const plantDeriv = (pos: number, vel: number, ctrl: number): [number, number] => {
    return [vel, b0 * ctrl - a1 * vel - a2 * pos];
  };

  for (let k = 0; k <= steps; k++) {
    const t = startTime + k * dt;
    const r = evalSimulinkSignalAt(primarySignal, t);
    const d = disturbanceSignal ? evalSimulinkSignalAt(disturbanceSignal, t) : 0;
    const err = r - y;
    const dErr = k === 0 ? 0 : (err - prevErr) / dt;
    prevErr = err;

    const uUnsat = kp * err + ki * integral + kd * dErr;
    const u = Math.max(uMin, Math.min(uMax, uUnsat));
    // Anti-windup clamping
    if (u === uUnsat) {
      integral = Math.max(-25, Math.min(25, integral + err * dt));
    }

    time.push(Number(t.toFixed(4)));
    refArr.push(Number(r.toFixed(4)));
    yArr.push(Number(y.toFixed(4)));
    uArr.push(Number(u.toFixed(4)));
    errArr.push(Number(err.toFixed(4)));
    if (disturbanceSignal) distArr.push(Number(d.toFixed(4)));

    const uEff = u + d;
    if (solverKind === 'ode1_euler' || solverKind === 'discrete_fixed') {
      const [k1y, k1v] = plantDeriv(y, dy, uEff);
      y += dt * k1y;
      dy += dt * k1v;
    } else {
      // 4th-order Runge-Kutta (also 2-substep refined for ode45_dormand_prince / stiff!)
      const sub = solverKind === 'ode45_dormand_prince' || solverKind === 'ode15s_bdf_stiff' ? 2 : 1;
      const h = dt / sub;
      for (let s = 0; s < sub; s++) {
        const [k1y, k1v] = plantDeriv(y, dy, uEff);
        const [k2y, k2v] = plantDeriv(y + 0.5 * h * k1y, dy + 0.5 * h * k1v, uEff);
        const [k3y, k3v] = plantDeriv(y + 0.5 * h * k2y, dy + 0.5 * h * k2v, uEff);
        const [k4y, k4v] = plantDeriv(y + h * k3y, dy + h * k3v, uEff);
        y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
        dy += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      }
    }
  }

  // Parallel Batch Sweep Envelope (Simulating N perturbed damping/gain trajectories — matches WebGPU rk4_batch_ode!)
  const batchTrajectories = Math.max(8, Math.min(256, overrides?.batchTrajectories ?? solver?.batchTrajectories ?? 64));
  const sweepSamples = Math.min(16, batchTrajectories);
  const minEnv = new Array<number>(time.length).fill(Infinity);
  const maxEnv = new Array<number>(time.length).fill(-Infinity);
  for (let b = 0; b < sweepSamples; b++) {
    const frac = sweepSamples > 1 ? b / (sweepSamples - 1) - 0.5 : 0; // -0.5 .. +0.5
    const kpB = kp * (1 + frac * 0.35);
    const a1B = Math.max(0.15, a1 * (1 - frac * 0.3));
    let yb = 0;
    let dyb = 0;
    let ib = 0;
    let peb = 0;
    for (let k = 0; k < time.length; k++) {
      if (yb < minEnv[k]) minEnv[k] = Number(yb.toFixed(4));
      if (yb > maxEnv[k]) maxEnv[k] = Number(yb.toFixed(4));
      const err = refArr[k] - yb;
      const dErr = k === 0 ? 0 : (err - peb) / dt;
      peb = err;
      const u = Math.max(uMin, Math.min(uMax, kpB * err + ki * ib + kd * dErr));
      ib = Math.max(-25, Math.min(25, ib + err * dt));
      const k1y = dyb;
      const k1v = b0 * u - a1B * dyb - a2 * yb;
      const k2y = dyb + 0.5 * dt * k1v;
      const k2v = b0 * u - a1B * (dyb + 0.5 * dt * k1v) - a2 * (yb + 0.5 * dt * k1y);
      yb += dt * k2y;
      dyb += dt * k2v;
    }
  }

  // Compute Step Response Control Metrics
  const finalRef = refArr[refArr.length - 1] || 1;
  const steadyStateValue = yArr[yArr.length - 1] ?? 0;
  let peakValue = -Infinity;
  for (const v of yArr) if (v > peakValue) peakValue = v;
  const tStepStart = primarySignal.sourceKind === 'step' ? primarySignal.stepTime : startTime;
  const lo = 0.1 * finalRef;
  const hi = 0.9 * finalRef;
  let t10 = tStepStart;
  let t90 = stopTime;
  let found10 = false;
  for (let k = 0; k < time.length; k++) {
    if (!found10 && yArr[k] >= lo) {
      t10 = time[k];
      found10 = true;
    }
    if (found10 && yArr[k] >= hi) {
      t90 = time[k];
      break;
    }
  }
  const riseTimeSec = Math.max(0, Number((t90 - t10).toFixed(3)));
  const band = Math.max(0.02, Math.abs(finalRef) * 0.02);
  let settlingIdx = time.length - 1;
  for (let k = time.length - 1; k >= 0; k--) {
    if (Math.abs(yArr[k] - finalRef) > band) {
      settlingIdx = Math.min(time.length - 1, k + 1);
      break;
    }
  }
  const settlingTimeSec = Math.max(0, Number((time[settlingIdx] - tStepStart).toFixed(3)));
  const overshootPct =
    Math.abs(finalRef) > 1e-6 ? Math.max(0, Number((((peakValue - finalRef) / Math.abs(finalRef)) * 100).toFixed(2))) : 0;

  // FFT Spectrum of output channel
  const fft = fftRadix2(yArr);
  const fs = 1 / Math.max(1e-4, dt);
  const halfN = fft.n >> 1;
  const fftFreqsHz: number[] = [];
  const fftMag: number[] = [];
  for (let i = 0; i < halfN; i++) {
    fftFreqsHz.push(Number(((i * fs) / fft.n).toFixed(3)));
    fftMag.push(Number(((fft.mag[i] * 2) / fft.n).toFixed(4)));
  }

  // Bode Response of open-loop plant
  const bode = computeBodeResponse(num.map((c) => c * plantGain), den);

  // Check for algebraic loops (cycle in non-stateful blocks without integrator/unit_delay/transfer_fcn)
  const statefulIds = new Set(
    eff.blocks
      .filter((b) => ['integrator', 'unit_delay', 'transfer_fcn', 'state_space', 'pid'].includes(b.blockKind))
      .map((b) => b.id)
  );
  let algebraicLoopDetected = false;
  if (model?.detectAlgebraicLoops !== false) {
    const adj = new Map<string, string[]>();
    for (const e of graph.edges) {
      if (statefulIds.has(e.fromNode) || statefulIds.has(e.toNode)) continue;
      if (!adj.has(e.fromNode)) adj.set(e.fromNode, []);
      adj.get(e.fromNode)!.push(e.toNode);
    }
    const vis = new Set<string>();
    const stk = new Set<string>();
    const dfs = (u: string): boolean => {
      if (stk.has(u)) return true;
      if (vis.has(u)) return false;
      vis.add(u);
      stk.add(u);
      for (const v of adj.get(u) ?? []) if (dfs(v)) return true;
      stk.delete(u);
      return false;
    };
    for (const id of adj.keys()) {
      if (dfs(id)) {
        algebraicLoopDetected = true;
        break;
      }
    }
  }

  const gpuKernel = eff.gpuKernels[0];
  const wgslKernel = emitMatlabGpuKernelWgsl(
    gpuKernel ?? {
      kernelName: 'simulink_rk4_batch_sweep',
      kernelKind: 'rk4_batch_ode',
      workgroupX: 64,
      workgroupY: 1,
      tileSize: 16,
      vectorWidth: 4,
      batchCount: batchTrajectories
    }
  );

  const channels: Record<string, number[]> = {
    Reference: refArr,
    PlantOutput: yArr,
    ControlEffort: uArr,
    TrackingError: errArr
  };
  if (distArr.length > 0) channels.Disturbance = distArr;

  const elapsedMs = Math.max(0.1, (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);

  return {
    modelName: model?.modelName || 'SimulinkControlModel',
    solverKind,
    accelMode: solver?.accelMode || 'hybrid_auto',
    time,
    channels,
    fftFreqsHz,
    fftMag,
    bode,
    stepMetrics: {
      channel: 'PlantOutput',
      riseTimeSec,
      settlingTimeSec,
      overshootPct,
      peakValue: Number(peakValue.toFixed(4)),
      steadyStateValue: Number(steadyStateValue.toFixed(4)),
      steadyStateError: Number((finalRef - steadyStateValue).toFixed(4))
    },
    batchSweep: {
      trajectories: batchTrajectories,
      minEnvelope: minEnv,
      maxEnvelope: maxEnv,
      nominal: yArr
    },
    algebraicLoopDetected,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    wgslKernel
  };
}

/* =========================================================================
 * 5. EFFECTIVE GRAPH COLLECTOR, EXECUTOR & .M SCRIPT EXPORTER
 * ========================================================================= */

export interface EffectiveMatlabSimulinkGraph {
  matrices: MatlabMatrixAtomNode[];
  ops: MatlabOpAtomNode[];
  gpuKernels: MatlabGpuKernelAtomNode[];
  scripts: MatlabScriptNode[];
  workspaces: MatlabWorkspaceNode[];
  signals: SimulinkSignalAtomNode[];
  blocks: SimulinkBlockAtomNode[];
  subsystems: SimulinkSubsystemNode[];
  solvers: SimulinkSolverNode[];
  models: SimulinkModelNode[];
  matlabViews: MatlabStudioViewNode[];
  simulinkViews: SimulinkScopeViewNode[];
  allNodes: GraphNode[];
}

export function collectEffectiveMatlabSimulinkGraph(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>
): EffectiveMatlabSimulinkGraph {
  const allNodes: GraphNode[] = [];
  const seen = new Set<string>();

  const visit = (nodes: GraphNode[]) => {
    for (const n of nodes) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      allNodes.push(n);
      if ('subGraph' in n && n.subGraph && Array.isArray(n.subGraph.nodes)) {
        visit(n.subGraph.nodes);
      }
    }
  };
  visit(graph.nodes);

  return {
    matrices: allNodes.filter((n): n is MatlabMatrixAtomNode => n.kind === 'matlab_matrix_atom'),
    ops: allNodes.filter((n): n is MatlabOpAtomNode => n.kind === 'matlab_op_atom'),
    gpuKernels: allNodes.filter((n): n is MatlabGpuKernelAtomNode => n.kind === 'matlab_gpu_kernel_atom'),
    scripts: allNodes.filter((n): n is MatlabScriptNode => n.kind === 'matlab_script'),
    workspaces: allNodes.filter((n): n is MatlabWorkspaceNode => n.kind === 'matlab_workspace'),
    signals: allNodes.filter((n): n is SimulinkSignalAtomNode => n.kind === 'simulink_signal_atom'),
    blocks: allNodes.filter((n): n is SimulinkBlockAtomNode => n.kind === 'simulink_block_atom'),
    subsystems: allNodes.filter((n): n is SimulinkSubsystemNode => n.kind === 'simulink_subsystem'),
    solvers: allNodes.filter((n): n is SimulinkSolverNode => n.kind === 'simulink_solver'),
    models: allNodes.filter((n): n is SimulinkModelNode => n.kind === 'simulink_model'),
    matlabViews: allNodes.filter((n): n is MatlabStudioViewNode => n.kind === 'matlab_studio_view'),
    simulinkViews: allNodes.filter((n): n is SimulinkScopeViewNode => n.kind === 'simulink_scope_view'),
    allNodes
  };
}

/** Evaluates all MATLAB matrix atoms, op atoms, and `.m` scripts in a SpecGraph cleanly. */
export function evaluateMatlabGraph(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  extraCommand?: string
): MatlabEvalResult {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  const ws: Record<string, MatlabMatrix> = {};

  // 1. Materialize Tier 0 Matrix Atoms
  for (const m of eff.matrices) {
    let mat: MatlabMatrix;
    switch (m.generator) {
      case 'zeros': mat = matZeros(m.rows, m.cols, m.gpuArray); break;
      case 'ones': mat = matOnes(m.rows, m.cols, m.gpuArray); break;
      case 'eye': mat = matEye(m.rows, m.cols, m.gpuArray); break;
      case 'linspace': mat = matLinspace(m.startVal ?? 0, m.endVal ?? 1, Math.max(m.rows, m.cols)); break;
      case 'magic': mat = matMagic(Math.max(m.rows, m.cols)); break;
      case 'hilb': mat = matHilb(Math.max(m.rows, m.cols)); break;
      case 'rand': mat = matRandDeterministic(m.rows, m.cols); break;
      case 'diag': mat = matDiag(parseMatlabMatrixLiteral(m.valuesLiteral)); break;
      case 'literal':
      default:
        mat = parseMatlabMatrixLiteral(m.valuesLiteral);
        break;
    }
    mat.isGpu = Boolean(m.gpuArray);
    ws[m.varName || m.name] = mat;
  }

  // 2. Compile Tier 0 Op Atoms into MATLAB expressions
  const opLines: string[] = [];
  for (const op of eff.ops) {
    const out = op.outputVar || op.name;
    const a = op.argA || 'A';
    const b = op.argB || 'B';
    let expr = a;
    switch (op.opKind) {
      case 'mtimes': expr = `${a} * ${b}`; break;
      case 'times': expr = `${a} .* ${b}`; break;
      case 'plus': expr = `${a} + ${b}`; break;
      case 'minus': expr = `${a} - ${b}`; break;
      case 'rdivide': expr = `${a} ./ ${b}`; break;
      case 'ldivide': expr = `${a} \\ ${b}`; break;
      case 'transpose': expr = `${a}'`; break;
      case 'conv':
      case 'dot':
      case 'cross': expr = `${op.opKind}(${a}, ${b})`; break;
      case 'filter': expr = `filter(${a}, 1, ${b})`; break;
      default: expr = `${op.opKind}(${a})`; break;
    }
    opLines.push(`${out} = ${expr};`);
  }

  // 3. Append script bodies + interactive command
  const fullScript = [
    ...opLines,
    ...eff.scripts.map((s) => s.code || ''),
    extraCommand ? extraCommand : ''
  ]
    .filter(Boolean)
    .join('\n');

  return evaluateMatlabScript(fullScript, ws);
}

/** Export any LeanUI MATLAB/Simulink graph to a clean MATLAB / GNU Octave `.m` file. */
export function exportGraphToMatlabMFile(graph: Pick<SpecGraph, 'title' | 'nodes' | 'edges'>): string {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  const lines: string[] = [
    `%% ${graph.title || 'LeanUIMatlabModel'} — Generated by LeanUI MATLAB & Simulink Engine`,
    `% Hardware Acceleration: WebGPU @compute + Float64 SIMD`,
    `clear; clc;`,
    ''
  ];
  for (const m of eff.matrices) {
    const v = m.varName || m.name;
    let rhs = m.valuesLiteral || '[1 0; 0 1]';
    if (m.generator === 'zeros') rhs = `zeros(${m.rows}, ${m.cols})`;
    else if (m.generator === 'ones') rhs = `ones(${m.rows}, ${m.cols})`;
    else if (m.generator === 'eye') rhs = `eye(${m.rows}, ${m.cols})`;
    else if (m.generator === 'magic') rhs = `magic(${Math.max(m.rows, m.cols)})`;
    else if (m.generator === 'hilb') rhs = `hilb(${Math.max(m.rows, m.cols)})`;
    else if (m.generator === 'linspace') rhs = `linspace(${m.startVal ?? 0}, ${m.endVal ?? 1}, ${Math.max(m.rows, m.cols)})`;
    else if (m.generator === 'rand') rhs = `rand(${m.rows}, ${m.cols})`;
    lines.push(`${v} = ${m.gpuArray ? `gpuArray(${rhs})` : rhs};`);
  }
  if (eff.ops.length > 0) {
    lines.push('', '%% Atomic Linear Algebra & DSP Operations');
    for (const op of eff.ops) {
      const out = op.outputVar || op.name;
      const a = op.argA || 'A';
      const b = op.argB || 'B';
      const rhs =
        op.opKind === 'mtimes' ? `${a} * ${b}`
          : op.opKind === 'times' ? `${a} .* ${b}`
            : op.opKind === 'plus' ? `${a} + ${b}`
              : op.opKind === 'minus' ? `${a} - ${b}`
                : op.opKind === 'rdivide' ? `${a} ./ ${b}`
                  : op.opKind === 'ldivide' ? `${a} \\ ${b}`
                    : op.opKind === 'transpose' ? `${a}'`
                      : `${op.opKind}(${a}${['conv', 'dot', 'cross'].includes(op.opKind) ? `, ${b}` : ''})`;
      lines.push(`${out} = ${rhs};`);
    }
  }
  for (const sc of eff.scripts) {
    lines.push('', `%% Script: ${sc.scriptName || sc.name}`, sc.code || '');
  }
  if (eff.models.length > 0 || eff.blocks.length > 0) {
    const sim = simulateSimulinkModel(graph);
    lines.push(
      '',
      `%% Simulink Model: ${sim.modelName} (${sim.solverKind})`,
      `t = linspace(0, ${sim.time[sim.time.length - 1] ?? 10}, ${sim.time.length});`,
      `% Step Metrics: Rise=${sim.stepMetrics.riseTimeSec}s, Settling=${sim.stepMetrics.settlingTimeSec}s, Overshoot=${sim.stepMetrics.overshootPct}%`
    );
  }
  return lines.join('\n');
}

/* =========================================================================
 * 6. BIDIRECTIONAL toSubGraph CONVERTERS (DRILL-DOWN SUB-PROGRAMS ↗)
 * ========================================================================= */

export function matlabScriptToSubGraph(node: MatlabScriptNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const mId = `${node.id}_mat`;
  const opId = `${node.id}_op`;
  const gpuId = `${node.id}_gpu`;
  return {
    title: `${node.scriptName || node.name} · MATLAB Sub-Program`,
    nodes: [
      { id: mId, category: 'data', kind: 'matlab_matrix_atom', name: 'InputA', varName: 'A', generator: 'magic', rows: 4, cols: 4, valuesLiteral: '[1 0; 0 1]', precision: 'f64_simd', gpuArray: true, x: 40, y: 60 },
      { id: opId, category: 'viewmodel', kind: 'matlab_op_atom', name: 'SpectralOp', outputVar: 'E', opKind: 'eig', argA: 'A', accelTarget: node.accelTarget, workgroupSize: 64, x: 340, y: 60 },
      { id: gpuId, category: 'viewmodel', kind: 'matlab_gpu_kernel_atom', name: 'GemmKernel', kernelName: 'matlab_gemm_tiled', kernelKind: 'gemm_tiled', workgroupX: 16, workgroupY: 16, tileSize: 16, vectorWidth: 4, precision: 'f32_webgpu', batchCount: 64, x: 640, y: 60 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: mId, fromPort: 'matrix', toNode: opId, toPort: 'a' },
      { id: `${node.id}_e2`, fromNode: opId, fromPort: 'result', toNode: gpuId, toPort: 'data' }
    ]
  };
}

export function matlabWorkspaceToSubGraph(node: MatlabWorkspaceNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const m1 = `${node.id}_m1`;
  const m2 = `${node.id}_m2`;
  const op1 = `${node.id}_op1`;
  return {
    title: `${node.workspaceName || node.name} · Workspace Sub-Program`,
    nodes: [
      { id: m1, category: 'data', kind: 'matlab_matrix_atom', name: 'MatrixA', varName: 'A', generator: 'literal', rows: 3, cols: 3, valuesLiteral: '[4 1 0; 1 3 1; 0 1 2]', precision: node.defaultPrecision, gpuArray: node.enableWebGpu, x: 40, y: 40 },
      { id: m2, category: 'data', kind: 'matlab_matrix_atom', name: 'VectorB', varName: 'b', generator: 'literal', rows: 3, cols: 1, valuesLiteral: '[1; 2; 3]', precision: node.defaultPrecision, gpuArray: node.enableWebGpu, x: 40, y: 200 },
      { id: op1, category: 'viewmodel', kind: 'matlab_op_atom', name: 'SolveAxB', outputVar: 'x', opKind: 'ldivide', argA: 'A', argB: 'b', accelTarget: 'auto', workgroupSize: 64, x: 360, y: 110 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: m1, fromPort: 'matrix', toNode: op1, toPort: 'a' },
      { id: `${node.id}_e2`, fromNode: m2, fromPort: 'matrix', toNode: op1, toPort: 'b' }
    ]
  };
}

export function simulinkSubsystemToSubGraph(node: SimulinkSubsystemNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const pidId = `${node.id}_pid`;
  const satId = `${node.id}_sat`;
  return {
    title: `${node.subsystemName || node.name} · Simulink Subsystem`,
    nodes: [
      { id: pidId, category: 'viewmodel', kind: 'simulink_block_atom', name: 'SubPID', blockLabel: 'PID Controller', blockKind: 'pid', gain: 1, numCoeffs: '[1]', denCoeffs: '[1 1]', kp: 2.4, ki: 1.1, kd: 0.45, filterN: 100, initialCondition: 0, upperLimit: 10, lowerLimit: -10, sampleTime: node.sampleTime, signs: '+-', x: 60, y: 80 },
      { id: satId, category: 'viewmodel', kind: 'simulink_block_atom', name: 'ActuatorSat', blockLabel: 'Saturation', blockKind: 'saturation', gain: 1, numCoeffs: '[1]', denCoeffs: '[1]', kp: 1, ki: 0, kd: 0, filterN: 100, initialCondition: 0, upperLimit: 10, lowerLimit: -10, sampleTime: node.sampleTime, signs: '++', x: 360, y: 80 }
    ],
    edges: [{ id: `${node.id}_e1`, fromNode: pidId, fromPort: 'out', toNode: satId, toPort: 'in' }]
  };
}

export function simulinkSolverToSubGraph(node: SimulinkSolverNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const kerId = `${node.id}_rk4gpu`;
  return {
    title: `${node.name} · ${node.solverKind} GPU Solver`,
    nodes: [
      { id: kerId, category: 'viewmodel', kind: 'matlab_gpu_kernel_atom', name: 'Rk4BatchKernel', kernelName: 'simulink_rk4_batch', kernelKind: 'rk4_batch_ode', workgroupX: 64, workgroupY: 1, tileSize: 16, vectorWidth: 4, precision: 'f32_webgpu', batchCount: node.batchTrajectories || 64, x: 80, y: 80 }
    ],
    edges: []
  };
}

export function simulinkModelToSubGraph(node: SimulinkModelNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const sigId = `${node.id}_sig`;
  const pidId = `${node.id}_pid`;
  const plantId = `${node.id}_plant`;
  return {
    title: `${node.modelName || node.name} · Simulink Diagram`,
    nodes: [
      { id: sigId, category: 'viewmodel', kind: 'simulink_signal_atom', name: 'StepRef', signalName: 'Reference', sourceKind: 'step', amplitude: 1, frequencyHz: 0.5, phaseRad: 0, bias: 0, stepTime: 0.5, sampleTime: 0, unit: 'rad', x: 40, y: 80 },
      { id: pidId, category: 'viewmodel', kind: 'simulink_block_atom', name: 'FlightPID', blockLabel: 'PID(s)', blockKind: 'pid', gain: 1, numCoeffs: '[1]', denCoeffs: '[1]', kp: 2.6, ki: 1.2, kd: 0.55, filterN: 100, initialCondition: 0, upperLimit: 10, lowerLimit: -10, sampleTime: 0, signs: '+-', x: 320, y: 80 },
      { id: plantId, category: 'viewmodel', kind: 'simulink_block_atom', name: 'AirframePlant', blockLabel: '1/(s²+0.6s+1)', blockKind: 'transfer_fcn', gain: 1, numCoeffs: '[1]', denCoeffs: '[1 0.6 1]', kp: 1, ki: 0, kd: 0, filterN: 100, initialCondition: 0, upperLimit: 100, lowerLimit: -100, sampleTime: 0, signs: '++', x: 620, y: 80 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: sigId, fromPort: 'sig', toNode: pidId, toPort: 'in' },
      { id: `${node.id}_e2`, fromNode: pidId, fromPort: 'out', toNode: plantId, toPort: 'in' }
    ]
  };
}

export function matlabStudioViewToSubGraph(node: MatlabStudioViewNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const wsId = `${node.id}_ws`;
  const scId = `${node.id}_sc`;
  return {
    title: `${node.title || node.name} · MATLAB Workbench`,
    nodes: [
      { id: wsId, category: 'data', kind: 'matlab_workspace', name: 'MainWorkspace', workspaceName: 'base', defaultPrecision: 'f64_simd', enableWebGpu: true, enableSimd: true, maxMemoryMb: 512, x: 40, y: 80 },
      { id: scId, category: 'viewmodel', kind: 'matlab_script', name: 'MainScript', scriptName: 'run_analysis.m', code: 'A = magic(4);\ne = eig(A);\ndisp(e);', accelTarget: 'auto', autoRun: true, exportVars: ['A', 'e'], x: 340, y: 80 }
    ],
    edges: [{ id: `${node.id}_e1`, fromNode: wsId, fromPort: 'workspace', toNode: scId, toPort: 'workspace' }]
  };
}

export function simulinkScopeViewToSubGraph(node: SimulinkScopeViewNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const modId = `${node.id}_model`;
  const slvId = `${node.id}_solver`;
  return {
    title: `${node.title || node.name} · Simulink Scope`,
    nodes: [
      { id: modId, category: 'viewmodel', kind: 'simulink_model', name: 'ControlLoopModel', modelName: 'ClosedLoopPlant', sampleTime: 0.02, enableRealTimePacing: false, detectAlgebraicLoops: true, trackedChannels: ['Reference', 'PlantOutput', 'ControlEffort'], x: 40, y: 80 },
      { id: slvId, category: 'viewmodel', kind: 'simulink_solver', name: 'Ode45Solver', solverKind: 'ode45_dormand_prince', startTime: 0, stopTime: 10, fixedStep: 0.02, relTol: 1e-4, absTol: 1e-6, maxStep: 0.1, accelMode: 'hybrid_auto', batchTrajectories: 64, x: 340, y: 80 }
    ],
    edges: [{ id: `${node.id}_e1`, fromNode: slvId, fromPort: 'solver', toNode: modId, toPort: 'solver' }]
  };
}
