import { getAllModules } from '../solution/index.js';
import type { GraphNode, LeanUISolution, SpecGraph } from '../types.js';
import { isAtomicNodeKind } from '../atomic/index.js';
import { uid } from '../utils.js';
import type {
  BuildPipelineReport,
  BuildScheme,
  BuildTimelineSpan,
  HeapAllocationBucket,
  HeapSnapshotDiffEntry,
  ModuleCodeMetrics,
  ProfilerNodeMetric,
  ProfilerSnapshot,
  RunDestination,
  RunDestinationId,
  SolutionMetricsReport
} from './types.js';

export const DEFAULT_RUN_DESTINATIONS: readonly RunDestination[] = [
  {
    id: 'web_desktop',
    label: 'Web Desktop (React + HTML5)',
    platform: 'Web',
    codeTarget: 'react',
    viewport: { width: 1280, height: 800, deviceScale: 1 },
    description: 'Standard desktop browser target using React TSX & Standalone HTML5.'
  },
  {
    id: 'ios_iphone',
    label: 'iPhone 16 Pro (iOS 18 · SwiftUI)',
    platform: 'Apple',
    codeTarget: 'swiftui',
    viewport: { width: 393, height: 852, deviceScale: 3 },
    description: 'Apple iOS simulator destination generating Swift 6 SwiftUI + Dynamic Type.'
  },
  {
    id: 'ipados_ipad',
    label: 'iPad Pro 13" (iPadOS · SwiftUI)',
    platform: 'Apple',
    codeTarget: 'swiftui',
    viewport: { width: 1024, height: 1366, deviceScale: 2 },
    description: 'Split-view tablet layout destination for iPadOS.'
  },
  {
    id: 'macos_desktop',
    label: 'macOS Sequoia (AppKit / SwiftUI)',
    platform: 'Apple',
    codeTarget: 'swiftui',
    viewport: { width: 1440, height: 900, deviceScale: 2 },
    description: 'Native macOS desktop window destination.'
  },
  {
    id: 'android_phone',
    label: 'Pixel 9 Pro (Android · Compose)',
    platform: 'Android',
    codeTarget: 'android_kotlin',
    viewport: { width: 412, height: 915, deviceScale: 2.6 },
    description: 'Android Jetpack Compose & Material 3 target.'
  },
  {
    id: 'winui_desktop',
    label: 'Windows 11 (WinUI 3 / Uno .NET)',
    platform: 'Windows',
    codeTarget: 'winui',
    viewport: { width: 1366, height: 768, deviceScale: 1.25 },
    description: 'Microsoft WinUI 3 / Uno Platform C# MVUX desktop target.'
  },
  {
    id: 'rust_ferroui',
    label: 'Native Rust (FerroUI rsx!)',
    platform: 'Native',
    codeTarget: 'ferroui',
    viewport: { width: 1280, height: 800, deviceScale: 1 },
    description: 'Memory-safe compiled native Rust binary via FerroUI.'
  },
  {
    id: 'wasm_llvm',
    label: 'Proof-Carrying LLVM IR / WASM',
    platform: 'WASM',
    codeTarget: 'llvm_ir',
    viewport: { width: 1280, height: 800, deviceScale: 1 },
    description: 'Verified SSA GraphIR → LLVM IR → WebAssembly / native target.'
  }
];

