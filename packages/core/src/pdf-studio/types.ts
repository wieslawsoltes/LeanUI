/**
 * LeanUI Reusable PDF Studio — Core Data Model (Zero DOM Dependencies)
 * Adobe Acrobat Pro / InDesign / PDF 1.7 / PDF/A-2b / PDF/UA-1 Class
 * Dual-Mode (Procedural Graph <-> WYSIWYG Multi-Page PDF) · Non-Destructive · Lean 4 + OWL Verified.
 */
import type { OntologyAnalysisReport } from '../ontology/types.js';

export type PdfPagePreset = 'A4' | 'Letter' | 'Legal' | 'A3' | 'Tabloid' | 'Custom';
export type PdfOrientation = 'portrait' | 'landscape';
export type PdfConformance = 'PDF-1.7' | 'PDF/A-2b' | 'PDF/UA-1';
export type PdfFontFamily = 'Helvetica' | 'Times-Roman' | 'Courier';
export type PdfSemanticTag = 'H1' | 'H2' | 'H3' | 'P' | 'Caption' | 'Table' | 'Figure' | 'Form' | 'Annot' | 'Artifact';

export interface PdfLayer {
  id: string;
  name: string;
  /** PDF 1.5 Optional Content Group (OCG) visibility */
  visible: boolean;
  locked: boolean;
  printable: boolean;
  color: string;
}

export interface PdfElementBase {
  id: string;
  name: string;
  layerId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotationDeg?: number;
  opacity?: number;
  locked?: boolean;
  semanticTag: PdfSemanticTag;
}

export interface PdfTextBlockElement extends PdfElementBase {
  kind: 'text_block';
  text: string;
  fontFamily: PdfFontFamily;
  fontSize: number;
  bold?: boolean;
  italic?: boolean;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
  color: string;
  backgroundColor?: string;
}

export interface PdfRectElement extends PdfElementBase {
  kind: 'rect';
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius?: number;
}

export interface PdfEllipseElement extends PdfElementBase {
  kind: 'ellipse';
  fill: string;
  stroke: string;
  strokeWidth: number;
}

export interface PdfLineElement extends PdfElementBase {
  kind: 'line';
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
  dashed?: boolean;
}

export interface PdfPathElement extends PdfElementBase {
  kind: 'path';
  /** SVG/PDF path command data relative to (x, y) */
  d: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

export interface PdfTableElement extends PdfElementBase {
  kind: 'table';
  headers: string[];
  rows: string[][];
  headerBg: string;
  headerColor: string;
  stripeBg: string;
  borderColor: string;
  fontSize: number;
}

export interface PdfImageElement extends PdfElementBase {
  kind: 'image';
  altText: string;
  caption?: string;
  dataUrl?: string;
  accentColor?: string;
}

export interface PdfBarChartElement extends PdfElementBase {
  kind: 'chart_bar';
  title: string;
  altText: string;
  labels: string[];
  values: number[];
  barColor: string;
}

export interface PdfFormTextElement extends PdfElementBase {
  kind: 'form_text';
  fieldName: string;
  label: string;
  value: string;
  placeholder?: string;
  required?: boolean;
}

export interface PdfFormCheckboxElement extends PdfElementBase {
  kind: 'form_checkbox';
  fieldName: string;
  label: string;
  checked: boolean;
}

export interface PdfFormSignatureElement extends PdfElementBase {
  kind: 'form_signature';
  fieldName: string;
  signerName: string;
  signedAt: string;
  verified: boolean;
}

export interface PdfAnnotNoteElement extends PdfElementBase {
  kind: 'annot_note';
  author: string;
  comment: string;
  color: string;
}

export interface PdfAnnotHighlightElement extends PdfElementBase {
  kind: 'annot_highlight';
  color: string;
  note?: string;
}

export interface PdfAnnotLinkElement extends PdfElementBase {
  kind: 'annot_link';
  label: string;
  url?: string;
  targetPageIndex?: number;
  color: string;
}

export interface PdfQrBarcodeElement extends PdfElementBase {
  kind: 'barcode_qr';
  payload: string;
  caption?: string;
  fgColor: string;
}

export type PdfElement =
  | PdfTextBlockElement
  | PdfRectElement
  | PdfEllipseElement
  | PdfLineElement
  | PdfPathElement
  | PdfTableElement
  | PdfImageElement
  | PdfBarChartElement
  | PdfFormTextElement
  | PdfFormCheckboxElement
  | PdfFormSignatureElement
  | PdfAnnotNoteElement
  | PdfAnnotHighlightElement
  | PdfAnnotLinkElement
  | PdfQrBarcodeElement;

export type PdfPageEffectKind =
  | 'watermark'
  | 'header_footer'
  | 'crop_bleed_marks'
  | 'bates_stamp'
  | 'redaction_mask';

export interface PdfPageEffect {
  id: string;
  kind: PdfPageEffectKind;
  name: string;
  enabled: boolean;
  /** Watermark / header / footer / Bates parameters */
  text?: string;
  headerLeft?: string;
  headerRight?: string;
  footerLeft?: string;
  footerRight?: string;
  prefix?: string;
  startNumber?: number;
  opacity?: number;
  angleDeg?: number;
  color?: string;
  fontSize?: number;
  /** Optional redaction rect in page pt */
  rect?: { x: number; y: number; width: number; height: number };
}

export interface PdfPage {
  id: string;
  label: string;
  preset: PdfPagePreset;
  orientation: PdfOrientation;
  /** Page width in PDF points (1 pt = 1/72 in; A4 = 595.28 x 841.89) */
  widthPt: number;
  heightPt: number;
  marginPt: number;
  bleedPt: number;
  backgroundColor: string;
  elements: PdfElement[];
}

export interface PdfBookmark {
  id: string;
  title: string;
  pageIndex: number;
  level: 1 | 2 | 3;
}

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string[];
  creator: string;
  pdfVersion: '1.7' | '2.0';
  conformance: PdfConformance;
  language: string;
}

