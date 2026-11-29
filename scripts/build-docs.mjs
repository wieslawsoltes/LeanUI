#!/usr/bin/env node
/**
 * Zero-dependency static Documentation Site generator for LeanUI.
 * Compiles `docs/README.md` + `docs/01..10-*.md` into a responsive, searchable,
 * Light/Dark-synced HTML documentation portal (for GitHub Pages & Vite dev).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = resolve(fileURLToPath(import.meta.url), '..');
const repoRoot = resolve(__dirname, '..');
const docsSrcDir = join(repoRoot, 'docs');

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
  // Protect inline code spans first
  const codeTokens = [];
  let text = md.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  text = escapeHtml(text);

  // Links [label](url)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const href = rewriteHref(url);
    const isExt = /^https?:\/\//i.test(href);
    const extra = isExt ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${escapeHtml(href)}"${extra}>${label}</a>`;
  });

  // Bare https URLs not already inside quotes/tags
  text = text.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => {
    return `${pre}<a href="${url}" target="_blank" rel="noopener">${url}</a>`;
  });

  // Bold & Italic
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

  // Restore inline code tokens
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  return text;
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  // Split on unescaped |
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

  const nextSlug = (rawText) => {
    const base = slugify(rawText) || 'section';
    const count = usedSlugs.get(base) || 0;
    usedSlugs.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^```(\S*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // consume closing ```
      html.push(
        `<div class="code-wrap"><div class="code-bar"><span class="code-lang">${escapeHtml(lang)}</span><button type="button" class="copy-code-btn">Copy</button></div><pre><code class="lang-${escapeHtml(lang)}">${escapeHtml(codeLines.join('\n'))}</code></pre></div>`
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      html.push('<hr />');
      i++;
      continue;
    }

    // Heading
    const hMatch = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawTitle = hMatch[2].trim();
      const id = nextSlug(rawTitle);
      if (level === 2 || level === 3) {
        headings.push({ level, id, text: rawTitle.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1') });
      }
      html.push(
        `<h${level} id="${id}">${renderInline(rawTitle)}<a class="h-anchor" href="#${id}" aria-label="Link to section">#</a></h${level}>`
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('>')) {
      const qLines = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const inner = renderMarkdown(qLines.join('\n')).html;
      html.push(`<blockquote class="doc-callout">${inner}</blockquote>`);
      continue;
    }

    // GFM Table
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

    // Unordered / Ordered Lists (supports 1-level nesting)
    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const tag = ordered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        const curLine = lines[i];
        const indent = curLine.match(/^(\s*)/)[1].length;
        const content = curLine.replace(/^\s*([-*+]|\d+\.)\s+/, '');
        i++;
        // Collect indented continuation or nested sub-items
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

    // Paragraph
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

  return { html: html.join('\n'), headings };
}

const DOCS_CSS = `:root {
  color-scheme: light dark;
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-alt: #f1f5f9;
  --border: #e2e8f0;
  --border-strong: #cbd5e1;
  --text: #0f172a;
  --text-2: #334155;
  --muted: #64748b;
  --accent: #0284c7;
  --accent-bg: rgba(2, 132, 199, 0.1);
  --code-bg: #0f172a;
  --code-fg: #e2e8f0;
  --inline-code-bg: #eef2f6;
  --inline-code-fg: #0f172a;
}
:root[data-theme="dark"] {
  --bg: #0b0d11;
  --surface: #13161d;
  --surface-alt: #1a1f29;
  --border: #252b37;
  --border-strong: #374151;
  --text: #f1f5f9;
  --text-2: #cbd5e1;
  --muted: #94a3b8;
  --accent: #38bdf8;
  --accent-bg: rgba(56, 189, 248, 0.14);
  --code-bg: #090b0f;
  --code-fg: #e2e8f0;
  --inline-code-bg: #1e2430;
  --inline-code-fg: #7dd3fc;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.65; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
.topbar {
  position: sticky; top: 0; z-index: 40; height: 54px;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 0 18px; background: var(--surface); border-bottom: 1px solid var(--border);
}
.topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 800; font-size: 15px; color: var(--text); }
.brand:hover { text-decoration: none; }
.brand-badge { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: var(--accent-bg); color: var(--accent); }
.topbar-right { display: flex; align-items: center; gap: 8px; }
.btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 7px;
  border: 1px solid var(--border-strong); background: var(--surface); color: var(--text);
  font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none;
}
.btn:hover { background: var(--surface-alt); text-decoration: none; }
.btn-primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn-primary:hover { filter: brightness(1.08); background: var(--accent); color: #fff; }
.menu-btn { display: none; }
.layout { display: grid; grid-template-columns: 278px minmax(0, 1fr) 224px; max-width: 1480px; margin: 0 auto; min-height: calc(100vh - 54px); }
.sidebar {
  position: sticky; top: 54px; height: calc(100vh - 54px); overflow-y: auto;
  padding: 16px 14px; border-right: 1px solid var(--border); background: var(--surface);
}
.search-input {
  width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border-strong);
  background: var(--bg); color: var(--text); font-size: 13px; margin-bottom: 14px;
}
.search-input:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
.nav-section-lbl { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); padding: 8px 8px 4px; }
.nav-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.nav-link {
  display: flex; align-items: baseline; gap: 8px; padding: 7px 9px; border-radius: 7px;
  color: var(--text-2); font-size: 13px; font-weight: 500;
}
.nav-link:hover { background: var(--surface-alt); color: var(--text); text-decoration: none; }
.nav-link.active { background: var(--accent-bg); color: var(--accent); font-weight: 700; }
.nav-num { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: var(--muted); flex-shrink: 0; }
.nav-link.active .nav-num { color: var(--accent); }
.search-results { display: none; flex-direction: column; gap: 4px; margin-bottom: 14px; }
.search-results.open { display: flex; }
.sr-item { display: flex; flex-direction: column; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); font-size: 12px; color: var(--text); }
.sr-item:hover { border-color: var(--accent); text-decoration: none; }
.sr-sub { font-size: 10.5px; color: var(--muted); }
.content { padding: 30px 44px 72px; min-width: 0; }
.article { max-width: 860px; margin: 0 auto; }
.article h1 { font-size: 30px; line-height: 1.2; margin: 0 0 18px; letter-spacing: -0.02em; }
.article h2 { font-size: 21px; margin: 34px 0 12px; padding-bottom: 6px; border-bottom: 1px solid var(--border); scroll-margin-top: 72px; }
.article h3 { font-size: 16.5px; margin: 24px 0 8px; scroll-margin-top: 72px; }
.article h4 { font-size: 14.5px; margin: 18px 0 6px; scroll-margin-top: 72px; }
.h-anchor { margin-left: 8px; font-weight: 400; opacity: 0; color: var(--muted); }
h1:hover .h-anchor, h2:hover .h-anchor, h3:hover .h-anchor, h4:hover .h-anchor { opacity: 1; }
.article p { margin: 0 0 14px; color: var(--text-2); }
.article ul, .article ol { margin: 0 0 14px; padding-left: 22px; color: var(--text-2); }
.article li { margin-bottom: 5px; }
.article strong { color: var(--text); }
.article hr { border: none; border-top: 1px solid var(--border); margin: 28px 0; }
.article code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.87em;
  padding: 2px 5px; border-radius: 4px; background: var(--inline-code-bg); color: var(--inline-code-fg);
}
.code-wrap { margin: 14px 0 18px; border-radius: 10px; overflow: hidden; border: 1px solid var(--border-strong); background: var(--code-bg); }
.code-bar { display: flex; align-items: center; justify-content: space-between; padding: 5px 12px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08); }
.code-lang { font-family: ui-monospace, monospace; font-size: 11px; color: #94a3b8; text-transform: uppercase; }
.copy-code-btn { border: 1px solid rgba(255,255,255,0.16); background: transparent; color: #cbd5e1; border-radius: 5px; padding: 2px 8px; font-size: 11px; cursor: pointer; }
.copy-code-btn:hover { background: rgba(255,255,255,0.1); color: #fff; }
.code-wrap pre { margin: 0; padding: 13px 15px; overflow-x: auto; font-size: 12.5px; line-height: 1.55; color: var(--code-fg); }
.code-wrap pre code { background: transparent; color: inherit; padding: 0; font-size: inherit; }
.doc-callout { margin: 16px 0; padding: 12px 16px; border-left: 3.5px solid var(--accent); border-radius: 0 8px 8px 0; background: var(--accent-bg); }
.doc-callout p:last-child, .doc-callout ul:last-child { margin-bottom: 0; }
.table-wrap { width: 100%; overflow-x: auto; margin: 16px 0 20px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface); }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 9px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }
th { background: var(--surface-alt); font-weight: 700; color: var(--text); white-space: nowrap; }
tr:last-child td { border-bottom: none; }
.pager { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 40px; padding-top: 22px; border-top: 1px solid var(--border); }
.pager-card { display: flex; flex-direction: column; gap: 3px; padding: 12px 14px; border-radius: 9px; border: 1px solid var(--border); background: var(--surface); }
.pager-card:hover { border-color: var(--accent); text-decoration: none; }
.pager-card.next { text-align: right; }
.pager-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--muted); }
.pager-title { font-size: 13.5px; font-weight: 700; color: var(--accent); }
.toc { position: sticky; top: 54px; height: calc(100vh - 54px); overflow-y: auto; padding: 20px 16px; border-left: 1px solid var(--border); }
.toc-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin-bottom: 8px; }
.toc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.toc-link { display: block; font-size: 12px; color: var(--muted); line-height: 1.35; padding: 2px 0; }
.toc-link.lvl-3 { padding-left: 12px; font-size: 11.5px; }
.toc-link:hover { color: var(--accent); text-decoration: none; }
@media (max-width: 1160px) {
  .layout { grid-template-columns: 256px minmax(0, 1fr); }
  .toc { display: none; }
}
@media (max-width: 820px) {
  .menu-btn { display: inline-flex; }
  .layout { grid-template-columns: 1fr; }
  .sidebar { display: none; position: fixed; left: 0; top: 54px; bottom: 0; width: 280px; z-index: 50; box-shadow: 0 12px 32px rgba(0,0,0,0.3); }
  .sidebar.open { display: block; }
  .content { padding: 20px 18px 54px; }
  .pager { grid-template-columns: 1fr; }
}
`;

export function buildDocsSite(outDirArg) {
  const outDir = resolve(outDirArg || join(repoRoot, 'apps/studio/dist/docs'));
  mkdirSync(outDir, { recursive: true });

  const files = readdirSync(docsSrcDir)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => {
      if (a === 'README.md') return -1;
      if (b === 'README.md') return 1;
      return a.localeCompare(b);
    });

  const pages = files.map((file) => {
    const raw = readFileSync(join(docsSrcDir, file), 'utf8');
    const h1 = raw.match(/^#\s+(.+)$/m)?.[1]?.trim() || basename(file, '.md');
    const slug = file === 'README.md' ? 'index' : basename(file, '.md');
    const numMatch = file.match(/^(\d+)-/);
    const num = numMatch ? numMatch[1] : '00';
    const shortTitle = h1.replace(/^\d+\s*·\s*/, '');
    const rendered = renderMarkdown(raw);
    return {
      file,
      slug,
      href: `${slug}.html`,
      num,
      title: h1,
      shortTitle,
      html: rendered.html,
      headings: rendered.headings,
      searchText: raw.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`|>]/g, ' ').replace(/\s+/g, ' ').slice(0, 4000)
    };
  });

  const searchIndex = pages.map((p) => ({
    href: p.href,
    num: p.num,
    title: p.shortTitle,
    headings: p.headings.map((h) => ({ id: h.id, text: h.text })),
    snippet: p.searchText
  }));

  writeFileSync(join(outDir, 'docs.css'), DOCS_CSS, 'utf8');
  writeFileSync(join(outDir, 'search-index.json'), JSON.stringify(searchIndex), 'utf8');

  const navHtmlFor = (activeSlug) =>
    pages
      .map(
        (p) =>
          `<li><a class="nav-link${p.slug === activeSlug ? ' active' : ''}" href="./${p.href}"><span class="nav-num">${p.num === '00' ? '★' : p.num}</span><span>${escapeHtml(p.shortTitle)}</span></a></li>`
      )
      .join('');

  for (let idx = 0; idx < pages.length; idx++) {
    const page = pages[idx];
    const prev = idx > 0 ? pages[idx - 1] : null;
    const next = idx + 1 < pages.length ? pages[idx + 1] : null;

    const tocHtml = page.headings.length
      ? `<aside class="toc"><div class="toc-title">On This Page</div><ul class="toc-list">${page.headings
          .map((h) => `<li><a class="toc-link lvl-${h.level}" href="#${h.id}">${escapeHtml(h.text)}</a></li>`)
          .join('')}</ul></aside>`
      : '<aside class="toc"></aside>';

    const pagerHtml = `<nav class="pager" aria-label="Chapter Navigation">${
      prev
        ? `<a class="pager-card prev" href="./${prev.href}"><span class="pager-lbl">← Previous</span><span class="pager-title">${escapeHtml(prev.shortTitle)}</span></a>`
        : '<div></div>'
    }${
      next
        ? `<a class="pager-card next" href="./${next.href}"><span class="pager-lbl">Next →</span><span class="pager-title">${escapeHtml(next.shortTitle)}</span></a>`
        : '<div></div>'
    }</nav>`;

    const docHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.shortTitle)} — LeanUI Docs</title>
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
      <input type="search" class="search-input" id="docSearch" placeholder="Search docs & guides…" aria-label="Search documentation" />
      <div class="search-results" id="searchResults"></div>
      <div class="nav-section-lbl">Documentation Guides</div>
      <ul class="nav-list">${navHtmlFor(page.slug)}</ul>
      <div class="nav-section-lbl" style="margin-top:14px">Live App &amp; Examples</div>
      <ul class="nav-list">
        <li><a class="nav-link" href="../"><span class="nav-num">▶</span><span>LeanUI Studio IDE</span></a></li>
        <li><a class="nav-link" href="../examples/BoundedCounter.html"><span class="nav-num">◇</span><span>BoundedCounter Example</span></a></li>
        <li><a class="nav-link" href="../examples/VerifiedDesignPortal.html"><span class="nav-num">◇</span><span>Design Portal Example</span></a></li>
        <li><a class="nav-link" href="../examples/AccessOrderDatabase.html"><span class="nav-num">◇</span><span>MS Access Orders Example</span></a></li>
      </ul>
    </aside>

    <main class="content">
      <article class="article">
        ${page.html}
        ${pagerHtml}
      </article>
    </main>

    ${tocHtml}
  </div>

  <script>
    (function(){
      var root = document.documentElement;
      document.getElementById('themeBtn')?.addEventListener('click', function(){
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('color-scheme', next); } catch(e) {}
      });
      document.getElementById('menuBtn')?.addEventListener('click', function(){
        document.getElementById('sidebar')?.classList.toggle('open');
      });
      document.querySelectorAll('.copy-code-btn').forEach(function(btn){
        btn.addEventListener('click', function(){
          var code = btn.closest('.code-wrap')?.querySelector('pre code')?.textContent || '';
          navigator.clipboard?.writeText(code).then(function(){
            btn.textContent = 'Copied!';
            setTimeout(function(){ btn.textContent = 'Copy'; }, 1400);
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
            if (p.title.toLowerCase().includes(q)) hits.push({ href: './' + p.href, title: p.title, sub: 'Chapter ' + p.num });
            p.headings.forEach(function(h){
              if (h.text.toLowerCase().includes(q)) hits.push({ href: './' + p.href + '#' + h.id, title: h.text, sub: p.title });
            });
            if (hits.length < 10 && p.snippet.toLowerCase().includes(q) && !p.title.toLowerCase().includes(q)) {
              hits.push({ href: './' + p.href, title: p.title, sub: 'Matches content' });
            }
          });
          resBox.innerHTML = hits.slice(0, 10).map(function(h){
            return '<a class="sr-item" href="' + h.href + '"><strong>' + h.title + '</strong><span class="sr-sub">' + h.sub + '</span></a>';
          }).join('') || '<div class="sr-item"><span class="sr-sub">No matching topics</span></div>';
          resBox.classList.add('open');
        });
      });
    })();
  </script>
</body>
</html>`;

    writeFileSync(join(outDir, page.href), docHtml, 'utf8');
  }

  return { outDir, count: pages.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = buildDocsSite(process.argv[2]);
  console.log(`Built ${result.count} LeanUI documentation pages into ${result.outDir}`);
}
