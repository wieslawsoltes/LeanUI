# Tutorial: 2D Canvas, Node-Graph `DrawingContext` Sub-Programs & 3D WebGL Scene Graphs

This step-by-step tutorial teaches you how to build **interactive 2D vector canvases**, **fully visual node-graph 2D `DrawingContext` programs** (defined either directly as **Main Program nodes** or as reusable **Visual Sub-Programs**), and **hierarchical 3D WebGL scene graphs** with atomic `mesh_vertex_3d` / `shader_op_3d` primitives, procedural instancing, reactive cameras, and custom PBR shader materials — all wired through LeanUI's typed node graph, Live Preview, Flow, Scratchpad, 3D CAD Explode, and 5-target CodeGen pipeline.

<!-- diagram: studio-graphics-2d-3d | Live Studio Snapshot: Hybrid 2D Node-Graph DrawingContext HUD + 3D WebGL CAD Assembly -->

<!-- diagram: graph-atomic-graphics-pipeline | Bottom-Up Atomic 3D Pipeline: MeshVertex3D + ShaderOp3D Composing into Model3D, Material3D & Viewport3D -->

---

## 1. Quick Start — Explore All 5 Built-In 2D/3D Graphics Presets

Open the **Preset selector** in the Studio top toolbar to try every workflow live:

1. **`2D Canvas, Shapes & DrawingContext Studio`** (`canvas_2d_studio`) — Reactive ViewModel (`radius`, `angle`, `sides`), verified `Invariant` (`RadiusSafeBounds`), declarative `Shape2D` nodes, a `DrawingContext` (`VectorHudContext`), and an interactive `Canvas2D` with a Pen/Rect/Circle/Line/Eraser toolbar & PNG export.
2. **`2D DrawingContext Node Program & Sub-Programs Studio`** (`draw_ctx_program_studio`) — Showcases **BOTH** authoring modes side by side:
   - **Main-Program Chained `DrawCmd 2D` Nodes** (`CmdRadialBackdrop` → `CmdOrbitArc` → `CmdSignalBezier` → `CmdHudLabel`) wired via `prev → next` (`DrawFlow`) straight into `MainDrawCanvas.draw`.
   - **Visual Sub-Program #1 (`SpiroPetalSubProgram` — `draw_group_2d`)**: Double-click to drill into its embedded 2D drawing sub-program repeated `petals` times around a center with `stepAngleExpr: "360 / petals"`.
   - **Visual Sub-Program #2 (`TelemetryGaugeSubProgram` — `drawing_context`)**: Double-click to edit its embedded harmonic bar-spectrum sub-program using `sin(phase + i * 32)` and `repeatCountExpr: "8"`.
3. **`3D WebGL Model & Scene Renderer Studio`** (`webgl_3d_studio`) — Hardware-accelerated WebGL2/WebGL `Viewport3D` rendering a `torus_knot`, a custom **Wavefront `.obj` crystal mesh**, and dual scene lights.
4. **`3D Scene Graph, Procedural Sub-Programs & Materials Studio`** (`procedural_3d_assembly`) — Showcases reactive **`Camera3D`**, reusable procedural **`Material3D`** shaders (`plasma`, `checker`, `fresnel_glow`), new **`octahedron` / `gear` / `capsule` / `prism`** primitives, and a double-clickable **`Transform3D` (`SatelliteRingSubProgram`)** instancing a multi-mesh 3D satellite pod sub-program around the reactor core!
5. **`Hybrid 2D Node-Graph HUD + 3D WebGL CAD Assembly`** (`hybrid_2d_3d_cad_hud`) — Combines a live 2D CAD telemetry HUD (main-program `draw_cmd_2d` chain + reusable `SubProgram` oscilloscope) alongside a live 3D WebGL turbine rotor (`gear` + instanced `transform_3d` blades + `grid` shader), all bound to the same formally verified ViewModel (`rpm`, `blades`).

You can also scaffold complete multi-project graphics solutions via **Solution Hub → New from Template**:
- **`2D Canvas & 3D WebGL Graphics Starter`** (`graphics_2d_3d_starter`)
- **`Full 2D/3D CAD & Visual Studio Suite`** (`graphics_cad_suite`)

---

## 2. Authoring 2D `DrawingContext` Commands as Main-Program Nodes

