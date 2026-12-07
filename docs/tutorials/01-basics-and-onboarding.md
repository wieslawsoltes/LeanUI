# Track 1 · Basics & Onboarding Visual Tutorials

Master LeanUI Studio from your first 2 minutes: top bar layout, infinite node graph canvas, typed ports & wires, inspector properties, live preview, and time-travel state simulation.

<!-- screen: track-basics-graph | Track 1 Live Studio Screen · Node Graph Canvas, Inspector & Live Interactive Preview -->

## Included Feature Tutorials (5 Modules)

1. **Welcome & Studio Workspace Tour** (8 steps · 7 showcase beats · `beginner`)
2. **Visual Node Graph Canvas** (7 steps · 6 showcase beats · `beginner`)
3. **Node Palette (246 Kinds) & Quick Insert** (6 steps · 5 showcase beats · `beginner`)
4. **Typed Ports, Wiring & Smart Routing** (6 steps · 5 showcase beats · `beginner`)
5. **Property Inspector & Live Editing** (6 steps · 5 showcase beats · `beginner`)

---

## 1. Welcome & Studio Workspace Tour

> **Learn LeanUI Studio in 2 minutes: canvas, palette, live preview, proofs & generated code.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `8` · **Automated Showcase:** `7 beats`

**Summary:** LeanUI Studio is a formally verified visual IDE where a single typed SpecGraph drives live UI simulation, mathematical Lean 4 proofs, bidirectional .lui code, visual design, and 45 target platforms.

**When to use:** Start here whenever you open LeanUI for the first time or want a quick refresher on how all workspace zones connect.

### Key Concepts

- **SpecGraph:** Typed directed graph of ViewModel states, actions, invariants, styles, data sources, and UI view nodes.
- **Single Source of Truth:** Editing in Graph, Vector Designer, Inspector, or .lui code keeps Preview, Proofs, and 45 CodeGen targets in sync.
- **Continuous Verification:** Static checks run on every edit; λ Prove certifies every theorem in the real Lean 4 kernel.

### Step-by-Step Visual Walkthrough (8 Steps)

#### Step 1: The Visual Node Graph Canvas

This central work area is your primary SpecGraph canvas. Every UI app in LeanUI is modeled here as typed State, Computed, Action, Invariant, and View nodes wired together.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Follow each step directly on your open app to verify its graph, preview, proofs & generated code.

**Tip:** Pan by dragging empty space or middle-mouse; zoom smoothly with Ctrl/Cmd + wheel or pinch.

#### Step 2: Left Dock: Palette, Solution & Inspector

Drag any of 246 atomic and composite nodes from the Palette onto the canvas, browse multi-module Solutions, or inspect node properties in the Left Dock.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Follow each step directly on your open app to verify its graph, preview, proofs & generated code.

#### Step 3: Switch Modes: Graph · Split · Design · λ .lui · Code

Switch instantaneously between the Node Graph, side-by-side Graph|Design Split, full Vector Designer, bidirectional `.lui` Language Editor, Multi-Target Code, or 10 additional Views.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Follow each step directly on your open app to verify its graph, preview, proofs & generated code.

**Shortcut:** `Alt+1 … Alt+4`

#### Step 4: Right Dock: Live Preview, Code, Agent & Proofs

Test your running UI live in the Preview tab, inspect 45-platform code, collaborate with the Agent, or explore mathematical proofs in the Proofs workbench.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Follow each step directly on your open app to verify its graph, preview, proofs & generated code.

#### Step 5: One-Click Real Lean 4 Verification (λ Prove)

Click λ Prove at any time to typecheck and prove your app invariants inside the real Lean 4 WASM or Native kernel. The emerald pill shows live verification status.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Follow each step directly on your open app to verify its graph, preview, proofs & generated code.

**Tip:** Every change is statically verified in real time in the bottom Verification Console.

#### Step 6: Inspect & Modify Any Node Live

Select a node on the canvas and open the Property Inspector in the Left Dock. Changing a label, initial value, or expression updates Preview, Proofs, and all 45 CodeGen targets immediately.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your current app to audit its expression, bounds, or UI text without leaving the canvas.

#### Step 7: Audit Generated Code & Real-Time Verification Console

Check the bottom Verification Console for 0-error static diagnostics and open the Code tab in the Right Dock to see live Lean 4, React, HTML, Osprey, or LLVM IR streaming from your graph.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any warning or error row in your app’s Console to jump straight to the node that needs fixing.

#### Step 8: Auto-Saved Layouts, Snapshots & Next Lessons

Every dock size, split ratio, and theme saves automatically across reloads. Use 💾 States to snapshot milestones—and press Alt+G anytime to explore all 38 guided tutorials!

