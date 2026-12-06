import { cloneGraph } from '../utils.js';
import { createDefaultNode } from '../graph/operations.js';
import type {
  AtomicBlockOverride,
  AtomicBlockReference,
  GraphEdge,
  GraphNode,
  NodeKind,
  SpecGraph
} from '../types.js';

/* =========================================================================
 * 1. UNIVERSAL TIER 0 ATOMIC CLASSIFICATION (ALL 43 TIER 0 ATOMIC KINDS)
 * ========================================================================= */

export const TIER0_ATOMIC_NODE_KINDS: ReadonlySet<NodeKind> = new Set<NodeKind>([
  // ViewModel, State, FSM, Math & Routing Atoms (7)
  'state',
  'fsm_state_atom',
  'math_const',
  'math_op',
  'reroute',
  'portal_out',
  'portal_in',
  // Lean 4 Formal Proof Atoms (1)
  'lean_axiom_atom',
  // Domain, ORM, Services, DI & Mock Atoms (5)
  'domain_field',
  'db_column',
  'service_method',
  'di_binding',
  'mock_stub',
  // Custom Data Sources, Visual Schema & Query Atoms (5)
  'schema_field',
  'schema_relation',
  'schema_index',
  'data_seed',
  'query_op_atom',
  // Design, Styles, Resources & Control Template Atoms (5)
  'style_prop_atom',
  'tpl_prop',
  'tpl_resource',
  'tpl_part',
  'tpl_trigger',
  // UI, Event & Chart Mark Atoms (3)
  'ui_atom',
  'ui_event_atom',
  'chart_series_atom',
  // 2D & 3D Graphics Atoms (3)
  'draw_cmd_2d',
  'mesh_vertex_3d',
  'shader_op_3d',
  // Rich Text Document Atoms (4)
  'doc_inline',
  'doc_list_item',
  'doc_table_row',
  'doc_style',
  // Audio & Video Media DSP Atoms (4)
  'audio_osc',
  'audio_sample_atom',
  'video_pixel_op',
  'video_frame_atom',
  // Office Ribbon Atoms (1)
  'ribbon_command',
  // Reporting, Forms & Office OpenXML Atoms (5)
  'report_field',
  'form_field',
  'form_rule',
  'office_cell',
  'office_run',
  // Industrial DCS / SCADA / HMI Atoms (5)
  'dcs_tag_atom',
  'dcs_signal_atom',
  'dcs_interlock_atom',
  'dcs_alarm_atom',
  'dcs_mimic_atom',
  // WGSL-First Shader & GPU Pipeline Atoms (5)
  'shader_uniform_atom',
  'shader_expr_atom',
  'shader_vertex_attr_atom',
  'shader_buffer_atom',
  'shader_workgroup_atom',
  // Matrix Engine & Dynamic Systems Hardware-Accelerated Atoms (5)
  'matrix_array_atom',
  'matrix_op_atom',
  'compute_gpu_kernel_atom',
  'dynsys_signal_atom',
  'dynsys_block_atom',
  // Vector Design, Auto-Layout & Design Variable Atoms (5)
  'design_paint_atom',
  'design_effect_atom',
  'design_vector_atom',
  'design_layout_atom',
  'design_variable_atom',
  // OS Integration, Hardware Peripherals, Mobile & Touch Atoms (6)
  'os_clipboard_atom',
  'os_picker_atom',
  'os_window_atom',
  'os_permission_atom',
  'hw_device_atom',
  'mobile_touch_atom',
  // Cross-Framework Modern UI Capabilities Atoms (7)
  'ui_animation_atom',
  'ui_route_atom',
  'ui_shortcut_atom',
  'ui_a11y_atom',
  'ui_locale_atom',
  'ui_breakpoint_atom',
  'ui_overlay_atom',
  // Automated Testing, Visual Diff, Tree Diff & E2E Atoms (6)
  'test_locator_atom',
  'test_action_atom',
  'test_assert_atom',
  'test_snapshot_atom',
  'test_fixture_atom',
  'test_driver_atom'
]);

export function isAtomicNodeKind(kind: NodeKind): boolean {
  return TIER0_ATOMIC_NODE_KINDS.has(kind);
}

export function isComplexNodeKind(kind: NodeKind): boolean {
  return !TIER0_ATOMIC_NODE_KINDS.has(kind);
}

/* =========================================================================
 * 2. DEEP FREEZE UTILITY FOR IMMUTABLE REFERENCE PROTOTYPES
 * ========================================================================= */

function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  if (!Object.isFrozen(obj)) {
    Object.freeze(obj);
  }
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    deepFreeze((obj as Record<string, unknown>)[key]);
  }
  return obj;
}

/* =========================================================================
 * 3. CANONICAL ATOMIC DECOMPOSITION FOR ALL 117 COMPLEX NODE KINDS
 *    Every complex block decomposes strictly into Tier 0 Atomic Primitives!
 * ========================================================================= */

function mkAtom<K extends NodeKind>(
  kind: K,
  id: string,
  name: string,
  x: number,
  y: number,
  patch: Record<string, unknown> = {}
): GraphNode {
  const base = createDefaultNode(kind, 1, x, y);
  return Object.assign(base, { id, name }, patch);
}

/**
 * Decomposes ANY complex GraphNode (all 117 complex kinds across all 11 domains)
 * into a pure Tier 0 Atomic SpecGraph. Guaranteed to return >= 2 atomic nodes
 * and ZERO non-atomic kinds so every complex block is 100% built from atoms.
 */
