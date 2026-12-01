# Tutorial · Rich Text Documents: Node Graphs, Atomic Primitives, Reusable Sub-Programs & Export

LeanUI lets you compose complex, formally verified **Rich Text Documents** in **two fully interoperable ways**:

<!-- diagram: studio-rich-text-editor | Live Studio Snapshot: Rich Text Document Studio with WYSIWYG Editor, Outline TOC & 5-Format Export -->

<!-- diagram: graph-rich-text-atomic-nodes | Atomic Rich Text Node Graph: DocInline, DocListItem, DocTableRow, DocStyle & Reusable DocFragment Sub-Programs -->

1. **Main-Program Visual Atomic Nodes** — Wire individual inline runs (`doc_inline`), checklist/list items (`doc_list_item`), table rows (`doc_table_row`), page typography themes (`doc_style`), sections, tables, and callouts directly on the graph canvas.
2. **Reusable Drill-Down Visual Sub-Programs (`↗`)** — Double-click any of the **7** sub-program-capable Rich Text nodes (`rich_document`, `doc_section`, `doc_paragraph`, `doc_table`, `doc_callout`, `doc_list_item`, `doc_fragment`) or a generic **`subprogram`** (exporting `doc : DocBlock` & `inline : DocInline`) to author reusable multi-column clauses and conditional document fragments visually!

Every expression, link URL, heading level, column layout, and conditional fragment is statically checked by **`DOC001`–`DOC003`**, editable live in the accessible WYSIWYG toolbar, exportable to **HTML5**, **Markdown**, **Word (`.doc`)**, **JSON AST**, and **Print/PDF**, and compiled to **Lean 4, React TSX, Standalone HTML, Uno 7 C#, and FerroUI Rust**.

> [!TIP]
> **One-Click `⇄ To Nodes` Refactoring**: Select any `rich_document`, `doc_section`, `doc_paragraph`, `doc_table`, or `doc_callout` that uses inline Markdown, plain text, or pipe-separated rows and click **`⇄ To Nodes`** in the Inspector (or double-click / click **`↗`**) to automatically materialize every section, paragraph, inline run, list item, or table row into visual nodes inside its `subGraph`!

---

## Part 1 · Quick Start — Built-In Document Presets & Solutions

1. In the Studio topbar **Preset selector**, try any of the **4** Rich Text Document presets:
   - **`Rich Text Document Studio & WYSIWYG Editor`** (`rich_doc_editor`) — editable Architecture RFC with 2-column summary, interactive checklist, milestone table, callout, and Lean 4 code block.
   - **`Dynamic Proposal & Invoice Document Builder`** (`contract_report_builder`) — A4 commercial proposal bound to live ViewModel state (`seats`, `seatPrice`, `discountPct`) and a `Collection` (`LineItems`).
   - **`Visual Node-Graph Rich Text Primitives`** (`rich_doc_node_graph`) — every inline run, checklist item, table row, page theme, and nested section sub-program defined visually as graph nodes!
   - **`Reusable Rich Text Sub-Programs & Fragments`** (`rich_doc_subprograms`) — 2-column `DocFragment` + conditional `conditionExpr` addendum + generic `subprogram` exporting `doc : DocBlock`!
2. Or scaffold a full multi-project publishing workspace via **`⊞ Solution → New from Template`**:
   - **`Rich Text Document & WYSIWYG Publishing Starter`** (`rich_doc_starter`)
   - **`Enterprise Document Publishing & Report Suite`** (`enterprise_doc_publishing_suite`)

---

## Part 2 · Tutorial A: Defining Every Rich Text Part Visually on the Main Graph (`rich_doc_node_graph`)

Follow this step-by-step walkthrough to compose an entire reactive specification document purely from typed atomic graph nodes.

### Step 1 — Load the Visual Node-Graph Rich Text Showcase
1. Open the topbar **Preset** dropdown and select **`Visual Node-Graph Rich Text Primitives`** (`rich_doc_node_graph`).
   - *(Or add it inside any Solution via **`+ Module → Visual Node-Graph Rich Text Primitives`** (`rich_doc_node_graph_kit`).)*