> **⚡ In Live Workspace Assist Mode (Your Open App):** Take a Quick Snapshot (Alt+Shift+K) of your current app before trying large refactors.

**Shortcut:** `Alt+Shift+S (States) · Alt+G (Tutorials)`

### Automated Interactive Showcase (7 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Welcome to LeanUI Studio — your SpecGraph canvas is the single source of truth — *All state, actions, invariants, and UI controls live here as typed nodes* | `#canvasViewport` | 2200ms |
| 2 | Browse 246 Rule-8 atomic & composite nodes in the Left Palette — *Drag any node onto the canvas or double-click to insert* | `#panel-palette, #dockLeft` | 2100ms |
| 3 | Watch the live UI respond immediately in the Right Preview Dock — *Zero build step — runtime state updates in real time* | `#panel-preview, #dockRight` | 2200ms |
| 4 | Switch seamlessly to Side-by-Side Graph \| Design Split Mode — *Edit visually while seeing the underlying dataflow graph* | `#stageDesignSplitBtn` | 2400ms |
| 5 | Switch to Bidirectional Graph ⇄ .lui Code with LSP 3.17 — *Full IntelliSense, inline proofs, and instant graph sync* | `#stageLuiSplitBtn` | 2400ms |
| 6 | Certify every theorem with λ Prove and inspect the Verification Console — *Zero errors across static & Lean 4 formal verification* | `#proveLeanBtn` | 2200ms |
| 7 | Select any node to edit properties live in the Inspector | `#panel-inspector, #dockLeft` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `⌘K / Ctrl+K` | Open Command Palette (search any action, node, or tutorial) |
| `Alt+1 / Alt+2 / Alt+3` | Switch between Graph, Split, and Design stages |
| `Alt+G` | Open Guided Tutorials & Learning Hub |
| `? / F1` | Open Keyboard Shortcuts reference |

- **Pro Tip:** Use the topbar Sample Picker to explore 66 verified showcase apps across Web, Desktop, Mobile, TUI, Shaders, DCS & LLVM IR.
- **Pro Tip:** Your entire IDE layout, split ratios, theme, and active panel automatically save on every change and restore on reload.

---

## 2. Visual Node Graph Canvas

> **Navigate, select, arrange, align, group, and auto-layout infinite typed node graphs.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `7` · **Automated Showcase:** `6 beats`

**Summary:** An infinite, hardware-accelerated 4-quadrant visual graph canvas with viewport culling, 3-tier Level-of-Detail (LOD) rendering, 8-handle smart node resizing, minimap navigation, and 5 auto-layout engines.

**When to use:** Use Graph Mode whenever designing application state, actions, data pipelines, invariants, or wiring UI controls to ViewModels.

### Key Concepts

- **Infinite 4-Quadrant World:** Nodes can live at negative or arbitrarily large coordinates; viewport culling keeps 1,000+ node graphs at 60fps.
- **Smart Node Sizing & Grouping:** Resize any node with 8 handles, group related nodes, or extract selections into reusable Sub-Programs.
- **Semantic LOD:** Zooming out smoothly simplifies port badges so large architectures stay clean and legible.

### Step-by-Step Visual Walkthrough (7 Steps)

#### Step 1: Select & Inspect Any Node

Click any node on the canvas to select it, or drag a marquee rectangle to multi-select. Selected nodes show a crisp focus ring and populate the Property Inspector.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Practice navigation, multi-select, grouping & auto-layout directly on your active SpecGraph.

#### Step 2: Canvas Viewport Controls & Zoom HUD

Toggle between Select and Pan modes, turn on Snap-to-Grid, zoom in/out, or click Fit (`F`) to frame your entire graph cleanly in the viewport.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Practice navigation, multi-select, grouping & auto-layout directly on your active SpecGraph.

**Shortcut:** `F (Fit) · 0 (100%)`

#### Step 3: Contextual Selection Action Bar

When one or more nodes are selected, use the floating action bar to Duplicate, Group into a collapsible frame, Extract into a reusable Sub-Program, Auto-Size, or Match Sizes.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Practice navigation, multi-select, grouping & auto-layout directly on your active SpecGraph.

**Shortcut:** `⌘D (Duplicate) · ⌘G (Group)`

#### Step 4: 5 Smart Auto-Layout Algorithms

Open Layout ▾ in the topbar to arrange large graphs automatically using DAG Layered, Swimlanes, Auto-Grouped, View Tree, or Compact Grid layouts.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Practice navigation, multi-select, grouping & auto-layout directly on your active SpecGraph.

