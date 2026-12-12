# Dual-Mode PDF 1.7 / PDF/A-2b Studio (`📄 PDF`)

LeanUI includes an **Adobe Acrobat Pro / InDesign–class Dual-Mode PDF Studio** built on a **zero-DOM reusable engine** (`packages/core/src/pdf-studio/`). It runs identically in the Browser Studio IDE, Node.js, CLI (`leanui pdf`), and MCP Server (`5` dedicated PDF tools, `130` total).

![LeanUI Dual-Mode PDF Studio — Multi-Page Print WYSIWYG, OCG Layers & 10/10 QED](./assets/tutorials/pdf-studio-wysiwyg.png)

## 1. Key Capabilities

- **Standards-Compliant Binary PDF 1.7 / PDF/A-2b Encoder & Parser (`pdf-codec.ts`)**:
  - Emits real `%PDF-1.7` binaries openable in Adobe Acrobat, macOS Preview, and Chrome with exact byte-offset `xref` tables, `trailer`, `startxref`, and `%%EOF`.
  - Real PDF 1.5 **Optional Content Groups (`/OCProperties` / `/OCGs`)** for layers, **`/Outlines`** for bookmarks, interactive **`/AcroForm`** fields (`/FT /Tx`, `/FT /Btn`, `/FT /Sig`), and **`/Annots`** (URI links, sticky notes, highlights).
  - 100% lossless round-trip import for LeanUI-authored PDFs + fallback text/MediaBox extraction for external third-party `.pdf` files.
- **15 Rich Content, Interactive Form & Print Element Kinds**:
  - Typography (`text_block` with Helvetica / Times-Roman / Courier), Vector Shapes (`rect`, `ellipse`, `line`, Bézier `path`), Data Tables (`table`), Vector Bar Charts (`chart_bar`), PDF/UA Tagged Figures (`image`), Deterministic Vector QR Codes (`barcode_qr`), AcroForm Widgets (`form_text`, `form_checkbox`, `form_signature`), and Review Annotations (`annot_note`, `annot_highlight`, `annot_link`).
- **Non-Destructive Print Production Effects**:
  - Live toggleable Diagonal Watermarks, dynamic `Page {{page}} of {{totalPages}}` Running Headers & Footers, ISO Crop/Bleed Trim Marks, Sequential Bates Numbering, and Redaction Masks.
- **Multi-Page & Cross-Studio Interop**:
  - Add, duplicate, delete, rotate (Portrait/Landscape), merge, and split PDFs, plus direct **Vector Studio → PDF** artboard import (`importVectorDocumentToPdfPage`), and 40-step Undo/Redo with selection & page restoration.

## 2. Dual-Mode Procedural Graph ⇄ WYSIWYG Split (`pdf_split`)

Click **`◫ Graph ⇄ PDF`** in the PDF Studio topbar to view and edit the live **Procedural PDF Node Graph** side-by-side with the multi-page print paper viewport.

![LeanUI Dual-Mode PDF Studio — Procedural Graph ⇄ Multi-Page PDF Split](./assets/tutorials/pdf-studio-graph-split.png)

## 3. Formal Lean 4 Verification (10/10 QED) & Reusable OWL 2 / SHACL Document Ontology

Every PDF document is continuously verified against **10 formal theorems** and analyzed with LeanUI’s reusable **OWL 2 RL / SHACL Ontology Engine** (`pdf:Page`, `pdf:OcgLayer`, `pdf:TypographyBlock`, `pdf:VectorGraphic`, `pdf:AcroFormField`, `pdf:Annotation`, `pdf:Bookmark`):

1. `pdf_page_count_positive` — Positive page count & finite ISO MediaBox (`w > 0 ∧ h > 0`).
2. `pdf_ocg_layer_integrity` — Every element maps to a valid PDF 1.5 OCG layer.
3. `pdf_unique_element_ids` — Global element & layer identifier uniqueness.
4. `pdf_bounds_within_mediabox` — Zero off-page clipping beyond MediaBox + bleed.
5. `pdf_typography_legibility` — Minimum font size ≥ 6pt across all text & tables.
6. `pdf_ua_alt_text_coverage` — 100% PDF/UA-1 alt-text coverage on figures & charts.
7. `pdf_acroform_unique_fields` — Every AcroForm field carries a unique, non-empty `fieldName`.
8. `pdf_bookmark_targets_valid` — Every outline bookmark & internal link resolves to a valid page index.
9. `pdf_xref_binary_soundness` — Emitted binary `.pdf` passes `%PDF-1.7`, `xref`, `startxref`, and `%%EOF` inspection.
10. `pdf_ontology_semantic_consistent` — Zero OWL 2 contradictions & zero SHACL violations.

![LeanUI PDF Studio — Reusable OWL 2 / SHACL Document Ontology & 10/10 Lean 4 Proofs](./assets/tutorials/pdf-studio-ontology-lean4.png)

## 4. CLI & MCP Automation

```bash
# Export verified binary PDF 1.7, SVG page preview, RDF Turtle & sorry-free Lean 4 spec
leanui pdf technical_spec_report \
  --pdf out/spec.pdf \
  --svg out/page1.svg \
  --ttl out/spec.ttl \
  --lean out/spec.lean

# Verify emitted Lean 4 spec directly with the Lean 4.14.0 kernel
lean out/spec.lean
```

**Rule 11 MCP Tools (`5` dedicated tools)**:
- `leanui_pdf_create_or_inspect`
- `leanui_pdf_edit_document`
- `leanui_pdf_verify_and_repair`
- `leanui_pdf_export_binary`
- `leanui_pdf_sync_with_graph`
