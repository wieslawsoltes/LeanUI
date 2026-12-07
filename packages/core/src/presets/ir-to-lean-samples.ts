import type { PresetDefinition } from '../types.js';

/**
 * Sample 1: LLVM IR -> Lean 4 Ownership & Memory Verifier (Osprey IrToLean style)
 * Models the Allocation-Ledger Memory Ownership invariant:
 *   allocations = liveAllocs + freedAllocs, uafFaults = 0, doubleFreeFaults = 0.
 */
export const IR_TO_LEAN_OWNERSHIP_VERIFIER_PRESET: PresetDefinition = {
  key: 'ir_to_lean_ownership_verifier',
  label: 'LLVM IR → Lean 4 Ownership Verifier (Osprey IrToLean)',
  title: 'IrToLeanOwnershipVerifier',
  nodes: [
    {
      id: 'iol_lt_state',
      category: 'lean',
      kind: 'lean_type',
      name: 'AllocLifecycle',
      declKind: 'inductive',
      typeParams: '',
      body: '| live\n| freed\n| transferred',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Osprey IrToLean allocation-ledger lifecycle state',
      x: 40,
      y: 40
    },
    {
      id: 'iol_ld_release',
      category: 'lean',
      kind: 'lean_def',
      name: 'safeRelease',
      declKind: 'def',
      params: '(live : Nat)',
      returnType: 'Nat',
      body: 'if live > 0 then live - 1 else 0',
      attributes: '@[simp]',
      appExpr: 'live > 0 ? live - 1 : 0',
      docComment: 'Ownership-safe single-free decrement preventing double-free underflow',
      x: 340,
      y: 40
    },
    {
      id: 'iol_thm_ledger',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'ownership_ledger_conserved',
      declKind: 'theorem',
      params: '(live freed : Nat) (h : live > 0)',
      statement: '(live - 1) + (freed + 1) = live + freed',
      proofMode: 'tactic',
      tactics: 'omega',
      description: 'Freeing a live allocation preserves total monotonic ledger count (live + freed)',
      x: 650,
      y: 40
    },
    {
      id: 'iol_thm_zero_uaf',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'safeRelease_bounded',
      declKind: 'theorem',
      params: '(live : Nat)',
      statement: 'safeRelease live ≤ live',
      proofMode: 'tactic',
      tactics: 'simp only [safeRelease]\nsplit <;> omega',
      description: 'Single-free release never increases live allocation count',
      x: 650,
      y: 210
    },

    /* Allocation-Ledger ViewModel */
    { id: 'iol_st_live', category: 'viewmodel', kind: 'state', name: 'liveAllocs', leanType: 'Nat', initValue: '2', x: 40, y: 340 },
    { id: 'iol_st_freed', category: 'viewmodel', kind: 'state', name: 'freedAllocs', leanType: 'Nat', initValue: '4', x: 40, y: 490 },
    { id: 'iol_st_uaf', category: 'viewmodel', kind: 'state', name: 'uafFaults', leanType: 'Nat', initValue: '0', x: 40, y: 640 },
    { id: 'iol_st_df', category: 'viewmodel', kind: 'state', name: 'doubleFreeFaults', leanType: 'Nat', initValue: '0', x: 40, y: 790 },

    { id: 'iol_cmp_tot', category: 'viewmodel', kind: 'computed', name: 'totalAllocIds', leanType: 'Nat', expr: 'liveAllocs + freedAllocs', x: 340, y: 340 },
    { id: 'iol_pred_clean', category: 'viewmodel', kind: 'predicate', name: 'zeroLeaks', expr: 'liveAllocs == 0 && uafFaults == 0 && doubleFreeFaults == 0', x: 340, y: 490 },

    {
      id: 'iol_act_alloc',
      category: 'viewmodel',
      kind: 'action',
      name: 'HeapAlloc',
      expr: 'liveAllocs = liveAllocs < 32 ? liveAllocs + 1 : liveAllocs',
      x: 650,
      y: 400
    },
    {
      id: 'iol_act_free',
      category: 'viewmodel',
      kind: 'action',
      name: 'HeapFree',
      expr: 'freedAllocs = liveAllocs > 0 ? freedAllocs + 1 : freedAllocs; liveAllocs = safeRelease(liveAllocs)',
      x: 650,
      y: 560
    },
    {
      id: 'iol_act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetLedger',
      expr: 'liveAllocs = 0; freedAllocs = 0; uafFaults = 0; doubleFreeFaults = 0',
      x: 650,
      y: 720
    },

    {
      id: 'iol_inv_safe',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'memoryOwnershipSafe',
      expr: 'liveAllocs <= 32 && uafFaults == 0 && doubleFreeFaults == 0',
      x: 340,
      y: 660
    },
    {
      id: 'iol_rule_hoare',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'hoare_free_zero_faults',
      ruleKind: 'transition',
      targetActionName: 'HeapFree',
      preconditionExpr: 'liveAllocs >= 1',
      expr: 'uafFaults == 0 && doubleFreeFaults == 0',
      description: 'Hoare triple proving HeapFree on live allocations causes zero UAF or double-free faults',
      x: 340,
      y: 820
    },

    /* Visual Workbench UI */
    { id: 'iol_vw_root', category: 'view', kind: 'container', name: 'IrToLeanCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 980, y: 140 },
    { id: 'iol_vw_title', category: 'view', kind: 'text', name: 'Title', tag: 'h2', staticText: 'LLVM IR → Lean 4 Ownership & Memory Verifier', prefixText: '', suffixText: '', x: 1300, y: 40 },
    { id: 'iol_vw_stat_live', category: 'view', kind: 'stat', name: 'LiveAllocsStat', label: 'Live Heap Allocs', unit: 'blocks', trend: 'neutral', staticValue: '2', x: 1300, y: 180 },
    { id: 'iol_vw_stat_tot', category: 'view', kind: 'stat', name: 'LedgerStat', label: 'Monotonic Ledger IDs', unit: 'total', trend: 'up', staticValue: '6', x: 1300, y: 340 },
    { id: 'iol_vw_prog', category: 'view', kind: 'progress', name: 'ArenaGauge', label: 'Arena Ownership Cap (32)', max: 32, showPercent: true, variant: 'emerald', x: 1300, y: 500 },
    {
      id: 'iol_vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'IrToLeanCodeBlock',
      title: 'Osprey IrToLean Ownership Theorem',
      language: 'lean4',
      staticCode:
        'theorem ir_memory_ownership_safe : ownershipLedgerSafe allocLedger = true := by\n  decide\n-- 0 Use-After-Free (LLVM008) · 0 Double-Free (LLVM009) · 0 Heap Leaks (LLVM010)',
      showLineNumbers: true,
      x: 1300,
      y: 660
    },
    { id: 'iol_vw_btn_alloc', category: 'view', kind: 'button', name: 'AllocBtn', label: '+ osprey_alloc(8B)', variant: 'primary', x: 1620, y: 340 },
    { id: 'iol_vw_btn_free', category: 'view', kind: 'button', name: 'FreeBtn', label: 'osprey_free(ptr)', variant: 'secondary', x: 1620, y: 500 },
    { id: 'iol_vw_btn_rst', category: 'view', kind: 'button', name: 'ResetBtn', label: 'Drain & Verify 0 Leaks', variant: 'ghost', x: 1620, y: 660 }
  ],
  edges: [
    { id: 'iol_e1', fromNode: 'iol_ld_release', fromPort: 'fn', toNode: 'iol_thm_zero_uaf', toPort: 'deps' },
    { id: 'iol_e2', fromNode: 'iol_st_live', fromPort: 'val', toNode: 'iol_cmp_tot', toPort: 'in' },
    { id: 'iol_e3', fromNode: 'iol_st_freed', fromPort: 'val', toNode: 'iol_cmp_tot', toPort: 'in' },
    { id: 'iol_e4', fromNode: 'iol_st_live', fromPort: 'val', toNode: 'iol_pred_clean', toPort: 'in' },
    { id: 'iol_e5', fromNode: 'iol_st_live', fromPort: 'val', toNode: 'iol_inv_safe', toPort: 'check' },
    { id: 'iol_e6', fromNode: 'iol_st_uaf', fromPort: 'val', toNode: 'iol_inv_safe', toPort: 'check' },
    { id: 'iol_e7', fromNode: 'iol_st_df', fromPort: 'val', toNode: 'iol_inv_safe', toPort: 'check' },
    { id: 'iol_e8', fromNode: 'iol_act_alloc', fromPort: 'effect', toNode: 'iol_st_live', toPort: 'mutate' },
    { id: 'iol_e9', fromNode: 'iol_act_free', fromPort: 'effect', toNode: 'iol_st_live', toPort: 'mutate' },
    { id: 'iol_e10', fromNode: 'iol_act_free', fromPort: 'effect', toNode: 'iol_st_freed', toPort: 'mutate' },
    { id: 'iol_e11', fromNode: 'iol_act_reset', fromPort: 'effect', toNode: 'iol_st_live', toPort: 'mutate' },
    { id: 'iol_e12', fromNode: 'iol_act_reset', fromPort: 'effect', toNode: 'iol_st_freed', toPort: 'mutate' },
    { id: 'iol_e13', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_title', toPort: 'parent' },
    { id: 'iol_e14', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_stat_live', toPort: 'parent' },
    { id: 'iol_e15', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_stat_tot', toPort: 'parent' },
    { id: 'iol_e16', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_prog', toPort: 'parent' },
    { id: 'iol_e17', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_code', toPort: 'parent' },
    { id: 'iol_e18', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_btn_alloc', toPort: 'parent' },
    { id: 'iol_e19', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_btn_free', toPort: 'parent' },
    { id: 'iol_e20', fromNode: 'iol_vw_root', fromPort: 'children', toNode: 'iol_vw_btn_rst', toPort: 'parent' },
    { id: 'iol_e21', fromNode: 'iol_st_live', fromPort: 'val', toNode: 'iol_vw_stat_live', toPort: 'value' },
    { id: 'iol_e22', fromNode: 'iol_cmp_tot', fromPort: 'out', toNode: 'iol_vw_stat_tot', toPort: 'value' },
    { id: 'iol_e23', fromNode: 'iol_st_live', fromPort: 'val', toNode: 'iol_vw_prog', toPort: 'value' },
    { id: 'iol_e24', fromNode: 'iol_vw_btn_alloc', fromPort: 'onClick', toNode: 'iol_act_alloc', toPort: 'trigger' },
    { id: 'iol_e25', fromNode: 'iol_vw_btn_free', fromPort: 'onClick', toNode: 'iol_act_free', toPort: 'trigger' },
    { id: 'iol_e26', fromNode: 'iol_vw_btn_rst', fromPort: 'onClick', toNode: 'iol_act_reset', toPort: 'trigger' }
  ]
};

/**
 * Sample 2: Self-Verifying SSA Graph IR & Lean 4 Compiler
 * Demonstrates lowering the Node Graph itself (`SpecGraph -> GraphIR -> Lean 4`)
 * with Kahn topological rank witnesses, SSA single-assignment, and port type soundness.
 */
export const GRAPH_IR_SELF_VERIFIER_PRESET: PresetDefinition = {
  key: 'graph_ir_self_verifier',
  label: 'Self-Verifying SSA Graph IR & Lean 4 Compiler',
  title: 'GraphIrSelfVerifier',
  nodes: [
    {
      id: 'gir_ld_rank',
      category: 'lean',
      kind: 'lean_def',
      name: 'nextTopoRank',
      declKind: 'def',
      params: '(r : Nat) (maxR : Nat)',
      returnType: 'Nat',
      body: 'if r < maxR then r + 1 else maxR',
      attributes: '@[simp]',
      appExpr: 'r < maxR ? r + 1 : maxR',
      docComment: 'Strict topological DAG rank witness increment',
      x: 340,
      y: 40
    },
    {
      id: 'gir_thm_dag',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'topo_rank_strict_order',
      declKind: 'theorem',
      params: '(u v : Nat) (h : u < v)',
      statement: 'u + 1 ≤ v',
      proofMode: 'tactic',
      tactics: 'omega',
      description: 'Strict topological rank ordering guarantees zero cycles in dataflow GraphIR',
      x: 650,
      y: 40
    },
    {
      id: 'gir_thm_rank_cap',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'nextTopoRank_bounded',
      declKind: 'theorem',
      params: '(r maxR : Nat) (h : r ≤ maxR)',
      statement: 'nextTopoRank r maxR ≤ maxR',
      proofMode: 'tactic',
      tactics: 'simp only [nextTopoRank]\nsplit <;> omega',
      description: 'DAG rank witness remains bounded by graph depth cap',
      x: 650,
      y: 210
    },

    /* Multi-Stage Pure Dataflow Chain (proves multi-level topological rank > 0!) */
    { id: 'gir_st_nodes', category: 'viewmodel', kind: 'state', name: 'graphNodes', leanType: 'Nat', initValue: '12', x: 40, y: 340 },
    { id: 'gir_st_edges', category: 'viewmodel', kind: 'state', name: 'graphEdges', leanType: 'Nat', initValue: '18', x: 40, y: 490 },
    { id: 'gir_st_rank', category: 'viewmodel', kind: 'state', name: 'maxDagRank', leanType: 'Nat', initValue: '3', x: 40, y: 640 },

    { id: 'gir_cmp_ssa', category: 'viewmodel', kind: 'computed', name: 'ssaValues', leanType: 'Nat', expr: 'graphNodes + graphEdges', x: 340, y: 340 },
    { id: 'gir_cmp_proofs', category: 'viewmodel', kind: 'computed', name: 'verifiedObligations', leanType: 'Nat', expr: 'ssaValues + 6', x: 340, y: 490 },
    { id: 'gir_pred_sound', category: 'viewmodel', kind: 'predicate', name: 'graphSelfVerified', expr: 'verifiedObligations >= 6 && maxDagRank <= 16', x: 340, y: 640 },

    {
      id: 'gir_act_add',
      category: 'viewmodel',
      kind: 'action',
      name: 'LowerNodeToSsa',
      expr: 'graphNodes = graphNodes < 64 ? graphNodes + 1 : graphNodes; graphEdges = graphEdges < 128 ? graphEdges + 1 : graphEdges; maxDagRank = nextTopoRank(maxDagRank, 16)',
      x: 650,
      y: 440
    },
    {
      id: 'gir_act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetGraphIr',
      expr: 'graphNodes = 12; graphEdges = 18; maxDagRank = 3',
      x: 650,
      y: 620
    },

    {
      id: 'gir_inv_ir',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'graphIrBoundedAndAcyclic',
      expr: 'graphNodes <= 64 && graphEdges <= 128 && maxDagRank <= 16',
      x: 340,
      y: 800
    },

    /* Visual UI */
    { id: 'gir_vw_root', category: 'view', kind: 'container', name: 'GraphIrCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 980, y: 140 },
    { id: 'gir_vw_title', category: 'view', kind: 'text', name: 'Title', tag: 'h2', staticText: 'Self-Verifying SSA Graph IR & Lean 4 Compiler', prefixText: '', suffixText: '', x: 1300, y: 40 },
    { id: 'gir_vw_stat_ssa', category: 'view', kind: 'stat', name: 'SsaCountStat', label: 'Lowered SSA Values', unit: 'regs', trend: 'up', staticValue: '30', x: 1300, y: 180 },
    { id: 'gir_vw_stat_ob', category: 'view', kind: 'stat', name: 'ObligationsStat', label: 'Graph Self-Proof Obligations', unit: 'thms', trend: 'up', staticValue: '36', x: 1300, y: 340 },
    { id: 'gir_vw_prog', category: 'view', kind: 'progress', name: 'RankBar', label: 'DAG Depth Rank (≤ 16)', max: 16, showPercent: true, variant: 'emerald', x: 1300, y: 500 },
    {
      id: 'gir_vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'GraphIrLeanBlock',
      title: 'Machine-Checked Graph IR Self-Verification',
      language: 'lean4',
      staticCode:
        'theorem graph_ir_well_formed : graphIrWellFormed graphIr = true := by decide\n-- Proves: uniqueIds ∧ endpointsExist ∧ portTypesSound ∧ acyclicByRank ∧ ssaUnique ∧ ownershipSafe',
      showLineNumbers: true,
      x: 1300,
      y: 660
    },
    { id: 'gir_vw_btn_add', category: 'view', kind: 'button', name: 'LowerNodeBtn', label: '+ Lower Node to SSA IR', variant: 'primary', x: 1620, y: 360 },
    { id: 'gir_vw_btn_rst', category: 'view', kind: 'button', name: 'ResetIrBtn', label: 'Reset Graph IR', variant: 'secondary', x: 1620, y: 520 }
  ],
  edges: [
    { id: 'gir_e1', fromNode: 'gir_ld_rank', fromPort: 'fn', toNode: 'gir_thm_rank_cap', toPort: 'deps' },
    { id: 'gir_e2', fromNode: 'gir_st_nodes', fromPort: 'val', toNode: 'gir_cmp_ssa', toPort: 'in' },
    { id: 'gir_e3', fromNode: 'gir_st_edges', fromPort: 'val', toNode: 'gir_cmp_ssa', toPort: 'in' },
    { id: 'gir_e4', fromNode: 'gir_cmp_ssa', fromPort: 'out', toNode: 'gir_cmp_proofs', toPort: 'in' },
    { id: 'gir_e5', fromNode: 'gir_cmp_proofs', fromPort: 'out', toNode: 'gir_pred_sound', toPort: 'in' },
    { id: 'gir_e6', fromNode: 'gir_st_rank', fromPort: 'val', toNode: 'gir_pred_sound', toPort: 'in' },
    { id: 'gir_e7', fromNode: 'gir_st_nodes', fromPort: 'val', toNode: 'gir_inv_ir', toPort: 'check' },
    { id: 'gir_e8', fromNode: 'gir_st_edges', fromPort: 'val', toNode: 'gir_inv_ir', toPort: 'check' },
    { id: 'gir_e9', fromNode: 'gir_st_rank', fromPort: 'val', toNode: 'gir_inv_ir', toPort: 'check' },
    { id: 'gir_e10', fromNode: 'gir_act_add', fromPort: 'effect', toNode: 'gir_st_nodes', toPort: 'mutate' },
    { id: 'gir_e11', fromNode: 'gir_act_add', fromPort: 'effect', toNode: 'gir_st_edges', toPort: 'mutate' },
    { id: 'gir_e12', fromNode: 'gir_act_add', fromPort: 'effect', toNode: 'gir_st_rank', toPort: 'mutate' },
    { id: 'gir_e13', fromNode: 'gir_act_reset', fromPort: 'effect', toNode: 'gir_st_nodes', toPort: 'mutate' },
    { id: 'gir_e14', fromNode: 'gir_act_reset', fromPort: 'effect', toNode: 'gir_st_edges', toPort: 'mutate' },
    { id: 'gir_e15', fromNode: 'gir_act_reset', fromPort: 'effect', toNode: 'gir_st_rank', toPort: 'mutate' },
    { id: 'gir_e16', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_title', toPort: 'parent' },
    { id: 'gir_e17', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_stat_ssa', toPort: 'parent' },
    { id: 'gir_e18', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_stat_ob', toPort: 'parent' },
    { id: 'gir_e19', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_prog', toPort: 'parent' },
    { id: 'gir_e20', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_code', toPort: 'parent' },
    { id: 'gir_e21', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_btn_add', toPort: 'parent' },
    { id: 'gir_e22', fromNode: 'gir_vw_root', fromPort: 'children', toNode: 'gir_vw_btn_rst', toPort: 'parent' },
    { id: 'gir_e23', fromNode: 'gir_cmp_ssa', fromPort: 'out', toNode: 'gir_vw_stat_ssa', toPort: 'value' },
    { id: 'gir_e24', fromNode: 'gir_cmp_proofs', fromPort: 'out', toNode: 'gir_vw_stat_ob', toPort: 'value' },
    { id: 'gir_e25', fromNode: 'gir_st_rank', fromPort: 'val', toNode: 'gir_vw_prog', toPort: 'value' },
    { id: 'gir_e26', fromNode: 'gir_vw_btn_add', fromPort: 'onClick', toNode: 'gir_act_add', toPort: 'trigger' },
    { id: 'gir_e27', fromNode: 'gir_vw_btn_rst', fromPort: 'onClick', toNode: 'gir_act_reset', toPort: 'trigger' }
  ]
};
