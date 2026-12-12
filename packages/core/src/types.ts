export type LeanType = 'Nat' | 'Int' | 'String' | 'Bool';
export type InferredType = LeanType | 'List' | 'Unknown';
export type PortType =
  | LeanType
  | 'List'
  | 'Effect'
  | 'Event'
  | 'VNode'
  | 'AnyValue'
  | 'Display'
  | 'Style'
  | 'Resource'
  | 'Template'
  | 'TemplateBinding'
  | 'TemplatePart'
  | 'TemplateTrigger'
  | 'LeanDecl'
  | 'DomainModel'
  | 'DomainMember'
  | 'DbSchemaPart'
  | 'ServiceContract'
  | 'ServiceMember'
  | 'Service'
  | 'DiBinding'
  | 'MockRule'
  | 'DrawShape'
  | 'DrawCmd'
  | 'DrawFlow'
  | 'Scene3D'
  | 'Camera3D'
  | 'Material3D'
  | 'DocBlock'
  | 'DocInline'
  | 'DocListItem'
  | 'DocTablePart'
  | 'DocStyle'
  | 'AudioSignal'
  | 'VideoStream'
  | 'MediaTimeline'
  | 'RibbonTab'
  | 'RibbonGroup'
  | 'RibbonItem'
  | 'ReportBand'
  | 'ReportPart'
  | 'FormSection'
  | 'FormField'
  | 'FormRule'
  | 'OfficePart'
  | 'OfficeDoc'
  | 'MathSignal'
  | 'PhysicsForce'
  | 'PhysicsBody'
  | 'Geometry3D'
  | 'Shader3D'
  | 'SchemaField'
  | 'SchemaConstraint'
  | 'DataSchema'
  | 'DataAdapter'
  | 'FsmAtom'
  | 'QueryOp'
  | 'StyleProp'
  | 'UiEvent'
  | 'ChartMark'
  | 'LeanAtom'
  | 'DcsTag'
  | 'DcsSignal'
  | 'DcsAlarm'
  | 'DcsMimic'
  | 'DcsLoop'
  | 'ShaderExpr'
  | 'ShaderUniform'
  | 'ShaderStage'
  | 'ShaderPipeline'
  | 'GpuBuffer'
  | 'DenseMatrix'
  | 'NumericWorkspace'
  | 'ComputeKernel'
  | 'DynamicSignal'
  | 'DynSysModel'
  | 'DesignPaint'
  | 'DesignEffect'
  | 'DesignLayout'
  | 'DesignVariable'
  | 'DesignLayer'
  | 'OsCapability'
  | 'OsWindow'
  | 'OsPermission'
  | 'HwDevice'
  | 'MobileTouch'
  | 'UiMotion'
  | 'UiRoute'
  | 'UiShortcut'
  | 'UiA11y'
  | 'UiLocale'
  | 'UiOverlay'
  | 'TestLocator'
  | 'TestStep'
  | 'TestAssert'
  | 'TestSnapshot'
  | 'TestFixture'
  | 'TestDriver'
  | 'TestScenario'
  | 'TestReport';

export type NodeCategory = 'lean' | 'viewmodel' | 'view' | 'organization' | 'design' | 'data' | 'template' | 'domain';
export type LeanNodeKind = 'lean_type' | 'lean_def' | 'lean_theorem' | 'lean_tactic' | 'lean_axiom_atom';
export type DomainNodeKind =
  | 'domain_entity'
  | 'domain_field'
  | 'db_mapping'
  | 'db_column'
  | 'service_contract'
  | 'service_class'
  | 'service_method'
  | 'di_container'
  | 'di_binding'
  | 'di_module'
  | 'mock_service'
  | 'mock_stub';
export type TemplateScopeNodeKind = 'tpl_prop' | 'tpl_resource' | 'tpl_part' | 'tpl_trigger' | 'tpl_root';
export type ViewModelNodeKind =
  | 'state'
  | 'collection'
  | 'computed'
  | 'predicate'
  | 'action'
  | 'state_machine'
  | 'validator'
  | 'invariant'
  | 'proof_rule'
  | 'effect'
  | 'subprogram'
  | 'module_ref'
  | 'math_const'
  | 'math_op'
  | 'fsm_state_atom'
  | 'dcs_signal_atom'
  | 'dcs_interlock_atom'
  | 'dcs_alarm_atom'
  | 'dcs_pid_controller'
  | 'dcs_process_plant'
  | 'dcs_control_loop'
  | 'shader_expr_atom'
  | 'shader_workgroup_atom'
  | 'shader_compute_stage'
  | 'matrix_op_atom'
  | 'compute_gpu_kernel_atom'
  | 'dynsys_signal_atom'
  | 'dynsys_block_atom'
  | 'matrix_script'
  | 'dynsys_subsystem'
  | 'ode_solver'
  | 'dynsys_model'
  | 'os_permission_atom'
  | 'mobile_touch_atom'
  | 'os_shell_controller'
  | 'mobile_sensor_hub'
  | 'os_notification_channel'
  | 'ui_route_atom'
  | 'ui_shortcut_atom'
  | 'ui_motion_controller'
  | 'ui_router_controller'
  | 'ui_a11y_i18n_controller'
  | 'ui_async_boundary'
  | 'ui_responsive_shell'
  | 'test_locator_atom'
  | 'test_action_atom'
  | 'test_assert_atom'
  | 'test_snapshot_atom'
  | 'test_fixture_atom'
  | 'test_driver_atom'
  | 'test_scenario'
  | 'test_suite'
  | 'test_e2e_flow'
  | 'test_visual_oracle'
  | 'test_fuzz_explorer';
export type DataNodeKind =
  | 'datasource'
  | 'data_query'
  | 'query_op_atom'
  | 'schema_field'
  | 'schema_relation'
  | 'schema_index'
  | 'data_seed'
  | 'data_schema'
  | 'custom_datasource'
  | 'data_migration'
  | 'dcs_tag_atom'
  | 'dcs_historian'
  | 'shader_uniform_atom'
  | 'shader_buffer_atom'
  | 'matrix_array_atom'
  | 'numeric_workspace'
  | 'os_clipboard_atom'
  | 'os_picker_atom'
  | 'hw_device_atom'
  | 'hw_peripheral_hub';
export type DesignNodeKind =
  | 'style'
  | 'resource'
  | 'control_template'
  | 'shape_2d'
  | 'drawing_context'
  | 'draw_cmd_2d'
  | 'draw_group_2d'
  | 'model_3d'
  | 'light_3d'
  | 'transform_3d'
  | 'camera_3d'
  | 'material_3d'
  | 'doc_section'
  | 'doc_paragraph'
  | 'doc_table'
  | 'doc_callout'
  | 'doc_inline'
  | 'doc_list_item'
  | 'doc_table_row'
  | 'doc_fragment'
  | 'doc_style'
  | 'audio_clip'
  | 'audio_dsp'
  | 'video_clip'
  | 'video_dsp'
  | 'ribbon_tab'
  | 'ribbon_group'
  | 'ribbon_button'
  | 'ribbon_gallery'
  | 'report_band'
  | 'report_field'
  | 'report_chart'
  | 'form_section'
  | 'form_field'
  | 'office_sheet'
  | 'office_slide'
  | 'office_section'
  | 'physics_force'
  | 'physics_body'
  | 'mesh_vertex_3d'
  | 'shader_op_3d'
  | 'audio_osc'
  | 'video_pixel_op'
  | 'ribbon_command'
  | 'office_cell'
  | 'office_run'
  | 'form_rule'
  | 'style_prop_atom'
  | 'ui_event_atom'
  | 'chart_series_atom'
  | 'audio_sample_atom'
  | 'video_frame_atom'
  | 'dcs_mimic_atom'
  | 'dcs_mimic_screen'
  | 'shader_vertex_attr_atom'
  | 'shader_vertex_stage'
  | 'shader_fragment_stage'
  | 'shader_pipeline'
  | 'ui_shader_effect'
  | 'design_paint_atom'
  | 'design_effect_atom'
  | 'design_vector_atom'
  | 'design_layout_atom'
  | 'design_variable_atom'
  | 'design_frame'
  | 'design_text'
  | 'design_component'
  | 'design_instance'
  | 'design_page'
  | 'os_window_atom'
  | 'ui_animation_atom'
  | 'ui_a11y_atom'
  | 'ui_locale_atom'
  | 'ui_breakpoint_atom'
  | 'ui_overlay_atom';
export type ViewNodeKind =
  | 'container'
  | 'grid'
  | 'split_view'
  | 'scroll'
  | 'card'
  | 'modal'
  | 'drawer'
  | 'accordion'
  | 'conditional'
  | 'tabs'
  | 'text'
  | 'stat'
  | 'chart'
  | 'code_block'
  | 'image'
  | 'input'
  | 'slider'
  | 'date_picker'
  | 'color_picker'
  | 'rating'
  | 'chip_group'
  | 'textarea'
  | 'select'
  | 'toggle'
  | 'button'
  | 'progress'
  | 'stepper'
  | 'breadcrumb'
  | 'alert'
  | 'list'
  | 'table'
  | 'tree_view'
  | 'navbar'
  | 'nav_rail'
  | 'command_bar'
  | 'dock_layout'
  | 'dock_pane'
  | 'tab_view'
  | 'tab_page'
  | 'badge'
  | 'avatar'
  | 'divider'
  | 'templated_control'
  | 'canvas_2d'
  | 'viewport_3d'
  | 'rich_document'
  | 'audio_editor'
  | 'video_editor'
  | 'ribbon'
  | 'report_document'
  | 'form_builder'
  | 'office_document'
  | 'physics_world'
  | 'ui_atom'
  | 'db_workbench'
  | 'hmi_dcs_console'
  | 'hmi_trend_historian'
  | 'ui_shader_surface'
  | 'shader_compute_studio'
  | 'matrix_workbench_view'
  | 'dynsys_scope_view'
  | 'design_artboard_view'
  | 'design_system_board'
  | 'os_integration_workbench'
  | 'hw_mobile_workbench'
  | 'ui_virtual_list'
  | 'ui_framework_workbench'
  | 'test_workbench_view';
export type OrganizationNodeKind =
  | 'group'
  | 'reroute'
  | 'portal_out'
  | 'portal_in'
  | 'app_preview'
  | 'template_preview';
export type NodeKind =
  | LeanNodeKind
  | DomainNodeKind
  | ViewModelNodeKind
  | DataNodeKind
  | DesignNodeKind
  | TemplateScopeNodeKind
  | ViewNodeKind
  | OrganizationNodeKind;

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

/* Visual Logic, Expression & Lean 4 Tactic Proof Sub-Graph IR */
export type LogicNodeKind =
  | 'ref'
  | 'literal'
  | 'leanCall'
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'mod'
  | 'pow'
  | 'concat'
  | 'min'
  | 'max'
  | 'abs'
  | 'clamp'
  | 'gcd'
  | 'isEven'
  | 'between'
  | 'eq'
  | 'ne'
  | 'lt'
  | 'le'
  | 'gt'
  | 'ge'
  | 'and'
  | 'or'
  | 'not'
  | 'implies'
  | 'iff'
  | 'xor'
  | 'ite'
  | 'coalesce'
  | 'strLen'
  | 'strContains'
  | 'strStartsWith'
  | 'strEndsWith'
  | 'strUpper'
  | 'strLower'
  | 'strTrim'
  | 'strReplace'
  | 'strSlice'
  | 'listLen'
  | 'listCount'
  | 'listSum'
  | 'listAvg'
  | 'listAny'
  | 'listAll'
  | 'listMin'
  | 'listMax'
  | 'listPush'
  | 'listPop'
  | 'listRemoveAt'
  | 'listTake'
  | 'listReverse'
  | 'listClear'
  | 'listFilter'
  | 'listMap'
  | 'matchExpr'
  | 'tactic_intro'
  | 'tactic_simp'
  | 'tactic_omega'
  | 'tactic_decide'
  | 'tactic_cases'
  | 'tactic_induction'
  | 'tactic_rw'
  | 'tactic_have'
  | 'tactic_apply'
  | 'tactic_exact'
  | 'tactic_constructor'
  | 'tactic_rfl'
  | 'tactic_custom'
  | 'tactic_qed'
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
  /** For `leanCall` (Lean def name) or `tactic_*` (tactic arguments/expression). */
  tacticArg?: string;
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

export type NodeSizingMode = 'hug' | 'auto' | 'fixed';
export type AutoSizeDensity = 'compact' | 'comfortable' | 'expanded';
export type PreviewViewportPreset = 'custom' | 'compact' | 'mobile' | 'tablet' | 'desktop' | 'wide';
export type PreviewResizeFitMode = 'reflow' | 'scale';
export type ResizeHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/** Copy-on-Write structural override entry applied against an immutable AtomicBlockPrototype. */
export interface AtomicBlockOverride {
  nodeId: string;
  patch?: Record<string, unknown>;
  removed?: boolean;
}

/**
 * Large-scale O(1) Copy-on-Write reference linking any complex node to its immutable
 * canonical (or user-forked) Atomic Block Prototype while supporting on-the-fly cloning & editing.
 */
export interface AtomicBlockReference {
  /** Immutable prototype blueprint ID (e.g. "proto:button" or "proto:custom:MyCard_1"). */
  prototypeId: string;
  /** Version counter of the prototype at bind/clone time for fast drift detection. */
  prototypeVersion: number;
  /** Original immutable prototype ID preserved whenever this block has been cloned/detached on the fly. */
  clonedFromId?: string;
  /** True once cloned/detached for local editing while keeping the original reference untouched. */
  isCloned?: boolean;
  /** Sparse property overrides applied lazily over the shared prototype (O(k) memory). */
  overrides?: AtomicBlockOverride[];
  /** Materialized editable atomic SpecGraph created lazily on-demand (Copy-on-Write). */
  customAtomicGraph?: SpecGraph;
}

/** Non-destructive Vector Design Mode overrides so ANY LeanUI node can be visually styled, laid out, audited & exported to Figma without refactoring its schema or altering Graph Canvas card size. */
export interface NodeDesignMeta {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWeight?: number;
  cornerRadius?: number;
  opacity?: number;
  fontSize?: number;
  fontWeight?: number;
  layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  itemSpacing?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  shadowElevation?: 'none' | 'sm' | 'md' | 'lg' | 'glass';
  boundFillVar?: string;
}

