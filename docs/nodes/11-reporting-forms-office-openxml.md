# Node Reference · Chapter 11: Reporting, Provable Forms & Full Office OpenXML

Complete bottom-up catalog for data-driven banded reports, provable multi-step wizard forms, and genuine binary **Word (`.docx`)**, **Excel (`.xlsx` with live formulas)**, **PowerPoint (`.pptx`)**, and **Vector PDF 1.4** document builders (`RPT001`–`RPT003`, `FRM001`–`FRM003`, `OFF001`–`OFF003`, `ATM001`–`ATM003`).

<!-- diagram: studio-office-suite-publisher | Live Studio Snapshot: Unified Office OpenXML Suite Publisher (.docx / .xlsx / .pptx / PDF) & Live Package Tree -->

---

## Tier 0 · Atomic Office, Form & Report Primitives (5 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `office_cell` | `⚛ Atomic` | `val : AnyValue` | `cell : OfficePart` | Lowest-level Excel spreadsheet cell (`cellRef` e.g. `B5`, `valueExpr`, `formulaExpr` e.g. `=SUM(B2:B4)`, `numFormat`, `bold`, `fillHex`). Verified by `ATM001`/`ATM002`! |
| `office_run` | `⚛ Atomic` | `data : AnyValue` | `run : OfficePart`, `inline : DocInline` | Lowest-level Word/PowerPoint styled text run (`text`, `bold`, `italic`, `underline`, `fontSizePt`, `colorHex`, `highlightHex`). |
| `form_rule` | `⚛ Atomic (ƒ)` | `val : AnyValue` | `rule : FormRule`, `valid : Bool` | Reusable formal validation/visibility predicate (`ruleKind: range \| regex \| required_if \| cross_field \| lean_prop`, `targetFieldKey`, `expr`, `minBound`, `maxBound`, `errorMessage`). Emits decidable Lean 4 theorems! |
| `report_field` | `⚛ Atomic (ƒ)` | `data : AnyValue` | `part : ReportPart` | Column, row-level formula, KPI, or aggregate (`sum`/`avg`/`count`/`min`/`max`) with currency/percent/number formatting. |
| `form_field` | `⚛ Atomic (ƒ)` | `data : AnyValue`, `rules : FormRule` | `field : FormField`, `val : AnyValue`, `valid : Bool` | Input, select, toggle, signature, rating, or `computed` field with `required`, `min`/`max`, `pattern`, `visibleExpr`, `validationExpr`, `computedExpr`. |

## Tier 1 · Composite Bands, Charts, Form Steps & Office Parts (6 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `report_band` | `◈ Composite (↗ ƒ)` | `parts : ReportPart`, `data : List` | `band : ReportBand` | Banded section (`report_header`, `page_header`, `group_header`, `detail`, `group_footer`, `report_footer`, `subreport`) with grouping, sorting, `↗` drill-down & `⇄ To Nodes`. |
| `report_chart` | `◈ Composite (ƒ)` | `data : List` | `part : ReportPart` | Crisp vector SVG chart (`bar`, `line`, `area`, `pie`, `donut`) bound to report or Office datasets. |
| `form_section` | `◈ Composite (↗ ƒ)` | `fields : FormField`, `data` | `section : FormSection`, `block : DocBlock` | Wizard step or reusable sub-form (`stepOrder`, `columns 1..3`, `visibleExpr`, `validationExpr`) with `↗` & `⇄ To Nodes`. |
| `office_sheet` | `◈ Composite (↗)` | `rows : List`, `cells : OfficePart`, `rowNodes`, `parts` | `part : OfficePart`, `block : DocBlock` | Excel OpenXML worksheet (`sheetName <= 31 chars`, `columns[]`, `formulaRows[]`, `freezeHeaderRow`, `autoFilter`) with live formula evaluation & `↗` drill-down! |
| `office_slide` | `◈ Composite (↗)` | `blocks`, `parts`, `data` | `part : OfficePart`, `block : DocBlock` | PowerPoint 16:9 slide (`title_content`, `table_chart`, `two_column`, `section_header`, `bullets[]`, `speakerNotes`, `transition`) with `↗` drill-down! |
| `office_section` | `◈ Composite (↗ ƒ)` | `blocks`, `data` | `part : OfficePart`, `block : DocBlock` | Word & PDF narrative section (`heading`, `headingLevel`, `bodyMarkdown`, `headerText`, `footerText`, `watermarkText`, `conditionExpr`) with `↗` & `⇄ To Nodes`! |

## Tier 2 · Interactive Document, Report & Form Surfaces (3 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `report_document` | `▣ View (↗)` | `parent`, `bands`, `parts`, `data`, `style`, `res` | `doc : OfficeDoc`, `onExport` | Banded report viewer with live KPIs, inline SVG charts, grouped tables, and 1-click `.pdf`/`.docx`/`.xlsx`/`.pptx`/`.csv` download. |
| `form_builder` | `▣ View (↗)` | `parent`, `sections`, `fields`, `data`, `style`, `res` | `onSubmit`, `onChange`, `valid : Bool` | Multi-step provable wizard form with live validation summary, conditional fields, computed totals & `.pdf`/`.docx`/`.json` export. |
| `office_document` | `▣ View (↗)` | `parent`, `parts`, `blocks`, `data`, `docStyle`, `style`, `res` | `doc : OfficeDoc`, `onExport` | Unified Word/Excel/PowerPoint/Vector PDF workbench with format tabs, live OpenXML Package Tree Inspector & real binary downloads. |

<!-- diagram: studio-enterprise-reporting | Live Studio Snapshot: Enterprise Banded Reporting Studio with Inline Charts, Regional Groups & Binary PDF/Office Export -->
