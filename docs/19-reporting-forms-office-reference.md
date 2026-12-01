# Reporting, Provable Forms & Office OpenXML Reference

Complete technical specification for all **14 composable Reporting, Provable Forms, and Full Office OpenXML node kinds** (including atomic `office_cell`, `office_run`, and `form_rule`), **7 typed ports**, **zero-dependency binary document writers** (`.pdf`, `.docx`, `.xlsx`, `.pptx`), **8 bidirectional `toSubGraph` converters**, **12 static verifier rules (`RPT001`–`RPT003`, `FRM001`–`FRM003`, `OFF001`–`OFF003`, `ATM001`–`ATM003`)**, and **5-target CodeGen emitters**.

<!-- diagram: studio-office-suite-publisher | Live Studio Snapshot: Full Office OpenXML Publisher (.docx / .xlsx / .pptx / PDF) & Live Package Tree -->

---

## 1. Node Catalog (11 Node Kinds)

### Reporting Nodes (4 Kinds)

| Kind | Category | Label | Key Properties | Input Ports | Output Ports |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `report_document` | `view` | `ReportDocument` | `title`, `subtitle`, `pageSize` (`A4`/`Letter`/`Legal`), `orientation`, `groupByField`, `defaultExportFormat`, `showToolbar`, `subGraph` | `parent: View`, `data: Collection`, `bands: ReportBand`, `charts: ReportPart`, `style: Style`, `res: Resource` | `onExport: Event`, `doc: OfficeDoc` |
| `report_band` | `design` | `ReportBand` | `bandKind` (`report_header`/`page_header`/`group_header`/`detail`/`group_footer`/`report_footer`/`subreport`), `title`, `groupByField`, `conditionExpr`, `pageBreakBefore`, `subGraph` | `parts: ReportPart`, `data: Collection`, `style: Style` | `out: ReportBand` |
| `report_field` | `design` | `ReportField` | `label`, `fieldKey`, `expr`, `aggregate` (`none`/`sum`/`avg`/`count`/`min`/`max`), `format` (`text`/`currency`/`percent`/`number`/`date`), `align`, `widthPct` | `data: Any`, `style: Style` | `out: ReportPart` |
| `report_chart` | `design` | `ReportChart` | `title`, `chartKind` (`bar`/`line`/`pie`/`area`/`kpi`), `labelField`, `valueField`, `aggregate`, `accentHex`, `widthPx`, `heightPx` | `data: Collection`, `style: Style` | `out: ReportPart` |

### Provable Forms Nodes (3 Kinds)

| Kind | Category | Label | Key Properties | Input Ports | Output Ports |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `form_builder` | `view` | `FormBuilder` | `title`, `subtitle`, `wizardMode`, `submitLabel`, `allowPdfExport`, `allowOfficeExport`, `showValidationSummary`, `subGraph` | `parent: View`, `sections: FormSection`, `fields: FormField`, `data: Any`, `style: Style`, `res: Resource` | `onSubmit: Event`, `onChange: Event`, `doc: OfficeDoc` |
| `form_section` | `design` | `FormSection` | `title`, `description`, `stepOrder`, `columns`, `collapsible`, `visibleExpr`, `subGraph` | `fields: FormField`, `style: Style` | `out: FormSection` |
| `form_field` | `design` | `FormField` | `fieldKey`, `label`, `fieldType` (`text`/`email`/`number`/`currency`/`date`/`select`/`checkbox`/`textarea`/`signature`/`rating`/`computed`), `required`, `defaultValue`, `options`, `min`, `max`, `regexPattern`, `visibleExpr`, `validationExpr`, `computedExpr` | `value: Any`, `style: Style` | `out: FormField`, `val: Any` |

### Full Office OpenXML & PDF Nodes (4 Kinds)

