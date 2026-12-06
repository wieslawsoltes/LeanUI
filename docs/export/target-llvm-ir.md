# Raw LLVM IR Export Reference (Target #45 — `.ll` · SSA · Opaque Pointers · Multi-Arch)

LeanUI compiles any verified specification graph (`SpecGraph`) or multi-module Solution directly into **raw, spec-compliant LLVM 18+/21 IR (`.ll`)** using modern **opaque pointers (`ptr`)**, typed C-ABI state structs, strict **Static Single Assignment (SSA)**, guarded zero-UB integer arithmetic, multi-block **`switch` CFG dispatch**, optional **SIMD vector kernels**, optional **DWARF v4 debug info**, and a matching **C11 FFI header & host bridge**.

Every generated `.ll` file compiles directly with **real `clang -x ir -O2`** into native binaries (`x86_64`, `aarch64`, `win64`, `riscv64`) or standalone **WebAssembly (`wasm32`)** modules!

---

## 1. Quickstart: Compile & Run Generated LLVM IR

```bash
# 1. Emit raw LLVM IR from CLI or Unified Terminal
leanui llvm emit --opt O2 --out /workspace/build/bounded-counter.ll

# 2. Or export complete multi-file LLVM IR project (src/*.ll, include/*.h, C bridge, Makefile, CMakeLists.txt, tests/)
leanui llvm build --triple native_auto --opt O2

# 3. Real native compilation & execution with Clang
clang -x ir -O2 src/bounded-counter.ll -o bounded-counter && ./bounded-counter
# Output: [LeanUI LLVM IR] BoundedCounter: init_inv=1 post_step_inv=1

# 4. Link LLVM IR library with the generated C11 ABI bridge
make bridge && ./bounded-counter_bridge

# 5. Verify & optimize with LLVM opt
opt -passes="verify,mem2reg,instcombine,simplifycfg" -S src/bounded-counter.ll -o src/bounded-counter.opt.ll

# 6. Cross-compile to standalone WebAssembly (wasm32, zero libc!)
make wasm32
```

---

## 2. Configuration Options (`optionsSchema`)

| Option | Values | Default | Effect on Generated LLVM IR |
|---|---|---|---|
| `targetTriple` | `native_auto`, `x86_64-unknown-linux-gnu`, `aarch64-apple-darwin`, `x86_64-pc-windows-msvc`, `wasm32-unknown-unknown`, `riscv64-unknown-elf` | `native_auto` | Emits authentic `target datalayout` + `target triple` for each architecture (`native_auto` stays host-portable for `clang`). |
| `optLevel` | `O0`, `O1`, `O2`, `O3`, `Os`, `Oz` | `O2` | Configures function attribute group `#0` (`optnone noinline`, `mustprogress willreturn`, `minsize optsize`) & `Makefile` flags. |
| `callingConv` | `ccc`, `fastcc`, `coldcc`, `swiftcc`, `win64cc` | `ccc` | Applies LLVM calling convention to internal ViewModel compute and step functions. |
| `abiMode` | `c_abi_struct_ptr`, `ssa_value_return`, `wasm_export` | `c_abi_struct_ptr` | Switches between C-ABI `ptr %state`, pure by-value `insertvalue` struct return (`@<App>_init_val`), and libc-free WASM32 exports. |
| `vectorizeSimd` | `off`, `simd_4xi32`, `simd_4xf64` | `off` | Emits authentic LLVM SIMD vector kernels (`<4 x i32>` horizontal reduction or `<4 x double>` dot product via `fmul` + `extractelement`). |
| `debugInfo` | `none`, `dwarf_minimal` | `none` | Emits valid DWARF v4 metadata (`!llvm.dbg.cu`, `!DICompileUnit`, `!DIFile`, `!DISubprogram`, `!DILocation`). |
| `emitRuntimeMain` | `yes`, `library_only` | `yes` | Toggles standalone runnable `@main()` with `printf` telemetry vs. linkable library `.ll` for C/C++/Rust/WASM embedding. |

---

## 3. Graph-to-LLVM-IR Lowering Semantics

