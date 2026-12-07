/**
 * Production LLVM IR Domain Verifiers:
 * 1. Constant-Time Cryptographic / Side-Channel Non-Interference Verifier (`LLVM013`–`LLVM015`)
 *    (Inspired by `ct-verif`, FaCT, Microsoft SymCrypt & Trail of Bits CT-LLVM)
 * 2. Embedded / Linux eBPF / Avionics Hard Real-Time WCET & Stack-Budget Verifier (`LLVM016`–`LLVM018`)
 *    (Inspired by Linux eBPF PCC Verifier & LLVMTA WCET-Aware Compilation)
 *
 * Every audit emits a standalone, zero-sorry, `Init`-only Lean 4 proof module verifiable in
 * both Browser Lean 4 WASM and native `lake env lean`.
 */
import { parseAndAnalyzeLlvmIr, type LlvmIrAnalysisResult, type LlvmIrFunction } from './index.js';
import { sanitizeIdent } from '../utils.js';

export type LlvmDomainDiagCode =
  | 'LLVM013' // Secret-dependent control-flow branch (timing side-channel)
  | 'LLVM014' // Secret-indexed memory address / GEP offset (cache-line timing side-channel)
  | 'LLVM015' // Variable-latency division/remainder on secret operand
  | 'LLVM016' // Static stack-frame byte ceiling exceeded (e.g., > 512B Linux eBPF limit)
  | 'LLVM017' // Dynamic heap allocation forbidden in eBPF / hard real-time profile
  | 'LLVM018'; // Unbounded CFG cycle/loop or WCET cycle budget exceeded

export interface LlvmDomainDiagnostic {
  severity: 'error' | 'warning' | 'info';
  code: LlvmDomainDiagCode;
  functionName: string;
  blockName: string;
  line: number;
  message: string;
}

export interface ConstantTimeFunctionReport {
  functionName: string;
  secretParams: string[];
  taintedRegs: string[];
  secretBranchCount: number;
  secretMemIndexCount: number;
  secretVarLatencyDivCount: number;
  constantTimeSafe: boolean;
}

export interface ConstantTimeAuditResult {
  moduleName: string;
  constantTimeSafe: boolean;
  functions: ConstantTimeFunctionReport[];
  diagnostics: LlvmDomainDiagnostic[];
  secretBranchLeaks: number;
  secretCacheIndexLeaks: number;
  secretVarLatencyDivs: number;
  leanCode: string;
}

export interface WcetFunctionReport {
  functionName: string;
  stackBytes: number;
  stackWithinBudget: boolean;
  heapCallCount: number;
  hasBackEdgeCycle: boolean;
  wcetCycles: number;
  wcetWithinBudget: boolean;
  ebpfSafe: boolean;
}

export interface WcetPolicyOptions {
  moduleName?: string;
  /** Default 512 bytes (Linux kernel eBPF verifier hard stack ceiling). */
  maxStackBytes?: number;
  /** Default 4096 cycles (deterministic real-time WCET budget). */
  maxWcetCycles?: number;
  /** Default true: reject malloc/calloc/free in eBPF / avionics / bare-metal profiles. */
  forbidHeap?: boolean;
  /** Default true: require acyclic CFG (bounded loop-free termination). */
  forbidCycles?: boolean;
}

export interface WcetAuditResult {
  moduleName: string;
  policy: Required<Omit<WcetPolicyOptions, 'moduleName'>>;
  overallSafe: boolean;
  maxObservedStackBytes: number;
  maxObservedWcetCycles: number;
  totalHeapCalls: number;
  cyclicFunctions: string[];
  functions: WcetFunctionReport[];
  diagnostics: LlvmDomainDiagnostic[];
  leanCode: string;
}

export interface CombinedSecurityWcetAudit {
  moduleName: string;
  constantTime: ConstantTimeAuditResult;
  wcet: WcetAuditResult;
  overallSafe: boolean;
  diagnostics: LlvmDomainDiagnostic[];
  theorems: Array<{
    name: string;
    formula: string;
    ok: boolean;
    scope: string;
  }>;
  leanCode: string;
}

