# Track 3 · Visual Design Canvas, Templates & Figma Interop

Author WCAG-verified design tokens, multi-root ControlTemplates, Artboard/Figma split views, and pixel-accurate visual design systems backed by formal proofs.

<!-- screen: track-design-canvas | Track 3 Live Studio Screen · Vector Design Split, Artboards, Tokens & Figma Export -->

## Included Feature Tutorials (13 Modules)

1. **WYSIWYG Vector Design Canvas** (6 steps · 5 showcase beats · `beginner`)
2. **Side-by-Side Graph | Design Split** (6 steps · 5 showcase beats · `beginner`)
3. **Live Interactive Preview & Multi-Preview** (6 steps · 5 showcase beats · `beginner`)
4. **Connected Multi-Screen Prototype Player** (6 steps · 5 showcase beats · `intermediate`)
5. **Figma (.fig), Sketch (.sketch) & Diagram Export** (6 steps · 5 showcase beats · `intermediate`)
6. **Dual-Mode Vector Graphics Studio (WYSIWYG ⇄ Procedural Graph)** (6 steps · 5 showcase beats · `beginner`)
7. **Dual-Mode Raster Graphics Studio (WYSIWYG ⇄ Procedural Graph)** (6 steps · 5 showcase beats · `beginner`)
8. **Dual-Mode 2D & 3D AutoCAD Studio (WYSIWYG ⇄ Procedural Graph)** (6 steps · 5 showcase beats · `beginner`)
9. **Dual-Mode PDF 1.7 / PDF/A-2b Studio (WYSIWYG ⇄ Procedural Graph)** (6 steps · 5 showcase beats · `intermediate`)
10. **Dual-Mode Markdown Studio (GFM WYSIWYG / Source ⇄ Graph)** (6 steps · 5 showcase beats · `intermediate`)
11. **Dual-Mode Microsoft Excel Studio: Live Formula Engine, Charts & Graph ⇄ Workbook Split** (6 steps · 5 showcase beats · `intermediate`)
12. **Dual-Mode HTML5 & Semantic Web Studio: Sandboxed WYSIWYG / Code & Graph ⇄ HTML Split** (6 steps · 5 showcase beats · `intermediate`)
13. **Dual-Mode Microsoft Visio (.vsdx) Studio: 14 Stencils, Swimlanes & Graph ⇄ Visio Split** (6 steps · 5 showcase beats · `intermediate`)

---

## 1. WYSIWYG Vector Design Canvas

> **Design artboards visually with Auto-Layout, 8pt grid, guides, 10-rule heuristic audit & 1-click Auto-Fix.**
> **Difficulty:** `beginner` · **Estimated Time:** `5 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A Figma-class bidirectional vector & UI design stage built directly on top of LeanUI SpecGraphs, featuring Auto-Layout Flexbox solving, per-panel helper guides, 10-rule heuristic auditing, and zero divergence from generated code.

**When to use:** Use Design Mode when refining layout hierarchy, spacing, typography, color tokens, and visual polish visually while keeping formal verification intact.

### Key Concepts

- **Bidirectional Scene Projection:** Works on ALL 66 presets automatically—no separate design file required; edits write directly back to graph nodes.
- **10-Rule Heuristic Auditor:** Scores Auto-Layout ratio, WCAG AA/AAA contrast, 8pt grid alignment, and design token coverage with 1-click Auto-Fix.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Enter Full WYSIWYG Vector Design Mode

Design Mode projects your active SpecGraph bidirectionally onto a live interactive artboard. Every move, resize, reorder, or style edit writes straight back to your verified graph.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Visually polish your current app’s artboard, spacing, Auto-Layout & WCAG contrast in Design Mode.

**Shortcut:** `Alt+3`

#### Step 2: Single-Row 36px Design Command Bar

Switch Select/Pan tools, toggle Layers & Properties rails, toggle the 8pt Spatial Grid and Per-Panel Helper Guides, or inspect live Visual Diff overlays—all from one crisp 36px bar.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Visually polish your current app’s artboard, spacing, Auto-Layout & WCAG contrast in Design Mode.

**Shortcut:** `G (Grid) · ⇧G (Guides) · ⇧L (Layers) · ⇧P (Props)`

#### Step 3: 10-Rule Visual Design Heuristic Audit & 1-Click Auto-Fix

Click the Heuristic Score badge in the Design bar to inspect WCAG contrast, 8pt grid alignment, Auto-Layout coverage, and token usage—and apply 1-click Auto-Fix (⌥⇧A).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Visually polish your current app’s artboard, spacing, Auto-Layout & WCAG contrast in Design Mode.

**Shortcut:** `⌥⇧A (Auto-Fix)`

#### Step 4: Toggle Layers & Design Properties Rails On Demand

Press `⇧L` to inspect the hierarchical Layer Tree & Design Variables, or `⇧P` to edit padding, Auto-Layout direction, fills, typography, and shadows visually.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Visually polish your current app’s artboard, spacing, Auto-Layout & WCAG contrast in Design Mode.

**Shortcut:** `⇧L (Layers) · ⇧P (Props)`

#### Step 5: Switch Artboard Design Variable Modes (Light / Dark / Compact)

Open the Zoom/Mode menu in the Design bar to preview how your DesignVariableAtom tokens adapt across Light, Dark, and Compact variants without changing code.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Visually polish your current app’s artboard, spacing, Auto-Layout & WCAG contrast in Design Mode.

#### Step 6: Export Directly to Figma, Sketch, DTCG Tokens or SVG

Use the Export menu right in the Design bar to download Figma REST JSON, runnable Figma Plugins, DTCG Tokens, or clean vector SVG of your artboard.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Run 1-Click Heuristic Auto-Fix (⌥⇧A) on your current app before exporting to Figma.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Switch to Full WYSIWYG Vector Design Mode (Alt+3) | `#stageDesignBtn` | 2000ms |
| 2 | Inspect the live artboard projected directly from your verified SpecGraph | `#vdViewport, #designStage` | 2300ms |
| 3 | Toggle the 8pt Grid, Helper Guides, or inspect the 10-Rule Heuristic Score | `#vdGridBtn, #designStage .cmd-bar` | 2200ms |
| 4 | Toggle Layers (⇧L) or Properties (⇧P) rails on demand without crowding the artboard | `#vdToggleLayersBtn, #designStage .cmd-bar` | 2200ms |
| 5 | Inspect live WCAG contrast & 10-rule Heuristic Score directly in the Design bar | `#vdAuditBtn, #designStage .cmd-bar` | 2200ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+3` | Open Full Vector Design Mode |
| `G / ⇧G` | Toggle 8pt Spatial Grid / Per-Panel Helper Guides |
| `⇧L / ⇧P` | Toggle Layers Rail / Design Properties Rail |
| `⌥⇧A` | Run 1-Click Visual Design Heuristic Auto-Fix |

- **Pro Tip:** Drag UI controls directly from the Left Palette onto any container inside the artboard to auto-wire them cleanly.
- **Pro Tip:** Right-click any layer on the artboard to Wrap in Frame, Cycle Auto-Layout, Reorder, or Export SVG.

---

## 2. Side-by-Side Graph | Design Split

> **Edit your Node Graph and Vector Design Artboard side-by-side with resizable & swappable panes.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Simultaneous side-by-side Node Graph and WYSIWYG Design editing with live selection synchronization, draggable percentage resizer, 1-click side swapping, and automatic reload persistence.

**When to use:** Use Graph | Design Split when wiring UI controls to ViewModel state while watching visual layout update instantaneously.

### Key Concepts

- **Bidirectional Selection Sync:** Clicking a button on the artboard focuses its exact graph node, and vice versa.
- **Persistent Split Geometry:** Both `--vd-split-left` ratio and `is-swapped` side order auto-save into IDE State.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Enter Live Graph | Design Split Mode

Click Split (Alt+2) to view the Node Graph on one side and the interactive WYSIWYG Design Artboard on the other—selecting or editing in either pane immediately highlights and updates the other.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Wire UI controls in your current app while watching the Design artboard respond live.

**Shortcut:** `Alt+2`

#### Step 2: Drag the Resizable Split Divider

Drag the vertical divider between Graph and Design to give either pane more room. Double-click the divider to snap back to 50/50. Your exact split ratio persists automatically on reload!

> **⚡ In Live Workspace Assist Mode (Your Open App):** Wire UI controls in your current app while watching the Design artboard respond live.

**Tip:** On narrow screens (<= 760px), the split automatically stacks top/bottom with a horizontal divider.

#### Step 3: Swap Split Sides & Collapse Rails Automatically

Click ⇄ inside the Design bar to swap Left/Right sides instantly. Side rails stay auto-collapsed in Split Mode so your artboard always gets maximum room.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Wire UI controls in your current app while watching the Design artboard respond live.

#### Step 4: Click Either Side for Instant Cross-Pane Selection

Click a node on the Graph side to highlight its exact rendered control on the Design artboard—or select a control on the artboard to focus its SpecGraph node.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Wire UI controls in your current app while watching the Design artboard respond live.

#### Step 5: Drag UI Controls Straight onto Artboard Drop Slots

Open the Palette in the Left Dock while in Split Mode and drag a Button, Input, or Badge directly into any container on the Design side—LeanUI auto-creates and wires the graph node!

> **⚡ In Live Workspace Assist Mode (Your Open App):** Wire UI controls in your current app while watching the Design artboard respond live.

#### Step 6: Expand Full-Width Design (`⇧S`) or Return to Graph (`Alt+1`)

Click ⤢ in the Design bar (or press `⇧S`) to toggle between Split and Full Design Mode—your custom split percentage is preserved whenever you return.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Wire UI controls in your current app while watching the Design artboard respond live.

**Shortcut:** `⇧S · Alt+1`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Enter Live Graph \| Design Split Mode (Alt+2) | `#stageDesignSplitBtn` | 2000ms |
| 2 | Drag the split handle anytime—ratios auto-save across reloads | `#designSplitResizer` | 2100ms |
| 3 | Click ⇄ to swap Graph and Design sides on the fly | `#vdSwapSplitBtn, #designStage .cmd-bar` | 2200ms |
| 4 | Select a node on the Graph side to highlight its exact layer on the Design artboard | `.graph-node, #canvasViewport` | 2100ms |
| 5 | Toggle full-width Design anytime via ⇧S while keeping your saved split ratio | `#vdToggleSplitBtn, #stageDesignBtn` | 1900ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Alt+2` | Switch to Graph \| Design Split Mode |
| `⇧S` | Toggle between Split and Full Design Mode |
| `Double-Click Divider` | Reset split ratio cleanly to 50/50 |

- **Pro Tip:** Use the Swap Split button (⇄) if you prefer Design on the left and Dataflow Graph on the right.
- **Pro Tip:** Open Layers (⇧L) or Properties (⇧P) on demand as slide-over drawers without cramping the canvas.

---

## 3. Live Interactive Preview & Multi-Preview

> **Run your verified app live with Desktop/Tablet/Mobile viewports, TUI/LLVM renderers & floating previews.**
> **Difficulty:** `beginner` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** A zero-compile, formally-checked live runtime preview supporting Desktop/Tablet/Mobile viewports, simultaneous Multi-Preview panes (Web, 7 TUI styles, Mobile, LLVM CFG), pop-out floating preview windows, and i18n locale switching.

**When to use:** Use Preview continuously while building to test interactions, verify responsive breakpoints, inspect widget-to-node bindings, or preview TUI/LLVM views side-by-side.

### Key Concepts

- **Verified Runtime Execution:** Every user click records a step in the Time-Travel Timeline and checks all invariants live.
- **Multi-Preview & Pop-Out Windows:** Open Web UI + Ratatui/Textual TUI + LLVM CFG simultaneously or pop any renderer into a floating window.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Interact with Your Live Running App

The Preview panel executes your active SpecGraph directly in-browser. Click buttons, type into inputs, or drag sliders to test transitions and see real-time invariant validation.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test interactive state transitions, viewports, and multi-renderers on your active app.

#### Step 2: Responsive Viewports, Renderer Switcher & Reset

Switch between Desktop, Tablet, and Mobile preview frames, pick alternative renderers (Web UI, Terminal TUI, Mobile Native, LLVM CFG, Multi-Pane Grid), or click ↺ to reset runtime state to initState.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test interactive state transitions, viewports, and multi-renderers on your active app.

#### Step 3: Live UI Inspect & i18n Locale Preview

Toggle UI Inspect mode inside Preview to hover any rendered widget and jump straight to its source node, or switch locales to verify i18n ResourceBundle coverage live.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test interactive state transitions, viewports, and multi-renderers on your active app.

#### Step 4: Test Live Actions & Watch Invariants Hold

Click interactive buttons inside `#previewMount` (e.g., "+ Increment") to execute real ViewModel actions. Every click updates the runtime state and checks invariants immediately.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through your current app’s buttons & forms in Preview to test boundary conditions.

