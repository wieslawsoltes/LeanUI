import {
  collectEffectiveMatlabSimulinkGraph,
  emitMatlabGpuKernelWgsl,
  evaluateMatlabGraph,
  exportGraphToMatlabMFile,
  formatMatrixPreview,
  sanitizeIdent,
  simulateSimulinkModel,
  type SpecGraph
} from '@leanui/core';

function escStr(s: string): string {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function hasMatlabSimulinkNodes(graph: SpecGraph): boolean {
  return collectEffectiveMatlabSimulinkGraph(graph).allNodes.length > 0;
}

/* =========================================================================
 * 1. LEAN 4 FORMAL MATLAB / SIMULINK / WEBGPU SAFETY PROOFS
 * ========================================================================= */

export function emitLeanMatlabSimulink(graph: SpecGraph): string[] {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  if (eff.allNodes.length === 0) return [];
  const lines: string[] = [];

  lines.push('-- =========================================================================');
  lines.push('-- MATLAB Engine, Simulink ODE45 & WebGPU Compute Safety Proofs (Lean 4)');
  lines.push('-- =========================================================================');
  lines.push('structure MatlabMatrixSpec where');
  lines.push('  varName : String');
  lines.push('  rows : Nat');
  lines.push('  cols : Nat');
  lines.push('  isGpuArray : Bool');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure MatlabGpuKernelSpec where');
  lines.push('  kernelName : String');
  lines.push('  kernelKind : String');
  lines.push('  workgroupX : Nat');
  lines.push('  workgroupY : Nat');
  lines.push('  tileSize : Nat');
  lines.push('  vectorWidth : Nat');
  lines.push('deriving Repr, DecidableEq');
  lines.push('');
  lines.push('structure SimulinkSolverSpec where');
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
      `def matlabMat_${id} : MatlabMatrixSpec := { varName := "${escStr(m.varName || m.name)}", rows := ${r}, cols := ${c}, isGpuArray := ${m.gpuArray ? 'true' : 'false'} }`
    );
    lines.push(
      `theorem matlabMat_${id}_dims_positive : matlabMat_${id}.rows > 0 ∧ matlabMat_${id}.cols > 0 := by decide`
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
      `def matlabKernel_${id} : MatlabGpuKernelSpec := { kernelName := "${escStr(k.kernelName || k.name)}", kernelKind := "${escStr(k.kernelKind)}", workgroupX := ${wx}, workgroupY := ${wy}, tileSize := ${tile}, vectorWidth := ${vw} }`
    );
    if (wx * wy <= 1024 && tile <= 32) {
      lines.push(
        `theorem matlabKernel_${id}_webgpu_safe : matlabKernel_${id}.workgroupX * matlabKernel_${id}.workgroupY <= 1024 ∧ matlabKernel_${id}.tileSize <= 32 := by decide`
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
      `def simulinkSolver_${id} : SimulinkSolverSpec := { solverKind := "${escStr(s.solverKind)}", stopTimeMs := ${stopMs}, stepMs := ${stepMs}, batchTrajectories := ${batch} }`
    );
    lines.push(
      `theorem simulinkSolver_${id}_horizon_valid : simulinkSolver_${id}.stopTimeMs > 0 ∧ simulinkSolver_${id}.stepMs > 0 ∧ simulinkSolver_${id}.batchTrajectories <= 4096 := by decide`
    );
  });

  lines.push('');
  return lines;
}

/* =========================================================================
 * 2. REACT TSX RUNTIME (MATLAB ENGINE + SIMULINK SCOPE + WEBGPU WGSL)
 * ========================================================================= */

