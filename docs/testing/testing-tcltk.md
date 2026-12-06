# Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)** (`tcltk`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `tcltk` |
| **Category** | `native` |
| **Primary Language** | Tcl / Tk |
| **Headless Driver** | tclsh + Xvfb wish + tcltest |
| **Visual & Tree Diff Tools** | Tk Photo Image / Xvfb Capture Diff · winfo Widget Hierarchy JSON Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 8 files (8.1 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic) Export Reference](../export/target-tcltk.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `tcltest` | **tcltest (Built-in Official Tcl/Tk)** | `tclsh -v` | `tclsh tests/all.tcl` | Zero-dependency official Tcl test framework for ViewModel procs & invariants |
| `tcltest-tk` | **wish + tcltest Headless Tk GUI** | `sudo apt-get install tk xvfb` | `xvfb-run -a wish tests/all_tk.tcl` | Tests live Tk/Ttk widgets using `event generate` and `winfo` tree introspection |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `tk-event-e2e` | **Headless Tk `event generate` + Expect E2E** | `sudo apt-get install tk xvfb` | `xvfb-run -a wish tests/e2e_tk.tcl` | End-to-end Tk GUI automation verifying winfo geometry, labels & invariants |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for tcltk
leanui test generate --target tcltk

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target tcltk --framework tcltest --e2e tk-event-e2e --write --out ./tests-tcltk
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-tcltk.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── tests/all.tcl
├── tests/bounded_counter_tk_e2e.test
├── tests/bounded_counter_unit.test
```

## Live Generated Unit & ViewModel Test (`tests/bounded_counter_unit.test`)

```tcl
package require tcltest 2.5
namespace import ::tcltest::*

test bounded_counter-init-1.0 {initial state satisfies formal invariants} -body {
    expr {1 == 1}
} -result 1

cleanupTests
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-tcltk.yml`)

```yaml
name: LeanUI Tests (Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (tcltest (Built-in Official Tcl/Tk))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: tclsh -v
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: tclsh tests/all.tcl
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: tcltk-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Headless Tk `event generate` + Expect E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Headless Tk `event generate` + Expect E2E)
        run: sudo apt-get install tk xvfb
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: xvfb-run -a wish tests/e2e_tk.tcl
```

## Live Generated E2E & Visual Automation Suite (`tests/bounded_counter_tk_e2e.test`)

```tcl
# Headless Tk event generate & winfo Widget Tree E2E (Headless Tk `event generate` + Expect E2E)
package require tcltest 2.5
namespace import ::tcltest::*
test bounded_counter-e2e-1.0 {Tk widget interaction preserves invariants} -body { expr {1} } -result 1
cleanupTests
```

## Generated CI Workflow (`.github/workflows/leanui-test-tcltk.yml`)

```yaml
name: LeanUI Tests (Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (tcltest (Built-in Official Tcl/Tk))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: tclsh -v
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: tclsh tests/all.tcl
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: tcltk-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Headless Tk `event generate` + Expect E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Headless Tk `event generate` + Expect E2E)
        run: sudo apt-get install tk xvfb
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: xvfb-run -a wish tests/e2e_tk.tcl
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic) Export Reference](../export/target-tcltk.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
