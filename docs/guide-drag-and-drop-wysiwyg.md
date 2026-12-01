# Universal WYSIWYG Drag & Drop — Step-by-Step Guide

Every major item in LeanUI Studio — **Solution Explorer projects, folders & modules**, **all 144 Node Palette items & Contextual Sub-Palettes**, **Runtime State/Computed/Collection/Action/Invariant chips**, **Inspector properties, Style nodes, Resource tokens & Schema fields**, **Live Preview UI widgets**, **Multi-View tiles**, **Workflow Stage cards**, and **Scratchpad state pills** — participates in one unified, pointer-driven **Universal WYSIWYG Drag & Drop System**.

<!-- diagram: studio-wysiwyg-dnd | Live Annotated Studio Snapshot: Drag Palette Nodes onto Wires to Split/Auto-Connect & Drag State onto Live Preview Controls -->

Every drop updates the single source of truth (`SpecGraph` & `LeanUISolution`), records Undo/Redo history (`Cmd/Ctrl+Z`), re-verifies Lean 4 invariants, and updates Live Preview and generated code immediately.

---

## 1. Visual Feedback Grammar

Whenever you drag an item more than `6px` with the primary mouse/pointer button, LeanUI Studio displays a floating **WYSIWYG Ghost Badge** and context-aware target highlights:

| Visual Cue | Color | Meaning |
| :--- | :--- | :--- |
| **Dashed surface frame / Insertion bar** | **Blue (`#3b82f6`)** | Place new item, insert view, or reorder before/after sibling (horizontal bar in Live Preview, vertical bar in Multi-View Grid). |
| **Container interior halo** | **Emerald (`#10b981`)** | Drop **inside** a container (`container`, `card`, `grid`, `split_view`, `scroll`, `tab_page`, `modal`, `drawer`). |
| **Data-binding ring** | **Sky Blue (`#0ea5e9`)** | Bind a State, Computed, Collection, Predicate, Action, or Schema Field directly to a UI widget, Graph node, Inspector input, or Scratchpad Data Node. |
| **Cross-view wire ring** | **Purple (`#a855f7`)** | Create a live `WorkflowLink` (`navigate`, `state_sync`, `dependency`) or Scratchpad card-to-card sync wire. |
| **Format-painter ring** | **Pink (`#ec4899`)** | Paint an Inspector property (`bg`, `fg`, `padding`, `radius`, `text`, etc.), `{res:token}`, or `Style` node directly onto a Live Preview widget or Graph node. |

> **Tip — Instant Cancel:** Press **`Escape`** at any time mid-drag to cancel cleanly with zero side effects. Screen readers receive polite live status updates for every drop, reorder, and cancellation.

---

## 2. Complete Source × Target Matrix

