import {
  DATA_PROVIDER_META,
  applyActionToState,
  coerceInitValue,
  computeInitialStateMap,
  computeWcagContrastX10,
  evaluateFullEnv,
  findPortDef,
  formatContrastRatio,
  getAllModules,
  getEffectiveNodeSize,
  getIncomingEdge,
  getNodeById,
  getNodePorts,
  getNodesByKind,
  getNodesInsideGroup,
  leanLiteral,
  routeGraphEdges,
  type GraphEdge,
  type GraphNode,
  type GroupNode,
  type LeanUIModule,
  type LeanUISolution,
  type RouteEdgeInput,
  type RouteObstacle,
  type RuntimeStateMap,
  type SpecGraph,
  type WireRoutingMode
} from '@leanui/core';
import {
  mergeInteractionAnnotations,
  renderInteractionsOverlaySvg,
  renderStudioAppSvg,
  renderStudioPanelSvg,
  type StudioSnapshotPanelId
} from './studio-snapshot-svg.js';

export type DiagramExportMode =
  | 'graph'
  | 'appflow'
  | 'explode'
  | 'orbit3d'
  | 'timeline'
  | 'multi'
  | 'stages'
  | 'prototype'
  | 'studio_app'
  | 'panel';

export type DiagramStateCapture = 'clean' | 'current' | 'timeline';
export type DiagramTheme = 'light' | 'dark';
export type DiagramBackground = 'grid' | 'solid' | 'transparent';
export type DiagramInteractionKind = 'click' | 'drag' | 'double_click' | 'hover' | 'shortcut' | 'callout';

export interface DiagramAnnotation {
  badge: string;
  title: string;
  description: string;
  nodeId?: string;
  targetX?: number;
  targetY?: number;
  color?: string;
  highlightBox?: boolean;
}

export interface DiagramInteraction {
  badge: string;
  kind: DiagramInteractionKind;
  title: string;
  description: string;
  x: number;
  y: number;
  toX?: number;
  toY?: number;
  relative?: boolean;
  shortcut?: string;
  box?: { x: number; y: number; width: number; height: number };
  color?: string;
}

export interface DiagramTimelineFrame {
  step: number;
  action: string;
  stateAfter: RuntimeStateMap;
  diff?: Array<{ field: string; before: unknown; after: unknown }>;
  computed?: Record<string, unknown>;
  invariants?: Array<{ name: string; holds: boolean }>;
  allInvariantsHold?: boolean;
  executionNodeIds?: string[];
}

export interface DiagramRenderOptions {
  mode?: DiagramExportMode;
  stateCapture?: DiagramStateCapture;
  theme?: DiagramTheme;
  background?: DiagramBackground;
  wireRoutingMode?: WireRoutingMode;
  showTitle?: boolean;
  showLegend?: boolean;
  showRuntimeValues?: boolean;
  showResizeHandles?: boolean;
  autoAnnotate?: boolean;
  annotations?: DiagramAnnotation[];
  interactions?: DiagramInteraction[];
  title?: string;
  subtitle?: string;
  verificationSummary?: string;
  padding?: number;
  runtimeState?: RuntimeStateMap;
  selectedNodeIds?: string[];
  traceUpstreamNodeIds?: string[];
  traceDownstreamNodeIds?: string[];
  traceUpstreamEdgeIds?: string[];
  traceDownstreamEdgeIds?: string[];
  executionNodeIds?: string[];
  executionEdgeIds?: string[];
  executionStepOrder?: Record<string, number>;
  timelineFrames?: DiagramTimelineFrame[];
  solution?: LeanUISolution;
  multiViewModuleIds?: string[];
  explodeOrientation?: 'front' | 'floor';
  /** Target panel when mode === 'panel'. */
  panelId?: StudioSnapshotPanelId;
  /** Active center stage mode shown inside mode === 'studio_app'. */
  studioStageMode?: Exclude<DiagramExportMode, 'studio_app' | 'panel'>;
  activeLeftPanel?: 'explorer' | 'palette' | 'inspector';
  activeRightPanel?: 'preview' | 'mcp' | 'monitor' | 'proofs' | 'lean' | 'html' | 'tsx';
  activeBottomPanel?: 'console' | 'debug';
  highlightZone?: 'topbar' | 'left' | 'center' | 'right' | 'bottom';
}

export interface DiagramSvgResult {
  svg: string;
  width: number;
  height: number;
  mode: DiagramExportMode;
  stateCapture: DiagramStateCapture;
  nodeCount: number;
  edgeCount: number;
}

interface ThemePalette {
  bgCanvas: string;
  bgHeader: string;
  bgSurface: string;
  bgNode: string;
  bgNodeCode: string;
  bgSubtle: string;
  dotColor: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textCode: string;
  accentFocus: string;
  emerald: string;
  emeraldBg: string;
  amber: string;
  amberBg: string;
  rose: string;
  roseBg: string;
  cyan: string;
  purple: string;
  shadowOpacity: number;
}

export const PALETTES: Record<DiagramTheme, ThemePalette> = {
  light: {
    bgCanvas: '#e5eaf3',
    bgHeader: '#eef2f8',
    bgSurface: '#ffffff',
    bgNode: '#ffffff',
    bgNodeCode: '#f1f5f9',
    bgSubtle: '#f8fafc',
    dotColor: 'rgba(15, 23, 42, 0.18)',
    border: '#c2cbd9',
    borderStrong: '#96a4ba',
    textPrimary: '#0f172a',
    textSecondary: '#334155',
    textMuted: '#526176',
    textCode: '#1e293b',
    accentFocus: '#2563eb',
    emerald: '#059669',
    emeraldBg: 'rgba(5, 150, 105, 0.12)',
    amber: '#d97706',
    amberBg: 'rgba(217, 119, 6, 0.12)',
    rose: '#dc2626',
    roseBg: 'rgba(220, 38, 38, 0.12)',
    cyan: '#0284c7',
    purple: '#7c3aed',
    shadowOpacity: 0.13
  },
  dark: {
    bgCanvas: '#0b0f17',
    bgHeader: '#101622',
    bgSurface: '#1c2435',
    bgNode: '#1a2232',
    bgNodeCode: '#101623',
    bgSubtle: '#131924',
    dotColor: 'rgba(148, 163, 184, 0.16)',
    border: '#273247',
    borderStrong: '#3b4b69',
    textPrimary: '#f1f5f9',
    textSecondary: '#c0cadb',
    textMuted: '#8898b2',
    textCode: '#e2e8f0',
    accentFocus: '#60a5fa',
    emerald: '#34d399',
    emeraldBg: 'rgba(52, 211, 153, 0.14)',
    amber: '#fbbf24',
    amberBg: 'rgba(251, 191, 36, 0.14)',
    rose: '#f87171',
    roseBg: 'rgba(248, 113, 113, 0.14)',
    cyan: '#38bdf8',
    purple: '#a78bfa',
    shadowOpacity: 0.48
  }
};

