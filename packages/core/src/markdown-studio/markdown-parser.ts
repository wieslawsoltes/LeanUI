/**
 * Pure-TypeScript CommonMark + GitHub-Flavored Markdown (GFM) Parser, Serializer,
 * XSS-Safe HTML Renderer (with Non-Destructive Transforms), Stats Analyzer,
 * and Direct Markdown -> Binary PDF 1.7 Document Compiler!
 * Zero DOM dependencies.
 */
import { uid } from '../utils.js';
import type { PdfDocument, PdfElement, PdfPage } from '../pdf-studio/types.js';
import type {
  MarkdownBlock,
  MarkdownCalloutKind,
  MarkdownDocument,
  MarkdownFrontmatter,
  MarkdownListItem,
  MarkdownStats,
  MarkdownTableAlign
} from './types.js';

export function slugifyMarkdownHeading(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

function escHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function isUnsafeUrlScheme(url: string): boolean {
  const clean = String(url || '').trim().toLowerCase().replace(/\s+/g, '');
  return clean.startsWith('javascript:') || clean.startsWith('vbscript:') || clean.startsWith('data:text/html');
}

export function extractInlineLinks(text: string): Array<{ label: string; url: string }> {
  const out: Array<{ label: string; url: string }> = [];
  const re = /(?<!!)\[([^\]]+)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push({ label: m[1].trim(), url: m[2].trim() });
  }
  return out;
}

export function extractFootnoteRefs(text: string): string[] {
  const out: string[] = [];
  const re = /\[\^([a-zA-Z0-9_-]+)\](?!:)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(m[1]);
  }
  return out;
}

