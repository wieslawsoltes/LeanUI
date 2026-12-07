export * from './ir-to-lean.js';
export * from './graph-ir.js';
export * from './translation-validation.js';
export * from './domain-verifiers.js';
import { escapeHtml } from '../utils.js';
import { applyInstCombinePass, type InstCombinePassResult } from './translation-validation.js';

/* =========================================================================
 * RAW LLVM IR PARSER, SSA/CFG STRUCTURAL VERIFIER, OPTIMIZATION PASS ENGINE
 * & CONTROL-FLOW GRAPH (CFG) SVG / ASCII VISUALIZER
 * ========================================================================= */

export type LlvmOptPassId = 'verify' | 'mem2reg' | 'instcombine' | 'constprop' | 'dce' | 'simplifycfg';

export interface LlvmIrDiagnostic {
  severity: 'error' | 'warning' | 'info';
  code: 'LLVM001' | 'LLVM002' | 'LLVM003' | 'LLVM004' | 'LLVM005' | 'LLVM006' | 'LLVM007';
  functionName?: string;
  blockName?: string;
  line: number;
  message: string;
}

export interface LlvmIrInstruction {
  line: number;
  raw: string;
  resultReg?: string;
  opcode: string;
  usedRegs: string[];
  isTerminator: boolean;
  isSimd: boolean;
}

export interface LlvmIrBasicBlock {
  name: string;
  startLine: number;
  instructions: LlvmIrInstruction[];
  terminatorKind: 'ret' | 'br' | 'cond_br' | 'switch' | 'unreachable' | 'invoke' | 'missing';
  successors: Array<{ target: string; label?: string }>;
  predecessors: string[];
}

export interface LlvmIrFunction {
  name: string;
  returnType: string;
  params: string;
  callingConv?: string;
  startLine: number;
  endLine: number;
  paramRegs: string[];
  blocks: LlvmIrBasicBlock[];
  instructionCount: number;
  cyclomaticComplexity: number;
}

export interface LlvmIrMetrics {
  structCount: number;
  globalCount: number;
  declareCount: number;
  functionCount: number;
  basicBlockCount: number;
  instructionCount: number;
  ssaRegisterCount: number;
  allocaCount: number;
  memoryOpCount: number;
  branchCount: number;
  callCount: number;
  simdOpCount: number;
  cyclomaticComplexity: number;
  estimatedCodeBytes: number;
  errorCount: number;
  warningCount: number;
  isValid: boolean;
}

export interface LlvmIrAnalysisResult {
  sourceFilename?: string;
  targetDatalayout?: string;
  targetTriple?: string;
  structs: Array<{ name: string; body: string; line: number }>;
  globals: Array<{ name: string; raw: string; line: number }>;
  declares: Array<{ name: string; raw: string; line: number }>;
  functions: LlvmIrFunction[];
  diagnostics: LlvmIrDiagnostic[];
  metrics: LlvmIrMetrics;
}

export interface LlvmPassLog {
  pass: LlvmOptPassId;
  changed: boolean;
  instructionsBefore: number;
  instructionsAfter: number;
  detail: string;
}

export interface LlvmPassPipelineResult {
  passes: LlvmOptPassId[];
  inputIr: string;
  outputIr: string;
  beforeMetrics: LlvmIrMetrics;
  afterMetrics: LlvmIrMetrics;
  instructionDelta: number;
  reductionPct: number;
  passLogs: LlvmPassLog[];
  appliedPeepholeRules: InstCombinePassResult['appliedRules'];
  analysis: LlvmIrAnalysisResult;
}

const TERMINATOR_OPCODES = new Set(['ret', 'br', 'switch', 'indirectbr', 'invoke', 'callbr', 'resume', 'catchswitch', 'catchret', 'cleanupret', 'unreachable']);

const PURE_DCE_OPCODES = new Set([
  'add', 'sub', 'mul', 'udiv', 'sdiv', 'urem', 'srem',
  'fadd', 'fsub', 'fmul', 'fdiv', 'frem', 'fneg',
  'shl', 'lshr', 'ashr', 'and', 'or', 'xor',
  'icmp', 'fcmp', 'select', 'zext', 'sext', 'trunc',
  'fptrunc', 'fpext', 'sitofp', 'uitofp', 'fptosi', 'fptoui',
  'bitcast', 'ptrtoint', 'inttoptr', 'getelementptr',
  'extractelement', 'insertelement', 'shufflevector', 'extractvalue', 'insertvalue'
]);

function stripComment(line: string): string {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') inQuotes = !inQuotes;
    if (!inQuotes && ch === ';') return line.slice(0, i);
  }
  return line;
}

function extractRegs(text: string): string[] {
  const regs: string[] = [];
  const clean = text.replace(/"(?:\\.|[^"\\])*"/g, '');
  const re = /%([A-Za-z0-9_.-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean)) !== null) {
    regs.push(`%${m[1]}`);
  }
  return regs;
}

