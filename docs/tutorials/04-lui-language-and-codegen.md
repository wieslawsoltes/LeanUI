# Track 4 · .lui Graph Language, LSP 3.17 & 45-Target CodeGen

Round-trip effortlessly between visual graphs and textual `.lui` source code with LSP 3.17 diagnostics, 8 Lean 4 compiler certificates, and deterministic multi-framework code generation.

<!-- screen: track-codegen-lui | Track 4 Live Studio Screen · Bidirectional Graph ⇄ .lui Split Editor & Lean 4 Compiler Proofs -->

## Included Feature Tutorials (11 Modules)

1. **Bidirectional Graph ⇄ .lui Split Editor & LSP** (7 steps · 6 showcase beats · `intermediate`)
2. **Full-Screen .lui Studio & Compiler Proofs** (6 steps · 5 showcase beats · `intermediate`)
3. **Live Multi-Target Code Panel (45 Platforms)** (6 steps · 5 showcase beats · `beginner`)
4. **Full-Space Multi-Target Code Document View** (6 steps · 5 showcase beats · `intermediate`)
5. **45-Platform Export Wizard & Verified CodeGen** (6 steps · 5 showcase beats · `intermediate`)
6. **Organizer Archives, Capabilities, Snippets & Test Navigator** (6 steps · 5 showcase beats · `intermediate`)
7. **JetBrains Local History & Parameterized Live Templates** (6 steps · 5 showcase beats · `beginner`)
8. **JetBrains .http Client & Typed DataSource Generator** (6 steps · 5 showcase beats · `intermediate`)
9. **AST Refactoring Engine (Visual Graph, .lui & Lean 4)** (6 steps · 5 showcase beats · `intermediate`)
10. **In-Browser LLVM Native Binary Compiler (Linux, Windows & macOS)** (6 steps · 5 showcase beats · `advanced`)
11. **In-Browser Mobile Native Packaging (Android .apk & iOS .ipa)** (6 steps · 5 showcase beats · `intermediate`)

---

## 1. Bidirectional Graph ⇄ .lui Split Editor & LSP

> **Author SpecGraphs in LeanUI Graph Language (.lui) side-by-side with live visual graph sync & LSP 3.17.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `7` · **Automated Showcase:** `6 beats`

**Summary:** A bidirectional textual DSL (.lui) for defining any LeanUI SpecGraph (all 246 NodeKinds, typed wires, embedded Lean 4 theorems, and layout coordinates) powered by an isomorphic LSP 3.17 engine.

**When to use:** Use λ .lui Split when you want keyboard-speed text editing, refactoring, diffs, and AI/code-review workflows without giving up live visual graph feedback.

### Key Concepts

- **100% Lossless Bijection:** Every node, property, port wire, and @(x, y) coordinate round-trips losslessly between Graph and .lui source.
- **Isomorphic LSP 3.17 Engine:** Same TypeScript LSP powers Studio IntelliSense AND `@leanui/lsp-server` for VS Code, Neovim, Zed, and Helix.

### Step-by-Step Visual Walkthrough (7 Steps)

#### Step 1: Enter Bidirectional Graph ⇄ .lui Split Mode

Click λ .lui in the stage switcher to open the LeanUI Graph Language (.lui) editor side-by-side with the live Node Graph. Edit text or drag nodes—both sides stay 100% in sync.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

#### Step 2: Space-First Toolbar: Swap, Outline, Hints & Wrap

Toggle the Document Symbols Outline, Rule-8 & GraphIR Inlay Hints, Word Wrap, or click ⇄ to swap Graph and .lui sides. Drag the center splitter to allocate exact code width.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

#### Step 3: Collapsible Proofs (8/8), Problems & GraphIR Pipeline Drawer

Click λ Proofs, Problems, or ⚙ Pipeline in the editor footer to inspect all 8 live compiler soundness theorems, LSP 3.17 diagnostics with 1-click Quick Fixes, and eBPF/WCET LLVM stats.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

#### Step 4: LSP 3.17 IntelliSense, Hover & Go-to-Definition

Inside the `.lui` code area, press `Ctrl+Space` for full 246-NodeKind & port completions, hover symbols for GraphIR rank & port tables, or press `F12` to jump to any declaration.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

**Shortcut:** `Ctrl+Space · F12`

#### Step 5: Drag the Split Divider & Swap Sides (`⇄`)

Drag `#designSplitResizer` to widen the `.lui` editor or Graph canvas, or click `⇄` to put code on the left and graph on the right. Every preference auto-saves on reload.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

#### Step 6: Real-Time Diagnostics & 1-Click LSP Quick Fixes

Open the Problems drawer tab to inspect `LUI001–LUI012` syntax, port-type, and Rule-8 diagnostics—and apply 1-click LSP Quick Fixes directly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

#### Step 7: Expand Full-Width or Download `.lui` & Compiler Proofs

Click "Split" in the top-left of the `.lui` bar to expand full-width (`.lui` Studio), or export `.lui`, `_compiler_proof.lean`, and `proof_carrying.ll` directly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Edit your current module’s nodes & wires rapidly in `.lui` syntax alongside the live graph.

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Bidirectional Graph ⇄ .lui Split Mode | `#stageLuiSplitBtn` | 2000ms |
| 2 | Toggle the Document Symbols Outline to navigate every node & wire | `#luiEditorStage [data-lui-outline]` | 2200ms |
| 3 | Inspect all 8 Compiler Soundness Proofs inside the collapsible Bottom Drawer | `#luiEditorStage [data-lui-dtab="proof"]` | 2400ms |
| 4 | Check the GraphIR & Proof-Carrying LLVM Pipeline telemetry live | `#luiEditorStage [data-lui-dtab="pipeline"]` | 2200ms |
| 5 | Swap Graph ⇄ .lui sides cleanly with 1 click—auto-saved across page reloads | `#luiEditorStage [data-lui-swap-split]` | 2100ms |
| 6 | Zero diagnostics across syntax, port types & Rule-8 stratification in Problems | `#luiEditorStage [data-lui-dtab="problems"]` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl+Space` | Trigger LSP IntelliSense completions for all 246 NodeKinds & ports |
| `F12 / F2` | Go to Definition / Symbol-wide Rename across declarations & wires |
| `Shift+Alt+F` | Format .lui document cleanly |

- **Pro Tip:** All .lui UI preferences (Outline, Inlay Hints, Word Wrap, Drawer height/tab, and split ratio) auto-save across reloads.
- **Pro Tip:** Click any symbol in the Outline sidebar to jump both the code cursor and the Graph Canvas selection to that node.

---

## 2. Full-Screen .lui Studio & Compiler Proofs

> **Expand .lui full-width with Outline, Inlay Hints, Format, Rename (F2) & Lean 4 compiler proofs.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A full-width .lui code editing environment with auto-enabled Symbols Outline, GraphIR/Rule-8 Inlay Hints, LSP refactoring (Format, Rename, Go-to-Def, Quick Fixes), and 1-click Lean 4 compiler verification.

**When to use:** Use Full .lui Mode when authoring large graphs in text, refactoring identifiers across dozens of wires, or auditing compiler proofs.

### Key Concepts

- **8 Compiler Soundness Theorems:** Every .lui compilation emits formal Lean 4 theorems certifying syntax, types, Rule 8 atomics, GraphIR, and bijection.
- **External Editor LSP Parity:** Run `leanui-lsp --stdio` to get identical `.lui` editing inside VS Code, Neovim, Zed, or Helix.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Expand .lui Editor to Full Workspace Width

In Full .lui Mode, the code editor spans the entire center stage with Symbols Outline and Rule-8/GraphIR Inlay Hints enabled automatically for maximum code clarity.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.

#### Step 2: IDE-Grade LSP Refactoring: Format, Rename & Refs

Use Format, Rename (F2) to refactor any node name or `@id` across all wires safely, and Find References to locate every incoming/outgoing connection.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.

**Shortcut:** `F2 (Rename) · ⇧⌥F (Format)`

#### Step 3: Certify All 8 Compiler Proofs in Real Lean 4

Click λ Prove inside the .lui toolbar to discharge all 8 compiler soundness theorems (parse soundness, 246-kind registry, Rule 8 atomics, wire types, GraphIR, bijection & LSP coverage) in Lean 4.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.

**Tip:** Download `.lui`, `_compiler_proof.lean`, or proof-carrying `.ll` directly from the toolbar & drawer.

#### Step 4: Rule-8 Atomic Tier & GraphIR DAG Rank Inlay Hints

Toggle Inlay Hints to see inline annotations like `/* Atomic · rank:0 */` and port compatibility checks right beside every declaration and wire.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.

#### Step 5: Inspect the End-to-End Compiler & LLVM Pipeline Drawer

Open ⚙ Pipeline in the bottom drawer to verify 100% lossless Graph ⇄ `.lui` bijection, GraphIR 7/7 checks, and eBPF/WCET LLVM IR metrics.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.

#### Step 6: Use the Exact Same LSP in VS Code, Neovim, Zed & Helix

Run `leanui-lsp --stdio` locally to edit exported `.lui` files in your favorite desktop editor with identical completions, hover cards, rename, and Lean 4 proofs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Refactor identifiers across your current app’s wires safely using full-width `.lui` Studio.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Expand .lui Language Studio full-width with Outline & Inlay Hints active | `#luiEditorStage` | 2200ms |
| 2 | Format, Rename (F2), and inspect References powered by LSP 3.17 | `#luiEditorStage [data-lui-format], #luiEditorStage .lui-toolbar` | 2200ms |
| 3 | Click λ Prove to verify all 8 compiler soundness theorems in Lean 4 | `#luiEditorStage [data-lui-prove-all]` | 2200ms |
| 4 | Open the Compiler Proofs (8/8) drawer to audit every verified compiler theorem | `#luiEditorStage [data-lui-dtab="proof"]` | 2200ms |
| 5 | Inspect GraphIR 7/7 checks & Proof-Carrying LLVM telemetry in ⚙ Pipeline | `#luiEditorStage [data-lui-dtab="pipeline"]` | 2200ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `F2` | Rename symbol safely across declarations and wires |
| `F12` | Go to symbol definition |
| `Ctrl+Space` | Open LSP IntelliSense autocomplete popup |

