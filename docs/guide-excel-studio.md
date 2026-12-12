# Dual-Mode Microsoft Excel Studio (`.xlsx` OOXML + Formulas ⇄ Graph + Lean 4 + OWL 2)

LeanUI **Microsoft Excel Studio** brings full, non-destructive, dual-mode spreadsheet authoring and formal verification directly into the browser, Node CLI, and MCP Server — built on a **zero-DOM, reusable TypeScript engine** (`@leanui/core/excel-studio`) with real binary **ECMA-376 OpenXML (`.xlsx`)** encoding & decoding, **30+ live Excel functions**, embedded SVG charts, **ISO 32000-1 PDF 1.7** report compilation, **100% lossless bidirectional Graph ⇄ Excel sync**, reusable **OWL 2 RL / SHACL** Formula Knowledge Graph reasoning, and **10 machine-checked Lean 4.14.0 theorems**.

![Dual-Mode Microsoft Excel Studio — Live Financial P&L Model, Formula Bar & Embedded SVG Charts](assets/tutorials/excel-studio-wysiwyg.png)

---

## Architecture Overview

```mermaid
flowchart LR
  W["ExcelWorkbook Model\n(Sheets · Cells · Formulas · Named Ranges · Charts)"] --> FE["Live Formula DAG Engine\n(30+ Excel Functions · Cycle & Error Detection)"]
  W --> XC["Pure-TS PKZIP + ECMA-376 OOXML Codec\n(.xlsx Binary Encode / Decode / Inspect · CSV)"]
  W --> PDF["Excel → Binary PDF 1.7 Compiler\n(ISO 32000-1 Executive Report)"]
  W <--> GS["Lossless Graph ⇄ Excel Sync\n(excelWorkbookToSpecGraph ↔ specGraphToExcelWorkbook)"]
  FE --> OW["Reusable OWL 2 RL / SHACL Reasoner\n(Excel Formula KG · RDF Turtle · JSON-LD)"]
  FE --> LV["Formal Lean 4.14.0 Verifier\n(10/10 QED Theorems · 0 Sorry · 1-Click Auto-Repair)"]
```

---

## Key Capabilities

### 1. Real Binary ECMA-376 OpenXML (`.xlsx`) & CSV Codec
- **Zero external dependencies**: Pure-TS PKZIP archive writer/reader with CRC-32 checksums producing real `.xlsx` files containing `[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, `xl/sharedStrings.xml`, and `xl/worksheets/sheet*.xml`.
- **Round-trip fidelity**: Preserves cell values, formulas (`<f>`), cached evaluated outputs (`<v>`), number formats, bold/alignment styles, and multiple worksheets.
- **Structural Binary Inspector**: `inspectXlsxBinary(bytes)` verifies the PKZIP magic header (`PK\x03\x04`), required ECMA-376 OOXML XML parts, and worksheet inventory.
- **CSV & Binary PDF 1.7 Export**: Export any active sheet as RFC-4180 CSV or compile the entire multi-sheet workbook into a formatted binary **ISO 32000-1 PDF 1.7** report via `excelWorkbookToPdfDocument`.

### 2. Live Formula Engine & Exact Dependency DAG
Supports 30+ standard Excel functions with cross-sheet references (`Assumptions!B3`), A1 range expansion (`B4:E4`), Named Ranges (`TaxRate`, `QuarterlyRevenue`), and topological dependency evaluation:
- **Aggregation**: `SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `COUNTA`, `COUNTIF`, `SUMIF`, `PRODUCT`, `MEDIAN`
- **Logic & Guards**: `IF`, `IFERROR`, `AND`, `OR`, `NOT`, `ISBLANK`, `ISNUMBER`
- **Math**: `ROUND`, `ABS`, `FLOOR`, `CEIL`, `SQRT`, `POWER`, `MOD`
- **Text & Lookup**: `CONCAT`, `LEN`, `UPPER`, `LOWER`, `TRIM`, `LEFT`, `RIGHT`, `INDEX`, `MATCH`, `VLOOKUP`
- **Formal Error Tracking**: Detects `#CYCLE!`, `#DIV/0!`, `#REF!`, `#NAME?`, and `#VALUE!` and exposes precedent/dependent cell graphs directly in the `◈ Cell` inspector.

