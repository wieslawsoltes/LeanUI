import type { GraphEdge, GraphNode, GroupNode, LayoutMode } from '../types.js';
import { NODE_CARD_HEIGHT, NODE_CARD_WIDTH, createGroupForSelection, getNodesInsideGroup } from './operations.js';
import { CONTAINER_VIEW_KINDS, getNodesByKind, getRootViews, getViewChildren } from './queries.js';

/** Resize every Group frame cleanly to wrap all nodes currently inside it. */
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
      const w = n.kind === 'reroute' ? 32 : NODE_CARD_WIDTH;
      const h = n.kind === 'reroute' ? 32 : NODE_CARD_HEIGHT;
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w);
      maxY = Math.max(maxY, n.y + h);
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
    if (n.category === 'design' || n.kind === 'datasource') return 0;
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

  const colSpacing = 324;
  const rowSpacing = 176;
  sortedRanks.forEach((r, colIdx) => {
    const col = layers.get(r)!;
    col.forEach((n, rowIdx) => {
      n.x = 40 + colIdx * colSpacing;
      n.y = 48 + rowIdx * rowSpacing;
    });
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
    let y = 50;
    const perCol = Math.max(6, Math.ceil(Math.sqrt(col.length * 2.2)));
    col.forEach((n, idx) => {
      const subCol = Math.floor(idx / perCol);
      const subRow = idx % perCol;
      n.x = colX + subCol * 296;
      n.y = y + subRow * 172;
    });
    const subColsUsed = Math.max(1, Math.ceil(col.length / perCol));
    colX += subColsUsed * 316 + 32;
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
    const children = getViewChildren(graph, node.id);
    node.x = 640 + depth * 285;
    if (!children.length) {
      node.y = nextLeafY;
      nextLeafY += 155;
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

  col0.forEach((n, i) => {
    n.x = 40;
    n.y = 50 + i * 152;
  });
  col1.forEach((n, i) => {
    n.x = 335;
    n.y = 50 + i * 152;
  });
}

/** 4. Compact Collision-Free Clustered Grid (ideal for 100–500 node graphs) */
function layoutCompactGrid(nodes: GraphNode[]): void {
  const active = nodes.filter((n) => n.kind !== 'group');
  if (!active.length) return;
  const cols = Math.max(3, Math.ceil(Math.sqrt(active.length * 1.25)));
  active.forEach((n, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    n.x = 40 + col * 270;
    n.y = 50 + row * 155;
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
    }
  ];

  // Shift groups apart slightly so their padded frames never overlap
  let cursorX = 36;
  for (const b of buckets) {
    if (!b.members.length) continue;
    const minX = Math.min(...b.members.map((m) => m.x));
    const maxX = Math.max(...b.members.map((m) => m.x + NODE_CARD_WIDTH));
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

export function applyLayoutMode(nodes: GraphNode[], edges: GraphEdge[], mode: LayoutMode = 'layered'): void {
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

  // Re-wrap each Group around its original member nodes
  for (const grp of groups) {
    const members = groupMembers.get(grp.id) ?? [];
    if (!members.length) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of members) {
      const w = n.kind === 'reroute' ? 32 : NODE_CARD_WIDTH;
      const h = n.kind === 'reroute' ? 32 : NODE_CARD_HEIGHT;
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w);
      maxY = Math.max(maxY, n.y + h);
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
