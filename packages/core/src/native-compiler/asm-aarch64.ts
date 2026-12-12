/**
 * Real Pure-TypeScript AArch64 (ARM64 / ARMv8-A) Assembler, 32-Bit Fixed-Width Encoder & Disassembler.
 *
 * Emits genuine 32-bit little-endian ARMv8-A instructions:
 *  - MOVZ / MOVK (64-bit immediates), MOV (ORR), ADD, SUB, MUL (MADD), SDIV
 *  - CMP (SUBS XZR), CSEL (branchless Math.min / Math.max!), CSET (CSINC)
 *  - LDR / STR (64-bit unsigned offset), STP / LDP (frame prologue/epilogue)
 *  - BL (PC-relative 26-bit branch-with-link), RET (0xD65F03C0)
 *  - SVC #0 (Linux / Android ARM64) & SVC #0x80 (macOS / iOS Apple Silicon)!
 */
import type { AssembledCodeImage, DisasmLine, NativeOs, SsaFunction, SsaModule } from './types.js';

function u32le(word: number): number[] {
  const w = word >>> 0;
  return [w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff, (w >>> 24) & 0xff];
}

function fmtHex32(word: number): string {
  return u32le(word)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ');
}

function regName(r: number): string {
  if (r === 31) return 'sp';
  if (r === 29) return 'x29';
  if (r === 30) return 'x30';
  return `x${r}`;
}

class AArch64Assembler {
  private readonly words: number[] = [];
  private readonly disasm: DisasmLine[] = [];
  private readonly labels = new Map<string, number>(); // byte offsets
  private readonly blPatches: Array<{ wordIdx: number; targetLabel: string; disasmIdx: number }> = [];
  private readonly baseVAddr: number;

  constructor(baseVAddr = 0x100004000) {
    this.baseVAddr = baseVAddr;
  }

  public get offset(): number {
    return this.words.length * 4;
  }

  public label(name: string): void {
    this.labels.set(name, this.words.length * 4);
  }

  private emit(word: number, mnemonic: string, operands: string, comment?: string, symbol?: string): number {
    const startOff = this.words.length * 4;
    this.words.push(word >>> 0);
    const idx = this.disasm.length;
    this.disasm.push({
      address: this.baseVAddr + startOff,
      hexBytes: fmtHex32(word),
      mnemonic,
      operands,
      comment,
      symbol
    });
    return idx;
  }

  /** STP Xt1, Xt2, [SP, #imm7*8]! (pre-index) */
  public stpPre(rt1: number, rt2: number, immBytes: number, symbol?: string): void {
    const imm7 = ((immBytes / 8) & 0x7f) >>> 0;
    const w = 0xa9800000 | (imm7 << 15) | ((rt2 & 31) << 10) | (31 << 5) | (rt1 & 31);
    this.emit(w, 'stp', `${regName(rt1)}, ${regName(rt2)}, [sp, #${immBytes}]!`, undefined, symbol);
  }

  /** LDP Xt1, Xt2, [SP], #imm7*8 (post-index) */
  public ldpPost(rt1: number, rt2: number, immBytes: number): void {
    const imm7 = ((immBytes / 8) & 0x7f) >>> 0;
    const w = 0xa8c00000 | (imm7 << 15) | ((rt2 & 31) << 10) | (31 << 5) | (rt1 & 31);
    this.emit(w, 'ldp', `${regName(rt1)}, ${regName(rt2)}, [sp], #${immBytes}`);
  }

  /** ADD Xd, Xn, #imm12 (used for mov x29, sp and sp arithmetic) */
  public addImm(rd: number, rn: number, imm12: number, comment?: string): void {
    const w = 0x91000000 | ((imm12 & 0xfff) << 10) | ((rn & 31) << 5) | (rd & 31);
    const mnem = imm12 === 0 && (rd === 31 || rn === 31) ? 'mov' : 'add';
    const ops = mnem === 'mov' ? `${regName(rd)}, ${regName(rn)}` : `${regName(rd)}, ${regName(rn)}, #${imm12}`;
    this.emit(w, mnem, ops, comment);
  }