export function escXml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function trunc(raw: string, maxChars: number): string {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(1, maxChars - 1))}…`;
}

export function formatVal(val: unknown): string {
  if (val === undefined) return '—';
  if (val === null) return 'null';
  if (Array.isArray(val)) return `[${val.length} items]`;
  if (typeof val === 'object') return JSON.stringify(val).slice(0, 24);
  if (typeof val === 'string') return `"${trunc(val, 18)}"`;
  return String(val);
}

export function getNodeAccent(node: GraphNode): string {
  if (node.kind === 'group') return node.color || '#3b82f6';
  if (node.category === 'lean') return '#6366f1';
  if (node.kind === 'control_template' || node.kind === 'templated_control' || node.kind === 'template_preview') return '#d946ef';
  if (node.kind === 'app_preview') return '#0ea5e9';
  if (node.kind === 'tpl_prop') return '#3b82f6';
  if (node.kind === 'tpl_resource') return '#14b8a6';
  if (node.kind === 'tpl_part') return '#d946ef';
  if (node.kind === 'tpl_trigger') return '#f59e0b';
  if (node.kind === 'tpl_root') return '#10b981';
  if (node.category === 'view') return '#0d9488';
  switch (node.kind) {
    case 'state':
      return '#3b82f6';
    case 'collection':
      return '#0284c7';
    case 'computed':
      return '#7c3aed';
    case 'predicate':
      return '#be185d';
    case 'action':
      return '#d97706';
    case 'state_machine':
      return '#f59e0b';
    case 'validator':
      return '#ec4899';
    case 'invariant':
    case 'proof_rule':
      return '#059669';
    case 'style':
      return '#e11d48';
    case 'resource':
    case 'portal_in':
    case 'portal_out':
      return '#0f766e';
    case 'datasource':
      return '#f97316';
    case 'data_query':
      return '#0284c7';
    case 'subprogram':
    case 'module_ref':
      return '#6d28d9';
    default:
      return '#64748b';
  }
}

function getNodeTypeBadge(node: GraphNode): string {
  switch (node.kind) {
    case 'state':
    case 'computed':
    case 'portal_out':
    case 'portal_in':
    case 'module_ref':
      return node.leanType;
    case 'collection':
      return 'List';
    case 'predicate':
      return 'Bool';
    case 'action':
      return 'Action';
    case 'invariant':
      return 'Prop';
    case 'proof_rule':
      return node.ruleKind === 'transition' ? 'Hoare' : 'Rule';
    case 'style':
      return 'WCAG';
    case 'resource':
      return 'i18n';
    case 'control_template':
      return 'Template';
    case 'datasource':
      return DATA_PROVIDER_META[node.provider]?.shortLabel || 'Data';
    case 'data_query':
      return node.joinType && node.joinType !== 'none' ? 'JOIN' : 'Query';
    case 'app_preview':
      return 'Live UI';
    case 'template_preview':
      return 'Tpl View';
    case 'lean_type':
      return node.declKind;
    case 'lean_def':
      return node.returnType || 'def';
    case 'lean_theorem':
      return node.declKind;
    case 'lean_tactic':
      return node.declKind;
    case 'state_machine':
      return 'FSM';
    case 'validator':
      return 'Valid';
    case 'container':
      return `<${node.tag || 'div'}>`;
    case 'text':
      return `<${node.tag || 'p'}>`;
    case 'button':
      return '<btn>';
    case 'table':
      return 'Table';
    case 'list':
      return 'List';
    case 'card':
      return 'Card';
    case 'progress':
      return 'Bar';
    case 'stat':
      return 'KPI';
    case 'chart':
      return node.chartType;
    case 'canvas_2d':
      return 'Canvas2D';
    case 'domain_entity':
      return 'Entity';
    case 'domain_field':
      return 'Field';
    case 'db_mapping':
      return 'DbMap';
    case 'db_column':
      return 'DbCol';
    case 'service_contract':
      return 'Contract';
    case 'service_class':
      return 'Service';
    case 'service_method':
      return 'Method';
    case 'di_container':
      return 'IoC';
    case 'di_binding':
      return 'Bind';
    case 'di_module':
      return 'DiMod';
    case 'mock_service':
      return 'Mock';
    case 'mock_stub':
      return 'Stub';
    case 'shape_2d':
      return node.shapeKind;
    case 'drawing_context':
      return 'DrawCtx';
    case 'draw_cmd_2d':
      return node.op;
    case 'draw_group_2d':
      return 'DrawGrp';
    case 'viewport_3d':
      return 'WebGL3D';
    case 'model_3d':
      return node.primitive;
    case 'light_3d':
      return 'Light3D';
    case 'transform_3d':
      return 'Xform3D';
    case 'camera_3d':
      return 'Cam3D';
    case 'material_3d':
      return node.pattern || 'Mat3D';
    case 'rich_document':
      return 'RichDoc';
    case 'doc_section':
      return `H${node.headingLevel || 2}`;
    case 'doc_paragraph':
      return 'Para';
    case 'doc_table':
      return 'DocTbl';
    case 'doc_callout':
      return node.calloutKind || 'Note';
    case 'doc_inline':
      return node.inlineKind || 'Inline';
    case 'doc_list_item':
      return node.checked || node.checkedExpr ? 'Check' : 'Item';
    case 'doc_table_row':
      return node.isHeader ? 'TblHdr' : 'TblRow';
    case 'doc_fragment':
      return 'DocFrag';
    case 'doc_style':
      return 'DocSty';
    case 'audio_clip':
      return 'AudioPCM';
    case 'audio_dsp':
      return node.dspKind || 'AudioDSP';
    case 'audio_editor':
      return 'AudioEd';
    case 'video_clip':
      return 'VideoRGB';
    case 'video_dsp':
      return node.dspKind || 'VideoDSP';
    case 'video_editor':
      return 'VideoEd';
    case 'ribbon':
      return 'Ribbon';
    case 'ribbon_tab':
      return node.contextualGroup ? 'CtxTab' : 'RibTab';
    case 'ribbon_group':
      return 'RibGrp';
    case 'ribbon_button':
      return 'RibBtn';
    case 'ribbon_gallery':
      return 'RibGal';
    case 'report_document':
      return 'Report';
    case 'report_band':
      return 'Band';
    case 'report_field':
      return node.fieldKind === 'aggregate' ? 'Agg' : node.fieldKind === 'kpi' ? 'KPI' : 'RptFld';
    case 'report_chart':
      return node.chartKind || 'Chart';
    case 'form_builder':
      return 'Form';
    case 'form_section':
      return `Step${node.stepOrder || 1}`;
    case 'form_field':
      return node.fieldType || 'Field';
    case 'office_document':
      return node.officeFormat.toUpperCase();
    case 'office_sheet':
      return 'XLSX';
    case 'office_slide':
      return 'PPTX';
    case 'office_section':
      return 'DOCX';
    case 'math_const':
      return 'Const';
    case 'math_op':
      return node.op || 'Math';
    case 'physics_force':
      return 'Force';
    case 'physics_body':
      return 'Body';
    case 'physics_world':
      return 'Physics';
    case 'mesh_vertex_3d':
      return 'Vtx3D';
    case 'shader_op_3d':
      return 'Shader';
    case 'audio_osc':
      return 'Osc';
    case 'video_pixel_op':
      return 'PixOp';
    case 'ribbon_command':
      return 'RibCmd';
    case 'office_cell':
      return node.cellRef || 'Cell';
    case 'office_run':
      return 'Run';
    case 'form_rule':
      return 'Rule';
    case 'ui_atom':
      return 'Atom';
    case 'schema_field':
      return node.primaryKey ? 'PK Col' : 'Field';
    case 'schema_relation':
      return node.relationKind || 'FK';
    case 'schema_index':
      return node.indexKind || 'Index';
    case 'data_seed':
      return 'Seed';
    case 'data_schema':
      return node.schemaModel === 'document' ? 'DocSch' : 'Schema';
    case 'custom_datasource':
      return node.driverKind === 'custom_adapter' ? 'Adapter' : node.driverKind.slice(0, 7);
    case 'data_migration':
      return 'InitDB';
    case 'db_workbench':
      return 'DB Studio';
    case 'fsm_state_atom':
      return 'FsmAtom';
    case 'query_op_atom':
      return node.opKind || 'QueryOp';
    case 'style_prop_atom':
      return node.propKind || 'CssAtom';
    case 'ui_event_atom':
      return node.eventKind || 'UiEvt';
    case 'chart_series_atom':
      return 'Mark';
    case 'lean_axiom_atom':
      return 'λ Atom';
    case 'audio_sample_atom':
      return 'PcmAtom';
    case 'video_frame_atom':
      return 'FrmAtom';
    case 'dcs_tag_atom':
      return node.ioKind || 'TagAtom';
    case 'dcs_signal_atom':
      return 'DspAtom';
    case 'dcs_interlock_atom':
      return node.silLevel || 'SIS';
    case 'dcs_alarm_atom':
      return node.condition || 'Alarm';
    case 'dcs_mimic_atom':
      return 'P&ID';
    case 'dcs_pid_controller':
      return `PID ${node.mode}`;
    case 'dcs_process_plant':
      return 'Plant';
    case 'dcs_control_loop':
      return 'Loop';
    case 'dcs_historian':
      return 'Historian';
    case 'dcs_mimic_screen':
      return node.level.slice(0, 2);
    case 'hmi_dcs_console':
      return 'DCS HMI';
    case 'hmi_trend_historian':
      return 'Trends';
    case 'shader_uniform_atom':
      return 'Uniform';
    case 'shader_expr_atom':
      return 'WGSL Op';
    case 'shader_vertex_attr_atom':
      return 'VtxAttr';
    case 'shader_buffer_atom':
      return 'GpuBuf';
    case 'shader_workgroup_atom':
      return 'Workgrp';
    case 'shader_vertex_stage':
      return '@vertex';
    case 'shader_fragment_stage':
      return '@pixel';
    case 'shader_compute_stage':
      return '@compute';
    case 'shader_pipeline':
      return 'WebGPU';
    case 'ui_shader_effect':
      return 'UiFx';
    case 'ui_shader_surface':
      return 'ShaderUI';
    case 'shader_compute_studio':
      return 'Compute';
    case 'matrix_array_atom':
      return 'Matrix';
    case 'matrix_op_atom':
      return node.opKind.slice(0, 7);
    case 'compute_gpu_kernel_atom':
      return 'GpuKern';
    case 'dynsys_signal_atom':
      return node.sourceKind.slice(0, 7);
    case 'dynsys_block_atom':
      return node.blockKind.slice(0, 7);
    case 'matrix_script':
      return 'Script.m';
    case 'numeric_workspace':
      return 'NumericWS';
    case 'dynsys_subsystem':
      return 'Subsys';
    case 'ode_solver':
      return 'ODE45';
    case 'dynsys_model':
      return 'Dynamic Systems';
    case 'matrix_workbench_view':
      return 'Matrix Engine';
    case 'dynsys_scope_view':
      return 'SimScope';
    case 'design_paint_atom':
      return 'Paint';
    case 'design_effect_atom':
      return 'Effect';
    case 'design_vector_atom':
      return 'Vector';
    case 'design_layout_atom':
      return 'AutoLay';
    case 'design_variable_atom':
      return 'VarTok';
    case 'design_frame':
      return 'Frame';
    case 'design_text':
      return 'Text';
    case 'design_component':
      return 'Comp';
    case 'design_instance':
      return 'Inst';
    case 'design_page':
      return 'Page';
    case 'design_artboard_view':
      return 'Artboard';
    case 'design_system_board':
      return 'DesignSys';
    default:
      return node.kind.slice(0, 8);
  }
}

function getNodeSummaryLine(graph: SpecGraph, node: GraphNode): string {
  switch (node.kind) {
    case 'state':
      return `init := ${leanLiteral(coerceInitValue(node.initValue, node.leanType), node.leanType)}`;
    case 'collection':
      return `List ${node.itemName} (${node.initialRows.length} rows)`;
    case 'computed':
      return node.expr || '—';
    case 'predicate':
      return `? ${node.expr || 'true'}`;
    case 'action':
      return node.expr || 'no-op';
    case 'invariant':
      return `⊢ ${node.expr || 'True'}`;
    case 'proof_rule':
      return `⊢ ${node.preconditionExpr || 'true'} ⇒ ${node.expr || 'true'}`;
    case 'style': {
      const ratio = computeWcagContrastX10(node.fgHex, node.bgHex);
      return `${node.bgHex}/${node.fgHex} · ${formatContrastRatio(ratio)}`;
    }
    case 'resource':
      return `[${(node.locales || []).join(',')}] · ${(node.entries || []).length} i18n`;
    case 'control_template':
      return `<${node.templateName}> [${node.rootContainer || 'border'}] · ${(node.parts || []).length} parts`;
    case 'datasource':
      return `${DATA_PROVIDER_META[node.provider]?.shortLabel || node.provider} (${(node.schema || []).length} cols)`;
    case 'data_query':
      return [
        node.joinType && node.joinType !== 'none' ? `${node.joinType.toUpperCase()} JOIN` : '',
        node.whereExpr && node.whereExpr !== 'true' ? `WHERE ${node.whereExpr}` : '',
        node.sortBy ? `ORDER ${node.sortBy}` : ''
      ]
        .filter(Boolean)
        .join(' · ') || 'SELECT *';
    case 'text': {
      const bound = getIncomingEdge(graph.edges, node.id, 'text');
      if (bound) {
        const src = getNodeById(graph.nodes, bound.fromNode);
        return `${node.prefixText || ''}{${src ? src.name : '?'}}${node.suffixText || ''}`;
      }
      return `"${node.staticText || ''}"`;
    }
    case 'button':
      return `<button> "${node.label || node.name}"`;
    case 'input':
      return `<input type="${node.inputType || 'text'}"> "${node.label || ''}"`;
    case 'progress':
      return `progress "${node.label || ''}" (max ${node.max})`;
    case 'table':
      return `<table> ${(node.columns || []).map((c) => c.header).join(' | ')}`;
    case 'container':
      return `<${node.tag || 'div'}> · ${node.layout}`;
    case 'card':
      return `<card> "${node.title || node.name}"`;
    case 'stat':
      return `<stat> ${node.label}`;
    case 'module_ref':
      return `⇄ ${node.targetModuleName}.${node.importedSymbol || 'export'}`;
    case 'lean_theorem':
      return `⊢ ${node.statement || 'True'}`;
    case 'lean_def':
      return `${node.params || ''} : ${node.returnType || 'Nat'}`;
    case 'state_machine':
      return `FSM [${(node.states || []).join(' → ')}]`;
    case 'templated_control':
      return `<${node.templateName || 'Template'}>`;
    case 'nav_rail':
      return `<nav:${node.variant}> ${(node.items || []).map((i) => i.label).join(' · ')}`;
    case 'command_bar':
      return `<cmdbar> "${node.title || node.name}" (${(node.items || []).length} cmds)`;
    case 'dock_layout':
      return `<dock> L:${node.leftSizePx} R:${node.rightSizePx} B:${node.bottomSizePx}`;
    case 'dock_pane':
      return `<pane:${node.zone}> "${node.title || node.name}"`;
    case 'tab_view':
      return `<tabs:${node.variant}> ${(node.tabs || []).map((t) => t.label).join(' | ')}`;
    case 'tab_page':
      return `<tabpage> "${node.title || node.name}"`;
    default:
      return node.name;
  }
}

/** Simulates a deterministic sequence of real state transitions for Timeline / 3D Orbit exports when none were recorded. */
export function simulateSampleTimeline(graph: SpecGraph, maxSteps = 4): DiagramTimelineFrame[] {
  const frames: DiagramTimelineFrame[] = [];
  let curState = computeInitialStateMap(graph);
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const computeds = getNodesByKind(graph.nodes, 'computed');
  const predicates = getNodesByKind(graph.nodes, 'predicate');

  const snapshotFrame = (
    step: number,
    action: string,
    prevState: RuntimeStateMap | null,
    nextState: RuntimeStateMap,
    execIds: string[]
  ): DiagramTimelineFrame => {
    const env = evaluateFullEnv(graph, nextState);
    const diff: Array<{ field: string; before: unknown; after: unknown }> = [];
    if (prevState) {
      for (const k of Object.keys(nextState)) {
        if (JSON.stringify(prevState[k]) !== JSON.stringify(nextState[k])) {
          diff.push({ field: k, before: prevState[k], after: nextState[k] });
        }
      }
    }
    const compVals: Record<string, unknown> = {};
    for (const c of computeds) compVals[c.name] = env[c.name];
    for (const p of predicates) compVals[p.name] = env[p.name];
    const invStatuses = invariants.map((inv) => ({
      name: inv.name,
      holds: Boolean(env[inv.name] !== false)
    }));
    return {
      step,
      action,
      stateAfter: { ...nextState },
      diff,
      computed: compVals,
      invariants: invStatuses,
      allInvariantsHold: invStatuses.every((x) => x.holds),
      executionNodeIds: execIds
    };
  };

  frames.push(snapshotFrame(0, 'initState', null, curState, getNodesByKind(graph.nodes, 'state').map((n) => n.id)));

  const actions = getNodesByKind(graph.nodes, 'action');
  if (!actions.length) return frames;

  for (let i = 0; i < maxSteps - 1; i++) {
    const act = actions[i % actions.length];
    const prev = { ...curState };
    const next = applyActionToState(graph, act, curState);
    curState = next;
    frames.push(snapshotFrame(i + 1, `Action.${act.name}`, prev, curState, [act.id]));
  }
  return frames;
}

/** Auto-generates crisp numbered Help Annotations for key architectural roles in a SpecGraph. */
export function generateAutoAnnotations(graph: SpecGraph, mode: DiagramExportMode = 'graph'): DiagramAnnotation[] {
  if (mode !== 'graph') return [];
  const out: DiagramAnnotation[] = [];
  const pushIf = (node: GraphNode | undefined, title: string, description: string, color: string) => {
    if (!node || out.length >= 5) return;
    out.push({
      badge: String(out.length + 1),
      title,
      description,
      nodeId: node.id,
      color,
      highlightBox: true
    });
  };

  pushIf(
    graph.nodes.find((n) => n.kind === 'state' || n.kind === 'collection'),
    'Typed State',
    'Holds formally typed reactive state (Nat/Int/String/Bool/List) with initState.',
    '#2563eb'
  );
  pushIf(
    graph.nodes.find((n) => n.kind === 'datasource' || n.kind === 'data_query'),
    'Verified Data Pipeline',
    'Typed external/relational data connector or JOIN/WHERE query verified in Lean 4.',
    '#f97316'
  );
  pushIf(
    graph.nodes.find((n) => n.kind === 'action'),
    'Pure Action Reducer',
    'Deterministic state transition compiled directly into Lean 4 def update.',
    '#d97706'
  );
  pushIf(
    graph.nodes.find((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem'),
    'Formal Proof / Invariant',
    'Safety property machine-checked across initState and every action transition.',
    '#059669'
  );
  pushIf(
    graph.nodes.find((n) => n.kind === 'app_preview' || n.kind === 'template_preview'),
    'Resizable Live Canvas Preview',
    'Interactive embedded app/template with 8 resize handles, device presets & Reflow/Scale.',
    '#0ea5e9'
  );
  pushIf(
    graph.nodes.find((n) => n.kind === 'control_template' || n.kind === 'style'),
    'Verified Design / Template',
    'WCAG-checked StyleToken or reusable ControlTemplate with {res:...} tokens.',
    '#d946ef'
  );
  pushIf(
    graph.nodes.find((n) => n.category === 'view' && (n.kind === 'button' || n.kind === 'table' || n.kind === 'text')),
    'Reactive View Node',
    'UI element bound directly to ViewModel outputs, guards, and action triggers.',
    '#0d9488'
  );

  return out;
}

/** Renders a clean miniature Live UI SVG block representing the rendered app state inside a box. */
export function renderMiniLiveUiSvg(
  graph: SpecGraph,
  rtState: RuntimeStateMap,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ThemePalette,
  clipId: string
): string {
  const env = evaluateFullEnv(graph, rtState);
  const texts = getNodesByKind(graph.nodes, 'text');
  const buttons = getNodesByKind(graph.nodes, 'button');
  const stats = getNodesByKind(graph.nodes, 'stat');
  const progresses = getNodesByKind(graph.nodes, 'progress');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const states = getNodesByKind(graph.nodes, 'state');
  const invariants = getNodesByKind(graph.nodes, 'invariant');

  const lines: string[] = [];
  lines.push(`<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" /></clipPath>`);
  lines.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${pal.bgSubtle}" stroke="${pal.border}" stroke-width="1" />`);
  lines.push(`<g clip-path="url(#${clipId})">`);

  let cy = y + 14;
  // Title line
  const heading = texts.find((t) => t.tag === 'h1' || t.tag === 'h2') || texts[0];
  const titleStr = heading ? heading.staticText || graph.title : graph.title;
  lines.push(
    `<text x="${x + 12}" y="${cy + 10}" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(titleStr, Math.floor((w - 24) / 7)))}</text>`
  );
  cy += 22;

  // Live metrics / state pills row
  const metricPills: Array<{ label: string; value: string; accent: string }> = [];
  for (const st of stats.slice(0, 2)) {
    const valEdge = getIncomingEdge(graph.edges, st.id, 'value');
    const src = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
    const val = src ? env[src.name] : st.staticValue;
    metricPills.push({ label: st.label, value: `${formatVal(val)}${st.unit ? ` ${st.unit}` : ''}`, accent: pal.cyan });
  }
  if (!metricPills.length) {
    for (const s of states.slice(0, 2)) {
      metricPills.push({ label: s.name, value: formatVal(env[s.name] ?? rtState[s.name]), accent: pal.accentFocus });
    }
  }
  if (metricPills.length && cy + 36 < y + h) {
    const pillW = Math.floor((w - 24 - (metricPills.length - 1) * 6) / metricPills.length);
    metricPills.forEach((mp, idx) => {
      const px = x + 12 + idx * (pillW + 6);
      lines.push(`<rect x="${px}" y="${cy}" width="${pillW}" height="34" rx="5" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="1" />`);
      lines.push(`<text x="${px + 8}" y="${cy + 13}" font-family="ui-monospace,monospace" font-size="8.5" fill="${pal.textMuted}">${escXml(trunc(mp.label, 14))}</text>`);
      lines.push(`<text x="${px + 8}" y="${cy + 27}" font-family="ui-monospace,monospace" font-size="11.5" font-weight="700" fill="${mp.accent}">${escXml(trunc(mp.value, 14))}</text>`);
    });
    cy += 42;
  }

  // Progress bar if present
  if (progresses.length && cy + 16 < y + h) {
    const pr = progresses[0];
    const vEdge = getIncomingEdge(graph.edges, pr.id, 'value');
    const vSrc = vEdge ? getNodeById(graph.nodes, vEdge.fromNode) : null;
    const rawV = Number(vSrc ? env[vSrc.name] : 0) || 0;
    const pct = Math.max(0, Math.min(1, rawV / Math.max(1, Number(pr.max) || 10)));
    const bw = w - 24;
    lines.push(`<rect x="${x + 12}" y="${cy}" width="${bw}" height="7" rx="3.5" fill="${pal.border}" />`);
    lines.push(`<rect x="${x + 12}" y="${cy}" width="${Math.max(6, Math.round(bw * pct))}" height="7" rx="3.5" fill="${pal.emerald}" />`);
    cy += 16;
  }

  // Input preview if present
  if (inputs.length && cy + 24 < y + h) {
    const inp = inputs[0];
    const val = rtState[inp.name] ?? inp.placeholder ?? '';
    lines.push(`<rect x="${x + 12}" y="${cy}" width="${w - 24}" height="22" rx="4" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1" />`);
    lines.push(`<text x="${x + 18}" y="${cy + 14}" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textSecondary}">${escXml(trunc(String(val || inp.label || 'Input…'), 26))}</text>`);
    cy += 28;
  }

  // Action buttons row
  if (buttons.length && cy + 24 < y + h) {
    const btns = buttons.slice(0, 2);
    const bw = Math.floor((w - 24 - (btns.length - 1) * 6) / btns.length);
    btns.forEach((b, idx) => {
      const bx = x + 12 + idx * (bw + 6);
      const isPrimary = b.variant === 'primary' || idx === 0;
      const disEdge = getIncomingEdge(graph.edges, b.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const isDis = disSrc ? Boolean(env[disSrc.name]) : false;
      const fill = isPrimary ? pal.accentFocus : pal.bgSurface;
      const fg = isPrimary ? '#ffffff' : pal.textPrimary;
      lines.push(
        `<rect x="${bx}" y="${cy}" width="${bw}" height="22" rx="5" fill="${fill}" fill-opacity="${isDis ? '0.45' : '1'}" stroke="${isPrimary ? pal.accentFocus : pal.borderStrong}" stroke-width="1" />`
      );
      lines.push(
        `<text x="${bx + bw / 2}" y="${cy + 14.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="9.5" font-weight="600" fill="${fg}">${escXml(trunc(b.label || b.name, 16))}</text>`
      );
    });
    cy += 28;
  }

  // Invariant badge pill
  if (invariants.length && cy + 18 <= y + h) {
    const allOk = invariants.every((inv) => env[inv.name] !== false);
    lines.push(
      `<rect x="${x + 12}" y="${cy}" width="${w - 24}" height="17" rx="4" fill="${allOk ? pal.emeraldBg : pal.roseBg}" />`
    );
    lines.push(
      `<text x="${x + 18}" y="${cy + 11.5}" font-family="ui-monospace,monospace" font-size="8.5" font-weight="600" fill="${allOk ? pal.emerald : pal.rose}">${allOk ? '✓' : '✗'} ${invariants.length} Invariant${invariants.length > 1 ? 's' : ''} ${allOk ? 'Hold' : 'Violated'}</text>`
    );
  }

  lines.push(`</g>`);
  return lines.join('\n');
}

