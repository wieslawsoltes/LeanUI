import { ExprEngine } from '../expr/index.js';
import type {
  DocCalloutNode,
  DocParagraphNode,
  DocSectionNode,
  DocTableNode,
  RichDocumentNode,
  RichTextBlock,
  RichTextDocumentAst,
  RichTextInline,
  RuntimeRecord,
  RuntimeStateMap,
  SpecGraph
} from '../types.js';
import { escapeHtml } from '../utils.js';

export interface RichDocumentMetrics {
  wordCount: number;
  charCount: number;
  readingTimeMin: number;
  headingCount: number;
  blockCount: number;
  tableCount: number;
}

export interface TocEntry {
  id: string;
  level: number;
  text: string;
}

export function isSafeDocUrl(url: string | undefined): boolean {
  const trimmed = String(url ?? '').trim();
  if (!trimmed) return true;
  if (/^(https?:|mailto:|#|\/)/i.test(trimmed)) return true;
  if (/^(javascript:|vbscript:|data:text\/html)/i.test(trimmed)) return false;
  // Allow relative URLs without protocol schemes
  return !/^[a-z][a-z0-9+.-]*:/i.test(trimmed);
}

/**
 * Interpolate `{stateVar}` or `{expr}` tokens in rich text strings against live `RuntimeStateMap`.
 */
export function interpolateDocText(raw: string | undefined, env: RuntimeStateMap): string {
  if (!raw) return '';
  return raw.replace(/\{([^{}]+)\}/g, (match, exprStr: string) => {
    const key = exprStr.trim();
    if (!key) return match;
    if (key in env) {
      const v = env[key];
      return Array.isArray(v) ? `${v.length} items` : String(v);
    }
    try {
      const ast = ExprEngine.parse(key);
      const val = ExprEngine.evaluate(ast, env);
      return val !== undefined ? String(val) : match;
    } catch {
      return match;
    }
  });
}

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

/**
 * Parse inline markdown syntax (`**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `[label](href)`, `<u>underline</u>`)
 * into typed `RichTextInline[]` primitives.
 */
export function parseInlineMarkdown(text: string): RichTextInline[] {
  const out: RichTextInline[] = [];
  if (!text) return out;
  const regex =
    /(\*\*([^*]+)\*\*|~~([^~]+)~~|`([^`]+)`|<u>([^<]+)<\/u>|\[([^\]]+)\]\(([^)]+)\)|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) {
      out.push({ kind: 'text', text: text.slice(lastIndex, m.index) });
    }
    if (m[2] !== undefined) {
      out.push({ kind: 'text', text: m[2], bold: true });
    } else if (m[3] !== undefined) {
      out.push({ kind: 'text', text: m[3], strikethrough: true });
    } else if (m[4] !== undefined) {
      out.push({ kind: 'text', text: m[4], code: true });
    } else if (m[5] !== undefined) {
      out.push({ kind: 'text', text: m[5], underline: true });
    } else if (m[6] !== undefined && m[7] !== undefined) {
      out.push({ kind: 'link', text: m[6], href: isSafeDocUrl(m[7]) ? m[7] : '#' });
    } else if (m[8] !== undefined) {
      out.push({ kind: 'text', text: m[8], italic: true });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    out.push({ kind: 'text', text: text.slice(lastIndex) });
  }
  return out;
}

export function serializeInlinesToMarkdown(inlines: readonly RichTextInline[]): string {
  return inlines
    .map((inl) => {
      if (inl.kind === 'line_break') return '  \n';
      if (inl.kind === 'link') return `[${inl.text}](${inl.href || '#'})`;
      if (inl.kind === 'badge') return `\`[${inl.text}]\``;
      if (inl.kind === 'variable') return `{${inl.expr || inl.text}}`;
      if (inl.kind === 'footnote_ref') return `[^${inl.id || inl.text}]`;
      let t = inl.text || '';
      if (inl.code) t = `\`${t}\``;
      if (inl.bold) t = `**${t}**`;
      if (inl.italic) t = `*${t}*`;
      if (inl.strikethrough) t = `~~${t}~~`;
      if (inl.underline) t = `<u>${t}</u>`;
      return t;
    })
    .join('');
}

export function serializeInlinesToPlainText(inlines: readonly RichTextInline[]): string {
  return inlines
    .map((inl) => {
      if (inl.kind === 'line_break') return '\n';
      return inl.text || '';
    })
    .join('');
}

