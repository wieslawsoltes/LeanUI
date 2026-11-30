import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESETS,
  clonePreset,
  composeRichDocumentAst,
  computeInitialStateMap,
  computeRichDocumentMetrics,
  createDefaultNode,
  createSolutionFromTemplate,
  evaluateFullEnv,
  exportRichDocument,
  findPortDef,
  isPortCompatible,
  isSafeDocUrl,
  parseInlineMarkdown,
  parseMarkdownToBlocks,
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
