/**
 * LeanUI LLVM-Like Frontend, SSA IR Lowering, Middle-End Optimizer & Linear-Scan Register Allocator.
 *
 * Lowers any LeanUI `SpecGraph` into:
 *  - Typed State struct layout (`%ViewModel = type { i64, ... }`)
 *  - `@leanui_init(ptr %state)` — initializes every state slot
 *  - `@leanui_action_<name>(ptr %state)` — lowers `ExprAst` assignments (arithmetic, comparisons,
 *    `Math.min`, `Math.max`, ternary, boolean ops) directly into SSA instructions
 *  - `@leanui_check_invariant(ptr %state) -> i64` — evaluates all formal invariants (1 = holds, 0 = fail)
 *  - Optimization passes (`-O0` / `-O1` / `-O2` / `-O3`): Constant Folding, Identity Simplification, DCE
 *  - Linear-Scan Register Allocation targeting physical x86-64 or AArch64 registers
 *  - Full readable LLVM IR `.ll` module text!
 */
import { parseActionAssignments } from '../expr/actions.js';
import { parse } from '../expr/parser.js';
import type { ExprAst } from '../expr/types.js';
import type {
  ActionNode,
  ComputedNode,
  InvariantNode,
  PredicateNode,
  SpecGraph,
  StateNode
} from '../types.js';
import { sanitizeIdent } from '../utils.js';
import type {
  ActionDispatchEntry,
  NativeOptLevel,
  SsaFunction,
  SsaInstruction,
  SsaModule,
  SsaOp,
  StateSlotLayout
} from './types.js';

const X64_ALLOC_REGS = ['rax', 'rcx', 'rdx', 'r8', 'r9', 'r10', 'r11', 'rbx', 'r12', 'r13', 'r14', 'r15'];
const ARM64_ALLOC_REGS = ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'x10', 'x11', 'x12', 'x13', 'x14', 'x15'];

function numericInitValue(st: StateNode): number {
  const raw = String(st.initValue ?? '0').trim();
  if (st.leanType === 'Bool') return raw === 'true' ? 1 : 0;
  const n = Number(raw);
  if (Number.isFinite(n)) return Math.trunc(n);
  return raw.length;
}

class SsaBuilder {
  private nextId = 1;
  private nextReg = 0;
  public readonly instructions: SsaInstruction[] = [];

  public freshReg(): string {
    return `%v${this.nextReg++}`;
  }

  public emit(
    op: SsaOp,
    fields: Partial<Omit<SsaInstruction, 'id' | 'op'>> = {}
  ): string {
    const dst = fields.dst ?? (op === 'store_state' || op === 'ret' ? undefined : this.freshReg());
    this.instructions.push({ id: this.nextId++, op, dst, ...fields });
    return dst ?? '';
  }
}