| LeanUI Node Kind | Lowered LLVM IR Construct | Safety & Correctness Guarantee |
|---|---|---|
| `StateNode` (`Nat`/`Int`/`Bool`/`String`) | `%struct.<App>State = type { i64, i8, ptr, ... }` | Exact C11 struct layout matching `include/<App>.h` (`int64_t`, `uint8_t`, `const char*`). |
| `ComputedNode` | `define dso_local <retTy> @<App>_compute_<name>(ptr %state)` | Pure SSA evaluation via `getelementptr inbounds` + `load`. |
| `ActionNode` | `define dso_local void @<App>_step_<name>(ptr %state)` | Snapshots pre-action state fields before stores, preserving exact simultaneous assignment semantics. |
| Division & Modulo (`/`, `%`) | `icmp eq i64 %den, 0` + `select` guarded `sdiv` / `srem` | Zero undefined behavior (`UB`) on division by zero! |
| `InvariantNode` | `define dso_local i1 @<App>_check_invariants(ptr %state)` | Evaluates every formal invariant and folds with `and i1`, returning `i1 true` iff all invariants hold. |
| Action Dispatcher | `define dso_local i1 @<App>_dispatch(ptr %state, i32 %action_id)` | Multi-block LLVM `switch` CFG calling each action step and verifying post-step invariants. |
| OS / Hardware / Framework UX / 246-Node Subsystems | Linked LLVM IR companions (`os_hardware_bridge.ll`, `framework_ux.ll`, `leanui_features.ll`) | 100% valid LLVM IR constants and query functions linkable via `llvm-link`. |

---

## 4. Authentic Generated LLVM IR Excerpt (`BoundedCounter`)

```llvm
source_filename = "bounded-counter.ll"

%struct.BoundedCounterState = type { i64, i64 }

define dso_local void @BoundedCounter_init(ptr %state) #0 {
entry:
  %init.gep.0 = getelementptr inbounds %struct.BoundedCounterState, ptr %state, i32 0, i32 0
  store i64 0, ptr %init.gep.0, align 8
  %init.gep.1 = getelementptr inbounds %struct.BoundedCounterState, ptr %state, i32 0, i32 1
  store i64 10, ptr %init.gep.1, align 8
  ret void
}

define dso_local i1 @BoundedCounter_check_invariants(ptr %state) #0 {
entry:
  %gep.count.1 = getelementptr inbounds %struct.BoundedCounterState, ptr %state, i32 0, i32 0
  %ld.count.2 = load i64, ptr %gep.count.1, align 8
  %gep.max_limit.3 = getelementptr inbounds %struct.BoundedCounterState, ptr %state, i32 0, i32 1
  %ld.max_limit.4 = load i64, ptr %gep.max_limit.3, align 8
  %cmp.5 = icmp sle i64 %ld.count.2, %ld.max_limit.4
  %inv.acc.6 = and i1 true, %cmp.5
  ret i1 %inv.acc.6
}

define dso_local i1 @BoundedCounter_dispatch(ptr %state, i32 %action_id) #0 {
entry:
  switch i32 %action_id, label %act.default [
    i32 0, label %act.increment
    i32 1, label %act.reset
  ]
act.increment:
  call void @BoundedCounter_step_increment(ptr %state)
  br label %verify.post
act.reset:
  call void @BoundedCounter_step_reset(ptr %state)
  br label %verify.post
act.default:
  br label %verify.post
verify.post:
  %inv.ok = call i1 @BoundedCounter_check_invariants(ptr %state)
  ret i1 %inv.ok
}
```

---

## 5. Multi-File Project & Solution Layout

```text
<app>-llvm-ir/
├── src/<app>.ll                # Standalone executable raw LLVM IR (@main + printf)
├── src/<app>_lib.ll            # Linkable library LLVM IR (no @main)
├── src/<app>_invariants.ll     # llvm.assume formal invariant linkage companion
├── include/<App>.h             # Exact C11 ABI struct & extern "C" header
├── src/<app>_ui_bridge.c       # Runnable C11 host bridge calling the LLVM IR functions
├── tests/<app>_test.ll         # Standalone LLVM IR unit test driver
├── specs/<App>.lean            # Machine-checked Lean 4 formal specification
├── Makefile                    # native, bridge, verify, opt-ir, asm, wasm32, test
├── CMakeLists.txt              # CMake + Clang IR object compilation
└── README.md
```

---

## 6. Related Documentation

- [Guide · Working with Raw LLVM IR, SSA Verifier, Pass Pipeline & CFG Workbench](../guide-llvm-ir-workbench.md)
- [LLVM IR Testing Guide (`llvm-lit` · `FileCheck` · Clang FFI · `lli`)](../testing/testing-llvm-ir.md)
- [Export & 45-Target Overview Hub](./00-export-overview.md)