export interface BaseNode {
  id: string;
  category: NodeCategory;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
  /** Optional explicit width in world pixels (when resized or auto-sized). */
  width?: number;
  /** Optional explicit height in world pixels (when resized or auto-sized). */
  height?: number;
  /** Graph Canvas card width override for nodes whose `width`/`height` store Design Artboard pixel dimensions. */
  cardWidth?: number;
  /** Graph Canvas card height override for nodes whose `width`/`height` store Design Artboard pixel dimensions. */
  cardHeight?: number;
  /** Non-destructive Vector Design Mode styling/layout overrides (enables full Design Mode on all existing LeanUI nodes without refactoring). */
  designMeta?: NodeDesignMeta;
  /** Optional lossless serialized Vector Studio node/document metadata for Graph <-> Vector bidirectional sync. */
  vectorData?: string;
  /** Sizing strategy: 'hug' wraps tightly, 'auto' fits content smartly, 'fixed' honors manual W/H. */
  sizingMode?: NodeSizingMode;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  /** Keep width:height ratio locked during resize (Shift temporarily toggles mid-drag). */
  aspectRatioLocked?: boolean;
  /** Prevent accidental resizing on canvas until unlocked. */
  sizeLocked?: boolean;
  /** Universal Copy-on-Write reference to the immutable atomic block blueprint (editable & clonable on the fly). */
  atomicBlockRef?: AtomicBlockReference;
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

export type ResourceTokenKind = 'color' | 'length' | 'font' | 'radius' | 'shadow' | 'string' | 'number';

export interface ResourceToken {
  key: string;
  kind: ResourceTokenKind;
  value: string;
  darkValue?: string;
  description?: string;
}

export interface StyleTokenNode extends BaseNode {
  category: 'design';
  kind: 'style';
  tokenName: string;
  /** Optional parent style token name to inherit colors/spacing from. */
  extendsToken?: string;
  bgHex: string;
  fgHex: string;
  accentHex: string;
  borderHex: string;
  radiusPx: number;
  paddingPx: number;
  fontSizePx: number;
  fontFamily?: string;
  density?: 'compact';
  minContrastX10: number;
}

export interface ResourceBundleNode extends BaseNode {
  category: 'design';
  kind: 'resource';
  locales: string[];
  entries: ResourceEntry[];
  /** Optional typed Design & Theme Resource Dictionary tokens usable via `{res:key}` in Control Templates & Views. */
  tokens?: ResourceToken[];
}

/* Templated Control Blueprint (`ControlTemplate` with TemplateBinding, Resources & Visual State Triggers) */
export type TemplatePropType = 'String' | 'Nat' | 'Bool' | 'Color';

export interface TemplatePropDef {
  name: string;
  propType: TemplatePropType;
  defaultValue: string;
  /** Binding direction: 'oneWay' (read-only) or 'twoWay' (inner controls write back to bound parent state). */
  mode?: 'oneWay' | 'twoWay';
}

export type ControlTemplatePartKind =
  | 'border'
  | 'stack'
  | 'row'
  | 'text'
  | 'badge'
  | 'icon'
  | 'progress'
  | 'button'
  | 'content_presenter'
  | 'divider';

export interface ControlTemplatePart {
  id: string;
  kind: ControlTemplatePartKind;
  /** Supports `{tpl:propName}`, `{res:tokenKey}`, and `{stateField}` interpolation! */
  text?: string;
  bg?: string;
  fg?: string;
  border?: string;
  radius?: string;
  padding?: string;
  fontSize?: string;
  valueExpr?: string;
  visibleProp?: string;
  /** Optional named event emitted by button parts (defaults to 'onClick'). */
  eventName?: string;
}

export interface ControlTemplateStateTrigger {
  state: 'hover' | 'active' | 'disabled' | 'checked';
  bg?: string;
  fg?: string;
  border?: string;
  opacity?: number;
}

export type ControlTemplateGraphNodeKind =
  | 'tpl_prop'
  | 'tpl_resource'
  | 'tpl_part'
  | 'tpl_trigger'
  | 'tpl_root';

export interface ControlTemplateGraphNode {
  id: string;
  kind: ControlTemplateGraphNodeKind;
  x: number;
  y: number;
  label?: string;
  /* tpl_prop fields */
  propName?: string;
  propType?: TemplatePropType;
  defaultValue?: string;
  /* tpl_resource fields */
  resourceKey?: string;
  /* tpl_part fields */
  partId?: string;
  partKind?: ControlTemplatePartKind;
  text?: string;
  bg?: string;
  fg?: string;
  border?: string;
  radius?: string;
  padding?: string;
  fontSize?: string;
  valueExpr?: string;
  visibleProp?: string;
  /* tpl_trigger fields */
  triggerState?: 'hover' | 'active' | 'disabled' | 'checked';
  triggerOpacity?: number;
}

export interface ControlTemplateGraphEdge {
  id: string;
  fromNode: string;
  fromPort: string;
  toNode: string;
  toPort: string;
}

export interface ControlTemplateGraph {
  nodes: ControlTemplateGraphNode[];
  edges: ControlTemplateGraphEdge[];
}

export type ControlTemplateRootContainer =
  | 'border'
  | 'stack'
  | 'row'
  | 'grid'
  | 'scroll'
  | 'card'
  | 'panel'
  | 'button';

export type ControlTemplateRootAlign = 'stretch' | 'start' | 'center' | 'end';

export interface ControlTemplateNode extends BaseNode {
  category: 'design';
  kind: 'control_template';
  templateName: string;
  targetKind: 'custom' | 'button' | 'card' | 'stat' | 'badge' | 'banner' | 'ribbon';
  /** Root container element & layout hosting the template's visual parts (default: 'border'). */
  rootContainer?: ControlTemplateRootContainer;
  rootGapPx?: number;
  rootColumns?: number;
  rootMaxHeightPx?: number;
  rootAlign?: ControlTemplateRootAlign;
  rootBg?: string;
  rootFg?: string;
  rootBorder?: string;
  rootRadius?: string;
  rootPadding?: string;
  description?: string;
  props: TemplatePropDef[];
  parts: ControlTemplatePart[];
  /** Custom named Event ports exposed on TemplatedControl instances (in addition to default 'onClick'). */
  events?: string[];
  stateTriggers?: ControlTemplateStateTrigger[];
  /** Optional saved legacy dialog layout. */
  templateGraph?: ControlTemplateGraph;
  /** Saved full main-canvas SpecGraph (with groups, reroutes, portals, layout) when editing visually on the Studio canvas. */
  templateSpecGraph?: SpecGraph;
}

/* First-Class Main-Canvas Nodes for ControlTemplate Visual Scope (Full Studio Canvas Parity) */
export interface TplPropNode extends BaseNode {
  category: 'template';
  kind: 'tpl_prop';
  propName: string;
  propType: TemplatePropType;
  defaultValue: string;
  sampleValue?: string;
  mode?: 'oneWay' | 'twoWay';
}

export interface TplResourceNode extends BaseNode {
  category: 'template';
  kind: 'tpl_resource';
  resourceKey: string;
}

export interface TplPartNode extends BaseNode {
  category: 'template';
  kind: 'tpl_part';
  partKind: ControlTemplatePartKind;
  text?: string;
  bg?: string;
  fg?: string;
  border?: string;
  radius?: string;
  padding?: string;
  fontSize?: string;
  valueExpr?: string;
  visibleProp?: string;
  eventName?: string;
}

export interface TplTriggerNode extends BaseNode {
  category: 'template';
  kind: 'tpl_trigger';
  triggerState: 'hover' | 'active' | 'disabled' | 'checked';
  bg?: string;
  fg?: string;
  border?: string;
  opacity?: number;
}

export interface TplRootNode extends BaseNode {
  category: 'template';
  kind: 'tpl_root';
  templateName: string;
  targetKind: 'custom' | 'button' | 'card' | 'stat' | 'badge' | 'banner' | 'ribbon';
  rootContainer?: ControlTemplateRootContainer;
  rootGapPx?: number;
  rootColumns?: number;
  rootMaxHeightPx?: number;
  rootAlign?: ControlTemplateRootAlign;
  rootBg?: string;
  rootFg?: string;
  rootBorder?: string;
  rootRadius?: string;
  rootPadding?: string;
  events?: string[];
  description?: string;
}

/* Full Lean 4 Proof Language Layer (Inductive/Structure/Class, Pure Defs, Theorems/Tactics, Macros) */
export type LeanTypeDeclKind = 'inductive' | 'structure' | 'abbrev' | 'class';
export type LeanDefDeclKind = 'def' | 'partial_def' | 'noncomputable_def' | 'instance' | 'opaque';
export type LeanTheoremDeclKind = 'theorem' | 'lemma' | 'example' | 'axiom';
export type LeanTacticDeclKind = 'macro' | 'syntax' | 'notation' | 'simp_attr';

export interface LeanTypeNode extends BaseNode {
  category: 'lean';
  kind: 'lean_type';
  declKind: LeanTypeDeclKind;
  typeParams: string;
  body: string;
  derivingList: string;
  namespaceName?: string;
  docComment?: string;
}

export interface LeanDefParam {
  name: string;
  type: string;
}

export interface LeanDefNode extends BaseNode {
  category: 'lean';
  kind: 'lean_def';
  declKind: LeanDefDeclKind;
  params: string;
  returnType: string;
  body: string;
  terminationBy?: string;
  attributes?: string;
  /** Optional ExprEngine-compatible expression for live JS app execution (if omitted, simple Lean bodies auto-evaluate). */
  appExpr?: string;
  docComment?: string;
}

export interface LeanTheoremNode extends BaseNode {
  category: 'lean';
  kind: 'lean_theorem';
  declKind: LeanTheoremDeclKind;
  params: string;
  statement: string;
  proofMode: 'tactic' | 'term';
  tactics: string;
  openNamespaces?: string;
  /** Optional external Lake module imports (emitted in native Lake mode). */
  customImports?: string[];
  attributes?: string;
  description?: string;
  /** Visual tactic pipeline graph editable inside the Visual Logic/Proof Editor (`ƒ`). */
  logicGraph?: LogicGraph;
}

export interface LeanTacticNode extends BaseNode {
  category: 'lean';
  kind: 'lean_tactic';
  declKind: LeanTacticDeclKind;
  pattern: string;
  expansion: string;
  description?: string;
}

/* Extended Complex Logic Nodes on Canvas (FSM & Multi-Rule Validator) */
export interface StateMachineTransition {
  from: string;
  event: string;
  to: string;
  guardExpr?: string;
}

export interface StateMachineNode extends BaseNode {
  category: 'viewmodel';
  kind: 'state_machine';
  states: string[];
  initialState: string;
  terminalStates?: string[];
  transitions: StateMachineTransition[];
}

export interface ValidationRuleItem {
  label: string;
  expr: string;
  message: string;
}

export interface ValidatorNode extends BaseNode {
  category: 'viewmodel';
  kind: 'validator';
  rules: ValidationRuleItem[];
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
  /** Typed wires on this node are resolved to the selected node in the imported module. */
  binding?: { nodeId: string; ports: NodePorts };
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

export interface AppPreviewNode extends BaseNode {
  category: 'organization';
  kind: 'app_preview';
  /** Empty = live preview of active module; otherwise Solution module ID. */
  targetModuleId?: string;
  targetModuleName?: string;
  previewWidth: number;
  previewHeight: number;
  previewScale: number;
  interactive: boolean;
  showChrome?: boolean;
  /** Responsive device viewport preset ('custom' | 'compact' | 'mobile' | 'tablet' | 'desktop' | 'wide'). */
  viewportPreset?: PreviewViewportPreset;
  /** How resizing affects live UI: 'reflow' (responsive container) or 'scale' (proportional zoom). */
  resizeFitMode?: PreviewResizeFitMode;
}

export interface TemplatePreviewNode extends BaseNode {
  category: 'organization';
  kind: 'template_preview';
  /** Optional explicit ControlTemplate node ID; auto-binds if wired to `template` input port. */
  templateId?: string;
  templateName?: string;
  simState: 'normal' | 'hover' | 'active' | 'disabled' | 'checked';
  previewWidth: number;
  previewHeight: number;
  showSlotSample: boolean;
  propOverrides?: Record<string, string>;
  viewportPreset?: PreviewViewportPreset;
}

/* View Layer Nodes */
export interface ContainerNode extends BaseNode {
  category: 'view';
  kind: 'container';
  tag: ContainerTag;
  layout: ContainerLayout;
  /** Optional responsive layout override on mobile viewports (<= 540px). */
  mobileLayout?: ContainerLayout;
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

export type RouteTransitionKind = 'none' | 'fade' | 'slide' | 'modal';

export interface ButtonNode extends BaseNode {
  category: 'view';
  kind: 'button';
  label: string;
  variant: ButtonVariant;
  resourceKey?: string;
  /** Optional named event emitted when used inside a ControlTemplate (defaults to 'onClick'). */
  eventName?: string;
  /** Optional target Solution Module ID to navigate to on click in Prototype / Multi-Screen apps. */
  navigateToModuleId?: string;
  routeTransition?: RouteTransitionKind;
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

/* Expanded Visual Layer UI Elements (12 new widgets + Templated Control instance) */
export interface GridNode extends BaseNode {
  category: 'view';
  kind: 'grid';
  columns: number;
  /** Optional responsive column count on mobile viewports (<= 540px). */
  smColumns?: number;
  /** Optional responsive column count on tablet viewports (<= 860px). */
  mdColumns?: number;
  minColWidthPx: number;
  gapPx: number;
}

export interface SplitViewNode extends BaseNode {
  category: 'view';
  kind: 'split_view';
  orientation: 'horizontal' | 'vertical';
  /** Optional responsive orientation on mobile viewports (defaults to 'vertical'). */
  mobileLayout?: 'horizontal' | 'vertical';
  ratioPercent: number;
}

export interface DrawerNode extends BaseNode {
  category: 'view';
  kind: 'drawer';
  title: string;
  side: 'left' | 'right' | 'bottom';
  sizePx: number;
  closable: boolean;
}

export type ChartKind = 'bar' | 'line' | 'donut' | 'sparkline';

export interface ChartNode extends BaseNode {
  category: 'view';
  kind: 'chart';
  chartType: ChartKind;
  title: string;
  labelField: string;
  valueField: string;
  accentHex: string;
  heightPx: number;
}

export interface StepperNode extends BaseNode {
  category: 'view';
  kind: 'stepper';
  steps: string[];
  orientation: 'horizontal' | 'vertical';
}

export interface BreadcrumbNode extends BaseNode {
  category: 'view';
  kind: 'breadcrumb';
  items: string[];
  separator: string;
}

export interface ChipGroupNode extends BaseNode {
  category: 'view';
  kind: 'chip_group';
  label: string;
  options: string[];
}

export interface DatePickerNode extends BaseNode {
  category: 'view';
  kind: 'date_picker';
  label: string;
  mode: 'date' | 'time' | 'datetime-local';
  minDate?: string;
  maxDate?: string;
}

export interface ColorPickerNode extends BaseNode {
  category: 'view';
  kind: 'color_picker';
  label: string;
  presets: string[];
  showContrastBadge: boolean;
}

export interface RatingNode extends BaseNode {
  category: 'view';
  kind: 'rating';
  label: string;
  maxStars: number;
  readonly: boolean;
}

export interface CodeBlockNode extends BaseNode {
  category: 'view';
  kind: 'code_block';
  title: string;
  language: 'lean4' | 'typescript' | 'json' | 'html';
  staticCode: string;
  showLineNumbers: boolean;
}

export interface TreeItemDef {
  id: string;
  label: string;
  parentId?: string;
  badge?: string;
}

export interface TreeViewNode extends BaseNode {
  category: 'view';
  kind: 'tree_view';
  title: string;
  items: TreeItemDef[];
}

export interface TemplatedControlNode extends BaseNode {
  category: 'view';
  kind: 'templated_control';
  templateName?: string;
  propValues: Record<string, string>;
  /** Extra named Event output ports mirroring the wired ControlTemplate's `events[]` (e.g. 'onConfirm', 'onDismiss'). */
  templateEvents?: string[];
  ariaLabel?: string;
  navigateToModuleId?: string;
  routeTransition?: RouteTransitionKind;
}

/* Navigation, Docking & Tabbed Views Controls (6 enterprise workspace controls) */
export interface NavRailItemDef {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  route?: string;
}

export interface NavRailNode extends BaseNode {
  category: 'view';
  kind: 'nav_rail';
  brand: string;
  variant: 'sidebar' | 'rail' | 'bottom';
  items: NavRailItemDef[];
  collapsible: boolean;
  defaultCollapsed: boolean;
  widthPx: number;
  resourceKey?: string;
}

export interface CommandBarItemDef {
  id: string;
  label: string;
  icon?: string;
  shortcut?: string;
  variant?: 'default' | 'primary' | 'danger';
}

export interface CommandBarNode extends BaseNode {
  category: 'view';
  kind: 'command_bar';
  title: string;
  subtitle?: string;
  items: CommandBarItemDef[];
  showSearch: boolean;
  searchPlaceholder?: string;
  sticky: boolean;
  resourceKey?: string;
}

export interface DockLayoutNode extends BaseNode {
  category: 'view';
  kind: 'dock_layout';
  title: string;
  leftSizePx: number;
  rightSizePx: number;
  bottomSizePx: number;
  showLeft: boolean;
  showRight: boolean;
  showBottom: boolean;
  resizable: boolean;
  minHeightPx: number;
}

export type DockPaneZone = 'left' | 'center' | 'right' | 'bottom' | 'floating';

export interface DockPaneNode extends BaseNode {
  category: 'view';
  kind: 'dock_pane';
  title: string;
  zone: DockPaneZone;
  icon?: string;
  badge?: string;
  closable: boolean;
  collapsible: boolean;
  floatable: boolean;
}

export interface TabViewItemDef {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  closable?: boolean;
}

export type TabViewVariant = 'underline' | 'pills' | 'cards' | 'segmented' | 'vertical';

export interface TabViewNode extends BaseNode {
  category: 'view';
  kind: 'tab_view';
  variant: TabViewVariant;
  tabPosition: 'top' | 'left' | 'bottom';
  tabs: TabViewItemDef[];
  closable: boolean;
  addable: boolean;
  scrollable: boolean;
}

export interface TabPageNode extends BaseNode {
  category: 'view';
  kind: 'tab_page';
  title: string;
  icon?: string;
  badge?: string;
  closable: boolean;
  disabled: boolean;
  layout: 'col' | 'row' | 'grid';
}

export type LeanNode = LeanTypeNode | LeanDefNode | LeanTheoremNode | LeanTacticNode | LeanAxiomAtomNode;

/* =========================================================================
 * AUTOMATED TESTING, VISUAL DIFF, TREE DIFF & E2E GRAPH MODEL (12 KINDS)
 * 6 Tier 0 Atomic Primitives + 5 Tier 1 Composites + 1 Tier 2 View
 * ========================================================================= */

export type TestLocatorStrategy = 'testId' | 'role' | 'label' | 'nodeId' | 'text' | 'css' | 'a11yName';
export type TestActionOp =
  | 'click'
  | 'doubleClick'
  | 'type'
  | 'clear'
  | 'toggle'
  | 'select'
  | 'pressKey'
  | 'hover'
  | 'scroll'
  | 'dispatch'
  | 'setState'
  | 'wait'
  | 'resizeViewport'
  | 'navigate';
export type TestAssertOp =
  | 'stateEquals'
  | 'exprHolds'
  | 'textContains'
  | 'textEquals'
  | 'visible'
  | 'hidden'
  | 'enabled'
  | 'disabled'
  | 'countEquals'
  | 'invariantHolds'
  | 'a11yContrast'
  | 'zeroErrors'
  | 'noOverflow';
export type TestSnapshotKind = 'visual_raster' | 'ui_tree' | 'logic_tree' | 'tui_buffer' | 'a11y_tree';
export type TestExecutionMode =
  | 'unit'
  | 'headless_ui'
  | 'visual_diff'
  | 'e2e'
  | 'tui_headless'
  | 'a11y_audit'
  | 'property_fuzz';

export interface TestLocatorAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_locator_atom';
  strategy: TestLocatorStrategy;
  selector: string;
  role?: string;
  nth?: number;
  targetNodeId?: string;
  description?: string;
}

export interface TestActionAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_action_atom';
  actionOp: TestActionOp;
  targetSelector: string;
  value?: string;
  stateField?: string;
  actionName?: string;
  delayMs?: number;
  description?: string;
}

export interface TestAssertAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_assert_atom';
  assertOp: TestAssertOp;
  targetSelector?: string;
  expr?: string;
  expected?: string;
  message?: string;
}

export interface TestSnapshotAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_snapshot_atom';
  snapshotKind: TestSnapshotKind;
  baselineKey: string;
  maxPixelDiffPct: number;
  viewportWidth: number;
  viewportHeight: number;
  theme: 'dark' | 'light';
  ignoreRegions?: string[];
}

export interface TestFixtureAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_fixture_atom';
  initialStateJson: string;
  locale: string;
  viewportPreset: 'desktop' | 'tablet' | 'mobile';
  deterministicSeed: number;
  mockOverridesJson?: string;
}

export interface TestDriverAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_driver_atom';
  mode: TestExecutionMode;
  timeoutMs: number;
  retries: number;
  captureTrace: boolean;
  captureVisualFrames: boolean;
  targetFrameworkHint?: string;
}

export interface TestScenarioStepDef {
  id: string;
  kind: 'action' | 'assert' | 'snapshot' | 'wait';
  label: string;
  locatorStrategy?: TestLocatorStrategy;
  selector?: string;
  actionOp?: TestActionOp;
  actionName?: string;
  stateField?: string;
  value?: string;
  assertOp?: TestAssertOp;
  expr?: string;
  expected?: string;
  snapshotKind?: TestSnapshotKind;
  baselineKey?: string;
  maxPixelDiffPct?: number;
}

export interface TestScenarioNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_scenario';
  title: string;
  mode: TestExecutionMode;
  targetModuleId?: string;
  tags: string[];
  priority: 'critical' | 'high' | 'normal' | 'low';
  viewportPreset: 'desktop' | 'tablet' | 'mobile';
  steps: TestScenarioStepDef[];
  subGraph?: SpecGraph;
}

export interface TestSuiteNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_suite';
  title: string;
  description?: string;
  targetModuleIds: string[];
  preferredFrameworks: Record<string, { unit?: string; ui?: string; e2e?: string }>;
  minCoveragePct: number;
  enableJUnitXml: boolean;
  enableSarif: boolean;
  enableHtmlReport: boolean;
  subGraph?: SpecGraph;
}

export interface TestE2EFlowNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_e2e_flow';
  title: string;
  startModuleId?: string;
  screenTransitions: Array<{ fromModule: string; action: string; toModule: string; assertText?: string }>;
  viewportMatrix: Array<'desktop' | 'tablet' | 'mobile'>;
  captureVideoTrace: boolean;
  subGraph?: SpecGraph;
}

export interface TestVisualOracleNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_visual_oracle';
  title: string;
  baselineKey: string;
  compareVisualRaster: boolean;
  compareUiTree: boolean;
  compareLogicTree: boolean;
  compareTuiGrid: boolean;
  maxPixelDiffPct: number;
  strictLayoutBounds: boolean;
  subGraph?: SpecGraph;
}

export interface TestFuzzExplorerNode extends BaseNode {
  category: 'viewmodel';
  kind: 'test_fuzz_explorer';
  title: string;
  iterations: number;
  maxStepsPerRun: number;
  seed: number;
  shrinkCounterexample: boolean;
  checkInvariantsEveryStep: boolean;
  subGraph?: SpecGraph;
}

export interface TestWorkbenchViewNode extends BaseNode {
  category: 'view';
  kind: 'test_workbench_view';
  title: string;
  widthPx: number;
  heightPx: number;
  showVisualDiff: boolean;
  showTreeDiff: boolean;
  showCoverage: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

export interface LeanUITestScenario {
  id: string;
  title: string;
  description?: string;
  mode: TestExecutionMode;
  moduleId?: string;
  moduleName?: string;
  tags: string[];
  priority: 'critical' | 'high' | 'normal' | 'low';
  viewportPreset: 'desktop' | 'tablet' | 'mobile';
  initialState?: Record<string, unknown>;
  steps: TestScenarioStepDef[];
  fuzzIterations?: number;
  fuzzSeed?: number;
  autoGenerated?: boolean;
}

export interface LeanUITestSuite {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  scenarios: LeanUITestScenario[];
  targetFrameworks?: Record<string, { unit?: string; e2e?: string }>;
}

export interface UiTreeSnapshotNode {
  id: string;
  kind: string;
  name: string;
  role: string;
  label: string;
  text: string;
  visible: boolean;
  disabled: boolean;
  bounds: { x: number; y: number; width: number; height: number };
  styleSummary: Record<string, string>;
  a11yName: string;
  children: UiTreeSnapshotNode[];
}

export interface LogicTreeSnapshot {
  moduleName: string;
  states: Record<string, unknown>;
  computed: Record<string, unknown>;
  invariants: Array<{ id: string; name: string; expr: string; holds: boolean }>;
  actions: Array<{ id: string; name: string; expr: string; guarded: boolean; enabled: boolean }>;
  edgeCount: number;
}

export interface TestBaselineSnapshot {
  key: string;
  moduleId?: string;
  moduleName: string;
  viewportWidth: number;
  viewportHeight: number;
  theme: 'dark' | 'light';
  capturedAt: string;
  uiTree: UiTreeSnapshotNode[];
  logicTree: LogicTreeSnapshot;
  rasterWidth: number;
  rasterHeight: number;
  /** Compact base64-encoded RGBA or run-length compressed raster checksum + preview SVG */
  rasterSvg: string;
  rasterHash: string;
  /** Downsampled deterministic RGBA pixel array (Uint8 values) for exact pixel-by-pixel diffing */
  rasterPixels: number[];
  tuiPlainText?: string;
}

export type ViewModelNode =
  | StateNode
  | CollectionNode
  | ComputedNode
  | PredicateNode
  | ActionNode
  | StateMachineNode
  | ValidatorNode
  | InvariantNode
  | ProofRuleNode
  | EffectNode
  | SubProgramNode
  | ModuleRefNode
  | MathConstNode
  | MathOpNode
  | FsmStateAtomNode
  | DcsSignalAtomNode
  | DcsInterlockAtomNode
  | DcsAlarmAtomNode
  | DcsPidControllerNode
  | DcsProcessPlantNode
  | DcsControlLoopNode
  | ShaderExprAtomNode
  | ShaderWorkgroupAtomNode
  | ShaderComputeStageNode
  | MatrixOpAtomNode
  | ComputeGpuKernelAtomNode
  | DynSysSignalAtomNode
  | DynSysBlockAtomNode
  | MatrixScriptNode
  | DynSysSubsystemNode
  | OdeSolverNode
  | DynSysModelNode
  | OsPermissionAtomNode
  | MobileTouchAtomNode
  | OsShellControllerNode
  | MobileSensorHubNode
  | OsNotificationChannelNode
  | UiRouteAtomNode
  | UiShortcutAtomNode
  | UiMotionControllerNode
  | UiRouterControllerNode
  | UiA11yI18nControllerNode
  | UiAsyncBoundaryNode
  | UiResponsiveShellNode
  | TestLocatorAtomNode
  | TestActionAtomNode
  | TestAssertAtomNode
  | TestSnapshotAtomNode
  | TestFixtureAtomNode
  | TestDriverAtomNode
  | TestScenarioNode
  | TestSuiteNode
  | TestE2EFlowNode
  | TestVisualOracleNode
  | TestFuzzExplorerNode;

export type DesignNode =
  | StyleTokenNode
  | ResourceBundleNode
  | ControlTemplateNode
  | Shape2DNode
  | DrawingContextNode
  | DrawCmd2DNode
  | DrawGroup2DNode
  | Model3DNode
  | Light3DNode
  | Transform3DNode
  | Camera3DNode
  | Material3DNode
  | DocSectionNode
  | DocParagraphNode
  | DocTableNode
  | DocCalloutNode
  | DocInlineNode
  | DocListItemNode
  | DocTableRowNode
  | DocFragmentNode
  | DocStyleNode
  | AudioClipNode
  | AudioDspNode
  | VideoClipNode
  | VideoDspNode
  | RibbonTabNode
  | RibbonGroupNode
  | RibbonButtonNode
  | RibbonGalleryNode
  | ReportBandNode
  | ReportFieldNode
  | ReportChartNode
  | FormSectionNode
  | FormFieldNode
  | OfficeSheetNode
  | OfficeSlideNode
  | OfficeSectionNode
  | PhysicsForceNode
  | PhysicsBodyNode
  | MeshVertex3DNode
  | ShaderOp3DNode
  | AudioOscNode
  | VideoPixelOpNode
  | RibbonCommandNode
  | OfficeCellNode
  | OfficeRunNode
  | FormRuleNode
  | StylePropAtomNode
  | UiEventAtomNode
  | ChartSeriesAtomNode
  | AudioSampleAtomNode
  | VideoFrameAtomNode
  | DcsMimicAtomNode
  | DcsMimicScreenNode
  | ShaderVertexAttrAtomNode
  | ShaderVertexStageNode
  | ShaderFragmentStageNode
  | ShaderPipelineNode
  | UiShaderEffectNode
  | DesignPaintAtomNode
  | DesignEffectAtomNode
  | DesignVectorAtomNode
  | DesignLayoutAtomNode
  | DesignVariableAtomNode
  | DesignFrameNode
  | DesignTextNode
  | DesignComponentNode
  | DesignInstanceNode
  | DesignPageNode
  | OsWindowAtomNode
  | UiAnimationAtomNode
  | UiA11yAtomNode
  | UiLocaleAtomNode
  | UiBreakpointAtomNode
  | UiOverlayAtomNode;

/* =========================================================================
 * INDUSTRIAL DCS / SCADA / HMI FOUNDATION (ISA-101, ISA-18.2, IEC 61131-3)
 * ========================================================================= */

export type DcsTagIoKind = 'AI' | 'AO' | 'DI' | 'DO' | 'CALC' | 'TOTALIZER';
export type DcsTagQuality = 'GOOD' | 'UNCERTAIN' | 'BAD' | 'FORCED';

/** Tier 0 Atomic DCS I/O Point & Signal Conditioning Tag (DeltaV / PCS 7 / Experion / Ignition). */
export interface DcsTagAtomNode extends BaseNode {
  category: 'data';
  kind: 'dcs_tag_atom';
  tagId: string;
  ioKind: DcsTagIoKind;
  unit: string;
  engMin: number;
  engMax: number;
  initValue: number;
  filterTauSec: number;
  deadband: number;
  quality: DcsTagQuality;
  simNoiseAmp?: number;
  description?: string;
}

export type DcsSignalOpKind =
  | 'lead_lag'
  | 'first_order_lag'
  | 'integrator'
  | 'derivative'
  | 'dead_time'
  | 'rate_limiter'
  | 'clamp_limit'
  | 'scale_linear'
  | 'high_select'
  | 'low_select'
  | 'median_3'
  | 'sqrt_flow'
  | 'ramp_gen'
  | 'step_gen'
  | 'sine_disturb'
  | 'pulse_pwm';

/** Tier 0 Atomic High-Performance Control Signal Processing & Transfer Function Block. */
export interface DcsSignalAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dcs_signal_atom';
  opKind: DcsSignalOpKind;
  gain: number;
  tauSec: number;
  leadSec?: number;
  deadTimeSec?: number;
  minLimit?: number;
  maxLimit?: number;
  rateLimitPerSec?: number;
  bias?: number;
  freqHz?: number;
}

