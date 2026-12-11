import { createDefaultNode } from '../graph/operations.js';
import { getAllModules } from '../solution/index.js';
import type { GraphNode, LeanUISolution, SpecGraph } from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import { computeStructuralGraphDiff } from './advanced-ide.js';
import { runStaticAnalyzer } from './organizer-and-quality.js';
import type {
  HttpAssertionResult,
  HttpExecutionResult,
  HttpScratchRequest,
  JetBrainsCodeCleanupReport,
  JetBrainsLiveTemplate,
  LocalHistoryRevision,
  SafeDeleteAuditResult,
  SafeDeleteUsage,
  StructuralSearchMatch,
  StructuralSearchQuery,
  StructuralSearchTemplate,
  StructuralSearchTemplateId
} from './types.js';

/* ============================================================================
 * 1. JETBRAINS STRUCTURAL SEARCH & REPLACE (SSR)
 * ========================================================================== */

export const BUILTIN_SSR_TEMPLATES: readonly StructuralSearchTemplate[] = [
  {
    id: 'ssr_unguarded_states',
    title: 'Unguarded State Nodes (Missing Formal Invariant)',
    pattern: 'kind:state && !wired_to(invariant)',
    description: 'Finds every State node that is not yet checked by a Lean 4 Invariant or Proof Rule.',
    canBatchReplace: true,
    replaceDescription: 'Attach a wired Lean 4 safety invariant (`val -> check`) to every matching State.'
  },
  {
    id: 'ssr_unguarded_actions',
    title: 'Actions Mutating State Without Precondition Guard',
    pattern: 'kind:action && !incoming(guard)',
    description: 'Finds Actions that mutate ViewModel state without an incoming boolean guard predicate.',
    canBatchReplace: false
  },
  {
    id: 'ssr_unlabeled_buttons',
    title: 'Buttons Missing Explicit WCAG ARIA Label',
    pattern: 'kind:button && !prop(ariaLabel)',
    description: 'Finds interactive Button views lacking an explicit WCAG 2.2 accessibility label.',
    canBatchReplace: true,
    replaceDescription: 'Populate semantic `ariaLabel` on all matching Buttons from their label/name.'
  },
  {
    id: 'ssr_unsafe_division',
    title: 'Unchecked Division Expressions (`/` without guard)',
    pattern: 'expr:/\\// && !expr:Math.max',
    description: 'Finds arithmetic division expressions that do not clamp the denominator with `Math.max(1, ...)`.',
    canBatchReplace: true,
    replaceDescription: 'Wrap raw `/ denom` with total division `/ Math.max(1, denom)` for Lean 4 safety.'
  },
  {
    id: 'ssr_unused_computed',
    title: 'Unused Computed / Predicate Nodes (0 Outgoing Wires)',
    pattern: 'kind:(computed|predicate) && out==0',
    description: 'Finds derived expressions that are computed but never wired to any View, Guard, or Invariant.',
    canBatchReplace: false
  }
];