- **Pro Tip:** Click "Split" in the top-left of the .lui toolbar anytime to return to side-by-side Graph ⇄ .lui editing.
- **Pro Tip:** Read the 10-chapter .lui Handbook in the Docs Portal for complete EBNF grammar and CLI/MCP recipes.

---

## 3. Live Multi-Target Code Panel (45 Platforms)

> **Inspect live generated Lean 4, React, HTML, Uno 7, FerroUI, Osprey, SwiftUI, Flutter, Rust TUI & LLVM IR.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A docked live code inspector covering all 45 LeanUI CodeGen targets—including Formal Proof Languages (Lean 4, Osprey, Dafny, Verus, F*), Web, Desktop, Mobile, TUI, Native Systems, and Proof-Carrying LLVM IR.

**When to use:** Keep the Code panel open while editing graphs to verify generated signatures, inspect Lean 4 theorems, or compare multiple frameworks live.

### Key Concepts

- **45 Zero-Bloat Targets:** Every target uses native stock controls by default and shares consistent semantics derived from one SpecGraph.
- **Native Formal Verification Targets:** Languages like Osprey emit native built-in verification constructs instead of redundant boilerplate.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Focus the Live Code Panel

The Code panel in the Right Dock streams live, zero-bloat generated source code for all 45 targets as you edit your graph.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.

#### Step 2: Switch Any of 45 Targets or Compare Multi-Target Splits

Use the target dropdown or quick chips to jump between Lean 4, HTML, React TSX, Uno 7, FerroUI, Osprey (native Lean verification), SwiftUI, Flutter, TUI, and LLVM IR. Shift-click a chip to view multiple targets side-by-side.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.

**Tip:** Double-click any target tab to open it as a full-screen Code Document.

#### Step 3: Bidirectional Node ⇄ Code Source Maps

Selecting any node on the canvas highlights its exact generated lines across Lean 4, TypeScript, XAML, Rust, Osprey, or LLVM IR automatically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.

#### Step 4: One-Click Multi-Platform Comparison Stacks

Click the Split Targets menu in the Code bar to compare curated stacks simultaneously (Web Stack, .NET Desktop, Mobile Native, Rust TUI, or Systems/LLVM IR).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.

#### Step 5: Native Formal Verification CodeGen (Osprey, Dafny, Verus)

Select Osprey or Lean 4 in the target picker to see how LeanUI leverages built-in formal verification constructs natively instead of generating verbose boilerplate.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.

#### Step 6: Expand Any Target into Full-Space Code Mode (`Alt+4`)

Double-click any target tab or click Code (`Alt+4`) in the stage switcher to read and diff generated files across the full width of Studio.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare generated code for your current app across Lean 4, Osprey, React, Uno, FerroUI & LLVM IR.