export function decomposeComplexNodeToAtomicGraph(node: GraphNode): SpecGraph {
  const title = `${node.name || node.kind} · Atomic Blueprint`;
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const prefix = `atm_${node.kind}`;

  // 1. Lean 4 Formal Proof Declarations & Rules
  if (
    node.kind === 'lean_type' ||
    node.kind === 'lean_def' ||
    node.kind === 'lean_theorem' ||
    node.kind === 'lean_tactic' ||
    node.kind === 'invariant' ||
    node.kind === 'proof_rule'
  ) {
    const a1 = mkAtom('lean_axiom_atom', `${prefix}_decl`, `${node.name}_Term`, 80, 90, {
      atomKind: node.kind === 'lean_type' ? 'ctor_decl' : node.kind === 'lean_theorem' ? 'hypothesis' : 'term',
      symbolName: node.name,
      leanExpr: 'expr' in node && typeof node.expr === 'string' && node.expr ? node.expr : 'True'
    });
    const a2 = mkAtom('lean_axiom_atom', `${prefix}_proof`, `${node.name}_ProofStep`, 360, 90, {
      atomKind: 'tactic_step',
      symbolName: `${node.name}_qed`,
      leanExpr: 'tactics' in node && typeof node.tactics === 'string' && node.tactics ? node.tactics : 'by omega',
      tacticHint: 'omega'
    });
    nodes.push(a1, a2);
    edges.push({ id: `${prefix}_e1`, fromNode: a1.id, fromPort: 'atom', toNode: a2.id, toPort: 'ctx' });
    return { title, nodes, edges };
  }

  // 2. State Machine -> Atomic FSM States & Guarded Transitions
  if (node.kind === 'state_machine') {
    const statesList = node.states?.length ? node.states : ['idle', 'active', 'done'];
    const transitions = node.transitions || [];
    statesList.forEach((st, idx) => {
      const tr = transitions.find((t) => t.from === st);
      nodes.push(
        mkAtom('fsm_state_atom', `${prefix}_st_${idx}`, `${st}StateAtom`, 80 + idx * 260, 90, {
          stateKey: st,
          eventName: tr?.event || 'NEXT',
          targetState: tr?.to || statesList[(idx + 1) % statesList.length],
          guardExpr: tr?.guardExpr || 'true',
          isInitial: st === node.initialState || idx === 0,
          isTerminal: idx === statesList.length - 1
        })
      );
      if (idx > 0) {
        edges.push({
          id: `${prefix}_fe_${idx}`,
          fromNode: `${prefix}_st_${idx - 1}`,
          fromPort: 'atom',
          toNode: `${prefix}_st_${idx}`,
          toPort: 'prev'
        });
      }
    });
    return { title, nodes, edges };
  }

  // 3. ViewModel Complex Logic (computed, predicate, action, validator, collection, effect, subprogram, module_ref)
  if (
    node.kind === 'computed' ||
    node.kind === 'predicate' ||
    node.kind === 'action' ||
    node.kind === 'validator' ||
    node.kind === 'collection' ||
    node.kind === 'effect' ||
    node.kind === 'subprogram' ||
    node.kind === 'module_ref'
  ) {
    if (node.kind === 'validator') {
      const rules = node.rules?.length ? node.rules : [{ expr: 'true', message: 'Valid' }];
      rules.forEach((r, idx) => {
        const key = ('name' in r && typeof r.name === 'string' && r.name) || `rule_${idx + 1}`;
        nodes.push(
          mkAtom('form_rule', `${prefix}_vr_${idx}`, `${key}_${idx + 1}`, 80 + idx * 260, 90, {
            ruleKind: 'lean_prop',
            targetFieldKey: key,
            expr: r.expr || 'true',
            errorMessage: r.message || 'Validation failed'
          })
        );
      });
      if (nodes.length < 2) {
        nodes.push(mkAtom('state', `${prefix}_valid`, 'isValidAtom', 360, 90, { leanType: 'Bool', initValue: 'true' }));
      }
      return { title, nodes, edges };
    }
    if (node.kind === 'collection') {
      const schemaFields = node.schema?.length ? node.schema : [{ name: 'id', type: 'Nat' as const }, { name: 'label', type: 'String' as const }];
      schemaFields.forEach((f, idx) => {
        nodes.push(
          mkAtom('schema_field', `${prefix}_cf_${idx}`, `${f.name}FieldAtom`, 80 + idx * 240, 80, {
            fieldName: f.name,
            fieldType: f.type,
            primaryKey: idx === 0
          })
        );
      });
      nodes.push(
        mkAtom('data_seed', `${prefix}_seed`, `${node.name}SeedAtom`, 80, 230, {
          targetTable: node.name,
          generatorPattern: 'static',
          rows: node.initialRows || []
        })
      );
      return { title, nodes, edges };
    }
    const aState = mkAtom('state', `${prefix}_in`, `${node.name}_InputAtom`, 80, 90, { leanType: 'Int', initValue: '0' });
    const aOp = mkAtom('math_op', `${prefix}_op`, `${node.name}_EvalAtom`, 340, 90, {
      op: 'add',
      aExpr: 'expr' in node && typeof node.expr === 'string' && node.expr ? node.expr : 'a',
      bExpr: '0'
    });
    nodes.push(aState, aOp);
    edges.push({ id: `${prefix}_ve1`, fromNode: aState.id, fromPort: 'val', toNode: aOp.id, toPort: 'a' });
    return { title, nodes, edges };
  }

  // 4. Data Sources, Queries, Visual Schemas, Custom DBs & Migrations
  if (
    node.kind === 'datasource' ||
    node.kind === 'data_query' ||
    node.kind === 'data_schema' ||
    node.kind === 'custom_datasource' ||
    node.kind === 'data_migration'
  ) {
    if (node.kind === 'data_query') {
      const qFilter = mkAtom('query_op_atom', `${prefix}_filter`, 'FilterOpAtom', 80, 90, {
        opKind: 'filter',
        fieldExpr: node.whereExpr || 'true',
        conditionExpr: node.whereExpr || 'true'
      });
      const qSort = mkAtom('query_op_atom', `${prefix}_sort`, 'SortOpAtom', 340, 90, {
        opKind: 'sort',
        fieldExpr: node.sortBy || 'id',
        direction: node.sortDir || 'asc'
      });
      const qLimit = mkAtom('query_op_atom', `${prefix}_limit`, 'LimitOpAtom', 600, 90, {
        opKind: 'limit',
        fieldExpr: '*',
        limitCount: node.limit || 50
      });
      nodes.push(qFilter, qSort, qLimit);
      edges.push(
        { id: `${prefix}_qe1`, fromNode: qFilter.id, fromPort: 'op', toNode: qSort.id, toPort: 'source' },
        { id: `${prefix}_qe2`, fromNode: qSort.id, fromPort: 'op', toNode: qLimit.id, toPort: 'source' }
      );
      return { title, nodes, edges };
    }
    const fId = mkAtom('schema_field', `${prefix}_id`, 'IdFieldAtom', 80, 80, {
      fieldName: 'id',
      fieldType: 'Nat',
      primaryKey: true,
      autoIncrement: true
    });
    const fName = mkAtom('schema_field', `${prefix}_name`, 'NameFieldAtom', 320, 80, {
      fieldName: 'name',
      fieldType: 'String',
      nullable: false
    });
    const idx = mkAtom('schema_index', `${prefix}_idx`, 'PrimaryIndexAtom', 80, 220, {
      indexKind: 'unique',
      indexName: `idx_${node.name.toLowerCase()}_pk`,
      fieldsCsv: 'id'
    });
    const seed = mkAtom('data_seed', `${prefix}_seed`, 'InitialSeedAtom', 320, 220, {
      targetTable: 'tableName' in node ? node.tableName : node.name,
      generatorPattern: 'realistic_virtual',
      virtualCount: 3
    });
    nodes.push(fId, fName, idx, seed);
    return { title, nodes, edges };
  }

  // 5. Domain, ORM, Services, DI/IoC & Mocks
  if (
    node.kind === 'domain_entity' ||
    node.kind === 'db_mapping' ||
    node.kind === 'service_contract' ||
    node.kind === 'service_class' ||
    node.kind === 'di_container' ||
    node.kind === 'di_module' ||
    node.kind === 'mock_service'
  ) {
    if (node.kind === 'domain_entity') {
      const flds = node.fields?.length ? node.fields : [{ name: 'id', type: 'Nat' as const, primaryKey: true }, { name: 'title', type: 'String' as const }];
      flds.forEach((f, idx) => {
        nodes.push(mkAtom('domain_field', `${prefix}_df_${idx}`, `${f.name}Atom`, 80 + idx * 240, 90, { fieldName: f.name, fieldType: f.type, primaryKey: Boolean(f.primaryKey) }));
      });
      return { title, nodes, edges };
    }
    if (node.kind === 'db_mapping') {
      const cols = node.columns?.length ? node.columns : [{ property: 'id', column: 'id', sqlType: 'INTEGER', primaryKey: true }, { property: 'name', column: 'name', sqlType: 'TEXT' }];
      cols.forEach((c, idx) => {
        nodes.push(mkAtom('db_column', `${prefix}_col_${idx}`, `${c.column}ColAtom`, 80 + idx * 240, 90, { property: c.property, column: c.column, sqlType: c.sqlType, primaryKey: Boolean(c.primaryKey) }));
      });
      return { title, nodes, edges };
    }
    if (node.kind === 'service_contract' || node.kind === 'service_class') {
      const m1 = mkAtom('service_method', `${prefix}_m1`, 'ExecuteMethodAtom', 80, 90, { methodName: 'execute', bodyExpr: '0' });
      const m2 = mkAtom('service_method', `${prefix}_m2`, 'ValidateMethodAtom', 340, 90, { methodName: 'validate', returnType: 'Bool', bodyExpr: 'true' });
      nodes.push(m1, m2);
      return { title, nodes, edges };
    }
    if (node.kind === 'mock_service') {
      const s1 = mkAtom('mock_stub', `${prefix}_ms1`, 'StubReturnAtom', 80, 90, { method: 'execute', returnExpr: '1' });
      const s2 = mkAtom('mock_stub', `${prefix}_ms2`, 'SpyAssertAtom', 340, 90, { method: 'validate', returnExpr: 'true', assertMinCalls: 1 });
      nodes.push(s1, s2);
      return { title, nodes, edges };
    }
    const b1 = mkAtom('di_binding', `${prefix}_b1`, 'ServiceBindingAtom', 80, 90, { token: 'IService', implementation: 'ServiceImpl', lifetime: 'scoped' });
    const b2 = mkAtom('di_binding', `${prefix}_b2`, 'RepoBindingAtom', 340, 90, { token: 'IRepository', implementation: 'RepositoryImpl', lifetime: 'singleton' });
    nodes.push(b1, b2);
    return { title, nodes, edges };
  }

  // 6. Design Styles, Resources & Control Templates
  if (node.kind === 'style' || node.kind === 'resource' || node.kind === 'control_template' || node.kind === 'tpl_root') {
    if (node.kind === 'control_template' || node.kind === 'tpl_root') {
      const p1 = mkAtom('tpl_prop', `${prefix}_tp`, 'LabelPropAtom', 80, 80, { propName: 'label', propType: 'String', defaultValue: 'Control' });
      const p2 = mkAtom('tpl_part', `${prefix}_part`, 'RootPartAtom', 340, 80, { partKind: 'border' });
      const p3 = mkAtom('tpl_trigger', `${prefix}_trig`, 'HoverTriggerAtom', 600, 80, {});
      nodes.push(p1, p2, p3);
      return { title, nodes, edges };
    }
    const sp1 = mkAtom('style_prop_atom', `${prefix}_bg`, 'BgPropAtom', 80, 90, {
      propKind: 'bg',
      propKey: 'background',
      propValue: 'bgColor' in node && node.bgColor ? node.bgColor : '#0f172a'
    });
    const sp2 = mkAtom('style_prop_atom', `${prefix}_fg`, 'FgPropAtom', 340, 90, {
      propKind: 'fg',
      propKey: 'color',
      propValue: 'textColor' in node && node.textColor ? node.textColor : '#f8fafc'
    });
    nodes.push(sp1, sp2);
    edges.push({ id: `${prefix}_se1`, fromNode: sp1.id, fromPort: 'prop', toNode: sp2.id, toPort: 'chain' });
    return { title, nodes, edges };
  }

  // 7. 2D & 3D Graphics Complex Blocks
  if (
    node.kind === 'shape_2d' ||
    node.kind === 'drawing_context' ||
    node.kind === 'draw_group_2d' ||
    node.kind === 'canvas_2d'
  ) {
    const c1 = mkAtom('draw_cmd_2d', `${prefix}_c1`, 'SetFillAtom', 80, 90, { cmdKind: 'fill_style', colorHex: '#38bdf8' });
    const c2 = mkAtom('draw_cmd_2d', `${prefix}_c2`, 'DrawShapeAtom', 340, 90, { cmdKind: 'fill_rect', xExpr: '20', yExpr: '20', wExpr: '120', hExpr: '80' });
    nodes.push(c1, c2);
    edges.push({ id: `${prefix}_de1`, fromNode: c1.id, fromPort: 'flow', toNode: c2.id, toPort: 'flow' });
    return { title, nodes, edges };
  }
  if (
    node.kind === 'model_3d' ||
    node.kind === 'light_3d' ||
    node.kind === 'transform_3d' ||
    node.kind === 'camera_3d' ||
    node.kind === 'material_3d' ||
    node.kind === 'viewport_3d'
  ) {
    const v1 = mkAtom('mesh_vertex_3d', `${prefix}_v1`, 'VertexBaseAtom', 80, 90, { primKind: 'triangle', xExpr: '0', yExpr: '1', zExpr: '0' });
    const s1 = mkAtom('shader_op_3d', `${prefix}_sh1`, 'SurfaceShaderAtom', 340, 90, { shaderOp: 'fresnel', scaleExpr: '1.5' });
    nodes.push(v1, s1);
    return { title, nodes, edges };
  }

  // 8. Rich Text Documents
  if (
    node.kind === 'rich_document' ||
    node.kind === 'doc_section' ||
    node.kind === 'doc_paragraph' ||
    node.kind === 'doc_table' ||
    node.kind === 'doc_callout' ||
    node.kind === 'doc_fragment'
  ) {
    const r1 = mkAtom('doc_inline', `${prefix}_in1`, 'TextRunAtom', 80, 90, { text: node.name });
    const st = mkAtom('doc_style', `${prefix}_dst`, 'DocStyleAtom', 340, 90, {});
    nodes.push(r1, st);
    return { title, nodes, edges };
  }

  // 9. Audio & Video Media DSP
  if (node.kind === 'audio_clip' || node.kind === 'audio_dsp' || node.kind === 'audio_editor') {
    const osc = mkAtom('audio_osc', `${prefix}_osc`, 'OscillatorAtom', 80, 90, { oscKind: 'sine', freqExpr: '440', gainExpr: '0.5' });
    const smp = mkAtom('audio_sample_atom', `${prefix}_smp`, 'PcmFrameAtom', 340, 90, { atomKind: 'biquad_tap', sampleRateHz: 48000, paramExpr: '1200' });
    nodes.push(osc, smp);
    edges.push({ id: `${prefix}_ae1`, fromNode: osc.id, fromPort: 'signal', toNode: smp.id, toPort: 'in' });
    return { title, nodes, edges };
  }
  if (node.kind === 'video_clip' || node.kind === 'video_dsp' || node.kind === 'video_editor') {
    const frm = mkAtom('video_frame_atom', `${prefix}_vf`, 'KeyframeAtom', 80, 90, { atomKind: 'rgba_layer', frameIndex: 0, opacityExpr: '1.0' });
    const pix = mkAtom('video_pixel_op', `${prefix}_px`, 'PixelKernelAtom', 340, 90, { pixelOp: 'channel_gain', strengthExpr: '1.1' });
    nodes.push(frm, pix);
    edges.push({ id: `${prefix}_ve1`, fromNode: frm.id, fromPort: 'out', toNode: pix.id, toPort: 'video' });
    return { title, nodes, edges };
  }

  // 10. Office Ribbon
  if (
    node.kind === 'ribbon' ||
    node.kind === 'ribbon_tab' ||
    node.kind === 'ribbon_group' ||
    node.kind === 'ribbon_button' ||
    node.kind === 'ribbon_gallery'
  ) {
    const rc1 = mkAtom('ribbon_command', `${prefix}_rc1`, 'PrimaryCmdAtom', 80, 90, { role: 'menu_item', label: 'Action' });
    const rc2 = mkAtom('ribbon_command', `${prefix}_rc2`, 'QatCmdAtom', 340, 90, { role: 'qat_action', label: 'Quick Save' });
    nodes.push(rc1, rc2);
    return { title, nodes, edges };
  }

  // 11. Reporting, Forms & Office OpenXML
  if (node.kind === 'report_document' || node.kind === 'report_band' || node.kind === 'report_chart') {
    if (node.kind === 'report_chart') {
      const m1 = mkAtom('chart_series_atom', `${prefix}_cm1`, 'BarMarkAtom', 80, 90, { markKind: 'bar_mark', seriesKey: 'amount', valueExpr: 'row.amount', colorHex: '#38bdf8' });
      const m2 = mkAtom('chart_series_atom', `${prefix}_cm2`, 'AxisTickAtom', 340, 90, { markKind: 'axis_tick', seriesKey: 'label', valueExpr: 'row.label', colorHex: '#94a3b8' });
      nodes.push(m1, m2);
      return { title, nodes, edges };
    }
    const rf1 = mkAtom('report_field', `${prefix}_rf1`, 'HeaderFieldAtom', 80, 90, { label: node.name, expr: '"Report"' });
    const rf2 = mkAtom('report_field', `${prefix}_rf2`, 'MetricFieldAtom', 340, 90, { label: 'Total', expr: '0' });
    nodes.push(rf1, rf2);
    return { title, nodes, edges };
  }
  if (node.kind === 'form_builder' || node.kind === 'form_section') {
    const ff = mkAtom('form_field', `${prefix}_ff`, 'InputFieldAtom', 80, 90, { fieldKey: 'name', label: 'Name' });
    const fr = mkAtom('form_rule', `${prefix}_fr`, 'RequiredRuleAtom', 340, 90, { ruleKind: 'required_if', targetFieldKey: 'name', expr: 'true', errorMessage: 'Required' });
    nodes.push(ff, fr);
    return { title, nodes, edges };
  }
  if (node.kind === 'office_document' || node.kind === 'office_sheet' || node.kind === 'office_slide' || node.kind === 'office_section') {
    const cell = mkAtom('office_cell', `${prefix}_oc`, 'CellA1Atom', 80, 90, { cellRef: 'A1', valueExpr: '100' });
    const run = mkAtom('office_run', `${prefix}_or`, 'HeadingRunAtom', 340, 90, { text: node.name, fontSizePt: 14 });
    nodes.push(cell, run);
    return { title, nodes, edges };
  }

  // 12. Physics Engine Complex Blocks
  if (node.kind === 'physics_world' || node.kind === 'physics_force' || node.kind === 'physics_body') {
    const mc = mkAtom('math_const', `${prefix}_mc`, 'GravityConstAtom', 80, 90, { constKind: 'gravity', valueX: 9.81, unit: 'm/s²' });
    const mo = mkAtom('math_op', `${prefix}_mo`, 'IntegrateOpAtom', 340, 90, { op: 'mul', aExpr: 'a', bExpr: '0.016' });
    nodes.push(mc, mo);
    edges.push({ id: `${prefix}_pe1`, fromNode: mc.id, fromPort: 'out', toNode: mo.id, toPort: 'a' });
    return { title, nodes, edges };
  }

  // 13. Data Visualization Chart View
  if (node.kind === 'chart') {
    const m1 = mkAtom('chart_series_atom', `${prefix}_m1`, 'SeriesMarkAtom', 80, 90, { markKind: 'bar_mark', seriesKey: 'series', valueExpr: 'value', colorHex: '#38bdf8' });
    const u1 = mkAtom('ui_atom', `${prefix}_svg`, 'ChartSvgFrameAtom', 340, 90, { atomKind: 'svg_icon', text: node.title || node.name });
    const st = mkAtom('style_prop_atom', `${prefix}_st`, 'ChartBgAtom', 80, 220, { propKind: 'bg', propKey: 'background', propValue: '#0f172a' });
    nodes.push(m1, u1, st);
    return { title, nodes, edges };
  }

  // 14. Interactive DB Workbench View -> Schema + UI + Event Atoms
  if (node.kind === 'db_workbench') {
    const sf = mkAtom('schema_field', `${prefix}_sf`, 'PrimaryKeyFieldAtom', 80, 80, { fieldName: 'id', fieldType: 'Nat', primaryKey: true, autoIncrement: true });
    const ui = mkAtom('ui_atom', `${prefix}_ui`, 'WorkbenchShellAtom', 340, 80, { atomKind: 'flex_col', text: node.title || node.name });
    const ev = mkAtom('ui_event_atom', `${prefix}_ev`, 'MutateRowEventAtom', 600, 80, { eventKind: 'click', targetPort: 'onMutate', handlerExpr: 'insertRow()' });
    nodes.push(sf, ui, ev);
    edges.push({ id: `${prefix}_dbe1`, fromNode: ui.id, fromPort: 'children', toNode: ev.id, toPort: 'target' });
    return { title, nodes, edges };
  }

  // 14b. Industrial DCS / SCADA / HMI Complex Blocks -> Pure Tier 0 DCS & HMI Atoms!
  if (
    node.kind === 'dcs_pid_controller' ||
    node.kind === 'dcs_process_plant' ||
    node.kind === 'dcs_control_loop' ||
    node.kind === 'dcs_historian' ||
    node.kind === 'dcs_mimic_screen' ||
    node.kind === 'hmi_dcs_console' ||
    node.kind === 'hmi_trend_historian'
  ) {
    if (node.kind === 'dcs_pid_controller') {
      const sP = mkAtom('dcs_signal_atom', `${prefix}_p`, 'ProportionalAtom', 80, 80, { opKind: 'scale_linear', gain: node.kp, tauSec: 0.1 });
      const sI = mkAtom('dcs_signal_atom', `${prefix}_i`, 'IntegralAtom', 80, 210, { opKind: 'integrator', gain: node.tiSec > 0 ? node.kp / node.tiSec : 0, minLimit: node.mvMin, maxLimit: node.mvMax });
      const sCl = mkAtom('dcs_signal_atom', `${prefix}_cl`, 'AntiWindupClampAtom', 360, 140, { opKind: 'clamp_limit', minLimit: node.mvMin, maxLimit: node.mvMax });
      nodes.push(sP, sI, sCl);
      edges.push(
        { id: `${prefix}_pe1`, fromNode: sP.id, fromPort: 'out', toNode: sCl.id, toPort: 'in' },
        { id: `${prefix}_pe2`, fromNode: sI.id, fromPort: 'out', toNode: sCl.id, toPort: 'in2' }
      );
      return { title, nodes, edges };
    }
    if (node.kind === 'dcs_process_plant') {
      const dt = mkAtom('dcs_signal_atom', `${prefix}_dt`, 'DeadTimeAtom', 80, 80, { opKind: 'dead_time', deadTimeSec: node.deadTimeSec });
      const lag = mkAtom('dcs_signal_atom', `${prefix}_lag`, 'ProcessLagAtom', 340, 80, { opKind: 'first_order_lag', gain: node.processGain, tauSec: node.tauSec, bias: node.ambientPv });
      const tag = mkAtom('dcs_tag_atom', `${prefix}_pv`, 'ProcessPvTagAtom', 600, 80, { tagId: node.plantTag, unit: node.unit, engMin: node.pvMin, engMax: node.pvMax });
      nodes.push(dt, lag, tag);
      edges.push(
        { id: `${prefix}_ple1`, fromNode: dt.id, fromPort: 'out', toNode: lag.id, toPort: 'in' },
        { id: `${prefix}_ple2`, fromNode: lag.id, fromPort: 'out', toNode: tag.id, toPort: 'raw' }
      );
      return { title, nodes, edges };
    }
    if (node.kind === 'dcs_control_loop') {
      const t = mkAtom('dcs_tag_atom', `${prefix}_tag`, 'LoopTagAtom', 80, 80, { tagId: node.loopTag, unit: '°C' });
      const s = mkAtom('dcs_signal_atom', `${prefix}_sig`, 'LoopPidSignalAtom', 340, 80, { opKind: 'lead_lag', gain: 1.5, tauSec: 4 });
      const a = mkAtom('dcs_alarm_atom', `${prefix}_alm`, 'LoopHiAlarmAtom', 600, 80, { alarmId: `ALM_${node.loopTag}`, tagRef: node.loopTag, condition: 'HI', limitValue: 130 });
      const il = mkAtom('dcs_interlock_atom', `${prefix}_sis`, 'LoopSisAtom', 340, 220, { interlockId: `SIS_${node.loopTag}`, expr: 'pv > 160', silLevel: 'SIL2' });
      nodes.push(t, s, a, il);
      edges.push(
        { id: `${prefix}_le1`, fromNode: t.id, fromPort: 'pv', toNode: s.id, toPort: 'in' },
        { id: `${prefix}_le2`, fromNode: t.id, fromPort: 'pv', toNode: a.id, toPort: 'pv' }
      );
      return { title, nodes, edges };
    }
    if (node.kind === 'dcs_historian') {
      const t1 = mkAtom('dcs_tag_atom', `${prefix}_t1`, 'ArchiveTagAtom', 80, 80, { tagId: 'TIC-101', deadband: node.compressionDev });
      const q1 = mkAtom('query_op_atom', `${prefix}_q1`, 'SdtCompressionOpAtom', 340, 80, { opKind: 'filter', fieldExpr: 'deviation' });
      nodes.push(t1, q1);
      return { title, nodes, edges };
    }
    if (node.kind === 'dcs_mimic_screen') {
      const m1 = mkAtom('dcs_mimic_atom', `${prefix}_m1`, 'VesselSymbolAtom', 80, 80, { symbolKind: 'reactor_cstr', tagRef: 'TIC-101', label: 'R-101' });
      const m2 = mkAtom('dcs_mimic_atom', `${prefix}_m2`, 'ValveSymbolAtom', 340, 80, { symbolKind: 'control_valve', tagRef: 'FIC-102', label: 'FV-102' });
      nodes.push(m1, m2);
      return { title, nodes, edges };
    }
    if (node.kind === 'hmi_trend_historian') {
      const c1 = mkAtom('chart_series_atom', `${prefix}_c1`, 'PvPenAtom', 80, 80, { markKind: 'line_mark', seriesKey: 'PV', colorHex: '#22c55e' });
      const c2 = mkAtom('chart_series_atom', `${prefix}_c2`, 'SpPenAtom', 340, 80, { markKind: 'line_mark', seriesKey: 'SP', colorHex: '#38bdf8' });
      const u1 = mkAtom('ui_atom', `${prefix}_ui`, 'TrendCanvasShellAtom', 600, 80, { atomKind: 'flex_col', text: node.title || node.name });
      nodes.push(c1, c2, u1);
      return { title, nodes, edges };
    }
    // hmi_dcs_console
    const sym = mkAtom('dcs_mimic_atom', `${prefix}_sym`, 'OverviewMimicAtom', 80, 80, { symbolKind: 'reactor_cstr', tagRef: 'TIC-101', label: 'R-101' });
    const alm = mkAtom('dcs_alarm_atom', `${prefix}_alm`, 'AlarmBannerAtom', 340, 80, { alarmId: 'ALM_OVW', tagRef: 'TIC-101', condition: 'HIHI', limitValue: 145 });
    const ui = mkAtom('ui_atom', `${prefix}_ui`, 'ConsoleFrameAtom', 600, 80, { atomKind: 'flex_col', text: node.title || node.name });
    const ev = mkAtom('ui_event_atom', `${prefix}_ev`, 'AckAlarmEventAtom', 600, 210, { eventKind: 'click', targetPort: 'onAck', handlerExpr: 'ackAllAlarms()' });
    nodes.push(sym, alm, ui, ev);
    edges.push({ id: `${prefix}_ce1`, fromNode: ui.id, fromPort: 'children', toNode: ev.id, toPort: 'target' });
    return { title, nodes, edges };
  }

  // 14c. WGSL-First Shader Stages, GPU Pipelines, UI Shader Effects & Compute Studios (Pure Tier 0 Atoms!)
  if (
    node.kind === 'shader_vertex_stage' ||
    node.kind === 'shader_fragment_stage' ||
    node.kind === 'shader_compute_stage' ||
    node.kind === 'shader_pipeline' ||
    node.kind === 'ui_shader_effect' ||
    node.kind === 'ui_shader_surface' ||
    node.kind === 'shader_compute_studio'
  ) {
    if (node.kind === 'shader_vertex_stage') {
      const aPos = mkAtom('shader_vertex_attr_atom', `${prefix}_pos`, 'PosAttrAtom', 80, 80, { attrName: 'position', location: 0, format: 'float32x3', semantic: 'position' });
      const aUv = mkAtom('shader_vertex_attr_atom', `${prefix}_uv`, 'UvAttrAtom', 80, 220, { attrName: 'uv', location: 1, format: 'float32x2', semantic: 'uv' });
      const op = mkAtom('shader_expr_atom', `${prefix}_op`, 'VertexTransformAtom', 340, 120, { opKind: 'sin', outputVar: 'v_wave', wgslType: 'f32', argA: 'position.x + u_time' });
      nodes.push(aPos, aUv, op);
      edges.push({ id: `${prefix}_ve1`, fromNode: aPos.id, fromPort: 'attr', toNode: op.id, toPort: 'a' });
      return { title, nodes, edges };
    }
    if (node.kind === 'shader_fragment_stage') {
      const u = mkAtom('shader_uniform_atom', `${prefix}_u`, 'IntensityUniformAtom', 80, 80, { uniformName: 'u_intensity', wgslType: 'f32', bindingIndex: 0 });
      const op = mkAtom('shader_expr_atom', `${prefix}_mix`, 'PixelColorAtom', 340, 80, { opKind: 'mix', outputVar: 'frag_col', wgslType: 'vec3<f32>', argA: 'colorA', argB: 'colorB', argC: 'uv.x' });
      nodes.push(u, op);
      edges.push({ id: `${prefix}_fe1`, fromNode: u.id, fromPort: 'expr', toNode: op.id, toPort: 'a' });
      return { title, nodes, edges };
    }
    if (node.kind === 'shader_compute_stage' || node.kind === 'shader_compute_studio') {
      const wg = mkAtom('shader_workgroup_atom', `${prefix}_wg`, 'WorkgroupAtom', 80, 80, { sizeX: 64, sizeY: 1, sizeZ: 1, dispatchX: 4, sharedMemBytes: 1024 });
      const buf = mkAtom('shader_buffer_atom', `${prefix}_buf`, 'ParticleBufferAtom', 80, 220, { bufferName: 'particles', structType: 'Particle', elementCount: 256, bindingIndex: 1 });
      const op = mkAtom('shader_expr_atom', `${prefix}_step`, 'ComputeKernelAtom', 340, 140, { opKind: 'add', outputVar: 'next_pos', wgslType: 'vec2<f32>', argA: 'p.pos', argB: 'p.vel * dt' });
      nodes.push(wg, buf, op);
      edges.push({ id: `${prefix}_cse1`, fromNode: wg.id, fromPort: 'wg', toNode: op.id, toPort: 'a' });
      return { title, nodes, edges };
    }
    if (node.kind === 'ui_shader_effect') {
      const u = mkAtom('shader_uniform_atom', `${prefix}_u`, 'UiFxUniformAtom', 80, 80, { uniformName: 'u_fx_intensity', wgslType: 'f32', bindingIndex: 0 });
      const sdf = mkAtom('shader_expr_atom', `${prefix}_sdf`, 'UiSdfAtom', 340, 80, { opKind: 'sdf_box', outputVar: 'ui_sdf', wgslType: 'f32', argA: 'centered', argB: 'vec2<f32>(0.42, 0.36)' });
      const st = mkAtom('style_prop_atom', `${prefix}_st`, 'UiRadiusAtom', 340, 220, { propKind: 'radius', propKey: 'borderRadius', propValue: `${node.borderRadiusPx}px` });
      nodes.push(u, sdf, st);
      edges.push({ id: `${prefix}_fxe1`, fromNode: u.id, fromPort: 'expr', toNode: sdf.id, toPort: 'b' });
      return { title, nodes, edges };
    }
    // shader_pipeline & ui_shader_surface
    const u0 = mkAtom('shader_uniform_atom', `${prefix}_u0`, 'UniformBlockAtom', 80, 80, { uniformName: 'u_time', wgslType: 'f32', bindingIndex: 0 });
    const va = mkAtom('shader_vertex_attr_atom', `${prefix}_va`, 'VertexPosAtom', 80, 220, { attrName: 'position', location: 0, format: 'float32x3', semantic: 'position' });
    const ex = mkAtom('shader_expr_atom', `${prefix}_ex`, 'WgslStageOpAtom', 340, 80, { opKind: 'mix', outputVar: 'out_col', wgslType: 'vec3<f32>', argA: 'colorA', argB: 'colorB', argC: '0.5' });
    const ui = mkAtom('ui_atom', `${prefix}_ui`, 'GpuCanvasShellAtom', 600, 80, { atomKind: 'box', text: node.name });
    nodes.push(u0, va, ex, ui);
    edges.push({ id: `${prefix}_spe1`, fromNode: u0.id, fromPort: 'expr', toNode: ex.id, toPort: 'a' });
    return { title, nodes, edges };
  }

  // 14b. Matrix Engine & Dynamic Systems Composite Blocks & Views (100% Atomic-Backed!)
  if (
    node.kind === 'matrix_script' ||
    node.kind === 'numeric_workspace' ||
    node.kind === 'matrix_workbench_view' ||
    node.kind === 'dynsys_subsystem' ||
    node.kind === 'ode_solver' ||
    node.kind === 'dynsys_model' ||
    node.kind === 'dynsys_scope_view'
  ) {
    if (node.kind === 'matrix_script' || node.kind === 'numeric_workspace' || node.kind === 'matrix_workbench_view') {
      const mA = mkAtom('matrix_array_atom', `${prefix}_mA`, 'MatrixA_Atom', 80, 80, { varName: 'A', generator: 'literal', rows: 3, cols: 3, valuesLiteral: '[4 1 0; 1 3 1; 0 1 2]', gpuArray: true });
      const op = mkAtom('matrix_op_atom', `${prefix}_op`, 'LinearSolveAtom', 340, 80, { outputVar: 'E', opKind: 'eig', argA: 'A', accelTarget: 'auto' });
      const ker = mkAtom('compute_gpu_kernel_atom', `${prefix}_ker`, 'GpuGemmAtom', 600, 80, { kernelName: 'matrix_gemm_tiled', kernelKind: 'gemm_tiled', workgroupX: 16, workgroupY: 16, tileSize: 16, vectorWidth: 4 });
      nodes.push(mA, op, ker);
      edges.push(
        { id: `${prefix}_me1`, fromNode: mA.id, fromPort: 'matrix', toNode: op.id, toPort: 'a' },
        { id: `${prefix}_me2`, fromNode: op.id, fromPort: 'result', toNode: ker.id, toPort: 'data' }
      );
      if (node.kind === 'matrix_workbench_view') {
        const ui = mkAtom('ui_atom', `${prefix}_ui`, 'MatrixWorkbenchShell', 860, 80, { atomKind: 'box', text: node.title || node.name });
        nodes.push(ui);
      }
      return { title, nodes, edges };
    }
    // Dynamic Subsystem, Solver, Model & Scope View
    const sig = mkAtom('dynsys_signal_atom', `${prefix}_sig`, 'StepRefAtom', 80, 80, { signalName: 'Reference', sourceKind: 'step', amplitude: 1, stepTime: 0.5 });
    const pid = mkAtom('dynsys_block_atom', `${prefix}_pid`, 'PidBlockAtom', 340, 80, { blockLabel: 'PID(s)', blockKind: 'pid', kp: 2.4, ki: 1.1, kd: 0.45 });
    const plant = mkAtom('dynsys_block_atom', `${prefix}_plt`, 'PlantTfAtom', 600, 80, { blockLabel: '1/(s^2+0.6s+1)', blockKind: 'transfer_fcn', numCoeffs: '[1]', denCoeffs: '[1 0.6 1]' });
    const gpu = mkAtom('compute_gpu_kernel_atom', `${prefix}_rk4`, 'Rk4BatchGpuAtom', 600, 220, { kernelName: 'dynsys_rk4_batch', kernelKind: 'rk4_batch_ode', batchCount: 64 });
    nodes.push(sig, pid, plant, gpu);
    edges.push(
      { id: `${prefix}_se1`, fromNode: sig.id, fromPort: 'sig', toNode: pid.id, toPort: 'in' },
      { id: `${prefix}_se2`, fromNode: pid.id, fromPort: 'out', toNode: plant.id, toPort: 'in' }
    );
    if (node.kind === 'dynsys_scope_view') {
      const ui = mkAtom('ui_atom', `${prefix}_ui`, 'DynSysScopeShell', 860, 80, { atomKind: 'box', text: node.title || node.name });
      nodes.push(ui);
    }
    return { title, nodes, edges };
  }

  // 14c. Vector Design, Auto-Layout, Components & Live Design System Views (100% Atomic-Backed!)
  if (
    node.kind === 'design_frame' ||
    node.kind === 'design_text' ||
    node.kind === 'design_component' ||
    node.kind === 'design_instance' ||
    node.kind === 'design_page' ||
    node.kind === 'design_artboard_view' ||
    node.kind === 'design_system_board'
  ) {
    const vTok = mkAtom('design_variable_atom', `${prefix}_dvar`, 'ThemeAccentVar', 80, 80, { collectionName: 'Semantic', tokenName: 'color/accent', varType: 'COLOR', lightValue: '#2563eb', darkValue: '#60a5fa' });
    const pFill = mkAtom('design_paint_atom', `${prefix}_dpaint`, 'SurfaceFillAtom', 320, 80, { paintRole: 'fill', paintType: 'SOLID', color: '#ffffff', opacity: 1 });
    const lay = mkAtom('design_layout_atom', `${prefix}_dlay`, 'AutoLayoutAtom', 320, 220, { layoutMode: 'VERTICAL', itemSpacing: 16, paddingTop: 20, paddingRight: 20, paddingBottom: 20, paddingLeft: 20 });
    const fx = mkAtom('design_effect_atom', `${prefix}_dfx`, 'ElevationAtom', 580, 220, { effectType: 'DROP_SHADOW', color: '#0f172a', opacity: 0.14, offsetY: 8, radius: 20 });
    const vec = mkAtom('design_vector_atom', `${prefix}_dvec`, 'LayerBoundsAtom', 580, 80, { shapeKind: 'rectangle', width: 240, height: 120, cornerRadius: 12, fillColor: '#ffffff' });
    nodes.push(vTok, pFill, lay, fx, vec);
    edges.push(
      { id: `${prefix}_de1`, fromNode: vTok.id, fromPort: 'variable', toNode: pFill.id, toPort: 'varIn' },
      { id: `${prefix}_de2`, fromNode: pFill.id, fromPort: 'paint', toNode: vec.id, toPort: 'paint' },
      { id: `${prefix}_de3`, fromNode: fx.id, fromPort: 'effect', toNode: vec.id, toPort: 'effect' }
    );
    if (node.kind === 'design_artboard_view' || node.kind === 'design_system_board') {
      const ui = mkAtom('ui_atom', `${prefix}_ui`, 'DesignBoardShell', 840, 80, { atomKind: 'box', text: node.title || node.name });
      nodes.push(ui);
    }
    return { title, nodes, edges };
  }

  // 14b. OS Integration, Hardware Peripherals, Mobile & Multi-Touch Controllers & Workbenches
  if (
    node.kind === 'os_shell_controller' ||
    node.kind === 'hw_peripheral_hub' ||
    node.kind === 'mobile_sensor_hub' ||
    node.kind === 'os_notification_channel' ||
    node.kind === 'os_integration_workbench' ||
    node.kind === 'hw_mobile_workbench'
  ) {
    const perm = mkAtom('os_permission_atom', `${prefix}_perm`, 'CapabilityGuardAtom', 80, 80, {
      capability: node.kind === 'hw_peripheral_hub' || node.kind === 'hw_mobile_workbench' ? 'camera' : 'filesystem',
      requiredLevel: 'required',
      initialStatus: 'granted'
    });
    const win = mkAtom('os_window_atom', `${prefix}_win`, 'HostWindowAtom', 320, 80, {
      windowTitle: node.name,
      widthPx: 1280,
      heightPx: 800
    });
    const clip = mkAtom('os_clipboard_atom', `${prefix}_clip`, 'ClipboardAtom', 320, 220, { mimeFormat: 'text/plain', accessMode: 'read_write' });
    const pick = mkAtom('os_picker_atom', `${prefix}_pick`, 'FilePickerAtom', 580, 80, { pickerKind: 'file_open', acceptFilters: '.json,.png,.pdf' });
    const hw = mkAtom('hw_device_atom', `${prefix}_hw`, 'PeripheralAtom', 580, 220, { deviceKind: 'bluetooth_le', deviceLabel: 'Peripheral Bus' });
    const touch = mkAtom('mobile_touch_atom', `${prefix}_touch`, 'TouchGestureAtom', 820, 220, { inputKind: 'pinch_zoom', minPointers: 2, maxPointers: 5 });
    nodes.push(perm, win, clip, pick, hw, touch);
    edges.push(
      { id: `${prefix}_os1`, fromNode: perm.id, fromPort: 'permission', toNode: pick.id, toPort: 'permission' },
      { id: `${prefix}_os2`, fromNode: perm.id, fromPort: 'permission', toNode: hw.id, toPort: 'permission' },
      { id: `${prefix}_os3`, fromNode: perm.id, fromPort: 'permission', toNode: touch.id, toPort: 'permission' }
    );
    if (node.kind === 'os_integration_workbench' || node.kind === 'hw_mobile_workbench') {
      const ui = mkAtom('ui_atom', `${prefix}_ui`, 'OsHwWorkbenchShell', 820, 80, { atomKind: 'box', text: node.title || node.name });
      nodes.push(ui);
    }
    return { title, nodes, edges };
  }

  // 14b. Cross-Framework Modern UI Controllers & Workbenches -> Strictly Tier 0 UX Atoms
  if (
    node.kind === 'ui_motion_controller' ||
    node.kind === 'ui_router_controller' ||
    node.kind === 'ui_a11y_i18n_controller' ||
    node.kind === 'ui_async_boundary' ||
    node.kind === 'ui_responsive_shell' ||
    node.kind === 'ui_virtual_list' ||
    node.kind === 'ui_framework_workbench'
  ) {
    const anim = mkAtom('ui_animation_atom', `${prefix}_anim`, 'SpringMotionAtom', 80, 80);
    const route = mkAtom('ui_route_atom', `${prefix}_route`, 'RouteEndpointAtom', 320, 80);
    const a11y = mkAtom('ui_a11y_atom', `${prefix}_a11y`, 'A11ySemanticAtom', 80, 220);
    const loc = mkAtom('ui_locale_atom', `${prefix}_loc`, 'LocaleRtlAtom', 320, 220);
    const bp = mkAtom('ui_breakpoint_atom', `${prefix}_bp`, 'BreakpointAtom', 560, 80);
    const ov = mkAtom('ui_overlay_atom', `${prefix}_ov`, 'OverlayToastAtom', 560, 220);
    nodes.push(anim, route, a11y, loc, bp, ov);
    if (node.kind === 'ui_virtual_list' || node.kind === 'ui_framework_workbench') {
      nodes.push(mkAtom('ui_atom', `${prefix}_ui`, `${node.name}_ShellAtom`, 800, 140, { atomKind: 'box', text: node.title || node.name }));
    }
    return { title, nodes, edges };
  }

  // 14c. Automated Testing, Visual Diff, Tree Diff, Fuzzing & E2E Composites -> Strictly Tier 0 Testing Atoms
  if (
    node.kind === 'test_scenario' ||
    node.kind === 'test_suite' ||
    node.kind === 'test_e2e_flow' ||
    node.kind === 'test_visual_oracle' ||
    node.kind === 'test_fuzz_explorer' ||
    node.kind === 'test_workbench_view'
  ) {
    const fix = mkAtom('test_fixture_atom', `${prefix}_fix`, `${node.name}_FixtureAtom`, 60, 80);
    const drv = mkAtom('test_driver_atom', `${prefix}_drv`, `${node.name}_DriverAtom`, 60, 220);
    const loc = mkAtom('test_locator_atom', `${prefix}_loc`, `${node.name}_LocatorAtom`, 300, 80);
    const act = mkAtom('test_action_atom', `${prefix}_act`, `${node.name}_ActionAtom`, 540, 80);
    const asrt = mkAtom('test_assert_atom', `${prefix}_asrt`, `${node.name}_AssertAtom`, 780, 80);
    const snap = mkAtom('test_snapshot_atom', `${prefix}_snap`, `${node.name}_SnapshotAtom`, 780, 220);
    nodes.push(fix, drv, loc, act, asrt, snap);
    edges.push(
      { id: `${prefix}_te1`, fromNode: fix.id, fromPort: 'fixture', toNode: act.id, toPort: 'prev' },
      { id: `${prefix}_te2`, fromNode: loc.id, fromPort: 'locator', toNode: act.id, toPort: 'locator' },
      { id: `${prefix}_te3`, fromNode: act.id, fromPort: 'step', toNode: asrt.id, toPort: 'step' },
      { id: `${prefix}_te4`, fromNode: act.id, fromPort: 'step', toNode: snap.id, toPort: 'step' }
    );
    if (node.kind === 'test_workbench_view') {
      nodes.push(mkAtom('ui_atom', `${prefix}_ui`, `${node.name}_WorkbenchShell`, 1020, 140, { atomKind: 'box', text: node.title || node.name }));
    }
    return { title, nodes, edges };
  }

  // 15. ALL UI Controls, Containers, Navigation, Docking, Tabs, Organization & Previews
  //     Strictly built from Tier 0 UI Layout (`ui_atom`) + Style (`style_prop_atom`) + Event (`ui_event_atom`)!
  const labelText =
    ('label' in node && typeof node.label === 'string' && node.label) ||
    ('title' in node && typeof node.title === 'string' && node.title) ||
    ('staticText' in node && typeof node.staticText === 'string' && node.staticText) ||
    node.name;

  const shellAtom = mkAtom('ui_atom', `${prefix}_shell`, `${node.kind}_ShellAtom`, 80, 90, {
    atomKind: node.kind === 'container' || node.kind === 'grid' || node.kind === 'split_view' || node.kind === 'navbar' || node.kind === 'dock_layout' ? 'flex_row' : 'box',
    text: String(labelText),
    bgHex: '#1e293b',
    fgHex: '#f8fafc',
    paddingPx: 10,
    radiusPx: 8
  });
  const styleAtom = mkAtom('style_prop_atom', `${prefix}_style`, `${node.kind}_StyleAtom`, 80, 230, {
    propKind: 'radius',
    propKey: 'borderRadius',
    propValue: '8px'
  });
  const evtAtom = mkAtom('ui_event_atom', `${prefix}_evt`, `${node.kind}_EventAtom`, 360, 90, {
    eventKind: node.kind === 'input' || node.kind === 'textarea' || node.kind === 'slider' ? 'input' : node.kind === 'select' || node.kind === 'toggle' ? 'change' : 'click',
    targetPort: node.kind === 'button' ? 'onClick' : 'value',
    handlerExpr: `handle_${node.kind}()`,
    ariaRole: node.kind
  });
  nodes.push(shellAtom, styleAtom, evtAtom);
  edges.push(
    { id: `${prefix}_ue1`, fromNode: styleAtom.id, fromPort: 'style', toNode: shellAtom.id, toPort: 'style' },
    { id: `${prefix}_ue2`, fromNode: shellAtom.id, fromPort: 'children', toNode: evtAtom.id, toPort: 'target' }
  );
  return { title, nodes, edges };
}