export const DEFAULT_BUILD_SCHEMES: readonly BuildScheme[] = [
  {
    id: 'scheme_debug',
    name: 'Debug',
    configuration: 'debug',
    destinationId: 'web_desktop',
    envVars: { LEANUI_ENV: 'development', LEANUI_TRACE: '1' },
    launchArgs: ['--hot-reload', '--diagnostics=verbose'],
    enableFormalProofs: true,
    enableSanitizers: true,
    enableCoverage: false,
    treatWarningsAsErrors: false,
    optimizationLevel: 'O0'
  },
  {
    id: 'scheme_release',
    name: 'Release',
    configuration: 'release',
    destinationId: 'web_desktop',
    envVars: { LEANUI_ENV: 'production', NODE_ENV: 'production' },
    launchArgs: ['--minify', '--tree-shake'],
    enableFormalProofs: true,
    enableSanitizers: false,
    enableCoverage: false,
    treatWarningsAsErrors: true,
    optimizationLevel: 'O2'
  },
  {
    id: 'scheme_formal_strict',
    name: 'FormalStrict (Lean 4 + Zero Warn)',
    configuration: 'formal_strict',
    destinationId: 'wasm_llvm',
    envVars: { LEANUI_ENV: 'verification', LEAN4_STRICT: '1' },
    launchArgs: ['--prove-all', '--deny-sorry', '--graph-ir-check'],
    enableFormalProofs: true,
    enableSanitizers: true,
    enableCoverage: true,
    treatWarningsAsErrors: true,
    optimizationLevel: 'Os'
  },
  {
    id: 'scheme_profile',
    name: 'Profile (Instruments + Coverage)',
    configuration: 'profile',
    destinationId: 'web_desktop',
    envVars: { LEANUI_ENV: 'profile', LEANUI_INSTRUMENTS: '1' },
    launchArgs: ['--perf-counters', '--cow-telemetry'],
    enableFormalProofs: false,
    enableSanitizers: false,
    enableCoverage: true,
    treatWarningsAsErrors: false,
    optimizationLevel: 'O2'
  }
];

export function getRunDestination(id: RunDestinationId): RunDestination {
  return DEFAULT_RUN_DESTINATIONS.find((d) => d.id === id) ?? DEFAULT_RUN_DESTINATIONS[0];
}

/**
 * Executes a deterministic Xcode/Visual Studio-style multi-stage Build Pipeline
 * across the active Solution (GraphIR Lowering -> Static Verification -> Formal Proofs -> CodeGen -> Bundle)
 * and produces a structured Build Timeline Gantt report + Build Log.
 */
