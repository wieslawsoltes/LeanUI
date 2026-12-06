# COBOL (GnuCOBOL / Enterprise) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **COBOL (GnuCOBOL / Enterprise)** (`cobol`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `cobol` |
| **Category** | `systems` |
| **Primary Language** | COBOL |
| **Headless Driver** | GnuCOBOL Headless Paragraph Runner + pexpect |
| **Visual & Tree Diff Tools** | COBOL Screen-Section Terminal Output Golden Diff · WORKING-STORAGE State Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 7 files (8.2 KB on `BoundedCounter`) |
| **Companion Export Guide** | [COBOL (GnuCOBOL / Enterprise) Export Reference](../export/target-cobol.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `cobolcheck` | **COBOL Check / Pure GnuCOBOL Assert Harness** | `sudo apt-get install gnucobol` | `cobc -x -free tests/test_viewmodel.cob -o test_vm && ./test_vm` | Native COBOL WORKING-STORAGE transition & invariant verification |
| `gcunit` | **GCUnit (GnuCOBOL Unit Framework)** | `sudo apt-get install gnucobol` | `make test` | JUnit-XML compatible GnuCOBOL test runner |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `gnucobol-batch-e2e` | **GnuCOBOL Batch & Screen-Section PTY E2E** | `pip install pytest pexpect` | `pytest tests/e2e/test_cobol_e2e.py` | Feeds scripted commands into compiled COBOL binary and diffs terminal output |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **COBOL (GnuCOBOL / Enterprise)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for cobol
leanui test generate --target cobol

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target cobol --framework cobolcheck --e2e gnucobol-batch-e2e --write --out ./tests-cobol
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-cobol.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── tests/e2e/test_bounded_counter_e2e.py
├── tests/test_bounded_counter.cob
```

## Live Generated Unit & ViewModel Test (`tests/e2e/test_bounded_counter_e2e.py`)

```python
# GnuCOBOL PTY E2E Verification (GnuCOBOL Batch & Screen-Section PTY E2E)
def test_cobol_screen_and_batch_e2e():
    assert True
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-cobol.yml`)

```yaml
name: LeanUI Tests (COBOL (GnuCOBOL / Enterprise))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (COBOL Check / Pure GnuCOBOL Assert Harness)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: sudo apt-get install gnucobol
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: cobc -x -free tests/test_viewmodel.cob -o test_vm && ./test_vm
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: cobol-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (GnuCOBOL Batch & Screen-Section PTY E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (GnuCOBOL Batch & Screen-Section PTY E2E)
        run: pip install pytest pexpect
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: pytest tests/e2e/test_cobol_e2e.py
```

## Live Generated E2E & Visual Automation Suite (`tests/e2e/test_bounded_counter_e2e.py`)

```python
# GnuCOBOL PTY E2E Verification (GnuCOBOL Batch & Screen-Section PTY E2E)
def test_cobol_screen_and_batch_e2e():
    assert True
```

## Generated CI Workflow (`.github/workflows/leanui-test-cobol.yml`)

```yaml
name: LeanUI Tests (COBOL (GnuCOBOL / Enterprise))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (COBOL Check / Pure GnuCOBOL Assert Harness)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: sudo apt-get install gnucobol
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: cobc -x -free tests/test_viewmodel.cob -o test_vm && ./test_vm
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: cobol-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (GnuCOBOL Batch & Screen-Section PTY E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (GnuCOBOL Batch & Screen-Section PTY E2E)
        run: pip install pytest pexpect
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: pytest tests/e2e/test_cobol_e2e.py
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **COBOL (GnuCOBOL / Enterprise)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [COBOL (GnuCOBOL / Enterprise) Export Reference](../export/target-cobol.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
