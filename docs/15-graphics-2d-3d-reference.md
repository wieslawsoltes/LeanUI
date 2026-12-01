# 2D Canvas, Node-Graph DrawingContext & 3D WebGL Reference

Complete technical reference for LeanUI's 13 2D/3D graphics node kinds (including atomic `draw_cmd_2d`, `mesh_vertex_3d`, and `shader_op_3d`), typed ports, 27 low-level `DrawingContext` commands, visual sub-program drill-down architecture, procedural 3D meshes & shaders, verifier rules (`GFX001`–`GFX003`, `ATM002`), presets, and 5-target code generation.

<!-- diagram: graph-atomic-graphics-pipeline | Atomic 3D Geometry (MeshVertex3D) & Shader (ShaderOp3D) Composing into Model3D, Material3D & Viewport3D -->

---

## 1. Typed Graphics Ports (6 Port Types)

| Port Type | Color | Produced By | Consumed By | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `DrawShape` | `#ec4899` | `shape_2d.shape` | `canvas_2d.shapes`, `drawing_context.shapes`, `draw_group_2d.shapes` | Declarative 2D vector primitive |
| `DrawCmd` | `#f43f5e` | `drawing_context.draw`, `draw_cmd_2d.draw`, `draw_group_2d.draw`, `subprogram.draw` | `canvas_2d.draw`, `drawing_context.cmds`, `draw_group_2d.cmds` | Imperative `DrawingContext` command stream or sub-program |
| `DrawFlow` | `#fb7185` | `draw_cmd_2d.next`, `draw_group_2d.next` | `draw_cmd_2d.prev`, `draw_group_2d.prev`, `drawing_context.cmds`, `canvas_2d.draw` | Deterministic execution order chain for main-program or sub-program draw nodes |
| `Scene3D` | `#06b6d4` / `#f59e0b` | `model_3d.scene`, `light_3d.scene`, `transform_3d.scene`, `camera_3d.scene`, `subprogram.scene` | `viewport_3d.scene`, `transform_3d.scene` | 3D mesh, light, transform hierarchy, or 3D sub-program |
| `Camera3D` | `#22d3ee` | `camera_3d.camera` | `viewport_3d.camera` | Dedicated reactive 3D camera lens & pose |
| `Material3D` | `#a855f7` | `material_3d.material` | `model_3d.material` | Shared PBR & procedural shader pattern material |

---

## 2. Node Catalog (11 Graphics Node Kinds)

### 2D Vector, Canvas & DrawingContext Nodes (5 Kinds)

#### `canvas_2d` (`category: 'view'`)
Interactive 2D HTML5 Canvas control with HiDPI scaling, optional coordinate grid, live node-graph evaluation (`evaluateCanvas2DGraph`), and built-in Pen/Rect/Circle/Line/Eraser toolbar + PNG export.
- **Inputs**: `parent : VNode`, `shapes : DrawShape`, `draw : DrawCmd | DrawFlow`, `data : AnyValue`, `style : Style`
- **Outputs**: `onDraw : Event`

#### `draw_cmd_2d` (`category: 'design'`)
First-class atomic 2D `DrawingContext` command node — wire directly on the **Main Program Graph** or inside a **Drawing Sub-Program**!
- **Inputs**: `prev : DrawFlow | DrawCmd`, `data : AnyValue`, `style : Style`
- **Outputs**: `next : DrawFlow`, `draw : DrawCmd`
- **Supported Operations (27)**:
  - **Transform & Stack**: `save`, `restore`, `translate`, `rotate`, `scale`, `clipRect`, `clipCircle`, `setAlpha`, `setComposite` (`source-over | lighter | multiply | screen | overlay`)
  - **Paint & Effects**: `setStyle`, `setGradient`, `setRadialGradient`, `setShadow`, `setLineDash`
  - **Geometry & Text**: `fillRect`, `strokeRect`, `roundRect`, `clearRect`, `drawCircle`, `drawEllipse`, `drawLine`, `drawArc`, `drawPolygon`, `drawBezier`, `drawQuadratic`, `drawPath`, `drawText`
