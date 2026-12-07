import type { PresetDefinition } from '../types.js';

/**
 * Sample 1: Mathematical Proof Workbench — Fractions, Piecewise Clamps,
 * Algebraic Identities, Conservation Laws, and Hoare Triples rendered in MathML.
 */
export const MATH_PROOF_WORKBENCH_PRESET: PresetDefinition = {
  key: 'math_proof_workbench',
  label: 'Mathematical Proof Workbench (MathML, Gentzen & Fitch)',
  title: 'MathProofWorkbench',
  nodes: [
    {
      id: 'mp_lt_mode',
      category: 'lean',
      kind: 'lean_type',
      name: 'ProofNotation',
      declKind: 'inductive',
      typeParams: '',
      body: '| gentzen\n| fitch\n| textbook',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Structured mathematical proof display styles',
      x: 40,
      y: 40
    },
    {
      id: 'mp_ld_tri',
      category: 'lean',
      kind: 'lean_def',
      name: 'triangularSum',
      declKind: 'def',
      params: '(n : Nat)',
      returnType: 'Nat',
      body: '(n * (n + 1)) / 2',
      attributes: '@[simp]',
      appExpr: 'Math.floor((n * (n + 1)) / 2)',
      docComment: 'Closed-form Gaussian triangular summation n(n+1)/2',
      x: 340,
      y: 40
    },
    {
      id: 'mp_ld_clamp',
      category: 'lean',
      kind: 'lean_def',
      name: 'clampBounds',
      declKind: 'def',
      params: '(x : Nat) (lo : Nat) (hi : Nat)',
      returnType: 'Nat',
      body: 'if x < lo then lo else if x > hi then hi else x',
      attributes: '@[simp]',
      appExpr: 'x < lo ? lo : (x > hi ? hi : x)',
      docComment: 'Piecewise saturation function rendered with mathematical cases brace',
      x: 340,
      y: 220
    },
    {
      id: 'mp_thm_clamp',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'clampBounds_in_range',
      declKind: 'theorem',
      params: '(x lo hi : Nat) (h : lo ≤ hi)',
      statement: 'lo ≤ clampBounds x lo hi ∧ clampBounds x lo hi ≤ hi',
      proofMode: 'tactic',
      tactics: 'simp only [clampBounds]\nsplit\n· omega\n· split <;> omega',
      description: 'Proves the piecewise clamp always remains within [lo, hi]',
      x: 650,
      y: 40
    },
    {
      id: 'mp_thm_energy',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'energy_conservation_bounds',
      declKind: 'theorem',
      params: '(k p total : Nat) (h : k + p = total)',
      statement: 'k ≤ total ∧ p ≤ total',
      proofMode: 'tactic',
      tactics: 'omega',
      description: 'Conservation of mechanical energy implies bounded kinetic & potential components',
      x: 650,
      y: 220
    },
    {
      id: 'mp_thm_tri_mono',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'triangularSum_step',
      declKind: 'lemma',
      params: '(n : Nat)',
      statement: '2 * triangularSum n ≤ n * (n + 1)',
      proofMode: 'tactic',
      tactics: 'simp only [triangularSum]\nomega',
      description: 'Verifies upper bound of integer division in triangularSum',
      x: 650,
      y: 400
    },

    /* ViewModel State & Conservation Laws */
    {
      id: 'mp_st_n',
      category: 'viewmodel',
      kind: 'state',
      name: 'n',
      leanType: 'Nat',
      initValue: '6',
      x: 40,
      y: 420
    },
    {
      id: 'mp_st_k',
      category: 'viewmodel',
      kind: 'state',
      name: 'kinetic',
      leanType: 'Nat',
      initValue: '40',
      x: 40,
      y: 580
    },
    {
      id: 'mp_st_p',
      category: 'viewmodel',
      kind: 'state',
      name: 'potential',
      leanType: 'Nat',
      initValue: '60',
      x: 40,
      y: 740
    },
    {
      id: 'mp_cmp_sum',
      category: 'viewmodel',
      kind: 'computed',
      name: 'gaussSum',
      leanType: 'Nat',
      expr: 'triangularSum(n)',
      x: 340,
      y: 420
    },
    {
      id: 'mp_cmp_tot',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalEnergy',
      leanType: 'Nat',
      expr: 'kinetic + potential',
      x: 340,
      y: 580
    },
    {
      id: 'mp_act_incn',
      category: 'viewmodel',
      kind: 'action',
      name: 'IncrementN',
      expr: 'n = n < 20 ? n + 1 : 20',
      x: 650,
      y: 580
    },
    {
      id: 'mp_act_xfer',
      category: 'viewmodel',
      kind: 'action',
      name: 'TransferEnergy',
      expr: 'kinetic = potential >= 10 ? kinetic + 10 : kinetic; potential = potential >= 10 ? potential - 10 : potential',
      x: 650,
      y: 740
    },
    {
      id: 'mp_act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetLab',
      expr: 'n = 6; kinetic = 40; potential = 60',
      x: 650,
      y: 900
    },
    {
      id: 'mp_inv_energy',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'energyConserved',
      expr: 'kinetic + potential == 100 && n <= 20',
      x: 340,
      y: 760
    },
    {
      id: 'mp_rule_hoare',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'hoare_energy_transfer',
      ruleKind: 'transition',
      targetActionName: 'TransferEnergy',
      preconditionExpr: 'potential >= 10',
      expr: 'kinetic + potential == 100',
      description: 'Hoare triple certifying TransferEnergy conserves total energy E = K + P = 100',
      x: 340,
      y: 920
    },

    /* Visual Workbench UI */
    {
      id: 'mp_vw_root',
      category: 'view',
      kind: 'container',
      name: 'MathWorkbenchCard',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 980,
      y: 140
    },
    {
      id: 'mp_vw_title',
      category: 'view',
      kind: 'text',
      name: 'Title',
      tag: 'h2',
      staticText: 'Mathematical Proof Workbench (MathML · Gentzen · Fitch)',
      prefixText: '',
      suffixText: '',
      x: 1300,
      y: 40
    },
    {
      id: 'mp_vw_stat_sum',
      category: 'view',
      kind: 'stat',
      name: 'GaussSumStat',
      label: 'Triangular Sum n(n+1)/2',
      unit: '',
      trend: 'up',
      staticValue: '21',
      x: 1300,
      y: 180
    },
    {
      id: 'mp_vw_stat_e',
      category: 'view',
      kind: 'stat',
      name: 'EnergyStat',
      label: 'Conserved Energy (K + P)',
      unit: 'J',
      trend: 'neutral',
      staticValue: '100',
      x: 1300,
      y: 340
    },
    {
      id: 'mp_vw_prog',
      category: 'view',
      kind: 'progress',
      name: 'KineticBar',
      label: 'Kinetic Energy Share (K / 100)',
      max: 100,
      showPercent: true,
      variant: 'emerald',
      x: 1300,
      y: 500
    },
    {
      id: 'mp_vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'MathTheoremBlock',
      title: 'Machine-Checked Clamp & Conservation Theorems',
      language: 'lean4',
      staticCode:
        'theorem clampBounds_in_range (x lo hi : Nat) (h : lo ≤ hi) :\n    lo ≤ clampBounds x lo hi ∧ clampBounds x lo hi ≤ hi := by\n  simp only [clampBounds]\n  split\n  · omega\n  · split <;> omega',
      showLineNumbers: true,
      x: 1300,
      y: 660
    },
    {
      id: 'mp_vw_btn_n',
      category: 'view',
      kind: 'button',
      name: 'IncNBtn',
      label: '+ Increment n (≤ 20)',
      variant: 'primary',
      x: 1620,
      y: 340
    },
    {
      id: 'mp_vw_btn_xfer',
      category: 'view',
      kind: 'button',
      name: 'TransferBtn',
      label: 'Transfer 10 J (P → K)',
      variant: 'secondary',
      x: 1620,
      y: 500
    },
    {
      id: 'mp_vw_btn_rst',
      category: 'view',
      kind: 'button',
      name: 'ResetBtn',
      label: 'Reset Conservation Lab',
      variant: 'ghost',
      x: 1620,
      y: 660
    }
  ],
  edges: [
    { id: 'mp_e1', fromNode: 'mp_ld_clamp', fromPort: 'fn', toNode: 'mp_thm_clamp', toPort: 'deps' },
    { id: 'mp_e2', fromNode: 'mp_ld_tri', fromPort: 'fn', toNode: 'mp_thm_tri_mono', toPort: 'deps' },
    { id: 'mp_e3', fromNode: 'mp_ld_tri', fromPort: 'fn', toNode: 'mp_cmp_sum', toPort: 'in' },
    { id: 'mp_e4', fromNode: 'mp_st_n', fromPort: 'val', toNode: 'mp_cmp_sum', toPort: 'in' },
    { id: 'mp_e5', fromNode: 'mp_st_k', fromPort: 'val', toNode: 'mp_cmp_tot', toPort: 'in' },
    { id: 'mp_e6', fromNode: 'mp_st_p', fromPort: 'val', toNode: 'mp_cmp_tot', toPort: 'in' },
    { id: 'mp_e7', fromNode: 'mp_st_k', fromPort: 'val', toNode: 'mp_inv_energy', toPort: 'check' },
    { id: 'mp_e8', fromNode: 'mp_st_p', fromPort: 'val', toNode: 'mp_inv_energy', toPort: 'check' },
    { id: 'mp_e9', fromNode: 'mp_st_n', fromPort: 'val', toNode: 'mp_inv_energy', toPort: 'check' },
    { id: 'mp_e10', fromNode: 'mp_act_incn', fromPort: 'effect', toNode: 'mp_st_n', toPort: 'mutate' },
    { id: 'mp_e11', fromNode: 'mp_act_xfer', fromPort: 'effect', toNode: 'mp_st_k', toPort: 'mutate' },
    { id: 'mp_e12', fromNode: 'mp_act_xfer', fromPort: 'effect', toNode: 'mp_st_p', toPort: 'mutate' },
    { id: 'mp_e13', fromNode: 'mp_act_reset', fromPort: 'effect', toNode: 'mp_st_n', toPort: 'mutate' },
    { id: 'mp_e14', fromNode: 'mp_act_reset', fromPort: 'effect', toNode: 'mp_st_k', toPort: 'mutate' },
    { id: 'mp_e15', fromNode: 'mp_act_reset', fromPort: 'effect', toNode: 'mp_st_p', toPort: 'mutate' },
    { id: 'mp_e16', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_title', toPort: 'parent' },
    { id: 'mp_e17', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_stat_sum', toPort: 'parent' },
    { id: 'mp_e18', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_stat_e', toPort: 'parent' },
    { id: 'mp_e19', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_prog', toPort: 'parent' },
    { id: 'mp_e20', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_code', toPort: 'parent' },
    { id: 'mp_e21', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_btn_n', toPort: 'parent' },
    { id: 'mp_e22', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_btn_xfer', toPort: 'parent' },
    { id: 'mp_e23', fromNode: 'mp_vw_root', fromPort: 'children', toNode: 'mp_vw_btn_rst', toPort: 'parent' },
    { id: 'mp_e24', fromNode: 'mp_cmp_sum', fromPort: 'out', toNode: 'mp_vw_stat_sum', toPort: 'value' },
    { id: 'mp_e25', fromNode: 'mp_cmp_tot', fromPort: 'out', toNode: 'mp_vw_stat_e', toPort: 'value' },
    { id: 'mp_e26', fromNode: 'mp_st_k', fromPort: 'val', toNode: 'mp_vw_prog', toPort: 'value' },
    { id: 'mp_e27', fromNode: 'mp_vw_btn_n', fromPort: 'onClick', toNode: 'mp_act_incn', toPort: 'trigger' },
    { id: 'mp_e28', fromNode: 'mp_vw_btn_xfer', fromPort: 'onClick', toNode: 'mp_act_xfer', toPort: 'trigger' },
    { id: 'mp_e29', fromNode: 'mp_vw_btn_rst', fromPort: 'onClick', toNode: 'mp_act_reset', toPort: 'trigger' }
  ]
};

/**
 * Sample 2: Osprey Verified Math & Safety Lab — Inspired by Osprey's Proof Workbench
 * ("mathematics in, verified Osprey out") with Lean 4 Escrow Conservation & Hoare Proofs.
 */
export const OSPREY_VERIFIED_MATH_LAB_PRESET: PresetDefinition = {
  key: 'osprey_verified_math_lab',
  label: 'Osprey Verified Math & Escrow Proof Lab',
  title: 'OspreyVerifiedMathLab',
  nodes: [
    {
      id: 'om_lt_escrow',
      category: 'lean',
      kind: 'lean_type',
      name: 'EscrowPhase',
      declKind: 'inductive',
      typeParams: '',
      body: '| funded\n| partiallyReleased\n| settled',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Osprey-exported algebraic escrow lifecycle phase',
      x: 40,
      y: 40
    },
    {
      id: 'om_ld_margin',
      category: 'lean',
      kind: 'lean_def',
      name: 'safetyMargin',
      declKind: 'def',
      params: '(used : Nat) (cap : Nat)',
      returnType: 'Nat',
      body: 'if used ≤ cap then cap - used else 0',
      attributes: '@[simp]',
      appExpr: 'used <= cap ? cap - used : 0',
      docComment: 'Piecewise verified safety margin function',
      x: 340,
      y: 40
    },
    {
      id: 'om_thm_escrow',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'escrow_conservation',
      declKind: 'theorem',
      params: '(buyer escrow amt : Nat) (h : amt ≤ escrow)',
      statement: '(buyer + amt) + (escrow - amt) = buyer + escrow',
      proofMode: 'tactic',
      tactics: 'omega',
      description: 'Fundamental double-entry conservation law verified by Lean 4 & Osprey kernel',
      x: 650,
      y: 40
    },
    {
      id: 'om_thm_margin',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'safetyMargin_bounded',
      declKind: 'theorem',
      params: '(used cap : Nat)',
      statement: 'safetyMargin used cap ≤ cap',
      proofMode: 'tactic',
      tactics: 'simp only [safetyMargin]\nsplit <;> omega',
      description: 'Safety margin is always bounded above by capacity cap',
      x: 650,
      y: 220
    },

    /* Verified Escrow State Machine */
    {
      id: 'om_st_buyer',
      category: 'viewmodel',
      kind: 'state',
      name: 'buyerBalance',
      leanType: 'Nat',
      initValue: '200',
      x: 40,
      y: 380
    },
    {
      id: 'om_st_escrow',
      category: 'viewmodel',
      kind: 'state',
      name: 'escrowBalance',
      leanType: 'Nat',
      initValue: '800',
      x: 40,
      y: 540
    },
    {
      id: 'om_cmp_total',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalFunds',
      leanType: 'Nat',
      expr: 'buyerBalance + escrowBalance',
      x: 340,
      y: 380
    },
    {
      id: 'om_cmp_margin',
      category: 'viewmodel',
      kind: 'computed',
      name: 'remainingReserve',
      leanType: 'Nat',
      expr: 'safetyMargin(buyerBalance, 1000)',
      x: 340,
      y: 540
    },
    {
      id: 'om_act_release',
      category: 'viewmodel',
      kind: 'action',
      name: 'Release100',
      expr: 'buyerBalance = escrowBalance >= 100 ? buyerBalance + 100 : buyerBalance; escrowBalance = escrowBalance >= 100 ? escrowBalance - 100 : escrowBalance',
      x: 650,
      y: 440
    },
    {
      id: 'om_act_refund',
      category: 'viewmodel',
      kind: 'action',
      name: 'Deposit100',
      expr: 'escrowBalance = buyerBalance >= 100 ? escrowBalance + 100 : escrowBalance; buyerBalance = buyerBalance >= 100 ? buyerBalance - 100 : buyerBalance',
      x: 650,
      y: 620
    },
    {
      id: 'om_inv_ledger',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'ledgerConserved',
      expr: 'buyerBalance + escrowBalance == 1000 && escrowBalance <= 1000',
      x: 340,
      y: 720
    },
    {
      id: 'om_rule_release',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'hoare_release_conserves',
      ruleKind: 'transition',
      targetActionName: 'Release100',
      preconditionExpr: 'escrowBalance >= 100',
      expr: 'buyerBalance + escrowBalance == 1000',
      description: 'Hoare triple proving Release100 preserves the 1000-unit ledger invariant with zero runtime boilerplate in Osprey',
      x: 340,
      y: 880
    },

    /* Visual UI */
    {
      id: 'om_vw_root',
      category: 'view',
      kind: 'container',
      name: 'OspreyMathCard',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 980,
      y: 120
    },
    {
      id: 'om_vw_title',
      category: 'view',
      kind: 'text',
      name: 'Title',
      tag: 'h2',
      staticText: 'Osprey Verified Math & Escrow Proof Workbench',
      prefixText: '',
      suffixText: '',
      x: 1300,
      y: 40
    },
    {
      id: 'om_vw_stat_tot',
      category: 'view',
      kind: 'stat',
      name: 'TotalFundsStat',
      label: 'Conserved Ledger Total',
      unit: 'USD',
      trend: 'neutral',
      staticValue: '1000',
      x: 1300,
      y: 180
    },
    {
      id: 'om_vw_stat_res',
      category: 'view',
      kind: 'stat',
      name: 'ReserveStat',
      label: 'Escrow Safety Margin',
      unit: 'USD',
      trend: 'up',
      staticValue: '800',
      x: 1300,
      y: 340
    },
    {
      id: 'om_vw_prog',
      category: 'view',
      kind: 'progress',
      name: 'EscrowGauge',
      label: 'Escrow Locked Ratio',
      max: 1000,
      showPercent: true,
      variant: 'emerald',
      x: 1300,
      y: 500
    },
    {
      id: 'om_vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'OspreyProofBlock',
      title: 'Osprey Lean 4 Oracle Theorem',
      language: 'lean4',
      staticCode:
        'theorem escrow_conservation (buyer escrow amt : Nat) (h : amt ≤ escrow) :\n    (buyer + amt) + (escrow - amt) = buyer + escrow := by\n  omega',
      showLineNumbers: true,
      x: 1300,
      y: 660
    },
    {
      id: 'om_vw_btn_rel',
      category: 'view',
      kind: 'button',
      name: 'ReleaseBtn',
      label: 'Release 100 (Verified)',
      variant: 'primary',
      x: 1620,
      y: 340
    },
    {
      id: 'om_vw_btn_dep',
      category: 'view',
      kind: 'button',
      name: 'DepositBtn',
      label: 'Deposit 100 to Escrow',
      variant: 'secondary',
      x: 1620,
      y: 500
    }
  ],
  edges: [
    { id: 'om_e1', fromNode: 'om_ld_margin', fromPort: 'fn', toNode: 'om_thm_margin', toPort: 'deps' },
    { id: 'om_e2', fromNode: 'om_ld_margin', fromPort: 'fn', toNode: 'om_cmp_margin', toPort: 'in' },
    { id: 'om_e3', fromNode: 'om_st_buyer', fromPort: 'val', toNode: 'om_cmp_total', toPort: 'in' },
    { id: 'om_e4', fromNode: 'om_st_escrow', fromPort: 'val', toNode: 'om_cmp_total', toPort: 'in' },
    { id: 'om_e5', fromNode: 'om_st_buyer', fromPort: 'val', toNode: 'om_cmp_margin', toPort: 'in' },
    { id: 'om_e6', fromNode: 'om_st_buyer', fromPort: 'val', toNode: 'om_inv_ledger', toPort: 'check' },
    { id: 'om_e7', fromNode: 'om_st_escrow', fromPort: 'val', toNode: 'om_inv_ledger', toPort: 'check' },
    { id: 'om_e8', fromNode: 'om_act_release', fromPort: 'effect', toNode: 'om_st_buyer', toPort: 'mutate' },
    { id: 'om_e9', fromNode: 'om_act_release', fromPort: 'effect', toNode: 'om_st_escrow', toPort: 'mutate' },
    { id: 'om_e10', fromNode: 'om_act_refund', fromPort: 'effect', toNode: 'om_st_buyer', toPort: 'mutate' },
    { id: 'om_e11', fromNode: 'om_act_refund', fromPort: 'effect', toNode: 'om_st_escrow', toPort: 'mutate' },
    { id: 'om_e12', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_title', toPort: 'parent' },
    { id: 'om_e13', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_stat_tot', toPort: 'parent' },
    { id: 'om_e14', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_stat_res', toPort: 'parent' },
    { id: 'om_e15', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_prog', toPort: 'parent' },
    { id: 'om_e16', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_code', toPort: 'parent' },
    { id: 'om_e17', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_btn_rel', toPort: 'parent' },
    { id: 'om_e18', fromNode: 'om_vw_root', fromPort: 'children', toNode: 'om_vw_btn_dep', toPort: 'parent' },
    { id: 'om_e19', fromNode: 'om_cmp_total', fromPort: 'out', toNode: 'om_vw_stat_tot', toPort: 'value' },
    { id: 'om_e20', fromNode: 'om_cmp_margin', fromPort: 'out', toNode: 'om_vw_stat_res', toPort: 'value' },
    { id: 'om_e21', fromNode: 'om_st_escrow', fromPort: 'val', toNode: 'om_vw_prog', toPort: 'value' },
    { id: 'om_e22', fromNode: 'om_vw_btn_rel', fromPort: 'onClick', toNode: 'om_act_release', toPort: 'trigger' },
    { id: 'om_e23', fromNode: 'om_vw_btn_dep', fromPort: 'onClick', toNode: 'om_act_refund', toPort: 'trigger' }
  ]
};
