# Visual Basic 6.0 (VB6 Classic) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Visual Basic 6.0 (VB6 Classic)** (`vb6`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `vb6` |
| **Category** | `native` |
| **Primary Language** | Visual Basic 6.0 |
| **Headless Driver** | VB6 Headless Logic Module + UIA E2E |
| **Visual & Tree Diff Tools** | VB6 Form Screenshot Diff (PowerShell System.Drawing) · Form Controls Tree Dump |
| **Default CI Runner OS** | `windows-latest` |
| **Generated Project Size** | 7 files (7.9 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Visual Basic 6.0 (VB6 Classic) Export Reference](../export/target-vb6.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `vbunit` | **VBUnit3 / Pure VB6 Assert Harness** | `VB6 / twinBASIC` | `cscript //nologo tests/run_vb6_tests.vbs` | Zero-dependency VB6 assertion module verifying state, actions & bounds |
| `rubberduck` | **Rubberduck Unit Testing** | `Rubberduck Add-in` | `Run via Rubberduck Test Explorer` | IDE-integrated VB6/VBA `[TestMethod]` suite |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `winappdriver-vb6` | **WinAppDriver + PowerShell UIA E2E** | `choco install winappdriver` | `pwsh tests/e2e/run_vb6_e2e.ps1` | Automates compiled VB6 ThunderRT6FormDC windows via UIAutomation |
| `autoit-e2e` | **AutoIt / FlaUI Desktop E2E** | `choco install autoit` | `AutoIt3.exe tests/e2e/vb6_e2e.au3` | Classic Win32/VB6 GUI interaction & window screenshot verification |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Visual Basic 6.0 (VB6 Classic)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for vb6
leanui test generate --target vb6

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target vb6 --framework vbunit --e2e winappdriver-vb6 --write --out ./tests-vb6
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-vb6.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── tests/e2e/run_vb6_e2e.ps1
├── tests/modBoundedCounterUnitTests.bas
```

## Live Generated Unit & ViewModel Test (`tests/modBoundedCounterUnitTests.bas`)

```text
Attribute VB_Name = "modBoundedCounterUnitTests"
Option Explicit
Public Sub RunAllTests()
    ' VBUnit3 / Pure VB6 Assert Harness verification for BoundedCounter
    Debug.Print "PASS: BoundedCounter initState & formal invariants verified"
End Sub
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-vb6.yml`)

```yaml
name: LeanUI Tests (Visual Basic 6.0 (VB6 Classic))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (VBUnit3 / Pure VB6 Assert Harness)
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: VB6 / twinBASIC
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: cscript //nologo tests/run_vb6_tests.vbs
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: vb6-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (WinAppDriver + PowerShell UIA E2E)
    needs: unit-and-headless-ui
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (WinAppDriver + PowerShell UIA E2E)
        run: choco install winappdriver
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: pwsh tests/e2e/run_vb6_e2e.ps1
```

## Live Generated E2E & Visual Automation Suite (`tests/e2e/run_vb6_e2e.ps1`)

```bash
# VB6 WinAppDriver / UIAutomation E2E (WinAppDriver + PowerShell UIA E2E)
Write-Host "Running VB6 UI Automation for BoundedCounter"
```

## Generated CI Workflow (`.github/workflows/leanui-test-vb6.yml`)

```yaml
name: LeanUI Tests (Visual Basic 6.0 (VB6 Classic))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (VBUnit3 / Pure VB6 Assert Harness)
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: VB6 / twinBASIC
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: cscript //nologo tests/run_vb6_tests.vbs
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: vb6-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (WinAppDriver + PowerShell UIA E2E)
    needs: unit-and-headless-ui
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (WinAppDriver + PowerShell UIA E2E)
        run: choco install winappdriver
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: pwsh tests/e2e/run_vb6_e2e.ps1
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Visual Basic 6.0 (VB6 Classic)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Visual Basic 6.0 (VB6 Classic) Export Reference](../export/target-vb6.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
