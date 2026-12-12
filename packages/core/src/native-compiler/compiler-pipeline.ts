/**
 * Unified In-Browser LLVM-Like Native Binary Compiler Pipeline
 *
 * Compiles any LeanUI `SpecGraph` end-to-end in pure TypeScript (zero server required!):
 *   SpecGraph → LLVM SSA IR → Opt Passes (-O0..-O3) → Linear-Scan RegAlloc →
 *   Hardware Assembler (x86-64 / AArch64) → Binary Linker & Code Signer
 *   (ELF64 / PE32+ / Mach-O 64 / Universal Fat / Android APK / iOS IPA) →
 *   In-Browser CPU Emulator Verification!
 */
import { writeZipArchive } from '../design-interop/zip-codec.js';
import type { SpecGraph } from '../types.js';
import { sanitizeIdent } from '../utils.js';
import { assembleSsaModuleToAArch64 } from './asm-aarch64.js';
import { assembleSsaModuleToX86_64 } from './asm-x86-64.js';
import { emulateNativeBinary } from './cpu-emulator.js';
import {
  linkElf64Binary,
  linkMachO64Binary,
  linkPe32PlusBinary,
  linkUniversalFatMachO,
  packageAndroidApk,
  packageIosIpa
} from './linkers.js';
import { sha256Hex } from './sha256.js';
import { lowerSpecGraphToSsaModule } from './ssa-ir-lowering.js';
import type {
  NativeBuildStageTiming,
  NativeCompilationArtifact,
  NativeOptLevel,
  NativeTargetDescriptor,
  NativeTargetId
} from './types.js';