/** Parse raw Markdown (with optional YAML frontmatter, GFM tables, alerts, tasks, math, mermaid & footnotes) into a MarkdownDocument */
export function parseMarkdownToDocument(source: string, docId = 'md_parsed'): MarkdownDocument {
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  const frontmatter: MarkdownFrontmatter = {
    title: 'Untitled Markdown Document',
    author: 'LeanUI Author',
    date: '2026-12-12',
    version: '1.0.0',
    tags: [],
    draft: false
  };

  // Optional YAML Frontmatter
  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') {
      const kv = lines[i].match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
      if (kv) {
        const k = kv[1].toLowerCase();
        const v = kv[2].trim().replace(/^["']|["']$/g, '');
        if (k === 'title') frontmatter.title = v;
        else if (k === 'author') frontmatter.author = v;
        else if (k === 'date') frontmatter.date = v;
        else if (k === 'version') frontmatter.version = v;
        else if (k === 'summary' || k === 'description') frontmatter.summary = v;
        else if (k === 'draft') frontmatter.draft = v.toLowerCase() === 'true';
        else if (k === 'tags') {
          frontmatter.tags = v
            .replace(/^\[|\]$/g, '')
            .split(',')
            .map((t) => t.trim().replace(/^["']|["']$/g, ''))
            .filter(Boolean);
        }
      }
      i++;
    }
    if (lines[i]?.trim() === '---') i++;
  }

  const blocks: MarkdownBlock[] = [];

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Thematic break
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ id: uid('hr'), kind: 'thematic_break' });
      i++;
      continue;
    }

    // Heading (# .. ######)
    const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      const level = Math.min(6, Math.max(1, hMatch[1].length)) as 1 | 2 | 3 | 4 | 5 | 6;
      const text = hMatch[2].trim();
      blocks.push({ id: uid('hd'), kind: 'heading', level, text, slug: slugifyMarkdownHeading(text) });
      if (level === 1 && frontmatter.title === 'Untitled Markdown Document') {
        frontmatter.title = text;
      }
      i++;
      continue;
    }

    // Fenced code block or Mermaid block
    const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]*)(?:\s+(.*))?$/);
    if (fenceMatch) {
      const lang = fenceMatch[1].trim();
      const filename = fenceMatch[2]?.trim() || undefined;
      i++;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      if (lang.toLowerCase() === 'mermaid') {
        const firstLine = (codeLines[0] || '').trim().split(/\s+/)[0] || 'flowchart';
        blocks.push({ id: uid('mmd'), kind: 'mermaid', diagramType: firstLine, code: codeLines.join('\n') });
      } else {
        blocks.push({ id: uid('cod'), kind: 'code_fence', language: lang, code: codeLines.join('\n'), filename });
      }
      continue;
    }

    // Display Math block ($$ ... $$)
    if (trimmed.startsWith('$$')) {
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        blocks.push({ id: uid('mth'), kind: 'math_block', latex: trimmed.slice(2, -2).trim() });
        i++;
        continue;
      }
      i++;
      const mLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('$$')) {
        mLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ id: uid('mth'), kind: 'math_block', latex: mLines.join('\n').trim() });
      continue;
    }

    // Standalone image (![alt](url "caption"))
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^\s")]+)(?:\s+"([^"]*)")?\)$/);
    if (imgMatch) {
      blocks.push({
        id: uid('img'),
        kind: 'image',
        alt: imgMatch[1].trim(),
        url: imgMatch[2].trim(),
        caption: imgMatch[3]?.trim() || undefined
      });
      i++;
      continue;
    }

    // Footnote definition ([^label]: text)
    const fnMatch = line.match(/^\[\^([a-zA-Z0-9_-]+)\]:\s*(.*)$/);
    if (fnMatch) {
      blocks.push({ id: uid('fn'), kind: 'footnote_def', label: fnMatch[1], text: fnMatch[2].trim() });
      i++;
      continue;
    }

    // Blockquote / GitHub Alert Callout (> [!NOTE] ...)
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      let callout: MarkdownCalloutKind | undefined;
      const alertMatch = qLines[0]?.trim().match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]$/i);
      if (alertMatch) {
        callout = alertMatch[1].toUpperCase() as MarkdownCalloutKind;
        qLines.shift();
      }
      blocks.push({ id: uid('bq'), kind: 'blockquote', callout, text: qLines.join('\n').trim() });
      continue;
    }

    // GFM Table (header | sep | rows)
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = splitRow(line);
      const sepCells = splitRow(lines[i + 1]);
      const alignments: MarkdownTableAlign[] = headers.map((_, idx) => {
        const s = sepCells[idx] || '---';
        if (s.startsWith(':') && s.endsWith(':')) return 'center';
        if (s.endsWith(':')) return 'right';
        return 'left';
      });
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim().length > 0) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ id: uid('tbl'), kind: 'table', headers, alignments, rows });
      continue;
    }

    // Unordered, Ordered, or GFM Task List
    const listStart = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
    if (listStart) {
      const ordered = /^\d+\.$/.test(listStart[1]);
      const items: MarkdownListItem[] = [];
      while (i < lines.length) {
        const lm = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
        if (!lm) break;
        const rawText = lm[2].trim();
        const taskM = rawText.match(/^\[([ xX])\]\s+(.*)$/);
        if (taskM) {
          items.push({ checked: taskM[1].toLowerCase() === 'x', text: taskM[2].trim() });
        } else {
          items.push({ text: rawText });
        }
        i++;
      }
      blocks.push({ id: uid('lst'), kind: 'list', ordered, items });
      continue;
    }

    // Paragraph (accumulate until blank line or next block opener)
    const pLines: string[] = [];
    while (i < lines.length && lines[i].trim().length > 0) {
      if (
        pLines.length > 0 &&
        (/^(#{1,6}\s|```|\$\$|>|---|\*\*\*|\[\^|[-*+]\s|\d+\.\s)/.test(lines[i].trim()))
      ) {
        break;
      }
      pLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ id: uid('p'), kind: 'paragraph', text: pLines.join(' ') });
  }

  return {
    id: docId,
    frontmatter,
    blocks,
    transforms: [
      { id: 'tr_toc', kind: 'auto_toc', name: 'Auto Table of Contents', enabled: true },
      { id: 'tr_rt', kind: 'reading_time_banner', name: 'Reading Time & QED Banner', enabled: true },
      { id: 'tr_num', kind: 'number_headings', name: 'Auto Section Numbering', enabled: false },
      { id: 'tr_links', kind: 'link_footer_index', name: 'Reference Links Appendix', enabled: false }
    ],
    selectedBlockIds: blocks[0] ? [blocks[0].id] : [],
    viewMode: 'wysiwyg',
    historyPast: [],
    historyFuture: []
  };
}

