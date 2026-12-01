import { ExprEngine } from '../expr/index.js';
import type {
  DocCalloutNode,
  DocFragmentNode,
  DocInlineNode,
  DocListItemNode,
  DocParagraphNode,
  DocSectionNode,
  DocStyleNode,
  DocTableNode,
  DocTableRowNode,
  GraphEdge,
  GraphNode,
  RichDocumentNode,
  RichTextBlock,
  RichTextDocumentAst,
  RichTextInline,
  RichTextListItem,
  RuntimeRecord,
  RuntimeStateMap,
  SpecGraph,
  SubProgramNode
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

export type RichDocBlockProducerNode =
  | DocSectionNode
  | DocParagraphNode
  | DocTableNode
  | DocCalloutNode
  | DocInlineNode
  | DocListItemNode
  | DocFragmentNode
  | SubProgramNode;

const RICH_DOC_BLOCK_KINDS = new Set([
  'doc_section',
  'doc_paragraph',
  'doc_table',
  'doc_callout',
  'doc_inline',
  'doc_list_item',
  'doc_fragment',
  'subprogram'
]);

const ALL_RICH_DOC_KINDS = new Set([
  'rich_document',
  'doc_section',
  'doc_paragraph',
  'doc_table',
  'doc_callout',
  'doc_inline',
  'doc_list_item',
  'doc_table_row',
  'doc_fragment',
  'doc_style'
]);

export interface EffectiveRichDocCollection {
  documents: RichDocumentNode[];
  sections: DocSectionNode[];
  paragraphs: DocParagraphNode[];
  tables: DocTableNode[];
  callouts: DocCalloutNode[];
  inlines: DocInlineNode[];
  listItems: DocListItemNode[];
  tableRows: DocTableRowNode[];
  fragments: DocFragmentNode[];
  styles: DocStyleNode[];
  allRichNodes: GraphNode[];
}

/**
 * Recursively collects all Rich Text Document nodes across the main graph and every nested
 * `subGraph` (`rich_document`, `doc_section`, `doc_paragraph`, `doc_table`, `doc_callout`,
 * `doc_list_item`, `doc_fragment`, and generic `subprogram`).
 */
export function collectEffectiveRichDocNodes(graph: Pick<SpecGraph, 'nodes' | 'edges'>): EffectiveRichDocCollection {
  const res: EffectiveRichDocCollection = {
    documents: [],
    sections: [],
    paragraphs: [],
    tables: [],
    callouts: [],
    inlines: [],
    listItems: [],
    tableRows: [],
    fragments: [],
    styles: [],
    allRichNodes: []
  };
  const seenIds = new Set<string>();

  const walk = (nodes: readonly GraphNode[], depth: number) => {
    if (depth > 6) return;
    for (const n of nodes) {
      if (ALL_RICH_DOC_KINDS.has(n.kind) && !seenIds.has(n.id)) {
        seenIds.add(n.id);
        res.allRichNodes.push(n);
        if (n.kind === 'rich_document') res.documents.push(n);
        else if (n.kind === 'doc_section') res.sections.push(n);
        else if (n.kind === 'doc_paragraph') res.paragraphs.push(n);
        else if (n.kind === 'doc_table') res.tables.push(n);
        else if (n.kind === 'doc_callout') res.callouts.push(n);
        else if (n.kind === 'doc_inline') res.inlines.push(n);
        else if (n.kind === 'doc_list_item') res.listItems.push(n);
        else if (n.kind === 'doc_table_row') res.tableRows.push(n);
        else if (n.kind === 'doc_fragment') res.fragments.push(n);
        else if (n.kind === 'doc_style') res.styles.push(n);
      }
      if (
        (n.kind === 'rich_document' ||
          n.kind === 'doc_section' ||
          n.kind === 'doc_paragraph' ||
          n.kind === 'doc_table' ||
          n.kind === 'doc_callout' ||
          n.kind === 'doc_list_item' ||
          n.kind === 'doc_fragment' ||
          n.kind === 'subprogram') &&
        n.subGraph?.nodes?.length
      ) {
        walk(n.subGraph.nodes, depth + 1);
      }
    }
  };

  walk(graph.nodes, 0);
  return res;
}

/** Resolve a first-class `DocInlineNode` into a canonical `RichTextInline` primitive. */
export function resolveDocInlineNode(node: DocInlineNode, env: RuntimeStateMap): RichTextInline {
  const kind = node.inlineKind || 'text';
  if (kind === 'line_break') return { kind: 'line_break', text: '' };
  if (kind === 'link') {
    const href = isSafeDocUrl(node.href) ? node.href || '#' : '#';
    return {
      kind: 'link',
      text: interpolateDocText(node.text || href, env),
      href
    };
  }
  if (kind === 'badge') {
    return {
      kind: 'badge',
      text: interpolateDocText(node.text || node.name, env),
      variant: node.badgeVariant || 'info'
    };
  }
  if (kind === 'footnote_ref') {
    const fnId = interpolateDocText(node.footnoteId || '1', env);
    return {
      kind: 'footnote_ref',
      id: fnId,
      text: interpolateDocText(node.text || fnId, env)
    };
  }
  if (kind === 'variable') {
    let resolved = '';
    const exprStr = (node.expr || '').trim();
    if (exprStr) {
      if (exprStr in env) {
        const v = env[exprStr];
        resolved = Array.isArray(v) ? `${v.length} items` : String(v);
      } else {
        try {
          const ast = ExprEngine.parse(exprStr);
          const val = ExprEngine.evaluate(ast, env);
          resolved = val !== undefined ? String(val) : '';
        } catch {
          resolved = interpolateDocText(node.text || `{${exprStr}}`, env);
        }
      }
    } else {
      resolved = interpolateDocText(node.text || node.name, env);
    }
    const prefix = node.text && exprStr && !node.text.includes('{') ? `${interpolateDocText(node.text, env)}` : '';
    return {
      kind: 'variable',
      text: prefix ? `${prefix}${resolved}` : resolved,
      expr: exprStr || undefined
    };
  }
  return {
    kind: 'text',
    text: interpolateDocText(node.text || '', env),
    bold: node.bold,
    italic: node.italic,
    underline: node.underline,
    strikethrough: node.strikethrough,
    code: node.code,
    superscript: node.superscript,
    subscript: node.subscript,
    colorHex: node.colorHex,
    highlightHex: node.highlightHex,
    fontSizePx: node.fontSizePx
  };
}

function evalBoolCondition(expr: string | undefined, env: RuntimeStateMap, fallback: boolean): boolean {
  const trimmed = (expr || '').trim();
  if (!trimmed) return fallback;
  try {
    const ast = ExprEngine.parse(trimmed);
    const val = ExprEngine.evaluate(ast, env);
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val !== 0;
    if (typeof val === 'string') return val.length > 0 && val !== 'false';
    return Boolean(val);
  } catch {
    return fallback;
  }
}

function collectInlinesFromScope(
  scope: SpecGraph,
  env: RuntimeStateMap,
  depth: number
): RichTextInline[] {
  if (depth > 6 || !scope?.nodes?.length) return [];
  const inlines: RichTextInline[] = [];
  const ordered = [...scope.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const n of ordered) {
    if (n.kind === 'doc_inline') {
      inlines.push(resolveDocInlineNode(n, env));
    } else if (n.kind === 'doc_fragment' && n.subGraph?.nodes?.length) {
      if (evalBoolCondition(n.conditionExpr, env, true)) {
        inlines.push(...collectInlinesFromScope(n.subGraph, env, depth + 1));
      }
    } else if (n.kind === 'subprogram' && n.subGraph?.nodes?.length) {
      inlines.push(...collectInlinesFromScope(n.subGraph, env, depth + 1));
    }
  }
  return inlines;
}

function resolveWiredInlines(
  targetNodeId: string,
  graph: SpecGraph,
  env: RuntimeStateMap,
  depth: number
): RichTextInline[] {
  if (depth > 6) return [];
  const sources = graph.edges
    .filter((e) => e.toNode === targetNodeId && e.toPort === 'inlines')
    .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
    .filter((n): n is GraphNode => Boolean(n))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const out: RichTextInline[] = [];
  for (const src of sources) {
    if (src.kind === 'doc_inline') {
      out.push(resolveDocInlineNode(src, env));
    } else if (src.kind === 'doc_paragraph') {
      const parsed = parseInlineMarkdown(interpolateDocText(src.text || '', env));
      out.push(
        ...parsed.map((inl) =>
          inl.kind === 'text'
            ? {
                ...inl,
                bold: inl.bold || src.bold,
                italic: inl.italic || src.italic,
                underline: inl.underline || src.underline,
                colorHex: src.colorHex || inl.colorHex,
                highlightHex: src.highlightHex || inl.highlightHex
              }
            : inl
        )
      );
    } else if (src.kind === 'doc_fragment' && src.subGraph?.nodes?.length) {
      if (evalBoolCondition(src.conditionExpr, env, true)) {
        out.push(...collectInlinesFromScope(src.subGraph, env, depth + 1));
      }
    } else if (src.kind === 'subprogram' && src.subGraph?.nodes?.length) {
      out.push(...collectInlinesFromScope(src.subGraph, env, depth + 1));
    }
  }
  return out;
}

function resolveDocListItemNode(
  node: DocListItemNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  depth: number
): RichTextListItem {
  const checked = node.checkedExpr?.trim()
    ? evalBoolCondition(node.checkedExpr, env, Boolean(node.checked))
    : Boolean(node.checked);
  const inlines: RichTextInline[] = [];
  if (node.text?.trim()) {
    inlines.push(...parseInlineMarkdown(interpolateDocText(node.text, env)));
  }
  if (node.subGraph?.nodes?.length) {
    inlines.push(...collectInlinesFromScope(node.subGraph, env, depth + 1));
  }
  const wired = resolveWiredInlines(node.id, graph, env, depth + 1);
  if (wired.length) {
    if (inlines.length && wired[0].kind !== 'line_break') {
      inlines.push({ kind: 'text', text: ' ' });
    }
    inlines.push(...wired);
  }
  const plainText = serializeInlinesToPlainText(inlines) || interpolateDocText(node.text || node.name, env);
  return { text: plainText, checked, inlines: inlines.length ? inlines : undefined };
}

function resolveSubGraphBlocks(
  subGraph: SpecGraph | undefined,
  env: RuntimeStateMap,
  depth: number
): RichTextBlock[] {
  if (!subGraph?.nodes?.length || depth > 6) return [];
  // Any node wired as a child into another node inside the same subGraph is rendered by its parent, not duplicated at root
  const consumedIds = new Set<string>();
  for (const e of subGraph.edges || []) {
    if (
      e.toPort === 'children' ||
      e.toPort === 'blocks' ||
      e.toPort === 'inlines' ||
      e.toPort === 'items' ||
      e.toPort === 'rowNodes'
    ) {
      consumedIds.add(e.fromNode);
    }
  }
  const visited = new Set<string>();
  const roots = subGraph.nodes
    .filter((n): n is RichDocBlockProducerNode => RICH_DOC_BLOCK_KINDS.has(n.kind) && !consumedIds.has(n.id))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const out: RichTextBlock[] = [];
  for (const r of roots) {
    out.push(...resolveDocNodeToBlocks(r, subGraph, env, visited, depth + 1));
  }
  return out;
}

function wrapColumnsIfNeeded(blocks: RichTextBlock[], columns?: 1 | 2 | 3): RichTextBlock[] {
  if ((columns || 1) > 1 && blocks.length >= 2) {
    const colCount = (columns === 3 ? 3 : 2) as 2 | 3;
    const cols: RichTextBlock[][] = Array.from({ length: colCount }, () => []);
    blocks.forEach((b, idx) => cols[idx % colCount].push(b));
    return [{ kind: 'columns', columnCount: colCount, columns: cols }];
  }
  return blocks;
}

function resolveDocNodeToBlocks(
  node: RichDocBlockProducerNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  visited: Set<string>,
  depth = 0
): RichTextBlock[] {
  if (visited.has(node.id) || depth > 6) return [];
  visited.add(node.id);

  if (node.kind === 'doc_inline') {
    return [{ kind: 'paragraph', align: 'left', inlines: [resolveDocInlineNode(node, env)] }];
  }

  if (node.kind === 'doc_list_item') {
    const item = resolveDocListItemNode(node, graph, env, depth);
    const listStyle = node.checked !== undefined || Boolean(node.checkedExpr?.trim()) ? 'checklist' : 'bullet';
    return [{ kind: 'list', listStyle, items: [item] }];
  }

  if (node.kind === 'doc_fragment') {
    if (!evalBoolCondition(node.conditionExpr, env, true)) return [];
    const out: RichTextBlock[] = [];
    if (node.pageBreakBefore) out.push({ kind: 'page_break' });
    const bodyBlocks: RichTextBlock[] = [];
    if (node.subGraph?.nodes?.length) {
      bodyBlocks.push(...resolveSubGraphBlocks(node.subGraph, env, depth));
    }
    const childNodes = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'children')
      .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is RichDocBlockProducerNode => Boolean(n && RICH_DOC_BLOCK_KINDS.has(n.kind)))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    for (const ch of childNodes) {
      bodyBlocks.push(...resolveDocNodeToBlocks(ch, graph, env, visited, depth + 1));
    }
    out.push(...wrapColumnsIfNeeded(bodyBlocks, node.columns));
    return out;
  }

  if (node.kind === 'subprogram') {
    return resolveSubGraphBlocks(node.subGraph, env, depth);
  }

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
    const bodyBlocks: RichTextBlock[] = [];
    if (node.bodyMarkdown?.trim()) {
      bodyBlocks.push(...parseMarkdownToBlocks(interpolateDocText(node.bodyMarkdown, env)));
    }
    if (node.subGraph?.nodes?.length) {
      bodyBlocks.push(...resolveSubGraphBlocks(node.subGraph, env, depth));
    }
    out.push(...wrapColumnsIfNeeded(bodyBlocks, node.columns));
    // Recursively append child DocBlock / DocFragment / SubProgram nodes wired into `children`
    const childNodes = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'children')
      .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is RichDocBlockProducerNode => Boolean(n && RICH_DOC_BLOCK_KINDS.has(n.kind)))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    for (const ch of childNodes) {
      out.push(...resolveDocNodeToBlocks(ch, graph, env, visited, depth + 1));
    }
    return out;
  }

  if (node.kind === 'doc_paragraph') {
    const text = interpolateDocText(node.text || '', env);
    const wiredInlines = resolveWiredInlines(node.id, graph, env, depth + 1);
    const subInlines = node.subGraph?.nodes?.length ? collectInlinesFromScope(node.subGraph, env, depth + 1) : [];
    const mkInlines = (): RichTextInline[] => {
      const base: RichTextInline[] = [];
      if (node.linkHref) {
        base.push({ kind: 'link', text: text || node.linkHref, href: isSafeDocUrl(node.linkHref) ? node.linkHref : '#' });
      } else if (text) {
        const parsed = parseInlineMarkdown(text);
        base.push(
          ...parsed.map((inl) =>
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
          )
        );
      }
      if (subInlines.length) {
        if (base.length && subInlines[0].kind !== 'line_break') base.push({ kind: 'text', text: ' ' });
        base.push(...subInlines);
      }
      if (wiredInlines.length) {
        if (base.length && wiredInlines[0].kind !== 'line_break') base.push({ kind: 'text', text: ' ' });
        base.push(...wiredInlines);
      }
      return base;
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
      const items: RichTextListItem[] = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const chk = l.match(/^\[([ xX])\]\s*(.*)$/);
          if (chk) return { text: chk[2], checked: chk[1].toLowerCase() === 'x', inlines: parseInlineMarkdown(chk[2]) };
          return { text: l, checked: false, inlines: parseInlineMarkdown(l) };
        });
      // Append visual DocListItem nodes from subGraph
      if (node.subGraph?.nodes?.length) {
        const subItems = node.subGraph.nodes
          .filter((sn): sn is DocListItemNode => sn.kind === 'doc_list_item')
          .sort((a, b) => a.y - b.y || a.x - b.x);
        for (const si of subItems) {
          items.push(resolveDocListItemNode(si, node.subGraph, env, depth + 1));
        }
      }
      // Append wired DocListItem nodes from `items` port
      const wiredItems = graph.edges
        .filter((e) => e.toNode === node.id && e.toPort === 'items')
        .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
        .filter((n): n is DocListItemNode => Boolean(n && n.kind === 'doc_list_item'))
        .sort((a, b) => a.y - b.y || a.x - b.x);
      for (const wi of wiredItems) {
        items.push(resolveDocListItemNode(wi, graph, env, depth + 1));
      }
      return [{ kind: 'list', listStyle, items }];
    }
    return [{ kind: 'paragraph', align: node.align || 'left', inlines: mkInlines() }];
  }

  if (node.kind === 'doc_table') {
    const rowsEdge = graph.edges.find((e) => e.toNode === node.id && e.toPort === 'rows');
    const rowsSrc = rowsEdge ? graph.nodes.find((n) => n.id === rowsEdge.fromNode) : null;
    const liveRecords = rowsSrc && Array.isArray(env[rowsSrc.name]) ? (env[rowsSrc.name] as RuntimeRecord[]) : null;

    // Collect visual DocTableRow nodes from subGraph & `rowNodes` port
    const subRowNodes: DocTableRowNode[] = (node.subGraph?.nodes || [])
      .filter((sn): sn is DocTableRowNode => sn.kind === 'doc_table_row')
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const wiredRowNodes: DocTableRowNode[] = graph.edges
      .filter((e) => e.toNode === node.id && e.toPort === 'rowNodes')
      .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
      .filter((n): n is DocTableRowNode => Boolean(n && n.kind === 'doc_table_row'))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const visualRows = [...subRowNodes, ...wiredRowNodes];

    let headers = (node.headers || []).map((h) => interpolateDocText(h, env));
    const visualHeader = visualRows.find((r) => r.isHeader);
    if (visualHeader && visualHeader.cells.length > 0) {
      headers = visualHeader.cells.map((c) => interpolateDocText(c, env));
    }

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
    for (const vr of visualRows) {
      if (!vr.isHeader) {
        rows.push((vr.cells || []).map((c) => interpolateDocText(c, env)));
      }
    }

    return [
      {
        kind: 'table',
        caption: interpolateDocText(node.caption || '', env),
        headers: headers.length ? headers : ['Item', 'Value'],
        rows,
        aligns: visualHeader?.aligns,
        striped: node.striped !== false
      }
    ];
  }

  // doc_callout
  const body = interpolateDocText(node.body || '', env);
  const title = interpolateDocText(node.title || node.name, env);
  const citeOrCaption = interpolateDocText(node.citeOrCaption || '', env);
  const wiredCalloutInlines = resolveWiredInlines(node.id, graph, env, depth + 1);
  const subCalloutInlines = node.subGraph?.nodes?.length ? collectInlinesFromScope(node.subGraph, env, depth + 1) : [];
  const calloutInlines: RichTextInline[] = [];
  if (body) calloutInlines.push(...parseInlineMarkdown(body));
  if (subCalloutInlines.length) {
    if (calloutInlines.length) calloutInlines.push({ kind: 'text', text: ' ' });
    calloutInlines.push(...subCalloutInlines);
  }
  if (wiredCalloutInlines.length) {
    if (calloutInlines.length) calloutInlines.push({ kind: 'text', text: ' ' });
    calloutInlines.push(...wiredCalloutInlines);
  }
  if (node.calloutKind === 'quote') {
    return [{ kind: 'blockquote', cite: citeOrCaption, inlines: calloutInlines }];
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
  if (citeOrCaption) {
    calloutInlines.push({ kind: 'text', text: ' — ' }, { kind: 'text', text: citeOrCaption, italic: true });
  }
  return [
    {
      kind: 'callout',
      variant,
      title,
      inlines: calloutInlines
    }
  ];
}

