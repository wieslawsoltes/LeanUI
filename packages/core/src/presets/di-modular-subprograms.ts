import type { PresetDefinition } from '../types.js';

/**
 * Reusable Multi-Module DI Sub-Programs & Mock Composition Showcase.
 * Demonstrates composing multiple reusable `di_module` sub-programs (`AuthDiModule`, `BillingDiModule`)
 * and a domain-bearing `subprogram` (`AnalyticsSubProgram`) into a single verified IoC Composition Root.
 */
export const DI_MODULAR_SUBPROGRAMS_PRESET: PresetDefinition = {
  key: 'di_modular_subprograms',
  label: 'Reusable Multi-Module DI Sub-Programs & Mock Composition',
  title: 'ModularDiSubPrograms',
  nodes: [
    // Reusable DI Module #1: Authentication Bounded Context
    {
      id: 'mod_auth',
      category: 'domain',
      kind: 'di_module',
      name: 'AuthDiModule',
      moduleName: 'AuthDiModule',
      namespace: 'Platform.Auth',
      exportedTokens: ['IAuthService'],
      description: 'Double-click to edit AuthDiModule (UserAccount entity, IAuthService, JwtAuthService & MockAuthService)',
      subGraph: {
        title: 'AuthDiModule Sub-Program',
        nodes: [
          {
            id: 'auth_ent',
            category: 'domain',
            kind: 'domain_entity',
            name: 'UserAccount',
            entityKind: 'entity',
            namespace: 'Platform.Auth',
            fields: [
              { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true },
              { name: 'email', type: 'String', required: true, unique: true }
            ],
            invariants: ['id >= 0'],
            x: 40,
            y: 40
          },
          {
            id: 'auth_sc',
            category: 'domain',
            kind: 'service_contract',
            name: 'IAuthService',
            interfaceName: 'IAuthService',
            namespace: 'Platform.Auth',
            methods: [{ name: 'isAuthorized', params: [], returnType: 'Bool', isAsync: false }],
            x: 340,
            y: 40
          },
          {
            id: 'auth_svc',
            category: 'domain',
            kind: 'service_class',
            name: 'JwtAuthService',
            className: 'JwtAuthService',
            lifetime: 'singleton',
            implementsContract: 'IAuthService',
            constructorDeps: [],
            methods: [{ name: 'isAuthorized', params: '', returnType: 'Bool', bodyExpr: 'true', isAsync: false }],
            x: 640,
            y: 40
          },
          {
            id: 'auth_mock',
            category: 'domain',
            kind: 'mock_service',
            name: 'MockAuthService',
            targetContract: 'IAuthService',
            mockMode: 'stub',
            enabled: false,
            latencyMs: 5,
            failRate: 0,
            errorMessage: '401 Unauthorized Token',
            stubs: [{ method: 'isAuthorized', returnExpr: 'false', assertMinCalls: 1 }],
            x: 640,
            y: 230
          },
          {
            id: 'auth_bind',
            category: 'domain',
            kind: 'di_binding',
            name: 'BindAuth',
            token: 'IAuthService',
            implementation: 'JwtAuthService',
            lifetime: 'singleton',
            x: 940,
            y: 80
          }
        ],
        edges: [
          { id: 'ae1', fromNode: 'auth_ent', fromPort: 'model', toNode: 'auth_sc', toPort: 'models' },
          { id: 'ae2', fromNode: 'auth_sc', fromPort: 'contract', toNode: 'auth_svc', toPort: 'contract' },
          { id: 'ae3', fromNode: 'auth_sc', fromPort: 'contract', toNode: 'auth_mock', toPort: 'contract' },
          { id: 'ae4', fromNode: 'auth_sc', fromPort: 'contract', toNode: 'auth_bind', toPort: 'contract' },
          { id: 'ae5', fromNode: 'auth_svc', fromPort: 'service', toNode: 'auth_bind', toPort: 'impl' }
        ]
      },
      x: 60,
      y: 40
    },
    // Reusable DI Module #2: Billing Bounded Context (consumes IAuthService from AuthDiModule!)
    {
      id: 'mod_billing',
      category: 'domain',
      kind: 'di_module',
      name: 'BillingDiModule',
      moduleName: 'BillingDiModule',
      namespace: 'Platform.Billing',
      exportedTokens: ['IBillingService', 'ISubscriptionRepository'],
      description: 'Double-click to edit BillingDiModule (Subscription ORM + StripeBillingService injecting IAuthService + Mock)',
      subGraph: {
        title: 'BillingDiModule Sub-Program',
        nodes: [
          {
            id: 'bill_ent',
            category: 'domain',
            kind: 'domain_entity',
            name: 'Subscription',
            entityKind: 'aggregate',
            namespace: 'Platform.Billing',
            tableName: 'subscriptions',
            fields: [
              { name: 'id', type: 'Nat', primaryKey: true, required: true },
              { name: 'plan', type: 'String', required: true },
              { name: 'seats', type: 'Nat', required: true }
            ],
            invariants: ['seats >= 1'],
            x: 40,
            y: 40
          },
          {
            id: 'bill_db',
            category: 'domain',
            kind: 'db_mapping',
            name: 'SubscriptionsTable',
            dialect: 'sqlite',
            tableName: 'subscriptions',
            entityName: 'Subscription',
            primaryKey: 'id',
            columns: [
              { property: 'id', column: 'id', sqlType: 'INTEGER', primaryKey: true, autoIncrement: true },
              { property: 'plan', column: 'plan', sqlType: 'TEXT', nullable: false },
              { property: 'seats', column: 'seats', sqlType: 'INTEGER', nullable: false }
            ],
            relations: [],
            seedRows: [
              { id: 1, plan: 'Enterprise', seats: 25 },
              { id: 2, plan: 'Team Pro', seats: 8 }
            ],
            x: 340,
            y: 40
          },
          {
            id: 'bill_sc',
            category: 'domain',
            kind: 'service_contract',
            name: 'IBillingService',
            interfaceName: 'IBillingService',
            namespace: 'Platform.Billing',
            methods: [{ name: 'monthlyRevenue', params: [], returnType: 'Nat', isAsync: false }],
            x: 340,
            y: 240
          },
          {
            id: 'bill_svc',
            category: 'domain',
            kind: 'service_class',
            name: 'StripeBillingService',
            className: 'StripeBillingService',
            lifetime: 'scoped',
            implementsContract: 'IBillingService',
            constructorDeps: ['IAuthService', 'ISubscriptionRepository'],
            methods: [{ name: 'monthlyRevenue', params: '', returnType: 'Nat', bodyExpr: 'activeSeats * 49', isAsync: false }],
            x: 660,
            y: 160
          },
          {
            id: 'bill_mock',
            category: 'domain',
            kind: 'mock_service',
            name: 'MockBillingService',
            targetContract: 'IBillingService',
            mockMode: 'stub',
            enabled: false,
            latencyMs: 12,
            failRate: 0,
            errorMessage: 'Billing Provider 502 Bad Gateway',
            stubs: [{ method: 'monthlyRevenue', returnExpr: '9999', assertMinCalls: 1 }],
            x: 660,
            y: 350
          },
          {
            id: 'bill_bind',
            category: 'domain',
            kind: 'di_binding',
            name: 'BindBilling',
            token: 'IBillingService',
            implementation: 'StripeBillingService',
            lifetime: 'scoped',
            x: 960,
            y: 160
          }
        ],
        edges: [
          { id: 'be1', fromNode: 'bill_ent', fromPort: 'model', toNode: 'bill_db', toPort: 'entity' },
          { id: 'be2', fromNode: 'bill_sc', fromPort: 'contract', toNode: 'bill_svc', toPort: 'contract' },
          { id: 'be3', fromNode: 'bill_sc', fromPort: 'contract', toNode: 'bill_mock', toPort: 'contract' },
          { id: 'be4', fromNode: 'bill_db', fromPort: 'repo', toNode: 'bill_svc', toPort: 'inject' },
          { id: 'be5', fromNode: 'bill_sc', fromPort: 'contract', toNode: 'bill_bind', toPort: 'contract' },
          { id: 'be6', fromNode: 'bill_svc', fromPort: 'service', toNode: 'bill_bind', toPort: 'impl' }
        ]
      },
      x: 60,
      y: 230
    },
    // Reusable Generic SubProgram exporting a Service directly into the Root IoC Container!
    {
      id: 'sub_analytics',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'AnalyticsSubProgram',
      description: 'Generic SubProgram encapsulating IAnalyticsSink & TelemetryAnalyticsSink',
      subGraph: {
        title: 'AnalyticsSubProgram',
        nodes: [
          {
            id: 'an_sc',
            category: 'domain',
            kind: 'service_contract',
            name: 'IAnalyticsSink',
            interfaceName: 'IAnalyticsSink',
            namespace: 'Platform.Analytics',
            methods: [{ name: 'track', params: [], returnType: 'Bool', isAsync: false }],
            x: 60,
            y: 80
          },
          {
            id: 'an_svc',
            category: 'domain',
            kind: 'service_class',
            name: 'TelemetryAnalyticsSink',
            className: 'TelemetryAnalyticsSink',
            lifetime: 'singleton',
            implementsContract: 'IAnalyticsSink',
            constructorDeps: [],
            methods: [{ name: 'track', params: '', returnType: 'Bool', bodyExpr: 'true', isAsync: false }],
            x: 380,
            y: 80
          }
        ],
        edges: [
          { id: 'ane1', fromNode: 'an_sc', fromPort: 'contract', toNode: 'an_svc', toPort: 'contract' }
        ]
      },
      x: 60,
      y: 420
    },
    // Root IoC Composition Container unifying all 3 reusable sub-programs!
    {
      id: 'di_root',
      category: 'domain',
      kind: 'di_container',
      name: 'RootCompositionContainer',
      containerName: 'RootCompositionContainer',
      environment: 'production',
      strictCircularCheck: true,
      strictCaptiveCheck: true,
      registrations: [],
      description: 'Unifies AuthDiModule, BillingDiModule & AnalyticsSubProgram with 0 cycles & 0 captive deps',
      x: 440,
      y: 210
    },
    // ViewModel & UI
    {
      id: 'st_seats',
      category: 'viewmodel',
      kind: 'state',
      name: 'activeSeats',
      leanType: 'Nat',
      initValue: '33',
      x: 440,
      y: 20
    },
    {
      id: 'act_add_seat',
      category: 'viewmodel',
      kind: 'action',
      name: 'ProvisionSeat',
      expr: 'activeSeats = activeSeats + 1',
      x: 760,
      y: 120
    },
    {
      id: 'inv_seats',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'SeatsPositive',
      expr: 'activeSeats >= 1',
      x: 760,
      y: 280
    },
    {
      id: 'vw_card',
      category: 'view',
      kind: 'card',
      name: 'ModularDiCard',
      title: 'Multi-Module Reusable DI Sub-Programs',
      subtitle: 'AuthDiModule + BillingDiModule + AnalyticsSubProgram → RootCompositionContainer',
      footerText: 'Toggle LIVE / MOCK / FAULT for both IAuthService and IBillingService below',
      elevated: true,
      x: 1060,
      y: 40
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'SeatsStat',
      label: 'Active Licensed Seats',
      unit: 'seats',
      trend: 'up',
      staticValue: '33',
      x: 1360,
      y: 40
    },
    {
      id: 'vw_btn',
      category: 'view',
      kind: 'button',
      name: 'AddSeatBtn',
      label: '+ Provision Seat via DI',
      variant: 'primary',
      x: 1360,
      y: 180
    }
  ],
  edges: [
    { id: 'e_auth_bill', fromNode: 'mod_auth', fromPort: 'module', toNode: 'mod_billing', toPort: 'import' },
    { id: 'e_auth_ctr', fromNode: 'mod_auth', fromPort: 'binding', toNode: 'di_root', toPort: 'bindings' },
    { id: 'e_bill_ctr', fromNode: 'mod_billing', fromPort: 'binding', toNode: 'di_root', toPort: 'bindings' },
    { id: 'e_an_ctr', fromNode: 'sub_analytics', fromPort: 'service', toNode: 'di_root', toPort: 'register' },
    { id: 'e_di_act', fromNode: 'di_root', fromPort: 'resolve', toNode: 'act_add_seat', toPort: 'di' },
    { id: 'e_act_st', fromNode: 'act_add_seat', fromPort: 'effect', toNode: 'st_seats', toPort: 'mutate' },
    { id: 'e_st_inv', fromNode: 'st_seats', fromPort: 'val', toNode: 'inv_seats', toPort: 'check' },
    { id: 'e_c_st', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'e_c_bt', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_btn', toPort: 'parent' },
    { id: 'e_st_vw', fromNode: 'st_seats', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    { id: 'e_bt_ev', fromNode: 'vw_btn', fromPort: 'onClick', toNode: 'act_add_seat', toPort: 'trigger' }
  ]
};
