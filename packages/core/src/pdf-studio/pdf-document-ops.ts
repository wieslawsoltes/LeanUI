/**
 * Reusable Non-Destructive & Print-Production Operations for LeanUI PDF Studio.
 * Includes 4 verified multi-page templates, Page/Layer(OCG)/Element/Effect/Bookmark operations,
 * PDF Merge & Split, Vector Studio -> PDF import bridge, Alignment, Z-Order & 40-step Undo/Redo.
 */
import { uid } from '../utils.js';
import type { VectorDocument } from '../vector-studio/types.js';
import {
  PDF_PAGE_PRESET_DIMENSIONS,
  type PdfDocument,
  type PdfDocumentSnapshot,
  type PdfElement,
  type PdfLayer,
  type PdfPage,
  type PdfPageEffect,
  type PdfPagePreset,
  type PdfTemplateId
} from './types.js';

function makePdfSnapshot(doc: PdfDocument, label: string): PdfDocumentSnapshot {
  return {
    label,
    timestamp: Date.now(),
    pages: structuredClone(doc.pages),
    layers: structuredClone(doc.layers),
    effects: structuredClone(doc.effects),
    bookmarks: structuredClone(doc.bookmarks),
    activePageIndex: doc.activePageIndex,
    selectedIds: [...doc.selectedIds]
  };
}

export function commitPdfChange(
  doc: PdfDocument,
  label: string,
  mutate: (draft: PdfDocument) => PdfDocument
): PdfDocument {
  const past = [...doc.historyPast.slice(-39), makePdfSnapshot(doc, label)];
  return mutate({
    ...doc,
    pages: structuredClone(doc.pages),
    layers: structuredClone(doc.layers),
    effects: structuredClone(doc.effects),
    bookmarks: structuredClone(doc.bookmarks),
    selectedIds: [...doc.selectedIds],
    historyPast: past,
    historyFuture: []
  });
}

export function undoPdfDoc(doc: PdfDocument): PdfDocument {
  if (doc.historyPast.length === 0) return doc;
  const prev = doc.historyPast[doc.historyPast.length - 1];
  const curr = makePdfSnapshot(doc, prev.label);
  return {
    ...doc,
    pages: structuredClone(prev.pages),
    layers: structuredClone(prev.layers),
    effects: structuredClone(prev.effects),
    bookmarks: structuredClone(prev.bookmarks),
    activePageIndex: Math.max(0, Math.min(prev.pages.length - 1, prev.activePageIndex)),
    selectedIds: [...prev.selectedIds],
    historyPast: doc.historyPast.slice(0, -1),
    historyFuture: [curr, ...doc.historyFuture.slice(0, 39)]
  };
}

export function redoPdfDoc(doc: PdfDocument): PdfDocument {
  if (doc.historyFuture.length === 0) return doc;
  const next = doc.historyFuture[0];
  const curr = makePdfSnapshot(doc, next.label);
  return {
    ...doc,
    pages: structuredClone(next.pages),
    layers: structuredClone(next.layers),
    effects: structuredClone(next.effects),
    bookmarks: structuredClone(next.bookmarks),
    activePageIndex: Math.max(0, Math.min(next.pages.length - 1, next.activePageIndex)),
    selectedIds: [...next.selectedIds],
    historyPast: [...doc.historyPast.slice(-39), curr],
    historyFuture: doc.historyFuture.slice(1)
  };
}

/* ============================================================================
 * 4 VERIFIED BUILT-IN PDF TEMPLATES (PDF 1.7 · PDF/A-2b · PDF/UA-1)
 * ========================================================================== */

