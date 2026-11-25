import type { GraphEdge, GraphNode, TemplateDefinition } from '../types.js';
import { cloneGraph, uid } from '../utils.js';

export const COMPONENT_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'tpl_bounded_counter',
    name: 'Bounded Counter Block',
    category: 'ViewModel',
    description: 'Nat state, upper bound, Increment action, invariant, badge & button',
    nodes: [
      { id: 't_grp', category: 'organization', kind: 'group', name: 'Bounded Counter', x: 0, y: 0, width: 580, height: 340, color: '#3b82f6' },
      { id: 't_st', category: 'viewmodel', kind: 'state', name: 'steps', leanType: 'Nat', initValue: '0', x: 25, y: 45 },
      { id: 't_act', category: 'viewmodel', kind: 'action', name: 'StepUp', expr: 'steps = Math.min(10, steps + 1)', x: 25, y: 185 },
      { id: 't_inv', category: 'viewmodel', kind: 'invariant', name: 'stepsBounded', expr: 'steps <= 10', x: 305, y: 45 },
      { id: 't_btn', category: 'view', kind: 'button', name: 'StepButton', label: '+ Step', variant: 'primary', x: 305, y: 185 }
    ],
    edges: [
      { id: 'te1', fromNode: 't_st', fromPort: 'val', toNode: 't_inv', toPort: 'check' },
      { id: 'te2', fromNode: 't_act', fromPort: 'effect', toNode: 't_st', toPort: 'mutate' },
      { id: 'te3', fromNode: 't_btn', fromPort: 'onClick', toNode: 't_act', toPort: 'trigger' }
    ]
  },
  {
    id: 'tpl_collection_list',
    name: 'Collection + List + Add Action',
    category: 'Data & Lists',
    description: 'Typed collection, draft input, push action, count computed & bound list view',
    nodes: [
      { id: 't_grp', category: 'organization', kind: 'group', name: 'List Module', x: 0, y: 0, width: 840, height: 360, color: '#0ea5e9' },
      {
        id: 't_col',
        category: 'viewmodel',
        kind: 'collection',
        name: 'notes',
        itemName: 'NoteItem',
        schema: [{ name: 'text', type: 'String' }],
        initialRows: [{ text: 'First verified note' }],
        x: 25,
        y: 45
      },
      { id: 't_draft', category: 'viewmodel', kind: 'state', name: 'draftNote', leanType: 'String', initValue: '', x: 25, y: 210 },
      { id: 't_act', category: 'viewmodel', kind: 'action', name: 'AddNote', expr: 'notes = push(notes, draftNote); draftNote = ""', x: 305, y: 180 },
      { id: 't_in', category: 'view', kind: 'input', name: 'NoteInput', inputType: 'text', label: 'New Note', placeholder: 'Type note...', x: 580, y: 45 },
      { id: 't_list', category: 'view', kind: 'list', name: 'NoteList', itemTemplate: '{text}', emptyText: 'No notes yet.', ordered: false, showRemoveButton: true, x: 580, y: 185 }
    ],
    edges: [
      { id: 'te1', fromNode: 't_act', fromPort: 'effect', toNode: 't_col', toPort: 'mutate' },
      { id: 'te2', fromNode: 't_act', fromPort: 'effect', toNode: 't_draft', toPort: 'mutate' },
      { id: 'te3', fromNode: 't_draft', fromPort: 'val', toNode: 't_in', toPort: 'value' },
      { id: 'te4', fromNode: 't_col', fromPort: 'items', toNode: 't_list', toPort: 'items' }
    ]
  },
  {
    id: 'tpl_data_table',
    name: 'Sortable Data Table',
    category: 'Data & Lists',
    description: 'Collection with numeric sum computed and sortable, striped table view',
    nodes: [
      {
        id: 't_col',
        category: 'viewmodel',
        kind: 'collection',
        name: 'records',
        itemName: 'DataRow',
        schema: [
          { name: 'label', type: 'String' },
          { name: 'amount', type: 'Nat' }
        ],
        initialRows: [
          { label: 'Alpha', amount: 12 },
          { label: 'Beta', amount: 28 }
        ],
        x: 0,
        y: 0
      },
      { id: 't_sum', category: 'viewmodel', kind: 'computed', name: 'totalAmount', leanType: 'Nat', expr: 'records.sum(amount)', x: 285, y: 0 },
      {
        id: 't_tbl',
        category: 'view',
        kind: 'table',
        name: 'RecordsTable',
        columns: [
          { key: 'label', header: 'Label', align: 'left' },
          { key: 'amount', header: 'Amount', align: 'right' }
        ],
        striped: true,
        sortable: true,
        emptyText: 'No rows.',
        showRemoveButton: true,
        x: 565,
        y: 0
      }
    ],
    edges: [
      { id: 'te1', fromNode: 't_col', fromPort: 'items', toNode: 't_sum', toPort: 'in' },
      { id: 'te2', fromNode: 't_col', fromPort: 'items', toNode: 't_tbl', toPort: 'rows' }
    ]
  },
  {
    id: 'tpl_guarded_form',
    name: 'Predicate-Guarded Field',
    category: 'Forms & Controls',
    description: 'String state, reusable length predicate, conditional warning alert & guarded submit',
    nodes: [
      { id: 't_st', category: 'viewmodel', kind: 'state', name: 'email', leanType: 'String', initValue: '', x: 0, y: 0 },
      { id: 't_pred', category: 'viewmodel', kind: 'predicate', name: 'emailValid', expr: 'email.length >= 5', x: 280, y: 0 },
      { id: 't_inv_p', category: 'viewmodel', kind: 'predicate', name: 'emailInvalid', expr: '!(email.length >= 5)', x: 280, y: 140 },
      { id: 't_in', category: 'view', kind: 'input', name: 'EmailInput', inputType: 'email', label: 'Email', placeholder: 'you@example.com', x: 560, y: 0 },
      { id: 't_alert', category: 'view', kind: 'alert', name: 'EmailAlert', title: 'Invalid Email', staticText: 'Enter at least 5 characters.', variant: 'warning', x: 560, y: 140 }
    ],
    edges: [
      { id: 'te1', fromNode: 't_st', fromPort: 'val', toNode: 't_pred', toPort: 'in' },
      { id: 'te2', fromNode: 't_st', fromPort: 'val', toNode: 't_inv_p', toPort: 'in' },
      { id: 'te3', fromNode: 't_st', fromPort: 'val', toNode: 't_in', toPort: 'value' },
      { id: 'te4', fromNode: 't_inv_p', fromPort: 'out', toNode: 't_alert', toPort: 'visible' }
    ]
  },
  {
    id: 'tpl_toggle_conditional',
    name: 'Toggle + Conditional Gate',
    category: 'Forms & Controls',
    description: 'Boolean toggle switch wired to a Conditional container and Alert banner',
    nodes: [
      { id: 't_st', category: 'viewmodel', kind: 'state', name: 'featureOn', leanType: 'Bool', initValue: 'true', x: 0, y: 0 },
      { id: 't_tog', category: 'view', kind: 'toggle', name: 'FeatureToggle', label: 'Enable Details', x: 280, y: 0 },
      { id: 't_cond', category: 'view', kind: 'conditional', name: 'DetailsGate', invert: false, x: 280, y: 140 },
      { id: 't_alert', category: 'view', kind: 'alert', name: 'DetailsBanner', title: 'Active', staticText: 'Conditional view is currently visible.', variant: 'success', x: 560, y: 140 }
    ],
    edges: [
      { id: 'te1', fromNode: 't_st', fromPort: 'val', toNode: 't_tog', toPort: 'checked' },
      { id: 'te2', fromNode: 't_st', fromPort: 'val', toNode: 't_cond', toPort: 'when' },
      { id: 'te3', fromNode: 't_cond', fromPort: 'children', toNode: 't_alert', toPort: 'parent' }
    ]
  },
  {
    id: 'tpl_subprogram',
    name: 'Reusable Sub-Program Module',
    category: 'Architecture',
    description: 'Self-contained verified Sub-Program node with double-click drill-down',
    nodes: [
      {
        id: 't_sub',
        category: 'viewmodel',
        kind: 'subprogram',
        name: 'MiniModule',
        description: 'Nested verified sub-program (double-click to edit)',
        subGraph: {
          title: 'MiniModule',
          nodes: [
            { id: 'sm_st', category: 'viewmodel', kind: 'state', name: 'hits', leanType: 'Nat', initValue: '0', x: 40, y: 60 },
            { id: 'sm_act', category: 'viewmodel', kind: 'action', name: 'Hit', expr: 'hits = hits + 1', x: 40, y: 210 },
            { id: 'sm_inv', category: 'viewmodel', kind: 'invariant', name: 'hitsNonNeg', expr: 'hits >= 0', x: 325, y: 60 },
            { id: 'sm_card', category: 'view', kind: 'container', name: 'ModuleCard', tag: 'section', layout: 'row', styleVariant: 'bordered', x: 600, y: 110 },
            { id: 'sm_txt', category: 'view', kind: 'text', name: 'HitsText', tag: 'badge', staticText: '0', prefixText: 'Hits: ', suffixText: '', x: 880, y: 50 },
            { id: 'sm_btn', category: 'view', kind: 'button', name: 'HitBtn', label: '+1 Hit', variant: 'primary', x: 880, y: 190 }
          ],
          edges: [
            { id: 'sme1', fromNode: 'sm_st', fromPort: 'val', toNode: 'sm_inv', toPort: 'check' },
            { id: 'sme2', fromNode: 'sm_act', fromPort: 'effect', toNode: 'sm_st', toPort: 'mutate' },
            { id: 'sme3', fromNode: 'sm_card', fromPort: 'children', toNode: 'sm_txt', toPort: 'parent' },
            { id: 'sme4', fromNode: 'sm_card', fromPort: 'children', toNode: 'sm_btn', toPort: 'parent' },
            { id: 'sme5', fromNode: 'sm_st', fromPort: 'val', toNode: 'sm_txt', toPort: 'text' },
            { id: 'sme6', fromNode: 'sm_btn', fromPort: 'onClick', toNode: 'sm_act', toPort: 'trigger' }
          ]
        },
        x: 0,
        y: 0
      }
    ],
    edges: []
  },
  {
    id: 'tpl_lean_proof_pair',
    name: 'Lean 4 Function + Proof Pair',
    category: 'Lean 4 Proofs',
    description: 'Verified Lean 4 pure function (`lean_def`) callable from app expressions plus a Lean 4 theorem (`lean_theorem`) proving its bound',
    nodes: [
      {
        id: 't_ldef',
        category: 'lean',
        kind: 'lean_def',
        name: 'clampScore',
        declKind: 'def',
        params: '(x : Nat) (cap : Nat)',
        returnType: 'Nat',
        body: 'if x ≤ cap then x else cap',
        attributes: '',
        terminationBy: '',
        docComment: 'Clamps x at cap (callable from App expressions & Lean proofs)',
        x: 0,
        y: 0
      },
      {
        id: 't_lthm',
        category: 'lean',
        kind: 'lean_theorem',
        name: 'clampScore_le_cap',
        declKind: 'theorem',
        params: '(x cap : Nat)',
        statement: 'clampScore x cap ≤ cap',
        proofMode: 'tactic',
        tactics: 'unfold clampScore\nsplit <;> omega',
        description: 'Proves clampScore never exceeds cap',
        x: 310,
        y: 0
      }
    ],
    edges: [{ id: 'te1', fromNode: 't_ldef', fromPort: 'decl', toNode: 't_lthm', toPort: 'uses' }]
  },
  {
    id: 'tpl_templated_control_kit',
    name: 'Resource + Templated Control Kit',
    category: 'Design & Templates',
    description: 'Typed Resource Dictionary wired to a reusable ControlTemplate with ContentPresenter and a TemplatedControl instance',
    nodes: [
      {
        id: 't_res',
        category: 'design',
        kind: 'resource',
        name: 'ThemeResources',
        locales: ['en'],
        entries: [{ key: 'card.badge', kind: 'string', values: { en: 'VERIFIED' } }],
        tokens: [
          { key: 'surface.bg', kind: 'color', value: '#ffffff', darkValue: '#1e293b' },
          { key: 'surface.fg', kind: 'color', value: '#0f172a', darkValue: '#f8fafc' },
          { key: 'accent.primary', kind: 'color', value: '#4f46e5', darkValue: '#818cf8' },
          { key: 'radius.card', kind: 'radius', value: '12px' }
        ],
        x: 0,
        y: 0
      },
      {
        id: 't_ctpl',
        category: 'design',
        kind: 'control_template',
        name: 'InfoTileTemplate',
        templateName: 'InfoTile',
        targetKind: 'card',
        props: [
          { name: 'title', propType: 'String', defaultValue: 'Metric' },
          { name: 'value', propType: 'String', defaultValue: '100%' }
        ],
        parts: [
          { id: 'tp_title', kind: 'text', text: '{tpl:title}', fg: '{res:surface.fg}', fontSize: '12px' },
          { id: 'tp_val', kind: 'text', text: '{tpl:value}', fg: '{res:accent.primary}', fontSize: '20px' },
          { id: 'tp_cp', kind: 'content_presenter', padding: '6px 0 0 0' }
        ],
        stateTriggers: [{ state: 'hover', border: '{res:accent.primary}' }],
        x: 310,
        y: 0
      },
      {
        id: 't_tctrl',
        category: 'view',
        kind: 'templated_control',
        name: 'UptimeTile',
        templateName: 'InfoTile',
        propValues: { title: 'System Uptime', value: '99.98%' },
        ariaLabel: 'System Uptime metric tile',
        x: 620,
        y: 0
      }
    ],
    edges: [
      { id: 'te1', fromNode: 't_res', fromPort: 'res', toNode: 't_ctpl', toPort: 'res' },
      { id: 'te2', fromNode: 't_ctpl', fromPort: 'template', toNode: 't_tctrl', toPort: 'template' }
    ]
  }
];