| Drag Source | Drop Target | WYSIWYG Result |
| :--- | :--- | :--- |
| **Solution Explorer · Module** | **Scratchpad Canvas** | Drops a live interactive Preview Card at exact cursor `(x, y)` and auto-wires any matching Data Node! |
| **Solution Explorer · Module** | **Scratchpad Card / Data Node** | Drops beside card & wires card-to-card sync (`* → *`), or wires Test Data directly into the new card. |
| **Solution Explorer · Module** | **Multi-View Grid** | Pins the module at the exact visual grid slot shown by the vertical insertion bar. |
| **Solution Explorer · Module** | **App Flow Canvas / Flow Node** | Positions module at `(x, y)` on Flow, or drops directly onto a Flow Node to wire a typed `WorkflowLink`. |
| **Solution Explorer · Module** | **Prototype Device Frame / Transitions Card** | Navigates Prototype straight to that view, or drops onto **Connected View Transitions** to wire a clickable route. |
| **Solution Explorer · Module** | **Workflow Stages Lane / Card** | Moves module to Stage 1 (`viewmodel`), Stage 2 (`component`), or Stage 3 (`screen`), or wires two cards. |
| **Solution Explorer · Module** | **CAD Explode / 3D Orbit** | Switches immediately to inspect that module in 3D exploded layers or 3D timeline slabs. |
| **Solution Explorer · Module** | **Graph Canvas / Editor Tab Bar** | Drops a pre-linked `module_ref` node with magnetic auto-connect, or opens the module as an editor tab. |
| **Solution Explorer · Module** | **Solution Explorer Folder / Project** | Moves the module cleanly into the target folder/project and re-verifies the solution. |
| **Solution Explorer · Folder / Project** | **Scratchpad / Multi-View / Flow** | Bulk-inserts up to 6 views + auto-wired shared Fixture in Scratchpad, pins up to 6 views in Multi-View, or focuses Flow on that project/folder cluster. |
| **Node Palette · Any Control or Logic** | **Live Preview (`#previewMount`)** | Drops View controls directly before/after/inside any UI widget; drops State/Computed/Action/Style/Resource nodes & auto-wires to the hovered widget! |
| **Node Palette · Any Item** | **Graph / Scratchpad / Flow / Explode** | Magnetic auto-connect & wire-splitting on Graph; Fixture/Scenario/Generator on Scratchpad; new typed module on Flow; adds node to 3D Exploded assembly. |
| **State / Computed / Collection / Predicate Chip** | **Live Preview / Graph / Inspector / Scratchpad / Multi-View** | Wires data port onto widget/node, injects `{field}` or `field` into Inspector input, creates/appends Scratchpad Fixture/Generator, or wires `state_sync` between Multi-View tiles. |
| **Action Chip** | **Live Preview / Graph / 3D Orbit** | Wires `Button.onClick → Action.trigger`, or dispatches the action live to record a new 3D Orbit slab. |
| **Invariant Chip** | **Scratchpad Canvas** | Attaches a live `ScratchpadAssertion` (`invariant_holds`) evaluated across all test sweeps. |
| **Inspector Property (`⠿`) / Resource Token (`⠿`) / Style Banner** | **Live Preview / Graph Node / Inspector Input / Scratchpad** | Format-paints the property value, applies `{res:token}`, links a `Style` node, or seeds a Scratchpad test field. |
| **Inspector Schema Field / Table Column** | **Same List (`⠿`) / Live Preview / Inspector Input** | Reorders fields/columns smoothly (pointer or `Alt+ArrowUp`/`Alt+ArrowDown`), or binds `{field}` onto a widget/column/input. |
| **Live Preview Widget (`✎ Design` or `Shift+Drag`)** | **Live Preview Widget / Container** | Direct WYSIWYG sibling reordering and container reparenting (with cycle guard) synced to Graph & Codegen. |
| **Multi-View Tile Header (`⠿`)** | **Multi-View Grid / Tile Footer / Scratchpad / Flow** | Reorders grid tiles (or `Alt+ArrowLeft`/`Alt+ArrowRight`), drops onto another tile's `Links:` footer to wire views, or drops into Scratchpad/Flow. |
| **Workflow Stage Card** | **Workflow Lane / Card / Scratchpad / Multi-View** | Reclassifies module across Stage 1/2/3 lanes, wires two cards together, or drops into Scratchpad/Multi-View. |
| **Scratchpad Card State Pill** | **Another Preview Card / Data Node / Inspector Input** | Wires live card-to-card state sync, copies value into a Data Node, or inserts `{field}` into an Inspector property. |

---

## 3. Step-by-Step Playbooks

### Playbook A · Build a Multi-View Scratchpad Test Harness via Drag & Drop

1. Switch the center stage to **`✎ Scratchpad`**.
2. Open the **Solution Explorer** panel on the left.
3. **Drag a single View** (for example `CheckoutView` or `CounterView`) directly onto the Scratchpad canvas:
   - Watch the ghost badge switch to green **`+ Insert 'CheckoutView' Preview Card`**.
   - Release anywhere on the canvas — a live interactive preview card lands at the exact drop position (snapped to the 20px grid) and automatically wires to any existing Data Node with matching field names.
4. **Drag a second View directly onto the first Preview Card**:
   - The card glows **purple** with **`+ Insert '...' & sync with ...`**.
   - Releasing places the second preview neatly alongside and creates a live card-to-card state sync wire (`* → *`).
5. **Drag an entire Folder or Project** from Solution Explorer onto open Scratchpad canvas:
   - Up to 6 views from that folder/project are inserted in a tidy grid together with an auto-generated shared **Fixture** wired to every card.
6. **Drag a State chip** from the **State & Invariant Timeline** panel (e.g., `count := 5`) onto the Scratchpad:
   - Drop onto **open canvas** or a **Preview Card** to create a pre-wired **Boundary Generator** (for numeric fields) or **Fixture** (for string/boolean fields).
   - Drop onto an **existing Data Node** to append that field directly into the fixture's key-value table.