| Kind | Category | Label | Key Properties | Input Ports | Output Ports |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `office_document` | `view` | `OfficeDocument` | `title`, `subject`, `author`, `officeFormat` (`docx`/`xlsx`/`pptx`/`pdf`), `pageSize`, `themeHex`, `showFormatSwitcher`, `showPackageInspector`, `subGraph` | `parent: View`, `parts: OfficePart`, `richDoc: DocBlock`, `data: Collection`, `style: Style`, `res: Resource` | `onExport: Event`, `doc: OfficeDoc` |
| `office_sheet` | `design` | `OfficeSheet` | `sheetName`, `columns`, `staticRows`, `formulaRows`, `freezeHeaderRow`, `autoFilter`, `subGraph` | `data: Collection`, `style: Style` | `out: OfficePart` |
| `office_slide` | `design` | `OfficeSlide` | `title`, `subtitle`, `slideLayout` (`title`/`content`/`two_column`/`kpi_grid`/`chart`), `bullets`, `speakerNotes`, `accentHex`, `subGraph` | `data: Any`, `charts: ReportPart`, `style: Style` | `out: OfficePart` |
| `office_section` | `design` | `OfficeSection` | `heading`, `headingLevel`, `bodyMarkdown`, `headerText`, `footerText`, `watermarkText`, `pageBreakBefore`, `conditionExpr`, `subGraph` | `data: Any`, `blocks: DocBlock`, `style: Style` | `out: OfficePart` |

---

## 2. Typed Ports & Generic `SubProgram` Exports

Six dedicated port types enforce compile-time graph safety across all connections:

| Port Type | Color | Purpose |
| :--- | :--- | :--- |
| `ReportBand` | `#0f766e` | Connects `report_band` (or `subprogram.band`) into `report_document.bands` |
| `ReportPart` | `#14b8a6` | Connects `report_field` & `report_chart` into `report_band.parts` or `report_document.charts` |
| `FormSection` | `#6366f1` | Connects `form_section` (or `subprogram.form`) into `form_builder.sections` |
| `FormField` | `#818cf8` | Connects `form_field` into `form_section.fields` or `form_builder.fields` |
| `OfficePart` | `#185abd` | Connects `office_section`, `office_sheet`, `office_slide` (or `subprogram.office`) into `office_document.parts` |
| `OfficeDoc` | `#2563eb` | Exports evaluated document packages from `report_document`, `form_builder`, and `office_document` |

The generic `subprogram` node exposes three dedicated output ports (`band : ReportBand`, `form : FormSection`, `office : OfficePart`) so any reusable sub-report, sub-form, or Office appendix can be wired into multiple parent documents.

---

## 3. Zero-Dependency Binary Document Writers (`packages/core/src/office/`)

All binary writers live in `@leanui/core` and produce standards-compliant `Uint8Array` payloads with **zero npm dependencies**:

| Module | Exported Functions | Output Standard | Verification Magic Bytes |
| :--- | :--- | :--- | :--- |
| `zip.ts` | `buildOpenXmlZip(entries)` | PKZIP 2.0 (CRC-32, Store compression, Central Directory + EOCD) | `0x50 0x4B 0x03 0x04` (`PK\x03\x04`) |
| `pdf-writer.ts` | `buildVectorPdf(spec)` | Multi-page Vector PDF 1.4 (Helvetica/Bold Type1 fonts, colored banners, wrapped paragraphs, tables, vector bar charts, footers, xref table) | `%PDF-1.4` ... `%%EOF` |
| `docx-writer.ts` | `buildDocxPackage(spec)` | ECMA-376 WordprocessingML (`.docx`): `[Content_Types].xml`, `_rels/.rels`, `word/document.xml`, `word/styles.xml`, `word/header1.xml`, `word/footer1.xml`, `docProps/core.xml` | PKZIP + `word/document.xml` |
| `xlsx-writer.ts` | `buildXlsxPackage(spec)` | ECMA-376 SpreadsheetML (`.xlsx`): multi-sheet workbooks, shared styles, frozen headers, auto-filters, and real `<f>` Excel formula cells (`SUM`, `AVERAGE`, `COUNT`, `MIN`, `MAX`) | PKZIP + `xl/worksheets/sheet1.xml` |
| `pptx-writer.ts` | `buildPptxPackage(spec)` | ECMA-376 PresentationML (`.pptx`): 16:9 slide master, theme XML, per-slide `ppt/slides/slideN.xml`, bullet paragraphs, accent banners, and speaker notes | PKZIP + `ppt/slides/slide1.xml` |

