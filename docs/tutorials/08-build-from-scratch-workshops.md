# Track 8 · Build Full Solutions From Scratch (6 End-to-End Workshops)

Every workshop in this track begins from an **empty 0-node canvas** inside your safe **🧪 Learning Sandbox** and constructs a complete, formally verified solution layer by layer:

`0 Nodes (Blank)` → `Phase 1: State & Schema` → `Phase 2: Actions & Logic` → `Phase 3: Invariants & Proofs` → `Phase 4: UI Views & Live Preview` → `Phase 5: .lui / LLVM / Export`

Every single step answers **What** is being added, **Why** that architectural choice matters, and **How** LeanUI compiles and mathematically proves it — backed by real captured step-by-step Studio screens below!

## Included Mastery Workshops (6 Full Solutions)

1. **Build From Scratch: Formally Verified Bounded App** (8 steps · 7 showcase beats · starts from `0 nodes`)
2. **Build From Scratch: Multi-Screen SaaS & Data Solution** (7 steps · 6 showcase beats · starts from `0 nodes`)
3. **Build From Scratch: Verified Design System & Figma Kit** (6 steps · 6 showcase beats · starts from `0 nodes`)
4. **Build From Scratch: Osprey Formal Verification & Math Proofs** (7 steps · 6 showcase beats · starts from `0 nodes`)
5. **Build From Scratch: Proof-Carrying LLVM IR & GraphIR Pipeline** (6 steps · 6 showcase beats · starts from `0 nodes`)
6. **Build From Scratch: Atomic Physics, Shaders & Industrial HMI** (6 steps · 6 showcase beats · starts from `0 nodes`)

---

## Workshop 1: Build From Scratch: Formally Verified Bounded App

> **Construct a complete mathematically verified app from a blank canvas: State → Actions → Invariants → UI → Proofs → Export.**
> **Difficulty:** `beginner` · **Estimated Time:** `7 min` · **Guided Steps:** `8` · **Automated Showcase:** `7 beats` · **Mode:** `Builds From Blank Canvas (0 Nodes)`

**Summary:** A complete hands-on from-scratch workshop taking you from an empty canvas (`0` nodes) to a formally verified, interactive, multi-platform application with full Why / How / What architectural rationale at every step.

**When to use:** Take this workshop first to deeply understand how State, Actions, Invariants, Views, Design Split, `.lui`, Lean 4 proofs, and 45-target CodeGen fit together.

### Key Concepts

- **Bottom-Up Verified Architecture:** Build State → Logic/Actions → Invariants → Views so every layer is formally grounded in the layer below it.
- **Inductive Safety Proof:** Base Case (`init_preserves_inv`) + Inductive Step (`step_preserves_inv`) certify safety for all future user traces.

### Step-by-Step Visual Walkthrough (8 Steps)

#### Step 1: Start From a Clean Blank Canvas

We begin with 0 nodes so you can watch every architectural layer assemble cleanly from first principles.

- **What:** An empty SpecGraph ready to receive typed ViewModel state, transitions, invariants, and UI views.
- **Why:** Starting from an empty graph clarifies how LeanUI cleanly separates data, state transitions, proofs, and presentation.
- **How:** Learning Sandbox snapshots your real workspace safely and loads a clean blank canvas without touching your project.

<!-- screen: scratch-counter-step1-blank | Step 1 · Clean Blank Canvas (0 Nodes) inside Learning Sandbox with What/Why/How Coachmark -->

#### Step 2: Step 1 · Model Typed ViewModel State (`count`, `maxLimit`)

First we declare the app’s immutable state schema (`count : Nat = 0`, `maxLimit : Nat = 10`). Every field carries an explicit Lean 4 type and initial value.

- **What:** Typed `State` nodes representing the exact `ViewModel` structure and `initState` record.
- **Why:** Explicit `Nat` types rule out null/undefined/NaN bugs before a single UI control is rendered.
- **How:** LeanUI compiles each State node into a Lean 4 `structure ViewModel` field plus reactive signals for UI targets.

<!-- screen: scratch-counter-step2-state | Step 2 · Phase 1: Typed ViewModel State Nodes (count, maxLimit) Added Live -->

#### Step 3: Step 2 · Add Computed Derivations & Pure Actions (`Increment`, `Reset`)

Next we add `atLimit : Bool` (derived state) and pure `Action` transitions (`Increment`, `Reset`) wired strictly to the state nodes they mutate.

- **What:** Derived `Computed` expressions and deterministic `Action` reducers wired into state.
- **Why:** Mediating all mutations through explicit Actions makes state updates 100% deterministic, traceable, and provable.
- **How:** LeanUI typechecks every expression via `ExprEngine` and lowers Actions into an exhaustive Lean 4 `update (s : ViewModel) (a : Action)` function.

<!-- screen: scratch-counter-step3-logic | Step 3 · Phase 2: Deterministic Actions & Computed Logic Wired on Canvas -->