function findWiredDocStyle(docNode: RichDocumentNode, graph: SpecGraph): DocStyleNode | null {
  const edge = graph.edges.find((e) => e.toNode === docNode.id && e.toPort === 'docStyle');
  if (edge) {
    const src = graph.nodes.find((n) => n.id === edge.fromNode);
    if (src && src.kind === 'doc_style') return src;
  }
  const subStyle = (docNode.subGraph?.nodes || []).find((n): n is DocStyleNode => n.kind === 'doc_style');
  return subStyle || null;
}

/**
 * Compose a complete, reactive `RichTextDocumentAst` from a `RichDocumentNode`, its inline Markdown/blocks,
 * its embedded `subGraph`, wired `doc_style`, and all wired primitive/fragment/subprogram nodes.
 */
export function composeRichDocumentAst(
  docNode: RichDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap
): RichTextDocumentAst {
  const blocks: RichTextBlock[] = [];
  const docStyle = findWiredDocStyle(docNode, graph);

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

  // 3. Embedded visual sub-program on RichDocumentNode itself
  if (docNode.subGraph?.nodes?.length) {
    blocks.push(...resolveSubGraphBlocks(docNode.subGraph, env, 0));
  }

  // 4. Wired composable primitive, fragment & subprogram nodes
  const visited = new Set<string>();
  const wiredBlocks = graph.edges
    .filter((e) => e.toNode === docNode.id && e.toPort === 'blocks')
    .map((e) => graph.nodes.find((n) => n.id === e.fromNode))
    .filter((n): n is RichDocBlockProducerNode => Boolean(n && RICH_DOC_BLOCK_KINDS.has(n.kind)))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  for (const child of wiredBlocks) {
    blocks.push(...resolveDocNodeToBlocks(child, graph, env, visited, 0));
  }

  const effectiveTheme = docStyle?.docTheme || docNode.docTheme || 'editorial';
  const effectivePageSize = docStyle?.pageSize || docNode.pageSize || 'fluid';
  const effectiveFont =
    docStyle?.fontFamily ||
    docNode.fontFamily ||
    (effectiveTheme === 'editorial' ? 'Georgia, Cambria, serif' : 'Inter, system-ui, sans-serif');
  const effectiveFontSize = docStyle?.baseFontSizePx || docNode.baseFontSizePx || 14;
  const effectiveLineHeight = docStyle?.lineHeight || docNode.lineHeight || 1.65;

  return {
    title: interpolateDocText(docNode.title || docNode.name, env),
    subtitle: interpolateDocText(docNode.subtitle || docStyle?.headerText || '', env),
    author: interpolateDocText(docNode.author || docStyle?.footerText || '', env),
    pageSize: effectivePageSize,
    theme: effectiveTheme,
    fontFamily: effectiveFont,
    baseFontSizePx: effectiveFontSize,
    lineHeight: effectiveLineHeight,
    showToc: Boolean(docNode.showOutline),
    showWordCount: docNode.showWordCount !== false,
    blocks
  };
}

