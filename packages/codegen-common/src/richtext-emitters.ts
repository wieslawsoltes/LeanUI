import {
  collectEffectiveRichDocNodes,
  composeRichDocumentAst,
  computeInitialStateMap,
  evaluateFullEnv,
  sanitizeIdent,
  type DocCalloutNode,
  type DocFragmentNode,
  type DocInlineNode,
  type DocParagraphNode,
  type DocSectionNode,
  type DocStyleNode,
  type DocTableNode,
  type RichDocumentNode,
  type SpecGraph
} from '@leanui/core';

export function hasRichDocNodes(graph: SpecGraph): boolean {
  return collectEffectiveRichDocNodes(graph).allRichNodes.length > 0;
}

function esc(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

function resolveTableHeadersAndRows(dt: DocTableNode, graph: SpecGraph): { headers: string[]; rows: string[][] } {
  const eff = collectEffectiveRichDocNodes(graph);
  const wiredRowIds = new Set(
    [
      ...graph.edges,
      ...eff.allRichNodes.flatMap((n) => ('subGraph' in n && n.subGraph?.edges ? n.subGraph.edges : [])),
      ...graph.nodes.flatMap((n) => (n.kind === 'subprogram' && n.subGraph?.edges ? n.subGraph.edges : []))
    ]
      .filter((e) => e.toNode === dt.id && e.toPort === 'rowNodes')
      .map((e) => e.fromNode)
  );
  const rowNodes = [
    ...(dt.subGraph?.nodes || []).filter((n) => n.kind === 'doc_table_row'),
    ...eff.tableRows.filter((r) => wiredRowIds.has(r.id))
  ];
  const hdrRow = rowNodes.find((r) => r.kind === 'doc_table_row' && r.isHeader);
  const headers = hdrRow && hdrRow.kind === 'doc_table_row' && hdrRow.cells.length ? hdrRow.cells : dt.headers || [];
  const rows = [
    ...(dt.staticRows || []),
    ...rowNodes.filter((r) => r.kind === 'doc_table_row' && !r.isHeader).map((r) => (r.kind === 'doc_table_row' ? r.cells : []))
  ];
  return { headers, rows };
}

/* =========================================================================
 * 1. LEAN 4 FORMAL RICH DOCUMENT SPECIFICATION EMITTER
 * ========================================================================= */
export function emitLeanRichDocuments(graph: SpecGraph): string[] {
  if (!hasRichDocNodes(graph)) return [];
  const eff = collectEffectiveRichDocNodes(graph);
  const { documents: docs, sections, paragraphs, tables, callouts, inlines, listItems, fragments, styles } = eff;

  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    Composable Rich Text Document Primitives, Sub-Programs & Formal Certificates',
    '    ========================================================================= -/',
    'structure DocSectionSpec where',
    '  name : String',
    '  heading : String',
    '  headingLevel : Nat',
    '  columns : Nat',
    '  deriving Repr, BEq',
    '',
    'structure DocParagraphSpec where',
    '  name : String',
    '  blockKind : String',
    '  align : String',
    '  deriving Repr, BEq',
    '',
    'structure DocInlineSpec where',
    '  name : String',
    '  inlineKind : String',
    '  text : String',
    '  deriving Repr, BEq',
    '',
    'structure DocTableSpec where',
    '  name : String',
    '  caption : String',
    '  columnCount : Nat',
    '  deriving Repr, BEq',
    '',
    'structure DocCalloutSpec where',
    '  name : String',
    '  calloutKind : String',
    '  title : String',
    '  deriving Repr, BEq',
    '',
    'structure DocFragmentSpec where',
    '  name : String',
    '  fragmentName : String',
    '  columns : Nat',
    '  nodeCount : Nat',
    '  conditional : Bool',
    '  deriving Repr, BEq',
    '',
    'structure DocStyleSpec where',
    '  name : String',
    '  pageSize : String',
    '  docTheme : String',
    '  baseFontSizePx : Nat',
    '  deriving Repr, BEq',
    '',
    'structure RichDocumentSpec where',
    '  name : String',
    '  title : String',
    '  pageSize : String',
    '  docTheme : String',
    '  editable : Bool',
    '  blockCount : Nat',
    '  deriving Repr, BEq',
    ''
  ];

  sections.forEach((s: DocSectionNode) => {
    const id = sanitizeIdent(s.name, 'docSec');
    lines.push(
      `def docSec_${id} : DocSectionSpec := { name := ${esc(s.name)}, heading := ${esc(s.heading)}, headingLevel := ${Math.min(6, Math.max(1, s.headingLevel || 2))}, columns := ${Math.min(3, Math.max(1, s.columns || 1))} }`
    );
  });

  paragraphs.forEach((p: DocParagraphNode) => {
    const id = sanitizeIdent(p.name, 'docPara');
    lines.push(
      `def docPara_${id} : DocParagraphSpec := { name := ${esc(p.name)}, blockKind := ${esc(p.blockKind || 'paragraph')}, align := ${esc(p.align || 'left')} }`
    );
  });

  inlines.forEach((inl: DocInlineNode) => {
    const id = sanitizeIdent(inl.name, 'docInl');
    lines.push(
      `def docInl_${id} : DocInlineSpec := { name := ${esc(inl.name)}, inlineKind := ${esc(inl.inlineKind || 'text')}, text := ${esc(inl.text || inl.expr || '')} }`
    );
  });

  tables.forEach((t: DocTableNode) => {
    const id = sanitizeIdent(t.name, 'docTbl');
    const resolved = resolveTableHeadersAndRows(t, graph);
    lines.push(
      `def docTbl_${id} : DocTableSpec := { name := ${esc(t.name)}, caption := ${esc(t.caption || t.name)}, columnCount := ${Math.max(1, resolved.headers.length)} }`
    );
  });

  callouts.forEach((c: DocCalloutNode) => {
    const id = sanitizeIdent(c.name, 'docCallout');
    lines.push(
      `def docCallout_${id} : DocCalloutSpec := { name := ${esc(c.name)}, calloutKind := ${esc(c.calloutKind || 'info')}, title := ${esc(c.title || c.name)} }`
    );
  });

  fragments.forEach((f: DocFragmentNode) => {
    const id = sanitizeIdent(f.name, 'docFrag');
    lines.push(
      `def docFrag_${id} : DocFragmentSpec := { name := ${esc(f.name)}, fragmentName := ${esc(f.fragmentName || f.name)}, columns := ${Math.min(3, Math.max(1, f.columns || 1))}, nodeCount := ${f.subGraph?.nodes?.length || 0}, conditional := ${Boolean(f.conditionExpr?.trim())} }`
    );
  });

  styles.forEach((st: DocStyleNode) => {
    const id = sanitizeIdent(st.name, 'docSty');
    lines.push(
      `def docSty_${id} : DocStyleSpec := { name := ${esc(st.name)}, pageSize := ${esc(st.pageSize)}, docTheme := ${esc(st.docTheme)}, baseFontSizePx := ${Math.max(8, Math.round(st.baseFontSizePx || 14))} }`
    );
  });

  if (listItems.length > 0) {
    lines.push(`def richDocListItemCount : Nat := ${listItems.length}`);
  }

  docs.forEach((d: RichDocumentNode) => {
    const id = sanitizeIdent(d.name, 'richDoc');
    const wiredCount = graph.edges.filter((e) => e.toNode === d.id && e.toPort === 'blocks').length;
    const subCount = d.subGraph?.nodes?.length || 0;
    lines.push(
      `def richDoc_${id} : RichDocumentSpec := { name := ${esc(d.name)}, title := ${esc(d.title)}, pageSize := ${esc(d.pageSize)}, docTheme := ${esc(d.docTheme)}, editable := ${Boolean(d.editable)}, blockCount := ${(d.blocks || []).length + wiredCount + subCount} }`
    );
  });

  if (sections.length > 0 || docs.length > 0 || fragments.length > 0) {
    lines.push('');
    sections.forEach((s) => {
      const id = sanitizeIdent(s.name, 'docSec');
      lines.push(
        `theorem docSec_${id}_heading_valid : docSec_${id}.headingLevel >= 1 ∧ docSec_${id}.headingLevel <= 6 := by decide`
      );
    });
    fragments.forEach((f) => {
      const id = sanitizeIdent(f.name, 'docFrag');
      lines.push(
        `theorem docFrag_${id}_columns_valid : docFrag_${id}.columns >= 1 ∧ docFrag_${id}.columns <= 3 := by decide`
      );
    });
    docs.forEach((d) => {
      const id = sanitizeIdent(d.name, 'richDoc');
      lines.push(
        `theorem richDoc_${id}_title_nonempty : richDoc_${id}.title != "" := by decide`
      );
    });
  }

  return lines;
}

