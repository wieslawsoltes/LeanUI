import {
  composeRichDocumentAst,
  computeRichDocumentMetrics,
  exportDocumentToHtml,
  exportRichDocument,
  isSafeDocUrl,
  parseMarkdownToBlocks,
  renderRichDocumentBodyHtml,
  serializeBlocksToMarkdown,
  type RichDocumentExportFormat,
  type RichDocumentNode,
  type RichTextDocumentAst,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';

interface RichDocEditSession {
  mode: 'wysiwyg' | 'markdown';
  align: 'left' | 'center' | 'right';
  userMarkdownAppendix: string;
  customMarkdownOverride: string | null;
  checkedOverrides: Map<number, boolean>;
}

const docSessionStore = new Map<string, RichDocEditSession>();

const ALLOWED_DOC_ELEMENTS = [
  'header',
  'div',
  'section',
  'article',
  'nav',
  'aside',
  'figure',
  'figcaption',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'code',
  'pre',
  'blockquote',
  'cite',
  'sup',
  'sub',
  'br',
  'hr',
  'a',
  'ul',
  'ol',
  'li',
  'label',
  'input',
  'table',
  'caption',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img'
];

const ALLOWED_DOC_ATTRS = [
  'id',
  'class',
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'type',
  'checked',
  'aria-label',
  'data-rtd-check'
];

/**
 * Safely sanitize and insert rich document HTML into `el`:
 * Uses the native Sanitizer API (`Element.prototype.setHTML`) when available,
 * and falls back to a strict DOMParser allowlist sanitizer stripping unsafe tags,
 * `on*` event handlers, and unsafe URL schemes when `setHTML` is unsupported.
 */
export function safeSetDocumentHtml(el: HTMLElement, html: string): void {
  if (typeof Element !== 'undefined' && 'setHTML' in Element.prototype) {
    try {
      (el as unknown as { setHTML: (h: string, opts?: unknown) => void }).setHTML(html, {
        sanitizer: {
          elements: ALLOWED_DOC_ELEMENTS,
          attributes: ALLOWED_DOC_ATTRS
        }
      });
      return;
    } catch {
      // Fall through to strict DOMParser sanitizer if browser enforces stricter config shape
    }
  }

  const allowedTags = new Set(ALLOWED_DOC_ELEMENTS);
  const allowedAttrs = new Set(ALLOWED_DOC_ATTRS);
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');

  const sanitizeTree = (parent: Node) => {
    const children = [...parent.childNodes];
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const elem = child as Element;
        const tag = elem.tagName.toLowerCase();
        if (!allowedTags.has(tag)) {
          parent.removeChild(elem);
          continue;
        }
        for (const attr of [...elem.attributes]) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || !allowedAttrs.has(name)) {
            elem.removeAttribute(attr.name);
            continue;
          }
          if ((name === 'href' || name === 'src') && !isSafeDocUrl(attr.value)) {
            elem.removeAttribute(attr.name);
          }
          if (tag === 'input' && name === 'type' && attr.value.toLowerCase() !== 'checkbox') {
            elem.setAttribute('type', 'checkbox');
          }
        }
        sanitizeTree(elem);
      } else if (child.nodeType !== Node.TEXT_NODE) {
        parent.removeChild(child);
      }
    }
  };

  sanitizeTree(parsed.body);
  el.replaceChildren(...[...parsed.body.childNodes].map((n) => document.importNode(n, true)));
}

/**
 * Install roving-tabindex keyboard navigation for a `role="toolbar"` ONLY when
 * native HTML `focusgroup` (`'focusGroup' in HTMLElement.prototype`) is unavailable.
 */
function installToolbarFocusgroupFallback(bar: HTMLElement): void {
  if (typeof HTMLElement === 'undefined' || 'focusGroup' in HTMLElement.prototype) return;
  const getItems = () =>
    [...bar.querySelectorAll<HTMLButtonElement>('button[type="button"]')].filter((b) => !b.hidden);
  const items = getItems();
  items.forEach((b, i) => {
    b.tabIndex = i === 0 ? 0 : -1;
  });

  bar.addEventListener('focusin', (ev) => {
    const target = ev.target as HTMLButtonElement | null;
    const current = getItems();
    if (target && current.includes(target)) {
      current.forEach((b) => {
        b.tabIndex = b === target ? 0 : -1;
      });
    }
  });

  bar.addEventListener('keydown', (ev) => {
    const current = getItems();
    if (!current.length) return;
    const idx = current.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;

    const vertical = bar.getAttribute('aria-orientation') === 'vertical';
    const rtl = getComputedStyle(bar).direction === 'rtl';
    let nextIdx = -1;

    if (vertical) {
      if (ev.key === 'ArrowDown') nextIdx = (idx + 1) % current.length;
      else if (ev.key === 'ArrowUp') nextIdx = (idx - 1 + current.length) % current.length;
    } else {
      if (ev.key === 'ArrowRight') nextIdx = (idx + (rtl ? -1 : 1) + current.length) % current.length;
      else if (ev.key === 'ArrowLeft') nextIdx = (idx + (rtl ? 1 : -1) + current.length) % current.length;
    }
    if (ev.key === 'Home') nextIdx = 0;
    else if (ev.key === 'End') nextIdx = current.length - 1;

    if (nextIdx >= 0) {
      ev.preventDefault();
      current.forEach((b, i) => {
        b.tabIndex = i === nextIdx ? 0 : -1;
      });
      current[nextIdx].focus();
    }
  });
}