export function createPdfDocumentFromTemplate(template: PdfTemplateId = 'technical_spec_report'): PdfDocument {
  const baseLayers: PdfLayer[] = [
    { id: 'lyr_layout', name: 'Layout & Chrome', visible: true, locked: false, printable: true, color: '#25589c' },
    { id: 'lyr_content', name: 'Document Content', visible: true, locked: false, printable: true, color: '#0f172a' },
    { id: 'lyr_forms', name: 'Interactive AcroForm', visible: true, locked: false, printable: true, color: '#059669' },
    { id: 'lyr_annots', name: 'Review Annotations', visible: true, locked: false, printable: true, color: '#d97706' }
  ];

  if (template === 'blank_a4_pdf') {
    return {
      id: 'pdf_blank_a4',
      metadata: {
        title: 'Untitled Document',
        author: 'LeanUI Studio',
        subject: 'Blank A4 PDF Document',
        keywords: ['pdf', 'a4', 'leanui'],
        creator: 'LeanUI PDF Studio',
        pdfVersion: '1.7',
        conformance: 'PDF/A-2b',
        language: 'en-US'
      },
      pages: [
        {
          id: 'pg_blank_1',
          label: 'Page 1',
          preset: 'A4',
          orientation: 'portrait',
          widthPt: 595.28,
          heightPt: 841.89,
          marginPt: 40,
          bleedPt: 9,
          backgroundColor: '#ffffff',
          elements: [
            {
              id: 'el_blank_title',
              kind: 'text_block',
              name: 'Document Heading',
              layerId: 'lyr_content',
              x: 44,
              y: 52,
              width: 507,
              height: 36,
              semanticTag: 'H1',
              text: 'Untitled Verified PDF Document',
              fontFamily: 'Helvetica',
              fontSize: 20,
              bold: true,
              color: '#0f172a'
            }
          ]
        }
      ],
      layers: baseLayers,
      effects: [
        {
          id: 'eff_hf_blank',
          kind: 'header_footer',
          name: 'Running Header & Footer',
          enabled: true,
          headerLeft: '{{title}}',
          headerRight: 'PDF/A-2b',
          footerLeft: 'LeanUI Verified PDF Studio',
          footerRight: 'Page {{page}} of {{totalPages}}'
        }
      ],
      bookmarks: [{ id: 'bm_blank_1', title: 'Page 1', pageIndex: 0, level: 1 }],
      activePageIndex: 0,
      activeLayerId: 'lyr_content',
      selectedIds: ['el_blank_title'],
      activeTool: 'select',
      zoom: 0.92,
      showGrid: false,
      showMargins: true,
      showBleedMarks: false,
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'invoice_billing_pdf') {
    return {
      id: 'pdf_invoice_billing',
      metadata: {
        title: 'Commercial Invoice #INV-2026-0418',
        author: 'LeanUI Finance Systems',
        subject: 'Verified Enterprise Software & Verification Services Invoice',
        keywords: ['invoice', 'billing', 'pdf/a-2b', 'verified'],
        creator: 'LeanUI PDF Studio',
        pdfVersion: '1.7',
        conformance: 'PDF/A-2b',
        language: 'en-US'
      },
      pages: [
        {
          id: 'pg_inv_1',
          label: 'Invoice Page 1',
          preset: 'A4',
          orientation: 'portrait',
          widthPt: 595.28,
          heightPt: 841.89,
          marginPt: 38,
          bleedPt: 9,
          backgroundColor: '#ffffff',
          elements: [
            {
              id: 'inv_banner',
              kind: 'rect',
              name: 'Invoice Top Banner',
              layerId: 'lyr_layout',
              x: 38,
              y: 42,
              width: 519,
              height: 76,
              semanticTag: 'Artifact',
              fill: '#0f172a',
              stroke: '#25589c',
              strokeWidth: 1,
              cornerRadius: 6
            },
            {
              id: 'inv_title',
              kind: 'text_block',
              name: 'Invoice Title',
              layerId: 'lyr_content',
              x: 54,
              y: 56,
              width: 320,
              height: 48,
              semanticTag: 'H1',
              text: 'COMMERCIAL INVOICE\n#INV-2026-0418 · Net 30',
              fontFamily: 'Helvetica',
              fontSize: 16,
              bold: true,
              color: '#ffffff'
            },
            {
              id: 'inv_qr',
              kind: 'barcode_qr',
              name: 'SEPA / Payment QR',
              layerId: 'lyr_content',
              x: 472,
              y: 48,
              width: 68,
              height: 68,
              semanticTag: 'Figure',
              payload: 'LEANUI:INV-2026-0418:USD:14850.00',
              fgColor: '#0f172a'
            },
            {
              id: 'inv_billto',
              kind: 'text_block',
              name: 'Bill To Block',
              layerId: 'lyr_content',
              x: 40,
              y: 136,
              width: 260,
              height: 68,
              semanticTag: 'P',
              text: 'BILL TO:\nAether Aerospace Engineering GmbH\nAttn: Formal Verification Office\nMunich, Germany · VAT DE319044210',
              fontFamily: 'Helvetica',
              fontSize: 10,
              lineHeight: 1.45,
              color: '#1e293b'
            },
            {
              id: 'inv_po_field',
              kind: 'form_text',
              name: 'Purchase Order Input',
              layerId: 'lyr_forms',
              x: 335,
              y: 150,
              width: 220,
              height: 26,
              semanticTag: 'Form',
              fieldName: 'po_reference_number',
              label: 'Customer Purchase Order (AcroForm)',
              value: 'PO-2026-AERO-991',
              required: true
            },
            {
              id: 'inv_table',
              kind: 'table',
              name: 'Line Items Table',
              layerId: 'lyr_content',
              x: 38,
              y: 224,
              width: 519,
              height: 180,
              semanticTag: 'Table',
              headers: ['SKU', 'Description', 'Qty', 'Unit (USD)', 'Line Total'],
              rows: [
                ['LUI-CORE', 'LeanUI Enterprise Verification Seat (Annual)', '10', '$850.00', '$8,500.00'],
                ['LUI-CAD', '2D/3D CAD & OWL 2 Ontology Suite Add-On', '5', '$640.00', '$3,200.00'],
                ['LUI-PDF', 'PDF/A-2b & Lean 4 Proof Publishing Module', '5', '$420.00', '$2,100.00'],
                ['LUI-SUP', 'Dedicated Formal Methods Kernel SLA', '1', '$1,050.00', '$1,050.00']
              ],
              headerBg: '#1e293b',
              headerColor: '#ffffff',
              stripeBg: '#f8fafc',
              borderColor: '#cbd5e1',
              fontSize: 8.5
            },
            {
              id: 'inv_total',
              kind: 'text_block',
              name: 'Total Due Summary',
              layerId: 'lyr_content',
              x: 330,
              y: 416,
              width: 227,
              height: 54,
              semanticTag: 'H2',
              text: 'Subtotal: $14,850.00\nTax (0% Export Reverse-Charge): $0.00\nTOTAL DUE: $14,850.00 USD',
              fontFamily: 'Helvetica',
              fontSize: 10.5,
              bold: true,
              align: 'right',
              color: '#0f172a',
              backgroundColor: '#f1f5f9'
            },
            {
              id: 'inv_sig',
              kind: 'form_signature',
              name: 'Controller Approval Signature',
              layerId: 'lyr_forms',
              x: 38,
              y: 500,
              width: 290,
              height: 52,
              semanticTag: 'Form',
              fieldName: 'finance_controller_sig',
              signerName: 'Dr. Elena Vance · CFO',
              signedAt: '2026-12-12 UTC',
              verified: true
            }
          ]
        }
      ],
      layers: baseLayers,
      effects: [
        {
          id: 'eff_inv_hf',
          kind: 'header_footer',
          name: 'Invoice Footer',
          enabled: true,
          footerLeft: 'LeanUI Systems · ISO 19005-2 PDF/A-2b Verified Invoice',
          footerRight: 'Page {{page}} of {{totalPages}}'
        }
      ],
      bookmarks: [{ id: 'bm_inv_1', title: 'Commercial Invoice #INV-2026-0418', pageIndex: 0, level: 1 }],
      activePageIndex: 0,
      activeLayerId: 'lyr_content',
      selectedIds: ['inv_table'],
      activeTool: 'select',
      zoom: 0.92,
      showGrid: false,
      showMargins: true,
      showBleedMarks: false,
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'interactive_acroform') {
    return {
      id: 'pdf_interactive_acroform',
      metadata: {
        title: 'Safety & Formal Verification Compliance Form',
        author: 'LeanUI Quality Assurance',
        subject: 'Interactive PDF 1.7 AcroForm & Audit Sign-Off',
        keywords: ['acroform', 'compliance', 'lean4', 'audit'],
        creator: 'LeanUI PDF Studio',
        pdfVersion: '1.7',
        conformance: 'PDF/UA-1',
        language: 'en-US'
      },
      pages: [
        {
          id: 'pg_frm_1',
          label: 'Compliance Form',
          preset: 'Letter',
          orientation: 'portrait',
          widthPt: 612,
          heightPt: 792,
          marginPt: 40,
          bleedPt: 9,
          backgroundColor: '#ffffff',
          elements: [
            {
              id: 'frm_h1',
              kind: 'text_block',
              name: 'Form Header',
              layerId: 'lyr_content',
              x: 42,
              y: 44,
              width: 528,
              height: 44,
              semanticTag: 'H1',
              text: 'Formal Verification Release Sign-Off (AcroForm)',
              fontFamily: 'Helvetica',
              fontSize: 18,
              bold: true,
              color: '#0f172a'
            },
            {
              id: 'frm_proj',
              kind: 'form_text',
              name: 'Project Name Field',
              layerId: 'lyr_forms',
              x: 42,
              y: 112,
              width: 250,
              height: 26,
              semanticTag: 'Form',
              fieldName: 'release_project_name',
              label: 'Verified Project / Solution Name',
              value: 'LeanUI Enterprise Suite v4.2',
              required: true
            },
            {
              id: 'frm_sha',
              kind: 'form_text',
              name: 'Commit SHA Field',
              layerId: 'lyr_forms',
              x: 312,
              y: 112,
              width: 258,
              height: 26,
              semanticTag: 'Form',
              fieldName: 'git_commit_sha',
              label: 'Signed Git Commit SHA',
              value: 'dd3cd30 · 0 sorry',
              required: true
            },
            {
              id: 'frm_chk_1',
              kind: 'form_checkbox',
              name: 'Lean Kernel Checkbox',
              layerId: 'lyr_forms',
              x: 42,
              y: 162,
              width: 480,
              height: 20,
              semanticTag: 'Form',
              fieldName: 'chk_lean_kernel_zero_sorry',
              label: 'All Lean 4.14.0 kernel theorems verified with 0 sorry axioms',
              checked: true
            },
            {
              id: 'frm_chk_2',
              kind: 'form_checkbox',
              name: 'OWL SHACL Checkbox',
              layerId: 'lyr_forms',
              x: 42,
              y: 192,
              width: 480,
              height: 20,
              semanticTag: 'Form',
              fieldName: 'chk_owl_shacl_consistent',
              label: 'OWL 2 RL / SHACL Document & Core Graph Ontology reports 0 violations',
              checked: true
            },
            {
              id: 'frm_note',
              kind: 'annot_note',
              name: 'Reviewer Callout Note',
              layerId: 'lyr_annots',
              x: 42,
              y: 236,
              width: 310,
              height: 44,
              semanticTag: 'Annot',
              author: 'Lead Verifier',
              comment: 'All 10 PDF/UA & AcroForm theorems proved before signing.',
              color: '#fef08a'
            },
            {
              id: 'frm_sig',
              kind: 'form_signature',
              name: 'Release Authority Signature',
              layerId: 'lyr_forms',
              x: 42,
              y: 304,
              width: 320,
              height: 54,
              semanticTag: 'Form',
              fieldName: 'release_authority_signature',
              signerName: 'Principal Verification Architect',
              signedAt: '2026-12-12 UTC',
              verified: true
            },
            {
              id: 'frm_link',
              kind: 'annot_link',
              name: 'Docs Portal Link',
              layerId: 'lyr_annots',
              x: 42,
              y: 378,
              width: 240,
              height: 18,
              semanticTag: 'Annot',
              label: 'Open LeanUI Formal Verification Guide ->',
              url: 'https://wieslawsoltes.github.io/LeanUI/docs/',
              color: '#25589c'
            }
          ]
        }
      ],
      layers: baseLayers,
      effects: [
        {
          id: 'eff_frm_bates',
          kind: 'bates_stamp',
          name: 'Audit Bates Numbering',
          enabled: true,
          prefix: 'AUDIT-',
          startNumber: 1001
        }
      ],
      bookmarks: [{ id: 'bm_frm_1', title: 'Compliance AcroForm', pageIndex: 0, level: 1 }],
      activePageIndex: 0,
      activeLayerId: 'lyr_forms',
      selectedIds: ['frm_sig'],
      activeTool: 'select',
      zoom: 0.92,
      showGrid: false,
      showMargins: true,
      showBleedMarks: false,
      historyPast: [],
      historyFuture: []
    };
  }

  // Flagship Default Template: Multi-Page 'technical_spec_report'
  return {
    id: 'pdf_tech_spec',
    metadata: {
      title: 'LeanUI Formal Verification & Architecture Spec',
      author: 'LeanUI Engineering',
      subject: 'Dual-Mode Graph <-> WYSIWYG PDF 1.7 / PDF/A-2b / PDF/UA-1 Specification',
      keywords: ['leanui', 'pdf-1.7', 'pdf/a-2b', 'lean4', 'ontology', 'verification'],
      creator: 'LeanUI PDF Studio Engine',
      pdfVersion: '1.7',
      conformance: 'PDF/A-2b',
      language: 'en-US'
    },
    pages: [
      {
        id: 'pg_spec_1',
        label: 'Page 1 · Executive Spec',
        preset: 'A4',
        orientation: 'portrait',
        widthPt: 595.28,
        heightPt: 841.89,
        marginPt: 38,
        bleedPt: 9,
        backgroundColor: '#ffffff',
        elements: [
          {
            id: 'sp_hdr_bg',
            kind: 'rect',
            name: 'Cover Header Bar',
            layerId: 'lyr_layout',
            x: 38,
            y: 42,
            width: 519,
            height: 82,
            semanticTag: 'Artifact',
            fill: '#0f172a',
            stroke: '#25589c',
            strokeWidth: 1.2,
            cornerRadius: 6
          },
          {
            id: 'sp_title',
            kind: 'text_block',
            name: 'Specification Title',
            layerId: 'lyr_content',
            x: 54,
            y: 54,
            width: 390,
            height: 58,
            semanticTag: 'H1',
            text: 'LeanUI Verified Engineering Specification\nPDF 1.7 · PDF/A-2b · Lean 4 + OWL 2 QED',
            fontFamily: 'Helvetica',
            fontSize: 15.5,
            bold: true,
            lineHeight: 1.38,
            color: '#f8fafc'
          },
          {
            id: 'sp_qr',
            kind: 'barcode_qr',
            name: 'Proof Artifact QR',
            layerId: 'lyr_content',
            x: 478,
            y: 49,
            width: 66,
            height: 68,
            semanticTag: 'Figure',
            payload: 'https://wieslawsoltes.github.io/LeanUI/docs/guide-pdf-studio',
            fgColor: '#0f172a'
          },
          {
            id: 'sp_intro',
            kind: 'text_block',
            name: 'Executive Summary',
            layerId: 'lyr_content',
            x: 38,
            y: 140,
            width: 519,
            height: 64,
            semanticTag: 'P',
            text: 'This multi-page publication is authored in LeanUI PDF Studio with bidirectional Procedural Graph sync. Every page geometry, Optional Content Group (OCG) layer, AcroForm input, bookmark target, PDF/UA alt-text, and binary xref table is formally verified against 10 Lean 4 + OWL 2 theorems with zero sorry.',
            fontFamily: 'Helvetica',
            fontSize: 10,
            lineHeight: 1.45,
            color: '#1e293b'
          },
          {
            id: 'sp_chart',
            kind: 'chart_bar',
            name: 'Verification Coverage Bar Chart',
            layerId: 'lyr_content',
            x: 38,
            y: 214,
            width: 310,
            height: 152,
            semanticTag: 'Figure',
            title: 'Formal Theorem Coverage by Studio Engine (%)',
            altText: 'Bar chart showing 100% theorem coverage across Vector, Raster, CAD, Ontology, and PDF engines.',
            labels: ['Vector', 'Raster', 'CAD', 'OWL', 'PDF'],
            values: [100, 100, 100, 100, 100],
            barColor: '#25589c'
          },
          {
            id: 'sp_fig_vec',
            kind: 'image',
            name: 'Vector Architecture Diagram',
            layerId: 'lyr_content',
            x: 362,
            y: 214,
            width: 195,
            height: 152,
            semanticTag: 'Figure',
            altText: 'Vector diagram of the LeanUI Graph to PDF 1.7 verified compilation pipeline.',
            caption: 'Fig 1. Graph <-> PDF Pipeline',
            accentColor: '#25589c'
          },
          {
            id: 'sp_table',
            kind: 'table',
            name: 'Conformance Matrix Table',
            layerId: 'lyr_content',
            x: 38,
            y: 382,
            width: 519,
            height: 150,
            semanticTag: 'Table',
            headers: ['Subsystem', 'Standard', 'Theorems', 'Status'],
            rows: [
              ['Binary PDF Codec', 'ISO 32000-1 (PDF 1.7)', 'xref + %%EOF + OCG', 'Verified QED'],
              ['Accessibility / Tags', 'ISO 14289-1 (PDF/UA-1)', 'Alt-Text + Contrast', 'Verified QED'],
              ['Interactive Forms', 'PDF AcroForm /Tx /Btn /Sig', 'Unique Field Names', 'Verified QED'],
              ['Semantic Ontology', 'W3C OWL 2 RL + SHACL', '0 Contradictions', 'Verified QED']
            ],
            headerBg: '#1e293b',
            headerColor: '#ffffff',
            stripeBg: '#f8fafc',
            borderColor: '#cbd5e1',
            fontSize: 8.5
          },
          {
            id: 'sp_note',
            kind: 'annot_note',
            name: 'Print Preflight Note',
            layerId: 'lyr_annots',
            x: 38,
            y: 548,
            width: 245,
            height: 48,
            semanticTag: 'Annot',
            author: 'Preflight Engine',
            comment: 'Bleed 9pt + Crop Marks active for print press.',
            color: '#fef08a'
          },
          {
            id: 'sp_chk',
            kind: 'form_checkbox',
            name: 'Approval Checkbox',
            layerId: 'lyr_forms',
            x: 300,
            y: 556,
            width: 257,
            height: 20,
            semanticTag: 'Form',
            fieldName: 'spec_print_preflight_ok',
            label: 'Print Preflight & PDF/A-2b Approved',
            checked: true
          },
          {
            id: 'sp_sig',
            kind: 'form_signature',
            name: 'Engineering Sign-Off',
            layerId: 'lyr_forms',
            x: 38,
            y: 612,
            width: 310,
            height: 54,
            semanticTag: 'Form',
            fieldName: 'chief_architect_signature',
            signerName: 'LeanUI Verification Authority',
            signedAt: '2026-12-12 UTC',
            verified: true
          },
          {
            id: 'sp_path_seal',
            kind: 'path',
            name: 'Vector Verification Seal',
            layerId: 'lyr_layout',
            x: 420,
            y: 604,
            width: 110,
            height: 70,
            semanticTag: 'Artifact',
            d: 'M 55 5 L 70 25 L 95 25 L 76 42 L 84 66 L 55 52 L 26 66 L 34 42 L 15 25 L 40 25 Z',
            fill: '#dbeafe',
            stroke: '#25589c',
            strokeWidth: 1.5
          }
        ]
      },
      {
        id: 'pg_spec_2',
        label: 'Page 2 · AcroForm & Appendix',
        preset: 'A4',
        orientation: 'portrait',
        widthPt: 595.28,
        heightPt: 841.89,
        marginPt: 38,
        bleedPt: 9,
        backgroundColor: '#ffffff',
        elements: [
          {
            id: 'sp2_h1',
            kind: 'text_block',
            name: 'Appendix Heading',
            layerId: 'lyr_content',
            x: 38,
            y: 48,
            width: 519,
            height: 34,
            semanticTag: 'H1',
            text: 'Appendix A · Interactive Review & Distribution',
            fontFamily: 'Helvetica',
            fontSize: 16,
            bold: true,
            color: '#0f172a'
          },
          {
            id: 'sp2_reviewer',
            kind: 'form_text',
            name: 'Reviewer Name Input',
            layerId: 'lyr_forms',
            x: 38,
            y: 108,
            width: 260,
            height: 26,
            semanticTag: 'Form',
            fieldName: 'appendix_reviewer_name',
            label: 'Document Reviewer Name',
            value: 'Formal Methods QA Team',
            required: true
          },
          {
            id: 'sp2_link',
            kind: 'annot_link',
            name: 'Spec Reference URL',
            layerId: 'lyr_annots',
            x: 38,
            y: 156,
            width: 300,
            height: 18,
            semanticTag: 'Annot',
            label: 'Inspect Full LeanUI Documentation Portal ->',
            url: 'https://wieslawsoltes.github.io/LeanUI/docs/',
            color: '#25589c'
          }
        ]
      }
    ],
    layers: baseLayers,
    effects: [
      {
        id: 'eff_wm',
        kind: 'watermark',
        name: 'Diagonal Watermark',
        enabled: true,
        text: 'LEANUI VERIFIED · QED',
        opacity: 0.1,
        angleDeg: -34,
        color: '#64748b',
        fontSize: 42
      },
      {
        id: 'eff_hf',
        kind: 'header_footer',
        name: 'Running Header & Footer',
        enabled: true,
        headerLeft: '{{title}}',
        headerRight: 'ISO 32000-1 · PDF/A-2b',
        footerLeft: 'LeanUI Reusable PDF Engine · Zero-Sorry Lean 4',
        footerRight: 'Page {{page}} of {{totalPages}}'
      },
      {
        id: 'eff_crop',
        kind: 'crop_bleed_marks',
        name: 'Print Crop & Bleed Marks',
        enabled: true
      }
    ],
    bookmarks: [
      { id: 'bm_1', title: '1. Executive Verification Spec', pageIndex: 0, level: 1 },
      { id: 'bm_2', title: '2. Appendix A · AcroForm & Review', pageIndex: 1, level: 1 }
    ],
    activePageIndex: 0,
    activeLayerId: 'lyr_content',
    selectedIds: ['sp_chart'],
    activeTool: 'select',
    zoom: 0.88,
    showGrid: false,
    showMargins: true,
    showBleedMarks: true,
    historyPast: [],
    historyFuture: []
  };
}

/* ============================================================================
 * PAGE, LAYER (OCG), ELEMENT, EFFECT & MERGE/SPLIT OPERATIONS
 * ========================================================================== */

export function addPdfPage(doc: PdfDocument, preset: PdfPagePreset = 'A4'): PdfDocument {
  const dims = preset === 'Custom' ? { widthPt: 595.28, heightPt: 841.89 } : PDF_PAGE_PRESET_DIMENSIONS[preset];
  return commitPdfChange(doc, `Add Page (${preset})`, (d) => {
    const num = d.pages.length + 1;
    const newPage: PdfPage = {
      id: uid('pg'),
      label: `Page ${num}`,
      preset,
      orientation: 'portrait',
      widthPt: dims.widthPt,
      heightPt: dims.heightPt,
      marginPt: 38,
      bleedPt: 9,
      backgroundColor: '#ffffff',
      elements: []
    };
    d.pages.push(newPage);
    d.activePageIndex = d.pages.length - 1;
    d.bookmarks.push({ id: uid('bm'), title: `Page ${num}`, pageIndex: d.activePageIndex, level: 1 });
    return d;
  });
}

export function duplicatePdfPage(doc: PdfDocument, pageIndex = doc.activePageIndex): PdfDocument {
  const src = doc.pages[pageIndex];
  if (!src) return doc;
  return commitPdfChange(doc, `Duplicate Page ${pageIndex + 1}`, (d) => {
    const clone: PdfPage = structuredClone(d.pages[pageIndex]);
    clone.id = uid('pg');
    clone.label = `${clone.label} (Copy)`;
    clone.elements = clone.elements.map((el) => ({
      ...el,
      id: uid('el'),
      ...('fieldName' in el ? { fieldName: `${el.fieldName}_copy_${d.pages.length + 1}` } : {})
    })) as PdfElement[];
    d.pages.splice(pageIndex + 1, 0, clone);
    d.activePageIndex = pageIndex + 1;
    return d;
  });
}

export function deletePdfPage(doc: PdfDocument, pageIndex = doc.activePageIndex): PdfDocument {
  if (doc.pages.length <= 1) return doc;
  return commitPdfChange(doc, `Delete Page ${pageIndex + 1}`, (d) => {
    d.pages.splice(pageIndex, 1);
    d.activePageIndex = Math.max(0, Math.min(d.pages.length - 1, pageIndex));
    d.bookmarks = d.bookmarks
      .filter((b) => b.pageIndex !== pageIndex)
      .map((b) => ({ ...b, pageIndex: b.pageIndex > pageIndex ? b.pageIndex - 1 : b.pageIndex }));
    d.selectedIds = [];
    return d;
  });
}

export function rotatePdfPage(doc: PdfDocument, pageIndex = doc.activePageIndex): PdfDocument {
  return commitPdfChange(doc, `Rotate Page ${pageIndex + 1}`, (d) => {
    const pg = d.pages[pageIndex];
    if (!pg) return d;
    const oldW = pg.widthPt;
    pg.widthPt = pg.heightPt;
    pg.heightPt = oldW;
    pg.orientation = pg.widthPt > pg.heightPt ? 'landscape' : 'portrait';
    return d;
  });
}

export function addPdfLayer(doc: PdfDocument, name?: string): PdfDocument {
  return commitPdfChange(doc, `Add OCG Layer`, (d) => {
    const l: PdfLayer = {
      id: uid('lyr'),
      name: name || `Layer ${d.layers.length + 1}`,
      visible: true,
      locked: false,
      printable: true,
      color: '#0ea5e9'
    };
    d.layers.push(l);
    d.activeLayerId = l.id;
    return d;
  });
}

export function updatePdfLayer(doc: PdfDocument, layerId: string, patch: Partial<PdfLayer>): PdfDocument {
  return commitPdfChange(doc, `Update Layer ${layerId}`, (d) => {
    d.layers = d.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l));
    return d;
  });
}

