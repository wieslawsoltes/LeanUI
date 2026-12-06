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

export type CodegenLanguage =
  | 'lean'
  | 'html'
  | 'tsx'
  | 'csharp'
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
  | 'cobol'
  | 'fortran'
  | 'json'
  | 'text'
  | (string & {});

export type CodegenCategory = 'formal' | 'web' | 'mobile' | 'dotnet' | 'native' | 'systems';

export const CODEGEN_CATEGORY_META: Record<CodegenCategory, { label: string; shortLabel: string; order: number }> = {
  formal: { label: 'Formal Verification', shortLabel: 'Formal', order: 0 },
  web: { label: 'Web & Rich Media', shortLabel: 'Web / Flash', order: 1 },
  mobile: { label: 'Mobile Platforms', shortLabel: 'Mobile', order: 2 },
  dotnet: { label: 'Microsoft / .NET', shortLabel: '.NET', order: 3 },
  native: { label: 'Native OS & Desktop', shortLabel: 'Native OS', order: 4 },
  systems: { label: 'Systems, Mainframe & ASM', shortLabel: 'Systems', order: 5 }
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
    return (['formal', 'web', 'mobile', 'dotnet', 'native', 'systems'] as CodegenCategory[])
      .filter((c) => (groups.get(c)?.length ?? 0) > 0)
      .map((c) => ({
        category: c,
        label: CODEGEN_CATEGORY_META[c].label,
        plugins: groups.get(c)!
      }));
  }

  getDefaultOptions(id: string): Record<string, string> {
    const plugin = this.require(id);
    const defaults: Record<string, string> = {};
    for (const opt of plugin.optionsSchema ?? []) {
      defaults[opt.key] = opt.defaultValue;
    }
    return defaults;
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

    const appendSnippet = (snippet: string, marker: string, htmlId: string, xmlLabel: string) => {
      if (!snippet) return;
      if (plugin.id === 'html') {
        if (out.includes(htmlId)) return;
        const bodyIdx = out.lastIndexOf('</body>');
        out = bodyIdx >= 0 ? `${out.slice(0, bodyIdx)}\n${snippet}\n${out.slice(bodyIdx)}` : `${out}\n${snippet}`;
        return;
      }
      const trimmed = out.trimStart();
      if (trimmed.startsWith('<?xml') || trimmed.startsWith('<!--') || /^<[A-Za-z_:][\w:.-]*/.test(trimmed)) {
        if (out.includes(xmlLabel)) return;
        out = `${out}\n<!-- ${xmlLabel} -->\n`;
        return;
      }
      if (out.includes(marker)) return;
      out = `${out}\n${snippet}`;
    };

    const featSnippet = emitFullFeaturesForTarget(plugin.id, graph);
    if (featSnippet) {
      const sem = extractFullGraphSemantics(graph);
      appendSnippet(
        featSnippet,
        'LeanUI Full Atomic & Multi-Domain Feature Runtime',
        'leanui-full-feature-runtime',
        `LeanUI Full Atomic & Multi-Domain Feature Runtime (${plugin.label}): Domains=[${sem.activeDomains.join(', ')}] · ${sem.totalNodes} nodes · ${sem.atomicNodeCount} Tier-0 atoms (see companion LeanUIFeatures file in project)`
      );
    }

    const osSnippet = emitOsHardwareForTarget(plugin.id, graph);
    if (osSnippet) {
      const sum = extractOsHardwareGraphSummary(graph);
      appendSnippet(
        osSnippet,
        'OS Integration, Hardware',
        'leanui-os-hw-bridge',
        `LeanUI OS/Hardware/Touch Bridge (${plugin.label}): Capabilities=[${sum.capabilitiesUsed.join(', ')}] · Windows=${sum.windows.length} · Devices=${sum.devices.length} · Touch=${sum.touches.length} (see companion OsHardwareBridge code file in project)`
      );
    }

    const uxSnippet = emitFrameworkUxForTarget(plugin.id, graph);
    if (uxSnippet) {
      const ux = extractFrameworkUxSummary(graph);
      appendSnippet(
        uxSnippet,
        'LeanUI Cross-Framework Modern UI Layer',
        'leanui-framework-ux-runtime',
        `LeanUI Cross-Framework Modern UI Layer (${plugin.label}): Pillars=[${ux.activePillars.join(', ')}] · Routes=${ux.routes.length} · Springs=${ux.animations.length} · VirtualLists=${ux.virtualLists.length} (see companion FrameworkUx code file in project)`
      );
    }

    return out;
  }

  generateProject(id: string, graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
    const plugin = this.require(id);
    const files: Record<string, string> = plugin.generateProject
      ? { ...plugin.generateProject(graph, options) }
      : { [plugin.getFileName(graph, options)]: this.generateSingle(id, graph, options) };

    const featSnippet = emitFullFeaturesForTarget(plugin.id, graph);
    if (featSnippet) {
      const featFileByTarget: Record<string, string> = {
        lean: 'LeanUIFeatures.lean',
        html: 'leanui-features.html',
        react: 'src/leanuiFeatures.ts',
        flash: 'src/LeanUIFeatures.as',
        react_native: 'src/leanuiFeatures.ts',
        android_java: 'app/src/main/java/LeanUIFeatures.java',
        android_kotlin: 'app/src/main/java/LeanUIFeatures.kt',
        ios_uikit: 'Sources/LeanUIFeatures.swift',
        swiftui: 'Sources/LeanUIFeatures.swift',
        appkit: 'Sources/LeanUIFeatures.swift',
        windows_phone: 'LeanUIFeatures.cs',
        uno_reactor: 'LeanUIFeatures.cs',
        winui: 'LeanUIFeatures.cs',
        wpf: 'LeanUIFeatures.cs',
        winforms: 'LeanUIFeatures.cs',
        maui: 'LeanUIFeatures.cs',
        ferroui: 'src/leanui_features.rs',
        win32: 'src/leanui_features.hpp',
        mfc: 'src/leanui_features.hpp',
        qt: 'src/leanui_features.hpp',
        gtk: 'src/leanui_features.hpp',
        x11_motif: 'src/leanui_features.h',
        fltk: 'src/leanui_features.hpp',
        win32_asm: 'src/leanui_features.asm',
        cobol: 'src/LEANFEAT.cpy',
        fortran: 'src/leanui_features.f90'
      };
      const featFile = featFileByTarget[plugin.id] || 'LeanUIFeatures.txt';
      if (!files[featFile]) {
        files[featFile] = featSnippet.trimStart();
      }
    }

    const osSnippet = emitOsHardwareForTarget(plugin.id, graph);
    if (osSnippet) {
      const extByTarget: Record<string, string> = {
        lean: 'OsHardwareBridge.lean',
        html: 'os-hardware-bridge.html',
        react: 'src/osHardwareBridge.ts',
        flash: 'src/OsHardwareBridge.as',
        react_native: 'src/osHardwareBridge.ts',
        android_java: 'app/src/main/java/OsHardwareBridge.java',
        android_kotlin: 'app/src/main/java/OsHardwareBridge.kt',
        ios_uikit: 'Sources/OsHardwareBridge.swift',
        swiftui: 'Sources/OsHardwareBridge.swift',
        appkit: 'Sources/OsHardwareBridge.swift',
        windows_phone: 'OsHardwareBridge.cs',
        uno_reactor: 'OsHardwareBridge.cs',
        winui: 'OsHardwareBridge.cs',
        wpf: 'OsHardwareBridge.cs',
        winforms: 'OsHardwareBridge.cs',
        maui: 'OsHardwareBridge.cs',
        ferroui: 'src/os_hardware_bridge.rs',
        win32: 'src/os_hardware_bridge.cpp',
        mfc: 'src/os_hardware_bridge.cpp',
        qt: 'src/os_hardware_bridge.hpp',
        gtk: 'src/os_hardware_bridge.cpp',
        x11_motif: 'src/os_hardware_bridge.c',
        fltk: 'src/os_hardware_bridge.hpp',
        win32_asm: 'src/os_hardware_bridge.asm',
        cobol: 'src/OSHWBRDG.cpy',
        fortran: 'src/os_hardware_bridge.f90'
      };
      const bridgeFile = extByTarget[plugin.id] || 'OsHardwareBridge.txt';
      if (!files[bridgeFile]) {
        files[bridgeFile] = osSnippet.trimStart();
      }
    }

    const uxSnippet = emitFrameworkUxForTarget(plugin.id, graph);
    if (uxSnippet) {
      const uxFileByTarget: Record<string, string> = {
        lean: 'FrameworkUx.lean',
        html: 'framework-ux.html',
        react: 'src/frameworkUx.ts',
        flash: 'src/FrameworkUx.as',
        react_native: 'src/frameworkUx.ts',
        android_java: 'app/src/main/java/FrameworkUx.java',
        android_kotlin: 'app/src/main/java/FrameworkUx.kt',
        ios_uikit: 'Sources/FrameworkUx.swift',
        swiftui: 'Sources/FrameworkUx.swift',
        appkit: 'Sources/FrameworkUx.swift',
        windows_phone: 'FrameworkUx.cs',
        uno_reactor: 'FrameworkUx.cs',
        winui: 'FrameworkUx.cs',
        wpf: 'FrameworkUx.cs',
        winforms: 'FrameworkUx.cs',
        maui: 'FrameworkUx.cs',
        ferroui: 'src/framework_ux.rs',
        win32: 'src/framework_ux.hpp',
        mfc: 'src/framework_ux.hpp',
        qt: 'src/framework_ux.hpp',
        gtk: 'src/framework_ux.hpp',
        x11_motif: 'src/framework_ux.h',
        fltk: 'src/framework_ux.hpp',
        win32_asm: 'src/framework_ux.asm',
        cobol: 'src/FRMWKUX.cpy',
        fortran: 'src/framework_ux.f90'
      };
      const uxFile = uxFileByTarget[plugin.id] || 'FrameworkUx.txt';
      if (!files[uxFile]) {
        files[uxFile] = uxSnippet.trimStart();
      }
    }
    return files;
  }

  generateProjectZip(id: string, graph: SpecGraph, options?: Record<string, unknown>): Uint8Array {
    const plugin = this.require(id);
    if (plugin.generateProjectZip) {
      return plugin.generateProjectZip(graph, options);
    }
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