2. Open the Left Dock **`◈ Palette`** and scroll to **Rich Text Documents & Primitives** — all **10** visual node kinds are available:
   - **Containers & Surfaces (5)**: `Rich Doc`, `Doc Section`, `Paragraph`, `Doc Table`, `Callout`
   - **Atomic Parts & Reusable Modules (5)**: `Inline Run ƒ` (`doc_inline`), `List Item ƒ` (`doc_list_item`), `Table Row` (`doc_table_row`), `Doc Fragment ↗` (`doc_fragment`), `Doc Style` (`doc_style`)

### Step 2 — Style the Entire Document with a Reusable `doc_style` Node
1. Select **`ExecDocStyle` (`doc_style`)** in the canvas.
2. In the Inspector, adjust **Doc Theme** (`executive`, `editorial`, `technical`, `minimal`), **Page Size** (`a4`, `letter`, `fluid`), **Font Family**, **Base Font px**, **Line Height**, **Header Text**, and **Footer Text**.
3. Notice `ExecDocStyle.docStyle` (`DocStyle`) wires directly into **`NodeGraphDocument.docStyle`** — changing one `doc_style` node immediately restyles every connected document and print export!

### Step 3 — Compose Rich Paragraphs from Atomic `doc_inline` Nodes (`+ ƒ` Logic Editor)
1. Inspect the 4 **`doc_inline`** nodes wired into **`IntroParagraph.inlines`** (`DocInline` port):
   - **`LeadTextRun`** (`inlineKind: 'text'`, `bold: true`)
   - **`MonthlyTotalVar`** (`inlineKind: 'variable'`, `expr: 'seats * unitPrice'`)
   - **`VerifiedBadge`** (`inlineKind: 'badge'`, `badgeVariant: 'success'`, `"LEAN 4 VERIFIED"`)
   - **`LeanLangLink`** (`inlineKind: 'link'`, `https://lean-lang.org` — validated by `DOC003`)
2. Click the **`ƒ`** chip on **`MonthlyTotalVar`** (or click **`ƒ`** next to **Reactive Expr** in the Inspector) to open the **Visual Logic Node Editor**:
   - Edit `seats * unitPrice` visually using math/comparison/branch logic nodes and confirm the live status badge reads **`✓ Type: Nat`**.
3. Try adding a new inline run visually:
   - Drag **`Inline Run ƒ`** from Palette, set `inlineKind: 'footnote_ref'` and `footnoteId: '1'`, and wire `inline → IntroParagraph.inlines`.

### Step 4 — Build Reactive Checklists with `doc_list_item` Nodes (`checkedExpr` + `ƒ`)
1. Inspect **`ItemTypedAst`** (`checked: true`) and **`ItemEnterpriseTier`** (`checkedExpr: 'seats >= 10'`) wired into **`ReadinessChecklist.items`** (`DocListItem` port).
2. Look at **Live Preview**: `seats` starts at `8`, so `ItemEnterpriseTier` renders unchecked (`☐`) while the inline variable renders `$392`.
3. Click **`+ 5 Enterprise Seats (Auto-Check Tier)`** in Live Preview:
   - `seats` updates from `8` → `13`
   - `MonthlyTotalVar` updates live to `$637`
   - `ItemEnterpriseTier`'s `checkedExpr` (`seats >= 10`) flips to `true`, automatically checking off the checklist item (`☑`) live in the document AND in all 5 export formats!
4. Click **`ƒ`** on **`ItemEnterpriseTier`** to edit its `checkedExpr` visually, or click **`↗`** to add rich `doc_inline` spans inside the list item's `subGraph`!

### Step 5 — Construct Tables Visually with `doc_table_row` Nodes
1. Inspect **`MilestonesHeader`** (`isHeader: true`, `cells: ['Phase', 'Deliverable', 'Status']`), **`RowCoreAst`**, and **`RowLiveSeats`** (`cells: ['Phase 2', 'Licensed Deployment ({seats} seats)', 'Active']`) wired into **`MilestonesTable.rowNodes`** (`DocTablePart` port).
2. Notice `{seats}` inside `RowLiveSeats` interpolates reactively alongside the rest of the document — and you can even combine a wired `Collection` (`rows : List`) with custom summary `doc_table_row` nodes!

