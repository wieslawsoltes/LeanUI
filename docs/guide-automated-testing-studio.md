# Guide · Automated Testing Studio (Unit, Headless UI, Visual Diff, Tree Diff & E2E)

LeanUI includes a built-in **Automated Testing Studio** that combines the strongest workflows of **Playwright Trace Viewer**, **Storybook / Chromatic Visual Diffing**, **Vitest UI**, **Cypress Scenario Runners**, and **Formal Invariant Fuzzing** — directly inside your Browser IDE and mirrored 1:1 in the Desktop CLI.

---

## 1. Opening Automated Testing Studio

- **Desktop Studio**: Click **`Views ▾`** in the center stage bar → select **`🧪 Automated Testing Studio (Unit · UI · Visual · E2E)`**.
- **Mobile (`390×844`)**: Tap **`⋯ Panels`** in the bottom navigation bar → select **`🧪 Automated Testing Studio (Visual · E2E)`**.
- **Integrated Terminal / Desktop CLI**: Run `test run`, `test run --solution`, `test targets`, `test generate --target react`, or `test graph`.

---

## 2. Auto-Generating Scenarios for Any Module or Full Solution

Inside the Testing Studio command bar:
1. Click **`⚡ Auto-Gen Module`** to immediately synthesize 6 complementary scenarios for the active module:
   - **Unit Transitions & Formal Invariants (`unit`)** — verifies `initState`, every `ActionNode` transition, guard boundaries, and `ComputedNode` derivations.
   - **Headless UI Interactions & Bindings (`headless_ui`)** — locates every `ButtonNode`, `InputNode`, `ToggleNode`, and `TextNode`, clicks/types/toggles headlessly, and asserts live UI bindings.
   - **Visual Raster, UI Tree & Logic Tree Diff (`visual_diff`)** — captures deterministic pixel raster, UI Visual Tree, and ViewModel Logic Tree baselines and checks for pixel or structural regressions.
   - **TUI Headless Buffer (`tui_headless`)** — renders the module to a 2D `TuiCellBuffer`, activates keyboard widgets, and asserts invariants.
   - **Mobile `390×844` Responsive & A11y Audit (`a11y_audit`)** — validates zero horizontal overflow (`scrollWidth <= innerWidth`) and ARIA roles/labels on every interactive widget.
   - **Property-Based Fuzzing (`property_fuzz`)** — fires 40×10 seeded transition sequences (400 transitions) checking all formal invariants on every single reachable state.
2. Click **`⚡ Full Solution + E2E`** to generate tests across **every module in the Solution** plus a **Cross-Screen E2E User Journey (`e2e`)** walking connected workflow routes!

---

## 3. Step-by-Step Trace Playback & Error Diagnostics

In the **`▶ Trace & Scenarios`** tab:
- Click **`▶ Run All`** or **`▶ Run Scenario`**.
- Click any step in the **Execution Trace** list to scrub the **Live Visual Feedback** frame captured at that exact step.
- Inspect the **State Delta (`Before → After`)**, execution timing (`ms`), and — whenever an assertion, locator, invariant, or visual threshold fails — a structured **Failure Diagnostic Card** with an actionable **Root-Cause Hint**.
- Switch the scenario's viewport live between **`🖥 Desktop (1440×900)`**, **`▭ Tablet (768×1024)`**, and **`📱 Mobile (390×844)`**, or click **`+ Add Step`** / **`+ New`** to author custom scenarios.

---

## 4. Visual Diff Studio (Pixel-Level Regression Checking)

Switch to the **`🔍 Visual Diff`** tab to compare **Baseline** vs **Actual** renders across 4 inspection modes:
- **`◫ Side-by-Side`**: Baseline, Actual Render, and Pixel Diff Heatmap simultaneously.
- **`🔥 Diff Heatmap`**: Highlights every changed pixel in vivid crimson/magenta with a dashed amber bounding box around changed regions.
- **`⇔ Swipe Slider`**: Drag the `0%–100%` curtain slider smoothly across Baseline ↔ Actual.
- **`◈ Overlay Blend`**: `mix-blend-mode: difference` pixel overlay.

