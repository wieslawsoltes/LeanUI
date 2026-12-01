import {
  auditDesignHeuristics,
  exportGraphToFigmaBundle,
  projectGraphToDesignScene,
  type DesignArtboardViewNode,
  type DesignSystemBoardNode,
  type SpecGraph
} from '@leanui/core';
import { buildZipArchive } from '@leanui/codegen-common';

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function downloadFile(name: string, content: string | Uint8Array, mime: string): void {
  const part: BlobPart = typeof content === 'string' ? content : new Uint8Array(content);
  const blob = new Blob([part], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountDesignArtboardWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: DesignArtboardViewNode,
  onOpenDesignMode?: () => void
): void {
  let activeMode: 'Light' | 'Dark' | 'Compact' = node.activeMode || 'Light';

  const render = () => {
    const scene = projectGraphToDesignScene(graph, activeMode);
    const audit = auditDesignHeuristics(graph, activeMode);
    const bundle = exportGraphToFigmaBundle(graph, activeMode);
    const tone = audit.score >= 90 ? '#10b981' : audit.score >= 75 ? '#f59e0b' : '#ef4444';

    host.innerHTML = `
      <div style="border:1px solid #334155;border-radius:12px;overflow:hidden;background:#0f172a;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;background:#111827;border-bottom:1px solid #1e293b;flex-wrap:wrap">
          <div>
            <strong style="font-size:13px">🎨 ${esc(node.title || scene.pageName)}</strong>
            <div style="font-size:11px;color:#94a3b8">${bundle.stats.frames} frames · ${bundle.stats.components} components · ${bundle.stats.variables} variables · <span style="color:${tone};font-weight:700">Score ${audit.score}/100 (${audit.grade})</span></div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <select data-da-mode style="background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:3px 6px;font-size:11px">
              ${(['Light', 'Dark', 'Compact'] as const)
                .map((m) => `<option value="${m}"${activeMode === m ? ' selected' : ''}>${m}</option>`)
                .join('')}
            </select>
            ${onOpenDesignMode ? `<button type="button" data-da-open style="background:#4f46e5;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer">🎨 Edit WYSIWYG</button>` : ''}
            <button type="button" data-da-figma style="background:#0ea5e9;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer">⬇ Figma Plugin</button>
            <button type="button" data-da-json style="background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">Figma JSON</button>
          </div>
        </div>
        <div style="padding:10px;background:${esc(scene.backgroundColor)};overflow:auto;max-height:360px">
          <div style="width:100%;overflow:hidden">${bundle.designSvg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;border-radius:8px" ')}</div>
        </div>
      </div>
    `;

    host.querySelector<HTMLSelectElement>('[data-da-mode]')?.addEventListener('change', (e) => {
      activeMode = (e.currentTarget as HTMLSelectElement).value as 'Light' | 'Dark' | 'Compact';
      render();
    });
    host.querySelector('[data-da-open]')?.addEventListener('click', () => onOpenDesignMode?.());
    host.querySelector('[data-da-figma]')?.addEventListener('click', () => {
      const zip = buildZipArchive({
        'manifest.json': bundle.figmaPluginManifest,
        'code.js': bundle.figmaPluginCode,
        [`${bundle.fileName}.figma.json`]: bundle.figmaDocumentJson,
        [`${bundle.fileName}.tokens.json`]: bundle.dtcgTokensJson,
        [`${bundle.fileName}.svg`]: bundle.designSvg
      });
      downloadFile(`${bundle.fileName}_figma_plugin.zip`, zip, 'application/zip');
    });
    host.querySelector('[data-da-json]')?.addEventListener('click', () => {
      downloadFile(`${bundle.fileName}.figma.json`, bundle.figmaDocumentJson, 'application/json');
    });
  };

  render();
}

export function mountDesignSystemBoardWorkbench(
  host: HTMLElement,
  graph: SpecGraph,
  node: DesignSystemBoardNode
): void {
  const scene = projectGraphToDesignScene(graph);
  const audit = auditDesignHeuristics(graph);
  const bundle = exportGraphToFigmaBundle(graph);
  const tone = audit.score >= 90 ? '#10b981' : audit.score >= 75 ? '#f59e0b' : '#ef4444';

  host.innerHTML = `
    <div style="border:1px solid #334155;border-radius:12px;overflow:hidden;background:#0f172a;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#111827;border-bottom:1px solid #1e293b;flex-wrap:wrap;gap:8px">
        <div>
          <strong style="font-size:13px">🧩 ${esc(node.title || 'Design System Spec Board')}</strong>
          <div style="font-size:11px;color:#94a3b8">Heuristic Audit: <strong style="color:${tone}">${audit.score}/100 (${audit.grade})</strong> · Auto-Layout ${audit.metrics.autoLayoutRatioPct}% · WCAG ${audit.metrics.wcagPassRatioPct}% · 8pt Grid ${audit.metrics.gridAlignedRatioPct}%</div>
        </div>
        <div style="display:flex;gap:6px">
          <button type="button" data-dsb-plugin style="background:#6366f1;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer">⬇ Figma Plugin ZIP</button>
          <button type="button" data-dsb-tokens style="background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">⬇ DTCG Tokens</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;padding:12px">
        <div style="background:#111827;border:1px solid #1e293b;border-radius:8px;padding:10px;min-width:0">
          <div style="font-size:10.5px;font-weight:800;color:#94a3b8;margin-bottom:6px;letter-spacing:0.05em">DESIGN VARIABLES (${scene.variables.length})</div>
          ${scene.variables
            .map(
              (v) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;padding:5px 0;border-bottom:1px solid #1e293b;min-width:0">
                <span style="display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden">
                  ${v.varType === 'COLOR' ? `<span style="width:12px;height:12px;flex:0 0 12px;border-radius:3px;display:inline-block;background:${esc(v.lightValue)};border:1px solid #475569"></span>` : '<span style="flex:0 0 12px;text-align:center">#</span>'}
                  <code style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(v.tokenName)}">${esc(v.tokenName)}</code>
                </span>
                <span style="color:#94a3b8;font-size:10px;white-space:nowrap;flex:0 0 auto">${esc(v.lightValue)} · ${esc(v.darkValue)}</span>
              </div>`
            )
            .join('') || '<div style="font-size:11px;color:#64748b">No variables yet</div>'}
        </div>
        <div style="background:#111827;border:1px solid #1e293b;border-radius:8px;padding:10px;min-width:0">
          <div style="font-size:10.5px;font-weight:800;color:#94a3b8;margin-bottom:6px;letter-spacing:0.05em">MASTER COMPONENTS (${scene.components.length})</div>
          ${scene.components
            .map(
              (c) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;padding:5px 0;border-bottom:1px solid #1e293b;min-width:0">
                <span style="color:#c084fc;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(c.name)}">❖ ${esc(c.name)}</span>
                <span style="color:#94a3b8;font-size:10px;white-space:nowrap;flex:0 0 auto">${c.width}×${c.height}</span>
              </div>`
            )
            .join('') || '<div style="font-size:11px;color:#64748b">No master components yet</div>'}
        </div>
      </div>
    </div>
  `;

  host.querySelector('[data-dsb-plugin]')?.addEventListener('click', () => {
    const zip = buildZipArchive({
      'manifest.json': bundle.figmaPluginManifest,
      'code.js': bundle.figmaPluginCode,
      [`${bundle.fileName}.figma.json`]: bundle.figmaDocumentJson,
      [`${bundle.fileName}.tokens.json`]: bundle.dtcgTokensJson,
      [`${bundle.fileName}.svg`]: bundle.designSvg
    });
    downloadFile(`${bundle.fileName}_figma_plugin.zip`, zip, 'application/zip');
  });
  host.querySelector('[data-dsb-tokens]')?.addEventListener('click', () => {
    downloadFile(`${bundle.fileName}.tokens.json`, bundle.dtcgTokensJson, 'application/json');
  });
}
