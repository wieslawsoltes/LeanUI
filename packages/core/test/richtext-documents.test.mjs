import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  applyActionToState,
  clonePreset,
  collectEffectiveRichDocNodes,
  composeRichDocumentAst,
  computeInitialStateMap,
  computeRichDocumentMetrics,
  createDefaultNode,
  createSolutionFromTemplate,
  docCalloutToSubGraph,
  docParagraphToSubGraph,
  docSectionToSubGraph,
  docTableToSubGraph,
  evaluateFullEnv,
  exportRichDocument,
  findPortDef,
  getNodesByKind,
  isPortCompatible,
  isSafeDocUrl,
  parseInlineMarkdown,
  parseMarkdownToBlocks,
  richDocumentToSubGraph,
  serializeBlocksToMarkdown
} from '../dist/index.js';

test('Rich text document node factories & typed ports (DocBlock, DocInline)', () => {
  const rd = createDefaultNode('rich_document', 1, 0, 0);
  const sec = createDefaultNode('doc_section', 1, 0, 0);
  const para = createDefaultNode('doc_paragraph', 1, 0, 0);
  const tbl = createDefaultNode('doc_table', 1, 0, 0);
  const cal = createDefaultNode('doc_callout', 1, 0, 0);
  const shape = createDefaultNode('shape_2d', 1, 0, 0);

  assert.equal(rd.category, 'view');
  assert.equal(sec.category, 'design');
  assert.equal(isPortCompatible(findPortDef(sec, 'block', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(para, 'block', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(para, 'inline', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(tbl, 'block', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(cal, 'block', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(para, 'block', 'out'), findPortDef(sec, 'children', 'in')), true);
  // Incompatible cross-domain port
  assert.equal(isPortCompatible(findPortDef(shape, 'shape', 'out'), findPortDef(rd, 'blocks', 'in')), false);
});

test('Markdown <-> RichTextBlock AST parsing, round-trip serialization & URL safety', () => {
  assert.equal(isSafeDocUrl('https://lean-lang.org'), true);
  assert.equal(isSafeDocUrl('#section-1'), true);
  assert.equal(isSafeDocUrl('javascript:alert(1)'), false);
  assert.equal(isSafeDocUrl('data:text/html,<script>x</script>'), false);

  const inlines = parseInlineMarkdown('Hello **bold** *italic* `code` [Lean](https://lean-lang.org) <u>under</u>');
  assert.ok(inlines.some((i) => i.bold && i.text === 'bold'));
  assert.ok(inlines.some((i) => i.italic && i.text === 'italic'));
  assert.ok(inlines.some((i) => i.code && i.text === 'code'));
  assert.ok(inlines.some((i) => i.kind === 'link' && i.href === 'https://lean-lang.org'));
  assert.ok(inlines.some((i) => i.underline && i.text === 'under'));

  const md = [
    '## Overview',
    'Paragraph with **bold** text.',
    '- [x] Task one',
    '- [ ] Task two',
    '> [!TIP] Pro Tip',
    '> Keep primitives composable.',
    '| Col A | Col B |',
    '| --- | ---: |',
    '| X | 42 |',
    '```lean4',
    'def x := 1',
    '```',
    '---',
    '<!-- pagebreak -->'
  ].join('\n');

  const blocks = parseMarkdownToBlocks(md);
  assert.ok(blocks.some((b) => b.kind === 'heading' && b.level === 2));
  assert.ok(blocks.some((b) => b.kind === 'list' && b.listStyle === 'checklist' && b.items.length === 2));
  assert.ok(blocks.some((b) => b.kind === 'callout' && b.variant === 'tip'));
  assert.ok(blocks.some((b) => b.kind === 'table' && b.rows.length === 1));
  assert.ok(blocks.some((b) => b.kind === 'code' && b.language === 'lean4'));
  assert.ok(blocks.some((b) => b.kind === 'divider'));
  assert.ok(blocks.some((b) => b.kind === 'page_break'));

  const roundTrip = serializeBlocksToMarkdown(blocks);
  assert.ok(roundTrip.includes('## Overview'));
  assert.ok(roundTrip.includes('- [x] Task one'));
  assert.ok(roundTrip.includes('> [!TIP] Pro Tip'));
  assert.ok(roundTrip.includes('<!-- pagebreak -->'));
});

test('composeRichDocumentAst binds live ViewModel state, Computed values & Collections and exports all 5 formats', () => {
  assert.ok(PRESETS.rich_doc_editor);
  assert.ok(PRESETS.contract_report_builder);

  const g = clonePreset('contract_report_builder');
  const rt = computeInitialStateMap(g);
  const env = evaluateFullEnv(g, rt);
  const docNode = g.nodes.find((n) => n.kind === 'rich_document');
  assert.ok(docNode);

  const ast = composeRichDocumentAst(docNode, g, env);
  assert.equal(ast.title, 'Commercial Proposal — Acme Robotics Inc.');
  assert.equal(ast.pageSize, 'a4');
  assert.equal(ast.theme, 'executive');

  // Verify live Collection (`LineItems`) populated the table block
  const tblBlock = ast.blocks.find((b) => b.kind === 'table');
  assert.ok(tblBlock && tblBlock.kind === 'table');
  assert.equal(tblBlock.rows.length, 3);
  assert.equal(tblBlock.rows[0][0], 'LeanUI Enterprise IDE');

  // Verify Computed (`grossTotal = 3000`, `netTotal = 2700`) interpolated into callout
  const calloutBlock = ast.blocks.find((b) => b.kind === 'callout' && b.title.includes('Commercial Summary'));
  assert.ok(calloutBlock && calloutBlock.kind === 'callout');
  const calloutText = calloutBlock.inlines.map((i) => i.text).join('');
  assert.ok(calloutText.includes('3000') && calloutText.includes('2700'), `Got: ${calloutText}`);

  const metrics = computeRichDocumentMetrics(ast.blocks);
  assert.ok(metrics.wordCount >= 30);
  assert.ok(metrics.tableCount >= 1);

  // All 5 export formats
  const html = exportRichDocument(ast, 'html');
  assert.ok(html.content.includes('<!DOCTYPE html>') && html.content.includes('text-wrap: balance') && html.content.includes('Acme Robotics Inc.'));
  const md = exportRichDocument(ast, 'markdown');
  assert.ok(md.content.includes('---\ntitle:') && md.content.includes('LeanUI Enterprise IDE'));
  const word = exportRichDocument(ast, 'word');
  assert.ok(word.content.includes('urn:schemas-microsoft-com:office:word') && word.ext === 'doc');
  const json = exportRichDocument(ast, 'json');
  assert.equal(JSON.parse(json.content).title, ast.title);
  const txt = exportRichDocument(ast, 'text');
  assert.ok(txt.content.includes('COMMERCIAL PROPOSAL'));

  // Solution templates instantiate cleanly
  const s1 = createSolutionFromTemplate('rich_doc_starter', 'DocStarter');
  assert.equal(s1.projects.length, 2);
  const s2 = createSolutionFromTemplate('enterprise_doc_publishing_suite', 'EnterprisePub');
  assert.equal(s2.projects.length, 3);
  assert.equal(s2.scratchpads.length, 2);
});

test('Atomic Rich Text nodes, typed ports & rich_doc_node_graph evaluate reactively (inlines, checkedExpr, table rows, subGraph, style)', () => {
  const rd = createDefaultNode('rich_document', 1, 0, 0);
  const para = createDefaultNode('doc_paragraph', 1, 0, 0);
  const tbl = createDefaultNode('doc_table', 1, 0, 0);
  const inl = createDefaultNode('doc_inline', 1, 0, 0);
  const li = createDefaultNode('doc_list_item', 1, 0, 0);
  const tr = createDefaultNode('doc_table_row', 1, 0, 0);
  const frag = createDefaultNode('doc_fragment', 1, 0, 0);
  const sty = createDefaultNode('doc_style', 1, 0, 0);
  const sp = createDefaultNode('subprogram', 1, 0, 0);

  assert.equal(isPortCompatible(findPortDef(inl, 'inline', 'out'), findPortDef(para, 'inlines', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(li, 'item', 'out'), findPortDef(para, 'items', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(tr, 'row', 'out'), findPortDef(tbl, 'rowNodes', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(frag, 'block', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(sty, 'docStyle', 'out'), findPortDef(rd, 'docStyle', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(sp, 'doc', 'out'), findPortDef(rd, 'blocks', 'in')), true);
  assert.equal(isPortCompatible(findPortDef(sp, 'inline', 'out'), findPortDef(para, 'inlines', 'in')), true);

  const g = clonePreset('rich_doc_node_graph');
  const eff = collectEffectiveRichDocNodes(g);
  assert.equal(eff.inlines.length, 4);
  assert.equal(eff.listItems.length, 2);
  assert.equal(eff.tableRows.length, 3);
  assert.equal(eff.styles.length, 1);

  const docNode = g.nodes.find((n) => n.kind === 'rich_document');
  const rt0 = computeInitialStateMap(g);
  const env0 = evaluateFullEnv(g, rt0);
  const ast0 = composeRichDocumentAst(docNode, g, env0);

  assert.equal(ast0.pageSize, 'a4');
  assert.equal(ast0.theme, 'executive');
  // Reactive inline variable 8 * 49 = 392
  const introPara = ast0.blocks.find((b) => b.kind === 'paragraph' && b.inlines.some((i) => i.kind === 'variable'));
  assert.ok(introPara && introPara.kind === 'paragraph');
  assert.ok(introPara.inlines.some((i) => i.kind === 'variable' && i.text === '392'));
  assert.ok(introPara.inlines.some((i) => i.kind === 'badge' && i.text === 'LEAN 4 VERIFIED'));
  // Reactive checklist item seats >= 10 starts false (seats=8)
  const chk0 = ast0.blocks.find((b) => b.kind === 'list' && b.listStyle === 'checklist');
  assert.ok(chk0 && chk0.kind === 'list' && chk0.items.length === 2);
  assert.equal(chk0.items[0].checked, true);
  assert.equal(chk0.items[1].checked, false);
  // Visual table rows compiled into table headers + 2 body rows
  const tbl0 = ast0.blocks.find((b) => b.kind === 'table');
  assert.ok(tbl0 && tbl0.kind === 'table');
  assert.deepEqual(tbl0.headers, ['Phase', 'Deliverable', 'Status']);
  assert.equal(tbl0.rows.length, 2);
  // ArchitectureSection.subGraph code + callout compiled
  assert.ok(ast0.blocks.some((b) => b.kind === 'code' && b.language === 'lean4'));
  assert.ok(ast0.blocks.some((b) => b.kind === 'callout' && b.title.includes('Nested Section Sub-Program')));

  // Fire AddFiveSeats (8 -> 13): variable updates to 637 & checklist item auto-checks!
  const addSeats = getNodesByKind(g.nodes, 'action').find((a) => a.name === 'AddFiveSeats');
  const rt1 = applyActionToState(g, addSeats, rt0);
  const env1 = evaluateFullEnv(g, rt1);
  const ast1 = composeRichDocumentAst(docNode, g, env1);
  const intro1 = ast1.blocks.find((b) => b.kind === 'paragraph' && b.inlines.some((i) => i.kind === 'variable'));
  assert.ok(intro1 && intro1.kind === 'paragraph' && intro1.inlines.some((i) => i.kind === 'variable' && i.text === '637'));
  const chk1 = ast1.blocks.find((b) => b.kind === 'list' && b.listStyle === 'checklist');
  assert.ok(chk1 && chk1.kind === 'list' && chk1.items[1].checked === true, 'checkedExpr seats >= 10 should flip to true');
});

test('rich_doc_subprograms composes 2-column DocFragment, conditional conditionExpr fragment & generic subprogram', () => {
  const g = clonePreset('rich_doc_subprograms');
  const docNode = g.nodes.find((n) => n.kind === 'rich_document');
  const rt0 = computeInitialStateMap(g);
  const env0 = evaluateFullEnv(g, rt0);
  const ast0 = composeRichDocumentAst(docNode, g, env0);

  // 2-column ExecHeaderFragment
  assert.ok(ast0.blocks.some((b) => b.kind === 'columns' && b.columnCount === 2));
  // Conditional VolumeDiscountFragment included when discountPct=15
  assert.ok(ast0.blocks.some((b) => b.kind === 'heading' && b.inlines.map((i) => i.text).join('').includes('15% Off')));
  // Generic LegalComplianceSubProgram table + signature included
  assert.ok(ast0.blocks.some((b) => b.kind === 'table' && b.rows.some((r) => r.includes('99.95% Multi-Region SLA'))));
  assert.ok(ast0.blocks.some((b) => b.kind === 'callout' && b.title.includes('Authorized Execution')));

  // Toggle discountPct -> 0: conditional VolumeDiscountFragment cleanly omitted!
  const toggleAct = getNodesByKind(g.nodes, 'action').find((a) => a.name === 'ToggleDiscount');
  const rt1 = applyActionToState(g, toggleAct, rt0);
  const ast1 = composeRichDocumentAst(docNode, g, evaluateFullEnv(g, rt1));
  assert.equal(
    ast1.blocks.some((b) => b.kind === 'heading' && b.inlines.map((i) => i.text).join('').includes('Volume Discount')),
    false,
    'Conditional fragment should be omitted when discountPct == 0'
  );
});

test('All 5 bidirectional Rich Text toSubGraph converters preserve document semantics', () => {
  const g = clonePreset('rich_doc_editor');
  const doc = g.nodes.find((n) => n.kind === 'rich_document');
  const sec = g.nodes.find((n) => n.kind === 'doc_section');
  const para = g.nodes.find((n) => n.kind === 'doc_paragraph' && n.blockKind === 'checklist');
  const tbl = g.nodes.find((n) => n.kind === 'doc_table');
  const cal = g.nodes.find((n) => n.kind === 'doc_callout');

  const secSub = docSectionToSubGraph(sec);
  assert.ok(secSub.nodes.length >= 1);
  sec.bodyMarkdown = '';
  sec.subGraph = secSub;

  const paraSub = docParagraphToSubGraph(para);
  assert.ok(paraSub.nodes.every((n) => n.kind === 'doc_list_item') && paraSub.nodes.length >= 3);
  para.text = '';
  para.subGraph = paraSub;

  const tblSub = docTableToSubGraph(tbl);
  assert.ok(tblSub.nodes.some((n) => n.kind === 'doc_table_row' && n.isHeader));
  assert.ok(tblSub.nodes.some((n) => n.kind === 'doc_table_row' && !n.isHeader));
  tbl.headers = [];
  tbl.staticRows = [];
  tbl.subGraph = tblSub;

  const calSub = docCalloutToSubGraph(cal);
  assert.ok(calSub.nodes.every((n) => n.kind === 'doc_inline') && calSub.nodes.length >= 1);
  cal.body = '';
  cal.subGraph = calSub;

  const docSub = richDocumentToSubGraph({ ...doc, markdownSource: '## Converted\nHello **world**' });
  assert.ok(docSub.nodes.length >= 2);

  const env = evaluateFullEnv(g, computeInitialStateMap(g));
  const ast = composeRichDocumentAst(doc, g, env);
  assert.ok(ast.blocks.some((b) => b.kind === 'list' && b.listStyle === 'checklist' && b.items.length >= 3));
  assert.ok(ast.blocks.some((b) => b.kind === 'table' && b.rows.length >= 2));
});
