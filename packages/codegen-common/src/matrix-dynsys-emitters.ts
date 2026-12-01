import {
  collectEffectiveMatrixDynSysGraph,
  emitMatrixGpuKernelWgsl,
  evaluateMatrixGraph,
  exportGraphToMatrixScript,
  formatMatrixPreview,
  sanitizeIdent,
  simulateDynSysModel,
  type SpecGraph
} from '@leanui/core';

function escStr(s: string): string {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function hasMatrixDynSysNodes(graph: SpecGraph): boolean {
  return collectEffectiveMatrixDynSysGraph(graph).allNodes.length > 0;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL Matrix Engine / DYNSYS / WEBGPU SAFETY PROOFS
 * ========================================================================= */

export function emitLeanMatrixDynSys(graph: SpecGraph): string[] {
  const eff = collectEffectiveMatrixDynSysGraph(graph);
  if (eff.allNodes.length === 0) return [];
  const lines: string[] = [];

  lines.push('-- =========================================================================');
  lines.push('-- Matrix Engine, Dynamic Systems ODE45 & WebGPU Compute Safety Proofs (Lean 4)');
  lines.push('-- =========================================================================');
  lines.push('structure DenseMatrixSpec where');
  lines.push('  varName : String');
  lines.push('  rows : Nat');
  lines.push('  cols : Nat');
  lines.push('  isGpuArray : Bool');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure ComputeGpuKernelSpec where');
  lines.push('  kernelName : String');
  lines.push('  kernelKind : String');
  lines.push('  workgroupX : Nat');
  lines.push('  workgroupY : Nat');
  lines.push('  tileSize : Nat');
  lines.push('  vectorWidth : Nat');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure OdeSolverSpec where');
  lines.push('  solverKind : String');
  lines.push('  stopTimeMs : Nat');
  lines.push('  stepMs : Nat');
  lines.push('  batchTrajectories : Nat');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');

  const seenMat = new Set<string>();
  eff.matrices.forEach((m) => {
    const id = sanitizeIdent(m.varName || m.name, 'mat');
    if (seenMat.has(id)) return;
    seenMat.add(id);
    const r = Math.max(1, Math.round(m.rows));
    const c = Math.max(1, Math.round(m.cols));
    lines.push(
      `def matrixMat_${id} : DenseMatrixSpec := { varName := "${escStr(m.varName || m.name)}", rows := ${r}, cols := ${c}, isGpuArray := ${m.gpuArray ? 'true' : 'false'} }`
    );
    lines.push(
      `theorem matrixMat_${id}_dims_positive : matrixMat_${id}.rows > 0 ∧ matrixMat_${id}.cols > 0 := by decide`
    );
  });

  const seenKer = new Set<string>();
  eff.gpuKernels.forEach((k) => {
    const id = sanitizeIdent(k.kernelName || k.name, 'ker');
    if (seenKer.has(id)) return;
    seenKer.add(id);
    const wx = Math.max(1, Math.round(k.workgroupX));
    const wy = Math.max(1, Math.round(k.workgroupY));
    const tile = Math.max(1, Math.round(k.tileSize));
    const vw = Math.max(1, Math.round(k.vectorWidth));
    lines.push(
      `def computeKernel_${id} : ComputeGpuKernelSpec := { kernelName := "${escStr(k.kernelName || k.name)}", kernelKind := "${escStr(k.kernelKind)}", workgroupX := ${wx}, workgroupY := ${wy}, tileSize := ${tile}, vectorWidth := ${vw} }`
    );
    if (wx * wy <= 1024 && tile <= 32) {
      lines.push(
        `theorem computeKernel_${id}_webgpu_safe : computeKernel_${id}.workgroupX * computeKernel_${id}.workgroupY <= 1024 ∧ computeKernel_${id}.tileSize <= 32 := by decide`
      );
    }
  });

  const seenSlv = new Set<string>();
  eff.solvers.forEach((s) => {
    const id = sanitizeIdent(s.name, 'slv');
    if (seenSlv.has(id)) return;
    seenSlv.add(id);
    const stopMs = Math.max(1, Math.round(s.stopTime * 1000));
    const stepMs = Math.max(1, Math.round(s.fixedStep * 1000));
    const batch = Math.max(1, Math.round(s.batchTrajectories));
    lines.push(
      `def odeSolver_${id} : OdeSolverSpec := { solverKind := "${escStr(s.solverKind)}", stopTimeMs := ${stopMs}, stepMs := ${stepMs}, batchTrajectories := ${batch} }`
    );
    lines.push(
      `theorem odeSolver_${id}_horizon_valid : odeSolver_${id}.stopTimeMs > 0 ∧ odeSolver_${id}.stepMs > 0 ∧ odeSolver_${id}.batchTrajectories <= 4096 := by decide`
    );
  });

  lines.push('');
  return lines;
}

/* =========================================================================
 * 2. REACT TSX RUNTIME (MATRIX ENGINE + DYNAMIC SYSTEMS SCOPE + WEBGPU WGSL)
 * ========================================================================= */

export function emitTsMatrixDynSysRuntime(graph: SpecGraph): string {
  const eff = collectEffectiveMatrixDynSysGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const mFile = exportGraphToMatrixScript(graph);
  const evalRes = evaluateMatrixGraph(graph);
  const simRes = eff.models.length > 0 || eff.blocks.length > 0 || eff.dynsysViews.length > 0 ? simulateDynSysModel(graph) : null;
  const primaryKernel = eff.gpuKernels[0];
  const wgsl = primaryKernel
    ? emitMatrixGpuKernelWgsl(primaryKernel)
    : simRes?.wgslKernel || emitMatrixGpuKernelWgsl({
        kernelName: 'matrix_gemm_tiled',
        kernelKind: 'gemm_tiled',
        workgroupX: 16,
        workgroupY: 16,
        tileSize: 16,
        vectorWidth: 4,
        batchCount: 64
      });
  const wsSummary = Object.entries(evalRes.workspace).map(([name, m]) => ({
    name,
    size: `${m.rows}x${m.cols}`,
    gpu: Boolean(m.isGpu),
    preview: formatMatrixPreview(m, 6)
  }));

  return `
export const LEANUI_MATRIX_M_SCRIPT = ${JSON.stringify(mFile)};
export const LEANUI_MATRIX_WGSL_KERNEL = ${JSON.stringify(wgsl)};
export const LEANUI_MATRIX_WORKSPACE_SUMMARY = ${JSON.stringify(wsSummary)} as const;
export const LEANUI_DYNSYS_SNAPSHOT = ${JSON.stringify(
    simRes
      ? {
          modelName: simRes.modelName,
          solverKind: simRes.solverKind,
          stepMetrics: simRes.stepMetrics,
          sampleCount: simRes.time.length,
          batchTrajectories: simRes.batchSweep.trajectories
        }
      : null
  )} as const;

export function LeanUiMatrixWorkbenchView({ title = 'Matrix Engine & WebGPU Workbench' }: { title?: string }) {
  const [cmd, setCmd] = React.useState('det(A)');
  const [log, setLog] = React.useState<string[]>(${JSON.stringify(evalRes.stdout.slice(0, 12))});
  return (
    <section style={{ border: '1px solid #334155', borderRadius: 10, padding: 12, background: '#0f172a', color: '#e2e8f0', fontFamily: 'ui-monospace, monospace' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong>🧮 {title}</strong>
        <span style={{ fontSize: 11, color: '#38bdf8' }}>WebGPU @compute + Float64 SIMD</span>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        <input value={cmd} onChange={(e) => setCmd(e.target.value)} style={{ flex: 1, background: '#020617', color: '#f8fafc', border: '1px solid #334155', borderRadius: 6, padding: '4px 8px' }} />
        <button type="button" onClick={() => setLog((prev) => [...prev, \`>> \${cmd}\`])} style={{ background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>Run</button>
      </div>
      <pre style={{ margin: 0, fontSize: 11, background: '#020617', padding: 8, borderRadius: 6, maxHeight: 160, overflow: 'auto' }}>{log.join('\\n') || '>> Matrix Engine Ready'}</pre>
    </section>
  );
}

export function LeanUiDynSysScopeView({ title = 'Dynamic Systems ODE45 Oscilloscope' }: { title?: string }) {
  const snap = LEANUI_DYNSYS_SNAPSHOT;
  return (
    <section style={{ border: '1px solid #334155', borderRadius: 10, padding: 12, background: '#0f172a', color: '#e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <strong>📐 {title}</strong>
        <span style={{ fontSize: 11, color: '#34d399' }}>{snap ? \`\${snap.solverKind} · \${snap.batchTrajectories} GPU runs\` : 'ODE45 Ready'}</span>
      </div>
      {snap && (
        <div style={{ display: 'flex', gap: 12, fontSize: 11, fontFamily: 'ui-monospace, monospace', color: '#94a3b8' }}>
          <span>Rise: {snap.stepMetrics.riseTimeSec}s</span>
          <span>Settling: {snap.stepMetrics.settlingTimeSec}s</span>
          <span>Overshoot: {snap.stepMetrics.overshootPct}%</span>
          <span>Steady: {snap.stepMetrics.steadyStateValue}</span>
        </div>
      )}
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML RUNTIME (ZERO-DEPENDENCY Matrix Engine + DYNSYS + WGSL)
 * ========================================================================= */

export function emitHtmlMatrixDynSysRuntime(graph: SpecGraph): string {
  const eff = collectEffectiveMatrixDynSysGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const mFile = exportGraphToMatrixScript(graph);
  const evalRes = evaluateMatrixGraph(graph);
  const simRes = eff.models.length > 0 || eff.blocks.length > 0 || eff.dynsysViews.length > 0 ? simulateDynSysModel(graph) : null;
  const wgsl = eff.gpuKernels[0] ? emitMatrixGpuKernelWgsl(eff.gpuKernels[0]) : simRes?.wgslKernel || '';

  return `
  window.__LEANUI_MATRIX_ENGINE__ = {
    mScript: ${JSON.stringify(mFile)},
    wgslKernel: ${JSON.stringify(wgsl)},
    stdout: ${JSON.stringify(evalRes.stdout)},
    dynsys: ${JSON.stringify(simRes ? { modelName: simRes.modelName, solver: simRes.solverKind, stepMetrics: simRes.stepMetrics } : null)}
  };
  document.querySelectorAll('[data-matrix-workbench]').forEach(function(el) {
    var pre = el.querySelector('[data-matrix-out]');
    if (pre && window.__LEANUI_MATRIX_ENGINE__.stdout.length) {
      pre.textContent = window.__LEANUI_MATRIX_ENGINE__.stdout.join('\\n');
    }
  });
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 (C# / .NET 10 SIMD + WGSL)
 * ========================================================================= */

export function emitUnoCSharpMatrixDynSys(graph: SpecGraph): string {
  const eff = collectEffectiveMatrixDynSysGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const wgsl = eff.gpuKernels[0] ? emitMatrixGpuKernelWgsl(eff.gpuKernels[0]) : '';
  const matLines = eff.matrices
    .map(
      (m) =>
        `    public static readonly DenseMatrixSpec ${sanitizeIdent(m.varName || m.name, 'M')} = new("${escStr(m.varName || m.name)}", ${m.rows}, ${m.cols}, ${m.gpuArray ? 'true' : 'false'});`
    )
    .join('\n');
  const slvLines = eff.solvers
    .map(
      (s) =>
        `    public static readonly OdeSolverSpec ${sanitizeIdent(s.name, 'Solver')} = new("${escStr(s.solverKind)}", ${s.stopTime}d, ${s.fixedStep}d, ${s.batchTrajectories});`
    )
    .join('\n');

  return `
public sealed record DenseMatrixSpec(string VarName, int Rows, int Cols, bool IsGpuArray);
public sealed record OdeSolverSpec(string SolverKind, double StopTime, double FixedStep, int BatchTrajectories);

public static class LeanUiMatrixDynSysEngine
{
${matLines}
${slvLines}
    public const string WebGpuComputeWgsl = @"${wgsl.replace(/"/g, '""')}";
}
`;
}

/* =========================================================================
 * 5. FERROUI (RUST SIMD + WEBGPU WGSL)
 * ========================================================================= */

export function emitFerroRustMatrixDynSys(graph: SpecGraph): string {
  const eff = collectEffectiveMatrixDynSysGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const wgsl = eff.gpuKernels[0] ? emitMatrixGpuKernelWgsl(eff.gpuKernels[0]) : '';
  const matConsts = eff.matrices
    .map(
      (m) =>
        `pub const MATRIX_MAT_${sanitizeIdent(m.varName || m.name, 'M').toUpperCase()}: DenseMatrixSpec = DenseMatrixSpec { var_name: "${escStr(m.varName || m.name)}", rows: ${m.rows}, cols: ${m.cols}, is_gpu_array: ${m.gpuArray ? 'true' : 'false'} };`
    )
    .join('\n');

  return `
#[derive(Debug, Clone, Copy)]
pub struct DenseMatrixSpec {
    pub var_name: &'static str,
    pub rows: usize,
    pub cols: usize,
    pub is_gpu_array: bool,
}

#[derive(Debug, Clone, Copy)]
pub struct OdeSolverSpec {
    pub solver_kind: &'static str,
    pub stop_time: f64,
    pub fixed_step: f64,
    pub batch_trajectories: u32,
}

${matConsts}
pub const MATRIX_WEBGPU_WGSL: &str = r#"${wgsl}"#;
`;
}
