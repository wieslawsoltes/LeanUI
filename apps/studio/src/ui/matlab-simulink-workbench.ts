import {
  collectEffectiveMatlabSimulinkGraph,
  emitMatlabGpuKernelWgsl,
  escapeHtml,
  evaluateMatlabGraph,
  evaluateMatlabScript,
  exportGraphToMatlabMFile,
  formatMatrixPreview,
  matMulSimd,
  matRandDeterministic,
  simulateSimulinkModel,
  type MatlabEvalResult,
  type MatlabStudioViewNode,
  type SimulinkScopeViewNode,
  type SimulinkSolverKind,
  type SpecGraph
} from '@leanui/core';
import { downloadFile, showToast } from './dom.js';

interface WebGpuBenchResult {
  backend: 'WebGPU @compute' | 'Float64 SIMD (4-wide)';
  size: number;
  elapsedMs: number;
  gflops: number;
  checksum: number;
}

async function runHardwareGemmBenchmark(size = 64): Promise<WebGpuBenchResult> {
  const flops = 2 * size * size * size;
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown> } }) : undefined;

  // Attempt true WebGPU @compute tiled GEMM dispatch when hardware WebGPU is available
  if (nav?.gpu) {
    try {
      const adapter = (await nav.gpu.requestAdapter()) as { requestDevice: () => Promise<Record<string, unknown>> } | null;
      if (adapter) {
        const device = (await adapter.requestDevice()) as {
          createShaderModule: (d: { code: string }) => unknown;
          createBuffer: (d: { size: number; usage: number; mappedAtCreation?: boolean }) => {
            getMappedRange: () => ArrayBuffer;
            unmap: () => void;
            mapAsync: (mode: number) => Promise<void>;
            destroy: () => void;
          };
          createComputePipeline: (d: unknown) => { getBindGroupLayout: (i: number) => unknown };
          createBindGroup: (d: unknown) => unknown;
          createCommandEncoder: () => {
            beginComputePass: () => {
              setPipeline: (p: unknown) => void;
              setBindGroup: (i: number, g: unknown) => void;
              dispatchWorkgroups: (x: number, y: number, z: number) => void;
              end: () => void;
            };
            copyBufferToBuffer: (s: unknown, so: number, d: unknown, doff: number, sz: number) => void;
            finish: () => unknown;
          };
          queue: { submit: (cmds: unknown[]) => void; onSubmittedWorkDone?: () => Promise<void> };
        };
        const wgsl = emitMatlabGpuKernelWgsl({
          kernelName: 'bench_gemm',
          kernelKind: 'gemm_tiled',
          workgroupX: 16,
          workgroupY: 16,
          tileSize: 16,
          vectorWidth: 4,
          batchCount: 1
        });
        const mod = device.createShaderModule({ code: wgsl });
        const pipe = device.createComputePipeline({
          layout: 'auto',
          compute: { module: mod, entryPoint: 'bench_gemm' }
        });
        const bytes = size * size * 4;
        const dimsBuf = device.createBuffer({ size: 16, usage: 0x0040, mappedAtCreation: true });
        new Uint32Array(dimsBuf.getMappedRange()).set([size, size, size, 0]);
        dimsBuf.unmap();

        const bufA = device.createBuffer({ size: bytes, usage: 0x0080, mappedAtCreation: true });
        const fA = new Float32Array(bufA.getMappedRange());
        const bufB = device.createBuffer({ size: bytes, usage: 0x0080, mappedAtCreation: true });
        const fB = new Float32Array(bufB.getMappedRange());
        for (let i = 0; i < size * size; i++) {
          fA[i] = ((i % 13) + 1) * 0.1;
          fB[i] = (((i * 7) % 11) + 1) * 0.1;
        }
        bufA.unmap();
        bufB.unmap();

        const bufC = device.createBuffer({ size: bytes, usage: 0x0080 | 0x0004 });
        const readBuf = device.createBuffer({ size: bytes, usage: 0x0008 | 0x0001 });
        const bg = device.createBindGroup({
          layout: pipe.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: dimsBuf } },
            { binding: 1, resource: { buffer: bufA } },
            { binding: 2, resource: { buffer: bufB } },
            { binding: 3, resource: { buffer: bufC } }
          ]
        });

        const t0 = performance.now();
        const enc = device.createCommandEncoder();
        const pass = enc.beginComputePass();
        pass.setPipeline(pipe);
        pass.setBindGroup(0, bg);
        pass.dispatchWorkgroups(Math.ceil(size / 16), Math.ceil(size / 16), 1);
        pass.end();
        enc.copyBufferToBuffer(bufC, 0, readBuf, 0, bytes);
        device.queue.submit([enc.finish()]);
        await readBuf.mapAsync(1);
        const out = new Float32Array(readBuf.getMappedRange());
        const checksum = Number((out[0] + out[out.length - 1]).toFixed(3));
        readBuf.unmap();
        const elapsedMs = Math.max(0.05, performance.now() - t0);
        dimsBuf.destroy();
        bufA.destroy();
        bufB.destroy();
        bufC.destroy();
        readBuf.destroy();
        return {
          backend: 'WebGPU @compute',
          size,
          elapsedMs: Number(elapsedMs.toFixed(2)),
          gflops: Number(((flops / (elapsedMs / 1000)) / 1e9).toFixed(3)),
          checksum
        };
      }
    } catch {
      // Fall through seamlessly to Float64 4-wide SIMD path
    }
  }

  // Fast 4-wide unrolled Float64Array SIMD fallback
  const a = matRandDeterministic(size, size, 42);
  const b = matRandDeterministic(size, size, 99);
  const t0 = performance.now();
  const c = matMulSimd(a, b);
  const elapsedMs = Math.max(0.05, performance.now() - t0);
  const checksum = Number((c.data[0] + c.data[c.data.length - 1]).toFixed(3));
  return {
    backend: 'Float64 SIMD (4-wide)',
    size,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    gflops: Number(((flops / (elapsedMs / 1000)) / 1e9).toFixed(3)),
    checksum
  };
}

