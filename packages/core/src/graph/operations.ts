import type {
  GraphEdge,
  GraphNode,
  GroupNode,
  LeanType,
  NodeKind,
  PortDefinition,
  PortType,
  PortalInNode,
  PortalOutNode,
  RerouteNode,
  SpecGraph,
  SubProgramNode,
  WireRoutingMode
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import { findPortDef, getNodePorts, isPortCompatible } from './ports.js';
import { getEffectiveNodeSize } from './sizing.js';

export const NODE_CARD_WIDTH = 224;
export const NODE_CARD_HEIGHT = 128;

export const SINGLE_INPUT_PORTS = new Set([
  'text',
  'value',
  'checked',
  'disabled',
  'parent',
  'when',
  'guard',
  'visible',
  'items',
  'rows',
  'active',
  'style',
  'res',
  'open',
  'max',
  'src',
  'source',
  'joinWith',
  'filter',
  'param',
  'template',
  'data',
  'bg',
  'fg',
  'border'
]);

export interface GraphClipboard {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type AlignmentKind = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function createDefaultNode(kind: NodeKind, count: number, x: number, y: number): GraphNode {
  const id = uid(kind.slice(0, 3));
  switch (kind) {
    /* Full Lean 4 Proof Language Layer */
    case 'lean_type':
      return {
        id,
        category: 'lean',
        kind: 'lean_type',
        name: `DomainType${count}`,
        declKind: 'inductive',
        typeParams: '',
        body: `| idle\n| active (level : Nat)\n| completed`,
        derivingList: 'Repr, BEq, DecidableEq',
        docComment: 'Algebraic data type verified by Lean 4',
        x,
        y
      };
    case 'lean_def':
      return {
        id,
        category: 'lean',
        kind: 'lean_def',
        name: `safeStep${count}`,
        declKind: 'def',
        params: '(x : Nat) (cap : Nat)',
        returnType: 'Nat',
        body: 'if x + 1 ≤ cap then x + 1 else cap',
        attributes: '@[simp]',
        appExpr: 'x + 1 <= cap ? x + 1 : cap',
        docComment: 'Pure Lean 4 function usable in both proofs and live app logic',
        x,
        y
      };
    case 'lean_theorem':
      return {
        id,
        category: 'lean',
        kind: 'lean_theorem',
        name: `theorem_safe${count}`,
        declKind: 'theorem',
        params: '(n : Nat)',
        statement: 'n + 0 = n',
        proofMode: 'tactic',
        tactics: 'omega',
        description: 'Formal Lean 4 theorem checked by the real Lean 4 kernel',
        x,
        y
      };
    case 'lean_tactic':
      return {
        id,
        category: 'lean',
        kind: 'lean_tactic',
        name: `solveBounds${count}`,
        declKind: 'macro',
        pattern: `"solve_bounds_${count}"`,
        expansion: '`(tactic| (simp_all; omega))',
        description: 'Reusable Lean 4 tactic macro',
        x,
        y
      };
    case 'domain_entity':
      return {
        id,
        category: 'domain',
        kind: 'domain_entity',
        name: `Order${count > 1 ? count : ''}`,
        entityKind: 'aggregate',
        namespace: 'App.Domain',
        tableName: count > 1 ? `orders_${count}` : 'orders',
        fields: [
          { name: 'id', type: 'Nat', primaryKey: true, required: true, unique: true, columnName: 'id' },
          { name: 'customerName', type: 'String', required: true, columnName: 'customer_name' },
          { name: 'totalCents', type: 'Nat', required: true, defaultValue: '0', validationExpr: 'totalCents >= 0', columnName: 'total_cents' },
          { name: 'isPaid', type: 'Bool', required: true, defaultValue: 'false', columnName: 'is_paid' }
        ],
        invariants: ['totalCents >= 0'],
        methods: [{ name: 'applyDiscount', params: 'pct : Nat', returnType: 'Nat', expr: 'totalCents - (totalCents * pct) / 100' }],
        description: 'Domain aggregate root with formally verified invariants',
        x,
        y
      };
    case 'db_mapping':
      return {
        id,
        category: 'domain',
        kind: 'db_mapping',
        name: `OrdersDbMap${count > 1 ? count : ''}`,
        dialect: 'postgres',
        tableName: count > 1 ? `orders_${count}` : 'orders',
        schemaName: 'public',
        entityName: 'Order',
        primaryKey: 'id',
        columns: [
          { property: 'id', column: 'id', sqlType: 'INTEGER', primaryKey: true, autoIncrement: true },
          { property: 'customerName', column: 'customer_name', sqlType: 'VARCHAR(160)', nullable: false, indexed: true },
          { property: 'totalCents', column: 'total_cents', sqlType: 'INTEGER', nullable: false },
          { property: 'isPaid', column: 'is_paid', sqlType: 'BOOLEAN', nullable: false }
        ],
        relations: [],
        indexes: ['customer_name'],
        seedRows: [
          { id: 1, customerName: 'Ada Lovelace', totalCents: 12900, isPaid: true },
          { id: 2, customerName: 'Grace Hopper', totalCents: 8400, isPaid: false }
        ],
        x,
        y
      };
    case 'service_contract':
      return {
        id,
        category: 'domain',
        kind: 'service_contract',
        name: `IOrderService${count > 1 ? count : ''}`,
        interfaceName: `IOrderService${count > 1 ? count : ''}`,
        namespace: 'App.Contracts',
        methods: [
          { name: 'placeOrder', params: [{ name: 'amount', type: 'Nat' }], returnType: 'Bool', isAsync: true, postcondition: 'amount > 0' },
          { name: 'getBalance', params: [], returnType: 'Nat', isAsync: false }
        ],
        description: 'Abstract IoC service contract / interface',
        x,
        y
      };
    case 'service_class':
      return {
        id,
        category: 'domain',
        kind: 'service_class',
        name: `OrderService${count > 1 ? count : ''}`,
        className: `OrderService${count > 1 ? count : ''}`,
        lifetime: 'scoped',
        implementsContract: 'IOrderService',
        constructorDeps: ['IOrderRepository'],
        methods: [
          { name: 'placeOrder', params: 'amount : Nat', returnType: 'Bool', bodyExpr: 'amount > 0', isAsync: true },
          { name: 'getBalance', params: '', returnType: 'Nat', bodyExpr: '100', isAsync: false }
        ],
        description: 'Concrete DI service implementation with constructor injection',
        x,
        y
      };
    case 'di_container':
      return {
        id,
        category: 'domain',
        kind: 'di_container',
        name: `AppContainer${count > 1 ? count : ''}`,
        containerName: `AppContainer${count > 1 ? count : ''}`,
        environment: 'production',
        strictCircularCheck: true,
        strictCaptiveCheck: true,
        registrations: [
          { token: 'IOrderRepository', implementation: 'OrdersDbMap', lifetime: 'scoped' },
          { token: 'IOrderService', implementation: 'OrderService', lifetime: 'scoped' }
        ],
        description: 'IoC Dependency Injection Composition Root',
        x,
        y
      };
    case 'mock_service':
      return {
        id,
        category: 'domain',
        kind: 'mock_service',
        name: `MockOrderService${count > 1 ? count : ''}`,
        targetContract: 'IOrderService',
        mockMode: 'stub',
        enabled: false,
        latencyMs: 25,
        failRate: 0,
        errorMessage: 'Simulated gateway timeout (504)',
        stubs: [
          { method: 'placeOrder', returnExpr: 'true', assertMinCalls: 1 },
          { method: 'getBalance', returnExpr: '999' }
        ],
        activePresetId: 'happy',
        presets: [
          { id: 'happy', name: 'Happy Path', mockMode: 'stub', failRate: 0, latencyMs: 10, stubs: [{ method: 'placeOrder', returnExpr: 'true' }, { method: 'getBalance', returnExpr: '999' }] },
          { id: 'declined', name: 'Declined', mockMode: 'stub', failRate: 0, latencyMs: 40, stubs: [{ method: 'placeOrder', returnExpr: 'false' }, { method: 'getBalance', returnExpr: '0' }] },
          { id: 'timeout', name: 'Fault / Timeout', mockMode: 'fault', failRate: 100, latencyMs: 250, errorMessage: 'Gateway 504 Timeout', stubs: [{ method: 'placeOrder', returnExpr: 'false' }] }
        ],
        description: 'Swappable Mock / Stub / Spy / Fault Injector for DI testing',
        x,
        y
      };
    case 'domain_field':
      return {
        id,
        category: 'domain',
        kind: 'domain_field',
        name: `Field${count}`,
        fieldName: `field${count}`,
        fieldType: 'String',
        primaryKey: false,
        required: true,
        unique: false,
        nullable: false,
        defaultValue: '',
        validationExpr: '',
        columnName: `field_${count}`,
        x,
        y
      };
    case 'db_column':
      return {
        id,
        category: 'domain',
        kind: 'db_column',
        name: `Col${count}`,
        property: `field${count}`,
        column: `col_${count}`,
        sqlType: 'VARCHAR(160)',
        nullable: false,
        primaryKey: false,
        autoIncrement: false,
        unique: false,
        indexed: false,
        x,
        y
      };
    case 'service_method':
      return {
        id,
        category: 'domain',
        kind: 'service_method',
        name: `ComputeMethod${count}`,
        methodName: `compute${count}`,
        params: 'amount : Nat',
        returnType: 'Nat',
        bodyExpr: 'amount',
        postcondition: '',
        isAsync: false,
        latencyMs: 0,
        summary: 'Composable visual service method node (double-click ƒ to edit LogicGraph)',
        x,
        y
      };
    case 'di_binding':
      return {
        id,
        category: 'domain',
        kind: 'di_binding',
        name: `Binding${count}`,
        token: `IService${count}`,
        implementation: `ServiceImpl${count}`,
        lifetime: 'scoped',
        isMock: false,
        factoryExpr: '',
        tags: [],
        x,
        y
      };
    case 'mock_stub':
      return {
        id,
        category: 'domain',
        kind: 'mock_stub',
        name: `StubRule${count}`,
        method: `compute${count}`,
        returnExpr: '42',
        assertMinCalls: 1,
        latencyMs: 10,
        x,
        y
      };
    case 'di_module':
      return {
        id,
        category: 'domain',
        kind: 'di_module',
        name: `DiModule${count}`,
        moduleName: `FeatureDiModule${count}`,
        namespace: 'App.Modules',
        exportedTokens: [`IFeatureService${count}`],
        description: 'Reusable DI/IoC Sub-Program Module (double-click to edit contracts, services, bindings & mocks)',
        subGraph: {
          title: `FeatureDiModule${count}`,
          nodes: [
            {
              id: `${id}_sc`,
              category: 'domain',
              kind: 'service_contract',
              name: `IFeatureService${count}`,
              interfaceName: `IFeatureService${count}`,
              namespace: 'App.Modules',
              methods: [{ name: 'run', params: [], returnType: 'Nat', isAsync: false }],
              x: 60,
              y: 80
            },
            {
              id: `${id}_svc`,
              category: 'domain',
              kind: 'service_class',
              name: `FeatureService${count}`,
              className: `FeatureService${count}`,
              lifetime: 'scoped',
              implementsContract: `IFeatureService${count}`,
              constructorDeps: [],
              methods: [{ name: 'run', params: '', returnType: 'Nat', bodyExpr: '100', isAsync: false }],
              x: 370,
              y: 80
            },
            {
              id: `${id}_bind`,
              category: 'domain',
              kind: 'di_binding',
              name: `BindFeature${count}`,
              token: `IFeatureService${count}`,
              implementation: `FeatureService${count}`,
              lifetime: 'scoped',
              x: 680,
              y: 80
            }
          ],
          edges: [
            { id: `${id}_e1`, fromNode: `${id}_sc`, fromPort: 'contract', toNode: `${id}_svc`, toPort: 'contract' },
            { id: `${id}_e2`, fromNode: `${id}_sc`, fromPort: 'contract', toNode: `${id}_bind`, toPort: 'contract' },
            { id: `${id}_e3`, fromNode: `${id}_svc`, fromPort: 'service', toNode: `${id}_bind`, toPort: 'impl' }
          ]
        },
        x,
        y
      };
    case 'state':
      return { id, category: 'viewmodel', kind: 'state', name: `field${count}`, leanType: 'Nat', initValue: '0', x, y };
    case 'collection':
      return {
        id,
        category: 'viewmodel',
        kind: 'collection',
        name: `items${count}`,
        itemName: `Item${count}`,
        schema: [
          { name: 'title', type: 'String' },
          { name: 'done', type: 'Bool' }
        ],
        initialRows: [{ title: 'Sample Item', done: false }],
        x,
        y
      };
    case 'computed':
      return { id, category: 'viewmodel', kind: 'computed', name: `derived${count}`, leanType: 'Nat', expr: '0', x, y };
    case 'predicate':
      return { id, category: 'viewmodel', kind: 'predicate', name: `isValid${count}`, expr: 'true', x, y };
    case 'action':
      return { id, category: 'viewmodel', kind: 'action', name: `Action${count}`, expr: '', x, y };
    case 'state_machine':
      return {
        id,
        category: 'viewmodel',
        kind: 'state_machine',
        name: `FlowFSM${count}`,
        states: ['Idle', 'Validating', 'Ready', 'Done'],
        initialState: 'Idle',
        terminalStates: ['Done'],
        transitions: [
          { from: 'Idle', event: 'Advance', to: 'Validating' },
          { from: 'Validating', event: 'Advance', to: 'Ready' },
          { from: 'Ready', event: 'Advance', to: 'Done' },
          { from: 'Done', event: 'Advance', to: 'Idle' }
        ],
        x,
        y
      };
    case 'validator':
      return {
        id,
        category: 'viewmodel',
        kind: 'validator',
        name: `Validator${count}`,
        rules: [
          { label: 'Non-empty check', expr: 'true', message: 'Condition must hold' }
        ],
        x,
        y
      };
    case 'invariant':
      return { id, category: 'viewmodel', kind: 'invariant', name: `inv${count}`, expr: 'true', x, y };
    case 'proof_rule':
      return {
        id,
        category: 'viewmodel',
        kind: 'proof_rule',
        name: `rule${count}`,
        ruleKind: 'view_constraint',
        preconditionExpr: 'true',
        expr: 'true',
        description: 'User-defined Lean 4 mathematical verification rule',
        x,
        y
      };
    case 'style':
      return {
        id,
        category: 'design',
        kind: 'style',
        name: `StyleToken${count}`,
        tokenName: `surface${count}`,
        bgHex: '#0f172a',
        fgHex: '#f8fafc',
        accentHex: '#38bdf8',
        borderHex: '#334155',
        radiusPx: 12,
        paddingPx: 16,
        fontSizePx: 14,
        minContrastX10: 45,
        x,
        y
      };
    case 'resource':
      return {
        id,
        category: 'design',
        kind: 'resource',
        name: `Resources${count}`,
        locales: ['en', 'es'],
        entries: [
          { key: 'title', kind: 'string', values: { en: 'Verified Title', es: 'Título Verificado' } },
          { key: 'cta', kind: 'string', values: { en: 'Continue', es: 'Continuar' } }
        ],
        tokens: [
          { key: 'surfaceBg', kind: 'color', value: '#f8fafc', darkValue: '#161b26', description: 'Card surface background' },
          { key: 'surfaceFg', kind: 'color', value: '#0f172a', darkValue: '#f1f5f9', description: 'Primary foreground text' },
          { key: 'brandAccent', kind: 'color', value: '#2563eb', darkValue: '#38bdf8', description: 'Primary accent brush' },
          { key: 'cardRadius', kind: 'radius', value: '10px', description: 'Standard corner radius' }
        ],
        x,
        y
      };
    case 'control_template':
      return {
        id,
        category: 'design',
        kind: 'control_template',
        name: `MetricCardTpl${count}`,
        templateName: `MetricCard${count}`,
        targetKind: 'card',
        description: 'Reusable resource-driven ControlTemplate with TemplateBinding and ContentPresenter',
        props: [
          { name: 'title', propType: 'String', defaultValue: 'Metric' },
          { name: 'badge', propType: 'String', defaultValue: 'VERIFIED' },
          { name: 'subtitle', propType: 'String', defaultValue: 'Resource-styled control' }
        ],
        parts: [
          { id: 'p_head', kind: 'row', bg: 'transparent', fg: '{res:surfaceFg}', padding: '0 0 6px 0' },
          { id: 'p_title', kind: 'text', text: '{tpl:title}', fg: '{res:surfaceFg}', fontSize: '14px' },
          { id: 'p_badge', kind: 'badge', text: '{tpl:badge}', bg: '{res:brandAccent}', fg: '#ffffff' },
          { id: 'p_sub', kind: 'text', text: '{tpl:subtitle}', fg: '{res:surfaceFg}', fontSize: '12px' },
          { id: 'p_slot', kind: 'content_presenter', padding: '6px 0 0 0' }
        ],
        stateTriggers: [
          { state: 'hover', border: '{res:brandAccent}' },
          { state: 'disabled', opacity: 0.55 }
        ],
        x,
        y
      };
    case 'tpl_prop':
      return {
        id,
        category: 'template',
        kind: 'tpl_prop',
        name: `prop${count}`,
        propName: `prop${count}`,
        propType: 'String',
        defaultValue: 'Sample',
        sampleValue: 'Sample',
        x,
        y
      };
    case 'tpl_resource':
      return {
        id,
        category: 'template',
        kind: 'tpl_resource',
        name: `brandAccent`,
        resourceKey: 'brandAccent',
        x,
        y
      };
    case 'tpl_part':
      return {
        id,
        category: 'template',
        kind: 'tpl_part',
        name: `Part${count}`,
        partKind: 'text',
        text: '{tpl:title}',
        fg: '{res:surfaceFg}',
        fontSize: '14px',
        x,
        y
      };
    case 'tpl_trigger':
      return {
        id,
        category: 'template',
        kind: 'tpl_trigger',
        name: `on_hover_${count}`,
        triggerState: 'hover',
        border: '{res:brandAccent}',
        x,
        y
      };
    case 'tpl_root':
      return {
        id,
        category: 'template',
        kind: 'tpl_root',
        name: `TemplateRoot`,
        templateName: `CustomControl${count}`,
        targetKind: 'card',
        rootContainer: 'border',
        rootGapPx: 6,
        rootColumns: 2,
        rootMaxHeightPx: 240,
        rootAlign: 'stretch',
        description: 'Visual ControlTemplate root',
        x,
        y
      };
    case 'datasource':
      return {
        id,
        category: 'data',
        kind: 'datasource',
        name: `dataSource${count}`,
        provider: 'rest',
        itemName: `Record${count}`,
        endpoint: 'https://jsonplaceholder.typicode.com/posts?_limit=10',
        method: 'GET',
        authMode: 'none',
        responsePath: '',
        primaryKeyField: 'id',
        limit: 15,
        autoLoad: true,
        persistLocally: true,
        schema: [
          { name: 'id', type: 'Nat', primaryKey: true, autoIncrement: true, required: true },
          { name: 'title', type: 'String', required: true },
          { name: 'score', type: 'Nat', defaultValue: '0' }
        ],
        seedRows: [
          { id: 1, title: 'Sample Verified Record', score: 42 },
          { id: 2, title: 'Second Typed Entry', score: 95 }
        ],
        x,
        y
      };
    case 'data_query':
      return {
        id,
        category: 'data',
        kind: 'data_query',
        name: `query${count}`,
        itemName: `QueryRow${count}`,
        whereExpr: 'true',
        searchField: 'title',
        joinType: 'none',
        joinLocalKey: '',
        joinForeignKey: '',
        joinPrefix: '',
        sortBy: '',
        sortDir: 'desc',
        limit: 25,
        aggregateField: '',
        x,
        y
      };
    case 'effect':
      return {
        id,
        category: 'viewmodel',
        kind: 'effect',
        name: `Effect${count}`,
        effectKind: 'notify',
        payloadExpr: '"Action dispatched"',
        x,
        y
      };
    case 'subprogram':
      return {
        id,
        category: 'viewmodel',
        kind: 'subprogram',
        name: `SubModule${count}`,
        description: 'Composable verified sub-program',
        subGraph: {
          title: `SubModule${count}`,
          nodes: [
            { id: uid('st'), category: 'viewmodel', kind: 'state', name: 'value', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
            { id: uid('act'), category: 'viewmodel', kind: 'action', name: 'Step', expr: 'value = value + 1', x: 40, y: 190 },
            { id: uid('inv'), category: 'viewmodel', kind: 'invariant', name: 'nonNeg', expr: 'value >= 0', x: 320, y: 60 },
            { id: uid('vw'), category: 'view', kind: 'container', name: 'SubCard', tag: 'section', layout: 'col', styleVariant: 'bordered', x: 580, y: 60 },
            { id: uid('txt'), category: 'view', kind: 'text', name: 'SubValue', tag: 'badge', staticText: '0', prefixText: 'Sub Value: ', suffixText: '', x: 860, y: 40 },
            { id: uid('btn'), category: 'view', kind: 'button', name: 'StepBtn', label: '+ Step SubProgram', variant: 'secondary', x: 860, y: 190 }
          ],
          edges: []
        },
        x,
        y
      };
    case 'group':
      return {
        id,
        category: 'organization',
        kind: 'group',
        name: `Group ${count}`,
        width: 520,
        height: 360,
        color: '#3b82f6',
        collapsed: false,
        x,
        y
      };
    case 'reroute':
      return {
        id,
        category: 'organization',
        kind: 'reroute',
        name: `Dot${count}`,
        portType: 'AnyValue',
        x,
        y
      };
    case 'portal_out':
      return {
        id,
        category: 'organization',
        kind: 'portal_out',
        name: `Send${count}`,
        channel: `ch${count}`,
        leanType: 'Nat',
        x,
        y
      };
    case 'portal_in':
      return {
        id,
        category: 'organization',
        kind: 'portal_in',
        name: `Recv${count}`,
        channel: `ch${count}`,
        leanType: 'Nat',
        x,
        y
      };
    case 'app_preview':
      return {
        id,
        category: 'organization',
        kind: 'app_preview',
        name: `AppPreview${count}`,
        targetModuleId: '',
        targetModuleName: '',
        previewWidth: 320,
        previewHeight: 240,
        previewScale: 0.78,
        interactive: true,
        showChrome: true,
        x,
        y
      };
    case 'template_preview':
      return {
        id,
        category: 'organization',
        kind: 'template_preview',
        name: `TemplatePreview${count}`,
        templateId: '',
        templateName: '',
        simState: 'normal',
        previewWidth: 280,
        previewHeight: 168,
        showSlotSample: true,
        propOverrides: {},
        x,
        y
      };
    case 'module_ref':
      return {
        id,
        category: 'viewmodel',
        kind: 'module_ref',
        name: `Ref${count}`,
        targetModuleId: '',
        targetModuleName: 'UnlinkedModule',
        importedSymbol: 'count',
        leanType: 'Nat',
        x,
        y
      };
    case 'container':
      return { id, category: 'view', kind: 'container', name: `Container${count}`, tag: 'section', layout: 'col', styleVariant: 'card', x, y };
    case 'card':
      return {
        id,
        category: 'view',
        kind: 'card',
        name: `Card${count}`,
        title: `Verified Card ${count}`,
        subtitle: 'Formally styled surface',
        footerText: '',
        elevated: true,
        x,
        y
      };
    case 'modal':
      return {
        id,
        category: 'view',
        kind: 'modal',
        name: `Modal${count}`,
        title: `Dialog ${count}`,
        closable: true,
        x,
        y
      };
    case 'scroll':
      return {
        id,
        category: 'view',
        kind: 'scroll',
        name: `ScrollView${count}`,
        direction: 'vertical',
        maxHeightPx: 280,
        layout: 'col',
        showShadows: true,
        showScrollbar: 'thin',
        paddingPx: 8,
        bordered: true,
        x,
        y
      };
    case 'accordion':
      return {
        id,
        category: 'view',
        kind: 'accordion',
        name: `Accordion${count}`,
        summary: `Details Section ${count}`,
        defaultOpen: false,
        x,
        y
      };
    case 'stat':
      return {
        id,
        category: 'view',
        kind: 'stat',
        name: `Stat${count}`,
        label: `Metric ${count}`,
        unit: '',
        trend: 'up',
        staticValue: '0',
        x,
        y
      };
    case 'image':
      return {
        id,
        category: 'view',
        kind: 'image',
        name: `Image${count}`,
        src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 320 140%22%3E%3Crect width=%22320%22 height=%22140%22 fill=%22%230f172a%22/%3E%3Ctext x=%22160%22 y=%2276%22 fill=%22%2338bdf8%22 font-family=%22monospace%22 font-size=%2216%22 text-anchor=%22middle%22%3ELeanUI Verified Asset%3C/text%3E%3C/svg%3E',
        alt: `Verified illustration ${count}`,
        aspectRatio: '16/9',
        rounded: true,
        x,
        y
      };
    case 'slider':
      return {
        id,
        category: 'view',
        kind: 'slider',
        name: `Slider${count}`,
        label: `Level ${count}`,
        min: 0,
        max: 100,
        step: 1,
        unit: '%',
        x,
        y
      };
    case 'conditional':
      return { id, category: 'view', kind: 'conditional', name: `When${count}`, invert: false, x, y };
    case 'tabs':
      return { id, category: 'view', kind: 'tabs', name: `Tabs${count}`, tabs: ['Overview', 'Details'], x, y };
    case 'text':
      return { id, category: 'view', kind: 'text', name: `Text${count}`, tag: 'p', staticText: 'Hello Lean 4', prefixText: '', suffixText: '', x, y };
    case 'input':
      return { id, category: 'view', kind: 'input', name: `Input${count}`, inputType: 'text', label: `Field ${count}`, placeholder: 'Type here...', x, y };
    case 'textarea':
      return { id, category: 'view', kind: 'textarea', name: `Notes${count}`, label: `Notes ${count}`, placeholder: 'Enter details...', rows: 3, x, y };
    case 'select':
      return { id, category: 'view', kind: 'select', name: `Select${count}`, label: `Option ${count}`, options: ['Low', 'Medium', 'High'], x, y };
    case 'toggle':
      return { id, category: 'view', kind: 'toggle', name: `Toggle${count}`, label: `Enable feature ${count}`, x, y };
    case 'button':
      return { id, category: 'view', kind: 'button', name: `Button${count}`, label: `Click ${count}`, variant: 'primary', x, y };
    case 'progress':
      return { id, category: 'view', kind: 'progress', name: `Progress${count}`, label: `Progress ${count}`, max: 100, showPercent: true, variant: 'emerald', x, y };
    case 'alert':
      return { id, category: 'view', kind: 'alert', name: `Alert${count}`, title: 'Notice', staticText: 'Specification alert active', variant: 'info', x, y };
    case 'list':
      return { id, category: 'view', kind: 'list', name: `ListView${count}`, itemTemplate: '{title}', emptyText: 'No items yet', ordered: false, showRemoveButton: true, x, y };
    case 'table':
      return {
        id,
        category: 'view',
        kind: 'table',
        name: `TableView${count}`,
        columns: [
          { key: 'title', header: 'Item', align: 'left' },
          { key: 'done', header: 'Done', align: 'center' }
        ],
        striped: true,
        sortable: true,
        emptyText: 'No rows available',
        showRemoveButton: true,
        x,
        y
      };
    case 'navbar':
      return {
        id,
        category: 'view',
        kind: 'navbar',
        name: `Navbar${count}`,
        brand: `LeanUI App ${count}`,
        links: ['Home', 'Dashboard', 'Proofs'],
        sticky: false,
        x,
        y
      };
    case 'badge':
      return {
        id,
        category: 'view',
        kind: 'badge',
        name: `Badge${count}`,
        label: 'Verified',
        variant: 'success',
        x,
        y
      };
    case 'avatar':
      return {
        id,
        category: 'view',
        kind: 'avatar',
        name: `Avatar${count}`,
        src: '',
        initials: 'LU',
        alt: `User avatar ${count}`,
        sizePx: 36,
        x,
        y
      };
    case 'divider':
      return {
        id,
        category: 'view',
        kind: 'divider',
        name: `Divider${count}`,
        label: '',
        orientation: 'horizontal',
        x,
        y
      };
    case 'grid':
      return {
        id,
        category: 'view',
        kind: 'grid',
        name: `Grid${count}`,
        columns: 2,
        minColWidthPx: 160,
        gapPx: 12,
        x,
        y
      };
    case 'split_view':
      return {
        id,
        category: 'view',
        kind: 'split_view',
        name: `SplitView${count}`,
        orientation: 'horizontal',
        ratioPercent: 50,
        x,
        y
      };
    case 'drawer':
      return {
        id,
        category: 'view',
        kind: 'drawer',
        name: `Drawer${count}`,
        title: `Inspector Sheet ${count}`,
        side: 'right',
        sizePx: 300,
        closable: true,
        x,
        y
      };
    case 'nav_rail':
      return {
        id,
        category: 'view',
        kind: 'nav_rail',
        name: `NavRail${count}`,
        brand: 'LeanUI App',
        variant: 'sidebar',
        items: [
          { id: 'overview', label: 'Overview', icon: '◈', badge: 'Live' },
          { id: 'analytics', label: 'Analytics', icon: '📊', badge: '3' },
          { id: 'settings', label: 'Settings', icon: '⚙' }
        ],
        collapsible: true,
        defaultCollapsed: false,
        widthPx: 210,
        x,
        y
      };
    case 'command_bar':
      return {
        id,
        category: 'view',
        kind: 'command_bar',
        name: `CommandBar${count}`,
        title: 'Workspace',
        subtitle: 'Verified Shell',
        items: [
          { id: 'run', label: 'Run', icon: '▶', shortcut: 'F5', variant: 'primary' },
          { id: 'prove', label: 'Prove', icon: 'λ', shortcut: '⌘P', variant: 'default' },
          { id: 'reset', label: 'Reset', icon: '↺', variant: 'default' }
        ],
        showSearch: true,
        searchPlaceholder: 'Search commands or views…',
        sticky: true,
        x,
        y
      };
    case 'dock_layout':
      return {
        id,
        category: 'view',
        kind: 'dock_layout',
        name: `DockLayout${count}`,
        title: `Workspace Dock ${count}`,
        leftSizePx: 210,
        rightSizePx: 230,
        bottomSizePx: 120,
        showLeft: true,
        showRight: true,
        showBottom: true,
        resizable: true,
        minHeightPx: 360,
        x,
        y
      };
    case 'dock_pane':
      return {
        id,
        category: 'view',
        kind: 'dock_pane',
        name: `DockPane${count}`,
        title: `Panel ${count}`,
        zone: 'center',
        icon: '◫',
        closable: true,
        collapsible: true,
        floatable: true,
        x,
        y
      };
    case 'tab_view':
      return {
        id,
        category: 'view',
        kind: 'tab_view',
        name: `TabView${count}`,
        variant: 'underline',
        tabPosition: 'top',
        tabs: [
          { id: 'tab1', label: 'Overview', icon: '◈' },
          { id: 'tab2', label: 'Details', icon: '▤', badge: '2' },
          { id: 'tab3', label: 'Activity', icon: '⏱' }
        ],
        closable: false,
        addable: false,
        scrollable: true,
        x,
        y
      };
    case 'tab_page':
      return {
        id,
        category: 'view',
        kind: 'tab_page',
        name: `TabPage${count}`,
        title: `Page ${count}`,
        icon: '◇',
        closable: false,
        disabled: false,
        layout: 'col',
        x,
        y
      };
    case 'chart':
      return {
        id,
        category: 'view',
        kind: 'chart',
        name: `Chart${count}`,
        chartType: 'bar',
        title: `Metrics Chart ${count}`,
        labelField: 'title',
        valueField: 'score',
        accentHex: '#3b82f6',
        heightPx: 160,
        x,
        y
      };
    case 'stepper':
      return {
        id,
        category: 'view',
        kind: 'stepper',
        name: `Stepper${count}`,
        steps: ['Define Spec', 'Prove Theorems', 'Ship App'],
        orientation: 'horizontal',
        x,
        y
      };
    case 'breadcrumb':
      return {
        id,
        category: 'view',
        kind: 'breadcrumb',
        name: `Breadcrumb${count}`,
        items: ['Workspace', 'Module', 'View'],
        separator: '/',
        x,
        y
      };
    case 'chip_group':
      return {
        id,
        category: 'view',
        kind: 'chip_group',
        name: `Chips${count}`,
        label: `Filter ${count}`,
        options: ['All', 'Verified', 'Active'],
        x,
        y
      };
    case 'date_picker':
      return {
        id,
        category: 'view',
        kind: 'date_picker',
        name: `DatePicker${count}`,
        label: `Target Date ${count}`,
        mode: 'date',
        x,
        y
      };
    case 'color_picker':
      return {
        id,
        category: 'view',
        kind: 'color_picker',
        name: `ColorPicker${count}`,
        label: `Accent Brush ${count}`,
        presets: ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed'],
        showContrastBadge: true,
        x,
        y
      };
    case 'rating':
      return {
        id,
        category: 'view',
        kind: 'rating',
        name: `Rating${count}`,
        label: `Confidence ${count}`,
        maxStars: 5,
        readonly: false,
        x,
        y
      };
    case 'code_block':
      return {
        id,
        category: 'view',
        kind: 'code_block',
        name: `CodeView${count}`,
        title: `Lean 4 Proof Snippet ${count}`,
        language: 'lean4',
        staticCode: 'theorem id_nat (n : Nat) : n + 0 = n := by omega',
        showLineNumbers: true,
        x,
        y
      };
    case 'tree_view':
      return {
        id,
        category: 'view',
        kind: 'tree_view',
        name: `TreeView${count}`,
        title: `Hierarchy ${count}`,
        items: [
          { id: 'root', label: 'LeanUI Spec', badge: 'root' },
          { id: 'types', label: 'Types & Defs', parentId: 'root', badge: '2' },
          { id: 'proofs', label: 'Theorems', parentId: 'root', badge: 'QED' },
          { id: 'views', label: 'Templated Views', parentId: 'root', badge: 'UI' }
        ],
        x,
        y
      };
    case 'templated_control':
      return {
        id,
        category: 'view',
        kind: 'templated_control',
        name: `TemplatedCtrl${count}`,
        templateName: 'MetricCard',
        propValues: {
          title: `Templated Control ${count}`,
          badge: 'QED',
          subtitle: 'Styled by ResourceDictionary'
        },
        ariaLabel: `Templated Control ${count}`,
        x,
        y
      };
    case 'shape_2d':
      return {
        id,
        category: 'design',
        kind: 'shape_2d',
        name: `Shape2D${count}`,
        shapeKind: 'rounded_rect',
        xExpr: '70',
        yExpr: '60',
        widthExpr: '140',
        heightExpr: '92',
        radiusExpr: '18',
        rotationExpr: '0',
        fillHex: '#3b82f6',
        strokeHex: '#93c5fd',
        strokeWidth: 2,
        opacity: 0.92,
        textContent: `Shape ${count}`,
        sides: 6,
        x,
        y
      };
    case 'drawing_context':
      return {
        id,
        category: 'design',
        kind: 'drawing_context',
        name: `DrawingCtx${count}`,
        description: 'Low-level DrawingContext — edit commands as visual sub-program or wire DrawCmd nodes',
        clearBeforeDraw: false,
        commands: [
          { op: 'setGradient', xExpr: '0', yExpr: '0', x2Expr: '360', y2Expr: '220', color: '#1e3a8a', color2: '#7c3aed' },
          { op: 'roundRect', xExpr: '24', yExpr: '24', wExpr: '140', hExpr: '84', rExpr: '14', color: '#3b82f6', strokeColor: '#93c5fd', lineWidth: 2, alpha: 0.9 },
          { op: 'drawCircle', xExpr: '240', yExpr: '110', rExpr: '48', color: '#10b981', strokeColor: '#a7f3d0', lineWidth: 2.5 },
          { op: 'drawLine', xExpr: '30', yExpr: '168', x2Expr: '320', y2Expr: '168', strokeColor: '#f59e0b', lineWidth: 3 },
          { op: 'drawText', xExpr: '32', yExpr: '198', text: 'DrawingContext 2D API', color: '#f8fafc', font: '600 13px Inter, system-ui, sans-serif' }
        ],
        script: '',
        x,
        y
      };
    case 'draw_cmd_2d':
      return {
        id,
        category: 'design',
        kind: 'draw_cmd_2d',
        name: `DrawCmd${count}`,
        op: 'drawCircle',
        xExpr: '160',
        yExpr: '120',
        wExpr: '120',
        hExpr: '72',
        rExpr: '42',
        x2Expr: '280',
        y2Expr: '120',
        angleExpr: '0',
        startAngleExpr: '0',
        endAngleExpr: '270',
        sidesExpr: '6',
        color: '#38bdf8',
        color2: '#6366f1',
        strokeColor: '#bae6fd',
        lineWidth: 2.5,
        alpha: 0.95,
        text: 'DrawCmd',
        font: '600 13px Inter, system-ui, sans-serif',
        x,
        y
      };
    case 'draw_group_2d':
      return {
        id,
        category: 'design',
        kind: 'draw_group_2d',
        name: `DrawGroup${count}`,
        description: '2D Transform, Repeat Loop & Visual Drawing Sub-Program Group',
        translateXExpr: '220',
        translateYExpr: '130',
        rotateExpr: '0',
        scaleXExpr: '1',
        scaleYExpr: '1',
        alphaExpr: '1',
        clipEnabled: false,
        repeatCountExpr: '1',
        stepXExpr: '0',
        stepYExpr: '0',
        stepAngleExpr: '30',
        stepScaleExpr: '1',
        subGraph: {
          title: `DrawGroup${count} Sub-Program`,
          nodes: [
            {
              id: `${id}_cmd1`,
              category: 'design',
              kind: 'draw_cmd_2d',
              name: 'PetalArc',
              op: 'drawArc',
              xExpr: '0',
              yExpr: '0',
              rExpr: '46',
              startAngleExpr: '0',
              endAngleExpr: '180',
              strokeColor: '#38bdf8',
              lineWidth: 3,
              alpha: 0.9,
              x: 120,
              y: 100
            },
            {
              id: `${id}_cmd2`,
              category: 'design',
              kind: 'draw_cmd_2d',
              name: 'CenterDot',
              op: 'drawCircle',
              xExpr: '34',
              yExpr: '0',
              rExpr: '8',
              color: '#f472b6',
              strokeColor: '#fbcfe8',
              lineWidth: 1.5,
              alpha: 0.95,
              x: 420,
              y: 100
            }
          ],
          edges: [
            { id: `${id}_e1`, fromNode: `${id}_cmd1`, fromPort: 'next', toNode: `${id}_cmd2`, toPort: 'prev' }
          ]
        },
        x,
        y
      };
    case 'transform_3d':
      return {
        id,
        category: 'design',
        kind: 'transform_3d',
        name: `Transform3D${count}`,
        description: '3D Hierarchical Transform, Instanced Array & 3D Assembly Sub-Program',
        posXExpr: '0',
        posYExpr: '0',
        posZExpr: '0',
        rotXExpr: '0',
        rotYExpr: '0',
        rotZExpr: '0',
        scaleExpr: '1',
        repeatCountExpr: '1',
        stepPosXExpr: '0',
        stepPosYExpr: '0',
        stepPosZExpr: '0',
        stepRotYExpr: '45',
        stepScaleExpr: '1',
        x,
        y
      };
    case 'camera_3d':
      return {
        id,
        category: 'design',
        kind: 'camera_3d',
        name: `Camera3D${count}`,
        cameraMode: 'perspective',
        fovExpr: '45',
        eyeXExpr: '3.2',
        eyeYExpr: '2.1',
        eyeZExpr: '4.2',
        targetXExpr: '0',
        targetYExpr: '0',
        targetZExpr: '0',
        near: 0.1,
        far: 120,
        x,
        y
      };
    case 'material_3d':
      return {
        id,
        category: 'design',
        kind: 'material_3d',
        name: `Material3D${count}`,
        colorHex: '#38bdf8',
        secondaryColorHex: '#1e1b4b',
        metallic: 0.45,
        roughness: 0.25,
        emissiveHex: '#0c4a6e',
        opacity: 1,
        wireframe: false,
        doubleSided: false,
        pattern: 'checker',
        patternScale: 4,
        x,
        y
      };
    case 'canvas_2d':
      return {
        id,
        category: 'view',
        kind: 'canvas_2d',
        name: `Canvas2D${count}`,
        widthPx: 460,
        heightPx: 260,
        bgHex: '#0f172a',
        showGrid: true,
        gridStepPx: 24,
        interactiveDraw: true,
        brushColor: '#38bdf8',
        brushWidth: 3,
        activeTool: 'pen',
        zoom: 1,
        ariaLabel: `2D Drawing Canvas ${count}`,
        x,
        y
      };
    case 'model_3d':
      return {
        id,
        category: 'design',
        kind: 'model_3d',
        name: `Model3D${count}`,
        primitive: 'torus_knot',
        posXExpr: '0',
        posYExpr: '0',
        posZExpr: '0',
        rotXExpr: '15',
        rotYExpr: '30',
        rotZExpr: '0',
        scaleExpr: '1',
        segments: 28,
        objSource: '',
        gltfUrl: '',
        material: {
          colorHex: '#38bdf8',
          metallic: 0.35,
          roughness: 0.32,
          emissiveHex: '#0f172a',
          opacity: 1,
          wireframe: false,
          doubleSided: false
        },
        x,
        y
      };
    case 'light_3d':
      return {
        id,
        category: 'design',
        kind: 'light_3d',
        name: `Light3D${count}`,
        lightKind: 'directional',
        colorHex: '#fffbeb',
        intensity: 1.25,
        posX: 4,
        posY: 6,
        posZ: 5,
        castShadows: true,
        x,
        y
      };
    case 'viewport_3d':
      return {
        id,
        category: 'view',
        kind: 'viewport_3d',
        name: `Viewport3D${count}`,
        widthPx: 460,
        heightPx: 280,
        renderer: 'auto',
        bgHex: '#0b1120',
        cameraMode: 'perspective',
        fovDeg: 45,
        cameraDist: 4.5,
        cameraYawDeg: 35,
        cameraPitchDeg: 22,
        autoRotate: true,
        autoRotateSpeed: 24,
        enableOrbit: true,
        showGrid: true,
        showAxes: true,
        wireframe: false,
        shading: 'pbr',
        ambientLightHex: '#94a3b8',
        ambientIntensity: 0.35,
        keyLightPos: [4, 6, 5],
        keyLightHex: '#ffffff',
        ariaLabel: `WebGL 3D Viewport ${count}`,
        x,
        y
      };
    case 'doc_section':
      return {
        id,
        category: 'design',
        kind: 'doc_section',
        name: `Section${count}`,
        heading: `Section ${count}: Overview`,
        headingLevel: 2,
        bodyMarkdown: 'Write **rich formatted** body text with *italics*, `inline code`, and reactive `{state}` tokens.',
        align: 'left',
        pageBreakBefore: false,
        columns: 1,
        x,
        y
      };
    case 'doc_paragraph':
      return {
        id,
        category: 'design',
        kind: 'doc_paragraph',
        name: `Paragraph${count}`,
        blockKind: 'paragraph',
        text: 'Composable rich text paragraph supporting **bold**, *italic*, <u>underline</u>, and live state bindings.',
        align: 'left',
        bold: false,
        italic: false,
        underline: false,
        codeLang: 'lean4',
        calloutTitle: 'Note',
        calloutVariant: 'info',
        x,
        y
      };
    case 'doc_table':
      return {
        id,
        category: 'design',
        kind: 'doc_table',
        name: `DocTable${count}`,
        caption: `Table ${count}: Key Metrics`,
        headers: ['Item', 'Category', 'Status'],
        staticRows: [
          ['Formal Spec', 'Verification', 'Proved'],
          ['Rich Document', 'Publishing', 'Ready']
        ],
        striped: true,
        bordered: true,
        x,
        y
      };
    case 'doc_callout':
      return {
        id,
        category: 'design',
        kind: 'doc_callout',
        name: `Callout${count}`,
        calloutKind: 'tip',
        title: `Executive Highlight ${count}`,
        body: 'All document sections, tables, and callouts export cleanly to **HTML**, **Markdown**, **Word (.doc)**, **JSON AST**, and **Print/PDF**.',
        citeOrCaption: 'LeanUI Publishing Engine',
        accentHex: '#10b981',
        x,
        y
      };
    case 'doc_inline':
      return {
        id,
        category: 'design',
        kind: 'doc_inline',
        name: `InlineRun${count}`,
        inlineKind: 'text',
        text: `Highlighted inline span ${count}`,
        bold: true,
        colorHex: '#0ea5e9',
        x,
        y
      };
    case 'doc_list_item':
      return {
        id,
        category: 'design',
        kind: 'doc_list_item',
        name: `ListItem${count}`,
        text: `Deliverable item ${count}`,
        checked: false,
        indentLevel: 0,
        x,
        y
      };
    case 'doc_table_row':
      return {
        id,
        category: 'design',
        kind: 'doc_table_row',
        name: `TableRow${count}`,
        isHeader: false,
        cells: [`Component ${count}`, 'Verified', '100%'],
        x,
        y
      };
    case 'doc_fragment':
      return {
        id,
        category: 'design',
        kind: 'doc_fragment',
        name: `DocFragment${count}`,
        fragmentName: `DocFragment${count}`,
        description: 'Reusable Rich Text Document Sub-Program (double-click to edit)',
        columns: 1,
        pageBreakBefore: false,
        conditionExpr: '',
        subGraph: {
          title: `DocFragment${count} Sub-Program`,
          nodes: [
            {
              id: `${id}_sec`,
              category: 'design',
              kind: 'doc_section',
              name: `FragmentSection${count}`,
              heading: `Reusable Fragment ${count}`,
              headingLevel: 2,
              bodyMarkdown: 'Composed inside a reusable **DocFragment** visual sub-program.',
              align: 'left',
              columns: 1,
              x: 80,
              y: 80
            },
            {
              id: `${id}_p`,
              category: 'design',
              kind: 'doc_paragraph',
              name: `FragmentBody${count}`,
              blockKind: 'paragraph',
              text: 'Edit this sub-program once to reuse across any section or document.',
              align: 'left',
              x: 400,
              y: 80
            }
          ],
          edges: []
        },
        x,
        y
      };
    case 'doc_style':
      return {
        id,
        category: 'design',
        kind: 'doc_style',
        name: `DocStyle${count}`,
        pageSize: 'a4',
        docTheme: 'executive',
        fontFamily: 'Georgia, Cambria, serif',
        baseFontSizePx: 14,
        lineHeight: 1.65,
        accentHex: '#2563eb',
        headerText: 'CONFIDENTIAL SPECIFICATION',
        footerText: 'Generated with LeanUI Studio',
        showPageNumbers: true,
        x,
        y
      };
    case 'rich_document':
      return {
        id,
        category: 'view',
        kind: 'rich_document',
        name: `RichDoc${count}`,
        title: `Technical Specification ${count}`,
        subtitle: 'Composable Rich Text Document built from common primitives',
        author: 'LeanUI Studio',
        pageSize: 'fluid',
        docTheme: 'editorial',
        editable: true,
        showToolbar: true,
        showOutline: true,
        showWordCount: true,
        showExportBar: true,
        markdownSource: '',
        blocks: [],
        ariaLabel: `Rich Text Document ${count}`,
        x,
        y
      };
    case 'audio_clip':
      return {
        id,
        category: 'design',
        kind: 'audio_clip',
        name: `AudioClip${count}`,
        sourceKind: 'synth_chord',
        sampleRate: 22050,
        durationSec: 2.0,
        freqHzExpr: '220',
        gainDb: 0,
        loop: false,
        trimStartSec: 0,
        trimEndSec: 2.0,
        x,
        y
      };
    case 'audio_dsp':
      return {
        id,
        category: 'design',
        kind: 'audio_dsp',
        name: `AudioDsp${count}`,
        dspKind: 'lowpass',
        param1Expr: '1600',
        param2Expr: '0.8',
        mixExpr: '1',
        bypass: false,
        x,
        y
      };
    case 'audio_editor':
      return {
        id,
        category: 'view',
        kind: 'audio_editor',
        name: `AudioEditor${count}`,
        title: `Audio DSP Editor ${count}`,
        sampleRate: 22050,
        showWaveform: true,
        showSpectrum: true,
        showMeters: true,
        allowImport: true,
        allowExport: true,
        lazyLoad: false,
        ariaLabel: `Interactive Audio DSP Editor ${count}`,
        x,
        y
      };
    case 'video_clip':
      return {
        id,
        category: 'design',
        kind: 'video_clip',
        name: `VideoClip${count}`,
        sourceKind: 'plasma_wave',
        widthPx: 320,
        heightPx: 180,
        fps: 24,
        frameCount: 48,
        inFrame: 0,
        outFrame: 47,
        x,
        y
      };
    case 'video_dsp':
      return {
        id,
        category: 'design',
        kind: 'video_dsp',
        name: `VideoDsp${count}`,
        dspKind: 'lut_grade',
        amountExpr: '0.75',
        param2Expr: '0',
        keyHex: '#10eb10',
        lutPreset: 'cinema',
        bypass: false,
        x,
        y
      };
    case 'video_editor':
      return {
        id,
        category: 'view',
        kind: 'video_editor',
        name: `VideoEditor${count}`,
        title: `Frame-by-Frame Video Editor ${count}`,
        widthPx: 360,
        heightPx: 202,
        fps: 24,
        showFilmstrip: true,
        showHistogram: true,
        allowFramePaint: true,
        allowImport: true,
        allowExport: true,
        lazyLoad: false,
        ariaLabel: `Frame-by-Frame Video DSP Editor ${count}`,
        x,
        y
      };
    case 'ribbon':
      return {
        id,
        category: 'view',
        kind: 'ribbon',
        name: `OfficeRibbon${count}`,
        appTitle: 'LeanUI Office',
        documentTitle: 'Document1.docx',
        accentHex: '#185abd',
        theme: 'office_light',
        layoutMode: 'classic',
        collapsible: true,
        collapsed: false,
        showQat: true,
        qatPosition: 'above',
        showSearch: true,
        searchPlaceholder: 'Tell me what you want to do…',
        showFileBackstage: true,
        fileLabel: 'File',
        backstageItems: [
          { id: 'new', label: 'New', icon: '📄', description: 'Create a blank or templated document' },
          { id: 'open', label: 'Open', icon: '📂', description: 'Open a saved workspace' },
          { id: 'save', label: 'Save', icon: '💾', description: 'Save current document state' },
          { id: 'export', label: 'Export', icon: '📤', description: 'Export to HTML, PDF, or Markdown' },
          { id: 'print', label: 'Print', icon: '🖨', description: 'Preview and print document' }
        ],
        showKeyTips: false,
        activeTabId: 'home',
        ariaLabel: `Office Ribbon ${count}`,
        x,
        y
      };
    case 'ribbon_tab':
      return {
        id,
        category: 'design',
        kind: 'ribbon_tab',
        name: `RibbonTab${count}`,
        tabId: `tab_${count}`,
        label: count === 1 ? 'Home' : `Tab ${count}`,
        keyTip: count === 1 ? 'H' : `T${count}`,
        order: count,
        x,
        y
      };
    case 'ribbon_group':
      return {
        id,
        category: 'design',
        kind: 'ribbon_group',
        name: `RibbonGroup${count}`,
        groupId: `grp_${count}`,
        label: count === 1 ? 'Clipboard' : `Group ${count}`,
        showDialogLauncher: true,
        collapsePriority: count,
        x,
        y
      };
    case 'ribbon_button':
      return {
        id,
        category: 'design',
        kind: 'ribbon_button',
        name: `RibbonBtn${count}`,
        commandId: `cmd_${count}`,
        label: count === 1 ? 'Paste' : `Command ${count}`,
        icon: count === 1 ? '📋' : '⚡',
        buttonKind: 'push',
        size: 'large',
        keyTip: count === 1 ? 'V' : `C${count}`,
        shortcut: count === 1 ? 'Ctrl+V' : undefined,
        screenTipTitle: count === 1 ? 'Paste' : `Command ${count}`,
        screenTipBody: 'Execute bound ViewModel command.',
        pinToQat: false,
        x,
        y
      };
    case 'ribbon_gallery':
      return {
        id,
        category: 'design',
        kind: 'ribbon_gallery',
        name: `RibbonGallery${count}`,
        galleryId: `gal_${count}`,
        title: 'Styles',
        columns: 3,
        itemWidthPx: 82,
        allowExpandPopover: true,
        items: [
          { id: 'Normal', label: 'Normal', category: 'Text', previewText: 'AaBbCc', previewBgHex: '#ffffff', previewFgHex: '#0f172a', previewFontWeight: 'normal', previewFontSizePx: 13 },
          { id: 'Heading 1', label: 'Heading 1', category: 'Headings', previewText: 'AaBbCc', previewBgHex: '#eff6ff', previewFgHex: '#185abd', previewFontWeight: '700', previewFontSizePx: 15 },
          { id: 'Quote', label: 'Quote', category: 'Editorial', previewText: 'AaBbCc', previewBgHex: '#f8fafc', previewFgHex: '#475569', previewFontWeight: '600', previewFontSizePx: 12 }
        ],
        x,
        y
      };
    case 'report_document':
      return {
        id,
        category: 'view',
        kind: 'report_document',
        name: `ReportDoc${count}`,
        title: `Executive Analytics Report ${count}`,
        subtitle: 'Data-driven banded report with live aggregations, charts & PDF/Office export',
        author: 'LeanUI Reporting Engine',
        pageSize: 'a4',
        orientation: 'portrait',
        themeHex: '#2563eb',
        groupByField: '',
        sortByField: '',
        sortDir: 'asc',
        pageRowLimit: 25,
        showExportBar: true,
        showGroupControls: true,
        showSummaryBar: true,
        headerText: 'CONFIDENTIAL ANALYTICS',
        footerText: 'Generated by LeanUI Studio',
        ariaLabel: `Executive Report ${count}`,
        x,
        y
      };
    case 'report_band':
      return {
        id,
        category: 'design',
        kind: 'report_band',
        name: `ReportBand${count}`,
        bandKind: 'detail',
        title: `Detail Band ${count}`,
        columns: 1,
        pageBreakAfter: false,
        repeatPerRow: true,
        accentHex: '#f59e0b',
        x,
        y
      };
    case 'report_field':
      return {
        id,
        category: 'design',
        kind: 'report_field',
        name: `ReportField${count}`,
        fieldKind: 'column',
        label: `Revenue`,
        fieldName: 'revenue',
        expr: '',
        aggregateFn: 'sum',
        format: 'currency',
        currencySymbol: '$',
        decimals: 0,
        align: 'right',
        accentHex: '#0ea5e9',
        x,
        y
      };
    case 'report_chart':
      return {
        id,
        category: 'design',
        kind: 'report_chart',
        name: `ReportChart${count}`,
        chartKind: 'bar',
        title: `Regional Performance ${count}`,
        labelField: 'region',
        valueField: 'revenue',
        paletteHex: '#2563eb,#10b981,#f59e0b,#8b5cf6,#ec4899',
        showLegend: true,
        showValues: true,
        widthPx: 460,
        heightPx: 210,
        x,
        y
      };
    case 'form_builder':
      return {
        id,
        category: 'view',
        kind: 'form_builder',
        name: `FormBuilder${count}`,
        title: `Enterprise Intake Form ${count}`,
        subtitle: 'Data-driven provable multi-step form with live validation & PDF/Word export',
        layoutMode: 'wizard_steps',
        submitLabel: 'Submit Verified Form',
        resetLabel: 'Reset',
        showProgressBar: true,
        showValidationSummary: true,
        allowPdfExport: true,
        allowDocxExport: true,
        ariaLabel: `Enterprise Form ${count}`,
        x,
        y
      };
    case 'form_section':
      return {
        id,
        category: 'design',
        kind: 'form_section',
        name: `FormSection${count}`,
        title: `Step ${count} · Organization Details`,
        subtitle: 'Complete all required fields to proceed',
        stepOrder: count,
        columns: 2,
        collapsible: false,
        x,
        y
      };
    case 'form_field':
      return {
        id,
        category: 'design',
        kind: 'form_field',
        name: `FormField${count}`,
        fieldType: 'text',
        fieldKey: `field_${count}`,
        label: `Field ${count}`,
        placeholder: 'Enter value...',
        defaultValue: '',
        required: true,
        colSpan: 1,
        validationMessage: 'This field is required',
        x,
        y
      };
    case 'office_document':
      return {
        id,
        category: 'view',
        kind: 'office_document',
        name: `OfficeDoc${count}`,
        officeFormat: 'all',
        title: `Executive Office Package ${count}`,
        subject: 'Unified Word (.docx), Excel (.xlsx), PowerPoint (.pptx) & Vector PDF',
        author: 'LeanUI Office Suite',
        company: 'LeanUI Corp',
        pageSize: 'a4',
        orientation: 'portrait',
        themeHex: '#185abd',
        showExportBar: true,
        showOutline: true,
        showPackageInspector: true,
        ariaLabel: `Office Suite Document ${count}`,
        x,
        y
      };
    case 'office_sheet':
      return {
        id,
        category: 'design',
        kind: 'office_sheet',
        name: `OfficeSheet${count}`,
        sheetName: `Summary${count}`,
        freezeHeaderRow: true,
        autoFilter: true,
        columns: [
          { header: 'Region', key: 'region', width: 18, format: 'text' },
          { header: 'Units', key: 'units', width: 12, format: 'number' },
          { header: 'Revenue', key: 'revenue', width: 16, format: 'currency' }
        ],
        staticRows: [
          ['North America', '120', '48000'],
          ['Europe', '95', '38000'],
          ['Asia Pacific', '80', '32000']
        ],
        formulaRows: [{ label: 'Total', formulas: ['Total', '=SUM(B2:B4)', '=SUM(C2:C4)'] }],
        accentHex: '#16a34a',
        x,
        y
      };
    case 'office_slide':
      return {
        id,
        category: 'design',
        kind: 'office_slide',
        name: `OfficeSlide${count}`,
        slideLayout: 'title_content',
        title: `Slide ${count} · Executive Highlights`,
        subtitle: 'Data-driven presentation slide built from LeanUI node graphs',
        bullets: [
          'Real-time data binding from Collections, SQL & ViewModel state',
          'Exports directly to Microsoft PowerPoint (.pptx) & Vector PDF'
        ],
        speakerNotes: 'Highlight formal verification and live data lineage.',
        bgHex: '#ffffff',
        accentHex: '#ea580c',
        transition: 'fade',
        x,
        y
      };
    case 'office_section':
      return {
        id,
        category: 'design',
        kind: 'office_section',
        name: `OfficeSection${count}`,
        heading: `Section ${count} · Executive Narrative`,
        headingLevel: 1,
        bodyMarkdown: 'Author Word (`.docx`) and PDF sections visually with headers, footers, watermarks, and conditional clauses.',
        headerText: 'EXECUTIVE BRIEFING',
        footerText: 'LeanUI Office OpenXML Publisher',
        columns: 1,
        pageBreakBefore: false,
        x,
        y
      };
    case 'math_const':
      return {
        id,
        category: 'viewmodel',
        kind: 'math_const',
        name: `Const${count}`,
        constKind: 'literal',
        valueX: 9.81,
        unit: 'm/s²',
        description: 'Atomic scalar or vector math constant',
        x,
        y
      };
    case 'math_op':
      return {
        id,
        category: 'viewmodel',
        kind: 'math_op',
        name: `MathOp${count}`,
        op: 'mul',
        aExpr: '10',
        bExpr: '2',
        description: 'Atomic pure math/vector operator',
        x,
        y
      };
    case 'physics_force':
      return {
        id,
        category: 'design',
        kind: 'physics_force',
        name: `Force${count}`,
        forceKind: 'gravity',
        fxExpr: '0',
        fyExpr: '980',
        stiffness: 18,
        damping: 0.98,
        anchorX: 260,
        anchorY: 60,
        accentHex: '#ef4444',
        x,
        y
      };
    case 'physics_body':
      return {
        id,
        category: 'design',
        kind: 'physics_body',
        name: `Body${count}`,
        bodyShape: 'circle',
        isStatic: false,
        mass: 2,
        restitution: 0.82,
        friction: 0.08,
        radiusPx: 22,
        widthPx: 48,
        heightPx: 48,
        initXExpr: '160',
        initYExpr: '90',
        initVxExpr: '140',
        initVyExpr: '-60',
        fillHex: '#f97316',
        label: `Orb ${count}`,
        x,
        y
      };
    case 'physics_world':
      return {
        id,
        category: 'view',
        kind: 'physics_world',
        name: `PhysicsWorld${count}`,
        title: `2D Physics World ${count}`,
        widthPx: 540,
        heightPx: 320,
        gravityY: 640,
        timeStepMs: 16,
        damping: 0.995,
        showVectors: true,
        showGrid: true,
        showTelemetry: true,
        bgHex: '#0f172a',
        autoPlay: true,
        ariaLabel: `Interactive 2D Physics Simulation ${count}`,
        x,
        y
      };
    case 'mesh_vertex_3d':
      return {
        id,
        category: 'design',
        kind: 'mesh_vertex_3d',
        name: `Vertex3D${count}`,
        primKind: 'triangle',
        xExpr: '0',
        yExpr: '1',
        zExpr: '0',
        u: 0.5,
        v: 0.5,
        colorHex: '#38bdf8',
        indicesCsv: '0,1,2',
        x,
        y
      };
    case 'shader_op_3d':
      return {
        id,
        category: 'design',
        kind: 'shader_op_3d',
        name: `ShaderOp${count}`,
        shaderOp: 'fresnel',
        colorAHex: '#38bdf8',
        colorBHex: '#a855f7',
        scaleExpr: '4',
        speedExpr: '1',
        intensityExpr: '1',
        x,
        y
      };
    case 'audio_osc':
      return {
        id,
        category: 'design',
        kind: 'audio_osc',
        name: `Osc${count}`,
        oscKind: 'sine',
        freqExpr: '440',
        gainExpr: '0.5',
        detuneCents: 0,
        attackMs: 12,
        releaseMs: 180,
        x,
        y
      };
    case 'video_pixel_op':
      return {
        id,
        category: 'design',
        kind: 'video_pixel_op',
        name: `PixelOp${count}`,
        pixelOp: 'channel_gain',
        rExpr: '1.1',
        gExpr: '1.0',
        bExpr: '0.95',
        strengthExpr: '0.8',
        blendHex: '#0ea5e9',
        x,
        y
      };
    case 'ribbon_command':
      return {
        id,
        category: 'design',
        kind: 'ribbon_command',
        name: `RibbonCmd${count}`,
        role: 'menu_item',
        commandId: `cmd_${count}`,
        label: `Command ${count}`,
        icon: '⚡',
        shortcut: 'Ctrl+K',
        actionExpr: '',
        enabledExpr: 'true',
        x,
        y
      };
    case 'office_cell':
      return {
        id,
        category: 'design',
        kind: 'office_cell',
        name: `Cell${count}`,
        cellRef: `B${count + 1}`,
        valueExpr: '12500',
        formulaExpr: '',
        numFormat: 'currency',
        bold: false,
        fillHex: '#f0fdf4',
        x,
        y
      };
    case 'office_run':
      return {
        id,
        category: 'design',
        kind: 'office_run',
        name: `OfficeRun${count}`,
        text: `Styled document run ${count}`,
        bold: true,
        italic: false,
        underline: false,
        fontSizePt: 12,
        colorHex: '#185abd',
        x,
        y
      };
    case 'form_rule':
      return {
        id,
        category: 'design',
        kind: 'form_rule',
        name: `FormRule${count}`,
        ruleKind: 'range',
        targetFieldKey: 'seats',
        expr: 'seats >= 1 && seats <= 500',
        errorMessage: 'Value must remain within verified range [1..500]',
        minBound: 1,
        maxBound: 500,
        x,
        y
      };
    case 'ui_atom':
      return {
        id,
        category: 'view',
        kind: 'ui_atom',
        name: `UiAtom${count}`,
        atomKind: 'box',
        text: `Atomic UI Primitive ${count}`,
        gapPx: 8,
        paddingPx: 10,
        bgHex: '#1e293b',
        fgHex: '#f8fafc',
        radiusPx: 8,
        ariaLabel: `Atomic UI Box ${count}`,
        x,
        y
      };
    case 'schema_field':
      return {
        id,
        category: 'data',
        kind: 'schema_field',
        name: `Field${count}`,
        fieldName: count === 1 ? 'id' : `field_${count}`,
        fieldType: count === 1 ? 'Nat' : 'String',
        primaryKey: count === 1,
        autoIncrement: count === 1,
        nullable: false,
        unique: count === 1,
        indexed: count === 1,
        x,
        y
      };
    case 'schema_relation':
      return {
        id,
        category: 'data',
        kind: 'schema_relation',
        name: `Relation${count}`,
        relationKind: 'many_to_one',
        sourceField: 'customer_id',
        targetTable: 'Customers',
        targetField: 'id',
        onDelete: 'cascade',
        description: 'Visual relational Foreign Key or document reference',
        x,
        y
      };
    case 'schema_index':
      return {
        id,
        category: 'data',
        kind: 'schema_index',
        name: `Index${count}`,
        indexKind: 'unique',
        indexName: `idx_unique_${count}`,
        fieldsCsv: 'email',
        x,
        y
      };
    case 'data_seed':
      return {
        id,
        category: 'data',
        kind: 'data_seed',
        name: `SeedData${count}`,
        generatorPattern: 'static',
        virtualCount: 3,
        rows: [
          { id: 1, name: 'Ada Lovelace', status: 'active' },
          { id: 2, name: 'Alan Turing', status: 'active' }
        ],
        x,
        y
      };
    case 'data_schema':
      return {
        id,
        category: 'data',
        kind: 'data_schema',
        name: `Schema${count}`,
        schemaModel: 'relational',
        tableName: `Entity${count}`,
        namespace: 'public',
        description: 'Visual relational table or document collection schema (double-click ↗ to edit fields)',
        x,
        y
      };
    case 'custom_datasource':
      return {
        id,
        category: 'data',
        kind: 'custom_datasource',
        name: `CustomDataSource${count}`,
        driverKind: 'virtual_memory',
        executionMode: 'virtual',
        adapterId: 'virtual_memory',
        databaseName: `LeanAppDB${count}`,
        connectionUri: 'virtual://LeanAppDB',
        autoInit: true,
        description: 'Extensible custom data source (Virtual / Local Browser / SQL / Document DB)',
        x,
        y
      };
    case 'data_migration':
      return {
        id,
        category: 'data',
        kind: 'data_migration',
        name: `InitMigration${count}`,
        version: `00${count}_init_schema`,
        targetDialect: 'postgres',
        includeSeedData: true,
        dropIfExists: false,
        x,
        y
      };
    case 'db_workbench':
      return {
        id,
        category: 'view',
        kind: 'db_workbench',
        name: `DbWorkbench${count}`,
        title: `Visual Database & Data Source Workbench ${count}`,
        subtitle: 'Live Virtual/Local CRUD, Visual ERD, Build & Init DB Scripts & Pluggable Drivers',
        defaultTab: 'tables',
        allowCrud: true,
        showDocumentJson: true,
        allowExportScript: true,
        accentHex: '#0f766e',
        ariaLabel: `Database Workbench ${count}`,
        x,
        y
      };
    case 'fsm_state_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'fsm_state_atom',
        name: `FsmAtom${count}`,
        stateKey: count === 1 ? 'idle' : `state_${count}`,
        eventName: 'NEXT',
        targetState: count === 1 ? 'active' : 'done',
        guardExpr: 'true',
        isInitial: count === 1,
        isTerminal: false,
        x,
        y
      };
    case 'query_op_atom':
      return {
        id,
        category: 'data',
        kind: 'query_op_atom',
        name: `QueryOp${count}`,
        opKind: 'filter',
        fieldExpr: 'status',
        conditionExpr: 'true',
        direction: 'asc',
        limitCount: 50,
        x,
        y
      };
    case 'style_prop_atom':
      return {
        id,
        category: 'design',
        kind: 'style_prop_atom',
        name: `StyleProp${count}`,
        propKind: 'bg',
        propKey: 'background',
        propValue: '#0f172a',
        x,
        y
      };
    case 'ui_event_atom':
      return {
        id,
        category: 'design',
        kind: 'ui_event_atom',
        name: `UiEvent${count}`,
        eventKind: 'click',
        targetPort: 'onClick',
        handlerExpr: 'dispatch(action)',
        ariaRole: 'button',
        x,
        y
      };
    case 'chart_series_atom':
      return {
        id,
        category: 'design',
        kind: 'chart_series_atom',
        name: `ChartMark${count}`,
        markKind: 'bar_mark',
        seriesKey: 'value',
        valueExpr: 'row.value',
        colorHex: '#38bdf8',
        x,
        y
      };
    case 'lean_axiom_atom':
      return {
        id,
        category: 'lean',
        kind: 'lean_axiom_atom',
        name: `LeanAtom${count}`,
        atomKind: 'tactic_step',
        symbolName: `step_${count}`,
        leanExpr: 'by omega',
        tacticHint: 'omega',
        x,
        y
      };
    case 'audio_sample_atom':
      return {
        id,
        category: 'design',
        kind: 'audio_sample_atom',
        name: `AudioAtom${count}`,
        atomKind: 'pcm_frame',
        sampleRateHz: 48000,
        paramExpr: '1.0',
        gainDb: 0,
        x,
        y
      };
    case 'video_frame_atom':
      return {
        id,
        category: 'design',
        kind: 'video_frame_atom',
        name: `VideoAtom${count}`,
        atomKind: 'keyframe',
        frameIndex: 0,
        opacityExpr: '1.0',
        blendMode: 'normal',
        x,
        y
      };
    case 'dcs_tag_atom':
      return {
        id,
        category: 'data',
        kind: 'dcs_tag_atom',
        name: `DcsTag${count}`,
        tagId: `TI-${100 + count}`,
        ioKind: 'AI',
        unit: '°C',
        engMin: 0,
        engMax: 200,
        initValue: 65,
        filterTauSec: 0.4,
        deadband: 0.1,
        quality: 'GOOD',
        simNoiseAmp: 0.15,
        x,
        y
      };
    case 'dcs_signal_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'dcs_signal_atom',
        name: `DcsSignal${count}`,
        opKind: 'first_order_lag',
        gain: 1.0,
        tauSec: 2.0,
        leadSec: 0.5,
        deadTimeSec: 0,
        minLimit: 0,
        maxLimit: 100,
        rateLimitPerSec: 25,
        bias: 0,
        freqHz: 0.1,
        x,
        y
      };
    case 'dcs_interlock_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'dcs_interlock_atom',
        name: `DcsInterlock${count}`,
        logicKind: 'voting_2oo3',
        interlockId: `SIS-${900 + count}`,
        expr: 'pv > 155',
        delaySec: 0.5,
        safeOutput: 0,
        silLevel: 'SIL2',
        bypassed: false,
        x,
        y
      };
    case 'dcs_alarm_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'dcs_alarm_atom',
        name: `DcsAlarm${count}`,
        alarmId: `ALM-${100 + count}`,
        tagRef: 'TIC-101',
        condition: 'HIHI',
        limitValue: 145,
        deadband: 1.5,
        onDelaySec: 0,
        priority: 'CRITICAL',
        message: 'Reactor high-high temperature limit exceeded',
        ackRequired: true,
        x,
        y
      };
    case 'dcs_mimic_atom':
      return {
        id,
        category: 'design',
        kind: 'dcs_mimic_atom',
        name: `MimicSym${count}`,
        symbolKind: 'reactor_cstr',
        tagRef: 'TIC-101',
        label: `R-${100 + count}`,
        px: 160 + (count - 1) * 140,
        py: 120,
        scale: 1,
        accentHex: '#38bdf8',
        flowDirection: 'right',
        x,
        y
      };
    case 'dcs_pid_controller':
      return {
        id,
        category: 'viewmodel',
        kind: 'dcs_pid_controller',
        name: `PidCtrl${count}`,
        controllerTag: `TIC-${100 + count}`,
        mode: 'AUTO',
        actionDir: 'reverse',
        kp: 1.8,
        tiSec: 12,
        tdSec: 1.5,
        sp: 95,
        mvManual: 45,
        mvMin: 0,
        mvMax: 100,
        derivOnPv: true,
        derivFilterN: 8,
        trackingGain: 0.5,
        ffGain: 0,
        unit: '°C',
        x,
        y
      };
    case 'dcs_process_plant':
      return {
        id,
        category: 'viewmodel',
        kind: 'dcs_process_plant',
        name: `PlantModel${count}`,
        plantTag: `PLANT-${100 + count}`,
        modelKind: 'cstr_reactor',
        processGain: 1.4,
        tauSec: 8,
        deadTimeSec: 1.0,
        ambientPv: 25,
        disturbanceLoad: 0,
        pvMin: 0,
        pvMax: 200,
        unit: '°C',
        x,
        y
      };
    case 'dcs_control_loop':
      return {
        id,
        category: 'viewmodel',
        kind: 'dcs_control_loop',
        name: `ControlLoop${count}`,
        loopTag: `TIC-${100 + count}`,
        title: `Reactor Temperature Loop ${count}`,
        topology: 'closed_auto',
        scanRateMs: 100,
        x,
        y
      };
    case 'dcs_historian':
      return {
        id,
        category: 'data',
        kind: 'dcs_historian',
        name: `Historian${count}`,
        historianName: `PLANT_HIST_${count}`,
        sampleRateMs: 250,
        retentionPoints: 1200,
        compressionDev: 0.25,
        enableSdtCompression: true,
        trackedTagsCsv: 'TIC-101,FIC-102,LIC-201,PIC-301',
        x,
        y
      };
    case 'dcs_mimic_screen':
      return {
        id,
        category: 'design',
        kind: 'dcs_mimic_screen',
        name: `MimicScreen${count}`,
        mimicId: `MIMIC-L${count}`,
        title: `L${count} Plant Area Mimic`,
        areaName: 'Area 100 · Process Unit',
        level: count === 1 ? 'L1_Overview' : 'L2_Area',
        bgStyle: 'isa101_gray',
        x,
        y
      };
    case 'hmi_dcs_console':
      return {
        id,
        category: 'view',
        kind: 'hmi_dcs_console',
        name: `HmiDcsConsole${count}`,
        title: `DCS Operator Workstation ${count}`,
        plantName: 'Unit 100 · Continuous Chemical Plant',
        defaultTab: 'mimics',
        defaultOpMode: 'NORMAL_AUTO',
        hmiTheme: 'isa101_gray',
        scanRateMs: 100,
        showAlarmBanner: true,
        allowFaceplateControl: true,
        allowModeSwitch: true,
        accentHex: '#0ea5e9',
        ariaLabel: `DCS HMI Workstation ${count}`,
        x,
        y
      };
    case 'hmi_trend_historian':
      return {
        id,
        category: 'view',
        kind: 'hmi_trend_historian',
        name: `HmiTrend${count}`,
        title: `Multi-Pen Process Trend & Historian ${count}`,
        timeWindowSec: 120,
        showGrid: true,
        showStatsTable: true,
        showSdtCompression: true,
        allowExportCsv: true,
        accentHex: '#0284c7',
        ariaLabel: `Process Trend Historian ${count}`,
        x,
        y
      };
    case 'shader_uniform_atom':
      return {
        id,
        category: 'data',
        kind: 'shader_uniform_atom',
        name: `Uniform${count}`,
        uniformName: `u_param_${count}`,
        wgslType: 'f32',
        groupIndex: 0,
        bindingIndex: count % 8,
        defaultValue: '1.0',
        bindExpr: '',
        description: 'WGSL @group/@binding uniform',
        x,
        y
      };
    case 'shader_expr_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'shader_expr_atom',
        name: `WgslOp${count}`,
        opKind: 'mix',
        outputVar: `v_op_${count}`,
        wgslType: 'vec3<f32>',
        argA: 'colorA',
        argB: 'colorB',
        argC: '0.5',
        x,
        y
      };
    case 'shader_vertex_attr_atom':
      return {
        id,
        category: 'design',
        kind: 'shader_vertex_attr_atom',
        name: `VertexAttr${count}`,
        attrName: count === 1 ? 'position' : `attr_${count}`,
        location: Math.max(0, (count - 1) % 8),
        format: 'float32x3',
        semantic: 'position',
        stepMode: 'vertex',
        x,
        y
      };
    case 'shader_buffer_atom':
      return {
        id,
        category: 'data',
        kind: 'shader_buffer_atom',
        name: `GpuBuffer${count}`,
        bufferName: `particles_${count}`,
        structType: 'Particle',
        elementCount: 256,
        groupIndex: 0,
        bindingIndex: 1,
        accessMode: 'read_write',
        initPattern: 'ring',
        x,
        y
      };
    case 'shader_workgroup_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'shader_workgroup_atom',
        name: `Workgroup${count}`,
        sizeX: 64,
        sizeY: 1,
        sizeZ: 1,
        dispatchX: 4,
        dispatchY: 1,
        dispatchZ: 1,
        sharedMemBytes: 1024,
        useBarrier: true,
        x,
        y
      };
    case 'shader_vertex_stage':
      return {
        id,
        category: 'design',
        kind: 'shader_vertex_stage',
        name: `VertexStage${count}`,
        entryPoint: 'vs_main',
        preset: 'ui_quad',
        displaceAmp: 0.12,
        displaceFreq: 3.0,
        x,
        y
      };
    case 'shader_fragment_stage':
      return {
        id,
        category: 'design',
        kind: 'shader_fragment_stage',
        name: `FragmentStage${count}`,
        entryPoint: 'fs_main',
        preset: 'hologram_ui_glass',
        primaryHex: '#38bdf8',
        secondaryHex: '#a855f7',
        intensity: 1.0,
        roughness: 0.28,
        x,
        y
      };
    case 'shader_compute_stage':
      return {
        id,
        category: 'viewmodel',
        kind: 'shader_compute_stage',
        name: `ComputeStage${count}`,
        entryPoint: 'cs_main',
        preset: 'physics_verlet_particles',
        gravityY: -9.81,
        damping: 0.992,
        attractorStrength: 2.4,
        dtSec: 0.016,
        x,
        y
      };
    case 'shader_pipeline':
      return {
        id,
        category: 'design',
        kind: 'shader_pipeline',
        name: `GpuPipeline${count}`,
        pipelineName: `LeanUiPipeline${count}`,
        pipelineKind: 'render',
        topology: 'triangle-list',
        blendMode: 'alpha',
        depthTest: false,
        msaaSamples: 4,
        defaultTarget: 'wgsl',
        x,
        y
      };
    case 'ui_shader_effect':
      return {
        id,
        category: 'design',
        kind: 'ui_shader_effect',
        name: `UiShaderFx${count}`,
        effectName: `HolographicGlass${count}`,
        effectKind: 'holographic_border',
        intensity: 0.85,
        speed: 1.2,
        blurPx: 14,
        borderRadiusPx: 14,
        accentHex: '#38bdf8',
        secondaryHex: '#a855f7',
        interactiveHover: true,
        x,
        y
      };
    case 'ui_shader_surface':
      return {
        id,
        category: 'view',
        kind: 'ui_shader_surface',
        name: `UiShaderSurface${count}`,
        title: `WebGPU / WebGL2 Shader UI Surface ${count}`,
        widthPx: 620,
        heightPx: 300,
        defaultTarget: 'wgsl',
        showCodeInspector: true,
        showUniformControls: true,
        showUiOverlay: true,
        overlayTitle: 'GPU-Accelerated UI Overlay',
        overlayCtaLabel: 'Trigger Shader Pulse',
        accentHex: '#38bdf8',
        ariaLabel: `WebGPU Shader UI Surface ${count}`,
        x,
        y
      };
    case 'shader_compute_studio':
      return {
        id,
        category: 'view',
        kind: 'shader_compute_studio',
        name: `ComputeStudio${count}`,
        title: `WebGPU Compute & Physics Particle Lab ${count}`,
        widthPx: 620,
        heightPx: 300,
        particleCount: 256,
        showBufferInspector: true,
        showWgslCode: true,
        defaultTarget: 'wgsl',
        accentHex: '#10b981',
        ariaLabel: `WebGPU Compute Shader Studio ${count}`,
        x,
        y
      };
    /* Matrix Engine & Dynamic Systems Hardware-Accelerated Layer */
    case 'matrix_array_atom':
      return {
        id,
        category: 'data',
        kind: 'matrix_array_atom',
        name: `Matrix${count}`,
        varName: count === 1 ? 'A' : `M${count}`,
        generator: 'literal',
        rows: 3,
        cols: 3,
        valuesLiteral: '[4 1 0; 1 3 1; 0 1 2]',
        startVal: 0,
        endVal: 1,
        precision: 'f64_simd',
        gpuArray: true,
        description: 'SIMD-aligned dense Matrix Engine matrix / gpuArray buffer',
        x,
        y
      };
    case 'matrix_op_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'matrix_op_atom',
        name: `MatrixOp${count}`,
        outputVar: `R${count}`,
        opKind: 'mtimes',
        argA: 'A',
        argB: 'B',
        accelTarget: 'auto',
        workgroupSize: 64,
        description: 'Atomic Matrix Engine BLAS / Linear Algebra / FFT operator',
        x,
        y
      };
    case 'compute_gpu_kernel_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'compute_gpu_kernel_atom',
        name: `GpuKernel${count}`,
        kernelName: `matrix_gemm_tiled_${count}`,
        kernelKind: 'gemm_tiled',
        workgroupX: 16,
        workgroupY: 16,
        tileSize: 16,
        vectorWidth: 4,
        precision: 'f32_webgpu',
        batchCount: 64,
        description: 'WebGPU @compute tiled GEMM / FFT / RK4 SIMD kernel',
        x,
        y
      };
    case 'dynsys_signal_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'dynsys_signal_atom',
        name: `SignalSrc${count}`,
        signalName: `Reference${count}`,
        sourceKind: 'step',
        amplitude: 1,
        frequencyHz: 0.5,
        phaseRad: 0,
        bias: 0,
        stepTime: 0.5,
        sampleTime: 0,
        unit: 'rad',
        x,
        y
      };
    case 'dynsys_block_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'dynsys_block_atom',
        name: `SimBlock${count}`,
        blockLabel: `TransferFcn ${count}`,
        blockKind: 'transfer_fcn',
        gain: 1,
        numCoeffs: '[1]',
        denCoeffs: '[1 0.6 1]',
        kp: 2.4,
        ki: 1.1,
        kd: 0.45,
        filterN: 100,
        initialCondition: 0,
        upperLimit: 10,
        lowerLimit: -10,
        sampleTime: 0,
        signs: '+-',
        x,
        y
      };
    case 'matrix_script':
      return {
        id,
        category: 'viewmodel',
        kind: 'matrix_script',
        name: `MatrixScript${count}`,
        scriptName: `analysis_${count}.m`,
        code: `% Matrix Engine Script (WebGPU + Float64 SIMD)\nA = [4 1 0; 1 3 1; 0 1 2];\nb = [1; 2; 3];\nx = A \\ b;\ne = eig(A);\ndisp(x);`,
        accelTarget: 'auto',
        autoRun: true,
        exportVars: ['A', 'b', 'x', 'e'],
        description: 'Matrix-script .m script evaluator & sub-program',
        x,
        y
      };
    case 'numeric_workspace':
      return {
        id,
        category: 'data',
        kind: 'numeric_workspace',
        name: `NumericWorkspace${count}`,
        workspaceName: count === 1 ? 'base' : `ws_${count}`,
        defaultPrecision: 'f64_simd',
        enableWebGpu: true,
        enableSimd: true,
        maxMemoryMb: 512,
        description: 'Matrix Engine Variable Workspace & gpuArray Registry',
        x,
        y
      };
    case 'dynsys_subsystem':
      return {
        id,
        category: 'viewmodel',
        kind: 'dynsys_subsystem',
        name: `SimSubsystem${count}`,
        subsystemName: `ControllerSub${count}`,
        maskParams: 'Kp=2.4, Ki=1.1, Kd=0.45',
        executionMode: 'atomic',
        sampleTime: 0,
        inportLabels: ['Ref', 'Feedback'],
        outportLabels: ['Control'],
        description: 'Reusable masked Dynamic Subsystem (double-click to edit)',
        x,
        y
      };
    case 'ode_solver':
      return {
        id,
        category: 'viewmodel',
        kind: 'ode_solver',
        name: `OdeSolver${count}`,
        solverKind: 'ode45_dormand_prince',
        startTime: 0,
        stopTime: 10,
        fixedStep: 0.02,
        relTol: 1e-4,
        absTol: 1e-6,
        maxStep: 0.1,
        accelMode: 'hybrid_auto',
        batchTrajectories: 64,
        x,
        y
      };
    case 'dynsys_model':
      return {
        id,
        category: 'viewmodel',
        kind: 'dynsys_model',
        name: `DynSysModel${count}`,
        modelName: `ControlSystem${count}`,
        sampleTime: 0.02,
        enableRealTimePacing: false,
        detectAlgebraicLoops: true,
        trackedChannels: ['Reference', 'PlantOutput', 'ControlEffort', 'TrackingError'],
        description: 'Continuous/Discrete Dynamic Systems Block Diagram Model',
        x,
        y
      };
    case 'matrix_workbench_view':
      return {
        id,
        category: 'view',
        kind: 'matrix_workbench_view',
        name: `MatrixWorkbench${count}`,
        title: `Matrix Engine & WebGPU Compute Workbench ${count}`,
        widthPx: 660,
        heightPx: 360,
        showCommandWindow: true,
        showWorkspaceTable: true,
        showPlotCanvas: true,
        showGpuBench: true,
        defaultPlotKind: 'fft_spectrum',
        accentHex: '#0ea5e9',
        ariaLabel: `Matrix Engine Workbench ${count}`,
        x,
        y
      };
    case 'dynsys_scope_view':
      return {
        id,
        category: 'view',
        kind: 'dynsys_scope_view',
        name: `DynSysScope${count}`,
        title: `Dynamic Systems Oscilloscope & ODE45 Analyzer ${count}`,
        widthPx: 660,
        heightPx: 360,
        showDiagramOverview: true,
        showTimeScope: true,
        showFftTab: true,
        showStepMetrics: true,
        showGpuBatchSweep: true,
        defaultTab: 'scope',
        accentHex: '#10b981',
        ariaLabel: `Dynamic Systems Multi-Channel Scope ${count}`,
        x,
        y
      };
    case 'design_paint_atom':
      return {
        id,
        category: 'design',
        kind: 'design_paint_atom',
        name: `PaintAtom${count}`,
        paintRole: 'fill',
        paintType: 'SOLID',
        color: '#2563eb',
        opacity: 1,
        gradientEndColor: '#7c3aed',
        gradientAngle: 135,
        blendMode: 'NORMAL',
        strokeWeight: 1,
        strokeAlign: 'INSIDE',
        x,
        y
      };
    case 'design_effect_atom':
      return {
        id,
        category: 'design',
        kind: 'design_effect_atom',
        name: `EffectAtom${count}`,
        effectType: 'DROP_SHADOW',
        color: '#0f172a',
        opacity: 0.14,
        offsetX: 0,
        offsetY: 8,
        radius: 20,
        spread: -2,
        visible: true,
        x,
        y
      };
    case 'design_vector_atom':
      return {
        id,
        category: 'design',
        kind: 'design_vector_atom',
        name: `VectorShape${count}`,
        shapeKind: 'rectangle',
        designX: 48 + (count - 1) * 24,
        designY: 48 + (count - 1) * 24,
        width: 160,
        height: 96,
        cornerRadius: 12,
        fillColor: '#3b82f6',
        strokeColor: '#1d4ed8',
        strokeWeight: 1,
        opacity: 1,
        rotation: 0,
        x,
        y
      };
    case 'design_layout_atom':
      return {
        id,
        category: 'design',
        kind: 'design_layout_atom',
        name: `AutoLayout${count}`,
        layoutMode: 'VERTICAL',
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'FIXED',
        primaryAxisAlignItems: 'MIN',
        counterAxisAlignItems: 'MIN',
        itemSpacing: 16,
        paddingTop: 20,
        paddingRight: 20,
        paddingBottom: 20,
        paddingLeft: 20,
        layoutWrap: 'NO_WRAP',
        constraintH: 'MIN',
        constraintV: 'MIN',
        x,
        y
      };
    case 'design_variable_atom':
      return {
        id,
        category: 'design',
        kind: 'design_variable_atom',
        name: `DesignVar${count}`,
        collectionName: 'Semantic Theme',
        tokenName: `color/accent/${count}`,
        varType: 'COLOR',
        lightValue: '#2563eb',
        darkValue: '#60a5fa',
        description: 'Multi-mode design variable token',
        x,
        y
      };
    case 'design_frame':
      return {
        id,
        category: 'design',
        kind: 'design_frame',
        name: `Frame${count}`,
        frameName: `Artboard ${count}`,
        presetSize: 'card',
        designX: 48 + (count - 1) * 32,
        designY: 48 + (count - 1) * 32,
        width: 360,
        height: 240,
        clipContent: true,
        fillColor: '#ffffff',
        strokeColor: '#e2e8f0',
        strokeWeight: 1,
        cornerRadius: 16,
        opacity: 1,
        layoutMode: 'VERTICAL',
        primaryAxisSizingMode: 'FIXED',
        counterAxisSizingMode: 'FIXED',
        primaryAxisAlignItems: 'MIN',
        counterAxisAlignItems: 'MIN',
        itemSpacing: 16,
        paddingTop: 24,
        paddingRight: 24,
        paddingBottom: 24,
        paddingLeft: 24,
        shadowElevation: 'md',
        x,
        y
      };
    case 'design_text':
      return {
        id,
        category: 'design',
        kind: 'design_text',
        name: `DesignText${count}`,
        characters: `Heading ${count}`,
        fontFamily: 'Inter',
        fontSize: 20,
        fontWeight: 700,
        lineHeight: 28,
        letterSpacing: -0.2,
        textAlignHorizontal: 'LEFT',
        textAutoResize: 'NONE',
        fillColor: '#0f172a',
        opacity: 1,
        designX: 64,
        designY: 64,
        width: 240,
        height: 32,
        x,
        y
      };
    case 'design_component':
      return {
        id,
        category: 'design',
        kind: 'design_component',
        name: `Component${count}`,
        componentName: `Button / Variant ${count}`,
        variantGroup: 'Button',
        variantProps: 'size=md,state=default',
        description: 'Reusable atomic-backed master component',
        designX: 440,
        designY: 48 + (count - 1) * 64,
        width: 160,
        height: 44,
        fillColor: '#2563eb',
        cornerRadius: 10,
        layoutMode: 'HORIZONTAL',
        itemSpacing: 8,
        padding: 12,
        exposedProps: ['label', 'state'],
        x,
        y
      };
    case 'design_instance':
      return {
        id,
        category: 'design',
        kind: 'design_instance',
        name: `Instance${count}`,
        componentRef: 'dc_btn_primary',
        instanceName: `Primary Action ${count}`,
        variantSelection: 'size=md,state=default',
        textOverride: `Continue ${count}`,
        fillOverride: '#2563eb',
        designX: 80,
        designY: 160,
        width: 160,
        height: 44,
        x,
        y
      };
    case 'design_page':
      return {
        id,
        category: 'design',
        kind: 'design_page',
        name: `DesignPage${count}`,
        pageName: `Page ${count}`,
        backgroundColor: '#f1f5f9',
        activeMode: 'Light',
        gridSize: 8,
        enableHeuristics: true,
        exportFileName: `LeanUI_Design_${count}`,
        x,
        y
      };
    case 'design_artboard_view':
      return {
        id,
        category: 'view',
        kind: 'design_artboard_view',
        name: `ArtboardView${count}`,
        title: `Live Vector Artboard ${count}`,
        widthPx: 680,
        heightPx: 420,
        activeMode: 'Light',
        showGrid: true,
        showHeuristics: true,
        showExportBar: true,
        ariaLabel: `Vector Design Artboard ${count}`,
        x,
        y
      };
    case 'design_system_board':
      return {
        id,
        category: 'view',
        kind: 'design_system_board',
        name: `DesignSystemBoard${count}`,
        title: `Design System Tokens, Audit & Figma Export ${count}`,
        widthPx: 680,
        heightPx: 400,
        showTokens: true,
        showComponents: true,
        showAudit: true,
        showFigmaExport: true,
        ariaLabel: `Design System Board ${count}`,
        x,
        y
      };
    case 'os_clipboard_atom':
      return {
        id,
        category: 'data',
        kind: 'os_clipboard_atom',
        name: `OsClipboard${count}`,
        mimeFormat: 'text/plain',
        accessMode: 'read_write',
        defaultText: 'LeanUI OS Clipboard Payload',
        historyDepth: 10,
        maxPayloadKb: 1024,
        sanitizeHtml: true,
        x,
        y
      };
    case 'os_picker_atom':
      return {
        id,
        category: 'data',
        kind: 'os_picker_atom',
        name: `OsPicker${count}`,
        pickerKind: 'file_open',
        acceptFilters: '.json,.png,.pdf,.fig,.sketch',
        allowMultiple: true,
        suggestedName: 'export.json',
        startDirectory: 'documents',
        x,
        y
      };
    case 'os_window_atom':
      return {
        id,
        category: 'design',
        kind: 'os_window_atom',
        name: `OsWindow${count}`,
        windowTitle: `LeanUI Window ${count}`,
        widthPx: 1280,
        heightPx: 800,
        minWidthPx: 480,
        minHeightPx: 320,
        windowMode: 'normal',
        frameStyle: 'standard',
        alwaysOnTop: false,
        resizable: true,
        displayId: 'primary',
        trayEnabled: true,
        trayTooltip: 'LeanUI System Tray',
        deepLinkScheme: 'leanui://',
        globalShortcut: 'CmdOrCtrl+Shift+L',
        x,
        y
      };
    case 'os_permission_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'os_permission_atom',
        name: `OsPermission${count}`,
        capability: 'camera',
        requiredLevel: 'required',
        initialStatus: 'prompt',
        rationale: 'Required to access protected OS or hardware capabilities safely',
        requireUserGesture: true,
        x,
        y
      };
    case 'hw_device_atom':
      return {
        id,
        category: 'data',
        kind: 'hw_device_atom',
        name: `HwDevice${count}`,
        deviceKind: 'bluetooth_le',
        deviceLabel: `BLE Sensor ${count}`,
        endpointOrUuid: '0000180d-0000-1000-8000-00805f9b34fb',
        baudRate: 115200,
        resolutionOrRate: '1920x1080@30fps',
        autoReconnect: true,
        requirePermission: true,
        x,
        y
      };
    case 'mobile_touch_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'mobile_touch_atom',
        name: `MobileTouch${count}`,
        inputKind: 'pinch_zoom',
        minPointers: 2,
        maxPointers: 5,
        thresholdPx: 8,
        sampleRateHz: 60,
        hapticStyle: 'light',
        orientation: 'auto',
        respectSafeArea: true,
        x,
        y
      };
    case 'os_shell_controller':
      return {
        id,
        category: 'viewmodel',
        kind: 'os_shell_controller',
        name: `OsShell${count}`,
        appId: `com.leanui.app${count}`,
        enableMultiWindow: true,
        enableSystemTray: true,
        enableNativeMenus: true,
        enableKeychainVault: true,
        enableShareSheet: true,
        syncOsTheme: true,
        deepLinkPrefix: 'leanui://',
        x,
        y
      };
    case 'hw_peripheral_hub':
      return {
        id,
        category: 'data',
        kind: 'hw_peripheral_hub',
        name: `HwPeripheralHub${count}`,
        hubName: `Hardware Hub ${count}`,
        enableCamera: true,
        enableBluetoothLe: true,
        enableUsbHid: true,
        enableSerialUart: true,
        enableNfc: true,
        enableBiometrics: true,
        enablePrinter: true,
        enableGamepad: true,
        enforcePermissions: true,
        x,
        y
      };
    case 'mobile_sensor_hub':
      return {
        id,
        category: 'viewmodel',
        kind: 'mobile_sensor_hub',
        name: `MobileSensorHub${count}`,
        profileName: `Mobile Touch & Sensors ${count}`,
        enableMultiTouch: true,
        enableHaptics: true,
        enableGps: true,
        enableImuSensors: true,
        enableSafeAreaInsets: true,
        enableFoldablePosture: true,
        sensorRateHz: 60,
        x,
        y
      };
    case 'os_notification_channel':
      return {
        id,
        category: 'viewmodel',
        kind: 'os_notification_channel',
        name: `OsNotifications${count}`,
        channelId: `alerts_${count}`,
        channelTitle: `System Alerts ${count}`,
        priority: 'high',
        enableSound: true,
        enableBadge: true,
        actionLabels: 'Open,Dismiss',
        x,
        y
      };
    case 'os_integration_workbench':
      return {
        id,
        category: 'view',
        kind: 'os_integration_workbench',
        name: `OsWorkbench${count}`,
        title: `OS Shell, Windowing, Clipboard & Pickers ${count}`,
        widthPx: 720,
        heightPx: 440,
        showWindowManager: true,
        showClipboard: true,
        showPickers: true,
        showNotifications: true,
        showPermissions: true,
        ariaLabel: `OS Integration Workbench ${count}`,
        x,
        y
      };
    case 'hw_mobile_workbench':
      return {
        id,
        category: 'view',
        kind: 'hw_mobile_workbench',
        name: `HwMobileWorkbench${count}`,
        title: `Hardware, Mobile, Multi-Touch & Sensors ${count}`,
        widthPx: 720,
        heightPx: 460,
        showTouchPad: true,
        showHaptics: true,
        showSensors: true,
        showPeripherals: true,
        showBiometrics: true,
        ariaLabel: `Hardware and Mobile Touch Workbench ${count}`,
        x,
        y
      };
    case 'ui_animation_atom':
      return {
        id,
        category: 'design',
        kind: 'ui_animation_atom',
        name: `SpringAnim${count}`,
        animKind: 'spring',
        property: 'scale',
        fromValue: 0.94,
        toValue: 1,
        durationMs: 280,
        stiffness: 280,
        damping: 24,
        mass: 1,
        easing: 'spring',
        sharedTag: `hero_${count}`,
        respectReducedMotion: true,
        x,
        y
      };
    case 'ui_route_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_route_atom',
        name: `Route${count}`,
        path: count === 1 ? '/' : `/screen-${count}`,
        title: `Screen ${count}`,
        deepLinkUri: `leanui://screen-${count}`,
        params: count === 1 ? [] : ['id'],
        transitionKind: 'slide',
        requiresAuth: false,
        guardExpr: 'true',
        isDefault: count === 1,
        x,
        y
      };
    case 'ui_shortcut_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_shortcut_atom',
        name: `Shortcut${count}`,
        shortcutKind: 'keyboard',
        keys: 'Mod+K',
        commandName: `Command ${count}`,
        focusOrder: count,
        trapFocus: false,
        dragMimeTypes: 'application/x-leanui-item',
        actionTarget: 'command_palette',
        x,
        y
      };
    case 'ui_a11y_atom':
      return {
        id,
        category: 'design',
        kind: 'ui_a11y_atom',
        name: `A11ySemantic${count}`,
        role: 'region',
        ariaLabel: `Accessible Section ${count}`,
        liveRegion: 'polite',
        hint: 'Keyboard navigable control',
        keyboardFocusable: true,
        highContrastBorder: true,
        minTargetPx: 44,
        x,
        y
      };
    case 'ui_locale_atom':
      return {
        id,
        category: 'design',
        kind: 'ui_locale_atom',
        name: `LocaleEntry${count}`,
        localeCode: 'en-US',
        direction: 'ltr',
        messageKey: `msg.item_${count}`,
        singular: '{count} item',
        plural: '{count} items',
        currency: 'USD',
        dateFormat: 'YYYY-MM-DD',
        x,
        y
      };
    case 'ui_breakpoint_atom':
      return {
        id,
        category: 'design',
        kind: 'ui_breakpoint_atom',
        name: `Breakpoint${count}`,
        breakpointName: 'expanded',
        minWidthPx: 960,
        maxWidthPx: 2560,
        columns: 12,
        layoutMode: 'drawer',
        queryScope: 'viewport',
        x,
        y
      };
    case 'ui_overlay_atom':
      return {
        id,
        category: 'design',
        kind: 'ui_overlay_atom',
        name: `Overlay${count}`,
        overlayKind: 'toast',
        placement: 'bottom_end',
        dismissible: true,
        autoDismissMs: 3500,
        items: ['Undo', 'Dismiss'],
        message: 'Action completed',
        severity: 'info',
        x,
        y
      };
    case 'ui_motion_controller':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_motion_controller',
        name: `MotionController${count}`,
        defaultStiffness: 280,
        defaultDamping: 24,
        reducedMotionPolicy: 'respect_os',
        activeTransition: 'hero_card',
        timelineDurationMs: 300,
        x,
        y
      };
    case 'ui_router_controller':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_router_controller',
        name: `AppRouter${count}`,
        initialRoute: '/',
        urlScheme: 'leanui',
        historyMode: 'stack',
        fallbackRoute: '/',
        preserveScroll: true,
        x,
        y
      };
    case 'ui_a11y_i18n_controller':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_a11y_i18n_controller',
        name: `A11yI18nController${count}`,
        defaultLocale: 'en-US',
        supportedLocales: ['en-US', 'ar-SA', 'ja-JP'],
        rtlEnabled: false,
        reducedMotion: false,
        highContrast: false,
        focusRingVisible: true,
        screenReaderAnnouncements: true,
        x,
        y
      };
    case 'ui_async_boundary':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_async_boundary',
        name: `AsyncBoundary${count}`,
        status: 'success',
        skeletonKind: 'list',
        retryCount: 3,
        timeoutMs: 8000,
        fallbackMessage: 'Failed to load — tap Retry',
        pullToRefreshEnabled: true,
        x,
        y
      };
    case 'ui_responsive_shell':
      return {
        id,
        category: 'viewmodel',
        kind: 'ui_responsive_shell',
        name: `ResponsiveShell${count}`,
        activeBreakpoint: 'expanded',
        viewportWidthPx: 1280,
        adaptiveNavMode: 'drawer',
        maxToasts: 4,
        commandPaletteShortcut: 'Mod+K',
        x,
        y
      };
    case 'ui_virtual_list':
      return {
        id,
        category: 'view',
        kind: 'ui_virtual_list',
        name: `VirtualList${count}`,
        title: `Virtualized Feed ${count}`,
        itemCount: 10000,
        itemHeightPx: 44,
        overscan: 3,
        layoutMode: 'list',
        pullToRefresh: true,
        infiniteScroll: true,
        swipeLeftAction: 'Archive',
        swipeRightAction: 'Pin',
        ariaLabel: `Virtualized List ${count}`,
        x,
        y
      };
    case 'ui_framework_workbench':
      return {
        id,
        category: 'view',
        kind: 'ui_framework_workbench',
        name: `FrameworkUxWorkbench${count}`,
        title: `Cross-Framework UX Workbench ${count}`,
        widthPx: 720,
        heightPx: 460,
        showMotionLab: true,
        showRouterLab: true,
        showA11yI18n: true,
        showResponsiveOverlays: true,
        showAsyncBoundary: true,
        ariaLabel: `Cross-Framework UX Workbench ${count}`,
        x,
        y
      };
    // Automated Testing, Visual Diff, Tree Diff & E2E Nodes (12 Kinds)
    case 'test_locator_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_locator_atom',
        name: `Locator${count}`,
        strategy: 'label',
        selector: '+ Increment',
        role: 'button',
        description: 'Semantic UI target locator',
        x,
        y
      };
    case 'test_action_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_action_atom',
        name: `TestStep${count}`,
        actionOp: 'click',
        targetSelector: '+ Increment',
        value: '',
        delayMs: 0,
        description: 'Atomic headless/UI test interaction step',
        x,
        y
      };
    case 'test_assert_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_assert_atom',
        name: `Assert${count}`,
        assertOp: 'invariantHolds',
        targetSelector: '',
        expr: 'count >= 0',
        expected: 'true',
        message: 'All formal invariants hold',
        x,
        y
      };
    case 'test_snapshot_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_snapshot_atom',
        name: `Snapshot${count}`,
        snapshotKind: 'visual_raster',
        baselineKey: `baseline_${count}`,
        maxPixelDiffPct: 0.5,
        viewportWidth: 1440,
        viewportHeight: 900,
        theme: 'dark',
        x,
        y
      };
    case 'test_fixture_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_fixture_atom',
        name: `Fixture${count}`,
        initialStateJson: '{}',
        locale: 'en-US',
        viewportPreset: 'desktop',
        deterministicSeed: 42,
        x,
        y
      };
    case 'test_driver_atom':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_driver_atom',
        name: `TestDriver${count}`,
        mode: 'headless_ui',
        timeoutMs: 10000,
        retries: 1,
        captureTrace: true,
        captureVisualFrames: true,
        targetFrameworkHint: 'playwright',
        x,
        y
      };
    case 'test_scenario':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_scenario',
        name: `TestScenario${count}`,
        title: `UI Scenario ${count}`,
        mode: 'headless_ui',
        tags: ['@smoke', '@ui'],
        priority: 'high',
        viewportPreset: 'desktop',
        steps: [
          {
            id: `st_${count}_1`,
            kind: 'action',
            label: 'Click primary button',
            locatorStrategy: 'role',
            selector: 'button',
            actionOp: 'click'
          },
          {
            id: `st_${count}_2`,
            kind: 'assert',
            label: 'Verify invariants hold',
            assertOp: 'invariantHolds',
            expected: 'true'
          }
        ],
        x,
        y
      };
    case 'test_suite':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_suite',
        name: `TestSuite${count}`,
        title: `Automated Test Suite ${count}`,
        description: 'Multi-target Unit, Headless UI, Visual Diff & E2E Suite',
        targetModuleIds: [],
        preferredFrameworks: {
          react: { unit: 'vitest-rtl', e2e: 'playwright' },
          flutter: { unit: 'flutter_test', e2e: 'integration_test' },
          uno_reactor: { unit: 'xunit', e2e: 'uno-uitest-appium' },
          ratatui: { unit: 'cargo-test-testbackend', e2e: 'pty-expect-e2e' }
        },
        minCoveragePct: 80,
        enableJUnitXml: true,
        enableSarif: true,
        enableHtmlReport: true,
        x,
        y
      };
    case 'test_e2e_flow':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_e2e_flow',
        name: `E2EFlow${count}`,
        title: `End-to-End Journey ${count}`,
        screenTransitions: [],
        viewportMatrix: ['desktop', 'mobile'],
        captureVideoTrace: true,
        x,
        y
      };
    case 'test_visual_oracle':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_visual_oracle',
        name: `VisualOracle${count}`,
        title: `Visual & Tree Diff Oracle ${count}`,
        baselineKey: `visual_oracle_${count}`,
        compareVisualRaster: true,
        compareUiTree: true,
        compareLogicTree: true,
        compareTuiGrid: true,
        maxPixelDiffPct: 0.5,
        strictLayoutBounds: false,
        x,
        y
      };
    case 'test_fuzz_explorer':
      return {
        id,
        category: 'viewmodel',
        kind: 'test_fuzz_explorer',
        name: `FuzzExplorer${count}`,
        title: `Property Fuzzer ${count}`,
        iterations: 50,
        maxStepsPerRun: 12,
        seed: 1337,
        shrinkCounterexample: true,
        checkInvariantsEveryStep: true,
        x,
        y
      };
    case 'test_workbench_view':
      return {
        id,
        category: 'view',
        kind: 'test_workbench_view',
        name: `TestWorkbench${count}`,
        title: `Automated Testing Workbench ${count}`,
        widthPx: 760,
        heightPx: 480,
        showVisualDiff: true,
        showTreeDiff: true,
        showCoverage: true,
        ariaLabel: `Automated Testing Workbench ${count}`,
        x,
        y
      };
  }
}

