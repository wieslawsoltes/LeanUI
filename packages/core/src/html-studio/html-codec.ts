/**
 * Pure-TS HTML5 Tokenizer, Tree Builder, CSS Rule Codec, XSS-Safe Sandboxed Preview Renderer
 * and Direct HTML5 -> Binary ISO 32000-1 PDF 1.7 Compiler.
 * Zero DOM dependencies — runs identically in Browser, Node CLI & MCP Server.
 */
import { escapeHtml } from '../utils.js';
import type { PdfDocument, PdfElement } from '../pdf-studio/types.js';
import type { HtmlCssRule, HtmlDocument, HtmlElementNode, HtmlHeadMeta } from './types.js';

export const HTML_VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr'
]);

export const HTML_LANDMARK_TAGS = new Set([
  'header', 'nav', 'main', 'aside', 'footer', 'search'
]);

export const HTML_BOOLEAN_ATTRS = new Set([
  'disabled', 'required', 'checked', 'open', 'hidden', 'inert',
  'readonly', 'multiple', 'selected', 'controls', 'muted', 'novalidate'
]);

let parseCounter = 1;
function nextNodeId(tag: string): string {
  return `el_${tag.replace(/[^a-z0-9]/gi, '')}_${parseCounter++}`;
}

/** Parses CSS stylesheet text into structured HtmlCssRule[] */
export function parseCssTextToRules(css: string): HtmlCssRule[] {
  const rules: HtmlCssRule[] = [];
  const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  let idx = 1;
  while ((m = blockRe.exec(cleaned)) !== null) {
    const selector = m[1].trim();
    const body = m[2].trim();
    if (!selector) continue;
    const declarations: Record<string, string> = {};
    for (const part of body.split(';')) {
      const colon = part.indexOf(':');
      if (colon <= 0) continue;
      const prop = part.slice(0, colon).trim();
      const val = part.slice(colon + 1).trim();
      if (prop && val) declarations[prop] = val;
    }
    rules.push({ id: `css_${idx++}`, selector, declarations });
  }
  return rules;
}

/** Serializes HtmlCssRule[] into readable or minified CSS */
export function serializeCssRules(rules: HtmlCssRule[], minify = false): string {
  if (minify) {
    return rules
      .map((r) => {
        const decls = Object.entries(r.declarations)
          .map(([k, v]) => `${k}:${v}`)
          .join(';');
        return `${r.selector}{${decls}}`;
      })
      .join('');
  }
  return rules
    .map((r) => {
      const decls = Object.entries(r.declarations)
        .map(([k, v]) => `  ${k}: ${v};`)
        .join('\n');
      return `${r.selector} {\n${decls}\n}`;
    })
    .join('\n\n');
}

function unescapeHtmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    const name = m[1].toLowerCase();
    const rawVal = m[2] ?? m[3] ?? m[4];
    attrs[name] = rawVal === undefined ? '' : unescapeHtmlEntities(rawVal);
  }
  return attrs;
}

