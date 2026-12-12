/**
 * LeanUI 2D & 3D AutoCAD-Class CAD + Semantic Ontology Studio Stage
 * Dual-Mode (Procedural Graph ⇄ WYSIWYG 2D/3D) · DXF (R12–R2018) & Binary DWG (AC1032) ·
 * Reusable OWL 2 RL / SHACL Ontology Analysis (CAD + Core SpecGraph) · Lean 4 Verified!
 */
import {
  addCadEntity,
  addCadLayer,
  analyzeSpecGraphOntology,
  autoRepairCadDocument,
  cadDocumentToSpecGraph,
  createCadDocumentFromTemplate,
  eraseCadEntities,
  escapeHtml,
  executeCadCommand,
  explodeCadEntity,
  exportCadToDwg,
  exportCadToDxf,
  extrudeCadEntityTo3D,
  filletCadEntity,
  importDwgToCad,
  importDxfToCad,
  offsetCadEntity,
  queryKnowledgeGraph,
  redoCadDoc,
  renderCadDocumentToSvg,
  screenToWorldTop2D,
  snapWorldPoint,
  specGraphToCadDocument,
  trimCadLine,
  uid,
  undoCadDoc,
  updateCadLayer,
  verifyCadDocument,
  type CadDocument,
  type CadEntity,
  type CadProjectionMode,
  type CadRenderStyle,
  type CadSemanticClass,
  type CadTemplateId,
  type CadToolId,
  type SpecGraph
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';

export type CadRightTab = 'layers' | 'props' | 'ontology' | 'proofs';

interface CadStageRuntime {
  doc: CadDocument;
  rightTab: CadRightTab;
  ontologyScope: 'cad' | 'core_graph';
  ontologyQueryPred: string;
  cursorWorld: { x: number; y: number; z: number };
  drag:
    | null
    | { mode: 'orbit'; startX: number; startY: number; origYaw: number; origPitch: number }
    | { mode: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | { mode: 'draw'; tool: CadToolId; startW: { x: number; y: number; z: number } };
}

const runtime: CadStageRuntime = {
  doc: createCadDocumentFromTemplate('mechanical_bracket_3d'),
  rightTab: 'layers',
  ontologyScope: 'cad',
  ontologyQueryPred: '',
  cursorWorld: { x: 0, y: 0, z: 0 },
  drag: null
};

const CAD_TOOLS: Array<{ id: CadToolId; icon: string; key: string; title: string; dividerAfter?: boolean }> = [
  { id: 'select', icon: '↖', key: 'V', title: 'Select CAD Entity (V)' },
  { id: 'orbit', icon: '⟳', key: '3D', title: '3D Orbit Camera (Drag to rotate 3D view)', dividerAfter: true },
  { id: 'line', icon: '╱', key: 'L', title: 'AutoCAD LINE (L)' },
  { id: 'polyline', icon: '⟋', key: 'PL', title: 'AutoCAD POLYLINE (PL)' },
  { id: 'circle', icon: '◯', key: 'C', title: 'AutoCAD CIRCLE (C)' },
  { id: 'arc', icon: '⌒', key: 'A', title: 'AutoCAD ARC (A)' },
  { id: 'rect', icon: '▭', key: 'R', title: 'AutoCAD RECTANGLE (REC)' },
  { id: 'dim_linear', icon: '↔', key: 'D', title: 'Linear Engineering Dimension (DIM)', dividerAfter: true },
  { id: 'box_3d', icon: '🧊', key: 'BX', title: '3D Solid BOX' },
  { id: 'cylinder_3d', icon: '⌭', key: 'CY', title: '3D Solid CYLINDER' },
  { id: 'extrude', icon: '⬆', key: 'EX', title: 'Destructive EXTRUDE 2D -> 3D Solid', dividerAfter: true },
  { id: 'trim', icon: '✂', key: 'TR', title: 'Destructive TRIM Line at Intersection' },
  { id: 'fillet', icon: '╭', key: 'F', title: 'Destructive FILLET Corners' },
  { id: 'offset', icon: '⧉', key: 'O', title: 'Destructive OFFSET Entity' },
  { id: 'explode', icon: '💥', key: 'X', title: 'Destructive EXPLODE to Atomic Lines' },
  { id: 'erase', icon: '🗑', key: 'E', title: 'Destructive ERASE Entity' }
];

const SEMANTIC_CLASSES: CadSemanticClass[] = [
  'cad:StructuralMember',
  'cad:Solid3D',
  'cad:Fastener',
  'cad:VoidCutout',
  'cad:Enclosure',
  'cad:Sketch2D',
  'cad:Dimension',
  'cad:Annotation',
  'cad:BlockReference'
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

function syncCadToStudioGraph(state: StudioState, callbacks: StudioCallbacks): void {
  const graph: SpecGraph = cadDocumentToSpecGraph(runtime.doc);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  callbacks.refreshAll({ rebuildPreview: false });
}

function renderLayersTab(doc: CadDocument): string {
  const layerRows = doc.layers
    .map(
      (l) => `
      <div class="cs-row-card${doc.activeLayerId === l.id ? ' active' : ''}" data-cad-layer="${escapeHtml(l.id)}">
        <span class="cs-dot" style="background:${escapeHtml(l.hexColor)}"></span>
        <span class="cs-row-name">${escapeHtml(l.name)}</span>
        <span class="cs-tag">ACI ${l.aciColor}</span>
        <button type="button" class="cs-icon-btn" data-lyr-on="${escapeHtml(l.id)}" title="Layer On/Off">${l.on ? '💡' : '◌'}</button>
        <button type="button" class="cs-icon-btn" data-lyr-freeze="${escapeHtml(l.id)}" title="Freeze/Thaw">${l.frozen ? '❄' : '☀'}</button>
        <button type="button" class="cs-icon-btn" data-lyr-lock="${escapeHtml(l.id)}" title="Lock">${l.locked ? '🔒' : '🔓'}</button>
      </div>
    `
    )
    .join('');

  const entityRows = doc.entities
    .map(
      (e) => `
      <div class="cs-row-card${doc.selectedIds.includes(e.id) ? ' active' : ''}" data-cad-ent-sel="${escapeHtml(e.id)}">
        <span class="cs-tag">${escapeHtml(e.kind)}</span>
        <span class="cs-row-name" title="${escapeHtml(e.name)}">${escapeHtml(e.name)}</span>
        <span class="cs-tag">${escapeHtml(e.semanticClass.replace('cad:', ''))}</span>
      </div>
    `
    )
    .join('');

  return `
    <div class="cs-section">
      <div class="cs-section-hdr">
        <span>AutoCAD Layers (${doc.layers.length})</span>
        <button type="button" class="cs-mini-btn" id="csAddLayerBtn">+ Layer</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px">${layerRows}</div>
    </div>
    <div class="cs-section">
      <div class="cs-section-hdr">
        <span>Model Entities (${doc.entities.length})</span>
        <span class="cs-tag">${doc.blocks.length} Blks</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px">${entityRows || '<div style="font-size:10.5px;color:var(--text-muted)">Empty drawing — draw or type BOX / LINE in Command Line.</div>'}</div>
    </div>
  `;
}

function renderPropsTab(doc: CadDocument): string {
  const ent = doc.entities.find((e) => e.id === doc.selectedIds[0]);
  if (!ent) {
    return `
      <div class="cs-section">
        <div class="cs-section-hdr"><span>Drawing Settings (${doc.dxfVersion})</span></div>
        <div class="cs-field-row"><span>Units</span><span class="cs-status-mono">${doc.units}</span></div>
        <div class="cs-field-row"><span>Entities</span><span class="cs-status-mono">${doc.entities.length}</span></div>
        <div style="font-size:11px;color:var(--text-muted);line-height:1.4">
          Click any 2D/3D entity in the viewport or Layers list to edit its geometry, semantic OWL class, or run destructive AutoCAD commands (EXTRUDE, FILLET, OFFSET, TRIM, EXPLODE).
        </div>
      </div>
    `;
  }

  return `
    <div class="cs-section">
      <div class="cs-section-hdr">
        <span>${escapeHtml(ent.kind.toUpperCase())}</span>
        <button type="button" class="cs-mini-btn" id="csEraseEntBtn">🗑 Erase</button>
      </div>
      <div class="cs-field-row">
        <span>Name</span>
        <input class="cs-input" id="csEntNameInput" value="${escapeHtml(ent.name)}" />
      </div>
      <div class="cs-field-row">
        <span>Layer</span>
        <select class="cs-select" id="csEntLayerSelect">
          ${doc.layers.map((l) => `<option value="${escapeHtml(l.id)}"${ent.layerId === l.id ? ' selected' : ''}>${escapeHtml(l.name)}</option>`).join('')}
        </select>
      </div>
      <div class="cs-field-row">
        <span>OWL Class</span>
        <select class="cs-select" id="csEntSemClassSelect">
          ${SEMANTIC_CLASSES.map((c) => `<option value="${c}"${ent.semanticClass === c ? ' selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="cs-section">
      <div class="cs-section-hdr"><span>Destructive AutoCAD Modify</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px">
        <button type="button" class="cs-btn" id="csActExtrudeBtn">⬆ Extrude 3D</button>
        <button type="button" class="cs-btn" id="csActOffsetBtn">⧉ Offset +10</button>
        <button type="button" class="cs-btn" id="csActFilletBtn">╭ Fillet R8</button>
        <button type="button" class="cs-btn" id="csActExplodeBtn">💥 Explode</button>
        <button type="button" class="cs-btn" id="csActTrimBtn">✂ Trim Line</button>
      </div>
    </div>
  `;
}

function renderOntologyTab(doc: CadDocument, state: StudioState): string {
  const ontoReport =
    runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyCadDocument(doc).ontology;

  const queried = queryKnowledgeGraph(ontoReport.graph, {
    predicate: runtime.ontologyQueryPred || undefined,
    includeInferred: true
  }).slice(0, 18);

  const classBars = ontoReport.classMetrics
    .slice(0, 8)
    .map(
      (c) => `
      <div class="cs-row-card" style="cursor:default">
        <span class="cs-row-name">${escapeHtml(c.iri)}</span>
        <span class="cs-tag">${c.directCount} direct</span>
        <span class="cs-tag">${c.inferredCount} total</span>
      </div>
    `
    )
    .join('');

  const tripleHtml = queried
    .map(
      (t) => `
      <div class="cs-triple-row">
        <strong>${escapeHtml(t.subject)}</strong> <span style="color:var(--accent-focus, #38bdf8)">${escapeHtml(t.predicate)}</span> ${escapeHtml(t.object)}
        ${t.inferred ? `<span class="cs-tag">inferred:${escapeHtml(t.rule || 'owl')}</span>` : ''}
      </div>
    `
    )
    .join('');

  return `
    <div class="cs-section">
      <div class="cs-section-hdr">
        <span>Reusable OWL 2 / SHACL Engine</span>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">
        <button type="button" class="cs-mini-btn${runtime.ontologyScope === 'cad' ? ' active' : ''}" data-onto-scope="cad">CAD Knowledge Graph</button>
        <button type="button" class="cs-mini-btn${runtime.ontologyScope === 'core_graph' ? ' active' : ''}" data-onto-scope="core_graph">LeanUI Core Graph</button>
      </div>
      <div style="font-size:11px;font-weight:600;color:${ontoReport.consistencyOk ? '#059669' : '#dc2626'}">${escapeHtml(ontoReport.summary)}</div>
      <div style="display:flex;gap:4px">
        <button type="button" class="cs-mini-btn" id="csExportTtlBtn">⬇ .ttl (RDF)</button>
        <button type="button" class="cs-mini-btn" id="csExportJsonLdBtn">⬇ .jsonld</button>
      </div>
    </div>

    <div class="cs-section">
      <div class="cs-section-hdr"><span>Inferred OWL Class Hierarchy</span></div>
      <div style="display:flex;flex-direction:column;gap:4px">${classBars}</div>
    </div>

    <div class="cs-section">
      <div class="cs-section-hdr"><span>SPARQL-Style Triple Query (${queried.length})</span></div>
      <input class="cs-input" id="csOntoPredFilter" placeholder="Filter predicate (e.g. matesWith, partOf, dependsOn)..." value="${escapeHtml(runtime.ontologyQueryPred)}" />
      <div style="display:flex;flex-direction:column;gap:4px">${tripleHtml}</div>
    </div>
  `;
}

function renderProofsTab(doc: CadDocument): string {
  const report = verifyCadDocument(doc);
  const cards = report.theorems
    .map(
      (t) => `
      <div class="cs-theorem-card">
        <div class="cs-theorem-top">
          <span class="cs-theorem-id">${escapeHtml(t.id)}</span>
          <span class="cs-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
        </div>
        <div style="font-family:var(--font-mono,monospace);font-size:9.5px;color:var(--text-muted)">${escapeHtml(t.formula)}</div>
        <div style="font-size:10px;color:var(--text-muted);line-height:1.35">${escapeHtml(t.detail)}</div>
      </div>
    `
    )
    .join('');

  return `
    <div class="cs-section">
      <div class="cs-section-hdr">
        <span>Lean 4 + OWL Proofs (${report.provedCount}/10)</span>
        <button type="button" class="cs-mini-btn" id="csAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      <div style="font-family:var(--font-mono,monospace);font-size:10.5px;color:var(--text-muted)">
        3D Vol: <strong>${report.totalVolumeMm3.toLocaleString()} ${doc.units}³</strong> · Area: <strong>${report.totalSurfaceAreaMm2.toLocaleString()} ${doc.units}²</strong>
      </div>
      ${cards}
    </div>
    <div class="cs-section">
      <div class="cs-section-hdr">
        <span>Generated Lean 4 Spec (0 sorry)</span>
        <button type="button" class="cs-mini-btn" id="csExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="cs-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

export function renderCadStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): void {
  const host = document.getElementById('cadStage');
  if (!host) return;

  const doc = runtime.doc;
  const report = verifyCadDocument(doc);
  const proofClass = report.errorCount > 0 ? 'err' : report.warningCount > 0 ? 'warn' : 'ok';
  const viewW = opts.isSplit ? 540 : 820;
  const viewH = 520;
  const svgMarkup = renderCadDocumentToSvg(doc, viewW, viewH, { darkViewport: true, interactiveDataAttrs: true });

  host.innerHTML = `
    <div class="cs-topbar">
      <select class="cs-select" id="csTemplateSelect" title="Load 2D/3D CAD Template">
        <option value="mechanical_bracket_3d"${doc.id === 'cad_bracket_3d' ? ' selected' : ''}>⚙ CNC Bracket 3D.dwg</option>
        <option value="architectural_floorplan_2d"${doc.id === 'cad_floorplan_2d' ? ' selected' : ''}>🏛 Floorplan 2D.dwg</option>
        <option value="gear_assembly_3d"${doc.id === 'cad_gear_3d' ? ' selected' : ''}>◎ Drive Hub 3D.dwg</option>
        <option value="blank_drawing"${doc.id === 'cad_blank' ? ' selected' : ''}>□ Blank Drawing.dwg</option>
      </select>

      <button type="button" class="cs-btn${opts.isSplit ? ' active' : ''}" id="csToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph ⇄ 2D/3D CAD Split">◫ Graph ⇄ CAD</button>
      <button type="button" class="cs-btn" id="csSyncToGraphBtn" title="Sync CAD Model & Ontology DAG into Studio Node Graph">↺ Sync Graph</button>

      <span class="cs-topbar-sep"></span>

      <select class="cs-select" id="csProjSelect" title="2D/3D Camera Projection">
        <option value="iso_3d"${doc.camera.projection === 'iso_3d' ? ' selected' : ''}>3D Iso</option>
        <option value="perspective_3d"${doc.camera.projection === 'perspective_3d' ? ' selected' : ''}>3D Persp</option>
        <option value="top_2d"${doc.camera.projection === 'top_2d' ? ' selected' : ''}>Top 2D</option>
        <option value="front_2d"${doc.camera.projection === 'front_2d' ? ' selected' : ''}>Front</option>
        <option value="right_2d"${doc.camera.projection === 'right_2d' ? ' selected' : ''}>Right</option>
      </select>

      <select class="cs-select" id="csStyleSelect" title="3D Render Style">
        <option value="shaded_edges"${doc.camera.renderStyle === 'shaded_edges' ? ' selected' : ''}>Shaded+Edges</option>
        <option value="shaded"${doc.camera.renderStyle === 'shaded' ? ' selected' : ''}>Shaded</option>
        <option value="wireframe"${doc.camera.renderStyle === 'wireframe' ? ' selected' : ''}>Wireframe</option>
        <option value="hidden_line"${doc.camera.renderStyle === 'hidden_line' ? ' selected' : ''}>Hidden Line</option>
        <option value="xray"${doc.camera.renderStyle === 'xray' ? ' selected' : ''}>X-Ray</option>
      </select>

      <button type="button" class="cs-btn" id="csUndoBtn" ${doc.historyPast.length > 0 ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button>
      <button type="button" class="cs-btn" id="csRedoBtn" ${doc.historyFuture.length > 0 ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button>

      <div class="cs-topbar-spacer"></div>

      <button type="button" class="cs-proof-pill ${proofClass}" id="csProofPillBtn" title="${escapeHtml(report.summary)}">✓ ${report.provedCount}/10 QED</button>
      <button type="button" class="cs-btn" id="csExportDxfBtn" title="Export AutoCAD ASCII DXF (AC1032)">⬇ .dxf</button>
      <button type="button" class="cs-btn" id="csExportDwgBtn" title="Export Binary AutoCAD DWG (AC1032)">⬇ .dwg</button>
      <label class="cs-btn" style="margin:0" title="Import DXF or Binary DWG File">
        ⬆ Import
        <input type="file" id="csImportFileInput" accept=".dxf,.dwg" hidden />
      </label>
      <button type="button" class="cs-btn" id="csExportLeanBtn" title="Export Sorry-Free Lean 4 CAD + OWL Spec">⬇ .lean</button>
    </div>

    <div class="cs-workspace">
      <aside class="cs-tool-rail" aria-label="AutoCAD 2D and 3D Drafting Tools">
        ${CAD_TOOLS.map(
          (t) => `
          <button type="button" class="cs-tool-btn${doc.activeTool === t.id ? ' active' : ''}" data-cad-tool="${t.id}" title="${escapeHtml(t.title)}">
            <span>${t.icon}</span>
            <span class="cs-tool-key">${escapeHtml(t.key)}</span>
          </button>
          ${t.dividerAfter ? '<div class="cs-tool-divider"></div>' : ''}
        `
        ).join('')}
      </aside>

      <section class="cs-viewport-col">
        <div class="cs-viewport-host" id="csViewportHost" data-tool="${escapeHtml(doc.activeTool)}">
          ${svgMarkup}
          <div class="cs-viewport-hud">
            <span>[${escapeHtml(doc.camera.projection.toUpperCase())}]</span>
            <span>[${escapeHtml(doc.camera.renderStyle.toUpperCase())}]</span>
            <span>${escapeHtml(doc.dxfVersion)} · ${doc.entities.length} ents · ${report.ontology.totalTripleCount} OWL triples</span>
          </div>
        </div>

        <div class="cs-cmdline-bar">
          <span class="cs-cmdline-prompt">Command:</span>
          <input class="cs-cmdline-input" id="csCmdInput" placeholder="LINE 0,0 100,0 | CIRCLE 40,20 18 | BOX 0,0,0 50 40 25 | EXTRUDE 24 | FILLET 8 | OFFSET 10 | EXPLODE" />
          <span style="color:#94a3b8;font-size:10px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(doc.commandLog[doc.commandLog.length - 1] || '')}</span>
        </div>

        <footer class="cs-statusbar">
          <div class="cs-status-left">
            <span class="cs-status-mono" id="csCoordReadout">X:${runtime.cursorWorld.x.toFixed(1)} Y:${runtime.cursorWorld.y.toFixed(1)} Z:${runtime.cursorWorld.z.toFixed(1)} (${doc.units})</span>
            <button type="button" class="cs-mini-btn${doc.osnap.endpoint ? ' active' : ''}" data-osnap="endpoint">END</button>
            <button type="button" class="cs-mini-btn${doc.osnap.midpoint ? ' active' : ''}" data-osnap="midpoint">MID</button>
            <button type="button" class="cs-mini-btn${doc.osnap.center ? ' active' : ''}" data-osnap="center">CEN</button>
            <button type="button" class="cs-mini-btn${doc.osnap.grid ? ' active' : ''}" data-osnap="grid">GRID</button>
            <button type="button" class="cs-mini-btn${doc.osnap.ortho ? ' active' : ''}" data-osnap="ortho">ORTHO</button>
          </div>
          <div class="cs-status-right">
            <button type="button" class="cs-mini-btn" id="csZoomOutBtn">−</button>
            <span class="cs-status-mono">${Math.round(doc.camera.zoom * 100)}%</span>
            <button type="button" class="cs-mini-btn" id="csZoomInBtn">+</button>
            <button type="button" class="cs-mini-btn" id="csZoomFitBtn">Extents</button>
          </div>
        </footer>
      </section>

      <aside class="cs-right-rail" aria-label="CAD Layers, Properties, Semantic Ontology & Lean 4 Proofs">
        <div class="cs-right-tabs" role="tablist">
          <button type="button" class="cs-right-tab${runtime.rightTab === 'layers' ? ' active' : ''}" data-cs-tab="layers">☰ Layers</button>
          <button type="button" class="cs-right-tab${runtime.rightTab === 'props' ? ' active' : ''}" data-cs-tab="props">◈ Props</button>
          <button type="button" class="cs-right-tab${runtime.rightTab === 'ontology' ? ' active' : ''}" data-cs-tab="ontology">🕸 OWL</button>
          <button type="button" class="cs-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-cs-tab="proofs">λ ${report.provedCount}/10</button>
        </div>
        <div class="cs-right-body">
          ${
            runtime.rightTab === 'props'
              ? renderPropsTab(doc)
              : runtime.rightTab === 'ontology'
                ? renderOntologyTab(doc, state)
                : runtime.rightTab === 'proofs'
                  ? renderProofsTab(doc)
                  : renderLayersTab(doc)
          }
        </div>
      </aside>
    </div>
  `;

  const rerender = () => renderCadStudioStage(state, callbacks, opts);

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#csTemplateSelect')?.addEventListener('change', (e) => {
    runtime.doc = createCadDocumentFromTemplate((e.currentTarget as HTMLSelectElement).value as CadTemplateId);
    if (opts.isSplit) syncCadToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector('#csToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncCadToStudioGraph(state, callbacks);
    opts.onToggleSplitMode();
  });
  host.querySelector('#csSyncToGraphBtn')?.addEventListener('click', () => {
    syncCadToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector<HTMLSelectElement>('#csProjSelect')?.addEventListener('change', (e) => {
    const p = (e.currentTarget as HTMLSelectElement).value as CadProjectionMode;
    runtime.doc = {
      ...runtime.doc,
      camera: {
        ...runtime.doc.camera,
        projection: p,
        yawDeg: p === 'iso_3d' || p === 'perspective_3d' ? -38 : 0,
        pitchDeg: p === 'iso_3d' || p === 'perspective_3d' ? 30 : 0
      }
    };
    rerender();
  });
  host.querySelector<HTMLSelectElement>('#csStyleSelect')?.addEventListener('change', (e) => {
    runtime.doc = {
      ...runtime.doc,
      camera: { ...runtime.doc.camera, renderStyle: (e.currentTarget as HTMLSelectElement).value as CadRenderStyle }
    };
    rerender();
  });
  host.querySelector('#csUndoBtn')?.addEventListener('click', () => { runtime.doc = undoCadDoc(runtime.doc); rerender(); });
  host.querySelector('#csRedoBtn')?.addEventListener('click', () => { runtime.doc = redoCadDoc(runtime.doc); rerender(); });
  host.querySelector('#csProofPillBtn')?.addEventListener('click', () => { runtime.rightTab = 'proofs'; rerender(); });
  host.querySelector('#csExportDxfBtn')?.addEventListener('click', () => {
    downloadBlob(`${runtime.doc.id || 'drawing'}.dxf`, new Blob([exportCadToDxf(runtime.doc)], { type: 'application/dxf' }));
  });
  host.querySelector('#csExportDwgBtn')?.addEventListener('click', () => {
    const bytes = exportCadToDwg(runtime.doc);
    downloadBlob(`${runtime.doc.id || 'drawing'}.dwg`, new Blob([new Uint8Array(bytes)], { type: 'application/acad' }));
  });
  host.querySelector<HTMLInputElement>('#csImportFileInput')?.addEventListener('change', async (e) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.dxf')) {
      runtime.doc = importDxfToCad(await file.text(), file.name);
    } else {
      runtime.doc = importDwgToCad(new Uint8Array(await file.arrayBuffer()), file.name);
    }
    rerender();
  });
  const doExportLean = () => {
    const rep = verifyCadDocument(runtime.doc);
    downloadBlob(`${runtime.doc.id || 'drawing'}.lean`, new Blob([rep.lean4Spec], { type: 'text/plain;charset=utf-8' }));
  };
  host.querySelector('#csExportLeanBtn')?.addEventListener('click', doExportLean);
  host.querySelector('#csExportLeanInlineBtn')?.addEventListener('click', doExportLean);

  // Command Line execution
  host.querySelector<HTMLInputElement>('#csCmdInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const inp = e.currentTarget as HTMLInputElement;
      const val = inp.value.trim();
      if (!val) return;
      runtime.doc = executeCadCommand(runtime.doc, val).doc;
      if (opts.isSplit) syncCadToStudioGraph(state, callbacks);
      rerender();
    }
  });

  // Left Tool Rail
  host.querySelectorAll<HTMLButtonElement>('[data-cad-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tool = btn.dataset.cadTool as CadToolId;
      // Instant destructive action if an entity is already selected!
      const selId = runtime.doc.selectedIds[0];
      if (selId && tool === 'extrude') { runtime.doc = extrudeCadEntityTo3D(runtime.doc, selId, 24); rerender(); return; }
      if (selId && tool === 'fillet') { runtime.doc = filletCadEntity(runtime.doc, selId, 8); rerender(); return; }
      if (selId && tool === 'offset') { runtime.doc = offsetCadEntity(runtime.doc, selId, 10); rerender(); return; }
      if (selId && tool === 'explode') { runtime.doc = explodeCadEntity(runtime.doc, selId); rerender(); return; }
      if (selId && tool === 'trim') { runtime.doc = trimCadLine(runtime.doc, selId); rerender(); return; }
      if (selId && tool === 'erase') { runtime.doc = eraseCadEntities(runtime.doc, runtime.doc.selectedIds); rerender(); return; }
      runtime.doc = { ...runtime.doc, activeTool: tool };
      rerender();
    });
  });

  // OSNAP & Zoom HUD
  host.querySelectorAll<HTMLButtonElement>('[data-osnap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.osnap as 'endpoint' | 'midpoint' | 'center' | 'grid' | 'ortho';
      runtime.doc = { ...runtime.doc, osnap: { ...runtime.doc.osnap, [k]: !runtime.doc.osnap[k] } };
      rerender();
    });
  });
  host.querySelector('#csZoomOutBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, camera: { ...runtime.doc.camera, zoom: Math.max(0.4, Number((runtime.doc.camera.zoom - 0.2).toFixed(2))) } };
    rerender();
  });
  host.querySelector('#csZoomInBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, camera: { ...runtime.doc.camera, zoom: Math.min(5.0, Number((runtime.doc.camera.zoom + 0.2).toFixed(2))) } };
    rerender();
  });
  host.querySelector('#csZoomFitBtn')?.addEventListener('click', () => {
    runtime.doc = { ...runtime.doc, camera: { ...runtime.doc.camera, zoom: opts.isSplit ? 1.45 : 2.0, panX: 0, panY: 58 } };
    rerender();
  });

  // Right Tabs
  host.querySelectorAll<HTMLButtonElement>('[data-cs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { runtime.rightTab = btn.dataset.csTab as CadRightTab; rerender(); });
  });

  // Layers Tab bindings
  host.querySelector('#csAddLayerBtn')?.addEventListener('click', () => { runtime.doc = addCadLayer(runtime.doc); rerender(); });
  host.querySelectorAll<HTMLElement>('[data-cad-layer]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      runtime.doc = { ...runtime.doc, activeLayerId: row.dataset.cadLayer! };
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lyr-on]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.lyrOn!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) { runtime.doc = updateCadLayer(runtime.doc, id, { on: !l.on }); rerender(); }
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lyr-freeze]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.lyrFreeze!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) { runtime.doc = updateCadLayer(runtime.doc, id, { frozen: !l.frozen }); rerender(); }
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lyr-lock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.lyrLock!;
      const l = runtime.doc.layers.find((x) => x.id === id);
      if (l) { runtime.doc = updateCadLayer(runtime.doc, id, { locked: !l.locked }); rerender(); }
    });
  });
  host.querySelectorAll<HTMLElement>('[data-cad-ent-sel]').forEach((row) => {
    row.addEventListener('click', () => {
      runtime.doc = { ...runtime.doc, selectedIds: [row.dataset.cadEntSel!] };
      rerender();
    });
  });

  // Props Tab bindings
  const selEnt = runtime.doc.entities.find((e) => e.id === runtime.doc.selectedIds[0]);
  if (selEnt) {
    host.querySelector<HTMLInputElement>('#csEntNameInput')?.addEventListener('change', (e) => {
      const name = (e.currentTarget as HTMLInputElement).value;
      runtime.doc = { ...runtime.doc, entities: runtime.doc.entities.map((x) => (x.id === selEnt.id ? { ...x, name } : x)) };
      rerender();
    });
    host.querySelector<HTMLSelectElement>('#csEntLayerSelect')?.addEventListener('change', (e) => {
      const layerId = (e.currentTarget as HTMLSelectElement).value;
      runtime.doc = { ...runtime.doc, entities: runtime.doc.entities.map((x) => (x.id === selEnt.id ? { ...x, layerId } : x)) };
      rerender();
    });
    host.querySelector<HTMLSelectElement>('#csEntSemClassSelect')?.addEventListener('change', (e) => {
      const semanticClass = (e.currentTarget as HTMLSelectElement).value as CadSemanticClass;
      runtime.doc = { ...runtime.doc, entities: runtime.doc.entities.map((x) => (x.id === selEnt.id ? { ...x, semanticClass } : x)) };
      rerender();
    });
    host.querySelector('#csEraseEntBtn')?.addEventListener('click', () => { runtime.doc = eraseCadEntities(runtime.doc, [selEnt.id]); rerender(); });
    host.querySelector('#csActExtrudeBtn')?.addEventListener('click', () => { runtime.doc = extrudeCadEntityTo3D(runtime.doc, selEnt.id, 24); rerender(); });
    host.querySelector('#csActOffsetBtn')?.addEventListener('click', () => { runtime.doc = offsetCadEntity(runtime.doc, selEnt.id, 10); rerender(); });
    host.querySelector('#csActFilletBtn')?.addEventListener('click', () => { runtime.doc = filletCadEntity(runtime.doc, selEnt.id, 8); rerender(); });
    host.querySelector('#csActExplodeBtn')?.addEventListener('click', () => { runtime.doc = explodeCadEntity(runtime.doc, selEnt.id); rerender(); });
    host.querySelector('#csActTrimBtn')?.addEventListener('click', () => { runtime.doc = trimCadLine(runtime.doc, selEnt.id); rerender(); });
  }

  // Ontology Tab bindings
  host.querySelectorAll<HTMLButtonElement>('[data-onto-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.ontologyScope = btn.dataset.ontoScope as 'cad' | 'core_graph';
      rerender();
    });
  });
  host.querySelector<HTMLInputElement>('#csOntoPredFilter')?.addEventListener('change', (e) => {
    runtime.ontologyQueryPred = (e.currentTarget as HTMLInputElement).value;
    rerender();
  });
  host.querySelector('#csExportTtlBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyCadDocument(runtime.doc).ontology;
    downloadBlob(`${runtime.doc.id || 'ontology'}.ttl`, new Blob([r.rdfTurtle], { type: 'text/turtle;charset=utf-8' }));
  });
  host.querySelector('#csExportJsonLdBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyCadDocument(runtime.doc).ontology;
    downloadBlob(`${runtime.doc.id || 'ontology'}.jsonld`, new Blob([r.jsonLd], { type: 'application/ld+json;charset=utf-8' }));
  });

  // Proofs Auto-Repair
  host.querySelector('#csAutoRepairBtn')?.addEventListener('click', () => {
    runtime.doc = autoRepairCadDocument(runtime.doc).doc;
    rerender();
  });

  // Interactive 2D/3D Viewport Pointer Handler (Orbit, Pan, Entity Hit Select, Interactive 2D/3D Drawing)
  const vp = host.querySelector<HTMLElement>('#csViewportHost');
  if (vp) {
    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const rect = vp.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * viewW;
      const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * viewH;
      const wPt = snapWorldPoint(screenToWorldTop2D(sx, sy, runtime.doc.camera, viewW, viewH), runtime.doc).point;

      if (e.shiftKey) {
        runtime.drag = { mode: 'pan', startX: e.clientX, startY: e.clientY, origPanX: runtime.doc.camera.panX, origPanY: runtime.doc.camera.panY };
        vp.setPointerCapture(e.pointerId);
        return;
      }

      if (runtime.doc.activeTool === 'orbit') {
        runtime.drag = { mode: 'orbit', startX: e.clientX, startY: e.clientY, origYaw: runtime.doc.camera.yawDeg, origPitch: runtime.doc.camera.pitchDeg };
        vp.setPointerCapture(e.pointerId);
        return;
      }

      const hitEl = (e.target as Element).closest?.('[data-cad-entity]');
      const hitId = hitEl?.getAttribute('data-cad-entity') || null;
      if (runtime.doc.activeTool === 'select') {
        runtime.doc = { ...runtime.doc, selectedIds: hitId ? [hitId] : [] };
        rerender();
        return;
      }
      if (runtime.doc.activeTool === 'erase' && hitId) {
        runtime.doc = eraseCadEntities(runtime.doc, [hitId]);
        rerender();
        return;
      }

      if (['line', 'circle', 'rect', 'box_3d', 'cylinder_3d', 'dim_linear'].includes(runtime.doc.activeTool)) {
        runtime.drag = { mode: 'draw', tool: runtime.doc.activeTool, startW: wPt };
        vp.setPointerCapture(e.pointerId);
      }
    });

    vp.addEventListener('pointermove', (e) => {
      const rect = vp.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * viewW;
      const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * viewH;
      runtime.cursorWorld = snapWorldPoint(screenToWorldTop2D(sx, sy, runtime.doc.camera, viewW, viewH), runtime.doc).point;
      const co = host.querySelector('#csCoordReadout');
      if (co) co.textContent = `X:${runtime.cursorWorld.x.toFixed(1)} Y:${runtime.cursorWorld.y.toFixed(1)} Z:${runtime.cursorWorld.z.toFixed(1)} (${runtime.doc.units})`;

      if (!runtime.drag) return;
      if (runtime.drag.mode === 'orbit') {
        const dx = e.clientX - runtime.drag.startX;
        const dy = e.clientY - runtime.drag.startY;
        runtime.doc = {
          ...runtime.doc,
          camera: {
            ...runtime.doc.camera,
            projection: runtime.doc.camera.projection.endsWith('_2d') ? 'iso_3d' : runtime.doc.camera.projection,
            yawDeg: Math.round(runtime.drag.origYaw + dx * 0.5),
            pitchDeg: Math.max(-85, Math.min(85, Math.round(runtime.drag.origPitch + dy * 0.45)))
          }
        };
        const svgEl = vp.querySelector('svg');
        if (svgEl) svgEl.outerHTML = renderCadDocumentToSvg(runtime.doc, viewW, viewH, { darkViewport: true, interactiveDataAttrs: true });
      } else if (runtime.drag.mode === 'pan') {
        runtime.doc = {
          ...runtime.doc,
          camera: {
            ...runtime.doc.camera,
            panX: runtime.drag.origPanX + (e.clientX - runtime.drag.startX),
            panY: runtime.drag.origPanY + (e.clientY - runtime.drag.startY)
          }
        };
        const svgEl = vp.querySelector('svg');
        if (svgEl) svgEl.outerHTML = renderCadDocumentToSvg(runtime.doc, viewW, viewH, { darkViewport: true, interactiveDataAttrs: true });
      }
    });

    vp.addEventListener('pointerup', (e) => {
      if (!runtime.drag) return;
      const finished = runtime.drag;
      runtime.drag = null;
      if (finished.mode !== 'draw') { rerender(); return; }

      const rect = vp.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * viewW;
      const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * viewH;
      const endW = snapWorldPoint(screenToWorldTop2D(sx, sy, runtime.doc.camera, viewW, viewH), runtime.doc).point;
      const layerId = runtime.doc.activeLayerId || runtime.doc.layers[0]?.id || 'lyr_0';
      const dx = endW.x - finished.startW.x;
      const dy = endW.y - finished.startW.y;
      const dist = Math.max(12, Math.hypot(dx, dy));

      let ent: CadEntity;
      if (finished.tool === 'line') {
        ent = { id: uid('ln'), kind: 'line', name: `Line ${runtime.doc.entities.length + 1}`, layerId, semanticClass: 'cad:Sketch2D', start: finished.startW, end: dist < 13 ? { x: finished.startW.x + 60, y: finished.startW.y, z: 0 } : endW };
      } else if (finished.tool === 'circle') {
        ent = { id: uid('ci'), kind: 'circle', name: `Circle R${Math.round(dist)}`, layerId, semanticClass: 'cad:Sketch2D', center: finished.startW, radius: Math.round(dist) };
      } else if (finished.tool === 'rect') {
        ent = { id: uid('rc'), kind: 'rect', name: `Rect ${runtime.doc.entities.length + 1}`, layerId, semanticClass: 'cad:Sketch2D', x: Math.min(finished.startW.x, endW.x), y: Math.min(finished.startW.y, endW.y), z: 0, width: Math.max(20, Math.abs(dx)), height: Math.max(20, Math.abs(dy)) };
      } else if (finished.tool === 'box_3d') {
        ent = { id: uid('box'), kind: 'box_3d', name: `Box3D ${runtime.doc.entities.length + 1}`, layerId, semanticClass: 'cad:StructuralMember', origin: { x: Math.min(finished.startW.x, endW.x), y: Math.min(finished.startW.y, endW.y), z: 0 }, width: Math.max(24, Math.abs(dx)), depth: Math.max(24, Math.abs(dy)), height: 28 };
      } else if (finished.tool === 'cylinder_3d') {
        ent = { id: uid('cyl'), kind: 'cylinder_3d', name: `Cylinder3D R${Math.round(dist)}`, layerId, semanticClass: 'cad:StructuralMember', baseCenter: finished.startW, radius: Math.max(10, Math.round(dist)), height: 34, segments: 20 };
      } else {
        ent = { id: uid('dim'), kind: 'dim_linear', name: `Dim ${runtime.doc.entities.length + 1}`, layerId, semanticClass: 'cad:Dimension', p1: finished.startW, p2: dist < 13 ? { x: finished.startW.x + 60, y: finished.startW.y, z: 0 } : endW, offset: 18 };
      }
      runtime.doc = addCadEntity(runtime.doc, ent);
      if (opts.isSplit) syncCadToStudioGraph(state, callbacks);
      rerender();
    });
  }
}

export function handleCadStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.doc = undoCadDoc(runtime.doc);
    renderCadStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    runtime.doc = redoCadDoc(runtime.doc);
    renderCadStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && runtime.doc.selectedIds.length > 0) {
    e.preventDefault();
    runtime.doc = eraseCadEntities(runtime.doc, runtime.doc.selectedIds);
    renderCadStudioStage(state, callbacks, opts);
    return true;
  }
  return false;
}