**Shortcut:** `Alt+4`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Focus the Live Code Panel in the Right Dock | `#panel-code, #dockRight` | 1800ms |
| 2 | Choose from 45 target platforms—or Shift-click to split-compare targets live | `#codePanelTargetStrip, #panel-code` | 2400ms |
| 3 | Select any node on the canvas to highlight its exact generated code lines | `.graph-node, #panel-code` | 2200ms |
| 4 | Compare multiple targets side-by-side or inspect Osprey/Lean native verification | `#codePanelTargetStrip, #panel-code` | 2100ms |
| 5 | Expand into Full-Space Code Stage (Alt+4) for wide side-by-side columns | `#stageCodeBtn` | 2100ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Shift+Click Target` | Split-compare multiple code targets inside the Code dock |
| `Double-Click Target` | Open target as a full-space Code Document tab |

- **Pro Tip:** Use the Quick Multi-Platform Stacks menu in the Code bar to compare entire stacks (e.g., Web, Mobile, .NET, TUI, or Systems/LLVM) in one click.
- **Pro Tip:** Enable Line Diff Gutter to see live green/red code deltas against your last VCS commit.

---

## 4. Full-Space Multi-Target Code Document View

> **Compare multiple generated targets in full-width columns with live line diffs & source maps.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A full-width multi-column code document stage for reading, comparing, diffing, and exporting generated code across all 45 LeanUI platforms simultaneously.

**When to use:** Use Code Stage when reviewing generated Lean 4 modules, comparing cross-platform output side-by-side, or inspecting per-target configuration options.

### Key Concepts

- **Multi-Column Comparison:** Pin Lean 4, Osprey, React TSX, LLVM IR, or any combination in synchronized side-by-side columns.
- **Target Config Options:** Customize framework dialects (Uno Reactor vs MVVM, FerroUI rsx! vs Builder, LLVM proof-carrying profile) live.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Switch to Full-Space Code Mode (Alt+4)

Click Code in the stage switcher to dedicate the entire center stage to generated code—ideal for reviewing full Lean 4 proofs alongside React, Osprey, Uno 7, FerroUI, or LLVM IR.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Review multi-target code diffs and dialect options for your current module.

**Shortcut:** `Alt+4`

#### Step 2: Pin Multiple Targets in Columns or Grid

Toggle multiple targets in the Code Document toolbar to compare implementations side-by-side, filter by platform category, and configure target-specific options.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Review multi-target code diffs and dialect options for your current module.

#### Step 3: Download Single Files or Complete Project Bundles

Copy any generated artifact to clipboard or download complete buildable project archives directly from each column header.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Review multi-target code diffs and dialect options for your current module.

#### Step 4: Filter Across 45 Targets by Platform Category

Use the category pills (All, Formal, Web, Desktop, Mobile, TUI, Systems/LLVM) to narrow down the exact platforms relevant to your deployment.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Review multi-target code diffs and dialect options for your current module.

#### Step 5: Live VCS Line Diff Gutters Across Every Generated Target

Toggle Diff Mode to inspect green/red line additions and removals against your last VCS commit across Lean 4, React, Uno, FerroUI, and LLVM IR simultaneously.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Review multi-target code diffs and dialect options for your current module.

#### Step 6: Export Buildable `.zip` Archives via Export Wizard

When your multi-target review looks clean, open Export ▾ → Export Wizard to download build-ready project archives with manifests and CI tests.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Review multi-target code diffs and dialect options for your current module.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Enter Full-Space Code Document Mode (Alt+4) | `#stageCodeBtn` | 2000ms |
| 2 | Compare multiple target platforms side-by-side in full-width columns | `#codeDocumentStage` | 2400ms |
| 3 | Filter categories, configure dialect options & export buildable code | `#codeDocumentStage` | 2000ms |
| 4 | Pin Lean 4, Osprey, React TSX & LLVM IR in synchronized full-width columns | `#codeDocumentStage` | 2200ms |
| 5 | Return to Graph Mode anytime via Alt+1 or export directly via Export ▾ | `#stageGraphBtn, #exportMenuBtn` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+4` | Enter Full-Space Code Document Mode |
| `Alt+1` | Return immediately to the Graph Canvas |

- **Pro Tip:** Combine Code Stage with Document Splits (◫) to keep your Visual Graph open on the left and multi-target Code on the right.
- **Pro Tip:** Your pinned targets and column layout persist automatically across page reloads.

---

## 5. 45-Platform Export Wizard & Verified CodeGen

> **Configure and export complete .zip projects across 45 platforms including Osprey & formal targets.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A unified 45-platform Export Wizard generating complete, stock-default, zero-bloat projects (.zip) with extensible native formal verification support for Osprey, Lean 4, Dafny, Rust Verus, F*, and Proof-Carrying LLVM IR.

**When to use:** Use the Export Wizard when ready to build, deploy, or hand off verified production applications to any native, web, mobile, TUI, or systems toolchain.

### Key Concepts

- **Extensible Formal Verification CodeGen:** Targets with built-in proof kernels (like Osprey) leverage native verification directly without duplicating boilerplate.
- **Multi-Screen Solution Exports:** Export entire multi-project Solutions into unified React, Uno Platform 7, or FerroUI workspace archives.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch the Multi-Target Export Wizard (45 Platforms)

Open Export ▾ → Export Wizard to select any subset of 45 target platforms—Web, .NET, Rust, Mobile, Desktop, TUI, Formal Verification (Osprey, Lean 4, Dafny, Verus), and LLVM IR.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Configure and export production-ready project bundles directly from your active app.

#### Step 2: Configure Per-Target Options & Formal Verification Mode

Customize package names, UI framework dialects, and formal verification emission (using native built-in verification for Osprey/Dafny/Verus instead of redundant boilerplate).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Configure and export production-ready project bundles directly from your active app.

#### Step 3: Export Single Target or All-45 Bundle (.zip)

Download a ready-to-build `.zip` project complete with build manifests, Lean 4 proof specs, and automated test suites—or export all 45 targets in one archive.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Configure and export production-ready project bundles directly from your active app.

#### Step 4: Native Formal Verification Targets (Zero Boilerplate)

Targets with built-in proof kernels—like Osprey, Lean 4, Dafny, Rust Verus, and F*—emit native contracts and proofs automatically, while standard targets emit clean stock UI code.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Configure and export production-ready project bundles directly from your active app.

#### Step 5: Multi-Screen Solution Archives (React, Uno 7 & FerroUI)

Export your entire multi-screen Solution into a single buildable React, Uno Platform 7 (.NET 10 Reactor or MVVM/XAML), or FerroUI (Rust) workspace `.zip`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Configure and export production-ready project bundles directly from your active app.

#### Step 6: Headless CI Parity with `@leanui/cli`

Every export available in the wizard can also run headlessly in GitHub Actions or the integrated Terminal via `leanui codegen` so builds stay 100% reproducible.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Configure and export production-ready project bundles directly from your active app.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the 45-Platform Export Wizard from Export ▾ | `#exportMenuBtn` | 2000ms |
| 2 | Configure platform dialects, formal verification targets & output structure | `dialog[open], #exportMenuBtn` | 2500ms |
| 3 | Download clean, zero-bloat .zip projects ready to build | `#exportMenuBtn` | 1800ms |
| 4 | Inspect Osprey / Lean 4 native formal verification output live in the Code panel | `#panel-code, #dockRight` | 2200ms |
| 5 | Run identical multi-target codegen headlessly from the integrated Terminal or CI | `#panel-terminal, #dockBottom` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Export ▾ → Export Wizard` | Open 45-Platform Export & Configuration Wizard |
| `Export ▾ → All 45 Targets (.zip)` | Download a complete multi-platform archive in one click |

- **Pro Tip:** Use the search box inside Export ▾ to jump straight to any specific exporter (e.g., "osprey", "uno", "ferro", "lakefile").
- **Pro Tip:** Every exported project can also be generated headlessly in CI via `@leanui/cli`.

---

## 6. Organizer Archives, Capabilities, Snippets & Test Navigator

> **Audit Signing & Capabilities, archive signed releases across 6 Publish Profiles, insert verified Code Snippets (⇧⌘L), and run Solution Test Diamonds (Alt+⇧+T).**
> **Difficulty:** `intermediate` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Delivers Xcode Organizer (Signing & Capabilities Least-Privilege Audit, Versioned Release Archives with Release Notes), Visual Studio Publish Profiles, Verified Code Snippets (⇧⌘L), and Xcode Test Navigator (Alt+Shift+T).

**When to use:** Use Snippets to scaffold verified patterns fast, Test Navigator to verify all invariants & theorems, and Organizer to audit entitlements & cut signed Release Archives.

### Key Concepts

- **Signing & Capabilities Audit:** 8 platform entitlements audited against real graph nodes for least-privilege compliance.
- **Publish Profiles & Archives:** 6 target channels with SHA-verified Release Archives and downloadable .md/.json manifests.
- **Verified Code Snippets:** 6 curated multi-node Graph + .lui patterns inserted undoably in one click.
- **Test Navigator Diamonds:** Executes every invariant, proof rule, theorem, and validator across the Solution with click-to-jump.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Xcode Signing & Capabilities Least-Privilege Audit

Open 📦 Organizer (Alt+Shift+O) to audit all 8 platform entitlements against your graph’s real nodes—automatically flagging missing or excess capabilities.

- **What:** 8 declarative App Capabilities audited against live DataSource, WebGPU, Media, and Lean 4 nodes.
- **Why:** Enforces strict least-privilege security before publishing to App Store, Microsoft Store, Play Store, or Web.
- **How:** auditGraphCapabilities() detects required entitlements and offers 1-click "+ Enable Missing".

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check your project’s Signing & Capabilities list before shipping to confirm Least-Privilege OK.

**Shortcut:** `Alt+Shift+O`

<!-- screen: ide-organizer-capabilities | Xcode Organizer — Signing & Capabilities Least-Privilege Audit, Publish Profiles & Release Archives -->

#### Step 2: Choose a Visual Studio Publish Profile

Select from 6 distribution channels: GitHub Pages, Apple App Store, Microsoft Store MSIX, Google Play, Native Rust/Cargo, or Docker Cloud WASM.

- **What:** Multi-channel Publish Profiles paired with target artifact format and signing requirements.
- **Why:** One verified LeanUI Solution ships cleanly to web, desktop, mobile, native, and cloud targets.
- **How:** DEFAULT_PUBLISH_PROFILES binds each channel to its destination, scheme, and artifact format.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Pick the distribution channel matching your release target and set semantic version + build number.

#### Step 3: Snapshot a SHA-Verified Release Archive & Notes

Click 📦 Archive Build to capture an immutable versioned archive with deterministic SHA-like hash, proof count, quality score, and downloadable .md / .json exports.

- **What:** Versioned Release Archive history with auto-generated Markdown Release Notes and JSON manifest.
- **Why:** Provides an auditable release record linking exact graph hashes to formal proof verification.
- **How:** createReleaseArchive() computes hash, quality score, and release notes, persisting them in ideWorkbench.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Create a Release Archive before deploying to download your Release Notes (.md) and Manifest (.json).

#### Step 4: Xcode Library / Visual Studio Code Snippets (⇧⌘L)

Open 🧩 Snippets in the Symbols panel (⇧⌘L) to browse 6 verified multi-node Graph & .lui snippets—from Bounded Counters to Safe Division Theorems—and insert in 1 click.

- **What:** Filterable snippet catalog with live .lui previews and undoable multi-node graph insertion.
- **Why:** Accelerates authoring verified ViewModel, UI, FSM, and Theorem patterns with zero wiring errors.
- **How:** instantiateIdeSnippet() clones nodes with fresh IDs, relative offsets, and pre-wired edges.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press ⇧⌘L in your project and click + Insert on any snippet to drop a verified pattern onto your canvas.

**Shortcut:** `⇧⌘L`

<!-- screen: ide-snippets-tests | Code Snippets Library (⇧⌘L) & Xcode Test Navigator / VS Test Explorer Pass/Fail Diamonds -->

#### Step 5: Xcode Test Navigator / VS Test Explorer (Alt+⇧+T)

Switch to ✓ Tests to run every Invariant, Proof Rule, Lean 4 Theorem, and Validator across all modules with live Pass/Fail diamonds.

- **What:** Solution-wide formal proof & invariant test runner with Pass Rate KPIs and Failed Only filtering.
- **Why:** Gives instant red/green test diamond feedback just like Xcode Test Navigator (⌘6) and VS Test Explorer.
- **How:** runSolutionTestNavigator() evaluates invariants against live ViewModel state and checks theorems for `sorry`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click ▶ Run All Proofs & Tests whenever you edit an action or invariant to verify 100% Pass Rate.

**Shortcut:** `Alt+Shift+T`

#### Step 6: Full Rule 11 Agent & MCP Tool Parity (93 Tools)

Organizer Archives, Capability Audits, Code Snippets, and the Test Navigator are all callable by AI agents via `@leanui/mcp-server`.

- **What:** Typed MCP tools: `leanui_archive_and_capabilities`, `leanui_insert_code_snippet`, and `leanui_run_test_navigator_and_peek`.
- **Why:** Enables autonomous CI release verification, snippet scaffolding, and test execution from any MCP client.
- **How:** Every tool invokes the exact same `@leanui/core` engine that powers Studio UI.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the built-in Studio Agent to insert a verified snippet, run all tests, and cut a release archive.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 📦 Organizer (Alt+Shift+O) to audit Signing & Capabilities | `[data-prof-tab="organizer"], #panel-profiler` | 2000ms |
| 2 | Create a SHA-Verified Release Archive with auto-generated Release Notes | `#idewCreateArchiveBtn, #panel-profiler` | 2100ms |
| 3 | Open Verified Code & Graph Snippets Library (⇧⌘L) | `[data-nav-tab="snippets"], #panel-navigate` | 2000ms |
| 4 | Switch to ✓ Test Navigator (Alt+Shift+T) and run all Solution proofs | `[data-nav-tab="tests"], #panel-navigate` | 2100ms |
| 5 | Inspect green Pass/Fail test diamonds across every module | `#idewNavBody .idew-list, #panel-navigate` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+O` | Open Organizer (Archives, Capabilities & Publish Profiles) |
| `⇧⌘L / Ctrl+Shift+L` | Open Verified Code & Graph Snippets Library |
| `Alt+Shift+T` | Run All Proofs & Invariants in Test Navigator |

- **Pro Tip:** Use the "Failed Only" toggle in Test Navigator to zero in on violated invariants or unfinished `sorry` proofs.
- **Pro Tip:** Download the Release Archive `.archive.json` alongside your CI artifact for a full formal-verification audit trail.

---

## 7. JetBrains Local History & Parameterized Live Templates

> **Expand interactive $VAR$/$MAX$ Live Templates (`state.inv`, `act.btn`, `thm.omega`) with live .lui previews and travel back via automatic Local History checkpoints.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Combines JetBrains Parameterized Live Templates ($VAR$ / $MAX$ interactive expansion with live .lui preview) and JetBrains Local History Time Machine (automatic timestamped checkpoints, labels, and 1-click restore).

**When to use:** Use Live Templates to scaffold customized verified patterns fast, and Local History to put labels and recover prior graph revisions without needing Git.

### Key Concepts

- **Parameterized Live Templates:** Interactive `$VAR$` / `$MAX$` templates (`state.inv`, `act.btn`, `state.slider`, `thm.omega`, `fsm.guard`) with live `.lui` preview.
- **Local History Time Machine:** Automatic, persisted revision timeline with structural delta summaries (`+3n 2w`), Put Label, and 1-click Restore.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Parameterized JetBrains Live Templates

Inside ⚡ JetBrains → ⚡ Templates, pick from 5 parameterized templates (`state.inv`, `act.btn`, `state.slider`, `thm.omega`, `fsm.guard`) with interactive `$PARAM$` fields.

- **What:** Live parameterized subgraph generators with instant `.lui` preview.
- **Why:** Unlike static snippets, Live Templates let you customize variable names, bounds, and labels BEFORE dropping nodes onto the canvas.
- **How:** previewLiveTemplateLui() substitutes every `$param$` token live as you type.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use `state.inv` whenever you need a brand-new bounded Nat state + clamped action + Lean 4 invariant.

<!-- screen: jb-local-history-templates | JetBrains Parameterized Live Templates ($VAR$/$MAX$) & Local History Time Machine -->

#### Step 2: Customize $VAR$ and $MAX$ Parameters Live

Edit `$varName$` (e.g. `shield`) and `$maxVal$` (e.g. `250`) and watch the `.lui` code preview update instantaneously with zero syntax errors.

- **What:** Live parameter binding table synchronized with generated `.lui` code.
- **Why:** Eliminates post-insert renaming of every node, expression, and invariant.
- **How:** Ensures unique sanitized Lean 4 identifiers automatically if a name already exists.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Customize the parameter fields to match your domain vocabulary before expanding.

#### Step 3: Expand the Live Template onto the Canvas

Click ⚡ Expand onto Canvas to instantiate all customized nodes and formal wires (`effect -> mutate`, `val -> check`) with `Verified (0 err)` and zero overlap.

- **What:** One-click customized subgraph expansion with automatic Local History recording.
- **Why:** Turns 3 minutes of manual wiring into a single 1-second verified expansion.
- **How:** expandLiveTemplate() uses exact port definitions and places nodes neatly beside existing content.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Expand `thm.omega` to drop a ready-to-verify Lean 4 omega theorem node anywhere in your graph.

#### Step 4: Open JetBrains Local History Time Machine

Switch to ⏱ History to see every automatic checkpoint recorded after refactors, template expansions, and code cleanups—even without Git commits.

- **What:** Independent automatic time-machine timeline tracking timestamp, trigger, and structural delta (`+3n 2w`).
- **Why:** Rescues you instantly from bad experiments even across page refreshes.
- **How:** Persisted inside `localHistory` in the `ideWorkbench` state slice (up to 30 revisions).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check ⏱ History whenever you want to compare or roll back an earlier state of your graph.

#### Step 5: Put Named Labels & 1-Click Restore Any Revision

Type a milestone label (like "Pre-Release Verified") and click + Put Label, or click ↺ on any row to restore your exact graph back to that moment.

- **What:** JetBrains VCS → Local History → Put Label & Revert workflow.
- **Why:** Creates crystal-clear recovery points before bold architectural changes.
- **How:** Restoring pushes the current state onto Undo so even a restore is reversible.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Put a Local History Label right before starting a complex refactoring session.

#### Step 6: Agentic Template Expansion & Checkpointing via MCP

AI agents can preview/expand Live Templates and put Local History labels using `leanui_jb_local_history_and_live_templates`.

- **What:** Full Rule 11 MCP parity for parameterized scaffolding and safe checkpointing.
- **Why:** Agents can record a Local History checkpoint before applying multi-step edits.
- **How:** Registered among LeanUI’s 101 typed MCP tools.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Studio Agent to expand `state.slider` with custom bounds for your app.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open ⚡ JetBrains → ⚡ Templates to customize $VAR$ & $MAX$ Live Templates | `[data-jb-sub="templates"], #panel-navigate` | 1900ms |
| 2 | Preview live .lui code & click ⚡ Expand onto Canvas | `#jbExpandTplBtn, #panel-navigate` | 2100ms |
| 3 | Switch to ⏱ History to inspect the automatic Local History revision | `[data-jb-sub="history"], #panel-navigate` | 2000ms |
| 4 | Click + Put Label to mark a named milestone in Local History | `#jbAddHistBtn, #panel-navigate` | 2000ms |
| 5 | Inspect structural deltas and 1-click ↺ Restore controls | `#idewNavBody .idew-list, #panel-navigate` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `⌘K → Live Templates` | Jump straight to Parameterized Live Templates |
| `⌘K → Local History` | Open JetBrains Local History Time Machine |