export const NATIVE_TARGET_CATALOG: readonly NativeTargetDescriptor[] = [
  {
    id: 'linux-x64',
    triple: 'x86_64-unknown-linux-gnu',
    label: 'Linux x86-64 (ELF64)',
    os: 'linux',
    arch: 'x86_64',
    containerFormat: 'ELF64',
    fileExt: '.elf',
    mimeType: 'application/x-executable',
    abi: 'System V AMD64 · Linux syscall',
    description: 'Standalone 64-bit x86-64 ELF64 executable with .text, .rodata & .symtab.',
    badge: '🐧 Linux x64'
  },
  {
    id: 'linux-arm64',
    triple: 'aarch64-unknown-linux-gnu',
    label: 'Linux ARM64 (ELF64)',
    os: 'linux',
    arch: 'aarch64',
    containerFormat: 'ELF64',
    fileExt: '-arm64.elf',
    mimeType: 'application/x-executable',
    abi: 'AAPCS64 · Linux svc #0',
    description: 'Standalone 64-bit AArch64 ELF64 executable for ARM servers, Raspberry Pi & containers.',
    badge: '🐧 Linux ARM64'
  },
  {
    id: 'windows-x64',
    triple: 'x86_64-pc-windows-msvc',
    label: 'Windows x64 (PE32+ .exe)',
    os: 'windows',
    arch: 'x86_64',
    containerFormat: 'PE32+',
    fileExt: '.exe',
    mimeType: 'application/vnd.microsoft.portable-executable',
    abi: 'Microsoft x64 · KERNEL32.dll IAT',
    description: 'Native Windows 64-bit PE32+ executable with DOS stub, .text, .rdata & KERNEL32 import table.',
    badge: '🪟 Windows x64'
  },
  {
    id: 'windows-arm64',
    triple: 'aarch64-pc-windows-msvc',
    label: 'Windows ARM64 (PE32+ .exe)',
    os: 'windows',
    arch: 'aarch64',
    containerFormat: 'PE32+',
    fileExt: '-arm64.exe',
    mimeType: 'application/vnd.microsoft.portable-executable',
    abi: 'Windows ARM64 · KERNEL32.dll IAT',
    description: 'Native Windows on ARM (Snapdragon / Surface) PE32+ executable.',
    badge: '🪟 Windows ARM64'
  },
  {
    id: 'macos-arm64',
    triple: 'arm64-apple-darwin',
    label: 'macOS Apple Silicon (Mach-O 64)',
    os: 'macos',
    arch: 'aarch64',
    containerFormat: 'Mach-O 64',
    fileExt: '-macos-arm64.macho',
    mimeType: 'application/x-mach-binary',
    abi: 'Apple ARM64 · dyld LC_MAIN · Ad-Hoc SHA-256',
    description: 'Native Apple Silicon Mach-O 64 executable with 16KB segments & embedded SHA-256 CodeDirectory.',
    badge: '🍎 macOS ARM64'
  },
  {
    id: 'macos-x64',
    triple: 'x86_64-apple-darwin',
    label: 'macOS Intel x86-64 (Mach-O 64)',
    os: 'macos',
    arch: 'x86_64',
    containerFormat: 'Mach-O 64',
    fileExt: '-macos-x64.macho',
    mimeType: 'application/x-mach-binary',
    abi: 'Apple x86_64 · dyld LC_MAIN · Ad-Hoc SHA-256',
    description: 'Native Intel macOS Mach-O 64 executable with LC_CODE_SIGNATURE.',
    badge: '🍎 macOS Intel'
  },
  {
    id: 'macos-universal',
    triple: 'universal-apple-darwin',
    label: 'macOS Universal Fat (ARM64 + x64)',
    os: 'macos',
    arch: 'universal',
    containerFormat: 'Mach-O Universal Fat',
    fileExt: '-macos-universal.macho',
    mimeType: 'application/x-mach-binary',
    abi: 'FAT_MAGIC 0xCAFEBABE · ARM64 + x86_64',
    description: 'Apple Universal Binary combining signed Apple Silicon ARM64 & Intel x86_64 slices.',
    badge: '🍎 macOS Universal'
  },
  {
    id: 'android-apk',
    triple: 'aarch64-linux-android',
    label: 'Android Mobile (.apk + Multi-ABI .so)',
    os: 'android',
    arch: 'aarch64',
    containerFormat: 'Android APK (ELF64 + DEX)',
    fileExt: '.apk',
    mimeType: 'application/vnd.android.package-archive',
    abi: 'Android NDK arm64-v8a + x86_64 + DEX 035',
    description: 'Complete Android APK archive with native arm64-v8a & x86_64 ELF64 .so libs, classes.dex & SHA-256 manifest.',
    badge: '🤖 Android .apk'
  },
  {
    id: 'ios-ipa',
    triple: 'arm64-apple-ios',
    label: 'iOS Mobile (.ipa + ARM64 Mach-O)',
    os: 'ios',
    arch: 'aarch64',
    containerFormat: 'iOS IPA (Mach-O 64 + Bundle)',
    fileExt: '.ipa',
    mimeType: 'application/octet-stream',
    abi: 'iOS 17 ARM64 · UIKit/Foundation · Ad-Hoc SHA-256',
    description: 'Complete iOS .ipa app bundle containing signed ARM64 Mach-O binary, Info.plist, PkgInfo & AppIcon.',
    badge: '📱 iOS .ipa'
  }
];

export function getNativeTargetDescriptor(id: NativeTargetId): NativeTargetDescriptor {
  return NATIVE_TARGET_CATALOG.find((t) => t.id === id) || NATIVE_TARGET_CATALOG[0];
}