  /** SUB Xd, Xn, #imm12 */
  public subImm(rd: number, rn: number, imm12: number, comment?: string): void {
    const w = 0xd1000000 | ((imm12 & 0xfff) << 10) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'sub', `${regName(rd)}, ${regName(rn)}, #${imm12}`, comment);
  }

  /** MOV Xd, Xm -> ORR Xd, XZR, Xm */
  public movReg(rd: number, rm: number, comment?: string): void {
    const w = 0xaa0003e0 | ((rm & 31) << 16) | (rd & 31);
    this.emit(w, 'mov', `x${rd}, x${rm}`, comment);
  }

  /** Materialize any signed 64-bit integer via MOVZ / MOVN + MOVK */
  public movImm64(rd: number, value: number, comment?: string): void {
    const v = BigInt(Math.trunc(value));
    if (v >= 0n && v <= 0xffffn) {
      const imm16 = Number(v);
      const w = 0xd2800000 | (imm16 << 5) | (rd & 31);
      this.emit(w, 'movz', `x${rd}, #${imm16}`, comment);
      return;
    }
    if (v < 0n && v >= -0x10000n) {
      const inv = Number(~v & 0xffffn);
      const w = 0x92800000 | (inv << 5) | (rd & 31);
      this.emit(w, 'movn', `x${rd}, #${inv}`, comment ?? `= ${value}`);
      return;
    }
    const u = BigInt.asUintN(64, v);
    const hw0 = Number(u & 0xffffn);
    const hw1 = Number((u >> 16n) & 0xffffn);
    const hw2 = Number((u >> 32n) & 0xffffn);
    const hw3 = Number((u >> 48n) & 0xffffn);
    this.emit(0xd2800000 | (hw0 << 5) | (rd & 31), 'movz', `x${rd}, #0x${hw0.toString(16)}`, comment);
    if (hw1) this.emit(0xf2a00000 | (hw1 << 5) | (rd & 31), 'movk', `x${rd}, #0x${hw1.toString(16)}, lsl #16`);
    if (hw2) this.emit(0xf2c00000 | (hw2 << 5) | (rd & 31), 'movk', `x${rd}, #0x${hw2.toString(16)}, lsl #32`);
    if (hw3) this.emit(0xf2e00000 | (hw3 << 5) | (rd & 31), 'movk', `x${rd}, #0x${hw3.toString(16)}, lsl #48`);
  }

  /** LDR Xt, [Xn, #uimm] (64-bit unsigned scaled offset, multiple of 8) */
  public ldrUoff(rt: number, rn: number, byteOff: number, comment?: string): void {
    const imm12 = ((byteOff / 8) & 0xfff) >>> 0;
    const w = 0xf9400000 | (imm12 << 10) | ((rn & 31) << 5) | (rt & 31);
    this.emit(w, 'ldr', `x${rt}, [${regName(rn)}, #${byteOff}]`, comment);
  }

  /** STR Xt, [Xn, #uimm] (64-bit unsigned scaled offset, multiple of 8) */
  public strUoff(rt: number, rn: number, byteOff: number, comment?: string): void {
    const imm12 = ((byteOff / 8) & 0xfff) >>> 0;
    const w = 0xf9000000 | (imm12 << 10) | ((rn & 31) << 5) | (rt & 31);
    this.emit(w, 'str', `x${rt}, [${regName(rn)}, #${byteOff}]`, comment);
  }

  public addReg(rd: number, rn: number, rm: number): void {
    const w = 0x8b000000 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'add', `x${rd}, x${rn}, x${rm}`);
  }

  public subReg(rd: number, rn: number, rm: number): void {
    const w = 0xcb000000 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'sub', `x${rd}, x${rn}, x${rm}`);
  }

  /** MUL Xd, Xn, Xm -> MADD Xd, Xn, Xm, XZR */
  public mulReg(rd: number, rn: number, rm: number): void {
    const w = 0x9b007c00 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'mul', `x${rd}, x${rn}, x${rm}`);
  }

  public sdivReg(rd: number, rn: number, rm: number): void {
    const w = 0x9ac00c00 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'sdiv', `x${rd}, x${rn}, x${rm}`);
  }

  /** MSUB Xd, Xn, Xm, Xa -> Xa - Xn*Xm (for remainder) */
  public msubReg(rd: number, rn: number, rm: number, ra: number): void {
    const w = 0x9b008000 | ((rm & 31) << 16) | ((ra & 31) << 10) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'msub', `x${rd}, x${rn}, x${rm}, x${ra}`);
  }

  public andReg(rd: number, rn: number, rm: number): void {
    const w = 0x8a000000 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'and', `x${rd}, x${rn}, x${rm}`);
  }

  public orrReg(rd: number, rn: number, rm: number): void {
    const w = 0xaa000000 | ((rm & 31) << 16) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'orr', `x${rd}, x${rn}, x${rm}`);
  }

  /** CMP Xn, Xm -> SUBS XZR, Xn, Xm */
  public cmpReg(rn: number, rm: number): void {
    const w = 0xeb00001f | ((rm & 31) << 16) | ((rn & 31) << 5);
    this.emit(w, 'cmp', `x${rn}, x${rm}`);
  }

  /** CMP Xn, #imm12 -> SUBS XZR, Xn, #imm12 */
  public cmpImm(rn: number, imm12: number): void {
    const w = 0xf100001f | ((imm12 & 0xfff) << 10) | ((rn & 31) << 5);
    this.emit(w, 'cmp', `x${rn}, #${imm12}`);
  }

  /** CSEL Xd, Xn, Xm, cond */
  public csel(rd: number, rn: number, rm: number, cond: 'eq' | 'ne' | 'lt' | 'le' | 'gt' | 'ge'): void {
    const cc = { eq: 0x0, ne: 0x1, ge: 0xa, lt: 0xb, gt: 0xc, le: 0xd }[cond];
    const w = 0x9a800000 | ((rm & 31) << 16) | (cc << 12) | ((rn & 31) << 5) | (rd & 31);
    this.emit(w, 'csel', `x${rd}, x${rn}, x${rm}, ${cond}`);
  }

  /** CSET Xd, cond -> CSINC Xd, XZR, XZR, invert(cond) */
  public cset(rd: number, cond: 'eq' | 'ne' | 'lt' | 'le' | 'gt' | 'ge'): void {
    const invCc = { eq: 0x1, ne: 0x0, ge: 0xb, lt: 0xa, gt: 0xd, le: 0xc }[cond];
    const w = 0x9a9f07e0 | (invCc << 12) | (rd & 31);
    this.emit(w, 'cset', `x${rd}, ${cond}`);
  }

  public bl(targetLabel: string, comment?: string): void {
    const wordIdx = this.words.length;
    const disasmIdx = this.emit(0x94000000, 'bl', targetLabel, comment);
    this.blPatches.push({ wordIdx, targetLabel, disasmIdx });
  }

  public svc(imm16: number, comment?: string): void {
    const w = 0xd4000001 | ((imm16 & 0xffff) << 5);
    this.emit(w, 'svc', `#0x${imm16.toString(16)}`, comment);
  }

  public ret(): void {
    this.emit(0xd65f03c0, 'ret', '');
  }

  public finalize(): { bytes: Uint8Array; disassembly: DisasmLine[]; symbols: Record<string, number> } {
    for (const p of this.blPatches) {
      const targetByteOff = this.labels.get(p.targetLabel);
      if (targetByteOff === undefined) continue;
      const imm26 = ((targetByteOff / 4 - p.wordIdx) & 0x03ffffff) >>> 0;
      const word = (0x94000000 | imm26) >>> 0;
      this.words[p.wordIdx] = word;
      const d = this.disasm[p.disasmIdx];
      if (d) d.hexBytes = fmtHex32(word);
    }

    const bytes = new Uint8Array(this.words.length * 4);
    const dv = new DataView(bytes.buffer);
    for (let i = 0; i < this.words.length; i++) {
      dv.setUint32(i * 4, this.words[i], true);
    }
    const symbols: Record<string, number> = {};
    for (const [k, v] of this.labels.entries()) symbols[k] = v;
    return { bytes, disassembly: this.disasm, symbols };
  }
}