export function copySelection(graph: Pick<SpecGraph, 'nodes' | 'edges'>, selectedIds: Set<string>): GraphClipboard {
  const nodes = cloneGraph(graph.nodes.filter((n) => selectedIds.has(n.id)));
  const edges = cloneGraph(graph.edges.filter((e) => selectedIds.has(e.fromNode) && selectedIds.has(e.toNode)));
  return { nodes, edges };
}

export function pasteClipboard(
  existingNodes: readonly GraphNode[],
  clipboard: GraphClipboard,
  offsetX = 40,
  offsetY = 40
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const existingNames = new Set(existingNodes.map((n) => n.name));
  const idMap = new Map<string, string>();

  const uniqueName = (base: string): string => {
    if (!existingNames.has(base)) {
      existingNames.add(base);
      return base;
    }
    let idx = 2;
    while (existingNames.has(`${base}${idx}`)) idx++;
    const next = `${base}${idx}`;
    existingNames.add(next);
    return next;
  };

  const nodes = clipboard.nodes.map((n) => {
    const cloned = cloneGraph(n);
    const newId = uid(cloned.kind.slice(0, 3));
    idMap.set(n.id, newId);
    cloned.id = newId;
    cloned.x = Math.round(cloned.x + offsetX);
    cloned.y = Math.round(cloned.y + offsetY);
    if (cloned.category === 'viewmodel') {
      cloned.name = uniqueName(cloned.name);
    }
    return cloned;
  });

  const edges = clipboard.edges
    .filter((e) => idMap.has(e.fromNode) && idMap.has(e.toNode))
    .map((e) => ({
      id: uid('edge'),
      fromNode: idMap.get(e.fromNode)!,
      fromPort: e.fromPort,
      toNode: idMap.get(e.toNode)!,
      toPort: e.toPort
    }));

  return { nodes, edges };
}

