# All-Browser E2E Runners Guide (Playwright · Cypress · WebdriverIO · Puppeteer · TestCafe · Nightwatch)

> Part of [Universal Generic E2E Testing (8 Drivers from 1 Node Graph)](./01-universal-e2e-one-graph-all-drivers.md)

Beyond Appium 2 and Selenium WebDriver 4, LeanUI compiles your single Node Graph into **all 6 modern JavaScript/TypeScript browser E2E frameworks** — letting teams pick their preferred runner without rewriting a single locator, assertion, or visual diff baseline.

---

## 1. Browser Runner Comparison Matrix

| Driver | Strengths & Sweet Spot | Visual / Trace Capability | CLI Command |
|---|---|---|---|
| **Playwright** (`playwright`) | Fastest multi-browser parallelism (Chromium, Firefox, WebKit), mobile device emulation, Trace Viewer | Native `toHaveScreenshot()` + HTML Trace Viewer | `leanui test e2e --driver playwright` |
| **Cypress** (`cypress`) | Interactive time-travel debugging, automatic DOM retry-ability, network stubbing | Built-in video capture + DOM time-travel snapshots | `leanui test e2e --driver cypress` |
| **WebdriverIO** (`webdriverio`) | Unified W3C WebDriver BiDi + DevTools + Appium bridge | Visual regression service + Allure/JUnit | `leanui test e2e --driver webdriverio` |
| **Puppeteer** (`puppeteer`) | Direct Chrome DevTools Protocol (CDP) & Firefox BiDi, performance tracing, PDF/raster screenshots | Pixel-accurate CDP screenshots + coverage | `leanui test e2e --driver puppeteer` |
| **TestCafe** (`testcafe`) | Zero WebDriver binaries required — proxy-based execution on any local or mobile browser | Built-in screenshot-on-fail + video recording | `leanui test e2e --driver testcafe` |
| **Nightwatch.js** (`nightwatch`) | Full-stack W3C WebDriver + Selenium Grid + accessibility auditing (`axe`) | Built-in VRT & Selenium Grid integration | `leanui test e2e --driver nightwatch` |

---

## 2. Consistent `data-testid` & Semantic Contract Across All 6 Runners

Every generated browser suite queries the exact same deterministic test IDs synthesized from your LeanUI View nodes (`[data-testid="<NodeName>"]`) and verifies:
1. **Zero uncaught console / page errors** during scenario execution.
2. **All interactive actions** (`click`, `type`, `toggle`) match the Lean 4 state-machine trace proved in `specs/<App>TestProofs.lean`.
3. **Desktop (`1440×900`) & Mobile (`390×844`) responsive layout integrity** with zero horizontal overflow (`scrollWidth <= innerWidth`).
4. **UI Tree & Logic Tree baseline conformance** (`baselines/ui-tree.json`, `baselines/logic-tree.json`).

---

## 3. Generate All 6 Browser Runners Simultaneously

```bash
leanui test e2e --driver playwright,cypress,webdriverio,puppeteer,testcafe,nightwatch
```

Or click **`⬇ ALL 8 Drivers Bundle (.zip)`** inside **Automated Testing Studio → `🌐 Universal E2E (8 Drivers)`** to export Playwright, Cypress, WebdriverIO, Puppeteer, TestCafe, Nightwatch, Selenium 4, and Appium 2 in a single archive!

See also: [All 94 Sample Project Testing Examples Catalog](./02-all-sample-projects-testing-catalog.md) · [Lean 4 Proof Series](../testing-proofs/01-why-formal-proofs-plus-e2e-testing.md).