You never have to hand-write JSON or text scripts to drive low-level 2D drawing. Every `DrawingContext` command is a first-class **`DrawCmd 2D` (`draw_cmd_2d`)** node you can drag onto the **Main Program Graph** and wire in execution order:

### Step 1 — Chain `DrawCmd 2D` Nodes with `DrawFlow` (`prev → next`)
1. Open the Palette section **2D Canvas, DrawCmds & 3D WebGL** and drag 3 **`DrawCmd 2D`** nodes onto the main canvas:
   - Node 1: `op = setRadialGradient`, `xExpr = 175`, `yExpr = 140`, `rExpr = 240`, `color = #1e1b4b`, `color2 = #090d1a`
   - Node 2: `op = drawArc`, `xExpr = 175`, `yExpr = 140`, `rExpr = radius + 32`, `startAngleExpr = phase`, `endAngleExpr = phase + 250`, `lineDash = 8,4`
   - Node 3: `op = drawBezier`, `xExpr = 310`, `yExpr = 150`, `cy1Expr = 150 - sin(phase) * 52`, `cy2Expr = 150 + cos(phase) * 52`, `x2Expr = 462`, `y2Expr = 150`
2. Wire **`Node 1.next → Node 2.prev`** and **`Node 2.next → Node 3.prev`** (coral `DrawFlow` ports) to lock deterministic top-to-bottom paint order.
3. Wire the terminal node **`Node 3.draw → Canvas2D.draw`** (or into `DrawingCtx.cmds`) — LeanUI automatically walks upstream along `prev` edges and executes the entire chain in exact topological order!

### Step 2 — Procedural Loops & Trig Math in Any Command Node
Every numeric expression field on `draw_cmd_2d`, `draw_group_2d`, `shape_2d`, `model_3d`, `transform_3d`, and `camera_3d` supports floating-point math and degree-based trigonometry:
- `sin(deg)`, `cos(deg)`, `tan(deg)`, `sqrt(x)`, `abs(x)`, `min(a,b)`, `max(a,b)`, `clamp(v,lo,hi)`, `floor(x)`, `ceil(x)`, `round(x)`, `pow(a,b)`, `PI`, `TAU`
- Set **`Repeat Count (i)`** (e.g. `12` or a ViewModel variable like `petals`) on any `draw_cmd_2d` or `draw_group_2d` to run the command `n` times while exposing loop index **`i`** (`0..n-1`) and **`n`** to every expression and `{i}` text template!

---

## 3. Authoring Reusable 2D Drawing Sub-Programs (Drill-Down Canvas)

When a 2D drawing routine grows complex (e.g., a radial dial, animated oscilloscope, icon badge, or parametric spirograph), encapsulate it inside a **Visual Sub-Program** — LeanUI supports **three seamless sub-program containers** for 2D drawing:

1. **`DrawingCtx` (`drawing_context`) Sub-Program**:
   - **Double-click** any `DrawingCtx` node (or click the **`↗`** header chip / **`↗ Edit Drawing Sub-Program`** button in the Inspector) to drill straight into its dedicated `subGraph` on the Studio canvas with breadcrumbs, palette, drag-and-drop, wiring, and undo/redo!
   - Have an existing `DrawingCtx` with JSON `commands` or a mini-DSL `script`? Click **`⇄ To Nodes`** in the Inspector to automatically convert every command into a laid-out, chained `draw_cmd_2d` visual sub-program!
2. **`DrawGroup` (`draw_group_2d`) Transform & Repeat Sub-Program**:
   - Automatically wraps all wired child nodes AND its embedded `subGraph` in `save() → translate → rotate → scale → alpha → optional clipRect → [repeat loop i = 0..n-1] → restore()`.
   - Double-click the `DrawGroup` card to edit its internal `draw_cmd_2d` sub-program visually, then click the breadcrumb bar to return to the parent graph — your edits sync back immediately and Live Preview updates live!
3. **Generic `SubProgram` (`subprogram`) Outputting `DrawCmd`**:
   - Any standard `SubProgram` node now exposes **`draw : DrawCmd`** and **`scene : Scene3D`** output ports (plus `data : AnyValue` input), so you can package an entire 2D or 3D sub-graph (including local helper `State` defaults) and wire `SubProgram.draw → Canvas2D.draw`!