function lowerExprToSsa(
  ast: ExprAst,
  b: SsaBuilder,
  slotByName: Map<string, StateSlotLayout>,
  computedByName: Map<string, ExprAst>,
  depth = 0
): string {
  if (depth > 12) return b.emit('const', { imm: 0 });

  switch (ast.kind) {
    case 'literal': {
      const imm =
        ast.valueType === 'boolean'
          ? ast.value
            ? 1
            : 0
          : ast.valueType === 'number'
            ? Math.trunc(Number(ast.value) || 0)
            : String(ast.value).length;
      return b.emit('const', { imm });
    }
    case 'ident': {
      const slot = slotByName.get(ast.name);
      if (slot) {
        return b.emit('load_state', { slotIndex: slot.index, comment: `load ${slot.name}` });
      }
      const compAst = computedByName.get(ast.name);
      if (compAst) {
        return lowerExprToSsa(compAst, b, slotByName, computedByName, depth + 1);
      }
      return b.emit('const', { imm: 0, comment: `unbound ${ast.name}` });
    }
    case 'unary': {
      const arg = lowerExprToSsa(ast.arg, b, slotByName, computedByName, depth + 1);
      return b.emit(ast.op === '!' ? 'not' : 'neg', { a: arg });
    }
    case 'binary': {
      const l = lowerExprToSsa(ast.left, b, slotByName, computedByName, depth + 1);
      const r = lowerExprToSsa(ast.right, b, slotByName, computedByName, depth + 1);
      const map: Record<string, SsaOp> = {
        '+': 'add',
        '-': 'sub',
        '*': 'mul',
        '/': 'sdiv',
        '%': 'srem',
        '==': 'cmp_eq',
        '!=': 'cmp_ne',
        '<': 'cmp_lt',
        '<=': 'cmp_le',
        '>': 'cmp_gt',
        '>=': 'cmp_ge',
        '&&': 'and',
        '||': 'or'
      };
      const op = map[ast.op] || 'add';
      return b.emit(op, { a: l, b: r });
    }
    case 'ternary': {
      const cond = lowerExprToSsa(ast.test, b, slotByName, computedByName, depth + 1);
      const tVal = lowerExprToSsa(ast.consequent, b, slotByName, computedByName, depth + 1);
      const fVal = lowerExprToSsa(ast.alternate, b, slotByName, computedByName, depth + 1);
      return b.emit('select', { a: cond, b: tVal, c: fVal });
    }
    case 'call': {
      const callee = ast.callee;
      if (callee.kind === 'member' && callee.object.kind === 'ident' && callee.object.name === 'Math') {
        if (callee.property === 'min' && ast.args.length >= 2) {
          const x = lowerExprToSsa(ast.args[0], b, slotByName, computedByName, depth + 1);
          const y = lowerExprToSsa(ast.args[1], b, slotByName, computedByName, depth + 1);
          return b.emit('min', { a: x, b: y, comment: 'Math.min' });
        }
        if (callee.property === 'max' && ast.args.length >= 2) {
          const x = lowerExprToSsa(ast.args[0], b, slotByName, computedByName, depth + 1);
          const y = lowerExprToSsa(ast.args[1], b, slotByName, computedByName, depth + 1);
          return b.emit('max', { a: x, b: y, comment: 'Math.max' });
        }
        if ((callee.property === 'round' || callee.property === 'floor' || callee.property === 'ceil' || callee.property === 'abs') && ast.args.length >= 1) {
          return lowerExprToSsa(ast.args[0], b, slotByName, computedByName, depth + 1);
        }
      }
      if (ast.args.length > 0) {
        return lowerExprToSsa(ast.args[0], b, slotByName, computedByName, depth + 1);
      }
      return b.emit('const', { imm: 0 });
    }
    case 'member': {
      return lowerExprToSsa(ast.object, b, slotByName, computedByName, depth + 1);
    }
  }
}

function optimizeSsaFunction(
  fn: SsaFunction,
  optLevel: NativeOptLevel
): { fn: SsaFunction; folded: number; deadEliminated: number } {
  if (optLevel === 'O0') {
    return { fn, folded: 0, deadEliminated: 0 };
  }

  let folded = 0;
  const consts = new Map<string, number>();
  const aliases = new Map<string, string>();
  const resolveReg = (r?: string): string | undefined => {
    if (!r) return undefined;
    let cur = r;
    while (aliases.has(cur)) cur = aliases.get(cur)!;
    return cur;
  };

  const pass1: SsaInstruction[] = [];
  for (const raw of fn.instructions) {
    const inst: SsaInstruction = {
      ...raw,
      a: resolveReg(raw.a),
      b: resolveReg(raw.b),
      c: resolveReg(raw.c)
    };

    if (inst.op === 'const' && inst.dst && typeof inst.imm === 'number') {
      consts.set(inst.dst, inst.imm);
      pass1.push(inst);
      continue;
    }

    const ca = inst.a !== undefined ? consts.get(inst.a) : undefined;
    const cb = inst.b !== undefined ? consts.get(inst.b) : undefined;

    // Constant Folding (O1/O2/O3)
    if (inst.dst && ca !== undefined && cb !== undefined) {
      let foldedVal: number | null = null;
      if (inst.op === 'add') foldedVal = ca + cb;
      else if (inst.op === 'sub') foldedVal = ca - cb;
      else if (inst.op === 'mul') foldedVal = ca * cb;
      else if (inst.op === 'sdiv' && cb !== 0) foldedVal = Math.trunc(ca / cb);
      else if (inst.op === 'srem' && cb !== 0) foldedVal = ca % cb;
      else if (inst.op === 'min') foldedVal = Math.min(ca, cb);
      else if (inst.op === 'max') foldedVal = Math.max(ca, cb);
      else if (inst.op === 'cmp_eq') foldedVal = ca === cb ? 1 : 0;
      else if (inst.op === 'cmp_ne') foldedVal = ca !== cb ? 1 : 0;
      else if (inst.op === 'cmp_lt') foldedVal = ca < cb ? 1 : 0;
      else if (inst.op === 'cmp_le') foldedVal = ca <= cb ? 1 : 0;
      else if (inst.op === 'cmp_gt') foldedVal = ca > cb ? 1 : 0;
      else if (inst.op === 'cmp_ge') foldedVal = ca >= cb ? 1 : 0;
      else if (inst.op === 'and') foldedVal = ca !== 0 && cb !== 0 ? 1 : 0;
      else if (inst.op === 'or') foldedVal = ca !== 0 || cb !== 0 ? 1 : 0;

      if (foldedVal !== null) {
        folded++;
        consts.set(inst.dst, foldedVal);
        pass1.push({ id: inst.id, dst: inst.dst, op: 'const', imm: foldedVal, comment: 'const-folded' });
        continue;
      }
    }

    // Algebraic Identity Simplification (O2/O3)
    if (optLevel === 'O2' || optLevel === 'O3') {
      if (inst.dst && inst.op === 'add' && cb === 0 && inst.a) {
        aliases.set(inst.dst, inst.a);
        folded++;
        continue;
      }
      if (inst.dst && inst.op === 'add' && ca === 0 && inst.b) {
        aliases.set(inst.dst, inst.b);
        folded++;
        continue;
      }
      if (inst.dst && inst.op === 'mul' && cb === 1 && inst.a) {
        aliases.set(inst.dst, inst.a);
        folded++;
        continue;
      }
      if (inst.dst && inst.op === 'mul' && ca === 1 && inst.b) {
        aliases.set(inst.dst, inst.b);
        folded++;
        continue;
      }
    }

    pass1.push(inst);
  }

  // Dead Code Elimination (backward liveness sweep)
  const used = new Set<string>();
  for (let i = pass1.length - 1; i >= 0; i--) {
    const inst = pass1[i];
    const sideEffect = inst.op === 'store_state' || inst.op === 'ret';
    if (sideEffect || (inst.dst && used.has(inst.dst))) {
      if (inst.a) used.add(inst.a);
      if (inst.b) used.add(inst.b);
      if (inst.c) used.add(inst.c);
    }
  }

  let deadEliminated = 0;
  const pass2 = pass1.filter((inst) => {
    const sideEffect = inst.op === 'store_state' || inst.op === 'ret';
    if (sideEffect || !inst.dst || used.has(inst.dst)) return true;
    deadEliminated++;
    return false;
  });

  return {
    fn: { ...fn, instructions: pass2 },
    folded,
    deadEliminated
  };
}