### Step 6 — Drill Into a Nested Section Sub-Program (`doc_section.subGraph`)
1. **Double-click `ArchitectureSection`** (or click its **`↗`** badge / **`↗ Edit Section Sub-Program`** in Inspector).
2. Inside the section sub-program canvas, inspect **`LeanDocTheorem`** (`doc_paragraph`, `blockKind: 'code'`) and **`SubProgramTip`** (`doc_callout`, `calloutKind: 'tip'`).
3. Edit either node or drag new `doc_paragraph` / `doc_table` / `doc_fragment` nodes inside, then click the top breadcrumb **`← RichDocNodeGraphStudio`** to return — Live Preview and all 5 CodeGen targets update immediately!

---

## Part 3 · Tutorial B: Drill-Down Sub-Programs (`↗`) & One-Click `⇄ To Nodes` Refactoring

Every Rich Text container supports an embedded visual `subGraph` and bidirectional conversion:

| Node Kind | What Lives Inside Its Sub-Program (`↗`) | One-Click `⇄ To Nodes` Behavior |
| :--- | :--- | :--- |
| **`rich_document`** | Full document tree (`doc_section`, `doc_paragraph`, `doc_table`, `doc_callout`, `doc_fragment`, `doc_style`) | Materializes `markdownSource` & inline `blocks[]` into visual block nodes |
| **`doc_section`** | Child `doc_paragraph`, `doc_table`, `doc_callout`, `doc_fragment`, or nested `doc_section` nodes | Materializes `bodyMarkdown` into visual child block nodes |
| **`doc_paragraph`** | `doc_inline` runs (for prose/blockquote/callout) OR `doc_list_item` nodes (for lists/checklists) | Splits prose into `doc_inline` nodes or list lines into `doc_list_item` nodes |
| **`doc_table`** | Header (`isHeader: true`) & body `doc_table_row` nodes | Converts `headers` + `staticRows` into `doc_table_row` nodes |
| **`doc_callout`** | Formatted `doc_inline` spans composing the callout body | Splits callout `body` into visual `doc_inline` nodes |
| **`doc_list_item`** | Inline `doc_inline` runs (bold, badges, links, variables) inside a single list item | Opens inline runs sub-program directly |
| **`doc_fragment`** | Any reusable multi-block or multi-inline sub-document template | Pre-seeded with starter section + paragraph on creation |

### Step-by-Step: Convert Any Existing Document Block to Visual Nodes
1. Load **`rich_doc_editor`** (or **`contract_report_builder`**).
2. Click **`ExecSummarySection`** (`doc_section`) or **`DeliverablesChecklist`** (`doc_paragraph`).
3. In the Inspector, click **`⇄ To Nodes`**:
   - LeanUI parses the inline Markdown / checklist lines into typed visual nodes inside `subGraph` and **immediately enters the sub-program canvas**.
4. Rearrange, add badges/variables, or edit expressions with `ƒ`, then click the top breadcrumb to return — the live document and exports reflect every change automatically!

---

## Part 4 · Tutorial C: Composing Reusable & Conditional Document Sub-Programs (`rich_doc_subprograms`)

Real-world contracts, technical RFCs, and reports reuse standardized clauses across dozens of documents and conditionally include sections based on live ViewModel rules.

### Step 1 — Load the Modular Rich Text Sub-Programs Showcase
1. Select **`Reusable Rich Text Sub-Programs & Fragments`** (`rich_doc_subprograms`) from the **Preset** dropdown.
   - *(Also available as Solution Item Template **`Reusable Rich Text Sub-Programs & Conditional Fragments`** (`rich_doc_modular_subprograms`).)*
2. Inspect the 4 composable architectural blocks wired into **`MasterAgreementDoc`**:
   - **`ExecHeaderFragment` (`doc_fragment`, `columns: 2`)** — A reusable 2-column executive overview sub-program (`ClientOverview` + `GovernanceHighlight`). Double-click (`↗`) to edit once and reuse anywhere!
   - **`VolumeDiscountFragment` (`doc_fragment`, `conditionExpr: 'discountPct > 0'`)** — A **conditional reusable sub-program**! When `discountPct > 0`, its `DiscountClauseSection` and `DiscountProofCallout` render seamlessly into the document; when `discountPct == 0`, the entire fragment is cleanly omitted!
   - **`LegalComplianceSubProgram` (generic `subprogram`)** — Demonstrates that **any generic `subprogram`** can export **`doc : DocBlock`** and **`inline : DocInline`**! Inside it live `ComplianceSection`, `SlaComplianceTable` (composed from `doc_table_row` nodes), and `AuthorizedSignature`.
   - **`CorporateDocStyle` (`doc_style`)** — Supplies unified A4 executive typography via `docStyle : DocStyle`.

