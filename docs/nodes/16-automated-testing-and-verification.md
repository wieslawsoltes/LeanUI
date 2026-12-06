# Chapter 16 · Automated Testing, Visual Diff, Tree Diff & E2E Nodes (12 Kinds)

All 12 Automated Testing node kinds obey LeanUI's **Rule 8 Atomic-First Bottom-Up Stratification** (**6** Tier 0 Atomic Primitives + **5** Tier 1 Atomic-Backed CoW Composite Sub-Programs + **1** Tier 2 Interactive Workbench View), enforce Verifier rules **`TST001`–`TST006`**, synchronize **bidirectionally** with the **🧪 Automated Testing Studio** (`testSuiteToSpecGraph` ↔ `specGraphToTestSuite`), and compile into aligned **Unit, Headless UI, Visual Diff, Tree Diff & E2E** testing projects across **all 44 targets**.

---

## Tier 0 · Atomic Testing Primitives (6 Kinds)

### 1. `test_locator_atom` (`⚛ Locator`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`, domain `testing_automation`)
- **Inputs**: `target : VNode | AnyValue`
- **Outputs**: `locator : TestLocator`
- **Key Properties**: `strategy` (`testId | role | label | nodeId | text | css | a11yName`), `selector`, `role`, `nth`, `targetNodeId`, `description`
- **Target Compilation**: Maps to semantic locators across every ecosystem — `page.getByRole()` / `getByLabelText()` (Playwright & Testing Library), `find.text()` / `find.byKey()` (Flutter), `onNodeWithText()` (Jetpack Compose), `app.buttons[...]` (XCUITest), `AutomationId` (FlaUI / WinAppDriver), and 2D cell-buffer widgets (Ratatui / Textual / Terminal.Gui).
- **Verifier**: `TST001` validates that `selector` is non-empty.

### 2. `test_action_atom` (`⚛ Step`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `locator : TestLocator`, `prev : TestStep | TestFixture`
- **Outputs**: `step : TestStep`
- **Key Properties**: `actionOp` (`click | doubleClick | type | clear | toggle | select | pressKey | hover | scroll | dispatch | setState | wait | resizeViewport | navigate`), `targetSelector`, `value`, `stateField`, `actionName`, `delayMs`, `description`

### 3. `test_assert_atom` (`⚛ Assert`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `step : TestStep | TestFixture | TestLocator`, `locator : TestLocator | AnyValue`
- **Outputs**: `assertion : TestAssert`
- **Key Properties**: `assertOp` (`stateEquals | exprHolds | textContains | textEquals | visible | hidden | enabled | disabled | countEquals | invariantHolds | a11yContrast | zeroErrors | noOverflow`), `targetSelector`, `expr`, `expected`, `message`

### 4. `test_snapshot_atom` (`⚛ Snapshot`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: `step : TestStep | TestFixture | TestAssert`
- **Outputs**: `snapshot : TestSnapshot`
- **Key Properties**: `snapshotKind` (`visual_raster | ui_tree | logic_tree | tui_buffer | a11y_tree`), `baselineKey`, `maxPixelDiffPct`, `viewportWidth`, `viewportHeight`, `theme` (`dark | light`), `ignoreRegions`
- **Verifier**: `TST002` validates `0 <= maxPixelDiffPct <= 100` and non-empty `baselineKey`.

### 5. `test_fixture_atom` (`⚛ Fixture`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: *(none — environment source)*
- **Outputs**: `fixture : TestFixture`
- **Key Properties**: `initialStateJson`, `locale`, `viewportPreset` (`desktop | tablet | mobile`), `deterministicSeed`, `mockOverridesJson`
- **Verifier**: `TST003` verifies `initialStateJson` parses as valid JSON.

### 6. `test_driver_atom` (`⚛ Driver`)
- **Tier**: `⚛ Atomic` (`category: 'viewmodel'`)
- **Inputs**: *(none — runner configuration)*
- **Outputs**: `driver : TestDriver`
- **Key Properties**: `mode` (`unit | headless_ui | visual_diff | e2e | tui_headless | a11y_audit | property_fuzz`), `timeoutMs`, `retries`, `captureTrace`, `captureVisualFrames`, `targetFrameworkHint`

