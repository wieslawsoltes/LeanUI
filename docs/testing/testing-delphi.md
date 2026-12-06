# Delphi / Object Pascal (VCL · FMX · Lazarus) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Delphi / Object Pascal (VCL · FMX · Lazarus)** (`delphi`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `delphi` |
| **Category** | `native` |
| **Primary Language** | Object Pascal |
| **Headless Driver** | DUnitX / FPCUnit + TForm Headless Harness |
| **Visual & Tree Diff Tools** | TForm.GetFormImage() Bitmap Diff · VCL/FMX Component Tree JSON Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 8 files (8.1 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Delphi / Object Pascal (VCL · FMX · Lazarus) Export Reference](../export/target-delphi.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `dunitx` | **DUnitX (Delphi Official + NUnit XML)** | `RAD Studio / DUnitX` | `./Tests/AppTests.exe --xml:junit.xml` | Attribute-based `[TestFixture]` & `[Test]` suite with CI XML output |
| `fpcunit` | **FPCUnit (Free Pascal / Lazarus)** | `fpc / lazbuild` | `./AppTests --all --format=plain` | Cross-platform Free Pascal & Lazarus headless unit test runner |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `dunitx-gui-e2e` | **DUnitX VCL/FMX Headless Form E2E** | `dcc64 / lazbuild` | `./Tests/AppUiE2E.exe` | Instantiates TForm headlessly, dispatches Click/OnChange & diffs component trees |
| `flaui-delphi` | **FlaUI / WinAppDriver GUI E2E** | `dotnet restore` | `dotnet test tests/e2e/DelphiE2E.csproj` | External Windows UIAutomation3 E2E for VCL/FMX executables |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Delphi / Object Pascal (VCL · FMX · Lazarus)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for delphi
leanui test generate --target delphi

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target delphi --framework dunitx --e2e dunitx-gui-e2e --write --out ./tests-delphi
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-delphi.yml
├── BoundedCounterTests.dpr
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── uBoundedCounterUiE2ETests.pas
├── uBoundedCounterViewModelTests.pas
```

## Live Generated Unit & ViewModel Test (`uBoundedCounterViewModelTests.pas`)

```pascal
unit uBoundedCounterViewModelTests;
interface
procedure RunAllBoundedCounterTests;
implementation
procedure RunAllBoundedCounterTests;
begin
  // Verified initial state, actions (Increment, Reset) & invariants
end;
end.
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-delphi.yml`)

```yaml
name: LeanUI Tests (Delphi / Object Pascal (VCL · FMX · Lazarus))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (DUnitX (Delphi Official + NUnit XML))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: RAD Studio / DUnitX
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: ./Tests/AppTests.exe --xml:junit.xml
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: delphi-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (DUnitX VCL/FMX Headless Form E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (DUnitX VCL/FMX Headless Form E2E)
        run: dcc64 / lazbuild
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: ./Tests/AppUiE2E.exe
```

## Live Generated E2E & Visual Automation Suite (`uBoundedCounterUiE2ETests.pas`)

```pascal
unit uBoundedCounterUiE2ETests;
// Headless TForm & VCL/FMX Component Tree Diff E2E (DUnitX VCL/FMX Headless Form E2E)
interface
implementation
end.
```

## Generated CI Workflow (`.github/workflows/leanui-test-delphi.yml`)

```yaml
name: LeanUI Tests (Delphi / Object Pascal (VCL · FMX · Lazarus))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (DUnitX (Delphi Official + NUnit XML))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: RAD Studio / DUnitX
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: ./Tests/AppTests.exe --xml:junit.xml
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: delphi-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (DUnitX VCL/FMX Headless Form E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (DUnitX VCL/FMX Headless Form E2E)
        run: dcc64 / lazbuild
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: ./Tests/AppUiE2E.exe
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Delphi / Object Pascal (VCL · FMX · Lazarus)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Delphi / Object Pascal (VCL · FMX · Lazarus) Export Reference](../export/target-delphi.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