### 3. Live Procedural Node Graph ⇄ Excel Split Mode
Toggle **`◫ Graph ⇄ Excel`** (`excel_split`) to view and edit the spreadsheet alongside its live Studio Node Graph projection. Every worksheet, formula dependency edge, Named Range, chart, and Lean 4 invariant syncs losslessly in both directions.

![Side-by-Side Procedural Node Graph ⇄ Microsoft Excel Split](assets/tutorials/excel-studio-graph-split.png)

### 4. Reusable OWL 2 / SHACL Formula Knowledge Graph & 10 Formal Lean 4 Proofs
Every workbook is projected into LeanUI's shared `@leanui/core/ontology` engine (`Excel Formula KG` or `LeanUI Core Graph`), inferring classes (`xl:Workbook`, `xl:Worksheet`, `xl:FormulaCell`, `xl:NamedRange`, `xl:Chart`) and dependency triples (`xl:dependsOn`, `xl:inSheet`) exportable as **RDF Turtle (`.ttl`)** and **JSON-LD (`.jsonld`)**.

![Reusable OWL 2 / SHACL Excel Formula KG & 10 Formal Lean 4 Proofs](assets/tutorials/excel-studio-ontology-lean4.png)

| # | Lean 4 Theorem | What It Proves |
|---|---|---|
| 1 | `xl_ooxml_conformant` | Valid ECMA-376 PKZIP OpenXML archive with all required XML parts |
| 2 | `xl_non_empty_workbook` | At least one worksheet with unique valid Excel sheet names (≤ 31 chars) |
| 3 | `xl_valid_a1_references` | Every cell key is a canonical A1 coordinate within sheet bounds |
| 4 | `xl_formula_dag_acyclic` | Zero circular formula dependencies (`#CYCLE! = 0`) |
| 5 | `xl_zero_div_by_zero` | Zero `#DIV/0!` evaluation faults across all sheets |
| 6 | `xl_zero_ref_or_name_errors` | Zero `#REF!`, `#NAME?`, or `#VALUE!` evaluation faults |
| 7 | `xl_named_ranges_valid` | All Named Ranges resolve to valid target sheets and cell ranges |
| 8 | `xl_data_validation_compliant` | All cells with Data Validation constraints satisfy min/max/list rules |
| 9 | `xl_formula_dag_complete` | All formula precedents resolve cleanly inside the workbook DAG |
| 10 | `xl_ontology_owl_consistent` | OWL 2 RL + SHACL Formula Knowledge Graph has 0 violations |

---

## CLI Usage (`leanui excel` / `leanui xlsx`)

```bash
# Generate, verify, and export Financial P&L Model to .xlsx, .csv, .pdf, .ttl & .lean
leanui excel financial_pnl_model \
  --xlsx dist/pnl.xlsx \
  --csv dist/pnl.csv \
  --pdf dist/pnl.pdf \
  --ttl dist/pnl.ttl \
  --lean dist/pnl.lean

# Independently verify the emitted Lean 4.14.0 certificate
lean dist/pnl.lean
```

Available built-in templates: `financial_pnl_model`, `inventory_bom_tracker`, `project_kpi_scorecard`, `blank_workbook`.

---

## MCP Tools (Rule 11 Parity — 140 Total Tools)

- `leanui_excel_create_or_inspect` — Create from template or decode binary `.xlsx` (base64) / CSV
- `leanui_excel_edit_workbook` — Edit cells/formulas, add sheets, set Named Ranges, toggle conditional rules
- `leanui_excel_verify_and_repair` — Run all 10 Lean 4 + OWL theorems, 1-click Auto-Repair, emit `.lean`
- `leanui_excel_export` — Export binary `.xlsx` (base64 + OOXML inspection), CSV, binary PDF 1.7, and RDF Turtle
- `leanui_excel_sync_with_graph` — Lossless bidirectional `excel_to_graph` and `graph_to_excel` sync