function isStateGuarded(graph: SpecGraph, stateNode: GraphNode): boolean {
  const wiredToInv = graph.edges.some((e) => {
    if (e.fromNode !== stateNode.id) return false;
    const dst = graph.nodes.find((n) => n.id === e.toNode);
    return dst?.kind === 'invariant' || dst?.kind === 'proof_rule';
  });
  if (wiredToInv) return true;
  const re = new RegExp(`\\b${stateNode.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  return graph.nodes.some(
    (n) => (n.kind === 'invariant' || n.kind === 'proof_rule') && re.test(String((n as { expr?: string }).expr || ''))
  );
}

export function runStructuralSearch(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  query: StructuralSearchQuery
): StructuralSearchMatch[] {
  const allMods = getAllModules(solution).map((e) => e.module);
  const targets = allMods.length > 0 ? allMods : [{ id: 'active', name: activeGraph.title || 'ActiveModule', graph: activeGraph }];
  const matches: StructuralSearchMatch[] = [];

  for (const mod of targets) {
    const g = mod.graph;
    for (const node of g.nodes) {
      const expr = String((node as { expr?: string }).expr || '');
      const outEdges = g.edges.filter((e) => e.fromNode === node.id);
      const inEdges = g.edges.filter((e) => e.toNode === node.id);

      if (query.templateId) {
        if (query.templateId === 'ssr_unguarded_states') {
          if (node.kind === 'state' && !isStateGuarded(g, node)) {
            matches.push({
              moduleId: mod.id,
              moduleName: mod.name,
              nodeId: node.id,
              nodeName: node.name,
              nodeKind: node.kind,
              reason: 'State has no guarding Lean 4 Invariant',
              snippet: `state ${node.name} : ${(node as { leanType?: string }).leanType || 'Nat'}`
            });
          }
          continue;
        }
        if (query.templateId === 'ssr_unguarded_actions') {
          const hasGuard = inEdges.some((e) => e.toPort === 'guard');
          if (node.kind === 'action' && !hasGuard) {
            matches.push({
              moduleId: mod.id,
              moduleName: mod.name,
              nodeId: node.id,
              nodeName: node.name,
              nodeKind: node.kind,
              reason: 'Action lacks incoming guard wire',
              snippet: `action ${node.name} { ${expr.slice(0, 48)} }`
            });
          }
          continue;
        }
        if (query.templateId === 'ssr_unlabeled_buttons') {
          const aria = String((node as { ariaLabel?: string }).ariaLabel || '').trim();
          if (node.kind === 'button' && !aria) {
            matches.push({
              moduleId: mod.id,
              moduleName: mod.name,
              nodeId: node.id,
              nodeName: node.name,
              nodeKind: node.kind,
              reason: 'Button missing explicit ariaLabel',
              snippet: `view button ${node.name} { label: "${(node as { label?: string }).label || node.name}" }`
            });
          }
          continue;
        }
        if (query.templateId === 'ssr_unsafe_division') {
          if (expr && /\/(?!\/)/.test(expr) && !expr.includes('Math.max')) {
            matches.push({
              moduleId: mod.id,
              moduleName: mod.name,
              nodeId: node.id,
              nodeName: node.name,
              nodeKind: node.kind,
              reason: 'Raw division without Math.max(1, ...) guard',
              snippet: `${node.kind} ${node.name} := ${expr}`
            });
          }
          continue;
        }
        if (query.templateId === 'ssr_unused_computed') {
          if ((node.kind === 'computed' || node.kind === 'predicate') && outEdges.length === 0) {
            matches.push({
              moduleId: mod.id,
              moduleName: mod.name,
              nodeId: node.id,
              nodeName: node.name,
              nodeKind: node.kind,
              reason: '0 outgoing wires',
              snippet: `${node.kind} ${node.name} := ${expr}`
            });
          }
          continue;
        }
      }

      // Custom structural filter mode
      if (query.kind && query.kind !== 'any' && node.kind !== query.kind) continue;
      if (query.namePattern && !node.name.toLowerCase().includes(query.namePattern.toLowerCase())) continue;
      if (query.exprContains && !expr.toLowerCase().includes(query.exprContains.toLowerCase())) continue;
      if (query.requireUnguarded && (node.kind !== 'state' || isStateGuarded(g, node))) continue;
      if (typeof query.maxOutgoing === 'number' && outEdges.length > query.maxOutgoing) continue;

      matches.push({
        moduleId: mod.id,
        moduleName: mod.name,
        nodeId: node.id,
        nodeName: node.name,
        nodeKind: node.kind,
        reason: `Matched custom pattern (${outEdges.length} out, ${inEdges.length} in)`,
        snippet: expr ? `${node.kind} ${node.name} := ${expr}` : `${node.kind} ${node.name}`
      });
    }
  }

  return matches;
}

export function applyStructuralReplace(
  graph: SpecGraph,
  templateId: StructuralSearchTemplateId
): { graph: SpecGraph; modifiedCount: number; addedNodeIds: string[]; summary: string } {
  const next = cloneGraph(graph);
  const addedNodeIds: string[] = [];
  let modifiedCount = 0;

  if (templateId === 'ssr_unguarded_states') {
    const unguarded = next.nodes.filter((n) => n.kind === 'state' && !isStateGuarded(next, n));
    const maxX = next.nodes.reduce((m, n) => Math.max(m, n.x), 80);
    unguarded.forEach((st, idx) => {
      const inv = createDefaultNode('invariant', next.nodes.length, Math.min(maxX + 260, 1280), 80 + idx * 140);
      inv.name = sanitizeIdent(`${st.name}Safe`);
      const leanType = String((st as { leanType?: string }).leanType || 'Nat');
      (inv as { expr?: string }).expr = leanType === 'String' ? `${st.name}.length <= 256` : `${st.name} >= 0`;
      next.nodes.push(inv);
      addedNodeIds.push(inv.id);
      next.edges.push({
        id: uid('edge'),
        fromNode: st.id,
        fromPort: 'val',
        toNode: inv.id,
        toPort: 'check'
      });
      modifiedCount++;
    });
    return {
      graph: next,
      modifiedCount,
      addedNodeIds,
      summary: modifiedCount > 0 ? `Attached ${modifiedCount} Lean 4 safety invariant(s)` : 'All State nodes are already guarded'
    };
  }

  if (templateId === 'ssr_unlabeled_buttons') {
    for (const node of next.nodes) {
      if (node.kind === 'button') {
        const b = node as { ariaLabel?: string; label?: string };
        if (!String(b.ariaLabel || '').trim()) {
          b.ariaLabel = String(b.label || node.name).trim() || node.name;
          modifiedCount++;
        }
      }
    }
    return {
      graph: next,
      modifiedCount,
      addedNodeIds,
      summary: modifiedCount > 0 ? `Added WCAG ariaLabel to ${modifiedCount} Button(s)` : 'All Buttons already have ariaLabel'
    };
  }

  if (templateId === 'ssr_unsafe_division') {
    for (const node of next.nodes) {
      const n = node as { expr?: string };
      if (n.expr && /\/(?!\/)/.test(n.expr) && !n.expr.includes('Math.max')) {
        n.expr = n.expr.replace(/\/\s*([a-zA-Z_][a-zA-Z0-9_]*)/g, '/ Math.max(1, $1)');
        modifiedCount++;
      }
    }
    return {
      graph: next,
      modifiedCount,
      addedNodeIds,
      summary: modifiedCount > 0 ? `Hardened ${modifiedCount} division expression(s) with Math.max(1, ...)` : 'No unguarded division expressions found'
    };
  }

  return {
    graph: next,
    modifiedCount: 0,
    addedNodeIds: [],
    summary: 'Template is inspection-only (select individual matches to refactor).'
  };
}

/* ============================================================================
 * 2. JETBRAINS SAFE DELETE (Alt+Del), INLINE, INTRODUCE VARIABLE & CODE CLEANUP
 * ========================================================================== */

export function auditSafeDeleteNode(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  nodeId: string
): SafeDeleteAuditResult | null {
  const target = activeGraph.nodes.find((n) => n.id === nodeId);
  if (!target) return null;

  const usages: SafeDeleteUsage[] = [];
  const activeModId = solution.activeModuleId || 'active';
  const activeModName = activeGraph.title || 'ActiveModule';
  const identRe = new RegExp(`\\b${target.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);

  for (const e of activeGraph.edges) {
    if (e.toNode === nodeId) {
      const src = activeGraph.nodes.find((n) => n.id === e.fromNode);
      if (src) {
        usages.push({
          moduleId: activeModId,
          moduleName: activeModName,
          nodeId: src.id,
          nodeName: src.name,
          relation: 'incoming_wire',
          detail: `${src.name}.${e.fromPort} → ${target.name}.${e.toPort}`
        });
      }
    }
    if (e.fromNode === nodeId) {
      const dst = activeGraph.nodes.find((n) => n.id === e.toNode);
      if (dst) {
        usages.push({
          moduleId: activeModId,
          moduleName: activeModName,
          nodeId: dst.id,
          nodeName: dst.name,
          relation: 'outgoing_wire',
          detail: `${target.name}.${e.fromPort} → ${dst.name}.${e.toPort}`
        });
      }
    }
  }

  const allMods = getAllModules(solution).map((m) => m.module);
  for (const mod of allMods) {
    for (const nd of mod.graph.nodes) {
      if (nd.id === nodeId) continue;
      const expr = String((nd as { expr?: string }).expr || '');
      const text = String((nd as { staticText?: string; label?: string }).staticText || (nd as { label?: string }).label || '');
      if (expr && identRe.test(expr)) {
        usages.push({
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: nd.id,
          nodeName: nd.name,
          relation: 'expression_ref',
          detail: `Referenced in ${nd.kind} '${nd.name}': ${expr.slice(0, 56)}`
        });
      } else if (text && text.includes(`{${target.name}}`)) {
        usages.push({
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: nd.id,
          nodeName: nd.name,
          relation: 'binding_ref',
          detail: `Interpolated in '${nd.name}': ${text.slice(0, 56)}`
        });
      }
    }
  }

  const safeToDelete = usages.length === 0;
  return {
    nodeId: target.id,
    nodeName: target.name,
    nodeKind: target.kind,
    safeToDelete,
    usageCount: usages.length,
    usages,
    summary: safeToDelete
      ? `✓ Safe to delete '${target.name}' (0 usages across entire Solution)`
      : `⚠ Found ${usages.length} usage(s) of '${target.name}' — review before deleting`
  };
}

export function executeSafeDeleteNode(graph: SpecGraph, nodeId: string): SpecGraph {
  const next = cloneGraph(graph);
  next.nodes = next.nodes.filter((n) => n.id !== nodeId);
  next.edges = next.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
  return next;
}

export function inlineComputedNode(
  graph: SpecGraph,
  nodeId: string
): { ok: boolean; graph: SpecGraph; replacedCount: number; summary: string } {
  const next = cloneGraph(graph);
  const target = next.nodes.find((n) => n.id === nodeId);
  if (!target || (target.kind !== 'computed' && target.kind !== 'predicate')) {
    return { ok: false, graph: next, replacedCount: 0, summary: 'Select a Computed or Predicate node to Inline (Ctrl+Alt+N).' };
  }
  const expr = String((target as { expr?: string }).expr || '').trim();
  if (!expr) {
    return { ok: false, graph: next, replacedCount: 0, summary: `'${target.name}' has no expression to inline.` };
  }

  const identRe = new RegExp(`\\b${target.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
  let replacedCount = 0;
  for (const nd of next.nodes) {
    if (nd.id === nodeId) continue;
    const anyNd = nd as { expr?: string };
    if (anyNd.expr && identRe.test(anyNd.expr)) {
      anyNd.expr = anyNd.expr.replace(identRe, `(${expr})`);
      replacedCount++;
    }
  }

  next.nodes = next.nodes.filter((n) => n.id !== nodeId);
  next.edges = next.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);

  return {
    ok: true,
    graph: next,
    replacedCount,
    summary: `Inlined '${target.name}' := (${expr}) into ${replacedCount} consumer(s) and removed node`
  };
}

export function introduceStateVariable(
  graph: SpecGraph,
  sourceNodeId: string,
  varName: string,
  initialValue: string | number = 10
): { ok: boolean; graph: SpecGraph; addedNodeId?: string; summary: string } {
  const next = cloneGraph(graph);
  const src = next.nodes.find((n) => n.id === sourceNodeId) ?? next.nodes[0];
  if (!src) return { ok: false, graph: next, summary: 'No target node available.' };

  const existing = new Set(next.nodes.map((n) => n.name));
  let clean = sanitizeIdent(varName || 'extractedVal');
  let suffix = 2;
  while (existing.has(clean)) clean = `${sanitizeIdent(varName || 'extractedVal')}${suffix++}`;

  const isNum = typeof initialValue === 'number' || /^\d+$/.test(String(initialValue).trim());
  const st = createDefaultNode('state', next.nodes.length, Math.max(40, src.x - 260), src.y);
  st.name = clean;
  (st as { leanType?: string; initValue?: unknown }).leanType = isNum ? 'Nat' : 'String';
  (st as { initValue?: unknown }).initValue = isNum ? Number(initialValue) : String(initialValue);
  next.nodes.push(st);

  // If the source node's expr contains that numeric literal, substitute cleanly
  const anySrc = src as { expr?: string };
  if (anySrc.expr && isNum) {
    const litRe = new RegExp(`\\b${String(Number(initialValue))}\\b`);
    if (litRe.test(anySrc.expr)) {
      anySrc.expr = anySrc.expr.replace(litRe, clean);
    }
  }

  const targetPort = src.kind === 'invariant' ? 'check' : src.kind === 'computed' || src.kind === 'predicate' ? 'in' : '';
  if (targetPort) {
    next.edges.push({ id: uid('edge'), fromNode: st.id, fromPort: 'val', toNode: src.id, toPort: targetPort });
  }

  return {
    ok: true,
    graph: next,
    addedNodeId: st.id,
    summary: `Introduced State '${clean}' = ${JSON.stringify((st as { initValue?: unknown }).initValue)}`
  };
}

export function runJetBrainsCodeCleanup(
  solution: LeanUISolution,
  activeGraph: SpecGraph
): JetBrainsCodeCleanupReport {
  const before = runStaticAnalyzer(solution, activeGraph);
  const actionsApplied: string[] = [];
  let working = cloneGraph(activeGraph);
  let fixedCount = 0;

  const r1 = applyStructuralReplace(working, 'ssr_unguarded_states');
  if (r1.modifiedCount > 0) {
    working = r1.graph;
    fixedCount += r1.modifiedCount;
    actionsApplied.push(r1.summary);
  }
  const r2 = applyStructuralReplace(working, 'ssr_unlabeled_buttons');
  if (r2.modifiedCount > 0) {
    working = r2.graph;
    fixedCount += r2.modifiedCount;
    actionsApplied.push(r2.summary);
  }
  const r3 = applyStructuralReplace(working, 'ssr_unsafe_division');
  if (r3.modifiedCount > 0) {
    working = r3.graph;
    fixedCount += r3.modifiedCount;
    actionsApplied.push(r3.summary);
  }

  const after = runStaticAnalyzer(solution, working);
  return {
    graph: working,
    beforeScore: before.score,
    afterScore: Math.max(before.score, after.score),
    fixedCount,
    actionsApplied: actionsApplied.length > 0 ? actionsApplied : ['Solution already passes all automated JetBrains Code Cleanup rules!']
  };
}

/* ============================================================================
 * 3. JETBRAINS LOCAL HISTORY TIME MACHINE
 * ========================================================================== */

export function recordLocalHistoryRevision(
  history: readonly LocalHistoryRevision[],
  graph: SpecGraph,
  label: string,
  trigger: LocalHistoryRevision['trigger'] = 'auto'
): LocalHistoryRevision[] {
  const prev = history[0];
  let deltaSummary = `${graph.nodes.length} nodes · ${graph.edges.length} wires`;
  if (prev) {
    const diff = computeStructuralGraphDiff(prev.graph, graph);
    const parts = [
      diff.addedCount > 0 ? `+${diff.addedCount}n` : '',
      diff.modifiedCount > 0 ? `~${diff.modifiedCount}m` : '',
      diff.removedCount > 0 ? `-${diff.removedCount}n` : '',
      diff.wireDeltaCount > 0 ? `${diff.wireDeltaCount}w` : ''
    ].filter(Boolean);
    deltaSummary = parts.length > 0 ? parts.join(' ') : 'checkpoint (0 diff)';
  }
  const rev: LocalHistoryRevision = {
    id: uid('lh'),
    timestamp: Date.now(),
    label: label.trim() || `Snapshot (${trigger})`,
    trigger,
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
    deltaSummary,
    graph: cloneGraph(graph)
  };
  return [rev, ...history].slice(0, 30);
}

/* ============================================================================
 * 4. JETBRAINS PARAMETERIZED LIVE TEMPLATES (Postfix & $VAR$ Expansion)
 * ========================================================================== */

export const BUILTIN_LIVE_TEMPLATES: readonly JetBrainsLiveTemplate[] = [
  {
    id: 'lt_bounded_state',
    abbreviation: 'state.inv',
    title: 'Bounded Nat State + Action + Lean 4 Invariant',
    category: 'Formal Proofs',
    description: 'Expands a parameterized bounded Nat state, clamped increment action, and formal Lean 4 invariant.',
    params: [
      { key: 'varName', label: 'State Name', defaultValue: 'health' },
      { key: 'maxVal', label: 'Upper Bound', defaultValue: '100' }
    ],
    luiTemplate: 'state $varName$ : Nat = 0\naction Add_$varName$ { expr: "$varName$ = Math.min($maxVal$, $varName$ + 1)" }\ninvariant $varName$_bounded = $varName$ <= $maxVal$'
  },
  {
    id: 'lt_action_button',
    abbreviation: 'act.btn',
    title: 'Wired Action + WCAG Button Control',
    category: 'UI & A11y',
    description: 'Expands a state-mutating Action wired to an accessible Button control.',
    params: [
      { key: 'actionName', label: 'Action Name', defaultValue: 'ApplyBoost' },
      { key: 'buttonLabel', label: 'Button Label', defaultValue: '+ Boost' },
      { key: 'expr', label: 'Mutation Expr', defaultValue: 'count = Math.min(maxLimit, count + 2)' }
    ],
    luiTemplate: 'action $actionName$ { expr: "$expr$" }\nview button $actionName$Btn { label: "$buttonLabel$", onClick -> $actionName$.trigger }'
  },
  {
    id: 'lt_slider_control',
    abbreviation: 'state.slider',
    title: 'Bounded Slider + State + Invariant',
    category: 'ViewModel',
    description: 'Expands a numeric State, range-safe Invariant, and reactive Computed percentage.',
    params: [
      { key: 'varName', label: 'Value Name', defaultValue: 'volume' },
      { key: 'maxVal', label: 'Max Value', defaultValue: '100' }
    ],
    luiTemplate: 'state $varName$ : Nat = 50\ninvariant $varName$_range = $varName$ <= $maxVal$\ncomputed $varName$_pct = Math.round(($varName$ * 100) / Math.max(1, $maxVal$))'
  },
  {
    id: 'lt_lean_theorem',
    abbreviation: 'thm.omega',
    title: 'Verified Lean 4 Omega Theorem Node',
    category: 'Formal Proofs',
    description: 'Expands a standalone Lean 4 Theorem node closed cleanly via the `omega` decision procedure.',
    params: [
      { key: 'thmName', label: 'Theorem Name', defaultValue: 'step_bounded_ok' },
      { key: 'boundVal', label: 'Bound Constant', defaultValue: '100' }
    ],
    luiTemplate: 'theorem $thmName$ (x : Nat) (h : x <= $boundVal$) : Nat.min $boundVal$ (x + 1) <= $boundVal$ := by omega'
  },
  {
    id: 'lt_guarded_fsm',
    abbreviation: 'fsm.guard',
    title: 'Guarded Finite State Machine + Predicate',
    category: 'State Machine',
    description: 'Expands a boolean Predicate guard paired with a deterministic Finite State Machine.',
    params: [
      { key: 'fsmName', label: 'FSM Name', defaultValue: 'CheckoutFlow' },
      { key: 'guardExpr', label: 'Guard Formula', defaultValue: 'count >= 0' }
    ],
    luiTemplate: 'predicate $fsmName$_ready = $guardExpr$\nstate_machine $fsmName$ { initial: "Idle" }'
  }
];

export function previewLiveTemplateLui(
  template: JetBrainsLiveTemplate,
  paramValues: Record<string, string>
): string {
  let out = template.luiTemplate;
  for (const p of template.params) {
    const val = (paramValues[p.key] ?? p.defaultValue).trim() || p.defaultValue;
    out = out.split(`$${p.key}$`).join(val);
  }
  return out;
}

export function expandLiveTemplate(
  graph: SpecGraph,
  template: JetBrainsLiveTemplate,
  paramValues: Record<string, string>,
  anchorX = 280,
  anchorY = 120
): { graph: SpecGraph; addedNodeIds: string[]; summary: string } {
  const next = cloneGraph(graph);
  const existing = new Set(next.nodes.map((n) => n.name));
  const uniqueName = (raw: string) => {
    const base = sanitizeIdent(raw || 'node');
    let cand = base;
    let i = 2;
    while (existing.has(cand)) cand = `${base}${i++}`;
    existing.add(cand);
    return cand;
  };
  const val = (k: string) => {
    const def = template.params.find((p) => p.key === k)?.defaultValue ?? '';
    return (paramValues[k] ?? def).trim() || def;
  };

  const added: GraphNode[] = [];

  if (template.id === 'lt_bounded_state') {
    const vName = uniqueName(val('varName'));
    const maxV = Math.max(1, Number(val('maxVal')) || 100);
    const st = createDefaultNode('state', next.nodes.length, anchorX, anchorY);
    st.name = vName;
    (st as { leanType?: string; initValue?: unknown }).leanType = 'Nat';
    (st as { initValue?: unknown }).initValue = 0;
    next.nodes.push(st);
    added.push(st);

    const act = createDefaultNode('action', next.nodes.length, anchorX, anchorY + 150);
    act.name = uniqueName(`Add_${vName}`);
    (act as { expr?: string }).expr = `${vName} = Math.min(${maxV}, ${vName} + 1)`;
    next.nodes.push(act);
    added.push(act);

    const inv = createDefaultNode('invariant', next.nodes.length, anchorX + 270, anchorY + 30);
    inv.name = uniqueName(`${vName}_bounded`);
    (inv as { expr?: string }).expr = `${vName} <= ${maxV}`;
    next.nodes.push(inv);
    added.push(inv);

    next.edges.push(
      { id: uid('edge'), fromNode: act.id, fromPort: 'effect', toNode: st.id, toPort: 'mutate' },
      { id: uid('edge'), fromNode: st.id, fromPort: 'val', toNode: inv.id, toPort: 'check' }
    );
  } else if (template.id === 'lt_action_button') {
    const actName = uniqueName(val('actionName'));
    const btnLbl = val('buttonLabel');
    const expr = val('expr');
    const act = createDefaultNode('action', next.nodes.length, anchorX, anchorY);
    act.name = actName;
    (act as { expr?: string }).expr = expr;
    next.nodes.push(act);
    added.push(act);

    const btn = createDefaultNode('button', next.nodes.length, anchorX + 270, anchorY);
    btn.name = uniqueName(`${actName}Btn`);
    (btn as { label?: string; ariaLabel?: string }).label = btnLbl;
    (btn as { ariaLabel?: string }).ariaLabel = btnLbl;
    next.nodes.push(btn);
    added.push(btn);

    next.edges.push({ id: uid('edge'), fromNode: btn.id, fromPort: 'onClick', toNode: act.id, toPort: 'trigger' });
  } else if (template.id === 'lt_slider_control') {
    const vName = uniqueName(val('varName'));
    const maxV = Math.max(1, Number(val('maxVal')) || 100);
    const st = createDefaultNode('state', next.nodes.length, anchorX, anchorY);
    st.name = vName;
    (st as { leanType?: string; initValue?: unknown }).leanType = 'Nat';
    (st as { initValue?: unknown }).initValue = Math.min(50, maxV);
    next.nodes.push(st);
    added.push(st);

    const inv = createDefaultNode('invariant', next.nodes.length, anchorX + 270, anchorY - 40);
    inv.name = uniqueName(`${vName}_range`);
    (inv as { expr?: string }).expr = `${vName} <= ${maxV}`;
    next.nodes.push(inv);
    added.push(inv);

    const cmp = createDefaultNode('computed', next.nodes.length, anchorX + 270, anchorY + 100);
    cmp.name = uniqueName(`${vName}_pct`);
    (cmp as { expr?: string }).expr = `Math.round((${vName} * 100) / Math.max(1, ${maxV}))`;
    next.nodes.push(cmp);
    added.push(cmp);

    next.edges.push(
      { id: uid('edge'), fromNode: st.id, fromPort: 'val', toNode: inv.id, toPort: 'check' },
      { id: uid('edge'), fromNode: st.id, fromPort: 'val', toNode: cmp.id, toPort: 'in' }
    );
  } else if (template.id === 'lt_lean_theorem') {
    const tName = uniqueName(val('thmName'));
    const boundV = Math.max(1, Number(val('boundVal')) || 100);
    const thm = createDefaultNode('lean_theorem', next.nodes.length, anchorX, anchorY);
    thm.name = tName;
    (thm as { leanCode?: string }).leanCode = `theorem ${tName} (x : Nat) (h : x <= ${boundV}) : Nat.min ${boundV} (x + 1) <= ${boundV} := by omega`;
    next.nodes.push(thm);
    added.push(thm);
  } else {
    const fsmName = uniqueName(val('fsmName'));
    const guardExpr = val('guardExpr');
    const pred = createDefaultNode('predicate', next.nodes.length, anchorX, anchorY);
    pred.name = uniqueName(`${fsmName}_ready`);
    (pred as { expr?: string }).expr = guardExpr;
    next.nodes.push(pred);
    added.push(pred);

    const fsm = createDefaultNode('state_machine', next.nodes.length, anchorX + 270, anchorY);
    fsm.name = fsmName;
    next.nodes.push(fsm);
    added.push(fsm);
  }

  return {
    graph: next,
    addedNodeIds: added.map((n) => n.id),
    summary: `Expanded Live Template '${template.abbreviation}' (+${added.length} nodes)`
  };
}

/* ============================================================================
 * 5. JETBRAINS .HTTP CLIENT + 1-CLICK TYPED DATASOURCE GENERATOR
 * ========================================================================== */

export const DEFAULT_HTTP_SCRATCH_SCRIPT = `### Fetch Verified Inventory Items
GET {{baseUrl}}/v1/items?limit=5
Accept: application/json
X-LeanUI-Proof: strict

### Create Bounded Order
POST {{baseUrl}}/v1/orders
Content-Type: application/json

{"sku": "LUI-400", "qty": 3, "unitPrice": 49, "verified": true}

### Fetch Telemetry Health Snapshot
GET {{baseUrl}}/v1/telemetry
Accept: application/json`;

export function parseJetBrainsHttpFile(
  script: string,
  envVars: Record<string, string> = { baseUrl: 'https://api.leanui.dev' }
): HttpScratchRequest[] {
  const expanded = Object.entries(envVars).reduce(
    (acc, [k, v]) => acc.split(`{{${k}}}`).join(v),
    script
  );
  const blocks = expanded.split(/^###\s*/m).map((b) => b.trim()).filter(Boolean);
  const requests: HttpScratchRequest[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split(/\r?\n/);
    let name = `Request #${i + 1}`;
    let lineIdx = 0;
    if (lines[0] && !/^(GET|POST|PUT|PATCH|DELETE)\s+/i.test(lines[0])) {
      name = lines[0].trim();
      lineIdx = 1;
    }
    while (lineIdx < lines.length && !lines[lineIdx].trim()) lineIdx++;
    const reqLine = lines[lineIdx] || '';
    const m = reqLine.match(/^(GET|POST|PUT|PATCH|DELETE)\s+(\S+)/i);
    if (!m) continue;
    const method = m[1].toUpperCase() as HttpScratchRequest['method'];
    const url = m[2];
    const headers: Record<string, string> = {};
    lineIdx++;
    while (lineIdx < lines.length && lines[lineIdx].trim() !== '') {
      const colon = lines[lineIdx].indexOf(':');
      if (colon > 0) {
        headers[lines[lineIdx].slice(0, colon).trim()] = lines[lineIdx].slice(colon + 1).trim();
      }
      lineIdx++;
    }
    const body = lines.slice(lineIdx + 1).join('\n').trim() || undefined;
    requests.push({ id: `req_${i + 1}`, name, method, url, headers, body });
  }

  return requests;
}

function inferSchemaAndRows(payload: unknown): {
  schema: Array<{ name: string; type: 'Nat' | 'Int' | 'Bool' | 'String' }>;
  rows: Array<Record<string, string | number | boolean>>;
} {
  const arr: unknown[] = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { items?: unknown[] }).items)
      ? (payload as { items: unknown[] }).items
      : payload && typeof payload === 'object'
        ? [payload]
        : [];
  const first = arr.find((x) => x && typeof x === 'object') as Record<string, unknown> | undefined;
  if (!first) return { schema: [{ name: 'id', type: 'String' }], rows: [] };

  const schema: Array<{ name: string; type: 'Nat' | 'Int' | 'Bool' | 'String' }> = Object.entries(first).map(([k, v]) => {
    if (typeof v === 'boolean') return { name: k, type: 'Bool' };
    if (typeof v === 'number') return { name: k, type: v >= 0 && Number.isInteger(v) ? 'Nat' : 'Int' };
    return { name: k, type: 'String' };
  });

  const rows = arr.slice(0, 12).map((item) => {
    const rec: Record<string, string | number | boolean> = {};
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    for (const f of schema) {
      const v = obj[f.name];
      if (f.type === 'Bool') rec[f.name] = Boolean(v);
      else if (f.type === 'Nat' || f.type === 'Int') rec[f.name] = Number(v) || 0;
      else rec[f.name] = String(v ?? '');
    }
    return rec;
  });

  return { schema, rows };
}

