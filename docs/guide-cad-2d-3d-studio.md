# 2D & 3D AutoCAD Studio (DXF / Binary DWG ⇄ Graph + Lean 4 Verified)

LeanUI ships a **fully reusable, zero-DOM AutoCAD-class 2D & 3D CAD engine** (`@leanui/core/cad-studio`) with full **ASCII DXF (R12–R2018 / AC1032)** and **Binary AutoCAD DWG (AC1015–AC1032)** support, **destructive AutoCAD editing commands**, **3D B-Rep solid modeling**, **bidirectional Procedural Graph ⇄ CAD split mode**, **OWL 2 / SHACL Semantic Ontology integration**, and **10 formal Lean 4 theorems**.

---

## Architecture Overview

```mermaid
flowchart LR
  WYSIWYG["2D/3D AutoCAD Viewport<br/>16 Tools · 3D Orbit · OSNAP · Command Line"] <-->|"Immutable CadDocument<br/>(Destructive Ops + 40-Step Undo)"| Core["@leanui/core/cad-studio<br/>Zero-DOM 2D/3D B-Rep Engine"]
  Graph["LeanUI Visual Node Graph<br/>SpecGraph (CAD Entities, CSG, partOf, Invariant)"] <-->|"100% Lossless Bidirectional Sync<br/>cadDocumentToSpecGraph ↔ specGraphToCadDocument"| Core
  Core --> Interop["Full DXF & Binary DWG Codecs<br/>ASCII DXF (HEADER/TABLES/BLOCKS/3DFACE) + Binary DWG (AC1032 + CRC32)"]
  Core --> Onto["Reusable OWL 2 / SHACL Ontology Engine<br/>@leanui/core/ontology (CAD KG + Core SpecGraph)"]
  Core --> Lean["Lean 4 Formal CAD + OWL Verifier<br/>10 Theorems + Positive 3D Volume + Sorry-Free .lean"]
```

---

## Live Studio Captures

### 1. 3D Shaded B-Rep Viewport, 16 AutoCAD Tools, OSNAP & Command Line

![2D and 3D AutoCAD Studio Shaded CNC Bearing Bracket](assets/tutorials/cad-studio-3d-wysiwyg.png)

### 2. Side-by-Side Procedural Node Graph ⇄ 2D/3D CAD Split (`Verified 0 err`)

![Side-by-Side Procedural Node Graph and 2D/3D CAD Split](assets/tutorials/cad-studio-graph-split.png)

### 3. Reusable OWL 2 / SHACL Ontology Analysis & Lean 4 Proofs (10/10 QED)

![Reusable OWL 2 Ontology Engine and 10/10 Lean 4 CAD Verification](assets/tutorials/cad-studio-ontology-lean4.png)

---

## AutoCAD Tools, Destructive Operations & Command Line

- **2D Entities**: `LINE`, `LWPOLYLINE`, `CIRCLE`, `ARC`, `RECT`, `SPLINE`, `TEXT`, `DIMENSION` (linear & radial/diameter), and reusable `BLOCK` / `INSERT` references.
- **3D B-Rep Solids**: `BOX`, `CYLINDER`, `SPHERE`, `CONE`, `TORUS`, `EXTRUDE` (with taper angle), `REVOLVE` (lathe), and `CSG BOOLEAN 3D` (`union`, `subtract`, `intersect`), with exact signed-tetrahedron 3D volume (`mm³`) and surface area (`mm²`).
- **Destructive AutoCAD Editing**: `TRIM`, `FILLET`, `OFFSET`, `EXPLODE` (decomposes rects/polylines/blocks into atomic `LINE` entities), `EXTRUDE` (converts 2D sketch to 3D solid), and `ERASE` — available via the 16-tool vertical rail, `◈ Props`, and the live **`Command:`** bar.
- **Projections & Render Styles**: `3D Iso`, `3D Persp`, `Top 2D`, `Front`, `Right` × `Shaded+Edges`, `Shaded`, `Wireframe`, `Hidden Line`, `X-Ray` + live mouse-drag 3D Orbit and OSNAP (`END`, `MID`, `CEN`, `GRID`, `ORTHO`).

---

## Full DXF (R12–R2018) & Binary DWG (AC1015–AC1032) File Format Support

- **ASCII DXF (`exportCadToDxf`, `importDxfToCad`)**: Full `HEADER` (`$ACADVER`, `$INSUNITS`, `$EXTMIN`/`$EXTMAX`), `TABLES` (`LTYPE`, `LAYER` with ACI 1–255 colors, flags, linetypes & lineweights), `BLOCKS` (`BLOCK`/`ENDBLK`), and `ENTITIES` (including triangulated `3DFACE` meshes for every 3D solid!).
- **Binary DWG (`exportCadToDwg`, `importDwgToCad`, `inspectDwgHeader`)**: Emits & parses real AutoCAD `AC1032` (2018–2026) through `AC1015` (R2000) binary headers, 6 standard section directory locators (`AcDb:Header`, `AcDb:Classes`, `AcDb:Handles`, `AcDb:Objects`, `AcDb:AuxHeader`, `AcDb:Preview`), binary object stream, and IEEE CRC-32 checksum verification!

---

## All 10 Formal Lean 4 CAD + OWL Theorems

1. `cad_dag_acyclic` · 2. `coordinates_finite_3d` · 3. `manifold_solids_positive_volume` · 4. `layer_table_closed` · 5. `block_references_resolved` · 6. `dimensions_tolerances_consistent` · 7. `dxf_dwg_roundtrip_safe` · 8. `sketch_segments_nondegenerate` · 9. `ontology_consistent` · 10. `shacl_semantic_constraints_pass`.

---

## CLI & MCP Parity

```bash
# Export verified DXF, Binary DWG (AC1032), RDF Turtle Ontology & sorry-free Lean 4 spec
leanui cad mechanical_bracket_3d --dxf out/bracket.dxf --dwg out/bracket.dwg --ttl out/bracket.ttl --lean out/bracket.lean
```

- **MCP Tools**: `leanui_cad_create_or_load`, `leanui_cad_command_and_edit`, `leanui_cad_dxf_dwg_interop`, `leanui_cad_verify_lean4`.
