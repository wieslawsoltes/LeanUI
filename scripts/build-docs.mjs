#!/usr/bin/env node
/**
 * Zero-dependency static Documentation Site generator for LeanUI.
 * Compiles `docs/` into a user-friendly, progressively structured, searchable,
 * Light/Dark-synced HTML documentation portal (for GitHub Pages & Vite dev).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyLayoutMode,
  applyPreviewViewportPreset,
  clonePreset,
  createDefaultNode,
  createDefaultSolution
} from '../packages/core/dist/index.js';
import { renderDiagramSvg, simulateSampleTimeline } from '../packages/codegen/dist/index.js';
import { generateTutorialStepDiagrams } from './doc-tutorial-diagrams.mjs';
import { generateStudioGranularSnapshots } from './doc-studio-snapshots.mjs';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '..');
const docsSrcDir = join(repoRoot, 'docs');

/**
 * Progressive user-friendly curriculum order:
 * 1. Start Here -> 2. Step-by-Step Guides -> 3. Advanced Topics -> 4. Reference & Architecture
 */
const DOC_SECTIONS = [
  {
    id: 'start',
    title: 'Start Here',
    pages: [
      { file: 'README.md', slug: 'index', label: 'Overview & Feature Map' },
      { file: '01-getting-started.md', slug: '01-getting-started', label: 'Quick Start & Studio Tour' }
    ]
  },
  {
    id: 'guides',
    title: 'Step-by-Step Guides',
    pages: [
      { file: 'guide-studio-panels.md', slug: 'guide-studio-panels', label: 'Every Studio Panel & Interactions (12)' },
      { file: 'guide-drag-and-drop-wysiwyg.md', slug: 'guide-drag-and-drop-wysiwyg', label: 'Universal WYSIWYG Drag & Drop' },
      { file: 'guide-studio-modes.md', slug: 'guide-studio-modes', label: 'All 8 Stage Modes — Overview' },
      { file: 'guide-flow-mode.md', slug: 'guide-flow-mode', label: 'Tutorial · Flow Mode (5–10k Views)' },
      { file: 'guide-scratchpad-testing.md', slug: 'guide-scratchpad-testing', label: 'Tutorial · Scratchpad Testing' },
      { file: 'guide-multi-view-mode.md', slug: 'guide-multi-view-mode', label: 'Tutorial · Multi-View Board' },
      { file: 'guide-prototype-and-stages.md', slug: 'guide-prototype-and-stages', label: 'Tutorial · Prototype & Stages' },
      { file: 'guide-explode-and-3d-orbit.md', slug: 'guide-explode-and-3d-orbit', label: 'Tutorial · Explode & 3D Orbit' },
      { file: 'guide-di-ioc-domain-orm-mocking.md', slug: 'guide-di-ioc-domain-orm-mocking', label: 'Tutorial · DI, Domain, ORM & Mocks' },
      { file: 'guide-canvas-drawing-and-3d.md', slug: 'guide-canvas-drawing-and-3d', label: 'Tutorial · 2D Canvas, DrawingCtx & 3D WebGL' },
      { file: 'guide-rich-text-documents.md', slug: 'guide-rich-text-documents', label: 'Tutorial · Rich Text Documents & Export' },
      { file: 'guide-media-audio-video-dsp.md', slug: 'guide-media-audio-video-dsp', label: 'Tutorial · Audio & Video Media DSP' },
      { file: 'guide-office-ribbon-control.md', slug: 'guide-office-ribbon-control', label: 'Tutorial · Office Ribbon Control' },
      {
        file: '13-large-scale-architecture-and-scratchpad.md',
        slug: '13-large-scale-architecture-and-scratchpad',
        label: '10k+ Scale & Scratchpad Ref'
      },
      { file: 'guide-build-first-app.md', slug: 'guide-build-first-app', label: 'Tutorial 1: Build Verified App (Granular)' },
      { file: 'guide-build-task-app.md', slug: 'guide-build-task-app', label: 'Tutorial 2: Styled Task Tracker (Granular)' },
      { file: 'guide-data-and-queries.md', slug: 'guide-data-and-queries', label: 'Connect Real Data & Tables' },
      {
        file: '08-control-templates-and-visual-verification.md',
        slug: '08-control-templates-and-visual-verification',
        label: 'Control Templates & Design'
      },
      {
        file: '04-multi-view-stages-and-prototype.md',
        slug: '04-multi-view-stages-and-prototype',
        label: 'Multi-Screen Apps & Prototypes'
      },
      {
        file: '10-live-preview-nodes-cad-explode-and-3d-orbit.md',
        slug: '10-live-preview-nodes-cad-explode-and-3d-orbit',
        label: '3D CAD Explode & 3D Orbit'
      },
      {
        file: '05-debugger-timeline-and-ui-inspector.md',
        slug: '05-debugger-timeline-and-ui-inspector',
        label: 'Debug & Time-Travel Timeline'
      }
    ]
  },
  {
    id: 'advanced',
    title: 'Advanced Topics',
    pages: [
      {
        file: '03-formal-verification-and-proofs.md',
        slug: '03-formal-verification-and-proofs',
        label: 'Formal Verification & Lean 4'
      },
      { file: 'guide-agents-and-genui.md', slug: 'guide-agents-and-genui', label: 'AI Agents, GenUI & ACP v2' },
      { file: '06-docking-ide-and-themes.md', slug: '06-docking-ide-and-themes', label: 'Docking Workspace & Themes' }
    ]
  },
  {
    id: 'reference',
    title: 'Reference & Architecture',
    pages: [
      { file: '02-graph-editor-and-nodes.md', slug: '02-graph-editor-and-nodes', label: 'Node Catalog (80 Kinds)' },
      { file: '14-di-domain-orm-reference.md', slug: '14-di-domain-orm-reference', label: 'DI, Domain, ORM & Mock Ref' },
      { file: '15-graphics-2d-3d-reference.md', slug: '15-graphics-2d-3d-reference', label: '2D Canvas, DrawingCtx & 3D WebGL Ref' },
      { file: '16-rich-text-documents-reference.md', slug: '16-rich-text-documents-reference', label: 'Rich Text Documents & Export Ref' },
      { file: '17-media-audio-video-dsp-reference.md', slug: '17-media-audio-video-dsp-reference', label: 'Audio & Video Media DSP Ref' },
      { file: '18-office-ribbon-control-reference.md', slug: '18-office-ribbon-control-reference', label: 'Office Ribbon Control Ref' },
      { file: '07-codegen-cli-and-mcp.md', slug: '07-codegen-cli-and-mcp', label: 'CodeGen, CLI, MCP & ACP v2' },
      {
        file: '09-architecture-and-agent-guidelines.md',
        slug: '09-architecture-and-agent-guidelines',
        label: 'Architecture & Guidelines'
      }
    ]
  }
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text) {
  return String(text)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function rewriteHref(rawHref) {
  const href = rawHref.trim();
  if (/^(https?:|mailto:|#)/i.test(href)) return href;
  const [pathPart, hashPart] = href.split('#');
  let target = pathPart;
  if (target === './README.md' || target === 'README.md') {
    target = './index.html';
  } else if (target.endsWith('.md')) {
    target = target.replace(/\.md$/, '.html');
  }
  return hashPart ? `${target}#${hashPart}` : target;
}

function renderInline(md) {
  const codeTokens = [];
  let text = md.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const href = rewriteHref(url);
    const isExt = /^https?:\/\//i.test(href);
    const extra = isExt ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${escapeHtml(href)}"${extra}>${label}</a>`;
  });

  text = text.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => {
    return `${pre}<a href="${url}" target="_blank" rel="noopener">${url}</a>`;
  });

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  return text;
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += trimmed[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const headings = [];
  const usedSlugs = new Map();
  let hasMermaid = false;

  const nextSlug = (rawText) => {
    const base = slugify(rawText) || 'section';
    const count = usedSlugs.get(base) || 0;
    usedSlugs.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const diagMatch = line.trim().match(/^<!--\s*diagram:\s*([a-z0-9_-]+)(?:\s*\|\s*(.+?))?\s*-->$/i);
    if (diagMatch) {
      const id = diagMatch[1];
      const caption = (diagMatch[2] || id).trim();
      html.push(
        `<figure class="doc-diagram" data-diagram-id="${escapeHtml(id)}">
          <div class="doc-diagram-bar">
            <span class="doc-diagram-tag">LIVE GENERATED SVG · AUTO-UPDATED ON BUILD</span>
            <div class="doc-diagram-acts">
              <button type="button" class="copy-code-btn" data-zoom-diagram="${escapeHtml(id)}" data-zoom-caption="${escapeHtml(caption)}">⤢ Zoom</button>
              <a class="copy-code-btn doc-diagram-open" href="./assets/diagrams/${escapeHtml(id)}.svg" target="_blank" rel="noopener">Open SVG ↗</a>
            </div>
          </div>
          <div class="doc-diagram-stage" data-zoom-diagram="${escapeHtml(id)}" data-zoom-caption="${escapeHtml(caption)}" title="Click to enlarge diagram">
            <img class="doc-diagram-img diagram-light" src="./assets/diagrams/${escapeHtml(id)}.svg" alt="${escapeHtml(caption)}" loading="lazy" />
            <img class="doc-diagram-img diagram-dark" src="./assets/diagrams/${escapeHtml(id)}-dark.svg" alt="${escapeHtml(caption)}" loading="lazy" />
          </div>
          <figcaption class="doc-diagram-cap">${renderInline(caption)}</figcaption>
        </figure>`
      );
      i++;
      continue;
    }

    const fenceMatch = line.match(/^```(\S*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      const rawCode = codeLines.join('\n');
      if (lang.toLowerCase() === 'mermaid') {
        hasMermaid = true;
        html.push(
          `<div class="mermaid-wrap"><div class="mermaid-bar"><span class="mermaid-lang">Mermaid Diagram</span><button type="button" class="copy-code-btn" data-copy-mermaid>Copy Source</button></div><div class="mermaid-stage" data-mermaid-src="${escapeHtml(rawCode)}"><pre class="mermaid">${escapeHtml(rawCode)}</pre></div></div>`
        );
      } else {
        html.push(
          `<div class="code-wrap"><div class="code-bar"><span class="code-lang">${escapeHtml(lang)}</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code class="lang-${escapeHtml(lang)}">${escapeHtml(rawCode)}</code></pre></div>`
        );
      }
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      html.push('<hr />');
      i++;
      continue;
    }

    const hMatch = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].trim();
      const id = nextSlug(rawTitle);
      if (level === 2 || level === 3) {
        headings.push({
          level,
          id,
          text: rawTitle.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1')
        });
      }
      html.push(
        `<h${level} id="${id}">${renderInline(rawTitle)}<a class="h-anchor" href="#${id}" aria-label="Link to section">#</a></h${level}>`
      );
      i++;
      continue;
    }

    if (line.trimStart().startsWith('>')) {
      const qLines = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const innerRes = renderMarkdown(qLines.join('\n'));
      if (innerRes.hasMermaid) hasMermaid = true;
      html.push(`<blockquote class="doc-callout">${innerRes.html}</blockquote>`);
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const sepCells = splitTableRow(lines[i + 1]);
      const aligns = sepCells.map((c) => {
        if (c.startsWith(':') && c.endsWith(':')) return 'center';
        if (c.endsWith(':')) return 'right';
        return 'left';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const thHtml = headers
        .map((h, idx) => `<th style="text-align:${aligns[idx] || 'left'}">${renderInline(h)}</th>`)
        .join('');
      const trHtml = rows
        .map(
          (r) =>
            `<tr>${headers
              .map((_, idx) => `<td style="text-align:${aligns[idx] || 'left'}">${renderInline(r[idx] ?? '')}</td>`)
              .join('')}</tr>`
        )
        .join('');
      html.push(`<div class="table-wrap"><table><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table></div>`);
      continue;
    }

    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        const curLine = lines[i];
        const indent = curLine.match(/^(\s*)/)[1].length;
        const content = curLine.replace(/^\s*([-*+]|\d+\.)\s+/, '');
        i++;
        const subItems = [];
        let extraHtml = '';
        while (i < lines.length && lines[i].trim()) {
          const nextIndent = lines[i].match(/^(\s*)/)[1].length;
          if (nextIndent > indent && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
            subItems.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, ''));
            i++;
          } else if (nextIndent >= indent + 2 && lines[i].trim().startsWith('```')) {
            const lang = lines[i].trim().slice(3) || 'text';
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
              codeLines.push(lines[i].replace(new RegExp(`^\\s{0,${nextIndent}}`), ''));
              i++;
            }
            i++;
            extraHtml += `<div class="code-wrap"><div class="code-bar"><span class="code-lang">${escapeHtml(lang)}</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre></div>`;
          } else if (nextIndent >= indent + 2 && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
            extraHtml += ` ${renderInline(lines[i].trim())}`;
            i++;
          } else {
            break;
          }
        }
        const subHtml = subItems.length
          ? `<ul>${subItems.map((s) => `<li>${renderInline(s)}</li>`).join('')}</ul>`
          : '';
        items.push(`<li>${renderInline(content)}${extraHtml}${subHtml}</li>`);
      }
      html.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('```') &&
      !lines[i].startsWith('#') &&
      !lines[i].trimStart().startsWith('>') &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim()) &&
      !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${renderInline(pLines.join(' '))}</p>`);
  }

  return { html: html.join('\n'), headings, hasMermaid };
}

const HOME_QUICKSTART_CARDS = `
<div class="hero-cards">
  <a class="hero-card" href="./guide-build-first-app.html">
    <span class="hero-card-kicker">5-Min Tutorial</span>
    <strong>Build Your First Verified App</strong>
    <span>Create state, actions, Lean 4 invariants, live UI, and export HTML &amp; React step by step.</span>
  </a>
  <a class="hero-card" href="./10-live-preview-nodes-cad-explode-and-3d-orbit.html">
    <span class="hero-card-kicker">2D &amp; 3D Visuals</span>
    <strong>Live Previews, CAD Explode &amp; 3D Orbit</strong>
    <span>Embed live previews on canvas, explode layers in 3D, and navigate with the ViewCube &amp; 3DFORBIT ring.</span>
  </a>
  <a class="hero-card" href="./guide-agents-and-genui.html">
    <span class="hero-card-kicker">AI &amp; GenUI</span>
    <strong>Build Faster with AI Agents &amp; ACP v2</strong>
    <span>Use /commands, @mentions, 16 interactive GenUI widgets, and Gemini, Codex, Claude or ACP v2.</span>
  </a>
  <a class="hero-card" href="./02-graph-editor-and-nodes.html">
    <span class="hero-card-kicker">Reference</span>
    <strong>Browse All 75 Typed Node Kinds</strong>
    <span>Complete port-by-port reference for Lean 4 proofs, ViewModels, Data Sources, Templates &amp; 36 UI controls.</span>
  </a>
