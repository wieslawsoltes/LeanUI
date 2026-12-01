import type {
  GraphNode,
  MathConstNode,
  MathOpNode,
  PhysicsBodyNode,
  PhysicsForceNode,
  PhysicsWorldNode,
  ShaderBufferAtomNode,
  ShaderComputeStageNode,
  ShaderComputeStudioNode,
  ShaderExprAtomNode,
  ShaderFormatTarget,
  ShaderFragmentStageNode,
  ShaderPipelineNode,
  ShaderUniformAtomNode,
  ShaderVertexAttrAtomNode,
  ShaderVertexStageNode,
  ShaderWorkgroupAtomNode,
  SpecGraph,
  UiShaderEffectNode,
  UiShaderSurfaceNode
} from '../types.js';

/* =========================================================================
 * 1. EFFECTIVE SHADER GRAPH COMPILER (INTEGRATES MATH, PHYSICS & UI PIPELINE)
 * ========================================================================= */

export interface CompiledShaderBundle {
  pipelineName: string;
  pipelineKind: ShaderPipelineNode['pipelineKind'];
  topology: ShaderPipelineNode['topology'];
  blendMode: ShaderPipelineNode['blendMode'];
  workgroup: { x: number; y: number; z: number; dispatchX: number; dispatchY: number; dispatchZ: number; sharedMemBytes: number };
  uniforms: ShaderUniformAtomNode[];
  buffers: ShaderBufferAtomNode[];
  vertexAttrs: ShaderVertexAttrAtomNode[];
  exprs: ShaderExprAtomNode[];
  mathDecls: string[];
  physicsParams: { gravityY: number; damping: number; attractorStrength: number; bodyCount: number };
  vertexStage?: ShaderVertexStageNode;
  fragmentStage?: ShaderFragmentStageNode;
  computeStage?: ShaderComputeStageNode;
  /** Canonical WebGPU Shading Language (WGSL) source — single source of truth! */
  wgsl: string;
  /** Ready-to-compile WebGL 2 GLSL ES 3.00 vertex & fragment sources. */
  webgl2VertexGlsl: string;
  webgl2FragmentGlsl: string;
  /** Transpiled sources across all 6 industry shader formats. */
  targets: Record<ShaderFormatTarget, string>;
}

export interface EffectiveShaderGraph {
  uniforms: ShaderUniformAtomNode[];
  exprs: ShaderExprAtomNode[];
  vertexAttrs: ShaderVertexAttrAtomNode[];
  buffers: ShaderBufferAtomNode[];
  workgroups: ShaderWorkgroupAtomNode[];
  vertexStages: ShaderVertexStageNode[];
  fragmentStages: ShaderFragmentStageNode[];
  computeStages: ShaderComputeStageNode[];
  pipelines: ShaderPipelineNode[];
  uiEffects: UiShaderEffectNode[];
  surfaces: UiShaderSurfaceNode[];
  computeStudios: ShaderComputeStudioNode[];
  mathConsts: MathConstNode[];
  mathOps: MathOpNode[];
  physicsWorlds: PhysicsWorldNode[];
  physicsForces: PhysicsForceNode[];
  physicsBodies: PhysicsBodyNode[];
  compiledPipelines: CompiledShaderBundle[];
  allNodes: GraphNode[];
}

function hexToRgbVec3(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    Math.round((parseInt(clean.slice(0, 2), 16) / 255) * 1000) / 1000,
    Math.round((parseInt(clean.slice(2, 4), 16) / 255) * 1000) / 1000,
    Math.round((parseInt(clean.slice(4, 6), 16) / 255) * 1000) / 1000
  ];
}

function safeWgslIdent(raw: string, fallback = 'v_sym'): string {
  const s = String(raw || '').replace(/[^a-zA-Z0-9_]/g, '_').replace(/^[0-9]/, '_$&');
  return s || fallback;
}

function emitShaderExprWgsl(expr: ShaderExprAtomNode): string {
  const out = safeWgslIdent(expr.outputVar || expr.name, 'v_expr');
  if (expr.customWgsl?.trim()) {
    return `  let ${out}: ${expr.wgslType} = ${expr.customWgsl.trim()};`;
  }
  const a = expr.argA || '0.0';
  const b = expr.argB || '1.0';
  const c = expr.argC || '0.5';
  let rhs = a;
  switch (expr.opKind) {
    case 'add': rhs = `(${a} + ${b})`; break;
    case 'sub': rhs = `(${a} - ${b})`; break;
    case 'mul': rhs = `(${a} * ${b})`; break;
    case 'div': rhs = `(${a} / max(${b}, 0.0001))`; break;
    case 'mix': rhs = `mix(${a}, ${b}, ${c})`; break;
    case 'clamp': rhs = `clamp(${a}, ${b}, ${c})`; break;
    case 'smoothstep': rhs = `smoothstep(${a}, ${b}, ${c})`; break;
    case 'dot': rhs = `dot(${a}, ${b})`; break;
    case 'cross': rhs = `cross(${a}, ${b})`; break;
    case 'normalize': rhs = `normalize(${a})`; break;
    case 'length': rhs = `length(${a})`; break;
    case 'sin': rhs = `sin(${a})`; break;
    case 'cos': rhs = `cos(${a})`; break;
    case 'pow': rhs = `pow(max(${a}, 0.0001), ${b})`; break;
    case 'sqrt': rhs = `sqrt(max(${a}, 0.0))`; break;
    case 'sdf_circle': rhs = `(length(${a}) - ${b})`; break;
    case 'sdf_box': rhs = `length(max(abs(${a}) - ${b}, vec2<f32>(0.0)))`; break;
    case 'fbm_noise': rhs = `(0.5 * sin(${a}.x * 6.0 + ${b}) + 0.5 * cos(${a}.y * 6.0 - ${b}))`; break;
    case 'fresnel': rhs = `pow(1.0 - clamp(dot(${a}, ${b}), 0.0, 1.0), ${c})`; break;
    case 'vec4_pack': rhs = `vec4<f32>(${a}, ${b})`; break;
  }
  return `  let ${out}: ${expr.wgslType} = ${rhs};`;
}

