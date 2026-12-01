# Chapter 14 · MATLAB Engine & Simulink Nodes (12 Kinds)

All 12 MATLAB Engine and Simulink node kinds follow LeanUI's mandatory **Atomic-First Bottom-Up Stratification** (`5` Tier 0 Atomic Primitives + `5` Tier 1 Atomic-Backed Composite Sub-Programs + `2` Tier 2 Live Interactive Views) and support **WebGPU `@compute` shaders + 4-wide SIMD Float64 acceleration**, **Copy-on-Write cloning**, **Verifier rules (`MAT001`–`MAT003`, `SIM001`–`SIM003`)**, and **all 5 CodeGen targets**.

<!-- diagram: tut8-step1-matlab-engine-webgpu | MATLAB Engine & WebGPU Compute Node Architecture -->

---

## Tier 0 · Atomic MATLAB & Simulink Primitives (5 Kinds)

### 1. `matlab_matrix_atom` (`⚛ Matrix`)
- **Tier**: `⚛ Atomic` (`category: 'data'`)
- **Inputs**: `sizeIn : MathSignal | Nat | Int | List`
- **Outputs**: `matrix : MatlabMatrix`, `buffer : GpuBuffer`
- **Key Properties**: `varName`, `generator` (`literal | zeros | ones | eye | linspace | rand | diag | magic | hilb`), `rows`, `cols`, `valuesLiteral`, `startVal`, `endVal`, `precision` (`f64_simd | f32_webgpu`), `gpuArray`
- **Verifier**: `MAT001` validates `1 <= rows <= 4096` and `1 <= cols <= 4096`.
- **CodeGen**: Lean 4 `matlabMat_*_dims_positive` decidable theorem + `.m` matrix initialization + React/HTML/Uno/Ferro specs.

### 2. `matlab_op_atom` (`⚛ MATLAB Op`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `a : MatlabMatrix`, `b : MatlabMatrix`, `kernel : MatlabKernel`
- **Outputs**: `result : MatlabMatrix`, `signal : MathSignal`
- **Key Properties**: `outputVar`, `opKind` (`mtimes | times | plus | minus | rdivide | ldivide | transpose | inv | det | eig | svd | lu | qr | chol | fft | ifft | conv | filter | cumsum | norm | dot | cross | sin | cos | exp | log | sqrt | abs`), `argA`, `argB`, `accelTarget` (`auto | webgpu_compute | simd_f64`), `workgroupSize`
- **CodeGen**: Emits exact MATLAB operator syntax (`A * B`, `A \ b`, `eig(A)`, `fft(x)`) and SIMD/WebGPU runtime evaluation.

### 3. `matlab_gpu_kernel_atom` (`⚛ GPU Kernel`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `data : MatlabMatrix | GpuBuffer | SimulinkSignal | MathSignal`
- **Outputs**: `kernel : MatlabKernel`, `stage : ShaderStage`
- **Key Properties**: `kernelName`, `kernelKind` (`gemm_tiled | fft_radix2 | conv1d | rk4_batch_ode | vec_map_reduce | elementwise_simd | custom_wgsl`), `workgroupX`, `workgroupY`, `tileSize`, `vectorWidth` (`1|2|4|8`), `precision`, `batchCount`, `wgslBody`
- **Verifier**: `MAT002` proves `workgroupX * workgroupY <= 1024` and `tileSize <= 32`.
- **CodeGen**: Emits production WebGPU WGSL `@compute` shaders + Lean 4 `matlabKernel_*_webgpu_safe` theorems.

### 4. `simulink_signal_atom` (`⚛ Sim Signal`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `workspace : MatlabMatrix | MatlabWorkspace | MathSignal`
- **Outputs**: `sig : SimulinkSignal`, `val : MathSignal`
- **Key Properties**: `signalName`, `sourceKind` (`step | sine | chirp | ramp | pulse | constant | band_limited_white_noise | from_workspace`), `amplitude`, `frequencyHz`, `phaseRad`, `bias`, `stepTime`, `sampleTime`, `unit`

### 5. `simulink_block_atom` (`⚛ Sim Block`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `in : SimulinkSignal`, `in2 : SimulinkSignal`
- **Outputs**: `out : SimulinkSignal`, `val : MathSignal`
- **Key Properties**: `blockLabel`, `blockKind` (`gain | sum | product | integrator | derivative | unit_delay | transfer_fcn | state_space | pid | saturation | dead_zone | rate_limiter | relay | switch | mux | demux | zero_order_hold | quantizer | lookup_1d`), `gain`, `numCoeffs`, `denCoeffs`, `kp`, `ki`, `kd`, `upperLimit`, `lowerLimit`, `sampleTime`
- **Verifier**: `SIM002` checks `upperLimit > lowerLimit` for saturation blocks.