</div>`;

const DOCS_CSS = `:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --bg-subtle: #f8fafc;
  --surface: #ffffff;
  --surface-alt: #f1f5f9;
  --border: #e2e8f0;
  --border-strong: #cbd5e1;
  --text: #0f172a;
  --text-2: #334155;
  --muted: #64748b;
  --accent: #0284c7;
  --accent-soft: rgba(2, 132, 199, 0.09);
  --code-bg: #0f172a;
  --code-fg: #e2e8f0;
  --inline-code-bg: #f1f5f9;
  --inline-code-fg: #0f172a;
}
:root[data-theme="dark"] {
  --bg: #0d1016;
  --bg-subtle: #11151d;
  --surface: #131822;
  --surface-alt: #1b2230;
  --border: #232b3a;
  --border-strong: #334155;
  --text: #f8fafc;
  --text-2: #cbd5e1;
  --muted: #94a3b8;
  --accent: #38bdf8;
  --accent-soft: rgba(56, 189, 248, 0.13);
  --code-bg: #080b10;
  --code-fg: #e2e8f0;
  --inline-code-bg: #1c2331;
  --inline-code-fg: #7dd3fc;
}
* { box-sizing: border-box; }
html, body {
  margin: 0; padding: 0;
  background: var(--bg); color: var(--text);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 15px; line-height: 1.7;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

.topbar {
  position: sticky; top: 0; z-index: 40; height: 56px;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 0 20px; background: color-mix(in srgb, var(--surface) 90%, transparent);
  backdrop-filter: blur(10px); border-bottom: 1px solid var(--border);
}
.topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 800; font-size: 15px; color: var(--text); letter-spacing: -0.01em; }
.brand:hover { text-decoration: none; }
.brand-badge { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
.topbar-right { display: flex; align-items: center; gap: 8px; }
.btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px;
  border: 1px solid var(--border-strong); background: var(--surface); color: var(--text);
  font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none; transition: background-color 0.12s ease, border-color 0.12s ease;
}
.btn:hover { background: var(--surface-alt); text-decoration: none; }
.btn-primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn-primary:hover { filter: brightness(1.08); background: var(--accent); color: #fff; }
.menu-btn { display: none; }

.layout { display: grid; grid-template-columns: 276px minmax(0, 1fr) 224px; max-width: 1440px; margin: 0 auto; min-height: calc(100vh - 56px); }

.sidebar {
  position: sticky; top: 56px; height: calc(100vh - 56px); overflow-y: auto;
  padding: 18px 14px 32px; border-right: 1px solid var(--border); background: var(--bg-subtle);
}
.search-input {
  width: 100%; padding: 8px 11px; border-radius: 8px; border: 1px solid var(--border-strong);
  background: var(--surface); color: var(--text); font-size: 13px; margin-bottom: 14px;
}
.search-input:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
.nav-group { margin-bottom: 16px; }
.nav-section-lbl {
  font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em;
  color: var(--muted); padding: 4px 10px 6px;
}
.nav-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.nav-link {
  display: block; padding: 7px 10px; border-radius: 7px;
  color: var(--text-2); font-size: 13.5px; font-weight: 500; line-height: 1.35;
  transition: background-color 0.1s ease, color 0.1s ease;
}
.nav-link:hover { background: var(--surface-alt); color: var(--text); text-decoration: none; }
.nav-link.active { background: var(--accent-soft); color: var(--accent); font-weight: 700; }

.search-results { display: none; flex-direction: column; gap: 5px; margin-bottom: 16px; }
.search-results.open { display: flex; }
.sr-item { display: flex; flex-direction: column; padding: 7px 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); font-size: 12.5px; color: var(--text); }
.sr-item:hover { border-color: var(--accent); text-decoration: none; }
.sr-sub { font-size: 11px; color: var(--muted); }

