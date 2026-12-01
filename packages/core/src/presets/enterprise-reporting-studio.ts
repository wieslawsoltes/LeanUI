import type { PresetDefinition } from '../types.js';

/**
 * Data-Driven Banded Reporting Studio (Grouping, Aggregations, Vector Charts, Reusable Sub-Report & PDF/Office Export).
 */
export const ENTERPRISE_REPORTING_STUDIO_PRESET: PresetDefinition = {
  key: 'enterprise_reporting_studio',
  label: 'Data-Driven Banded Reporting Studio (PDF, Word, Excel & Charts)',
  title: 'EnterpriseReportingStudio',
  nodes: [
    {
      id: 'col_sales',
      category: 'viewmodel',
      kind: 'collection',
      name: 'RegionalSales',
      itemName: 'SaleRecord',
      schema: [
        { name: 'region', type: 'String' },
        { name: 'product', type: 'String' },
        { name: 'units', type: 'Nat' },
        { name: 'revenue', type: 'Nat' },
        { name: 'marginPct', type: 'Nat' }
      ],
      initialRows: [
        { region: 'North America', product: 'LeanUI Enterprise', units: 42, revenue: 84000, marginPct: 78 },
        { region: 'North America', product: 'Proof Cloud', units: 28, revenue: 56000, marginPct: 82 },
        { region: 'Europe', product: 'LeanUI Enterprise', units: 36, revenue: 72000, marginPct: 76 },
        { region: 'Europe', product: 'Office Publisher', units: 19, revenue: 38000, marginPct: 84 },
        { region: 'Asia Pacific', product: 'LeanUI Enterprise', units: 31, revenue: 62000, marginPct: 79 }
      ],
      x: 30,
      y: 40
    },
    {
      id: 'st_quarter',
      category: 'viewmodel',
      kind: 'state',
      name: 'fiscalQuarter',
      leanType: 'String',
      initValue: 'Q4 2026',
      x: 30,
      y: 230
    },
    {
      id: 'act_add_deal',
      category: 'viewmodel',
      kind: 'action',
      name: 'RecordEnterpriseDeal',
      expr: 'RegionalSales = push(RegionalSales, "Asia Pacific", "Proof Cloud", 15, 30000, 85)',
      x: 30,
      y: 350
    },
    // Atomic KPI & Aggregate Report Fields
    {
      id: 'rf_total_rev',
      category: 'design',
      kind: 'report_field',
      name: 'TotalRevenueKpi',
      fieldKind: 'aggregate',
      label: 'Total Revenue',
      fieldName: 'revenue',
      aggregateFn: 'sum',
      format: 'currency',
      currencySymbol: '$',
      decimals: 0,
      align: 'right',
      accentHex: '#2563eb',
      x: 320,
      y: 20
    },
    {
      id: 'rf_avg_margin',
      category: 'design',
      kind: 'report_field',
      name: 'AvgMarginKpi',
      fieldKind: 'aggregate',
      label: 'Avg Gross Margin',
      fieldName: 'marginPct',
      aggregateFn: 'avg',
      format: 'percent',
      decimals: 1,
      align: 'right',
      accentHex: '#10b981',
      x: 320,
      y: 140
    },
    {
      id: 'rf_deal_count',
      category: 'design',
      kind: 'report_field',
      name: 'DealCountKpi',
      fieldKind: 'aggregate',
      label: 'Closed Deals',
      fieldName: 'units',
      aggregateFn: 'count',
      format: 'number',
      decimals: 0,
      align: 'right',
      accentHex: '#8b5cf6',
      x: 320,
      y: 260
    },
    // Report Header Band
    {
      id: 'rb_header',
      category: 'design',
      kind: 'report_band',
      name: 'ExecutiveKpiBand',
      bandKind: 'report_header',
      title: 'Executive KPI Summary',
      columns: 3,
      accentHex: '#2563eb',
      x: 620,
      y: 80
    },
    // Detail Band with subGraph columns + formula field!
    {
      id: 'rb_detail',
      category: 'design',
      kind: 'report_band',
      name: 'SalesDetailBand',
      bandKind: 'detail',
      title: 'Regional Line-Item Details',
      sortByField: 'revenue',
      sortDir: 'desc',
      repeatPerRow: true,
      columns: 1,
      accentHex: '#f59e0b',
      subGraph: {
        title: 'SalesDetailBand Columns Sub-Program',
        nodes: [
          { id: 'rf_c_prod', category: 'design', kind: 'report_field', name: 'ColProduct', fieldKind: 'column', label: 'Product', fieldName: 'product', format: 'text', align: 'left', x: 60, y: 40 },
          { id: 'rf_c_units', category: 'design', kind: 'report_field', name: 'ColUnits', fieldKind: 'column', label: 'Units', fieldName: 'units', format: 'number', align: 'right', x: 60, y: 160 },
          { id: 'rf_c_rev', category: 'design', kind: 'report_field', name: 'ColRevenue', fieldKind: 'column', label: 'Revenue', fieldName: 'revenue', format: 'currency', currencySymbol: '$', decimals: 0, align: 'right', x: 60, y: 280 },
          { id: 'rf_c_net', category: 'design', kind: 'report_field', name: 'ColNetProfit', fieldKind: 'formula', label: 'Gross Profit', fieldName: 'netProfit', expr: 'revenue * marginPct / 100', format: 'currency', currencySymbol: '$', decimals: 0, align: 'right', x: 60, y: 400 }
        ],
        edges: []
      },
      x: 620,
      y: 260
    },
    // Vector Charts
    {
      id: 'rc_bar',
      category: 'design',
      kind: 'report_chart',
      name: 'RegionalRevenueChart',
      chartKind: 'bar',
      title: 'Revenue by Region ($)',
      labelField: 'region',
      valueField: 'revenue',
      paletteHex: '#2563eb,#10b981,#f59e0b',
      showLegend: true,
      showValues: true,
      widthPx: 440,
      heightPx: 195,
      x: 620,
      y: 440
    },
    {
      id: 'rc_donut',
      category: 'design',
      kind: 'report_chart',
      name: 'RegionShareChart',
      chartKind: 'donut',
      title: 'Regional Share Mix',
      labelField: 'region',
      valueField: 'revenue',
      paletteHex: '#2563eb,#10b981,#f59e0b',
      showLegend: true,
      showValues: true,
      widthPx: 440,
      heightPx: 195,
      x: 620,
      y: 620
    },
    // Reusable Sub-Report packaged inside generic SubProgram exporting `band : ReportBand`!
    {
      id: 'sub_audit_band',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'AuditSignoffSubReport',
      description: 'Reusable Sub-Report band exporting formal audit commentary via band : ReportBand',
      subGraph: {
        title: 'AuditSignoffSubReport',
        nodes: [
          {
            id: 'sub_aud_co',
            category: 'design',
            kind: 'doc_callout',
            name: 'AuditAttestation',
            calloutKind: 'tip',
            title: 'Formal Data Lineage & Totals Verified',
            body: 'All group subtotals, formulas (`revenue * marginPct / 100`), and PDF/DOCX/XLSX/PPTX exports are generated deterministically from the live `RegionalSales` dataset.',
            accentHex: '#10b981',
            x: 80,
            y: 80
          }
        ],
        edges: []
      },
      x: 320,
      y: 430
    },
    // View Tree & Interactive Report Document Viewer
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'ReportStudioRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 960,
      y: 40
    },
    {
      id: 'vw_btn_deal',
      category: 'view',
      kind: 'button',
      name: 'AddDealBtn',
      label: '+ Record $30k APAC Deal (Live Update Report & Exports)',
      variant: 'primary',
      x: 1280,
      y: 40
    },
    {
      id: 'vw_report',
      category: 'view',
      kind: 'report_document',
      name: 'GlobalSalesReport',
      title: 'Global Revenue & Margin Report — {fiscalQuarter}',
      subtitle: 'Grouped by Region · Live Aggregations · Vector SVG Charts · Native PDF / Word / Excel / PowerPoint Export',
      author: 'Finance Analytics Office',
      pageSize: 'a4',
      orientation: 'portrait',
      themeHex: '#2563eb',
      groupByField: 'region',
      sortByField: 'revenue',
      sortDir: 'desc',
      pageRowLimit: 25,
      showExportBar: true,
      showGroupControls: true,
      showSummaryBar: true,
      headerText: 'GLOBAL REVENUE ANALYTICS',
      footerText: 'LeanUI Verified Reporting Engine',
      ariaLabel: 'Global Revenue & Margin Report',
      x: 1280,
      y: 220
    }
  ],
  edges: [
    { id: 'e_act_col', fromNode: 'act_add_deal', fromPort: 'effect', toNode: 'col_sales', toPort: 'mutate' },
    { id: 'e_kpi1', fromNode: 'rf_total_rev', fromPort: 'part', toNode: 'rb_header', toPort: 'parts' },
    { id: 'e_kpi2', fromNode: 'rf_avg_margin', fromPort: 'part', toNode: 'rb_header', toPort: 'parts' },
    { id: 'e_kpi3', fromNode: 'rf_deal_count', fromPort: 'part', toNode: 'rb_header', toPort: 'parts' },
    { id: 'e_col_rpt', fromNode: 'col_sales', fromPort: 'items', toNode: 'vw_report', toPort: 'data' },
    { id: 'e_col_c1', fromNode: 'col_sales', fromPort: 'items', toNode: 'rc_bar', toPort: 'data' },
    { id: 'e_col_c2', fromNode: 'col_sales', fromPort: 'items', toNode: 'rc_donut', toPort: 'data' },
    { id: 'e_b_hdr', fromNode: 'rb_header', fromPort: 'band', toNode: 'vw_report', toPort: 'bands' },
    { id: 'e_b_det', fromNode: 'rb_detail', fromPort: 'band', toNode: 'vw_report', toPort: 'bands' },
    { id: 'e_b_c1', fromNode: 'rc_bar', fromPort: 'part', toNode: 'vw_report', toPort: 'bands' },
    { id: 'e_b_c2', fromNode: 'rc_donut', fromPort: 'part', toNode: 'vw_report', toPort: 'bands' },
    { id: 'e_b_sub', fromNode: 'sub_audit_band', fromPort: 'band', toNode: 'vw_report', toPort: 'bands' },
    { id: 'e_r_btn', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_deal', toPort: 'parent' },
    { id: 'e_r_rpt', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_report', toPort: 'parent' },
    { id: 'e_btn_act', fromNode: 'vw_btn_deal', fromPort: 'onClick', toNode: 'act_add_deal', toPort: 'trigger' }
  ]
};