export function duplicateSelection(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  selectedIds: Set<string>,
  offsetX = 44,
  offsetY = 44
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const clip = copySelection(graph, selectedIds);
  return pasteClipboard(graph.nodes, clip, offsetX, offsetY);
}

export function getNodesInsideGroup(nodes: readonly GraphNode[], group: GroupNode): GraphNode[] {
  const gx1 = group.x;
  const gy1 = group.y;
  const gx2 = group.x + group.width;
  const gy2 = group.y + group.height;
  return nodes.filter((n) => {
    if (n.id === group.id || n.kind === 'group') return false;
    const sz = getEffectiveNodeSize(n);
    const cx = n.x + sz.width / 2;
    const cy = n.y + sz.height / 2;
    return cx >= gx1 && cx <= gx2 && cy >= gy1 && cy <= gy2;
  });
}

export function createGroupForSelection(
  nodes: readonly GraphNode[],
  selectedIds: Set<string>,
  name = 'Group',
  color = '#3b82f6'
): GroupNode | null {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && n.kind !== 'group');
  if (!targets.length) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  targets.forEach((n) => {
    const sz = getEffectiveNodeSize(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + sz.width);
    maxY = Math.max(maxY, n.y + sz.height);
  });

  const padX = 28;
  const padTop = 44;
  const padBottom = 28;
  return {
    id: uid('grp'),
    category: 'organization',
    kind: 'group',
    name,
    color,
    collapsed: false,
    x: Math.round(minX - padX),
    y: Math.round(minY - padTop),
    width: Math.max(280, Math.round(maxX - minX + padX * 2)),
    height: Math.max(180, Math.round(maxY - minY + padTop + padBottom))
  };
}

