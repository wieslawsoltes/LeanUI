# Tutorial: 2D Canvas, Vector Shapes, Low-Level `DrawingContext` & 3D WebGL Rendering

This step-by-step tutorial walks you through building interactive **2D vector drawing canvases**, **low-level imperative `DrawingContext` renderers**, and **hardware-accelerated 3D WebGL model scenes** in LeanUI Studio — all wired cleanly through the same typed node graph, Live Preview, Flow, Scratchpad, 3D CAD Explode, and 5-target CodeGen pipeline.

---

## 1. Quick Start — Explore the 2 Built-In Graphics Presets

1. In the Studio top toolbar, open the **Preset selector** and choose:
   - **`2D Canvas, Shapes & DrawingContext Studio`** (`canvas_2d_studio`) — demonstrates reactive `State` (`radius`, `angle`, `sides`), verified `Invariant` (`RadiusSafeBounds`), declarative `Shape2D` nodes (`HeroStarShape`, `MetricBadgeShape`), a low-level `DrawingContext` (`VectorHudContext`), and an interactive `Canvas2D` control with a Pen/Rect/Circle/Line/Eraser toolbar and PNG export.
   - **`3D WebGL Model & Scene Renderer Studio`** (`webgl_3d_studio`) — demonstrates a real hardware-accelerated **WebGL2 / WebGL** `Viewport3D` control rendering procedural 3D meshes (`HeroTorusKnot`, `StagePedestal`), a custom **Wavefront `.obj` 3D crystal mesh** (`CrystalObjModel`), and two scene lights (`KeySunLight`, `CyanRimLight`) wired to live ViewModel controls.
2. You can also open complete multi-project Solutions via **Solution Hub → New from Template**:
   - **`2D Canvas & 3D WebGL Graphics Starter`** (`graphics_2d_3d_starter`)
   - **`Full 2D/3D CAD & Visual Studio Suite`** (`graphics_cad_suite`) — includes 3 projects, 6 interconnected modules, Flow links, and 2 Scratchpad visual comparison boards.

---

## 2. Building an Interactive 2D Vector Canvas & Drawing Board

### Step 1 — Add ViewModel State & Controls
1. Drag a **`State Field`** from the Palette (`radius : Nat`, initial `52`) and a second **`State Field`** (`angle : Nat`, initial `15`).
2. Add a **`Bounded Slider`** (`min: 12`, `max: 110`) and wire `radius.val → Slider.value`.
3. Add a **`Button`** (`Rotate +15°`) and an **`Action Reducer`** (`angle = (angle + 15) % 360`), then wire `Button.onClick → Action.trigger` and `Action.effect → angle.mutate`.

### Step 2 — Add Composable `Shape2D` Nodes
1. Under **2D Canvas, DrawingContext & 3D WebGL** in the Palette, drag **`Shape 2D`** onto the canvas.
2. In the **Inspector**:
   - Choose **`Shape Kind`** (`rect`, `rounded_rect`, `circle`, `ellipse`, `line`, `polygon`, `star`, `path`, `text`, or `bezier`).
   - Bind reactive expressions to geometry fields:
     - `Radius Expr`: `radius`
     - `Rotation° Expr`: `angle`
     - `Label / Text Template`: `R={radius}px`
   - Pick **Fill Hex** (`#38bdf8`) and **Stroke Hex** (`#bae6fd`).
3. Wire `radius.val → Shape2D.data` and `angle.val → Shape2D.data`.

### Step 3 — Wire into `Canvas 2D` and Draw Live
1. Drag **`Canvas 2D`** from the Palette and connect it to a parent **`Container`**.
2. Wire `Shape2D.shape → Canvas2D.shapes` (magenta `DrawShape` port).
3. In **Live Preview**, your shape updates immediately as you move the **Radius** slider or click **Rotate +15°**.
4. With **Interactive Draw** enabled in the Inspector, use the inline toolbar directly inside Live Preview:
   - **`✏ Pen`**, **`▭ Rect`**, **`◯ Circle`**, **`╱ Line`**, **`⌫ Erase`**
   - Color swatch picker, **`↶ Undo`**, **`Clear`**, and **`⬇ PNG`** export.
   - Your hand-drawn strokes persist across reactive state updates!

---

## 3. Low-Level Imperative `DrawingContext` API

When you need custom gauges, HUD overlays, gradients, arcs, transform stacks, or procedural graphics, use the **`DrawingCtx` (`drawing_context`)** node:

1. Drag **`DrawingCtx`** from the Palette onto the canvas.
2. Wire `State.val → DrawingCtx.data` and `DrawingCtx.draw → Canvas2D.draw` (rose `DrawCmd` port).
3. You can author draw instructions in **two interchangeable ways** in the Inspector:
   - **Mini-DSL Script** (one command per line):
     ```text
     fillRect 24 24 140 60 #1e293b
     drawCircle 220 120 42 #10b981
     drawLine 24 180 340 180 #f59e0b 3
     drawText 32 204 "Heading: {angle}°" #f8fafc
     ```
   - **Structured JSON Commands** supporting the full low-level API: `save`, `restore`, `translate`, `rotate`, `scale`, `setGradient`, `setShadow`, `setStyle`, `fillRect`, `strokeRect`, `drawCircle`, `drawEllipse`, `drawLine`, `drawArc`, `drawPath`, `drawText`.
4. All numeric expression fields (`xExpr`, `yExpr`, `rExpr`, `endAngleExpr`, etc.) are statically checked by Verifier rule **`GFX002`** and evaluated reactively against live ViewModel state!

---

## 4. Hardware-Accelerated 3D WebGL Rendering & Custom 3D Models

### Step 1 — Create a `Viewport 3D` Scene
1. Drag **`Viewport 3D`** from the Palette and parent it to a **`Container`**.
2. In the Inspector, configure:
   - **API Backend**: `auto` (prefers **WebGL2**, falls back cleanly to **WebGL**, and automatically renders a 2D software-projected fallback if WebGL is disabled).
   - **Shading**: `pbr`, `phong`, `flat`, or `wireframe`.
   - **Camera**: `perspective` or `orthographic`, **FOV** (`10°–150°`, verified by **`GFX003`**), **Camera Dist**, **Orbit Drag**, **Auto-Spin**, and **Ground Grid**.

### Step 2 — Add Procedural 3D Models & Wavefront `.obj` Meshes
1. Drag **`3D Model`** (`model_3d`) onto the canvas and wire `Model3D.scene → Viewport3D.scene` (cyan `Scene3D` port).
2. Choose any of the **9 built-in watertight procedural 3D meshes** (`cube`, `sphere`, `torus`, `cylinder`, `cone`, `pyramid`, `plane`, `icosahedron`, `torus_knot`) OR select **`custom_obj`** and paste any **Wavefront `.obj`** file into **Wavefront .OBJ Source**:
   ```obj
   v 0.0 1.2 0.0
   v 0.9 0.0 0.0
   v 0.0 0.0 0.9
   v -0.9 0.0 0.0
   v 0.0 0.0 -0.9
   v 0.0 -1.2 0.0
   f 1 3 2
   f 1 4 3
   f 1 5 4
   f 1 2 5
   f 6 2 3
   f 6 3 4
   f 6 4 5
   f 6 5 2
   ```
   LeanUI automatically centers, normalizes bounding radius, triangulates quads/n-gons, and computes normals!
3. Bind reactive transform expressions (`Pos X/Y/Z`, `Rot X/Y/Z`, `Scale Expr`, e.g. `scalePct / 100`) and PBR material properties (`Material Color`, `Metallic`, `Roughness`).

### Step 3 — Light & Orbit Your 3D Scene
1. Add one or more **`3D Light`** (`light_3d`) nodes (`directional`, `point`, `hemisphere`, `ambient`) and wire `Light3D.scene → Viewport3D.scene`.
2. Interact with the live 3D scene in **Live Preview**, **Multi-View**, **Prototype**, or **Scratchpad**:
   - **Drag** to orbit yaw/pitch, **Scroll wheel** to zoom.
   - **Keyboard controls** (focus the canvas): `ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown` orbit, `+`/`-` zoom, `W` wireframe, `Space` toggle auto-spin.
   - **Background efficiency**: Off-screen 3D viewports automatically pause their `requestAnimationFrame` loops via CSS `content-visibility: auto` + `contentvisibilityautostatechange` / `IntersectionObserver`.

---

## 5. Multi-Target CodeGen & Solution Modes

Every 2D Canvas, `DrawingContext`, and 3D WebGL graph works across **all Studio modes** and exports clean, idiomatic code for **all 5 targets**:
- **Lean 4**: Typed `Canvas2DSpec`, `Shape2DSpec`, `DrawingContextSpec`, `Model3DSpec`, `Light3DSpec`, `Viewport3DSpec` plus formal `theorem ... := by decide` dimension & FOV safety certificates.
- **React / TypeScript**: Runnable `<LeanCanvas2DView />` and `<LeanViewport3DView />` components with typed geometry & drawing context registries.
- **Standalone HTML / JS**: Zero-dependency browser runtime rendering 2D Canvas shapes, DrawingContext ops, and WebGL 3D directly in a single `.html` file.
- **Uno Platform (C#)**: `IDrawingContext2D` SkiaSharp command renderer, `GraphicsSceneRegistry`, `Shape2DSpec`, `Model3DAsset`, and `Light3DDescriptor`.
- **FerroUI (Rust)**: `DrawingContext`, `DrawOp` enum, `Shape2D`, `Model3D`, `Light3D`, and `Viewport3DConfig` structs.
