# Chapter 13 · WGSL Shaders & GPU Pipeline Nodes (12 Kinds)

This chapter documents all **12 WGSL-first Shader, GPGPU Compute, and UI Pipeline node kinds** (`5` Tier 0 Atomic Primitives + `5` Tier 1 Atomic-Backed Composites + `2` Tier 2 Interactive GPU Surfaces), wired via **5 typed GPU ports** (`ShaderExpr`, `ShaderUniform`, `ShaderStage`, `ShaderPipeline`, `GpuBuffer`).

<!-- diagram: tut7-step2-vertex-pixel-ui-pipeline -->

---

## Tier 0 · Atomic WGSL / GPU Primitives (5 Kinds)

### 1. `shader_uniform_atom` (`⚛ GPU Uniform`)
- **Category**: `data` · **Tier**: `Tier 0 Atomic`
- **Ports**: In `bind: AnyValue | MathSignal | DcsSignal` · Out `uniform: ShaderUniform`, `expr: ShaderExpr`
- **Key Properties**: `uniformName`, `wgslType` (`f32`, `i32`, `u32`, `vec2<f32>`, `vec3<f32>`, `vec4<f32>`, `mat4x4<f32>`, `texture_2d<f32>`, `sampler`), `groupIndex`, `bindingIndex`, `defaultValue`, `bindExpr`.
- **Verifier**: `SHD001` (valid WGSL identifier, non-negative group/binding, zero binding collisions).

### 2. `shader_expr_atom` (`⚛ WGSL Op`)
- **Category**: `viewmodel` · **Tier**: `Tier 0 Atomic`
- **Ports**: In `a: ShaderExpr | MathSignal`, `b: ShaderExpr | MathSignal` · Out `out: ShaderExpr`
- **Key Properties**: `opKind` (20 WGSL ops: `add`, `sub`, `mul`, `div`, `mix`, `clamp`, `smoothstep`, `dot`, `cross`, `normalize`, `length`, `sin`, `cos`, `pow`, `sqrt`, `sdf_circle`, `sdf_box`, `fbm_noise`, `fresnel`, `vec4_pack`), `outputVar`, `wgslType`, `argA`, `argB`, `argC`, `customWgsl`.

### 3. `shader_vertex_attr_atom` (`⚛ Vertex Attr`)
- **Category**: `design` · **Tier**: `Tier 0 Atomic`
- **Ports**: Out `attr: ShaderExpr`
- **Key Properties**: `attrName`, `location` (`0..15`), `format` (`float32x2`, `float32x3`, `float32x4`, `uint32`), `semantic` (`position`, `normal`, `uv`, `color`, `tangent`, `instance_pos`), `stepMode` (`vertex` | `instance`).
- **Verifier**: `SHD003` (unique `@location` within `0..15`).

### 4. `shader_buffer_atom` (`⚛ Storage Buf`)
- **Category**: `data` · **Tier**: `Tier 0 Atomic`
- **Ports**: In `source: GpuBuffer | PhysicsBody | PhysicsForce | List | MathSignal` · Out `buffer: GpuBuffer`, `uniform: ShaderUniform`
- **Key Properties**: `bufferName`, `structType` (`Particle`, `Vec4`, `Scalar`, `UiRect`), `elementCount`, `groupIndex`, `bindingIndex`, `accessMode` (`read`, `read_write`, `uniform`), `initPattern`.
- **Verifier**: `SHD001` (`elementCount > 0`, unique `@group/@binding`).

### 5. `shader_workgroup_atom` (`⚛ Workgroup`)
- **Category**: `viewmodel` · **Tier**: `Tier 0 Atomic`
- **Ports**: Out `wg: ShaderExpr`
- **Key Properties**: `sizeX`, `sizeY`, `sizeZ`, `dispatchX`, `dispatchY`, `dispatchZ`, `sharedMemBytes`, `useBarrier`.
- **Verifier**: `SHD002` (`1 <= sizeX*sizeY*sizeZ <= 256`, `sharedMemBytes <= 16384`, `dispatch > 0`) + Lean 4 decidable theorems!

---

## Tier 1 · Atomic-Backed Composite Stages & UI Pipeline Effects (5 Kinds)

All 5 composites decompose strictly into pure **Tier 0 Atoms** under **Rule 8**, support **Sub-Program drill-down (`↗`)** with Contextual Sub-Palettes, and support **O(1) Copy-on-Write cloning**.