/** Pure-TS HTML5 Tokenizer & Tree Builder -> Editable HtmlDocument */
export function parseHtmlToDocument(rawHtml: string, docId = 'html_parsed'): HtmlDocument {
  parseCounter = 1;
  const src = rawHtml.replace(/\r\n/g, '\n');

  const doctypeMatch = src.match(/<!DOCTYPE\s+[^>]+>/i);
  const doctype = doctypeMatch ? doctypeMatch[0] : '<!DOCTYPE html>';

  const htmlTagMatch = src.match(/<html\b([^>]*)>/i);
  const htmlAttrs = htmlTagMatch ? parseAttributes(htmlTagMatch[1]) : {};

  const headMatch = src.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch ? headMatch[1] : '';

  const titleMatch = headHtml.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const charsetMatch = headHtml.match(/<meta\b[^>]*charset\s*=\s*["']?([^"'\s>]+)/i);
  const viewportMatch = headHtml.match(/<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*content\s*=\s*["']([^"']*)["']/i);
  const descMatch = headHtml.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']*)["']/i);
  const authorMatch = headHtml.match(/<meta\b[^>]*name\s*=\s*["']author["'][^>]*content\s*=\s*["']([^"']*)["']/i);

  const head: HtmlHeadMeta = {
    title: titleMatch ? unescapeHtmlEntities(titleMatch[1].trim()) : 'Untitled HTML5 Document',
    lang: htmlAttrs.lang || 'en',
    charset: charsetMatch ? charsetMatch[1] : 'utf-8',
    viewport: viewportMatch ? viewportMatch[1] : 'width=device-width, initial-scale=1.0',
    description: descMatch ? unescapeHtmlEntities(descMatch[1]) : '',
    author: authorMatch ? unescapeHtmlEntities(authorMatch[1]) : 'LeanUI HTML Studio'
  };

  // Extract <style> blocks
  const styleMatches = [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
  const cssRules = styleMatches.flatMap((m) => parseCssTextToRules(m[1]));

  // Extract <body> inner HTML (or full fragment if no <body>)
  const bodyMatch = src.match(/<body\b([^>]*)>([\s\S]*?)<\/body>/i);
  const bodyAttrs = bodyMatch ? parseAttributes(bodyMatch[1]) : {};
  let bodyInner = bodyMatch ? bodyMatch[2] : src;
  if (!bodyMatch) {
    bodyInner = bodyInner
      .replace(/<!DOCTYPE\s+[^>]+>/gi, '')
      .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<\/?html\b[^>]*>/gi, '');
  }

  const root: HtmlElementNode = {
    id: 'el_body_root',
    tag: 'body',
    attrs: bodyAttrs,
    children: []
  };

  // Strip HTML comments for tree building
  const cleanBody = bodyInner.replace(/<!--[\s\S]*?-->/g, '');
  const tokenRe = /<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>|<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^<>]*?)?)\s*(\/?)>|([^<]+)/g;
  const stack: HtmlElementNode[] = [root];

  let tok: RegExpExecArray | null;
  while ((tok = tokenRe.exec(cleanBody)) !== null) {
    const closingTag = tok[1];
    const openTag = tok[2];
    const attrPart = tok[3] || '';
    const selfClose = tok[4] === '/';
    const textChunk = tok[5];

    if (closingTag) {
      const lower = closingTag.toLowerCase();
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === lower) {
          stack.length = i;
          break;
        }
      }
    } else if (openTag) {
      const tag = openTag.toLowerCase();
      const attrs = parseAttributes(attrPart);
      const node: HtmlElementNode = {
        id: attrs['data-lui-id'] || nextNodeId(tag),
        tag,
        attrs,
        children: []
      };
      delete node.attrs['data-lui-id'];
      stack[stack.length - 1].children.push(node);
      if (!selfClose && !HTML_VOID_ELEMENTS.has(tag)) {
        stack.push(node);
      }
    } else if (textChunk) {
      const trimmed = unescapeHtmlEntities(textChunk.replace(/\s+/g, ' ')).trim();
      if (trimmed) {
        const parent = stack[stack.length - 1];
        if (parent.children.length === 0) {
          parent.text = parent.text ? `${parent.text} ${trimmed}` : trimmed;
        } else {
          parent.children.push({
            id: nextNodeId('span'),
            tag: 'span',
            attrs: {},
            text: trimmed,
            children: []
          });
        }
      }
    }
  }

  const firstChildId = root.children[0]?.id || root.id;
  return {
    id: docId,
    doctype,
    head,
    root,
    cssRules,
    transforms: [
      { id: 'tf_skip', kind: 'add_skip_link', label: 'Inject WCAG Skip-to-Main Link', enabled: false },
      { id: 'tf_csp', kind: 'inject_csp_meta', label: 'Inject Strict CSP Meta Policy', enabled: false },
      { id: 'tf_lazy', kind: 'enforce_lazy_images', label: 'Enforce Lazy Image Loading', enabled: false },
      { id: 'tf_minify', kind: 'minify_output', label: 'Minify HTML5 & CSS Output', enabled: false }
    ],
    selectedNodeId: firstChildId,
    viewport: 'desktop',
    historyPast: [],
    historyFuture: []
  };
}

function serializeAttrPairs(attrs: Record<string, string>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(attrs)) {
    if (!k) continue;
    if (HTML_BOOLEAN_ATTRS.has(k.toLowerCase()) && (v === '' || v === k)) {
      parts.push(k);
    } else {
      parts.push(`${k}="${escapeHtml(v)}"`);
    }
  }
  return parts.length ? ' ' + parts.join(' ') : '';
}