.content { padding: 34px 48px 80px; min-width: 0; }
.article { max-width: 780px; margin: 0 auto; }
.breadcrumb {
  display: inline-flex; align-items: center; gap: 6px;
  font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
  color: var(--accent); margin-bottom: 10px;
}
.article h1 { font-size: 32px; line-height: 1.2; margin: 0 0 18px; letter-spacing: -0.025em; }
.article h2 { font-size: 21px; margin: 38px 0 12px; padding-bottom: 8px; border-bottom: 1px solid var(--border); scroll-margin-top: 76px; letter-spacing: -0.015em; }
.article h3 { font-size: 16.5px; margin: 26px 0 8px; scroll-margin-top: 76px; }
.article h4 { font-size: 14.5px; margin: 20px 0 6px; scroll-margin-top: 76px; }
.h-anchor { margin-left: 8px; font-weight: 400; opacity: 0; color: var(--muted); }
h1:hover .h-anchor, h2:hover .h-anchor, h3:hover .h-anchor, h4:hover .h-anchor { opacity: 1; }
.article p { margin: 0 0 15px; color: var(--text-2); }
.article ul, .article ol { margin: 0 0 16px; padding-left: 22px; color: var(--text-2); }
.article li { margin-bottom: 6px; }
.article strong { color: var(--text); }
.article hr { border: none; border-top: 1px solid var(--border); margin: 30px 0; }
.article code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.86em;
  padding: 2px 6px; border-radius: 5px; background: var(--inline-code-bg); color: var(--inline-code-fg);
}