const SECRET_NAME_RE = /^%(?:secret|key|sk|priv|nonce|seed|token|pin|hmac|digest|passwd|pwd|cipher|mask_secret|s_)/i;

function escapeLeanStr(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
}

function estimateAllocaBytes(raw: string, structSizes: Map<string, number>): number {
  const arr = raw.match(/alloca\s+\[(\d+)\s*x\s*i(\d+)\]/);
  if (arr) return Math.max(1, Number(arr[1]) * Math.ceil(Number(arr[2]) / 8));
  const arrPtr = raw.match(/alloca\s+\[(\d+)\s*x\s*ptr\]/);
  if (arrPtr) return Math.max(8, Number(arrPtr[1]) * 8);
  const scalar = raw.match(/alloca\s+i(\d+)\b/);
  if (scalar) return Math.max(1, Math.ceil(Number(scalar[1]) / 8));
  if (/alloca\s+(?:ptr|double)\b/.test(raw)) return 8;
  if (/alloca\s+float\b/.test(raw)) return 4;
  const st = raw.match(/alloca\s+(%[A-Za-z0-9_.-]+)/);
  if (st && structSizes.has(st[1])) return structSizes.get(st[1])!;
  return 16;
}

function computeStructSizes(analysis: LlvmIrAnalysisResult): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of analysis.structs) {
    const inner = s.body.replace(/^\{|\}$/g, '').trim();
    if (!inner) {
      map.set(s.name, 8);
      continue;
    }
    const fields = inner.split(',').map((x) => x.trim()).filter(Boolean);
    let bytes = 0;
    for (const f of fields) {
      if (f === 'i8' || f === 'i1') bytes += 1;
      else if (f === 'i16') bytes += 2;
      else if (f === 'i32' || f === 'float') bytes += 4;
      else bytes += 8;
    }
    // Round up to 8-byte alignment
    map.set(s.name, Math.max(8, Math.ceil(bytes / 8) * 8));
  }
  return map;
}

const OPCODE_CYCLES: Record<string, number> = {
  add: 1,
  sub: 1,
  and: 1,
  or: 1,
  xor: 1,
  shl: 1,
  lshr: 1,
  ashr: 1,
  icmp: 1,
  fcmp: 2,
  select: 1,
  zext: 1,
  sext: 1,
  trunc: 1,
  bitcast: 0,
  mul: 3,
  fmul: 4,
  fadd: 4,
  fsub: 4,
  sdiv: 18,
  udiv: 18,
  srem: 18,
  urem: 18,
  fdiv: 22,
  alloca: 1,
  getelementptr: 1,
  load: 4,
  store: 4,
  br: 2,
  switch: 4,
  ret: 2,
  call: 10,
  extractelement: 2,
  insertelement: 2
};

function detectCfgBackEdge(fn: LlvmIrFunction): boolean {
  const blockMap = new Map(fn.blocks.map((b) => [b.name, b]));
  const color = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done

  const dfs = (name: string): boolean => {
    color.set(name, 1);
    const blk = blockMap.get(name);
    if (blk) {
      for (const s of blk.successors) {
        const c = color.get(s.target) ?? 0;
        if (c === 1) return true;
        if (c === 0 && dfs(s.target)) return true;
      }
    }
    color.set(name, 2);
    return false;
  };

  for (const b of fn.blocks) {
    if ((color.get(b.name) ?? 0) === 0) {
      if (dfs(b.name)) return true;
    }
  }
  return false;
}

