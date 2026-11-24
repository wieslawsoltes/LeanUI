export type LeanType = 'Nat' | 'Int' | 'String' | 'Bool';
export type InferredType = LeanType | 'Unknown';
export type PortType = LeanType | 'Effect' | 'Event' | 'VNode' | 'AnyValue' | 'Display';

export type NodeCategory = 'viewmodel' | 'view';
export type ViewModelNodeKind = 'state' | 'computed' | 'action' | 'invariant';
export type ViewNodeKind = 'container' | 'text' | 'input' | 'button';
export type NodeKind = ViewModelNodeKind | ViewNodeKind;

export type ContainerTag = 'section' | 'div' | 'form' | 'main' | 'header';
export type ContainerLayout = 'col' | 'row';
export type ContainerStyleVariant = 'card' | 'plain';
export type TextTag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'badge';
export type InputType = 'text' | 'number' | 'checkbox';
export type ButtonVariant = 'primary' | 'secondary' | 'danger';

export interface BaseNode {
  id: string;
  category: NodeCategory;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
}

export interface StateNode extends BaseNode {
  category: 'viewmodel';
  kind: 'state';
  leanType: LeanType;
  initValue: string;
}

export interface ComputedNode extends BaseNode {
  category: 'viewmodel';
  kind: 'computed';
  leanType: LeanType;
  expr: string;
}

export interface ActionNode extends BaseNode {
  category: 'viewmodel';
  kind: 'action';
  expr: string;
}

export interface InvariantNode extends BaseNode {
  category: 'viewmodel';
  kind: 'invariant';
  expr: string;
}

export interface ContainerNode extends BaseNode {
  category: 'view';
  kind: 'container';
  tag: ContainerTag;
  layout: ContainerLayout;
  styleVariant: ContainerStyleVariant;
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

export interface ButtonNode extends BaseNode {
  category: 'view';
  kind: 'button';
  label: string;
  variant: ButtonVariant;
}

export type ViewModelNode = StateNode | ComputedNode | ActionNode | InvariantNode;
export type ViewNode = ContainerNode | TextNode | InputNode | ButtonNode;
export type GraphNode = ViewModelNode | ViewNode;

export type NodeByKindMap = {
  state: StateNode;
  computed: ComputedNode;
  action: ActionNode;
  invariant: InvariantNode;
  container: ContainerNode;
  text: TextNode;
  input: InputNode;
  button: ButtonNode;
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

export type PresetKey = 'counter' | 'cart' | 'form';

export interface PresetDefinition extends SpecGraph {
  key: PresetKey;
  label: string;
}

export type RuntimeValue = number | string | boolean;
export type RuntimeStateMap = Record<string, RuntimeValue>;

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