export function renderInlinesToHtml(inlines: readonly RichTextInline[]): string {
  return inlines
    .map((inl) => {
      if (inl.kind === 'line_break') return '<br />';
      if (inl.kind === 'link') {
        const safeHref = isSafeDocUrl(inl.href) ? inl.href || '#' : '#';
        return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(inl.text)}</a>`;
      }
      if (inl.kind === 'badge') {
        return `<span class="rtd-badge rtd-badge-${escapeHtml(inl.variant || 'info')}">${escapeHtml(inl.text)}</span>`;
      }
      if (inl.kind === 'variable') {
        return `<span class="rtd-var">${escapeHtml(inl.text)}</span>`;
      }
      if (inl.kind === 'footnote_ref') {
        return `<sup class="rtd-fn-ref">[${escapeHtml(inl.id || inl.text)}]</sup>`;
      }
      let html = escapeHtml(inl.text || '');
      if (inl.code) html = `<code>${html}</code>`;
      if (inl.bold) html = `<strong>${html}</strong>`;
      if (inl.italic) html = `<em>${html}</em>`;
      if (inl.underline) html = `<u>${html}</u>`;
      if (inl.strikethrough) html = `<s>${html}</s>`;
      if (inl.superscript) html = `<sup>${html}</sup>`;
      if (inl.subscript) html = `<sub>${html}</sub>`;
      const styles: string[] = [];
      if (inl.colorHex) styles.push(`color:${escapeHtml(inl.colorHex)}`);
      if (inl.highlightHex) styles.push(`background:${escapeHtml(inl.highlightHex)};padding:0 3px;border-radius:3px`);
      if (inl.fontSizePx) styles.push(`font-size:${Math.max(10, Math.min(72, inl.fontSizePx))}px`);
      if (styles.length) html = `<span style="${styles.join(';')}">${html}</span>`;
      return html;
    })
    .join('');
}

/**
 * Parse a Markdown document string into structured `RichTextBlock[]` common primitives.
 */
export function parseMarkdownToBlocks(markdown: string | undefined): RichTextBlock[] {
  if (!markdown || !markdown.trim()) return [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: RichTextBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Page break comment
    if (/^<!--\s*page[-_]?break\s*-->$/i.test(trimmed) || trimmed === '===PAGEBREAK===') {
      blocks.push({ kind: 'page_break' });
      i++;
      continue;
    }

    // TOC marker
    if (/^\[TOC\]$/i.test(trimmed)) {
      blocks.push({ kind: 'toc', title: 'Table of Contents' });
      i++;
      continue;
    }

    // Horizontal divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'divider', style: 'solid' });
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = trimmed.match(/^```([\w-]*)/);
    if (fenceMatch) {
      const language = fenceMatch[1] || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ kind: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Heading (# .. ######)
    const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const level = Math.min(6, Math.max(1, hMatch[1].length)) as 1 | 2 | 3 | 4 | 5 | 6;
      const text = hMatch[2].trim();
      blocks.push({
        kind: 'heading',
        level,
        id: slugifyHeading(text),
        align: 'left',
        inlines: parseInlineMarkdown(text)
      });
      i++;
      continue;
    }

    // Callout (> [!INFO|TIP|WARNING|DANGER|NOTE] Title) or Blockquote
    if (trimmed.startsWith('>')) {
      const calloutMatch = trimmed.match(/^>\s*\[!(INFO|TIP|WARNING|DANGER|NOTE)\]\s*(.*)$/i);
      if (calloutMatch) {
        const variant = calloutMatch[1].toLowerCase() as 'info' | 'tip' | 'warning' | 'danger' | 'note';
        const title = calloutMatch[2].trim() || variant.toUpperCase();
        const bodyLines: string[] = [];
        i++;
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          bodyLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        blocks.push({
          kind: 'callout',
          variant,
          title,
          inlines: parseInlineMarkdown(bodyLines.join(' ').trim() || title)
        });
        continue;
      }
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({
        kind: 'blockquote',
        inlines: parseInlineMarkdown(qLines.join(' '))
      });
      continue;
    }

    // Markdown pipe table
    if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())) {
      const splitRow = (line: string) =>
        line
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = splitRow(trimmed);
      const sepCells = splitRow(lines[i + 1]);
      const aligns = sepCells.map((c): 'left' | 'center' | 'right' =>
        c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : 'left'
      );
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ kind: 'table', headers, rows, aligns, striped: true });
      continue;
    }

    // Checklist (- [ ] / - [x])
    if (/^[-*+]\s+\[([ xX])\]\s+/.test(trimmed)) {
      const items: Array<{ text: string; checked?: boolean; inlines?: RichTextInline[] }> = [];
      while (i < lines.length && /^[-*+]\s+\[([ xX])\]\s+/.test(lines[i].trim())) {
        const cm = lines[i].trim().match(/^[-*+]\s+\[([ xX])\]\s+(.+)$/)!;
        const txt = cm[2].trim();
        items.push({ text: txt, checked: cm[1].toLowerCase() === 'x', inlines: parseInlineMarkdown(txt) });
        i++;
      }
      blocks.push({ kind: 'list', listStyle: 'checklist', items });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: Array<{ text: string; inlines?: RichTextInline[] }> = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const txt = lines[i].trim().replace(/^[-*+]\s+/, '');
        items.push({ text: txt, inlines: parseInlineMarkdown(txt) });
        i++;
      }
      blocks.push({ kind: 'list', listStyle: 'bullet', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ text: string; inlines?: RichTextInline[] }> = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const txt = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push({ text: txt, inlines: parseInlineMarkdown(txt) });
        i++;
      }
      blocks.push({ kind: 'list', listStyle: 'numbered', items });
      continue;
    }

    // Image ![alt](src)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      blocks.push({
        kind: 'image',
        alt: imgMatch[1] || 'Figure',
        src: isSafeDocUrl(imgMatch[2]) ? imgMatch[2] : '',
        caption: imgMatch[1] || ''
      });
      i++;
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    const pLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|>|```|[-*+]\s|\d+\.\s|-{3,}|!\[|<!--\s*page)/i.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    blocks.push({
      kind: 'paragraph',
      align: 'left',
      inlines: parseInlineMarkdown(pLines.join(' '))
    });
  }

  return blocks;
}

export function serializeBlocksToMarkdown(blocks: readonly RichTextBlock[]): string {
  return blocks
    .map((b) => {
      switch (b.kind) {
        case 'heading':
          return `${'#'.repeat(b.level)} ${serializeInlinesToMarkdown(b.inlines)}`;
        case 'paragraph':
          return serializeInlinesToMarkdown(b.inlines);
        case 'blockquote':
          return `> ${serializeInlinesToMarkdown(b.inlines)}${b.cite ? `\n> — ${b.cite}` : ''}`;
        case 'callout':
          return `> [!${(b.variant || 'info').toUpperCase()}] ${b.title}\n> ${serializeInlinesToMarkdown(b.inlines)}`;
        case 'list':
          return (b.items || [])
            .map((it, idx) => {
              const txt = it.inlines ? serializeInlinesToMarkdown(it.inlines) : it.text;
              if (b.listStyle === 'checklist') return `- [${it.checked ? 'x' : ' '}] ${txt}`;
              if (b.listStyle === 'numbered') return `${idx + 1}. ${txt}`;
              return `- ${txt}`;
            })
            .join('\n');
        case 'code':
          return `\`\`\`${b.language || ''}\n${b.code || ''}\n\`\`\``;
        case 'table': {
          const hdr = `| ${(b.headers || []).join(' | ')} |`;
          const sep = `| ${(b.headers || []).map((_, idx) => (b.aligns?.[idx] === 'right' ? '---:' : b.aligns?.[idx] === 'center' ? ':---:' : '---')).join(' | ')} |`;
          const rows = (b.rows || []).map((r) => `| ${r.join(' | ')} |`).join('\n');
          return [hdr, sep, rows].filter(Boolean).join('\n');
        }
        case 'image':
          return `![${b.alt || b.caption || 'Figure'}](${b.src || ''})`;
        case 'columns':
          return (b.columns || []).map((col) => serializeBlocksToMarkdown(col)).join('\n\n');
        case 'divider':
          return '---';
        case 'page_break':
          return '<!-- pagebreak -->';
        case 'toc':
          return '[TOC]';
      }
    })
    .join('\n\n');
}