export function emitTsMatlabSimulinkRuntime(graph: SpecGraph): string {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const mFile = exportGraphToMatlabMFile(graph);
  const evalRes = evaluateMatlabGraph(graph);
  const simRes = eff.models.length > 0 || eff.blocks.length > 0 || eff.simulinkViews.length > 0 ? simulateSimulinkModel(graph) : null;
  const primaryKernel = eff.gpuKernels[0];
  const wgsl = primaryKernel
    ? emitMatlabGpuKernelWgsl(primaryKernel)
    : simRes?.wgslKernel || emitMatlabGpuKernelWgsl({
        kernelName: 'matlab_gemm_tiled',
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
export const LEANUI_MATLAB_M_SCRIPT = ${JSON.stringify(mFile)};
export const LEANUI_MATLAB_WGSL_KERNEL = ${JSON.stringify(wgsl)};
export const LEANUI_MATLAB_WORKSPACE_SUMMARY = ${JSON.stringify(wsSummary)} as const;
export const LEANUI_SIMULINK_SNAPSHOT = ${JSON.stringify(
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

export function LeanUiMatlabStudioView({ title = 'MATLAB Engine & WebGPU Workbench' }: { title?: string }) {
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
      <pre style={{ margin: 0, fontSize: 11, background: '#020617', padding: 8, borderRadius: 6, maxHeight: 160, overflow: 'auto' }}>{log.join('\\n') || '>> MATLAB Engine Ready'}</pre>
    </section>
  );
}

export function LeanUiSimulinkScopeView({ title = 'Simulink ODE45 Oscilloscope' }: { title?: string }) {
  const snap = LEANUI_SIMULINK_SNAPSHOT;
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
 * 3. STANDALONE HTML RUNTIME (ZERO-DEPENDENCY MATLAB + SIMULINK + WGSL)
 * ========================================================================= */

export function emitHtmlMatlabSimulinkRuntime(graph: SpecGraph): string {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const mFile = exportGraphToMatlabMFile(graph);
  const evalRes = evaluateMatlabGraph(graph);
  const simRes = eff.models.length > 0 || eff.blocks.length > 0 || eff.simulinkViews.length > 0 ? simulateSimulinkModel(graph) : null;
  const wgsl = eff.gpuKernels[0] ? emitMatlabGpuKernelWgsl(eff.gpuKernels[0]) : simRes?.wgslKernel || '';

  return `
  window.__LEANUI_MATLAB__ = {
    mScript: ${JSON.stringify(mFile)},
    wgslKernel: ${JSON.stringify(wgsl)},
    stdout: ${JSON.stringify(evalRes.stdout)},
    simulink: ${JSON.stringify(simRes ? { modelName: simRes.modelName, solver: simRes.solverKind, stepMetrics: simRes.stepMetrics } : null)}
  };
  document.querySelectorAll('[data-matlab-studio]').forEach(function(el) {
    var pre = el.querySelector('[data-matlab-out]');
    if (pre && window.__LEANUI_MATLAB__.stdout.length) {
      pre.textContent = window.__LEANUI_MATLAB__.stdout.join('\\n');
    }
  });
`;
}

/* =========================================================================
 * 4. UNO PLATFORM 7 (C# / .NET 10 SIMD + WGSL)
 * ========================================================================= */

export function emitUnoCSharpMatlabSimulink(graph: SpecGraph): string {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const wgsl = eff.gpuKernels[0] ? emitMatlabGpuKernelWgsl(eff.gpuKernels[0]) : '';
  const matLines = eff.matrices
    .map(
      (m) =>
        `    public static readonly MatlabMatrixSpec ${sanitizeIdent(m.varName || m.name, 'M')} = new("${escStr(m.varName || m.name)}", ${m.rows}, ${m.cols}, ${m.gpuArray ? 'true' : 'false'});`
    )
    .join('\n');
  const slvLines = eff.solvers
    .map(
      (s) =>
        `    public static readonly SimulinkSolverSpec ${sanitizeIdent(s.name, 'Solver')} = new("${escStr(s.solverKind)}", ${s.stopTime}d, ${s.fixedStep}d, ${s.batchTrajectories});`
    )
    .join('\n');

  return `
public sealed record MatlabMatrixSpec(string VarName, int Rows, int Cols, bool IsGpuArray);
public sealed record SimulinkSolverSpec(string SolverKind, double StopTime, double FixedStep, int BatchTrajectories);

public static class LeanUiMatlabSimulinkEngine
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

export function emitFerroRustMatlabSimulink(graph: SpecGraph): string {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  if (eff.allNodes.length === 0) return '';
  const wgsl = eff.gpuKernels[0] ? emitMatlabGpuKernelWgsl(eff.gpuKernels[0]) : '';
  const matConsts = eff.matrices
    .map(
      (m) =>
        `pub const MATLAB_MAT_${sanitizeIdent(m.varName || m.name, 'M').toUpperCase()}: MatlabMatrixSpec = MatlabMatrixSpec { var_name: "${escStr(m.varName || m.name)}", rows: ${m.rows}, cols: ${m.cols}, is_gpu_array: ${m.gpuArray ? 'true' : 'false'} };`
    )
    .join('\n');

  return `
#[derive(Debug, Clone, Copy)]
pub struct MatlabMatrixSpec {
    pub var_name: &'static str,
    pub rows: usize,
    pub cols: usize,
    pub is_gpu_array: bool,
}

#[derive(Debug, Clone, Copy)]
pub struct SimulinkSolverSpec {
    pub solver_kind: &'static str,
    pub stop_time: f64,
    pub fixed_step: f64,
    pub batch_trajectories: u32,
}

${matConsts}
pub const MATLAB_WEBGPU_WGSL: &str = r#"${wgsl}"#;
`;
}
