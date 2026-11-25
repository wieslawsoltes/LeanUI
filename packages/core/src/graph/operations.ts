import type {
  GraphEdge,
  GraphNode,
  GroupNode,
  NodeKind,
  RerouteNode,
  SpecGraph,
  SubProgramNode
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';

export const NODE_CARD_WIDTH = 224;
export const NODE_CARD_HEIGHT = 128;

export interface GraphClipboard {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type AlignmentKind = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function createDefaultNode(kind: NodeKind, count: number, x: number, y: number): GraphNode {
  const id = uid(kind.slice(0, 3));
  switch (kind) {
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
        name: `Strings${count}`,
        locales: ['en', 'es'],
        entries: [
          { key: 'title', kind: 'string', values: { en: 'Verified Title', es: 'Título Verificado' } },
          { key: 'cta', kind: 'string', values: { en: 'Continue', es: 'Continuar' } }
        ],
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
    cloned.x = Math.max(0, Math.round(cloned.x + offsetX));
    cloned.y = Math.max(0, Math.round(cloned.y + offsetY));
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
    const cx = n.x + NODE_CARD_WIDTH / 2;
    const cy = n.y + NODE_CARD_HEIGHT / 2;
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
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + NODE_CARD_WIDTH);
    maxY = Math.max(maxY, n.y + NODE_CARD_HEIGHT);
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
    x: Math.max(0, Math.round(minX - padX)),
    y: Math.max(0, Math.round(minY - padTop)),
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
    x: Math.max(20, Math.round(minX)),
    y: Math.max(20, Math.round(minY))
  };

  const remainingNodes = graph.nodes.filter((n) => !targetIdSet.has(n.id));
  const remainingEdges = graph.edges.filter((e) => !targetIdSet.has(e.fromNode) && !targetIdSet.has(e.toNode));
  return { subProgram, remainingNodes, remainingEdges };
}

export function alignNodes(nodes: GraphNode[], selectedIds: Set<string>, alignment: AlignmentKind): void {
  const targets = nodes.filter((n) => selectedIds.has(n.id) && n.kind !== 'group');
  if (targets.length < 2) return;

  const xs = targets.map((n) => n.x);
  const ys = targets.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  targets.forEach((n) => {
    switch (alignment) {
      case 'left':
        n.x = minX;
        break;
      case 'center':
        n.x = Math.round((minX + maxX) / 2);
        break;
      case 'right':
        n.x = maxX;
        break;
      case 'top':
        n.y = minY;
        break;
      case 'middle':
        n.y = Math.round((minY + maxY) / 2);
        break;
      case 'bottom':
        n.y = maxY;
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
    const first = targets[0].x;
    const last = targets[targets.length - 1].x;
    const step = (last - first) / (targets.length - 1);
    targets.forEach((n, idx) => {
      n.x = Math.round(first + step * idx);
    });
  } else {
    targets.sort((a, b) => a.y - b.y);
    const first = targets[0].y;
    const last = targets[targets.length - 1].y;
    const step = (last - first) / (targets.length - 1);
    targets.forEach((n, idx) => {
      n.y = Math.round(first + step * idx);
    });
  }
}

export function snapCoord(value: number, gridSize = 20): number {
  return Math.max(0, Math.round(value / gridSize) * gridSize);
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
  const count = graph.nodes.filter((n) => n.kind === 'reroute').length + 1;
  const reroute: RerouteNode = {
    id: uid('rer'),
    category: 'organization',
    kind: 'reroute',
    name: `Dot${count}`,
    portType: 'AnyValue',
    x: Math.max(10, Math.round(x - 16)),
    y: Math.max(10, Math.round(y - 16))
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
