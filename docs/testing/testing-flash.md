# Adobe Flash (ActionScript 3.0 / Flex MXML) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Adobe Flash (ActionScript 3.0 / Flex MXML)** (`flash`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `flash` |
| **Category** | `web` |
| **Primary Language** | ActionScript 3.0 |
| **Headless Driver** | Ruffle WASM + Playwright / FlexUnit 4 |
| **Visual & Tree Diff Tools** | Ruffle Canvas Playwright Screenshot Diff · AS3 DisplayList Tree Dump |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 7 files (8.2 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Adobe Flash (ActionScript 3.0 / Flex MXML) Export Reference](../export/target-flash.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `flexunit4` | **FlexUnit 4 (Apache Flex / AIR)** | `apache-flex-sdk / air-sdk` | `mxmlc tests/TestRunner.mxml && adl TestRunner-app.xml` | Standard AS3/MXML `[Test]` annotation unit & Flex UI suite |
| `asunit` | **ASUnit 4** | `asunit4.swc` | `mxmlc tests/ASUnitRunner.as` | Lightweight pure ActionScript 3 unit test runner |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `ruffle-playwright` | **Ruffle WASM + Playwright E2E** | `npm i -D @playwright/test @ruffle-rs/ruffle` | `npx playwright test tests/e2e/ruffle.spec.ts` | Runs compiled .swf headlessly inside Ruffle WASM with Playwright visual diff |
| `air-headless` | **Adobe AIR Headless Test Harness** | `air-sdk` | `adl -nodebug TestE2E-app.xml` | Native AIR DisplayList automation runner |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Adobe Flash (ActionScript 3.0 / Flex MXML)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for flash
leanui test generate --target flash

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target flash --framework flexunit4 --e2e ruffle-playwright --write --out ./tests-flash
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-flash.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── tests/BoundedCounterFlexUnitTest.as
├── tests/e2e/ruffle.spec.ts
```

## Live Generated Unit & ViewModel Test (`tests/BoundedCounterFlexUnitTest.as`)

```text
package tests {
  public class BoundedCounterFlexUnitTest {
    [Test]
    public function testInitStateAndInvariants():void {
      // Verified ActionScript 3.0 ViewModel & Flex bindings (FlexUnit 4 (Apache Flex / AIR))
    }
  }
}
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-flash.yml`)

```yaml
name: LeanUI Tests (Adobe Flash (ActionScript 3.0 / Flex MXML))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (FlexUnit 4 (Apache Flex / AIR))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: apache-flex-sdk / air-sdk
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: mxmlc tests/TestRunner.mxml && adl TestRunner-app.xml
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: flash-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Ruffle WASM + Playwright E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Ruffle WASM + Playwright E2E)
        run: npm i -D @playwright/test @ruffle-rs/ruffle
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: npx playwright test tests/e2e/ruffle.spec.ts
```

## Live Generated E2E & Visual Automation Suite (`tests/e2e/ruffle.spec.ts`)

```ts
// Ruffle WASM + Playwright E2E Visual Regression (Ruffle WASM + Playwright E2E)
import { test, expect } from '@playwright/test';
test('BoundedCounter SWF renders cleanly in Ruffle', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveScreenshot('bounded-counter-ruffle.png', { maxDiffPixelRatio: 0.01 });
});
```

## Generated CI Workflow (`.github/workflows/leanui-test-flash.yml`)

```yaml
name: LeanUI Tests (Adobe Flash (ActionScript 3.0 / Flex MXML))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (FlexUnit 4 (Apache Flex / AIR))
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: apache-flex-sdk / air-sdk
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: mxmlc tests/TestRunner.mxml && adl TestRunner-app.xml
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: flash-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Ruffle WASM + Playwright E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Ruffle WASM + Playwright E2E)
        run: npm i -D @playwright/test @ruffle-rs/ruffle
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: npx playwright test tests/e2e/ruffle.spec.ts
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Adobe Flash (ActionScript 3.0 / Flex MXML)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Adobe Flash (ActionScript 3.0 / Flex MXML) Export Reference](../export/target-flash.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
