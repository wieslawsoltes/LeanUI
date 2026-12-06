# Figma (.fig), Sketch (.sketch), Diagrams & Office OpenXML Export

Beyond the 44 executable source code targets, LeanUI ships zero-dependency, pure-TypeScript binary codecs for **Figma (`.fig`)**, **Sketch (`.sketch`)**, **annotated SVG/PNG/PDF diagrams**, and **Microsoft Office OpenXML (`.docx`, `.xlsx`, `.pptx`)** — working identically in the browser, `@leanui/cli`, and `@leanui/mcp-server`.

<!-- diagram: export-figma-sketch-office | LeanUI Design, Diagram & Document Export — Native Binary .fig/.sketch Codecs, SVG/PNG/PDF Decks & Office OpenXML -->

---

## 1. Native Binary Figma (`.fig`) Import & Export

LeanUI implements the native Figma binary container format (**PKZIP + `canvas.fig` `fig-kiwi` Kiwi-encoded stream**) completely from scratch with zero third-party native dependencies:

- **Direct `.fig` Export**: Click **`Export ▾ → Export Figma (.fig)…`** or run `leanui --preset vector_design_saas_studio --export-fig ./design.fig`.
  - Preserves frames, Auto-Layout stacks (`HORIZONTAL` / `VERTICAL`, gap, padding, sizing modes), typography, corner radii, fills/strokes, drop shadows, vector paths, component sets/variants, and Design Variable Collections (`Light`, `Dark`, `Compact` modes).
  - Supports multi-page export for full `LeanUISolution` projects (one Figma page per LeanUI screen/module).
- **Direct `.fig` Import**: Drag and drop any `.fig` or `.figma.json` file onto LeanUI Studio, or run `leanui --import-figma ./design.fig --out ./spec.leanui.json`.
- **Additional Figma Formats**:
  - **Runnable Figma Plugin Bundle** (`manifest.json` + `code.js`) — paste or import straight into Figma Desktop to recreate layers via the Figma Plugin API.
  - **Figma REST API JSON** (`.figma.json`) — standard `DOCUMENT → CANVAS → FRAME` tree compatible with Figma tooling.
  - **W3C DTCG Design Tokens** (`.tokens.json`) — standard `$value` / `$type` token exchange format.

> [!TIP]
> For a deep dive into the binary `fig-kiwi` wire layout, Kiwi schema chunks, and round-trip fidelity rules, see **[Figma & Sketch File Formats Guide](../guide-figma-and-sketch-file-formats.md)** and **[Vector Design & Figma Export Reference](../24-vector-design-heuristics-and-figma-export-reference.md)**.

---

## 2. Native Binary Sketch (`.sketch`) Import & Export

LeanUI reads and writes genuine **Sketch v146 PKZIP archives** (`document.json`, `meta.json`, `user.json`, and `pages/<uuid>.json`):

- **Direct `.sketch` Export**: Click **`Export ▾ → Export Sketch (.sketch)…`** or run `leanui --preset vector_design_saas_studio --export-sketch ./design.sketch`.
  - Maps LeanUI artboards, layers, symbols (`symbolMaster` / `symbolInstance`), shared text/layer styles, color swatches, Smart Layout groups, and multi-screen Solutions into native Sketch pages.
- **Direct `.sketch` Import**: Open any `.sketch` archive or `.sketch.json` bundle in Studio or via CLI (`--import-sketch`).
- **One-Command Cross-Tool Conversion (`.fig` ↔ `.sketch` ↔ 44 Code Targets)**:

```bash
# Convert a Figma .fig file into BOTH a native Sketch .sketch archive AND SwiftUI + React + WinUI 3 code!
leanui --import-figma ./handoff.fig \
  --export-sketch ./handoff.sketch \
  --targets swiftui,react,winui \
  --export-dir ./generated-apps

# Convert a Sketch .sketch file into a native Figma .fig file AND Android Kotlin + Flutter + .NET MAUI code
leanui --import-sketch ./legacy-ui.sketch \
  --export-fig ./migrated.fig \
  --targets android_kotlin,maui \
  --export-dir ./migrated-apps
```

---

## 3. Annotated Visual Diagram Export (SVG / PNG / Multi-Page PDF)

Every LeanUI graph and Solution can be exported as publication-grade diagrams with automatic numbered callouts and Light/Dark theme support:

| Mode (`--svg-mode`) | What It Renders |
| :--- | :--- |
| `graph` | Complete verified node-graph with typed ports, Bezier/orthogonal wires, and optional live runtime values (`stateCapture: 'current'`). |
| `timeline` | State transition storyboard (`#0 → #1 → #2 → …`) highlighting exact state diffs and invariant proof status at each step. |
| `appflow` | Macro multi-screen Solution architecture showing modules, shared ViewModels, and cross-module WorkflowLinks. |
| `explode` | 4-plane 3D CAD exploded assembly separating `L0 State/Proofs`, `L1 Logic`, `L2 Design Tokens`, and `L3 Live UI`. |
| `orbit3d` | 3D isometric stacked timeline with animated state-mutation flow arcs. |

```bash
# Export annotated Light and Dark SVGs via CLI
leanui --preset counter --svg-dir ./diagrams --svg-mode graph --theme light --annotate
leanui --preset counter --svg-dir ./diagrams-dark --svg-mode explode --theme dark --annotate
```

In Studio, **`Export ▾ → Export Diagram (SVG / PNG / PDF)…`** also supports exporting **Complete Multi-Page PDF Decks** combining overview, live state, timeline, and CAD explode views into one PDF document.

---

## 4. Zero-Dependency Office OpenXML & Vector PDF Export

Graphs built with LeanUI's Reporting, Provable Forms, Rich Text Document, and Office Suite nodes export directly to real binary office documents with zero external libraries:

| Format | Extension | Highlights |
| :--- | :--- | :--- |
| **Microsoft Word (OOXML)** | `.docx` | Styled sections, headings, inline runs, tables, callouts, conditional clauses, headers/footers. |
| **Microsoft Excel (OOXML)** | `.xlsx` | Multi-sheet workbooks with typed cells, column widths, formatting, and live `=SUM(...)` / formula cells. |
| **Microsoft PowerPoint (OOXML)** | `.pptx` | Slide decks with titles, structured body blocks, tables, and embedded vector graphics. |
| **Vector PDF** | `.pdf` | Pure vector PDF 1.4 writer with crisp typography, tables, banded report sections, and inline charts. |
| **Clickable HTML Prototype** | `.html` | Single-file multi-screen interactive prototype (`--prototype ./demo.html`) with live routing & shared state. |

See **[Reporting, Forms & Office OpenXML Guide](../guide-reporting-forms-and-office.md)** for full authoring tutorials.
