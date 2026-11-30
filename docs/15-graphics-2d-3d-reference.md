# 2D Canvas, Low-Level DrawingContext & 3D WebGL Reference

Complete technical reference for LeanUI's 2D vector drawing, low-level imperative `DrawingContext` API, and hardware-accelerated browser WebGL 3D scene nodes, typed ports, verification rules (`GFX001`–`GFX003`), templates, and multi-target code generation.

---

## 1. Typed Graphics Ports

| Port Type | Color | Produced By | Consumed By | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `DrawShape` | `#ec4899` | `shape_2d.shape` | `canvas_2d.shapes`, `drawing_context.shapes` | Declarative 2D vector primitive |
| `DrawCmd` | `#f43f5e` | `drawing_context.draw` | `canvas_2d.draw` | Imperative `DrawingContext` command stream |
| `Scene3D` | `#06b6d4` / `#f59e0b` | `model_3d.scene`, `light_3d.scene` | `viewport_3d.scene` | 3D mesh/OBJ object or scene light |

All 3 port types are also supported by `reroute` waypoints and verified by `isPortCompatible`.

---

## 2. Node Catalog (6 Graphics Node Kinds)

### `canvas_2d` (`category: 'view'`)
Interactive 2D HTML5 Canvas control with HiDPI scaling, optional grid, reactive `Shape2D` & `DrawingContext` layers, and built-in Pen/Rect/Circle/Line/Eraser toolbar + PNG export.
- **Inputs**: `parent : VNode`, `shapes : DrawShape`, `draw : DrawCmd`, `data : AnyValue`, `style : Style`
- **Outputs**: `onDraw : Event`
- **Key Properties**: `widthPx` (`32..4096`), `heightPx` (`32..4096`), `bgHex`, `showGrid`, `gridStepPx`, `interactiveDraw`, `brushColor`, `brushWidth`, `activeTool` (`pen | rect | circle | line | eraser | select`), `ariaLabel`.

### `shape_2d` (`category: 'design'`)
Declarative 2D vector primitive with reactive `ExprEngine` coordinates and styling.
- **Inputs**: `data : AnyValue`, `style : Style`
- **Outputs**: `shape : DrawShape`
- **Supported `shapeKind` values (10)**: `rect`, `rounded_rect`, `circle`, `ellipse`, `line`, `polygon`, `star`, `path` (SVG `Path2D`), `text`, `bezier`.
- **Reactive Expression Fields**: `xExpr`, `yExpr`, `widthExpr`, `heightExpr`, `radiusExpr`, `rotationExpr`, `sidesExpr`, plus `{stateVar}` template interpolation in `textContent`.

### `drawing_context` (`category: 'design'`)
Low-level imperative visual drawing API node supporting structured `DrawCommandDef[]` AND a concise multi-line `script` DSL.
- **Inputs**: `data : AnyValue`, `shapes : DrawShape`, `style : Style`
- **Outputs**: `draw : DrawCmd`
- **Supported Operations (16)**: `save`, `restore`, `translate`, `rotate`, `scale`, `setGradient`, `setShadow`, `setStyle`, `fillRect`, `strokeRect`, `drawCircle`, `drawEllipse`, `drawLine`, `drawArc`, `drawPath`, `drawText`.

### `viewport_3d` (`category: 'view'`)
Hardware-accelerated browser **WebGL2 / WebGL** 3D viewport with Phong/PBR shaders, depth buffer, perspective/orthographic camera, mouse/touch/keyboard orbit, ground grid, wireframe toggle, and automatic 2D software fallback.
- **Inputs**: `parent : VNode`, `scene : Scene3D`, `data : AnyValue`, `style : Style`
- **Outputs**: `onOrbit : Event`
- **Key Properties**: `widthPx` (`64..4096`), `heightPx` (`64..4096`), `renderer` (`auto | webgl2 | webgl`), `shading` (`pbr | phong | flat | wireframe`), `cameraMode` (`perspective | orthographic`), `fovDeg` (`10..150`), `cameraDist`, `cameraYawDeg`, `cameraPitchDeg`, `autoRotate`, `autoRotateSpeed`, `enableOrbit`, `showGrid`, `showAxes`, `wireframe`, `bgHex`, `ambientLightHex`, `ambientIntensity`, `keyLightPos`, `keyLightHex`, `ariaLabel`.
- **Performance Optimization**: Hosts apply `content-visibility: auto; contain-intrinsic-size: auto 320px;` and pause `requestAnimationFrame` automatically when off-screen using `contentvisibilityautostatechange` + `IntersectionObserver` + `document.visibilitychange`.