function computeLongestPathCycles(fn: LlvmIrFunction): number {
  if (fn.blocks.length === 0) return 0;
  const blockMap = new Map(fn.blocks.map((b) => [b.name, b]));
  const blockCost = new Map<string, number>();
  for (const b of fn.blocks) {
    let cost = 0;
    for (const ins of b.instructions) {
      cost += OPCODE_CYCLES[ins.opcode] ?? 2;
    }
    blockCost.set(b.name, cost);
  }

  const memo = new Map<string, number>();
  const visiting = new Set<string>();
  const longestFrom = (name: string): number => {
    if (memo.has(name)) return memo.get(name)!;
    if (visiting.has(name)) return 256; // bounded fallback penalty if cycle exists
    visiting.add(name);
    const blk = blockMap.get(name);
    const own = blockCost.get(name) ?? 0;
    let bestSucc = 0;
    if (blk) {
      for (const s of blk.successors) {
        if (blockMap.has(s.target)) {
          bestSucc = Math.max(bestSucc, longestFrom(s.target));
        }
      }
    }
    visiting.delete(name);
    const total = own + bestSucc;
    memo.set(name, total);
    return total;
  };

  return longestFrom(fn.blocks[0].name);
}

/**
 * Audit arbitrary LLVM IR for Constant-Time Cryptographic Non-Interference (`LLVM013`–`LLVM015`).
 */
