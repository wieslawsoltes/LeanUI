# Reporting, Provable Forms & Full Office OpenXML Guide

LeanUI unites **data-driven banded reporting**, **provable multi-step wizard forms**, and **genuine binary Office OpenXML (`.docx`, `.xlsx`, `.pptx`) + Vector PDF 1.4 publishing** into a single bottom-up node-graph architecture (from atomic `office_cell`, `office_run`, and `form_rule` nodes up through bands, wizard steps, sheets, slides, and complete document workbenches). Every part can be modeled visually as atomic graph nodes, encapsulated inside reusable drill-down **Sub-Programs (`↗`)**, verified statically and with **Lean 4 theorems**, rendered interactively in **Live Preview**, and exported to **all 5 CodeGen targets** (Lean 4, React TSX, Standalone HTML, Uno 7 C#, and FerroUI Rust).

<!-- diagram: studio-enterprise-reporting | Live Studio Snapshot 1 · Enterprise Banded Reporting Studio with Inline SVG Charts, Regional Groups & 6 Export Formats -->

<!-- diagram: studio-provable-forms | Live Studio Snapshot 2 · Provable Multi-Step Forms Wizard with Conditional Visibility, Computed Totals & Lean 4 Bounds -->

<!-- diagram: studio-office-suite-publisher | Live Studio Snapshot 3 · Full Office OpenXML Publisher (.docx / .xlsx / .pptx / PDF) & Live Package Tree Inspector -->

> [!TIP]
> **Try all three showcase apps immediately in Studio**: open the **Preset** dropdown in the top toolbar and pick:
> 1. **`Enterprise Reporting Studio (Banded + Charts + PDF/Office)`** (`enterprise_reporting_studio`)
> 2. **`Provable Multi-Step Forms Wizard (Conditional + SubForm)`** (`provable_forms_wizard`)
> 3. **`Full Office Suite Publisher (.docx / .xlsx / .pptx / PDF)`** (`office_suite_publisher`)

---

## Architecture Overview: One Graph → 4 Genuine Binary Formats + 5 CodeGen Targets

```text
  VIEWMODEL & DATA                COMPOSABLE DOCUMENT NODES                  LIVE PREVIEW & BINARY EXPORTERS
  ┌─────────────────────┐         ┌──────────────────────────────────┐       ┌──────────────────────────────────┐
  │ State & Computed    │────────▶│ ReportDocument / Band / Field    │──────▶│ Banded Report + Inline SVG Chart │
  │ Collection Datasets │────────▶│ ReportChart (Bar/Line/Pie/KPI)   │       │ Wizard Form + Live Validation    │
  │ DataSource / SQL    │────────▶│ FormBuilder / Section / Field    │──────▶│ Word / Excel / PPTX / OpenXML    │
  │ RichDoc / 2D / 3D   │────────▶│ OfficeDocument / Sheet / Slide   │       ├──────────────────────────────────┤
  │ SubProgram (↗)      │────────▶│ OfficeSection (Headers/Footers)  │──────▶│ ⬇ .pdf  (Native Vector PDF 1.4)  │
  └─────────────────────┘         └──────────────────────────────────┘       │ ⬇ .docx (Microsoft Word OOXML)   │
                                                │                            │ ⬇ .xlsx (Excel + Live Formulas)  │
                                                ▼                            │ ⬇ .pptx (PowerPoint Deck OOXML)  │
                                  VERIFIER (RPT/FRM/OFF) + LEAN 4            └──────────────────────────────────┘
```

All four document engines (`pdf-writer.ts`, `docx-writer.ts`, `xlsx-writer.ts`, `pptx-writer.ts`) run with **zero external runtime dependencies** directly in the browser and in Node.js on top of LeanUI's built-in PKZIP writer (`zip.ts`).

---

## Tutorial 1 · Data-Driven Banded Reporting (`enterprise_reporting_studio`)

Banded reports follow the classic Crystal Reports / SSRS / DevExpress band model, made reactive and formally verifiable in LeanUI's node graph.

### Step 1: Load the Reporting Showcase Preset
1. Open the **Preset** selector in the top toolbar and choose **`Enterprise Reporting Studio (Banded + Charts + PDF/Office)`**.
2. Notice the graph connects a live **`Collection` (`SalesDeals`)** and **`State` (`fiscalQuarter`)** directly to **`ReportDocument` (`QuarterlySalesReport`)** alongside **4 bands**, **2 inline vector charts**, and a **reusable `SubProgram` (`ExecutiveSummarySubReport`)** exporting `band : ReportBand`.

### Step 2: Inspect Band Types & Grouping
Each **`ReportBand`** node has a `bandKind` controlling where and how often it renders:

| `bandKind` | Renders When | Typical Content |
| :--- | :--- | :--- |
| `report_header` | Once at top of report | Executive title, KPI summary cards, report metadata |
| `page_header` | Top of every exported PDF page | Document number, running title, watermark |
| `group_header` | Start of each `groupByField` bucket (e.g. `region`) | Region title + group count badge |
| `detail` | Once per row in the bound `Collection` | Row-level `ReportField` columns (`account`, `revenue`, `marginPct`, computed `revenue * marginPct / 100`) |
| `group_footer` | End of each `groupByField` bucket | Group subtotals (`sum`, `avg`, `count`, `min`, `max`) |
| `report_footer` | Once at bottom of report | Grand totals, sign-off block, audit trail |
| `subreport` | Embedded reusable report section | Reusable `SubProgram` exporting `band : ReportBand` |

### Step 3: Drill Into the `SalesDetailBand` Sub-Program (`↗`)
1. Double-click **`SalesDetailBand`** on the graph canvas (or click **`↗ Enter Sub-Program`** in the Inspector).
2. Inside the sub-program, every column is an atomic **`ReportField`** node (`AccountCol`, `RevenueCol`, `MarginCol`, `NetProfitCol`) wired into `BandGroup` — complete with formatting (`currency`, `percent`, `number`, `date`) and live row expressions (`revenue * marginPct / 100`).
3. Click **`ƒ`** on `NetProfitCol` to edit its expression visually in the **Visual Logic Editor** — collection schema fields (`revenue`, `marginPct`) are automatically available and type-checked!
4. Click the breadcrumb **`← Return to Parent`** at the top of the canvas.

### Step 4: Live Data Mutation & 1-Click Binary Export
1. In the **Live Preview** pane, observe the **Total Revenue**, **Average Margin**, **Inline SVG Bar & Pie Charts**, and **Grouped Regional Tables** (`North America`, `EMEA`, `APAC`).
2. Click **`+ Record $30k APAC Deal`** — the `Collection` updates live, immediately recomputing KPI cards, SVG charts, regional subtotals, and grand totals!
3. Use the report toolbar to download genuine binary documents directly from the live evaluated dataset:
   - **`⬇ PDF`** — multi-page Vector PDF 1.4 (`%PDF-1.4 ... %%EOF`)
   - **`⬇ Word (.docx)`** — styled Microsoft Word document with headings & tables
   - **`⬇ Excel (.xlsx)`** — multi-column workbook with live Excel formulas
   - **`⬇ PowerPoint (.pptx)`** — executive slide deck with KPI bullets
   - **`⬇ CSV`** / **`⬇ JSON`** — raw structured data exports

---

## Tutorial 2 · Provable Multi-Step Forms & Sub-Forms (`provable_forms_wizard`)

LeanUI Forms are **provable** — every field's `required` constraint, numeric `min`/`max` bounds, `regexPattern`, conditional `visibleExpr`, and `computedExpr` are statically verified (`FRM001`–`FRM003`), checked live on every keystroke, and emitted as **decidable Lean 4 theorems** (`formValid : ... -> Bool`).

### Step 1: Load the Provable Forms Preset
1. Choose **`Provable Multi-Step Forms Wizard (Conditional + SubForm)`** from the **Preset** dropdown.
2. Notice the 3 wizard steps composed from:
   - **`FormSection` (`Step1Company`)** — Company Name, Admin Email, Deployment Tier (`Starter`, `Pro`, `Enterprise`)
   - **`FormSection` (`Step2Sizing`)** — Team Seats (`min: 1`, `max: 500`), Conditional **`EnterpriseSsoField`** (`visibleExpr: 'tier == "Enterprise"'`), and Computed **`AnnualEstimateField`** (`computedExpr: 'seats * 49 * 12'`)
   - Reusable **`SubProgram` (`ComplianceSignoffSubForm`)** exporting `form : FormSection` — Step 3 (`SOC 2 Type II` & `DPA Acceptance` checkboxes)

### Step 2: Test Conditional Visibility, Computed Fields & Lean 4 Bounds
1. In **Live Preview**, inspect Step 1 (**Company Profile**). Switch **Deployment Tier** from `Enterprise` to `Starter`.
2. Click **`Next →`** to advance to Step 2 (**Capacity & Security**):
   - **`Enterprise SSO Domain`** automatically hides because `tier == "Enterprise"` evaluates to `false`!
   - **`Estimated Annual Cost`** automatically displays **`$14,700`** (live evaluation of `seats * 49 * 12` for `25` seats).
   - Try typing `0` or `999` into **Team Seats** to watch the verified `[1..500]` bound error appear immediately and block submission.
3. Click **`Next →`** to reach Step 3 (**Compliance & Sign-Off** from `ComplianceSignoffSubForm`), review the fields, and click **`Submit Verified Onboarding`**.
4. The `onSubmit` port triggers the `SubmitOnboarding` `Action` node, incrementing **`Verified Submissions`** from `0 → 1`.
5. Click **`⬇ PDF`** or **`⬇ Word (.docx)`** in the form footer to export the completed, validated form payload as a formal archival document.

---

## Tutorial 3 · Full Office OpenXML Suite (`office_suite_publisher`)

LeanUI's **`OfficeDocument`** node builds real, standards-compliant **ECMA-376 OpenXML** archives (`.docx`, `.xlsx`, `.pptx`) and **Vector PDF 1.4** files directly from your visual node graph — combining **`OfficeSection`**, **`OfficeSheet`**, **`OfficeSlide`**, **`RichDocument`**, and **`Collection`** data.

### Step 1: Load the Office Suite Publisher Preset
1. Select **`Full Office Suite Publisher (.docx / .xlsx / .pptx / PDF)`** from the **Preset** dropdown.
2. Observe how one shared `QuarterlyRevenue` `Collection` feeds all 4 Office document views simultaneously:
   - **`OfficeSection` (`WordCoverSec`, `WordExecSec`)** → Microsoft Word (`.docx`)
   - **`OfficeSheet` (`RevenueSheet`, `SummarySheet`)** → Microsoft Excel (`.xlsx`) with live formula rows (`=SUM(B2:B5)`, `=AVERAGE(C2:C5)`)
   - **`OfficeSlide` (`TitleSlide`, `MetricsSlide`, `RoadmapSlide`)** → Microsoft PowerPoint (`.pptx`) with speaker notes & theme accents
   - **`SubProgram` (`ReusableAppendixSubDoc`)** exporting `office : OfficePart` → Shared governance appendix included across Word & PDF!

### Step 2: Switch Tabs & Inspect Live Formulas + OpenXML Package Tree
1. In **Live Preview**, switch between the built-in format tabs:
   - **`📄 Word (.docx)`** — paginated A4/Letter preview with headers, watermarks, sections, and bound tables
   - **`📊 Excel (.xlsx)`** — interactive spreadsheet grid showing both the formula bar (`=SUM(B2:B5)`) and live evaluated numeric results
   - **`📽 PowerPoint (.pptx)`** — 16:9 widescreen slide deck with slide navigation and speaker notes
   - **`📕 Vector PDF`** — page-accurate print preview
   - **`📦 OpenXML Tree`** — live PKZIP archive inspector showing exact internal ECMA-376 XML paths (`[Content_Types].xml`, `_rels/.rels`, `word/document.xml`, `xl/worksheets/sheet1.xml`, `ppt/slides/slide1.xml`, etc.) with byte sizes!
2. Click **`⬇ Word (.docx)`**, **`⬇ Excel (.xlsx)`**, **`⬇ PowerPoint (.pptx)`**, or **`⬇ PDF`** to download real binary files that open directly in Microsoft Office, LibreOffice, Apple Pages/Numbers/Keynote, Google Docs/Sheets/Slides, and Adobe Acrobat.

---

## Bidirectional Authoring: `⇄ To Nodes` & Reusable Sub-Programs (`↗`)

Every container node in this subsystem supports **instant bidirectional conversion** between inline properties and full visual node sub-graphs:

| Container Node | Drill-Down (`↗`) | `⇄ To Nodes` Converter | Exports Inside `SubProgram` |
| :--- | :--- | :--- | :--- |
| `report_document` | Yes | `reportDocumentToSubGraph` | `ReportBand` / `ReportPart` |
| `report_band` | Yes | `reportBandToSubGraph` | `ReportPart` |
| `form_builder` | Yes | `formBuilderToSubGraph` | `FormSection` / `FormField` |
| `form_section` | Yes | `formSectionToSubGraph` | `FormField` |
| `office_document` | Yes | `officeDocumentToSubGraph` | `OfficePart` |
| `office_sheet` | Yes | `officeSheetToSubGraph` | `OfficePart` |
| `office_slide` | Yes | `officeSlideToSubGraph` | `OfficePart` |
| `office_section` | Yes | `officeSectionToSubGraph` | `OfficePart` |

1. Select any container node and click **`⇄ To Nodes`** in the Inspector.
2. LeanUI materializes its inline configuration into atomic child nodes inside a nested `subGraph` and drills straight into the sub-canvas.
3. To share a band, form step, or Office appendix across multiple documents, drop a generic **`SubProgram`** node on your main canvas, wire its `band : ReportBand`, `form : FormSection`, or `office : OfficePart` output port, and double-click to author its visual sub-graph!

---

## Solution, Project & Item Templates

Spin up full multi-project document architectures from **Solution Explorer → New Solution / Add Project / Add Item**:

- **Solution Templates**:
  - **`Reporting & Provable Forms Starter`** (`reporting_forms_starter`) — 2 Projects, 3 Modules, Flow navigation, Side-by-Side Scratchpad Lab
  - **`Enterprise Reporting, Forms & Office OpenXML Suite`** (`enterprise_office_reporting_suite`) — 3 Projects, 6 Modules uniting Shared ViewModels, Banded Reports, Provable Forms, Office OpenXML Publisher, Office Ribbon Chrome, and Rich Text Proposals
- **Project Template**:
  - **`Reporting, Provable Forms & Office OpenXML Layer`** (`reporting_forms_office_layer`)
- **Item Templates**:
  - **`Data-Driven Banded Report & Sub-Report Studio`** (`banded_report_studio`)
  - **`Provable Multi-Step Wizard Form & Sub-Form`** (`provable_wizard_form`)
  - **`Full Office OpenXML Suite (.docx/.xlsx/.pptx/PDF)`** (`office_openxml_suite`)

---

## Next Steps

- Look up every port, binary writer API, verifier rule (`RPT001`–`OFF003`), and Lean 4 theorem signature in the **[Reporting, Forms & Office OpenXML Reference](./19-reporting-forms-office-reference.md)**.
- Combine your Office documents with an Office 365 command bar using the **[Office-Compatible Ribbon Control Guide](./guide-office-ribbon-control.md)**.
- Compose rich editorial paragraphs and callouts using the **[Rich Text Documents & Sub-Programs Guide](./guide-rich-text-documents.md)**.