7. **Drag an Invariant chip** (e.g., `✓ nonNegative`) from the Timeline panel onto the Scratchpad:
   - A live **`ScratchpadAssertion`** is attached immediately; click **`▶ Run Tests`** to sweep every Scenario & Generator stop against it.
8. **Drag a Card's output state pill** (e.g., `count=5` in the card's port strip) onto another Preview Card to create a card-to-card sync wire without touching the Inspector.

---

### Playbook B · Direct WYSIWYG Editing Inside Live Preview

1. Ensure the **Live Preview** panel (`#panel-preview`) is visible alongside your **Node Palette** and **Inspector**.
2. **Drop controls straight into the live UI**:
   - Drag any View control from **Node Palette** (such as `Button`, `Text`, `Stat`, `Badge`, `Card`, `Input`, `Slider`, or `Progress`) directly over **Live Preview**.
   - Hover near the top or bottom edge of an existing element to see the **blue horizontal insertion bar** (`↕ Place before/after ...`).
   - Hover over the center of a container (`Card`, `Container`, `Grid`, `Modal`, `TabPage`) to see the **emerald container halo** (`⊞ Drop inside ...`).
   - Release to create the node, wire its `children → parent` edge, order its coordinates, and re-render Live Preview + Graph + Code instantaneously.
3. **Drop logic/design items directly onto a UI control**:
   - Drag `State`, `Computed`, `Action`, `Style`, or `Resource` from **Node Palette** onto an existing widget in Live Preview — Studio creates the node on the Graph and auto-wires the compatible port (`value`, `onClick`, `style`, or `res`).
4. **Reorder & reparent existing widgets directly inside Live Preview**:
   - Click **`✎ Design`** in the Live Preview toolbar (or hold **`Shift`** while dragging any widget).
   - Hovering over any widget reveals its blue outline and `⠿ NodeName (kind)` tag.
   - Drag any widget above/below a sibling to reorder, or into another container's center to reparent it.
   - Press **`Cmd/Ctrl+Z`** anytime to undo — the Graph, Live Preview, Lean 4 proof, and generated code stay 100% synchronized.

---

### Playbook C · Drag-to-Bind States, Actions & Properties (Format Painter)

1. **Bind live State or Computed values to any UI widget**:
   - Open the **State & Invariant Timeline** panel (bottom dock) or inspect a ViewModel in **Multi-View**.
   - Drag any State (`count := 0`), Computed (`doubled ⇒ 0`), Collection (`tasks := [3 rows]`), or Predicate (`canSubmit ? true`) chip onto a widget in **Live Preview** or a node on **Graph Canvas**.
   - When the target glows **sky blue (`⌖ Bind count → ...`)**, release to wire the exact typed edge (or interpolate `{count}` into text/label templates).
2. **Bind live State or Schema fields directly into Inspector properties**:
   - Select any View, Action, Computed, or Invariant node so its fields appear in **Inspector**.
   - Drag a State chip, Computed chip, or Collection Schema row onto any text/expression `<input>` or `<textarea>` in **Inspector**.
   - The field highlights **sky blue** and inserts `fieldName` (for expression inputs like `expr` / `valueExpr`) or `{fieldName}` (for template strings like `text` / `label`).
3. **Paint styles, colors, and `{res:token}` bindings across widgets**:
   - Select a styled node, `Style` node, or `Resource` bundle in **Inspector**.
   - Drag the **`⠿`** handle next to any property (`bg`, `fg`, `padding`, `radius`, `text`, etc.), any **Resource Token row**, or the **Inspector Node Banner** (for a `Style` node) directly onto a target widget in **Live Preview** or **Graph Canvas**.
   - When the target glows **pink (`🎨 Paint ... → ...`)**, release to apply the style, `{res:token}`, or property value immediately.
4. **Reorder Collection Schema fields & Table Columns**:
   - Select a `Collection`, `DataSource`, or `Table` node in **Inspector**.
   - Drag any row's **`⠿`** handle vertically — a crisp fixed drop line marks the target slot without jittery layout shifting, and commits on release.
   - **Keyboard alternative**: Focus any **`⠿`** handle and press **`Alt+ArrowUp`** / **`Alt+ArrowDown`** (or press **`Space`** to grab, **`ArrowUp`/`ArrowDown`** to move, **`Space`** to drop, **`Escape`** to cancel).