#### Step 4: Step 3 · Attach Formal Invariants (`count ≤ maxLimit`)

Now we wire the `withinBounds` Invariant directly to `count` and `maxLimit`, asserting that no sequence of user clicks can ever exceed `maxLimit`.

- **What:** A mathematical `Invariant` node expressing `0 ≤ count ∧ count ≤ maxLimit`.
- **Why:** Instead of hoping unit tests catch overflow bugs, invariants mathematically guarantee safety across ALL possible future traces.
- **How:** The verifier synthesizes `init_preserves_inv`, `step_preserves_inv`, and `reachable_preserves_inv` in Lean 4.

<!-- screen: scratch-counter-step4-invariants | Step 4 · Phase 3: Formal Invariants Attached & Verified in Proofs Workbench -->

#### Step 5: Step 4 · Wire Declarative UI Views & Test Live Preview

Finally we attach the UI tree (`CounterCard`, `TitleHeading`, `CountText`, `IncButton`, `ResetButton`) wired to state outputs and action triggers—and interact with it live!

- **What:** Declarative UI View nodes bound reactively to `count`, `atLimit`, `Increment`, and `Reset`.
- **Why:** Views are pure projections of verified state (`ViewModel → VNode`), so UI can never drift out of sync with logic.
- **How:** Live Preview executes the exact SpecGraph runtime while recording every click in the Time-Travel Timeline.

<!-- screen: scratch-counter-step5-complete | Step 5 · Phase 4: Declarative UI Views & Live Interactive Preview Running -->

#### Step 6: Step 5 · Polish Visual Layout in Graph | Design Split

Open Side-by-Side Graph | Design Split (`Alt+2`) to refine spacing, alignment, and contrast visually while seeing every live dataflow wire remain intact.

- **What:** Bidirectional visual design artboard synchronized 1:1 with your SpecGraph.
- **Why:** Visual tweaks never break dataflow or require separate Figma-to-code handoff files.
- **How:** Design Mode projects view nodes into an Auto-Layout Flexbox scene and writes changes straight back to node metadata.

#### Step 7: Step 6 · Inspect Bidirectional `.lui` Code & Mathematical Proofs

Open λ `.lui` Split to read the clean textual DSL of the exact app we just built, along with all 8 compiler soundness proofs and GraphIR 7/7 checks.

- **What:** 100% lossless `.lui` source code + formal MathML proof sheet.
- **Why:** Teams can review `.lui` diffs in Git pull requests while still editing visually in Studio.
- **How:** The `.lui` compiler round-trips AST ⇄ SpecGraph ⇄ SSA GraphIR with verified bijection theorems.

<!-- screen: scratch-counter-step6-lui-split | Step 6 · Phase 5: Bidirectional Graph ⇄ .lui Textual Editor & 8/8 Compiler Certs -->

#### Step 8: Step 7 · Discharge Proofs in Lean 4 & Export to 45 Platforms

Click λ Prove to certify every theorem in the real Lean 4 kernel, then open Export ▾ to compile this single verified graph to React, HTML, Uno 7, FerroUI, Osprey, or LLVM IR!

- **What:** A kernel-verified multi-platform application built from zero.
- **Why:** One verified SpecGraph replaces hand-maintaining separate web, desktop, mobile, and proof codebases.
- **How:** 45 zero-bloat CodeGen backends compile directly from the verified SpecGraph & GraphIR.

