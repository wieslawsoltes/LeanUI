export type LeanType = 'Nat' | 'Int' | 'String' | 'Bool';
export type InferredType = LeanType | 'List' | 'Unknown';
export type PortType = LeanType | 'List' | 'Effect' | 'Event' | 'VNode' | 'AnyValue' | 'Display' | 'Style' | 'Resource';

export type NodeCategory = 'viewmodel' | 'view' | 'organization' | 'design' | 'data';
export type ViewModelNodeKind =
  | 'state'
  | 'collection'
  | 'computed'
  | 'predicate'
  | 'action'
  | 'invariant'
  | 'proof_rule'
  | 'effect'
  | 'subprogram'
  | 'module_ref';
export type DataNodeKind = 'datasource' | 'data_query';
export type DesignNodeKind = 'style' | 'resource';
export type ViewNodeKind =
  | 'container'
  | 'scroll'
  | 'card'
  | 'modal'
  | 'accordion'
  | 'conditional'
  | 'tabs'
  | 'text'
  | 'stat'
  | 'image'
  | 'input'
  | 'slider'
  | 'textarea'
  | 'select'
  | 'toggle'
  | 'button'
  | 'progress'
  | 'alert'
  | 'list'
  | 'table'
  | 'navbar'
  | 'badge'
  | 'avatar'
  | 'divider';
export type OrganizationNodeKind = 'group' | 'reroute' | 'portal_out' | 'portal_in';
export type NodeKind = ViewModelNodeKind | DataNodeKind | DesignNodeKind | ViewNodeKind | OrganizationNodeKind;

export type DataSourceProvider =
  | 'rest'
  | 'graphql'
  | 'hacker_news'
  | 'firebase_rtdb'
  | 'firestore'
  | 'ms_access'
  | 'sql_db'
  | 'local_file'
  | 'websocket';

export type DataFileFormat = 'json' | 'csv' | 'tsv' | 'ndjson';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type DataAuthMode = 'none' | 'bearer' | 'apiKey';
export type HackerNewsFeed = 'top' | 'new' | 'best' | 'ask' | 'show';
export type DataJoinType = 'none' | 'inner' | 'left';

export type LayoutMode = 'layered' | 'hierarchical' | 'tree' | 'grid' | 'grouped';
export type WireRoutingMode = 'bezier' | 'orthogonal' | 'straight';
export type ProofRuleKind = 'invariant' | 'transition' | 'view_constraint' | 'reachability';

export type ContainerTag = 'section' | 'div' | 'form' | 'main' | 'header' | 'footer' | 'article';
export type ContainerLayout = 'col' | 'row' | 'grid';
export type ContainerStyleVariant = 'card' | 'plain' | 'bordered';
export type ScrollDirection = 'vertical' | 'horizontal' | 'both';
export type ScrollbarStyle = 'thin' | 'auto' | 'hidden';
export type TextTag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'badge' | 'code';
export type InputType = 'text' | 'number' | 'checkbox' | 'email' | 'password' | 'range' | 'date';
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ProgressVariant = 'primary' | 'emerald' | 'amber' | 'danger';
export type AlertVariant = 'info' | 'success' | 'warning' | 'error';
export type EffectKind = 'log' | 'notify' | 'persist';

export interface CollectionFieldDef {
  name: string;
  type: LeanType;
}

export interface DataForeignKeyRef {
  targetSource: string;
  targetField: string;
}

export interface DataFieldDef extends CollectionFieldDef {
  sourceKey?: string;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  required?: boolean;
  defaultValue?: string;
  foreignKey?: DataForeignKeyRef;
}

export interface TableColumnDef {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
}

export type RuntimePrimitive = number | string | boolean;
export type RuntimeRecord = Record<string, RuntimePrimitive>;
export type RuntimeValue = RuntimePrimitive | RuntimeRecord[];
export type RuntimeStateMap = Record<string, RuntimeValue>;

/* Visual Logic & Predicate Sub-Graph IR */
export type LogicNodeKind =
  | 'ref'
  | 'literal'
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'mod'
  | 'concat'
  | 'min'
  | 'max'
  | 'abs'
  | 'clamp'
  | 'eq'
  | 'ne'
  | 'lt'
  | 'le'
  | 'gt'
  | 'ge'
  | 'and'
  | 'or'
  | 'not'
  | 'ite'
  | 'strLen'
  | 'listLen'
  | 'listCount'
  | 'listSum'
  | 'listPush'
  | 'listPop'
  | 'listClear'
  | 'output'
  | 'assign';

export interface LogicGraphNode {
  id: string;
  kind: LogicNodeKind;
  x: number;
  y: number;
  refName?: string;
  fieldName?: string;
  literalType?: LeanType;
  literalValue?: string;
  extraArgs?: number;
}

