import {
  BUILTIN_PACKAGE_CATALOG,
  DEFAULT_BUILD_SCHEMES,
  DEFAULT_INSTALLED_PACKAGES,
  DEFAULT_RUN_DESTINATIONS,
  applyQuickRefactorToGraph,
  applySafeRenameSymbol,
  buildCallHierarchy,
  buildLiveViewHierarchy,
  collectSolutionTasks,
  computeQuickRefactorActions,
  computeSolutionCodeMetrics,
  evaluateImmediateCommand,
  extractAssetAndStringCatalogs,
  findAllSymbolReferences,
  generatePackageManifestSnippet,
  generateProjectDocC,
  indexSolutionSymbols,
  previewSafeRenameSymbol,
  profileSolutionGraph,
  replaceInWorkspace,
  runSolutionBuildPipeline,
  searchWorkspace,
  syncStringCatalogToGraph,
  type LeanUISolution,
  type PackageEcosystem,
  type RunDestinationId,
  type RuntimeStateMap,
  type SpecGraph
} from '@leanui/core';
import { toolJsonResult, type McpToolCallResult, type McpToolDefinition } from './protocol.js';

export const IDE_WORKBENCH_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_search_workspace',
    description:
      'Xcode/Visual Studio Symbol Navigator & Workspace Search: search across all Solution modules (regex/case-sensitive), list all symbols with CodeLens reference counts, Find All References (Shift+F12), compute Call Hierarchy (incoming/outgoing), or collect TODO/FIXME/PROVE tasks.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['search', 'symbols', 'references', 'hierarchy', 'tasks'],
          description: 'Query mode (default: search).'
        },
        query: { type: 'string', description: 'Search text, regex, symbol name, or nodeId.' },
        caseSensitive: { type: 'boolean' },
        regex: { type: 'boolean' }
      }
    }
  },
  {
    name: 'leanui_refactor_rename_symbol',
    description:
      'Safe cross-solution symbol rename (F2) & Visual Studio Quick Refactorings (Ctrl+.): preview or apply atomic rename across nodes, expressions, actions, invariants & view bindings, or run Quick Refactorings (add_safety_invariant, promote_style_token, add_a11y_label).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['preview_rename', 'apply_rename', 'replace_all', 'quick_refactor'] },
        oldName: { type: 'string' },
        newName: { type: 'string' },
        nodeId: { type: 'string' },
        refactorKind: {
          type: 'string',
          enum: ['add_safety_invariant', 'promote_style_token', 'add_a11y_label']
        }
      },
      required: ['action']
    }
  },
  {
    name: 'leanui_run_build_scheme',
    description:
      'Xcode/Visual Studio Build Schemes & Run Destinations: list schemes & destinations or execute a deterministic multi-stage Build Pipeline (GraphIR -> Static Verify -> Lean 4 Proofs -> Multi-Target CodeGen -> Bundle) returning the Gantt Build Timeline & logs.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'build'], description: 'Default: build' },
        schemeId: { type: 'string', description: 'Scheme ID (scheme_debug, scheme_release, scheme_formal_strict, scheme_profile).' },
        destinationId: {
          type: 'string',
          enum: ['web_desktop', 'ios_iphone', 'ipados_ipad', 'macos_desktop', 'android_phone', 'winui_desktop', 'rust_ferroui', 'wasm_llvm']
        }
      }
    }
  },
  {
    name: 'leanui_profile_performance',
    description:
      'Xcode Instruments / Visual Studio Diagnostic Tools & Code Metrics: profile CPU/evaluator frame budget, Rule 8 CoW memory savings, hot nodes, Maintainability Index (0-100), Cyclomatic Complexity, Proof Coverage %, and auto-generated Xcode DocC Markdown.',
    inputSchema: {
      type: 'object',
      properties: {
        includeDocC: { type: 'boolean', description: 'When true, also returns generated Project DocC Markdown.' }
      }
    }
  },
  {
    name: 'leanui_manage_packages_and_catalogs',
    description:
      'Inspect LeanUI Multi-Ecosystem Packages (Lake, SPM, NuGet, npm, Cargo), generate manifests, inspect/sync Xcode Asset & String Catalogs (.xcassets/.xcstrings), inspect Live View Hierarchy & A11y constraints, or evaluate Visual Studio Immediate Window REPL commands.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list_packages', 'manifest', 'catalogs', 'sync_string', 'view_hierarchy', 'immediate_eval']
        },
        ecosystem: { type: 'string', enum: ['lean-lake', 'npm', 'nuget', 'spm', 'cargo'] },
        key: { type: 'string' },
        locale: { type: 'string' },
        value: { type: 'string' },
        command: { type: 'string', description: 'Immediate Window REPL command (e.g., "count + 1", ":invariants", ":state").' }
      },
      required: ['action']
    }
  }
];

export interface IdeWorkbenchToolContext {
  getGraph: () => SpecGraph;
  setGraph: (g: SpecGraph) => void;
  getSolution: () => LeanUISolution;
  getRuntimeState?: () => RuntimeStateMap;
  syncActiveGraphToSolution: () => void;
}