export function extractSelectionToSubProgram(
  graph: SpecGraph,
  selectedIds: Set<string>,
  rawName = 'SubModule'
): { subProgram: SubProgramNode; remainingNodes: GraphNode[]; remainingEdges: GraphEdge[] } | null {
  const targets = graph.nodes.filter((n) => selectedIds.has(n.id) && n.kind !== 'group');
  if (!targets.length) return null;

  const targetIdSet = new Set(targets.map((n) => n.id));
  const internalEdges = cloneGraph(
    graph.edges.filter((e) => targetIdSet.has(e.fromNode) && targetIdSet.has(e.toNode))
  );

  let minX = Infinity;
  let minY = Infinity;
  targets.forEach((n) => {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
  });

  const normalizedNodes = cloneGraph(targets).map((n) => ({
    ...n,
    x: Math.max(30, Math.round(n.x - minX + 40)),
    y: Math.max(30, Math.round(n.y - minY + 40))
  }));

  const name = sanitizeIdent(rawName, 'SubModule');
  const subProgram: SubProgramNode = {
    id: uid('sub'),
    category: 'viewmodel',
    kind: 'subprogram',
    name,
    description: `Extracted sub-program (${targets.length} nodes)`,
    subGraph: {
      title: name,
      nodes: normalizedNodes,
      edges: internalEdges
    },
    x: Math.round(minX),
    y: Math.round(minY)
  };

  const remainingNodes = graph.nodes.filter((n) => !targetIdSet.has(n.id));
  const remainingEdges = graph.edges.filter((e) => !targetIdSet.has(e.fromNode) && !targetIdSet.has(e.toNode));
  return { subProgram, remainingNodes, remainingEdges };
}