function parseInstruction(rawLine: string, lineNo: number): LlvmIrInstruction {
  const trimmed = stripComment(rawLine).trim();
  let resultReg: string | undefined;
  let rhs = trimmed;
  const assignMatch = trimmed.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*(.+)$/);
  if (assignMatch) {
    resultReg = assignMatch[1];
    rhs = assignMatch[2].trim();
  }
  const opMatch = rhs.match(/^(?:tail\s+|musttail\s+|notail\s+)?([a-z][a-z0-9_]*)/);
  const opcode = opMatch ? opMatch[1] : 'unknown';
  const usedRegs = extractRegs(rhs).filter((r) => !r.startsWith('%struct.') && !r.startsWith('%class.'));
  const isTerminator = TERMINATOR_OPCODES.has(opcode);
  const isSimd = /<\s*\d+\s*x\s*[a-z0-9_]+\s*>/.test(rhs) || /llvm\.vector\./.test(rhs);
  return {
    line: lineNo,
    raw: trimmed,
    resultReg,
    opcode,
    usedRegs,
    isTerminator,
    isSimd
  };
}

/**
 * Parses raw LLVM IR text into structured functions, basic blocks, SSA registers,
 * CFG edges, structural diagnostics (LLVM001-LLVM007), and quantitative IR metrics.
 */
