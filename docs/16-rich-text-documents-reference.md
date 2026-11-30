# Rich Text Document Primitives, AST & Multi-Format Export Reference

Complete technical reference for LeanUI's composable Rich Text Document system: common inline/block AST primitives, 5 node kinds, typed ports (`DocBlock`, `DocInline`), Markdown parser/serializer, 5-format exporter, verifier rules (`DOC001`–`DOC003`), templates, and 5-target CodeGen.

---

## 1. Common Document AST Primitives (`@leanui/core`)

### Inline Primitives (`RichTextInline`)
| `kind` | Key Properties | Rendered Output |
| :--- | :--- | :--- |
| `text` | `text`, `bold`, `italic`, `underline`, `strikethrough`, `code`, `superscript`, `subscript`, `colorHex`, `highlightHex`, `fontSizePx` | Semantic `<strong>`, `<em>`, `<u>`, `<s>`, `<code>`, `<sup>`, `<sub>` |
| `link` | `text`, `href` (validated by `isSafeDocUrl`) | `<a href="..." target="_blank" rel="noopener noreferrer">` |
| `badge` | `text`, `variant` (`info \| success \| warning \| danger \| neutral`) | Inline styled badge span |
| `variable` | `text`, `expr` | Reactive ViewModel variable chip |
| `footnote_ref` | `id`, `text` | Superscript footnote marker |
| `line_break` | — | `<br />` |

### Block Primitives (`RichTextBlock`)
| `kind` | Key Properties | Purpose |
| :--- | :--- | :--- |
| `heading` | `level` (`1..6`), `id`, `align`, `inlines` | Section headings (`text-wrap: balance`) & TOC targets |
| `paragraph` | `align`, `inlines` | Formatted prose (`text-wrap: pretty`) |
| `list` | `listStyle` (`bullet \| numbered \| checklist`), `items` | Unordered, ordered & interactive checklists |
| `blockquote` | `cite`, `inlines` | Quoted editorial callouts |
| `callout` | `variant` (`info \| tip \| warning \| danger \| note`), `title`, `inlines` | Highlighted admonition boxes |
| `code` | `language`, `code`, `caption` | Fenced code blocks |
| `table` | `caption`, `headers`, `rows`, `aligns`, `striped` | Static or live `Collection`-bound tables |
| `image` | `src`, `alt`, `caption`, `widthPct` | Figures with captions |
| `columns` | `columnCount` (`2 \| 3`), `columns: RichTextBlock[][]` | Multi-column magazine & report grids |
| `divider` | `style` (`solid \| dashed \| ornament`) | Section separator rule |
| `page_break` | — | Explicit `@media print` / PDF page break |
| `toc` | `title` | Auto-generated clickable Table of Contents |

---

## 2. Typed Ports & Graph Nodes (5 Kinds)

| Port Type | Color | Produced By | Consumed By |
| :--- | :--- | :--- | :--- |
| `DocBlock` | `#0ea5e9` / `#14b8a6` | `doc_section.block`, `doc_paragraph.block`, `doc_table.block`, `doc_callout.block` | `rich_document.blocks`, `doc_section.children` |
| `DocInline` | `#a855f7` | `doc_paragraph.inline` | `doc_paragraph.inlines`, `doc_section.children`, `rich_document.blocks` |

- **`rich_document`** (`category: 'view'`): Main Rich Document Viewer & WYSIWYG Editor (`parent`, `blocks`, `data`, `style`, `res` → `onChange`, `onExport`).
- **`doc_section`** (`category: 'design'`): Heading (`H1–H6`), Markdown body, 1–3 columns, page-break-before, recursive nested `children` blocks.
- **`doc_paragraph`** (`category: 'design'`): 10 block kinds (`paragraph`, `blockquote`, `bullet_list`, `numbered_list`, `checklist`, `code`, `callout`, `divider`, `toc`, `page_break`) + inline formatting marks.
- **`doc_table`** (`category: 'design'`): Static rows or live `Collection`/`DataSource`/`DataQuery` binding via `rows : List`.
- **`doc_callout`** (`category: 'design'`): `info`, `tip`, `warning`, `danger`, `quote`, `figure`, and `signature` blocks.

---

## 3. Verifier Rules (`DOC001`–`DOC003`)

| Code | Severity | Checked Nodes | Validation |
| :--- | :--- | :--- | :--- |
| `DOC001` | `error` / `warning` | `rich_document` | Non-empty `title` (`error`); warns if document has no inline blocks, `markdownSource`, or wired `DocBlock` nodes. |
| `DOC002` | `error` | `doc_section`, `doc_paragraph`, `doc_table`, `doc_callout` | Enforces `headingLevel` in `1..6`, `columns` in `1..3`, non-empty table headers (unless wired to `rows`), and valid hex colors. |
| `DOC003` | `error` | All 5 document kinds | Parses every reactive `{expr}` token with `ExprEngine.parse` and rejects unsafe `javascript:` / `vbscript:` / `data:text/html` links and image URLs. |

---

## 4. Multi-Format Export API (`@leanui/core`)

- `composeRichDocumentAst(docNode, graph, env)` → canonical `RichTextDocumentAst`
- `parseMarkdownToBlocks(md)` / `serializeBlocksToMarkdown(blocks)` → lossless Markdown ↔ AST conversion
- `computeRichDocumentMetrics(blocks)` → `{ wordCount, charCount, readingTimeMin, headingCount, blockCount, tableCount }`
- `exportRichDocument(ast, 'html' | 'markdown' | 'word' | 'json' | 'text')` → `{ content, mime, ext }`

---

## 5. Presets, Templates & Multi-Target CodeGen

- **Presets**: `rich_doc_editor`, `contract_report_builder`
- **Item Templates (`Rich Documents`)**: `rich_doc_page`, `dynamic_report_doc`, `doc_primitives_kit`
- **Project Template**: `document_publishing_layer`
- **Solution Templates**: `rich_doc_starter`, `enterprise_doc_publishing_suite`
- **CodeGen Targets**: Lean 4 (`RichDocumentSpec` + decidable theorems), React TSX (`LeanRichDocumentView`), Standalone HTML/JS (`__renderAllRichDocs`), Uno Platform C# (`RichDocumentModel`), FerroUI Rust (`RichDocument`), and SVG Diagrams.