> [!TIP]
> You can freely mix **Main-Program `draw_cmd_2d` chains**, **`draw_group_2d` sub-programs**, **`drawing_context` sub-programs**, **`subprogram` nodes**, and declarative **`shape_2d` nodes** on the same `Canvas2D`!

---

## 4. Extended 3D WebGL Scene Graphs, Sub-Programs, Cameras & Shader Materials

LeanUI's 3D engine now supports full hierarchical scene graphs, reusable procedural materials, reactive cameras, 3D instancing, and 15 mesh primitives:

### Step 1 — Build a Hierarchical 3D Sub-Program with `Transform 3D`
1. Drag **`Transform 3D`** (`transform_3d`) onto the canvas and wire **`Transform3D.scene → Viewport3D.scene`**.
2. Set parent position/rotation/scale expressions (`Pos X/Y/Z`, `Rot X/Y/Z`, `Scale`).
3. To create a **procedural instanced 3D array** (e.g., an orbital satellite ring, turbine blades, or spiral colonnade), set **`Instances (i)`** (e.g. `satCount`) and **`Step RotY°`** (`360 / satCount`).
4. **Double-click** the `Transform 3D` node (or click **`↗ Edit 3D Assembly Sub-Program`** in Inspector) to drill into its embedded 3D `subGraph` and compose multiple `model_3d` + `material_3d` + nested `transform_3d` nodes!

### Step 2 — Share Procedural PBR Shaders with `Material 3D`
1. Drag **`Material 3D`** (`material_3d`) from the Palette and wire **`Material3D.material → Model3D.material`** (violet `Material3D` port) — one material can drive any number of meshes!
2. Choose a live GLSL **Shader Pattern**:
   - `solid` — Smooth PBR metallic/roughness surface
   - `checker` — 3D volumetric checkerboard between Primary & Secondary Hex
   - `stripes` — Diagonal procedural banding
   - `grid` — Crisp CAD wireframe-style surface grid overlay
   - `plasma` — Harmonic sinusoidal iridescent blend
   - `fresnel_glow` — View-angle-dependent rim emission
3. Choose any of **15 3D primitives** on `Model 3D`: `cube`, `sphere`, `torus`, `cylinder`, `cone`, `pyramid`, `plane`, `icosahedron`, **`octahedron`**, **`capsule`**, **`prism`**, **`gear`**, `torus_knot`, `custom_obj` (Wavefront `.obj`), or `gltf_url`.

### Step 3 — Wire a Reactive `Camera 3D`
1. Drag **`Camera 3D`** (`camera_3d`) onto the canvas and wire **`Camera3D.camera → Viewport3D.camera`**.
2. Bind `FOV° Expr` (e.g. `camFov`) and `Eye X/Y/Z` / `Target X/Y/Z` expressions to ViewModel sliders so users can dynamically adjust lens FOV and vantage points while still enjoying interactive drag orbit, scroll zoom, wireframe (`W`), auto-spin (`Space`), and the colored **3D XYZ Axis Gizmo** (`showAxes`).

---

## 5. Multi-Target CodeGen & Formal Verification

Every 2D command node, sub-program, 3D transform hierarchy, camera, and material is checked statically by **`GFX001`–`GFX003`** and emitted cleanly across all 5 targets:
- **Lean 4**: `DrawCmd2DSpec`, `DrawGroup2DSpec`, `DrawingContextSpec`, `Canvas2DSpec`, `Model3DSpec`, `Transform3DSpec`, `Camera3DSpec`, `Material3DSpec`, `Light3DSpec`, `Viewport3DSpec` + `by decide` theorems proving canvas bounds, FOV safety, camera frustum (`0 < near < far`), and PBR `[0..100%]` ranges.
- **React / TypeScript** & **Standalone HTML / JS**: Full runnable 2D Canvas + WebGL runtime including repeat loops, trig/math helpers, and all 27 2D DrawingContext ops.
- **Uno Platform (C#)** & **FerroUI (Rust)**: Typed `IDrawingContext2D` / `DrawOp` enums, `DrawCmdNodeSpec`, `DrawGroupSpec`, `Transform3DSpec`, `Camera3DSpec`, and `Material3DSpec` registries.