#### Step 5: Launch Simultaneous Multi-Preview Panes (Web + TUI + LLVM)

Open the Preview Renderer menu (`▶ Web UI ▾`) to add simultaneous Terminal TUI (Ratatui/Textual/BubbleTea), Mobile Native, or LLVM CFG panes side-by-side.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test interactive state transitions, viewports, and multi-renderers on your active app.

#### Step 6: Inspect Recorded Actions in the Time-Travel Timeline

Every click you make in Preview is recorded automatically—switch to the Timeline (`⏱`) tab right next to Preview to scrub backward through every step.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Test interactive state transitions, viewports, and multi-renderers on your active app.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Focus the Live Preview panel in the Right Dock | `#panel-preview, #dockRight` | 1800ms |
| 2 | Switch between Desktop, Tablet, and Mobile responsive viewports | `[data-preview-vp="tablet"], #panel-preview` | 2200ms |
| 3 | Open the Multi-Preview menu to launch Web, TUI, Mobile & LLVM CFG renderers | `#previewRendererMenuBtn` | 2200ms |
| 4 | Click live controls in Preview—every state transition is checked in real time | `#previewMount, #panel-preview` | 2100ms |
| 5 | Switch to Timeline (⏱) to inspect and scrub every recorded interaction step | `#panel-monitor, #dockRight` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Click ↺ Reset` | Reset live preview runtime state back to initState |
| `Click UI Inspect` | Hover/click any live widget to focus its SpecGraph node |

- **Pro Tip:** Multi-Preview panes, selected renderer themes, and responsive viewport mode all persist automatically on reload.
- **Pro Tip:** Switch to Timeline (⏱) after clicking buttons in Preview to scrub backward through every state transition.

---

## 4. Connected Multi-Screen Prototype Player

> **Click through connected multi-screen apps with live history, flow rail & standalone HTML export.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** An interactive multi-screen prototype player that executes real module ViewModels, tracks navigation history, displays a live Flow Rail, and exports standalone shareable HTML prototypes.

**When to use:** Use Prototype Mode when testing end-to-end user journeys across multiple screens or presenting an interactive demo to stakeholders.

### Key Concepts

- **Cross-Module Navigation:** Navigation nodes and edges in your Solution wire directly into back/forward navigable screens.
- **Flow Rail & Auto-Follow:** Visualizes all connected screens and highlights the live path as users click through.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch Connected Prototype Stage

Open Views ▾ → Proto to run your entire multi-screen Solution as a clickable interactive prototype. Cross-module navigation edges become real clickable screen transitions.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through all connected screens in your current Solution as a live prototype.

#### Step 2: Navigate Screens, Back/Forward & Device Frames

Click screen links inside the prototype or use the Flow Rail to jump between modules, inspect navigation history, and switch Desktop/Tablet/Mobile device frames.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through all connected screens in your current Solution as a live prototype.

#### Step 3: Export a Shareable Standalone HTML Prototype

Use Export ▾ → Export Connected Prototype (.html) to bundle all connected screens into a single self-contained HTML file stakeholders can click through offline.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through all connected screens in your current Solution as a live prototype.

#### Step 4: Use the Interactive Flow Rail to Jump Between Screens

The Flow Rail lists every connected screen in your Solution and highlights the active route as you click through transitions—toggle Auto-Follow to track navigation automatically.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through all connected screens in your current Solution as a live prototype.

#### Step 5: Test Desktop, Tablet & Mobile Device Frames

Switch device frame sizes directly inside Prototype Mode to verify responsive touch ergonomics across every screen in the user journey.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through all connected screens in your current Solution as a live prototype.

#### Step 6: Jump Back to Edit Any Screen’s SpecGraph Instantly

Spot a UX tweak while clicking through your prototype? Click Graph (`Alt+1`) or Design (`Alt+3`) to edit the active screen immediately, then return to Prototype.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click through all connected screens in your current Solution as a live prototype.

**Shortcut:** `Alt+1 / Alt+3`

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Launch Connected Prototype Mode from Views ▾ | `#moreStagesMenuBtn` | 1800ms |
| 2 | Click through real multi-screen transitions with live ViewModel state | `#prototypeStage` | 2400ms |
| 3 | Export a single self-contained Connected Prototype (.html) from Export ▾ | `#exportMenuBtn` | 2000ms |
| 4 | Use the Flow Rail & history bar to test multi-screen navigation paths | `#prototypeStage` | 2200ms |
| 5 | Return cleanly to Graph Mode anytime via Alt+1 to refine any screen | `#stageGraphBtn` | 1800ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Views ▾ → Proto` | Enter Connected Prototype Player |
| `Back / Forward Buttons` | Step backward or forward through visited prototype screens |

- **Pro Tip:** Each module maintains its own live runtime state as you navigate back and forth during a prototype session.
- **Pro Tip:** Export Connected Prototype (.html) creates a zero-dependency file that runs in any browser.

---

## 5. Figma (.fig), Sketch (.sketch) & Diagram Export

> **Import/export real Figma .fig binaries, Sketch archives, DTCG design tokens & SVG/PNG/PDF diagrams.**
> **Difficulty:** `intermediate` · **Estimated Time:** `4 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Full bidirectional design tool interoperability with native Figma (.fig), Sketch (.sketch), Figma REST JSON, W3C DTCG Design Tokens, plus publication-quality SVG/PNG/PDF diagram exports.

**When to use:** Use Design Interop when collaborating with designers in Figma/Sketch, syncing design tokens, or embedding crisp vector diagrams into architecture docs.

### Key Concepts

- **Native .fig & .sketch Codecs:** Reads and writes authentic Figma Kiwi binary archives and Sketch JSON-in-ZIP documents directly in-browser.
- **W3C DTCG Tokens:** Maps StyleNode and DesignVariableAtom nodes cleanly to standard Light/Dark/Compact token files.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the Figma & Sketch Interop Dialog

From Export ▾ (or the Design toolbar Export menu), open the Figma & Sketch Import/Export dialog to convert directly between LeanUI SpecGraphs and native `.fig` / `.sketch` files.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import Figma/Sketch designs into your current app or export production design assets.

#### Step 2: Native Binary .fig, .sketch & W3C DTCG Tokens

Export valid Figma binary `.fig` archives, Figma REST JSON, Figma Plugin scripts, Sketch `.sketch` ZIP archives, and W3C Design Tokens (`.tokens.json`)—or drop existing files to import.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import Figma/Sketch designs into your current app or export production design assets.

#### Step 3: High-DPI Diagram Export (SVG · PNG · PDF)

Use Export ▾ → Export Diagram to export publication-grade Light or Dark SVG, 2×/4× PNG, or print-ready PDF schematics of your Graph, AppFlow, or Design artboards.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import Figma/Sketch designs into your current app or export production design assets.

#### Step 4: Export W3C DTCG Design Tokens (`.tokens.json`)

Every `StyleNode` and `DesignVariableAtom` in your graph compiles cleanly into standard W3C Design Tokens with Light, Dark, and Compact modes.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import Figma/Sketch designs into your current app or export production design assets.

#### Step 5: Generate Runnable Figma Plugins (`manifest.json` + `code.js`)

In addition to native `.fig` binaries, export a turnkey Figma Plugin bundle directly from Design Mode to reconstruct Auto-Layout components inside Figma Desktop.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import Figma/Sketch designs into your current app or export production design assets.

#### Step 6: Clean High-DPI Architecture Diagrams for Docs & PRs

