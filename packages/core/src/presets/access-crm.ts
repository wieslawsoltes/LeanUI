import type { PresetDefinition } from '../types.js';

export const ACCESS_CRM_PRESET: PresetDefinition = {
  key: 'access_crm',
  label: 'MS Access Relational Orders DB (FK + Join Query)',
  title: 'AccessOrderDatabase',
  nodes: [
    {
      id: 'grp_acc_db',
      category: 'organization',
      kind: 'group',
      name: 'MS Access Relational Tables & Join Query',
      x: 16,
      y: 12,
      width: 570,
      height: 770,
      color: '#10b981'
    },
    {
      id: 'grp_acc_ui',
      category: 'organization',
      kind: 'group',
      name: 'Access Datasheet, Form & Joined Report',
      x: 614,
      y: 12,
      width: 600,
      height: 770,
      color: '#3b82f6'
    },
    {
      id: 'ds_customers',
      category: 'data',
      kind: 'datasource',
      name: 'customers',
      provider: 'ms_access',
      itemName: 'CustomerRow',
      endpoint: 'access://NorthwindLite/Customers',
      primaryKeyField: 'id',
      autoLoad: true,
      persistLocally: true,
      realtimeSync: true,
      schema: [
        { name: 'id', type: 'Nat', primaryKey: true, autoIncrement: true, required: true },
        { name: 'customerName', type: 'String', required: true },
        { name: 'tier', type: 'String', defaultValue: 'Standard' },
        { name: 'active', type: 'Bool', defaultValue: 'true' }
      ],
      seedRows: [
        { id: 1, customerName: 'Acme Robotics', tier: 'Enterprise', active: true },
        { id: 2, customerName: 'Nordic Aero', tier: 'Enterprise', active: true },
        { id: 3, customerName: 'Veritas Labs', tier: 'Pro', active: true },
        { id: 4, customerName: 'Helios Energy', tier: 'Standard', active: true }
      ],
      x: 40,
      y: 55
    },
    {
      id: 'ds_orders',
      category: 'data',
      kind: 'datasource',
      name: 'orders',
      provider: 'ms_access',
      itemName: 'OrderRow',
      endpoint: 'access://NorthwindLite/Orders',
      primaryKeyField: 'orderId',
      autoLoad: true,
      persistLocally: true,
      realtimeSync: true,
      schema: [
        { name: 'orderId', type: 'Nat', primaryKey: true, autoIncrement: true, required: true },
        {
          name: 'customerId',
          type: 'Nat',
          required: true,
          defaultValue: '1',
          foreignKey: { targetSource: 'customers', targetField: 'id' }
        },
        { name: 'product', type: 'String', required: true },
        { name: 'amount', type: 'Nat', defaultValue: '100' },
        { name: 'paid', type: 'Bool', defaultValue: 'true' }
      ],
      seedRows: [
        { orderId: 101, customerId: 1, product: 'Lean 4 Verification Suite', amount: 480, paid: true },
        { orderId: 102, customerId: 2, product: 'Telemetry Edge Node', amount: 750, paid: true },
        { orderId: 103, customerId: 3, product: 'Formal Audit Pack', amount: 290, paid: false },
        { orderId: 104, customerId: 1, product: 'Hardware Invariant Kit', amount: 610, paid: true },
        { orderId: 105, customerId: 4, product: 'Studio Seat License', amount: 180, paid: false }
      ],
      x: 40,
      y: 235
    },
    {
      id: 'st_min_amt',
      category: 'viewmodel',
      kind: 'state',
      name: 'minAmount',
      leanType: 'Nat',
      initValue: '0',
      x: 40,
      y: 425
    },
    {
      id: 'st_prod_filter',
      category: 'viewmodel',
      kind: 'state',
      name: 'productFilter',
      leanType: 'String',
      initValue: '',
      x: 40,
      y: 560
    },
    {
      id: 'act_add_order',
      category: 'viewmodel',
      kind: 'action',
      name: 'InsertSampleOrder',
      expr: 'orders = push(orders, 106, 2, "Priority Support Plan", 420, true)',
      x: 40,
      y: 660
    },
    {
      id: 'dq_order_join',
      category: 'data',
      kind: 'data_query',
      name: 'orderCustomerReport',
      itemName: 'JoinedOrder',
      whereExpr: 'amount >= minAmount',
      searchField: 'product',
      joinType: 'inner',
      joinLocalKey: 'customerId',
      joinForeignKey: 'id',
      joinPrefix: '',
      sortBy: 'amount',
      sortDir: 'desc',
      limit: 50,
      aggregateField: 'amount',
      x: 330,
      y: 120
    },
    {
      id: 'cmp_rev',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalRevenue',
      leanType: 'Nat',
      expr: 'orders.sum(amount)',
      x: 330,
      y: 315
    },
    {
      id: 'cmp_paid',
      category: 'viewmodel',
      kind: 'computed',
      name: 'paidCount',
      leanType: 'Nat',
      expr: 'orders.count(paid)',
      x: 330,
      y: 455
    },
    {
      id: 'inv_min_amt',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'minAmountBounded',
      expr: 'minAmount <= 1000',
      x: 330,
      y: 585
    },
    {
      id: 'inv_paid_le',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'paidLeOrders',
      expr: 'paidCount <= orders.length',
      x: 330,
      y: 685
    },
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'AccessAppShell',
      tag: 'main',
      layout: 'col',
      styleVariant: 'card',
      x: 640,
      y: 220
    },
    {
      id: 'vw_hdr',
      category: 'view',
      kind: 'text',
      name: 'DbTitle',
      tag: 'h2',
      staticText: 'NorthwindLite — MS Access Relational Orders DB',
      prefixText: '',
      suffixText: '',
      x: 930,
      y: 50
    },
    {
      id: 'vw_kpi_row',
      category: 'view',
      kind: 'container',
      name: 'AccessKpis',
      tag: 'section',
      layout: 'row',
      styleVariant: 'plain',
      x: 640,
      y: 55
    },
    {
      id: 'vw_stat_rev',
      category: 'view',
      kind: 'stat',
      name: 'RevenueStat',
      label: 'Total Order Value',
      unit: ' USD',
      trend: 'up',
      staticValue: '0',
      x: 930,
      y: 165
    },
    {
      id: 'vw_stat_paid',
      category: 'view',
      kind: 'stat',
      name: 'PaidStat',
      label: 'Paid Orders',
      unit: '',
      trend: 'up',
      staticValue: '0',
      x: 930,
      y: 280
    },
    {
      id: 'vw_filter_in',
      category: 'view',
      kind: 'input',
      name: 'ProductFilterInput',
      inputType: 'text',
      label: 'Query Product Filter',
      placeholder: 'Search products...',
      x: 930,
      y: 395
    },
    {
      id: 'vw_amt_slider',
      category: 'view',
      kind: 'slider',
      name: 'MinAmountSlider',
      label: 'WHERE amount >=',
      min: 0,
      max: 1000,
      step: 50,
      unit: ' USD',
      x: 640,
      y: 410
    },
    {
      id: 'vw_add_btn',
      category: 'view',
      kind: 'button',
      name: 'AddOrderBtn',
      label: '+ Quick Insert Sample Order',
      variant: 'primary',
      x: 640,
      y: 555
    },
    {
      id: 'vw_join_tbl',
      category: 'view',
      kind: 'table',
      name: 'JoinedOrdersTable',
      columns: [
        { key: 'orderId', header: 'Order #', align: 'right' },
        { key: 'customerName', header: 'Customer (JOIN)', align: 'left' },
        { key: 'tier', header: 'Tier', align: 'center' },
        { key: 'product', header: 'Product', align: 'left' },
        { key: 'amount', header: 'Amount ($)', align: 'right' },
        { key: 'paid', header: 'Paid', align: 'center' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'No orders match the query criteria.',
      showRemoveButton: false,
      x: 930,
      y: 525
    },
    {
      id: 'vw_cust_tbl',
      category: 'view',
      kind: 'table',
      name: 'CustomersDatasheet',
      columns: [
        { key: 'id', header: 'ID (PK)', align: 'right' },
        { key: 'customerName', header: 'Customer Name', align: 'left' },
        { key: 'tier', header: 'Tier', align: 'center' },
        { key: 'active', header: 'Active', align: 'center' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'No customers.',
      showRemoveButton: true,
      x: 930,
      y: 660
    }
  ],
  edges: [
    { id: 'e1', fromNode: 'ds_orders', fromPort: 'rows', toNode: 'dq_order_join', toPort: 'source' },
    { id: 'e2', fromNode: 'ds_customers', fromPort: 'rows', toNode: 'dq_order_join', toPort: 'joinWith' },
    { id: 'e3', fromNode: 'st_prod_filter', fromPort: 'val', toNode: 'dq_order_join', toPort: 'filter' },
    { id: 'e4', fromNode: 'ds_orders', fromPort: 'rows', toNode: 'cmp_rev', toPort: 'in' },
    { id: 'e5', fromNode: 'ds_orders', fromPort: 'rows', toNode: 'cmp_paid', toPort: 'in' },
    { id: 'e6', fromNode: 'st_min_amt', fromPort: 'val', toNode: 'inv_min_amt', toPort: 'check' },
    { id: 'e7', fromNode: 'cmp_paid', fromPort: 'out', toNode: 'inv_paid_le', toPort: 'check' },
    { id: 'e8', fromNode: 'act_add_order', fromPort: 'effect', toNode: 'ds_orders', toPort: 'mutate' },
    { id: 'e9', fromNode: 'vw_add_btn', fromPort: 'onClick', toNode: 'act_add_order', toPort: 'trigger' },
    { id: 'e10', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_hdr', toPort: 'parent' },
    { id: 'e11', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_kpi_row', toPort: 'parent' },
    { id: 'e12', fromNode: 'vw_kpi_row', fromPort: 'children', toNode: 'vw_stat_rev', toPort: 'parent' },
    { id: 'e13', fromNode: 'vw_kpi_row', fromPort: 'children', toNode: 'vw_stat_paid', toPort: 'parent' },
    { id: 'e14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_filter_in', toPort: 'parent' },
    { id: 'e15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_amt_slider', toPort: 'parent' },
    { id: 'e16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_add_btn', toPort: 'parent' },
    { id: 'e17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_join_tbl', toPort: 'parent' },
    { id: 'e18', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_cust_tbl', toPort: 'parent' },
    { id: 'e19', fromNode: 'cmp_rev', fromPort: 'out', toNode: 'vw_stat_rev', toPort: 'value' },
    { id: 'e20', fromNode: 'cmp_paid', fromPort: 'out', toNode: 'vw_stat_paid', toPort: 'value' },
    { id: 'e21', fromNode: 'st_prod_filter', fromPort: 'val', toNode: 'vw_filter_in', toPort: 'value' },
    { id: 'e22', fromNode: 'st_min_amt', fromPort: 'val', toNode: 'vw_amt_slider', toPort: 'value' },
    { id: 'e23', fromNode: 'dq_order_join', fromPort: 'rows', toNode: 'vw_join_tbl', toPort: 'rows' },
    { id: 'e24', fromNode: 'ds_customers', fromPort: 'rows', toNode: 'vw_cust_tbl', toPort: 'rows' }
  ]
};
