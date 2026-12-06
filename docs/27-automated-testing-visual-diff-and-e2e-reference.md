# Automated Testing, Visual Diff, Tree Diff & 44-Target E2E Reference

This reference documents the architecture, market research synthesis, deterministic raster/tree diffing algorithms, property-based fuzzing engine, CLI/VFS integration, and 44-target aligned test code generation system in LeanUI.

---

## 1. Market Research & Architectural Synthesis

LeanUI's Automated Testing System synthesizes the best proven practices across the modern software testing landscape into a single isomorphic, formal-spec-driven engine:

| Best-in-Class Industry Pattern | Market Benchmark Tools | LeanUI Unified Implementation |
| :--- | :--- | :--- |
| **Semantic Locators & Trace Viewer** | Playwright, Testing Library | `test_locator_atom` (`role`, `label`, `testId`, `a11yName`) + step-by-step `TestStepTrace` scrubbing with visual frames & state deltas |
| **Pixel-Level Visual Regression** | Chromatic, Percy, Pixelmatch, Playwright `toHaveScreenshot` | Deterministic isomorphic RGBA software rasterizer (`renderUiTreeToDeterministicRaster`) + Euclidean pixel diff (`diffVisualRasters`) + Heatmap/Swipe/Overlay UI |
| **Structural UI & Logic Tree Diffing** | React/Flutter Golden Tree Diff, Verify.Xunit, `insta` | Dedicated `diffUiTrees()` (bounds, visibility, disabled, text, ARIA) + `diffLogicTrees()` (states, computed, guards, formal invariant regressions) |
| **Headless UI & TUI Testing** | Vitest + jsdom, Flutter `WidgetTester`, Textual `Pilot`, Ratatui `TestBackend`, Bubble Tea `teatest`, Terminal.Gui `FakeDriver` | Zero-DOM isomorphic headless execution in `@leanui/core/testing` + aligned native headless test projects emitted for all 44 targets |
| **Property-Based Model Fuzzing** | Hypothesis, QuickCheck, proptest, Lean 4 Plausible | `test_fuzz_explorer` seeded LCG state-machine explorer verifying formal invariants across every transition with counterexample traces |
| **Enterprise CI Reporting** | JUnit XML, GitHub SARIF 2.1.0, Playwright HTML Reporter | Built-in exporters (`exportTestReportToJUnitXml`, `exportTestReportToSarif`, `exportTestReportToHtml`, `exportTestReportToMarkdown`) |

---

## 2. Solution Persistence & VFS Projection

Test suites and baselines are first-class citizens of `LeanUISolution` (`.leanui-sln.json`):
- `solution.testSuites?: LeanUITestSuite[]` — persisted scenarios, steps, viewports, tags, and per-target framework preferences.
- `solution.testBaselines?: Record<string, TestBaselineSnapshot>` — persisted UI Visual Tree, Logic Tree, deterministic RGBA raster buffer, FNV-1a hash, SVG snapshot, and TUI buffer text.
- Mounted automatically into the isomorphic Virtual File System (`VirtualFileSystem`):
  - `/workspace/tests/<SuiteName>.leanui-test.json`
  - `/workspace/tests/baselines-manifest.json`
  - `/workspace/tests/<target>/...` (aligned generated test projects)
  - `/workspace/test-results/{junit.xml, results.sarif.json, report.html, summary.md}`

---

## 3. Deterministic Raster & Dual-Tree Diff Engine (`@leanui/core`)

### UI Visual Tree Snapshot (`captureUiTreeSnapshot`)
Walks `getRootViews(graph)` → `getViewChildren(graph, id)` with live `evaluateFullEnv(graph, rtState)` to resolve bound text, visibility, disabled guards, semantic ARIA roles, accessible names, and viewport-aware layout boxes (`1440×900`, `768×1024`, `390×844`).

### Logic / ViewModel Tree Snapshot (`captureLogicTreeSnapshot`)
Captures every `StateNode`, `CollectionNode`, `ComputedNode`, `PredicateNode`, `ActionNode` guard evaluation, and `InvariantNode` / `ProofRuleNode` boolean verdict.

### Software RGBA Rasterizer & Pixel Differ (`renderUiTreeToDeterministicRaster` & `diffVisualRasters`)
Because LeanUI runs identically in Browser Studio and real Node.js Desktop CLI environments, `renderUiTreeToDeterministicRaster` emits both:
1. A crisp vector SVG frame (`rasterSvg`) for human inspection in Testing Studio and HTML reports, and
2. A deterministic `96×64` RGBA software pixel array (`rasterPixels` + 32-bit FNV-1a `rasterHash`) encoding layout geometry, disabled states, theme palette, and text glyph signatures.

`diffVisualRasters(baseline, actual, maxAllowedDiffPct)` computes exact `diffPixels`, `diffPercent`, changed bounding boxes, and a crimson/magenta **Diff Heatmap SVG** with dashed amber change regions.

---

## 4. Verifier Rules (`TST001`–`TST006`)

| Code | Severity | Applies To | Rule |
| :--- | :--- | :--- | :--- |
| `TST001` | Error | `test_locator_atom` | `selector` must be non-empty |
| `TST002` | Error | `test_snapshot_atom`, `test_visual_oracle` | `0 <= maxPixelDiffPct <= 100` and non-empty `baselineKey` |
| `TST003` | Error | `test_fixture_atom` | `initialStateJson` must be valid JSON |
| `TST004` | Warning | `test_scenario` | Scenario should contain at least 1 action, assertion, or snapshot step |
| `TST005` | Error | `test_fuzz_explorer` | `iterations >= 1` and `maxStepsPerRun >= 1` |
| `TST006` | Error | `test_suite` | `0 <= minCoveragePct <= 100` |

---

## 5. Browser Terminal & Real Desktop CLI Reference

All testing commands work identically in LeanUI Studio's Integrated Terminal and real Node.js desktop terminals (`leanui`):

```bash
# Run full automated test suite (Unit, Headless UI, Visual Diff, Tree Diff, TUI, A11y, Fuzz)
leanui test run
leanui test run --solution --update-baselines

# List all 44 targets and their selectable Unit/UI and E2E testing frameworks
leanui test targets
leanui test targets --filter dotnet

# Generate aligned multi-framework test projects into /workspace/tests/<target>/ (or --write to real disk)
leanui test generate --target react --framework vitest-rtl --e2e playwright
leanui test generate --target react,flutter,uno_reactor,ratatui --write --out ./generated-tests

# Materialize the active module's automated suite as an editable Atomic Test Node Graph
leanui test graph
```

---

## Related Documentation
- [Guide · Automated Testing Studio](guide-automated-testing-studio.md)
- [Chapter 16 · Automated Testing & Verification Nodes (12 Kinds)](nodes/16-automated-testing-and-verification.md)
- [44-Target Testing & E2E Matrix Hub](testing/00-testing-overview.md)
