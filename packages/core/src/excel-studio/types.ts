/**
 * LeanUI Reusable Microsoft Excel OpenXML (.xlsx) Studio — Core Data Model (Zero DOM Dependencies)
 * Real OOXML SpreadsheetML (.xlsx ZIP) · Live Recalc Formula DAG · Conditional Formatting · Charts
 * Dual-Mode (Procedural Graph <-> WYSIWYG Spreadsheet) · Lean 4 + OWL 2 Verified.
 */
import type { OntologyAnalysisReport } from '../ontology/types.js';

export type ExcelNumberFormat = 'general' | 'currency' | 'percent' | 'number' | 'integer' | 'date';
export type ExcelCellAlign = 'left' | 'center' | 'right';
export type ExcelFormulaError = '#DIV/0!' | '#REF!' | '#CYCLE!' | '#NAME?' | '#VALUE!';

export interface ExcelDataValidation {
  type: 'range' | 'list';
  min?: number;
  max?: number;
  list?: string[];
}

export interface ExcelCell {
  /** Literal value (number/string/boolean) or Excel formula starting with '=' */
  raw: string | number | boolean;
  format?: ExcelNumberFormat;
  bold?: boolean;
  italic?: boolean;
  align?: ExcelCellAlign;
  bgColor?: string;
  textColor?: string;
  note?: string;
  validation?: ExcelDataValidation;
}

export interface ExcelEvaluatedCell {
  ref: string;
  raw: string | number | boolean;
  isFormula: boolean;
  value: number | string | boolean | null;
  display: string;
  error?: ExcelFormulaError;
  /** Qualified dependencies like "Sheet1!B2" */
  dependencies: string[];
}

export interface ExcelSheet {
  id: string;
  name: string;
  rowCount: number;
  colCount: number;
  frozenRows: number;
  frozenCols: number;
  colWidths: Record<number, number>;
  /** Sparse cell map keyed by uppercase A1 ref (e.g. "A1", "C7") */
  cells: Record<string, ExcelCell>;
  mergedRanges: string[];
  autoFilterRange?: string;
}

export type ExcelCondOp = 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'contains';

export interface ExcelConditionalFormatRule {
  id: string;
  name: string;
  sheetId: string;
  range: string;
  operator: ExcelCondOp;
  threshold: number | string;
  bgColor: string;
  textColor: string;
  enabled: boolean;
}

export interface ExcelEmbeddedChart {
  id: string;
  title: string;
  sheetId: string;
  kind: 'bar' | 'line' | 'pie';
  labelRange: string;
  valueRange: string;
  color: string;
}

export type ExcelTemplateId =
  | 'financial_pnl_model'
  | 'inventory_bom_tracker'
  | 'project_kpi_scorecard'
  | 'blank_workbook';

export interface ExcelWorkbookSnapshot {
  label: string;
  timestamp: number;
  sheets: ExcelSheet[];
  activeSheetIndex: number;
  selectedCell: { row: number; col: number };
  namedRanges: Record<string, string>;
  conditionalRules: ExcelConditionalFormatRule[];
  charts: ExcelEmbeddedChart[];
}

export interface ExcelWorkbook {
  id: string;
  title: string;
  author: string;
  createdAt: string;
  sheets: ExcelSheet[];
  activeSheetIndex: number;
  selectedCell: { row: number; col: number };
  namedRanges: Record<string, string>;
  conditionalRules: ExcelConditionalFormatRule[];
  charts: ExcelEmbeddedChart[];
  showFormulas: boolean;
  showGridlines: boolean;
  historyPast: ExcelWorkbookSnapshot[];
  historyFuture: ExcelWorkbookSnapshot[];
}

export interface ExcelEvaluatedWorkbook {
  sheets: Record<string, Record<string, ExcelEvaluatedCell>>;
  formulaCount: number;
  cellCount: number;
  cycleCount: number;
  divZeroCount: number;
  otherErrorCount: number;
}

export interface XlsxBinaryInspection {
  valid: boolean;
  byteLength: number;
  entryCount: number;
  entries: string[];
  hasContentTypes: boolean;
  hasWorkbookXml: boolean;
  worksheetCount: number;
  hasSharedStrings: boolean;
  hasStyles: boolean;
  hasEmbeddedLeanUiManifest: boolean;
  warnings: string[];
}

export interface ExcelTheoremResult {
  id: string;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
}

export interface ExcelVerificationReport {
  ok: boolean;
  provedCount: number;
  warningCount: number;
  errorCount: number;
  sheetCount: number;
  cellCount: number;
  formulaCount: number;
  xlsxByteLength: number;
  summary: string;
  theorems: ExcelTheoremResult[];
  evaluated: ExcelEvaluatedWorkbook;
  ontology: OntologyAnalysisReport;
  lean4Spec: string;
}
