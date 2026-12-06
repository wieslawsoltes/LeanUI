import {
  extractFrameworkUxSummary,
  extractFullGraphSemantics,
  extractOsHardwareGraphSummary,
  getAllModules,
  resolveModuleGraph,
  sanitizeIdent,
  type LeanUISolution,
  type SpecGraph
} from '@leanui/core';
import { buildZipArchive, type ZipFileMap } from './zip-builder.js';
import { emitOsHardwareForTarget } from './os-hardware-emitters.js';
import { emitFrameworkUxForTarget } from './framework-ux-emitters.js';
import { emitFullFeaturesForTarget } from './full-feature-emitters.js';
import {
  buildVerificationModeOption,
  defaultFormalVerificationRegistry,
  resolveVerificationMode,
  type CodegenFormalVerificationSupport
} from './formal-verification.js';
import { buildCodegenGraphIR } from './ui-ir.js';

export type CodegenLanguage =
  | 'lean'
  | 'html'
  | 'javascript'
  | 'typescript'
  | 'tsx'
  | 'vue'
  | 'svelte'
  | 'csharp'
  | 'vbnet'
  | 'vb6'
  | 'pascal'
  | 'tcl'
  | 'osprey'
  | 'go'
  | 'python'
  | 'dart'
  | 'rust'
  | 'xaml'
  | 'cpp'
  | 'c'
  | 'swift'
  | 'objc'
  | 'java'
  | 'kotlin'
  | 'actionscript'
  | 'qml'
  | 'blueprint'
  | 'asm'
  | 'llvm'
  | 'cobol'
  | 'fortran'
  | 'json'
  | 'text'
  | (string & {});

export type CodegenCategory = 'formal' | 'web' | 'mobile' | 'dotnet' | 'native' | 'tui' | 'systems';

export const CODEGEN_CATEGORY_META: Record<CodegenCategory, { label: string; shortLabel: string; order: number }> = {
  formal: { label: 'Formal Verification', shortLabel: 'Formal', order: 0 },
  web: { label: 'Web & Rich Media', shortLabel: 'Web / Flash', order: 1 },
  mobile: { label: 'Mobile Platforms', shortLabel: 'Mobile', order: 2 },
  dotnet: { label: 'Microsoft / .NET', shortLabel: '.NET', order: 3 },
  native: { label: 'Native OS & Desktop', shortLabel: 'Native OS', order: 4 },
  tui: { label: 'Terminal UI (TUI)', shortLabel: 'TUI', order: 5 },
  systems: { label: 'Systems, LLVM IR & ASM', shortLabel: 'Systems / IR', order: 6 }
};

export type CodegenTargetConfigMap = Record<string, Record<string, unknown>>;

export interface CodegenOptionChoice {
  value: string;
  label: string;
}

export interface CodegenOptionDef {
  key: string;
  label: string;
  description?: string;
  defaultValue: string;
  choices: CodegenOptionChoice[];
}

export interface CodegenPlugin {
  /** Stable unique target identifier (e.g. 'lean', 'html', 'react', 'uno_reactor', 'ferroui'). */
  readonly id: string;
  /** Human-readable display label (e.g. 'Uno Platform 7 Reactor'). */
  readonly label: string;
  /** Short tab label for Studio docks (e.g. 'Uno 7', 'FerroUI'). */
  readonly shortLabel: string;
  /** Icon badge shown in Studio UI / menus. */
  readonly icon: string;
  /** Target language identifier for syntax highlighting and editors. */
  readonly language: CodegenLanguage;
  /** File extension for single-file output (e.g. '.rs', '.cs', '.tsx', '.html', '.lean'). */
  readonly fileExtension: string;
  /** MIME type used for single-file downloads. */
  readonly mimeType: string;
  /** Whether this generator can emit a complete runnable single-module project archive. */
  readonly supportsProjectZip: boolean;
  /** Whether this generator can emit a complete multi-screen Solution project archive. */
  readonly supportsSolutionZip: boolean;
  /** Optional category for grouped Studio & Export Wizard UX ('formal' | 'web' | 'dotnet' | 'native'). */
  readonly category?: CodegenCategory;
  /** Optional platform / runtime summary shown in Studio target picker & Export Wizard. */
  readonly platformSummary?: string;
  /** Optional short CLI / Studio alias (e.g. 'tsx' for 'react', 'uno' for 'uno_reactor', 'ferro' for 'ferroui'). */
  readonly aliases?: readonly string[];
  /** Optional declarative target options (e.g. FerroUI syntax: 'rsx' | 'builder'). */
  readonly optionsSchema?: readonly CodegenOptionDef[];
  /** Optional native formal verification capability (e.g. Osprey built-in Lean 4 kernel, Rust Kani, .NET Contracts, C++26 Contracts). */
  readonly formalVerification?: CodegenFormalVerificationSupport;

  /** Compute the suggested single-file export filename for a graph. */
  getFileName(graph: SpecGraph, options?: Record<string, unknown>): string;
  /** Syntax-highlight a single line of generated code as safe HTML spans. */
  highlightLine(rawLine: string, options?: Record<string, unknown>): string;
  /** Generate a single self-contained source file for a graph. */
  generateSingle(graph: SpecGraph, options?: Record<string, unknown>): string;
  /** Optionally generate a complete project file map (relative path -> content). */
  generateProject?(graph: SpecGraph, options?: Record<string, unknown>): Record<string, string>;
  /** Optionally generate a ready-to-download PKZIP archive for a single-module project. */
  generateProjectZip?(graph: SpecGraph, options?: Record<string, unknown>): Uint8Array;
  /** Optionally generate a complete multi-screen Solution project file map. */
  generateSolutionProject?(solution: LeanUISolution, options?: Record<string, unknown>): Record<string, string>;
  /** Optionally generate a ready-to-download PKZIP archive for a multi-screen Solution project. */
  generateSolutionProjectZip?(solution: LeanUISolution, options?: Record<string, unknown>): Uint8Array;
}

/**
 * Extensible plugin registry for LeanUI code generators.
 * Adding a new target (e.g. SwiftUI, Flutter, Avalonia, Vue) only requires implementing
 * `CodegenPlugin` in a new `@leanui/codegen-<target>` package and calling `registry.register(plugin)`.
 */
export class CodegenRegistry {
  private readonly plugins = new Map<string, CodegenPlugin>();
  private readonly aliasToId = new Map<string, string>();

  register(plugin: CodegenPlugin): this {
    this.plugins.set(plugin.id, plugin);
    if (plugin.aliases) {
      for (const a of plugin.aliases) {
        this.aliasToId.set(a.toLowerCase(), plugin.id);
      }
    }
    return this;
  }

  registerAlias(alias: string, canonicalId: string): this {
    this.aliasToId.set(alias.toLowerCase(), canonicalId);
    return this;
  }

  resolveId(idOrAlias: string): string {
    if (this.plugins.has(idOrAlias)) return idOrAlias;
    const mapped = this.aliasToId.get(idOrAlias.toLowerCase());
    if (mapped && this.plugins.has(mapped)) return mapped;
    return idOrAlias;
  }

  unregister(id: string): boolean {
    const resolved = this.resolveId(id);
    return this.plugins.delete(resolved);
  }

  has(id: string): boolean {
    return this.plugins.has(this.resolveId(id));
  }

  get(id: string): CodegenPlugin | undefined {
    return this.plugins.get(this.resolveId(id));
  }

  require(id: string): CodegenPlugin {
    const p = this.get(id);
    if (!p) {
      throw new Error(`Unknown LeanUI codegen plugin '${id}'. Registered: ${this.listIds().join(', ')}`);
    }
    return p;
  }

  list(): CodegenPlugin[] {
    return [...this.plugins.values()];
  }

  listIds(): string[] {
    return [...this.plugins.keys()];
  }

  /** Returns all registered plugins that support native formal verification (either declared on plugin or via FormalVerificationRegistry). */
  listFormalVerificationPlugins(): Array<{ plugin: CodegenPlugin; support: CodegenFormalVerificationSupport }> {
    const out: Array<{ plugin: CodegenPlugin; support: CodegenFormalVerificationSupport }> = [];
    for (const p of this.plugins.values()) {
      const support = this.getFormalVerificationSupport(p.id);
      if (support) out.push({ plugin: p, support });
    }
    return out;
  }