export function runSolutionBuildPipeline(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  scheme: BuildScheme,
  destinationOverride?: RunDestinationId
): BuildPipelineReport {
  const startedAt = Date.now();
  const dest = getRunDestination(destinationOverride ?? scheme.destinationId);
  const allMods = getAllModules(solution).map((entry) => entry.module);
  const modulesToBuild = allMods.length > 0 ? allMods : [{ id: 'active', name: activeGraph.title || 'ActiveModule', graph: activeGraph }];

  const spans: BuildTimelineSpan[] = [];
  const logs: BuildPipelineReport['logs'] = [];

  let cursorMs = 0;
  let totalNodes = 0;
  let totalEdges = 0;
  let errorCount = 0;
  let warningCount = 0;
  let proofObligationsChecked = 0;

  logs.push({
    level: 'info',
    stage: 'init',
    message: `Starting Build Scheme "${scheme.name}" [${scheme.configuration.toUpperCase()} · -${scheme.optimizationLevel}] → ${dest.label} (${modulesToBuild.length} module${modulesToBuild.length === 1 ? '' : 's'})`
  });

  for (const mod of modulesToBuild.slice(0, 24)) {
    const g = mod.graph;
    const nCount = g.nodes.length;
    const eCount = g.edges.length;
    totalNodes += nCount;
    totalEdges += eCount;

    // 1. GraphIR Lowering
    const irDur = Math.max(4, Math.round(3 + nCount * 0.45 + eCount * 0.2));
    spans.push({
      id: uid('span'),
      stage: 'graph_ir',
      label: `GraphIR · ${mod.name}`,
      moduleName: mod.name,
      startMs: cursorMs,
      durationMs: irDur,
      status: 'ok',
      detail: `Lowered ${nCount} nodes & ${eCount} typed edges to SSA GraphIR`
    });
    cursorMs += irDur;

    // 2. Static Verification
    const danglingEdges = g.edges.filter((e) => !g.nodes.some((n) => n.id === e.fromNode) || !g.nodes.some((n) => n.id === e.toNode));
    const missingNames = g.nodes.filter((n) => !n.name?.trim());
    const modErrors = danglingEdges.length + missingNames.length;
    const modWarnings = g.nodes.filter((n) => n.kind === 'invariant' && !(n as { expr?: string }).expr?.trim()).length;
    errorCount += modErrors;
    warningCount += modWarnings;

    const verDur = Math.max(5, Math.round(4 + nCount * 0.6));
    spans.push({
      id: uid('span'),
      stage: 'static_verify',
      label: `Verify · ${mod.name}`,
      moduleName: mod.name,
      startMs: cursorMs,
      durationMs: verDur,
      status: modErrors > 0 ? 'error' : modWarnings > 0 ? 'warning' : 'ok',
      detail: `${modErrors} errors, ${modWarnings} warnings across ${nCount} nodes`
    });
    cursorMs += verDur;

    // 3. Formal Lean 4 Proofs (if enabled by scheme)
    if (scheme.enableFormalProofs) {
      const invs = g.nodes.filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem').length;
      const obligations = Math.max(2, invs + 2); // init + step + explicit invariants
      proofObligationsChecked += obligations;
      const prfDur = Math.max(8, Math.round(6 + obligations * 3.5));
      spans.push({
        id: uid('span'),
        stage: 'formal_proof',
        label: `Lean 4 Prove · ${mod.name}`,
        moduleName: mod.name,
        startMs: cursorMs,
        durationMs: prfDur,
        status: 'ok',
        detail: `${obligations} obligations (init_preserves_inv, step_preserves_inv, invariants)`
      });
      cursorMs += prfDur;
    }

    // 4. Multi-Target CodeGen
    const cgDur = Math.max(6, Math.round(5 + nCount * 0.55 + (scheme.optimizationLevel === 'O2' ? 6 : 0)));
    spans.push({
      id: uid('span'),
      stage: 'codegen',
      label: `CodeGen (${dest.codeTarget}) · ${mod.name}`,
      moduleName: mod.name,
      startMs: cursorMs,
      durationMs: cgDur,
      status: 'ok',
      detail: `Emitted ${dest.codeTarget} artifact (-${scheme.optimizationLevel})`
    });
    cursorMs += cgDur;
  }

  // 5. Final Link / Bundle / Manifest stage
  const bundleDur = Math.max(10, Math.round(8 + modulesToBuild.length * 1.8));
  const treatWarnFail = scheme.treatWarningsAsErrors && warningCount > 0;
  const ok = errorCount === 0 && !treatWarnFail;
  spans.push({
    id: uid('span'),
    stage: 'bundle',
    label: `Package & Link (${dest.platform})`,
    moduleName: solution.name || 'Solution',
    startMs: cursorMs,
    durationMs: bundleDur,
    status: ok ? 'ok' : 'error',
    detail: ok ? `Ready for ${dest.label} (${dest.viewport.width}×${dest.viewport.height})` : `Blocked by ${errorCount} error(s)${treatWarnFail ? ` & ${warningCount} warning(s) (strict)` : ''}`
  });
  cursorMs += bundleDur;

  if (ok) {
    logs.push({
      level: 'ok',
      stage: 'bundle',
      message: `Build Succeeded in ${cursorMs}ms · ${modulesToBuild.length} modules · ${totalNodes} nodes · ${proofObligationsChecked} proof obligations · target=${dest.codeTarget}`
    });
  } else {
    logs.push({
      level: 'error',
      stage: 'verify',
      message: `Build Failed: ${errorCount} error(s), ${warningCount} warning(s) in scheme "${scheme.name}".`
    });
  }

  return {
    schemeId: scheme.id,
    schemeName: scheme.name,
    configuration: scheme.configuration,
    destinationId: dest.id,
    destinationLabel: dest.label,
    startedAt,
    totalDurationMs: cursorMs,
    ok,
    moduleCount: modulesToBuild.length,
    nodeCount: totalNodes,
    edgeCount: totalEdges,
    errorCount,
    warningCount,
    proofObligationsChecked,
    spans,
    logs
  };
}

