/**
 * LeanUI Dual-Mode Microsoft Excel (.xlsx) Studio Stage
 * Authentic Spreadsheet Grid + Live Formula Bar (fx) + Embedded SVG Charts + Sheet Tabs
 * <-> Procedural Graph Split + Reusable OWL 2 Formula Dependency Ontology + 10 Lean 4 Proofs.
 */
import {
  addExcelSheet,
  analyzeSpecGraphOntology,
  autoRepairExcelWorkbook,
  clearExcelCell,
  colIndexToLetter,
  createExcelWorkbookFromTemplate,
  decodeXlsxBytesToWorkbook,
  deleteExcelSheet,
  encodeExcelWorkbookToXlsxBytes,
  encodePdfDocumentToBytes,
  escapeHtml,
  excelWorkbookToPdfDocument,
  excelWorkbookToSpecGraph,
  exportExcelSheetToCsv,
  importCsvToExcelWorkbook,
  matchConditionalFormat,
  queryKnowledgeGraph,
  redoExcelWorkbook,
  renderExcelChartToSvg,
  setExcelCell,
  toA1,
  toggleConditionalRule,
  undoExcelWorkbook,
  verifyExcelWorkbook,
  type ExcelNumberFormat,
  type ExcelTemplateId,
  type ExcelWorkbook,
  type SpecGraph
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';

type ExcelRightTab = 'sheets' | 'cell' | 'ontology' | 'proofs';

interface ExcelStageRuntime {
  wb: ExcelWorkbook;
  rightTab: ExcelRightTab;
  ontologyScope: 'excel' | 'core_graph';
  ontologyQueryPred: string;
}

const runtime: ExcelStageRuntime = {
  wb: createExcelWorkbookFromTemplate('financial_pnl_model'),
  rightTab: 'sheets',
  ontologyScope: 'excel',
  ontologyQueryPred: ''
};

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

function syncExcelToStudioGraph(state: StudioState, callbacks: StudioCallbacks): void {
  const graph: SpecGraph = excelWorkbookToSpecGraph(runtime.wb);
  state.appTitle = graph.title;
  state.nodes = graph.nodes;
  state.edges = graph.edges;
  state.selectedNodeIds.clear();
  if (graph.nodes[0]) state.selectedNodeIds.add(graph.nodes[0].id);
  callbacks.refreshAll({ rebuildPreview: false });
}

function renderSheetsTab(wb: ExcelWorkbook): string {
  const shRows = wb.sheets
    .map(
      (sh, idx) => `
      <div class="xs-row${idx === wb.activeSheetIndex ? ' active' : ''}" data-xl-sheet-idx="${idx}">
        <span class="xs-chip">S${idx + 1}</span>
        <span class="xs-row-name">${escapeHtml(sh.name)}</span>
        <span class="xs-chip">${Object.keys(sh.cells).length} cells</span>
        <button type="button" class="xs-mini-btn" data-xl-del-sheet="${idx}" ${wb.sheets.length <= 1 ? 'disabled' : ''}>✕</button>
      </div>
    `
    )
    .join('');

  const nrRows = Object.entries(wb.namedRanges)
    .map(
      ([k, v]) => `
      <div class="xs-row" style="cursor:default">
        <span class="xs-row-name" style="font-family:var(--font-mono,monospace)">${escapeHtml(k)}</span>
        <span class="xs-chip">${escapeHtml(v)}</span>
      </div>
    `
    )
    .join('');

  const chRows = wb.charts
    .map(
      (ch) => `
      <div class="xs-row" style="cursor:default">
        <span class="xs-chip">${escapeHtml(ch.kind)}</span>
        <span class="xs-row-name">${escapeHtml(ch.title)}</span>
        <span class="xs-chip">${escapeHtml(ch.valueRange)}</span>
      </div>
    `
    )
    .join('');

  return `
    <div class="xs-section">
      <div class="xs-section-hdr">
        <span>Worksheets (${wb.sheets.length})</span>
        <button type="button" class="xs-mini-btn" id="xsAddSheetRightBtn">+ Sheet</button>
      </div>
      ${shRows}
    </div>

    <div class="xs-section">
      <div class="xs-section-hdr"><span>Named Ranges (${Object.keys(wb.namedRanges).length})</span></div>
      ${nrRows || '<div style="font-size:11px;color:var(--text-muted)">No named ranges defined.</div>'}
    </div>

    <div class="xs-section">
      <div class="xs-section-hdr"><span>Embedded Charts (${wb.charts.length})</span></div>
      ${chRows || '<div style="font-size:11px;color:var(--text-muted)">No embedded charts on this workbook.</div>'}
    </div>
  `;
}

function renderCellAndRulesTab(wb: ExcelWorkbook, activeRef: string, evaluatedCell: { display: string; isFormula: boolean; dependencies: string[]; error?: string } | undefined): string {
  const sh = wb.sheets[wb.activeSheetIndex] || wb.sheets[0];
  const cell = sh.cells[activeRef];
  const rawVal = cell ? String(cell.raw) : '';
  const fmt = cell?.format || 'general';

  const cfRows = wb.conditionalRules
    .map(
      (r) => `
      <div class="xs-row">
        <span class="xs-row-name">${escapeHtml(r.name)}</span>
        <span class="xs-chip">${escapeHtml(r.range)}</span>
        <button type="button" class="xs-mini-btn${r.enabled ? ' active' : ''}" data-xl-cf-toggle="${escapeHtml(r.id)}">${r.enabled ? 'ON' : 'OFF'}</button>
      </div>
    `
    )
    .join('');

  const depsHtml =
    evaluatedCell && evaluatedCell.dependencies.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;gap:3px">${evaluatedCell.dependencies
          .map((d) => `<span class="xs-chip">${escapeHtml(d)}</span>`)
          .join('')}</div>`
      : '<div style="font-size:10.5px;color:var(--text-muted)">No formula dependencies (literal cell).</div>';

  return `
    <div class="xs-section">
      <div class="xs-section-hdr">
        <span>Active Cell · ${escapeHtml(sh.name)}!${escapeHtml(activeRef)}</span>
        <button type="button" class="xs-mini-btn" id="xsClearCellBtn">Clear</button>
      </div>
      <label class="xs-field">Formula or Value<input class="xs-input" id="xsCellRawInput" value="${escapeHtml(rawVal)}" /></label>
      <div style="font-size:11px;font-family:var(--font-mono,monospace);color:var(--text-muted)">Evaluated: <strong>${escapeHtml(evaluatedCell?.display || '—')}</strong></div>
      <label class="xs-field">Number Format
        <select class="xs-input" id="xsCellFormatSelect">
          <option value="general"${fmt === 'general' ? ' selected' : ''}>General</option>
          <option value="currency"${fmt === 'currency' ? ' selected' : ''}>Currency ($#,##0.00)</option>
          <option value="percent"${fmt === 'percent' ? ' selected' : ''}>Percent (0.0%)</option>
          <option value="number"${fmt === 'number' ? ' selected' : ''}>Number (#,##0.00)</option>
          <option value="integer"${fmt === 'integer' ? ' selected' : ''}>Integer (#,##0)</option>
        </select>
      </label>
      <div style="display:flex;gap:4px">
        <button type="button" class="xs-mini-btn${cell?.bold ? ' active' : ''}" id="xsToggleBoldBtn"><strong>B</strong> Bold</button>
        <button type="button" class="xs-mini-btn${cell?.align === 'left' ? ' active' : ''}" data-xl-align="left">Left</button>
        <button type="button" class="xs-mini-btn${cell?.align === 'center' ? ' active' : ''}" data-xl-align="center">Center</button>
        <button type="button" class="xs-mini-btn${cell?.align === 'right' ? ' active' : ''}" data-xl-align="right">Right</button>
      </div>
      <div class="xs-section-hdr" style="margin-top:4px"><span>Formula Dependencies</span></div>
      ${depsHtml}
    </div>

    <div class="xs-section">
      <div class="xs-section-hdr"><span>Conditional Formatting (${wb.conditionalRules.length})</span></div>
      ${cfRows || '<div style="font-size:11px;color:var(--text-muted)">No conditional formatting rules.</div>'}
    </div>
  `;
}

function renderOntologyTab(wb: ExcelWorkbook, state: StudioState): string {
  const ontoReport =
    runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyExcelWorkbook(wb).ontology;

  const classBars = ontoReport.classMetrics
    .slice(0, 8)
    .map(
      (cm) => `
      <div class="xs-row" style="cursor:default">
        <span class="xs-row-name">${escapeHtml(cm.iri)}</span>
        <span class="xs-chip">${cm.directCount} direct</span>
        <span class="xs-chip">${cm.inferredCount} total</span>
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
      <div class="xs-triple-row">
        <strong>${escapeHtml(t.subject)}</strong>
        <span style="color:var(--accent-focus,#25589c)">${escapeHtml(t.predicate)}</span>
        <span>${escapeHtml(t.object)}</span>
        ${t.inferred ? '<span class="xs-chip" style="margin-left:4px">inferred</span>' : ''}
      </div>
    `
    )
    .join('');

  return `
    <div class="xs-section">
      <div class="xs-section-hdr"><span>Reusable OWL 2 / SHACL Engine</span></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">
        <button type="button" class="xs-mini-btn${runtime.ontologyScope === 'excel' ? ' active' : ''}" data-xl-onto-scope="excel">Excel Formula KG</button>
        <button type="button" class="xs-mini-btn${runtime.ontologyScope === 'core_graph' ? ' active' : ''}" data-xl-onto-scope="core_graph">LeanUI Core Graph</button>
      </div>
      <div style="font-size:11px;font-weight:600;color:${ontoReport.consistencyOk ? '#059669' : '#dc2626'}">${escapeHtml(ontoReport.summary)}</div>
      <div style="display:flex;gap:4px">
        <button type="button" class="xs-mini-btn" id="xsExportTtlBtn">⬇ .ttl (RDF)</button>
        <button type="button" class="xs-mini-btn" id="xsExportJsonLdBtn">⬇ .jsonld</button>
      </div>
    </div>

    <div class="xs-section">
      <div class="xs-section-hdr"><span>Inferred OWL Class Hierarchy</span></div>
      ${classBars}
    </div>

    <div class="xs-section">
      <div class="xs-section-hdr"><span>SPARQL-Style Triple Query (${queried.length})</span></div>
      <input class="xs-input" id="xsOntoPredFilter" placeholder="Filter predicate (e.g. xl:dependsOn, xl:inSheet)..." value="${escapeHtml(runtime.ontologyQueryPred)}" />
      <div style="display:flex;flex-direction:column;gap:4px">${tripleHtml}</div>
    </div>
  `;
}

function renderProofsTab(wb: ExcelWorkbook): string {
  const report = verifyExcelWorkbook(wb);
  const cards = report.theorems
    .map(
      (t) => `
      <div class="xs-theorem-card">
        <div class="xs-theorem-top">
          <span class="xs-theorem-id">${escapeHtml(t.id)}</span>
          <span class="xs-badge ${t.status}">${t.status === 'proved' ? 'QED' : t.status.toUpperCase()}</span>
        </div>
        <div style="font-family:var(--font-mono,monospace);font-size:9.5px;color:var(--text-muted)">${escapeHtml(t.formula)}</div>
        <div style="font-size:10px;color:var(--text-muted);line-height:1.35">${escapeHtml(t.detail)}</div>
      </div>
    `
    )
    .join('');

  return `
    <div class="xs-section">
      <div class="xs-section-hdr">
        <span>Lean 4 + OWL Proofs (${report.provedCount}/10)</span>
        <button type="button" class="xs-mini-btn" id="xsAutoRepairBtn">✨ Auto-Repair</button>
      </div>
      <div style="font-family:var(--font-mono,monospace);font-size:10px;color:var(--text-muted)">
        OOXML .xlsx · <strong>${report.xlsxByteLength.toLocaleString()} bytes</strong> · ${report.formulaCount} formulas · ${report.sheetCount} sheet(s)
      </div>
      ${cards}
    </div>
    <div class="xs-section">
      <div class="xs-section-hdr">
        <span>Generated Lean 4 Spec (0 sorry)</span>
        <button type="button" class="xs-mini-btn" id="xsExportLeanInlineBtn">⬇ .lean</button>
      </div>
      <pre class="xs-lean-preview">${escapeHtml(report.lean4Spec)}</pre>
    </div>
  `;
}

export function renderExcelStudioStage(
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): void {
  const host = document.getElementById('excelStage');
  if (!host) return;

  const wb = runtime.wb;
  const sheet = wb.sheets[wb.activeSheetIndex] || wb.sheets[0];
  const report = verifyExcelWorkbook(wb);
  const evalSheet = report.evaluated.sheets[sheet.id] || {};
  const proofClass = report.errorCount > 0 ? 'err' : 'ok';
  const activeRef = toA1(wb.selectedCell.row, wb.selectedCell.col);
  const activeCell = sheet.cells[activeRef];
  const activeEval = evalSheet[activeRef];

  const colHeaders = Array.from({ length: sheet.colCount }, (_, c) => `<th>${colIndexToLetter(c)}</th>`).join('');
  const bodyRows = Array.from({ length: sheet.rowCount }, (_, r) => {
    const cells = Array.from({ length: sheet.colCount }, (_, c) => {
      const ref = toA1(r, c);
      const cell = sheet.cells[ref];
      const ev = evalSheet[ref];
      const isSel = r === wb.selectedCell.row && c === wb.selectedCell.col;
      const cf = ev ? matchConditionalFormat(wb, sheet.id, ref, ev.value) : null;
      const styles: string[] = [];
      if (cell?.bold) styles.push('font-weight:700');
      if (cell?.italic) styles.push('font-style:italic');
      if (cell?.align) styles.push(`text-align:${cell.align}`);
      if (cf?.bgColor) styles.push(`background:${cf.bgColor}`);
      else if (cell?.bgColor) styles.push(`background:${cell.bgColor}`);
      if (cf?.textColor) styles.push(`color:${cf.textColor}`);
      else if (cell?.textColor) styles.push(`color:${cell.textColor}`);
      const text = wb.showFormulas && cell ? String(cell.raw) : ev?.display ?? '';
      const cls = [
        c === 0 ? 'is-first-col' : '',
        isSel ? 'is-selected' : '',
        ev?.isFormula ? 'is-formula' : '',
        ev?.error ? 'is-error' : ''
      ]
        .filter(Boolean)
        .join(' ');
      return `<td class="${cls}" data-xl-row="${r}" data-xl-col="${c}" style="${styles.join(';')}" title="${escapeHtml(cell ? `${ref}: ${cell.raw}` : ref)}">${escapeHtml(text)}</td>`;
    }).join('');
    return `<tr><th class="xs-row-hdr">${r + 1}</th>${cells}</tr>`;
  }).join('');

  const sheetCharts = wb.charts.filter((ch) => ch.sheetId === sheet.id);
  const chartsHtml =
    sheetCharts.length > 0 && !opts.isSplit
      ? `<div class="xs-chart-strip">${sheetCharts
          .map((ch) => `<div class="xs-chart-card">${renderExcelChartToSvg(wb, ch, report.evaluated)}</div>`)
          .join('')}</div>`
      : '';

  host.innerHTML = `
    <div class="xs-topbar">
      <select class="xs-select" id="xsTemplateSelect" title="Load Verified Microsoft Excel Template">
        <option value="financial_pnl_model"${wb.id === 'xl_financial_pnl' ? ' selected' : ''}>📊 FY2026 SaaS P&amp;L.xlsx</option>
        <option value="inventory_bom_tracker"${wb.id === 'xl_inventory_bom' ? ' selected' : ''}>📦 CNC BOM Valuation.xlsx</option>
        <option value="project_kpi_scorecard"${wb.id === 'xl_project_kpi' ? ' selected' : ''}>🎯 KPI Scorecard.xlsx</option>
        <option value="blank_workbook"${wb.id === 'xl_blank' ? ' selected' : ''}>□ Blank Workbook.xlsx</option>
      </select>

      <button type="button" class="xs-btn${opts.isSplit ? ' active' : ''}" id="xsToggleSplitBtn" title="Toggle Side-by-Side Procedural Graph <-> Excel Split">◫ Graph ⇄ Excel</button>
      <button type="button" class="xs-btn" id="xsSyncGraphBtn" title="Sync Excel Formula Dependency DAG into Studio Node Graph">↺ Sync</button>

      <span class="xs-sep"></span>

      <button type="button" class="xs-btn${wb.showFormulas ? ' active' : ''}" id="xsShowFormulasBtn" title="Toggle Formula Display Mode (Ctrl+~)">fx</button>
      <button type="button" class="xs-btn" id="xsUndoBtn" ${wb.historyPast.length > 0 ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button>
      <button type="button" class="xs-btn" id="xsRedoBtn" ${wb.historyFuture.length > 0 ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button>

      <div class="xs-spacer"></div>

      <button type="button" class="xs-proof-pill ${proofClass}" id="xsProofPillBtn" title="${escapeHtml(report.summary)}">✓ ${report.provedCount}/10 QED</button>
      <button type="button" class="xs-btn" id="xsExportXlsxBtn" title="Export Real Microsoft Excel OpenXML (.xlsx)">⬇ .xlsx</button>
      <button type="button" class="xs-btn" id="xsExportCsvBtn" title="Export Active Sheet CSV (.csv)">⬇ .csv</button>
      <button type="button" class="xs-btn" id="xsExportPdfBtn" title="Compile Workbook Report to Binary PDF 1.7 (.pdf)">⬇ .pdf</button>
      <label class="xs-btn" style="margin:0" title="Import Microsoft Excel (.xlsx) or CSV (.csv)">
        ⬆ Import
        <input type="file" id="xsImportFileInput" accept=".xlsx,.csv" hidden />
      </label>
      <button type="button" class="xs-btn" id="xsExportLeanBtn" title="Export Machine-Checked Lean 4 Excel Spec">⬇ .lean</button>
    </div>

    <div class="xs-formula-bar">
      <span class="xs-name-box" id="xsNameBox">${escapeHtml(activeRef)}</span>
      <span class="xs-fx-badge">fx</span>
      <input class="xs-formula-input" id="xsFormulaInput" value="${escapeHtml(activeCell ? String(activeCell.raw) : '')}" placeholder="Enter number, text, or Excel formula (e.g. =SUM(B2:E2), =IF(B9>=0.3,&quot;OK&quot;,&quot;LOW&quot;))..." />
      <button type="button" class="xs-mini-btn" id="xsQuickSumBtn" title="Insert =SUM() Template">∑ SUM</button>
      <button type="button" class="xs-mini-btn" id="xsQuickAvgBtn" title="Insert =AVERAGE() Template">μ AVG</button>
    </div>

    <div class="xs-workspace">
      <section class="xs-grid-col">
        <div class="xs-grid-scroll">
          <table class="xs-table" id="xsGridTable">
            <thead>
              <tr><th class="xs-corner"></th>${colHeaders}</tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
        ${chartsHtml}
        <footer class="xs-sheet-bar">
          <div class="xs-sheet-tabs">
            ${wb.sheets
              .map(
                (sh, idx) =>
                  `<button type="button" class="xs-sheet-tab${idx === wb.activeSheetIndex ? ' active' : ''}" data-xl-tab-idx="${idx}">${escapeHtml(sh.name)}</button>`
              )
              .join('')}
            <button type="button" class="xs-mini-btn" id="xsAddSheetTabBtn" title="Add Worksheet">+</button>
          </div>
          <span style="font-family:var(--font-mono,monospace);font-size:10px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;">OOXML .xlsx · ${report.cellCount} cells · ${report.formulaCount} formulas · ${(report.xlsxByteLength / 1024).toFixed(1)} KB</span>
        </footer>
      </section>

      <aside class="xs-right-rail" aria-label="Excel Sheets, Cell Properties, Conditional Rules, OWL Formula Ontology & Lean 4 Proofs">
        <div class="xs-right-tabs" role="tablist">
          <button type="button" class="xs-right-tab${runtime.rightTab === 'sheets' ? ' active' : ''}" data-xs-tab="sheets">☰ Sheets</button>
          <button type="button" class="xs-right-tab${runtime.rightTab === 'cell' ? ' active' : ''}" data-xs-tab="cell">◈ Cell</button>
          <button type="button" class="xs-right-tab${runtime.rightTab === 'ontology' ? ' active' : ''}" data-xs-tab="ontology">🕸 OWL</button>
          <button type="button" class="xs-right-tab${runtime.rightTab === 'proofs' ? ' active' : ''}" data-xs-tab="proofs">λ ${report.provedCount}/10</button>
        </div>
        <div class="xs-right-body">
          ${
            runtime.rightTab === 'cell'
              ? renderCellAndRulesTab(wb, activeRef, activeEval)
              : runtime.rightTab === 'ontology'
                ? renderOntologyTab(wb, state)
                : runtime.rightTab === 'proofs'
                  ? renderProofsTab(wb)
                  : renderSheetsTab(wb)
          }
        </div>
      </aside>
    </div>
  `;

  const rerender = () => renderExcelStudioStage(state, callbacks, opts);

  const commitFormulaText = (rawStr: string) => {
    const trimmed = rawStr.trim();
    const parsed: string | number | boolean =
      trimmed.startsWith('=')
        ? trimmed
        : /^-?\d+(\.\d+)?$/.test(trimmed)
          ? Number(trimmed)
          : /^TRUE$/i.test(trimmed)
            ? true
            : /^FALSE$/i.test(trimmed)
              ? false
              : rawStr;
    runtime.wb = setExcelCell(runtime.wb, activeRef, parsed);
    if (opts.isSplit) syncExcelToStudioGraph(state, callbacks);
    rerender();
  };

  // Topbar bindings
  host.querySelector<HTMLSelectElement>('#xsTemplateSelect')?.addEventListener('change', (e) => {
    runtime.wb = createExcelWorkbookFromTemplate((e.currentTarget as HTMLSelectElement).value as ExcelTemplateId);
    if (opts.isSplit) syncExcelToStudioGraph(state, callbacks);
    rerender();
  });
  host.querySelector('#xsToggleSplitBtn')?.addEventListener('click', () => {
    if (!opts.isSplit) syncExcelToStudioGraph(state, callbacks);
    opts.onToggleSplitMode();
  });
  host.querySelector('#xsSyncGraphBtn')?.addEventListener('click', () => syncExcelToStudioGraph(state, callbacks));
  host.querySelector('#xsShowFormulasBtn')?.addEventListener('click', () => {
    runtime.wb = { ...runtime.wb, showFormulas: !runtime.wb.showFormulas };
    rerender();
  });
  host.querySelector('#xsUndoBtn')?.addEventListener('click', () => { runtime.wb = undoExcelWorkbook(runtime.wb); rerender(); });
  host.querySelector('#xsRedoBtn')?.addEventListener('click', () => { runtime.wb = redoExcelWorkbook(runtime.wb); rerender(); });
  host.querySelector('#xsProofPillBtn')?.addEventListener('click', () => { runtime.rightTab = 'proofs'; rerender(); });

  host.querySelector('#xsExportXlsxBtn')?.addEventListener('click', () => {
    const bytes = encodeExcelWorkbookToXlsxBytes(runtime.wb);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    downloadBlob(`${runtime.wb.id || 'workbook'}.xlsx`, new Blob([copy.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  });
  host.querySelector('#xsExportCsvBtn')?.addEventListener('click', () => {
    downloadBlob(`${sheet.name.replace(/\s+/g, '_')}.csv`, new Blob([exportExcelSheetToCsv(runtime.wb)], { type: 'text/csv;charset=utf-8' }));
  });
  host.querySelector('#xsExportPdfBtn')?.addEventListener('click', () => {
    const pdfDoc = excelWorkbookToPdfDocument(runtime.wb);
    const bytes = encodePdfDocumentToBytes(pdfDoc);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    downloadBlob(`${runtime.wb.id || 'workbook'}.pdf`, new Blob([copy.buffer], { type: 'application/pdf' }));
  });
  host.querySelector<HTMLInputElement>('#xsImportFileInput')?.addEventListener('change', async (e) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv')) {
      runtime.wb = importCsvToExcelWorkbook(await file.text(), file.name);
    } else {
      const bytes = new Uint8Array(await file.arrayBuffer());
      runtime.wb = decodeXlsxBytesToWorkbook(bytes, file.name);
    }
    if (opts.isSplit) syncExcelToStudioGraph(state, callbacks);
    rerender();
  });
  const exportLean = () => {
    const r = verifyExcelWorkbook(runtime.wb);
    downloadBlob(`${runtime.wb.id || 'excel'}.lean`, new Blob([r.lean4Spec], { type: 'text/plain;charset=utf-8' }));
  };
  host.querySelector('#xsExportLeanBtn')?.addEventListener('click', exportLean);
  host.querySelector('#xsExportLeanInlineBtn')?.addEventListener('click', exportLean);

  // Formula bar bindings
  const fInp = host.querySelector<HTMLInputElement>('#xsFormulaInput');
  fInp?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitFormulaText(fInp.value);
    }
  });
  fInp?.addEventListener('change', () => commitFormulaText(fInp.value));
  host.querySelector('#xsQuickSumBtn')?.addEventListener('click', () => {
    const colL = colIndexToLetter(wb.selectedCell.col);
    const rEnd = Math.max(2, wb.selectedCell.row);
    commitFormulaText(`=SUM(${colL}2:${colL}${rEnd})`);
  });
  host.querySelector('#xsQuickAvgBtn')?.addEventListener('click', () => {
    const colL = colIndexToLetter(wb.selectedCell.col);
    const rEnd = Math.max(2, wb.selectedCell.row);
    commitFormulaText(`=AVERAGE(${colL}2:${colL}${rEnd})`);
  });

  // Grid cell selection
  host.querySelectorAll<HTMLTableCellElement>('#xsGridTable td[data-xl-row]').forEach((td) => {
    td.addEventListener('click', () => {
      runtime.wb = {
        ...runtime.wb,
        selectedCell: { row: Number(td.dataset.xlRow || 0), col: Number(td.dataset.xlCol || 0) }
      };
      rerender();
    });
  });

  // Sheet Tabs
  const addSheet = () => { runtime.wb = addExcelSheet(runtime.wb); rerender(); };
  host.querySelector('#xsAddSheetTabBtn')?.addEventListener('click', addSheet);
  host.querySelector('#xsAddSheetRightBtn')?.addEventListener('click', addSheet);
  host.querySelectorAll<HTMLButtonElement>('[data-xl-tab-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.wb = { ...runtime.wb, activeSheetIndex: Number(btn.dataset.xlTabIdx || 0), selectedCell: { row: 0, col: 0 } };
      rerender();
    });
  });

  // Right Tabs
  host.querySelectorAll<HTMLButtonElement>('[data-xs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => { runtime.rightTab = btn.dataset.xsTab as ExcelRightTab; rerender(); });
  });

  // Sheets inspector tab
  host.querySelectorAll<HTMLElement>('[data-xl-sheet-idx]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      runtime.wb = { ...runtime.wb, activeSheetIndex: Number(row.dataset.xlSheetIdx || 0), selectedCell: { row: 0, col: 0 } };
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-xl-del-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.wb = deleteExcelSheet(runtime.wb, Number(btn.dataset.xlDelSheet || 0));
      rerender();
    });
  });

  // Cell & Rules tab
  host.querySelector('#xsClearCellBtn')?.addEventListener('click', () => { runtime.wb = clearExcelCell(runtime.wb, activeRef); rerender(); });
  host.querySelector<HTMLInputElement>('#xsCellRawInput')?.addEventListener('change', (e) => commitFormulaText((e.currentTarget as HTMLInputElement).value));
  host.querySelector<HTMLSelectElement>('#xsCellFormatSelect')?.addEventListener('change', (e) => {
    const format = (e.currentTarget as HTMLSelectElement).value as ExcelNumberFormat;
    runtime.wb = setExcelCell(runtime.wb, activeRef, activeCell?.raw ?? '', { format });
    rerender();
  });
  host.querySelector('#xsToggleBoldBtn')?.addEventListener('click', () => {
    runtime.wb = setExcelCell(runtime.wb, activeRef, activeCell?.raw ?? '', { bold: !activeCell?.bold });
    rerender();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-xl-align]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.wb = setExcelCell(runtime.wb, activeRef, activeCell?.raw ?? '', { align: btn.dataset.xlAlign as 'left' | 'center' | 'right' });
      rerender();
    });
  });
  host.querySelectorAll<HTMLButtonElement>('[data-xl-cf-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => { runtime.wb = toggleConditionalRule(runtime.wb, btn.dataset.xlCfToggle!); rerender(); });
  });

  // Ontology tab
  host.querySelectorAll<HTMLButtonElement>('[data-xl-onto-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      runtime.ontologyScope = btn.dataset.xlOntoScope as 'excel' | 'core_graph';
      rerender();
    });
  });
  host.querySelector<HTMLInputElement>('#xsOntoPredFilter')?.addEventListener('change', (e) => {
    runtime.ontologyQueryPred = (e.currentTarget as HTMLInputElement).value;
    rerender();
  });
  host.querySelector('#xsExportTtlBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyExcelWorkbook(runtime.wb).ontology;
    downloadBlob(`${runtime.wb.id || 'excel_ontology'}.ttl`, new Blob([r.rdfTurtle], { type: 'text/turtle;charset=utf-8' }));
  });
  host.querySelector('#xsExportJsonLdBtn')?.addEventListener('click', () => {
    const r = runtime.ontologyScope === 'core_graph'
      ? analyzeSpecGraphOntology({ title: state.appTitle, nodes: state.nodes, edges: state.edges })
      : verifyExcelWorkbook(runtime.wb).ontology;
    downloadBlob(`${runtime.wb.id || 'excel_ontology'}.jsonld`, new Blob([r.jsonLd], { type: 'application/ld+json;charset=utf-8' }));
  });

  // Auto-Repair
  host.querySelector('#xsAutoRepairBtn')?.addEventListener('click', () => {
    runtime.wb = autoRepairExcelWorkbook(runtime.wb).workbook;
    rerender();
  });
}

export function handleExcelStageKeydown(
  e: KeyboardEvent,
  state: StudioState,
  callbacks: StudioCallbacks,
  opts: { isSplit: boolean; onToggleSplitMode: () => void }
): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    runtime.wb = undoExcelWorkbook(runtime.wb);
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    runtime.wb = redoExcelWorkbook(runtime.wb);
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  const sh = runtime.wb.sheets[runtime.wb.activeSheetIndex] || runtime.wb.sheets[0];
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    runtime.wb = { ...runtime.wb, selectedCell: { row: Math.min(sh.rowCount - 1, runtime.wb.selectedCell.row + 1), col: runtime.wb.selectedCell.col } };
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    runtime.wb = { ...runtime.wb, selectedCell: { row: Math.max(0, runtime.wb.selectedCell.row - 1), col: runtime.wb.selectedCell.col } };
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    runtime.wb = { ...runtime.wb, selectedCell: { row: runtime.wb.selectedCell.row, col: Math.min(sh.colCount - 1, runtime.wb.selectedCell.col + 1) } };
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    runtime.wb = { ...runtime.wb, selectedCell: { row: runtime.wb.selectedCell.row, col: Math.max(0, runtime.wb.selectedCell.col - 1) } };
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    runtime.wb = clearExcelCell(runtime.wb, toA1(runtime.wb.selectedCell.row, runtime.wb.selectedCell.col));
    renderExcelStudioStage(state, callbacks, opts);
    return true;
  }
  return false;
}