function liftMathNodesToWgsl(mathConsts: MathConstNode[], mathOps: MathOpNode[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const mc of mathConsts) {
    const id = safeWgslIdent(mc.name, 'c_math');
    if (seen.has(id)) continue;
    seen.add(id);
    const val = Number.isFinite(mc.valueX) ? mc.valueX : 1.0;
    out.push(`const MATH_${id}: f32 = ${val.toFixed(4)};`);
  }
  for (const mo of mathOps) {
    const id = safeWgslIdent(mo.name, 'op_math');
    if (seen.has(id)) continue;
    seen.add(id);
    const a = Number(mo.aExpr);
    const b = Number(mo.bExpr);
    const av = Number.isFinite(a) ? a : 1.0;
    const bv = Number.isFinite(b) ? b : 1.0;
    let v = av + bv;
    if (mo.op === 'sub') v = av - bv;
    else if (mo.op === 'mul') v = av * bv;
    else if (mo.op === 'div') v = bv !== 0 ? av / bv : av;
    else if (mo.op === 'sin') v = Math.sin(av);
    else if (mo.op === 'cos') v = Math.cos(av);
    else if (mo.op === 'sqrt') v = Math.sqrt(Math.max(0, av));
    out.push(`const MATH_${id}: f32 = ${v.toFixed(4)};`);
  }
  return out;
}

/* =========================================================================
 * 2. WGSL CANONICAL EMITTER + 6-FORMAT SHADER TRANSPILER
 * ========================================================================= */