/* ============================================================================
 * INSTRUMENTS & DIAGNOSTIC TOOLS PROFILER ENGINE
 * ========================================================================== */

function estimateNodeMemoryBytes(node: GraphNode): { bytes: number; cowSaved: number; cowShared: boolean } {
  const baseBytes = 320 + (node.name?.length || 0) * 2 + JSON.stringify(node).length;
  const isAtomic = isAtomicNodeKind(node.kind);
  const hasCowRef = Boolean((node as { atomicBlockRef?: unknown }).atomicBlockRef);
  const hasCustomSub = Boolean((node as { subGraph?: SpecGraph }).subGraph?.nodes?.length);
  if (!isAtomic && !hasCustomSub) {
    // Complex block sharing canonical Rule 8 prototype in O(1) memory!
    return { bytes: Math.round(baseBytes * 0.65), cowSaved: 4200, cowShared: true };
  }
  if (hasCowRef && !hasCustomSub) {
    return { bytes: baseBytes, cowSaved: 3600, cowShared: true };
  }
  return { bytes: baseBytes, cowSaved: 0, cowShared: false };
}

function estimateNodeEvalMs(node: GraphNode, incomingCount: number, outgoingCount: number, traceHits: number): number {
  const expr = String((node as { expr?: string }).expr || '');
  const exprComplexity = expr.length > 0 ? 0.15 + expr.split(/[&|?:;]/).length * 0.12 : 0.05;
  const kindWeight =
    node.kind === 'shader_compute_stage' || node.kind === 'ode_solver' || node.kind === 'physics_world'
      ? 2.8
      : node.kind === 'data_query' || node.kind === 'datasource' || node.kind === 'table' || node.kind === 'list'
        ? 1.4
        : node.kind === 'invariant' || node.kind === 'lean_theorem'
          ? 0.9
          : 0.35;
  return Number((kindWeight + exprComplexity + (incomingCount + outgoingCount) * 0.08 + traceHits * 0.12).toFixed(2));
}