export type PdfToolId =
  | 'select'
  | 'text_block'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'path'
  | 'table'
  | 'chart_bar'
  | 'image'
  | 'form_text'
  | 'form_checkbox'
  | 'form_signature'
  | 'annot_note'
  | 'annot_highlight'
  | 'barcode_qr'
  | 'hand';

export type PdfTemplateId =
  | 'technical_spec_report'
  | 'invoice_billing_pdf'
  | 'interactive_acroform'
  | 'blank_a4_pdf';

export interface PdfDocumentSnapshot {
  label: string;
  timestamp: number;
  pages: PdfPage[];
  layers: PdfLayer[];
  effects: PdfPageEffect[];
  bookmarks: PdfBookmark[];
  activePageIndex: number;
  selectedIds: string[];
}

export interface PdfDocument {
  id: string;
  metadata: PdfMetadata;
  pages: PdfPage[];
  layers: PdfLayer[];
  effects: PdfPageEffect[];
  bookmarks: PdfBookmark[];
  activePageIndex: number;
  activeLayerId: string;
  selectedIds: string[];
  activeTool: PdfToolId;
  zoom: number;
  showGrid: boolean;
  showMargins: boolean;
  showBleedMarks: boolean;
  historyPast: PdfDocumentSnapshot[];
  historyFuture: PdfDocumentSnapshot[];
}

export interface PdfBinaryInspection {
  valid: boolean;
  headerVersion: string;
  byteLength: number;
  objectCount: number;
  pageCount: number;
  hasXref: boolean;
  hasEof: boolean;
  hasAcroForm: boolean;
  hasOcgLayers: boolean;
  hasEmbeddedLeanUiStream: boolean;
  title: string;
  author: string;
  creator: string;
  warnings: string[];
}

export interface PdfTheoremResult {
  id: string;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
}

export interface PdfVerificationReport {
  ok: boolean;
  provedCount: number;
  warningCount: number;
  errorCount: number;
  pageCount: number;
  elementCount: number;
  acroFormFieldCount: number;
  pdfByteLength: number;
  summary: string;
  theorems: PdfTheoremResult[];
  ontology: OntologyAnalysisReport;
  lean4Spec: string;
}

export const PDF_PAGE_PRESET_DIMENSIONS: Record<Exclude<PdfPagePreset, 'Custom'>, { widthPt: number; heightPt: number }> = {
  A4: { widthPt: 595.28, heightPt: 841.89 },
  Letter: { widthPt: 612, heightPt: 792 },
  Legal: { widthPt: 612, heightPt: 1008 },
  A3: { widthPt: 841.89, heightPt: 1190.55 },
  Tabloid: { widthPt: 792, heightPt: 1224 }
};
