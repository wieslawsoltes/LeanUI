# Tutorial 9 · Vector Design Canvas, Auto-Layout, Heuristic AI & Real Figma Export

Design complete multi-artboard products, responsive Auto-Layout frames, reusable Component Variants, and Light/Dark Design Variable systems visually in LeanUI Studio's **🎨 Design Mode** — where **every single layer, fill, shadow, vector path, layout rule, and token is a real LeanUI node bidirectionally synced 1:1 with the Node Graph AND ControlTemplate Editor**, audited by a **10-rule Heuristic Design Engine**, and exported directly to **real Figma** (`manifest.json` + runnable `code.js` Figma Plugin ZIP, Figma REST JSON, W3C DTCG `.tokens.json`, and production `.svg`).

---

## Step 1 · Bidirectional WYSIWYG Vector Design (`vector_design_saas_studio`)

Open **`📚 Samples (48) ▾` → `Design & Templates` → `🎨 Vector Design Studio · SaaS Product, Auto-Layout & Figma Export`**, then click **`🎨 Design`** in the top stage bar right next to **`◈ Graph`**.

<!-- diagram: tut9-step1-vector-design-artboard | Step 1 · Vector Design SaaS Studio — Auto-Layout Artboards, Multi-Mode Variables, Component Instances & Bidirectional SpecGraph Sync -->

### What You Can Do Live in `🎨 Design` Mode
- **Direct Visual Manipulation**: Click any artboard, frame, card, text, vector shape, or component instance to select it; **drag** to move with 8pt spatial grid snapping; drag any of the **8 corner/edge handles** to resize; **double-click** text layers to edit copy inline.
- **1:1 Bidirectional Graph Sync**: Every insert (`+ Frame`, `+ Rect`, `+ Ellipse`, `+ Vector`, `+ Text`, `+ Comp`, `+ Inst`, `+ Var`), drag, resize, fill, radius, shadow, or Auto-Layout edit immediately mutates the real LeanUI `SpecGraph`. Switch back to **`◈ Graph`** at any instant to inspect or wire logic/state/proofs directly into the exact same nodes!
- **ControlTemplate Visual Editing**: Double-click any `control_template` node to enter the ControlTemplate Editor, then click **`🎨 Design`** right inside the ControlTemplate Banner to edit `tpl_root` / `tpl_part` / `design_*` layers visually with live bidirectional sync.

---

## Step 2 · Heuristic & Agent-Powered Design Generation + 10-Rule Auto-Polish (`design_component_kit_studio`)

Open **`📚 Samples (48) ▾` → `Design & Templates` → `🧩 Atomic Design System Kit · Variables, Variants & Figma Plugin`**, or type any prompt directly into the **`🤖 Heuristic Design Architect`** bar at the top of **`🎨 Design`** mode:

```text
Dark Mobile Fintech Wallet with emerald accent and glassmorphism cards
```

<!-- diagram: tut9-step2-design-component-kit | Step 2 · Atomic Design System Kit — Multi-Mode Variables, Button/Input Masters, O(1) CoW Instances & Live Heuristic Audit -->

### 10-Rule Visual Design Heuristic Engine & 1-Click Auto-Fix
Click the **`✨ Score / 100`** badge in the toolbar to inspect all 10 automated product-design checks:
1. **8pt / 4pt Spatial Grid Rhythm** — flags off-grid positions, widths, heights, and gaps.
2. **Typography Scale & Minimum Readability** — enforces ≥ 12px minimum readable body size and ≥ 1.25× heading hierarchy.
3. **WCAG AA / AAA Contrast** — computes exact relative luminance contrast on every text/surface pair.
4. **Touch / Hit-Target Ergonomics** — ensures interactive buttons and inputs are ≥ 40px tall.
5. **Auto-Layout Consistency** — identifies static containers that should use `HORIZONTAL` or `VERTICAL` Auto-Layout.
6. **Whitespace & Internal Padding** — checks breathing room inside frames.
7. **Sibling Overlap Detection** — flags overlapping static siblings.
8. **Nested Corner Radius Harmony** — validates inner radii against outer container radii.
9. **Design Variable / Token Adoption** — tracks semantic token coverage across Light, Dark, and Compact modes.
10. **Figma Export Readiness** — guarantees clean unique sibling layer names and positive bounds.

