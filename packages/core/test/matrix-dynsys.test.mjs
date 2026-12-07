import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MODULE_TEMPLATES,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  TIER0_ATOMIC_NODE_KINDS,
  cloneComplexBlockOnTheFly,
  clonePreset,
  collectEffectiveMatrixDynSysGraph,
  computeBodeResponse,
  conv1d,
  createDefaultNode,
  createMatrix,
  createSolutionFromTemplate,
  emitMatrixGpuKernelWgsl,
  evaluateMatrixGraph,
  evaluateMatrixScript,
  exportGraphToMatrixScript,
  fftRadix2,
  filter1d,
  getAllModules,
  getNodePorts,
  getSubPaletteForKind,
  isAtomicNodeKind,
  matChol,
  matDet,
  matEig,
  matInv,
  matLU,
  matMagic,
  matMulSimd,
  matQR,
  matSolve,
  matSvdSingularValues,
  simulateDynSysModel
} from '../dist/index.js';

const MATRIX_DYNSYS_ATOMIC_KINDS = [
  'matrix_array_atom',
  'matrix_op_atom',
  'compute_gpu_kernel_atom',
  'dynsys_signal_atom',
  'dynsys_block_atom'
];

const MATRIX_DYNSYS_COMPLEX_KINDS = [
  'matrix_script',
  'numeric_workspace',
  'dynsys_subsystem',
  'ode_solver',
  'dynsys_model',
  'matrix_workbench_view',
  'dynsys_scope_view'
];

test('All 12 Matrix & Dynamic Systems node kinds register defaults, ports, Tier 0/CoW atoms & Sub-Palettes', () => {
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 82);
  assert.equal(PRESET_LIST.length, 61);
  assert.equal(SOLUTION_TEMPLATES.length, 41);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);

  for (const kind of MATRIX_DYNSYS_ATOMIC_KINDS) {
    assert.equal(isAtomicNodeKind(kind), true, `${kind} must be Tier 0 atomic`);
    const node = createDefaultNode(kind, 1, 0, 0);
    const ports = getNodePorts(node);
    assert.ok(ports.outputs.length >= 1, `${kind} must expose >= 1 output port`);
  }

  for (const kind of MATRIX_DYNSYS_COMPLEX_KINDS) {
    assert.equal(isAtomicNodeKind(kind), false, `${kind} must be atomic-backed complex`);
    const node = createDefaultNode(kind, 1, 0, 0);
    const ports = getNodePorts(node);
    assert.ok(ports.inputs.length >= 1, `${kind} must expose >= 1 input port`);
    const cloned = cloneComplexBlockOnTheFly(node);
    assert.ok(cloned.nodes.length >= 2, `${kind} must decompose into >= 2 Tier 0 atomic nodes`);
    assert.ok(cloned.nodes.every((n) => isAtomicNodeKind(n.kind)), `${kind} atomic graph must contain strictly Tier 0 atoms`);
    const subPal = getSubPaletteForKind(kind);
    assert.ok(subPal && subPal.recommendedKinds.length >= 3, `${kind} must expose Contextual Sub-Palette`);
  }
});

test('Matrix Engine SIMD linear algebra, LU/QR/Cholesky/Eigen/SVD & Radix-2 FFT DSP compute accurate results', () => {
  // 1. 4-wide SIMD GEMM
  const A = createMatrix(2, 2, [4, 1, 1, 3]);
  const B = createMatrix(2, 2, [2, 0, 1, 5]);
  const C = matMulSimd(A, B);
  assert.deepEqual(Array.from(C.data), [9, 5, 5, 15]);

  // 2. det, inv, A \ b
  assert.ok(Math.abs(matDet(A) - 11) < 1e-9);
  const invA = matInv(A);
  const eyeCheck = matMulSimd(A, invA);
  assert.ok(Math.abs(eyeCheck.data[0] - 1) < 1e-9 && Math.abs(eyeCheck.data[3] - 1) < 1e-9);

  const b = createMatrix(2, 1, [5, 4]);
  const x = matSolve(A, b);
  assert.ok(Math.abs(x.data[0] - 1) < 1e-9 && Math.abs(x.data[1] - 1) < 1e-9);

  // 3. LU, QR, Cholesky, Eig, SVD, Magic
  const { L, U } = matLU(A);
  const luCheck = matMulSimd(L, U);
  assert.ok(Math.abs(luCheck.data[0] - 4) < 1e-9 && Math.abs(luCheck.data[3] - 3) < 1e-9);

  const { Q, R } = matQR(A);
  const qrCheck = matMulSimd(Q, R);
  assert.ok(Math.abs(qrCheck.data[0] - 4) < 1e-6 && Math.abs(qrCheck.data[3] - 3) < 1e-6);

  const cholL = matChol(A);
  assert.ok(Math.abs(cholL.data[0] - 2) < 1e-9);

  const eigs = matEig(A);
  assert.equal(eigs.rows, 2);
  assert.ok(Math.abs(eigs.data[0] + eigs.data[1] - 7) < 1e-6);

  const sv = matSvdSingularValues(A);
  assert.ok(sv.data[0] > 0 && sv.data[1] > 0);

  const M3 = matMagic(3);
  assert.equal(M3.data[0] + M3.data[1] + M3.data[2], 15);

  // 4. Radix-2 FFT + IFFT round-trip + Conv + Filter + Bode
  const sig = Float64Array.from({ length: 64 }, (_, i) => Math.sin((2 * Math.PI * 4 * i) / 64));
  const fwd = fftRadix2(sig, false);
  assert.ok(fwd.mag[4] > 25, 'FFT bin 4 must capture 4-cycle sine peak');
  const inv = fftRadix2(fwd.re, true);
  assert.equal(inv.n, 64);

  const c1 = conv1d([1, 2, 3], [1, 1]);
  assert.deepEqual(Array.from(c1.data), [1, 3, 5, 3]);

  const f1 = filter1d([0.5, 0.5], [1], [2, 4, 6, 8]);
  assert.deepEqual(Array.from(f1.data), [1, 3, 5, 7]);

  const bode = computeBodeResponse([1], [1, 0.6, 1]);
  assert.equal(bode.freqsHz.length, 64);
  assert.ok(Number.isFinite(bode.magDb[0]) && Number.isFinite(bode.phaseDeg[0]));
});

