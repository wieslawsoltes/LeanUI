import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import { verifyGraph } from '@leanui/verifier';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 maintained CodeGen targets + SVG diagrams & Verifier support MATLAB Engine & Simulink presets with 0 errors', () => {
  for (const key of ['matlab_engine_gpu_studio', 'simulink_flight_control_studio']) {
    const graph = clonePreset(key);
    const ver = verifyGraph(graph);
    assert.equal(
      ver.errorCount,
      0,
      `${key} must verify with 0 errors: ${JSON.stringify(ver.diagnostics.filter((d) => d.severity === 'error'))}`
    );

    const lean = generateLeanSpec(graph, { importLeanUI: false });
    assert.ok(lean.includes('MatlabMatrixSpec') && lean.includes('MatlabGpuKernelSpec'), `${key} Lean 4 must emit MATLAB/GPU specs`);
    assert.ok(lean.includes(':= by decide'), `${key} Lean 4 must emit decidable theorems`);

    const tsx = generateReactTsx(graph);
    assert.ok(tsx.includes('LEANUI_MATLAB_M_SCRIPT') && tsx.includes('LEANUI_MATLAB_WGSL_KERNEL'), `${key} React TSX must emit MATLAB runtime`);

    const html = generateStandaloneHtml(graph);
    assert.ok(html.includes('__LEANUI_MATLAB__'), `${key} HTML must embed MATLAB/Simulink runtime`);

    const uno = generateUnoReactorCs(graph);
    assert.ok(uno.includes('LeanUiMatlabSimulinkEngine') && uno.includes('WebGpuComputeWgsl'), `${key} Uno C# must emit engine specs`);

    const ferro = generateFerroUIRs(graph);
    assert.ok(ferro.includes('MATLAB_WEBGPU_WGSL') && ferro.includes('MatlabMatrixSpec'), `${key} FerroUI Rust must emit SIMD/WGSL specs`);

    const svg = renderDiagramSvg(graph, { theme: 'dark' });
    assert.ok(svg.svg.includes('<svg') && svg.svg.includes('</svg>'), `${key} SVG diagram must render cleanly`);
  }

  // Verifier catches MAT002 (WebGPU workgroup > 1024) & SIM001 (invalid solver horizon)
  const badMat = clonePreset('matlab_engine_gpu_studio');
  const ker = badMat.nodes.find((n) => n.kind === 'matlab_gpu_kernel_atom');
  ker.workgroupX = 64;
  ker.workgroupY = 64; // 4096 > 1024
  assert.ok(verifyGraph(badMat).diagnostics.some((d) => d.code === 'MAT002'));

  const badSim = clonePreset('simulink_flight_control_studio');
  const slv = badSim.nodes.find((n) => n.kind === 'simulink_solver');
  slv.stopTime = 0;
  assert.ok(verifyGraph(badSim).diagnostics.some((d) => d.code === 'SIM001'));
});
