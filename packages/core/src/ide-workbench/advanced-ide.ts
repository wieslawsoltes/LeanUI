import { ExprEngine } from '../expr/index.js';
import { computeInitialStateMap, evaluateFullEnv } from '../graph/evaluation.js';
import { getCollectionSchemas } from '../graph/queries.js';
import { getAllModules } from '../solution/index.js';
import type { GraphNode, LeanUISolution, RuntimeStateMap, SpecGraph } from '../types.js';
import { cloneGraph, uid } from '../utils.js';
import { BUILTIN_IDE_SNIPPETS } from './organizer-and-quality.js';
import { indexSolutionSymbols } from './symbols-and-refactor.js';
import type {
  ArchitectureLayer,
  ArchitectureLayerViolation,
  DataWatchpointItem,
  DebugExceptionSettings,
  DiagnosticCrashReport,
  GraphChangeEntry,
  GraphStashRecord,
  ModuleDependencyNode,
  QuickOpenCategory,
  QuickOpenMatch,
  SolutionArchitectureReport,
  StructuralDiffReport,
  WatchExpressionItem
} from './types.js';

/* ============================================================================
 * 1. XCODE QUICK OPEN (⇧⌘O) / VISUAL STUDIO GO TO ALL (Ctrl+T) FUZZY OMNIBOX
 * ========================================================================== */

function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 10;
  if (t === q) return 100;
  if (t.startsWith(q)) return 85;
  const idx = t.indexOf(q);
  if (idx >= 0) return 70 - Math.min(20, idx);
  // Ordered subsequence match
  let qi = 0;
  let gaps = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
    else if (qi > 0) gaps++;
  }
  if (qi === q.length) return Math.max(20, 52 - gaps);
  return 0;
}

export interface QuickOpenTutorialSummary {
  id: string;
  title: string;
  shortTitle: string;
  tagline: string;
  category: string;
}

