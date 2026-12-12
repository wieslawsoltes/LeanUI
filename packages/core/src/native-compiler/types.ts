/**
 * In-Browser LLVM-Like Native Binary Compiler Types
 * Targets: Linux (ELF64 x86_64/ARM64), Windows (PE32+ x86_64/ARM64),
 * macOS (Mach-O 64 ARM64/x86_64 + Universal Fat), Android (.so ELF64 + .apk),
 * and iOS (ARM64 Mach-O + .ipa) — 100% pure TypeScript in browser & Node.js!
 */

export type NativeTargetId =
  | 'linux-x64'
  | 'linux-arm64'
  | 'windows-x64'
  | 'windows-arm64'
  | 'macos-arm64'
  | 'macos-x64'
  | 'macos-universal'
  | 'android-apk'
  | 'ios-ipa';

export type NativeArch = 'x86_64' | 'aarch64' | 'universal';
export type NativeOs = 'linux' | 'windows' | 'macos' | 'android' | 'ios';
export type NativeOptLevel = 'O0' | 'O1' | 'O2' | 'O3';
export type NativeContainerFormat =
  | 'ELF64'
  | 'PE32+'
  | 'Mach-O 64'
  | 'Mach-O Universal Fat'
  | 'Android APK (ELF64 + DEX)'
  | 'iOS IPA (Mach-O 64 + Bundle)';

export interface NativeTargetDescriptor {
  id: NativeTargetId;
  triple: string;
  label: string;
  os: NativeOs;
  arch: NativeArch;
  containerFormat: NativeContainerFormat;
  fileExt: string;
  mimeType: string;
  abi: string;
  description: string;
  badge: string;
}

/* ============================================================================
 * Target-Independent SSA IR & Linear-Scan Register Allocation Model
 * ========================================================================== */

export type SsaOp =
  | 'const'
  | 'load_state'
  | 'store_state'
  | 'add'
  | 'sub'
  | 'mul'
  | 'sdiv'
  | 'srem'
  | 'min'
  | 'max'
  | 'cmp_eq'
  | 'cmp_ne'
  | 'cmp_lt'
  | 'cmp_le'
  | 'cmp_gt'
  | 'cmp_ge'
  | 'and'
  | 'or'
  | 'not'
  | 'neg'
  | 'select'
  | 'ret';

export interface SsaInstruction {
  id: number;
  dst?: string;
  op: SsaOp;
  a?: string;
  b?: string;
  c?: string;
  imm?: number;
  slotIndex?: number;
  comment?: string;
}

export interface SsaFunction {
  name: string;
  params: string[];
  returnType: 'i64' | 'void';
  instructions: SsaInstruction[];
}

export interface StateSlotLayout {
  index: number;
  nodeId: string;
  name: string;
  leanType: string;
  byteOffset: number;
  initNumeric: number;
}

export interface ActionDispatchEntry {
  actionIndex: number;
  nodeId: string;
  name: string;
  fnName: string;
}

export interface SsaModule {
  moduleName: string;
  targetTriple: string;
  optLevel: NativeOptLevel;
  stateSlots: StateSlotLayout[];
  actions: ActionDispatchEntry[];
  invariants: Array<{ nodeId: string; name: string; expr: string }>;
  bannerText: string;
  functions: SsaFunction[];
  llvmIrText: string;
  optStats: {
    optLevel: NativeOptLevel;
    instructionsBefore: number;
    instructionsAfter: number;
    constantsFolded: number;
    deadOpsEliminated: number;
    passesRun: string[];
  };
  regAlloc: Array<{
    fnName: string;
    virtualReg: string;
    physicalReg: string;
    spillSlot?: number;
  }>;
}

/* ============================================================================
 * Assembled Machine Code, Sections, Symbols & Disassembly
 * ========================================================================== */

export interface DisasmLine {
  address: number;
  hexBytes: string;
  mnemonic: string;
  operands: string;
  comment?: string;
  symbol?: string;
}

export interface AssembledCodeImage {
  arch: 'x86_64' | 'aarch64';
  textBytes: Uint8Array;
  rodataBytes: Uint8Array;
  entryOffset: number;
  symbolOffsets: Record<string, number>;
  rodataStrings: Array<{ label: string; offset: number; length: number; text: string }>;
  disassembly: DisasmLine[];
  instructionCount: number;
}

export interface BinarySectionInfo {
  name: string;
  virtualAddress: string;
  fileOffset: string;
  sizeBytes: number;
  flags: string;
  purpose: string;
}

export interface BinarySymbolInfo {
  name: string;
  address: string;
  section: string;
  binding: 'GLOBAL' | 'EXPORT' | 'IMPORT' | 'LOCAL';
  type: 'FUNC' | 'OBJECT' | 'SECTION';
}

export interface BinaryHeaderField {
  key: string;
  value: string;
  section: string;
}

export interface BundleEntryInfo {
  path: string;
  sizeBytes: number;
  kind: string;
}

/* ============================================================================
 * In-Browser CPU Emulator Verification Result
 * ========================================================================== */

export interface CpuEmulationResult {
  arch: 'x86_64' | 'aarch64';
  ok: boolean;
  executedInstructions: number;
  exitCode: number;
  stdoutOutput: string;
  registers: Record<string, string>;
  stateBeforeStep: Record<string, number>;
  stateAfterStep: Record<string, number>;
  invariantHeld: boolean;
  matchesSpecEvaluator: boolean;
  summary: string;
}

/* ============================================================================
 * Final Native Compilation Artifact
 * ========================================================================== */

export interface NativeBuildStageTiming {
  stage: string;
  durationMs: number;
  detail: string;
}

export interface NativeCompilationArtifact {
  target: NativeTargetDescriptor;
  appName: string;
  fileName: string;
  optLevel: NativeOptLevel;
  bytes: Uint8Array;
  sizeBytes: number;
  sha256: string;
  magicHex: string;
  llvmIrText: string;
  optStats: SsaModule['optStats'];
  regAlloc: SsaModule['regAlloc'];
  stateSlots: StateSlotLayout[];
  disassembly: DisasmLine[];
  sections: BinarySectionInfo[];
  symbols: BinarySymbolInfo[];
  headers: BinaryHeaderField[];
  bundleEntries: BundleEntryInfo[];
  hexPreview: string;
  emulation: CpuEmulationResult;
  stages: NativeBuildStageTiming[];
  totalDurationMs: number;
  summary: string;
}
