# Working with Raw LLVM IR: SSA Verifier, Pass Pipeline & CFG Workbench

Beyond generating raw LLVM IR as Target #45, LeanUI provides a **complete, interactive LLVM IR engineering environment** spanning **Studio Multi-Preview**, the **Unified Terminal / Desktop CLI**, and the **AI Agent MCP Server**.

---

## 1. Interactive `⚙ Raw LLVM IR & CFG Workbench` in LeanUI Studio

Open any module (or try our 2 flagship samples: **`Raw LLVM IR SSA & Pass Workbench`** and **`LLVM IR Multi-Arch Native & WASM32 Kernel`**) and open the **Multi-Preview** selector → **`⚙ LLVM IR / CFG`** (or pop it out into a floating preview window alongside your Node Graph, Live Preview, and Terminal!).

### Features Inside the Workbench
1. **Live Multi-Arch Target Triple & Optimization Switcher**: Instantly switch between `Native Auto`, `x86_64 Linux`, `ARM64 macOS`, `x86_64 Win64`, `WASM32`, and `RISC-V 64`, plus `-O0` through `-Oz` and SIMD `<4 x i32>` / `<4 x f64>` kernels.
2. **Real-Time SSA & CFG Structural Verifier (`LLVM001`–`LLVM007`)**:
   - `LLVM001` (Error): Missing basic block terminator (`ret` / `br` / `switch` / `unreachable`).
   - `LLVM002` (Error): Duplicate SSA register definition (`%x` assigned twice in one function).
   - `LLVM003` (Error): Branch target `%label` missing in function.
   - `LLVM004` (Warning): Unreachable basic block (`simplifycfg` candidate).
   - `LLVM005` (Warning): Dead unused pure SSA instruction (`dce` candidate).
   - `LLVM006` (Info): Stack `alloca` promotable to pure SSA (`mem2reg` candidate).
   - `LLVM007` (Info): Constant-foldable arithmetic / comparison (`constprop` candidate).
3. **Interactive Optimization Pass Pipeline**: Toggle **`verify`**, **`mem2reg`**, **`constprop`**, **`dce`**, and **`simplifycfg`** live and inspect instruction deltas (`-N ops / -X%`) and per-pass logs!
4. **Live SVG Control-Flow Graph (CFG) Visualizer**: Select any function (e.g., `@<App>_dispatch`, `@main`) to inspect its color-coded basic blocks, SSA op previews, cyclomatic complexity (`CC`), and true/false/switch branch edges.
5. **Live Editable Raw IR Sandbox (`✎ Edit Raw IR`)**: Hand-edit raw LLVM IR directly inside Studio, click **`▶ Verify & Run Passes`**, and watch the SSA verifier, pass optimizer, and CFG update instantaneously!

---

## 2. Unified Terminal & Desktop CLI (`leanui llvm`)

Every LLVM IR capability works identically inside LeanUI Studio's built-in Multi-Terminal (against the virtual `/workspace` filesystem) AND in real desktop shells (`npx leanui llvm ...`):

```bash
# Emit raw LLVM IR (.ll) with optional triple, opt level, SIMD & DWARF debug info
leanui llvm emit --triple aarch64-apple-darwin --opt O2 --simd simd_4xf64 --debug

# Run SSA & CFG structural verifier on the active module or any .ll file in VFS
leanui llvm verify
leanui llvm verify /workspace/build/llvm/boundedcounter.ll

# Run composable optimization passes and inspect instruction reduction
leanui llvm opt --passes verify,mem2reg,constprop,dce,simplifycfg

# Render ASCII Control-Flow Graph (CFG) in the terminal
leanui llvm cfg
leanui llvm cfg --fn @BoundedCounter_dispatch

# Generate the complete multi-file LLVM IR project (src/*.ll, include/*.h, C bridge, Makefile, CMakeLists.txt, tests/)
leanui llvm build --triple native_auto --opt O2
```

---

## 3. AI Agent MCP Tool (`inspect_llvm_ir`)

AI agents connected to `@leanui/mcp-server` can invoke **`inspect_llvm_ir`** to compile the active graph (or analyze arbitrary `rawIr`), run passes, inspect SSA diagnostics (`LLVM001`–`LLVM007`), and read the structured CFG & metrics:

```json
{
  "name": "inspect_llvm_ir",
  "arguments": {
    "targetTriple": "wasm32-unknown-unknown",
    "optLevel": "Oz",
    "vectorizeSimd": "simd_4xi32",
    "passes": ["verify", "mem2reg", "constprop", "dce", "simplifycfg"]
  }
}
```

---

## 4. Flagship LLVM IR Sample Projects & Solutions

- **`llvm_ir_compiler_workbench`** (*Raw LLVM IR SSA & Pass Workbench*) — Models SSA register allocation bounds (`registersAllocated <= maxRegisters`), `constprop`/`dce` pass pipelines, and native code size estimation.
- **`llvm_ir_wasm_native_kernel`** (*LLVM IR Multi-Arch Native & WASM32 Kernel*) — Models a zero-allocation ring buffer (`queuedFrames <= ringCapacity`) with 4x/8x SIMD vector width invariants targeting `x86_64`, `aarch64`, `riscv64`, and `wasm32`.
- **Solution Templates**: `llvm_ir_compiler_pipeline_suite` and `llvm_ir_embedded_wasm_kernel_suite` (both ship with pre-wired Lean 4 proof & LLVM IR testing suites!).

---

## 5. Related References

- [LLVM IR → Lean 4 (`IrToLean`) & Self-Verifying SSA Graph IR Guide](./guide-ir-to-lean-and-graph-verification.md)
- [State-of-the-Art LLVM IR Verification: Alive2 BitVec TV, Constant-Time Crypto, eBPF/WCET & Proof-Carrying CodeGen](./guide-sota-llvm-ir-proofs-and-codegen.md)
- [Target #45 · Raw LLVM IR Export Reference](./export/target-llvm-ir.md)
- [LLVM IR Testing Guide (`llvm-lit` · `FileCheck` · Clang FFI)](./testing/testing-llvm-ir.md)
- [6-Part Series · Lean 4 Proof Verification in Automated Testing & E2E](./testing-proofs/01-why-formal-proofs-plus-e2e-testing.md)