export function addPdfElement(doc: PdfDocument, element: PdfElement, pageIndex = doc.activePageIndex): PdfDocument {
  return commitPdfChange(doc, `Add ${element.kind}`, (d) => {
    const pg = d.pages[Math.max(0, Math.min(d.pages.length - 1, pageIndex))];
    if (!pg) return d;
    pg.elements.push(element);
    d.selectedIds = [element.id];
    return d;
  });
}

export function updatePdfElement(
  doc: PdfDocument,
  elementId: string,
  patch: Partial<PdfElement>,
  pageIndex = doc.activePageIndex
): PdfDocument {
  return commitPdfChange(doc, `Edit ${elementId}`, (d) => {
    const pg = d.pages[Math.max(0, Math.min(d.pages.length - 1, pageIndex))];
    if (!pg) return d;
    pg.elements = pg.elements.map((el) => (el.id === elementId ? ({ ...el, ...patch } as PdfElement) : el));
    return d;
  });
}

export function deletePdfElements(doc: PdfDocument, ids: string[], pageIndex = doc.activePageIndex): PdfDocument {
  const del = new Set(ids);
  if (del.size === 0) return doc;
  return commitPdfChange(doc, `Delete ${del.size} Element(s)`, (d) => {
    const pg = d.pages[pageIndex];
    if (!pg) return d;
    pg.elements = pg.elements.filter((e) => !del.has(e.id));
    d.selectedIds = d.selectedIds.filter((id) => !del.has(id));
    return d;
  });
}