### Step 2 — Test Conditional Sub-Program Inclusion Live
1. In **Live Preview**, verify **`Special Volume Discount Addendum (15% Off)`** is visible in the document and outline TOC.
2. Click **`Toggle Conditional Discount Addendum (15% ↔ 0%)`**:
   - `discountPct` switches to `0`, and **`VolumeDiscountFragment` disappears cleanly** from Live Preview, word count, TOC, and exported HTML/Markdown/Word/JSON!
3. Click **`Toggle Conditional Discount Addendum (15% ↔ 0%)`** again to restore the 15% addendum.
4. Click **`ƒ`** on **`VolumeDiscountFragment`** to edit its `conditionExpr` predicate visually in the Logic Node Editor, or click **`↗`** to edit its internal document blocks!

---

## Part 5 · Live WYSIWYG Editing, Multi-Format Export & 5-Target CodeGen

Inside **Live Preview** (with **Toolbar** and **Editable** enabled):
- **Accessible Formatting Toolbar (`role="toolbar"`)**: Toggle inline marks (**B**, **I**, **U**, **S**), alignment (**Left / Center / Right**), insert **+ H2 / + List / + Check / + Table / + Note / + Code / — Divider**, switch between **WYSIWYG** and **Markdown** mode, and track live word count & reading time.
- **5-Format Export Bar**: **Copy MD**, **⬇ HTML** (print-ready HTML5 + `@media print`), **⬇ MD** (YAML frontmatter + GFM), **⬇ Word** (`.doc`), **⬇ JSON** (`RichTextDocumentAst`), and **🖨 Print / PDF**.

### Multi-Target Code Generation Summary

All 5 CodeGen targets use `collectEffectiveRichDocNodes(graph)` & `composeRichDocumentAst(...)`, so atomic main-graph nodes, nested `subGraph`s, `doc_fragment`s, `doc_style`s, and generic `subprogram`s all compile cleanly:

| Feature | Lean 4 (`λ`) | React / TS (`⚛`) | HTML / JS (`◇`) | Uno / C# (`◈`) | FerroUI / Rust (`🦀`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`doc_section` / `doc_paragraph`** | `DocSectionSpec`, `DocParagraphSpec` + `heading_valid` theorem | `RICH_DOC_SECTIONS`, `RICH_DOC_PARAGRAPHS` | `__DOC_SECTIONS__`, `__DOC_PARAS__` | `DocumentBlock` | `DocBlock::Section` |
| **`doc_inline` / `doc_list_item`** | `DocInlineSpec`, `richDocListItemCount` | `RICH_DOC_INLINES`, `RICH_DOC_LIST_ITEMS` | `__DOC_INLINES__`, `__DOC_LIST_ITEMS__` | `InlineRun` list | `InlineRun` |
| **`doc_table` + `doc_table_row`** | `DocTableSpec` (resolved visual columns) | `RICH_DOC_TABLES` (merged visual rows) | `__DOC_TABLES__` (merged visual rows) | `DocumentTableSpec` | `DocBlock::Table` |
| **`doc_fragment` / `subprogram`** | `DocFragmentSpec` + `columns_valid` theorem | `RICH_DOC_FRAGMENTS` | `__DOC_FRAGMENTS__` | `DocumentFragmentSpec` | `DocBlock::Fragment` |
| **`doc_style` + `rich_document`** | `DocStyleSpec`, `RichDocumentSpec` + `title_nonempty` | `RICH_DOC_STYLES`, `<LeanRichDocumentView />` | `__renderAllRichDocs(env)` | `RichDocumentModel.ExportMarkdown()` | `RichDocument::export_markdown()` |

---

## Next Steps
- Look up every port, field, compiler API, converter, and diagnostic code (`DOC001`–`DOC003`) in **[Rich Text Documents & Sub-Programs Reference](./16-rich-text-documents-reference.md)**.