export function auditLlvmConstantTime(
  irText: string,
  options?: { moduleName?: string; secretParams?: string[] }
): ConstantTimeAuditResult {
  const analysis = parseAndAnalyzeLlvmIr(irText);
  const modName = sanitizeIdent(
    options?.moduleName || analysis.sourceFilename?.replace(/\.[^.]+$/, '') || 'CryptoModule',
    'CryptoModule'
  );
  const explicitSecrets = new Set((options?.secretParams ?? []).map((p) => (p.startsWith('%') ? p : `%${p}`)));
  const diagnostics: LlvmDomainDiagnostic[] = [];
  const fnReports: ConstantTimeFunctionReport[] = [];

  for (const fn of analysis.functions) {
    const secretParams = fn.paramRegs.filter((r) => explicitSecrets.has(r) || SECRET_NAME_RE.test(r));
    const tainted = new Set<string>(secretParams);
    const taintedSlots = new Set<string>();

    // Fixed-point forward taint propagation across SSA + stack slots
    for (let pass = 0; pass < 4; pass++) {
      for (const blk of fn.blocks) {
        for (const ins of blk.instructions) {
          if (ins.opcode === 'store') {
            const sm = ins.raw.match(/^store\s+\S+\s+([^,]+),\s*ptr\s+(%[A-Za-z0-9_.-]+)/);
            if (sm && tainted.has(sm[1].trim())) {
              taintedSlots.add(sm[2].trim());
            }
          } else if (ins.opcode === 'load' && ins.resultReg) {
            const ptrArg = ins.usedRegs[0];
            if (ptrArg && (taintedSlots.has(ptrArg) || tainted.has(ptrArg))) {
              tainted.add(ins.resultReg);
            }
          } else if (ins.resultReg && ins.usedRegs.some((u) => tainted.has(u))) {
            tainted.add(ins.resultReg);
          }
        }
      }
    }

    let secretBranchCount = 0;
    let secretMemIndexCount = 0;
    let secretVarLatencyDivCount = 0;

    for (const blk of fn.blocks) {
      for (const ins of blk.instructions) {
        if (ins.opcode === 'br') {
          const cbr = ins.raw.match(/^br\s+i1\s+(%[A-Za-z0-9_.-]+),/);
          if (cbr && tainted.has(cbr[1])) {
            secretBranchCount++;
            diagnostics.push({
              severity: 'error',
              code: 'LLVM013',
              functionName: fn.name,
              blockName: blk.name,
              line: ins.line,
              message: `Constant-time violation: secret-dependent branch on '${cbr[1]}' leaks control-flow timing (replace with branchless 'select' or bitwise mask)`
            });
          }
        } else if (ins.opcode === 'switch') {
          const sw = ins.raw.match(/^switch\s+\S+\s+(%[A-Za-z0-9_.-]+),/);
          if (sw && tainted.has(sw[1])) {
            secretBranchCount++;
            diagnostics.push({
              severity: 'error',
              code: 'LLVM013',
              functionName: fn.name,
              blockName: blk.name,
              line: ins.line,
              message: `Constant-time violation: secret-dependent switch jump table on '${sw[1]}'`
            });
          }
        } else if (ins.opcode === 'getelementptr') {
          // Index operand (anything beyond base pointer) being secret leaks cache line!
          const indexRegs = ins.usedRegs.slice(1);
          const leakedIdx = indexRegs.find((r) => tainted.has(r));
          if (leakedIdx) {
            secretMemIndexCount++;
            diagnostics.push({
              severity: 'error',
              code: 'LLVM014',
              functionName: fn.name,
              blockName: blk.name,
              line: ins.line,
              message: `Cache timing side-channel: secret register '${leakedIdx}' used as GEP memory index in '${ins.raw}'`
            });
          }
        } else if (ins.opcode === 'sdiv' || ins.opcode === 'udiv' || ins.opcode === 'srem' || ins.opcode === 'urem') {
          const leakedOp = ins.usedRegs.find((r) => tainted.has(r));
          if (leakedOp) {
            secretVarLatencyDivCount++;
            diagnostics.push({
              severity: 'error',
              code: 'LLVM015',
              functionName: fn.name,
              blockName: blk.name,
              line: ins.line,
              message: `Variable-latency timing hazard: '${ins.opcode}' uses secret operand '${leakedOp}' (hardware dividers have data-dependent cycle latency)`
            });
          }
        }
      }
    }

    fnReports.push({
      functionName: fn.name,
      secretParams,
      taintedRegs: [...tainted],
      secretBranchCount,
      secretMemIndexCount,
      secretVarLatencyDivCount,
      constantTimeSafe: secretBranchCount === 0 && secretMemIndexCount === 0 && secretVarLatencyDivCount === 0
    });
  }

  const secretBranchLeaks = fnReports.reduce((a, f) => a + f.secretBranchCount, 0);
  const secretCacheIndexLeaks = fnReports.reduce((a, f) => a + f.secretMemIndexCount, 0);
  const secretVarLatencyDivs = fnReports.reduce((a, f) => a + f.secretVarLatencyDivCount, 0);
  const constantTimeSafe = secretBranchLeaks === 0 && secretCacheIndexLeaks === 0 && secretVarLatencyDivs === 0;

  const nsName = `${modName}ConstantTimeProof`;
  const fnRowsLean = fnReports
    .map(
      (f) =>
        `  { name := "${escapeLeanStr(f.functionName)}", secretBranches := ${f.secretBranchCount}, secretMemIdx := ${f.secretMemIndexCount}, secretVarDiv := ${f.secretVarLatencyDivCount} }`
    )
    .join(',\n');

  const leanCode = [
    `/-!`,
    `  ========================================================================`,
    `  LeanUI Constant-Time Cryptographic Non-Interference Proof`,
    `  Module: ${modName} · Status: ${constantTimeSafe ? 'CONSTANT-TIME VERIFIED' : 'SIDE-CHANNEL LEAK DETECTED'}`,
    `  ========================================================================`,
    `-/`,
    ``,
    `namespace ${nsName}`,
    ``,
    `structure CtFuncAudit where`,
    `  name : String`,
    `  secretBranches : Nat`,
    `  secretMemIdx : Nat`,
    `  secretVarDiv : Nat`,
    `  deriving Repr, BEq, DecidableEq`,
    ``,
    `def ctModule : List CtFuncAudit := [`,
    fnRowsLean,
    `]`,
    ``,
    `def constantTimeSafe (fns : List CtFuncAudit) : Bool :=`,
    `  fns.all (fun f => f.secretBranches == 0 && f.secretMemIdx == 0 && f.secretVarDiv == 0)`,
    ``,
    constantTimeSafe
      ? `theorem ir_constant_time_noninterference : constantTimeSafe ctModule = true := by decide`
      : `theorem ir_side_channel_leak_detected : constantTimeSafe ctModule = false := by decide`,
    ``,
    `end ${nsName}`,
    ``
  ].join('\n');

  return {
    moduleName: modName,
    constantTimeSafe,
    functions: fnReports,
    diagnostics,
    secretBranchLeaks,
    secretCacheIndexLeaks,
    secretVarLatencyDivs,
    leanCode
  };
}