function renderSvgLinePlot(
  seriesList: Array<{ label: string; color: string; x: number[]; y: number[]; dashed?: boolean }>,
  opts: {
    width?: number;
    height?: number;
    xLabel?: string;
    yLabel?: string;
    envelope?: { x: number[]; min: number[]; max: number[]; color: string };
  } = {}
): string {
  const W = opts.width ?? 580;
  const H = opts.height ?? 195;
  const padL = 42;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const s of seriesList) {
    for (let i = 0; i < s.x.length; i++) {
      if (s.x[i] < xMin) xMin = s.x[i];
      if (s.x[i] > xMax) xMax = s.x[i];
    }
    for (let i = 0; i < s.y.length; i++) {
      if (s.y[i] < yMin) yMin = s.y[i];
      if (s.y[i] > yMax) yMax = s.y[i];
    }
  }
  if (opts.envelope) {
    for (const v of opts.envelope.min) if (v < yMin) yMin = v;
    for (const v of opts.envelope.max) if (v > yMax) yMax = v;
  }
  if (!Number.isFinite(xMin) || xMax <= xMin) { xMin = 0; xMax = 1; }
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) { yMin = -1; yMax = 1; }
  if (Math.abs(yMax - yMin) < 1e-6) { yMin -= 1; yMax += 1; }
  const yPad = (yMax - yMin) * 0.08;
  yMin -= yPad;
  yMax += yPad;

  const sx = (v: number) => padL + ((v - xMin) / (xMax - xMin)) * plotW;
  const sy = (v: number) => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  let envPoly = '';
  if (opts.envelope && opts.envelope.x.length > 1) {
    const topPts = opts.envelope.x.map((xv, i) => `${sx(xv).toFixed(1)},${sy(opts.envelope!.max[i]).toFixed(1)}`);
    const botPts = [...opts.envelope.x].reverse().map((xv, ri) => {
      const i = opts.envelope!.x.length - 1 - ri;
      return `${sx(xv).toFixed(1)},${sy(opts.envelope!.min[i]).toFixed(1)}`;
    });
    envPoly = `<polygon points="${topPts.concat(botPts).join(' ')}" fill="${opts.envelope.color}" fill-opacity="0.16" stroke="none" />`;
  }

  const gridLines: string[] = [];
  for (let g = 0; g <= 4; g++) {
    const gy = padT + (plotH * g) / 4;
    const yVal = yMax - ((yMax - yMin) * g) / 4;
    gridLines.push(
      `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#334155" stroke-dasharray="2 3" stroke-width="0.8"/>`,
      `<text x="${padL - 5}" y="${(gy + 3).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="9" font-family="ui-monospace,monospace">${yVal.toFixed(2)}</text>`
    );
  }
  for (let g = 0; g <= 4; g++) {
    const gx = padL + (plotW * g) / 4;
    const xVal = xMin + ((xMax - xMin) * g) / 4;
    gridLines.push(
      `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${H - padB}" stroke="#1e293b" stroke-width="0.8"/>`,
      `<text x="${gx.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="9" font-family="ui-monospace,monospace">${xVal.toFixed(1)}</text>`
    );
  }

  const paths = seriesList
    .map((s) => {
      const pts = s.x
        .map((xv, i) => `${sx(xv).toFixed(1)},${sy(s.y[i] ?? 0).toFixed(1)}`)
        .join(' ');
      return `<polyline fill="none" stroke="${s.color}" stroke-width="1.8" ${s.dashed ? 'stroke-dasharray="5 3"' : ''} points="${pts}" />`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;background:#020617;border-radius:8px;border:1px solid #1e293b">
    ${gridLines.join('')}
    ${envPoly}
    ${paths}
    ${opts.xLabel ? `<text x="${padL + plotW / 2}" y="${H - 1}" text-anchor="middle" fill="#64748b" font-size="8.5">${escapeHtml(opts.xLabel)}</text>` : ''}
  </svg>`;
}

/* =========================================================================
 * 1. INTERACTIVE MATLAB ENGINE WORKBENCH (REPL + WORKSPACE + FFT + WEBGPU)
 * ========================================================================= */

const matlabSessionHistory = new Map<string, { res: MatlabEvalResult; replLog: string[]; activeTab: string; bench?: WebGpuBenchResult }>();

export function mountMatlabStudioWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: MatlabStudioViewNode
): void {
  const eff = collectEffectiveMatlabSimulinkGraph(graph);
  const key = `${graph.title}::${node.id}`;
  let sess = matlabSessionHistory.get(key);
  if (!sess) {
    const initRes = evaluateMatlabGraph(graph);
    sess = {
      res: initRes,
      replLog: [
        `% LeanUI MATLAB Engine Ready (${Object.keys(initRes.workspace).length} vars · ${initRes.elapsedMs}ms · ${initRes.accelUsed})`,
        ...initRes.stdout
      ],
      activeTab: node.defaultPlotKind || 'fft_spectrum'
    };
    matlabSessionHistory.set(key, sess);
  }

  const primaryKernel = eff.gpuKernels[0];
  const wgslSource = emitMatlabGpuKernelWgsl(
    primaryKernel ?? {
      kernelName: 'matlab_tiled_gemm',
      kernelKind: 'gemm_tiled',
      workgroupX: 16,
      workgroupY: 16,
      tileSize: 16,
      vectorWidth: 4,
      batchCount: 64
    }
  );
  const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;

  const render = () => {
    const s = sess!;
    const wsEntries = Object.entries(s.res.workspace);
    const sigMat = s.res.workspace.sig;
    const tMat = s.res.workspace.t;
    const specMat = s.res.workspace.spec;

    let visualHtml = '';
    if (s.activeTab === 'fft_spectrum' && specMat) {
      const half = Math.max(4, specMat.data.length >> 1);
      const freqs = Array.from({ length: half }, (_, i) => i);
      const mags = Array.from({ length: half }, (_, i) => (specMat.data[i] * 2) / specMat.data.length);
      visualHtml = renderSvgLinePlot(
        [{ label: '|FFT(sig)|', color: '#38bdf8', x: freqs, y: mags }],
        { xLabel: 'Frequency Bin (Hz)', yLabel: 'Magnitude' }
      );
    } else if (s.activeTab === 'line' && (s.res.plots[0] || sigMat)) {
      const p0 = s.res.plots[0];
      const x = p0 ? p0.x : tMat ? Array.from(tMat.data) : Array.from({ length: sigMat?.data.length ?? 0 }, (_, i) => i);
      const y = p0 ? p0.y : sigMat ? Array.from(sigMat.data) : [];
      visualHtml = renderSvgLinePlot(
        [{ label: p0?.title || 'Signal', color: '#10b981', x, y }],
        { xLabel: 'Time (s)', yLabel: 'Amplitude' }
      );
    } else if (s.activeTab === 'heatmap') {
      const matA = s.res.workspace.A || wsEntries[0]?.[1];
      if (matA) {
        const rMax = Math.min(8, matA.rows);
        const cMax = Math.min(8, matA.cols);
        let maxAbs = 1e-6;
        for (let i = 0; i < matA.data.length; i++) maxAbs = Math.max(maxAbs, Math.abs(matA.data[i]));
        const cells: string[] = [];
        for (let r = 0; r < rMax; r++) {
          for (let c = 0; c < cMax; c++) {
            const v = matA.data[r * matA.cols + c];
            const alpha = (0.18 + 0.72 * (Math.abs(v) / maxAbs)).toFixed(2);
            const bg = v >= 0 ? `rgba(14,165,233,${alpha})` : `rgba(244,63,94,${alpha})`;
            cells.push(`<div style="background:${bg};padding:6px 4px;border-radius:4px;text-align:center;font-family:ui-monospace,monospace;font-size:10px;color:#f8fafc">${v.toFixed(2)}</div>`);
          }
        }
        visualHtml = `<div style="display:grid;grid-template-columns:repeat(${cMax},minmax(0,1fr));gap:4px;padding:8px;background:#020617;border-radius:8px;border:1px solid #1e293b">${cells.join('')}</div>`;
      }
    } else {
      visualHtml = `<pre style="margin:0;padding:10px;background:#020617;border:1px solid #1e293b;border-radius:8px;color:#93c5fd;font-size:10.5px;max-height:200px;overflow:auto;font-family:ui-monospace,monospace">${escapeHtml(wgslSource)}</pre>`;
    }

    host.innerHTML = `
      <div class="matlab-wb" style="border:1px solid #334155;border-radius:10px;background:#0f172a;color:#e2e8f0;padding:12px;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div>
            <div style="font-weight:700;font-size:13px;color:#f8fafc">🧮 ${escapeHtml(node.title || node.name)}</div>
            <div style="font-size:10.5px;color:#94a3b8;font-family:ui-monospace,monospace">
              Engine: ${hasWebGpu ? '⚡ WebGPU @compute Ready' : '⚙ Float64 SIMD (4-wide)'} · ${wsEntries.length} vars · ${s.res.elapsedMs}ms (${s.res.flopCount.toLocaleString()} FLOPs)
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm" data-mat-bench="1" style="background:#1e293b;color:#38bdf8;border:1px solid #38bdf8">⚡ Bench 64×64 GEMM</button>
            <button type="button" class="btn btn-sm" data-mat-export-m="1" style="background:#1e293b;color:#e2e8f0;border:1px solid #475569">⬇ .m Script</button>
            <button type="button" class="btn btn-sm" data-mat-reset="1" style="background:#1e293b;color:#e2e8f0;border:1px solid #475569">↺ Re-Run</button>
          </div>
        </div>

        ${
          s.bench
            ? `<div style="font-family:ui-monospace,monospace;font-size:11px;padding:6px 9px;border-radius:6px;background:rgba(14,165,233,0.14);border:1px solid rgba(56,189,248,0.4);color:#7dd3fc">
                ⚡ Benchmark (${s.bench.size}×${s.bench.size} GEMM): <strong>${escapeHtml(s.bench.backend)}</strong> · <strong>${s.bench.elapsedMs} ms</strong> · <strong>${s.bench.gflops} GFLOPS</strong> (chk=${s.bench.checksum})
              </div>`
            : ''
        }

        <div style="display:flex;gap:4px;flex-wrap:wrap">
          ${[
            ['fft_spectrum', '📊 FFT Spectrum'],
            ['line', '📈 Time Plot'],
            ['heatmap', '▦ Matrix Heatmap'],
            ['wgsl', '⚡ WebGPU WGSL']
          ]
            .map(
              ([id, lbl]) =>
                `<button type="button" data-mat-tab="${id}" style="padding:3px 9px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid ${s.activeTab === id ? '#38bdf8' : '#334155'};background:${s.activeTab === id ? 'rgba(14,165,233,0.22)' : '#1e293b'};color:${s.activeTab === id ? '#f8fafc' : '#94a3b8'}">${lbl}</button>`
            )
            .join('')}
        </div>

        ${visualHtml}

        ${
          node.showWorkspaceTable
            ? `
          <div style="border:1px solid #1e293b;border-radius:7px;overflow:hidden">
            <div style="padding:4px 8px;background:#1e293b;font-size:10px;font-weight:700;text-transform:uppercase;color:#94a3b8">Workspace Variables (${wsEntries.length})</div>
            <div style="max-height:115px;overflow:auto">
              <table style="width:100%;border-collapse:collapse;font-family:ui-monospace,monospace;font-size:10.5px">
                <thead><tr style="color:#64748b;border-bottom:1px solid #1e293b"><th style="text-align:left;padding:3px 8px">Name</th><th style="text-align:left;padding:3px 6px">Size</th><th style="text-align:left;padding:3px 6px">Class</th><th style="text-align:left;padding:3px 8px">Value</th></tr></thead>
                <tbody>
                  ${wsEntries
                    .slice(0, 12)
                    .map(
                      ([name, mat]) =>
                        `<tr style="border-bottom:1px solid rgba(30,41,59,0.6)"><td style="padding:3px 8px;color:#38bdf8;font-weight:600">${escapeHtml(name)}</td><td style="padding:3px 6px;color:#cbd5e1">${mat.rows}×${mat.cols}</td><td style="padding:3px 6px;color:${mat.isGpu ? '#c084fc' : '#94a3b8'}">${mat.isGpu ? 'gpuArray' : 'double'}</td><td style="padding:3px 8px;color:#e2e8f0;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(formatMatrixPreview(mat, 5))}</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
            : ''
        }

        ${
          node.showCommandWindow
            ? `
          <div style="display:flex;flex-direction:column;gap:5px">
            <div style="display:flex;gap:5px">
              <span style="font-family:ui-monospace,monospace;font-size:12px;color:#38bdf8;align-self:center;font-weight:700">&gt;&gt;</span>
              <input type="text" data-mat-cmd="1" placeholder="Enter MATLAB command (e.g. det(A), eig(A), inv(A)*b, magic(4), norm(x_sol))" style="flex:1;background:#020617;color:#f8fafc;border:1px solid #334155;border-radius:6px;padding:5px 8px;font-family:ui-monospace,monospace;font-size:11.5px" />
              <button type="button" data-mat-exec="1" style="background:#0ea5e9;color:#ffffff;border:none;border-radius:6px;padding:5px 11px;font-size:11.5px;font-weight:600;cursor:pointer">Run</button>
            </div>
            <pre data-mat-console="1" style="margin:0;padding:8px;background:#020617;border:1px solid #1e293b;border-radius:6px;color:#a7f3d0;font-family:ui-monospace,monospace;font-size:10.5px;max-height:110px;overflow:auto;white-space:pre-wrap">${escapeHtml(s.replLog.slice(-14).join('\n'))}</pre>
          </div>
        `
            : ''
        }
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('[data-mat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sess!.activeTab = btn.dataset.matTab || 'fft_spectrum';
        render();
      });
    });

    const cmdInp = host.querySelector<HTMLInputElement>('[data-mat-cmd]');
    const execCommand = () => {
      const cmd = (cmdInp?.value || '').trim();
      if (!cmd) return;
      const next = evaluateMatlabScript(cmd, sess!.res.workspace);
      sess!.res = {
        ...next,
        plots: next.plots.length > 0 ? next.plots : sess!.res.plots
      };
      sess!.replLog.push(`>> ${cmd}`);
      if (next.errors.length) sess!.replLog.push(...next.errors.map((e) => `Error: ${e}`));
      else if (next.stdout.length) sess!.replLog.push(...next.stdout);
      else sess!.replLog.push(`✓ OK (${next.elapsedMs}ms)`);
      render();
    };
    host.querySelector<HTMLButtonElement>('[data-mat-exec]')?.addEventListener('click', execCommand);
    cmdInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        execCommand();
      }
    });

    host.querySelector<HTMLButtonElement>('[data-mat-reset]')?.addEventListener('click', () => {
      const fresh = evaluateMatlabGraph(graph);
      sess!.res = fresh;
      sess!.replLog = [`% Re-evaluated MATLAB graph (${fresh.elapsedMs}ms)`, ...fresh.stdout];
      render();
    });

    host.querySelector<HTMLButtonElement>('[data-mat-export-m]')?.addEventListener('click', () => {
      const mSrc = exportGraphToMatlabMFile(graph);
      downloadFile(`${graph.title || 'leanui_model'}.m`, mSrc, 'text/plain;charset=utf-8');
      showToast(`⬇ Exported ${graph.title || 'leanui_model'}.m`);
    });

    host.querySelector<HTMLButtonElement>('[data-mat-bench]')?.addEventListener('click', () => {
      void runHardwareGemmBenchmark(64).then((res) => {
        sess!.bench = res;
        sess!.replLog.push(`⚡ GEMM 64x64 [${res.backend}]: ${res.elapsedMs}ms (${res.gflops} GFLOPS)`);
        render();
      });
    });
  };

  render();
}