/* =========================================================================
 * BIDIRECTIONAL "⇄ TO NODES" CONVERTERS (INLINE RICH TEXT -> VISUAL SUB-GRAPH)
 * ========================================================================= */

function inlinesToDocInlineNodes(prefix: string, inlines: readonly RichTextInline[], startX = 60, startY = 60): DocInlineNode[] {
  return inlines.map((inl, idx) => {
    const base: DocInlineNode = {
      id: `${prefix}_inl_${idx + 1}`,
      category: 'design',
      kind: 'doc_inline',
      name: `Inline${idx + 1}`,
      inlineKind: inl.kind,
      text: inl.text || '',
      expr: inl.expr,
      href: inl.href,
      badgeVariant: inl.variant,
      footnoteId: inl.id,
      bold: inl.bold,
      italic: inl.italic,
      underline: inl.underline,
      strikethrough: inl.strikethrough,
      code: inl.code,
      superscript: inl.superscript,
      subscript: inl.subscript,
      colorHex: inl.colorHex,
      highlightHex: inl.highlightHex,
      fontSizePx: inl.fontSizePx,
      x: startX + (idx % 3) * 280,
      y: startY + Math.floor(idx / 3) * 140
    };
    return base;
  });
}

function blocksToSubGraphNodes(prefix: string, blocks: readonly RichTextBlock[]): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  let y = 50;
  blocks.forEach((b, idx) => {
    const nid = `${prefix}_blk_${idx + 1}`;
    if (b.kind === 'heading') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_section',
        name: `Section${idx + 1}`,
        heading: serializeInlinesToMarkdown(b.inlines),
        headingLevel: b.level,
        bodyMarkdown: '',
        align: b.align || 'left',
        columns: 1,
        x: 80,
        y
      });
    } else if (b.kind === 'table') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_table',
        name: `Table${idx + 1}`,
        caption: b.caption || '',
        headers: [...(b.headers || [])],
        staticRows: (b.rows || []).map((r) => [...r]),
        striped: b.striped !== false,
        bordered: true,
        x: 80,
        y
      });
    } else if (b.kind === 'callout') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_callout',
        name: `Callout${idx + 1}`,
        calloutKind: b.variant === 'note' ? 'info' : b.variant || 'info',
        title: b.title || `Note ${idx + 1}`,
        body: serializeInlinesToMarkdown(b.inlines),
        x: 80,
        y
      });
    } else if (b.kind === 'image') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_callout',
        name: `Figure${idx + 1}`,
        calloutKind: 'figure',
        title: b.alt || `Figure ${idx + 1}`,
        body: '',
        citeOrCaption: b.caption || b.alt || '',
        imageSrc: b.src,
        x: 80,
        y
      });
    } else if (b.kind === 'list') {
      const bk = b.listStyle === 'numbered' ? 'numbered_list' : b.listStyle === 'checklist' ? 'checklist' : 'bullet_list';
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_paragraph',
        name: `List${idx + 1}`,
        blockKind: bk,
        text: (b.items || [])
          .map((it) => {
            const txt = it.inlines ? serializeInlinesToMarkdown(it.inlines) : it.text;
            return b.listStyle === 'checklist' ? `[${it.checked ? 'x' : ' '}] ${txt}` : txt;
          })
          .join('\n'),
        align: 'left',
        x: 80,
        y
      });
    } else if (b.kind === 'code') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_paragraph',
        name: `Code${idx + 1}`,
        blockKind: 'code',
        codeLang: b.language || 'lean4',
        text: b.code || '',
        x: 80,
        y
      });
    } else if (b.kind === 'blockquote') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_callout',
        name: `Quote${idx + 1}`,
        calloutKind: 'quote',
        title: `Quote ${idx + 1}`,
        body: serializeInlinesToMarkdown(b.inlines),
        citeOrCaption: b.cite || '',
        x: 80,
        y
      });
    } else if (b.kind === 'divider' || b.kind === 'page_break' || b.kind === 'toc') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_paragraph',
        name: `${b.kind === 'toc' ? 'Toc' : b.kind === 'page_break' ? 'PageBreak' : 'Divider'}${idx + 1}`,
        blockKind: b.kind,
        text: b.kind === 'toc' ? b.title || 'Table of Contents' : '',
        x: 80,
        y
      });
    } else if (b.kind === 'paragraph') {
      nodes.push({
        id: nid,
        category: 'design',
        kind: 'doc_paragraph',
        name: `Paragraph${idx + 1}`,
        blockKind: 'paragraph',
        text: serializeInlinesToMarkdown(b.inlines),
        align: b.align || 'left',
        x: 80,
        y
      });
    }
    y += 145;
  });
  return { nodes, edges };
}