function formatHexPreview(bytes: Uint8Array, maxBytes = 256): string {
  const len = Math.min(bytes.length, maxBytes);
  const lines: string[] = [];
  for (let off = 0; off < len; off += 16) {
    const addr = off.toString(16).padStart(8, '0');
    const hexCols: string[] = [];
    let ascii = '';
    for (let i = 0; i < 16; i++) {
      if (off + i < len) {
        const b = bytes[off + i];
        hexCols.push(b.toString(16).padStart(2, '0'));
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      } else {
        hexCols.push('  ');
      }
    }
    lines.push(`${addr}  ${hexCols.slice(0, 8).join(' ')}  ${hexCols.slice(8).join(' ')}  |${ascii}|`);
  }
  return lines.join('\n');
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

export function compileGraphToNativeBinary(
  graph: SpecGraph,
  targetId: NativeTargetId,
  opts?: { optLevel?: NativeOptLevel }
): NativeCompilationArtifact {
  const tStart = nowMs();
  const target = getNativeTargetDescriptor(targetId);
  const optLevel: NativeOptLevel = opts?.optLevel ?? 'O2';
  const appName = sanitizeIdent(graph.title || 'LeanUIApp');
  const stages: NativeBuildStageTiming[] = [];

  // Stage 1: Lower SpecGraph -> SSA IR + Optimize + Linear-Scan RegAlloc
  const primaryArch: 'x86_64' | 'aarch64' = target.arch === 'x86_64' ? 'x86_64' : 'aarch64';
  const t1 = nowMs();
  const primarySsa = lowerSpecGraphToSsaModule(graph, target.triple, primaryArch, optLevel);
  stages.push({
    stage: 'GraphIR → LLVM SSA IR + Opt Passes',
    durationMs: Number(Math.max(0.1, nowMs() - t1).toFixed(2)),
    detail: `${primarySsa.functions.length} fn(s), ${primarySsa.optStats.instructionsBefore} → ${primarySsa.optStats.instructionsAfter} SSA ops (-${optLevel})`
  });

  // Stage 2: Hardware Instruction Selection & Assembly
  const t2 = nowMs();
  const primaryImg =
    primaryArch === 'x86_64'
      ? assembleSsaModuleToX86_64(primarySsa, target.os, target.os === 'windows' ? 0x140001000 : 0x401000)
      : assembleSsaModuleToAArch64(primarySsa, target.os, target.os === 'macos' || target.os === 'ios' ? 0x100001000 : 0x401000);
  stages.push({
    stage: `${primaryArch} Hardware Assembler`,
    durationMs: Number(Math.max(0.1, nowMs() - t2).toFixed(2)),
    detail: `${primaryImg.instructionCount} instructions (${primaryImg.textBytes.length} bytes .text)`
  });

  // Stage 3: Native Container Linker, Code Signer & Mobile Packager
  const t3 = nowMs();
  let linked;
  if (targetId === 'linux-x64' || targetId === 'linux-arm64') {
    linked = linkElf64Binary(primaryImg, { sharedLibrary: false, osLabel: `Linux (${primaryArch})` });
  } else if (targetId === 'windows-x64' || targetId === 'windows-arm64') {
    linked = linkPe32PlusBinary(primaryImg);
  } else if (targetId === 'macos-arm64' || targetId === 'macos-x64') {
    linked = linkMachO64Binary(primaryImg, { platform: 'macos', appId: `com.leanui.${appName.toLowerCase()}` });
  } else if (targetId === 'macos-universal') {
    const armLinked = linkMachO64Binary(primaryImg, { platform: 'macos', appId: `com.leanui.${appName.toLowerCase()}` });
    const x64Ssa = lowerSpecGraphToSsaModule(graph, 'x86_64-apple-darwin', 'x86_64', optLevel);
    const x64Img = assembleSsaModuleToX86_64(x64Ssa, 'macos', 0x100001000);
    const x64Linked = linkMachO64Binary(x64Img, { platform: 'macos', appId: `com.leanui.${appName.toLowerCase()}` });
    linked = linkUniversalFatMachO(armLinked, x64Linked);
  } else if (targetId === 'android-apk') {
    const armSo = linkElf64Binary(primaryImg, { sharedLibrary: true, osLabel: 'Android arm64-v8a' });
    const x64Ssa = lowerSpecGraphToSsaModule(graph, 'x86_64-linux-android', 'x86_64', optLevel);
    const x64Img = assembleSsaModuleToX86_64(x64Ssa, 'android', 0x1000);
    const x64So = linkElf64Binary(x64Img, { sharedLibrary: true, osLabel: 'Android x86_64' });
    linked = packageAndroidApk(appName, armSo, x64So);
  } else {
    // ios-ipa
    const iosMachO = linkMachO64Binary(primaryImg, { platform: 'ios', appId: `com.leanui.${appName.toLowerCase()}` });
    linked = packageIosIpa(appName, iosMachO);
  }
  stages.push({
    stage: `${target.containerFormat} Linker & Signer`,
    durationMs: Number(Math.max(0.1, nowMs() - t3).toFixed(2)),
    detail: `${linked.bytes.length.toLocaleString()} bytes emitted (${linked.sections.length} sections)`
  });

  // Stage 4: In-Browser CPU Emulator Bit-Exact Verification
  const t4 = nowMs();
  const emulation = emulateNativeBinary(graph, primarySsa, primaryImg, target.os);
  stages.push({
    stage: `In-Browser ${primaryArch} CPU Emulator Verify`,
    durationMs: Number(Math.max(0.1, nowMs() - t4).toFixed(2)),
    detail: emulation.summary
  });

  const sha256 = sha256Hex(linked.bytes);
  const magicHex = Array.from(linked.bytes.subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join(' ');
  const fileName = `${appName}${target.fileExt}`;
  const totalDurationMs = Number(Math.max(0.2, nowMs() - tStart).toFixed(2));

  return {
    target,
    appName,
    fileName,
    optLevel,
    bytes: linked.bytes,
    sizeBytes: linked.bytes.length,
    sha256,
    magicHex,
    llvmIrText: primarySsa.llvmIrText,
    optStats: primarySsa.optStats,
    regAlloc: primarySsa.regAlloc,
    stateSlots: primarySsa.stateSlots,
    disassembly: primaryImg.disassembly,
    sections: linked.sections,
    symbols: linked.symbols,
    headers: linked.headers,
    bundleEntries: linked.bundleEntries,
    hexPreview: formatHexPreview(linked.bytes, 256),
    emulation,
    stages,
    totalDurationMs,
    summary: `Built ${fileName} (${target.containerFormat}, ${(linked.bytes.length / 1024).toFixed(1)} KB) in ${totalDurationMs}ms · ${emulation.ok ? '✓ CPU Verified' : '⚠ Check Emulator'}`
  };
}

/**
 * 1-Click All-5-Platform Release Matrix Build (Linux + Windows + macOS Universal + Android .apk + iOS .ipa)
 * plus a downloadable combined `.zip` release bundle generated 100% client-side in the browser!
 */
export function compileGraphToAllPlatforms(
  graph: SpecGraph,
  opts?: { optLevel?: NativeOptLevel; includeAllArches?: boolean }
): {
  artifacts: NativeCompilationArtifact[];
  releaseBundleZip: Uint8Array;
  releaseBundleFileName: string;
  totalBytes: number;
  totalDurationMs: number;
  allVerified: boolean;
} {
  const t0 = nowMs();
  const targetIds: NativeTargetId[] = opts?.includeAllArches
    ? NATIVE_TARGET_CATALOG.map((t) => t.id)
    : ['linux-x64', 'linux-arm64', 'windows-x64', 'macos-universal', 'android-apk', 'ios-ipa'];

  const artifacts = targetIds.map((id) => compileGraphToNativeBinary(graph, id, { optLevel: opts?.optLevel ?? 'O2' }));
  const appName = sanitizeIdent(graph.title || 'LeanUIApp');

  const zipFiles: Record<string, Uint8Array | string> = {};
  const manifestLines = [
    `LeanUI Native Release Bundle — ${appName} (-${opts?.optLevel ?? 'O2'})`,
    `Built 100% in-browser by LeanUI LLVM-Like Native Compiler`,
    ''
  ];
  for (const art of artifacts) {
    zipFiles[`${art.target.os}/${art.fileName}`] = art.bytes;
    manifestLines.push(`${art.sha256}  ${art.target.os}/${art.fileName}  (${art.sizeBytes} bytes, ${art.target.triple})`);
  }
  zipFiles['SHA256SUMS.txt'] = manifestLines.join('\n') + '\n';

  const releaseBundleZip = writeZipArchive(zipFiles, { compress: true });
  return {
    artifacts,
    releaseBundleZip,
    releaseBundleFileName: `${appName}-all-platforms-native.zip`,
    totalBytes: artifacts.reduce((s, a) => s + a.sizeBytes, 0),
    totalDurationMs: Number(Math.max(0.5, nowMs() - t0).toFixed(2)),
    allVerified: artifacts.every((a) => a.emulation.ok)
  };
}
