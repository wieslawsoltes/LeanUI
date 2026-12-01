import type { PresetDefinition } from '../types.js';

/**
 * Full Office Suite Document Publisher (Word .docx, Excel .xlsx with live formulas, PowerPoint .pptx & Vector PDF).
 */
export const OFFICE_SUITE_PUBLISHER_PRESET: PresetDefinition = {
  key: 'office_suite_publisher',
  label: 'Full Office Suite Publisher (Word .docx, Excel .xlsx, PowerPoint .pptx & PDF)',
  title: 'OfficeSuitePublisher',
  nodes: [
    {
      id: 'col_qtr',
      category: 'viewmodel',
      kind: 'collection',
      name: 'QuarterlyResults',
      itemName: 'QuarterResult',
      schema: [
        { name: 'quarter', type: 'String' },
        { name: 'arr', type: 'Nat' },
        { name: 'customers', type: 'Nat' },
        { name: 'nps', type: 'Nat' }
      ],
      initialRows: [
        { quarter: 'Q1 2026', arr: 1420000, customers: 118, nps: 68 },
        { quarter: 'Q2 2026', arr: 1680000, customers: 142, nps: 71 },
        { quarter: 'Q3 2026', arr: 1950000, customers: 169, nps: 74 },
        { quarter: 'Q4 2026', arr: 2340000, customers: 204, nps: 77 }
      ],
      x: 30,
      y: 40
    },
    {
      id: 'st_company',
      category: 'viewmodel',
      kind: 'state',
      name: 'companyName',
      leanType: 'String',
      initValue: 'LeanUI Technologies Inc.',
      x: 30,
      y: 230
    },
    // Word / PDF Office Section with drill-down subGraph
    {
      id: 'osec_memo',
      category: 'design',
      kind: 'office_section',
      name: 'ExecBoardMemo',
      heading: '1. FY2026 Board Executive Summary — {companyName}',
      headingLevel: 1,
      bodyMarkdown:
        'Annual Recurring Revenue accelerated to **$2.34M** in Q4 2026 across **204 enterprise customers**, maintaining an industry-leading **77 NPS**.\n\nThis unified Office package exports simultaneously to **Microsoft Word (`.docx`)**, **Microsoft Excel (`.xlsx` with native formulas)**, **Microsoft PowerPoint (`.pptx`)**, and **Vector PDF (`.pdf`)** from one formally verified node graph.',
      headerText: 'CONFIDENTIAL BOARD PACK · {companyName}',
      footerText: 'Generated via LeanUI Office OpenXML Engine',
      watermarkText: 'BOARD CONFIDENTIAL',
      columns: 1,
      pageBreakBefore: false,
      x: 360,
      y: 30
    },
    // Excel Worksheet bound to live QuarterlyResults + real Excel =SUM / =AVERAGE formulas!
    {
      id: 'osh_fin',
      category: 'design',
      kind: 'office_sheet',
      name: 'FinancialsWorkbookSheet',
      sheetName: 'FY2026Financials',
      freezeHeaderRow: true,
      autoFilter: true,
      columns: [
        { header: 'Quarter', key: 'quarter', width: 14, format: 'text' },
        { header: 'ARR ($)', key: 'arr', width: 16, format: 'currency' },
        { header: 'Customers', key: 'customers', width: 14, format: 'number' },
        { header: 'NPS', key: 'nps', width: 10, format: 'number' }
      ],
      staticRows: [],
      formulaRows: [
        { label: 'Total / Avg', formulas: ['Total / Avg', '=SUM(B2:B5)', '=MAX(C2:C5)', '=AVERAGE(D2:D5)'] }
      ],
      accentHex: '#16a34a',
      x: 360,
      y: 220
    },
    // PowerPoint Slides
    {
      id: 'osl_cover',
      category: 'design',
      kind: 'office_slide',
      name: 'BoardCoverSlide',
      slideLayout: 'title_content',
      title: '{companyName} · FY2026 Board Briefing',
      subtitle: 'Verified Data-Driven Growth, Formal Quality & Office Suite Architecture',
      bullets: [
        '65% YoY ARR expansion ($1.42M → $2.34M) with 204 enterprise deployments',
        'Zero production invariant violations verified by Lean 4 kernel',
        'Unified .docx, .xlsx, .pptx & Vector PDF pipeline built on OpenXML'
      ],
      speakerNotes: 'Open with Q4 momentum and emphasize formal reliability advantages.',
      bgHex: '#ffffff',
      accentHex: '#185abd',
      transition: 'fade',
      x: 360,
      y: 420
    },
    {
      id: 'osl_table',
      category: 'design',
      kind: 'office_slide',
      name: 'FinancialsDeckSlide',
      slideLayout: 'table_chart',
      title: 'Quarterly Financial Performance (FY2026)',
      subtitle: 'Live table synchronized with FY2026Financials Excel worksheet',
      bullets: ['Consistent QoQ net dollar retention and NPS expansion (+9 pts)'],
      speakerNotes: 'Walk through the Q1-Q4 table and formula totals.',
      bgHex: '#ffffff',
      accentHex: '#ea580c',
      transition: 'push',
      x: 360,
      y: 610
    },
    // Reused ReportChart & Generic SubProgram exporting `office : OfficePart`!
    {
      id: 'rc_arr',
      category: 'design',
      kind: 'report_chart',
      name: 'ArrTrajectoryChart',
      chartKind: 'area',
      title: 'Quarterly ARR Trajectory ($)',
      labelField: 'quarter',
      valueField: 'arr',
      paletteHex: '#185abd,#16a34a,#ea580c,#8b5cf6',
      showLegend: false,
      showValues: true,
      widthPx: 440,
      heightPx: 190,
      x: 690,
      y: 490
    },
    {
      id: 'sub_gov',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'GovernanceAddendumSubProgram',
      description: 'Reusable SubProgram exporting governance sign-off via office : OfficePart',
      subGraph: {
        title: 'GovernanceAddendumSubProgram',
        nodes: [
          {
            id: 'gov_co',
            category: 'design',
            kind: 'doc_callout',
            name: 'BoardResolutionCallout',
            calloutKind: 'info',
            title: 'Board Governance & Audit Certification',
            body: 'Exported from reusable `GovernanceAddendumSubProgram`. All OpenXML package parts (`word/document.xml`, `xl/worksheets/sheet1.xml`, `ppt/slides/slide1.xml`) are deterministic and standards-compliant.',
            accentHex: '#185abd',
            x: 80,
            y: 80
          }
        ],
        edges: []
      },
      x: 690,
      y: 680
    },
    // View Tree & Unified OfficeDocument Control
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'OfficeStudioRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 740,
      y: 60
    },
    {
      id: 'vw_office',
      category: 'view',
      kind: 'office_document',
      name: 'BoardPackOfficeDoc',
      officeFormat: 'all',
      title: 'FY2026 Board Pack — {companyName}',
      subject: 'Unified Word (.docx), Excel (.xlsx), PowerPoint (.pptx) & Vector PDF Package',
      author: 'Office of the CFO',
      company: '{companyName}',
      pageSize: 'a4',
      orientation: 'portrait',
      themeHex: '#185abd',
      showExportBar: true,
      showOutline: true,
      showPackageInspector: true,
      ariaLabel: 'FY2026 Board Pack Office Document',
      x: 1060,
      y: 220
    }
  ],
  edges: [
    { id: 'e_col_sh', fromNode: 'col_qtr', fromPort: 'items', toNode: 'osh_fin', toPort: 'rows' },
    { id: 'e_col_ch', fromNode: 'col_qtr', fromPort: 'items', toNode: 'rc_arr', toPort: 'data' },
    { id: 'e_col_od', fromNode: 'col_qtr', fromPort: 'items', toNode: 'vw_office', toPort: 'data' },
    { id: 'e_p_memo', fromNode: 'osec_memo', fromPort: 'part', toNode: 'vw_office', toPort: 'parts' },
    { id: 'e_p_sh', fromNode: 'osh_fin', fromPort: 'part', toNode: 'vw_office', toPort: 'parts' },
    { id: 'e_p_sl1', fromNode: 'osl_cover', fromPort: 'part', toNode: 'vw_office', toPort: 'parts' },
    { id: 'e_p_sl2', fromNode: 'osl_table', fromPort: 'part', toNode: 'vw_office', toPort: 'parts' },
    { id: 'e_p_ch', fromNode: 'rc_arr', fromPort: 'part', toNode: 'vw_office', toPort: 'parts' },
    { id: 'e_p_sub', fromNode: 'sub_gov', fromPort: 'office', toNode: 'vw_office', toPort: 'parts' },
    { id: 'e_r_od', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_office', toPort: 'parent' }
  ]
};