export function alignNodes(nodes: GraphNode[], selectedIds: Set<string>, alignment: AlignmentKind): void {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && n.kind !== 'group');
  if (targets.length < 2) return;

  const rects = targets.map((n) => {
    const sz = getEffectiveNodeSize(n);
    return { n, w: sz.width, h: sz.height };
  });
  const minX = Math.min(...rects.map((r) => r.n.x));
  const maxR = Math.max(...rects.map((r) => r.n.x + r.w));
  const minY = Math.min(...rects.map((r) => r.n.y));
  const maxB = Math.max(...rects.map((r) => r.n.y + r.h));
  const midX = (minX + maxR) / 2;
  const midY = (minY + maxB) / 2;

  rects.forEach(({ n, w, h }) => {
    switch (alignment) {
      case 'left':
        n.x = minX;
        break;
      case 'center':
        n.x = Math.round(midX - w / 2);
        break;
      case 'right':
        n.x = Math.round(maxR - w);
        break;
      case 'top':
        n.y = minY;
        break;
      case 'middle':
        n.y = Math.round(midY - h / 2);
        break;
      case 'bottom':
        n.y = Math.round(maxB - h);
        break;
    }
  });
}

export function distributeNodes(
  nodes: GraphNode[],
  selectedIds: Set<string>,
  axis: 'horizontal' | 'vertical'
): void {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && n.kind !== 'group');
  if (targets.length < 3) return;

  if (axis === 'horizontal') {
    targets.sort((a, b) => a.x - b.x);
    const first = targets[0];
    const last = targets[targets.length - 1];
    const totalSpan = last.x + getEffectiveNodeSize(last).width - first.x;
    const sumW = targets.reduce((acc, n) => acc + getEffectiveNodeSize(n).width, 0);
    const gap = (totalSpan - sumW) / (targets.length - 1);
    let cursor = first.x;
    targets.forEach((n, idx) => {
      if (idx > 0 && idx < targets.length - 1) {
        n.x = Math.round(cursor);
      }
      cursor += getEffectiveNodeSize(n).width + gap;
    });
  } else {
    targets.sort((a, b) => a.y - b.y);
    const first = targets[0];
    const last = targets[targets.length - 1];
    const totalSpan = last.y + getEffectiveNodeSize(last).height - first.y;
    const sumH = targets.reduce((acc, n) => acc + getEffectiveNodeSize(n).height, 0);
    const gap = (totalSpan - sumH) / (targets.length - 1);
    let cursor = first.y;
    targets.forEach((n, idx) => {
      if (idx > 0 && idx < targets.length - 1) {
        n.y = Math.round(cursor);
      }
      cursor += getEffectiveNodeSize(n).height + gap;
    });
  }
}