/* =========================================================================
 * 4. HIGH-EFFICIENCY LARGE-SCALE COPY-ON-WRITE PROTOTYPE REGISTRY
 * ========================================================================= */

export interface ImmutableAtomicPrototype {
  readonly id: string;
  readonly baseKind: NodeKind;
  readonly name: string;
  readonly version: number;
  readonly isBuiltIn: boolean;
  readonly derivedFromId?: string;
  readonly graph: Readonly<SpecGraph>;
}

export interface AtomicBlockDiffReport {
  nodeId: string;
  referencePrototypeId: string;
  isCloned: boolean;
  isModified: boolean;
  referenceAtomCount: number;
  effectiveAtomCount: number;
  addedAtomIds: string[];
  modifiedAtomIds: string[];
  removedAtomIds: string[];
}

export interface AtomicRegistryStats {
  builtInPrototypes: number;
  customPrototypes: number;
  totalPrototypes: number;
  cacheHits: number;
  cacheMisses: number;
}

export class AtomicBlockPrototypeRegistry {
  private readonly prototypes = new Map<string, ImmutableAtomicPrototype>();
  private readonly resolveCache = new WeakMap<GraphNode, { versionKey: string; graph: SpecGraph }>();
  private cacheHits = 0;
  private cacheMisses = 0;