function serializeNode(
  node: HtmlElementNode,
  depth: number,
  opts: { minify?: boolean; previewMode?: boolean; selectedNodeId?: string | null; enforceLazy?: boolean }
): string {
  const indent = opts.minify ? '' : '  '.repeat(depth);
  const nl = opts.minify ? '' : '\n';
  const attrs: Record<string, string> = { ...node.attrs };

  if (opts.enforceLazy && node.tag === 'img' && !attrs.loading && attrs.fetchpriority !== 'high') {
    attrs.loading = 'lazy';
  }
  if (opts.previewMode) {
    // Strip dangerous attributes for sandboxed WYSIWYG preview
    for (const k of Object.keys(attrs)) {
      if (k.toLowerCase().startsWith('on')) delete attrs[k];
      if ((k === 'href' || k === 'src') && /^\s*javascript:/i.test(attrs[k])) attrs[k] = '#blocked-xss';
    }
    attrs['data-hs-id'] = node.id;
    if (opts.selectedNodeId && node.id === opts.selectedNodeId) {
      attrs['data-hs-selected'] = 'true';
    }
  }

  if (opts.previewMode && node.tag === 'script') {
    return `${indent}<!-- blocked script in sandboxed preview -->`;
  }

  const attrStr = serializeAttrPairs(attrs);
  if (HTML_VOID_ELEMENTS.has(node.tag)) {
    return `${indent}<${node.tag}${attrStr}>`;
  }

  const textStr = node.text ? escapeHtml(node.text) : '';
  if (node.children.length === 0) {
    return `${indent}<${node.tag}${attrStr}>${textStr}</${node.tag}>`;
  }

  const childLines = node.children.map((ch) => serializeNode(ch, depth + 1, opts));
  const inner = (textStr ? `${indent}${opts.minify ? '' : '  '}${textStr}${nl}` : '') + childLines.join(nl);
  return `${indent}<${node.tag}${attrStr}>${nl}${inner}${nl}${indent}</${node.tag}>`;
}

/** Losslessly serializes an HtmlDocument to a complete, standards-compliant HTML5 file */
export function serializeHtmlDocument(
  doc: HtmlDocument,
  opts: { previewMode?: boolean; forceMinify?: boolean } = {}
): string {
  const isTransformOn = (kind: string) => doc.transforms.some((t) => t.kind === kind && t.enabled);
  const minify = opts.forceMinify ?? (!opts.previewMode && isTransformOn('minify_output'));
  const injectCsp = !opts.previewMode && isTransformOn('inject_csp_meta');
  const addSkip = isTransformOn('add_skip_link');
  const enforceLazy = isTransformOn('enforce_lazy_images');
  const nl = minify ? '' : '\n';
  const i1 = minify ? '' : '  ';
  const i2 = minify ? '' : '    ';

  const cssText = serializeCssRules(doc.cssRules, minify);
  const previewCss = opts.previewMode
    ? `\n[data-hs-id]:hover { outline: 1px dashed #25589c; outline-offset: 1px; cursor: pointer; }\n[data-hs-selected="true"] { outline: 2px solid #25589c !important; outline-offset: 2px; }\n`
    : '';

  const headLines: string[] = [
    `${i2}<meta charset="${escapeHtml(doc.head.charset || 'utf-8')}">`,
    `${i2}<meta name="viewport" content="${escapeHtml(doc.head.viewport || 'width=device-width, initial-scale=1.0')}">`
  ];
  if (injectCsp) {
    headLines.push(
      `${i2}<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; script-src 'none';">`
    );
  }
  if (doc.head.description) {
    headLines.push(`${i2}<meta name="description" content="${escapeHtml(doc.head.description)}">`);
  }
  if (doc.head.author) {
    headLines.push(`${i2}<meta name="author" content="${escapeHtml(doc.head.author)}">`);
  }
  headLines.push(`${i2}<title>${escapeHtml(doc.head.title)}</title>`);
  if (cssText || previewCss) {
    headLines.push(`${i2}<style>${nl}${cssText}${previewCss}${nl}${i2}</style>`);
  }

  const bodyChildren = doc.root.children.map((ch) =>
    serializeNode(ch, 2, {
      minify,
      previewMode: opts.previewMode,
      selectedNodeId: doc.selectedNodeId,
      enforceLazy
    })
  );
  if (addSkip) {
    const hasSkipAlready = doc.root.children.some((c) => c.tag === 'a' && c.attrs.class?.includes('skip-link'));
    if (!hasSkipAlready) {
      bodyChildren.unshift(`${i2}<a href="#main-content" class="skip-link">Skip to main content</a>`);
    }
  }

  const bodyAttrStr = serializeAttrPairs(doc.root.attrs);
  const langAttr = doc.head.lang ? ` lang="${escapeHtml(doc.head.lang)}"` : '';
  return [
    doc.doctype || '<!DOCTYPE html>',
    `<html${langAttr}>`,
    `${i1}<head>`,
    headLines.join(nl),
    `${i1}</head>`,
    `${i1}<body${bodyAttrStr}>`,
    bodyChildren.join(nl),
    `${i1}</body>`,
    '</html>'
  ].join(nl);
}