  getFormalVerificationSupport(id: string): CodegenFormalVerificationSupport | undefined {
    const p = this.get(id);
    if (!p) return undefined;
    return p.formalVerification ?? defaultFormalVerificationRegistry.getForTarget(p.id)?.support;
  }

  /** Returns plugin optionsSchema augmented with `verificationMode` whenever native formal verification is supported. */
  getEffectiveOptionsSchema(id: string): CodegenOptionDef[] {
    const plugin = this.require(id);
    const base: CodegenOptionDef[] = [...(plugin.optionsSchema ?? [])];
    const support = this.getFormalVerificationSupport(plugin.id);
    if (support && support.supportedModes.length > 1 && !base.some((o) => o.key === 'verificationMode')) {
      base.push(buildVerificationModeOption(support));
    }
    return base;
  }

  getDefaultOptions(id: string): Record<string, string> {
    const defaults: Record<string, string> = {};
    for (const opt of this.getEffectiveOptionsSchema(id)) {
      defaults[opt.key] = opt.defaultValue;
    }
    return defaults;
  }

  listByCategory(): Array<{ category: CodegenCategory; label: string; plugins: CodegenPlugin[] }> {
    const groups = new Map<CodegenCategory, CodegenPlugin[]>();
    for (const p of this.plugins.values()) {
      const cat: CodegenCategory =
        p.category ??
        (p.id === 'lean'
          ? 'formal'
          : p.id === 'html' || p.id === 'react'
            ? 'web'
            : p.id === 'uno_reactor'
              ? 'dotnet'
              : 'native');
      const arr = groups.get(cat) ?? [];
      arr.push(p);
      groups.set(cat, arr);
    }
    return (['formal', 'web', 'mobile', 'dotnet', 'native', 'tui', 'systems'] as CodegenCategory[])
      .filter((c) => (groups.get(c)?.length ?? 0) > 0)
      .map((c) => ({
        category: c,
        label: CODEGEN_CATEGORY_META[c].label,
        plugins: groups.get(c)!
      }));
  }