function downloadBlob(filename: string, content: string, mime: string): void {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Ignore in restricted headless contexts
  }
}

export interface MountRichDocOptions {
  compact?: boolean;
  onChange?: () => void;
  onExport?: (format: RichDocumentExportFormat | 'print') => void;
}

export function mountRichDocumentControl(
  hostEl: HTMLElement,
  node: RichDocumentNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: MountRichDocOptions = {}
): void {
  hostEl.className = 'rtd-host';
  hostEl.innerHTML = '';

  const session: RichDocEditSession = docSessionStore.get(node.id) ?? {
    mode: 'wysiwyg',
    align: 'left',
    userMarkdownAppendix: '',
    customMarkdownOverride: null,
    checkedOverrides: new Map()
  };
  docSessionStore.set(node.id, session);

  const buildCurrentAst = (): RichTextDocumentAst => {
    const base = composeRichDocumentAst(node, graph, env);
    let blocks = [...base.blocks];
    if (session.customMarkdownOverride !== null) {
      blocks = parseMarkdownToBlocks(session.customMarkdownOverride);
    } else if (session.userMarkdownAppendix.trim()) {
      blocks = [...blocks, ...parseMarkdownToBlocks(session.userMarkdownAppendix)];
    }
    // Apply interactive checklist toggles
    let checkCounter = 0;
    blocks = blocks.map((b) => {
      if (b.kind !== 'list' || b.listStyle !== 'checklist') return b;
      return {
        ...b,
        items: b.items.map((it) => {
          const idx = checkCounter++;
          const override = session.checkedOverrides.get(idx);
          return override !== undefined ? { ...it, checked: override } : it;
        })
      };
    });
    return { ...base, blocks };
  };

  const docBodyId = `rtd-surface-${node.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  // Accessible live region outside the toolbar for copy/export/insert announcements
  const statusRegion = document.createElement('p');
  statusRegion.setAttribute('role', 'status');
  statusRegion.className = 'rtd-status-live';

  const announce = (msg: string) => {
    statusRegion.textContent = msg;
  };

  // Document body container (re-rendered on edits / mode switch)
  const bodyHost = document.createElement('div');
  bodyHost.id = docBodyId;
  bodyHost.className = `rtd-paper page-${node.pageSize || 'fluid'} theme-${node.docTheme || 'editorial'}`;
  bodyHost.setAttribute('aria-label', node.ariaLabel || node.title || 'Rich Text Document');

  const metricsBar = document.createElement('div');
  metricsBar.className = 'rtd-metrics-bar';

  const renderSurface = () => {
    const ast = buildCurrentAst();
    const metrics = computeRichDocumentMetrics(ast.blocks);
    metricsBar.innerHTML = `
      <span class="rtd-metric-pill">${ast.theme.toUpperCase()} · ${ast.pageSize.toUpperCase()}</span>
      <span>${metrics.wordCount} words</span>
      <span>${metrics.charCount} chars</span>
      <span>~${metrics.readingTimeMin} min read</span>
      <span>${metrics.headingCount} headings · ${metrics.tableCount} tables</span>
    `;

    bodyHost.style.textAlign = session.align;

    if (session.mode === 'markdown' && !opts.compact) {
      bodyHost.innerHTML = '';
      const ta = document.createElement('textarea');
      ta.className = 'rtd-md-editor';
      ta.setAttribute('aria-label', 'Markdown source editor');
      ta.value = session.customMarkdownOverride ?? serializeBlocksToMarkdown(ast.blocks);
      ta.rows = 14;
      ta.addEventListener('input', () => {
        session.customMarkdownOverride = ta.value;
        const m = computeRichDocumentMetrics(parseMarkdownToBlocks(ta.value));
        metricsBar.innerHTML = `
          <span class="rtd-metric-pill">MARKDOWN SOURCE</span>
          <span>${m.wordCount} words</span>
          <span>${m.charCount} chars</span>
          <span>~${m.readingTimeMin} min read</span>
          <span>${m.headingCount} headings · ${m.tableCount} tables</span>
        `;
        opts.onChange?.();
      });
      bodyHost.appendChild(ta);
      return;
    }

    const bodyHtml = renderRichDocumentBodyHtml(ast);
    safeSetDocumentHtml(bodyHost, bodyHtml);

    if (node.editable && !opts.compact) {
      const contentEl = bodyHost.querySelector<HTMLElement>('.rtd-doc-body');
      if (contentEl) {
        contentEl.contentEditable = 'true';
        contentEl.spellcheck = true;
      }
    }

    // Interactive checkboxes
    bodyHost.querySelectorAll<HTMLInputElement>('input[type="checkbox"][data-rtd-check]').forEach((cb, i) => {
      cb.addEventListener('change', () => {
        session.checkedOverrides.set(i, cb.checked);
        announce(cb.checked ? 'Checklist item completed' : 'Checklist item unchecked');
        opts.onChange?.();
      });
    });
  };

  // Accessible Rich Text Formatting & Export Toolbar (per modern-web-guidance `toolbar`)
  if (node.showToolbar && !opts.compact) {
    const toolbar = document.createElement('div');
    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('focusgroup', 'toolbar wrap');
    toolbar.setAttribute('aria-label', 'Rich text document formatting');
    toolbar.setAttribute('aria-controls', docBodyId);
    toolbar.className = 'rtd-toolbar';

    const makeGroup = (label: string) => {
      const g = document.createElement('div');
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', label);
      g.className = 'rtd-tb-group';
      toolbar.appendChild(g);
      return g;
    };

    const addSep = () => {
      const s = document.createElement('span');
      s.setAttribute('role', 'separator');
      s.setAttribute('aria-orientation', 'vertical');
      s.className = 'rtd-tb-sep';
      toolbar.appendChild(s);
    };

    const mkBtn = (
      parent: HTMLElement,
      label: string,
      title: string,
      onClick: (btn: HTMLButtonElement) => void,
      toggle?: { pressed: boolean }
    ) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rtd-tb-btn';
      b.textContent = label;
      b.title = title;
      b.setAttribute('aria-label', title);
      if (toggle) {
        b.setAttribute('aria-pressed', toggle.pressed ? 'true' : 'false');
      }
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-disabled') === 'true') return;
        onClick(b);
      });
      parent.appendChild(b);
      return b;
    };

    if (node.editable) {
      // Group 1: Text style toggles
      const styleGrp = makeGroup('Text style');
      const applyInlineCmd = (cmd: string, btn: HTMLButtonElement) => {
        const next = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', next ? 'true' : 'false');
        try {
          document.execCommand(cmd);
        } catch {
          // Safe fallback when selection is outside editable area
        }
        opts.onChange?.();
      };
      mkBtn(styleGrp, 'B', 'Bold', (b) => applyInlineCmd('bold', b), { pressed: false });
      mkBtn(styleGrp, 'I', 'Italic', (b) => applyInlineCmd('italic', b), { pressed: false });
      mkBtn(styleGrp, 'U', 'Underline', (b) => applyInlineCmd('underline', b), { pressed: false });
      mkBtn(styleGrp, 'S', 'Strikethrough', (b) => applyInlineCmd('strikeThrough', b), { pressed: false });

      addSep();

      // Group 2: Insert common document primitives
      const insertGrp = makeGroup('Insert document block');
      const appendPrimitive = (mdSnippet: string, label: string) => {
        if (session.customMarkdownOverride !== null) {
          session.customMarkdownOverride = `${session.customMarkdownOverride.trimEnd()}\n\n${mdSnippet}`;
        } else {
          session.userMarkdownAppendix = `${session.userMarkdownAppendix.trimEnd()}\n\n${mdSnippet}`;
        }
        renderSurface();
        announce(`Inserted ${label}`);
        opts.onChange?.();
      };
      mkBtn(insertGrp, '+ H2', 'Insert Heading 2 section', () => appendPrimitive('## New Section\nDescribe this section with **rich** primitives.', 'Heading 2'));
      mkBtn(insertGrp, '+ List', 'Insert Bullet List', () => appendPrimitive('- First item\n- Second item\n- Third item', 'Bullet List'));
      mkBtn(insertGrp, '+ Check', 'Insert Checklist', () => appendPrimitive('- [ ] Action item 1\n- [x] Verified item 2', 'Checklist'));
      mkBtn(insertGrp, '+ Table', 'Insert Data Table', () =>
        appendPrimitive('| Metric | Value | Status |\n| --- | --- | --- |\n| Latency | 12ms | Optimal |\n| Proofs | 100% | Verified |', 'Table')
      );
      mkBtn(insertGrp, '+ Note', 'Insert Callout Box', () =>
        appendPrimitive('> [!INFO] Highlight\n> Key callout note inserted from rich toolbar.', 'Callout')
      );
      mkBtn(insertGrp, '+ Code', 'Insert Code Block', () =>
        appendPrimitive('```lean4\ntheorem doc_valid : True := trivial\n```', 'Code Block')
      );
      mkBtn(insertGrp, '—', 'Insert Divider', () => appendPrimitive('---', 'Divider'));

      addSep();
    }

    // Group 3: Alignment (mutually exclusive aria-pressed set)
    const alignGrp = makeGroup('Text alignment');
    const alignBtns: Array<{ id: 'left' | 'center' | 'right'; btn: HTMLButtonElement }> = [];
    const setAlign = (a: 'left' | 'center' | 'right') => {
      session.align = a;
      alignBtns.forEach((x) => x.btn.setAttribute('aria-pressed', x.id === a ? 'true' : 'false'));
      renderSurface();
    };
    alignBtns.push({ id: 'left', btn: mkBtn(alignGrp, '⇤', 'Align left', () => setAlign('left'), { pressed: session.align === 'left' }) });
    alignBtns.push({ id: 'center', btn: mkBtn(alignGrp, '⇔', 'Align center', () => setAlign('center'), { pressed: session.align === 'center' }) });
    alignBtns.push({ id: 'right', btn: mkBtn(alignGrp, '⇥', 'Align right', () => setAlign('right'), { pressed: session.align === 'right' }) });

    addSep();

    // Group 4: View Mode (WYSIWYG vs Markdown Source)
    const modeGrp = makeGroup('Editor view mode');
    let wysBtn: HTMLButtonElement;
    let mdBtn: HTMLButtonElement;
    wysBtn = mkBtn(
      modeGrp,
      'WYSIWYG',
      'Rich WYSIWYG mode',
      () => {
        session.mode = 'wysiwyg';
        wysBtn.setAttribute('aria-pressed', 'true');
        mdBtn.setAttribute('aria-pressed', 'false');
        renderSurface();
      },
      { pressed: session.mode === 'wysiwyg' }
    );
    mdBtn = mkBtn(
      modeGrp,
      'Markdown',
      'Markdown source mode',
      () => {
        session.mode = 'markdown';
        wysBtn.setAttribute('aria-pressed', 'false');
        mdBtn.setAttribute('aria-pressed', 'true');
        renderSurface();
      },
      { pressed: session.mode === 'markdown' }
    );

    if (node.showExportBar) {
      addSep();
      // Group 5: Export actions (one-shot buttons, NO aria-pressed)
      const expGrp = makeGroup('Export document');
      const runExport = (fmt: RichDocumentExportFormat, label: string) => {
        const ast = buildCurrentAst();
        const res = exportRichDocument(ast, fmt);
        const slug = (ast.title || node.name || 'document').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        downloadBlob(`${slug}.${res.ext}`, res.content, res.mime);
        announce(`Exported ${label}`);
        opts.onExport?.(fmt);
      };

      mkBtn(expGrp, 'Copy MD', 'Copy Markdown to clipboard', async () => {
        const ast = buildCurrentAst();
        const md = exportRichDocument(ast, 'markdown').content;
        try {
          await navigator.clipboard.writeText(md);
          announce('Markdown copied to clipboard');
        } catch {
          announce('Copy failed');
        }
      });
      mkBtn(expGrp, '⬇ HTML', 'Export standalone HTML5 document', () => runExport('html', 'HTML5'));
      mkBtn(expGrp, '⬇ MD', 'Export Markdown (.md)', () => runExport('markdown', 'Markdown'));
      mkBtn(expGrp, '⬇ Word', 'Export Word-compatible (.doc)', () => runExport('word', 'Word (.doc)'));
      mkBtn(expGrp, '⬇ JSON', 'Export Document AST (.doc.json)', () => runExport('json', 'JSON AST'));
      mkBtn(expGrp, '🖨 Print', 'Print or Save as PDF', () => {
        const ast = buildCurrentAst();
        const html = exportDocumentToHtml(ast);
        const w = window.open('', '_blank', 'width=880,height=720');
        if (w) {
          w.document.open();
          w.document.write(html);
          w.document.close();
          w.focus();
          setTimeout(() => w.print(), 250);
          announce('Opened print preview for PDF export');
        } else {
          announce('Pop-up blocked; use HTML export to print');
        }
        opts.onExport?.('print');
      });
    }

    installToolbarFocusgroupFallback(toolbar);
    hostEl.appendChild(toolbar);
  }

  if (node.showWordCount && !opts.compact) {
    hostEl.appendChild(metricsBar);
  }
  hostEl.appendChild(bodyHost);
  if (!opts.compact) {
    hostEl.appendChild(statusRegion);
  }

  renderSurface();
}
