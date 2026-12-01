# 06 · Inside LeanUI Studio: Docking IDE, 8 Stage Modes & 10k Scale

**LeanUI Studio** (`apps/studio/`) is not a thin canvas demo — it is a complete, browser-native visual engineering IDE built with **Vite + strict TypeScript + modular CSS** with zero heavy UI framework bloat. It runs identically on local dev (`npm run dev`) and statically on GitHub Pages with full client-side Lean 4 WASM verification.

<!-- diagram: arch-06-studio-ide-internals | Inside LeanUI Studio — Central Reactive State, 12 Dockable Panels, 8 Stage Modes & Zero-Dependency Live Docs Engine -->

---

## Central Reactive State & Docking Shell

At the heart of Studio sits `apps/studio/src/state.ts` and `apps/studio/src/ui/dock-manager.ts`:

- **Multi-Document Solution Store**: Tracks the open `Solution` (1 to 10,000+ modules across projects and folders), active open tabs (`doc-tabs.ts`) with **Close All (`× All`)** and **Close Solution (`⊘`)**, full undo/redo stacks, active sub-program breadcrumb path, selection sets, and runtime debug traces.
- **12 Dockable & Floatable Panels**: Solution Explorer, Main Node Palette (196 kinds with Atomic/Composite/View tier filters + live search), Property Inspector (with CoW Clone/Diff/Fork/Reset + `ƒ` Visual Logic Editor), Live Preview, AI Agent & GenUI Chat, Time-Travel Timeline, 5-Mode Proof Visualizer, Multi-Target Code Inspector, Console, Debugger, Design System & Theme Editor, and Minimap.
- **Granular Split-Pane Wizards**: `New Solution` (32 templates + Blank Solution), `New Project` (18 templates + Blank Project), `New Item` (52 templates), and searchable **46-Sample Gallery** (`sample-selector-dialog.ts`) with live filtering and rich preview metadata on the right.
- **Universal WYSIWYG Drag & Drop**: Drag nodes from the Palette or Contextual Sub-Palette directly onto the canvas *or directly onto an existing wire* to split and auto-connect; drag Solution items onto Flow/Multi-View/Scratchpad boards; drag live Preview controls to edit layout interactively.

<!-- diagram: studio-app-overview | Live LeanUI Studio Workspace Snapshot — All 4 Dock Zones, Top Toolbar, Live Stage & Core Interactions -->

---

## 8 Synchronized Stage Modes

Every stage mode in the center viewport reads the **exact same `Solution` and `SpecGraph` state** — switching modes requires zero export or conversion:

| Mode | File(s) in `apps/studio/src/ui/` | What It Renders & Enables |
| :--- | :--- | :--- |
| **`◆ Graph`** | `canvas.ts` | Infinite `-∞..+∞` typed node-wire editor with obstacle-avoiding wires, 8-handle universal node resizing, smart alignment guides, inline `app_preview` / `template_preview` nodes, and `↗` sub-program drill-down. |
| **`⬡ Flow`** | `app-flow-canvas.ts` | Macro application architecture view scaling to **10,000+ modules** with 4-tier semantic zoom (Individual → Folder Cluster → Project → Heatmap), cross-module workflow wiring, Auto-Walk, and 4 live Heatmaps (Complexity, Proof Status, Coupling, Activity). |
| **`❖ Explode`** | `cad-explode-view.ts` | 4-plane 3D CAD exploded assembly separating **L0 State & Proofs**, **L1 Logic**, **L2 Design Tokens**, and **L3 Live Interactive UI** with glowing cross-plane signal beams and an interactive 360° **AutoCAD-style ViewCube**. |
| **`🧊 3D Orbit`** | `orbit-3d-view.ts` | Isometric 3D time-travel ribbon/stack where each dispatched action spawns a live 3D slab linked by curved state-mutation arcs; click any slab to jump back in time. |
| **`⊞ Multi`** | `multi-view-board.ts` | Side-by-side live board (`2-Up` / `3-Up` / `4-Up`) running connected Views and ViewModels simultaneously with 10k quick-pin search. |
| **`✎ Scratchpad`** | `scratchpad-canvas.ts` | Freeform live testing workbench combining multiple live app previews, Fixtures, Scenarios, Generators, Assertions, `▶ Run Tests` matrix, and visual Diff Snapshots. |
| **`▶ Proto`** | `prototype-runner.ts` | Interactive multi-screen clickable device prototype (Mobile / Tablet / Desktop) with Auto-Follow workflow transitions and Shared ViewModels rail. |
| **`⇄ Stages`** | `stages-view.ts` | 3-Stage MVVM audit lens aligning Data/Domain, ViewModel/Proofs, and View/Design side by side. |

---

## How Studio Scales to 10,000+ Modules in the Browser

Running a 10,000-module enterprise workspace at 60 fps inside a browser tab relies on four deliberate engineering techniques:

1. **Virtualized Solution Explorer**: Renders only the visible rows in the scrollable viewport rather than mounting 10,000 DOM nodes.
2. **4-Tier Semantic Zoom in Flow Mode**: Zooming out collapses individual module cards into aggregated folder and project super-nodes using `SolutionGraphIndex`, keeping rendered SVG/DOM element counts bounded.
3. **O(1) Spatial Grid Culling (`SpatialGridIndex`)**: Canvas pan/zoom, marquee drag selection, and wire hit-testing query only the spatial grid buckets intersecting the current viewport.
4. **O(1) Copy-on-Write Block Prototypes + Signature-Cached Verification**: Shared complex blocks occupy zero duplicate sub-graph RAM, and `@leanui/verifier` skips redundant re-checks on unmodified modules.

---

## How the Zero-Dependency Docs & Visual Diagram Portal Is Built

Even LeanUI's documentation portal (`scripts/build-docs.mjs`) follows the same "single source of truth" philosophy:

- **Zero External Site Generators**: No Docusaurus, no Sphinx, no stale manually captured PNGs. One Node script (`scripts/build-docs.mjs`) compiles all Markdown chapters into a responsive 3-column HTML portal with **Light/Dark theme sync**, **`⌘K` full-text instant search**, **scrollspy right-hand TOC**, **Mermaid support**, and **prev/next curriculum navigation**.
- **Live Auto-Generated SVG Visuals**: Every `<!-- diagram: <id> | <caption> -->` directive is compiled directly from real `SpecGraph` presets (`@leanui/core` + `@leanui/codegen-diagrams`) and architectural diagram generators (`scripts/doc-architecture-diagrams.mjs`, `scripts/doc-tutorial-diagrams.mjs`, `scripts/doc-studio-snapshots.mjs`) in **both Light and Dark themes** on every single build.
- **Served Inside Studio Dev & Production**: Vite mounts the built docs at `/docs/` during `npm run dev`, and GitHub Actions publishes them alongside Studio on GitHub Pages.

---

**Next in series:** [07 · Capabilities Panorama: What LeanUI Enables →](./07-capabilities-and-real-world-domains.md)
