# Tutorial: Composable Rich Text Documents, WYSIWYG Editing & Multi-Format Export

This step-by-step guide walks you through composing complex **Rich Text Documents** from common typed primitives, binding live ViewModel data and Collections into tables and callouts, editing directly in the accessible WYSIWYG toolbar, exporting to **HTML5**, **Markdown**, **Word (`.doc`)**, **JSON AST**, and **Print/PDF**, and generating code across all 5 LeanUI targets.

---

## 1. Quick Start — Explore the 2 Built-In Document Presets

1. In the Studio toolbar **Preset selector**, open either:
   - **`Rich Text Document Studio & WYSIWYG Editor`** (`rich_doc_editor`) — an editable Architecture RFC combining a 2-column executive summary (`doc_section`), interactive checklist (`doc_paragraph`), milestone table (`doc_table`), verification callout (`doc_callout`), Lean 4 code snippet (`doc_paragraph`), and live metadata inputs (`docTitle`, `authorName`, `revision`).
   - **`Dynamic Proposal & Invoice Document Builder`** (`contract_report_builder`) — an A4 executive commercial proposal driven by live ViewModel state (`clientName`, `seats`, `seatPrice`, `discountPct`), computed pricing (`grossTotal`, `netTotal`), invariant `DiscountMax50`, and a `doc_table` wired directly to a `Collection` (`LineItems`).
2. Or scaffold a full multi-project publishing solution via **Solution Hub → New from Template**:
   - **`Rich Text Document & WYSIWYG Publishing Starter`** (`rich_doc_starter`)
   - **`Enterprise Document Publishing & Report Suite`** (`enterprise_doc_publishing_suite`) — 3 projects, 6 modules, Flow navigation links, and 2 Scratchpad comparison boards.

---

## 2. Building Complex Documents from Common Primitives

Every rich document in LeanUI is composed from **5 typed node primitives** under **Rich Text Documents & Primitives** in the Palette:

### Step 1 — Create the `Rich Doc` (`rich_document`) Surface
1. Drag **`Rich Doc`** from the Palette and wire `Container.children → RichDoc.parent`.
2. In the **Inspector**, choose:
   - **Document Title**, **Subtitle**, and **Author** (all support reactive `{stateVar}` interpolation!).
   - **Theme**: `editorial` (serif typography), `technical`, `minimal`, or `executive` (blue top rule).
   - **Page Size**: `fluid`, `a4`, or `letter`.
   - Toggle **Editable**, **Toolbar**, **Outline TOC**, **Word Count**, and **Export Bar**.

### Step 2 — Wire Composable Block Primitives (`DocBlock` Port)
Wire any combination of these primitive nodes into `RichDocument.blocks` (or nest them inside `DocSection.children`!):
- **`Doc Section` (`doc_section`)**: Headings `H1–H6`, rich Markdown body (`**bold**`, `*italic*`, `` `code` ``, `[link](url)`), multi-column layouts (`1`, `2`, or `3` columns), and optional **Page Break Before**.
- **`Paragraph` (`doc_paragraph`)**: Supports 10 block kinds — `paragraph`, `blockquote`, `bullet_list`, `numbered_list`, `checklist`, `code`, `callout`, `divider`, `toc`, and `page_break` — plus bold/italic/underline marks and safe links.
- **`Doc Table` (`doc_table`)**: Define static headers/rows OR wire a `Collection`, `DataSource`, or `DataQuery` directly into `DocTable.rows` for live data-driven tables!
- **`Callout` (`doc_callout`)**: Styled `info`, `tip`, `warning`, `danger`, `quote`, `figure`, and `signature` blocks with citations and captions.

### Step 3 — Bind Reactive ViewModel State & Collections
1. Wire any `State`, `Computed`, or `Predicate` node to a document primitive's `data` port.
2. Reference variables inside titles, headings, paragraphs, table cells, or callouts using `{variableName}` or `{expr}` (e.g. `Gross: ${grossTotal} · Net: ${netTotal}`).
3. Verifier rule **`DOC003`** statically checks every `{expr}` placeholder and blocks unsafe `javascript:` / `data:text/html` links.

---

## 3. Live WYSIWYG Editing, Markdown Mode & Export

Inside **Live Preview** (with **Toolbar** and **Editable** enabled):
- **Accessible Formatting Toolbar (`role="toolbar"`)**:
  - Navigate controls with `Tab` into the toolbar and `ArrowLeft`/`ArrowRight`/`Home`/`End` across button groups.
  - Toggle inline marks (**B**, **I**, **U**, **S**) and text alignment (**Left / Center / Right**).
  - One-click insert **+ H2**, **+ List**, **+ Check**, **+ Table**, **+ Note**, **+ Code**, or **— Divider**.
  - Switch seamlessly between **WYSIWYG** and **Markdown** source editing while tracking real-time **word count**, **character count**, and **estimated reading time**.
  - Check off interactive checklist items directly inside the rendered document.
- **Multi-Format Export Bar**:
  - **Copy MD**: Copies full GitHub-Flavored Markdown to the clipboard (announced via `role="status"`).
  - **⬇ HTML**: Self-contained print-ready HTML5 document with `@media print` page breaks and balanced headings.
  - **⬇ MD**: YAML frontmatter + GFM Markdown (`.md`).
  - **⬇ Word**: Microsoft Word / LibreOffice-compatible `.doc` document.
  - **⬇ JSON**: Canonical structured `RichTextDocumentAst` JSON (`.doc.json`).
  - **🖨 Print**: Opens a clean print-formatted window for browser **Save as PDF**.

---

## 4. Multi-Target Code Generation

Every rich document graph emits typed, idiomatic artifacts across all 5 LeanUI code generators:
- **Lean 4**: `DocSectionSpec`, `DocParagraphSpec`, `DocTableSpec`, `DocCalloutSpec`, `RichDocumentSpec`, plus `theorem ..._heading_valid` and `theorem ..._title_nonempty := by decide`.
- **React / TypeScript**: `<LeanRichDocumentView />` with WYSIWYG/Markdown mode switching and HTML/Markdown download buttons.
- **Standalone HTML / JS**: `<article data-lean-richdoc>` rendered reactively by `__renderAllRichDocs(env)`.
- **Uno Platform (C#)**: `InlineRun`, `DocumentBlock`, `DocumentTableSpec`, and `RichDocumentModel.ExportMarkdown()`.
- **FerroUI (Rust)**: `InlineRun`, `DocBlock` enum, and `RichDocument::export_markdown()`.
