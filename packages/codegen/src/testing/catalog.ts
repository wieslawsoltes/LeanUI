export interface TestFrameworkOption {
  id: string;
  label: string;
  runnerCmd: string;
  installCmd: string;
  summary: string;
}

export interface TargetTestingProfile {
  targetId: string;
  label: string;
  category: 'formal' | 'web' | 'mobile' | 'dotnet' | 'native' | 'tui' | 'systems';
  language: string;
  docsSlug: string;
  unitFrameworks: TestFrameworkOption[];
  e2eFrameworks: TestFrameworkOption[];
  visualDiffTools: string[];
  headlessDriver: string;
  ciRunnerOs: 'ubuntu-latest' | 'macos-latest' | 'windows-latest';
}

const fw = (id: string, label: string, runnerCmd: string, installCmd: string, summary: string): TestFrameworkOption => ({
  id,
  label,
  runnerCmd,
  installCmd,
  summary
});

/**
 * Exhaustive aligned testing profiles for ALL 44 LeanUI CodeGen targets.
 * Each target offers multiple idiomatic Unit/Headless UI & E2E framework options plus visual/tree diff tooling.
 */
export const TARGET_TESTING_CATALOG: Record<string, TargetTestingProfile> = {
  // 1. Formal Verification
  lean: {
    targetId: 'lean',
    label: 'Lean 4 Formal Spec',
    category: 'formal',
    language: 'Lean 4',
    docsSlug: 'testing-lean',
    unitFrameworks: [
      fw('lean4-theorem', 'Lean 4 Kernel Theorems & #eval', 'lake test', 'elan default leanprover/lean4:stable', 'Machine-checked invariant preservation proofs + #eval unit assertions'),
      fw('plausible-pbt', 'Lean 4 Plausible (Property-Based)', 'lake exe plausible-tests', 'lake update plausible', 'QuickCheck-style randomized property testing inside Lean 4')
    ],
    e2eFrameworks: [
      fw('lake-eval-e2e', 'Lake Executable Transition Trace E2E', 'lake exe e2e_trace_runner', 'lake build', 'Deterministic end-to-end state-machine trace verification compiled via Lake')
    ],
    visualDiffTools: ['Logic Tree Proof Status Diff', 'Deterministic JSON Transition Trace Diff'],
    headlessDriver: 'Lean 4 Kernel + #eval Headless State Reducer',
    ciRunnerOs: 'ubuntu-latest'
  },

  // 2. Web & Rich Media (9)
  html: {
    targetId: 'html',
    label: 'Standalone HTML5',
    category: 'web',
    language: 'HTML5 / TypeScript',
    docsSlug: 'testing-html',
    unitFrameworks: [
      fw('vitest-jsdom', 'Vitest + jsdom', 'npx vitest run', 'npm i -D vitest jsdom', 'Fast ESM headless DOM & ViewModel unit testing'),
      fw('node-test', 'Node.js Built-in Test Runner', 'node --test tests/unit/*.test.mjs', 'node -v', 'Zero-dependency native Node 20+ test runner'),
      fw('jest-jsdom', 'Jest + jsdom', 'npx jest', 'npm i -D jest jest-environment-jsdom', 'Enterprise JS test runner with inline snapshots')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright (Chromium/Firefox/WebKit)', 'npx playwright test', 'npm i -D @playwright/test && npx playwright install', 'Cross-browser E2E, Trace Viewer, toHaveScreenshot() & mobile emulation'),
      fw('cypress', 'Cypress E2E & Component Runner', 'npx cypress run', 'npm i -D cypress', 'Interactive time-travel E2E runner with visual snapshots')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'Pixelmatch RGBA Diff', 'DOM & Logic Tree JSON Snapshot'],
    headlessDriver: 'Playwright Headless Chromium + jsdom',
    ciRunnerOs: 'ubuntu-latest'
  },
  vanilla_js: {
    targetId: 'vanilla_js',
    label: 'Plain JavaScript / HTML (Vanilla ES2022 + CSS)',
    category: 'web',
    language: 'JavaScript (ES2022)',
    docsSlug: 'testing-vanilla-js',
    unitFrameworks: [
      fw('vitest-jsdom', 'Vitest + happy-dom', 'npx vitest run', 'npm i -D vitest happy-dom', 'Zero-config ES2022 module & DOM headless runner'),
      fw('node-test', 'Node.js Built-in node:test', 'node --test', 'node -v', 'Zero-dependency native Node.js test harness'),
      fw('jest-jsdom', 'Jest + jsdom', 'npx jest', 'npm i -D jest jest-environment-jsdom', 'Classic Jest unit & DOM snapshot suite')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright E2E + Visual Diff', 'npx playwright test', 'npm i -D @playwright/test', 'Headless Chromium/WebKit E2E with Desktop + Mobile visual regression'),
      fw('cypress', 'Cypress E2E', 'npx cypress run', 'npm i -D cypress', 'Live interactive DOM automation and network stubbing')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'DOM Tree Snapshot Diff', 'Logic Tree JSON Diff'],
    headlessDriver: 'happy-dom / jsdom + Playwright Headless',
    ciRunnerOs: 'ubuntu-latest'
  },
  react: {
    targetId: 'react',
    label: 'React + TypeScript (Vite)',
    category: 'web',
    language: 'TypeScript / TSX',
    docsSlug: 'testing-react',
    unitFrameworks: [
      fw('vitest-rtl', 'Vitest + React Testing Library', 'npx vitest run', 'npm i -D vitest @testing-library/react @testing-library/user-event jsdom', 'Vite-native headless component, ARIA locator & ViewModel testing'),
      fw('jest-rtl', 'Jest + React Testing Library', 'npx jest', 'npm i -D jest ts-jest @testing-library/react jest-environment-jsdom', 'Jest + RTL unit, snapshot & coverage suite'),
      fw('storybook-test', 'Storybook Test Runner + Play Functions', 'npx test-storybook', 'npm i -D @storybook/test @storybook/test-runner', 'Component stories with interactive play() assertions & Chromatic visual diffs')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright E2E + Visual Snapshots', 'npx playwright test', 'npm i -D @playwright/test && npx playwright install', 'Multi-browser E2E, Trace Viewer, pixel diffs & accessibility scans'),
      fw('cypress', 'Cypress E2E & Component Testing', 'npx cypress run', 'npm i -D cypress', 'Time-travel E2E automation with automatic retries'),
      fw('webdriverio', 'WebdriverIO (W3C WebDriver)', 'npx wdio run wdio.conf.ts', 'npm i -D @wdio/cli @wdio/local-runner', 'W3C BiDi & WebDriver cross-browser E2E suite')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'Chromatic / Storybook Visual Diff', 'React UI & Logic Tree Diff'],
    headlessDriver: 'React Testing Library + jsdom / Playwright Chromium',
    ciRunnerOs: 'ubuntu-latest'
  },
  vue: {
    targetId: 'vue',
    label: 'Vue.js 3 (Composition / Options · Pinia)',
    category: 'web',
    language: 'TypeScript / Vue SFC',
    docsSlug: 'testing-vue',
    unitFrameworks: [
      fw('vitest-vtu', 'Vitest + @vue/test-utils', 'npx vitest run', 'npm i -D vitest @vue/test-utils jsdom', 'Official Vue 3 SFC mount() & Pinia store testing'),
      fw('jest-vtu', 'Jest + @vue/test-utils + Testing Library', 'npx jest', 'npm i -D jest @vue/vue3-jest @testing-library/vue', 'Jest-powered Vue component & store assertions')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright E2E + Visual Diff', 'npx playwright test', 'npm i -D @playwright/test', 'Full Vite + Vue 3 browser E2E & visual snapshot diffing'),
      fw('cypress', 'Cypress E2E + Vue Component Runner', 'npx cypress run', 'npm i -D cypress', 'Interactive Vue 3 E2E & component runner')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'Vue Wrapper HTML Snapshot', 'Pinia State Tree Diff'],
    headlessDriver: '@vue/test-utils mount() + Playwright',
    ciRunnerOs: 'ubuntu-latest'
  },
  angular: {
    targetId: 'angular',
    label: 'Angular 19 (Standalone · Signals / RxJS)',
    category: 'web',
    language: 'TypeScript / Angular',
    docsSlug: 'testing-angular',
    unitFrameworks: [
      fw('vitest-analog', 'Vitest + Angular TestBed', 'npx vitest run', 'npm i -D vitest @analogjs/vitest-angular jsdom', 'Fast standalone Signal component & service tests'),
      fw('jest-spectator', 'Jest + @ngneat/spectator', 'npx jest', 'npm i -D jest jest-preset-angular @ngneat/spectator', 'Ergonomic Angular TestBed + Signal/RxJS assertions'),
      fw('karma-jasmine', 'Karma + Jasmine (Angular CLI)', 'ng test --watch=false --browsers=ChromeHeadless', 'npm i -D karma jasmine-core', 'Classic Angular CLI headless Chrome test runner')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright E2E (ng e2e)', 'npx playwright test', 'npm i -D @playwright/test', 'Modern Angular E2E, visual diffs & trace viewer'),
      fw('cypress', 'Cypress E2E (@cypress/schematic)', 'npx cypress run', 'npm i -D cypress', 'Angular CLI integrated Cypress E2E runner')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'Angular Component Harness Tree Diff', 'Signal State Diff'],
    headlessDriver: 'Angular TestBed + Component Harness + Playwright',
    ciRunnerOs: 'ubuntu-latest'
  },
  svelte: {
    targetId: 'svelte',
    label: 'Svelte 5 (Runes $state/$derived · SvelteKit)',
    category: 'web',
    language: 'TypeScript / Svelte 5',
    docsSlug: 'testing-svelte',
    unitFrameworks: [
      fw('vitest-svelte-tl', 'Vitest + @testing-library/svelte', 'npx vitest run', 'npm i -D vitest @testing-library/svelte jsdom', 'Svelte 5 Runes ($state/$derived) component & store testing'),
      fw('jest-svelte', 'Jest + svelte-jester', 'npx jest', 'npm i -D jest svelte-jester @testing-library/svelte', 'Jest runner for Svelte components')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright (SvelteKit Official E2E)', 'npx playwright test', 'npm i -D @playwright/test', 'Official SvelteKit E2E + visual snapshot testing'),
      fw('cypress', 'Cypress E2E', 'npx cypress run', 'npm i -D cypress', 'Interactive SvelteKit browser E2E runner')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'Svelte DOM Tree Diff', 'Runes Logic Tree Diff'],
    headlessDriver: '@testing-library/svelte + Playwright',
    ciRunnerOs: 'ubuntu-latest'
  },
  solid: {
    targetId: 'solid',
    label: 'Solid (SolidJS 1.9 Fine-Grained Signals)',
    category: 'web',
    language: 'TypeScript / Solid JSX',
    docsSlug: 'testing-solid',
    unitFrameworks: [
      fw('vitest-solid-tl', 'Vitest + @solidjs/testing-library', 'npx vitest run', 'npm i -D vitest @solidjs/testing-library jsdom', 'Fine-grained createSignal/createMemo & DOM reactivity tests'),
      fw('jest-solid', 'Jest + solid-jest', 'npx jest', 'npm i -D jest solid-jest @solidjs/testing-library', 'Jest-compatible Solid component test runner')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright E2E + Visual Diff', 'npx playwright test', 'npm i -D @playwright/test', 'Cross-browser E2E + pixel regression for Solid Vite apps'),
      fw('cypress', 'Cypress E2E', 'npx cypress run', 'npm i -D cypress', 'Cypress time-travel E2E automation')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'Solid DOM Snapshot', 'Signal Graph Logic Diff'],
    headlessDriver: '@solidjs/testing-library + Playwright',
    ciRunnerOs: 'ubuntu-latest'
  },
  nextjs: {
    targetId: 'nextjs',
    label: 'Next.js 15 (App Router · Server Actions)',
    category: 'web',
    language: 'TypeScript / TSX',
    docsSlug: 'testing-nextjs',
    unitFrameworks: [
      fw('vitest-rtl', 'Vitest + React Testing Library', 'npx vitest run', 'npm i -D vitest @testing-library/react @vitejs/plugin-react jsdom', 'Fast Next.js App Router client/server action unit & UI tests'),
      fw('jest-rtl', 'Jest (next/jest) + RTL', 'npx jest', 'npm i -D jest @testing-library/react jest-environment-jsdom', 'Official Next.js SWC Jest preset')
    ],
    e2eFrameworks: [
      fw('playwright', 'Playwright E2E (Next.js Official)', 'npx playwright test', 'npm i -D @playwright/test', 'Full-stack SSR + Server Actions E2E & visual snapshot testing'),
      fw('cypress', 'Cypress E2E', 'npx cypress run', 'npm i -D cypress', 'Next.js App Router E2E & component suite')
    ],
    visualDiffTools: ['Playwright toHaveScreenshot()', 'SSR Hydration Tree Diff', 'ViewModel Logic Diff'],
    headlessDriver: 'RTL + Playwright Full-Stack Next.js Server',
    ciRunnerOs: 'ubuntu-latest'
  },
  flash: {
    targetId: 'flash',
    label: 'Adobe Flash (ActionScript 3.0 / Flex MXML)',
    category: 'web',
    language: 'ActionScript 3.0',
    docsSlug: 'testing-flash',
    unitFrameworks: [
      fw('flexunit4', 'FlexUnit 4 (Apache Flex / AIR)', 'mxmlc tests/TestRunner.mxml && adl TestRunner-app.xml', 'apache-flex-sdk / air-sdk', 'Standard AS3/MXML `[Test]` annotation unit & Flex UI suite'),
      fw('asunit', 'ASUnit 4', 'mxmlc tests/ASUnitRunner.as', 'asunit4.swc', 'Lightweight pure ActionScript 3 unit test runner')
    ],
    e2eFrameworks: [
      fw('ruffle-playwright', 'Ruffle WASM + Playwright E2E', 'npx playwright test tests/e2e/ruffle.spec.ts', 'npm i -D @playwright/test @ruffle-rs/ruffle', 'Runs compiled .swf headlessly inside Ruffle WASM with Playwright visual diff'),
      fw('air-headless', 'Adobe AIR Headless Test Harness', 'adl -nodebug TestE2E-app.xml', 'air-sdk', 'Native AIR DisplayList automation runner')
    ],
    visualDiffTools: ['Ruffle Canvas Playwright Screenshot Diff', 'AS3 DisplayList Tree Dump'],
    headlessDriver: 'Ruffle WASM + Playwright / FlexUnit 4',
    ciRunnerOs: 'ubuntu-latest'
  },

  // 3. Mobile Platforms (7)
  flutter: {
    targetId: 'flutter',
    label: 'Flutter (Dart 3 · Material 3 & Cupertino)',
    category: 'mobile',
    language: 'Dart 3',
    docsSlug: 'testing-flutter',
    unitFrameworks: [
      fw('flutter_test', 'flutter_test (Unit + Headless Widget + Goldens)', 'flutter test', 'flutter pub get', 'Official Flutter unit, WidgetTester pumpAndSettle(), and matchesGoldenFile()'),
      fw('golden_toolkit', 'flutter_test + golden_toolkit / Alchemist', 'flutter test --update-goldens', 'flutter pub add --dev alchemist', 'Multi-device dark/light visual golden matrix diffing')
    ],
    e2eFrameworks: [
      fw('integration_test', 'Flutter integration_test', 'flutter test integration_test', 'flutter pub add --dev integration_test', 'Official cross-platform iOS/Android/Desktop/Web E2E driver'),
      fw('patrol', 'Patrol (Native OS + Flutter E2E)', 'patrol test', 'dart pub global activate patrol_cli', 'Native permissions, WebViews & Flutter widget E2E'),
      fw('maestro', 'Maestro Mobile UI Flows', 'maestro test .maestro/', 'curl -Ls https://get.maestro.mobile.dev | bash', 'Declarative YAML cross-platform mobile E2E flows')
    ],
    visualDiffTools: ['matchesGoldenFile() Pixel Diff', 'Alchemist Multi-Theme Golden Matrix', 'Flutter Element/Widget Tree Diff'],
    headlessDriver: 'WidgetTester Headless Skia/Impeller Test Binding',
    ciRunnerOs: 'ubuntu-latest'
  },
  react_native: {
    targetId: 'react_native',
    label: 'React Native (TypeScript / Expo)',
    category: 'mobile',
    language: 'TypeScript / TSX',
    docsSlug: 'testing-react-native',
    unitFrameworks: [
      fw('jest-rntl', 'Jest + React Native Testing Library', 'npx jest', 'npm i -D jest @testing-library/react-native jest-expo', 'Official RN/Expo headless component tree & fireEvent testing'),
      fw('vitest-rntl', 'Vitest + ViewModel Pure Suite', 'npx vitest run', 'npm i -D vitest', 'Ultra-fast pure ViewModel, invariant & fuzz verification')
    ],
    e2eFrameworks: [
      fw('detox', 'Detox Gray-Box Mobile E2E', 'npx detox test --configuration ios.sim.release', 'npm i -D detox', 'Synchronized iOS/Android simulator E2E with zero flakiness'),
      fw('maestro', 'Maestro Mobile Flows', 'maestro test .maestro/', 'brew install maestro', 'Declarative YAML iOS/Android E2E flows with visual screenshots'),
      fw('appium', 'Appium 2 (WebDriverIO)', 'npx wdio run wdio.mobile.conf.ts', 'npm i -D appium @wdio/cli', 'Cross-device real hardware & cloud farm E2E')
    ],
    visualDiffTools: ['RNTL JSON Tree Snapshot Diff', 'Detox / Maestro Screenshot Diff', 'ViewModel Logic Diff'],
    headlessDriver: 'React Native Testing Library + Detox / Maestro',
    ciRunnerOs: 'macos-latest'
  },
  android_java: {
    targetId: 'android_java',
    label: 'Android (Java · Views & XML)',
    category: 'mobile',
    language: 'Java',
    docsSlug: 'testing-android-java',
    unitFrameworks: [
      fw('junit5-robolectric', 'JUnit 5 + Robolectric (Headless Android)', './gradlew testDebugUnitTest', './gradlew dependencies', 'JVM headless Android Activity/View inflation without emulator'),
      fw('junit4-mockito', 'JUnit 4 + Mockito', './gradlew test', './gradlew dependencies', 'Classic Android ViewModel & Repository unit testing')
    ],
    e2eFrameworks: [
      fw('espresso', 'AndroidX Espresso Instrumentation E2E', './gradlew connectedDebugAndroidTest', 'androidTestImplementation androidx.test.espresso:espresso-core', 'Official Android UI instrumentation & ViewHierarchy assertions'),
      fw('maestro', 'Maestro Android Flows', 'maestro test .maestro/', 'curl -Ls https://get.maestro.mobile.dev | bash', 'Fast declarative Android E2E journeys'),
      fw('uiautomator', 'UI Automator 2', './gradlew connectedAndroidTest', 'androidx.test.uiautomator', 'Cross-app system-level Android automation')
    ],
    visualDiffTools: ['Paparazzi / Roborazzi Headless Screenshot Diff', 'Android View Hierarchy XML Diff'],
    headlessDriver: 'Robolectric JVM Android Sandbox + Roborazzi',
    ciRunnerOs: 'ubuntu-latest'
  },
  android_kotlin: {
    targetId: 'android_kotlin',
    label: 'Android with Kotlin (Jetpack Compose)',
    category: 'mobile',
    language: 'Kotlin',
    docsSlug: 'testing-android-kotlin',
    unitFrameworks: [
      fw('junit5-compose', 'JUnit 5 + Compose UI Test + Robolectric', './gradlew testDebugUnitTest', './gradlew dependencies', 'Headless createComposeRule() semantic tree & ViewModel StateFlow testing'),
      fw('kotest-compose', 'Kotest + Turbine + Paparazzi', './gradlew verifyPaparazziDebug', 'app.cash.paparazzi', 'Property-based Kotest + JVM Compose screenshot golden diffs')
    ],
    e2eFrameworks: [
      fw('espresso-compose', 'Compose AndroidTest + Espresso', './gradlew connectedDebugAndroidTest', 'androidx.compose.ui:ui-test-junit4', 'Device/emulator Jetpack Compose semantics E2E'),
      fw('maestro', 'Maestro Android E2E', 'maestro test .maestro/', 'curl -Ls https://get.maestro.mobile.dev | bash', 'Declarative YAML E2E flows across Android screens')
    ],
    visualDiffTools: ['Paparazzi / Roborazzi Golden Diff', 'Compose Semantics Tree Dump Diff'],
    headlessDriver: 'Robolectric + ComposeTestRule + Paparazzi',
    ciRunnerOs: 'ubuntu-latest'
  },
  ios_uikit: {
    targetId: 'ios_uikit',
    label: 'iOS (UIKit · Swift / Objective-C)',
    category: 'mobile',
    language: 'Swift / Objective-C',
    docsSlug: 'testing-ios-uikit',
    unitFrameworks: [
      fw('xctest', 'XCTest (Unit + UIViewController Headless)', 'swift test', 'xcodebuild -version', 'Native Apple XCTest for UIKit controllers & ViewModel transitions'),
      fw('swift-testing', 'Swift Testing (@Test / #expect) + SnapshotTesting', 'swift test', 'swift package resolve', 'Modern Swift 6 Testing + Point-Free SnapshotTesting')
    ],
    e2eFrameworks: [
      fw('xcuitest', 'XCUITest (Apple Native UI E2E)', 'xcodebuild test -scheme AppUITests', 'xcode-select --install', 'Official iOS Simulator accessibility-driven UI E2E & screenshot attachments'),
      fw('maestro', 'Maestro iOS Simulator E2E', 'maestro test .maestro/', 'brew install maestro', 'Declarative YAML iOS E2E automation')
    ],
    visualDiffTools: ['swift-snapshot-testing Image/RecursiveDescription Diff', 'XCTAttachment Visual Diff'],
    headlessDriver: 'XCTest UIWindow Loader + Point-Free SnapshotTesting',
    ciRunnerOs: 'macos-latest'
  },
  swiftui: {
    targetId: 'swiftui',
    label: 'iOS & macOS with SwiftUI (Swift 6)',
    category: 'mobile',
    language: 'Swift 6',
    docsSlug: 'testing-swiftui',
    unitFrameworks: [
      fw('swift-testing', 'Swift Testing (@Test / #expect)', 'swift test', 'swift package resolve', 'Modern Swift 6 native concurrency-safe ViewModel & invariant suite'),
      fw('xctest-viewinspector', 'XCTest + ViewInspector + SnapshotTesting', 'swift test', 'swift package resolve', 'Inspects SwiftUI View hierarchies headlessly with image goldens')
    ],
    e2eFrameworks: [
      fw('xcuitest', 'XCUITest (iOS & macOS E2E)', 'xcodebuild test -scheme AppUITests', 'xcode-select --install', 'Full iOS/macOS accessibility E2E, dark/light visual diffs & performance metrics'),
      fw('maestro', 'Maestro iOS E2E Flows', 'maestro test .maestro/', 'brew install maestro', 'YAML cross-screen iOS E2E flows')
    ],
    visualDiffTools: ['swift-snapshot-testing (PNG + SwiftUI Hierarchy Dump)', 'XCTAttachment Screenshot Diff'],
    headlessDriver: 'Swift Testing + ViewInspector + NSHostingView/UIHostingController',
    ciRunnerOs: 'macos-latest'
  },
  windows_phone: {
    targetId: 'windows_phone',
    label: 'Windows Phone (Silverlight / UWP XAML · C# / VB.NET)',
    category: 'mobile',
    language: 'C# / VB.NET',
    docsSlug: 'testing-windows-phone',
    unitFrameworks: [
      fw('mstest', 'MSTest (Microsoft UWP/WP Standard)', 'dotnet test', 'dotnet restore', 'Official Visual Studio MSTest framework for C#/VB.NET ViewModels'),
      fw('xunit', 'xUnit + Verify.Xunit', 'dotnet test', 'dotnet restore', 'Modern xUnit + snapshot approval testing')
    ],
    e2eFrameworks: [
      fw('winappdriver', 'WinAppDriver (Appium Windows)', 'dotnet test --filter Category=E2E', 'choco install winappdriver', 'W3C WebDriver UI Automation for UWP/Windows Phone XAML'),
      fw('flaui', 'FlaUI (UIAutomation3)', 'dotnet test --filter Category=E2E', 'dotnet add package FlaUI.UIA3', 'Direct .NET UIA3 desktop/UWP visual tree automation')
    ],
    visualDiffTools: ['Verify.Xunit Visual Tree Snapshot', 'WinAppDriver Screenshot Diff'],
    headlessDriver: 'Headless ViewModel + XAML VisualTree Snapshotter',
    ciRunnerOs: 'windows-latest'
  },

  // 4. Microsoft / .NET (5)
  uno_reactor: {
    targetId: 'uno_reactor',
    label: 'Uno Platform 7 (Reactor / MVVM + XAML · C# / VB.NET)',
    category: 'dotnet',
    language: 'C# / VB.NET',
    docsSlug: 'testing-uno-reactor',
    unitFrameworks: [
      fw('xunit', 'xUnit + Uno.UITest.Runtime + Verify', 'dotnet test', 'dotnet restore', 'Fast xUnit ViewModel, MVU Reactor & Verify snapshot testing'),
      fw('nunit', 'NUnit 4 + FluentAssertions', 'dotnet test', 'dotnet restore', 'NUnit parameterized test cases & invariant verification'),
      fw('mstest', 'MSTest v3 (Uno Official)', 'dotnet test', 'dotnet restore', 'Microsoft MSTest v3 with Uno Platform Runtime Tests')
    ],
    e2eFrameworks: [
      fw('uno-uitest', 'Uno.UITest (Appium + Playwright WASM)', 'dotnet test --filter Category=E2E', 'dotnet add package Uno.UITest.Helpers', 'Official cross-platform Uno E2E for WASM, Skia Desktop, iOS & Android'),
      fw('playwright-wasm', 'Playwright (Uno WebAssembly Target)', 'npx playwright test', 'npm i -D @playwright/test', 'Headless browser E2E & pixel diff against Uno WASM output')
    ],
    visualDiffTools: ['Verify.Xunit Visual/Logic Snapshot', 'Uno.UITest Screenshot Compare', 'Playwright WASM Pixel Diff'],
    headlessDriver: 'Uno Skia Headless Renderer + xUnit/MSTest',
    ciRunnerOs: 'ubuntu-latest'
  },
  winui: {
    targetId: 'winui',
    label: 'WinUI 3 (Windows App SDK · C# / VB.NET)',
    category: 'dotnet',
    language: 'C# / VB.NET',
    docsSlug: 'testing-winui',
    unitFrameworks: [
      fw('mstest', 'MSTest v3 (Windows App SDK)', 'dotnet test', 'dotnet restore', 'Official WinUI 3 `[UITestMethod]` & ViewModel unit tests'),
      fw('xunit', 'xUnit + Verify.Xunit', 'dotnet test', 'dotnet restore', 'Cross-platform ViewModel, invariant & snapshot diff suite'),
      fw('nunit', 'NUnit 4', 'dotnet test', 'dotnet restore', 'Rich constraint-based NUnit suite')
    ],
    e2eFrameworks: [
      fw('flaui', 'FlaUI (UIA3 Windows Automation)', 'dotnet test --filter Category=E2E', 'dotnet add package FlaUI.UIA3', 'High-speed .NET UIAutomation3 desktop E2E + bitmap screenshot diff'),
      fw('winappdriver', 'WinAppDriver (Appium)', 'dotnet test --filter Category=E2E', 'choco install winappdriver', 'W3C WebDriver automation for WinUI 3 packaged apps')
    ],
    visualDiffTools: ['Verify.Xunit + FlaUI Capture Bitmap Diff', 'UIA3 Visual Tree Snapshot'],
    headlessDriver: 'WinUI ViewModel Harness + FlaUI UIA3',
    ciRunnerOs: 'windows-latest'
  },
  wpf: {
    targetId: 'wpf',
    label: 'WPF (.NET Desktop XAML · C# / VB.NET)',
    category: 'dotnet',
    language: 'C# / VB.NET',
    docsSlug: 'testing-wpf',
    unitFrameworks: [
      fw('xunit', 'xUnit + StaFact + Verify.Wpf', 'dotnet test', 'dotnet restore', 'STA-thread WPF Window/Control headless rendering & Verify PNG goldens'),
      fw('nunit', 'NUnit 4 ([Apartment(ApartmentState.STA)])', 'dotnet test', 'dotnet restore', 'NUnit STA WPF UI & ViewModel suite'),
      fw('mstest', 'MSTest v3', 'dotnet test', 'dotnet restore', 'Visual Studio native MSTest suite')
    ],
    e2eFrameworks: [
      fw('flaui', 'FlaUI (UIA3 Desktop E2E)', 'dotnet test --filter Category=E2E', 'dotnet add package FlaUI.UIA3', 'Full WPF AutomationPeer traversal, clicks & visual diff captures'),
      fw('winappdriver', 'WinAppDriver (Appium)', 'dotnet test --filter Category=E2E', 'choco install winappdriver', 'Appium W3C WebDriver WPF E2E')
    ],
    visualDiffTools: ['Verify.Wpf RenderTargetBitmap Diff', 'WPF Logical & Visual Tree Diff'],
    headlessDriver: 'WPF STA RenderTargetBitmap + FlaUI UIA3',
    ciRunnerOs: 'windows-latest'
  },
  winforms: {
    targetId: 'winforms',
    label: 'Windows Forms (.NET · C# / VB.NET)',
    category: 'dotnet',
    language: 'C# / VB.NET',
    docsSlug: 'testing-winforms',
    unitFrameworks: [
      fw('xunit', 'xUnit + Verify.WinForms', 'dotnet test', 'dotnet restore', 'WinForms Control.DrawToBitmap() visual snapshots & ViewModel unit tests'),
      fw('nunit', 'NUnit 4', 'dotnet test', 'dotnet restore', 'NUnit WinForms STA controller & event tests'),
      fw('mstest', 'MSTest v3', 'dotnet test', 'dotnet restore', 'Microsoft MSTest suite for C#/VB.NET WinForms')
    ],
    e2eFrameworks: [
      fw('flaui', 'FlaUI (UIA2/UIA3)', 'dotnet test --filter Category=E2E', 'dotnet add package FlaUI.UIA3', 'Direct WinForms Control handle automation & screenshot diff'),
      fw('winappdriver', 'WinAppDriver', 'dotnet test --filter Category=E2E', 'choco install winappdriver', 'W3C WebDriver Windows desktop E2E')
    ],
    visualDiffTools: ['Verify.WinForms Control.DrawToBitmap Diff', 'WinForms Control Tree Diff'],
    headlessDriver: 'WinForms Form STA + DrawToBitmap + FlaUI',
    ciRunnerOs: 'windows-latest'
  },
  maui: {
    targetId: 'maui',
    label: '.NET MAUI (Cross-Platform · C# / VB.NET)',
    category: 'dotnet',
    language: 'C# / VB.NET',
    docsSlug: 'testing-maui',
    unitFrameworks: [
      fw('xunit', 'xUnit + Verify.Xunit', 'dotnet test', 'dotnet restore', 'Cross-platform MAUI ViewModel, BindingContext & invariant verification'),
      fw('nunit', 'NUnit 4 + Moq', 'dotnet test', 'dotnet restore', 'NUnit suite with DI service mocking'),
      fw('mstest', 'MSTest v3', 'dotnet test', 'dotnet restore', 'Visual Studio MSTest suite')
    ],
    e2eFrameworks: [
      fw('appium-maui', 'Appium 2 (.NET MAUI Official UITest)', 'dotnet test --filter Category=E2E', 'dotnet add package Appium.WebDriver', 'Official MAUI multi-platform E2E for Android, iOS, macOS & Windows'),
      fw('maestro', 'Maestro Mobile Flows', 'maestro test .maestro/', 'brew install maestro', 'Declarative YAML iOS/Android E2E flows')
    ],
    visualDiffTools: ['Verify.Xunit Visual/Logic Snapshot', 'Appium Cross-Platform Screenshot Diff'],
    headlessDriver: 'MAUI Headless Handler Stub + Appium 2',
    ciRunnerOs: 'ubuntu-latest'
  },

  // 5. Native OS & Desktop UI (12)
  ferroui: {
    targetId: 'ferroui',
    label: 'FerroUI (Rust — rsx! / Builder / MVVM + XAML)',
    category: 'native',
    language: 'Rust',
    docsSlug: 'testing-ferroui',
    unitFrameworks: [
      fw('cargo-test-insta', 'cargo test + insta Snapshots + proptest', 'cargo test', 'cargo fetch', 'Idiomatic Rust unit, property-based fuzzing & insta UI/Logic tree snapshot diffs'),
      fw('cargo-nextest', 'cargo nextest', 'cargo nextest run', 'cargo install cargo-nextest', 'High-speed parallel Rust test runner with JUnit XML output')
    ],
    e2eFrameworks: [
      fw('ferroui-headless-e2e', 'FerroUI Headless AccessKit E2E', 'cargo test --test e2e_automation', 'cargo build --tests', 'Headless Rust event-loop, AccessKit semantic tree & raster diff E2E')
    ],
    visualDiffTools: ['insta Structural/SVG Snapshot Diff', 'Headless Framebuffer RGBA Diff'],
    headlessDriver: 'FerroUI Headless Backend + AccessKit + insta',
    ciRunnerOs: 'ubuntu-latest'
  },
  osprey: {
    targetId: 'osprey',
    label: 'Osprey (LLVM Functional · Effects & WASM)',
    category: 'native',
    language: 'Osprey / LLVM / WASM',
    docsSlug: 'testing-osprey',
    unitFrameworks: [
      fw('osprey-test', 'Osprey Native Test Runner', 'osprey test tests/', 'osprey --version', 'Algebraic effect handler mocking & pure functional invariant checks'),
      fw('vitest-wasm', 'Vitest + Osprey WASM Host', 'npx vitest run', 'npm i -D vitest', 'Tests compiled Osprey WebAssembly exports directly in Node/Browser')
    ],
    e2eFrameworks: [
      fw('playwright-wasm', 'Playwright WASM E2E + Visual Diff', 'npx playwright test', 'npm i -D @playwright/test', 'Runs Osprey WASM UI build in headless browser with visual regression')
    ],
    visualDiffTools: ['Playwright WASM Screenshot Diff', 'Osprey Algebraic Effect Trace Diff'],
    headlessDriver: 'Osprey Pure Effect Interpreter + Playwright WASM',
    ciRunnerOs: 'ubuntu-latest'
  },
  win32: {
    targetId: 'win32',
    label: 'Win32 API (Pure C / C++)',
    category: 'native',
    language: 'C / C++',
    docsSlug: 'testing-win32',
    unitFrameworks: [
      fw('googletest', 'GoogleTest + CTest', 'ctest --test-dir build --output-on-failure', 'cmake -B build', 'Industry-standard C++ GoogleTest suite for Win32 state & WndProc handlers'),
      fw('catch2', 'Catch2 v3 (BDD SCENARIO)', 'ctest --test-dir build --output-on-failure', 'cmake -B build -DUSE_CATCH2=ON', 'Expressive BDD GIVEN/WHEN/THEN C++20 tests')
    ],
    e2eFrameworks: [
      fw('flaui-win32', 'FlaUI UIA3 (HWND Automation)', 'dotnet test tests/e2e/Win32E2E.csproj', 'dotnet restore', 'Drives native Win32 HWND controls via UIAutomation3 with bitmap diff'),
      fw('winappdriver', 'WinAppDriver (Appium)', 'pytest tests/e2e/test_win32_e2e.py', 'pip install Appium-Python-Client', 'W3C WebDriver automation for classic Win32 windows')
    ],
    visualDiffTools: ['Win32 PrintWindow BMP Pixel Diff', 'HWND Control Hierarchy JSON Diff'],
    headlessDriver: 'Win32 Message-Pump Harness + FlaUI UIA3',
    ciRunnerOs: 'windows-latest'
  },
  mfc: {
    targetId: 'mfc',
    label: 'MFC (Microsoft Foundation Classes C++)',
    category: 'native',
    language: 'C++ (MFC)',
    docsSlug: 'testing-mfc',
    unitFrameworks: [
      fw('googletest', 'GoogleTest + CTest', 'ctest --test-dir build --output-on-failure', 'cmake -B build', 'C++ GoogleTest for CDocument/ViewModel logic & command routing'),
      fw('mstest-cpp', 'Microsoft CppUnitTestFramework', 'vstest.console.exe MfcTests.dll', 'Visual Studio C++ Workload', 'Native Visual Studio C++ unit testing for MFC dialogs')
    ],
    e2eFrameworks: [
      fw('flaui-mfc', 'FlaUI UIA3 (MFC Dialog E2E)', 'dotnet test tests/e2e/MfcE2E.csproj', 'dotnet restore', 'Automates MFC CDialog/CWnd controls and verifies visual captures'),
      fw('winappdriver', 'WinAppDriver', 'pytest tests/e2e/test_mfc_e2e.py', 'pip install Appium-Python-Client', 'Cross-tool W3C automation for MFC desktop apps')
    ],
    visualDiffTools: ['CWnd DC Capture Pixel Diff', 'MFC Control Tree Snapshot'],
    headlessDriver: 'MFC ViewModel Harness + FlaUI UIA3',
    ciRunnerOs: 'windows-latest'
  },
  vb6: {
    targetId: 'vb6',
    label: 'Visual Basic 6.0 (VB6 Classic)',
    category: 'native',
    language: 'Visual Basic 6.0',
    docsSlug: 'testing-vb6',
    unitFrameworks: [
      fw('vbunit', 'VBUnit3 / Pure VB6 Assert Harness', 'cscript //nologo tests/run_vb6_tests.vbs', 'VB6 / twinBASIC', 'Zero-dependency VB6 assertion module verifying state, actions & bounds'),
      fw('rubberduck', 'Rubberduck Unit Testing', 'Run via Rubberduck Test Explorer', 'Rubberduck Add-in', 'IDE-integrated VB6/VBA `[TestMethod]` suite')
    ],
    e2eFrameworks: [
      fw('winappdriver-vb6', 'WinAppDriver + PowerShell UIA E2E', 'pwsh tests/e2e/run_vb6_e2e.ps1', 'choco install winappdriver', 'Automates compiled VB6 ThunderRT6FormDC windows via UIAutomation'),
      fw('autoit-e2e', 'AutoIt / FlaUI Desktop E2E', 'AutoIt3.exe tests/e2e/vb6_e2e.au3', 'choco install autoit', 'Classic Win32/VB6 GUI interaction & window screenshot verification')
    ],
    visualDiffTools: ['VB6 Form Screenshot Diff (PowerShell System.Drawing)', 'Form Controls Tree Dump'],
    headlessDriver: 'VB6 Headless Logic Module + UIA E2E',
    ciRunnerOs: 'windows-latest'
  },
  delphi: {
    targetId: 'delphi',
    label: 'Delphi / Object Pascal (VCL · FMX · Lazarus)',
    category: 'native',
    language: 'Object Pascal',
    docsSlug: 'testing-delphi',
    unitFrameworks: [
      fw('dunitx', 'DUnitX (Delphi Official + NUnit XML)', './Tests/AppTests.exe --xml:junit.xml', 'RAD Studio / DUnitX', 'Attribute-based `[TestFixture]` & `[Test]` suite with CI XML output'),
      fw('fpcunit', 'FPCUnit (Free Pascal / Lazarus)', './AppTests --all --format=plain', 'fpc / lazbuild', 'Cross-platform Free Pascal & Lazarus headless unit test runner')
    ],
    e2eFrameworks: [
      fw('dunitx-gui-e2e', 'DUnitX VCL/FMX Headless Form E2E', './Tests/AppUiE2E.exe', 'dcc64 / lazbuild', 'Instantiates TForm headlessly, dispatches Click/OnChange & diffs component trees'),
      fw('flaui-delphi', 'FlaUI / WinAppDriver GUI E2E', 'dotnet test tests/e2e/DelphiE2E.csproj', 'dotnet restore', 'External Windows UIAutomation3 E2E for VCL/FMX executables')
    ],
    visualDiffTools: ['TForm.GetFormImage() Bitmap Diff', 'VCL/FMX Component Tree JSON Diff'],
    headlessDriver: 'DUnitX / FPCUnit + TForm Headless Harness',
    ciRunnerOs: 'ubuntu-latest'
  },
  appkit: {
    targetId: 'appkit',
    label: 'macOS AppKit (Native Cocoa)',
    category: 'native',
    language: 'Swift (AppKit)',
    docsSlug: 'testing-appkit',
    unitFrameworks: [
      fw('swift-testing', 'Swift Testing (@Test / #expect)', 'swift test', 'swift package resolve', 'Native Swift 6 ViewModel, invariant & NSViewController unit tests'),
      fw('xctest', 'XCTest + NSView SnapshotTesting', 'swift test', 'xcodebuild -version', 'Cocoa NSWindow/NSView offscreen bitmap snapshot diffing')
    ],
    e2eFrameworks: [
      fw('xcuitest-macos', 'XCUITest for macOS', 'xcodebuild test -scheme AppMacUITests', 'xcode-select --install', 'Native macOS Accessibility E2E driving menus, buttons & windows')
    ],
    visualDiffTools: ['NSView cacheDisplay(in:to:) PNG Diff', 'NSView Subview Hierarchy Diff'],
    headlessDriver: 'XCTest Offscreen NSWindow + XCUITest macOS',
    ciRunnerOs: 'macos-latest'
  },
  qt: {
    targetId: 'qt',
    label: 'Qt 6 (C++20 / QML & Widgets)',
    category: 'native',
    language: 'C++20 / QML',
    docsSlug: 'testing-qt',
    unitFrameworks: [
      fw('qttest', 'Qt Test (QTestLib + QSignalSpy)', 'QT_QPA_PLATFORM=offscreen ctest --test-dir build --output-on-failure', 'cmake -B build', 'Official Qt 6 offscreen GUI testing with QTest::mouseClick & QImage visual diff'),
      fw('catch2-qt', 'Catch2 v3 + Qt Offscreen', 'QT_QPA_PLATFORM=offscreen ctest --test-dir build', 'cmake -B build -DUSE_CATCH2=ON', 'BDD C++20 tests running under Qt offscreen QPA plugin'),
      fw('googletest-qt', 'GoogleTest + Qt6', 'QT_QPA_PLATFORM=offscreen ctest --test-dir build', 'cmake -B build -DUSE_GTEST=ON', 'GoogleTest assertions with QCoreApplication event loop')
    ],
    e2eFrameworks: [
      fw('qttest-e2e', 'QtTest + QuickTest QML E2E (Offscreen)', 'QT_QPA_PLATFORM=offscreen ./build/app_e2e_tests -o junit.xml,junitxml', 'cmake --build build', 'Full headless Qt Widgets/QML E2E with JUnit XML & QImage pixel diff'),
      fw('squish', 'Qt Squish BDD E2E', 'squishrunner --testsuite tests/e2e/squish', 'Qt Squish', 'Enterprise cross-platform Qt BDD Gherkin GUI automation')
    ],
    visualDiffTools: ['QWidget::grab() / QImage Pixel Diff', 'QObject / QML Item Tree JSON Diff'],
    headlessDriver: 'Qt 6 QT_QPA_PLATFORM=offscreen + QTestLib',
    ciRunnerOs: 'ubuntu-latest'
  },
  gtk: {
    targetId: 'gtk',
    label: 'GTK 4 (Linux GNOME · gtkmm4 / C)',
    category: 'native',
    language: 'C++ / C (GTK 4)',
    docsSlug: 'testing-gtk',
    unitFrameworks: [
      fw('gtest-glib', 'GLib GTest (g_test_*)', 'xvfb-run -a ctest --test-dir build --output-on-failure', 'cmake -B build', 'Native GNOME/GLib test suite with GTK 4 widget realization under Xvfb'),
      fw('catch2-gtkmm', 'Catch2 v3 + gtkmm4', 'xvfb-run -a ctest --test-dir build', 'cmake -B build -DUSE_CATCH2=ON', 'Modern C++20 BDD test suite for gtkmm4 models & signals')
    ],
    e2eFrameworks: [
      fw('xvfb-gtk-e2e', 'Xvfb + GTK 4 Headless Event E2E', 'xvfb-run -a ./build/gtk_e2e_tests', 'sudo apt-get install xvfb', 'Headless Xvfb/Broadway GTK 4 E2E with AT-SPI accessibility tree verification'),
      fw('dogtail', 'Dogtail (AT-SPI Linux Accessibility E2E)', 'xvfb-run -a pytest tests/e2e/test_dogtail.py', 'pip install dogtail pytest', 'Python AT-SPI semantic accessibility E2E for GNOME/GTK apps')
    ],
    visualDiffTools: ['GdkPaintable / GtkWidgetPaintable PNG Diff', 'GTK 4 Widget & AT-SPI Tree Diff'],
    headlessDriver: 'Xvfb / GSK Cairo Offscreen + GLib GTest',
    ciRunnerOs: 'ubuntu-latest'
  },
  x11_motif: {
    targetId: 'x11_motif',
    label: 'Linux Native (X11/Motif & Wayland)',
    category: 'native',
    language: 'C',
    docsSlug: 'testing-x11-motif',
    unitFrameworks: [
      fw('cmocka', 'CMocka (C Unit & Mock Framework)', 'ctest --test-dir build --output-on-failure', 'cmake -B build', 'Pure C unit, mock & JUnit XML reporting for X11/Motif ViewModel state'),
      fw('check-c', 'Check C Unit Testing', 'ctest --test-dir build', 'sudo apt-get install check', 'Fork-isolated C test runner')
    ],
    e2eFrameworks: [
      fw('xvfb-xdotool', 'Xvfb + xdotool + ImageMagick E2E', 'xvfb-run -a bash tests/e2e/x11_e2e.sh', 'sudo apt-get install xvfb xdotool imagemagick', 'Headless X11 virtual framebuffer E2E with xwd/PNG visual diff')
    ],
    visualDiffTools: ['Xvfb xwd + ImageMagick compare Pixel Diff', 'X11 Widget Tree Dump'],
    headlessDriver: 'Xvfb Virtual X11 Display + CMocka + xdotool',
    ciRunnerOs: 'ubuntu-latest'
  },
  fltk: {
    targetId: 'fltk',
    label: 'FLTK 1.4 (Cross-Platform Native C++)',
    category: 'native',
    language: 'C++',
    docsSlug: 'testing-fltk',
    unitFrameworks: [
      fw('catch2', 'Catch2 v3 + CTest', 'xvfb-run -a ctest --test-dir build --output-on-failure', 'cmake -B build', 'Fast C++ Catch2 tests for FLTK ViewModel & widget callbacks'),
      fw('googletest', 'GoogleTest + CTest', 'xvfb-run -a ctest --test-dir build', 'cmake -B build -DUSE_GTEST=ON', 'GoogleTest assertions with JUnit XML output')
    ],
    e2eFrameworks: [
      fw('xvfb-fltk-e2e', 'Xvfb + FLTK Fl::handle() Headless E2E', 'xvfb-run -a ./build/fltk_e2e_tests', 'cmake --build build', 'Synthesizes FL_PUSH/FL_KEYBOARD events and captures Fl_Image_Surface pixel diffs')
    ],
    visualDiffTools: ['Fl_Image_Surface Offscreen RGB Pixel Diff', 'Fl_Group Child Tree Diff'],
    headlessDriver: 'Xvfb + Fl_Image_Surface + Catch2',
    ciRunnerOs: 'ubuntu-latest'
  },
  tcltk: {
    targetId: 'tcltk',
    label: 'Tcl/Tk (Tk 8.6/9.0 · Ttk & Classic)',
    category: 'native',
    language: 'Tcl / Tk',
    docsSlug: 'testing-tcltk',
    unitFrameworks: [
      fw('tcltest', 'tcltest (Built-in Official Tcl/Tk)', 'tclsh tests/all.tcl', 'tclsh -v', 'Zero-dependency official Tcl test framework for ViewModel procs & invariants'),
      fw('tcltest-tk', 'wish + tcltest Headless Tk GUI', 'xvfb-run -a wish tests/all_tk.tcl', 'sudo apt-get install tk xvfb', 'Tests live Tk/Ttk widgets using `event generate` and `winfo` tree introspection')
    ],
    e2eFrameworks: [
      fw('tk-event-e2e', 'Headless Tk `event generate` + Expect E2E', 'xvfb-run -a wish tests/e2e_tk.tcl', 'sudo apt-get install tk xvfb', 'End-to-end Tk GUI automation verifying winfo geometry, labels & invariants')
    ],
    visualDiffTools: ['Tk Photo Image / Xvfb Capture Diff', 'winfo Widget Hierarchy JSON Diff'],
    headlessDriver: 'tclsh + Xvfb wish + tcltest',
    ciRunnerOs: 'ubuntu-latest'
  },

  // 6. Terminal UI / TUI (7)
  ncurses: {
    targetId: 'ncurses',
    label: 'ncurses (C / C++ POSIX Terminal UI)',
    category: 'tui',
    language: 'C / C++',
    docsSlug: 'testing-ncurses',
    unitFrameworks: [
      fw('cmocka-curses', 'CMocka + ncurses newpad() Headless Buffer', 'ctest --test-dir build --output-on-failure', 'cmake -B build', 'Renders into offscreen ncurses PAD buffer and asserts character cells'),
      fw('check-c', 'Check C Framework', 'ctest --test-dir build', 'sudo apt-get install check', 'Isolated C unit suite')
    ],
    e2eFrameworks: [
      fw('pty-expect', 'PTY Expect / Python pexpect E2E', 'pytest tests/e2e/test_pty_e2e.py', 'pip install pytest pexpect pyte', 'Spawns compiled ncurses binary in a real PTY + pyte VT100 screen diff')
    ],
    visualDiffTools: ['pyte VT100 2D Character-Cell Screen Diff', 'ANSI Frame Golden Comparison'],
    headlessDriver: 'ncurses newpad() + PTY + pyte VT100 Emulator',
    ciRunnerOs: 'ubuntu-latest'
  },
  ratatui: {
    targetId: 'ratatui',
    label: 'Ratatui (Rust · Crossterm TUI)',
    category: 'tui',
    language: 'Rust',
    docsSlug: 'testing-ratatui',
    unitFrameworks: [
      fw('cargo-test-testbackend', 'cargo test + Ratatui TestBackend + insta', 'cargo test', 'cargo fetch', 'Official Ratatui TestBackend 2D cell-buffer rendering + insta golden snapshots'),
      fw('cargo-nextest', 'cargo nextest + proptest', 'cargo nextest run', 'cargo install cargo-nextest', 'Parallel Rust runner with property-based fuzzing & JUnit XML')
    ],
    e2eFrameworks: [
      fw('pty-rexpect', 'Rust rexpect / portable-pty E2E', 'cargo test --test pty_e2e', 'cargo build --tests', 'Real pseudo-terminal key-stroke E2E & ANSI frame verification')
    ],
    visualDiffTools: ['Ratatui TestBackend Buffer + insta Snapshot Diff', 'ANSI 24-bit TrueColor Golden Diff'],
    headlessDriver: 'ratatui::backend::TestBackend + insta',
    ciRunnerOs: 'ubuntu-latest'
  },
  bubbletea: {
    targetId: 'bubbletea',
    label: 'Bubble Tea (Go · Charmbracelet TUI)',
    category: 'tui',
    language: 'Go',
    docsSlug: 'testing-bubbletea',
    unitFrameworks: [
      fw('go-test-teatest', 'go test + Charmbracelet teatest', 'go test -v ./...', 'go mod tidy', 'Official Bubble Tea headless Model.Update() + teatest golden output diffing'),
      fw('testify', 'go test + stretchr/testify', 'go test -v -race ./...', 'go get github.com/stretchr/testify', 'Rich Go assertions & race detector verification')
    ],
    e2eFrameworks: [
      fw('teatest-e2e', 'teatest PTY Golden E2E', 'go test -v ./e2e/...', 'go mod tidy', 'Full Bubble Tea tea.Program E2E with key messages & .golden snapshots'),
      fw('vhs-tape', 'Charm VHS Terminal Recording E2E', 'vhs e2e/app.tape', 'go install github.com/charmbracelet/vhs@latest', 'Scripted terminal E2E capturing reproducible GIF/PNG visual frames')
    ],
    visualDiffTools: ['teatest.RequireEqualOutput() Golden Diff', 'Charm VHS Frame Diff'],
    headlessDriver: 'Charmbracelet teatest + Lip Gloss Headless',
    ciRunnerOs: 'ubuntu-latest'
  },
  ftxui: {
    targetId: 'ftxui',
    label: 'FTXUI (Modern C++20 Functional TUI)',
    category: 'tui',
    language: 'C++20',
    docsSlug: 'testing-ftxui',
    unitFrameworks: [
      fw('googletest-ftxui', 'GoogleTest + FTXUI Screen::Create Headless', 'ctest --test-dir build --output-on-failure', 'cmake -B build', 'Renders FTXUI Elements into offscreen Screen::Fixed(80,24) and diffs output'),
      fw('catch2-ftxui', 'Catch2 v3 + FTXUI', 'ctest --test-dir build', 'cmake -B build -DUSE_CATCH2=ON', 'BDD C++20 tests for FTXUI components & Event::Character dispatch')
    ],
    e2eFrameworks: [
      fw('ftxui-screen-e2e', 'FTXUI Component::OnEvent + PTY E2E', './build/ftxui_e2e_tests', 'cmake --build build', 'Headless keyboard/mouse Event simulation + full screen text & ANSI diff')
    ],
    visualDiffTools: ['FTXUI Screen::ToString() Character-Grid Diff', 'ANSI Cell Attribute Diff'],
    headlessDriver: 'ftxui::Screen::Fixed Offscreen Buffer + GoogleTest',
    ciRunnerOs: 'ubuntu-latest'
  },
  textual: {
    targetId: 'textual',
    label: 'Textual (Python · Rich Reactive TUI)',
    category: 'tui',
    language: 'Python 3.11+',
    docsSlug: 'testing-textual',
    unitFrameworks: [
      fw('pytest-pilot', 'pytest + Textual Pilot (async run_test)', 'pytest -v', 'pip install pytest pytest-asyncio textual', 'Official headless `async with app.run_test() as pilot:` clicks & keystrokes'),
      fw('pytest-hypothesis', 'pytest + Hypothesis Property Fuzzing', 'pytest -v tests/test_fuzz.py', 'pip install pytest hypothesis', 'Shrinking property-based fuzz testing of ViewModel invariants')
    ],
    e2eFrameworks: [
      fw('pytest-textual-snapshot', 'pytest-textual-snapshot (SVG Visual Diff E2E)', 'pytest --snapshot-update', 'pip install pytest-textual-snapshot', 'Official Textual SVG terminal screenshot diffing with HTML diff report')
    ],
    visualDiffTools: ['pytest-textual-snapshot SVG Diff', 'Textual DOM Widget Tree Diff'],
    headlessDriver: 'Textual Pilot Headless Driver + pytest',
    ciRunnerOs: 'ubuntu-latest'
  },
  terminal_gui: {
    targetId: 'terminal_gui',
    label: 'Terminal.Gui (.NET · C# / VB.NET TUI)',
    category: 'tui',
    language: 'C# / VB.NET',
    docsSlug: 'testing-terminal-gui',
    unitFrameworks: [
      fw('xunit-fakedriver', 'xUnit + Terminal.Gui FakeDriver', 'dotnet test', 'dotnet restore', 'Official Terminal.Gui headless FakeDriver character-cell buffer testing'),
      fw('nunit-fakedriver', 'NUnit 4 + FakeDriver', 'dotnet test', 'dotnet restore', 'NUnit assertions with FakeDriver screen capture'),
      fw('mstest-fakedriver', 'MSTest v3 + FakeDriver', 'dotnet test', 'dotnet restore', 'MSTest suite for C#/VB.NET Terminal.Gui apps')
    ],
    e2eFrameworks: [
      fw('dotnet-fakedriver-e2e', 'Terminal.Gui FakeDriver Keyboard/Mouse E2E', 'dotnet test --filter Category=E2E', 'dotnet restore', 'End-to-end TUI workflows asserting FakeDriver character buffer & Verify goldens')
    ],
    visualDiffTools: ['FakeDriver Character Buffer + Verify.Xunit Diff', 'Terminal.Gui Subviews Tree Diff'],
    headlessDriver: 'Terminal.Gui FakeDriver + xUnit/NUnit/MSTest',
    ciRunnerOs: 'ubuntu-latest'
  },
  ink: {
    targetId: 'ink',
    label: 'Ink (React + TypeScript Node.js TUI)',
    category: 'tui',
    language: 'TypeScript / TSX',
    docsSlug: 'testing-ink',
    unitFrameworks: [
      fw('vitest-ink', 'Vitest + ink-testing-library', 'npx vitest run', 'npm i -D vitest ink-testing-library', 'Official Ink headless `render()`, `stdin.write()`, and `lastFrame()` snapshot testing'),
      fw('jest-ink', 'Jest + ink-testing-library', 'npx jest', 'npm i -D jest ts-jest ink-testing-library', 'Jest-powered Ink TUI component & hook suite')
    ],
    e2eFrameworks: [
      fw('node-pty-e2e', 'node-pty / Vitest CLI Subprocess E2E', 'npx vitest run tests/e2e/', 'npm i -D vitest strip-ansi', 'Spawns compiled Ink CLI in a real terminal stream & verifies ANSI frames')
    ],
    visualDiffTools: ['ink-testing-library lastFrame() ANSI Snapshot Diff', 'React Element Tree Diff'],
    headlessDriver: 'ink-testing-library + Vitest',
    ciRunnerOs: 'ubuntu-latest'
  },

  // 7. Systems, Mainframe & Assembly (3)
  // 7. Systems, Mainframe & Assembly (4)
  llvm_ir: {
    targetId: 'llvm_ir',
    label: 'LLVM IR (Raw .ll · SSA · Multi-Arch)',
    category: 'systems',
    language: 'LLVM IR (.ll)',
    docsSlug: 'testing-llvm-ir',
    unitFrameworks: [
      fw('llvm-lit-filecheck', 'LLVM lit + FileCheck + opt -passes=verify', 'lit -v tests/ && opt -passes=verify -disable-output src/*.ll', 'brew install llvm / apt-get install llvm clang', 'Official LLVM IR structural verifier, SSA check, and FileCheck pattern assertions'),
      fw('clang-c-ffi-unit', 'Clang C11 FFI + CTest Harness', 'clang -O2 src/*_lib.ll tests/test_llvm_ffi.c -Iinclude -o test_ffi && ./test_ffi', 'clang --version', 'Links compiled LLVM IR object with native C11 ABI unit test assertions'),
      fw('lli-jit-unit', 'LLVM lli JIT Direct IR Execution', 'lli tests/*_test.ll', 'llvm-config --version', 'Direct MCJIT/ORC JIT execution of standalone LLVM IR test harnesses')
    ],
    e2eFrameworks: [
      fw('clang-native-e2e', 'Clang Multi-Arch Native + WASM32 E2E', 'clang -x ir -O2 src/*.ll -o app_e2e && ./app_e2e', 'clang --version', 'Compiles raw .ll to native binary (x86_64/ARM64) and wasm32 module, asserting exit code 0 and invariant telemetry'),
      fw('wasmtime-llvm-e2e', 'Wasmtime WASM32 LLVM IR Execution E2E', 'wasmtime --invoke selftest app.wasm', 'curl https://wasmtime.dev/install.sh -sSf | bash', 'Runs wasm32-compiled LLVM IR module inside sandboxed Wasmtime runtime')
    ],
    visualDiffTools: ['LLVM CFG DOT/SVG Graph Diff', 'Optimized vs. Unoptimized IR Instruction Diff', 'Logic Tree JSON Baseline Diff'],
    headlessDriver: 'opt -passes=verify + clang -x ir + lli JIT',
    ciRunnerOs: 'ubuntu-latest'
  },
  win32_asm: {
    targetId: 'win32_asm',
    label: 'Win32 Assembly (x86-64 MASM / NASM)',
    category: 'systems',
    language: 'x86-64 Assembly + C Harness',
    docsSlug: 'testing-win32-asm',
    unitFrameworks: [
      fw('cmocka-asm-ffi', 'CMocka C-to-ASM ABI Unit Harness', 'ctest --test-dir build --output-on-failure', 'nasm + cmake', 'Links x86-64 object code directly against CMocka to test state transitions & bounds'),
      fw('nasm-selftest', 'Standalone NASM Exit-Code Self-Test', './build/asm_selftest', 'nasm + ld', 'Pure zero-dependency assembly self-verification binary')
    ],
    e2eFrameworks: [
      fw('wine-flaui-e2e', 'Wine / Windows UIA E2E Runner', 'pwsh tests/e2e/run_asm_e2e.ps1', 'wine / Windows', 'Executes compiled Win32 ASM PE binary and verifies window title, controls & exit code')
    ],
    visualDiffTools: ['Win32 Window Capture Pixel Diff', 'Register & Memory State Snapshot Diff'],
    headlessDriver: 'C ABI FFI State Harness + CMocka',
    ciRunnerOs: 'windows-latest'
  },
  cobol: {
    targetId: 'cobol',
    label: 'COBOL (GnuCOBOL / Enterprise)',
    category: 'systems',
    language: 'COBOL',
    docsSlug: 'testing-cobol',
    unitFrameworks: [
      fw('cobolcheck', 'COBOL Check / Pure GnuCOBOL Assert Harness', 'cobc -x -free tests/test_viewmodel.cob -o test_vm && ./test_vm', 'sudo apt-get install gnucobol', 'Native COBOL WORKING-STORAGE transition & invariant verification'),
      fw('gcunit', 'GCUnit (GnuCOBOL Unit Framework)', 'make test', 'sudo apt-get install gnucobol', 'JUnit-XML compatible GnuCOBOL test runner')
    ],
    e2eFrameworks: [
      fw('gnucobol-batch-e2e', 'GnuCOBOL Batch & Screen-Section PTY E2E', 'pytest tests/e2e/test_cobol_e2e.py', 'pip install pytest pexpect', 'Feeds scripted commands into compiled COBOL binary and diffs terminal output')
    ],
    visualDiffTools: ['COBOL Screen-Section Terminal Output Golden Diff', 'WORKING-STORAGE State Diff'],
    headlessDriver: 'GnuCOBOL Headless Paragraph Runner + pexpect',
    ciRunnerOs: 'ubuntu-latest'
  },
  fortran: {
    targetId: 'fortran',
    label: 'Fortran (Modern Fortran / gtk-fortran)',
    category: 'systems',
    language: 'Fortran 2018',
    docsSlug: 'testing-fortran',
    unitFrameworks: [
      fw('test-drive', 'fortran-lang/test-drive + fpm test', 'fpm test', 'fpm --version / gfortran', 'Official Modern Fortran community unit testing framework'),
      fw('pfunit', 'pFUnit (NASA Fortran Unit Test)', 'ctest --test-dir build --output-on-failure', 'cmake -B build', 'High-performance scientific Fortran unit testing with JUnit XML'),
      fw('fortuno', 'Fortuno (Modern Fortran 2018)', 'cmake --build build && ctest --test-dir build', 'cmake -B build', 'Object-oriented Fortran 2018 parameterized test framework')
    ],
    e2eFrameworks: [
      fw('ctest-fortran-e2e', 'CTest + Xvfb gtk-fortran E2E', 'xvfb-run -a ctest --test-dir build -L e2e --output-on-failure', 'sudo apt-get install gfortran xvfb', 'Runs compiled Fortran CLI/gtk-fortran binary and diffs deterministic outputs')
    ],
    visualDiffTools: ['Deterministic Output & gtk-fortran Surface Diff', 'Derived-Type State Diff'],
    headlessDriver: 'gfortran / fpm test + CTest',
    ciRunnerOs: 'ubuntu-latest'
  }
};

export function listTargetTestingProfiles(): TargetTestingProfile[] {
  return Object.values(TARGET_TESTING_CATALOG);
}

export function getTargetTestingProfile(targetId: string): TargetTestingProfile | undefined {
  return TARGET_TESTING_CATALOG[targetId];
}
