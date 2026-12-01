# Reference · Rich Text Document Primitives, Atomic Nodes, Sub-Programs & Export

Complete technical reference for LeanUI's composable Rich Text Document system: common inline/block AST primitives, **10** visual Rich Text node kinds (5 containers with drill-down `subGraph` + 5 atomic/modular nodes), **5** typed architectural ports, generic `subprogram` integration, the recursive **`composeRichDocumentAst`** & **`collectEffectiveRichDocNodes`** compiler, **5** bidirectional `toSubGraph` converters, verifier rules (`DOC001`–`DOC003`), presets/templates, and 5-target CodeGen.

<!-- diagram: graph-rich-text-atomic-nodes | Annotated Atomic Rich Text Node Graph: DocInline, DocListItem, DocTableRow, DocStyle & DocFragment Sub-Programs -->

---

## 1. Common Document AST Primitives (`@leanui/core`)

### Inline Primitives (`RichTextInline`)
| `kind` | Key Properties | Rendered Output |
| :--- | :--- | :--- |
| `text` | `text`, `bold`, `italic`, `underline`, `strikethrough`, `code`, `superscript`, `subscript`, `colorHex`, `highlightHex`, `fontSizePx` | Semantic `<strong>`, `<em>`, `<u>`, `<s>`, `<code>`, `<sup>`, `<sub>` |
| `link` | `text`, `href` (validated by `isSafeDocUrl`) | `<a href="..." target="_blank" rel="noopener noreferrer">` |
| `badge` | `text`, `variant` (`info \| success \| warning \| danger \| neutral`) | Inline styled badge span |
| `variable` | `text`, `expr` | Reactive ViewModel variable chip (evaluated live via `ExprEngine`) |
| `footnote_ref` | `id`, `text` | Superscript footnote marker |
| `line_break` | — | `<br />` |

### Block Primitives (`RichTextBlock`)
| `kind` | Key Properties | Purpose |
| :--- | :--- | :--- |
| `heading` | `level` (`1..6`), `id`, `align`, `inlines` | Section headings (`text-wrap: balance`) & TOC targets |
| `paragraph` | `align`, `inlines` | Formatted prose (`text-wrap: pretty`) |
| `list` | `listStyle` (`bullet \| numbered \| checklist`), `items` | Unordered, ordered & reactive checklists |
| `blockquote` | `cite`, `inlines` | Quoted editorial callouts |
| `callout` | `variant` (`info \| tip \| warning \| danger \| note`), `title`, `inlines` | Highlighted admonition boxes |
| `code` | `language`, `code`, `caption` | Fenced code blocks |
| `table` | `caption`, `headers`, `rows`, `aligns`, `striped` | Static, visual `doc_table_row`, or live `Collection`-bound tables |
| `image` | `src`, `alt`, `caption`, `widthPct` | Figures with captions |
| `columns` | `columnCount` (`2 \| 3`), `columns: RichTextBlock[][]` | Multi-column magazine & report grids |
| `divider` | `style` (`solid \| dashed \| ornament`) | Section separator rule |
| `page_break` | — | Explicit `@media print` / PDF page break |
| `toc` | `title` | Auto-generated clickable Table of Contents |

---

## 2. Typed Architectural Ports (5 Ports)

| Port Type | Color | Produced By | Consumed By |
| :--- | :--- | :--- | :--- |
| **`DocBlock`** | `#0ea5e9` / `#14b8a6` | `doc_section.block`, `doc_paragraph.block`, `doc_table.block`, `doc_callout.block`, `doc_list_item.block`, `doc_fragment.block`, `subprogram.doc` | `rich_document.blocks`, `doc_section.children`, `doc_fragment.children` |
| **`DocInline`** | `#a855f7` | `doc_inline.inline`, `doc_paragraph.inline`, `doc_fragment.inline`, `subprogram.inline` | `doc_paragraph.inlines`, `doc_callout.inlines`, `doc_list_item.inlines`, `doc_section.children`, `rich_document.blocks` |
| **`DocListItem`** | `#22d3ee` | `doc_list_item.item` | `doc_paragraph.items`, `doc_section.children`, `doc_fragment.children`, `rich_document.blocks` |
| **`DocTablePart`** | `#38bdf8` | `doc_table_row.row` | `doc_table.rowNodes` |
| **`DocStyle`** | `#ec4899` | `doc_style.docStyle` | `rich_document.docStyle`, `doc_fragment.docStyle` |