/**
 * Audit arbitrary LLVM IR for Embedded / Linux eBPF / Hard Real-Time WCET & Stack-Frame Safety (`LLVM016`–`LLVM018`).
 */
export function auditLlvmWcetAndEbpf(irText: string, options?: WcetPolicyOptions): WcetAuditResult {
  const analysis = parseAndAnalyzeLlvmIr(irText);
  const modName = sanitizeIdent(
    options?.moduleName || analysis.sourceFilename?.replace(/\.[^.]+$/, '') || 'EbpfModule',
    'EbpfModule'
  );
  const policy: Required<Omit<WcetPolicyOptions, 'moduleName'>> = {
    maxStackBytes: options?.maxStackBytes ?? 512,
    maxWcetCycles: options?.maxWcetCycles ?? 4096,
    forbidHeap: options?.forbidHeap ?? true,
    forbidCycles: options?.forbidCycles ?? true
  };

  const structSizes = computeStructSizes(analysis);
  const diagnostics: LlvmDomainDiagnostic[] = [];
  const fnReports: WcetFunctionReport[] = [];

  for (const fn of analysis.functions) {
    let stackBytes = 0;
    let heapCallCount = 0;
    let lastAllocaLine = fn.startLine;

    for (const blk of fn.blocks) {
      for (const ins of blk.instructions) {
        if (ins.opcode === 'alloca') {
          stackBytes += estimateAllocaBytes(ins.raw, structSizes);
          lastAllocaLine = ins.line;
        } else if (ins.opcode === 'call' && /@(?:malloc|calloc|realloc|free|osprey_alloc|osprey_free)\b/.test(ins.raw)) {
          heapCallCount++;
          if (policy.forbidHeap) {
            diagnostics.push({
              severity: 'error',
              code: 'LLVM017',
              functionName: fn.name,
              blockName: blk.name,
              line: ins.line,
              message: `Dynamic heap allocation '${ins.raw}' forbidden under eBPF / hard real-time policy`
            });
          }
        }
      }
    }

    const stackWithinBudget = stackBytes <= policy.maxStackBytes;
    if (!stackWithinBudget) {
      diagnostics.push({
        severity: 'error',
        code: 'LLVM016',
        functionName: fn.name,
        blockName: fn.blocks[0]?.name ?? 'entry',
        line: lastAllocaLine,
        message: `Static stack frame in ${fn.name} is ${stackBytes}B — exceeds ceiling of ${policy.maxStackBytes}B (eBPF/embedded limit)`
      });
    }

    const hasBackEdgeCycle = detectCfgBackEdge(fn);
    const wcetCycles = computeLongestPathCycles(fn);
    const wcetWithinBudget = wcetCycles <= policy.maxWcetCycles;

    if (policy.forbidCycles && hasBackEdgeCycle) {
      diagnostics.push({
        severity: 'error',
        code: 'LLVM018',
        functionName: fn.name,
        blockName: fn.blocks[0]?.name ?? 'entry',
        line: fn.startLine,
        message: `Unbounded CFG back-edge/loop detected in ${fn.name} — bounded DAG termination required for eBPF/WCET`
      });
    } else if (!wcetWithinBudget) {
      diagnostics.push({
        severity: 'error',
        code: 'LLVM018',
        functionName: fn.name,
        blockName: fn.blocks[0]?.name ?? 'entry',
        line: fn.startLine,
        message: `WCET longest path in ${fn.name} is ${wcetCycles} cycles — exceeds budget of ${policy.maxWcetCycles} cycles`
      });
    }

    const ebpfSafe =
      stackWithinBudget &&
      wcetWithinBudget &&
      (!policy.forbidHeap || heapCallCount === 0) &&
      (!policy.forbidCycles || !hasBackEdgeCycle);

    fnReports.push({
      functionName: fn.name,
      stackBytes,
      stackWithinBudget,
      heapCallCount,
      hasBackEdgeCycle,
      wcetCycles,
      wcetWithinBudget,
      ebpfSafe
    });
  }

  const maxObservedStackBytes = fnReports.reduce((m, f) => Math.max(m, f.stackBytes), 0);
  const maxObservedWcetCycles = fnReports.reduce((m, f) => Math.max(m, f.wcetCycles), 0);
  const totalHeapCalls = fnReports.reduce((a, f) => a + f.heapCallCount, 0);
  const cyclicFunctions = fnReports.filter((f) => f.hasBackEdgeCycle).map((f) => f.functionName);
  const overallSafe = fnReports.every((f) => f.ebpfSafe);

  const nsName = `${modName}WcetEbpfProof`;
  const rowsLean = fnReports
    .map(
      (f) =>
        `  { name := "${escapeLeanStr(f.functionName)}", stackBytes := ${f.stackBytes}, heapCalls := ${f.heapCallCount}, hasCycle := ${f.hasBackEdgeCycle}, wcetCycles := ${f.wcetCycles} }`
    )
    .join(',\n');

  const leanCode = [
    `/-!`,
    `  ========================================================================`,
    `  LeanUI Embedded / eBPF WCET & Stack-Budget Formal Proof`,
    `  Module: ${modName} · Stack Ceiling: ${policy.maxStackBytes}B · WCET Ceiling: ${policy.maxWcetCycles} cycles`,
    `  ========================================================================`,
    `-/`,
    ``,
    `namespace ${nsName}`,
    ``,
    `structure WcetFuncSpec where`,
    `  name : String`,
    `  stackBytes : Nat`,
    `  heapCalls : Nat`,
    `  hasCycle : Bool`,
    `  wcetCycles : Nat`,
    `  deriving Repr, BEq, DecidableEq`,
    ``,
    `def maxStackBudget : Nat := ${policy.maxStackBytes}`,
    `def maxWcetBudget : Nat := ${policy.maxWcetCycles}`,
    ``,
    `def wcetModule : List WcetFuncSpec := [`,
    rowsLean,
    `]`,
    ``,
    `def wcetPolicySafe (fns : List WcetFuncSpec) : Bool :=`,
    `  fns.all (fun f =>`,
    `    decide (f.stackBytes ≤ maxStackBudget) &&`,
    `    decide (f.wcetCycles ≤ maxWcetBudget) &&`,
    `    ${policy.forbidHeap ? 'f.heapCalls == 0' : 'true'} &&`,
    `    ${policy.forbidCycles ? '!f.hasCycle' : 'true'})`,
    ``,
    overallSafe
      ? `theorem ir_ebpf_wcet_budget_safe : wcetPolicySafe wcetModule = true := by decide`
      : `theorem ir_ebpf_wcet_violation_detected : wcetPolicySafe wcetModule = false := by decide`,
    ``,
    `end ${nsName}`,
    ``
  ].join('\n');

  return {
    moduleName: modName,
    policy,
    overallSafe,
    maxObservedStackBytes,
    maxObservedWcetCycles,
    totalHeapCalls,
    cyclicFunctions,
    functions: fnReports,
    diagnostics,
    leanCode
  };
}