Use Export ▾ → Export Diagram (SVG/PNG/PDF) with Light or Dark theme to embed crisp, resolution-independent node graphs into pull requests or RFCs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import Figma/Sketch designs into your current app or export production design assets.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open the Figma (.fig) & Sketch (.sketch) Bidirectional Interop Dialog | `#exportMenuBtn` | 2000ms |
| 2 | Import existing .fig/.sketch designs or export native binaries & DTCG Tokens | `dialog[open], #exportMenuBtn` | 2500ms |
| 3 | Close dialog and access SVG/PNG/PDF Diagram Export from Export ▾ anytime | `#exportMenuBtn` | 1900ms |
| 4 | Switch to Design Mode to inspect Auto-Layout & token readiness before export | `#stageDesignBtn` | 2100ms |
| 5 | Export native .fig, .sketch, DTCG tokens, or crisp SVG/PNG/PDF diagrams from Export ▾ | `#exportMenuBtn` | 2000ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Export ▾ → Figma & Sketch` | Open bidirectional Design Interop dialog |
| `Export ▾ → Export Diagram` | Export SVG / PNG / PDF schematic with theme & DPI options |

- **Pro Tip:** Run the 10-Rule Heuristic Auto-Fix in Design Mode before exporting to Figma for clean Auto-Layout frames.
- **Pro Tip:** Choose "Clean" mode in Diagram Export to export crisp un-dimmed architecture diagrams.

---

## 6. Dual-Mode Vector Graphics Studio (WYSIWYG ⇄ Procedural Graph)

> **Draw with 12 Illustrator/CorelDRAW tools, edit cubic Bézier handles with G¹ tangent coupling, run live Boolean Pathfinders, and sync losslessly with LeanUI’s Visual Node Graph.**
> **Difficulty:** `beginner` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Full Adobe Illustrator & CorelDRAW-class Dual-Mode Vector Graphics Studio inside LeanUI: 12 drawing tools, cubic Bézier anchor/handle editing, Convert to Curves (Ctrl+Q), live non-destructive Boolean Pathfinder, bidirectional Graph ⇄ Vector split mode, standalone SVG 1.1 export, CLI, and 4 MCP tools.

**When to use:** Use whenever designing icons, emblems, diagrams, illustrations, or procedural vector artwork that requires non-destructive editing and mathematical Lean 4 verification.

### Key Concepts

- **Dual-Mode Graph ⇄ WYSIWYG:** Every artboard, layer, vector shape, live Boolean, and modifier is simultaneously a WYSIWYG object and a connected SpecGraph DAG node.
- **G¹ Smooth & Symmetric Bézier Handles:** Cubic Bézier control handles stay strictly collinear during interactive editing, satisfying mathematical continuity theorems.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the ✒ Vector Graphics Studio Stage

Click ✒ Vector in the primary Stage Switcher to launch LeanUI’s full-screen Adobe Illustrator & CorelDRAW-class non-destructive vector artboard.

- **What:** Dedicated Dual-Mode Vector Graphics Studio backed by a zero-DOM reusable `@leanui/core` computational geometry engine.
- **Why:** Combines direct tactile Bézier illustration with procedural node-graph composability and Lean 4 formal geometry proofs.
- **How:** Renders pure SVG 1.1 from an immutable VectorDocument DAG with interactive selection, resize, rotate, and Bézier handle overlays.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between Emblem Badge, UI Icon Pack, Technical CAD, or Blank Artboard from the preset selector.

**Shortcut:** `Alt+5`

<!-- screen: vector-studio-wysiwyg-bezier | Dual-Mode Vector Graphics Studio — WYSIWYG Artboard, 12 Illustrator/CorelDRAW Tools, Direct-Select G¹ Cubic Bézier Handles & Inspector -->

#### Step 2: Draw Parametric Shapes & Paths with the 12-Tool Rail

Use the left vertical rail (Select `V`, Direct Select `A`, Pen `P`, Rect `M`, Ellipse `L`, Polygon `Y`, Star `S`, Line `\`, Text `T`, Knife `K`, Eyedropper `I`, Hand `H`) to sketch shapes directly on the artboard.

- **What:** Complete 12-tool Illustrator & CorelDRAW vertical tool rail with single-key shortcuts and grid snapping.
- **Why:** Keeps the canvas dominant (Rule 9) while making every drawing, cutting, and sampling tool 1 keystroke away.
- **How:** Drag on the artboard with M/L/Y/S/\ to draw parametric primitives, or click with P (Pen) to place cubic Bézier curves.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press `M` for Rectangle, `S` for Star, or `P` for Pen Tool, and toggle Grid/Snap in the bottom bar.

**Shortcut:** `V / A / P / M`

#### Step 3: Edit Cubic Bézier Anchors & G¹ Smooth Tangents (`A` & `Ctrl+Q`)

Select any parametric shape and click Ctrl+Q Curves (Convert to Curves), then press `A` (Direct Selection) to drag square corner anchors, round smooth anchors, and cyan cubic tangent handles.

- **What:** Full CorelDRAW `Ctrl+Q` Convert-to-Curves + Illustrator Direct Selection Bézier node & tangent editing.
- **Why:** Moving one handle on a Smooth or Symmetric anchor automatically maintains G¹ collinearity so curves stay silky-smooth and pass Lean 4 verification.
- **How:** moveBezierHandle() enforces collinear opposite handles in real time for `smooth` and `symmetric` point types.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click an anchor node in Direct Selection mode to switch between Corner, Smooth, and Symmetric, or insert/delete anchors.

**Shortcut:** `A / Ctrl+Q`

#### Step 4: Combine Shapes Non-Destructively with Live Boolean Pathfinder

Shift+Click two or more shapes (in canvas or Layers) and click ∪ Union, − Subtract, ∩ Intersect, or ⊕ Exclude. Source operands stay 100% live and editable underneath!

- **What:** Non-destructive Boolean Pathfinder DAG (`boolean_op` nodes) rather than destructive flattened geometry.
- **Why:** You can tweak operand radii, positions, or swap Subtract → Intersect at any time without losing original shapes.
- **How:** evaluateBooleanOp() evaluates live 2D contour orientation and polygon clipping on every frame.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect the Emblem Badge’s Live Boolean Ring node to switch between Union, Subtract, Intersect, and Exclude live.

#### Step 5: Edit Side-by-Side in Live Procedural Graph ⇄ Vector Split Mode

Click ◫ Graph ⇄ Vector to open LeanUI’s Visual Node Graph beside the WYSIWYG artboard! Every Layer, Shape, Live Boolean, Modifier, and Lean 4 Invariant appears as live connected nodes and wires.

- **What:** 100% bidirectional lossless synchronization between `VectorDocument` and `SpecGraph`.
- **Why:** Unlocks procedural architecture inspection, visual graph wiring, and seamless round-tripping with LeanUI’s full IDE.
- **How:** vectorDocumentToSpecGraph() and specGraphToVectorDocument() project and restore every node, layer, and modifier cleanly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Drag the vertical splitter between the Node Graph and Vector Artboard, or click ↺ Sync to Graph at any time.

<!-- screen: vector-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ WYSIWYG Vector Split — Lossless Bidirectional DAG Sync with Layers, Booleans & Modifiers -->

#### Step 6: Export Publication-Grade SVG 1.1, Lean 4 Spec, CLI & MCP

Click ⬇ .svg for clean standalone SVG 1.1 with gradients, filters & clip-paths, click ⬇ .lean for your sorry-free Lean 4 geometry spec, or run `leanui vector emblem_badge --svg out.svg --lean out.lean` in CLI.

- **What:** Reusable zero-DOM engine running identically in Browser, CLI, Node.js, and 4 MCP tools.
- **Why:** Lets designers, CI pipelines, and AI agents generate and formally verify vector graphics with identical deterministic output.
- **How:** renderVectorDocumentToSvg() compiles evaluated geometry, gradients, clip masks, and SVG filters directly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Automate via MCP with `leanui_vector_create_or_load`, `leanui_vector_edit_and_modify`, `leanui_vector_verify_lean4`, and `leanui_vector_export_svg`.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open ✒ Vector Graphics Studio to view the Emblem Badge artboard | `#stageVectorBtn, #vectorStage` | 1800ms |
| 2 | Activate Direct Selection (A) to reveal cubic Bézier anchors & G¹ cyan tangent handles | `[data-vec-tool="direct_select"], #vectorStage` | 2100ms |
| 3 | Toggle ◫ Graph ⇄ Vector Split to inspect the live procedural Vector DAG beside the artboard | `#vsToggleSplitBtn, #vectorStage` | 2200ms |
| 4 | Open λ Proofs (10/10) to inspect all 10 formal Lean 4 geometric theorems | `[data-vs-tab="proofs"], #vectorStage` | 2000ms |
| 5 | Return to full WYSIWYG Vector view cleanly | `#vsToggleSplitBtn, #vectorStage` | 1600ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `V / A / P / M / L / Y / S / T / K / I / H` | Switch between all 12 Vector Studio drawing & editing tools |
| `Ctrl+Q / Cmd+Q` | Convert selected parametric shape into editable cubic Bézier curves |

- **Pro Tip:** Shift+Click multiple shapes in the Layers tree or on canvas to activate the Live Boolean Pathfinder (∪, −, ∩, ⊕).
- **Pro Tip:** Use the Eyedropper tool (`I`) to copy Fill gradients, Stroke styling, Opacity, and Blend Modes onto your current selection in 1 click.

---

## 7. Dual-Mode Raster Graphics Studio (WYSIWYG ⇄ Procedural Graph)

> **Paint non-destructively with 14 Photoshop/Corel tools, 10 pressure-sensitive brush tips, marching-ants selections, live RGB histograms, and 100% lossless Graph ⇄ Raster split sync.**
> **Difficulty:** `beginner` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Adobe Photoshop & Corel PHOTO-PAINT-class Dual-Mode Raster Graphics Studio inside LeanUI: 14 tools, 10 pressure-sensitive brush tips, 16 blend modes, marching-ants selections, non-destructive crop, live RGB histogram, bidirectional Graph ⇄ Raster split, pure-TS lossless PNG export, CLI, and 4 MCP tools.

**When to use:** Use whenever painting, retouching, color-grading, compositing multi-layer raster artwork, or building procedural pixel pipelines with formal Lean 4 safety guarantees.

### Key Concepts

- **Dual-Mode Graph ⇄ Raster Compositor:** Every pixel layer, adjustment layer, brush stroke stack, mask, and smart filter syncs losslessly with LeanUI’s Visual Node Graph.
- **Zero-DOM RGBA Engine & PNG Encoder:** Software pixel compositing, 16 blend modes, 12 smart filters, and spec-compliant PNG encoding work identically in Browser, CLI, and MCP.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the 🎨 Raster Graphics Studio Stage