export function extractDocumentToc(blocks: readonly RichTextBlock[]): TocEntry[] {
  const toc: TocEntry[] = [];
  const visit = (list: readonly RichTextBlock[]) => {
    for (const b of list) {
      if (b.kind === 'heading') {
        const text = serializeInlinesToPlainText(b.inlines).trim();
        toc.push({ id: b.id || slugifyHeading(text), level: b.level, text });
      } else if (b.kind === 'columns') {
        (b.columns || []).forEach(visit);
      }
    }
  };
  visit(blocks);
  return toc;
}

export function computeRichDocumentMetrics(blocks: readonly RichTextBlock[]): RichDocumentMetrics {
  let words = 0;
  let chars = 0;
  let headingCount = 0;
  let tableCount = 0;
  let blockCount = 0;

  const countStr = (s: string) => {
    const t = s.trim();
    if (!t) return;
    chars += t.length;
    words += t.split(/\s+/).filter(Boolean).length;
  };

  const visit = (list: readonly RichTextBlock[]) => {
    for (const b of list) {
      blockCount++;
      if (b.kind === 'heading') {
        headingCount++;
        countStr(serializeInlinesToPlainText(b.inlines));
      } else if (b.kind === 'paragraph' || b.kind === 'blockquote') {
        countStr(serializeInlinesToPlainText(b.inlines));
      } else if (b.kind === 'callout') {
        countStr(b.title);
        countStr(serializeInlinesToPlainText(b.inlines));
      } else if (b.kind === 'list') {
        (b.items || []).forEach((it) => countStr(it.inlines ? serializeInlinesToPlainText(it.inlines) : it.text));
      } else if (b.kind === 'code') {
        countStr(b.code || '');
      } else if (b.kind === 'table') {
        tableCount++;
        (b.headers || []).forEach(countStr);
        (b.rows || []).forEach((r) => r.forEach(countStr));
      } else if (b.kind === 'columns') {
        (b.columns || []).forEach(visit);
      }
    }
  };

  visit(blocks);
  return {
    wordCount: words,
    charCount: chars,
    readingTimeMin: Math.max(1, Math.ceil(words / 200)),
    headingCount,
    blockCount,
    tableCount
  };
}

