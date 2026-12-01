# Tutorial 7 · WGSL-First Shaders (Vertex, Pixel, Compute) & UI Pipeline Integration

Build complete, formally verified **Vertex (`@vertex`)**, **Pixel/Fragment (`@fragment`)**, and **Compute (`@compute`)** GPU shaders visually in LeanUI — grounded in **WebGPU WGSL** as the canonical format, integrated directly with **Math (`math_const`, `math_op`)**, **Physics (`physics_force`, `physics_world`)**, **ViewModel State & Lean 4 Invariants**, and the **UI Pipeline (`ui_shader_effect` + `ui_shader_surface`)**, and automatically transpiled to **WebGPU WGSL**, **WebGL 2 (GLSL ES 3.00)**, **Vulkan (GLSL 450)**, **DirectX 12 (HLSL SM 6.0)**, **Apple Metal (MSL 2.4)**, and **SPIR-V Assembly**.

---

## Step 1 · Compose Tier 0 Atomic Shader Primitives with Math & ViewModel State

Open the **🎨 WGSL Shaders & GPU Pipeline** group in the **Node Palette (184 Kinds)** (or load **`shader_webgpu_ui_pipeline_studio`**). Every GPU pipeline starts from 5 pure **Tier 0 Atomic Primitives**:

- **`shader_uniform_atom` (`⚛ GPU Uniform`)**: Declares `@group(g) @binding(b)` uniforms (`f32`, `vec2/3/4<f32>`, `mat4x4<f32>`, `texture_2d<f32>`, `sampler`) bound reactively to ViewModel `state` or `math_op` outputs.
- **`shader_expr_atom` (`⚛ WGSL Op`)**: Pure GPU expression operations (`mix`, `smoothstep`, `dot`, `cross`, `sdf_circle`, `sdf_box`, `fbm_noise`, `fresnel`, etc.) — `math_const` and `math_op` nodes wire directly into `ShaderExpr` ports and lift cleanly into WGSL `const` declarations!
- **`shader_vertex_attr_atom` (`⚛ Vertex Attr`)**: `@location(n)` vertex inputs (`position`, `normal`, `uv`, `color`, `tangent`, `instance_pos`).
- **`shader_buffer_atom` (`⚛ Storage Buf`)**: Typed `Float32Array` storage/vertex/physics buffers (`Particle`, `Vec4`, `Scalar`, `UiRect`).
- **`shader_workgroup_atom` (`⚛ Workgroup`)**: `@workgroup_size(x,y,z)`, dispatch grid, and `sharedMemBytes` (verified against WebGPU `≤ 256` invocations & `≤ 16384` bytes!).

<!-- diagram: tut7-step1-shader-atoms-math-wgsl -->

---

## Step 2 · Wire `@vertex` + `@fragment` Stages into the UI Pipeline (`ui_shader_effect` & `ui_shader_surface`)

Connect `shader_vertex_stage` (`vs_main`) and `shader_fragment_stage` (`fs_main`) into `shader_pipeline`, then plug the pipeline directly into LeanUI's UI tree in two complementary ways:

1. **Attach `ui_shader_effect` to ANY UI Control**: Wire `ui_shader_effect` (`frosted_glass`, `holographic_border`, `ripple_wave`, `sdf_glow`, `chromatic_bloom`) straight into the `style` port of any `card`, `container`, `button`, `navbar`, or `modal`!
2. **Mount Live `ui_shader_surface`**: Renders live animated **WebGPU / WebGL 2** graphics with interactive pointer uniforms (`u_pointer`, `u_hover`), a **GPU-Accelerated UI Overlay** right over the shader canvas, and a **6-Format Live Transpiler Inspector**!

<!-- diagram: tut7-step2-vertex-pixel-ui-pipeline -->

---

## Step 3 · Couple `@compute` GPGPU Kernels with Physics & Math Nodes

Load **`shader_compute_physics_lab`** to see full **GPGPU Compute + Physics + Render Hybrid** execution:

- Wire `math_const` (`GravityConst = -9.81`) → `physics_force` (`OrbitalGravity`) → `shader_buffer_atom` (`particles[256]`) + `shader_workgroup_atom` (`@workgroup_size(64,1,1)`) → `shader_compute_stage` (`cs_main` `physics_verlet_particles` / `nbody_attractor`).
- Interact live in **`shader_compute_studio`**: drag your pointer across the canvas to steer the gravitational attractor, switch between **Verlet Physics** and **N-Body Orbit**, dispatch `+20 Passes`, and inspect live `Float32Array` `Particle` storage buffer rows (`pos`, `vel`, `energy`)!

<!-- diagram: tut7-step3-compute-physics-gpgpu -->

---

## Step 4 · Formal Verification (`SHD001`–`SHD004`), Lean 4 GPU Proofs & 6-Format + 5-Target CodeGen

Every shader graph is statically verified (`SHD001` binding uniqueness, `SHD002` WebGPU workgroup `≤ 256` & shared memory `≤ 16 KB`, `SHD003` `@location` uniqueness & hex validation, `SHD004` UI effect & surface bounds) and compiled across all 5 CodeGen targets:

- **Lean 4**: Decidable proofs (`wg_*_within_webgpu_limit`, `wg_*_shared_mem_safe`, `shaderPipe_*_has_wgsl_webgl2`, `shaderPipelineCatalog_nonempty` via `by decide`).
- **React TSX & Standalone HTML**: Live WebGPU/WebGL 2 interactive surfaces + embedded 6-format shader bundles.
- **Uno Platform 7 (C#)** & **FerroUI (Rust `wgpu`)**: Ready-to-run native WGSL, DirectX 12 HLSL SM 6.0, WebGL 2 GLSL ES 3.00, and Apple Metal MSL 2.4 catalogs!

<!-- diagram: tut7-step4-multi-format-codegen-lean4 -->

---

## Next Steps

- Technical architecture & transpiler spec: [23 · Shaders, WebGPU & UI Pipeline Reference](./23-shaders-webgpu-webgl-reference.md)
- Complete per-node catalog: [Chapter 13 · WGSL Shaders & GPU Pipeline (12 Kinds)](./nodes/13-shaders-webgpu-webgl-gpu-pipeline.md)
