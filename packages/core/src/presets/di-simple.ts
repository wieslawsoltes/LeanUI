import type { PresetDefinition } from '../types.js';

/**
 * Simple, approachable single-graph sample demonstrating:
 * Domain Entity -> Service Contract -> Concrete Service + Swappable Mock -> IoC Container -> ViewModel & Live UI.
 */
export const DI_SIMPLE_PRESET: PresetDefinition = {
  key: 'di_simple',
  label: 'DI & Mocking Quickstart (Simple)',
  title: 'AccountDiQuickstart',
  nodes: [
    {
      id: 'dom_account',
      category: 'domain',
      kind: 'domain_entity',
      name: 'Account',
      entityKind: 'entity',
      namespace: 'Quickstart.Domain',
      tableName: 'accounts',
      fields: [
        { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true, columnName: 'id' },
        { name: 'owner', type: 'String', required: true, columnName: 'owner' },
        { name: 'balance', type: 'Nat', required: true, defaultValue: '100', validationExpr: 'balance >= 0', columnName: 'balance' }
      ],
      invariants: ['balance >= 0'],
      methods: [{ name: 'projectedBonus', params: '', returnType: 'Nat', expr: 'balance + 25' }],
      description: 'Core Account domain model with non-negative balance invariant',
      x: 40,
      y: 40
    },
    {
      id: 'sc_account',
      category: 'domain',
      kind: 'service_contract',
      name: 'IAccountService',
      interfaceName: 'IAccountService',
      namespace: 'Quickstart.Contracts',
      methods: [
        { name: 'deposit', params: [{ name: 'amount', type: 'Nat' }], returnType: 'Nat', isAsync: true, postcondition: 'amount > 0' },
        { name: 'getStatus', params: [], returnType: 'String', isAsync: false }
      ],
      description: 'Abstract service contract resolved via IoC container',
      x: 40,
      y: 220
    },
    {
      id: 'svc_account',
      category: 'domain',
      kind: 'service_class',
      name: 'AccountService',
      className: 'AccountService',
      lifetime: 'scoped',
      implementsContract: 'IAccountService',
      constructorDeps: [],
      methods: [
        { name: 'deposit', params: 'amount : Nat', returnType: 'Nat', bodyExpr: 'balance + 25', isAsync: true },
        { name: 'getStatus', params: '', returnType: 'String', bodyExpr: '"Live AccountService"', isAsync: false }
      ],
      description: 'Production concrete implementation of IAccountService',
      x: 320,
      y: 120
    },
    {
      id: 'mock_account',
      category: 'domain',
      kind: 'mock_service',
      name: 'MockAccountService',
      targetContract: 'IAccountService',
      mockMode: 'stub',
      enabled: false,
      latencyMs: 15,
      failRate: 0,
      errorMessage: 'Simulated Bank API 503',
      stubs: [
        { method: 'deposit', returnExpr: 'balance + 100', assertMinCalls: 1 },
        { method: 'getStatus', returnExpr: '"Mock Stub Active"' }
      ],
      activePresetId: 'happy',
      presets: [
        {
          id: 'happy',
          name: 'Happy Stub (+100)',
          mockMode: 'stub',
          failRate: 0,
          latencyMs: 10,
          stubs: [
            { method: 'deposit', returnExpr: 'balance + 100' },
            { method: 'getStatus', returnExpr: '"Mock Stub (+100)"' }
          ]
        },
        {
          id: 'fault',
          name: 'Bank 503 Fault',
          mockMode: 'fault',
          failRate: 100,
          latencyMs: 200,
          errorMessage: 'Simulated Bank API 503',
          stubs: [{ method: 'getStatus', returnExpr: '"FAULT 503"' }]
        }
      ],
      description: 'Toggle ON to swap AccountService with deterministic stub/fault double',
      x: 320,
      y: 300
    },
    {
      id: 'di_app',
      category: 'domain',
      kind: 'di_container',
      name: 'AppContainer',
      containerName: 'AppContainer',
      environment: 'production',
      strictCircularCheck: true,
      strictCaptiveCheck: true,
      registrations: [
        { token: 'IAccountService', implementation: 'AccountService', lifetime: 'scoped' }
      ],
      description: 'Composition root binding IAccountService to live or mock provider',
      x: 600,
      y: 200
    },
    {
      id: 'st_balance',
      category: 'viewmodel',
      kind: 'state',
      name: 'balance',
      leanType: 'Nat',
      initValue: '100',
      x: 600,
      y: 40
    },
    {
      id: 'act_deposit',
      category: 'viewmodel',
      kind: 'action',
      name: 'Deposit',
      expr: 'balance = balance + 25',
      x: 880,
      y: 120
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetBalance',
      expr: 'balance = 100',
      x: 880,
      y: 260
    },
    {
      id: 'inv_nonneg',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'balanceNonNegative',
      expr: 'balance >= 0',
      x: 880,
      y: 400
    },
    {
      id: 'vw_card',
      category: 'view',
      kind: 'card',
      name: 'AccountCard',
      title: 'Account DI Quickstart',
      subtitle: 'IoC Container + Live Swappable Mock Service',
      footerText: 'Verified with Lean 4 DI Container checks',
      elevated: true,
      x: 1160,
      y: 40
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'BalanceStat',
      label: 'Account Balance',
      unit: 'USD',
      trend: 'up',
      staticValue: '100',
      x: 1440,
      y: 40
    },
    {
      id: 'vw_status',
      category: 'view',
      kind: 'text',
      name: 'ProviderStatus',
      tag: 'p',
      staticText: 'IoC Container active — toggle MockAccountService in the DI bar below to swap providers live.',
      prefixText: '',
      suffixText: '',
      x: 1440,
      y: 180
    },
    {
      id: 'vw_btn_dep',
      category: 'view',
      kind: 'button',
      name: 'DepositBtn',
      label: '+ Deposit $25 via DI Service',
      variant: 'primary',
      x: 1440,
      y: 310
    },
    {
      id: 'vw_btn_rst',
      category: 'view',
      kind: 'button',
      name: 'ResetBtn',
      label: 'Reset Balance',
      variant: 'secondary',
      x: 1440,
      y: 440
    }
  ],
  edges: [
    { id: 'e1', fromNode: 'dom_account', fromPort: 'model', toNode: 'sc_account', toPort: 'models' },
    { id: 'e2', fromNode: 'sc_account', fromPort: 'contract', toNode: 'svc_account', toPort: 'contract' },
    { id: 'e3', fromNode: 'sc_account', fromPort: 'contract', toNode: 'mock_account', toPort: 'contract' },
    { id: 'e4', fromNode: 'svc_account', fromPort: 'service', toNode: 'di_app', toPort: 'register' },
    { id: 'e5', fromNode: 'mock_account', fromPort: 'service', toNode: 'di_app', toPort: 'register' },
    { id: 'e6', fromNode: 'di_app', fromPort: 'resolve', toNode: 'act_deposit', toPort: 'di' },
    { id: 'e7', fromNode: 'act_deposit', fromPort: 'effect', toNode: 'st_balance', toPort: 'mutate' },
    { id: 'e8', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_balance', toPort: 'mutate' },
    { id: 'e9', fromNode: 'st_balance', fromPort: 'val', toNode: 'inv_nonneg', toPort: 'check' },
    { id: 'e10', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'e11', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_status', toPort: 'parent' },
    { id: 'e12', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_btn_dep', toPort: 'parent' },
    { id: 'e13', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_btn_rst', toPort: 'parent' },
    { id: 'e14', fromNode: 'st_balance', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    { id: 'e15', fromNode: 'vw_btn_dep', fromPort: 'onClick', toNode: 'act_deposit', toPort: 'trigger' },
    { id: 'e16', fromNode: 'vw_btn_rst', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' }
  ]
};