---

### Playbook D · Drag & Drop Across Flow, Multi-View, Prototype, Stages & 3D

1. **App Flow (`⬡ Flow`)**:
   - Drag any module from **Solution Explorer** onto open Flow canvas to position and select it at `(x, y)`.
   - Drag any module **directly onto another Flow Node** (purple halo `⇄ Wire A → B`) to create a typed `WorkflowLink` (`navigate`, `state_sync`, or `dependency`) immediately.
   - Drag a **Folder** or **Project** from Solution Explorer onto Flow to filter and zoom directly into that cluster.
   - Drag any **Palette item** onto Flow to scaffold a brand-new module of the matching kind right at `(x, y)`.
2. **Multi-View Grid (`⊞ Multi`)**:
   - Drag modules, folders, or projects from **Solution Explorer** directly into `#mvGrid` to pin them at the exact drop slot.
   - Drag any tile header (**`⠿`**) across the grid to reorder tiles — or focus the **`⠿`** handle and press **`Alt+ArrowLeft`** / **`Alt+ArrowRight`**.
   - Drag a tile header (or a tile's **State chip**) onto another tile's **`Links:`** footer to wire a live `navigate` or `state_sync` connection between them.
3. **Interactive Prototype (`▶ Proto`)**:
   - Drag any module from **Solution Explorer** or the **Left Flow Rail** onto the **Device Frame** to navigate immediately.
   - Drag any module onto the **Connected View Transitions** card below the device frame (purple halo) to wire a brand-new clickable route from the current screen.
4. **Workflow Stages (`⇄ Stages`)**:
   - Drag any stage card between **Stage 1 (ViewModels & Data)**, **Stage 2 (Components & Design)**, and **Stage 3 (Screens & Workflows)** lanes to reclassify its module kind visually.
   - Drag one stage card onto another card to wire a `WorkflowLink` between them.
5. **CAD Explode (`❖ Explode`) & 3D Orbit (`🧊 3D Orbit`)**:
   - Drag any module from **Solution Explorer** onto either 3D stage to switch immediately and inspect its 3D layers or historical state slabs.
   - Drag any **Palette item** onto **CAD Explode** to add a node directly into the active module's 3D assembly.
   - Drag any **Action chip** onto **3D Orbit** to dispatch that action live and append a brand-new 3D timeline slab.

---

## 4. Accessibility & Keyboard Reference

| Shortcut / Control | Where | Action |
| :--- | :--- | :--- |
| **`Escape`** | Any active drag | Cancel drag cleanly and restore state |
| **`Shift + Drag`** | Live Preview (`#previewMount`) | Direct WYSIWYG widget drag even when `✎ Design` is toggled off |
| **`Alt + Drag`** | Graph Canvas | Temporarily suppress magnetic auto-connect / wire-splitting |
| **`Alt + ArrowUp / ArrowDown`** | Inspector Schema & Table Column `⠿` handles | Move field/column up or down with ARIA announcement |
| **`Space` → `Arrows` → `Space`** | Inspector reorderable `⠿` handles | Grab–Move–Drop keyboard reordering mode (`Escape` cancels) |
| **`Alt + ArrowLeft / ArrowRight`** | Multi-View Tile `⠿` handles | Reorder pinned View/VM tiles in the grid |
| **`Cmd/Ctrl + Z` / `Shift+Z`** | Studio-wide | Undo / Redo any WYSIWYG drop, reorder, reparent, bind, or paint |

---

## 5. Related Tutorials

- **[Tutorial · `✎ Scratchpad` Testing Mode](./guide-scratchpad-testing.md)** — Automated test matrix, 6 templates, live assertions & regression test export.
- **[Tutorial · `⬡ Flow` Mode Step-by-Step](./guide-flow-mode.md)** — Connecting 18-View SaaS & 10,000-module Cloud apps.
- **[Tutorial · `⊞ Multi` Mode Step-by-Step](./guide-multi-view-mode.md)** — Running Views & ViewModels side-by-side.
- **[Tutorial · `▶ Proto` & `⇄ Stages` Modes](./guide-prototype-and-stages.md)** — Interactive clickable prototypes & 3-stage auditing.
- **[Tutorial · `❖ Explode` & `🧊 3D Orbit`](./guide-explode-and-3d-orbit.md)** — 3D CAD assembly inspection & time-travel slabs.