export function snapCoord(value: number, gridSize = 20): number {
  const snapped = Math.round(value / gridSize) * gridSize;
  return snapped === 0 ? 0 : snapped;
}

/** Resolve the underlying upstream output PortDefinition of an edge, tracing through reroute waypoints. */
export function resolveEdgeSourcePortDef(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  edge: GraphEdge
): PortDefinition | null {
  const visited = new Set<string>();
  let cur: GraphEdge | undefined = edge;
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    const srcNode = graph.nodes.find((n) => n.id === cur!.fromNode);
    if (!srcNode) return null;
    if (srcNode.kind !== 'reroute') {
      return findPortDef(srcNode, cur.fromPort, 'out');
    }
    const prev = graph.edges.find((e) => e.toNode === srcNode.id);
    if (!prev) {
      return findPortDef(srcNode, cur.fromPort, 'out');
    }
    cur = prev;
  }
  return null;
}

/** Resolve the underlying downstream input PortDefinition of an edge, tracing through reroute waypoints. */
export function resolveEdgeTargetPortDef(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  edge: GraphEdge
): PortDefinition | null {
  const visited = new Set<string>();
  let cur: GraphEdge | undefined = edge;
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    const dstNode = graph.nodes.find((n) => n.id === cur!.toNode);
    if (!dstNode) return null;
    if (dstNode.kind !== 'reroute') {
      return findPortDef(dstNode, cur.toPort, 'in');
    }
    const next = graph.edges.find((e) => e.fromNode === dstNode.id);
    if (!next) {
      return findPortDef(dstNode, cur.toPort, 'in');
    }
    cur = next;
  }
  return null;
}