function resolveDocNodeToBlocks(
  node: DocSectionNode | DocParagraphNode | DocTableNode | DocCalloutNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  visited: Set<string>
): RichTextBlock[] {
  if (visited.has(node.id)) return [];
  visited.add(node.id);

  if (node.kind === 'doc_section') {
    const out: RichTextBlock[] = [];
    if (node.pageBreakBefore) out.push({ kind: 'page_break' });
    const headingText = interpolateDocText(node.heading || node.name, env);
    const lvl = Math.min(6, Math.max(1, node.headingLevel || 2)) as 1 | 2 | 3 | 4 | 5 | 6;
    out.push({
      kind: 'heading',
      level: lvl,
      id: slugifyHeading(headingText),
      align: node.align || 'left',
      inlines: parseInlineMarkdown(headingText)
    });
    if (node.bodyMarkdown?.trim()) {
      const bodyBlocks = parseMarkdownToBlocks(interpolateDocText(node.bodyMarkdown, env));
      if ((node.columns || 1) > 1 && bodyBlocks.length >= 2) {
        const colCount = (node.columns === 3 ? 3 : 2) as 2 | 3;
        const cols: RichTextBlock[][] = Array.from({ length: colCount }, () => []);
        bodyBlocks.forEach((b, idx) => cols[idx % colCount].push(b));
        out.push({ kind: 'columns', columnCount: colCount, columns: cols });
      } else {
        out.push(...bodyBlocks);
      }
    }
    // Recursively append child DocBlock nodes wired into `children`
    const childNodes = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'children')
      .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is DocSectionNode | DocParagraphNode | DocTableNode | DocCalloutNode =>
        Boolean(n && (n.kind === 'doc_section' || n.kind === 'doc_paragraph' || n.kind === 'doc_table' || n.kind === 'doc_callout'))
      )
      .sort((a, b) => a.y - b.y);
    for (const ch of childNodes) {
      out.push(...resolveDocNodeToBlocks(ch, graph, env, visited));
    }
    return out;
  }

  if (node.kind === 'doc_paragraph') {
    const text = interpolateDocText(node.text || '', env);
    const mkInlines = (): RichTextInline[] => {
      if (node.linkHref) {
        return [{ kind: 'link', text: text || node.linkHref, href: node.linkHref }];
      }
      const parsed = parseInlineMarkdown(text);
      return parsed.map((inl) =>
        inl.kind === 'text'
          ? {
              ...inl,
              bold: inl.bold || node.bold,
              italic: inl.italic || node.italic,
              underline: inl.underline || node.underline,
              colorHex: node.colorHex || inl.colorHex,
              highlightHex: node.highlightHex || inl.highlightHex
            }
          : inl
      );
    };
    const bk = node.blockKind || 'paragraph';
    if (bk === 'divider') return [{ kind: 'divider', style: 'solid' }];
    if (bk === 'page_break') return [{ kind: 'page_break' }];
    if (bk === 'toc') return [{ kind: 'toc', title: text || 'Table of Contents' }];
    if (bk === 'code') return [{ kind: 'code', language: node.codeLang || 'lean4', code: text }];
    if (bk === 'blockquote') return [{ kind: 'blockquote', inlines: mkInlines() }];
    if (bk === 'callout') {
      return [
        {
          kind: 'callout',
          variant: node.calloutVariant || 'info',
          title: interpolateDocText(node.calloutTitle || node.name, env),
          inlines: mkInlines()
        }
      ];
    }
    if (bk === 'bullet_list' || bk === 'numbered_list' || bk === 'checklist') {
      const listStyle = bk === 'bullet_list' ? 'bullet' : bk === 'numbered_list' ? 'numbered' : 'checklist';
      const items = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const chk = l.match(/^\[([ xX])\]\s*(.*)$/);
          if (chk) return { text: chk[2], checked: chk[1].toLowerCase() === 'x', inlines: parseInlineMarkdown(chk[2]) };
          return { text: l, checked: false, inlines: parseInlineMarkdown(l) };
        });
      return [{ kind: 'list', listStyle, items }];
    }
    return [{ kind: 'paragraph', align: node.align || 'left', inlines: mkInlines() }];
  }

  if (node.kind === 'doc_table') {
    const rowsEdge = graph.edges.find((e) => e.toNode === node.id && e.toPort === 'rows');
    const rowsSrc = rowsEdge ? graph.nodes.find((n) => n.id === rowsEdge.fromNode) : null;
    const liveRecords = rowsSrc && Array.isArray(env[rowsSrc.name]) ? (env[rowsSrc.name] as RuntimeRecord[]) : null;

    let headers = (node.headers || []).map((h) => interpolateDocText(h, env));
    let rows: string[][] = [];

    if (liveRecords && liveRecords.length > 0) {
      const keys = Object.keys(liveRecords[0]);
      if (!headers.length) headers = keys;
      rows = liveRecords.map((rec) =>
        headers.map((h, idx) => {
          const matchKey = keys.find((k) => k.toLowerCase() === h.toLowerCase()) || keys[idx];
          return matchKey !== undefined ? String(rec[matchKey] ?? '') : '';
        })
      );
    } else {
      rows = (node.staticRows || []).map((r) => r.map((c) => interpolateDocText(c, env)));
    }
    return [
      {
        kind: 'table',
        caption: interpolateDocText(node.caption || '', env),
        headers: headers.length ? headers : ['Item', 'Value'],
        rows,
        striped: node.striped !== false
      }
    ];
  }

  // doc_callout
  const body = interpolateDocText(node.body || '', env);
  const title = interpolateDocText(node.title || node.name, env);
  const citeOrCaption = interpolateDocText(node.citeOrCaption || '', env);
  if (node.calloutKind === 'quote') {
    return [{ kind: 'blockquote', cite: citeOrCaption, inlines: parseInlineMarkdown(body) }];
  }
  if (node.calloutKind === 'figure') {
    return [
      {
        kind: 'image',
        src: isSafeDocUrl(node.imageSrc) ? node.imageSrc || '' : '',
        alt: title,
        caption: citeOrCaption || title
      }
    ];
  }
  const variant: 'info' | 'tip' | 'warning' | 'danger' | 'note' =
    node.calloutKind === 'tip' || node.calloutKind === 'warning' || node.calloutKind === 'danger'
      ? node.calloutKind
      : node.calloutKind === 'signature'
        ? 'note'
        : 'info';
  return [
    {
      kind: 'callout',
      variant,
      title,
      inlines: parseInlineMarkdown(citeOrCaption ? `${body} — *${citeOrCaption}*` : body)
    }
  ];
}

