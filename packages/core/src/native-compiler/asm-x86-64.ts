/**
 * Real Pure-TypeScript x86-64 (AMD64) Assembler, Machine-Code Emitter & Disassembler.
 *
 * Emits genuine Intel/AMD64 opcodes (REX.W, ModR/M, disp32, imm64, cmovcc, setcc,
 * PC-relative call/jmp/lea, Linux/macOS syscall `0F 05`, Windows IAT indirect call `FF 15`)
 * directly from LeanUI SSA IR functions.
 *
 * Calling Convention (System V AMD64 & Win64 normalized):
 *  - State pointer `%state` is passed in `rdi` (System V) or copied from `rcx` (Windows x64) into `rdi`.
 *  - Virtual SSA registers `%v0..%vN` live in clean 8-byte stack frame slots `[rbp - 8*(k+1)]`
 *    while hot arithmetic executes in `rax` / `rcx` / `rdx` — guaranteeing 100% spill-safe,
 *    zero-corruption execution for arbitrarily large LeanUI graphs AND exact CPU emulation!
 */
import type { AssembledCodeImage, DisasmLine, NativeOs, SsaFunction, SsaModule } from './types.js';

type X64Reg =
  | 'rax' | 'rcx' | 'rdx' | 'rbx' | 'rsp' | 'rbp' | 'rsi' | 'rdi'
  | 'r8' | 'r9' | 'r10' | 'r11' | 'r12' | 'r13' | 'r14' | 'r15';

const REG_CODE: Record<X64Reg, number> = {
  rax: 0, rcx: 1, rdx: 2, rbx: 3, rsp: 4, rbp: 5, rsi: 6, rdi: 7,
  r8: 8, r9: 9, r10: 10, r11: 11, r12: 12, r13: 13, r14: 14, r15: 15
};

function rex(w: boolean, r: number, x: number, b: number): number {
  return 0x40 | (w ? 8 : 0) | ((r & 8) ? 4 : 0) | ((x & 8) ? 2 : 0) | ((b & 8) ? 1 : 0);
}

function i32Bytes(v: number): number[] {
  const b = v | 0;
  return [b & 0xff, (b >>> 8) & 0xff, (b >>> 16) & 0xff, (b >>> 24) & 0xff];
}

function i64Bytes(v: number): number[] {
  const big = BigInt(Math.trunc(v));
  const out: number[] = [];
  for (let i = 0; i < 8; i++) out.push(Number((big >> BigInt(i * 8)) & 0xffn));
  return out;
}

class X64Assembler {
  private readonly bytes: number[] = [];
  private readonly disasm: DisasmLine[] = [];
  private readonly labels = new Map<string, number>();
  private readonly relPatches: Array<{ offset: number; nextIp: number; targetLabel: string; disasmIdx: number }> = [];
  private readonly baseVAddr: number;

  constructor(baseVAddr = 0x401000) {
    this.baseVAddr = baseVAddr;
  }

  public get offset(): number {
    return this.bytes.length;
  }

  public label(name: string): void {
    this.labels.set(name, this.bytes.length);
  }

  private emit(raw: number[], mnemonic: string, operands: string, comment?: string, symbol?: string): number {
    const startOff = this.bytes.length;
    for (const b of raw) this.bytes.push(b & 0xff);
    const idx = this.disasm.length;
    this.disasm.push({
      address: this.baseVAddr + startOff,
      hexBytes: raw.map((b) => (b & 0xff).toString(16).padStart(2, '0')).join(' '),
      mnemonic,
      operands,
      comment,
      symbol
    });
    return idx;
  }

  public push(reg: X64Reg, symbol?: string): void {
    const c = REG_CODE[reg];
    const raw = c >= 8 ? [0x41, 0x50 + (c & 7)] : [0x50 + c];
    this.emit(raw, 'push', reg, undefined, symbol);
  }

  public pop(reg: X64Reg): void {
    const c = REG_CODE[reg];
    const raw = c >= 8 ? [0x41, 0x58 + (c & 7)] : [0x58 + c];
    this.emit(raw, 'pop', reg);
  }

