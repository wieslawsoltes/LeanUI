import type { PresetDefinition } from '../types.js';

export const COUNTER_PRESET: PresetDefinition = {
  key: 'counter',
  label: 'Bounded Counter',
  title: 'BoundedCounter',
  nodes: [
    { id: 'st_count', category: 'viewmodel', kind: 'state', name: 'count', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
    { id: 'st_max', category: 'viewmodel', kind: 'state', name: 'maxLimit', leanType: 'Nat', initValue: '10', x: 40, y: 195 },
    { id: 'act_inc', category: 'viewmodel', kind: 'action', name: 'Increment', expr: 'count = Math.min(maxLimit, count + 1)', x: 40, y: 350 },
    { id: 'act_rst', category: 'viewmodel', kind: 'action', name: 'Reset', expr: 'count = 0', x: 40, y: 495 },
    { id: 'cmp_limit', category: 'viewmodel', kind: 'computed', name: 'atLimit', leanType: 'Bool', expr: 'count >= maxLimit', x: 325, y: 80 },
    { id: 'inv_bounds', category: 'viewmodel', kind: 'invariant', name: 'withinBounds', expr: 'count <= maxLimit', x: 325, y: 245 },

    { id: 'vw_card', category: 'view', kind: 'container', name: 'CounterCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 610, y: 185 },
    { id: 'vw_heading', category: 'view', kind: 'text', name: 'TitleHeading', tag: 'h2', staticText: 'Bounded Counter', prefixText: '', suffixText: '', x: 895, y: 30 },
    { id: 'vw_count', category: 'view', kind: 'text', name: 'CountText', tag: 'badge', staticText: '0', prefixText: 'Count: ', suffixText: '', x: 895, y: 170 },
    { id: 'vw_inc_btn', category: 'view', kind: 'button', name: 'IncButton', label: '+ Increment', variant: 'primary', x: 895, y: 320 },
    { id: 'vw_rst_btn', category: 'view', kind: 'button', name: 'ResetButton', label: 'Reset to 0', variant: 'secondary', x: 895, y: 465 }
  ],
  edges: [
    { id: 'e1', fromNode: 'st_count', fromPort: 'val', toNode: 'cmp_limit', toPort: 'in' },
    { id: 'e2', fromNode: 'st_max', fromPort: 'val', toNode: 'cmp_limit', toPort: 'in' },
    { id: 'e3', fromNode: 'st_count', fromPort: 'val', toNode: 'inv_bounds', toPort: 'check' },
    { id: 'e4', fromNode: 'st_max', fromPort: 'val', toNode: 'inv_bounds', toPort: 'check' },
    { id: 'e5', fromNode: 'act_inc', fromPort: 'effect', toNode: 'st_count', toPort: 'mutate' },
    { id: 'e6', fromNode: 'act_rst', fromPort: 'effect', toNode: 'st_count', toPort: 'mutate' },
    { id: 'e7', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_heading', toPort: 'parent' },
    { id: 'e8', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_count', toPort: 'parent' },
    { id: 'e9', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_inc_btn', toPort: 'parent' },
    { id: 'e10', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_rst_btn', toPort: 'parent' },
    { id: 'e11', fromNode: 'st_count', fromPort: 'val', toNode: 'vw_count', toPort: 'text' },
    { id: 'e12', fromNode: 'cmp_limit', fromPort: 'out', toNode: 'vw_inc_btn', toPort: 'disabled' },
    { id: 'e13', fromNode: 'vw_inc_btn', fromPort: 'onClick', toNode: 'act_inc', toPort: 'trigger' },
    { id: 'e14', fromNode: 'vw_rst_btn', fromPort: 'onClick', toNode: 'act_rst', toPort: 'trigger' }
  ]
};
