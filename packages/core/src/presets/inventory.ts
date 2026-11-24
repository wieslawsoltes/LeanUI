import type { PresetDefinition } from '../types.js';

export const INVENTORY_PRESET: PresetDefinition = {
  key: 'inventory',
  label: 'Inventory Table & Sub-Program',
  title: 'InventoryDashboard',
  nodes: [
    {
      id: 'grp_model',
      category: 'organization',
      kind: 'group',
      name: 'Inventory ViewModel',
      x: 16,
      y: 12,
      width: 560,
      height: 700,
      color: '#8b5cf6'
    },
    {
      id: 'grp_ui',
      category: 'organization',
      kind: 'group',
      name: 'Data Table & Sub-Program UI',
      x: 604,
      y: 12,
      width: 580,
      height: 780,
      color: '#10b981'
    },
    {
      id: 'col_items',
      category: 'viewmodel',
      kind: 'collection',
      name: 'items',
      itemName: 'InventoryItem',
      schema: [
        { name: 'name', type: 'String' },
        { name: 'stock', type: 'Nat' },
        { name: 'price', type: 'Nat' }
      ],
      initialRows: [
        { name: 'FPGA Dev Kit', stock: 4, price: 180 },
        { name: 'USB-C Analyzer', stock: 7, price: 65 },
        { name: 'Thermal Sensor', stock: 3, price: 24 }
      ],
      x: 40,
      y: 55
    },
    {
      id: 'st_alerts',
      category: 'viewmodel',
      kind: 'state',
      name: 'showAlerts',
      leanType: 'Bool',
      initValue: 'true',
      x: 40,
      y: 245
    },
    {
      id: 'act_restock',
      category: 'viewmodel',
      kind: 'action',
      name: 'RestockSample',
      expr: 'items = push(items, "Sensor Module", 6, 45)',
      x: 40,
      y: 385
    },
    {
      id: 'act_pop',
      category: 'viewmodel',
      kind: 'action',
      name: 'RemoveLast',
      expr: 'items = pop(items)',
      x: 40,
      y: 525
    },
    {
      id: 'cmp_stock',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalStock',
      leanType: 'Nat',
      expr: 'items.sum(stock)',
      x: 325,
      y: 55
    },
    {
      id: 'cmp_value',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalValue',
      leanType: 'Nat',
      expr: 'items.sum(price)',
      x: 325,
      y: 195
    },
    {
      id: 'pred_low',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'hasLowStock',
      expr: 'totalStock < 15',
      x: 325,
      y: 335
    },
    {
      id: 'inv_nonneg',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'nonNegValue',
      expr: 'totalValue >= 0',
      x: 325,
      y: 475
    },
    {
      id: 'sub_audit',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'AuditCounter',
      description: 'Nested verified sub-program tracking manual stock audits',
      subGraph: {
        title: 'AuditCounter',
        nodes: [
          {
            id: 'sub_st_audits',
            category: 'viewmodel',
            kind: 'state',
            name: 'audits',
            leanType: 'Nat',
            initValue: '0',
            x: 40,
            y: 50
          },
          {
            id: 'sub_st_cap',
            category: 'viewmodel',
            kind: 'state',
            name: 'maxAudits',
            leanType: 'Nat',
            initValue: '5',
            x: 40,
            y: 195
          },
          {
            id: 'sub_act_log',
            category: 'viewmodel',
            kind: 'action',
            name: 'RecordAudit',
            expr: 'audits = Math.min(maxAudits, audits + 1)',
            x: 40,
            y: 345
          },
          {
            id: 'sub_inv_cap',
            category: 'viewmodel',
            kind: 'invariant',
            name: 'auditsBounded',
            expr: 'audits <= maxAudits',
            x: 325,
            y: 120
          },
          {
            id: 'sub_vw_card',
            category: 'view',
            kind: 'container',
            name: 'AuditBox',
            tag: 'section',
            layout: 'row',
            styleVariant: 'bordered',
            x: 610,
            y: 140
          },
          {
            id: 'sub_vw_txt',
            category: 'view',
            kind: 'text',
            name: 'AuditCountText',
            tag: 'badge',
            staticText: '0',
            prefixText: 'Audits: ',
            suffixText: ' / 5',
            x: 895,
            y: 70
          },
          {
            id: 'sub_vw_btn',
            category: 'view',
            kind: 'button',
            name: 'LogAuditBtn',
            label: '+ Record Audit',
            variant: 'secondary',
            x: 895,
            y: 220
          }
        ],
        edges: [
          { id: 'se1', fromNode: 'sub_st_audits', fromPort: 'val', toNode: 'sub_inv_cap', toPort: 'check' },
          { id: 'se2', fromNode: 'sub_st_cap', fromPort: 'val', toNode: 'sub_inv_cap', toPort: 'check' },
          { id: 'se3', fromNode: 'sub_act_log', fromPort: 'effect', toNode: 'sub_st_audits', toPort: 'mutate' },
          { id: 'se4', fromNode: 'sub_vw_card', fromPort: 'children', toNode: 'sub_vw_txt', toPort: 'parent' },
          { id: 'se5', fromNode: 'sub_vw_card', fromPort: 'children', toNode: 'sub_vw_btn', toPort: 'parent' },
          { id: 'se6', fromNode: 'sub_st_audits', fromPort: 'val', toNode: 'sub_vw_txt', toPort: 'text' },
          { id: 'se7', fromNode: 'sub_vw_btn', fromPort: 'onClick', toNode: 'sub_act_log', toPort: 'trigger' }
        ]
      },
      x: 630,
      y: 625
    },
    {
      id: 'vw_dash',
      category: 'view',
      kind: 'container',
      name: 'InventoryCard',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 630,
      y: 220
    },
    {
      id: 'vw_title',
      category: 'view',
      kind: 'text',
      name: 'DashTitle',
      tag: 'h2',
      staticText: 'Hardware Inventory',
      prefixText: '',
      suffixText: '',
      x: 920,
      y: 45
    },
    {
      id: 'vw_stock_badge',
      category: 'view',
      kind: 'text',
      name: 'StockBadge',
      tag: 'badge',
      staticText: '0',
      prefixText: 'Total Units: ',
      suffixText: '',
      x: 920,
      y: 165
    },
    {
      id: 'vw_toggle',
      category: 'view',
      kind: 'toggle',
      name: 'ShowAlertsToggle',
      label: 'Show Low-Stock Alert',
      x: 920,
      y: 295
    },
    {
      id: 'vw_cond',
      category: 'view',
      kind: 'conditional',
      name: 'AlertGate',
      invert: false,
      x: 630,
      y: 430
    },
    {
      id: 'vw_alert',
      category: 'view',
      kind: 'alert',
      name: 'LowStockAlert',
      title: 'Low Inventory Warning',
      staticText: 'Total stock is below 15 units — consider restocking.',
      variant: 'warning',
      x: 920,
      y: 415
    },
    {
      id: 'vw_table',
      category: 'view',
      kind: 'table',
      name: 'InventoryTable',
      columns: [
        { key: 'name', header: 'Part Name', align: 'left' },
        { key: 'stock', header: 'Stock', align: 'right' },
        { key: 'price', header: 'Price ($)', align: 'right' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'Inventory is empty.',
      showRemoveButton: true,
      x: 920,
      y: 545
    },
    {
      id: 'vw_restock_btn',
      category: 'view',
      kind: 'button',
      name: 'RestockBtn',
      label: '+ Add Sensor Module',
      variant: 'primary',
      x: 920,
      y: 675
    },
    {
      id: 'vw_pop_btn',
      category: 'view',
      kind: 'button',
      name: 'PopBtn',
      label: 'Remove Last Row',
      variant: 'secondary',
      x: 630,
      y: 55
    }
  ],
  edges: [
    { id: 'e1', fromNode: 'col_items', fromPort: 'items', toNode: 'cmp_stock', toPort: 'in' },
    { id: 'e2', fromNode: 'col_items', fromPort: 'items', toNode: 'cmp_value', toPort: 'in' },
    { id: 'e3', fromNode: 'cmp_stock', fromPort: 'out', toNode: 'pred_low', toPort: 'in' },
    { id: 'e4', fromNode: 'cmp_value', fromPort: 'out', toNode: 'inv_nonneg', toPort: 'check' },
    { id: 'e5', fromNode: 'act_restock', fromPort: 'effect', toNode: 'col_items', toPort: 'mutate' },
    { id: 'e6', fromNode: 'act_pop', fromPort: 'effect', toNode: 'col_items', toPort: 'mutate' },
    { id: 'e7', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'e8', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_stock_badge', toPort: 'parent' },
    { id: 'e9', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_toggle', toPort: 'parent' },
    { id: 'e10', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_cond', toPort: 'parent' },
    { id: 'e11', fromNode: 'vw_cond', fromPort: 'children', toNode: 'vw_alert', toPort: 'parent' },
    { id: 'e12', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_table', toPort: 'parent' },
    { id: 'e13', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_restock_btn', toPort: 'parent' },
    { id: 'e14', fromNode: 'vw_dash', fromPort: 'children', toNode: 'vw_pop_btn', toPort: 'parent' },
    { id: 'e15', fromNode: 'vw_dash', fromPort: 'children', toNode: 'sub_audit', toPort: 'parent' },
    { id: 'e16', fromNode: 'cmp_stock', fromPort: 'out', toNode: 'vw_stock_badge', toPort: 'text' },
    { id: 'e17', fromNode: 'st_alerts', fromPort: 'val', toNode: 'vw_toggle', toPort: 'checked' },
    { id: 'e18', fromNode: 'st_alerts', fromPort: 'val', toNode: 'vw_cond', toPort: 'when' },
    { id: 'e19', fromNode: 'pred_low', fromPort: 'out', toNode: 'vw_alert', toPort: 'visible' },
    { id: 'e20', fromNode: 'col_items', fromPort: 'items', toNode: 'vw_table', toPort: 'rows' },
    { id: 'e21', fromNode: 'vw_restock_btn', fromPort: 'onClick', toNode: 'act_restock', toPort: 'trigger' },
    { id: 'e22', fromNode: 'vw_pop_btn', fromPort: 'onClick', toNode: 'act_pop', toPort: 'trigger' }
  ]
};