/** Split an existing edge into two edges connected through a new `reroute` waypoint node. */
export function spliceRerouteOnEdge(
  graph: SpecGraph,
  edgeId: string,
  x: number,
  y: number
): RerouteNode | null {
  const idx = graph.edges.findIndex((e) => e.id === edgeId);
  if (idx === -1) return null;
  const orig = graph.edges[idx];
  const srcPortDef = resolveEdgeSourcePortDef(graph, orig);
  const count = graph.nodes.filter((n) => n.kind === 'reroute').length + 1;
  const reroute: RerouteNode = {
    id: uid('rer'),
    category: 'organization',
    kind: 'reroute',
    name: `Dot${count}`,
    portType: srcPortDef?.portType || 'AnyValue',
    x: Math.round(x - 16),
    y: Math.round(y - 16)
  };
  graph.nodes.push(reroute);
  graph.edges.splice(
    idx,
    1,
    {
      id: uid('edge'),
      fromNode: orig.fromNode,
      fromPort: orig.fromPort,
      toNode: reroute.id,
      toPort: 'in'
    },
    {
      id: uid('edge'),
      fromNode: reroute.id,
      fromPort: 'out',
      toNode: orig.toNode,
      toPort: orig.toPort
    }
  );
  return reroute;
}

export interface WireInsertPlan {
  edgeId: string;
  mode: 'split' | 'tap';
  inPortId: string;
  outPortId?: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  portType: PortType;
  color: string;
}

const PREFERRED_TAP_PORTS = [
  'check',
  'subject',
  'in',
  'text',
  'value',
  'checked',
  'when',
  'visible',
  'open',
  'items',
  'rows',
  'trigger',
  'run',
  'mutate',
  'parent',
  'style',
  'res'
];

/**
 * Determine whether `candidateNode` can be inserted onto `edge`:
 * - `'split'`: replaces `A -> B` with `A -> candidate -> B` when both input and output ports match.
 * - `'tap'`: keeps `A -> B` intact and branches `A -> candidate` when candidate has a matching input sink.
 */