Click 🎨 Raster in the primary Stage Switcher to launch LeanUI’s full-screen Adobe Photoshop & Corel PHOTO-PAINT-class non-destructive raster workstation.

- **What:** Dual-Mode Raster Graphics Studio backed by a zero-DOM pure-TypeScript RGBA software compositor (`@leanui/core/raster-studio`).
- **Why:** Unifies tactile pixel painting, selections, and compositing with procedural node-graph composability and Lean 4 formal verification.
- **How:** Composites multi-layer RGBA buffers live with 16 blend modes, soft alpha masks, and real-time 256-bin RGB histograms.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Explore Studio Lighting Comp, Alpine Sunset Grade, Synthwave Prism FX, or Blank Canvas from the template switcher.

<!-- screen: raster-studio-wysiwyg-brush | Dual-Mode Raster Graphics Studio — WYSIWYG Pixel Canvas, 14 Photoshop/Corel Tools, Live 256-Bin RGB Histogram & 16 Blend Modes -->

#### Step 2: Paint, Retouch & Select with the 14-Tool Photoshop / Corel Rail

Use the left vertical rail (Move `V`, Rect/Ellipse Marquee `M`/`E`, Lasso `L`, Magic Wand `W`, Crop `C`, Brush `B`, Eraser `X`, Bucket Fill `G`, Gradient `D`, Clone Stamp `S`, Dodge/Burn `O`, Eyedropper `I`, Hand `H`) plus Foreground/Background color swatches.

- **What:** Complete 14-tool painting, retouching, selection, and cropping vertical rail with single-key shortcuts.
- **Why:** Keeps the canvas dominant (Rule 9) while putting every Photoshop and Corel PHOTO-PAINT tool one keystroke away.
- **How:** Records every stroke and fill non-destructively onto the active layer so edits remain 100% reversible and inspectable.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Press `Shift+X` to swap Foreground and Background colors, or click the Eyedropper (`I`) to sample any composited pixel.

**Shortcut:** `B / X / M / W / C`

#### Step 3: Customize Pressure-Sensitive Brush Engine Presets

Switch to ◈ FX & Brush to choose among 8 brush tips (Soft Round, Hard Round, Airbrush, Calligraphy, Textured Chalk, Smudge, Dodge, Burn) and tune Size, Hardness, Opacity, and Flow.

- **What:** Full non-destructive pressure-sensitive dab rasterizer with angle-aware calligraphy, procedural chalk grain, clone stamp, and dodge/burn.
- **Why:** Produces expressive painterly brushwork while preserving full immutable history and stroke finiteness proofs.
- **How:** rasterizeBrushStroke() interpolates pressure and spacing smoothly across every pointer point.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Adjust Size directly in the top bar slider while painting with `B` (Brush) or `X` (Eraser).

#### Step 4: Select Regions with Marquee, Lasso, Magic Wand & Non-Destructive Crop

Drag with Rect (`M`), Ellipse (`E`), Lasso (`L`), or click with Magic Wand (`W`) to create marching-ants selections; invert (`⇄ Invert`), deselect (`Ctrl+D`), or drag with Crop (`C`) to reframe non-destructively.

- **What:** Feathered selections, flood-fill tolerance Magic Wand, and transform-based non-destructive cropping.
- **Why:** Lets you constrain Bucket Fills and Gradients to exact regions without ever discarding off-canvas pixels.
- **How:** computeMagicWandSelection() runs tolerance-bounded flood fill directly on the live composited RGBA buffer.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Crop (`C`) offsets layer transforms non-destructively — press `Ctrl+Z` at any time to restore the full canvas.

**Shortcut:** `M / W / Ctrl+D`

#### Step 5: Inspect & Edit Side-by-Side in Live Graph ⇄ Raster Split Mode

Click ◫ Graph ⇄ Raster to open LeanUI’s Visual Node Graph beside the live pixel canvas! Every Canvas State, Compositing Layer, Smart Filter, and Lean 4 Raster Invariant appears as live connected nodes & wires with 0 verification errors.

- **What:** 100% bidirectional lossless sync between `RasterDocument` and `SpecGraph`.
- **Why:** Exposes the entire non-destructive Photoshop/Corel layer & filter pipeline as a visual compositing DAG.
- **How:** rasterDocumentToSpecGraph() and specGraphToRasterDocument() serialize and restore every layer, stroke, mask, and filter losslessly.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Drag the vertical splitter to balance the Node Graph and WYSIWYG Pixel Canvas.

<!-- screen: raster-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ WYSIWYG Raster Split — Lossless Bidirectional Compositing DAG Sync (0 Errors) -->

#### Step 6: Export Lossless Binary PNG, Lean 4 Spec, CLI & MCP

Click ⬇ .png to export a spec-compliant lossless RGBA PNG encoded in pure TypeScript (real CRC-32 + Adler-32), click ⬇ .lean for your sorry-free Lean 4 spec, or run `leanui raster studio_portrait_comp --png out.png --lean out.lean` in CLI.

- **What:** Zero-dependency binary PNG encoder running identically across Browser, CLI, Node.js, and 4 MCP tools.
- **Why:** Guarantees deterministic, bit-exact raster artifacts in local workflows, CI pipelines, and AI agents.
- **How:** encodeRgbaToPng() emits RFC 1950 zlib scanlines wrapped in standard `IHDR`, `IDAT`, and `IEND` chunks.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Automate via MCP with `leanui_raster_create_or_load`, `leanui_raster_paint_and_filter`, `leanui_raster_verify_lean4`, and `leanui_raster_export_png`.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 🎨 Raster Graphics Studio to view the Studio Lighting Composite & live RGB Histogram | `#stageRasterBtn, #rasterStage` | 1900ms |
| 2 | Switch to ◈ FX & Brush to inspect brush tips & live non-destructive Smart Filters | `[data-rs-tab="adjustments"], #rasterStage` | 2000ms |
| 3 | Toggle ◫ Graph ⇄ Raster Split to inspect the live compositing DAG beside the pixel canvas | `#rsToggleSplitBtn, #rasterStage` | 2200ms |
| 4 | Open λ Proofs (10/10) to inspect all 10 formal Lean 4 raster compositing theorems | `[data-rs-tab="proofs"], #rasterStage` | 2100ms |
| 5 | Return to full WYSIWYG Raster view cleanly | `#rsToggleSplitBtn, #rasterStage` | 1600ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `V / M / E / L / W / C / B / X / G / D / S / O / I / H` | Switch across all 14 Raster Studio tools |
| `Ctrl+Z / Ctrl+Y / Ctrl+D / Shift+X` | Undo, Redo, Deselect marquee, or Swap FG/BG colors |

- **Pro Tip:** Use `◫ Graph ⇄ Raster` to audit complex multi-layer adjustment & smart-filter chains visually as a clean DAG.
- **Pro Tip:** Watch the live 256-bin RGB + Luminance histogram in the Layers tab while tweaking Curves, Levels, or Brightness/Contrast.

---

## 8. Dual-Mode 2D & 3D AutoCAD Studio (WYSIWYG ⇄ Procedural Graph)

> **Draft 2D sketches & 3D B-Rep solids with 16 AutoCAD tools, live 3D Orbit, OSNAP, authentic AutoCAD Command Line, and 100% lossless Graph ⇄ CAD split sync.**
> **Difficulty:** `beginner` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Full AutoCAD-class Dual-Mode 2D & 3D CAD Studio inside LeanUI: 16 drafting & destructive tools, 3D B-Rep solids, live Orbit & 5 projections, 5 render styles, OSNAP, authentic Command Line, AutoCAD Layer Table, bidirectional Graph ⇄ CAD split, DXF/DWG codecs, and Lean 4 + OWL verification.

**When to use:** Use whenever drafting 2D floorplans, designing 3D mechanical assemblies, executing destructive CAD commands, or syncing CAD models with LeanUI’s Visual Graph.

### Key Concepts

- **Dual-Mode Graph ⇄ 2D/3D CAD:** Every CAD entity, layer table, block table, and semantic relationship syncs losslessly with LeanUI SpecGraph.
- **AutoCAD Destructive Commands & Command Line:** Supports real destructive TRIM, FILLET, OFFSET, EXPLODE, EXTRUDE, and ERASE via toolbar or `Command:` bar.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open the 📐 2D/3D CAD Studio Stage

Click 📐 CAD in the Stage Switcher to launch LeanUI’s AutoCAD-class 2D/3D engineering workstation backed by `@leanui/core/cad-studio`.

- **What:** Zero-DOM 2D & 3D B-Rep CAD engine supporting Wireframe, Hidden Line, Shaded, Shaded+Edges, and X-Ray rendering.
- **Why:** Combines tactile 2D/3D AutoCAD drafting with procedural SpecGraph DAG composability and formal Lean 4 + OWL 2 verification.
- **How:** Projects 2D entities and triangulated 3D solids through live Orthographic (Top/Front/Right), Isometric, and Perspective 3D cameras.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Explore CNC Bracket 3D.dwg, Floorplan 2D.dwg, Planetary Drive Hub 3D.dwg, or Blank Drawing.dwg.

<!-- screen: cad-studio-3d-wysiwyg | 2D & 3D AutoCAD Studio — Shaded 3D B-Rep CNC Bearing Bracket, 16 AutoCAD Tools, OSNAP, Command Line & Layer Table -->

#### Step 2: Draft 2D Sketches & 3D Solids with 16 AutoCAD Tools

Use the left vertical rail (Select, 3D Orbit, LINE, POLYLINE, CIRCLE, ARC, RECT, DIM, BOX, CYLINDER, EXTRUDE, TRIM, FILLET, OFFSET, EXPLODE, ERASE) alongside OSNAP toggles (`END`, `MID`, `CEN`, `GRID`, `ORTHO`).

- **What:** Full 16-tool AutoCAD 2D/3D drafting & destructive modification rail with precision object snapping.
- **Why:** Keeps the 2D/3D model space dominant while putting every engineering command one click or command away.
- **How:** snapWorldPoint() snaps cursor coordinates onto entity endpoints, midpoints, centers, or grid spacing.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select 3D Orbit (`⟳`) and drag anywhere in the viewport to inspect 3D solids from every angle.

**Shortcut:** `L / C / R / BOX / EXT`