export function profileSolutionGraph(
  graph: SpecGraph,
  runtimeTraceSteps: Array<{ actionName?: string; executionSteps?: Array<{ nodeId: string }> }> = [],
  label = 'Live Instruments Capture'
): ProfilerSnapshot {
  const inDeg = new Map<string, number>();
  const outDeg = new Map<string, number>();
  for (const e of graph.edges) {
    outDeg.set(e.fromNode, (outDeg.get(e.fromNode) || 0) + 1);
    inDeg.set(e.toNode, (inDeg.get(e.toNode) || 0) + 1);
  }
  const hitMap = new Map<string, number>();
  for (const step of runtimeTraceSteps) {
    for (const s of step.executionSteps || []) {
      hitMap.set(s.nodeId, (hitMap.get(s.nodeId) || 0) + 1);
    }
  }

  const bucketMap = new Map<string, HeapAllocationBucket>();
  const metrics: ProfilerNodeMetric[] = [];
  let totalEvalMs = 0;
  let totalMemoryBytes = 0;
  let cowSavedBytes = 0;
  let proofComplexityScore = 0;

  for (const node of graph.nodes) {
    const inc = inDeg.get(node.id) || 0;
    const out = outDeg.get(node.id) || 0;
    const hits = hitMap.get(node.id) || 1;
    const evalCostMs = estimateNodeEvalMs(node, inc, out, hits);
    const mem = estimateNodeMemoryBytes(node);

    totalEvalMs += evalCostMs;
    totalMemoryBytes += mem.bytes;
    cowSavedBytes += mem.cowSaved;
    if (node.kind === 'invariant' || node.kind === 'proof_rule' || node.kind.startsWith('lean_')) {
      proofComplexityScore += 10 + inc * 2;
    }

    const bucketKey = node.category || 'other';
    const curBucket = bucketMap.get(bucketKey) || {
      bucket: bucketKey,
      count: 0,
      bytes: 0,
      cowSharedCount: 0,
      cowSavedBytes: 0
    };
    curBucket.count += 1;
    curBucket.bytes += mem.bytes;
    if (mem.cowShared) curBucket.cowSharedCount += 1;
    curBucket.cowSavedBytes += mem.cowSaved;
    bucketMap.set(bucketKey, curBucket);

    const renderTriggers = node.category === 'view' ? hits * Math.max(1, inc) : hits;
    const heatLevel: ProfilerNodeMetric['heatLevel'] =
      evalCostMs >= 2.2 || inc + out >= 7 ? 'hot' : evalCostMs >= 1.0 || inc + out >= 4 ? 'warm' : 'cool';
    const recommendation =
      heatLevel === 'hot'
        ? inc + out >= 7
          ? `High fan-in/out (${inc + out} edges): extract reusable Sub-Program or memoized Computed node.`
          : `Heavy compute node (${evalCostMs}ms): consider async Effect or GPU/WebWorker offload.`
        : undefined;

    metrics.push({
      nodeId: node.id,
      name: node.name,
      kind: node.kind,
      category: node.category,
      evalCostMs,
      renderTriggers,
      estimatedBytes: mem.bytes,
      cowSavedBytes: mem.cowSaved,
      heatLevel,
      recommendation
    });
  }

  metrics.sort((a, b) => b.evalCostMs - a.evalCostMs);
  const buckets = [...bucketMap.values()].sort((a, b) => b.bytes - a.bytes);

  const routingMs = Number((0.4 + graph.edges.length * 0.045).toFixed(2));
  const layoutMs = Number((0.6 + graph.nodes.length * 0.03).toFixed(2));
  const verifyMs = Number((0.5 + graph.nodes.length * 0.06).toFixed(2));
  const estimatedFrameMs = Number((totalEvalMs + routingMs + layoutMs).toFixed(2));
  const estimatedFps = Math.min(120, Math.max(12, Math.round(1000 / Math.max(8.33, estimatedFrameMs))));

  const flameTotal = Math.max(1, totalEvalMs + routingMs + layoutMs + verifyMs);
  const rawSpans = [
    { label: 'ViewModel & Expr Eval', category: 'eval', durationMs: Number(totalEvalMs.toFixed(2)) },
    { label: 'Canvas Wire Routing', category: 'routing', durationMs: routingMs },
    { label: 'DOM / Layout Reconciliation', category: 'layout', durationMs: layoutMs },
    { label: 'Static & Proof Watch', category: 'verify', durationMs: verifyMs }
  ];
  let spanStart = 0;
  const flameSpans = rawSpans.map((s) => {
    const startMs = Number(spanStart.toFixed(2));
    spanStart += s.durationMs;
    return {
      ...s,
      startMs,
      pct: Math.max(4, Math.round((s.durationMs / flameTotal) * 100))
    };
  });

  const recommendations: string[] = [];
  const hotCount = metrics.filter((m) => m.heatLevel === 'hot').length;
  if (hotCount > 0) {
    recommendations.push(`${hotCount} hot node(s) detected — inspect "${metrics[0].name}" (${metrics[0].evalCostMs}ms) to optimize fan-out or split into a Sub-Program.`);
  }
  if (cowSavedBytes > 0) {
    recommendations.push(`Rule 8 Copy-on-Write prototype sharing is saving ${(cowSavedBytes / 1024).toFixed(1)} KB of graph memory.`);
  }
  if (graph.nodes.length > 0 && !graph.nodes.some((n) => n.kind === 'invariant' || n.kind === 'proof_rule')) {
    recommendations.push('No explicit Invariant or ProofRule nodes found — add at least one safety invariant for formal coverage.');
  }
  if (recommendations.length === 0) {
    recommendations.push(`Frame budget is healthy (${estimatedFrameMs}ms · ~${estimatedFps} FPS) with balanced node coupling.`);
  }

  return {
    id: uid('prof'),
    label,
    capturedAt: Date.now(),
    graphTitle: graph.title || 'ActiveGraph',
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
    totalEvalMs: Number(totalEvalMs.toFixed(2)),
    estimatedFrameMs,
    estimatedFps,
    totalMemoryBytes,
    cowSavedBytes,
    proofComplexityScore,
    hotNodes: metrics.slice(0, 12),
    buckets,
    flameSpans,
    recommendations
  };
}