---

## 4. Recursive Compilers, Live Evaluators & 8 Bidirectional Converters

Exported from `@leanui/core` (`packages/core/src/office/index.ts`):

- **Recursive Flattening**: `collectEffectiveOfficeReportFormNodes(graph)` recursively expands nested `subGraph` trees inside all 8 container nodes and generic `subprogram` nodes while preserving parent/child wiring.
- **Report Engine**:
  - `evaluateReportDocument(graph, reportNode, env)` → computes grouped buckets, aggregates (`sum`, `avg`, `count`, `min`, `max`), computed row fields, KPI cards, and chart series.
  - `renderReportChartSvg(chart, rows)` → produces crisp standalone vector SVG (`bar`, `line`, `pie`, `area`, `kpi`).
  - `exportReportToFormat(graph, reportNode, env, format)` → outputs `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.csv`, or `.json` (`Uint8Array` + MIME type + filename).
- **Provable Form Engine**:
  - `evaluateFormDocument(graph, formNode, env, values)` → evaluates `visibleExpr` conditional visibility, `computedExpr` derived fields, `required` / `min` / `max` / `regexPattern` / `validationExpr` errors, and step-by-step wizard validity.
  - `exportFormToFormat(graph, formNode, env, values, format)` → exports completed verified form payloads to `.pdf`, `.docx`, `.xlsx`, or `.json`.
- **Office Suite Engine**:
  - `evaluateOfficeDocument(graph, officeNode, env)` → compiles Word sections, Excel sheets (with live evaluated formula cells), PowerPoint slides, Vector PDF pages, and exposes the complete OpenXML package manifest (`entries: Array<{ path, sizeBytes, xmlPreview }>`).
- **8 Bidirectional `toSubGraph` Converters**:
  - `reportDocumentToSubGraph`, `reportBandToSubGraph`
  - `formBuilderToSubGraph`, `formSectionToSubGraph`
  - `officeDocumentToSubGraph`, `officeSheetToSubGraph`, `officeSlideToSubGraph`, `officeSectionToSubGraph`

---

## 5. Static Verifier Rules (`@leanui/verifier`)

Nine dedicated diagnostic rules catch structural, validation, and OpenXML defects before export:

| Code | Severity | Scope | Condition Checked |
| :--- | :--- | :--- | :--- |
| `RPT001` | `warning` / `error` | `report_document` | Report has no wired bands or sub-graph bands, or missing title |
| `RPT002` | `error` | `report_field` | Invalid `expr` expression syntax or unknown aggregate function |
| `RPT003` | `warning` / `error` | `report_chart` | Missing `labelField` or `valueField` on a bound chart |
| `FRM001` | `error` | `form_builder` / `form_field` | Duplicate `fieldKey` across sections/sub-forms in the same `FormBuilder` |
| `FRM002` | `error` | `form_field` | Unsatisfiable numeric bounds (`min > max`) or invalid `regexPattern` |
| `FRM003` | `error` | `form_field` / `form_section` | Invalid syntax in `visibleExpr`, `validationExpr`, or `computedExpr` |
| `OFF001` | `warning` / `error` | `office_document` | Office document has no wired parts (`office_section` / `office_sheet` / `office_slide`) or invalid format |
| `OFF002` | `error` | `office_sheet` | Excel sheet name exceeds 31 characters, contains forbidden characters (`[ ] : * ? / \`), or contains unbalanced formula parentheses |
| `OFF003` | `warning` | `office_slide` / `office_section` | Missing slide title or invalid `conditionExpr` expression syntax |

---

## 6. 5-Target CodeGen & Lean 4 Formal Proofs

All 5 CodeGen targets call shared helpers from `@leanui/codegen-common` (`office-emitters.ts`):

- **Lean 4 (`@leanui/codegen-lean`)**:
  - Emits typed structures (`ReportSpec`, `FormSubmission`, `OfficePackageSpec`)
  - Emits **decidable validation predicates & theorems** for every `FormBuilder` (`def <Form>_valid`, `theorem <Form>_bounds_decidable`, `theorem <Form>_min_le_max : ... := by decide`) and sheet-name length invariants (`sheetName.length <= 31`) for every `OfficeSheet`
- **React TSX (`@leanui/codegen-react`)**: Emits complete typed components (`<ReportDocumentView />`, `<ProvableFormWizard />`, `<OfficeSuitePublisher />`) with interactive state, wizard navigation, formula evaluation, and export buttons.
- **Standalone HTML (`@leanui/codegen-html`)**: Emits zero-dependency self-contained HTML/CSS/JS widgets with live grouping, validation, and client-side export triggers.
- **Uno 7 Platform C# (`@leanui/codegen-uno-reactor`)**: Emits C# MVUX/Markup views & strongly typed `ReportDocumentModel`, `FormWizardViewModel`, and `OfficePackageBuilder` records.
- **FerroUI Rust (`@leanui/codegen-ferroui`)**: Emits idiomatic Rust structs, `validate(&self) -> Result<(), Vec<String>>` form validators, and document builder views.
- **SVG Diagrams (`@leanui/codegen-diagrams`)**: Renders distinct themed badges and port connectors for all 11 node kinds (`REPORT`, `BAND`, `RFIELD`, `CHART`, `FORM`, `FSEC`, `FFIELD`, `OFFICE`, `SHEET`, `SLIDE`, `OSEC`).

---

## 7. Built-In Presets & Solution Templates

| Kind | ID | Highlights |
| :--- | :--- | :--- |
| Preset | `enterprise_reporting_studio` | Banded report (`ReportHeader`, `GroupHeader`, `SalesDetailBand` sub-program, `GroupFooter`), Bar & Pie SVG charts, reusable `ExecutiveSummarySubReport` (`SubProgram`), live `$30k APAC Deal` mutation, 6 export formats |
| Preset | `provable_forms_wizard` | 3-step verified onboarding wizard (`Step1Company`, `Step2Sizing`, reusable `ComplianceSignoffSubForm` `SubProgram`), conditional `EnterpriseSsoField`, computed `AnnualEstimateField` (`seats * 49 * 12`), `[1..500]` Lean 4 bounds, PDF/DOCX export |
| Preset | `office_suite_publisher` | Unified Word `.docx`, Excel `.xlsx` (`=SUM(B2:B5)`, `=AVERAGE(C2:C5)`), PowerPoint `.pptx`, Vector PDF, reusable `ReusableAppendixSubDoc` (`SubProgram`), and Live OpenXML Package Tree Inspector |
| Solution Template | `reporting_forms_starter` | 2 Projects · 3 Modules · Banded Reports + Provable Forms + Office Publisher + Scratchpad Lab |
| Solution Template | `enterprise_office_reporting_suite` | 3 Projects · 6 Modules · Shared VMs + Reports + Forms + Office Suite + Word Ribbon + Rich Proposal |
| Project Template | `reporting_forms_office_layer` | Dedicated Reporting, Forms & Office OpenXML project layer |
| Item Templates | `banded_report_studio`, `provable_wizard_form`, `office_openxml_suite` | Single-module starters under `Reports, Forms & Office` |