- **Pro Tip:** Use `thm.omega` to drop a formally closed Lean 4 theorem node parameterized with your exact upper bound.
- **Pro Tip:** Put a Local History Label before testing destructive Safe Delete operations so you can revert in one click.

---

## 8. JetBrains .http Client & Typed DataSource Generator

> **Author & run JetBrains .http scratch requests with {{env}} variables & response assertions, then generate a typed DataSourceNode directly onto your canvas.**
> **Difficulty:** `intermediate` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Brings JetBrains’ beloved built-in `.http` Client directly into LeanUI Studio with multi-request parsing, `{{env}}` expansion, automated response assertions, Lean 4 schema inference, and 1-click typed `DataSourceNode` generation.

**When to use:** Use whenever prototyping REST endpoints, verifying JSON payload contracts, or generating typed DataSource nodes directly onto your canvas.

### Key Concepts

- **JetBrains .http Scratch Format:** Separate named requests with `### Name`, declare `METHOD URL`, headers, and JSON body.
- **JSON-to-Lean4 Schema Inference:** Automatically maps response fields to `Nat`, `Int`, `Bool`, and `String` columns with seed rows.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Built-in JetBrains .http Client (Alt+⇧+H)

Press Alt+Shift+H or click 🌐 HTTP & Cleanup in Instruments to open the built-in JetBrains `.http` scratch editor and request runner.