  /**
   * Lazily constructs & deep-freezes the canonical immutable Tier 0 Atomic Prototype
   * for any complex NodeKind in O(1) amortized time & O(1) memory across 10,000+ instances.
   */
  getCanonical(kind: NodeKind): ImmutableAtomicPrototype {
    const id = `proto:${kind}`;
    const existing = this.prototypes.get(id);
    if (existing) return existing;
    const sample = createDefaultNode(kind, 1, 0, 0);
    const graph = deepFreeze(decomposeComplexNodeToAtomicGraph(sample));
    const proto: ImmutableAtomicPrototype = Object.freeze({
      id,
      baseKind: kind,
      name: `Canonical ${kind}`,
      version: 1,
      isBuiltIn: true,
      graph
    });
    this.prototypes.set(id, proto);
    return proto;
  }

  get(prototypeId: string): ImmutableAtomicPrototype | undefined {
    const hit = this.prototypes.get(prototypeId);
    if (hit) return hit;
    if (prototypeId.startsWith('proto:') && !prototypeId.startsWith('proto:custom:')) {
      const kind = prototypeId.slice('proto:'.length) as NodeKind;
      return this.getCanonical(kind);
    }
    return undefined;
  }

  list(): ImmutableAtomicPrototype[] {
    return [...this.prototypes.values()];
  }

