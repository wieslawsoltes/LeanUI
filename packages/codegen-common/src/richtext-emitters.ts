import {
  getNodesByKind,
  sanitizeIdent,
  type DocCalloutNode,
  type DocParagraphNode,
  type DocSectionNode,
  type DocTableNode,
  type RichDocumentNode,
  type SpecGraph
} from '@leanui/core';

export function hasRichDocNodes(graph: SpecGraph): boolean {
  return graph.nodes.some(
    (n) =>
      n.kind === 'rich_document' ||
      n.kind === 'doc_section' ||
      n.kind === 'doc_paragraph' ||
      n.kind === 'doc_table' ||
      n.kind === 'doc_callout'
  );
}

function esc(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

/* =========================================================================
 * 1. LEAN 4 FORMAL RICH DOCUMENT SPECIFICATION EMITTER
 * ========================================================================= */
export function emitLeanRichDocuments(graph: SpecGraph): string[] {
  if (!hasRichDocNodes(graph)) return [];
  const docs = getNodesByKind(graph.nodes, 'rich_document');
  const sections = getNodesByKind(graph.nodes, 'doc_section');
  const paragraphs = getNodesByKind(graph.nodes, 'doc_paragraph');
  const tables = getNodesByKind(graph.nodes, 'doc_table');
  const callouts = getNodesByKind(graph.nodes, 'doc_callout');

  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    Composable Rich Text Document Primitives & Formal Structural Certificates',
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

  tables.forEach((t: DocTableNode) => {
    const id = sanitizeIdent(t.name, 'docTbl');
    lines.push(
      `def docTbl_${id} : DocTableSpec := { name := ${esc(t.name)}, caption := ${esc(t.caption || t.name)}, columnCount := ${Math.max(1, (t.headers || []).length)} }`
    );
  });

  callouts.forEach((c: DocCalloutNode) => {
    const id = sanitizeIdent(c.name, 'docCallout');
    lines.push(
      `def docCallout_${id} : DocCalloutSpec := { name := ${esc(c.name)}, calloutKind := ${esc(c.calloutKind || 'info')}, title := ${esc(c.title || c.name)} }`
    );
  });

  docs.forEach((d: RichDocumentNode) => {
    const id = sanitizeIdent(d.name, 'richDoc');
    const wiredCount = graph.edges.filter((e) => e.toNode === d.id && e.toPort === 'blocks').length;
    lines.push(
      `def richDoc_${id} : RichDocumentSpec := { name := ${esc(d.name)}, title := ${esc(d.title)}, pageSize := ${esc(d.pageSize)}, docTheme := ${esc(d.docTheme)}, editable := ${Boolean(d.editable)}, blockCount := ${(d.blocks || []).length + wiredCount} }`
    );
  });

  if (sections.length > 0 || docs.length > 0) {
    lines.push('');
    sections.forEach((s) => {
      const id = sanitizeIdent(s.name, 'docSec');
      lines.push(
        `theorem docSec_${id}_heading_valid : docSec_${id}.headingLevel >= 1 ∧ docSec_${id}.headingLevel <= 6 := by decide`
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
  const sections = getNodesByKind(graph.nodes, 'doc_section');
  const paragraphs = getNodesByKind(graph.nodes, 'doc_paragraph');
  const tables = getNodesByKind(graph.nodes, 'doc_table');
  const callouts = getNodesByKind(graph.nodes, 'doc_callout');

  return `
/* === Composable Rich Text Document Primitives & WYSIWYG Exporter === */
export const RICH_DOC_SECTIONS = ${JSON.stringify(sections.map((s) => ({ id: s.id, name: s.name, heading: s.heading, headingLevel: s.headingLevel, bodyMarkdown: s.bodyMarkdown, columns: s.columns || 1 })), null, 2)} as const;
export const RICH_DOC_PARAGRAPHS = ${JSON.stringify(paragraphs.map((p) => ({ id: p.id, name: p.name, blockKind: p.blockKind, text: p.text, align: p.align || 'left', codeLang: p.codeLang || 'lean4' })), null, 2)} as const;
export const RICH_DOC_TABLES = ${JSON.stringify(tables.map((t) => ({ id: t.id, name: t.name, caption: t.caption || '', headers: t.headers || [], staticRows: t.staticRows || [] })), null, 2)} as const;
export const RICH_DOC_CALLOUTS = ${JSON.stringify(callouts.map((c) => ({ id: c.id, name: c.name, calloutKind: c.calloutKind, title: c.title, body: c.body, citeOrCaption: c.citeOrCaption || '' })), null, 2)} as const;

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
    const parts = [\`# \${title}\`, subtitle, ...RICH_DOC_SECTIONS.map((s) => \`## \${interpDocTpl(s.heading, props.env)}\\n\${interpDocTpl(s.bodyMarkdown, props.env)}\`), ...RICH_DOC_PARAGRAPHS.map((p) => interpDocTpl(p.text, props.env)), ...RICH_DOC_CALLOUTS.map((c) => \`> [!\${c.calloutKind.toUpperCase()}] \${interpDocTpl(c.title, props.env)}\\n> \${interpDocTpl(c.body, props.env)}\`)];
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
              <p style={{ textWrap: 'pretty' }}>{interpDocTpl(s.bodyMarkdown, props.env)}</p>
            </section>
          ))}
          {RICH_DOC_PARAGRAPHS.map((p) => (
            p.blockKind === 'code'
              ? <pre key={p.id}><code>{interpDocTpl(p.text, props.env)}</code></pre>
              : <p key={p.id} style={{ textWrap: 'pretty' }}>{interpDocTpl(p.text, props.env)}</p>
          ))}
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
  const sections = getNodesByKind(graph.nodes, 'doc_section');
  const paragraphs = getNodesByKind(graph.nodes, 'doc_paragraph');
  const tables = getNodesByKind(graph.nodes, 'doc_table');
  const callouts = getNodesByKind(graph.nodes, 'doc_callout');

  return `
    /* === Standalone Browser Rich Text Document Engine & Exporter === */
    const __DOC_SECTIONS__ = ${JSON.stringify(sections.map((s) => ({ heading: s.heading, level: s.headingLevel, body: s.bodyMarkdown })))};
    const __DOC_PARAS__ = ${JSON.stringify(paragraphs.map((p) => ({ kind: p.blockKind, text: p.text, lang: p.codeLang || 'text' })))};
    const __DOC_TABLES__ = ${JSON.stringify(tables.map((t) => ({ caption: t.caption || '', headers: t.headers || [], rows: t.staticRows || [] })))};
    const __DOC_CALLOUTS__ = ${JSON.stringify(callouts.map((c) => ({ kind: c.calloutKind, title: c.title, body: c.body })))};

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
          parts.push('<' + h + ' style="text-wrap:balance">' + __escDoc(__interpDoc(s.heading, env)) + '</' + h + '><p style="text-wrap:pretty">' + __escDoc(__interpDoc(s.body, env)) + '</p>');
        });
        __DOC_PARAS__.forEach((p) => {
          const txt = __interpDoc(p.text, env);
          parts.push(p.kind === 'code' ? '<pre><code>' + __escDoc(txt) + '</code></pre>' : '<p style="text-wrap:pretty">' + __escDoc(txt) + '</p>');
        });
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
  const docs = getNodesByKind(graph.nodes, 'rich_document');
  const sections = getNodesByKind(graph.nodes, 'doc_section');
  const tables = getNodesByKind(graph.nodes, 'doc_table');
  const callouts = getNodesByKind(graph.nodes, 'doc_callout');

  return [
    '',
    `// === Composable Rich Text Document Primitives & Exporters (${nsName}) ===`,
    `namespace ${nsName}.Documents;`,
    '',
    'public sealed record InlineRun(string Text, bool Bold = false, bool Italic = false, bool Underline = false, bool Code = false, string? Href = null);',
    'public sealed record DocumentBlock(string Kind, string HeadingOrTitle, string Body, int Level = 2);',
    'public sealed record DocumentTableSpec(string Caption, string[] Headers, string[][] Rows);',
    '',
    'public sealed class RichDocumentModel',
    '{',
    `    public string Title { get; set; } = ${esc(docs[0]?.title || 'Document')};`,
    `    public string PageSize { get; set; } = ${esc(docs[0]?.pageSize || 'a4')};`,
    `    public string Theme { get; set; } = ${esc(docs[0]?.docTheme || 'editorial')};`,
    '    public List<DocumentBlock> Blocks { get; } = new()',
    '    {',
    ...sections.map((s) => `        new("section", ${esc(s.heading)}, ${esc(s.bodyMarkdown)}, ${s.headingLevel || 2}),`),
    ...callouts.map((c) => `        new("callout", ${esc(c.title)}, ${esc(c.body)}, 0),`),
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
  const docs = getNodesByKind(graph.nodes, 'rich_document');
  const sections = getNodesByKind(graph.nodes, 'doc_section');
  const tables = getNodesByKind(graph.nodes, 'doc_table');
  const callouts = getNodesByKind(graph.nodes, 'doc_callout');

  return [
    '',
    '// === FerroUI Composable Rich Text Document AST & Multi-Format Exporters ===',
    '#[derive(Debug, Clone)]',
    'pub struct InlineRun { pub text: String, pub bold: bool, pub italic: bool, pub code: bool }',
    '',
    '#[derive(Debug, Clone)]',
    'pub enum DocBlock {',
    '    Section { level: u8, heading: String, body: String },',
    '    Callout { kind: String, title: String, body: String },',
    '    Table { caption: String, headers: Vec<String> },',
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
    '            }',
    '        }',
    '        out',
    '    }',
    '}',
    '',
    'pub fn build_rich_document() -> RichDocument {',
    '    RichDocument {',
    `        title: String::from(${esc(docs[0]?.title || 'Document')}),`,
    `        page_size: String::from(${esc(docs[0]?.pageSize || 'a4')}),`,
    `        theme: String::from(${esc(docs[0]?.docTheme || 'editorial')}),`,
    '        blocks: vec![',
    ...sections.map((s) => `            DocBlock::Section { level: ${s.headingLevel || 2}, heading: String::from(${esc(s.heading)}), body: String::from(${esc(s.bodyMarkdown)}) },`),
    ...tables.map((t) => `            DocBlock::Table { caption: String::from(${esc(t.caption || t.name)}), headers: vec![${(t.headers || []).map((h) => `String::from(${esc(h)})`).join(', ')}] },`),
    ...callouts.map((c) => `            DocBlock::Callout { kind: String::from(${esc(c.calloutKind || 'info')}), title: String::from(${esc(c.title)}), body: String::from(${esc(c.body)}) },`),
    '        ],',
    '    }',
    '}'
  ].join('\n');
}