### Automated Interactive Showcase (7 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Start from a clean blank canvas (0 nodes) | `#canvasViewport` | 1600ms |
| 2 | Phase 1 · Add typed State (`count`, `maxLimit`) — defining our Lean 4 ViewModel | `.graph-node, #canvasViewport` | 2100ms |
| 3 | Phase 2 · Wire Computed (`atLimit`) & Actions (`Increment`, `Reset`) | `#canvasViewport` | 2100ms |
| 4 | Phase 3 · Attach formal Invariant (`count ≤ maxLimit`) & verify in Proofs | `#panel-proofs, #dockRight` | 2200ms |
| 5 | Phase 4 · Wire UI Views & run live in Preview | `#panel-preview, #dockRight` | 2200ms |
| 6 | Phase 5 · Inspect bidirectional `.lui` source & 8 compiler proofs | `#luiEditorStage, #stageLuiSplitBtn` | 2200ms |
| 7 | Complete! Verified with 0 errors and ready for 45-platform export | `#verifyStatusPill, #proveLeanBtn` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+1 / Alt+2 / Alt+4` | Switch rapidly between Graph, Design Split, and Multi-Target Code |
| `λ Prove` | Run the real Lean 4 kernel on your completed app |

- **Pro Tip:** Run this workshop in 🧪 Learning Sandbox Mode to watch the app assemble from 0 nodes without touching your real project.
- **Pro Tip:** After finishing, try modifying the `Increment` formula in Inspector to break `withinBounds` and watch the verifier catch it immediately!

---

## Workshop 2: Build From Scratch: Multi-Screen SaaS & Data Solution

> **Assemble a relational DataSource + ViewModel + multi-screen App Flow, Prototype & E2E Test Suite from zero.**
> **Difficulty:** `intermediate` · **Estimated Time:** `8 min` · **Guided Steps:** `7` · **Automated Showcase:** `6 beats` · **Mode:** `Builds From Blank Canvas (0 Nodes)`

**Summary:** An end-to-end full-stack SaaS workshop building relational DataSources, Foreign Keys, Queries, formal invariants, interactive Table/Form UI, Automated Testing, and VCS workflows from a blank canvas.

**When to use:** Use this workshop when building data-driven business apps, CRMs, admin dashboards, or relational CRUD workbenches.

### Key Concepts

- **Verified Relational Schemas:** Primary keys, Foreign Keys (`DATA004`), and Query columns (`DATA005`) are checked statically and proven in Lean 4.
- **Full-Stack Lifecycle:** Covers Schema → Queries → Proofs → Interactive UI → Automated E2E Testing → Git VCS.

### Step-by-Step Visual Walkthrough (7 Steps)

#### Step 1: Initialize a Fresh Multi-Layer Architecture Canvas

We start from an empty module to assemble a relational CRM data layer, query pipeline, formal FK invariants, and interactive multi-control UI.

- **What:** Clean workspace ready for DataSources, Queries, ViewModels, and Views.
- **Why:** Real SaaS apps fail most often at the boundary between database schemas, queries, and UI state.
- **How:** LeanUI verifies Foreign Keys, Query columns, and UI bindings in one unified SpecGraph.

#### Step 2: Step 1 · Define Relational Data Sources & Primary/Foreign Keys

First we declare typed DataSource schemas and State fields—establishing primary keys and foreign key relationships checked statically by `DATA001–DATA004`.

- **What:** Typed DataSource schemas, State collections, and semantic Style tokens.
- **Why:** Schema-level Foreign Key checks catch broken joins and orphan records at design time.
- **How:** The verifier checks `DataSourcesValid` and `ForeignKeysValid` automatically on every edit.

#### Step 3: Step 2 · Wire Declarative Queries & CRUD Actions

Now we layer Data Queries, Computed filters, and Action mutations on top of our schemas so every table sort, filter, and record creation is strongly typed.

- **What:** Declarative `data_query`, `computed`, and `action` nodes wired to DataSources.
- **Why:** Declarative queries prevent SQL/column typos (`DATA005`) and keep CRUD transitions deterministic.
- **How:** LeanUI evaluates queries live in the in-browser virtual store AND compiles them to real backend targets.

#### Step 4: Step 3 · Enforce Referential & Business Logic Invariants

Attach Invariants & Validators so business rules (valid statuses, non-negative balances, intact FK references) are formally proven in Lean 4.

- **What:** Formal `data_sources_valid`, `foreign_keys_valid`, and domain invariants.
- **Why:** Guarantees no UI form submission can ever corrupt relational integrity.
- **How:** Every invariant compiles into a Lean 4 theorem inspected in the Proofs panel.

#### Step 5: Step 4 · Bind Tables, Forms & Badges in Live Preview

Wire interactive Tables, Inputs, Filters, and Action Buttons to our verified queries—test adding/filtering records live in the Right Preview Dock!

- **What:** Full interactive SaaS CRM UI bound directly to live data queries.
- **Why:** Zero hand-written glue code between data tables, sort state, and ViewModel actions.
- **How:** Table sort state and live query projections stay reactive inside Studio’s runtime engine.

<!-- screen: scratch-saas-data | Workshop 2 · Full Multi-Screen Relational CRM & Data Solution Built From Scratch -->

#### Step 6: Step 5 · Verify End-to-End with Automated Testing Studio

Open Testing Studio to run deterministic trace assertions, visual raster diffs, and generate aligned Playwright/Selenium E2E suites.

- **What:** Automated trace, visual diff, and Universal E2E test suite.
- **Why:** Pairs compile-time Lean proofs with automated pixel & E2E verification across target browsers.
- **How:** Testing Studio auto-generates scenarios from your SpecGraph’s actions and views.

#### Step 7: Step 6 · Track Revisions & Visual Diffs in Source Control

Focus Source Control (Changes) in the Left Dock to stage node/schema hunks, commit milestones, or sync `.leanui.json` files to your local Git repo.

- **What:** Content-addressed VCS commits & semantic graph diffs.
- **Why:** Enables clean team reviews of schema, logic, and UI changes without JSON merge conflicts.
- **How:** LeanUI’s 3-way semantic graph merger tracks logical edits independently of layout coordinates.

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Begin with a clean blank module for our SaaS CRM architecture | `#canvasViewport` | 1500ms |
| 2 | Phase 1 · Add relational DataSources, Foreign Keys & State | `.graph-node, #canvasViewport` | 2100ms |
| 3 | Phase 2 · Wire declarative Queries & CRUD Actions | `#canvasViewport` | 2100ms |
| 4 | Phase 3 · Verify Foreign Keys & Invariants in Formal Proofs | `#panel-proofs, #dockRight` | 2200ms |
| 5 | Phase 4 · Bind interactive CRM Tables & Forms in Live Preview | `#panel-preview, #dockRight` | 2200ms |
| 6 | Phase 5 · Validate end-to-end inside Automated Testing Studio | `#testingStudioStage` | 2100ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Views ▾ → Testing Studio` | Run automated trace & visual diffs on your data app |
| `Left Dock → Changes` | Inspect per-hunk schema and UI diffs |

- **Pro Tip:** Use `custom_relational_db_studio` or `custom_document_nosql_studio` to generate 12+ dialect SQL/NoSQL init scripts directly from your graph.
- **Pro Tip:** Pin multiple SaaS screens in Multi-View or Infinite Spatial Canvas to review the complete product suite together.

---

## Workshop 3: Build From Scratch: Verified Design System & Figma Kit

> **Build WCAG-verified design tokens, ControlTemplates, Auto-Layout artboards & export real `.fig`/DTCG kits.**
> **Difficulty:** `intermediate` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `6 beats` · **Mode:** `Builds From Blank Canvas (0 Nodes)`

**Summary:** A hands-on design engineering workshop building WCAG-verified tokens, interactive components, Auto-Layout artboards, 10-rule heuristic audits, and native Figma/Sketch exports from scratch.

**When to use:** Follow this workshop when creating a multi-theme design system, auditing accessibility, or syncing components with Figma/Sketch.

### Key Concepts

- **WCAG Contrast Proofs:** `styles_wcag_aa` proves foreground/background token pairs satisfy contrast thresholds.
- **Zero-Divergence Export:** Exports native `.fig`, `.sketch`, W3C DTCG tokens, and stock-default UI code from one SpecGraph.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Start From a Blank Design System Canvas

We start from an empty canvas to build a mathematically WCAG-verified design system that compiles cleanly to both production code and native Figma `.fig` files.

- **What:** Clean canvas ready for design variables, tokens, frames, and components.
- **Why:** Design systems usually drift between Figma mockups and production code—LeanUI unifies both into one verified graph.
- **How:** Every Style, DesignVariable, and Frame node participates in WCAG contrast proofs and bidirectional scene projection.

#### Step 2: Step 1 · Define Multi-Mode Design Tokens & Variables

Add semantic Light/Dark/Compact `DesignVariableAtom` and `StyleNode` definitions—automatically checked for WCAG AA/AAA contrast ratios.

- **What:** Multi-mode semantic color, spacing, and typography token nodes.
- **Why:** Tokenizing colors & spacing up front prevents hard-coded visual drift and guarantees accessibility.
- **How:** The verifier computes exact luminance contrast ratios (`computeWcagContrastX10`) and proves `styles_wcag_aa`.

#### Step 3: Step 2 · Wire Interactive Component States & Actions

Attach reactive state and actions so design system components aren’t static rectangles—they actually respond to clicks, focus, and state transitions.

- **What:** Interactive ViewModel bindings powering live design components.
- **Why:** Testing real interactive states early eliminates dead mockup specs.
- **How:** Design Canvas binds live `state.runtimeState` straight into projected artboard layers.

#### Step 4: Step 3 · Assemble Auto-Layout Artboards in Graph | Design Split

Bring in all design frames and view layers in Side-by-Side Graph | Design Split Mode—drag, resize, and inspect Auto-Layout alignment guides live.

- **What:** Complete Auto-Layout Vector Design artboard synced 1:1 with the SpecGraph.
- **Why:** Seeing Graph and Design side-by-side makes layout constraints and data bindings crystal clear.
- **How:** LeanUI’s Flexbox Auto-Layout solver computes exact frame geometry in real time.

<!-- screen: scratch-design-figma | Workshop 3 · Verified Design System & Figma Component Kit in Design Split View -->

#### Step 5: Step 4 · Run the 10-Rule Heuristic Design Audit & 1-Click Auto-Fix

Switch to Full Design Mode (`Alt+3`) and inspect the 10-Rule Heuristic Grade (Auto-Layout %, WCAG %, 8pt Grid %, Token Coverage %). Use ⌥⇧A to auto-fix spacing & alignment.

- **What:** Quantitative A+ design quality audit across 10 engineering heuristics.
- **Why:** Catches misaligned grids, low-contrast text, and raw un-tokenized fills automatically.
- **How:** `auditDesignHeuristics` evaluates every frame and `autoFixDesignHeuristics` repairs violations cleanly.

#### Step 6: Step 5 · Export Native `.fig`, `.sketch` & W3C DTCG Tokens

Open Export ▾ → Figma & Sketch Interop to export authentic Figma `.fig` binaries, Sketch archives, W3C DTCG `.tokens.json`, and 45-platform UI code from this exact same graph!

- **What:** Production code + authentic Figma/Sketch design deliverables with 0% divergence.
- **Why:** Designers and engineers share one verified single source of truth.
- **How:** Native Kiwi `.fig` & ZIP `.sketch` encoders serialize directly from the verified scene graph.

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Start from an empty canvas for our verified Design System | `#canvasViewport` | 1500ms |
| 2 | Phase 1 · Add semantic Light/Dark Design Tokens & State | `.graph-node, #canvasViewport` | 2100ms |
| 3 | Phase 2 · Assemble full Auto-Layout Artboards in Graph \| Design Split | `#designStage, #stageDesignSplitBtn` | 2300ms |
| 4 | Phase 3 · Expand Full Design Mode & inspect 10-Rule Heuristic Grade | `#vdAuditBtn, #designStage .cmd-bar` | 2300ms |
| 5 | Phase 4 · Export native Figma `.fig`, Sketch `.sketch` & DTCG Tokens | `#exportMenuBtn` | 2100ms |
| 6 | Complete! Design System verified for WCAG & ready for all 45 targets | `#verifyStatusPill` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+2 / Alt+3` | Toggle between Graph\|Design Split and Full Vector Design |
| `⌥⇧A` | Run 1-Click Visual Design Heuristic Auto-Fix |

- **Pro Tip:** Use the 8pt Grid (`G`) and Per-Panel Helper Guides (`⇧G`) while dragging artboard controls.
- **Pro Tip:** Switch between Light, Dark, and Compact variable modes inside the Design zoom menu.

---

## Workshop 4: Build From Scratch: Osprey Formal Verification & Math Proofs

> **Build a verified mathematical app from zero, inspect typeset MathML/Gentzen proofs & emit zero-boilerplate Osprey code.**
> **Difficulty:** `intermediate` · **Estimated Time:** `7 min` · **Guided Steps:** `7` · **Automated Showcase:** `6 beats` · **Mode:** `Builds From Blank Canvas (0 Nodes)`

**Summary:** A guided formal-methods workshop building a verified mathematical app from zero, exploring typeset MathML/Gentzen/Infoview proof visualizers, and emitting native formal-verification Osprey & Lean 4 code.

**When to use:** Take this workshop to master LeanUI’s Osprey-style Math Proof Workbench, custom Proof Rules, and native formal verification codegen.

### Key Concepts

- **Native Verification CodeGen:** Targets with built-in proof support (Osprey, Dafny, Verus, F*) emit concise native proofs instead of redundant runtime checks.
- **Multi-View Math Notation:** Toggle instantaneously between ∑ MathML, ∑+λ Split, λ Lean, and copy-ready LaTeX.

### Step-by-Step Visual Walkthrough (7 Steps)

#### Step 1: Start From a Clean Mathematical Specification Canvas

We begin with 0 nodes to construct a formally verified app showcasing both LeanUI’s Osprey-style mathematical proof notation and native formal-verification codegen.

- **What:** Empty canvas ready for bounded numeric state, transitions, and mathematical proof rules.
- **Why:** Formal verification is easiest to learn when you watch each mathematical obligation grow directly from the graph.
- **How:** LeanUI turns typed state, actions, and invariants into MathML formulas, Lean 4 theorems, and native Osprey verification contracts.

#### Step 2: Step 1 · Declare Bounded Numeric State Variables

Add strongly-typed numeric state nodes representing the domain values we want to prove invariant bounds over.

- **What:** Typed `Nat`/`Int` state nodes defining our formal mathematical state space.
- **Why:** Explicit domain types allow arithmetic tactics (`omega`, `simp`) to discharge safety obligations automatically.
- **How:** State nodes become fields of `ViewModel` in Lean 4 and typed bindings in Osprey.

#### Step 3: Step 2 · Add Pure Mathematical Transitions & Computed Functions

Wire pure computed formulas and guarded Actions so every transition preserves domain constraints deterministically.

- **What:** Pure `computed` functions and guarded `action` transitions.
- **Why:** Guarded actions ensure boundary transitions clamp or reject out-of-range states mathematically.
- **How:** Compiled into exhaustive pattern-matched `update` functions in Lean 4 & Osprey.

#### Step 4: Step 3 · Attach Invariants & Custom Proof Rules — Read in ∑ Math Sheet

Add formal Invariants & Proof Rules and open the Proofs panel in ∑ Math Sheet mode to read every theorem in clean typeset mathematical notation (MathML + LaTeX export).

- **What:** Complete typeset mathematical proof sheet with Stacked, Gentzen & Fitch-box layouts.
- **Why:** Typeset math notation makes formal guarantees readable to engineers, reviewers, and domain experts alike.
- **How:** LeanUI’s semantic MathML engine wraps formulas cleanly at logical connectives (`∀`, `∧`, `→`, `⊢`).

#### Step 5: Step 4 · Inspect Exhaustive Proof Trees & Tactic Infoview

Switch to Proof Tree to inspect every action branch discharging `Invariant (update s a)`, then step through live Lean 4 hypotheses and goals in Infoview.

- **What:** Interactive Stacked/Gentzen/Paperproof deduction trees & step-by-step Infoview.
- **Why:** Shows *how* the proof succeeds (or pinpoints the exact action case that violates an invariant).
- **How:** Maps each Action node directly to its corresponding `case .ActionName` branch in the Lean 4 induction proof.

<!-- screen: scratch-osprey-math | Workshop 4 · Osprey Formal Verification & Typeset Math Proof Workbench -->

#### Step 6: Step 5 · Inspect Zero-Boilerplate Osprey & Lean 4 CodeGen

Open the Code panel to see how LeanUI emits clean Osprey code leveraging Osprey’s native built-in Lean verification instead of duplicating boilerplate—plus full `.lean` specs!

- **What:** Native verified Osprey code + standalone Lean 4 specification.
- **Why:** Extensible verification-aware codegen keeps output idiomatic for any language with built-in proofs (Osprey, Dafny, Verus, F*).
- **How:** `@leanui/codegen` queries target verification capabilities and emits native contracts automatically.

#### Step 7: Step 6 · Certify End-to-End with Real Lean 4 Kernel (`λ Prove`)

Click λ Prove in the topbar to typecheck and prove every generated theorem inside Lean 4 WASM or local Native Lean, confirming cryptographic QED.

- **What:** Machine-checked Lean 4 QED verdict across all built-in & custom theorems.
- **Why:** Eliminates trust assumptions—every invariant is checked by Lean 4’s tiny trusted kernel.
- **How:** Runs `verifyWithLeanKernel` directly in-browser via WASM or natively via `lake env lean`.

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Begin from a blank canvas for our Osprey Verified Math Lab | `#canvasViewport` | 1500ms |
| 2 | Phase 1 · Add typed numeric State & pure mathematical transitions | `#canvasViewport` | 2100ms |
| 3 | Phase 2 · Attach Proof Rules & inspect typeset ∑ Math Sheet | `#panel-proofs, #dockRight` | 2300ms |
| 4 | Phase 3 · Inspect exhaustive Proof Tree deduction branches | `[data-pv-mode="tree"], #panel-proofs` | 2200ms |
| 5 | Phase 4 · Inspect zero-boilerplate Osprey & Lean 4 codegen live | `#panel-code, #dockRight` | 2200ms |
| 6 | Complete! Click λ Prove anytime for real Lean 4 kernel verification | `#proveLeanBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Right Dock → Proofs` | Open Matrix, Math Sheet, Blueprint, Proof Tree, Infoview & Induction |
| `λ Prove` | Run the real Lean 4 kernel |

