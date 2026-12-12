/**
 * LeanUI Dual-Mode PDF Studio Stage (Adobe Acrobat Pro / InDesign Class)
 * WYSIWYG Multi-Page PDF 1.7 / PDF/A-2b / PDF/UA-1 Authoring <-> Procedural Graph Split
 * + Non-Destructive Print Production Effects + Reusable OWL 2 Ontology + 10 Lean 4 Proofs.
 */
import {
  addPdfElement,
  addPdfLayer,
  addPdfPage,
  addPdfPageEffect,
  analyzeSpecGraphOntology,
  autoRepairPdfDocument,
  createPdfDocumentFromTemplate,
  createVectorDocumentFromTemplate,
  decodePdfBytesToDocument,
  deletePdfElements,
  deletePdfPage,
  duplicatePdfElements,
  duplicatePdfPage,
  encodePdfDocumentToBytes,
  escapeHtml,
  importVectorDocumentToPdfPage,
  pdfDocumentToSpecGraph,
  queryKnowledgeGraph,
  redoPdfDoc,
  removePdfPageEffect,
  renderPdfPageToSvg,
  reorderPdfElementZ,
  rotatePdfPage,
  togglePdfPageEffect,
  uid,
  undoPdfDoc,
  updatePdfElement,
  updatePdfLayer,
  verifyPdfDocument,
  type PdfDocument,
  type PdfElement,
  type PdfTemplateId,
  type PdfToolId,
  type SpecGraph
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';

type PdfRightTab = 'pages' | 'props' | 'ontology' | 'proofs';

interface PdfStageRuntime {
  doc: PdfDocument;
  rightTab: PdfRightTab;
  ontologyScope: 'pdf' | 'core_graph';
  ontologyQueryPred: string;
}

const runtime: PdfStageRuntime = {
  doc: createPdfDocumentFromTemplate('technical_spec_report'),
  rightTab: 'pages',
  ontologyScope: 'pdf',
  ontologyQueryPred: ''
};

const PDF_TOOLS: Array<{ id: PdfToolId; icon: string; key: string; title: string; dividerAfter?: boolean }> = [
  { id: 'select', icon: '↖', key: 'V', title: 'Select & Edit PDF Element (V)' },
  { id: 'hand', icon: '✋', key: 'H', title: 'Pan Paper View (H)', dividerAfter: true },
  { id: 'text_block', icon: 'T', key: 'T', title: 'Add Typography Text Block (T)' },
  { id: 'rect', icon: '▭', key: 'R', title: 'Add Vector Rectangle (R)' },
  { id: 'ellipse', icon: '◯', key: 'O', title: 'Add Vector Ellipse (O)' },
  { id: 'line', icon: '╱', key: 'L', title: 'Add Vector Rule / Line (L)' },
  { id: 'path', icon: '✒', key: 'P', title: 'Add Vector Bézier Path (P)', dividerAfter: true },
  { id: 'table', icon: '⊞', key: 'TB', title: 'Add Data Table' },
  { id: 'chart_bar', icon: '📊', key: 'CH', title: 'Add Vector Bar Chart' },
  { id: 'image', icon: '🖼', key: 'IM', title: 'Add PDF/UA Tagged Figure / Image' },
  { id: 'barcode_qr', icon: '▦', key: 'QR', title: 'Add Vector QR Verification Code', dividerAfter: true },
  { id: 'form_text', icon: '⌨', key: 'TX', title: 'Add AcroForm Text Input (/FT /Tx)' },
  { id: 'form_checkbox', icon: '☑', key: 'CB', title: 'Add AcroForm Checkbox (/FT /Btn)' },
  { id: 'form_signature', icon: '✍', key: 'SG', title: 'Add Digital Signature Field (/FT /Sig)', dividerAfter: true },
  { id: 'annot_note', icon: '📌', key: 'NT', title: 'Add Review Sticky Note (/Subtype /Text)' },
  { id: 'annot_highlight', icon: '🖍', key: 'HL', title: 'Add Markup Highlight (/Subtype /Highlight)' }
];

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function syncPdfToStudioGraph(state: StudioState, callbacks: StudioCallbacks): void {
  const graph: SpecGraph = pdfDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  callbacks.refreshAll({ rebuildPreview: false });
}

function createElementForTool(tool: PdfToolId, x: number, y: number, layerId: string, count: number): PdfElement | null {
  const cx = Math.max(24, Math.min(420, Math.round(x)));
  const cy = Math.max(36, Math.min(720, Math.round(y)));
  if (tool === 'text_block') {
    return {
      id: uid('txt'),
      kind: 'text_block',
      name: `Text Block ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 220,
      height: 44,
      semanticTag: 'P',
      text: 'Verified PDF paragraph content authored in LeanUI PDF Studio.',
      fontFamily: 'Helvetica',
      fontSize: 10.5,
      lineHeight: 1.4,
      color: '#0f172a'
    };
  }
  if (tool === 'rect') {
    return {
      id: uid('rct'),
      kind: 'rect',
      name: `Rect ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 140,
      height: 70,
      semanticTag: 'Figure',
      fill: '#eff6ff',
      stroke: '#25589c',
      strokeWidth: 1.2,
      cornerRadius: 4
    };
  }
  if (tool === 'ellipse') {
    return {
      id: uid('elp'),
      kind: 'ellipse',
      name: `Ellipse ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 90,
      height: 90,
      semanticTag: 'Figure',
      fill: '#dbeafe',
      stroke: '#25589c',
      strokeWidth: 1.2
    };
  }
  if (tool === 'line') {
    return {
      id: uid('ln'),
      kind: 'line',
      name: `Rule Line ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      x2: Math.min(550, cx + 180),
      y2: cy,
      width: 180,
      height: 2,
      semanticTag: 'Artifact',
      stroke: '#25589c',
      strokeWidth: 1.4
    };
  }
  if (tool === 'path') {
    return {
      id: uid('pth'),
      kind: 'path',
      name: `Vector Path ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 90,
      height: 60,
      semanticTag: 'Figure',
      d: 'M 5 50 C 20 5 65 5 85 50 Z',
      fill: '#e0f2fe',
      stroke: '#0369a1',
      strokeWidth: 1.4
    };
  }
  if (tool === 'table') {
    return {
      id: uid('tbl'),
      kind: 'table',
      name: `Data Table ${count + 1}`,
      layerId,
      x: Math.min(200, cx),
      y: cy,
      width: 340,
      height: 86,
      semanticTag: 'Table',
      headers: ['Item', 'Specification', 'Status'],
      rows: [
        ['PDF 1.7', 'ISO 32000-1 Binary Stream', 'Verified'],
        ['PDF/UA-1', 'Alt-Text & Legible Fonts', 'Verified']
      ],
      headerBg: '#1e293b',
      headerColor: '#ffffff',
      stripeBg: '#f8fafc',
      borderColor: '#cbd5e1',
      fontSize: 8.5
    };
  }
  if (tool === 'chart_bar') {
    return {
      id: uid('cht'),
      kind: 'chart_bar',
      name: `Bar Chart ${count + 1}`,
      layerId,
      x: Math.min(260, cx),
      y: cy,
      width: 260,
      height: 120,
      semanticTag: 'Figure',
      title: 'Metric Distribution',
      altText: 'Bar chart of quarterly metrics Q1 through Q4.',
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      values: [64, 82, 91, 100],
      barColor: '#25589c'
    };
  }
  if (tool === 'image') {
    return {
      id: uid('img'),
      kind: 'image',
      name: `Tagged Figure ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 160,
      height: 100,
      semanticTag: 'Figure',
      altText: `Embedded engineering diagram figure #${count + 1}`,
      caption: `Fig ${count + 1}. Verified Vector Graphic`,
      accentColor: '#25589c'
    };
  }
  if (tool === 'barcode_qr') {
    return {
      id: uid('qr'),
      kind: 'barcode_qr',
      name: `QR Code ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 72,
      height: 84,
      semanticTag: 'Figure',
      payload: `LEANUI:PDF:${Date.now().toString(36)}`,
      caption: 'SCAN PROOF',
      fgColor: '#0f172a'
    };
  }
  if (tool === 'form_text') {
    return {
      id: uid('ftx'),
      kind: 'form_text',
      name: `AcroForm Input ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 210,
      height: 24,
      semanticTag: 'Form',
      fieldName: `input_field_${count + 1}_${Date.now().toString(36).slice(-3)}`,
      label: `AcroForm Text Field ${count + 1}`,
      value: '',
      placeholder: 'Enter value...'
    };
  }
  if (tool === 'form_checkbox') {
    return {
      id: uid('fcb'),
      kind: 'form_checkbox',
      name: `Checkbox ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 210,
      height: 18,
      semanticTag: 'Form',
      fieldName: `checkbox_${count + 1}_${Date.now().toString(36).slice(-3)}`,
      label: 'Verified Compliance Approval',
      checked: true
    };
  }
  if (tool === 'form_signature') {
    return {
      id: uid('fsig'),
      kind: 'form_signature',
      name: `Signature Field ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 240,
      height: 48,
      semanticTag: 'Form',
      fieldName: `sig_field_${count + 1}_${Date.now().toString(36).slice(-3)}`,
      signerName: 'Authorized Signer',
      signedAt: '2026-12-12 UTC',
      verified: true
    };
  }
  if (tool === 'annot_note') {
    return {
      id: uid('ant'),
      kind: 'annot_note',
      name: `Review Note ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 200,
      height: 44,
      semanticTag: 'Annot',
      author: 'Reviewer',
      comment: 'Check print bleed & Lean 4 proof badge.',
      color: '#fef08a'
    };
  }
  if (tool === 'annot_highlight') {
    return {
      id: uid('ahl'),
      kind: 'annot_highlight',
      name: `Highlight ${count + 1}`,
      layerId,
      x: cx,
      y: cy,
      width: 180,
      height: 16,
      semanticTag: 'Annot',
      color: '#fde047'
    };
  }
  return null;
}

function renderPagesAndLayersTab(doc: PdfDocument): string {
  const pageRows = doc.pages
    .map(
      (pg, idx) => `
      <div class="ps-row${idx === doc.activePageIndex ? ' active' : ''}" data-pdf-page-idx="${idx}">
        <span class="ps-chip">P${idx + 1}</span>
        <span class="ps-row-name">${escapeHtml(pg.label)}</span>
        <span class="ps-chip">${pg.preset}</span>
        <button type="button" class="ps-mini-btn" data-pdf-dup-page="${idx}" title="Duplicate Page">⧉</button>
        <button type="button" class="ps-mini-btn" data-pdf-del-page="${idx}" ${doc.pages.length <= 1 ? 'disabled' : ''} title="Delete Page">✕</button>
      </div>
    `
    )
    .join('');

  const layerRows = doc.layers
    .map(
      (l) => `
      <div class="ps-row${l.id === doc.activeLayerId ? ' active' : ''}" data-pdf-layer-sel="${escapeHtml(l.id)}">
        <span class="ps-dot" style="background:${escapeHtml(l.color)}"></span>
        <span class="ps-row-name">${escapeHtml(l.name)}</span>
        <button type="button" class="ps-mini-btn${l.visible ? ' active' : ''}" data-pdf-lyr-vis="${escapeHtml(l.id)}" title="Toggle OCG Visibility">${l.visible ? '👁' : '🚫'}</button>
        <button type="button" class="ps-mini-btn${l.printable ? '' : ' active'}" data-pdf-lyr-prt="${escapeHtml(l.id)}" title="Toggle Printability">${l.printable ? '🖨' : '—'}</button>
      </div>
    `
    )
    .join('');

  const activePage = doc.pages[doc.activePageIndex];
  const elRows = (activePage?.elements || [])
    .map(
      (el) => `
      <div class="ps-row${doc.selectedIds.includes(el.id) ? ' active' : ''}" data-pdf-el-sel="${escapeHtml(el.id)}">
        <span class="ps-chip">${escapeHtml(el.semanticTag)}</span>
        <span class="ps-row-name">${escapeHtml(el.name)}</span>
        <span class="ps-chip">${escapeHtml(el.kind)}</span>
      </div>
    `
    )
    .join('');

  return `
    <div class="ps-section">
      <div class="ps-section-hdr">
        <span>Pages (${doc.pages.length})</span>
        <div style="display:flex;gap:3px">
          <button type="button" class="ps-mini-btn" id="psAddPageBtn">+ Page</button>
          <button type="button" class="ps-mini-btn" id="psImportVecBtn" title="Import Vector Studio Artboard onto Current Page">✒ +Vec</button>
        </div>
      </div>
      ${pageRows}
    </div>

    <div class="ps-section">
      <div class="ps-section-hdr">
        <span>OCG Layers (${doc.layers.length})</span>
        <button type="button" class="ps-mini-btn" id="psAddLayerBtn">+ Layer</button>
      </div>
      ${layerRows}
    </div>

    <div class="ps-section">
      <div class="ps-section-hdr">
        <span>Page Elements (${activePage?.elements.length || 0})</span>
        <span class="ps-chip">${doc.bookmarks.length} BMs</span>
      </div>
      ${elRows || '<div style="font-size:11px;color:var(--text-muted)">Empty page — pick any tool on the left rail and click on paper to add elements.</div>'}
    </div>
  `;
}

function renderPropsAndEffectsTab(doc: PdfDocument): string {
  const pg = doc.pages[doc.activePageIndex];
  const sel = pg?.elements.find((e) => e.id === doc.selectedIds[0]);

  const fxRows = doc.effects
    .map(
      (eff) => `
      <div class="ps-row">
        <span class="ps-row-name">${escapeHtml(eff.name)}</span>
        <button type="button" class="ps-mini-btn${eff.enabled ? ' active' : ''}" data-pdf-fx-toggle="${escapeHtml(eff.id)}">${eff.enabled ? 'ON' : 'OFF'}</button>
        <button type="button" class="ps-mini-btn" data-pdf-fx-del="${escapeHtml(eff.id)}">✕</button>
      </div>
    `
    )
    .join('');

  let selHtml = '<div style="font-size:11px;color:var(--text-muted)">Select any element on the page to edit typography, AcroForm names, PDF/UA alt-text, or geometry.</div>';
  if (sel) {
    const textField =
      sel.kind === 'text_block'
        ? `<label class="ps-field">Text Content<textarea class="ps-textarea" id="psElTextInput">${escapeHtml(sel.text)}</textarea></label>`
        : sel.kind === 'image' || sel.kind === 'chart_bar'
          ? `<label class="ps-field">PDF/UA Alt-Text<input class="ps-input" id="psElAltInput" value="${escapeHtml(sel.altText)}" /></label>`
          : sel.kind === 'form_text' || sel.kind === 'form_checkbox' || sel.kind === 'form_signature'
            ? `<label class="ps-field">AcroForm Field Name<input class="ps-input" id="psElFieldNameInput" value="${escapeHtml(sel.fieldName)}" /></label>`
            : sel.kind === 'annot_note'
              ? `<label class="ps-field">Note Comment<input class="ps-input" id="psElNoteInput" value="${escapeHtml(sel.comment)}" /></label>`
              : '';

    const fontField =
      sel.kind === 'text_block' || sel.kind === 'table'
        ? `<label class="ps-field">Font Size (pt)<input type="number" class="ps-input" id="psElFontSizeInput" value="${sel.fontSize}" min="4" max="72" /></label>`
        : '';

    selHtml = `
      <div class="ps-section">
        <div class="ps-section-hdr">
          <span>Selected · ${escapeHtml(sel.kind)}</span>
          <div style="display:flex;gap:3px">
            <button type="button" class="ps-mini-btn" id="psElZBackBtn" title="Send Backward">↓</button>
            <button type="button" class="ps-mini-btn" id="psElZFwdBtn" title="Bring Forward">↑</button>
            <button type="button" class="ps-mini-btn" id="psElDupBtn" title="Duplicate">⧉</button>
            <button type="button" class="ps-mini-btn" id="psElDelBtn" title="Delete">🗑</button>
          </div>
        </div>
        <label class="ps-field">Name<input class="ps-input" id="psElNameInput" value="${escapeHtml(sel.name)}" /></label>
        <div class="ps-field-grid">
          <label class="ps-field">X (pt)<input type="number" class="ps-input" id="psElXInput" value="${Math.round(sel.x)}" /></label>
          <label class="ps-field">Y (pt)<input type="number" class="ps-input" id="psElYInput" value="${Math.round(sel.y)}" /></label>
          <label class="ps-field">W (pt)<input type="number" class="ps-input" id="psElWInput" value="${Math.round(sel.width)}" /></label>
          <label class="ps-field">H (pt)<input type="number" class="ps-input" id="psElHInput" value="${Math.round(sel.height)}" /></label>
        </div>
        ${fontField}
        ${textField}
      </div>
    `;
  }

  return `
    ${selHtml}
    <div class="ps-section">
      <div class="ps-section-hdr">
        <span>Non-Destructive Print FX (${doc.effects.length})</span>
        <div style="display:flex;gap:3px">
          <button type="button" class="ps-mini-btn" id="psAddBatesBtn" title="Add Bates Numbering">+ Bates</button>
          <button type="button" class="ps-mini-btn" id="psAddWatermarkBtn" title="Add Diagonal Watermark">+ WM</button>
        </div>
      </div>
      ${fxRows || '<div style="font-size:11px;color:var(--text-muted)">No active print effects.</div>'}
    </div>
  `;
}

function renderOntologyTab(doc: PdfDocument, state: StudioState): string {
  const ontoReport =
    runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyPdfDocument(doc).ontology;

  const classBars = ontoReport.classMetrics
    .slice(0, 8)
    .map(
      (cm) => `
      <div class="ps-row" style="cursor:default">
        <span class="ps-row-name">${escapeHtml(cm.iri)}</span>
        <span class="ps-chip">${cm.directCount} direct</span>
        <span class="ps-chip">${cm.inferredCount} total</span>
      </div>
    `
    )
    .join('');

  const predFilter = runtime.ontologyQueryPred.trim();
  const queried = queryKnowledgeGraph(ontoReport.graph, {
    predicate: predFilter || undefined,
    includeInferred: true
  });

  const tripleHtml = queried
    .slice(0, 18)
    .map(
      (t) => `
      <div class="ps-triple-row">
        <strong>${escapeHtml(t.subject)}</strong>
        <span style="color:var(--accent-focus,#25589c)">${escapeHtml(t.predicate)}</span>
        <span>${escapeHtml(t.object)}</span>
        ${t.inferred ? '<span class="ps-chip" style="margin-left:4px">inferred</span>' : ''}
      </div>
    `
    )
    .join('');

  return `
    <div class="ps-section">
      <div class="ps-section-hdr"><span>Reusable OWL 2 / SHACL Engine</span></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">
        <button type="button" class="ps-mini-btn${runtime.ontologyScope === 'pdf' ? ' active' : ''}" data-pdf-onto-scope="pdf">PDF/UA Knowledge Graph</button>
        <button type="button" class="ps-mini-btn${runtime.ontologyScope === 'core_graph' ? ' active' : ''}" data-pdf-onto-scope="core_graph">LeanUI Core Graph</button>
      </div>
      <div style="font-size:11px;font-weight:600;color:${ontoReport.consistencyOk ? '#059669' : '#dc2626'}">${escapeHtml(ontoReport.summary)}</div>
      <div style="display:flex;gap:4px">
        <button type="button" class="ps-mini-btn" id="psExportTtlBtn">⬇ .ttl (RDF)</button>
        <button type="button" class="ps-mini-btn" id="psExportJsonLdBtn">⬇ .jsonld</button>
      </div>
    </div>

    <div class="ps-section">
      <div class="ps-section-hdr"><span>Inferred OWL Class Hierarchy</span></div>
      ${classBars}
    </div>

    <div class="ps-section">
      <div class="ps-section-hdr"><span>SPARQL-Style Triple Query (${queried.length})</span></div>
      <input class="ps-input" id="psOntoPredFilter" placeholder="Filter predicate (e.g. pdf:onPage, pdf:onLayer)..." value="${escapeHtml(runtime.ontologyQueryPred)}" />
      <div style="display:flex;flex-direction:column;gap:4px">${tripleHtml}</div>
    </div>
  `;
}

function renderProofsTab(doc: PdfDocument): string {
  const report = verifyPdfDocument(doc);
  const cards = report.theorems
    .map(
      (t) => `
      <div class="ps-theorem-card">
        <div class="ps-theorem-top">
          <span class="ps-theorem-id">${escapeHtml(t.id)}</span>
          <span class="ps-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
        </div>
        <div style="font-family:var(--font-mono,monospace);font-size:9.5px;color:var(--text-muted)">${escapeHtml(t.formula)}</div>
        <div style="font-size:10px;color:var(--text-muted);line-height:1.35">${escapeHtml(t.detail)}</div>
      </div>
    `
    )
    .join('');

  return `
    <div class="ps-section">
      <div class="ps-section-hdr">
        <span>Lean 4 + OWL Proofs (${report.provedCount}/10)</span>
        <button type="button" class="ps-mini-btn" id="psAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      <div style="font-family:var(--font-mono,monospace);font-size:10px;color:var(--text-muted)">
        PDF ${doc.metadata.pdfVersion} (${doc.metadata.conformance}) · <strong>${report.pdfByteLength.toLocaleString()} bytes</strong> · ${report.acroFormFieldCount} AcroForms
      </div>
      ${cards}
    </div>
    <div class="ps-section">
      <div class="ps-section-hdr">
        <span>Generated Lean 4 Spec (0 sorry)</span>
        <button type="button" class="ps-mini-btn" id="psExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="ps-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

export function renderPdfStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): void {
  const host = document.getElementById('pdfStage');
  if (!host) return;

  const doc = runtime.doc;
  const page = doc.pages[doc.activePageIndex] || doc.pages[0];
  const report = verifyPdfDocument(doc);
  const proofClass = report.errorCount > 0 ? 'err' : 'ok';
  const paperSvg = renderPdfPageToSvg(doc, doc.activePageIndex, { interactive: true, showSelection: true });
  const zoom = opts.isSplit ? Math.min(doc.zoom, 0.45) : doc.zoom;
  const paperW = Math.round(page.widthPt * zoom);
  const paperH = Math.round(page.heightPt * zoom);

  host.innerHTML = `
    <div class="ps-topbar">
      <select class="ps-select" id="psTemplateSelect" title="Load Verified PDF Template">
        <option value="technical_spec_report"${doc.id === 'pdf_tech_spec' ? ' selected' : ''}>📄 Engineering Spec (2p)</option>
        <option value="invoice_billing_pdf"${doc.id === 'pdf_invoice_billing' ? ' selected' : ''}>🧾 Commercial Invoice</option>
        <option value="interactive_acroform"${doc.id === 'pdf_interactive_acroform' ? ' selected' : ''}>📋 Compliance AcroForm</option>
        <option value="blank_a4_pdf"${doc.id === 'pdf_blank_a4' ? ' selected' : ''}>□ Blank A4 PDF</option>
      </select>

      <button type="button" class="ps-btn${opts.isSplit ? ' active' : ''}" id="psToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph <-> PDF Split">◫ Graph ⇄ PDF</button>
      <button type="button" class="ps-btn" id="psSyncGraphBtn" title="Sync PDF Document DAG into Studio Node Graph">↺ Sync</button>

      <span class="ps-sep"></span>

      <button type="button" class="ps-btn" id="psPrevPageBtn" ${doc.activePageIndex <= 0 ? 'disabled' : ''} title="Previous Page">◀</button>
      <span class="ps-mono" style="font-size:11px;padding:0 3px">P${doc.activePageIndex + 1}/${doc.pages.length}</span>
      <button type="button" class="ps-btn" id="psNextPageBtn" ${doc.activePageIndex >= doc.pages.length - 1 ? 'disabled' : ''} title="Next Page">▶</button>
      <button type="button" class="ps-btn" id="psRotatePageBtn" title="Rotate Page Portrait / Landscape">↻</button>

      <button type="button" class="ps-btn" id="psUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button>
      <button type="button" class="ps-btn" id="psRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button>

      <div class="ps-spacer"></div>

      <button type="button" class="ps-proof-pill ${proofClass}" id="psProofPillBtn" title="${escapeHtml(report.summary)}">✓ ${report.provedCount}/10 QED</button>
      <button type="button" class="ps-btn" id="psExportPdfBtn" title="Export Real Binary ISO 32000-1 PDF 1.7 (.pdf)">⬇ .pdf</button>
      <label class="ps-btn" style="margin:0" title="Import External or LeanUI Binary PDF (.pdf)">
        ⬆ Import
        <input type="file" id="psImportPdfInput" accept=".pdf,application/pdf" hidden />
      </label>
      <button type="button" class="ps-btn" id="psExportLeanBtn" title="Export Sorry-Free Lean 4 PDF + OWL Spec">⬇ .lean</button>
    </div>

    <div class="ps-workspace">
      <aside class="ps-tool-rail" aria-label="PDF Authoring, Vector, AcroForm & Annotation Tools">
        ${PDF_TOOLS.map(
          (t) => `
          <button type="button" class="ps-tool-btn${doc.activeTool === t.id ? ' active' : ''}" data-pdf-tool="${t.id}" title="${escapeHtml(t.title)}">
            <span>${t.icon}</span>
            <span class="ps-tool-key">${escapeHtml(t.key)}</span>
          </button>
          ${t.dividerAfter ? '<div class="ps-tool-divider"></div>' : ''}
        `
        ).join('')}
      </aside>

      <section class="ps-viewport-col">
        <div class="ps-hud-badge">
          <span>[${escapeHtml(doc.metadata.conformance)}]</span>
          <span>${escapeHtml(page.preset)} ${Math.round(page.widthPt)}×${Math.round(page.heightPt)}pt</span>
          <span>· ${page.elements.length} els · ${(report.pdfByteLength / 1024).toFixed(1)} KB</span>
        </div>

        <div class="ps-paper-scroll" id="psPaperScroll">
          <div class="ps-paper-frame" id="psPaperFrame" style="width:${paperW}px;height:${paperH}px">
            ${paperSvg}
          </div>
        </div>

        <footer class="ps-statusbar">
          <div class="ps-status-left">
            <span class="ps-mono">${escapeHtml(page.label)}</span>
            <button type="button" class="ps-mini-btn${doc.showMargins ? ' active' : ''}" id="psToggleMarginsBtn">MARGINS</button>
            <button type="button" class="ps-mini-btn${doc.showGrid ? ' active' : ''}" id="psToggleGridBtn">GRID</button>
            <button type="button" class="ps-mini-btn${doc.showBleedMarks ? ' active' : ''}" id="psToggleBleedBtn">BLEED</button>
          </div>
          <div class="ps-status-right">
            <button type="button" class="ps-mini-btn" id="psZoomOutBtn">−</button>
            <span class="ps-mono">${Math.round(zoom * 100)}%</span>
            <button type="button" class="ps-mini-btn" id="psZoomInBtn">+</button>
            <button type="button" class="ps-mini-btn" id="psZoomResetBtn">Fit</button>
          </div>
        </footer>
      </section>

      <aside class="ps-right-rail" aria-label="PDF Pages, OCG Layers, Properties, Print FX, OWL Ontology & Lean 4 Proofs">
        <div class="ps-right-tabs" role="tablist">
          <button type="button" class="ps-right-tab${runtime.rightTab === 'pages' ? ' active' : ''}" data-ps-tab="pages">☰ Pages</button>
          <button type="button" class="ps-right-tab${runtime.rightTab === 'props' ? ' active' : ''}" data-ps-tab="props">◈ Props</button>
          <button type="button" class="ps-right-tab${runtime.rightTab === 'ontology' ? ' active' : ''}" data-ps-tab="ontology">🕸 OWL</button>
          <button type="button" class="ps-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-ps-tab="proofs">λ ${report.provedCount}/10</button>
        </div>
        <div class="ps-right-body">
          ${
            runtime.rightTab === 'props'
              ? renderPropsAndEffectsTab(doc)
              : runtime.rightTab === 'ontology'
                ? renderOntologyTab(doc, state)
                : runtime.rightTab === 'proofs'
                  ? renderProofsTab(doc)
                  : renderPagesAndLayersTab(doc)
          }
        </div>
      </aside>
    </div>
  `;

  const rerender = () => renderPdfStudioStage(state, callbacks, opts);

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#psTemplateSelect')?.addEventListener('change', (e) => {
    runtime.doc = createPdfDocumentFromTemplate((e.currentTarget as HTMLSelectElement).value as PdfTemplateId);
    if (opts.isSplit) syncPdfToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector('#psToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncPdfToStudioGraph(state, callbacks);
    opts.onToggleSplitMode();
  });
  host.querySelector('#psSyncGraphBtn')?.addEventListener('click', () => syncPdfToStudioGraph(state, callbacks));
  host.querySelector('#psPrevPageBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, activePageIndex: Math.max(0, runtime.doc.activePageIndex - 1), selectedIds: [] };
    rerender();
  });
  host.querySelector('#psNextPageBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, activePageIndex: Math.min(runtime.doc.pages.length - 1, runtime.doc.activePageIndex + 1), selectedIds: [] };
    rerender();
  });
  host.querySelector('#psRotatePageBtn')?.addEventListener('click', () => {
    runtime.doc = rotatePdfPage(runtime.doc, runtime.doc.activePageIndex);
    rerender();
  });
  host.querySelector('#psUndoBtn')?.addEventListener('click', () => { runtime.doc = undoPdfDoc(runtime.doc); rerender(); });
  host.querySelector('#psRedoBtn')?.addEventListener('click', () => { runtime.doc = redoPdfDoc(runtime.doc); rerender(); });
  host.querySelector('#psProofPillBtn')?.addEventListener('click', () => { runtime.rightTab = 'proofs'; rerender(); });

  host.querySelector('#psExportPdfBtn')?.addEventListener('click', () => {
    const bytes = encodePdfDocumentToBytes(runtime.doc);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    downloadBlob(`${runtime.doc.id || 'document'}.pdf`, new Blob([copy.buffer], { type: 'application/pdf' }));
  });
  host.querySelector<HTMLInputElement>('#psImportPdfInput')?.addEventListener('change', async (e) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    runtime.doc = decodePdfBytesToDocument(buf, file.name);
    if (opts.isSplit) syncPdfToStudioGraph(state, callbacks);
    rerender();
  });
  const exportLean = () => {
    const r = verifyPdfDocument(runtime.doc);
    downloadBlob(`${runtime.doc.id || 'document'}.lean`, new Blob([r.lean4Spec], { type: 'text/plain;charset=utf-8' }));
  };
  host.querySelector('#psExportLeanBtn')?.addEventListener('click', exportLean);
  host.querySelector('#psExportLeanInlineBtn')?.addEventListener('click', exportLean);

  // Left tool rail
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, activeTool: btn.dataset.pdfTool as PdfToolId };
      rerender();
    });
  });

  // Statusbar toggles & zoom
  host.querySelector('#psToggleMarginsBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, showMargins: !runtime.doc.showMargins };
    rerender();
  });
  host.querySelector('#psToggleGridBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, showGrid: !runtime.doc.showGrid };
    rerender();
  });
  host.querySelector('#psToggleBleedBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, showBleedMarks: !runtime.doc.showBleedMarks };
    rerender();
  });
  host.querySelector('#psZoomOutBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, zoom: Math.max(0.45, Number((runtime.doc.zoom - 0.1).toFixed(2))) };
    rerender();
  });
  host.querySelector('#psZoomInBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, zoom: Math.min(2.0, Number((runtime.doc.zoom + 0.1).toFixed(2))) };
    rerender();
  });
  host.querySelector('#psZoomResetBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, zoom: opts.isSplit ? 0.45 : 0.88 };
    rerender();
  });

  // Right tabs
  host.querySelectorAll<HTMLButtonElement>('[data-ps-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.rightTab = btn.dataset.psTab as PdfRightTab;
      rerender();
    });
  });

  // Pages & Layers Tab
  host.querySelector('#psAddPageBtn')?.addEventListener('click', () => {
    runtime.doc = addPdfPage(runtime.doc, 'A4');
    if (opts.isSplit) syncPdfToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector('#psImportVecBtn')?.addEventListener('click', () => {
    const vecDoc = createVectorDocumentFromTemplate('emblem_badge');
    runtime.doc = importVectorDocumentToPdfPage(runtime.doc, vecDoc, runtime.doc.activePageIndex);
    if (opts.isSplit) syncPdfToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelectorAll<HTMLElement>('[data-pdf-page-idx]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      runtime.doc = { ...runtime.doc, activePageIndex: Number(row.dataset.pdfPageIdx || 0), selectedIds: [] };
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-dup-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = duplicatePdfPage(runtime.doc, Number(btn.dataset.pdfDupPage || 0));
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-del-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = deletePdfPage(runtime.doc, Number(btn.dataset.pdfDelPage || 0));
      rerender();
    });
  });
  host.querySelector('#psAddLayerBtn')?.addEventListener('click', () => {
    runtime.doc = addPdfLayer(runtime.doc);
    rerender();
  });
  host.querySelectorAll<HTMLElement>('[data-pdf-layer-sel]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      runtime.doc = { ...runtime.doc, activeLayerId: row.dataset.pdfLayerSel! };
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-lyr-vis]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pdfLyrVis!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) { runtime.doc = updatePdfLayer(runtime.doc, id, { visible: !l.visible }); rerender(); }
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-lyr-prt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pdfLyrPrt!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) { runtime.doc = updatePdfLayer(runtime.doc, id, { printable: !l.printable }); rerender(); }
    });
  });
  host.querySelectorAll<HTMLElement>('[data-pdf-el-sel]').forEach((row) => {
    row.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, selectedIds: [row.dataset.pdfElSel!] };
      rerender();
    });
  });

  // Props & FX Tab
  const selEl = page.elements.find((e) => e.id === runtime.doc.selectedIds[0]);
  if (selEl) {
    host.querySelector<HTMLInputElement>('#psElNameInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { name: (e.currentTarget as HTMLInputElement).value });
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElXInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { x: Number((e.currentTarget as HTMLInputElement).value) || 0 });
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElYInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { y: Number((e.currentTarget as HTMLInputElement).value) || 0 });
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElWInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { width: Math.max(8, Number((e.currentTarget as HTMLInputElement).value) || 8) });
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElHInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { height: Math.max(8, Number((e.currentTarget as HTMLInputElement).value) || 8) });
      rerender();
    });
    host.querySelector<HTMLTextAreaElement>('#psElTextInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { text: (e.currentTarget as HTMLTextAreaElement).value } as Partial<PdfElement>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElAltInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { altText: (e.currentTarget as HTMLInputElement).value } as Partial<PdfElement>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElFieldNameInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { fieldName: (e.currentTarget as HTMLInputElement).value } as Partial<PdfElement>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElNoteInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { comment: (e.currentTarget as HTMLInputElement).value } as Partial<PdfElement>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#psElFontSizeInput')?.addEventListener('change', (e) => {
      runtime.doc = updatePdfElement(runtime.doc, selEl.id, { fontSize: Math.max(4, Number((e.currentTarget as HTMLInputElement).value) || 10) } as Partial<PdfElement>);
      rerender();
    });
    host.querySelector('#psElZBackBtn')?.addEventListener('click', () => { runtime.doc = reorderPdfElementZ(runtime.doc, selEl.id, 'backward'); rerender(); });
    host.querySelector('#psElZFwdBtn')?.addEventListener('click', () => { runtime.doc = reorderPdfElementZ(runtime.doc, selEl.id, 'forward'); rerender(); });
    host.querySelector('#psElDupBtn')?.addEventListener('click', () => { runtime.doc = duplicatePdfElements(runtime.doc, [selEl.id]); rerender(); });
    host.querySelector('#psElDelBtn')?.addEventListener('click', () => { runtime.doc = deletePdfElements(runtime.doc, [selEl.id]); rerender(); });
  }
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-fx-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => { runtime.doc = togglePdfPageEffect(runtime.doc, btn.dataset.pdfFxToggle!); rerender(); });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-fx-del]').forEach((btn) => {
    btn.addEventListener('click', () => { runtime.doc = removePdfPageEffect(runtime.doc, btn.dataset.pdfFxDel!); rerender(); });
  });
  host.querySelector('#psAddBatesBtn')?.addEventListener('click', () => {
    runtime.doc = addPdfPageEffect(runtime.doc, {
      id: uid('fx'),
      kind: 'bates_stamp',
      name: 'Bates Stamp',
      enabled: true,
      prefix: 'LEANUI-',
      startNumber: 1
    });
    rerender();
  });
  host.querySelector('#psAddWatermarkBtn')?.addEventListener('click', () => {
    runtime.doc = addPdfPageEffect(runtime.doc, {
      id: uid('fx'),
      kind: 'watermark',
      name: 'Draft Watermark',
      enabled: true,
      text: 'VERIFIED DRAFT',
      opacity: 0.12,
      angleDeg: -34,
      color: '#64748b',
      fontSize: 44
    });
    rerender();
  });

  // Ontology tab bindings
  host.querySelectorAll<HTMLButtonElement>('[data-pdf-onto-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.ontologyScope = btn.dataset.pdfOntoScope as 'pdf' | 'core_graph';
      rerender();
    });
  });
  host.querySelector<HTMLInputElement>('#psOntoPredFilter')?.addEventListener('change', (e) => {
    runtime.ontologyQueryPred = (e.currentTarget as HTMLInputElement).value;
    rerender();
  });
  host.querySelector('#psExportTtlBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyPdfDocument(runtime.doc).ontology;
    downloadBlob(`${runtime.doc.id || 'pdf_ontology'}.ttl`, new Blob([r.rdfTurtle], { type: 'text/turtle;charset=utf-8' }));
  });
  host.querySelector('#psExportJsonLdBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyPdfDocument(runtime.doc).ontology;
    downloadBlob(`${runtime.doc.id || 'pdf_ontology'}.jsonld`, new Blob([r.jsonLd], { type: 'application/ld+json;charset=utf-8' }));
  });

  // Auto-Repair
  host.querySelector('#psAutoRepairBtn')?.addEventListener('click', () => {
    runtime.doc = autoRepairPdfDocument(runtime.doc).doc;
    rerender();
  });

  // Interactive Paper Click-to-Select / Click-to-Place Element
  const frame = host.querySelector<HTMLElement>('#psPaperFrame');
  if (frame) {
    frame.addEventListener('click', (e) => {
      const targetEl = (e.target as Element).closest?.('[data-pdf-el]');
      const hitId = targetEl?.getAttribute('data-pdf-el') || null;
      if (runtime.doc.activeTool === 'select' || runtime.doc.activeTool === 'hand') {
        runtime.doc = { ...runtime.doc, selectedIds: hitId ? [hitId] : [] };
        rerender();
        return;
      }
      const rect = frame.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * page.widthPt;
      const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * page.heightPt;
      const layerId = runtime.doc.activeLayerId || runtime.doc.layers[0]?.id || 'lyr_content';
      const created = createElementForTool(runtime.doc.activeTool, px, py, layerId, page.elements.length);
      if (created) {
        runtime.doc = addPdfElement(runtime.doc, created, runtime.doc.activePageIndex);
        runtime.doc = { ...runtime.doc, activeTool: 'select' };
        if (opts.isSplit) syncPdfToStudioGraph(state, callbacks);
        rerender();
      }
    });
  }
}

export function handlePdfStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoPdfDoc(runtime.doc);
    renderPdfStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    runtime.doc = redoPdfDoc(runtime.doc);
    renderPdfStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && runtime.doc.selectedIds.length > 0) {
    e.preventDefault();
    runtime.doc = deletePdfElements(runtime.doc, runtime.doc.selectedIds);
    renderPdfStudioStage(state, callbacks, opts);
    return true;
  }
  return false;
}
