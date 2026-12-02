import type { AutoSizeDensity, GraphEdge, GraphNode, GroupNode, LayoutMode } from '../types.js';
import { createGroupForSelection, getNodesInsideGroup } from './operations.js';
import { CONTAINER_VIEW_KINDS, getNodesByKind, getRootViews, getViewChildren } from './queries.js';
import {
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_WIDTH,
  applyAutoSizeToNodes,
  getEffectiveNodeSize
} from './sizing.js';

/** Resize every Group frame cleanly to wrap all nodes currently inside it using exact node sizes. */
export function autoFitGroupFrames(nodes: GraphNode[]): void {
  const groups = nodes.filter((n): n is GroupNode => n.kind === 'group');
  for (const grp of groups) {
    const inside = getNodesInsideGroup(nodes, grp);
    if (!inside.length) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of inside) {
      const sz = getEffectiveNodeSize(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + sz.width);
      maxY = Math.max(maxY, n.y + sz.height);
    }
    grp.x = Math.round(minX - 32);
    grp.y = Math.round(minY - 48);
    grp.width = Math.max(268, Math.round(maxX - minX + 64));
    grp.height = Math.max(188, Math.round(maxY - minY + 84));
  }
}

/**
 * 1. Sugiyama-style Topological Layered DAG Layout with Barycenter Crossing Minimization.
 * Ranks nodes by longest incoming data-flow path and aligns neighbors horizontally.
 */