- **Pro Tip:** Export the Math Sheet to `.tex` to include verified theorems directly inside academic papers or design RFCs.
- **Pro Tip:** Use the Formula Sandbox in Math Sheet to prototype Lean/LaTeX invariants interactively.

---

## Workshop 5: Build From Scratch: Proof-Carrying LLVM IR & GraphIR Pipeline

> **Build a verified LLVM IR / SSA GraphIR program from zero with IrToLean, Alive2 TV, Constant-Time & eBPF WCET.**
> **Difficulty:** `advanced` · **Estimated Time:** `8 min` · **Guided Steps:** `6` · **Automated Showcase:** `6 beats` · **Mode:** `Builds From Blank Canvas (0 Nodes)`

**Summary:** An advanced systems-verification workshop constructing a verified SSA GraphIR and Proof-Carrying LLVM IR pipeline from scratch—covering `IrToLean`, Alive2 TV, Constant-Time security, and eBPF/WCET bounds.

**When to use:** Take this workshop when verifying low-level LLVM programs, auditing crypto constant-time properties, or shipping proof-carrying native binaries.

### Key Concepts

- **Proof-Carrying LLVM IR:** Injects proven `llvm.assume` invariants directly into `.ll` output so LLVM eliminates redundant runtime checks safely.
- **Alive2 TV · CT · eBPF WCET:** Verifies optimization refinement, secret-independent control flow, and hard eBPF stack/cycle limits.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Start From an Empty Verified Compiler Canvas

