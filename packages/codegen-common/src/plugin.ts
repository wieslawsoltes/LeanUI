import {
  getAllModules,
  resolveModuleGraph,
  sanitizeIdent,
  type LeanUISolution,
  type SpecGraph
} from '@leanui/core';
import { buildZipArchive, type ZipFileMap } from './zip-builder.js';

export type CodegenLanguage = 'lean' | 'html' | 'tsx' | 'csharp' | 'rust' | 'xaml' | 'json' | 'text' | (string & {});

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
  /** Optional declarative target options (e.g. FerroUI syntax: 'rsx' | 'builder'). */
  readonly optionsSchema?: readonly CodegenOptionDef[];

  /** Compute the suggested single-file export filename for a graph. */
  getFileName(graph: SpecGraph, options?: Record<string, unknown>): string;
  /** Syntax-highlight a single line of generated code as safe HTML spans. */
  highlightLine(rawLine: string): string;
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

  register(plugin: CodegenPlugin): this {
    this.plugins.set(plugin.id, plugin);
    return this;
  }

  unregister(id: string): boolean {
    return this.plugins.delete(id);
  }

  has(id: string): boolean {
    return this.plugins.has(id);
  }

  get(id: string): CodegenPlugin | undefined {
    return this.plugins.get(id);
  }

  require(id: string): CodegenPlugin {
    const p = this.plugins.get(id);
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

  generateSingle(id: string, graph: SpecGraph, options?: Record<string, unknown>): string {
    return this.require(id).generateSingle(graph, options);
  }

  generateProject(id: string, graph: SpecGraph, options?: Record<string, unknown>): Record<string, string> {
    const plugin = this.require(id);
    if (!plugin.generateProject) {
      return { [plugin.getFileName(graph, options)]: plugin.generateSingle(graph, options) };
    }
    return plugin.generateProject(graph, options);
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
