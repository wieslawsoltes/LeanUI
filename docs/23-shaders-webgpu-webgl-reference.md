# 23 · WGSL-First Shaders, WebGPU, WebGL 2 & UI Pipeline Reference

LeanUI implements a **WebGPU WGSL-first** unified GPU shader architecture supporting **Vertex (`@vertex`)**, **Pixel/Fragment (`@fragment`)**, and **Compute (`@compute`)** shaders — fully integrated with **Math**, **Physics**, **Formal Verification (Lean 4)**, and the **UI Pipeline**, with deterministic transpilation into **6 shader formats** and **all 5 maintained CodeGen targets**.

<!-- diagram: tut7-step1-shader-atoms-math-wgsl -->

---

## 1. Canonical WGSL IR & 6-Format Shader Transpiler

All shader graphs compile first to canonical **WebGPU WGSL** (`compileEffectiveShaderGraph` / `buildShaderBundle` in `packages/core/src/shader/index.ts`), automatically lifting connected `math_const`/`math_op` nodes into `const MATH_*` declarations and `physics_world`/`physics_force` parameters into compute integration uniforms, then deterministically lower to all 6 targets:

| Target Key | Format | Graphics API / Platform | Key Features Emitted |
|---|---|---|---|
| `wgsl` | **WebGPU WGSL** (Canonical) | WebGPU, Rust `wgpu`, Dawn | `@group/@binding`, `@vertex`, `@fragment`, `@compute @workgroup_size(x,y,z)`, `var<storage, read_write>` |
| `webgl2_glsl` | **GLSL ES 3.00** | WebGL 2 (all browsers) | `#version 300 es` paired vertex & fragment shaders ready for `gl.compileShader` |
| `vulkan_glsl` | **GLSL 450** | Vulkan / Desktop OpenGL | `#version 450`, `layout(set = 0, binding = n)`, `layout(local_size_x=...) in`, `std430` SSBO |
| `hlsl` | **HLSL SM 6.0** | DirectX 12 / WinUI / Uno | `cbuffer`, `RWStructuredBuffer`, `[numthreads(x,y,z)]`, `SV_Position`, `SV_Target` |
| `msl` | **Metal MSL 2.4** | Apple macOS / iOS / VisionOS | `#include <metal_stdlib>`, `vertex`, `fragment`, `kernel`, `[[buffer(n)]]`, `[[position]]` |
| `spirv_asm` | **SPIR-V 1.6 ASM** | Cross-API Binary IR | `OpCapability Shader`, `OpMemoryModel Logical GLSL450`, `OpEntryPoint`, `OpExecutionMode` |

---

## 2. Seamless UI Pipeline, Math & Physics Integration

- **Universal UI Pipeline Attachment**: `STYLE_IN` on EVERY UI node (`container`, `card`, `button`, `text`, `navbar`, `modal`, `canvas_2d`, `viewport_3d`, etc.) accepts both `Style` and `ShaderPipeline`. Wiring `ui_shader_effect` (`frosted_glass`, `holographic_border`, `ripple_wave`, `sdf_glow`, `chromatic_bloom`) applies GPU-backed visual styling directly to any UI element.
- **Math Integration**: `isPortCompatible` allows `MathSignal` (`math_const`, `math_op`) to connect directly into `ShaderExpr` and `ShaderUniform` ports.
- **Physics Integration**: `physics_force` and `physics_body` connect directly into `shader_buffer_atom` and `shader_compute_stage`, synchronizing gravity, damping, and attractor forces with `ShaderComputeRuntime` (`Float32Array` zero-GC particle buffer).

<!-- diagram: tut7-step3-compute-physics-gpgpu -->

---

## 3. Verifier Diagnostic Codes (`SHD001`–`SHD004`)

| Code | Severity | Checked Nodes & Invariants |
|---|---|---|
| `SHD001` | Error | `shader_uniform_atom` (valid WGSL identifier, `groupIndex >= 0`, `bindingIndex >= 0`, no duplicate `@group/@binding`), `shader_buffer_atom` (`bufferName` non-empty, `elementCount > 0`, no duplicate `@group/@binding`) |
| `SHD002` | Error | `shader_workgroup_atom` (`1 <= sizeX*sizeY*sizeZ <= 256` WebGPU invocation limit, `0 <= sharedMemBytes <= 16384` WebGPU shared memory limit, `dispatchX/Y/Z > 0`) |
| `SHD003` | Error | `shader_vertex_attr_atom` (`0 <= location <= 15`, no duplicate `@location`), `shader_fragment_stage` (valid hex `primaryHex` & `secondaryHex`) |
| `SHD004` | Error | `ui_shader_effect` (`0 <= intensity <= 5`, valid `accentHex`), `ui_shader_surface` (`64..4096px`), `shader_compute_studio` (`64..4096px`, `particleCount >= 16`) |

---

## 4. Five Maintained CodeGen Targets (`shader-emitters.ts`)

1. **Lean 4 (`emitLeanShaders`)**: Emits `ShaderWorkgroupSpec`, `ShaderPipelineSpec`, `shaderPipelineCatalog`, and decidable proofs (`wg_*_within_webgpu_limit`, `wg_*_shared_mem_safe`, `shaderPipe_*_has_wgsl_webgl2`, `shaderPipelineCatalog_nonempty` via `by decide`).
2. **React TSX (`emitTsShaderRuntime`)**: Emits `LEANUI_SHADERS_WGSL`, `LEANUI_SHADERS_WEBGL2`, `LEANUI_SHADER_TARGETS`, `<LeanUiShaderSurfaceView />`, and `<LeanShaderComputeLabView />`.
3. **Standalone HTML (`emitJsShaderRuntime`)**: Emits `window.__LEANUI_SHADERS` + live WebGL 2 `[data-lean-shader-surface]` & `[data-lean-shader-compute]` widgets with 6-format source tabs.
4. **Uno Platform 7 C# (`emitCSharpShaders`)**: Emits `LeanUiShaderCatalog` (`CanonicalWgsl`, `DirectX12Hlsl`, `WebGl2GlslEs300`, `AppleMetalMsl`) & `GpuComputeDispatchSpec`.
5. **FerroUI Rust (`emitRustShaders`)**: Emits `wgpu`-ready `WGSL_CANONICAL_SHADER`, `WEBGL2_GLSL_SHADER`, `HLSL_SM6_SHADER`, `MSL_METAL_SHADER`, `PRIMARY_GPU_PIPELINE`, and `create_wgpu_shader_descriptor()`.

<!-- diagram: tut7-step4-multi-format-codegen-lean4 -->
