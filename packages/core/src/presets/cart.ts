import type { PresetDefinition } from '../types.js';

export const CART_PRESET: PresetDefinition = {
  key: 'cart',
  label: 'Cart Calculator',
  title: 'CartCalculator',
  nodes: [
    { id: 'st_price', category: 'viewmodel', kind: 'state', name: 'unitPrice', leanType: 'Nat', initValue: '25', x: 40, y: 40 },
    { id: 'st_qty', category: 'viewmodel', kind: 'state', name: 'qty', leanType: 'Nat', initValue: '2', x: 40, y: 195 },
    { id: 'act_add', category: 'viewmodel', kind: 'action', name: 'AddOne', expr: 'qty = qty + 1', x: 40, y: 350 },
    { id: 'act_rem', category: 'viewmodel', kind: 'action', name: 'RemoveOne', expr: 'qty = Math.max(0, qty - 1)', x: 40, y: 495 },
    { id: 'cmp_sub', category: 'viewmodel', kind: 'computed', name: 'subtotal', leanType: 'Nat', expr: 'unitPrice * qty', x: 325, y: 95 },
    { id: 'inv_nonneg', category: 'viewmodel', kind: 'invariant', name: 'nonNegTotal', expr: 'subtotal >= 0', x: 325, y: 265 },

    { id: 'vw_cart', category: 'view', kind: 'container', name: 'CartContainer', tag: 'section', layout: 'col', styleVariant: 'card', x: 610, y: 220 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'CartHeading', tag: 'h2', staticText: 'Cart Calculator', prefixText: '', suffixText: '', x: 900, y: 20 },
    { id: 'vw_in_price', category: 'view', kind: 'input', name: 'PriceInput', inputType: 'number', label: 'Unit Price ($)', placeholder: '25', x: 900, y: 150 },
    { id: 'vw_in_qty', category: 'view', kind: 'input', name: 'QtyInput', inputType: 'number', label: 'Quantity', placeholder: '2', x: 900, y: 290 },
    { id: 'vw_subtotal', category: 'view', kind: 'text', name: 'SubtotalText', tag: 'badge', staticText: '0', prefixText: 'Subtotal: $', suffixText: '', x: 900, y: 430 },
    { id: 'vw_add_btn', category: 'view', kind: 'button', name: 'AddBtn', label: '+ Add One', variant: 'primary', x: 1180, y: 230 },
    { id: 'vw_rem_btn', category: 'view', kind: 'button', name: 'RemoveBtn', label: '− Remove One', variant: 'secondary', x: 1180, y: 380 }
  ],
  edges: [
    { id: 'ce1', fromNode: 'st_price', fromPort: 'val', toNode: 'cmp_sub', toPort: 'in' },
    { id: 'ce2', fromNode: 'st_qty', fromPort: 'val', toNode: 'cmp_sub', toPort: 'in' },
    { id: 'ce3', fromNode: 'cmp_sub', fromPort: 'out', toNode: 'inv_nonneg', toPort: 'check' },
    { id: 'ce4', fromNode: 'act_add', fromPort: 'effect', toNode: 'st_qty', toPort: 'mutate' },
    { id: 'ce5', fromNode: 'act_rem', fromPort: 'effect', toNode: 'st_qty', toPort: 'mutate' },
    { id: 'ce6', fromNode: 'vw_cart', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'ce7', fromNode: 'vw_cart', fromPort: 'children', toNode: 'vw_in_price', toPort: 'parent' },
    { id: 'ce8', fromNode: 'vw_cart', fromPort: 'children', toNode: 'vw_in_qty', toPort: 'parent' },
    { id: 'ce9', fromNode: 'vw_cart', fromPort: 'children', toNode: 'vw_subtotal', toPort: 'parent' },
    { id: 'ce10', fromNode: 'vw_cart', fromPort: 'children', toNode: 'vw_add_btn', toPort: 'parent' },
    { id: 'ce11', fromNode: 'vw_cart', fromPort: 'children', toNode: 'vw_rem_btn', toPort: 'parent' },
    { id: 'ce12', fromNode: 'st_price', fromPort: 'val', toNode: 'vw_in_price', toPort: 'value' },
    { id: 'ce13', fromNode: 'st_qty', fromPort: 'val', toNode: 'vw_in_qty', toPort: 'value' },
    { id: 'ce14', fromNode: 'cmp_sub', fromPort: 'out', toNode: 'vw_subtotal', toPort: 'text' },
    { id: 'ce15', fromNode: 'vw_add_btn', fromPort: 'onClick', toNode: 'act_add', toPort: 'trigger' },
    { id: 'ce16', fromNode: 'vw_rem_btn', fromPort: 'onClick', toNode: 'act_rem', toPort: 'trigger' }
  ]
};
