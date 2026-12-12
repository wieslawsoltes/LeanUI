import type { PresetDefinition } from '../types.js';

/**
 * 2 Flagship Raw LLVM IR (.ll), SSA Optimization Pass Pipeline & Multi-Arch Native/WASM32 Sample Projects.
 */

export const LLVM_IR_COMPILER_WORKBENCH_PRESET: PresetDefinition = {
  key: 'llvm_ir_compiler_workbench',
  label: 'Raw LLVM IR SSA & Pass Workbench',
  title: 'LlvmIrCompilerWorkbench',
  nodes: [
    { id: 'st_regs', category: 'viewmodel', kind: 'state', name: 'registersAllocated', leanType: 'Nat', initValue: '4', x: 40, y: 40 },
    { id: 'st_max_regs', category: 'viewmodel', kind: 'state', name: 'maxRegisters', leanType: 'Nat', initValue: '16', x: 40, y: 170 },
    { id: 'st_instrs', category: 'viewmodel', kind: 'state', name: 'instructionsEmitted', leanType: 'Nat', initValue: '24', x: 40, y: 300 },
    { id: 'st_folded', category: 'viewmodel', kind: 'state', name: 'constFoldedCount', leanType: 'Nat', initValue: '0', x: 40, y: 430 },
    { id: 'st_opt', category: 'viewmodel', kind: 'state', name: 'optLevel', leanType: 'Nat', initValue: '2', x: 40, y: 560 },
    { id: 'st_ssa_ok', category: 'viewmodel', kind: 'state', name: 'ssaVerified', leanType: 'Bool', initValue: 'true', x: 40, y: 690 },

    { id: 'cmp_headroom', category: 'viewmodel', kind: 'computed', name: 'freeRegisters', leanType: 'Nat', expr: 'maxRegisters - registersAllocated', x: 330, y: 90 },
    { id: 'cmp_code_bytes', category: 'viewmodel', kind: 'computed', name: 'estimatedCodeBytes', leanType: 'Nat', expr: 'instructionsEmitted * 6', x: 330, y: 225 },

    {
      id: 'act_emit',
      category: 'viewmodel',
      kind: 'action',
      name: 'EmitSsaBlock',
      expr: 'registersAllocated = registersAllocated < maxRegisters ? registersAllocated + 1 : maxRegisters; instructionsEmitted = instructionsEmitted + 4; ssaVerified = true',
      x: 330,
      y: 365
    },
    {
      id: 'act_constprop',
      category: 'viewmodel',
      kind: 'action',
      name: 'RunConstPropPass',
      expr: 'instructionsEmitted = instructionsEmitted > 6 ? instructionsEmitted - 2 : instructionsEmitted; constFoldedCount = constFoldedCount + 2; ssaVerified = true',
      x: 330,
      y: 505
    },
    {
      id: 'act_dce',
      category: 'viewmodel',
      kind: 'action',
      name: 'RunDcePass',
      expr: 'instructionsEmitted = instructionsEmitted > 4 ? instructionsEmitted - 2 : instructionsEmitted; registersAllocated = registersAllocated > 1 ? registersAllocated - 1 : registersAllocated; ssaVerified = true',
      x: 330,
      y: 645
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetPipeline',
      expr: 'registersAllocated = 4; maxRegisters = 16; instructionsEmitted = 24; constFoldedCount = 0; optLevel = 2; ssaVerified = true',
      x: 330,
      y: 785
    },

    { id: 'inv_reg_cap', category: 'viewmodel', kind: 'invariant', name: 'registersWithinArchCap', expr: 'registersAllocated <= maxRegisters', x: 640, y: 80 },
    { id: 'inv_opt_rng', category: 'viewmodel', kind: 'invariant', name: 'optLevelBounded', expr: 'optLevel <= 3', x: 640, y: 215 },
    { id: 'inv_ssa', category: 'viewmodel', kind: 'invariant', name: 'ssaMustRemainValid', expr: 'ssaVerified == true', x: 640, y: 350 },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'LlvmWorkbenchShell', tag: 'section', layout: 'col', styleVariant: 'card', x: 940, y: 200 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'LlvmTitle', tag: 'h2', staticText: 'Raw LLVM IR SSA & Pass Pipeline', prefixText: '', suffixText: '', x: 1220, y: 40 },
    { id: 'vw_regs', category: 'view', kind: 'text', name: 'RegsText', tag: 'badge', staticText: '4', prefixText: 'SSA Registers: ', suffixText: ' / 16', x: 1220, y: 155 },
    { id: 'vw_instrs', category: 'view', kind: 'text', name: 'InstrsText', tag: 'badge', staticText: '24', prefixText: 'LLVM IR Ops: ', suffixText: '', x: 1220, y: 270 },
    { id: 'vw_bytes', category: 'view', kind: 'text', name: 'BytesText', tag: 'p', staticText: '144', prefixText: 'Est. Native Size: ', suffixText: ' B', x: 1220, y: 385 },
    { id: 'vw_btn_emit', category: 'view', kind: 'button', name: 'EmitSsaBtn', label: '+ Emit SSA Block', variant: 'primary', x: 1220, y: 500 },
    { id: 'vw_btn_cp', category: 'view', kind: 'button', name: 'ConstPropBtn', label: 'Run constprop Pass', variant: 'secondary', x: 1220, y: 615 },
    { id: 'vw_btn_dce', category: 'view', kind: 'button', name: 'DceBtn', label: 'Run dce Pass', variant: 'secondary', x: 1220, y: 730 },
    { id: 'vw_btn_rst', category: 'view', kind: 'button', name: 'ResetPipeBtn', label: 'Reset IR Pipeline', variant: 'secondary', x: 1220, y: 845 }
  ],
  edges: [
    { id: 'll1', fromNode: 'st_max_regs', fromPort: 'val', toNode: 'cmp_headroom', toPort: 'in' },
    { id: 'll2', fromNode: 'st_regs', fromPort: 'val', toNode: 'cmp_headroom', toPort: 'in' },
    { id: 'll3', fromNode: 'st_instrs', fromPort: 'val', toNode: 'cmp_code_bytes', toPort: 'in' },
    { id: 'll4', fromNode: 'st_regs', fromPort: 'val', toNode: 'inv_reg_cap', toPort: 'check' },
    { id: 'll5', fromNode: 'st_max_regs', fromPort: 'val', toNode: 'inv_reg_cap', toPort: 'check' },
    { id: 'll6', fromNode: 'st_opt', fromPort: 'val', toNode: 'inv_opt_rng', toPort: 'check' },
    { id: 'll7', fromNode: 'st_ssa_ok', fromPort: 'val', toNode: 'inv_ssa', toPort: 'check' },
    { id: 'll8', fromNode: 'act_emit', fromPort: 'effect', toNode: 'st_regs', toPort: 'mutate' },
    { id: 'll9', fromNode: 'act_constprop', fromPort: 'effect', toNode: 'st_instrs', toPort: 'mutate' },
    { id: 'll10', fromNode: 'act_dce', fromPort: 'effect', toNode: 'st_instrs', toPort: 'mutate' },
    { id: 'll11', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_regs', toPort: 'mutate' },
    { id: 'll12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'll13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_regs', toPort: 'parent' },
    { id: 'll14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_instrs', toPort: 'parent' },
    { id: 'll15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_bytes', toPort: 'parent' },
    { id: 'll16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_emit', toPort: 'parent' },
    { id: 'll17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_cp', toPort: 'parent' },
    { id: 'll18', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_dce', toPort: 'parent' },
    { id: 'll19', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_rst', toPort: 'parent' },
    { id: 'll20', fromNode: 'st_regs', fromPort: 'val', toNode: 'vw_regs', toPort: 'text' },
    { id: 'll21', fromNode: 'st_instrs', fromPort: 'val', toNode: 'vw_instrs', toPort: 'text' },
    { id: 'll22', fromNode: 'cmp_code_bytes', fromPort: 'out', toNode: 'vw_bytes', toPort: 'text' },
    { id: 'll23', fromNode: 'vw_btn_emit', fromPort: 'onClick', toNode: 'act_emit', toPort: 'trigger' },
    { id: 'll24', fromNode: 'vw_btn_cp', fromPort: 'onClick', toNode: 'act_constprop', toPort: 'trigger' },
    { id: 'll25', fromNode: 'vw_btn_dce', fromPort: 'onClick', toNode: 'act_dce', toPort: 'trigger' },
    { id: 'll26', fromNode: 'vw_btn_rst', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' }
  ]
};

export const LLVM_IR_WASM_NATIVE_KERNEL_PRESET: PresetDefinition = {
  key: 'llvm_ir_wasm_native_kernel',
  label: 'LLVM IR Multi-Arch Native & WASM32 Kernel',
  title: 'LlvmIrMultiArchKernel',
  nodes: [
    { id: 'st_head', category: 'viewmodel', kind: 'state', name: 'ringHead', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
    { id: 'st_cap', category: 'viewmodel', kind: 'state', name: 'ringCapacity', leanType: 'Nat', initValue: '64', x: 40, y: 170 },
    { id: 'st_queued', category: 'viewmodel', kind: 'state', name: 'queuedFrames', leanType: 'Nat', initValue: '0', x: 40, y: 300 },
    { id: 'st_lanes', category: 'viewmodel', kind: 'state', name: 'simdLaneWidth', leanType: 'Nat', initValue: '4', x: 40, y: 430 },
    { id: 'st_safe', category: 'viewmodel', kind: 'state', name: 'boundsSafe', leanType: 'Bool', initValue: 'true', x: 40, y: 560 },

    { id: 'cmp_free', category: 'viewmodel', kind: 'computed', name: 'ringFreeSlots', leanType: 'Nat', expr: 'ringCapacity - queuedFrames', x: 330, y: 90 },

    {
      id: 'act_enq',
      category: 'viewmodel',
      kind: 'action',
      name: 'EnqueueFrame',
      expr: 'queuedFrames = queuedFrames < ringCapacity ? queuedFrames + 1 : ringCapacity; ringHead = ringHead + 1 >= ringCapacity ? 0 : ringHead + 1; boundsSafe = true',
      x: 330,
      y: 235
    },
    {
      id: 'act_deq',
      category: 'viewmodel',
      kind: 'action',
      name: 'DequeueFrame',
      expr: 'queuedFrames = queuedFrames > 0 ? queuedFrames - 1 : 0; boundsSafe = true',
      x: 330,
      y: 375
    },
    {
      id: 'act_simd',
      category: 'viewmodel',
      kind: 'action',
      name: 'ToggleSimdWidth',
      expr: 'simdLaneWidth = simdLaneWidth == 4 ? 8 : 4',
      x: 330,
      y: 515
    },
    {
      id: 'act_flush',
      category: 'viewmodel',
      kind: 'action',
      name: 'FlushRingBuffer',
      expr: 'ringHead = 0; queuedFrames = 0; boundsSafe = true',
      x: 330,
      y: 655
    },

    { id: 'inv_qcap', category: 'viewmodel', kind: 'invariant', name: 'queueWithinRingCap', expr: 'queuedFrames <= ringCapacity', x: 640, y: 80 },
    { id: 'inv_simd', category: 'viewmodel', kind: 'invariant', name: 'simdWidthValid', expr: 'simdLaneWidth == 4 || simdLaneWidth == 8', x: 640, y: 215 },
    { id: 'inv_bounds', category: 'viewmodel', kind: 'invariant', name: 'boundsNeverViolated', expr: 'boundsSafe == true', x: 640, y: 350 },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'KernelShell', tag: 'section', layout: 'col', styleVariant: 'card', x: 940, y: 200 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'KernelTitle', tag: 'h2', staticText: 'Zero-Alloc LLVM IR Native & WASM32 Kernel', prefixText: '', suffixText: '', x: 1220, y: 40 },
    { id: 'vw_q', category: 'view', kind: 'text', name: 'QueuedText', tag: 'badge', staticText: '0', prefixText: 'Queued Frames: ', suffixText: ' / 64', x: 1220, y: 155 },
    { id: 'vw_simd', category: 'view', kind: 'text', name: 'SimdText', tag: 'badge', staticText: '4', prefixText: 'SIMD Lanes: ', suffixText: 'x', x: 1220, y: 270 },
    { id: 'vw_btn_enq', category: 'view', kind: 'button', name: 'EnqueueBtn', label: '+ Enqueue Frame', variant: 'primary', x: 1220, y: 385 },
    { id: 'vw_btn_deq', category: 'view', kind: 'button', name: 'DequeueBtn', label: '- Dequeue Frame', variant: 'secondary', x: 1220, y: 500 },
    { id: 'vw_btn_simd', category: 'view', kind: 'button', name: 'SimdBtn', label: 'Toggle SIMD (4x/8x)', variant: 'secondary', x: 1220, y: 615 },
    { id: 'vw_btn_fl', category: 'view', kind: 'button', name: 'FlushBtn', label: 'Flush Ring Buffer', variant: 'secondary', x: 1220, y: 730 }
  ],
  edges: [
    { id: 'lk1', fromNode: 'st_cap', fromPort: 'val', toNode: 'cmp_free', toPort: 'in' },
    { id: 'lk2', fromNode: 'st_queued', fromPort: 'val', toNode: 'cmp_free', toPort: 'in' },
    { id: 'lk3', fromNode: 'st_queued', fromPort: 'val', toNode: 'inv_qcap', toPort: 'check' },
    { id: 'lk4', fromNode: 'st_cap', fromPort: 'val', toNode: 'inv_qcap', toPort: 'check' },
    { id: 'lk5', fromNode: 'st_lanes', fromPort: 'val', toNode: 'inv_simd', toPort: 'check' },
    { id: 'lk6', fromNode: 'st_safe', fromPort: 'val', toNode: 'inv_bounds', toPort: 'check' },
    { id: 'lk7', fromNode: 'act_enq', fromPort: 'effect', toNode: 'st_queued', toPort: 'mutate' },
    { id: 'lk8', fromNode: 'act_deq', fromPort: 'effect', toNode: 'st_queued', toPort: 'mutate' },
    { id: 'lk9', fromNode: 'act_simd', fromPort: 'effect', toNode: 'st_lanes', toPort: 'mutate' },
    { id: 'lk10', fromNode: 'act_flush', fromPort: 'effect', toNode: 'st_queued', toPort: 'mutate' },
    { id: 'lk11', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'lk12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_q', toPort: 'parent' },
    { id: 'lk13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_simd', toPort: 'parent' },
    { id: 'lk14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_enq', toPort: 'parent' },
    { id: 'lk15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_deq', toPort: 'parent' },
    { id: 'lk16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_simd', toPort: 'parent' },
    { id: 'lk17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_fl', toPort: 'parent' },
    { id: 'lk18', fromNode: 'st_queued', fromPort: 'val', toNode: 'vw_q', toPort: 'text' },
    { id: 'lk19', fromNode: 'st_lanes', fromPort: 'val', toNode: 'vw_simd', toPort: 'text' },
    { id: 'lk20', fromNode: 'vw_btn_enq', fromPort: 'onClick', toNode: 'act_enq', toPort: 'trigger' },
    { id: 'lk21', fromNode: 'vw_btn_deq', fromPort: 'onClick', toNode: 'act_deq', toPort: 'trigger' },
    { id: 'lk22', fromNode: 'vw_btn_simd', fromPort: 'onClick', toNode: 'act_simd', toPort: 'trigger' },
    { id: 'lk23', fromNode: 'vw_btn_fl', fromPort: 'onClick', toNode: 'act_flush', toPort: 'trigger' }
  ]
};
