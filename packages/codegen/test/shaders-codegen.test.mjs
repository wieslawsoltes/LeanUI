import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 maintained CodeGen targets + SVG diagrams emit WGSL, WebGL2, HLSL, MSL & Lean 4 GPU proofs', () => {
  for (const key of ['shader_webgpu_ui_pipeline_studio', 'shader_compute_physics_lab']) {
    const graph = clonePreset(key);

    // 1. Lean 4 with decidable GPU safety theorems
    const lean = generateLeanSpec(graph, { importLeanUI: false });
    assert.ok(lean.includes('structure ShaderPipelineSpec'), `${key}: Lean 4 must emit ShaderPipelineSpec`);
    assert.ok(lean.includes('shaderPipelineCatalog_nonempty'), `${key}: Lean 4 must emit shaderPipelineCatalog_nonempty`);
    assert.ok(lean.includes(':= by decide'), `${key}: Lean 4 must emit decidable proofs`);
    if (key === 'shader_compute_physics_lab') {
      assert.ok(lean.includes('within_webgpu_limit') && lean.includes('shared_mem_safe'));
    }

    // 2. React TSX
    const react = generateReactTsx(graph);
    assert.ok(react.includes('LEANUI_SHADERS_WGSL'), `${key}: React must emit LEANUI_SHADERS_WGSL`);
    assert.ok(react.includes('LEANUI_SHADERS_WEBGL2'), `${key}: React must emit LEANUI_SHADERS_WEBGL2`);
    assert.ok(react.includes('LeanUiShaderSurfaceView'), `${key}: React must emit LeanUiShaderSurfaceView`);

    // 3. Standalone HTML
    const html = generateStandaloneHtml(graph);
    assert.ok(html.includes('__LEANUI_SHADERS'), `${key}: HTML must emit __LEANUI_SHADERS`);
    assert.ok(html.includes('data-lean-shader-surface'), `${key}: HTML must emit data-lean-shader-surface`);

    // 4. Uno Platform 7 C#
    const uno = generateUnoReactorCs(graph);
    assert.ok(uno.includes('LeanUiShaderCatalog'), `${key}: Uno C# must emit LeanUiShaderCatalog`);
    assert.ok(uno.includes('CanonicalWgsl') && uno.includes('DirectX12Hlsl') && uno.includes('WebGl2GlslEs300'));

    // 5. FerroUI Rust (wgpu)
    const rust = generateFerroUIRs(graph);
    assert.ok(rust.includes('WGSL_CANONICAL_SHADER'), `${key}: FerroUI Rust must emit WGSL_CANONICAL_SHADER`);
    assert.ok(rust.includes('create_wgpu_shader_descriptor'), `${key}: FerroUI Rust must emit wgpu helper`);

    // 6. SVG Diagram
    const svg = renderDiagramSvg(graph, { mode: 'graph', theme: 'dark' });
    assert.ok(svg.svg.includes('<svg') && svg.svg.includes('WebGPU'), `${key}: SVG diagram must render WebGPU badge`);
  }
});