function uniqueName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  let idx = 2;
  while (taken.has(`${base}${idx}`)) idx++;
  const chosen = `${base}${idx}`;
  taken.add(chosen);
  return chosen;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function instantiateTemplate(
  template: TemplateDefinition,
  anchorX: number,
  anchorY: number,
  existingNodes: GraphNode[]
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const takenNames = new Set(existingNodes.map((n) => n.name));
  const idMap = new Map<string, string>();
  const renameMap = new Map<string, string>();

  const nodes: GraphNode[] = template.nodes.map((orig) => {
    const cloned = cloneGraph(orig);
    const newId = uid(cloned.kind.slice(0, 3));
    idMap.set(orig.id, newId);
    cloned.id = newId;
    cloned.x = Math.round(orig.x + anchorX);
    cloned.y = Math.round(orig.y + anchorY);
    if (cloned.kind !== 'group') {
      const nextName = uniqueName(cloned.name, takenNames);
      if (nextName !== cloned.name) {
        renameMap.set(cloned.name, nextName);
        cloned.name = nextName;
      }
    }
    return cloned;
  });

  if (renameMap.size > 0) {
    for (const node of nodes) {
      if ('expr' in node && typeof node.expr === 'string') {
        let expr = node.expr;
        for (const [oldName, newName] of renameMap.entries()) {
          expr = expr.replace(new RegExp(`\\b${escapeRegExp(oldName)}\\b`, 'g'), newName);
        }
        node.expr = expr;
      }
    }
  }

  const edges: GraphEdge[] = template.edges
    .filter((e) => idMap.has(e.fromNode) && idMap.has(e.toNode))
    .map((e) => ({
      id: uid('e'),
      fromNode: idMap.get(e.fromNode)!,
      fromPort: e.fromPort,
      toNode: idMap.get(e.toNode)!,
      toPort: e.toPort
    }));

  return { nodes, edges };
}