---

## Tier 1 · Atomic-Backed Composite Testing Blocks (5 Kinds)

Every Tier 1 block decomposes strictly into the 6 Tier 0 Atomic Testing Primitives via `decomposeComplexNodeToAtomicGraph()` (100% Rule 8 compliant) and supports Copy-on-Write (`CoW`) cloning across large solutions.

### 7. `test_scenario` (`Scenario ↗`)
- **Tier**: `◈ Composite`
- **Inputs**: `fixture : TestFixture`, `steps : TestStep`, `asserts : TestAssert`, `snapshots : TestSnapshot`
- **Outputs**: `scenario : TestScenario`
- **Key Properties**: `title`, `mode`, `targetModuleId`, `tags` (`@smoke`, `@ui`, `@visual`, `@e2e`, `@fuzz`, `@a11y`), `priority`, `viewportPreset`, `steps[]`
- **Verifier**: `TST004` warns if `steps` is empty.

### 8. `test_suite` (`Test Suite ↗`)
- **Tier**: `◈ Composite`
- **Inputs**: `driver : TestDriver`, `scenarios : TestScenario`
- **Outputs**: `report : TestReport`
- **Key Properties**: `title`, `description`, `targetModuleIds`, `preferredFrameworks` (per-target Unit/UI & E2E choices across all 44 targets), `minCoveragePct`, `enableJUnitXml`, `enableSarif`, `enableHtmlReport`
- **Verifier**: `TST006` validates `0 <= minCoveragePct <= 100`.

### 9. `test_e2e_flow` (`E2E Flow ↗`)
- **Tier**: `◈ Composite`
- **Inputs**: `fixture : TestFixture`, `driver : TestDriver`
- **Outputs**: `scenario : TestScenario`
- **Key Properties**: `title`, `startModuleId`, `screenTransitions[]`, `viewportMatrix` (`desktop`, `tablet`, `mobile`), `captureVideoTrace`

### 10. `test_visual_oracle` (`Visual Diff ↗`)
- **Tier**: `◈ Composite`
- **Inputs**: `snapshots : TestSnapshot | TestStep`
- **Outputs**: `assertion : TestAssert`, `report : TestReport`
- **Key Properties**: `title`, `baselineKey`, `compareVisualRaster`, `compareUiTree`, `compareLogicTree`, `compareTuiGrid`, `maxPixelDiffPct`, `strictLayoutBounds`
- **Verifier**: `TST002` validates `maxPixelDiffPct` and `baselineKey`.

### 11. `test_fuzz_explorer` (`Fuzz / Prop ↗`)
- **Tier**: `◈ Composite`
- **Inputs**: `fixture : TestFixture`, `driver : TestDriver`
- **Outputs**: `scenario : TestScenario`, `report : TestReport`
- **Key Properties**: `title`, `iterations`, `maxStepsPerRun`, `seed`, `shrinkCounterexample`, `checkInvariantsEveryStep`
- **Verifier**: `TST005` validates `iterations >= 1` and `maxStepsPerRun >= 1`.

---

## Tier 2 · Interactive Testing View (1 Kind)

### 12. `test_workbench_view` (`Test Bench ↗`)
- **Tier**: `▣ View` (`category: 'view'`)
- **Inputs**: `parent : VNode`, `report : TestReport | TestScenario`, `style : Style`
- **Outputs**: `onRunTests : Event`
- **Key Properties**: `title`, `widthPx`, `heightPx`, `showVisualDiff`, `showTreeDiff`, `showCoverage`, `ariaLabel`

---

## Related Documentation
- [Automated Testing Studio Guide](../guide-automated-testing-studio.md)
- [Automated Testing, Visual Diff & E2E Architecture Reference](../27-automated-testing-visual-diff-and-e2e-reference.md)
- [44-Target Testing & E2E Matrix Hub](../testing/00-testing-overview.md)
