# Tutorial · `⊞ Multi` Mode Step-by-Step (Simultaneous Multi-View & ViewModel Board)

**`⊞ Multi`** lets you run, inspect, and interact with **multiple Views and ViewModels simultaneously side-by-side** in a responsive grid (`2-Up`, `3-Up`, `4-Up`), with live ViewModel state chips, clickable Action buttons, cross-tile workflow sync, CSS layout containment (`content-visibility: auto`), and `<2ms` 10,000-module quick pinning.

<!-- diagram: mode-multi-interactions | Stage Mode 5 · Multi-View Board — Synchronized Side-by-Side Live Screens & ViewModels -->

---

## Step 1: Open the Multi-View Board & Choose Grid Density
1. Open any multi-view Solution (for example **LeanUI Enterprise Suite** or **Connected Multi-View SaaS Showcase**).
2. Click **`⊞ Multi`** in the Center Stage header bar.
3. Choose your column layout using **`2-Up`**, **`3-Up`**, or **`4-Up`**.
4. Switch tile content density:
   - **`UI + VM`**: Shows both the live interactive View UI and the live ViewModel state/computed chips, invariant badges, and `⚡ Action` buttons.
   - **`Live UI`**: Focuses purely on rendered UI surfaces for visual side-by-side review.
   - **`VM & Nodes`**: Focuses purely on ViewModel state, computed properties, invariants, and action triggers — ideal for auditing 4–6 ViewModels at once.

---

## Step 2: Pin Views & ViewModels at Any Scale (5 to 10,000+ Modules)
Use the right-side toolbar to compose your exact comparison set:
1. **Instant 10k Quick-Pin Search (`+ Pin from … views…`)**:
   - Type any module, project, or folder name (e.g. `AuthLogin` or `BillingInvoices` on a 10,000-module app).
   - Ranked matches appear in `<2ms`; click any result (or press `Enter`) to pin it straight onto the board!
2. **`⇄ Connected`**: Automatically pins the active module together with all Views & ViewModels wired to it via `⬡ Flow` (`navigate`, `event`, `state_sync`, `dependency`).
3. **`📁 Folder`**: Pins up to 6 views from the active module's folder (e.g. compare all screens inside `Commerce/` or `Dashboards/` together).
4. **Connected Route Pills in Each Tile Footer**: Click any `→ NextView` or `← PrevView` pill in a tile's footer to pin that neighbor side-by-side (or scroll/flash it if already pinned).

---

## Step 3: Test Live Cross-View & ViewModel Synchronization
1. Click interactive buttons directly inside Tile 1 (e.g. `+ Increment` in `BoundedCounter` or `RestockSample` in `InventoryDashboard`), **or** click any **`⚡ Action`** trigger chip in a ViewModel tile.
2. Watch:
   - The tile's live **State (`:=`)** and **Computed (`⇒`)** chips update instantaneously.
   - Every wired **`state_sync`** and **`event`** workflow link propagates automatically to sibling pinned tiles (with a toast summarizing synced targets).
   - Every **Lean 4 invariant pill** stays green (`✓`) on every tile.
3. Click **`↺`** on a single tile to reset only that module's state, or **`↺ Reset`** in the toolbar to reset all tiles at once.

---

## Step 4: Jump Seamlessly Between Multi-View, Graph, Prototype & Split View
- **Click any State or Computed chip** inside a tile → jumps straight to **`◈ Graph`**, pans to that exact node, and opens its **Inspector**!
- Click **`◈`** in a tile header to edit its full node graph, **`▶`** to launch it in **`▶ Proto`**, or **`×`** to unpin it.
- Click **`◫ Split`** in the top tab bar to pair **`⊞ Multi`** alongside **Lean 4 Code**, **Proofs**, or **Timeline**!

---

## When to Use `⊞ Multi` vs `✎ Scratchpad`
- Use **`⊞ Multi`** for fast structured grid inspection of **real Solution modules with live `⬡ Flow` workflow propagation** (`state_sync`, `event`, `navigate`).
- Use **`✎ Scratchpad`** when you want **multiple copies of the same View**, custom **Test Fixtures / Scenario Matrices / Generators**, pure **`ƒ(x)` transform wires**, **Declarative Assertions**, and **`▶ Run Tests`** automated sweeps!


---

## WYSIWYG Drag & Drop in Multi-View Mode

- **Pin by Dragging**: Drag any Module, Folder, or Project from **Solution Explorer** onto the Multi-View Grid to pin views at the exact visual slot shown by the vertical insertion bar.
- **Reorder Tiles**: Drag any tile header (**`⠿`**) across the grid — or focus the **`⠿`** handle and press **`Alt+ArrowLeft`** / **`Alt+ArrowRight`** for keyboard reordering with ARIA announcements.
- **Wire Views Directly**: Drag a tile header (or one of its **State chips**) onto another tile's **`Links:`** footer (purple halo) to create a live `navigate` or `state_sync` link between them.
- **Cross-Mode Dragging**: Drag any tile's State, Computed, Action, or Invariant chip directly onto **Live Preview**, **Scratchpad**, **Inspector**, or **3D Orbit**.

See the complete **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** for all cross-panel gestures.