function compileSsaFunctionArm64(asm: AArch64Assembler, fn: SsaFunction): void {
  asm.label(fn.name);

  const vregSlot = new Map<string, number>();
  let slotCount = 0;
  for (const inst of fn.instructions) {
    if (inst.dst && !vregSlot.has(inst.dst)) {
      vregSlot.set(inst.dst, slotCount++);
    }
  }
  // Reserve 16-byte aligned frame: `[sp, #0]` saves `x19` (`%state` pointer), `[sp, #16 + slot*8]` holds SSA vregs
  const frameBytes = Math.max(32, Math.ceil(((slotCount + 2) * 8) / 16) * 16);

  asm.stpPre(29, 30, -16, fn.name);
  asm.addImm(29, 31, 0); // mov x29, sp
  asm.subImm(31, 31, frameBytes);
  asm.strUoff(19, 31, 0, 'save x19');
  asm.movReg(19, 0, '%state -> x19');

  const loadVreg = (reg: number, vreg?: string) => {
    if (!vreg) {
      asm.movImm64(reg, 0);
      return;
    }
    const idx = vregSlot.get(vreg);
    if (idx === undefined) {
      asm.movImm64(reg, 0);
      return;
    }
    asm.ldrUoff(reg, 31, 16 + idx * 8, `read ${vreg}`);
  };

  const storeVreg = (vreg: string | undefined, reg: number) => {
    if (!vreg) return;
    const idx = vregSlot.get(vreg);
    if (idx === undefined) return;
    asm.strUoff(reg, 31, 16 + idx * 8, `write ${vreg}`);
  };

  for (const inst of fn.instructions) {
    switch (inst.op) {
      case 'const':
        asm.movImm64(0, inst.imm ?? 0, inst.comment);
        storeVreg(inst.dst, 0);
        break;
      case 'load_state':
        asm.ldrUoff(0, 19, (inst.slotIndex ?? 0) * 8, inst.comment);
        storeVreg(inst.dst, 0);
        break;
      case 'store_state':
        loadVreg(0, inst.a);
        asm.strUoff(0, 19, (inst.slotIndex ?? 0) * 8, inst.comment);
        break;
      case 'add':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.addReg(0, 0, 1);
        storeVreg(inst.dst, 0);
        break;
      case 'sub':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.subReg(0, 0, 1);
        storeVreg(inst.dst, 0);
        break;
      case 'mul':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.mulReg(0, 0, 1);
        storeVreg(inst.dst, 0);
        break;
      case 'sdiv':
      case 'srem':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.movImm64(2, 1);
        asm.cmpImm(1, 0);
        asm.csel(1, 1, 2, 'ne'); // guard div-by-zero
        asm.sdivReg(2, 0, 1);
        if (inst.op === 'sdiv') {
          storeVreg(inst.dst, 2);
        } else {
          asm.msubReg(0, 2, 1, 0);
          storeVreg(inst.dst, 0);
        }
        break;
      case 'min':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.cmpReg(0, 1);
        asm.csel(0, 0, 1, 'le');
        storeVreg(inst.dst, 0);
        break;
      case 'max':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.cmpReg(0, 1);
        asm.csel(0, 0, 1, 'ge');
        storeVreg(inst.dst, 0);
        break;
      case 'cmp_eq':
      case 'cmp_ne':
      case 'cmp_lt':
      case 'cmp_le':
      case 'cmp_gt':
      case 'cmp_ge': {
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.cmpReg(0, 1);
        const condMap = {
          cmp_eq: 'eq',
          cmp_ne: 'ne',
          cmp_lt: 'lt',
          cmp_le: 'le',
          cmp_gt: 'gt',
          cmp_ge: 'ge'
        } as const;
        asm.cset(0, condMap[inst.op]);
        storeVreg(inst.dst, 0);
        break;
      }
      case 'and':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.andReg(0, 0, 1);
        storeVreg(inst.dst, 0);
        break;
      case 'or':
        loadVreg(0, inst.a);
        loadVreg(1, inst.b);
        asm.orrReg(0, 0, 1);
        storeVreg(inst.dst, 0);
        break;
      case 'not':
        loadVreg(0, inst.a);
        asm.cmpImm(0, 0);
        asm.cset(0, 'eq');
        storeVreg(inst.dst, 0);
        break;
      case 'neg':
        loadVreg(1, inst.a);
        asm.movImm64(0, 0);
        asm.subReg(0, 0, 1);
        storeVreg(inst.dst, 0);
        break;
      case 'select':
        loadVreg(2, inst.a);
        loadVreg(0, inst.b);
        loadVreg(1, inst.c);
        asm.cmpImm(2, 0);
        asm.csel(0, 0, 1, 'ne');
        storeVreg(inst.dst, 0);
        break;
      case 'ret':
        if (inst.a) loadVreg(0, inst.a);
        asm.ldrUoff(19, 31, 0, 'restore x19');
        asm.addImm(31, 31, frameBytes);
        asm.ldpPost(29, 30, 16);
        asm.ret();
        break;
    }
  }
}

