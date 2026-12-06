# Appium 2 Universal E2E Testing Guide (iOS · Android · Windows · macOS)

> Part of [Universal Generic E2E Testing (8 Drivers from 1 Node Graph)](./01-universal-e2e-one-graph-all-drivers.md)

LeanUI generates complete, ready-to-run **Appium 2** E2E automation projects directly from your Node Graph — supporting **iOS (`XCUITest`)**, **Android (`UiAutomator2`)**, **Windows (`WinAppDriver` / `windows`)**, and **macOS (`Mac2`)** in both **TypeScript (`webdriverio`)** and **Python (`Appium-Python-Client`)**.

---

## 1. Unified Cross-Platform Locator Strategy

Every interactive UI widget in a LeanUI Node Graph (`button`, `input`, `toggle`, `text`, etc.) emits a deterministic Accessibility ID (`~<NodeName>`) shared across SwiftUI, UIKit, Jetpack Compose, Android Views, Flutter, React Native, .NET MAUI, WinUI 3, and macOS AppKit:

| LeanUI Graph Node | iOS (XCUITest) | Android (UiAutomator2) | Windows / macOS | Appium Selector |
|---|---|---|---|---|
| `TransferToSavingsBtn` | `accessibilityIdentifier` | `content-desc` / `resource-id` | `AutomationId` / `AXIdentifier` | `~TransferToSavingsBtn` |
| `CheckingText` | `accessibilityIdentifier` | `content-desc` | `AutomationId` | `~CheckingText` |

---

## 2. Generated Capabilities & Project Layout

Run `leanui test e2e --driver appium --lang ts` (or `--lang python`), or open **Testing Studio → `🌐 Universal E2E` → Appium 2**:

- `caps/ios.xcuitest.json` — iPhone Simulator XCUITest capabilities (`appium:automationName: "XCUITest"`).
- `caps/android.uiautomator2.json` — Android Emulator UiAutomator2 capabilities (`appium:automationName: "UiAutomator2"`).
- `caps/windows.winappdriver.json` — Windows Desktop Appium driver capabilities.
- `caps/macos.mac2.json` — macOS Native AppKit/SwiftUI Mac2 capabilities.
- `tests/appium/<app>.e2e.ts` (or `tests/test_<app>_appium.py`) — Page Object Model + Accessibility ID assertions + screenshot capture.
- `specs/<App>TestProofs.lean` — Machine-checked Lean 4 proof certificate verifying every mobile action trace preserves domain invariants.

---

## 3. Flagship Sample: Appium 2 Mobile Banking E2E (`appium_mobile_banking_testing`)

Load **`Appium 2 Mobile Banking E2E Testing`** from the Sample Gallery (category: **`Testing & E2E Proofs`**) or run:

```bash
leanui test sample appium_mobile_banking_testing
leanui test e2e --driver appium --lang ts
leanui test e2e --driver appium --lang python
```

This sample combines:
1. **Lean 4 Conservation-of-Funds Proof**: `checkingBalance + savingsBalance == totalReserve` & `dailyUsed <= dailyLimit` proved inductively across all transfer actions.
2. **Appium 2 Mobile E2E Specs**: Drives `~TransferToSavingsBtn`, `~TransferToCheckingBtn`, and `~ResetLedgerBtn` on iOS & Android while verifying accessibility trees and mobile visual baselines.

---

## 4. Running Locally

```bash
# Install Appium 2 + drivers
npm i -g appium
appium driver install xcuitest uiautomator2 mac2 windows

# Start Appium server
appium --relaxed-security

# TypeScript runner
npm ci && npm run test:appium

# Python runner
pip install -r requirements.txt && pytest -v
```

See also: [Part 6 — CI/CD Pipelines: Gating Appium 2 & Selenium on Lean 4 Proofs](../testing-proofs/06-ci-cd-pipelines-lean-proofs-appium-selenium.md) · [Selenium 4 Guide](./e2e-selenium.md).
