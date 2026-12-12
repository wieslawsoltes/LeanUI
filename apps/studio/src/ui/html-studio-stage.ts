/**
 * LeanUI Dual-Mode HTML5 & Semantic Web Studio Stage
 * (Live Sandboxed WYSIWYG / Code Split <-> Procedural Node Graph + CSS3 + OWL 2 + Lean 4)
 */
import {
  analyzeSpecGraphOntology,
  autoRepairHtmlDocument,
  createHtmlDocumentFromTemplate,
  createSemanticElementPreset,
  deleteHtmlElement,
  encodePdfDocumentToBytes,
  escapeHtml,
  findHtmlNodeById,
  htmlDocumentToPdfDocument,
  htmlDocumentToSpecGraph,
  insertHtmlElement,
  parseHtmlToDocument,
  queryKnowledgeGraph,
  redoHtmlDocument,
  serializeCssRules,
  serializeHtmlDocument,
  toggleHtmlTransform,
  undoHtmlDocument,
  updateHtmlElement,
  updateHtmlHead,
  verifyHtmlDocument,
  type HtmlDocument,
  type HtmlElementNode,
  type HtmlTemplateId,
  type HtmlTransformKind,
  type HtmlViewportPreset
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { showToast } from './dom.js';

export interface HtmlStageRenderOptions {
  isSplit: boolean;
  onToggleSplitMode: () => void;
}

type HtmlRightTab = 'dom' | 'style' | 'ontology' | 'proofs';
type HtmlViewMode = 'wysiwyg' | 'code_split' | 'raw';

interface HtmlRuntimeState {
  doc: HtmlDocument;
  activeTool: string;
  viewMode: HtmlViewMode;
  rightTab: HtmlRightTab;
  ontologyScope: 'html' | 'core_graph';
  ontologyQueryPred: string;
  lastSyncedGraphTitle: string;
}

const runtime: HtmlRuntimeState = {
  doc: createHtmlDocumentFromTemplate('saas_landing_page'),
  activeTool: 'select',
  viewMode: 'wysiwyg',
  rightTab: 'dom',
  ontologyScope: 'html',
  ontologyQueryPred: '',
  lastSyncedGraphTitle: ''
};

const HTML_TOOLS: Array<{ id: string; label: string; title: string }> = [
  { id: 'select', label: '↖', title: 'Select & Inspect Element' },
  { id: 'header', label: 'hdr', title: 'Insert <header> Landmark' },
  { id: 'nav', label: 'nav', title: 'Insert <nav> Navigation Landmark' },
  { id: 'section', label: 'sec', title: 'Insert <section> Card Block' },
  { id: 'h2', label: 'h2', title: 'Insert <h2> Section Heading' },
  { id: 'p', label: 'p', title: 'Insert <p> Paragraph' },
  { id: 'button', label: 'btn', title: 'Insert Accessible <button type="button">' },
  { id: 'a', label: 'a', title: 'Insert Hyperlink <a href>' },
  { id: 'img', label: 'img', title: 'Insert Responsive <img> with Alt Text' },
  { id: 'form', label: 'frm', title: 'Insert Accessible <form> with <label for>' },
  { id: 'details', label: 'dtl', title: 'Insert Native <details><summary> Disclosure' },
  { id: 'table', label: 'tbl', title: 'Insert Semantic <table> with <caption> & <th scope>' },
  { id: 'article', label: 'art', title: 'Insert <article> Card' },
  { id: 'footer', label: 'ftr', title: 'Insert <footer> Landmark' }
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

function syncHtmlToActiveGraph(state: StudioState, callbacks: StudioCallbacks, quiet = false): void {
  const graph = htmlDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  runtime.lastSyncedGraphTitle = graph.title;
  callbacks.refreshAll({ rebuildPreview: false });
  if (!quiet) showToast(`Synced HTML5 DOM (${graph.nodes.length} nodes) to Studio Graph`);
}

function renderDomTreeHtml(node: HtmlElementNode, selectedId: string | null, depth = 0): string {
  const pad = Math.min(depth, 5) * 10;
  const label = node.attrs.id ? `#${node.attrs.id}` : node.attrs.class ? `.${node.attrs.class.split(' ')[0]}` : (node.text || '').slice(0, 18);
  const row = `
    <div class="hs-row${node.id === selectedId ? ' active' : ''}" data-hs-select-node="${escapeHtml(node.id)}" style="margin-left:${pad}px;">
      <span style="display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;">
        <span class="hs-tag-pill">&lt;${escapeHtml(node.tag)}&gt;</span>
        <span style="font-size:10.5px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(label)}</span>
      </span>
      ${node.id !== 'el_body_root' ? `<button type="button" class="hs-mini-btn" data-hs-del-node="${escapeHtml(node.id)}" title="Delete Element">✕</button>` : ''}
    </div>
  `;
  return row + node.children.map((ch) => renderDomTreeHtml(ch, selectedId, depth + 1)).join('');
}

function renderRightInspector(
  state: StudioState,
  report: ReturnType<typeof verifyHtmlDocument>
): string {
  const doc = runtime.doc;

  if (runtime.rightTab === 'dom') {
    return `
      <div class="hs-section">
        <div class="hs-section-title"><span>&lt;head&gt; Document Metadata</span></div>
        <label class="hs-field">Document &lt;title&gt;<input class="hs-input" id="hsTitleInput" value="${escapeHtml(doc.head.title)}" /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <label class="hs-field">lang<input class="hs-input" id="hsLangInput" value="${escapeHtml(doc.head.lang)}" /></label>
          <label class="hs-field">charset<input class="hs-input" id="hsCharsetInput" value="${escapeHtml(doc.head.charset)}" /></label>
        </div>
      </div>
      <div class="hs-section">
        <div class="hs-section-title">
          <span>Semantic DOM Tree (${report.stats.elementCount})</span>
          <button type="button" class="hs-mini-btn" id="hsQuickAddSecBtn">+ Section</button>
        </div>
        ${renderDomTreeHtml(doc.root, doc.selectedNodeId)}
      </div>
    `;
  }

  if (runtime.rightTab === 'style') {
    const sel = findHtmlNodeById(doc.root, doc.selectedNodeId) || doc.root;
    const attrLines = Object.entries(sel.attrs)
      .map(([k, v]) => (v === '' ? k : `${k}="${v}"`))
      .join(' ');
    const fxRows = doc.transforms
      .map(
        (t) => `
      <div class="hs-row" style="cursor:default;">
        <span style="font-size:10.5px;">${escapeHtml(t.label)}</span>
        <button type="button" class="hs-mini-btn${t.enabled ? ' active' : ''}" data-hs-tf-toggle="${escapeHtml(t.kind)}">${t.enabled ? 'ON' : 'OFF'}</button>
      </div>`
      )
      .join('');
    const cssRows = doc.cssRules
      .slice(0, 8)
      .map(
        (r) => `
      <div class="hs-triple-row">
        <strong style="color:var(--accent-focus,#25589c);">${escapeHtml(r.selector)}</strong>
        <span style="color:var(--text-muted);"> { ${Object.keys(r.declarations).length} prop(s) }</span>
      </div>`
      )
      .join('');

    return `
      <div class="hs-section">
        <div class="hs-section-title">
          <span>Selected: &lt;${escapeHtml(sel.tag)}&gt;</span>
          ${sel.id !== doc.root.id ? `<button type="button" class="hs-mini-btn" id="hsDeleteSelectedBtn">Delete</button>` : ''}
        </div>
        <label class="hs-field">Text Content<input class="hs-input" id="hsNodeTextInput" value="${escapeHtml(sel.text || '')}" /></label>
        <label class="hs-field">id Attribute<input class="hs-input" id="hsNodeIdAttrInput" value="${escapeHtml(sel.attrs.id || '')}" placeholder="e.g. hero-cta" /></label>
        <label class="hs-field">class Attribute<input class="hs-input" id="hsNodeClassAttrInput" value="${escapeHtml(sel.attrs.class || '')}" placeholder="e.g. card hero" /></label>
        <div class="hs-triple-row" style="color:var(--text-muted);">${escapeHtml(attrLines || '(no attributes)')}</div>
      </div>
      <div class="hs-section">
        <div class="hs-section-title"><span>Non-Destructive Publishing FX</span></div>
        ${fxRows}
      </div>
      <div class="hs-section">
        <div class="hs-section-title"><span>CSS3 Cascade Rules (${doc.cssRules.length})</span></div>
        ${cssRows}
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
      <div class="hs-row" style="cursor:default;">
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
      <div class="hs-triple-row">
        <span>${escapeHtml(t.subject)}</span>
        <span style="color:var(--accent-focus,#25589c);font-weight:700;"> ${escapeHtml(t.predicate)} </span>
        <span>${escapeHtml(t.object)}</span>
      </div>`
      )
      .join('');

    return `
      <div class="hs-section">
        <div class="hs-section-title"><span>Reusable OWL 2 / SHACL Engine</span></div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="hs-mini-btn${runtime.ontologyScope === 'html' ? ' active' : ''}" data-hs-onto-scope="html">HTML5 DOM KG</button>
          <button type="button" class="hs-mini-btn${runtime.ontologyScope === 'core_graph' ? ' active' : ''}" data-hs-onto-scope="core_graph">LeanUI Core Graph</button>
        </div>
        <div style="font-size:10.5px;font-weight:600;color:${ontoReport.contradictions.length === 0 ? '#047857' : '#b91c1c'};">${escapeHtml(ontoReport.summary)}</div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="hs-mini-btn" id="hsExportTtlBtn">⬇ .ttl (RDF)</button>
          <button type="button" class="hs-mini-btn" id="hsExportJsonLdBtn">⬇ .jsonld</button>
        </div>
      </div>
      <div class="hs-section">
        <div class="hs-section-title"><span>Inferred OWL Class Hierarchy</span></div>
        ${classRows}
      </div>
      <div class="hs-section">
        <div class="hs-section-title"><span>SPARQL-Style Triple Query (${queried.length})</span></div>
        <input class="hs-input" id="hsOntoPredFilter" placeholder="Filter predicate (e.g. html:contains, html:referencesId)..." value="${escapeHtml(runtime.ontologyQueryPred)}" />
        ${tripleRows}
      </div>
    `;
  }

  // Proofs tab (λ 10/10)
  const theoremCards = report.theorems
    .map(
      (t) => `
    <div class="hs-theorem-card">
      <div class="hs-theorem-head">
        <span>${escapeHtml(t.title)}</span>
        <span class="hs-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
      </div>
      <div style="font-family:var(--font-mono,monospace);font-size:9.5px;color:var(--text-muted);">${escapeHtml(t.id)}</div>
      <div style="font-size:10px;color:var(--text-muted);">${escapeHtml(t.detail)}</div>
    </div>`
    )
    .join('');

  return `
    <div class="hs-section">
      <div class="hs-section-title">
        <span>Formal Lean 4 + WCAG Proofs (${report.provedCount}/10)</span>
        <button type="button" class="hs-mini-btn" id="hsAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      <div style="font-size:10.5px;font-weight:600;color:${report.ok ? '#047857' : '#b91c1c'};">${escapeHtml(report.summary)}</div>
      ${theoremCards}
    </div>
    <div class="hs-section">
      <div class="hs-section-title">
        <span>Lean 4.14.0 Specification</span>
        <button type="button" class="hs-mini-btn" id="hsExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="hs-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

export function renderHtmlStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: HtmlStageRenderOptions
): void {
  const host = document.getElementById('htmlStage');
  if (!host) return;

  const doc = runtime.doc;
  const report = verifyHtmlDocument(doc);
  const fullHtml = serializeHtmlDocument(doc);
  const previewSrcdoc = serializeHtmlDocument(doc, { previewMode: true });
  const proofClass = report.ok ? 'ok' : 'err';

  const toolRailHtml = HTML_TOOLS.map(
    (t) =>
      `<button type="button" class="hs-tool-btn${runtime.activeTool === t.id ? ' active' : ''}" data-hs-tool="${t.id}" title="${escapeHtml(t.title)}">${t.label}</button>`
  ).join('');

  const showCode = runtime.viewMode === 'code_split' || runtime.viewMode === 'raw';
  const showPreview = runtime.viewMode === 'wysiwyg' || runtime.viewMode === 'code_split';

  host.innerHTML = `
    <div class="hs-topbar">
      <select class="hs-select" id="hsTemplateSelect" title="Load Verified HTML5 Template">
        <option value="saas_landing_page"${doc.id === 'html_saas_landing' ? ' selected' : ''}>🌐 SaaS Landing (HTML5)</option>
        <option value="semantic_docs_portal"${doc.id === 'html_docs_portal' ? ' selected' : ''}>📚 Semantic Docs Portal</option>
        <option value="interactive_dashboard_app"${doc.id === 'html_dashboard_app' ? ' selected' : ''}>📊 Reliability Dashboard</option>
        <option value="blank_html5"${doc.id === 'html_blank' ? ' selected' : ''}>📄 Blank HTML5</option>
      </select>
      <button type="button" class="hs-btn${opts.isSplit ? ' active' : ''}" id="hsToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph <-> HTML5 Split">◫ Graph ⇄ HTML</button>
      <button type="button" class="hs-btn" id="hsSyncGraphBtn" title="Sync HTML5 DOM Tree into Studio Node Graph">↺ Sync</button>
      <span class="hs-divider"></span>
      <select class="hs-select" id="hsViewModeSelect" title="Authoring View Mode">
        <option value="wysiwyg"${runtime.viewMode === 'wysiwyg' ? ' selected' : ''}>WYSIWYG</option>
        <option value="code_split"${runtime.viewMode === 'code_split' ? ' selected' : ''}>Code | Preview</option>
        <option value="raw"${runtime.viewMode === 'raw' ? ' selected' : ''}>Raw HTML</option>
      </select>
      <select class="hs-select" id="hsViewportSelect" title="Responsive Viewport Width">
        <option value="desktop"${doc.viewport === 'desktop' ? ' selected' : ''}>Desktop</option>
        <option value="tablet"${doc.viewport === 'tablet' ? ' selected' : ''}>Tablet 768px</option>
        <option value="mobile"${doc.viewport === 'mobile' ? ' selected' : ''}>Mobile 390px</option>
      </select>
      <button type="button" class="hs-btn" id="hsUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button>
      <button type="button" class="hs-btn" id="hsRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button>
      <span class="hs-spacer"></span>
      <button type="button" class="hs-proof-pill ${proofClass}" id="hsProofPillBtn" title="${escapeHtml(report.summary)}">✓ ${report.provedCount}/10 QED</button>
      <button type="button" class="hs-btn" id="hsExportHtmlBtn" title="Export Standalone HTML5 (.html)">⬇ .html</button>
      <button type="button" class="hs-btn" id="hsExportCssBtn" title="Export CSS3 Stylesheet (.css)">⬇ .css</button>
      <button type="button" class="hs-btn" id="hsExportPdfBtn" title="Compile HTML5 Page to Binary PDF 1.7 (.pdf)">⬇ .pdf</button>
      <label class="hs-btn" style="cursor:pointer;" title="Import External .html File for Live Editing & Verification">
        ⬆ Import
        <input type="file" id="hsImportFileInput" accept=".html,.htm" hidden />
      </label>
      <button type="button" class="hs-btn" id="hsExportLeanBtn" title="Export Machine-Checked Lean 4 HTML5 Spec">⬇ .lean</button>
    </div>

    <div class="hs-body">
      <aside class="hs-tool-rail" aria-label="14 Semantic HTML5 Element Tools">${toolRailHtml}</aside>

      <section class="hs-center">
        <div class="hs-workspace-panes">
          ${
            showCode
              ? `<div class="hs-code-pane">
                  <div class="hs-code-header">
                    <span>HTML5 + CSS3 Source (${report.stats.htmlByteLength} bytes)</span>
                    <button type="button" class="hs-mini-btn" id="hsApplyRawHtmlBtn">Apply HTML</button>
                  </div>
                  <textarea class="hs-code-textarea" id="hsRawHtmlInput" spellcheck="false">${escapeHtml(fullHtml)}</textarea>
                </div>`
              : ''
          }
          ${
            showPreview
              ? `<div class="hs-preview-pane">
                  <div class="hs-viewport-shell vp-${doc.viewport}">
                    <div class="hs-browser-chrome">
                      <div class="hs-chrome-dots"><span class="hs-chrome-dot"></span><span class="hs-chrome-dot"></span><span class="hs-chrome-dot"></span></div>
                      <span class="hs-chrome-url">https://verified.leanui.dev/${escapeHtml(doc.id)}.html · ${doc.viewport}</span>
                    </div>
                    <iframe class="hs-preview-iframe" id="hsPreviewIframe" title="Live Sandboxed HTML5 Preview" sandbox="allow-same-origin"></iframe>
                  </div>
                </div>`
              : ''
          }
        </div>
        <footer class="hs-statusbar">
          <span>HTML5 Living Standard · ${report.stats.elementCount} elements · ${report.stats.landmarkCount} landmarks · ${report.stats.cssRuleCount} CSS rules</span>
          <span>Selected: ${escapeHtml(doc.selectedNodeId || 'body')} · ${(report.stats.htmlByteLength / 1024).toFixed(1)} KB</span>
        </footer>
      </section>

      <aside class="hs-right-rail" aria-label="HTML5 DOM Tree, Style & FX, OWL 2 Ontology & Lean 4 Proofs">
        <div class="hs-right-tabs" role="tablist">
          <button type="button" class="hs-right-tab${runtime.rightTab === 'dom' ? ' active' : ''}" data-hs-tab="dom">☰ DOM</button>
          <button type="button" class="hs-right-tab${runtime.rightTab === 'style' ? ' active' : ''}" data-hs-tab="style">◈ Style</button>
          <button type="button" class="hs-right-tab${runtime.rightTab === 'ontology' ? ' active' : ''}" data-hs-tab="ontology">🕸 OWL</button>
          <button type="button" class="hs-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-hs-tab="proofs">λ ${report.provedCount}/10</button>
        </div>
        <div class="hs-right-body">
          ${renderRightInspector(state, report)}
        </div>
      </aside>
    </div>
  `;

  // Populate sandboxed iframe srcdoc & attach click-to-select listener
  const iframe = host.querySelector<HTMLIFrameElement>('#hsPreviewIframe');
  if (iframe) {
    iframe.srcdoc = previewSrcdoc;
    iframe.addEventListener('load', () => {
      try {
        const iDoc = iframe.contentDocument;
        if (!iDoc) return;
        iDoc.addEventListener('click', (ev) => {
          const el = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-hs-id]');
          if (!el) return;
          ev.preventDefault();
          const nid = el.getAttribute('data-hs-id');
          if (nid && nid !== runtime.doc.selectedNodeId) {
            runtime.doc = { ...runtime.doc, selectedNodeId: nid };
            renderHtmlStudioStage(state, callbacks, opts);
          }
        });
      } catch {
        // Cross-origin guard
      }
    });
  }

  const rerender = (syncGraph = false) => {
    if (syncGraph && opts.isSplit) syncHtmlToActiveGraph(state, callbacks, true);
    renderHtmlStudioStage(state, callbacks, opts);
  };

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#hsTemplateSelect')?.addEventListener('change', (e) => {
    const tpl = (e.target as HTMLSelectElement).value as HtmlTemplateId;
    runtime.doc = createHtmlDocumentFromTemplate(tpl);
    showToast(`Loaded HTML5 template: ${runtime.doc.head.title}`);
    rerender(true);
  });

  host.querySelector('#hsToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncHtmlToActiveGraph(state, callbacks, true);
    opts.onToggleSplitMode();
  });

  host.querySelector('#hsSyncGraphBtn')?.addEventListener('click', () => {
    syncHtmlToActiveGraph(state, callbacks, false);
  });

  host.querySelector<HTMLSelectElement>('#hsViewModeSelect')?.addEventListener('change', (e) => {
    runtime.viewMode = (e.target as HTMLSelectElement).value as HtmlViewMode;
    rerender(false);
  });

  host.querySelector<HTMLSelectElement>('#hsViewportSelect')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, viewport: (e.target as HTMLSelectElement).value as HtmlViewportPreset };
    rerender(false);
  });

  host.querySelector('#hsUndoBtn')?.addEventListener('click', () => {
    runtime.doc = undoHtmlDocument(runtime.doc);
    rerender(true);
  });
  host.querySelector('#hsRedoBtn')?.addEventListener('click', () => {
    runtime.doc = redoHtmlDocument(runtime.doc);
    rerender(true);
  });

  host.querySelector('#hsProofPillBtn')?.addEventListener('click', () => {
    runtime.rightTab = 'proofs';
    rerender(false);
  });

  // Left 14-tool semantic rail
  host.querySelectorAll<HTMLButtonElement>('[data-hs-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const toolId = btn.dataset.hsTool || 'select';
      runtime.activeTool = toolId;
      if (toolId !== 'select') {
        const preset = createSemanticElementPreset(toolId);
        runtime.doc = insertHtmlElement(runtime.doc, runtime.doc.selectedNodeId, preset);
        showToast(`Inserted semantic <${preset.tag}> element`);
        rerender(true);
      } else {
        rerender(false);
      }
    });
  });

  // Raw HTML apply
  host.querySelector('#hsApplyRawHtmlBtn')?.addEventListener('click', () => {
    const ta = host.querySelector<HTMLTextAreaElement>('#hsRawHtmlInput');
    if (!ta) return;
    const parsed = parseHtmlToDocument(ta.value, runtime.doc.id);
    runtime.doc = { ...parsed, viewport: runtime.doc.viewport, historyPast: runtime.doc.historyPast };
    showToast('Parsed & synced HTML5 source into live DOM');
    rerender(true);
  });

  // Exports & Import
  host.querySelector('#hsExportHtmlBtn')?.addEventListener('click', () => {
    triggerDownload(`${runtime.doc.id}.html`, serializeHtmlDocument(runtime.doc), 'text/html;charset=utf-8');
    showToast(`Exported ${runtime.doc.id}.html`);
  });
  host.querySelector('#hsExportCssBtn')?.addEventListener('click', () => {
    triggerDownload(`${runtime.doc.id}.css`, serializeCssRules(runtime.doc.cssRules), 'text/css;charset=utf-8');
    showToast(`Exported ${runtime.doc.id}.css`);
  });
  host.querySelector('#hsExportPdfBtn')?.addEventListener('click', () => {
    const pdfBytes = encodePdfDocumentToBytes(htmlDocumentToPdfDocument(runtime.doc));
    triggerDownload(`${runtime.doc.id}.pdf`, pdfBytes, 'application/pdf');
    showToast(`Compiled HTML5 -> Binary PDF 1.7 (${pdfBytes.length} bytes)`);
  });
  const doExportLean = () => {
    triggerDownload(`${runtime.doc.id}.lean`, report.lean4Spec, 'text/plain;charset=utf-8');
    showToast(`Exported machine-checked ${runtime.doc.id}.lean`);
  };
  host.querySelector('#hsExportLeanBtn')?.addEventListener('click', doExportLean);
  host.querySelector('#hsExportLeanInlineBtn')?.addEventListener('click', doExportLean);

  host.querySelector<HTMLInputElement>('#hsImportFileInput')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      runtime.doc = parseHtmlToDocument(txt, file.name.replace(/\.[^.]+$/, '') || 'imported_html');
      showToast(`Imported ${file.name} (${verifyHtmlDocument(runtime.doc).stats.elementCount} elements)`);
      rerender(true);
    });
  });

  // Right inspector tabs & actions
  host.querySelectorAll<HTMLButtonElement>('[data-hs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.rightTab = (btn.dataset.hsTab || 'dom') as HtmlRightTab;
      rerender(false);
    });
  });

  host.querySelectorAll<HTMLElement>('[data-hs-select-node]').forEach((row) => {
    row.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('[data-hs-del-node]')) return;
      runtime.doc = { ...runtime.doc, selectedNodeId: row.dataset.hsSelectNode || null };
      rerender(false);
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-hs-del-node]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nid = btn.dataset.hsDelNode;
      if (!nid) return;
      runtime.doc = deleteHtmlElement(runtime.doc, nid);
      rerender(true);
    });
  });

  host.querySelector('#hsQuickAddSecBtn')?.addEventListener('click', () => {
    const sec = createSemanticElementPreset('section');
    runtime.doc = insertHtmlElement(runtime.doc, 'el_main', sec);
    rerender(true);
  });

  host.querySelector<HTMLInputElement>('#hsTitleInput')?.addEventListener('change', (e) => {
    runtime.doc = updateHtmlHead(runtime.doc, { title: (e.target as HTMLInputElement).value });
    rerender(true);
  });
  host.querySelector<HTMLInputElement>('#hsLangInput')?.addEventListener('change', (e) => {
    runtime.doc = updateHtmlHead(runtime.doc, { lang: (e.target as HTMLInputElement).value });
    rerender(true);
  });
  host.querySelector<HTMLInputElement>('#hsCharsetInput')?.addEventListener('change', (e) => {
    runtime.doc = updateHtmlHead(runtime.doc, { charset: (e.target as HTMLInputElement).value });
    rerender(true);
  });

  // Style / Node Inspector bindings
  const selNode = findHtmlNodeById(runtime.doc.root, runtime.doc.selectedNodeId) || runtime.doc.root;
  host.querySelector('#hsDeleteSelectedBtn')?.addEventListener('click', () => {
    runtime.doc = deleteHtmlElement(runtime.doc, selNode.id);
    rerender(true);
  });
  host.querySelector<HTMLInputElement>('#hsNodeTextInput')?.addEventListener('change', (e) => {
    runtime.doc = updateHtmlElement(runtime.doc, selNode.id, { text: (e.target as HTMLInputElement).value });
    rerender(true);
  });
  host.querySelector<HTMLInputElement>('#hsNodeIdAttrInput')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLInputElement).value.trim();
    const attrs = { ...selNode.attrs };
    if (val) attrs.id = val;
    else delete attrs.id;
    runtime.doc = updateHtmlElement(runtime.doc, selNode.id, { attrs });
    rerender(true);
  });
  host.querySelector<HTMLInputElement>('#hsNodeClassAttrInput')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLInputElement).value.trim();
    const attrs = { ...selNode.attrs };
    if (val) attrs.class = val;
    else delete attrs.class;
    runtime.doc = updateHtmlElement(runtime.doc, selNode.id, { attrs });
    rerender(true);
  });

  host.querySelectorAll<HTMLButtonElement>('[data-hs-tf-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.hsTfToggle as HtmlTransformKind;
      runtime.doc = toggleHtmlTransform(runtime.doc, kind);
      rerender(true);
    });
  });

  // Ontology bindings
  host.querySelectorAll<HTMLButtonElement>('[data-hs-onto-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.ontologyScope = (btn.dataset.hsOntoScope || 'html') as 'html' | 'core_graph';
      rerender(false);
    });
  });
  host.querySelector<HTMLInputElement>('#hsOntoPredFilter')?.addEventListener('input', (e) => {
    runtime.ontologyQueryPred = (e.target as HTMLInputElement).value;
    rerender(false);
  });
  host.querySelector('#hsExportTtlBtn')?.addEventListener('click', () => {
    const activeOnto =
      runtime.ontologyScope === 'core_graph'
        ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
        : report.ontology;
    triggerDownload(`${runtime.doc.id}.ttl`, activeOnto.rdfTurtle, 'text/turtle;charset=utf-8');
    showToast('Exported W3C RDF Turtle (.ttl)');
  });
  host.querySelector('#hsExportJsonLdBtn')?.addEventListener('click', () => {
    const activeOnto =
      runtime.ontologyScope === 'core_graph'
        ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
        : report.ontology;
    triggerDownload(`${runtime.doc.id}.jsonld`, activeOnto.jsonLd, 'application/ld+json;charset=utf-8');
    showToast('Exported W3C JSON-LD (.jsonld)');
  });

  // Auto-Repair binding
  host.querySelector('#hsAutoRepairBtn')?.addEventListener('click', () => {
    const res = autoRepairHtmlDocument(runtime.doc);
    runtime.doc = res.document;
    showToast(res.fixes.length ? `Auto-Repair applied ${res.fixes.length} fix(es) -> 10/10 QED` : 'HTML5 document already 10/10 QED');
    rerender(true);
  });
}

export function handleHtmlStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: HtmlStageRenderOptions
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoHtmlDocument(runtime.doc);
    renderHtmlStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
    e.preventDefault();
    runtime.doc = redoHtmlDocument(runtime.doc);
    renderHtmlStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && runtime.doc.selectedNodeId && runtime.doc.selectedNodeId !== runtime.doc.root.id) {
    e.preventDefault();
    runtime.doc = deleteHtmlElement(runtime.doc, runtime.doc.selectedNodeId);
    renderHtmlStudioStage(state, callbacks, opts);
    return true;
  }
  return false;
}
