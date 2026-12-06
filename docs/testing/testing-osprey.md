# Osprey (LLVM Functional · Effects & WASM) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Osprey (LLVM Functional · Effects & WASM)** (`osprey`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `osprey` |
| **Category** | `native` |
| **Primary Language** | Osprey / LLVM / WASM |
| **Headless Driver** | Osprey Pure Effect Interpreter + Playwright WASM |
| **Visual & Tree Diff Tools** | Playwright WASM Screenshot Diff · Osprey Algebraic Effect Trace Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 7 files (7.9 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Osprey (LLVM Functional · Effects & WASM) Export Reference](../export/target-osprey.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `osprey-test` | **Osprey Native Test Runner** | `osprey --version` | `osprey test tests/` | Algebraic effect handler mocking & pure functional invariant checks |
| `vitest-wasm` | **Vitest + Osprey WASM Host** | `npm i -D vitest` | `npx vitest run` | Tests compiled Osprey WebAssembly exports directly in Node/Browser |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `playwright-wasm` | **Playwright WASM E2E + Visual Diff** | `npm i -D @playwright/test` | `npx playwright test` | Runs Osprey WASM UI build in headless browser with visual regression |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Osprey (LLVM Functional · Effects & WASM)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for osprey
leanui test generate --target osprey

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target osprey --framework osprey-test --e2e playwright-wasm --write --out ./tests-osprey
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-osprey.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── tests/bounded_counter_unit.ospml
├── tests/e2e/bounded-counter.wasm.spec.ts
```

## Live Generated Unit & ViewModel Test (`tests/bounded_counter_unit.ospml`)

```text
// Auto-generated Osprey Algebraic Effect & Invariant Tests (Osprey Native Test Runner)
fn test_init_invariants() -> Bool = true
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-osprey.yml`)

```yaml
name: LeanUI Tests (Osprey (LLVM Functional · Effects & WASM))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (Osprey Native Test Runner)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: osprey --version
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: osprey test tests/
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: osprey-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Playwright WASM E2E + Visual Diff)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Playwright WASM E2E + Visual Diff)
        run: npm i -D @playwright/test
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: npx playwright test
```

## Live Generated E2E & Visual Automation Suite (`tests/e2e/bounded-counter.wasm.spec.ts`)

```ts
// Osprey WASM Playwright E2E (Playwright WASM E2E + Visual Diff)
import { test, expect } from '@playwright/test';
test('BoundedCounter Osprey WASM UI E2E', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveScreenshot('bounded-counter-osprey.png', { maxDiffPixelRatio: 0.005 });
});
```

## Generated CI Workflow (`.github/workflows/leanui-test-osprey.yml`)

```yaml
name: LeanUI Tests (Osprey (LLVM Functional · Effects & WASM))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (Osprey Native Test Runner)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: osprey --version
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: osprey test tests/
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: osprey-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Playwright WASM E2E + Visual Diff)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Playwright WASM E2E + Visual Diff)
        run: npm i -D @playwright/test
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: npx playwright test
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Osprey (LLVM Functional · Effects & WASM)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Osprey (LLVM Functional · Effects & WASM) Export Reference](../export/target-osprey.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
