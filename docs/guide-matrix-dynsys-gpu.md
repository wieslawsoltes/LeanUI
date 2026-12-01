# Tutorial 8 · Matrix Engine & Dynamic Systems (WebGPU Compute + SIMD)

Build **Matrix-script linear algebra, FFT/DSP scripts, and Dynamic Systems continuous/discrete closed-loop control models** visually in LeanUI Studio — hardware-accelerated with **WebGPU `@compute` shaders** (16×16 shared-memory tiled GEMM, Radix-2 FFT butterflies, parallel batch RK4 ODE sweeps) and **4-wide unrolled `Float64Array` SIMD** fallback, with **Lean 4 formal bounds proofs** and full **5-target CodeGen**.

---

## Step 1 · Matrix Engine Workbench (`matrix_engine_gpu_studio`)

Open **`📚 Samples (46) ▾` → `Matrix & Dynamic Systems` → `🧮 Matrix Engine & WebGPU Linear Algebra / FFT DSP Studio`**.

<!-- diagram: tut8-step1-matrix-engine-webgpu | Step 1 · Matrix Engine Node Graph — SIMD Matrices, Linear Solve A\b, Eigenvalues, WebGPU Tiled GEMM & Live Command Window REPL -->

### What You Can Do Live in Preview
- **Interactive Command Window (`>>`)**: Type any matrix script expression (`det(A)`, `eig(A)`, `inv(A) * b`, `magic(4)`, `fft(sig)`, `gpuArray(A) * gpuArray(A)'`, `for i = 1:5 ... end`) and press `Enter` to evaluate directly against the live workspace.
- **Hardware GEMM Benchmark (`⚡ Bench 64×64 GEMM`)**: Dispatches a real WebGPU `GPUComputePipeline` (`@workgroup_size(16, 16, 1)` shared-memory tiled FMA kernel) when `navigator.gpu` is available, or seamlessly runs 4-wide unrolled `Float64Array` SIMD on CPU, reporting exact milliseconds and **GFLOPS**.
- **Workspace Variable Inspector & Visualizers**: Switch between **📊 FFT Spectrum**, **📈 Time Plot**, **▦ Matrix Heatmap**, and **⚡ WebGPU WGSL**, or click **`⬇ .m Script`** to export a runnable matrix-script `.m` file.

---

## Step 2 · Dynamic Systems Closed-Loop Control, ODE45 & WebGPU Monte-Carlo Sweep (`dynsys_flight_control_studio`)

Open **`📚 Samples (46) ▾` → `Matrix & Dynamic Systems` → `📐 Dynamic Systems Closed-Loop Control, ODE45 Solver & WebGPU Batch Sweep Studio`**.

<!-- diagram: tut8-step2-dynsys-ode45-scope | Step 2 · Dynamic Systems Block Diagram — Step/Gust Signal Sources, Masked PID Subsystem, Transfer Function Plant, ODE45 Solver & Live Oscilloscope -->

### Interactive Dynamic Systems Features
1. **Real Numerical Solvers**: Switch live between **ODE45 (Dormand-Prince)**, **ODE4 (RK4 Fixed)**, **ODE23 (Bogacki)**, **ODE1 (Euler)**, **ODE15s (Stiff)**, and **Discrete Fixed-Step**.
2. **Real-Time PID Tuning & Step Metrics**: Drag the **`Kp`**, **`Ki`**, and **`Kd`** sliders to watch the closed-loop airframe response update immediately along with exact **Rise Time (10–90%)**, **Settling Time (±2%)**, **Overshoot %**, and **Steady-State Error**.
3. **64-Trajectory WebGPU RK4 Batch Uncertainty Envelope**: Toggle **`⚡ GPU Envelope`** to visualize the min/max robustness band across perturbed plant damping and controller gains, or switch tabs to **📊 FFT Spectrum**, **〰 Bode Plot**, and **⚡ WGSL RK4 Batch**.
4. **Algebraic Loop Detection**: `dynsys_model` automatically verifies stateful integrator/delay loop breaking (`0 Algebraic Loops`).

---

## Step 3 · Lean 4 Formal Bounds Proofs & 5-Target CodeGen

<!-- diagram: tut8-step3-matrix-dynsys-lean4-codegen | Step 3 · Decidable Lean 4 Matrix/Workgroup/Solver Theorems & Full 5-Target CodeGen (Lean 4, React TSX, HTML, Uno 7 C#, FerroUI Rust) -->

Every Matrix & Dynamic Systems graph compiles with **0 errors** across all 5 maintained targets:
- **Lean 4**: Decidable theorems proving `rows > 0 ∧ cols > 0`, `workgroupX * workgroupY <= 1024 ∧ tileSize <= 32`, and `stopTimeMs > 0 ∧ stepMs > 0 ∧ batchTrajectories <= 4096`.
- **React TSX & Standalone HTML**: Interactive Matrix Command Window & Dynamic Systems Scope components with embedded `.m` script & WGSL compute kernels.
- **Uno 7 (C#)** & **FerroUI (Rust)**: Typed matrix/solver records & `const` WGSL compute shaders ready for `Vector<double>` / `wgpu`.

See **[Chapter 14 · Matrix & Dynamic Systems Node Catalog →](./nodes/14-matrix-dynsys-webgpu.md)** for all 12 node specifications.
