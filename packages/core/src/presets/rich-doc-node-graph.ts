import type { PresetDefinition } from '../types.js';

/**
 * Full Visual Node-Graph Rich Text Primitives Studio.
 * Every rich text building block — inline runs (`doc_inline`), checklist items (`doc_list_item`),
 * table rows (`doc_table_row`), page theme (`doc_style`), and nested section sub-programs (`doc_section.subGraph`) —
 * is defined purely via typed visual graph nodes.
 */
export const RICH_DOC_NODE_GRAPH_PRESET: PresetDefinition = {
  key: 'rich_doc_node_graph',
  label: 'Visual Node-Graph Rich Text Primitives (Inlines, Lists, Rows & Theme)',
  title: 'RichDocNodeGraphStudio',
  nodes: [
    // ViewModel driving reactive inline variable & dynamic checklist check-expression
    {
      id: 'st_seats',
      category: 'viewmodel',
      kind: 'state',
      name: 'seats',
      leanType: 'Nat',
      initValue: '8',
      x: 30,
      y: 30
    },
    {
      id: 'st_price',
      category: 'viewmodel',
      kind: 'state',
      name: 'unitPrice',
      leanType: 'Nat',
      initValue: '49',
      x: 30,
      y: 140
    },
    {
      id: 'inv_seats',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'SeatsAtLeastOne',
      expr: 'seats >= 1 && unitPrice >= 1',
      x: 30,
      y: 255
    },
    {
      id: 'act_add_seats',
      category: 'viewmodel',
      kind: 'action',
      name: 'AddFiveSeats',
      expr: 'seats = seats + 5',
      x: 30,
      y: 370
    },
    // Reusable Document Style & Page Setup Node
    {
      id: 'dsty_exec',
      category: 'design',
      kind: 'doc_style',
      name: 'ExecDocStyle',
      pageSize: 'a4',
      docTheme: 'executive',
      fontFamily: 'Georgia, Cambria, serif',
      baseFontSizePx: 14,
      lineHeight: 1.65,
      accentHex: '#2563eb',
      headerText: 'Node-Graph Composed Executive Proposal',
      footerText: 'LeanUI Verified Publishing Engine',
      showPageNumbers: true,
      x: 30,
      y: 495
    },
    // Atomic DocInline nodes wired into IntroParagraph.inlines
    {
      id: 'dinl_lead',
      category: 'design',
      kind: 'doc_inline',
      name: 'LeadTextRun',
      inlineKind: 'text',
      text: 'This document is assembled purely from typed visual nodes with live monthly commitment $',
      bold: true,
      x: 320,
      y: 20
    },
    {
      id: 'dinl_total',
      category: 'design',
      kind: 'doc_inline',
      name: 'MonthlyTotalVar',
      inlineKind: 'variable',
      text: '',
      expr: 'seats * unitPrice',
      x: 320,
      y: 135
    },
    {
      id: 'dinl_badge',
      category: 'design',
      kind: 'doc_inline',
      name: 'VerifiedBadge',
      inlineKind: 'badge',
      text: 'LEAN 4 VERIFIED',
      badgeVariant: 'success',
      x: 320,
      y: 250
    },
    {
      id: 'dinl_link',
      category: 'design',
      kind: 'doc_inline',
      name: 'LeanLangLink',
      inlineKind: 'link',
      text: 'Lean 4 Specification',
      href: 'https://lean-lang.org',
      x: 320,
      y: 365
    },
    // Paragraph composed from atomic DocInline nodes
    {
      id: 'dp_intro',
      category: 'design',
      kind: 'doc_paragraph',
      name: 'IntroParagraph',
      blockKind: 'paragraph',
      text: '',
      align: 'left',
      x: 640,
      y: 120
    },
    // Atomic DocListItem nodes wired into ReadinessChecklist.items
    {
      id: 'dli_1',
      category: 'design',
      kind: 'doc_list_item',
      name: 'ItemTypedAst',
      text: 'Compose inline text, badges, reactive variables & links as nodes',
      checked: true,
      indentLevel: 0,
      x: 320,
      y: 495
    },
    {
      id: 'dli_2',
      category: 'design',
      kind: 'doc_list_item',
      name: 'ItemEnterpriseTier',
      text: 'Enterprise volume tier unlocked (automatically checks when seats >= 10; current: {seats})',
      checked: false,
      checkedExpr: 'seats >= 10',
      indentLevel: 0,
      x: 320,
      y: 620
    },
    {
      id: 'dp_checklist',
      category: 'design',
      kind: 'doc_paragraph',
      name: 'ReadinessChecklist',
      blockKind: 'checklist',
      text: '',
      align: 'left',
      x: 640,
      y: 495
    },
    // Atomic DocTableRow nodes wired into MilestonesTable.rowNodes
    {
      id: 'dtr_hdr',
      category: 'design',
      kind: 'doc_table_row',
      name: 'MilestonesHeader',
      isHeader: true,
      cells: ['Phase', 'Deliverable', 'Status'],
      aligns: ['left', 'left', 'center'],
      x: 320,
      y: 755
    },
    {
      id: 'dtr_1',
      category: 'design',
      kind: 'doc_table_row',
      name: 'RowCoreAst',
      isHeader: false,
      cells: ['Phase 1', 'Atomic DocInline & DocListItem Nodes', 'Complete'],
      x: 320,
      y: 870
    },
    {
      id: 'dtr_2',
      category: 'design',
      kind: 'doc_table_row',
      name: 'RowLiveSeats',
      isHeader: false,
      cells: ['Phase 2', 'Licensed Deployment ({seats} seats)', 'Active'],
      x: 320,
      y: 985
    },
    {
      id: 'dt_milestones',
      category: 'design',
      kind: 'doc_table',
      name: 'MilestonesTable',
      caption: 'Node-Graph Composed Delivery Schedule',
      headers: [],
      staticRows: [],
      striped: true,
      bordered: true,
      x: 640,
      y: 790
    },
    // Section with drill-down visual sub-program (double-click to edit!)
    {
      id: 'ds_arch',
      category: 'design',
      kind: 'doc_section',
      name: 'ArchitectureSection',
      heading: '1. Node-Graph Rich Text Architecture',
      headingLevel: 2,
      bodyMarkdown: '',
      align: 'left',
      columns: 1,
      subGraph: {
        title: 'ArchitectureSection Sub-Program',
        nodes: [
          {
            id: 'sub_arch_code',
            category: 'design',
            kind: 'doc_paragraph',
            name: 'LeanDocTheorem',
            blockKind: 'code',
            codeLang: 'lean4',
            text: 'theorem seats_positive (s : Nat) (h : s >= 1) : s > 0 := h',
            x: 80,
            y: 60
          },
          {
            id: 'sub_arch_callout',
            category: 'design',
            kind: 'doc_callout',
            name: 'SubProgramTip',
            calloutKind: 'tip',
            title: 'Nested Section Sub-Program',
            body: 'Double-click **ArchitectureSection** on the main canvas to edit this code block and tip visually inside its sub-program!',
            citeOrCaption: 'LeanUI Rich Text Engine',
            accentHex: '#10b981',
            x: 80,
            y: 230
          }
        ],
        edges: []
      },
      x: 960,
      y: 260
    },
    // View Tree & RichDocument Surface
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'DocStudioRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 1280,
      y: 60
    },
    {
      id: 'vw_bar',
      category: 'view',
      kind: 'container',
      name: 'ControlsBar',
      tag: 'div',
      layout: 'row',
      styleVariant: 'plain',
      x: 1280,
      y: 210
    },
    {
      id: 'vw_btn_seats',
      category: 'view',
      kind: 'button',
      name: 'AddSeatsBtn',
      label: '+ 5 Enterprise Seats (Auto-Check Tier)',
      variant: 'primary',
      x: 1580,
      y: 120
    },
    {
      id: 'vw_doc',
      category: 'view',
      kind: 'rich_document',
      name: 'NodeGraphDocument',
      title: 'Node-Graph Rich Text Specification ({seats} Seats)',
      subtitle: 'Composed from DocInline, DocListItem, DocTableRow, DocStyle & Section Sub-Program',
      author: 'LeanUI Publishing Studio',
      pageSize: 'fluid',
      docTheme: 'editorial',
      editable: true,
      showToolbar: true,
      showOutline: true,
      showWordCount: true,
      showExportBar: true,
      markdownSource: '',
      blocks: [],
      ariaLabel: 'Node-Graph Rich Text Specification',
      x: 1580,
      y: 290
    }
  ],
  edges: [
    // ViewModel edges
    { id: 'e_act_st', fromNode: 'act_add_seats', fromPort: 'effect', toNode: 'st_seats', toPort: 'mutate' },
    { id: 'e_st_inv1', fromNode: 'st_seats', fromPort: 'val', toNode: 'inv_seats', toPort: 'check' },
    { id: 'e_st_inv2', fromNode: 'st_price', fromPort: 'val', toNode: 'inv_seats', toPort: 'check' },
    // Atomic DocInline -> IntroParagraph.inlines
    { id: 'e_i1', fromNode: 'dinl_lead', fromPort: 'inline', toNode: 'dp_intro', toPort: 'inlines' },
    { id: 'e_i2', fromNode: 'dinl_total', fromPort: 'inline', toNode: 'dp_intro', toPort: 'inlines' },
    { id: 'e_i3', fromNode: 'dinl_badge', fromPort: 'inline', toNode: 'dp_intro', toPort: 'inlines' },
    { id: 'e_i4', fromNode: 'dinl_link', fromPort: 'inline', toNode: 'dp_intro', toPort: 'inlines' },
    // Atomic DocListItem -> ReadinessChecklist.items
    { id: 'e_li1', fromNode: 'dli_1', fromPort: 'item', toNode: 'dp_checklist', toPort: 'items' },
    { id: 'e_li2', fromNode: 'dli_2', fromPort: 'item', toNode: 'dp_checklist', toPort: 'items' },
    // Atomic DocTableRow -> MilestonesTable.rowNodes
    { id: 'e_tr1', fromNode: 'dtr_hdr', fromPort: 'row', toNode: 'dt_milestones', toPort: 'rowNodes' },
    { id: 'e_tr2', fromNode: 'dtr_1', fromPort: 'row', toNode: 'dt_milestones', toPort: 'rowNodes' },
    { id: 'e_tr3', fromNode: 'dtr_2', fromPort: 'row', toNode: 'dt_milestones', toPort: 'rowNodes' },
    // Compose blocks into ArchitectureSection & RichDocument
    { id: 'e_sec_p', fromNode: 'dp_intro', fromPort: 'block', toNode: 'ds_arch', toPort: 'children' },
    { id: 'e_sec_chk', fromNode: 'dp_checklist', fromPort: 'block', toNode: 'ds_arch', toPort: 'children' },
    { id: 'e_sec_tbl', fromNode: 'dt_milestones', fromPort: 'block', toNode: 'ds_arch', toPort: 'children' },
    { id: 'e_doc_sec', fromNode: 'ds_arch', fromPort: 'block', toNode: 'vw_doc', toPort: 'blocks' },
    { id: 'e_doc_sty', fromNode: 'dsty_exec', fromPort: 'docStyle', toNode: 'vw_doc', toPort: 'docStyle' },
    // UI hierarchy & button event
    { id: 'e_r_bar', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_bar', toPort: 'parent' },
    { id: 'e_bar_btn', fromNode: 'vw_bar', fromPort: 'children', toNode: 'vw_btn_seats', toPort: 'parent' },
    { id: 'e_r_doc', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_doc', toPort: 'parent' },
    { id: 'e_btn_act', fromNode: 'vw_btn_seats', fromPort: 'onClick', toNode: 'act_add_seats', toPort: 'trigger' }
  ]
};