---

## 3. Node Catalog (10 Rich Text Node Kinds)

### A. Container & Surface Nodes (All 5 Support Drill-Down `subGraph?: SpecGraph` + `⇄ To Nodes`)
- **`rich_document`** (`category: 'view'`): Main Rich Document Viewer & WYSIWYG Editor. Ports: In `parent`, `blocks : DocBlock`, `docStyle : DocStyle`, `data`, `style`, `res` → Out `onChange`, `onExport`. Merges `markdownSource`, `blocks[]`, `subGraph`, and wired `blocks`!
- **`doc_section`** (`category: 'design'`): Heading (`H1–H6`), Markdown body, `1–3` columns, `pageBreakBefore`, embedded `subGraph`, and recursive `children : DocBlock`.
- **`doc_paragraph`** (`category: 'design'`): 10 `blockKind`s (`paragraph`, `blockquote`, `bullet_list`, `numbered_list`, `checklist`, `code`, `callout`, `divider`, `toc`, `page_break`) + wired `inlines : DocInline` + wired `items : DocListItem` + embedded `subGraph`.
- **`doc_table`** (`category: 'design'`): Static rows, live `Collection`/`DataSource`/`DataQuery` binding via `rows : List`, wired visual `doc_table_row` nodes via `rowNodes : DocTablePart`, and embedded `subGraph`.
- **`doc_callout`** (`category: 'design'`): `info`, `tip`, `warning`, `danger`, `quote`, `figure`, and `signature` blocks + wired `inlines : DocInline` + embedded `subGraph`.

### B. Atomic Part & Reusable Sub-Program Nodes (5 New Node Kinds)
- **`doc_inline`** (`category: 'design'`): First-class inline run (`text`, `link`, `badge`, `variable`, `footnote_ref`, `line_break`) with full typographic marks (`bold`, `italic`, `underline`, `strikethrough`, `code`, `superscript`, `subscript`, `colorHex`, `highlightHex`, `fontSizePx`) and **`ƒ` Visual Logic Node Editor** support on `expr`!
  - **Ports**: In `data : AnyValue` → Out `inline : DocInline`.
- **`doc_list_item`** (`category: 'design'`): First-class list & checklist item with static `checked`, reactive `checkedExpr` (editable in **`ƒ` Visual Logic Node Editor**!), `indentLevel` (`0..2`), wired `inlines : DocInline`, and optional drill-down `subGraph` of inline runs!
  - **Ports**: In `inlines : DocInline`, `data : AnyValue` → Out `item : DocListItem`, `block : DocBlock`.
- **`doc_table_row`** (`category: 'design'`): First-class table header (`isHeader: true`, optional `aligns`) or body row (`cells: string[]`, optional `highlightHex`) supporting `{expr}` interpolation per cell.
  - **Ports**: In `data : AnyValue` → Out `row : DocTablePart`.
- **`doc_fragment`** (`category: 'design'`): Reusable Rich Text sub-program module (`subGraph: SpecGraph`, `columns: 1 | 2 | 3`, `pageBreakBefore`, optional conditional inclusion `conditionExpr` editable in **`ƒ` Visual Logic Node Editor**!).
  - **Ports**: In `data : AnyValue`, `children : DocBlock`, `docStyle : DocStyle` → Out `block : DocBlock`, `inline : DocInline`.
- **`doc_style`** (`category: 'design'`): Reusable document page setup & typography theme (`pageSize`, `docTheme`, `fontFamily`, `baseFontSizePx`, `lineHeight`, `accentHex`, `headerText`, `footerText`, `showPageNumbers`).
  - **Ports**: In `style : Style` → Out `docStyle : DocStyle`.
- **Generic `subprogram` Integration**: Exposes `doc : DocBlock` and `inline : DocInline` outputs so any generic `subprogram` containing Rich Text nodes composes seamlessly into documents, sections, paragraphs, and fragments.

---

## 4. Recursive Compiler, Converters & Multi-Format Export API (`@leanui/core`)