/* =========================================================================
 * 2. REACT / TYPESCRIPT RICH DOCUMENT COMPONENT & EXPORTER EMITTER
 * ========================================================================= */
export function emitTsRichDocRuntime(graph: SpecGraph): string {
  if (!hasRichDocNodes(graph)) return '';
  const eff = collectEffectiveRichDocNodes(graph);
  const { sections, paragraphs, tables, callouts, inlines, listItems, fragments, styles } = eff;
  const resolvedTables = tables.map((t) => {
    const r = resolveTableHeadersAndRows(t, graph);
    return { id: t.id, name: t.name, caption: t.caption || '', headers: r.headers, staticRows: r.rows };
  });

  return `
/* === Composable Rich Text Document Primitives, Sub-Programs & WYSIWYG Exporter === */
export const RICH_DOC_SECTIONS = ${JSON.stringify(sections.map((s) => ({ id: s.id, name: s.name, heading: s.heading, headingLevel: s.headingLevel, bodyMarkdown: s.bodyMarkdown, columns: s.columns || 1 })), null, 2)} as const;
export const RICH_DOC_PARAGRAPHS = ${JSON.stringify(paragraphs.map((p) => ({ id: p.id, name: p.name, blockKind: p.blockKind, text: p.text, align: p.align || 'left', codeLang: p.codeLang || 'lean4' })), null, 2)} as const;
export const RICH_DOC_INLINES = ${JSON.stringify(inlines.map((i) => ({ id: i.id, name: i.name, inlineKind: i.inlineKind, text: i.text, expr: i.expr || '', href: i.href || '', badgeVariant: i.badgeVariant || 'info' })), null, 2)} as const;
export const RICH_DOC_LIST_ITEMS = ${JSON.stringify(listItems.map((li) => ({ id: li.id, name: li.name, text: li.text, checked: Boolean(li.checked), checkedExpr: li.checkedExpr || '' })), null, 2)} as const;
export const RICH_DOC_TABLES = ${JSON.stringify(resolvedTables, null, 2)} as const;
export const RICH_DOC_CALLOUTS = ${JSON.stringify(callouts.map((c) => ({ id: c.id, name: c.name, calloutKind: c.calloutKind, title: c.title, body: c.body, citeOrCaption: c.citeOrCaption || '' })), null, 2)} as const;
export const RICH_DOC_FRAGMENTS = ${JSON.stringify(fragments.map((f) => ({ id: f.id, name: f.name, fragmentName: f.fragmentName, columns: f.columns || 1, conditionExpr: f.conditionExpr || '', nodeCount: f.subGraph?.nodes?.length || 0 })), null, 2)} as const;
export const RICH_DOC_STYLES = ${JSON.stringify(styles.map((st) => ({ id: st.id, name: st.name, pageSize: st.pageSize, docTheme: st.docTheme, fontFamily: st.fontFamily, baseFontSizePx: st.baseFontSizePx, lineHeight: st.lineHeight })), null, 2)} as const;

function interpDocTpl(raw: string, env: Record<string, unknown>): string {
  return (raw || '').replace(/\\{([^{}]+)\\}/g, (m, k: string) => {
    const key = k.trim();
    return key in env ? String(env[key]) : m;
  });
}

export function LeanRichDocumentView(props: { title: string; subtitle?: string; author?: string; pageSize: string; docTheme: string; editable: boolean; env: Record<string, unknown> }) {
  const [markdownMode, setMarkdownMode] = React.useState(false);
  const title = interpDocTpl(props.title, props.env);
  const subtitle = interpDocTpl(props.subtitle || '', props.env);
  const author = interpDocTpl(props.author || '', props.env);

  const exportMarkdown = () => {
    const parts = [\`# \${title}\`, subtitle, ...RICH_DOC_SECTIONS.map((s) => \`## \${interpDocTpl(s.heading, props.env)}\\n\${interpDocTpl(s.bodyMarkdown, props.env)}\`), ...RICH_DOC_PARAGRAPHS.map((p) => interpDocTpl(p.text, props.env)), ...RICH_DOC_LIST_ITEMS.map((li) => \`- [\${li.checked ? 'x' : ' '}] \${interpDocTpl(li.text, props.env)}\`), ...RICH_DOC_CALLOUTS.map((c) => \`> [!\${c.calloutKind.toUpperCase()}] \${interpDocTpl(c.title, props.env)}\\n> \${interpDocTpl(c.body, props.env)}\`)];
    return parts.filter(Boolean).join('\\n\\n');
  };

  const downloadDoc = (ext: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = \`\${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.\${ext}\`;
    a.click();
  };

  return (
    <article style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 18, background: '#ffffff', color: '#0f172a' }}>
      <div role="toolbar" aria-label="Rich text document controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        <button type="button" aria-pressed={!markdownMode} onClick={() => setMarkdownMode(false)}>WYSIWYG</button>
        <button type="button" aria-pressed={markdownMode} onClick={() => setMarkdownMode(true)}>Markdown</button>
        <button type="button" onClick={() => downloadDoc('md', exportMarkdown(), 'text/markdown;charset=utf-8')}>Export MD</button>
        <button type="button" onClick={() => downloadDoc('html', \`<!DOCTYPE html><html><body><h1>\${title}</h1><pre>\${exportMarkdown()}</pre></body></html>\`, 'text/html;charset=utf-8')}>Export HTML</button>
      </div>
      {markdownMode ? (
        <textarea readOnly={!props.editable} rows={12} style={{ width: '100%', fontFamily: 'monospace' }} defaultValue={exportMarkdown()} />
      ) : (
        <div contentEditable={props.editable} suppressContentEditableWarning>
          <h1 style={{ textWrap: 'balance' }}>{title}</h1>
          {subtitle && <p style={{ color: '#475569' }}>{subtitle}</p>}
          {author && <div style={{ fontSize: 12, color: '#64748b', marginBottom: 12 }}>By {author}</div>}
          {RICH_DOC_SECTIONS.map((s) => (
            <section key={s.id}>
              <h2 style={{ textWrap: 'balance' }}>{interpDocTpl(s.heading, props.env)}</h2>
              {s.bodyMarkdown && <p style={{ textWrap: 'pretty' }}>{interpDocTpl(s.bodyMarkdown, props.env)}</p>}
            </section>
          ))}
          {RICH_DOC_INLINES.length > 0 && (
            <p style={{ textWrap: 'pretty' }}>
              {RICH_DOC_INLINES.map((inl) => (
                <span key={inl.id} style={{ marginRight: 6 }}>{interpDocTpl(inl.text || inl.expr, props.env)}</span>
              ))}
            </p>
          )}
          {RICH_DOC_PARAGRAPHS.filter((p) => p.text).map((p) => (
            p.blockKind === 'code'
              ? <pre key={p.id}><code>{interpDocTpl(p.text, props.env)}</code></pre>
              : <p key={p.id} style={{ textWrap: 'pretty' }}>{interpDocTpl(p.text, props.env)}</p>
          ))}
          {RICH_DOC_LIST_ITEMS.length > 0 && (
            <ul>{RICH_DOC_LIST_ITEMS.map((li) => <li key={li.id}>{li.checked ? '☑ ' : '☐ '}{interpDocTpl(li.text, props.env)}</li>)}</ul>
          )}
          {RICH_DOC_TABLES.map((t) => (
            <table key={t.id} style={{ width: '100%', borderCollapse: 'collapse', margin: '10px 0' }}>
              <thead><tr>{t.headers.map((h, i) => <th key={i} style={{ border: '1px solid #cbd5e1', padding: 6 }}>{h}</th>)}</tr></thead>
              <tbody>{t.staticRows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => <td key={ci} style={{ border: '1px solid #cbd5e1', padding: 6 }}>{interpDocTpl(c, props.env)}</td>)}</tr>)}</tbody>
            </table>
          ))}
          {RICH_DOC_CALLOUTS.map((c) => (
            <aside key={c.id} style={{ borderLeft: '4px solid #10b981', padding: '8px 12px', background: '#f8fafc', margin: '10px 0' }}>
              <strong>{interpDocTpl(c.title, props.env)}</strong>
              <p style={{ margin: '4px 0 0' }}>{interpDocTpl(c.body, props.env)}</p>
            </aside>
          ))}
        </div>
      )}
    </article>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML / JS RICH DOCUMENT RUNTIME EMITTER
 * ========================================================================= */
export function emitJsRichDocRuntime(graph: SpecGraph): string {
  if (!hasRichDocNodes(graph)) return '';
  const eff = collectEffectiveRichDocNodes(graph);
  const { sections, paragraphs, tables, callouts, inlines, listItems, fragments } = eff;
  const resolvedTables = tables.map((t) => {
    const r = resolveTableHeadersAndRows(t, graph);
    return { caption: t.caption || '', headers: r.headers, rows: r.rows };
  });

  return `
    /* === Standalone Browser Rich Text Document Engine, Sub-Programs & Exporter === */
    const __DOC_SECTIONS__ = ${JSON.stringify(sections.map((s) => ({ heading: s.heading, level: s.headingLevel, body: s.bodyMarkdown })))};
    const __DOC_PARAS__ = ${JSON.stringify(paragraphs.map((p) => ({ kind: p.blockKind, text: p.text, lang: p.codeLang || 'text' })))};
    const __DOC_INLINES__ = ${JSON.stringify(inlines.map((i) => ({ kind: i.inlineKind, text: i.text, expr: i.expr || '', href: i.href || '' })))};
    const __DOC_LIST_ITEMS__ = ${JSON.stringify(listItems.map((li) => ({ text: li.text, checked: Boolean(li.checked) })))};
    const __DOC_TABLES__ = ${JSON.stringify(resolvedTables)};
    const __DOC_CALLOUTS__ = ${JSON.stringify(callouts.map((c) => ({ kind: c.calloutKind, title: c.title, body: c.body })))};
    const __DOC_FRAGMENTS__ = ${JSON.stringify(fragments.map((f) => ({ name: f.fragmentName || f.name, columns: f.columns || 1, conditionExpr: f.conditionExpr || '' })))};

    function __interpDoc(raw, env) {
      return String(raw || '').replace(/\\{([^{}]+)\\}/g, (m, k) => (k.trim() in env ? String(env[k.trim()]) : m));
    }
    function __escDoc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    function __renderAllRichDocs(env) {
      document.querySelectorAll('[data-lean-richdoc]').forEach((el) => {
        const title = __interpDoc(el.dataset.title || 'Document', env);
        const sub = __interpDoc(el.dataset.subtitle || '', env);
        const author = __interpDoc(el.dataset.author || '', env);
        const parts = ['<h1 style="text-wrap:balance;margin-top:0">' + __escDoc(title) + '</h1>'];
        if (sub) parts.push('<p style="color:#475569">' + __escDoc(sub) + '</p>');
        if (author) parts.push('<div style="font-size:12px;color:#64748b;margin-bottom:12px">By ' + __escDoc(author) + '</div>');
        __DOC_SECTIONS__.forEach((s) => {
          const h = 'h' + Math.min(6, Math.max(1, s.level || 2));
          parts.push('<' + h + ' style="text-wrap:balance">' + __escDoc(__interpDoc(s.heading, env)) + '</' + h + '>' + (s.body ? '<p style="text-wrap:pretty">' + __escDoc(__interpDoc(s.body, env)) + '</p>' : ''));
        });
        if (__DOC_INLINES__.length) {
          parts.push('<p style="text-wrap:pretty">' + __DOC_INLINES__.map((i) => __escDoc(__interpDoc(i.text || i.expr, env))).join(' ') + '</p>');
        }
        __DOC_PARAS__.forEach((p) => {
          if (!p.text) return;
          const txt = __interpDoc(p.text, env);
          parts.push(p.kind === 'code' ? '<pre><code>' + __escDoc(txt) + '</code></pre>' : '<p style="text-wrap:pretty">' + __escDoc(txt) + '</p>');
        });
        if (__DOC_LIST_ITEMS__.length) {
          parts.push('<ul>' + __DOC_LIST_ITEMS__.map((li) => '<li>' + (li.checked ? '☑ ' : '☐ ') + __escDoc(__interpDoc(li.text, env)) + '</li>').join('') + '</ul>');
        }
        __DOC_TABLES__.forEach((t) => {
          const th = t.headers.map((h) => '<th style="border:1px solid #cbd5e1;padding:6px">' + __escDoc(h) + '</th>').join('');
          const tr = t.rows.map((r) => '<tr>' + r.map((c) => '<td style="border:1px solid #cbd5e1;padding:6px">' + __escDoc(__interpDoc(c, env)) + '</td>').join('') + '</tr>').join('');
          parts.push('<table style="width:100%;border-collapse:collapse;margin:10px 0"><thead><tr>' + th + '</tr></thead><tbody>' + tr + '</tbody></table>');
        });
        __DOC_CALLOUTS__.forEach((c) => {
          parts.push('<aside style="border-left:4px solid #10b981;padding:8px 12px;background:#f8fafc;margin:10px 0"><strong>' + __escDoc(__interpDoc(c.title, env)) + '</strong><p style="margin:4px 0 0">' + __escDoc(__interpDoc(c.body, env)) + '</p></aside>');
        });
        el.innerHTML = parts.join('');
      });
    }
`;
}

/* =========================================================================
 * 4. UNO PLATFORM / C# RICH TEXT DOCUMENT & EXPORTER EMITTER
 * ========================================================================= */
export function emitCSharpRichDocuments(graph: SpecGraph, nsName: string): string {
  if (!hasRichDocNodes(graph)) return '';
  const eff = collectEffectiveRichDocNodes(graph);
  const { documents: docs, sections, tables, callouts, inlines, fragments, styles } = eff;
  const initEnv = evaluateFullEnv(graph, computeInitialStateMap(graph));
  const primaryAst = docs[0] ? composeRichDocumentAst(docs[0], graph, initEnv) : null;

  return [
    '',
    `// === Composable Rich Text Document Primitives, Sub-Programs & Exporters (${nsName}) ===`,
    `namespace ${nsName}.Documents;`,
    '',
    'public sealed record InlineRun(string Text, bool Bold = false, bool Italic = false, bool Underline = false, bool Code = false, string? Href = null);',
    'public sealed record DocumentBlock(string Kind, string HeadingOrTitle, string Body, int Level = 2);',
    'public sealed record DocumentTableSpec(string Caption, string[] Headers, string[][] Rows);',
    'public sealed record DocumentFragmentSpec(string Name, int Columns, string ConditionExpr);',
    '',
    'public sealed class RichDocumentModel',
    '{',
    `    public string Title { get; set; } = ${esc(primaryAst?.title || docs[0]?.title || 'Document')};`,
    `    public string PageSize { get; set; } = ${esc(primaryAst?.pageSize || styles[0]?.pageSize || docs[0]?.pageSize || 'a4')};`,
    `    public string Theme { get; set; } = ${esc(primaryAst?.theme || styles[0]?.docTheme || docs[0]?.docTheme || 'editorial')};`,
    '    public List<DocumentBlock> Blocks { get; } = new()',
    '    {',
    ...sections.map((s) => `        new("section", ${esc(s.heading)}, ${esc(s.bodyMarkdown)}, ${s.headingLevel || 2}),`),
    ...callouts.map((c) => `        new("callout", ${esc(c.title)}, ${esc(c.body)}, 0),`),
    '    };',
    '    public List<InlineRun> InlineRuns { get; } = new()',
    '    {',
    ...inlines.map((i) => `        new(${esc(i.text || i.expr || '')}, ${Boolean(i.bold)}, ${Boolean(i.italic)}, ${Boolean(i.underline)}, ${Boolean(i.code)}, ${i.href ? esc(i.href) : 'null'}),`),
    '    };',
    '    public List<DocumentFragmentSpec> Fragments { get; } = new()',
    '    {',
    ...fragments.map((f) => `        new(${esc(f.fragmentName || f.name)}, ${f.columns || 1}, ${esc(f.conditionExpr || '')}),`),
    '    };',
    `    public static int TableCount => ${tables.length};`,
    '',
    '    public string ExportMarkdown()',
    '    {',
    '        var lines = new List<string> { $"# {Title}", "" };',
    '        foreach (var b in Blocks)',
    '        {',
    '            if (b.Kind == "section") { lines.Add($"{new string(\'#\', Math.Clamp(b.Level, 1, 6))} {b.HeadingOrTitle}"); lines.Add(b.Body); lines.Add(""); }',
    '            else { lines.Add($"> [!NOTE] {b.HeadingOrTitle}"); lines.Add($"> {b.Body}"); lines.Add(""); }',
    '        }',
    '        return string.Join("\\n", lines);',
    '    }',
    '}'
  ].join('\n');
}