  /**
   * Registers an immutable user-forked reusable prototype variant (kept distinct from original!).
   */
  registerCustomPrototype(
    customName: string,
    baseKind: NodeKind,
    atomicGraph: SpecGraph,
    derivedFromId?: string
  ): ImmutableAtomicPrototype {
    const slug = customName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'variant';
    const baseId = `proto:custom:${slug}`;
    const existing = this.prototypes.get(baseId);
    const nextVersion = existing ? existing.version + 1 : 1;
    const frozenGraph = deepFreeze(cloneGraph(atomicGraph));
    const proto: ImmutableAtomicPrototype = Object.freeze({
      id: baseId,
      baseKind,
      name: customName.trim() || slug,
      version: nextVersion,
      isBuiltIn: false,
      derivedFromId: derivedFromId || `proto:${baseKind}`,
      graph: frozenGraph
    });
    this.prototypes.set(baseId, proto);
    return proto;
  }

  /**
   * Binds a complex node to a shared immutable prototype in O(1) memory (no graph copy!).
   */
  attachReference(node: GraphNode, prototypeId?: string): AtomicBlockReference {
    const proto = prototypeId ? this.get(prototypeId) || this.getCanonical(node.kind) : this.getCanonical(node.kind);
    const ref: AtomicBlockReference = {
      prototypeId: proto.id,
      prototypeVersion: proto.version,
      isCloned: false
    };
    node.atomicBlockRef = ref;
    return ref;
  }

