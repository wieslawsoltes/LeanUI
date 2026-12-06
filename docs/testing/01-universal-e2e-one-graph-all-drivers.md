# Universal Generic E2E Testing: 8 Drivers from ONE Node Graph

LeanUI compiles **one single declarative Node Graph** (`SpecGraph`) and its Automated Test Suite into **8 industry-standard E2E automation drivers** across Mobile, Desktop, and every major Web Browser — complete with embedded **Lean 4 formal proof certificates (`specs/<App>TestProofs.lean`)**, deterministic **UI/Logic Tree baselines**, and **two-stage CI workflows**.

---

## 1. All 8 Universal E2E Drivers Matrix

| Driver ID | Framework & Protocol | Platforms Covered | Language Bindings | CLI Command | Deep-Dive Guide |
|---|---|---|---|---|---|
| `appium` | **Appium 2** (W3C WebDriver Mobile/Desktop) | iOS (XCUITest), Android (UiAutomator2), Windows (WinAppDriver), macOS (Mac2) | TypeScript (`webdriverio`), Python (`Appium-Python-Client`) | `leanui test e2e --driver appium --lang ts` | [Appium 2 Guide](./e2e-appium.md) |
| `selenium` | **Selenium WebDriver 4** + W3C BiDi & Docker Grid 4 | Chrome, Firefox, Edge, Safari, Remote Selenium Grid | TypeScript, Python (`pytest`), Java (`JUnit 5`), C# (`NUnit`) | `leanui test e2e --driver selenium --lang ts` | [Selenium 4 Guide](./e2e-selenium.md) |
| `playwright` | **Playwright** (Multi-Browser + Visual Diff + Trace Viewer) | Chromium, Firefox, WebKit, Mobile Chrome/Safari | TypeScript | `leanui test e2e --driver playwright` | [Browser Runners Guide](./e2e-browser-runners.md) |
| `cypress` | **Cypress 14** (Time-Travel E2E & Component) | Chrome, Edge, Firefox, Electron | TypeScript | `leanui test e2e --driver cypress` | [Browser Runners Guide](./e2e-browser-runners.md) |
| `webdriverio` | **WebdriverIO 9** (W3C BiDi + DevTools) | Chrome, Firefox, Edge, Safari, Appium | TypeScript | `leanui test e2e --driver webdriverio` | [Browser Runners Guide](./e2e-browser-runners.md) |
| `puppeteer` | **Puppeteer** (CDP & WebDriver BiDi) | Chrome, Chromium, Firefox BiDi | TypeScript | `leanui test e2e --driver puppeteer` | [Browser Runners Guide](./e2e-browser-runners.md) |
| `testcafe` | **TestCafe** (Zero-WebDriver Proxy Injection) | Chrome, Firefox, Safari, Edge, Mobile Browsers | TypeScript | `leanui test e2e --driver testcafe` | [Browser Runners Guide](./e2e-browser-runners.md) |
| `nightwatch` | **Nightwatch.js 3** (W3C WebDriver + Selenium) | Chrome, Firefox, Edge, Safari, Mobile Web | TypeScript | `leanui test e2e --driver nightwatch` | [Browser Runners Guide](./e2e-browser-runners.md) |

---

## 2. Exporting All 8 Drivers in One Click

### From Automated Testing Studio
1. Open **🧪 Automated Testing Studio** → select the **`🌐 Universal E2E (8 Drivers)`** tab.
2. Pick any driver (`Appium 2`, `Selenium WebDriver 4`, `Playwright`, `Cypress`, `WebdriverIO`, `Puppeteer`, `TestCafe`, `Nightwatch`) and language binding (`TypeScript`, `Python`, `Java`, `C#`).
3. Toggle **Lean 4 Proofs**, **Tree/Visual Baselines**, and **CI Workflow**.
4. Click **`📁 Write to VFS`**, **`⬇ Download <driver> (.zip)`**, or **`⬇ ALL 8 Drivers Bundle (.zip)`** to download all 8 complete projects in one unified ZIP archive!

### From CLI / Unified Terminal
```bash
# Generate a single driver
leanui test e2e --driver selenium --lang python
leanui test e2e --driver appium --lang ts

# Generate ALL 8 Universal E2E drivers from one node graph simultaneously
leanui test e2e --driver all

# Prove all Lean 4 test scenario theorems first
leanui test prove
```

---

## 3. What Every Generated E2E Project Contains

```text
<app>-e2e-<driver>/
├── README.md                           # Quickstart, install & run commands
├── specs/<App>TestProofs.lean          # Lean 4 theorems (init, inductive step, trace soundness)
├── baselines/
│   ├── ui-tree.json                    # Deterministic UI / Accessibility tree contract
│   └── logic-tree.json                 # State, computed & invariant proof contract
├── tests/                              # Idiomatic driver test specs + Page Object Model
├── docker-compose.selenium-grid.yml    # (Selenium) Ready-to-run Hub + Chrome/Firefox/Edge nodes
├── caps/                               # (Appium 2) iOS XCUITest, Android UiAutomator2, Win, macOS JSON caps
└── .github/workflows/e2e-<driver>.yml  # Two-stage CI: Lean 4 Proof Gate -> E2E Matrix
```

---

## 4. Related Resources

- [6-Part Series: Lean 4 Formal Proofs in Automated Testing & E2E](../testing-proofs/01-why-formal-proofs-plus-e2e-testing.md)
- [All 94 Sample Project Testing Examples Catalog](./02-all-sample-projects-testing-catalog.md)
- [44-Target Aligned Testing Overview](./00-testing-overview.md)