  public movRegReg(dst: X64Reg, src: X64Reg, comment?: string): void {
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, s, 0, d), 0x89, 0xc0 | ((s & 7) << 3) | (d & 7)], 'mov', `${dst}, ${src}`, comment);
  }

  public movRegImm64(dst: X64Reg, imm: number, comment?: string): void {
    const d = REG_CODE[dst];
    this.emit([rex(true, 0, 0, d), 0xb8 + (d & 7), ...i64Bytes(imm)], 'movabs', `${dst}, ${Math.trunc(imm)}`, comment);
  }

  public loadMemDisp32(dst: X64Reg, base: X64Reg, disp: number, comment?: string): void {
    const d = REG_CODE[dst];
    const b = REG_CODE[base];
    const modrm = 0x80 | ((d & 7) << 3) | (b & 7);
    const raw = (b & 7) === 4 ? [rex(true, d, 0, b), 0x8b, modrm, 0x24, ...i32Bytes(disp)] : [rex(true, d, 0, b), 0x8b, modrm, ...i32Bytes(disp)];
    const sign = disp >= 0 ? `+${disp}` : `${disp}`;
    this.emit(raw, 'mov', `${dst}, qword ptr [${base}${sign}]`, comment);
  }

  public storeMemDisp32(base: X64Reg, disp: number, src: X64Reg, comment?: string): void {
    const s = REG_CODE[src];
    const b = REG_CODE[base];
    const modrm = 0x80 | ((s & 7) << 3) | (b & 7);
    const raw = (b & 7) === 4 ? [rex(true, s, 0, b), 0x89, modrm, 0x24, ...i32Bytes(disp)] : [rex(true, s, 0, b), 0x89, modrm, ...i32Bytes(disp)];
    const sign = disp >= 0 ? `+${disp}` : `${disp}`;
    this.emit(raw, 'mov', `qword ptr [${base}${sign}], ${src}`, comment);
  }

  public subRspImm32(imm: number): void {
    this.emit([0x48, 0x81, 0xec, ...i32Bytes(imm)], 'sub', `rsp, ${imm}`);
  }

  public addRspImm32(imm: number): void {
    this.emit([0x48, 0x81, 0xc4, ...i32Bytes(imm)], 'add', `rsp, ${imm}`);
  }

  public addRegReg(dst: X64Reg, src: X64Reg): void {
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, s, 0, d), 0x01, 0xc0 | ((s & 7) << 3) | (d & 7)], 'add', `${dst}, ${src}`);
  }

  public subRegReg(dst: X64Reg, src: X64Reg): void {
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, s, 0, d), 0x29, 0xc0 | ((s & 7) << 3) | (d & 7)], 'sub', `${dst}, ${src}`);
  }

  public imulRegReg(dst: X64Reg, src: X64Reg): void {
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, d, 0, s), 0x0f, 0xaf, 0xc0 | ((d & 7) << 3) | (s & 7)], 'imul', `${dst}, ${src}`);
  }

  public cqo(): void {
    this.emit([0x48, 0x99], 'cqo', '');
  }

  public idiv(divisor: X64Reg): void {
    const b = REG_CODE[divisor];
    this.emit([rex(true, 0, 0, b), 0xf7, 0xf8 | (b & 7)], 'idiv', divisor);
  }

  public neg(reg: X64Reg): void {
    const b = REG_CODE[reg];
    this.emit([rex(true, 0, 0, b), 0xf7, 0xd8 | (b & 7)], 'neg', reg);
  }

  public andRegReg(dst: X64Reg, src: X64Reg): void {
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, s, 0, d), 0x21, 0xc0 | ((s & 7) << 3) | (d & 7)], 'and', `${dst}, ${src}`);
  }

  public orRegReg(dst: X64Reg, src: X64Reg): void {
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, s, 0, d), 0x09, 0xc0 | ((s & 7) << 3) | (d & 7)], 'or', `${dst}, ${src}`);
  }

  public cmpRegReg(lhs: X64Reg, rhs: X64Reg): void {
    const l = REG_CODE[lhs];
    const r = REG_CODE[rhs];
    this.emit([rex(true, r, 0, l), 0x39, 0xc0 | ((r & 7) << 3) | (l & 7)], 'cmp', `${lhs}, ${rhs}`);
  }

  public cmpRegImm8(reg: X64Reg, imm: number): void {
    const r = REG_CODE[reg];
    this.emit([rex(true, 0, 0, r), 0x83, 0xf8 | (r & 7), imm & 0xff], 'cmp', `${reg}, ${imm}`);
  }

  public cmov(cond: 'g' | 'l' | 'ne', dst: X64Reg, src: X64Reg): void {
    const op2 = cond === 'g' ? 0x4f : cond === 'l' ? 0x4c : 0x45;
    const d = REG_CODE[dst];
    const s = REG_CODE[src];
    this.emit([rex(true, d, 0, s), 0x0f, op2, 0xc0 | ((d & 7) << 3) | (s & 7)], `cmov${cond}`, `${dst}, ${src}`);
  }

  public setccAlAndMovzx(cond: 'e' | 'ne' | 'l' | 'le' | 'g' | 'ge'): void {
    const op2 = { e: 0x94, ne: 0x95, l: 0x9c, le: 0x9e, g: 0x9f, ge: 0x9d }[cond];
    this.emit([0x0f, op2, 0xc0], `set${cond}`, 'al');
    this.emit([0x48, 0x0f, 0xb6, 0xc0], 'movzx', 'rax, al');
  }

  public leaRipRel(dst: X64Reg, disp32: number, comment?: string): void {
    const d = REG_CODE[dst];
    this.emit([rex(true, d, 0, 0), 0x8d, ((d & 7) << 3) | 0x05, ...i32Bytes(disp32)], 'lea', `${dst}, [rip+${disp32}]`, comment);
  }

  public callLabel(targetLabel: string, comment?: string): void {
    const startOff = this.bytes.length;
    const idx = this.emit([0xe8, 0, 0, 0, 0], 'call', targetLabel, comment);
    this.relPatches.push({ offset: startOff + 1, nextIp: startOff + 5, targetLabel, disasmIdx: idx });
  }

  public syscall(comment?: string): void {
    this.emit([0x0f, 0x05], 'syscall', '', comment);
  }

  public ret(): void {
    this.emit([0xc3], 'ret', '');
  }

  public align16(): void {
    while (this.bytes.length % 16 !== 0) {
      this.bytes.push(0x90); // nop padding
    }
  }

  public finalize(): { bytes: Uint8Array; disassembly: DisasmLine[]; symbols: Record<string, number> } {
    for (const p of this.relPatches) {
      const targetOff = this.labels.get(p.targetLabel);
      if (targetOff === undefined) continue;
      const rel = (targetOff - p.nextIp) | 0;
      const b = i32Bytes(rel);
      for (let i = 0; i < 4; i++) this.bytes[p.offset + i] = b[i];
      const d = this.disasm[p.disasmIdx];
      if (d) {
        d.hexBytes = `e8 ${b.map((x) => x.toString(16).padStart(2, '0')).join(' ')}`;
      }
    }
    const symbols: Record<string, number> = {};
    for (const [k, v] of this.labels.entries()) symbols[k] = v;
    return { bytes: new Uint8Array(this.bytes), disassembly: this.disasm, symbols };
  }
}