export type DcsInterlockLogicKind =
  | 'interlock_and'
  | 'interlock_or'
  | 'voting_2oo3'
  | 'trip_latch'
  | 'ton_delay'
  | 'tof_delay'
  | 'first_out'
  | 'bypass_gate';

/** Tier 0 Atomic SIS Safety Interlock, Permissive & IEC 61131-3 Trip Logic Block. */
export interface DcsInterlockAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dcs_interlock_atom';
  logicKind: DcsInterlockLogicKind;
  interlockId: string;
  expr: string;
  delaySec: number;
  safeOutput: number;
  silLevel: 'SIL1' | 'SIL2' | 'SIL3' | 'BPCS';
  bypassed?: boolean;
  logicGraph?: LogicGraph;
}

export type DcsAlarmConditionKind = 'HIHI' | 'HI' | 'LO' | 'LOLO' | 'DEV_HI' | 'DEV_LO' | 'ROC' | 'BAD_QUALITY';
export type DcsAlarmPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'DIAG';

/** Tier 0 Atomic ISA-18.2 Alarm Limit, Priority & Shelving Comparator. */
export interface DcsAlarmAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dcs_alarm_atom';
  alarmId: string;
  tagRef: string;
  condition: DcsAlarmConditionKind;
  limitValue: number;
  deadband: number;
  onDelaySec: number;
  priority: DcsAlarmPriority;
  message: string;
  ackRequired: boolean;
}

export type DcsMimicSymbolKind =
  | 'vessel_tank'
  | 'reactor_cstr'
  | 'heat_exchanger'
  | 'centrifugal_pump'
  | 'control_valve'
  | 'compressor'
  | 'boiler_drum'
  | 'distillation_col'
  | 'pipe_segment'
  | 'instrument_bubble'
  | 'motor_drive'
  | 'level_gauge';

/** Tier 0 Atomic ISA-101 High-Performance P&ID Vector Graphic Symbol. */
export interface DcsMimicAtomNode extends BaseNode {
  category: 'design';
  kind: 'dcs_mimic_atom';
  symbolKind: DcsMimicSymbolKind;
  tagRef: string;
  label: string;
  px: number;
  py: number;
  scale?: number;
  accentHex?: string;
  flowDirection?: 'right' | 'left' | 'up' | 'down';
}

export type DcsControllerMode = 'MAN' | 'AUTO' | 'CAS' | 'TRACK' | 'TRIP';

/** Tier 1 Composite Industrial PID Controller (Open-Loop MAN / Closed-Loop AUTO & CAS, Bumpless Transfer & Anti-Windup). */
export interface DcsPidControllerNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dcs_pid_controller';
  controllerTag: string;
  mode: DcsControllerMode;
  actionDir: 'reverse' | 'direct';
  kp: number;
  tiSec: number;
  tdSec: number;
  sp: number;
  mvManual: number;
  mvMin: number;
  mvMax: number;
  derivOnPv: boolean;
  derivFilterN: number;
  trackingGain: number;
  ffGain?: number;
  unit: string;
  subGraph?: SpecGraph;
}

export type DcsPlantModelKind =
  | 'fopdt'
  | 'integrating_tank'
  | 'cstr_reactor'
  | 'heat_exchanger'
  | 'boiler_drum'
  | 'pipeline_flow';

/** Tier 1 Composite Continuous Plant Process Simulator (Open-Loop & Closed-Loop RK4/FOPDT Dynamics). */
export interface DcsProcessPlantNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dcs_process_plant';
  plantTag: string;
  modelKind: DcsPlantModelKind;
  processGain: number;
  tauSec: number;
  deadTimeSec: number;
  ambientPv: number;
  disturbanceLoad: number;
  pvMin: number;
  pvMax: number;
  unit: string;
  subGraph?: SpecGraph;
}

export type DcsLoopTopology =
  | 'closed_auto'
  | 'closed_cascade'
  | 'open_manual'
  | 'open_feedforward'
  | 'interlock_override';

/** Tier 1 Composite Complete Open/Closed Control Loop Assembly with Step-Response KPIs. */
export interface DcsControlLoopNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dcs_control_loop';
  loopTag: string;
  title: string;
  topology: DcsLoopTopology;
  scanRateMs: number;
  masterLoopTag?: string;
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Swinging-Door Trending (SDT) High-Performance Ring-Buffer Historian. */
export interface DcsHistorianNode extends BaseNode {
  category: 'data';
  kind: 'dcs_historian';
  historianName: string;
  sampleRateMs: number;
  retentionPoints: number;
  compressionDev: number;
  enableSdtCompression: boolean;
  trackedTagsCsv: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Multi-Mimic ISA-101 P&ID Graphic Overview Screen (L1 Overview -> L4 Diagnostics). */
export interface DcsMimicScreenNode extends BaseNode {
  category: 'design';
  kind: 'dcs_mimic_screen';
  mimicId: string;
  title: string;
  areaName: string;
  level: 'L1_Overview' | 'L2_Area' | 'L3_Unit' | 'L4_Diagnostic';
  bgStyle: 'isa101_gray' | 'dark_control' | 'high_contrast';
  subGraph?: SpecGraph;
}

export type DcsOperationMode = 'NORMAL_AUTO' | 'OPEN_LOOP_MAN' | 'CASCADE_OPT' | 'MAINTENANCE_SIM' | 'EMERGENCY_TRIP';

/** Tier 2 Interactive DCS Operator Workstation & Multi-Mimic ISA-101 HMI Console. */
export interface HmiDcsConsoleNode extends BaseNode {
  category: 'view';
  kind: 'hmi_dcs_console';
  title: string;
  plantName: string;
  defaultTab: 'mimics' | 'trends' | 'alarms' | 'tuning';
  defaultOpMode: DcsOperationMode;
  hmiTheme: 'isa101_gray' | 'dark_control' | 'high_contrast';
  scanRateMs: number;
  showAlarmBanner: boolean;
  allowFaceplateControl: boolean;
  allowModeSwitch: boolean;
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Multi-Pen Process Trend & Swinging-Door Historian Analyzer Surface. */
export interface HmiTrendHistorianNode extends BaseNode {
  category: 'view';
  kind: 'hmi_trend_historian';
  title: string;
  timeWindowSec: number;
  showGrid: boolean;
  showStatsTable: boolean;
  showSdtCompression: boolean;
  allowExportCsv: boolean;
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * FULL WGSL-FIRST SHADER & GPU PIPELINE (VERTEX, PIXEL/FRAGMENT, COMPUTE & UI)
 * ========================================================================= */

export type WgslValueType =
  | 'f32'
  | 'i32'
  | 'u32'
  | 'vec2<f32>'
  | 'vec3<f32>'
  | 'vec4<f32>'
  | 'mat4x4<f32>'
  | 'texture_2d<f32>'
  | 'sampler';

export type ShaderFormatTarget =
  | 'wgsl'
  | 'webgl2_glsl'
  | 'vulkan_glsl'
  | 'hlsl'
  | 'msl'
  | 'spirv_asm';

/** Tier 0 Atomic GPU Uniform / Texture / Sampler Binding (@group(g) @binding(b)). */
export interface ShaderUniformAtomNode extends BaseNode {
  category: 'data';
  kind: 'shader_uniform_atom';
  uniformName: string;
  wgslType: WgslValueType;
  groupIndex: number;
  bindingIndex: number;
  defaultValue: string;
  /** Optional ViewModel / Math / Physics source expression bound into this uniform at runtime. */
  bindExpr?: string;
  description?: string;
}

export type ShaderExprOpKind =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'mix'
  | 'clamp'
  | 'smoothstep'
  | 'dot'
  | 'cross'
  | 'normalize'
  | 'length'
  | 'sin'
  | 'cos'
  | 'pow'
  | 'sqrt'
  | 'sdf_circle'
  | 'sdf_box'
  | 'fbm_noise'
  | 'fresnel'
  | 'vec4_pack';

/** Tier 0 Atomic WGSL Math, Vector, SDF, Noise & Lighting Expression Operation. */
export interface ShaderExprAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'shader_expr_atom';
  opKind: ShaderExprOpKind;
  outputVar: string;
  wgslType: 'f32' | 'vec2<f32>' | 'vec3<f32>' | 'vec4<f32>';
  argA: string;
  argB?: string;
  argC?: string;
  customWgsl?: string;
}

export type VertexAttrFormat = 'float32x2' | 'float32x3' | 'float32x4' | 'uint32';

/** Tier 0 Atomic Vertex Attribute & Builtin Declaration (@location(n)). */
export interface ShaderVertexAttrAtomNode extends BaseNode {
  category: 'design';
  kind: 'shader_vertex_attr_atom';
  attrName: string;
  location: number;
  format: VertexAttrFormat;
  semantic: 'position' | 'normal' | 'uv' | 'color' | 'tangent' | 'instance_pos';
  stepMode: 'vertex' | 'instance';
}

/** Tier 0 Atomic Typed GPU Storage / Vertex / Physics Buffer (Float32Array). */
export interface ShaderBufferAtomNode extends BaseNode {
  category: 'data';
  kind: 'shader_buffer_atom';
  bufferName: string;
  structType: 'Particle' | 'Vec4' | 'Scalar' | 'UiRect';
  elementCount: number;
  groupIndex: number;
  bindingIndex: number;
  accessMode: 'read' | 'read_write' | 'uniform';
  initPattern: 'grid' | 'ring' | 'random_burst' | 'physics_sync';
}

/** Tier 0 Atomic Compute Workgroup Size & Dispatch Spec (@workgroup_size(x, y, z)). */
export interface ShaderWorkgroupAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'shader_workgroup_atom';
  sizeX: number;
  sizeY: number;
  sizeZ: number;
  dispatchX: number;
  dispatchY: number;
  dispatchZ: number;
  sharedMemBytes: number;
  useBarrier: boolean;
}

export type VertexShaderPreset = 'ui_quad' | 'wave_mesh' | 'billboard_particles' | 'orbit_3d' | 'custom_wgsl';

/** Tier 1 Composite @vertex Shader Stage (WGSL-first, transpiles to WebGL2/Vulkan/HLSL/MSL/SPIR-V). */
export interface ShaderVertexStageNode extends BaseNode {
  category: 'design';
  kind: 'shader_vertex_stage';
  entryPoint: string;
  preset: VertexShaderPreset;
  displaceAmp: number;
  displaceFreq: number;
  customBodyWgsl?: string;
  subGraph?: SpecGraph;
}

export type FragmentShaderPreset =
  | 'hologram_ui_glass'
  | 'sdf_neon_button'
  | 'plasma_aurora'
  | 'pbr_metallic'
  | 'fluid_caustics'
  | 'custom_wgsl';

/** Tier 1 Composite @fragment (Pixel) Shader Stage (WGSL-first + UI Pipeline Ready). */
export interface ShaderFragmentStageNode extends BaseNode {
  category: 'design';
  kind: 'shader_fragment_stage';
  entryPoint: string;
  preset: FragmentShaderPreset;
  primaryHex: string;
  secondaryHex: string;
  intensity: number;
  roughness: number;
  customBodyWgsl?: string;
  subGraph?: SpecGraph;
}

export type ComputeShaderPreset =
  | 'physics_verlet_particles'
  | 'nbody_attractor'
  | 'reaction_diffusion'
  | 'math_parallel_reduce'
  | 'custom_wgsl';

/** Tier 1 Composite @compute GPGPU Kernel Stage (Physics + Math + Storage Buffer Integrated). */
export interface ShaderComputeStageNode extends BaseNode {
  category: 'viewmodel';
  kind: 'shader_compute_stage';
  entryPoint: string;
  preset: ComputeShaderPreset;
  gravityY: number;
  damping: number;
  attractorStrength: number;
  dtSec: number;
  customBodyWgsl?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Unified GPU Render / Compute Pipeline with 6-Format Transpiler. */
export interface ShaderPipelineNode extends BaseNode {
  category: 'design';
  kind: 'shader_pipeline';
  pipelineName: string;
  pipelineKind: 'render' | 'compute' | 'render_compute_hybrid';
  topology: 'triangle-list' | 'triangle-strip' | 'line-list' | 'point-list';
  blendMode: 'alpha' | 'additive' | 'premultiplied' | 'replace';
  depthTest: boolean;
  msaaSamples: 1 | 4;
  defaultTarget: ShaderFormatTarget;
  subGraph?: SpecGraph;
}

export type UiShaderEffectKind =
  | 'frosted_glass'
  | 'holographic_border'
  | 'ripple_wave'
  | 'sdf_glow'
  | 'chromatic_bloom'
  | 'custom_pipeline';

/** Tier 1 Composite UI Pipeline Shader Effect attachable to ANY UI Control / Card / Surface. */
export interface UiShaderEffectNode extends BaseNode {
  category: 'design';
  kind: 'ui_shader_effect';
  effectName: string;
  effectKind: UiShaderEffectKind;
  intensity: number;
  speed: number;
  blurPx: number;
  borderRadiusPx: number;
  accentHex: string;
  secondaryHex: string;
  interactiveHover: boolean;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Live WebGPU / WebGL2 UI Pipeline & Multi-Format Shader Surface. */
export interface UiShaderSurfaceNode extends BaseNode {
  category: 'view';
  kind: 'ui_shader_surface';
  title: string;
  widthPx: number;
  heightPx: number;
  defaultTarget: ShaderFormatTarget;
  showCodeInspector: boolean;
  showUniformControls: boolean;
  showUiOverlay: boolean;
  overlayTitle?: string;
  overlayCtaLabel?: string;
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Live @compute GPGPU Particle & Physics Buffer Workbench. */
export interface ShaderComputeStudioNode extends BaseNode {
  category: 'view';
  kind: 'shader_compute_studio';
  title: string;
  widthPx: number;
  heightPx: number;
  particleCount: number;
  showBufferInspector: boolean;
  showWgslCode: boolean;
  defaultTarget: ShaderFormatTarget;
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * MATRIX ENGINE & DYNAMIC SYSTEMS HARDWARE-ACCELERATED (WebGPU + SIMD) SUBSYSTEM
 * ========================================================================= */

export type MatrixGeneratorKind =
  | 'literal'
  | 'zeros'
  | 'ones'
  | 'eye'
  | 'linspace'
  | 'rand'
  | 'diag'
  | 'magic'
  | 'hilb';

export type MatrixOpKind =
  | 'mtimes'
  | 'times'
  | 'plus'
  | 'minus'
  | 'rdivide'
  | 'ldivide'
  | 'transpose'
  | 'inv'
  | 'det'
  | 'eig'
  | 'svd'
  | 'lu'
  | 'qr'
  | 'chol'
  | 'fft'
  | 'ifft'
  | 'conv'
  | 'filter'
  | 'cumsum'
  | 'norm'
  | 'dot'
  | 'cross'
  | 'sin'
  | 'cos'
  | 'exp'
  | 'log'
  | 'sqrt'
  | 'abs';

export type ComputeAccelTarget = 'auto' | 'webgpu_compute' | 'simd_f64';

export type ComputeGpuKernelKind =
  | 'gemm_tiled'
  | 'fft_radix2'
  | 'conv1d'
  | 'rk4_batch_ode'
  | 'vec_map_reduce'
  | 'elementwise_simd'
  | 'custom_wgsl';

export type DynSysSignalSourceKind =
  | 'step'
  | 'sine'
  | 'chirp'
  | 'ramp'
  | 'pulse'
  | 'constant'
  | 'band_limited_white_noise'
  | 'from_workspace';

export type DynSysBlockKind =
  | 'gain'
  | 'sum'
  | 'product'
  | 'integrator'
  | 'derivative'
  | 'unit_delay'
  | 'transfer_fcn'
  | 'state_space'
  | 'pid'
  | 'saturation'
  | 'dead_zone'
  | 'rate_limiter'
  | 'relay'
  | 'switch'
  | 'mux'
  | 'demux'
  | 'zero_order_hold'
  | 'quantizer'
  | 'lookup_1d';

export type OdeSolverKind =
  | 'ode45_dormand_prince'
  | 'ode4_rk4'
  | 'ode23_bogacki'
  | 'ode1_euler'
  | 'ode15s_bdf_stiff'
  | 'discrete_fixed';

/** Tier 0 Atomic Matrix Engine Dense Matrix / N-D Array Buffer (SIMD-aligned Float64/Float32 + WebGPU Storage). */
export interface MatrixArrayAtomNode extends BaseNode {
  category: 'data';
  kind: 'matrix_array_atom';
  varName: string;
  generator: MatrixGeneratorKind;
  rows: number;
  cols: number;
  valuesLiteral: string;
  startVal?: number;
  endVal?: number;
  precision: 'f64_simd' | 'f32_webgpu';
  gpuArray: boolean;
  description?: string;
}

/** Tier 0 Atomic Matrix Engine Linear Algebra / BLAS / FFT / DSP Operator. */
export interface MatrixOpAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'matrix_op_atom';
  outputVar: string;
  opKind: MatrixOpKind;
  argA: string;
  argB?: string;
  accelTarget: ComputeAccelTarget;
  workgroupSize: number;
  description?: string;
}

/** Tier 0 Atomic Hardware-Accelerated WebGPU @compute & SIMD Kernel Descriptor. */
export interface ComputeGpuKernelAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'compute_gpu_kernel_atom';
  kernelName: string;
  kernelKind: ComputeGpuKernelKind;
  workgroupX: number;
  workgroupY: number;
  tileSize: number;
  vectorWidth: 1 | 2 | 4 | 8;
  precision: 'f32_webgpu' | 'f64_simd';
  batchCount: number;
  wgslBody?: string;
  description?: string;
}

/** Tier 0 Atomic Dynamic Systems Continuous / Discrete Signal Source. */
export interface DynSysSignalAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dynsys_signal_atom';
  signalName: string;
  sourceKind: DynSysSignalSourceKind;
  amplitude: number;
  frequencyHz: number;
  phaseRad: number;
  bias: number;
  stepTime: number;
  sampleTime: number;
  unit?: string;
  workspaceVar?: string;
}

/** Tier 0 Atomic Dynamic Systems Continuous / Discrete Control & Signal Processing Block. */
export interface DynSysBlockAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dynsys_block_atom';
  blockLabel: string;
  blockKind: DynSysBlockKind;
  gain: number;
  numCoeffs: string;
  denCoeffs: string;
  kp: number;
  ki: number;
  kd: number;
  filterN: number;
  initialCondition: number;
  upperLimit: number;
  lowerLimit: number;
  sampleTime: number;
  signs: string;
  lookupTableX?: string;
  lookupTableY?: string;
}

/** Tier 1 Composite matrix-script `.m` Script & Function Execution Engine (100% atomic-backed + sub-program). */
export interface MatrixScriptNode extends BaseNode {
  category: 'viewmodel';
  kind: 'matrix_script';
  scriptName: string;
  code: string;
  accelTarget: ComputeAccelTarget;
  autoRun: boolean;
  exportVars: string[];
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Matrix Engine Workspace & Variable Registry (connects matrices, ops, scripts & GPU kernels). */
export interface NumericWorkspaceNode extends BaseNode {
  category: 'data';
  kind: 'numeric_workspace';
  workspaceName: string;
  defaultPrecision: 'f64_simd' | 'f32_webgpu';
  enableWebGpu: boolean;
  enableSimd: boolean;
  maxMemoryMb: number;
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Reusable Dynamic Systems Masked Subsystem (nested Inport/Outport sub-graph). */
export interface DynSysSubsystemNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dynsys_subsystem';
  subsystemName: string;
  maskParams: string;
  executionMode: 'virtual' | 'atomic' | 'triggered' | 'enabled';
  sampleTime: number;
  inportLabels: string[];
  outportLabels: string[];
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Dynamic Systems Fixed/Variable-Step ODE & GPU Batch Sweep Solver. */
export interface OdeSolverNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ode_solver';
  solverKind: OdeSolverKind;
  startTime: number;
  stopTime: number;
  fixedStep: number;
  relTol: number;
  absTol: number;
  maxStep: number;
  accelMode: 'hybrid_auto' | 'webgpu_batch' | 'simd_f64';
  batchTrajectories: number;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Full Dynamic Systems Block Diagram Model. */
export interface DynSysModelNode extends BaseNode {
  category: 'viewmodel';
  kind: 'dynsys_model';
  modelName: string;
  sampleTime: number;
  enableRealTimePacing: boolean;
  detectAlgebraicLoops: boolean;
  trackedChannels: string[];
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Live Matrix Engine Command Window, Workspace Inspector, Plotter & WebGPU Workbench. */
export interface MatrixWorkbenchViewNode extends BaseNode {
  category: 'view';
  kind: 'matrix_workbench_view';
  title: string;
  widthPx: number;
  heightPx: number;
  showCommandWindow: boolean;
  showWorkspaceTable: boolean;
  showPlotCanvas: boolean;
  showGpuBench: boolean;
  defaultPlotKind: 'line' | 'fft_spectrum' | 'heatmap' | 'bode';
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