.hero-cards {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 22px 0 28px;
}
.hero-card {
  display: flex; flex-direction: column; gap: 5px; padding: 15px 16px; border-radius: 11px;
  border: 1px solid var(--border); background: var(--bg-subtle); color: var(--text-2);
  transition: border-color 0.14s ease, transform 0.14s ease, box-shadow 0.14s ease;
}
.hero-card:hover { border-color: var(--accent); transform: translateY(-1px); box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08); text-decoration: none; }
.hero-card-kicker { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--accent); }
.hero-card strong { font-size: 14.5px; color: var(--text); line-height: 1.3; }
.hero-card span:last-child { font-size: 12.5px; line-height: 1.45; color: var(--muted); }

.code-wrap { margin: 16px 0 20px; border-radius: 10px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--code-bg); }
.code-bar { display: flex; align-items: center; justify-content: space-between; padding: 6px 13px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08); }
.code-lang { font-family: ui-monospace, monospace; font-size: 11px; color: #94a3b8; text-transform: uppercase; }
.copy-code-btn { border: 1px solid rgba(255,255,255,0.16); background: transparent; color: #cbd5e1; border-radius: 5px; padding: 2px 9px; font-size: 11px; cursor: pointer; }
.copy-code-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }
.code-wrap pre { margin: 0; padding: 14px 16px; overflow-x: auto; font-size: 13px; line-height: 1.55; color: var(--code-fg); }
.code-wrap pre code { background: transparent; color: inherit; padding: 0; font-size: inherit; }

.mermaid-wrap { margin: 18px 0 24px; border-radius: 12px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--surface); box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06); }
.mermaid-bar { display: flex; align-items: center; justify-content: space-between; padding: 7px 14px; background: var(--bg-subtle); border-bottom: 1px solid var(--border); }
.mermaid-lang { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
.mermaid-wrap .copy-code-btn { border-color: var(--border-strong); color: var(--text-2); }
.mermaid-wrap .copy-code-btn:hover { background: var(--surface-alt); color: var(--text); }
.mermaid-stage { padding: 18px 14px; overflow-x: auto; display: flex; justify-content: center; align-items: center; min-height: 120px; }
.mermaid-stage svg { max-width: 100%; height: auto !important; display: block; }
.mermaid-stage pre.mermaid { margin: 0; font-size: 12px; color: var(--text-2); white-space: pre-wrap; }

/* Auto-Generated Live Annotated Documentation SVG Figures */
.doc-diagram { margin: 20px 0 26px; border-radius: 12px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--surface); box-shadow: 0 3px 14px rgba(15, 23, 42, 0.08); }
.doc-diagram-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 13px; background: var(--bg-subtle); border-bottom: 1px solid var(--border); flex-wrap: wrap; }
.doc-diagram-tag { font-family: ui-monospace, monospace; font-size: 10.5px; font-weight: 700; color: var(--accent); letter-spacing: 0.04em; }
.doc-diagram-acts { display: inline-flex; align-items: center; gap: 6px; }
.doc-diagram .copy-code-btn { border-color: var(--border-strong); color: var(--text-2); text-decoration: none; }
.doc-diagram .copy-code-btn:hover { background: var(--surface-alt); color: var(--text); text-decoration: none; }
.doc-diagram-stage { padding: 12px; background: var(--bg); cursor: zoom-in; display: flex; justify-content: center; }
.doc-diagram-img { display: block; width: 100%; height: auto; border-radius: 6px; }
:root[data-theme="dark"] .doc-diagram-img.diagram-light { display: none; }
:root:not([data-theme="dark"]) .doc-diagram-img.diagram-dark { display: none; }
.doc-diagram-cap { padding: 9px 14px; font-size: 12.5px; color: var(--text-2); border-top: 1px solid var(--border); background: var(--bg-subtle); }