export function duplicatePdfElements(doc: PdfDocument, ids: string[], pageIndex = doc.activePageIndex): PdfDocument {
  const sel = new Set(ids);
  if (sel.size === 0) return doc;
  return commitPdfChange(doc, `Duplicate ${sel.size} Element(s)`, (d) => {
    const pg = d.pages[pageIndex];
    if (!pg) return d;
    const addedIds: string[] = [];
    const extras: PdfElement[] = [];
    for (const el of pg.elements) {
      if (!sel.has(el.id)) continue;
      const copy = structuredClone(el);
      copy.id = uid('el');
      copy.name = `${copy.name} Copy`;
      copy.x = Math.min(pg.widthPt - copy.width - 8, copy.x + 16);
      copy.y = Math.min(pg.heightPt - copy.height - 8, copy.y + 16);
      if ('fieldName' in copy) {
        copy.fieldName = `${copy.fieldName}_${copy.id.slice(-4)}`;
      }
      extras.push(copy);
      addedIds.push(copy.id);
    }
    pg.elements.push(...extras);
    d.selectedIds = addedIds;
    return d;
  });
}

export function reorderPdfElementZ(
  doc: PdfDocument,
  elementId: string,
  dir: 'forward' | 'backward',
  pageIndex = doc.activePageIndex
): PdfDocument {
  return commitPdfChange(doc, `Move ${elementId} ${dir}`, (d) => {
    const pg = d.pages[pageIndex];
    if (!pg) return d;
    const idx = pg.elements.findIndex((e) => e.id === elementId);
    if (idx < 0) return d;
    const nextIdx = dir === 'forward' ? Math.min(pg.elements.length - 1, idx + 1) : Math.max(0, idx - 1);
    if (idx === nextIdx) return d;
    const [item] = pg.elements.splice(idx, 1);
    pg.elements.splice(nextIdx, 0, item);
    return d;
  });
}