**Tip:** Auto-layout respects node dimensions and keeps ViewModel, Logic, and View columns readable.

#### Step 5: Navigate Large Graphs with the Live Minimap

The bottom-right Minimap mirrors your infinite 4-quadrant canvas at a glance. Drag the viewport rectangle inside the minimap to jump instantaneously across distant clusters.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use the Minimap to spot orphan or off-screen nodes in your current module.

#### Step 6: Organize Complexity with Groups & Sub-Programs

Multi-select related nodes (Shift+Click or marquee drag) and click Group to wrap them in a labeled frame, or click Sub to extract them into a reusable Sub-Program with typed ports.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Group related state + actions in your current app to keep ViewModel logic visually separated from UI views.

**Shortcut:** `⌘G (Group)`

#### Step 7: Undo/Redo History & Continuous Canvas Verification

Every node move, resize, wire, or group edit pushes onto the canvas Undo/Redo stack (`⌘Z` / `⌘⇧Z`) while the topbar Verified pill confirms your graph remains sound.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use Undo/Redo freely while experimenting with auto-layout algorithms on your current graph.

**Shortcut:** `⌘Z / ⌘⇧Z`

### Automated Interactive Showcase (6 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Enter Graph Mode — infinite 4-quadrant SpecGraph canvas | `#stageGraphBtn` | 1800ms |
| 2 | Select a node to reveal its typed ports and contextual Selection Bar | `.graph-node, #canvasViewport` | 2200ms |
| 3 | Use the bottom HUD to switch tools, zoom, or Fit the entire graph | `.canvas-hud-bottom, #zoomResetBtn` | 2200ms |
| 4 | Open Layout ▾ to apply DAG Layered, Swimlanes, or Tree auto-layout | `#layoutMenuBtn` | 2000ms |
| 5 | Multi-select nodes to Group, Auto-Size, Match Size, or extract a Sub-Program | `#selectionActionBar, #canvasViewport` | 2100ms |
| 6 | Track live verification status and Undo/Redo history in the topbar | `#verifyStatusPill, #undoBtn` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `F` | Fit entire graph (or current selection) to viewport |
| `0` | Reset pan & zoom to 100% origin |
| `Space + Drag` | Temporarily pan the canvas in Select mode |
| `Delete / Backspace` | Delete selected nodes or wire (Alt+Delete bypass-heals a node) |

- **Pro Tip:** Right-click empty canvas space or any node for fast contextual actions including Ask Agent, Auto-Size, and Insert Reroute.
- **Pro Tip:** Use Alt+Delete on a single wired node to heal/bypass it cleanly without breaking upstream-to-downstream connections.

---

## 3. Node Palette (246 Kinds) & Quick Insert

> **Search, filter, and drag-and-drop all 246 Tier-0 atomic and composite node kinds.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A categorized, searchable toolbox of all 246 LeanUI NodeKinds obeying Rule 8 Universal Atomic Stratification (82 Tier-0 Atomics + 164 Atomic-Backed Complex Blocks).

**When to use:** Use the Palette whenever adding state, computed logic, actions, formal invariants, UI views, data sources, or domain blocks to a module.

### Key Concepts

- **All / Atom / Comp / UI Tabs:** Quickly slice the 246 node catalog by pure Tier-0 atomic primitives, composite CoW blocks, or declarative UI views.
- **Design-Aware Drag & Drop:** In Design or Split mode, the palette automatically highlights valid UI controls that drop directly into artboard containers.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Focus the Node Palette Panel

The Node Palette houses all 246 registered LeanUI NodeKinds—from basic State, Actions, and Buttons to Shaders, DCS/SCADA, LLVM IR, Lean 4 proofs, and Rich Text.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Search and drop any of 246 verified nodes directly into your open module.

#### Step 2: Instant Fuzzy Search & Tier Filters

Filter nodes instantly by typing any keyword (like "button", "invariant", "llvm", or "table"), or click All / Atom / Comp / UI tabs to narrow by Rule-8 stratification tier.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Search and drop any of 246 verified nodes directly into your open module.

**Tip:** Atom shows all 82 Tier-0 atomic primitives; Comp shows atomic-backed reusable blocks.

#### Step 3: Drag to Canvas or Click to Insert

Drag any palette item directly onto the Graph Canvas (or onto a Design Artboard in Design Mode) for smart magnetic placement, or click + Node in the topbar.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Search and drop any of 246 verified nodes directly into your open module.

**Shortcut:** `N / + Node`

#### Step 4: Filter by Stratification Tier: Atom vs Comp vs UI