- **What:** Multi-request `.http` scratch editor supporting `###` separators, `{{baseUrl}}` variables, headers, and JSON bodies.
- **Why:** Test API contracts right inside the IDE alongside your UI graph without switching to external REST tools.
- **How:** parseJetBrainsHttpFile() parses every `###` request block into clickable ▶ Run triggers.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press Alt+Shift+H anytime to draft or test REST endpoints for your current project.

**Shortcut:** `Alt+Shift+H`

<!-- screen: jb-http-client | JetBrains .http Scratch Client, Response Assertions, 1-Click Typed DataSource Generator & Code Cleanup -->

#### Step 2: Edit Standard JetBrains .http Request Syntax

Write `GET`, `POST`, `PUT`, `PATCH`, or `DELETE` requests separated by `### Request Name` with headers and JSON payloads—your scratch script persists automatically.

- **What:** Persistent `.http` scratchpad stored inside `ideWorkbench.httpScratchScript`.
- **Why:** Matches exact IntelliJ IDEA / Rider / WebStorm `.http` file conventions.
- **How:** Automatically expands `{{baseUrl}}` environment placeholders before execution.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Add a `### My Endpoint` block in the textarea to create a new runnable button immediately.

#### Step 3: Execute Any Request & Verify Response Assertions

Click any ▶ GET / POST button to execute the request in the deterministic offline-verified simulator and inspect HTTP status, latency, and automated assertion pills.

- **What:** Live response viewer with 2xx Status, Valid JSON, and Typed Schema assertion checks.
- **Why:** Works 100% deterministically offline with zero CORS blockers while prototyping.
- **How:** executeJetBrainsHttpRequest() infers exact Lean 4 field types (`Nat`, `Int`, `Bool`, `String`) from JSON values.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click ▶ GET Fetch Verified Inventory Items to inspect the live response and inferred columns.

#### Step 4: Inspect Inferred Lean 4 Types & JSON Payload

Review the formatted JSON response and inferred column types (`id:Nat`, `sku:String`, `stock:Nat`, `verified:Bool`) inside the response card.

- **What:** Automatic JSON-to-Lean4 schema inference engine.
- **Why:** Eliminates manual schema typing when wiring external REST payloads into LeanUI views and tables.
- **How:** Classifies non-negative integers as `Nat`, signed numbers as `Int`, booleans as `Bool`, and strings as `String`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Confirm the inferred schema badge matches every field your UI table or form expects.

#### Step 5: 1-Click Generate Typed DataSourceNode on Canvas

Click + Generate DataSource Node to turn the live HTTP response directly into a typed `datasource` node populated with its endpoint, inferred schema, and seed rows.

- **What:** Zero-boilerplate bridge from JetBrains `.http` client straight to LeanUI’s reactive graph.
- **Why:** Connects API prototyping directly into verified data grids, queries, and formal invariants in one click.
- **How:** generateDataSourceFromHttpResult() creates a clean non-overlapping `datasource` node and records Local History.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click + Generate DataSource Node and wire its `rows` port to a DataTable or DataQuery node.

#### Step 6: Agentic API Prototyping via `leanui_jb_http_client_and_schema`

AI agents can parse `.http` scripts, execute requests, verify assertions, and materialize typed `DataSourceNode`s via MCP.

