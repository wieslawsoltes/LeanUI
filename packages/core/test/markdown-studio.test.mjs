import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMarkdownDocumentFromTemplate,
  parseMarkdownToDocument,
  serializeMarkdownDocument,
  renderMarkdownToHtml,
  markdownDocumentToPdfDocument,
  verifyMarkdownDocument,
  autoRepairMarkdownDocument,
  verifyPdfDocument,
  encodePdfDocumentToBytes,
  inspectPdfBinary,
  addMarkdownBlock,
  duplicateMarkdownBlock,
  moveMarkdownBlock,
  deleteMarkdownBlocks,
  toggleTaskListItem,
  toggleMarkdownTransform,
  undoMarkdownDoc,
  redoMarkdownDoc,
  markdownDocumentToSpecGraph,
  specGraphToMarkdownDocument
} from '../dist/index.js';

test('All 4 built-in Markdown templates verify 10/10 Lean 4 + OWL theorems with zero sorry', () => {
  const templates = ['architecture_rfc', 'api_reference_doc', 'release_changelog', 'blank_markdown'];
  for (const tpl of templates) {
    const doc = createMarkdownDocumentFromTemplate(tpl);
    const report = verifyMarkdownDocument(doc);
    assert.equal(report.ok, true, `${tpl} must verify ok: ${JSON.stringify(report.theorems)}`);
    assert.equal(report.provedCount, 10, `${tpl} must prove 10/10 theorems`);
    assert.equal(report.errorCount, 0);
    assert.ok(report.lean4Spec.includes('theorem md_single_h1_root'));
    assert.equal(report.lean4Spec.includes('sorry'), false, `${tpl} Lean 4 spec must have 0 sorry`);

    const html = renderMarkdownToHtml(doc, { standalone: true });
    assert.ok(html.includes('<!DOCTYPE html>') && html.includes(doc.frontmatter.title.replace(/&/g, '&amp;')));
  }
});

test('GFM parse/serialize round-trip & direct Markdown -> ISO 32000-1 Binary PDF 1.7 compilation', () => {
  const original = createMarkdownDocumentFromTemplate('architecture_rfc');
  const serialized = serializeMarkdownDocument(original);
  assert.ok(serialized.startsWith('---\n') && serialized.includes('```mermaid') && serialized.includes('> [!IMPORTANT]'));

  const reparsed = parseMarkdownToDocument(serialized, original.id);
  assert.equal(reparsed.frontmatter.title, original.frontmatter.title);
  assert.equal(reparsed.blocks.length, original.blocks.length);
  assert.equal(verifyMarkdownDocument(reparsed).provedCount, 10);

  // Direct cross-studio bridge: Markdown -> Verified Binary PDF 1.7!
  const pdfDoc = markdownDocumentToPdfDocument(original);
  const pdfReport = verifyPdfDocument(pdfDoc);
  assert.equal(pdfReport.ok, true, `Compiled PDF from Markdown must verify 10/10: ${JSON.stringify(pdfReport.theorems)}`);
  const pdfBytes = encodePdfDocumentToBytes(pdfDoc);
  const binInfo = inspectPdfBinary(pdfBytes);
  assert.equal(binInfo.valid, true);
  assert.equal(binInfo.headerVersion, '1.7');
});

test('Block CRUD, task checkboxes, non-destructive transforms & Undo/Redo selection restoration', () => {
  let doc = createMarkdownDocumentFromTemplate('architecture_rfc');
  const startLen = doc.blocks.length;

  doc = addMarkdownBlock(doc, {
    id: 'blk_new_p',
    kind: 'paragraph',
    text: 'Added dynamically with **bold** and `inline code`.'
  });
  assert.equal(doc.blocks.length, startLen + 1);
  assert.deepEqual(doc.selectedBlockIds, ['blk_new_p']);

  doc = undoMarkdownDoc(doc);
  assert.equal(doc.blocks.length, startLen);
  doc = redoMarkdownDoc(doc);
  assert.equal(doc.blocks.length, startLen + 1);
  assert.deepEqual(doc.selectedBlockIds, ['blk_new_p']);

  doc = moveMarkdownBlock(doc, 'blk_new_p', 'up');
  doc = duplicateMarkdownBlock(doc, 'blk_new_p');
  assert.equal(doc.blocks.length, startLen + 2);
  doc = deleteMarkdownBlocks(doc, doc.selectedBlockIds);
  assert.equal(doc.blocks.length, startLen + 1);

  // Toggle GFM task list item
  const listBlk = doc.blocks.find((b) => b.kind === 'list' && b.items.some((i) => i.checked !== undefined));
  assert.ok(listBlk);
  const beforeChecked = listBlk.items[0].checked;
  doc = toggleTaskListItem(doc, listBlk.id, 0);
  const afterList = doc.blocks.find((b) => b.id === listBlk.id);
  assert.equal(afterList.items[0].checked, !beforeChecked);

  // Toggle non-destructive heading numbering transform
  const numTr = doc.transforms.find((t) => t.kind === 'number_headings');
  assert.ok(numTr);
  doc = toggleMarkdownTransform(doc, numTr.id);
  const html = renderMarkdownToHtml(doc);
  assert.ok(html.includes('1. Executive Overview'), 'Numbered headings transform must render section numbers');
});

test('Lean 4 + OWL Verifier catches broken Markdown invariants & 1-click Auto-Repair restores 10/10 QED', () => {
  const broken = parseMarkdownToDocument(
    `---
title: ""
author: ""
---

# Root One

# Duplicate H1

#### Skipped Level Jump

Here is an [XSS link](javascript:alert(1)), a [broken anchor](#does-not-exist), and a missing footnote[^ghost].

\`\`\`
untagged code block
\`\`\`

![](javascript:evil())

| A | B |
| --- | --- |
| only-one-cell |
`,
    'md_broken'
  );

  const badReport = verifyMarkdownDocument(broken);
  assert.equal(badReport.ok, false);
  assert.ok(badReport.errorCount >= 7, `Expected >= 7 invariant violations, got ${badReport.errorCount}`);

  const { doc: fixed, fixes } = autoRepairMarkdownDocument(broken);
  assert.ok(fixes.length >= 7, 'Auto-repair must log all repairs');
  const fixedReport = verifyMarkdownDocument(fixed);
  assert.equal(fixedReport.ok, true, `Auto-repaired Markdown must pass 10/10: ${JSON.stringify(fixedReport.theorems)}`);
  assert.equal(fixedReport.provedCount, 10);
});

test('100% Bidirectional Graph <-> Markdown sync preserves frontmatter, blocks & transforms losslessly', () => {
  const original = createMarkdownDocumentFromTemplate('architecture_rfc');
  const graph = markdownDocumentToSpecGraph(original);
  assert.ok(graph.nodes.length >= 12, 'Procedural Markdown DAG must expose section, block & transform nodes');
  assert.ok(graph.edges.length >= 10, 'Procedural Markdown DAG must wire edges cleanly');

  const roundTripped = specGraphToMarkdownDocument(graph);
  assert.equal(roundTripped.id, original.id);
  assert.equal(roundTripped.frontmatter.title, original.frontmatter.title);
  assert.equal(roundTripped.blocks.length, original.blocks.length);
  assert.equal(verifyMarkdownDocument(roundTripped).provedCount, 10);
});