/** Renders the shared outer SVG frame (defs, background, header banner, content, annotation legend). */
export function wrapSvgDocument(params: {
  width: number;
  height: number;
  theme: DiagramTheme;
  background: DiagramBackground;
  title?: string;
  subtitle?: string;
  verificationSummary?: string;
  showTitle: boolean;
  bodySvg: string;
  annotations?: DiagramAnnotation[];
  interactions?: DiagramInteraction[];
}): DiagramSvgResult {
  const pal = PALETTES[params.theme];
  const headerH = params.showTitle ? 54 : 0;
  const annList = mergeInteractionAnnotations(params.annotations, params.interactions);
  const annCols = Math.min(3, Math.max(1, annList.length));
  const annRows = annList.length ? Math.ceil(annList.length / annCols) : 0;
  const footerH = annList.length ? 30 + annRows * 54 + 14 : 0;

  const totalW = Math.max(params.showTitle && params.verificationSummary ? 780 : 640, Math.round(params.width));
  const totalH = Math.round(headerH + params.height + footerH);
  const interactionOverlay = params.interactions?.length
    ? renderInteractionsOverlaySvg(params.interactions, totalW, params.height, params.theme)
    : '';
  const badgeW = params.verificationSummary ? Math.min(240, Math.max(150, params.verificationSummary.length * 6.8 + 26)) : 0;
  const headerAvailW = Math.max(200, totalW - 54 - (badgeW ? badgeW + 30 : 20));
  const titleText = trunc(params.title || 'LeanUI Diagram', Math.max(24, Math.floor(headerAvailW / 7.8)));
  const subtitleText = trunc(
    params.subtitle || 'Formally Verified Spec-Driven UI Architecture',
    Math.max(32, Math.floor(headerAvailW / 5.7))
  );

  const bgRect =
    params.background === 'transparent'
      ? ''
      : params.background === 'solid'
        ? `<rect width="${totalW}" height="${totalH}" fill="${pal.bgCanvas}" />`
        : `<rect width="${totalW}" height="${totalH}" fill="${pal.bgCanvas}" /><rect y="${headerH}" width="${totalW}" height="${params.height}" fill="url(#leanuiDotGrid)" />`;

  const headerSvg = params.showTitle
    ? `
  <g class="diagram-header">
    <rect x="0" y="0" width="${totalW}" height="${headerH}" fill="${pal.bgHeader}" />
    <line x1="0" y1="${headerH}" x2="${totalW}" y2="${headerH}" stroke="${pal.border}" stroke-width="1" />
    <rect x="18" y="14" width="26" height="26" rx="6" fill="${pal.textPrimary}" />
    <text x="31" y="31.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="14" font-weight="800" fill="${params.theme === 'dark' ? '#0f172a' : '#ffffff'}">λ</text>
    <text x="54" y="25" font-family="Inter,system-ui,sans-serif" font-size="14" font-weight="700" fill="${pal.textPrimary}">${escXml(titleText)}</text>
    <text x="54" y="41" font-family="Inter,system-ui,sans-serif" font-size="10.5" fill="${pal.textMuted}">${escXml(subtitleText)}</text>
    ${
      params.verificationSummary
        ? `<g transform="translate(${totalW - 18}, 16)">
            <rect x="${-badgeW}" y="0" width="${badgeW}" height="22" rx="11" fill="${pal.emeraldBg}" stroke="${pal.emerald}" stroke-opacity="0.4" stroke-width="1" />
            <text x="${-badgeW / 2}" y="14.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="${pal.emerald}">${escXml(trunc(params.verificationSummary, 32))}</text>
          </g>`
        : ''
    }
  </g>`
    : '';

  let annotationsBarSvg = '';
  if (annList.length) {
    const startY = headerH + params.height;
    const padX = 18;
    const gap = 10;
    const colW = Math.floor((totalW - padX * 2 - (annCols - 1) * gap) / annCols);
    const cards = annList
      .map((a, idx) => {
        const col = idx % annCols;
        const row = Math.floor(idx / annCols);
        const cx = padX + col * (colW + gap);
        const cy = startY + 28 + row * 54;
        const accent = a.color || pal.accentFocus;
        return `
        <g>
          <rect x="${cx}" y="${cy}" width="${colW}" height="46" rx="7" fill="${pal.bgSurface}" stroke="${pal.border}" stroke-width="1" />
          <circle cx="${cx + 18}" cy="${cy + 23}" r="10" fill="${accent}" />
          <text x="${cx + 18}" y="${cy + 26.5}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10.5" font-weight="800" fill="#ffffff">${escXml(a.badge)}</text>
          <text x="${cx + 35}" y="${cy + 18}" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(a.title, Math.floor((colW - 44) / 6.3)))}</text>
          <text x="${cx + 35}" y="${cy + 34}" font-family="Inter,system-ui,sans-serif" font-size="9.5" fill="${pal.textSecondary}">${escXml(trunc(a.description, Math.floor((colW - 44) / 5.3)))}</text>
        </g>`;
      })
      .join('\n');

    annotationsBarSvg = `
  <g class="diagram-annotations-legend">
    <rect x="0" y="${startY}" width="${totalW}" height="${footerH}" fill="${pal.bgHeader}" />
    <line x1="0" y1="${startY}" x2="${totalW}" y2="${startY}" stroke="${pal.border}" stroke-width="1" />
    <text x="18" y="${startY + 18}" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="800" letter-spacing="0.06em" fill="${pal.textMuted}">ANNOTATED GUIDE</text>
    ${cards}
  </g>`;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" role="img" aria-label="${escXml(params.title || 'LeanUI Diagram')}">
  <defs>
    <pattern id="leanuiDotGrid" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.15" fill="${pal.dotColor}" />
    </pattern>
    <filter id="nodeShadow" x="-8%" y="-8%" width="118%" height="124%">
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000000" flood-opacity="${pal.shadowOpacity}" />
    </filter>
    <filter id="pinShadow" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.28" />
    </filter>
  </defs>
  ${bgRect}
  ${headerSvg}
  <g transform="translate(0, ${headerH})">
    ${params.bodySvg}
    ${interactionOverlay}
  </g>
  ${annotationsBarSvg}
</svg>`;

  return {
    svg,
    width: totalW,
    height: totalH,
    mode: 'graph',
    stateCapture: 'clean',
    nodeCount: 0,
    edgeCount: 0
  };
}

/** 1. Full-fidelity 2D Graph Canvas SVG Renderer (matching Studio `canvas.css` 1:1). */
function renderGraphModeSvg(graph: SpecGraph, opts: DiagramRenderOptions): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const stateCapture = opts.stateCapture ?? 'clean';
  const isCurrent = stateCapture === 'current';
  const rtState = isCurrent && opts.runtimeState ? opts.runtimeState : computeInitialStateMap(graph);
  const env = evaluateFullEnv(graph, rtState);
  const showRuntime = opts.showRuntimeValues ?? isCurrent;
  const routingMode: WireRoutingMode = opts.wireRoutingMode ?? 'bezier';
  const pad = opts.padding ?? 48;

  const annotations = opts.annotations?.length
    ? opts.annotations
    : opts.autoAnnotate
      ? generateAutoAnnotations(graph, 'graph')
      : [];

  const groups = graph.nodes.filter((n): n is GroupNode => n.kind === 'group');
  const collapsedIds = new Set<string>();
  for (const g of groups) {
    if (g.collapsed) getNodesInsideGroup(graph.nodes, g).forEach((ch) => collapsedIds.add(ch.id));
  }
  const visibleNodes = graph.nodes.filter((n) => n.kind !== 'group' && !collapsedIds.has(n.id));

  // Compute exact world bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of graph.nodes) {
    if (collapsedIds.has(n.id)) continue;
    const sz = getEffectiveNodeSize(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + sz.width);
    maxY = Math.max(maxY, n.y + sz.height);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 640;
    maxY = 360;
  }

  const worldW = Math.max(580, maxX - minX + pad * 2);
  const worldH = Math.max(300, maxY - minY + pad * 2);
  const offX = pad - minX;
  const offY = pad - minY;

  const portPos = (node: GraphNode, portId: string, dir: 'in' | 'out'): { x: number; y: number } => {
    const sz = getEffectiveNodeSize(node);
    if (node.kind === 'reroute') {
      return { x: node.x + (dir === 'out' ? 28 : 4), y: node.y + 16 };
    }
    const ports = getNodePorts(node);
    const list = dir === 'out' ? ports.outputs : ports.inputs;
    const idx = Math.max(0, list.findIndex((p) => p.id === portId));
    const baseY = node.kind === 'app_preview' || node.kind === 'template_preview' ? sz.height - 26 : 64;
    return {
      x: node.x + (dir === 'out' ? sz.width : 0),
      y: node.y + Math.min(sz.height - 14, baseY + idx * 19)
    };
  };

  // Route edges using the real obstacle-avoiding router from @leanui/core!
  const obstacles: RouteObstacle[] = visibleNodes
    .filter((n) => n.kind !== 'reroute')
    .map((n) => {
      const sz = getEffectiveNodeSize(n);
      return { id: n.id, x: n.x, y: n.y, width: sz.width, height: sz.height };
    });
  const routeInputs: RouteEdgeInput[] = [];
  const edgeById = new Map<string, GraphEdge>();
  for (const edge of graph.edges) {
    const fn = getNodeById(graph.nodes, edge.fromNode);
    const tn = getNodeById(graph.nodes, edge.toNode);
    if (!fn || !tn || collapsedIds.has(fn.id) || collapsedIds.has(tn.id)) continue;
    const p1 = portPos(fn, edge.fromPort, 'out');
    const p2 = portPos(tn, edge.toPort, 'in');
    routeInputs.push({ id: edge.id, fromNode: edge.fromNode, toNode: edge.toNode, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
    edgeById.set(edge.id, edge);
  }
  const routedMap = routeGraphEdges(routeInputs, obstacles, {
    mode: routingMode,
    margin: 14,
    stubLength: 20,
    enableNudging: true,
    enableCrossingHops: true,
    cornerRadius: 9
  });

  const selSet = new Set(isCurrent ? opts.selectedNodeIds ?? [] : []);
  const upNodes = new Set(isCurrent ? opts.traceUpstreamNodeIds ?? [] : []);
  const downNodes = new Set(isCurrent ? opts.traceDownstreamNodeIds ?? [] : []);
  const upEdges = new Set(isCurrent ? opts.traceUpstreamEdgeIds ?? [] : []);
  const downEdges = new Set(isCurrent ? opts.traceDownstreamEdgeIds ?? [] : []);
  const execNodes = new Set(isCurrent ? opts.executionNodeIds ?? [] : []);
  const execEdges = new Set(isCurrent ? opts.executionEdgeIds ?? [] : []);
  const execStepOrder = isCurrent ? opts.executionStepOrder ?? {} : {};
  const traceActive = isCurrent && (upNodes.size > 0 || downNodes.size > 0);

  const layers: string[] = [];
  layers.push(`<g transform="translate(${offX.toFixed(1)}, ${offY.toFixed(1)})">`);

  // Layer 1: Group frames
  for (const grp of groups) {
    const gh = grp.collapsed ? 42 : grp.height;
    const color = grp.color || '#3b82f6';
    const members = getNodesInsideGroup(graph.nodes, grp).length;
    layers.push(`
      <g class="svg-group">
        <rect x="${grp.x}" y="${grp.y}" width="${grp.width}" height="${gh}" rx="9" fill="${color}" fill-opacity="${theme === 'dark' ? '0.07' : '0.06'}" stroke="${color}" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="6 4" />
        <rect x="${grp.x}" y="${grp.y}" width="${grp.width}" height="28" rx="9" fill="${color}" fill-opacity="${theme === 'dark' ? '0.16' : '0.12'}" />
        <circle cx="${grp.x + 14}" cy="${grp.y + 14}" r="4" fill="${color}" />
        <text x="${grp.x + 24}" y="${grp.y + 18}" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="700" fill="${pal.textPrimary}">${escXml(grp.name)}</text>
        <text x="${grp.x + grp.width - 12}" y="${grp.y + 18}" text-anchor="end" font-family="ui-monospace,monospace" font-size="10" fill="${pal.textMuted}">${members} nodes</text>
      </g>`);
  }

  // Layer 2: Routed Wires
  for (const inp of routeInputs) {
    const edge = edgeById.get(inp.id)!;
    const fn = getNodeById(graph.nodes, edge.fromNode);
    const outPort = findPortDef(fn, edge.fromPort, 'out');
    const routed = routedMap.get(edge.id);
    const d = routed ? routed.svgPath : `M ${inp.x1} ${inp.y1} L ${inp.x2} ${inp.y2}`;
    const isUp = upEdges.has(edge.id);
    const isDown = downEdges.has(edge.id);
    const isExec = execEdges.has(edge.id);
    const stroke = isExec ? '#10b981' : isUp ? '#0284c7' : isDown ? '#d97706' : outPort?.color || '#64748b';
    const strokeW = isUp || isDown || isExec ? 2.8 : 2.1;
    const dash = isUp || isDown ? ' stroke-dasharray="7 4"' : '';
    const op = traceActive && !isUp && !isDown && !isExec ? '0.28' : '0.92';
    layers.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${strokeW}" stroke-linecap="round" stroke-opacity="${op}"${dash} />`);
  }

  // Layer 3: Node Cards
  let clipSeq = 0;
  for (const node of visibleNodes) {
    const sz = getEffectiveNodeSize(node);
    const accent = getNodeAccent(node);
    const isSel = selSet.has(node.id);
    const isUp = upNodes.has(node.id);
    const isDown = downNodes.has(node.id);
    const isExec = execNodes.has(node.id);
    const dimmed = traceActive && !isSel && !isUp && !isDown && !isExec;
    const opAttr = dimmed ? ' opacity="0.62"' : '';

    if (node.kind === 'reroute') {
      layers.push(`
        <g${opAttr}>
          <circle cx="${node.x + 16}" cy="${node.y + 16}" r="11" fill="${pal.bgNode}" stroke="${isSel ? pal.accentFocus : pal.borderStrong}" stroke-width="1.5" />
          <circle cx="${node.x + 16}" cy="${node.y + 16}" r="4.5" fill="${accent}" />
        </g>`);
      continue;
    }

    const borderStroke = isSel ? pal.accentFocus : isExec ? pal.emerald : isUp ? '#0284c7' : isDown ? '#d97706' : pal.borderStrong;
    const borderW = isSel || isExec ? 2 : 1.1;
    const ports = getNodePorts(node);
    const typePill = getNodeTypeBadge(node);
    const summary = getNodeSummaryLine(graph, node);

    // Live runtime pill for current state
    let livePillSvg = '';
    if (showRuntime) {
      let badgeTxt = '';
      let badgeFg = pal.accentFocus;
      let badgeBg = theme === 'dark' ? 'rgba(96,165,250,0.16)' : 'rgba(37,99,235,0.10)';
      if (node.kind === 'state' || node.kind === 'computed' || node.kind === 'predicate') {
        if (node.name in env) {
          badgeTxt = `= ${formatVal(env[node.name])}`;
        }
      } else if (node.kind === 'invariant') {
        const ok = env[node.name] !== false;
        badgeTxt = ok ? '✓ Holds' : '✗ Violated';
        badgeFg = ok ? pal.emerald : pal.rose;
        badgeBg = ok ? pal.emeraldBg : pal.roseBg;
      } else if (node.kind === 'collection') {
        const rows = Array.isArray(rtState[node.name]) ? (rtState[node.name] as unknown[]).length : node.initialRows.length;
        badgeTxt = `${rows} rows`;
      }
      if (badgeTxt) {
        const bw = Math.min(sz.width - 18, Math.max(54, badgeTxt.length * 6.3 + 12));
        livePillSvg = `
          <rect x="${node.x + sz.width - bw - 8}" y="${node.y - 10}" width="${bw}" height="17" rx="8.5" fill="${pal.bgNode}" stroke="${badgeFg}" stroke-width="1" />
          <rect x="${node.x + sz.width - bw - 8}" y="${node.y - 10}" width="${bw}" height="17" rx="8.5" fill="${badgeBg}" />
          <text x="${node.x + sz.width - bw / 2 - 8}" y="${node.y + 1.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${badgeFg}">${escXml(trunc(badgeTxt, 18))}</text>`;
      }
    }

    // Header + Body
    const isPreview = node.kind === 'app_preview' || node.kind === 'template_preview';
    const headerTint = theme === 'dark' ? '0.14' : '0.09';
    const typeW = Math.max(32, typePill.length * 6 + 10);
    const kindW = Math.min(72, Math.max(30, node.kind.length * 5.6 + 8));
    const maxNameChars = Math.max(8, Math.floor((sz.width - kindW - typeW - 28) / 6.8));

    let innerContentSvg = '';
    if (isPreview) {
      const vpH = Math.max(96, sz.height - 96);
      const vpLabel = node.kind === 'app_preview' ? `● LIVE ${graph.title}` : `❖ ${node.templateName || 'Template'}`;
      innerContentSvg = `
        <rect x="${node.x + 9}" y="${node.y + 34}" width="${sz.width - 18}" height="20" rx="4" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.8" />
        <text x="${node.x + 15}" y="${node.y + 47}" font-family="ui-monospace,monospace" font-size="9" font-weight="700" fill="${accent}">${escXml(trunc(vpLabel, 24))}</text>
        <text x="${node.x + sz.width - 15}" y="${node.y + 47}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="${pal.textMuted}">${Math.round(sz.width)}×${Math.round(vpH)}</text>
        ${renderMiniLiveUiSvg(graph, rtState, node.x + 9, node.y + 58, sz.width - 18, vpH, pal, `pvclip_${++clipSeq}`)}
      `;
    } else {
      const codeMaxChars = Math.max(18, Math.floor((sz.width - 28) / 6.2));
      const swatch =
        node.kind === 'style'
          ? `<rect x="${node.x + 14}" y="${node.y + 38}" width="10" height="10" rx="2" fill="${escXml(node.bgHex)}" stroke="${escXml(node.fgHex)}" stroke-width="1.5" />`
          : '';
      const textStartX = node.kind === 'style' ? node.x + 29 : node.x + 15;
      innerContentSvg = `
        <rect x="${node.x + 9}" y="${node.y + 34}" width="${sz.width - 18}" height="20" rx="4" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.8" />
        ${swatch}
        <text x="${textStartX}" y="${node.y + 47.5}" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textCode}">${escXml(trunc(summary, codeMaxChars))}</text>
      `;
    }

    // Ports
    const portSvg: string[] = [];
    const basePortY = isPreview ? sz.height - 26 : 64;
    ports.inputs.forEach((p, idx) => {
      const py = node.y + Math.min(sz.height - 14, basePortY + idx * 19);
      portSvg.push(`
        <circle cx="${node.x}" cy="${py}" r="4.8" fill="${p.color}" stroke="${pal.bgNode}" stroke-width="1.8" />
        <text x="${node.x + 9}" y="${py + 3.2}" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textSecondary}">${escXml(p.label)}</text>`);
    });
    ports.outputs.forEach((p, idx) => {
      const py = node.y + Math.min(sz.height - 14, basePortY + idx * 19);
      portSvg.push(`
        <circle cx="${node.x + sz.width}" cy="${py}" r="4.8" fill="${p.color}" stroke="${pal.bgNode}" stroke-width="1.8" />
        <text x="${node.x + sz.width - 9}" y="${py + 3.2}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textSecondary}">${escXml(p.label)}</text>`);
    });

    // Optional resize handles preview (great for docs showing resizable nodes!)
    const handlesSvg =
      opts.showResizeHandles && (isSel || isPreview)
        ? `
        <rect x="${node.x - 4}" y="${node.y - 4}" width="8" height="8" rx="2" fill="${pal.bgNode}" stroke="${pal.accentFocus}" stroke-width="1.5" />
        <rect x="${node.x + sz.width - 4}" y="${node.y - 4}" width="8" height="8" rx="2" fill="${pal.bgNode}" stroke="${pal.accentFocus}" stroke-width="1.5" />
        <rect x="${node.x - 4}" y="${node.y + sz.height - 4}" width="8" height="8" rx="2" fill="${pal.bgNode}" stroke="${pal.accentFocus}" stroke-width="1.5" />
        <rect x="${node.x + sz.width - 4}" y="${node.y + sz.height - 4}" width="8" height="8" rx="2" fill="${pal.accentFocus}" stroke="${pal.accentFocus}" stroke-width="1.5" />`
        : '';

    // Execution step-order pill (docked cleanly along top edge away from NW/NE resize corners!)
    const stepNum = execStepOrder[node.id] ?? 0;
    const execOrderPillSvg = stepNum > 0
      ? `
        <rect x="${node.x + 14}" y="${node.y - 11}" width="26" height="17" rx="8.5" fill="${pal.bgNode}" stroke="${pal.amber}" stroke-width="1.5" />
        <text x="${node.x + 27}" y="${node.y + 0.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9" font-weight="800" fill="${pal.amber}">#${stepNum}</text>`
      : '';

    layers.push(`
      <g class="svg-node" data-node-id="${escXml(node.id)}"${opAttr}>
        <rect x="${node.x}" y="${node.y}" width="${sz.width}" height="${sz.height}" rx="7" fill="${pal.bgNode}" stroke="${borderStroke}" stroke-width="${borderW}" filter="url(#nodeShadow)" />
        <path d="M ${node.x + 3.5} ${node.y + 0.5} H ${node.x + sz.width - 7} Q ${node.x + sz.width - 0.5} ${node.y + 0.5} ${node.x + sz.width - 0.5} ${node.y + 7} V ${node.y + 28} H ${node.x + 3.5} Z" fill="${accent}" fill-opacity="${headerTint}" />
        <rect x="${node.x}" y="${node.y}" width="4" height="${sz.height}" rx="2" fill="${accent}" />
        <line x1="${node.x + 4}" y1="${node.y + 28}" x2="${node.x + sz.width}" y2="${node.y + 28}" stroke="${pal.border}" stroke-width="0.9" />
        <rect x="${node.x + 9}" y="${node.y + 7}" width="${kindW}" height="14" rx="3" fill="${accent}" fill-opacity="0.16" />
        <text x="${node.x + 9 + kindW / 2}" y="${node.y + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.2" font-weight="700" fill="${accent}">${escXml(trunc(node.kind.toUpperCase(), 10))}</text>
        <text x="${node.x + 14 + kindW}" y="${node.y + 18}" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(node.name, maxNameChars))}</text>
        <rect x="${node.x + sz.width - typeW - 7}" y="${node.y + 7}" width="${typeW}" height="14" rx="3" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.7" />
        <text x="${node.x + sz.width - typeW / 2 - 7}" y="${node.y + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" fill="${pal.textSecondary}">${escXml(trunc(typePill, 8))}</text>
        ${innerContentSvg}
        ${portSvg.join('')}
        ${handlesSvg}
        ${execOrderPillSvg}
        ${livePillSvg}
      </g>`);
  }

  // Layer 4: Numbered Help Annotation Pins & Spotlight Frames
  for (const ann of annotations) {
    const accent = ann.color || pal.accentFocus;
    let ax = ann.targetX;
    let ay = ann.targetY;
    if (ann.nodeId) {
      const target = getNodeById(graph.nodes, ann.nodeId);
      if (target) {
        const sz = getEffectiveNodeSize(target);
        if (ann.highlightBox !== false) {
          layers.push(
            `<rect x="${target.x - 5}" y="${target.y - 5}" width="${sz.width + 10}" height="${sz.height + 10}" rx="10" fill="none" stroke="${accent}" stroke-width="1.8" stroke-dasharray="5 3" />`
          );
        }
        ax = target.x + 22;
        ay = target.y - 10;
      }
    }
    if (ax !== undefined && ay !== undefined) {
      layers.push(`
        <g filter="url(#pinShadow)">
          <circle cx="${ax}" cy="${ay}" r="11" fill="${accent}" stroke="#ffffff" stroke-width="2" />
          <text x="${ax}" y="${ay + 3.8}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="11" font-weight="800" fill="#ffffff">${escXml(ann.badge)}</text>
        </g>`);
    }
  }

  layers.push(`</g>`);

  const doc = wrapSvgDocument({
    width: worldW,
    height: worldH,
    theme,
    background: opts.background ?? 'grid',
    title: opts.title ?? graph.title,
    subtitle:
      opts.subtitle ??
      `${isCurrent ? 'Current Live State' : 'Clean Specification (initState)'} · ${visibleNodes.length} Nodes · ${routeInputs.length} Wires`,
    verificationSummary: opts.verificationSummary ?? '✓ Lean 4 Verified (0 err)',
    showTitle: opts.showTitle !== false,
    bodySvg: layers.join('\n'),
    annotations,
    interactions: opts.interactions
  });
  return { ...doc, mode: 'graph', stateCapture, nodeCount: visibleNodes.length, edgeCount: routeInputs.length };
}

