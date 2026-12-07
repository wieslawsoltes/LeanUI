import type { PresetDefinition } from '../types.js';

/**
 * Sample 1: Alive2 / Lean-MLIR BitVec 64 Translation Validation Lab
 * Models pass refinement (`src ⊑ tgt`), certified InstCombine peephole rewrites,
 * and zero-miscompilation invariants proved directly in Lean 4 (`BitVec 64` + `omega`).
 */
export const LLVM_ALIVE2_TRANSLATION_VALIDATION_LAB_PRESET: PresetDefinition = {
  key: 'llvm_alive2_translation_validation_lab',
  label: 'LLVM Alive2 BitVec 64 Translation Validation Lab',
  title: 'LlvmAlive2TranslationValidationLab',
  nodes: [
    {
      id: 'atv_lt_val',
      category: 'lean',
      kind: 'lean_type',
      name: 'PoisonLattice',
      declKind: 'inductive',
      typeParams: '',
      body: '| poison\n| defined (v : BitVec 64)',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Alive2 / Lean-MLIR poison value lattice for BitVec 64 refinement (src ⊑ tgt)',
      x: 40,
      y: 40
    },
    {
      id: 'atv_ld_opt',
      category: 'lean',
      kind: 'lean_def',
      name: 'applyPeepholeGain',
      declKind: 'def',
      params: '(ops : Nat)',
      returnType: 'Nat',
      body: 'if ops > 2 then ops - 1 else ops',
      attributes: '@[simp]',
      appExpr: 'ops > 2 ? ops - 1 : ops',
      docComment: 'Monotonic instruction count reduction from a certified InstCombine rewrite',
      x: 340,
      y: 40
    },
    {
      id: 'atv_thm_add_zero',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'peephole_add_zero_bv64',
      declKind: 'theorem',
      params: '(x : BitVec 64)',
      statement: 'x + 0#64 = x',
      proofMode: 'tactic',
      tactics: 'simp',
      description: 'Universal BitVec 64 additive identity rewrite (add i64 %x, 0 -> %x)',
      x: 650,
      y: 40
    },
    {
      id: 'atv_thm_mul_shl',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'peephole_mul_two_shl_bv64',
      declKind: 'theorem',
      params: '(x : BitVec 64)',
      statement: 'x * 2#64 = x <<< 1',
      proofMode: 'tactic',
      tactics: 'rw [BitVec.shiftLeft_eq_mul_twoPow]\nrfl',
      description: 'Universal BitVec 64 strength reduction (mul i64 %x, 2 -> shl i64 %x, 1)',
      x: 650,
      y: 210
    },
    {
      id: 'atv_thm_xor_self',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'peephole_xor_self_bv64',
      declKind: 'theorem',
      params: '(x : BitVec 64)',
      statement: 'x ^^^ x = 0#64',
      proofMode: 'tactic',
      tactics: 'simp',
      description: 'Universal BitVec 64 self-XOR cancellation (xor i64 %x, %x -> 0)',
      x: 960,
      y: 40
    },

    /* Translation Validation ViewModel */
    { id: 'atv_st_before', category: 'viewmodel', kind: 'state', name: 'opsBefore', leanType: 'Nat', initValue: '24', x: 40, y: 340 },
    { id: 'atv_st_after', category: 'viewmodel', kind: 'state', name: 'opsAfter', leanType: 'Nat', initValue: '18', x: 40, y: 490 },
    { id: 'atv_st_hits', category: 'viewmodel', kind: 'state', name: 'peepholeHits', leanType: 'Nat', initValue: '6', x: 40, y: 640 },
    { id: 'atv_st_misc', category: 'viewmodel', kind: 'state', name: 'miscompiles', leanType: 'Nat', initValue: '0', x: 40, y: 790 },

    { id: 'atv_cmp_saved', category: 'viewmodel', kind: 'computed', name: 'opsEliminated', leanType: 'Nat', expr: 'opsBefore >= opsAfter ? opsBefore - opsAfter : 0', x: 340, y: 340 },
    { id: 'atv_pred_sound', category: 'viewmodel', kind: 'predicate', name: 'refinementSound', expr: 'opsAfter <= opsBefore && miscompiles == 0', x: 340, y: 490 },

    {
      id: 'atv_act_inst',
      category: 'viewmodel',
      kind: 'action',
      name: 'RunInstCombine',
      expr: 'opsAfter = applyPeepholeGain(opsAfter); peepholeHits = opsAfter > 2 ? peepholeHits + 1 : peepholeHits',
      x: 650,
      y: 400
    },
    {
      id: 'atv_act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetBaseline',
      expr: 'opsBefore = 24; opsAfter = 24; peepholeHits = 0; miscompiles = 0',
      x: 650,
      y: 560
    },

    {
      id: 'atv_inv_sound',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'translationValidationSound',
      expr: 'opsAfter <= opsBefore && miscompiles == 0',
      x: 340,
      y: 660
    },
    {
      id: 'atv_rule_hoare',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'hoare_instcombine_refines',
      ruleKind: 'transition',
      targetActionName: 'RunInstCombine',
      preconditionExpr: 'opsAfter <= opsBefore && miscompiles == 0',
      expr: 'opsAfter <= opsBefore && miscompiles == 0',
      description: 'Hoare triple proving RunInstCombine monotonically refines SSA ops with zero miscompilations',
      x: 650,
      y: 720
    },

    /* Declarative UI */
    { id: 'atv_vw_root', category: 'view', kind: 'container', name: 'Alive2TvWorkbench', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 340 },
    { id: 'atv_vw_hdr', category: 'view', kind: 'text', name: 'Header', tag: 'h2', staticText: 'Alive2 / Lean-MLIR BitVec 64 Translation Validation', prefixText: '', suffixText: '', x: 1240, y: 280 },
    { id: 'atv_vw_ops', category: 'view', kind: 'text', name: 'OpsMetric', tag: 'p', staticText: '', prefixText: 'Optimized SSA Ops: ', suffixText: ' instructions (src ⊑ tgt)', x: 1240, y: 400 },
    { id: 'atv_vw_saved', category: 'view', kind: 'text', name: 'SavedMetric', tag: 'p', staticText: '', prefixText: 'Certified Peephole Savings: -', suffixText: ' ops eliminated', x: 1240, y: 520 },
    { id: 'atv_vw_btn1', category: 'view', kind: 'button', name: 'RunPassBtn', label: '⚡ Apply Certified InstCombine', variant: 'primary', x: 1240, y: 640 },
    { id: 'atv_vw_btn2', category: 'view', kind: 'button', name: 'ResetBtn', label: '↺ Reset Baseline IR', variant: 'secondary', x: 1240, y: 760 },
    {
      id: 'atv_vw_code',
      category: 'view',
      kind: 'code_block',
      name: 'PeepholeIrSnippet',
      title: 'peephole_tv_showcase.ll',
      language: 'lean4',
      staticCode: 'theorem peephole_mul_two_shl (x : BitVec 64) : x * 2#64 = x <<< 1 := by\n  rw [BitVec.shiftLeft_eq_mul_twoPow]; rfl',
      showLineNumbers: true,
      x: 1520,
      y: 440
    }
  ],
  edges: [
    { id: 'atv_e1', fromNode: 'atv_st_before', fromPort: 'val', toNode: 'atv_cmp_saved', toPort: 'in' },
    { id: 'atv_e2', fromNode: 'atv_st_after', fromPort: 'val', toNode: 'atv_cmp_saved', toPort: 'in' },
    { id: 'atv_e3', fromNode: 'atv_st_after', fromPort: 'val', toNode: 'atv_inv_sound', toPort: 'check' },
    { id: 'atv_e4', fromNode: 'atv_st_misc', fromPort: 'val', toNode: 'atv_inv_sound', toPort: 'check' },
    { id: 'atv_e5', fromNode: 'atv_vw_root', fromPort: 'children', toNode: 'atv_vw_hdr', toPort: 'parent' },
    { id: 'atv_e6', fromNode: 'atv_vw_root', fromPort: 'children', toNode: 'atv_vw_ops', toPort: 'parent' },
    { id: 'atv_e7', fromNode: 'atv_vw_root', fromPort: 'children', toNode: 'atv_vw_saved', toPort: 'parent' },
    { id: 'atv_e8', fromNode: 'atv_vw_root', fromPort: 'children', toNode: 'atv_vw_btn1', toPort: 'parent' },
    { id: 'atv_e9', fromNode: 'atv_vw_root', fromPort: 'children', toNode: 'atv_vw_btn2', toPort: 'parent' },
    { id: 'atv_e10', fromNode: 'atv_vw_root', fromPort: 'children', toNode: 'atv_vw_code', toPort: 'parent' },
    { id: 'atv_e11', fromNode: 'atv_st_after', fromPort: 'val', toNode: 'atv_vw_ops', toPort: 'text' },
    { id: 'atv_e12', fromNode: 'atv_cmp_saved', fromPort: 'out', toNode: 'atv_vw_saved', toPort: 'text' },
    { id: 'atv_e13', fromNode: 'atv_vw_btn1', fromPort: 'onClick', toNode: 'atv_act_inst', toPort: 'trigger' },
    { id: 'atv_e14', fromNode: 'atv_vw_btn2', fromPort: 'onClick', toNode: 'atv_act_reset', toPort: 'trigger' }
  ]
};

