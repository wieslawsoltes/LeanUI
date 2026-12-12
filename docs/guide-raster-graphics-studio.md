# Dual-Mode Raster Graphics Studio (Photoshop / Corel ⇄ Graph + Lean 4 Verified)

LeanUI includes a **fully reusable, zero-DOM Adobe Photoshop & Corel PHOTO-PAINT-class Raster Graphics Studio** (`@leanui/core/raster-studio`) that runs identically in the **Studio IDE**, **Node.js / CLI**, and **MCP Server (4 dedicated tools)**. Every multi-layer raster composition is simultaneously editable in **direct WYSIWYG pixel mode** (14 tools, 10 pressure-sensitive brush tips, 16 blend modes, 12 live Smart Filters & Adjustment Layers, soft feathered Layer Masks, marching-ants selections, live 256-bin RGB Histogram) and **procedural Visual Node Graph mode** (`SpecGraph`), continuously verified by **10 formal Lean 4 pixel & compositing theorems**.

---

## Architecture Overview

```mermaid
flowchart LR
  WYSIWYG["WYSIWYG Pixel Canvas<br/>14 Tools · 10 Brushes · Marching Ants · Live RGB Histogram"] <-->|"Immutable RasterDocument<br/>(40-Step Undo/Redo)"| Core["@leanui/core/raster-studio<br/>Zero-DOM Reusable RGBA Engine"]
  Graph["LeanUI Visual Node Graph<br/>SpecGraph (Canvas State, Layer Chain, Smart Filters, Invariant)"] <-->|"100% Lossless Bidirectional Sync<br/>rasterDocumentToSpecGraph ↔ specGraphToRasterDocument"| Core
  Core --> Comp["16-Mode Software Compositor<br/>Separable + HSL Blends · Soft Alpha & Clipping Masks"]
  Core --> Fx["12 Live Non-Destructive Smart Filters<br/>Levels · Curves · Hue/Sat · Blur · Unsharp · Vignette · CA"]
  Core --> Lean["Lean 4 Raster Verifier<br/>10 Formal Theorems + Auto-Repair + Sorry-Free .lean"]
  Core --> PNG["Pure-TS Lossless Binary PNG Encoder<br/>+ CLI (leanui raster) + 4 MCP Tools"]
```

---

## Live Studio Captures

### 1. WYSIWYG Pixel Canvas, 14-Tool Rail, Live 256-Bin RGB Histogram & Layers

![Raster Graphics Studio WYSIWYG Pixel Canvas, 14 Tools and Live RGB Histogram](assets/tutorials/raster-studio-wysiwyg-brush.png)

### 2. Side-by-Side Procedural Node Graph ⇄ WYSIWYG Raster Split (`Verified 0 err`)

![Side-by-Side Procedural Node Graph and WYSIWYG Raster Split](assets/tutorials/raster-studio-graph-split.png)

### 3. Lean 4 Formal Raster Verification (10/10 QED) & Alpine Sunset Color Grade

![Lean 4 Formal Raster Verification 10/10 QED and Live Smart Filters](assets/tutorials/raster-studio-lean4-filters.png)

---

## Complete 14-Tool Photoshop / Corel PHOTO-PAINT Rail

| Key | Tool | Interactive Capabilities |
| :--- | :--- | :--- |
| **`V`** | **Move Layer** | Drag the active pixel or procedural layer non-destructively across the canvas (`transform.tx`, `ty`). |
| **`M`** | **Rectangular Marquee** | Drag to create feathered marching-ants rectangular selections. |
| **`E`** | **Elliptical Marquee** | Drag to create feathered elliptical selections. |
| **`L`** | **Freehand Lasso** | Draw arbitrary polygonal marching-ants selection paths. |
| **`W`** | **Magic Wand** | Click any pixel to run contiguous tolerance-based flood-fill selection on the live composited buffer. |
| **`C`** | **Non-Destructive Crop** | Drag a crop frame to reframe the canvas non-destructively (reversible via `Ctrl+Z`). |
| **`B`** | **Pressure-Sensitive Brush** | Paint live strokes with 8 selectable tips (`soft_round`, `hard_round`, `airbrush`, `calligraphy`, `chalk`, `smudge`, `dodge`, `burn`). |
| **`X`** | **Eraser** | Non-destructively erase alpha on the active pixel layer with adjustable size & hardness. |
| **`G`** | **Bucket Fill** | Fill the active layer (or active selection region) with the Foreground color. |
| **`D`** | **Linear Gradient** | Drag start → end to paint a smooth Foreground → Background linear gradient fill. |
| **`S`** | **Clone Stamp** | Sample and retouch pixel regions non-destructively across the active layer. |
| **`O`** | **Dodge / Burn** | Lighten (`Dodge`) or hold `Alt` to darken (`Burn`) exposure selectively. |
| **`I`** | **Eyedropper** | Sample the exact composited RGBA `#hex` color under the cursor into the Foreground swatch. |
| **`H`** | **Hand Pan** | Pan the zoomed viewport smoothly alongside `−`, `%`, `+`, and `Fit` controls. |

---

## 16 Blend Modes & 12 Live Non-Destructive Smart Filters

