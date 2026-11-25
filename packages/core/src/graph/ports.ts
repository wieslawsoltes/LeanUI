import type { GraphNode, InputType, LeanType, NodePorts, PortDefinition, PortType } from '../types.js';

export function getInputLeanType(inputType: InputType | string): LeanType {
  if (inputType === 'number' || inputType === 'range') return 'Nat';
  if (inputType === 'checkbox') return 'Bool';
  return 'String';
}

const STYLE_IN: PortDefinition = {
  id: 'style',
  label: 'style : Style',
  portType: 'Style',
  accepts: ['Style'],
  color: '#e879f9'
};

const RESOURCE_IN: PortDefinition = {
  id: 'res',
  label: 'res : Resource',
  portType: 'Resource',
  accepts: ['Resource'],
  color: '#2dd4bf'
};

const PARENT_IN: PortDefinition = {
  id: 'parent',
  label: 'parent',
  portType: 'VNode',
  accepts: ['VNode'],
  color: '#06b6d4'
};

const CHILDREN_OUT: PortDefinition = {
  id: 'children',
  label: 'children',
  portType: 'VNode',
  color: '#06b6d4'
};

export function getNodePorts(node: GraphNode): NodePorts {
  switch (node.kind) {
    /* ViewModel Layer */
    case 'state':
      return {
        inputs: [{ id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' }],
        outputs: [{ id: 'val', label: `val : ${node.leanType}`, portType: node.leanType, color: '#3b82f6' }]
      };
    case 'collection':
      return {
        inputs: [{ id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' }],
        outputs: [
          { id: 'items', label: `items : List`, portType: 'List', color: '#0ea5e9' },
          { id: 'count', label: 'count : Nat', portType: 'Nat', color: '#3b82f6' }
        ]
      };
    case 'computed':
      return {
        inputs: [
          {
            id: 'in',
            label: 'in : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#8b5cf6'
          }
        ],
        outputs: [{ id: 'out', label: `out : ${node.leanType}`, portType: node.leanType, color: '#8b5cf6' }]
      };
    case 'predicate':
      return {
        inputs: [
          {
            id: 'in',
            label: 'in : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#ec4899'
          }
        ],
        outputs: [{ id: 'out', label: 'holds : Bool', portType: 'Bool', color: '#ec4899' }]
      };
    case 'action':
      return {
        inputs: [
          { id: 'trigger', label: 'trigger', portType: 'Event', accepts: ['Event'], color: '#f59e0b' },
          { id: 'guard', label: 'guard : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' }
        ],
        outputs: [{ id: 'effect', label: 'effect', portType: 'Effect', color: '#f59e0b' }]
      };
    case 'invariant':
      return {
        inputs: [
          {
            id: 'check',
            label: 'check',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List'],
            color: '#10b981'
          }
        ],
        outputs: []
      };
    case 'proof_rule':
      return {
        inputs: [
          {
            id: 'subject',
            label: 'subject',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'Effect', 'VNode', 'Style', 'Resource'],
            color: '#10b981'
          }
        ],
        outputs: [{ id: 'proved', label: '⊢ Prop', portType: 'Bool', color: '#10b981' }]
      };
    case 'effect':
      return {
        inputs: [{ id: 'run', label: 'run', portType: 'Effect', accepts: ['Effect'], color: '#f97316' }],
        outputs: []
      };
    case 'subprogram':
      return {
        inputs: [
          { id: 'parent', label: 'mount', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          { id: 'trigger', label: 'trigger', portType: 'Event', accepts: ['Event'], color: '#f59e0b' }
        ],
        outputs: [{ id: 'out', label: 'ready : Bool', portType: 'Bool', color: '#a855f7' }]
      };
    case 'module_ref':
      return {
        inputs: [
          { id: 'parent', label: 'mount', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          { id: 'trigger', label: 'dispatch', portType: 'Event', accepts: ['Event'], color: '#f59e0b' }
        ],
        outputs: [
          { id: 'out', label: `${node.importedSymbol || 'export'} : ${node.leanType}`, portType: node.leanType, color: '#a855f7' },
          { id: 'effect', label: 'effect', portType: 'Effect', color: '#f59e0b' }
        ]
      };

    /* Design System & Resource Layer (Formally Verified) */
    case 'style':
      return {
        inputs: [],
        outputs: [{ id: 'style', label: `style : Style`, portType: 'Style', color: '#e879f9' }]
      };
    case 'resource':
      return {
        inputs: [],
        outputs: [{ id: 'res', label: `res : Resource`, portType: 'Resource', color: '#2dd4bf' }]
      };

    /* Data Source & Relational Query Layer (REST, Firebase, MS Access, SQL, Local Files) */
    case 'datasource':
      return {
        inputs: [
          { id: 'refresh', label: 'refresh', portType: 'Event', accepts: ['Event'], color: '#f59e0b' },
          { id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' },
          {
            id: 'param',
            label: 'param : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#0ea5e9'
          }
        ],
        outputs: [
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'count', label: 'count : Nat', portType: 'Nat', color: '#3b82f6' },
          { id: 'loading', label: 'loading : Bool', portType: 'Bool', color: '#ec4899' },
          { id: 'error', label: 'error : String', portType: 'String', color: '#f43f5e' }
        ]
      };
    case 'data_query':
      return {
        inputs: [
          { id: 'source', label: 'source : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' },
          { id: 'joinWith', label: 'join : List', portType: 'List', accepts: ['List'], color: '#0284c7' },
          {
            id: 'filter',
            label: 'filter : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#8b5cf6'
          }
        ],
        outputs: [
          { id: 'rows', label: 'rows : List', portType: 'List', color: '#0ea5e9' },
          { id: 'count', label: 'count : Nat', portType: 'Nat', color: '#3b82f6' },
          { id: 'sum', label: 'sum : Nat', portType: 'Nat', color: '#10b981' }
        ]
      };

    /* Organization & Routing Layer */
    case 'group':
      return { inputs: [], outputs: [] };
    case 'reroute': {
      const pt = node.portType || 'AnyValue';
      return {
        inputs: [
          {
            id: 'in',
            label: 'in',
            portType: pt,
            accepts: ['Nat', 'Int', 'String', 'Bool', 'List', 'Effect', 'Event', 'VNode', 'Style', 'Resource', 'AnyValue'],
            color: '#94a3b8'
          }
        ],
        outputs: [{ id: 'out', label: 'out', portType: pt, color: '#94a3b8' }]
      };
    }
    case 'portal_out':
      return {
        inputs: [
          {
            id: 'in',
            label: `→ ${node.channel}`,
            portType: node.leanType,
            accepts: [node.leanType, 'AnyValue'],
            color: '#14b8a6'
          }
        ],
        outputs: []
      };
    case 'portal_in':
      return {
        inputs: [],
        outputs: [{ id: 'out', label: `${node.channel} : ${node.leanType}`, portType: node.leanType, color: '#14b8a6' }]
      };

    /* View Layer */
    case 'container':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'scroll':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'card':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'modal':
      return {
        inputs: [
          PARENT_IN,
          { id: 'open', label: 'open : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [CHILDREN_OUT, { id: 'onClose', label: 'onClose', portType: 'Event', color: '#f59e0b' }]
      };
    case 'accordion':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: [CHILDREN_OUT]
      };
    case 'conditional':
      return {
        inputs: [
          PARENT_IN,
          { id: 'when', label: 'when : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' }
        ],
        outputs: [CHILDREN_OUT]
      };
    case 'tabs':
      return {
        inputs: [
          PARENT_IN,
          { id: 'active', label: 'active : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' }
        ],
        outputs: [{ id: 'children', label: 'panels', portType: 'VNode', color: '#06b6d4' }]
      };
    case 'text':
      return {
        inputs: [
          PARENT_IN,
          {
            id: 'text',
            label: 'text : Show',
            portType: 'Display',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: []
      };
    case 'stat':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : Show', portType: 'Display', accepts: ['Nat', 'Int', 'String', 'Bool'], color: '#38bdf8' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'image':
      return {
        inputs: [
          PARENT_IN,
          { id: 'src', label: 'src : String', portType: 'String', accepts: ['String'], color: '#38bdf8' },
          RESOURCE_IN,
          STYLE_IN
        ],
        outputs: []
      };
    case 'input': {
      const expectedT = getInputLeanType(node.inputType);
      const accepts: PortType[] = node.inputType === 'number' || node.inputType === 'range' ? ['Nat', 'Int'] : [expectedT];
      return {
        inputs: [PARENT_IN, { id: 'value', label: `value : ${expectedT}`, portType: expectedT, accepts, color: '#3b82f6' }],
        outputs: []
      };
    }
    case 'slider':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          STYLE_IN
        ],
        outputs: []
      };
    case 'textarea':
      return {
        inputs: [PARENT_IN, { id: 'value', label: 'value : String', portType: 'String', accepts: ['String'], color: '#3b82f6' }],
        outputs: []
      };
    case 'select':
      return {
        inputs: [PARENT_IN, { id: 'value', label: 'value : String', portType: 'String', accepts: ['String'], color: '#3b82f6' }],
        outputs: []
      };
    case 'toggle':
      return {
        inputs: [PARENT_IN, { id: 'checked', label: 'checked : Bool', portType: 'Bool', accepts: ['Bool'], color: '#3b82f6' }],
        outputs: []
      };
    case 'button':
      return {
        inputs: [
          PARENT_IN,
          { id: 'disabled', label: 'disabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#8b5cf6' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: [{ id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }]
      };
    case 'progress':
      return {
        inputs: [
          PARENT_IN,
          { id: 'value', label: 'value : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#3b82f6' },
          { id: 'max', label: 'max : Nat', portType: 'Nat', accepts: ['Nat', 'Int'], color: '#8b5cf6' }
        ],
        outputs: []
      };
    case 'alert':
      return {
        inputs: [
          PARENT_IN,
          { id: 'visible', label: 'visible : Bool', portType: 'Bool', accepts: ['Bool'], color: '#ec4899' },
          {
            id: 'text',
            label: 'text : Show',
            portType: 'Display',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: []
      };
    case 'list':
      return {
        inputs: [PARENT_IN, { id: 'items', label: 'items : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' }],
        outputs: [{ id: 'onAction', label: 'onAction', portType: 'Event', color: '#f59e0b' }]
      };
    case 'table':
      return {
        inputs: [PARENT_IN, { id: 'rows', label: 'rows : List', portType: 'List', accepts: ['List'], color: '#0ea5e9' }],
        outputs: [{ id: 'onAction', label: 'onAction', portType: 'Event', color: '#f59e0b' }]
      };
    case 'navbar':
      return {
        inputs: [PARENT_IN, STYLE_IN, RESOURCE_IN],
        outputs: []
      };
    case 'badge':
      return {
        inputs: [
          PARENT_IN,
          { id: 'text', label: 'text : Show', portType: 'Display', accepts: ['Nat', 'Int', 'String', 'Bool'], color: '#38bdf8' },
          STYLE_IN,
          RESOURCE_IN
        ],
        outputs: []
      };
    case 'avatar':
      return {
        inputs: [PARENT_IN, STYLE_IN, RESOURCE_IN],
        outputs: []
      };
    case 'divider':
      return {
        inputs: [PARENT_IN, STYLE_IN],
        outputs: []
      };
  }
}

export function findPortDef(
  node: GraphNode | null | undefined,
  portId: string,
  dir?: 'in' | 'out'
): PortDefinition | null {
  if (!node) return null;
  const ports = getNodePorts(node);
  if (dir === 'out') return ports.outputs.find((x) => x.id === portId) || null;
  if (dir === 'in') return ports.inputs.find((x) => x.id === portId) || null;
  return ports.outputs.find((x) => x.id === portId) || ports.inputs.find((x) => x.id === portId) || null;
}

export function isPortCompatible(
  outPort: Pick<PortDefinition, 'portType'> | null | undefined,
  inPort: Pick<PortDefinition, 'accepts'> | null | undefined
): boolean {
  if (!outPort || !inPort || !inPort.accepts) return false;
  if (outPort.portType === 'AnyValue') return true;
  return inPort.accepts.includes(outPort.portType);
}