export function searchQuickOpen(
  solution: LeanUISolution,
  rawQuery: string,
  opts?: {
    category?: QuickOpenCategory;
    tutorials?: readonly QuickOpenTutorialSummary[];
    limit?: number;
  }
): QuickOpenMatch[] {
  let effectiveCat: QuickOpenCategory = opts?.category ?? 'all';
  let q = rawQuery.trim();

  // Visual Studio / Xcode quick prefix filters
  if (q.startsWith('@') || q.startsWith('s:')) {
    effectiveCat = 'symbol';
    q = q.replace(/^(@|s:)/, '').trim();
  } else if (q.startsWith('m:')) {
    effectiveCat = 'module';
    q = q.slice(2).trim();
  } else if (q.startsWith('n:')) {
    effectiveCat = 'snippet';
    q = q.slice(2).trim();
  } else if (q.startsWith('?')) {
    effectiveCat = 'tutorial';
    q = q.slice(1).trim();
  }

  const results: QuickOpenMatch[] = [];

  if (effectiveCat === 'all' || effectiveCat === 'module') {
    for (const entry of getAllModules(solution)) {
      const m = entry.module;
      const sc = Math.max(fuzzyScore(m.name, q), Math.round(fuzzyScore(entry.project.name, q) * 0.8));
      if (sc > 0) {
        results.push({
          id: `mod::${m.id}`,
          category: 'module',
          title: m.name,
          subtitle: `${entry.project.name} · ${m.graph.nodes.length} nodes / ${m.graph.edges.length} wires`,
          detail: m.description || m.graph.title || 'Solution Module',
          badge: m.id === solution.activeModuleId ? 'ACTIVE' : 'MODULE',
          score: sc + (m.id === solution.activeModuleId ? 4 : 0),
          moduleId: m.id
        });
      }
    }
  }

  if (effectiveCat === 'all' || effectiveCat === 'symbol') {
    const symbols = indexSolutionSymbols(solution);
    for (const sym of symbols) {
      const sc = Math.max(
        fuzzyScore(sym.name, q),
        Math.round(fuzzyScore(`${sym.kind} ${sym.name}`, q) * 0.85),
        Math.round(fuzzyScore(sym.moduleName, q) * 0.55)
      );
      if (sc > 0) {
        const nodeId = sym.id.split('::')[1] || '';
        results.push({
          id: `sym::${sym.id}`,
          category: 'symbol',
          title: sym.name,
          subtitle: `${sym.kind} · ${sym.moduleName}`,
          detail: sym.detail,
          badge: sym.hasProof ? `λ ${sym.kind}` : sym.kind,
          score: sc + (sym.moduleId === solution.activeModuleId ? 5 : 0),
          moduleId: sym.moduleId,
          nodeId
        });
      }
    }
  }

  if (effectiveCat === 'all' || effectiveCat === 'snippet') {
    for (const sn of BUILTIN_IDE_SNIPPETS) {
      const sc = Math.max(
        fuzzyScore(sn.title, q),
        fuzzyScore(sn.shortcut, q),
        Math.round(fuzzyScore(sn.description, q) * 0.7)
      );
      if (sc > 0) {
        results.push({
          id: `snip::${sn.id}`,
          category: 'snippet',
          title: sn.title,
          subtitle: `${sn.category} · trigger: ${sn.shortcut}`,
          detail: sn.description,
          badge: `+${sn.nodesToAdd.length}n SNIPPET`,
          score: sc,
          snippetId: sn.id
        });
      }
    }
  }

  if ((effectiveCat === 'all' || effectiveCat === 'tutorial') && opts?.tutorials) {
    for (const tut of opts.tutorials) {
      const sc = Math.max(
        fuzzyScore(tut.title, q),
        fuzzyScore(tut.shortTitle, q),
        Math.round(fuzzyScore(tut.tagline, q) * 0.65)
      );
      if (sc > 0) {
        results.push({
          id: `tut::${tut.id}`,
          category: 'tutorial',
          title: tut.title,
          subtitle: `Guided Tutorial · ${tut.category}`,
          detail: tut.tagline,
          badge: 'TUTORIAL',
          score: sc - 3,
          tutorialId: tut.id
        });
      }
    }
  }

  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return results.slice(0, opts?.limit ?? 45);
}

/* ============================================================================
 * 2. VISUAL STUDIO WATCH EXPRESSIONS, DATA WATCHPOINTS & EXCEPTION SETTINGS
 * ========================================================================== */

export const DEFAULT_DEBUG_EXCEPTION_SETTINGS: DebugExceptionSettings = {
  breakOnInvariantViolation: true,
  breakOnExprError: true,
  breakOnGuardBlocked: false,
  breakOnOutOfBounds: true
};

export function evaluateWatchExpressions(
  graph: SpecGraph,
  runtimeState: RuntimeStateMap,
  watches: readonly WatchExpressionItem[]
): WatchExpressionItem[] {
  const schemas = getCollectionSchemas(graph.nodes);
  const env = evaluateFullEnv(graph, { ...computeInitialStateMap(graph), ...runtimeState });

  return watches.map((w) => {
    const trimmed = w.expr.trim();
    if (!trimmed) return { ...w, lastValue: 'undefined', lastType: 'undefined', error: undefined, changed: false };
    try {
      const val = ExprEngine.evaluate(ExprEngine.parse(trimmed), env, schemas);
      const formatted = typeof val === 'object' ? JSON.stringify(val) : String(val);
      const changed = w.lastValue !== undefined && w.lastValue !== formatted;
      return {
        ...w,
        lastValue: formatted,
        lastType: Array.isArray(val) ? `Array(${val.length})` : typeof val,
        error: undefined,
        changed
      };
    } catch (err) {
      return {
        ...w,
        lastValue: undefined,
        lastType: 'error',
        error: err instanceof Error ? err.message : String(err),
        changed: false
      };
    }
  });
}