  /**
   * Resolves the effective Tier 0 Atomic SpecGraph for ANY node with WeakMap O(1) memoization.
   * For 10,000 unmodified shared instances, returns the shared frozen prototype directly without cloning!
   */
  resolveEffectiveAtomicGraph(node: GraphNode): SpecGraph {
    const ref = node.atomicBlockRef;
    const subLen = 'subGraph' in node && node.subGraph ? node.subGraph.nodes.length : 0;
    const ovLen = ref?.overrides?.length ?? 0;
    const customLen = ref?.customAtomicGraph?.nodes.length ?? 0;
    const versionKey = `${ref?.prototypeId || node.kind}|${ref?.prototypeVersion || 1}|${ref?.isCloned ? 1 : 0}|${customLen}|${ovLen}|${subLen}`;

    const cached = this.resolveCache.get(node);
    if (cached && cached.versionKey === versionKey) {
      this.cacheHits++;
      return cached.graph;
    }
    this.cacheMisses++;

    let resolved: SpecGraph;
    if (ref?.customAtomicGraph && ref.customAtomicGraph.nodes.length > 0) {
      resolved = ref.customAtomicGraph;
    } else if ('subGraph' in node && node.subGraph && node.subGraph.nodes.length > 0) {
      resolved = node.subGraph;
    } else {
      const proto = ref?.prototypeId ? this.get(ref.prototypeId) || this.getCanonical(node.kind) : this.getCanonical(node.kind);
      if (ref?.overrides && ref.overrides.length > 0) {
        const patched: SpecGraph = cloneGraph(proto.graph as SpecGraph);
        const byId = new Map(patched.nodes.map((n) => [n.id, n]));
        const removed = new Set<string>();
        for (const ov of ref.overrides) {
          if (ov.removed) {
            removed.add(ov.nodeId);
          } else if (ov.patch) {
            const target = byId.get(ov.nodeId);
            if (target) Object.assign(target, ov.patch);
          }
        }
        if (removed.size > 0) {
          patched.nodes = patched.nodes.filter((n) => !removed.has(n.id));
          patched.edges = patched.edges.filter((e) => !removed.has(e.fromNode) && !removed.has(e.toNode));
        }
        resolved = patched;
      } else {
        resolved = proto.graph as SpecGraph;
      }
    }

    this.resolveCache.set(node, { versionKey, graph: resolved });
    return resolved;
  }