- **16 Photoshop / Corel Blend Modes**: `normal`, `multiply`, `screen`, `overlay`, `darken`, `lighten`, `color_dodge`, `color_burn`, `hard_light`, `soft_light`, `difference`, `exclusion`, plus non-separable HSL **`hue`**, **`saturation`**, **`color`**, and **`luminosity`**.
- **12 Live Smart Filters & Adjustment Layers**:
  1. `brightness_contrast` · 2. `hue_saturation` (RGB↔HSL) · 3. `levels` (Black / Gamma / White LUT) · 4. `curves` (S-curve tonal contrast) · 5. `color_balance` (RGB shifts) · 6. `gaussian_blur` (separable O(W·H) kernel) · 7. `unsharp_mask` · 8. `vignette` · 9. `chromatic_aberration` · 10. `posterize` · 11. `grayscale_bw` (Rec.709) · 12. `sepia_tone`.

---

## All 10 Formal Lean 4 Raster & Compositing Theorems

| # | Theorem ID | Formal Mathematical Property |
| :--- | :--- | :--- |
| 1 | `raster_dag_acyclic` | `∀ i ≠ j, layerId(i) ≠ layerId(j) ∧ CompositeOrder = StrictLinearDAG` |
| 2 | `canvas_dimensions_valid` | `1 ≤ W ≤ 8192 ∧ 1 ≤ H ≤ 8192 ∧ DPI ≥ 72` (proved via `by decide` in `.lean`) |
| 3 | `rgba_channels_clamped` | `∀ (x,y), R,G,B,A ∈ [0, 255] ∧ |buf| = 4·W·H` |
| 4 | `blend_alpha_bounded` | `∀ L ∈ Layers, α(L) ∈ [0, 1] ∧ ∀ s ∈ Strokes(L), α(s), flow(s) ∈ [0, 1]` |
| 5 | `filter_stack_terminates` | `∀ L ∈ Layers, |filters(L)| ≤ 16 ∧ ∀ f ∈ filters(L), radius(f) ≤ 64` |
| 6 | `selection_bounds_safe` | `sel ≠ none → (Wₛ > 0 ∧ Hₛ > 0 ∧ Rect(sel) ∩ Canvas ≠ ∅)` |
| 7 | `clipping_mask_base_valid` | `∀ Lᵢ with clipMask(Lᵢ), ∃ j < i, BasePixelLayer(Lⱼ)` |
| 8 | `histogram_exposure_balanced` | `HasArtwork → (ShadowClip% + HighlightClip% < 88%)` |
| 9 | `color_depth_and_profile_valid` | `Profile ∈ {sRGB, Display-P3, Linear-RGB} ∧ BitDepth ∈ {8, 16}` |
| 10 | `stroke_coordinates_finite` | `∀ s ∈ Strokes, size(s) > 0 ∧ ∀ p ∈ s.points, isFinite(p.x, p.y) ∧ p.pressure ∈ [0, 1]` |

---

## Reusable Engine, CLI & 4 MCP Tools (119 Total)

### Programmatic TypeScript API (`@leanui/core`)

```ts
import {
  createRasterDocumentFromTemplate,
  addFilterToLayer,
  compositeRasterDocument,
  verifyRasterDocument,
  encodeRgbaToPng,
  rasterDocumentToSpecGraph
} from '@leanui/core';

let doc = createRasterDocumentFromTemplate('sunset_landscape_grade');
doc = addFilterToLayer(doc, doc.activeLayerId, 'unsharp_mask', { amount: 1, secondary: 0.7 });

const buf = compositeRasterDocument(doc);
const report = verifyRasterDocument(doc, buf); // 10/10 QED + sorry-free Lean 4 spec
const pngBytes = encodeRgbaToPng(buf);         // Spec-compliant binary PNG
const graph = rasterDocumentToSpecGraph(doc);  // Live LeanUI SpecGraph DAG
```

### Terminal CLI (`leanui raster`)

```bash
# Composite, verify 10/10 Lean 4 proofs, encode lossless binary PNG & emit .lean spec
leanui raster studio_portrait_comp --png out/studio.png --lean out/studio.lean

# Run deterministic Auto-Repair and emit JSON report for CI
leanui raster sunset_landscape_grade --repair --json
```

### Rule 11 MCP Tools (4 Dedicated Tools · 119 Total)

- `leanui_raster_create_or_load` — Load any of 4 verified raster templates (`studio_portrait_comp`, `sunset_landscape_grade`, `cyber_poster_fx`, `blank_canvas`) or sync from the active `SpecGraph`.
- `leanui_raster_paint_and_filter` — Add pixel/adjustment layers, paint pressure-sensitive strokes, switch any of 16 blend modes, toggle soft layer masks, stack any of 12 live Smart Filters, or sync back to `SpecGraph`.
- `leanui_raster_verify_lean4` — Verify all 10 formal Lean 4 raster theorems, optionally run 1-click Auto-Repair, and return the sorry-free `.lean` spec + live histogram metrics.
- `leanui_raster_export_png` — Composite the document into RGBA, encode a spec-compliant lossless PNG binary (`89 50 4e 47 0d 0a 1a 0a`), and return PNG bytes/base64 + SpecGraph stats.
