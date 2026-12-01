# Node Reference · Chapter 7: 2D Canvas, DrawingContext & 3D WebGL Primitives

Bottom-up 2D & 3D graphics pipeline starting from atomic draw commands, 3D vertices/triangles, and procedural shader ops up through vector shapes, DrawingContext sub-programs, procedural 3D meshes/materials/transforms, and hardware-accelerated viewports.

<!-- diagram: studio-graphics-2d-3d | Live Studio Snapshot: 2D DrawCmd Node Programs, DrawingContext Sub-Programs & 3D WebGL Scene Assembly -->

---

## Tier 0 · Atomic 2D & 3D Graphics Primitives (3 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `draw_cmd_2d` | `⚛ Atomic` | `prev : DrawFlow`, `data : AnyValue` | `next : DrawFlow`, `draw : DrawCmd` | Lowest-level imperative 2D canvas command (`fillRect`, `strokeRect`, `circle`, `arc`, `line`, `path`, `quadratic`, `bezier`, `polygon`, `text`, `gradient`, `translate`, `rotate`, `scale`, `save`, `restore`, `shadow`, `alpha`, etc. — 27 ops!). Chains directly on the main canvas OR inside sub-programs! |
| `mesh_vertex_3d` | `⚛ Atomic` | `math : MathSignal` | `geo : Geometry3D` | Lowest-level 3D geometry primitive (`vertex`, `triangle`, `quad`, `extrude_ring`, `uv_point`) with `xExpr`, `yExpr`, `zExpr`, UV coordinates, `colorHex`, and `indicesCsv`. Wires into `model_3d.geometry`! |
| `shader_op_3d` | `⚛ Atomic` | `a : Shader3D`, `math : MathSignal` | `shader : Shader3D` | Lowest-level procedural shader graph op (`noise`, `fresnel`, `checker`, `gradient`, `mix_color`, `uv_scroll`, `rim_light`) feeding `material_3d.shader`! |

## Tier 1 · Composite 2D Shapes, DrawingContext & 3D Scene Graph (8 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `draw_group_2d` | `◈ Composite (↗)` | `prev : DrawFlow`, `cmds : DrawCmd`, `data` | `next : DrawFlow`, `draw : DrawCmd` | 2D transform & procedural loop group (`repeatCountExpr` injecting loop index `i` & count `n`) with embedded `subGraph`! |
| `shape_2d` | `◈ Composite` | `data : AnyValue`, `style` | `shape : DrawShape` | Reactive higher-level 2D vector shape (`rect`, `circle`, `ellipse`, `line`, `polygon`, `star`, `path`, `text`). |
| `drawing_context` | `◈ Composite (↗)` | `cmds : DrawCmd`, `data` | `draw : DrawCmd` | Low-level immediate-mode DrawingContext pipeline supporting both structured command arrays and drill-down visual `draw_cmd_2d` sub-programs (`⇄ To Nodes`). |
| `model_3d` | `◈ Composite (↗)` | `geometry : Geometry3D`, `material : Material3D`, `data`, `style` | `scene : Scene3D` | 3D procedural primitive (15 shapes including cube, sphere, torus, cylinder, cone, octahedron, gear, capsule, prism, Wavefront `.obj`) OR custom atomic `mesh_vertex_3d` sub-program (`↗`). |
| `material_3d` | `◈ Composite (↗)` | `shader : Shader3D`, `data` | `material : Material3D` | Reusable PBR & procedural shader material (`colorHex`, `metallic`, `roughness`, `pattern`, `wireframe`) supporting drill-down `shader_op_3d` sub-graphs (`↗`). |
| `transform_3d` | `◈ Composite (↗)` | `scene : Scene3D`, `data` | `scene : Scene3D` | Hierarchical 3D transform & procedural instancing array (`repeatCountExpr`, `stepPosX/Y/ZExpr`, `stepRotYExpr`) with embedded `subGraph`! |
| `camera_3d` | `◈ Composite` | `data : AnyValue` | `camera : Camera3D` | Reactive perspective/orthographic 3D camera (`fovExpr`, `eyeX/Y/ZExpr`, `targetX/Y/ZExpr`, `near`, `far`). |
| `light_3d` | `◈ Composite` | — | `scene : Scene3D` | Scene lighting (`directional`, `point`, `hemisphere`, `ambient`) with hex color & intensity. |

## Tier 2 · Interactive 2D & 3D View Surfaces (2 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `canvas_2d` | `▣ View` | `parent`, `shapes : DrawShape`, `draw : DrawCmd`, `style`, `res` | `onDraw : Event`, `onClick : Event` | Interactive 2D vector & freehand canvas with Pen/Rect/Circle/Line/Eraser toolbar & PNG/SVG export. |
| `viewport_3d` | `▣ View` | `parent`, `scene : Scene3D`, `camera : Camera3D`, `style`, `res` | `onClick : Event` | Hardware-accelerated WebGL 3D scene viewport with orbit controls, auto-rotate, wireframe toggle & PBR shading. |

<!-- diagram: graph-atomic-graphics-pipeline | Bottom-Up Atomic Graphics Graph: MeshVertex3D + ShaderOp3D Composing into Model3D, Material3D & Viewport3D -->