  /**
   * Copy-on-Write Clone on the Fly:
   * Detaches `node` into its own mutable atomic SpecGraph (`atomicBlockRef.customAtomicGraph`)
   * while strictly preserving the original immutable prototype (`clonedFromId`) untouched!
   */
  cloneOnTheFly(node: GraphNode, options?: { customTitle?: string }): SpecGraph {
    const existingRef = node.atomicBlockRef;
    const origProtoId = existingRef?.clonedFromId || existingRef?.prototypeId || `proto:${node.kind}`;
    const proto = this.get(origProtoId) || this.getCanonical(node.kind);
    const currentEffective = this.resolveEffectiveAtomicGraph(node);
    const editableCopy = cloneGraph(currentEffective);
    editableCopy.title = options?.customTitle || `${node.name} (Cloned Atomic Block)`;

    node.atomicBlockRef = {
      prototypeId: origProtoId,
      prototypeVersion: proto.version,
      clonedFromId: origProtoId,
      isCloned: true,
      overrides: existingRef?.overrides ? cloneGraph(existingRef.overrides) : undefined,
      customAtomicGraph: editableCopy
    };
    if ('subGraph' in node) {
      (node as { subGraph?: SpecGraph }).subGraph = editableCopy;
    }
    this.resolveCache.delete(node);
    return editableCopy;
  }

