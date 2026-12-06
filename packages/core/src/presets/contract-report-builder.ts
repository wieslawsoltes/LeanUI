import type { PresetDefinition } from '../types.js';

export const CONTRACT_REPORT_BUILDER_PRESET: PresetDefinition = {
  key: 'contract_report_builder',
  label: 'Dynamic Proposal & Invoice Document Builder',
  title: 'ProposalDocBuilder',
  nodes: [
    {
      id: 'st_client',
      category: 'viewmodel',
      kind: 'state',
      name: 'clientName',
      leanType: 'String',
      initValue: 'Acme Robotics Inc.',
      x: 40,
      y: 40
    },
    {
      id: 'st_seats',
      category: 'viewmodel',
      kind: 'state',
      name: 'seats',
      leanType: 'Nat',
      initValue: '25',
      x: 40,
      y: 160
    },
    {
      id: 'st_price',
      category: 'viewmodel',
      kind: 'state',
      name: 'seatPrice',
      leanType: 'Nat',
      initValue: '120',
      x: 40,
      y: 280
    },
    {
      id: 'st_disc',
      category: 'viewmodel',
      kind: 'state',
      name: 'discountPct',
      leanType: 'Nat',
      initValue: '10',
      x: 40,
      y: 400
    },
    {
      id: 'col_items',
      category: 'viewmodel',
      kind: 'collection',
      name: 'LineItems',
      itemName: 'QuoteLine',
      schema: [
        { name: 'service', type: 'String' },
        { name: 'tier', type: 'String' },
        { name: 'fee', type: 'Nat' }
      ],
      initialRows: [
        { service: 'LeanUI Enterprise IDE', tier: 'Core Platform', fee: 1800 },
        { service: 'Formal Proof Cloud Runners', tier: 'Dedicated', fee: 950 },
        { service: '24/7 Architecture Support', tier: 'SLA Gold', fee: 600 }
      ],
      x: 40,
      y: 525
    },
    {
      id: 'cmp_gross',
      category: 'viewmodel',
      kind: 'computed',
      name: 'grossTotal',
      leanType: 'Nat',
      expr: 'seats * seatPrice',
      x: 310,
      y: 120
    },
    {
      id: 'cmp_net',
      category: 'viewmodel',
      kind: 'computed',
      name: 'netTotal',
      leanType: 'Nat',
      expr: 'grossTotal - (grossTotal * discountPct) / 100',
      x: 310,
      y: 250
    },
    {
      id: 'inv_disc',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'DiscountMax50',
      expr: 'discountPct <= 50',
      x: 310,
      y: 380
    },
    {
      id: 'act_seats',
      category: 'viewmodel',
      kind: 'action',
      name: 'AddFiveSeats',
      expr: 'seats = seats + 5',
      x: 310,
      y: 500
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetProposal',
      expr: 'seats = 25; discountPct = 10',
      x: 310,
      y: 620
    },
    {
      id: 'ds_intro',
      category: 'design',
      kind: 'doc_section',
      name: 'ProposalOverview',
      heading: 'Enterprise Licensing Proposal for {clientName}',
      headingLevel: 2,
      bodyMarkdown:
        'Prepared exclusively for **{clientName}** covering **{seats} engineering seats** at **${seatPrice}/seat** with an approved **{discountPct}% partner discount**.\n\nAll calculations below are backed by verified Lean 4 computed invariants (`DiscountMax50`).',
      align: 'left',
      columns: 1,
      x: 610,
      y: 40
    },
    {
      id: 'dt_lines',
      category: 'design',
      kind: 'doc_table',
      name: 'IncludedServicesTable',
      caption: 'Included Platform Services (Live Collection Binding)',
      headers: ['Service', 'Tier', 'Fee'],
      staticRows: [],
      striped: true,
      bordered: true,
      x: 610,
      y: 220
    },
    {
      id: 'dc_totals',
      category: 'design',
      kind: 'doc_callout',
      name: 'PricingSummaryCallout',
      calloutKind: 'info',
      title: 'Verified Commercial Summary',
      body: 'Gross Seat Subtotal: **${grossTotal}** · Applied Discount: **{discountPct}%** · **Net Payable Total: ${netTotal}**.',
      citeOrCaption: 'Valid for 30 days',
      accentHex: '#2563eb',
      x: 610,
      y: 380
    },
    {
      id: 'dc_sign',
      category: 'design',
      kind: 'doc_callout',
      name: 'SignatureSection',
      calloutKind: 'signature',
      title: 'Authorized Acceptance',
      body: 'Accepted on behalf of **{clientName}** for **{seats} seats** (Net Total **${netTotal}**).',
      citeOrCaption: 'Signature & Date: ________________________',
      accentHex: '#6366f1',
      x: 610,
      y: 540
    },
    {
      id: 'v_root',
      category: 'view',
      kind: 'container',
      name: 'ProposalRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 920,
      y: 40
    },
    {
      id: 'v_bar',
      category: 'view',
      kind: 'container',
      name: 'QuoteControls',
      tag: 'div',
      layout: 'row',
      styleVariant: 'plain',
      x: 1220,
      y: 40
    },
    {
      id: 'v_inp_client',
      category: 'view',
      kind: 'input',
      name: 'ClientInput',
      inputType: 'text',
      label: 'Client Name',
      placeholder: 'Client…',
      x: 1520,
      y: 20
    },
    {
      id: 'v_slider_disc',
      category: 'view',
      kind: 'slider',
      name: 'DiscountSlider',
      label: 'Discount',
      min: 0,
      max: 50,
      step: 5,
      unit: '%',
      x: 1520,
      y: 135
    },
    {
      id: 'v_btn_seats',
      category: 'view',
      kind: 'button',
      name: 'AddSeatsBtn',
      label: '+5 Seats',
      variant: 'primary',
      x: 1520,
      y: 245
    },
    {
      id: 'v_btn_rst',
      category: 'view',
      kind: 'button',
      name: 'ResetBtn',
      label: 'Reset',
      variant: 'ghost',
      x: 1520,
      y: 345
    },
    {
      id: 'v_doc',
      category: 'view',
      kind: 'rich_document',
      name: 'ProposalDocument',
      title: 'Commercial Proposal — {clientName}',
      subtitle: 'Prepared by LeanUI Solutions Architecture',
      author: 'Enterprise Sales Desk',
      pageSize: 'a4',
      docTheme: 'executive',
      editable: true,
      showToolbar: true,
      showOutline: true,
      showWordCount: true,
      showExportBar: true,
      markdownSource: '',
      blocks: [],
      ariaLabel: 'Dynamic Proposal and Invoice Rich Document',
      x: 1220,
      y: 220
    }
  ],
  edges: [
    { id: 'e_s_gross', fromNode: 'st_seats', fromPort: 'val', toNode: 'cmp_gross', toPort: 'in' },
    { id: 'e_p_gross', fromNode: 'st_price', fromPort: 'val', toNode: 'cmp_gross', toPort: 'in' },
    { id: 'e_g_net', fromNode: 'cmp_gross', fromPort: 'out', toNode: 'cmp_net', toPort: 'in' },
    { id: 'e_d_net', fromNode: 'st_disc', fromPort: 'val', toNode: 'cmp_net', toPort: 'in' },
    { id: 'e_d_inv', fromNode: 'st_disc', fromPort: 'val', toNode: 'inv_disc', toPort: 'check' },
    { id: 'e_act_s', fromNode: 'act_seats', fromPort: 'effect', toNode: 'st_seats', toPort: 'mutate' },
    { id: 'e_act_r1', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_seats', toPort: 'mutate' },
    { id: 'e_act_r2', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_disc', toPort: 'mutate' },
    { id: 'e_c_intro', fromNode: 'st_client', fromPort: 'val', toNode: 'ds_intro', toPort: 'data' },
    { id: 'e_col_tbl', fromNode: 'col_items', fromPort: 'items', toNode: 'dt_lines', toPort: 'rows' },
    { id: 'e_net_tot', fromNode: 'cmp_net', fromPort: 'out', toNode: 'dc_totals', toPort: 'data' },
    { id: 'e_intro_d', fromNode: 'ds_intro', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_tbl_d', fromNode: 'dt_lines', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_tot_d', fromNode: 'dc_totals', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_sgn_d', fromNode: 'dc_sign', fromPort: 'block', toNode: 'v_doc', toPort: 'blocks' },
    { id: 'e_root_bar', fromNode: 'v_root', fromPort: 'children', toNode: 'v_bar', toPort: 'parent' },
    { id: 'e_root_doc', fromNode: 'v_root', fromPort: 'children', toNode: 'v_doc', toPort: 'parent' },
    { id: 'e_bar_c', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_inp_client', toPort: 'parent' },
    { id: 'e_bar_d', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_slider_disc', toPort: 'parent' },
    { id: 'e_bar_s', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_btn_seats', toPort: 'parent' },
    { id: 'e_bar_r', fromNode: 'v_bar', fromPort: 'children', toNode: 'v_btn_rst', toPort: 'parent' },
    { id: 'e_st_c_inp', fromNode: 'st_client', fromPort: 'val', toNode: 'v_inp_client', toPort: 'value' },
    { id: 'e_st_d_sldr', fromNode: 'st_disc', fromPort: 'val', toNode: 'v_slider_disc', toPort: 'value' },
    { id: 'e_btn_s', fromNode: 'v_btn_seats', fromPort: 'onClick', toNode: 'act_seats', toPort: 'trigger' },
    { id: 'e_btn_r', fromNode: 'v_btn_rst', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' }
  ]
};