/* =========================================================================
 * 5. FERROUI / RUST RICH TEXT DOCUMENT AST & EXPORTER EMITTER
 * ========================================================================= */
export function emitRustRichDocuments(graph: SpecGraph): string {
  if (!hasRichDocNodes(graph)) return '';
  const eff = collectEffectiveRichDocNodes(graph);
  const { documents: docs, sections, tables, callouts, fragments, styles } = eff;
  const initEnv = evaluateFullEnv(graph, computeInitialStateMap(graph));
  const primaryAst = docs[0] ? composeRichDocumentAst(docs[0], graph, initEnv) : null;

  return [
    '',
    '// === FerroUI Composable Rich Text Document AST, Sub-Programs & Exporters ===',
    '#[derive(Debug, Clone)]',
    'pub struct InlineRun { pub text: String, pub bold: bool, pub italic: bool, pub code: bool }',
    '',
    '#[derive(Debug, Clone)]',
    'pub enum DocBlock {',
    '    Section { level: u8, heading: String, body: String },',
    '    Callout { kind: String, title: String, body: String },',
    '    Table { caption: String, headers: Vec<String> },',
    '    Fragment { name: String, columns: u8, conditional: bool },',
    '}',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct RichDocument {',
    '    pub title: String,',
    '    pub page_size: String,',
    '    pub theme: String,',
    '    pub blocks: Vec<DocBlock>,',
    '}',
    '',
    'impl RichDocument {',
    '    pub fn export_markdown(&self) -> String {',
    '        let mut out = format!("# {}\\n\\n", self.title);',
    '        for b in &self.blocks {',
    '            match b {',
    '                DocBlock::Section { level, heading, body } => out.push_str(&format!("{} {}\\n\\n{}\\n\\n", "#".repeat((*level).clamp(1, 6) as usize), heading, body)),',
    '                DocBlock::Callout { kind, title, body } => out.push_str(&format!("> [!{}] {}\\n> {}\\n\\n", kind.to_uppercase(), title, body)),',
    '                DocBlock::Table { caption, headers } => out.push_str(&format!("**{}**\\n| {} |\\n\\n", caption, headers.join(" | "))),',
    '                DocBlock::Fragment { name, .. } => out.push_str(&format!("<!-- fragment: {} -->\\n\\n", name)),',
    '            }',
    '        }',
    '        out',
    '    }',
    '}',
    '',
    'pub fn build_rich_document() -> RichDocument {',
    '    RichDocument {',
    `        title: String::from(${esc(primaryAst?.title || docs[0]?.title || 'Document')}),`,
    `        page_size: String::from(${esc(primaryAst?.pageSize || styles[0]?.pageSize || docs[0]?.pageSize || 'a4')}),`,
    `        theme: String::from(${esc(primaryAst?.theme || styles[0]?.docTheme || docs[0]?.docTheme || 'editorial')}),`,
    '        blocks: vec![',
    ...sections.map((s) => `            DocBlock::Section { level: ${s.headingLevel || 2}, heading: String::from(${esc(s.heading)}), body: String::from(${esc(s.bodyMarkdown)}) },`),
    ...tables.map((t) => {
      const r = resolveTableHeadersAndRows(t, graph);
      return `            DocBlock::Table { caption: String::from(${esc(t.caption || t.name)}), headers: vec![${r.headers.map((h) => `String::from(${esc(h)})`).join(', ')}] },`;
    }),
    ...callouts.map((c) => `            DocBlock::Callout { kind: String::from(${esc(c.calloutKind || 'info')}), title: String::from(${esc(c.title)}), body: String::from(${esc(c.body)}) },`),
    ...fragments.map((f) => `            DocBlock::Fragment { name: String::from(${esc(f.fragmentName || f.name)}), columns: ${Math.min(3, Math.max(1, f.columns || 1))}, conditional: ${Boolean(f.conditionExpr?.trim())} },`),
    '        ],',
    '    }',
    '}'
  ].join('\n');
}