/* =========================================================================
 * 2. INTERACTIVE SIMULINK SCOPE, ODE45, BODE, FFT & GPU BATCH SWEEP VIEW
 * ========================================================================= */

const simulinkUiState = new Map<
  string,
  {
    activeTab: 'scope' | 'fft' | 'bode' | 'wgsl';
    solverKind?: SimulinkSolverKind;
    stopTime?: number;
    kp?: number;
    ki?: number;
    kd?: number;
    showEnvelope: boolean;
  }
>();

export function mountSimulinkScopeWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: SimulinkScopeViewNode
): void {
  const key = `${graph.title}::${node.id}`;
  let cfg = simulinkUiState.get(key);
  if (!cfg) {
    cfg = {
      activeTab: node.defaultTab === 'fft' || node.defaultTab === 'bode' || node.defaultTab === 'wgsl' ? node.defaultTab : 'scope',
      showEnvelope: node.showGpuBatchSweep !== false
    };
    simulinkUiState.set(key, cfg);
  }

  const render = () => {
    const sim = simulateSimulinkModel(graph, {
      solverKind: cfg!.solverKind,
      stopTime: cfg!.stopTime,
      kp: cfg!.kp,
      ki: cfg!.ki,
      kd: cfg!.kd
    });
    const eff = collectEffectiveMatlabSimulinkGraph(graph);
    const pid = eff.blocks.find((b) => b.blockKind === 'pid');
    const kpVal = cfg!.kp ?? pid?.kp ?? 2.6;
    const kiVal = cfg!.ki ?? pid?.ki ?? 1.25;
    const kdVal = cfg!.kd ?? pid?.kd ?? 0.52;

    let plotHtml = '';
    if (cfg!.activeTab === 'scope') {
      plotHtml = renderSvgLinePlot(
        [
          { label: 'Reference', color: '#f59e0b', x: sim.time, y: sim.channels.Reference, dashed: true },
          { label: 'PlantOutput', color: '#10b981', x: sim.time, y: sim.channels.PlantOutput },
          { label: 'ControlEffort (×0.2)', color: '#38bdf8', x: sim.time, y: sim.channels.ControlEffort.map((v) => v * 0.2) }
        ],
        {
          xLabel: `Simulation Time (s) · Solver: ${sim.solverKind} (${sim.time.length} steps)`,
          envelope: cfg!.showEnvelope
            ? { x: sim.time, min: sim.batchSweep.minEnvelope, max: sim.batchSweep.maxEnvelope, color: '#10b981' }
            : undefined
        }
      );
    } else if (cfg!.activeTab === 'fft') {
      plotHtml = renderSvgLinePlot(
        [{ label: 'FFT |Y(f)|', color: '#38bdf8', x: sim.fftFreqsHz, y: sim.fftMag }],
        { xLabel: 'Frequency (Hz) · Radix-2 FFT of PlantOutput' }
      );
    } else if (cfg!.activeTab === 'bode') {
      plotHtml = renderSvgLinePlot(
        [{ label: 'Magnitude (dB)', color: '#a855f7', x: sim.bode.freqsHz.map((f) => Math.log10(f)), y: sim.bode.magDb }],
        { xLabel: 'log10(Frequency Hz) · Open-Loop Plant Bode Magnitude (dB)' }
      );
    } else {
      plotHtml = `<pre style="margin:0;padding:10px;background:#020617;border:1px solid #1e293b;border-radius:8px;color:#86efac;font-size:10.5px;max-height:205px;overflow:auto;font-family:ui-monospace,monospace">${escapeHtml(sim.wgslKernel)}</pre>`;
    }

    host.innerHTML = `
      <div class="simulink-wb" style="border:1px solid #334155;border-radius:10px;background:#0f172a;color:#e2e8f0;padding:12px;display:flex;flex-direction:column;gap:9px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div>
            <div style="font-weight:700;font-size:13px;color:#f8fafc">📐 ${escapeHtml(node.title || sim.modelName)}</div>
            <div style="font-size:10.5px;color:#94a3b8;font-family:ui-monospace,monospace">
              Solver: ${escapeHtml(sim.solverKind)} · ${sim.batchSweep.trajectories} Monte-Carlo GPU Runs · ${sim.elapsedMs}ms · ${sim.algebraicLoopDetected ? '⚠ Algebraic Loop' : '✓ 0 Algebraic Loops'}
            </div>
          </div>
          <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">
            <select data-sim-solver="1" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:6px;padding:3px 6px;font-size:11px">
              ${(
                [
                  ['ode45_dormand_prince', 'ODE45 (Dormand-Prince)'],
                  ['ode4_rk4', 'ODE4 (RK4 Fixed)'],
                  ['ode23_bogacki', 'ODE23 (Bogacki)'],
                  ['ode1_euler', 'ODE1 (Euler)'],
                  ['ode15s_bdf_stiff', 'ODE15s (Stiff)'],
                  ['discrete_fixed', 'Discrete Fixed']
                ] as const
              )
                .map(([id, lbl]) => `<option value="${id}"${sim.solverKind === id ? ' selected' : ''}>${lbl}</option>`)
                .join('')}
            </select>
            <button type="button" data-sim-env="1" style="background:#1e293b;color:${cfg!.showEnvelope ? '#34d399' : '#94a3b8'};border:1px solid ${cfg!.showEnvelope ? '#10b981' : '#475569'};border-radius:6px;padding:3px 8px;font-size:11px;cursor:pointer">⚡ GPU Envelope</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:7px 9px;background:#020617;border:1px solid #1e293b;border-radius:7px;font-size:10.5px;font-family:ui-monospace,monospace">
          <label style="display:flex;flex-direction:column;gap:2px">
            <span style="color:#94a3b8">Kp = <strong style="color:#38bdf8">${kpVal.toFixed(2)}</strong></span>
            <input type="range" data-sim-kp="1" min="0.2" max="8" step="0.2" value="${kpVal}" />
          </label>
          <label style="display:flex;flex-direction:column;gap:2px">
            <span style="color:#94a3b8">Ki = <strong style="color:#34d399">${kiVal.toFixed(2)}</strong></span>
            <input type="range" data-sim-ki="1" min="0" max="5" step="0.1" value="${kiVal}" />
          </label>
          <label style="display:flex;flex-direction:column;gap:2px">
            <span style="color:#94a3b8">Kd = <strong style="color:#f59e0b">${kdVal.toFixed(2)}</strong></span>
            <input type="range" data-sim-kd="1" min="0" max="3" step="0.05" value="${kdVal}" />
          </label>
        </div>

        <div style="display:flex;gap:4px;flex-wrap:wrap">
          ${[
            ['scope', '📈 Time Scope'],
            ['fft', '📊 FFT Spectrum'],
            ['bode', '〰 Bode Plot'],
            ['wgsl', '⚡ WGSL RK4 Batch']
          ]
            .map(
              ([id, lbl]) =>
                `<button type="button" data-sim-tab="${id}" style="padding:3px 9px;border-radius:6px;font-size:11px;cursor:pointer;border:1px solid ${cfg!.activeTab === id ? '#10b981' : '#334155'};background:${cfg!.activeTab === id ? 'rgba(16,185,129,0.22)' : '#1e293b'};color:${cfg!.activeTab === id ? '#f8fafc' : '#94a3b8'}">${lbl}</button>`
            )
            .join('')}
        </div>

        ${plotHtml}

        <div style="display:flex;gap:10px;flex-wrap:wrap;font-family:ui-monospace,monospace;font-size:10.5px;padding:6px 9px;border-radius:6px;background:#020617;border:1px solid #1e293b">
          <span><span style="color:#f59e0b">━━</span> Ref</span>
          <span><span style="color:#10b981">━━</span> Plant y(t)</span>
          <span><span style="color:#38bdf8">━━</span> u(t)×0.2</span>
          <span style="margin-left:auto;color:#cbd5e1">Rise: <strong>${sim.stepMetrics.riseTimeSec}s</strong></span>
          <span style="color:#cbd5e1">Settle: <strong>${sim.stepMetrics.settlingTimeSec}s</strong></span>
          <span style="color:${sim.stepMetrics.overshootPct > 25 ? '#fbbf24' : '#34d399'}">Overshoot: <strong>${sim.stepMetrics.overshootPct}%</strong></span>
          <span style="color:#cbd5e1">SS Err: <strong>${sim.stepMetrics.steadyStateError}</strong></span>
        </div>
      </div>
    `;

    host.querySelectorAll<HTMLButtonElement>('[data-sim-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cfg!.activeTab = (btn.dataset.simTab as typeof cfg.activeTab) || 'scope';
        render();
      });
    });
    host.querySelector<HTMLSelectElement>('[data-sim-solver]')?.addEventListener('change', (e) => {
      cfg!.solverKind = (e.currentTarget as HTMLSelectElement).value as SimulinkSolverKind;
      render();
    });
    host.querySelector<HTMLButtonElement>('[data-sim-env]')?.addEventListener('click', () => {
      cfg!.showEnvelope = !cfg!.showEnvelope;
      render();
    });
    host.querySelector<HTMLInputElement>('[data-sim-kp]')?.addEventListener('input', (e) => {
      cfg!.kp = Number((e.currentTarget as HTMLInputElement).value);
      render();
    });
    host.querySelector<HTMLInputElement>('[data-sim-ki]')?.addEventListener('input', (e) => {
      cfg!.ki = Number((e.currentTarget as HTMLInputElement).value);
      render();
    });
    host.querySelector<HTMLInputElement>('[data-sim-kd]')?.addEventListener('input', (e) => {
      cfg!.kd = Number((e.currentTarget as HTMLInputElement).value);
      render();
    });
  };

  render();
}