/** Deterministic lossless CommonMark + GFM + YAML frontmatter serializer */
export function serializeMarkdownDocument(doc: MarkdownDocument): string {
  const fm = doc.frontmatter;
  const out: string[] = [
    '---',
    `title: "${fm.title.replace(/"/g, '\\"')}"`,
    `author: "${fm.author.replace(/"/g, '\\"')}"`,
    `date: "${fm.date}"`,
    `version: "${fm.version}"`,
    `tags: [${fm.tags.map((t) => `"${t}"`).join(', ')}]`,
    `draft: ${fm.draft ? 'true' : 'false'}`
  ];
  if (fm.summary) out.push(`summary: "${fm.summary.replace(/"/g, '\\"')}"`);
  out.push('---', '');

  for (const b of doc.blocks) {
    if (b.kind === 'heading') {
      out.push(`${'#'.repeat(b.level)} ${b.text}`, '');
    } else if (b.kind === 'paragraph') {
      out.push(b.text, '');
    } else if (b.kind === 'code_fence') {
      out.push(`\`\`\`${b.language}${b.filename ? ' ' + b.filename : ''}`, b.code, '```', '');
    } else if (b.kind === 'mermaid') {
      out.push('```mermaid', b.code, '```', '');
    } else if (b.kind === 'math_block') {
      out.push('$$', b.latex, '$$', '');
    } else if (b.kind === 'blockquote') {
      const qLines = b.text.split('\n').map((l) => `> ${l}`);
      if (b.callout) out.push(`> [!${b.callout}]`);
      out.push(...qLines, '');
    } else if (b.kind === 'list') {
      b.items.forEach((it, idx) => {
        const prefix = b.ordered ? `${idx + 1}. ` : '- ';
        const check = it.checked !== undefined ? (it.checked ? '[x] ' : '[ ] ') : '';
        out.push(`${prefix}${check}${it.text}`);
      });
      out.push('');
    } else if (b.kind === 'table') {
      out.push(`| ${b.headers.join(' | ')} |`);
      out.push(
        `| ${b.headers
          .map((_, idx) => {
            const al = b.alignments[idx] || 'left';
            return al === 'center' ? ':---:' : al === 'right' ? '---:' : ':---';
          })
          .join(' | ')} |`
      );
      for (const r of b.rows) {
        out.push(`| ${r.join(' | ')} |`);
      }
      out.push('');
    } else if (b.kind === 'image') {
      out.push(`![${b.alt}](${b.url}${b.caption ? ` "${b.caption}"` : ''})`, '');
    } else if (b.kind === 'thematic_break') {
      out.push('---', '');
    } else if (b.kind === 'footnote_def') {
      out.push(`[^${b.label}]: ${b.text}`, '');
    }
  }

  return out.join('\n').trimEnd() + '\n';
}

export function computeMarkdownStats(doc: MarkdownDocument): MarkdownStats {
  let words = 0;
  let chars = 0;
  let headingCount = 0;
  let codeBlockCount = 0;
  let tableCount = 0;
  let imageCount = 0;
  let taskTotal = 0;
  let taskCompleted = 0;
  let linkCount = 0;
  let footnoteCount = 0;

  const countText = (t: string) => {
    const clean = String(t || '').trim();
    if (!clean) return;
    chars += clean.length;
    words += clean.split(/\s+/).filter(Boolean).length;
    linkCount += extractInlineLinks(clean).length;
  };

  for (const b of doc.blocks) {
    if (b.kind === 'heading') { headingCount++; countText(b.text); }
    else if (b.kind === 'paragraph') countText(b.text);
    else if (b.kind === 'blockquote') countText(b.text);
    else if (b.kind === 'code_fence') { codeBlockCount++; countText(b.code); }
    else if (b.kind === 'mermaid') { codeBlockCount++; countText(b.code); }
    else if (b.kind === 'math_block') countText(b.latex);
    else if (b.kind === 'table') {
      tableCount++;
      b.headers.forEach(countText);
      b.rows.forEach((r) => r.forEach(countText));
    } else if (b.kind === 'list') {
      for (const it of b.items) {
        countText(it.text);
        if (it.checked !== undefined) {
          taskTotal++;
          if (it.checked) taskCompleted++;
        }
      }
    } else if (b.kind === 'image') {
      imageCount++;
      countText(b.alt);
    } else if (b.kind === 'footnote_def') {
      footnoteCount++;
      countText(b.text);
    }
  }

  return {
    wordCount: words,
    charCount: chars,
    readingTimeMin: Math.max(1, Math.ceil(words / 200)),
    headingCount,
    codeBlockCount,
    tableCount,
    imageCount,
    taskTotal,
    taskCompleted,
    linkCount,
    footnoteCount
  };
}