export function parseAndAnalyzeLlvmIr(irText: string): LlvmIrAnalysisResult {
  const lines = irText.split(/\r?\n/);
  let sourceFilename: string | undefined;
  let targetDatalayout: string | undefined;
  let targetTriple: string | undefined;
  const structs: LlvmIrAnalysisResult['structs'] = [];
  const globals: LlvmIrAnalysisResult['globals'] = [];
  const declares: LlvmIrAnalysisResult['declares'] = [];
  const functions: LlvmIrFunction[] = [];
  const diagnostics: LlvmIrDiagnostic[] = [];

  let curFn: LlvmIrFunction | null = null;
  let curBlock: LlvmIrBasicBlock | null = null;

  const ensureBlock = (lineNo: number): LlvmIrBasicBlock => {
    if (!curBlock) {
      curBlock = {
        name: 'entry',
        startLine: lineNo,
        instructions: [],
        terminatorKind: 'missing',
        successors: [],
        predecessors: []
      };
      curFn!.blocks.push(curBlock);
    }
    return curBlock;
  };

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const trimmed = stripComment(lines[i]).trim();
    if (!trimmed) continue;

    if (!curFn) {
      const sf = trimmed.match(/^source_filename\s*=\s*"([^"]*)"/);
      if (sf) {
        sourceFilename = sf[1];
        continue;
      }
      const dl = trimmed.match(/^target\s+datalayout\s*=\s*"([^"]*)"/);
      if (dl) {
        targetDatalayout = dl[1];
        continue;
      }
      const tt = trimmed.match(/^target\s+triple\s*=\s*"([^"]*)"/);
      if (tt) {
        targetTriple = tt[1];
        continue;
      }
      const st = trimmed.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*type\s+(.+)$/);
      if (st) {
        structs.push({ name: st[1], body: st[2], line: lineNo });
        continue;
      }
      const gl = trimmed.match(/^(@[A-Za-z0-9_.-]+)\s*=\s*(.+)$/);
      if (gl) {
        globals.push({ name: gl[1], raw: trimmed, line: lineNo });
        continue;
      }
      const dc = trimmed.match(/^declare\s+.*(@[A-Za-z0-9_.-]+)\s*\(/);
      if (dc) {
        declares.push({ name: dc[1], raw: trimmed, line: lineNo });
        continue;
      }
      const fn = trimmed.match(/^define\s+(?:(?:dso_local|internal|private|external|linkonce_odr|weak_odr|hidden|protected)\s+)*(?:(ccc|fastcc|coldcc|swiftcc|win64cc)\s+)?(.+?)\s+(@[A-Za-z0-9_.-]+)\s*\(([^)]*)\).*\{\s*$/);
      if (fn) {
        const paramRegs = extractRegs(fn[4]);
        curFn = {
          name: fn[3],
          callingConv: fn[1] || 'ccc',
          returnType: fn[2].trim(),
          params: fn[4].trim(),
          startLine: lineNo,
          endLine: lineNo,
          paramRegs,
          blocks: [],
          instructionCount: 0,
          cyclomaticComplexity: 1
        };
        curBlock = null;
        functions.push(curFn);
        continue;
      }
      continue;
    }

    // Inside function body
    if (trimmed === '}') {
      curFn.endLine = lineNo;
      curFn = null;
      curBlock = null;
      continue;
    }

    // Basic block label (e.g. `entry:`, `then_1:`)
    const lblMatch = trimmed.match(/^([A-Za-z0-9_.-]+):$/);
    if (lblMatch) {
      curBlock = {
        name: lblMatch[1],
        startLine: lineNo,
        instructions: [],
        terminatorKind: 'missing',
        successors: [],
        predecessors: []
      };
      curFn.blocks.push(curBlock);
      continue;
    }

    const blk = ensureBlock(lineNo);
    // Multi-line LLVM `switch` case target line (e.g. `i32 0, label %act.inc` or closing `]`)
    if (blk.terminatorKind === 'switch') {
      const caseMatch = trimmed.match(/^i\d+\s+-?\d+,\s*label\s+%([A-Za-z0-9_.-]+)/);
      if (caseMatch) {
        blk.successors.push({ target: caseMatch[1], label: `case ${blk.successors.length}` });
        continue;
      }
      if (trimmed === ']') {
        continue;
      }
    }
    const instr = parseInstruction(trimmed, lineNo);
    blk.instructions.push(instr);
    curFn.instructionCount++;

    if (instr.isTerminator) {
      if (instr.opcode === 'ret') {
        blk.terminatorKind = 'ret';
      } else if (instr.opcode === 'unreachable') {
        blk.terminatorKind = 'unreachable';
      } else if (instr.opcode === 'br') {
        const condBr = instr.raw.match(/^br\s+i1\s+[^,]+,\s*label\s+%([A-Za-z0-9_.-]+),\s*label\s+%([A-Za-z0-9_.-]+)/);
        const uncondBr = instr.raw.match(/^br\s+label\s+%([A-Za-z0-9_.-]+)/);
        if (condBr) {
          blk.terminatorKind = 'cond_br';
          blk.successors.push({ target: condBr[1], label: 'T' }, { target: condBr[2], label: 'F' });
        } else if (uncondBr) {
          blk.terminatorKind = 'br';
          blk.successors.push({ target: uncondBr[1] });
        }
      } else if (instr.opcode === 'switch') {
        blk.terminatorKind = 'switch';
        const labelMatches = [...instr.raw.matchAll(/label\s+%([A-Za-z0-9_.-]+)/g)];
        labelMatches.forEach((m, idx) => {
          blk.successors.push({ target: m[1], label: idx === 0 ? 'default' : `case ${idx}` });
        });
      } else {
        blk.terminatorKind = 'invoke';
      }
    }
  }

  // Verify every function (SSA uniqueness, terminators, CFG targets, reachability, opt hints)
  let totalBlocks = 0;
  let totalInstrs = 0;
  let totalSsaRegs = 0;
  let allocaCount = 0;
  let memoryOpCount = 0;
  let branchCount = 0;
  let callCount = 0;
  let simdOpCount = 0;
  let totalCyclomatic = 0;

  for (const fn of functions) {
    const blockMap = new Map<string, LlvmIrBasicBlock>();
    fn.blocks.forEach((b) => blockMap.set(b.name, b));
    const definedRegs = new Map<string, number>();
    fn.paramRegs.forEach((r) => definedRegs.set(r, fn.startLine));
    const usedRegCounts = new Map<string, number>();

    let edgesCount = 0;

    for (const blk of fn.blocks) {
      totalBlocks++;
      if (blk.terminatorKind === 'missing') {
        diagnostics.push({
          severity: 'error',
          code: 'LLVM001',
          functionName: fn.name,
          blockName: blk.name,
          line: blk.startLine,
          message: `Basic block '${blk.name}' in ${fn.name} is missing a terminator instruction (ret/br/switch/unreachable)`
        });
      }

      for (const succ of blk.successors) {
        edgesCount++;
        const targetBlk = blockMap.get(succ.target);
        if (!targetBlk) {
          diagnostics.push({
            severity: 'error',
            code: 'LLVM003',
            functionName: fn.name,
            blockName: blk.name,
            line: blk.instructions[blk.instructions.length - 1]?.line ?? blk.startLine,
            message: `Branch target '%${succ.target}' does not exist in function ${fn.name}`
          });
        } else {
          if (!targetBlk.predecessors.includes(blk.name)) targetBlk.predecessors.push(blk.name);
        }
      }

      for (const instr of blk.instructions) {
        totalInstrs++;
        if (instr.isSimd) simdOpCount++;
        if (instr.opcode === 'alloca') {
          allocaCount++;
          diagnostics.push({
            severity: 'info',
            code: 'LLVM006',
            functionName: fn.name,
            blockName: blk.name,
            line: instr.line,
            message: `Stack slot '${instr.resultReg || 'alloca'}' is a candidate for mem2reg SSA promotion`
          });
        }
        if (instr.opcode === 'load' || instr.opcode === 'store' || instr.opcode === 'getelementptr') memoryOpCount++;
        if (instr.opcode === 'br' || instr.opcode === 'switch') branchCount++;
        if (instr.opcode === 'call' || instr.opcode === 'invoke') callCount++;

        if (instr.resultReg) {
          totalSsaRegs++;
          if (definedRegs.has(instr.resultReg)) {
            diagnostics.push({
              severity: 'error',
              code: 'LLVM002',
              functionName: fn.name,
              blockName: blk.name,
              line: instr.line,
              message: `Duplicate SSA definition '${instr.resultReg}' in ${fn.name} (previously defined at line ${definedRegs.get(instr.resultReg)})`
            });
          } else {
            definedRegs.set(instr.resultReg, instr.line);
          }
        }

        for (const r of instr.usedRegs) {
          usedRegCounts.set(r, (usedRegCounts.get(r) || 0) + 1);
        }

        // Detect constant-foldable integer binary ops / icmp
        if (/^(add|sub|mul|sdiv|srem|and|or|xor)\s+(?:nsw\s+|nuw\s+)?i\d+\s+-?\d+,\s*-?\d+$/.test(instr.raw.replace(/^%[A-Za-z0-9_.-]+\s*=\s*/, ''))) {
          diagnostics.push({
            severity: 'info',
            code: 'LLVM007',
            functionName: fn.name,
            blockName: blk.name,
            line: instr.line,
            message: `Constant-foldable arithmetic '${instr.raw}' (constprop candidate)`
          });
        }
      }
    }

    // Check unreachable blocks (skip first block = entry)
    fn.blocks.forEach((blk, idx) => {
      if (idx > 0 && blk.predecessors.length === 0) {
        diagnostics.push({
          severity: 'warning',
          code: 'LLVM004',
          functionName: fn.name,
          blockName: blk.name,
          line: blk.startLine,
          message: `Unreachable basic block '${blk.name}' in ${fn.name} (0 predecessors — simplifycfg candidate)`
        });
      }
    });

    // Check dead pure SSA instructions
    for (const blk of fn.blocks) {
      for (const instr of blk.instructions) {
        if (instr.resultReg && PURE_DCE_OPCODES.has(instr.opcode) && !usedRegCounts.has(instr.resultReg)) {
          diagnostics.push({
            severity: 'warning',
            code: 'LLVM005',
            functionName: fn.name,
            blockName: blk.name,
            line: instr.line,
            message: `Dead SSA value '${instr.resultReg}' in ${fn.name} is never used (dce candidate)`
          });
        }
      }
    }

    fn.cyclomaticComplexity = Math.max(1, edgesCount - fn.blocks.length + 2);
    totalCyclomatic += fn.cyclomaticComplexity;
  }

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  return {
    sourceFilename,
    targetDatalayout,
    targetTriple,
    structs,
    globals,
    declares,
    functions,
    diagnostics,
    metrics: {
      structCount: structs.length,
      globalCount: globals.length,
      declareCount: declares.length,
      functionCount: functions.length,
      basicBlockCount: totalBlocks,
      instructionCount: totalInstrs,
      ssaRegisterCount: totalSsaRegs,
      allocaCount,
      memoryOpCount,
      branchCount,
      callCount,
      simdOpCount,
      cyclomaticComplexity: Math.max(1, totalCyclomatic),
      estimatedCodeBytes: totalInstrs * 6 + globals.length * 16,
      errorCount,
      warningCount,
      isValid: errorCount === 0
    }
  };
}