Click "Atom" to browse pure Tier-0 primitives (math ops, state, actions, shaders, DCS tags), "Comp" for CoW composite blocks, or "UI" for interactive visual controls.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch to the UI tab when adding visible buttons, inputs, tables, or cards to your current screen.

#### Step 5: Keyboard-First Insertion with Topbar "+ Node"

Prefer keeping the Left Dock closed? Click "+ Node" in the topbar to insert any State, Action, Invariant, or UI View directly without opening the Palette.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use "+ Node" when in Maximized Canvas or Split Mode for rapid node insertion.

#### Step 6: Design-Aware Palette Highlighting in Split Mode

Switch to Split or Design Mode and notice how the Palette automatically highlights UI-valid nodes that can be dragged straight onto live artboard containers.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Drag a Button or Text control directly onto a container inside your app’s Design Artboard.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Focus the Node Palette in the Left Dock | `#panel-palette, #dockLeft` | 1800ms |
| 2 | Filter between All 246 kinds, Tier-0 Atomics, Composite CoW blocks, and UI controls | `#panel-palette .palette-filter-row, #paletteSearch` | 2200ms |
| 3 | Or use + Node in the topbar for rapid keyboard-first insertion | `#quickAddNodeBtn` | 2000ms |
| 4 | Switch to Split Mode—the Palette highlights UI controls valid for Artboard drop | `#panel-palette, #stageDesignSplitBtn` | 2100ms |
| 5 | Return cleanly to Graph Mode with your full 246-kind Palette ready | `#stageGraphBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Drag & Drop` | Drop any node directly at exact cursor coordinates on Graph or Design Canvas |
| `Double-Click Palette Item` | Insert node into the center of the active viewport |

- **Pro Tip:** When drilled inside a Sub-Program or ControlTemplate, the Palette automatically adapts to show contextual sub-palette atoms.
- **Pro Tip:** Use the topbar "+ Node" menu for fast keyboard-driven insertion without leaving the canvas.

---

## 4. Typed Ports, Wiring & Smart Routing

> **Connect strongly-typed ports with live typechecks, obstacle avoidance, reroutes & portals.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Strongly-typed visual dataflow wiring with real-time port compatibility validation, obstacle-avoiding orthogonal/bezier routing, crossing hops, inline splice reroutes, and wireless named portals.

**When to use:** Use typed wiring to connect State → Computed → View bindings, Button triggers → Actions → State mutations, and Invariants → Proof Rules.

### Key Concepts

- **Port Type Safety:** Incompatible connections (e.g., String → Bool disabled port) are rejected immediately and flagged by the verifier.
- **Reroutes & Portals:** Keep dense graphs clean by splicing reroute knots or converting long cross-canvas wires into matching named Portal pairs.
- **Causal Wiring Trace:** Highlights the exact upstream causes and downstream effects of any selected node.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Strongly-Typed Input & Output Ports

Every node exposes color-coded typed ports (Nat, Bool, String, Action, Effect, View, Style, Proof). Drag from an output port to a compatible input port to create a verified wire.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Audit every dataflow edge, port type, and causal path in your current module.

#### Step 2: Live Port Compatibility & Obstacle-Avoiding Wires

LeanUI prevents invalid type connections before you release the mouse and routes wires cleanly around obstacles with crossing hops and semantic labels.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Audit every dataflow edge, port type, and causal path in your current module.

**Tip:** Click any wire to select it, inspect its port types, or press Delete to remove it.

#### Step 3: Switch Wire Routing Modes & Causal Trace

Use Layout ▾ to toggle between Bezier, Orthogonal, and Straight wire routing—and turn on Causal Wiring Trace to highlight upstream/downstream dataflow paths.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Audit every dataflow edge, port type, and causal path in your current module.

**Tip:** Right-click any wire to splice a Reroute knot or split long wires into clean named Portals.

#### Step 4: Inspect & Edit Individual Wires

Click any edge on the canvas to highlight its source and target ports. Press Delete to disconnect it cleanly without disturbing either node.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect highlighted edges in your current app to verify every button onClick reaches an Action.

#### Step 5: Clean Up Dense Graphs with Reroutes & Wireless Portals

Right-click any long crossing wire to splice a Reroute knot or split it into a matched pair of named Wireless Portals—preserving identical formal semantics with zero visual spaghetti.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Convert long cross-module state wires in your current app into named Portals for schematic clarity.

#### Step 6: Verify Wire & Port Soundness in Real Time