We begin at 0 nodes to assemble a self-verifying SSA GraphIR & Proof-Carrying LLVM IR module—showing how high-level graphs compile safely all the way down to verified machine IR.

- **What:** Clean canvas ready for SSA state slots, LLVM basic blocks, and ownership proofs.
- **Why:** Low-level LLVM programs suffer from UAF, double-free, division-by-zero, and timing side channels unless formally verified.
- **How:** LeanUI lowers graphs into SSA GraphIR and verifies LLVM IR via `IrToLean` in Lean 4.

#### Step 2: Step 1 · Declare Owned State Slots & SSA Inputs

Add typed state registers and ownership slots—every allocated slot receives a deterministic SSA identity verified by `SsaUnique` and `OwnershipSafe`.

- **What:** Typed state slots establishing owned SSA memory regions.
- **Why:** Explicit ownership prevents dangling pointers, double-free, and memory leaks statically.
- **How:** `lowerSpecGraphToGraphIr` assigns topological DAG ranks and ownership slot IDs.

#### Step 3: Step 2 · Wire SSA Operations, CFG Branches & Optimization Passes

Add SSA arithmetic, control-flow blocks, and actions—LeanUI runs `mem2reg`, `constprop`, `dce`, and `simplifycfg` with Alive2-style translation validation.