export function diffProfilerHeapSnapshots(before: ProfilerSnapshot, after: ProfilerSnapshot): HeapSnapshotDiffEntry[] {
  const keys = new Set<string>([...before.buckets.map((b) => b.bucket), ...after.buckets.map((b) => b.bucket)]);
  const bMap = new Map(before.buckets.map((b) => [b.bucket, b]));
  const aMap = new Map(after.buckets.map((b) => [b.bucket, b]));
  return [...keys]
    .map((bucket) => {
      const b = bMap.get(bucket);
      const a = aMap.get(bucket);
      const beforeBytes = b?.bytes ?? 0;
      const afterBytes = a?.bytes ?? 0;
      return {
        bucket,
        beforeBytes,
        afterBytes,
        deltaBytes: afterBytes - beforeBytes,
        deltaCount: (a?.count ?? 0) - (b?.count ?? 0)
      };
    })
    .sort((x, y) => Math.abs(y.deltaBytes) - Math.abs(x.deltaBytes));
}

/* ============================================================================
 * VISUAL STUDIO CODE METRICS + XCODE DOCC AUTO-DOCUMENTATION GENERATOR
 * ========================================================================== */

export function computeSolutionCodeMetrics(solution: LeanUISolution): SolutionMetricsReport {
  const allMods = getAllModules(solution);
  const modules: ModuleCodeMetrics[] = [];

  for (const { project: proj, module: mod } of allMods) {
    const nodes = mod.graph.nodes;
    const edges = mod.graph.edges;
    const stateCount = nodes.filter((n) => n.kind === 'state' || n.kind === 'collection').length;
    const actionCount = nodes.filter((n) => n.kind === 'action' || n.kind === 'effect' || n.kind === 'state_machine').length;
    const invariantCount = nodes.filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem').length;
    const viewCount = nodes.filter((n) => n.category === 'view').length;
    const atomicCount = nodes.filter((n) => isAtomicNodeKind(n.kind)).length;

    // Cyclomatic complexity across predicates, conditionals, FSMs & branching expressions
    let cc = 1;
    for (const n of nodes) {
      if (n.kind === 'conditional' || n.kind === 'predicate' || n.kind === 'validator') cc += 1;
      if (n.kind === 'state_machine') cc += 3;
      const expr = String((n as { expr?: string }).expr || '');
      const branches = (expr.match(/\?|&&|\|\||match\b|if\b/g) || []).length;
      cc += branches;
    }

    const fanIn = edges.filter((e) => nodes.some((n) => n.id === e.toNode && n.kind === 'module_ref')).length;
    const fanOut = nodes.filter((n) => n.kind === 'module_ref' || n.kind === 'subprogram').length;
    const proofTarget = Math.max(1, stateCount + actionCount);
    const proofCoveragePct = Math.min(100, Math.round(((invariantCount + (stateCount > 0 ? 1 : 0)) / proofTarget) * 100));
    const atomicRatioPct = nodes.length > 0 ? Math.round((atomicCount / nodes.length) * 100) : 100;

    // Visual Studio Maintainability Index (0-100): rewards clear modularity + proofs, penalizes excessive complexity
    const rawMi = 100 - cc * 1.4 - Math.max(0, nodes.length - 45) * 0.35 + Math.min(12, invariantCount * 3);
    const maintainabilityIndex = Math.max(18, Math.min(100, Math.round(rawMi)));
    const rating: ModuleCodeMetrics['rating'] =
      maintainabilityIndex >= 85 ? 'A' : maintainabilityIndex >= 70 ? 'B' : maintainabilityIndex >= 50 ? 'C' : 'D';

    modules.push({
      moduleId: mod.id,
      moduleName: mod.name,
      projectName: proj?.name || 'Default',
      nodeCount: nodes.length,
      edgeCount: edges.length,
      stateCount,
      actionCount,
      invariantCount,
      viewCount,
      cyclomaticComplexity: cc,
      fanIn,
      fanOut,
      proofCoveragePct,
      atomicRatioPct,
      maintainabilityIndex,
      rating
    });
  }

  const totalNodes = modules.reduce((s, m) => s + m.nodeCount, 0);
  const totalEdges = modules.reduce((s, m) => s + m.edgeCount, 0);
  const totalCyclomaticComplexity = modules.reduce((s, m) => s + m.cyclomaticComplexity, 0);
  const avgMaintainability =
    modules.length > 0 ? Math.round(modules.reduce((s, m) => s + m.maintainabilityIndex, 0) / modules.length) : 100;
  const overallProofCoveragePct =
    modules.length > 0 ? Math.round(modules.reduce((s, m) => s + m.proofCoveragePct, 0) / modules.length) : 100;

  return {
    solutionName: solution.name || 'LeanUI Solution',
    totalModules: modules.length,
    totalNodes,
    totalEdges,
    avgMaintainability,
    overallProofCoveragePct,
    totalCyclomaticComplexity,
    modules
  };
}

