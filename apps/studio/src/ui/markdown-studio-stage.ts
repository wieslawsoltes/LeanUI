/**
 * LeanUI Dual-Mode Markdown Studio Stage (Obsidian / Typora / GFM Class)
 * WYSIWYG Visual + Live Source Split <-> Procedural Graph Split
 * + Non-Destructive Publishing Transforms + Direct Markdown -> PDF 1.7 + OWL 2 + 10 Lean 4 Proofs.
 */
import {
  addMarkdownBlock,
  analyzeSpecGraphOntology,
  autoRepairMarkdownDocument,
  createMarkdownDocumentFromTemplate,
  deleteMarkdownBlocks,
  duplicateMarkdownBlock,
  encodePdfDocumentToBytes,
  escapeHtml,
  markdownDocumentToPdfDocument,
  markdownDocumentToSpecGraph,
  moveMarkdownBlock,
  parseMarkdownToDocument,
  queryKnowledgeGraph,
  redoMarkdownDoc,
  renderMarkdownToHtml,
  serializeMarkdownDocument,
  slugifyMarkdownHeading,
  syncFromRawMarkdown,
  toggleMarkdownTransform,
  toggleTaskListItem,
  uid,
  undoMarkdownDoc,
  updateMarkdownBlock,
  updateMarkdownFrontmatter,
  verifyMarkdownDocument,
  type MarkdownBlock,
  type MarkdownDocument,
  type MarkdownEditorViewMode,
  type MarkdownTemplateId,
  type MarkdownToolId,
  type SpecGraph
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';

type MarkdownRightTab = 'outline' | 'props' | 'ontology' | 'proofs';

interface MarkdownStageRuntime {
  doc: MarkdownDocument;
  rightTab: MarkdownRightTab;
  ontologyScope: 'markdown' | 'core_graph';
  ontologyQueryPred: string;
}

const runtime: MarkdownStageRuntime = {
  doc: createMarkdownDocumentFromTemplate('architecture_rfc'),
  rightTab: 'outline',
  ontologyScope: 'markdown',
  ontologyQueryPred: ''
};

const MD_TOOLS: Array<{ id: MarkdownToolId; icon: string; key: string; title: string; dividerAfter?: boolean }> = [
  { id: 'select', icon: '↖', key: 'V', title: 'Select Markdown Block (V)', dividerAfter: true },
  { id: 'h1', icon: 'H1', key: '1', title: 'Insert Heading H1' },
  { id: 'h2', icon: 'H2', key: '2', title: 'Insert Section Heading H2' },
  { id: 'h3', icon: 'H3', key: '3', title: 'Insert Sub-Heading H3' },
  { id: 'paragraph', icon: '¶', key: 'P', title: 'Insert Markdown Paragraph', dividerAfter: true },
  { id: 'code_fence', icon: '</>', key: 'C', title: 'Insert Syntax-Tagged Fenced Code Block' },
  { id: 'callout', icon: '❝', key: 'Q', title: 'Insert GitHub Alert Callout (> [!NOTE])' },
  { id: 'checklist', icon: '☑', key: 'L', title: 'Insert GFM Task Checklist (- [x])' },
  { id: 'table', icon: '⊞', key: 'T', title: 'Insert GFM Data Table', dividerAfter: true },
  { id: 'mermaid', icon: '⬡', key: 'M', title: 'Insert Mermaid Flowchart Diagram' },
  { id: 'math_block', icon: '∑', key: '$$', title: 'Insert Display Math Block ($$ ... $$)' },
  { id: 'image', icon: '🖼', key: 'IM', title: 'Insert Accessible Image Figure' },
  { id: 'thematic_break', icon: '—', key: 'HR', title: 'Insert Thematic Break (---)' },
  { id: 'footnote_def', icon: '¹', key: 'FN', title: 'Insert Footnote Definition ([^id]:)' }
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

function syncMarkdownToStudioGraph(state: StudioState, callbacks: StudioCallbacks): void {
  const graph: SpecGraph = markdownDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  callbacks.refreshAll({ rebuildPreview: false });
}

function makeBlockForTool(tool: MarkdownToolId, count: number): MarkdownBlock | null {
  if (tool === 'h1' || tool === 'h2' || tool === 'h3') {
    const level = tool === 'h1' ? 1 : tool === 'h2' ? 2 : 3;
    const text = level === 1 ? 'Document Title' : `Section ${count + 1}`;
    return { id: uid('hd'), kind: 'heading', level, text, slug: slugifyMarkdownHeading(text) };
  }
  if (tool === 'paragraph') {
    return { id: uid('p'), kind: 'paragraph', text: 'Write verified Markdown prose with **bold**, `inline code`, and [internal links](#executive-overview).' };
  }
  if (tool === 'code_fence') {
    return { id: uid('cod'), kind: 'code_fence', language: 'typescript', filename: 'example.ts', code: 'export const verified = true;' };
  }
  if (tool === 'callout') {
    return { id: uid('bq'), kind: 'blockquote', callout: 'TIP', text: 'Use **1-Click Auto-Repair** to guarantee monotonic headings and XSS-safe URLs.' };
  }
  if (tool === 'checklist') {
    return { id: uid('lst'), kind: 'list', ordered: false, items: [{ text: 'Verify 10/10 Lean 4 theorems', checked: true }, { text: 'Export HTML5 & PDF 1.7', checked: false }] };
  }
  if (tool === 'table') {
    return { id: uid('tbl'), kind: 'table', headers: ['Property', 'Value', 'Status'], alignments: ['left', 'center', 'right'], rows: [['Parser', 'CommonMark + GFM', 'QED'], ['Export', 'MD / HTML / PDF', 'QED']] };
  }
  if (tool === 'mermaid') {
    return { id: uid('mmd'), kind: 'mermaid', diagramType: 'flowchart', code: 'flowchart LR\n  A[Markdown] --> B[Lean 4 QED]\n  B --> C[PDF 1.7]' };
  }
  if (tool === 'math_block') {
    return { id: uid('mth'), kind: 'math_block', latex: '\\forall d,\\; \\text{Verify}(d) = \\text{QED}' };
  }
  if (tool === 'image') {
    return { id: uid('img'), kind: 'image', alt: `Architecture Diagram ${count + 1}`, url: 'leanui://diagrams/architecture.svg', caption: `Fig ${count + 1}. Verified Diagram` };
  }
  if (tool === 'thematic_break') {
    return { id: uid('hr'), kind: 'thematic_break' };
  }
  if (tool === 'footnote_def') {
    return { id: uid('fn'), kind: 'footnote_def', label: `note-${count + 1}`, text: 'Supporting citation verified by LeanUI.' };
  }
  return null;
}

function renderOutlineTab(doc: MarkdownDocument): string {
  const headings = doc.blocks.filter((b) => b.kind === 'heading');
  const outlineRows = headings
    .map(
      (h) => `
      <div class="ms-row${doc.selectedBlockIds.includes(h.id) ? ' active' : ''}" data-md-sel-blk="${escapeHtml(h.id)}" style="padding-left:${6 + (h.level - 1) * 10}px">
        <span class="ms-chip">H${h.level}</span>
        <span class="ms-row-name">${escapeHtml(h.text)}</span>
      </div>
    `
    )
    .join('');

  const blockRows = doc.blocks
    .map((b) => {
      const lbl =
        b.kind === 'heading'
          ? b.text
          : b.kind === 'paragraph'
            ? b.text.slice(0, 38)
            : b.kind === 'code_fence'
              ? `${b.language || 'plain'} · ${b.filename || 'code'}`
              : b.kind === 'blockquote'
                ? `${b.callout || 'Quote'}: ${b.text.slice(0, 26)}`
                : b.kind === 'image'
                  ? b.alt || b.url
                  : b.kind;
      return `
        <div class="ms-row${doc.selectedBlockIds.includes(b.id) ? ' active' : ''}" data-md-sel-blk="${escapeHtml(b.id)}">
          <span class="ms-chip">${escapeHtml(b.kind.replace('_', ' '))}</span>
          <span class="ms-row-name">${escapeHtml(lbl)}</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="ms-section">
      <div class="ms-section-hdr"><span>YAML Frontmatter</span><span class="ms-chip">v${escapeHtml(doc.frontmatter.version)}</span></div>
      <label class="ms-field">Title<input class="ms-input" id="msFmTitleInput" value="${escapeHtml(doc.frontmatter.title)}" /></label>
      <label class="ms-field">Author<input class="ms-input" id="msFmAuthorInput" value="${escapeHtml(doc.frontmatter.author)}" /></label>
    </div>

    <div class="ms-section">
      <div class="ms-section-hdr"><span>Heading Outline (${headings.length})</span></div>
      ${outlineRows || '<div style="font-size:11px;color:var(--text-muted)">No headings yet.</div>'}
    </div>

    <div class="ms-section">
      <div class="ms-section-hdr"><span>AST Blocks (${doc.blocks.length})</span></div>
      ${blockRows}
    </div>
  `;
}

function renderPropsAndFxTab(doc: MarkdownDocument): string {
  const sel = doc.blocks.find((b) => b.id === doc.selectedBlockIds[0]);

  const fxRows = doc.transforms
    .map(
      (tr) => `
      <div class="ms-row">
        <span class="ms-row-name">${escapeHtml(tr.name)}</span>
        <button type="button" class="ms-mini-btn${tr.enabled ? ' active' : ''}" data-md-tr-toggle="${escapeHtml(tr.id)}">${tr.enabled ? 'ON' : 'OFF'}</button>
      </div>
    `
    )
    .join('');

  let selHtml = '<div style="font-size:11px;color:var(--text-muted)">Click any Markdown block in the document or outline to edit its AST properties.</div>';
  if (sel) {
    let editorFields = '';
    if (sel.kind === 'heading') {
      editorFields = `
        <label class="ms-field">Heading Level (1–6)<input type="number" class="ms-input" id="msBlkLevelInput" value="${sel.level}" min="1" max="6" /></label>
        <label class="ms-field">Heading Text<input class="ms-input" id="msBlkTextInput" value="${escapeHtml(sel.text)}" /></label>
      `;
    } else if (sel.kind === 'paragraph' || sel.kind === 'blockquote' || sel.kind === 'footnote_def') {
      editorFields = `<label class="ms-field">Markdown Text<textarea class="ms-textarea" id="msBlkTextArea">${escapeHtml(sel.text)}</textarea></label>`;
    } else if (sel.kind === 'code_fence') {
      editorFields = `
        <label class="ms-field">Language Tag<input class="ms-input" id="msBlkLangInput" value="${escapeHtml(sel.language)}" /></label>
        <label class="ms-field">Source Code<textarea class="ms-textarea" id="msBlkCodeArea">${escapeHtml(sel.code)}</textarea></label>
      `;
    } else if (sel.kind === 'mermaid') {
      editorFields = `<label class="ms-field">Mermaid Source<textarea class="ms-textarea" id="msBlkCodeArea">${escapeHtml(sel.code)}</textarea></label>`;
    } else if (sel.kind === 'math_block') {
      editorFields = `<label class="ms-field">LaTeX Equation<textarea class="ms-textarea" id="msBlkLatexArea">${escapeHtml(sel.latex)}</textarea></label>`;
    } else if (sel.kind === 'image') {
      editorFields = `
        <label class="ms-field">Alt Text (A11y)<input class="ms-input" id="msBlkAltInput" value="${escapeHtml(sel.alt)}" /></label>
        <label class="ms-field">Image URL<input class="ms-input" id="msBlkUrlInput" value="${escapeHtml(sel.url)}" /></label>
      `;
    }

    selHtml = `
      <div class="ms-section">
        <div class="ms-section-hdr">
          <span>Selected · ${escapeHtml(sel.kind)}</span>
          <div style="display:flex;gap:3px">
            <button type="button" class="ms-mini-btn" id="msBlkUpBtn" title="Move Block Up">↑</button>
            <button type="button" class="ms-mini-btn" id="msBlkDownBtn" title="Move Block Down">↓</button>
            <button type="button" class="ms-mini-btn" id="msBlkDupBtn" title="Duplicate Block">⧉</button>
            <button type="button" class="ms-mini-btn" id="msBlkDelBtn" title="Delete Block">🗑</button>
          </div>
        </div>
        ${editorFields}
      </div>
    `;
  }

  return `
    ${selHtml}
    <div class="ms-section">
      <div class="ms-section-hdr"><span>Non-Destructive Publishing FX (${doc.transforms.length})</span></div>
      ${fxRows}
    </div>
  `;
}

function renderOntologyTab(doc: MarkdownDocument, state: StudioState): string {
  const ontoReport =
    runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyMarkdownDocument(doc).ontology;

  const classBars = ontoReport.classMetrics
    .slice(0, 8)
    .map(
      (cm) => `
      <div class="ms-row" style="cursor:default">
        <span class="ms-row-name">${escapeHtml(cm.iri)}</span>
        <span class="ms-chip">${cm.directCount} direct</span>
        <span class="ms-chip">${cm.inferredCount} total</span>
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
      <div class="ms-triple-row">
        <strong>${escapeHtml(t.subject)}</strong>
        <span style="color:var(--accent-focus,#25589c)">${escapeHtml(t.predicate)}</span>
        <span>${escapeHtml(t.object)}</span>
        ${t.inferred ? '<span class="ms-chip" style="margin-left:4px">inferred</span>' : ''}
      </div>
    `
    )
    .join('');

  return `
    <div class="ms-section">
      <div class="ms-section-hdr"><span>Reusable OWL 2 / SHACL Engine</span></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">
        <button type="button" class="ms-mini-btn${runtime.ontologyScope === 'markdown' ? ' active' : ''}" data-md-onto-scope="markdown">Markdown KG</button>
        <button type="button" class="ms-mini-btn${runtime.ontologyScope === 'core_graph' ? ' active' : ''}" data-md-onto-scope="core_graph">LeanUI Core Graph</button>
      </div>
      <div style="font-size:11px;font-weight:600;color:${ontoReport.consistencyOk ? '#059669' : '#dc2626'}">${escapeHtml(ontoReport.summary)}</div>
      <div style="display:flex;gap:4px">
        <button type="button" class="ms-mini-btn" id="msExportTtlBtn">⬇ .ttl (RDF)</button>
        <button type="button" class="ms-mini-btn" id="msExportJsonLdBtn">⬇ .jsonld</button>
      </div>
    </div>

    <div class="ms-section">
      <div class="ms-section-hdr"><span>Inferred OWL Class Hierarchy</span></div>
      ${classBars}
    </div>

    <div class="ms-section">
      <div class="ms-section-hdr"><span>SPARQL-Style Triple Query (${queried.length})</span></div>
      <input class="ms-input" id="msOntoPredFilter" placeholder="Filter predicate (e.g. md:inSection, md:linksToHeading)..." value="${escapeHtml(runtime.ontologyQueryPred)}" />
      <div style="display:flex;flex-direction:column;gap:4px">${tripleHtml}</div>
    </div>
  `;
}

function renderProofsTab(doc: MarkdownDocument): string {
  const report = verifyMarkdownDocument(doc);
  const cards = report.theorems
    .map(
      (t) => `
      <div class="ms-theorem-card">
        <div class="ms-theorem-top">
          <span class="ms-theorem-id">${escapeHtml(t.id)}</span>
          <span class="ms-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
        </div>
        <div style="font-family:var(--font-mono,monospace);font-size:9.5px;color:var(--text-muted)">${escapeHtml(t.formula)}</div>
        <div style="font-size:10px;color:var(--text-muted);line-height:1.35">${escapeHtml(t.detail)}</div>
      </div>
    `
    )
    .join('');

  return `
    <div class="ms-section">
      <div class="ms-section-hdr">
        <span>Lean 4 + OWL Proofs (${report.provedCount}/10)</span>
        <button type="button" class="ms-mini-btn" id="msAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      <div style="font-family:var(--font-mono,monospace);font-size:10px;color:var(--text-muted)">
        ${report.stats.wordCount} words · ${report.stats.headingCount} headings · ${report.stats.tableCount} tables · ${report.stats.taskCompleted}/${report.stats.taskTotal} tasks
      </div>
      ${cards}
    </div>
    <div class="ms-section">
      <div class="ms-section-hdr">
        <span>Generated Lean 4 Spec (0 sorry)</span>
        <button type="button" class="ms-mini-btn" id="msExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="ms-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

export function renderMarkdownStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): void {
  const host = document.getElementById('markdownStage');
  if (!host) return;

  const doc = runtime.doc;
  const report = verifyMarkdownDocument(doc);
  const proofClass = report.errorCount > 0 ? 'err' : 'ok';
  const rawMd = serializeMarkdownDocument(doc);
  const renderedHtml = renderMarkdownToHtml(doc, {
    interactiveDataAttrs: true,
    selectedIds: doc.selectedBlockIds
  });

  const showSource = doc.viewMode === 'source_split' || doc.viewMode === 'raw_source';
  const showPreview = doc.viewMode === 'wysiwyg' || doc.viewMode === 'source_split';

  host.innerHTML = `
    <div class="ms-topbar">
      <select class="ms-select" id="msTemplateSelect" title="Load Verified Markdown Template">
        <option value="architecture_rfc"${doc.id === 'md_architecture_rfc' ? ' selected' : ''}>📝 RFC-042 Spec</option>
        <option value="api_reference_doc"${doc.id === 'md_api_reference_doc' ? ' selected' : ''}>📚 SDK &amp; MCP API</option>
        <option value="release_changelog"${doc.id === 'md_release_changelog' ? ' selected' : ''}>🚀 Release Notes</option>
        <option value="blank_markdown"${doc.id === 'md_blank_markdown' ? ' selected' : ''}>□ Blank .md</option>
      </select>

      <button type="button" class="ms-btn${opts.isSplit ? ' active' : ''}" id="msToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph <-> Markdown Split">◫ Graph ⇄ MD</button>
      <button type="button" class="ms-btn" id="msSyncGraphBtn" title="Sync Markdown AST DAG into Studio Node Graph">↺ Sync</button>

      <span class="ms-sep"></span>

      <select class="ms-select" id="msViewModeSelect" title="Markdown Editing View Mode">
        <option value="wysiwyg"${doc.viewMode === 'wysiwyg' ? ' selected' : ''}>WYSIWYG</option>
        <option value="source_split"${doc.viewMode === 'source_split' ? ' selected' : ''}>Source | Preview</option>
        <option value="raw_source"${doc.viewMode === 'raw_source' ? ' selected' : ''}>Raw .md</option>
      </select>

      <button type="button" class="ms-btn" id="msUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button>
      <button type="button" class="ms-btn" id="msRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button>

      <div class="ms-spacer"></div>

      <button type="button" class="ms-proof-pill ${proofClass}" id="msProofPillBtn" title="${escapeHtml(report.summary)}">✓ ${report.provedCount}/10 QED</button>
      <button type="button" class="ms-btn" id="msExportMdBtn" title="Export CommonMark + GFM (.md)">⬇ .md</button>
      <button type="button" class="ms-btn" id="msExportHtmlBtn" title="Export Standalone XSS-Safe HTML5 (.html)">⬇ .html</button>
      <button type="button" class="ms-btn" id="msExportPdfBtn" title="Compile Markdown directly to Binary ISO 32000-1 PDF 1.7 (.pdf)">⬇ .pdf</button>
      <label class="ms-btn" style="margin:0" title="Import External Markdown (.md)">
        ⬆ Import
        <input type="file" id="msImportMdInput" accept=".md,.markdown,.txt" hidden />
      </label>
      <button type="button" class="ms-btn" id="msExportLeanBtn" title="Export Machine-Checked Lean 4 Markdown Spec">⬇ .lean</button>
    </div>

    <div class="ms-workspace">
      <aside class="ms-tool-rail" aria-label="Markdown GFM Block Authoring Tools">
        ${MD_TOOLS.map(
          (t) => `
          <button type="button" class="ms-tool-btn" data-md-insert="${t.id}" title="${escapeHtml(t.title)}">
            <span>${escapeHtml(t.icon)}</span>
            <span class="ms-tool-key">${escapeHtml(t.key)}</span>
          </button>
          ${t.dividerAfter ? '<div class="ms-tool-divider"></div>' : ''}
        `
        ).join('')}
      </aside>

      <section class="ms-center-col">
        <div class="ms-editor-body${showSource && showPreview ? ' is-source-split' : ''}">
          ${
            showSource
              ? `<div class="ms-source-pane"><textarea class="ms-source-textarea" id="msRawSourceInput" spellcheck="false">${escapeHtml(rawMd)}</textarea></div>`
              : ''
          }
          ${
            showPreview
              ? `<div class="ms-preview-scroll"><article class="ms-article" id="msArticlePreview">${renderedHtml}</article></div>`
              : ''
          }
        </div>

        <footer class="ms-statusbar">
          <span class="ms-mono">GFM · ${report.stats.wordCount} words · ${report.stats.readingTimeMin} min read · ${doc.blocks.length} blocks · ${report.stats.taskCompleted}/${report.stats.taskTotal} tasks</span>
          <span class="ms-mono">${escapeHtml(doc.frontmatter.title)}</span>
        </footer>
      </section>

      <aside class="ms-right-rail" aria-label="Markdown Outline, Properties, Publishing FX, OWL Ontology & Lean 4 Proofs">
        <div class="ms-right-tabs" role="tablist">
          <button type="button" class="ms-right-tab${runtime.rightTab === 'outline' ? ' active' : ''}" data-ms-tab="outline">☰ Outline</button>
          <button type="button" class="ms-right-tab${runtime.rightTab === 'props' ? ' active' : ''}" data-ms-tab="props">◈ Props</button>
          <button type="button" class="ms-right-tab${runtime.rightTab === 'ontology' ? ' active' : ''}" data-ms-tab="ontology">🕸 OWL</button>
          <button type="button" class="ms-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-ms-tab="proofs">λ ${report.provedCount}/10</button>
        </div>
        <div class="ms-right-body">
          ${
            runtime.rightTab === 'props'
              ? renderPropsAndFxTab(doc)
              : runtime.rightTab === 'ontology'
                ? renderOntologyTab(doc, state)
                : runtime.rightTab === 'proofs'
                  ? renderProofsTab(doc)
                  : renderOutlineTab(doc)
          }
        </div>
      </aside>
    </div>
  `;

  const rerender = () => renderMarkdownStudioStage(state, callbacks, opts);

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#msTemplateSelect')?.addEventListener('change', (e) => {
    runtime.doc = createMarkdownDocumentFromTemplate((e.currentTarget as HTMLSelectElement).value as MarkdownTemplateId);
    if (opts.isSplit) syncMarkdownToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector('#msToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncMarkdownToStudioGraph(state, callbacks);
    opts.onToggleSplitMode();
  });
  host.querySelector('#msSyncGraphBtn')?.addEventListener('click', () => syncMarkdownToStudioGraph(state, callbacks));
  host.querySelector<HTMLSelectElement>('#msViewModeSelect')?.addEventListener('change', (e) => {
    runtime.doc = { ...runtime.doc, viewMode: (e.currentTarget as HTMLSelectElement).value as MarkdownEditorViewMode };
    rerender();
  });
  host.querySelector('#msUndoBtn')?.addEventListener('click', () => { runtime.doc = undoMarkdownDoc(runtime.doc); rerender(); });
  host.querySelector('#msRedoBtn')?.addEventListener('click', () => { runtime.doc = redoMarkdownDoc(runtime.doc); rerender(); });
  host.querySelector('#msProofPillBtn')?.addEventListener('click', () => { runtime.rightTab = 'proofs'; rerender(); });

  host.querySelector('#msExportMdBtn')?.addEventListener('click', () => {
    downloadBlob(`${runtime.doc.id || 'document'}.md`, new Blob([serializeMarkdownDocument(runtime.doc)], { type: 'text/markdown;charset=utf-8' }));
  });
  host.querySelector('#msExportHtmlBtn')?.addEventListener('click', () => {
    downloadBlob(`${runtime.doc.id || 'document'}.html`, new Blob([renderMarkdownToHtml(runtime.doc, { standalone: true })], { type: 'text/html;charset=utf-8' }));
  });
  host.querySelector('#msExportPdfBtn')?.addEventListener('click', () => {
    const pdfDoc = markdownDocumentToPdfDocument(runtime.doc);
    const bytes = encodePdfDocumentToBytes(pdfDoc);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    downloadBlob(`${runtime.doc.id || 'document'}.pdf`, new Blob([copy.buffer], { type: 'application/pdf' }));
  });
  host.querySelector<HTMLInputElement>('#msImportMdInput')?.addEventListener('change', async (e) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const text = await file.text();
    runtime.doc = parseMarkdownToDocument(text, `md_${file.name.replace(/[^a-zA-Z0-9]/g, '_')}`);
    if (opts.isSplit) syncMarkdownToStudioGraph(state, callbacks);
    rerender();
  });
  const exportLean = () => {
    const r = verifyMarkdownDocument(runtime.doc);
    downloadBlob(`${runtime.doc.id || 'markdown'}.lean`, new Blob([r.lean4Spec], { type: 'text/plain;charset=utf-8' }));
  };
  host.querySelector('#msExportLeanBtn')?.addEventListener('click', exportLean);
  host.querySelector('#msExportLeanInlineBtn')?.addEventListener('click', exportLean);

  // Left Tool Rail: insert block
  host.querySelectorAll<HTMLButtonElement>('[data-md-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tool = btn.dataset.mdInsert as MarkdownToolId;
      if (tool === 'select') return;
      const blk = makeBlockForTool(tool, runtime.doc.blocks.length);
      if (blk) {
        runtime.doc = addMarkdownBlock(runtime.doc, blk, runtime.doc.selectedBlockIds[0]);
        if (opts.isSplit) syncMarkdownToStudioGraph(state, callbacks);
        rerender();
      }
    });
  });

  // Raw source editor live sync on change
  host.querySelector<HTMLTextAreaElement>('#msRawSourceInput')?.addEventListener('change', (e) => {
    runtime.doc = syncFromRawMarkdown(runtime.doc, (e.currentTarget as HTMLTextAreaElement).value);
    if (opts.isSplit) syncMarkdownToStudioGraph(state, callbacks);
    rerender();
  });

  // Preview interactive block click & task checkbox toggling
  host.querySelectorAll<HTMLElement>('[data-md-block]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('input[type="checkbox"], a')) return;
      runtime.doc = { ...runtime.doc, selectedBlockIds: [el.dataset.mdBlock!] };
      rerender();
    });
  });
  host.querySelectorAll<HTMLInputElement>('[data-md-task-block]').forEach((chk) => {
    chk.addEventListener('change', () => {
      runtime.doc = toggleTaskListItem(runtime.doc, chk.dataset.mdTaskBlock!, Number(chk.dataset.mdTaskIdx || 0));
      rerender();
    });
  });

  // Right Tabs
  host.querySelectorAll<HTMLButtonElement>('[data-ms-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { runtime.rightTab = btn.dataset.msTab as MarkdownRightTab; rerender(); });
  });

  // Outline tab
  host.querySelector<HTMLInputElement>('#msFmTitleInput')?.addEventListener('change', (e) => {
    runtime.doc = updateMarkdownFrontmatter(runtime.doc, { title: (e.currentTarget as HTMLInputElement).value });
    rerender();
  });
  host.querySelector<HTMLInputElement>('#msFmAuthorInput')?.addEventListener('change', (e) => {
    runtime.doc = updateMarkdownFrontmatter(runtime.doc, { author: (e.currentTarget as HTMLInputElement).value });
    rerender();
  });
  host.querySelectorAll<HTMLElement>('[data-md-sel-blk]').forEach((row) => {
    row.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, selectedBlockIds: [row.dataset.mdSelBlk!] };
      rerender();
    });
  });

  // Props & FX tab
  const selBlk = runtime.doc.blocks.find((b) => b.id === runtime.doc.selectedBlockIds[0]);
  if (selBlk) {
    host.querySelector('#msBlkUpBtn')?.addEventListener('click', () => { runtime.doc = moveMarkdownBlock(runtime.doc, selBlk.id, 'up'); rerender(); });
    host.querySelector('#msBlkDownBtn')?.addEventListener('click', () => { runtime.doc = moveMarkdownBlock(runtime.doc, selBlk.id, 'down'); rerender(); });
    host.querySelector('#msBlkDupBtn')?.addEventListener('click', () => { runtime.doc = duplicateMarkdownBlock(runtime.doc, selBlk.id); rerender(); });
    host.querySelector('#msBlkDelBtn')?.addEventListener('click', () => { runtime.doc = deleteMarkdownBlocks(runtime.doc, [selBlk.id]); rerender(); });

    host.querySelector<HTMLInputElement>('#msBlkLevelInput')?.addEventListener('change', (e) => {
      const lv = Math.max(1, Math.min(6, Number((e.currentTarget as HTMLInputElement).value) || 2)) as 1 | 2 | 3 | 4 | 5 | 6;
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { level: lv } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#msBlkTextInput')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { text: (e.currentTarget as HTMLInputElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLTextAreaElement>('#msBlkTextArea')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { text: (e.currentTarget as HTMLTextAreaElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#msBlkLangInput')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { language: (e.currentTarget as HTMLInputElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLTextAreaElement>('#msBlkCodeArea')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { code: (e.currentTarget as HTMLTextAreaElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLTextAreaElement>('#msBlkLatexArea')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { latex: (e.currentTarget as HTMLTextAreaElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#msBlkAltInput')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { alt: (e.currentTarget as HTMLInputElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
    host.querySelector<HTMLInputElement>('#msBlkUrlInput')?.addEventListener('change', (e) => {
      runtime.doc = updateMarkdownBlock(runtime.doc, selBlk.id, { url: (e.currentTarget as HTMLInputElement).value } as Partial<MarkdownBlock>);
      rerender();
    });
  }
  host.querySelectorAll<HTMLButtonElement>('[data-md-tr-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.doc = toggleMarkdownTransform(runtime.doc, btn.dataset.mdTrToggle!);
      rerender();
    });
  });

  // Ontology tab
  host.querySelectorAll<HTMLButtonElement>('[data-md-onto-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.ontologyScope = btn.dataset.mdOntoScope as 'markdown' | 'core_graph';
      rerender();
    });
  });
  host.querySelector<HTMLInputElement>('#msOntoPredFilter')?.addEventListener('change', (e) => {
    runtime.ontologyQueryPred = (e.currentTarget as HTMLInputElement).value;
    rerender();
  });
  host.querySelector('#msExportTtlBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyMarkdownDocument(runtime.doc).ontology;
    downloadBlob(`${runtime.doc.id || 'markdown_ontology'}.ttl`, new Blob([r.rdfTurtle], { type: 'text/turtle;charset=utf-8' }));
  });
  host.querySelector('#msExportJsonLdBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyMarkdownDocument(runtime.doc).ontology;
    downloadBlob(`${runtime.doc.id || 'markdown_ontology'}.jsonld`, new Blob([r.jsonLd], { type: 'application/ld+json;charset=utf-8' }));
  });

  // Auto-Repair
  host.querySelector('#msAutoRepairBtn')?.addEventListener('click', () => {
    runtime.doc = autoRepairMarkdownDocument(runtime.doc).doc;
    rerender();
  });
}

export function handleMarkdownStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoMarkdownDoc(runtime.doc);
    renderMarkdownStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    runtime.doc = redoMarkdownDoc(runtime.doc);
    renderMarkdownStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && runtime.doc.selectedBlockIds.length > 0) {
    e.preventDefault();
    runtime.doc = deleteMarkdownBlocks(runtime.doc, runtime.doc.selectedBlockIds);
    renderMarkdownStudioStage(state, callbacks, opts);
    return true;
  }
  return false;
}