### `model_3d` (`category: 'design'`)
Procedural 3D mesh or custom **Wavefront `.obj`** / glTF 3D model node with reactive TRS transforms and PBR material properties.
- **Inputs**: `data : AnyValue`, `style : Style`
- **Outputs**: `scene : Scene3D`
- **Supported `primitive` values (11)**: `cube`, `sphere`, `torus`, `cylinder`, `cone`, `pyramid`, `plane`, `icosahedron`, `torus_knot`, `custom_obj`, `gltf_url`.
- **Wavefront `.obj` Engine**: `parseObjMesh(objSource)` parses `v x y z` vertices and `f a b c [d ...]` triangular/polygon faces (including negative indices and `v/vt/vn` syntax), centers & normalizes bounding radius, and computes normals.
- **Material**: `colorHex`, `metallic` (`0..1`), `roughness` (`0.05..1`), `emissiveHex`, `opacity`, `wireframe`, `doubleSided`.

### `light_3d` (`category: 'design'`)
3D scene light source (`directional`, `point`, `hemisphere`, `ambient`) with `colorHex`, `intensity`, `posX`, `posY`, `posZ`, `castShadows`.
- **Inputs**: `data : AnyValue`
- **Outputs**: `scene : Scene3D`

---

## 3. Verifier Rules (`GFX001`–`GFX003`)

| Code | Severity | Checked Nodes | Condition |
| :--- | :--- | :--- | :--- |
| `GFX001` | `error` | `canvas_2d`, `shape_2d`, `viewport_3d`, `model_3d`, `light_3d` | Validates canvas/viewport dimensions (`32..4096px` / `64..4096px`) and all hex color fields (`#rgb` / `#rrggbb`). |
| `GFX002` | `error` | `shape_2d`, `drawing_context`, `model_3d` | Parses every reactive numeric expression with `ExprEngine.parse`; verifies `custom_obj` models contain valid `v ` vertices and `f ` faces. |
| `GFX003` | `error` | `viewport_3d`, `model_3d` | Enforces camera `fovDeg` within `10..150` degrees and procedural mesh `segments >= 3`. |

---

## 4. Built-In Presets, Templates & Multi-Target CodeGen

- **Graph Presets**: `canvas_2d_studio`, `webgl_3d_studio`
- **Item Templates (`Graphics & 3D`)**: `canvas_2d_drawing`, `drawing_context_custom`, `webgl_3d_scene`
- **Project Template**: `graphics_engine_layer`
- **Solution Templates**: `graphics_2d_3d_starter`, `graphics_cad_suite`
- **CodeGen Targets**:
  - `@leanui/codegen-lean`: `Shape2DSpec`, `DrawingContextSpec`, `Canvas2DSpec`, `Model3DSpec`, `Light3DSpec`, `Viewport3DSpec` + `theorem ... := by decide`
  - `@leanui/codegen-react`: `LeanCanvas2DView`, `LeanViewport3DView`, typed scene registries
  - `@leanui/codegen-html`: Standalone `<canvas data-lean-canvas2d>` & `<canvas data-lean-viewport3d>` + `__renderAllGraphics(env)` runtime
  - `@leanui/codegen-uno-reactor`: `IDrawingContext2D`, `GraphicsSceneRegistry`, `Shape2DSpec`, `Model3DAsset`, `Light3DDescriptor`
  - `@leanui/codegen-ferroui`: `DrawingContext`, `DrawOp`, `Shape2D`, `Model3D`, `Light3D`, `Viewport3DConfig`
  - `@leanui/codegen-diagrams`: Dedicated SVG node badges for all 6 graphics node kinds.