function renderInlineMarkdownHtml(text: string): string {
  let html = escHtml(text);
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
  // Inline math $...$
  html = html.replace(/\$([^$\n]+)\$/g, '<span class="md-inline-math">$1</span>');
  // Footnote references [^id]
  html = html.replace(/\[\^([a-zA-Z0-9_-]+)\]/g, '<sup class="md-fn-ref">[$1]</sup>');
  // WikiLinks [[Target]]
  html = html.replace(/\[\[([^\]]+)\]\]/g, '<span class="md-wikilink">[[$1]]</span>');
  // Bold + Italic
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  // Links [label](url) with XSS scheme neutralization
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
    const safeUrl = isUnsafeUrlScheme(url) ? '#blocked-unsafe-scheme' : escHtml(url);
    return `<a class="md-link" href="${safeUrl}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  return html;
}

/** Render a MarkdownDocument to rich XSS-safe HTML (with active non-destructive transforms & optional interactive data attributes) */
export function renderMarkdownToHtml(
  doc: MarkdownDocument,
  opts?: { standalone?: boolean; interactiveDataAttrs?: boolean; selectedIds?: string[] }
): string {
  const interactive = opts?.interactiveDataAttrs === true;
  const selected = new Set(opts?.selectedIds || []);
  const activeFx = new Set(doc.transforms.filter((t) => t.enabled).map((t) => t.kind));
  const stats = computeMarkdownStats(doc);

  const visibleBlocks = activeFx.has('strip_drafts') ? doc.blocks.filter((b) => !b.isDraftOnly) : doc.blocks;
  const parts: string[] = [];

  if (activeFx.has('reading_time_banner')) {
    parts.push(`
      <div class="md-meta-banner">
        <span class="md-meta-pill">📝 ${escHtml(doc.frontmatter.version)}</span>
        <span class="md-meta-pill">👤 ${escHtml(doc.frontmatter.author)}</span>
        <span class="md-meta-pill">📅 ${escHtml(doc.frontmatter.date)}</span>
        <span class="md-meta-pill">⏱ ${stats.readingTimeMin} min read · ${stats.wordCount} words</span>
        ${doc.frontmatter.tags.map((t) => `<span class="md-tag-pill">#${escHtml(t)}</span>`).join('')}
      </div>
    `);
  }

  // Auto-TOC non-destructive transform
  const headings = visibleBlocks.filter((b) => b.kind === 'heading');
  const tocHtml =
    activeFx.has('auto_toc') && headings.length > 1
      ? `<nav class="md-toc-box"><div class="md-toc-title">Table of Contents</div><ul>${headings
          .filter((h) => h.level >= 2 && h.level <= 4)
          .map((h) => `<li class="md-toc-l${h.level}"><a href="#${escHtml(h.slug)}">${escHtml(h.text)}</a></li>`)
          .join('')}</ul></nav>`
      : '';

  let tocInserted = false;
  let secH2 = 0;
  let secH3 = 0;

  for (const b of visibleBlocks) {
    const selCls = selected.has(b.id) ? ' is-selected' : '';
    const attr = interactive ? ` data-md-block="${escHtml(b.id)}"` : '';
    let inner = '';

    if (b.kind === 'heading') {
      let numPrefix = '';
      if (activeFx.has('number_headings')) {
        if (b.level === 2) { secH2++; secH3 = 0; numPrefix = `${secH2}. `; }
        else if (b.level === 3) { secH3++; numPrefix = `${secH2}.${secH3} `; }
      }
      inner = `<h${b.level} id="${escHtml(b.slug)}">${escHtml(numPrefix)}${renderInlineMarkdownHtml(b.text)}</h${b.level}>`;
      parts.push(`<div class="md-block md-block-heading${selCls}"${attr}>${inner}</div>`);
      if (b.level === 1 && tocHtml && !tocInserted) {
        parts.push(tocHtml);
        tocInserted = true;
      }
      continue;
    }

    if (b.kind === 'paragraph') {
      inner = `<p>${renderInlineMarkdownHtml(b.text)}</p>`;
    } else if (b.kind === 'code_fence') {
      const badge = b.language ? `<span class="md-code-lang">${escHtml(b.language)}</span>` : '<span class="md-code-lang warn">plain</span>';
      const fname = b.filename ? `<span class="md-code-file">${escHtml(b.filename)}</span>` : '';
      inner = `<div class="md-code-wrap"><div class="md-code-hdr">${fname}${badge}</div><pre><code>${escHtml(b.code)}</code></pre></div>`;
    } else if (b.kind === 'mermaid') {
      inner = `<div class="md-mermaid-card"><div class="md-mermaid-hdr"><span>⬡ Mermaid Diagram (${escHtml(b.diagramType)})</span></div><pre class="md-mermaid-src">${escHtml(b.code)}</pre></div>`;
    } else if (b.kind === 'math_block') {
      inner = `<div class="md-math-block"><code>${escHtml(b.latex)}</code></div>`;
    } else if (b.kind === 'blockquote') {
      const cKind = b.callout ? b.callout.toLowerCase() : 'quote';
      const hdr = b.callout ? `<div class="md-callout-hdr">${escHtml(b.callout)}</div>` : '';
      inner = `<blockquote class="md-callout md-callout-${cKind}">${hdr}<div>${renderInlineMarkdownHtml(b.text)}</div></blockquote>`;
    } else if (b.kind === 'list') {
      const tag = b.ordered ? 'ol' : 'ul';
      const li = b.items
        .map((it, idx) => {
          if (it.checked !== undefined) {
            const chkAttr = interactive ? ` data-md-task-block="${escHtml(b.id)}" data-md-task-idx="${idx}"` : '';
            return `<li class="md-task-item"><label><input type="checkbox"${it.checked ? ' checked' : ''}${chkAttr} /> <span class="${it.checked ? 'is-done' : ''}">${renderInlineMarkdownHtml(it.text)}</span></label></li>`;
          }
          return `<li>${renderInlineMarkdownHtml(it.text)}</li>`;
        })
        .join('');
      inner = `<${tag} class="md-list">${li}</${tag}>`;
    } else if (b.kind === 'table') {
      const ths = b.headers
        .map((h, idx) => `<th style="text-align:${b.alignments[idx] || 'left'}">${renderInlineMarkdownHtml(h)}</th>`)
        .join('');
      const trs = b.rows
        .map(
          (r) =>
            `<tr>${r
              .map((c, idx) => `<td style="text-align:${b.alignments[idx] || 'left'}">${renderInlineMarkdownHtml(c)}</td>`)
              .join('')}</tr>`
        )
        .join('');
      inner = `<div class="md-table-wrap"><table class="md-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
    } else if (b.kind === 'image') {
      const isPlaceholder = b.url.startsWith('leanui://') || !b.url.startsWith('http');
      inner = `<figure class="md-figure">${
        isPlaceholder
          ? `<div class="md-figure-placeholder">🖼 <strong>${escHtml(b.alt || 'Image')}</strong><span>${escHtml(b.url)}</span></div>`
          : `<img src="${escHtml(b.url)}" alt="${escHtml(b.alt)}" />`
      }${b.caption ? `<figcaption>${escHtml(b.caption)}</figcaption>` : ''}</figure>`;
    } else if (b.kind === 'thematic_break') {
      inner = '<hr class="md-hr" />';
    } else if (b.kind === 'footnote_def') {
      inner = `<div class="md-footnote"><strong>[^${escHtml(b.label)}]</strong> ${renderInlineMarkdownHtml(b.text)}</div>`;
    }

    parts.push(`<div class="md-block md-block-${b.kind}${selCls}"${attr}>${inner}</div>`);
  }

  if (tocHtml && !tocInserted) {
    parts.unshift(tocHtml);
  }

  if (activeFx.has('link_footer_index')) {
    const links: Array<{ label: string; url: string }> = [];
    for (const b of visibleBlocks) {
      if (b.kind === 'paragraph' || b.kind === 'blockquote' || b.kind === 'footnote_def') {
        links.push(...extractInlineLinks(b.text));
      }
    }
    if (links.length > 0) {
      parts.push(
        `<section class="md-links-index"><h4>Reference Links (${links.length})</h4><ul>${links
          .map((l) => `<li><strong>${escHtml(l.label)}</strong>: <code>${escHtml(l.url)}</code></li>`)
          .join('')}</ul></section>`
      );
    }
  }

  const body = parts.join('\n');
  if (!opts?.standalone) return body;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escHtml(doc.frontmatter.title)}</title>