---

## Tier 1 · Atomic-Backed Composite Sub-Programs (5 Kinds)

<!-- diagram: tut8-step2-simulink-ode45-scope | Simulink Composite Subsystems, ODE45 Solver & Live Oscilloscope -->

### 6. `matlab_script` (`Script .m ↗`)
- **Tier**: `◈ Composite` (`subGraph` drill-down + CoW cloneable)
- **Inputs**: `workspace : MatlabWorkspace`, `matrices : MatlabMatrix`, `kernel : MatlabKernel`
- **Outputs**: `workspace : MatlabWorkspace`, `result : MatlabMatrix`
- **Capabilities**: Full MATLAB `.m` recursive-descent interpreter (`for`, `if`/`else`, `while`, matrix literals, ranges, indexing, `gpuArray`/`gather`, `plot`, `disp`).

### 7. `matlab_workspace` (`Workspace ↗`)
- **Tier**: `◈ Composite` (`category: 'data'`, `subGraph` drill-down)
- **Inputs**: `matrices : MatlabMatrix`, `kernels : MatlabKernel`
- **Outputs**: `workspace : MatlabWorkspace`, `matrix : MatlabMatrix`
- **Verifier**: `MAT003` validates `16 <= maxMemoryMb <= 16384`.

### 8. `simulink_subsystem` (`Subsystem ↗`)
- **Tier**: `◈ Composite` (Reusable Masked Subsystem with nested `subGraph`)
- **Inputs**: `in : SimulinkSignal`, `in2 : SimulinkSignal`, `workspace : MatlabWorkspace`
- **Outputs**: `out : SimulinkSignal`
- **Key Properties**: `subsystemName`, `maskParams`, `executionMode` (`virtual | atomic | triggered | enabled`), `sampleTime`, `inportLabels`, `outportLabels`.

### 9. `simulink_solver` (`ODE45 ↗`)
- **Tier**: `◈ Composite` (`subGraph` drill-down with WebGPU batch RK4 kernel)
- **Inputs**: `kernel : MatlabKernel | ShaderStage`
- **Outputs**: `solver : SimulinkModel`
- **Key Properties**: `solverKind` (`ode45_dormand_prince | ode4_rk4 | ode23_bogacki | ode1_euler | ode15s_bdf_stiff | discrete_fixed`), `startTime`, `stopTime`, `fixedStep`, `relTol`, `absTol`, `accelMode`, `batchTrajectories`.
- **Verifier**: `SIM001` validates `stopTime > startTime`, `fixedStep > 0`, `1 <= batchTrajectories <= 4096`.

### 10. `simulink_model` (`Simulink ↗`)
- **Tier**: `◈ Composite` (Top-level Simulink Block Diagram Model)
- **Inputs**: `signals : SimulinkSignal`, `solver : SimulinkModel`, `workspace : MatlabWorkspace`
- **Outputs**: `model : SimulinkModel`, `out : SimulinkSignal`
- **Capabilities**: Continuous/discrete hybrid simulation, algebraic loop detection, step-response metrics, FFT, Bode & Monte-Carlo GPU sweeps.

---

## Tier 2 · Interactive Live Views (2 Kinds)

### 11. `matlab_studio_view` (`MATLAB View ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `workspace : MatlabWorkspace`, `kernels : MatlabKernel`, `style : Style`
- **Outputs**: `onRun : Event`
- **Live Capabilities**: Interactive `>> ` MATLAB Command Window REPL, Workspace Variable Table, live WebGPU / Float64-SIMD 64×64 GEMM benchmark, FFT/Time/Heatmap/WGSL visualizers, and `.m` script export.

### 12. `simulink_scope_view` (`Sim Scope ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `model : SimulinkModel`, `signals : SimulinkSignal`, `style : Style`
- **Outputs**: `onStep : Event`
- **Live Capabilities**: Multi-channel SVG Oscilloscope with 64-trajectory GPU uncertainty envelope, live Solver switcher, PID `Kp`/`Ki`/`Kd` sliders, Step-Response metrics, FFT Spectrum, Bode Plot & WGSL RK4 viewer.