### 6. `shader_vertex_stage` (`@vertex ↗`)
- **Category**: `design` · **Tier**: `Tier 1 Composite`
- **Ports**: In `attrs: ShaderExpr`, `uniforms: ShaderUniform` · Out `stage: ShaderStage`
- **Key Properties**: `entryPoint`, `preset` (`ui_quad`, `wave_mesh`, `billboard_particles`, `orbit_3d`, `custom_wgsl`), `displaceAmp`, `displaceFreq`, `customBodyWgsl`.
- **Sub-Program Converter**: `shaderVertexToSubGraph()`.

### 7. `shader_fragment_stage` (`@pixel ↗`)
- **Category**: `design` · **Tier**: `Tier 1 Composite`
- **Ports**: In `exprs: ShaderExpr`, `uniforms: ShaderUniform` · Out `stage: ShaderStage`
- **Key Properties**: `entryPoint`, `preset` (`hologram_ui_glass`, `sdf_neon_button`, `plasma_aurora`, `pbr_metallic`, `fluid_caustics`, `custom_wgsl`), `primaryHex`, `secondaryHex`, `intensity`, `roughness`.
- **Sub-Program Converter**: `shaderFragmentToSubGraph()` · **Verifier**: `SHD003`.

### 8. `shader_compute_stage` (`@compute ↗`)
- **Category**: `viewmodel` · **Tier**: `Tier 1 Composite`
- **Ports**: In `workgroup: ShaderExpr`, `buffers: GpuBuffer | PhysicsBody | PhysicsForce` · Out `stage: ShaderStage`, `buffer: GpuBuffer`
- **Key Properties**: `entryPoint`, `preset` (`physics_verlet_particles`, `nbody_attractor`, `reaction_diffusion`, `math_parallel_reduce`, `custom_wgsl`), `gravityY`, `damping`, `attractorStrength`, `dtSec`.
- **Sub-Program Converter**: `shaderComputeToSubGraph()`.

### 9. `shader_pipeline` (`GPU Pipe ↗`)
- **Category**: `design` · **Tier**: `Tier 1 Composite`
- **Ports**: In `vertex: ShaderStage`, `fragment: ShaderStage`, `compute: ShaderStage`, `uniforms: ShaderUniform` · Out `pipeline: ShaderPipeline`, `style: Style`
- **Key Properties**: `pipelineName`, `pipelineKind` (`render` | `compute` | `render_compute_hybrid`), `topology`, `blendMode`, `depthTest`, `msaaSamples`, `defaultTarget`.
- **Sub-Program Converter**: `shaderPipelineToSubGraph()`.

### 10. `ui_shader_effect` (`UI Shader FX ↗`)
- **Category**: `design` · **Tier**: `Tier 1 Composite`
- **Ports**: In `pipeline: ShaderPipeline`, `uniforms: ShaderUniform | MathSignal` · Out `effect: ShaderPipeline`, `style: Style`
- **Key Properties**: `effectName`, `effectKind` (`frosted_glass`, `holographic_border`, `ripple_wave`, `sdf_glow`, `chromatic_bloom`, `custom_pipeline`), `intensity`, `speed`, `blurPx`, `borderRadiusPx`, `accentHex`, `secondaryHex`, `interactiveHover`.
- **Sub-Program Converter**: `uiShaderEffectToSubGraph()` · **Verifier**: `SHD004`.

---

## Tier 2 · Interactive Live WebGPU / WebGL 2 Views (2 Kinds)

### 11. `ui_shader_surface` (`UI Shader ↗`)
- **Category**: `view` · **Tier**: `Tier 2 Interactive View`
- **Ports**: In `parent: VNode`, `pipeline: ShaderPipeline`, `uniforms: ShaderUniform`, `style: Style` · Out `children: VNode`, `onFrame: Event`
- **Key Properties**: `title`, `widthPx`, `heightPx`, `defaultTarget`, `showCodeInspector`, `showUniformControls`, `showUiOverlay`, `overlayTitle`, `overlayCtaLabel`, `accentHex`.
- **Sub-Program Converter**: `uiShaderSurfaceToSubGraph()` · **Verifier**: `SHD004`.

### 12. `shader_compute_studio` (`Compute Lab ↗`)
- **Category**: `view` · **Tier**: `Tier 2 Interactive View`
- **Ports**: In `parent: VNode`, `pipeline: ShaderPipeline`, `buffers: GpuBuffer | PhysicsBody`, `style: Style` · Out `onDispatch: Event`
- **Key Properties**: `title`, `widthPx`, `heightPx`, `particleCount`, `showBufferInspector`, `showWgslCode`, `defaultTarget`, `accentHex`.
- **Sub-Program Converter**: `shaderComputeStudioToSubGraph()` · **Verifier**: `SHD004`.