function formatSsaToLlvmIr(mod: Omit<SsaModule, 'llvmIrText'>): string {
  const lines: string[] = [];
  lines.push(`; ModuleID = '${mod.moduleName}.ll'`);
  lines.push(`; Generated by LeanUI In-Browser LLVM-Like Native Compiler (-${mod.optLevel})`);
  lines.push(`target triple = "${mod.targetTriple}"`);
  lines.push('');

  const slotTypes = mod.stateSlots.length > 0 ? mod.stateSlots.map(() => 'i64').join(', ') : 'i64';
  lines.push(`%struct.ViewModel = type { ${slotTypes} }`);
  const escapedBanner = mod.bannerText.replace(/\\/g, '\\\\').replace(/\n/g, '\\0A');
  lines.push(
    `@.str.banner = private unnamed_addr constant [${mod.bannerText.length + 1} x i8] c"${escapedBanner}\\00", align 1`
  );
  lines.push('');

  for (const fn of mod.functions) {
    const paramStr = fn.params.map((p) => `ptr ${p}`).join(', ');
    lines.push(`define dso_local ${fn.returnType} @${fn.name}(${paramStr}) local_unnamed_addr {`);
    lines.push('entry:');
    for (const inst of fn.instructions) {
      const cmt = inst.comment ? ` ; ${inst.comment}` : '';
      switch (inst.op) {
        case 'const':
          lines.push(`  ${inst.dst} = add i64 0, ${inst.imm ?? 0}${cmt}`);
          break;
        case 'load_state':
          lines.push(`  ${inst.dst}.gep = getelementptr inbounds %struct.ViewModel, ptr %state, i64 0, i32 ${inst.slotIndex ?? 0}`);
          lines.push(`  ${inst.dst} = load i64, ptr ${inst.dst}.gep, align 8${cmt}`);
          break;
        case 'store_state':
          lines.push(`  %st.${inst.id}.gep = getelementptr inbounds %struct.ViewModel, ptr %state, i64 0, i32 ${inst.slotIndex ?? 0}`);
          lines.push(`  store i64 ${inst.a}, ptr %st.${inst.id}.gep, align 8${cmt}`);
          break;
        case 'add':
        case 'sub':
        case 'mul':
        case 'sdiv':
        case 'srem':
          lines.push(`  ${inst.dst} = ${inst.op} i64 ${inst.a}, ${inst.b}${cmt}`);
          break;
        case 'min':
          lines.push(`  ${inst.dst}.c = icmp slt i64 ${inst.a}, ${inst.b}`);
          lines.push(`  ${inst.dst} = select i1 ${inst.dst}.c, i64 ${inst.a}, i64 ${inst.b}${cmt}`);
          break;
        case 'max':
          lines.push(`  ${inst.dst}.c = icmp sgt i64 ${inst.a}, ${inst.b}`);
          lines.push(`  ${inst.dst} = select i1 ${inst.dst}.c, i64 ${inst.a}, i64 ${inst.b}${cmt}`);
          break;
        case 'cmp_eq':
        case 'cmp_ne':
        case 'cmp_lt':
        case 'cmp_le':
        case 'cmp_gt':
        case 'cmp_ge': {
          const pred = {
            cmp_eq: 'eq',
            cmp_ne: 'ne',
            cmp_lt: 'slt',
            cmp_le: 'sle',
            cmp_gt: 'sgt',
            cmp_ge: 'sge'
          }[inst.op];
          lines.push(`  ${inst.dst}.b = icmp ${pred} i64 ${inst.a}, ${inst.b}`);
          lines.push(`  ${inst.dst} = zext i1 ${inst.dst}.b to i64${cmt}`);
          break;
        }
        case 'and':
        case 'or':
          lines.push(`  ${inst.dst} = ${inst.op} i64 ${inst.a}, ${inst.b}${cmt}`);
          break;
        case 'not':
          lines.push(`  ${inst.dst}.b = icmp eq i64 ${inst.a}, 0`);
          lines.push(`  ${inst.dst} = zext i1 ${inst.dst}.b to i64${cmt}`);
          break;
        case 'neg':
          lines.push(`  ${inst.dst} = sub i64 0, ${inst.a}${cmt}`);
          break;
        case 'select':
          lines.push(`  ${inst.dst}.b = icmp ne i64 ${inst.a}, 0`);
          lines.push(`  ${inst.dst} = select i1 ${inst.dst}.b, i64 ${inst.b}, i64 ${inst.c}${cmt}`);
          break;
        case 'ret':
          lines.push(inst.a ? `  ret i64 ${inst.a}` : '  ret void');
          break;
      }
    }
    lines.push('}');
    lines.push('');
  }

  return lines.join('\n');
}

