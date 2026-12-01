import type { PresetDefinition } from '../types.js';

/**
 * Reusable Rich Text Sub-Programs & Conditional Document Fragments Showcase.
 * Demonstrates composing `doc_fragment` sub-programs (including 2-column executive summaries &
 * conditional `conditionExpr` addenda) together with a generic `subprogram` exporting `doc : DocBlock`
 * and a reusable `doc_style` theme into one reactive multi-format document.
 */
export const RICH_DOC_SUBPROGRAMS_PRESET: PresetDefinition = {
  key: 'rich_doc_subprograms',
  label: 'Reusable Rich Text Sub-Programs & Conditional Fragments',
  title: 'ModularRichDocSubPrograms',
  nodes: [
    // ViewModel controlling live conditional document fragment inclusion
    {
      id: 'st_client',
      category: 'viewmodel',
      kind: 'state',
      name: 'clientName',
      leanType: 'String',
      initValue: 'Helios Aerospace',
      x: 30,
      y: 30
    },
    {
      id: 'st_discount',
      category: 'viewmodel',
      kind: 'state',
      name: 'discountPct',
      leanType: 'Nat',
      initValue: '15',
      x: 30,
      y: 145
    },
    {
      id: 'inv_disc',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'DiscountBounded',
      expr: 'discountPct <= 50',
      x: 30,
      y: 260
    },
    {
      id: 'act_toggle_disc',
      category: 'viewmodel',
      kind: 'action',
      name: 'ToggleDiscount',
      expr: 'discountPct = discountPct > 0 ? 0 : 15',
      x: 30,
      y: 375
    },
    // Reusable Document Style Node
    {
      id: 'dsty_corp',
      category: 'design',
      kind: 'doc_style',
      name: 'CorporateDocStyle',
      pageSize: 'a4',
      docTheme: 'executive',
      fontFamily: 'Inter, system-ui, sans-serif',
      baseFontSizePx: 14,
      lineHeight: 1.65,
      accentHex: '#0284c7',
      headerText: 'Modular Multi-Fragment Commercial Agreement',
      footerText: 'LeanUI Reusable Sub-Program Publishing',
      showPageNumbers: true,
      x: 30,
      y: 495
    },
    // Reusable DocFragment #1: 2-Column Executive Overview Sub-Program
    {
      id: 'frag_exec',
      category: 'design',
      kind: 'doc_fragment',
      name: 'ExecHeaderFragment',
      fragmentName: 'ExecHeaderFragment',
      description: 'Double-click to edit reusable 2-column Executive Overview sub-program',
      columns: 2,
      pageBreakBefore: false,
      conditionExpr: '',
      subGraph: {
        title: 'ExecHeaderFragment Sub-Program',
        nodes: [
          {
            id: 'fe_col1',
            category: 'design',
            kind: 'doc_paragraph',
            name: 'ClientOverview',
            blockKind: 'paragraph',
            text: 'Prepared exclusively for **{clientName}**. Every reusable clause in this document is packaged as a standalone visual sub-program.',
            align: 'left',
            x: 60,
            y: 60
          },
          {
            id: 'fe_col2',
            category: 'design',
            kind: 'doc_callout',
            name: 'GovernanceHighlight',
            calloutKind: 'info',
            title: 'Single Source of Truth',
            body: 'Updating a `DocFragment` automatically updates every contract, proposal, and export target (`HTML`, `Markdown`, `Word`, `JSON`, `PDF`).',
            accentHex: '#0ea5e9',
            x: 380,
            y: 60
          }
        ],
        edges: []
      },
      x: 360,
      y: 40
    },
    // Reusable DocFragment #2: Conditional Volume Discount Addendum (included ONLY when discountPct > 0!)
    {
      id: 'frag_discount',
      category: 'design',
      kind: 'doc_fragment',
      name: 'VolumeDiscountFragment',
      fragmentName: 'VolumeDiscountFragment',
      description: 'Conditional sub-program included only when discountPct > 0 (click ƒ to edit predicate)',
      columns: 1,
      pageBreakBefore: false,
      conditionExpr: 'discountPct > 0',
      subGraph: {
        title: 'VolumeDiscountFragment Sub-Program',
        nodes: [
          {
            id: 'fd_sec',
            category: 'design',
            kind: 'doc_section',
            name: 'DiscountClauseSection',
            heading: 'Special Volume Discount Addendum ({discountPct}% Off)',
            headingLevel: 2,
            bodyMarkdown:
              '**{clientName}** qualifies for a **{discountPct}%** enterprise commitment discount. Toggle the discount button above to include or omit this entire reusable sub-program dynamically.',
            align: 'left',
            columns: 1,
            x: 80,
            y: 60
          },
          {
            id: 'fd_tip',
            category: 'design',
            kind: 'doc_callout',
            name: 'DiscountProofCallout',
            calloutKind: 'tip',
            title: 'Formal Discount Cap Verified',
            body: 'Lean 4 invariant `DiscountBounded` guarantees `discountPct <= 50` across all state transitions.',
            accentHex: '#10b981',
            x: 80,
            y: 230
          }
        ],
        edges: []
      },
      x: 360,
      y: 235
    },
    // Reusable Generic SubProgram exporting `doc : DocBlock` directly into RichDocument!
    {
      id: 'sub_legal',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'LegalComplianceSubProgram',
      description: 'Generic SubProgram exporting SLA Table & Signature Block via doc : DocBlock',
      subGraph: {
        title: 'LegalComplianceSubProgram',
        nodes: [
          {
            id: 'leg_sec',
            category: 'design',
            kind: 'doc_section',
            name: 'ComplianceSection',
            heading: 'Service Level & Compliance Schedule',
            headingLevel: 2,
            bodyMarkdown: 'Exported from a generic reusable **`subprogram`** module.',
            align: 'left',
            columns: 1,
            x: 60,
            y: 40
          },
          {
            id: 'leg_hdr',
            category: 'design',
            kind: 'doc_table_row',
            name: 'SlaHeader',
            isHeader: true,
            cells: ['Control', 'Guarantee', 'Audit'],
            aligns: ['left', 'left', 'center'],
            x: 60,
            y: 200
          },
          {
            id: 'leg_r1',
            category: 'design',
            kind: 'doc_table_row',
            name: 'SlaRowUptime',
            isHeader: false,
            cells: ['Availability', '99.95% Multi-Region SLA', 'SOC 2 Type II'],
            x: 60,
            y: 315
          },
          {
            id: 'leg_tbl',
            category: 'design',
            kind: 'doc_table',
            name: 'SlaComplianceTable',
            caption: 'Standard Enterprise SLA Commitments',
            headers: [],
            staticRows: [],
            striped: true,
            bordered: true,
            x: 380,
            y: 220
          },
          {
            id: 'leg_sig',
            category: 'design',
            kind: 'doc_callout',
            name: 'AuthorizedSignature',
            calloutKind: 'signature',
            title: 'Authorized Execution — {clientName}',
            body: 'Signed electronically under the LeanUI Reusable Document Sub-Program standard.',
            citeOrCaption: 'VP Engineering · Legal Counsel',
            x: 380,
            y: 400
          }
        ],
        edges: [
          { id: 'le_1', fromNode: 'leg_hdr', fromPort: 'row', toNode: 'leg_tbl', toPort: 'rowNodes' },
          { id: 'le_2', fromNode: 'leg_r1', fromPort: 'row', toNode: 'leg_tbl', toPort: 'rowNodes' },
          { id: 'le_3', fromNode: 'leg_tbl', fromPort: 'block', toNode: 'leg_sec', toPort: 'children' },
          { id: 'le_4', fromNode: 'leg_sig', fromPort: 'block', toNode: 'leg_sec', toPort: 'children' }
        ]
      },
      x: 360,
      y: 430
    },
    // View Tree & RichDocument Surface
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'ModularDocRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 740,
      y: 40
    },
    {
      id: 'vw_btn_disc',
      category: 'view',
      kind: 'button',
      name: 'ToggleDiscountBtn',
      label: 'Toggle Conditional Discount Addendum (15% ↔ 0%)',
      variant: 'primary',
      x: 1050,
      y: 40
    },
    {
      id: 'vw_doc',
      category: 'view',
      kind: 'rich_document',
      name: 'MasterAgreementDoc',
      title: 'Enterprise Agreement — {clientName}',
      subtitle: 'Assembled from ExecHeaderFragment + Conditional VolumeDiscountFragment + LegalComplianceSubProgram',
      author: 'Commercial Operations',
      pageSize: 'a4',
      docTheme: 'executive',
      editable: true,
      showToolbar: true,
      showOutline: true,
      showWordCount: true,
      showExportBar: true,
      markdownSource: '',
      blocks: [],
      ariaLabel: 'Modular Enterprise Agreement Document',
      x: 1050,
      y: 220
    }
  ],
  edges: [
    { id: 'e_act_disc', fromNode: 'act_toggle_disc', fromPort: 'effect', toNode: 'st_discount', toPort: 'mutate' },
    { id: 'e_disc_inv', fromNode: 'st_discount', fromPort: 'val', toNode: 'inv_disc', toPort: 'check' },
    // Wire reusable DocFragments, generic SubProgram & DocStyle into RichDocument
    { id: 'e_f1_doc', fromNode: 'frag_exec', fromPort: 'block', toNode: 'vw_doc', toPort: 'blocks' },
    { id: 'e_f2_doc', fromNode: 'frag_discount', fromPort: 'block', toNode: 'vw_doc', toPort: 'blocks' },
    { id: 'e_sp_doc', fromNode: 'sub_legal', fromPort: 'doc', toNode: 'vw_doc', toPort: 'blocks' },
    { id: 'e_st_doc', fromNode: 'dsty_corp', fromPort: 'docStyle', toNode: 'vw_doc', toPort: 'docStyle' },
    // UI hierarchy & event
    { id: 'e_r_btn', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_disc', toPort: 'parent' },
    { id: 'e_r_doc', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_doc', toPort: 'parent' },
    { id: 'e_btn_act', fromNode: 'vw_btn_disc', fromPort: 'onClick', toNode: 'act_toggle_disc', toPort: 'trigger' }
  ]
};