export interface LogicGraphEdge {
  id: string;
  fromNode: string;
  fromPort: string;
  toNode: string;
  toPort: string;
}

export interface LogicGraph {
  nodes: LogicGraphNode[];
  edges: LogicGraphEdge[];
}

export interface BaseNode {
  id: string;
  category: NodeCategory;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
}

/* ViewModel Layer Nodes */
export interface StateNode extends BaseNode {
  category: 'viewmodel';
  kind: 'state';
  leanType: LeanType;
  initValue: string;
}

export interface CollectionNode extends BaseNode {
  category: 'viewmodel';
  kind: 'collection';
  itemName: string;
  schema: CollectionFieldDef[];
  initialRows: RuntimeRecord[];
}

export interface ComputedNode extends BaseNode {
  category: 'viewmodel';
  kind: 'computed';
  leanType: LeanType;
  expr: string;
  logicGraph?: LogicGraph;
}

export interface PredicateNode extends BaseNode {
  category: 'viewmodel';
  kind: 'predicate';
  expr: string;
  logicGraph?: LogicGraph;
}

export interface ActionNode extends BaseNode {
  category: 'viewmodel';
  kind: 'action';
  expr: string;
  logicGraph?: LogicGraph;
}

export interface InvariantNode extends BaseNode {
  category: 'viewmodel';
  kind: 'invariant';
  expr: string;
  logicGraph?: LogicGraph;
}

export interface ProofRuleNode extends BaseNode {
  category: 'viewmodel';
  kind: 'proof_rule';
  ruleKind: ProofRuleKind;
  preconditionExpr: string;
  expr: string;
  targetActionName?: string;
  witnessActions?: string[];
  description?: string;
  logicGraph?: LogicGraph;
}

export interface ResourceEntry {
  key: string;
  kind: 'string' | 'asset' | 'icon';
  values: Record<string, string>;
  altText?: string;
}

export interface StyleTokenNode extends BaseNode {
  category: 'design';
  kind: 'style';
  tokenName: string;
  bgHex: string;
  fgHex: string;
  accentHex: string;
  borderHex: string;
  radiusPx: number;
  paddingPx: number;
  fontSizePx: number;
  minContrastX10: number;
}

export interface ResourceBundleNode extends BaseNode {
  category: 'design';
  kind: 'resource';
  locales: string[];
  entries: ResourceEntry[];
}

/* Formally Verified Data Sources & Relational Query Layer */
export interface DataSourceNode extends BaseNode {
  category: 'data';
  kind: 'datasource';
  provider: DataSourceProvider;
  itemName: string;
  endpoint: string;
  method?: HttpMethod;
  headers?: Record<string, string>;
  authMode?: DataAuthMode;
  authToken?: string;
  responsePath?: string;
  graphqlQuery?: string;
  hnFeed?: HackerNewsFeed;
  firebaseProjectId?: string;
  firebaseCollection?: string;
  realtimeSync?: boolean;
  securityRule?: string;
  fileFormat?: DataFileFormat;
  primaryKeyField?: string;
  refreshIntervalSec?: number;
  limit?: number;
  autoLoad?: boolean;
  persistLocally?: boolean;
  schema: DataFieldDef[];
  seedRows: RuntimeRecord[];
}

export interface DataQueryNode extends BaseNode {
  category: 'data';
  kind: 'data_query';
  itemName: string;
  whereExpr: string;
  searchField?: string;
  joinType?: DataJoinType;
  joinLocalKey?: string;
  joinForeignKey?: string;
  joinPrefix?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  limit?: number;
  aggregateField?: string;
}

export interface EffectNode extends BaseNode {
  category: 'viewmodel';
  kind: 'effect';
  effectKind: EffectKind;
  payloadExpr: string;
}

export interface SubProgramNode extends BaseNode {
  category: 'viewmodel';
  kind: 'subprogram';
  description: string;
  subGraph: SpecGraph;
}

export interface ModuleRefNode extends BaseNode {
  category: 'viewmodel';
  kind: 'module_ref';
  targetModuleId: string;
  targetProjectId?: string;
  targetModuleName: string;
  importedSymbol?: string;
  leanType: LeanType;
}

/* Organization Layer Nodes */
export interface GroupNode extends BaseNode {
  category: 'organization';
  kind: 'group';
  width: number;
  height: number;
  color: string;
  collapsed?: boolean;
}

export interface RerouteNode extends BaseNode {
  category: 'organization';
  kind: 'reroute';
  portType?: PortType;
}

export interface PortalOutNode extends BaseNode {
  category: 'organization';
  kind: 'portal_out';
  channel: string;
  leanType: LeanType;
}

export interface PortalInNode extends BaseNode {
  category: 'organization';
  kind: 'portal_in';
  channel: string;
  leanType: LeanType;
}

