# Part 5 — Visual Raster, UI Tree & Logic Tree Contract Proofs

> **Series: Lean 4 Formal Proof Verification for Automated Testing & Universal E2E**
> [← Part 4](./04-property-fuzzing-meets-formal-counterexamples.md) · **Part 5 of 6** · [Part 6 — CI/CD Pipelines: Lean Proofs + Appium + Selenium →](./06-ci-cd-pipelines-lean-proofs-appium-selenium.md)

---

## 1. Bridging Formal Logic to Rendered Pixels & UI Trees

A common critique of formal methods in UI engineering is: *"Even if your ViewModel state machine is proved correct in Lean 4, how do you guarantee the rendered UI actually reflects that state cleanly across Desktop, Tablet, Mobile, and TUI?"*

LeanUI closes this gap with **Four Synchronized Verification Oracles** orchestrated by `TestVisualOracleNode` (`test_visual_oracle`):

| Oracle Layer | What It Verifies | Proof / Assertion Artifact |
|---|---|---|
| **1. Logic Tree Oracle** | Every `StateNode`, `ComputedNode`, and `InvariantNode` value + proof status (`proved` vs `refuted`) | `baselines/logic-tree.json` + `specs/<App>TestProofs.lean` |
| **2. UI / Accessibility Tree Oracle** | Exact widget hierarchy, `data-testid`, ARIA roles, visible text, disabled bindings, and bounding boxes | `baselines/ui-tree.json` + Appium/Selenium/Playwright tree checks |
| **3. Visual Raster Pixel Diff Oracle** | Deterministic SVG/Canvas RGBA pixel-by-pixel diff with heatmap, swipe slider, and configurable `maxPixelDiffPct` | `VisualDiffResult` in Testing Studio + Playwright `toHaveScreenshot()` |
| **4. TUI Grid Buffer Oracle** | Character-cell (`80×24` / `120×36`) ANSI snapshot diff for all 7 Terminal UI targets (Ratatui, Bubble Tea, Textual, Ink, etc.) | `baselines/tui-buffer.txt` |

---

## 2. Proving UI Design Contracts in Lean 4 (`visual_diff_design_system_testing`)

Open **`Visual Diff & WCAG Design System Testing`** (`visual_diff_design_system_testing`) in the Sample Gallery to see visual design rules expressed as **machine-checked Lean 4 invariants**:

- `wcagContrastSafe`: `contrastRatio >= 4` (guarantees WCAG AA/AAA foreground/background contrast across Dark, Light, and High-Contrast themes)
- `fontScaleBounded`: `fontScalePct >= 100 && fontScalePct <= 200` (guarantees accessible text scaling never breaks layout bounds)
- `viewportWithinRange`: `viewportWidth >= 320 && viewportWidth <= 3840` (guarantees mobile `390px` through 4K desktop layout safety)

When `CycleTheme`, `SwitchMobileViewport`, `SwitchDesktopViewport`, or `BumpFontScale` executes:
1. **Lean 4** proves no action can put the design system into an illegal contrast ratio or invalid font scale.
2. **Testing Studio's `🔍 Visual Diff` tab** renders Side-by-Side, Diff Heatmap, Swipe Slider, and Overlay Blend views against approved baselines.
3. **Testing Studio's `🌳 UI & Logic Tree Diff` tab** pinpoints exact widget text/bound/state deltas in milliseconds.

---

## 3. Root-Cause Diagnostics When Visual or Tree Diffs Fail

Instead of opaque "Screenshot differed by 2.4%" errors, LeanUI correlates **three signals simultaneously**:
- Did a **Logic Tree** state or computed value change? → Points directly to the `ActionNode` or `ComputedNode` responsible.
- Did the **UI Tree** structure change (`added` / `removed` / `text_changed` / `bounds_changed`)? → Lists exact node IDs and before/after strings.
- Did only **Visual Pixels** shift with identical Logic & UI trees? → Flags CSS/theme/font rendering regression.

---

## 4. Try It Now

```bash
leanui test sample visual_diff_design_system_testing
leanui test e2e --driver playwright,selenium,cypress
```

Next: [Part 6 — Production CI/CD: Gating Appium 2, Selenium Grid 4 & Browser E2E on Lean 4 Proofs →](./06-ci-cd-pipelines-lean-proofs-appium-selenium.md)
