# Dual-Mode Vector Graphics Studio (WYSIWYG ⇄ Graph + Lean 4 Verified)

LeanUI ships a **fully reusable, zero-DOM Adobe Illustrator & CorelDRAW-class Vector Graphics Studio** (`@leanui/core/vector-studio`) that runs identically in the **Studio IDE**, **Node.js / CLI**, and **MCP Server (4 dedicated tools)**. Every vector artwork is simultaneously editable in **direct WYSIWYG mode** (12 drawing tools, cubic Bézier anchor & G¹ tangent handles, live Boolean Pathfinder, layers & clip masks, 9 non-destructive modifiers) and **procedural Visual Node Graph mode** (`SpecGraph`), continuously verified by **10 formal Lean 4 geometric & accessibility theorems**.

---

## Architecture Overview

```mermaid
flowchart LR
  WYSIWYG["WYSIWYG Artboard<br/>12 Tools · Bézier Handles · Live Selection"] <-->|"Immutable VectorDocument<br/>(Undo/Redo Stack)"| Core["@leanui/core/vector-studio<br/>Zero-DOM Reusable Engine"]
  Graph["LeanUI Visual Node Graph<br/>SpecGraph (Layers, Shapes, Booleans, Modifiers)"] <-->|"100% Lossless Bidirectional Sync<br/>vectorDocumentToSpecGraph ↔ specGraphToVectorDocument"| Core
  Core --> Mod["9 Live Non-Destructive Modifiers<br/>Offset · Round · ZigZag · Pucker · Mirror · Arrays · Shadow · Blur"]
  Core --> Bool["Live 2D Boolean Pathfinder<br/>Union · Subtract · Intersect · Exclude"]
  Core --> Lean["Lean 4 Geometry Verifier<br/>10 Formal Theorems + Auto-Repair + Sorry-Free .lean"]
  Core --> SVG["Publication-Grade SVG 1.1 Exporter<br/>+ CLI (leanui vector) + 4 MCP Tools"]
```

---

## Live Studio Captures

### 1. WYSIWYG Artboard, 12-Tool Rail & G¹ Cubic Bézier Handles

![Vector Graphics Studio WYSIWYG Artboard & Cubic Bézier Direct Selection](assets/tutorials/vector-studio-wysiwyg-bezier.png)

### 2. Side-by-Side Procedural Node Graph ⇄ WYSIWYG Vector Split

![Side-by-Side Procedural Node Graph and WYSIWYG Vector Split](assets/tutorials/vector-studio-graph-split.png)

### 3. Lean 4 Formal Geometric Verification (10/10 QED) & Non-Destructive Modifiers

![Lean 4 Formal Vector Verification 10/10 QED and Sorry-Free Spec](assets/tutorials/vector-studio-lean4-modifiers.png)

---

## Complete 12-Tool Illustrator / CorelDRAW Rail