/* View Layer Nodes */
export interface ContainerNode extends BaseNode {
  category: 'view';
  kind: 'container';
  tag: ContainerTag;
  layout: ContainerLayout;
  styleVariant: ContainerStyleVariant;
}

export interface ScrollViewNode extends BaseNode {
  category: 'view';
  kind: 'scroll';
  direction: ScrollDirection;
  maxHeightPx: number;
  maxWidthPx?: number;
  layout: ContainerLayout;
  showShadows: boolean;
  showScrollbar: ScrollbarStyle;
  paddingPx: number;
  bordered: boolean;
}

export interface CardNode extends BaseNode {
  category: 'view';
  kind: 'card';
  title: string;
  subtitle: string;
  footerText: string;
  elevated: boolean;
}

export interface ModalNode extends BaseNode {
  category: 'view';
  kind: 'modal';
  title: string;
  closable: boolean;
  resourceKey?: string;
}

export interface AccordionNode extends BaseNode {
  category: 'view';
  kind: 'accordion';
  summary: string;
  defaultOpen: boolean;
}

export interface ConditionalNode extends BaseNode {
  category: 'view';
  kind: 'conditional';
  invert: boolean;
}

export interface TabsNode extends BaseNode {
  category: 'view';
  kind: 'tabs';
  tabs: string[];
}

export interface TextNode extends BaseNode {
  category: 'view';
  kind: 'text';
  tag: TextTag;
  staticText: string;
  prefixText: string;
  suffixText: string;
  resourceKey?: string;
}

export interface StatNode extends BaseNode {
  category: 'view';
  kind: 'stat';
  label: string;
  unit: string;
  trend: 'up' | 'down' | 'neutral';
  staticValue: string;
}

export interface ImageNode extends BaseNode {
  category: 'view';
  kind: 'image';
  src: string;
  alt: string;
  resourceKey?: string;
  aspectRatio: string;
  rounded: boolean;
}

export interface InputNode extends BaseNode {
  category: 'view';
  kind: 'input';
  inputType: InputType;
  label: string;
  placeholder: string;
}