- **What:** Complete Rule 11 MCP parity across the entire JetBrains workbench (101 total tools).
- **Why:** Lets agents scaffold end-to-end API-backed verified screens from a single `.http` spec.
- **How:** Exposed in `@leanui/mcp-server` as `leanui_jb_http_client_and_schema`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Studio Agent to run a `.http` request and wire the generated DataSource into a live table.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 🌐 HTTP & Cleanup (Alt+Shift+H) to edit JetBrains .http scratch requests | `[data-prof-tab="http_cleanup"], #panel-profiler` | 1900ms |
| 2 | Execute ▶ GET Fetch Verified Inventory Items with offline assertions | `[data-jb-run-http="req_1"], #panel-profiler` | 2100ms |
| 3 | Inspect HTTP 200 OK status, assertion pills & inferred Lean 4 schema | `#jbHttpResponseCard, #panel-profiler` | 2000ms |
| 4 | Click + Generate DataSource Node to drop a typed DataSource straight onto the canvas | `#jbGenDsFromHttpBtn, #panel-profiler` | 2100ms |
| 5 | Verify the newly created typed DataSourceNode right on the live graph | `#canvasViewport` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+H` | Open JetBrains .http Client & Code Cleanup |

- **Pro Tip:** After generating a DataSource node, open 📦 Organizer (Alt+Shift+O) to verify the `network_client` capability audit.
- **Pro Tip:** Use `POST` requests with custom JSON bodies to quickly test creation payloads and infer schemas for new entities.

---

## 9. AST Refactoring Engine (Visual Graph, .lui & Lean 4)

> **Execute 22 capture-avoiding AST refactorings across Visual Graph, .lui AST, and Lean 4 Proofs with live Graph / .lui / Lean 4 unified diffs and Canvas Ghost Preview.**
> **Difficulty:** `intermediate` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Complete AST Refactoring Engine spanning Visual Graph, `.lui` AST, and Lean 4 AST with 22 verified transforms, capture-avoiding rename, De Morgan negation, algebraic simplification, Lean 4 lemma extraction, live multi-representation unified diffs, checkable atomic edits, and Canvas Ghost Preview.

**When to use:** Use whenever renaming symbols, extracting computed metrics or helper Lean 4 lemmas, simplifying expressions, normalizing `.lui` AST, or restructuring graph subprograms safely.

### Key Concepts

- **Capture-Avoiding Cross-AST Rename:** Updates Graph nodes, ExprAst variables, Action assignments, `{bindings}`, `.lui` AST, and Lean 4 AST while never corrupting strings, comments, or `.property` members.
- **Lean 4 AST Parser & Rewriter:** Parses Lean 4 imports, declarations, binders, and tactic scripts to extract helper lemmas, generalize parameters, toggle theorem/lemma, convert proof modes, and harden tactics.
- **Transactional Dry-Run Preview:** Computes Graph diff, `.lui` Myers diff, Lean 4 Myers diff, safety audit, and formal proof impact before mutating workspace state.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch the Unified AST Refactoring Workbench (Ctrl+Alt+T)

Press Ctrl+Alt+T (or click 🛠 AST Refactor in Navigator, the .lui Editor toolbar, or the Proofs panel) to open all 22 AST refactorings grouped across Cross-AST, Visual Graph, .lui AST, and Lean 4 AST.

- **What:** Unified 22-transform AST refactoring catalog covering Visual Graph, .lui, and Lean 4 simultaneously.
- **Why:** Regex find-and-replace breaks string literals, member properties, comments, and proofs; AST rewriting guarantees capture-avoiding soundness across all 3 representations.
- **How:** Powered by ExprAst Rewriter, LuiProgramAst, and LeanUI’s recursive-descent Lean 4 AST Parser.

> **⚡ In Live Workspace Assist Mode (Your Open App):** You can launch AST Refactoring from any stage—Graph, .lui Split, or Proofs—and filter by domain.

<!-- screen: refactor-preview-diff | Unified AST Refactoring Workbench — Capture-Avoiding Rename with Live Graph, .lui & Lean 4 Unified Diff Preview -->

#### Step 2: Inspect Live Multi-Representation Diffs (Graph + .lui + Lean 4)

Type a new symbol name or parameter and watch Safety Checks, Formal Proof Impact, Atomic Checkable Edits, `.lui` unified `+`/`−` hunks, and Lean 4 AST hunks recompute live before touching a single node.

- **What:** Transactional dry-run planner (`planRefactoring`) with Myers line-by-line unified diffs.
- **Why:** Lets you verify that every ViewModel field, Action assignment, `{binding}`, `.lui` wire, and Lean 4 theorem updates cleanly BEFORE committing.
- **How:** Toggle individual edit checkboxes to apply only the exact subset of AST edits you want.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between ⬡ Graph & Edits, λ .lui AST Diff, and ∀ Lean 4 AST Diff inside the modal.

#### Step 3: Toggle Canvas Ghost Preview Before Committing

Click 👁 Ghost Preview on Canvas to highlight added (emerald), modified (amber), and removed (crimson) nodes directly on the live Visual Graph before applying.

- **What:** Live spatial diff overlay on canvas nodes (`+ ADD`, `~ MOD`, `− DEL`).
- **Why:** Gives instant spatial intuition of how a structural refactoring impacts your canvas architecture.
- **How:** applyRefactorGhostOverlayToDom() maps `SpecGraphDiff.statusByNodeId` directly to live node cards.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use Ghost Preview before running Extract Sub-Program, Wrap in Container, or Safe Delete.

#### Step 4: Run Dedicated Lean 4 AST Refactorings

Filter by Lean 4 AST to Promote Invariants to explicit `lean_theorem` nodes, Extract Helper Lemmas from tactic blocks, Generalize constants to typed `(bound : Nat)` binders, Toggle `theorem ↔ lemma`, Convert `tactic ↔ term`, or Harden `sorry`/bare `simp`.

- **What:** Real Lean 4 lexer, AST parser, and proof-preserving rewriter.
- **Why:** Eliminates repetitive theorem boilerplate and keeps formal proofs modular and sorry-free.
- **How:** Also available via CLI (`leanui refactor`) and MCP (`leanui_refactor_preview`, `leanui_refactor_apply`, `leanui_refactor_lean4_ast`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click 🛠 Refactor directly inside the Proofs panel header for 1-click Lean 4 theorem refactorings.

<!-- screen: refactor-lean4-lui-workbench | Lean 4 & .lui AST Refactorings — Promote Invariant to Lean 4 Theorem, Extract Lemma & Live Lean 4 AST Diff -->

#### Step 5: AST Refactorings Inside the .lui Editor & LSP 3.17

Open the `.lui` Code Editor and click 🛠 Refactor to run Canonical Declaration Sorting, Explicit LeanType Inference, Block ↔ Shorthand Conversion, and AST-Safe Rename via LSP 3.17.

- **What:** Native `.lui` AST transforms exposed both in Studio and `@leanui/lsp-server` (`refactor.rewrite`).
- **Why:** Keeps text-first `.lui` files 100% bidirectionally synchronized with the Visual Graph and Lean 4.
- **How:** Every applied refactoring records a semantic Undo/Redo transaction automatically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use `leanui refactor counter --kind lui_normalize_and_sort_ast` in CI or scripts.

#### Step 6: Automate Refactorings via CLI & Rule 11 MCP Tools

Run `leanui refactor <preset> --list` in CI or invoke `leanui_refactor_discover`, `leanui_refactor_preview`, `leanui_refactor_apply`, and `leanui_refactor_lean4_ast` from any MCP agent.

- **What:** Full CLI + 4 typed MCP tools (108 total) mirroring every Studio AST refactoring.
- **Why:** AI coding agents can inspect formal proof impact and `.lui` / Lean 4 diffs before mutating any workspace graph.
- **How:** Every MCP apply call returns a structured `UndoRedoTransaction` metadata record.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Ask the Studio Agent to run `leanui_refactor_preview` before applying large renames.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open Unified AST Refactoring Workbench (Ctrl+Alt+T) | `#jbOpenAstRefactorBtn, #panel-navigate` | 2000ms |
| 2 | Inspect live .lui AST unified diff (+ / − hunks) | `[data-ref-tab="lui"], #astRefactorModalBackdrop` | 2100ms |
| 3 | Inspect live Lean 4 AST unified diff (ViewModel & Invariants) | `[data-ref-tab="lean4"], #astRefactorModalBackdrop` | 2100ms |
| 4 | Toggle Canvas Ghost Preview to highlight affected nodes live | `#refGhostToggleBtn, #astRefactorModalBackdrop` | 1800ms |
| 5 | Apply refactoring atomically as a labeled Undoable transaction | `#refApplyBtn, #astRefactorModalBackdrop` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+T` | Open AST Refactoring Workbench & Live Diff Preview |
| `Ctrl+Alt+Z` | Open Transactional Undo / Redo Timeline Preview |

- **Pro Tip:** Use `leanui_refactor_preview` and `leanui_refactor_apply` via MCP so AI agents always audit formal proof impact before applying structural edits.
- **Pro Tip:** Check individual edit checkboxes in the preview dialog to cherry-pick exact AST changes.

---

## 10. In-Browser LLVM Native Binary Compiler (Linux, Windows & macOS)

> **Compile LeanUI graphs 100% client-side in the browser into real x86-64 & AArch64 machine code linked into ELF64, PE32+ (.exe), Mach-O 64 & Universal Fat binaries with live CPU emulator verification.**
> **Difficulty:** `advanced` · **Estimated Time:** `8 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Complete pure-TypeScript in-browser LLVM-like native binary compiler lowering LeanUI SpecGraphs to LLVM SSA IR, optimized x86-64 & AArch64 machine code, ELF64 (Linux), PE32+ (Windows), Mach-O 64 & Universal Fat (macOS), Android `.apk`, and iOS `.ipa` with live in-browser CPU emulator verification.

