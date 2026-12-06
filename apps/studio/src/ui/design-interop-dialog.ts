/**
 * LeanUI Studio — Figma (.fig / .figma.json / Clipboard) & Sketch (.sketch / .sketch.json)
 * Full Read/Write Import & Export Dialog.
 */

import {
  decodeFigKiwiStream,
  escapeHtml,
  exportDesignFile,
  importDesignFile,
  inspectDesignFile,
  isFigKiwiStream,
  readZipArchive,
  sanitizeIdent,
  type DesignExportFormat,
  type DesignFileInspection,
  type DesignImportResult,
  type SpecGraph
} from '@leanui/core';
import { toRuntimeGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { showToast } from './dom.js';
import { renderIcon } from './icons.js';

export interface DesignInteropCallbacks {
  onLoadImportedGraph: (result: DesignImportResult, destination: 'replace' | 'new_module' | 'all_pages') => void;
  studioCallbacks: StudioCallbacks;
}

export interface OpenDesignInteropOptions {
  initialTab?: 'export' | 'import';
  initialFile?: { name: string; bytes: Uint8Array };
  initialFormat?: DesignExportFormat;
}

interface ExportFormatCardMeta {
  id: DesignExportFormat;
  title: string;
  ext: string;
  badge: string;
  subtitle: string;
  supportsSolution: boolean;
}

const EXPORT_FORMATS: ExportFormatCardMeta[] = [
  {
    id: 'figma_fig',
    title: 'Figma Native Binary',
    ext: '.fig',
    badge: 'FIG-KIWI',
    subtitle: 'PKZIP container with canvas.fig (Kiwi binary schema + NodeChanges), meta.json & thumbnail.png',
    supportsSolution: true
  },
  {
    id: 'sketch',
    title: 'Sketch Native Archive',
    ext: '.sketch',
    badge: 'SKETCH v146',
    subtitle: 'Open Sketch PKZIP with document.json, meta.json, user.json, pages/*.json & previews/preview.png',
    supportsSolution: true
  },
  {
    id: 'figma_json',
    title: 'Figma REST API JSON',
    ext: '.figma.json',
    badge: 'REST v1',
    subtitle: 'Full GET /v1/files/:key compatible tree with Auto-Layout, Components & Variable Collections',
    supportsSolution: false
  },
  {
    id: 'figma_plugin_zip',
    title: 'Figma Executable Plugin',
    ext: '_plugin.zip',
    badge: 'PLUGIN API',
    subtitle: 'Ready-to-import manifest.json + code.js plugin bundle with .figma.json, .tokens.json & .svg',
    supportsSolution: false
  },
  {
    id: 'figma_clipboard',
    title: 'Figma Clipboard HTML',
    ext: '.html',
    badge: 'CLIPBOARD',
    subtitle: 'Native <!--(figmeta)--><!--(figma)--> base64 Kiwi clipboard snippet',
    supportsSolution: false
  },
  {
    id: 'sketch_json',
    title: 'Sketch JSON Bundle',
    ext: '.sketch.json',
    badge: 'JSON',
    subtitle: 'Inspectable Sketch v146 document, meta, user & pages JSON bundle',
    supportsSolution: false
  },
  {
    id: 'dtcg_tokens',
    title: 'W3C DTCG Design Tokens',
    ext: '.tokens.json',
    badge: 'W3C DTCG',
    subtitle: 'Multi-mode Light/Dark/Compact W3C Design Tokens specification JSON',
    supportsSolution: false
  },
  {
    id: 'svg',
    title: 'Vector Artboard SVG',
    ext: '.svg',
    badge: 'VECTOR',
    subtitle: 'Production standalone vector artboard SVG with typography & effects',
    supportsSolution: false
  }
];

const UTF8_DEC = new TextDecoder('utf-8');

function downloadBytes(fileName: string, bytes: Uint8Array, mimeType: string): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDetectedBadge(fmt: DesignFileInspection['detectedFormat']): string {
  switch (fmt) {
    case 'figma_fig_zip':
      return 'FIGMA .FIG (ZIP + KIWI)';
    case 'figma_kiwi':
      return 'FIGMA RAW FIG-KIWI';
    case 'figma_clipboard':
      return 'FIGMA CLIPBOARD HTML';
    case 'figma_json':
      return 'FIGMA REST JSON';
    case 'sketch_archive':
      return 'SKETCH .SKETCH (v146)';
    case 'sketch_json':
      return 'SKETCH JSON';
    default:
      return 'UNKNOWN';
  }
}

export function downloadQuickDesignExport(
  state: StudioState,
  format: DesignExportFormat,
  scope: 'module' | 'solution' = 'module',
  mode: 'Light' | 'Dark' | 'Compact' = 'Light'
): void {
  const source = scope === 'solution' ? state.solution : toRuntimeGraph(state);
  const art = exportDesignFile(source, format, { mode });
  downloadBytes(art.fileName, art.bytes, art.mimeType);
  showToast(`Exported ${art.fileName} (${formatBytes(art.bytes.length)})`);
}

export function openDesignInteropDialog(
  state: StudioState,
  interopCallbacks: DesignInteropCallbacks,
  options: OpenDesignInteropOptions = {}
): void {
  document.getElementById('leanuiDesignInteropOverlay')?.remove();

  let activeTab: 'export' | 'import' = options.initialTab || 'export';
  let mobilePane: 'list' | 'preview' = 'list';
  let exportFormat: DesignExportFormat = options.initialFormat || 'figma_fig';
  let exportScope: 'module' | 'solution' = 'module';
  let exportMode: 'Light' | 'Dark' | 'Compact' = 'Light';
  let selectedArchiveEntry = '';

  // Import state
  let importFileName = options.initialFile?.name || '';
  let importRawInput: Uint8Array | string | null = options.initialFile?.bytes || null;
  let importInspection: DesignFileInspection | null = null;
  let importError = '';
  let importPageIndex = 0;
  let importDestination: 'replace' | 'new_module' | 'all_pages' = 'replace';
  let importAutoFix = false;

  const inspectCurrentImport = () => {
    importError = '';
    importInspection = null;
    if (!importRawInput) return;
    try {
      importInspection = inspectDesignFile(importRawInput, importFileName || 'design');
      importPageIndex = 0;
    } catch (err) {
      importError = err instanceof Error ? err.message : String(err);
    }
  };

  if (importRawInput) {
    inspectCurrentImport();
  }

  const overlay = document.createElement('div');
  overlay.id = 'leanuiDesignInteropOverlay';
  overlay.className = 'ew-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Figma & Sketch Import and Export');

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  const buildCliCommand = (): string => {
    const modName = sanitizeIdent(state.appTitle || 'Design', 'Design');
    if (activeTab === 'import') {
      const f = importFileName || 'design.fig';
      const flag = /\.sketch/i.test(f) ? '--import-sketch' : '--import-figma';
      return `npx leanui ${flag} "./${f}" --out "./${modName}.leanui.json" --check`;
    }
    const base = exportScope === 'solution' ? `--solution "./${sanitizeIdent(state.solution.name || 'Solution')}.leanui-sln.json"` : `--input "./${modName}.leanui.json"`;
    const flagMap: Record<DesignExportFormat, string> = {
      figma_fig: `--export-fig "./out/${modName}.fig"`,
      figma_json: `--export-figma-json "./out/${modName}.figma.json"`,
      figma_plugin_zip: `--export-figma-json "./out/${modName}.figma.json"`,
      figma_clipboard: `--export-fig "./out/${modName}.fig"`,
      sketch: `--export-sketch "./out/${modName}.sketch"`,
      sketch_json: `--export-sketch-json "./out/${modName}.sketch.json"`,
      dtcg_tokens: `--export-figma-json "./out/${modName}.figma.json"`,
      svg: `--svg-dir "./out/svg"`
    };
    return `npx leanui ${base} ${flagMap[exportFormat]} --design-mode ${exportMode}`;
  };

  const renderArchiveEntryPreview = (bytes: Uint8Array, entryPath: string): string => {
    try {
      const files = readZipArchive(bytes);
      const data = files[entryPath];
      if (!data) return '// Select a file entry from the archive list above to inspect its contents.';
      if (isFigKiwiStream(data)) {
        const decoded = decodeFigKiwiStream(data);
        const nodeChanges = Array.isArray(decoded.message.nodeChanges) ? decoded.message.nodeChanges : [];
        return (
          `// Decoded Native Figma fig-kiwi Binary Stream (${entryPath}, ${formatBytes(data.length)})\n` +
          `// Prelude: "${decoded.prelude}" | Version: ${decoded.version} | Kiwi Schema Types: ${decoded.schemaTypeCount} | NodeChanges: ${nodeChanges.length}\n\n` +
          JSON.stringify(
            {
              prelude: decoded.prelude,
              version: decoded.version,
              schemaTypeCount: decoded.schemaTypeCount,
              nodeChangeCount: nodeChanges.length,
              sampleNodes: nodeChanges.slice(0, 12)
            },
            null,
            2
          )
        );
      }
      if (/\.png$/i.test(entryPath)) {
        return `// Binary PNG Image (${entryPath}, ${formatBytes(data.length)})\n// PNG Signature: ${Array.from(data.slice(0, 8))
          .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
          .join(' ')}`;
      }
      const text = UTF8_DEC.decode(data);
      return text.length > 16000 ? `${text.slice(0, 16000)}\n\n… (${formatBytes(data.length)} total)` : text;
    } catch (err) {
      return `// Preview unavailable: ${err instanceof Error ? err.message : String(err)}`;
    }
  };

  const render = () => {
    const graph: SpecGraph = toRuntimeGraph(state);
    const source = exportScope === 'solution' ? state.solution : graph;
    const artifact = exportDesignFile(source, exportFormat, { mode: exportMode });
    const archiveEntries = artifact.archiveEntries || [];
    if (archiveEntries.length > 0 && (!selectedArchiveEntry || !archiveEntries.some((e) => e.path === selectedArchiveEntry))) {
      selectedArchiveEntry =
        archiveEntries.find((e) => e.path === 'canvas.fig' || e.path === 'document.json' || e.path.endsWith('.json'))?.path ||
        archiveEntries[0].path;
    }
    const previewContent =
      archiveEntries.length > 0
        ? renderArchiveEntryPreview(artifact.bytes, selectedArchiveEntry)
        : (artifact.text || '').slice(0, 16000);

    const activeFormatMeta = EXPORT_FORMATS.find((f) => f.id === exportFormat) || EXPORT_FORMATS[0];

    overlay.innerHTML = `
      <div class="ew-dialog">
        <div class="ew-header">
          <div class="ew-header-left">
            <span class="ew-header-ico">${renderIcon('palette', { size: 15 })}</span>
            <div>
              <h3 class="ew-title">Figma &amp; Sketch Design File Interop</h3>
              <p class="ew-subtitle">Full native binary read/write for Figma (.fig fig-kiwi &amp; REST JSON) and Sketch (.sketch v146)</p>
            </div>
          </div>
          <div class="ew-header-right">
            <div class="stage-mode-seg compact" role="tablist">
              <button type="button" class="stage-seg-btn ${activeTab === 'export' ? 'active' : ''}" data-di-tab="export" role="tab">Export (.fig / .sketch)</button>
              <button type="button" class="stage-seg-btn ${activeTab === 'import' ? 'active' : ''}" data-di-tab="import" role="tab">Import (.fig / .sketch)</button>
            </div>
            <button type="button" class="btn btn-icon btn-ghost" id="diCloseBtn" aria-label="Close">×</button>
          </div>
        </div>

        <div class="ew-mobile-tabs" role="tablist" aria-label="Design Interop view">
          <button type="button" class="ew-mobile-tab${mobilePane === 'list' ? ' active' : ''}" role="tab" aria-selected="${mobilePane === 'list'}" data-di-pane="list">${activeTab === 'export' ? `Formats (${EXPORT_FORMATS.length})` : 'Select / Paste File'}</button>
          <button type="button" class="ew-mobile-tab${mobilePane === 'preview' ? ' active' : ''}" role="tab" aria-selected="${mobilePane === 'preview'}" data-di-pane="preview">${activeTab === 'export' ? `Preview · ${escapeHtml(activeFormatMeta.ext)}` : 'Inspection Preview'}</button>
        </div>

        ${
          activeTab === 'export'
            ? `
        <div class="ew-body" data-mobile-pane="${mobilePane}">
          <div class="ew-left">
            <div class="ew-left-controls">
              <div style="display:flex;gap:6px;align-items:center;justify-content:space-between">
                <span class="ew-opt-lbl">Scope</span>
                <div class="stage-mode-seg compact">
                  <button type="button" class="stage-seg-btn ${exportScope === 'module' ? 'active' : ''}" data-di-scope="module">Module</button>
                  <button type="button" class="stage-seg-btn ${exportScope === 'solution' ? 'active' : ''}" data-di-scope="solution">Solution</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;justify-content:space-between">
                <span class="ew-opt-lbl">Mode</span>
                <div class="stage-mode-seg compact">
                  ${(['Light', 'Dark', 'Compact'] as const)
                    .map(
                      (m) =>
                        `<button type="button" class="stage-seg-btn ${exportMode === m ? 'active' : ''}" data-di-mode="${m}">${m}</button>`
                    )
                    .join('')}
                </div>
              </div>
            </div>
            <div class="ew-target-list scroller">
              <div class="ew-cat-head"><span>Design File Formats</span><span class="ew-cat-count">${EXPORT_FORMATS.length}</span></div>
              ${EXPORT_FORMATS.map(
                (f) => `
                <div class="ew-target-row ${f.id === exportFormat ? 'focused' : ''}" data-di-format="${f.id}">
                  <div class="ew-t-info" style="flex:1">
                    <div class="ew-t-name" style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                      <span>${escapeHtml(f.title)} <code style="font-size:10px;opacity:0.75">${escapeHtml(f.ext)}</code></span>
                      <span class="ew-foc-id">${escapeHtml(f.badge)}</span>
                    </div>
                    <div class="ew-t-sub">${escapeHtml(f.subtitle)}</div>
                  </div>
                </div>
              `
              ).join('')}
            </div>
          </div>

          <div class="ew-main">
            <div class="ew-config-head">
              <div>
                <div class="ew-foc-title">
                  <strong>${escapeHtml(activeFormatMeta.title)}</strong>
                  <span class="ew-foc-id">${escapeHtml(artifact.fileName)}</span>
                  <span class="ew-foc-id">${formatBytes(artifact.bytes.length)}</span>
                </div>
                <div class="ew-foc-sub">${escapeHtml(activeFormatMeta.subtitle)}</div>
              </div>
              <div class="ew-config-acts">
                <button type="button" class="btn btn-sm btn-primary" id="diDownloadTopBtn">${renderIcon('download', { size: 12 })} Download ${escapeHtml(activeFormatMeta.ext)}</button>
              </div>
            </div>

            <div class="ew-preview-section">
              ${
                archiveEntries.length > 0
                  ? `<div class="ew-file-tabs scroller">
                      ${archiveEntries
                        .map(
                          (e) =>
                            `<button type="button" class="ew-file-tab ${e.path === selectedArchiveEntry ? 'active' : ''}" data-di-entry="${escapeHtml(e.path)}">${escapeHtml(e.path)} <span style="opacity:0.65">(${formatBytes(e.uncompressedSize)})</span></button>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div class="ew-preview-code scroller">
                <pre class="ew-pre" style="padding:12px 14px;font-family:var(--font-mono);white-space:pre-wrap;word-break:break-word">${escapeHtml(previewContent)}</pre>
              </div>
            </div>
          </div>
        </div>

        <div class="ew-footer">
          <div class="ew-footer-info">
            <strong>${escapeHtml(artifact.fileName)}</strong> · ${formatBytes(artifact.bytes.length)}${
              archiveEntries.length ? ` · ${archiveEntries.length} archive entries` : ''
            }
          </div>
          <div class="ew-footer-actions">
            <button type="button" class="btn btn-sm btn-ghost" id="diCopyCliBtn">${renderIcon('console', { size: 12 })} Copy CLI Command</button>
            <button type="button" class="btn btn-sm btn-ghost" id="diAgentAuditBtn">${renderIcon('wandFix', { size: 12 })} Agent Parity Audit</button>
            <button type="button" class="btn btn-sm btn-primary" id="diDownloadMainBtn">${renderIcon('download', { size: 12 })} Download ${escapeHtml(artifact.fileName)}</button>
          </div>
        </div>
        `
            : `
        <div class="ew-body" data-mobile-pane="${mobilePane}">
          <div class="ew-left">
            <div class="ew-left-controls" style="gap:10px;padding:10px;overflow-y:auto;flex:1">
              <div id="diDropzone" style="border:1.5px dashed var(--border-strong);border-radius:8px;padding:16px 10px;text-align:center;cursor:pointer;background:var(--bg-surface)">
                <div style="font-size:12px;font-weight:700;margin-bottom:4px;color:var(--text-primary)">Drop .fig, .sketch, or .figma.json here</div>
                <div style="font-size:10.5px;color:var(--text-muted);margin-bottom:10px">Native Figma Kiwi binaries, Sketch v146 archives, REST JSON &amp; Clipboard</div>
                <button type="button" class="btn btn-sm btn-primary" id="diBrowseBtn">Browse Design File…</button>
                <input type="file" id="diFileInput" accept=".fig,.sketch,.json,.figma.json,.sketch.json,.html" hidden />
              </div>

              <div style="display:flex;gap:6px">
                <button type="button" class="btn btn-sm btn-ghost" style="flex:1" id="diRoundTripFigBtn">Test .fig Binary</button>
                <button type="button" class="btn btn-sm btn-ghost" style="flex:1" id="diRoundTripSketchBtn">Test .sketch Binary</button>
              </div>

              <div style="display:flex;flex-direction:column;gap:5px">
                <label for="diPasteInput" class="ew-opt-lbl">Or Paste Figma JSON / Clipboard / Sketch JSON</label>
                <textarea id="diPasteInput" class="input-ctrl" rows="6" placeholder='Paste Figma REST JSON, <!--(figma)...(/figma)-->, or Sketch JSON…' style="font-family:var(--font-mono);font-size:11px;resize:vertical"></textarea>
                <button type="button" class="btn btn-sm btn-ghost" id="diInspectPasteBtn">Inspect Pasted Payload</button>
              </div>
            </div>
          </div>

          <div class="ew-main">
            ${
              importError
                ? `<div style="padding:18px;color:var(--signal-danger);font-size:12.5px"><strong>Parse Error:</strong> ${escapeHtml(importError)}</div>`
                : importInspection
                  ? `
                <div class="ew-config-head">
                  <div>
                    <div class="ew-foc-title">
                      <strong>${escapeHtml(importInspection.document.documentName)}</strong>
                      <span class="ew-foc-id">${escapeHtml(formatDetectedBadge(importInspection.detectedFormat))}</span>
                    </div>
                    <div class="ew-foc-sub">${escapeHtml(importFileName)} · ${importInspection.pageSummaries.length} page(s) · ${importInspection.totalLayers} layer(s) · ${importInspection.document.variables.length} variable(s)/swatch(es)</div>
                  </div>
                </div>

                <div class="ew-options-grid">
                  <label class="ew-opt-field">
                    <span class="ew-opt-lbl">Page to Import</span>
                    <select class="select-ctrl ew-opt-sel" id="diImportPageSelect">
                      ${importInspection.pageSummaries
                        .map(
                          (p) =>
                            `<option value="${p.index}" ${p.index === importPageIndex ? 'selected' : ''}>${escapeHtml(p.name)} (${p.layerCount} layers)</option>`
                        )
                        .join('')}
                    </select>
                  </label>
                  <label class="ew-opt-field">
                    <span class="ew-opt-lbl">Import Destination</span>
                    <select class="select-ctrl ew-opt-sel" id="diImportDestSelect">
                      <option value="replace" ${importDestination === 'replace' ? 'selected' : ''}>Replace Active Module</option>
                      <option value="new_module" ${importDestination === 'new_module' ? 'selected' : ''}>Add as New Solution Module</option>
                      ${importInspection.pageSummaries.length > 1 ? `<option value="all_pages" ${importDestination === 'all_pages' ? 'selected' : ''}>Import All ${importInspection.pageSummaries.length} Pages as Modules</option>` : ''}
                    </select>
                  </label>
                  <label class="ew-opt-field" style="justify-content:flex-end">
                    <span class="ew-opt-lbl">Heuristics</span>
                    <span style="display:inline-flex;align-items:center;gap:6px;height:26px;font-size:11.5px;color:var(--text-primary)">
                      <input type="checkbox" id="diAutoFixCheck" class="ew-chk" ${importAutoFix ? 'checked' : ''} />
                      Auto-Fix 8pt Grid &amp; WCAG
                    </span>
                  </label>
                </div>

                <div class="ew-preview-section" style="padding:12px 14px;overflow-y:auto;background:var(--bg-surface)">
                  <div class="ew-opt-lbl" style="margin-bottom:8px">Parsed Pages &amp; Layer Tree Summary</div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-bottom:14px">
                    ${importInspection.pageSummaries
                      .map(
                        (p) => `
                        <div style="border:1px solid var(--border);border-radius:6px;padding:8px 10px;background:var(--bg-900)">
                          <div style="font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px;color:var(--text-primary)">
                            <span style="width:10px;height:10px;border-radius:3px;border:1px solid var(--border-strong);background:${escapeHtml(p.backgroundColor)}"></span>
                            <span>${escapeHtml(p.name)}</span>
                          </div>
                          <div style="font-size:11px;color:var(--text-muted);margin-top:3px">${p.layerCount} layer(s)</div>
                        </div>`
                      )
                      .join('')}
                  </div>
                  ${
                    importInspection.archiveEntries && importInspection.archiveEntries.length > 0
                      ? `<div class="ew-opt-lbl" style="margin-bottom:6px">Archive Contents (${importInspection.archiveEntries.length} files)</div>
                         <pre class="ew-pre" style="padding:10px 12px;border:1px solid var(--border);border-radius:6px;background:var(--bg-code);font-family:var(--font-mono);font-size:11px;overflow:auto">${escapeHtml(
                           importInspection.archiveEntries
                             .map((e) => `${e.path.padEnd(46)} ${formatBytes(e.uncompressedSize).padStart(9)} raw  (${formatBytes(e.compressedSize)} zip)`)
                             .join('\n')
                         )}</pre>`
                      : ''
                  }
                </div>
                `
                  : `<div style="padding:36px 24px;color:var(--text-muted);font-size:12.5px;text-align:center;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center">
                      <div style="font-weight:600;color:var(--text-primary);margin-bottom:6px">Ready to Import Figma or Sketch Design</div>
                      <div style="max-width:440px">Select a <code>.fig</code>, <code>.sketch</code>, or <code>.figma.json</code> file on the left, paste clipboard/JSON data, or click <strong>Test .fig Binary</strong> / <strong>Test .sketch Binary</strong> to inspect a full binary round-trip immediately.</div>
                    </div>`
            }
          </div>
        </div>

        <div class="ew-footer">
          <div class="ew-footer-info">
            ${
              importInspection
                ? `<strong>${escapeHtml(importInspection.document.documentName)}</strong> · ${importInspection.totalLayers} layer(s) ready for Lean 4 &amp; 44-target CodeGen`
                : 'Supports Figma .fig (Kiwi), Figma REST JSON, Figma Clipboard &amp; Sketch .sketch (v146)'
            }
          </div>
          <div class="ew-footer-actions">
            <button type="button" class="btn btn-sm btn-ghost" id="diCopyCliBtn">${renderIcon('console', { size: 12 })} Copy CLI Command</button>
            <button type="button" class="btn btn-sm btn-primary" id="diConfirmImportBtn" ${importInspection ? '' : 'disabled'}>${renderIcon('upload', { size: 12 })} Import into LeanUI</button>
          </div>
        </div>
        `
        }
      </div>
    `;

    // Wire common handlers
    overlay.querySelector('#diCloseBtn')?.addEventListener('click', close);
    overlay.querySelectorAll<HTMLButtonElement>('[data-di-pane]').forEach((b) => {
      b.onclick = () => {
        mobilePane = b.dataset.diPane === 'preview' ? 'preview' : 'list';
        render();
      };
    });
    overlay.querySelectorAll<HTMLButtonElement>('[data-di-tab]').forEach((b) => {
      b.onclick = () => {
        activeTab = b.dataset.diTab === 'import' ? 'import' : 'export';
        render();
      };
    });

    overlay.querySelector('#diCopyCliBtn')?.addEventListener('click', () => {
      const cmd = buildCliCommand();
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(cmd).catch(() => {});
      }
      showToast('Copied LeanUI CLI Figma/Sketch command');
    });

    if (activeTab === 'export') {
      overlay.querySelectorAll<HTMLButtonElement>('[data-di-scope]').forEach((b) => {
        b.onclick = () => {
          exportScope = b.dataset.diScope === 'solution' ? 'solution' : 'module';
          selectedArchiveEntry = '';
          render();
        };
      });
      overlay.querySelectorAll<HTMLButtonElement>('[data-di-mode]').forEach((b) => {
        b.onclick = () => {
          exportMode = b.dataset.diMode === 'Dark' ? 'Dark' : b.dataset.diMode === 'Compact' ? 'Compact' : 'Light';
          render();
        };
      });
      overlay.querySelectorAll<HTMLElement>('[data-di-format]').forEach((row) => {
        row.onclick = () => {
          exportFormat = row.dataset.diFormat as DesignExportFormat;
          selectedArchiveEntry = '';
          render();
        };
      });
      overlay.querySelectorAll<HTMLButtonElement>('[data-di-entry]').forEach((tab) => {
        tab.onclick = () => {
          selectedArchiveEntry = tab.dataset.diEntry || '';
          render();
        };
      });
      const triggerDownload = () => {
        downloadBytes(artifact.fileName, artifact.bytes, artifact.mimeType);
        showToast(`Exported ${artifact.fileName} (${formatBytes(artifact.bytes.length)})`);
      };
      overlay.querySelector('#diDownloadTopBtn')?.addEventListener('click', triggerDownload);
      overlay.querySelector('#diDownloadMainBtn')?.addEventListener('click', triggerDownload);
      overlay.querySelector('#diAgentAuditBtn')?.addEventListener('click', () => {
        const cmd = exportFormat.startsWith('sketch') ? '/sketch' : '/figma';
        close();
        interopCallbacks.studioCallbacks.openInlineAgent?.({
          initialPrompt: cmd,
          autoRun: true,
          source: 'design-interop'
        });
      });
    } else {
      const fileInput = overlay.querySelector<HTMLInputElement>('#diFileInput');
      const dropzone = overlay.querySelector<HTMLElement>('#diDropzone');
      const loadFile = (file: File) => {
        importFileName = file.name;
        void file.arrayBuffer().then((buf) => {
          importRawInput = new Uint8Array(buf);
          inspectCurrentImport();
          render();
        });
      };

      overlay.querySelector('#diBrowseBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput?.click();
      });
      dropzone?.addEventListener('click', () => fileInput?.click());
      dropzone?.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.style.borderColor = 'var(--signal-focus)';
      });
      dropzone?.addEventListener('dragleave', () => {
        dropzone.style.borderColor = 'var(--border-strong)';
      });
      dropzone?.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.style.borderColor = 'var(--border-strong)';
        const f = e.dataTransfer?.files?.[0];
        if (f) loadFile(f);
      });
      fileInput?.addEventListener('change', () => {
        const f = fileInput.files?.[0];
        if (f) loadFile(f);
      });

      overlay.querySelector('#diRoundTripFigBtn')?.addEventListener('click', () => {
        const art = exportDesignFile(graph, 'figma_fig', { mode: 'Light' });
        importFileName = art.fileName;
        importRawInput = art.bytes;
        inspectCurrentImport();
        render();
        showToast(`Generated & inspected live ${art.fileName} (${formatBytes(art.bytes.length)})`);
      });

      overlay.querySelector('#diRoundTripSketchBtn')?.addEventListener('click', () => {
        const art = exportDesignFile(graph, 'sketch', { mode: 'Light' });
        importFileName = art.fileName;
        importRawInput = art.bytes;
        inspectCurrentImport();
        render();
        showToast(`Generated & inspected live ${art.fileName} (${formatBytes(art.bytes.length)})`);
      });

      overlay.querySelector('#diInspectPasteBtn')?.addEventListener('click', () => {
        const raw = overlay.querySelector<HTMLTextAreaElement>('#diPasteInput')?.value || '';
        if (!raw.trim()) return;
        importFileName = raw.includes('<!--(figma)') ? 'pasted-clipboard.fig' : 'pasted-design.json';
        importRawInput = raw;
        inspectCurrentImport();
        render();
      });

      overlay.querySelector<HTMLSelectElement>('#diImportPageSelect')?.addEventListener('change', (e) => {
        importPageIndex = Number((e.target as HTMLSelectElement).value) || 0;
      });
      overlay.querySelector<HTMLSelectElement>('#diImportDestSelect')?.addEventListener('change', (e) => {
        const val = (e.target as HTMLSelectElement).value;
        importDestination = val === 'new_module' ? 'new_module' : val === 'all_pages' ? 'all_pages' : 'replace';
      });
      overlay.querySelector<HTMLInputElement>('#diAutoFixCheck')?.addEventListener('change', (e) => {
        importAutoFix = (e.target as HTMLInputElement).checked;
      });

      overlay.querySelector('#diConfirmImportBtn')?.addEventListener('click', () => {
        if (!importRawInput) return;
        try {
          const result = importDesignFile(importRawInput, {
            fileName: importFileName || 'imported-design',
            pageIndex: importPageIndex,
            autoFixHeuristics: importAutoFix
          });
          close();
          interopCallbacks.onLoadImportedGraph(result, importDestination);
        } catch (err) {
          importError = err instanceof Error ? err.message : String(err);
          render();
        }
      });
    }
  };

  document.body.appendChild(overlay);
  render();
}