#### Step 3: Execute Precision Commands in the AutoCAD Command Line

Click the bottom `Command:` bar and type real AutoCAD commands like `BOX 0,0,0 50 40 25`, `CIRCLE 40,20 18`, `LINE 0,0 100,0`, `EXTRUDE 24`, `FILLET 8`, `OFFSET 10`, or `EXPLODE`.

- **What:** Authentic AutoCAD text command-line interpreter with full 40-step Undo/Redo history.
- **Why:** Enables millimeter-exact coordinate entry and high-speed keyboard drafting.
- **How:** executeCadCommand() parses commands, coordinates, and parameters directly onto immutable CadDocument snapshots.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Try typing `CYL 60,0,18 14 32` and pressing Enter to place a precision cylindrical boss.

#### Step 4: Switch 2D/3D Projections & Render Styles Live

Use the top dropdowns to switch between `3D Iso`, `3D Persp`, `Top 2D`, `Front`, and `Right`, and toggle `Shaded+Edges`, `Shaded`, `Wireframe`, `Hidden Line`, and `X-Ray`.

- **What:** Real-time 3D painter-sorted directional shading + crisp engineering wireframe & hidden-line views.
- **Why:** Lets engineers inspect internal geometry in X-Ray/Wireframe and verify surface shading in 3D.
- **How:** projectPoint3D() and shadeFaceColor() evaluate exact face normals and depth sorting per frame.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch to `Top 2D` when drafting 2D floorplans or sketches, then switch to `3D Iso` after running `EXTRUDE`.

#### Step 5: Inspect Side-by-Side in Live Procedural Graph ⇄ CAD Split Mode

Click ◫ Graph ⇄ CAD to open LeanUI’s Visual Node Graph beside the 2D/3D CAD viewport! Every entity, `partOf`/CSG dependency, and Lean 4 + OWL invariant appears as connected nodes with `Verified (0 err)`.

- **What:** 100% lossless bidirectional sync between `CadDocument` and LeanUI `SpecGraph`.
- **Why:** Turns engineering assemblies into inspectable, verifiable procedural DAGs.
- **How:** cadDocumentToSpecGraph() and specGraphToCadDocument() preserve all layers, blocks, entities, and camera states.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Drag the splitter between the Node Graph and 3D CAD Viewport to balance your workspace.

<!-- screen: cad-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ 2D/3D CAD Split — Lossless Bidirectional CAD DAG Sync (Verified 0 err) -->

#### Step 6: Manage AutoCAD Layers (ACI Colors, Freeze, Lock & Linetypes)

In ☰ Layers, toggle layer visibility (`💡`), Freeze/Thaw (`❄`), Lock (`🔒`), create new layers (`+ Layer`), and inspect AutoCAD Color Index (`ACI 1–255`) assignments and Block counts.

- **What:** Full AutoCAD Layer Table with ACI colors, linetypes (`Continuous`, `DASHED`, `CENTER`), and lineweights.
- **Why:** Keeps 3D solids, fasteners, 2D construction sketches, and engineering dimensions cleanly separated for DXF/DWG export.
- **How:** Lean 4 theorem `layer_table_closed` and SHACL shape `sh_cad_entity_on_layer` verify every entity layer link.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any entity in the Model Entities list to highlight it in cyan in the 3D viewport.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 📐 2D/3D CAD Studio to inspect the shaded 3D CNC Bearing Bracket | `#stageCadBtn, #cadStage` | 1900ms |
| 2 | Toggle ◫ Graph ⇄ CAD Split to inspect the live procedural CAD DAG beside the 3D viewport | `#csToggleSplitBtn, #cadStage` | 2200ms |
| 3 | Open 🕸 OWL to inspect inferred semantic triples & OWL 2 class hierarchy | `[data-cs-tab="ontology"], #cadStage` | 2100ms |
| 4 | Open λ 10/10 to inspect all 10 formal Lean 4 CAD + OWL proofs & 3D volume | `[data-cs-tab="proofs"], #cadStage` | 2100ms |
| 5 | Return to full 2D/3D CAD workspace cleanly | `#csToggleSplitBtn, #cadStage` | 1600ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl+Z / Ctrl+Y / Delete` | Undo, Redo, or Erase selected CAD entities |

- **Pro Tip:** Draft a 2D rectangle (`REC 0,0 80 50`), run `FILLET 8`, then run `EXTRUDE 24` to create a filleted 3D solid in 3 commands.
- **Pro Tip:** Hold `Shift` and drag in the viewport to pan the 2D/3D camera smoothly.

---

## 9. Dual-Mode PDF 1.7 / PDF/A-2b Studio (WYSIWYG ⇄ Procedural Graph)

> **Author multi-page PDF 1.7 / PDF/A-2b documents with OCG layers, non-destructive print FX & lossless Procedural Graph split.**
> **Difficulty:** `intermediate` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Adobe Acrobat / InDesign–class Dual-Mode PDF 1.7 / PDF/A-2b / PDF/UA-1 Studio combining multi-page print WYSIWYG editing, 16 tools, PDF 1.5 OCG layers, non-destructive print FX, real binary .pdf encoding/import, and 100% lossless Procedural Graph sync.

**When to use:** Use whenever designing verified technical specifications, invoices, interactive AcroForms, or multi-page print-ready PDFs directly inside LeanUI.

### Key Concepts

- **Dual-Mode Graph ⇄ PDF Split:** Every PDF page, element, effect, and invariant projects losslessly into LeanUI SpecGraph nodes and round-trips back.
- **Real Binary PDF 1.7 Codec:** Emits authentic `%PDF-1.7` binaries with real drawing streams, `/OCProperties`, `/AcroForm`, `/Outlines`, `xref`, and `%%EOF`.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Launch 📄 PDF Studio (ISO 32000-1 Print WYSIWYG)

Click `📄 PDF` in the top stage bar to open LeanUI’s Adobe Acrobat / InDesign–class multi-page PDF Studio loaded with the verified 2-page Engineering Specification.

- **What:** Zero-DOM reusable PDF 1.7 / PDF/A-2b / PDF/UA-1 engine with crisp print paper rendering, crop/bleed marks, and 16 authoring tools.
- **Why:** Unifies publication-grade PDF layout with formal mathematical verification and bidirectional procedural graphs.
- **How:** Powered by `@leanui/core/pdf-studio` (`renderPdfPageToSvg` + `encodePdfDocumentToBytes`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between Engineering Spec (2p), Commercial Invoice, Compliance AcroForm, and Blank A4 from the top template selector.

<!-- screen: pdf-studio-wysiwyg | Dual-Mode PDF 1.7 / PDF/A-2b Studio — Multi-Page Print WYSIWYG, 16 Tools, OCG Layers & 10/10 Lean 4 QED -->

#### Step 2: Author Typography, Vector Graphics, Tables, Charts & QR Codes

Pick any of the 16 tools on the left vertical rail (Text, Rect, Ellipse, Line, Bézier Path, Table, Bar Chart, Tagged Figure, QR Code, AcroForm widgets, or Review Annotations) and click directly on the paper page to place it.

- **What:** 15 structured PDF content & interactive element kinds rendered at exact ISO point coordinates (1 pt = 1/72 in).
- **Why:** Every placed object automatically inherits an active PDF 1.5 Optional Content Group (OCG) layer and PDF/UA semantic tag.
- **How:** All edits commit to a 40-step immutable Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`) that restores both page index and selection.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click ✒ +Vec inside the Pages tab to import a live LeanUI Vector Studio artboard straight onto your PDF page.

#### Step 3: Manage Multi-Page Layouts & PDF 1.5 Optional Content Group Layers

Use the `☰ Pages` tab to switch pages, add/duplicate/delete/rotate Portrait↔Landscape pages, and toggle OCG layer visibility (`👁`) or printability (`🖨`).

- **What:** Full multi-page document organizer and ISO 32000-1 `/OCProperties` layer management.
- **Why:** Separates layout chrome, content, interactive AcroForm fields, and reviewer annotations cleanly for both screen and press output.
- **How:** Layer visibility and printability flags compile directly into real `/OCG` PDF catalog dictionaries.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Use the topbar `◀ P1/2 ▶` and `↻` controls to step across pages and rotate page orientation.

#### Step 4: Inspect Element Properties & Non-Destructive Print Production FX

Open `◈ Props` to edit coordinates, typography sizes, PDF/UA alt-text, AcroForm field names, Z-order, and toggle non-destructive Watermarks, Running Headers/Footers, Crop/Bleed Marks, or Bates Stamps.

- **What:** Non-destructive page-wide print production modifiers applied live during SVG preview and binary PDF encoding.
- **Why:** Lets you toggle draft watermarks, Bates numbering, or press trim marks in one click without altering underlying page content.
- **How:** Toggle any effect ON/OFF or click `+ Bates` / `+ WM` in the Print FX section.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Dynamic variables `{{page}}`, `{{totalPages}}`, and `{{title}}` update automatically across all pages.

#### Step 5: Toggle ◫ Graph ⇄ PDF Live Bidirectional Split Mode

Click `◫ Graph ⇄ PDF` in the topbar to open the live Procedural PDF Node Graph side-by-side with the print paper canvas.

- **What:** 100% lossless bidirectional synchronization (`pdfDocumentToSpecGraph` ↔ `specGraphToPdfDocument`).
- **Why:** Exposes every PDF page, content element, non-destructive effect, and Lean 4 invariant as typed LeanUI graph nodes.
- **How:** Adding pages, importing vectors, or placing elements syncs the procedural DAG automatically with 0 verifier errors.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Drag the center resizer divider to give more room to either the Procedural Graph or the Print Paper Viewport.

<!-- screen: pdf-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ Multi-Page PDF Split — Lossless Bidirectional Document DAG Sync -->

#### Step 6: Export Real Binary `%PDF-1.7` & Lossless Re-Import

Click `⬇ .pdf` to download a real ISO 32000-1 binary `.pdf` openable in Adobe Acrobat, Preview, and Chrome, or click `⬆ Import` to load any LeanUI or external `.pdf` file back into the studio.