Check the Verification Console below: every wire’s source output type and destination input type are proven compatible both statically and in `graph_ir_well_formed`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Look for PORT or WIRE diagnostic codes in Console if any binding in your current app isn’t firing.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Nodes communicate strictly through strongly-typed input & output ports | `.graph-node .port-dot, .graph-node` | 2200ms |
| 2 | Wires automatically route around nodes and display semantic binding labels | `#canvasViewport` | 2200ms |
| 3 | Switch between Bezier, Orthogonal & Straight routing from Layout ▾ | `#layoutMenuBtn` | 2000ms |
| 4 | Every wire is checked in real time by the Verification Console | `#panel-console, #dockBottom` | 2000ms |
| 5 | Inspect `graph_ir_well_formed` in Proofs for mathematical port-type soundness | `#panel-proofs, #dockRight` | 2100ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Drag Port → Port` | Create a typed wire connection (magnetic snap highlights valid targets) |
| `Escape` | Cancel an active wiring drag |
| `Right-Click Wire` | Splice Reroute, Convert to Portal, or Delete wire |

- **Pro Tip:** Use Orthogonal routing when exporting architecture diagrams to SVG/PNG/PDF for crisp schematic readability.
- **Pro Tip:** Enable Wiring Trace from the Layout menu to audit every node affected by an Action.

---

## 5. Property Inspector & Live Editing

> **Edit node names, expressions, types, styles, invariants, and CoW overrides with live feedback.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A dynamic, node-kind-aware property editor supporting all 246 LeanUI NodeKinds, expression syntax validation, Logic Graph drill-down, ControlTemplate styling, and Copy-on-Write block diffs.

**When to use:** Use the Property Inspector whenever configuring state defaults, writing action/computed formulas, tuning styles, or customizing cloned atomic blocks.

### Key Concepts

- **Live Reactive Updates:** Every keystroke propagates cleanly to Preview, Verification Console, Proofs, .lui editor, and all 45 CodeGen targets.
- **Logic Graph Bridge:** Convert textual expressions and action statements into interactive visual Logic Graphs and back losslessly.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Select a Node to Inspect Its Schema

Select any node on the canvas or in Design Mode and open the Inspector tab in the Left Dock. Every field updates the graph, preview, proofs, and .lui code immediately.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your current app to fine-tune expressions, styles, or bindings live.

#### Step 2: Edit Expressions, Bounds & Visual Properties

Modify initial values, computed formulas, action update rules, invariant predicates, or UI labels directly. Invalid syntax is highlighted immediately with actionable verifier hints.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your current app to fine-tune expressions, styles, or bindings live.

**Tip:** For complex expressions or actions, click "Open Logic Graph" inside the Inspector to edit visually as a sub-graph.

#### Step 3: Instant Sync to Live Preview & Lean 4 Spec

Every property change immediately re-renders the Live Preview and regenerates the Lean 4 theorem obligations—no manual compile step required.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your current app to fine-tune expressions, styles, or bindings live.

#### Step 4: Switch Between Text Expressions & Visual Logic Graphs

For Action or Computed nodes, you can type concise expressions directly in the Inspector OR open the visual Logic Graph editor to compose expressions as typed DAG nodes.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select an Action or Invariant node in your current app to inspect its formula and guard condition.

#### Step 5: Trace Inspector Edits Directly to Generated Code

Open the Code tab in the Right Dock alongside the Inspector: editing any property immediately updates its highlighted Lean 4, TSX, HTML, or .lui output.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Verify how your edited node properties compile into your target language in real time.

#### Step 6: Safe Experimentation with Instant Verification & Undo

Watch the topbar Verified pill as you edit—if an expression introduces a type or invariant error, you see it immediately and can Undo (`⌘Z`) in one keystroke.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select any node in your current app to fine-tune expressions, styles, or bindings live.

**Shortcut:** `⌘Z`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Select any node on the canvas to load its typed schema | `.graph-node, #canvasViewport` | 1800ms |
| 2 | Open the Property Inspector to edit values, formulas, styles & invariants | `#panel-inspector, #dockLeft` | 2300ms |
| 3 | Changes reflect instantaneously in Live Preview and formal Proofs | `#panel-preview, #dockRight` | 2100ms |
| 4 | Switch to another node—Inspector dynamically adapts its schema to every NodeKind | `#panel-inspector, #dockLeft` | 2100ms |
| 5 | Verify generated code lines update immediately in the Code panel | `#panel-code, #dockRight` | 2100ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Click Node` | Load node properties into the Inspector |
| `⌘Z / ⌘⇧Z` | Undo or Redo any property edit across the entire graph |

- **Pro Tip:** Use the Inspector header actions to jump directly to a node’s generated Lean 4 lines or ask the Studio Agent to refine a formula.
- **Pro Tip:** On composite blocks, the Inspector reveals Copy-on-Write (CoW) cloning and "Drill into Atoms ↗" controls.