function layoutLayeredSugiyama(nodes: GraphNode[], edges: GraphEdge[]): void {
  const active = nodes.filter((n) => n.kind !== 'group');
  if (!active.length) return;

  const byId = new Map(active.map((n) => [n.id, n]));
  const inEdges = new Map<string, string[]>();
  const outEdges = new Map<string, string[]>();
  active.forEach((n) => {
    inEdges.set(n.id, []);
    outEdges.set(n.id, []);
  });

  // Ignore back-edges from View buttons -> Action so View stays to the right of ViewModel!
  for (const e of edges) {
    const src = byId.get(e.fromNode);
    const dst = byId.get(e.toNode);
    if (!src || !dst || src.id === dst.id) continue;
    if (src.category === 'view' && dst.category === 'viewmodel') continue;
    outEdges.get(src.id)!.push(dst.id);
    inEdges.get(dst.id)!.push(src.id);
  }

  // Assign base architectural layer floor so Design/Data/State/Logic/View never invert
  const minLayerFor = (n: GraphNode): number => {
    if (
      n.kind === 'shape_2d' ||
      n.kind === 'drawing_context' ||
      n.kind === 'draw_cmd_2d' ||
      n.kind === 'draw_group_2d' ||
      n.kind === 'model_3d' ||
      n.kind === 'light_3d' ||
      n.kind === 'transform_3d' ||
      n.kind === 'camera_3d' ||
      n.kind === 'material_3d' ||
      n.kind === 'doc_section' ||
      n.kind === 'doc_paragraph' ||
      n.kind === 'doc_table' ||
      n.kind === 'doc_callout' ||
      n.kind === 'doc_inline' ||
      n.kind === 'doc_list_item' ||
      n.kind === 'doc_table_row' ||
      n.kind === 'doc_fragment' ||
      n.kind === 'doc_style' ||
      n.kind === 'audio_clip' ||
      n.kind === 'audio_dsp' ||
      n.kind === 'video_clip' ||
      n.kind === 'video_dsp' ||
      n.kind === 'ribbon_tab' ||
      n.kind === 'ribbon_group' ||
      n.kind === 'ribbon_button' ||
      n.kind === 'ribbon_gallery' ||
      n.kind === 'report_band' ||
      n.kind === 'report_field' ||
      n.kind === 'report_chart' ||
      n.kind === 'form_section' ||
      n.kind === 'form_field' ||
      n.kind === 'office_sheet' ||
      n.kind === 'office_slide' ||
      n.kind === 'office_section' ||
      n.kind === 'physics_force' ||
      n.kind === 'physics_body' ||
      n.kind === 'math_op'
    )
      return 1;
    if (
      n.kind === 'math_const' ||
      n.kind === 'mesh_vertex_3d' ||
      n.kind === 'shader_op_3d' ||
      n.kind === 'audio_osc' ||
      n.kind === 'video_pixel_op' ||
      n.kind === 'ribbon_command' ||
      n.kind === 'office_cell' ||
      n.kind === 'office_run' ||
      n.kind === 'form_rule' ||
      n.kind === 'schema_field' ||
      n.kind === 'schema_relation' ||
      n.kind === 'schema_index' ||
      n.kind === 'data_seed' ||
      n.kind === 'fsm_state_atom' ||
      n.kind === 'query_op_atom' ||
      n.kind === 'style_prop_atom' ||
      n.kind === 'ui_event_atom' ||
      n.kind === 'chart_series_atom' ||
      n.kind === 'lean_axiom_atom' ||
      n.kind === 'audio_sample_atom' ||
      n.kind === 'video_frame_atom' ||
      n.kind === 'dcs_tag_atom' ||
      n.kind === 'dcs_signal_atom' ||
      n.kind === 'dcs_interlock_atom' ||
      n.kind === 'dcs_alarm_atom' ||
      n.kind === 'dcs_mimic_atom' ||
      n.kind === 'shader_uniform_atom' ||
      n.kind === 'shader_expr_atom' ||
      n.kind === 'shader_vertex_attr_atom' ||
      n.kind === 'shader_buffer_atom' ||
      n.kind === 'shader_workgroup_atom'
    )
      return 0;
    if (
      n.kind === 'dcs_pid_controller' ||
      n.kind === 'dcs_process_plant' ||
      n.kind === 'dcs_mimic_screen' ||
      n.kind === 'shader_vertex_stage' ||
      n.kind === 'shader_fragment_stage' ||
      n.kind === 'shader_compute_stage'
    )
      return 1;
    if (n.kind === 'dcs_control_loop' || n.kind === 'dcs_historian' || n.kind === 'shader_pipeline' || n.kind === 'ui_shader_effect') return 2;
    if (n.kind === 'data_schema') return 1;
    if (n.kind === 'custom_datasource' || n.kind === 'data_migration') return 2;
    if (n.category === 'design' || n.kind === 'datasource') return 0;
    if (n.kind === 'domain_field' || n.kind === 'db_column' || n.kind === 'service_method' || n.kind === 'mock_stub') return 0;
    if (n.kind === 'domain_entity' || n.kind === 'service_contract') return 0;
    if (n.kind === 'db_mapping' || n.kind === 'service_class' || n.kind === 'mock_service' || n.kind === 'di_module') return 1;
    if (n.kind === 'di_binding' || n.kind === 'di_container') return 2;
    if (n.kind === 'data_query') return 1;
    if (n.kind === 'state' || n.kind === 'collection' || n.kind === 'action' || n.kind === 'module_ref') return 0;
    if (n.category === 'viewmodel') return 1;
    if (n.kind === 'app_preview' || n.kind === 'template_preview') return 4;
    if (CONTAINER_VIEW_KINDS.has(n.kind)) return 2;
    if (n.category === 'view') return 3;
    return 1;
  };

  const rank = new Map<string, number>();
  active.forEach((n) => rank.set(n.id, minLayerFor(n)));

  // Relax ranks (bounded iterations for cycle safety)
  for (let pass = 0; pass < active.length + 2; pass++) {
    let changed = false;
    for (const n of active) {
      const r = rank.get(n.id)!;
      for (const nextId of outEdges.get(n.id) ?? []) {
        const curNext = rank.get(nextId)!;
        if (curNext <= r && r < 6) {
          rank.set(nextId, r + 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  const layers = new Map<number, GraphNode[]>();
  for (const n of active) {
    const r = rank.get(n.id) ?? 0;
    const arr = layers.get(r) ?? [];
    arr.push(n);
    layers.set(r, arr);
  }

  const sortedRanks = [...layers.keys()].sort((a, b) => a - b);

  // 3 Barycenter crossing-minimization sweeps (forward + backward)
  const posIndex = new Map<string, number>();
  const syncPositions = () => {
    sortedRanks.forEach((r) => {
      layers.get(r)!.forEach((n, idx) => posIndex.set(n.id, idx));
    });
  };
  syncPositions();

  for (let sweep = 0; sweep < 3; sweep++) {
    for (const r of sortedRanks) {
      const col = layers.get(r)!;
      col.sort((a, b) => {
        const aIns = inEdges.get(a.id) ?? [];
        const bIns = inEdges.get(b.id) ?? [];
        const aAvg = aIns.length ? aIns.reduce((s, id) => s + (posIndex.get(id) ?? 0), 0) / aIns.length : posIndex.get(a.id) ?? 0;
        const bAvg = bIns.length ? bIns.reduce((s, id) => s + (posIndex.get(id) ?? 0), 0) / bIns.length : posIndex.get(b.id) ?? 0;
        return aAvg - bAvg;
      });
      col.forEach((n, idx) => posIndex.set(n.id, idx));
    }
    for (const r of [...sortedRanks].reverse()) {
      const col = layers.get(r)!;
      col.sort((a, b) => {
        const aOuts = outEdges.get(a.id) ?? [];
        const bOuts = outEdges.get(b.id) ?? [];
        const aAvg = aOuts.length ? aOuts.reduce((s, id) => s + (posIndex.get(id) ?? 0), 0) / aOuts.length : posIndex.get(a.id) ?? 0;
        const bAvg = bOuts.length ? bOuts.reduce((s, id) => s + (posIndex.get(id) ?? 0), 0) / bOuts.length : posIndex.get(b.id) ?? 0;
        return aAvg - bAvg;
      });
      col.forEach((n, idx) => posIndex.set(n.id, idx));
    }
  }

  // Size-aware column & row placement so resized nodes & large app previews never overlap
  const colGap = 82;
  const rowGap = 34;
  let cursorX = 40;
  sortedRanks.forEach((r) => {
    const col = layers.get(r)!;
    let maxColW = DEFAULT_NODE_WIDTH;
    let cursorY = 48;
    col.forEach((n) => {
      const sz = getEffectiveNodeSize(n);
      n.x = Math.round(cursorX);
      n.y = Math.round(cursorY);
      if (sz.width > maxColW) maxColW = sz.width;
      cursorY += sz.height + rowGap;
    });
    cursorX += maxColW + colGap;
  });
}

/** 2. Architectural Swimlanes Layout: Design/Resources -> State/Actions -> Logic/ProofRules -> Containers -> Leaf Views */
function layoutHierarchicalSwimlanes(nodes: GraphNode[]): void {
  const cols: GraphNode[][] = [
    [
      ...getNodesByKind(nodes, 'lean_type'),
      ...getNodesByKind(nodes, 'lean_tactic'),
      ...getNodesByKind(nodes, 'lean_def'),
      ...getNodesByKind(nodes, 'lean_theorem')
    ],
    [
      ...getNodesByKind(nodes, 'style'),
      ...getNodesByKind(nodes, 'resource'),
      ...getNodesByKind(nodes, 'control_template'),
      ...getNodesByKind(nodes, 'datasource')
    ],
    [
      ...getNodesByKind(nodes, 'state'),
      ...getNodesByKind(nodes, 'collection'),
      ...getNodesByKind(nodes, 'data_query'),
      ...getNodesByKind(nodes, 'action'),
      ...getNodesByKind(nodes, 'state_machine'),
      ...getNodesByKind(nodes, 'module_ref')
    ],
    [
      ...getNodesByKind(nodes, 'computed'),
      ...getNodesByKind(nodes, 'predicate'),
      ...getNodesByKind(nodes, 'validator'),
      ...getNodesByKind(nodes, 'invariant'),
      ...getNodesByKind(nodes, 'proof_rule'),
      ...getNodesByKind(nodes, 'effect'),
      ...getNodesByKind(nodes, 'subprogram')
    ],
    [
      ...getNodesByKind(nodes, 'tpl_prop'),
      ...getNodesByKind(nodes, 'tpl_resource')
    ],
    [
      ...getNodesByKind(nodes, 'tpl_part'),
      ...getNodesByKind(nodes, 'tpl_trigger')
    ],
    [
      ...getNodesByKind(nodes, 'tpl_root')
    ],
    nodes.filter((n) => n.category === 'view' && CONTAINER_VIEW_KINDS.has(n.kind)),
    nodes.filter((n) => n.category === 'view' && !CONTAINER_VIEW_KINDS.has(n.kind)),
    [
      ...getNodesByKind(nodes, 'app_preview'),
      ...getNodesByKind(nodes, 'template_preview')
    ]
  ].filter((c) => c.length > 0);

  let colX = 40;
  cols.forEach((col) => {
    const perCol = Math.max(6, Math.ceil(Math.sqrt(col.length * 2.2)));
    const subColsCount = Math.max(1, Math.ceil(col.length / perCol));
    let subCursorX = colX;
    for (let sc = 0; sc < subColsCount; sc++) {
      const slice = col.slice(sc * perCol, (sc + 1) * perCol);
      let cursorY = 50;
      let maxW = DEFAULT_NODE_WIDTH;
      slice.forEach((n) => {
        const sz = getEffectiveNodeSize(n);
        n.x = Math.round(subCursorX);
        n.y = Math.round(cursorY);
        if (sz.width > maxW) maxW = sz.width;
        cursorY += sz.height + 34;
      });
      subCursorX += maxW + 66;
    }
    colX = subCursorX + 24;
  });
}

/** 3. Tidy View-Tree + Side-Car ViewModel Layout */
function layoutViewTree(nodes: GraphNode[], edges: GraphEdge[]): void {
  const graph = { nodes, edges };
  const roots = getRootViews(graph);
  const placed = new Set<string>();
  let nextLeafY = 50;

  const placeSubtree = (node: GraphNode, depth: number): number => {
    if (placed.has(node.id)) return node.y;
    placed.add(node.id);
    const sz = getEffectiveNodeSize(node);
    const children = getViewChildren(graph, node.id);
    node.x = 580 + depth * 268;
    if (!children.length) {
      node.y = nextLeafY;
      nextLeafY += sz.height + 34;
      return node.y;
    }
    const childYs = children.map((ch) => placeSubtree(ch, depth + 1));
    node.y = Math.round((Math.min(...childYs) + Math.max(...childYs)) / 2);
    return node.y;
  };

  roots.forEach((r) => placeSubtree(r, 0));

  // Place ViewModel & Design nodes neatly on the left side-car columns aligned with their targets
  const leftNodes = nodes.filter((n) => !placed.has(n.id) && n.kind !== 'group');
  const col0 = leftNodes.filter(
    (n) =>
      n.category === 'design' ||
      n.kind === 'datasource' ||
      n.kind === 'state' ||
      n.kind === 'collection' ||
      n.kind === 'action'
  );
  const col0Set = new Set(col0.map((n) => n.id));
  const col1 = leftNodes.filter((n) => !col0Set.has(n.id));

  let y0 = 50;
  let maxW0 = DEFAULT_NODE_WIDTH;
  col0.forEach((n) => {
    const sz = getEffectiveNodeSize(n);
    n.x = 40;
    n.y = Math.round(y0);
    if (sz.width > maxW0) maxW0 = sz.width;
    y0 += sz.height + 30;
  });
  let y1 = 50;
  const col1X = Math.round(40 + maxW0 + 66);
  col1.forEach((n) => {
    const sz = getEffectiveNodeSize(n);
    n.x = col1X;
    n.y = Math.round(y1);
    y1 += sz.height + 30;
  });
}

/** 4. Compact Collision-Free Clustered Grid (size-aware for heterogeneous cards & live previews) */
function layoutCompactGrid(nodes: GraphNode[]): void {
  const active = nodes.filter((n) => n.kind !== 'group');
  if (!active.length) return;
  const cols = Math.max(3, Math.ceil(Math.sqrt(active.length * 1.25)));
  const rows = Math.ceil(active.length / cols);
  const colWidths = Array.from({ length: cols }, () => DEFAULT_NODE_WIDTH);
  const rowHeights = Array.from({ length: rows }, () => DEFAULT_NODE_HEIGHT);

  active.forEach((n, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const sz = getEffectiveNodeSize(n);
    if (sz.width > colWidths[col]) colWidths[col] = sz.width;
    if (sz.height > rowHeights[row]) rowHeights[row] = sz.height;
  });

  const colXs: number[] = [];
  let cx = 40;
  for (let c = 0; c < cols; c++) {
    colXs.push(cx);
    cx += colWidths[c] + 52;
  }
  const rowYs: number[] = [];
  let cy = 50;
  for (let r = 0; r < rows; r++) {
    rowYs.push(cy);
    cy += rowHeights[r] + 40;
  }

  active.forEach((n, idx) => {
    n.x = Math.round(colXs[idx % cols]);
    n.y = Math.round(rowYs[Math.floor(idx / cols)]);
  });
}

/** 5. Auto-Organized Architectural Groups: clusters nodes into swimlanes & wraps them with labeled Group frames */
function layoutAutoGroupedSwimlanes(nodes: GraphNode[]): void {
  // Replace existing group frames cleanly so Auto-Grouped never stacks duplicate frames behind the new ones
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i].kind === 'group') {
      nodes.splice(i, 1);
    }
  }
  layoutHierarchicalSwimlanes(nodes);

  const buckets: Array<{ id: string; name: string; color: string; members: GraphNode[] }> = [
    {
      id: 'grp_auto_lean',
      name: 'Lean 4 Types, Defs & Proofs',
      color: '#6366f1',
      members: nodes.filter((n) => n.category === 'lean')
    },
    {
      id: 'grp_auto_data',
      name: 'Data Sources & Queries',
      color: '#0ea5e9',
      members: nodes.filter((n) => n.category === 'data')
    },
    {
      id: 'grp_auto_design',
      name: 'Design System, Resources & Templates',
      color: '#e879f9',
      members: nodes.filter((n) => n.category === 'design')
    },
    {
      id: 'grp_auto_vm',
      name: 'ViewModel, Logic & Proofs',
      color: '#10b981',
      members: nodes.filter((n) => n.category === 'viewmodel')
    },
    {
      id: 'grp_auto_tpl_inputs',
      name: 'Template Props & Resources',
      color: '#3b82f6',
      members: nodes.filter((n) => n.kind === 'tpl_prop' || n.kind === 'tpl_resource')
    },
    {
      id: 'grp_auto_tpl_parts',
      name: 'Visual Parts & State Triggers',
      color: '#d946ef',
      members: nodes.filter((n) => n.kind === 'tpl_part' || n.kind === 'tpl_trigger')
    },
    {
      id: 'grp_auto_tpl_root',
      name: 'Control Template Root',
      color: '#10b981',
      members: nodes.filter((n) => n.kind === 'tpl_root')
    },
    {
      id: 'grp_auto_view',
      name: 'Verified View Hierarchy',
      color: '#06b6d4',
      members: nodes.filter((n) => n.category === 'view')
    },
    {
      id: 'grp_auto_previews',
      name: 'Live Canvas Previews',
      color: '#0ea5e9',
      members: nodes.filter((n) => n.kind === 'app_preview' || n.kind === 'template_preview')
    }
  ];

  // Shift groups apart slightly so their padded frames never overlap
  let cursorX = 36;
  for (const b of buckets) {
    if (!b.members.length) continue;
    const minX = Math.min(...b.members.map((m) => m.x));
    const maxX = Math.max(...b.members.map((m) => m.x + getEffectiveNodeSize(m).width));
    const shiftX = cursorX + 28 - minX;
    b.members.forEach((m) => {
      m.x = Math.round(m.x + shiftX);
    });
    const grp = createGroupForSelection(
      nodes,
      new Set(b.members.map((m) => m.id)),
      b.name,
      b.color
    );
    if (grp) {
      grp.id = b.id;
      nodes.push(grp);
      cursorX = grp.x + grp.width + 36;
    } else {
      cursorX += maxX - minX + 90;
    }
  }
}

export function applyLayoutMode(
  nodes: GraphNode[],
  edges: GraphEdge[],
  mode: LayoutMode = 'layered',
  opts: { autoSizeNodes?: boolean; density?: AutoSizeDensity } = {}
): void {
  if (opts.autoSizeNodes) {
    applyAutoSizeToNodes(nodes, null, { density: opts.density ?? 'comfortable', resolveOverlaps: false });
  }

  if (mode === 'grouped') {
    layoutAutoGroupedSwimlanes(nodes);
    return;
  }

  // Capture group membership BEFORE moving nodes so groups can cleanly re-wrap them afterward!
  const groups = nodes.filter((n): n is GroupNode => n.kind === 'group');
  const groupMembers = new Map<string, GraphNode[]>();
  groups.forEach((g) => groupMembers.set(g.id, getNodesInsideGroup(nodes, g)));

  switch (mode) {
    case 'hierarchical':
      layoutHierarchicalSwimlanes(nodes);
      break;
    case 'tree':
      layoutViewTree(nodes, edges);
      break;
    case 'grid':
      layoutCompactGrid(nodes);
      break;
    case 'layered':
    default:
      layoutLayeredSugiyama(nodes, edges);
      break;
  }

  // Re-wrap each Group around its original member nodes using exact effective sizes
  for (const grp of groups) {
    const members = groupMembers.get(grp.id) ?? [];
    if (!members.length) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of members) {
      const sz = getEffectiveNodeSize(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + sz.width);
      maxY = Math.max(maxY, n.y + sz.height);
    }
    grp.x = Math.round(minX - 32);
    grp.y = Math.round(minY - 48);
    grp.width = Math.max(268, Math.round(maxX - minX + 64));
    grp.height = Math.max(188, Math.round(maxY - minY + 84));
  }
}

/** Backwards-compatible default auto-layout entry point. */
export function applyAutoLayout(nodes: GraphNode[], edges: GraphEdge[] = []): void {
  applyLayoutMode(nodes, edges, edges.length > 0 ? 'layered' : 'hierarchical');
}
