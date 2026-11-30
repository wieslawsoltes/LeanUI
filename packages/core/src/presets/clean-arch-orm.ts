import type { PresetDefinition } from '../types.js';

/**
 * Complete Clean Architecture Showcase uniting:
 * Domain Entities (Customer + Order with FK), Database/ORM Mapping (PostgreSQL DDL + live seed rows),
 * Service Contracts, Concrete Services with Constructor Injection, Swappable Mock/Fault Double,
 * IoC Container (circular & captive checks), Lean 4 Invariant, and Live Interactive Preview.
 */
export const CLEAN_ARCH_ORM_PRESET: PresetDefinition = {
  key: 'clean_arch_orm',
  label: 'Clean Architecture: Domain, ORM, DI/IoC & Mocks',
  title: 'CleanArchCommerce',
  nodes: [
    {
      id: 'dom_customer',
      category: 'domain',
      kind: 'domain_entity',
      name: 'Customer',
      entityKind: 'entity',
      namespace: 'Commerce.Domain',
      tableName: 'customers',
      fields: [
        { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true, columnName: 'id' },
        { name: 'name', type: 'String', required: true, columnName: 'full_name' },
        { name: 'tier', type: 'String', required: true, defaultValue: 'Pro', columnName: 'tier' }
      ],
      invariants: ['id >= 0'],
      description: 'Customer entity referenced by Order aggregate',
      x: 40,
      y: 40
    },
    {
      id: 'dom_order',
      category: 'domain',
      kind: 'domain_entity',
      name: 'Order',
      entityKind: 'aggregate',
      namespace: 'Commerce.Domain',
      tableName: 'orders',
      fields: [
        { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true, columnName: 'id' },
        {
          name: 'customerId',
          type: 'Nat',
          required: true,
          columnName: 'customer_id',
          foreignKey: { targetSource: 'Customer', targetField: 'id' }
        },
        { name: 'customerName', type: 'String', required: true, columnName: 'customer_name' },
        { name: 'totalCents', type: 'Nat', required: true, defaultValue: '0', validationExpr: 'totalCents >= 0', columnName: 'total_cents' },
        { name: 'status', type: 'String', required: true, defaultValue: 'Paid', columnName: 'status' }
      ],
      invariants: ['totalCents >= 0'],
      methods: [{ name: 'netTotal', params: 'taxBps : Nat', returnType: 'Nat', expr: 'totalCents + (totalCents * taxBps) / 10000' }],
      description: 'Order aggregate root mapped to SQL orders table',
      x: 40,
      y: 240
    },
    {
      id: 'db_orders',
      category: 'domain',
      kind: 'db_mapping',
      name: 'OrdersTable',
      dialect: 'postgres',
      tableName: 'orders',
      schemaName: 'public',
      entityName: 'Order',
      primaryKey: 'id',
      columns: [
        { property: 'id', column: 'id', sqlType: 'INTEGER', primaryKey: true, autoIncrement: true },
        { property: 'customerId', column: 'customer_id', sqlType: 'INTEGER', nullable: false, indexed: true },
        { property: 'customerName', column: 'customer_name', sqlType: 'VARCHAR(160)', nullable: false },
        { property: 'totalCents', column: 'total_cents', sqlType: 'INTEGER', nullable: false },
        { property: 'status', column: 'status', sqlType: 'VARCHAR(32)', nullable: false, indexed: true }
      ],
      relations: [
        { name: 'customer', kind: 'many_to_one', targetEntity: 'Customer', foreignKey: 'customer_id', cascadeDelete: false }
      ],
      indexes: ['customer_id, status'],
      seedRows: [
        { id: 101, customerId: 1, customerName: 'Ada Lovelace', totalCents: 14900, status: 'Paid' },
        { id: 102, customerId: 2, customerName: 'Grace Hopper', totalCents: 28500, status: 'Shipped' },
        { id: 103, customerId: 3, customerName: 'Alan Turing', totalCents: 9900, status: 'Pending' }
      ],
      x: 340,
      y: 120
    },
    {
      id: 'sc_repo',
      category: 'domain',
      kind: 'service_contract',
      name: 'IOrderService',
      interfaceName: 'IOrderService',
      namespace: 'Commerce.Contracts',
      methods: [
        { name: 'listOrders', params: [], returnType: 'List', isAsync: true },
        { name: 'countOrders', params: [], returnType: 'Nat', isAsync: false }
      ],
      x: 340,
      y: 340
    },
    {
      id: 'sc_pay',
      category: 'domain',
      kind: 'service_contract',
      name: 'IPaymentGateway',
      interfaceName: 'IPaymentGateway',
      namespace: 'Commerce.Contracts',
      methods: [
        { name: 'charge', params: [{ name: 'amountCents', type: 'Nat' }], returnType: 'Bool', isAsync: true, postcondition: 'amountCents > 0' }
      ],
      x: 340,
      y: 500
    },
    {
      id: 'svc_pay',
      category: 'domain',
      kind: 'service_class',
      name: 'StripePaymentGateway',
      className: 'StripePaymentGateway',
      lifetime: 'singleton',
      implementsContract: 'IPaymentGateway',
      constructorDeps: [],
      methods: [{ name: 'charge', params: 'amountCents : Nat', returnType: 'Bool', bodyExpr: 'amountCents > 0', isAsync: true }],
      description: 'Live Stripe payment gateway singleton',
      x: 640,
      y: 440
    },
    {
      id: 'mock_pay',
      category: 'domain',
      kind: 'mock_service',
      name: 'MockPaymentGateway',
      targetContract: 'IPaymentGateway',
      mockMode: 'stub',
      enabled: false,
      latencyMs: 20,
      failRate: 0,
      errorMessage: 'Stripe 504 Gateway Timeout',
      stubs: [{ method: 'charge', returnExpr: 'true', assertMinCalls: 1 }],
      activePresetId: 'approved',
      presets: [
        { id: 'approved', name: 'Approved (Fast)', mockMode: 'stub', failRate: 0, latencyMs: 10, stubs: [{ method: 'charge', returnExpr: 'true' }] },
        { id: 'declined', name: 'Card Declined', mockMode: 'stub', failRate: 0, latencyMs: 35, stubs: [{ method: 'charge', returnExpr: 'false' }] },
        { id: 'timeout', name: '504 Fault', mockMode: 'fault', failRate: 100, latencyMs: 250, errorMessage: 'Stripe 504 Gateway Timeout', stubs: [{ method: 'charge', returnExpr: 'false' }] }
      ],
      description: 'Swappable payment mock for deterministic & fault-injection testing',
      x: 640,
      y: 600
    },
    {
      id: 'svc_orders',
      category: 'domain',
      kind: 'service_class',
      name: 'OrderService',
      className: 'OrderService',
      lifetime: 'scoped',
      implementsContract: 'IOrderService',
      constructorDeps: ['IOrderRepository', 'IPaymentGateway'],
      methods: [
        { name: 'countOrders', params: '', returnType: 'Nat', bodyExpr: 'approvedOrders', isAsync: false }
      ],
      description: 'Application service injecting repository + payment gateway',
      x: 640,
      y: 240
    },
    {
      id: 'di_enterprise',
      category: 'domain',
      kind: 'di_container',
      name: 'EnterpriseContainer',
      containerName: 'EnterpriseContainer',
      environment: 'production',
      strictCircularCheck: true,
      strictCaptiveCheck: true,
      registrations: [
        { token: 'IOrderRepository', implementation: 'OrdersTable', lifetime: 'scoped' },
        { token: 'IPaymentGateway', implementation: 'StripePaymentGateway', lifetime: 'singleton' },
        { token: 'IOrderService', implementation: 'OrderService', lifetime: 'scoped' }
      ],
      description: 'Verified IoC Composition Root (0 circular, 0 captive deps)',
      x: 940,
      y: 280
    },
    {
      id: 'st_approved',
      category: 'viewmodel',
      kind: 'state',
      name: 'approvedOrders',
      leanType: 'Nat',
      initValue: '3',
      x: 940,
      y: 60
    },
    {
      id: 'act_checkout',
      category: 'viewmodel',
      kind: 'action',
      name: 'ProcessOrder',
      expr: 'approvedOrders = approvedOrders + 1',
      x: 1220,
      y: 160
    },
    {
      id: 'inv_orders',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'ordersNonNegative',
      expr: 'approvedOrders >= 0',
      x: 1220,
      y: 340
    },
    {
      id: 'vw_card',
      category: 'view',
      kind: 'card',
      name: 'CommerceCard',
      title: 'Clean Architecture · Orders & DI/ORM',
      subtitle: 'Domain Aggregate → Postgres Mapping → IoC Container → Live UI',
      footerText: 'Zero circular deps · Zero captive deps · Swappable MockPaymentGateway',
      elevated: true,
      x: 1500,
      y: 40
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'OrdersStat',
      label: 'Processed Orders',
      unit: 'orders',
      trend: 'up',
      staticValue: '3',
      x: 1780,
      y: 40
    },
    {
      id: 'vw_gateway',
      category: 'view',
      kind: 'text',
      name: 'GatewayStatus',
      tag: 'p',
      staticText: 'Payment Gateway resolved via EnterpriseContainer (toggle Mock/Fault live in the DI control strip).',
      prefixText: '',
      suffixText: '',
      x: 1780,
      y: 180
    },
    {
      id: 'vw_table',
      category: 'view',
      kind: 'table',
      name: 'OrdersGrid',
      columns: [
        { key: 'id', header: 'ID', align: 'right' },
        { key: 'customerName', header: 'Customer' },
        { key: 'totalCents', header: 'Total (¢)', align: 'right' },
        { key: 'status', header: 'Status' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'No orders mapped yet',
      x: 1780,
      y: 310
    },
    {
      id: 'vw_btn_order',
      category: 'view',
      kind: 'button',
      name: 'CheckoutBtn',
      label: '⚡ Process Order via IoC Service',
      variant: 'primary',
      x: 1780,
      y: 460
    }
  ],
  edges: [
    { id: 'e1', fromNode: 'dom_customer', fromPort: 'model', toNode: 'dom_order', toPort: 'deps' },
    { id: 'e2', fromNode: 'dom_order', fromPort: 'model', toNode: 'db_orders', toPort: 'entity' },
    { id: 'e3', fromNode: 'dom_order', fromPort: 'model', toNode: 'sc_repo', toPort: 'models' },
    { id: 'e4', fromNode: 'sc_repo', fromPort: 'contract', toNode: 'svc_orders', toPort: 'contract' },
    { id: 'e5', fromNode: 'sc_pay', fromPort: 'contract', toNode: 'svc_pay', toPort: 'contract' },
    { id: 'e6', fromNode: 'sc_pay', fromPort: 'contract', toNode: 'mock_pay', toPort: 'contract' },
    { id: 'e7', fromNode: 'db_orders', fromPort: 'repo', toNode: 'svc_orders', toPort: 'inject' },
    { id: 'e8', fromNode: 'svc_pay', fromPort: 'service', toNode: 'svc_orders', toPort: 'inject' },
    { id: 'e9', fromNode: 'db_orders', fromPort: 'repo', toNode: 'di_enterprise', toPort: 'register' },
    { id: 'e10', fromNode: 'svc_pay', fromPort: 'service', toNode: 'di_enterprise', toPort: 'register' },
    { id: 'e11', fromNode: 'svc_orders', fromPort: 'service', toNode: 'di_enterprise', toPort: 'register' },
    { id: 'e12', fromNode: 'mock_pay', fromPort: 'service', toNode: 'di_enterprise', toPort: 'register' },
    { id: 'e13', fromNode: 'di_enterprise', fromPort: 'resolve', toNode: 'act_checkout', toPort: 'di' },
    { id: 'e14', fromNode: 'act_checkout', fromPort: 'effect', toNode: 'st_approved', toPort: 'mutate' },
    { id: 'e15', fromNode: 'st_approved', fromPort: 'val', toNode: 'inv_orders', toPort: 'check' },
    { id: 'e16', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'e17', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_gateway', toPort: 'parent' },
    { id: 'e18', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_table', toPort: 'parent' },
    { id: 'e19', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_btn_order', toPort: 'parent' },
    { id: 'e20', fromNode: 'st_approved', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    { id: 'e21', fromNode: 'db_orders', fromPort: 'rows', toNode: 'vw_table', toPort: 'rows' },
    { id: 'e22', fromNode: 'vw_btn_order', fromPort: 'onClick', toNode: 'act_checkout', toPort: 'trigger' }
  ]
};