/** Convert a `RichDocumentNode`'s inline Markdown/blocks into a visual drill-down `SpecGraph`. */
export function richDocumentToSubGraph(node: RichDocumentNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const parsedBlocks: RichTextBlock[] = [
    ...parseMarkdownToBlocks(node.markdownSource),
    ...(Array.isArray(node.blocks) ? node.blocks : [])
  ];
  const { nodes, edges } = blocksToSubGraphNodes(node.id, parsedBlocks);
  if (!nodes.length) {
    nodes.push({
      id: `${node.id}_sec_1`,
      category: 'design',
      kind: 'doc_section',
      name: 'IntroSection',
      heading: node.title || 'Introduction',
      headingLevel: 2,
      bodyMarkdown: 'Add visual `doc_paragraph`, `doc_table`, `doc_callout`, or `doc_fragment` nodes here.',
      align: 'left',
      columns: 1,
      x: 80,
      y: 60
    });
  }
  return { title: `${node.name} Document Sub-Program`, nodes, edges };
}

/** Convert a `DocSectionNode`'s `bodyMarkdown` into visual child block nodes inside a `SpecGraph`. */
export function docSectionToSubGraph(node: DocSectionNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const parsed = parseMarkdownToBlocks(node.bodyMarkdown);
  const { nodes, edges } = blocksToSubGraphNodes(node.id, parsed);
  if (!nodes.length) {
    nodes.push({
      id: `${node.id}_p_1`,
      category: 'design',
      kind: 'doc_paragraph',
      name: 'SectionBody',
      blockKind: 'paragraph',
      text: 'Compose paragraphs, lists, tables, or reusable fragments visually inside this section.',
      align: node.align || 'left',
      x: 80,
      y: 60
    });
  }
  return { title: `${node.name} Section Sub-Program`, nodes, edges };
}