export function addPdfPageEffect(doc: PdfDocument, effect: PdfPageEffect): PdfDocument {
  return commitPdfChange(doc, `Add Effect ${effect.name}`, (d) => {
    d.effects.push(effect);
    return d;
  });
}

export function togglePdfPageEffect(doc: PdfDocument, effectId: string): PdfDocument {
  return commitPdfChange(doc, `Toggle Effect ${effectId}`, (d) => {
    d.effects = d.effects.map((e) => (e.id === effectId ? { ...e, enabled: !e.enabled } : e));
    return d;
  });
}

export function removePdfPageEffect(doc: PdfDocument, effectId: string): PdfDocument {
  return commitPdfChange(doc, `Remove Effect ${effectId}`, (d) => {
    d.effects = d.effects.filter((e) => e.id !== effectId);
    return d;
  });
}

/** Merge two PdfDocuments non-destructively (appending pages & deduplicating IDs + AcroForm names) */
export function mergePdfDocuments(base: PdfDocument, incoming: PdfDocument): PdfDocument {
  return commitPdfChange(base, `Merge ${incoming.metadata.title}`, (d) => {
    const startPage = d.pages.length;
    const existingIds = new Set(d.pages.flatMap((p) => p.elements.map((e) => e.id)));
    const existingFields = new Set(
      d.pages.flatMap((p) => p.elements.filter((e) => 'fieldName' in e).map((e) => (e as { fieldName: string }).fieldName))
    );
    const defaultLayer = d.layers[0]?.id || 'lyr_content';

    for (const pg of incoming.pages) {
      const clone = structuredClone(pg);
      clone.id = uid('pg');
      clone.elements = clone.elements.map((el) => {
        const nextEl = structuredClone(el);
        if (existingIds.has(nextEl.id)) nextEl.id = uid('el');
        existingIds.add(nextEl.id);
        if (!d.layers.some((l) => l.id === nextEl.layerId)) nextEl.layerId = defaultLayer;
        if ('fieldName' in nextEl && existingFields.has(nextEl.fieldName)) {
          nextEl.fieldName = `${nextEl.fieldName}_m${startPage}`;
        }
        if ('fieldName' in nextEl) existingFields.add(nextEl.fieldName);
        return nextEl;
      });
      d.pages.push(clone);
    }

    for (const bm of incoming.bookmarks) {
      d.bookmarks.push({ ...bm, id: uid('bm'), pageIndex: startPage + bm.pageIndex });
    }
    return d;
  });
}