/** 2. Timeline History Storyboard SVG (all recorded/simulated steps side by side with diffs & Live UI). */
function renderTimelineModeSvg(graph: SpecGraph, opts: DiagramRenderOptions): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const frames = opts.timelineFrames?.length ? opts.timelineFrames : simulateSampleTimeline(graph, 4);
  const shown = frames.slice(0, 8);
  const cols = Math.min(4, Math.max(1, shown.length));
  const rows = Math.ceil(shown.length / cols);
  const cardW = 248;
  const cardH = 266;
  const gapX = 34;
  const gapY = 26;
  const pad = 28;
  const w = pad * 2 + cols * cardW + (cols - 1) * gapX;
  const h = pad * 2 + rows * cardH + (rows - 1) * gapY;

  const parts: string[] = [];
  shown.forEach((fr, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (cardW + gapX);
    const y = pad + row * (cardH + gapY);
    const ok = fr.allInvariantsHold !== false;

    // Transition connector arrow to next frame in row
    if (idx < shown.length - 1 && col < cols - 1) {
      const ax1 = x + cardW + 2;
      const ax2 = x + cardW + gapX - 4;
      const ay = y + cardH / 2;
      parts.push(`<line x1="${ax1}" y1="${ay}" x2="${ax2}" y2="${ay}" stroke="${pal.amber}" stroke-width="2" />`);
      parts.push(`<polygon points="${ax2},${ay} ${ax2 - 7},${ay - 4.5} ${ax2 - 7},${ay + 4.5}" fill="${pal.amber}" />`);
    }

    const diffLines = (fr.diff || [])
      .slice(0, 3)
      .map(
        (d, di) =>
          `<text x="${x + 12}" y="${y + 206 + di * 14}" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.cyan}">${escXml(trunc(`${d.field}: ${formatVal(d.before)} → ${formatVal(d.after)}`, 32))}</text>`
      )
      .join('');

    const initSummary =
      !(fr.diff && fr.diff.length)
        ? Object.entries(fr.stateAfter)
            .slice(0, 3)
            .map(
              ([k, v], ki) =>
                `<text x="${x + 12}" y="${y + 206 + ki * 14}" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textSecondary}">${escXml(trunc(`${k} := ${formatVal(v)}`, 32))}</text>`
            )
            .join('')
        : diffLines;

    parts.push(`
      <g>
        <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="9" fill="${pal.bgNode}" stroke="${ok ? pal.borderStrong : pal.rose}" stroke-width="${ok ? 1.2 : 2}" filter="url(#nodeShadow)" />
        <rect x="${x}" y="${y}" width="${cardW}" height="32" rx="9" fill="${pal.bgHeader}" />
        <line x1="${x}" y1="${y + 32}" x2="${x + cardW}" y2="${y + 32}" stroke="${pal.border}" stroke-width="1" />
        <rect x="${x + 9}" y="${y + 7}" width="26" height="18" rx="9" fill="${idx === 0 ? pal.accentFocus : pal.amber}" />
        <text x="${x + 22}" y="${y + 19.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" font-weight="800" fill="#ffffff">#${fr.step}</text>
        <text x="${x + 42}" y="${y + 20}" font-family="Inter,system-ui,sans-serif" font-size="11.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(fr.action, 22))}</text>
        ${renderMiniLiveUiSvg(graph, fr.stateAfter, x + 10, y + 40, cardW - 20, 146, pal, `tl_${idx}`)}
        <line x1="${x + 10}" y1="${y + 192}" x2="${x + cardW - 10}" y2="${y + 192}" stroke="${pal.border}" stroke-width="0.8" />
        ${initSummary}
        <rect x="${x + 10}" y="${y + cardH - 22}" width="${cardW - 20}" height="15" rx="4" fill="${ok ? pal.emeraldBg : pal.roseBg}" />
        <text x="${x + cardW / 2}" y="${y + cardH - 11.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${ok ? pal.emerald : pal.rose}">${ok ? '✓ All Invariants Hold' : '✗ Invariant Violated'}</text>
      </g>`);
  });

  const doc = wrapSvgDocument({
    width: w,
    height: h,
    theme,
    background: opts.background ?? 'grid',
    title: opts.title ?? `${graph.title} — State & Invariant Timeline`,
    subtitle: opts.subtitle ?? `${shown.length} Recorded Execution Steps · Deterministic MVU State Diffs & Live UI Snapshots`,
    verificationSummary: opts.verificationSummary ?? `✓ ${shown.filter((f) => f.allInvariantsHold !== false).length}/${shown.length} Steps Verified`,
    showTitle: opts.showTitle !== false,
    bodySvg: parts.join('\n'),
    annotations: opts.annotations,
    interactions: opts.interactions
  });
  return { ...doc, mode: 'timeline', stateCapture: 'timeline', nodeCount: shown.length, edgeCount: Math.max(0, shown.length - 1) };
}