/** Convert a `DocParagraphNode` into visual `doc_list_item` nodes (for lists) or `doc_inline` nodes (for prose). */
export function docParagraphToSubGraph(node: DocParagraphNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const bk = node.blockKind || 'paragraph';
  if (bk === 'bullet_list' || bk === 'numbered_list' || bk === 'checklist') {
    const lines = (node.text || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const nodes: DocListItemNode[] = (lines.length ? lines : ['First list item']).map((l, idx) => {
      const chk = l.match(/^\[([ xX])\]\s*(.*)$/);
      return {
        id: `${node.id}_li_${idx + 1}`,
        category: 'design',
        kind: 'doc_list_item',
        name: `Item${idx + 1}`,
        text: chk ? chk[2] : l,
        checked: chk ? chk[1].toLowerCase() === 'x' : false,
        indentLevel: 0,
        x: 80,
        y: 60 + idx * 125
      };
    });
    return { title: `${node.name} List Items Sub-Program`, nodes, edges: [] };
  }
  const inlines = node.linkHref
    ? [{ kind: 'link' as const, text: node.text || node.linkHref, href: node.linkHref }]
    : parseInlineMarkdown(node.text || 'Formatted paragraph span');
  const nodes = inlinesToDocInlineNodes(node.id, inlines.length ? inlines : [{ kind: 'text', text: node.text || '' }]);
  return { title: `${node.name} Inline Runs Sub-Program`, nodes, edges: [] };
}

/** Convert a `DocTableNode`'s `headers` + `staticRows` into visual `doc_table_row` nodes inside a `SpecGraph`. */
export function docTableToSubGraph(node: DocTableNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const nodes: DocTableRowNode[] = [];
  if (node.headers?.length) {
    nodes.push({
      id: `${node.id}_hdr`,
      category: 'design',
      kind: 'doc_table_row',
      name: 'HeaderRow',
      isHeader: true,
      cells: [...node.headers],
      x: 80,
      y: 50
    });
  }
  (node.staticRows || []).forEach((r, idx) => {
    nodes.push({
      id: `${node.id}_row_${idx + 1}`,
      category: 'design',
      kind: 'doc_table_row',
      name: `Row${idx + 1}`,
      isHeader: false,
      cells: [...r],
      x: 80,
      y: 190 + idx * 125
    });
  });
  if (!nodes.length) {
    nodes.push({
      id: `${node.id}_hdr`,
      category: 'design',
      kind: 'doc_table_row',
      name: 'HeaderRow',
      isHeader: true,
      cells: ['Column A', 'Column B'],
      x: 80,
      y: 50
    });
  }
  return { title: `${node.name} Table Rows Sub-Program`, nodes, edges: [] };
}

/** Convert a `DocCalloutNode`'s `body` into visual `doc_inline` nodes inside a `SpecGraph`. */
export function docCalloutToSubGraph(node: DocCalloutNode): SpecGraph {
  if (node.subGraph?.nodes?.length) return node.subGraph;
  const inlines = parseInlineMarkdown(node.body || 'Callout content');
  const nodes = inlinesToDocInlineNodes(node.id, inlines.length ? inlines : [{ kind: 'text', text: node.body || '' }]);
  return { title: `${node.name} Callout Sub-Program`, nodes, edges: [] };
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