| Exported Function | Purpose |
| :--- | :--- |
| **`composeRichDocumentAst(docNode, graph, env)`** | Recursively compiles inline content, `subGraph`s, wired `doc_style`, atomic `doc_inline`/`doc_list_item`/`doc_table_row`, conditional `doc_fragment`s, and generic `subprogram`s into canonical `RichTextDocumentAst`. |
| **`collectEffectiveRichDocNodes(graph)`** | Recursively collects all 10 Rich Text node kinds across main graph & all nested `subGraph`s for Verifier and all 5 CodeGen targets. |
| **`resolveDocInlineNode(node, env)`** | Evaluates a `DocInlineNode` (including live `ExprEngine` evaluation for `variable` runs & safe URL checks for `link` runs). |
| **`richDocumentToSubGraph(node)`** | Converts a `RichDocumentNode`'s `markdownSource` & inline `blocks[]` into visual nodes inside a `SpecGraph`. |
| **`docSectionToSubGraph(node)`** | Converts a `DocSectionNode`'s `bodyMarkdown` into visual child block nodes inside a `SpecGraph`. |
| **`docParagraphToSubGraph(node)`** | Converts a `DocParagraphNode` into visual `doc_list_item` nodes (for lists) or `doc_inline` nodes (for prose). |
| **`docTableToSubGraph(node)`** | Converts a `DocTableNode`'s `headers` & `staticRows` into visual `doc_table_row` nodes. |
| **`docCalloutToSubGraph(node)`** | Converts a `DocCalloutNode`'s `body` into visual `doc_inline` nodes. |
| **`parseMarkdownToBlocks(md)` / `serializeBlocksToMarkdown(blocks)`** | Lossless Markdown ↔ AST conversion. |
| **`computeRichDocumentMetrics(blocks)`** | Computes `{ wordCount, charCount, readingTimeMin, headingCount, blockCount, tableCount }`. |
| **`exportRichDocument(ast, format)`** | Exports to `'html' | 'markdown' | 'word' | 'json' | 'text'` (`{ content, mime, ext }`). |

---

## 5. Verifier Rules (`DOC001`–`DOC003`)

All 3 rules run across `collectEffectiveRichDocNodes(graph)`, validating main-graph nodes AND nested sub-programs:

| Code | Severity | Checked Nodes | Validation |
| :--- | :--- | :--- | :--- |
| **`DOC001`** | `error` / `warning` | `rich_document`, `doc_fragment` | Non-empty `title` (`error`); warns if `rich_document` or `doc_fragment` has no inline content, `subGraph`, or wired children. |
| **`DOC002`** | `error` | All 10 rich-text kinds | Enforces `headingLevel` in `1..6`, `columns` in `1..3` (sections & fragments), non-empty table headers (unless wired to `rows` or `rowNodes` or `subGraph`), non-empty `doc_table_row.cells`, `doc_style` font/line-height bounds, and valid hex colors. |
| **`DOC003`** | `error` | All 10 rich-text kinds | Parses every `{expr}` placeholder AND standalone `doc_inline.expr`, `doc_list_item.checkedExpr`, and `doc_fragment.conditionExpr` with `ExprEngine.parse`; rejects unsafe `javascript:` / `vbscript:` / `data:text/html` links and image URLs. |

---

## 6. Presets, Templates & Multi-Target CodeGen

- **Presets (4)**: `rich_doc_editor`, `contract_report_builder`, `rich_doc_node_graph`, `rich_doc_subprograms`
- **Item Templates (`Rich Documents`, 5)**: `rich_doc_page`, `dynamic_report_doc`, `rich_doc_node_graph_kit`, `rich_doc_modular_subprograms`, `doc_primitives_kit`
- **Project Template (1)**: `document_publishing_layer`
- **Solution Templates (2)**: `rich_doc_starter`, `enterprise_doc_publishing_suite`
- **CodeGen Targets (5 + SVG)**: Lean 4 (`DocSectionSpec`, `DocInlineSpec`, `DocFragmentSpec`, `DocStyleSpec`, `RichDocumentSpec` + decidable theorems), React TSX (`LeanRichDocumentView`), Standalone HTML/JS (`__renderAllRichDocs`), Uno 7 C# (`RichDocumentModel` + `DocumentFragmentSpec`), FerroUI Rust (`RichDocument` + `DocBlock::Fragment`), and SVG Diagrams.
