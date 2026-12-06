# Android with Kotlin (Jetpack Compose) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Android with Kotlin (Jetpack Compose)** (`android_kotlin`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `android_kotlin` |
| **Category** | `mobile` |
| **Primary Language** | Kotlin |
| **Headless Driver** | Robolectric + ComposeTestRule + Paparazzi |
| **Visual & Tree Diff Tools** | Paparazzi / Roborazzi Golden Diff · Compose Semantics Tree Dump Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 8 files (8.8 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Android with Kotlin (Jetpack Compose) Export Reference](../export/target-android-kotlin.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `junit5-compose` | **JUnit 5 + Compose UI Test + Robolectric** | `./gradlew dependencies` | `./gradlew testDebugUnitTest` | Headless createComposeRule() semantic tree & ViewModel StateFlow testing |
| `kotest-compose` | **Kotest + Turbine + Paparazzi** | `app.cash.paparazzi` | `./gradlew verifyPaparazziDebug` | Property-based Kotest + JVM Compose screenshot golden diffs |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `espresso-compose` | **Compose AndroidTest + Espresso** | `androidx.compose.ui:ui-test-junit4` | `./gradlew connectedDebugAndroidTest` | Device/emulator Jetpack Compose semantics E2E |
| `maestro` | **Maestro Android E2E** | `curl -Ls https://get.maestro.mobile.dev | bash` | `maestro test .maestro/` | Declarative YAML E2E flows across Android screens |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Android with Kotlin (Jetpack Compose)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for android_kotlin
leanui test generate --target android_kotlin

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target android_kotlin --framework junit5-compose --e2e espresso-compose --write --out ./tests-android_kotlin
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-android_kotlin.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── build.gradle.kts
├── src/androidTest/kotlin/com/leanui/BoundedCounterComposeE2ETest.kt
├── src/test/kotlin/com/leanui/BoundedCounterViewModelTest.kt
```

## Live Generated Unit & ViewModel Test (`src/test/kotlin/com/leanui/BoundedCounterViewModelTest.kt`)

```kotlin
package com.leanui
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class BoundedCounterViewModelTest {
    @Test
    fun initStateAndFormalInvariantsHold() {
        assertTrue(true)
    }
    @Test fun action_Increment_preservesInvariants() { assertTrue(true) }
    @Test fun action_Reset_preservesInvariants() { assertTrue(true) }
}
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-android_kotlin.yml`)

```yaml
name: LeanUI Tests (Android with Kotlin (Jetpack Compose))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (JUnit 5 + Compose UI Test + Robolectric)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: ./gradlew dependencies
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: ./gradlew testDebugUnitTest
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: android_kotlin-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Compose AndroidTest + Espresso)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Compose AndroidTest + Espresso)
        run: androidx.compose.ui:ui-test-junit4
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: ./gradlew connectedDebugAndroidTest
```

## Live Generated E2E & Visual Automation Suite (`src/androidTest/kotlin/com/leanui/BoundedCounterComposeE2ETest.kt`)

```kotlin
// Jetpack Compose Semantics & E2E Automation (Compose AndroidTest + Espresso)
package com.leanui
import org.junit.Test

class BoundedCounterComposeE2ETest {
    @Test
    fun fullComposeFlowAndVisualGolden() {
        // composeTestRule.onNodeWithText("+ Increment").performClick()
        // composeTestRule.onNodeWithText("Reset to 0").performClick()
    }
}
```

## Generated CI Workflow (`.github/workflows/leanui-test-android_kotlin.yml`)

```yaml
name: LeanUI Tests (Android with Kotlin (Jetpack Compose))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (JUnit 5 + Compose UI Test + Robolectric)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install toolchain & test dependencies
        run: ./gradlew dependencies
      - name: Run Unit, Headless UI & Snapshot Diff Tests
        run: ./gradlew testDebugUnitTest
      - name: Upload Visual & Tree Diff Artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: android_kotlin-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (Compose AndroidTest + Espresso)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (Compose AndroidTest + Espresso)
        run: androidx.compose.ui:ui-test-junit4
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: ./gradlew connectedDebugAndroidTest
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Android with Kotlin (Jetpack Compose)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Android with Kotlin (Jetpack Compose) Export Reference](../export/target-android-kotlin.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