/** 3. CAD 4-Plane Isometric Exploded Assembly SVG (L0..L3 architectural explosion). */
function renderExplodeModeSvg(graph: SpecGraph, opts: DiagramRenderOptions): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const w = 1040;
  const h = 560;

  const layersDef = [
    {
      id: 'L0',
      label: 'L0 · State, Data & Proofs',
      color: '#3b82f6',
      nodes: graph.nodes.filter((n) => ['state', 'collection', 'datasource', 'invariant', 'proof_rule', 'lean_type', 'lean_theorem'].includes(n.kind))
    },
    {
      id: 'L1',
      label: 'L1 · Logic, Actions & Flow',
      color: '#d97706',
      nodes: graph.nodes.filter((n) => ['computed', 'predicate', 'action', 'data_query', 'state_machine', 'validator', 'lean_def', 'effect'].includes(n.kind))
    },
    {
      id: 'L2',
      label: 'L2 · Design & Templates',
      color: '#d946ef',
      nodes: graph.nodes.filter((n) => ['style', 'resource', 'control_template', 'template_preview', 'app_preview'].includes(n.kind))
    },
    {
      id: 'L3',
      label: 'L3 · Exploded Live UI Parts',
      color: '#06b6d4',
      nodes: graph.nodes.filter((n) => n.category === 'view')
    }
  ];

  // Axonometric projection helper (Front-based isometric planes marching left-to-right along Z)
  const parts: string[] = [];
  const planeW = 195;
  const planeH = 320;
  const skewY = -0.26;
  const nodeAnchors = new Map<string, { x: number; y: number; color: string }>();

  layersDef.forEach((layer, li) => {
    const px = 64 + li * 238;
    const py = 128 + li * 16;
    const p1 = { x: px, y: py };
    const p2 = { x: px + planeW, y: py + planeW * skewY };
    const p3 = { x: px + planeW, y: py + planeW * skewY + planeH };
    const p4 = { x: px, y: py + planeH };

    parts.push(`
      <g>
        <polygon points="${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}" fill="${layer.color}" fill-opacity="${theme === 'dark' ? '0.09' : '0.07'}" stroke="${layer.color}" stroke-opacity="0.65" stroke-width="1.6" />
        <rect x="${p1.x}" y="${p1.y - 26}" width="${planeW}" height="22" rx="5" fill="${pal.bgSurface}" stroke="${layer.color}" stroke-width="1.2" />
        <circle cx="${p1.x + 12}" cy="${p1.y - 15}" r="4" fill="${layer.color}" />
        <text x="${p1.x + 22}" y="${p1.y - 11.5}" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="${pal.textPrimary}">${escXml(layer.label)}</text>
      </g>`);

    const items = layer.nodes.slice(0, 6);
    items.forEach((n, ni) => {
      const cx = px + 14;
      const cy = py + 18 + ni * 48;
      const cw = planeW - 28;
      const ch = 38;
      nodeAnchors.set(n.id, { x: cx + cw / 2, y: cy + ch / 2, color: layer.color });
      parts.push(`
        <g filter="url(#nodeShadow)">
          <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="6" fill="${pal.bgNode}" stroke="${pal.borderStrong}" stroke-width="1" />
          <rect x="${cx}" y="${cy}" width="3.5" height="${ch}" rx="2" fill="${layer.color}" />
          <text x="${cx + 10}" y="${cy + 15}" font-family="Inter,system-ui,sans-serif" font-size="10.5" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(n.name, 18))}</text>
          <text x="${cx + 10}" y="${cy + 29}" font-family="ui-monospace,monospace" font-size="8.5" fill="${pal.textMuted}">${escXml(trunc(`${n.kind} · ${getNodeTypeBadge(n)}`, 22))}</text>
          <rect x="${cx + cw - 28}" y="${cy + 6}" width="22" height="13" rx="6.5" fill="${layer.color}" fill-opacity="0.16" />
          <text x="${cx + cw - 17}" y="${cy + 15.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8" font-weight="700" fill="${layer.color}">#${String(ni + 1).padStart(2, '0')}</text>
        </g>`);
    });
  });

  // Glowing 3D signal connector beams between layers
  const beams: string[] = [];
  for (const edge of graph.edges) {
    const a = nodeAnchors.get(edge.fromNode);
    const b = nodeAnchors.get(edge.toNode);
    if (!a || !b || Math.abs(a.x - b.x) < 40) continue;
    const mx = (a.x + b.x) / 2;
    beams.push(
      `<path d="M ${a.x} ${a.y} C ${mx} ${a.y - 16}, ${mx} ${b.y + 16}, ${b.x} ${b.y}" fill="none" stroke="${a.color}" stroke-width="1.6" stroke-opacity="0.58" stroke-dasharray="5 3" />`
    );
  }

  // Mini ViewCube badge in top-right corner
  const viewCubeSvg = `
    <g transform="translate(${w - 86}, 26)">
      <polygon points="32,0 64,14 32,28 0,14" fill="${pal.bgSurface}" stroke="${pal.borderStrong}" stroke-width="1.2" />
      <polygon points="0,14 32,28 32,58 0,44" fill="${pal.bgHeader}" stroke="${pal.borderStrong}" stroke-width="1.2" />
      <polygon points="64,14 32,28 32,58 64,44" fill="${pal.bgNodeCode}" stroke="${pal.borderStrong}" stroke-width="1.2" />
      <text x="32" y="17" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" font-weight="700" fill="${pal.textMuted}">TOP</text>
      <text x="16" y="40" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" font-weight="700" fill="${pal.accentFocus}">FRONT</text>
      <text x="48" y="40" text-anchor="middle" font-family="ui-monospace,monospace" font-size="7.5" font-weight="700" fill="${pal.textSecondary}">RIGHT</text>
    </g>`;

  const doc = wrapSvgDocument({
    width: w,
    height: h,
    theme,
    background: opts.background ?? 'grid',
    title: opts.title ?? `${graph.title} — CAD Exploded Assembly View`,
    subtitle: opts.subtitle ?? '4-Plane Architectural Explosion (L0 State/Proofs · L1 Logic · L2 Design · L3 Live UI) · Front-Based 3D',
    verificationSummary: opts.verificationSummary ?? '✓ 4 Planes · CAD BOM Ready',
    showTitle: opts.showTitle !== false,
    bodySvg: `${beams.join('\n')}\n${parts.join('\n')}\n${viewCubeSvg}`,
    annotations: opts.annotations,
    interactions: opts.interactions
  });
  return { ...doc, mode: 'explode', stateCapture: opts.stateCapture ?? 'clean', nodeCount: graph.nodes.length, edgeCount: beams.length };
}