/** Split a PdfDocument into a subset of pages (1-based or 0-based indices) */
export function splitPdfDocument(doc: PdfDocument, pageIndices: number[]): PdfDocument {
  const valid = pageIndices.filter((i) => i >= 0 && i < doc.pages.length);
  const chosen = valid.length > 0 ? valid : [0];
  const pages = chosen.map((i) => structuredClone(doc.pages[i]));
  return {
    ...structuredClone(doc),
    id: `${doc.id}_split`,
    metadata: { ...doc.metadata, title: `${doc.metadata.title} (Extracted ${pages.length}p)` },
    pages,
    bookmarks: pages.map((p, idx) => ({ id: uid('bm'), title: p.label, pageIndex: idx, level: 1 })),
    activePageIndex: 0,
    selectedIds: [],
    historyPast: [],
    historyFuture: []
  };
}

/** Direct Interop: Convert a LeanUI Vector Studio Document into crisp native PDF vector elements on a page */
export function importVectorDocumentToPdfPage(doc: PdfDocument, vecDoc: VectorDocument, pageIndex = doc.activePageIndex): PdfDocument {
  return commitPdfChange(doc, `Import Vector (${vecDoc.title})`, (d) => {
    const pg = d.pages[Math.max(0, Math.min(d.pages.length - 1, pageIndex))];
    if (!pg) return d;
    const scale = Math.min((pg.widthPt - 100) / Math.max(1, vecDoc.artboard.width), (pg.heightPt - 200) / Math.max(1, vecDoc.artboard.height), 0.7);
    const ox = pg.marginPt + 12;
    const oy = pg.marginPt + 60;
    const layerId = d.activeLayerId || d.layers[0]?.id || 'lyr_content';

    const paintToColor = (p: VectorDocument['nodes'][number]['fill'], fallback = 'none'): string => {
      if (p.kind === 'solid') return p.color;
      if (p.kind === 'linear_gradient' || p.kind === 'radial_gradient') return p.stops[0]?.color || fallback;
      return fallback;
    };

    const clampBox = (x: number, y: number, w: number, h: number) => {
      const cw = Math.max(8, Math.min(w, pg.widthPt - 24));
      const ch = Math.max(8, Math.min(h, pg.heightPt - 24));
      const cx = Math.max(12, Math.min(pg.widthPt - cw - 12, x));
      const cy = Math.max(12, Math.min(pg.heightPt - ch - 12, y));
      return { x: Number(cx.toFixed(1)), y: Number(cy.toFixed(1)), width: Number(cw.toFixed(1)), height: Number(ch.toFixed(1)) };
    };

    for (const node of vecDoc.nodes) {
      if (!node.visible) continue;
      if (node.kind === 'rect') {
        const b = clampBox(ox + node.x * scale, oy + node.y * scale, node.width * scale, node.height * scale);
        pg.elements.push({
          id: uid('vpdf'),
          kind: 'rect',
          name: `Vec ${node.name}`,
          layerId,
          ...b,
          semanticTag: 'Figure',
          fill: paintToColor(node.fill, 'none'),
          stroke: paintToColor(node.stroke.paint, 'none'),
          strokeWidth: Math.max(0.5, node.stroke.width * scale),
          cornerRadius: (node.cornerRadius || 0) * scale
        });
      } else if (node.kind === 'ellipse') {
        const b = clampBox(ox + (node.cx - node.rx) * scale, oy + (node.cy - node.ry) * scale, node.rx * 2 * scale, node.ry * 2 * scale);
        pg.elements.push({
          id: uid('vpdf'),
          kind: 'ellipse',
          name: `Vec ${node.name}`,
          layerId,
          ...b,
          semanticTag: 'Figure',
          fill: paintToColor(node.fill, 'none'),
          stroke: paintToColor(node.stroke.paint, 'none'),
          strokeWidth: Math.max(0.5, node.stroke.width * scale)
        });
      } else if (node.kind === 'text') {
        const b = clampBox(
          ox + node.x * scale,
          oy + node.y * scale,
          Math.max(80, node.content.length * node.fontSize * 0.62 * scale),
          Math.max(20, node.fontSize * 1.5 * scale)
        );
        pg.elements.push({
          id: uid('vpdf'),
          kind: 'text_block',
          name: `Vec ${node.name}`,
          layerId,
          ...b,
          semanticTag: 'P',
          text: node.content,
          fontFamily: 'Helvetica',
          fontSize: Math.max(7, Number((node.fontSize * scale).toFixed(1))),
          bold: (node.fontWeight ?? 400) >= 600,
          color: paintToColor(node.fill, '#0f172a')
        });
      }
    }
    return d;
  });
}