- **Procedural Repeat Loop**: `repeatCountExpr` (0..128 iterations injecting loop index `i` and total `n`), plus `stepXExpr`, `stepYExpr`, `stepAngleExpr`, `stepScaleExpr`.

#### `draw_group_2d` (`category: 'design'`)
2D Hierarchical Transform, Clip, Procedural Repeat & Visual Sub-Program Group node. Double-click to open its embedded `subGraph` right on the Studio canvas!
- **Inputs**: `prev : DrawFlow | DrawCmd`, `cmds : DrawCmd | DrawFlow`, `shapes : DrawShape`, `data : AnyValue`
- **Outputs**: `next : DrawFlow`, `draw : DrawCmd`
- **Properties**: `translateXExpr`, `translateYExpr`, `rotateExpr`, `scaleXExpr`, `scaleYExpr`, `alphaExpr`, `clipEnabled`, `clipWExpr`, `clipHExpr`, `repeatCountExpr`, `stepXExpr`, `stepYExpr`, `stepAngleExpr`, `stepScaleExpr`, `subGraph?: SpecGraph`.

#### `drawing_context` (`category: 'design'`)
Composable low-level `DrawingContext` container supporting **all 3 authoring styles simultaneously**:
1. **Embedded Visual Sub-Program (`subGraph?: SpecGraph`)** — double-click to edit `draw_cmd_2d` / `draw_group_2d` nodes visually (or click `⇄ To Nodes` to convert JSON/script commands via `drawingCommandsToSubGraph`).
2. **Main-Program Wired Commands (`cmds` port)** — wire external `draw_cmd_2d` chains straight into `drawing_context.cmds`.
3. **Structured JSON `commands: DrawCommandDef[]` + `script` mini-DSL**.
- **Inputs**: `cmds : DrawCmd | DrawFlow`, `data : AnyValue`, `shapes : DrawShape`, `style : Style`
- **Outputs**: `draw : DrawCmd`

#### `shape_2d` (`category: 'design'`)
Declarative 2D vector primitive (`rect`, `rounded_rect`, `circle`, `ellipse`, `line`, `polygon`, `star`, `path`, `text`, `bezier`) with reactive expression fields and `{stateVar}` template interpolation.
- **Inputs**: `data : AnyValue`, `style : Style` · **Outputs**: `shape : DrawShape`

---

### 3D WebGL Scene Graph Nodes (6 Kinds)

#### `viewport_3d` (`category: 'view'`)
Hardware-accelerated **WebGL2 / WebGL** 3D viewport (with automatic 2D software-projected fallback), PBR + procedural GLSL pattern shader, ground grid, RGB **XYZ axis gizmo** (`showAxes`), mouse/touch/keyboard orbit, and background-aware `content-visibility: auto` RAF pausing.
- **Inputs**: `parent : VNode`, `scene : Scene3D`, `camera : Camera3D`, `data : AnyValue`, `style : Style`
- **Outputs**: `onOrbit : Event`

#### `transform_3d` (`category: 'design'`)
Hierarchical 3D Transform, Instanced Procedural Array & 3D Assembly Sub-Program node (`evaluateScene3DGraph` composes full 4×4 column-major world matrices through arbitrary nesting depth!). Double-click to edit its embedded `subGraph`.
- **Inputs**: `scene : Scene3D`, `data : AnyValue` · **Outputs**: `scene : Scene3D`
- **Properties**: `posX/Y/ZExpr`, `rotX/Y/ZExpr`, `scaleExpr`, `repeatCountExpr` (0..64 instances with loop index `i` & `n`), `stepPosX/Y/ZExpr`, `stepRotYExpr`, `stepScaleExpr`, `subGraph?: SpecGraph`.

#### `model_3d` (`category: 'design'`)
Procedural 3D mesh or Wavefront `.obj` model node with reactive TRS expressions and optional wired `Material3D` override.
- **Inputs**: `data : AnyValue`, `material : Material3D`, `style : Style` · **Outputs**: `scene : Scene3D`
- **15 Supported Primitives**: `cube`, `sphere`, `torus`, `cylinder`, `cone`, `pyramid`, `plane`, `icosahedron`, **`octahedron`**, **`capsule`**, **`prism`**, **`gear`**, `torus_knot`, `custom_obj`, `gltf_url`.