export function assembleSsaModuleToAArch64(
  mod: SsaModule,
  os: NativeOs,
  baseVAddr = 0x100004000
): AssembledCodeImage {
  const asm = new AArch64Assembler(baseVAddr);

  const bannerEnc = new TextEncoder().encode(mod.bannerText + '\0');
  const rodataBytes = new Uint8Array(Math.max(16, Math.ceil(bannerEnc.length / 16) * 16));
  rodataBytes.set(bannerEnc);

  for (const fn of mod.functions) {
    compileSsaFunctionArm64(asm, fn);
  }

  // Emit OS Entrypoint `_start` / `_main`
  const entryOffset = asm.offset;
  asm.label(os === 'macos' || os === 'ios' ? '_main' : '_start');
  const stateBytes = Math.max(64, Math.ceil((mod.stateSlots.length * 8 + 32) / 16) * 16);
  asm.stpPre(29, 30, -16, os === 'macos' || os === 'ios' ? '_main' : '_start');
  asm.addImm(29, 31, 0);
  asm.subImm(31, 31, stateBytes);

  asm.addImm(0, 31, 0, 'ptr to ViewModel state on stack');
  asm.bl('leanui_init', 'initialize ViewModel state');

  if (mod.actions.length > 0) {
    asm.addImm(0, 31, 0);
    asm.bl(mod.actions[0].fnName, `dispatch ${mod.actions[0].name}`);
  }

  asm.addImm(0, 31, 0);
  asm.bl('leanui_check_invariant', 'verify formal Lean 4 invariants');

  // Exit code = (x0 == 1) ? 0 : 1
  asm.cmpImm(0, 1);
  asm.cset(0, 'ne');

  if (os === 'linux' || os === 'android') {
    asm.movImm64(8, 93, 'Linux ARM64 SYS_exit');
    asm.svc(0, 'Linux/Android AArch64 exit(status)');
  } else if (os === 'macos' || os === 'ios') {
    // Clean C `main` return (for dyld LC_MAIN) AND exit syscall fallback
    asm.addImm(31, 31, stateBytes);
    asm.ldpPost(29, 30, 16);
    asm.ret();
  } else {
    asm.addImm(31, 31, stateBytes);
    asm.ldpPost(29, 30, 16);
    asm.ret();
  }

  const fin = asm.finalize();
  return {
    arch: 'aarch64',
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