- **What:** SSA computational pipeline & verified optimization passes.
- **Why:** Alive2-style refinement checks guarantee compiler optimizations never introduce undefined behavior.
- **How:** Each pass preserves observable equivalence proven against the unoptimized IR.

#### Step 4: Step 3 · Verify `graph_ir_well_formed` & `IrToLean` Theorems

Bring in formal safety invariants and inspect `graph_ir_well_formed` inside Proofs—certifying acyclic DAG rank, port soundness, SSA uniqueness, and memory safety.

- **What:** 7/7 GraphIR structural soundness checks + IrToLean memory/UB proofs.
- **Why:** Certifies BOTH the visual node graph itself AND the lowered LLVM IR program.
- **How:** `convertGraphIrToLean` and `convertLlvmIrToLean` emit checkable Lean 4 theorems.

#### Step 5: Step 4 · Inspect Bidirectional `.lui` & Live GraphIR/eBPF/WCET Pipeline

Open λ `.lui` Split and expand the ⚙ Pipeline drawer to audit GraphIR 7/7 checks, eBPF stack byte budget, WCET cycles, and 100% lossless bijection.

- **What:** Full `.lui` source + live compiler & LLVM telemetry drawer.
- **Why:** Gives systems engineers instant feedback on stack bounds, constant-time safety, and WCET.
- **How:** `compileLuiFullPipeline` runs Lexer → Parser → AST → GraphIR → Compiler Proofs → Proof-Carrying LLVM IR.