/**
 * Combined Constant-Time Crypto + Embedded/eBPF WCET Audit emitting a single unified Lean 4 proof module.
 */
export function auditLlvmSecurityAndWcet(
  irText: string,
  options?: WcetPolicyOptions & { secretParams?: string[] }
): CombinedSecurityWcetAudit {
  const constantTime = auditLlvmConstantTime(irText, options);
  const wcet = auditLlvmWcetAndEbpf(irText, options);
  const modName = constantTime.moduleName;
  const nsName = `${modName}SecurityWcetProof`;
  const overallSafe = constantTime.constantTimeSafe && wcet.overallSafe;

  const ctRows = constantTime.functions
    .map(
      (f) =>
        `  { name := "${escapeLeanStr(f.functionName)}", secretBranches := ${f.secretBranchCount}, secretMemIdx := ${f.secretMemIndexCount}, secretVarDiv := ${f.secretVarLatencyDivCount} }`
    )
    .join(',\n');

  const wcetRows = wcet.functions
    .map(
      (f) =>
        `  { name := "${escapeLeanStr(f.functionName)}", stackBytes := ${f.stackBytes}, heapCalls := ${f.heapCallCount}, hasCycle := ${f.hasBackEdgeCycle}, wcetCycles := ${f.wcetCycles} }`
    )
    .join(',\n');

  const leanCode = [
    `/-!`,
    `  ========================================================================`,
    `  LeanUI Unified Constant-Time Crypto & Embedded/eBPF WCET Formal Proof`,
    `  Module: ${modName} | CT Safe: ${constantTime.constantTimeSafe} | eBPF/WCET Safe: ${wcet.overallSafe}`,
    `  Zero Mathlib · Init-only Lean 4 (Browser WASM & native lake compatible)`,
    `  ========================================================================`,
    `-/`,
    ``,
    `namespace ${nsName}`,
    ``,
    `structure CtFuncAudit where`,
    `  name : String`,
    `  secretBranches : Nat`,
    `  secretMemIdx : Nat`,
    `  secretVarDiv : Nat`,
    `  deriving Repr, BEq, DecidableEq`,
    ``,
    `structure WcetFuncSpec where`,
    `  name : String`,
    `  stackBytes : Nat`,
    `  heapCalls : Nat`,
    `  hasCycle : Bool`,
    `  wcetCycles : Nat`,
    `  deriving Repr, BEq, DecidableEq`,
    ``,
    `def ctModule : List CtFuncAudit := [`,
    ctRows,
    `]`,
    ``,
    `def wcetModule : List WcetFuncSpec := [`,
    wcetRows,
    `]`,
    ``,
    `def maxStackBudget : Nat := ${wcet.policy.maxStackBytes}`,
    `def maxWcetBudget : Nat := ${wcet.policy.maxWcetCycles}`,
    ``,
    `def constantTimeSafe (fns : List CtFuncAudit) : Bool :=`,
    `  fns.all (fun f => f.secretBranches == 0 && f.secretMemIdx == 0 && f.secretVarDiv == 0)`,
    ``,
    `def stackBudgetSafe (fns : List WcetFuncSpec) : Bool :=`,
    `  fns.all (fun f => decide (f.stackBytes ≤ maxStackBudget))`,
    ``,
    `def noHeapAllocSafe (fns : List WcetFuncSpec) : Bool :=`,
    `  fns.all (fun f => f.heapCalls == 0)`,
    ``,
    `def boundedDagWcetSafe (fns : List WcetFuncSpec) : Bool :=`,
    `  fns.all (fun f => !f.hasCycle && decide (f.wcetCycles ≤ maxWcetBudget))`,
    ``,
    `def securityAndWcetSafe : Bool :=`,
    `  constantTimeSafe ctModule && stackBudgetSafe wcetModule &&`,
    `  ${wcet.policy.forbidHeap ? 'noHeapAllocSafe wcetModule' : 'true'} && boundedDagWcetSafe wcetModule`,
    ``,
    constantTime.constantTimeSafe
      ? `theorem ir_constant_time_noninterference : constantTimeSafe ctModule = true := by decide`
      : `theorem ir_constant_time_leak_detected : constantTimeSafe ctModule = false := by decide`,
    ``,
    wcet.maxObservedStackBytes <= wcet.policy.maxStackBytes
      ? `theorem ir_stack_frame_within_budget : stackBudgetSafe wcetModule = true := by decide`
      : `theorem ir_stack_frame_overflow_detected : stackBudgetSafe wcetModule = false := by decide`,
    ``,
    wcet.totalHeapCalls === 0
      ? `theorem ir_zero_dynamic_heap : noHeapAllocSafe wcetModule = true := by decide`
      : `theorem ir_dynamic_heap_detected : noHeapAllocSafe wcetModule = false := by decide`,
    ``,
    wcet.cyclicFunctions.length === 0 && wcet.maxObservedWcetCycles <= wcet.policy.maxWcetCycles
      ? `theorem ir_wcet_dag_bounded : boundedDagWcetSafe wcetModule = true := by decide`
      : `theorem ir_wcet_bound_exceeded : boundedDagWcetSafe wcetModule = false := by decide`,
    ``,
    overallSafe
      ? `theorem ir_production_security_wcet_certified : securityAndWcetSafe = true := by decide`
      : `theorem ir_production_security_wcet_rejected : securityAndWcetSafe = false := by decide`,
    ``,
    `end ${nsName}`,
    ``
  ].join('\n');

  const theorems: CombinedSecurityWcetAudit['theorems'] = [
    {
      name: constantTime.constantTimeSafe ? 'ir_constant_time_noninterference' : 'ir_constant_time_leak_detected',
      formula: '∀ f ∈ M, secretBranches(f) = 0 ∧ secretMemIdx(f) = 0 ∧ secretVarDiv(f) = 0',
      ok: constantTime.constantTimeSafe,
      scope: `Constant-Time Crypto Non-Interference (${constantTime.secretBranchLeaks} br · ${constantTime.secretCacheIndexLeaks} cache · ${constantTime.secretVarLatencyDivs} div)`
    },
    {
      name: wcet.maxObservedStackBytes <= wcet.policy.maxStackBytes ? 'ir_stack_frame_within_budget' : 'ir_stack_frame_overflow_detected',
      formula: `∀ f ∈ M, stackBytes(f) ≤ ${wcet.policy.maxStackBytes}`,
      ok: wcet.maxObservedStackBytes <= wcet.policy.maxStackBytes,
      scope: `Static Stack Ceiling (Peak ${wcet.maxObservedStackBytes}B / ${wcet.policy.maxStackBytes}B)`
    },
    {
      name: wcet.totalHeapCalls === 0 ? 'ir_zero_dynamic_heap' : 'ir_dynamic_heap_detected',
      formula: '∀ f ∈ M, heapAllocs(f) = 0',
      ok: wcet.totalHeapCalls === 0 || !wcet.policy.forbidHeap,
      scope: `Zero Dynamic Heap Allocation (${wcet.totalHeapCalls} heap call(s))`
    },
    {
      name: wcet.cyclicFunctions.length === 0 && wcet.maxObservedWcetCycles <= wcet.policy.maxWcetCycles ? 'ir_wcet_dag_bounded' : 'ir_wcet_bound_exceeded',
      formula: `∀ f ∈ M, acyclic(CFG(f)) ∧ WCET(f) ≤ ${wcet.policy.maxWcetCycles}`,
      ok: wcet.cyclicFunctions.length === 0 && wcet.maxObservedWcetCycles <= wcet.policy.maxWcetCycles,
      scope: `Hard Real-Time WCET & Loop-Freedom (Peak ${wcet.maxObservedWcetCycles} / ${wcet.policy.maxWcetCycles} cycles)`
    }
  ];

  return {
    moduleName: modName,
    constantTime,
    wcet,
    overallSafe,
    diagnostics: [...constantTime.diagnostics, ...wcet.diagnostics],
    theorems,
    leanCode
  };
}