Click **`✨ Auto-Fix`** to apply deterministic improvements straight onto the `SpecGraph` — or run **`/design <prompt>`** in the **AI Agent Panel** (or call MCP tools `generate_vector_design`, `audit_design_heuristics`, `export_figma_design`).

---

## Step 3 · Real Figma Export & 5-Target Verified CodeGen

<!-- diagram: tut9-step3-figma-export-lean4-codegen | Step 3 · One-Click Real Figma Plugin ZIP + REST JSON + W3C DTCG Tokens + Lean 4 Bounds Proofs & 5-Target CodeGen -->

Click **`⬇ Figma Plugin`** in `🎨 Design` Mode (or inside any live `design_artboard_view` / `design_system_board`) to download a ready-to-run ZIP containing:
1. **`manifest.json` + `code.js`** — An official **Figma Plugin** using `figma.variables.createVariableCollection()`, `figma.createComponent()`, `figma.createFrame()`, `figma.createText()`, `figma.createRectangle()`, `figma.createEllipse()`, `figma.createVector()`, Auto Layout (`layoutMode`, `itemSpacing`, `padding*`), fills, strokes, and drop shadows. Load it in **Figma → Plugins → Development → Import plugin from manifest… → Run** to materialize your entire LeanUI design natively inside Figma!
2. **`*.figma.json`** — Complete Figma REST API node document (`DOCUMENT` → `CANVAS` → `FRAME`/`COMPONENT`/`INSTANCE`/`TEXT`/`RECTANGLE`/`ELLIPSE`/`VECTOR` + `variableCollections`).
3. **`*.tokens.json`** — W3C Design Tokens Community Group (DTCG) multi-mode tokens.
4. **`*.svg`** — Production crisp vector SVG artboard export.

Every Vector Design graph also verifies cleanly (`DES001`–`DES004`) and compiles across **all 5 maintained LeanUI CodeGen targets**: **Lean 4** (decidable bounds proofs `by decide`), **React TSX**, **Standalone HTML**, **Uno Platform 7 (C#)**, and **FerroUI (Rust)**.

## 6. Designer Deletion, Keyboard Shortcuts & Context Menus

Every layer on the Artboard, row in the Layer Tree, Variable token, and empty canvas region supports full keyboard editing and right-click context menus:

- **Delete Layers Safely**: Press **`Delete`** / **`Backspace`** (or right-click → **Delete Layer**) to remove selected layers while promoting any surviving children safely; press **`Shift+Delete`** to cascade-delete a container and all nested children.
- **Layout & Hierarchy**: **`⌘G`** wraps selected layers in an Auto-Layout Frame; **`⌘⇧G`** unwraps a container; **`Shift+A`** cycles `NONE → VERTICAL → HORIZONTAL`; **`[` / `]`** (or **`Alt+Arrow`**) reorders children in flow; **`F2`** renames; **`Enter` / `Shift+Enter`** navigates child/parent.
- **Camera, Guides & Quick Insert**: **`Space+Drag`** / **`H`** pans freely, **`V`** selects, **`0`** fits, **`1`** resets to 100%, **`G`** toggles 8pt grid, **`Shift+G`** toggles per-panel helper guides, **`F`/`R`/`O`/`T`** quick-inserts primitives, and **`?` / `F1`** opens the searchable Shortcuts Help overlay.

See the complete **[Keyboard Shortcuts & Context Menus Reference →](./guide-keyboard-shortcuts-and-context-menus.md)**, **[Chapter 15 · Vector Design & Auto-Layout Nodes →](./nodes/15-vector-design-autolayout-tokens.md)**, and **[Reference 24 · Heuristics & Figma Export →](./24-vector-design-heuristics-and-figma-export-reference.md)**.