<!-- screen: scratch-llvm-graphir | Workshop 5 · Proof-Carrying LLVM IR, SSA GraphIR & Alive2 Translation Validation -->

#### Step 6: Step 5 · Inspect & Download Proof-Carrying LLVM IR (`llvm.assume`)

Switch to Code Mode (`Alt+4`) or click `⬇ .ll` to emit Proof-Carrying LLVM IR embedded with verified `llvm.assume` facts that let LLVM `-O3` elide redundant bounds checks safely!

- **What:** Production Proof-Carrying LLVM IR (`.ll`) + Lean 4 certificate.
- **Why:** Turns formal proofs into zero-cost runtime performance optimizations in real native binaries.
- **How:** Emits `@llvm.assume(i1 ...)` guarded strictly by theorems discharged in Lean 4.

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Begin from a blank canvas for our Proof-Carrying LLVM IR pipeline | `#canvasViewport` | 1500ms |
| 2 | Phase 1 · Declare owned SSA state slots & computational blocks | `#canvasViewport` | 2100ms |
| 3 | Phase 2 · Verify 7/7 SSA GraphIR & IrToLean proofs in Proofs panel | `#panel-proofs, #dockRight` | 2200ms |
| 4 | Phase 3 · Audit eBPF stack, WCET & 8/8 compiler proofs in λ .lui Pipeline | `#luiEditorStage [data-lui-dtab="pipeline"], #luiEditorStage` | 2400ms |
| 5 | Phase 4 · Inspect emitted Proof-Carrying LLVM IR in full Code Stage | `#codeDocumentStage` | 2100ms |
| 6 | Complete! Verified end-to-end from visual SpecGraph → GraphIR → LLVM IR | `#verifyStatusPill` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `λ .lui → ⚙ Pipeline` | Inspect live GraphIR 7/7, eBPF stack & WCET metrics |
| `Code → LLVM IR` | View live generated `.ll` IR with `llvm.assume` annotations |

- **Pro Tip:** Explore the 3 specialized LLVM showcase presets (`llvm_alive2_translation_validation_lab`, `llvm_constant_time_crypto_lab`, `llvm_ebpf_wcet_embedded_verifier`) in the Sample Browser.
- **Pro Tip:** Use `Preview ▾ → LLVM CFG` to visualize live Control-Flow Graph basic blocks.

---

## Workshop 6: Build From Scratch: Atomic Physics, Shaders & Industrial HMI

> **Compose pure Tier-0 atomic primitives into a verified real-time system, inspect in 3D Explode & CoW-clone blocks.**
> **Difficulty:** `advanced` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `6 beats` · **Mode:** `Builds From Blank Canvas (0 Nodes)`