export function evaluateDataWatchpoints(
  graph: SpecGraph,
  prevState: RuntimeStateMap,
  nextState: RuntimeStateMap,
  watchpoints: readonly DataWatchpointItem[]
): { triggered: DataWatchpointItem[]; watchpoints: DataWatchpointItem[] } {
  const schemas = getCollectionSchemas(graph.nodes);
  const env = evaluateFullEnv(graph, { ...computeInitialStateMap(graph), ...nextState });
  const triggered: DataWatchpointItem[] = [];

  const updated = watchpoints.map((wp) => {
    if (!wp.enabled) return { ...wp };
    const before = JSON.stringify(prevState[wp.stateName]);
    const after = JSON.stringify(nextState[wp.stateName]);
    if (before === after) {
      return { ...wp, lastValue: after };
    }
    let condOk = true;
    if (wp.condition && wp.condition.trim()) {
      try {
        condOk = Boolean(ExprEngine.evaluate(ExprEngine.parse(wp.condition.trim()), env, schemas));
      } catch {
        condOk = false;
      }
    }
    if (condOk) {
      const nextWp: DataWatchpointItem = { ...wp, hitCount: wp.hitCount + 1, lastValue: after };
      triggered.push(nextWp);
      return nextWp;
    }
    return { ...wp, lastValue: after };
  });

  return { triggered, watchpoints: updated };
}

/* ============================================================================
 * 3. VISUAL STUDIO SOLUTION ARCHITECTURE (.DGML) + XCODE CRASH/PROOF TRIAGE
 * ========================================================================== */

function inferArchitectureLayer(moduleName: string, graph: SpecGraph): ArchitectureLayer {
  const n = moduleName.toLowerCase();
  if (n.includes('core') || n.includes('shared') || n.includes('token') || n.includes('session')) return 'Shared';
  if (n.includes('domain') || n.includes('data') || n.includes('db') || n.includes('firebase') || n.includes('access')) return 'Infra';
  const hasViews = graph.nodes.some((nd) => nd.category === 'view');
  const hasDomain = graph.nodes.some((nd) => nd.kind === 'domain_entity' || nd.kind === 'service_contract' || nd.kind === 'lean_theorem');
  if (hasDomain && !hasViews) return 'Domain';
  if (hasViews) return 'UI';
  return 'ViewModel';
}

