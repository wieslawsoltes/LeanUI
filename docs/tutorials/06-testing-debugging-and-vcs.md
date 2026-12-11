# Track 6 · Automated Testing Studio, Debugger, SCM/Git & Terminal

Run deterministic time-travel debugging, visual regression diffs, Playwright/Appium/Universal E2E test suites, visual graph Git diffs, and integrated WebContainer/TUI terminals.

<!-- screen: track-testing-e2e | Track 6 Live Studio Screen · Automated Testing Studio, Visual Regression & E2E Proof Runner -->

## Included Feature Tutorials (12 Modules)

1. **Instruments Profiler, Build Schemes & Code Metrics** (6 steps · 5 showcase beats · `intermediate`)
2. **State & Invariant Time-Travel Timeline** (6 steps · 5 showcase beats · `beginner`)
3. **Omnidirectional Debugger & Breakpoints** (6 steps · 5 showcase beats · `intermediate`)
4. **Immediate REPL, Tracepoints, View Hierarchy & Preview Env** (6 steps · 5 showcase beats · `intermediate`)
5. **Automated Testing Studio & Universal E2E** (6 steps · 5 showcase beats · `intermediate`)
6. **Interactive Scratchpad & Live Fixtures** (6 steps · 5 showcase beats · `intermediate`)
7. **Static Analyzer Ruleset, Live Coverage & Memory Ownership** (6 steps · 5 showcase beats · `intermediate`)
8. **Integrated Multi-Terminal & Virtual FS** (6 steps · 5 showcase beats · `intermediate`)
9. **Data Watchpoints, Watch Expressions & Exception Settings** (6 steps · 5 showcase beats · `intermediate`)
10. **JetBrains dotTrace CPU, Timeline Swimlanes & Flame Graph** (6 steps · 5 showcase beats · `intermediate`)
11. **JetBrains dotMemory Heap, Dominators & Leak Inspections** (6 steps · 5 showcase beats · `intermediate`)
12. **Transactional Undo / Redo Timeline & Diff Preview** (6 steps · 5 showcase beats · `beginner`)

---

## 1. Instruments Profiler, Build Schemes & Code Metrics

> **Profile CPU/CoW memory & heap diffs like Xcode Instruments, run multi-target Build Schemes with Gantt timelines (⇧⌘B), and inspect Code Metrics & DocC.**
> **Difficulty:** `intermediate` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Unifies Xcode Instruments performance/heap profiling, Xcode/VS Build Schemes & Run Destinations with Gantt Build Timeline, Visual Studio Code Metrics, and Xcode DocC auto-documentation.

**When to use:** Use to profile hot nodes & CoW memory, switch Debug/Release/FormalStrict build schemes across 8 target platforms, audit Maintainability Index, or export Project DocC.

### Key Concepts

- **Build Schemes & Destinations:** 4 built-in schemes (Debug, Release, FormalStrict, Profile) paired with 8 platform destinations (Web, iOS, iPadOS, macOS, Android, WinUI, Rust, WASM/LLVM).
- **Instruments & Heap Diff:** Live frame budget, hot-node detection, Rule 8 CoW savings telemetry, and Before/After heap allocation diffs.
- **Maintainability Index & DocC:** 0–100 Visual Studio quality score + formal proof coverage % + 1-click Markdown architecture compiler.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Instruments & Build Panel

The Instruments dock panel combines Xcode Instruments, Visual Studio Diagnostic Tools, Build Schemes & Destinations, Packages/Catalogs, and Code Metrics.

- **What:** Live frame budget (FPS/ms), ViewModel eval flamegraph, Rule 8 CoW memory savings, and Heap Snapshot diffing.
- **Why:** Catch expensive expressions, heavy fan-out nodes, or memory regressions before deploying to mobile or web.
- **How:** profileSolutionGraph() deterministically profiles node evaluation cost, wire routing budget, and CoW prototype sharing.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open Instruments on your live project to inspect hot nodes and Rule 8 CoW memory savings.

**Shortcut:** `Alt+Shift+I`

<!-- screen: ide-instruments-profiler | Instruments Performance Profiler — Flamegraph, Hot Nodes, CoW Savings & Heap Diff -->

#### Step 2: Capture & Diff Heap Snapshots + Optimize with Agent

Click 📸 Capture Heap Snapshot before and after graph changes to inspect per-category byte deltas, or click ✨ Ask Agent to Optimize on hot nodes.

- **What:** Before/After Heap Snapshot comparison table + one-click Agentic optimization prompt.
- **Why:** Verifies that adding complex components stays O(1) via Rule 8 Copy-on-Write sharing.
- **How:** diffProfilerHeapSnapshots() compares allocation buckets across snapshots and flags regressions cleanly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Take two Heap Snapshots while editing your app to confirm zero unintended allocation spikes.

#### Step 3: Topbar Build Scheme & Run Destination Pill

Just like Xcode and Visual Studio, the topbar pill lets you switch Schemes (Debug, Release, FormalStrict, Profile) and Run Destinations (Web, iOS, macOS, Android, WinUI, Rust, WASM/LLVM).

- **What:** Compact topbar switcher synchronizing Build Configuration, Target CodeGen, and Preview device viewport.
- **Why:** Switch between rapid Debug iteration and zero-warning FormalStrict verification in one click.
- **How:** Persists activeSchemeId and activeDestinationId in the ideWorkbench state slice across reloads.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch your Run Destination to iPhone or WinUI to sync viewport sizing and target CodeGen.

**Shortcut:** `⇧⌘B`

#### Step 4: Run Multi-Stage Build Pipeline & Gantt Timeline

Open Build & Schemes and click ▶ Build Solution (⇧⌘B) to run GraphIR Lowering → Static Verify → Lean 4 Proofs → Multi-Target CodeGen → Bundle with a visual Gantt timeline.

- **What:** Structured per-module Build Timeline bars with proof obligation counts and build logs.
- **Why:** Pinpoints slow modules, proof bottlenecks, or strict warning failures immediately.
- **How:** runSolutionBuildPipeline() executes every stage deterministically and reports timing spans.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run FormalStrict scheme (⇧⌘B) on your app before committing to verify 0 errors & warnings.

<!-- screen: ide-build-schemes | Build Schemes & Run Destinations — Multi-Stage Gantt Build Timeline -->

#### Step 5: Visual Studio Code Metrics & Maintainability Index

Switch to Metrics & DocC to inspect per-module Maintainability Index (0–100 with A–D grade), Cyclomatic Complexity, and Formal Proof Coverage %.

- **What:** Sortable per-module quality dashboard combining VS Code Metrics with Lean 4 Proof Coverage.
- **Why:** Quantifies architectural complexity and highlights modules that need decomposition or invariants.
- **How:** computeSolutionCodeMetrics() evaluates branching expressions, FSMs, atomic ratios, and proof density.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any module row in Metrics to jump directly to modules with lower Maintainability or Proof %.

#### Step 6: Generate & Export Xcode DocC Architecture Spec

Click 📖 Generate Project DocC to compile a live Markdown specification of your Solution’s ViewModels, Actions, Formal Theorems, Views, and Metrics.

- **What:** Auto-generated Markdown documentation ready for READMEs, architecture reviews, or CI artifacts.
- **Why:** Documentation never drifts out of sync because it compiles directly from your verified SpecGraph.
- **How:** generateProjectDocC() synthesizes structured tables and symbol references from all Solution modules.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Generate & download DocC Markdown for your project to share verified architecture specs with your team.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Instruments Profiler & inspect live Frame Budget + CoW savings | `#panel-profiler, #dockBottom` | 1900ms |
| 2 | Capture a Heap Snapshot to track memory deltas | `#idewTakeHeapSnapBtn, #panel-profiler` | 1800ms |
| 3 | Switch to Build & Schemes and run the multi-stage Build Pipeline | `#idewRunBuildBtn, #panel-profiler` | 2100ms |
| 4 | Audit Maintainability Index & Proof Coverage in Metrics & DocC | `[data-prof-tab="metrics"], #panel-profiler` | 1900ms |
| 5 | Compile live Project DocC Markdown specification | `#idewGenDocCBtn, #panel-profiler` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `⇧⌘B / Ctrl+Shift+B` | Build Active Scheme & open Build Timeline |
| `Alt+Shift+I` | Open Instruments Performance Profiler |