- **What:** Pure-TypeScript binary PDF 1.7 encoder & parser with exact byte-offset `xref` table, `startxref`, and `%%EOF`.
- **Why:** Zero external runtime dependencies — produces real archival-ready PDFs directly inside the browser, CLI, or MCP server.
- **How:** LeanUI PDFs embed a lossless state stream while external PDFs automatically extract `/MediaBox` geometry and text runs.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect the live binary byte size directly in the top-left viewport HUD badge.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 📄 PDF Studio with the 2-page Verified Engineering Spec | `#stagePdfBtn` | 1800ms |
| 2 | Inspect Pages, OCG Layers & Page Elements on the right rail | `.ps-right-rail` | 1900ms |
| 3 | Toggle ◫ Graph ⇄ PDF live bidirectional split mode | `#psToggleSplitBtn` | 2200ms |
| 4 | Return to full WYSIWYG paper view and open Props & Print FX | `[data-ps-tab="props"]` | 1900ms |
| 5 | Export real binary ISO 32000-1 .pdf directly from the topbar | `#psExportPdfBtn` | 1700ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd+Z / Ctrl/Cmd+Y` | 40-Step PDF Undo / Redo (restores page index & selection) |
| `Delete / Backspace` | Delete Selected PDF Element(s) |

- **Pro Tip:** Enable BLEED and MARGINS toggles in the PDF statusbar to verify print-press safe zones visually.
- **Pro Tip:** Use ✒ +Vec to pull any verified Vector Studio illustration onto your current PDF page as native PDF vectors.

---

## 10. Dual-Mode Markdown Studio (GFM WYSIWYG / Source ⇄ Graph)

> **Author CommonMark + GFM documents with Frontmatter, Mermaid, Math, Non-Destructive Publishing FX & live Procedural Graph split.**
> **Difficulty:** `intermediate` · **Estimated Time:** `7 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Obsidian / Typora / GFM–class Dual-Mode Markdown Studio featuring WYSIWYG, Source | Preview, and Raw `.md` modes, 14 GFM block tools, YAML frontmatter, non-destructive publishing transforms, direct Markdown → PDF 1.7 compilation, and 100% lossless Procedural Graph sync.

**When to use:** Use whenever writing verified RFCs, technical guides, API docs, or release changelogs with guaranteed heading hierarchy, anchor integrity, and multi-format export.

### Key Concepts

- **Dual-Mode Graph ⇄ Markdown Sync:** Projects YAML frontmatter, section hierarchy, blocks, transforms, and Lean 4 invariants into LeanUI SpecGraph nodes and round-trips losslessly.
- **Direct Markdown → PDF 1.7 Bridge:** Compiles Markdown documents directly into real ISO 32000-1 binary PDFs with bookmarks and 10/10 QED.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open 📝 MD Studio (CommonMark + GFM WYSIWYG)

Click `📝 MD` in the top stage bar to open LeanUI’s Obsidian / Typora–class Markdown Studio loaded with RFC-042.

