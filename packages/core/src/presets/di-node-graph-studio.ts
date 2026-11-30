import type { PresetDefinition } from '../types.js';

/**
 * Full Visual Node-Graph DI/IoC, Service Methods, ORM Columns, Domain Fields & Sub-Programs Studio.
 * Every part is defined visually via atomic nodes (`domain_field`, `db_column`, `service_method`,
 * `di_binding`, `mock_stub`) and reusable drill-down sub-programs (`service_class.subGraph`, `di_module`).
 */
export const DI_NODE_GRAPH_STUDIO_PRESET: PresetDefinition = {
  key: 'di_node_graph_studio',
  label: 'Visual Node-Graph DI/IoC, Service Methods & Sub-Programs',
  title: 'DiNodeGraphStudio',
  nodes: [
    // Atomic Domain Field nodes wired into Invoice entity
    {
      id: 'df_inv_id',
      category: 'domain',
      kind: 'domain_field',
      name: 'InvoiceIdField',
      fieldName: 'id',
      fieldType: 'Nat',
      primaryKey: true,
      required: true,
      unique: true,
      columnName: 'id',
      x: 30,
      y: 20
    },
    {
      id: 'df_inv_amt',
      category: 'domain',
      kind: 'domain_field',
      name: 'AmountCentsField',
      fieldName: 'amountCents',
      fieldType: 'Nat',
      required: true,
      defaultValue: '2500',
      validationExpr: 'amountCents >= 0',
      columnName: 'amount_cents',
      x: 30,
      y: 145
    },
    {
      id: 'df_inv_status',
      category: 'domain',
      kind: 'domain_field',
      name: 'StatusField',
      fieldName: 'status',
      fieldType: 'String',
      required: true,
      defaultValue: 'Paid',
      columnName: 'status',
      x: 30,
      y: 270
    },
    // Domain Entity composed purely from wired atomic DomainField nodes!
    {
      id: 'dom_invoice',
      category: 'domain',
      kind: 'domain_entity',
      name: 'Invoice',
      entityKind: 'aggregate',
      namespace: 'Billing.Domain',
      tableName: 'invoices',
      fields: [],
      invariants: [],
      description: 'Composed visually from atomic DomainField nodes (or double-click for sub-program)',
      x: 320,
      y: 110
    },
    // Atomic ORM DbColumn nodes wired into InvoicesTable
    {
      id: 'dbc_id',
      category: 'domain',
      kind: 'db_column',
      name: 'ColInvoiceId',
      property: 'id',
      column: 'id',
      sqlType: 'INTEGER',
      primaryKey: true,
      autoIncrement: true,
      nullable: false,
      x: 320,
      y: 280
    },
    {
      id: 'dbc_amt',
      category: 'domain',
      kind: 'db_column',
      name: 'ColAmountCents',
      property: 'amountCents',
      column: 'amount_cents',
      sqlType: 'INTEGER',
      nullable: false,
      indexed: true,
      x: 320,
      y: 400
    },
    {
      id: 'dbc_status',
      category: 'domain',
      kind: 'db_column',
      name: 'ColStatus',
      property: 'status',
      column: 'status',
      sqlType: 'VARCHAR(32)',
      nullable: false,
      indexed: true,
      x: 320,
      y: 520
    },
    {
      id: 'db_invoices',
      category: 'domain',
      kind: 'db_mapping',
      name: 'InvoicesTable',
      dialect: 'postgres',
      tableName: 'invoices',
      schemaName: 'public',
      entityName: 'Invoice',
      primaryKey: 'id',
      columns: [],
      relations: [],
      seedRows: [
        { id: 1, amountCents: 4900, status: 'Paid' },
        { id: 2, amountCents: 12900, status: 'Pending' }
      ],
      x: 620,
      y: 350
    },
    // Atomic Service Method Signature wired into IPricingService Contract
    {
      id: 'sm_sig_calc',
      category: 'domain',
      kind: 'service_method',
      name: 'SigCalcTotal',
      methodName: 'calcTotal',
      params: 'subtotal : Nat, taxPct : Nat',
      returnType: 'Nat',
      bodyExpr: 'subtotal',
      postcondition: 'subtotal >= 0',
      isAsync: false,
      x: 620,
      y: 40
    },
    {
      id: 'sc_pricing',
      category: 'domain',
      kind: 'service_contract',
      name: 'IPricingService',
      interfaceName: 'IPricingService',
      namespace: 'Billing.Contracts',
      methods: [],
      description: 'Contract composed from visual ServiceMethod signature nodes',
      x: 910,
      y: 40
    },
    // Service Class whose implementation methods live inside its drill-down visual sub-program!
    {
      id: 'svc_pricing',
      category: 'domain',
      kind: 'service_class',
      name: 'PricingService',
      className: 'PricingService',
      lifetime: 'scoped',
      implementsContract: 'IPricingService',
      constructorDeps: ['IInvoiceRepository', 'IAuditLogger'],
      methods: [],
      description: 'Double-click to inspect & edit CalcTotal method inside Service Sub-Program!',
      subGraph: {
        title: 'PricingService Methods Sub-Program',
        nodes: [
          {
            id: 'sm_impl_calc',
            category: 'domain',
            kind: 'service_method',
            name: 'ImplCalcTotal',
            methodName: 'calcTotal',
            params: 'subtotal : Nat, taxPct : Nat',
            returnType: 'Nat',
            bodyExpr: 'subtotal + (subtotal * taxPct) / 100',
            isAsync: false,
            summary: 'Double-click ƒ to edit tax formula visually in LogicGraph Editor',
            x: 120,
            y: 100
          }
        ],
        edges: []
      },
      x: 910,
      y: 220
    },
    // Atomic MockStub node wired into MockPricingService
    {
      id: 'mstub_calc',
      category: 'domain',
      kind: 'mock_stub',
      name: 'StubCalcTotal',
      method: 'calcTotal',
      returnExpr: '4200',
      assertMinCalls: 1,
      latencyMs: 12,
      x: 620,
      y: 540
    },
    {
      id: 'mock_pricing',
      category: 'domain',
      kind: 'mock_service',
      name: 'MockPricingService',
      targetContract: 'IPricingService',
      mockMode: 'stub',
      enabled: false,
      latencyMs: 15,
      failRate: 0,
      errorMessage: 'Pricing Engine 503 Unavailable',
      stubs: [],
      activePresetId: 'promo',
      presets: [
        { id: 'promo', name: 'Flat $42 Stub', mockMode: 'stub', failRate: 0, latencyMs: 10, stubs: [{ method: 'calcTotal', returnExpr: '4200' }] },
        { id: 'fault', name: '503 Fault', mockMode: 'fault', failRate: 100, latencyMs: 180, errorMessage: 'Pricing Engine 503 Unavailable', stubs: [{ method: 'calcTotal', returnExpr: '0' }] }
      ],
      x: 910,
      y: 440
    },
    // Reusable DI Module Sub-Program (AuditDiModule) — double-click to edit!
    {
      id: 'dimod_audit',
      category: 'domain',
      kind: 'di_module',
      name: 'AuditDiModule',
      moduleName: 'AuditDiModule',
      namespace: 'Platform.Audit',
      exportedTokens: ['IAuditLogger'],
      description: 'Reusable DI Module Sub-Program exporting IAuditLogger -> ConsoleAuditLogger (singleton)',
      subGraph: {
        title: 'AuditDiModule Sub-Program',
        nodes: [
          {
            id: 'aud_contract',
            category: 'domain',
            kind: 'service_contract',
            name: 'IAuditLogger',
            interfaceName: 'IAuditLogger',
            namespace: 'Platform.Audit',
            methods: [{ name: 'logEvent', params: [{ name: 'code', type: 'Nat' }], returnType: 'Bool', isAsync: false }],
            x: 60,
            y: 80
          },
          {
            id: 'aud_svc',
            category: 'domain',
            kind: 'service_class',
            name: 'ConsoleAuditLogger',
            className: 'ConsoleAuditLogger',
            lifetime: 'singleton',
            implementsContract: 'IAuditLogger',
            constructorDeps: [],
            methods: [{ name: 'logEvent', params: 'code : Nat', returnType: 'Bool', bodyExpr: 'true', isAsync: false }],
            x: 370,
            y: 80
          },
          {
            id: 'aud_bind',
            category: 'domain',
            kind: 'di_binding',
            name: 'BindAuditLogger',
            token: 'IAuditLogger',
            implementation: 'ConsoleAuditLogger',
            lifetime: 'singleton',
            x: 680,
            y: 80
          }
        ],
        edges: [
          { id: 'aud_e1', fromNode: 'aud_contract', fromPort: 'contract', toNode: 'aud_svc', toPort: 'contract' },
          { id: 'aud_e2', fromNode: 'aud_contract', fromPort: 'contract', toNode: 'aud_bind', toPort: 'contract' },
          { id: 'aud_e3', fromNode: 'aud_svc', fromPort: 'service', toNode: 'aud_bind', toPort: 'impl' }
        ]
      },
      x: 910,
      y: 620
    },
    // Atomic DI Binding nodes wired into AppDiContainer
    {
      id: 'dib_pricing',
      category: 'domain',
      kind: 'di_binding',
      name: 'BindPricing',
      token: 'IPricingService',
      implementation: 'PricingService',
      lifetime: 'scoped',
      x: 1210,
      y: 160
    },
    {
      id: 'dib_repo',
      category: 'domain',
      kind: 'di_binding',
      name: 'BindInvoiceRepo',
      token: 'IInvoiceRepository',
      implementation: 'InvoicesTable',
      lifetime: 'scoped',
      x: 1210,
      y: 340
    },
    {
      id: 'di_app',
      category: 'domain',
      kind: 'di_container',
      name: 'AppDiContainer',
      containerName: 'AppDiContainer',
      environment: 'production',
      strictCircularCheck: true,
      strictCaptiveCheck: true,
      registrations: [],
      description: 'IoC Composition Root composed purely from atomic DiBinding nodes + AuditDiModule!',
      x: 1500,
      y: 240
    },
    // ViewModel & Interactive UI
    {
      id: 'st_subtotal',
      category: 'viewmodel',
      kind: 'state',
      name: 'subtotal',
      leanType: 'Nat',
      initValue: '5000',
      x: 1500,
      y: 20
    },
    {
      id: 'st_tax',
      category: 'viewmodel',
      kind: 'state',
      name: 'taxPct',
      leanType: 'Nat',
      initValue: '10',
      x: 1500,
      y: 120
    },
    {
      id: 'inv_sub',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'SubtotalNonNeg',
      expr: 'subtotal >= 0 && taxPct <= 50',
      x: 1500,
      y: 440
    },
    {
      id: 'act_bump',
      category: 'viewmodel',
      kind: 'action',
      name: 'AddLineItem',
      expr: 'subtotal = subtotal + 1000',
      x: 1790,
      y: 120
    },
    {
      id: 'vw_card',
      category: 'view',
      kind: 'card',
      name: 'DiStudioCard',
      title: 'Visual Node-Graph DI/IoC & Sub-Programs',
      subtitle: 'Atomic Fields, DB Columns, Service Methods, DI Bindings & Reusable AuditDiModule',
      footerText: 'Double-click PricingService or AuditDiModule to drill into their visual sub-programs',
      elevated: true,
      x: 1790,
      y: 280
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'SubtotalStat',
      label: 'Invoice Subtotal',
      unit: '¢',
      trend: 'up',
      staticValue: '5000',
      x: 2090,
      y: 180
    },
    {
      id: 'vw_btn',
      category: 'view',
      kind: 'button',
      name: 'AddItemBtn',
      label: '+ $10.00 Line Item',
      variant: 'primary',
      x: 2090,
      y: 300
    },
    {
      id: 'vw_table',
      category: 'view',
      kind: 'table',
      name: 'InvoicesGrid',
      columns: [
        { key: 'id', header: 'ID', align: 'right' },
        { key: 'amountCents', header: 'Amount (¢)', align: 'right' },
        { key: 'status', header: 'Status' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'No invoices yet',
      x: 2090,
      y: 410
    }
  ],
  edges: [
    // DomainField -> DomainEntity.members
    { id: 'e_df1', fromNode: 'df_inv_id', fromPort: 'field', toNode: 'dom_invoice', toPort: 'members' },
    { id: 'e_df2', fromNode: 'df_inv_amt', fromPort: 'field', toNode: 'dom_invoice', toPort: 'members' },
    { id: 'e_df3', fromNode: 'df_inv_status', fromPort: 'field', toNode: 'dom_invoice', toPort: 'members' },
    // DomainEntity + DbColumn -> DbMapping
    { id: 'e_ent_db', fromNode: 'dom_invoice', fromPort: 'model', toNode: 'db_invoices', toPort: 'entity' },
    { id: 'e_dbc1', fromNode: 'dbc_id', fromPort: 'col', toNode: 'db_invoices', toPort: 'columns' },
    { id: 'e_dbc2', fromNode: 'dbc_amt', fromPort: 'col', toNode: 'db_invoices', toPort: 'columns' },
    { id: 'e_dbc3', fromNode: 'dbc_status', fromPort: 'col', toNode: 'db_invoices', toPort: 'columns' },
    // ServiceMethod signature -> ServiceContract.members -> ServiceClass & MockService
    { id: 'e_sm_sc', fromNode: 'sm_sig_calc', fromPort: 'method', toNode: 'sc_pricing', toPort: 'members' },
    { id: 'e_sc_svc', fromNode: 'sc_pricing', fromPort: 'contract', toNode: 'svc_pricing', toPort: 'contract' },
    { id: 'e_sc_mk', fromNode: 'sc_pricing', fromPort: 'contract', toNode: 'mock_pricing', toPort: 'contract' },
    // MockStub -> MockService.stubs
    { id: 'e_ms_mk', fromNode: 'mstub_calc', fromPort: 'stub', toNode: 'mock_pricing', toPort: 'stubs' },
    // Inject dependencies into PricingService
    { id: 'e_inj_db', fromNode: 'db_invoices', fromPort: 'repo', toNode: 'svc_pricing', toPort: 'inject' },
    { id: 'e_inj_aud', fromNode: 'dimod_audit', fromPort: 'module', toNode: 'svc_pricing', toPort: 'inject' },
    // Wire atomic DiBindings + DiModule + Mock into AppDiContainer
    { id: 'e_b1_c', fromNode: 'sc_pricing', fromPort: 'contract', toNode: 'dib_pricing', toPort: 'contract' },
    { id: 'e_b1_i', fromNode: 'svc_pricing', fromPort: 'service', toNode: 'dib_pricing', toPort: 'impl' },
    { id: 'e_b2_i', fromNode: 'db_invoices', fromPort: 'repo', toNode: 'dib_repo', toPort: 'impl' },
    { id: 'e_reg1', fromNode: 'dib_pricing', fromPort: 'binding', toNode: 'di_app', toPort: 'bindings' },
    { id: 'e_reg2', fromNode: 'dib_repo', fromPort: 'binding', toNode: 'di_app', toPort: 'bindings' },
    { id: 'e_reg3', fromNode: 'dimod_audit', fromPort: 'binding', toNode: 'di_app', toPort: 'bindings' },
    { id: 'e_reg4', fromNode: 'mock_pricing', fromPort: 'service', toNode: 'di_app', toPort: 'register' },
    // ViewModel & UI wiring
    { id: 'e_di_act', fromNode: 'di_app', fromPort: 'resolve', toNode: 'act_bump', toPort: 'di' },
    { id: 'e_act_st', fromNode: 'act_bump', fromPort: 'effect', toNode: 'st_subtotal', toPort: 'mutate' },
    { id: 'e_st_inv', fromNode: 'st_subtotal', fromPort: 'val', toNode: 'inv_sub', toPort: 'check' },
    { id: 'e_tx_inv', fromNode: 'st_tax', fromPort: 'val', toNode: 'inv_sub', toPort: 'check' },
    { id: 'e_c_st', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'e_c_bt', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_btn', toPort: 'parent' },
    { id: 'e_c_tb', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_table', toPort: 'parent' },
    { id: 'e_st_vw', fromNode: 'st_subtotal', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    { id: 'e_bt_ev', fromNode: 'vw_btn', fromPort: 'onClick', toNode: 'act_bump', toPort: 'trigger' },
    { id: 'e_db_tb', fromNode: 'db_invoices', fromPort: 'rows', toNode: 'vw_table', toPort: 'rows' }
  ]
};
