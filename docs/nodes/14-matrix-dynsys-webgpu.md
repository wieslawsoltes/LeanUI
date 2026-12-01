# Chapter 14 · Matrix Engine & Dynamic Systems Nodes (12 Kinds)

All 12 Matrix Engine and Dynamic Systems node kinds follow LeanUI's mandatory **Atomic-First Bottom-Up Stratification** (`5` Tier 0 Atomic Primitives + `5` Tier 1 Atomic-Backed Composite Sub-Programs + `2` Tier 2 Live Interactive Views) and support **WebGPU `@compute` shaders + 4-wide SIMD Float64 acceleration**, **Copy-on-Write cloning**, **Verifier rules (`MAT001`–`MAT003`, `DYN001`–`DYN003`)**, and **all 5 CodeGen targets**.

<!-- diagram: tut8-step1-matrix-engine-webgpu | Matrix Engine & WebGPU Compute Node Architecture -->

---

## Tier 0 · Atomic Matrix & Dynamic Systems Primitives (5 Kinds)

### 1. `matrix_array_atom` (`⚛ Matrix`)
- **Tier**: `⚛ Atomic` (`category: 'data'`)
- **Inputs**: `sizeIn : MathSignal | Nat | Int | List`
- **Outputs**: `matrix : DenseMatrix`, `buffer : GpuBuffer`
- **Key Properties**: `varName`, `generator` (`literal | zeros | ones | eye | linspace | rand | diag | magic | hilb`), `rows`, `cols`, `valuesLiteral`, `startVal`, `endVal`, `precision` (`f64_simd | f32_webgpu`), `gpuArray`
- **Verifier**: `MAT001` validates `1 <= rows <= 4096` and `1 <= cols <= 4096`.
- **CodeGen**: Lean 4 `matrixMat_*_dims_positive` decidable theorem + `.m` matrix initialization + React/HTML/Uno/Ferro specs.

### 2. `matrix_op_atom` (`⚛ Matrix Op`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `a : DenseMatrix`, `b : DenseMatrix`, `kernel : ComputeKernel`
- **Outputs**: `result : DenseMatrix`, `signal : MathSignal`
- **Key Properties**: `outputVar`, `opKind` (`mtimes | times | plus | minus | rdivide | ldivide | transpose | inv | det | eig | svd | lu | qr | chol | fft | ifft | conv | filter | cumsum | norm | dot | cross | sin | cos | exp | log | sqrt | abs`), `argA`, `argB`, `accelTarget` (`auto | webgpu_compute | simd_f64`), `workgroupSize`
- **CodeGen**: Emits exact matrix operator syntax (`A * B`, `A \ b`, `eig(A)`, `fft(x)`) and SIMD/WebGPU runtime evaluation.

### 3. `compute_gpu_kernel_atom` (`⚛ GPU Kernel`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `data : DenseMatrix | GpuBuffer | DynamicSignal | MathSignal`
- **Outputs**: `kernel : ComputeKernel`, `stage : ShaderStage`
- **Key Properties**: `kernelName`, `kernelKind` (`gemm_tiled | fft_radix2 | conv1d | rk4_batch_ode | vec_map_reduce | elementwise_simd | custom_wgsl`), `workgroupX`, `workgroupY`, `tileSize`, `vectorWidth` (`1|2|4|8`), `precision`, `batchCount`, `wgslBody`
- **Verifier**: `MAT002` proves `workgroupX * workgroupY <= 1024` and `tileSize <= 32`.
- **CodeGen**: Emits production WebGPU WGSL `@compute` shaders + Lean 4 `computeKernel_*_webgpu_safe` theorems.

### 4. `dynsys_signal_atom` (`⚛ Sim Signal`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `workspace : DenseMatrix | NumericWorkspace | MathSignal`
- **Outputs**: `sig : DynamicSignal`, `val : MathSignal`
- **Key Properties**: `signalName`, `sourceKind` (`step | sine | chirp | ramp | pulse | constant | band_limited_white_noise | from_workspace`), `amplitude`, `frequencyHz`, `phaseRad`, `bias`, `stepTime`, `sampleTime`, `unit`

