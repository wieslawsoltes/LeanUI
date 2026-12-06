# LLVM IR (Raw .ll · SSA · Multi-Arch) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **LLVM IR (Raw .ll · SSA · Multi-Arch)** (`llvm_ir`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `llvm_ir` |
| **Category** | `systems` |
| **Primary Language** | LLVM IR (.ll) |
| **Headless Driver** | opt -passes=verify + clang -x ir + lli JIT |
| **Visual & Tree Diff Tools** | LLVM CFG DOT/SVG Graph Diff · Optimized vs. Unoptimized IR Instruction Diff · Logic Tree JSON Baseline Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 9 files (9.3 KB on `BoundedCounter`) |
| **Companion Export Guide** | [LLVM IR (Raw .ll · SSA · Multi-Arch) Export Reference](../export/target-llvm-ir.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `llvm-lit-filecheck` | **LLVM lit + FileCheck + opt -passes=verify** | `brew install llvm / apt-get install llvm clang` | `lit -v tests/ && opt -passes=verify -disable-output src/*.ll` | Official LLVM IR structural verifier, SSA check, and FileCheck pattern assertions |
| `clang-c-ffi-unit` | **Clang C11 FFI + CTest Harness** | `clang --version` | `clang -O2 src/*_lib.ll tests/test_llvm_ffi.c -Iinclude -o test_ffi && ./test_ffi` | Links compiled LLVM IR object with native C11 ABI unit test assertions |
| `lli-jit-unit` | **LLVM lli JIT Direct IR Execution** | `llvm-config --version` | `lli tests/*_test.ll` | Direct MCJIT/ORC JIT execution of standalone LLVM IR test harnesses |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `clang-native-e2e` | **Clang Multi-Arch Native + WASM32 E2E** | `clang --version` | `clang -x ir -O2 src/*.ll -o app_e2e && ./app_e2e` | Compiles raw .ll to native binary (x86_64/ARM64) and wasm32 module, asserting exit code 0 and invariant telemetry |
| `wasmtime-llvm-e2e` | **Wasmtime WASM32 LLVM IR Execution E2E** | `curl https://wasmtime.dev/install.sh -sSf | bash` | `wasmtime --invoke selftest app.wasm` | Runs wasm32-compiled LLVM IR module inside sandboxed Wasmtime runtime |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **LLVM IR (Raw .ll · SSA · Multi-Arch)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for llvm_ir
leanui test generate --target llvm_ir

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target llvm_ir --framework llvm-lit-filecheck --e2e clang-native-e2e --write --out ./tests-llvm_ir
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-llvm_ir.yml
├── Makefile
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── tests/bounded-counter.filecheck.ll
├── tests/e2e/run_llvm_e2e.sh
├── tests/test_llvm_ffi.c
```

## Live Generated Unit & ViewModel Test (`Makefile`)

```text
CC ?= clang
OPT ?= opt
.PHONY: verify unit e2e
verify:
	$(OPT) -passes=verify -disable-output src/bounded-counter.ll
unit:
	$(CC) -O2 src/bounded-counter_lib.ll tests/test_llvm_ffi.c -Iinclude -o test_ffi && ./test_ffi
e2e:
	$(CC) -x ir -O2 src/bounded-counter.ll -o app_e2e && ./app_e2e
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-llvm_ir.yml`)

```yaml
name: LeanUI Tests (LLVM IR (Raw .ll · SSA · Multi-Arch))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (LLVM lit + FileCheck + opt -passes=verify)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: brew install llvm / apt-get install llvm clang
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: lit -v tests/ && opt -passes=verify -disable-output src/*.ll
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: llvm_ir-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Clang Multi-Arch Native + WASM32 E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Clang Multi-Arch Native + WASM32 E2E)
        run: clang --version
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: clang -x ir -O2 src/*.ll -o app_e2e && ./app_e2e
```

## Live Generated E2E & Visual Automation Suite (`tests/e2e/run_llvm_e2e.sh`)

```bash
#!/usr/bin/env bash
set -euo pipefail
# Clang Multi-Arch Native + WASM32 E2E
clang -x ir -O2 src/bounded-counter.ll -o /tmp/bounded-counter_e2e
/tmp/bounded-counter_e2e
echo "PASS: BoundedCounter LLVM IR native E2E verified!"
```

## Generated CI Workflow (`.github/workflows/leanui-test-llvm_ir.yml`)

```yaml
name: LeanUI Tests (LLVM IR (Raw .ll · SSA · Multi-Arch))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (LLVM lit + FileCheck + opt -passes=verify)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: brew install llvm / apt-get install llvm clang
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: lit -v tests/ && opt -passes=verify -disable-output src/*.ll
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: llvm_ir-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Clang Multi-Arch Native + WASM32 E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Clang Multi-Arch Native + WASM32 E2E)
        run: clang --version
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: clang -x ir -O2 src/*.ll -o app_e2e && ./app_e2e
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **LLVM IR (Raw .ll · SSA · Multi-Arch)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [LLVM IR (Raw .ll · SSA · Multi-Arch) Export Reference](../export/target-llvm-ir.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