function xmlEsc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildSolutionDependencyArchitecture(solution: LeanUISolution): SolutionArchitectureReport {
  const entries = getAllModules(solution);
  const byId = new Map(entries.map((e) => [e.module.id, e]));
  const edges: SolutionArchitectureReport['edges'] = [];
  const edgeKeys = new Set<string>();
  const addEdge = (fromId: string, toId: string, kind: 'import' | 'project_ref' | 'shared_symbol') => {
    if (!fromId || !toId || fromId === toId || !byId.has(fromId) || !byId.has(toId)) return;
    const key = `${fromId}->${toId}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ fromId, toId, kind });
  };

  // Discover project dependencies & cross-module imports / references
  const projectPrimaryModule = new Map<string, string>();
  for (const proj of solution.projects) {
    if (proj.modules[0]) projectPrimaryModule.set(proj.id, proj.modules[0].id);
  }

  for (const entry of entries) {
    const mod = entry.module;
    // Project-level references
    const projDeps = (entry.project as { references?: string[]; dependencies?: string[] }).references ||
      (entry.project as { dependencies?: string[] }).dependencies || [];
    for (const refProjId of projDeps) {
      const targetModId = projectPrimaryModule.get(refProjId);
      if (targetModId) addEdge(mod.id, targetModId, 'project_ref');
    }
    // Module-level explicit imports or screen navigation targets
    const modImports = (mod as { imports?: string[] }).imports || [];
    for (const imp of modImports) addEdge(mod.id, imp, 'import');
    for (const nd of mod.graph.nodes) {
      const targetMod = (nd as { targetModuleId?: string; screenModuleId?: string }).targetModuleId ||
        (nd as { screenModuleId?: string }).screenModuleId;
      if (targetMod) addEdge(mod.id, targetMod, 'import');
    }
    // Implicit shared-symbol dependency when a UI module references another module's state/service name
    if (entries.length > 1) {
      const coreMod = entries.find((e) => e.module.id !== mod.id && (e.module.name.toLowerCase().includes('session') || e.module.name.toLowerCase().includes('core')));
      if (coreMod && mod.graph.nodes.some((nd) => nd.kind === 'service_contract' || nd.kind === 'datasource')) {
        addEdge(mod.id, coreMod.module.id, 'shared_symbol');
      }
    }
  }

  // If solution has multiple projects/modules with zero explicit links yet, infer clean project->core spine for visualization
  if (edges.length === 0 && entries.length >= 2) {
    const rootId = entries[0].module.id;
    for (let i = 1; i < Math.min(entries.length, 6); i++) {
      addEdge(entries[i].module.id, rootId, 'project_ref');
    }
  }

  const caMap = new Map<string, number>();
  const ceMap = new Map<string, number>();
  const depsByFrom = new Map<string, string[]>();
  for (const e of edges) {
    ceMap.set(e.fromId, (ceMap.get(e.fromId) || 0) + 1);
    caMap.set(e.toId, (caMap.get(e.toId) || 0) + 1);
    const list = depsByFrom.get(e.fromId) || [];
    list.push(e.toId);
    depsByFrom.set(e.fromId, list);
  }

  const modules: ModuleDependencyNode[] = entries.map((e) => {
    const ca = caMap.get(e.module.id) || 0;
    const ce = ceMap.get(e.module.id) || 0;
    const instability = ca + ce === 0 ? 0 : Number((ce / (ca + ce)).toFixed(2));
    return {
      moduleId: e.module.id,
      moduleName: e.module.name,
      projectName: e.project.name,
      layer: inferArchitectureLayer(e.module.name, e.module.graph),
      nodeCount: e.module.graph.nodes.length,
      afferentCa: ca,
      efferentCe: ce,
      instability,
      dependsOn: depsByFrom.get(e.module.id) || []
    };
  });

  // Detect module-level dependency cycles
  const cycles: string[][] = [];
  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];
  const dfs = (u: string) => {
    visited.add(u);
    stack.add(u);
    path.push(u);
    for (const v of depsByFrom.get(u) || []) {
      if (!visited.has(v)) dfs(v);
      else if (stack.has(v) && cycles.length < 6) {
        const idx = path.indexOf(v);
        if (idx >= 0) {
          cycles.push([...path.slice(idx), v].map((id) => byId.get(id)?.module.name || id));
        }
      }
    }
    stack.delete(u);
    path.pop();
  };
  for (const m of modules) {
    if (!visited.has(m.moduleId)) dfs(m.moduleId);
  }

  // Layer Validation Rules (Visual Studio Architecture Validation)
  const modById = new Map(modules.map((m) => [m.moduleId, m]));
  const violations: ArchitectureLayerViolation[] = [];
  for (const cyc of cycles) {
    violations.push({
      id: uid('archv'),
      fromModule: cyc[0],
      toModule: cyc[cyc.length - 1],
      rule: 'ARCH001: Acyclic Dependencies Principle',
      severity: 'error',
      detail: `Circular module dependency cycle detected: ${cyc.join(' → ')}`
    });
  }
  for (const e of edges) {
    const from = modById.get(e.fromId);
    const to = modById.get(e.toId);
    if (!from || !to) continue;
    if ((from.layer === 'Domain' || from.layer === 'Shared') && to.layer === 'UI') {
      violations.push({
        id: uid('archv'),
        fromModule: from.moduleName,
        toModule: to.moduleName,
        rule: 'ARCH002: Clean Architecture Layer Boundary',
        severity: 'warning',
        detail: `${from.layer} module '${from.moduleName}' should not depend on UI module '${to.moduleName}'.`
      });
    }
  }

  const avgInstability =
    modules.length > 0
      ? Number((modules.reduce((s, m) => s + m.instability, 0) / modules.length).toFixed(2))
      : 0;

  // Generate Visual Studio .dgml XML
  const dgmlNodes = modules
    .map(
      (m) =>
        `    <Node Id="${xmlEsc(m.moduleId)}" Label="${xmlEsc(m.moduleName)}" Category="${xmlEsc(m.layer)}" Instability="${m.instability}" Nodes="${m.nodeCount}" />`
    )
    .join('\n');
  const dgmlLinks = edges
    .map((e) => `    <Link Source="${xmlEsc(e.fromId)}" Target="${xmlEsc(e.toId)}" Label="${xmlEsc(e.kind)}" />`)
    .join('\n');
  const dgmlXml = `<?xml version="1.0" encoding="utf-8"?>\n<DirectedGraph Title="${xmlEsc(solution.name || 'LeanUI Solution')}" xmlns="http://schemas.microsoft.com/vs/2009/dgml">\n  <Nodes>\n${dgmlNodes}\n  </Nodes>\n  <Links>\n${dgmlLinks}\n  </Links>\n</DirectedGraph>`;

  const mmdLines = [
    'flowchart LR',
    ...modules.map((m) => `  ${m.moduleId.replace(/[^a-zA-Z0-9_]/g, '_')}["${m.moduleName} (${m.layer} · I=${m.instability})"]`),
    ...edges.map(
      (e) =>
        `  ${e.fromId.replace(/[^a-zA-Z0-9_]/g, '_')} -->|${e.kind}| ${e.toId.replace(/[^a-zA-Z0-9_]/g, '_')}`
    )
  ];

  return {
    solutionName: solution.name || 'LeanUI Solution',
    modules,
    edges,
    cycles,
    violations,
    avgInstability,
    dgmlXml,
    mermaidDiagram: mmdLines.join('\n')
  };
}

export function collectDiagnosticReports(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  activeRuntimeState: RuntimeStateMap = {}
): DiagnosticCrashReport[] {
  const reports: DiagnosticCrashReport[] = [];
  const entries = getAllModules(solution);
  const targets = entries.length > 0
    ? entries.map((e) => e.module)
    : [{ id: 'active', name: activeGraph.title || 'ActiveModule', graph: activeGraph }];

  for (const mod of targets) {
    const g = mod.graph;
    const isActive = mod.id === solution.activeModuleId;
    const stateSnap = { ...computeInitialStateMap(g), ...(isActive ? activeRuntimeState : {}) };
    const schemas = getCollectionSchemas(g.nodes);
    const env = evaluateFullEnv(g, stateSnap);

    for (const node of g.nodes) {
      const expr = String((node as { expr?: string }).expr || '').trim();
      const leanCode = String((node as { leanCode?: string }).leanCode || '').trim();

      if (node.kind === 'invariant' && expr) {
        try {
          const holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(expr), env, schemas));
          if (!holds) {
            reports.push({
              id: uid('diag'),
              timestamp: Date.now(),
              severity: 'invariant_violation',
              title: `Invariant '${node.name}' violated`,
              moduleId: mod.id,
              moduleName: mod.name,
              nodeId: node.id,
              nodeName: node.name,
              formula: expr,
              stateSnapshot: { ...stateSnap },
              frames: [`#0 ${mod.name}.Invariant.${node.name} (${expr})`, `#1 ViewModel.evaluateFullEnv()`, `#2 Runtime.stepTransition()`],
              suggestion: `Clamp state mutations in actions targeting '${node.name}' or tighten precondition guard.`
            });
          }
        } catch (err) {
          reports.push({
            id: uid('diag'),
            timestamp: Date.now(),
            severity: 'runtime_error',
            title: `Expression error in '${node.name}'`,
            moduleId: mod.id,
            moduleName: mod.name,
            nodeId: node.id,
            nodeName: node.name,
            formula: expr,
            stateSnapshot: { ...stateSnap },
            frames: [`#0 ExprEngine.evaluate("${expr}")`, `#1 ${mod.name}.${node.name}`],
            suggestion: `Fix syntax or undefined variable: ${err instanceof Error ? err.message : String(err)}`
          });
        }
      } else if ((node.kind === 'lean_theorem' || node.kind === 'proof_rule') && leanCode.includes('sorry')) {
        reports.push({
          id: uid('diag'),
          timestamp: Date.now(),
          severity: 'proof_failure',
          title: `Unfinished Lean 4 proof ('sorry') in '${node.name}'`,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          formula: leanCode.slice(0, 80),
          stateSnapshot: { ...stateSnap },
          frames: [`#0 Lean4.Kernel.checkTheorem(${node.name})`, `#1 ${mod.name}.ProofObligations`],
          suggestion: `Replace 'sorry' with 'omega', 'simp', or 'decide' tactic to close the proof cleanly.`
        });
      }
    }
  }

  return reports;
}

