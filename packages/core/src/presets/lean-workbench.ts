import type { PresetDefinition } from '../types.js';

export const LEAN_WORKBENCH_PRESET: PresetDefinition = {
  key: 'lean_workbench',
  label: 'Lean 4 Proof & App Workbench',
  title: 'LeanTheoremWorkbench',
  nodes: [
    /* Full Lean 4 Proof Language Layer */
    {
      id: 'lt_tier',
      category: 'lean',
      kind: 'lean_type',
      name: 'AccessTier',
      declKind: 'inductive',
      typeParams: '',
      body: '| free\n| pro\n| enterprise',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Algebraic tier type verified by Lean 4',
      x: 40,
      y: 50
    },
    {
      id: 'ltac_quota',
      category: 'lean',
      kind: 'lean_tactic',
      name: 'solveQuota',
      declKind: 'macro',
      pattern: '"solve_quota"',
      expansion: '`(tactic| (simp_all; omega))',
      description: 'Reusable tactic macro closing quota arithmetic goals',
      x: 40,
      y: 230
    },
    {
      id: 'ld_cap',
      category: 'lean',
      kind: 'lean_def',
      name: 'tierLimit',
      declKind: 'def',
      params: '(tier : Nat)',
      returnType: 'Nat',
      body: 'if tier == 0 then 10 else if tier == 1 then 50 else 200',
      attributes: '@[simp]',
      appExpr: 'tier == 0 ? 10 : (tier == 1 ? 50 : 200)',
      docComment: 'Maps tier level (0..2) to strict quota cap; called by both proofs & app',
      x: 340,
      y: 50
    },
    {
      id: 'ld_consume',
      category: 'lean',
      kind: 'lean_def',
      name: 'safeConsume',
      declKind: 'def',
      params: '(used : Nat) (delta : Nat) (cap : Nat)',
      returnType: 'Nat',
      body: 'if used + delta ≤ cap then used + delta else cap',
      attributes: '@[simp]',
      appExpr: 'used + delta <= cap ? used + delta : cap',
      docComment: 'Verified saturating quota increment usable in Action reducers',
      x: 340,
      y: 230
    },
    {
      id: 'lthm_cap_pos',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'tierLimit_at_least_ten',
      declKind: 'theorem',
      params: '(t : Nat)',
      statement: 'tierLimit t ≥ 10',
      proofMode: 'tactic',
      tactics: 'simp only [tierLimit]\nsplit\n· omega\n· split <;> omega',
      description: 'Proves every tier always guarantees at least 10 quota units',
      x: 640,
      y: 50
    },
    {
      id: 'lthm_bounded',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'safeConsume_bounded',
      declKind: 'theorem',
      params: '(used delta cap : Nat)',
      statement: 'safeConsume used delta cap ≤ cap',
      proofMode: 'tactic',
      tactics: 'simp only [safeConsume]\nsplit <;> omega',
      description: 'Proves safeConsume never exceeds the given quota cap',
      x: 640,
      y: 230
    },
    {
      id: 'lthm_mono',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'safeConsume_monotone',
      declKind: 'lemma',
      params: '(used delta cap : Nat) (h : used ≤ cap)',
      statement: 'used ≤ safeConsume used delta cap',
      proofMode: 'tactic',
      tactics: 'simp only [safeConsume]\nsplit <;> omega',
      description: 'Proves quota usage is monotone under valid cap',
      x: 640,
      y: 410
    },

    /* App ViewModel powered directly by Lean 4 Defs */
    {
      id: 'st_tier',
      category: 'viewmodel',
      kind: 'state',
      name: 'tier',
      leanType: 'Nat',
      initValue: '1',
      x: 40,
      y: 440
    },
    {
      id: 'st_used',
      category: 'viewmodel',
      kind: 'state',
      name: 'used',
      leanType: 'Nat',
      initValue: '0',
      x: 40,
      y: 610
    },
    {
      id: 'col_metrics',
      category: 'viewmodel',
      kind: 'collection',
      name: 'tierBenchmarks',
      itemName: 'TierMetric',
      schema: [
        { name: 'tierName', type: 'String' },
        { name: 'cap', type: 'Nat' }
      ],
      initialRows: [
        { tierName: 'Free', cap: 10 },
        { tierName: 'Pro', cap: 50 },
        { tierName: 'Enterprise', cap: 200 }
      ],
      x: 40,
      y: 780
    },
    {
      id: 'cmp_cap',
      category: 'viewmodel',
      kind: 'computed',
      name: 'activeCap',
      leanType: 'Nat',
      expr: 'tierLimit(tier)',
      x: 340,
      y: 440
    },
    {
      id: 'cmp_rem',
      category: 'viewmodel',
      kind: 'computed',
      name: 'remaining',
      leanType: 'Nat',
      expr: 'Math.max(0, tierLimit(tier) - used)',
      x: 340,
      y: 610
    },
    {
      id: 'pred_full',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'atCapacity',
      expr: 'used >= tierLimit(tier)',
      x: 340,
      y: 780
    },
    {
      id: 'act_consume',
      category: 'viewmodel',
      kind: 'action',
      name: 'Consume10',
      expr: 'used = safeConsume(used, 10, tierLimit(tier))',
      x: 640,
      y: 610
    },
    {
      id: 'act_upgrade',
      category: 'viewmodel',
      kind: 'action',
      name: 'UpgradeTier',
      expr: 'tier = Math.min(2, tier + 1)',
      x: 640,
      y: 780
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetUsage',
      expr: 'used = 0',
      x: 640,
      y: 940
    },
    {
      id: 'inv_quota',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'quotaSafe',
      expr: 'used <= 200 && tier <= 2',
      x: 340,
      y: 940
    },

    /* Visual Layer showcasing Lean CodeBlock, Chart, Stepper & Controls */
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'WorkbenchCard',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 980,
      y: 120
    },
    {
      id: 'vw_title',
      category: 'view',
      kind: 'text',
      name: 'Title',
      tag: 'h2',
      staticText: 'Lean 4 Proof & Quota Workbench',
      prefixText: '',
      suffixText: '',
      x: 1300,
      y: 40
    },
    {
      id: 'vw_stepper',
      category: 'view',
      kind: 'stepper',
      name: 'TierStepper',
      steps: ['Free (10)', 'Pro (50)', 'Enterprise (200)'],
      orientation: 'horizontal',
      x: 1300,
      y: 180
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'RemainingStat',
      label: 'Remaining Quota',
      unit: 'ops',
      trend: 'up',
      staticValue: '50',
      x: 1300,
      y: 340
    },
    {
      id: 'vw_prog',
      category: 'view',
      kind: 'progress',
      name: 'UsageBar',
      label: 'Verified Usage',
      max: 50,
      showPercent: true,
      variant: 'emerald',
      x: 1300,
      y: 500
    },
    {
      id: 'vw_chart',
      category: 'view',
      kind: 'chart',
      name: 'TierChart',
      chartType: 'bar',
      title: 'Tier Capacity Comparison',
      labelField: 'tierName',
      valueField: 'cap',
      accentHex: '#6366f1',
      heightPx: 140,
      x: 1300,
      y: 660
    },
    {
      id: 'vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'ProofViewer',
      title: 'Verified Lean 4 Theorem',
      language: 'lean4',
      staticCode: 'theorem safeConsume_bounded (used delta cap : Nat) :\n    safeConsume used delta cap ≤ cap := by\n  simp only [safeConsume]\n  split <;> omega',
      showLineNumbers: true,
      x: 1300,
      y: 840
    },
    {
      id: 'vw_btn_consume',
      category: 'view',
      kind: 'button',
      name: 'ConsumeBtn',
      label: '+ Consume 10 (Verified)',
      variant: 'primary',
      x: 1620,
      y: 340
    },
    {
      id: 'vw_btn_upgrade',
      category: 'view',
      kind: 'button',
      name: 'UpgradeBtn',
      label: '↑ Upgrade Tier',
      variant: 'secondary',
      x: 1620,
      y: 500
    },
    {
      id: 'vw_btn_reset',
      category: 'view',
      kind: 'button',
      name: 'ResetBtn',
      label: 'Reset Quota',
      variant: 'ghost',
      x: 1620,
      y: 660
    }
  ],
  edges: [
    { id: 'lw_e1', fromNode: 'lt_tier', fromPort: 'type', toNode: 'ld_cap', toPort: 'deps' },
    { id: 'lw_e2', fromNode: 'ld_cap', fromPort: 'fn', toNode: 'lthm_cap_pos', toPort: 'deps' },
    { id: 'lw_e3', fromNode: 'ld_consume', fromPort: 'fn', toNode: 'lthm_bounded', toPort: 'deps' },
    { id: 'lw_e4', fromNode: 'ld_consume', fromPort: 'fn', toNode: 'lthm_mono', toPort: 'deps' },
    { id: 'lw_e5', fromNode: 'ltac_quota', fromPort: 'tactic', toNode: 'lthm_bounded', toPort: 'deps' },
    { id: 'lw_e6', fromNode: 'ld_cap', fromPort: 'fn', toNode: 'cmp_cap', toPort: 'in' },
    { id: 'lw_e7', fromNode: 'st_tier', fromPort: 'val', toNode: 'cmp_cap', toPort: 'in' },
    { id: 'lw_e8', fromNode: 'st_used', fromPort: 'val', toNode: 'cmp_rem', toPort: 'in' },
    { id: 'lw_e9', fromNode: 'cmp_cap', fromPort: 'out', toNode: 'cmp_rem', toPort: 'in' },
    { id: 'lw_e10', fromNode: 'st_used', fromPort: 'val', toNode: 'pred_full', toPort: 'in' },
    { id: 'lw_e11', fromNode: 'st_used', fromPort: 'val', toNode: 'inv_quota', toPort: 'check' },
    { id: 'lw_e12', fromNode: 'st_tier', fromPort: 'val', toNode: 'inv_quota', toPort: 'check' },
    { id: 'lw_e13', fromNode: 'act_consume', fromPort: 'effect', toNode: 'st_used', toPort: 'mutate' },
    { id: 'lw_e14', fromNode: 'act_upgrade', fromPort: 'effect', toNode: 'st_tier', toPort: 'mutate' },
    { id: 'lw_e15', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_used', toPort: 'mutate' },
    { id: 'lw_e16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'lw_e17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_stepper', toPort: 'parent' },
    { id: 'lw_e18', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'lw_e19', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_prog', toPort: 'parent' },
    { id: 'lw_e20', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_chart', toPort: 'parent' },
    { id: 'lw_e21', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_code', toPort: 'parent' },
    { id: 'lw_e22', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_consume', toPort: 'parent' },
    { id: 'lw_e23', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_upgrade', toPort: 'parent' },
    { id: 'lw_e24', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_reset', toPort: 'parent' },
    { id: 'lw_e25', fromNode: 'st_tier', fromPort: 'val', toNode: 'vw_stepper', toPort: 'active' },
    { id: 'lw_e26', fromNode: 'cmp_rem', fromPort: 'out', toNode: 'vw_stat', toPort: 'value' },
    { id: 'lw_e27', fromNode: 'st_used', fromPort: 'val', toNode: 'vw_prog', toPort: 'value' },
    { id: 'lw_e28', fromNode: 'cmp_cap', fromPort: 'out', toNode: 'vw_prog', toPort: 'max' },
    { id: 'lw_e29', fromNode: 'col_metrics', fromPort: 'items', toNode: 'vw_chart', toPort: 'items' },
    { id: 'lw_e30', fromNode: 'pred_full', fromPort: 'out', toNode: 'vw_btn_consume', toPort: 'disabled' },
    { id: 'lw_e31', fromNode: 'vw_btn_consume', fromPort: 'onClick', toNode: 'act_consume', toPort: 'trigger' },
    { id: 'lw_e32', fromNode: 'vw_btn_upgrade', fromPort: 'onClick', toNode: 'act_upgrade', toPort: 'trigger' },
    { id: 'lw_e33', fromNode: 'vw_btn_reset', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' }
  ]
};