| Key | Tool | Interactive Capabilities |
| :--- | :--- | :--- |
| **`V`** | **Select & Transform** | Click or `Shift+Click` multi-select shapes, drag to move, drag 8 bounding-box resize handles, or drag the top rotation knob. |
| **`A`** | **Direct Selection / Bézier Node** | Inspect & drag cubic Bézier anchors (square = corner, circle = smooth/symmetric) and cyan tangent handles with automatic G¹ collinearity coupling. |
| **`P`** | **Cubic Bézier Pen** | Click on the artboard to place smooth Bézier vertices; click the starting anchor to close a filled path or double-click to finish an open stroke. |
| **`M`** | **Rectangle** | Drag-to-draw parametric rounded rectangles with live Corner Radius control. |
| **`L`** | **Ellipse** | Drag-to-draw parametric ellipses (`rx`, `ry`) converted to exact κ = 0.55228475 cubic Béziers. |
| **`Y`** | **Polygon** | Drag-to-draw regular N-sided polygons (`sides = 3..24`). |
| **`S`** | **Star** | Drag-to-draw parametric stars with live Points, Outer Radius, and Inner Radius sliders. |
| **`\`** | **Line** | Drag-to-draw vector line segments. |
| **`T`** | **Typography** | Click anywhere to place WCAG-checked vector text (`fontSize`, `fontWeight`, `letterSpacing`, `textAnchor`). |
| **`K`** | **Knife** | Click any shape or path to convert to curves and split/insert a smooth Bézier vertex. |
| **`I`** | **Eyedropper** | Sample Fill (Solid / Linear Gradient / Radial Gradient), Stroke, Opacity, and Blend Mode from any shape onto the current selection. |
| **`H`** | **Hand Pan** | Pan the artboard viewport smoothly alongside zoom (`−`, `100%`, `+`, `Fit`) and Grid/Snap toggles. |

> **CorelDRAW `Ctrl+Q` / `Cmd+Q` Convert to Curves**: Convert any parametric Rectangle, Ellipse, Polygon, Star, or Live Boolean into editable cubic Bézier curves in one keystroke while preserving all non-destructive modifiers and styling.

---

## 9 Live Non-Destructive Procedural Modifiers

Every shape carries an ordered, toggleable `modifiers: VectorModifier[]` stack evaluated dynamically without mutating the source geometry:

1. **`round_corners`** — Live corner filleting on polygons, stars, rectangles, and Bézier paths.
2. **`offset_path`** — Outward/inward contour expansion/contraction along vertex normals.
3. **`zig_zag`** — Procedural sawtooth or smooth sinusoidal edge modulation (`amount`, `count`, `smooth`).
4. **`pucker_bloat`** — Illustrator-style radial pucker (`amount < 0`) and bloat (`amount > 0`) curvature distortion.
5. **`mirror_symmetry`** — Live `x`, `y`, or `both` quadrant symmetry cloning.
6. **`linear_array`** — Parametric multi-instance grid/row duplication (`count`, `dx`, `dy`).
7. **`radial_array`** — Rotational polar cloning around a pivot (ideal for mechanical bolt patterns and ornaments).
8. **`drop_shadow`** — Live SVG `<feDropShadow>` filter specification (`dx`, `dy`, `amount`, `color`, `opacity`).
9. **`gaussian_blur`** — Live SVG `<feGaussianBlur>` filter (`stdDeviation`).

---

## Live Non-Destructive Boolean Pathfinder

Select two or more shapes and click **`∪ Union`**, **`− Subtract`**, **`∩ Intersect`**, or **`⊕ Exclude`**. Unlike destructive flatten operations, LeanUI creates a live **`boolean_op` DAG node** referencing the source `operandIds` — so you can still tweak operand sizes, switch `subtract` ↔ `intersect`, or view the dependency wires live in **`◫ Graph ⇄ Vector`** split mode.

---

## All 10 Formal Lean 4 Geometric & Accessibility Theorems

Every edit is checked continuously by `verifyVectorDocument(doc)` and compiled into a **sorry-free Lean 4 specification** (`generateVectorLean4Spec`):

| # | Theorem ID | Formal Mathematical Property |
| :--- | :--- | :--- |
| 1 | `vector_dag_acyclic` | `∀ v ∈ Nodes, v ∉ Reachable⁺(v)` — Strict acyclic procedural DAG (no Boolean/Symbol cycles). |
| 2 | `bezier_anchors_finite` | `∀ p ∈ Anchors ∪ Handles, isFinite(p.x) ∧ isFinite(p.y)` — Zero `NaN` or `±∞` coordinates. |
| 3 | `smooth_tangent_collinear` | `∀ a ∈ SmoothAnchors, (h_in − a) × (h_out − a) = 0 ∧ (h_in − a)·(h_out − a) < 0` — G¹ continuity. |
| 4 | `closed_contours_nonzero_area` | `∀ C ∈ ClosedContours, |½ ∑ (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ)| > 0` — Positive Shoelace enclosed area. |
| 5 | `affine_transforms_invertible` | `∀ n ∈ Nodes, det(Mₙ) = a·d − b·c ≠ 0` — Strictly invertible 2D affine transforms (proved via `by decide` in `.lean`). |
| 6 | `artboard_bounds_safe` | `∀ v ∈ VisibleShapes, BBox(v) ∩ Artboard(W, H, bleed) ≠ ∅` — No lost off-artboard artwork. |
| 7 | `boolean_operands_valid` | `∀ b ∈ BooleanOps, |operands(b)| ≥ 2 ∧ operands(b) ⊆ Nodes \ {b}` — Closed Boolean arity. |
| 8 | `modifier_stack_bounded` | `∀ n ∈ Nodes, |modifiers(n)| ≤ 16 ∧ ExpansionFactor(n) ≤ 64` — Guaranteed O(1) termination. |
| 9 | `wcag_color_contrast` | `∀ t ∈ VisibleText, Contrast(fill(t), surface(t)) ≥ 3.0` — Readable vector typography. |
| 10 | `layer_references_closed` | `∀ n ∈ Nodes, layer(n) ∈ Layers ∧ ∀ l ∈ Layers, clipMask(l) ∈ Nodes ∪ {⊥}` — Referential closure. |

Click **`✨ Auto-Repair`** (`autoRepairVectorDocument`) at any time to deterministically repair singular transforms, broken G¹ smooth tangents, off-artboard shapes, orphan layer/clip-mask references, unbounded arrays, or low-contrast text back to **10/10 QED**.

---

## Reusable TypeScript Engine, CLI & MCP Parity

### Programmatic TypeScript API (`@leanui/core`)

```ts
import {
  createVectorDocumentFromTemplate,
  addModifierToNode,
  verifyVectorDocument,
  renderVectorDocumentToSvg,
  vectorDocumentToSpecGraph
} from '@leanui/core';

let doc = createVectorDocumentFromTemplate('emblem_badge');
doc = addModifierToNode(doc, 'emblem_center_star', 'round_corners', { amount: 5 });

const report = verifyVectorDocument(doc); // 10/10 QED + sorry-free Lean 4 spec
const svg = renderVectorDocumentToSvg(doc); // Standalone SVG 1.1
const graph = vectorDocumentToSpecGraph(doc); // Live LeanUI SpecGraph DAG
```

### Terminal CLI (`leanui vector`)

```bash
# Verify, render SVG 1.1, and emit a sorry-free Lean 4 specification
leanui vector emblem_badge --svg out/emblem.svg --lean out/emblem.lean

# Run deterministic Auto-Repair and emit JSON report for CI pipelines
leanui vector technical_diagram --repair --json
```

### Rule 11 MCP Tools (4 Dedicated Tools · 115 Total)

- `leanui_vector_create_or_load` — Load any of the 4 verified templates (`emblem_badge`, `ui_icon_pack`, `technical_diagram`, `blank_artboard`) or import directly from the active `SpecGraph`.
- `leanui_vector_edit_and_modify` — Non-destructively add shapes, stack any of the 9 modifiers, create live Boolean Pathfinder operations, convert shapes to cubic Bézier curves, or sync the procedural Vector DAG back to `SpecGraph`.
- `leanui_vector_verify_lean4` — Verify all 10 Lean 4 geometric theorems, optionally run 1-click Auto-Repair, and return the sorry-free `.lean` specification.
- `leanui_vector_export_svg` — Compile standalone SVG 1.1 with evaluated bounding boxes and bidirectional `SpecGraph` projection stats.