/**
 * Sample 2: Constant-Time Cryptographic LLVM IR Non-Interference Lab
 * Models Trail of Bits CT-LLVM / SymCrypt constant-time verification:
 *   secretBranches == 0 && secretCacheIdx == 0 && secretDivs == 0
 */
export const LLVM_CONSTANT_TIME_CRYPTO_LAB_PRESET: PresetDefinition = {
  key: 'llvm_constant_time_crypto_lab',
  label: 'Constant-Time Crypto LLVM IR Verifier (CT-LLVM)',
  title: 'LlvmConstantTimeCryptoLab',
  nodes: [
    {
      id: 'ct_lt_sec',
      category: 'lean',
      kind: 'lean_type',
      name: 'SecLevel',
      declKind: 'inductive',
      typeParams: '',
      body: '| pub\n| secret',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Information-flow security lattice for constant-time cryptography',
      x: 40,
      y: 40
    },
    {
      id: 'ct_ld_sel',
      category: 'lean',
      kind: 'lean_def',
      name: 'ctSelectBv',
      declKind: 'def',
      params: '(mask a b : BitVec 64)',
      returnType: 'BitVec 64',
      body: '(a &&& mask) ||| (b &&& (~~~mask))',
      attributes: '@[simp]',
      appExpr: 'a',
      docComment: 'Branchless bitwise constant-time select immune to branch-predictor side channels',
      x: 340,
      y: 40
    },
    {
      id: 'ct_thm_zero_mask',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'ctSelect_zero_mask',
      declKind: 'theorem',
      params: '(a b : BitVec 64)',
      statement: 'ctSelectBv 0#64 a b = b',
      proofMode: 'tactic',
      tactics: 'unfold ctSelectBv\nrw [BitVec.and_zero, BitVec.zero_or, BitVec.not_zero, BitVec.and_allOnes]',
      description: 'When mask = 0, branchless constant-time select returns b without branching',
      x: 650,
      y: 40
    },
    {
      id: 'ct_thm_allones_mask',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'ctSelect_allones_mask',
      declKind: 'theorem',
      params: '(a b : BitVec 64)',
      statement: 'ctSelectBv (BitVec.allOnes 64) a b = a',
      proofMode: 'tactic',
      tactics: 'unfold ctSelectBv\nrw [BitVec.and_allOnes, BitVec.not_allOnes, BitVec.and_zero, BitVec.or_zero]',
      description: 'When mask = allOnes 64, branchless constant-time select returns a without branching',
      x: 650,
      y: 210
    },

    /* Constant-Time Audit ViewModel */
    { id: 'ct_st_rounds', category: 'viewmodel', kind: 'state', name: 'cryptoRounds', leanType: 'Nat', initValue: '12', x: 40, y: 340 },
    { id: 'ct_st_br', category: 'viewmodel', kind: 'state', name: 'secretBranches', leanType: 'Nat', initValue: '0', x: 40, y: 490 },
    { id: 'ct_st_mem', category: 'viewmodel', kind: 'state', name: 'secretCacheIdx', leanType: 'Nat', initValue: '0', x: 40, y: 640 },
    { id: 'ct_st_div', category: 'viewmodel', kind: 'state', name: 'secretDivs', leanType: 'Nat', initValue: '0', x: 40, y: 790 },

    { id: 'ct_cmp_leaks', category: 'viewmodel', kind: 'computed', name: 'totalSideChannelLeaks', leanType: 'Nat', expr: 'secretBranches + secretCacheIdx + secretDivs', x: 340, y: 340 },
    { id: 'ct_pred_ok', category: 'viewmodel', kind: 'predicate', name: 'isConstantTime', expr: 'secretBranches == 0 && secretCacheIdx == 0 && secretDivs == 0', x: 340, y: 490 },

    {
      id: 'ct_act_round',
      category: 'viewmodel',
      kind: 'action',
      name: 'ExecuteMaskRound',
      expr: 'cryptoRounds = cryptoRounds < 64 ? cryptoRounds + 1 : cryptoRounds',
      x: 650,
      y: 400
    },
    {
      id: 'ct_act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetCipherRounds',
      expr: 'cryptoRounds = 12; secretBranches = 0; secretCacheIdx = 0; secretDivs = 0',
      x: 650,
      y: 560
    },

    {
      id: 'ct_inv_ni',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'constantTimeNonInterference',
      expr: 'cryptoRounds <= 64 && secretBranches == 0 && secretCacheIdx == 0 && secretDivs == 0',
      x: 340,
      y: 660
    },
    {
      id: 'ct_rule_hoare',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'hoare_mask_round_ct',
      ruleKind: 'transition',
      targetActionName: 'ExecuteMaskRound',
      preconditionExpr: 'cryptoRounds <= 64 && secretBranches == 0 && secretCacheIdx == 0 && secretDivs == 0',
      expr: 'cryptoRounds <= 64 && secretBranches == 0 && secretCacheIdx == 0 && secretDivs == 0',
      description: 'Hoare triple proving branchless cipher rounds preserve constant-time non-interference',
      x: 650,
      y: 720
    },

    /* Declarative UI */
    { id: 'ct_vw_root', category: 'view', kind: 'container', name: 'CryptoCtCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 340 },
    { id: 'ct_vw_hdr', category: 'view', kind: 'text', name: 'Title', tag: 'h2', staticText: 'Constant-Time Crypto LLVM IR Verifier', prefixText: '', suffixText: '', x: 1240, y: 280 },
    { id: 'ct_vw_rounds', category: 'view', kind: 'text', name: 'RoundsText', tag: 'p', staticText: '', prefixText: 'Verified Branchless Rounds: ', suffixText: ' / 64', x: 1240, y: 400 },
    { id: 'ct_vw_leaks', category: 'view', kind: 'text', name: 'LeaksText', tag: 'p', staticText: '', prefixText: 'Timing / Cache Side-Channel Leaks: ', suffixText: ' (LLVM013-015)', x: 1240, y: 520 },
    { id: 'ct_vw_btn1', category: 'view', kind: 'button', name: 'StepRoundBtn', label: '🛡 Run Branchless Cipher Round', variant: 'primary', x: 1240, y: 640 },
    { id: 'ct_vw_btn2', category: 'view', kind: 'button', name: 'ResetBtn', label: '↺ Reset Audit', variant: 'secondary', x: 1240, y: 760 }
  ],
  edges: [
    { id: 'ct_e1', fromNode: 'ct_st_br', fromPort: 'val', toNode: 'ct_cmp_leaks', toPort: 'in' },
    { id: 'ct_e2', fromNode: 'ct_st_mem', fromPort: 'val', toNode: 'ct_cmp_leaks', toPort: 'in' },
    { id: 'ct_e3', fromNode: 'ct_st_div', fromPort: 'val', toNode: 'ct_cmp_leaks', toPort: 'in' },
    { id: 'ct_e4', fromNode: 'ct_st_br', fromPort: 'val', toNode: 'ct_inv_ni', toPort: 'check' },
    { id: 'ct_e5', fromNode: 'ct_st_mem', fromPort: 'val', toNode: 'ct_inv_ni', toPort: 'check' },
    { id: 'ct_e6', fromNode: 'ct_vw_root', fromPort: 'children', toNode: 'ct_vw_hdr', toPort: 'parent' },
    { id: 'ct_e7', fromNode: 'ct_vw_root', fromPort: 'children', toNode: 'ct_vw_rounds', toPort: 'parent' },
    { id: 'ct_e8', fromNode: 'ct_vw_root', fromPort: 'children', toNode: 'ct_vw_leaks', toPort: 'parent' },
    { id: 'ct_e9', fromNode: 'ct_vw_root', fromPort: 'children', toNode: 'ct_vw_btn1', toPort: 'parent' },
    { id: 'ct_e10', fromNode: 'ct_vw_root', fromPort: 'children', toNode: 'ct_vw_btn2', toPort: 'parent' },
    { id: 'ct_e11', fromNode: 'ct_st_rounds', fromPort: 'val', toNode: 'ct_vw_rounds', toPort: 'text' },
    { id: 'ct_e12', fromNode: 'ct_cmp_leaks', fromPort: 'out', toNode: 'ct_vw_leaks', toPort: 'text' },
    { id: 'ct_e13', fromNode: 'ct_vw_btn1', fromPort: 'onClick', toNode: 'ct_act_round', toPort: 'trigger' },
    { id: 'ct_e14', fromNode: 'ct_vw_btn2', fromPort: 'onClick', toNode: 'ct_act_reset', toPort: 'trigger' }
  ]
};

/**
 * Sample 3: Linux eBPF & Hard Real-Time WCET / Stack-Budget Verifier
 * Enforces 512-byte Linux eBPF stack ceiling, zero dynamic heap, acyclic DAG CFG,
 * and deterministic WCET cycle budget (<= 4096 cycles) verified in Lean 4.
 */
export const LLVM_EBPF_WCET_EMBEDDED_VERIFIER_PRESET: PresetDefinition = {
  key: 'llvm_ebpf_wcet_embedded_verifier',
  label: 'eBPF & Hard Real-Time WCET Stack Verifier',
  title: 'LlvmEbpfWcetEmbeddedVerifier',
  nodes: [
    {
      id: 'ebpf_lt_verdict',
      category: 'lean',
      kind: 'lean_type',
      name: 'XdpAction',
      declKind: 'inductive',
      typeParams: '',
      body: '| aborted\n| drop\n| pass\n| tx',
      derivingList: 'Repr, BEq, DecidableEq',
      docComment: 'Linux kernel eBPF XDP deterministic packet action verdict',
      x: 40,
      y: 40
    },
    {
      id: 'ebpf_ld_alloc',
      category: 'lean',
      kind: 'lean_def',
      name: 'boundedStackPush',
      declKind: 'def',
      params: '(cur delta : Nat)',
      returnType: 'Nat',
      body: 'if cur + delta ≤ 512 then cur + delta else cur',
      attributes: '@[simp]',
      appExpr: 'cur + delta <= 512 ? cur + delta : cur',
      docComment: 'eBPF 512-byte stack-frame reservation guarded by hard kernel ceiling',
      x: 340,
      y: 40
    },
    {
      id: 'ebpf_thm_stack',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'ebpf_stack_never_overflows_512',
      declKind: 'theorem',
      params: '(cur delta : Nat) (h : cur ≤ 512)',
      statement: 'boundedStackPush cur delta ≤ 512',
      proofMode: 'tactic',
      tactics: 'simp only [boundedStackPush]\nsplit <;> omega',
      description: 'Proves Linux eBPF 512-byte stack ceiling can never be breached',
      x: 650,
      y: 40
    },
    {
      id: 'ebpf_thm_wcet',
      category: 'lean',
      kind: 'lean_theorem',
      name: 'wcet_headroom_nonneg',
      declKind: 'theorem',
      params: '(cyc : Nat) (h : cyc ≤ 4096)',
      statement: 'cyc + (4096 - cyc) = 4096',
      proofMode: 'tactic',
      tactics: 'omega',
      description: 'WCET used cycles plus remaining real-time headroom equals deterministic deadline',
      x: 650,
      y: 210
    },

    /* eBPF / WCET Resource ViewModel */
    { id: 'ebpf_st_stack', category: 'viewmodel', kind: 'state', name: 'stackBytes', leanType: 'Nat', initValue: '64', x: 40, y: 340 },
    { id: 'ebpf_st_wcet', category: 'viewmodel', kind: 'state', name: 'wcetCycles', leanType: 'Nat', initValue: '128', x: 40, y: 490 },
    { id: 'ebpf_st_heap', category: 'viewmodel', kind: 'state', name: 'heapCalls', leanType: 'Nat', initValue: '0', x: 40, y: 640 },
    { id: 'ebpf_st_loops', category: 'viewmodel', kind: 'state', name: 'unboundedLoops', leanType: 'Nat', initValue: '0', x: 40, y: 790 },

    { id: 'ebpf_cmp_free', category: 'viewmodel', kind: 'computed', name: 'stackHeadroomBytes', leanType: 'Nat', expr: '512 >= stackBytes ? 512 - stackBytes : 0', x: 340, y: 340 },
    { id: 'ebpf_pred_ok', category: 'viewmodel', kind: 'predicate', name: 'ebpfKernelAccepted', expr: 'stackBytes <= 512 && wcetCycles <= 4096 && heapCalls == 0 && unboundedLoops == 0', x: 340, y: 490 },

    {
      id: 'ebpf_act_stage',
      category: 'viewmodel',
      kind: 'action',
      name: 'AddFilterStage',
      expr: 'stackBytes = boundedStackPush(stackBytes, 32)',
      x: 650,
      y: 400
    },
    {
      id: 'ebpf_act_wcet',
      category: 'viewmodel',
      kind: 'action',
      name: 'ProfileWcetPass',
      expr: 'wcetCycles = wcetCycles + 48 <= 4096 ? wcetCycles + 48 : wcetCycles',
      x: 650,
      y: 490
    },
    {
      id: 'ebpf_act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetPacketFilter',
      expr: 'stackBytes = 64; wcetCycles = 128; heapCalls = 0; unboundedLoops = 0',
      x: 650,
      y: 590
    },

    {
      id: 'ebpf_inv_policy',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'ebpfWcetBudgetSafe',
      expr: 'stackBytes <= 512 && wcetCycles <= 4096 && heapCalls == 0 && unboundedLoops == 0',
      x: 340,
      y: 660
    },
    {
      id: 'ebpf_rule_hoare',
      category: 'viewmodel',
      kind: 'proof_rule',
      name: 'hoare_filter_stage_wcet',
      ruleKind: 'transition',
      targetActionName: 'AddFilterStage',
      preconditionExpr: 'stackBytes <= 512 && wcetCycles <= 4096 && heapCalls == 0 && unboundedLoops == 0',
      expr: 'stackBytes <= 512 && wcetCycles <= 4096 && heapCalls == 0 && unboundedLoops == 0',
      description: 'Hoare triple proving adding an XDP filter stage preserves 512B stack & 4096-cycle WCET limits',
      x: 650,
      y: 720
    },

    /* Declarative UI */
    { id: 'ebpf_vw_root', category: 'view', kind: 'container', name: 'EbpfWcetCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 340 },
    { id: 'ebpf_vw_hdr', category: 'view', kind: 'text', name: 'Title', tag: 'h2', staticText: 'Linux eBPF & Hard Real-Time WCET Verifier', prefixText: '', suffixText: '', x: 1240, y: 280 },
    { id: 'ebpf_vw_stack', category: 'view', kind: 'text', name: 'StackText', tag: 'p', staticText: '', prefixText: 'Static Stack Frame: ', suffixText: ' B / 512 B (eBPF Ceiling)', x: 1240, y: 400 },
    { id: 'ebpf_vw_wcet', category: 'view', kind: 'text', name: 'WcetText', tag: 'p', staticText: '', prefixText: 'DAG WCET Upper Bound: ', suffixText: ' / 4096 cycles', x: 1240, y: 520 },
    { id: 'ebpf_vw_btn1', category: 'view', kind: 'button', name: 'AddStageBtn', label: '⏱ Add Bounded XDP Stage (+32B / +48 cyc)', variant: 'primary', x: 1240, y: 640 },
    { id: 'ebpf_vw_btn2', category: 'view', kind: 'button', name: 'ResetBtn', label: '↺ Reset XDP Filter', variant: 'secondary', x: 1240, y: 760 }
  ],
  edges: [
    { id: 'ebpf_e1', fromNode: 'ebpf_st_stack', fromPort: 'val', toNode: 'ebpf_cmp_free', toPort: 'in' },
    { id: 'ebpf_e2', fromNode: 'ebpf_st_stack', fromPort: 'val', toNode: 'ebpf_inv_policy', toPort: 'check' },
    { id: 'ebpf_e3', fromNode: 'ebpf_st_wcet', fromPort: 'val', toNode: 'ebpf_inv_policy', toPort: 'check' },
    { id: 'ebpf_e4', fromNode: 'ebpf_st_heap', fromPort: 'val', toNode: 'ebpf_inv_policy', toPort: 'check' },
    { id: 'ebpf_e5', fromNode: 'ebpf_vw_root', fromPort: 'children', toNode: 'ebpf_vw_hdr', toPort: 'parent' },
    { id: 'ebpf_e6', fromNode: 'ebpf_vw_root', fromPort: 'children', toNode: 'ebpf_vw_stack', toPort: 'parent' },
    { id: 'ebpf_e7', fromNode: 'ebpf_vw_root', fromPort: 'children', toNode: 'ebpf_vw_wcet', toPort: 'parent' },
    { id: 'ebpf_e8', fromNode: 'ebpf_vw_root', fromPort: 'children', toNode: 'ebpf_vw_btn1', toPort: 'parent' },
    { id: 'ebpf_e9', fromNode: 'ebpf_vw_root', fromPort: 'children', toNode: 'ebpf_vw_btn2', toPort: 'parent' },
    { id: 'ebpf_e10', fromNode: 'ebpf_st_stack', fromPort: 'val', toNode: 'ebpf_vw_stack', toPort: 'text' },
    { id: 'ebpf_e11', fromNode: 'ebpf_st_wcet', fromPort: 'val', toNode: 'ebpf_vw_wcet', toPort: 'text' },
    { id: 'ebpf_e12', fromNode: 'ebpf_vw_btn1', fromPort: 'onClick', toNode: 'ebpf_act_stage', toPort: 'trigger' },
    { id: 'ebpf_e13', fromNode: 'ebpf_vw_btn2', fromPort: 'onClick', toNode: 'ebpf_act_reset', toPort: 'trigger' }
  ]
};
