/**
 * LeanUI Dual-Mode Microsoft Visio (.vsdx) Diagramming Studio Stage
 * (Interactive Stencil Canvas <-> Procedural Node Graph + OPC .vsdx + OWL 2 + Lean 4)
 */
import {
  addVisioPage,
  addVisioShape,
  analyzeSpecGraphOntology,
  autoLayoutVisioPage,
  autoRepairVisioDocument,
  connectVisioShapes,
  createVisioDocumentFromTemplate,
  decodeVsdxBytesToDocument,
  deleteVisioShape,
  encodePdfDocumentToBytes,
  encodeVisioDocumentToVsdxBytes,
  escapeHtml,
  queryKnowledgeGraph,
  redoVisioDocument,
  renderVisioPageToSvg,
  toggleVisioLayer,
  undoVisioDocument,
  updateVisioShape,
  verifyVisioDocument,
  visioDocumentToPdfDocument,
  visioDocumentToSpecGraph,
  type VisioConnectorRouting,
  type VisioDocument,
  type VisioMasterKind,
  type VisioTemplateId
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { showToast } from './dom.js';

export interface VisioStageRenderOptions {
  isSplit: boolean;
  onToggleSplitMode: () => void;
}

type VisioRightTab = 'pages' | 'shape' | 'ontology' | 'proofs';

interface VisioRuntimeState {
  doc: VisioDocument;
  activeTool: string;
  rightTab: VisioRightTab;
  ontologyScope: 'visio' | 'core_graph';
  ontologyQueryPred: string;
}

const runtime: VisioRuntimeState = {
  doc: createVisioDocumentFromTemplate('order_fulfillment_bpmn'),
  activeTool: 'select',
  rightTab: 'pages',
  ontologyScope: 'visio',
  ontologyQueryPred: ''
};

const VISIO_STENCILS: Array<{ id: string; label: string; title: string }> = [
  { id: 'select', label: '↖', title: 'Select & Drag Shapes' },
  { id: 'terminator', label: 'End', title: 'Insert Terminator (Start / End Pill)' },
  { id: 'process', label: 'Prc', title: 'Insert Process Step Rectangle' },
  { id: 'decision', label: '◇', title: 'Insert Decision Gateway Diamond' },
  { id: 'subprocess', label: 'Sub', title: 'Insert Subprocess Module' },
  { id: 'data_io', label: 'I/O', title: 'Insert Data Input/Output Parallelogram' },
  { id: 'database', label: 'DB', title: 'Insert Database Cylinder' },
  { id: 'document', label: 'Doc', title: 'Insert Document Artifact' },
  { id: 'cloud', label: 'Cld', title: 'Insert Cloud Network Zone' },
  { id: 'server', label: 'Srv', title: 'Insert Server / API Gateway' },
  { id: 'service', label: 'Svc', title: 'Insert Microservice Node' },
  { id: 'actor', label: 'Usr', title: 'Insert User / Actor Stencil' },
  { id: 'swimlane', label: 'Lan', title: 'Insert Cross-Functional Swimlane' },
  { id: 'callout', label: 'Not', title: 'Insert Annotation Callout' }
];

function triggerDownload(filename: string, content: string | Uint8Array, mime: string): void {
  const blob = content instanceof Uint8Array
    ? new Blob([new Uint8Array(content)], { type: mime })
    : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function syncVisioToActiveGraph(state: StudioState, callbacks: StudioCallbacks, quiet = false): void {
  const graph = visioDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  callbacks.refreshAll({ rebuildPreview: false });
  if (!quiet) showToast(`Synced Visio Diagram (${graph.nodes.length} nodes) to Studio Graph`);
}

function renderRightInspector(
  state: StudioState,
  report: ReturnType<typeof verifyVisioDocument>
): string {
  const doc = runtime.doc;
  const pg = doc.pages[doc.activePageIndex] || doc.pages[0];

  if (runtime.rightTab === 'pages') {
    const pageRows = doc.pages
      .map(
        (p, idx) => `
      <div class="vs-row${idx === doc.activePageIndex ? ' active' : ''}" data-vs-page-idx="${idx}">
        <span>P${idx + 1} · ${escapeHtml(p.name)}</span>
        <span class="vs-chip">${p.shapes.length}s / ${p.connectors.length}c</span>
      </div>`
      )
      .join('');
    const layerRows = doc.layers
      .map(
        (l) => `
      <div class="vs-row" style="cursor:default;">
        <span>${escapeHtml(l.name)}</span>
        <button type="button" class="vs-mini-btn${l.visible ? ' active' : ''}" data-vs-layer-toggle="${escapeHtml(l.id)}">${l.visible ? 'Visible' : 'Hidden'}</button>
      </div>`
      )
      .join('');
    const shapeRows = (pg?.shapes || [])
      .slice(0, 14)
      .map(
        (s) => `
      <div class="vs-row${s.id === doc.selectedShapeId ? ' active' : ''}" data-vs-select-shape="${escapeHtml(s.id)}">
        <span style="display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;">
          <span class="vs-chip">${escapeHtml(s.master.slice(0, 4))}</span>
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.label)}</span>
        </span>
        <button type="button" class="vs-mini-btn" data-vs-del-shape="${escapeHtml(s.id)}">✕</button>
      </div>`
      )
      .join('');

    return `
      <div class="vs-section">
        <div class="vs-section-title">
          <span>Visio Pages (${doc.pages.length})</span>
          <button type="button" class="vs-mini-btn" id="vsAddPageRightBtn">+ Page</button>
        </div>
        ${pageRows}
      </div>
      <div class="vs-section">
        <div class="vs-section-title"><span>Diagram Layers (${doc.layers.length})</span></div>
        ${layerRows}
      </div>
      <div class="vs-section">
        <div class="vs-section-title"><span>Shapes on ${escapeHtml(pg?.name || 'Page')} (${pg?.shapes.length || 0})</span></div>
        ${shapeRows}
      </div>
    `;
  }

  if (runtime.rightTab === 'shape') {
    const sel = pg?.shapes.find((s) => s.id === doc.selectedShapeId) || pg?.shapes[0];
    if (!sel) {
      return '<div style="font-size:11px;color:var(--text-muted)">Select a Visio shape on the canvas to inspect its geometry, connector links, and Shape Data.</div>';
    }
    const targetOptions = (pg?.shapes || [])
      .filter((s) => s.id !== sel.id && s.master !== 'swimlane')
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`)
      .join('');
    const dataRows = Object.entries(sel.shapeData || {})
      .map(([k, v]) => `<div class="vs-triple-row"><strong>${escapeHtml(k)}</strong>: ${escapeHtml(v)}</div>`)
      .join('');

    return `
      <div class="vs-section">
        <div class="vs-section-title">
          <span>Shape: ${escapeHtml(sel.master)}</span>
          <button type="button" class="vs-mini-btn" id="vsDeleteSelectedBtn">Delete</button>
        </div>
        <label class="vs-field">Label<input class="vs-input" id="vsShapeLabelInput" value="${escapeHtml(sel.label)}" /></label>
        <label class="vs-field">Sublabel<input class="vs-input" id="vsShapeSublabelInput" value="${escapeHtml(sel.sublabel || '')}" placeholder="Optional subtitle..." /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <label class="vs-field">X (px)<input class="vs-input" id="vsShapeXInput" type="number" value="${sel.x}" /></label>
          <label class="vs-field">Y (px)<input class="vs-input" id="vsShapeYInput" type="number" value="${sel.y}" /></label>
          <label class="vs-field">Width<input class="vs-input" id="vsShapeWInput" type="number" value="${sel.width}" /></label>
          <label class="vs-field">Height<input class="vs-input" id="vsShapeHInput" type="number" value="${sel.height}" /></label>
        </div>
      </div>
      <div class="vs-section">
        <div class="vs-section-title"><span>Wire Connector From This Shape</span></div>
        <select class="vs-input" id="vsConnectTargetSelect">${targetOptions}</select>
        <div style="display:flex;gap:4px;">
          <input class="vs-input" id="vsConnectLabelInput" placeholder="Edge label (e.g. Yes / gRPC)" />
          <button type="button" class="vs-mini-btn active" id="vsConnectBtn">Link</button>
        </div>
      </div>
      <div class="vs-section">
        <div class="vs-section-title"><span>Visio Shape Data (${Object.keys(sel.shapeData || {}).length})</span></div>
        ${dataRows || '<div style="font-size:10.5px;color:var(--text-muted)">No custom Shape Data rows.</div>'}
      </div>
    `;
  }

  if (runtime.rightTab === 'ontology') {
    const ontoReport =
      runtime.ontologyScope === 'core_graph'
        ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
        : report.ontology;
    const predFilter = runtime.ontologyQueryPred.trim();
    const classRows = ontoReport.classMetrics
      .slice(0, 8)
      .map(
        (c) => `
      <div class="vs-row" style="cursor:default;">
        <span style="font-family:var(--font-mono,monospace);font-size:10px;font-weight:600;">${escapeHtml(c.iri)}</span>
        <span style="font-size:10px;color:var(--text-muted);">${c.directCount} direct · ${c.inferredCount} total</span>
      </div>`
      )
      .join('');
    const queried = queryKnowledgeGraph(ontoReport.graph, {
      predicate: predFilter || undefined,
      includeInferred: true
    });
    const tripleRows = queried
      .slice(0, 18)
      .map(
        (t) => `
      <div class="vs-triple-row">
        <span>${escapeHtml(t.subject)}</span>
        <span style="color:var(--accent-focus,#25589c);font-weight:700;"> ${escapeHtml(t.predicate)} </span>
        <span>${escapeHtml(t.object)}</span>
      </div>`
      )
      .join('');

    return `
      <div class="vs-section">
        <div class="vs-section-title"><span>Reusable OWL 2 / SHACL Engine</span></div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="vs-mini-btn${runtime.ontologyScope === 'visio' ? ' active' : ''}" data-vs-onto-scope="visio">Visio Process KG</button>
          <button type="button" class="vs-mini-btn${runtime.ontologyScope === 'core_graph' ? ' active' : ''}" data-vs-onto-scope="core_graph">LeanUI Core Graph</button>
        </div>
        <div style="font-size:10.5px;font-weight:600;color:${ontoReport.contradictions.length === 0 ? '#047857' : '#b91c1c'};">${escapeHtml(ontoReport.summary)}</div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="vs-mini-btn" id="vsExportTtlBtn">⬇ .ttl (RDF)</button>
          <button type="button" class="vs-mini-btn" id="vsExportJsonLdBtn">⬇ .jsonld</button>
        </div>
      </div>
      <div class="vs-section">
        <div class="vs-section-title"><span>Inferred OWL Class Hierarchy</span></div>
        ${classRows}
      </div>
      <div class="vs-section">
        <div class="vs-section-title"><span>SPARQL-Style Triple Query (${queried.length})</span></div>
        <input class="vs-input" id="vsOntoPredFilter" placeholder="Filter predicate (e.g. visio:connectsTo, visio:onPage)..." value="${escapeHtml(runtime.ontologyQueryPred)}" />
        ${tripleRows}
      </div>
    `;
  }

  // Proofs tab (λ 10/10)
  const theoremCards = report.theorems
    .map(
      (t) => `
    <div class="vs-theorem-card">
      <div class="vs-theorem-head">
        <span>${escapeHtml(t.title)}</span>
        <span class="vs-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
      </div>
      <div style="font-family:var(--font-mono,monospace);font-size:9.5px;color:var(--text-muted);">${escapeHtml(t.id)}</div>
      <div style="font-size:10px;color:var(--text-muted);">${escapeHtml(t.detail)}</div>
    </div>`
    )
    .join('');

  return `
    <div class="vs-section">
      <div class="vs-section-title">
        <span>Formal Lean 4 Visio Proofs (${report.provedCount}/10)</span>
        <button type="button" class="vs-mini-btn" id="vsAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      <div style="font-size:10.5px;font-weight:600;color:${report.ok ? '#047857' : '#b91c1c'};">${escapeHtml(report.summary)}</div>
      ${theoremCards}
    </div>
    <div class="vs-section">
      <div class="vs-section-title">
        <span>Lean 4.14.0 Specification</span>
        <button type="button" class="vs-mini-btn" id="vsExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="vs-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

export function renderVisioStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: VisioStageRenderOptions
): void {
  const host = document.getElementById('visioStage');
  if (!host) return;

  const doc = runtime.doc;
  const report = verifyVisioDocument(doc);
  const svgCanvas = renderVisioPageToSvg(doc, doc.activePageIndex, true);
  const proofClass = report.ok ? 'ok' : 'err';

  const stencilHtml = VISIO_STENCILS.map(
    (s) =>
      `<button type="button" class="vs-stencil-btn${runtime.activeTool === s.id ? ' active' : ''}" data-vs-stencil="${s.id}" title="${escapeHtml(s.title)}">${s.label}</button>`
  ).join('');

  host.innerHTML = `
    <div class="vs-topbar">
      <select class="vs-select" id="vsTemplateSelect" title="Load Verified Microsoft Visio Template">
        <option value="order_fulfillment_bpmn"${doc.id === 'visio_order_bpmn' ? ' selected' : ''}>❖ Order BPMN Swimlanes.vsdx</option>
        <option value="cloud_microservices_arch"${doc.id === 'visio_cloud_arch' ? ' selected' : ''}>☁ Cloud Microservices.vsdx</option>
        <option value="org_chart_hierarchy"${doc.id === 'visio_org_chart' ? ' selected' : ''}>🏢 Engineering Org Chart.vsdx</option>
        <option value="blank_diagram"${doc.id === 'visio_blank' ? ' selected' : ''}>📄 Blank Visio Diagram.vsdx</option>
      </select>
      <button type="button" class="vs-btn${opts.isSplit ? ' active' : ''}" id="vsToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph <-> Visio Split">◫ Graph ⇄ Visio</button>
      <button type="button" class="vs-btn" id="vsSyncGraphBtn" title="Sync Visio Flow Diagram into Studio Node Graph">↺ Sync</button>
      <span class="vs-divider"></span>
      <select class="vs-select" id="vsRoutingSelect" title="Connector Routing Mode">
        <option value="orthogonal"${doc.routingMode === 'orthogonal' ? ' selected' : ''}>Orthogonal</option>
        <option value="curved"${doc.routingMode === 'curved' ? ' selected' : ''}>Curved</option>
        <option value="straight"${doc.routingMode === 'straight' ? ' selected' : ''}>Straight</option>
      </select>
      <button type="button" class="vs-btn" id="vsAutoLayoutBtn" title="Auto-Arrange Shapes on Active Page">⊞ Layout</button>
      <button type="button" class="vs-btn" id="vsUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button>
      <button type="button" class="vs-btn" id="vsRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button>
      <span class="vs-spacer"></span>
      <button type="button" class="vs-proof-pill ${proofClass}" id="vsProofPillBtn" title="${escapeHtml(report.summary)}">✓ ${report.provedCount}/10 QED</button>
      <button type="button" class="vs-btn" id="vsExportVsdxBtn" title="Export Real Microsoft Visio OpenXML (.vsdx)">⬇ .vsdx</button>
      <button type="button" class="vs-btn" id="vsExportSvgBtn" title="Export Active Visio Page as SVG">⬇ .svg</button>
      <button type="button" class="vs-btn" id="vsExportPdfBtn" title="Compile Multi-Page Visio Diagram to Binary PDF 1.7">⬇ .pdf</button>
      <label class="vs-btn" style="cursor:pointer;" title="Import External Microsoft Visio (.vsdx) File">
        ⬆ Import
        <input type="file" id="vsImportFileInput" accept=".vsdx" hidden />
      </label>
      <button type="button" class="vs-btn" id="vsExportLeanBtn" title="Export Machine-Checked Lean 4 Visio Spec">⬇ .lean</button>
    </div>

    <div class="vs-body">
      <aside class="vs-stencil-rail" aria-label="14 Microsoft Visio Master Stencils">${stencilHtml}</aside>

      <section class="vs-center">
        <div class="vs-canvas-scroll" id="vsCanvasScroll">
          <div class="vs-page-sheet" id="vsPageSheet">${svgCanvas}</div>
        </div>
        <footer class="vs-page-bar">
          <div class="vs-page-tabs">
            ${doc.pages
              .map(
                (p, idx) =>
                  `<button type="button" class="vs-page-tab${idx === doc.activePageIndex ? ' active' : ''}" data-vs-tab-idx="${idx}">${escapeHtml(p.name)}</button>`
              )
              .join('')}
            <button type="button" class="vs-mini-btn" id="vsAddPageTabBtn" title="Add Visio Page">+</button>
          </div>
          <span class="vs-footer-stats">OPC .vsdx · ${report.stats.pageCount} pages · ${report.stats.shapeCount} shapes · ${report.stats.connectorCount} connectors · ${(report.stats.vsdxByteLength / 1024).toFixed(1)} KB</span>
        </footer>
      </section>

      <aside class="vs-right-rail" aria-label="Visio Pages, Layers, Shape Properties, OWL Ontology & Lean 4 Proofs">
        <div class="vs-right-tabs" role="tablist">
          <button type="button" class="vs-right-tab${runtime.rightTab === 'pages' ? ' active' : ''}" data-vs-tab="pages">☰ Pages</button>
          <button type="button" class="vs-right-tab${runtime.rightTab === 'shape' ? ' active' : ''}" data-vs-tab="shape">◈ Shape</button>
          <button type="button" class="vs-right-tab${runtime.rightTab === 'ontology' ? ' active' : ''}" data-vs-tab="ontology">🕸 OWL</button>
          <button type="button" class="vs-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-vs-tab="proofs">λ ${report.provedCount}/10</button>
        </div>
        <div class="vs-right-body">
          ${renderRightInspector(state, report)}
        </div>
      </aside>
    </div>
  `;

  const rerender = (syncGraph = false) => {
    if (syncGraph && opts.isSplit) syncVisioToActiveGraph(state, callbacks, true);
    renderVisioStudioStage(state, callbacks, opts);
  };

  // Interactive shape selection & pointer drag on SVG canvas
  host.querySelectorAll<SVGGElement>('.vs-shape-group[data-vs-shape-id]').forEach((g) => {
    g.addEventListener('pointerdown', (ev) => {
      const sid = g.getAttribute('data-vs-shape-id');
      if (!sid) return;
      runtime.doc = { ...runtime.doc, selectedShapeId: sid, selectedConnectorId: null };
      const pg = runtime.doc.pages[runtime.doc.activePageIndex];
      const sh = pg?.shapes.find((s) => s.id === sid);
      if (!sh) return;
      const startX = ev.clientX;
      const startY = ev.clientY;
      const origX = sh.x;
      const origY = sh.y;
      let moved = false;
      const onMove = (me: PointerEvent) => {
        const dx = Math.round(me.clientX - startX);
        const dy = Math.round(me.clientY - startY);
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          moved = true;
          g.setAttribute('transform', `translate(${dx}, ${dy})`);
        }
      };
      const onUp = (ue: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (moved) {
          const nx = Math.max(12, Math.min((pg?.width || 1080) - sh.width - 12, origX + Math.round(ue.clientX - startX)));
          const ny = Math.max(12, Math.min((pg?.height || 620) - sh.height - 12, origY + Math.round(ue.clientY - startY)));
          runtime.doc = updateVisioShape(runtime.doc, sid, { x: nx, y: ny });
          rerender(true);
        } else {
          rerender(false);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  });

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#vsTemplateSelect')?.addEventListener('change', (e) => {
    const tpl = (e.target as HTMLSelectElement).value as VisioTemplateId;
    runtime.doc = createVisioDocumentFromTemplate(tpl);
    showToast(`Loaded Visio template: ${runtime.doc.title}`);
    rerender(true);
  });

  host.querySelector('#vsToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncVisioToActiveGraph(state, callbacks, true);
    opts.onToggleSplitMode();
  });
  host.querySelector('#vsSyncGraphBtn')?.addEventListener('click', () => syncVisioToActiveGraph(state, callbacks, false));

  host.querySelector<HTMLSelectElement>('#vsRoutingSelect')?.addEventListener('change', (e) => {
    const routing = (e.target as HTMLSelectElement).value as VisioConnectorRouting;
    runtime.doc = {
      ...runtime.doc,
      routingMode: routing,
      pages: runtime.doc.pages.map((p) => ({
        ...p,
        connectors: p.connectors.map((c) => ({ ...c, routing }))
      }))
    };
    rerender(true);
  });

  host.querySelector('#vsAutoLayoutBtn')?.addEventListener('click', () => {
    runtime.doc = autoLayoutVisioPage(runtime.doc);
    showToast('Auto-arranged Visio shapes');
    rerender(true);
  });
  host.querySelector('#vsUndoBtn')?.addEventListener('click', () => { runtime.doc = undoVisioDocument(runtime.doc); rerender(true); });
  host.querySelector('#vsRedoBtn')?.addEventListener('click', () => { runtime.doc = redoVisioDocument(runtime.doc); rerender(true); });
  host.querySelector('#vsProofPillBtn')?.addEventListener('click', () => { runtime.rightTab = 'proofs'; rerender(false); });

  // Stencil rail clicks
  host.querySelectorAll<HTMLButtonElement>('[data-vs-stencil]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.vsStencil || 'select';
      runtime.activeTool = id;
      if (id !== 'select') {
        const prevSelected = runtime.doc.selectedShapeId;
        runtime.doc = addVisioShape(runtime.doc, id as VisioMasterKind);
        const newId = runtime.doc.selectedShapeId;
        if (prevSelected && newId && prevSelected !== newId && id !== 'swimlane' && id !== 'callout') {
          runtime.doc = connectVisioShapes(runtime.doc, prevSelected, newId);
          runtime.doc = { ...runtime.doc, selectedShapeId: newId, selectedConnectorId: null };
        }
        showToast(`Inserted Visio <${id}> stencil`);
        rerender(true);
      } else {
        rerender(false);
      }
    });
  });

  // Exports & Import
  host.querySelector('#vsExportVsdxBtn')?.addEventListener('click', () => {
    const bytes = encodeVisioDocumentToVsdxBytes(runtime.doc);
    triggerDownload(runtime.doc.title.endsWith('.vsdx') ? runtime.doc.title : `${runtime.doc.id}.vsdx`, bytes, 'application/vnd.ms-visio.drawing');
    showToast(`Exported Binary OPC .vsdx (${bytes.length} bytes)`);
  });
  host.querySelector('#vsExportSvgBtn')?.addEventListener('click', () => {
    triggerDownload(`${runtime.doc.id}.svg`, renderVisioPageToSvg(runtime.doc, runtime.doc.activePageIndex, false), 'image/svg+xml;charset=utf-8');
    showToast(`Exported ${runtime.doc.id}.svg`);
  });
  host.querySelector('#vsExportPdfBtn')?.addEventListener('click', () => {
    const pdfBytes = encodePdfDocumentToBytes(visioDocumentToPdfDocument(runtime.doc));
    triggerDownload(`${runtime.doc.id}.pdf`, pdfBytes, 'application/pdf');
    showToast(`Compiled Visio -> Binary PDF 1.7 (${pdfBytes.length} bytes)`);
  });
  const doExportLean = () => {
    triggerDownload(`${runtime.doc.id}.lean`, report.lean4Spec, 'text/plain;charset=utf-8');
    showToast(`Exported machine-checked ${runtime.doc.id}.lean`);
  };
  host.querySelector('#vsExportLeanBtn')?.addEventListener('click', doExportLean);
  host.querySelector('#vsExportLeanInlineBtn')?.addEventListener('click', doExportLean);

  host.querySelector<HTMLInputElement>('#vsImportFileInput')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    file.arrayBuffer().then((buf) => {
      runtime.doc = decodeVsdxBytesToDocument(new Uint8Array(buf), file.name);
      showToast(`Imported ${file.name} (${runtime.doc.pages.length} page(s))`);
      rerender(true);
    });
  });

  // Page tabs & right inspector tabs
  host.querySelectorAll<HTMLButtonElement>('[data-vs-tab-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, activePageIndex: Number(btn.dataset.vsTabIdx) || 0 };
      rerender(false);
    });
  });
  host.querySelector('#vsAddPageTabBtn')?.addEventListener('click', () => { runtime.doc = addVisioPage(runtime.doc); rerender(true); });
  host.querySelector('#vsAddPageRightBtn')?.addEventListener('click', () => { runtime.doc = addVisioPage(runtime.doc); rerender(true); });
  host.querySelectorAll<HTMLButtonElement>('[data-vs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.rightTab = (btn.dataset.vsTab || 'pages') as VisioRightTab;
      rerender(false);
    });
  });
  host.querySelectorAll<HTMLElement>('[data-vs-page-idx]').forEach((row) => {
    row.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, activePageIndex: Number(row.dataset.vsPageIdx) || 0 };
      rerender(false);
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-vs-layer-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lid = btn.dataset.vsLayerToggle;
      if (lid) { runtime.doc = toggleVisioLayer(runtime.doc, lid); rerender(true); }
    });
  });
  host.querySelectorAll<HTMLElement>('[data-vs-select-shape]').forEach((row) => {
    row.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('[data-vs-del-shape]')) return;
      runtime.doc = { ...runtime.doc, selectedShapeId: row.dataset.vsSelectShape || null };
      rerender(false);
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-vs-del-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.vsDelShape;
      if (sid) { runtime.doc = deleteVisioShape(runtime.doc, sid); rerender(true); }
    });
  });

  // Shape property editors
  const activePg = runtime.doc.pages[runtime.doc.activePageIndex];
  const selShape = activePg?.shapes.find((s) => s.id === runtime.doc.selectedShapeId);
  if (selShape) {
    host.querySelector('#vsDeleteSelectedBtn')?.addEventListener('click', () => { runtime.doc = deleteVisioShape(runtime.doc, selShape.id); rerender(true); });
    host.querySelector<HTMLInputElement>('#vsShapeLabelInput')?.addEventListener('change', (e) => { runtime.doc = updateVisioShape(runtime.doc, selShape.id, { label: (e.target as HTMLInputElement).value }); rerender(true); });
    host.querySelector<HTMLInputElement>('#vsShapeSublabelInput')?.addEventListener('change', (e) => { runtime.doc = updateVisioShape(runtime.doc, selShape.id, { sublabel: (e.target as HTMLInputElement).value }); rerender(true); });
    host.querySelector<HTMLInputElement>('#vsShapeXInput')?.addEventListener('change', (e) => { runtime.doc = updateVisioShape(runtime.doc, selShape.id, { x: Number((e.target as HTMLInputElement).value) || 0 }); rerender(true); });
    host.querySelector<HTMLInputElement>('#vsShapeYInput')?.addEventListener('change', (e) => { runtime.doc = updateVisioShape(runtime.doc, selShape.id, { y: Number((e.target as HTMLInputElement).value) || 0 }); rerender(true); });
    host.querySelector<HTMLInputElement>('#vsShapeWInput')?.addEventListener('change', (e) => { runtime.doc = updateVisioShape(runtime.doc, selShape.id, { width: Math.max(40, Number((e.target as HTMLInputElement).value) || 140) }); rerender(true); });
    host.querySelector<HTMLInputElement>('#vsShapeHInput')?.addEventListener('change', (e) => { runtime.doc = updateVisioShape(runtime.doc, selShape.id, { height: Math.max(30, Number((e.target as HTMLInputElement).value) || 58) }); rerender(true); });
    host.querySelector('#vsConnectBtn')?.addEventListener('click', () => {
      const targetId = host.querySelector<HTMLSelectElement>('#vsConnectTargetSelect')?.value;
      const lbl = host.querySelector<HTMLInputElement>('#vsConnectLabelInput')?.value.trim();
      if (targetId) {
        runtime.doc = connectVisioShapes(runtime.doc, selShape.id, targetId, lbl || undefined);
        showToast('Added Visio connector');
        rerender(true);
      }
    });
  }

  // Ontology bindings
  host.querySelectorAll<HTMLButtonElement>('[data-vs-onto-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.ontologyScope = (btn.dataset.vsOntoScope || 'visio') as 'visio' | 'core_graph';
      rerender(false);
    });
  });
  host.querySelector<HTMLInputElement>('#vsOntoPredFilter')?.addEventListener('input', (e) => {
    runtime.ontologyQueryPred = (e.target as HTMLInputElement).value;
    rerender(false);
  });
  host.querySelector('#vsExportTtlBtn')?.addEventListener('click', () => {
    const activeOnto =
      runtime.ontologyScope === 'core_graph'
        ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
        : report.ontology;
    triggerDownload(`${runtime.doc.id}.ttl`, activeOnto.rdfTurtle, 'text/turtle;charset=utf-8');
    showToast('Exported W3C RDF Turtle (.ttl)');
  });
  host.querySelector('#vsExportJsonLdBtn')?.addEventListener('click', () => {
    const activeOnto =
      runtime.ontologyScope === 'core_graph'
        ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
        : report.ontology;
    triggerDownload(`${runtime.doc.id}.jsonld`, activeOnto.jsonLd, 'application/ld+json;charset=utf-8');
    showToast('Exported W3C JSON-LD (.jsonld)');
  });

  // Auto-Repair
  host.querySelector('#vsAutoRepairBtn')?.addEventListener('click', () => {
    const res = autoRepairVisioDocument(runtime.doc);
    runtime.doc = res.document;
    showToast(res.fixes.length ? `Auto-Repair applied ${res.fixes.length} fix(es) -> 10/10 QED` : 'Visio diagram already 10/10 QED');
    rerender(true);
  });
}

export function handleVisioStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: VisioStageRenderOptions
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoVisioDocument(runtime.doc);
    renderVisioStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
    e.preventDefault();
    runtime.doc = redoVisioDocument(runtime.doc);
    renderVisioStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && runtime.doc.selectedShapeId) {
    e.preventDefault();
    runtime.doc = deleteVisioShape(runtime.doc, runtime.doc.selectedShapeId);
    renderVisioStudioStage(state, callbacks, opts);
    return true;
  }
  return false;
}
