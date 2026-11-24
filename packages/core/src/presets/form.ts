import type { PresetDefinition } from '../types.js';

export const FORM_PRESET: PresetDefinition = {
  key: 'form',
  label: 'Validated Form',
  title: 'ValidatedForm',
  nodes: [
    { id: 'st_user', category: 'viewmodel', kind: 'state', name: 'username', leanType: 'String', initValue: '', x: 40, y: 40 },
    { id: 'st_acc', category: 'viewmodel', kind: 'state', name: 'accepted', leanType: 'Bool', initValue: 'false', x: 40, y: 195 },
    { id: 'act_sub', category: 'viewmodel', kind: 'action', name: 'Submit', expr: 'username = ""', x: 40, y: 350 },
    { id: 'cmp_can', category: 'viewmodel', kind: 'computed', name: 'canSubmit', leanType: 'Bool', expr: 'username.length >= 3 && accepted', x: 325, y: 50 },
    { id: 'cmp_dis', category: 'viewmodel', kind: 'computed', name: 'isDisabled', leanType: 'Bool', expr: '!canSubmit', x: 325, y: 205 },
    { id: 'inv_rule', category: 'viewmodel', kind: 'invariant', name: 'validRule', expr: '!canSubmit || username.length >= 3', x: 325, y: 365 },

    { id: 'vw_form', category: 'view', kind: 'container', name: 'FormContainer', tag: 'form', layout: 'col', styleVariant: 'card', x: 615, y: 195 },
    { id: 'vw_hdr', category: 'view', kind: 'text', name: 'FormTitle', tag: 'h2', staticText: 'Validated Form', prefixText: '', suffixText: '', x: 905, y: 20 },
    { id: 'vw_user_in', category: 'view', kind: 'input', name: 'UsernameInput', inputType: 'text', label: 'Username (min 3 chars)', placeholder: 'Enter Lean handle...', x: 905, y: 155 },
    { id: 'vw_acc_in', category: 'view', kind: 'input', name: 'TermsCheckbox', inputType: 'checkbox', label: 'Accept formal spec terms', placeholder: '', x: 905, y: 295 },
    { id: 'vw_stat', category: 'view', kind: 'text', name: 'StatusText', tag: 'badge', staticText: 'false', prefixText: 'Valid to Submit: ', suffixText: '', x: 905, y: 435 },
    { id: 'vw_sub_btn', category: 'view', kind: 'button', name: 'SubmitBtn', label: 'Submit Form', variant: 'primary', x: 1185, y: 295 }
  ],
  edges: [
    { id: 'fe1', fromNode: 'st_user', fromPort: 'val', toNode: 'cmp_can', toPort: 'in' },
    { id: 'fe2', fromNode: 'st_acc', fromPort: 'val', toNode: 'cmp_can', toPort: 'in' },
    { id: 'fe3', fromNode: 'cmp_can', fromPort: 'out', toNode: 'cmp_dis', toPort: 'in' },
    { id: 'fe4', fromNode: 'cmp_can', fromPort: 'out', toNode: 'inv_rule', toPort: 'check' },
    { id: 'fe5', fromNode: 'st_user', fromPort: 'val', toNode: 'inv_rule', toPort: 'check' },
    { id: 'fe6', fromNode: 'act_sub', fromPort: 'effect', toNode: 'st_user', toPort: 'mutate' },
    { id: 'fe7', fromNode: 'vw_form', fromPort: 'children', toNode: 'vw_hdr', toPort: 'parent' },
    { id: 'fe8', fromNode: 'vw_form', fromPort: 'children', toNode: 'vw_user_in', toPort: 'parent' },
    { id: 'fe9', fromNode: 'vw_form', fromPort: 'children', toNode: 'vw_acc_in', toPort: 'parent' },
    { id: 'fe10', fromNode: 'vw_form', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'fe11', fromNode: 'vw_form', fromPort: 'children', toNode: 'vw_sub_btn', toPort: 'parent' },
    { id: 'fe12', fromNode: 'st_user', fromPort: 'val', toNode: 'vw_user_in', toPort: 'value' },
    { id: 'fe13', fromNode: 'st_acc', fromPort: 'val', toNode: 'vw_acc_in', toPort: 'value' },
    { id: 'fe14', fromNode: 'cmp_can', fromPort: 'out', toNode: 'vw_stat', toPort: 'text' },
    { id: 'fe15', fromNode: 'cmp_dis', fromPort: 'out', toNode: 'vw_sub_btn', toPort: 'disabled' },
    { id: 'fe16', fromNode: 'vw_sub_btn', fromPort: 'onClick', toNode: 'act_sub', toPort: 'trigger' }
  ]
};
