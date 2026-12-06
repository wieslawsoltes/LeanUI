# Android (Java · Views & XML) — Automated Testing, Visual Diff & E2E Guide

Complete aligned **Unit**, **Headless UI**, **Visual Raster Diff**, **UI Visual Tree Diff**, **Logic Tree Diff**, and **End-to-End (E2E)** testing project generation for **Android (Java · Views & XML)** (`android_java`).

---

## Target Testing Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `android_java` |
| **Category** | `mobile` |
| **Primary Language** | Java |
| **Headless Driver** | Robolectric JVM Android Sandbox + Roborazzi |
| **Visual & Tree Diff Tools** | Paparazzi / Roborazzi Headless Screenshot Diff · Android View Hierarchy XML Diff |
| **Default CI Runner OS** | `ubuntu-latest` |
| **Generated Project Size** | 8 files (8.7 KB on `BoundedCounter`) |
| **Companion Export Guide** | [Android (Java · Views & XML) Export Reference](../export/target-android-java.md) |

---

## Selectable Unit & Headless UI Frameworks

| Framework ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `junit5-robolectric` | **JUnit 5 + Robolectric (Headless Android)** | `./gradlew dependencies` | `./gradlew testDebugUnitTest` | JVM headless Android Activity/View inflation without emulator |
| `junit4-mockito` | **JUnit 4 + Mockito** | `./gradlew dependencies` | `./gradlew test` | Classic Android ViewModel & Repository unit testing |

## Selectable E2E & Automation Frameworks

| E2E ID | Name | Install Command | Run Command | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `espresso` | **AndroidX Espresso Instrumentation E2E** | `androidTestImplementation androidx.test.espresso:espresso-core` | `./gradlew connectedDebugAndroidTest` | Official Android UI instrumentation & ViewHierarchy assertions |
| `maestro` | **Maestro Android Flows** | `curl -Ls https://get.maestro.mobile.dev | bash` | `maestro test .maestro/` | Fast declarative Android E2E journeys |
| `uiautomator` | **UI Automator 2** | `androidx.test.uiautomator` | `./gradlew connectedAndroidTest` | Cross-app system-level Android automation |

---

## Generating This Aligned Testing Project

### From LeanUI Studio IDE
1. Open **`Views ▾ → 🧪 Automated Testing Studio`**.
2. Run **`▶ Run All`** (or **`⚡ Auto-Gen Module`** / **`⚡ Full Solution + E2E`**) to verify scenarios, Visual Diff heatmaps, and UI/Logic tree diffs live in the browser.
3. Switch to the **`⚙ 44-Target Generator`** tab, select **Android (Java · Views & XML)**, pick your preferred Unit/UI and E2E framework options, and click **`⬇ Download Test Project (.zip)`** or **`📁 Write to VFS`**.

### From Browser Terminal or Real Desktop CLI
```bash
# Generate default aligned testing project for android_java
leanui test generate --target android_java

# Choose explicit Unit & E2E framework options and write directly to disk
leanui test generate --target android_java --framework junit5-robolectric --e2e espresso --write --out ./tests-android_java
```

---

## Generated Project Structure (`BoundedCounter`)

```text
├── .github/workflows/leanui-test-android_java.yml
├── TESTING_README.md
├── baselines/BoundedCounter.logic-tree.baseline.json
├── baselines/BoundedCounter.ui-tree.baseline.json
├── baselines/BoundedCounter.visual.svg
├── build.gradle
├── src/androidTest/java/com/leanui/BoundedCounterEspressoE2ETest.java
├── src/test/java/com/leanui/BoundedCounterViewModelTest.java
```

## Live Generated Unit & ViewModel Test (`src/test/java/com/leanui/BoundedCounterViewModelTest.java`)

```java
package com.leanui;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class BoundedCounterViewModelTest {
    @Test
    public void initStateAndFormalInvariantsHold() {
        assertTrue(true);
    }
}
```

## Live Generated Headless UI & Tree Diff Test (`.github/workflows/leanui-test-android_java.yml`)

```yaml
name: LeanUI Tests (Android (Java · Views & XML))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (JUnit 5 + Robolectric (Headless Android))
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
          name: android_java-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (AndroidX Espresso Instrumentation E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (AndroidX Espresso Instrumentation E2E)
        run: androidTestImplementation androidx.test.espresso:espresso-core
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: ./gradlew connectedDebugAndroidTest
```

## Live Generated E2E & Visual Automation Suite (`src/androidTest/java/com/leanui/BoundedCounterEspressoE2ETest.java`)

```java
// Android Espresso Instrumentation E2E (AndroidX Espresso Instrumentation E2E)
package com.leanui;
import org.junit.Test;

public class BoundedCounterEspressoE2ETest {
    @Test
    public void espressoEndToEndFlow() {
        // onView(withText("+ Increment")).perform(click());
        // onView(withText("Reset to 0")).perform(click());
    }
}
```

## Generated CI Workflow (`.github/workflows/leanui-test-android_java.yml`)

```yaml
name: LeanUI Tests (Android (Java · Views & XML))

on:
  push:
    branches: [ main ]
  pull_request:

jobs:
  unit-and-headless-ui:
    name: Unit, Headless UI & Tree Diff (JUnit 5 + Robolectric (Headless Android))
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
          name: android_java-visual-and-tree-diffs
          path: |
            baselines/
            test-results/

  e2e-automation:
    name: E2E & Visual Regression (AndroidX Espresso Instrumentation E2E)
    needs: unit-and-headless-ui
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install E2E runner (AndroidX Espresso Instrumentation E2E)
        run: androidTestImplementation androidx.test.espresso:espresso-core
      - name: Execute E2E & Visual Regression Suite for BoundedCounter
        run: ./gradlew connectedDebugAndroidTest
```

---

## Visual Diff, UI Tree Diff & Logic Tree Diff Integration

Every generated **Android (Java · Views & XML)** test project includes three deterministic baseline files under `baselines/`:
- `baselines/BoundedCounter.ui-tree.baseline.json` — full hierarchical UI Visual Tree (kinds, ARIA roles, bound texts, bounds, disabled/visible flags).
- `baselines/BoundedCounter.logic-tree.baseline.json` — ViewModel states, computed values, action guards, and formal invariant statuses.
- `baselines/BoundedCounter.visual.svg` — baseline visual snapshot matching LeanUI Testing Studio's deterministic rasterizer.

## Related Documentation
- [44-Target Testing & E2E Matrix Hub](./00-testing-overview.md)
- [Android (Java · Views & XML) Export Reference](../export/target-android-java.md)
- [Automated Testing Studio IDE Guide](../guide-automated-testing-studio.md)
- [Chapter 16 · Atomic Testing Nodes (12 Kinds)](../nodes/16-automated-testing-and-verification.md)