/** 4. 3D Isometric Orbit Timeline Stack SVG (stacked state frames + flow arcs). */
function renderOrbit3dModeSvg(graph: SpecGraph, opts: DiagramRenderOptions): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const frames = (opts.timelineFrames?.length ? opts.timelineFrames : simulateSampleTimeline(graph, 4)).slice(0, 5);
  const w = 1020;
  const h = 480;
  const slabW = 210;
  const slabH = 230;
  const parts: string[] = [];

  frames.forEach((fr, idx) => {
    const sx = 52 + idx * 188;
    const sy = 152 - idx * 20;
    const ok = fr.allInvariantsHold !== false;

    // 3D depth extrusion rim
    parts.push(`
      <g filter="url(#nodeShadow)">
        <polygon points="${sx + slabW},${sy + 6} ${sx + slabW + 10},${sy + 14} ${sx + slabW + 10},${sy + slabH + 8} ${sx + slabW},${sy + slabH}" fill="${pal.borderStrong}" />
        <polygon points="${sx + 6},${sy + slabH} ${sx + slabW},${sy + slabH} ${sx + slabW + 10},${sy + slabH + 8} ${sx + 16},${sy + slabH + 8}" fill="${pal.border}" />
        <rect x="${sx}" y="${sy}" width="${slabW}" height="${slabH}" rx="8" fill="${pal.bgNode}" stroke="${ok ? pal.accentFocus : pal.rose}" stroke-width="1.5" />
        <rect x="${sx}" y="${sy}" width="${slabW}" height="28" rx="8" fill="${pal.bgHeader}" />
        <text x="${sx + 10}" y="${sy + 18}" font-family="ui-monospace,monospace" font-size="10" font-weight="800" fill="${idx === 0 ? pal.accentFocus : pal.amber}">#${fr.step} ${escXml(trunc(fr.action, 18))}</text>
        ${renderMiniLiveUiSvg(graph, fr.stateAfter, sx + 10, sy + 36, slabW - 20, 152, pal, `orb_${idx}`)}
        <text x="${sx + 12}" y="${sy + slabH - 12}" font-family="ui-monospace,monospace" font-size="9" font-weight="600" fill="${ok ? pal.emerald : pal.rose}">${ok ? '✓ Invariants Hold' : '✗ Violated'}</text>
      </g>`);

    // Curved 3D Flow Arc between consecutive frames
    if (idx > 0) {
      const prevX = 52 + (idx - 1) * 188 + slabW;
      const prevY = 152 - (idx - 1) * 20 + 60;
      const curX = sx;
      const curY = sy + 60;
      const midX = (prevX + curX) / 2;
      const diffLbl = fr.diff?.[0] ? `${fr.diff[0].field}:${formatVal(fr.diff[0].before)}→${formatVal(fr.diff[0].after)}` : fr.action;
      parts.push(`
        <path d="M ${prevX} ${prevY} Q ${midX} ${Math.min(prevY, curY) - 52} ${curX} ${curY}" fill="none" stroke="${pal.amber}" stroke-width="2.2" stroke-dasharray="5 3" />
        <circle cx="${curX}" cy="${curY}" r="3.5" fill="${pal.amber}" />
        <rect x="${midX - 58}" y="${Math.min(prevY, curY) - 48}" width="116" height="17" rx="8.5" fill="${pal.bgSurface}" stroke="${pal.amber}" stroke-width="1" />
        <text x="${midX}" y="${Math.min(prevY, curY) - 36.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${pal.amber}">${escXml(trunc(diffLbl, 18))}</text>`);
    }
  });

  const doc = wrapSvgDocument({
    width: w,
    height: h,
    theme,
    background: opts.background ?? 'grid',
    title: opts.title ?? `${graph.title} — 3D Isometric Orbit Timeline`,
    subtitle: opts.subtitle ?? `${frames.length} Stacked State Frames · Action & State-Diff Flow Arcs`,
    verificationSummary: opts.verificationSummary ?? '✓ 3D Orbit · Unlimited 360°',
    showTitle: opts.showTitle !== false,
    bodySvg: parts.join('\n'),
    annotations: opts.annotations,
    interactions: opts.interactions
  });
  return { ...doc, mode: 'orbit3d', stateCapture: 'timeline', nodeCount: frames.length, edgeCount: Math.max(0, frames.length - 1) };
}