/* ============================================================================
 * 4. XCODE CODE REVIEW / VISUAL STUDIO GIT CHANGES (STRUCTURAL DIFF & STASH)
 * ========================================================================== */

function summarizeNodeProps(n: GraphNode): string {
  const parts: string[] = [`kind=${n.kind}`, `name=${n.name}`];
  const anyNode = n as unknown as Record<string, unknown>;
  for (const key of ['expr', 'initValue', 'leanType', 'staticText', 'label', 'leanCode']) {
    if (anyNode[key] !== undefined && anyNode[key] !== '') {
      parts.push(`${key}=${JSON.stringify(anyNode[key])}`);
    }
  }
  return parts.join(' · ');
}

export function computeStructuralGraphDiff(baseGraph: SpecGraph, currentGraph: SpecGraph): StructuralDiffReport {
  const baseById = new Map(baseGraph.nodes.map((n) => [n.id, n]));
  const currById = new Map(currentGraph.nodes.map((n) => [n.id, n]));
  const entries: GraphChangeEntry[] = [];
  let addedCount = 0;
  let modifiedCount = 0;
  let removedCount = 0;
  let wireDeltaCount = 0;

  for (const curr of currentGraph.nodes) {
    const prev = baseById.get(curr.id);
    if (!prev) {
      addedCount++;
      entries.push({
        id: `add::${curr.id}`,
        kind: 'added',
        targetId: curr.id,
        targetName: curr.name,
        nodeKind: curr.kind,
        detail: `Added ${curr.kind} node '${curr.name}'`,
        afterSummary: summarizeNodeProps(curr)
      });
    } else {
      const bSum = summarizeNodeProps(prev);
      const cSum = summarizeNodeProps(curr);
      if (bSum !== cSum) {
        modifiedCount++;
        entries.push({
          id: `mod::${curr.id}`,
          kind: 'modified',
          targetId: curr.id,
          targetName: curr.name,
          nodeKind: curr.kind,
          detail: `Modified '${curr.name}' properties/expressions`,
          beforeSummary: bSum,
          afterSummary: cSum
        });
      }
    }
  }

  for (const prev of baseGraph.nodes) {
    if (!currById.has(prev.id)) {
      removedCount++;
      entries.push({
        id: `rem::${prev.id}`,
        kind: 'removed',
        targetId: prev.id,
        targetName: prev.name,
        nodeKind: prev.kind,
        detail: `Removed ${prev.kind} node '${prev.name}'`,
        beforeSummary: summarizeNodeProps(prev)
      });
    }
  }

  const edgeSig = (e: { fromNode: string; fromPort: string; toNode: string; toPort: string }) =>
    `${e.fromNode}.${e.fromPort}->${e.toNode}.${e.toPort}`;
  const baseEdges = new Set(baseGraph.edges.map(edgeSig));
  const currEdges = new Set(currentGraph.edges.map(edgeSig));

  for (const e of currentGraph.edges) {
    const sig = edgeSig(e);
    if (!baseEdges.has(sig)) {
      wireDeltaCount++;
      const src = currById.get(e.fromNode)?.name || e.fromNode;
      const dst = currById.get(e.toNode)?.name || e.toNode;
      entries.push({
        id: `wadd::${e.id}`,
        kind: 'wire_added',
        targetId: e.fromNode,
        targetName: `${src} → ${dst}`,
        detail: `Connected ${src}.${e.fromPort} → ${dst}.${e.toPort}`
      });
    }
  }
  for (const e of baseGraph.edges) {
    const sig = edgeSig(e);
    if (!currEdges.has(sig)) {
      wireDeltaCount++;
      const src = baseById.get(e.fromNode)?.name || e.fromNode;
      const dst = baseById.get(e.toNode)?.name || e.toNode;
      entries.push({
        id: `wrem::${e.id}`,
        kind: 'wire_removed',
        targetId: e.fromNode,
        targetName: `${src} → ${dst}`,
        detail: `Disconnected ${src}.${e.fromPort} → ${dst}.${e.toPort}`
      });
    }
  }

  const modTitle = currentGraph.title || baseGraph.title || 'Graph';
  const summaryParts = [
    addedCount > 0 ? `+${addedCount} node(s)` : '',
    modifiedCount > 0 ? `~${modifiedCount} updated` : '',
    removedCount > 0 ? `-${removedCount} removed` : '',
    wireDeltaCount > 0 ? `${wireDeltaCount} wire change(s)` : ''
  ].filter(Boolean);

  const suggestedCommitMessage =
    summaryParts.length > 0
      ? `feat(${modTitle.replace(/\s+/g, '')}): ${summaryParts.join(', ')}`
      : `chore(${modTitle.replace(/\s+/g, '')}): clean working tree (0 structural changes)`;

  return {
    baseTitle: baseGraph.title || 'Baseline',
    addedCount,
    modifiedCount,
    removedCount,
    wireDeltaCount,
    entries,
    suggestedCommitMessage
  };
}