#### `material_3d` (`category: 'design'`)
Reusable PBR & procedural GLSL shader material node wired into one or more `model_3d.material` ports.
- **Inputs**: `data : AnyValue` · **Outputs**: `material : Material3D`
- **6 Shader Patterns**: `solid`, `checker`, `stripes`, `grid`, `plasma`, `fresnel_glow`, plus `colorHex`, `secondaryColorHex`, `metallic`, `roughness`, `emissiveHex`, `opacity`, `patternScale`, `wireframe`, `doubleSided`.

#### `camera_3d` (`category: 'design'`)
Reactive 3D camera node (`perspective` | `orthographic`) with expression-driven `fovExpr`, `eyeX/Y/ZExpr`, `targetX/Y/ZExpr`, `near`, and `far`.
- **Inputs**: `data : AnyValue` · **Outputs**: `camera : Camera3D`, `scene : Scene3D`

#### `light_3d` (`category: 'design'`)
3D scene light source (`directional`, `point`, `hemisphere`, `ambient`) with `colorHex`, `intensity`, `posX`, `posY`, `posZ`, `castShadows`.

---

## 3. Graphics Expression Math & Loop Functions

All 2D and 3D numeric expression fields evaluate via `evalNumericExpr` (and are checked statically by `validateGraphicsNumericExpr` in `GFX002`):
- **Trigonometry (degrees)**: `sin(deg)`, `cos(deg)`, `tan(deg)` (plus radians: `sinRad(r)`, `cosRad(r)`)
- **Math**: `sqrt(x)`, `abs(x)`, `min(a,b)`, `max(a,b)`, `clamp(v,lo,hi)`, `floor(x)`, `ceil(x)`, `round(x)`, `pow(a,b)`, `^`, `%`, `PI`, `TAU`
- **Loop Variables** (inside any `repeatCountExpr` node or group): `i` (`0..n-1`) and `n` (total count).

---

## 4. Verifier Rules (`GFX001`–`GFX003`)

| Code | Severity | Checked Nodes | Condition |
| :--- | :--- | :--- | :--- |
| `GFX001` | `error` | `canvas_2d`, `shape_2d`, `draw_cmd_2d`, `drawing_context`, `viewport_3d`, `model_3d`, `material_3d`, `light_3d` | Validates canvas/viewport dimensions (`32..4096px` / `64..4096px`) and all hex color fields (`#rgb` / `#rrggbb`). |
| `GFX002` | `error` | `shape_2d`, `draw_cmd_2d`, `draw_group_2d`, `drawing_context` (+ `subGraph`), `model_3d`, `transform_3d`, `camera_3d` | Validates every numeric/trig/loop expression via `validateGraphicsNumericExpr`; verifies `custom_obj` models contain valid `v ` vertices and `f ` faces. |
| `GFX003` | `error` | `viewport_3d`, `model_3d`, `camera_3d`, `material_3d` | Enforces `fovDeg` in `10..150°`, `segments >= 3`, `0 < near < far`, and PBR `metallic`/`roughness` in `[0, 1]`. |

---

## 5. Built-In Presets, Templates & Multi-Target CodeGen

- **Graph Presets (5)**: `canvas_2d_studio`, `draw_ctx_program_studio`, `webgl_3d_studio`, `procedural_3d_assembly`, `hybrid_2d_3d_cad_hud`
- **Item Templates (`Graphics & 3D`)**: `canvas_2d_drawing`, `draw_ctx_node_program`, `drawing_context_custom`, `webgl_3d_scene`, `procedural_3d_scene_graph`, `hybrid_2d_3d_cad`
- **Solution Templates**: `graphics_2d_3d_starter`, `graphics_cad_suite`
- **5-Target CodeGen**: `@leanui/codegen-lean`, `@leanui/codegen-react`, `@leanui/codegen-html`, `@leanui/codegen-uno-reactor`, `@leanui/codegen-ferroui`, plus `@leanui/codegen-diagrams` SVG badges for all 11 graphics node kinds.