/**
 * Compose a complete, reactive `RichTextDocumentAst` from a `RichDocumentNode`, its inline Markdown/blocks,
 * and all wired `doc_section`, `doc_paragraph`, `doc_table`, and `doc_callout` primitive nodes.
 */
export function composeRichDocumentAst(
  docNode: RichDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): RichTextDocumentAst {
  const blocks: RichTextBlock[] = [];

  if (docNode.showOutline) {
    blocks.push({ kind: 'toc', title: 'Contents' });
  }

  // 1. Inline Markdown source (if edited via WYSIWYG/Markdown)
  if (docNode.markdownSource?.trim()) {
    blocks.push(...parseMarkdownToBlocks(interpolateDocText(docNode.markdownSource, env)));
  }

  // 2. Inline structured blocks
  if (Array.isArray(docNode.blocks) && docNode.blocks.length > 0) {
    for (const blk of docNode.blocks) {
      if (blk.kind === 'paragraph' || blk.kind === 'heading' || blk.kind === 'blockquote') {
        blocks.push({
          ...blk,
          inlines: blk.inlines.map((inl) => ({ ...inl, text: interpolateDocText(inl.text, env) }))
        });
      } else if (blk.kind === 'callout') {
        blocks.push({
          ...blk,
          title: interpolateDocText(blk.title, env),
          inlines: blk.inlines.map((inl) => ({ ...inl, text: interpolateDocText(inl.text, env) }))
        });
      } else {
        blocks.push(blk);
      }
    }
  }

  // 3. Wired composable primitive nodes (`doc_section`, `doc_paragraph`, `doc_table`, `doc_callout`)
  const visited = new Set<string>();
  const wiredBlocks = graph.edges
    .filter((e) => e.toNode === docNode.id && e.toPort === 'blocks')
    .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
    .filter((n): n is DocSectionNode | DocParagraphNode | DocTableNode | DocCalloutNode =>
      Boolean(n && (n.kind === 'doc_section' || n.kind === 'doc_paragraph' || n.kind === 'doc_table' || n.kind === 'doc_callout'))
    )
    .sort((a, b) => a.y - b.y);

  for (const child of wiredBlocks) {
    blocks.push(...resolveDocNodeToBlocks(child, graph, env, visited));
  }

  return {
    title: interpolateDocText(docNode.title || docNode.name, env),
    subtitle: interpolateDocText(docNode.subtitle || '', env),
    author: interpolateDocText(docNode.author || '', env),
    pageSize: docNode.pageSize || 'fluid',
    theme: docNode.docTheme || 'editorial',
    fontFamily: docNode.fontFamily || (docNode.docTheme === 'editorial' ? 'Georgia, Cambria, serif' : 'Inter, system-ui, sans-serif'),
    baseFontSizePx: docNode.baseFontSizePx || 14,
    lineHeight: docNode.lineHeight || 1.65,
    showToc: Boolean(docNode.showOutline),
    showWordCount: docNode.showWordCount !== false,
    blocks
  };
}

