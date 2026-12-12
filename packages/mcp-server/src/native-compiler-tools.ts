/**
 * Rule 11 MCP Parity Tools for the In-Browser LLVM-Like Native Binary Compiler
 * (Linux ELF64, Windows PE32+, macOS Mach-O 64 & Universal Fat, Android APK, iOS IPA).
 */
import {
  NATIVE_TARGET_CATALOG,
  compileGraphToAllPlatforms,
  compileGraphToNativeBinary,
  type NativeOptLevel,
  type NativeTargetId,
  type SpecGraph
} from '@leanui/core';
import type { McpToolDefinition } from './protocol.js';

export interface NativeCompilerMcpContext {
  getActiveGraph: () => SpecGraph;
}

export const NATIVE_COMPILER_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_native_list_targets',
    description:
      'List all 9 supported in-browser LLVM-like native binary targets across Linux (ELF64 x64/ARM64), Windows (PE32+ x64/ARM64), macOS (Mach-O 64 ARM64/x64/Universal Fat), Android (.apk + multi-ABI .so + DEX), and iOS (.ipa + ARM64 Mach-O).',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'leanui_native_compile',
    description:
      'Compile the active LeanUI module in-memory into a spec-compliant native executable or mobile bundle, run the in-browser x86-64/AArch64 CPU emulator to verify bit-exact equivalence with SpecGraph, and return headers, sections, disassembly, SHA-256 & optional base64 binary.',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          enum: [
            'linux-x64',
            'linux-arm64',
            'windows-x64',
            'windows-arm64',
            'macos-arm64',
            'macos-x64',
            'macos-universal',
            'android-apk',
            'ios-ipa'
          ],
          description: 'Target triple ID (default: macos-universal).'
        },
        optLevel: {
          type: 'string',
          enum: ['O0', 'O1', 'O2', 'O3'],
          description: 'LLVM SSA optimization level (default: O2).'
        },
        includeBase64: {
          type: 'boolean',
          description: 'Whether to include the raw base64-encoded binary payload in structuredContent.'
        }
      }
    }
  },
  {
    name: 'leanui_native_build_matrix',
    description:
      'Run a 1-click all-5-platform native release matrix build (Linux x64/ARM64, Windows x64, macOS Universal Fat, Android .apk, iOS .ipa) with full CPU emulator verification and combined release ZIP manifest.',
    inputSchema: {
      type: 'object',
      properties: {
        optLevel: {
          type: 'string',
          enum: ['O0', 'O1', 'O2', 'O3'],
          description: 'Optimization level (default: O2).'
        }
      }
    }
  }
];

export async function handleNativeCompilerMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: NativeCompilerMcpContext
): Promise<{ content: Array<{ type: 'text'; text: string }>; structuredContent: Record<string, unknown> } | null> {
  if (name === 'leanui_native_list_targets') {
    return {
      content: [
        {
          type: 'text',
          text: `LeanUI Native Compiler supports ${NATIVE_TARGET_CATALOG.length} targets across Linux, Windows, macOS, Android & iOS.`
        }
      ],
      structuredContent: {
        count: NATIVE_TARGET_CATALOG.length,
        targets: NATIVE_TARGET_CATALOG
      }
    };
  }

  if (name === 'leanui_native_compile') {
    const graph = ctx.getActiveGraph();
    const targetId = (String(args.target || 'macos-universal') as NativeTargetId);
    const optLevel = (String(args.optLevel || 'O2') as NativeOptLevel);
    const art = compileGraphToNativeBinary(graph, targetId, { optLevel });
    const payload: Record<string, unknown> = {
      target: art.target,
      fileName: art.fileName,
      optLevel: art.optLevel,
      sizeBytes: art.sizeBytes,
      sha256: art.sha256,
      magicHex: art.magicHex,
      optStats: art.optStats,
      headers: art.headers,
      sections: art.sections,
      symbols: art.symbols,
      bundleEntries: art.bundleEntries,
      emulation: art.emulation,
      instructionCount: art.disassembly.length,
      disassemblyPreview: art.disassembly.slice(0, 24),
      stages: art.stages,
      totalDurationMs: art.totalDurationMs
    };
    if (args.includeBase64) {
      payload.base64 = Buffer.from(art.bytes).toString('base64');
    }
    return {
      content: [{ type: 'text', text: art.summary }],
      structuredContent: payload
    };
  }

  if (name === 'leanui_native_build_matrix') {
    const graph = ctx.getActiveGraph();
    const optLevel = (String(args.optLevel || 'O2') as NativeOptLevel);
    const matrix = compileGraphToAllPlatforms(graph, { optLevel });
    return {
      content: [
        {
          type: 'text',
          text: `Built ${matrix.artifacts.length} native platform binaries (${(matrix.totalBytes / 1024).toFixed(1)} KB total) in ${matrix.totalDurationMs}ms · All CPU Verified: ${matrix.allVerified}`
        }
      ],
      structuredContent: {
        allVerified: matrix.allVerified,
        totalBytes: matrix.totalBytes,
        totalDurationMs: matrix.totalDurationMs,
        releaseBundleFileName: matrix.releaseBundleFileName,
        releaseBundleZipBytes: matrix.releaseBundleZip.length,
        artifacts: matrix.artifacts.map((a) => ({
          targetId: a.target.id,
          triple: a.target.triple,
          containerFormat: a.target.containerFormat,
          fileName: a.fileName,
          sizeBytes: a.sizeBytes,
          sha256: a.sha256,
          emulationOk: a.emulation.ok
        }))
      }
    };
  }

  return null;
}
