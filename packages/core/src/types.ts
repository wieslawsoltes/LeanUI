export type LeanType = 'Nat' | 'Int' | 'String' | 'Bool';
export type InferredType = LeanType | 'List' | 'Unknown';
export type PortType = LeanType | 'List' | 'Effect' | 'Event' | 'VNode' | 'AnyValue' | 'Display';

export type NodeCategory = 'viewmodel' | 'view' | 'organization';
export type ViewModelNodeKind =
  | 'state'
  | 'collection'
  | 'computed'
  | 'predicate'
  | 'action'
  | 'invariant'
  | 'effect'
  | 'subprogram'
  | 'module_ref';
export type ViewNodeKind =
  | 'container'
  | 'conditional'
  | 'tabs'
  | 'text'
  | 'input'
  | 'textarea'
  | 'select'
  | 'toggle'
  | 'button'
  | 'progress'
  | 'alert'
  | 'list'
  | 'table';
export type OrganizationNodeKind = 'group' | 'reroute' | 'portal_out' | 'portal_in';
export type NodeKind = ViewModelNodeKind | ViewNodeKind | OrganizationNodeKind;

export type ContainerTag = 'section' | 'div' | 'form' | 'main' | 'header' | 'footer' | 'article';
export type ContainerLayout = 'col' | 'row' | 'grid';
export type ContainerStyleVariant = 'card' | 'plain' | 'bordered';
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
}

export interface InputNode extends BaseNode {
  category: 'view';
  kind: 'input';
  inputType: InputType;
  label: string;
  placeholder: string;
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

export type ViewModelNode =
  | StateNode
  | CollectionNode
  | ComputedNode
  | PredicateNode
  | ActionNode
  | InvariantNode
  | EffectNode
  | SubProgramNode
  | ModuleRefNode;

export type ViewNode =
  | ContainerNode
  | ConditionalNode
  | TabsNode
  | TextNode
  | InputNode
  | TextareaNode
  | SelectNode
  | ToggleNode
  | ButtonNode
  | ProgressNode
  | AlertNode
  | ListViewNode
  | TableViewNode;

export type OrganizationNode = GroupNode | RerouteNode | PortalOutNode | PortalInNode;

export type GraphNode = ViewModelNode | ViewNode | OrganizationNode;

export type NodeByKindMap = {
  state: StateNode;
  collection: CollectionNode;
  computed: ComputedNode;
  predicate: PredicateNode;
  action: ActionNode;
  invariant: InvariantNode;
  effect: EffectNode;
  subprogram: SubProgramNode;
  module_ref: ModuleRefNode;
  group: GroupNode;
  reroute: RerouteNode;
  portal_out: PortalOutNode;
  portal_in: PortalInNode;
  container: ContainerNode;
  conditional: ConditionalNode;
  tabs: TabsNode;
  text: TextNode;
  input: InputNode;
  textarea: TextareaNode;
  select: SelectNode;
  toggle: ToggleNode;
  button: ButtonNode;
  progress: ProgressNode;
  alert: AlertNode;
  list: ListViewNode;
  table: TableViewNode;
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

export type PresetKey = 'counter' | 'cart' | 'form' | 'tasks' | 'inventory';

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
