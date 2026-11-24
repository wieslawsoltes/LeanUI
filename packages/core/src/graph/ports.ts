import type { GraphNode, InputType, LeanType, NodePorts, PortDefinition, PortType } from '../types.js';

export function getInputLeanType(inputType: InputType | string): LeanType {
  if (inputType === 'number') return 'Nat';
  if (inputType === 'checkbox') return 'Bool';
  return 'String';
}

export function getNodePorts(node: GraphNode): NodePorts {
  switch (node.kind) {
    case 'state':
      return {
        inputs: [{ id: 'mutate', label: 'mutate', portType: 'Effect', accepts: ['Effect'], color: '#f59e0b' }],
        outputs: [{ id: 'val', label: `val : ${node.leanType}`, portType: node.leanType, color: '#3b82f6' }]
      };
    case 'computed':
      return {
        inputs: [
          {
            id: 'in',
            label: 'in : Any',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#8b5cf6'
          }
        ],
        outputs: [{ id: 'out', label: `out : ${node.leanType}`, portType: node.leanType, color: '#8b5cf6' }]
      };
    case 'action':
      return {
        inputs: [{ id: 'trigger', label: 'trigger', portType: 'Event', accepts: ['Event'], color: '#f59e0b' }],
        outputs: [{ id: 'effect', label: 'effect', portType: 'Effect', color: '#f59e0b' }]
      };
    case 'invariant':
      return {
        inputs: [
          {
            id: 'check',
            label: 'check',
            portType: 'AnyValue',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#10b981'
          }
        ],
        outputs: []
      };
    case 'container':
      return {
        inputs: [{ id: 'parent', label: 'parent', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' }],
        outputs: [{ id: 'children', label: 'children', portType: 'VNode', color: '#06b6d4' }]
      };
    case 'text':
      return {
        inputs: [
          { id: 'parent', label: 'parent', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          {
            id: 'text',
            label: 'text : Show',
            portType: 'Display',
            accepts: ['Nat', 'Int', 'String', 'Bool'],
            color: '#38bdf8'
          }
        ],
        outputs: []
      };
    case 'input': {
      const expectedT = getInputLeanType(node.inputType);
      const accepts: PortType[] = node.inputType === 'number' ? ['Nat', 'Int'] : [expectedT];
      return {
        inputs: [
          { id: 'parent', label: 'parent', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          { id: 'value', label: `value : ${expectedT}`, portType: expectedT, accepts, color: '#3b82f6' }
        ],
        outputs: []
      };
    }
    case 'button':
      return {
        inputs: [
          { id: 'parent', label: 'parent', portType: 'VNode', accepts: ['VNode'], color: '#06b6d4' },
          { id: 'disabled', label: 'disabled : Bool', portType: 'Bool', accepts: ['Bool'], color: '#8b5cf6' }
        ],
        outputs: [{ id: 'onClick', label: 'onClick', portType: 'Event', color: '#f59e0b' }]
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
  return inPort.accepts.includes(outPort.portType);
}
