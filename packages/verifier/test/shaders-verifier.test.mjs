import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate
} from '@leanui/core';
import { verifyGraph } from '../dist/index.js';

test('Both flagship Shader presets and both Shader solution templates pass verification with 0 errors', () => {
  for (const key of ['shader_webgpu_ui_pipeline_studio', 'shader_compute_physics_lab']) {
    const graph = clonePreset(key);
    const res = verifyGraph(graph);
    assert.equal(res.errorCount, 0, `Preset ${key} failed: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`);
  }

  for (const tplId of ['webgpu_shader_ui_starter', 'gpu_physics_and_3d_engine_suite']) {
    const sln = createSolutionFromTemplate(tplId, 'AcmeGpu');
    for (const proj of sln.projects) {
      for (const mod of proj.modules) {
        const res = verifyGraph(mod.graph);
        assert.equal(res.errorCount, 0, `Solution template ${tplId} module ${mod.name} failed: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`);
      }
    }
  }
});

test('Verifier reports SHD001, SHD002, SHD003, and SHD004 on invalid GPU shader configurations', () => {
  const u1 = createDefaultNode('shader_uniform_atom', 1, 0, 0);
  u1.groupIndex = 0; u1.bindingIndex = 0;
  const u2 = createDefaultNode('shader_uniform_atom', 2, 0, 0);
  u2.groupIndex = 0; u2.bindingIndex = 0; // Duplicate @group(0) @binding(0) -> SHD001

  const wg = createDefaultNode('shader_workgroup_atom', 3, 0, 0);
  wg.sizeX = 32; wg.sizeY = 16; wg.sizeZ = 1; // 512 > 256 WebGPU limit -> SHD002

  const fs = createDefaultNode('shader_fragment_stage', 4, 0, 0);
  fs.primaryHex = 'not-a-hex'; // SHD003

  const surf = createDefaultNode('ui_shader_surface', 5, 0, 0);
  surf.widthPx = 16; // < 64 -> SHD004

  const res = verifyGraph({
    title: 'InvalidShaderTest',
    nodes: [u1, u2, wg, fs, surf],
    edges: []
  });

  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('SHD001'), 'Expected SHD001 for duplicate uniform binding');
  assert.ok(codes.has('SHD002'), 'Expected SHD002 for exceeding WebGPU 256 workgroup invocation limit');
  assert.ok(codes.has('SHD003'), 'Expected SHD003 for invalid fragment hex color');
  assert.ok(codes.has('SHD004'), 'Expected SHD004 for invalid ui_shader_surface width');
});