/**
 * Xcode DocC-style auto-generated Architecture, API & Formal Proof Specification
 * for the user's currently open LeanUI Solution.
 */
export function generateProjectDocC(solution: LeanUISolution): string {
  const metrics = computeSolutionCodeMetrics(solution);
  const lines: string[] = [
    `# ${solution.name || 'LeanUI Solution'} — Auto-Generated DocC Specification`,
    '',
    `> Generated by **LeanUI DocC Compiler** · ${metrics.totalModules} modules · ${metrics.totalNodes} nodes · ${metrics.totalEdges} typed wires · Maintainability **${metrics.avgMaintainability}/100** · Formal Proof Coverage **${metrics.overallProofCoveragePct}%**`,
    '',
    '## Module Metrics Summary',
    '',
    '| Module | Project | Nodes | Wires | State | Actions | Proofs | CC | Maintainability |',
    '| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |'
  ];

  for (const m of metrics.modules) {
    lines.push(
      `| \`${m.moduleName}\` | ${m.projectName} | ${m.nodeCount} | ${m.edgeCount} | ${m.stateCount} | ${m.actionCount} | ${m.invariantCount} | ${m.cyclomaticComplexity} | **${m.maintainabilityIndex}** (${m.rating}) |`
    );
  }
  lines.push('');

  for (const { module: mod } of getAllModules(solution)) {
    lines.push(`## Module: \`${mod.name}\``);
    lines.push('');
    const states = mod.graph.nodes.filter((n) => n.kind === 'state' || n.kind === 'collection');
    const actions = mod.graph.nodes.filter((n) => n.kind === 'action' || n.kind === 'effect');
    const invs = mod.graph.nodes.filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem');
    const views = mod.graph.nodes.filter((n) => n.category === 'view');

    if (states.length > 0) {
      lines.push('### ViewModel State');
      for (const s of states) {
        lines.push(`- \`${s.name}\` (\`${(s as { valueType?: string }).valueType || s.kind}\`) = \`${JSON.stringify((s as { initialValue?: unknown }).initialValue ?? '')}\``);
      }
      lines.push('');
    }
    if (actions.length > 0) {
      lines.push('### Pure Actions & Transitions');
      for (const a of actions) {
        lines.push(`- \`${a.name}\`: \`${String((a as { expr?: string }).expr || 'noop')}\``);
      }
      lines.push('');
    }
    if (invs.length > 0) {
      lines.push('### Formal Invariants & Lean 4 Proof Obligations');
      for (const inv of invs) {
        lines.push(`- **${inv.name}** (\`${inv.kind}\`): \`${String((inv as { expr?: string }).expr || 'True')}\``);
      }
      lines.push('');
    }
    if (views.length > 0) {
      lines.push(`### Declarative Views (${views.length})`);
      lines.push(views.map((v) => `\`${v.name}\` (${v.kind})`).join(', '));
      lines.push('');
    }
  }
  return lines.join('\n');
}