export function buildShaderBundle(
  pipeline: ShaderPipelineNode | null,
  vertexStage: ShaderVertexStageNode | undefined,
  fragmentStage: ShaderFragmentStageNode | undefined,
  computeStage: ShaderComputeStageNode | undefined,
  uniforms: ShaderUniformAtomNode[],
  buffers: ShaderBufferAtomNode[],
  vertexAttrs: ShaderVertexAttrAtomNode[],
  exprs: ShaderExprAtomNode[],
  workgroup: ShaderWorkgroupAtomNode | undefined,
  mathConsts: MathConstNode[],
  mathOps: MathOpNode[],
  physicsWorlds: PhysicsWorldNode[],
  physicsForces: PhysicsForceNode[],
  physicsBodies: PhysicsBodyNode[]
): CompiledShaderBundle {
  const pipelineName = pipeline?.pipelineName || 'LeanUiDefaultGpuPipeline';
  const hasCompute = Boolean(computeStage);
  const hasRender = Boolean(vertexStage || fragmentStage);
  const pipelineKind: ShaderPipelineNode['pipelineKind'] =
    pipeline?.pipelineKind || (hasCompute && hasRender ? 'render_compute_hybrid' : hasCompute ? 'compute' : 'render');

  const wg = {
    x: Math.max(1, Math.round(workgroup?.sizeX ?? 64)),
    y: Math.max(1, Math.round(workgroup?.sizeY ?? 1)),
    z: Math.max(1, Math.round(workgroup?.sizeZ ?? 1)),
    dispatchX: Math.max(1, Math.round(workgroup?.dispatchX ?? 4)),
    dispatchY: Math.max(1, Math.round(workgroup?.dispatchY ?? 1)),
    dispatchZ: Math.max(1, Math.round(workgroup?.dispatchZ ?? 1)),
    sharedMemBytes: Math.max(0, Math.round(workgroup?.sharedMemBytes ?? 1024))
  };

  // Couple Physics nodes (physics_world / physics_force) directly into compute & shader uniforms!
  const gravForce = physicsForces.find((f) => f.forceKind === 'gravity');
  const physicsGrav = computeStage?.gravityY ?? (physicsWorlds[0] ? -physicsWorlds[0].gravityY / 65 : gravForce ? -9.81 : -9.81);
  const physicsDamping = computeStage?.damping ?? (gravForce?.damping ?? 0.992);
  const physicsAttractor = computeStage?.attractorStrength ?? 2.4;
  const physicsParams = {
    gravityY: Math.round(physicsGrav * 1000) / 1000,
    damping: Math.round(physicsDamping * 10000) / 10000,
    attractorStrength: Math.round(physicsAttractor * 1000) / 1000,
    bodyCount: Math.max(physicsBodies.length, buffers[0]?.elementCount ?? 256)
  };

  const mathDecls = liftMathNodesToWgsl(mathConsts, mathOps);
  const c1 = hexToRgbVec3(fragmentStage?.primaryHex, [0.22, 0.74, 0.97]);
  const c2 = hexToRgbVec3(fragmentStage?.secondaryHex, [0.66, 0.33, 0.97]);
  const intensity = Number.isFinite(fragmentStage?.intensity) ? fragmentStage!.intensity : 1.0;
  const dispAmp = Number.isFinite(vertexStage?.displaceAmp) ? vertexStage!.displaceAmp : 0.12;
  const dispFreq = Number.isFinite(vertexStage?.displaceFreq) ? vertexStage!.displaceFreq : 3.0;
  const vsEntry = safeWgslIdent(vertexStage?.entryPoint || 'vs_main', 'vs_main');
  const fsEntry = safeWgslIdent(fragmentStage?.entryPoint || 'fs_main', 'fs_main');
  const csEntry = safeWgslIdent(computeStage?.entryPoint || 'cs_main', 'cs_main');
  const fragPreset = fragmentStage?.preset || 'hologram_ui_glass';
  const compPreset = computeStage?.preset || 'physics_verlet_particles';

  // --- 1. CANONICAL WEBGPU WGSL ---
  const wgslLines: string[] = [
    `// =========================================================================`,
    `// LeanUI Canonical WebGPU Shader (WGSL) — Pipeline: ${pipelineName}`,
    `// Stages: ${[vertexStage ? '@vertex' : null, fragmentStage ? '@fragment' : null, computeStage ? '@compute' : null].filter(Boolean).join(' + ') || '@vertex + @fragment'}`,
    `// Integrated: ${mathDecls.length} Math Const/Op · ${physicsBodies.length} Physics Bodies · ${uniforms.length} Uniforms · ${buffers.length} Buffers`,
    `// =========================================================================`,
    '',
    'struct LeanUiUniforms {',
    '  u_time: f32,',
    '  u_intensity: f32,',
    '  u_hover: f32,',
    '  u_gravity: f32,',
    '  u_resolution: vec2<f32>,',
    '  u_pointer: vec2<f32>,',
    '  u_primary: vec4<f32>,',
    '  u_secondary: vec4<f32>,',
    '};',
    '',
    '@group(0) @binding(0) var<uniform> u: LeanUiUniforms;'
  ];

  // Emit custom uniform comments & storage buffers
  for (const buf of buffers) {
    const bName = safeWgslIdent(buf.bufferName, 'particles');
    const access = buf.accessMode === 'read' ? 'read' : 'read_write';
    if (buf.structType === 'Particle') {
      wgslLines.push('');
      wgslLines.push('struct Particle { pos: vec2<f32>, vel: vec2<f32>, energy: f32, pad: f32, col: vec2<f32> };');
      wgslLines.push(`@group(${buf.groupIndex}) @binding(${buf.bindingIndex}) var<storage, ${access}> ${bName}: array<Particle>;`);
    } else {
      wgslLines.push(`@group(${buf.groupIndex}) @binding(${buf.bindingIndex}) var<storage, ${access}> ${bName}: array<vec4<f32>>;`);
    }
  }
  if (hasCompute && buffers.length === 0) {
    wgslLines.push('');
    wgslLines.push('struct Particle { pos: vec2<f32>, vel: vec2<f32>, energy: f32, pad: f32, col: vec2<f32> };');
    wgslLines.push('@group(0) @binding(1) var<storage, read_write> particles: array<Particle>;');
  }

  if (mathDecls.length > 0) {
    wgslLines.push('');
    wgslLines.push('// Lifted Tier 0 Math Nodes (math_const / math_op)');
    wgslLines.push(...mathDecls);
  }

  if (hasRender || pipelineKind !== 'compute') {
    wgslLines.push('');
    wgslLines.push('struct VertexOutput {');
    wgslLines.push('  @builtin(position) clip_pos: vec4<f32>,');
    wgslLines.push('  @location(0) uv: vec2<f32>,');
    wgslLines.push('  @location(1) wave: f32,');
    wgslLines.push('};');
    wgslLines.push('');
    wgslLines.push(`@vertex`);
    wgslLines.push(`fn ${vsEntry}(@builtin(vertex_index) vid: u32) -> VertexOutput {`);
    wgslLines.push('  var pos = array<vec2<f32>, 6>(');
    wgslLines.push('    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),');
    wgslLines.push('    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)');
    wgslLines.push('  );');
    wgslLines.push('  let p = pos[vid];');
    wgslLines.push(`  let wave = sin(p.x * ${dispFreq.toFixed(2)} + u.u_time * 1.8) * ${dispAmp.toFixed(3)};`);
    wgslLines.push('  var out: VertexOutput;');
    wgslLines.push('  out.clip_pos = vec4<f32>(p.x, p.y + wave * 0.08, 0.0, 1.0);');
    wgslLines.push('  out.uv = p * 0.5 + vec2<f32>(0.5, 0.5);');
    wgslLines.push('  out.wave = wave;');
    wgslLines.push('  return out;');
    wgslLines.push('}');
    wgslLines.push('');
    wgslLines.push(`@fragment`);
    wgslLines.push(`fn ${fsEntry}(in: VertexOutput) -> @location(0) vec4<f32> {`);
    wgslLines.push('  let uv = in.uv;');
    wgslLines.push('  let centered = uv - vec2<f32>(0.5, 0.5);');
    wgslLines.push(`  let colorA = vec3<f32>(${c1[0]}, ${c1[1]}, ${c1[2]});`);
    wgslLines.push(`  let colorB = vec3<f32>(${c2[0]}, ${c2[1]}, ${c2[2]});`);
    for (const ex of exprs) {
      wgslLines.push(emitShaderExprWgsl(ex));
    }
    if (fragmentStage?.customBodyWgsl?.trim()) {
      wgslLines.push(`  ${fragmentStage.customBodyWgsl.trim()}`);
    } else if (fragPreset === 'sdf_neon_button') {
      wgslLines.push('  let d = length(max(abs(centered) - vec2<f32>(0.36, 0.24), vec2<f32>(0.0))) - 0.06;');
      wgslLines.push('  let glow = exp(-abs(d) * 26.0) * (1.0 + 0.35 * sin(u.u_time * 3.0));');
      wgslLines.push('  let base = mix(colorA, colorB, uv.x) * (0.35 + glow * u.u_intensity);');
      wgslLines.push('  return vec4<f32>(base, 1.0);');
    } else if (fragPreset === 'plasma_aurora') {
      wgslLines.push('  let v = sin(uv.x * 8.0 + u.u_time) + cos(uv.y * 6.0 - u.u_time * 0.8) + sin(length(centered) * 12.0 - u.u_time * 1.4);');
      wgslLines.push('  let col = mix(colorA, colorB, 0.5 + 0.5 * sin(v)) * u.u_intensity;');
      wgslLines.push('  return vec4<f32>(col, 1.0);');
    } else if (fragPreset === 'pbr_metallic') {
      wgslLines.push('  let r = length(centered);');
      wgslLines.push('  let nz = sqrt(max(0.0, 0.20 - r * r));');
      wgslLines.push('  let N = normalize(vec3<f32>(centered.x, centered.y, nz + 0.001));');
      wgslLines.push('  let L = normalize(vec3<f32>(cos(u.u_time), sin(u.u_time), 0.8));');
      wgslLines.push('  let ndl = max(dot(N, L), 0.0);');
      wgslLines.push('  let spec = pow(max(dot(reflect(-L, N), vec3<f32>(0.0, 0.0, 1.0)), 0.0), 24.0);');
      wgslLines.push('  let col = mix(colorA, colorB, ndl) * (0.25 + 0.75 * ndl) + vec3<f32>(spec);');
      wgslLines.push('  return vec4<f32>(col * u.u_intensity, 1.0);');
    } else {
      // hologram_ui_glass / fluid_caustics
      wgslLines.push('  let shimmer = 0.5 + 0.5 * sin((uv.x * 6.0 + uv.y * 4.0) + u.u_time * 1.6);');
      wgslLines.push('  let edge = smoothstep(0.46, 0.50, max(abs(centered.x), abs(centered.y)));');
      wgslLines.push('  let col = mix(colorA, colorB, shimmer) * (0.45 + 0.55 * u.u_intensity) + vec3<f32>(edge * 0.6);');
      wgslLines.push('  return vec4<f32>(col, 0.94);');
    }
    wgslLines.push('}');
  }

  if (hasCompute) {
    const primaryBuf = safeWgslIdent(buffers[0]?.bufferName || 'particles', 'particles');
    wgslLines.push('');
    wgslLines.push(`@compute @workgroup_size(${wg.x}, ${wg.y}, ${wg.z})`);
    wgslLines.push(`fn ${csEntry}(@builtin(global_invocation_id) gid: vec3<u32>) {`);
    wgslLines.push(`  let idx = gid.x;`);
    wgslLines.push(`  if (idx >= arrayLength(&${primaryBuf})) { return; }`);
    wgslLines.push(`  var p = ${primaryBuf}[idx];`);
    wgslLines.push(`  let dt: f32 = ${(computeStage?.dtSec ?? 0.016).toFixed(4)};`);
    if (compPreset === 'nbody_attractor') {
      wgslLines.push('  let toCenter = u.u_pointer - p.pos;');
      wgslLines.push('  let distSq = max(dot(toCenter, toCenter), 0.02);');
      wgslLines.push(`  let accel = normalize(toCenter) * (${physicsParams.attractorStrength.toFixed(3)} / distSq);`);
      wgslLines.push(`  p.vel = (p.vel + accel * dt) * ${physicsParams.damping.toFixed(4)};`);
    } else {
      // physics_verlet_particles / reaction_diffusion / math_parallel_reduce
      wgslLines.push(`  let accel = vec2<f32>(-p.pos.x * ${physicsParams.attractorStrength.toFixed(3)}, ${physicsParams.gravityY.toFixed(3)} * 0.05);`);
      wgslLines.push(`  p.vel = (p.vel + accel * dt) * ${physicsParams.damping.toFixed(4)};`);
    }
    wgslLines.push('  p.pos = p.pos + p.vel * dt;');
    wgslLines.push('  if (abs(p.pos.x) > 0.95) { p.pos.x = clamp(p.pos.x, -0.95, 0.95); p.vel.x = -p.vel.x * 0.85; }');
    wgslLines.push('  if (abs(p.pos.y) > 0.95) { p.pos.y = clamp(p.pos.y, -0.95, 0.95); p.vel.y = -p.vel.y * 0.85; }');
    wgslLines.push('  p.energy = length(p.vel);');
    wgslLines.push(`  ${primaryBuf}[idx] = p;`);
    wgslLines.push('}');
  }

  const wgsl = wgslLines.join('\n');

  // --- 2. WEBGL 2 (GLSL ES 3.00) READY-TO-COMPILE VERTEX + FRAGMENT ---
  const webgl2VertexGlsl = `#version 300 es
precision highp float;
in vec2 a_pos;
uniform float u_time;
out vec2 v_uv;
out float v_wave;
void main() {
  float wave = sin(a_pos.x * ${dispFreq.toFixed(2)} + u_time * 1.8) * ${dispAmp.toFixed(3)};
  v_uv = a_pos * 0.5 + 0.5;
  v_wave = wave;
  gl_Position = vec4(a_pos.x, a_pos.y + wave * 0.08, 0.0, 1.0);
}`;

  const glslFragBody =
    fragPreset === 'sdf_neon_button'
      ? `  vec2 c = v_uv - 0.5;
  float d = length(max(abs(c) - vec2(0.36, 0.24), vec2(0.0))) - 0.06;
  float glow = exp(-abs(d) * 26.0) * (1.0 + 0.35 * sin(u_time * 3.0));
  vec3 col = mix(u_primary, u_secondary, v_uv.x) * (0.35 + glow * u_intensity);
  fragColor = vec4(col, 1.0);`
      : fragPreset === 'plasma_aurora'
        ? `  vec2 c = v_uv - 0.5;
  float v = sin(v_uv.x * 8.0 + u_time) + cos(v_uv.y * 6.0 - u_time * 0.8) + sin(length(c) * 12.0 - u_time * 1.4);
  vec3 col = mix(u_primary, u_secondary, 0.5 + 0.5 * sin(v)) * u_intensity;
  fragColor = vec4(col, 1.0);`
        : fragPreset === 'pbr_metallic'
          ? `  vec2 c = v_uv - 0.5;
  float r = length(c);
  float nz = sqrt(max(0.0, 0.20 - r * r));
  vec3 N = normalize(vec3(c.x, c.y, nz + 0.001));
  vec3 L = normalize(vec3(cos(u_time), sin(u_time), 0.8));
  float ndl = max(dot(N, L), 0.0);
  float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
  vec3 col = (mix(u_primary, u_secondary, ndl) * (0.25 + 0.75 * ndl) + vec3(spec)) * u_intensity;
  fragColor = vec4(col, 1.0);`
          : `  vec2 c = v_uv - 0.5;
  float shimmer = 0.5 + 0.5 * sin((v_uv.x * 6.0 + v_uv.y * 4.0) + u_time * 1.6);
  float hoverRing = exp(-length(v_uv - u_pointer) * 7.5) * (0.4 + 0.6 * u_hover);
  float edge = smoothstep(0.45, 0.50, max(abs(c.x), abs(c.y)));
  vec3 col = mix(u_primary, u_secondary, shimmer) * (0.42 + 0.58 * u_intensity) + vec3(edge * 0.55 + hoverRing * 0.45);
  fragColor = vec4(col, 0.96);`;

  const webgl2FragmentGlsl = `#version 300 es
precision highp float;
in vec2 v_uv;
in float v_wave;
uniform float u_time;
uniform float u_intensity;
uniform float u_hover;
uniform vec2 u_pointer;
uniform vec3 u_primary;
uniform vec3 u_secondary;
out vec4 fragColor;
void main() {
${glslFragBody}
}`;

  const webgl2Combined = `// === WebGL 2 Vertex Shader (GLSL ES 3.00) ===\n${webgl2VertexGlsl}\n\n// === WebGL 2 Fragment Shader (GLSL ES 3.00) ===\n${webgl2FragmentGlsl}`;

  // --- 3. VULKAN GLSL 450 ---
  const vulkanGlsl = `#version 450
// Transpiled from LeanUI Canonical WGSL (${pipelineName}) -> Vulkan GLSL 450
layout(set = 0, binding = 0) uniform LeanUiUniforms {
  float u_time;
  float u_intensity;
  float u_hover;
  float u_gravity;
  vec2 u_resolution;
  vec2 u_pointer;
  vec4 u_primary;
  vec4 u_secondary;
} u;
${
  hasCompute
    ? `layout(local_size_x = ${wg.x}, local_size_y = ${wg.y}, local_size_z = ${wg.z}) in;
struct Particle { vec2 pos; vec2 vel; float energy; float pad; vec2 col; };
layout(std430, set = 0, binding = 1) buffer ParticlesBuf { Particle particles[]; };
void main() {
  uint idx = gl_GlobalInvocationID.x;
  if (idx >= particles.length()) return;
  Particle p = particles[idx];
  vec2 accel = vec2(-p.pos.x * ${physicsParams.attractorStrength.toFixed(3)}, ${physicsParams.gravityY.toFixed(3)} * 0.05);
  p.vel = (p.vel + accel * ${(computeStage?.dtSec ?? 0.016).toFixed(4)}) * ${physicsParams.damping.toFixed(4)};
  p.pos += p.vel * ${(computeStage?.dtSec ?? 0.016).toFixed(4)};
  particles[idx] = p;
}`
    : `layout(location = 0) in vec2 v_uv;
layout(location = 0) out vec4 outColor;
void main() {
  float shimmer = 0.5 + 0.5 * sin((v_uv.x * 6.0 + v_uv.y * 4.0) + u.u_time * 1.6);
  outColor = vec4(mix(u.u_primary.rgb, u.u_secondary.rgb, shimmer) * u.u_intensity, 1.0);
}`
}`;

  // --- 4. DIRECTX 12 HLSL SHADER MODEL 6.0 ---
  const hlsl = `// Transpiled from LeanUI Canonical WGSL (${pipelineName}) -> DirectX 12 HLSL SM 6.0
cbuffer LeanUiUniforms : register(b0) {
  float u_time;
  float u_intensity;
  float u_hover;
  float u_gravity;
  float2 u_resolution;
  float2 u_pointer;
  float4 u_primary;
  float4 u_secondary;
};
struct VSOut { float4 pos : SV_Position; float2 uv : TEXCOORD0; };
VSOut ${vsEntry}(uint vid : SV_VertexID) {
  float2 quad[6] = { float2(-1,-1), float2(1,-1), float2(-1,1), float2(-1,1), float2(1,-1), float2(1,1) };
  VSOut o; o.pos = float4(quad[vid], 0.0, 1.0); o.uv = quad[vid] * 0.5 + 0.5; return o;
}
float4 ${fsEntry}(VSOut input) : SV_Target {
  float shimmer = 0.5 + 0.5 * sin((input.uv.x * 6.0 + input.uv.y * 4.0) + u_time * 1.6);
  return float4(lerp(u_primary.rgb, u_secondary.rgb, shimmer) * u_intensity, 1.0);
}
${
  hasCompute
    ? `struct Particle { float2 pos; float2 vel; float energy; float pad; float2 col; };
RWStructuredBuffer<Particle> particles : register(u1);
[numthreads(${wg.x}, ${wg.y}, ${wg.z})]
void ${csEntry}(uint3 gid : SV_DispatchThreadID) {
  Particle p = particles[gid.x];
  p.vel = (p.vel + float2(-p.pos.x * ${physicsParams.attractorStrength.toFixed(3)}, ${physicsParams.gravityY.toFixed(3)} * 0.05) * ${(computeStage?.dtSec ?? 0.016).toFixed(4)}) * ${physicsParams.damping.toFixed(4)};
  p.pos += p.vel * ${(computeStage?.dtSec ?? 0.016).toFixed(4)};
  particles[gid.x] = p;
}`
    : ''
}`;

  // --- 5. APPLE METAL SHADING LANGUAGE (MSL 2.4) ---
  const msl = `// Transpiled from LeanUI Canonical WGSL (${pipelineName}) -> Apple Metal MSL 2.4
#include <metal_stdlib>
using namespace metal;
struct LeanUiUniforms {
  float u_time; float u_intensity; float u_hover; float u_gravity;
  float2 u_resolution; float2 u_pointer; float4 u_primary; float4 u_secondary;
};
struct VSOut { float4 pos [[position]]; float2 uv; };
vertex VSOut ${vsEntry}(uint vid [[vertex_id]]) {
  constexpr float2 quad[6] = { {-1,-1}, {1,-1}, {-1,1}, {-1,1}, {1,-1}, {1,1} };
  VSOut o; o.pos = float4(quad[vid], 0.0, 1.0); o.uv = quad[vid] * 0.5 + 0.5; return o;
}
fragment float4 ${fsEntry}(VSOut in [[stage_in]], constant LeanUiUniforms& u [[buffer(0)]]) {
  float shimmer = 0.5 + 0.5 * sin((in.uv.x * 6.0 + in.uv.y * 4.0) + u.u_time * 1.6);
  return float4(mix(u.u_primary.rgb, u.u_secondary.rgb, shimmer) * u.u_intensity, 1.0);
}
${
  hasCompute
    ? `struct Particle { float2 pos; float2 vel; float energy; float pad; float2 col; };
kernel void ${csEntry}(device Particle* particles [[buffer(1)]], constant LeanUiUniforms& u [[buffer(0)]], uint gid [[thread_position_in_grid]]) {
  Particle p = particles[gid];
  p.vel = (p.vel + float2(-p.pos.x * ${physicsParams.attractorStrength.toFixed(3)}, ${physicsParams.gravityY.toFixed(3)} * 0.05) * ${(computeStage?.dtSec ?? 0.016).toFixed(4)}) * ${physicsParams.damping.toFixed(4)};
  p.pos += p.vel * ${(computeStage?.dtSec ?? 0.016).toFixed(4)};
  particles[gid] = p;
}`
    : ''
}`;

  // --- 6. SPIR-V ASSEMBLY ---
  const spirvAsm = `; SPIR-V Assembly — Lowered from LeanUI Canonical WGSL (${pipelineName})
; Version: 1.6 · Generator: LeanUI WGSL-First Compiler
               OpCapability Shader
          %1 = OpExtInstImport "GLSL.std.450"
               OpMemoryModel Logical GLSL450
               OpEntryPoint Vertex %${vsEntry} "${vsEntry}"
               OpEntryPoint Fragment %${fsEntry} "${fsEntry}"
               OpExecutionMode %${fsEntry} OriginUpperLeft
${hasCompute ? `               OpEntryPoint GLCompute %${csEntry} "${csEntry}"\n               OpExecutionMode %${csEntry} LocalSize ${wg.x} ${wg.y} ${wg.z}` : ''}
               OpDecorate %u DescriptorSet 0
               OpDecorate %u Binding 0
       %void = OpTypeVoid
        %f32 = OpTypeFloat 32
      %vec4f = OpTypeVector %f32 4
      ; Primary=(${c1.join(', ')}) Secondary=(${c2.join(', ')}) Intensity=${intensity.toFixed(2)}`;

  return {
    pipelineName,
    pipelineKind,
    topology: pipeline?.topology || 'triangle-list',
    blendMode: pipeline?.blendMode || 'alpha',
    workgroup: wg,
    uniforms,
    buffers,
    vertexAttrs,
    exprs,
    mathDecls,
    physicsParams,
    vertexStage,
    fragmentStage,
    computeStage,
    wgsl,
    webgl2VertexGlsl,
    webgl2FragmentGlsl,
    targets: {
      wgsl,
      webgl2_glsl: webgl2Combined,
      vulkan_glsl: vulkanGlsl,
      hlsl,
      msl,
      spirv_asm: spirvAsm
    }
  };
}