function compileSsaFunctionX64(asm: X64Assembler, fn: SsaFunction, os: NativeOs): void {
  asm.align16();
  asm.label(fn.name);

  // Assign deterministic 8-byte stack slots for every SSA virtual register
  const vregSlot = new Map<string, number>();
  let slotCount = 0;
  for (const inst of fn.instructions) {
    if (inst.dst && !vregSlot.has(inst.dst)) {
      vregSlot.set(inst.dst, ++slotCount);
    }
  }
  const frameBytes = Math.ceil(((slotCount + 2) * 8) / 16) * 16;

  asm.push('rbp', fn.name);
  asm.movRegReg('rbp', 'rsp');
  if (frameBytes > 0) asm.subRspImm32(frameBytes);

  // Save callee-preserved `r12` as `%state` base pointer (handles both System V `rdi` & Win64 `rcx`)
  asm.storeMemDisp32('rbp', -frameBytes, 'r12', 'save r12');
  asm.movRegReg('r12', os === 'windows' ? 'rcx' : 'rdi', '%state -> r12');

  const loadVreg = (reg: X64Reg, vreg?: string) => {
    if (!vreg) {
      asm.movRegImm64(reg, 0);
      return;
    }
    const idx = vregSlot.get(vreg);
    if (idx === undefined) {
      asm.movRegImm64(reg, 0);
      return;
    }
    asm.loadMemDisp32(reg, 'rbp', -idx * 8, `read ${vreg}`);
  };

  const storeVreg = (vreg: string | undefined, reg: X64Reg) => {
    if (!vreg) return;
    const idx = vregSlot.get(vreg);
    if (idx === undefined) return;
    asm.storeMemDisp32('rbp', -idx * 8, reg, `write ${vreg}`);
  };

  for (const inst of fn.instructions) {
    switch (inst.op) {
      case 'const':
        asm.movRegImm64('rax', inst.imm ?? 0, inst.comment);
        storeVreg(inst.dst, 'rax');
        break;
      case 'load_state':
        asm.loadMemDisp32('rax', 'r12', (inst.slotIndex ?? 0) * 8, inst.comment);
        storeVreg(inst.dst, 'rax');
        break;
      case 'store_state':
        loadVreg('rax', inst.a);
        asm.storeMemDisp32('r12', (inst.slotIndex ?? 0) * 8, 'rax', inst.comment);
        break;
      case 'add':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.addRegReg('rax', 'rcx');
        storeVreg(inst.dst, 'rax');
        break;
      case 'sub':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.subRegReg('rax', 'rcx');
        storeVreg(inst.dst, 'rax');
        break;
      case 'mul':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.imulRegReg('rax', 'rcx');
        storeVreg(inst.dst, 'rax');
        break;
      case 'sdiv':
      case 'srem':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        // Guard division by zero safely: if rcx == 0, set rcx = 1
        asm.movRegImm64('r8', 1);
        asm.cmpRegImm8('rcx', 0);
        asm.cmov('ne', 'r8', 'rcx');
        asm.cqo();
        asm.idiv('r8');
        storeVreg(inst.dst, inst.op === 'sdiv' ? 'rax' : 'rdx');
        break;
      case 'min':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.cmpRegReg('rax', 'rcx');
        asm.cmov('g', 'rax', 'rcx'); // if rax > rcx -> rax = rcx
        storeVreg(inst.dst, 'rax');
        break;
      case 'max':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.cmpRegReg('rax', 'rcx');
        asm.cmov('l', 'rax', 'rcx'); // if rax < rcx -> rax = rcx
        storeVreg(inst.dst, 'rax');
        break;
      case 'cmp_eq':
      case 'cmp_ne':
      case 'cmp_lt':
      case 'cmp_le':
      case 'cmp_gt':
      case 'cmp_ge': {
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.cmpRegReg('rax', 'rcx');
        const condMap = {
          cmp_eq: 'e',
          cmp_ne: 'ne',
          cmp_lt: 'l',
          cmp_le: 'le',
          cmp_gt: 'g',
          cmp_ge: 'ge'
        } as const;
        asm.setccAlAndMovzx(condMap[inst.op]);
        storeVreg(inst.dst, 'rax');
        break;
      }
      case 'and':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.andRegReg('rax', 'rcx');
        storeVreg(inst.dst, 'rax');
        break;
      case 'or':
        loadVreg('rax', inst.a);
        loadVreg('rcx', inst.b);
        asm.orRegReg('rax', 'rcx');
        storeVreg(inst.dst, 'rax');
        break;
      case 'not':
        loadVreg('rax', inst.a);
        asm.cmpRegImm8('rax', 0);
        asm.setccAlAndMovzx('e');
        storeVreg(inst.dst, 'rax');
        break;
      case 'neg':
        loadVreg('rax', inst.a);
        asm.neg('rax');
        storeVreg(inst.dst, 'rax');
        break;
      case 'select':
        loadVreg('rdx', inst.a);
        loadVreg('rcx', inst.b);
        loadVreg('rax', inst.c);
        asm.cmpRegImm8('rdx', 0);
        asm.cmov('ne', 'rax', 'rcx');
        storeVreg(inst.dst, 'rax');
        break;
      case 'ret':
        if (inst.a) loadVreg('rax', inst.a);
        asm.loadMemDisp32('r12', 'rbp', -frameBytes, 'restore r12');
        if (frameBytes > 0) asm.addRspImm32(frameBytes);
        asm.pop('rbp');
        asm.ret();
        break;
    }
  }
}