### 5. `dynsys_block_atom` (`⚛ Sim Block`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `in : DynamicSignal`, `in2 : DynamicSignal`
- **Outputs**: `out : DynamicSignal`, `val : MathSignal`
- **Key Properties**: `blockLabel`, `blockKind` (`gain | sum | product | integrator | derivative | unit_delay | transfer_fcn | state_space | pid | saturation | dead_zone | rate_limiter | relay | switch | mux | demux | zero_order_hold | quantizer | lookup_1d`), `gain`, `numCoeffs`, `denCoeffs`, `kp`, `ki`, `kd`, `upperLimit`, `lowerLimit`, `sampleTime`
- **Verifier**: `DYN002` checks `upperLimit > lowerLimit` for saturation blocks.

---

## Tier 1 · Atomic-Backed Composite Sub-Programs (5 Kinds)

<!-- diagram: tut8-step2-dynsys-ode45-scope | Dynamic Systems Composite Subsystems, ODE45 Solver & Live Oscilloscope -->

### 6. `matrix_script` (`Script .m ↗`)
- **Tier**: `◈ Composite` (`subGraph` drill-down + CoW cloneable)
- **Inputs**: `workspace : NumericWorkspace`, `matrices : DenseMatrix`, `kernel : ComputeKernel`
- **Outputs**: `workspace : NumericWorkspace`, `result : DenseMatrix`
- **Capabilities**: Full matrix-script `.m` recursive-descent interpreter (`for`, `if`/`else`, `while`, matrix literals, ranges, indexing, `gpuArray`/`gather`, `plot`, `disp`).

### 7. `numeric_workspace` (`Workspace ↗`)
- **Tier**: `◈ Composite` (`category: 'data'`, `subGraph` drill-down)
- **Inputs**: `matrices : DenseMatrix`, `kernels : ComputeKernel`
- **Outputs**: `workspace : NumericWorkspace`, `matrix : DenseMatrix`
- **Verifier**: `MAT003` validates `16 <= maxMemoryMb <= 16384`.

### 8. `dynsys_subsystem` (`Subsystem ↗`)
- **Tier**: `◈ Composite` (Reusable Masked Subsystem with nested `subGraph`)
- **Inputs**: `in : DynamicSignal`, `in2 : DynamicSignal`, `workspace : NumericWorkspace`
- **Outputs**: `out : DynamicSignal`
- **Key Properties**: `subsystemName`, `maskParams`, `executionMode` (`virtual | atomic | triggered | enabled`), `sampleTime`, `inportLabels`, `outportLabels`.

### 9. `ode_solver` (`ODE45 ↗`)
- **Tier**: `◈ Composite` (`subGraph` drill-down with WebGPU batch RK4 kernel)
- **Inputs**: `kernel : ComputeKernel | ShaderStage`
- **Outputs**: `solver : DynSysModel`
- **Key Properties**: `solverKind` (`ode45_dormand_prince | ode4_rk4 | ode23_bogacki | ode1_euler | ode15s_bdf_stiff | discrete_fixed`), `startTime`, `stopTime`, `fixedStep`, `relTol`, `absTol`, `accelMode`, `batchTrajectories`.
- **Verifier**: `DYN001` validates `stopTime > startTime`, `fixedStep > 0`, `1 <= batchTrajectories <= 4096`.

### 10. `dynsys_model` (`Dynamic Systems ↗`)
- **Tier**: `◈ Composite` (Top-level Dynamic Systems Block Diagram Model)
- **Inputs**: `signals : DynamicSignal`, `solver : DynSysModel`, `workspace : NumericWorkspace`
- **Outputs**: `model : DynSysModel`, `out : DynamicSignal`
- **Capabilities**: Continuous/discrete hybrid simulation, algebraic loop detection, step-response metrics, FFT, Bode & Monte-Carlo GPU sweeps.

---

## Tier 2 · Interactive Live Views (2 Kinds)

### 11. `matrix_workbench_view` (`Matrix View ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `workspace : NumericWorkspace`, `kernels : ComputeKernel`, `style : Style`
- **Outputs**: `onRun : Event`
- **Live Capabilities**: Interactive `>> ` Matrix Command Window REPL, Workspace Variable Table, live WebGPU / Float64-SIMD 64×64 GEMM benchmark, FFT/Time/Heatmap/WGSL visualizers, and `.m` script export.

### 12. `dynsys_scope_view` (`Sim Scope ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `model : DynSysModel`, `signals : DynamicSignal`, `style : Style`
- **Outputs**: `onStep : Event`
- **Live Capabilities**: Multi-channel SVG Oscilloscope with 64-trajectory GPU uncertainty envelope, live Solver switcher, PID `Kp`/`Ki`/`Kd` sliders, Step-Response metrics, FFT Spectrum, Bode Plot & WGSL RK4 viewer.