/* =========================================================================
 * BUILT-IN LLVM IR OPTIMIZATION PASS SIMULATOR
 * (verify, mem2reg, constprop, dce, simplifycfg)
 * ========================================================================= */

function evalIntBinOp(op: string, a: bigint, b: bigint): bigint | null {
  switch (op) {
    case 'add': return a + b;
    case 'sub': return a - b;
    case 'mul': return a * b;
    case 'sdiv': return b === 0n ? 0n : a / b;
    case 'srem': return b === 0n ? 0n : a % b;
    case 'and': return a & b;
    case 'or': return a | b;
    case 'xor': return a ^ b;
    case 'shl': return a << (b & 63n);
    case 'ashr': return a >> (b & 63n);
    default: return null;
  }
}

function evalIcmp(pred: string, a: bigint, b: bigint): boolean | null {
  switch (pred) {
    case 'eq': return a === b;
    case 'ne': return a !== b;
    case 'slt':
    case 'ult': return a < b;
    case 'sle':
    case 'ule': return a <= b;
    case 'sgt':
    case 'ugt': return a > b;
    case 'sge':
    case 'uge': return a >= b;
    default: return null;
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyConstPropPass(irText: string): { ir: string; folded: number } {
  const lines = irText.split(/\r?\n/);
  const out: string[] = [];
  let inFn = false;
  const consts = new Map<string, string>();
  let folded = 0;

  for (const rawLine of lines) {
    let line = rawLine;
    const trimmed = stripComment(line).trim();
    if (trimmed.startsWith('define ')) {
      inFn = true;
      consts.clear();
      out.push(line);
      continue;
    }
    if (inFn && trimmed === '}') {
      inFn = false;
      consts.clear();
      out.push(line);
      continue;
    }
    if (!inFn) {
      out.push(line);
      continue;
    }

    // Substitute known constant SSA regs on RHS
    const assign = trimmed.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*(.+)$/);
    if (assign) {
      let rhs = assign[2];
      for (const [reg, val] of consts.entries()) {
        rhs = rhs.replace(new RegExp(`${escapeRegex(reg)}(?![A-Za-z0-9_.-])`, 'g'), val);
      }

      // Fold integer binary op
      const bin = rhs.match(/^(add|sub|mul|sdiv|srem|and|or|xor|shl|ashr)\s+(?:nsw\s+|nuw\s+)?(i\d+)\s+(-?\d+),\s*(-?\d+)$/);
      if (bin) {
        const res = evalIntBinOp(bin[1], BigInt(bin[3]), BigInt(bin[4]));
        if (res !== null) {
          consts.set(assign[1], res.toString());
          folded++;
          continue; // folded into constant map
        }
      }

      // Fold icmp
      const cmp = rhs.match(/^icmp\s+(eq|ne|slt|sle|sgt|sge|ult|ule|ugt|uge)\s+i\d+\s+(-?\d+),\s*(-?\d+)$/);
      if (cmp) {
        const res = evalIcmp(cmp[1], BigInt(cmp[2]), BigInt(cmp[3]));
        if (res !== null) {
          consts.set(assign[1], res ? 'true' : 'false');
          folded++;
          continue;
        }
      }

      const indent = line.match(/^\s*/)?.[0] ?? '  ';
      out.push(`${indent}${assign[1]} = ${rhs}`);
      continue;
    }

    // Substitute in non-assignment instructions (ret, br, store, call)
    for (const [reg, val] of consts.entries()) {
      line = line.replace(new RegExp(`${escapeRegex(reg)}(?![A-Za-z0-9_.-])`, 'g'), val);
    }

    // Simplify constant conditional branch
    const cbr = stripComment(line).trim().match(/^br\s+i1\s+(true|false|1|0),\s*label\s+%([A-Za-z0-9_.-]+),\s*label\s+%([A-Za-z0-9_.-]+)/);
    if (cbr) {
      const target = cbr[1] === 'true' || cbr[1] === '1' ? cbr[2] : cbr[3];
      const indent = line.match(/^\s*/)?.[0] ?? '  ';
      out.push(`${indent}br label %${target}`);
      folded++;
      continue;
    }

    out.push(line);
  }
  return { ir: out.join('\n'), folded };
}

function applyMem2RegPass(irText: string): { ir: string; promoted: number } {
  // Single-block safe alloca/store/load promotion for local scalars
  const lines = irText.split(/\r?\n/);
  const out: string[] = [];
  let inFn = false;
  let fnBuf: string[] = [];
  let promoted = 0;

  const flushFn = () => {
    const allocas = new Set<string>();
    const escaped = new Set<string>();
    for (const l of fnBuf) {
      const t = stripComment(l).trim();
      const am = t.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*alloca\s+i(?:1|8|16|32|64)\b/);
      if (am) allocas.add(am[1]);
    }
    // Check if any alloca escapes (passed to call, gep, or multiple blocks)
    const blockCount = fnBuf.filter((l) => /^[A-Za-z0-9_.-]+:$/.test(stripComment(l).trim())).length;
    if (allocas.size === 0 || blockCount > 1) {
      out.push(...fnBuf);
      return;
    }
    for (const l of fnBuf) {
      const t = stripComment(l).trim();
      for (const a of allocas) {
        if (t.includes(a) && !t.startsWith(`${a} = alloca`) && !t.includes(`ptr ${a}`)) {
          escaped.add(a);
        }
        if (/^call\b/.test(t.replace(/^%[A-Za-z0-9_.-]+\s*=\s*/, '')) && t.includes(a)) {
          escaped.add(a);
        }
      }
    }
    const promotable = new Set([...allocas].filter((a) => !escaped.has(a)));
    if (promotable.size === 0) {
      out.push(...fnBuf);
      return;
    }
    const slotVal = new Map<string, string>();
    const regAlias = new Map<string, string>();

    for (const rawLine of fnBuf) {
      let line = rawLine;
      for (const [k, v] of regAlias.entries()) {
        line = line.replace(new RegExp(`${escapeRegex(k)}(?![A-Za-z0-9_.-])`, 'g'), v);
      }
      const t = stripComment(line).trim();
      const am = t.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*alloca\b/);
      if (am && promotable.has(am[1])) {
        promoted++;
        continue;
      }
      const sm = t.match(/^store\s+i(?:1|8|16|32|64)\s+([^,]+),\s*ptr\s+(%[A-Za-z0-9_.-]+)/);
      if (sm && promotable.has(sm[2])) {
        slotVal.set(sm[2], sm[1].trim());
        promoted++;
        continue;
      }
      const lm = t.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*load\s+i(?:1|8|16|32|64),\s*ptr\s+(%[A-Za-z0-9_.-]+)/);
      if (lm && promotable.has(lm[2]) && slotVal.has(lm[2])) {
        regAlias.set(lm[1], slotVal.get(lm[2])!);
        promoted++;
        continue;
      }
      out.push(line);
    }
  };

  for (const line of lines) {
    const t = stripComment(line).trim();
    if (t.startsWith('define ')) {
      inFn = true;
      fnBuf = [line];
      continue;
    }
    if (inFn) {
      fnBuf.push(line);
      if (t === '}') {
        flushFn();
        inFn = false;
        fnBuf = [];
      }
      continue;
    }
    out.push(line);
  }
  return { ir: out.join('\n'), promoted };
}