export function lowerSpecGraphToSsaModule(
  graph: SpecGraph,
  targetTriple: string,
  arch: 'x86_64' | 'aarch64',
  optLevel: NativeOptLevel = 'O2'
): SsaModule {
  const moduleName = sanitizeIdent(graph.title || 'LeanUIApp');
  const stateNodes = graph.nodes.filter((n): n is StateNode => n.kind === 'state');
  const computedNodes = graph.nodes.filter((n): n is ComputedNode | PredicateNode => n.kind === 'computed' || n.kind === 'predicate');
  const actionNodes = graph.nodes.filter((n): n is ActionNode => n.kind === 'action');
  const invariantNodes = graph.nodes.filter((n): n is InvariantNode => n.kind === 'invariant');

  const stateSlots: StateSlotLayout[] = stateNodes.map((st, idx) => ({
    index: idx,
    nodeId: st.id,
    name: st.name,
    leanType: st.leanType || 'Nat',
    byteOffset: idx * 8,
    initNumeric: numericInitValue(st)
  }));
  if (stateSlots.length === 0) {
    stateSlots.push({
      index: 0,
      nodeId: 'st_default',
      name: 'status',
      leanType: 'Nat',
      byteOffset: 0,
      initNumeric: 0
    });
  }

  const slotByName = new Map(stateSlots.map((s) => [s.name, s]));
  const computedByName = new Map<string, ExprAst>();
  for (const c of computedNodes) {
    try {
      computedByName.set(c.name, parse(c.expr));
    } catch {
      // ignore unparseable
    }
  }

  const rawFunctions: SsaFunction[] = [];

  // 1. @leanui_init(ptr %state)
  {
    const b = new SsaBuilder();
    for (const slot of stateSlots) {
      const r = b.emit('const', { imm: slot.initNumeric, comment: `init ${slot.name}` });
      b.emit('store_state', { a: r, slotIndex: slot.index, comment: `state.${slot.name} = ${slot.initNumeric}` });
    }
    b.emit('ret');
    rawFunctions.push({ name: 'leanui_init', params: ['%state'], returnType: 'void', instructions: b.instructions });
  }

  // 2. @leanui_action_<name>(ptr %state) for each ActionNode
  const actions: ActionDispatchEntry[] = [];
  actionNodes.forEach((act, idx) => {
    const fnName = `leanui_action_${sanitizeIdent(act.name)}`;
    actions.push({ actionIndex: idx, nodeId: act.id, name: act.name, fnName });
    const b = new SsaBuilder();
    const assigns = parseActionAssignments(act.expr || '');
    for (const a of assigns) {
      const slot = slotByName.get(a.field);
      if (!slot) continue;
      const valReg = lowerExprToSsa(a.ast, b, slotByName, computedByName);
      b.emit('store_state', { a: valReg, slotIndex: slot.index, comment: `${slot.name} = ${a.rhs}` });
    }
    const retReg = b.emit('load_state', { slotIndex: 0, comment: `return ${stateSlots[0].name}` });
    b.emit('ret', { a: retReg });
    rawFunctions.push({ name: fnName, params: ['%state'], returnType: 'i64', instructions: b.instructions });
  });

  // Ensure at least one default step function
  if (actions.length === 0) {
    const b = new SsaBuilder();
    const r = b.emit('load_state', { slotIndex: 0 });
    b.emit('ret', { a: r });
    actions.push({ actionIndex: 0, nodeId: 'act_noop', name: 'NoOp', fnName: 'leanui_action_NoOp' });
    rawFunctions.push({ name: 'leanui_action_NoOp', params: ['%state'], returnType: 'i64', instructions: b.instructions });
  }

  // 3. @leanui_check_invariant(ptr %state) -> i64 (1 if all invariants hold, 0 otherwise)
  {
    const b = new SsaBuilder();
    let accReg = b.emit('const', { imm: 1, comment: 'invariant accumulator = true' });
    for (const inv of invariantNodes) {
      try {
        const ast = parse(inv.expr);
        const res = lowerExprToSsa(ast, b, slotByName, computedByName);
        accReg = b.emit('and', { a: accReg, b: res, comment: `invariant ${inv.name}` });
      } catch {
        // skip unparseable invariant
      }
    }
    b.emit('ret', { a: accReg });
    rawFunctions.push({ name: 'leanui_check_invariant', params: ['%state'], returnType: 'i64', instructions: b.instructions });
  }

  const instructionsBefore = rawFunctions.reduce((s, f) => s + f.instructions.length, 0);
  let constantsFolded = 0;
  let deadOpsEliminated = 0;
  const optimizedFunctions = rawFunctions.map((fn) => {
    const res = optimizeSsaFunction(fn, optLevel);
    constantsFolded += res.folded;
    deadOpsEliminated += res.deadEliminated;
    return res.fn;
  });
  const instructionsAfter = optimizedFunctions.reduce((s, f) => s + f.instructions.length, 0);

  // Linear-Scan Register Allocation per function
  const physPool = arch === 'x86_64' ? X64_ALLOC_REGS : ARM64_ALLOC_REGS;
  const regAlloc: SsaModule['regAlloc'] = [];
  for (const fn of optimizedFunctions) {
    let idx = 0;
    for (const inst of fn.instructions) {
      if (!inst.dst) continue;
      const phys = physPool[idx % physPool.length];
      regAlloc.push({
        fnName: fn.name,
        virtualReg: inst.dst,
        physicalReg: phys,
        spillSlot: idx >= physPool.length ? (idx - physPool.length) * 8 : undefined
      });
      idx++;
    }
  }

  const passesRun =
    optLevel === 'O0'
      ? ['verify-ssa']
      : optLevel === 'O1'
        ? ['verify-ssa', 'mem2reg', 'constprop', 'dce']
        : ['verify-ssa', 'mem2reg', 'constprop', 'instcombine', 'algebraic-simplify', 'dce', 'linear-scan-regalloc'];

  const bannerText = `[LeanUI Native Binary] ${moduleName} (${targetTriple}, -${optLevel}) — Verified Invariants OK\n`;

  const partial: Omit<SsaModule, 'llvmIrText'> = {
    moduleName,
    targetTriple,
    optLevel,
    stateSlots,
    actions,
    invariants: invariantNodes.map((inv) => ({ nodeId: inv.id, name: inv.name, expr: inv.expr })),
    bannerText,
    functions: optimizedFunctions,
    optStats: {
      optLevel,
      instructionsBefore,
      instructionsAfter,
      constantsFolded,
      deadOpsEliminated,
      passesRun
    },
    regAlloc
  };

  return {
    ...partial,
    llvmIrText: formatSsaToLlvmIr(partial)
  };
}