export function findWireInsertPlan(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  edge: GraphEdge,
  candidateNode: GraphNode
): WireInsertPlan | null {
  if (candidateNode.kind === 'group') return null;
  if (candidateNode.id === edge.fromNode || candidateNode.id === edge.toNode) return null;

  const fromPortDef = resolveEdgeSourcePortDef(graph, edge);
  const toPortDef = resolveEdgeTargetPortDef(graph, edge);
  if (!fromPortDef || !toPortDef) return null;

  if (candidateNode.kind === 'reroute') {
    return {
      edgeId: edge.id,
      mode: 'split',
      inPortId: 'in',
      outPortId: 'out',
      fromNodeId: edge.fromNode,
      fromPortId: edge.fromPort,
      toNodeId: edge.toNode,
      toPortId: edge.toPort,
      portType: fromPortDef.portType,
      color: fromPortDef.color
    };
  }

  const candPorts = getNodePorts(candidateNode);

  // 1. Try true pass-through SPLIT (`fromPort -> cand.in` AND `cand.out -> toPort`)
  let bestSplit: { inPort: PortDefinition; outPort: PortDefinition; score: number } | null = null;
  for (const inP of candPorts.inputs) {
    if (!isPortCompatible(fromPortDef, inP)) continue;
    for (const outP of candPorts.outputs) {
      if (!isPortCompatible(outP, toPortDef)) continue;
      let score = 100;
      if (inP.portType === fromPortDef.portType) score += 20;
      if (outP.portType === toPortDef.portType) score += 20;
      if (inP.id === 'parent' && outP.id === 'children') score += 30;
      if (inP.id === 'in' && outP.id === 'out') score += 25;
      if (!bestSplit || score > bestSplit.score) {
        bestSplit = { inPort: inP, outPort: outP, score };
      }
    }
  }
  if (bestSplit) {
    return {
      edgeId: edge.id,
      mode: 'split',
      inPortId: bestSplit.inPort.id,
      outPortId: bestSplit.outPort.id,
      fromNodeId: edge.fromNode,
      fromPortId: edge.fromPort,
      toNodeId: edge.toNode,
      toPortId: edge.toPort,
      portType: fromPortDef.portType,
      color: fromPortDef.color
    };
  }

  // 2. Try signal TAP / BRANCH (`A -> B` preserved, plus `A -> cand.in`)
  const compatInputs = candPorts.inputs.filter((inP) => isPortCompatible(fromPortDef, inP));
  if (compatInputs.length > 0) {
    compatInputs.sort((a, b) => {
      const ia = PREFERRED_TAP_PORTS.indexOf(a.id);
      const ib = PREFERRED_TAP_PORTS.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return {
      edgeId: edge.id,
      mode: 'tap',
      inPortId: compatInputs[0].id,
      fromNodeId: edge.fromNode,
      fromPortId: edge.fromPort,
      toNodeId: edge.toNode,
      toPortId: edge.toPort,
      portType: fromPortDef.portType,
      color: fromPortDef.color
    };
  }

  return null;
}

/**
 * Splice (split or tap) a new or existing node onto an edge.
 * Automatically inserts `node` into `graph.nodes` if it isn't already present.
 */
export function spliceNodeOnEdge(
  graph: SpecGraph,
  edgeId: string,
  node: GraphNode,
  planOverride?: WireInsertPlan | null
): WireInsertPlan | null {
  const edgeIdx = graph.edges.findIndex((e) => e.id === edgeId);
  if (edgeIdx === -1) return null;
  const orig = graph.edges[edgeIdx];
  const plan = planOverride ?? findWireInsertPlan(graph, orig, node);
  if (!plan) return null;

  if (!graph.nodes.some((n) => n.id === node.id)) {
    graph.nodes.push(node);
  }
  if (node.kind === 'reroute') {
    node.portType = plan.portType;
  }

  if (plan.mode === 'split' && plan.outPortId) {
    // Remove original edge
    graph.edges.splice(edgeIdx, 1);

    // Respect single-input port rule on the inserted node's chosen input port
    if (SINGLE_INPUT_PORTS.has(plan.inPortId)) {
      graph.edges = graph.edges.filter((e) => !(e.toNode === node.id && e.toPort === plan.inPortId));
    }
    if (plan.outPortId === 'onClick') {
      graph.edges = graph.edges.filter((e) => !(e.fromNode === node.id && e.fromPort === 'onClick'));
    }

    const addUnique = (fromNode: string, fromPort: string, toNode: string, toPort: string) => {
      if (fromNode === toNode) return;
      const dup = graph.edges.some(
        (e) => e.fromNode === fromNode && e.fromPort === fromPort && e.toNode === toNode && e.toPort === toPort
      );
      if (!dup) {
        graph.edges.push({ id: uid('edge'), fromNode, fromPort, toNode, toPort });
      }
    };

    addUnique(orig.fromNode, orig.fromPort, node.id, plan.inPortId);
    addUnique(node.id, plan.outPortId, orig.toNode, orig.toPort);
    return plan;
  }

  // Tap mode: preserve original edge and branch from `orig.fromNode.fromPort` into `node.inPortId`
  if (SINGLE_INPUT_PORTS.has(plan.inPortId)) {
    graph.edges = graph.edges.filter((e) => !(e.toNode === node.id && e.toPort === plan.inPortId));
  }
  const dup = graph.edges.some(
    (e) =>
      e.fromNode === orig.fromNode &&
      e.fromPort === orig.fromPort &&
      e.toNode === node.id &&
      e.toPort === plan.inPortId
  );
  if (!dup && orig.fromNode !== node.id) {
    graph.edges.push({
      id: uid('edge'),
      fromNode: orig.fromNode,
      fromPort: orig.fromPort,
      toNode: node.id,
      toPort: plan.inPortId
    });
  }
  return plan;
}

/**
 * Split a long wire into a matched wireless Portal pair (`portal_out` -> channel -> `portal_in`).
 */
export function splitEdgeWithPortals(
  graph: SpecGraph,
  edgeId: string,
  midX: number,
  midY: number
): { sendNode: PortalOutNode; recvNode: PortalInNode } | null {
  const idx = graph.edges.findIndex((e) => e.id === edgeId);
  if (idx === -1) return null;
  const orig = graph.edges[idx];
  const srcNode = graph.nodes.find((n) => n.id === orig.fromNode);
  const srcPort = resolveEdgeSourcePortDef(graph, orig);
  const leanType: LeanType =
    srcPort && (['Nat', 'Int', 'String', 'Bool', 'List'] as const).includes(srcPort.portType as LeanType)
      ? (srcPort.portType as LeanType)
      : srcPort?.portType === 'TemplateBinding'
        ? 'String'
        : 'Nat';

  const existingChannels = new Set(
    graph.nodes
      .filter((n): n is PortalOutNode | PortalInNode => n.kind === 'portal_out' || n.kind === 'portal_in')
      .map((n) => n.channel)
  );
  const baseName = sanitizeIdent(srcNode?.name || 'sig', 'sig');
  let channel = baseName;
  let suffix = 2;
  while (existingChannels.has(channel)) {
    channel = `${baseName}${suffix++}`;
  }

  const sendNode: PortalOutNode = {
    id: uid('pout'),
    category: 'organization',
    kind: 'portal_out',
    name: `Send_${channel}`,
    channel,
    leanType,
    x: Math.round(midX - NODE_CARD_WIDTH - 36),
    y: Math.round(midY - 48)
  };
  const recvNode: PortalInNode = {
    id: uid('pin'),
    category: 'organization',
    kind: 'portal_in',
    name: `Recv_${channel}`,
    channel,
    leanType,
    x: Math.round(midX + 36),
    y: Math.round(midY - 48)
  };

  graph.nodes.push(sendNode, recvNode);
  graph.edges.splice(
    idx,
    1,
    {
      id: uid('edge'),
      fromNode: orig.fromNode,
      fromPort: orig.fromPort,
      toNode: sendNode.id,
      toPort: 'in'
    },
    {
      id: uid('edge'),
      fromNode: recvNode.id,
      fromPort: 'out',
      toNode: orig.toNode,
      toPort: orig.toPort
    }
  );
  return { sendNode, recvNode };
}

/**
 * Remove a node from the graph while automatically healing compatible upstream -> downstream wires.
 * Ideal for removing reroute waypoints or bypassing a middle transform/container node.
 */
export function healBypassNode(graph: SpecGraph, nodeId: string): { healedCount: number } {
  const incoming = graph.edges.filter((e) => e.toNode === nodeId);
  const outgoing = graph.edges.filter((e) => e.fromNode === nodeId);

  const healed: GraphEdge[] = [];
  for (const inE of incoming) {
    const srcDef = resolveEdgeSourcePortDef(graph, inE);
    if (!srcDef) continue;
    for (const outE of outgoing) {
      if (inE.fromNode === outE.toNode) continue;
      const dstDef = resolveEdgeTargetPortDef(graph, outE);
      if (!dstDef || !isPortCompatible(srcDef, dstDef)) continue;
      const alreadyExists =
        graph.edges.some(
          (e) =>
            e.fromNode === inE.fromNode &&
            e.fromPort === inE.fromPort &&
            e.toNode === outE.toNode &&
            e.toPort === outE.toPort
        ) ||
        healed.some(
          (e) =>
            e.fromNode === inE.fromNode &&
            e.fromPort === inE.fromPort &&
            e.toNode === outE.toNode &&
            e.toPort === outE.toPort
        );
      if (!alreadyExists) {
        healed.push({
          id: uid('edge'),
          fromNode: inE.fromNode,
          fromPort: inE.fromPort,
          toNode: outE.toNode,
          toPort: outE.toPort
        });
      }
    }
  }

  graph.nodes = graph.nodes.filter((n) => n.id !== nodeId);
  graph.edges = graph.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  graph.edges.push(...healed);
  return { healedCount: healed.length };
}

export interface AutoConnectSuggestion {
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  existingNodeId: string;
  existingNodeName: string;
  existingPortId: string;
  candidatePortId: string;
  direction: 'incoming' | 'outgoing';
  portType: PortType;
  color: string;
  distance: number;
  score: number;
}

/**
 * Find the best magnetic auto-connection(s) when dropping a new node near existing compatible nodes.
 * Returns up to `maxConnections` non-conflicting suggestions sorted by score (highest first).
 */
export function findBestAutoConnect(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  candidateNode: GraphNode,
  opts: { maxDistance?: number; maxConnections?: number; selectedIds?: Set<string> } = {}
): AutoConnectSuggestion[] {
  if (candidateNode.kind === 'group') return [];
  const maxDistance = opts.maxDistance ?? 320;
  const maxConnections = opts.maxConnections ?? 2;

  const candW = candidateNode.kind === 'reroute' ? 32 : NODE_CARD_WIDTH;
  const candH = candidateNode.kind === 'reroute' ? 32 : NODE_CARD_HEIGHT;
  const candCx = candidateNode.x + candW / 2;
  const candCy = candidateNode.y + candH / 2;
  const candPorts = getNodePorts(candidateNode);

  const suggestions: AutoConnectSuggestion[] = [];

  for (const existing of graph.nodes) {
    if (existing.id === candidateNode.id || existing.kind === 'group') continue;
    const exW = existing.kind === 'reroute' ? 32 : NODE_CARD_WIDTH;
    const exH = existing.kind === 'reroute' ? 32 : NODE_CARD_HEIGHT;
    const exCx = existing.x + exW / 2;
    const exCy = existing.y + exH / 2;

    // Edge-to-edge gap distance so tall/wide cards don't penalize adjacent placements
    const gapX = Math.max(0, Math.abs(candCx - exCx) - (candW + exW) / 2);
    const gapY = Math.max(0, Math.abs(candCy - exCy) - (candH + exH) / 2);
    const dist = Math.hypot(gapX, gapY);
    if (dist > maxDistance) continue;

    const exPorts = getNodePorts(existing);
    const selectedBonus = opts.selectedIds?.has(existing.id) ? 18 : 0;

    // Direction A: existing.out -> candidate.in (existing feeds candidate)
    for (const outP of exPorts.outputs) {
      if (outP.id === 'onClick') {
        const onClickTaken = graph.edges.some((e) => e.fromNode === existing.id && e.fromPort === 'onClick');
        if (onClickTaken) continue;
      }
      for (const inP of candPorts.inputs) {
        if (!isPortCompatible(outP, inP)) continue;
        let score = (maxDistance - dist) * 0.65 + selectedBonus;
        // Prefer natural left-to-right data flow (existing is left of candidate)
        if (exCx <= candCx + 40) score += 38;
        else score -= 16;

        // Exact type match over AnyValue
        if (outP.portType === inP.portType) score += 22;
        // High-value semantic affinities
        if (outP.id === 'children' && inP.id === 'parent') score += 34;
        if (outP.id === 'onClick' && inP.id === 'trigger') score += 42;
        if (outP.id === 'effect' && inP.id === 'mutate') score += 42;
        if (outP.id === 'style' && inP.id === 'style') score += 30;
        if (outP.id === 'res' && inP.id === 'res') score += 30;
        if (
          (outP.id === 'val' || outP.id === 'out' || outP.id === 'items') &&
          ['text', 'value', 'checked', 'items', 'rows', 'check', 'in', 'when', 'visible'].includes(inP.id)
        ) {
          score += 28;
        }
        // Slight penalty for style/res unless very close so primary data wires win first
        if ((inP.id === 'style' || inP.id === 'res') && dist > 180) score -= 24;

        suggestions.push({
          fromNodeId: existing.id,
          fromPortId: outP.id,
          toNodeId: candidateNode.id,
          toPortId: inP.id,
          existingNodeId: existing.id,
          existingNodeName: existing.name,
          existingPortId: outP.id,
          candidatePortId: inP.id,
          direction: 'incoming',
          portType: outP.portType,
          color: outP.color,
          distance: Math.round(dist),
          score
        });
      }
    }

    // Direction B: candidate.out -> existing.in (candidate feeds existing)
    for (const outP of candPorts.outputs) {
      for (const inP of exPorts.inputs) {
        if (!isPortCompatible(outP, inP)) continue;
        // Don't hijack an already-connected single-input port on an existing node
        if (SINGLE_INPUT_PORTS.has(inP.id)) {
          const occupied = graph.edges.some((e) => e.toNode === existing.id && e.toPort === inP.id);
          if (occupied) continue;
        }

        let score = (maxDistance - dist) * 0.65 + selectedBonus;
        // Prefer natural left-to-right flow (candidate is left of existing)
        if (candCx <= exCx + 40) score += 38;
        else score -= 16;

        if (outP.portType === inP.portType) score += 22;
        if (outP.id === 'children' && inP.id === 'parent') score += 34;
        if (outP.id === 'onClick' && inP.id === 'trigger') score += 42;
        if (outP.id === 'effect' && inP.id === 'mutate') score += 42;
        if (outP.id === 'style' && inP.id === 'style') score += 32;
        if (outP.id === 'res' && inP.id === 'res') score += 32;
        if (
          (outP.id === 'val' || outP.id === 'out' || outP.id === 'items') &&
          ['text', 'value', 'checked', 'items', 'rows', 'check', 'in', 'when', 'visible'].includes(inP.id)
        ) {
          score += 28;
        }

        suggestions.push({
          fromNodeId: candidateNode.id,
          fromPortId: outP.id,
          toNodeId: existing.id,
          toPortId: inP.id,
          existingNodeId: existing.id,
          existingNodeName: existing.name,
          existingPortId: inP.id,
          candidatePortId: outP.id,
          direction: 'outgoing',
          portType: outP.portType,
          color: outP.color,
          distance: Math.round(dist),
          score
        });
      }
    }
  }

  suggestions.sort((a, b) => b.score - a.score);

  // Pick top non-conflicting suggestions:
  // - Never bind the same candidate input port twice
  // - Never connect twice to the same existing node
  // - Secondary connection only accepted if reasonably close (<= 220px) and distinct port role (e.g. parent + text)
  const chosen: AutoConnectSuggestion[] = [];
  const usedCandPorts = new Set<string>();
  const usedExistingNodes = new Set<string>();

  for (const s of suggestions) {
    if (chosen.length >= maxConnections) break;
    if (s.score < 35) break;
    const candKey = `${s.direction}:${s.candidatePortId}`;
    if (usedCandPorts.has(candKey)) continue;
    if (usedExistingNodes.has(s.existingNodeId)) continue;
    if (chosen.length > 0) {
      // Only add a second auto-wire when it complements the first (e.g., View parent + View data/style) and is close
      const isStructuralComplement =
        (chosen[0].candidatePortId === 'parent' && s.candidatePortId !== 'parent') ||
        (s.candidatePortId === 'parent' && chosen[0].candidatePortId !== 'parent');
      if (!isStructuralComplement || s.distance > 220) continue;
    }
    chosen.push(s);
    usedCandPorts.add(candKey);
    usedExistingNodes.add(s.existingNodeId);
  }

  return chosen;
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { distance: number; t: number; closestX: number; closestY: number } {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const closestX = ax + vx * t;
  const closestY = ay + vy * t;
  return { distance: Math.hypot(px - closestX, py - closestY), t, closestX, closestY };
}

/**
 * Compute exact shortest distance from a world point `(px, py)` to a wire rendered between `(x1, y1)` and `(x2, y2)`.
 * Matches the canvas Bezier, Orthogonal, and Straight path geometries.
 */
export function distanceToWirePath(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  mode: WireRoutingMode = 'bezier'
): { distance: number; t: number; closestX: number; closestY: number } {
  if (mode === 'straight') {
    return pointToSegmentDist(px, py, x1, y1, x2, y2);
  }

  if (mode === 'orthogonal') {
    const pts: Array<[number, number]> = [];
    if (x2 >= x1 + 24) {
      const midX = x1 + (x2 - x1) * 0.5;
      pts.push([x1, y1], [midX, y1], [midX, y2], [x2, y2]);
    } else {
      const detourY = y1 + (y2 >= y1 ? 46 : -46);
      pts.push([x1, y1], [x1 + 24, y1], [x1 + 24, detourY], [x2 - 24, detourY], [x2 - 24, y2], [x2, y2]);
    }
    let best = { distance: Infinity, t: 0.5, closestX: (x1 + x2) / 2, closestY: (y1 + y2) / 2 };
    const segCount = pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const res = pointToSegmentDist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (res.distance < best.distance) {
        best = {
          distance: res.distance,
          t: (i + res.t) / segCount,
          closestX: res.closestX,
          closestY: res.closestY
        };
      }
    }
    return best;
  }

  // Cubic Bezier matching `makeBezierPath` in canvas.ts
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(54, Math.min(180, dx * 0.52));
  const c1x = x1 + offset;
  const c1y = y1;
  const c2x = x2 - offset;
  const c2y = y2;

  const evalCubic = (t: number): [number, number] => {
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const bx = mt2 * mt * x1 + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * x2;
    const by = mt2 * mt * y1 + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * y2;
    return [bx, by];
  };

  const STEPS = 20;
  let prev = evalCubic(0);
  let best = { distance: Infinity, t: 0.5, closestX: (x1 + x2) / 2, closestY: (y1 + y2) / 2 };
  for (let i = 1; i <= STEPS; i++) {
    const cur = evalCubic(i / STEPS);
    const res = pointToSegmentDist(px, py, prev[0], prev[1], cur[0], cur[1]);
    if (res.distance < best.distance) {
      best = {
        distance: res.distance,
        t: (i - 1 + res.t) / STEPS,
        closestX: res.closestX,
        closestY: res.closestY
      };
    }
    prev = cur;
  }
  return best;
}