**When to use:** Use whenever compiling a verified LeanUI application to standalone native executables or auditing hardware disassembly, binary headers, and CPU execution equivalence directly in the browser.

### Key Concepts

- **SSA IR → Linear-Scan RegAlloc → Hardware ISA:** Lowers State, Actions, and Invariants into optimized SSA IR, allocates physical registers, and encodes genuine x86-64 & AArch64 opcodes.
- **Spec-Compliant Linkers & Ad-Hoc Signing:** Emits ELF64, PE32+ with KERNEL32 IAT, Mach-O 64 with SHA-256 CodeDirectory, and Universal Fat (`0xCAFEBABE`) binaries verified by real OS tools.
- **In-Browser CPU Emulator:** Decodes and executes the actual emitted `.text` bytes in virtual 64-bit RAM to prove bit-exact equivalence with SpecGraph.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the In-Browser LLVM Native Compiler (Alt+Shift+B)

Press Alt+Shift+B (or click ⚡ Native inside the bottom Instruments/Build dock) to open LeanUI’s zero-server native cross-compiler targeting Linux, Windows, macOS, Android, and iOS.

- **What:** End-to-end LLVM-like compiler pipeline (SSA IR → Optimizer → Linear-Scan RegAlloc → Hardware Assembler → Linker → CPU Emulator) running 100% in your browser.
- **Why:** Zero cloud builders, zero local toolchains required — generate verifiable native machine code and download real executables instantly.
- **How:** Powered by `@leanui/core` pure-TypeScript x86-64 & AArch64 encoders and spec-compliant binary linkers.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between any of the 9 native target triples (`linux-x64`, `windows-x64`, `macos-universal`, etc.) in milliseconds.

<!-- screen: native-compiler-disasm | In-Browser LLVM Native Compiler — Real x86-64 & AArch64 Hardware Disassembly, SSA IR & Machine Bytes -->

#### Step 2: Choose Target Triple & LLVM Optimization Level (-O0 .. -O3)

Select a target triple (e.g. `universal-apple-darwin`, `x86_64-unknown-linux-gnu`, or `x86_64-pc-windows-msvc`) and optimization level `-O0`..`-O3` to trigger Constant Folding, Algebraic Simplification, and Dead Code Elimination.

- **What:** Real middle-end SSA optimization pipeline with before/after instruction count metrics.
- **Why:** Lets you inspect how `-O2`/`-O3` folds constants and eliminates redundant SSA operations before hardware assembly.
- **How:** lowerSpecGraphToSsaModule() lowers ViewModel state, actions, and invariants into typed `@leanui_init`, `@leanui_action_*`, and `@leanui_check_invariant` functions.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Compare `-O0` vs `-O3` in the λ LLVM SSA IR tab to see exact constant folding savings.

#### Step 3: Inspect Real x86-64 & AArch64 Disassembly & Machine Bytes

In the ⚙ Disassembly tab, inspect every emitted virtual address, raw machine-code byte sequence, hardware opcode (`movz`, `csel`, `ldr`, `str`, `cmovg`, `syscall`), and function symbol.

- **What:** Two-pass hardware assemblers with exact PC-relative `call`/`bl` branch resolution.
- **Why:** Guarantees transparency from high-level LeanUI nodes all the way down to individual CPU opcodes.
- **How:** assembleSsaModuleToX86_64() and assembleSsaModuleToAArch64() emit genuine Intel/ARMv8-A instruction encodings.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Notice how `Math.min` compiles into branchless hardware `cmovg` (x86-64) or `csel` (AArch64)!

#### Step 4: Audit Binary Headers, Sections, Imports & Code Signatures

Switch to 📦 Headers & Sections to verify ELF64 program/section headers, Windows PE32+ `KERNEL32.dll` IAT imports, or macOS Mach-O 64 `LC_MAIN` + ad-hoc SHA-256 `LC_CODE_SIGNATURE` SuperBlobs.

- **What:** OS-verified executable containers recognized directly by `file`, `otool -hvL`, and `lipo -info`.
- **Why:** Ensures generated binaries conform to real ABI and loader specifications on every desktop & server OS.
- **How:** Every macOS/iOS Mach-O binary is ad-hoc signed in-browser with 4 KB page SHA-256 CodeDirectory slots.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check the SHA-256 digest and Hex Dump tab (`🔢 Hex Dump`) to verify magic bytes (`7f 45 4c 46`, `4d 5a`, `cf fa ed fe`, `ca fe ba be`).

<!-- screen: native-compiler-matrix-headers | 5-Platform Native Release Matrix (Linux ELF64, Windows PE32+, macOS Universal, Android .apk, iOS .ipa) & Binary Headers -->

#### Step 5: Verify Bit-Exact Execution in the In-Browser CPU Emulator

Open ▶ CPU Emulator to watch LeanUI fetch and execute the ACTUAL emitted x86-64 or AArch64 machine-code bytes in sandboxed 64-bit virtual RAM, inspecting ViewModel memory slots before/after `step` and final hardware registers.

- **What:** Live x86-64 & AArch64 machine-code decoder verifying `matchesSpecEvaluator: true` and `invariantHeld: true`.
- **Why:** Proves that the compiled binary bytes behave bit-for-bit identically to your formally verified LeanUI SpecGraph.
- **How:** emulateNativeBinary() runs `leanui_init` → first action → `leanui_check_invariant` directly from `.text` bytes.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check the green `✓ BIT-EXACT SPEC MATCH` pill confirming native RAM matches the SpecGraph evaluator.

<!-- screen: native-compiler-emulator | In-Browser x86-64 & AArch64 CPU Emulator — Live Virtual RAM State Slots, Hardware Registers & Bit-Exact Spec Verification -->

#### Step 6: Run 1-Click All-5-Platform Matrix Build & Download Release ZIP

Click 🚀 Build All 5 Platforms to compile Linux x64/ARM64, Windows x64, macOS Universal Fat, Android `.apk`, and iOS `.ipa` simultaneously and download either individual binaries or a single SHA256-manifested release `.zip`.

- **What:** Multi-platform release matrix builder + CLI (`leanui native-build`) & MCP (`leanui_native_build_matrix`).
- **Why:** Produces a complete cross-platform binary release straight from the browser in under 150ms.
- **How:** compileGraphToAllPlatforms() packages every binary alongside `SHA256SUMS.txt` using pure-TS PKZIP.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use `leanui native-build counter --target all --out dist/native` to generate the exact same matrix from CI.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open ⚡ Native LLVM Binary Compiler (Alt+Shift+B) | `[data-prof-tab="native"], #panel-profiler` | 1900ms |
| 2 | Inspect real x86-64 / AArch64 hardware disassembly & machine bytes | `[data-nc-tab="disasm"], #panel-profiler` | 2100ms |
| 3 | Inspect Binary Headers, Segments & Ad-Hoc SHA-256 Code Signature | `[data-nc-tab="headers"], #panel-profiler` | 2000ms |
| 4 | Verify bit-exact execution in the In-Browser CPU Emulator | `[data-nc-tab="emulator"], #panel-profiler` | 2200ms |
| 5 | Run 🚀 Build All 5 Platforms for Linux, Windows, macOS, Android & iOS | `#ncBuildAllBtn, #panel-profiler` | 2200ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+B` | Open In-Browser LLVM Native Binary Compiler |

- **Pro Tip:** Use `leanui_native_compile` and `leanui_native_build_matrix` via MCP (111 total tools) to compile and CPU-verify binaries from AI workflows.
- **Pro Tip:** Run `otool -hvL` or `lipo -info` on downloaded macOS Universal binaries to inspect both signed ARM64 and x86_64 slices.

---

## 11. In-Browser Mobile Native Packaging (Android .apk & iOS .ipa)

> **Compile multi-ABI Android .apk bundles (arm64-v8a + x86_64 ELF64 .so + DEX 035) and signed iOS .ipa app bundles (ARM64 Mach-O + Info.plist) 100% client-side.**
> **Difficulty:** `intermediate` · **Estimated Time:** `6 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Pure-TypeScript in-browser mobile packager emitting multi-ABI Android `.apk` archives (`arm64-v8a` + `x86_64` ELF64 `.so`, valid `classes.dex` 035, `AndroidManifest.xml`, `META-INF/MANIFEST.MF`) and signed iOS `.ipa` bundles (`Payload/<App>.app/<App>` ARM64 Mach-O 64, `Info.plist`, `PkgInfo`, `AppIcon.png`).

