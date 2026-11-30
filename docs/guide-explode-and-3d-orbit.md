# Tutorial · `❖ Explode` & `🧊 3D Orbit` Modes Step-by-Step (3D CAD Layer Inspection & Historical State Stacks)

LeanUI Studio includes two spatial 3D inspection stages powered by a shared quaternion camera rig, an AutoCAD-style **ViewCube**, and a 360° **`3DFORBIT`** arcball:
- **`❖ Explode`** separates your app into **4 front-aligned 3D architectural planes** (`L0 State/Proofs` → `L1 Logic/Actions` → `L2 Design/Templates` → `L3 Live UI`).
- **`🧊 3D Orbit`** stacks every recorded **Timeline** state snapshot in 3D Z-depth so you can visually trace state mutations and formal invariant proofs across time.

---

## Part 1 · `❖ Explode` (4-Plane 3D CAD Assembly View)

<!-- diagram: mode-explode-interactions | Stage Mode 3 · CAD Explode — Front-Based 4-Plane Layer Explosion, ViewCube & Vertical Beams -->

### Step 1: Inspect a Single Module in 4 Exploded Layers
1. Open any verified module (for example `VerifiedDesignPortal` or `BoundedCounter`).
2. Click **`❖ Explode`** in the Center Stage header bar.
3. Explore the 4 architectural planes from back to front:
   - **`L0 · State, Data & Proofs`** (blue/emerald): State fields, Collections, DataSources, FSMs, Lean 4 invariants & Hoare proof rules.
   - **`L1 · Logic, Actions & Flow`** (amber/violet): Computed properties, Predicates, Action reducers, Validators & DataQueries.
   - **`L2 · Design & Templates`** (magenta/teal): WCAG StyleTokens, i18n Resource Dictionaries, and ControlTemplates.
   - **`L3 · Exploded Live UI Parts`** (cyan): Live interactive UI elements exploded by view hierarchy depth!

### Step 2: Orbit, Adjust Explosion Depth & Fire Live Controls in 3D
1. **Left-drag** anywhere on the 3D canvas to orbit smoothly; **scroll wheel** to zoom; **right-drag** (or `Shift+Drag`) to pan.
2. Drag the **Explode Spacing** slider to expand or collapse Z-depth separation between planes, and adjust **Layer Tilt** (`0°` upright front view vs `90°` floor-to-roof stack).
3. Click any **ViewCube** face (`FRONT`, `TOP`, `RIGHT`, `LEFT`, `BACK`, `ISO`) in the top-right corner for instant orthographic or isometric snapping.
4. **Click a live button directly on an `L3` UI card** inside 3D Explode — the action executes live, updates `L0` State & Invariant badges, and records a Timeline step!
5. **Hover or click any part card** to highlight its full upstream/downstream causal wiring beams across all 4 planes.

### Step 3: Switch to Multi-View Solution Explode Scope
1. Switch the Explode scope toggle to **`Solution`** (or click **`❖ Explode`** while in **`⬡ Flow`**).
2. Studio explodes your connected Views, Design Templates, and Shared ViewModels across 3D planes (automatically slicing to the active 2-hop neighborhood + active project up to 36 layers on 10,000-module enterprise solutions so 3D orbit stays 60fps!).

---

## Part 2 · `🧊 3D Orbit` (Historical 3D State Timeline & `3DFORBIT`)

<!-- diagram: mode-orbit3d-interactions | Stage Mode 4 · 3D Orbit — Stacked Historical State Frames, 3DFORBIT Arcball & Z-Slice Selection -->

### Step 4: Record a Live Execution Trace
1. In **Live Preview** (or inside **`❖ Explode`**), click action buttons 3–5 times (for example `+ Increment` 4 times on `BoundedCounter`) so multiple steps appear in the **⏱ Timeline** panel.
2. Click **`🧊 3D Orbit`** in the Center Stage header bar.

### Step 5: Navigate with the `3DFORBIT` Arcball Ring & ViewCube
1. Drag inside the circular **`3DFORBIT` arcball** for unconstrained 360° 3D rotation, or drag any cardinal handle on the ring for clean single-axis pitch/yaw rotation.
2. Follow the glowing **State-Diff Arcs** connecting `#0 initState` → `#1 Action` → `#2 Action`… to see exactly which fields changed on each transition and verify green `✓ All Invariants Hold` on every frame.
3. **Click any 3D frame slice** in the stack to time-travel the entire IDE (**Live Preview**, **Timeline**, **Inspector**, and **Proofs**) back to that exact historical state!

### Step 6: Export Publication-Ready 3D Diagrams & PDF Decks
- Click **`Export ▾ → 🖼 Export Diagram (SVG / PNG / PDF)…`** and select **`CAD Explode`**, **`3D Orbit Timeline`**, or **`Multi-Page — Complete Deck`** to export annotated vector SVGs, high-DPI PNGs, or a full multi-page PDF architecture deck!


---

## WYSIWYG Drag & Drop in 3D Explode & 3D Orbit

- **Inspect Any Module in 3D**: Drag any module from **Solution Explorer** onto **`❖ Explode`** or **`🧊 3D Orbit`** to switch immediately and inspect its 3D layers or historical state slabs.
- **Build Directly into 3D Explode**: Drag any **Node Palette** item onto **`❖ Explode`** to insert it into the active module and refresh the 4-plane 3D assembly live.
- **Record Live 3D Orbit Slabs**: Drag any **Action chip** (from Multi-View or Inspector) onto **`🧊 3D Orbit`** to dispatch that action and append a brand-new 3D timeline slab.

See the complete **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** for all cross-panel gestures.