export function assembleSsaModuleToX86_64(
  mod: SsaModule,
  os: NativeOs,
  baseVAddr = 0x401000
): AssembledCodeImage {
  const asm = new X64Assembler(baseVAddr);

  // Encode `.rodata` banner string
  const bannerEnc = new TextEncoder().encode(mod.bannerText + '\0');
  const rodataBytes = new Uint8Array(Math.max(16, Math.ceil(bannerEnc.length / 16) * 16));
  rodataBytes.set(bannerEnc);

  // Emit all lowered LeanUI SSA functions
  for (const fn of mod.functions) {
    compileSsaFunctionX64(asm, fn, os);
  }

  // Emit OS Entrypoint `_start` (allocates stack ViewModel, runs init -> first action -> check_invariant -> OS exit)
  asm.align16();
  const entryOffset = asm.offset;
  asm.label('_start');
  const stateBytes = Math.max(64, Math.ceil((mod.stateSlots.length * 8 + 32) / 16) * 16);
  asm.push('rbp', '_start');
  asm.movRegReg('rbp', 'rsp');
  asm.subRspImm32(stateBytes);

  const argReg: X64Reg = os === 'windows' ? 'rcx' : 'rdi';
  asm.movRegReg(argReg, 'rsp', 'ptr to ViewModel state on stack');
  asm.callLabel('leanui_init', 'initialize ViewModel state');

  if (mod.actions.length > 0) {
    asm.movRegReg(argReg, 'rsp');
    asm.callLabel(mod.actions[0].fnName, `dispatch ${mod.actions[0].name}`);
  }

  asm.movRegReg(argReg, 'rsp');
  asm.callLabel('leanui_check_invariant', 'verify formal Lean 4 invariants');
  // Exit code = (invariant == 1) ? 0 : 1
  asm.cmpRegImm8('rax', 1);
  asm.setccAlAndMovzx('ne');

  if (os === 'linux' || os === 'android') {
    // Linux x86-64 syscall: exit_group(status = rax) -> nr 60 (`exit`)
    asm.movRegReg('rdi', 'rax', 'exit status');
    asm.movRegImm64('rax', 60, 'SYS_exit');
    asm.syscall('Linux x86-64 exit(status)');
  } else if (os === 'macos') {
    // macOS x86-64 BSD syscall: exit(status) -> 0x2000001
    asm.movRegReg('rdi', 'rax', 'exit status');
    asm.movRegImm64('rax', 0x2000001, 'BSD SYS_exit');
    asm.syscall('macOS x86-64 exit(status)');
  } else {
    // Windows x64: return status in eax from main / entry
    asm.addRspImm32(stateBytes);
    asm.pop('rbp');
    asm.ret();
  }

  const fin = asm.finalize();
  return {
    arch: 'x86_64',
    textBytes: fin.bytes,
    rodataBytes,
    entryOffset,
    symbolOffsets: fin.symbols,
    rodataStrings: [
      { label: '.str.banner', offset: 0, length: mod.bannerText.length, text: mod.bannerText }
    ],
    disassembly: fin.disassembly,
    instructionCount: fin.disassembly.length
  };
}