export function revertNodeChange(baseGraph: SpecGraph, currentGraph: SpecGraph, nodeId: string): SpecGraph {
  const next = cloneGraph(currentGraph);
  const baseNode = baseGraph.nodes.find((n) => n.id === nodeId);
  const currIdx = next.nodes.findIndex((n) => n.id === nodeId);

  if (baseNode && currIdx >= 0) {
    // Revert modified node back to baseline
    next.nodes[currIdx] = cloneGraph(baseNode);
  } else if (!baseNode && currIdx >= 0) {
    // Revert added node by removing it & its incident edges
    next.nodes.splice(currIdx, 1);
    next.edges = next.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  } else if (baseNode && currIdx < 0) {
    // Restore removed node & any baseline edges whose other endpoint still exists
    next.nodes.push(cloneGraph(baseNode));
    const liveIds = new Set(next.nodes.map((n) => n.id));
    for (const e of baseGraph.edges) {
      if ((e.fromNode === nodeId || e.toNode === nodeId) && liveIds.has(e.fromNode) && liveIds.has(e.toNode)) {
        if (!next.edges.some((x) => x.id === e.id)) {
          next.edges.push(cloneGraph(e));
        }
      }
    }
  }
  return next;
}

export function createGraphStashRecord(opts: {
  name: string;
  moduleId: string;
  moduleName: string;
  graph: SpecGraph;
}): GraphStashRecord {
  return {
    id: uid('stash'),
    name: opts.name.trim() || `WIP on ${opts.moduleName}`,
    createdAt: Date.now(),
    moduleId: opts.moduleId,
    moduleName: opts.moduleName,
    nodeCount: opts.graph.nodes.length,
    edgeCount: opts.graph.edges.length,
    graph: cloneGraph(opts.graph)
  };
}