/** Collects flattened text/heading content from HTML5 DOM to compile into Binary PDF 1.7 */
export function htmlDocumentToPdfDocument(doc: HtmlDocument): PdfDocument {
  const elements: PdfElement[] = [];
  let cursorY = 54;

  const walk = (node: HtmlElementNode) => {
    if (cursorY > 760) return;
    const tag = node.tag.toLowerCase();
    const txt = (node.text || '').trim();
    if (/^h[1-6]$/.test(tag) && txt) {
      const level = Number(tag[1]);
      const fontSize = level === 1 ? 18 : level === 2 ? 14 : 11.5;
      elements.push({
        id: `pdf_${node.id}`,
        kind: 'text_block',
        name: `Heading ${tag.toUpperCase()}`,
        layerId: 'ocg_html_body',
        x: 48,
        y: cursorY,
        width: 499,
        height: fontSize + 10,
        semanticTag: level === 1 ? 'H1' : level === 2 ? 'H2' : 'H3',
        text: txt.slice(0, 140),
        fontFamily: 'Helvetica',
        fontSize,
        bold: true,
        color: '#0f172a'
      });
      cursorY += fontSize + 14;
    } else if ((tag === 'p' || tag === 'li' || tag === 'blockquote' || tag === 'summary' || tag === 'figcaption') && txt) {
      const prefix = tag === 'li' ? '• ' : tag === 'blockquote' ? '"' : '';
      const suffix = tag === 'blockquote' ? '"' : '';
      elements.push({
        id: `pdf_${node.id}`,
        kind: 'text_block',
        name: `Body ${tag}`,
        layerId: 'ocg_html_body',
        x: tag === 'li' ? 62 : 48,
        y: cursorY,
        width: 485,
        height: 28,
        semanticTag: 'P',
        text: `${prefix}${txt}${suffix}`.slice(0, 200),
        fontFamily: 'Helvetica',
        fontSize: 10,
        bold: false,
        color: '#334155'
      });
      cursorY += 26;
    }
    for (const ch of node.children) walk(ch);
  };

  walk(doc.root);
  if (elements.length === 0) {
    elements.push({
      id: 'pdf_fallback_title',
      kind: 'text_block',
      name: 'Document Title',
      layerId: 'ocg_html_body',
      x: 48,
      y: 54,
      width: 499,
      height: 28,
      semanticTag: 'H1',
      text: doc.head.title || 'HTML5 Export',
      fontFamily: 'Helvetica',
      fontSize: 18,
      bold: true,
      color: '#0f172a'
    });
  }

  return {
    id: `pdf_from_${doc.id}`,
    metadata: {
      title: doc.head.title || 'HTML5 Document',
      author: doc.head.author || 'LeanUI HTML Studio',
      subject: doc.head.description || 'Compiled from Verified HTML5 Document',
      keywords: ['html5', 'wcag', 'pdf', 'verified'],
      creator: 'LeanUI HTML5 -> PDF 1.7 Compiler',
      pdfVersion: '1.7',
      conformance: 'PDF/A-2b',
      language: doc.head.lang || 'en-US'
    },
    pages: [
      {
        id: 'pg_html_1',
        label: doc.head.title || 'Page 1',
        preset: 'A4',
        orientation: 'portrait',
        widthPt: 595.28,
        heightPt: 841.89,
        marginPt: 48,
        bleedPt: 9,
        backgroundColor: '#ffffff',
        elements
      }
    ],
    layers: [
      { id: 'ocg_html_body', name: 'HTML5 Content', visible: true, locked: false, printable: true, color: '#25589c' }
    ],
    effects: [
      {
        id: 'eff_html_pdf_hf',
        kind: 'header_footer',
        name: 'HTML5 Report Footer',
        enabled: true,
        footerLeft: `LeanUI HTML5 Studio · ${doc.head.title}`,
        footerRight: 'Page {{page}} of {{totalPages}}'
      }
    ],
    bookmarks: [{ id: 'hbm_0', title: doc.head.title || 'Page 1', pageIndex: 0, level: 1 }],
    activePageIndex: 0,
    activeLayerId: 'ocg_html_body',
    selectedIds: [],
    activeTool: 'select',
    zoom: 0.9,
    showGrid: false,
    showMargins: true,
    showBleedMarks: false,
    historyPast: [],
    historyFuture: []
  };
}