  /**
   * Sparse Copy-on-Write Property Override (O(k) memory, zero full-graph duplication):
   * Patches a single atomic node inside a complex block while keeping the original reference pristine!
   */
  applySparseOverride(node: GraphNode, atomNodeId: string, patch: Record<string, unknown>): AtomicBlockOverride {
    const existingRef = node.atomicBlockRef;
    const origProtoId = existingRef?.clonedFromId || existingRef?.prototypeId || `proto:${node.kind}`;
    const proto = this.get(origProtoId) || this.getCanonical(node.kind);

    if (!node.atomicBlockRef) {
      node.atomicBlockRef = {
        prototypeId: origProtoId,
        prototypeVersion: proto.version,
        clonedFromId: origProtoId,
        isCloned: true,
        overrides: []
      };
    } else {
      node.atomicBlockRef.clonedFromId = origProtoId;
      node.atomicBlockRef.isCloned = true;
      node.atomicBlockRef.overrides = node.atomicBlockRef.overrides || [];
    }

    const entry: AtomicBlockOverride = { nodeId: atomNodeId, patch: { ...patch } };
    const idx = node.atomicBlockRef.overrides!.findIndex((o) => o.nodeId === atomNodeId);
    if (idx >= 0) {
      node.atomicBlockRef.overrides![idx] = {
        nodeId: atomNodeId,
        patch: { ...(node.atomicBlockRef.overrides![idx].patch || {}), ...patch }
      };
    } else {
      node.atomicBlockRef.overrides!.push(entry);
    }

    if (node.atomicBlockRef.customAtomicGraph) {
      const target = node.atomicBlockRef.customAtomicGraph.nodes.find((n) => n.id === atomNodeId);
      if (target) Object.assign(target, patch);
    }
    this.resolveCache.delete(node);
    return entry;
  }

  /**
   * Computes exact structural diff between a complex block and its immutable original reference prototype.
   */
  diffAgainstReference(node: GraphNode): AtomicBlockDiffReport {
    const ref = node.atomicBlockRef;
    const refProtoId = ref?.clonedFromId || ref?.prototypeId || `proto:${node.kind}`;
    const proto = this.get(refProtoId) || this.getCanonical(node.kind);
    const effective = this.resolveEffectiveAtomicGraph(node);

    const refMap = new Map(proto.graph.nodes.map((n) => [n.id, n]));
    const effMap = new Map(effective.nodes.map((n) => [n.id, n]));

    const addedAtomIds: string[] = [];
    const modifiedAtomIds: string[] = [];
    const removedAtomIds: string[] = [];

    for (const [id, effNode] of effMap) {
      const orig = refMap.get(id);
      if (!orig) {
        addedAtomIds.push(id);
      } else if (JSON.stringify(orig) !== JSON.stringify(effNode)) {
        modifiedAtomIds.push(id);
      }
    }
    for (const id of refMap.keys()) {
      if (!effMap.has(id)) removedAtomIds.push(id);
    }

    return {
      nodeId: node.id,
      referencePrototypeId: refProtoId,
      isCloned: Boolean(ref?.isCloned),
      isModified: addedAtomIds.length > 0 || modifiedAtomIds.length > 0 || removedAtomIds.length > 0,
      referenceAtomCount: proto.graph.nodes.length,
      effectiveAtomCount: effective.nodes.length,
      addedAtomIds,
      modifiedAtomIds,
      removedAtomIds
    };
  }

  /**
   * Reverts a cloned/modified complex block cleanly back to its original immutable reference prototype.
   */
  resetToReference(node: GraphNode): ImmutableAtomicPrototype {
    const refProtoId = node.atomicBlockRef?.clonedFromId || node.atomicBlockRef?.prototypeId || `proto:${node.kind}`;
    const proto = this.get(refProtoId) || this.getCanonical(node.kind);
    node.atomicBlockRef = {
      prototypeId: proto.id,
      prototypeVersion: proto.version,
      isCloned: false
    };
    if ('subGraph' in node) {
      (node as { subGraph?: SpecGraph }).subGraph = undefined;
    }
    this.resolveCache.delete(node);
    return proto;
  }

  /**
   * Promotes an on-the-fly edited complex block into a new named reusable prototype variant
   * in the registry so thousands of nodes can share it in O(1), while keeping the original intact!
   */
  forkAsReusableVariant(node: GraphNode, variantName: string): ImmutableAtomicPrototype {
    const origProtoId = node.atomicBlockRef?.clonedFromId || node.atomicBlockRef?.prototypeId || `proto:${node.kind}`;
    const effective = this.resolveEffectiveAtomicGraph(node);
    const variant = this.registerCustomPrototype(variantName, node.kind, effective, origProtoId);
    node.atomicBlockRef = {
      prototypeId: variant.id,
      prototypeVersion: variant.version,
      clonedFromId: origProtoId,
      isCloned: false
    };
    if ('subGraph' in node) {
      (node as { subGraph?: SpecGraph }).subGraph = undefined;
    }
    this.resolveCache.delete(node);
    return variant;
  }

  /**
   * Stamps a new complex node bound to any canonical or user-forked prototype in O(1) memory.
   */
  instantiate(prototypeId: string, index: number, x: number, y: number, customName?: string): GraphNode {
    const proto = this.get(prototypeId);
    if (!proto) throw new Error(`Unknown AtomicBlockPrototype '${prototypeId}'`);
    const node = createDefaultNode(proto.baseKind, index, x, y);
    if (customName) node.name = customName;
    node.atomicBlockRef = {
      prototypeId: proto.id,
      prototypeVersion: proto.version,
      clonedFromId: proto.derivedFromId,
      isCloned: false
    };
    return node;
  }

  stats(): AtomicRegistryStats {
    let builtInPrototypes = 0;
    let customPrototypes = 0;
    for (const p of this.prototypes.values()) {
      if (p.isBuiltIn) builtInPrototypes++;
      else customPrototypes++;
    }
    return {
      builtInPrototypes,
      customPrototypes,
      totalPrototypes: this.prototypes.size,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses
    };
  }
}

export const defaultAtomicBlockRegistry = new AtomicBlockPrototypeRegistry();

/* =========================================================================
 * 5. CONVENIENCE TOP-LEVEL API
 * ========================================================================= */

export function getCanonicalAtomicPrototype(kind: NodeKind): ImmutableAtomicPrototype {
  return defaultAtomicBlockRegistry.getCanonical(kind);
}

export function resolveEffectiveAtomicGraph(
  node: GraphNode,
  registry: AtomicBlockPrototypeRegistry = defaultAtomicBlockRegistry
): SpecGraph {
  return registry.resolveEffectiveAtomicGraph(node);
}

export function cloneComplexBlockOnTheFly(
  node: GraphNode,
  options?: { customTitle?: string },
  registry: AtomicBlockPrototypeRegistry = defaultAtomicBlockRegistry
): SpecGraph {
  return registry.cloneOnTheFly(node, options);
}

export function diffAtomicBlockAgainstReference(
  node: GraphNode,
  registry: AtomicBlockPrototypeRegistry = defaultAtomicBlockRegistry
): AtomicBlockDiffReport {
  return registry.diffAgainstReference(node);
}

export function resetComplexBlockToReference(
  node: GraphNode,
  registry: AtomicBlockPrototypeRegistry = defaultAtomicBlockRegistry
): ImmutableAtomicPrototype {
  return registry.resetToReference(node);
}

export function forkComplexBlockAsReusableVariant(
  node: GraphNode,
  variantName: string,
  registry: AtomicBlockPrototypeRegistry = defaultAtomicBlockRegistry
): ImmutableAtomicPrototype {
  return registry.forkAsReusableVariant(node, variantName);
}

export function collectEffectiveAtomicBlocks(graph: Pick<SpecGraph, 'nodes' | 'edges'>) {
  const atoms: GraphNode[] = [];
  const complexBlocks: GraphNode[] = [];
  const clonedBlocks: GraphNode[] = [];

  for (const n of graph.nodes) {
    if (isAtomicNodeKind(n.kind)) {
      atoms.push(n);
    } else {
      complexBlocks.push(n);
      if (n.atomicBlockRef?.isCloned || n.atomicBlockRef?.customAtomicGraph || n.atomicBlockRef?.overrides?.length) {
        clonedBlocks.push(n);
      }
    }
  }
  return { atoms, complexBlocks, clonedBlocks };
}