- **Pro Tip:** Use the FormalStrict scheme before merging to treat warnings as errors and check all Lean 4 obligations.
- **Pro Tip:** AI agents can invoke leanui_run_build_scheme and leanui_profile_performance via MCP for automated CI diagnostics.

---

## 2. State & Invariant Time-Travel Timeline

> **Scrub backward and forward through live execution traces, state diffs & invariant checks.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A deterministic time-travel execution monitor recording every live Preview action, before/after state diff, and real-time invariant status with step scrubbing and replay.

**When to use:** Use Timeline whenever inspecting how a sequence of button clicks changed ViewModel state or diagnosing why an invariant violated at step N.

### Key Concepts

- **Deterministic Trace Replay:** Every step stores the exact Action and immutable RuntimeStateMap, enabling instant jump to any point in history.
- **Live Invariant Matrix:** Displays every Invariant and Proof Rule evaluated at the currently scrubbed step.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Focus the Time-Travel Timeline Panel

Every action executed in Live Preview records an immutable snapshot in the Timeline—complete with exact state diffs and per-invariant pass/fail evaluations.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.

#### Step 2: Scrub Any Historical Step & Replay

Click any recorded step (or press Play) to rewind the entire live UI preview and canvas telemetry to that exact moment in time.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.

**Tip:** Filter the trace by All, Changed, or Violations to pinpoint invariant regressions instantaneously.

#### Step 3: Reset Trace to initState Anytime