When a UI change is intentional, click **`✓ Approve Baseline`** (or **`📸 Update Baselines`** in the top bar) to persist the new baselines directly inside `solution.testBaselines` in your `.leanui-sln.json` file!

---

## 5. UI Visual Tree Diff & Logic / ViewModel Tree Diff

Switch to the **`🌳 UI & Logic Tree Diff`** tab to inspect structural and semantic regressions independently of pixel rendering:
- **UI Visual Tree Diff**: Detects `added`, `removed`, `text_changed`, `state_changed` (`visible`/`disabled`), `bounds_changed`, and `a11y_changed` (ARIA role/label) deltas, paired with the full live hierarchical UI Visual Tree (`<kind>`, `[role]`, text, dimensions).
- **Logic & ViewModel Tree Diff**: Detects `state_changed`, `computed_changed`, `guard_changed`, `action_added`/`removed`, and **`invariant_regressed`** / `invariant_fixed` proof status changes!

---

## 6. Editing Tests as an Atomic Node Graph

Click **`◈ Open Test Graph`** in the Testing Studio top bar (or run `test graph` in the Terminal) to materialize your entire test suite as a live, editable **Atomic Testing SpecGraph** module inside your Solution (`Tests/` folder)!
- Drag any of the **12 Testing Nodes** (`⚛ Locator`, `⚛ Step`, `⚛ Assert`, `⚛ Snapshot`, `⚛ Fixture`, `⚛ Driver`, `Scenario ↗`, `Test Suite ↗`, `E2E Flow ↗`, `Visual Diff ↗`, `Fuzz / Prop ↗`, `Test Bench ↗`) from the **Node Palette**.
- Wire locators → action steps → assertions & visual oracles visually, and verify them with LeanUI's `TST001`–`TST006` static rules.

---

## 7. Generating Aligned Test Projects for All 44 Targets

Switch to the **`⚙ 44-Target Generator`** tab:
1. Pick any of the **44 targets** across Web, Mobile, .NET, Native Desktop, TUI, Formal, and Systems.
2. Select your preferred **Unit & Headless UI Framework** (e.g., `Vitest + RTL` vs `Jest + RTL` vs `Storybook Test`, `xUnit` vs `NUnit` vs `MSTest`, `Swift Testing` vs `XCTest`, `DUnitX` vs `FPCUnit`, `Ratatui TestBackend` vs `nextest`, `pytest-pilot` vs `Hypothesis`).
3. Select your preferred **E2E Automation Framework** (e.g., `Playwright` vs `Cypress` vs `WebdriverIO`, `integration_test` vs `Patrol` vs `Maestro`, `FlaUI` vs `WinAppDriver`, `Detox` vs `Appium`, `teatest` vs `Charm VHS`).
4. Browse every generated file live (project manifest, unit suite, headless UI suite, visual & tree baselines, E2E suite, `.github/workflows/*.yml`, and `TESTING_README.md`).
5. Click **`📁 Write to VFS`** to write into `/workspace/tests/<target>/` in Studio's terminal VFS, or **`⬇ Download Test Project (.zip)`**!

---

## 8. Coverage & Multi-Format Enterprise Reporting

Switch to the **`📊 Reports & Coverage`** tab to inspect live **Pass Rate**, **Overall Coverage**, **State**, **Action**, **Formal Invariant**, and **UI Widget** coverage bars, plus 1-click export of:
- **Interactive HTML Report** (`report.html` with collapsible traces & visual diff heatmaps)
- **JUnit XML** (`junit.xml` for GitHub Actions, GitLab CI, Azure DevOps, Jenkins)
- **SARIF 2.1.0** (`results.sarif.json` for GitHub Code Scanning security/quality annotations)
- **Markdown CI Summary** (`summary.md` for Pull Request comments) & **Raw JSON Report**.

---

## Related Documentation
- [Chapter 16 · Automated Testing & Verification Nodes (12 Kinds)](nodes/16-automated-testing-and-verification.md)
- [Automated Testing, Visual Diff & E2E Technical Reference](27-automated-testing-visual-diff-and-e2e-reference.md)
- [44-Target Testing & E2E Matrix Hub](testing/00-testing-overview.md)