  /**
   * Generates a structured multi-target Export-All file map (`<targetId>/<relPath>`) + `manifest.json` + `README.md`.
   */
  generateExportAllFiles(
    source: { kind: 'graph'; graph: SpecGraph } | { kind: 'solution'; solution: LeanUISolution },
    targetIds?: readonly string[],
    configMap: CodegenTargetConfigMap = {}
  ): { files: Record<string, string>; manifest: Array<{ id: string; label: string; fileCount: number; options: Record<string, unknown> }> } {
    const ids = (targetIds && targetIds.length > 0 ? targetIds : this.listIds()).map((id) => this.resolveId(id));
    const uniqueIds = Array.from(new Set(ids)).filter((id) => this.has(id));
    const files: Record<string, string> = {};
    const manifest: Array<{ id: string; label: string; fileCount: number; options: Record<string, unknown> }> = [];

    for (const id of uniqueIds) {
      const plugin = this.require(id);
      const opts = { ...this.getDefaultOptions(id), ...(configMap[id] || {}) };
      let targetFiles: Record<string, string>;
      if (source.kind === 'solution' && plugin.generateSolutionProject) {
        targetFiles = plugin.generateSolutionProject(source.solution, opts);
      } else if (source.kind === 'solution') {
        const screens = collectSolutionScreens(source.solution);
        targetFiles = {};
        for (const scr of screens) {
          const single = this.generateProject(id, scr.graph, opts);
          const prefix = screens.length > 1 ? `${scr.uniqueIdent}/` : '';
          for (const [k, v] of Object.entries(single)) {
            targetFiles[`${prefix}${k}`] = v;
          }
        }
      } else {
        targetFiles = this.generateProject(id, source.graph, opts);
      }
      const entries = Object.entries(targetFiles);
      for (const [relPath, content] of entries) {
        const clean = relPath.replace(/^\/+/, '');
        files[`${id}/${clean}`] = content;
      }
      manifest.push({ id, label: plugin.label, fileCount: entries.length, options: opts });
    }

    const title = source.kind === 'solution' ? source.solution.name : source.graph.title;
    files['manifest.json'] = JSON.stringify(
      {
        generator: 'LeanUI Multi-Target Export Bundle',
        scope: source.kind,
        title,
        generatedAt: new Date().toISOString(),
        targets: manifest
      },
      null,
      2
    );
    files['README.md'] = [
      `# ${title} — LeanUI Multi-Target Export Bundle`,
      '',
      `Exported **${manifest.length}** code generation target${manifest.length === 1 ? '' : 's'} from a single verified LeanUI specification.`,
      '',
      '| Target | Folder | Files | Configuration |',
      '|--------|--------|------:|---------------|',
      ...manifest.map(
        (m) =>
          `| **${m.label}** | \`${m.id}/\` | ${m.fileCount} | ${
            Object.keys(m.options).length
              ? Object.entries(m.options)
                  .map(([k, v]) => `\`${k}=${String(v)}\``)
                  .join(', ')
              : '_default_'
          } |`
      ),
      ''
    ].join('\n');

    return { files, manifest };
  }

  /**
   * Exports all selected targets (or every registered target when omitted) into a single PKZIP archive.
   */
  generateExportAllZip(
    source: { kind: 'graph'; graph: SpecGraph } | { kind: 'solution'; solution: LeanUISolution },
    targetIds?: readonly string[],
    configMap: CodegenTargetConfigMap = {}
  ): Uint8Array {
    const title = source.kind === 'solution' ? source.solution.name : source.graph.title;
    const root = `${toKebabSlug(sanitizeIdent(title || 'LeanUIApp', 'LeanUIApp'))}-export-all`;
    const { files } = this.generateExportAllFiles(source, targetIds, configMap);
    return buildPrefixedZipArchive(root, files);
  }

  generateSingle(id: string, graph: SpecGraph, options?: Record<string, unknown>): string {
    const plugin = this.require(id);
    let out = plugin.generateSingle(graph, options);

    const mergeLanguageSnippet = (base: string, snippet: string): string => {
      if (plugin.id === 'cobol') {
        const screenMatch = /\n([ \t]*SCREEN SECTION\.)/i.exec(base);
        if (screenMatch && screenMatch.index !== undefined) {
          return `${base.slice(0, screenMatch.index)}\n${snippet.trimEnd()}\n${base.slice(screenMatch.index)}`;
        }
        const procMatch = /\n([ \t]*PROCEDURE DIVISION\.)/i.exec(base);
        if (procMatch && procMatch.index !== undefined) {
          return `${base.slice(0, procMatch.index)}\n${snippet.trimEnd()}\n${base.slice(procMatch.index)}`;
        }
        return `${base}\n${snippet}`;
      }
      if (plugin.id === 'llvm_ir') {
        const attrMatch = /\n(attributes\s+#0\s*=)/i.exec(base);
        if (attrMatch && attrMatch.index !== undefined) {
          return `${base.slice(0, attrMatch.index)}\n${snippet.trimEnd()}\n${base.slice(attrMatch.index)}`;
        }
        return `${base}\n${snippet}`;
      }
      if (plugin.id === 'win32_asm') {
        const endMatch = /\n([ \t]*END\b[^\n]*\s*)$/i.exec(base);
        if (endMatch && endMatch.index !== undefined) {
          return `${base.slice(0, endMatch.index)}\n${snippet.trimEnd()}\n${base.slice(endMatch.index)}`;
        }
        return `${base}\n${snippet}`;
      }
      if (plugin.id === 'fortran') {
        const progMatch = /(^|\n)([ \t]*program\s+\w+)/i.exec(base);
        if (progMatch && progMatch.index !== undefined) {
          const insertAt = progMatch.index + (progMatch[1] ? 1 : 0);
          return `${base.slice(0, insertAt)}${snippet.trim()}\n\n${base.slice(insertAt)}`;
        }
        return `${base}\n${snippet}`;
      }
      if ((plugin.id === 'ios_uikit' || plugin.id === 'appkit') && options?.language === 'objc') {
        const impLines: string[] = [];
        const bodyLines: string[] = [];
        for (const line of snippet.split('\n')) {
          const t = line.trim();
          if (/^#(?:import|include)\s+[<"]/.test(t)) {
            if (!base.includes(t)) impLines.push(t);
          } else {
            bodyLines.push(line);
          }
        }
        let merged = base;
        if (impLines.length > 0) {
          const allMatches = [...merged.matchAll(/^[ \t]*#(?:import|include)\s+[^\n]*/gm)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${Array.from(new Set(impLines)).join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${Array.from(new Set(impLines)).join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (plugin.id === 'swiftui' || plugin.id === 'ios_uikit' || plugin.id === 'appkit') {
        const importLines: string[] = [];
        const bodyLines: string[] = [];
        const lines = snippet.split('\n');
        let inCanImportBlock = false;
        const canImportBuf: string[] = [];
        for (const line of lines) {
          const t = line.trim();
          if (t.startsWith('#if canImport(')) {
            inCanImportBlock = true;
            canImportBuf.length = 0;
            canImportBuf.push(line);
            continue;
          }
          if (inCanImportBlock) {
            canImportBuf.push(line);
            if (t === '#endif') {
              inCanImportBlock = false;
              const blk = canImportBuf.join('\n');
              if (/^\s*import\s+/m.test(blk) && !/\b(?:func|class|struct|enum|var|let)\b/.test(blk)) {
                importLines.push(blk);
              } else {
                bodyLines.push(blk);
              }
            }
            continue;
          }
          if (/^import\s+\w+/.test(t)) {
            if (!base.includes(t)) importLines.push(t);
          } else {
            bodyLines.push(line);
          }
        }
        let merged = base;
        if (importLines.length > 0) {
          const uniqueImports = Array.from(new Set(importLines));
          const allMatches = [...merged.matchAll(/^[ \t]*import\s+\w+[^\n]*/gm)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${uniqueImports.join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${uniqueImports.join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (plugin.id === 'android_java') {
        const importLines: string[] = [];
        const bodyLines: string[] = [];
        for (const line of snippet.split('\n')) {
          const t = line.trim();
          if (/^import\s+[\w.*]+;/.test(t)) {
            if (!base.includes(t)) importLines.push(t);
          } else {
            bodyLines.push(line.replace(/\bpublic\s+final\s+class\b/g, 'final class').replace(/\bpublic\s+class\b/g, 'class'));
          }
        }
        let merged = base;
        if (importLines.length > 0) {
          const uniqueImports = Array.from(new Set(importLines));
          const allMatches = [...merged.matchAll(/^[ \t]*(?:import|package)\s+[^\n]*/gm)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${uniqueImports.join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${uniqueImports.join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (plugin.id === 'android_kotlin') {
        const importLines: string[] = [];
        const bodyLines: string[] = [];
        for (const line of snippet.split('\n')) {
          const t = line.trim();
          if (/^import\s+[\w.*]+/.test(t)) {
            if (!base.includes(t)) importLines.push(t);
          } else {
            bodyLines.push(line);
          }
        }
        let merged = base;
        if (importLines.length > 0) {
          const uniqueImports = Array.from(new Set(importLines));
          const allMatches = [...merged.matchAll(/^[ \t]*(?:import|package)\s+[^\n]*/gm)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${uniqueImports.join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${uniqueImports.join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (plugin.id === 'delphi') {
        if (options?.artifact === 'dfm') {
          // .dfm / .fmx / .lfm files do not support C-style comments
          return base;
        }
        // Keep single-file Pascal unit valid by embedding companion unit reference as comment block before final `end.`
        const endIdx = base.lastIndexOf('\nend.');
        const commented = snippet
          .split('\n')
          .map((l) => `// ${l}`)
          .join('\n');
        if (endIdx >= 0) {
          return `${base.slice(0, endIdx)}\n\n${commented}${base.slice(endIdx)}`;
        }
        return `${base}\n\n${commented}\n`;
      }
      if (plugin.id === 'textual') {
        if (options?.artifact === 'tcss') {
          const titleLine = snippet.split('\n').find((l) => /LeanUI|OS Integration|Framework/i.test(l)) || 'LeanUI Textual Companion';
          return `${base}\n/* ${titleLine.replace(/^#\s*/, '').trim()} */\n`;
        }
        const cleaned = snippet
          .split('\n')
          .filter((ln) => !/^\s*from\s+__future__\s+import\b/.test(ln))
          .join('\n');
        return `${base}\n${cleaned}`;
      }
      if (plugin.id === 'nextjs' && options?.artifact === 'server_action') {
        // Next.js 15 'use server' modules may only export async functions; reference companions in lib/
        const titleLine = snippet.split('\n').find((l) => /LeanUI|OS Integration|Framework/i.test(l)) || 'LeanUI companion runtime';
        return `${base}\n// ${titleLine.replace(/^\/\/\s*/, '').trim()} (exported in lib/ companion module)\n`;
      }
      if (plugin.id === 'vue' || plugin.id === 'svelte') {
        const scriptClose = base.lastIndexOf('</script>');
        if (scriptClose >= 0) {
          const cleaned = snippet.replace(/^\s*export\s+/gm, '');
          return `${base.slice(0, scriptClose)}\n${cleaned.trimEnd()}\n${base.slice(scriptClose)}`;
        }
        return `${base}\n${snippet}`;
      }
      if (plugin.id === 'vanilla_js') {
        const trimmedBase = base.trimStart();
        if (/^<!DOCTYPE\s+html/i.test(trimmedBase) || /^<html\b/i.test(trimmedBase)) {
          const isIife = options?.moduleFormat === 'iife';
          const bodyJs = isIife ? snippet.replace(/^\s*export\s+/gm, '') : snippet;
          const scriptBlock = `<script${isIife ? '' : ' type="module"'}>\n${bodyJs}\n</script>`;
          const bodyIdx = base.lastIndexOf('</body>');
          return bodyIdx >= 0 ? `${base.slice(0, bodyIdx)}\n${scriptBlock}\n${base.slice(bodyIdx)}` : `${base}\n${scriptBlock}`;
        }
        if (options?.artifact === 'css') {
          const firstLine = snippet.split('\n').find((l) => l.includes('LeanUI') || l.includes('OS Integration')) || 'LeanUI companion runtime';
          return `${base}\n/* ${firstLine.replace(/^\/\/\s*/, '')} */\n`;
        }
        if (options?.moduleFormat === 'iife') {
          return `${base}\n${snippet.replace(/^\s*export\s+/gm, '')}`;
        }
        return `${base}\n${snippet}`;
      }
      if (plugin.id === 'flutter' || plugin.language === 'dart') {
        const importLines: string[] = [];
        const bodyLines: string[] = [];
        for (const line of snippet.split('\n')) {
          const t = line.trim();
          if (/^import\s+['"][^'"]+['"]/.test(t)) {
            if (!base.includes(t)) importLines.push(t);
          } else {
            bodyLines.push(line);
          }
        }
        let merged = base;
        if (importLines.length > 0) {
          const uniqueImports = Array.from(new Set(importLines));
          const allMatches = [...merged.matchAll(/^[ \t]*import\s+['"][^'"]+['"][^\n]*/gm)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${uniqueImports.join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${uniqueImports.join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (plugin.id === 'bubbletea') {
        const cleaned = snippet
          .split('\n')
          .filter((ln) => !/^\s*(?:package\s+\w+|import\s+"[^"]+")/.test(ln))
          .join('\n');
        return `${base}\n${cleaned}`;
      }
      if (plugin.id === 'win32' || plugin.id === 'mfc' || plugin.id === 'qt' || plugin.id === 'gtk' || plugin.id === 'x11_motif' || plugin.id === 'fltk' || plugin.id === 'ncurses' || plugin.id === 'ftxui') {
        const includeLines: string[] = [];
        const bodyLines: string[] = [];
        for (const line of snippet.split('\n')) {
          const t = line.trim();
          if (t === '#pragma once') continue;
          if (/^#include\s+[<"]/.test(t)) {
            if (!base.includes(t)) includeLines.push(t);
          } else {
            bodyLines.push(line);
          }
        }
        let merged = base;
        if (includeLines.length > 0) {
          const uniqueInc = Array.from(new Set(includeLines));
          const allMatches = [...merged.matchAll(/^[ \t]*#include\s+[^\n]*/gm)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${uniqueInc.join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${uniqueInc.join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (options?.language === 'vbnet' || plugin.language === 'vbnet') {
        const importLines: string[] = [];
        const bodyLines: string[] = [];
        for (const line of snippet.split('\n')) {
          const t = line.trim();
          if (/^Imports\s+[\w.]+/i.test(t)) {
            if (!base.includes(t)) importLines.push(t);
          } else {
            bodyLines.push(line);
          }
        }
        let merged = base;
        if (importLines.length > 0) {
          const uniqueImports = Array.from(new Set(importLines));
          const allMatches = [...merged.matchAll(/^[ \t]*(?:Imports|Option)\s+[^\n]*/gim)];
          if (allMatches.length > 0) {
            const last = allMatches[allMatches.length - 1];
            const pos = (last.index ?? 0) + last[0].length;
            merged = `${merged.slice(0, pos)}\n${uniqueImports.join('\n')}${merged.slice(pos)}`;
          } else {
            merged = `${uniqueImports.join('\n')}\n${merged}`;
          }
        }
        return `${merged}\n${bodyLines.join('\n')}`;
      }
      if (plugin.id === 'vb6') {
        // VB6 forbids Public Const / Private Declare after End Sub in .frm/.cls files.
        // Emit as commented companion reference in single-file mode (full .bas modules are emitted in project mode).
        const commented = snippet
          .split('\n')
          .filter((ln) => !/^\s*(?:Attribute\s+VB_Name|Option\s+Explicit)\b/i.test(ln))
          .map((ln) => (ln.trimStart().startsWith("'") ? ln : `' ${ln}`))
          .join('\n');
        return `${base}\n${commented}`;
      }
      if (plugin.language === 'csharp') {
        // Convert any file-scoped `namespace Foo;` in base into block-scoped `namespace Foo { ... }`
        // so appending block-scoped companion namespaces never triggers CS8954 / CS8955.
        let merged = base;
        const fsNs = /^([ \t]*)namespace\s+([\w.]+);\s*$/m.exec(merged);
        if (fsNs && fsNs.index !== undefined) {
          const before = merged.slice(0, fsNs.index);
          const after = merged.slice(fsNs.index + fsNs[0].length).replace(/^\n+/, '');
          merged = `${before}namespace ${fsNs[2]}\n{\n${after}\n}\n`;
        }
        return `${merged}\n${snippet}`;
      }
      return `${base}\n${snippet}`;
    };

    const appendSnippet = (snippet: string, marker: string, htmlId: string, xmlLabel: string) => {
      if (!snippet) return;
      if (plugin.id === 'html') {
        if (out.includes(htmlId)) return;
        const bodyIdx = out.lastIndexOf('</body>');
        out = bodyIdx >= 0 ? `${out.slice(0, bodyIdx)}\n${snippet}\n${out.slice(bodyIdx)}` : `${out}\n${snippet}`;
        return;
      }
      if (plugin.id === 'vue' || plugin.id === 'svelte') {
        if (out.includes(marker)) return;
        out = mergeLanguageSnippet(out, snippet);
        return;
      }
      const trimmed = out.trimStart();
      if (trimmed.startsWith('<?xml') || trimmed.startsWith('<!--') || /^<[A-Za-z_:][\w:.-]*/.test(trimmed)) {
        if (out.includes(xmlLabel)) return;
        out = `${out}\n<!-- ${xmlLabel} -->\n`;
        return;
      }
      if (out.includes(marker)) return;
      out = mergeLanguageSnippet(out, snippet);
    };

    const featSnippet = emitFullFeaturesForTarget(plugin.id, graph, options);
    if (featSnippet) {
      const sem = extractFullGraphSemantics(graph);
      appendSnippet(
        featSnippet,
        'LeanUI Full Atomic & Multi-Domain Feature Runtime',
        'leanui-full-feature-runtime',
        `LeanUI Full Atomic & Multi-Domain Feature Runtime (${plugin.label}): Domains=[${sem.activeDomains.join(', ')}] · ${sem.totalNodes} nodes · ${sem.atomicNodeCount} Tier-0 atoms (see companion LeanUIFeatures file in project)`
      );
    }

    const osSnippet = emitOsHardwareForTarget(plugin.id, graph, options);
    if (osSnippet) {
      const sum = extractOsHardwareGraphSummary(graph);
      appendSnippet(
        osSnippet,
        'OS Integration, Hardware',
        'leanui-os-hw-bridge',
        `LeanUI OS/Hardware/Touch Bridge (${plugin.label}): Capabilities=[${sum.capabilitiesUsed.join(', ')}] · Windows=${sum.windows.length} · Devices=${sum.devices.length} · Touch=${sum.touches.length} (see companion OsHardwareBridge code file in project)`
      );
    }

    const uxSnippet = emitFrameworkUxForTarget(plugin.id, graph, options);
    if (uxSnippet) {
      const ux = extractFrameworkUxSummary(graph);
      appendSnippet(
        uxSnippet,
        'LeanUI Cross-Framework Modern UI Layer',
        'leanui-framework-ux-runtime',
        `LeanUI Cross-Framework Modern UI Layer (${plugin.label}): Pillars=[${ux.activePillars.join(', ')}] · Routes=${ux.routes.length} · Springs=${ux.animations.length} · VirtualLists=${ux.virtualLists.length} (see companion FrameworkUx code file in project)`
      );
    }

    // Native Formal Verification integration for any registered provider (Osprey Lean, Rust Kani, .NET Contracts, C++26, or custom plugins)
    const fvSupport = this.getFormalVerificationSupport(plugin.id);
    if (fvSupport) {
      const fvMode = resolveVerificationMode(fvSupport, options);
      if (fvMode !== 'runtime_boilerplate') {
        const fvArtifacts = defaultFormalVerificationRegistry.emitForTarget(plugin.id, buildCodegenGraphIR(graph), graph, {
          ...options,
          verificationMode: fvMode
        });
        if (fvArtifacts && fvArtifacts.inlineHeader && !out.includes('Formal Verification:')) {
          const trimmed = out.trimStart();
          const isXmlLike = trimmed.startsWith('<?xml') || trimmed.startsWith('<!--') || /^<[A-Za-z_:][\w:.-]*/.test(trimmed);
          if (!isXmlLike) {
            out = `${fvArtifacts.inlineHeader}\n${out}`;
          }
        }
      }
    }

    return out;
  }

  generateProject(id: string, graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
    const plugin = this.require(id);
    const files: Record<string, string> = plugin.generateProject
      ? { ...plugin.generateProject(graph, options) }
      : { [plugin.getFileName(graph, options)]: this.generateSingle(id, graph, options) };

    const appIdent = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
    const appSnake = appIdent
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-zA-Z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase() || 'generated_app';

    const addedCompanions: Array<{ kind: 'feat' | 'os' | 'ux'; path: string; content: string }> = [];

    const addCompanion = (kind: 'feat' | 'os' | 'ux', snippet: string, fileMap: Record<string, string>, htmlId: string) => {
      if (!snippet) return;
      if (plugin.id === 'html') {
        // Embed directly into index.html so the exported HTML stays 100% self-contained,
        // AND emit a matching companion .js module referenced in README.md.
        const htmlKey = Object.keys(files).find((k) => k.endsWith('.html'));
        if (htmlKey && !files[htmlKey].includes(htmlId)) {
          const bodyIdx = files[htmlKey].lastIndexOf('</body>');
          files[htmlKey] = bodyIdx >= 0
            ? `${files[htmlKey].slice(0, bodyIdx)}\n${snippet}\n${files[htmlKey].slice(bodyIdx)}`
            : `${files[htmlKey]}\n${snippet}`;
        }
        const compName = kind === 'feat' ? 'leanui-features.html' : kind === 'os' ? 'os-hardware-bridge.html' : 'framework-ux.html';
        if (!files[compName]) files[compName] = snippet.trimStart();
        if (!files['README.md']) {
          files['README.md'] = `# ${graph.title || appIdent} (Standalone HTML5)\n\nOpen \`${htmlKey || 'index.html'}\` directly in any modern browser — all LeanUI runtime, OS/Hardware bridge, and Framework UX layers are bundled inside (standalone module copies: \`leanui-features.html\`, \`os-hardware-bridge.html\`, \`framework-ux.html\`).\n`;
        }
        return;
      }

      let relPath = fileMap[plugin.id] || `LeanUI_${kind}.txt`;
      let content = snippet.trimStart();

      // Match Android package structure so Java/Kotlin companions compile in the same package
      if (plugin.id === 'android_java') {
        const pkg = typeof options?.packageName === 'string' && options.packageName.trim()
          ? options.packageName.trim()
          : `com.leanui.${appSnake}`;
        const pkgPath = pkg.replace(/\./g, '/');
        const clsName = kind === 'feat' ? `${appIdent}Features` : kind === 'os' ? `${appIdent}OsHardwareBridge` : `${appIdent}FrameworkUx`;
        relPath = `app/src/main/java/${pkgPath}/${clsName}.java`;
        content = `package ${pkg};\n\n${content}`;
      } else if (plugin.id === 'android_kotlin') {
        const pkg = typeof options?.packageName === 'string' && options.packageName.trim()
          ? options.packageName.trim()
          : `com.leanui.${appSnake}`;
        const pkgPath = pkg.replace(/\./g, '/');
        const clsName = kind === 'feat' ? `${appIdent}Features` : kind === 'os' ? `${appIdent}OsHardwareBridge` : `${appIdent}FrameworkUx`;
        relPath = `app/src/main/java/${pkgPath}/${clsName}.kt`;
        content = `package ${pkg}\n\n${content}`;
      } else if (plugin.id === 'flash') {
        const clsName = kind === 'feat' ? `${appIdent}Features` : kind === 'os' ? `${appIdent}OsHardwareBridge` : `${appIdent}FrameworkUx`;
        relPath = `src/${clsName}.as`;
        content = `package {\n${content.replace(/\binternal final class\b/g, 'public final class').replace(/^/gm, '    ')}\n}\n`;
      }

      if (!files[relPath]) {
        files[relPath] = content;
      }
      addedCompanions.push({ kind, path: relPath, content });
    };

    const isVbNet = options?.language === 'vbnet';
    const dotNetExt = isVbNet ? '.vb' : '.cs';
    const isObjC = options?.language === 'objc';
    const appleExt = isObjC ? '.h' : '.swift';
    const win32Ext = options?.language === 'c' ? '.h' : '.hpp';
    const gtkExt = options?.binding === 'gtk4_c' ? '.h' : '.hpp';
    const ospreyExt = options?.flavor === 'python' ? '.py' : options?.flavor === 'ml' ? '.ospml' : '.osp';
    // Detect Uno Platform project directory prefix (e.g. "AppName/AppName.csproj") so companions live INSIDE the .csproj/.vbproj folder
    const unoProjFile = plugin.id === 'uno_reactor'
      ? Object.keys(files).find((k) => /\.(csproj|vbproj)$/i.test(k) && !/Tests/i.test(k))
      : undefined;
    const unoPrefix = unoProjFile && unoProjFile.includes('/') ? unoProjFile.slice(0, unoProjFile.lastIndexOf('/') + 1) : '';

    const featSnippet = emitFullFeaturesForTarget(plugin.id, graph, options);
    if (featSnippet) {
      addCompanion(
        'feat',
        featSnippet,
        {
          lean: 'LeanUIFeatures.lean',
          vanilla_js: 'js/leanui-features.js',
          react: 'src/leanuiFeatures.ts',
          vue: 'src/leanuiFeatures.ts',
          angular: 'src/app/leanui-features.ts',
          svelte: 'src/lib/leanuiFeatures.ts',
          solid: 'src/leanuiFeatures.ts',
          nextjs: 'lib/leanuiFeatures.ts',
          flash: 'src/LeanUIFeatures.as',
          react_native: 'src/leanuiFeatures.ts',
          flutter: 'lib/leanui_features.dart',
          android_java: 'app/src/main/java/LeanUIFeatures.java',
          android_kotlin: 'app/src/main/java/LeanUIFeatures.kt',
          ios_uikit: `Sources/LeanUIFeatures${appleExt}`,
          swiftui: 'Sources/LeanUIFeatures.swift',
          appkit: `Sources/LeanUIFeatures${appleExt}`,
          windows_phone: `LeanUIFeatures${dotNetExt}`,
          uno_reactor: `${unoPrefix}LeanUIFeatures${dotNetExt}`,
          winui: `LeanUIFeatures${dotNetExt}`,
          wpf: `LeanUIFeatures${dotNetExt}`,
          winforms: `LeanUIFeatures${dotNetExt}`,
          maui: `LeanUIFeatures${dotNetExt}`,
          vb6: 'modLeanUIFeatures.bas',
          delphi: 'src/uLeanUIFeatures.pas',
          tcltk: 'lib/leanui_features.tcl',
          osprey: `src/leanui_features${ospreyExt}`,
          ncurses: options?.language === 'cpp' ? 'src/leanui_features.hpp' : 'src/leanui_features.h',
          ftxui: 'src/leanui_features.hpp',
          ratatui: 'src/leanui_features.rs',
          bubbletea: 'leanui_features.go',
          textual: 'leanui_features.py',
          terminal_gui: `LeanUIFeatures${dotNetExt}`,
          ink: 'src/leanuiFeatures.ts',
          ferroui: 'src/leanui_features.rs',
          win32: `src/leanui_features${win32Ext}`,
          mfc: 'src/leanui_features.hpp',
          qt: 'src/leanui_features.hpp',
          gtk: `src/leanui_features${gtkExt}`,
          x11_motif: 'src/leanui_features.h',
          fltk: 'src/leanui_features.hpp',
          llvm_ir: 'src/leanui_features.ll',
          win32_asm: 'src/leanui_features.asm',
          cobol: 'src/LEANFEAT.cpy',
          fortran: 'src/leanui_features.f90'
        },
        'leanui-full-feature-runtime'
      );
    }

    const osSnippet = emitOsHardwareForTarget(plugin.id, graph, options);
    if (osSnippet) {
      addCompanion(
        'os',
        osSnippet,
        {
          lean: 'OsHardwareBridge.lean',
          vanilla_js: 'js/os-hardware-bridge.js',
          react: 'src/osHardwareBridge.ts',
          vue: 'src/osHardwareBridge.ts',
          angular: 'src/app/os-hardware-bridge.ts',
          svelte: 'src/lib/osHardwareBridge.ts',
          solid: 'src/osHardwareBridge.ts',
          nextjs: 'lib/osHardwareBridge.ts',
          flash: 'src/OsHardwareBridge.as',
          react_native: 'src/osHardwareBridge.ts',
          flutter: 'lib/os_hardware_bridge.dart',
          android_java: 'app/src/main/java/OsHardwareBridge.java',
          android_kotlin: 'app/src/main/java/OsHardwareBridge.kt',
          ios_uikit: `Sources/OsHardwareBridge${appleExt}`,
          swiftui: 'Sources/OsHardwareBridge.swift',
          appkit: `Sources/OsHardwareBridge${appleExt}`,
          windows_phone: `OsHardwareBridge${dotNetExt}`,
          uno_reactor: `${unoPrefix}OsHardwareBridge${dotNetExt}`,
          winui: `OsHardwareBridge${dotNetExt}`,
          wpf: `OsHardwareBridge${dotNetExt}`,
          winforms: `OsHardwareBridge${dotNetExt}`,
          maui: `OsHardwareBridge${dotNetExt}`,
          vb6: 'modOsHardware.bas',
          delphi: 'src/uOsHardwareBridge.pas',
          tcltk: 'lib/os_hardware_bridge.tcl',
          osprey: `src/os_hardware_bridge${ospreyExt}`,
          ncurses: options?.language === 'cpp' ? 'src/os_hardware_bridge.hpp' : 'src/os_hardware_bridge.h',
          ftxui: 'src/os_hardware_bridge.hpp',
          ratatui: 'src/os_hardware_bridge.rs',
          bubbletea: 'os_hardware_bridge.go',
          textual: 'os_hardware_bridge.py',
          terminal_gui: `OsHardwareBridge${dotNetExt}`,
          ink: 'src/osHardwareBridge.ts',
          ferroui: 'src/os_hardware_bridge.rs',
          win32: `src/os_hardware_bridge${win32Ext}`,
          mfc: 'src/os_hardware_bridge.hpp',
          qt: 'src/os_hardware_bridge.hpp',
          gtk: `src/os_hardware_bridge${gtkExt}`,
          x11_motif: 'src/os_hardware_bridge.h',
          fltk: 'src/os_hardware_bridge.hpp',
          llvm_ir: 'src/os_hardware_bridge.ll',
          win32_asm: 'src/os_hardware_bridge.asm',
          cobol: 'src/OSHWBRDG.cpy',
          fortran: 'src/os_hardware_bridge.f90'
        },
        'leanui-os-hw-bridge'
      );
    }

    const uxSnippet = emitFrameworkUxForTarget(plugin.id, graph, options);
    if (uxSnippet) {
      addCompanion(
        'ux',
        uxSnippet,
        {
          lean: 'FrameworkUx.lean',
          vanilla_js: 'js/framework-ux.js',
          react: 'src/frameworkUx.ts',
          vue: 'src/frameworkUx.ts',
          angular: 'src/app/framework-ux.ts',
          svelte: 'src/lib/frameworkUx.ts',
          solid: 'src/frameworkUx.ts',
          nextjs: 'lib/frameworkUx.ts',
          flash: 'src/FrameworkUx.as',
          react_native: 'src/frameworkUx.ts',
          flutter: 'lib/framework_ux.dart',
          android_java: 'app/src/main/java/FrameworkUx.java',
          android_kotlin: 'app/src/main/java/FrameworkUx.kt',
          ios_uikit: `Sources/FrameworkUx${appleExt}`,
          swiftui: 'Sources/FrameworkUx.swift',
          appkit: `Sources/FrameworkUx${appleExt}`,
          windows_phone: `FrameworkUx${dotNetExt}`,
          uno_reactor: `${unoPrefix}FrameworkUx${dotNetExt}`,
          winui: `FrameworkUx${dotNetExt}`,
          wpf: `FrameworkUx${dotNetExt}`,
          winforms: `FrameworkUx${dotNetExt}`,
          maui: `FrameworkUx${dotNetExt}`,
          vb6: 'modFrameworkUx.bas',
          delphi: 'src/uFrameworkUx.pas',
          tcltk: 'lib/framework_ux.tcl',
          osprey: `src/framework_ux${ospreyExt}`,
          ncurses: options?.language === 'cpp' ? 'src/framework_ux.hpp' : 'src/framework_ux.h',
          ftxui: 'src/framework_ux.hpp',
          ratatui: 'src/framework_ux.rs',
          bubbletea: 'framework_ux.go',
          textual: 'framework_ux.py',
          terminal_gui: `FrameworkUx${dotNetExt}`,
          ink: 'src/frameworkUx.ts',
          ferroui: 'src/framework_ux.rs',
          win32: `src/framework_ux${win32Ext}`,
          mfc: 'src/framework_ux.hpp',
          qt: 'src/framework_ux.hpp',
          gtk: `src/framework_ux${gtkExt}`,
          x11_motif: 'src/framework_ux.h',
          fltk: 'src/framework_ux.hpp',
          llvm_ir: 'src/framework_ux.ll',
          win32_asm: 'src/framework_ux.asm',
          cobol: 'src/FRMWKUX.cpy',
          fortran: 'src/framework_ux.f90'
        },
        'leanui-framework-ux-runtime'
      );
    }

    // Wire all companion modules into the project's primary source file / build manifest
    if (addedCompanions.length > 0) {
      const companionPaths = new Set(addedCompanions.map((c) => c.path));
      const allKeys = Object.keys(files).filter((k) => !companionPaths.has(k));

      if (plugin.id === 'ferroui' || plugin.id === 'ratatui') {
        const modDecls = addedCompanions
          .map((c) => `pub mod ${c.path.replace(/^src\//, '').replace(/\.rs$/, '')};`)
          .join('\n');
        for (const entry of ['src/main.rs', 'src/lib.rs']) {
          if (files[entry] && !files[entry].includes(modDecls)) {
            files[entry] = `${modDecls}\n${files[entry]}`;
          }
        }
      } else if (plugin.id === 'tcltk') {
        const entry = allKeys.find((k) => k === 'main.tcl') || allKeys.find((k) => k.endsWith('.tcl'));
        if (entry) {
          const sources = addedCompanions
            .map((c) => `source [file join $SCRIPT_DIR ${c.path.split('/').join(' ')}]`)
            .join('\n');
          if (files[entry].includes('set SCRIPT_DIR')) {
            files[entry] = files[entry].replace(
              /(^[ \t]*set SCRIPT_DIR[^\n]*)/m,
              `$1\n${sources}`
            );
          } else {
            files[entry] = `${sources}\n${files[entry]}`;
          }
        }
      } else if (plugin.id === 'delphi') {
        const dprKey = allKeys.find((k) => /\.(dpr|lpr)$/i.test(k));
        const isLcl = options?.framework === 'lcl' || Boolean(dprKey && dprKey.endsWith('.lpr'));
        if (dprKey) {
          const usesLines = addedCompanions
            .map((c) => {
              const unitName = c.path.replace(/^src\//, '').replace(/\.pas$/i, '');
              const sepPath = isLcl ? c.path : c.path.replace(/\//g, '\\');
              return `  ${unitName} in '${sepPath}',`;
            })
            .join('\n');
          files[dprKey] = files[dprKey].replace(/\buses\s*\n/, `uses\n${usesLines}\n`);
        }
        const dprojKey = allKeys.find((k) => /\.dproj$/i.test(k));
        if (dprojKey) {
          const dccRefs = addedCompanions
            .map((c) => `    <DCCReference Include="${c.path.replace(/\//g, '\\')}"/>`)
            .join('\n');
          files[dprojKey] = files[dprojKey].replace(
            /(^[ \t]*<\/ItemGroup>)/m,
            `${dccRefs}\n$1`
          );
        }
        const lpiKey = allKeys.find((k) => /\.lpi$/i.test(k));
        if (lpiKey) {
          const existingCount = (files[lpiKey].match(/<Unit\d+>/g) || []).length;
          const newUnits = addedCompanions
            .map((c, idx) => `      <Unit${existingCount + idx}>\n        <Filename Value="${c.path}"/>\n        <IsPartOfProject Value="True"/>\n      </Unit${existingCount + idx}>`)
            .join('\n');
          files[lpiKey] = files[lpiKey]
            .replace(/<Units Count="\d+">/, `<Units Count="${existingCount + addedCompanions.length}">`)
            .replace(/(^[ \t]*<\/Units>)/m, `${newUnits}\n$1`);
        }
      } else if (plugin.id === 'vanilla_js') {
        const isIife = options?.moduleFormat === 'iife';
        if (isIife) {
          for (const c of addedCompanions) {
            files[c.path] = c.content.replace(/^\s*export\s+/gm, '');
          }
          if (files['index.html']) {
            const tags = addedCompanions
              .map((c) => `  <script defer src="./${c.path}"></script>`)
              .join('\n');
            files['index.html'] = files['index.html'].replace(
              /(^[ \t]*<script[^>]*src="\.\/js\/app\.js"[^>]*><\/script>)/m,
              `${tags}\n$1`
            );
          }
        } else {
          const entry = allKeys.find((k) => k === 'js/app.js') || allKeys.find((k) => k.endsWith('.js'));
          if (entry) {
            const reExports = addedCompanions
              .map((c) => `export * from './${c.path.replace(/^js\//, '')}';`)
              .join('\n');
            if (!files[entry].includes(reExports)) {
              files[entry] = `${files[entry]}\n// Wired LeanUI companion modules\n${reExports}\n`;
            }
          }
        }
      } else if (plugin.id === 'flutter') {
        const entry = allKeys.find((k) => k === 'lib/main.dart') || allKeys.find((k) => k.endsWith('.dart'));
        if (entry) {
          const exports = addedCompanions
            .map((c) => `export '${c.path.replace(/^lib\//, '')}';`)
            .join('\n');
          const lastImp = [...files[entry].matchAll(/^[ \t]*import\s+['"][^'"]+['"][^\n]*/gm)].pop();
          if (lastImp && lastImp.index !== undefined) {
            const pos = lastImp.index + lastImp[0].length;
            files[entry] = `${files[entry].slice(0, pos)}\n${exports}${files[entry].slice(pos)}`;
          } else {
            files[entry] = `${exports}\n${files[entry]}`;
          }
        }
      } else if (plugin.id === 'vue' || plugin.id === 'svelte' || plugin.id === 'angular' || plugin.id === 'nextjs') {
        const entry =
          (plugin.id === 'nextjs' ? allKeys.find((k) => k === 'lib/store.ts') : undefined) ||
          allKeys.find((k) => k === 'src/main.ts') ||
          allKeys.find((k) => k.endsWith('.ts') || k.endsWith('.tsx'));
        if (entry) {
          const entryDir = entry.includes('/') ? entry.slice(0, entry.lastIndexOf('/') + 1) : '';
          const reExports = addedCompanions
            .map((c) => {
              const noExt = c.path.replace(/\.ts$/, '');
              const rel = entryDir && noExt.startsWith(entryDir)
                ? `./${noExt.slice(entryDir.length)}`
                : `./${noExt}`;
              return `export * from '${rel}';`;
            })
            .join('\n');
          if (!files[entry].includes(reExports)) {
            files[entry] = `${files[entry]}\n// Wired LeanUI companion modules\n${reExports}\n`;
          }
        }
      } else if (plugin.id === 'react' || plugin.id === 'react_native' || plugin.id === 'ink' || plugin.id === 'solid') {
        const entry = allKeys.find((k) => /(^|\/)(App|cli)\.tsx$/.test(k)) || allKeys.find((k) => k.endsWith('.tsx'));
        if (entry) {
          const inSrc = entry.startsWith('src/');
          const extSuffix = plugin.id === 'ink' ? '.js' : '';
          const reExports = addedCompanions
            .map((c) => {
              const rel = inSrc ? `./${c.path.replace(/^src\//, '').replace(/\.ts$/, '')}${extSuffix}` : `./${c.path.replace(/\.ts$/, '')}${extSuffix}`;
              return `export * from '${rel}';`;
            })
            .join('\n');
          if (!files[entry].includes(reExports)) {
            files[entry] = `${files[entry]}\n// Wired LeanUI companion modules\n${reExports}\n`;
          }
        }
      } else if (plugin.id === 'win32' || plugin.id === 'mfc' || plugin.id === 'qt' || plugin.id === 'gtk' || plugin.id === 'x11_motif' || plugin.id === 'fltk' || plugin.id === 'ncurses' || plugin.id === 'ftxui') {
        const entry = allKeys.find((k) => /\.(cpp|cc|c)$/.test(k) && !/os_hardware|leanui_features|framework_ux/i.test(k));
        if (entry) {
          const inSrc = entry.startsWith('src/');
          const includes = addedCompanions
            .map((c) => `#include "${inSrc ? c.path.replace(/^src\//, '') : c.path}"`)
            .join('\n');
          const lastInc = [...files[entry].matchAll(/^[ \t]*#include\s+[^\n]*/gm)].pop();
          if (lastInc && lastInc.index !== undefined) {
            const pos = lastInc.index + lastInc[0].length;
            files[entry] = `${files[entry].slice(0, pos)}\n${includes}${files[entry].slice(pos)}`;
          } else {
            files[entry] = `${includes}\n${files[entry]}`;
          }
        }
      } else if (plugin.id === 'cobol') {
        const cobKey = allKeys.find((k) => /\.cob$/i.test(k));
        if (cobKey) {
          const copies = addedCompanions.map((c) => `       COPY "${c.path}".`).join('\n');
          const screenMatch = /\n([ \t]*SCREEN SECTION\.)/i.exec(files[cobKey]);
          const procMatch = /\n([ \t]*PROCEDURE DIVISION\.)/i.exec(files[cobKey]);
          const anchor = screenMatch ?? procMatch;
          if (anchor && anchor.index !== undefined) {
            files[cobKey] = `${files[cobKey].slice(0, anchor.index)}\n${copies}\n${files[cobKey].slice(anchor.index)}`;
          }
        }
      } else if (plugin.id === 'fortran') {
        const mainF90 = allKeys.find((k) => /main\.f90$/i.test(k)) || allKeys.find((k) => /\.f90$/i.test(k));
        const modNames = addedCompanions
          .map((c) => /^\s*module\s+(\w+)/im.exec(c.content)?.[1])
          .filter((m): m is string => Boolean(m));
        if (mainF90 && modNames.length > 0) {
          const uses = modNames.map((m) => `  use ${m}`).join('\n');
          files[mainF90] = files[mainF90].replace(/^([ \t]*program\s+\w+[^\n]*)/im, `$1\n${uses}`);
        }
        const extraSources = addedCompanions.map((c) => c.path).join(' ');
        if (files['CMakeLists.txt']) {
          files['CMakeLists.txt'] = files['CMakeLists.txt'].replace(/(src\/main\.f90|app\/[^\s)]+\.f90)/, `${extraSources} $1`);
        }
        if (files['Makefile']) {
          files['Makefile'] = files['Makefile'].replace(/(src\/main\.f90|app\/[^\s]+\.f90)/, `${extraSources} $1`);
        }
      } else if (plugin.id === 'llvm_ir') {
        const llKey = allKeys.find((k) => /^src\/[^/]+\.ll$/i.test(k) && !k.includes('_invariants') && !k.includes('_lib'));
        const extraLls = addedCompanions.map((c) => c.path).join(' ');
        if (llKey) {
          const refs = addedCompanions.map((c) => `; Linked LLVM IR companion: ${c.path}`).join('\n');
          files[llKey] = `${refs}\n${files[llKey]}`;
        }
        if (files['Makefile'] && extraLls) {
          files['Makefile'] = `${files['Makefile']}\nlink_companions:\n\tllvm-link src/$(APP).ll ${extraLls} -o $(APP)_full.bc\n`;
        }
      } else if (plugin.id === 'win32_asm') {
        const asmKey = allKeys.find((k) => /\.asm$/i.test(k));
        if (asmKey) {
          const isNasm = /\bglobal\b|\bextern\b/i.test(files[asmKey]);
          const incs = addedCompanions
            .map((c) => (isNasm ? `%include "${c.path}"` : `INCLUDE ${c.path.replace(/\//g, '\\')}`))
            .join('\n');
          const endMatch = /\n([ \t]*END\b[^\n]*\s*)$/i.exec(files[asmKey]);
          if (endMatch && endMatch.index !== undefined) {
            files[asmKey] = `${files[asmKey].slice(0, endMatch.index)}\n${incs}\n${files[asmKey].slice(endMatch.index)}`;
          } else {
            files[asmKey] = `${files[asmKey]}\n${incs}\n`;
          }
        }
      } else if (plugin.id === 'lean') {
        const leanKey = allKeys.find((k) => /\.lean$/i.test(k));
        if (leanKey) {
          const imps = addedCompanions.map((c) => `import ${c.path.replace(/\.lean$/, '')}`).join('\n');
          files[leanKey] = `${imps}\n${files[leanKey]}`;
        }
      } else if (plugin.id === 'swiftui' || plugin.id === 'ios_uikit' || plugin.id === 'appkit') {
        const swiftKey = allKeys.find((k) => /ViewModel\.swift$|ViewController\.swift$/.test(k)) || allKeys.find((k) => k.endsWith('.swift') && k !== 'Package.swift');
        if (swiftKey) {
          const refs = addedCompanions.map((c) => `// Wired module: ${c.path}`).join('\n');
          files[swiftKey] = `${refs}\n${files[swiftKey]}`;
        }
      } else if (plugin.id === 'android_java' || plugin.id === 'android_kotlin') {
        const mainKey = allKeys.find((k) => /\.(java|kt)$/.test(k));
        if (mainKey) {
          const refs = addedCompanions.map((c) => `// Wired companion: ${c.path}`).join('\n');
          files[mainKey] = `${files[mainKey]}\n${refs}\n`;
        }
      } else if (plugin.id === 'flash') {
        const mainAs = allKeys.find((k) => /\.as$/i.test(k));
        if (mainAs) {
          const refs = addedCompanions.map((c) => `// Wired companion: ${c.path}`).join('\n');
          files[mainAs] = `${refs}\n${files[mainAs]}`;
        }
      } else if (plugin.id === 'osprey') {
        const entry = allKeys.find((k) => /^src\/.*\.(osp|ospml|py)$/i.test(k));
        if (entry) {
          const isPy = entry.endsWith('.py') || options?.flavor === 'python';
          const commentPrefix = isPy ? '#' : '//';
          const imports = addedCompanions
            .map((c) => `${commentPrefix} Wired Osprey companion module: ${c.path}`)
            .join('\n');
          files[entry] = `${imports}\n${files[entry]}`;
        }
      } else if (plugin.id === 'vb6') {
        const vbpKey = allKeys.find((k) => /\.vbp$/i.test(k));
        if (vbpKey) {
          const mods = addedCompanions
            .map((c) => {
              const modName = c.path.replace(/^.*\//, '').replace(/\.bas$/i, '');
              return `Module=${modName}; ${c.path}`;
            })
            .join('\n');
          if (!files[vbpKey].includes(mods)) {
            files[vbpKey] = files[vbpKey].replace(/(^Startup=)/m, `${mods}\n$1`);
          }
        }
      } else if (plugin.id === 'textual') {
        const pyKey = allKeys.find((k) => k.endsWith('.py'));
        if (pyKey) {
          const imps = addedCompanions.map((c) => `import ${c.path.replace(/\.py$/, '')}  # noqa: F401`).join('\n');
          // Insert AFTER any `from __future__ import ...` line so Python syntax remains valid!
          const futureMatches = [...files[pyKey].matchAll(/^[ \t]*from\s+__future__\s+import[^\n]*/gm)];
          if (futureMatches.length > 0) {
            const lastFuture = futureMatches[futureMatches.length - 1];
            const pos = (lastFuture.index ?? 0) + lastFuture[0].length;
            files[pyKey] = `${files[pyKey].slice(0, pos)}\n${imps}${files[pyKey].slice(pos)}`;
          } else {
            files[pyKey] = `${imps}\n${files[pyKey]}`;
          }
        }
      } else if (plugin.id === 'bubbletea') {
        const goKey = allKeys.find((k) => k.endsWith('.go'));
        if (goKey) {
          const refs = addedCompanions.map((c) => `// Wired Go package main companion: ${c.path}`).join('\n');
          files[goKey] = `${refs}\n${files[goKey]}`;
        }
      } else if (plugin.language === 'csharp' || plugin.id === 'winui' || plugin.id === 'wpf' || plugin.id === 'maui' || plugin.id === 'windows_phone' || plugin.id === 'uno_reactor' || plugin.id === 'winforms' || plugin.id === 'terminal_gui') {
        if (isVbNet) {
          const vbKey = allKeys.find((k) => /ViewModel\.vb$|Component\.vb$|Form\.vb$/i.test(k)) || allKeys.find((k) => k.endsWith('.vb'));
          if (vbKey) {
            const imports = addedCompanions
              .map((c) =>
                c.kind === 'feat'
                  ? `Imports ${appIdent}App.Features ' ${c.path}`
                  : c.kind === 'os'
                    ? `Imports ${appIdent}App.OsHardware ' ${c.path}`
                    : `Imports ${appIdent}App.FrameworkUx ' ${c.path}`
              )
              .join('\n');
            const optMatches = [...files[vbKey].matchAll(/^[ \t]*Option\s+[^\n]*/gim)];
            if (optMatches.length > 0) {
              const lastOpt = optMatches[optMatches.length - 1];
              const pos = (lastOpt.index ?? 0) + lastOpt[0].length;
              files[vbKey] = `${files[vbKey].slice(0, pos)}\n${imports}${files[vbKey].slice(pos)}`;
            } else {
              files[vbKey] = `${imports}\n${files[vbKey]}`;
            }
          }
          const vbprojKey = allKeys.find((k) => k.endsWith('.vbproj') && !files[k].includes('Sdk="Microsoft.NET.Sdk'));
          if (vbprojKey) {
            const compiles = addedCompanions.map((c) => `    <Compile Include="${c.path}" />`).join('\n');
            files[vbprojKey] = files[vbprojKey].replace(/<\/ItemGroup>/, `${compiles}\n  </ItemGroup>`);
          }
        } else {
          const csKey = allKeys.find((k) => /ViewModel\.cs$|Component\.cs$|Form\.cs$/i.test(k)) || allKeys.find((k) => k.endsWith('.cs'));
          if (csKey) {
            const usings = addedCompanions
              .map((c) =>
                c.kind === 'feat'
                  ? `using ${appIdent}App.Features; // ${c.path}`
                  : c.kind === 'os'
                    ? `using ${appIdent}App.OsHardware; // ${c.path}`
                    : `using ${appIdent}App.FrameworkUx; // ${c.path}`
              )
              .join('\n');
            files[csKey] = `${usings}\n${files[csKey]}`;
          }
          // For non-SDK legacy csproj (e.g. Windows Phone) ensure Compile Include entries exist
          const csprojKey = allKeys.find((k) => k.endsWith('.csproj') && !files[k].includes('Sdk="Microsoft.NET.Sdk'));
          if (csprojKey) {
            const compiles = addedCompanions.map((c) => `    <Compile Include="${c.path}" />`).join('\n');
            files[csprojKey] = files[csprojKey].replace(/<\/ItemGroup>/, `${compiles}\n  </ItemGroup>`);
          }
        }
      }
    }

    // Attach companion formal verification artifacts (e.g. proofs/verify_kernel.osp, proofs/*_kani.rs, Contracts/*FormalContracts.cs, contracts/*_contracts.hpp)
    const fvSupport = this.getFormalVerificationSupport(plugin.id);
    if (fvSupport) {
      const fvMode = resolveVerificationMode(fvSupport, options);
      if (fvMode !== 'runtime_boilerplate') {
        const fvArtifacts = defaultFormalVerificationRegistry.emitForTarget(plugin.id, buildCodegenGraphIR(graph), graph, {
          ...options,
          verificationMode: fvMode
        });
        if (fvArtifacts) {
          for (const [relPath, content] of Object.entries(fvArtifacts.companionFiles)) {
            if (!files[relPath]) {
              files[relPath] = content;
            }
          }
        }
      }
    }

    return files;
  }

  generateProjectZip(id: string, graph: SpecGraph, options?: Record<string, unknown>): Uint8Array {
    const plugin = this.require(id);
    // Always route through this.generateProject() so all wired companion modules (Features, OS/Hardware, Framework UX)
    // are included in every single-target project ZIP across all 44 targets.
    const files = this.generateProject(id, graph, options);
    const root = `${toKebabSlug(sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp'))}-${plugin.id}`;
    return buildPrefixedZipArchive(root, files);
  }

  generateSolutionProject(
    id: string,
    solution: LeanUISolution,
    options?: Record<string, unknown>
  ): Record<string, string> {
    const plugin = this.require(id);
    if (!plugin.generateSolutionProject) {
      throw new Error(`Codegen plugin '${id}' does not support multi-screen Solution project generation.`);
    }
    return plugin.generateSolutionProject(solution, options);
  }

  generateSolutionProjectZip(
    id: string,
    solution: LeanUISolution,
    options?: Record<string, unknown>
  ): Uint8Array {
    const plugin = this.require(id);
    if (plugin.generateSolutionProjectZip) {
      return plugin.generateSolutionProjectZip(solution, options);
    }
    const files = this.generateSolutionProject(id, solution, options);
    const root = `${toKebabSlug(sanitizeIdent(solution.name || 'LeanUISolution', 'LeanUISolution'))}-${plugin.id}`;
    return buildPrefixedZipArchive(root, files);
  }
}

export function createCodegenRegistry(initialPlugins: readonly CodegenPlugin[] = []): CodegenRegistry {
  const reg = new CodegenRegistry();
  for (const p of initialPlugins) reg.register(p);
  return reg;
}

/** Convert an identifier or title into a clean lowercase kebab-case slug suitable for package/folder names. */
export function toKebabSlug(name: string, fallback: string = 'leanui-app'): string {
  return (
    String(name || '')
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || fallback
  );
}

/** Prefix every path in a file map with a root folder name and archive into a PKZIP Uint8Array. */
export function buildPrefixedZipArchive(rootFolder: string, files: ZipFileMap): Uint8Array {
  const cleanRoot = rootFolder.replace(/^\/+|\/+$/g, '');
  const prefixed: ZipFileMap = {};
  for (const [relPath, content] of Object.entries(files)) {
    const cleanRel = relPath.replace(/^\/+/, '');
    prefixed[cleanRoot ? `${cleanRoot}/${cleanRel}` : cleanRel] = content;
  }
  return buildZipArchive(prefixed);
}

export interface ResolvedSolutionScreen {
  moduleId: string;
  label: string;
  uniqueIdent: string;
  graph: SpecGraph;
}

/**
 * Shared helper for multi-screen Solution project exporters: collects screen/component modules
 * (falling back to the first module if none are screens) with deduplicated PascalCase identifiers.
 */
export function collectSolutionScreens(solution: LeanUISolution): ResolvedSolutionScreen[] {
  const all = getAllModules(solution).map((e) => e.module);
  const filtered = all.filter((m) => m.kind === 'screen' || m.kind === 'component');
  const targets = filtered.length > 0 ? filtered : all.slice(0, 1);

  const used = new Set<string>();
  return targets.map((mod) => {
    const resolved = resolveModuleGraph(solution, mod.id) ?? mod.graph;
    let base = sanitizeIdent(resolved.title || mod.name || 'Screen', 'Screen');
    if (used.has(base)) {
      let n = 2;
      while (used.has(`${base}${n}`)) n++;
      base = `${base}${n}`;
    }
    used.add(base);
    return {
      moduleId: mod.id,
      label: mod.name,
      uniqueIdent: base,
      graph: resolved
    };
  });
}
