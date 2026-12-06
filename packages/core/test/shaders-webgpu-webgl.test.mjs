import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MODULE_TEMPLATES,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  ShaderComputeRuntime,
  TIER0_ATOMIC_NODE_KINDS,
  clonePreset,
  compileEffectiveShaderGraph,
  createDefaultNode,
  defaultAtomicBlockRegistry,
  getNodePorts,
  getSubPaletteForKind,
  isPortCompatible,
  shaderComputeStudioToSubGraph,
  shaderComputeToSubGraph,
  shaderFragmentToSubGraph,
  shaderPipelineToSubGraph,
  shaderVertexToSubGraph,
  uiShaderEffectToSubGraph,
  uiShaderSurfaceToSubGraph
} from '../dist/index.js';

const SHADER_ATOM_KINDS = [
  'shader_uniform_atom',
  'shader_expr_atom',
  'shader_vertex_attr_atom',
  'shader_buffer_atom',
  'shader_workgroup_atom'
];

const SHADER_COMPLEX_KINDS = [
  'shader_vertex_stage',
  'shader_fragment_stage',
  'shader_compute_stage',
  'shader_pipeline',
  'ui_shader_effect',
  'ui_shader_surface',
  'shader_compute_studio'
];

test('All 12 Shader/GPU kinds exist with ports, sub-palettes & Rule 8 pure Tier 0 decomposition', () => {
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 82);
  assert.equal(PRESET_LIST.length, 55);
  assert.equal(SOLUTION_TEMPLATES.length, 39);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);

  for (const k of SHADER_ATOM_KINDS) {
    assert.ok(TIER0_ATOMIC_NODE_KINDS.has(k), `${k} must be Tier 0 atomic`);
    const n = createDefaultNode(k, 1, 0, 0);
    const ports = getNodePorts(n);
    assert.ok(ports.inputs.length + ports.outputs.length > 0, `${k} must expose typed ports`);
  }

  for (const k of SHADER_COMPLEX_KINDS) {
    assert.ok(!TIER0_ATOMIC_NODE_KINDS.has(k), `${k} must be a complex block`);
    const sp = getSubPaletteForKind(k);
    assert.ok(sp && sp.recommendedKinds.length >= 2, `${k} must have a Contextual Sub-Palette`);
    const proto = defaultAtomicBlockRegistry.getCanonical(k);
    assert.ok(proto.graph.nodes.length >= 2, `${k} canonical prototype must have >= 2 Tier 0 atoms`);
    for (const atom of proto.graph.nodes) {
      assert.ok(TIER0_ATOMIC_NODE_KINDS.has(atom.kind), `${k} atom ${atom.kind} must be pure Tier 0`);
    }
  }

  // Cross-domain integration: MathSignal -> ShaderExpr AND ShaderPipeline -> UI Card style port
  const mathOp = createDefaultNode('math_op', 1, 0, 0);
  const shExpr = createDefaultNode('shader_expr_atom', 2, 0, 0);
  const uiFx = createDefaultNode('ui_shader_effect', 3, 0, 0);
  const card = createDefaultNode('card', 4, 0, 0);
  assert.equal(isPortCompatible(getNodePorts(mathOp).outputs[0], getNodePorts(shExpr).inputs[0]), true);
  assert.equal(isPortCompatible(getNodePorts(uiFx).outputs[0], getNodePorts(card).inputs.find((p) => p.id === 'style')), true);
});

test('All 7 bidirectional Shader toSubGraph converters produce valid non-empty sub-graphs', () => {
  const sgs = [
    shaderVertexToSubGraph(createDefaultNode('shader_vertex_stage', 1, 0, 0)),
    shaderFragmentToSubGraph(createDefaultNode('shader_fragment_stage', 2, 0, 0)),
    shaderComputeToSubGraph(createDefaultNode('shader_compute_stage', 3, 0, 0)),
    shaderPipelineToSubGraph(createDefaultNode('shader_pipeline', 4, 0, 0)),
    uiShaderEffectToSubGraph(createDefaultNode('ui_shader_effect', 5, 0, 0)),
    uiShaderSurfaceToSubGraph(createDefaultNode('ui_shader_surface', 6, 0, 0)),
    shaderComputeStudioToSubGraph(createDefaultNode('shader_compute_studio', 7, 0, 0))
  ];
  for (const sg of sgs) {
    assert.ok(sg.nodes.length >= 2, `SubGraph '${sg.title}' must contain >= 2 nodes`);
    assert.ok(sg.edges.length >= 1, `SubGraph '${sg.title}' must contain >= 1 edge`);
  }
});

test('WGSL canonical compiler integrates Math & Physics nodes and transpiles to all 6 industry shader formats', () => {
  const uiGraph = clonePreset('shader_webgpu_ui_pipeline_studio');
  const uiCompiled = compileEffectiveShaderGraph(uiGraph);
  assert.equal(uiCompiled.compiledPipelines.length, 1);
  const uiPipe = uiCompiled.compiledPipelines[0];
  assert.ok(uiPipe.mathDecls.length >= 2, 'Must lift math_const and math_op into WGSL consts');
  assert.ok(uiPipe.wgsl.includes('@vertex') && uiPipe.wgsl.includes('@fragment'));
  assert.ok(uiPipe.targets.webgl2_glsl.includes('#version 300 es'));
  assert.ok(uiPipe.targets.vulkan_glsl.includes('#version 450'));
  assert.ok(uiPipe.targets.hlsl.includes('SV_Position') && uiPipe.targets.hlsl.includes('SV_Target'));
  assert.ok(uiPipe.targets.msl.includes('#include <metal_stdlib>'));
  assert.ok(uiPipe.targets.spirv_asm.includes('OpCapability Shader'));

  const compGraph = clonePreset('shader_compute_physics_lab');
  const compCompiled = compileEffectiveShaderGraph(compGraph);
  const compPipe = compCompiled.compiledPipelines[0];
  assert.ok(compPipe.wgsl.includes('@compute @workgroup_size(64, 1, 1)'));
  assert.ok(compPipe.targets.vulkan_glsl.includes('local_size_x = 64'));
  assert.ok(compPipe.targets.hlsl.includes('[numthreads(64, 1, 1)]'));
  assert.ok(compPipe.targets.msl.includes('kernel void'));
  assert.ok(compPipe.targets.spirv_asm.includes('OpEntryPoint GLCompute'));
});

test('High-speed zero-GC ShaderComputeRuntime runs 500 dispatches x 256 particles cleanly in < 150ms', () => {
  const compGraph = clonePreset('shader_compute_physics_lab');
  const bundle = compileEffectiveShaderGraph(compGraph).compiledPipelines[0];
  const rt = new ShaderComputeRuntime(bundle, 256);
  const t0 = performance.now();
  for (let i = 0; i < 500; i++) {
    rt.dispatch(0.016, i % 2 === 0 ? 'physics_verlet_particles' : 'nbody_attractor');
  }
  const elapsedMs = performance.now() - t0;
  const tel = rt.getTelemetry();
  assert.equal(tel.dispatchCount, 500);
  assert.equal(tel.particleCount, 256);
  assert.ok(Number.isFinite(tel.avgEnergy) && tel.avgEnergy >= 0);
  assert.ok(elapsedMs < 150, `Expected 500x256 GPU compute dispatches < 150ms, took ${elapsedMs.toFixed(1)}ms`);
});
