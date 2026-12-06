import {
  auditDesignHeuristics,
  exportDesignFile,
  exportGraphToFigmaBundle,
  projectGraphToDesignScene,
  type DesignArtboardViewNode,
  type DesignSystemBoardNode,
  type SpecGraph
} from '@leanui/core';
import { buildZipArchive } from '@leanui/codegen-common';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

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
    const tone = audit.score >= 90 ? '#34d399' : audit.score >= 75 ? '#fbbf24' : '#f87171';

    host.innerHTML = `
      <div style="border:1px solid #27272a;border-radius:8px;overflow:hidden;background:#111113;color:#e4e4e7;font-family:system-ui,-apple-system,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:8px 10px;background:#18181b;border-bottom:1px solid #27272a">
          <div style="min-width:0">
            <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(node.title || scene.pageName)}</div>
            <div style="font-size:10.5px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${bundle.stats.frames}f · ${bundle.stats.components}c · ${bundle.stats.variables}v · <span style="color:${tone};font-weight:700">${audit.score}/100</span></div>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0">
            ${onOpenDesignMode ? `<button type="button" data-da-open style="background:#f4f4f5;color:#09090b;border:none;border-radius:5px;padding:4px 8px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap">Edit</button>` : ''}
            <button type="button" data-da-menu style="background:#202024;color:#e4e4e7;border:1px solid #3f3f46;border-radius:5px;padding:4px 7px;font-size:11px;cursor:pointer;white-space:nowrap" title="Theme Mode &amp; Export Options">⋯</button>
          </div>
        </div>
        <div style="padding:8px;background:${esc(scene.backgroundColor)};overflow:auto;max-height:360px">
          <div style="width:100%;overflow:hidden">${bundle.designSvg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;border-radius:6px" ')}</div>
        </div>
      </div>
    `;

    host.querySelector('[data-da-open]')?.addEventListener('click', () => onOpenDesignMode?.());
    host.querySelector<HTMLButtonElement>('[data-da-menu]')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const btn = ev.currentTarget as HTMLButtonElement;
      openAnchoredToolbarMenu(
        btn,
        [
          { kind: 'heading', label: 'Variable Mode' },
          ...(['Light', 'Dark', 'Compact'] as const).map((m) => ({
            id: `da_m_${m}`,
            label: `${m} Mode`,
            checked: activeMode === m,
            onSelect: () => {
              activeMode = m;
              render();
            }
          })),
          { kind: 'separator' },
          { kind: 'heading', label: 'Export Design' },
          {
            id: 'da_figma_fig',
            icon: '◈',
            label: 'Figma Native Binary (.fig)',
            tone: 'accent',
            onSelect: () => {
              const art = exportDesignFile(graph, 'figma_fig', { mode: activeMode });
              downloadFile(art.fileName, art.bytes, art.mimeType);
            }
          },
          {
            id: 'da_sketch',
            icon: '◆',
            label: 'Sketch Native Archive (.sketch)',
            onSelect: () => {
              const art = exportDesignFile(graph, 'sketch', { mode: activeMode });
              downloadFile(art.fileName, art.bytes, art.mimeType);
            }
          },
          {
            id: 'da_figma_zip',
            icon: '📦',
            label: 'Figma Plugin ZIP',
            onSelect: () => {
              const zip = buildZipArchive({
                'manifest.json': bundle.figmaPluginManifest,
                'code.js': bundle.figmaPluginCode,
                [`${bundle.fileName}.figma.json`]: bundle.figmaDocumentJson,
                [`${bundle.fileName}.tokens.json`]: bundle.dtcgTokensJson,
                [`${bundle.fileName}.svg`]: bundle.designSvg
              });
              downloadFile(`${bundle.fileName}_figma_plugin.zip`, zip, 'application/zip');
            }
          },
          {
            id: 'da_figma_json',
            icon: '{}',
            label: 'Figma REST JSON',
            onSelect: () => downloadFile(`${bundle.fileName}.figma.json`, bundle.figmaDocumentJson, 'application/json')
          },
          {
            id: 'da_svg',
            icon: '◇',
            label: 'Vector SVG',
            onSelect: () => downloadFile(`${bundle.fileName}.svg`, bundle.designSvg, 'image/svg+xml')
          }
        ],
        'preview-artboard-menu'
      );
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
  const tone = audit.score >= 90 ? '#34d399' : audit.score >= 75 ? '#fbbf24' : '#f87171';

  host.innerHTML = `
    <div style="border:1px solid #27272a;border-radius:8px;overflow:hidden;background:#111113;color:#e4e4e7;font-family:system-ui,-apple-system,sans-serif">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#18181b;border-bottom:1px solid #27272a;gap:6px">
        <div style="min-width:0">
          <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(node.title || 'Design System Board')}</div>
          <div style="font-size:10.5px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Audit <strong style="color:${tone}">${audit.score}/100</strong> · Layout ${audit.metrics.autoLayoutRatioPct}% · WCAG ${audit.metrics.wcagPassRatioPct}%</div>
        </div>
        <button type="button" data-dsb-export style="background:#202024;color:#e4e4e7;border:1px solid #3f3f46;border-radius:5px;padding:4px 8px;font-size:11px;cursor:pointer;white-space:nowrap;flex-shrink:0">Export ▾</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px;padding:10px">
        <div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px 10px;min-width:0;overflow:hidden">
          <div style="font-size:10px;font-weight:700;color:#a1a1aa;margin-bottom:6px;letter-spacing:0.05em">DESIGN VARIABLES (${scene.variables.length})</div>
          ${scene.variables
            .map(
              (v) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;padding:5px 0;border-bottom:1px solid #27272a;min-width:0">
                <span style="display:flex;align-items:center;gap:6px;min-width:0;overflow:hidden">
                  ${v.varType === 'COLOR' ? `<span style="width:12px;height:12px;flex:0 0 12px;border-radius:3px;display:inline-block;background:${esc(v.lightValue)};border:1px solid #52525b"></span>` : '<span style="flex:0 0 12px;text-align:center;color:#a1a1aa">#</span>'}
                  <code style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(v.tokenName)}">${esc(v.tokenName)}</code>
                </span>
                <span style="color:#a1a1aa;font-family:ui-monospace,monospace;font-size:10px;white-space:nowrap;flex:0 0 auto" title="${esc(v.lightValue)} · ${esc(v.darkValue)}">${esc(v.lightValue)}</span>
              </div>`
            )
            .join('') || '<div style="font-size:11px;color:#71717a">No variables yet</div>'}
        </div>
        <div style="background:#18181b;border:1px solid #27272a;border-radius:6px;padding:8px 10px;min-width:0;overflow:hidden">
          <div style="font-size:10px;font-weight:700;color:#a1a1aa;margin-bottom:6px;letter-spacing:0.05em">MASTER COMPONENTS (${scene.components.length})</div>
          ${scene.components
            .map(
              (c) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;padding:5px 0;border-bottom:1px solid #27272a;min-width:0">
                <span style="color:#e4e4e7;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(c.name)}">❖ ${esc(c.name)}</span>
                <span style="color:#a1a1aa;font-family:ui-monospace,monospace;font-size:10px;white-space:nowrap;flex:0 0 auto">${c.width}×${c.height}</span>
              </div>`
            )
            .join('') || '<div style="font-size:11px;color:#71717a">No master components yet</div>'}
        </div>
      </div>
    </div>
  `;

  host.querySelector<HTMLButtonElement>('[data-dsb-export]')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    openAnchoredToolbarMenu(
      ev.currentTarget as HTMLButtonElement,
      [
        { kind: 'heading', label: 'Export Design System' },
        {
          id: 'dsb_zip',
          icon: '📦',
          label: 'Figma Plugin ZIP',
          tone: 'accent',
          onSelect: () => {
            const zip = buildZipArchive({
              'manifest.json': bundle.figmaPluginManifest,
              'code.js': bundle.figmaPluginCode,
              [`${bundle.fileName}.figma.json`]: bundle.figmaDocumentJson,
              [`${bundle.fileName}.tokens.json`]: bundle.dtcgTokensJson,
              [`${bundle.fileName}.svg`]: bundle.designSvg
            });
            downloadFile(`${bundle.fileName}_figma_plugin.zip`, zip, 'application/zip');
          }
        },
        {
          id: 'dsb_tokens',
          icon: '◈',
          label: 'W3C DTCG Tokens (.tokens.json)',
          onSelect: () => downloadFile(`${bundle.fileName}.tokens.json`, bundle.dtcgTokensJson, 'application/json')
        },
        {
          id: 'dsb_json',
          icon: '{}',
          label: 'Figma REST JSON (.figma.json)',
          onSelect: () => downloadFile(`${bundle.fileName}.figma.json`, bundle.figmaDocumentJson, 'application/json')
        }
      ],
      'preview-dsb-export'
    );
  });
}