Reset the timeline back to `initState` (Step #0) cleanly without losing your graph edits.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.

#### Step 4: Generate Live Trace Steps via Preview

Interact with buttons or inputs in Preview, then switch back to Timeline—each action appears as a numbered transition with exact before/after field diffs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.

#### Step 5: Filter Trace by All, Changed Fields, or Invariant Violations

Use the filter chips in Timeline to isolate only state-mutating transitions or jump straight to the first step where an invariant failed.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.

#### Step 6: Turn Recorded Traces into Permanent Regression Tests

Open Views ▾ → Testing Studio to replay recorded traces automatically alongside pixel Visual Diffs and Lean 4 test proofs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Record live clicks in your current app’s Preview and scrub through state diffs in Timeline.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Focus the Time-Travel Timeline panel in the Right Dock | `#panel-monitor, #dockRight` | 2000ms |
| 2 | Every interaction in Preview records state diffs & live invariant evaluations | `#panel-monitor` | 2300ms |
| 3 | Scrub any step or replay transitions deterministically from initState | `#panel-monitor` | 2000ms |
| 4 | Interact in Preview to append deterministic transitions onto the Timeline | `#panel-preview, #dockRight` | 2000ms |
| 5 | Return to Timeline to scrub state diffs or launch Automated Testing Studio | `#panel-monitor, #dockRight` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Click Trace Row` | Time-travel Live Preview and Inspector to that exact historical step |
| `Filter Chips` | Show All steps, only Changed states, or only Invariant Violations |

- **Pro Tip:** Your recorded timeline trace is saved inside IDE Snapshots—capture a bug mid-trace and send the `.leanui-state.json` file to a teammate!
- **Pro Tip:** Pair Timeline with Automated Testing Studio to turn live recorded traces into permanent regression tests.

---

## 3. Omnidirectional Debugger & Breakpoints

> **Set conditional node breakpoints, evaluate live watches, step causal paths & inspect UI widgets.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** An omnidirectional visual debugger connecting SpecGraph nodes, live UI widgets, execution traces, and generated source lines with conditional breakpoints, expression watches, and break-on-violation.

**When to use:** Use the Debugger when tracing complex multi-step actions, catching subtle edge-case invariant violations, or stepping through causal dataflow paths.

### Key Concepts

- **Conditional Node Breakpoints:** Pause execution only when a custom ExprEngine condition evaluates to true on that node.
- **Omnidirectional Highlighting:** Stepping highlights the firing node on the Canvas, its widget in Preview, and its exact lines in Code.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Focus the Omnidirectional Debugger

The Debugger bridges Graph Canvas, Live Preview, Generated Code, and Formal Proofs in every direction—letting you pause on any node, inspect watches, and step through causal execution paths.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.

#### Step 2: Toggle Breakpoints, Conditional Expressions & Break-on-Violation

Enable debugging and set breakpoints on Action, Computed, or Invariant nodes—with optional boolean conditions (e.g., `count > 5`) or automatic Break-on-Invariant-Violation.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.

#### Step 3: Live Expression Watches & Causal Execution Stepping

Add custom expression watches that evaluate against live runtime state on every step, and highlight the exact firing node, wire, and generated code line simultaneously.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.

#### Step 4: Live UI Element Inspector Bridge

Activate UI Inspect mode to hover any rendered widget in Live Preview and highlight its driving View, Computed, and State nodes on the canvas simultaneously.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.

#### Step 5: Synchronized Stepping into Generated Source Lines

When paused on a node breakpoint, open the Code panel—the Debugger highlights the exact corresponding line in Lean 4, TypeScript, or LLVM IR.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.

#### Step 6: Capture Paused Debugger Sessions as Shareable Snapshots

Press `Alt+Shift+K` while paused at a breakpoint to freeze breakpoints, watches, and live runtime state into a portable `.leanui-state.json` reproducer.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Place breakpoints and expression watches on your current app’s nodes to trace bugs omnidirectionally.

**Shortcut:** `Alt+Shift+K`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Focus the Omnidirectional Debugger in the Bottom Dock | `#panel-debug, #dockBottom` | 2000ms |
| 2 | Configure Break-on-Violation, conditional node breakpoints & live watches | `#panel-debug` | 2400ms |
| 3 | Step forward/backward watching Canvas, Preview & Code highlight in lockstep | `#panel-debug` | 2100ms |
| 4 | Inspect synchronized node-to-code highlights inside the Code panel while stepping | `#panel-code, #dockRight` | 2100ms |
| 5 | Capture paused debug sessions anytime via 💾 States (Alt+Shift+K) | `#ideStateBtn` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Right-Click Node → Breakpoint` | Toggle a breakpoint directly on any canvas node |
| `Break on Violation` | Automatically halt execution the instant any Invariant fails |

- **Pro Tip:** Breakpoints, conditions, and watches are captured inside IDE Snapshots for reproducible debugging sessions.
- **Pro Tip:** Combine Debugger with the UI Inspector button in Preview to jump straight from any rendered element to its causal path.

---

## 4. Immediate REPL, Tracepoints, View Hierarchy & Preview Env

> **Evaluate & mutate live state in the Immediate Window REPL, set non-blocking Tracepoints, inspect Xcode Debug View Hierarchy, and preview Light/Dark/RTL/Dynamic Type matrices.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Supercharges LeanUI debugging and live previewing with a Visual Studio Immediate Window REPL, non-blocking Tracepoints/Logpoints, Mute All Breakpoints, Xcode Debug View Hierarchy, and Xcode Preview Environment Overrides & Side-by-Side Variant Matrices.

**When to use:** Use when debugging live state transitions interactively, auditing accessibility & bindings across your UI tree, or verifying Light/Dark, Dynamic Type, and RTL layouts simultaneously.

### Key Concepts

- **Immediate Window REPL:** Supports expressions, :state, :invariants, :set field = expr, :dispatch Action, and ↑/↓ command history.
- **Tracepoints / Logpoints:** Prefix breakpoint condition with log: to emit interpolated values without pausing execution.
- **Preview Environment Matrix:** Override Light/Dark, Dynamic Type (85%–150%), Locale/RTL, High Contrast, and render Light|Dark or LTR|RTL side-by-side.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Visual Studio / LLDB Immediate Window REPL

Inside the Debug panel, type any expression (`count + 1`), `:state`, `:invariants`, `:set count = 5`, or `:dispatch Increment` in the Immediate Window REPL with ↑/↓ history.

- **What:** Live interactive REPL executing against your active SpecGraph runtime state.
- **Why:** Test edge cases, check invariants on custom state values, and trigger actions without modifying the graph.
- **How:** evaluateImmediateCommand() uses ExprEngine to safely parse, evaluate, and apply state mutations live.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Type `:invariants` in the Immediate Window to verify all invariants on your current live app state.

<!-- screen: ide-debug-repl-hierarchy | Debugger — Immediate Window REPL, Tracepoints & Live View Hierarchy -->

#### Step 2: Non-Blocking Tracepoints & Mute All Breakpoints

Prefix any breakpoint condition with `log: count={count}` to log formatted telemetry to the Immediate log without pausing execution, or click Mute All to silence all breakpoints.

- **What:** Xcode Logpoints / Visual Studio Tracepoints plus a global Mute All toggle.
- **Why:** Inspect rapid UI interactions and state transitions without interrupting live app flow.
- **How:** evaluateDebugBreakpoint() interpolates `{var}` tokens from the live environment into the Immediate log.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use `log: {stateVar}` tracepoints to trace live values during user interaction in your own app.

#### Step 3: Xcode Debug View Hierarchy & A11y Constraint Tree

Inspect the nested Live View Hierarchy tree showing HTML tags, computed bounds (W×H), reactive bindings (`text ← count.val`), and WCAG A11y status badges.

- **What:** Structured live VNode tree with binding lineage and accessibility checks.
- **Why:** Instantly trace which State or Action drives any UI control and catch missing accessible labels.
- **How:** buildLiveViewHierarchy() walks container/parent edges and highlights any clicked view directly on the canvas.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any row in the Live View Hierarchy to highlight and pan to its owning View node.

#### Step 4: Xcode Canvas Preview Environment Overrides (🎛)

Click the 🎛 button in the Live Preview toolbar to reveal live Environment Overrides: Light/Dark Theme, Dynamic Type Scale (85%–150%), Locale/RTL, High Contrast & Reduced Motion.

- **What:** Non-destructive runtime environment testing bar right inside Live Preview.
- **Why:** Test accessibility, dark mode, large fonts, and Arabic RTL layouts without changing global IDE settings.
- **How:** Applies scoped CSS variables, dir="rtl", font-size scale, and contrast filters to #previewMount.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open 🎛 in Preview to test your own app at 130% Dynamic Type and RTL direction.

#### Step 5: Side-by-Side Preview Variant Matrix (Light | Dark & LTR | RTL)

Choose "Split: Light | Dark" or "Split: LTR | RTL" in the Env Overrides strip to compare two live visual variants simultaneously—just like Xcode SwiftUI Preview Variants.

- **What:** Dual side-by-side live rendering panes comparing theme or text-direction variants in real time.
- **Why:** Spotting contrast, alignment, or RTL mirroring regressions side-by-side takes 1 second instead of toggling back and forth.
- **How:** Projects synchronized Light/Dark or LTR/RTL preview panes inside #previewVariantHost on every edit.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Enable Split: Light | Dark while designing components to guarantee dual-theme visual parity.

<!-- screen: ide-preview-variants | Preview Environment Overrides — Side-by-Side Light | Dark Variant Matrix & Dynamic Type -->

#### Step 6: Persisted Automatically in IDE State & Snapshots

Your active Preview Environment Overrides, Build Scheme, Run Destination, Bookmarks, and Packages are saved automatically in the ideWorkbench slice across reloads.

- **What:** Zero-loss session persistence integrated with IDE State & Snapshot Manager.
- **Why:** Reloading the browser or switching snapshots restores your exact debugging and preview setup.
- **How:** Registered as slice #16 (`ideWorkbench`) in studioStateRegistry.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Take a named IDE Snapshot whenever you set up a specific debugging/preview configuration.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Debugger panel with Immediate Window REPL & View Hierarchy | `#panel-debug, #dockBottom` | 1900ms |
| 2 | Toggle Mute All Breakpoints or configure non-blocking log: Tracepoints | `#dbgMuteBpsBtn, #panel-debug` | 1800ms |
| 3 | Inspect Live View Hierarchy bounds, reactive bindings & WCAG A11y status | `#panel-debug .idew-list, #panel-debug` | 1900ms |
| 4 | Open Xcode Preview Environment Overrides (🎛) in Live Preview | `#previewEnvBtn, #panel-preview` | 2000ms |
| 5 | Test Light/Dark, Dynamic Type, RTL & Side-by-Side Variant Matrices live | `#previewEnvStrip, #panel-preview` | 2100ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `↑ / ↓ (in Immediate)` | Cycle Immediate Window REPL command history |
| `🎛 (Preview Toolbar)` | Toggle Xcode Environment Overrides & Variant Matrix |

- **Pro Tip:** Use `:set count = 99` followed by `:invariants` in the Immediate REPL to verify how your invariant guards catch out-of-bounds state.
- **Pro Tip:** Pair Split: Light | Dark with Dynamic Type 130% to verify layout resilience in one glance.

---

## 5. Automated Testing Studio & Universal E2E

> **Run trace tests, pixel Visual Diffs, UI/Logic Tree Diffs, Lean 4 test proofs & Universal E2E suites.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** An 8-tab automated verification and testing workbench unifying trace replay, deterministic Visual Raster Diffs, UI/Logic Tree Diffs, Lean 4 Test Proofs, Universal E2E code generation, and JUnit/SARIF/HTML reports.

**When to use:** Use Testing Studio to catch visual/logic regressions, verify all 94 sample suites, prove test invariants in Lean 4, or generate Playwright/Selenium/Appium E2E suites.

### Key Concepts

- **4-Mode Visual Raster Diff:** Inspect pixel diffs with Side-by-Side, Heatmap, Interactive Swipe slider, and Overlay modes.
- **Universal 45-Target Test Generator:** Emits aligned Unit, Headless UI, Visual Diff, and E2E suites plus CI workflows for every target.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Enter the Automated Testing Studio

Open Views ▾ → Testing Studio to run deterministic trace assertions, pixel-level Visual Raster Diffs, UI & Logic Tree Diffs, and formally verified Lean 4 test obligations.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run automated trace assertions, visual diffs & Universal E2E generation on your active app.

#### Step 2: 8 Integrated Testing Workbenches

Switch between Trace Runner, Visual Diff (Side-by-Side / Heatmap / Swipe / Overlay), Tree Diff, Universal E2E (Playwright/Selenium/Appium), Lean Test Proofs, 94 Sample Suites, Generator & JUnit/SARIF Reports.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run automated trace assertions, visual diffs & Universal E2E generation on your active app.

#### Step 3: Open Any Test Suite as an Atomic Node Graph

Testing suites obey Rule 8 too—convert any suite bidirectionally into a visual Atomic Test Node Graph (`testSuiteToSpecGraph`) or generate aligned test projects across all 45 targets.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run automated trace assertions, visual diffs & Universal E2E generation on your active app.

#### Step 4: 4-Mode Pixel Visual Raster Diff (Side-by-Side / Heatmap / Swipe)

Switch to the Visual Diff tab inside Testing Studio to compare baseline vs current UI renders using Side-by-Side, Heatmap, interactive Swipe slider, or Overlay diffing.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run automated trace assertions, visual diffs & Universal E2E generation on your active app.

#### Step 5: Universal E2E Generator (Playwright · Selenium · Appium)

Open Universal E2E or Generator to emit runnable cross-platform E2E tests and CI pipelines aligned across Web, Mobile, Desktop, and TUI targets.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run automated trace assertions, visual diffs & Universal E2E generation on your active app.

#### Step 6: Lean 4 Test Proofs & JUnit/SARIF Export

Audit formal Lean 4 test obligations in the Lean Proofs tab and export machine-readable JUnit XML or SARIF reports directly for GitHub Actions.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run automated trace assertions, visual diffs & Universal E2E generation on your active app.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Automated Testing Studio from Views ▾ | `#moreStagesMenuBtn` | 1800ms |
| 2 | Explore Trace Runner, Visual Raster Diff, Tree Diff, Universal E2E & Lean Test Proofs | `#testingStudioStage` | 2500ms |
| 3 | Generate aligned test suites & JUnit/SARIF/HTML reports across all 45 targets | `#testingStudioStage` | 2200ms |
| 4 | Inspect deterministic pixel Visual Diffs & UI/Logic Tree Diffs side-by-side | `#testingStudioStage` | 2200ms |
| 5 | Export JUnit/SARIF reports or return to Graph Mode (Alt+1) to fix any regression | `#stageGraphBtn` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Views ▾ → Testing Studio` | Launch the Automated Testing Studio stage |
| `Click Run Suite` | Execute all scenarios and inspect pass/fail assertions live |

- **Pro Tip:** Use the "Sample Examples" tab to explore pre-built verified test suites covering 100% of LeanUI presets and solution templates.
- **Pro Tip:** Export SARIF reports directly for GitHub Code Scanning integration.

---

## 6. Interactive Scratchpad & Live Fixtures

> **Stress-test multiple components side-by-side with live fixtures, transforms & preview-to-preview wiring.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A multi-card live component playground (Storybook meets live dataflow) for testing boundary fixtures, data generators, transforms, and preview-to-preview wiring.

**When to use:** Use Scratchpad when developing reusable UI components, comparing edge-case visual states side-by-side, or prototyping cross-widget dataflows.

### Key Concepts

- **Isolated Per-Card Runtime:** Each Scratchpad card runs its own `RuntimeStateMap` so boundary fixtures never interfere with each other.
- **Preview-to-Preview Wiring:** Pipe live output state from one interactive card into another card via declarative transforms.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch the Interactive Scratchpad Stage

Open Views ▾ → Scratchpad to mount multiple live component cards simultaneously on a Storybook-style interactive workbench—each with its own independent runtime state.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.

#### Step 2: Apply Fixtures, Generators & Edge-Case Scenarios

Pin different modules or variations of the same component side-by-side (empty, boundary max, dark mode, error state) and interact with every card live.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.

#### Step 3: Wire Previews Together & Persist Boards in Solutions

Connect output state from one live preview card into another card’s input transform to test reactive cross-component flows—all saved directly inside your Solution.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.

#### Step 4: Apply Boundary Fixtures & Stress Generators

Assign distinct initial state fixtures (empty list, max count, long localized strings, error alerts) to separate cards so you can inspect every edge case at once.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.

#### Step 5: Run Live Card Assertions & Compare Snapshots

Attach quick assertions to Scratchpad scenarios and run them interactively to confirm UI labels and computed outputs match expectations.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.

#### Step 6: Organize Multiple Named Scratchpad Boards per Solution

Create separate Scratchpad boards (e.g., "Design Kit States", "Checkout Edge Cases")—all boards and card runtime states save with your Solution & IDE State.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pin components from your current Solution onto Scratchpad cards to test edge-case fixtures live.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Interactive Scratchpad workbench from Views ▾ | `#moreStagesMenuBtn` | 1800ms |
| 2 | Compare live isolated fixtures, boundary scenarios & variants side-by-side | `#scratchpadStage` | 2400ms |
| 3 | Interact with any card live—state persists cleanly with your Solution & IDE Snapshots | `#scratchpadStage` | 2000ms |
| 4 | Test boundary fixtures, transforms & preview-to-preview wiring interactively | `#scratchpadStage` | 2200ms |
| 5 | Return to Graph Mode anytime via Alt+1—Scratchpad boards stay saved in your Solution | `#stageGraphBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Views ▾ → Scratchpad` | Open the Interactive Scratchpad workbench |
| `+ Add Card` | Pin any Solution module onto the active Scratchpad board |

- **Pro Tip:** Use Scratchpad boards to inspect Light, Dark, Compact, and AAA states of a component simultaneously.
- **Pro Tip:** All Scratchpad card states persist cleanly inside IDE Snapshots.

---

## 7. Static Analyzer Ruleset, Live Coverage & Memory Ownership

> **Configure Roslyn-style ANA001–ANA008 rules, apply 1-click Auto-Fixes, toggle Live Canvas Coverage overlays, and inspect Xcode Memory Ownership chains.**
> **Difficulty:** `intermediate` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Combines Visual Studio Roslyn Static Analysis (ANA001–ANA008 configurable ruleset + Auto-Fixes), Live Execution Coverage with a Canvas Coverage Overlay, and Xcode’s Memory/Dependency Ownership Graph.

**When to use:** Use continuously while developing and before creating a Release Archive to verify formal quality, execution coverage, and cycle-free ownership.

### Key Concepts

- **ANA001–ANA008 Ruleset:** Audits dead nodes, unguarded state, unsafe division, A11y labels, missing entitlements, high complexity, and unfinished sorry proofs.
- **Canvas Coverage Overlay:** Color-codes live graph nodes green (covered) vs amber (uncovered) directly on the spatial canvas.
- **Memory Ownership Matrix:** Maps every State node to its Mutators, Readers, Views, and Invariants while detecting directed cycles.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Static Analyzer & Coverage Workbench

Press Alt+Shift+A or click 🔬 Analyzer inside Instruments to inspect your Solution’s 0–100 Static Quality Score, Live Execution Coverage, and Memory Ownership.

- **What:** Unified Static Analysis (ANA001–ANA008), Live Execution Coverage, and Reactive Memory Graph.
- **Why:** Catches dead nodes, unguarded state, unsafe division, A11y gaps, missing entitlements, and reactive cycles automatically.
- **How:** runStaticAnalyzer(), computeExecutionCoverage(), and buildMemoryOwnershipGraph() evaluate every module deterministically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press Alt+Shift+A on your current app to see its live Static Quality Score and coverage breakdown.

**Shortcut:** `Alt+Shift+A`

<!-- screen: ide-analyzer-coverage | Static Analyzer Ruleset (ANA001–ANA008), Live Canvas Coverage Overlay & Memory Ownership Matrix -->

#### Step 2: Inspect Live Node, Action & Invariant Coverage

Track exact percentages for executed Nodes, fired Actions, and verified Proof Invariants as you interact with your Live Preview.

- **What:** Three-tier execution & proof coverage metrics backed by the live runtime trace.
- **Why:** Ensures every action and safety invariant has actually been exercised before shipping.
- **How:** computeExecutionCoverage() maps runtime trace events directly onto every node in the active graph.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Trigger buttons in Live Preview and watch Action Coverage climb toward 100%.

#### Step 3: Toggle the Live Canvas Coverage Overlay

Click 🎨 Toggle Canvas Coverage Overlay to outline covered nodes in green and uncovered nodes in amber directly on the Graph Canvas.

- **What:** Visual canvas-level coverage overlay synchronized with live runtime execution.
- **Why:** Immediately reveals dead branches or untested interactions spatially on your architecture diagram.
- **How:** Applies `.cov-hit` and `.cov-miss` semantic rings across `.graph-node[data-node-id]` elements.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Turn on Canvas Coverage Overlay while testing your app to spot any amber uncovered nodes.

#### Step 4: Review Findings & Apply 1-Click Auto-Fixes

Click any ANA001–ANA008 finding to jump straight to the offending node, or click Fix / Grant to auto-add a Lean 4 safety invariant or required capability.

- **What:** Actionable diagnostic list with jump-to-node and one-click graph/entitlement Auto-Fixes.
- **Why:** Eliminates manual boilerplate when resolving formal safety or capability findings.
- **How:** ANA003 wires a new safety invariant via applyQuickRefactorToGraph(); ANA007 grants missing entitlements.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Resolve any high-severity analyzer findings in your project using 1-click Fix before archiving.

#### Step 5: Xcode Memory Graph & Dependency Ownership Matrix

Inspect reactive cycle detection (0 Cycles) and the State Owner → Mutators → Views → Invariants ownership table.

- **What:** Directed cycle detector, orphan node counter, and per-State ownership matrix.
- **Why:** Prevents infinite reactive loops and confirms every State has clear mutators and formal invariant guards.
- **How:** buildMemoryOwnershipGraph() runs DFS cycle detection and classifies every incoming/outgoing edge.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check the Ownership Matrix to confirm no State row displays an amber "Unguarded" pill.

#### Step 6: Customize Roslyn-Style Rule Severities (Persisted)

Tune any rule from ANA001 to ANA008 to error, warning, info, or off. Your custom ruleset persists automatically in the ideWorkbench state slice.

- **What:** Per-rule severity overrides matching Visual Studio .editorconfig / Roslyn Analyzer workflows.
- **Why:** Lets teams enforce strict zero-warning formal proof policies or mute informational hints per project.
- **How:** Saved in `analyzerRuleOverrides` inside `ideWorkbench` and respected by `leanui_run_static_analyzer`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Promote ANA003 (Unguarded State) to error on mission-critical projects to enforce 100% invariant coverage.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 🔬 Analyzer inside Instruments (Alt+Shift+A) to inspect Static Quality Score | `[data-prof-tab="analyzer"], #panel-profiler` | 1900ms |
| 2 | Toggle Live Canvas Coverage Overlay (Green = Covered, Amber = Uncovered) | `#idewToggleCovBtn, #panel-profiler` | 2100ms |
| 3 | Inspect ANA001–ANA008 Static Findings & 1-Click Auto-Fixes | `#idewProfBody .idew-list, #panel-profiler` | 2000ms |
| 4 | Audit Xcode Memory & Dependency Ownership Chains for Reactive Cycles | `#idewProfBody .idew-table, #panel-profiler` | 2000ms |
| 5 | Turn off Canvas Coverage Overlay cleanly after review | `#idewToggleCovBtn, #panel-profiler` | 1600ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+A` | Open Static Analyzer, Coverage & Memory Ownership panel |
| `🎨 Cov (Jump Bar)` | Toggle Live Canvas Coverage Overlay |

- **Pro Tip:** Run `leanui_run_static_analyzer` via MCP so AI agents can audit and auto-fix ANA001–ANA008 findings before PR review.
- **Pro Tip:** Keep Canvas Coverage Overlay on while clicking through every Preview button to confirm 100% action and invariant execution.

---

## 8. Integrated Multi-Terminal & Virtual FS

> **Run leanui CLI, inspect the live POSIX Virtual File System & split multiple terminal panes.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A multi-tab, split-pane integrated terminal powered by LeanUI’s live POSIX Virtual File System (`VirtualFileSystem`) and built-in `leanui` CLI shell engine.

**When to use:** Use the Integrated Terminal to run CLI verification/codegen commands, inspect generated file trees, or test `.lui` compiler workflows rapidly.

### Key Concepts

- **Bidirectional Solution VFS:** Every module, `.lui` source, and generated target artifact is mounted live inside `/workspace`.
- **Multi-Tab & Split Panes:** Open multiple terminal profiles (Shell, Lean, CodeGen, Test) and view them side-by-side.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Focus the Integrated Multi-Terminal

The Terminal panel runs an interactive in-browser POSIX shell mounted directly onto your live Solution’s Virtual File System (VFS)—including generated files, `.lui` sources, and Lean 4 specs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.

#### Step 2: Execute Real `leanui` CLI Commands Inside Studio

Run `help`, `ls`, `cat`, `leanui verify`, `leanui lang check`, `leanui codegen`, or `leanui test` right in the prompt—edits to VFS files sync back to your live Solution!

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.

**Tip:** Click + Split inside the Terminal header to run multiple shell profiles side-by-side.

#### Step 3: Inspect Live Generated Files in the VFS Drawer

Toggle the VFS File Tree drawer inside Terminal to browse every virtual file generated across your Solution without leaving the browser.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.

#### Step 4: Multi-Tab Terminal Profiles (Shell · Lean · CodeGen · Test)

Open multiple terminal tabs or split panes side-by-side so you can run `leanui verify` in one pane while inspecting `.lui` or generated output files in another.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.

#### Step 5: Compile & Check `.lui` Files Directly from the Shell

Use `leanui lang check` or `leanui lang compile` inside the shell to run the exact same compiler and 8 soundness proofs used by external CI pipelines.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.

#### Step 6: Terminal Tabs, Split Panes & History Auto-Save

Your open terminal sessions, split panes, VFS drawer visibility, and command history persist automatically inside your IDE State across reloads.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `leanui` CLI checks, `.lui` compiler commands, or inspect VFS files for your active Solution.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Focus the Integrated Multi-Terminal in the Bottom Dock | `#panel-terminal, #dockBottom` | 2000ms |
| 2 | Run `leanui` CLI commands against your live mounted Solution VFS | `#panel-terminal` | 2300ms |
| 3 | Split terminal panes or open the VFS drawer to inspect generated artifacts live | `#panel-terminal` | 2000ms |
| 4 | Open multiple shell profiles or split terminal panes inside the Bottom Dock | `#panel-terminal` | 2100ms |
| 5 | Switch seamlessly between Terminal, Console, and Debugger tabs | `#dockBottomTabs, #panel-console` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `↑ / ↓ in Terminal` | Navigate command history |
| `Tab in Terminal` | Auto-complete file paths and `leanui` subcommands |

- **Pro Tip:** Terminal tabs, split panes, working directories, and command history are preserved inside IDE State Snapshots.
- **Pro Tip:** Type `help` in the terminal to list all available POSIX and `leanui` CLI commands.

---

## 9. Data Watchpoints, Watch Expressions & Exception Settings

> **Pin live ExprEngine Watch Expressions, attach LLDB/VS Data Breakpoints (Watchpoints) on State mutations, and configure Exception & Invariant Break Settings.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Adds Visual Studio Watch Expressions, Data Breakpoints (Xcode LLDB Watchpoints on State writes with conditional expressions & hit counters), and persistent Exception & Invariant Break Settings to LeanUI’s Debugger.

**When to use:** Use whenever tracking down which action mutated a State variable, testing threshold conditions, or tuning which formal/runtime failures pause the debugger.

### Key Concepts

- **Data Breakpoint / Watchpoint:** Monitors any mutation to a named State field and pauses (Break) or alerts (Log) when an optional condition holds.
- **Exception & Invariant Settings:** Independent checkboxes for Invariant Violation, Expr Eval Error, Guard Blocked, and State Out-of-Bounds.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Debugger Watch & Watchpoints Workbench

Focus the Bottom Dock Debug tab to access Watch Expressions, Data Breakpoints (LLDB Watchpoints), and Visual Studio Exception Settings alongside the Immediate Window REPL.

- **What:** Complete state-mutation debugging suite integrated directly into LeanUI’s deterministic runtime.
- **Why:** Pinpoints the exact step when a state variable changes unexpectedly or violates a formal invariant.
- **How:** All watchpoints and exception settings persist cleanly in the `ideWorkbench` state slice.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open Debug in your own project to inspect live Watch Expressions and add Data Watchpoints.

<!-- screen: ide-debug-watches | Debugger — Watch Expressions, Data Breakpoints (LLDB Watchpoints) & Exception Settings -->

#### Step 2: Pin Live Watch Expressions Across Timeline Frames

Add custom ExprEngine formulas like `maxLimit - count` or `count >= maxLimit` in Watch Expressions to monitor derived values at any step.

- **What:** Live reactive Watch panel evaluated on every step and timeline scrub.
- **Why:** Eliminates adding temporary computed nodes just to inspect a derived invariant condition.
- **How:** evaluateWatchExpressions() runs ExprEngine against the active frame and highlights changed values.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Add a Watch Expression for a key invariant boundary (e.g. `maxLimit - count`) in your app.

#### Step 3: Attach an LLDB / Visual Studio Data Watchpoint

Pick any State node in the Data Breakpoints dropdown, optionally enter a condition like `count > 5`, choose Break or Log, and click + Watch.

- **What:** Hardware-style Data Breakpoint watching any write to a specific State field.
- **Why:** Catches unwanted state mutations regardless of which Action, Input, or REPL command triggered them.
- **How:** evaluateDataWatchpoints() compares prevState vs nextState and fires whenever the condition holds.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Attach a Break watchpoint on your primary state variable to pause the instant it crosses a threshold.

#### Step 4: Trigger & Inspect Live Watchpoint Hit Counters

Mutate watched state via Live Preview or `:set count = 8` in the Immediate REPL to watch the hit counter increment and debugger pause automatically.

- **What:** Live hit-count badge (`hits: N`) and captured value readout per watchpoint.
- **Why:** Confirms how many times and with what exact value a state transition occurred.
- **How:** checkWatchpointsOnTransition() updates hitCount, pauses in Break mode, and logs toast alerts.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test your watchpoint using `:set <state> = <val>` in the Immediate REPL right above.

#### Step 5: Configure Visual Studio Exception & Invariant Settings

Toggle Break on Invariant Violation, Expr Eval Error, Guard Blocked, or State Out-of-Bounds to control exactly which anomalies pause execution.

- **What:** Four granular exception & formal-violation break policies.
- **Why:** Lets you break aggressively on every blocked guard during deep debugging or stay focused only on invariant violations.
- **How:** Persisted in `exceptionSettings` inside `ideWorkbench` and synced with `state.debug.breakOnViolation`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Enable "Invariant Violation" and "Expr Eval Error" while building complex actions.

#### Step 6: Automate Watch & Watchpoint Checks via MCP

AI agents can evaluate Watch Expressions and simulate Data Watchpoint transitions programmatically using `leanui_debug_watch_and_watchpoints`.

- **What:** Full Rule 11 MCP parity for watch evaluation, watchpoint transition testing, and exception policies.
- **Why:** Allows automated debugging agents to test state transitions and report exact watchpoint triggers.
- **How:** Exposed in `@leanui/mcp-server` alongside the 96 other LeanUI Studio tools.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Studio Agent to evaluate a list of Watch Expressions against your current ViewModel state.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Debugger panel with Watch Expressions, Watchpoints & Exception Settings | `#panel-debug, #dockBottom` | 1800ms |
| 2 | Pin derived ExprEngine formulas in Watch Expressions | `#dbgWatchForm, #panel-debug` | 1900ms |
| 3 | Attach a Data Watchpoint on a State field (Break or Log on mutation) | `#dbgWatchpointForm, #panel-debug` | 2000ms |
| 4 | Inspect live Watchpoint hit counts and captured values | `#dbgWatchpointList, #panel-debug` | 1800ms |
| 5 | Configure persistent Visual Studio Exception & Invariant Settings | `#dbgExceptionSettingsBox, #panel-debug` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `F5 / F10` | Continue / Step Next Node in Execution Path |
| `F9` | Toggle Breakpoint on Selected Node |

- **Pro Tip:** Use Log mode on a Data Watchpoint to monitor noisy state writes without pausing the UI.
- **Pro Tip:** Combine Watch Expressions with Timeline scrubbing to watch derived formulas evolve backward and forward in time.

---

## 10. JetBrains dotTrace CPU, Timeline Swimlanes & Flame Graph

> **Record live runtime spans, inspect 60 FPS Timeline Swimlanes, zoom Interactive SVG Flame Graphs, compare runs, toggle Canvas Perf Heat, and export Speedscope.**
> **Difficulty:** `intermediate` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Full JetBrains dotTrace & Async Profiler engine integrated into LeanUI Studio, CLI, and MCP: live recording, 60 FPS Timeline Swimlanes, Interactive SVG Flame Graph, Call Tree, Hot Spots, Run Diff, Canvas Perf Heat Overlay, and Speedscope JSON export.

**When to use:** Use whenever measuring frame budgets, diagnosing slow views/expressions, comparing performance before/after refactors, or exporting CI flamegraphs.

### Key Concepts

- **Timeline Swimlanes & 16.67ms Budget:** Multi-lane frame breakdown across GraphEval, PreviewDOM/CanvasRender, LeanVerify, and GC/CoW.
- **Interactive SVG Flame Graph:** Hierarchical Root → Subsystem → Node flame graph where clicking any bar focuses that exact node.
- **Canvas Perf Heat Overlay:** Outlines hot/warm nodes spatially and displays inline `ms · KB` telemetry badges directly on the canvas.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the JetBrains dotTrace Performance Profiler

Press Alt+Shift+I or click 📊 dotTrace inside Instruments to inspect real-time CPU frame budgets, Timeline Swimlanes, Flame Graphs, and Hot Spots.

- **What:** Full JetBrains dotTrace & Async Profiler workbench integrated directly with LeanUI’s runtime.
- **Why:** Pinpoints frame-time bottlenecks across GraphEval, ActionDispatch, PreviewDOM, CanvasRender, LeanVerify, and CodeGen.
- **How:** globalProfilerCollector instruments live refreshAll passes with zero overhead when idle.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Open 📊 dotTrace on your own app to confirm avg & P95 frame times stay comfortably under 16.67ms (60 FPS).

**Shortcut:** `Alt+Shift+I`

<!-- screen: prof-dottrace-flamegraph | JetBrains dotTrace — 60 FPS Timeline Swimlanes, Interactive SVG Flame Graph, Hot Spots & Speedscope Export -->

#### Step 2: Choose Mode (Timeline / Tracing / Sampling) & Record Live

Select Timeline, Tracing, or Sampling mode, click ● Record Live while clicking your Live Preview, or click ▶ Benchmark to run a deterministic 36-frame stress trace.

- **What:** Live high-resolution `performance.now()` recording + repeatable multi-frame benchmark runner.
- **Why:** Separates real user interaction latency from deterministic baseline benchmarks.
- **How:** Records live spans across verifyGraph, renderCodePanels, renderNodes, and PreviewDOM updates.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run ▶ Benchmark before and after optimizing a view or computed node to measure exact FPS gains.

#### Step 3: Inspect Timeline Swimlanes & Interactive SVG Flame Graph

Check the stacked 60 FPS Timeline Swimlanes for janky frames (> 16.67ms) and click any node bar inside the hierarchical SVG Flame Graph to jump straight to that node.

- **What:** Visual multi-lane CPU timeline + clickable Root → Subsystem → Node Flame Graph.
- **Why:** Reveals immediately which subsystem or individual node dominates total frame execution time.
- **How:** Hover any flame bar for exact Total ms, Self ms, %, and sample counts; click to focus on canvas.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click the widest bar in the Flame Graph to jump straight to your hottest node.

#### Step 4: Compare Hot Spots, Top-Down Call Tree & Run Diff

Switch between 🔥 Hot Spots, 🌲 Call Tree, and ⇄ Run Diff to inspect exact Own Time, Total Time, Call Counts, and `+ms / -ms` regressions across benchmarks.

- **What:** Bottom-up Hot Spots, Top-Down Call Tree, and before/after Run Comparison table.
- **Why:** Catches performance regressions immediately before committing or cutting a Release Archive.
- **How:** compareDotTraceRuns() diffs every frame and symbol between consecutive recorded runs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run two benchmarks around a refactor and switch to ⇄ Run Diff to confirm zero CPU regressions.

#### Step 5: Toggle Live Canvas Performance Heat Overlay (Alt+⇧+P)

Click 🔥 Perf Heat (or 🔥 Heat in the Jump Bar / Alt+Shift+P) to outline hot & warm nodes directly on the canvas with inline `ms · KB` Rider/dotTrace badges.

- **What:** Spatial performance heat overlay + inline per-node telemetry pills on the Graph Canvas.
- **Why:** Lets you see hot paths right in the context of your visual architecture.
- **How:** Applies `.perf-hot` / `.perf-warm` rings and mounts `.idew-node-prof-badge` pills dynamically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Turn on 🔥 Perf Heat while reviewing a complex graph to spot expensive nodes instantly.

**Shortcut:** `Alt+Shift+P`

<!-- screen: prof-canvas-heat-overlay | Live Canvas Performance & Memory Heat Overlay — Inline Per-Node ms & KB Telemetry Badges -->

#### Step 6: Export Speedscope JSON, Run CLI `leanui profile` & MCP

Click ⬇ .speedscope to export standard Speedscope JSON, run `leanui profile counter --speedscope out.json` in CI, or call `leanui_profile_dottrace_cpu` via MCP.

- **What:** Full cross-tool profiling ecosystem across Studio UI, Terminal CLI, Speedscope, and MCP Agents.
- **Why:** Enables automated performance budgets in GitHub Actions and AI-assisted optimization.
- **How:** Emits standard `$schema: speedscope.app/file-format-schema.json` evented profiles.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Export `.speedscope.json` to share interactive flame graphs in PR reviews or open in Speedscope.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 📊 dotTrace (Alt+Shift+I) to inspect 60 FPS Timeline Swimlanes & KPIs | `[data-prof-tab="instruments"], #panel-profiler` | 1900ms |
| 2 | Run ▶ Benchmark to capture a fresh 36-frame performance trace | `#dtBenchmarkBtn, #panel-profiler` | 2000ms |
| 3 | Inspect the interactive SVG Flame Graph (click any node bar to jump) | `#dtFlameGraphHost, #panel-profiler` | 2100ms |
| 4 | Toggle 🔥 Perf Heat to display live inline `ms · KB` badges on canvas nodes | `#dtPerfHeatBtn, #panel-profiler` | 2100ms |
| 5 | Turn off Perf Heat cleanly after inspecting hot paths | `#dtPerfHeatBtn, #panel-profiler` | 1600ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+I` | Open JetBrains dotTrace Performance Profiler |
| `Alt+Shift+P` | Cycle Canvas Heat Overlay (Off → Perf → Memory) |

- **Pro Tip:** Use `leanui profile <preset> --mode cpu --speedscope trace.json` in CI pipelines to fail builds on frame budget regressions.
- **Pro Tip:** Click ✨ Optimize to send the #1 dotTrace hotspot directly to the Studio Agent with exact timing and allocation telemetry.

---

## 11. JetBrains dotMemory Heap, Dominators & Leak Inspections

> **Capture heap snapshots, compare New/Survived/Dead objects, inspect Dominator Trees & Shortest Retention Paths to GC Root, and auto-fix MEM001–MEM005 leaks.**
> **Difficulty:** `intermediate` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Complete JetBrains dotMemory Heap Profiler for LeanUI: GC Generation breakdown, Rule 8 CoW Deduplication %, New/Survived/Dead Snapshot Comparison, Dominator Tree, Shortest Retention Path to GC Root, MEM001–MEM005 Leak Inspections with Auto-Fix, Canvas Memory Heat Overlay, and `.heapsnapshot.json` export.

**When to use:** Use whenever auditing heap footprint, hunting leaked orphan nodes, verifying Rule 8 CoW prototype sharing, or tracing why an object stays retained.

### Key Concepts

- **Dominator Tree & Retained Size:** Shows both Shallow Size and total Retained Size owned by each module and node.
- **Shortest Retention Path to GC Root:** BFS chain from `gc_root::solution` explaining exactly why a target object remains alive.
- **MEM001–MEM005 Leak Inspections:** Automatically flags unbounded collections, unshared view styles (auto-fixable), orphan leaks (auto-fixable), high fan-out, and large payloads.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the JetBrains dotMemory Heap Profiler (Alt+⇧+M)

Press Alt+Shift+M or click 🧠 dotMemory inside Instruments to inspect Total Managed Heap, Rule 8 CoW Deduplication %, and GC Generation breakdown (Gen0/Gen1/Gen2/LOH).

- **What:** Complete JetBrains dotMemory heap analysis workbench for SpecGraphs and live RuntimeState.
- **Why:** Verifies Rule 8 Copy-on-Write memory efficiency and catches unbounded collections or leaked orphan subgraphs early.
- **How:** captureDotMemorySnapshot() builds a real object retention graph across every module in your Solution.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press Alt+Shift+M on your own app to audit managed heap size and Rule 8 CoW savings.

**Shortcut:** `Alt+Shift+M`

<!-- screen: prof-dotmemory-dominators | JetBrains dotMemory — GC Generations, Snapshot Diff, Dominator Tree, Retention Path to GC Root & Leak Inspections -->

#### Step 2: Capture & Compare Snapshots (New / Survived / Dead)

Click 📸 Get Snapshot before and after edits (or 🧹 Force GC) to open dotMemory’s Snapshot Comparison showing exact New (+), Survived, and Dead (-) objects and byte deltas.

- **What:** Object-level heap diffing across every heap category (`StateSlot`, `ViewVNode`, `StyleToken`, `ProofAST`, `DataSourceCache`).
- **Why:** Immediately proves whether an operation leaked retained objects or cleaned them up cleanly.
- **How:** compareDotMemorySnapshots() tracks object IDs across snapshots and ranks top growing allocations.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Capture Snap #1, interact or edit your graph, capture Snap #2, and check New/Survived/Dead deltas.

#### Step 3: Inspect Dominator Tree (Biggest Retained Objects)

Review the Dominator Tree ranked by Retained Bytes and % of total heap to see which modules, collections, views, or caches dominate memory usage.

- **What:** Hierarchical Module → Object dominator breakdown with Shallow vs Retained KB.
- **Why:** Shows where optimizing a single dominator frees the largest subtree of retained bytes.
- **How:** Computes both Shallow Size and dominated Retained Size for every object in the Solution.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any child row in the Dominator Tree to jump to that node AND trace its GC Root path.

#### Step 4: Trace Shortest Retention Path to GC Root

Click any object in the Dominator Tree to display its exact BFS Shortest Retention Path (`GC Root → Module → Node → Target`) showing why it stays alive in memory.

- **What:** Exact dotMemory "Shortest Paths to Roots" retention chain.
- **Why:** Answers the #1 memory debugging question: "Why wasn’t this object garbage-collected?"
- **How:** findShortestRetentionPath() runs upward BFS along `retainedByIds` to `gc_root::solution`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any suspected leaked node to verify which module or parent wire is keeping it alive.

#### Step 5: Auto-Fix Leak & Traffic Inspections (MEM001–MEM005)

Review automatic dotMemory inspections (Unbounded Collections, Unshared Styles, Leaked Orphan Nodes, High Fan-Out, Large Payloads) and click Fix to reclaim bytes cleanly.

- **What:** 5 automated memory inspections with 1-click undoable Auto-Fixes (`MEM002` CoW StyleToken, `MEM003` Orphan Prune).
- **Why:** Turns memory profiling insights into instant verified heap optimizations.
- **How:** applyDotMemoryAutoFix() applies the fix and captures a fresh Post-Fix snapshot automatically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use the MEM002 Fix button to promote duplicate view styles into a shared Rule 8 CoW StyleToken.

#### Step 6: Toggle Canvas Memory Heat Overlay & Export `.heapsnapshot`

Click 🧠 Mem Heat to show retained KB badges directly on canvas nodes, click ⬇ .heapsnapshot to export JSON, or call `leanui_profile_dotmemory_heap` via MCP.

- **What:** Spatial Canvas Memory Pressure overlay + `.heapsnapshot.json` export + full CLI/MCP parity.
- **Why:** Makes heavy memory consumers visually unmistakable right on your architecture diagram.
- **How:** Applies `.mem-heavy` / `.mem-mod` outlines and `🧠 X.XKB` inline pills across all canvas nodes.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use `leanui profile <preset> --mode memory --heapsnapshot heap.json` to archive heap snapshots in CI.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 🧠 dotMemory (Alt+Shift+M) to inspect Total Managed Heap & Rule 8 CoW savings | `[data-prof-tab="memory"], #panel-profiler` | 1900ms |
| 2 | Capture 📸 Get Snapshot to populate New / Survived / Dead Snapshot Comparison | `#dmGetSnapBtn, #panel-profiler` | 2000ms |
| 3 | Inspect Dominator Tree & Shortest Retention Path to GC Root | `#dmRetentionPathBox, #panel-profiler` | 2100ms |
| 4 | Toggle 🧠 Mem Heat to show retained KB telemetry pills directly on canvas nodes | `#dmMemHeatBtn, #panel-profiler` | 2100ms |
| 5 | Turn off Mem Heat cleanly after inspection | `#dmMemHeatBtn, #panel-profiler` | 1600ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+M` | Open JetBrains dotMemory Heap & Leak Profiler |
| `Alt+Shift+P` | Cycle Canvas Heat Overlay (Off → Perf → Memory) |

- **Pro Tip:** Run `leanui_profile_memory_inspections` with `autoFixRuleId: "MEM002"` via MCP to let AI agents optimize view style sharing automatically.
- **Pro Tip:** Take a dotMemory snapshot before and after inserting a new feature to verify zero unexpected LOH allocations.

---

## 12. Transactional Undo / Redo Timeline & Diff Preview

> **Preview exact Graph, .lui, and Lean 4 diffs plus live Canvas Ghost highlights for every past Undo and future Redo state before jumping N steps.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Interactive Transactional Undo/Redo Preview System displaying semantic transaction labels, Graph structural deltas, `.lui` unified diffs, Lean 4 proof diffs, and live Canvas Ghost overlays before jumping N steps backward or forward.

**When to use:** Use whenever reviewing a sequence of refactorings, checking what an Undo/Redo will change in `.lui` or Lean 4, or jumping multiple steps in one click.

### Key Concepts

- **Semantic Transaction Labels:** Every AST refactoring records its human-readable summary, category, and domain (`graph`, `lui`, `lean4`, `cross`).
- **Multi-Representation Preview:** Preview Graph, `.lui`, and Lean 4 unified diffs side-by-side before reverting or redoing.
- **Atomic N-Step Jump:** Jump directly to any past or future state while preserving every intermediate checkpoint on the opposite stack.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Undo / Redo Timeline Preview (▾ or Ctrl+Alt+Z)

Click the compact ▾ button right next to ↶ ↷ in the top bar (or press Ctrl+Alt+Z) to inspect your full Undo Stack (Past), HEAD, and Redo Stack (Future) with semantic transaction labels.

- **What:** Visual multi-step Undo/Redo transaction explorer with zero toolbar clutter.
- **Why:** Blindly mashing Ctrl+Z loses track of what each step changed; the Timeline Preview lets you see every labeled edit and jump N steps safely.
- **How:** Every AST refactoring and graph edit pushes a labeled `GraphSnapshotMeta` record onto `state.history`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press Ctrl+Alt+Z at any moment to compare HEAD against any prior or undone state.

<!-- screen: refactor-undo-redo-preview | Transactional Undo / Redo Timeline Preview — Multi-Step History with Live Graph, .lui & Lean 4 Diffs -->

#### Step 2: Inspect Graph, .lui & Lean 4 Diffs Before Jumping

Select any Undo or Redo row to preview the exact node/wire delta, `.lui` line diff, and Lean 4 proof diff between HEAD and that checkpoint—with live Canvas Ghost highlights.

- **What:** Live `previewUndoRedoStep()` diff across all three LeanUI representations.
- **Why:** Guarantees you never accidentally revert an important Lean 4 invariant or UI edit.
- **How:** Switch freely between ⬡ Graph, λ .lui, and ∀ Lean 4 diff tabs inside the preview popover.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Look at the `+ / −` line counters on the `.lui` and `Lean 4` tabs to spot proof-affecting steps instantly.

#### Step 3: Inspect Live Canvas Ghost Highlights on Target Checkpoint

While previewing any Undo or Redo checkpoint, LeanUI overlays amber (`~ MOD`), emerald (`+ ADD`), and crimson (`− DEL`) badges directly on the visual canvas nodes.

- **What:** Real-time spatial preview of node additions, modifications, and removals.
- **Why:** Lets you verify visual layout and dataflow consequences before restoring a historical snapshot.
- **How:** Automatically clears all ghost badges when you close the popover or commit the jump.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click different checkpoints in the left timeline to animate the spatial diff live on the canvas.

#### Step 4: Jump N Steps Backward or Forward in One Atomic Click

Click ↶ Undo N Step(s) or ↷ Redo N Step(s) to jump straight to your chosen checkpoint while preserving the entire opposite stack so you can jump right back if needed.

- **What:** Atomic multi-step transactional time-travel (`jumpHistory`).
- **Why:** Moves effortlessly across multiple edits without losing intermediate history.
- **How:** Every intermediate snapshot is preserved cleanly on the Redo/Undo stack with its original label.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Combine with JetBrains Local History Labels for long-term named milestones across sessions.

#### Step 5: Track Semantic Labels & Domain Badges Across Edits

Every AST refactoring stamps its exact summary, category, and domain (`cross`, `graph`, `lui`, `lean4`) onto the snapshot so standard `Cmd/Ctrl+Z` toasts also tell you precisely what changed.

- **What:** Human-readable labeled transaction history integrated with standard Undo/Redo shortcuts.
- **Why:** Eliminates guesswork when rapidly iterating across visual canvas, `.lui` code, and Lean 4 proofs.
- **How:** Stored in `GraphSnapshot.meta` with full backward compatibility.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Watch the semantic toast notification whenever you press `Cmd/Ctrl+Z` or `Cmd/Ctrl+Shift+Z`.

#### Step 6: Jump Directly Between Undo/Redo Preview and AST Refactoring

Click 🛠 AST Refactor… inside the Timeline Preview header to start a new refactoring immediately after rolling back to any clean baseline.

- **What:** Tight iterative loop between Transactional Undo/Redo Preview and the 22-transform AST Refactoring Workbench.
- **Why:** Encourages fearless architectural exploration with mathematically verified safety nets.
- **How:** Backed by `previewUndoRedoStep` in `@leanui/core`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Try rolling back, trying an alternative Lean 4 lemma extraction, and comparing both diffs.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Undo / Redo Timeline Preview (Ctrl+Alt+Z / topbar ▾) | `#historyPreviewBtn` | 2000ms |
| 2 | Inspect live .lui unified diff for any historical checkpoint | `[data-ur-tab="lui"], #undoRedoPreviewPopover` | 2000ms |
| 3 | Switch to ∀ Lean 4 diff tab to inspect proof deltas | `[data-ur-tab="lean4"], #undoRedoPreviewPopover` | 2000ms |
| 4 | Inspect Graph delta cards and Canvas Ghost highlights | `[data-ur-tab="graph"], #undoRedoPreviewPopover` | 1900ms |
| 5 | Close popover cleanly | `#urCloseBtn` | 1400ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+Z` | Toggle Undo / Redo Timeline & Live Diff Preview |
| `Cmd/Ctrl+Z` | Undo 1 Step with Semantic Toast |
| `Cmd/Ctrl+Shift+Z` | Redo 1 Step with Semantic Toast |

- **Pro Tip:** Use Canvas Ghost Preview inside the Undo/Redo Popover to see visually which nodes will revert before clicking Undo.
- **Pro Tip:** Switch to the ∀ Lean 4 diff tab inside Undo/Redo Preview to verify whether rolling back restores or removes a formal theorem.

