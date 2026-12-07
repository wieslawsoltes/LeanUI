# Track 6 · Automated Testing Studio, Debugger, SCM/Git & Terminal

Run deterministic time-travel debugging, visual regression diffs, Playwright/Appium/Universal E2E test suites, visual graph Git diffs, and integrated WebContainer/TUI terminals.

<!-- screen: track-testing-e2e | Track 6 Live Studio Screen · Automated Testing Studio, Visual Regression & E2E Proof Runner -->

## Included Feature Tutorials (5 Modules)

1. **State & Invariant Time-Travel Timeline** (6 steps · 5 showcase beats · `beginner`)
2. **Omnidirectional Debugger & Breakpoints** (6 steps · 5 showcase beats · `intermediate`)
3. **Automated Testing Studio & Universal E2E** (6 steps · 5 showcase beats · `intermediate`)
4. **Interactive Scratchpad & Live Fixtures** (6 steps · 5 showcase beats · `intermediate`)
5. **Integrated Multi-Terminal & Virtual FS** (6 steps · 5 showcase beats · `intermediate`)

---

## 1. State & Invariant Time-Travel Timeline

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

## 2. Omnidirectional Debugger & Breakpoints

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

## 3. Automated Testing Studio & Universal E2E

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

## 4. Interactive Scratchpad & Live Fixtures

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

## 5. Integrated Multi-Terminal & Virtual FS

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