test('matrix-script .m script interpreter evaluates control flow, matrix ops, gpuArray, FFT & plot', () => {
  const res = evaluateMatrixScript(`
    A = [6 -2 0; -2 5 -1; 0 -1 4];
    b = [10; 2; 6];
    x = A \\ b;
    G = gpuArray(A);
    acc = 0;
    for k = 1:5
      acc = acc + k;
    end
    t = linspace(0, 1, 64);
    y = sin(2 * pi * 4 * t);
    S = fft(y);
    plot(t, y, 'Sine4Hz');
    disp(acc);
  `);
  assert.equal(res.errors.length, 0, `Script errors: ${res.errors.join('; ')}`);
  assert.equal(res.workspace.acc.data[0], 15);
  assert.equal(res.workspace.G.isGpu, true);
  assert.equal(res.workspace.x.rows, 3);
  assert.equal(res.plots.length, 1);
  assert.ok(res.stdout.includes('15'));
});

test('WebGPU @compute WGSL kernels, Matrix & Dynamic Systems presets, ODE45 simulation & templates work end-to-end', () => {
  const matPreset = clonePreset('matrix_engine_gpu_studio');
  const matEval = evaluateMatrixGraph(matPreset);
  assert.equal(matEval.errors.length, 0);
  assert.ok(matEval.workspace.x_sol && matEval.workspace.lambda && matEval.workspace.spec);
  const mFile = exportGraphToMatrixScript(matPreset);
  assert.ok(mFile.includes('gpuArray(') && mFile.includes('spectral_linalg_demo.m'));

  const simPreset = clonePreset('dynsys_flight_control_studio');
  const effSim = collectEffectiveMatrixDynSysGraph(simPreset);
  assert.ok(effSim.signals.length >= 2 && effSim.blocks.length >= 3 && effSim.models.length === 1);
  const simRes = simulateDynSysModel(simPreset);
  assert.equal(simRes.algebraicLoopDetected, false);
  assert.ok(simRes.time.length >= 100);
  assert.ok(simRes.stepMetrics.steadyStateValue > 0.7 && simRes.stepMetrics.steadyStateValue < 1.3);
  assert.equal(simRes.batchSweep.trajectories, 64);
  assert.ok(simRes.wgslKernel.includes('@compute') && simRes.wgslKernel.includes('plant_deriv'));

  // All WGSL kernel kinds emit valid @compute headers
  for (const kind of ['gemm_tiled', 'fft_radix2', 'conv1d', 'rk4_batch_ode', 'elementwise_simd']) {
    const wgsl = emitMatrixGpuKernelWgsl({
      kernelName: `k_${kind}`,
      kernelKind: kind,
      workgroupX: 16,
      workgroupY: 16,
      tileSize: 16,
      vectorWidth: 4,
      batchCount: 64
    });
    assert.ok(wgsl.includes('@compute') && wgsl.includes('@workgroup_size'), `${kind} must emit valid WGSL @compute`);
  }

  // Solution templates instantiate cleanly
  const sln1 = createSolutionFromTemplate('matrix_dynsys_engineering_suite', 'MatrixSuite');
  assert.ok(getAllModules(sln1).length >= 3);
  const sln2 = createSolutionFromTemplate('matrix_gpu_dsp_and_control_lab', 'MatrixGpuLab');
  assert.ok(getAllModules(sln2).length >= 5);
});