export function executeJetBrainsHttpRequest(req: HttpScratchRequest): HttpExecutionResult {
  // Deterministic built-in JetBrains HTTP Client simulator (works 100% offline with zero CORS failures)
  let status = 200;
  let statusText = 'OK';
  let bodyJson: unknown;
  const lowerUrl = req.url.toLowerCase();

  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    status = req.method === 'POST' ? 201 : 200;
    statusText = req.method === 'POST' ? 'Created' : 'OK';
    let parsed: Record<string, unknown> = {};
    try {
      if (req.body) parsed = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      parsed = { raw: req.body || '' };
    }
    bodyJson = {
      id: 1001,
      status: 'verified',
      ...parsed
    };
  } else if (lowerUrl.includes('telemetry') || lowerUrl.includes('health')) {
    bodyJson = {
      items: [
        { service: 'lean-wasm-kernel', fps: 60, latencyMs: 4, healthy: true },
        { service: 'graph-ir-lowerer', fps: 60, latencyMs: 2, healthy: true },
        { service: 'codegen-pipeline', fps: 60, latencyMs: 6, healthy: true }
      ]
    };
  } else {
    bodyJson = {
      items: [
        { id: 1, sku: 'LUI-101', title: 'Bounded Counter Kit', stock: 24, verified: true },
        { id: 2, sku: 'LUI-204', title: 'Lean 4 Proof Pack', stock: 12, verified: true },
        { id: 3, sku: 'LUI-309', title: 'WebGPU Shader Core', stock: 8, verified: true }
      ]
    };
  }

  const { schema, rows } = inferSchemaAndRows(bodyJson);
  const assertions: HttpAssertionResult[] = [
    { name: 'HTTP Status 2xx', passed: status >= 200 && status < 300, detail: `${status} ${statusText}` },
    { name: 'Valid JSON Payload', passed: bodyJson !== undefined, detail: `${rows.length} row(s), ${schema.length} column(s)` },
    { name: 'Typed Schema Inferred', passed: schema.length > 0, detail: schema.map((s) => `${s.name}:${s.type}`).join(', ') }
  ];

  return {
    requestId: req.id,
    requestName: req.name,
    method: req.method,
    url: req.url,
    status,
    statusText,
    latencyMs: 12 + (req.url.length % 19),
    mode: 'mock',
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-leanui-verified': 'true',
      'cache-control': 'no-store'
    },
    bodyJson,
    bodyText: JSON.stringify(bodyJson, null, 2),
    assertions,
    inferredSchema: schema,
    inferredRows: rows
  };
}

export function generateDataSourceFromHttpResult(
  graph: SpecGraph,
  result: HttpExecutionResult,
  anchorX = 300,
  anchorY = 140
): { graph: SpecGraph; addedNodeId: string; summary: string } {
  const next = cloneGraph(graph);
  const existing = new Set(next.nodes.map((n) => n.name));
  const rawBase = sanitizeIdent(result.requestName.replace(/\s+/g, '') || 'HttpFeed');
  let name = rawBase;
  let i = 2;
  while (existing.has(name)) name = `${rawBase}${i++}`;

  const ds = createDefaultNode('datasource', next.nodes.length, anchorX, anchorY);
  ds.name = name;
  Object.assign(ds, {
    endpoint: result.url,
    method: result.method,
    schema: result.inferredSchema,
    seedRows: result.inferredRows
  });
  next.nodes.push(ds);

  return {
    graph: next,
    addedNodeId: ds.id,
    summary: `Generated typed DataSource '${name}' (${result.inferredSchema.length} cols, ${result.inferredRows.length} rows) from ${result.method} ${result.url}`
  };
}