**When to use:** Use whenever packaging verified LeanUI apps for Android or iOS mobile targets directly in the browser or verifying ARM64 mobile native binaries.

### Key Concepts

- **Multi-ABI Android APK:** Bundles both `arm64-v8a` and `x86_64` ELF64 `ET_DYN` shared libraries with a valid SHA-1 + Adler-32 Dalvik `classes.dex`.
- **iOS ARM64 Mach-O & IPA:** Links `PLATFORM_IOS` Mach-O 64 with `UIKit`/`Foundation` and embedded SHA-256 `LC_CODE_SIGNATURE` inside `Payload/<App>.app/`.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Target Android Mobile (`aarch64-linux-android` .apk)

Inside ⚡ Native, select `🤖 Android .apk — aarch64-linux-android` to compile BOTH `lib/arm64-v8a/lib<app>.so` (AArch64 ELF64 `ET_DYN`) AND `lib/x86_64/lib<app>.so` (x86-64 ELF64 `ET_DYN`) right in the browser.

- **What:** Multi-ABI Android NDK native library compilation + APK packaging with zero Android Studio or Gradle required.
- **Why:** Gives instant downloadable `.apk` archives containing genuine dual-ABI shared libraries and verified JNI entrypoints.
- **How:** packageAndroidApk() links both ABIs and packs them with RFC 1951 DEFLATE PKZIP.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect `📦 Headers & Sections` after selecting Android `.apk` to view every entry inside the archive.

<!-- screen: native-compiler-matrix-headers | Android .apk (Dual-ABI arm64-v8a + x86_64 ELF64 .so + DEX 035) & iOS .ipa Mobile Native Packaging in Browser -->

#### Step 2: Verify Real Dalvik `classes.dex` (DEX 035) & SHA-256 Manifest

Every generated `.apk` includes a spec-valid `classes.dex` (`dex\n035\0` magic with real SHA-1 signature and Adler-32 checksum), `AndroidManifest.xml` (`NativeActivity`), app icon PNG, and `META-INF/MANIFEST.MF` SHA-256 digests.

- **What:** Spec-valid Dalvik DEX header + Android Manifest + SHA-256 per-file integrity manifest.
- **Why:** Ensures standard APK analyzers, unzip tools, and Android inspection pipelines parse every entry cleanly.
- **How:** Uses LeanUI’s pure-TS synchronous SHA-1, SHA-256, and Adler-32 implementations.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run `unzip -l` on any downloaded `.apk` to verify every packed native `.so` and `classes.dex`.

#### Step 3: Target iOS Mobile (`arm64-apple-ios` .ipa)

Select `📱 iOS .ipa — arm64-apple-ios` to emit an Apple Silicon ARM64 iOS Mach-O 64 binary linked with `UIKit`, `Foundation`, and `libSystem.B.dylib`, packed into `Payload/<App>.app/`.

- **What:** Complete iOS `.ipa` bundle containing Mach-O 64 executable, `Info.plist`, `PkgInfo`, and `AppIcon.png`.
- **Why:** Enables end-to-end iOS binary inspection, header verification, and packaging straight from any browser OS.
- **How:** Sets `LC_BUILD_VERSION` to `PLATFORM_IOS (2)` with iOS 17.0 SDK metadata and 16 KB segment alignment.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect `LC_LOAD_DYLIB` in Headers & Sections to verify `UIKit` and `Foundation` linkage.

#### Step 4: Inspect Embedded iOS Ad-Hoc SHA-256 `LC_CODE_SIGNATURE`

Every iOS and macOS Mach-O 64 binary automatically includes a genuine `CSMAGIC_EMBEDDED_SIGNATURE` (`0xFADE0CC0`) SuperBlob with 4 KB page SHA-256 `CSMAGIC_CODEDIRECTORY` hashes.

- **What:** Zero-dependency Apple CodeDirectory hashing implemented synchronously in pure TypeScript.
- **Why:** Satisfies Apple binary format invariants across both macOS Apple Silicon and iOS ARM64 targets.
- **How:** buildMachOAdHocCodeSignature() hashes every 4096-byte page of `__TEXT` before finalizing `__LINKEDIT`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Check the `__LINKEDIT` segment size and `LC_CODE_SIGNATURE` header row.

#### Step 5: CPU-Verify Mobile ARM64 Machine Code Before Downloading

Switch to ▶ CPU Emulator to verify that the exact AArch64 machine code packed inside your `.apk` and `.ipa` executes `leanui_init`, dispatches your first Action, and satisfies every Lean 4 Invariant.

- **What:** Hardware-level AArch64 verification before mobile packaging.
- **Why:** Catches any lowering or arithmetic regression before artifacts ever leave the browser.
- **How:** emulateNativeBinary() runs the exact `.text` bytes packed into `lib/arm64-v8a/*.so` and `Payload/<App>.app/<App>`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect `x0..x30` and `sp` registers in the live ARM64 register dump.

#### Step 6: Download `.apk` / `.ipa` or Automate via CLI & MCP

Click ⬇ Download to save the `.apk` or `.ipa` directly from your browser, or run `leanui native-build counter --target android-apk --out dist/` in automated CI pipelines.

- **What:** Consistent browser, CLI, and MCP artifact generation with identical SHA-256 digests.
- **Why:** Guarantees reproducible native mobile builds everywhere.
- **How:** Uses deterministic timestamps and pure-TS packaging so outputs are reproducible.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use `leanui_native_compile(target="ios-ipa", includeBase64=true)` via MCP for agentic delivery.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open ⚡ Native Compiler & Mobile Packager (Alt+Shift+B) | `[data-prof-tab="native"], #panel-profiler` | 1800ms |
| 2 | Run 🚀 Build All 5 Platforms including Android .apk & iOS .ipa | `#ncBuildAllBtn, #panel-profiler` | 2100ms |
| 3 | Inspect 📦 Headers & Sections and mobile archive entries | `[data-nc-tab="headers"], #panel-profiler` | 2000ms |
| 4 | Verify ARM64 execution in the In-Browser CPU Emulator | `[data-nc-tab="emulator"], #panel-profiler` | 2000ms |
| 5 | Inspect generated λ LLVM SSA IR & Register Allocation | `[data-nc-tab="llvm"], #panel-profiler` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+Shift+B` | Open Native Compiler & Mobile Packager |

- **Pro Tip:** Use 🚀 Build All 5 Platforms to generate Linux, Windows, macOS Universal, Android `.apk`, and iOS `.ipa` together in one SHA256-verified `.zip`.
- **Pro Tip:** Switch to 🔢 Hex Dump to inspect the `PK\x03\x04` ZIP archive header or embedded ELF/Mach-O slices.