.diagram-lightbox { margin: auto; padding: 0; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--surface); color: var(--text); max-width: 96vw; max-height: 94vh; width: min(1280px, 96vw); box-shadow: 0 24px 64px rgba(0, 0, 0, 0.48); overflow: hidden; }
.diagram-lightbox::backdrop { background: rgba(2, 6, 23, 0.72); backdrop-filter: blur(3px); }
.diagram-lightbox[open] { display: flex; flex-direction: column; }
.diagram-lb-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: var(--bg-subtle); border-bottom: 1px solid var(--border); font-size: 13px; font-weight: 600; }
.diagram-lb-body { flex: 1; min-height: 0; overflow: auto; padding: 14px; background: var(--bg); text-align: center; }
.diagram-lb-body img { max-width: 100%; height: auto; display: inline-block; border-radius: 6px; }

.doc-callout { margin: 18px 0; padding: 14px 18px; border-left: 3.5px solid var(--accent); border-radius: 0 10px 10px 0; background: var(--accent-soft); }
.doc-callout p:last-child, .doc-callout ul:last-child { margin-bottom: 0; }

.table-wrap { width: 100%; overflow-x: auto; margin: 16px 0 22px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
th, td { padding: 10px 13px; border-bottom: 1px solid var(--border); vertical-align: top; }
th { background: var(--bg-subtle); font-weight: 700; color: var(--text); white-space: nowrap; }
tr:last-child td { border-bottom: none; }

.pager { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 44px; padding-top: 24px; border-top: 1px solid var(--border); }
.pager-card { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg-subtle); }
.pager-card:hover { border-color: var(--accent); text-decoration: none; }
.pager-card.next { text-align: right; }
.pager-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
.pager-title { font-size: 14px; font-weight: 700; color: var(--accent); }

.toc { position: sticky; top: 56px; height: calc(100vh - 56px); overflow-y: auto; padding: 26px 16px; }
.toc-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin-bottom: 10px; }
.toc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; border-left: 1px solid var(--border); padding-left: 12px; }
.toc-link { display: block; font-size: 12.5px; color: var(--muted); line-height: 1.4; padding: 2px 0; }
.toc-link.lvl-3 { padding-left: 10px; font-size: 12px; }
.toc-link:hover { color: var(--accent); text-decoration: none; }