**Summary:** An advanced Rule-8 atomic engineering workshop assembling an industrial DCS/SCADA PID + SIL-3 Interlock + ISA-101 HMI system from scratch, with 3D Explode architecture auditing.

**When to use:** Follow this workshop to master Tier-0 atomic composition, CoW cloning, industrial HMI/DCS, 2D Physics, and WebGPU Shader graphs.

### Key Concepts

- **ISA-101 High-Performance HMI:** Matte neutral grayscale keeps normal operation calm so abnormal alarms pop immediately.
- **Rule 8 Zero Black Boxes:** Every complex PID, Physics Body, or Shader Pipeline drills down to pure Tier-0 atoms.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Start From a Blank Atomic Systems Canvas

We begin at 0 nodes to assemble an ISA-101 Industrial DCS/SCADA Process Plant strictly out of Rule-8 Tier-0 atomic primitives and CoW composite blocks.

- **What:** Clean canvas ready for process tags, PID control loops, safety interlocks, and live HMI mimics.
- **Why:** Industrial, physics, and GPU systems demand both deterministic real-time execution and zero black-box opacity.
- **How:** Every complex DCS/Physics/Shader block decomposes deterministically into pure Tier-0 atoms.

#### Step 2: Step 1 · Define Process Tags, Setpoints & Telemetry State

Add typed telemetry tags and setpoint state nodes representing live plant measurements (pressure, flow, temperature, valve position).

- **What:** Typed telemetry state & sensor tag nodes.
- **Why:** Typed ranges make alarm thresholds and SIL-3 interlock proofs exact.
- **How:** Telemetry state drives both closed-loop PID math and live ISA-101 HMI mimics.

#### Step 3: Step 2 · Wire Closed-Loop PID Controllers & Atomic Math

Wire Tier-0 atomic math & PID control loops that compute live actuator outputs deterministically without floating-point surprises.

- **What:** Closed-loop PID & atomic signal-processing blocks.
- **Why:** Every PID block is CoW-cloneable—you can drill inside (`↗`) to customize its exact atomic sub-graph.
- **How:** Shared frozen prototypes keep 10,000+ industrial blocks in O(1) memory.

#### Step 4: Step 3 · Enforce SIL-3 Safety Interlocks & Alarm Invariants

Wire formal safety invariants & alarm thresholds so unsafe actuator states are mathematically ruled out before deployment.

- **What:** Formal safety interlock invariants verified in Proofs & Console.
- **Why:** Safety-critical HMI and control loops require formal proof—not ad-hoc runtime patches.
- **How:** Compiled into Lean 4 safety theorems checked continuously by the verifier.

#### Step 5: Step 4 · Operate the Live ISA-101 HMI Console in Preview

Attach the live ISA-101 high-performance grayscale HMI mimic screen and trend historian—adjust setpoints and alarms live inside Preview!

- **What:** Live interactive ISA-101 HMI console & trending historian.
- **Why:** Neutral industrial grayscale reserves color strictly for active alarms and interlocks (ISA-101 / Rule 10).
- **How:** Preview renders real-time mimics driven directly by the verified control-loop graph.

<!-- screen: scratch-physics-hmi | Workshop 6 · WebGPU Shaders, Atomic Physics & Industrial DCS/SCADA HMI -->

#### Step 6: Step 5 · Inspect Multi-Layer Control Separation in 3D Explode

Open CAD 3D Explode (`Views ▾ → ❖ Explode`) to verify clean separation between Telemetry, PID Logic, Safety Interlocks, and HMI Presentation planes.

- **What:** Isometric 3D architectural stack of your real-time control system.
- **Why:** Makes safety audits and engineering reviews crystal clear.
- **How:** Explode stratifies nodes automatically by semantic architectural layer.

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Begin from a blank canvas for our ISA-101 DCS Process Plant | `#canvasViewport` | 1500ms |
| 2 | Phase 1 · Add process tags, setpoints & closed-loop PID controllers | `#canvasViewport` | 2100ms |
| 3 | Phase 2 · Attach SIL-3 safety interlock invariants & verify in Proofs | `#panel-proofs, #dockRight` | 2200ms |
| 4 | Phase 3 · Operate the live ISA-101 HMI mimic screen in Preview | `#panel-preview, #dockRight` | 2200ms |
| 5 | Phase 4 · Inspect architectural layering in CAD 3D Explode | `#explodeStage` | 2200ms |
| 6 | Complete! Return cleanly to Graph Mode with 0 verification errors | `#stageGraphBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Double-Click Complex Block` | Drill into its Tier-0 atomic sub-graph with contextual sub-palette |
| `Views ▾ → ❖ Explode` | Audit multi-plane separation in isometric 3D |

- **Pro Tip:** Also explore `shader_webgpu_ui_pipeline_studio`, `physics_engine_studio`, and `dynsys_flight_control_studio` in Track 9 (All 66 Samples)!
- **Pro Tip:** Use Copy-on-Write "★ Save Variant" to turn any tuned PID controller into a reusable library block.

