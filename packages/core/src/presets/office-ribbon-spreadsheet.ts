import type { PresetDefinition } from '../types.js';

/**
 * Microsoft Excel-style Office Ribbon & Formula Analytics preset:
 * - Excel green (#107c41) colorful Office theme, Simplified/Classic toggle
 * - AutoSum Split Button, Number Format ComboBox, Gridlines/Freeze Checkboxes, Conditional Formatting Gallery
 * - Contextual "Chart Tools · Chart Design" tab bound to `chartSelected` ViewModel state
 */
export const OFFICE_RIBBON_SPREADSHEET_PRESET: PresetDefinition = {
  key: 'office_ribbon_spreadsheet',
  label: 'Office Excel Ribbon & Formula Analytics',
  title: 'OfficeExcelRibbonAnalytics',
  nodes: [
    { id: 'st_tab', category: 'viewmodel', kind: 'state', name: 'activeTab', leanType: 'String', initValue: 'home', x: 40, y: 40 },
    { id: 'st_fmt', category: 'viewmodel', kind: 'state', name: 'numberFormat', leanType: 'String', initValue: 'Currency ($)', x: 40, y: 130 },
    { id: 'st_fn', category: 'viewmodel', kind: 'state', name: 'activeFormula', leanType: 'String', initValue: 'SUM(B2:B24)', x: 40, y: 220 },
    { id: 'st_grid', category: 'viewmodel', kind: 'state', name: 'showGridlines', leanType: 'Bool', initValue: 'true', x: 40, y: 310 },
    { id: 'st_freeze', category: 'viewmodel', kind: 'state', name: 'freezeTopRow', leanType: 'Bool', initValue: 'true', x: 40, y: 400 },
    { id: 'st_chart', category: 'viewmodel', kind: 'state', name: 'chartSelected', leanType: 'Bool', initValue: 'true', x: 40, y: 490 },
    { id: 'st_theme', category: 'viewmodel', kind: 'state', name: 'cellTheme', leanType: 'String', initValue: 'Accent Green', x: 40, y: 580 },
    { id: 'st_total', category: 'viewmodel', kind: 'state', name: 'sheetTotal', leanType: 'Nat', initValue: '14820', x: 40, y: 670 },

    { id: 'inv_tot', category: 'viewmodel', kind: 'invariant', name: 'SheetTotalNonNeg', expr: 'sheetTotal >= 0', x: 260, y: 670 },
    {
      id: 'cmp_formula',
      category: 'viewmodel',
      kind: 'computed',
      name: 'formulaSummary',
      leanType: 'String',
      expr: '"fx = " + activeFormula + " → Total: " + sheetTotal + " (" + numberFormat + ") · Style: " + cellTheme',
      x: 1240,
      y: 700
    },
    {
      id: 'cmp_flags',
      category: 'viewmodel',
      kind: 'computed',
      name: 'sheetFlagsSummary',
      leanType: 'String',
      expr: '"Gridlines=" + showGridlines + " · FreezeTopRow=" + freezeTopRow + " · ChartSelected=" + chartSelected',
      x: 1240,
      y: 800
    },
    { id: 'act_recalc', category: 'viewmodel', kind: 'action', name: 'RecalculateNow', expr: 'sheetTotal = sheetTotal + 250', x: 260, y: 220 },
    { id: 'act_grid', category: 'viewmodel', kind: 'action', name: 'ToggleGridlines', expr: 'showGridlines = !showGridlines', x: 260, y: 310 },
    { id: 'act_freeze', category: 'viewmodel', kind: 'action', name: 'ToggleFreeze', expr: 'freezeTopRow = !freezeTopRow', x: 260, y: 400 },

    {
      id: 'rb_autosum',
      category: 'design',
      kind: 'ribbon_button',
      name: 'AutoSumSplitBtn',
      commandId: 'autosum',
      label: 'AutoSum',
      icon: 'Σ',
      buttonKind: 'split',
      size: 'large',
      keyTip: 'U',
      shortcut: 'Alt+=',
      screenTipTitle: 'AutoSum (Alt+=)',
      screenTipBody: 'Automatically calculate SUM, AVERAGE, COUNT, or MAX across cells.',
      pinToQat: true,
      menuItems: [
        { id: 'fn_sum', label: 'Sum', icon: 'Σ', actionExpr: 'activeFormula = "SUM(B2:B24)"; sheetTotal = 14820' },
        { id: 'fn_avg', label: 'Average', icon: 'x̄', actionExpr: 'activeFormula = "AVERAGE(B2:B24)"; sheetTotal = 617' },
        { id: 'fn_max', label: 'Max', icon: '↑', actionExpr: 'activeFormula = "MAX(B2:B24)"; sheetTotal = 2940' }
      ],
      x: 500,
      y: 120
    },
    {
      id: 'rb_numfmt',
      category: 'design',
      kind: 'ribbon_button',
      name: 'NumberFormatCombo',
      commandId: 'num_format',
      label: 'Number',
      icon: '$',
      buttonKind: 'combobox',
      size: 'medium',
      keyTip: 'N',
      valueExpr: 'numberFormat',
      actionExpr: 'numberFormat = $value',
      options: ['Currency ($)', 'Accounting', 'Percentage (%)', 'Scientific', 'General'],
      x: 500,
      y: 230
    },
    {
      id: 'rg_cells',
      category: 'design',
      kind: 'ribbon_gallery',
      name: 'CellStylesGallery',
      galleryId: 'cell_styles',
      title: 'Cell Styles',
      columns: 3,
      itemWidthPx: 86,
      selectedExpr: 'cellTheme',
      allowExpandPopover: true,
      items: [
        { id: 'Accent Green', label: 'Good', category: 'Status', previewText: '$14,820', previewBgHex: '#dcfce7', previewFgHex: '#166534', previewFontWeight: '700', previewFontSizePx: 12, actionExpr: 'cellTheme = "Accent Green"' },
        { id: 'Warning Amber', label: 'Neutral', category: 'Status', previewText: '$14,820', previewBgHex: '#fef3c7', previewFgHex: '#92400e', previewFontWeight: '600', previewFontSizePx: 12, actionExpr: 'cellTheme = "Warning Amber"' },
        { id: 'Alert Rose', label: 'Bad', category: 'Status', previewText: '$14,820', previewBgHex: '#fee2e2', previewFgHex: '#991b1b', previewFontWeight: '700', previewFontSizePx: 12, actionExpr: 'cellTheme = "Alert Rose"' },
        { id: 'Total Row', label: 'Total', category: 'Totals', previewText: '$14,820', previewBgHex: '#f1f5f9', previewFgHex: '#0f172a', previewFontWeight: '700', previewFontSizePx: 12, actionExpr: 'cellTheme = "Total Row"' }
      ],
      x: 500,
      y: 340
    },
    {
      id: 'rb_gridlines',
      category: 'design',
      kind: 'ribbon_button',
      name: 'GridlinesCheck',
      commandId: 'gridlines',
      label: 'Gridlines',
      icon: '▦',
      buttonKind: 'checkbox',
      size: 'medium',
      keyTip: 'VG',
      checkedExpr: 'showGridlines',
      x: 500,
      y: 470
    },
    {
      id: 'rb_freeze',
      category: 'design',
      kind: 'ribbon_button',
      name: 'FreezeTopCheck',
      commandId: 'freeze_row',
      label: 'Freeze Top Row',
      icon: '❄',
      buttonKind: 'checkbox',
      size: 'medium',
      keyTip: 'F',
      checkedExpr: 'freezeTopRow',
      x: 500,
      y: 560
    },
    {
      id: 'rb_chart_sw',
      category: 'design',
      kind: 'ribbon_button',
      name: 'SwitchChartDataBtn',
      commandId: 'switch_chart',
      label: 'Recalc Chart',
      icon: '📊',
      buttonKind: 'push',
      size: 'large',
      keyTip: 'SW',
      x: 500,
      y: 660
    },

    { id: 'grp_num', category: 'design', kind: 'ribbon_group', name: 'NumberGroup', groupId: 'number', label: 'Number & Calc', showDialogLauncher: true, collapsePriority: 1, x: 760, y: 170 },
    { id: 'grp_cell_st', category: 'design', kind: 'ribbon_group', name: 'CellStylesGroup', groupId: 'cell_styles', label: 'Conditional Styles', showDialogLauncher: true, collapsePriority: 2, x: 760, y: 340 },
    { id: 'grp_show', category: 'design', kind: 'ribbon_group', name: 'ShowGroup', groupId: 'show', label: 'Show & Window', showDialogLauncher: false, collapsePriority: 1, x: 760, y: 510 },
    { id: 'grp_chart', category: 'design', kind: 'ribbon_group', name: 'ChartDataGroup', groupId: 'chart_data', label: 'Chart Data', showDialogLauncher: false, collapsePriority: 1, x: 760, y: 660 },

    { id: 'tab_home', category: 'design', kind: 'ribbon_tab', name: 'ExcelHomeTab', tabId: 'home', label: 'Home', keyTip: 'H', order: 1, x: 1000, y: 240 },
    { id: 'tab_view', category: 'design', kind: 'ribbon_tab', name: 'ExcelViewTab', tabId: 'view', label: 'View', keyTip: 'W', order: 2, x: 1000, y: 480 },
    {
      id: 'tab_chart_ctx',
      category: 'design',
      kind: 'ribbon_tab',
      name: 'ChartDesignTab',
      tabId: 'chart_design',
      label: 'Chart Design',
      keyTip: 'JC',
      contextualGroup: 'Chart Tools',
      contextualColorHex: '#c2410c',
      visibleWhenExpr: 'chartSelected',
      order: 3,
      x: 1000,
      y: 660
    },

    { id: 'v_root', category: 'view', kind: 'container', name: 'ExcelAppRoot', tag: 'section', layout: 'col', styleVariant: 'card', x: 1240, y: 120 },
    {
      id: 'v_ribbon',
      category: 'view',
      kind: 'ribbon',
      name: 'ExcelOfficeRibbon',
      appTitle: 'LeanUI Excel',
      documentTitle: 'Q4_Revenue_Model.xlsx',
      accentHex: '#107c41',
      theme: 'office_colorful',
      layoutMode: 'classic',
      collapsible: true,
      collapsed: false,
      showQat: true,
      qatPosition: 'above',
      showSearch: true,
      searchPlaceholder: 'Search formulas & commands…',
      showFileBackstage: true,
      fileLabel: 'File',
      backstageItems: [
        { id: 'new_wb', label: 'New Workbook', icon: '📊', description: 'Create a blank verified spreadsheet' },
        { id: 'export_csv', label: 'Export CSV', icon: '📤', description: 'Export workbook tables to CSV' }
      ],
      showKeyTips: false,
      activeTabId: 'home',
      ariaLabel: 'LeanUI Excel Office Ribbon',
      x: 1240,
      y: 340
    },
    { id: 'v_card', category: 'view', kind: 'card', name: 'FormulaBarCard', title: 'Live Formula & Sheet Telemetry', subtitle: 'Connected to Excel Ribbon ViewModel', footerText: 'Formula Recalculation Verified', elevated: true, x: 1240, y: 560 },
    {
      id: 'v_formula',
      category: 'view',
      kind: 'text',
      name: 'FormulaReadout',
      tag: 'p',
      staticText: 'fx = {activeFormula}  →  Total: {sheetTotal} ({numberFormat}) · Style: {cellTheme}',
      prefixText: '',
      suffixText: '',
      x: 1480,
      y: 540
    },
    {
      id: 'v_sheet_opts',
      category: 'view',
      kind: 'text',
      name: 'SheetFlagsReadout',
      tag: 'p',
      staticText: 'Gridlines={showGridlines} · FreezeTopRow={freezeTopRow} · ChartSelected={chartSelected}',
      prefixText: '',
      suffixText: '',
      x: 1480,
      y: 630
    }
  ],
  edges: [
    { id: 'e_a1', fromNode: 'rb_autosum', fromPort: 'onClick', toNode: 'act_recalc', toPort: 'trigger' },
    { id: 'e_a2', fromNode: 'rb_gridlines', fromPort: 'onClick', toNode: 'act_grid', toPort: 'trigger' },
    { id: 'e_a3', fromNode: 'rb_freeze', fromPort: 'onClick', toNode: 'act_freeze', toPort: 'trigger' },
    { id: 'e_a4', fromNode: 'rb_chart_sw', fromPort: 'onClick', toNode: 'act_recalc', toPort: 'trigger' },

    { id: 'e_g1', fromNode: 'rb_autosum', fromPort: 'out', toNode: 'grp_num', toPort: 'items' },
    { id: 'e_g2', fromNode: 'rb_numfmt', fromPort: 'out', toNode: 'grp_num', toPort: 'items' },
    { id: 'e_g3', fromNode: 'rg_cells', fromPort: 'out', toNode: 'grp_cell_st', toPort: 'items' },
    { id: 'e_g4', fromNode: 'rb_gridlines', fromPort: 'out', toNode: 'grp_show', toPort: 'items' },
    { id: 'e_g5', fromNode: 'rb_freeze', fromPort: 'out', toNode: 'grp_show', toPort: 'items' },
    { id: 'e_g6', fromNode: 'rb_chart_sw', fromPort: 'out', toNode: 'grp_chart', toPort: 'items' },

    { id: 'e_t1', fromNode: 'grp_num', fromPort: 'out', toNode: 'tab_home', toPort: 'groups' },
    { id: 'e_t2', fromNode: 'grp_cell_st', fromPort: 'out', toNode: 'tab_home', toPort: 'groups' },
    { id: 'e_t3', fromNode: 'grp_show', fromPort: 'out', toNode: 'tab_view', toPort: 'groups' },
    { id: 'e_t4', fromNode: 'grp_chart', fromPort: 'out', toNode: 'tab_chart_ctx', toPort: 'groups' },

    { id: 'e_r1', fromNode: 'tab_home', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r2', fromNode: 'tab_view', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r3', fromNode: 'tab_chart_ctx', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r4', fromNode: 'rb_autosum', fromPort: 'out', toNode: 'v_ribbon', toPort: 'qat' },
    { id: 'e_r5', fromNode: 'st_tab', fromPort: 'val', toNode: 'v_ribbon', toPort: 'activeTab' },

    { id: 'e_v1', fromNode: 'v_root', fromPort: 'children', toNode: 'v_ribbon', toPort: 'parent' },
    { id: 'e_v2', fromNode: 'v_root', fromPort: 'children', toNode: 'v_card', toPort: 'parent' },
    { id: 'e_v3', fromNode: 'v_card', fromPort: 'children', toNode: 'v_formula', toPort: 'parent' },
    { id: 'e_v4', fromNode: 'v_card', fromPort: 'children', toNode: 'v_sheet_opts', toPort: 'parent' },
    { id: 'e_v5', fromNode: 'cmp_formula', fromPort: 'out', toNode: 'v_formula', toPort: 'text' },
    { id: 'e_v6', fromNode: 'cmp_flags', fromPort: 'out', toNode: 'v_sheet_opts', toPort: 'text' }
  ]
};