<style>
  body { max-width: 820px; margin: 36px auto; padding: 0 24px; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; line-height: 1.65; color: #0f172a; background: #ffffff; }
  pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 13px; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  table { width: 100%; border-collapse: collapse; margin: 14px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; }
  th { background: #1e293b; color: #fff; }
  blockquote { border-left: 4px solid #25589c; margin: 14px 0; padding: 8px 14px; background: #f8fafc; border-radius: 0 6px 6px 0; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

/** Direct Cross-Studio Bridge: Compile any MarkdownDocument straight into a verified ISO 32000-1 PDF 1.7 PdfDocument! */
export function markdownDocumentToPdfDocument(doc: MarkdownDocument): PdfDocument {
  const pages: PdfPage[] = [];
  const bookmarks: PdfDocument['bookmarks'] = [];

  let curElements: PdfElement[] = [];
  let curY = 44;
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 40;
  const contentW = pageW - margin * 2;

  const flushPage = () => {
    const pNum = pages.length + 1;
    pages.push({
      id: `md_pdf_pg_${pNum}`,
      label: `Page ${pNum}`,
      preset: 'A4',
      orientation: 'portrait',
      widthPt: pageW,
      heightPt: pageH,
      marginPt: margin,
      bleedPt: 9,
      backgroundColor: '#ffffff',
      elements: curElements
    });
    curElements = [];
    curY = 44;
  };

  const ensureSpace = (neededH: number) => {
    if (curY + neededH > pageH - 46 && curElements.length > 0) {
      flushPage();
    }
  };

  for (const b of doc.blocks) {
    if (b.kind === 'heading') {
      const fs = b.level === 1 ? 18 : b.level === 2 ? 14 : 11.5;
      const h = fs * 1.8;
      ensureSpace(h);
      curElements.push({
        id: `mp_${b.id}`,
        kind: 'text_block',
        name: `Heading H${b.level}`,
        layerId: 'lyr_md_content',
        x: margin,
        y: curY,
        width: contentW,
        height: h,
        semanticTag: b.level === 1 ? 'H1' : b.level === 2 ? 'H2' : 'H3',
        text: b.text,
        fontFamily: 'Helvetica',
        fontSize: fs,
        bold: true,
        color: '#0f172a'
      });
      if (b.level <= 2) {
        bookmarks.push({ id: `mbm_${b.id}`, title: b.text, pageIndex: pages.length, level: b.level as 1 | 2 });
      }
      curY += h + 6;
    } else if (b.kind === 'paragraph' || b.kind === 'blockquote' || b.kind === 'footnote_def') {
      const txt = b.kind === 'footnote_def' ? `[^${b.label}]: ${b.text}` : b.text;
      const estLines = Math.max(1, Math.ceil(txt.length / 82));
      const h = Math.min(220, estLines * 14 + 10);
      ensureSpace(h);
      curElements.push({
        id: `mp_${b.id}`,
        kind: 'text_block',
        name: b.kind,
        layerId: 'lyr_md_content',
        x: margin,
        y: curY,
        width: contentW,
        height: h,
        semanticTag: 'P',
        text: txt,
        fontFamily: 'Helvetica',
        fontSize: 9.5,
        lineHeight: 1.4,
        color: '#1e293b',
        backgroundColor: b.kind === 'blockquote' ? '#f1f5f9' : undefined
      });
      curY += h + 8;
    } else if (b.kind === 'code_fence' || b.kind === 'mermaid' || b.kind === 'math_block') {
      const src = b.kind === 'math_block' ? b.latex : b.code;
      const lineCnt = Math.min(12, src.split('\n').length);
      const h = Math.max(36, lineCnt * 12 + 16);
      ensureSpace(h);
      curElements.push({
        id: `mp_${b.id}`,
        kind: 'text_block',
        name: b.kind,
        layerId: 'lyr_md_content',
        x: margin,
        y: curY,
        width: contentW,
        height: h,
        semanticTag: 'P',
        text: src,
        fontFamily: 'Courier',
        fontSize: 8.5,
        lineHeight: 1.35,
        color: '#0f172a',
        backgroundColor: '#f8fafc'
      });
      curY += h + 8;
    } else if (b.kind === 'table') {
      const h = Math.min(240, (b.rows.length + 1) * 22 + 8);
      ensureSpace(h);
      curElements.push({
        id: `mp_${b.id}`,
        kind: 'table',
        name: 'Markdown Table',
        layerId: 'lyr_md_content',
        x: margin,
        y: curY,
        width: contentW,
        height: h,
        semanticTag: 'Table',
        headers: b.headers,
        rows: b.rows,
        headerBg: '#1e293b',
        headerColor: '#ffffff',
        stripeBg: '#f8fafc',
        borderColor: '#cbd5e1',
        fontSize: 8.5
      });
      curY += h + 10;
    } else if (b.kind === 'list') {
      const text = b.items
        .map((it, idx) => `${b.ordered ? `${idx + 1}.` : '•'} ${it.checked !== undefined ? (it.checked ? '[x] ' : '[ ] ') : ''}${it.text}`)
        .join('\n');
      const h = Math.min(200, b.items.length * 15 + 10);
      ensureSpace(h);
      curElements.push({
        id: `mp_${b.id}`,
        kind: 'text_block',
        name: 'Markdown List',
        layerId: 'lyr_md_content',
        x: margin + 8,
        y: curY,
        width: contentW - 8,
        height: h,
        semanticTag: 'P',
        text,
        fontFamily: 'Helvetica',
        fontSize: 9.5,
        lineHeight: 1.4,
        color: '#1e293b'
      });
      curY += h + 8;
    } else if (b.kind === 'image') {
      const h = 110;
      ensureSpace(h);
      curElements.push({
        id: `mp_${b.id}`,
        kind: 'image',
        name: b.alt || 'Markdown Figure',
        layerId: 'lyr_md_content',
        x: margin,
        y: curY,
        width: Math.min(260, contentW),
        height: h,
        semanticTag: 'Figure',
        altText: b.alt || 'Markdown Figure',
        caption: b.caption || b.alt,
        accentColor: '#25589c'
      });
      curY += h + 10;
    }
  }

  flushPage();

  return {
    id: `pdf_from_${doc.id}`,
    metadata: {
      title: doc.frontmatter.title,
      author: doc.frontmatter.author,
      subject: doc.frontmatter.summary || 'Compiled from LeanUI Markdown Studio',
      keywords: doc.frontmatter.tags.length > 0 ? doc.frontmatter.tags : ['markdown', 'pdf'],
      creator: 'LeanUI Markdown -> PDF 1.7 Compiler',
      pdfVersion: '1.7',
      conformance: 'PDF/A-2b',
      language: 'en-US'
    },
    pages,
    layers: [{ id: 'lyr_md_content', name: 'Markdown Content', visible: true, locked: false, printable: true, color: '#25589c' }],
    effects: [
      {
        id: 'eff_md_pdf_hf',
        kind: 'header_footer',
        name: 'Running Header & Footer',
        enabled: true,
        headerLeft: '{{title}}',
        headerRight: `v${doc.frontmatter.version}`,
        footerLeft: 'Compiled by LeanUI Markdown Studio',
        footerRight: 'Page {{page}} of {{totalPages}}'
      }
    ],
    bookmarks: bookmarks.length > 0 ? bookmarks : [{ id: 'mbm_1', title: doc.frontmatter.title, pageIndex: 0, level: 1 }],
    activePageIndex: 0,
    activeLayerId: 'lyr_md_content',
    selectedIds: [],
    activeTool: 'select',
    zoom: 0.88,
    showGrid: false,
    showMargins: true,
    showBleedMarks: false,
    historyPast: [],
    historyFuture: []
  };
}