function applyDcePass(irText: string): { ir: string; removed: number } {
  let cur = irText;
  let totalRemoved = 0;

  for (let round = 0; round < 6; round++) {
    const lines = cur.split(/\r?\n/);
    const out: string[] = [];
    let inFn = false;
    let fnBuf: string[] = [];
    let removedThisRound = 0;

    const flushFn = () => {
      const used = new Set<string>();
      for (const l of fnBuf) {
        const t = stripComment(l).trim();
        const rhs = t.replace(/^%[A-Za-z0-9_.-]+\s*=\s*/, '');
        extractRegs(rhs).forEach((r) => used.add(r));
      }
      for (const l of fnBuf) {
        const t = stripComment(l).trim();
        const am = t.match(/^(%[A-Za-z0-9_.-]+)\s*=\s*([a-z][a-z0-9_]*)\b/);
        if (am && PURE_DCE_OPCODES.has(am[2]) && !used.has(am[1])) {
          removedThisRound++;
          continue;
        }
        out.push(l);
      }
    };

    for (const line of lines) {
      const t = stripComment(line).trim();
      if (t.startsWith('define ')) {
        inFn = true;
        fnBuf = [line];
        continue;
      }
      if (inFn) {
        fnBuf.push(line);
        if (t === '}') {
          flushFn();
          inFn = false;
          fnBuf = [];
        }
        continue;
      }
      out.push(line);
    }

    cur = out.join('\n');
    totalRemoved += removedThisRound;
    if (removedThisRound === 0) break;
  }

  return { ir: cur, removed: totalRemoved };
}

