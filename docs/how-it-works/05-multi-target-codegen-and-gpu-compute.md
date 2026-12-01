# 05 · Multi-Target Compilation, WGSL Shaders & WebGPU/SIMD Compute

A central promise of LeanUI (**Rule 3**) is that **every feature compiles cleanly across all 5 maintained application targets plus GPU shaders and binary document formats from the exact same verified `SpecGraph`**. Rather than maintaining five divergent rewrites, LeanUI factors shared lowering logic into `@leanui/codegen-common` and fans out cleanly to specialized target emitters.

<!-- diagram: arch-05-codegen-shader-compute | Single-IR Multi-Target Compilation — 5 Application Targets, Office/PDF Exports, 6 GPU Shader Languages & WebGPU/SIMD Compute Engine -->

---

## The 5 Maintained Application CodeGen Targets

| Target Package | Output Stack | Generated Artifacts | Best Use Case |
| :--- | :--- | :--- | :--- |
| **`@leanui/codegen-lean`** | **Lean 4.14** (`.lean`) | `State`, `Action`, `update`, decidable domain theorems (`by decide` / `by omega`), custom proofs & `lakefile.lean` | Formal safety proofs, CI mathematical gates, verified core specs |
| **`@leanui/codegen-html`** | **Standalone HTML5** (`.html`) | Single-file zero-dependency HTML/CSS/JS apps, live WebGL2/WebGPU canvases, interactive Matrix REPL / ODE Scope & multi-screen clickable Prototypes | Instant sharing, offline kiosks, embedded docs & zero-build deployments |
| **`@leanui/codegen-react`** | **React + TypeScript** (`.tsx`) | Strongly typed functional components, state reducers, design token CSS, WGSL shader constants & full Vite project ZIPs | Modern web teams shipping React/TypeScript production apps |
| **`@leanui/codegen-uno-reactor`** | **Uno Platform 7** (C# / `.NET 10`) | MVUX/Markup or MVVM+XAML Views, ViewModels, C# records, shader/matrix constants & `.csproj` ZIP archives | Cross-platform desktop, mobile & WebAssembly enterprise .NET apps |
| **`@leanui/codegen-ferroui`** | **FerroUI (Rust)** (`.rs`) | Idiomatic Rust structs, exhaustive `match` reducers, `rsx!`/builder views, `wgpu` WGSL shader modules & Cargo ZIPs | High-performance native systems, embedded HMIs & memory-safe Rust apps |

### Shared Lowering & Binary Writers (`@leanui/codegen-common`)

To keep all 5 targets in lockstep without duplication, `@leanui/codegen-common` centralizes:
- **Effective Graph Collectors**: Flattens nested `subGraph` Sub-Programs, CoW sparse overrides, DI containers, DCS loops, Shader pipelines, and Matrix/ODE models into normalized intermediate descriptors.
- **Zero-Dependency ZIP & OpenXML Writers**: Generates genuine `.docx` (Word), `.xlsx` (Excel with live formulas), `.pptx` (PowerPoint), and multi-file React/Uno/Ferro project `.zip` archives purely in TypeScript.
- **Zero-Dependency Vector PDF Writer**: Emits multi-page vector PDF reports, invoices, forms, and annotated architecture decks directly in the browser.

---

## Canonical WGSL-First Shader Transpiler (6 GPU Formats)

Graphics and compute shaders in LeanUI (`packages/core/src/shaders/`) follow a **WGSL-First** architecture:

1. **Compose Visually from Tier 0 Atomics**: Build `@vertex`, `@fragment` (pixel), and `@compute` shaders using `shader_expr_atom`, `shader_uniform_atom`, `shader_texture_atom`, `gpu_buffer_atom`, `shader_stage`, `shader_pipeline`, and `ui_shader_effect`.
2. **Couple Shaders with Math, Physics & UI**: Bind any `state` or `computed` ViewModel value directly to a GPU uniform, run 256-particle Verlet/N-Body physics inside a `@compute` stage, or attach `ui_shader_effect` (`frosted_glass`, `holographic_border`, `sdf_glow`, `chromatic_aberration`, `liquid_ripple`) to **any UI control**.
3. **Transpile Canonical WebGPU WGSL to 6 Native Targets**:
   - **WebGPU WGSL** (canonical intermediate representation)
   - **WebGL 2 GLSL ES 3.00** (universal browser fallback)
   - **Vulkan GLSL 450** (desktop/mobile Vulkan)
   - **DirectX 12 HLSL SM 6.0** (Windows / Xbox / Uno)
   - **Apple Metal MSL 2.4** (macOS / iOS / VisionOS)
   - **SPIR-V Assembly** (portable binary shader IR)

---

## Hardware-Accelerated Matrix Compute & ODE45/RK4 Engine

For scientific computing, DSP, and closed-loop control (`packages/core/src/matrix-dynsys/`), LeanUI pairs **real WebGPU `@compute` shaders** with a **deterministic 4-wide unrolled `Float64Array` SIMD CPU fallback**:

- **Real WebGPU `GPUComputePipeline` Dispatch**: When `navigator.gpu` is available, `compute_gpu_kernel_atom` compiles and dispatches genuine WGSL compute shaders directly on the GPU:
  - **`gemm_tiled`**: 16×16 workgroup shared-memory (`var<workgroup>`) tiled FMA matrix multiplication (`C = A × B`).
  - **`fft_radix2`**: Parallel Radix-2 Cooley-Tukey FFT butterfly stages.
  - **`conv1d`**: 1D FIR/DSP convolution kernel.
  - **`rk4_batch_ode`**: Parallel multi-trajectory Runge-Kutta 4 ODE integrator sweeping 64+ perturbed control-loop parameter sets simultaneously for robustness envelopes.
  - **`elementwise_simd` / `vec_map_reduce`**: `vec4<f32>` vectorized reductions and maps.
- **Deterministic 4-Wide Float64 SIMD Fallback**: In environments without WebGPU (or when IEEE-754 double precision is selected), dense matrices execute on flat `Float64Array` buffers with 4-wide unrolled IKJ cache-friendly GEMM, partial-pivoting linear solve (`A \ b`), `inv`, `det`, `lu`, `qr`, `chol`, Jacobi `eig`, `svd`, Radix-2 `fft`/`ifft`, and adaptive `ode45_dormand_prince` / `ode4_rk4` / `ode15s_bdf_stiff` solvers.
- **Formal Bounds Verification**: Every kernel and solver is statically verified by `MAT001`–`MAT003` and `DYN001`–`DYN003` and backed by decidable Lean 4 theorems proving workgroup sizes (`≤ 1024`), tile bounds (`≤ 32`), positive matrix dimensions, and zero algebraic loops.

---

**Next in series:** [06 · Inside LeanUI Studio: Docking IDE, 8 Stage Modes & 10k Scale →](./06-how-studio-ide-is-built.md)