- **What:** Zero-DOM reusable Markdown AST engine with YAML frontmatter, GitHub alert callouts, tables, checklists, Mermaid diagrams, and display math.
- **Why:** Keeps technical specifications, RFCs, and API documentation formally verified and synchronized with live LeanUI graphs.
- **How:** Powered by `@leanui/core/markdown-studio` (`parseMarkdownToDocument` + `renderMarkdownToHtml`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between RFC-042 Spec, SDK & MCP API, Release Notes, and Blank .md from the top template selector.

<!-- screen: markdown-studio-wysiwyg | Dual-Mode Markdown Studio — WYSIWYG RFC-042 Document, 14 GFM Block Tools, Outline & 10/10 Lean 4 QED -->

#### Step 2: Insert Structured GFM Blocks from the 14-Tool Left Rail

Click any tool on the left rail (`H1`, `H2`, `H3`, `¶`, `</>`, `❝`, `☑`, `⊞`, `⬡`, `∑`, `🖼`, `—`, `¹`) to insert headings, callouts, interactive task checklists, GFM tables, Mermaid diagrams, or LaTeX math.

- **What:** 11 typed Markdown AST block kinds with interactive task checkbox toggling right inside WYSIWYG preview.
- **Why:** Eliminates syntax guesswork while maintaining 100% lossless CommonMark + GFM serialization.
- **How:** Every edit records a snapshot on the 40-step Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any task checkbox directly in the article to toggle `- [x]` ↔ `- [ ]` live.

#### Step 3: Switch Between WYSIWYG, Source | Preview Split & Raw `.md`

Use the view mode selector in the topbar to switch effortlessly between clean `WYSIWYG`, side-by-side `Source | Preview`, and full `Raw .md` editing.

- **What:** Three synchronized authoring perspectives over a single canonical Markdown AST.
- **Why:** Lets you write fast in raw Markdown syntax while instantly inspecting rendered tables, alerts, and Auto-TOC.
- **How:** Edits in the raw `.md` textarea re-parse cleanly via `syncFromRawMarkdown()`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Try `Source | Preview` to see YAML frontmatter and rendered HTML side-by-side.

#### Step 4: Edit Frontmatter, Outline & Non-Destructive Publishing FX

Use `☰ Outline` for live heading navigation & YAML frontmatter editing, and `◈ Props` to toggle non-destructive Auto-TOC, Auto Section Numbering, Reading Time Banner, and Reference Links Appendix.

- **What:** Non-destructive publishing filters that enhance rendered HTML and exports without mutating your Markdown source blocks.
- **Why:** Lets you publish numbered RFCs or clean draft-stripped releases in one click.
- **How:** Toggle any transform ON/OFF inside the `◈ Props` tab.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Toggle `Auto Section Numbering` ON to prepend `1.`, `2.`, `2.1` dynamically across every section heading.

#### Step 5: Toggle ◫ Graph ⇄ MD Live Bidirectional Procedural Split

Click `◫ Graph ⇄ MD` in the topbar to open the live Procedural Markdown Node Graph side-by-side with your document.

- **What:** 100% lossless bidirectional synchronization (`markdownDocumentToSpecGraph` ↔ `specGraphToMarkdownDocument`).
- **Why:** Visualizes document headings, sections, blocks, transforms, and formal invariants as a verified LeanUI DAG.
- **How:** Inserting blocks or switching templates updates the Studio Graph with 0 verifier errors.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Drag the split divider handle to balance canvas and article widths.

<!-- screen: markdown-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ Markdown Split — Lossless Bidirectional AST DAG Sync -->

#### Step 6: Export `.md`, Standalone HTML5 & Direct Binary PDF 1.7

Export lossless `.md`, XSS-safe standalone `.html`, or click `⬇ .pdf` to compile your Markdown straight through LeanUI’s ISO 32000-1 Binary PDF 1.7 engine with bookmarks and running headers!

- **What:** Unified multi-format publishing directly from the Markdown AST with zero external dependencies.
- **Why:** Turns a single verified RFC into web docs, GitHub READMEs, and archival print PDFs in one click.
- **How:** Backed by `serializeMarkdownDocument`, `renderMarkdownToHtml`, and `markdownDocumentToPdfDocument`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click `⬆ Import` to bring any external `.md` file into LeanUI for instant 10-theorem auditing.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 📝 MD Studio with the verified RFC-042 Markdown document | `#stageMarkdownBtn` | 1800ms |
| 2 | Inspect the YAML Frontmatter, Heading Outline & AST Blocks | `.ms-right-rail` | 1900ms |
| 3 | Toggle ◫ Graph ⇄ MD live bidirectional procedural split mode | `#msToggleSplitBtn` | 2200ms |
| 4 | Return to full Markdown Studio and open Non-Destructive Publishing FX | `[data-ms-tab="props"]` | 1900ms |
| 5 | Compile directly to Binary PDF 1.7 or standalone HTML5 from the topbar | `#msExportPdfBtn` | 1700ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd+Z / Ctrl/Cmd+Y` | 40-Step Markdown Undo / Redo (restores selection) |
| `Delete / Backspace` | Delete Selected Markdown Block |

- **Pro Tip:** Use `Source | Preview` mode when editing complex tables or Mermaid flowcharts so you see live rendered output beside raw GFM.
- **Pro Tip:** Click `⬇ .pdf` to generate an archival PDF/A-2b document straight from your Markdown outline.

---

## 11. Dual-Mode Microsoft Excel Studio: Live Formula Engine, Charts & Graph ⇄ Workbook Split

> **Author multi-sheet ECMA-376 OpenXML (.xlsx) financial models with 30+ live Excel functions, embedded SVG charts, conditional formatting, and 100% lossless Graph ⇄ Workbook sync**
> **Difficulty:** `intermediate` · **Estimated Time:** `8 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Dual-Mode Microsoft Excel Studio for authoring, evaluating, and exporting verified ECMA-376 OpenXML (`.xlsx`) workbooks with 30+ live Excel functions, embedded SVG charts, CSV/PDF 1.7 export, and 100% lossless bidirectional Graph ⇄ Excel sync.

**When to use:** Use whenever building financial models, BOM inventories, KPI scorecards, or auditing imported `.xlsx`/`.csv` spreadsheets with formal DAG verification.

### Key Concepts

- **Pure-TS OOXML `.xlsx` Codec:** Encodes and decodes real PKZIP ECMA-376 SpreadsheetML archives (`[Content_Types].xml`, `xl/workbook.xml`, `xl/worksheets/sheet*.xml`, `xl/sharedStrings.xml`, `xl/styles.xml`) with zero external dependencies.
- **Lossless Graph ⇄ Excel Sync:** `excelWorkbookToSpecGraph` projects sheets, cells, formula dependency wires, charts, and invariants into the Studio Node Graph; `specGraphToExcelWorkbook` reconstructs the exact workbook losslessly.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Dual-Mode Microsoft Excel Studio

Click `📊 Excel` in the top stage bar to open the verified Financial P&L Model workbook with two worksheets (`P&L Summary` and `Assumptions`), live formula evaluation, conditional formatting, and embedded SVG charts.

- **What:** Zero-DOM ECMA-376 OpenXML (.xlsx) spreadsheet editor with live formula recalculation and embedded charts.
- **Why:** Traditional spreadsheets break silently with circular references, `#DIV/0!`, or stale copies; LeanUI models every workbook as a typed, verifiable DAG.
- **How:** Powered by `@leanui/core/excel-studio` (`createExcelWorkbookFromTemplate` + `evaluateExcelWorkbook`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between Financial P&L Model, Inventory & BOM Tracker, Project KPI Scorecard, and Blank Workbook from the top selector.

<!-- screen: excel-studio-wysiwyg | Dual-Mode Microsoft Excel Studio — Live Financial P&L Model, Formula Bar, Embedded SVG Charts & 10/10 Lean 4 QED -->

#### Step 2: Edit Formulas with Live Dependency Recalculation

Click any cell (such as `B4` or `F4`) and edit its value or Excel formula in the `fx` Formula Bar (`=SUM(B4:E4)`, `=IF(...)`, `=VLOOKUP(...)`, cross-sheet `Assumptions!B3`, or Named Ranges like `TaxRate`).

- **What:** 30+ built-in Excel functions with real-time topological DAG evaluation and cycle detection.
- **Why:** Every downstream total, margin percentage, tax expense, and chart bar updates deterministically in milliseconds.
- **How:** Press Enter in `#xsFormulaInput` or click `∑ SUM` / `μ AVG` to commit an undoable workbook snapshot.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click `fx` in the toolbar to toggle raw formula inspection across every cell.

#### Step 3: Manage Worksheets, Named Ranges & Conditional Rules

Use the bottom sheet tabs or the `☰ Sheets` inspector to switch between `P&L Summary` and `Assumptions`, inspect Named Ranges (`TaxRate`, `QuarterlyRevenue`), and toggle conditional formatting highlights.

- **What:** Multi-sheet workbook navigation with live conditional formatting (`gt`, `lt`, `gte`, `lte`, `eq`, `contains`).
- **Why:** Separating driver assumptions from financial outputs makes models auditable and reusable.
- **How:** Switch tabs via `[data-xl-tab-idx]` or click `+` to add a new worksheet.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Toggle a conditional formatting rule in `☰ Sheets` to watch highlight cells update live.

#### Step 4: Format Cells, Number Styles & Trace Precedents

Open the `◈ Cell` right inspector tab to adjust number format (`currency`, `percent`, `integer`, `number`, `date`), bold weight, alignment, and inspect live formula precedents & dependents.

- **What:** Non-destructive cell formatting plus exact precedent/dependent cell-reference tracing.
- **Why:** Tracing precedents immediately explains how any KPI cell is derived across sheets.
- **How:** Backed by `evaluateExcelWorkbook` dependency graphs (`deps` and `dependents`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select a formula cell like `F10` (Net Profit) and view its exact precedent cells in `◈ Cell`.

#### Step 5: Open Live Side-by-Side Graph ⇄ Excel Split

Click `◫ Graph ⇄ Excel` to project every worksheet, formula dependency edge, Named Range, chart, and Lean 4 invariant into the Studio Node Graph side-by-side with the live spreadsheet.

- **What:** 100% lossless bidirectional synchronization (`excelWorkbookToSpecGraph` ↔ `specGraphToExcelWorkbook`).
- **Why:** Visualizing spreadsheet formula dependencies as a procedural node graph exposes architecture bottlenecks and lets LeanUI verify workbook invariants natively.
- **How:** Click `#xsToggleSplitBtn` to open `excel_split` mode and drag the center resizer handle.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect the synced workbook DAG nodes on the left alongside the live spreadsheet on the right.

<!-- screen: excel-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ Microsoft Excel Split — Lossless Bidirectional Formula DAG Sync -->

#### Step 6: Export Real Binary .xlsx, CSV & PDF 1.7 Reports

Click `⬇ .xlsx` to download a genuine ECMA-376 PKZIP OpenXML workbook that opens directly in Microsoft Excel, `⬇ .csv` for active-sheet CSV, `⬇ .pdf` for an ISO 32000-1 PDF 1.7 executive report, or `⬆ Import` to load external `.xlsx`/`.csv` files.

- **What:** Zero-dependency pure-TS PKZIP + OpenXML SpreadsheetML binary encoder/decoder and Excel → PDF 1.7 compiler.
- **Why:** Real binary `.xlsx` interoperability ensures zero vendor lock-in while preserving formal verification.
- **How:** Powered by `encodeExcelWorkbookToXlsxBytes`, `decodeXlsxBytesToWorkbook`, and `excelWorkbookToPdfDocument`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Export `.xlsx` or `.pdf` directly from the Excel Studio toolbar.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 📊 Microsoft Excel Studio with the verified Financial P&L Model | `#stageExcelBtn` | 1800ms |
| 2 | Inspect the live fx Formula Bar and 30+ Excel function evaluator | `#xsFormulaInput` | 1800ms |
| 3 | Inspect embedded SVG charts and bottom multi-sheet tabs | `.xs-sheet-tabs` | 1800ms |
| 4 | Switch to ◫ Graph ⇄ Excel Split for live Formula DAG synchronization | `#xsToggleSplitBtn` | 2200ms |
| 5 | Export real binary ECMA-376 .xlsx or ISO 32000-1 PDF 1.7 reports | `#xsExportXlsxBtn` | 1700ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + Z / Y` | Undo / Redo workbook edits (40-step snapshot stack) |
| `Arrow Keys / Enter / Tab` | Navigate spreadsheet grid and commit Formula Bar edits |
| `Ctrl + ~` | Toggle formula display mode (`fx`) across the grid |

- **Pro Tip:** Use Named Ranges (e.g. `TaxRate`, `QuarterlyRevenue`) inside formulas so both Excel and the Lean 4 verifier keep semantic intent explicit.
- **Pro Tip:** Switch between the 4 built-in templates (`Financial P&L Model`, `Inventory & BOM Tracker`, `Project KPI Scorecard`, `Blank Workbook`) from the top-left selector.

---

## 12. Dual-Mode HTML5 & Semantic Web Studio: Sandboxed WYSIWYG / Code & Graph ⇄ HTML Split

> **Author modern WCAG 2.2 AA semantic HTML5 + CSS3 pages visually or in raw code with 14 element tools, Desktop/Tablet/Mobile viewports, PDF 1.7 export & lossless Graph ⇄ HTML sync**
> **Difficulty:** `intermediate` · **Estimated Time:** `8 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Dual-Mode HTML5 & Semantic Web Studio with 14 semantic element tools, sandboxed Desktop/Tablet/Mobile WYSIWYG + Code | Preview split, CSS3 rule inspector, non-destructive CSP/skip-link/lazy-image transforms, binary PDF 1.7 export, and 100% lossless Graph ⇄ HTML sync.

**When to use:** Use whenever designing landing pages, documentation portals, dashboards, or auditing external `.html` files for WCAG 2.2 AA and XSS safety.

### Key Concepts

- **Sandboxed Live WYSIWYG Preview:** Renders inside `iframe[sandbox="allow-same-origin"]` with inline event handlers and scripts stripped while preserving live click-to-select DOM inspection.
- **Lossless Graph ⇄ HTML5 Sync:** `htmlDocumentToSpecGraph` projects landmarks, headings, controls, and Lean 4 invariants into the Studio Graph and round-trips losslessly.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Dual-Mode HTML5 & Semantic Web Studio

Click `🌐 HTML` in the top stage bar to launch LeanUI’s HTML5 Studio loaded with a modern, WCAG 2.2 AA verified SaaS Landing Page inside a live sandboxed browser viewport.

- **What:** Zero-DOM pure-TS HTML5 tokenizer, tree builder, CSS3 cascade serializer, and sandboxed live WYSIWYG preview.
- **Why:** Builds semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`) with mathematical accessibility and security guarantees.
- **How:** Powered by `@leanui/core/html-studio` (`createHtmlDocumentFromTemplate` + `serializeHtmlDocument`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between SaaS Landing, Semantic Docs Portal, Reliability Dashboard, and Blank HTML5 from the top selector.

<!-- screen: html-studio-wysiwyg | Dual-Mode HTML5 & Semantic Web Studio — Sandboxed WYSIWYG Preview, 14 Semantic Element Tools, DOM Tree & 10/10 Lean 4 QED -->

#### Step 2: Insert Semantic Elements from the 14-Tool Left Rail

Click any tool on the left rail (`hdr`, `nav`, `sec`, `h2`, `p`, `btn`, `a`, `img`, `frm`, `dtl`, `tbl`, `art`, `ftr`) to insert accessible HTML5 landmarks, forms with `<label for>`, `<details>` disclosures, or `<table>` blocks with `<caption>` and `<th scope="col">`.

- **What:** 14 semantic HTML5 element presets following Modern Web Guidance best practices.
- **Why:** Native HTML5 elements provide keyboard navigation, ARIA roles, and screen-reader semantics out of the box.
- **How:** Every insertion commits an immutable snapshot onto the 40-step Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click any element directly inside the live preview frame to select it in the DOM inspector.

#### Step 3: Switch Between WYSIWYG, Code | Preview & Responsive Viewports

Use `#hsViewModeSelect` to toggle between `WYSIWYG`, side-by-side `Code | Preview`, and `Raw HTML`, and switch `#hsViewportSelect` across `Desktop`, `Tablet 768px`, and `Mobile 390px`.

- **What:** Live bidirectional HTML5 code and responsive viewport preview over a single canonical DOM AST.
- **Why:** Lets you verify mobile reflow and inspect clean serialized markup side-by-side in real time.
- **How:** Clicking `Apply HTML` re-parses edited markup through `parseHtmlToDocument()`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Try `Code | Preview` with `Mobile 390px` to verify responsive layout and semantic markup together.

#### Step 4: Inspect Attributes, CSS3 Rules & Non-Destructive Publishing FX

Open the `◈ Style` inspector tab to edit element text, `id`, and `class`, inspect parsed CSS3 rules, and toggle non-destructive publishing transforms (`Inject WCAG Skip-to-Main Link`, `Inject Strict CSP Meta Policy`, `Enforce Lazy Image Loading`, `Minify HTML5 & CSS Output`).

- **What:** Non-destructive security, performance, and accessibility publishing filters.
- **Why:** Hardens production HTML5 output with CSP headers and lazy image loading without mutating your authoring DOM.
- **How:** Toggle any transform ON/OFF inside the `◈ Style` tab.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Enable `Inject Strict CSP Meta Policy` and switch to `Code | Preview` to see the generated CSP `<meta>` header.

#### Step 5: Open Live Side-by-Side Graph ⇄ HTML5 Split

Click `◫ Graph ⇄ HTML` to project every semantic landmark, heading, interactive control, CSS rule count, and Lean 4 invariant into the Studio Node Graph alongside the live web page.

- **What:** 100% lossless bidirectional synchronization (`htmlDocumentToSpecGraph` ↔ `specGraphToHtmlDocument`).
- **Why:** Turns web page DOM architecture into a formally verified procedural graph.
- **How:** Click `#hsToggleSplitBtn` to open `html_split` mode and drag the center resizer handle.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect the live DOM landmark DAG on the left while editing the HTML5 page on the right.

<!-- screen: html-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ HTML5 Split — Lossless Bidirectional DOM DAG Sync -->

#### Step 6: Export Standalone `.html`, `.css` & Binary PDF 1.7

Click `⬇ .html` for standards-compliant standalone HTML5, `⬇ .css` for the extracted CSS3 stylesheet, `⬇ .pdf` for an ISO 32000-1 PDF 1.7 print document, or `⬆ Import` to load any external `.html` file for instant auditing.

- **What:** Zero-dependency multi-format export and external HTML5 import.
- **Why:** Delivers clean production HTML5/CSS3 plus archival PDF deliverables from one verified source.
- **How:** Backed by `serializeHtmlDocument`, `serializeCssRules`, and `htmlDocumentToPdfDocument`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import any existing `.html` page via `⬆ Import` to run all 10 WCAG/XSS proofs immediately.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open 🌐 HTML5 Studio with the verified SaaS Landing Page | `#stageHtmlBtn` | 1800ms |
| 2 | Inspect the 14-tool semantic HTML5 element rail | `.hs-tool-rail` | 1800ms |
| 3 | Open ◈ Style to inspect attributes, CSS3 rules & Publishing FX | `[data-hs-tab="style"]` | 1900ms |
| 4 | Switch to ◫ Graph ⇄ HTML Split for live DOM DAG synchronization | `#hsToggleSplitBtn` | 2200ms |
| 5 | Export standalone .html, .css, or Binary PDF 1.7 directly from the toolbar | `#hsExportHtmlBtn` | 1700ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + Z / Y` | 40-Step HTML5 DOM Undo / Redo |
| `Delete / Backspace` | Delete selected DOM element |

- **Pro Tip:** Use `Code | Preview` mode with `Mobile 390px` to verify responsive CSS rules and markup simultaneously.
- **Pro Tip:** Enable `Inject Strict CSP Meta Policy` before exporting standalone `.html` for hardened deployments.

---

## 13. Dual-Mode Microsoft Visio (.vsdx) Studio: 14 Stencils, Swimlanes & Graph ⇄ Visio Split

> **Author multi-page OPC .vsdx BPMN swimlane flowcharts, cloud architectures & org charts with orthogonal routing, drag-and-drop shapes, PDF 1.7 export & lossless Graph ⇄ Visio sync**
> **Difficulty:** `intermediate` · **Estimated Time:** `8 min` · **Guided Steps:** `6` · **Automated Showcase:** `5 beats`

**Summary:** Dual-Mode Microsoft Visio (`.vsdx`) Studio featuring 14 master stencils, cross-functional swimlanes, orthogonal/curved/straight routing, multi-page tabs, layer visibility, real binary OPC `.vsdx` & PDF 1.7 export, and 100% lossless Graph ⇄ Visio sync.

**When to use:** Use whenever designing BPMN workflows, cloud/network topologies, org charts, or auditing external `.vsdx` diagrams for flow connectivity and exhaustive decision branching.

### Key Concepts

- **Pure-TS OPC `.vsdx` Binary Codec:** Encodes and decodes genuine PKZIP Visio archives (`[Content_Types].xml`, `visio/document.xml`, `visio/pages/pages.xml`, `visio/pages/page*.xml`) with zero external dependencies.
- **Lossless Graph ⇄ Visio Sync:** `visioDocumentToSpecGraph` projects pages, shapes, connectors, and invariants into the Studio Graph and round-trips losslessly.

### Step-by-Step Visual Walkthrough (6 Steps)

#### Step 1: Open Dual-Mode Microsoft Visio (.vsdx) Studio

Click `❖ Visio` in the top stage bar to open LeanUI’s Microsoft Visio Studio loaded with the verified 2-page Cross-Functional BPMN Order Fulfillment diagram (`Order Fulfillment` and `Refund Escalation`).

- **What:** Zero-DOM OPC OpenXML `.vsdx` diagramming engine with 14 Visio master stencils, cross-functional swimlanes, orthogonal connector routing, and multi-page tabs.
- **Why:** Traditional diagram tools lose semantic consistency when flows evolve; LeanUI proves connectivity, decision branching, and OPC `.vsdx` soundness continuously.
- **How:** Powered by `@leanui/core/visio-studio` (`createVisioDocumentFromTemplate` + `renderVisioPageToSvg`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch between Order BPMN Swimlanes, Cloud Microservices, Engineering Org Chart, and Blank Diagram from the top selector.

<!-- screen: visio-studio-wysiwyg | Dual-Mode Microsoft Visio (.vsdx) Studio — Multi-Page BPMN Swimlanes, 14 Stencils, Orthogonal Routing & 10/10 Lean 4 QED -->

#### Step 2: Insert & Drag 14 Master Visio Stencils on the Live Canvas

Click any stencil in the left rail (`End`, `Prc`, `◇`, `Sub`, `I/O`, `DB`, `Doc`, `Cld`, `Srv`, `Svc`, `Usr`, `Lan`, `Not`) to insert shapes automatically wired from your active selection, and drag any shape directly on the SVG canvas.

- **What:** 14 authentic Visio master shapes with automatic connector wiring and pointer-drag geometry editing.
- **Why:** Lets architects draft complex BPMN workflows and cloud topologies rapidly while preserving clean orthogonal elbows.
- **How:** Every edit records an immutable snapshot on the 40-step Undo/Redo stack (`Ctrl+Z` / `Ctrl+Y`).

> **⚡ In Live Workspace Assist Mode (Your Open App):** Switch connector routing between `Orthogonal`, `Curved`, and `Straight` in the topbar.

#### Step 3: Navigate Multi-Page Tabs & Toggle Diagram Layers

Use the bottom Visio page tabs (`Order Fulfillment`, `Refund Escalation`, `+`) or the `☰ Pages` inspector to switch drawing pages and toggle named Visio layers (`Swimlanes`, `Process Flow`, `Data & Docs`).

- **What:** True multi-page `.vsdx` drawing workbook with per-layer visibility controls.
- **Why:** Separates cross-functional swimlane bands, process steps, and ERP data stores for clean executive reviews.
- **How:** Click `[data-vs-tab-idx]` or toggle any layer button inside `☰ Pages`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Click `Refund Escalation` at the bottom to inspect Page 2 of the `.vsdx` workbook.

#### Step 4: Edit Shape Geometry, Wire Labeled Connectors & Inspect Shape Data

Open the `◈ Shape` right inspector tab to update labels, sublabels, exact X/Y/Width/Height coordinates, wire labeled connectors (`Yes` / `No` / `gRPC`), and inspect custom Visio Shape Data properties.

- **What:** Full shape geometry & metadata inspector backed by Visio `<Section N="Property">` XML rows.
- **Why:** Captures operational metadata (SLA, owner, replicas, carrier) directly inside the `.vsdx` file.
- **How:** Click any shape on the canvas and switch to `[data-vs-tab="shape"]`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Select the `In Stock?` diamond to inspect its outgoing `Yes` and `No` branches.

#### Step 5: Open Live Side-by-Side Graph ⇄ Visio Split

Click `◫ Graph ⇄ Visio` to project every Visio page, process shape, decision gateway, connector count, and Lean 4 invariant into the Studio Node Graph side-by-side with the interactive Visio canvas.

- **What:** 100% lossless bidirectional synchronization (`visioDocumentToSpecGraph` ↔ `specGraphToVisioDocument`).
- **Why:** Connects enterprise Visio process diagrams directly into LeanUI’s formally verified node graph architecture.
- **How:** Click `#vsToggleSplitBtn` to open `visio_split` mode and drag the center resizer handle.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Inspect the synced Visio flow DAG on the left alongside the live swimlane diagram on the right.

<!-- screen: visio-studio-graph-split | Side-by-Side Procedural Node Graph ⇄ Microsoft Visio Split — Lossless Bidirectional Process DAG Sync -->

#### Step 6: Export Real Binary `.vsdx`, Vector `.svg` & Binary PDF 1.7

Click `⬇ .vsdx` to download a genuine Microsoft Visio OpenXML PKZIP archive, `⬇ .svg` for crisp vector graphics, `⬇ .pdf` for a multi-page ISO 32000-1 PDF 1.7 print deck, or `⬆ Import` to load external `.vsdx` files.

- **What:** Zero-dependency pure-TS OPC `.vsdx` binary codec, SVG renderer, and Visio → PDF 1.7 compiler.
- **Why:** Guarantees seamless interoperability with Microsoft Visio desktop & web while preserving formal verification.
- **How:** Powered by `encodeVisioDocumentToVsdxBytes`, `decodeVsdxBytesToDocument`, and `visioDocumentToPdfDocument`.

> **⚡ In Live Workspace Assist Mode (Your Open App):** Import any external `.vsdx` diagram via `⬆ Import` to run all 10 formal proofs immediately.

### Automated Interactive Showcase (5 Beats)

| Beat | Animated Action & Caption | Target UI | Duration |
| --- | --- | --- | --- |
| 1 | Open ❖ Microsoft Visio Studio with the 2-page BPMN Swimlane diagram | `#stageVisioBtn` | 1800ms |
| 2 | Inspect the 14-stencil Visio Master Shapes rail on the left | `.vs-stencil-rail` | 1800ms |
| 3 | Open ◈ Shape to inspect geometry, connector wiring & Shape Data | `[data-vs-tab="shape"]` | 1900ms |
| 4 | Switch to ◫ Graph ⇄ Visio Split for live Process DAG synchronization | `#vsToggleSplitBtn` | 2200ms |
| 5 | Export real binary OPC .vsdx, SVG, or PDF 1.7 directly from the toolbar | `#vsExportVsdxBtn` | 1700ms |

### Shortcuts & Pro Tips

| Trigger / Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + Z / Y` | 40-Step Visio Diagram Undo / Redo |
| `Delete / Backspace` | Delete selected Visio shape & attached connectors |

- **Pro Tip:** Click `⊞ Layout` after inserting multiple stencils to neatly align all foreground flow shapes.
- **Pro Tip:** Switch templates to `Cloud Microservices.vsdx` to explore a multi-layer cloud architecture with WAF, API Gateway, microservices, and PostgreSQL HA.