function applySimplifyCfgPass(irText: string): { ir: string; simplified: number } {
  const analysis = parseAndAnalyzeLlvmIr(irText);
  const unreachableByFn = new Map<string, Set<string>>();
  for (const fn of analysis.functions) {
    const dead = new Set<string>();
    fn.blocks.forEach((b, idx) => {
      if (idx > 0 && b.predecessors.length === 0) dead.add(b.name);
    });
    if (dead.size > 0) unreachableByFn.set(fn.name, dead);
  }
  if (unreachableByFn.size === 0) return { ir: irText, simplified: 0 };

  const lines = irText.split(/\r?\n/);
  const out: string[] = [];
  let curFnName = '';
  let skippingBlock = false;
  let simplified = 0;

  for (const line of lines) {
    const t = stripComment(line).trim();
    const fnm = t.match(/^define\s+.*(@[A-Za-z0-9_.-]+)\s*\(/);
    if (fnm) {
      curFnName = fnm[1];
      skippingBlock = false;
      out.push(line);
      continue;
    }
    if (t === '}') {
      curFnName = '';
      skippingBlock = false;
      out.push(line);
      continue;
    }
    const lbl = t.match(/^([A-Za-z0-9_.-]+):$/);
    if (lbl && curFnName) {
      const deadSet = unreachableByFn.get(curFnName);
      if (deadSet && deadSet.has(lbl[1])) {
        skippingBlock = true;
        simplified++;
        continue;
      }
      skippingBlock = false;
    }
    if (!skippingBlock) out.push(line);
  }
  return { ir: out.join('\n'), simplified };
}

/**
 * Runs a composable LLVM IR pass pipeline (`verify`, `mem2reg`, `constprop`, `dce`, `simplifycfg`)
 * and returns optimized IR, before/after metrics, per-pass logs, and full post-pass SSA analysis.
 */
export function runLlvmIrPasses(
  irText: string,
  passes: LlvmOptPassId[] = ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']
): LlvmPassPipelineResult {
  const beforeAnalysis = parseAndAnalyzeLlvmIr(irText);
  let currentIr = irText;
  const passLogs: LlvmPassLog[] = [];
  const appliedPeepholeRules: InstCombinePassResult['appliedRules'] = [];

  for (const pass of passes) {
    const bMetrics = parseAndAnalyzeLlvmIr(currentIr).metrics;
    let changed = false;
    let detail = '';

    if (pass === 'verify') {
      detail = bMetrics.isValid
        ? `IR verified cleanly (${bMetrics.functionCount} functions, ${bMetrics.basicBlockCount} blocks, 0 errors)`
        : `${bMetrics.errorCount} structural/SSA error(s) detected`;
    } else if (pass === 'mem2reg') {
      const r = applyMem2RegPass(currentIr);
      currentIr = r.ir;
      changed = r.promoted > 0;
      detail = r.promoted > 0 ? `Promoted ${r.promoted} stack alloca/load/store op(s) to pure SSA` : 'No promotable single-block allocas';
    } else if (pass === 'instcombine') {
      const r = applyInstCombinePass(currentIr);
      currentIr = r.ir;
      changed = r.rewrites > 0;
      appliedPeepholeRules.push(...r.appliedRules);
      detail = r.rewrites > 0 ? `Applied ${r.rewrites} BitVec-certified peephole rewrite(s)` : 'No algebraic peephole rewrites matched';
    } else if (pass === 'constprop') {
      const r = applyConstPropPass(currentIr);
      currentIr = r.ir;
      changed = r.folded > 0;
      detail = r.folded > 0 ? `Folded ${r.folded} constant expression(s) / branch(es)` : 'No constant expressions to fold';
    } else if (pass === 'dce') {
      const r = applyDcePass(currentIr);
      currentIr = r.ir;
      changed = r.removed > 0;
      detail = r.removed > 0 ? `Eliminated ${r.removed} dead unused SSA instruction(s)` : 'Zero dead SSA instructions';
    } else if (pass === 'simplifycfg') {
      const r = applySimplifyCfgPass(currentIr);
      currentIr = r.ir;
      changed = r.simplified > 0;
      detail = r.simplified > 0 ? `Removed ${r.simplified} unreachable basic block(s)` : 'CFG already minimal';
    }

    const aMetrics = parseAndAnalyzeLlvmIr(currentIr).metrics;
    passLogs.push({
      pass,
      changed,
      instructionsBefore: bMetrics.instructionCount,
      instructionsAfter: aMetrics.instructionCount,
      detail
    });
  }

  const afterAnalysis = parseAndAnalyzeLlvmIr(currentIr);
  const delta = beforeAnalysis.metrics.instructionCount - afterAnalysis.metrics.instructionCount;
  const reductionPct =
    beforeAnalysis.metrics.instructionCount > 0
      ? Math.round((delta / beforeAnalysis.metrics.instructionCount) * 1000) / 10
      : 0;

  return {
    passes,
    inputIr: irText,
    outputIr: currentIr,
    beforeMetrics: beforeAnalysis.metrics,
    afterMetrics: afterAnalysis.metrics,
    instructionDelta: delta,
    reductionPct,
    passLogs,
    appliedPeepholeRules,
    analysis: afterAnalysis
  };
}

/* =========================================================================
 * CONTROL-FLOW GRAPH (CFG) SVG & ASCII VISUALIZERS
 * ========================================================================= */

export function renderLlvmCfgSvg(
  analysis: LlvmIrAnalysisResult,
  functionName?: string,
  theme: 'dark' | 'light' = 'dark'
): string {
  const fn =
    (functionName ? analysis.functions.find((f) => f.name === functionName) : undefined) ||
    analysis.functions[0];
  const bg = theme === 'light' ? '#f8fafc' : '#0b1020';
  const cardBg = theme === 'light' ? '#ffffff' : '#131b31';
  const border = theme === 'light' ? '#cbd5e1' : '#2b3a63';
  const fg = theme === 'light' ? '#0f172a' : '#e2e8f0';
  const muted = theme === 'light' ? '#475569' : '#94a3b8';

  if (!fn || fn.blocks.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160" width="100%" height="160" style="background:${bg};border-radius:8px"><text x="24" y="84" fill="${muted}" font-family="ui-monospace,monospace" font-size="13">No LLVM IR functions with basic blocks found.</text></svg>`;
  }

  // BFS layer assignment from entry block
  const layerByName = new Map<string, number>();
  const queue: string[] = [fn.blocks[0].name];
  layerByName.set(fn.blocks[0].name, 0);
  const blockByName = new Map(fn.blocks.map((b) => [b.name, b]));
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const depth = layerByName.get(cur) ?? 0;
    const blk = blockByName.get(cur);
    if (!blk) continue;
    for (const s of blk.successors) {
      if (!layerByName.has(s.target) && blockByName.has(s.target)) {
        layerByName.set(s.target, depth + 1);
        queue.push(s.target);
      }
    }
  }
  fn.blocks.forEach((b) => {
    if (!layerByName.has(b.name)) layerByName.set(b.name, 0);
  });

  const rows = new Map<number, LlvmIrBasicBlock[]>();
  for (const b of fn.blocks) {
    const l = layerByName.get(b.name) ?? 0;
    if (!rows.has(l)) rows.set(l, []);
    rows.get(l)!.push(b);
  }

  const nodeW = 248;
  const gapX = 36;
  const gapY = 48;
  const pad = 24;
  const maxCols = Math.max(1, ...[...rows.values()].map((r) => r.length));
  const totalW = Math.max(580, pad * 2 + maxCols * nodeW + (maxCols - 1) * gapX);

  const pos = new Map<string, { x: number; y: number; w: number; h: number }>();
  let curY = pad + 26;
  const sortedLayers = [...rows.keys()].sort((a, b) => a - b);

  for (const layer of sortedLayers) {
    const blks = rows.get(layer)!;
    const rowW = blks.length * nodeW + (blks.length - 1) * gapX;
    let startX = Math.max(pad, Math.floor((totalW - rowW) / 2));
    let maxH = 74;

    for (const blk of blks) {
      const previewCount = Math.min(4, blk.instructions.length);
      const h = 34 + previewCount * 15 + (blk.instructions.length > 4 ? 14 : 6);
      if (h > maxH) maxH = h;
      pos.set(blk.name, { x: startX, y: curY, w: nodeW, h });
      startX += nodeW + gapX;
    }
    curY += maxH + gapY;
  }

  const totalH = Math.max(200, curY + 12);
  const edgeParts: string[] = [];
  const nodeParts: string[] = [];

  for (const blk of fn.blocks) {
    const from = pos.get(blk.name);
    if (!from) continue;
    blk.successors.forEach((s, idx) => {
      const to = pos.get(s.target);
      if (!to) return;
      const x1 = from.x + from.w / 2 + (blk.successors.length === 2 ? (idx === 0 ? -36 : 36) : 0);
      const y1 = from.y + from.h;
      const x2 = to.x + to.w / 2;
      const y2 = to.y;
      const midY = (y1 + y2) / 2;
      const stroke = s.label === 'T' ? '#10b981' : s.label === 'F' ? '#f59e0b' : '#60a5fa';
      const path =
        y2 >= y1
          ? `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`
          : `M ${x1} ${y1} C ${x1 + 90} ${y1 + 30}, ${x2 + 90} ${y2 - 30}, ${x2} ${y2}`;
      edgeParts.push(`<path d="${path}" fill="none" stroke="${stroke}" stroke-width="2" marker-end="url(#cfgArrow)"/>`);
      if (s.label) {
        const lx = (x1 + x2) / 2 + (idx === 0 ? -12 : 12);
        const ly = (y1 + y2) / 2;
        edgeParts.push(
          `<rect x="${lx - 12}" y="${ly - 9}" width="24" height="16" rx="4" fill="${bg}" stroke="${stroke}" stroke-width="1"/>` +
          `<text x="${lx}" y="${ly + 3}" text-anchor="middle" fill="${stroke}" font-family="ui-monospace,monospace" font-size="10" font-weight="700">${escapeHtml(s.label)}</text>`
        );
      }
    });
  }

  for (const blk of fn.blocks) {
    const p = pos.get(blk.name)!;
    const headerAccent =
      blk.name === fn.blocks[0].name
        ? '#3b82f6'
        : blk.terminatorKind === 'ret'
          ? '#10b981'
          : blk.terminatorKind === 'cond_br'
            ? '#f59e0b'
            : '#8b5cf6';
    const preview = blk.instructions.slice(0, 4).map((ins, i) => {
      const txt = ins.raw.length > 34 ? `${ins.raw.slice(0, 33)}…` : ins.raw;
      return `<text x="${p.x + 10}" y="${p.y + 40 + i * 15}" fill="${fg}" font-family="ui-monospace,monospace" font-size="10">${escapeHtml(txt)}</text>`;
    });
    if (blk.instructions.length > 4) {
      preview.push(
        `<text x="${p.x + 10}" y="${p.y + 40 + 4 * 15}" fill="${muted}" font-family="ui-monospace,monospace" font-size="9.5">+${blk.instructions.length - 4} more instruction(s)</text>`
      );
    }

    nodeParts.push(
      `<g>` +
      `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="8" fill="${cardBg}" stroke="${border}" stroke-width="1.5"/>` +
      `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="24" rx="8" fill="${headerAccent}" fill-opacity="0.22"/>` +
      `<text x="${p.x + 10}" y="${p.y + 16}" fill="${headerAccent}" font-family="ui-monospace,monospace" font-size="11" font-weight="700">%${escapeHtml(blk.name)}:</text>` +
      `<text x="${p.x + p.w - 10}" y="${p.y + 16}" text-anchor="end" fill="${muted}" font-family="ui-monospace,monospace" font-size="9.5">${blk.instructions.length} ops · ${blk.terminatorKind}</text>` +
      preview.join('') +
      `</g>`
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="100%" style="max-height:460px;background:${bg};border-radius:8px;border:1px solid ${border}">`,
    `<defs><marker id="cfgArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8"/></marker></defs>`,
    `<text x="${pad}" y="24" fill="${fg}" font-family="ui-monospace,monospace" font-size="12" font-weight="700">CFG: ${escapeHtml(fn.name)}(${escapeHtml(fn.params.slice(0, 48))}) → ${escapeHtml(fn.returnType)}  [${fn.blocks.length} blocks · ${fn.instructionCount} instrs · CC=${fn.cyclomaticComplexity}]</text>`,
    ...edgeParts,
    ...nodeParts,
    `</svg>`
  ].join('');
}

export function renderLlvmCfgAscii(analysis: LlvmIrAnalysisResult, functionName?: string): string {
  const fns = functionName ? analysis.functions.filter((f) => f.name === functionName) : analysis.functions;
  if (fns.length === 0) return 'No functions found in LLVM IR.';
  const lines: string[] = [];
  for (const fn of fns) {
    lines.push(`Function ${fn.name}(${fn.params}) -> ${fn.returnType}  [blocks=${fn.blocks.length}, instrs=${fn.instructionCount}, CC=${fn.cyclomaticComplexity}]`);
    for (const b of fn.blocks) {
      const succStr = b.successors.length > 0 ? b.successors.map((s) => (s.label ? `${s.label}:%${s.target}` : `%${s.target}`)).join(', ') : `(${b.terminatorKind})`;
      lines.push(`  ┌─ %${b.name}: (${b.instructions.length} ops) ──> ${succStr}`);
      b.instructions.slice(0, 3).forEach((ins) => {
        lines.push(`  │    ${ins.raw}`);
      });
      if (b.instructions.length > 3) lines.push(`  │    ... +${b.instructions.length - 3} more`);
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