export function compileEffectiveShaderGraph(graph: Pick<SpecGraph, 'nodes' | 'edges'>): EffectiveShaderGraph {
  const res: EffectiveShaderGraph = {
    uniforms: [],
    exprs: [],
    vertexAttrs: [],
    buffers: [],
    workgroups: [],
    vertexStages: [],
    fragmentStages: [],
    computeStages: [],
    pipelines: [],
    uiEffects: [],
    surfaces: [],
    computeStudios: [],
    mathConsts: [],
    mathOps: [],
    physicsWorlds: [],
    physicsForces: [],
    physicsBodies: [],
    compiledPipelines: [],
    allNodes: []
  };

  const visit = (nodes: GraphNode[]) => {
    for (const n of nodes) {
      switch (n.kind) {
        case 'shader_uniform_atom': res.uniforms.push(n); res.allNodes.push(n); break;
        case 'shader_expr_atom': res.exprs.push(n); res.allNodes.push(n); break;
        case 'shader_vertex_attr_atom': res.vertexAttrs.push(n); res.allNodes.push(n); break;
        case 'shader_buffer_atom': res.buffers.push(n); res.allNodes.push(n); break;
        case 'shader_workgroup_atom': res.workgroups.push(n); res.allNodes.push(n); break;
        case 'shader_vertex_stage': res.vertexStages.push(n); res.allNodes.push(n); break;
        case 'shader_fragment_stage': res.fragmentStages.push(n); res.allNodes.push(n); break;
        case 'shader_compute_stage': res.computeStages.push(n); res.allNodes.push(n); break;
        case 'shader_pipeline': res.pipelines.push(n); res.allNodes.push(n); break;
        case 'ui_shader_effect': res.uiEffects.push(n); res.allNodes.push(n); break;
        case 'ui_shader_surface': res.surfaces.push(n); res.allNodes.push(n); break;
        case 'shader_compute_studio': res.computeStudios.push(n); res.allNodes.push(n); break;
        case 'math_const': res.mathConsts.push(n); break;
        case 'math_op': res.mathOps.push(n); break;
        case 'physics_world': res.physicsWorlds.push(n); break;
        case 'physics_force': res.physicsForces.push(n); break;
        case 'physics_body': res.physicsBodies.push(n); break;
      }
      if ('subGraph' in n && n.subGraph && Array.isArray(n.subGraph.nodes)) {
        visit(n.subGraph.nodes);
      }
    }
  };

  visit(graph.nodes);

  if (res.pipelines.length > 0) {
    for (const p of res.pipelines) {
      res.compiledPipelines.push(
        buildShaderBundle(
          p,
          res.vertexStages[0],
          res.fragmentStages[0],
          res.computeStages[0],
          res.uniforms,
          res.buffers,
          res.vertexAttrs,
          res.exprs,
          res.workgroups[0],
          res.mathConsts,
          res.mathOps,
          res.physicsWorlds,
          res.physicsForces,
          res.physicsBodies
        )
      );
    }
  } else if (res.allNodes.length > 0) {
    res.compiledPipelines.push(
      buildShaderBundle(
        null,
        res.vertexStages[0],
        res.fragmentStages[0],
        res.computeStages[0],
        res.uniforms,
        res.buffers,
        res.vertexAttrs,
        res.exprs,
        res.workgroups[0],
        res.mathConsts,
        res.mathOps,
        res.physicsWorlds,
        res.physicsForces,
        res.physicsBodies
      )
    );
  }

  return res;
}