  /** Tier 2 Interactive Live Dynamic Systems Block Diagram, Multi-Channel Oscilloscope, FFT & Step-Response Analyzer. */
export interface DynSysScopeViewNode extends BaseNode {
  category: 'view';
  kind: 'dynsys_scope_view';
  title: string;
  widthPx: number;
  heightPx: number;
  showDiagramOverview: boolean;
  showTimeScope: boolean;
  showFftTab: boolean;
  showStepMetrics: boolean;
  showGpuBatchSweep: boolean;
  defaultTab: 'scope' | 'fft' | 'phase_xy' | 'bode' | 'wgsl';
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * VECTOR DESIGN, AUTO-LAYOUT, DESIGN TOKENS & BIDIRECTIONAL CANVAS SUBSYSTEM
 * ========================================================================= */

export type DesignPaintType = 'SOLID' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'IMAGE';
export type DesignEffectType = 'DROP_SHADOW' | 'INNER_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
export type DesignVectorShapeKind = 'rectangle' | 'ellipse' | 'polygon' | 'star' | 'line' | 'path' | 'boolean';
export type DesignBooleanOp = 'NONE' | 'UNION' | 'SUBTRACT' | 'INTERSECT' | 'EXCLUDE';
export type DesignLayoutMode = 'NONE' | 'HORIZONTAL' | 'VERTICAL';
export type DesignAxisSizing = 'FIXED' | 'AUTO';
export type DesignPrimaryAlign = 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
export type DesignCounterAlign = 'MIN' | 'CENTER' | 'MAX' | 'BASELINE';
export type DesignConstraintMode = 'MIN' | 'CENTER' | 'MAX' | 'STRETCH' | 'SCALE';
export type DesignVariableType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';

/** Tier 0 Atomic Paint / Fill / Stroke Primitive (RGBA, gradients, stroke weight & variable alias). */
export interface DesignPaintAtomNode extends BaseNode {
  category: 'design';
  kind: 'design_paint_atom';
  paintRole: 'fill' | 'stroke';
  paintType: DesignPaintType;
  color: string;
  opacity: number;
  gradientEndColor?: string;
  gradientAngle?: number;
  blendMode?: 'NORMAL' | 'MULTIPLY' | 'SCREEN' | 'OVERLAY';
  strokeWeight?: number;
  strokeAlign?: 'INSIDE' | 'CENTER' | 'OUTSIDE';
  dashPattern?: string;
  boundVariable?: string;
}

/** Tier 0 Atomic Visual Effect Primitive (Drop Shadow, Inner Shadow, Layer Blur, Background Blur). */
export interface DesignEffectAtomNode extends BaseNode {
  category: 'design';
  kind: 'design_effect_atom';
  effectType: DesignEffectType;
  color: string;
  opacity: number;
  offsetX: number;
  offsetY: number;
  radius: number;
  spread: number;
  visible: boolean;
}

/** Tier 0 Atomic Vector Geometry & Boolean Primitive (Rect, Ellipse, Polygon, Star, Line, SVG Path). */
export interface DesignVectorAtomNode extends BaseNode {
  category: 'design';
  kind: 'design_vector_atom';
  shapeKind: DesignVectorShapeKind;
  designX: number;
  designY: number;
  width: number;
  height: number;
  cornerRadius: number;
  pathData?: string;
  booleanOp?: DesignBooleanOp;
  sides?: number;
  fillColor: string;
  strokeColor?: string;
  strokeWeight?: number;
  opacity: number;
  rotation?: number;
  boundFillVar?: string;
}

/** Tier 0 Atomic Auto-Layout & Constraints Primitive (Flexbox spacing, padding, sizing, wrap & pins). */
export interface DesignLayoutAtomNode extends BaseNode {
  category: 'design';
  kind: 'design_layout_atom';
  layoutMode: DesignLayoutMode;
  primaryAxisSizingMode: DesignAxisSizing;
  counterAxisSizingMode: DesignAxisSizing;
  primaryAxisAlignItems: DesignPrimaryAlign;
  counterAxisAlignItems: DesignCounterAlign;
  itemSpacing: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  layoutWrap: 'NO_WRAP' | 'WRAP';
  constraintH: DesignConstraintMode;
  constraintV: DesignConstraintMode;
}

/** Tier 0 Atomic Design Token Variable (Multi-mode COLOR / FLOAT / STRING / BOOLEAN token). */
export interface DesignVariableAtomNode extends BaseNode {
  category: 'design';
  kind: 'design_variable_atom';
  collectionName: string;
  tokenName: string;
  varType: DesignVariableType;
  lightValue: string;
  darkValue: string;
  compactValue?: string;
  description?: string;
}

/** Tier 1 Composite Artboard / Auto-Layout Frame (100% atomic-backed + CoW cloneable). */
export interface DesignFrameNode extends BaseNode {
  category: 'design';
  kind: 'design_frame';
  frameName: string;
  presetSize: 'desktop_1440' | 'tablet_768' | 'mobile_390' | 'card' | 'custom';
  designX: number;
  designY: number;
  width: number;
  height: number;
  clipContent: boolean;
  fillColor: string;
  strokeColor?: string;
  strokeWeight: number;
  cornerRadius: number;
  opacity: number;
  layoutMode: DesignLayoutMode;
  primaryAxisSizingMode: DesignAxisSizing;
  counterAxisSizingMode: DesignAxisSizing;
  primaryAxisAlignItems: DesignPrimaryAlign;
  counterAxisAlignItems: DesignCounterAlign;
  itemSpacing: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  shadowElevation: 'none' | 'sm' | 'md' | 'lg' | 'glass';
  boundFillVar?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Typography Layer (100% atomic-backed + CoW cloneable). */
export interface DesignTextNode extends BaseNode {
  category: 'design';
  kind: 'design_text';
  characters: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  textAlignHorizontal: 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFIED';
  textAutoResize: 'NONE' | 'WIDTH_AND_HEIGHT' | 'HEIGHT';
  fillColor: string;
  opacity: number;
  designX: number;
  designY: number;
  width: number;
  height: number;
  boundVariable?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Master Design Component & Variant Set (reusable + sub-program). */
export interface DesignComponentNode extends BaseNode {
  category: 'design';
  kind: 'design_component';
  componentName: string;
  variantGroup: string;
  variantProps: string;
  description?: string;
  designX: number;
  designY: number;
  width: number;
  height: number;
  fillColor: string;
  strokeColor?: string;
  cornerRadius: number;
  layoutMode: DesignLayoutMode;
  itemSpacing: number;
  padding: number;
  exposedProps: string[];
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Live Component Instance (O(1) sparse overrides of a Master Component). */
export interface DesignInstanceNode extends BaseNode {
  category: 'design';
  kind: 'design_instance';
  componentRef: string;
  instanceName: string;
  variantSelection: string;
  textOverride?: string;
  fillOverride?: string;
  designX: number;
  designY: number;
  width: number;
  height: number;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Multi-Artboard Design Page (collects Frames, Components, Variables & Export settings). */
export interface DesignPageNode extends BaseNode {
  category: 'design';
  kind: 'design_page';
  pageName: string;
  backgroundColor: string;
  activeMode: 'Light' | 'Dark' | 'Compact';
  gridSize: number;
  enableHeuristics: boolean;
  exportFileName: string;
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Embedded Vector Artboard Surface View. */
export interface DesignArtboardViewNode extends BaseNode {
  category: 'view';
  kind: 'design_artboard_view';
  title: string;
  widthPx: number;
  heightPx: number;
  activeMode: 'Light' | 'Dark' | 'Compact';
  showGrid: boolean;
  showHeuristics: boolean;
  showExportBar: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Design System Specification, Token Matrix, Heuristic Audit & Figma Export Board. */
export interface DesignSystemBoardNode extends BaseNode {
  category: 'view';
  kind: 'design_system_board';
  title: string;
  widthPx: number;
  heightPx: number;
  showTokens: boolean;
  showComponents: boolean;
  showAudit: boolean;
  showFigmaExport: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * OS INTEGRATION, HARDWARE PERIPHERALS, MOBILE & MULTI-TOUCH FOUNDATION
 * (Tier 0 Atoms -> Tier 1 Controllers -> Tier 2 Live Workbenches)
 * ========================================================================= */

export type OsClipboardMimeFormat = 'text/plain' | 'text/html' | 'image/png' | 'application/json' | 'files';
export type OsClipboardMode = 'read_write' | 'read_only' | 'write_only' | 'watch';
export type OsPickerKind = 'file_open' | 'file_save' | 'folder' | 'media_photo' | 'contact' | 'color' | 'font';
export type OsWindowMode = 'normal' | 'maximized' | 'fullscreen' | 'pip' | 'popover' | 'sheet';
export type OsWindowFrameStyle = 'standard' | 'frameless' | 'transparent' | 'hud';
export type OsPermissionCapability =
  | 'clipboard'
  | 'filesystem'
  | 'camera'
  | 'microphone'
  | 'location'
  | 'bluetooth'
  | 'usb_hid'
  | 'serial'
  | 'nfc'
  | 'biometrics'
  | 'notifications'
  | 'sensors'
  | 'background_sync';
export type OsPermissionState = 'granted' | 'prompt' | 'denied';
export type HwDeviceKind =
  | 'camera'
  | 'microphone'
  | 'bluetooth_le'
  | 'usb_hid'
  | 'serial_uart'
  | 'nfc_reader'
  | 'printer'
  | 'biometrics'
  | 'gamepad'
  | 'audio_output'
  | 'battery_power';
export type MobileTouchInputKind =
  | 'tap'
  | 'double_tap'
  | 'long_press'
  | 'pan'
  | 'pinch_zoom'
  | 'rotate'
  | 'swipe'
  | 'stylus_pressure'
  | 'haptic_feedback'
  | 'gps_location'
  | 'accelerometer'
  | 'gyroscope'
  | 'magnetometer'
  | 'ambient_light'
  | 'proximity'
  | 'barometer'
  | 'safe_area'
  | 'orientation_lock';
export type HapticStyle = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

/** Tier 0 Atomic OS Clipboard Primitive (Rich MIME read/write, watcher & history). */
export interface OsClipboardAtomNode extends BaseNode {
  category: 'data';
  kind: 'os_clipboard_atom';
  mimeFormat: OsClipboardMimeFormat;
  accessMode: OsClipboardMode;
  defaultText: string;
  historyDepth: number;
  maxPayloadKb: number;
  sanitizeHtml: boolean;
}

/** Tier 0 Atomic Native OS System Picker Primitive (File Open/Save, Folder, Media, Contact, Color, Font). */
export interface OsPickerAtomNode extends BaseNode {
  category: 'data';
  kind: 'os_picker_atom';
  pickerKind: OsPickerKind;
  acceptFilters: string;
  allowMultiple: boolean;
  suggestedName: string;
  startDirectory: string;
}

/** Tier 0 Atomic Native OS Windowing & Shell Primitive (Bounds, Multi-Monitor, Tray, Deep Links & Shortcuts). */
export interface OsWindowAtomNode extends BaseNode {
  category: 'design';
  kind: 'os_window_atom';
  windowTitle: string;
  widthPx: number;
  heightPx: number;
  minWidthPx: number;
  minHeightPx: number;
  windowMode: OsWindowMode;
  frameStyle: OsWindowFrameStyle;
  alwaysOnTop: boolean;
  resizable: boolean;
  displayId: string;
  trayEnabled: boolean;
  trayTooltip: string;
  deepLinkScheme: string;
  globalShortcut: string;
}

/** Tier 0 Atomic Runtime OS Permission & Capability Guard Primitive. */
export interface OsPermissionAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'os_permission_atom';
  capability: OsPermissionCapability;
  requiredLevel: 'required' | 'optional' | 'degrade_gracefully';
  initialStatus: OsPermissionState;
  rationale: string;
  requireUserGesture: boolean;
}

/** Tier 0 Atomic Hardware Peripheral & Biometric Device Primitive. */
export interface HwDeviceAtomNode extends BaseNode {
  category: 'data';
  kind: 'hw_device_atom';
  deviceKind: HwDeviceKind;
  deviceLabel: string;
  endpointOrUuid: string;
  baudRate: number;
  resolutionOrRate: string;
  autoReconnect: boolean;
  requirePermission: boolean;
}

/** Tier 0 Atomic Mobile Touch, Gesture, Haptics & Sensor Primitive. */
export interface MobileTouchAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'mobile_touch_atom';
  inputKind: MobileTouchInputKind;
  minPointers: number;
  maxPointers: number;
  thresholdPx: number;
  sampleRateHz: number;
  hapticStyle: HapticStyle;
  orientation: 'auto' | 'portrait' | 'landscape';
  respectSafeArea: boolean;
}

/** Tier 1 Composite OS Shell Controller (Windowing, Tray, Menus, Clipboard, Pickers, Keychain, Theme & Share). */
export interface OsShellControllerNode extends BaseNode {
  category: 'viewmodel';
  kind: 'os_shell_controller';
  appId: string;
  enableMultiWindow: boolean;
  enableSystemTray: boolean;
  enableNativeMenus: boolean;
  enableKeychainVault: boolean;
  enableShareSheet: boolean;
  syncOsTheme: boolean;
  deepLinkPrefix: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Hardware Peripheral & Biometrics Hub (Camera, BLE, USB/HID, Serial, NFC, Printer, Gamepad). */
export interface HwPeripheralHubNode extends BaseNode {
  category: 'data';
  kind: 'hw_peripheral_hub';
  hubName: string;
  enableCamera: boolean;
  enableBluetoothLe: boolean;
  enableUsbHid: boolean;
  enableSerialUart: boolean;
  enableNfc: boolean;
  enableBiometrics: boolean;
  enablePrinter: boolean;
  enableGamepad: boolean;
  enforcePermissions: boolean;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Mobile, Touch, Gesture & Sensor Fusion Hub. */
export interface MobileSensorHubNode extends BaseNode {
  category: 'viewmodel';
  kind: 'mobile_sensor_hub';
  profileName: string;
  enableMultiTouch: boolean;
  enableHaptics: boolean;
  enableGps: boolean;
  enableImuSensors: boolean;
  enableSafeAreaInsets: boolean;
  enableFoldablePosture: boolean;
  sensorRateHz: number;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite OS Notification, Share & Power/Lifecycle Channel. */
export interface OsNotificationChannelNode extends BaseNode {
  category: 'viewmodel';
  kind: 'os_notification_channel';
  channelId: string;
  channelTitle: string;
  priority: 'low' | 'default' | 'high' | 'urgent';
  enableSound: boolean;
  enableBadge: boolean;
  actionLabels: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Live OS Integration Workbench View (Windowing, Clipboard, Pickers, Notifications & Permissions). */
export interface OsIntegrationWorkbenchNode extends BaseNode {
  category: 'view';
  kind: 'os_integration_workbench';
  title: string;
  widthPx: number;
  heightPx: number;
  showWindowManager: boolean;
  showClipboard: boolean;
  showPickers: boolean;
  showNotifications: boolean;
  showPermissions: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Live Hardware, Mobile, Multi-Touch & Sensors Workbench View. */
export interface HwMobileWorkbenchNode extends BaseNode {
  category: 'view';
  kind: 'hw_mobile_workbench';
  title: string;
  widthPx: number;
  heightPx: number;
  showTouchPad: boolean;
  showHaptics: boolean;
  showSensors: boolean;
  showPeripherals: boolean;
  showBiometrics: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * CROSS-FRAMEWORK MODERN UI CAPABILITIES LAYER
 * (Declarative Motion/Springs, Router/DeepLinks, Shortcuts/Focus/DnD,
 *  A11y/ARIA/UIA/VoiceOver, i18n/RTL, Breakpoints/Overlays, Async/Suspense, Virtualization)
 * ========================================================================= */

export type UiAnimationKind = 'spring' | 'timing' | 'keyframe' | 'shared_element';
export type UiShortcutKind = 'keyboard' | 'focus_scope' | 'drag_source' | 'drop_target';
export type UiOverlayKind = 'context_menu' | 'popover' | 'tooltip' | 'toast' | 'snackbar' | 'command_palette';
export type UiBreakpointName = 'compact' | 'medium' | 'expanded' | 'large';
export type UiAsyncStatus = 'idle' | 'loading' | 'success' | 'error';

/** Tier 0 Atomic Declarative Motion / Spring / Keyframe / Shared-Element Transition Primitive. */
export interface UiAnimationAtomNode extends BaseNode {
  category: 'design';
  kind: 'ui_animation_atom';
  animKind: UiAnimationKind;
  property: string;
  fromValue: number;
  toValue: number;
  durationMs: number;
  stiffness: number;
  damping: number;
  mass: number;
  easing: 'linear' | 'ease_in_out' | 'cubic_bezier' | 'spring';
  sharedTag?: string;
  respectReducedMotion: boolean;
}

/** Tier 0 Atomic Declarative Navigation Route & Deep-Link Primitive. */
export interface UiRouteAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_route_atom';
  path: string;
  title: string;
  deepLinkUri: string;
  params: string[];
  transitionKind: 'slide' | 'fade' | 'scale' | 'shared_axis' | 'none';
  requiresAuth: boolean;
  guardExpr: string;
  isDefault: boolean;
}

/** Tier 0 Atomic Keyboard Accelerator, Focus Scope & Drag-and-Drop Payload Primitive. */
export interface UiShortcutAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_shortcut_atom';
  shortcutKind: UiShortcutKind;
  keys: string;
  commandName: string;
  focusOrder: number;
  trapFocus: boolean;
  dragMimeTypes: string;
  actionTarget: string;
}

/** Tier 0 Atomic Accessibility (ARIA / UIA / VoiceOver / TalkBack / AT-SPI) Primitive. */
export interface UiA11yAtomNode extends BaseNode {
  category: 'design';
  kind: 'ui_a11y_atom';
  role: 'button' | 'region' | 'dialog' | 'navigation' | 'alert' | 'status' | 'listbox' | 'grid';
  ariaLabel: string;
  liveRegion: 'off' | 'polite' | 'assertive';
  hint: string;
  keyboardFocusable: boolean;
  highContrastBorder: boolean;
  minTargetPx: number;
}

/** Tier 0 Atomic Internationalization (i18n), Pluralization & BiDi/RTL Locale Entry Primitive. */
export interface UiLocaleAtomNode extends BaseNode {
  category: 'design';
  kind: 'ui_locale_atom';
  localeCode: string;
  direction: 'ltr' | 'rtl' | 'auto';
  messageKey: string;
  singular: string;
  plural: string;
  currency: string;
  dateFormat: string;
}

/** Tier 0 Atomic Responsive Viewport / Container-Query Breakpoint Primitive. */
export interface UiBreakpointAtomNode extends BaseNode {
  category: 'design';
  kind: 'ui_breakpoint_atom';
  breakpointName: UiBreakpointName;
  minWidthPx: number;
  maxWidthPx: number;
  columns: number;
  layoutMode: 'bottom_bar' | 'nav_rail' | 'drawer' | 'split_view';
  queryScope: 'viewport' | 'container';
}

/** Tier 0 Atomic Overlay (Context Menu, Popover, Tooltip, Toast, Snackbar, Command Palette) Primitive. */
export interface UiOverlayAtomNode extends BaseNode {
  category: 'design';
  kind: 'ui_overlay_atom';
  overlayKind: UiOverlayKind;
  placement: 'top' | 'bottom' | 'left' | 'right' | 'center' | 'bottom_end';
  dismissible: boolean;
  autoDismissMs: number;
  items: string[];
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
}

/** Tier 1 Composite Motion, Spring & Shared-Element Transition Controller (Rule-8 atomic-backed). */
export interface UiMotionControllerNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_motion_controller';
  defaultStiffness: number;
  defaultDamping: number;
  reducedMotionPolicy: 'respect_os' | 'force_reduced' | 'always_animate';
  activeTransition: string;
  timelineDurationMs: number;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Declarative Router, Deep-Link Resolver & Back-Stack Controller. */
export interface UiRouterControllerNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_router_controller';
  initialRoute: string;
  urlScheme: string;
  historyMode: 'stack' | 'hash' | 'path';
  fallbackRoute: string;
  preserveScroll: boolean;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Accessibility, i18n/RTL, Focus & Keyboard Shortcut Controller. */
export interface UiA11yI18nControllerNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_a11y_i18n_controller';
  defaultLocale: string;
  supportedLocales: string[];
  rtlEnabled: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  focusRingVisible: boolean;
  screenReaderAnnouncements: boolean;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Async Suspense, Skeleton, Pull-to-Refresh & ErrorBoundary Controller. */
export interface UiAsyncBoundaryNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_async_boundary';
  status: UiAsyncStatus;
  skeletonKind: 'list' | 'card' | 'table' | 'profile';
  retryCount: number;
  timeoutMs: number;
  fallbackMessage: string;
  pullToRefreshEnabled: boolean;
  subGraph?: SpecGraph;
}

/** Tier 1 Composite Responsive Adaptive Shell & Overlay Queue Controller. */
export interface UiResponsiveShellNode extends BaseNode {
  category: 'viewmodel';
  kind: 'ui_responsive_shell';
  activeBreakpoint: UiBreakpointName;
  viewportWidthPx: number;
  adaptiveNavMode: 'bottom_bar' | 'nav_rail' | 'drawer' | 'top_bar';
  maxToasts: number;
  commandPaletteShortcut: string;
  subGraph?: SpecGraph;
}

/** Tier 2 High-Performance Virtualized List / Grid with Infinite Scroll, Pull-to-Refresh & Swipe Actions. */
export interface UiVirtualListNode extends BaseNode {
  category: 'view';
  kind: 'ui_virtual_list';
  title: string;
  itemCount: number;
  itemHeightPx: number;
  overscan: number;
  layoutMode: 'list' | 'grid' | 'masonry';
  pullToRefresh: boolean;
  infiniteScroll: boolean;
  swipeLeftAction: string;
  swipeRightAction: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Live Cross-Framework UX Workbench (Motion, Router, A11y/i18n/RTL, Responsive Overlays & Async). */
export interface UiFrameworkWorkbenchNode extends BaseNode {
  category: 'view';
  kind: 'ui_framework_workbench';
  title: string;
  widthPx: number;
  heightPx: number;
  showMotionLab: boolean;
  showRouterLab: boolean;
  showA11yI18n: boolean;
  showResponsiveOverlays: boolean;
  showAsyncBoundary: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * REMAINING UNIVERSAL TIER 0 ATOMIC PRIMITIVES (FSM, Query, Style, Event, Chart, Lean, Audio, Video)
 * ========================================================================= */

export interface FsmStateAtomNode extends BaseNode {
  category: 'viewmodel';
  kind: 'fsm_state_atom';
  stateKey: string;
  eventName: string;
  targetState: string;
  guardExpr?: string;
  isInitial?: boolean;
  isTerminal?: boolean;
  logicGraph?: LogicGraph;
}

export type QueryOpAtomKind = 'filter' | 'sort' | 'project' | 'join' | 'aggregate' | 'limit' | 'map';

export interface QueryOpAtomNode extends BaseNode {
  category: 'data';
  kind: 'query_op_atom';
  opKind: QueryOpAtomKind;
  fieldExpr: string;
  conditionExpr?: string;
  direction?: 'asc' | 'desc';
  limitCount?: number;
  logicGraph?: LogicGraph;
}

export type StylePropAtomKind = 'bg' | 'fg' | 'padding' | 'radius' | 'font_size' | 'border' | 'shadow' | 'i18n_entry' | 'token_alias';

export interface StylePropAtomNode extends BaseNode {
  category: 'design';
  kind: 'style_prop_atom';
  propKind: StylePropAtomKind;
  propKey: string;
  propValue: string;
  locale?: string;
}

export type UiEventAtomKind = 'click' | 'input' | 'change' | 'keydown' | 'pointer' | 'aria_attr' | 'state_bind';

export interface UiEventAtomNode extends BaseNode {
  category: 'design';
  kind: 'ui_event_atom';
  eventKind: UiEventAtomKind;
  targetPort: string;
  handlerExpr: string;
  ariaRole?: string;
  logicGraph?: LogicGraph;
}

export type ChartMarkAtomKind = 'bar_mark' | 'line_mark' | 'point_mark' | 'arc_slice' | 'axis_tick' | 'legend_item';

export interface ChartSeriesAtomNode extends BaseNode {
  category: 'design';
  kind: 'chart_series_atom';
  markKind: ChartMarkAtomKind;
  seriesKey: string;
  valueExpr: string;
  colorHex: string;
}

export type LeanAtomKind = 'term' | 'hypothesis' | 'tactic_step' | 'axiom' | 'field_decl' | 'ctor_decl';

export interface LeanAxiomAtomNode extends BaseNode {
  category: 'lean';
  kind: 'lean_axiom_atom';
  atomKind: LeanAtomKind;
  symbolName: string;
  leanExpr: string;
  tacticHint?: string;
}

export type AudioSampleAtomKind = 'pcm_frame' | 'biquad_tap' | 'delay_line' | 'cue_marker' | 'fft_bin';

export interface AudioSampleAtomNode extends BaseNode {
  category: 'design';
  kind: 'audio_sample_atom';
  atomKind: AudioSampleAtomKind;
  sampleRateHz: number;
  paramExpr: string;
  gainDb?: number;
}

export type VideoFrameAtomKind = 'keyframe' | 'rgba_layer' | 'blend_pass' | 'chroma_mask' | 'timecode_cue';

export interface VideoFrameAtomNode extends BaseNode {
  category: 'design';
  kind: 'video_frame_atom';
  atomKind: VideoFrameAtomKind;
  frameIndex: number;
  opacityExpr: string;
  blendMode?: 'normal' | 'multiply' | 'screen' | 'overlay';
}

/* =========================================================================
 * 2D CANVAS, SHAPES, LOW-LEVEL DRAWING CONTEXT & 3D WEBGL GRAPHICS ENGINE
 * ========================================================================= */

export type Canvas2DTool = 'pen' | 'rect' | 'circle' | 'line' | 'eraser' | 'select';

export interface Canvas2DNode extends BaseNode {
  category: 'view';
  kind: 'canvas_2d';
  widthPx: number;
  heightPx: number;
  bgHex: string;
  showGrid: boolean;
  gridStepPx: number;
  interactiveDraw: boolean;
  brushColor: string;
  brushWidth: number;
  activeTool: Canvas2DTool;
  zoom?: number;
  ariaLabel?: string;
}

export type Shape2DKind =
  | 'rect'
  | 'rounded_rect'
  | 'circle'
  | 'ellipse'
  | 'line'
  | 'polygon'
  | 'star'
  | 'path'
  | 'text'
  | 'bezier';

export interface Shape2DNode extends BaseNode {
  category: 'design';
  kind: 'shape_2d';
  shapeKind: Shape2DKind;
  xExpr: string;
  yExpr: string;
  widthExpr: string;
  heightExpr: string;
  radiusExpr: string;
  rotationExpr: string;
  fillHex: string;
  strokeHex: string;
  strokeWidth: number;
  opacity: number;
  textContent?: string;
  svgPath?: string;
  points?: Array<{ x: number; y: number }>;
  sides?: number;
  sidesExpr?: string;
}

export type DrawCommandOp =
  | 'save'
  | 'restore'
  | 'translate'
  | 'rotate'
  | 'scale'
  | 'fillRect'
  | 'strokeRect'
  | 'roundRect'
  | 'clearRect'
  | 'drawCircle'
  | 'drawEllipse'
  | 'drawLine'
  | 'drawArc'
  | 'drawPolygon'
  | 'drawBezier'
  | 'drawQuadratic'
  | 'drawPath'
  | 'drawText'
  | 'setGradient'
  | 'setRadialGradient'
  | 'setShadow'
  | 'setStyle'
  | 'setLineDash'
  | 'setAlpha'
  | 'setComposite'
  | 'clipRect'
  | 'clipCircle';

export type DrawCompositeOp = 'source-over' | 'lighter' | 'multiply' | 'screen' | 'overlay';

export interface DrawCommandDef {
  op: DrawCommandOp;
  xExpr?: string;
  yExpr?: string;
  wExpr?: string;
  hExpr?: string;
  rExpr?: string;
  x2Expr?: string;
  y2Expr?: string;
  cx1Expr?: string;
  cy1Expr?: string;
  cx2Expr?: string;
  cy2Expr?: string;
  angleExpr?: string;
  startAngleExpr?: string;
  endAngleExpr?: string;
  sidesExpr?: string;
  color?: string;
  color2?: string;
  strokeColor?: string;
  lineWidth?: number;
  alpha?: number;
  lineDash?: string;
  compositeOp?: DrawCompositeOp;
  text?: string;
  font?: string;
  path?: string;
}

export interface DrawingContextNode extends BaseNode {
  category: 'design';
  kind: 'drawing_context';
  description?: string;
  clearBeforeDraw?: boolean;
  commands: DrawCommandDef[];
  /** Optional multi-line imperative DrawingContext mini-DSL script. */
  script?: string;
  /** Optional visual sub-program SpecGraph composed of `draw_cmd_2d`, `draw_group_2d` & `shape_2d` nodes. */
  subGraph?: SpecGraph;
}

/** First-class atomic 2D DrawingContext command node — wire on Main Graph or inside a Drawing Sub-Program! */
export interface DrawCmd2DNode extends BaseNode {
  category: 'design';
  kind: 'draw_cmd_2d';
  op: DrawCommandOp;
  xExpr?: string;
  yExpr?: string;
  wExpr?: string;
  hExpr?: string;
  rExpr?: string;
  x2Expr?: string;
  y2Expr?: string;
  cx1Expr?: string;
  cy1Expr?: string;
  cx2Expr?: string;
  cy2Expr?: string;
  angleExpr?: string;
  startAngleExpr?: string;
  endAngleExpr?: string;
  sidesExpr?: string;
  color?: string;
  color2?: string;
  strokeColor?: string;
  lineWidth?: number;
  alpha?: number;
  lineDash?: string;
  compositeOp?: DrawCompositeOp;
  text?: string;
  font?: string;
  path?: string;
  /** Optional procedural loop count expression (exposes loop index `i` and total `n` to all expressions). */
  repeatCountExpr?: string;
  stepXExpr?: string;
  stepYExpr?: string;
  stepAngleExpr?: string;
  stepScaleExpr?: string;
}

/** 2D Transform, Clip, Procedural Repeat & Sub-Program Group node for hierarchical 2D drawing. */
export interface DrawGroup2DNode extends BaseNode {
  category: 'design';
  kind: 'draw_group_2d';
  description?: string;
  translateXExpr?: string;
  translateYExpr?: string;
  rotateExpr?: string;
  scaleXExpr?: string;
  scaleYExpr?: string;
  alphaExpr?: string;
  clipEnabled?: boolean;
  clipWExpr?: string;
  clipHExpr?: string;
  /** Optional procedural repeat count expression (injects loop index `i` and total `n`). */
  repeatCountExpr?: string;
  stepXExpr?: string;
  stepYExpr?: string;
  stepAngleExpr?: string;
  stepScaleExpr?: string;
  /** Optional embedded visual 2D drawing sub-program SpecGraph (double-click to edit). */
  subGraph?: SpecGraph;
}

export type Viewport3DRenderer = 'webgl2' | 'webgl' | 'auto';
export type Viewport3DShading = 'pbr' | 'phong' | 'flat' | 'wireframe';

export interface Viewport3DNode extends BaseNode {
  category: 'view';
  kind: 'viewport_3d';
  widthPx: number;
  heightPx: number;
  renderer: Viewport3DRenderer;
  bgHex: string;
  cameraMode: 'perspective' | 'orthographic';
  fovDeg: number;
  cameraDist: number;
  cameraYawDeg: number;
  cameraPitchDeg: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  enableOrbit: boolean;
  showGrid: boolean;
  showAxes: boolean;
  wireframe: boolean;
  shading: Viewport3DShading;
  ambientLightHex: string;
  ambientIntensity: number;
  keyLightPos: [number, number, number];
  keyLightHex: string;
  ariaLabel?: string;
}

export type Model3DPrimitive =
  | 'cube'
  | 'sphere'
  | 'torus'
  | 'cylinder'
  | 'cone'
  | 'pyramid'
  | 'plane'
  | 'icosahedron'
  | 'octahedron'
  | 'capsule'
  | 'prism'
  | 'gear'
  | 'torus_knot'
  | 'custom_obj'
  | 'gltf_url';

export type Material3DPattern = 'solid' | 'checker' | 'stripes' | 'grid' | 'plasma' | 'fresnel_glow';

export interface Material3DDef {
  colorHex: string;
  secondaryColorHex?: string;
  metallic: number;
  roughness: number;
  emissiveHex?: string;
  opacity?: number;
  wireframe?: boolean;
  doubleSided?: boolean;
  pattern?: Material3DPattern;
  patternScale?: number;
}

export interface Model3DNode extends BaseNode {
  category: 'design';
  kind: 'model_3d';
  primitive: Model3DPrimitive;
  posXExpr: string;
  posYExpr: string;
  posZExpr: string;
  rotXExpr: string;
  rotYExpr: string;
  rotZExpr: string;
  scaleExpr: string;
  segments: number;
  objSource?: string;
  gltfUrl?: string;
  material: Material3DDef;
  subGraph?: SpecGraph;
}

export type Light3DKind = 'directional' | 'point' | 'hemisphere' | 'ambient';

export interface Light3DNode extends BaseNode {
  category: 'design';
  kind: 'light_3d';
  lightKind: Light3DKind;
  colorHex: string;
  intensity: number;
  posX: number;
  posY: number;
  posZ: number;
  castShadows?: boolean;
}

/** 3D Hierarchical Transform, Instanced Procedural Array & Sub-Program Group node. */
export interface Transform3DNode extends BaseNode {
  category: 'design';
  kind: 'transform_3d';
  description?: string;
  posXExpr: string;
  posYExpr: string;
  posZExpr: string;
  rotXExpr: string;
  rotYExpr: string;
  rotZExpr: string;
  scaleExpr: string;
  /** Optional procedural instancing count expression (injects loop index `i` and total `n`). */
  repeatCountExpr?: string;
  stepPosXExpr?: string;
  stepPosYExpr?: string;
  stepPosZExpr?: string;
  stepRotYExpr?: string;
  stepScaleExpr?: string;
  /** Optional embedded 3D scene assembly sub-program SpecGraph (double-click to edit). */
  subGraph?: SpecGraph;
}

/** Reactive 3D Camera node wired into Viewport3D. */
export interface Camera3DNode extends BaseNode {
  category: 'design';
  kind: 'camera_3d';
  cameraMode: 'perspective' | 'orthographic';
  fovExpr: string;
  eyeXExpr: string;
  eyeYExpr: string;
  eyeZExpr: string;
  targetXExpr: string;
  targetYExpr: string;
  targetZExpr: string;
  near: number;
  far: number;
}

/** Reusable PBR & Procedural Pattern 3D Material node wired into one or more Model3D nodes. */
export interface Material3DNode extends BaseNode {
  category: 'design';
  kind: 'material_3d';
  colorHex: string;
  secondaryColorHex?: string;
  metallic: number;
  roughness: number;
  emissiveHex?: string;
  opacity?: number;
  wireframe?: boolean;
  doubleSided?: boolean;
  pattern: Material3DPattern;
  patternScale: number;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * COMPOSABLE RICH TEXT DOCUMENT PRIMITIVES, EDITOR & MULTI-FORMAT EXPORT
 * ========================================================================= */

export type RichTextAlign = 'left' | 'center' | 'right' | 'justify';
export type RichDocumentPageSize = 'fluid' | 'a4' | 'letter';
export type RichDocumentTheme = 'editorial' | 'technical' | 'minimal' | 'executive';

export interface RichTextInline {
  kind: 'text' | 'link' | 'badge' | 'variable' | 'footnote_ref' | 'line_break';
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  superscript?: boolean;
  subscript?: boolean;
  colorHex?: string;
  highlightHex?: string;
  fontSizePx?: number;
  href?: string;
  variant?: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  expr?: string;
  id?: string;
}

export type RichTextBlock =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; id?: string; align?: RichTextAlign; inlines: RichTextInline[] }
  | { kind: 'paragraph'; align?: RichTextAlign; inlines: RichTextInline[] }
  | { kind: 'blockquote'; cite?: string; inlines: RichTextInline[] }
  | { kind: 'callout'; variant: 'info' | 'tip' | 'warning' | 'danger' | 'note'; title: string; inlines: RichTextInline[] }
  | {
      kind: 'list';
      listStyle: 'bullet' | 'numbered' | 'checklist';
      items: Array<{ text: string; checked?: boolean; inlines?: RichTextInline[] }>;
    }
  | { kind: 'code'; language: string; code: string; caption?: string }
  | {
      kind: 'table';
      caption?: string;
      headers: string[];
      rows: string[][];
      aligns?: Array<'left' | 'center' | 'right'>;
      striped?: boolean;
    }
  | { kind: 'image'; src: string; alt: string; caption?: string; widthPct?: number }
  | { kind: 'columns'; columnCount: 2 | 3; columns: RichTextBlock[][] }
  | { kind: 'divider'; style?: 'solid' | 'dashed' | 'ornament' }
  | { kind: 'page_break' }
  | { kind: 'toc'; title?: string };

export interface RichTextDocumentAst {
  title: string;
  subtitle?: string;
  author?: string;
  pageSize: RichDocumentPageSize;
  theme: RichDocumentTheme;
  fontFamily: string;
  baseFontSizePx: number;
  lineHeight: number;
  showToc: boolean;
  showWordCount: boolean;
  blocks: RichTextBlock[];
}

export interface RichDocumentNode extends BaseNode {
  category: 'view';
  kind: 'rich_document';
  title: string;
  subtitle?: string;
  author?: string;
  pageSize: RichDocumentPageSize;
  docTheme: RichDocumentTheme;
  fontFamily?: string;
  baseFontSizePx?: number;
  lineHeight?: number;
  editable: boolean;
  showToolbar: boolean;
  showOutline: boolean;
  showWordCount: boolean;
  showExportBar: boolean;
  markdownSource?: string;
  blocks: RichTextBlock[];
  ariaLabel?: string;
  /** Optional embedded visual sub-program SpecGraph composed of rich text block/inline/fragment nodes. */
  subGraph?: SpecGraph;
}

export interface DocSectionNode extends BaseNode {
  category: 'design';
  kind: 'doc_section';
  heading: string;
  headingLevel: 1 | 2 | 3 | 4 | 5 | 6;
  bodyMarkdown: string;
  align?: RichTextAlign;
  pageBreakBefore?: boolean;
  columns?: 1 | 2 | 3;
  /** Optional embedded visual sub-program SpecGraph of child blocks/paragraphs/tables/callouts/inlines. */
  subGraph?: SpecGraph;
}

export type DocParagraphBlockKind =
  | 'paragraph'
  | 'blockquote'
  | 'bullet_list'
  | 'numbered_list'
  | 'checklist'
  | 'code'
  | 'callout'
  | 'divider'
  | 'toc'
  | 'page_break';

export interface DocParagraphNode extends BaseNode {
  category: 'design';
  kind: 'doc_paragraph';
  blockKind: DocParagraphBlockKind;
  text: string;
  align?: RichTextAlign;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  codeLang?: string;
  calloutTitle?: string;
  calloutVariant?: 'info' | 'tip' | 'warning' | 'danger' | 'note';
  linkHref?: string;
  colorHex?: string;
  highlightHex?: string;
  /** Optional embedded visual sub-program SpecGraph composed of `doc_inline` / `doc_list_item` nodes. */
  subGraph?: SpecGraph;
}

export interface DocTableNode extends BaseNode {
  category: 'design';
  kind: 'doc_table';
  caption?: string;
  headers: string[];
  staticRows: string[][];
  striped?: boolean;
  bordered?: boolean;
  /** Optional embedded visual sub-program SpecGraph composed of `doc_table_row` nodes. */
  subGraph?: SpecGraph;
}

export type DocCalloutKind = 'info' | 'tip' | 'warning' | 'danger' | 'quote' | 'figure' | 'signature';

export interface DocCalloutNode extends BaseNode {
  category: 'design';
  kind: 'doc_callout';
  calloutKind: DocCalloutKind;
  title: string;
  body: string;
  citeOrCaption?: string;
  imageSrc?: string;
  accentHex?: string;
  /** Optional embedded visual sub-program SpecGraph composed of `doc_inline` / `doc_paragraph` nodes. */
  subGraph?: SpecGraph;
}

export type RichTextInlineKind = RichTextInline['kind'];

export interface RichTextListItem {
  text: string;
  checked?: boolean;
  inlines?: RichTextInline[];
}

/** First-class atomic Rich Text Inline Run node (text marks, links, badges, reactive expressions, footnotes, line breaks). */
export interface DocInlineNode extends BaseNode {
  category: 'design';
  kind: 'doc_inline';
  inlineKind: RichTextInlineKind;
  text: string;
  expr?: string;
  logicGraph?: LogicGraph;
  href?: string;
  badgeVariant?: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  footnoteId?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  code?: boolean;
  superscript?: boolean;
  subscript?: boolean;
  colorHex?: string;
  highlightHex?: string;
  fontSizePx?: number;
}

/** First-class atomic Rich Text List / Checklist Item node (supports wired DocInline runs & reactive checkedExpr). */
export interface DocListItemNode extends BaseNode {
  category: 'design';
  kind: 'doc_list_item';
  text: string;
  checked?: boolean;
  checkedExpr?: string;
  logicGraph?: LogicGraph;
  indentLevel?: 0 | 1 | 2;
  subGraph?: SpecGraph;
}

/** First-class atomic Rich Text Table Header / Body Row node. */
export interface DocTableRowNode extends BaseNode {
  category: 'design';
  kind: 'doc_table_row';
  isHeader?: boolean;
  cells: string[];
  aligns?: Array<'left' | 'center' | 'right'>;
  highlightHex?: string;
}

/** Reusable Rich Text Document Sub-Program Fragment (encapsulates multi-block templates, conditional inclusion & multi-column layouts). */
export interface DocFragmentNode extends BaseNode {
  category: 'design';
  kind: 'doc_fragment';
  fragmentName: string;
  description?: string;
  columns?: 1 | 2 | 3;
  pageBreakBefore?: boolean;
  conditionExpr?: string;
  logicGraph?: LogicGraph;
  subGraph: SpecGraph;
}

/** First-class Document Page Setup, Typography & Theme node (`DocStyle` port -> `rich_document.docStyle`). */
export interface DocStyleNode extends BaseNode {
  category: 'design';
  kind: 'doc_style';
  pageSize: RichDocumentPageSize;
  docTheme: RichDocumentTheme;
  fontFamily: string;
  baseFontSizePx: number;
  lineHeight: number;
  accentHex?: string;
  headerText?: string;
  footerText?: string;
  showPageNumbers?: boolean;
}

/* =========================================================================
 * FULL VIDEO & AUDIO MEDIA STACK (FRAME-BY-FRAME, AUDIO DAW & LOW-LEVEL DSP)
 * ========================================================================= */

export type AudioSourceKind =
  | 'synth_sine'
  | 'synth_square'
  | 'synth_saw'
  | 'synth_triangle'
  | 'synth_chord'
  | 'synth_drum'
  | 'sweep'
  | 'white_noise'
  | 'file_url';

export type AudioDspKind =
  | 'gain'
  | 'lowpass'
  | 'highpass'
  | 'bandpass'
  | 'eq3'
  | 'compressor'
  | 'delay'
  | 'reverb'
  | 'distortion'
  | 'normalize'
  | 'reverse';

export interface AudioClipNode extends BaseNode {
  category: 'design';
  kind: 'audio_clip';
  sourceKind: AudioSourceKind;
  sampleRate: number;
  durationSec: number;
  freqHzExpr: string;
  gainDb: number;
  loop?: boolean;
  mediaUrl?: string;
  trimStartSec?: number;
  trimEndSec?: number;
}

export interface AudioDspNode extends BaseNode {
  category: 'design';
  kind: 'audio_dsp';
  dspKind: AudioDspKind;
  param1Expr: string;
  param2Expr: string;
  mixExpr: string;
  bypass?: boolean;
  subGraph?: SpecGraph;
}

export interface AudioEditorNode extends BaseNode {
  category: 'view';
  kind: 'audio_editor';
  title: string;
  sampleRate: number;
  showWaveform: boolean;
  showSpectrum: boolean;
  showMeters: boolean;
  allowImport: boolean;
  allowExport: boolean;
  lazyLoad?: boolean;
  ariaLabel?: string;
}

export type VideoSourceKind =
  | 'color_bars'
  | 'plasma_wave'
  | 'moving_grid'
  | 'kinetic_bars'
  | 'countdown_slate'
  | 'file_url';

export type VideoDspKind =
  | 'brightness_contrast'
  | 'saturation_hue'
  | 'grayscale'
  | 'sepia'
  | 'invert'
  | 'threshold'
  | 'blur'
  | 'sharpen'
  | 'edge_detect'
  | 'chroma_key'
  | 'vignette'
  | 'pixelate'
  | 'flip_h'
  | 'flip_v'
  | 'lut_grade';

export interface VideoClipNode extends BaseNode {
  category: 'design';
  kind: 'video_clip';
  sourceKind: VideoSourceKind;
  widthPx: number;
  heightPx: number;
  fps: number;
  frameCount: number;
  mediaUrl?: string;
  inFrame: number;
  outFrame: number;
}

export interface VideoDspNode extends BaseNode {
  category: 'design';
  kind: 'video_dsp';
  dspKind: VideoDspKind;
  amountExpr: string;
  param2Expr: string;
  keyHex?: string;
  lutPreset?: 'warm' | 'cool' | 'noir' | 'cinema';
  bypass?: boolean;
  subGraph?: SpecGraph;
}

export interface VideoEditorNode extends BaseNode {
  category: 'view';
  kind: 'video_editor';
  title: string;
  widthPx: number;
  heightPx: number;
  fps: number;
  showFilmstrip: boolean;
  showHistogram: boolean;
  allowFramePaint: boolean;
  allowImport: boolean;
  allowExport: boolean;
  lazyLoad?: boolean;
  ariaLabel?: string;
}

/* =========================================================================
 * OFFICE-COMPATIBLE COMPOSABLE RIBBON CONTROL (TABS, GROUPS, COMMANDS, GALLERIES, BACKSTAGE)
 * ========================================================================= */

export type RibbonTheme = 'office_light' | 'office_dark' | 'office_colorful' | 'fluent_mica';
export type RibbonLayoutMode = 'classic' | 'simplified';
export type RibbonButtonKind =
  | 'push'
  | 'toggle'
  | 'split'
  | 'dropdown'
  | 'combobox'
  | 'color_picker'
  | 'checkbox'
  | 'separator';
export type RibbonButtonSize = 'large' | 'medium' | 'small';

export interface RibbonBackstageItemDef {
  id: string;
  label: string;
  icon?: string;
  description?: string;
  actionName?: string;
  actionExpr?: string;
  divider?: boolean;
}

export interface RibbonMenuItemDef {
  id: string;
  label: string;
  icon?: string;
  shortcut?: string;
  description?: string;
  actionName?: string;
  actionExpr?: string;
  divider?: boolean;
}

export interface RibbonGalleryItemDef {
  id: string;
  label: string;
  category?: string;
  previewText?: string;
  previewBgHex?: string;
  previewFgHex?: string;
  previewFontWeight?: 'normal' | '600' | '700';
  previewFontSizePx?: number;
  actionExpr?: string;
}

export interface RibbonNode extends BaseNode {
  category: 'view';
  kind: 'ribbon';
  appTitle: string;
  documentTitle?: string;
  accentHex: string;
  theme: RibbonTheme;
  layoutMode: RibbonLayoutMode;
  collapsible: boolean;
  collapsed: boolean;
  showQat: boolean;
  qatPosition: 'above' | 'below';
  showSearch: boolean;
  searchPlaceholder?: string;
  showFileBackstage: boolean;
  fileLabel: string;
  backstageItems: RibbonBackstageItemDef[];
  showKeyTips: boolean;
  activeTabId: string;
  templateName?: string;
  resourceKey?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

export interface RibbonTabNode extends BaseNode {
  category: 'design';
  kind: 'ribbon_tab';
  tabId: string;
  label: string;
  keyTip: string;
  contextualGroup?: string;
  contextualColorHex?: string;
  visibleWhenExpr?: string;
  order: number;
  subGraph?: SpecGraph;
}

export interface RibbonGroupNode extends BaseNode {
  category: 'design';
  kind: 'ribbon_group';
  groupId: string;
  label: string;
  icon?: string;
  showDialogLauncher: boolean;
  dialogActionName?: string;
  collapsePriority: number;
  templateName?: string;
  subGraph?: SpecGraph;
}

export interface RibbonButtonNode extends BaseNode {
  category: 'design';
  kind: 'ribbon_button';
  commandId: string;
  label: string;
  icon: string;
  buttonKind: RibbonButtonKind;
  size: RibbonButtonSize;
  keyTip: string;
  shortcut?: string;
  screenTipTitle?: string;
  screenTipBody?: string;
  checkedExpr?: string;
  disabledExpr?: string;
  valueExpr?: string;
  actionExpr?: string;
  menuItems?: RibbonMenuItemDef[];
  options?: string[];
  pinToQat?: boolean;
  templateName?: string;
}

export interface RibbonGalleryNode extends BaseNode {
  category: 'design';
  kind: 'ribbon_gallery';
  galleryId: string;
  title: string;
  columns: number;
  itemWidthPx: number;
  selectedExpr?: string;
  allowExpandPopover: boolean;
  items: RibbonGalleryItemDef[];
  templateName?: string;
}

/* =========================================================================
 * DATA-DRIVEN REPORTING, PROVABLE FORMS & FULL OFFICE OPENXML / PDF SUITE
 * ========================================================================= */

export type ReportBandKind =
  | 'report_header'
  | 'page_header'
  | 'group_header'
  | 'detail'
  | 'group_footer'
  | 'report_footer'
  | 'page_footer';

export type ReportFieldKind =
  | 'column'
  | 'formula'
  | 'aggregate'
  | 'kpi'
  | 'barcode'
  | 'page_number'
  | 'media_snapshot';

export type ReportAggregateFn = 'sum' | 'avg' | 'min' | 'max' | 'count';
export type ReportValueFormat = 'text' | 'currency' | 'percent' | 'number' | 'date' | 'badge';
export type ReportChartKind = 'bar' | 'horizontal_bar' | 'line' | 'area' | 'pie' | 'donut' | 'sparkline';

export interface ReportDocumentNode extends BaseNode {
  category: 'view';
  kind: 'report_document';
  title: string;
  subtitle?: string;
  author?: string;
  pageSize: RichDocumentPageSize;
  orientation: 'portrait' | 'landscape';
  themeHex: string;
  groupByField?: string;
  sortByField?: string;
  sortDir?: 'asc' | 'desc';
  pageRowLimit?: number;
  showExportBar: boolean;
  showGroupControls: boolean;
  showSummaryBar: boolean;
  headerText?: string;
  footerText?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

export interface ReportBandNode extends BaseNode {
  category: 'design';
  kind: 'report_band';
  bandKind: ReportBandKind;
  title: string;
  groupByField?: string;
  sortByField?: string;
  sortDir?: 'asc' | 'desc';
  filterExpr?: string;
  logicGraph?: LogicGraph;
  columns?: 1 | 2 | 3;
  pageBreakAfter?: boolean;
  repeatPerRow?: boolean;
  accentHex?: string;
  subGraph?: SpecGraph;
}

export interface ReportFieldNode extends BaseNode {
  category: 'design';
  kind: 'report_field';
  fieldKind: ReportFieldKind;
  label: string;
  fieldName: string;
  expr?: string;
  logicGraph?: LogicGraph;
  aggregateFn?: ReportAggregateFn;
  format: ReportValueFormat;
  currencySymbol?: string;
  decimals?: number;
  align?: 'left' | 'center' | 'right';
  accentHex?: string;
  conditionExpr?: string;
}

export interface ReportChartNode extends BaseNode {
  category: 'design';
  kind: 'report_chart';
  chartKind: ReportChartKind;
  title: string;
  labelField: string;
  valueField: string;
  seriesExpr?: string;
  logicGraph?: LogicGraph;
  paletteHex?: string;
  showLegend?: boolean;
  showValues?: boolean;
  widthPx?: number;
  heightPx?: number;
}

export type FormLayoutMode = 'vertical' | 'grid_2col' | 'wizard_steps' | 'tabs';
export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'email'
  | 'date'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'radio'
  | 'toggle'
  | 'slider'
  | 'rating'
  | 'signature'
  | 'file'
  | 'computed';

export interface FormBuilderNode extends BaseNode {
  category: 'view';
  kind: 'form_builder';
  title: string;
  subtitle?: string;
  layoutMode: FormLayoutMode;
  submitLabel: string;
  resetLabel?: string;
  showProgressBar: boolean;
  showValidationSummary: boolean;
  allowPdfExport: boolean;
  allowDocxExport: boolean;
  submitActionExpr?: string;
  logicGraph?: LogicGraph;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

export interface FormSectionNode extends BaseNode {
  category: 'design';
  kind: 'form_section';
  title: string;
  subtitle?: string;
  stepOrder: number;
  columns?: 1 | 2 | 3;
  collapsible?: boolean;
  visibleExpr?: string;
  validationExpr?: string;
  logicGraph?: LogicGraph;
  subGraph?: SpecGraph;
}

export interface FormFieldNode extends BaseNode {
  category: 'design';
  kind: 'form_field';
  fieldType: FormFieldType;
  fieldKey: string;
  label: string;
  placeholder?: string;
  defaultValue?: string;
  options?: string[];
  required?: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  visibleExpr?: string;
  enabledExpr?: string;
  validationExpr?: string;
  computedExpr?: string;
  logicGraph?: LogicGraph;
  validationMessage?: string;
  helpText?: string;
  colSpan?: 1 | 2 | 3;
  bindState?: string;
}

export type OfficeFormatMode = 'docx' | 'xlsx' | 'pptx' | 'pdf' | 'all';
export type OfficeSlideLayout =
  | 'title'
  | 'title_content'
  | 'two_column'
  | 'kpi_dashboard'
  | 'table_chart'
  | 'media_visual'
  | 'section_break';

export interface OfficeSheetColumnDef {
  header: string;
  key: string;
  width?: number;
  format?: 'text' | 'number' | 'currency' | 'percent' | 'formula';
}

export interface OfficeSheetFormulaRowDef {
  label: string;
  formulas: string[];
}

export interface OfficeDocumentNode extends BaseNode {
  category: 'view';
  kind: 'office_document';
  officeFormat: OfficeFormatMode;
  title: string;
  subject?: string;
  author?: string;
  company?: string;
  pageSize: RichDocumentPageSize;
  orientation: 'portrait' | 'landscape';
  themeHex: string;
  showExportBar: boolean;
  showOutline: boolean;
  showPackageInspector: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

export interface OfficeSheetNode extends BaseNode {
  category: 'design';
  kind: 'office_sheet';
  sheetName: string;
  freezeHeaderRow: boolean;
  autoFilter: boolean;
  columns: OfficeSheetColumnDef[];
  staticRows: string[][];
  formulaRows?: OfficeSheetFormulaRowDef[];
  accentHex?: string;
  subGraph?: SpecGraph;
}

export interface OfficeSlideNode extends BaseNode {
  category: 'design';
  kind: 'office_slide';
  slideLayout: OfficeSlideLayout;
  title: string;
  subtitle?: string;
  bullets: string[];
  speakerNotes?: string;
  bgHex?: string;
  accentHex?: string;
  transition?: 'none' | 'fade' | 'push' | 'wipe';
  subGraph?: SpecGraph;
}

export interface OfficeSectionNode extends BaseNode {
  category: 'design';
  kind: 'office_section';
  heading: string;
  headingLevel: 1 | 2 | 3 | 4 | 5 | 6;
  bodyMarkdown: string;
  headerText?: string;
  footerText?: string;
  watermarkText?: string;
  pageSize?: RichDocumentPageSize;
  orientation?: 'portrait' | 'landscape';
  columns?: 1 | 2 | 3;
  pageBreakBefore?: boolean;
  conditionExpr?: string;
  logicGraph?: LogicGraph;
  subGraph?: SpecGraph;
}

/* =========================================================================
 * ATOMIC MATH PRIMITIVES -> HIGHER-LEVEL PHYSICS ENGINE & CROSS-DOMAIN ATOMS
 * ========================================================================= */

export type MathConstKind = 'literal' | 'pi' | 'tau' | 'e' | 'gravity' | 'dt' | 'vec2' | 'vec3';

/** Tier 0 Atomic Math Constant / Scalar / Vector literal node. */
export interface MathConstNode extends BaseNode {
  category: 'viewmodel';
  kind: 'math_const';
  constKind: MathConstKind;
  valueX: number;
  valueY?: number;
  valueZ?: number;
  unit?: string;
  description?: string;
}

export type MathOpKind =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'pow'
  | 'sqrt'
  | 'abs'
  | 'sin'
  | 'cos'
  | 'atan2'
  | 'min'
  | 'max'
  | 'clamp'
  | 'lerp'
  | 'vec2'
  | 'vec3'
  | 'dot'
  | 'cross'
  | 'norm'
  | 'length';

/** Tier 0 Atomic Math / Trig / Vector operation node (composable into Physics, Shaders & DSP). */
export interface MathOpNode extends BaseNode {
  category: 'viewmodel';
  kind: 'math_op';
  op: MathOpKind;
  aExpr?: string;
  bExpr?: string;
  cExpr?: string;
  description?: string;
  logicGraph?: LogicGraph;
}

export type PhysicsForceKind = 'gravity' | 'spring' | 'drag' | 'wind' | 'radial' | 'custom_expr';

/** Tier 1 Composite Physics Force Field built on top of atomic MathOp / MathConst primitives. */
export interface PhysicsForceNode extends BaseNode {
  category: 'design';
  kind: 'physics_force';
  forceKind: PhysicsForceKind;
  fxExpr: string;
  fyExpr: string;
  stiffness?: number;
  damping?: number;
  anchorX?: number;
  anchorY?: number;
  enabledExpr?: string;
  accentHex?: string;
  subGraph?: SpecGraph;
}

export type PhysicsBodyShape = 'circle' | 'box' | 'polygon' | 'point';

/** Tier 1 Composite Rigid / Kinematic Physics Body driven by atomic math & force fields. */
export interface PhysicsBodyNode extends BaseNode {
  category: 'design';
  kind: 'physics_body';
  bodyShape: PhysicsBodyShape;
  isStatic: boolean;
  mass: number;
  restitution: number;
  friction: number;
  radiusPx: number;
  widthPx: number;
  heightPx: number;
  initXExpr: string;
  initYExpr: string;
  initVxExpr: string;
  initVyExpr: string;
  fillHex: string;
  label?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive 2D Physics World Simulation Surface (Verlet / Semi-Implicit Euler). */
export interface PhysicsWorldNode extends BaseNode {
  category: 'view';
  kind: 'physics_world';
  title: string;
  widthPx: number;
  heightPx: number;
  gravityY: number;
  timeStepMs: number;
  damping: number;
  showVectors: boolean;
  showGrid: boolean;
  showTelemetry: boolean;
  bgHex: string;
  autoPlay: boolean;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

/** Tier 0 Atomic 3D Vertex / Triangle / Face Geometry Primitive for procedural 3D meshes. */
export interface MeshVertex3DNode extends BaseNode {
  category: 'design';
  kind: 'mesh_vertex_3d';
  primKind: 'vertex' | 'triangle' | 'quad' | 'extrude_ring' | 'uv_point';
  xExpr: string;
  yExpr: string;
  zExpr: string;
  u?: number;
  v?: number;
  colorHex?: string;
  indicesCsv?: string;
}

/** Tier 0 Atomic 3D Procedural Shader Operation Node feeding Material3D. */
export interface ShaderOp3DNode extends BaseNode {
  category: 'design';
  kind: 'shader_op_3d';
  shaderOp: 'noise' | 'fresnel' | 'checker' | 'gradient' | 'mix_color' | 'uv_scroll' | 'rim_light';
  colorAHex: string;
  colorBHex: string;
  scaleExpr: string;
  speedExpr?: string;
  intensityExpr?: string;
}

/** Tier 0 Atomic Audio Sample Oscillator / Envelope Primitive feeding AudioDSP & AudioEditor. */
export interface AudioOscNode extends BaseNode {
  category: 'design';
  kind: 'audio_osc';
  oscKind: 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise' | 'adsr_env';
  freqExpr: string;
  gainExpr: string;
  detuneCents?: number;
  attackMs?: number;
  releaseMs?: number;
}

/** Tier 0 Atomic Video Per-Pixel RGBA Kernel Primitive feeding VideoDSP & VideoEditor. */
export interface VideoPixelOpNode extends BaseNode {
  category: 'design';
  kind: 'video_pixel_op';
  pixelOp: 'channel_gain' | 'threshold' | 'invert' | 'matrix_3x3' | 'blend' | 'vignette' | 'scanline';
  rExpr: string;
  gExpr: string;
  bExpr: string;
  strengthExpr: string;
  blendHex?: string;
}

/** Tier 0 Atomic Office Ribbon Command / QAT / Backstage / Menu Item Primitive. */
export interface RibbonCommandNode extends BaseNode {
  category: 'design';
  kind: 'ribbon_command';
  role: 'menu_item' | 'qat_action' | 'backstage_entry' | 'gallery_item' | 'separator';
  commandId: string;
  label: string;
  icon?: string;
  shortcut?: string;
  actionExpr?: string;
  enabledExpr?: string;
}

/** Tier 0 Atomic Excel Spreadsheet Cell / Formula Primitive feeding OfficeSheet. */
export interface OfficeCellNode extends BaseNode {
  category: 'design';
  kind: 'office_cell';
  cellRef: string;
  valueExpr: string;
  formulaExpr?: string;
  numFormat?: 'general' | 'currency' | 'percent' | 'number' | 'date';
  bold?: boolean;
  fillHex?: string;
}

/** Tier 0 Atomic Word / PowerPoint Styled Text Run Primitive feeding OfficeSection & OfficeSlide. */
export interface OfficeRunNode extends BaseNode {
  category: 'design';
  kind: 'office_run';
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSizePt?: number;
  colorHex?: string;
  highlightHex?: string;
}

/** Tier 0 Atomic Provable Form Validation / Visibility Rule Primitive (emits Lean 4 theorems!). */
export interface FormRuleNode extends BaseNode {
  category: 'design';
  kind: 'form_rule';
  ruleKind: 'range' | 'regex' | 'required_if' | 'cross_field' | 'lean_prop';
  targetFieldKey: string;
  expr: string;
  errorMessage: string;
  minBound?: number;
  maxBound?: number;
  logicGraph?: LogicGraph;
}

/** Tier 0 Atomic Low-Level UI / Layout DOM Primitive (box, span, flex_row, flex_col, svg_icon, spacer). */
export interface UiAtomNode extends BaseNode {
  category: 'view';
  kind: 'ui_atom';
  atomKind: 'box' | 'span' | 'flex_row' | 'flex_col' | 'svg_icon' | 'spacer' | 'portal_slot';
  text?: string;
  gapPx?: number;
  paddingPx?: number;
  bgHex?: string;
  fgHex?: string;
  radiusPx?: number;
  svgPath?: string;
  ariaLabel?: string;
}

export type SchemaFieldType = 'Nat' | 'Int' | 'String' | 'Bool' | 'Date' | 'Json' | 'Array' | 'Ref';

/** Tier 0 Atomic Visual Database Column / Document Field Primitive. */
export interface SchemaFieldNode extends BaseNode {
  category: 'data';
  kind: 'schema_field';
  fieldName: string;
  fieldType: SchemaFieldType;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  nullable?: boolean;
  unique?: boolean;
  indexed?: boolean;
  defaultValue?: string;
  /** Optional nested JSON/Document path (e.g. "profile.plan" or "billing.seats") for Document/NoSQL databases. */
  docPath?: string;
  validationExpr?: string;
  logicGraph?: LogicGraph;
  description?: string;
}

export type SchemaRelationKind =
  | 'one_to_one'
  | 'one_to_many'
  | 'many_to_one'
  | 'many_to_many'
  | 'embed_doc'
  | 'ref_id';

/** Tier 0 Atomic Relational Foreign Key / Document Reference / Embed Edge Primitive. */
export interface SchemaRelationNode extends BaseNode {
  category: 'data';
  kind: 'schema_relation';
  relationKind: SchemaRelationKind;
  sourceField: string;
  targetTable: string;
  targetField: string;
  onDelete: 'restrict' | 'cascade' | 'set_null';
  description?: string;
}

export type SchemaIndexKind = 'btree' | 'unique' | 'fulltext' | 'gin_json' | 'ttl' | 'check_expr';

/** Tier 0 Atomic Database Index, Unique Key, TTL Expiry, or CHECK Constraint Primitive. */
export interface SchemaIndexNode extends BaseNode {
  category: 'data';
  kind: 'schema_index';
  indexKind: SchemaIndexKind;
  indexName: string;
  fieldsCsv: string;
  checkExpr?: string;
  logicGraph?: LogicGraph;
  ttlSeconds?: number;
}

/** Tier 0 Atomic Initial Seed Rows / Virtual Fixture Generator Primitive. */
export interface DataSeedNode extends BaseNode {
  category: 'data';
  kind: 'data_seed';
  targetTable?: string;
  generatorPattern: 'static' | 'sequential' | 'realistic_virtual';
  virtualCount: number;
  rows: RuntimeRecord[];
}

export type DataSchemaModel = 'relational' | 'document' | 'key_value' | 'graph';

/** Tier 1 Composite Visual Table / Document Collection Schema Node (drill-down subGraph + ⇄ To Nodes). */
export interface DataSchemaNode extends BaseNode {
  category: 'data';
  kind: 'data_schema';
  schemaModel: DataSchemaModel;
  tableName: string;
  namespace?: string;
  description?: string;
  subGraph?: SpecGraph;
}

export type CustomDataDriverKind =
  | 'virtual_memory'
  | 'local_storage'
  | 'indexed_db'
  | 'sqlite'
  | 'postgres'
  | 'mysql'
  | 'sqlserver'
  | 'ms_access'
  | 'mongodb'
  | 'firestore'
  | 'dynamodb'
  | 'custom_adapter';

export type CustomDataExecutionMode = 'virtual' | 'local_browser' | 'init_script' | 'live_connector';

/** Tier 1 Extensible Custom Data Source Definition & Driver Adapter Node (drill-down subGraph + ⇄ To Nodes). */
export interface CustomDataSourceNode extends BaseNode {
  category: 'data';
  kind: 'custom_datasource';
  driverKind: CustomDataDriverKind;
  executionMode: CustomDataExecutionMode;
  adapterId: string;
  databaseName: string;
  connectionUri: string;
  storageKey?: string;
  autoInit: boolean;
  pluginConfigJson?: string;
  description?: string;
  subGraph?: SpecGraph;
}

/** Tier 1 Versioned Database Schema Builder & Initializer Node (emits SQL DDL / MongoDB / Firestore / DynamoDB / IndexedDB init scripts). */
export interface DataMigrationNode extends BaseNode {
  category: 'data';
  kind: 'data_migration';
  version: string;
  targetDialect: CustomDataDriverKind;
  includeSeedData: boolean;
  dropIfExists: boolean;
  customUpSql?: string;
  customDownSql?: string;
  subGraph?: SpecGraph;
}

/** Tier 2 Interactive Visual Database & Custom Data Source Workbench View Surface. */
export interface DbWorkbenchNode extends BaseNode {
  category: 'view';
  kind: 'db_workbench';
  title: string;
  subtitle?: string;
  defaultTab: 'tables' | 'schema' | 'init_script' | 'adapters';
  allowCrud: boolean;
  showDocumentJson: boolean;
  allowExportScript: boolean;
  accentHex?: string;
  ariaLabel?: string;
  subGraph?: SpecGraph;
}

export type DataNode =
  | DataSourceNode
  | DataQueryNode
  | QueryOpAtomNode
  | SchemaFieldNode
  | SchemaRelationNode
  | SchemaIndexNode
  | DataSeedNode
  | DataSchemaNode
  | CustomDataSourceNode
  | DataMigrationNode
  | DcsTagAtomNode
  | DcsHistorianNode
  | ShaderUniformAtomNode
  | ShaderBufferAtomNode
  | MatrixArrayAtomNode
  | NumericWorkspaceNode
  | OsClipboardAtomNode
  | OsPickerAtomNode
  | HwDeviceAtomNode
  | HwPeripheralHubNode;

/* =========================================================================
 * DOMAIN OBJECT MODELS, DATABASE/ORM MAPPING, SERVICES, DI/IoC & MOCKING
 * ========================================================================= */

export type DomainEntityKind = 'entity' | 'aggregate' | 'value_object' | 'dto';

export interface DomainFieldDef {
  name: string;
  type: LeanType;
  primaryKey?: boolean;
  required?: boolean;
  unique?: boolean;
  nullable?: boolean;
  columnName?: string;
  defaultValue?: string;
  validationExpr?: string;
  foreignKey?: DataForeignKeyRef;
}

export interface DomainMethodDef {
  name: string;
  params: string;
  returnType: LeanType | 'List';
  expr: string;
  doc?: string;
}

export interface DomainEntityNode extends BaseNode {
  category: 'domain';
  kind: 'domain_entity';
  entityKind: DomainEntityKind;
  namespace?: string;
  tableName?: string;
  fields: DomainFieldDef[];
  invariants: string[];
  methods?: DomainMethodDef[];
  description?: string;
  /** Optional embedded visual sub-program SpecGraph composed of `domain_field`, `service_method` & `invariant` nodes. */
  subGraph?: SpecGraph;
}

/** First-class atomic Domain Entity field / property / FK / validation node. */
export interface DomainFieldNode extends BaseNode {
  category: 'domain';
  kind: 'domain_field';
  fieldName: string;
  fieldType: LeanType;
  primaryKey?: boolean;
  required?: boolean;
  unique?: boolean;
  nullable?: boolean;
  defaultValue?: string;
  validationExpr?: string;
  columnName?: string;
  foreignKey?: DataForeignKeyRef;
  description?: string;
}

export type DbDialect = 'sqlite' | 'postgres' | 'sqlserver' | 'ef_core' | 'prisma' | 'diesel';

export interface DbColumnMapDef {
  property: string;
  column: string;
  sqlType: string;
  nullable?: boolean;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  unique?: boolean;
  indexed?: boolean;
}

export type DbRelationKind = 'one_to_one' | 'one_to_many' | 'many_to_one' | 'many_to_many';

export interface DbRelationDef {
  name: string;
  kind: DbRelationKind;
  targetEntity: string;
  foreignKey: string;
  cascadeDelete?: boolean;
}

export interface DbMappingNode extends BaseNode {
  category: 'domain';
  kind: 'db_mapping';
  dialect: DbDialect;
  tableName: string;
  schemaName?: string;
  entityName: string;
  primaryKey: string;
  columns: DbColumnMapDef[];
  relations: DbRelationDef[];
  indexes?: string[];
  seedRows?: RuntimeRecord[];
  /** Optional embedded visual sub-program SpecGraph composed of `db_column` nodes. */
  subGraph?: SpecGraph;
}

/** First-class atomic Database/ORM column, index & foreign-key relation node. */
export interface DbColumnNode extends BaseNode {
  category: 'domain';
  kind: 'db_column';
  property: string;
  column: string;
  sqlType: string;
  nullable?: boolean;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  unique?: boolean;
  indexed?: boolean;
  relationKind?: DbRelationKind;
  targetEntity?: string;
  cascadeDelete?: boolean;
}

export interface ServiceMethodParamDef {
  name: string;
  type: LeanType | 'List';
}

export interface ServiceMethodDef {
  name: string;
  params: ServiceMethodParamDef[];
  returnType: LeanType | 'List';
  isAsync?: boolean;
  summary?: string;
  postcondition?: string;
}

export interface ServiceContractNode extends BaseNode {
  category: 'domain';
  kind: 'service_contract';
  interfaceName: string;
  namespace?: string;
  methods: ServiceMethodDef[];
  description?: string;
  /** Optional embedded visual sub-program SpecGraph composed of `service_method` signature nodes. */
  subGraph?: SpecGraph;
}

export type ServiceLifetime = 'singleton' | 'scoped' | 'transient';

export interface ServiceImplMethodDef {
  name: string;
  params: string;
  returnType: LeanType | 'List';
  bodyExpr: string;
  isAsync?: boolean;
  latencyMs?: number;
}

export interface ServiceClassNode extends BaseNode {
  category: 'domain';
  kind: 'service_class';
  className: string;
  lifetime: ServiceLifetime;
  implementsContract?: string;
  constructorDeps: string[];
  methods: ServiceImplMethodDef[];
  description?: string;
  /** Optional embedded visual sub-program SpecGraph composed of `service_method` & helper nodes. */
  subGraph?: SpecGraph;
}

/** First-class atomic Service Method node (works for ServiceContract signatures, ServiceClass implementations & Domain methods — with optional LogicGraph!). */
export interface ServiceMethodNode extends BaseNode {
  category: 'domain';
  kind: 'service_method';
  methodName: string;
  params: string;
  returnType: LeanType | 'List';
  bodyExpr: string;
  postcondition?: string;
  isAsync?: boolean;
  latencyMs?: number;
  summary?: string;
  logicGraph?: LogicGraph;
}

export type DiEnvironment = 'production' | 'staging' | 'test';

export interface DiRegistrationDef {
  token: string;
  implementation: string;
  lifetime: ServiceLifetime;
  isMock?: boolean;
  factoryExpr?: string;
  tags?: string[];
}

export interface DiContainerNode extends BaseNode {
  category: 'domain';
  kind: 'di_container';
  containerName: string;
  environment: DiEnvironment;
  strictCircularCheck: boolean;
  strictCaptiveCheck: boolean;
  registrations: DiRegistrationDef[];
  description?: string;
  /** Optional embedded visual IoC Composition Root sub-program SpecGraph (`di_binding`, `di_module`, `service_class`, `mock_service`). */
  subGraph?: SpecGraph;
}

/** First-class atomic DI/IoC Registration Binding node (`token -> implementation` with lifetime & optional factory). */
export interface DiBindingNode extends BaseNode {
  category: 'domain';
  kind: 'di_binding';
  token: string;
  implementation: string;
  lifetime: ServiceLifetime;
  isMock?: boolean;
  factoryExpr?: string;
  tags?: string[];
}

/** Reusable DI/IoC Composition Sub-Program Module node (packages entities, contracts, services, bindings & mocks for reuse across containers & screens). */
export interface DiModuleNode extends BaseNode {
  category: 'domain';
  kind: 'di_module';
  moduleName: string;
  namespace?: string;
  exportedTokens?: string[];
  description?: string;
  subGraph: SpecGraph;
}

export type MockMode = 'stub' | 'fake' | 'spy' | 'fault';

export interface MockStubDef {
  method: string;
  returnExpr: string;
  returnRows?: RuntimeRecord[];
  assertMinCalls?: number;
}

export interface MockPresetDef {
  id: string;
  name: string;
  mockMode?: MockMode;
  failRate?: number;
  latencyMs?: number;
  errorMessage?: string;
  stubs: MockStubDef[];
}

export interface MockServiceNode extends BaseNode {
  category: 'domain';
  kind: 'mock_service';
  targetContract: string;
  mockMode: MockMode;
  enabled: boolean;
  latencyMs: number;
  failRate: number;
  errorMessage?: string;
  stubs: MockStubDef[];
  activePresetId?: string;
  presets?: MockPresetDef[];
  description?: string;
  /** Optional embedded visual sub-program SpecGraph composed of `mock_stub` nodes. */
  subGraph?: SpecGraph;
}

/** First-class atomic Mock Method Stub / Spy Assertion node (supports visual LogicGraph!). */
export interface MockStubNode extends BaseNode {
  category: 'domain';
  kind: 'mock_stub';
  method: string;
  returnExpr: string;
  assertMinCalls?: number;
  latencyMs?: number;
  errorMessage?: string;
  logicGraph?: LogicGraph;
}

export type DomainNode =
  | DomainEntityNode
  | DomainFieldNode
  | DbMappingNode
  | DbColumnNode
  | ServiceContractNode
  | ServiceClassNode
  | ServiceMethodNode
  | DiContainerNode
  | DiBindingNode
  | DiModuleNode
  | MockServiceNode
  | MockStubNode;

export type ViewNode =
  | ContainerNode
  | GridNode
  | SplitViewNode
  | ScrollViewNode
  | CardNode
  | ModalNode
  | DrawerNode
  | AccordionNode
  | ConditionalNode
  | TabsNode
  | TextNode
  | StatNode
  | ChartNode
  | CodeBlockNode
  | ImageNode
  | InputNode
  | SliderNode
  | DatePickerNode
  | ColorPickerNode
  | RatingNode
  | ChipGroupNode
  | TextareaNode
  | SelectNode
  | ToggleNode
  | ButtonNode
  | ProgressNode
  | StepperNode
  | BreadcrumbNode
  | AlertNode
  | ListViewNode
  | TableViewNode
  | TreeViewNode
  | NavbarNode
  | NavRailNode
  | CommandBarNode
  | DockLayoutNode
  | DockPaneNode
  | TabViewNode
  | TabPageNode
  | BadgeNode
  | AvatarNode
  | DividerNode
  | TemplatedControlNode
  | Canvas2DNode
  | Viewport3DNode
  | RichDocumentNode
  | AudioEditorNode
  | VideoEditorNode
  | RibbonNode
  | ReportDocumentNode
  | FormBuilderNode
  | OfficeDocumentNode
  | PhysicsWorldNode
  | UiAtomNode
  | DbWorkbenchNode
  | HmiDcsConsoleNode
  | HmiTrendHistorianNode
  | UiShaderSurfaceNode
  | ShaderComputeStudioNode
  | MatrixWorkbenchViewNode
  | DynSysScopeViewNode
  | DesignArtboardViewNode
  | DesignSystemBoardNode
  | OsIntegrationWorkbenchNode
  | HwMobileWorkbenchNode
  | UiVirtualListNode
  | UiFrameworkWorkbenchNode
  | TestWorkbenchViewNode;

export type OrganizationNode =
  | GroupNode
  | RerouteNode
  | PortalOutNode
  | PortalInNode
  | AppPreviewNode
  | TemplatePreviewNode;
export type TemplateScopeNode = TplPropNode | TplResourceNode | TplPartNode | TplTriggerNode | TplRootNode;

export type GraphNode =
  | LeanNode
  | DomainNode
  | ViewModelNode
  | DataNode
  | DesignNode
  | TemplateScopeNode
  | ViewNode
  | OrganizationNode;

export type NodeByKindMap = {
  lean_type: LeanTypeNode;
  lean_def: LeanDefNode;
  lean_theorem: LeanTheoremNode;
  lean_tactic: LeanTacticNode;
  lean_axiom_atom: LeanAxiomAtomNode;
  domain_entity: DomainEntityNode;
  domain_field: DomainFieldNode;
  db_mapping: DbMappingNode;
  db_column: DbColumnNode;
  service_contract: ServiceContractNode;
  service_class: ServiceClassNode;
  service_method: ServiceMethodNode;
  di_container: DiContainerNode;
  di_binding: DiBindingNode;
  di_module: DiModuleNode;
  mock_service: MockServiceNode;
  mock_stub: MockStubNode;
  tpl_prop: TplPropNode;
  tpl_resource: TplResourceNode;
  tpl_part: TplPartNode;
  tpl_trigger: TplTriggerNode;
  tpl_root: TplRootNode;
  state: StateNode;
  collection: CollectionNode;
  computed: ComputedNode;
  predicate: PredicateNode;
  action: ActionNode;
  state_machine: StateMachineNode;
  validator: ValidatorNode;
  invariant: InvariantNode;
  proof_rule: ProofRuleNode;
  effect: EffectNode;
  subprogram: SubProgramNode;
  module_ref: ModuleRefNode;
  math_const: MathConstNode;
  math_op: MathOpNode;
  fsm_state_atom: FsmStateAtomNode;
  dcs_signal_atom: DcsSignalAtomNode;
  dcs_interlock_atom: DcsInterlockAtomNode;
  dcs_alarm_atom: DcsAlarmAtomNode;
  dcs_pid_controller: DcsPidControllerNode;
  dcs_process_plant: DcsProcessPlantNode;
  dcs_control_loop: DcsControlLoopNode;
  shader_expr_atom: ShaderExprAtomNode;
  shader_workgroup_atom: ShaderWorkgroupAtomNode;
  shader_compute_stage: ShaderComputeStageNode;
  matrix_op_atom: MatrixOpAtomNode;
  compute_gpu_kernel_atom: ComputeGpuKernelAtomNode;
  dynsys_signal_atom: DynSysSignalAtomNode;
  dynsys_block_atom: DynSysBlockAtomNode;
  matrix_script: MatrixScriptNode;
  dynsys_subsystem: DynSysSubsystemNode;
  ode_solver: OdeSolverNode;
  dynsys_model: DynSysModelNode;
  datasource: DataSourceNode;
  data_query: DataQueryNode;
  query_op_atom: QueryOpAtomNode;
  dcs_tag_atom: DcsTagAtomNode;
  dcs_historian: DcsHistorianNode;
  shader_uniform_atom: ShaderUniformAtomNode;
  shader_buffer_atom: ShaderBufferAtomNode;
  matrix_array_atom: MatrixArrayAtomNode;
  numeric_workspace: NumericWorkspaceNode;
  schema_field: SchemaFieldNode;
  schema_relation: SchemaRelationNode;
  schema_index: SchemaIndexNode;
  data_seed: DataSeedNode;
  data_schema: DataSchemaNode;
  custom_datasource: CustomDataSourceNode;
  data_migration: DataMigrationNode;
  style: StyleTokenNode;
  resource: ResourceBundleNode;
  control_template: ControlTemplateNode;
  shape_2d: Shape2DNode;
  drawing_context: DrawingContextNode;
  draw_cmd_2d: DrawCmd2DNode;
  draw_group_2d: DrawGroup2DNode;
  model_3d: Model3DNode;
  light_3d: Light3DNode;
  transform_3d: Transform3DNode;
  camera_3d: Camera3DNode;
  material_3d: Material3DNode;
  doc_section: DocSectionNode;
  doc_paragraph: DocParagraphNode;
  doc_table: DocTableNode;
  doc_callout: DocCalloutNode;
  doc_inline: DocInlineNode;
  doc_list_item: DocListItemNode;
  doc_table_row: DocTableRowNode;
  doc_fragment: DocFragmentNode;
  doc_style: DocStyleNode;
  audio_clip: AudioClipNode;
  audio_dsp: AudioDspNode;
  video_clip: VideoClipNode;
  video_dsp: VideoDspNode;
  ribbon_tab: RibbonTabNode;
  ribbon_group: RibbonGroupNode;
  ribbon_button: RibbonButtonNode;
  ribbon_gallery: RibbonGalleryNode;
  report_band: ReportBandNode;
  report_field: ReportFieldNode;
  report_chart: ReportChartNode;
  form_section: FormSectionNode;
  form_field: FormFieldNode;
  office_sheet: OfficeSheetNode;
  office_slide: OfficeSlideNode;
  office_section: OfficeSectionNode;
  physics_force: PhysicsForceNode;
  physics_body: PhysicsBodyNode;
  mesh_vertex_3d: MeshVertex3DNode;
  shader_op_3d: ShaderOp3DNode;
  audio_osc: AudioOscNode;
  video_pixel_op: VideoPixelOpNode;
  ribbon_command: RibbonCommandNode;
  office_cell: OfficeCellNode;
  office_run: OfficeRunNode;
  form_rule: FormRuleNode;
  style_prop_atom: StylePropAtomNode;
  ui_event_atom: UiEventAtomNode;
  chart_series_atom: ChartSeriesAtomNode;
  audio_sample_atom: AudioSampleAtomNode;
  video_frame_atom: VideoFrameAtomNode;
  dcs_mimic_atom: DcsMimicAtomNode;
  dcs_mimic_screen: DcsMimicScreenNode;
  shader_vertex_attr_atom: ShaderVertexAttrAtomNode;
  shader_vertex_stage: ShaderVertexStageNode;
  shader_fragment_stage: ShaderFragmentStageNode;
  shader_pipeline: ShaderPipelineNode;
  ui_shader_effect: UiShaderEffectNode;
  design_paint_atom: DesignPaintAtomNode;
  design_effect_atom: DesignEffectAtomNode;
  design_vector_atom: DesignVectorAtomNode;
  design_layout_atom: DesignLayoutAtomNode;
  design_variable_atom: DesignVariableAtomNode;
  design_frame: DesignFrameNode;
  design_text: DesignTextNode;
  design_component: DesignComponentNode;
  design_instance: DesignInstanceNode;
  design_page: DesignPageNode;
  group: GroupNode;
  reroute: RerouteNode;
  portal_out: PortalOutNode;
  portal_in: PortalInNode;
  app_preview: AppPreviewNode;
  template_preview: TemplatePreviewNode;
  container: ContainerNode;
  grid: GridNode;
  split_view: SplitViewNode;
  scroll: ScrollViewNode;
  card: CardNode;
  modal: ModalNode;
  drawer: DrawerNode;
  accordion: AccordionNode;
  conditional: ConditionalNode;
  tabs: TabsNode;
  text: TextNode;
  stat: StatNode;
  chart: ChartNode;
  code_block: CodeBlockNode;
  image: ImageNode;
  input: InputNode;
  slider: SliderNode;
  date_picker: DatePickerNode;
  color_picker: ColorPickerNode;
  rating: RatingNode;
  chip_group: ChipGroupNode;
  textarea: TextareaNode;
  select: SelectNode;
  toggle: ToggleNode;
  button: ButtonNode;
  progress: ProgressNode;
  stepper: StepperNode;
  breadcrumb: BreadcrumbNode;
  alert: AlertNode;
  list: ListViewNode;
  table: TableViewNode;
  tree_view: TreeViewNode;
  navbar: NavbarNode;
  nav_rail: NavRailNode;
  command_bar: CommandBarNode;
  dock_layout: DockLayoutNode;
  dock_pane: DockPaneNode;
  tab_view: TabViewNode;
  tab_page: TabPageNode;
  badge: BadgeNode;
  avatar: AvatarNode;
  divider: DividerNode;
  templated_control: TemplatedControlNode;
  canvas_2d: Canvas2DNode;
  viewport_3d: Viewport3DNode;
  rich_document: RichDocumentNode;
  audio_editor: AudioEditorNode;
  video_editor: VideoEditorNode;
  ribbon: RibbonNode;
  report_document: ReportDocumentNode;
  form_builder: FormBuilderNode;
  office_document: OfficeDocumentNode;
  physics_world: PhysicsWorldNode;
  ui_atom: UiAtomNode;
  db_workbench: DbWorkbenchNode;
  hmi_dcs_console: HmiDcsConsoleNode;
  hmi_trend_historian: HmiTrendHistorianNode;
  ui_shader_surface: UiShaderSurfaceNode;
  shader_compute_studio: ShaderComputeStudioNode;
  matrix_workbench_view: MatrixWorkbenchViewNode;
  dynsys_scope_view: DynSysScopeViewNode;
  design_artboard_view: DesignArtboardViewNode;
  design_system_board: DesignSystemBoardNode;
  os_clipboard_atom: OsClipboardAtomNode;
  os_picker_atom: OsPickerAtomNode;
  os_window_atom: OsWindowAtomNode;
  os_permission_atom: OsPermissionAtomNode;
  hw_device_atom: HwDeviceAtomNode;
  mobile_touch_atom: MobileTouchAtomNode;
  os_shell_controller: OsShellControllerNode;
  hw_peripheral_hub: HwPeripheralHubNode;
  mobile_sensor_hub: MobileSensorHubNode;
  os_notification_channel: OsNotificationChannelNode;
  os_integration_workbench: OsIntegrationWorkbenchNode;
  hw_mobile_workbench: HwMobileWorkbenchNode;
  ui_animation_atom: UiAnimationAtomNode;
  ui_route_atom: UiRouteAtomNode;
  ui_shortcut_atom: UiShortcutAtomNode;
  ui_a11y_atom: UiA11yAtomNode;
  ui_locale_atom: UiLocaleAtomNode;
  ui_breakpoint_atom: UiBreakpointAtomNode;
  ui_overlay_atom: UiOverlayAtomNode;
  ui_motion_controller: UiMotionControllerNode;
  ui_router_controller: UiRouterControllerNode;
  ui_a11y_i18n_controller: UiA11yI18nControllerNode;
  ui_async_boundary: UiAsyncBoundaryNode;
  ui_responsive_shell: UiResponsiveShellNode;
  ui_virtual_list: UiVirtualListNode;
  ui_framework_workbench: UiFrameworkWorkbenchNode;
  test_locator_atom: TestLocatorAtomNode;
  test_action_atom: TestActionAtomNode;
  test_assert_atom: TestAssertAtomNode;
  test_snapshot_atom: TestSnapshotAtomNode;
  test_fixture_atom: TestFixtureAtomNode;
  test_driver_atom: TestDriverAtomNode;
  test_scenario: TestScenarioNode;
  test_suite: TestSuiteNode;
  test_e2e_flow: TestE2EFlowNode;
  test_visual_oracle: TestVisualOracleNode;
  test_fuzz_explorer: TestFuzzExplorerNode;
  test_workbench_view: TestWorkbenchViewNode;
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
  | 'firebase_board'
  | 'lean_workbench'
  | 'templated_kit'
  | 'verified_templates'
  | 'custom_logic'
  | 'workspace_ide'
  | 'nav_dashboard'
  | 'di_simple'
  | 'clean_arch_orm'
  | 'di_node_graph_studio'
  | 'di_modular_subprograms'
  | 'canvas_2d_studio'
  | 'webgl_3d_studio'
  | 'draw_ctx_program_studio'
  | 'procedural_3d_assembly'
  | 'hybrid_2d_3d_cad_hud'
  | 'rich_doc_editor'
  | 'contract_report_builder'
  | 'rich_doc_node_graph'
  | 'rich_doc_subprograms'
  | 'audio_dsp_studio'
  | 'video_frame_dsp_studio'
  | 'office_ribbon_word'
  | 'office_ribbon_spreadsheet'
  | 'enterprise_reporting_studio'
  | 'provable_forms_wizard'
  | 'office_suite_publisher'
  | 'physics_engine_studio'
  | 'atomic_primitives_showcase'
  | 'custom_relational_db_studio'
  | 'custom_document_nosql_studio'
  | 'atomic_block_factory_studio'
  | 'dcs_process_plant_studio'
  | 'scada_power_water_telemetry'
  | 'shader_webgpu_ui_pipeline_studio'
  | 'shader_compute_physics_lab'
  | 'matrix_engine_gpu_studio'
  | 'dynsys_flight_control_studio'
  | 'vector_design_saas_studio'
  | 'design_component_kit_studio'
  | 'os_hardware_mobile_studio'
  | 'framework_ux_studio'
  | 'e2e_ecommerce_checkout_testing'
  | 'e2e_auth_rbac_security_testing'
  | 'appium_mobile_banking_testing'
  | 'visual_diff_design_system_testing'
  | 'lean_proof_driven_testing_lab'
  | 'llvm_ir_compiler_workbench'
  | 'llvm_ir_wasm_native_kernel'
  | 'math_proof_workbench'
  | 'osprey_verified_math_lab'
  | 'ir_to_lean_ownership_verifier'
  | 'graph_ir_self_verifier'
  | 'llvm_alive2_translation_validation_lab'
  | 'llvm_constant_time_crypto_lab'
  | 'llvm_ebpf_wcet_embedded_verifier'
  | 'lui_language_compiler_studio'
  | 'lui_verified_fullstack_pipeline';

export interface PresetDefinition extends SpecGraph {
  key: PresetKey;
  label: string;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  category: 'ViewModel' | 'Data & Lists' | 'Forms & Controls' | 'Architecture' | 'Lean 4 Proofs' | 'Design & Templates';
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
export type ModuleKind =
  | 'screen'
  | 'viewmodel'
  | 'component'
  | 'control_template'
  | 'proof'
  | 'design'
  | 'data'
  | 'workflow'
  | 'domain'
  | 'service';

export interface ModuleContractPort {
  name: string;
  kind: 'state' | 'collection' | 'computed' | 'predicate' | 'action' | 'view';
  portType: PortType;
}

export interface LeanUIModule {
  id: string;
  projectId: string;
  name: string;
  /** Slash-separated folder path inside the project (e.g. "Views", "Views/Admin", "Proofs/Invariants"). */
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
  /** Explicit folder paths (including empty folders & nested folders like "Views/Modals"). */
  folders?: string[];
  modules: LeanUIModule[];
}

export type WorkflowLinkKind = 'navigate' | 'event' | 'state_sync' | 'dependency';
export type ArchitectureLayoutMode = 'layered' | 'swimlanes' | 'clusters';
export type ArchitectureHeatmapMode = 'project' | 'health' | 'layer' | 'reachability';

/* Multi-View Scratchpad & Test-Data Wiring Board Types */
export type ScratchpadViewportPreset = 'mobile' | 'tablet' | 'desktop' | 'custom';
export type ScratchpadDataNodeKind = 'fixture' | 'scenario' | 'generator' | 'mock';

export interface ScratchpadMockOverrideConfig {
  targetContract: string;
  mockEnabled: boolean;
  mockMode: MockMode;
  latencyMs: number;
  failRate: number;
  errorMessage?: string;
  activePresetId?: string;
  presets?: Array<{ id: string; name: string; mockEnabled: boolean; mockMode: MockMode; failRate?: number; values: Record<string, unknown> }>;
}

export interface ScratchpadScenarioPreset {
  id: string;
  name: string;
  description?: string;
  values: Record<string, unknown>;
}

export interface ScratchpadGeneratorConfig {
  field: string;
  min: number;
  max: number;
  step: number;
  current: number;
  mode: 'linear' | 'boundary' | 'random';
  seed?: number;
}

export interface ScratchpadDataNode {
  id: string;
  kind: ScratchpadDataNodeKind;
  title: string;
  x: number;
  y: number;
  width?: number;
  color?: string;
  values: Record<string, unknown>;
  scenarios?: ScratchpadScenarioPreset[];
  activeScenarioId?: string;
  generator?: ScratchpadGeneratorConfig;
  mockConfig?: ScratchpadMockOverrideConfig;
}

export interface ScratchpadPreviewCard {
  id: string;
  moduleId: string;
  title?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  viewport: ScratchpadViewportPreset;
  locale?: string;
  overrides?: Record<string, unknown>;
  notes?: string;
}

export interface ScratchpadWire {
  id: string;
  fromNodeId: string;
  fromKind: 'data' | 'preview';
  /** Output field name on the source data node / preview card, or `*` for all matching state keys. */
  fromField: string;
  toCardId: string;
  /** Target state field name on the destination preview card, or `*` for all matching state keys. */
  toField: string;
  /** Optional pure expression transforming `x` (e.g. `Math.min(100, x * 2)` or `x + 10`). */
  transformExpr?: string;
  label?: string;
  enabled?: boolean;
}

export type ScratchpadAssertionKind = 'invariant_holds' | 'invariant_fails' | 'expr';

export interface ScratchpadAssertion {
  id: string;
  name: string;
  /** Target preview card ID, or `*` to assert across every card on the board. */
  cardId: string;
  kind: ScratchpadAssertionKind;
  /** Boolean expression evaluated against the target card's live ViewModel env when `kind === 'expr'`. */
  expr?: string;
  enabled?: boolean;
}

export interface ScratchpadAssertionResult {
  assertionId: string;
  name: string;
  cardId: string;
  cardTitle: string;
  kind: ScratchpadAssertionKind;
  passed: boolean;
  detail: string;
}

export interface ScratchpadTestCaseResult {
  id: string;
  label: string;
  kind: 'current' | 'scenario' | 'generator_step';
  dataNodeId?: string;
  scenarioId?: string;
  generatorValue?: number;
  passed: boolean;
  cardInvariantFailures: Array<{ cardId: string; cardTitle: string; failedInvariants: string[] }>;
  assertionResults: ScratchpadAssertionResult[];
}

export interface ScratchpadTestSuiteReport {
  boardId: string;
  boardName: string;
  totalCases: number;
  passedCases: number;
  failedCases: number;
  totalAssertions: number;
  passedAssertions: number;
  cases: ScratchpadTestCaseResult[];
  durationMs: number;
}

export type ScratchpadBoardTemplateId =
  | 'responsive_trio'
  | 'boundary_stress'
  | 'ab_comparison'
  | 'connected_flow_harness'
  | 'transform_pipeline'
  | 'form_validation_matrix'
  | 'di_mock_harness';

export interface ScratchpadBoardTemplateMeta {
  id: ScratchpadBoardTemplateId;
  name: string;
  badge: string;
  description: string;
}

export interface ScratchpadBoard {
  id: string;
  name: string;
  description?: string;
  snapGrid?: boolean;
  cards: ScratchpadPreviewCard[];
  dataNodes: ScratchpadDataNode[];
  wires: ScratchpadWire[];
  assertions?: ScratchpadAssertion[];
  panX?: number;
  panY?: number;
  zoom?: number;
}

export interface WorkflowLink {
  id: string;
  fromModuleId: string;
  fromPort: string;
  toModuleId: string;
  toPort: string;
  kind: WorkflowLinkKind;
  label: string;
  /** Optional boolean guard expression evaluated against source module state before firing. */
  guardExpr?: string;
  /** Optional screen transition animation for `navigate` links. */
  transition?: RouteTransitionKind;
  /** Optional state mapping note/expression for `state_sync` links. */
  payloadMapping?: string;
}

export interface SolutionAppFlowLayout {
  mode?: ArchitectureLayoutMode;
  positions?: Record<string, { x: number; y: number }>;
  collapsedProjects?: string[];
}

/* Infinite Spatial Architecture Canvas Types (Persisted First-Class Solution Files) */
export type SpatialCanvasCardKind =
  | 'graph'
  | 'preview'
  | 'design'
  | 'code'
  | 'spec'
  | 'panel'
  | 'group'
  | 'note';

export type SpatialCanvasPanelKind =
  | 'debug'
  | 'monitor'
  | 'proofs'
  | 'console'
  | 'inspector'
  | 'scm'
  | 'mcp'
  | 'simulator';

export type SpatialCanvasLayoutMode =
  | 'mvvm_pipeline'
  | 'project_swimlanes'
  | 'semantic_flow'
  | 'compact_grid'
  | 'radial';

export type SpatialCanvasLinkKind =
  | 'viewmodel_binding'
  | 'model_data'
  | 'module_dependency'
  | 'code_projection'
  | 'live_preview'
  | 'verification'
  | 'custom';

export interface SpatialCanvasCard {
  id: string;
  kind: SpatialCanvasCardKind;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex?: number;
  collapsed?: boolean;
  locked?: boolean;
  pinned?: boolean;
  color?: string;
  /** Semantic owner project ID in the Solution. */
  projectId?: string;
  /** Semantic source module ID in the Solution (for graph, preview, design, code, spec). */
  moduleId?: string;
  /** Cached module semantic role for instant O(1) filtering/LOD styling. */
  moduleKind?: ModuleKind;
  /** Codegen target ID (any of the 44 targets, e.g. 'lean', 'tsx', 'vue', 'flutter', 'uno', 'ferro'). */
  codeTarget?: string;
  /** Embedded interactive Studio panel kind when `kind === 'panel'`. */
  panelKind?: SpatialCanvasPanelKind;
  /** Spec format when `kind === 'spec'`. */
  specFormat?: 'leanui_json' | 'lakefile' | 'lean_spec';
  /** Freeform markdown/plain text when `kind === 'note'`. */
  noteText?: string;
  /** Optional custom tags for search & grouping. */
  tags?: string[];
  /** Optional parent group frame card ID. */
  groupFrameId?: string;
}

export interface SpatialCanvasLink {
  id: string;
  fromCardId: string;
  toCardId: string;
  kind: SpatialCanvasLinkKind;
  label?: string;
  /** True when dynamically inferred from Solution semantic graph; false/undefined when user-authored. */
  auto?: boolean;
  color?: string;
  dashed?: boolean;
}

export interface SpatialCanvasFilterState {
  scope: 'solution' | 'project';
  projectIds: string[];
  cardKinds: SpatialCanvasCardKind[];
  moduleKinds: ModuleKind[];
  codeCategories: string[];
  verificationStatus: 'all' | 'verified' | 'issues';
  searchQuery: string;
  filterMode: 'hide' | 'dim';
  showAutoLinks: boolean;
  showCustomLinks: boolean;
  focusSemanticNeighborhood: boolean;
}

export interface SpatialCanvasDocument {
  id: string;
  name: string;
  description?: string;
  /** Owning project ID in the Solution tree, or empty/undefined for Solution-level canvases. */
  projectId?: string;
  /** Folder path inside the owning project (default 'Canvases'). */
  folder?: string;
  layoutMode: SpatialCanvasLayoutMode;
  cards: SpatialCanvasCard[];
  links: SpatialCanvasLink[];
  filters?: Partial<SpatialCanvasFilterState>;
  viewport?: { panX: number; panY: number; zoom: number };
  createdAt?: string;
  updatedAt?: string;
}

export interface LeanUISolution {
  id: string;
  name: string;
  description?: string;
  version: string;
  schemaVersion?: number;
  createdAt?: string;
  updatedAt?: string;
  activeModuleId: string;
  /** Formal entry/root screen module ID used for navigation reachability & workflow simulation. */
  entryModuleId?: string;
  /** Persisted macro canvas positions & cluster state for the App Flow architecture editor. */
  appFlowLayout?: SolutionAppFlowLayout;
  /** Persisted freeform Multi-View Scratchpad boards with live preview cards & wired test data. */
  scratchpads?: ScratchpadBoard[];
  /** Persisted Infinite Spatial Architecture Canvases saved in the Solution & Solution Explorer tree. */
  canvases?: SpatialCanvasDocument[];
  /** Persisted Automated Testing Suites (Unit, Headless UI, Visual Diff, Tree Diff, Fuzz & E2E scenarios). */
  testSuites?: LeanUITestSuite[];
  /** Persisted Visual Raster, UI Visual Tree, Logic Tree & TUI baseline snapshots keyed by baselineKey. */
  testBaselines?: Record<string, TestBaselineSnapshot>;
  projects: LeanUIProject[];
  workflows: WorkflowLink[];
}

export interface SolutionTemplateMeta {
  id: string;
  name: string;
  category:
    | 'Starter'
    | 'Architecture'
    | 'Design System'
    | 'Formal Proofs'
    | 'Data & Cloud'
    | 'Showcase'
    | 'Hyper-Scale'
    | 'Scratchpad'
    | 'Testing & E2E';
  description: string;
  badge: string;
  projectsSummary: string[];
  tags?: string[];
  create: (solutionName: string, description?: string) => LeanUISolution;
}

export interface ProjectTemplateCreateOptions {
  namespace?: string;
  color?: string;
  references?: string[];
  /** When false, creates the project folders and namespace without starter modules. Default true. */
  includeStarterModules?: boolean;
  /** Optional additional custom folder paths to pre-create inside the project. */
  extraFolders?: string[];
}

export interface ProjectTemplateMeta {
  id: string;
  name: string;
  category?: string;
  defaultNamespace: string;
  color: string;
  description: string;
  folders: string[];
  modulesSummary: string[];
  tags?: string[];
  create: (solution: LeanUISolution, projectName: string, options?: ProjectTemplateCreateOptions) => LeanUIProject;
}

export type ModuleTemplateCategory =
  | 'Views'
  | 'ViewModels'
  | 'Components'
  | 'Control Templates'
  | 'Proofs'
  | 'Design'
  | 'Data'
  | 'Workflows'
  | 'Domain & DI'
  | 'Graphics & 3D'
  | 'Rich Documents'
  | 'Audio & Video Media'
  | 'Office Ribbon'
  | 'Reports, Forms & Office'
  | 'Math & Physics'
  | 'DCS / SCADA / HMI'
  | 'Shaders & WebGPU'
  | 'Matrix & Dynamic Systems'
  | 'Vector Design & Systems';

export interface ModuleTemplateMeta {
  id: string;
  name: string;
  kind: ModuleKind;
  category: ModuleTemplateCategory;
  defaultFolder: string;
  defaultName: string;
  description: string;
  tags: string[];
  createGraph: (moduleName: string) => SpecGraph;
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