function renderBlockToHtml(block: RichTextBlock, toc: TocEntry[]): string {
  switch (block.kind) {
    case 'heading': {
      const tag = `h${block.level}`;
      const idAttr = block.id ? ` id="${escapeHtml(block.id)}"` : '';
      const align = block.align && block.align !== 'left' ? ` style="text-align:${block.align}"` : '';
      return `<${tag}${idAttr}${align}>${renderInlinesToHtml(block.inlines)}</${tag}>`;
    }
    case 'paragraph': {
      const align = block.align && block.align !== 'left' ? ` style="text-align:${block.align}"` : '';
      return `<p${align}>${renderInlinesToHtml(block.inlines)}</p>`;
    }
    case 'blockquote':
      return `<blockquote><p>${renderInlinesToHtml(block.inlines)}</p>${block.cite ? `<cite>— ${escapeHtml(block.cite)}</cite>` : ''}</blockquote>`;
    case 'callout':
      return `<aside class="rtd-callout rtd-callout-${escapeHtml(block.variant || 'info')}"><div class="rtd-callout-title">${escapeHtml(block.title)}</div><div class="rtd-callout-body">${renderInlinesToHtml(block.inlines)}</div></aside>`;
    case 'list': {
      if (block.listStyle === 'checklist') {
        const items = (block.items || [])
          .map(
            (it, idx) =>
              `<li class="rtd-check-item"><label><input type="checkbox" data-rtd-check="${idx}"${it.checked ? ' checked' : ''} /> <span>${it.inlines ? renderInlinesToHtml(it.inlines) : escapeHtml(it.text)}</span></label></li>`
          )
          .join('');
        return `<ul class="rtd-checklist">${items}</ul>`;
      }
      const tag = block.listStyle === 'numbered' ? 'ol' : 'ul';
      const items = (block.items || [])
        .map((it) => `<li>${it.inlines ? renderInlinesToHtml(it.inlines) : escapeHtml(it.text)}</li>`)
        .join('');
      return `<${tag}>${items}</${tag}>`;
    }
    case 'code':
      return `<figure class="rtd-code"><div class="rtd-code-lang">${escapeHtml(block.language || 'text')}</div><pre><code>${escapeHtml(block.code || '')}</code></pre>${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''}</figure>`;
    case 'table': {
      const cap = block.caption ? `<caption>${escapeHtml(block.caption)}</caption>` : '';
      const thead = `<thead><tr>${(block.headers || []).map((h, i) => `<th style="text-align:${block.aligns?.[i] || 'left'}">${escapeHtml(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${(block.rows || []).map((r) => `<tr>${r.map((c, i) => `<td style="text-align:${block.aligns?.[i] || 'left'}">${renderInlinesToHtml(parseInlineMarkdown(c))}</td>`).join('')}</tr>`).join('')}</tbody>`;
      return `<div class="rtd-table-wrap"><table class="rtd-table${block.striped ? ' striped' : ''}">${cap}${thead}${tbody}</table></div>`;
    }
    case 'image':
      return `<figure class="rtd-figure">${block.src ? `<img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt || '')}" style="max-width:${block.widthPct || 100}%" />` : `<div class="rtd-img-placeholder">${escapeHtml(block.alt || 'Figure')}</div>`}${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''}</figure>`;
    case 'columns':
      return `<div class="rtd-columns cols-${block.columnCount || 2}">${(block.columns || []).map((col) => `<div class="rtd-col">${col.map((b) => renderBlockToHtml(b, toc)).join('\n')}</div>`).join('\n')}</div>`;
    case 'divider':
      return `<hr class="rtd-divider rtd-divider-${escapeHtml(block.style || 'solid')}" />`;
    case 'page_break':
      return `<div class="rtd-page-break" aria-label="Page break"><span>Page Break</span></div>`;
    case 'toc': {
      if (!toc.length) return '';
      const items = toc
        .map((t) => `<li class="rtd-toc-lvl-${t.level}"><a href="#${escapeHtml(t.id)}">${escapeHtml(t.text)}</a></li>`)
        .join('');
      return `<nav class="rtd-toc" aria-label="Table of Contents"><div class="rtd-toc-title">${escapeHtml(block.title || 'Contents')}</div><ul>${items}</ul></nav>`;
    }
  }
}

export function renderRichDocumentBodyHtml(ast: RichTextDocumentAst): string {
  const toc = extractDocumentToc(ast.blocks);
  const headerHtml = `
    <header class="rtd-doc-header">
      <h1>${escapeHtml(ast.title)}</h1>
      ${ast.subtitle ? `<p class="rtd-subtitle">${escapeHtml(ast.subtitle)}</p>` : ''}
      ${ast.author ? `<div class="rtd-meta">By ${escapeHtml(ast.author)}</div>` : ''}
    </header>
  `;
  const bodyHtml = ast.blocks.map((b) => renderBlockToHtml(b, toc)).join('\n');
  return `${headerHtml}\n<div class="rtd-doc-body">${bodyHtml}</div>`;
}

const STANDALONE_DOC_CSS = `
  body { margin: 0; padding: 32px 20px; background: #f8fafc; color: #0f172a; font-family: Inter, system-ui, sans-serif; }
  .rtd-paper { max-width: 820px; margin: 0 auto; background: #ffffff; padding: 48px 56px; border-radius: 12px; box-shadow: 0 8px 30px rgba(15,23,42,0.08); }
  .rtd-paper.page-a4 { max-width: 210mm; }
  .rtd-paper.page-letter { max-width: 8.5in; }
  .rtd-paper.theme-editorial { font-family: Georgia, Cambria, "Times New Roman", serif; }
  .rtd-paper.theme-technical { font-family: Inter, system-ui, sans-serif; }
  .rtd-paper.theme-executive { font-family: "Plus Jakarta Sans", Inter, system-ui, sans-serif; border-top: 6px solid #1e40af; }
  h1, h2, h3, h4, h5, h6 { text-wrap: balance; color: #0f172a; line-height: 1.25; margin-top: 1.3em; margin-bottom: 0.45em; }
  .rtd-doc-header h1 { margin-top: 0; font-size: 2rem; }
  .rtd-subtitle { font-size: 1.1rem; color: #475569; margin: 0 0 8px; }
  .rtd-meta { font-size: 0.85rem; color: #64748b; padding-bottom: 16px; border-bottom: 1px solid #e2e8f0; margin-bottom: 24px; }
  p, blockquote, li { text-wrap: pretty; line-height: 1.65; }
  blockquote { border-left: 4px solid #3b82f6; margin: 16px 0; padding: 8px 16px; background: #f8fafc; color: #334155; }
  .rtd-callout { border-left: 4px solid #3b82f6; background: #eff6ff; padding: 12px 16px; border-radius: 0 8px 8px 0; margin: 16px 0; }
  .rtd-callout-tip { border-color: #10b981; background: #ecfdf5; }
  .rtd-callout-warning { border-color: #f59e0b; background: #fffbeb; }
  .rtd-callout-danger { border-color: #ef4444; background: #fef2f2; }
  .rtd-callout-title { font-weight: 700; margin-bottom: 4px; }
  .rtd-table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 0.92rem; }
  .rtd-table th, .rtd-table td { border: 1px solid #cbd5e1; padding: 8px 10px; }
  .rtd-table th { background: #f1f5f9; font-weight: 700; }
  .rtd-table.striped tbody tr:nth-child(even) { background: #f8fafc; }
  .rtd-code pre { background: #0f172a; color: #e2e8f0; padding: 14px; border-radius: 8px; overflow-x: auto; font-size: 0.86rem; }
  .rtd-columns { display: grid; gap: 20px; margin: 16px 0; }
  .rtd-columns.cols-2 { grid-template-columns: 1fr 1fr; }
  .rtd-columns.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
  .rtd-toc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; }
  .rtd-toc-title { font-weight: 700; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin-bottom: 6px; }
  .rtd-toc ul { list-style: none; padding-left: 0; margin: 0; }
  .rtd-toc li { margin: 3px 0; }
  .rtd-toc a { color: #2563eb; text-decoration: none; }
  .rtd-page-break { border-top: 2px dashed #cbd5e1; margin: 28px 0; text-align: center; font-size: 11px; color: #94a3b8; }
  @media print {
    body { background: #fff; padding: 0; }
    .rtd-paper { box-shadow: none; padding: 0; max-width: 100%; }
    .rtd-page-break { break-after: page; page-break-after: always; border: 0; visibility: hidden; height: 0; margin: 0; }
  }
`;

export function exportDocumentToHtml(ast: RichTextDocumentAst): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(ast.title)}</title>
  <style>${STANDALONE_DOC_CSS}</style>
</head>
<body>
  <article class="rtd-paper page-${escapeHtml(ast.pageSize)} theme-${escapeHtml(ast.theme)}">
    ${renderRichDocumentBodyHtml(ast)}
  </article>
</body>
</html>`;
}

export function exportDocumentToWordHtml(ast: RichTextDocumentAst): string {
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(ast.title)}</title>
  <style>${STANDALONE_DOC_CSS}</style>
</head>
<body>
  <div class="rtd-paper page-${escapeHtml(ast.pageSize)} theme-${escapeHtml(ast.theme)}">
    ${renderRichDocumentBodyHtml(ast)}
  </div>
</body>
</html>`;
}

export function exportDocumentToMarkdown(ast: RichTextDocumentAst): string {
  const fm = [
    '---',
    `title: ${JSON.stringify(ast.title)}`,
    ast.subtitle ? `subtitle: ${JSON.stringify(ast.subtitle)}` : null,
    ast.author ? `author: ${JSON.stringify(ast.author)}` : null,
    `theme: ${ast.theme}`,
    `pageSize: ${ast.pageSize}`,
    '---',
    ''
  ]
    .filter((l) => l !== null)
    .join('\n');
  return `${fm}# ${ast.title}\n\n${serializeBlocksToMarkdown(ast.blocks)}\n`;
}

export function exportDocumentToPlainText(ast: RichTextDocumentAst): string {
  const lines: string[] = [ast.title.toUpperCase(), '='.repeat(Math.min(72, Math.max(8, ast.title.length)))];
  if (ast.subtitle) lines.push(ast.subtitle);
  if (ast.author) lines.push(`Author: ${ast.author}`);
  lines.push('');

  const visit = (blocks: readonly RichTextBlock[]) => {
    for (const b of blocks) {
      if (b.kind === 'heading') {
        const t = serializeInlinesToPlainText(b.inlines);
        lines.push('', t, '-'.repeat(Math.min(60, Math.max(4, t.length))));
      } else if (b.kind === 'paragraph') {
        lines.push(serializeInlinesToPlainText(b.inlines), '');
      } else if (b.kind === 'blockquote') {
        lines.push(`  "${serializeInlinesToPlainText(b.inlines)}"${b.cite ? ` — ${b.cite}` : ''}`, '');
      } else if (b.kind === 'callout') {
        lines.push(`[${(b.variant || 'info').toUpperCase()}] ${b.title}: ${serializeInlinesToPlainText(b.inlines)}`, '');
      } else if (b.kind === 'list') {
        (b.items || []).forEach((it, idx) => {
          const t = it.inlines ? serializeInlinesToPlainText(it.inlines) : it.text;
          const prefix = b.listStyle === 'checklist' ? (it.checked ? '[x] ' : '[ ] ') : b.listStyle === 'numbered' ? `${idx + 1}. ` : '• ';
          lines.push(`  ${prefix}${t}`);
        });
        lines.push('');
      } else if (b.kind === 'code') {
        lines.push(`--- ${b.language || 'code'} ---`, b.code || '', '---', '');
      } else if (b.kind === 'table') {
        lines.push((b.headers || []).join(' | '));
        lines.push((b.headers || []).map(() => '---').join('-+-'));
        (b.rows || []).forEach((r) => lines.push(r.join(' | ')));
        lines.push('');
      } else if (b.kind === 'columns') {
        (b.columns || []).forEach(visit);
      } else if (b.kind === 'divider') {
        lines.push('----------------------------------------', '');
      } else if (b.kind === 'page_break') {
        lines.push('\f');
      }
    }
  };
  visit(ast.blocks);
  return lines.join('\n').trim() + '\n';
}

export function exportDocumentToJson(ast: RichTextDocumentAst): string {
  return JSON.stringify(ast, null, 2);
}

export type RichDocumentExportFormat = 'html' | 'markdown' | 'word' | 'json' | 'text';

export function exportRichDocument(
  ast: RichTextDocumentAst,
  format: RichDocumentExportFormat
): { content: string; mime: string; ext: string } {
  switch (format) {
    case 'html':
      return { content: exportDocumentToHtml(ast), mime: 'text/html;charset=utf-8', ext: 'html' };
    case 'markdown':
      return { content: exportDocumentToMarkdown(ast), mime: 'text/markdown;charset=utf-8', ext: 'md' };
    case 'word':
      return { content: exportDocumentToWordHtml(ast), mime: 'application/msword;charset=utf-8', ext: 'doc' };
    case 'json':
      return { content: exportDocumentToJson(ast), mime: 'application/json;charset=utf-8', ext: 'doc.json' };
    case 'text':
      return { content: exportDocumentToPlainText(ast), mime: 'text/plain;charset=utf-8', ext: 'txt' };
  }
}