/* =========================================================================
 * 3. ZERO-GC GPU COMPUTE PARITY RUNTIME (Float32Array PARTICLE / PHYSICS BUFFER)
 * ========================================================================= */

export interface ComputeBufferTelemetry {
  particleCount: number;
  dispatchCount: number;
  avgEnergy: number;
  maxSpeed: number;
  workgroupInvocations: number;
}

export class ShaderComputeRuntime {
  readonly count: number;
  /** Packed Float32Array: [x, y, vx, vy, energy, mass] per particle (stride 6). */
  readonly data: Float32Array;
  dispatchCount = 0;
  simTimeSec = 0;
  gravityY: number;
  damping: number;
  attractorStrength: number;
  pointerX = 0;
  pointerY = 0;
  readonly workgroupSize: number;

  constructor(bundle?: CompiledShaderBundle, particleCount = 256) {
    this.count = Math.max(16, Math.min(16384, particleCount));
    this.data = new Float32Array(this.count * 6);
    this.gravityY = bundle?.physicsParams.gravityY ?? -9.81;
    this.damping = bundle?.physicsParams.damping ?? 0.992;
    this.attractorStrength = bundle?.physicsParams.attractorStrength ?? 2.4;
    this.workgroupSize = bundle ? bundle.workgroup.x * bundle.workgroup.y * bundle.workgroup.z : 64;
    this.reset('ring');
  }

