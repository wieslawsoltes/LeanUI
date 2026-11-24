import type { PresetDefinition } from '../types.js';

export const TASKS_PRESET: PresetDefinition = {
  key: 'tasks',
  label: 'Task Manager (List & Predicates)',
  title: 'TaskManager',
  nodes: [
    {
      id: 'grp_vm',
      category: 'organization',
      kind: 'group',
      name: 'ViewModel & Proofs',
      x: 16,
      y: 12,
      width: 560,
      height: 760,
      color: '#3b82f6'
    },
    {
      id: 'grp_view',
      category: 'organization',
      kind: 'group',
      name: 'Task Board View',
      x: 604,
      y: 12,
      width: 575,
      height: 820,
      color: '#06b6d4'
    },
    {
      id: 'col_tasks',
      category: 'viewmodel',
      kind: 'collection',
      name: 'tasks',
      itemName: 'TaskItem',
      schema: [
        { name: 'title', type: 'String' },
        { name: 'priority', type: 'String' },
        { name: 'done', type: 'Bool' }
      ],
      initialRows: [
        { title: 'Design Lean 4 spec', priority: 'High', done: true },
        { title: 'Verify list invariants', priority: 'Normal', done: false }
      ],
      x: 40,
      y: 55
    },
    {
      id: 'st_title',
      category: 'viewmodel',
      kind: 'state',
      name: 'newTitle',
      leanType: 'String',
      initValue: '',
      x: 40,
      y: 235
    },
    {
      id: 'st_prio',
      category: 'viewmodel',
      kind: 'state',
      name: 'priority',
      leanType: 'String',
      initValue: 'Normal',
      x: 40,
      y: 370
    },
    {
      id: 'act_add',
      category: 'viewmodel',
      kind: 'action',
      name: 'AddTask',
      expr: 'tasks = push(tasks, newTitle, priority, false); newTitle = ""',
      x: 40,
      y: 505
    },
    {
      id: 'act_clear',
      category: 'viewmodel',
      kind: 'action',
      name: 'ClearTasks',
      expr: 'tasks = clear(tasks)',
      x: 40,
      y: 645
    },
    {
      id: 'cmp_total',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalCount',
      leanType: 'Nat',
      expr: 'tasks.length',
      x: 325,
      y: 55
    },
    {
      id: 'cmp_done',
      category: 'viewmodel',
      kind: 'computed',
      name: 'doneCount',
      leanType: 'Nat',
      expr: 'tasks.count(done)',
      x: 325,
      y: 195
    },
    {
      id: 'pred_can_add',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'canAdd',
      expr: 'newTitle.length >= 2',
      x: 325,
      y: 335
    },
    {
      id: 'pred_no_add',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'cannotAdd',
      expr: '!(newTitle.length >= 2)',
      x: 325,
      y: 470
    },
    {
      id: 'inv_done',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'doneWithinTotal',
      expr: 'doneCount <= totalCount',
      x: 325,
      y: 615
    },
    {
      id: 'vw_card',
      category: 'view',
      kind: 'container',
      name: 'TaskCard',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 630,
      y: 260
    },
    {
      id: 'vw_heading',
      category: 'view',
      kind: 'text',
      name: 'BoardHeading',
      tag: 'h2',
      staticText: 'Verified Task Manager',
      prefixText: '',
      suffixText: '',
      x: 915,
      y: 45
    },
    {
      id: 'vw_progress',
      category: 'view',
      kind: 'progress',
      name: 'DoneProgress',
      label: 'Completed Tasks',
      max: 10,
      showPercent: true,
      variant: 'emerald',
      x: 915,
      y: 165
    },
    {
      id: 'vw_title_in',
      category: 'view',
      kind: 'input',
      name: 'TitleInput',
      inputType: 'text',
      label: 'Task Title',
      placeholder: 'e.g. Prove preservation theorem...',
      x: 915,
      y: 300
    },
    {
      id: 'vw_prio_sel',
      category: 'view',
      kind: 'select',
      name: 'PrioritySelect',
      label: 'Priority',
      options: ['High', 'Normal', 'Low'],
      x: 915,
      y: 430
    },
    {
      id: 'vw_add_btn',
      category: 'view',
      kind: 'button',
      name: 'AddButton',
      label: '+ Add Task',
      variant: 'primary',
      x: 915,
      y: 555
    },
    {
      id: 'vw_clear_btn',
      category: 'view',
      kind: 'button',
      name: 'ClearButton',
      label: 'Clear All',
      variant: 'danger',
      x: 915,
      y: 675
    },
    {
      id: 'vw_alert',
      category: 'view',
      kind: 'alert',
      name: 'ValidationHint',
      title: 'Title Required',
      staticText: 'Enter at least 2 characters to enable + Add Task.',
      variant: 'info',
      x: 630,
      y: 465
    },
    {
      id: 'vw_list',
      category: 'view',
      kind: 'list',
      name: 'TaskList',
      itemTemplate: '{title} — [{priority}]',
      emptyText: 'No tasks yet. Add one above!',
      ordered: false,
      showRemoveButton: true,
      x: 630,
      y: 650
    }
  ],
  edges: [
    { id: 'e1', fromNode: 'col_tasks', fromPort: 'items', toNode: 'cmp_total', toPort: 'in' },
    { id: 'e2', fromNode: 'col_tasks', fromPort: 'items', toNode: 'cmp_done', toPort: 'in' },
    { id: 'e3', fromNode: 'st_title', fromPort: 'val', toNode: 'pred_can_add', toPort: 'in' },
    { id: 'e4', fromNode: 'st_title', fromPort: 'val', toNode: 'pred_no_add', toPort: 'in' },
    { id: 'e5', fromNode: 'pred_can_add', fromPort: 'out', toNode: 'act_add', toPort: 'guard' },
    { id: 'e6', fromNode: 'act_add', fromPort: 'effect', toNode: 'col_tasks', toPort: 'mutate' },
    { id: 'e7', fromNode: 'act_add', fromPort: 'effect', toNode: 'st_title', toPort: 'mutate' },
    { id: 'e8', fromNode: 'act_clear', fromPort: 'effect', toNode: 'col_tasks', toPort: 'mutate' },
    { id: 'e9', fromNode: 'cmp_done', fromPort: 'out', toNode: 'inv_done', toPort: 'check' },
    { id: 'e10', fromNode: 'cmp_total', fromPort: 'out', toNode: 'inv_done', toPort: 'check' },
    { id: 'e11', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_heading', toPort: 'parent' },
    { id: 'e12', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_progress', toPort: 'parent' },
    { id: 'e13', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_title_in', toPort: 'parent' },
    { id: 'e14', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_prio_sel', toPort: 'parent' },
    { id: 'e15', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_add_btn', toPort: 'parent' },
    { id: 'e16', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_clear_btn', toPort: 'parent' },
    { id: 'e17', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_alert', toPort: 'parent' },
    { id: 'e18', fromNode: 'vw_card', fromPort: 'children', toNode: 'vw_list', toPort: 'parent' },
    { id: 'e19', fromNode: 'cmp_done', fromPort: 'out', toNode: 'vw_progress', toPort: 'value' },
    { id: 'e20', fromNode: 'cmp_total', fromPort: 'out', toNode: 'vw_progress', toPort: 'max' },
    { id: 'e21', fromNode: 'st_title', fromPort: 'val', toNode: 'vw_title_in', toPort: 'value' },
    { id: 'e22', fromNode: 'st_prio', fromPort: 'val', toNode: 'vw_prio_sel', toPort: 'value' },
    { id: 'e23', fromNode: 'pred_no_add', fromPort: 'out', toNode: 'vw_add_btn', toPort: 'disabled' },
    { id: 'e24', fromNode: 'pred_no_add', fromPort: 'out', toNode: 'vw_alert', toPort: 'visible' },
    { id: 'e25', fromNode: 'vw_add_btn', fromPort: 'onClick', toNode: 'act_add', toPort: 'trigger' },
    { id: 'e26', fromNode: 'vw_clear_btn', fromPort: 'onClick', toNode: 'act_clear', toPort: 'trigger' },
    { id: 'e27', fromNode: 'col_tasks', fromPort: 'items', toNode: 'vw_list', toPort: 'items' }
  ]
};
