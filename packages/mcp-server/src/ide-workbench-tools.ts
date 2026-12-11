import {
  APP_CAPABILITIES,
  BUILTIN_IDE_SNIPPETS,
  BUILTIN_PACKAGE_CATALOG,
  DEFAULT_BUILD_SCHEMES,
  DEFAULT_DEBUG_EXCEPTION_SETTINGS,
  DEFAULT_ENABLED_CAPABILITIES,
  DEFAULT_INSTALLED_PACKAGES,
  DEFAULT_PUBLISH_PROFILES,
  DEFAULT_RUN_DESTINATIONS,
  STATIC_ANALYZER_RULES,
  applyQuickRefactorToGraph,
  applySafeRenameSymbol,
  auditGraphCapabilities,
  buildCallHierarchy,
  buildLiveViewHierarchy,
  buildMemoryOwnershipGraph,
  buildPeekDefinition,
  buildSolutionDependencyArchitecture,
  cloneGraph,
  collectDiagnosticReports,
  collectSolutionTasks,
  computeExecutionCoverage,
  computeQuickRefactorActions,
  computeSolutionCodeMetrics,
  computeStructuralGraphDiff,
  createGraphStashRecord,
  createReleaseArchive,
  evaluateDataWatchpoints,
  evaluateImmediateCommand,
  evaluateWatchExpressions,
  extractAssetAndStringCatalogs,
  featureTutorialRegistry,
  findAllSymbolReferences,
  generatePackageManifestSnippet,
  generateProjectDocC,
  indexSolutionSymbols,
  instantiateIdeSnippet,
  previewSafeRenameSymbol,
  profileSolutionGraph,
  replaceInWorkspace,
  runSolutionBuildPipeline,
  runSolutionTestNavigator,
  runStaticAnalyzer,
  searchQuickOpen,
  searchWorkspace,
  syncStringCatalogToGraph,
  type AnalyzerRuleId,
  type AnalyzerSeverity,
  type AppCapabilityId,
  type DataWatchpointItem,
  type LeanUISolution,
  type PackageEcosystem,
  type PublishProfileId,
  type QuickOpenCategory,
  type RunDestinationId,
  type RuntimeStateMap,
  type SpecGraph,
  type WatchExpressionItem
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
  },
  {
    name: 'leanui_run_static_analyzer',
    description:
      'Xcode Static Analyzer / Visual Studio Roslyn Ruleset (ANA001–ANA008) + Live Execution Coverage + Memory/Dependency Ownership Graph: audit formal quality score (0-100), inspect findings & rules, compute node/action/invariant coverage %, and detect reactive reference cycles & State ownership chains.',
    inputSchema: {
      type: 'object',
      properties: {
        ruleOverrides: {
          type: 'object',
          description: 'Optional map of rule ID (ANA001..ANA008) to severity (error | warning | info | off).'
        },
        enabledCapabilities: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional enabled AppCapabilityIds for ANA007 entitlement compliance check.'
        },
        includeCoverage: { type: 'boolean', description: 'Include live execution coverage report (default: true).' },
        includeMemoryOwnership: { type: 'boolean', description: 'Include Xcode Memory Graph & Dependency Ownership Matrix (default: true).' }
      }
    }
  },
  {
    name: 'leanui_archive_and_capabilities',
    description:
      'Xcode Organizer (Signing & Capabilities Least-Privilege Audit, Versioned Release Archives with SHA hash & Release Notes) + Visual Studio Publish Profiles (GitHub Pages, App Store, MS Store MSIX, Google Play, Native Cargo, Docker Cloud).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list_capabilities_and_profiles', 'audit_capabilities', 'create_archive'], description: 'Default: audit_capabilities' },
        enabledCapabilities: { type: 'array', items: { type: 'string' } },
        profileId: {
          type: 'string',
          enum: ['pub_github_pages', 'pub_app_store', 'pub_ms_store_msix', 'pub_google_play', 'pub_cargo_native', 'pub_docker_cloud']
        },
        version: { type: 'string', description: 'Semantic version (e.g. 1.0.0).' },
        buildNumber: { type: 'number', description: 'Monotonic build number.' }
      }
    }
  },
  {
    name: 'leanui_insert_code_snippet',
    description:
      'Xcode Library / Visual Studio Code Snippets (⇧⌘L): list verified multi-node Graph & .lui snippets (Bounded Counter, Validated Form, WCAG Card, FSM Workflow, Safe Div Theorem, REST DataSource) or insert one directly onto the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'insert'], description: 'Default: list' },
        snippetId: { type: 'string', description: 'Snippet ID to insert (e.g. snip_bounded_counter, snip_safe_div_theorem).' },
        anchorX: { type: 'number' },
        anchorY: { type: 'number' }
      }
    }
  },
  {
    name: 'leanui_run_test_navigator_and_peek',
    description:
      'Xcode Test Navigator (⌘6) / Visual Studio Test Explorer + Peek Definition (Alt+F12): execute all Invariants, Proof Rules, Lean 4 Theorems & Validators across the Solution with Pass/Fail diamonds, or inspect Peek Definition (.lui excerpt, signature, wires & proof summary) for any node.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['run_tests', 'peek_definition'], description: 'Default: run_tests' },
        nodeId: { type: 'string', description: 'Target nodeId for peek_definition (defaults to first node).' }
      }
    }
  },
  {
    name: 'leanui_quick_open_search',
    description:
      'Xcode Open Quickly (⇧⌘O) / Visual Studio Go To All (Ctrl+T): unified fuzzy search across all Solution symbols (@), modules (m:), verified code snippets (n:), and Rule-12 guided tutorials (?).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Fuzzy query or prefixed filter (e.g. "@count", "m:Counter", "n:sdiv", "?peek").' },
        category: { type: 'string', enum: ['all', 'symbol', 'module', 'snippet', 'tutorial'] },
        limit: { type: 'number' }
      }
    }
  },
  {
    name: 'leanui_debug_watch_and_watchpoints',
    description:
      'Visual Studio Watch Expressions, Data Breakpoints (LLDB Watchpoints) & Exception Settings: evaluate pinned ExprEngine formulas on live state, test Data Watchpoints across prevState -> nextState transitions, or inspect default exception break policies.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['eval_watches', 'check_watchpoints', 'exception_settings'], description: 'Default: eval_watches' },
        expressions: { type: 'array', items: { type: 'string' } },
        prevState: { type: 'object' },
        nextState: { type: 'object' },
        watchpoints: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              stateName: { type: 'string' },
              condition: { type: 'string' },
              mode: { type: 'string', enum: ['break', 'log'] }
            }
          }
        }
      }
    }
  },
  {
    name: 'leanui_analyze_solution_architecture',
    description:
      'Visual Studio Solution Architecture Dependency Graph (.dgml / Mermaid), Martin Coupling Metrics (Ca, Ce, Instability I), Layer Boundary Validation, and Xcode Crash / Proof Counterexample Triage.',
    inputSchema: {
      type: 'object',
      properties: {
        includeDgml: { type: 'boolean', description: 'Include Visual Studio .dgml XML (default: true).' },
        includeDiagnostics: { type: 'boolean', description: 'Include live crash & invariant counterexample triage (default: true).' },
        overrideRuntimeState: { type: 'object', description: 'Optional state map to test invariant violation counterexample triage.' }
      }
    }
  },
  {
    name: 'leanui_structural_diff_and_stash',
    description:
      'Xcode Code Review / Visual Studio Git Changes: compute structural graph diff against baseline (added/modified/removed nodes & wire deltas), generate a Conventional Commit message, or create a named Graph Stash snapshot.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['diff', 'create_stash'], description: 'Default: diff' },
        stashName: { type: 'string' },
        baseGraph: { type: 'object', description: 'Optional baseline SpecGraph to diff against (defaults to current graph).' }
      }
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

  if (name === 'leanui_run_static_analyzer') {
    ctx.syncActiveGraphToSolution();
    const graph = ctx.getGraph();
    const overrides = (args.ruleOverrides as Partial<Record<AnalyzerRuleId, AnalyzerSeverity>> | undefined) ?? undefined;
    const enabledCaps = Array.isArray(args.enabledCapabilities)
      ? (args.enabledCapabilities as AppCapabilityId[])
      : [...DEFAULT_ENABLED_CAPABILITIES];
    const analysis = runStaticAnalyzer(ctx.getSolution(), graph, {
      ruleOverrides: overrides,
      enabledCapabilities: enabledCaps
    });
    const includeCoverage = args.includeCoverage !== false;
    const includeMemory = args.includeMemoryOwnership !== false;
    return toolJsonResult({
      rules: STATIC_ANALYZER_RULES,
      analysis,
      ...(includeCoverage ? { coverage: computeExecutionCoverage(graph, []) } : {}),
      ...(includeMemory ? { memoryOwnership: buildMemoryOwnershipGraph(graph) } : {})
    });
  }

  if (name === 'leanui_archive_and_capabilities') {
    ctx.syncActiveGraphToSolution();
    const graph = ctx.getGraph();
    const action = String(args.action || 'audit_capabilities');
    const enabledCaps = Array.isArray(args.enabledCapabilities)
      ? (args.enabledCapabilities as AppCapabilityId[])
      : [...DEFAULT_ENABLED_CAPABILITIES];

    if (action === 'list_capabilities_and_profiles') {
      return toolJsonResult({
        capabilities: APP_CAPABILITIES,
        defaultEnabledCapabilities: DEFAULT_ENABLED_CAPABILITIES,
        publishProfiles: DEFAULT_PUBLISH_PROFILES
      });
    }
    if (action === 'create_archive') {
      const archive = createReleaseArchive({
        solution: ctx.getSolution(),
        activeGraph: graph,
        profileId: (args.profileId as PublishProfileId) || 'pub_github_pages',
        version: String(args.version || '1.0.0'),
        buildNumber: typeof args.buildNumber === 'number' ? args.buildNumber : 1,
        enabledCapabilities: enabledCaps
      });
      return toolJsonResult({ ok: true, archive });
    }
    const audit = auditGraphCapabilities(graph, enabledCaps);
    return toolJsonResult({ enabledCapabilities: enabledCaps, ...audit });
  }

  if (name === 'leanui_insert_code_snippet') {
    const action = String(args.action || 'list');
    if (action === 'list') {
      return toolJsonResult({ count: BUILTIN_IDE_SNIPPETS.length, snippets: BUILTIN_IDE_SNIPPETS });
    }
    const snip = BUILTIN_IDE_SNIPPETS.find((s) => s.id === args.snippetId) ?? BUILTIN_IDE_SNIPPETS[0];
    const res = instantiateIdeSnippet(
      ctx.getGraph(),
      snip,
      typeof args.anchorX === 'number' ? args.anchorX : 180,
      typeof args.anchorY === 'number' ? args.anchorY : 140
    );
    ctx.setGraph(res.graph);
    ctx.syncActiveGraphToSolution();
    return toolJsonResult({
      ok: true,
      snippetId: snip.id,
      title: snip.title,
      addedNodeIds: res.addedNodeIds,
      totalNodesNow: res.graph.nodes.length
    });
  }

  if (name === 'leanui_run_test_navigator_and_peek') {
    ctx.syncActiveGraphToSolution();
    const action = String(args.action || 'run_tests');
    if (action === 'peek_definition') {
      const graph = ctx.getGraph();
      const targetId = String(args.nodeId || graph.nodes[0]?.id || '');
      const peek = buildPeekDefinition(graph, targetId, graph.title || 'ActiveModule');
      return toolJsonResult(peek ? { ok: true, peek } : { ok: false, error: `Node not found: ${targetId}` });
    }
    const runtime = ctx.getRuntimeState ? ctx.getRuntimeState() : {};
    const report = runSolutionTestNavigator(ctx.getSolution(), runtime);
    return toolJsonResult({ ...report });
  }

  if (name === 'leanui_quick_open_search') {
    ctx.syncActiveGraphToSolution();
    const tuts = featureTutorialRegistry.list().map((t) => ({
      id: t.id,
      title: t.title,
      shortTitle: t.shortTitle,
      tagline: t.tagline,
      category: t.category
    }));
    const matches = searchQuickOpen(ctx.getSolution(), String(args.query || ''), {
      category: (args.category as QuickOpenCategory | undefined) ?? 'all',
      tutorials: tuts,
      limit: typeof args.limit === 'number' ? args.limit : 40
    });
    return toolJsonResult({ count: matches.length, matches });
  }

  if (name === 'leanui_debug_watch_and_watchpoints') {
    const graph = ctx.getGraph();
    const action = String(args.action || 'eval_watches');
    const runtime = ctx.getRuntimeState ? ctx.getRuntimeState() : {};
    if (action === 'exception_settings') {
      return toolJsonResult({ exceptionSettings: DEFAULT_DEBUG_EXCEPTION_SETTINGS });
    }
    if (action === 'check_watchpoints') {
      const prev = (args.prevState as RuntimeStateMap | undefined) ?? runtime;
      const next = (args.nextState as RuntimeStateMap | undefined) ?? runtime;
      const rawWps = Array.isArray(args.watchpoints) ? args.watchpoints : [];
      const wps: DataWatchpointItem[] = rawWps.map((raw, i) => {
        const obj = raw as Record<string, unknown>;
        return {
          id: `wp_${i}`,
          stateName: String(obj.stateName || 'count'),
          condition: obj.condition ? String(obj.condition) : undefined,
          mode: obj.mode === 'log' ? 'log' : 'break',
          enabled: true,
          hitCount: 0
        };
      });
      const res = evaluateDataWatchpoints(graph, prev, next, wps);
      return toolJsonResult({ triggeredCount: res.triggered.length, ...res });
    }
    const exprs = Array.isArray(args.expressions) && args.expressions.length > 0
      ? args.expressions.map((e) => String(e))
      : ['count', 'maxLimit - count'];
    const watchItems: WatchExpressionItem[] = exprs.map((expr, i) => ({ id: `w_${i}`, expr }));
    const evaluated = evaluateWatchExpressions(graph, runtime, watchItems);
    return toolJsonResult({ count: evaluated.length, watches: evaluated });
  }

  if (name === 'leanui_analyze_solution_architecture') {
    ctx.syncActiveGraphToSolution();
    const sln = ctx.getSolution();
    const arch = buildSolutionDependencyArchitecture(sln);
    const includeDgml = args.includeDgml !== false;
    const includeDiag = args.includeDiagnostics !== false;
    const runtime = (args.overrideRuntimeState as RuntimeStateMap | undefined) ?? (ctx.getRuntimeState ? ctx.getRuntimeState() : {});
    return toolJsonResult({
      solutionName: arch.solutionName,
      moduleCount: arch.modules.length,
      edgeCount: arch.edges.length,
      avgInstability: arch.avgInstability,
      cycles: arch.cycles,
      violations: arch.violations,
      modules: arch.modules,
      ...(includeDgml ? { dgmlXml: arch.dgmlXml, mermaidDiagram: arch.mermaidDiagram } : {}),
      ...(includeDiag ? { diagnostics: collectDiagnosticReports(sln, ctx.getGraph(), runtime) } : {})
    });
  }

  if (name === 'leanui_structural_diff_and_stash') {
    ctx.syncActiveGraphToSolution();
    const graph = ctx.getGraph();
    const action = String(args.action || 'diff');
    if (action === 'create_stash') {
      const sln = ctx.getSolution();
      const stash = createGraphStashRecord({
        name: String(args.stashName || `WIP ${graph.title || 'Graph'}`),
        moduleId: sln.activeModuleId || 'active',
        moduleName: graph.title || 'ActiveModule',
        graph
      });
      return toolJsonResult({ ok: true, stash });
    }
    const base = (args.baseGraph as SpecGraph | undefined) ?? cloneGraph(graph);
    const diff = computeStructuralGraphDiff(base, graph);
    return toolJsonResult({ ...diff });
  }

  return null;
}