export async function handleIdeWorkbenchMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: IdeWorkbenchToolContext
): Promise<McpToolCallResult | null> {
  if (name === 'leanui_search_workspace') {
    ctx.syncActiveGraphToSolution();
    const sln = ctx.getSolution();
    const mode = String(args.mode || 'search');
    const query = String(args.query || '');
    if (mode === 'symbols') {
      const symbols = indexSolutionSymbols(sln);
      const filtered = query ? symbols.filter((s) => s.name.toLowerCase().includes(query.toLowerCase())) : symbols;
      return toolJsonResult({ total: filtered.length, symbols: filtered.slice(0, 100) });
    }
    if (mode === 'references') {
      const references = findAllSymbolReferences(sln, query);
      return toolJsonResult({ symbol: query, count: references.length, references });
    }
    if (mode === 'hierarchy') {
      return toolJsonResult({ ...buildCallHierarchy(sln, query) });
    }
    if (mode === 'tasks') {
      const tasks = collectSolutionTasks(sln);
      return toolJsonResult({ count: tasks.length, tasks });
    }
    const matches = searchWorkspace(sln, query, {
      caseSensitive: Boolean(args.caseSensitive),
      regex: Boolean(args.regex)
    });
    return toolJsonResult({ query, count: matches.length, matches: matches.slice(0, 100) });
  }

  if (name === 'leanui_refactor_rename_symbol') {
    ctx.syncActiveGraphToSolution();
    const sln = ctx.getSolution();
    const action = String(args.action || 'preview_rename');
    if (action === 'preview_rename') {
      return toolJsonResult({ ...previewSafeRenameSymbol(sln, String(args.oldName || ''), String(args.newName || '')) });
    }
    if (action === 'apply_rename') {
      const res = applySafeRenameSymbol(sln, String(args.oldName || ''), String(args.newName || ''));
      const activeMod = sln.projects.flatMap((p) => p.modules).find((m) => m.id === sln.activeModuleId);
      if (activeMod) ctx.setGraph(activeMod.graph);
      return toolJsonResult({ ...res });
    }
    if (action === 'replace_all') {
      const res = replaceInWorkspace(sln, String(args.oldName || ''), String(args.newName || ''));
      const activeMod = sln.projects.flatMap((p) => p.modules).find((m) => m.id === sln.activeModuleId);
      if (activeMod) ctx.setGraph(activeMod.graph);
      return toolJsonResult(res);
    }
    if (action === 'quick_refactor') {
      const graph = ctx.getGraph();
      const nodeId = String(args.nodeId || graph.nodes[0]?.id || '');
      const acts = computeQuickRefactorActions(graph, nodeId ? [nodeId] : []);
      const chosen = acts.find((a) => a.kind === args.refactorKind) ?? acts[0];
      if (!chosen) return toolJsonResult({ ok: false, error: 'No matching quick refactor action for target node.' });
      const applied = applyQuickRefactorToGraph(graph, chosen);
      ctx.setGraph(applied.graph);
      ctx.syncActiveGraphToSolution();
      return toolJsonResult({ ok: true, summary: applied.summary, addedNodeIds: applied.addedNodeIds, updatedNodeIds: applied.updatedNodeIds });
    }
    return toolJsonResult({ ok: false, error: `Unknown refactor action: ${action}` });
  }

  if (name === 'leanui_run_build_scheme') {
    ctx.syncActiveGraphToSolution();
    const action = String(args.action || 'build');
    if (action === 'list') {
      return toolJsonResult({ schemes: DEFAULT_BUILD_SCHEMES, destinations: DEFAULT_RUN_DESTINATIONS });
    }
    const scheme = DEFAULT_BUILD_SCHEMES.find((s) => s.id === args.schemeId) ?? DEFAULT_BUILD_SCHEMES[0];
    const destId = (args.destinationId as RunDestinationId | undefined) ?? scheme.destinationId;
    const report = runSolutionBuildPipeline(ctx.getSolution(), ctx.getGraph(), scheme, destId);
    return toolJsonResult({ ...report });
  }

  if (name === 'leanui_profile_performance') {
    ctx.syncActiveGraphToSolution();
    const profile = profileSolutionGraph(ctx.getGraph(), [], 'MCP Instruments Capture');
    const metrics = computeSolutionCodeMetrics(ctx.getSolution());
    return toolJsonResult({
      profile,
      metrics,
      ...(args.includeDocC ? { docCMarkdown: generateProjectDocC(ctx.getSolution()) } : {})
    });
  }

  if (name === 'leanui_manage_packages_and_catalogs') {
    const action = String(args.action || 'list_packages');
    if (action === 'list_packages') {
      return toolJsonResult({ catalog: BUILTIN_PACKAGE_CATALOG, installed: DEFAULT_INSTALLED_PACKAGES });
    }
    if (action === 'manifest') {
      const eco = (args.ecosystem as PackageEcosystem) || 'lean-lake';
      return toolJsonResult({
        ecosystem: eco,
        manifest: generatePackageManifestSnippet([...DEFAULT_INSTALLED_PACKAGES], eco)
      });
    }
    if (action === 'catalogs') {
      return toolJsonResult(extractAssetAndStringCatalogs(ctx.getGraph()));
    }
    if (action === 'sync_string') {
      const updated = syncStringCatalogToGraph(
        ctx.getGraph(),
        String(args.key || 'ui.title'),
        String(args.locale || 'es'),
        String(args.value || '')
      );
      ctx.setGraph(updated);
      ctx.syncActiveGraphToSolution();
      return toolJsonResult({ ok: true, catalogs: extractAssetAndStringCatalogs(updated) });
    }
    if (action === 'view_hierarchy') {
      return toolJsonResult({ roots: buildLiveViewHierarchy(ctx.getGraph()) });
    }
    if (action === 'immediate_eval') {
      const runtime = ctx.getRuntimeState ? ctx.getRuntimeState() : {};
      return toolJsonResult({ ...evaluateImmediateCommand(ctx.getGraph(), runtime, String(args.command || ':state')) });
    }
  }

  return null;
}