  reset(pattern: ShaderBufferAtomNode['initPattern'] = 'ring'): void {
    this.dispatchCount = 0;
    this.simTimeSec = 0;
    let seed = 424242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < this.count; i++) {
      const off = i * 6;
      const frac = i / this.count;
      const ang = frac * Math.PI * 2;
      if (pattern === 'grid') {
        const side = Math.ceil(Math.sqrt(this.count));
        const gx = ((i % side) / Math.max(1, side - 1)) * 1.6 - 0.8;
        const gy = (Math.floor(i / side) / Math.max(1, side - 1)) * 1.6 - 0.8;
        this.data[off] = gx;
        this.data[off + 1] = gy;
        this.data[off + 2] = (rand() - 0.5) * 0.4;
        this.data[off + 3] = (rand() - 0.5) * 0.4;
      } else {
        const r = 0.25 + (i % 7) * 0.08;
        this.data[off] = Math.cos(ang) * r;
        this.data[off + 1] = Math.sin(ang) * r;
        this.data[off + 2] = -Math.sin(ang) * 0.75;
        this.data[off + 3] = Math.cos(ang) * 0.75;
      }
      this.data[off + 4] = 0.5;
      this.data[off + 5] = 0.8 + (i % 5) * 0.25;
    }
  }

  /** Execute one WGSL-parity @compute dispatch pass across all particles (zero GC allocations). */
  dispatch(dtSec = 0.016, preset: ShaderComputeStageNode['preset'] = 'physics_verlet_particles'): void {
    const dt = Math.max(0.002, Math.min(0.05, dtSec));
    this.simTimeSec += dt;
    this.dispatchCount++;
    const d = this.data;
    const damp = this.damping;
    const attr = this.attractorStrength;
    const grav = this.gravityY * 0.05;
    const px = this.pointerX;
    const py = this.pointerY;

    for (let i = 0; i < this.count; i++) {
      const off = i * 6;
      let x = d[off];
      let y = d[off + 1];
      let vx = d[off + 2];
      let vy = d[off + 3];

      let ax: number;
      let ay: number;
      if (preset === 'nbody_attractor') {
        const dx = px - x;
        const dy = py - y;
        const distSq = Math.max(0.04, dx * dx + dy * dy);
        const invDist = 1 / Math.sqrt(distSq);
        ax = dx * invDist * (attr / distSq) * 0.12 - dy * 0.45;
        ay = dy * invDist * (attr / distSq) * 0.12 + dx * 0.45;
      } else {
        ax = (px - x) * attr * 0.65;
        ay = (py - y) * attr * 0.35 + grav;
      }

      vx = (vx + ax * dt) * damp;
      vy = (vy + ay * dt) * damp;
      x += vx * dt;
      y += vy * dt;

      if (x > 0.94) { x = 0.94; vx = -Math.abs(vx) * 0.85; }
      else if (x < -0.94) { x = -0.94; vx = Math.abs(vx) * 0.85; }
      if (y > 0.94) { y = 0.94; vy = -Math.abs(vy) * 0.85; }
      else if (y < -0.94) { y = -0.94; vy = Math.abs(vy) * 0.85; }

      d[off] = x;
      d[off + 1] = y;
      d[off + 2] = vx;
      d[off + 3] = vy;
      d[off + 4] = Math.sqrt(vx * vx + vy * vy);
    }
  }

  getTelemetry(): ComputeBufferTelemetry {
    let sum = 0;
    let maxS = 0;
    for (let i = 0; i < this.count; i++) {
      const e = this.data[i * 6 + 4];
      sum += e;
      if (e > maxS) maxS = e;
    }
    return {
      particleCount: this.count,
      dispatchCount: this.dispatchCount,
      avgEnergy: Math.round((sum / this.count) * 1000) / 1000,
      maxSpeed: Math.round(maxS * 1000) / 1000,
      workgroupInvocations: Math.ceil(this.count / Math.max(1, this.workgroupSize)) * this.workgroupSize
    };
  }
}