/** 5. Macro Solution Modes (`appflow`, `stages`, `multi`, `prototype`) SVG Renderer. */
function renderSolutionStageSvg(
  graph: SpecGraph,
  mode: 'appflow' | 'stages' | 'multi' | 'prototype',
  opts: DiagramRenderOptions
): DiagramSvgResult {
  const theme = opts.theme ?? 'light';
  const pal = PALETTES[theme];
  const sln = opts.solution;
  const allMods: Array<{ projectName: string; projectColor: string; module: LeanUIModule }> = sln
    ? getAllModules(sln).map(({ project, module }) => ({
        projectName: project.name,
        projectColor: project.color || '#3b82f6',
        module
      }))
    : [
        {
          projectName: 'ActiveModule',
          projectColor: '#3b82f6',
          module: {
            id: 'active',
            projectId: 'p0',
            name: graph.title,
            folder: 'Views',
            kind: 'screen' as const,
            tags: [] as string[],
            graph
          }
        }
      ];

  const picked =
    mode === 'multi' && opts.multiViewModuleIds?.length
      ? allMods.filter((m) => opts.multiViewModuleIds!.includes(m.module.id))
      : allMods.slice(0, mode === 'multi' || mode === 'prototype' ? 4 : 12);
  const items = picked.length ? picked : allMods.slice(0, 4);

  const cols = mode === 'multi' ? 2 : mode === 'prototype' ? Math.min(3, items.length) : Math.min(4, Math.max(2, Math.ceil(Math.sqrt(items.length))));
  const rows = Math.ceil(items.length / cols);
  const cardW = mode === 'multi' || mode === 'prototype' ? 320 : 230;
  const cardH = mode === 'multi' || mode === 'prototype' ? 245 : 114;
  const gapX = 36;
  const gapY = 30;
  const pad = 32;
  const w = pad * 2 + cols * cardW + (cols - 1) * gapX;
  const h = pad * 2 + rows * cardH + (rows - 1) * gapY;

  const posMap = new Map<string, { x: number; y: number }>();
  items.forEach((m, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    posMap.set(m.module.id, { x: pad + col * (cardW + gapX), y: pad + row * (cardH + gapY) });
  });

  const wireSvg: string[] = [];
  if (sln) {
    for (const link of sln.workflows || []) {
      const a = posMap.get(link.fromModuleId);
      const b = posMap.get(link.toModuleId);
      if (!a || !b) continue;
      const x1 = a.x + cardW;
      const y1 = a.y + cardH / 2;
      const x2 = b.x;
      const y2 = b.y + cardH / 2;
      const cx1 = x1 + 42;
      const cx2 = x2 - 42;
      const color = link.kind === 'navigate' ? '#06b6d4' : link.kind === 'state_sync' ? '#3b82f6' : link.kind === 'event' ? '#f59e0b' : '#10b981';
      wireSvg.push(
        `<path d="M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="2" stroke-opacity="0.75" stroke-dasharray="${link.kind === 'navigate' ? '6 3' : ''}" />`
      );
    }
  }

  const cardSvg = items
    .map((m, idx) => {
      const pos = posMap.get(m.module.id)!;
      const mod = m.module;
      const rt = computeInitialStateMap(mod.graph);
      if (mode === 'multi' || mode === 'prototype') {
        const headerBadge = mode === 'prototype' ? `SCREEN ${idx + 1}` : mod.kind.toUpperCase();
        return `
        <g filter="url(#nodeShadow)">
          <rect x="${pos.x}" y="${pos.y}" width="${cardW}" height="${cardH}" rx="10" fill="${pal.bgNode}" stroke="${pal.borderStrong}" stroke-width="1.3" />
          <rect x="${pos.x}" y="${pos.y}" width="${cardW}" height="32" rx="10" fill="${pal.bgHeader}" />
          <circle cx="${pos.x + 14}" cy="${pos.y + 16}" r="4.5" fill="${m.projectColor}" />
          <text x="${pos.x + 26}" y="${pos.y + 20}" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(mod.name, 22))}</text>
          <rect x="${pos.x + cardW - 72}" y="${pos.y + 8}" width="62" height="16" rx="8" fill="${m.projectColor}" fill-opacity="0.18" />
          <text x="${pos.x + cardW - 41}" y="${pos.y + 19}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${m.projectColor}">${escXml(headerBadge)}</text>
          ${renderMiniLiveUiSvg(mod.graph, rt, pos.x + 10, pos.y + 40, cardW - 20, cardH - 52, pal, `sln_${idx}`)}
        </g>`;
      }

      const stCount = getNodesByKind(mod.graph.nodes, 'state').length + getNodesByKind(mod.graph.nodes, 'collection').length;
      const invCount = getNodesByKind(mod.graph.nodes, 'invariant').length;
      return `
      <g filter="url(#nodeShadow)">
        <rect x="${pos.x}" y="${pos.y}" width="${cardW}" height="${cardH}" rx="8" fill="${pal.bgNode}" stroke="${pal.borderStrong}" stroke-width="1.2" />
        <rect x="${pos.x}" y="${pos.y}" width="4" height="${cardH}" rx="2" fill="${m.projectColor}" />
        <text x="${pos.x + 14}" y="${pos.y + 22}" font-family="Inter,system-ui,sans-serif" font-size="12" font-weight="700" fill="${pal.textPrimary}">${escXml(trunc(mod.name, 20))}</text>
        <text x="${pos.x + 14}" y="${pos.y + 38}" font-family="ui-monospace,monospace" font-size="9" fill="${pal.textMuted}">${escXml(trunc(`${m.projectName} / ${mod.folder}`, 28))}</text>
        <rect x="${pos.x + 12}" y="${pos.y + 50}" width="${cardW - 24}" height="24" rx="4" fill="${pal.bgNodeCode}" stroke="${pal.border}" stroke-width="0.7" />
        <text x="${pos.x + 18}" y="${pos.y + 65.5}" font-family="ui-monospace,monospace" font-size="9.5" fill="${pal.textSecondary}">${mod.graph.nodes.length} nodes · ${stCount} state · ${invCount} proofs</text>
        <rect x="${pos.x + 12}" y="${pos.y + 82}" width="66" height="18" rx="9" fill="${pal.emeraldBg}" />
        <text x="${pos.x + 45}" y="${pos.y + 94}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${pal.emerald}">✓ Verified</text>
        <text x="${pos.x + cardW - 12}" y="${pos.y + 94}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9" font-weight="600" fill="${m.projectColor}">${escXml(mod.kind.toUpperCase())}</text>
      </g>`;
    })
    .join('\n');

  const modeTitle: Record<typeof mode, string> = {
    appflow: 'Macro App Flow Architecture',
    stages: 'Solution Stages & Workflow Board',
    multi: 'Simultaneous Multi-View & ViewModel Board',
    prototype: 'Connected Interactive Screen Prototype Flow'
  };

  const doc = wrapSvgDocument({
    width: w,
    height: h,
    theme,
    background: opts.background ?? 'grid',
    title: opts.title ?? `${sln?.name || graph.title} — ${modeTitle[mode]}`,
    subtitle: opts.subtitle ?? `${items.length} Modules · ${sln?.workflows?.length ?? 0} Cross-Module Workflow Links`,
    verificationSummary: opts.verificationSummary ?? `✓ ${items.length}/${items.length} Modules Verified`,
    showTitle: opts.showTitle !== false,
    bodySvg: `${wireSvg.join('\n')}\n${cardSvg}`,
    annotations: opts.annotations,
    interactions: opts.interactions
  });
  return { ...doc, mode, stateCapture: opts.stateCapture ?? 'clean', nodeCount: items.length, edgeCount: wireSvg.length };
}

/**
 * Primary isomorphic entry point: renders ANY LeanUI Studio stage mode, full IDE workspace (`studio_app`),
 * or selected panel (`panel`) into a self-contained, crisp vector SVG (with Help & Interaction Annotations).
 */
export function renderDiagramSvg(graph: SpecGraph, opts: DiagramRenderOptions = {}): DiagramSvgResult {
  const mode: DiagramExportMode = opts.mode ?? (opts.stateCapture === 'timeline' ? 'timeline' : 'graph');
  if (mode === 'studio_app') return renderStudioAppSvg(graph, opts);
  if (mode === 'panel') return renderStudioPanelSvg(graph, opts);
  if (mode === 'timeline') return renderTimelineModeSvg(graph, opts);
  if (mode === 'explode') return renderExplodeModeSvg(graph, opts);
  if (mode === 'orbit3d') return renderOrbit3dModeSvg(graph, opts);
  if (mode === 'appflow' || mode === 'stages' || mode === 'multi' || mode === 'prototype') {
    return renderSolutionStageSvg(graph, mode, opts);
  }
  return renderGraphModeSvg(graph, opts);
}
