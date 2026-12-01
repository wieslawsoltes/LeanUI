# Node Reference · Chapter 8: Rich Text Documents & Sub-Programs

Every single editorial span, checklist item, table row, typography rule, reusable fragment, and paginated WYSIWYG document modeled as composable graph nodes (`DOC001`–`DOC003`).

<!-- diagram: studio-rich-text-editor | Live Studio Snapshot: Composable Rich Text Document Editor, Outline TOC & Multi-Format Export -->

---

## Tier 0 · Atomic Rich Text Primitives (4 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `doc_inline` | `⚛ Atomic (ƒ)` | `data : AnyValue`, `docStyle : DocStyle` | `inline : DocInline` | Atomic inline run (`text`, `bold`, `italic`, `code`, `link`, `badge`, `expr`) supporting dynamic `{expr}` evaluation and Visual Logic Editor `ƒ`. |
| `doc_list_item` | `⚛ Atomic (ƒ)` | `inlines : DocInline`, `data` | `item : DocListItem` | Bullet, numbered, or interactive checklist item (`checked`, `checkedExpr`, `indentLevel`) with optional inline sub-graph (`↗`). |
| `doc_table_row` | `⚛ Atomic` | `inlines : DocInline` | `row : DocTablePart` | Header or body table row (`isHeader`, `cells[]`, `align`) wired into `doc_table` or `office_sheet`. |
| `doc_style` | `⚛ Atomic` | — | `docStyle : DocStyle` | Reusable typography, margin, accent color, and print header/footer style token. |

## Tier 1 · Composite Document Blocks & Reusable Fragments (5 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `doc_section` | `◈ Composite (↗)` | `blocks : DocBlock`, `inlines : DocInline`, `docStyle`, `data` | `block : DocBlock` | Multi-column document section (`heading`, `headingLevel 1..6`, `columns 1..3`, `pageBreakBefore`) with `↗` drill-down & `⇄ To Nodes`. |
| `doc_paragraph` | `◈ Composite (↗)` | `inlines : DocInline`, `items : DocListItem`, `docStyle`, `data` | `block : DocBlock` | Rich paragraph, blockquote, bullet/check list, or syntax-highlighted code block with `↗` & `⇄ To Nodes`. |
| `doc_table` | `◈ Composite (↗)` | `rows : List`, `rowNodes : DocTablePart`, `docStyle` | `block : DocBlock` | Data-bound Collection table or visually authored `doc_table_row` table with `↗` & `⇄ To Nodes`. |
| `doc_callout` | `◈ Composite (↗)` | `inlines : DocInline`, `docStyle`, `data` | `block : DocBlock` | Styled info/tip/warning/danger callout, pull quote, image figure, or signature line with `↗` & `⇄ To Nodes`. |
| `doc_fragment` | `◈ Composite (↗ ƒ)` | `data : AnyValue`, `docStyle` | `block : DocBlock` | Portable conditional document sub-program (`conditionExpr` + `columns`) reusable across any number of sections or documents! |

## Tier 2 · Rich Document Surface (1 Kind)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `rich_document` | `▣ View (↗)` | `parent`, `blocks : DocBlock`, `docStyle`, `data`, `style`, `res` | `onSave : Event`, `onExport : Event` | Full WYSIWYG paginated A4/Letter/Fluid editor with live outline TOC, word count, and 1-click HTML/Markdown/Word/JSON/PDF export. |

<!-- diagram: graph-rich-text-atomic-nodes | Atomic Rich Text Node Graph: DocInline, DocListItem, DocTableRow, DocStyle & Reusable DocFragment Sub-Programs -->