/** Capture selected canvas nodes (or the whole graph if none selected) into a normalized, reusable TemplateDefinition. */
export function createTemplateFromSelection(opts: {
  name: string;
  category: TemplateDefinition['category'];
  description: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeIds?: Set<string>;
  existingId?: string;
}): TemplateDefinition {
  const chosenSet =
    opts.selectedNodeIds && opts.selectedNodeIds.size > 0
      ? opts.selectedNodeIds
      : new Set(opts.nodes.map((n) => n.id));

  const pickedNodes = opts.nodes.filter((n) => chosenSet.has(n.id)).map((n) => cloneGraph(n));
  const minX = pickedNodes.length ? Math.min(...pickedNodes.map((n) => n.x)) : 0;
  const minY = pickedNodes.length ? Math.min(...pickedNodes.map((n) => n.y)) : 0;
  pickedNodes.forEach((n) => {
    n.x = Math.round(n.x - minX);
    n.y = Math.round(n.y - minY);
  });

  const pickedIds = new Set(pickedNodes.map((n) => n.id));
  const pickedEdges = opts.edges
    .filter((e) => pickedIds.has(e.fromNode) && pickedIds.has(e.toNode))
    .map((e) => cloneGraph(e));

  return {
    id: opts.existingId || uid('custom_tpl'),
    name: opts.name.trim() || 'Custom Template',
    category: opts.category || 'Architecture',
    description: opts.description.trim() || `Custom visual template (${pickedNodes.length} nodes, ${pickedEdges.length} wires)`,
    nodes: pickedNodes,
    edges: pickedEdges
  };
}