export interface SliderNode extends BaseNode {
  category: 'view';
  kind: 'slider';
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export interface TextareaNode extends BaseNode {
  category: 'view';
  kind: 'textarea';
  label: string;
  placeholder: string;
  rows: number;
}

export interface SelectNode extends BaseNode {
  category: 'view';
  kind: 'select';
  label: string;
  options: string[];
}

export interface ToggleNode extends BaseNode {
  category: 'view';
  kind: 'toggle';
  label: string;
}

export interface ButtonNode extends BaseNode {
  category: 'view';
  kind: 'button';
  label: string;
  variant: ButtonVariant;
  resourceKey?: string;
}

export interface ProgressNode extends BaseNode {
  category: 'view';
  kind: 'progress';
  label: string;
  max: number;
  showPercent: boolean;
  variant: ProgressVariant;
}

export interface AlertNode extends BaseNode {
  category: 'view';
  kind: 'alert';
  title: string;
  staticText: string;
  variant: AlertVariant;
}

export interface ListViewNode extends BaseNode {
  category: 'view';
  kind: 'list';
  itemTemplate: string;
  emptyText: string;
  ordered: boolean;
  showRemoveButton?: boolean;
}

export interface TableViewNode extends BaseNode {
  category: 'view';
  kind: 'table';
  columns: TableColumnDef[];
  striped: boolean;
  sortable: boolean;
  emptyText: string;
  showRemoveButton?: boolean;
}

export interface NavbarNode extends BaseNode {
  category: 'view';
  kind: 'navbar';
  brand: string;
  links: string[];
  sticky: boolean;
  resourceKey?: string;
}

export interface BadgeNode extends BaseNode {
  category: 'view';
  kind: 'badge';
  label: string;
  variant: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  resourceKey?: string;
}

export interface AvatarNode extends BaseNode {
  category: 'view';
  kind: 'avatar';
  src: string;
  initials: string;
  alt: string;
  sizePx: number;
  resourceKey?: string;
}

export interface DividerNode extends BaseNode {
  category: 'view';
  kind: 'divider';
  label: string;
  orientation: 'horizontal' | 'vertical';
}

export type ViewModelNode =
  | StateNode
  | CollectionNode
  | ComputedNode
  | PredicateNode
  | ActionNode
  | InvariantNode
  | ProofRuleNode
  | EffectNode
  | SubProgramNode
  | ModuleRefNode;

export type DesignNode = StyleTokenNode | ResourceBundleNode;
export type DataNode = DataSourceNode | DataQueryNode;

export type ViewNode =
  | ContainerNode
  | ScrollViewNode
  | CardNode
  | ModalNode
  | AccordionNode
  | ConditionalNode
  | TabsNode
  | TextNode
  | StatNode
  | ImageNode
  | InputNode
  | SliderNode
  | TextareaNode
  | SelectNode
  | ToggleNode
  | ButtonNode
  | ProgressNode
  | AlertNode
  | ListViewNode
  | TableViewNode
  | NavbarNode
  | BadgeNode
  | AvatarNode
  | DividerNode;

export type OrganizationNode = GroupNode | RerouteNode | PortalOutNode | PortalInNode;

export type GraphNode = ViewModelNode | DataNode | DesignNode | ViewNode | OrganizationNode;

export type NodeByKindMap = {
  state: StateNode;
  collection: CollectionNode;
  computed: ComputedNode;
  predicate: PredicateNode;
  action: ActionNode;
  invariant: InvariantNode;
  proof_rule: ProofRuleNode;
  effect: EffectNode;
  subprogram: SubProgramNode;
  module_ref: ModuleRefNode;
  datasource: DataSourceNode;
  data_query: DataQueryNode;
  style: StyleTokenNode;
  resource: ResourceBundleNode;
  group: GroupNode;
  reroute: RerouteNode;
  portal_out: PortalOutNode;
  portal_in: PortalInNode;
  container: ContainerNode;
  scroll: ScrollViewNode;
  card: CardNode;
  modal: ModalNode;
  accordion: AccordionNode;
  conditional: ConditionalNode;
  tabs: TabsNode;
  text: TextNode;
  stat: StatNode;
  image: ImageNode;
  input: InputNode;
  slider: SliderNode;
  textarea: TextareaNode;
  select: SelectNode;
  toggle: ToggleNode;
  button: ButtonNode;
  progress: ProgressNode;
  alert: AlertNode;
  list: ListViewNode;
  table: TableViewNode;
  navbar: NavbarNode;
  badge: BadgeNode;
  avatar: AvatarNode;
  divider: DividerNode;
};

export interface GraphEdge {
  id: string;
  fromNode: string;
  fromPort: string;
  toNode: string;
  toPort: string;
}

export interface PortDefinition {
  id: string;
  label: string;
  portType: PortType;
  accepts?: PortType[];
  color: string;
}

export interface NodePorts {
  inputs: PortDefinition[];
  outputs: PortDefinition[];
}

export interface SpecGraph {
  title: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type PresetKey =
  | 'counter'
  | 'cart'
  | 'form'
  | 'tasks'
  | 'inventory'
  | 'design_system'
  | 'hacker_news'
  | 'access_crm'
  | 'firebase_board';

export interface PresetDefinition extends SpecGraph {
  key: PresetKey;
  label: string;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  category: 'ViewModel' | 'Data & Lists' | 'Forms & Controls' | 'Architecture';
  description: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface Diagnostic {
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  nodeId?: string | null;
  edgeId?: string | null;
}

export interface VerificationResult {
  diagnostics: Diagnostic[];
  invalidEdgeIds: Set<string>;
  invalidNodeIds: Set<string>;
  errorCount: number;
  warningCount: number;
}

/* Large-Scale Solution / Project / Module / Cross-Graph Workflow Types */
export type ModuleKind = 'screen' | 'viewmodel' | 'component' | 'workflow';

export interface ModuleContractPort {
  name: string;
  kind: 'state' | 'collection' | 'computed' | 'predicate' | 'action' | 'view';
  portType: PortType;
}

export interface LeanUIModule {
  id: string;
  projectId: string;
  name: string;
  folder: string;
  kind: ModuleKind;
  description?: string;
  tags: string[];
  graph: SpecGraph;
  version?: number;
}

export interface LeanUIProject {
  id: string;
  name: string;
  namespace: string;
  description: string;
  color: string;
  references: string[];
  modules: LeanUIModule[];
}

export type WorkflowLinkKind = 'navigate' | 'event' | 'state_sync' | 'dependency';

export interface WorkflowLink {
  id: string;
  fromModuleId: string;
  fromPort: string;
  toModuleId: string;
  toPort: string;
  kind: WorkflowLinkKind;
  label: string;
}

export interface LeanUISolution {
  id: string;
  name: string;
  version: string;
  activeModuleId: string;
  projects: LeanUIProject[];
  workflows: WorkflowLink[];
}

export interface SolutionDiagnostic extends Diagnostic {
  projectId?: string;
  moduleId?: string;
  moduleName?: string;
}

export interface SolutionVerificationResult {
  diagnostics: SolutionDiagnostic[];
  moduleResults: Map<string, VerificationResult>;
  errorCount: number;
  warningCount: number;
  verifiedModuleCount: number;
  totalModuleCount: number;
  durationMs: number;
}