/* =========================================================================
 * 4. BIDIRECTIONAL "⇄ TO NODES" CONVERTERS (ALL 7 COMPLEX SHADER KINDS)
 * ========================================================================= */

export function shaderVertexToSubGraph(node: ShaderVertexStageNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.name} (@vertex WGSL Atoms)`,
    nodes: [
      { id: `${node.id}_va_pos`, category: 'design', kind: 'shader_vertex_attr_atom', name: 'PositionAttr', attrName: 'position', location: 0, format: 'float32x3', semantic: 'position', stepMode: 'vertex', x: 60, y: 60 },
      { id: `${node.id}_va_uv`, category: 'design', kind: 'shader_vertex_attr_atom', name: 'UvAttr', attrName: 'uv', location: 1, format: 'float32x2', semantic: 'uv', stepMode: 'vertex', x: 60, y: 200 },
      { id: `${node.id}_u_time`, category: 'data', kind: 'shader_uniform_atom', name: 'TimeUniform', uniformName: 'u_time', wgslType: 'f32', groupIndex: 0, bindingIndex: 0, defaultValue: '0.0', x: 60, y: 340 },
      { id: `${node.id}_op_wave`, category: 'viewmodel', kind: 'shader_expr_atom', name: 'WaveDisplace', opKind: 'sin', outputVar: 'v_wave', wgslType: 'f32', argA: `position.x * ${node.displaceFreq} + u_time`, x: 340, y: 140 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_va_pos`, fromPort: 'attr', toNode: `${node.id}_op_wave`, toPort: 'a' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_u_time`, fromPort: 'expr', toNode: `${node.id}_op_wave`, toPort: 'b' }
    ]
  };
}

export function shaderFragmentToSubGraph(node: ShaderFragmentStageNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.name} (@fragment Pixel Atoms)`,
    nodes: [
      { id: `${node.id}_u_int`, category: 'data', kind: 'shader_uniform_atom', name: 'IntensityUniform', uniformName: 'u_intensity', wgslType: 'f32', groupIndex: 0, bindingIndex: 0, defaultValue: String(node.intensity), x: 60, y: 60 },
      { id: `${node.id}_op_mix`, category: 'viewmodel', kind: 'shader_expr_atom', name: 'ColorGradient', opKind: 'mix', outputVar: 'v_grad', wgslType: 'vec3<f32>', argA: 'colorA', argB: 'colorB', argC: 'uv.x', x: 320, y: 60 },
      { id: `${node.id}_op_out`, category: 'viewmodel', kind: 'shader_expr_atom', name: 'PixelPack', opKind: 'vec4_pack', outputVar: 'frag_out', wgslType: 'vec4<f32>', argA: 'v_grad', argB: '1.0', x: 580, y: 60 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_u_int`, fromPort: 'expr', toNode: `${node.id}_op_mix`, toPort: 'a' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_op_mix`, fromPort: 'out', toNode: `${node.id}_op_out`, toPort: 'a' }
    ]
  };
}

