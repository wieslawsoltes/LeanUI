import {
  APP_PREVIEW_CHROME_H,
  APP_PREVIEW_VIEWPORT_PRESETS,
  CONTROL_TEMPLATE_ROOT_CONTAINERS,
  DATA_PROVIDER_LIST,
  DATA_PROVIDER_META,
  TEMPLATE_PREVIEW_VIEWPORT_PRESETS,
  TPL_PREVIEW_CHROME_H,
  applyPreviewViewportPreset,
  cloneComplexBlockOnTheFly,
  coerceInitValue,
  computeIntrinsicAutoSize,
  computeWcagContrastX10,
  createDefaultNode,
  dbMappingToSubGraph,
  defaultAtomicBlockRegistry,
  diContainerToSubGraph,
  diffAtomicBlockAgainstReference,
  domainEntityToSubGraph,
  drawingCommandsToSubGraph,
  docCalloutToSubGraph,
  docParagraphToSubGraph,
  docSectionToSubGraph,
  docTableToSubGraph,
  escapeHtml,
  extractModuleExports,
  fetchDataSourceRows,
  forkComplexBlockAsReusableVariant,
  formBuilderToSubGraph,
  formSectionToSubGraph,
  formatContrastRatio,
  generateSqlDdl,
  getAllModules,
  getEffectiveNodeSize,
  getNodeById,
  renderLatex,
  renderResponsiveMathHtml,
  getNodePorts,
  getNodeSizeConstraints,
  getNodesByKind,
  isComplexNodeKind,
  mockServiceToSubGraph,
  officeDocumentToSubGraph,
  officeSectionToSubGraph,
  officeSheetToSubGraph,
  officeSlideToSubGraph,
  parseLocalDataFile,
  reportBandToSubGraph,
  reportDocumentToSubGraph,
  resetComplexBlockToReference,
  resetNodeSizes as resetNodeSizesOp,
  resolveDiContainerGraph,
  resolveResourceToken,
  richDocumentToSubGraph,
  savePersistedDataSourceRows,
  serializeToCsv,
  serviceClassToSubGraph,
  serviceContractToSubGraph,
  setNodeSize,
  type CollectionFieldDef,
  type ControlTemplatePartKind,
  type ControlTemplateRootAlign,
  type ControlTemplateRootContainer,
  type DataFieldDef,
  type DataFileFormat,
  type DataJoinType,
  type DataSourceProvider,
  type DbDialect,
  type DiEnvironment,
  type DomainEntityKind,
  type GraphNode,
  type HackerNewsFeed,
  type HttpMethod,
  type LeanDefDeclKind,
  type LeanTacticDeclKind,
  type LeanTheoremDeclKind,
  type LeanType,
  type LeanTypeDeclKind,
  type MockMode,
  type NodeSizingMode,
  type PreviewResizeFitMode,
  type PreviewViewportPreset,
  type ProofRuleKind,
  type ResourceTokenKind,
  type RouteTransitionKind,
  type RuntimeRecord,
  type ServiceLifetime,
  type TableColumnDef,
  type TemplatePropType
} from '@leanui/core';
import {
  getActiveContextResourceBundle,
  getPrimarySelectedNodeId,
  isInControlTemplateScope,
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import { renderIcon, renderNodeKindIcon } from './icons.js';
import { computePreviewCardScale, measureNodeLiveContentHint } from './node-resizer.js';
import { bindMathUtilityEvents, renderCompactSymbolStrip } from './math-render-helpers.js';
import { findAllControlTemplatesInWorkspace } from './preview-nodes.js';
import { wireAccessibleVerticalListReorder } from './studio-dnd-types.js';

const ACCENT_COLORS: Record<GraphNode['kind'], string> = {
  lean_type: '#6366f1',
  lean_def: '#4f46e5',
  lean_theorem: '#10b981',
  lean_tactic: '#a855f7',
  domain_entity: '#0ea5e9',
  domain_field: '#38bdf8',
  db_mapping: '#14b8a6',
  db_column: '#2dd4bf',
  service_contract: '#6366f1',
  service_class: '#8b5cf6',
  service_method: '#818cf8',
  di_container: '#10b981',
  di_binding: '#c084fc',
  di_module: '#a855f7',
  mock_service: '#f59e0b',
  mock_stub: '#fbbf24',
  state: 'var(--accent-state)',
  collection: '#0ea5e9',
  computed: 'var(--accent-computed)',
  predicate: '#ec4899',
  action: 'var(--accent-action)',
  state_machine: '#f59e0b',
  validator: '#ec4899',
  invariant: 'var(--accent-invariant)',
  proof_rule: '#10b981',
  style: '#f43f5e',
  resource: '#14b8a6',
  control_template: '#d946ef',
  tpl_prop: '#3b82f6',
  tpl_resource: '#14b8a6',
  tpl_part: '#d946ef',
  tpl_trigger: '#f59e0b',
  tpl_root: '#c026d3',
  datasource: '#f97316',
  data_query: '#0284c7',
  effect: '#f97316',
  subprogram: '#a855f7',
  module_ref: '#a855f7',
  group: '#64748b',
  reroute: '#94a3b8',
  portal_out: '#14b8a6',
  portal_in: '#14b8a6',
  app_preview: '#0ea5e9',
  template_preview: '#d946ef',
  container: 'var(--accent-view)',
  grid: '#06b6d4',
  split_view: '#06b6d4',
  scroll: '#0ea5e9',
  card: 'var(--accent-view)',
  modal: '#f59e0b',
  drawer: '#f59e0b',
  nav_rail: '#0ea5e9',
  command_bar: '#2563eb',
  dock_layout: '#6366f1',
  dock_pane: '#8b5cf6',
  tab_view: '#14b8a6',
  tab_page: '#10b981',
  accordion: 'var(--accent-view)',
  conditional: '#ec4899',
  tabs: 'var(--accent-view)',
  text: 'var(--accent-view)',
  stat: '#10b981',
  chart: '#6366f1',
  code_block: '#6366f1',
  image: '#0ea5e9',
  input: 'var(--accent-view)',
  slider: '#38bdf8',
  date_picker: '#3b82f6',
  color_picker: '#ec4899',
  rating: '#f59e0b',
  chip_group: '#8b5cf6',
  textarea: 'var(--accent-view)',
  select: 'var(--accent-view)',
  toggle: 'var(--accent-view)',
  button: 'var(--accent-view)',
  progress: '#10b981',
  stepper: '#10b981',
  breadcrumb: '#06b6d4',
  alert: '#f59e0b',
  list: '#0ea5e9',
  table: '#0ea5e9',
  tree_view: '#0ea5e9',
  navbar: '#06b6d4',
  badge: '#10b981',
  avatar: '#8b5cf6',
  divider: '#64748b',
  templated_control: '#c026d3',
  canvas_2d: '#ec4899',
  shape_2d: '#f472b6',
  drawing_context: '#f43f5e',
  draw_cmd_2d: '#fb7185',
  draw_group_2d: '#e11d48',
  viewport_3d: '#06b6d4',
  model_3d: '#0ea5e9',
  transform_3d: '#0284c7',
  camera_3d: '#22d3ee',
  material_3d: '#a855f7',
  light_3d: '#f59e0b',
  rich_document: '#0ea5e9',
  doc_section: '#38bdf8',
  doc_paragraph: '#a855f7',
  doc_table: '#0284c7',
  doc_callout: '#14b8a6',
  doc_inline: '#a855f7',
  doc_list_item: '#22d3ee',
  doc_table_row: '#38bdf8',
  doc_fragment: '#0284c7',
  doc_style: '#ec4899',
  audio_editor: '#10b981',
  audio_clip: '#34d399',
  audio_dsp: '#059669',
  video_editor: '#6366f1',
  video_clip: '#818cf8',
  video_dsp: '#4f46e5',
  ribbon: '#185abd',
  ribbon_tab: '#2563eb',
  ribbon_group: '#7c3aed',
  ribbon_button: '#0284c7',
  ribbon_gallery: '#0ea5e9',
  report_document: '#2563eb',
  report_band: '#f59e0b',
  report_field: '#fbbf24',
  report_chart: '#f97316',
  form_builder: '#10b981',
  form_section: '#059669',
  form_field: '#34d399',
  office_document: '#185abd',
  office_sheet: '#16a34a',
  office_slide: '#ea580c',
  office_section: '#2563eb',
  math_const: '#06b6d4',
  math_op: '#0ea5e9',
  physics_force: '#ef4444',
  physics_body: '#f97316',
  physics_world: '#fb923c',
  mesh_vertex_3d: '#0ea5e9',
  shader_op_3d: '#c084fc',
  audio_osc: '#10b981',
  video_pixel_op: '#818cf8',
  ribbon_command: '#38bdf8',
  office_cell: '#22c55e',
  office_run: '#60a5fa',
  form_rule: '#f43f5e',
  ui_atom: '#38bdf8',
  schema_field: '#38bdf8',
  schema_relation: '#f59e0b',
  schema_index: '#a855f7',
  data_seed: '#10b981',
  data_schema: '#0ea5e9',
  custom_datasource: '#0284c7',
  data_migration: '#6366f1',
  db_workbench: '#06b6d4',
  fsm_state_atom: '#f59e0b',
  query_op_atom: '#0284c7',
  style_prop_atom: '#14b8a6',
  ui_event_atom: '#f59e0b',
  chart_series_atom: '#f97316',
  lean_axiom_atom: '#6366f1',
  audio_sample_atom: '#10b981',
  video_frame_atom: '#818cf8',
  dcs_tag_atom: '#0ea5e9',
  dcs_signal_atom: '#38bdf8',
  dcs_interlock_atom: '#ef4444',
  dcs_alarm_atom: '#f59e0b',
  dcs_mimic_atom: '#14b8a6',
  dcs_pid_controller: '#10b981',
  dcs_process_plant: '#6366f1',
  dcs_control_loop: '#0284c7',
  dcs_historian: '#8b5cf6',
  dcs_mimic_screen: '#0d9488',
  hmi_dcs_console: '#06b6d4',
  hmi_trend_historian: '#34d399',
  shader_uniform_atom: '#a855f7',
  shader_expr_atom: '#c084fc',
  shader_vertex_attr_atom: '#38bdf8',
  shader_buffer_atom: '#0ea5e9',
  shader_workgroup_atom: '#f59e0b',
  shader_vertex_stage: '#0ea5e9',
  shader_fragment_stage: '#ec4899',
  shader_compute_stage: '#10b981',
  shader_pipeline: '#6366f1',
  ui_shader_effect: '#d946ef',
  ui_shader_surface: '#38bdf8',
  shader_compute_studio: '#10b981',
  matrix_array_atom: '#0ea5e9',
  matrix_op_atom: '#2563eb',
  compute_gpu_kernel_atom: '#a855f7',
  dynsys_signal_atom: '#10b981',
  dynsys_block_atom: '#06b6d4',
  matrix_script: '#0ea5e9',
  numeric_workspace: '#2563eb',
  dynsys_subsystem: '#10b981',
  ode_solver: '#f59e0b',
  dynsys_model: '#0ea5e9',
  matrix_workbench_view: '#0ea5e9',
  dynsys_scope_view: '#10b981',
  design_paint_atom: '#ec4899',
  design_effect_atom: '#a855f7',
  design_vector_atom: '#6366f1',
  design_layout_atom: '#0ea5e9',
  design_variable_atom: '#f59e0b',
  design_frame: '#6366f1',
  design_text: '#ec4899',
  design_component: '#8b5cf6',
  design_instance: '#a855f7',
  design_page: '#2563eb',
  design_artboard_view: '#6366f1',
  design_system_board: '#8b5cf6',
  os_clipboard_atom: '#06b6d4',
  os_picker_atom: '#0ea5e9',
  os_window_atom: '#3b82f6',
  os_permission_atom: '#f59e0b',
  hw_device_atom: '#10b981',
  mobile_touch_atom: '#a855f7',
  os_shell_controller: '#2563eb',
  hw_peripheral_hub: '#059669',
  mobile_sensor_hub: '#9333ea',
  os_notification_channel: '#f97316',
  os_integration_workbench: '#0891b2',
  hw_mobile_workbench: '#ec4899',
  ui_animation_atom: '#8b5cf6',
  ui_route_atom: '#3b82f6',
  ui_shortcut_atom: '#06b6d4',
  ui_a11y_atom: '#10b981',
  ui_locale_atom: '#14b8a6',
  ui_breakpoint_atom: '#f59e0b',
  ui_overlay_atom: '#ec4899',
  ui_motion_controller: '#7c3aed',
  ui_router_controller: '#2563eb',
  ui_a11y_i18n_controller: '#059669',
  ui_async_boundary: '#f97316',
  ui_responsive_shell: '#d97706',
  ui_virtual_list: '#0ea5e9',
  ui_framework_workbench: '#7c3aed',
  test_locator_atom: '#06b6d4',
  test_action_atom: '#3b82f6',
  test_assert_atom: '#10b981',
  test_snapshot_atom: '#a855f7',
  test_fixture_atom: '#f59e0b',
  test_driver_atom: '#6366f1',
  test_scenario: '#10b981',
  test_suite: '#22c55e',
  test_e2e_flow: '#0ea5e9',
  test_visual_oracle: '#a855f7',
  test_fuzz_explorer: '#f97316',
  test_workbench_view: '#16a34a'
};

const GROUP_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#06b6d4', '#f59e0b', '#ec4899', '#f43f5e'];

export function renderInspector(state: StudioState, callbacks: StudioCallbacks): void {
  const panel = getRequiredEl('inspectorPanel');

  // Multi-selection batch inspector
  if (state.selectedNodeIds.size > 1) {
    const count = state.selectedNodeIds.size;
    panel.innerHTML = `
      <div class="section-header">
        <span class="section-title">Multi-Selection</span>
        <span class="inspector-badge" style="background:rgba(59,130,246,0.18);color:#93c5fd">${count} nodes</span>
      </div>
      <div class="multi-ops-grid">
        <button type="button" class="btn btn-sm" id="inspDupMulti">Duplicate (⌘D)</button>
        <button type="button" class="btn btn-sm" id="inspCopyMulti">Copy (⌘C)</button>
        <button type="button" class="btn btn-sm btn-primary" id="inspGroupMulti">Group (⌘G)</button>
        <button type="button" class="btn btn-sm btn-cyan" id="inspExtractMulti">↗ Extract Sub-Program</button>
      </div>
      <div class="field-group">
        <label class="field-label">Size &amp; Match</label>
        <div class="align-grid">
          <button type="button" class="btn btn-sm" data-match-size="width" title="Match maximum width across selected nodes">↔ Width</button>
          <button type="button" class="btn btn-sm" data-match-size="height" title="Match maximum height across selected nodes">↕ Height</button>
          <button type="button" class="btn btn-sm" data-match-size="both" title="Match both width and height">⤢ Both</button>
        </div>
        <div class="multi-ops-grid" style="margin-top:4px">
          <button type="button" class="btn btn-sm" id="inspAutoSizeMulti" title="Auto-size selected nodes to fit content">⊡ Auto-Size</button>
          <button type="button" class="btn btn-sm" id="inspResetSizeMulti" title="Reset selected nodes to Hug sizing">↺ Reset Sizes</button>
        </div>
      </div>
      <div class="field-group">
        <label class="field-label">Align Nodes</label>
        <div class="align-grid">
          <button type="button" class="btn btn-sm" data-align="left">Left</button>
          <button type="button" class="btn btn-sm" data-align="center">Center</button>
          <button type="button" class="btn btn-sm" data-align="right">Right</button>
          <button type="button" class="btn btn-sm" data-align="top">Top</button>
          <button type="button" class="btn btn-sm" data-align="middle">Middle</button>
          <button type="button" class="btn btn-sm" data-align="bottom">Bottom</button>
        </div>
      </div>
      ${
        count >= 3
          ? `<div class="field-group">
              <label class="field-label">Distribute Evenly</label>
              <div class="multi-ops-grid">
                <button type="button" class="btn btn-sm" data-dist="horizontal">Horizontal</button>
                <button type="button" class="btn btn-sm" data-dist="vertical">Vertical</button>
              </div>
            </div>`
          : ''
      }
      <button type="button" class="btn btn-danger" id="inspDelMulti">Delete ${count} Nodes</button>
    `;

    getRequiredEl('inspDupMulti').addEventListener('click', () => callbacks.duplicateSelection());
    getRequiredEl('inspCopyMulti').addEventListener('click', () => callbacks.copySelection());
    getRequiredEl('inspGroupMulti').addEventListener('click', () => callbacks.groupSelection());
    getRequiredEl('inspExtractMulti').addEventListener('click', () => callbacks.extractSubProgram());
    getRequiredEl('inspAutoSizeMulti').addEventListener('click', () => callbacks.autoSizeSelection());
    getRequiredEl('inspResetSizeMulti').addEventListener('click', () => callbacks.resetNodeSizes(true));
    getRequiredEl('inspDelMulti').addEventListener('click', () => callbacks.deleteSelection());
    panel.querySelectorAll<HTMLButtonElement>('[data-match-size]').forEach((b) => {
      b.addEventListener('click', () =>
        callbacks.matchSelectionSizes(b.dataset.matchSize as 'width' | 'height' | 'both')
      );
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-align]').forEach((b) => {
      b.addEventListener('click', () => callbacks.alignSelection(b.dataset.align as 'left'));
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-dist]').forEach((b) => {
      b.addEventListener('click', () => callbacks.distributeSelection(b.dataset.dist as 'horizontal' | 'vertical'));
    });
    return;
  }

  const node = getNodeById(state.nodes, getPrimarySelectedNodeId(state));

  if (!node) {
    if (state.selectedEdgeId) {
      const edge = state.edges.find((e) => e.id === state.selectedEdgeId);
      if (edge) {
        const fn = getNodeById(state.nodes, edge.fromNode);
        const tn = getNodeById(state.nodes, edge.toNode);
        const isErr = state.invalidEdgeIds.has(edge.id);
        panel.innerHTML = `
          <div class="section-header"><span class="section-title">Edge Inspector</span></div>
          <div class="inspector-node-banner" style="border-color:${isErr ? 'var(--accent-error)' : 'var(--border-strong)'}">
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-primary)">${escapeHtml(fn?.name)}.${escapeHtml(edge.fromPort)} → ${escapeHtml(tn?.name)}.${escapeHtml(edge.toPort)}</span>
          </div>
          <p style="font-size:11.5px;color:${isErr ? '#fda4af' : 'var(--text-secondary)'}">
            ${isErr ? 'Type mismatch detected by Lean 4 verifier. Remove this wire or adjust node types.' : 'Valid typed connection between ports.'}
          </p>
          <button class="btn btn-danger" id="inspDeleteEdgeBtn" type="button">Delete Connection</button>
        `;
        getRequiredEl('inspDeleteEdgeBtn').addEventListener('click', () => callbacks.deleteEdge(edge.id));
        return;
      }
    }

    panel.innerHTML = `
      <div class="section-header"><span class="section-title">Node Inspector</span></div>
      <div class="inspector-empty">
        Select a node to inspect its Lean 4 signature &amp; properties, Shift+Click / drag box to multi-select, or double-click any logic/sub-program node.
      </div>
    `;
    return;
  }

  let fieldsHtml = `
    <div class="field-group">
      <label class="field-label" for="insp_name">Name / Identifier</label>
      <input class="input-ctrl mono" id="insp_name" value="${escapeHtml(node.name)}" />
    </div>
  `;

  if (node.kind === 'state') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Lean 4 Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[])
            .map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_initValue">Initial Value <span class="field-hint">initState</span></label>
        ${
          node.leanType === 'Bool'
            ? `<select class="select-ctrl mono" id="insp_initValue">
                <option value="false"${String(node.initValue) !== 'true' ? ' selected' : ''}>false</option>
                <option value="true"${String(node.initValue) === 'true' ? ' selected' : ''}>true</option>
               </select>`
            : `<input class="input-ctrl mono" id="insp_initValue" value="${escapeHtml(node.initValue)}" />`
        }
      </div>
    `;
  } else if (node.kind === 'collection') {
    const schemaRows = node.schema
      .map(
        (f, i) => `
        <div class="schema-row">
          <input class="input-ctrl mono" data-schema-name="${i}" value="${escapeHtml(f.name)}" placeholder="field" />
          <select class="select-ctrl mono" data-schema-type="${i}" style="width:76px">
            ${(['String', 'Nat', 'Int', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${f.type === t ? ' selected' : ''}>${t}</option>`).join('')}
          </select>
          <button type="button" class="unlink-btn" data-schema-del="${i}" title="Remove field">×</button>
        </div>`
      )
      .join('');
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_itemName">Item Struct Name</label>
        <input class="input-ctrl mono" id="insp_itemName" value="${escapeHtml(node.itemName)}" />
      </div>
      <div class="field-group">
        <label class="field-label">Item Schema <button type="button" class="btn btn-sm" id="inspAddSchemaField">+ Field</button></label>
        <div class="schema-list">${schemaRows}</div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_initialRows">Initial Rows <span class="field-hint">JSON array</span></label>
        <textarea class="textarea-ctrl mono" id="insp_initialRows" style="min-height:84px">${escapeHtml(JSON.stringify(node.initialRows, null, 2))}</textarea>
      </div>
    `;
  } else if (node.kind === 'computed') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Return Lean Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[])
            .map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_expr">Expression <span class="field-hint">Pure formula</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn">ƒ Open Logic Node Editor</button>
    `;
  } else if (node.kind === 'predicate') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">Boolean Predicate <span class="field-hint">Returns Bool</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn">ƒ Open Logic Node Editor</button>
    `;
  } else if (node.kind === 'action') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">State Update Rule <span class="field-hint">field = expr; ...</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn">ƒ Open Logic Node Editor</button>
    `;
  } else if (node.kind === 'invariant') {
    const invMathExpr = `⊢ ${node.expr || 'True'}`;
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">Prop Predicate <span class="field-hint">Must hold ∀ steps</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
        <div class="insp-math-preview-box">
          <div class="insp-math-preview-hdr">
            <span>∑ Live Math Notation</span>
            <button type="button" class="proof-copy-tex-btn" id="inspMathCopyTexBtn" data-copy-tex="${escapeHtml(renderLatex(invMathExpr))}">TeX</button>
          </div>
          <div id="inspMathPreview">${renderResponsiveMathHtml(invMathExpr, { display: 'block' })}</div>
          ${renderCompactSymbolStrip('insp_expr', 14)}
        </div>
      </div>
      <button type="button" class="btn btn-emerald" id="inspOpenLogicBtn">ƒ Open Predicate Node Editor</button>
    `;
  } else if (node.kind === 'proof_rule') {
    const actions = getNodesByKind(state.nodes, 'action');
    const ruleMathExpr =
      node.ruleKind === 'transition'
        ? `{ ${node.preconditionExpr || 'True'} } .${node.targetActionName || 'Action'} { ${node.expr || 'True'} }`
        : `⊢ ${node.preconditionExpr || 'True'} ⟹ ${node.expr || 'True'}`;
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_ruleKind">Verification Rule Kind</label>
        <select class="select-ctrl mono" id="insp_ruleKind">
          ${(['transition', 'view_constraint', 'invariant', 'reachability'] as ProofRuleKind[])
            .map((k) => `<option value="${k}"${node.ruleKind === k ? ' selected' : ''}>${k}</option>`)
            .join('')}
        </select>
      </div>
      ${
        node.ruleKind === 'transition'
          ? `<div class="field-group">
              <label class="field-label" for="insp_targetActionName">Target Action (Hoare Triple)</label>
              <select class="select-ctrl mono" id="insp_targetActionName">
                <option value="">-- Select Action --</option>
                ${actions.map((a) => `<option value="${escapeHtml(a.name)}"${node.targetActionName === a.name ? ' selected' : ''}>${escapeHtml(a.name)}</option>`).join('')}
              </select>
            </div>`
          : ''
      }
      ${
        node.ruleKind === 'reachability'
          ? `<div class="field-group">
              <label class="field-label" for="insp_witnessActions">Witness Action Trace <span class="field-hint">comma-separated</span></label>
              <input class="input-ctrl mono" id="insp_witnessActions" value="${escapeHtml((node.witnessActions || []).join(', '))}" />
            </div>`
          : `<div class="field-group">
              <label class="field-label" for="insp_preconditionExpr">Precondition (Assumed)</label>
              <textarea class="textarea-ctrl mono" id="insp_preconditionExpr">${escapeHtml(node.preconditionExpr || 'true')}</textarea>
            </div>`
      }
      <div class="field-group">
        <label class="field-label" for="insp_expr">Conclusion / Theorem Goal</label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
        <div class="insp-math-preview-box">
          <div class="insp-math-preview-hdr">
            <span>∑ Live Math Notation</span>
            <button type="button" class="proof-copy-tex-btn" id="inspMathCopyTexBtn" data-copy-tex="${escapeHtml(renderLatex(ruleMathExpr))}">TeX</button>
          </div>
          <div id="inspMathPreview">${renderResponsiveMathHtml(ruleMathExpr, { display: 'block' })}</div>
          ${renderCompactSymbolStrip('insp_expr', 14)}
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_description">Description</label>
        <input class="input-ctrl" id="insp_description" value="${escapeHtml(node.description || '')}" />
      </div>
      <button type="button" class="btn btn-emerald" id="inspOpenLogicBtn">ƒ Open Proof Logic Editor</button>
    `;
  } else if (node.kind === 'style') {
    const allStyles = getNodesByKind(state.nodes, 'style');
    const otherStyles = allStyles.filter((s) => s.id !== node.id);
    const ratioX10 = computeWcagContrastX10(node.fgHex, node.bgHex);
    const minReq = node.minContrastX10 || 45;
    const pass = ratioX10 >= minReq;
    fieldsHtml += `
      <div class="proof-design-row" style="cursor:default">
        <span class="proof-swatch" style="background:${escapeHtml(node.bgHex)};color:${escapeHtml(node.fgHex)};border-color:${escapeHtml(node.borderHex)}">Aa</span>
        <div class="proof-design-info">
          <div class="proof-design-name">WCAG 2.1 Contrast</div>
          <div class="proof-row-meta">Min required: ${formatContrastRatio(minReq)}</div>
        </div>
        <span class="proof-badge ${pass ? 'ok' : 'err'}">${formatContrastRatio(ratioX10)} ${pass ? '✓ AA' : '✗ FAIL'}</span>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tokenName">Token Name</label>
          <input class="input-ctrl mono" id="insp_tokenName" value="${escapeHtml(node.tokenName)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_extendsToken">Extends Parent</label>
          <select class="select-ctrl mono" id="insp_extendsToken">
            <option value="">(None / Base)</option>
            ${otherStyles
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.tokenName)}"${node.extendsToken === s.tokenName ? ' selected' : ''}>${escapeHtml(s.tokenName)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_bgHex">Background</label>
          <input class="input-ctrl mono" id="insp_bgHex" type="color" value="${escapeHtml(node.bgHex)}" style="height:32px;padding:2px" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_fgHex">Foreground</label>
          <input class="input-ctrl mono" id="insp_fgHex" type="color" value="${escapeHtml(node.fgHex)}" style="height:32px;padding:2px" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_accentHex">Accent</label>
          <input class="input-ctrl mono" id="insp_accentHex" type="color" value="${escapeHtml(node.accentHex)}" style="height:32px;padding:2px" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_borderHex">Border</label>
          <input class="input-ctrl mono" id="insp_borderHex" type="color" value="${escapeHtml(node.borderHex)}" style="height:32px;padding:2px" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_radiusPx">Radius (px)</label>
          <input class="input-ctrl mono" id="insp_radiusPx" type="number" min="0" value="${node.radiusPx}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_paddingPx">Padding (px)</label>
          <input class="input-ctrl mono" id="insp_paddingPx" type="number" min="0" value="${node.paddingPx}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_fontSizePx">Font (px)</label>
          <input class="input-ctrl mono" id="insp_fontSizePx" type="number" min="8" value="${node.fontSizePx}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_minContrastX10">Min WCAG ×10</label>
          <input class="input-ctrl mono" id="insp_minContrastX10" type="number" min="10" value="${minReq}" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_fontFamily">Font family</label>
        <input class="input-ctrl" id="insp_fontFamily" value="${escapeHtml(node.fontFamily || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_viewDensity">View density</label>
        <select class="select-ctrl" id="insp_viewDensity">
          <option value="">Default</option>
          <option value="compact"${node.density === 'compact' ? ' selected' : ''}>Compact</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'resource') {
    const locList = node.locales || ['en'];
    const entriesHtml = (node.entries || [])
      .map(
        (entry, i) => `
        <div class="proof-row" style="gap:5px">
          <div class="schema-row">
            <input class="input-ctrl mono" data-res-key="${i}" value="${escapeHtml(entry.key)}" placeholder="key" />
            <button type="button" class="unlink-btn" data-res-del="${i}" title="Remove resource key">×</button>
          </div>
          ${locList
            .map(
              (loc) => `
              <div class="schema-row">
                <span style="font-family:var(--font-mono);font-size:10px;color:#5eead4;width:26px">${escapeHtml(loc)}</span>
                <input class="input-ctrl" data-res-val="${i}" data-res-loc="${escapeHtml(loc)}" value="${escapeHtml(entry.values?.[loc] ?? '')}" placeholder="${escapeHtml(loc)} value" />
              </div>`
            )
            .join('')}
        </div>`
      )
      .join('');
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_locales">Supported Locales <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl mono" id="insp_locales" value="${escapeHtml(locList.join(', '))}" />
      </div>
      <div class="field-group">
        <label class="field-label">Resource Entries <button type="button" class="btn btn-sm" id="inspAddResEntry">+ Key</button></label>
        <div class="schema-list">${entriesHtml}</div>
      </div>
      <div class="field-group">
        <label class="field-label">Design Tokens ({res:key}) <button type="button" class="btn btn-sm" id="inspAddResToken">+ Token</button></label>
        <div class="schema-list">
          ${(node.tokens || [])
            .map(
              (tok, ti) => `
              <div class="schema-row" style="flex-wrap:wrap;gap:4px">
                <input class="input-ctrl mono" data-rtok-key="${ti}" value="${escapeHtml(tok.key)}" placeholder="key" style="width:92px" />
                <input class="input-ctrl mono" data-rtok-val="${ti}" value="${escapeHtml(tok.value)}" placeholder="light value" style="flex:1;min-width:74px" />
                <input class="input-ctrl mono" data-rtok-dark="${ti}" value="${escapeHtml(tok.darkValue || '')}" placeholder="dark (opt)" style="width:74px" />
                <button type="button" class="unlink-btn" data-rtok-del="${ti}" title="Remove token">×</button>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  } else if (node.kind === 'datasource') {
    const provMeta = DATA_PROVIDER_META[node.provider];
    const otherSources = getNodesByKind(state.nodes, 'datasource').filter((d) => d.id !== node.id);
    const schemaHtml = (node.schema || [])
      .map(
        (f, i) => `
        <div class="proof-row" style="gap:4px">
          <div class="schema-row">
            <input class="input-ctrl mono" data-ds-field-name="${i}" value="${escapeHtml(f.name)}" placeholder="col" />
            <select class="select-ctrl mono" data-ds-field-type="${i}" style="width:76px">
              ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[])
                .map((t) => `<option value="${t}"${f.type === t ? ' selected' : ''}>${t}</option>`)
                .join('')}
            </select>
            <button type="button" class="unlink-btn" data-ds-field-del="${i}" title="Remove column">×</button>
          </div>
          <div class="schema-row" style="font-size:10px">
            <input class="input-ctrl mono" data-ds-field-src="${i}" value="${escapeHtml(f.sourceKey || '')}" placeholder="JSON/CSV key (opt)" style="font-size:10px" />
            <input class="input-ctrl mono" data-ds-field-fk="${i}" value="${escapeHtml(f.foreignKey?.targetSource ? `${f.foreignKey.targetSource}.${f.foreignKey.targetField}` : '')}" placeholder="FK: table.col" style="font-size:10px" title="MS Access / SQL Foreign Key (e.g. customers.id)" />
          </div>
        </div>`
      )
      .join('');

    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_ds_provider">Data Provider <span class="field-hint">${escapeHtml(provMeta?.category || 'data')}</span></label>
        <select class="select-ctrl" id="insp_ds_provider">
          ${DATA_PROVIDER_LIST.map(
            (p) => `<option value="${p.id}"${node.provider === p.id ? ' selected' : ''}>${escapeHtml(p.label)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ds_endpoint">${
          node.provider === 'local_file'
            ? 'Local File Name / Path'
            : node.provider === 'ms_access' || node.provider === 'sql_db'
              ? 'Database / Table URI'
              : 'Endpoint URL / Collection URI'
        }</label>
        <input class="input-ctrl mono" id="insp_ds_endpoint" value="${escapeHtml(node.endpoint || '')}" />
      </div>
      ${
        node.provider === 'hacker_news'
          ? `<div class="multi-ops-grid">
              <div class="field-group">
                <label class="field-label" for="insp_ds_hnFeed">HN Feed</label>
                <select class="select-ctrl mono" id="insp_ds_hnFeed">
                  ${(['top', 'new', 'best', 'ask', 'show'] as HackerNewsFeed[])
                    .map((f) => `<option value="${f}"${(node.hnFeed || 'top') === f ? ' selected' : ''}>${f}stories</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="insp_ds_limit">Story Limit</label>
                <input class="input-ctrl mono" id="insp_ds_limit" type="number" min="1" max="50" value="${node.limit ?? 15}" />
              </div>
            </div>`
          : ''
      }
      ${
        node.provider === 'rest'
          ? `<div class="multi-ops-grid">
              <div class="field-group">
                <label class="field-label" for="insp_ds_method">HTTP Method</label>
                <select class="select-ctrl mono" id="insp_ds_method">
                  ${(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as HttpMethod[])
                    .map((m) => `<option value="${m}"${(node.method || 'GET') === m ? ' selected' : ''}>${m}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="insp_ds_responsePath">JSON Path</label>
                <input class="input-ctrl mono" id="insp_ds_responsePath" value="${escapeHtml(node.responsePath || '')}" placeholder="e.g. data.items" />
              </div>
            </div>`
          : ''
      }
      ${
        node.provider === 'graphql'
          ? `<div class="field-group">
              <label class="field-label" for="insp_ds_gql">GraphQL Query</label>
              <textarea class="textarea-ctrl mono" id="insp_ds_gql" rows="3">${escapeHtml(node.graphqlQuery || '{ items { id title } }')}</textarea>
            </div>
            <div class="field-group">
              <label class="field-label" for="insp_ds_responsePath">Response Path</label>
              <input class="input-ctrl mono" id="insp_ds_responsePath" value="${escapeHtml(node.responsePath || 'data')}" />
            </div>`
          : ''
      }
      ${
        node.provider === 'firebase_rtdb' || node.provider === 'firestore'
          ? `<div class="multi-ops-grid">
              <div class="field-group">
                <label class="field-label" for="insp_ds_fbProj">Firebase Project</label>
                <input class="input-ctrl mono" id="insp_ds_fbProj" value="${escapeHtml(node.firebaseProjectId || '')}" placeholder="my-app" />
              </div>
              <div class="field-group">
                <label class="field-label" for="insp_ds_fbCol">Collection / Path</label>
                <input class="input-ctrl mono" id="insp_ds_fbCol" value="${escapeHtml(node.firebaseCollection || '')}" placeholder="items" />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label" for="insp_ds_secRule">Firebase Security Rule</label>
              <input class="input-ctrl mono" id="insp_ds_secRule" value="${escapeHtml(node.securityRule || 'allow read, write: if request.auth != null')}" />
            </div>`
          : ''
      }
      ${
        node.provider === 'local_file'
          ? `<div class="field-group">
              <label class="field-label" for="insp_ds_fileFmt">File Format</label>
              <select class="select-ctrl mono" id="insp_ds_fileFmt">
                ${(['csv', 'json', 'tsv', 'ndjson'] as DataFileFormat[])
                  .map((f) => `<option value="${f}"${(node.fileFormat || 'csv') === f ? ' selected' : ''}>${f.toUpperCase()}</option>`)
                  .join('')}
              </select>
            </div>`
          : ''
      }
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_ds_itemName">Record Type</label>
          <input class="input-ctrl mono" id="insp_ds_itemName" value="${escapeHtml(node.itemName || 'DataRow')}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_ds_pk">Primary Key</label>
          <input class="input-ctrl mono" id="insp_ds_pk" value="${escapeHtml(node.primaryKeyField || '')}" placeholder="id" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <label class="check-field"><input type="checkbox" id="insp_ds_autoLoad"${node.autoLoad !== false ? ' checked' : ''} /> Auto-load</label>
        <label class="check-field"><input type="checkbox" id="insp_ds_realtime"${node.realtimeSync ? ' checked' : ''} /> Realtime Sync</label>
      </div>
      <div class="multi-ops-grid">
        <button type="button" class="btn btn-sm btn-primary" id="inspDsFetchBtn">↻ Fetch / Test Live</button>
        <button type="button" class="btn btn-sm" id="inspDsImportBtn">📂 Import File</button>
        <button type="button" class="btn btn-sm" id="inspDsExportCsvBtn">⬇ Export CSV</button>
        <button type="button" class="btn btn-sm" id="inspDsExportJsonBtn">⬇ Export JSON</button>
        <input type="file" id="inspDsFileInput" accept=".csv,.tsv,.json,.ndjson,.txt" hidden />
      </div>
      <div class="field-group">
        <label class="field-label">Typed Schema &amp; Foreign Keys <button type="button" class="btn btn-sm" id="inspDsAddField">+ Col</button></label>
        ${otherSources.length ? `<div class="field-hint">Available FK tables: ${otherSources.map((s) => escapeHtml(s.name)).join(', ')}</div>` : ''}
        <div class="schema-list">${schemaHtml}</div>
      </div>
    `;
  } else if (node.kind === 'data_query') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_dq_where">WHERE Filter Expression <span class="field-hint">Bool</span></label>
        <input class="input-ctrl mono" id="insp_dq_where" value="${escapeHtml(node.whereExpr || 'true')}" placeholder="score >= minScore" />
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_dq_searchField">Search Field</label>
          <input class="input-ctrl mono" id="insp_dq_searchField" value="${escapeHtml(node.searchField || '')}" placeholder="title" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_dq_agg">Aggregate SUM</label>
          <input class="input-ctrl mono" id="insp_dq_agg" value="${escapeHtml(node.aggregateField || '')}" placeholder="amount" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_dq_joinType">MS Access JOIN</label>
          <select class="select-ctrl mono" id="insp_dq_joinType">
            ${(['none', 'inner', 'left'] as DataJoinType[])
              .map((j) => `<option value="${j}"${(node.joinType || 'none') === j ? ' selected' : ''}>${j.toUpperCase()}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_dq_joinPrefix">Join Prefix</label>
          <input class="input-ctrl mono" id="insp_dq_joinPrefix" value="${escapeHtml(node.joinPrefix || '')}" placeholder="(optional)" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_dq_joinLocal">Local Key (FK)</label>
          <input class="input-ctrl mono" id="insp_dq_joinLocal" value="${escapeHtml(node.joinLocalKey || '')}" placeholder="customerId" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_dq_joinForeign">Foreign Key (PK)</label>
          <input class="input-ctrl mono" id="insp_dq_joinForeign" value="${escapeHtml(node.joinForeignKey || '')}" placeholder="id" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_dq_sortBy">ORDER BY Field</label>
          <input class="input-ctrl mono" id="insp_dq_sortBy" value="${escapeHtml(node.sortBy || '')}" placeholder="score" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_dq_sortDir">Direction</label>
          <select class="select-ctrl mono" id="insp_dq_sortDir">
            <option value="desc"${(node.sortDir || 'desc') === 'desc' ? ' selected' : ''}>DESC</option>
            <option value="asc"${node.sortDir === 'asc' ? ' selected' : ''}>ASC</option>
          </select>
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_dq_limit">LIMIT Rows <span class="field-hint">0 = all</span></label>
        <input class="input-ctrl mono" id="insp_dq_limit" type="number" min="0" value="${node.limit ?? 25}" />
      </div>
    `;
  } else if (node.kind === 'effect') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_effectKind">Effect Kind</label>
        <select class="select-ctrl mono" id="insp_effectKind">
          ${['notify', 'log', 'persist'].map((k) => `<option value="${k}"${node.effectKind === k ? ' selected' : ''}>${k}</option>`).join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_payloadExpr">Payload Expression</label>
        <input class="input-ctrl mono" id="insp_payloadExpr" value="${escapeHtml(node.payloadExpr)}" />
      </div>
    `;
  } else if (node.kind === 'subprogram') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_description">Description</label>
        <textarea class="textarea-ctrl" id="insp_description">${escapeHtml(node.description || '')}</textarea>
      </div>
      <div class="subprogram-stats">
        <span>${node.subGraph.nodes.length} nested nodes</span> • <span>${node.subGraph.edges.length} edges</span>
      </div>
      <button type="button" class="btn btn-cyan" id="inspEnterSubBtn">↗ Open Sub-Program Editor</button>
    `;
  } else if (node.kind === 'module_ref') {
    const allMods = getAllModules(state.solution).filter((x) => x.module.id !== state.activeModuleId);
    const targetEntry = allMods.find((x) => x.module.id === node.targetModuleId);
    const exportsList = targetEntry ? extractModuleExports(targetEntry.module) : [];
    const targetNodes = targetEntry?.module.graph.nodes.filter(
      (target) => target.kind !== 'module_ref' && target.kind !== 'group'
    ) ?? [];
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_targetModuleId">Target Solution Module</label>
        <select class="select-ctrl mono" id="insp_targetModuleId">
          <option value="">-- Select Module --</option>
          ${allMods
            .slice(0, 120)
            .map(
              ({ project, module }) =>
                `<option value="${escapeHtml(module.id)}"${node.targetModuleId === module.id ? ' selected' : ''}>${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_boundModuleNode">Graph Node</label>
        <select class="select-ctrl mono" id="insp_boundModuleNode">
          <option value="">Module link only</option>
          ${targetNodes.map((target) => `<option value="${escapeHtml(target.id)}"${node.binding?.nodeId === target.id ? ' selected' : ''}>${escapeHtml(target.name)} · ${target.kind}</option>`).join('')}
        </select>
      </div>
      ${node.binding ? '' : `<div class="field-group">
        <label class="field-label" for="insp_importedSymbol">Imported Export Symbol</label>
        ${
          exportsList.length
            ? `<select class="select-ctrl mono" id="insp_importedSymbol">
                ${exportsList.map((ex) => `<option value="${escapeHtml(ex.name)}"${node.importedSymbol === ex.name ? ' selected' : ''}>${escapeHtml(ex.name)} : ${escapeHtml(ex.portType)}</option>`).join('')}
               </select>`
            : `<input class="input-ctrl mono" id="insp_importedSymbol" value="${escapeHtml(node.importedSymbol || '')}" />`
        }
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Exported Lean Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>`}
      ${
        node.targetModuleId
          ? `<button type="button" class="btn btn-cyan" id="inspOpenRefModBtn">↗ Open '${escapeHtml(node.targetModuleName)}' Tab</button>`
          : ''
      }
    `;
  } else if (node.kind === 'portal_out' || node.kind === 'portal_in') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_channel">Wireless Channel Name</label>
        <input class="input-ctrl mono" id="insp_channel" value="${escapeHtml(node.channel)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Channel Lean Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <button type="button" class="btn btn-cyan" id="inspJumpPortalBtn">⇄ Jump to Matching Portal</button>
    `;
  } else if (node.kind === 'app_preview') {
    const allMods = getAllModules(state.solution);
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_apTargetMod">Target View / Module</label>
        <select class="select-ctrl mono" id="insp_apTargetMod">
          <option value=""${!node.targetModuleId ? ' selected' : ''}>● Active Module (${escapeHtml(state.appTitle)})</option>
          ${allMods
            .map(
              ({ project, module }) =>
                `<option value="${escapeHtml(module.id)}"${node.targetModuleId === module.id ? ' selected' : ''}>${escapeHtml(project.name)} / ${escapeHtml(module.name)} (${module.kind})</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_previewScale">Preview Zoom Scale (${Math.round((node.previewScale || 0.78) * 100)}%)</label>
        <input class="input-ctrl" id="insp_previewScale" type="range" min="0.4" max="1.35" step="0.05" value="${node.previewScale || 0.78}" />
      </div>
      <label class="checkbox-row"><input type="checkbox" id="insp_apInteractive"${node.interactive ? ' checked' : ''} /><span>Interactive Controls (live state &amp; timeline sync)</span></label>
      <div class="multi-ops-grid" style="margin-top:6px">
        <button type="button" class="btn btn-sm btn-cyan" id="inspOpenExplodeFromPreview">❖ Explode View</button>
        <button type="button" class="btn btn-sm" id="inspOpenOrbitFromPreview">🧊 3D Orbit</button>
      </div>
    `;
  } else if (node.kind === 'template_preview') {
    const allTpls = findAllControlTemplatesInWorkspace(state);
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tpTemplateId">Control Template Source</label>
        <select class="select-ctrl mono" id="insp_tpTemplateId">
          <option value=""${!node.templateId ? ' selected' : ''}>(Auto / Wired Template Port)</option>
          ${allTpls
            .map(
              (t) =>
                `<option value="${escapeHtml(t.id)}"${node.templateId === t.id ? ' selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.moduleName)})</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tpSimState">Simulated Visual State</label>
        <select class="select-ctrl mono" id="insp_tpSimState">
          ${(['normal', 'hover', 'active', 'disabled', 'checked'] as const)
            .map((st) => `<option value="${st}"${node.simState === st ? ' selected' : ''}>:${st}</option>`)
            .join('')}
        </select>
      </div>
      <label class="checkbox-row"><input type="checkbox" id="insp_tpSlotSample"${node.showSlotSample ? ' checked' : ''} /><span>Show ContentPresenter Slot Sample</span></label>
    `;
  } else if (node.kind === 'reroute') {
    fieldsHtml += `
      <p style="font-size:11.5px;color:var(--text-secondary)">
        Compact waypoint node for zero-spaghetti wire routing. Shift+Click any edge on the canvas to splice a new Reroute.
      </p>
    `;
  } else if (node.kind === 'group') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label">Group Accent Color</label>
        <div class="color-swatches">
          ${GROUP_COLORS.map((c) => `<button type="button" class="color-swatch${node.color === c ? ' active' : ''}" data-grp-color="${c}" style="background:${c}" title="${c}"></button>`).join('')}
        </div>
      </div>
    `;
  } else if (node.kind === 'container') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tag">HTML Tag</label>
        <select class="select-ctrl mono" id="insp_tag">
          ${['section', 'div', 'form', 'main', 'header', 'footer', 'article']
            .map((t) => `<option value="${t}"${node.tag === t ? ' selected' : ''}>&lt;${t}&gt;</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_layout">Layout</label>
        <select class="select-ctrl" id="insp_layout">
          <option value="col"${node.layout === 'col' ? ' selected' : ''}>Column (Vertical)</option>
          <option value="row"${node.layout === 'row' ? ' selected' : ''}>Row (Horizontal)</option>
          <option value="grid"${node.layout === 'grid' ? ' selected' : ''}>Responsive Grid</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_mobileLayout">Mobile Breakpoint Layout <span class="field-hint">≤ 540px</span></label>
        <select class="select-ctrl" id="insp_mobileLayout">
          <option value="">Inherit default</option>
          <option value="col"${node.mobileLayout === 'col' ? ' selected' : ''}>Stack Vertically (col)</option>
          <option value="row"${node.mobileLayout === 'row' ? ' selected' : ''}>Wrap Horizontally (row)</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_styleVariant">Surface Style</label>
        <select class="select-ctrl" id="insp_styleVariant">
          <option value="card"${node.styleVariant === 'card' ? ' selected' : ''}>Elevated Card</option>
          <option value="bordered"${node.styleVariant === 'bordered' ? ' selected' : ''}>Bordered Box</option>
          <option value="plain"${node.styleVariant === 'plain' ? ' selected' : ''}>Plain Group</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'card') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_title">Card Title</label>
        <input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_subtitle">Subtitle</label>
        <input class="input-ctrl" id="insp_subtitle" value="${escapeHtml(node.subtitle || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_footerText">Footer Text</label>
        <input class="input-ctrl" id="insp_footerText" value="${escapeHtml(node.footerText || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_elevated"${node.elevated ? ' checked' : ''} /><span>Elevated Shadow</span></label>
    `;
  } else if (node.kind === 'modal') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_title">Modal Title</label>
        <input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_closable"${node.closable ? ' checked' : ''} /><span>Closable Dialog</span></label>
      <div class="field-group">
        <label class="field-label" for="insp_resourceKey">Resource Key (i18n)</label>
        <input class="input-ctrl mono" id="insp_resourceKey" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
    `;
  } else if (node.kind === 'scroll') {
    fieldsHtml += `
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_direction">Scroll Direction</label>
          <select class="select-ctrl" id="insp_direction">
            <option value="vertical"${node.direction === 'vertical' ? ' selected' : ''}>Vertical (Y)</option>
            <option value="horizontal"${node.direction === 'horizontal' ? ' selected' : ''}>Horizontal (X)</option>
            <option value="both"${node.direction === 'both' ? ' selected' : ''}>Both (X &amp; Y)</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_maxHeightPx">Max Height (px)</label>
          <input class="input-ctrl mono" type="number" min="80" max="2000" id="insp_maxHeightPx" value="${node.maxHeightPx ?? 280}" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_layout">Inner Layout</label>
          <select class="select-ctrl" id="insp_layout">
            <option value="col"${node.layout === 'col' ? ' selected' : ''}>Column</option>
            <option value="row"${node.layout === 'row' ? ' selected' : ''}>Row</option>
            <option value="grid"${node.layout === 'grid' ? ' selected' : ''}>Grid</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_showScrollbar">Scrollbar</label>
          <select class="select-ctrl" id="insp_showScrollbar">
            <option value="thin"${node.showScrollbar === 'thin' ? ' selected' : ''}>Thin (Standard)</option>
            <option value="auto"${node.showScrollbar === 'auto' ? ' selected' : ''}>Auto (Default)</option>
            <option value="hidden"${node.showScrollbar === 'hidden' ? ' selected' : ''}>Hidden</option>
          </select>
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_paddingPx">Inner Padding (px)</label>
        <input class="input-ctrl mono" type="number" min="0" max="48" id="insp_paddingPx" value="${node.paddingPx ?? 8}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_showShadows"${node.showShadows !== false ? ' checked' : ''} /><span>Scroll Affordance Shadows</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_bordered"${node.bordered !== false ? ' checked' : ''} /><span>Bordered Surface Frame</span></label>
    `;
  } else if (node.kind === 'accordion') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_summary">Summary Heading</label>
        <input class="input-ctrl" id="insp_summary" value="${escapeHtml(node.summary || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_defaultOpen"${node.defaultOpen ? ' checked' : ''} /><span>Expanded by Default</span></label>
    `;
  } else if (node.kind === 'stat') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Metric Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_staticValue">Static Value</label>
          <input class="input-ctrl mono" id="insp_staticValue" value="${escapeHtml(node.staticValue || '0')}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_unit">Unit</label>
          <input class="input-ctrl mono" id="insp_unit" value="${escapeHtml(node.unit || '')}" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_trend">Trend Indicator</label>
        <select class="select-ctrl" id="insp_trend">
          <option value="neutral"${node.trend === 'neutral' ? ' selected' : ''}>Neutral</option>
          <option value="up"${node.trend === 'up' ? ' selected' : ''}>Up (Positive)</option>
          <option value="down"${node.trend === 'down' ? ' selected' : ''}>Down (Alert)</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'image') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_src">Image Source (URL / data URI)</label>
        <input class="input-ctrl mono" id="insp_src" value="${escapeHtml(node.src || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_alt">Alt Text <span class="field-hint">Required by Lean A11y proof</span></label>
        <input class="input-ctrl" id="insp_alt" value="${escapeHtml(node.alt || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_resourceKey">Resource Key (i18n Asset)</label>
        <input class="input-ctrl mono" id="insp_resourceKey" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_rounded"${node.rounded ? ' checked' : ''} /><span>Rounded Corners</span></label>
    `;
  } else if (node.kind === 'slider') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Slider Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_min">Min</label>
          <input class="input-ctrl mono" id="insp_min" type="number" value="${node.min}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_max">Max</label>
          <input class="input-ctrl mono" id="insp_max" type="number" value="${node.max}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_step">Step</label>
          <input class="input-ctrl mono" id="insp_step" type="number" min="1" value="${node.step || 1}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_unit">Unit</label>
          <input class="input-ctrl mono" id="insp_unit" value="${escapeHtml(node.unit || '')}" />
        </div>
      </div>
    `;
  } else if (node.kind === 'conditional') {
    fieldsHtml += `
      <label class="check-ctrl-row">
        <input type="checkbox" id="insp_invert"${node.invert ? ' checked' : ''} />
        <span>Invert Condition (!when)</span>
      </label>
    `;
  } else if (node.kind === 'tabs') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tabs">Tab Labels <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl" id="insp_tabs" value="${escapeHtml((node.tabs || []).join(', '))}" />
      </div>
    `;
  } else if (node.kind === 'text') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tag">HTML Tag / Style</label>
        <select class="select-ctrl mono" id="insp_tag">
          ${['h1', 'h2', 'h3', 'p', 'span', 'badge', 'code']
            .map((t) => `<option value="${t}"${node.tag === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_staticText">Static Text <span class="field-hint">when unbound</span></label>
        <input class="input-ctrl" id="insp_staticText" value="${escapeHtml(node.staticText || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_prefixText">Bound Prefix</label>
        <input class="input-ctrl" id="insp_prefixText" value="${escapeHtml(node.prefixText || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_suffixText">Bound Suffix</label>
        <input class="input-ctrl" id="insp_suffixText" value="${escapeHtml(node.suffixText || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_resourceKey">Resource Key (i18n)</label>
        <input class="input-ctrl mono" id="insp_resourceKey" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
    `;
  } else if (node.kind === 'input') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_inputType">Input Type</label>
        <select class="select-ctrl mono" id="insp_inputType">
          ${['text', 'number', 'checkbox', 'email', 'password', 'range', 'date']
            .map((t) => `<option value="${t}"${node.inputType === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_label">Field Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_placeholder">Placeholder</label>
        <input class="input-ctrl" id="insp_placeholder" value="${escapeHtml(node.placeholder || '')}" />
      </div>
    `;
  } else if (node.kind === 'textarea') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_placeholder">Placeholder</label>
        <input class="input-ctrl" id="insp_placeholder" value="${escapeHtml(node.placeholder || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_rows">Rows</label>
        <input class="input-ctrl mono" id="insp_rows" type="number" min="1" max="12" value="${node.rows || 3}" />
      </div>
    `;
  } else if (node.kind === 'select') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_options">Options <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl" id="insp_options" value="${escapeHtml((node.options || []).join(', '))}" />
      </div>
    `;
  } else if (node.kind === 'toggle') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Switch Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
    `;
  } else if (node.kind === 'button') {
    const allMods = getAllModules(state.solution);
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Button Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Button Variant</label>
        <select class="select-ctrl" id="insp_variant">
          <option value="primary"${node.variant === 'primary' ? ' selected' : ''}>Primary (Blue)</option>
          <option value="secondary"${node.variant === 'secondary' ? ' selected' : ''}>Secondary (Slate)</option>
          <option value="danger"${node.variant === 'danger' ? ' selected' : ''}>Danger (Rose)</option>
          <option value="ghost"${node.variant === 'ghost' ? ' selected' : ''}>Ghost</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_resourceKey">Resource Key (i18n)</label>
        <input class="input-ctrl mono" id="insp_resourceKey" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
      ${
        isInControlTemplateScope(state)
          ? `<div class="field-group">
              <label class="field-label" for="insp_btn_eventName">Template Event Port <span class="field-hint">e.g. onClick, onConfirm</span></label>
              <input class="input-ctrl mono" id="insp_btn_eventName" value="${escapeHtml(node.eventName || 'onClick')}" placeholder="onClick" />
            </div>`
          : `<div class="multi-ops-grid">
              <div class="field-group">
                <label class="field-label" for="insp_btn_navMod">Navigate Screen <span class="field-hint">Prototype</span></label>
                <select class="select-ctrl mono" id="insp_btn_navMod">
                  <option value="">None</option>
                  ${allMods
                    .slice(0, 80)
                    .map(
                      ({ module: m }) =>
                        `<option value="${escapeHtml(m.id)}"${node.navigateToModuleId === m.id ? ' selected' : ''}>${escapeHtml(m.name)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="field-group">
                <label class="field-label" for="insp_btn_navTrans">Transition</label>
                <select class="select-ctrl mono" id="insp_btn_navTrans">
                  ${(['none', 'fade', 'slide', 'modal'] as RouteTransitionKind[])
                    .map((t) => `<option value="${t}"${(node.routeTransition || 'fade') === t ? ' selected' : ''}>${t}</option>`)
                    .join('')}
                </select>
              </div>
            </div>`
      }
    `;
  } else if (node.kind === 'progress') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_max">Default Max</label>
        <input class="input-ctrl mono" id="insp_max" type="number" min="1" value="${node.max || 100}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Color Variant</label>
        <select class="select-ctrl" id="insp_variant">
          ${['primary', 'emerald', 'amber', 'danger'].map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
    `;
  } else if (node.kind === 'alert') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_title">Title</label>
        <input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_staticText">Message</label>
        <textarea class="textarea-ctrl" id="insp_staticText">${escapeHtml(node.staticText || '')}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Severity</label>
        <select class="select-ctrl" id="insp_variant">
          ${['info', 'success', 'warning', 'error'].map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
    `;
  } else if (node.kind === 'list') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_itemTemplate">Item Template <span class="field-hint">{field}</span></label>
        <input class="input-ctrl mono" id="insp_itemTemplate" value="${escapeHtml(node.itemTemplate || '{title}')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_emptyText">Empty State Text</label>
        <input class="input-ctrl" id="insp_emptyText" value="${escapeHtml(node.emptyText || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_ordered"${node.ordered ? ' checked' : ''} /><span>Ordered List (&lt;ol&gt;)</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_showRemoveButton"${node.showRemoveButton ? ' checked' : ''} /><span>Show Row Remove Button</span></label>
    `;
  } else if (node.kind === 'table') {
    const colRows = (node.columns || [])
      .map(
        (c, i) => `
        <div class="schema-row">
          <input class="input-ctrl mono" data-col-key="${i}" value="${escapeHtml(c.key)}" placeholder="key" />
          <input class="input-ctrl" data-col-header="${i}" value="${escapeHtml(c.header)}" placeholder="Header" />
          <button type="button" class="unlink-btn" data-col-del="${i}" title="Remove column">×</button>
        </div>`
      )
      .join('');
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label">Columns <button type="button" class="btn btn-sm" id="inspAddTableCol">+ Col</button></label>
        <div class="schema-list">${colRows}</div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_emptyText">Empty Text</label>
        <input class="input-ctrl" id="insp_emptyText" value="${escapeHtml(node.emptyText || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_striped"${node.striped ? ' checked' : ''} /><span>Striped Rows</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_sortable"${node.sortable ? ' checked' : ''} /><span>Sortable Headers</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_showRemoveButton"${node.showRemoveButton ? ' checked' : ''} /><span>Show Row Remove Button</span></label>
    `;
  } else if (node.kind === 'navbar') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_brand">Brand Title</label>
        <input class="input-ctrl" id="insp_brand" value="${escapeHtml(node.brand || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_links">Navigation Links <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl" id="insp_links" value="${escapeHtml((node.links || []).join(', '))}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_sticky"${node.sticky ? ' checked' : ''} /><span>Sticky Top Bar</span></label>
      <div class="field-group">
        <label class="field-label" for="insp_resourceKey">Resource Key (i18n)</label>
        <input class="input-ctrl mono" id="insp_resourceKey" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
    `;
  } else if (node.kind === 'badge') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Badge Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Variant</label>
        <select class="select-ctrl" id="insp_variant">
          ${['info', 'success', 'warning', 'danger', 'neutral'].map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_resourceKey">Resource Key (i18n)</label>
        <input class="input-ctrl mono" id="insp_resourceKey" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
    `;
  } else if (node.kind === 'avatar') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_initials">Initials</label>
        <input class="input-ctrl mono" id="insp_initials" value="${escapeHtml(node.initials || 'LU')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_src">Image Source (optional)</label>
        <input class="input-ctrl mono" id="insp_src" value="${escapeHtml(node.src || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_alt">Accessible Alt Text <span class="field-hint">Required by Lean proof</span></label>
        <input class="input-ctrl" id="insp_alt" value="${escapeHtml(node.alt || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_sizePx">Size (px, min 16)</label>
        <input class="input-ctrl mono" id="insp_sizePx" type="number" min="16" value="${node.sizePx || 36}" />
      </div>
    `;
  } else if (node.kind === 'divider') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Center Label (optional)</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_orientation">Orientation</label>
        <select class="select-ctrl" id="insp_orientation">
          <option value="horizontal"${node.orientation === 'horizontal' ? ' selected' : ''}>Horizontal</option>
          <option value="vertical"${node.orientation === 'vertical' ? ' selected' : ''}>Vertical</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'lean_type') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_lt_declKind">Lean Declaration Kind</label>
        <select class="select-ctrl mono" id="insp_lt_declKind">
          ${(['inductive', 'structure', 'abbrev', 'class'] as LeanTypeDeclKind[])
            .map((k) => `<option value="${k}"${node.declKind === k ? ' selected' : ''}>${k}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lt_params">Type Parameters <span class="field-hint">optional</span></label>
        <input class="input-ctrl mono" id="insp_lt_params" value="${escapeHtml(node.typeParams || '')}" placeholder="(α : Type)" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lt_body">Constructors / Fields / RHS</label>
        <textarea class="textarea-ctrl mono" id="insp_lt_body" rows="5">${escapeHtml(node.body || '')}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lt_deriving">Deriving Clauses</label>
        <input class="input-ctrl mono" id="insp_lt_deriving" value="${escapeHtml(node.derivingList || '')}" placeholder="Repr, BEq, DecidableEq" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lt_doc">Doc Comment</label>
        <input class="input-ctrl" id="insp_lt_doc" value="${escapeHtml(node.docComment || '')}" />
      </div>
    `;
  } else if (node.kind === 'lean_def') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_ld_declKind">Definition Kind</label>
        <select class="select-ctrl mono" id="insp_ld_declKind">
          ${(['def', 'partial_def', 'noncomputable_def', 'instance', 'opaque'] as LeanDefDeclKind[])
            .map((k) => `<option value="${k}"${node.declKind === k ? ' selected' : ''}>${k.replace('_', ' ')}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ld_params">Parameters <span class="field-hint">(x : Nat)</span></label>
        <input class="input-ctrl mono" id="insp_ld_params" value="${escapeHtml(node.params || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ld_ret">Return Type</label>
        <input class="input-ctrl mono" id="insp_ld_ret" value="${escapeHtml(node.returnType || 'Nat')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ld_attr">Attributes <span class="field-hint">e.g. @[simp]</span></label>
        <input class="input-ctrl mono" id="insp_ld_attr" value="${escapeHtml(node.attributes || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ld_body">Lean 4 Body</label>
        <textarea class="textarea-ctrl mono" id="insp_ld_body" rows="4">${escapeHtml(node.body || '')}</textarea>
        <div class="insp-math-preview-box">
          <div class="insp-math-preview-hdr">
            <span>∑ Live Math Definition</span>
            <button type="button" class="proof-copy-tex-btn" id="inspMathCopyTexBtn" data-copy-tex="${escapeHtml(renderLatex(`${node.name}${node.params ? ` ${node.params}` : ''} := ${node.body || '0'}`))}">TeX</button>
          </div>
          <div id="inspMathPreview">${renderResponsiveMathHtml(`${node.name}${node.params ? ` ${node.params}` : ''} := ${node.body || '0'}`, { display: 'block' })}</div>
          ${renderCompactSymbolStrip('insp_ld_body', 14)}
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ld_appExpr">App Runtime Expr <span class="field-hint">callable from UI &amp; Actions</span></label>
        <input class="input-ctrl mono" id="insp_ld_appExpr" value="${escapeHtml(node.appExpr || '')}" placeholder="auto-derived if blank" />
      </div>
    `;
  } else if (node.kind === 'lean_theorem') {
    const thmMathExpr = node.params ? `∀ ${node.params}, ${node.statement || 'True'}` : node.statement || 'True';
    fieldsHtml += `
      <button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn" style="width:100%;margin-bottom:8px">ƒ Open Visual Tactic Proof Builder</button>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_declKind">Proof Declaration</label>
        <select class="select-ctrl mono" id="insp_lthm_declKind">
          ${(['theorem', 'lemma', 'example', 'axiom'] as LeanTheoremDeclKind[])
            .map((k) => `<option value="${k}"${node.declKind === k ? ' selected' : ''}>${k}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_params">Binders / Hypotheses</label>
        <input class="input-ctrl mono" id="insp_lthm_params" value="${escapeHtml(node.params || '')}" placeholder="(n : Nat) (h : n ≤ 10)" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_stmt">Proposition Statement (Prop)</label>
        <textarea class="textarea-ctrl mono" id="insp_lthm_stmt" rows="3">${escapeHtml(node.statement || '')}</textarea>
        <div class="insp-math-preview-box">
          <div class="insp-math-preview-hdr">
            <span>∑ Live Math Theorem</span>
            <button type="button" class="proof-copy-tex-btn" id="inspMathCopyTexBtn" data-copy-tex="${escapeHtml(renderLatex(thmMathExpr))}">TeX</button>
          </div>
          <div id="inspMathPreview">${renderResponsiveMathHtml(thmMathExpr, { display: 'block' })}</div>
          ${renderCompactSymbolStrip('insp_lthm_stmt', 14)}
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_mode">Proof Mode</label>
        <select class="select-ctrl" id="insp_lthm_mode">
          <option value="tactic"${node.proofMode === 'tactic' ? ' selected' : ''}>Tactic Proof (by ...)</option>
          <option value="term"${node.proofMode === 'term' ? ' selected' : ''}>Term Proof (:= ...)</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_tactics">Tactic Script / Proof Term</label>
        <textarea class="textarea-ctrl mono" id="insp_lthm_tactics" rows="5">${escapeHtml(node.tactics || '')}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_imports">Custom Lake Imports <span class="field-hint">comma-separated, Lake mode</span></label>
        <input class="input-ctrl mono" id="insp_lthm_imports" value="${escapeHtml((node.customImports || []).join(', '))}" placeholder="e.g. Core.SharedDefs" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_lthm_desc">Description</label>
        <input class="input-ctrl" id="insp_lthm_desc" value="${escapeHtml(node.description || '')}" />
      </div>
    `;
  } else if (node.kind === 'lean_tactic') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_ltac_declKind">Macro / Syntax Kind</label>
        <select class="select-ctrl mono" id="insp_ltac_declKind">
          ${(['macro', 'syntax', 'notation', 'simp_attr'] as LeanTacticDeclKind[])
            .map((k) => `<option value="${k}"${node.declKind === k ? ' selected' : ''}>${k}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ltac_pat">Syntax / Pattern</label>
        <input class="input-ctrl mono" id="insp_ltac_pat" value="${escapeHtml(node.pattern || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_ltac_exp">Expansion</label>
        <textarea class="textarea-ctrl mono" id="insp_ltac_exp" rows="3">${escapeHtml(node.expansion || '')}</textarea>
      </div>
    `;
  } else if (node.kind === 'domain_entity') {
    const fieldsText = (node.fields || [])
      .map((f) => `${f.name}:${f.type}${f.primaryKey ? ':pk' : ''}${f.required ? ':req' : ''}${f.unique ? ':uniq' : ''}`)
      .join('\n');
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} sub-program nodes</span> • <span>${(node.fields || []).length} inline fields</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Domain Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertDiSubBtn" title="Convert fields & methods into visual DomainField/ServiceMethod nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_dom_kind">Domain Kind</label>
        <select class="select-ctrl mono" id="insp_dom_kind">
          ${(['entity', 'aggregate', 'value_object', 'dto'] as DomainEntityKind[])
            .map((k) => `<option value="${k}"${node.entityKind === k ? ' selected' : ''}>${k}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_dom_ns">Namespace</label>
        <input class="input-ctrl mono" id="insp_dom_ns" value="${escapeHtml(node.namespace || 'App.Domain')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_dom_table">Default Table Name</label>
        <input class="input-ctrl mono" id="insp_dom_table" value="${escapeHtml(node.tableName || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_dom_fields">Fields <span class="field-hint">name:Type[:pk][:req][:uniq]</span></label>
        <textarea class="textarea-ctrl mono" id="insp_dom_fields" rows="5">${escapeHtml(fieldsText)}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_dom_invs">Domain Invariants <span class="field-hint">1 per line</span></label>
        <textarea class="textarea-ctrl mono" id="insp_dom_invs" rows="2">${escapeHtml((node.invariants || []).join('\n'))}</textarea>
      </div>
    `;
  } else if (node.kind === 'domain_field') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_df_name">Field Name</label><input class="input-ctrl mono" id="insp_df_name" value="${escapeHtml(node.fieldName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_df_type">Lean Type</label><select class="select-ctrl mono" id="insp_df_type">${(['Nat', 'Int', 'String', 'Bool'] as const).map((t) => `<option value="${t}"${node.fieldType === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_df_col">SQL Column</label><input class="input-ctrl mono" id="insp_df_col" value="${escapeHtml(node.columnName || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_df_def">Default Value</label><input class="input-ctrl mono" id="insp_df_def" value="${escapeHtml(node.defaultValue || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_df_val">Validation Invariant Expr</label><input class="input-ctrl mono" id="insp_df_val" value="${escapeHtml(node.validationExpr || '')}" placeholder="e.g. totalCents >= 0" /></div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_df_pk"${node.primaryKey ? ' checked' : ''} /> Primary Key</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_df_req"${node.required ? ' checked' : ''} /> Required</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_df_uniq"${node.unique ? ' checked' : ''} /> Unique</label>
      </div>
    `;
  } else if (node.kind === 'db_mapping') {
    const colsText = (node.columns || [])
      .map((c) => `${c.property}|${c.column}|${c.sqlType}${c.primaryKey ? '|pk' : ''}${c.indexed ? '|idx' : ''}`)
      .join('\n');
    const relsText = (node.relations || [])
      .map((r) => `${r.name}|${r.kind}|${r.targetEntity}|${r.foreignKey}`)
      .join('\n');
    const entMatch = getNodesByKind(state.nodes, 'domain_entity').find((e) => e.name === node.entityName) ?? null;
    const ddlPreview = generateSqlDdl(node, entMatch);
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} DB column nodes</span> • <span>${(node.columns || []).length} inline cols</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit ORM Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertDiSubBtn" title="Convert columns & relations into visual DbColumn nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_db_dialect">ORM / SQL Dialect</label>
        <select class="select-ctrl mono" id="insp_db_dialect">
          ${(['postgres', 'sqlite', 'sqlserver', 'ef_core', 'prisma', 'diesel'] as DbDialect[])
            .map((d) => `<option value="${d}"${node.dialect === d ? ' selected' : ''}>${d}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_db_table">Table Name</label>
        <input class="input-ctrl mono" id="insp_db_table" value="${escapeHtml(node.tableName)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_db_entity">Mapped Domain Entity</label>
        <input class="input-ctrl mono" id="insp_db_entity" value="${escapeHtml(node.entityName)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_db_pk">Primary Key</label>
        <input class="input-ctrl mono" id="insp_db_pk" value="${escapeHtml(node.primaryKey)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_db_cols">Columns <span class="field-hint">prop|col|sqlType[|pk][|idx]</span></label>
        <textarea class="textarea-ctrl mono" id="insp_db_cols" rows="4">${escapeHtml(colsText)}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_db_rels">Relations <span class="field-hint">name|kind|targetEntity|fkCol</span></label>
        <textarea class="textarea-ctrl mono" id="insp_db_rels" rows="2">${escapeHtml(relsText)}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label">Generated SQL DDL</label>
        <pre class="mono" style="font-size:10px;padding:6px;border-radius:6px;background:var(--bg-950);border:1px solid var(--border);overflow:auto;max-height:130px;white-space:pre-wrap">${escapeHtml(ddlPreview)}</pre>
      </div>
    `;
  } else if (node.kind === 'db_column') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dbc_prop">Entity Property</label><input class="input-ctrl mono" id="insp_dbc_prop" value="${escapeHtml(node.property)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dbc_col">SQL Column</label><input class="input-ctrl mono" id="insp_dbc_col" value="${escapeHtml(node.column)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dbc_type">SQL Type</label><input class="input-ctrl mono" id="insp_dbc_type" value="${escapeHtml(node.sqlType)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dbc_target">FK Target Entity</label><input class="input-ctrl mono" id="insp_dbc_target" value="${escapeHtml(node.targetEntity || '')}" placeholder="e.g. Customer" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_dbc_pk"${node.primaryKey ? ' checked' : ''} /> PK</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_dbc_ai"${node.autoIncrement ? ' checked' : ''} /> AutoInc</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_dbc_idx"${node.indexed ? ' checked' : ''} /> Indexed</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_dbc_null"${node.nullable ? ' checked' : ''} /> Nullable</label>
      </div>
    `;
  } else if (node.kind === 'service_contract') {
    const methodsText = (node.methods || [])
      .map((m) => `${m.name}|${(m.params || []).map((p) => `${p.name}:${p.type}`).join(',')}|${m.returnType}|${m.isAsync ? 'async' : 'sync'}`)
      .join('\n');
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} method nodes</span> • <span>${(node.methods || []).length} inline signatures</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Contract Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertDiSubBtn" title="Convert method signatures into visual ServiceMethod nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_sc_iface">Interface / Contract Name</label>
        <input class="input-ctrl mono" id="insp_sc_iface" value="${escapeHtml(node.interfaceName)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_sc_ns">Namespace</label>
        <input class="input-ctrl mono" id="insp_sc_ns" value="${escapeHtml(node.namespace || 'App.Contracts')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_sc_methods">Methods <span class="field-hint">name|p:Type,...|Return|async</span></label>
        <textarea class="textarea-ctrl mono" id="insp_sc_methods" rows="4">${escapeHtml(methodsText)}</textarea>
      </div>
    `;
  } else if (node.kind === 'service_class') {
    const methodsText = (node.methods || [])
      .map((m) => `${m.name}|${m.returnType}|${m.bodyExpr}`)
      .join('\n');
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} sub-program nodes</span> • <span>${(node.methods || []).length} inline methods</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Service Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertDiSubBtn" title="Convert service methods into visual ServiceMethod nodes with LogicGraph ƒ">⇄ To Nodes</button>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_svc_cls">Class Name</label>
        <input class="input-ctrl mono" id="insp_svc_cls" value="${escapeHtml(node.className)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_svc_life">DI Lifetime</label>
        <select class="select-ctrl mono" id="insp_svc_life">
          ${(['singleton', 'scoped', 'transient'] as ServiceLifetime[])
            .map((l) => `<option value="${l}"${node.lifetime === l ? ' selected' : ''}>${l}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_svc_impl">Implements Contract</label>
        <input class="input-ctrl mono" id="insp_svc_impl" value="${escapeHtml(node.implementsContract || '')}" placeholder="e.g. IOrderService" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_svc_deps">Constructor Dependencies <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl mono" id="insp_svc_deps" value="${escapeHtml((node.constructorDeps || []).join(', '))}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_svc_methods">Methods <span class="field-hint">name|Return|expr</span></label>
        <textarea class="textarea-ctrl mono" id="insp_svc_methods" rows="3">${escapeHtml(methodsText)}</textarea>
      </div>
    `;
  } else if (node.kind === 'service_method') {
    fieldsHtml += `
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn" style="width:100%;margin-bottom:8px">ƒ Open Visual Logic Node Editor</button>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sm_name">Method Name</label><input class="input-ctrl mono" id="insp_sm_name" value="${escapeHtml(node.methodName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sm_ret">Return Type</label><select class="select-ctrl mono" id="insp_sm_ret">${(['Nat', 'Int', 'String', 'Bool', 'List'] as const).map((t) => `<option value="${t}"${node.returnType === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_sm_params">Parameters <span class="field-hint">e.g. amount : Nat, tax : Nat</span></label><input class="input-ctrl mono" id="insp_sm_params" value="${escapeHtml(node.params || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_sm_body">Body Expression</label><textarea class="textarea-ctrl mono" id="insp_sm_body" rows="3">${escapeHtml(node.bodyExpr || '')}</textarea></div>
      <div class="field-group"><label class="field-label" for="insp_sm_post">Postcondition (Contract)</label><input class="input-ctrl mono" id="insp_sm_post" value="${escapeHtml(node.postcondition || '')}" /></div>
      <label class="checkbox-label"><input type="checkbox" id="insp_sm_async"${node.isAsync ? ' checked' : ''} /> Async Method</label>
    `;
  } else if (node.kind === 'di_container') {
    const diRep = resolveDiContainerGraph({ nodes: state.nodes, edges: state.edges });
    const regsText = (node.registrations || [])
      .map((r) => `${r.token}|${r.implementation}|${r.lifetime}${r.isMock ? '|mock' : ''}`)
      .join('\n');
    const healthy = diRep.cycles.length === 0 && diRep.missingContracts.length === 0 && diRep.captiveDeps.length === 0;
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} sub-program nodes</span> • <span>${diRep.totalDiModules} DI modules</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit IoC Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertDiSubBtn" title="Convert registrations into visual DiBinding nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group">
        <div class="inspector-node-banner" style="border-color:${healthy ? '#10b981' : '#ef4444'};font-size:10.5px">
          <span>${healthy ? '✓ IoC Graph Verified' : '✗ DI Diagnostics Found'} · ${diRep.bindings.length} bindings · ${diRep.activeMockCount} active mock(s)</span>
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_di_env">Active Environment</label>
        <select class="select-ctrl mono" id="insp_di_env">
          ${(['production', 'staging', 'test'] as DiEnvironment[])
            .map((envOpt) => `<option value="${envOpt}"${node.environment === envOpt ? ' selected' : ''}>${envOpt}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group" style="display:flex;gap:10px;flex-wrap:wrap">
        <label class="dbg-check-inline"><input type="checkbox" id="insp_di_cyc" ${node.strictCircularCheck ? 'checked' : ''} /> <span>Strict Circular (DI001)</span></label>
        <label class="dbg-check-inline"><input type="checkbox" id="insp_di_cap" ${node.strictCaptiveCheck ? 'checked' : ''} /> <span>Strict Captive (DI003)</span></label>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_di_regs">Registrations <span class="field-hint">Token|Impl|lifetime[|mock]</span></label>
        <textarea class="textarea-ctrl mono" id="insp_di_regs" rows="5">${escapeHtml(regsText)}</textarea>
      </div>
    `;
  } else if (node.kind === 'di_binding') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dib_tok">Contract Token</label><input class="input-ctrl mono" id="insp_dib_tok" value="${escapeHtml(node.token)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dib_impl">Implementation</label><input class="input-ctrl mono" id="insp_dib_impl" value="${escapeHtml(node.implementation)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dib_life">Lifetime</label><select class="select-ctrl mono" id="insp_dib_life">${(['singleton', 'scoped', 'transient'] as ServiceLifetime[]).map((l) => `<option value="${l}"${node.lifetime === l ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_dib_fac">Factory Expr</label><input class="input-ctrl mono" id="insp_dib_fac" value="${escapeHtml(node.factoryExpr || '')}" /></div>
      </div>
      <label class="checkbox-label"><input type="checkbox" id="insp_dib_mock"${node.isMock ? ' checked' : ''} /> Register as Mock Override</label>
    `;
  } else if (node.kind === 'di_module') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} nodes</span> • <span>${node.subGraph?.edges.length ?? 0} wires</span></div>
      <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="width:100%;margin-bottom:8px">↗ Edit Reusable DI Module Sub-Program</button>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dim_name">Module Name</label><input class="input-ctrl mono" id="insp_dim_name" value="${escapeHtml(node.moduleName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dim_ns">Namespace</label><input class="input-ctrl mono" id="insp_dim_ns" value="${escapeHtml(node.namespace || 'App.Modules')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dim_toks">Exported Tokens <span class="field-hint">comma-separated</span></label><input class="input-ctrl mono" id="insp_dim_toks" value="${escapeHtml((node.exportedTokens || []).join(', '))}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dim_desc">Description</label><input class="input-ctrl" id="insp_dim_desc" value="${escapeHtml(node.description || '')}" /></div>
    `;
  } else if (node.kind === 'mock_service') {
    const stubsText = (node.stubs || [])
      .map((s) => `${s.method}|${s.returnExpr}${s.assertMinCalls ? `|${s.assertMinCalls}` : ''}`)
      .join('\n');
    const presetsBtns = (node.presets || [])
      .map(
        (p) =>
          `<button type="button" class="btn btn-sm${p.id === node.activePresetId ? ' btn-primary' : ''}" data-insp-mock-preset="${escapeHtml(p.id)}">${escapeHtml(p.name)}</button>`
      )
      .join('');
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} stub nodes</span> • <span>${(node.stubs || []).length} inline stubs</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Mock Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertDiSubBtn" title="Convert stub rules into visual MockStub nodes with LogicGraph ƒ">⇄ To Nodes</button>
      </div>
      <div class="field-group">
        <label class="dbg-check-inline"><input type="checkbox" id="insp_mk_enabled" ${node.enabled ? 'checked' : ''} /> <span><strong>Enable Mock Override in IoC Container</strong></span></label>
      </div>
      ${presetsBtns ? `<div class="field-group"><label class="field-label">Quick Mock Presets</label><div style="display:flex;gap:4px;flex-wrap:wrap">${presetsBtns}</div></div>` : ''}
      <div class="field-group">
        <label class="field-label" for="insp_mk_contract">Target Contract</label>
        <input class="input-ctrl mono" id="insp_mk_contract" value="${escapeHtml(node.targetContract)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_mk_mode">Mock Mode</label>
        <select class="select-ctrl mono" id="insp_mk_mode">
          ${(['stub', 'fake', 'spy', 'fault'] as MockMode[])
            .map((m) => `<option value="${m}"${node.mockMode === m ? ' selected' : ''}>${m}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_mk_err">Fault Error Message</label>
        <input class="input-ctrl mono" id="insp_mk_err" value="${escapeHtml(node.errorMessage || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_mk_stubs">Method Stubs <span class="field-hint">method|returnExpr[|minCalls]</span></label>
        <textarea class="textarea-ctrl mono" id="insp_mk_stubs" rows="3">${escapeHtml(stubsText)}</textarea>
      </div>
    `;
  } else if (node.kind === 'mock_stub') {
    fieldsHtml += `
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn" style="width:100%;margin-bottom:8px">ƒ Open Visual Logic Node Editor</button>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ms_method">Target Method</label><input class="input-ctrl mono" id="insp_ms_method" value="${escapeHtml(node.method)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ms_calls">Assert Min Calls</label><input class="input-ctrl mono" id="insp_ms_calls" type="number" min="0" value="${node.assertMinCalls ?? 0}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ms_ret">Return Expression</label><textarea class="textarea-ctrl mono" id="insp_ms_ret" rows="3">${escapeHtml(node.returnExpr || '')}</textarea></div>
      <div class="field-group"><label class="field-label" for="insp_ms_err">Optional Fault Error</label><input class="input-ctrl mono" id="insp_ms_err" value="${escapeHtml(node.errorMessage || '')}" /></div>
    `;
  } else if (node.kind === 'state_machine') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_fsm_states">States <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl mono" id="insp_fsm_states" value="${escapeHtml((node.states || []).join(', '))}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_fsm_init">Initial State</label>
        <input class="input-ctrl mono" id="insp_fsm_init" value="${escapeHtml(node.initialState || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_fsm_trans">Transitions <span class="field-hint">From -> Event -> To per line</span></label>
        <textarea class="textarea-ctrl mono" id="insp_fsm_trans" rows="4">${escapeHtml((node.transitions || []).map((t) => `${t.from} -> ${t.event} -> ${t.to}`).join('\n'))}</textarea>
      </div>
    `;
  } else if (node.kind === 'validator') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_val_rules">Rules <span class="field-hint">Label | expr | Error message per line</span></label>
        <textarea class="textarea-ctrl mono" id="insp_val_rules" rows="5">${escapeHtml((node.rules || []).map((r) => `${r.label} | ${r.expr} | ${r.message}`).join('\n'))}</textarea>
      </div>
    `;
  } else if (node.kind === 'tpl_prop') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tplp_name">Prop Identifier <span class="field-hint">{tpl:${escapeHtml(node.propName)}}</span></label>
        <input class="input-ctrl mono" id="insp_tplp_name" value="${escapeHtml(node.propName || '')}" />
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tplp_type">Lean Prop Type</label>
          <select class="select-ctrl mono" id="insp_tplp_type">
            ${(['String', 'Nat', 'Bool', 'Color'] as TemplatePropType[])
              .map((t) => `<option value="${t}"${node.propType === t ? ' selected' : ''}>${t}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tplp_mode">Binding Mode</label>
          <select class="select-ctrl mono" id="insp_tplp_mode">
            <option value="oneWay"${(node.mode || 'oneWay') === 'oneWay' ? ' selected' : ''}>oneWay</option>
            <option value="twoWay"${node.mode === 'twoWay' ? ' selected' : ''}>twoWay ⇄</option>
          </select>
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplp_def">Default Value</label>
        <input class="input-ctrl mono" id="insp_tplp_def" value="${escapeHtml(node.defaultValue ?? '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplp_sample">Live Preview Sample Value <span class="field-hint">WYSIWYG test</span></label>
        <input class="input-ctrl mono" id="insp_tplp_sample" value="${escapeHtml(node.sampleValue ?? node.defaultValue ?? '')}" />
      </div>
    `;
  } else if (node.kind === 'tpl_resource') {
    const bundle = getActiveContextResourceBundle(state);
    const tokenKeys = (bundle?.tokens || []).map((t) => t.key);
    const entryKeys = (bundle?.entries || []).map((e) => e.key);
    const allKeys = Array.from(new Set([...tokenKeys, ...entryKeys]));
    const resolvedVal = resolveResourceToken(bundle, node.resourceKey, {
      locale: state.previewLocale || 'en',
      darkMode: Boolean(state.controlTemplatePreview.simDark)
    });
    const isColor = Boolean(resolvedVal && /^#[0-9a-f]{3,8}$/i.test(resolvedVal));
    fieldsHtml += `
      ${
        resolvedVal
          ? `<div class="proof-design-row" style="cursor:default">
              ${isColor ? `<span class="proof-swatch" style="background:${escapeHtml(resolvedVal)};width:26px;height:26px"></span>` : `<span class="proof-swatch">Res</span>`}
              <div class="proof-design-info">
                <div class="proof-design-name">{res:${escapeHtml(node.resourceKey)}}</div>
                <div class="proof-row-meta mono">${escapeHtml(resolvedVal)}</div>
              </div>
              <span class="proof-badge ok">✓ Resolved</span>
            </div>`
          : `<div class="proof-design-row" style="cursor:default">
              <div class="proof-design-info">
                <div class="proof-design-name">{res:${escapeHtml(node.resourceKey)}}</div>
                <div class="proof-row-meta">${bundle ? `Not found in ${escapeHtml(bundle.name)}` : 'No parent ResourceBundle wired'}</div>
              </div>
              <span class="proof-badge ${bundle ? 'err' : 'ok'}">${bundle ? '⚠ TPL002' : 'Fallback'}</span>
            </div>`
      }
      ${
        allKeys.length
          ? `<div class="field-group">
              <label class="field-label" for="insp_tplr_pick">Pick from ${escapeHtml(bundle?.name || 'Resources')}</label>
              <select class="select-ctrl mono" id="insp_tplr_pick">
                <option value="">-- Choose Token / i18n Key --</option>
                ${allKeys
                  .map((k) => `<option value="${escapeHtml(k)}"${node.resourceKey === k ? ' selected' : ''}>${escapeHtml(k)}</option>`)
                  .join('')}
              </select>
            </div>`
          : ''
      }
      <div class="field-group">
        <label class="field-label" for="insp_tplr_key">Resource Key <span class="field-hint">{res:key}</span></label>
        <input class="input-ctrl mono" id="insp_tplr_key" value="${escapeHtml(node.resourceKey || '')}" />
      </div>
    `;
  } else if (node.kind === 'tpl_part') {
    const propNodes = getNodesByKind(state.nodes, 'tpl_prop');
    const resNodes = getNodesByKind(state.nodes, 'tpl_resource');
    const bundle = getActiveContextResourceBundle(state);
    const resKeys = Array.from(
      new Set([
        ...resNodes.map((r) => r.resourceKey),
        ...(bundle?.tokens || []).map((t) => t.key)
      ])
    ).slice(0, 8);
    const hexOrFallback = (v: string | undefined, fb: string) => (v && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : fb);
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tplpt_kind">Visual Part Kind</label>
        <select class="select-ctrl mono" id="insp_tplpt_kind">
          ${(
            ['text', 'badge', 'button', 'progress', 'icon', 'content_presenter', 'divider', 'border', 'row', 'stack'] as ControlTemplatePartKind[]
          )
            .map((k) => `<option value="${k}"${node.partKind === k ? ' selected' : ''}>${k}</option>`)
            .join('')}
        </select>
      </div>
      ${
        node.partKind !== 'divider' && node.partKind !== 'content_presenter'
          ? `<div class="field-group">
              <label class="field-label" for="insp_tplpt_text">Text / Content <span class="field-hint">{tpl:...} or {res:...}</span></label>
              <input class="input-ctrl mono" id="insp_tplpt_text" value="${escapeHtml(node.text || '')}" placeholder="{tpl:title}" />
            </div>`
          : ''
      }
      ${
        node.partKind === 'progress'
          ? `<div class="field-group">
              <label class="field-label" for="insp_tplpt_val">Progress Value (0–100 or {tpl:...})</label>
              <input class="input-ctrl mono" id="insp_tplpt_val" value="${escapeHtml(node.valueExpr || '72')}" />
            </div>`
          : ''
      }
      ${
        node.partKind === 'button'
          ? `<div class="field-group">
              <label class="field-label" for="insp_tplpt_evt">Event Port Name <span class="field-hint">e.g. onClick, onConfirm</span></label>
              <input class="input-ctrl mono" id="insp_tplpt_evt" value="${escapeHtml(node.eventName || 'onClick')}" placeholder="onClick" />
            </div>`
          : ''
      }
      <div class="field-group">
        <label class="field-label" for="insp_tplpt_bg">Background Brush</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplpt_bg" value="${escapeHtml(node.bg || '')}" placeholder="{res:surfaceBg} or #hex" style="flex:1" />
          <input type="color" id="insp_tplpt_bg_pick" value="${hexOrFallback(node.bg, '#1e293b')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" title="Pick literal color" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplpt_fg">Foreground Brush</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplpt_fg" value="${escapeHtml(node.fg || '')}" placeholder="{res:surfaceFg} or #hex" style="flex:1" />
          <input type="color" id="insp_tplpt_fg_pick" value="${hexOrFallback(node.fg, '#f8fafc')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" title="Pick literal color" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplpt_border">Border Brush</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplpt_border" value="${escapeHtml(node.border || '')}" placeholder="{res:brandAccent} or #hex" style="flex:1" />
          <input type="color" id="insp_tplpt_border_pick" value="${hexOrFallback(node.border, '#3b82f6')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" title="Pick literal color" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tplpt_fs">Font Size</label>
          <input class="input-ctrl mono" id="insp_tplpt_fs" value="${escapeHtml(node.fontSize || '')}" placeholder="14px" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tplpt_rad">Radius</label>
          <input class="input-ctrl mono" id="insp_tplpt_rad" value="${escapeHtml(node.radius || '')}" placeholder="8px" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tplpt_pad">Padding</label>
          <input class="input-ctrl mono" id="insp_tplpt_pad" value="${escapeHtml(node.padding || '')}" placeholder="6px 10px" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tplpt_vis">Visible Prop</label>
          <select class="select-ctrl mono" id="insp_tplpt_vis">
            <option value="">Always visible</option>
            ${propNodes
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.propName)}"${node.visibleProp === p.propName ? ' selected' : ''}>${escapeHtml(p.propName)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
      ${
        propNodes.length || resKeys.length
          ? `<div class="field-group">
              <label class="field-label">One-Click Canvas Wiring <span class="field-hint">creates real wires</span></label>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                ${
                  node.partKind !== 'divider' && node.partKind !== 'content_presenter' && node.partKind !== 'progress'
                    ? propNodes
                        .slice(0, 6)
                        .map(
                          (p) =>
                            `<button type="button" class="btn btn-sm" data-tpl-wire-prop="${escapeHtml(p.id)}" data-tpl-wire-port="text" title="Wire {tpl:${escapeHtml(p.propName)}} → text">→ text:{tpl:${escapeHtml(p.propName)}}</button>`
                        )
                        .join('')
                    : ''
                }
                ${resKeys
                  .slice(0, 4)
                  .map(
                    (k) =>
                      `<button type="button" class="btn btn-sm" data-tpl-wire-res="${escapeHtml(k)}" data-tpl-wire-port="bg" title="Wire {res:${escapeHtml(k)}} → bg">→ bg:${escapeHtml(k)}</button>`
                  )
                  .join('')}
                ${resKeys
                  .slice(0, 4)
                  .map(
                    (k) =>
                      `<button type="button" class="btn btn-sm" data-tpl-wire-res="${escapeHtml(k)}" data-tpl-wire-port="fg" title="Wire {res:${escapeHtml(k)}} → fg">→ fg:${escapeHtml(k)}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
    `;
  } else if (node.kind === 'tpl_trigger') {
    const hexOrFallback = (v: string | undefined, fb: string) => (v && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : fb);
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tplt_state">Visual State Selector</label>
        <select class="select-ctrl mono" id="insp_tplt_state">
          ${(['hover', 'active', 'disabled', 'checked'] as const)
            .map((s) => `<option value="${s}"${node.triggerState === s ? ' selected' : ''}>:${s}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplt_opacity">Opacity (0.0 – 1.0, optional)</label>
        <input class="input-ctrl mono" id="insp_tplt_opacity" type="number" step="0.05" min="0" max="1" value="${node.opacity ?? ''}" placeholder="e.g. 0.5" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplt_bg">Override Background</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplt_bg" value="${escapeHtml(node.bg || '')}" placeholder="{res:brandAccent} or #hex" style="flex:1" />
          <input type="color" id="insp_tplt_bg_pick" value="${hexOrFallback(node.bg, '#1e293b')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplt_fg">Override Foreground</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplt_fg" value="${escapeHtml(node.fg || '')}" placeholder="{res:surfaceFg} or #hex" style="flex:1" />
          <input type="color" id="insp_tplt_fg_pick" value="${hexOrFallback(node.fg, '#f8fafc')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplt_border">Override Border</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplt_border" value="${escapeHtml(node.border || '')}" placeholder="{res:brandAccent} or #hex" style="flex:1" />
          <input type="color" id="insp_tplt_border_pick" value="${hexOrFallback(node.border, '#3b82f6')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" />
        </div>
      </div>
    `;
  } else if (node.kind === 'tpl_root') {
    const rc: ControlTemplateRootContainer = node.rootContainer || 'border';
    const resNodes = getNodesByKind(state.nodes, 'tpl_resource');
    const bundle = getActiveContextResourceBundle(state);
    const resKeys = Array.from(
      new Set([
        ...resNodes.map((r) => r.resourceKey),
        ...(bundle?.tokens || []).map((t) => t.key)
      ])
    ).slice(0, 6);
    const hexOrFb = (v: string | undefined, fb: string) => (v && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : fb);
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tplrt_name">Template Name</label>
        <input class="input-ctrl mono" id="insp_tplrt_name" value="${escapeHtml(node.templateName || '')}" />
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tplrt_target">Control Role</label>
          <select class="select-ctrl" id="insp_tplrt_target">
            ${(['card', 'button', 'stat', 'badge', 'banner', 'custom'] as const)
              .map((k) => `<option value="${k}"${node.targetKind === k ? ' selected' : ''}>${k}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tplrt_container">Root Container</label>
          <select class="select-ctrl mono" id="insp_tplrt_container">
            ${CONTROL_TEMPLATE_ROOT_CONTAINERS.map(
              (c) => `<option value="${c.id}"${rc === c.id ? ' selected' : ''}>${escapeHtml(c.label)}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tplrt_gap">Gap (px)</label>
          <input class="input-ctrl mono" id="insp_tplrt_gap" type="number" min="0" max="48" value="${node.rootGapPx ?? 6}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tplrt_align">Cross Align</label>
          <select class="select-ctrl mono" id="insp_tplrt_align">
            ${(['stretch', 'start', 'center', 'end'] as ControlTemplateRootAlign[])
              .map((a) => `<option value="${a}"${(node.rootAlign || 'stretch') === a ? ' selected' : ''}>${a}</option>`)
              .join('')}
          </select>
        </div>
      </div>
      ${
        rc === 'grid'
          ? `<div class="field-group">
              <label class="field-label" for="insp_tplrt_cols">Grid Columns (1–6)</label>
              <input class="input-ctrl mono" id="insp_tplrt_cols" type="number" min="1" max="6" value="${node.rootColumns ?? 2}" />
            </div>`
          : ''
      }
      ${
        rc === 'scroll'
          ? `<div class="field-group">
              <label class="field-label" for="insp_tplrt_maxh">Scroll Max Height (px, ≥ 80)</label>
              <input class="input-ctrl mono" id="insp_tplrt_maxh" type="number" min="80" max="1200" value="${node.rootMaxHeightPx ?? 240}" />
            </div>`
          : ''
      }
      <div class="field-group">
        <label class="field-label" for="insp_tplrt_bg">Root Background</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplrt_bg" value="${escapeHtml(node.rootBg || '')}" placeholder="{res:surfaceBg} or #hex" style="flex:1" />
          <input type="color" id="insp_tplrt_bg_pick" value="${hexOrFb(node.rootBg, '#1e293b')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplrt_fg">Root Foreground</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplrt_fg" value="${escapeHtml(node.rootFg || '')}" placeholder="{res:surfaceFg} or #hex" style="flex:1" />
          <input type="color" id="insp_tplrt_fg_pick" value="${hexOrFb(node.rootFg, '#f8fafc')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" />
        </div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplrt_border">Root Border</label>
        <div class="schema-row">
          <input class="input-ctrl mono" id="insp_tplrt_border" value="${escapeHtml(node.rootBorder || '')}" placeholder="{res:brandAccent} or #hex" style="flex:1" />
          <input type="color" id="insp_tplrt_border_pick" value="${hexOrFb(node.rootBorder, '#3b82f6')}" style="width:32px;height:28px;padding:1px;border:1px solid var(--border);border-radius:4px;background:none" />
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tplrt_rad">Root Radius</label>
          <input class="input-ctrl mono" id="insp_tplrt_rad" value="${escapeHtml(node.rootRadius || '')}" placeholder="{res:cardRadius}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tplrt_pad">Root Padding</label>
          <input class="input-ctrl mono" id="insp_tplrt_pad" value="${escapeHtml(node.rootPadding || '')}" placeholder="12px" />
        </div>
      </div>
      ${
        resKeys.length
          ? `<div class="field-group">
              <label class="field-label">Wire Root Brushes <span class="field-hint">canvas wires</span></label>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                ${resKeys
                  .slice(0, 4)
                  .map(
                    (k) =>
                      `<button type="button" class="btn btn-sm" data-tplrt-wire-res="${escapeHtml(k)}" data-tplrt-wire-port="bg">→ bg:${escapeHtml(k)}</button>`
                  )
                  .join('')}
                ${resKeys
                  .slice(0, 3)
                  .map(
                    (k) =>
                      `<button type="button" class="btn btn-sm" data-tplrt-wire-res="${escapeHtml(k)}" data-tplrt-wire-port="border">→ border:${escapeHtml(k)}</button>`
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
      <div class="field-group">
        <label class="field-label" for="insp_tplrt_events">Custom Event Ports <span class="field-hint">comma-separated, e.g. onConfirm, onDismiss</span></label>
        <input class="input-ctrl mono" id="insp_tplrt_events" value="${escapeHtml((node.events || []).join(', '))}" placeholder="onConfirm, onDismiss" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tplrt_desc">Description</label>
        <textarea class="textarea-ctrl" id="insp_tplrt_desc" rows="2">${escapeHtml(node.description || '')}</textarea>
      </div>
      <div class="multi-ops-grid">
        <button type="button" class="btn btn-sm btn-emerald" id="inspTplProveBtn">λ Prove Template</button>
        <button type="button" class="btn btn-sm btn-primary" id="inspTplApplyBtn">✓ Apply &amp; Back</button>
      </div>
    `;
  } else if (node.kind === 'control_template') {
    const propsHtml = (node.props || [])
      .map(
        (p, i) => `
        <div class="schema-row">
          <input class="input-ctrl mono" data-tpl-prop-name="${i}" value="${escapeHtml(p.name)}" placeholder="prop" />
          <select class="select-ctrl mono" data-tpl-prop-type="${i}">
            ${(['String', 'Nat', 'Bool', 'Color'] as TemplatePropType[]).map((t) => `<option value="${t}"${p.propType === t ? ' selected' : ''}>${t}</option>`).join('')}
          </select>
          <input class="input-ctrl mono" data-tpl-prop-def="${i}" value="${escapeHtml(p.defaultValue)}" placeholder="default" />
          <button type="button" class="unlink-btn" data-tpl-prop-del="${i}">×</button>
        </div>`
      )
      .join('');
    const partsHtml = (node.parts || [])
      .map(
        (pt, i) => `
        <div class="schema-row" style="flex-wrap:wrap;gap:4px;padding:4px;border:1px solid var(--border);border-radius:4px;margin-bottom:4px">
          <select class="select-ctrl mono" data-tpl-part-kind="${i}" style="width:110px">
            ${(['text', 'badge', 'button', 'icon', 'progress', 'divider', 'content_presenter', 'row', 'stack', 'border'] as ControlTemplatePartKind[]).map((k) => `<option value="${k}"${pt.kind === k ? ' selected' : ''}>${k}</option>`).join('')}
          </select>
          <input class="input-ctrl mono" data-tpl-part-text="${i}" value="${escapeHtml(pt.text || '')}" placeholder="{tpl:title} / {res:key}" style="flex:1;min-width:110px" />
          <input class="input-ctrl mono" data-tpl-part-bg="${i}" value="${escapeHtml(pt.bg || '')}" placeholder="bg ({res:...})" style="width:92px" />
          <input class="input-ctrl mono" data-tpl-part-fg="${i}" value="${escapeHtml(pt.fg || '')}" placeholder="fg ({res:...})" style="width:92px" />
          <button type="button" class="unlink-btn" data-tpl-part-del="${i}">×</button>
        </div>`
      )
      .join('');
    fieldsHtml += `
      <div class="field-group">
        <button type="button" class="btn btn-primary" id="inspOpenTplDesignerBtn" style="width:100%">❖ Open Visual Template Designer</button>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tpl_name">Template Name</label>
        <input class="input-ctrl mono" id="insp_tpl_name" value="${escapeHtml(node.templateName || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tpl_target">Target Control Role</label>
        <select class="select-ctrl" id="insp_tpl_target">
          ${(['card', 'button', 'stat', 'badge', 'banner', 'custom'] as const).map((k) => `<option value="${k}"${node.targetKind === k ? ' selected' : ''}>${k}</option>`).join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tpl_rootContainer">Root Container Element</label>
        <select class="select-ctrl mono" id="insp_tpl_rootContainer">
          ${CONTROL_TEMPLATE_ROOT_CONTAINERS.map(
            (c) => `<option value="${c.id}"${(node.rootContainer || 'border') === c.id ? ' selected' : ''}>${escapeHtml(c.label)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tpl_rootGap">Root Gap (px)</label>
          <input class="input-ctrl mono" id="insp_tpl_rootGap" type="number" min="0" max="48" value="${node.rootGapPx ?? 6}" />
        </div>
        ${
          node.rootContainer === 'grid'
            ? `<div class="field-group">
                <label class="field-label" for="insp_tpl_rootCols">Grid Cols</label>
                <input class="input-ctrl mono" id="insp_tpl_rootCols" type="number" min="1" max="6" value="${node.rootColumns ?? 2}" />
              </div>`
            : node.rootContainer === 'scroll'
              ? `<div class="field-group">
                  <label class="field-label" for="insp_tpl_rootMaxH">Max Height (px)</label>
                  <input class="input-ctrl mono" id="insp_tpl_rootMaxH" type="number" min="80" max="1200" value="${node.rootMaxHeightPx ?? 240}" />
                </div>`
              : `<div class="field-group">
                  <label class="field-label" for="insp_tpl_rootAlign">Align</label>
                  <select class="select-ctrl mono" id="insp_tpl_rootAlign">
                    ${(['stretch', 'start', 'center', 'end'] as ControlTemplateRootAlign[])
                      .map((a) => `<option value="${a}"${(node.rootAlign || 'stretch') === a ? ' selected' : ''}>${a}</option>`)
                      .join('')}
                  </select>
                </div>`
        }
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tpl_events">Custom Event Ports <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl mono" id="insp_tpl_events" value="${escapeHtml((node.events || []).join(', '))}" placeholder="onConfirm, onDismiss" />
      </div>
      <div class="field-group">
        <label class="field-label">Template Properties ({tpl:...}) <button type="button" class="btn btn-sm" id="inspTplAddProp">+ Prop</button></label>
        <div class="schema-list">${propsHtml}</div>
      </div>
      <div class="field-group">
        <label class="field-label">Visual Parts &amp; ContentPresenter <button type="button" class="btn btn-sm" id="inspTplAddPart">+ Part</button></label>
        <div class="schema-list">${partsHtml}</div>
      </div>
    `;
  } else if (node.kind === 'templated_control') {
    const allMods = getAllModules(state.solution);
    const pvLines = Object.entries(node.propValues || {})
      .map(([k, v]) => `${k} = ${v}`)
      .join('\n');
    fieldsHtml += `
      <div class="field-group">
        <button type="button" class="btn btn-primary" id="inspEditWiredTplBtn" style="width:100%">❖ Edit Control Template Visually</button>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tc_tplName">Template Name</label>
        <input class="input-ctrl mono" id="insp_tc_tplName" value="${escapeHtml(node.templateName || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tc_aria">Accessible Label</label>
        <input class="input-ctrl" id="insp_tc_aria" value="${escapeHtml(node.ariaLabel || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_tc_props">Property Bindings <span class="field-hint">key = value ({res:...} or {stateField}) per line</span></label>
        <textarea class="textarea-ctrl mono" id="insp_tc_props" rows="5">${escapeHtml(pvLines)}</textarea>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_tc_navMod">Navigate Screen</label>
          <select class="select-ctrl mono" id="insp_tc_navMod">
            <option value="">None</option>
            ${allMods
              .slice(0, 80)
              .map(
                ({ module: m }) =>
                  `<option value="${escapeHtml(m.id)}"${node.navigateToModuleId === m.id ? ' selected' : ''}>${escapeHtml(m.name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_tc_navTrans">Transition</label>
          <select class="select-ctrl mono" id="insp_tc_navTrans">
            ${(['none', 'fade', 'slide', 'modal'] as RouteTransitionKind[])
              .map((t) => `<option value="${t}"${(node.routeTransition || 'fade') === t ? ' selected' : ''}>${t}</option>`)
              .join('')}
          </select>
        </div>
      </div>
    `;
  } else if (node.kind === 'grid') {
    fieldsHtml += `
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_grid_cols">Desktop Cols</label><input class="input-ctrl mono" id="insp_grid_cols" type="number" min="1" max="6" value="${node.columns || 2}" /></div>
        <div class="field-group"><label class="field-label" for="insp_grid_gap">Gap (px)</label><input class="input-ctrl mono" id="insp_grid_gap" type="number" min="0" max="48" value="${node.gapPx || 12}" /></div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_grid_md">Tablet Cols <span class="field-hint">md</span></label><input class="input-ctrl mono" id="insp_grid_md" type="number" min="1" max="6" value="${node.mdColumns ?? ''}" placeholder="auto" /></div>
        <div class="field-group"><label class="field-label" for="insp_grid_sm">Mobile Cols <span class="field-hint">sm</span></label><input class="input-ctrl mono" id="insp_grid_sm" type="number" min="1" max="6" value="${node.smColumns ?? ''}" placeholder="1" /></div>
      </div>
    `;
  } else if (node.kind === 'split_view') {
    fieldsHtml += `
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_orientation">Orientation</label><select class="select-ctrl" id="insp_orientation"><option value="horizontal"${node.orientation === 'horizontal' ? ' selected' : ''}>Horizontal</option><option value="vertical"${node.orientation === 'vertical' ? ' selected' : ''}>Vertical</option></select></div>
        <div class="field-group"><label class="field-label" for="insp_split_mobile">Mobile Layout</label><select class="select-ctrl" id="insp_split_mobile"><option value="">Auto</option><option value="vertical"${node.mobileLayout === 'vertical' ? ' selected' : ''}>Stack Vertical</option><option value="horizontal"${node.mobileLayout === 'horizontal' ? ' selected' : ''}>Keep Horizontal</option></select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_split_ratio">Split Ratio (10–90%)</label><input class="input-ctrl mono" id="insp_split_ratio" type="number" min="10" max="90" value="${node.ratioPercent || 50}" /></div>
    `;
  } else if (node.kind === 'drawer') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Drawer Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_drawer_side">Side</label><select class="select-ctrl" id="insp_drawer_side">${(['right', 'left', 'bottom'] as const).map((s) => `<option value="${s}"${node.side === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
    `;
  } else if (node.kind === 'nav_rail') {
    const itemsText = (node.items || []).map((i) => `${i.id} | ${i.label} | ${i.icon || ''} | ${i.badge || ''}`).join('\n');
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_nav_brand">Brand / Workspace Title</label><input class="input-ctrl" id="insp_nav_brand" value="${escapeHtml(node.brand || '')}" /></div>
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_nav_variant">Variant</label><select class="select-ctrl" id="insp_nav_variant">${(['sidebar', 'rail', 'bottom'] as const).map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_nav_width">Width (px)</label><input class="input-ctrl mono" id="insp_nav_width" type="number" min="64" max="360" value="${node.widthPx || 210}" /></div>
      </div>
      <div class="field-group"><label class="check-ctrl-row"><input type="checkbox" id="insp_nav_collapsible"${node.collapsible ? ' checked' : ''} /><span>Collapsible Sidebar Toggle</span></label></div>
      <div class="field-group"><label class="field-label" for="insp_nav_items">Navigation Items <span class="field-hint">id | label | icon | badge (one per line)</span></label><textarea class="textarea-ctrl mono" id="insp_nav_items" rows="4">${escapeHtml(itemsText)}</textarea></div>
    `;
  } else if (node.kind === 'command_bar') {
    const itemsText = (node.items || []).map((i) => `${i.id} | ${i.label} | ${i.icon || ''} | ${i.shortcut || ''} | ${i.variant || 'default'}`).join('\n');
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Command Bar Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_cmd_sub">Subtitle</label><input class="input-ctrl" id="insp_cmd_sub" value="${escapeHtml(node.subtitle || '')}" /></div>
      <div class="field-group"><label class="check-ctrl-row"><input type="checkbox" id="insp_cmd_search"${node.showSearch ? ' checked' : ''} /><span>Show Live Search Box</span></label></div>
      <div class="field-group"><label class="field-label" for="insp_cmd_items">Commands <span class="field-hint">id | label | icon | shortcut | variant</span></label><textarea class="textarea-ctrl mono" id="insp_cmd_items" rows="4">${escapeHtml(itemsText)}</textarea></div>
    `;
  } else if (node.kind === 'dock_layout') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Dock Workspace Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_dock_l">Left px</label><input class="input-ctrl mono" id="insp_dock_l" type="number" min="100" max="420" value="${node.leftSizePx || 210}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dock_r">Right px</label><input class="input-ctrl mono" id="insp_dock_r" type="number" min="100" max="420" value="${node.rightSizePx || 230}" /></div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_dock_b">Bottom px</label><input class="input-ctrl mono" id="insp_dock_b" type="number" min="60" max="320" value="${node.bottomSizePx || 120}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dock_minh">Min Height</label><input class="input-ctrl mono" id="insp_dock_minh" type="number" min="200" max="900" value="${node.minHeightPx || 360}" /></div>
      </div>
      <div class="field-group">
        <label class="check-ctrl-row"><input type="checkbox" id="insp_dock_showl"${node.showLeft ? ' checked' : ''} /><span>Show Left Dock</span></label>
        <label class="check-ctrl-row"><input type="checkbox" id="insp_dock_showr"${node.showRight ? ' checked' : ''} /><span>Show Right Dock</span></label>
        <label class="check-ctrl-row"><input type="checkbox" id="insp_dock_showb"${node.showBottom ? ' checked' : ''} /><span>Show Bottom Dock</span></label>
      </div>
    `;
  } else if (node.kind === 'dock_pane') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Pane Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_pane_zone">Dock Zone</label><select class="select-ctrl" id="insp_pane_zone">${(['left', 'center', 'right', 'bottom', 'floating'] as const).map((z) => `<option value="${z}"${node.zone === z ? ' selected' : ''}>${z}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_pane_icon">Icon</label><input class="input-ctrl" id="insp_pane_icon" value="${escapeHtml(node.icon || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_pane_badge">Badge</label><input class="input-ctrl" id="insp_pane_badge" value="${escapeHtml(node.badge || '')}" /></div>
      <div class="field-group">
        <label class="check-ctrl-row"><input type="checkbox" id="insp_pane_closable"${node.closable ? ' checked' : ''} /><span>Closable</span></label>
        <label class="check-ctrl-row"><input type="checkbox" id="insp_pane_floatable"${node.floatable ? ' checked' : ''} /><span>Floatable / Pop-out</span></label>
      </div>
    `;
  } else if (node.kind === 'tab_view') {
    const tabsText = (node.tabs || []).map((t) => `${t.id} | ${t.label} | ${t.icon || ''} | ${t.badge || ''}`).join('\n');
    fieldsHtml += `
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_tv_variant">Tab Variant</label><select class="select-ctrl" id="insp_tv_variant">${(['underline', 'pills', 'cards', 'segmented', 'vertical'] as const).map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_tv_pos">Tab Position</label><select class="select-ctrl" id="insp_tv_pos">${(['top', 'left', 'bottom'] as const).map((p) => `<option value="${p}"${node.tabPosition === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
      </div>
      <div class="field-group">
        <label class="check-ctrl-row"><input type="checkbox" id="insp_tv_closable"${node.closable ? ' checked' : ''} /><span>Closable Tabs (×)</span></label>
        <label class="check-ctrl-row"><input type="checkbox" id="insp_tv_addable"${node.addable ? ' checked' : ''} /><span>Add Tab Button (+)</span></label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_tv_tabs">Tabs <span class="field-hint">id | label | icon | badge (or wire TabPage children)</span></label><textarea class="textarea-ctrl mono" id="insp_tv_tabs" rows="4">${escapeHtml(tabsText)}</textarea></div>
    `;
  } else if (node.kind === 'tab_page') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Tab Page Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="multi-ops-grid">
        <div class="field-group"><label class="field-label" for="insp_tp_icon">Icon</label><input class="input-ctrl" id="insp_tp_icon" value="${escapeHtml(node.icon || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_tp_badge">Badge</label><input class="input-ctrl" id="insp_tp_badge" value="${escapeHtml(node.badge || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_tp_layout">Layout</label><select class="select-ctrl" id="insp_tp_layout">${(['col', 'row', 'grid'] as const).map((l) => `<option value="${l}"${node.layout === l ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field-group"><label class="check-ctrl-row"><input type="checkbox" id="insp_tp_closable"${node.closable ? ' checked' : ''} /><span>Closable Tab Page</span></label></div>
    `;
  } else if (node.kind === 'chart') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Chart Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_chart_type">Chart Type</label><select class="select-ctrl" id="insp_chart_type">${(['bar', 'line', 'donut', 'sparkline'] as const).map((t) => `<option value="${t}"${node.chartType === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field-group"><label class="field-label" for="insp_chart_lbl">Label Field</label><input class="input-ctrl mono" id="insp_chart_lbl" value="${escapeHtml(node.labelField || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_chart_val">Value Field</label><input class="input-ctrl mono" id="insp_chart_val" value="${escapeHtml(node.valueField || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_chart_color">Accent Hex</label><input class="input-ctrl mono" id="insp_chart_color" value="${escapeHtml(node.accentHex || '#3b82f6')}" /></div>
    `;
  } else if (node.kind === 'stepper') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_steps">Steps <span class="field-hint">comma-separated</span></label><input class="input-ctrl" id="insp_steps" value="${escapeHtml((node.steps || []).join(', '))}" /></div>
    `;
  } else if (node.kind === 'breadcrumb') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_bc_items">Items <span class="field-hint">comma-separated</span></label><input class="input-ctrl" id="insp_bc_items" value="${escapeHtml((node.items || []).join(', '))}" /></div>
      <div class="field-group"><label class="field-label" for="insp_bc_sep">Separator</label><input class="input-ctrl mono" id="insp_bc_sep" value="${escapeHtml(node.separator || '/')}" /></div>
    `;
  } else if (node.kind === 'chip_group') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_label">Group Label</label><input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_options">Chip Options <span class="field-hint">comma-separated</span></label><input class="input-ctrl" id="insp_options" value="${escapeHtml((node.options || []).join(', '))}" /></div>
    `;
  } else if (node.kind === 'date_picker') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_label">Label</label><input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dp_mode">Picker Mode</label><select class="select-ctrl" id="insp_dp_mode">${(['date', 'time', 'datetime-local'] as const).map((m) => `<option value="${m}"${node.mode === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
    `;
  } else if (node.kind === 'color_picker') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_label">Label</label><input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_cp_presets">Preset Swatches <span class="field-hint">comma-separated hex</span></label><input class="input-ctrl mono" id="insp_cp_presets" value="${escapeHtml((node.presets || []).join(', '))}" /></div>
    `;
  } else if (node.kind === 'rating') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_label">Label</label><input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_rating_max">Max Stars</label><input class="input-ctrl mono" id="insp_rating_max" type="number" min="1" max="10" value="${node.maxStars || 5}" /></div>
    `;
  } else if (node.kind === 'code_block') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_cb_lang">Language</label><select class="select-ctrl mono" id="insp_cb_lang">${(['lean4', 'typescript', 'json', 'html'] as const).map((l) => `<option value="${l}"${node.language === l ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field-group"><label class="field-label" for="insp_cb_code">Static Code</label><textarea class="textarea-ctrl mono" id="insp_cb_code" rows="5">${escapeHtml(node.staticCode || '')}</textarea></div>
    `;
  } else if (node.kind === 'tree_view') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_title">Tree Title</label><input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_tv_items">Items <span class="field-hint">id | label | parentId | badge per line</span></label><textarea class="textarea-ctrl mono" id="insp_tv_items" rows="5">${escapeHtml((node.items || []).map((it) => `${it.id} | ${it.label} | ${it.parentId || ''} | ${it.badge || ''}`).join('\n'))}</textarea></div>
    `;
  } else if (node.kind === 'canvas_2d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_c2d_w">Width (px)</label><input class="input-ctrl mono" id="insp_c2d_w" type="number" min="32" max="4096" value="${node.widthPx || 460}" /></div>
        <div class="field-group"><label class="field-label" for="insp_c2d_h">Height (px)</label><input class="input-ctrl mono" id="insp_c2d_h" type="number" min="32" max="4096" value="${node.heightPx || 260}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_c2d_bg">Background</label><input class="input-ctrl mono" id="insp_c2d_bg" value="${escapeHtml(node.bgHex || '#0f172a')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_c2d_brush">Brush Hex</label><input class="input-ctrl mono" id="insp_c2d_brush" value="${escapeHtml(node.brushColor || '#38bdf8')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_c2d_tool">Default Tool</label><select class="select-ctrl mono" id="insp_c2d_tool">${(['pen', 'rect', 'circle', 'line', 'eraser', 'select'] as const).map((t) => `<option value="${t}"${node.activeTool === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_c2d_bwidth">Brush Width</label><input class="input-ctrl mono" id="insp_c2d_bwidth" type="number" min="1" max="32" value="${node.brushWidth || 3}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_c2d_grid"${node.showGrid ? ' checked' : ''} /> Show Grid</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_c2d_draw"${node.interactiveDraw ? ' checked' : ''} /> Interactive Draw</label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_c2d_aria">ARIA Label</label><input class="input-ctrl" id="insp_c2d_aria" value="${escapeHtml(node.ariaLabel || '')}" /></div>
    `;
  } else if (node.kind === 'shape_2d') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_s2d_kind">Shape Kind</label><select class="select-ctrl mono" id="insp_s2d_kind">${(['rect', 'rounded_rect', 'circle', 'ellipse', 'line', 'polygon', 'star', 'path', 'text', 'bezier'] as const).map((k) => `<option value="${k}"${node.shapeKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_s2d_x">X Expr</label><input class="input-ctrl mono" id="insp_s2d_x" value="${escapeHtml(node.xExpr || '60')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_s2d_y">Y Expr</label><input class="input-ctrl mono" id="insp_s2d_y" value="${escapeHtml(node.yExpr || '60')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_s2d_w">Width Expr</label><input class="input-ctrl mono" id="insp_s2d_w" value="${escapeHtml(node.widthExpr || '120')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_s2d_h">Height Expr</label><input class="input-ctrl mono" id="insp_s2d_h" value="${escapeHtml(node.heightExpr || '80')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_s2d_r">Radius Expr</label><input class="input-ctrl mono" id="insp_s2d_r" value="${escapeHtml(node.radiusExpr || '42')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_s2d_rot">Rotation° Expr</label><input class="input-ctrl mono" id="insp_s2d_rot" value="${escapeHtml(node.rotationExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_s2d_fill">Fill Hex</label><input class="input-ctrl mono" id="insp_s2d_fill" value="${escapeHtml(node.fillHex || '#3b82f6')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_s2d_stroke">Stroke Hex</label><input class="input-ctrl mono" id="insp_s2d_stroke" value="${escapeHtml(node.strokeHex || '#93c5fd')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_s2d_sides">Sides Expr</label><input class="input-ctrl mono" id="insp_s2d_sides" value="${escapeHtml(node.sidesExpr ?? String(node.sides ?? 6))}" /></div>
        <div class="field-group"><label class="field-label" for="insp_s2d_sw">Stroke Width</label><input class="input-ctrl mono" id="insp_s2d_sw" type="number" step="0.5" min="0" max="24" value="${node.strokeWidth ?? 2}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_s2d_text">Label / Text Template</label><input class="input-ctrl" id="insp_s2d_text" value="${escapeHtml(node.textContent || '')}" placeholder="e.g. R={radius}px" /></div>
      <div class="field-group"><label class="field-label" for="insp_s2d_path">SVG Path (when kind=path)</label><input class="input-ctrl mono" id="insp_s2d_path" value="${escapeHtml(node.svgPath || '')}" placeholder="M0 0 L60 20 Z" /></div>
    `;
  } else if (node.kind === 'drawing_context') {
    const subNodes = node.subGraph?.nodes.length ?? 0;
    const subEdges = node.subGraph?.edges.length ?? 0;
    fieldsHtml += `
      <div class="subprogram-stats">
        <span>${subNodes} visual sub-program nodes</span> • <span>${subEdges} edges</span> • <span>${(node.commands || []).length} JSON cmds</span>
      </div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Drawing Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertCmdsBtn" title="Convert JSON commands & script into visual DrawCmd2D nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dc_desc">Description</label><input class="input-ctrl" id="insp_dc_desc" value="${escapeHtml(node.description || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dc_script">DrawingContext Script <span class="field-hint">fillRect | roundRect | drawCircle | drawPolygon | drawLine | drawText | rotate | translate</span></label><textarea class="textarea-ctrl mono" id="insp_dc_script" rows="5" placeholder="drawCircle 220 120 40 #10b981&#10;drawText 24 40 &quot;Angle: {angle}&quot; #f8fafc">${escapeHtml(node.script || '')}</textarea></div>
      <div class="field-group"><label class="field-label" for="insp_dc_cmds">Structured Commands (JSON)</label><textarea class="textarea-ctrl mono" id="insp_dc_cmds" rows="5">${escapeHtml(JSON.stringify(node.commands || [], null, 2))}</textarea></div>
    `;
  } else if (node.kind === 'draw_cmd_2d') {
    const allOps = [
      'fillRect', 'strokeRect', 'roundRect', 'clearRect', 'drawCircle', 'drawEllipse',
      'drawLine', 'drawArc', 'drawPolygon', 'drawBezier', 'drawQuadratic', 'drawPath', 'drawText',
      'setGradient', 'setRadialGradient', 'setShadow', 'setStyle', 'setLineDash', 'setAlpha',
      'setComposite', 'clipRect', 'clipCircle', 'save', 'restore', 'translate', 'rotate', 'scale'
    ] as const;
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_dcmd_op">2D DrawingContext Op</label><select class="select-ctrl mono" id="insp_dcmd_op">${allOps.map((o) => `<option value="${o}"${node.op === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_x">X Expr</label><input class="input-ctrl mono" id="insp_dcmd_x" value="${escapeHtml(node.xExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_y">Y Expr</label><input class="input-ctrl mono" id="insp_dcmd_y" value="${escapeHtml(node.yExpr || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_w">W Expr</label><input class="input-ctrl mono" id="insp_dcmd_w" value="${escapeHtml(node.wExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_h">H Expr</label><input class="input-ctrl mono" id="insp_dcmd_h" value="${escapeHtml(node.hExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_r">R Expr</label><input class="input-ctrl mono" id="insp_dcmd_r" value="${escapeHtml(node.rExpr || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_x2">X2 Expr</label><input class="input-ctrl mono" id="insp_dcmd_x2" value="${escapeHtml(node.x2Expr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_y2">Y2 Expr</label><input class="input-ctrl mono" id="insp_dcmd_y2" value="${escapeHtml(node.y2Expr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_ang">Angle°</label><input class="input-ctrl mono" id="insp_dcmd_ang" value="${escapeHtml(node.angleExpr || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_sa">Start°</label><input class="input-ctrl mono" id="insp_dcmd_sa" value="${escapeHtml(node.startAngleExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_ea">End°</label><input class="input-ctrl mono" id="insp_dcmd_ea" value="${escapeHtml(node.endAngleExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_sides">Sides</label><input class="input-ctrl mono" id="insp_dcmd_sides" value="${escapeHtml(node.sidesExpr || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_col">Fill / Color 1</label><input class="input-ctrl mono" id="insp_dcmd_col" value="${escapeHtml(node.color || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_col2">Color 2</label><input class="input-ctrl mono" id="insp_dcmd_col2" value="${escapeHtml(node.color2 || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_scol">Stroke</label><input class="input-ctrl mono" id="insp_dcmd_scol" value="${escapeHtml(node.strokeColor || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_lw">Line W</label><input class="input-ctrl mono" id="insp_dcmd_lw" type="number" step="0.5" min="0" max="48" value="${node.lineWidth ?? 2}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_alpha">Alpha</label><input class="input-ctrl mono" id="insp_dcmd_alpha" type="number" step="0.05" min="0" max="1" value="${node.alpha ?? 1}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_dash">Dash</label><input class="input-ctrl mono" id="insp_dcmd_dash" value="${escapeHtml(node.lineDash || '')}" placeholder="6,4" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dcmd_txt">Text / Template <span class="field-hint">supports {var} &amp; loop {i}</span></label><input class="input-ctrl" id="insp_dcmd_txt" value="${escapeHtml(node.text || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dcmd_path">SVG Path (drawPath)</label><input class="input-ctrl mono" id="insp_dcmd_path" value="${escapeHtml(node.path || '')}" placeholder="M0 0 L80 40 Z" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dcmd_rep">Repeat Count (i)</label><input class="input-ctrl mono" id="insp_dcmd_rep" value="${escapeHtml(node.repeatCountExpr || '')}" placeholder="e.g. 12" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_sx">Step dX</label><input class="input-ctrl mono" id="insp_dcmd_sx" value="${escapeHtml(node.stepXExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_sy">Step dY</label><input class="input-ctrl mono" id="insp_dcmd_sy" value="${escapeHtml(node.stepYExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dcmd_sang">Step °</label><input class="input-ctrl mono" id="insp_dcmd_sang" value="${escapeHtml(node.stepAngleExpr || '')}" /></div>
      </div>
    `;
  } else if (node.kind === 'draw_group_2d') {
    fieldsHtml += `
      <div class="subprogram-stats">
        <span>${node.subGraph?.nodes.length ?? 0} sub-program nodes</span> • <span>${node.subGraph?.edges.length ?? 0} edges</span>
      </div>
      <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="width:100%;margin-bottom:8px">↗ Edit 2D DrawGroup Sub-Program</button>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dg_tx">Translate X</label><input class="input-ctrl mono" id="insp_dg_tx" value="${escapeHtml(node.translateXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_ty">Translate Y</label><input class="input-ctrl mono" id="insp_dg_ty" value="${escapeHtml(node.translateYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_rot">Rotate°</label><input class="input-ctrl mono" id="insp_dg_rot" value="${escapeHtml(node.rotateExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dg_sx">Scale X</label><input class="input-ctrl mono" id="insp_dg_sx" value="${escapeHtml(node.scaleXExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_sy">Scale Y</label><input class="input-ctrl mono" id="insp_dg_sy" value="${escapeHtml(node.scaleYExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_alpha">Alpha</label><input class="input-ctrl mono" id="insp_dg_alpha" value="${escapeHtml(node.alphaExpr || '1')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dg_rep">Repeat Count (i)</label><input class="input-ctrl mono" id="insp_dg_rep" value="${escapeHtml(node.repeatCountExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_stepx">Step X</label><input class="input-ctrl mono" id="insp_dg_stepx" value="${escapeHtml(node.stepXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_stepy">Step Y</label><input class="input-ctrl mono" id="insp_dg_stepy" value="${escapeHtml(node.stepYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dg_stepa">Step °</label><input class="input-ctrl mono" id="insp_dg_stepa" value="${escapeHtml(node.stepAngleExpr || '0')}" /></div>
      </div>
    `;
  } else if (node.kind === 'viewport_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_v3d_w">Width (px)</label><input class="input-ctrl mono" id="insp_v3d_w" type="number" min="64" max="4096" value="${node.widthPx || 460}" /></div>
        <div class="field-group"><label class="field-label" for="insp_v3d_h">Height (px)</label><input class="input-ctrl mono" id="insp_v3d_h" type="number" min="64" max="4096" value="${node.heightPx || 280}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_v3d_renderer">API Backend</label><select class="select-ctrl mono" id="insp_v3d_renderer">${(['auto', 'webgl2', 'webgl'] as const).map((r) => `<option value="${r}"${node.renderer === r ? ' selected' : ''}>${r}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_v3d_shading">Shading</label><select class="select-ctrl mono" id="insp_v3d_shading">${(['pbr', 'phong', 'flat', 'wireframe'] as const).map((s) => `<option value="${s}"${node.shading === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_v3d_cam">Camera Mode</label><select class="select-ctrl mono" id="insp_v3d_cam">${(['perspective', 'orthographic'] as const).map((m) => `<option value="${m}"${node.cameraMode === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_v3d_fov">FOV (deg)</label><input class="input-ctrl mono" id="insp_v3d_fov" type="number" min="10" max="150" value="${node.fovDeg || 45}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_v3d_bg">Background</label><input class="input-ctrl mono" id="insp_v3d_bg" value="${escapeHtml(node.bgHex || '#0b1120')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_v3d_dist">Camera Dist</label><input class="input-ctrl mono" id="insp_v3d_dist" type="number" step="0.2" min="1.5" max="24" value="${node.cameraDist ?? 4.6}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_v3d_orbit"${node.enableOrbit ? ' checked' : ''} /> Orbit Drag</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_v3d_autorot"${node.autoRotate ? ' checked' : ''} /> Auto-Spin</label>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_v3d_grid"${node.showGrid ? ' checked' : ''} /> Ground Grid</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_v3d_wire"${node.wireframe ? ' checked' : ''} /> Wireframe</label>
      </div>
    `;
  } else if (node.kind === 'model_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_m3d_prim">3D Mesh / Primitive</label><select class="select-ctrl mono" id="insp_m3d_prim">${(['cube', 'sphere', 'torus', 'cylinder', 'cone', 'pyramid', 'plane', 'icosahedron', 'octahedron', 'capsule', 'prism', 'gear', 'torus_knot', 'custom_obj', 'gltf_url'] as const).map((p) => `<option value="${p}"${node.primitive === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_segs">Segments</label><input class="input-ctrl mono" id="insp_m3d_segs" type="number" min="3" max="96" value="${node.segments || 24}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_m3d_px">Pos X Expr</label><input class="input-ctrl mono" id="insp_m3d_px" value="${escapeHtml(node.posXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_py">Pos Y Expr</label><input class="input-ctrl mono" id="insp_m3d_py" value="${escapeHtml(node.posYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_pz">Pos Z Expr</label><input class="input-ctrl mono" id="insp_m3d_pz" value="${escapeHtml(node.posZExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_m3d_rx">Rot X°</label><input class="input-ctrl mono" id="insp_m3d_rx" value="${escapeHtml(node.rotXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_ry">Rot Y°</label><input class="input-ctrl mono" id="insp_m3d_ry" value="${escapeHtml(node.rotYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_rz">Rot Z°</label><input class="input-ctrl mono" id="insp_m3d_rz" value="${escapeHtml(node.rotZExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_m3d_sc">Scale Expr</label><input class="input-ctrl mono" id="insp_m3d_sc" value="${escapeHtml(node.scaleExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_col">Material Color</label><input class="input-ctrl mono" id="insp_m3d_col" value="${escapeHtml(node.material?.colorHex || '#38bdf8')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_m3d_met">Metallic (0-1)</label><input class="input-ctrl mono" id="insp_m3d_met" type="number" step="0.05" min="0" max="1" value="${node.material?.metallic ?? 0.35}" /></div>
        <div class="field-group"><label class="field-label" for="insp_m3d_rough">Roughness (0-1)</label><input class="input-ctrl mono" id="insp_m3d_rough" type="number" step="0.05" min="0.05" max="1" value="${node.material?.roughness ?? 0.3}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_m3d_obj">Wavefront .OBJ Source <span class="field-hint">used when primitive=custom_obj</span></label><textarea class="textarea-ctrl mono" id="insp_m3d_obj" rows="5" placeholder="v 0 1 0&#10;v 1 0 0&#10;v 0 0 1&#10;f 1 2 3">${escapeHtml(node.objSource || '')}</textarea></div>
    `;
  } else if (node.kind === 'light_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_l3d_kind">Light Kind</label><select class="select-ctrl mono" id="insp_l3d_kind">${(['directional', 'point', 'hemisphere', 'ambient'] as const).map((k) => `<option value="${k}"${node.lightKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_l3d_col">Color Hex</label><input class="input-ctrl mono" id="insp_l3d_col" value="${escapeHtml(node.colorHex || '#fffbeb')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_l3d_int">Intensity</label><input class="input-ctrl mono" id="insp_l3d_int" type="number" step="0.1" min="0" max="5" value="${node.intensity ?? 1.25}" /></div>
        <div class="field-group"><label class="field-label" for="insp_l3d_px">Pos X</label><input class="input-ctrl mono" id="insp_l3d_px" type="number" step="0.5" value="${node.posX ?? 4}" /></div>
        <div class="field-group"><label class="field-label" for="insp_l3d_py">Pos Y</label><input class="input-ctrl mono" id="insp_l3d_py" type="number" step="0.5" value="${node.posY ?? 6}" /></div>
        <div class="field-group"><label class="field-label" for="insp_l3d_pz">Pos Z</label><input class="input-ctrl mono" id="insp_l3d_pz" type="number" step="0.5" value="${node.posZ ?? 5}" /></div>
      </div>
    `;
  } else if (node.kind === 'transform_3d') {
    fieldsHtml += `
      <div class="subprogram-stats">
        <span>${node.subGraph?.nodes.length ?? 0} 3D sub-program nodes</span> • <span>${node.subGraph?.edges.length ?? 0} edges</span>
      </div>
      <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="width:100%;margin-bottom:8px">↗ Edit 3D Assembly Sub-Program</button>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_t3d_px">Pos X</label><input class="input-ctrl mono" id="insp_t3d_px" value="${escapeHtml(node.posXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_t3d_py">Pos Y</label><input class="input-ctrl mono" id="insp_t3d_py" value="${escapeHtml(node.posYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_t3d_pz">Pos Z</label><input class="input-ctrl mono" id="insp_t3d_pz" value="${escapeHtml(node.posZExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_t3d_rx">Rot X°</label><input class="input-ctrl mono" id="insp_t3d_rx" value="${escapeHtml(node.rotXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_t3d_ry">Rot Y°</label><input class="input-ctrl mono" id="insp_t3d_ry" value="${escapeHtml(node.rotYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_t3d_rz">Rot Z°</label><input class="input-ctrl mono" id="insp_t3d_rz" value="${escapeHtml(node.rotZExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_t3d_sc">Scale</label><input class="input-ctrl mono" id="insp_t3d_sc" value="${escapeHtml(node.scaleExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_t3d_rep">Instances (i)</label><input class="input-ctrl mono" id="insp_t3d_rep" value="${escapeHtml(node.repeatCountExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_t3d_sry">Step RotY°</label><input class="input-ctrl mono" id="insp_t3d_sry" value="${escapeHtml(node.stepRotYExpr || '0')}" /></div>
      </div>
    `;
  } else if (node.kind === 'camera_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cam_mode">Projection</label><select class="select-ctrl mono" id="insp_cam_mode">${(['perspective', 'orthographic'] as const).map((m) => `<option value="${m}"${node.cameraMode === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_cam_fov">FOV° Expr</label><input class="input-ctrl mono" id="insp_cam_fov" value="${escapeHtml(node.fovExpr || '45')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cam_ex">Eye X</label><input class="input-ctrl mono" id="insp_cam_ex" value="${escapeHtml(node.eyeXExpr || '3.2')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_cam_ey">Eye Y</label><input class="input-ctrl mono" id="insp_cam_ey" value="${escapeHtml(node.eyeYExpr || '2.1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_cam_ez">Eye Z</label><input class="input-ctrl mono" id="insp_cam_ez" value="${escapeHtml(node.eyeZExpr || '4.2')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cam_tx">Target X</label><input class="input-ctrl mono" id="insp_cam_tx" value="${escapeHtml(node.targetXExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_cam_ty">Target Y</label><input class="input-ctrl mono" id="insp_cam_ty" value="${escapeHtml(node.targetYExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_cam_tz">Target Z</label><input class="input-ctrl mono" id="insp_cam_tz" value="${escapeHtml(node.targetZExpr || '0')}" /></div>
      </div>
    `;
  } else if (node.kind === 'material_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mat_pat">Shader Pattern</label><select class="select-ctrl mono" id="insp_mat_pat">${(['solid', 'checker', 'stripes', 'grid', 'plasma', 'fresnel_glow'] as const).map((p) => `<option value="${p}"${node.pattern === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_mat_ps">Pattern Scale</label><input class="input-ctrl mono" id="insp_mat_ps" type="number" step="0.5" min="0.5" max="32" value="${node.patternScale ?? 4}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mat_c1">Primary Hex</label><input class="input-ctrl mono" id="insp_mat_c1" value="${escapeHtml(node.colorHex || '#38bdf8')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mat_c2">Secondary Hex</label><input class="input-ctrl mono" id="insp_mat_c2" value="${escapeHtml(node.secondaryColorHex || '#1e1b4b')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mat_met">Metallic</label><input class="input-ctrl mono" id="insp_mat_met" type="number" step="0.05" min="0" max="1" value="${node.metallic ?? 0.45}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mat_rgh">Roughness</label><input class="input-ctrl mono" id="insp_mat_rgh" type="number" step="0.05" min="0.05" max="1" value="${node.roughness ?? 0.25}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mat_op">Opacity</label><input class="input-ctrl mono" id="insp_mat_op" type="number" step="0.05" min="0.1" max="1" value="${node.opacity ?? 1}" /></div>
      </div>
    `;
  } else if (node.kind === 'rich_document') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} sub-program nodes</span> • <span>${(node.blocks || []).length} inline blocks</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Document Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertRichSubBtn" title="Convert Markdown & inline blocks into visual Rich Text nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rd_title">Document Title</label><input class="input-ctrl" id="insp_rd_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_rd_sub">Subtitle</label><input class="input-ctrl" id="insp_rd_sub" value="${escapeHtml(node.subtitle || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_rd_auth">Author</label><input class="input-ctrl" id="insp_rd_auth" value="${escapeHtml(node.author || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rd_theme">Theme</label><select class="select-ctrl mono" id="insp_rd_theme">${(['editorial', 'technical', 'minimal', 'executive'] as const).map((t) => `<option value="${t}"${node.docTheme === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rd_page">Page Size</label><select class="select-ctrl mono" id="insp_rd_page">${(['fluid', 'a4', 'letter'] as const).map((p) => `<option value="${p}"${node.pageSize === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_rd_edit"${node.editable ? ' checked' : ''} /> Editable</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_rd_tb"${node.showToolbar ? ' checked' : ''} /> Toolbar</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_rd_toc"${node.showOutline ? ' checked' : ''} /> Outline TOC</label>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_rd_wc"${node.showWordCount ? ' checked' : ''} /> Word Count</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_rd_exp"${node.showExportBar ? ' checked' : ''} /> Export Bar</label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rd_md">Inline Markdown Source <span class="field-hint">optional — combines with wired DocBlock nodes</span></label><textarea class="textarea-ctrl mono" id="insp_rd_md" rows="5">${escapeHtml(node.markdownSource || '')}</textarea></div>
    `;
  } else if (node.kind === 'doc_section') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} section sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Section Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertRichSubBtn" title="Convert body Markdown into visual block nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ds_head">Section Heading</label><input class="input-ctrl" id="insp_ds_head" value="${escapeHtml(node.heading || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ds_lvl">Heading Level</label><select class="select-ctrl mono" id="insp_ds_lvl">${([1, 2, 3, 4, 5, 6] as const).map((l) => `<option value="${l}"${node.headingLevel === l ? ' selected' : ''}>H${l}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ds_cols">Columns</label><select class="select-ctrl mono" id="insp_ds_cols">${([1, 2, 3] as const).map((c) => `<option value="${c}"${(node.columns || 1) === c ? ' selected' : ''}>${c} col</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_ds_pb"${node.pageBreakBefore ? ' checked' : ''} /> Page Break Before</label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ds_body">Body Markdown</label><textarea class="textarea-ctrl mono" id="insp_ds_body" rows="6">${escapeHtml(node.bodyMarkdown || '')}</textarea></div>
    `;
  } else if (node.kind === 'doc_paragraph') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} inline / item sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Inline / List Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertRichSubBtn" title="Convert paragraph/list text into visual DocInline or DocListItem nodes">⇄ To Nodes</button>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dp_bk">Block Kind</label><select class="select-ctrl mono" id="insp_dp_bk">${(['paragraph', 'blockquote', 'bullet_list', 'numbered_list', 'checklist', 'code', 'callout', 'divider', 'toc', 'page_break'] as const).map((k) => `<option value="${k}"${node.blockKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_dp_al">Align</label><select class="select-ctrl mono" id="insp_dp_al">${(['left', 'center', 'right', 'justify'] as const).map((a) => `<option value="${a}"${(node.align || 'left') === a ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dp_txt">Text / Items / Code</label><textarea class="textarea-ctrl mono" id="insp_dp_txt" rows="5">${escapeHtml(node.text || '')}</textarea></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dp_lang">Code Lang</label><input class="input-ctrl mono" id="insp_dp_lang" value="${escapeHtml(node.codeLang || 'lean4')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dp_href">Link URL</label><input class="input-ctrl mono" id="insp_dp_href" value="${escapeHtml(node.linkHref || '')}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_dp_b"${node.bold ? ' checked' : ''} /> Bold</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_dp_i"${node.italic ? ' checked' : ''} /> Italic</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_dp_u"${node.underline ? ' checked' : ''} /> Underline</label>
      </div>
    `;
  } else if (node.kind === 'doc_table') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} row sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Table Rows Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertRichSubBtn" title="Convert headers & rows into visual DocTableRow nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dt_cap">Caption</label><input class="input-ctrl" id="insp_dt_cap" value="${escapeHtml(node.caption || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dt_hdrs">Headers (comma-separated)</label><input class="input-ctrl mono" id="insp_dt_hdrs" value="${escapeHtml((node.headers || []).join(', '))}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dt_rows">Static Rows <span class="field-hint">pipe-separated per line (ignored when Collection wired to rows)</span></label><textarea class="textarea-ctrl mono" id="insp_dt_rows" rows="5">${escapeHtml((node.staticRows || []).map((r) => r.join(' | ')).join('\n'))}</textarea></div>
    `;
  } else if (node.kind === 'doc_callout') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} callout inline nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Callout Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertRichSubBtn" title="Convert callout body into visual DocInline nodes">⇄ To Nodes</button>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dco_kind">Callout Kind</label><select class="select-ctrl mono" id="insp_dco_kind">${(['info', 'tip', 'warning', 'danger', 'quote', 'figure', 'signature'] as const).map((k) => `<option value="${k}"${node.calloutKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_dco_acc">Accent Hex</label><input class="input-ctrl mono" id="insp_dco_acc" value="${escapeHtml(node.accentHex || '#10b981')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dco_title">Title</label><input class="input-ctrl" id="insp_dco_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dco_body">Body</label><textarea class="textarea-ctrl mono" id="insp_dco_body" rows="4">${escapeHtml(node.body || '')}</textarea></div>
      <div class="field-group"><label class="field-label" for="insp_dco_cite">Citation / Caption</label><input class="input-ctrl" id="insp_dco_cite" value="${escapeHtml(node.citeOrCaption || '')}" /></div>
    `;
  } else if (node.kind === 'doc_inline') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_di_kind">Inline Kind</label><select class="select-ctrl mono" id="insp_di_kind">${(['text', 'link', 'badge', 'variable', 'footnote_ref', 'line_break'] as const).map((k) => `<option value="${k}"${node.inlineKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_di_bvar">Badge Variant</label><select class="select-ctrl mono" id="insp_di_bvar">${(['info', 'success', 'warning', 'danger', 'neutral'] as const).map((v) => `<option value="${v}"${(node.badgeVariant || 'info') === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_di_txt">Text / Label</label><input class="input-ctrl" id="insp_di_txt" value="${escapeHtml(node.text || '')}" /></div>
      <div class="field-group">
        <label class="field-label" for="insp_di_expr">Reactive Expr <span class="field-hint">used when kind=variable (editable via ƒ)</span></label>
        <div class="field-row">
          <input class="input-ctrl mono" id="insp_di_expr" style="flex:1" value="${escapeHtml(node.expr || '')}" />
          <button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn" title="Edit Expression in Visual Logic Node Editor">ƒ</button>
        </div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_di_href">Link URL</label><input class="input-ctrl mono" id="insp_di_href" value="${escapeHtml(node.href || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_di_fn">Footnote ID</label><input class="input-ctrl mono" id="insp_di_fn" value="${escapeHtml(node.footnoteId || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_di_col">Color Hex</label><input class="input-ctrl mono" id="insp_di_col" value="${escapeHtml(node.colorHex || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_di_hl">Highlight Hex</label><input class="input-ctrl mono" id="insp_di_hl" value="${escapeHtml(node.highlightHex || '')}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_di_b"${node.bold ? ' checked' : ''} /> Bold</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_di_i"${node.italic ? ' checked' : ''} /> Italic</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_di_u"${node.underline ? ' checked' : ''} /> Under</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_di_c"${node.code ? ' checked' : ''} /> Code</label>
      </div>
    `;
  } else if (node.kind === 'doc_list_item') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} inline run nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Inline Runs</button>
        <button type="button" class="btn btn-ghost" id="inspOpenLogicBtn" title="Edit checkedExpr in Visual Logic Node Editor">ƒ Logic</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dli_txt">Item Text <span class="field-hint">supports {expr} &amp; Markdown</span></label><textarea class="textarea-ctrl" id="insp_dli_txt" rows="3">${escapeHtml(node.text || '')}</textarea></div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_dli_chk"${node.checked ? ' checked' : ''} /> Checked (static)</label>
        <div class="field-group"><label class="field-label" for="insp_dli_ind">Indent</label><select class="select-ctrl mono" id="insp_dli_ind">${([0, 1, 2] as const).map((i) => `<option value="${i}"${(node.indentLevel || 0) === i ? ' selected' : ''}>L${i}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dli_cexpr">Reactive Checked Expr <span class="field-hint">optional Bool expr (e.g. seats &gt;= 10)</span></label><input class="input-ctrl mono" id="insp_dli_cexpr" value="${escapeHtml(node.checkedExpr || '')}" /></div>
    `;
  } else if (node.kind === 'doc_table_row') {
    fieldsHtml += `
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_dtr_hdr"${node.isHeader ? ' checked' : ''} /> Header Row (&lt;thead&gt;)</label>
        <div class="field-group"><label class="field-label" for="insp_dtr_hl">Highlight Hex</label><input class="input-ctrl mono" id="insp_dtr_hl" value="${escapeHtml(node.highlightHex || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dtr_cells">Cells <span class="field-hint">pipe-separated (e.g. Phase 1 | Spec | Active)</span></label><textarea class="textarea-ctrl mono" id="insp_dtr_cells" rows="3">${escapeHtml((node.cells || []).join(' | '))}</textarea></div>
    `;
  } else if (node.kind === 'doc_fragment') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} nodes</span> • <span>${node.subGraph?.edges.length ?? 0} wires</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Document Fragment Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspOpenLogicBtn" title="Edit conditional inclusion predicate in Visual Logic Node Editor">ƒ Cond</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_df_name">Fragment Name</label><input class="input-ctrl mono" id="insp_df_name" value="${escapeHtml(node.fragmentName || node.name)}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_df_cols">Columns</label><select class="select-ctrl mono" id="insp_df_cols">${([1, 2, 3] as const).map((c) => `<option value="${c}"${(node.columns || 1) === c ? ' selected' : ''}>${c} col</option>`).join('')}</select></div>
        <label class="checkbox-label"><input type="checkbox" id="insp_df_pb"${node.pageBreakBefore ? ' checked' : ''} /> Page Break Before</label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_df_cond">Condition Expr <span class="field-hint">optional Bool expr — omits fragment when false</span></label><input class="input-ctrl mono" id="insp_df_cond" value="${escapeHtml(node.conditionExpr || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_df_desc">Description</label><input class="input-ctrl" id="insp_df_desc" value="${escapeHtml(node.description || '')}" /></div>
    `;
  } else if (node.kind === 'doc_style') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dsty_theme">Doc Theme</label><select class="select-ctrl mono" id="insp_dsty_theme">${(['editorial', 'technical', 'minimal', 'executive'] as const).map((t) => `<option value="${t}"${node.docTheme === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_dsty_page">Page Size</label><select class="select-ctrl mono" id="insp_dsty_page">${(['fluid', 'a4', 'letter'] as const).map((p) => `<option value="${p}"${node.pageSize === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dsty_font">Font Family</label><input class="input-ctrl mono" id="insp_dsty_font" value="${escapeHtml(node.fontFamily || 'Georgia, serif')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dsty_fs">Base Font px</label><input class="input-ctrl mono" id="insp_dsty_fs" type="number" min="8" max="72" value="${node.baseFontSizePx || 14}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dsty_lh">Line Height</label><input class="input-ctrl mono" id="insp_dsty_lh" type="number" step="0.05" min="0.8" max="3.5" value="${node.lineHeight || 1.65}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dsty_acc">Accent Hex</label><input class="input-ctrl mono" id="insp_dsty_acc" value="${escapeHtml(node.accentHex || '#2563eb')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dsty_hdr">Header Text</label><input class="input-ctrl" id="insp_dsty_hdr" value="${escapeHtml(node.headerText || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_dsty_ftr">Footer Text</label><input class="input-ctrl" id="insp_dsty_ftr" value="${escapeHtml(node.footerText || '')}" /></div>
    `;
  } else if (node.kind === 'audio_clip') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ac_src">Audio Source</label><select class="select-ctrl mono" id="insp_ac_src">${(['synth_sine', 'synth_square', 'synth_saw', 'synth_triangle', 'synth_chord', 'synth_drum', 'sweep', 'white_noise', 'file_url'] as const).map((s) => `<option value="${s}"${node.sourceKind === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ac_sr">Sample Rate</label><input class="input-ctrl mono" id="insp_ac_sr" type="number" min="8000" max="192000" value="${node.sampleRate || 22050}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ac_dur">Duration (s)</label><input class="input-ctrl mono" id="insp_ac_dur" type="number" step="0.1" min="0.1" max="30" value="${node.durationSec || 2.0}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ac_freq">Freq Hz Expr</label><input class="input-ctrl mono" id="insp_ac_freq" value="${escapeHtml(node.freqHzExpr || '220')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ac_url">Media URL (when file_url)</label><input class="input-ctrl mono" id="insp_ac_url" value="${escapeHtml(node.mediaUrl || '')}" /></div>
    `;
  } else if (node.kind === 'audio_dsp') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_ad_kind">Audio DSP Processor</label><select class="select-ctrl mono" id="insp_ad_kind">${(['gain', 'lowpass', 'highpass', 'bandpass', 'eq3', 'compressor', 'delay', 'reverb', 'distortion', 'normalize', 'reverse'] as const).map((k) => `<option value="${k}"${node.dspKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ad_p1">Param 1 Expr</label><input class="input-ctrl mono" id="insp_ad_p1" value="${escapeHtml(node.param1Expr || '1600')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ad_p2">Param 2 Expr</label><input class="input-ctrl mono" id="insp_ad_p2" value="${escapeHtml(node.param2Expr || '0.8')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ad_mix">Mix (0-1)</label><input class="input-ctrl mono" id="insp_ad_mix" value="${escapeHtml(node.mixExpr || '1')}" /></div>
      </div>
      <label class="checkbox-label"><input type="checkbox" id="insp_ad_byp"${node.bypass ? ' checked' : ''} /> Bypass DSP Stage</label>
    `;
  } else if (node.kind === 'audio_editor') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_ae_title">Editor Title</label><input class="input-ctrl" id="insp_ae_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_ae_sr">Sample Rate (Hz)</label><input class="input-ctrl mono" id="insp_ae_sr" type="number" min="8000" max="192000" value="${node.sampleRate || 22050}" /></div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_ae_wf"${node.showWaveform ? ' checked' : ''} /> Waveform</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_ae_sp"${node.showSpectrum ? ' checked' : ''} /> FFT Spectrum</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_ae_mt"${node.showMeters ? ' checked' : ''} /> dB Meters</label>
      </div>
    `;
  } else if (node.kind === 'video_clip') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_vc_src">Video Source</label><select class="select-ctrl mono" id="insp_vc_src">${(['color_bars', 'plasma_wave', 'moving_grid', 'kinetic_bars', 'countdown_slate', 'file_url'] as const).map((s) => `<option value="${s}"${node.sourceKind === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_vc_fps">FPS</label><input class="input-ctrl mono" id="insp_vc_fps" type="number" min="1" max="120" value="${node.fps || 24}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_vc_w">Width</label><input class="input-ctrl mono" id="insp_vc_w" type="number" min="64" max="3840" value="${node.widthPx || 320}" /></div>
        <div class="field-group"><label class="field-label" for="insp_vc_h">Height</label><input class="input-ctrl mono" id="insp_vc_h" type="number" min="64" max="2160" value="${node.heightPx || 180}" /></div>
        <div class="field-group"><label class="field-label" for="insp_vc_fc">Frames</label><input class="input-ctrl mono" id="insp_vc_fc" type="number" min="1" max="240" value="${node.frameCount || 48}" /></div>
      </div>
    `;
  } else if (node.kind === 'video_dsp') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_vd_kind">Video Pixel/Kernel DSP</label><select class="select-ctrl mono" id="insp_vd_kind">${(['brightness_contrast', 'saturation_hue', 'grayscale', 'sepia', 'invert', 'threshold', 'blur', 'sharpen', 'edge_detect', 'chroma_key', 'vignette', 'pixelate', 'flip_h', 'flip_v', 'lut_grade'] as const).map((k) => `<option value="${k}"${node.dspKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_vd_lut">LUT Preset</label><select class="select-ctrl mono" id="insp_vd_lut">${(['cinema', 'warm', 'cool', 'noir'] as const).map((l) => `<option value="${l}"${(node.lutPreset || 'cinema') === l ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_vd_amt">Amount Expr</label><input class="input-ctrl mono" id="insp_vd_amt" value="${escapeHtml(node.amountExpr || '1')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_vd_p2">Param 2 Expr</label><input class="input-ctrl mono" id="insp_vd_p2" value="${escapeHtml(node.param2Expr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_vd_key">Chroma Key</label><input class="input-ctrl mono" id="insp_vd_key" value="${escapeHtml(node.keyHex || '#10eb10')}" /></div>
      </div>
      <label class="checkbox-label"><input type="checkbox" id="insp_vd_byp"${node.bypass ? ' checked' : ''} /> Bypass Video DSP</label>
    `;
  } else if (node.kind === 'video_editor') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_ve_title">Editor Title</label><input class="input-ctrl" id="insp_ve_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ve_w">Width</label><input class="input-ctrl mono" id="insp_ve_w" type="number" min="64" max="3840" value="${node.widthPx || 360}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ve_h">Height</label><input class="input-ctrl mono" id="insp_ve_h" type="number" min="64" max="2160" value="${node.heightPx || 202}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ve_fps">FPS</label><input class="input-ctrl mono" id="insp_ve_fps" type="number" min="1" max="120" value="${node.fps || 24}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_ve_fs"${node.showFilmstrip ? ' checked' : ''} /> Filmstrip</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_ve_hs"${node.showHistogram ? ' checked' : ''} /> RGB Histogram</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_ve_pt"${node.allowFramePaint ? ' checked' : ''} /> Frame Paint</label>
      </div>
    `;
  } else if (node.kind === 'ribbon') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rib_app">App Title</label><input class="input-ctrl" id="insp_rib_app" value="${escapeHtml(node.appTitle || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rib_doc">Document Title</label><input class="input-ctrl" id="insp_rib_doc" value="${escapeHtml(node.documentTitle || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rib_theme">Office Theme</label><select class="select-ctrl mono" id="insp_rib_theme">${(['office_light', 'office_dark', 'office_colorful', 'fluent_mica'] as const).map((t) => `<option value="${t}"${node.theme === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rib_layout">Layout Mode</label><select class="select-ctrl mono" id="insp_rib_layout">${(['classic', 'simplified'] as const).map((m) => `<option value="${m}"${node.layoutMode === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rib_accent">Accent Hex</label><input class="input-ctrl mono" id="insp_rib_accent" value="${escapeHtml(node.accentHex || '#185abd')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rib_file">File Tab Label</label><input class="input-ctrl" id="insp_rib_file" value="${escapeHtml(node.fileLabel || 'File')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rib_tpl">ControlTemplate</label><input class="input-ctrl mono" id="insp_rib_tpl" value="${escapeHtml(node.templateName || '')}" placeholder="OfficeRibbonChrome" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_rib_qat"${node.showQat ? ' checked' : ''} /> QAT</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_rib_bs"${node.showFileBackstage ? ' checked' : ''} /> File Backstage</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_rib_srch"${node.showSearch ? ' checked' : ''} /> Tell Me Search</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_rib_kt"${node.showKeyTips ? ' checked' : ''} /> KeyTips</label>
      </div>
    `;
  } else if (node.kind === 'ribbon_tab') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rt_id">Tab ID</label><input class="input-ctrl mono" id="insp_rt_id" value="${escapeHtml(node.tabId || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rt_lbl">Label</label><input class="input-ctrl" id="insp_rt_lbl" value="${escapeHtml(node.label || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rt_kt">KeyTip</label><input class="input-ctrl mono" id="insp_rt_kt" value="${escapeHtml(node.keyTip || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rt_ctx">Contextual Group</label><input class="input-ctrl" id="insp_rt_ctx" value="${escapeHtml(node.contextualGroup || '')}" placeholder="Picture Tools" /></div>
        <div class="field-group"><label class="field-label" for="insp_rt_clr">Contextual Hex</label><input class="input-ctrl mono" id="insp_rt_clr" value="${escapeHtml(node.contextualColorHex || '')}" placeholder="#0f766e" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rt_vis">Visible When Expr (ViewModel)</label><input class="input-ctrl mono" id="insp_rt_vis" value="${escapeHtml(node.visibleWhenExpr || '')}" placeholder="hasImageSelected" /></div>
    `;
  } else if (node.kind === 'ribbon_group') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rg_id">Group ID</label><input class="input-ctrl mono" id="insp_rg_id" value="${escapeHtml(node.groupId || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rg_lbl">Label</label><input class="input-ctrl" id="insp_rg_lbl" value="${escapeHtml(node.label || '')}" /></div>
      </div>
      <label class="checkbox-label"><input type="checkbox" id="insp_rg_dlg"${node.showDialogLauncher ? ' checked' : ''} /> Show Dialog Box Launcher (↘)</label>
    `;
  } else if (node.kind === 'ribbon_button') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rb_lbl">Label</label><input class="input-ctrl" id="insp_rb_lbl" value="${escapeHtml(node.label || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rb_ico">Icon</label><input class="input-ctrl" id="insp_rb_ico" value="${escapeHtml(node.icon || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rb_kt">KeyTip</label><input class="input-ctrl mono" id="insp_rb_kt" value="${escapeHtml(node.keyTip || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rb_kind">Button Kind</label><select class="select-ctrl mono" id="insp_rb_kind">${(['push', 'toggle', 'split', 'dropdown', 'combobox', 'color_picker', 'checkbox', 'separator'] as const).map((k) => `<option value="${k}"${node.buttonKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rb_sz">Size</label><select class="select-ctrl mono" id="insp_rb_sz">${(['large', 'medium', 'small'] as const).map((s) => `<option value="${s}"${node.size === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rb_chk">Checked Expr</label><input class="input-ctrl mono" id="insp_rb_chk" value="${escapeHtml(node.checkedExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rb_dis">Disabled Expr</label><input class="input-ctrl mono" id="insp_rb_dis" value="${escapeHtml(node.disabledExpr || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rb_act">Inline Action Expr</label><input class="input-ctrl mono" id="insp_rb_act" value="${escapeHtml(node.actionExpr || '')}" /></div>
      <label class="checkbox-label"><input type="checkbox" id="insp_rb_qat"${node.pinToQat ? ' checked' : ''} /> Pin to Quick Access Toolbar (QAT)</label>
    `;
  } else if (node.kind === 'ribbon_gallery') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rgal_title">Gallery Title</label><input class="input-ctrl" id="insp_rgal_title" value="${escapeHtml(node.title || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rgal_cols">Columns</label><input class="input-ctrl mono" id="insp_rgal_cols" type="number" min="1" max="8" value="${node.columns || 3}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rgal_sel">Selected Expr (ViewModel)</label><input class="input-ctrl mono" id="insp_rgal_sel" value="${escapeHtml(node.selectedExpr || '')}" /></div>
      <label class="checkbox-label"><input type="checkbox" id="insp_rgal_exp"${node.allowExpandPopover ? ' checked' : ''} /> Allow Expand Popover (⏷)</label>
    `;
  } else if (node.kind === 'report_document') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} report sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Report Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertOfficeSubBtn" title="Initialize visual ReportBand & ReportField nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rpt_title">Report Title</label><input class="input-ctrl" id="insp_rpt_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_rpt_sub">Subtitle</label><input class="input-ctrl" id="insp_rpt_sub" value="${escapeHtml(node.subtitle || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rpt_grp">Group By Field</label><input class="input-ctrl mono" id="insp_rpt_grp" value="${escapeHtml(node.groupByField || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rpt_sort">Sort Field</label><input class="input-ctrl mono" id="insp_rpt_sort" value="${escapeHtml(node.sortByField || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rpt_pg">Page Size</label><select class="select-ctrl mono" id="insp_rpt_pg">${(['a4', 'letter', 'fluid'] as const).map((p) => `<option value="${p}"${node.pageSize === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rpt_or">Orientation</label><select class="select-ctrl mono" id="insp_rpt_or">${(['portrait', 'landscape'] as const).map((o) => `<option value="${o}"${node.orientation === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rpt_hex">Theme Hex</label><input class="input-ctrl mono" id="insp_rpt_hex" value="${escapeHtml(node.themeHex || '#2563eb')}" /></div>
      </div>
    `;
  } else if (node.kind === 'report_band') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} band sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Band Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspOpenLogicBtn" title="Edit filterExpr in Logic Editor">ƒ Filter</button>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rbnd_kind">Band Kind</label><select class="select-ctrl mono" id="insp_rbnd_kind">${(['report_header', 'page_header', 'group_header', 'detail', 'group_footer', 'report_footer', 'page_footer'] as const).map((k) => `<option value="${k}"${node.bandKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rbnd_cols">Columns</label><select class="select-ctrl mono" id="insp_rbnd_cols">${([1, 2, 3] as const).map((c) => `<option value="${c}"${(node.columns || 1) === c ? ' selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rbnd_title">Band Title</label><input class="input-ctrl" id="insp_rbnd_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_rbnd_flt">Filter Expr (Bool)</label><input class="input-ctrl mono" id="insp_rbnd_flt" value="${escapeHtml(node.filterExpr || '')}" /></div>
    `;
  } else if (node.kind === 'report_field') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rf_kind">Field Kind</label><select class="select-ctrl mono" id="insp_rf_kind">${(['column', 'formula', 'aggregate', 'kpi', 'barcode', 'page_number', 'media_snapshot'] as const).map((k) => `<option value="${k}"${node.fieldKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rf_agg">Aggregate</label><select class="select-ctrl mono" id="insp_rf_agg">${(['sum', 'avg', 'min', 'max', 'count'] as const).map((a) => `<option value="${a}"${(node.aggregateFn || 'sum') === a ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rf_lbl">Label</label><input class="input-ctrl" id="insp_rf_lbl" value="${escapeHtml(node.label || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rf_key">Data Field</label><input class="input-ctrl mono" id="insp_rf_key" value="${escapeHtml(node.fieldName || '')}" /></div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_rf_expr">Formula Expr (ƒ)</label>
        <div class="field-row"><input class="input-ctrl mono" id="insp_rf_expr" style="flex:1" value="${escapeHtml(node.expr || '')}" /><button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn">ƒ</button></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rf_fmt">Format</label><select class="select-ctrl mono" id="insp_rf_fmt">${(['text', 'currency', 'percent', 'number', 'date', 'badge'] as const).map((f) => `<option value="${f}"${node.format === f ? ' selected' : ''}>${f}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rf_cur">Currency</label><input class="input-ctrl mono" id="insp_rf_cur" value="${escapeHtml(node.currencySymbol || '$')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rf_dec">Decimals</label><input class="input-ctrl mono" id="insp_rf_dec" type="number" min="0" max="6" value="${node.decimals ?? 0}" /></div>
      </div>
    `;
  } else if (node.kind === 'report_chart') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rc_kind">Chart Kind</label><select class="select-ctrl mono" id="insp_rc_kind">${(['bar', 'horizontal_bar', 'line', 'area', 'pie', 'donut', 'sparkline'] as const).map((k) => `<option value="${k}"${node.chartKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rc_title">Chart Title</label><input class="input-ctrl" id="insp_rc_title" value="${escapeHtml(node.title || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rc_lf">Label Field</label><input class="input-ctrl mono" id="insp_rc_lf" value="${escapeHtml(node.labelField || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_rc_vf">Value Field</label><input class="input-ctrl mono" id="insp_rc_vf" value="${escapeHtml(node.valueField || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rc_pal">Palette Hex (comma-separated)</label><input class="input-ctrl mono" id="insp_rc_pal" value="${escapeHtml(node.paletteHex || '#2563eb,#10b981,#f59e0b')}" /></div>
    `;
  } else if (node.kind === 'form_builder') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} form sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Form Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertOfficeSubBtn" title="Initialize visual FormSection & FormField nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_fb_title">Form Title</label><input class="input-ctrl" id="insp_fb_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_fb_sub">Subtitle</label><input class="input-ctrl" id="insp_fb_sub" value="${escapeHtml(node.subtitle || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_fb_lay">Layout Mode</label><select class="select-ctrl mono" id="insp_fb_lay">${(['wizard_steps', 'tabs', 'grid_2col', 'vertical'] as const).map((m) => `<option value="${m}"${node.layoutMode === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_fb_btn">Submit Label</label><input class="input-ctrl" id="insp_fb_btn" value="${escapeHtml(node.submitLabel || 'Submit')}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_fb_pdf"${node.allowPdfExport ? ' checked' : ''} /> PDF Export</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_fb_docx"${node.allowDocxExport ? ' checked' : ''} /> Word Export</label>
      </div>
    `;
  } else if (node.kind === 'form_section') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} field nodes in sub-program</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Section Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspOpenLogicBtn" title="Edit visibleExpr in Logic Editor">ƒ Logic</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_fs_title">Section Title</label><input class="input-ctrl" id="insp_fs_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_fs_step">Step Order</label><input class="input-ctrl mono" id="insp_fs_step" type="number" min="1" max="20" value="${node.stepOrder || 1}" /></div>
        <div class="field-group"><label class="field-label" for="insp_fs_cols">Columns</label><select class="select-ctrl mono" id="insp_fs_cols">${([1, 2, 3] as const).map((c) => `<option value="${c}"${(node.columns || 2) === c ? ' selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_fs_vis">Visible Expr (Bool)</label><input class="input-ctrl mono" id="insp_fs_vis" value="${escapeHtml(node.visibleExpr || '')}" /></div>
    `;
  } else if (node.kind === 'form_field') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ff_type">Field Type</label><select class="select-ctrl mono" id="insp_ff_type">${(['text', 'textarea', 'number', 'currency', 'email', 'date', 'select', 'multiselect', 'checkbox', 'radio', 'toggle', 'slider', 'rating', 'signature', 'file', 'computed'] as const).map((t) => `<option value="${t}"${node.fieldType === t ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ff_key">Field Key</label><input class="input-ctrl mono" id="insp_ff_key" value="${escapeHtml(node.fieldKey || '')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ff_lbl">Label</label><input class="input-ctrl" id="insp_ff_lbl" value="${escapeHtml(node.label || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ff_def">Default Value</label><input class="input-ctrl mono" id="insp_ff_def" value="${escapeHtml(node.defaultValue || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ff_opts">Options (comma-separated for select/radio)</label><input class="input-ctrl" id="insp_ff_opts" value="${escapeHtml((node.options || []).join(', '))}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ff_min">Min</label><input class="input-ctrl mono" id="insp_ff_min" type="number" value="${node.min ?? ''}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ff_max">Max</label><input class="input-ctrl mono" id="insp_ff_max" type="number" value="${node.max ?? ''}" /></div>
        <label class="checkbox-label"><input type="checkbox" id="insp_ff_req"${node.required ? ' checked' : ''} /> Required</label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ff_vis">Visible Expr</label><input class="input-ctrl mono" id="insp_ff_vis" value="${escapeHtml(node.visibleExpr || '')}" /></div>
      <div class="field-group">
        <label class="field-label" for="insp_ff_val">Validation / Computed Expr (ƒ)</label>
        <div class="field-row"><input class="input-ctrl mono" id="insp_ff_val" style="flex:1" value="${escapeHtml(node.fieldType === 'computed' ? node.computedExpr || '' : node.validationExpr || '')}" /><button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn">ƒ</button></div>
      </div>
    `;
  } else if (node.kind === 'office_document') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} office sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Office Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertOfficeSubBtn" title="Initialize visual OfficeSection & OfficeSheet nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_od_title">Document Title</label><input class="input-ctrl" id="insp_od_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_od_sub">Subject</label><input class="input-ctrl" id="insp_od_sub" value="${escapeHtml(node.subject || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_od_fmt">Primary Format</label><select class="select-ctrl mono" id="insp_od_fmt">${(['all', 'docx', 'xlsx', 'pptx', 'pdf'] as const).map((f) => `<option value="${f}"${node.officeFormat === f ? ' selected' : ''}>${f.toUpperCase()}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_od_hex">Theme Hex</label><input class="input-ctrl mono" id="insp_od_hex" value="${escapeHtml(node.themeHex || '#185abd')}" /></div>
      </div>
    `;
  } else if (node.kind === 'office_sheet') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} row sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Sheet Rows Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertOfficeSubBtn" title="Convert columns & staticRows into visual DocTableRow nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_osh_name">Excel Sheet Name (1–31 chars)</label><input class="input-ctrl mono" id="insp_osh_name" value="${escapeHtml(node.sheetName || 'Sheet1')}" /></div>
      <div class="field-row">
        <label class="checkbox-label"><input type="checkbox" id="insp_osh_frz"${node.freezeHeaderRow ? ' checked' : ''} /> Freeze Row 1</label>
        <label class="checkbox-label"><input type="checkbox" id="insp_osh_flt"${node.autoFilter ? ' checked' : ''} /> AutoFilter</label>
      </div>
      <div class="field-group"><label class="field-label" for="insp_osh_fml">Formula Summary Row <span class="field-hint">pipe-separated (e.g. Total | =SUM(B2:B5))</span></label><input class="input-ctrl mono" id="insp_osh_fml" value="${escapeHtml((node.formulaRows?.[0]?.formulas || []).join(' | '))}" /></div>
    `;
  } else if (node.kind === 'office_slide') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} slide sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Slide Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertOfficeSubBtn" title="Convert slide bullets into visual DocParagraph nodes">⇄ To Nodes</button>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_osl_lay">Slide Layout</label><select class="select-ctrl mono" id="insp_osl_lay">${(['title', 'title_content', 'two_column', 'kpi_dashboard', 'table_chart', 'media_visual', 'section_break'] as const).map((l) => `<option value="${l}"${node.slideLayout === l ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_osl_acc">Accent Hex</label><input class="input-ctrl mono" id="insp_osl_acc" value="${escapeHtml(node.accentHex || '#ea580c')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_osl_title">Slide Title</label><input class="input-ctrl" id="insp_osl_title" value="${escapeHtml(node.title || '')}" /></div>
      <div class="field-group"><label class="field-label" for="insp_osl_bul">Bullets (one per line)</label><textarea class="textarea-ctrl" id="insp_osl_bul" rows="4">${escapeHtml((node.bullets || []).join('\n'))}</textarea></div>
      <div class="field-group"><label class="field-label" for="insp_osl_notes">Speaker Notes</label><input class="input-ctrl" id="insp_osl_notes" value="${escapeHtml(node.speakerNotes || '')}" /></div>
    `;
  } else if (node.kind === 'office_section') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} section sub-program nodes</span></div>
      <div class="field-row">
        <button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Section Sub-Program</button>
        <button type="button" class="btn btn-ghost" id="inspConvertOfficeSubBtn" title="Convert body Markdown into visual block nodes">⇄ To Nodes</button>
      </div>
      <div class="field-group"><label class="field-label" for="insp_osec_h">Heading</label><input class="input-ctrl" id="insp_osec_h" value="${escapeHtml(node.heading || '')}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_osec_lvl">Level</label><select class="select-ctrl mono" id="insp_osec_lvl">${([1, 2, 3, 4, 5, 6] as const).map((l) => `<option value="${l}"${node.headingLevel === l ? ' selected' : ''}>H${l}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_osec_wm">Watermark</label><input class="input-ctrl mono" id="insp_osec_wm" value="${escapeHtml(node.watermarkText || '')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_osec_body">Body Markdown</label><textarea class="textarea-ctrl mono" id="insp_osec_body" rows="4">${escapeHtml(node.bodyMarkdown || '')}</textarea></div>
      <div class="field-group">
        <label class="field-label" for="insp_osec_cond">Condition Expr (ƒ)</label>
        <div class="field-row"><input class="input-ctrl mono" id="insp_osec_cond" style="flex:1" value="${escapeHtml(node.conditionExpr || '')}" /><button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn">ƒ</button></div>
      </div>
    `;
  } else if (node.kind === 'math_const') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mc_kind">Constant Kind</label><select class="select-ctrl mono" id="insp_mc_kind">${(['literal', 'pi', 'tau', 'e', 'gravity', 'dt', 'vec2', 'vec3'] as const).map((k) => `<option value="${k}"${node.constKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_mc_x">Value X</label><input class="input-ctrl mono" id="insp_mc_x" type="number" step="any" value="${node.valueX}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mc_y">Value Y</label><input class="input-ctrl mono" id="insp_mc_y" type="number" step="any" value="${node.valueY ?? 0}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mc_unit">Unit</label><input class="input-ctrl mono" id="insp_mc_unit" value="${escapeHtml(node.unit || '')}" /></div>
      </div>
    `;
  } else if (node.kind === 'math_op') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_mo_op">Atomic Math Operation</label><select class="select-ctrl mono" id="insp_mo_op">${(['add', 'sub', 'mul', 'div', 'pow', 'sqrt', 'abs', 'sin', 'cos', 'atan2', 'min', 'max', 'clamp', 'lerp', 'vec2', 'vec3', 'dot', 'cross', 'norm', 'length'] as const).map((op) => `<option value="${op}"${node.op === op ? ' selected' : ''}>${op}</option>`).join('')}</select></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mo_a">Fallback A</label><input class="input-ctrl mono" id="insp_mo_a" value="${escapeHtml(node.aExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mo_b">Fallback B</label><input class="input-ctrl mono" id="insp_mo_b" value="${escapeHtml(node.bExpr || '')}" /></div>
      </div>
    `;
  } else if (node.kind === 'physics_force') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} atomic math sub-nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Force Math Sub-Program</button></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_pf_kind">Force Kind</label><select class="select-ctrl mono" id="insp_pf_kind">${(['gravity', 'spring', 'drag', 'wind', 'radial', 'custom_expr'] as const).map((k) => `<option value="${k}"${node.forceKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_pf_fy">Fy Expr</label><input class="input-ctrl mono" id="insp_pf_fy" value="${escapeHtml(node.fyExpr || '0')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_pf_fx">Fx Expr</label><input class="input-ctrl mono" id="insp_pf_fx" value="${escapeHtml(node.fxExpr || '0')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_pf_stiff">Stiffness</label><input class="input-ctrl mono" id="insp_pf_stiff" type="number" value="${node.stiffness ?? 18}" /></div>
      </div>
    `;
  } else if (node.kind === 'physics_body') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} kinematics sub-nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Kinematics Sub-Program</button></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_pb_mass">Mass</label><input class="input-ctrl mono" id="insp_pb_mass" type="number" step="0.1" value="${node.mass}" /></div>
        <div class="field-group"><label class="field-label" for="insp_pb_rest">Restitution [0..1]</label><input class="input-ctrl mono" id="insp_pb_rest" type="number" step="0.05" value="${node.restitution}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_pb_lbl">Label</label><input class="input-ctrl" id="insp_pb_lbl" value="${escapeHtml(node.label || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_pb_fill">Color</label><input class="input-ctrl mono" id="insp_pb_fill" value="${escapeHtml(node.fillHex)}" /></div>
      </div>
    `;
  } else if (node.kind === 'physics_world') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} world sub-program nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Physics World Sub-Program</button></div>
      <div class="field-group"><label class="field-label" for="insp_pw_title">World Title</label><input class="input-ctrl" id="insp_pw_title" value="${escapeHtml(node.title)}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_pw_g">Gravity Y</label><input class="input-ctrl mono" id="insp_pw_g" type="number" value="${node.gravityY}" /></div>
        <div class="field-group"><label class="field-label" for="insp_pw_damp">Damping</label><input class="input-ctrl mono" id="insp_pw_damp" type="number" step="0.001" value="${node.damping}" /></div>
      </div>
    `;
  } else if (node.kind === 'mesh_vertex_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mv_kind">Primitive</label><select class="select-ctrl mono" id="insp_mv_kind">${(['vertex', 'triangle', 'quad', 'extrude_ring', 'uv_point'] as const).map((k) => `<option value="${k}"${node.primKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_mv_col">Color</label><input class="input-ctrl mono" id="insp_mv_col" value="${escapeHtml(node.colorHex || '#38bdf8')}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mv_x">X</label><input class="input-ctrl mono" id="insp_mv_x" value="${escapeHtml(node.xExpr)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mv_y">Y</label><input class="input-ctrl mono" id="insp_mv_y" value="${escapeHtml(node.yExpr)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mv_z">Z</label><input class="input-ctrl mono" id="insp_mv_z" value="${escapeHtml(node.zExpr)}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_op_3d') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sh_op">Shader Op</label><select class="select-ctrl mono" id="insp_sh_op">${(['noise', 'fresnel', 'checker', 'gradient', 'mix_color', 'uv_scroll', 'rim_light'] as const).map((k) => `<option value="${k}"${node.shaderOp === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sh_sc">Scale</label><input class="input-ctrl mono" id="insp_sh_sc" value="${escapeHtml(node.scaleExpr)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sh_ca">Color A</label><input class="input-ctrl mono" id="insp_sh_ca" value="${escapeHtml(node.colorAHex)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sh_cb">Color B</label><input class="input-ctrl mono" id="insp_sh_cb" value="${escapeHtml(node.colorBHex)}" /></div>
      </div>
    `;
  } else if (node.kind === 'audio_osc') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_osc_k">Waveform</label><select class="select-ctrl mono" id="insp_osc_k">${(['sine', 'square', 'sawtooth', 'triangle', 'noise', 'adsr_env'] as const).map((k) => `<option value="${k}"${node.oscKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_osc_f">Freq (Hz)</label><input class="input-ctrl mono" id="insp_osc_f" value="${escapeHtml(node.freqExpr)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_osc_g">Gain Expr</label><input class="input-ctrl mono" id="insp_osc_g" value="${escapeHtml(node.gainExpr)}" /></div>
    `;
  } else if (node.kind === 'video_pixel_op') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_px_op">Pixel Op</label><select class="select-ctrl mono" id="insp_px_op">${(['channel_gain', 'threshold', 'invert', 'matrix_3x3', 'blend', 'vignette', 'scanline'] as const).map((k) => `<option value="${k}"${node.pixelOp === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_px_str">Strength</label><input class="input-ctrl mono" id="insp_px_str" value="${escapeHtml(node.strengthExpr)}" /></div>
      </div>
    `;
  } else if (node.kind === 'ribbon_command') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_rc_role">Role</label><select class="select-ctrl mono" id="insp_rc_role">${(['menu_item', 'qat_action', 'backstage_entry', 'gallery_item', 'separator'] as const).map((k) => `<option value="${k}"${node.role === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_rc_lbl">Label</label><input class="input-ctrl" id="insp_rc_lbl" value="${escapeHtml(node.label)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_rc_sc">Shortcut</label><input class="input-ctrl mono" id="insp_rc_sc" value="${escapeHtml(node.shortcut || '')}" /></div>
    `;
  } else if (node.kind === 'office_cell') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_oc_ref">Cell Ref (A1)</label><input class="input-ctrl mono" id="insp_oc_ref" value="${escapeHtml(node.cellRef)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_oc_val">Value</label><input class="input-ctrl mono" id="insp_oc_val" value="${escapeHtml(node.valueExpr)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_oc_fml">Excel Formula (=SUM…)</label><input class="input-ctrl mono" id="insp_oc_fml" value="${escapeHtml(node.formulaExpr || '')}" /></div>
    `;
  } else if (node.kind === 'office_run') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_or_txt">Run Text</label><textarea class="textarea-ctrl" id="insp_or_txt" rows="2">${escapeHtml(node.text)}</textarea></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_or_pt">Size (pt)</label><input class="input-ctrl mono" id="insp_or_pt" type="number" value="${node.fontSizePt ?? 12}" /></div>
        <div class="field-group"><label class="field-label" for="insp_or_col">Color</label><input class="input-ctrl mono" id="insp_or_col" value="${escapeHtml(node.colorHex || '#185abd')}" /></div>
      </div>
    `;
  } else if (node.kind === 'form_rule') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_fr_kind">Rule Kind</label><select class="select-ctrl mono" id="insp_fr_kind">${(['range', 'regex', 'required_if', 'cross_field', 'lean_prop'] as const).map((k) => `<option value="${k}"${node.ruleKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_fr_key">Target Field Key</label><input class="input-ctrl mono" id="insp_fr_key" value="${escapeHtml(node.targetFieldKey)}" /></div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_fr_expr">Formal Predicate (ƒ)</label>
        <div class="field-row"><input class="input-ctrl mono" id="insp_fr_expr" style="flex:1" value="${escapeHtml(node.expr)}" /><button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn">ƒ</button></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_fr_msg">Error Message</label><input class="input-ctrl" id="insp_fr_msg" value="${escapeHtml(node.errorMessage)}" /></div>
    `;
  } else if (node.kind === 'ui_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ua_kind">Atom Kind</label><select class="select-ctrl mono" id="insp_ua_kind">${(['box', 'span', 'flex_row', 'flex_col', 'svg_icon', 'spacer', 'portal_slot'] as const).map((k) => `<option value="${k}"${node.atomKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ua_bg">Bg Hex</label><input class="input-ctrl mono" id="insp_ua_bg" value="${escapeHtml(node.bgHex || '#0f172a')}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ua_txt">Text Content</label><input class="input-ctrl" id="insp_ua_txt" value="${escapeHtml(node.text || '')}" /></div>
    `;
  } else if (node.kind === 'schema_field') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sf_name">Field / Column Name</label><input class="input-ctrl mono" id="insp_sf_name" value="${escapeHtml(node.fieldName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sf_type">Field Type</label><select class="select-ctrl mono" id="insp_sf_type">${(['String', 'Nat', 'Int', 'Bool', 'Date', 'Json', 'Array', 'Ref'] as const).map((k) => `<option value="${k}"${node.fieldType === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sf_path">Nested Document Path</label><input class="input-ctrl mono" id="insp_sf_path" placeholder="e.g. profile.displayName" value="${escapeHtml(node.docPath || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sf_def">Default Value</label><input class="input-ctrl mono" id="insp_sf_def" value="${escapeHtml(node.defaultValue || '')}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-row"><input type="checkbox" id="insp_sf_pk"${node.primaryKey ? ' checked' : ''} /> Primary Key</label>
        <label class="checkbox-row"><input type="checkbox" id="insp_sf_auto"${node.autoIncrement ? ' checked' : ''} /> Auto-Inc</label>
        <label class="checkbox-row"><input type="checkbox" id="insp_sf_uniq"${node.unique ? ' checked' : ''} /> Unique</label>
        <label class="checkbox-row"><input type="checkbox" id="insp_sf_null"${node.nullable ? ' checked' : ''} /> Nullable</label>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_sf_val">Validation Expr (ƒ)</label>
        <div class="field-row"><input class="input-ctrl mono" id="insp_sf_val" style="flex:1" value="${escapeHtml(node.validationExpr || '')}" /><button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn">ƒ</button></div>
      </div>
    `;
  } else if (node.kind === 'schema_relation') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sr_kind">Relation Kind</label><select class="select-ctrl mono" id="insp_sr_kind">${(['one_to_many', 'many_to_one', 'one_to_one', 'many_to_many', 'embed_doc', 'ref_id'] as const).map((k) => `<option value="${k}"${node.relationKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sr_del">On Delete</label><select class="select-ctrl mono" id="insp_sr_del">${(['restrict', 'cascade', 'set_null'] as const).map((k) => `<option value="${k}"${node.onDelete === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sr_src">Source Field</label><input class="input-ctrl mono" id="insp_sr_src" value="${escapeHtml(node.sourceField)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sr_tbl">Target Table</label><input class="input-ctrl mono" id="insp_sr_tbl" value="${escapeHtml(node.targetTable)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sr_tgt">Target Field</label><input class="input-ctrl mono" id="insp_sr_tgt" value="${escapeHtml(node.targetField)}" /></div>
      </div>
    `;
  } else if (node.kind === 'schema_index') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_si_kind">Index / Constraint</label><select class="select-ctrl mono" id="insp_si_kind">${(['btree', 'unique', 'fulltext', 'gin_json', 'ttl', 'check_expr'] as const).map((k) => `<option value="${k}"${node.indexKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_si_name">Index Name</label><input class="input-ctrl mono" id="insp_si_name" value="${escapeHtml(node.indexName)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_si_flds">Fields (comma-separated)</label><input class="input-ctrl mono" id="insp_si_flds" value="${escapeHtml(node.fieldsCsv || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_si_ttl">TTL (sec)</label><input class="input-ctrl mono" id="insp_si_ttl" type="number" value="${node.ttlSeconds ?? ''}" /></div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_si_chk">CHECK Expr (ƒ)</label>
        <div class="field-row"><input class="input-ctrl mono" id="insp_si_chk" style="flex:1" value="${escapeHtml(node.checkExpr || '')}" /><button type="button" class="btn btn-sm btn-primary" id="inspOpenLogicBtn">ƒ</button></div>
      </div>
    `;
  } else if (node.kind === 'data_seed') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sd_pat">Generator Pattern</label><select class="select-ctrl mono" id="insp_sd_pat">${(['static', 'sequential', 'realistic_virtual'] as const).map((k) => `<option value="${k}"${node.generatorPattern === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sd_cnt">Virtual Count</label><input class="input-ctrl mono" id="insp_sd_cnt" type="number" value="${node.virtualCount ?? 5}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_sd_json">Seed Rows (JSON Array)</label><textarea class="textarea-ctrl mono" id="insp_sd_json" rows="4">${escapeHtml(JSON.stringify(node.rows || [], null, 2))}</textarea></div>
    `;
  } else if (node.kind === 'data_schema') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} atomic schema sub-nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Table / Collection Schema Sub-Program</button></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dsc_tbl">Table / Collection</label><input class="input-ctrl mono" id="insp_dsc_tbl" value="${escapeHtml(node.tableName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dsc_mod">Schema Model</label><select class="select-ctrl mono" id="insp_dsc_mod">${(['relational', 'document', 'key_value', 'graph'] as const).map((k) => `<option value="${k}"${node.schemaModel === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dsc_ns">Namespace / Schema</label><input class="input-ctrl mono" id="insp_dsc_ns" value="${escapeHtml(node.namespace || 'public')}" /></div>
    `;
  } else if (node.kind === 'custom_datasource') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} database sub-program nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit Custom Data Source Sub-Program</button></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cds_drv">Driver / Engine</label><select class="select-ctrl mono" id="insp_cds_drv">${(['virtual_memory', 'local_storage', 'indexed_db', 'sqlite', 'postgres', 'mysql', 'sqlserver', 'ms_access', 'mongodb', 'firestore', 'dynamodb', 'custom_adapter'] as const).map((k) => `<option value="${k}"${node.driverKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_cds_mode">Execution Mode</label><select class="select-ctrl mono" id="insp_cds_mode">${(['virtual', 'local_browser', 'init_script', 'live_connector'] as const).map((k) => `<option value="${k}"${node.executionMode === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cds_db">Database Name</label><input class="input-ctrl mono" id="insp_cds_db" value="${escapeHtml(node.databaseName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_cds_adp">Custom Adapter ID</label><input class="input-ctrl mono" id="insp_cds_adp" value="${escapeHtml(node.adapterId)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_cds_uri">Connection URI / Storage Key</label><input class="input-ctrl mono" id="insp_cds_uri" value="${escapeHtml(node.connectionUri)}" /></div>
      <div class="field-group"><label class="field-label" for="insp_cds_cfg">Plugin Config JSON</label><textarea class="textarea-ctrl mono" id="insp_cds_cfg" rows="2">${escapeHtml(node.pluginConfigJson || '{}')}</textarea></div>
    `;
  } else if (node.kind === 'data_migration') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} migration sub-nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit DB Build / Init Sub-Program</button></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dm_ver">Version</label><input class="input-ctrl mono" id="insp_dm_ver" value="${escapeHtml(node.version)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dm_dl">Target Dialect</label><select class="select-ctrl mono" id="insp_dm_dl">${(['postgres', 'sqlite', 'mysql', 'sqlserver', 'ms_access', 'mongodb', 'firestore', 'dynamodb', 'indexed_db', 'virtual_memory', 'local_storage', 'custom_adapter'] as const).map((k) => `<option value="${k}"${node.targetDialect === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <label class="checkbox-row"><input type="checkbox" id="insp_dm_seed"${node.includeSeedData ? ' checked' : ''} /> Include Seed Data</label>
        <label class="checkbox-row"><input type="checkbox" id="insp_dm_drop"${node.dropIfExists ? ' checked' : ''} /> DROP IF EXISTS</label>
      </div>
    `;
  } else if (node.kind === 'db_workbench') {
    fieldsHtml += `
      <div class="subprogram-stats"><span>${node.subGraph?.nodes.length ?? 0} workbench sub-nodes</span></div>
      <div class="field-row"><button type="button" class="btn btn-primary" id="inspEnterSubBtn" style="flex:1">↗ Edit DB Workbench Sub-Program</button></div>
      <div class="field-group"><label class="field-label" for="insp_dbw_title">Workbench Title</label><input class="input-ctrl" id="insp_dbw_title" value="${escapeHtml(node.title)}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dbw_tab">Default Tab</label><select class="select-ctrl mono" id="insp_dbw_tab">${(['tables', 'schema', 'init_script', 'adapters'] as const).map((k) => `<option value="${k}"${node.defaultTab === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_dbw_acc">Accent Hex</label><input class="input-ctrl mono" id="insp_dbw_acc" value="${escapeHtml(node.accentHex || '#38bdf8')}" /></div>
      </div>
      <div class="field-row">
        <label class="checkbox-row"><input type="checkbox" id="insp_dbw_crud"${node.allowCrud ? ' checked' : ''} /> Allow CRUD</label>
        <label class="checkbox-row"><input type="checkbox" id="insp_dbw_json"${node.showDocumentJson ? ' checked' : ''} /> JSON Tree</label>
      </div>
    `;
  } else if (node.kind === 'fsm_state_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_fsm_st">State Key</label><input class="input-ctrl mono" id="insp_fsm_st" value="${escapeHtml(node.stateKey)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_fsm_ev">Event</label><input class="input-ctrl mono" id="insp_fsm_ev" value="${escapeHtml(node.eventName)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_fsm_tgt">Target State</label><input class="input-ctrl mono" id="insp_fsm_tgt" value="${escapeHtml(node.targetState)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_fsm_grd">Guard Expr (ƒ)</label><input class="input-ctrl mono" id="insp_fsm_grd" value="${escapeHtml(node.guardExpr || '')}" /></div>
      </div>
    `;
  } else if (node.kind === 'query_op_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_qo_kind">Operator</label><select class="select-ctrl mono" id="insp_qo_kind">${(['filter', 'sort', 'project', 'join', 'aggregate', 'limit', 'map'] as const).map((k) => `<option value="${k}"${node.opKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_qo_fld">Field Expr</label><input class="input-ctrl mono" id="insp_qo_fld" value="${escapeHtml(node.fieldExpr)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_qo_cond">Condition (ƒ)</label><input class="input-ctrl mono" id="insp_qo_cond" value="${escapeHtml(node.conditionExpr || '')}" /></div>
        <div class="field-group"><label class="field-label" for="insp_qo_lim">Limit</label><input class="input-ctrl mono" id="insp_qo_lim" type="number" value="${node.limitCount ?? 50}" /></div>
      </div>
    `;
  } else if (node.kind === 'style_prop_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sp_kind">Prop Kind</label><select class="select-ctrl mono" id="insp_sp_kind">${(['bg', 'fg', 'padding', 'radius', 'font_size', 'border', 'shadow', 'i18n_entry', 'token_alias'] as const).map((k) => `<option value="${k}"${node.propKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sp_key">CSS / Token Key</label><input class="input-ctrl mono" id="insp_sp_key" value="${escapeHtml(node.propKey)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_sp_val">Value</label><input class="input-ctrl mono" id="insp_sp_val" value="${escapeHtml(node.propValue)}" /></div>
    `;
  } else if (node.kind === 'ui_event_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ue_kind">Event Kind</label><select class="select-ctrl mono" id="insp_ue_kind">${(['click', 'input', 'change', 'keydown', 'pointer', 'aria_attr', 'state_bind'] as const).map((k) => `<option value="${k}"${node.eventKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ue_port">Target Port</label><input class="input-ctrl mono" id="insp_ue_port" value="${escapeHtml(node.targetPort)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ue_hdl">Handler Expr (ƒ)</label><input class="input-ctrl mono" id="insp_ue_hdl" value="${escapeHtml(node.handlerExpr)}" /></div>
    `;
  } else if (node.kind === 'chart_series_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cs_kind">Mark Kind</label><select class="select-ctrl mono" id="insp_cs_kind">${(['bar_mark', 'line_mark', 'point_mark', 'arc_slice', 'axis_tick', 'legend_item'] as const).map((k) => `<option value="${k}"${node.markKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_cs_col">Color Hex</label><input class="input-ctrl mono" id="insp_cs_col" value="${escapeHtml(node.colorHex)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_cs_key">Series Key</label><input class="input-ctrl mono" id="insp_cs_key" value="${escapeHtml(node.seriesKey)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_cs_val">Value Expr</label><input class="input-ctrl mono" id="insp_cs_val" value="${escapeHtml(node.valueExpr)}" /></div>
      </div>
    `;
  } else if (node.kind === 'lean_axiom_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_la_kind">Atom Kind</label><select class="select-ctrl mono" id="insp_la_kind">${(['term', 'hypothesis', 'tactic_step', 'axiom', 'field_decl', 'ctor_decl'] as const).map((k) => `<option value="${k}"${node.atomKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_la_sym">Symbol</label><input class="input-ctrl mono" id="insp_la_sym" value="${escapeHtml(node.symbolName)}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_la_expr">Lean 4 Expr / Tactic</label><input class="input-ctrl mono" id="insp_la_expr" value="${escapeHtml(node.leanExpr)}" /></div>
    `;
  } else if (node.kind === 'audio_sample_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_as_kind">Sample Atom</label><select class="select-ctrl mono" id="insp_as_kind">${(['pcm_frame', 'biquad_tap', 'delay_line', 'cue_marker', 'fft_bin'] as const).map((k) => `<option value="${k}"${node.atomKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_as_sr">Sample Rate (Hz)</label><input class="input-ctrl mono" id="insp_as_sr" type="number" value="${node.sampleRateHz}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_as_prm">Param Expr</label><input class="input-ctrl mono" id="insp_as_prm" value="${escapeHtml(node.paramExpr)}" /></div>
    `;
  } else if (node.kind === 'video_frame_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_vf_kind">Frame Atom</label><select class="select-ctrl mono" id="insp_vf_kind">${(['keyframe', 'rgba_layer', 'blend_pass', 'chroma_mask', 'timecode_cue'] as const).map((k) => `<option value="${k}"${node.atomKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_vf_idx">Frame #</label><input class="input-ctrl mono" id="insp_vf_idx" type="number" value="${node.frameIndex}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_vf_op">Opacity Expr</label><input class="input-ctrl mono" id="insp_vf_op" value="${escapeHtml(node.opacityExpr)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_vf_bl">Blend Mode</label><select class="select-ctrl mono" id="insp_vf_bl">${(['normal', 'multiply', 'screen', 'overlay'] as const).map((k) => `<option value="${k}"${(node.blendMode || 'normal') === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
    `;
  } else if (node.kind === 'dcs_tag_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dt_id">Tag ID</label><input class="input-ctrl mono" id="insp_dt_id" value="${escapeHtml(node.tagId)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dt_io">I/O Kind</label><select class="select-ctrl mono" id="insp_dt_io">${(['AI', 'AO', 'DI', 'DO', 'CALC', 'TOTALIZER'] as const).map((k) => `<option value="${k}"${node.ioKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dt_min">Eng Min</label><input class="input-ctrl mono" id="insp_dt_min" type="number" step="any" value="${node.engMin}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dt_max">Eng Max</label><input class="input-ctrl mono" id="insp_dt_max" type="number" step="any" value="${node.engMax}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dt_unit">Unit</label><input class="input-ctrl mono" id="insp_dt_unit" value="${escapeHtml(node.unit)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dt_init">Init Value</label><input class="input-ctrl mono" id="insp_dt_init" type="number" step="any" value="${node.initValue}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dt_tau">Filter τ (s)</label><input class="input-ctrl mono" id="insp_dt_tau" type="number" step="0.1" value="${node.filterTauSec}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_signal_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ds_op">DSP Op</label><select class="select-ctrl mono" id="insp_ds_op">${(['lead_lag', 'first_order_lag', 'integrator', 'derivative', 'dead_time', 'rate_limiter', 'clamp_limit', 'scale_linear', 'high_select', 'low_select', 'median_3', 'sqrt_flow', 'ramp_gen', 'step_gen', 'sine_disturb', 'pulse_pwm'] as const).map((k) => `<option value="${k}"${node.opKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ds_gain">Gain</label><input class="input-ctrl mono" id="insp_ds_gain" type="number" step="0.1" value="${node.gain}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ds_tau">Tau (s)</label><input class="input-ctrl mono" id="insp_ds_tau" type="number" step="0.1" value="${node.tauSec}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ds_bias">Bias</label><input class="input-ctrl mono" id="insp_ds_bias" type="number" step="0.1" value="${node.bias ?? 0}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_interlock_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_di_id">Interlock ID</label><input class="input-ctrl mono" id="insp_di_id" value="${escapeHtml(node.interlockId)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_di_sil">SIL Level</label><select class="select-ctrl mono" id="insp_di_sil">${(['SIL1', 'SIL2', 'SIL3', 'BPCS'] as const).map((k) => `<option value="${k}"${node.silLevel === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_di_logic">Logic Kind</label><select class="select-ctrl mono" id="insp_di_logic">${(['interlock_and', 'interlock_or', 'voting_2oo3', 'trip_latch', 'ton_delay', 'tof_delay', 'first_out', 'bypass_gate'] as const).map((k) => `<option value="${k}"${node.logicKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_di_safe">Safe Output</label><input class="input-ctrl mono" id="insp_di_safe" type="number" step="any" value="${node.safeOutput}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_di_expr">Trip Expression</label><input class="input-ctrl mono" id="insp_di_expr" value="${escapeHtml(node.expr)}" /></div>
    `;
  } else if (node.kind === 'dcs_alarm_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_da_id">Alarm ID</label><input class="input-ctrl mono" id="insp_da_id" value="${escapeHtml(node.alarmId)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_da_tag">Tag Ref</label><input class="input-ctrl mono" id="insp_da_tag" value="${escapeHtml(node.tagRef)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_da_cond">Condition</label><select class="select-ctrl mono" id="insp_da_cond">${(['HIHI', 'HI', 'LO', 'LOLO', 'DEV_HI', 'DEV_LO', 'ROC', 'BAD_QUALITY'] as const).map((k) => `<option value="${k}"${node.condition === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_da_pri">Priority</label><select class="select-ctrl mono" id="insp_da_pri">${(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'DIAG'] as const).map((k) => `<option value="${k}"${node.priority === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_da_lim">Limit</label><input class="input-ctrl mono" id="insp_da_lim" type="number" step="any" value="${node.limitValue}" /></div>
        <div class="field-group"><label class="field-label" for="insp_da_db">Deadband</label><input class="input-ctrl mono" id="insp_da_db" type="number" step="0.1" value="${node.deadband}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_da_msg">Message</label><input class="input-ctrl" id="insp_da_msg" value="${escapeHtml(node.message)}" /></div>
    `;
  } else if (node.kind === 'dcs_mimic_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dm_sym">Symbol Kind</label><select class="select-ctrl mono" id="insp_dm_sym">${(['vessel_tank', 'reactor_cstr', 'heat_exchanger', 'centrifugal_pump', 'control_valve', 'compressor', 'boiler_drum', 'distillation_col', 'pipe_segment', 'instrument_bubble', 'motor_drive', 'level_gauge'] as const).map((k) => `<option value="${k}"${node.symbolKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_dm_tag">Tag Ref</label><input class="input-ctrl mono" id="insp_dm_tag" value="${escapeHtml(node.tagRef)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dm_lbl">Label</label><input class="input-ctrl" id="insp_dm_lbl" value="${escapeHtml(node.label)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dm_px">X</label><input class="input-ctrl mono" id="insp_dm_px" type="number" value="${node.px}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dm_py">Y</label><input class="input-ctrl mono" id="insp_dm_py" type="number" value="${node.py}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_pid_controller') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dp_tag">Controller Tag</label><input class="input-ctrl mono" id="insp_dp_tag" value="${escapeHtml(node.controllerTag)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dp_mode">Mode</label><select class="select-ctrl mono" id="insp_dp_mode">${(['MAN', 'AUTO', 'CAS', 'TRACK', 'TRIP'] as const).map((k) => `<option value="${k}"${node.mode === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dp_kp">Kp</label><input class="input-ctrl mono" id="insp_dp_kp" type="number" step="0.1" value="${node.kp}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dp_ti">Ti (s)</label><input class="input-ctrl mono" id="insp_dp_ti" type="number" step="0.5" value="${node.tiSec}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dp_td">Td (s)</label><input class="input-ctrl mono" id="insp_dp_td" type="number" step="0.1" value="${node.tdSec}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dp_sp">Setpoint (SP)</label><input class="input-ctrl mono" id="insp_dp_sp" type="number" step="0.5" value="${node.sp}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dp_mv">Manual MV (%)</label><input class="input-ctrl mono" id="insp_dp_mv" type="number" step="0.5" value="${node.mvManual}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_process_plant') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dpl_tag">Plant Tag</label><input class="input-ctrl mono" id="insp_dpl_tag" value="${escapeHtml(node.plantTag)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dpl_mod">Model</label><select class="select-ctrl mono" id="insp_dpl_mod">${(['fopdt', 'integrating_tank', 'cstr_reactor', 'heat_exchanger', 'boiler_drum', 'pipeline_flow'] as const).map((k) => `<option value="${k}"${node.modelKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dpl_k">Gain (K)</label><input class="input-ctrl mono" id="insp_dpl_k" type="number" step="0.1" value="${node.processGain}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dpl_tau">Tau (s)</label><input class="input-ctrl mono" id="insp_dpl_tau" type="number" step="0.5" value="${node.tauSec}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dpl_dt">Dead Time (s)</label><input class="input-ctrl mono" id="insp_dpl_dt" type="number" step="0.2" value="${node.deadTimeSec}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_control_loop') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dl_tag">Loop Tag</label><input class="input-ctrl mono" id="insp_dl_tag" value="${escapeHtml(node.loopTag)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dl_top">Topology</label><select class="select-ctrl mono" id="insp_dl_top">${(['closed_auto', 'closed_cascade', 'open_manual', 'open_feedforward', 'interlock_override'] as const).map((k) => `<option value="${k}"${node.topology === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dl_title">Title</label><input class="input-ctrl" id="insp_dl_title" value="${escapeHtml(node.title)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dl_scan">Scan (ms)</label><input class="input-ctrl mono" id="insp_dl_scan" type="number" value="${node.scanRateMs}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_historian') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dh_name">Historian</label><input class="input-ctrl" id="insp_dh_name" value="${escapeHtml(node.historianName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dh_dev">SDT Dev (±)</label><input class="input-ctrl mono" id="insp_dh_dev" type="number" step="0.05" value="${node.compressionDev}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dh_ret">Retention Pts</label><input class="input-ctrl mono" id="insp_dh_ret" type="number" value="${node.retentionPoints}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dh_rate">Sample (ms)</label><input class="input-ctrl mono" id="insp_dh_rate" type="number" value="${node.sampleRateMs}" /></div>
      </div>
    `;
  } else if (node.kind === 'dcs_mimic_screen') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_dms_id">Mimic ID</label><input class="input-ctrl mono" id="insp_dms_id" value="${escapeHtml(node.mimicId)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_dms_lvl">ISA-101 Level</label><select class="select-ctrl mono" id="insp_dms_lvl">${(['L1_Overview', 'L2_Area', 'L3_Unit', 'L4_Diagnostic'] as const).map((k) => `<option value="${k}"${node.level === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_dms_title">Screen Title</label><input class="input-ctrl" id="insp_dms_title" value="${escapeHtml(node.title)}" /></div>
    `;
  } else if (node.kind === 'hmi_dcs_console') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_hdc_title">Console Title</label><input class="input-ctrl" id="insp_hdc_title" value="${escapeHtml(node.title)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_hdc_plant">Plant Name</label><input class="input-ctrl" id="insp_hdc_plant" value="${escapeHtml(node.plantName)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_hdc_mode">Default Op Mode</label><select class="select-ctrl mono" id="insp_hdc_mode">${(['NORMAL_AUTO', 'OPEN_LOOP_MAN', 'CASCADE_OPT', 'MAINTENANCE_SIM', 'EMERGENCY_TRIP'] as const).map((k) => `<option value="${k}"${node.defaultOpMode === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_hdc_theme">HMI Theme</label><select class="select-ctrl mono" id="insp_hdc_theme">${(['isa101_gray', 'dark_control', 'high_contrast'] as const).map((k) => `<option value="${k}"${node.hmiTheme === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
    `;
  } else if (node.kind === 'hmi_trend_historian') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_hth_title">Trend Title</label><input class="input-ctrl" id="insp_hth_title" value="${escapeHtml(node.title)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_hth_win">Window (s)</label><input class="input-ctrl mono" id="insp_hth_win" type="number" value="${node.timeWindowSec}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_uniform_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_su_name">Uniform Name</label><input class="input-ctrl mono" id="insp_su_name" value="${escapeHtml(node.uniformName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_su_type">WGSL Type</label><select class="select-ctrl mono" id="insp_su_type">${(['f32', 'i32', 'u32', 'vec2<f32>', 'vec3<f32>', 'vec4<f32>', 'mat4x4<f32>', 'texture_2d<f32>', 'sampler'] as const).map((k) => `<option value="${k}"${node.wgslType === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_su_grp">@group</label><input class="input-ctrl mono" id="insp_su_grp" type="number" value="${node.groupIndex}" /></div>
        <div class="field-group"><label class="field-label" for="insp_su_bnd">@binding</label><input class="input-ctrl mono" id="insp_su_bnd" type="number" value="${node.bindingIndex}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_su_def">Default Value</label><input class="input-ctrl mono" id="insp_su_def" value="${escapeHtml(node.defaultValue)}" /></div>
    `;
  } else if (node.kind === 'shader_expr_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_se_op">WGSL Op</label><select class="select-ctrl mono" id="insp_se_op">${(['add', 'sub', 'mul', 'div', 'mix', 'clamp', 'smoothstep', 'dot', 'cross', 'normalize', 'length', 'sin', 'cos', 'pow', 'sqrt', 'sdf_circle', 'sdf_box', 'fbm_noise', 'fresnel', 'vec4_pack'] as const).map((k) => `<option value="${k}"${node.opKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_se_var">Output Var</label><input class="input-ctrl mono" id="insp_se_var" value="${escapeHtml(node.outputVar)}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_se_a">Arg A</label><input class="input-ctrl mono" id="insp_se_a" value="${escapeHtml(node.argA)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_se_b">Arg B</label><input class="input-ctrl mono" id="insp_se_b" value="${escapeHtml(node.argB || '')}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_vertex_attr_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sva_name">Attr Name</label><input class="input-ctrl mono" id="insp_sva_name" value="${escapeHtml(node.attrName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sva_loc">@location</label><input class="input-ctrl mono" id="insp_sva_loc" type="number" value="${node.location}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_sva_fmt">Format</label><select class="select-ctrl mono" id="insp_sva_fmt">${(['float32x2', 'float32x3', 'float32x4', 'uint32'] as const).map((k) => `<option value="${k}"${node.format === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
    `;
  } else if (node.kind === 'shader_buffer_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sb_name">Buffer Name</label><input class="input-ctrl mono" id="insp_sb_name" value="${escapeHtml(node.bufferName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sb_cnt">Elements</label><input class="input-ctrl mono" id="insp_sb_cnt" type="number" value="${node.elementCount}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sb_acc">Access</label><select class="select-ctrl mono" id="insp_sb_acc">${(['read', 'read_write', 'uniform'] as const).map((k) => `<option value="${k}"${node.accessMode === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sb_bnd">@binding</label><input class="input-ctrl mono" id="insp_sb_bnd" type="number" value="${node.bindingIndex}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_workgroup_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sw_x">Size X</label><input class="input-ctrl mono" id="insp_sw_x" type="number" value="${node.sizeX}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sw_y">Size Y</label><input class="input-ctrl mono" id="insp_sw_y" type="number" value="${node.sizeY}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sw_z">Size Z</label><input class="input-ctrl mono" id="insp_sw_z" type="number" value="${node.sizeZ}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_sw_mem">Shared Mem (Bytes ≤ 16384)</label><input class="input-ctrl mono" id="insp_sw_mem" type="number" value="${node.sharedMemBytes}" /></div>
    `;
  } else if (node.kind === 'shader_vertex_stage') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_svs_ep">Entry Point</label><input class="input-ctrl mono" id="insp_svs_ep" value="${escapeHtml(node.entryPoint)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_svs_pr">Preset</label><select class="select-ctrl mono" id="insp_svs_pr">${(['ui_quad', 'wave_mesh', 'billboard_particles', 'orbit_3d', 'custom_wgsl'] as const).map((k) => `<option value="${k}"${node.preset === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_svs_amp">Displace Amp</label><input class="input-ctrl mono" id="insp_svs_amp" type="number" step="0.02" value="${node.displaceAmp}" /></div>
        <div class="field-group"><label class="field-label" for="insp_svs_frq">Freq</label><input class="input-ctrl mono" id="insp_svs_frq" type="number" step="0.2" value="${node.displaceFreq}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_fragment_stage') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sfs_pr">Pixel Preset</label><select class="select-ctrl mono" id="insp_sfs_pr">${(['hologram_ui_glass', 'sdf_neon_button', 'plasma_aurora', 'pbr_metallic', 'fluid_caustics', 'custom_wgsl'] as const).map((k) => `<option value="${k}"${node.preset === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sfs_int">Intensity</label><input class="input-ctrl mono" id="insp_sfs_int" type="number" step="0.1" value="${node.intensity}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sfs_c1">Primary Hex</label><input class="input-ctrl mono" id="insp_sfs_c1" value="${escapeHtml(node.primaryHex)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sfs_c2">Secondary Hex</label><input class="input-ctrl mono" id="insp_sfs_c2" value="${escapeHtml(node.secondaryHex)}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_compute_stage') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_scs_pr">Compute Kernel</label><select class="select-ctrl mono" id="insp_scs_pr">${(['physics_verlet_particles', 'nbody_attractor', 'reaction_diffusion', 'math_parallel_reduce', 'custom_wgsl'] as const).map((k) => `<option value="${k}"${node.preset === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_scs_g">Gravity Y</label><input class="input-ctrl mono" id="insp_scs_g" type="number" step="0.5" value="${node.gravityY}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_scs_d">Damping</label><input class="input-ctrl mono" id="insp_scs_d" type="number" step="0.005" value="${node.damping}" /></div>
        <div class="field-group"><label class="field-label" for="insp_scs_a">Attractor</label><input class="input-ctrl mono" id="insp_scs_a" type="number" step="0.2" value="${node.attractorStrength}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_pipeline') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sp_name">Pipeline Name</label><input class="input-ctrl mono" id="insp_sp_name" value="${escapeHtml(node.pipelineName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sp_kind">Kind</label><select class="select-ctrl mono" id="insp_sp_kind">${(['render', 'compute', 'render_compute_hybrid'] as const).map((k) => `<option value="${k}"${node.pipelineKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_sp_tgt">Default Format</label><select class="select-ctrl mono" id="insp_sp_tgt">${(['wgsl', 'webgl2_glsl', 'vulkan_glsl', 'hlsl', 'msl', 'spirv_asm'] as const).map((k) => `<option value="${k}"${node.defaultTarget === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
    `;
  } else if (node.kind === 'ui_shader_effect') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ufx_k">UI Effect</label><select class="select-ctrl mono" id="insp_ufx_k">${(['frosted_glass', 'holographic_border', 'ripple_wave', 'sdf_glow', 'chromatic_bloom', 'custom_pipeline'] as const).map((k) => `<option value="${k}"${node.effectKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_ufx_int">Intensity</label><input class="input-ctrl mono" id="insp_ufx_int" type="number" step="0.1" value="${node.intensity}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ufx_blur">Blur (px)</label><input class="input-ctrl mono" id="insp_ufx_blur" type="number" value="${node.blurPx}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ufx_acc">Accent Hex</label><input class="input-ctrl mono" id="insp_ufx_acc" value="${escapeHtml(node.accentHex)}" /></div>
      </div>
    `;
  } else if (node.kind === 'ui_shader_surface') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_uss_title">Surface Title</label><input class="input-ctrl" id="insp_uss_title" value="${escapeHtml(node.title)}" /></div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_uss_tgt">Default Format</label><select class="select-ctrl mono" id="insp_uss_tgt">${(['wgsl', 'webgl2_glsl', 'vulkan_glsl', 'hlsl', 'msl', 'spirv_asm'] as const).map((k) => `<option value="${k}"${node.defaultTarget === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_uss_h">Height (px)</label><input class="input-ctrl mono" id="insp_uss_h" type="number" value="${node.heightPx}" /></div>
      </div>
    `;
  } else if (node.kind === 'shader_compute_studio') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_scs_title">Lab Title</label><input class="input-ctrl" id="insp_scs_title" value="${escapeHtml(node.title)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_scs_cnt">Particles</label><input class="input-ctrl mono" id="insp_scs_cnt" type="number" value="${node.particleCount}" /></div>
      </div>
    `;
  } else if (node.kind === 'matrix_array_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mm_var">Var Name</label><input class="input-ctrl mono" id="insp_mm_var" value="${escapeHtml(node.varName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mm_gen">Generator</label><select class="select-ctrl mono" id="insp_mm_gen">${(['literal', 'zeros', 'ones', 'eye', 'linspace', 'rand', 'diag', 'magic', 'hilb'] as const).map((k) => `<option value="${k}"${node.generator === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mm_r">Rows</label><input class="input-ctrl mono" id="insp_mm_r" type="number" value="${node.rows}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mm_c">Cols</label><input class="input-ctrl mono" id="insp_mm_c" type="number" value="${node.cols}" /></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_mm_lit">Matrix Literal (Matrix Engine syntax)</label><input class="input-ctrl mono" id="insp_mm_lit" value="${escapeHtml(node.valuesLiteral)}" /></div>
    `;
  } else if (node.kind === 'matrix_op_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mo_out">Output Var</label><input class="input-ctrl mono" id="insp_mo_out" value="${escapeHtml(node.outputVar)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mo_op">Matrix Op</label><select class="select-ctrl mono" id="insp_mo_op">${(['mtimes', 'times', 'plus', 'minus', 'rdivide', 'ldivide', 'transpose', 'inv', 'det', 'eig', 'svd', 'lu', 'qr', 'chol', 'fft', 'ifft', 'conv', 'filter', 'norm', 'dot', 'cross', 'sin', 'cos', 'exp', 'sqrt'] as const).map((k) => `<option value="${k}"${node.opKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mo_a">Arg A</label><input class="input-ctrl mono" id="insp_mo_a" value="${escapeHtml(node.argA)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mo_b">Arg B</label><input class="input-ctrl mono" id="insp_mo_b" value="${escapeHtml(node.argB || '')}" /></div>
      </div>
    `;
  } else if (node.kind === 'compute_gpu_kernel_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mgk_name">Kernel Name</label><input class="input-ctrl mono" id="insp_mgk_name" value="${escapeHtml(node.kernelName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mgk_kind">Kernel Kind</label><select class="select-ctrl mono" id="insp_mgk_kind">${(['gemm_tiled', 'fft_radix2', 'conv1d', 'rk4_batch_ode', 'vec_map_reduce', 'elementwise_simd', 'custom_wgsl'] as const).map((k) => `<option value="${k}"${node.kernelKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mgk_wx">WG X</label><input class="input-ctrl mono" id="insp_mgk_wx" type="number" value="${node.workgroupX}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mgk_tile">Tile</label><input class="input-ctrl mono" id="insp_mgk_tile" type="number" value="${node.tileSize}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mgk_batch">Batch</label><input class="input-ctrl mono" id="insp_mgk_batch" type="number" value="${node.batchCount}" /></div>
      </div>
    `;
  } else if (node.kind === 'matrix_script') {
    fieldsHtml += `
      <div class="field-group"><label class="field-label" for="insp_ms_name">Script File (.m)</label><input class="input-ctrl mono" id="insp_ms_name" value="${escapeHtml(node.scriptName)}" /></div>
      <div class="field-group"><label class="field-label" for="insp_ms_code">Matrix Engine Code</label><textarea class="input-ctrl mono" id="insp_ms_code" rows="6">${escapeHtml(node.code)}</textarea></div>
    `;
  } else if (node.kind === 'numeric_workspace') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_mws_name">Workspace</label><input class="input-ctrl mono" id="insp_mws_name" value="${escapeHtml(node.workspaceName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_mws_mem">Max MB</label><input class="input-ctrl mono" id="insp_mws_mem" type="number" value="${node.maxMemoryMb}" /></div>
      </div>
    `;
  } else if (node.kind === 'dynsys_signal_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ssig_name">Signal</label><input class="input-ctrl" id="insp_ssig_name" value="${escapeHtml(node.signalName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ssig_k">Source</label><select class="select-ctrl mono" id="insp_ssig_k">${(['step', 'sine', 'chirp', 'ramp', 'pulse', 'constant', 'band_limited_white_noise', 'from_workspace'] as const).map((k) => `<option value="${k}"${node.sourceKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ssig_amp">Amp</label><input class="input-ctrl mono" id="insp_ssig_amp" type="number" step="0.1" value="${node.amplitude}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ssig_f">Freq (Hz)</label><input class="input-ctrl mono" id="insp_ssig_f" type="number" step="0.1" value="${node.frequencyHz}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ssig_t">Step (s)</label><input class="input-ctrl mono" id="insp_ssig_t" type="number" step="0.1" value="${node.stepTime}" /></div>
      </div>
    `;
  } else if (node.kind === 'dynsys_block_atom') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sb_lbl">Block Label</label><input class="input-ctrl" id="insp_sb_lbl" value="${escapeHtml(node.blockLabel)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sb_k">Block Kind</label><select class="select-ctrl mono" id="insp_sb_k">${(['gain', 'sum', 'product', 'integrator', 'derivative', 'unit_delay', 'transfer_fcn', 'state_space', 'pid', 'saturation', 'dead_zone', 'rate_limiter', 'relay', 'switch', 'zero_order_hold', 'quantizer', 'lookup_1d'] as const).map((k) => `<option value="${k}"${node.blockKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sb_kp">Kp</label><input class="input-ctrl mono" id="insp_sb_kp" type="number" step="0.1" value="${node.kp}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sb_ki">Ki</label><input class="input-ctrl mono" id="insp_sb_ki" type="number" step="0.1" value="${node.ki}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sb_kd">Kd</label><input class="input-ctrl mono" id="insp_sb_kd" type="number" step="0.05" value="${node.kd}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sb_num">Num(s)</label><input class="input-ctrl mono" id="insp_sb_num" value="${escapeHtml(node.numCoeffs)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sb_den">Den(s)</label><input class="input-ctrl mono" id="insp_sb_den" value="${escapeHtml(node.denCoeffs)}" /></div>
      </div>
    `;
  } else if (node.kind === 'dynsys_subsystem') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ssub_name">Subsystem</label><input class="input-ctrl" id="insp_ssub_name" value="${escapeHtml(node.subsystemName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ssub_mode">Exec Mode</label><select class="select-ctrl mono" id="insp_ssub_mode">${(['virtual', 'atomic', 'triggered', 'enabled'] as const).map((k) => `<option value="${k}"${node.executionMode === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
      <div class="field-group"><label class="field-label" for="insp_ssub_mask">Mask Parameters</label><input class="input-ctrl mono" id="insp_ssub_mask" value="${escapeHtml(node.maskParams)}" /></div>
    `;
  } else if (node.kind === 'ode_solver') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sslv_k">ODE Solver</label><select class="select-ctrl mono" id="insp_sslv_k">${(['ode45_dormand_prince', 'ode4_rk4', 'ode23_bogacki', 'ode1_euler', 'ode15s_bdf_stiff', 'discrete_fixed'] as const).map((k) => `<option value="${k}"${node.solverKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field-group"><label class="field-label" for="insp_sslv_stop">Stop (s)</label><input class="input-ctrl mono" id="insp_sslv_stop" type="number" step="0.5" value="${node.stopTime}" /></div>
      </div>
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_sslv_dt">Step (s)</label><input class="input-ctrl mono" id="insp_sslv_dt" type="number" step="0.005" value="${node.fixedStep}" /></div>
        <div class="field-group"><label class="field-label" for="insp_sslv_batch">GPU Runs</label><input class="input-ctrl mono" id="insp_sslv_batch" type="number" value="${node.batchTrajectories}" /></div>
      </div>
    `;
  } else if (node.kind === 'dynsys_model') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_smod_name">Model Name</label><input class="input-ctrl" id="insp_smod_name" value="${escapeHtml(node.modelName)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_smod_ts">Sample Time</label><input class="input-ctrl mono" id="insp_smod_ts" type="number" step="0.005" value="${node.sampleTime}" /></div>
      </div>
    `;
  } else if (node.kind === 'matrix_workbench_view') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_msv_title">Workbench Title</label><input class="input-ctrl" id="insp_msv_title" value="${escapeHtml(node.title)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_msv_plot">Default Plot</label><select class="select-ctrl mono" id="insp_msv_plot">${(['line', 'fft_spectrum', 'heatmap', 'bode'] as const).map((k) => `<option value="${k}"${node.defaultPlotKind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
    `;
  } else if (node.kind === 'dynsys_scope_view') {
    fieldsHtml += `
      <div class="field-row">
        <div class="field-group"><label class="field-label" for="insp_ssv_title">Scope Title</label><input class="input-ctrl" id="insp_ssv_title" value="${escapeHtml(node.title)}" /></div>
        <div class="field-group"><label class="field-label" for="insp_ssv_tab">Default Tab</label><select class="select-ctrl mono" id="insp_ssv_tab">${(['scope', 'fft', 'bode', 'wgsl'] as const).map((k) => `<option value="${k}"${node.defaultTab === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      </div>
    `;
  }

  // Universal Copy-on-Write Atomic Block Composition Card for EVERY Complex Block!
  if (isComplexNodeKind(node.kind) && node.kind !== 'group' && node.kind !== 'app_preview' && node.kind !== 'template_preview') {
    const cowDiff = diffAtomicBlockAgainstReference(node);
    const cowStatusColor = cowDiff.isCloned || cowDiff.isModified ? 'var(--signal-focus)' : 'var(--signal-success)';
    const cowBadge = cowDiff.isCloned || cowDiff.isModified
      ? `✎ Cloned & Editable (+${cowDiff.addedAtomIds.length} / ~${cowDiff.modifiedAtomIds.length} / -${cowDiff.removedAtomIds.length} vs Ref)`
      : `🔒 Shared Immutable Reference (O(1))`;
    fieldsHtml += `
      <div class="field-group" data-cow-panel="true" style="margin-top:6px;padding:7px 8px;border-radius:var(--radius-sm);border:1px solid var(--border-strong);background:var(--bg-850)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px">
          <span class="field-label" style="margin:0;color:var(--text-primary);font-weight:600">Atomic Block (Copy-on-Write)</span>
          <span style="font-size:10px;color:${cowStatusColor};font-weight:600;white-space:nowrap">${cowDiff.effectiveAtomCount} atoms</span>
        </div>
        <div data-cow-status="true" style="font-size:10px;color:${cowStatusColor};margin-bottom:4px">${escapeHtml(cowBadge)}</div>
        <div style="font-size:10px;color:var(--text-secondary);margin-bottom:6px">Original Ref: <code>${escapeHtml(cowDiff.referencePrototypeId)}</code> (immutable)</div>
        <div class="field-row" style="gap:4px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm btn-primary" id="inspCowCloneEditBtn" style="flex:1">⧉ Clone &amp; Edit Atoms ↗</button>
          <button type="button" class="btn btn-sm" id="inspCowForkVariantBtn" title="Save modified atomic graph as a new reusable O(1) prototype variant">★ Save Variant</button>
          ${cowDiff.isCloned || cowDiff.isModified ? `<button type="button" class="btn btn-sm" id="inspCowResetRefBtn" title="Revert to untouched original reference prototype">↺ Reset Ref</button>` : ''}
        </div>
      </div>
    `;
  }

  const connectedEdges = state.edges.filter((e) => e.fromNode === node.id || e.toNode === node.id);
  const edgesHtml = connectedEdges.length
    ? connectedEdges
        .map((e) => {
          const fn = getNodeById(state.nodes, e.fromNode);
          const tn = getNodeById(state.nodes, e.toNode);
          const isErr = state.invalidEdgeIds.has(e.id);
          return `
            <div class="edge-item${isErr ? ' edge-err' : ''}">
              <span class="edge-item-text" title="${escapeHtml(fn?.name)}.${escapeHtml(e.fromPort)} → ${escapeHtml(tn?.name)}.${escapeHtml(e.toPort)}">
                ${escapeHtml(fn?.name)}.${escapeHtml(e.fromPort)} → ${escapeHtml(tn?.name)}.${escapeHtml(e.toPort)}
              </span>
              <button type="button" class="unlink-btn" data-unlink-edge="${e.id}" title="Unlink edge">×</button>
            </div>`;
        })
        .join('')
    : `<div style="font-size:11px;color:var(--text-muted)">No connected wires</div>`;

  const hasBp = state.debug.breakpoints.has(node.id);
  const srcRec = state.debug.sourceMap?.nodeToLines.get(node.id);
  const navBarHtml =
    node.kind !== 'group' && node.kind !== 'reroute'
      ? `<div class="insp-debug-strip">
          <button type="button" class="dbg-link-pill${hasBp ? ' bp-on' : ''}" id="inspToggleBpBtn" title="Toggle debugger breakpoint (F9)">${hasBp ? '● BP On' : '○ BP'}</button>
          ${srcRec?.lean.length ? `<button type="button" class="dbg-link-pill" data-insp-code="lean" title="Jump to Lean 4 line ${srcRec.lean[0]}">${renderIcon('leanLambda', { size: 11 })} :${srcRec.lean[0]}</button>` : ''}
          ${srcRec?.html.length ? `<button type="button" class="dbg-link-pill" data-insp-code="html" title="Jump to HTML line ${srcRec.html[0]}">${renderIcon('htmlCode', { size: 11 })} :${srcRec.html[0]}</button>` : ''}
          ${srcRec?.tsx.length ? `<button type="button" class="dbg-link-pill" data-insp-code="tsx" title="Jump to React TSX line ${srcRec.tsx[0]}">${renderIcon('reactAtom', { size: 11 })} :${srcRec.tsx[0]}</button>` : ''}
          <button type="button" class="dbg-link-pill" id="inspFlashUiBtn" title="Highlight connected element(s) in Live Preview">${renderIcon('play', { size: 10 })} UI</button>
        </div>`
      : '';

  // Universal Size & Layout Panel for EVERY resizable node (including App Preview, Template Preview, Group & Standard Nodes)
  const sizeConstraints = getNodeSizeConstraints(node);
  const effSize = getEffectiveNodeSize(node);
  let sizeLayoutHtml = '';
  if (sizeConstraints.resizable) {
    const isPreviewNode = node.kind === 'app_preview' || node.kind === 'template_preview';
    const displayW = isPreviewNode ? Math.round(node.width ?? node.previewWidth) : effSize.width;
    const displayH = isPreviewNode ? Math.round(node.previewHeight) : effSize.height;
    const heightLabel = isPreviewNode ? 'Viewport H' : 'Height';
    const minHInput = node.kind === 'app_preview' ? 140 : node.kind === 'template_preview' ? 110 : sizeConstraints.minHeight;
    const maxHInput = node.kind === 'app_preview' ? 1000 : node.kind === 'template_preview' ? 760 : sizeConstraints.maxHeight;
    const curMode: NodeSizingMode = effSize.sizingMode;
    const presetDefs =
      node.kind === 'app_preview'
        ? APP_PREVIEW_VIEWPORT_PRESETS
        : node.kind === 'template_preview'
          ? TEMPLATE_PREVIEW_VIEWPORT_PRESETS
          : null;
    const curPreset = isPreviewNode ? node.viewportPreset || 'custom' : 'custom';

    sizeLayoutHtml = `
      <div class="field-group" style="border-top:1px solid var(--border);padding-top:8px;margin-top:6px;">
        <label class="field-label">Size &amp; Layout <span class="field-hint">${effSize.width}×${effSize.height}px</span></label>
        <div class="size-mode-seg" role="group" aria-label="Node Sizing Mode">
          ${(['hug', 'auto', 'fixed'] as NodeSizingMode[])
            .map(
              (m) =>
                `<button type="button" class="btn btn-sm${curMode === m ? ' btn-primary' : ''}" data-size-mode="${m}" title="${
                  m === 'hug' ? 'Hug natural content size' : m === 'auto' ? 'Auto-size to content & labels' : 'Fixed explicit dimensions'
                }">${m === 'hug' ? 'Hug' : m === 'auto' ? 'Auto' : 'Fixed'}</button>`
            )
            .join('')}
        </div>
        ${
          presetDefs
            ? `<div class="size-preset-grid" role="group" aria-label="Viewport Size Presets">
                ${presetDefs
                  .map(
                    (p) =>
                      `<button type="button" class="btn btn-sm${curPreset === p.id ? ' btn-primary' : ''}" data-vp-preset="${p.id}" title="${escapeHtml(p.label)}">${escapeHtml(p.shortLabel)}</button>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div class="size-dim-grid">
          <div class="field-group" style="margin:0">
            <label class="field-label" for="insp_sizeW">Width</label>
            <input class="input-ctrl mono" id="insp_sizeW" type="number" min="${sizeConstraints.minWidth}" max="${sizeConstraints.maxWidth}" value="${displayW}"${node.sizeLocked ? ' disabled' : ''} />
          </div>
          <button type="button" class="btn btn-sm size-ratio-btn${node.aspectRatioLocked ? ' active' : ''}" id="inspToggleRatioBtn" title="${node.aspectRatioLocked ? 'Aspect ratio locked (click to unlock)' : 'Lock aspect ratio (or hold Shift while dragging)'}">${renderIcon(node.aspectRatioLocked ? 'lock' : 'unlock', { size: 12 })}</button>
          <div class="field-group" style="margin:0">
            <label class="field-label" for="insp_sizeH">${heightLabel}</label>
            <input class="input-ctrl mono" id="insp_sizeH" type="number" min="${minHInput}" max="${maxHInput}" value="${displayH}"${node.sizeLocked ? ' disabled' : ''} />
          </div>
        </div>
        ${
          node.kind === 'app_preview'
            ? `<div class="field-group" style="margin-top:6px;margin-bottom:0">
                <label class="field-label" for="insp_apResizeFit">Resize Behavior</label>
                <select class="select-ctrl" id="insp_apResizeFit">
                  <option value="reflow"${(node.resizeFitMode || 'reflow') === 'reflow' ? ' selected' : ''}>Reflow Responsive Container</option>
                  <option value="scale"${node.resizeFitMode === 'scale' ? ' selected' : ''}>Scale Proportionally (Zoom-to-Fit)</option>
                </select>
              </div>`
            : ''
        }
        <div class="size-action-row">
          <button type="button" class="btn btn-sm" id="inspFitContentBtn" title="Auto-fit this node to its live content"${node.sizeLocked ? ' disabled' : ''}>${renderIcon('fit', { size: 11 })} Fit Content</button>
          <button type="button" class="btn btn-sm" id="inspResetSizeBtn" title="Reset back to default Hug size"${node.sizeLocked ? ' disabled' : ''}>${renderIcon('refresh', { size: 11 })} Reset</button>
          <button type="button" class="btn btn-sm${node.sizeLocked ? ' btn-primary' : ''}" id="inspLockSizeBtn" title="Prevent accidental drag or bulk auto-resize">${node.sizeLocked ? '🔐 Locked' : '🔓 Lock'}</button>
        </div>
        <details style="margin-top:6px">
          <summary style="font-size:10.5px;color:var(--text-muted);cursor:pointer">Min / Max Constraints</summary>
          <div class="multi-ops-grid" style="margin-top:4px">
            <div class="field-group" style="margin:0">
              <label class="field-label" for="insp_minW">Min W</label>
              <input class="input-ctrl mono" id="insp_minW" type="number" placeholder="${sizeConstraints.minWidth}" value="${node.minWidth ?? ''}" />
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label" for="insp_maxW">Max W</label>
              <input class="input-ctrl mono" id="insp_maxW" type="number" placeholder="${sizeConstraints.maxWidth}" value="${node.maxWidth ?? ''}" />
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label" for="insp_minH">Min H</label>
              <input class="input-ctrl mono" id="insp_minH" type="number" placeholder="${sizeConstraints.minHeight}" value="${node.minHeight ?? ''}" />
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label" for="insp_maxH">Max H</label>
              <input class="input-ctrl mono" id="insp_maxH" type="number" placeholder="${sizeConstraints.maxHeight}" value="${node.maxHeight ?? ''}" />
            </div>
          </div>
        </details>
      </div>
    `;
  }

  panel.innerHTML = `
    <div class="section-header">
      <span class="section-title">Node Inspector</span>
      <span class="insp-header-actions">
        <button class="btn btn-sm insp-agent-btn" id="inspAskAgentBtn" type="button" title="Ask AI Agent about this node (Cmd/Ctrl+I)">${renderIcon('sparkle', { size: 11 })} Agent</button>
        <button class="btn btn-sm btn-danger" id="inspDeleteNodeBtn" type="button">Delete</button>
      </span>
    </div>
    <div class="inspector-node-banner">
      <span class="inspector-badge" style="display:inline-flex;align-items:center;gap:5px;background:var(--bg-800);color:var(--text-primary)">${renderNodeKindIcon(node.kind, { size: 13, className: 'insp-kind-ico', partKind: node.kind === 'tpl_part' ? node.partKind : undefined })}${escapeHtml(node.kind)}</span>
      <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted)">${escapeHtml(node.id)}</span>
    </div>
    ${navBarHtml}
    ${fieldsHtml}
    ${sizeLayoutHtml}
    ${
      node.kind !== 'group'
        ? `<div class="field-group" style="margin-top:4px;">
            <label class="field-label">Connected Edges <span class="field-hint">${connectedEdges.length}</span></label>
            <div class="edge-list">${edgesHtml}</div>
          </div>`
        : ''
    }
  `;

  const bindField = (elId: string, prop: string, onChangeExtra?: (raw: string) => void) => {
    const el = document.getElementById(elId) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
    if (!el) return;
    let recordedForFocus = false;
    el.addEventListener('focus', () => {
      recordedForFocus = false;
    });
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      if (!recordedForFocus || el.tagName === 'SELECT') {
        callbacks.recordHistory();
        recordedForFocus = true;
      }
      if (el instanceof HTMLInputElement && el.type === 'number') {
        const minAttr = el.min !== '' ? Number(el.min) : -Infinity;
        const parsed = Number(el.value);
        (node as unknown as Record<string, unknown>)[prop] = Number.isFinite(parsed) ? Math.max(minAttr, parsed) : 0;
      } else {
        (node as unknown as Record<string, unknown>)[prop] = el.value;
      }
      if (onChangeExtra) onChangeExtra(el.value);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: el.tagName !== 'SELECT' });
    });
  };

  const bindCheckbox = (elId: string, prop: string) => {
    const el = document.getElementById(elId) as HTMLInputElement | null;
    if (!el) return;
    el.addEventListener('change', () => {
      callbacks.recordHistory();
      (node as unknown as Record<string, unknown>)[prop] = el.checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  };

  bindField('insp_name', 'name', () => callbacks.syncRuntimeStateSchema(false));
  bindField('insp_leanType', 'leanType', () => {
    if (node.kind === 'state') {
      node.initValue = String(coerceInitValue(node.initValue, node.leanType));
      callbacks.syncRuntimeStateSchema(true);
    }
  });
  bindField('insp_initValue', 'initValue', () => callbacks.syncRuntimeStateSchema(true));
  bindField('insp_itemName', 'itemName');
  bindField('insp_expr', 'expr');
  bindField('insp_effectKind', 'effectKind');
  bindField('insp_payloadExpr', 'payloadExpr');
  bindField('insp_description', 'description');
  bindField('insp_channel', 'channel');
  bindField('insp_importedSymbol', 'importedSymbol');

  if (node.kind === 'module_ref') {
    const sel = document.getElementById('insp_targetModuleId') as HTMLSelectElement | null;
    sel?.addEventListener('change', () => {
      callbacks.recordHistory();
      const targetId = sel.value;
      const found = getAllModules(state.solution).find((x) => x.module.id === targetId);
      node.targetModuleId = targetId;
      node.targetProjectId = found?.project.id;
      node.targetModuleName = found?.module.name || 'UnlinkedModule';
      delete node.binding;
      const ex = found ? extractModuleExports(found.module)[0] : null;
      if (ex) {
        node.importedSymbol = ex.name;
        if (['Nat', 'Int', 'String', 'Bool'].includes(ex.portType)) {
          node.leanType = ex.portType as LeanType;
        }
      }
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.syncRuntimeStateSchema();
      callbacks.refreshAll({ rebuildPreview: true });
    });
    const binding = document.getElementById('insp_boundModuleNode') as HTMLSelectElement | null;
    binding?.addEventListener('change', () => {
      callbacks.recordHistory();
      const targetModule = getAllModules(state.solution).find((x) => x.module.id === node.targetModuleId)?.module;
      const target = targetModule?.graph.nodes.find((candidate) => candidate.id === binding.value);
      if (target) {
        node.importedSymbol = target.name;
        node.binding = { nodeId: target.id, ports: getNodePorts(target) };
      } else {
        delete node.binding;
      }
      callbacks.syncRuntimeStateSchema();
      callbacks.refreshAll({ rebuildPreview: true });
    });
    document.getElementById('inspOpenRefModBtn')?.addEventListener('click', () => {
      if (node.targetModuleId) callbacks.openModuleTab(node.targetModuleId);
    });
  }
  document.getElementById('inspJumpPortalBtn')?.addEventListener('click', () => callbacks.jumpToPortalPeer(node.id));
  if (node.kind === 'app_preview') {
    const sel = document.getElementById('insp_apTargetMod') as HTMLSelectElement | null;
    sel?.addEventListener('change', () => {
      callbacks.recordHistory();
      node.targetModuleId = sel.value;
      const found = getAllModules(state.solution).find((x) => x.module.id === sel.value);
      node.targetModuleName = found?.module.name || '';
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderInspector();
    });
    const sc = document.getElementById('insp_previewScale') as HTMLInputElement | null;
    sc?.addEventListener('input', () => {
      node.previewScale = Number(sc.value) || 0.78;
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
    });
    const inter = document.getElementById('insp_apInteractive') as HTMLInputElement | null;
    inter?.addEventListener('change', () => {
      node.interactive = inter.checked;
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
    });
    document.getElementById('inspOpenExplodeFromPreview')?.addEventListener('click', () =>
      callbacks.setCenterStageMode('explode')
    );
    document.getElementById('inspOpenOrbitFromPreview')?.addEventListener('click', () =>
      callbacks.setCenterStageMode('orbit3d')
    );
  }
  if (node.kind === 'template_preview') {
    const tplSel = document.getElementById('insp_tpTemplateId') as HTMLSelectElement | null;
    tplSel?.addEventListener('change', () => {
      callbacks.recordHistory();
      node.templateId = tplSel.value;
      const found = findAllControlTemplatesInWorkspace(state).find((t) => t.id === tplSel.value);
      node.templateName = found?.name || '';
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
    });
    const simSel = document.getElementById('insp_tpSimState') as HTMLSelectElement | null;
    simSel?.addEventListener('change', () => {
      node.simState = simSel.value as typeof node.simState;
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
    });
    const slotChk = document.getElementById('insp_tpSlotSample') as HTMLInputElement | null;
    slotChk?.addEventListener('change', () => {
      node.showSlotSample = slotChk.checked;
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
    });
  }
  // Universal Size & Layout event wiring (all resizable nodes)
  if (sizeConstraints.resizable) {
    const isPreviewNode = node.kind === 'app_preview' || node.kind === 'template_preview';
    const chromeH = node.kind === 'app_preview' ? APP_PREVIEW_CHROME_H : node.kind === 'template_preview' ? TPL_PREVIEW_CHROME_H : 0;

    panel.querySelectorAll<HTMLButtonElement>('[data-size-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.sizeMode as NodeSizingMode;
        callbacks.recordHistory();
        if (mode === 'hug') {
          resetNodeSizesOp(state.nodes, new Set([node.id]));
        } else if (mode === 'auto') {
          const hint = measureNodeLiveContentHint(node);
          const ideal = computeIntrinsicAutoSize(node, { density: 'comfortable', contentHint: hint, allNodes: state.nodes });
          setNodeSize(node, { width: ideal.width, height: ideal.height, sizingMode: 'auto' });
        } else {
          const cur = getEffectiveNodeSize(node);
          setNodeSize(node, { width: cur.width, height: cur.height, sizingMode: 'fixed' });
        }
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        callbacks.renderNodes();
        callbacks.renderEdges();
        callbacks.renderInspector();
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-vp-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isPreviewNode || node.sizeLocked) return;
        const presetId = btn.dataset.vpPreset as Exclude<PreviewViewportPreset, 'custom'>;
        callbacks.recordHistory();
        applyPreviewViewportPreset(node, presetId);
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        callbacks.renderNodes();
        callbacks.renderEdges();
        callbacks.renderInspector();
        showToast(`Applied ${presetId} preset (${node.previewWidth}×${node.previewHeight})`);
      });
    });

    const wInput = document.getElementById('insp_sizeW') as HTMLInputElement | null;
    const hInput = document.getElementById('insp_sizeH') as HTMLInputElement | null;
    let dimRecorded = false;
    wInput?.addEventListener('focus', () => { dimRecorded = false; });
    hInput?.addEventListener('focus', () => { dimRecorded = false; });

    const commitDimensions = (changedAxis: 'w' | 'h') => {
      if (node.sizeLocked || !wInput || !hInput) return;
      if (!dimRecorded) {
        callbacks.recordHistory();
        dimRecorded = true;
      }
      const prevEff = getEffectiveNodeSize(node);
      const prevDisplayW = isPreviewNode ? (node.width ?? node.previewWidth) : prevEff.width;
      const prevDisplayH = isPreviewNode ? node.previewHeight : prevEff.height;
      let nextW = Number(wInput.value) || prevDisplayW;
      let nextH = Number(hInput.value) || prevDisplayH;
      if (node.aspectRatioLocked && prevDisplayW > 0 && prevDisplayH > 0) {
        const ratio = prevDisplayW / prevDisplayH;
        if (changedAxis === 'w') {
          nextH = Math.round(nextW / ratio);
          hInput.value = String(nextH);
        } else {
          nextW = Math.round(nextH * ratio);
          wInput.value = String(nextW);
        }
      }
      setNodeSize(node, {
        width: nextW,
        height: isPreviewNode ? nextH + chromeH : nextH,
        sizingMode: 'fixed'
      });
      if (node.kind === 'app_preview' && node.resizeFitMode === 'scale') {
        node.previewScale = computePreviewCardScale(node, node.previewWidth);
      }
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderEdges();
    };

    wInput?.addEventListener('input', () => commitDimensions('w'));
    hInput?.addEventListener('input', () => commitDimensions('h'));

    document.getElementById('inspToggleRatioBtn')?.addEventListener('click', () => {
      callbacks.recordHistory();
      node.aspectRatioLocked = !node.aspectRatioLocked;
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderInspector();
      showToast(node.aspectRatioLocked ? 'Aspect ratio locked' : 'Aspect ratio unlocked');
    });

    const fitSel = document.getElementById('insp_apResizeFit') as HTMLSelectElement | null;
    fitSel?.addEventListener('change', () => {
      if (node.kind !== 'app_preview') return;
      callbacks.recordHistory();
      node.resizeFitMode = fitSel.value as PreviewResizeFitMode;
      if (node.resizeFitMode === 'scale') {
        node.previewScale = computePreviewCardScale(node, node.previewWidth);
      }
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderInspector();
    });

    document.getElementById('inspFitContentBtn')?.addEventListener('click', () => {
      if (node.sizeLocked) return;
      callbacks.recordHistory();
      const hint = measureNodeLiveContentHint(node);
      const ideal = computeIntrinsicAutoSize(node, { density: 'comfortable', contentHint: hint, allNodes: state.nodes });
      setNodeSize(node, { width: ideal.width, height: ideal.height, sizingMode: 'auto' });
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderInspector();
      showToast(`⊡ Fitted '${node.name}' to ${ideal.width}×${ideal.height}`);
    });

    document.getElementById('inspResetSizeBtn')?.addEventListener('click', () => {
      if (node.sizeLocked) return;
      callbacks.recordHistory();
      resetNodeSizesOp(state.nodes, new Set([node.id]));
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderInspector();
      showToast(`Reset '${node.name}' to default Hug size`);
    });

    document.getElementById('inspLockSizeBtn')?.addEventListener('click', () => {
      callbacks.recordHistory();
      node.sizeLocked = !node.sizeLocked;
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderInspector();
      showToast(node.sizeLocked ? `🔐 Locked size of '${node.name}'` : `🔓 Unlocked size of '${node.name}'`);
    });

    const bindConstraint = (elId: string, prop: 'minWidth' | 'maxWidth' | 'minHeight' | 'maxHeight') => {
      const inp = document.getElementById(elId) as HTMLInputElement | null;
      inp?.addEventListener('change', () => {
        callbacks.recordHistory();
        const trimmed = inp.value.trim();
        node[prop] = trimmed ? Math.max(40, Math.round(Number(trimmed))) : undefined;
        syncActiveSubProgramBack(state);
        syncActiveModuleToSolution(state);
        callbacks.renderNodes();
        callbacks.renderInspector();
      });
    };
    bindConstraint('insp_minW', 'minWidth');
    bindConstraint('insp_maxW', 'maxWidth');
    bindConstraint('insp_minH', 'minHeight');
    bindConstraint('insp_maxH', 'maxHeight');
  }

  bindField('insp_tag', 'tag');
  bindField('insp_layout', 'layout');
  bindField('insp_styleVariant', 'styleVariant');
  bindField('insp_direction', 'direction');
  bindField('insp_maxHeightPx', 'maxHeightPx');
  bindField('insp_showScrollbar', 'showScrollbar');
  bindField('insp_paddingPx', 'paddingPx');
  bindCheckbox('insp_showShadows', 'showShadows');
  bindCheckbox('insp_bordered', 'bordered');
  bindField('insp_staticText', 'staticText');
  bindField('insp_prefixText', 'prefixText');
  bindField('insp_suffixText', 'suffixText');
  bindField('insp_inputType', 'inputType');
  bindField('insp_label', 'label');
  bindField('insp_placeholder', 'placeholder');
  bindField('insp_rows', 'rows');
  bindField('insp_variant', 'variant');
  bindField('insp_max', 'max');
  bindField('insp_title', 'title');
  bindField('insp_subtitle', 'subtitle');
  bindField('insp_footerText', 'footerText');
  bindField('insp_summary', 'summary');
  bindField('insp_staticValue', 'staticValue');
  bindField('insp_unit', 'unit');
  bindField('insp_trend', 'trend');
  bindField('insp_src', 'src');
  bindField('insp_alt', 'alt');
  bindField('insp_min', 'min');
  bindField('insp_step', 'step');
  bindField('insp_resourceKey', 'resourceKey');
  bindField('insp_ruleKind', 'ruleKind');
  bindField('insp_targetActionName', 'targetActionName');
  bindField('insp_preconditionExpr', 'preconditionExpr');
  bindField('insp_tokenName', 'tokenName');
  bindField('insp_bgHex', 'bgHex');
  bindField('insp_fgHex', 'fgHex');
  bindField('insp_accentHex', 'accentHex');
  bindField('insp_borderHex', 'borderHex');
  bindField('insp_radiusPx', 'radiusPx');
  bindField('insp_paddingPx', 'paddingPx');
  bindField('insp_fontSizePx', 'fontSizePx');
  bindField('insp_fontFamily', 'fontFamily');
  bindField('insp_viewDensity', 'density', (value) => {
    if (node.kind === 'style' && !value) delete node.density;
  });
  bindField('insp_minContrastX10', 'minContrastX10');
  bindField('insp_itemTemplate', 'itemTemplate');
  bindField('insp_emptyText', 'emptyText');
  bindField('insp_brand', 'brand');
  bindField('insp_initials', 'initials');
  bindField('insp_sizePx', 'sizePx');
  bindField('insp_orientation', 'orientation');

  bindCheckbox('insp_invert', 'invert');
  bindCheckbox('insp_elevated', 'elevated');
  bindCheckbox('insp_closable', 'closable');
  bindCheckbox('insp_sticky', 'sticky');
  bindCheckbox('insp_defaultOpen', 'defaultOpen');
  bindCheckbox('insp_rounded', 'rounded');
  bindCheckbox('insp_ordered', 'ordered');
  bindCheckbox('insp_striped', 'striped');
  bindCheckbox('insp_sortable', 'sortable');
  bindCheckbox('insp_showRemoveButton', 'showRemoveButton');

  if (node.kind === 'navbar') {
    const linksEl = document.getElementById('insp_links') as HTMLInputElement | null;
    linksEl?.addEventListener('input', () => {
      node.links = linksEl.value.split(',').map((s) => s.trim()).filter(Boolean);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  }

  if (node.kind === 'invariant' || node.kind === 'proof_rule' || node.kind === 'lean_def' || node.kind === 'lean_theorem') {
    const updateInspMathPreview = () => {
      const prev = document.getElementById('inspMathPreview');
      const copyBtn = document.getElementById('inspMathCopyTexBtn') as HTMLButtonElement | null;
      if (!prev) return;
      let expr = '';
      if (node.kind === 'invariant') {
        expr = `⊢ ${node.expr || 'True'}`;
      } else if (node.kind === 'proof_rule') {
        expr =
          node.ruleKind === 'transition'
            ? `{ ${node.preconditionExpr || 'True'} } .${node.targetActionName || 'Action'} { ${node.expr || 'True'} }`
            : `⊢ ${node.preconditionExpr || 'True'} ⟹ ${node.expr || 'True'}`;
      } else if (node.kind === 'lean_def') {
        expr = `${node.name}${node.params ? ` ${node.params}` : ''} := ${node.body || '0'}`;
      } else if (node.kind === 'lean_theorem') {
        expr = node.params ? `∀ ${node.params}, ${node.statement || 'True'}` : node.statement || 'True';
      }
      prev.innerHTML = renderResponsiveMathHtml(expr, { display: 'block' });
      if (copyBtn) copyBtn.dataset.copyTex = renderLatex(expr);
    };
    ['insp_expr', 'insp_preconditionExpr', 'insp_ld_params', 'insp_ld_body', 'insp_lthm_params', 'insp_lthm_stmt'].forEach((fid) => {
      document.getElementById(fid)?.addEventListener('input', updateInspMathPreview);
    });
    bindMathUtilityEvents(panel, () => updateInspMathPreview());
  }

  if (node.kind === 'proof_rule') {
    const witEl = document.getElementById('insp_witnessActions') as HTMLInputElement | null;
    witEl?.addEventListener('input', () => {
      node.witnessActions = witEl.value.split(',').map((s) => s.trim()).filter(Boolean);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
    });
  }

  if (node.kind === 'style') {
    ['insp_bgHex', 'insp_fgHex', 'insp_accentHex', 'insp_borderHex'].forEach((cid) => {
      document.getElementById(cid)?.addEventListener('change', () => callbacks.renderInspector());
    });
  }

  if (node.kind === 'resource') {
    const locEl = document.getElementById('insp_locales') as HTMLInputElement | null;
    locEl?.addEventListener('change', () => {
      callbacks.recordHistory();
      node.locales = locEl.value.split(',').map((s) => s.trim()).filter(Boolean);
      if (!node.locales.length) node.locales = ['en'];
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    document.getElementById('inspAddResEntry')?.addEventListener('click', () => {
      callbacks.recordHistory();
      const vals: Record<string, string> = {};
      (node.locales || ['en']).forEach((l) => {
        vals[l] = '';
      });
      node.entries.push({ key: `key_${node.entries.length + 1}`, kind: 'string', values: vals });
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-res-key]').forEach((inp) => {
      const idx = Number(inp.dataset.resKey);
      inp.addEventListener('input', () => {
        node.entries[idx].key = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-res-val]').forEach((inp) => {
      const idx = Number(inp.dataset.resVal);
      const loc = inp.dataset.resLoc!;
      inp.addEventListener('input', () => {
        node.entries[idx].values[loc] = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-res-del]').forEach((btn) => {
      const idx = Number(btn.dataset.resDel);
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.entries.splice(idx, 1);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
  }

  // Comma-separated list fields
  if (node.kind === 'select') {
    const el = document.getElementById('insp_options') as HTMLInputElement | null;
    el?.addEventListener('input', () => {
      node.options = el.value.split(',').map((s) => s.trim()).filter(Boolean);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  }
  if (node.kind === 'tabs') {
    const el = document.getElementById('insp_tabs') as HTMLInputElement | null;
    el?.addEventListener('input', () => {
      node.tabs = el.value.split(',').map((s) => s.trim()).filter(Boolean);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  }

  // Collection schema & initialRows bindings
  if (node.kind === 'collection') {
    document.getElementById('inspAddSchemaField')?.addEventListener('click', () => {
      callbacks.recordHistory();
      const nextField: CollectionFieldDef = { name: `col${node.schema.length + 1}`, type: 'String' };
      node.schema.push(nextField);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-schema-name]').forEach((inp) => {
      const idx = Number(inp.dataset.schemaName);
      inp.addEventListener('input', () => {
        node.schema[idx].name = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLSelectElement>('[data-schema-type]').forEach((sel) => {
      const idx = Number(sel.dataset.schemaType);
      sel.addEventListener('change', () => {
        callbacks.recordHistory();
        node.schema[idx].type = sel.value as LeanType;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-schema-del]').forEach((btn) => {
      const idx = Number(btn.dataset.schemaDel);
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.schema.splice(idx, 1);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
    const rowsEl = document.getElementById('insp_initialRows') as HTMLTextAreaElement | null;
    rowsEl?.addEventListener('change', () => {
      try {
        const parsed = JSON.parse(rowsEl.value);
        if (Array.isArray(parsed)) {
          callbacks.recordHistory();
          node.initialRows = parsed;
          callbacks.syncRuntimeStateSchema(true);
          syncActiveSubProgramBack(state);
          callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
        }
      } catch {
        // Ignore invalid JSON while editing
      }
    });
  }

  // Table columns editor
  if (node.kind === 'table') {
    document.getElementById('inspAddTableCol')?.addEventListener('click', () => {
      callbacks.recordHistory();
      const col: TableColumnDef = { key: `col${node.columns.length + 1}`, header: `Col ${node.columns.length + 1}`, align: 'left' };
      node.columns.push(col);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-col-key]').forEach((inp) => {
      const idx = Number(inp.dataset.colKey);
      inp.addEventListener('input', () => {
        node.columns[idx].key = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-col-header]').forEach((inp) => {
      const idx = Number(inp.dataset.colHeader);
      inp.addEventListener('input', () => {
        node.columns[idx].header = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-col-del]').forEach((btn) => {
      const idx = Number(btn.dataset.colDel);
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.columns.splice(idx, 1);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
  }

  // DataSource Inspector handlers (all 9 providers, live test fetch, CSV/JSON file import/export, schema & FK editor)
  if (node.kind === 'datasource') {
    const provSel = document.getElementById('insp_ds_provider') as HTMLSelectElement | null;
    provSel?.addEventListener('change', () => {
      callbacks.recordHistory();
      const nextProv = provSel.value as DataSourceProvider;
      node.provider = nextProv;
      node.endpoint = DATA_PROVIDER_META[nextProv]?.defaultEndpoint || node.endpoint;
      node.realtimeSync = Boolean(DATA_PROVIDER_META[nextProv]?.supportsRealtimeSync);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    const bindStr = (elId: string, prop: keyof typeof node) => {
      const el = document.getElementById(elId) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      el?.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        (node as unknown as Record<string, unknown>)[prop as string] = el.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    bindStr('insp_ds_endpoint', 'endpoint');
    bindStr('insp_ds_hnFeed', 'hnFeed');
    bindStr('insp_ds_method', 'method');
    bindStr('insp_ds_responsePath', 'responsePath');
    bindStr('insp_ds_gql', 'graphqlQuery');
    bindStr('insp_ds_fbProj', 'firebaseProjectId');
    bindStr('insp_ds_fbCol', 'firebaseCollection');
    bindStr('insp_ds_secRule', 'securityRule');
    bindStr('insp_ds_fileFmt', 'fileFormat');
    bindStr('insp_ds_itemName', 'itemName');
    bindStr('insp_ds_pk', 'primaryKeyField');

    const limitEl = document.getElementById('insp_ds_limit') as HTMLInputElement | null;
    limitEl?.addEventListener('input', () => {
      node.limit = Math.max(1, Math.min(100, Number(limitEl.value) || 15));
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    const autoEl = document.getElementById('insp_ds_autoLoad') as HTMLInputElement | null;
    autoEl?.addEventListener('change', () => {
      node.autoLoad = autoEl.checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
    });
    const rtEl = document.getElementById('insp_ds_realtime') as HTMLInputElement | null;
    rtEl?.addEventListener('change', () => {
      node.realtimeSync = rtEl.checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });

    document.getElementById('inspDsFetchBtn')?.addEventListener('click', () => {
      showToast(`Fetching live data from ${node.name} (${node.provider})…`);
      void fetchDataSourceRows(node).then((res) => {
        state.runtimeState[node.name] = res.rows;
        state.runtimeState[`${node.name}_count`] = res.rows.length;
        state.runtimeState[`${node.name}_error`] = res.error || '';
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
        showToast(res.statusText);
      });
    });

    const fileInput = document.getElementById('inspDsFileInput') as HTMLInputElement | null;
    document.getElementById('inspDsImportBtn')?.addEventListener('click', () => {
      if (fileInput) {
        fileInput.value = '';
        fileInput.click();
      }
    });
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      void file.text().then((raw) => {
        try {
          const ext = file.name.split('.').pop()?.toLowerCase();
          const fmt: DataFileFormat =
            ext === 'json' ? 'json' : ext === 'tsv' ? 'tsv' : ext === 'ndjson' ? 'ndjson' : node.fileFormat || 'csv';
          const rows = parseLocalDataFile(raw, fmt, node.schema, node.responsePath);
          callbacks.recordHistory();
          node.seedRows = rows.slice(0, 50);
          node.endpoint = file.name;
          node.fileFormat = fmt;
          state.runtimeState[node.name] = rows;
          savePersistedDataSourceRows(node, rows);
          syncActiveSubProgramBack(state);
          callbacks.refreshAll({ rebuildPreview: true });
          showToast(`Imported ${rows.length} typed row(s) from ${file.name}`);
        } catch (err) {
          showToast(`File import failed: ${err instanceof Error ? err.message : String(err)}`);
        }
      });
    });

    document.getElementById('inspDsExportCsvBtn')?.addEventListener('click', () => {
      const rows = (Array.isArray(state.runtimeState[node.name]) ? state.runtimeState[node.name] : node.seedRows) as RuntimeRecord[];
      downloadFile(`${node.name}.csv`, serializeToCsv(rows, node.schema), 'text/csv;charset=utf-8');
    });
    document.getElementById('inspDsExportJsonBtn')?.addEventListener('click', () => {
      const rows = (Array.isArray(state.runtimeState[node.name]) ? state.runtimeState[node.name] : node.seedRows) as RuntimeRecord[];
      downloadFile(`${node.name}.json`, JSON.stringify(rows, null, 2), 'application/json;charset=utf-8');
    });

    document.getElementById('inspDsAddField')?.addEventListener('click', () => {
      callbacks.recordHistory();
      const field: DataFieldDef = { name: `col${node.schema.length + 1}`, type: 'String' };
      node.schema.push(field);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-ds-field-name]').forEach((inp) => {
      const idx = Number(inp.dataset.dsFieldName);
      inp.addEventListener('input', () => {
        node.schema[idx].name = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLSelectElement>('[data-ds-field-type]').forEach((sel) => {
      const idx = Number(sel.dataset.dsFieldType);
      sel.addEventListener('change', () => {
        callbacks.recordHistory();
        node.schema[idx].type = sel.value as LeanType;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-ds-field-src]').forEach((inp) => {
      const idx = Number(inp.dataset.dsFieldSrc);
      inp.addEventListener('input', () => {
        node.schema[idx].sourceKey = inp.value.trim() || undefined;
        syncActiveSubProgramBack(state);
      });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-ds-field-fk]').forEach((inp) => {
      const idx = Number(inp.dataset.dsFieldFk);
      inp.addEventListener('change', () => {
        callbacks.recordHistory();
        const raw = inp.value.trim();
        if (!raw || !raw.includes('.')) {
          delete node.schema[idx].foreignKey;
        } else {
          const [targetSource, targetField] = raw.split('.');
          node.schema[idx].foreignKey = { targetSource: targetSource.trim(), targetField: targetField.trim() };
        }
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-ds-field-del]').forEach((btn) => {
      const idx = Number(btn.dataset.dsFieldDel);
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.schema.splice(idx, 1);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
  }

  // DataQuery Inspector handlers (WHERE, Search, MS Access JOIN, ORDER BY, LIMIT, SUM)
  if (node.kind === 'data_query') {
    const bindQ = (elId: string, prop: keyof typeof node) => {
      const el = document.getElementById(elId) as HTMLInputElement | HTMLSelectElement | null;
      el?.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        (node as unknown as Record<string, unknown>)[prop as string] = el.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    bindQ('insp_dq_where', 'whereExpr');
    bindQ('insp_dq_searchField', 'searchField');
    bindQ('insp_dq_agg', 'aggregateField');
    bindQ('insp_dq_joinType', 'joinType');
    bindQ('insp_dq_joinPrefix', 'joinPrefix');
    bindQ('insp_dq_joinLocal', 'joinLocalKey');
    bindQ('insp_dq_joinForeign', 'joinForeignKey');
    bindQ('insp_dq_sortBy', 'sortBy');
    bindQ('insp_dq_sortDir', 'sortDir');
    const qLim = document.getElementById('insp_dq_limit') as HTMLInputElement | null;
    qLim?.addEventListener('input', () => {
      node.limit = Math.max(0, Number(qLim.value) || 0);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  }

  // Group color swatches
  if (node.kind === 'group') {
    panel.querySelectorAll<HTMLButtonElement>('[data-grp-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.color = btn.dataset.grpColor || '#3b82f6';
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: false });
      });
    });
  }

  // Resource Dictionary Design Tokens editor (when `resource` node is selected)
  if (node.kind === 'resource') {
    document.getElementById('inspAddResToken')?.addEventListener('click', () => {
      callbacks.recordHistory();
      if (!node.tokens) node.tokens = [];
      node.tokens.push({ key: `token${node.tokens.length + 1}`, kind: 'color', value: '#2563eb', darkValue: '#38bdf8' });
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-rtok-key]').forEach((el) => {
      const i = Number(el.dataset.rtokKey);
      el.addEventListener('input', () => { if (node.tokens?.[i]) { node.tokens[i].key = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); } });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-rtok-val]').forEach((el) => {
      const i = Number(el.dataset.rtokVal);
      el.addEventListener('input', () => { if (node.tokens?.[i]) { node.tokens[i].value = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); } });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-rtok-dark]').forEach((el) => {
      const i = Number(el.dataset.rtokDark);
      el.addEventListener('input', () => { if (node.tokens?.[i]) { node.tokens[i].darkValue = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); } });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-rtok-del]').forEach((el) => {
      const i = Number(el.dataset.rtokDel);
      el.addEventListener('click', () => { callbacks.recordHistory(); node.tokens?.splice(i, 1); syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true }); });
    });
  }

  // Lean 4 Language Nodes, StateMachine, Validator, ControlTemplate, TemplatedControl & New UI Widget Inspector handlers
  const wireSimple = (elId: string, onUpdate: (val: string) => void, evt: 'input' | 'change' = 'input', rebuild = true) => {
    const el = document.getElementById(elId) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
    el?.addEventListener(evt, () => {
      onUpdate(el.value);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: rebuild, skipInspector: true });
    });
  };
  if (node.kind === 'lean_type') {
    wireSimple('insp_lt_declKind', (v) => { node.declKind = v as LeanTypeDeclKind; }, 'change', false);
    wireSimple('insp_lt_params', (v) => { node.typeParams = v; }, 'input', false);
    wireSimple('insp_lt_body', (v) => { node.body = v; }, 'input', false);
    wireSimple('insp_lt_deriving', (v) => { node.derivingList = v; }, 'input', false);
    wireSimple('insp_lt_doc', (v) => { node.docComment = v; }, 'input', false);
  } else if (node.kind === 'lean_def') {
    wireSimple('insp_ld_declKind', (v) => { node.declKind = v as LeanDefDeclKind; }, 'change', false);
    wireSimple('insp_ld_params', (v) => { node.params = v; }, 'input', true);
    wireSimple('insp_ld_ret', (v) => { node.returnType = v; }, 'input', true);
    wireSimple('insp_ld_attr', (v) => { node.attributes = v; }, 'input', false);
    wireSimple('insp_ld_body', (v) => { node.body = v; }, 'input', true);
    wireSimple('insp_ld_appExpr', (v) => { node.appExpr = v; }, 'input', true);
  } else if (node.kind === 'lean_theorem') {
    wireSimple('insp_lthm_declKind', (v) => { node.declKind = v as LeanTheoremDeclKind; }, 'change', false);
    wireSimple('insp_lthm_params', (v) => { node.params = v; }, 'input', false);
    wireSimple('insp_lthm_stmt', (v) => { node.statement = v; }, 'input', false);
    wireSimple('insp_lthm_mode', (v) => { node.proofMode = v as 'tactic' | 'term'; }, 'change', false);
    wireSimple('insp_lthm_tactics', (v) => { node.tactics = v; }, 'input', false);
    wireSimple('insp_lthm_imports', (v) => {
      const imps = v.split(',').map((s) => s.trim()).filter(Boolean);
      node.customImports = imps.length ? imps : undefined;
    }, 'input', false);
    wireSimple('insp_lthm_desc', (v) => { node.description = v; }, 'input', false);
  } else if (node.kind === 'lean_tactic') {
    wireSimple('insp_ltac_declKind', (v) => { node.declKind = v as LeanTacticDeclKind; }, 'change', false);
    wireSimple('insp_ltac_pat', (v) => { node.pattern = v; }, 'input', false);
    wireSimple('insp_ltac_exp', (v) => { node.expansion = v; }, 'input', false);
  } else if (node.kind === 'domain_entity') {
    wireSimple('insp_dom_kind', (v) => { node.entityKind = v as DomainEntityKind; }, 'change');
    wireSimple('insp_dom_ns', (v) => { node.namespace = v; });
    wireSimple('insp_dom_table', (v) => { node.tableName = v; });
    wireSimple('insp_dom_fields', (v) => {
      node.fields = v
        .split('\n')
        .map((l) => l.split(':').map((x) => x.trim()))
        .filter((p) => p[0])
        .map((p) => ({
          name: p[0],
          type: (['Nat', 'Int', 'String', 'Bool'].includes(p[1]) ? p[1] : 'String') as LeanType,
          primaryKey: p.includes('pk'),
          required: p.includes('req') || p.includes('pk'),
          unique: p.includes('uniq') || p.includes('pk'),
          columnName: p[0]
        }));
    }, 'change');
    wireSimple('insp_dom_invs', (v) => {
      node.invariants = v.split('\n').map((s) => s.trim()).filter(Boolean);
    }, 'change');
  } else if (node.kind === 'db_mapping') {
    wireSimple('insp_db_dialect', (v) => { node.dialect = v as DbDialect; }, 'change', true);
    wireSimple('insp_db_table', (v) => { node.tableName = v.trim(); }, 'change', true);
    wireSimple('insp_db_entity', (v) => { node.entityName = v.trim(); }, 'change', true);
    wireSimple('insp_db_pk', (v) => { node.primaryKey = v.trim(); }, 'change', true);
    wireSimple('insp_db_cols', (v) => {
      node.columns = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p.length >= 2 && p[0])
        .map((p) => ({
          property: p[0],
          column: p[1],
          sqlType: p[2] || 'TEXT',
          primaryKey: p.includes('pk'),
          indexed: p.includes('idx')
        }));
    }, 'change', true);
    wireSimple('insp_db_rels', (v) => {
      node.relations = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p.length >= 4 && p[0])
        .map(([name, kind, targetEntity, foreignKey]) => ({
          name,
          kind: (['one_to_one', 'one_to_many', 'many_to_one', 'many_to_many'].includes(kind) ? kind : 'many_to_one') as 'many_to_one',
          targetEntity,
          foreignKey
        }));
    }, 'change', true);
  } else if (node.kind === 'service_contract') {
    wireSimple('insp_sc_iface', (v) => { node.interfaceName = v.trim(); });
    wireSimple('insp_sc_ns', (v) => { node.namespace = v.trim(); });
    wireSimple('insp_sc_methods', (v) => {
      node.methods = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p[0])
        .map(([name, rawParams, ret, asyncFlag]) => ({
          name,
          params: (rawParams || '')
            .split(',')
            .map((x) => x.split(':').map((s) => s.trim()))
            .filter((x) => x[0])
            .map(([pn, pt]) => ({ name: pn, type: (['Nat', 'Int', 'String', 'Bool', 'List'].includes(pt) ? pt : 'String') as LeanType | 'List' })),
          returnType: (['Nat', 'Int', 'String', 'Bool', 'List'].includes(ret) ? ret : 'Bool') as LeanType | 'List',
          isAsync: asyncFlag === 'async'
        }));
    }, 'change');
  } else if (node.kind === 'service_class') {
    wireSimple('insp_svc_cls', (v) => { node.className = v.trim(); });
    wireSimple('insp_svc_life', (v) => { node.lifetime = v as ServiceLifetime; }, 'change', true);
    wireSimple('insp_svc_impl', (v) => { node.implementsContract = v.trim() || undefined; }, 'change', true);
    wireSimple('insp_svc_deps', (v) => {
      node.constructorDeps = v.split(',').map((s) => s.trim()).filter(Boolean);
    }, 'change', true);
    wireSimple('insp_svc_methods', (v) => {
      node.methods = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p[0])
        .map(([name, ret, bodyExpr]) => ({
          name,
          params: '',
          returnType: (['Nat', 'Int', 'String', 'Bool', 'List'].includes(ret) ? ret : 'Bool') as LeanType | 'List',
          bodyExpr: bodyExpr || 'true'
        }));
    }, 'change');
  } else if (node.kind === 'di_container') {
    wireSimple('insp_di_env', (v) => {
      node.environment = v as DiEnvironment;
      state.runtimeState[`${node.name}_env`] = v;
    }, 'change', true);
    document.getElementById('insp_di_cyc')?.addEventListener('change', (e) => {
      node.strictCircularCheck = (e.target as HTMLInputElement).checked;
      callbacks.refreshAll();
    });
    document.getElementById('insp_di_cap')?.addEventListener('change', (e) => {
      node.strictCaptiveCheck = (e.target as HTMLInputElement).checked;
      callbacks.refreshAll();
    });
    wireSimple('insp_di_regs', (v) => {
      node.registrations = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p.length >= 2 && p[0])
        .map((p) => ({
          token: p[0],
          implementation: p[1],
          lifetime: (['singleton', 'scoped', 'transient'].includes(p[2]) ? p[2] : 'scoped') as ServiceLifetime,
          isMock: p.includes('mock')
        }));
    }, 'change', true);
  } else if (node.kind === 'mock_service') {
    document.getElementById('insp_mk_enabled')?.addEventListener('change', (e) => {
      node.enabled = (e.target as HTMLInputElement).checked;
      state.runtimeState[`${node.name}_enabled`] = node.enabled;
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-insp-mock-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = (node.presets || []).find((p) => p.id === btn.dataset.inspMockPreset);
        if (!preset) return;
        node.activePresetId = preset.id;
        node.enabled = true;
        if (preset.mockMode) node.mockMode = preset.mockMode;
        if (preset.failRate !== undefined) node.failRate = preset.failRate;
        if (preset.latencyMs !== undefined) node.latencyMs = preset.latencyMs;
        if (preset.errorMessage) node.errorMessage = preset.errorMessage;
        if (preset.stubs?.length) node.stubs = preset.stubs.map((s) => ({ ...s }));
        state.runtimeState[`${node.name}_enabled`] = true;
        state.runtimeState[`${node.name}_mode`] = node.mockMode;
        callbacks.refreshAll({ rebuildPreview: true });
        showToast(`Applied mock preset '${preset.name}'`);
      });
    });
    wireSimple('insp_mk_contract', (v) => { node.targetContract = v.trim(); }, 'change', true);
    wireSimple('insp_mk_mode', (v) => {
      node.mockMode = v as MockMode;
      state.runtimeState[`${node.name}_mode`] = v;
    }, 'change', true);
    wireSimple('insp_mk_err', (v) => { node.errorMessage = v; });
    wireSimple('insp_mk_stubs', (v) => {
      node.stubs = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p[0])
        .map(([method, returnExpr, minCalls]) => ({
          method,
          returnExpr: returnExpr || 'true',
          ...(minCalls ? { assertMinCalls: Number(minCalls) || 0 } : {})
        }));
    }, 'change', true);
  } else if (node.kind === 'domain_field') {
    wireSimple('insp_df_name', (v) => { node.fieldName = v.trim(); });
    wireSimple('insp_df_type', (v) => { node.fieldType = v as typeof node.fieldType; }, 'change', true);
    wireSimple('insp_df_col', (v) => { node.columnName = v.trim(); });
    wireSimple('insp_df_def', (v) => { node.defaultValue = v; });
    wireSimple('insp_df_val', (v) => { node.validationExpr = v.trim(); });
    document.getElementById('insp_df_pk')?.addEventListener('change', (e) => { node.primaryKey = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_df_req')?.addEventListener('change', (e) => { node.required = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_df_uniq')?.addEventListener('change', (e) => { node.unique = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'db_column') {
    wireSimple('insp_dbc_prop', (v) => { node.property = v.trim(); });
    wireSimple('insp_dbc_col', (v) => { node.column = v.trim(); });
    wireSimple('insp_dbc_type', (v) => { node.sqlType = v.trim(); });
    wireSimple('insp_dbc_target', (v) => { node.targetEntity = v.trim() || undefined; });
    document.getElementById('insp_dbc_pk')?.addEventListener('change', (e) => { node.primaryKey = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_dbc_ai')?.addEventListener('change', (e) => { node.autoIncrement = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_dbc_idx')?.addEventListener('change', (e) => { node.indexed = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_dbc_null')?.addEventListener('change', (e) => { node.nullable = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'service_method') {
    wireSimple('insp_sm_name', (v) => { node.methodName = v.trim(); });
    wireSimple('insp_sm_ret', (v) => { node.returnType = v as typeof node.returnType; }, 'change', true);
    wireSimple('insp_sm_params', (v) => { node.params = v; });
    wireSimple('insp_sm_body', (v) => { node.bodyExpr = v; });
    wireSimple('insp_sm_post', (v) => { node.postcondition = v; });
    document.getElementById('insp_sm_async')?.addEventListener('change', (e) => { node.isAsync = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'di_binding') {
    wireSimple('insp_dib_tok', (v) => { node.token = v.trim(); });
    wireSimple('insp_dib_impl', (v) => { node.implementation = v.trim(); });
    wireSimple('insp_dib_life', (v) => { node.lifetime = v as ServiceLifetime; }, 'change', true);
    wireSimple('insp_dib_fac', (v) => { node.factoryExpr = v; });
    document.getElementById('insp_dib_mock')?.addEventListener('change', (e) => { node.isMock = (e.target as HTMLInputElement).checked; callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'di_module') {
    wireSimple('insp_dim_name', (v) => { node.moduleName = v.trim(); });
    wireSimple('insp_dim_ns', (v) => { node.namespace = v.trim(); });
    wireSimple('insp_dim_toks', (v) => { node.exportedTokens = v.split(',').map((s) => s.trim()).filter(Boolean); });
    wireSimple('insp_dim_desc', (v) => { node.description = v; });
  } else if (node.kind === 'mock_stub') {
    wireSimple('insp_ms_method', (v) => { node.method = v.trim(); });
    wireSimple('insp_ms_calls', (v) => { node.assertMinCalls = Math.max(0, Number(v) || 0); });
    wireSimple('insp_ms_ret', (v) => { node.returnExpr = v; });
    wireSimple('insp_ms_err', (v) => { node.errorMessage = v; });
  } else if (node.kind === 'state_machine') {
    wireSimple('insp_fsm_states', (v) => { node.states = v.split(',').map((s) => s.trim()).filter(Boolean); });
    wireSimple('insp_fsm_init', (v) => { node.initialState = v.trim(); });
    wireSimple('insp_fsm_trans', (v) => {
      node.transitions = v
        .split('\n')
        .map((l) => l.split('->').map((x) => x.trim()))
        .filter((p) => p.length >= 3 && p[0] && p[2])
        .map(([from, event, to]) => ({ from, event, to }));
    });
  } else if (node.kind === 'validator') {
    wireSimple('insp_val_rules', (v) => {
      node.rules = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p.length >= 2 && p[0])
        .map(([label, expr, message]) => ({ label, expr: expr || 'true', message: message || label }));
    });
  } else if (node.kind === 'tpl_prop') {
    wireSimple('insp_tplp_name', (v) => {
      node.propName = v;
      node.name = v || node.name;
    });
    wireSimple('insp_tplp_type', (v) => { node.propType = v as TemplatePropType; }, 'change');
    wireSimple('insp_tplp_mode', (v) => { node.mode = v === 'twoWay' ? 'twoWay' : 'oneWay'; }, 'change');
    wireSimple('insp_tplp_def', (v) => { node.defaultValue = v; });
    wireSimple('insp_tplp_sample', (v) => { node.sampleValue = v; });
  } else if (node.kind === 'tpl_resource') {
    const pickSel = document.getElementById('insp_tplr_pick') as HTMLSelectElement | null;
    pickSel?.addEventListener('change', () => {
      if (!pickSel.value) return;
      callbacks.recordHistory();
      node.resourceKey = pickSel.value;
      node.name = pickSel.value;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    wireSimple('insp_tplr_key', (v) => {
      node.resourceKey = v;
      node.name = v || node.name;
    });
  } else if (node.kind === 'tpl_part') {
    const kindSel = document.getElementById('insp_tplpt_kind') as HTMLSelectElement | null;
    kindSel?.addEventListener('change', () => {
      callbacks.recordHistory();
      node.partKind = kindSel.value as ControlTemplatePartKind;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    wireSimple('insp_tplpt_text', (v) => { node.text = v || undefined; });
    wireSimple('insp_tplpt_val', (v) => { node.valueExpr = v || undefined; });
    wireSimple('insp_tplpt_evt', (v) => { node.eventName = v.trim() || undefined; });
    wireSimple('insp_tplpt_bg', (v) => { node.bg = v || undefined; });
    wireSimple('insp_tplpt_fg', (v) => { node.fg = v || undefined; });
    wireSimple('insp_tplpt_border', (v) => { node.border = v || undefined; });
    wireSimple('insp_tplpt_fs', (v) => { node.fontSize = v || undefined; });
    wireSimple('insp_tplpt_rad', (v) => { node.radius = v || undefined; });
    wireSimple('insp_tplpt_pad', (v) => { node.padding = v || undefined; });
    wireSimple('insp_tplpt_vis', (v) => { node.visibleProp = v || undefined; }, 'change');

    const bindColorPick = (pickId: string, textId: string, field: 'bg' | 'fg' | 'border') => {
      const picker = document.getElementById(pickId) as HTMLInputElement | null;
      const textInp = document.getElementById(textId) as HTMLInputElement | null;
      picker?.addEventListener('input', () => {
        node[field] = picker.value;
        if (textInp) textInp.value = picker.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    bindColorPick('insp_tplpt_bg_pick', 'insp_tplpt_bg', 'bg');
    bindColorPick('insp_tplpt_fg_pick', 'insp_tplpt_fg', 'fg');
    bindColorPick('insp_tplpt_border_pick', 'insp_tplpt_border', 'border');

    // One-click real main-canvas wiring from tpl_prop / tpl_resource → this tpl_part
    panel.querySelectorAll<HTMLButtonElement>('[data-tpl-wire-prop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const srcId = btn.dataset.tplWireProp!;
        const toPort = btn.dataset.tplWirePort || 'text';
        const srcNode = getNodeById(state.nodes, srcId);
        if (srcNode && srcNode.kind === 'tpl_prop' && toPort === 'text') {
          node.text = `{tpl:${srcNode.propName}}`;
        }
        callbacks.connectPorts(srcId, 'val', node.id, toPort);
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-tpl-wire-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const resKey = btn.dataset.tplWireRes!;
        const toPort = (btn.dataset.tplWirePort || 'bg') as 'bg' | 'fg' | 'border';
        let resNode = getNodesByKind(state.nodes, 'tpl_resource').find((r) => r.resourceKey === resKey);
        if (!resNode) {
          callbacks.recordHistory();
          const created = createDefaultNode('tpl_resource', state.nodes.length + 1, Math.max(40, node.x - 280), node.y);
          if (created.kind === 'tpl_resource') {
            created.resourceKey = resKey;
            created.name = resKey;
            state.nodes.push(created);
            resNode = created;
          }
        }
        if (resNode) {
          node[toPort] = `{res:${resKey}}`;
          callbacks.connectPorts(resNode.id, 'val', node.id, toPort);
        }
      });
    });
  } else if (node.kind === 'tpl_trigger') {
    wireSimple('insp_tplt_state', (v) => {
      node.triggerState = v as typeof node.triggerState;
      node.name = `:${v}`;
    }, 'change');
    wireSimple('insp_tplt_opacity', (v) => {
      const n = v.trim() === '' ? undefined : Number(v);
      node.opacity = typeof n === 'number' && !Number.isNaN(n) ? Math.max(0, Math.min(1, n)) : undefined;
    });
    wireSimple('insp_tplt_bg', (v) => { node.bg = v || undefined; });
    wireSimple('insp_tplt_fg', (v) => { node.fg = v || undefined; });
    wireSimple('insp_tplt_border', (v) => { node.border = v || undefined; });
    const bindTrigColor = (pickId: string, textId: string, field: 'bg' | 'fg' | 'border') => {
      const picker = document.getElementById(pickId) as HTMLInputElement | null;
      const textInp = document.getElementById(textId) as HTMLInputElement | null;
      picker?.addEventListener('input', () => {
        node[field] = picker.value;
        if (textInp) textInp.value = picker.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    bindTrigColor('insp_tplt_bg_pick', 'insp_tplt_bg', 'bg');
    bindTrigColor('insp_tplt_fg_pick', 'insp_tplt_fg', 'fg');
    bindTrigColor('insp_tplt_border_pick', 'insp_tplt_border', 'border');
  } else if (node.kind === 'tpl_root') {
    wireSimple('insp_tplrt_name', (v) => {
      node.templateName = v;
      node.name = v || 'TemplateRoot';
    });
    wireSimple('insp_tplrt_target', (v) => { node.targetKind = v as typeof node.targetKind; }, 'change');
    const rcSel = document.getElementById('insp_tplrt_container') as HTMLSelectElement | null;
    rcSel?.addEventListener('change', () => {
      callbacks.recordHistory();
      node.rootContainer = rcSel.value as ControlTemplateRootContainer;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    wireSimple('insp_tplrt_gap', (v) => { node.rootGapPx = Math.max(0, Number(v) || 0); });
    wireSimple('insp_tplrt_align', (v) => { node.rootAlign = v as ControlTemplateRootAlign; }, 'change');
    wireSimple('insp_tplrt_cols', (v) => { node.rootColumns = Math.max(1, Math.min(6, Number(v) || 2)); });
    wireSimple('insp_tplrt_maxh', (v) => { node.rootMaxHeightPx = Math.max(0, Number(v) || 240); });
    wireSimple('insp_tplrt_bg', (v) => { node.rootBg = v || undefined; });
    wireSimple('insp_tplrt_fg', (v) => { node.rootFg = v || undefined; });
    wireSimple('insp_tplrt_border', (v) => { node.rootBorder = v || undefined; });
    wireSimple('insp_tplrt_rad', (v) => { node.rootRadius = v || undefined; });
    wireSimple('insp_tplrt_pad', (v) => { node.rootPadding = v || undefined; });
    wireSimple('insp_tplrt_events', (v) => {
      const evts = v.split(',').map((s) => s.trim()).filter(Boolean);
      node.events = evts.length ? evts : undefined;
    });
    wireSimple('insp_tplrt_desc', (v) => { node.description = v; });

    const bindRootColor = (pickId: string, textId: string, field: 'rootBg' | 'rootFg' | 'rootBorder') => {
      const picker = document.getElementById(pickId) as HTMLInputElement | null;
      const textInp = document.getElementById(textId) as HTMLInputElement | null;
      picker?.addEventListener('input', () => {
        node[field] = picker.value;
        if (textInp) textInp.value = picker.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    bindRootColor('insp_tplrt_bg_pick', 'insp_tplrt_bg', 'rootBg');
    bindRootColor('insp_tplrt_fg_pick', 'insp_tplrt_fg', 'rootFg');
    bindRootColor('insp_tplrt_border_pick', 'insp_tplrt_border', 'rootBorder');

    panel.querySelectorAll<HTMLButtonElement>('[data-tplrt-wire-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const resKey = btn.dataset.tplrtWireRes!;
        const toPort = (btn.dataset.tplrtWirePort || 'bg') as 'bg' | 'fg' | 'border';
        let resNode = getNodesByKind(state.nodes, 'tpl_resource').find((r) => r.resourceKey === resKey);
        if (!resNode) {
          callbacks.recordHistory();
          const created = createDefaultNode('tpl_resource', state.nodes.length + 1, Math.max(40, node.x - 420), node.y);
          if (created.kind === 'tpl_resource') {
            created.resourceKey = resKey;
            created.name = resKey;
            state.nodes.push(created);
            resNode = created;
          }
        }
        if (resNode) {
          const field = toPort === 'bg' ? 'rootBg' : toPort === 'fg' ? 'rootFg' : 'rootBorder';
          node[field] = `{res:${resKey}}`;
          callbacks.connectPorts(resNode.id, 'val', node.id, toPort);
        }
      });
    });

    document.getElementById('inspTplProveBtn')?.addEventListener('click', () => {
      document.getElementById('proveLeanBtn')?.click();
    });
    document.getElementById('inspTplApplyBtn')?.addEventListener('click', () => {
      callbacks.navigateBreadcrumb(Math.max(0, state.navStack.length - 1));
    });
  } else if (node.kind === 'control_template') {
    document.getElementById('inspOpenTplDesignerBtn')?.addEventListener('click', () => {
      callbacks.openTemplateEditor(node.id);
    });
    wireSimple('insp_tpl_name', (v) => { node.templateName = v; });
    wireSimple('insp_tpl_target', (v) => { node.targetKind = v as typeof node.targetKind; }, 'change');
    const tplRcSel = document.getElementById('insp_tpl_rootContainer') as HTMLSelectElement | null;
    tplRcSel?.addEventListener('change', () => {
      callbacks.recordHistory();
      node.rootContainer = tplRcSel.value as ControlTemplateRootContainer;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    wireSimple('insp_tpl_rootGap', (v) => { node.rootGapPx = Math.max(0, Number(v) || 0); });
    wireSimple('insp_tpl_rootCols', (v) => { node.rootColumns = Math.max(1, Math.min(6, Number(v) || 2)); });
    wireSimple('insp_tpl_rootMaxH', (v) => { node.rootMaxHeightPx = Math.max(0, Number(v) || 240); });
    wireSimple('insp_tpl_rootAlign', (v) => { node.rootAlign = v as ControlTemplateRootAlign; }, 'change');
    wireSimple('insp_tpl_events', (v) => {
      const evts = v.split(',').map((s) => s.trim()).filter(Boolean);
      node.events = evts.length ? evts : undefined;
      getNodesByKind(state.nodes, 'templated_control').forEach((tc) => {
        if (tc.templateName === node.templateName) tc.templateEvents = node.events;
      });
    });
    document.getElementById('inspTplAddProp')?.addEventListener('click', () => {
      callbacks.recordHistory();
      node.props.push({ name: `prop${node.props.length + 1}`, propType: 'String', defaultValue: 'Value' });
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-tpl-prop-name]').forEach((el) => {
      const i = Number(el.dataset.tplPropName);
      el.addEventListener('input', () => { node.props[i].name = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLSelectElement>('[data-tpl-prop-type]').forEach((el) => {
      const i = Number(el.dataset.tplPropType);
      el.addEventListener('change', () => { node.props[i].propType = el.value as TemplatePropType; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-tpl-prop-def]').forEach((el) => {
      const i = Number(el.dataset.tplPropDef);
      el.addEventListener('input', () => { node.props[i].defaultValue = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-tpl-prop-del]').forEach((el) => {
      const i = Number(el.dataset.tplPropDel);
      el.addEventListener('click', () => { callbacks.recordHistory(); node.props.splice(i, 1); syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true }); });
    });
    document.getElementById('inspTplAddPart')?.addEventListener('click', () => {
      callbacks.recordHistory();
      node.parts.push({ id: `part_${Date.now()}`, kind: 'text', text: '{tpl:title}', fg: '{res:surfaceFg}' });
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLSelectElement>('[data-tpl-part-kind]').forEach((el) => {
      const i = Number(el.dataset.tplPartKind);
      el.addEventListener('change', () => { node.parts[i].kind = el.value as ControlTemplatePartKind; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-tpl-part-text]').forEach((el) => {
      const i = Number(el.dataset.tplPartText);
      el.addEventListener('input', () => { node.parts[i].text = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-tpl-part-bg]').forEach((el) => {
      const i = Number(el.dataset.tplPartBg);
      el.addEventListener('input', () => { node.parts[i].bg = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-tpl-part-fg]').forEach((el) => {
      const i = Number(el.dataset.tplPartFg);
      el.addEventListener('input', () => { node.parts[i].fg = el.value; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-tpl-part-del]').forEach((el) => {
      const i = Number(el.dataset.tplPartDel);
      el.addEventListener('click', () => { callbacks.recordHistory(); node.parts.splice(i, 1); syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true }); });
    });
  } else if (node.kind === 'button') {
    wireSimple('insp_btn_eventName', (v) => { node.eventName = v.trim() || undefined; });
    wireSimple('insp_btn_navMod', (v) => { node.navigateToModuleId = v || undefined; }, 'change');
    wireSimple('insp_btn_navTrans', (v) => { node.routeTransition = (v || 'fade') as RouteTransitionKind; }, 'change');
  } else if (node.kind === 'templated_control') {
    document.getElementById('inspEditWiredTplBtn')?.addEventListener('click', () => {
      callbacks.openTemplateEditor(node.id);
    });
    wireSimple('insp_tc_tplName', (v) => { node.templateName = v; });
    wireSimple('insp_tc_aria', (v) => { node.ariaLabel = v; });
    wireSimple('insp_tc_props', (v) => {
      const next: Record<string, string> = {};
      v.split('\n').forEach((line) => {
        const idx = line.indexOf('=');
        if (idx > 0) next[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      });
      node.propValues = next;
    });
    wireSimple('insp_tc_navMod', (v) => { node.navigateToModuleId = v || undefined; }, 'change');
    wireSimple('insp_tc_navTrans', (v) => { node.routeTransition = (v || 'fade') as RouteTransitionKind; }, 'change');
  } else if (node.kind === 'style') {
    wireSimple('insp_extendsToken', (v) => { node.extendsToken = v || undefined; }, 'change', true);
  } else if (node.kind === 'container') {
    wireSimple('insp_mobileLayout', (v) => { node.mobileLayout = (v || undefined) as typeof node.mobileLayout; }, 'change', true);
  } else if (node.kind === 'grid') {
    wireSimple('insp_grid_cols', (v) => { node.columns = Math.max(1, Math.min(6, Number(v) || 2)); });
    wireSimple('insp_grid_gap', (v) => { node.gapPx = Math.max(0, Number(v) || 12); });
    wireSimple('insp_grid_md', (v) => { node.mdColumns = v.trim() ? Math.max(1, Math.min(6, Number(v) || 2)) : undefined; });
    wireSimple('insp_grid_sm', (v) => { node.smColumns = v.trim() ? Math.max(1, Math.min(6, Number(v) || 1)) : undefined; });
  } else if (node.kind === 'split_view') {
    wireSimple('insp_split_ratio', (v) => { node.ratioPercent = Math.min(90, Math.max(10, Number(v) || 50)); });
    wireSimple('insp_split_mobile', (v) => { node.mobileLayout = (v || undefined) as typeof node.mobileLayout; }, 'change', true);
  } else if (node.kind === 'drawer') {
    wireSimple('insp_drawer_side', (v) => { node.side = v as 'left' | 'right' | 'bottom'; }, 'change');
  } else if (node.kind === 'nav_rail') {
    wireSimple('insp_nav_brand', (v) => { node.brand = v; });
    wireSimple('insp_nav_variant', (v) => { node.variant = v as typeof node.variant; }, 'change', true);
    wireSimple('insp_nav_width', (v) => { node.widthPx = Math.max(64, Math.min(360, Number(v) || 210)); });
    document.getElementById('insp_nav_collapsible')?.addEventListener('change', (e) => {
      node.collapsible = (e.target as HTMLInputElement).checked;
      callbacks.refreshAll();
    });
    wireSimple('insp_nav_items', (v) => {
      node.items = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p[0])
        .map((p, idx) => ({ id: p[0] || `item_${idx}`, label: p[1] || p[0], icon: p[2] || undefined, badge: p[3] || undefined }));
    });
  } else if (node.kind === 'command_bar') {
    wireSimple('insp_cmd_sub', (v) => { node.subtitle = v; });
    document.getElementById('insp_cmd_search')?.addEventListener('change', (e) => {
      node.showSearch = (e.target as HTMLInputElement).checked;
      callbacks.refreshAll();
    });
    wireSimple('insp_cmd_items', (v) => {
      node.items = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p[0])
        .map((p, idx) => ({
          id: p[0] || `cmd_${idx}`,
          label: p[1] || p[0],
          icon: p[2] || undefined,
          shortcut: p[3] || undefined,
          variant: (p[4] === 'primary' || p[4] === 'danger' ? p[4] : 'default') as 'default' | 'primary' | 'danger'
        }));
    });
  } else if (node.kind === 'dock_layout') {
    wireSimple('insp_dock_l', (v) => { node.leftSizePx = Math.max(100, Math.min(420, Number(v) || 210)); });
    wireSimple('insp_dock_r', (v) => { node.rightSizePx = Math.max(100, Math.min(420, Number(v) || 230)); });
    wireSimple('insp_dock_b', (v) => { node.bottomSizePx = Math.max(60, Math.min(320, Number(v) || 120)); });
    wireSimple('insp_dock_minh', (v) => { node.minHeightPx = Math.max(200, Math.min(900, Number(v) || 360)); });
    document.getElementById('insp_dock_showl')?.addEventListener('change', (e) => { node.showLeft = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
    document.getElementById('insp_dock_showr')?.addEventListener('change', (e) => { node.showRight = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
    document.getElementById('insp_dock_showb')?.addEventListener('change', (e) => { node.showBottom = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
  } else if (node.kind === 'dock_pane') {
    wireSimple('insp_pane_zone', (v) => { node.zone = v as typeof node.zone; }, 'change', true);
    wireSimple('insp_pane_icon', (v) => { node.icon = v || undefined; });
    wireSimple('insp_pane_badge', (v) => { node.badge = v || undefined; });
    document.getElementById('insp_pane_closable')?.addEventListener('change', (e) => { node.closable = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
    document.getElementById('insp_pane_floatable')?.addEventListener('change', (e) => { node.floatable = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
  } else if (node.kind === 'tab_view') {
    wireSimple('insp_tv_variant', (v) => { node.variant = v as typeof node.variant; }, 'change', true);
    wireSimple('insp_tv_pos', (v) => { node.tabPosition = v as typeof node.tabPosition; }, 'change', true);
    document.getElementById('insp_tv_closable')?.addEventListener('change', (e) => { node.closable = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
    document.getElementById('insp_tv_addable')?.addEventListener('change', (e) => { node.addable = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
    wireSimple('insp_tv_tabs', (v) => {
      node.tabs = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p[0])
        .map((p, idx) => ({ id: p[0] || `tab_${idx}`, label: p[1] || p[0], icon: p[2] || undefined, badge: p[3] || undefined }));
    });
  } else if (node.kind === 'tab_page') {
    wireSimple('insp_tp_icon', (v) => { node.icon = v || undefined; });
    wireSimple('insp_tp_badge', (v) => { node.badge = v || undefined; });
    wireSimple('insp_tp_layout', (v) => { node.layout = v as typeof node.layout; }, 'change', true);
    document.getElementById('insp_tp_closable')?.addEventListener('change', (e) => { node.closable = (e.target as HTMLInputElement).checked; callbacks.refreshAll(); });
  } else if (node.kind === 'chart') {
    wireSimple('insp_chart_type', (v) => { node.chartType = v as typeof node.chartType; }, 'change');
    wireSimple('insp_chart_lbl', (v) => { node.labelField = v; });
    wireSimple('insp_chart_val', (v) => { node.valueField = v; });
    wireSimple('insp_chart_color', (v) => { node.accentHex = v; });
  } else if (node.kind === 'stepper') {
    wireSimple('insp_steps', (v) => { node.steps = v.split(',').map((s) => s.trim()).filter(Boolean); });
  } else if (node.kind === 'breadcrumb') {
    wireSimple('insp_bc_items', (v) => { node.items = v.split(',').map((s) => s.trim()).filter(Boolean); });
    wireSimple('insp_bc_sep', (v) => { node.separator = v || '/'; });
  } else if (node.kind === 'date_picker') {
    wireSimple('insp_dp_mode', (v) => { node.mode = v as typeof node.mode; }, 'change');
  } else if (node.kind === 'color_picker') {
    wireSimple('insp_cp_presets', (v) => { node.presets = v.split(',').map((s) => s.trim()).filter(Boolean); });
  } else if (node.kind === 'rating') {
    wireSimple('insp_rating_max', (v) => { node.maxStars = Math.max(1, Math.min(10, Number(v) || 5)); });
  } else if (node.kind === 'code_block') {
    wireSimple('insp_cb_lang', (v) => { node.language = v as typeof node.language; }, 'change');
    wireSimple('insp_cb_code', (v) => { node.staticCode = v; });
  } else if (node.kind === 'tree_view') {
    wireSimple('insp_tv_items', (v) => {
      node.items = v
        .split('\n')
        .map((l) => l.split('|').map((x) => x.trim()))
        .filter((p) => p.length >= 2 && p[0] && p[1])
        .map(([id, label, parentId, badge]) => ({ id, label, parentId: parentId || undefined, badge: badge || undefined }));
    });
  } else if (node.kind === 'canvas_2d') {
    wireSimple('insp_c2d_w', (v) => { node.widthPx = Number(v) || 460; });
    wireSimple('insp_c2d_h', (v) => { node.heightPx = Number(v) || 260; });
    wireSimple('insp_c2d_bg', (v) => { node.bgHex = v.trim(); });
    wireSimple('insp_c2d_brush', (v) => { node.brushColor = v.trim(); });
    wireSimple('insp_c2d_tool', (v) => { node.activeTool = v as typeof node.activeTool; }, 'change');
    wireSimple('insp_c2d_bwidth', (v) => { node.brushWidth = Math.max(1, Number(v) || 3); });
    wireSimple('insp_c2d_aria', (v) => { node.ariaLabel = v; });
    document.getElementById('insp_c2d_grid')?.addEventListener('change', (e) => {
      node.showGrid = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('insp_c2d_draw')?.addEventListener('change', (e) => {
      node.interactiveDraw = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'shape_2d') {
    wireSimple('insp_s2d_kind', (v) => { node.shapeKind = v as typeof node.shapeKind; }, 'change');
    wireSimple('insp_s2d_x', (v) => { node.xExpr = v; });
    wireSimple('insp_s2d_y', (v) => { node.yExpr = v; });
    wireSimple('insp_s2d_w', (v) => { node.widthExpr = v; });
    wireSimple('insp_s2d_h', (v) => { node.heightExpr = v; });
    wireSimple('insp_s2d_r', (v) => { node.radiusExpr = v; });
    wireSimple('insp_s2d_rot', (v) => { node.rotationExpr = v; });
    wireSimple('insp_s2d_fill', (v) => { node.fillHex = v.trim(); });
    wireSimple('insp_s2d_stroke', (v) => { node.strokeHex = v.trim(); });
    wireSimple('insp_s2d_sides', (v) => { node.sidesExpr = v.trim(); const n = Number(v); if (Number.isFinite(n)) node.sides = n; });
    wireSimple('insp_s2d_sw', (v) => { node.strokeWidth = Math.max(0, Number(v) || 0); });
    wireSimple('insp_s2d_text', (v) => { node.textContent = v; });
    wireSimple('insp_s2d_path', (v) => { node.svgPath = v; });
  } else if (node.kind === 'drawing_context') {
    wireSimple('insp_dc_desc', (v) => { node.description = v; });
    wireSimple('insp_dc_script', (v) => { node.script = v; });
    wireSimple('insp_dc_cmds', (v) => {
      try {
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed)) node.commands = parsed;
      } catch {
        // Keep previous commands while typing invalid JSON
      }
    });
    document.getElementById('inspConvertCmdsBtn')?.addEventListener('click', () => {
      node.subGraph = drawingCommandsToSubGraph(node.name, node.commands || [], node.script);
      node.commands = [];
      node.script = '';
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
      callbacks.enterSubProgram(node.id);
    });
  } else if (node.kind === 'draw_cmd_2d') {
    wireSimple('insp_dcmd_op', (v) => { node.op = v as typeof node.op; }, 'change');
    wireSimple('insp_dcmd_x', (v) => { node.xExpr = v; });
    wireSimple('insp_dcmd_y', (v) => { node.yExpr = v; });
    wireSimple('insp_dcmd_w', (v) => { node.wExpr = v; });
    wireSimple('insp_dcmd_h', (v) => { node.hExpr = v; });
    wireSimple('insp_dcmd_r', (v) => { node.rExpr = v; });
    wireSimple('insp_dcmd_x2', (v) => { node.x2Expr = v; });
    wireSimple('insp_dcmd_y2', (v) => { node.y2Expr = v; });
    wireSimple('insp_dcmd_ang', (v) => { node.angleExpr = v; });
    wireSimple('insp_dcmd_sa', (v) => { node.startAngleExpr = v; });
    wireSimple('insp_dcmd_ea', (v) => { node.endAngleExpr = v; });
    wireSimple('insp_dcmd_sides', (v) => { node.sidesExpr = v; });
    wireSimple('insp_dcmd_col', (v) => { node.color = v.trim(); });
    wireSimple('insp_dcmd_col2', (v) => { node.color2 = v.trim(); });
    wireSimple('insp_dcmd_scol', (v) => { node.strokeColor = v.trim(); });
    wireSimple('insp_dcmd_lw', (v) => { node.lineWidth = Math.max(0, Number(v) || 0); });
    wireSimple('insp_dcmd_alpha', (v) => { node.alpha = Math.max(0, Math.min(1, Number(v) || 1)); });
    wireSimple('insp_dcmd_dash', (v) => { node.lineDash = v.trim(); });
    wireSimple('insp_dcmd_txt', (v) => { node.text = v; });
    wireSimple('insp_dcmd_path', (v) => { node.path = v; });
    wireSimple('insp_dcmd_rep', (v) => { node.repeatCountExpr = v.trim(); });
    wireSimple('insp_dcmd_sx', (v) => { node.stepXExpr = v.trim(); });
    wireSimple('insp_dcmd_sy', (v) => { node.stepYExpr = v.trim(); });
    wireSimple('insp_dcmd_sang', (v) => { node.stepAngleExpr = v.trim(); });
  } else if (node.kind === 'draw_group_2d') {
    wireSimple('insp_dg_tx', (v) => { node.translateXExpr = v; });
    wireSimple('insp_dg_ty', (v) => { node.translateYExpr = v; });
    wireSimple('insp_dg_rot', (v) => { node.rotateExpr = v; });
    wireSimple('insp_dg_sx', (v) => { node.scaleXExpr = v; });
    wireSimple('insp_dg_sy', (v) => { node.scaleYExpr = v; });
    wireSimple('insp_dg_alpha', (v) => { node.alphaExpr = v; });
    wireSimple('insp_dg_rep', (v) => { node.repeatCountExpr = v; });
    wireSimple('insp_dg_stepx', (v) => { node.stepXExpr = v; });
    wireSimple('insp_dg_stepy', (v) => { node.stepYExpr = v; });
    wireSimple('insp_dg_stepa', (v) => { node.stepAngleExpr = v; });
  } else if (node.kind === 'viewport_3d') {
    wireSimple('insp_v3d_w', (v) => { node.widthPx = Number(v) || 460; });
    wireSimple('insp_v3d_h', (v) => { node.heightPx = Number(v) || 280; });
    wireSimple('insp_v3d_renderer', (v) => { node.renderer = v as typeof node.renderer; }, 'change');
    wireSimple('insp_v3d_shading', (v) => { node.shading = v as typeof node.shading; }, 'change');
    wireSimple('insp_v3d_cam', (v) => { node.cameraMode = v as typeof node.cameraMode; }, 'change');
    wireSimple('insp_v3d_fov', (v) => { node.fovDeg = Number(v) || 45; });
    wireSimple('insp_v3d_bg', (v) => { node.bgHex = v.trim(); });
    wireSimple('insp_v3d_dist', (v) => { node.cameraDist = Number(v) || 4.6; });
    document.getElementById('insp_v3d_orbit')?.addEventListener('change', (e) => {
      node.enableOrbit = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('insp_v3d_autorot')?.addEventListener('change', (e) => {
      node.autoRotate = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('insp_v3d_grid')?.addEventListener('change', (e) => {
      node.showGrid = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('insp_v3d_wire')?.addEventListener('change', (e) => {
      node.wireframe = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'model_3d') {
    wireSimple('insp_m3d_prim', (v) => { node.primitive = v as typeof node.primitive; }, 'change');
    wireSimple('insp_m3d_segs', (v) => { node.segments = Math.max(3, Number(v) || 24); });
    wireSimple('insp_m3d_px', (v) => { node.posXExpr = v; });
    wireSimple('insp_m3d_py', (v) => { node.posYExpr = v; });
    wireSimple('insp_m3d_pz', (v) => { node.posZExpr = v; });
    wireSimple('insp_m3d_rx', (v) => { node.rotXExpr = v; });
    wireSimple('insp_m3d_ry', (v) => { node.rotYExpr = v; });
    wireSimple('insp_m3d_rz', (v) => { node.rotZExpr = v; });
    wireSimple('insp_m3d_sc', (v) => { node.scaleExpr = v; });
    wireSimple('insp_m3d_col', (v) => { node.material = { ...node.material, colorHex: v.trim() }; });
    wireSimple('insp_m3d_met', (v) => { node.material = { ...node.material, metallic: Math.max(0, Math.min(1, Number(v) || 0)) }; });
    wireSimple('insp_m3d_rough', (v) => { node.material = { ...node.material, roughness: Math.max(0.05, Math.min(1, Number(v) || 0.3)) }; });
    wireSimple('insp_m3d_obj', (v) => { node.objSource = v; });
  } else if (node.kind === 'light_3d') {
    wireSimple('insp_l3d_kind', (v) => { node.lightKind = v as typeof node.lightKind; }, 'change');
    wireSimple('insp_l3d_col', (v) => { node.colorHex = v.trim(); });
    wireSimple('insp_l3d_int', (v) => { node.intensity = Number(v) || 1; });
    wireSimple('insp_l3d_px', (v) => { node.posX = Number(v) || 0; });
    wireSimple('insp_l3d_py', (v) => { node.posY = Number(v) || 0; });
    wireSimple('insp_l3d_pz', (v) => { node.posZ = Number(v) || 0; });
  } else if (node.kind === 'transform_3d') {
    wireSimple('insp_t3d_px', (v) => { node.posXExpr = v; });
    wireSimple('insp_t3d_py', (v) => { node.posYExpr = v; });
    wireSimple('insp_t3d_pz', (v) => { node.posZExpr = v; });
    wireSimple('insp_t3d_rx', (v) => { node.rotXExpr = v; });
    wireSimple('insp_t3d_ry', (v) => { node.rotYExpr = v; });
    wireSimple('insp_t3d_rz', (v) => { node.rotZExpr = v; });
    wireSimple('insp_t3d_sc', (v) => { node.scaleExpr = v; });
    wireSimple('insp_t3d_rep', (v) => { node.repeatCountExpr = v; });
    wireSimple('insp_t3d_sry', (v) => { node.stepRotYExpr = v; });
  } else if (node.kind === 'camera_3d') {
    wireSimple('insp_cam_mode', (v) => { node.cameraMode = v as typeof node.cameraMode; }, 'change');
    wireSimple('insp_cam_fov', (v) => { node.fovExpr = v; });
    wireSimple('insp_cam_ex', (v) => { node.eyeXExpr = v; });
    wireSimple('insp_cam_ey', (v) => { node.eyeYExpr = v; });
    wireSimple('insp_cam_ez', (v) => { node.eyeZExpr = v; });
    wireSimple('insp_cam_tx', (v) => { node.targetXExpr = v; });
    wireSimple('insp_cam_ty', (v) => { node.targetYExpr = v; });
    wireSimple('insp_cam_tz', (v) => { node.targetZExpr = v; });
  } else if (node.kind === 'material_3d') {
    wireSimple('insp_mat_pat', (v) => { node.pattern = v as typeof node.pattern; }, 'change');
    wireSimple('insp_mat_ps', (v) => { node.patternScale = Math.max(0.5, Number(v) || 4); });
    wireSimple('insp_mat_c1', (v) => { node.colorHex = v.trim(); });
    wireSimple('insp_mat_c2', (v) => { node.secondaryColorHex = v.trim(); });
    wireSimple('insp_mat_met', (v) => { node.metallic = Math.max(0, Math.min(1, Number(v) || 0)); });
    wireSimple('insp_mat_rgh', (v) => { node.roughness = Math.max(0.05, Math.min(1, Number(v) || 0.25)); });
    wireSimple('insp_mat_op', (v) => { node.opacity = Math.max(0.1, Math.min(1, Number(v) || 1)); });
  } else if (node.kind === 'rich_document') {
    wireSimple('insp_rd_title', (v) => { node.title = v; });
    wireSimple('insp_rd_sub', (v) => { node.subtitle = v; });
    wireSimple('insp_rd_auth', (v) => { node.author = v; });
    wireSimple('insp_rd_theme', (v) => { node.docTheme = v as typeof node.docTheme; }, 'change');
    wireSimple('insp_rd_page', (v) => { node.pageSize = v as typeof node.pageSize; }, 'change');
    wireSimple('insp_rd_md', (v) => { node.markdownSource = v; });
    const wireChk = (id: string, fn: (checked: boolean) => void) => {
      document.getElementById(id)?.addEventListener('change', (e) => {
        fn((e.target as HTMLInputElement).checked);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    wireChk('insp_rd_edit', (c) => { node.editable = c; });
    wireChk('insp_rd_tb', (c) => { node.showToolbar = c; });
    wireChk('insp_rd_toc', (c) => { node.showOutline = c; });
    wireChk('insp_rd_wc', (c) => { node.showWordCount = c; });
    wireChk('insp_rd_exp', (c) => { node.showExportBar = c; });
  } else if (node.kind === 'doc_section') {
    wireSimple('insp_ds_head', (v) => { node.heading = v; });
    wireSimple('insp_ds_lvl', (v) => { node.headingLevel = Math.min(6, Math.max(1, Number(v) || 2)) as 1 | 2 | 3 | 4 | 5 | 6; }, 'change');
    wireSimple('insp_ds_cols', (v) => { node.columns = Math.min(3, Math.max(1, Number(v) || 1)) as 1 | 2 | 3; }, 'change');
    wireSimple('insp_ds_body', (v) => { node.bodyMarkdown = v; });
    document.getElementById('insp_ds_pb')?.addEventListener('change', (e) => {
      node.pageBreakBefore = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'doc_paragraph') {
    wireSimple('insp_dp_bk', (v) => { node.blockKind = v as typeof node.blockKind; }, 'change');
    wireSimple('insp_dp_al', (v) => { node.align = v as typeof node.align; }, 'change');
    wireSimple('insp_dp_txt', (v) => { node.text = v; });
    wireSimple('insp_dp_lang', (v) => { node.codeLang = v; });
    wireSimple('insp_dp_href', (v) => { node.linkHref = v.trim(); });
    for (const [id, key] of [['insp_dp_b', 'bold'], ['insp_dp_i', 'italic'], ['insp_dp_u', 'underline']] as const) {
      document.getElementById(id)?.addEventListener('change', (e) => {
        node[key] = (e.target as HTMLInputElement).checked;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    }
  } else if (node.kind === 'doc_table') {
    wireSimple('insp_dt_cap', (v) => { node.caption = v; });
    wireSimple('insp_dt_hdrs', (v) => { node.headers = v.split(',').map((s) => s.trim()).filter(Boolean); });
    wireSimple('insp_dt_rows', (v) => {
      node.staticRows = v.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('|').map((c) => c.trim()));
    });
  } else if (node.kind === 'doc_callout') {
    wireSimple('insp_dco_kind', (v) => { node.calloutKind = v as typeof node.calloutKind; }, 'change');
    wireSimple('insp_dco_acc', (v) => { node.accentHex = v.trim(); });
    wireSimple('insp_dco_title', (v) => { node.title = v; });
    wireSimple('insp_dco_body', (v) => { node.body = v; });
    wireSimple('insp_dco_cite', (v) => { node.citeOrCaption = v; });
  } else if (node.kind === 'doc_inline') {
    wireSimple('insp_di_kind', (v) => { node.inlineKind = v as typeof node.inlineKind; }, 'change');
    wireSimple('insp_di_bvar', (v) => { node.badgeVariant = v as typeof node.badgeVariant; }, 'change');
    wireSimple('insp_di_txt', (v) => { node.text = v; });
    wireSimple('insp_di_expr', (v) => { node.expr = v; });
    wireSimple('insp_di_href', (v) => { node.href = v.trim(); });
    wireSimple('insp_di_fn', (v) => { node.footnoteId = v.trim(); });
    wireSimple('insp_di_col', (v) => { node.colorHex = v.trim() || undefined; });
    wireSimple('insp_di_hl', (v) => { node.highlightHex = v.trim() || undefined; });
    for (const [id, key] of [['insp_di_b', 'bold'], ['insp_di_i', 'italic'], ['insp_di_u', 'underline'], ['insp_di_c', 'code']] as const) {
      document.getElementById(id)?.addEventListener('change', (e) => {
        node[key] = (e.target as HTMLInputElement).checked;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    }
  } else if (node.kind === 'doc_list_item') {
    wireSimple('insp_dli_txt', (v) => { node.text = v; });
    wireSimple('insp_dli_cexpr', (v) => { node.checkedExpr = v; });
    wireSimple('insp_dli_ind', (v) => { node.indentLevel = Math.min(2, Math.max(0, Number(v) || 0)) as 0 | 1 | 2; }, 'change');
    document.getElementById('insp_dli_chk')?.addEventListener('change', (e) => {
      node.checked = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'doc_table_row') {
    wireSimple('insp_dtr_hl', (v) => { node.highlightHex = v.trim() || undefined; });
    wireSimple('insp_dtr_cells', (v) => { node.cells = v.split('|').map((c) => c.trim()).filter((c, i, arr) => c.length > 0 || arr.length === 1); });
    document.getElementById('insp_dtr_hdr')?.addEventListener('change', (e) => {
      node.isHeader = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'doc_fragment') {
    wireSimple('insp_df_name', (v) => { node.fragmentName = v; });
    wireSimple('insp_df_cols', (v) => { node.columns = Math.min(3, Math.max(1, Number(v) || 1)) as 1 | 2 | 3; }, 'change');
    wireSimple('insp_df_cond', (v) => { node.conditionExpr = v; });
    wireSimple('insp_df_desc', (v) => { node.description = v; });
    document.getElementById('insp_df_pb')?.addEventListener('change', (e) => {
      node.pageBreakBefore = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'doc_style') {
    wireSimple('insp_dsty_theme', (v) => { node.docTheme = v as typeof node.docTheme; }, 'change');
    wireSimple('insp_dsty_page', (v) => { node.pageSize = v as typeof node.pageSize; }, 'change');
    wireSimple('insp_dsty_font', (v) => { node.fontFamily = v; });
    wireSimple('insp_dsty_fs', (v) => { node.baseFontSizePx = Math.max(8, Math.min(72, Number(v) || 14)); });
    wireSimple('insp_dsty_lh', (v) => { node.lineHeight = Math.max(0.8, Math.min(3.5, Number(v) || 1.65)); });
    wireSimple('insp_dsty_acc', (v) => { node.accentHex = v.trim() || undefined; });
    wireSimple('insp_dsty_hdr', (v) => { node.headerText = v; });
    wireSimple('insp_dsty_ftr', (v) => { node.footerText = v; });
  } else if (node.kind === 'audio_clip') {
    wireSimple('insp_ac_src', (v) => { node.sourceKind = v as typeof node.sourceKind; }, 'change');
    wireSimple('insp_ac_sr', (v) => { node.sampleRate = Number(v) || 22050; });
    wireSimple('insp_ac_dur', (v) => { node.durationSec = Number(v) || 2; });
    wireSimple('insp_ac_freq', (v) => { node.freqHzExpr = v; });
    wireSimple('insp_ac_url', (v) => { node.mediaUrl = v.trim(); });
  } else if (node.kind === 'audio_dsp') {
    wireSimple('insp_ad_kind', (v) => { node.dspKind = v as typeof node.dspKind; }, 'change');
    wireSimple('insp_ad_p1', (v) => { node.param1Expr = v; });
    wireSimple('insp_ad_p2', (v) => { node.param2Expr = v; });
    wireSimple('insp_ad_mix', (v) => { node.mixExpr = v; });
    document.getElementById('insp_ad_byp')?.addEventListener('change', (e) => {
      node.bypass = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'audio_editor') {
    wireSimple('insp_ae_title', (v) => { node.title = v; });
    wireSimple('insp_ae_sr', (v) => { node.sampleRate = Number(v) || 22050; });
    for (const [id, key] of [['insp_ae_wf', 'showWaveform'], ['insp_ae_sp', 'showSpectrum'], ['insp_ae_mt', 'showMeters']] as const) {
      document.getElementById(id)?.addEventListener('change', (e) => {
        node[key] = (e.target as HTMLInputElement).checked;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    }
  } else if (node.kind === 'video_clip') {
    wireSimple('insp_vc_src', (v) => { node.sourceKind = v as typeof node.sourceKind; }, 'change');
    wireSimple('insp_vc_fps', (v) => { node.fps = Number(v) || 24; });
    wireSimple('insp_vc_w', (v) => { node.widthPx = Number(v) || 320; });
    wireSimple('insp_vc_h', (v) => { node.heightPx = Number(v) || 180; });
    wireSimple('insp_vc_fc', (v) => { node.frameCount = Math.max(1, Number(v) || 48); node.outFrame = Math.min(node.outFrame, node.frameCount - 1); });
  } else if (node.kind === 'video_dsp') {
    wireSimple('insp_vd_kind', (v) => { node.dspKind = v as typeof node.dspKind; }, 'change');
    wireSimple('insp_vd_lut', (v) => { node.lutPreset = v as typeof node.lutPreset; }, 'change');
    wireSimple('insp_vd_amt', (v) => { node.amountExpr = v; });
    wireSimple('insp_vd_p2', (v) => { node.param2Expr = v; });
    wireSimple('insp_vd_key', (v) => { node.keyHex = v.trim(); });
    document.getElementById('insp_vd_byp')?.addEventListener('change', (e) => {
      node.bypass = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'video_editor') {
    wireSimple('insp_ve_title', (v) => { node.title = v; });
    wireSimple('insp_ve_w', (v) => { node.widthPx = Number(v) || 360; });
    wireSimple('insp_ve_h', (v) => { node.heightPx = Number(v) || 202; });
    wireSimple('insp_ve_fps', (v) => { node.fps = Number(v) || 24; });
    for (const [id, key] of [['insp_ve_fs', 'showFilmstrip'], ['insp_ve_hs', 'showHistogram'], ['insp_ve_pt', 'allowFramePaint']] as const) {
      document.getElementById(id)?.addEventListener('change', (e) => {
        node[key] = (e.target as HTMLInputElement).checked;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    }
  } else if (node.kind === 'ribbon') {
    wireSimple('insp_rib_app', (v) => { node.appTitle = v; });
    wireSimple('insp_rib_doc', (v) => { node.documentTitle = v; });
    wireSimple('insp_rib_theme', (v) => { node.theme = v as typeof node.theme; });
    wireSimple('insp_rib_layout', (v) => { node.layoutMode = v as typeof node.layoutMode; });
    wireSimple('insp_rib_accent', (v) => { node.accentHex = v.trim(); });
    wireSimple('insp_rib_file', (v) => { node.fileLabel = v; });
    wireSimple('insp_rib_tpl', (v) => { node.templateName = v.trim() || undefined; });
    for (const [id, key] of [['insp_rib_qat', 'showQat'], ['insp_rib_bs', 'showFileBackstage'], ['insp_rib_srch', 'showSearch'], ['insp_rib_kt', 'showKeyTips']] as const) {
      document.getElementById(id)?.addEventListener('change', (e) => {
        node[key] = (e.target as HTMLInputElement).checked;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    }
  } else if (node.kind === 'ribbon_tab') {
    wireSimple('insp_rt_id', (v) => { node.tabId = v.trim(); });
    wireSimple('insp_rt_lbl', (v) => { node.label = v; });
    wireSimple('insp_rt_kt', (v) => { node.keyTip = v.trim().toUpperCase(); });
    wireSimple('insp_rt_ctx', (v) => { node.contextualGroup = v.trim() || undefined; });
    wireSimple('insp_rt_clr', (v) => { node.contextualColorHex = v.trim() || undefined; });
    wireSimple('insp_rt_vis', (v) => { node.visibleWhenExpr = v.trim() || undefined; });
  } else if (node.kind === 'ribbon_group') {
    wireSimple('insp_rg_id', (v) => { node.groupId = v.trim(); });
    wireSimple('insp_rg_lbl', (v) => { node.label = v; });
    document.getElementById('insp_rg_dlg')?.addEventListener('change', (e) => {
      node.showDialogLauncher = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'ribbon_button') {
    wireSimple('insp_rb_lbl', (v) => { node.label = v; });
    wireSimple('insp_rb_ico', (v) => { node.icon = v; });
    wireSimple('insp_rb_kt', (v) => { node.keyTip = v.trim().toUpperCase(); });
    wireSimple('insp_rb_kind', (v) => { node.buttonKind = v as typeof node.buttonKind; });
    wireSimple('insp_rb_sz', (v) => { node.size = v as typeof node.size; });
    wireSimple('insp_rb_chk', (v) => { node.checkedExpr = v.trim() || undefined; });
    wireSimple('insp_rb_dis', (v) => { node.disabledExpr = v.trim() || undefined; });
    wireSimple('insp_rb_act', (v) => { node.actionExpr = v.trim() || undefined; });
    document.getElementById('insp_rb_qat')?.addEventListener('change', (e) => {
      node.pinToQat = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'ribbon_gallery') {
    wireSimple('insp_rgal_title', (v) => { node.title = v; });
    wireSimple('insp_rgal_cols', (v) => { node.columns = Math.max(1, Number(v) || 3); });
    wireSimple('insp_rgal_sel', (v) => { node.selectedExpr = v.trim() || undefined; });
    document.getElementById('insp_rgal_exp')?.addEventListener('change', (e) => {
      node.allowExpandPopover = (e.target as HTMLInputElement).checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'report_document') {
    wireSimple('insp_rpt_title', (v) => { node.title = v; });
    wireSimple('insp_rpt_sub', (v) => { node.subtitle = v; });
    wireSimple('insp_rpt_grp', (v) => { node.groupByField = v.trim(); });
    wireSimple('insp_rpt_sort', (v) => { node.sortByField = v.trim(); });
    wireSimple('insp_rpt_pg', (v) => { node.pageSize = v as typeof node.pageSize; }, 'change');
    wireSimple('insp_rpt_or', (v) => { node.orientation = v as typeof node.orientation; }, 'change');
    wireSimple('insp_rpt_hex', (v) => { node.themeHex = v.trim(); });
  } else if (node.kind === 'report_band') {
    wireSimple('insp_rbnd_kind', (v) => { node.bandKind = v as typeof node.bandKind; }, 'change');
    wireSimple('insp_rbnd_cols', (v) => { node.columns = Math.min(3, Math.max(1, Number(v) || 1)) as 1 | 2 | 3; }, 'change');
    wireSimple('insp_rbnd_title', (v) => { node.title = v; });
    wireSimple('insp_rbnd_flt', (v) => { node.filterExpr = v; });
  } else if (node.kind === 'report_field') {
    wireSimple('insp_rf_kind', (v) => { node.fieldKind = v as typeof node.fieldKind; }, 'change');
    wireSimple('insp_rf_agg', (v) => { node.aggregateFn = v as typeof node.aggregateFn; }, 'change');
    wireSimple('insp_rf_lbl', (v) => { node.label = v; });
    wireSimple('insp_rf_key', (v) => { node.fieldName = v.trim(); });
    wireSimple('insp_rf_expr', (v) => { node.expr = v; });
    wireSimple('insp_rf_fmt', (v) => { node.format = v as typeof node.format; }, 'change');
    wireSimple('insp_rf_cur', (v) => { node.currencySymbol = v; });
    wireSimple('insp_rf_dec', (v) => { node.decimals = Math.max(0, Math.min(6, Number(v) || 0)); });
  } else if (node.kind === 'report_chart') {
    wireSimple('insp_rc_kind', (v) => { node.chartKind = v as typeof node.chartKind; }, 'change');
    wireSimple('insp_rc_title', (v) => { node.title = v; });
    wireSimple('insp_rc_lf', (v) => { node.labelField = v.trim(); });
    wireSimple('insp_rc_vf', (v) => { node.valueField = v.trim(); });
    wireSimple('insp_rc_pal', (v) => { node.paletteHex = v.trim(); });
  } else if (node.kind === 'form_builder') {
    wireSimple('insp_fb_title', (v) => { node.title = v; });
    wireSimple('insp_fb_sub', (v) => { node.subtitle = v; });
    wireSimple('insp_fb_lay', (v) => { node.layoutMode = v as typeof node.layoutMode; }, 'change');
    wireSimple('insp_fb_btn', (v) => { node.submitLabel = v; });
    document.getElementById('insp_fb_pdf')?.addEventListener('change', (e) => { node.allowPdfExport = (e.target as HTMLInputElement).checked; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_fb_docx')?.addEventListener('change', (e) => { node.allowDocxExport = (e.target as HTMLInputElement).checked; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'form_section') {
    wireSimple('insp_fs_title', (v) => { node.title = v; });
    wireSimple('insp_fs_step', (v) => { node.stepOrder = Math.max(1, Number(v) || 1); });
    wireSimple('insp_fs_cols', (v) => { node.columns = Math.min(3, Math.max(1, Number(v) || 2)) as 1 | 2 | 3; }, 'change');
    wireSimple('insp_fs_vis', (v) => { node.visibleExpr = v; });
  } else if (node.kind === 'form_field') {
    wireSimple('insp_ff_type', (v) => { node.fieldType = v as typeof node.fieldType; }, 'change');
    wireSimple('insp_ff_key', (v) => { node.fieldKey = v.trim(); });
    wireSimple('insp_ff_lbl', (v) => { node.label = v; });
    wireSimple('insp_ff_def', (v) => { node.defaultValue = v; });
    wireSimple('insp_ff_opts', (v) => { node.options = v.split(',').map((s) => s.trim()).filter(Boolean); });
    wireSimple('insp_ff_min', (v) => { node.min = v.trim() === '' ? undefined : Number(v); });
    wireSimple('insp_ff_max', (v) => { node.max = v.trim() === '' ? undefined : Number(v); });
    wireSimple('insp_ff_vis', (v) => { node.visibleExpr = v; });
    wireSimple('insp_ff_val', (v) => { if (node.fieldType === 'computed') node.computedExpr = v; else node.validationExpr = v; });
    document.getElementById('insp_ff_req')?.addEventListener('change', (e) => { node.required = (e.target as HTMLInputElement).checked; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'office_document') {
    wireSimple('insp_od_title', (v) => { node.title = v; });
    wireSimple('insp_od_sub', (v) => { node.subject = v; });
    wireSimple('insp_od_fmt', (v) => { node.officeFormat = v as typeof node.officeFormat; }, 'change');
    wireSimple('insp_od_hex', (v) => { node.themeHex = v.trim(); });
  } else if (node.kind === 'office_sheet') {
    wireSimple('insp_osh_name', (v) => { node.sheetName = v; });
    wireSimple('insp_osh_fml', (v) => { const parts = v.split('|').map((s) => s.trim()); node.formulaRows = parts.some(Boolean) ? [{ label: parts[0] || 'Total', formulas: parts }] : []; });
    document.getElementById('insp_osh_frz')?.addEventListener('change', (e) => { node.freezeHeaderRow = (e.target as HTMLInputElement).checked; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
    document.getElementById('insp_osh_flt')?.addEventListener('change', (e) => { node.autoFilter = (e.target as HTMLInputElement).checked; syncActiveSubProgramBack(state); callbacks.refreshAll({ rebuildPreview: true, skipInspector: true }); });
  } else if (node.kind === 'office_slide') {
    wireSimple('insp_osl_lay', (v) => { node.slideLayout = v as typeof node.slideLayout; }, 'change');
    wireSimple('insp_osl_acc', (v) => { node.accentHex = v.trim(); });
    wireSimple('insp_osl_title', (v) => { node.title = v; });
    wireSimple('insp_osl_bul', (v) => { node.bullets = v.split('\n').map((s) => s.trim()).filter(Boolean); });
    wireSimple('insp_osl_notes', (v) => { node.speakerNotes = v; });
  } else if (node.kind === 'office_section') {
    wireSimple('insp_osec_h', (v) => { node.heading = v; });
    wireSimple('insp_osec_lvl', (v) => { node.headingLevel = Math.min(6, Math.max(1, Number(v) || 1)) as 1 | 2 | 3 | 4 | 5 | 6; }, 'change');
    wireSimple('insp_osec_wm', (v) => { node.watermarkText = v; });
    wireSimple('insp_osec_body', (v) => { node.bodyMarkdown = v; });
    wireSimple('insp_osec_cond', (v) => { node.conditionExpr = v; });
  } else if (node.kind === 'math_const') {
    wireSimple('insp_mc_kind', (v) => { node.constKind = v as typeof node.constKind; }, 'change');
    wireSimple('insp_mc_x', (v) => { node.valueX = Number(v) || 0; });
    wireSimple('insp_mc_y', (v) => { node.valueY = Number(v) || 0; });
    wireSimple('insp_mc_unit', (v) => { node.unit = v; });
  } else if (node.kind === 'math_op') {
    wireSimple('insp_mo_op', (v) => { node.op = v as typeof node.op; }, 'change');
    wireSimple('insp_mo_a', (v) => { node.aExpr = v; });
    wireSimple('insp_mo_b', (v) => { node.bExpr = v; });
  } else if (node.kind === 'physics_force') {
    wireSimple('insp_pf_kind', (v) => { node.forceKind = v as typeof node.forceKind; }, 'change');
    wireSimple('insp_pf_fx', (v) => { node.fxExpr = v; });
    wireSimple('insp_pf_fy', (v) => { node.fyExpr = v; });
    wireSimple('insp_pf_stiff', (v) => { node.stiffness = Number(v) || 0; });
  } else if (node.kind === 'physics_body') {
    wireSimple('insp_pb_mass', (v) => { node.mass = Number(v) || 1; });
    wireSimple('insp_pb_rest', (v) => { node.restitution = Number(v) || 0; });
    wireSimple('insp_pb_lbl', (v) => { node.label = v; });
    wireSimple('insp_pb_fill', (v) => { node.fillHex = v.trim(); });
  } else if (node.kind === 'physics_world') {
    wireSimple('insp_pw_title', (v) => { node.title = v; });
    wireSimple('insp_pw_g', (v) => { node.gravityY = Number(v) || 0; });
    wireSimple('insp_pw_damp', (v) => { node.damping = Number(v) || 0.995; });
  } else if (node.kind === 'mesh_vertex_3d') {
    wireSimple('insp_mv_kind', (v) => { node.primKind = v as typeof node.primKind; }, 'change');
    wireSimple('insp_mv_col', (v) => { node.colorHex = v.trim(); });
    wireSimple('insp_mv_x', (v) => { node.xExpr = v; });
    wireSimple('insp_mv_y', (v) => { node.yExpr = v; });
    wireSimple('insp_mv_z', (v) => { node.zExpr = v; });
  } else if (node.kind === 'shader_op_3d') {
    wireSimple('insp_sh_op', (v) => { node.shaderOp = v as typeof node.shaderOp; }, 'change');
    wireSimple('insp_sh_sc', (v) => { node.scaleExpr = v; });
    wireSimple('insp_sh_ca', (v) => { node.colorAHex = v.trim(); });
    wireSimple('insp_sh_cb', (v) => { node.colorBHex = v.trim(); });
  } else if (node.kind === 'audio_osc') {
    wireSimple('insp_osc_k', (v) => { node.oscKind = v as typeof node.oscKind; }, 'change');
    wireSimple('insp_osc_f', (v) => { node.freqExpr = v; });
    wireSimple('insp_osc_g', (v) => { node.gainExpr = v; });
  } else if (node.kind === 'video_pixel_op') {
    wireSimple('insp_px_op', (v) => { node.pixelOp = v as typeof node.pixelOp; }, 'change');
    wireSimple('insp_px_str', (v) => { node.strengthExpr = v; });
  } else if (node.kind === 'ribbon_command') {
    wireSimple('insp_rc_role', (v) => { node.role = v as typeof node.role; }, 'change');
    wireSimple('insp_rc_lbl', (v) => { node.label = v; });
    wireSimple('insp_rc_sc', (v) => { node.shortcut = v; });
  } else if (node.kind === 'office_cell') {
    wireSimple('insp_oc_ref', (v) => { node.cellRef = v.trim(); });
    wireSimple('insp_oc_val', (v) => { node.valueExpr = v; });
    wireSimple('insp_oc_fml', (v) => { node.formulaExpr = v; });
  } else if (node.kind === 'office_run') {
    wireSimple('insp_or_txt', (v) => { node.text = v; });
    wireSimple('insp_or_pt', (v) => { node.fontSizePt = Number(v) || 12; });
    wireSimple('insp_or_col', (v) => { node.colorHex = v.trim(); });
  } else if (node.kind === 'form_rule') {
    wireSimple('insp_fr_kind', (v) => { node.ruleKind = v as typeof node.ruleKind; }, 'change');
    wireSimple('insp_fr_key', (v) => { node.targetFieldKey = v.trim(); });
    wireSimple('insp_fr_expr', (v) => { node.expr = v; });
    wireSimple('insp_fr_msg', (v) => { node.errorMessage = v; });
  } else if (node.kind === 'ui_atom') {
    wireSimple('insp_ua_kind', (v) => { node.atomKind = v as typeof node.atomKind; }, 'change');
    wireSimple('insp_ua_bg', (v) => { node.bgHex = v.trim(); });
    wireSimple('insp_ua_txt', (v) => { node.text = v; });
  } else if (node.kind === 'schema_field') {
    wireSimple('insp_sf_name', (v) => { node.fieldName = v.trim(); });
    wireSimple('insp_sf_type', (v) => { node.fieldType = v as typeof node.fieldType; }, 'change');
    wireSimple('insp_sf_path', (v) => { node.docPath = v.trim() || undefined; });
    wireSimple('insp_sf_def', (v) => { node.defaultValue = v || undefined; });
    wireSimple('insp_sf_val', (v) => { node.validationExpr = v.trim() || undefined; });
    const bindChk = (id: string, fn: (b: boolean) => void) => {
      document.getElementById(id)?.addEventListener('change', (ev) => {
        callbacks.recordHistory();
        fn((ev.target as HTMLInputElement).checked);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    };
    bindChk('insp_sf_pk', (b) => { node.primaryKey = b; });
    bindChk('insp_sf_auto', (b) => { node.autoIncrement = b; });
    bindChk('insp_sf_uniq', (b) => { node.unique = b; });
    bindChk('insp_sf_null', (b) => { node.nullable = b; });
  } else if (node.kind === 'schema_relation') {
    wireSimple('insp_sr_kind', (v) => { node.relationKind = v as typeof node.relationKind; }, 'change');
    wireSimple('insp_sr_del', (v) => { node.onDelete = v as typeof node.onDelete; }, 'change');
    wireSimple('insp_sr_src', (v) => { node.sourceField = v.trim(); });
    wireSimple('insp_sr_tbl', (v) => { node.targetTable = v.trim(); });
    wireSimple('insp_sr_tgt', (v) => { node.targetField = v.trim(); });
  } else if (node.kind === 'schema_index') {
    wireSimple('insp_si_kind', (v) => { node.indexKind = v as typeof node.indexKind; }, 'change');
    wireSimple('insp_si_name', (v) => { node.indexName = v.trim(); });
    wireSimple('insp_si_flds', (v) => { node.fieldsCsv = v.trim(); });
    wireSimple('insp_si_ttl', (v) => { node.ttlSeconds = v.trim() ? Number(v) : undefined; });
    wireSimple('insp_si_chk', (v) => { node.checkExpr = v.trim() || undefined; });
  } else if (node.kind === 'data_seed') {
    wireSimple('insp_sd_pat', (v) => { node.generatorPattern = v as typeof node.generatorPattern; }, 'change');
    wireSimple('insp_sd_cnt', (v) => { node.virtualCount = Number(v) || 3; });
    wireSimple('insp_sd_json', (v) => {
      try {
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed)) node.rows = parsed;
      } catch {
        // Ignore partial JSON while editing
      }
    });
  } else if (node.kind === 'data_schema') {
    wireSimple('insp_dsc_tbl', (v) => { node.tableName = v.trim(); });
    wireSimple('insp_dsc_mod', (v) => { node.schemaModel = v as typeof node.schemaModel; }, 'change');
    wireSimple('insp_dsc_ns', (v) => { node.namespace = v.trim() || undefined; });
  } else if (node.kind === 'custom_datasource') {
    wireSimple('insp_cds_drv', (v) => { node.driverKind = v as typeof node.driverKind; }, 'change');
    wireSimple('insp_cds_mode', (v) => { node.executionMode = v as typeof node.executionMode; }, 'change');
    wireSimple('insp_cds_db', (v) => { node.databaseName = v.trim(); });
    wireSimple('insp_cds_adp', (v) => { node.adapterId = v.trim(); });
    wireSimple('insp_cds_uri', (v) => { node.connectionUri = v.trim(); });
    wireSimple('insp_cds_cfg', (v) => { node.pluginConfigJson = v; });
  } else if (node.kind === 'data_migration') {
    wireSimple('insp_dm_ver', (v) => { node.version = v.trim(); });
    wireSimple('insp_dm_dl', (v) => { node.targetDialect = v as typeof node.targetDialect; }, 'change');
    document.getElementById('insp_dm_seed')?.addEventListener('change', (ev) => {
      callbacks.recordHistory();
      node.includeSeedData = (ev.target as HTMLInputElement).checked;
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('insp_dm_drop')?.addEventListener('change', (ev) => {
      callbacks.recordHistory();
      node.dropIfExists = (ev.target as HTMLInputElement).checked;
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'db_workbench') {
    wireSimple('insp_dbw_title', (v) => { node.title = v; });
    wireSimple('insp_dbw_tab', (v) => { node.defaultTab = v as typeof node.defaultTab; }, 'change');
    wireSimple('insp_dbw_acc', (v) => { node.accentHex = v.trim(); });
    document.getElementById('insp_dbw_crud')?.addEventListener('change', (ev) => {
      callbacks.recordHistory();
      node.allowCrud = (ev.target as HTMLInputElement).checked;
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
    document.getElementById('insp_dbw_json')?.addEventListener('change', (ev) => {
      callbacks.recordHistory();
      node.showDocumentJson = (ev.target as HTMLInputElement).checked;
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  } else if (node.kind === 'fsm_state_atom') {
    wireSimple('insp_fsm_st', (v) => { node.stateKey = v.trim(); });
    wireSimple('insp_fsm_ev', (v) => { node.eventName = v.trim(); });
    wireSimple('insp_fsm_tgt', (v) => { node.targetState = v.trim(); });
    wireSimple('insp_fsm_grd', (v) => { node.guardExpr = v.trim() || undefined; });
  } else if (node.kind === 'query_op_atom') {
    wireSimple('insp_qo_kind', (v) => { node.opKind = v as typeof node.opKind; }, 'change');
    wireSimple('insp_qo_fld', (v) => { node.fieldExpr = v.trim(); });
    wireSimple('insp_qo_cond', (v) => { node.conditionExpr = v.trim() || undefined; });
    wireSimple('insp_qo_lim', (v) => { node.limitCount = Number(v) || 50; });
  } else if (node.kind === 'style_prop_atom') {
    wireSimple('insp_sp_kind', (v) => { node.propKind = v as typeof node.propKind; }, 'change');
    wireSimple('insp_sp_key', (v) => { node.propKey = v.trim(); });
    wireSimple('insp_sp_val', (v) => { node.propValue = v.trim(); });
  } else if (node.kind === 'ui_event_atom') {
    wireSimple('insp_ue_kind', (v) => { node.eventKind = v as typeof node.eventKind; }, 'change');
    wireSimple('insp_ue_port', (v) => { node.targetPort = v.trim(); });
    wireSimple('insp_ue_hdl', (v) => { node.handlerExpr = v; });
  } else if (node.kind === 'chart_series_atom') {
    wireSimple('insp_cs_kind', (v) => { node.markKind = v as typeof node.markKind; }, 'change');
    wireSimple('insp_cs_col', (v) => { node.colorHex = v.trim(); });
    wireSimple('insp_cs_key', (v) => { node.seriesKey = v.trim(); });
    wireSimple('insp_cs_val', (v) => { node.valueExpr = v; });
  } else if (node.kind === 'lean_axiom_atom') {
    wireSimple('insp_la_kind', (v) => { node.atomKind = v as typeof node.atomKind; }, 'change');
    wireSimple('insp_la_sym', (v) => { node.symbolName = v.trim(); });
    wireSimple('insp_la_expr', (v) => { node.leanExpr = v; });
  } else if (node.kind === 'audio_sample_atom') {
    wireSimple('insp_as_kind', (v) => { node.atomKind = v as typeof node.atomKind; }, 'change');
    wireSimple('insp_as_sr', (v) => { node.sampleRateHz = Number(v) || 48000; });
    wireSimple('insp_as_prm', (v) => { node.paramExpr = v; });
  } else if (node.kind === 'video_frame_atom') {
    wireSimple('insp_vf_kind', (v) => { node.atomKind = v as typeof node.atomKind; }, 'change');
    wireSimple('insp_vf_idx', (v) => { node.frameIndex = Number(v) || 0; });
    wireSimple('insp_vf_op', (v) => { node.opacityExpr = v; });
    wireSimple('insp_vf_bl', (v) => { node.blendMode = v as typeof node.blendMode; }, 'change');
  } else if (node.kind === 'dcs_tag_atom') {
    wireSimple('insp_dt_id', (v) => { node.tagId = v.trim(); });
    wireSimple('insp_dt_io', (v) => { node.ioKind = v as typeof node.ioKind; }, 'change');
    wireSimple('insp_dt_min', (v) => { node.engMin = Number(v); });
    wireSimple('insp_dt_max', (v) => { node.engMax = Number(v); });
    wireSimple('insp_dt_unit', (v) => { node.unit = v.trim(); });
    wireSimple('insp_dt_init', (v) => { node.initValue = Number(v); });
    wireSimple('insp_dt_tau', (v) => { node.filterTauSec = Number(v); });
  } else if (node.kind === 'dcs_signal_atom') {
    wireSimple('insp_ds_op', (v) => { node.opKind = v as typeof node.opKind; }, 'change');
    wireSimple('insp_ds_gain', (v) => { node.gain = Number(v); });
    wireSimple('insp_ds_tau', (v) => { node.tauSec = Number(v); });
    wireSimple('insp_ds_bias', (v) => { node.bias = Number(v); });
  } else if (node.kind === 'dcs_interlock_atom') {
    wireSimple('insp_di_id', (v) => { node.interlockId = v.trim(); });
    wireSimple('insp_di_sil', (v) => { node.silLevel = v as typeof node.silLevel; }, 'change');
    wireSimple('insp_di_logic', (v) => { node.logicKind = v as typeof node.logicKind; }, 'change');
    wireSimple('insp_di_safe', (v) => { node.safeOutput = Number(v); });
    wireSimple('insp_di_expr', (v) => { node.expr = v; });
  } else if (node.kind === 'dcs_alarm_atom') {
    wireSimple('insp_da_id', (v) => { node.alarmId = v.trim(); });
    wireSimple('insp_da_tag', (v) => { node.tagRef = v.trim(); });
    wireSimple('insp_da_cond', (v) => { node.condition = v as typeof node.condition; }, 'change');
    wireSimple('insp_da_pri', (v) => { node.priority = v as typeof node.priority; }, 'change');
    wireSimple('insp_da_lim', (v) => { node.limitValue = Number(v); });
    wireSimple('insp_da_db', (v) => { node.deadband = Number(v); });
    wireSimple('insp_da_msg', (v) => { node.message = v; });
  } else if (node.kind === 'dcs_mimic_atom') {
    wireSimple('insp_dm_sym', (v) => { node.symbolKind = v as typeof node.symbolKind; }, 'change');
    wireSimple('insp_dm_tag', (v) => { node.tagRef = v.trim(); });
    wireSimple('insp_dm_lbl', (v) => { node.label = v; });
    wireSimple('insp_dm_px', (v) => { node.px = Number(v); });
    wireSimple('insp_dm_py', (v) => { node.py = Number(v); });
  } else if (node.kind === 'dcs_pid_controller') {
    wireSimple('insp_dp_tag', (v) => { node.controllerTag = v.trim(); });
    wireSimple('insp_dp_mode', (v) => { node.mode = v as typeof node.mode; }, 'change');
    wireSimple('insp_dp_kp', (v) => { node.kp = Number(v); });
    wireSimple('insp_dp_ti', (v) => { node.tiSec = Number(v); });
    wireSimple('insp_dp_td', (v) => { node.tdSec = Number(v); });
    wireSimple('insp_dp_sp', (v) => { node.sp = Number(v); });
    wireSimple('insp_dp_mv', (v) => { node.mvManual = Number(v); });
  } else if (node.kind === 'dcs_process_plant') {
    wireSimple('insp_dpl_tag', (v) => { node.plantTag = v.trim(); });
    wireSimple('insp_dpl_mod', (v) => { node.modelKind = v as typeof node.modelKind; }, 'change');
    wireSimple('insp_dpl_k', (v) => { node.processGain = Number(v); });
    wireSimple('insp_dpl_tau', (v) => { node.tauSec = Number(v); });
    wireSimple('insp_dpl_dt', (v) => { node.deadTimeSec = Number(v); });
  } else if (node.kind === 'dcs_control_loop') {
    wireSimple('insp_dl_tag', (v) => { node.loopTag = v.trim(); });
    wireSimple('insp_dl_top', (v) => { node.topology = v as typeof node.topology; }, 'change');
    wireSimple('insp_dl_title', (v) => { node.title = v; });
    wireSimple('insp_dl_scan', (v) => { node.scanRateMs = Number(v); });
  } else if (node.kind === 'dcs_historian') {
    wireSimple('insp_dh_name', (v) => { node.historianName = v; });
    wireSimple('insp_dh_dev', (v) => { node.compressionDev = Number(v); });
    wireSimple('insp_dh_ret', (v) => { node.retentionPoints = Number(v); });
    wireSimple('insp_dh_rate', (v) => { node.sampleRateMs = Number(v); });
  } else if (node.kind === 'dcs_mimic_screen') {
    wireSimple('insp_dms_id', (v) => { node.mimicId = v.trim(); });
    wireSimple('insp_dms_lvl', (v) => { node.level = v as typeof node.level; }, 'change');
    wireSimple('insp_dms_title', (v) => { node.title = v; });
  } else if (node.kind === 'hmi_dcs_console') {
    wireSimple('insp_hdc_title', (v) => { node.title = v; });
    wireSimple('insp_hdc_plant', (v) => { node.plantName = v; });
    wireSimple('insp_hdc_mode', (v) => { node.defaultOpMode = v as typeof node.defaultOpMode; }, 'change');
    wireSimple('insp_hdc_theme', (v) => { node.hmiTheme = v as typeof node.hmiTheme; }, 'change');
  } else if (node.kind === 'hmi_trend_historian') {
    wireSimple('insp_hth_title', (v) => { node.title = v; });
    wireSimple('insp_hth_win', (v) => { node.timeWindowSec = Number(v); });
  } else if (node.kind === 'shader_uniform_atom') {
    wireSimple('insp_su_name', (v) => { node.uniformName = v.trim(); });
    wireSimple('insp_su_type', (v) => { node.wgslType = v as typeof node.wgslType; }, 'change');
    wireSimple('insp_su_grp', (v) => { node.groupIndex = Number(v); });
    wireSimple('insp_su_bnd', (v) => { node.bindingIndex = Number(v); });
    wireSimple('insp_su_def', (v) => { node.defaultValue = v; });
  } else if (node.kind === 'shader_expr_atom') {
    wireSimple('insp_se_op', (v) => { node.opKind = v as typeof node.opKind; }, 'change');
    wireSimple('insp_se_var', (v) => { node.outputVar = v.trim(); });
    wireSimple('insp_se_a', (v) => { node.argA = v; });
    wireSimple('insp_se_b', (v) => { node.argB = v; });
  } else if (node.kind === 'shader_vertex_attr_atom') {
    wireSimple('insp_sva_name', (v) => { node.attrName = v.trim(); });
    wireSimple('insp_sva_loc', (v) => { node.location = Number(v); });
    wireSimple('insp_sva_fmt', (v) => { node.format = v as typeof node.format; }, 'change');
  } else if (node.kind === 'shader_buffer_atom') {
    wireSimple('insp_sb_name', (v) => { node.bufferName = v.trim(); });
    wireSimple('insp_sb_cnt', (v) => { node.elementCount = Number(v); });
    wireSimple('insp_sb_acc', (v) => { node.accessMode = v as typeof node.accessMode; }, 'change');
    wireSimple('insp_sb_bnd', (v) => { node.bindingIndex = Number(v); });
  } else if (node.kind === 'shader_workgroup_atom') {
    wireSimple('insp_sw_x', (v) => { node.sizeX = Number(v); });
    wireSimple('insp_sw_y', (v) => { node.sizeY = Number(v); });
    wireSimple('insp_sw_z', (v) => { node.sizeZ = Number(v); });
    wireSimple('insp_sw_mem', (v) => { node.sharedMemBytes = Number(v); });
  } else if (node.kind === 'shader_vertex_stage') {
    wireSimple('insp_svs_ep', (v) => { node.entryPoint = v.trim(); });
    wireSimple('insp_svs_pr', (v) => { node.preset = v as typeof node.preset; }, 'change');
    wireSimple('insp_svs_amp', (v) => { node.displaceAmp = Number(v); });
    wireSimple('insp_svs_frq', (v) => { node.displaceFreq = Number(v); });
  } else if (node.kind === 'shader_fragment_stage') {
    wireSimple('insp_sfs_pr', (v) => { node.preset = v as typeof node.preset; }, 'change');
    wireSimple('insp_sfs_int', (v) => { node.intensity = Number(v); });
    wireSimple('insp_sfs_c1', (v) => { node.primaryHex = v.trim(); });
    wireSimple('insp_sfs_c2', (v) => { node.secondaryHex = v.trim(); });
  } else if (node.kind === 'shader_compute_stage') {
    wireSimple('insp_scs_pr', (v) => { node.preset = v as typeof node.preset; }, 'change');
    wireSimple('insp_scs_g', (v) => { node.gravityY = Number(v); });
    wireSimple('insp_scs_d', (v) => { node.damping = Number(v); });
    wireSimple('insp_scs_a', (v) => { node.attractorStrength = Number(v); });
  } else if (node.kind === 'shader_pipeline') {
    wireSimple('insp_sp_name', (v) => { node.pipelineName = v.trim(); });
    wireSimple('insp_sp_kind', (v) => { node.pipelineKind = v as typeof node.pipelineKind; }, 'change');
    wireSimple('insp_sp_tgt', (v) => { node.defaultTarget = v as typeof node.defaultTarget; }, 'change');
  } else if (node.kind === 'ui_shader_effect') {
    wireSimple('insp_ufx_k', (v) => { node.effectKind = v as typeof node.effectKind; }, 'change');
    wireSimple('insp_ufx_int', (v) => { node.intensity = Number(v); });
    wireSimple('insp_ufx_blur', (v) => { node.blurPx = Number(v); });
    wireSimple('insp_ufx_acc', (v) => { node.accentHex = v.trim(); });
  } else if (node.kind === 'ui_shader_surface') {
    wireSimple('insp_uss_title', (v) => { node.title = v; });
    wireSimple('insp_uss_tgt', (v) => { node.defaultTarget = v as typeof node.defaultTarget; }, 'change');
    wireSimple('insp_uss_h', (v) => { node.heightPx = Number(v); });
  } else if (node.kind === 'shader_compute_studio') {
    wireSimple('insp_scs_title', (v) => { node.title = v; });
    wireSimple('insp_scs_cnt', (v) => { node.particleCount = Number(v); });
  } else if (node.kind === 'matrix_array_atom') {
    wireSimple('insp_mm_var', (v) => { node.varName = v.trim(); });
    wireSimple('insp_mm_gen', (v) => { node.generator = v as typeof node.generator; }, 'change');
    wireSimple('insp_mm_r', (v) => { node.rows = Math.max(1, Number(v) || 1); });
    wireSimple('insp_mm_c', (v) => { node.cols = Math.max(1, Number(v) || 1); });
    wireSimple('insp_mm_lit', (v) => { node.valuesLiteral = v; });
  } else if (node.kind === 'matrix_op_atom') {
    wireSimple('insp_mo_out', (v) => { node.outputVar = v.trim(); });
    wireSimple('insp_mo_op', (v) => { node.opKind = v as typeof node.opKind; }, 'change');
    wireSimple('insp_mo_a', (v) => { node.argA = v.trim(); });
    wireSimple('insp_mo_b', (v) => { node.argB = v.trim(); });
  } else if (node.kind === 'compute_gpu_kernel_atom') {
    wireSimple('insp_mgk_name', (v) => { node.kernelName = v.trim(); });
    wireSimple('insp_mgk_kind', (v) => { node.kernelKind = v as typeof node.kernelKind; }, 'change');
    wireSimple('insp_mgk_wx', (v) => { node.workgroupX = Math.max(1, Number(v) || 16); });
    wireSimple('insp_mgk_tile', (v) => { node.tileSize = Math.max(1, Number(v) || 16); });
    wireSimple('insp_mgk_batch', (v) => { node.batchCount = Math.max(1, Number(v) || 64); });
  } else if (node.kind === 'matrix_script') {
    wireSimple('insp_ms_name', (v) => { node.scriptName = v.trim(); });
    wireSimple('insp_ms_code', (v) => { node.code = v; });
  } else if (node.kind === 'numeric_workspace') {
    wireSimple('insp_mws_name', (v) => { node.workspaceName = v.trim(); });
    wireSimple('insp_mws_mem', (v) => { node.maxMemoryMb = Math.max(16, Number(v) || 512); });
  } else if (node.kind === 'dynsys_signal_atom') {
    wireSimple('insp_ssig_name', (v) => { node.signalName = v.trim(); });
    wireSimple('insp_ssig_k', (v) => { node.sourceKind = v as typeof node.sourceKind; }, 'change');
    wireSimple('insp_ssig_amp', (v) => { node.amplitude = Number(v); });
    wireSimple('insp_ssig_f', (v) => { node.frequencyHz = Number(v); });
    wireSimple('insp_ssig_t', (v) => { node.stepTime = Number(v); });
  } else if (node.kind === 'dynsys_block_atom') {
    wireSimple('insp_sb_lbl', (v) => { node.blockLabel = v; });
    wireSimple('insp_sb_k', (v) => { node.blockKind = v as typeof node.blockKind; }, 'change');
    wireSimple('insp_sb_kp', (v) => { node.kp = Number(v); });
    wireSimple('insp_sb_ki', (v) => { node.ki = Number(v); });
    wireSimple('insp_sb_kd', (v) => { node.kd = Number(v); });
    wireSimple('insp_sb_num', (v) => { node.numCoeffs = v; });
    wireSimple('insp_sb_den', (v) => { node.denCoeffs = v; });
  } else if (node.kind === 'dynsys_subsystem') {
    wireSimple('insp_ssub_name', (v) => { node.subsystemName = v; });
    wireSimple('insp_ssub_mode', (v) => { node.executionMode = v as typeof node.executionMode; }, 'change');
    wireSimple('insp_ssub_mask', (v) => { node.maskParams = v; });
  } else if (node.kind === 'ode_solver') {
    wireSimple('insp_sslv_k', (v) => { node.solverKind = v as typeof node.solverKind; }, 'change');
    wireSimple('insp_sslv_stop', (v) => { node.stopTime = Number(v); });
    wireSimple('insp_sslv_dt', (v) => { node.fixedStep = Number(v); });
    wireSimple('insp_sslv_batch', (v) => { node.batchTrajectories = Math.max(1, Number(v) || 64); });
  } else if (node.kind === 'dynsys_model') {
    wireSimple('insp_smod_name', (v) => { node.modelName = v; });
    wireSimple('insp_smod_ts', (v) => { node.sampleTime = Number(v); });
  } else if (node.kind === 'matrix_workbench_view') {
    wireSimple('insp_msv_title', (v) => { node.title = v; });
    wireSimple('insp_msv_plot', (v) => { node.defaultPlotKind = v as typeof node.defaultPlotKind; }, 'change');
  } else if (node.kind === 'dynsys_scope_view') {
    wireSimple('insp_ssv_title', (v) => { node.title = v; });
    wireSimple('insp_ssv_tab', (v) => { node.defaultTab = v as typeof node.defaultTab; }, 'change');
  }

  // Universal Copy-on-Write Inspector Button Handlers
  document.getElementById('inspCowCloneEditBtn')?.addEventListener('click', () => {
    callbacks.recordHistory();
    cloneComplexBlockOnTheFly(node);
    callbacks.enterSubProgram(node.id);
  });
  document.getElementById('inspCowForkVariantBtn')?.addEventListener('click', () => {
    callbacks.recordHistory();
    const variant = forkComplexBlockAsReusableVariant(node, `${node.name}_Variant`);
    callbacks.refreshAll({ rebuildPreview: true });
    showToast(`Saved reusable O(1) prototype '${variant.id}' (Original ref '${variant.derivedFromId}' untouched)`);
  });
  document.getElementById('inspCowResetRefBtn')?.addEventListener('click', () => {
    callbacks.recordHistory();
    const proto = resetComplexBlockToReference(node);
    callbacks.refreshAll({ rebuildPreview: true });
    showToast(`Reset '${node.name}' to original immutable reference '${proto.id}'`);
  });
  void defaultAtomicBlockRegistry;
  void ('' as unknown as ResourceTokenKind);

  document.getElementById('inspToggleBpBtn')?.addEventListener('click', () => callbacks.toggleBreakpoint(node.id));
  document.getElementById('inspFlashUiBtn')?.addEventListener('click', () => callbacks.highlightPreviewNode(node.id));
  panel.querySelectorAll<HTMLButtonElement>('[data-insp-code]').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.jumpToCode(btn.dataset.inspCode as 'lean' | 'html' | 'tsx', node.id);
    });
  });
  document.getElementById('inspOpenLogicBtn')?.addEventListener('click', () => callbacks.openLogicEditor(node.id));
  document.getElementById('inspEnterSubBtn')?.addEventListener('click', () => callbacks.enterSubProgram(node.id));
  document.getElementById('inspConvertRichSubBtn')?.addEventListener('click', () => {
    if (node.kind === 'rich_document') {
      node.subGraph = richDocumentToSubGraph(node);
      node.markdownSource = '';
      node.blocks = [];
    } else if (node.kind === 'doc_section') {
      node.subGraph = docSectionToSubGraph(node);
      node.bodyMarkdown = '';
    } else if (node.kind === 'doc_paragraph') {
      node.subGraph = docParagraphToSubGraph(node);
      node.text = '';
    } else if (node.kind === 'doc_table') {
      node.subGraph = docTableToSubGraph(node);
      node.headers = [];
      node.staticRows = [];
    } else if (node.kind === 'doc_callout') {
      node.subGraph = docCalloutToSubGraph(node);
      node.body = '';
    } else {
      return;
    }
    syncActiveSubProgramBack(state);
    callbacks.refreshAll({ rebuildPreview: true });
    callbacks.enterSubProgram(node.id);
  });
  document.getElementById('inspConvertDiSubBtn')?.addEventListener('click', () => {
    if (node.kind === 'domain_entity') {
      node.subGraph = domainEntityToSubGraph(node);
      node.fields = [];
      node.methods = [];
    } else if (node.kind === 'db_mapping') {
      node.subGraph = dbMappingToSubGraph(node);
      node.columns = [];
      node.relations = [];
    } else if (node.kind === 'service_contract') {
      node.subGraph = serviceContractToSubGraph(node);
      node.methods = [];
    } else if (node.kind === 'service_class') {
      node.subGraph = serviceClassToSubGraph(node);
      node.methods = [];
    } else if (node.kind === 'di_container') {
      node.subGraph = diContainerToSubGraph(node);
      node.registrations = [];
    } else if (node.kind === 'mock_service') {
      node.subGraph = mockServiceToSubGraph(node);
      node.stubs = [];
    }
    syncActiveSubProgramBack(state);
    callbacks.refreshAll({ rebuildPreview: true });
    callbacks.enterSubProgram(node.id);
  });
  document.getElementById('inspConvertOfficeSubBtn')?.addEventListener('click', () => {
    if (node.kind === 'report_document') node.subGraph = reportDocumentToSubGraph(node);
    else if (node.kind === 'report_band') node.subGraph = reportBandToSubGraph(node);
    else if (node.kind === 'form_builder') node.subGraph = formBuilderToSubGraph(node);
    else if (node.kind === 'form_section') node.subGraph = formSectionToSubGraph(node);
    else if (node.kind === 'office_document') node.subGraph = officeDocumentToSubGraph(node);
    else if (node.kind === 'office_sheet') node.subGraph = officeSheetToSubGraph(node);
    else if (node.kind === 'office_slide') node.subGraph = officeSlideToSubGraph(node);
    else if (node.kind === 'office_section') node.subGraph = officeSectionToSubGraph(node);
    else return;
    syncActiveSubProgramBack(state);
    callbacks.refreshAll({ rebuildPreview: true });
    callbacks.enterSubProgram(node.id);
  });
  getRequiredEl('inspDeleteNodeBtn').addEventListener('click', () => callbacks.deleteNode(node.id));
  document.getElementById('inspAskAgentBtn')?.addEventListener('click', () => {
    callbacks.openInlineAgent?.({
      focusNodeIds: [node.id],
      source: 'inspector'
    });
  });
  panel.querySelectorAll<HTMLButtonElement>('[data-unlink-edge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.unlinkEdge) callbacks.deleteEdge(btn.dataset.unlinkEdge);
    });
  });

  enhanceInspectorDragAndDrop(panel, node, state, callbacks);
}

const INSPECTOR_ID_TO_PROP_KEY: Record<string, string> = {
  insp_text: 'text',
  insp_template: 'template',
  insp_label: 'label',
  insp_title: 'title',
  insp_subtitle: 'subtitle',
  insp_placeholder: 'placeholder',
  insp_bg: 'bg',
  insp_fg: 'fg',
  insp_padding: 'padding',
  insp_radius: 'radius',
  insp_gap: 'gap',
  insp_fontSize: 'fontSize',
  insp_expr: 'expr',
  insp_initValue: 'initValue',
  insp_variant: 'variant',
  insp_direction: 'direction',
  insp_columns: 'columns',
  insp_accentHex: 'accentHex',
  insp_chart_color: 'accentHex',
  insp_valueExpr: 'valueExpr',
  insp_visibleExpr: 'visibleExpr',
  insp_enabledExpr: 'enabledExpr',
  insp_itemTemplate: 'itemTemplate',
  insp_message: 'message',
  insp_src: 'src',
  insp_alt: 'alt'
};

function enhanceInspectorDragAndDrop(
  panel: HTMLElement,
  node: GraphNode,
  state: StudioState,
  callbacks: StudioCallbacks
): void {
  // 1. Make the Node Banner draggable (Style painter, State/Computed/Action/Invariant drag)
  const banner = panel.querySelector<HTMLElement>('.inspector-node-banner');
  if (banner) {
    banner.dataset.dndInspNodeId = node.id;
    banner.dataset.dndInspNodeKind = node.kind;
    banner.dataset.dndInspNodeName = node.name;
    banner.classList.add('dnd-draggable-chip');
    banner.title = `Drag '${node.name}' (${node.kind}) onto Live Preview, Scratchpad, Graph, or 3D Orbit`;
  }

  // 2. Add drag-to-paint / drag-to-bind handles on every inspectable field group & mark drop-accepting inputs
  panel.querySelectorAll<HTMLElement>('.field-group').forEach((group) => {
    const labelEl = group.querySelector<HTMLLabelElement>('label.field-label');
    const ctrl = group.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      'input.input-ctrl, textarea.textarea-ctrl, select.select-ctrl'
    );
    if (!ctrl) return;

    const ctrlId = ctrl.id;
    // Any text/expr/color input (except the Lean identifier `insp_name`) accepts dropped bindings
    if (
      ctrlId !== 'insp_name' &&
      ((ctrl instanceof HTMLInputElement && ctrl.type !== 'checkbox' && ctrl.type !== 'file') ||
        ctrl instanceof HTMLTextAreaElement)
    ) {
      ctrl.dataset.dndAcceptBinding = '1';
    }

    if (!ctrlId || ctrlId === 'insp_name' || !labelEl) return;
    const propKey = INSPECTOR_ID_TO_PROP_KEY[ctrlId] || ctrlId.replace(/^insp_/, '');
    if (!propKey) return;

    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'dnd-handle';
    handle.textContent = '⠿';
    handle.dataset.dndPropNode = node.id;
    handle.dataset.dndPropNodeName = node.name;
    handle.dataset.dndPropKey = propKey;
    handle.dataset.dndPropInputId = ctrlId;
    handle.dataset.dndPropLabel = (labelEl.textContent || propKey).trim().slice(0, 28);
    handle.title = `Drag '${handle.dataset.dndPropLabel}' onto any Live Preview widget, Graph node, or Scratchpad`;
    handle.setAttribute('aria-label', `Drag ${handle.dataset.dndPropLabel} property value`);
    labelEl.classList.add('field-label-row');
    labelEl.appendChild(handle);
  });

  // 3. Make Resource Token rows draggable as `{res:tokenName}` format painters!
  panel.querySelectorAll<HTMLInputElement>('[data-res-key]').forEach((inp) => {
    const row = inp.closest<HTMLElement>('.schema-row, .res-token-row, .field-row') || inp.parentElement;
    if (!row || row.querySelector('.dnd-handle')) return;
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'dnd-handle';
    handle.textContent = '⠿';
    handle.dataset.dndResNode = node.id;
    handle.dataset.dndResNodeName = node.name;
    handle.dataset.dndResKeyIdx = inp.dataset.resKey || '0';
    handle.title = `Drag resource token '{res:${inp.value}}' onto Live Preview, Graph node, or Inspector input`;
    handle.setAttribute('aria-label', `Drag resource token ${inp.value}`);
    row.prepend(handle);
  });

  // 4. Make Collection / DataSource Schema Fields reorderable (pointer + Alt+Arrow keys) & draggable!
  const schemaInputs = panel.querySelectorAll<HTMLInputElement>('[data-schema-name]');
  if (schemaInputs.length > 0 && (node.kind === 'collection' || node.kind === 'datasource')) {
    const listEl = schemaInputs[0].closest<HTMLElement>('.schema-list');
    if (listEl) {
      listEl.querySelectorAll<HTMLElement>('.schema-row').forEach((row, idx) => {
        row.classList.add('dnd-reorder-item');
        const nameInp = row.querySelector<HTMLInputElement>('[data-schema-name]');
        const typeSel = row.querySelector<HTMLSelectElement>('[data-schema-type]');
        const fieldName = nameInp?.value || `field_${idx}`;
        const fieldType = typeSel?.value || 'String';
        row.dataset.dndSchemaNode = node.id;
        row.dataset.dndSchemaNodeName = node.name;
        row.dataset.dndSchemaField = fieldName;
        row.dataset.dndSchemaType = fieldType;
        if (!row.querySelector('.dnd-handle')) {
          const h = document.createElement('button');
          h.type = 'button';
          h.className = 'dnd-handle';
          h.textContent = '⠿';
          h.title = `Drag to reorder '${fieldName}' (Alt+↑/↓) or drag onto Live Preview to bind`;
          h.setAttribute('aria-label', `Reorder schema field ${fieldName}. Use Alt+ArrowUp or Alt+ArrowDown.`);
          row.prepend(h);
        }
      });
      wireAccessibleVerticalListReorder({
        container: listEl,
        itemSelector: '.schema-row',
        getLabel: (el) => el.dataset.dndSchemaField || 'field',
        onCommitOrder: (fromIdx, toIdx) => {
          const arr = node.schema;
          if (!Array.isArray(arr) || fromIdx === toIdx) return;
          callbacks.recordHistory();
          const [moved] = arr.splice(fromIdx, 1);
          arr.splice(toIdx, 0, moved);
          callbacks.refreshAll({ rebuildPreview: true });
        }
      });
    }
  }

  // 5. Make Table Columns reorderable (pointer + Alt+Arrow keys)!
  const colInputs = panel.querySelectorAll<HTMLInputElement>('[data-col-key]');
  if (colInputs.length > 0 && node.kind === 'table') {
    const listEl = colInputs[0].closest<HTMLElement>('.schema-list');
    if (listEl) {
      listEl.querySelectorAll<HTMLElement>('.schema-row').forEach((row, idx) => {
        row.classList.add('dnd-reorder-item');
        const keyInp = row.querySelector<HTMLInputElement>('[data-col-key]');
        const keyName = keyInp?.value || `col_${idx}`;
        row.dataset.dndSchemaNode = node.id;
        row.dataset.dndSchemaNodeName = node.name;
        row.dataset.dndSchemaField = keyName;
        row.dataset.dndSchemaType = 'String';
        if (!row.querySelector('.dnd-handle')) {
          const h = document.createElement('button');
          h.type = 'button';
          h.className = 'dnd-handle';
          h.textContent = '⠿';
          h.title = `Drag to reorder column '${keyName}' (Alt+↑/↓)`;
          h.setAttribute('aria-label', `Reorder table column ${keyName}. Use Alt+ArrowUp or Alt+ArrowDown.`);
          row.prepend(h);
        }
      });
      wireAccessibleVerticalListReorder({
        container: listEl,
        itemSelector: '.schema-row',
        getLabel: (el) => el.dataset.dndSchemaField || 'column',
        onCommitOrder: (fromIdx, toIdx) => {
          const arr = node.columns;
          if (!Array.isArray(arr) || fromIdx === toIdx) return;
          callbacks.recordHistory();
          const [moved] = arr.splice(fromIdx, 1);
          arr.splice(toIdx, 0, moved);
          callbacks.refreshAll({ rebuildPreview: true });
        }
      });
    }
  }
  void state;
}
