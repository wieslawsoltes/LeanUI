import type { PresetDefinition } from '../types.js';

export const RICH_DOC_EDITOR_PRESET: PresetDefinition = {
  key: 'rich_doc_editor',
  label: 'Rich Text Document Studio & WYSIWYG Editor',
  title: 'RichDocStudio',
  nodes: [
    {
      id: 'st_title',
      category: 'viewmodel',
      kind: 'state',
      name: 'docTitle',
      leanType: 'String',
      initValue: 'LeanUI Architecture RFC',
      x: 40,
      y: 40
    },
    {
      id: 'st_author',
      category: 'viewmodel',
      kind: 'state',
      name: 'authorName',
      leanType: 'String',
      initValue: 'Ada Lovelace',
      x: 40,
      y: 165
    },
    {
      id: 'st_rev',
      category: 'viewmodel',
      kind: 'state',
      name: 'revision',
      leanType: 'Nat',
      initValue: '3',
      x: 40,
      y: 290
    },
    {
      id: 'inv_rev',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'RevisionPositive',
      expr: 'revision >= 1',
      x: 40,
      y: 415
    },
    {
      id: 'act_bump',
      category: 'viewmodel',
      kind: 'action',
      name: 'BumpRevision',
      expr: 'revision = revision + 1',
      x: 310,
      y: 260
    },
    {
      id: 'ds_exec',
      category: 'design',
      kind: 'doc_section',
      name: 'ExecSummarySection',
      heading: '1. Executive Summary (Rev {revision})',
      headingLevel: 2,
      bodyMarkdown:
        'This specification documents **{docTitle}**, authored by *{authorName}*. Every block in this document is composed from **typed common primitives** (`heading`, `paragraph`, `list`, `table`, `callout`, `code`, `columns`, `page_break`, `toc`).\n\nChanges to ViewModel state flow reactively into the rendered document and export seamlessly to **HTML5**, **Markdown**, **Word (.doc)**, **JSON AST**, and **Print/PDF**.',
      align: 'left',
      pageBreakBefore: false,
      columns: 2,
      x: 590,
      y: 40
    },
    {
      id: 'dp_check',
      category: 'design',
      kind: 'doc_paragraph',
      name: 'DeliverablesChecklist',
      blockKind: 'checklist',
      text: '[x] Composable document primitives & typed AST\n[x] Live WYSIWYG rich text editing toolbar\n[x] Multi-format export (HTML, Markdown, Word, JSON, PDF)\n[ ] Sign-off for revision {revision}',
      align: 'left',
      x: 590,
      y: 205
    },
    {
      id: 'dt_milestones',
      category: 'design',
      kind: 'doc_table',
      name: 'MilestonesTable',
      caption: 'Release Milestones — Revision {revision}',
      headers: ['Phase', 'Deliverable', 'Owner', 'Status'],
      staticRows: [
        ['P1', 'Rich Text Primitives & AST', '{authorName}', 'Complete'],
        ['P2', 'WYSIWYG Toolbar & Sanitizer', 'Studio Team', 'Verified'],
        ['P3', '5-Target CodeGen & Export', 'Compiler Team', 'Ready']
      ],
      striped: true,
      bordered: true,
      x: 590,
      y: 365
    },
    {
      id: 'dc_tip',
      category: 'design',
      kind: 'doc_callout',
      name: 'VerificationCallout',
      calloutKind: 'tip',
      title: 'Formally Verified Document Links & Structure',
      body: 'Rules **DOC001–DOC003** check heading hierarchy, table column integrity, reactive `{expr}` syntax, and XSS-safe URLs before export.',
      citeOrCaption: 'LeanUI Static Verifier',
      accentHex: '#10b981',
      x: 590,
      y: 525
    },
    {
      id: 'dp_code',
      category: 'design',
      kind: 'doc_paragraph',
      name: 'LeanSnippetBlock',
      blockKind: 'code',
      codeLang: 'lean4',
      text: 'theorem revision_positive (rev : Nat) (h : rev >= 1) : rev + 1 >= 1 := by omega',
      align: 'left',
      x: 590,
      y: 675
    },
    {
      id: 'v_root',
      category: 'view',
      kind: 'container',
      name: 'RichDocRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 910,
      y: 40
    },
    {
      id: 'v_bar',
      category: 'view',
      kind: 'container',
      name: 'DocMetaBar',
      tag: 'div',
      layout: 'row',
      styleVariant: 'plain',
      x: 1210,
      y: 40
    },
    {
      id: 'v_inp_title',
      category: 'view',
      kind: 'input',
      name: 'TitleInput',
      inputType: 'text',
      label: 'Document Title',
      placeholder: 'Enter title…',
      x: 1510,
      y: 20
    },
    {
      id: 'v_inp_author',
      category: 'view',
      kind: 'input',
      name: 'AuthorInput',
      inputType: 'text',
      label: 'Author',
      placeholder: 'Author name…',
      x: 1510,
      y: 135
    },
    {
      id: 'v_btn_bump',
      category: 'view',
      kind: 'button',
      name: 'BumpRevBtn',
      label: 'Bump Rev +1',
      variant: 'primary',
      x: 1510,
      y: 250
    },
    {
      id: 'v_doc',
      category: 'view',
      kind: 'rich_document',
      name: 'MainRichDocument',
      title: '{docTitle}',
      subtitle: 'Formal Visual Document Specification — Revision {revision}',
      author: '{authorName}',
      pageSize: 'fluid',
      docTheme: 'editorial',
      editable: true,
      showToolbar: true,
      showOutline: true,
      showWordCount: true,
      showExportBar: true,
      markdownSource: '',
      blocks: [],
      ariaLabel: 'Interactive Rich Text Document Editor',
      x: 1210,
      y: 210
    }
  ],
  edges: [
    { id: 'e_rev_inv', fromNode: 'st_rev', fromPort: 'val', toNode: 'inv_rev', toPort: 'check' },
    { id: 'e_act_rev', fromNode: 'act_bump', fromPort: 'effect', toNode: 'st_rev', toPort: 'mutate' },
    { id: 'e_t_exec', fromNode: 'st_title', fromPort: 'val', toNode: 'ds_exec', toPort: 'data' },
    { id: 'e_a_exec', fromNode: 'st_author', fromPort: 'val', toNode: 'ds_exec', toPort: 'data' },
    { id: 'e_r_exec', fromNode: 'st_rev', fromPort: 'val', toNode: 'ds_exec', toPort: 'data' },
    { id: 'e_r_chk', fromNode: 'st_rev', fromPort: 'val', toNode: 'dp_check', toPort: 'data' },
    { id: 'e_a_tbl', fromNode: 'st_author', fromPort: 'val', toNode: 'dt_milestones', toPort: 'data' },
    { id: 'e_exec_doc', fromNode: 'ds_exec', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_chk_doc', fromNode: 'dp_check', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_tbl_doc', fromNode: 'dt_milestones', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_tip_doc', fromNode: 'dc_tip', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_code_doc', fromNode: 'dp_code', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_root_bar', fromNode: 'v_root', fromPort: 'children', toNode: 'v_bar', toPort: 'parent' },
    { id: 'e_root_doc', fromNode: 'v_root', fromPort: 'children', toNode: 'v_doc', toPort: 'parent' },
    { id: 'e_bar_t', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_inp_title', toPort: 'parent' },
    { id: 'e_bar_a', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_inp_author', toPort: 'parent' },
    { id: 'e_bar_b', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_btn_bump', toPort: 'parent' },
    { id: 'e_st_t_inp', fromNode: 'st_title', fromPort: 'val', toNode: 'v_inp_title', toPort: 'value' },
    { id: 'e_st_a_inp', fromNode: 'st_author', fromPort: 'val', toNode: 'v_inp_author', toPort: 'value' },
    { id: 'e_btn_bump', fromNode: 'v_btn_bump', fromPort: 'onClick', toNode: 'act_bump', toPort: 'trigger' }
  ]
};