@media (max-width: 1160px) {
  .layout { grid-template-columns: 256px minmax(0, 1fr); }
  .toc { display: none; }
}
@media (max-width: 820px) {
  .menu-btn { display: inline-flex; }
  .layout { grid-template-columns: 1fr; }
  .sidebar { display: none; position: fixed; left: 0; top: 56px; bottom: 0; width: 286px; z-index: 50; box-shadow: 0 12px 32px rgba(0,0,0,0.3); }
  .sidebar.open { display: block; }
  .content { padding: 22px 18px 60px; }
  .hero-cards { grid-template-columns: 1fr; }
  .pager { grid-template-columns: 1fr; }
}
`;

function generateDocDiagrams(outDir) {
  const diagDir = join(outDir, 'assets', 'diagrams');
  mkdirSync(diagDir, { recursive: true });
  const sln = createDefaultSolution();

  // 1. BoundedCounter Annotated Overview (Clean & Live State)
  const counter = clonePreset('counter');
  applyLayoutMode(counter.nodes, counter.edges, 'layered');

  // 2. BoundedCounter + Embedded Resizable Live App Preview Node
  const counterWithPreview = clonePreset('counter');
  applyLayoutMode(counterWithPreview.nodes, counterWithPreview.edges, 'layered');
  const maxRight = Math.max(...counterWithPreview.nodes.map((n) => n.x)) + 260;
  const apNode = createDefaultNode('app_preview', 1, maxRight, 40);
  if (apNode.kind === 'app_preview') {
    applyPreviewViewportPreset(apNode, 'mobile');
    apNode.previewWidth = 340;
    apNode.previewHeight = 250;
    apNode.width = 340;
    apNode.height = 360;
  }
  counterWithPreview.nodes.push(apNode);

  // 3. Access CRM Relational DB & Query Pipeline
  const crm = clonePreset('access_crm');
  applyLayoutMode(crm.nodes, crm.edges, 'layered');

  // 4. Templated Design Studio
  const tplKit = clonePreset('templated_kit');
  applyLayoutMode(tplKit.nodes, tplKit.edges, 'layered');

  // 5. Verified Design Portal (CAD Explode)
  const designPortal = clonePreset('design_system');

  const specs = [
    {
      id: 'overview-bounded-counter',
      graph: counter,
      opts: {
        mode: 'graph',
        stateCapture: 'current',
        runtimeState: { count: 4, maxLimit: 10 },
        showRuntimeValues: true,
        title: 'BoundedCounter — Live Verified Spec Graph',
        subtitle: 'Every node compiles simultaneously to Lean 4 proofs, standalone HTML & React TSX',
        verificationSummary: '✓ Lean 4 Proved · 0 Errors',
        annotations: [
          { badge: '1', nodeId: 'st_count', title: 'Typed State Field', description: 'count : Nat initialized to 0 (shown live at count = 4).', color: '#2563eb' },
          { badge: '2', nodeId: 'act_inc', title: 'Pure Action Reducer', description: 'Bounded transition Math.min(maxLimit, count + 1) → Lean 4 def update.', color: '#d97706' },
          { badge: '3', nodeId: 'cmp_limit', title: 'Derived Computed Guard', description: 'atLimit : Bool automatically disables the button when count >= maxLimit.', color: '#7c3aed' },
          { badge: '4', nodeId: 'inv_bounds', title: 'Formal Lean 4 Invariant', description: 'count <= maxLimit machine-checked on initState and every action.', color: '#059669' },
          { badge: '5', nodeId: 'vw_inc_btn', title: 'Bound Reactive View', description: 'Button wires disabled ← atLimit and onClick → Increment.', color: '#0d9488' }
        ]
      }
    },
    {
      id: 'guide-first-app-live-timeline',
      graph: counter,
      opts: {
        mode: 'timeline',
        stateCapture: 'timeline',
        timelineFrames: simulateSampleTimeline(counter, 4),
        title: 'BoundedCounter — State & Invariant Timeline Storyboard',
        subtitle: 'Live recorded state transitions with automatic before → after diffs & invariant proof checks',
        annotations: [
          { badge: '1', title: 'Deterministic Steps (#0..#3)', description: 'Each action produces a pure immutable state snapshot and live UI preview.', color: '#2563eb' },
          { badge: '2', title: 'Exact State Diffs', description: 'Highlights mutated fields (e.g. count: 0 → 1 → 2) between frames.', color: '#0284c7' },
          { badge: '3', title: 'Continuous Invariant Proof', description: 'Verifies withinBounds holds at every step — ready to export as Playwright/Node tests.', color: '#059669' }
        ]
      }
    },
    {
      id: 'guide-data-queries-crm',
      graph: crm,
      opts: {
        mode: 'graph',
        stateCapture: 'clean',
        title: 'AccessOrderDatabase — Relational Tables, Foreign Keys & JOIN Query',
        subtitle: 'Formally verified schema, referential integrity (DATA001–DATA005) & live table bindings',
        autoAnnotate: true
      }
    },
    {
      id: 'guide-control-templates',
      graph: tplKit,
      opts: {
        mode: 'graph',
        stateCapture: 'clean',
        title: 'TemplatedDesignStudio — Resource Dictionaries & ControlTemplates',
        subtitle: 'Reusable Avalonia/WPF-style templates with {res:...} theme tokens & ContentPresenter slots',
        autoAnnotate: true
      }
    },
    {
      id: 'guide-multi-screen-appflow',
      graph: counter,
      opts: {
        mode: 'appflow',
        stateCapture: 'clean',
        solution: sln,
        title: 'Enterprise SaaS Suite — Macro App Flow Architecture',
        subtitle: 'Multi-project Solution connecting Views, ViewModels, Data Sources & Workflows',
        annotations: [
          { badge: '1', title: 'Verified Modules', description: 'Each card represents a full module with independent Lean 4 proofs and live runtime.', color: '#2563eb' },
          { badge: '2', title: 'Cross-Module Workflows', description: 'Colored wires link navigation routes, shared state_sync, and cross-module events.', color: '#06b6d4' },
          { badge: '3', title: 'Connected Prototype Export', description: 'Compile the entire multi-screen Solution into one interactive HTML prototype.', color: '#059669' }
        ]
      }
    },
    {
      id: 'guide-cad-explode-3d',
      graph: designPortal,
      opts: {
        mode: 'explode',
        stateCapture: 'clean',
        title: 'VerifiedDesignPortal — CAD 4-Plane Exploded Assembly',
        subtitle: 'Front-based 3D inspection separating State/Proofs (L0), Logic (L1), Design (L2) & Live UI (L3)',
        annotations: [
          { badge: '1', title: 'L0 · State & Proofs', description: 'Core data models and Lean 4 invariants anchored on the base architectural plane.', color: '#3b82f6' },
          { badge: '2', title: 'L1 & L2 · Logic & Design', description: 'Pure actions, computeds, WCAG StyleTokens, and i18n Resource Dictionaries.', color: '#d946ef' },
          { badge: '3', title: 'L3 · Live UI Parts & ViewCube', description: 'Interactive UI controls with glowing cross-plane signal beams & 360° AutoCAD ViewCube.', color: '#06b6d4' }
        ]
      }
    },
    {
      id: 'guide-orbit-3d-timeline',
      graph: counter,
      opts: {
        mode: 'orbit3d',
        stateCapture: 'timeline',
        timelineFrames: simulateSampleTimeline(counter, 4),
        title: 'BoundedCounter — 3D Isometric Orbit Timeline Stack',
        subtitle: 'Stacked state frames in 3D space with animated Action & State-Diff flow arcs',
        annotations: [
          { badge: '1', title: 'Stacked 3D State Frames', description: 'Every dispatched action appends a live UI & state frame along the timeline axis.', color: '#2563eb' },
          { badge: '2', title: 'State-Mutation Flow Arcs', description: 'Curved amber/cyan arcs highlight the exact state changes between consecutive frames.', color: '#d97706' },
          { badge: '3', title: '360° Orbit & Ribbon/Stack', description: 'Inspect from any angle with 3DFORBIT ring, ViewCube, or click any slab to time-travel.', color: '#059669' }
        ]
      }
    },
    {
      id: 'guide-node-resizing-preview',
      graph: counterWithPreview,
      opts: {
        mode: 'graph',
        stateCapture: 'current',
        runtimeState: { count: 6, maxLimit: 10 },
        showRuntimeValues: true,
        showResizeHandles: true,
        selectedNodeIds: [apNode.id],
        title: 'Universal 8-Handle Node Resizing & Embedded Live App Preview',
        subtitle: 'Drag any edge/corner handle, double-click to fit content, or snap to Mob/Tab/Desk/Wide presets',
        annotations: [
          { badge: '1', nodeId: apNode.id, title: 'Resizable Live App Preview', description: 'Drag 8 handles (up to 1400×1000), switch Reflow vs Scale, or click Mob/Tab/Desk/Wide.', color: '#0ea5e9' },
          { badge: '2', nodeId: 'st_count', title: 'Live Value & Smart Guides', description: 'Magnetic cyan alignment lines & magenta =W/=H equal-size brackets snap nodes cleanly.', color: '#2563eb' },
          { badge: '3', nodeId: 'act_inc', title: 'Auto-Size All & Match Size', description: 'Click ⊡ Size in the HUD or ↔ W / ↕ H / ⤢ Size on multi-selections to tidy any graph.', color: '#d97706' }
        ]
      }
    }
  ];

  let generatedCount = 0;
  for (const spec of specs) {
    const lightSvg = renderDiagramSvg(spec.graph, { ...spec.opts, theme: 'light' });
    const darkSvg = renderDiagramSvg(spec.graph, { ...spec.opts, theme: 'dark' });
    writeFileSync(join(diagDir, `${spec.id}.svg`), lightSvg.svg, 'utf8');
    writeFileSync(join(diagDir, `${spec.id}-dark.svg`), darkSvg.svg, 'utf8');
    generatedCount += 2;
  }
  generatedCount += generateTutorialStepDiagrams(diagDir);
  generatedCount += generateStudioGranularSnapshots(diagDir);
  return generatedCount;
}

export function buildDocsSite(outDirArg) {
  const outDir = resolve(outDirArg || join(repoRoot, 'apps/studio/dist/docs'));
  mkdirSync(outDir, { recursive: true });
  const generatedDiagrams = generateDocDiagrams(outDir);

  const flatPages = [];
  for (const section of DOC_SECTIONS) {
    for (const def of section.pages) {
      const fullPath = join(docsSrcDir, def.file);
      if (!existsSync(fullPath)) continue;
      const raw = readFileSync(fullPath, 'utf8');
      const h1 = raw.match(/^#\s+(.+)$/m)?.[1]?.trim() || def.label;
      const rendered = renderMarkdown(raw);
      flatPages.push({
        ...def,
        sectionId: section.id,
        sectionTitle: section.title,
        href: `${def.slug}.html`,
        title: h1.replace(/^\d+\s*·\s*/, ''),
        html: rendered.html,
        headings: rendered.headings,
        hasMermaid: rendered.hasMermaid,
        searchText: raw.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`|>]/g, ' ').replace(/\s+/g, ' ').slice(0, 4000)
      });
    }
  }

  const searchIndex = flatPages.map((p) => ({
    href: p.href,
    section: p.sectionTitle,
    title: p.label,
    headings: p.headings.map((h) => ({ id: h.id, text: h.text })),
    snippet: p.searchText
  }));

  writeFileSync(join(outDir, 'docs.css'), DOCS_CSS, 'utf8');
  writeFileSync(join(outDir, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');

  const sidebarHtmlFor = (activeSlug) =>
    DOC_SECTIONS.map((sec) => {
      const items = sec.pages
        .filter((def) => flatPages.some((p) => p.slug === def.slug))
        .map(
          (def) =>
            `<li><a class="nav-link${def.slug === activeSlug ? ' active' : ''}" href="./${def.slug}.html">${escapeHtml(def.label)}</a></li>`
        )
        .join('');
      return `<div class="nav-group"><div class="nav-section-lbl">${escapeHtml(sec.title)}</div><ul class="nav-list">${items}</ul></div>`;
    }).join('');

  for (let idx = 0; idx < flatPages.length; idx++) {
    const page = flatPages[idx];
    const prev = idx > 0 ? flatPages[idx - 1] : null;
    const next = idx + 1 < flatPages.length ? flatPages[idx + 1] : null;

    const tocHtml = page.headings.length
      ? `<aside class="toc"><div class="toc-title">On This Page</div><ul class="toc-list">${page.headings
          .map((h) => `<li><a class="toc-link lvl-${h.level}" href="#${h.id}">${escapeHtml(h.text)}</a></li>`)
          .join('')}</ul></aside>`
      : '<aside class="toc"></aside>';

    const pagerHtml = `<nav class="pager" aria-label="Guide Navigation">${
      prev
        ? `<a class="pager-card prev" href="./${prev.href}"><span class="pager-lbl">← ${escapeHtml(prev.sectionTitle)}</span><span class="pager-title">${escapeHtml(prev.label)}</span></a>`
        : '<div></div>'
    }${
      next
        ? `<a class="pager-card next" href="./${next.href}"><span class="pager-lbl">${escapeHtml(next.sectionTitle)} →</span><span class="pager-title">${escapeHtml(next.label)}</span></a>`
        : '<div></div>'
    }</nav>`;

    // Inject visual 4-card Quickstart Grid right below the hero blockquote on the Overview home page
    let bodyHtml = page.html;
    if (page.slug === 'index') {
      const hrIdx = bodyHtml.indexOf('<hr />');
      if (hrIdx !== -1) {
        bodyHtml = `${bodyHtml.slice(0, hrIdx)}${HOME_QUICKSTART_CARDS}\n${bodyHtml.slice(hrIdx)}`;
      } else {
        bodyHtml = `${HOME_QUICKSTART_CARDS}\n${bodyHtml}`;
      }
    }

    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.label)} — LeanUI Docs</title>
  <script>
    (function(){
      try {
        var s = localStorage.getItem('color-scheme');
        var dark = s === 'dark' || (!s && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      } catch(e) {}
    })();
  </script>
  <link rel="stylesheet" href="./docs.css" />
</head>
<body>
  <header class="topbar">
    <div class="topbar-left">
      <button type="button" class="btn menu-btn" id="menuBtn" aria-label="Toggle Menu">☰</button>
      <a class="brand" href="./index.html">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
        <span>LeanUI</span>
        <span class="brand-badge">Docs</span>
      </a>
    </div>
    <div class="topbar-right">
      <a class="btn btn-primary" href="../">← Open LeanUI Studio</a>
      <a class="btn" href="https://github.com/wieslawsoltes/LeanUI" target="_blank" rel="noopener">GitHub</a>
      <button type="button" class="btn" id="themeBtn" title="Toggle Light / Dark theme">☀ / ☾</button>
    </div>
  </header>

  <div class="layout">
    <aside class="sidebar" id="sidebar">
      <input type="search" class="search-input" id="docSearch" placeholder="Search guides & reference…" aria-label="Search documentation" />
      <div class="search-results" id="searchResults"></div>
      ${sidebarHtmlFor(page.slug)}
      <div class="nav-group">
        <div class="nav-section-lbl">Try Live</div>
        <ul class="nav-list">
          <li><a class="nav-link" href="../">▶ Launch LeanUI Studio</a></li>
          <li><a class="nav-link" href="../examples/BoundedCounter.html">◇ BoundedCounter Demo</a></li>
          <li><a class="nav-link" href="../examples/VerifiedDesignPortal.html">◇ Design Portal Demo</a></li>
          <li><a class="nav-link" href="../examples/AccessOrderDatabase.html">◇ Relational DB Demo</a></li>
        </ul>
      </div>
    </aside>

    <main class="content">
      <article class="article">
        <div class="breadcrumb">${escapeHtml(page.sectionTitle)}</div>
        ${bodyHtml}
        ${pagerHtml}
      </article>
    </main>

    ${tocHtml}
  </div>

  <dialog class="diagram-lightbox" id="diagramLightbox">
    <div class="diagram-lb-bar">
      <span id="diagramLbTitle">Diagram Preview</span>
      <button type="button" class="btn" id="diagramLbClose">✕ Close</button>
    </div>
    <div class="diagram-lb-body"><img id="diagramLbImg" alt="Enlarged diagram" /></div>
  </dialog>

  <script>
    (function(){
      var root = document.documentElement;
      document.getElementById('themeBtn')?.addEventListener('click', function(){
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('color-scheme', next); } catch(e) {}
        document.querySelectorAll('.doc-diagram[data-diagram-id] .doc-diagram-open').forEach(function(a){
          var id = a.closest('.doc-diagram').getAttribute('data-diagram-id');
          a.setAttribute('href', './assets/diagrams/' + id + (next === 'dark' ? '-dark.svg' : '.svg'));
        });
        window.dispatchEvent(new CustomEvent('leanui-docs-theme-change', { detail: next }));
      });
      var lb = document.getElementById('diagramLightbox');
      var lbImg = document.getElementById('diagramLbImg');
      var lbTitle = document.getElementById('diagramLbTitle');
      document.getElementById('diagramLbClose')?.addEventListener('click', function(){ lb && lb.close(); });
      lb?.addEventListener('click', function(ev){ if (ev.target === lb) lb.close(); });
      document.querySelectorAll('[data-zoom-diagram]').forEach(function(el){
        el.addEventListener('click', function(){
          if (!lb || !lbImg) return;
          var id = el.getAttribute('data-zoom-diagram');
          var cap = el.getAttribute('data-zoom-caption') || id;
          var isDark = root.getAttribute('data-theme') === 'dark';
          lbImg.src = './assets/diagrams/' + id + (isDark ? '-dark.svg' : '.svg');
          if (lbTitle) lbTitle.textContent = cap;
          if (!lb.open) lb.showModal();
        });
      });
      document.getElementById('menuBtn')?.addEventListener('click', function(){
        document.getElementById('sidebar')?.classList.toggle('open');
      });
      document.querySelectorAll('.copy-code-btn').forEach(function(btn){
        btn.addEventListener('click', function(){
          var isMmd = btn.hasAttribute('data-copy-mermaid');
          var code = isMmd
            ? (btn.closest('.mermaid-wrap')?.querySelector('.mermaid-stage')?.getAttribute('data-mermaid-src') || '')
            : (btn.closest('.code-wrap')?.querySelector('pre code')?.textContent || '');
          navigator.clipboard?.writeText(code).then(function(){
            var prevLabel = btn.textContent;
            btn.textContent = 'Copied!';
            setTimeout(function(){ btn.textContent = prevLabel; }, 1400);
          });
        });
      });
      var searchInput = document.getElementById('docSearch');
      var resBox = document.getElementById('searchResults');
      var indexData = null;
      function loadIndex(cb){
        if (indexData) return cb(indexData);
        fetch('./search-index.json').then(function(r){ return r.json(); }).then(function(d){ indexData = d; cb(d); }).catch(function(){});
      }
      searchInput?.addEventListener('input', function(){
        var q = searchInput.value.trim().toLowerCase();
        if (!q || !resBox) { resBox && resBox.classList.remove('open'); return; }
        loadIndex(function(idx){
          var hits = [];
          idx.forEach(function(p){
            if (p.title.toLowerCase().includes(q)) hits.push({ href: './' + p.href, title: p.title, sub: p.section });
            p.headings.forEach(function(h){
              if (h.text.toLowerCase().includes(q)) hits.push({ href: './' + p.href + '#' + h.id, title: h.text, sub: p.section + ' · ' + p.title });
            });
            if (hits.length < 10 && p.snippet.toLowerCase().includes(q) && !p.title.toLowerCase().includes(q)) {
              hits.push({ href: './' + p.href, title: p.title, sub: p.section + ' · Content match' });
            }
          });
          resBox.innerHTML = hits.slice(0, 10).map(function(h){
            return '<a class="sr-item" href="' + h.href + '"><strong>' + h.title + '</strong><span class="sr-sub">' + h.sub + '</span></a>';
          }).join('') || '<div class="sr-item"><span class="sr-sub">No matching topics</span></div>';
          resBox.classList.add('open');
        });
      });
    })();
  </script>${
    page.hasMermaid
      ? `
  <script type="module">
    import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
    let renderSeq = 0;
    async function renderMermaidDiagrams() {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'loose',
        theme: dark ? 'dark' : 'default',
        flowchart: { htmlLabels: true, curve: 'basis', useMaxWidth: true }
      });
      const stages = document.querySelectorAll('.mermaid-stage[data-mermaid-src]');
      for (const stage of stages) {
        const src = stage.getAttribute('data-mermaid-src') || '';
        if (!src.trim()) continue;
        try {
          const id = 'leanui_mmd_' + (++renderSeq);
          const { svg } = await mermaid.render(id, src);
          stage.innerHTML = svg;
        } catch (err) {
          console.warn('Mermaid render fallback:', err);
        }
      }
    }
    renderMermaidDiagrams();
    window.addEventListener('leanui-docs-theme-change', () => { renderMermaidDiagrams(); });
  </script>`
      : ''
  }
</body>
</html>`;

    writeFileSync(join(outDir, page.href), docHtml, 'utf8');
  }

  return { outDir, count: flatPages.length, generatedDiagrams };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildDocsSite(process.argv[2]);
  console.log(
    `Built ${result.count} LeanUI documentation pages + ${result.generatedDiagrams} live annotated SVG diagrams into ${result.outDir}`
  );
}