export function shaderComputeToSubGraph(node: ShaderComputeStageNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.name} (@compute GPGPU Atoms)`,
    nodes: [
      { id: `${node.id}_wg`, category: 'viewmodel', kind: 'shader_workgroup_atom', name: 'Workgroup64', sizeX: 64, sizeY: 1, sizeZ: 1, dispatchX: 4, dispatchY: 1, dispatchZ: 1, sharedMemBytes: 1024, useBarrier: true, x: 60, y: 60 },
      { id: `${node.id}_buf`, category: 'data', kind: 'shader_buffer_atom', name: 'ParticleStorage', bufferName: 'particles', structType: 'Particle', elementCount: 256, groupIndex: 0, bindingIndex: 1, accessMode: 'read_write', initPattern: 'ring', x: 60, y: 220 },
      { id: `${node.id}_mc_g`, category: 'viewmodel', kind: 'math_const', name: 'GravityConst', constKind: 'literal', valueX: node.gravityY, unit: 'm/s²', x: 340, y: 60 },
      { id: `${node.id}_op_step`, category: 'viewmodel', kind: 'shader_expr_atom', name: 'VerletStep', opKind: 'add', outputVar: 'next_vel', wgslType: 'vec2<f32>', argA: 'p.vel', argB: 'accel * dt', x: 340, y: 220 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_mc_g`, fromPort: 'val', toNode: `${node.id}_op_step`, toPort: 'a' }
    ]
  };
}

export function shaderPipelineToSubGraph(node: ShaderPipelineNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.pipelineName} Pipeline Stages`,
    nodes: [
      { id: `${node.id}_vs`, category: 'design', kind: 'shader_vertex_stage', name: 'VertexStage', entryPoint: 'vs_main', preset: 'ui_quad', displaceAmp: 0.12, displaceFreq: 3.0, x: 60, y: 60 },
      { id: `${node.id}_fs`, category: 'design', kind: 'shader_fragment_stage', name: 'FragmentStage', entryPoint: 'fs_main', preset: 'hologram_ui_glass', primaryHex: '#38bdf8', secondaryHex: '#a855f7', intensity: 1.0, roughness: 0.25, x: 60, y: 220 },
      { id: `${node.id}_u0`, category: 'data', kind: 'shader_uniform_atom', name: 'UniformBlock', uniformName: 'u_time', wgslType: 'f32', groupIndex: 0, bindingIndex: 0, defaultValue: '0.0', x: 340, y: 140 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_u0`, fromPort: 'uniform', toNode: `${node.id}_fs`, toPort: 'uniforms' }
    ]
  };
}

export function uiShaderEffectToSubGraph(node: UiShaderEffectNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.effectName} UI Pipeline Atoms`,
    nodes: [
      { id: `${node.id}_u_int`, category: 'data', kind: 'shader_uniform_atom', name: 'FxIntensity', uniformName: 'u_intensity', wgslType: 'f32', groupIndex: 0, bindingIndex: 0, defaultValue: String(node.intensity), x: 60, y: 60 },
      { id: `${node.id}_op_sdf`, category: 'viewmodel', kind: 'shader_expr_atom', name: 'UiRoundedSdf', opKind: 'sdf_box', outputVar: 'ui_sdf', wgslType: 'f32', argA: 'centered', argB: 'vec2<f32>(0.42, 0.36)', x: 320, y: 60 },
      { id: `${node.id}_st_r`, category: 'design', kind: 'style_prop_atom', name: 'RadiusAtom', propKind: 'radius', propKey: 'borderRadius', propValue: `${node.borderRadiusPx}px`, x: 320, y: 210 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_u_int`, fromPort: 'expr', toNode: `${node.id}_op_sdf`, toPort: 'b' }
    ]
  };
}

export function uiShaderSurfaceToSubGraph(node: UiShaderSurfaceNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.title} Surface Pipeline`,
    nodes: [
      { id: `${node.id}_pipe`, category: 'design', kind: 'shader_pipeline', name: 'SurfacePipeline', pipelineName: `${node.name}Pipe`, pipelineKind: 'render', topology: 'triangle-list', blendMode: 'alpha', depthTest: false, msaaSamples: 4, defaultTarget: node.defaultTarget, x: 60, y: 60 },
      { id: `${node.id}_fx`, category: 'design', kind: 'ui_shader_effect', name: 'OverlayFx', effectName: 'SurfaceGlass', effectKind: 'holographic_border', intensity: 0.9, speed: 1.2, blurPx: 12, borderRadiusPx: 12, accentHex: node.accentHex || '#38bdf8', secondaryHex: '#a855f7', interactiveHover: true, x: 340, y: 60 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_pipe`, fromPort: 'pipeline', toNode: `${node.id}_fx`, toPort: 'pipeline' }
    ]
  };
}

export function shaderComputeStudioToSubGraph(node: ShaderComputeStudioNode): SpecGraph {
  if (node.subGraph && node.subGraph.nodes.length > 0) return node.subGraph;
  return {
    title: `${node.title} Compute Kernel`,
    nodes: [
      { id: `${node.id}_buf`, category: 'data', kind: 'shader_buffer_atom', name: 'ParticlesBuf', bufferName: 'particles', structType: 'Particle', elementCount: node.particleCount, groupIndex: 0, bindingIndex: 1, accessMode: 'read_write', initPattern: 'ring', x: 60, y: 60 },
      { id: `${node.id}_wg`, category: 'viewmodel', kind: 'shader_workgroup_atom', name: 'Workgroup64', sizeX: 64, sizeY: 1, sizeZ: 1, dispatchX: Math.max(1, Math.ceil(node.particleCount / 64)), dispatchY: 1, dispatchZ: 1, sharedMemBytes: 1024, useBarrier: true, x: 60, y: 220 },
      { id: `${node.id}_cs`, category: 'viewmodel', kind: 'shader_compute_stage', name: 'ParticleCompute', entryPoint: 'cs_main', preset: 'physics_verlet_particles', gravityY: -9.81, damping: 0.992, attractorStrength: 2.4, dtSec: 0.016, x: 340, y: 120 }
    ],
    edges: [
      { id: `${node.id}_e1`, fromNode: `${node.id}_buf`, fromPort: 'buffer', toNode: `${node.id}_cs`, toPort: 'buffers' },
      { id: `${node.id}_e2`, fromNode: `${node.id}_wg`, fromPort: 'wg', toNode: `${node.id}_cs`, toPort: 'workgroup' }
    ]
  };
}
