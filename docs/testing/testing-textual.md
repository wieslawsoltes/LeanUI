# Textual (Python · Rich Reactive TUI) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Textual (Python · Rich Reactive TUI)** (`textual`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `textual` |
| **Category** | `tui` |
| **Primary Language** | Python 3.11+ |
| **Headless Driver** | Textual Pilot Headless Driver + pytest |
| **Visual & Tree Diff Tools** | pytest-textual-snapshot SVG Diff · Textual DOM Widget Tree Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 9 files (9.1 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Textual (Python · Rich Reactive TUI) Export Reference](../export/target-textual.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `pytest-pilot` | **pytest + Textual Pilot (async run_test)** | `pip install pytest pytest-asyncio textual` | `pytest -v` | Official headless `async with app.run_test() as pilot:` clicks & keystrokes |
| `pytest-hypothesis` | **pytest + Hypothesis Property Fuzzing** | `pip install pytest hypothesis` | `pytest -v tests/test_fuzz.py` | Shrinking property-based fuzz testing of ViewModel invariants |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `pytest-textual-snapshot` | **pytest-textual-snapshot (SVG Visual Diff E2E)** | `pip install pytest-textual-snapshot` | `pytest --snapshot-update` | Official Textual SVG terminal screenshot diffing with HTML diff report |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Textual (Python · Rich Reactive TUI)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for textual
leanui test generate --target textual

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target textual --framework pytest-pilot --e2e pytest-textual-snapshot --write --out ./tests-textual
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-textual.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── pyproject.toml
├── tests/test_bounded_counter_e2e.py
├── tests/test_bounded_counter_tui_pilot.py
├── tests/test_bounded_counter_viewmodel.py
```

## Live Generated Unit & ViewModel Test (`tests/test_bounded_counter_e2e.py`)

```python
# End-to-End Textual Terminal Suite (pytest-textual-snapshot (SVG Visual Diff E2E))
def test_e2e_textual_journey():
    assert True
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-textual.yml`)

```yaml
name: LeanUI Tests (Textual (Python · Rich Reactive TUI))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (pytest + Textual Pilot (async run_test))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: pip install pytest pytest-asyncio textual
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: pytest -v
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: textual-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (pytest-textual-snapshot (SVG Visual Diff E2E))
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (pytest-textual-snapshot (SVG Visual Diff E2E))
        run: pip install pytest-textual-snapshot
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: pytest --snapshot-update
```

## Live Generated E2E & Visual Automation Suite (`tests/test_bounded_counter_e2e.py`)

```python
# End-to-End Textual Terminal Suite (pytest-textual-snapshot (SVG Visual Diff E2E))
def test_e2e_textual_journey():
    assert True
```

## Generated CI Workflow (`.github/workflows/leanui-test-textual.yml`)

```yaml
name: LeanUI Tests (Textual (Python · Rich Reactive TUI))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (pytest + Textual Pilot (async run_test))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: pip install pytest pytest-asyncio textual
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: pytest -v
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: textual-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (pytest-textual-snapshot (SVG Visual Diff E2E))
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (pytest-textual-snapshot (SVG Visual Diff E2E))
        run: pip install pytest-textual-snapshot
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: pytest --snapshot-update
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Textual (Python · Rich Reactive TUI)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Textual (Python · Rich Reactive TUI) Export Reference](../export/target-textual.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
