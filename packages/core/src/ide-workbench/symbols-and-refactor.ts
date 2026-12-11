import { getAllModules } from '../solution/index.js';
import { createDefaultNode } from '../graph/operations.js';
import type { GraphNode, LeanUISolution, SpecGraph } from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import type {
  CallHierarchyItem,
  CallHierarchyReport,
  IdeTaskItem,
  QuickRefactorAction,
  SafeRefactorGraphResult,
  SafeRenameEdit,
  SafeRenamePlan,
  SolutionSymbol,
  SymbolReference,
  WorkspaceSearchMatch
} from './types.js';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsIdentifier(text: string, ident: string): boolean {
  if (!text || !ident) return false;
  const re = new RegExp(`\\b${escapeRegExp(ident)}\\b`);
  return re.test(text);
}

function replaceIdentifier(text: string, oldIdent: string, newIdent: string): string {
  if (!text || !oldIdent) return text;
  const re = new RegExp(`\\b${escapeRegExp(oldIdent)}\\b`, 'g');
  return text.replace(re, newIdent);
}

/**
 * Indexes every symbol across all projects and modules in a LeanUISolution
 * (Xcode Symbol Navigator + Visual Studio CodeLens reference counts).
 */
export function indexSolutionSymbols(solution: LeanUISolution): SolutionSymbol[] {
  const symbols: SolutionSymbol[] = [];
  const refsByName = new Map<string, number>();

  const allEntries: Array<{ projectId: string; projectName: string; moduleId: string; moduleName: string; graph: SpecGraph }> = [];
  for (const proj of solution.projects) {
    for (const mod of proj.modules) {
      allEntries.push({
        projectId: proj.id,
        projectName: proj.name,
        moduleId: mod.id,
        moduleName: mod.name,
        graph: mod.graph
      });
    }
  }

  // First pass: count references across expressions & wires
  for (const entry of allEntries) {
    const nodeById = new Map(entry.graph.nodes.map((n) => [n.id, n]));
    for (const edge of entry.graph.edges) {
      const from = nodeById.get(edge.fromNode);
      const to = nodeById.get(edge.toNode);
      if (from?.name) refsByName.set(from.name, (refsByName.get(from.name) || 0) + 1);
      if (to?.name) refsByName.set(to.name, (refsByName.get(to.name) || 0) + 1);
    }
  }

  for (const entry of allEntries) {
    const invExprs = entry.graph.nodes
      .filter((n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem')
      .map((n) => String((n as { expr?: string }).expr || ''));

    for (const node of entry.graph.nodes) {
      const detail =
        node.kind === 'state'
          ? `${(node as { valueType?: string }).valueType || 'Nat'} = ${JSON.stringify((node as { initialValue?: unknown }).initialValue ?? '')}`
          : String((node as { expr?: string }).expr || (node as { staticText?: string }).staticText || (node as { label?: string }).label || node.kind);
      const hasProof =
        node.kind === 'invariant' ||
        node.kind === 'proof_rule' ||
        node.kind.startsWith('lean_') ||
        invExprs.some((ex) => containsIdentifier(ex, node.name));

      symbols.push({
        id: `${entry.moduleId}::${node.id}`,
        name: node.name,
        kind: node.kind,
        category: node.category,
        moduleId: entry.moduleId,
        moduleName: entry.moduleName,
        projectId: entry.projectId,
        projectName: entry.projectName,
        detail: detail.slice(0, 72),
        referenceCount: refsByName.get(node.name) || 0,
        hasProof
      });
    }
  }

  return symbols.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Visual Studio `Shift+F12` / Xcode Find All References across the entire Solution.
 */
export function findAllSymbolReferences(solution: LeanUISolution, symbolNameOrNodeId: string): SymbolReference[] {
  const refs: SymbolReference[] = [];
  const allMods = getAllModules(solution).map((e) => e.module);

  // Resolve target symbol name if passed a nodeId
  let targetName = symbolNameOrNodeId;
  for (const mod of allMods) {
    const hit = mod.graph.nodes.find((n) => n.id === symbolNameOrNodeId);
    if (hit) {
      targetName = hit.name;
      break;
    }
  }
  if (!targetName.trim()) return refs;

  for (const mod of allMods) {
    const nodeById = new Map(mod.graph.nodes.map((n) => [n.id, n]));
    for (const node of mod.graph.nodes) {
      if (node.name === targetName) {
        refs.push({
          id: uid('ref'),
          symbolName: targetName,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          nodeKind: node.kind,
          location: 'definition',
          snippet: `${node.kind} ${node.name}`
        });
      }
      const expr = String((node as { expr?: string }).expr || '');
      if (expr && containsIdentifier(expr, targetName)) {
        const loc =
          node.kind === 'invariant' || node.kind === 'proof_rule'
            ? 'invariant'
            : node.kind === 'action'
              ? 'action_target'
              : 'expression';
        refs.push({
          id: uid('ref'),
          symbolName: targetName,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          nodeKind: node.kind,
          location: loc,
          snippet: expr.slice(0, 90)
        });
      }
      const staticText = String((node as { staticText?: string }).staticText || '');
      if (staticText && staticText.includes(`{${targetName}}`)) {
        refs.push({
          id: uid('ref'),
          symbolName: targetName,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          nodeKind: node.kind,
          location: 'view_binding',
          snippet: staticText.slice(0, 90)
        });
      }
    }

    for (const edge of mod.graph.edges) {
      const from = nodeById.get(edge.fromNode);
      const to = nodeById.get(edge.toNode);
      if (from?.name === targetName && to) {
        refs.push({
          id: uid('ref'),
          symbolName: targetName,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: to.id,
          nodeName: to.name,
          nodeKind: to.kind,
          location: 'wire_target',
          snippet: `${from.name}.${edge.fromPort} → ${to.name}.${edge.toPort}`
        });
      } else if (to?.name === targetName && from) {
        refs.push({
          id: uid('ref'),
          symbolName: targetName,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: from.id,
          nodeName: from.name,
          nodeKind: from.kind,
          location: 'wire_source',
          snippet: `${from.name}.${edge.fromPort} → ${to.name}.${edge.toPort}`
        });
      }
    }
  }

  return refs;
}

/**
 * Xcode Callers/Callees & Visual Studio Call Hierarchy (`Ctrl+K, T`) for any node/symbol.
 */
export function buildCallHierarchy(solution: LeanUISolution, nodeId: string): CallHierarchyReport {
  const symbols = indexSolutionSymbols(solution);
  const target = symbols.find((s) => s.id.endsWith(`::${nodeId}`)) ?? null;
  const incoming: CallHierarchyItem[] = [];
  const outgoing: CallHierarchyItem[] = [];
  if (!target) return { target: null, incoming, outgoing };

  const allMods = getAllModules(solution).map((e) => e.module);
  const targetMod = allMods.find((m) => m.id === target.moduleId);
  if (!targetMod) return { target, incoming, outgoing };

  const nodeById = new Map(targetMod.graph.nodes.map((n) => [n.id, n]));
  const seenIn = new Set<string>();
  const seenOut = new Set<string>();

  for (const edge of targetMod.graph.edges) {
    if (edge.toNode === nodeId) {
      const src = nodeById.get(edge.fromNode);
      if (src && !seenIn.has(src.id)) {
        seenIn.add(src.id);
        const rel: CallHierarchyItem['relation'] =
          src.kind === 'action' ? 'mutates' : src.kind === 'button' ? 'triggers' : 'wires';
        incoming.push({
          nodeId: src.id,
          name: src.name,
          kind: src.kind,
          moduleId: targetMod.id,
          moduleName: targetMod.name,
          relation: rel,
          via: `${src.name}.${edge.fromPort} → .${edge.toPort}`
        });
      }
    }
    if (edge.fromNode === nodeId) {
      const dst = nodeById.get(edge.toNode);
      if (dst && !seenOut.has(dst.id)) {
        seenOut.add(dst.id);
        const rel: CallHierarchyItem['relation'] =
          dst.kind === 'invariant' || dst.kind === 'proof_rule'
            ? 'proves'
            : dst.category === 'view'
              ? 'renders'
              : dst.kind === 'action'
                ? 'triggers'
                : 'reads';
        outgoing.push({
          nodeId: dst.id,
          name: dst.name,
          kind: dst.kind,
          moduleId: targetMod.id,
          moduleName: targetMod.name,
          relation: rel,
          via: `.${edge.fromPort} → ${dst.name}.${edge.toPort}`
        });
      }
    }
  }

  // Also include expression-level callers across the module
  for (const n of targetMod.graph.nodes) {
    if (n.id === nodeId) continue;
    const expr = String((n as { expr?: string }).expr || '');
    if (expr && containsIdentifier(expr, target.name) && !seenOut.has(n.id)) {
      seenOut.add(n.id);
      outgoing.push({
        nodeId: n.id,
        name: n.name,
        kind: n.kind,
        moduleId: targetMod.id,
        moduleName: targetMod.name,
        relation: n.kind === 'invariant' ? 'proves' : n.kind === 'action' ? 'mutates' : 'reads',
        via: `expr: ${expr.slice(0, 48)}`
      });
    }
  }

  return { target, incoming, outgoing };
}

/**
 * Xcode `⇧⌘F` / Visual Studio `Ctrl+Shift+F` Solution-Wide Search.
 */
export function searchWorkspace(
  solution: LeanUISolution,
  query: string,
  opts?: { caseSensitive?: boolean; regex?: boolean; kindFilter?: string; activeModuleOnlyId?: string }
): WorkspaceSearchMatch[] {
  const q = (query || '').trim();
  if (!q) return [];
  const matches: WorkspaceSearchMatch[] = [];

  let re: RegExp;
  try {
    re = new RegExp(opts?.regex ? q : escapeRegExp(q), opts?.caseSensitive ? 'g' : 'gi');
  } catch {
    return [];
  }

  const fields: Array<WorkspaceSearchMatch['field']> = ['name', 'expr', 'staticText', 'label', 'description', 'leanCode'];

  for (const proj of solution.projects) {
    for (const mod of proj.modules) {
      if (opts?.activeModuleOnlyId && mod.id !== opts.activeModuleOnlyId) continue;
      for (const node of mod.graph.nodes) {
        if (opts?.kindFilter && opts.kindFilter !== 'all' && node.kind !== opts.kindFilter) continue;
        for (const field of fields) {
          const val = (node as unknown as Record<string, unknown>)[field];
          if (typeof val !== 'string' || !val) continue;
          re.lastIndex = 0;
          const hit = re.exec(val);
          if (hit) {
            matches.push({
              id: `${mod.id}::${node.id}::${field}`,
              moduleId: mod.id,
              moduleName: mod.name,
              projectName: proj.name,
              nodeId: node.id,
              nodeName: node.name,
              nodeKind: node.kind,
              field,
              text: val,
              matchStart: hit.index,
              matchLength: hit[0].length
            });
          }
        }
      }
    }
  }

  return matches;
}

/**
 * Solution-Wide Replace (mutates a cloned or target solution safely and returns replacement count).
 */
export function replaceInWorkspace(
  solution: LeanUISolution,
  query: string,
  replacement: string,
  opts?: { caseSensitive?: boolean; regex?: boolean; activeModuleOnlyId?: string }
): { replacedCount: number; affectedModuleIds: string[] } {
  const q = (query || '').trim();
  if (!q) return { replacedCount: 0, affectedModuleIds: [] };

  let re: RegExp;
  try {
    re = new RegExp(opts?.regex ? q : escapeRegExp(q), opts?.caseSensitive ? 'g' : 'gi');
  } catch {
    return { replacedCount: 0, affectedModuleIds: [] };
  }

  const fields: Array<WorkspaceSearchMatch['field']> = ['name', 'expr', 'staticText', 'label', 'description', 'leanCode'];
  let replacedCount = 0;
  const affected = new Set<string>();

  for (const proj of solution.projects) {
    for (const mod of proj.modules) {
      if (opts?.activeModuleOnlyId && mod.id !== opts.activeModuleOnlyId) continue;
      for (const node of mod.graph.nodes) {
        const rec = node as unknown as Record<string, unknown>;
        for (const field of fields) {
          const val = rec[field];
          if (typeof val !== 'string' || !val) continue;
          const next = val.replace(re, replacement);
          if (next !== val) {
            rec[field] = next;
            replacedCount += 1;
            affected.add(mod.id);
          }
        }
      }
    }
  }

  return { replacedCount, affectedModuleIds: [...affected] };
}

/**
 * Preview & Apply Safe Solution-Wide Symbol Rename (`F2` / Xcode "Edit All in Scope"):
 * Atomically updates node name + all expression, action, invariant, and template-string `{ident}` references!
 */
export function previewSafeRenameSymbol(solution: LeanUISolution, oldName: string, newNameRaw: string): SafeRenamePlan {
  const oldTrim = oldName.trim();
  const newIdent = sanitizeIdent(newNameRaw.trim());
  if (!oldTrim) {
    return { oldName, newName: newIdent, valid: false, error: 'Source symbol name is empty.', edits: [], affectedModuleIds: [] };
  }
  if (!newIdent || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(newIdent)) {
    return { oldName: oldTrim, newName: newIdent, valid: false, error: 'New symbol name must be a valid Lean 4 identifier.', edits: [], affectedModuleIds: [] };
  }
  if (oldTrim === newIdent) {
    return { oldName: oldTrim, newName: newIdent, valid: false, error: 'New symbol name is identical to current name.', edits: [], affectedModuleIds: [] };
  }

  const edits: SafeRenameEdit[] = [];
  const affected = new Set<string>();

  for (const { module: mod } of getAllModules(solution)) {
    for (const node of mod.graph.nodes) {
      if (node.name === oldTrim) {
        edits.push({
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          field: 'name',
          before: node.name,
          after: newIdent
        });
        affected.add(mod.id);
      }
      const expr = (node as { expr?: string }).expr;
      if (typeof expr === 'string' && containsIdentifier(expr, oldTrim)) {
        const after = replaceIdentifier(expr, oldTrim, newIdent);
        if (after !== expr) {
          edits.push({
            moduleId: mod.id,
            moduleName: mod.name,
            nodeId: node.id,
            nodeName: node.name,
            field: 'expr',
            before: expr,
            after
          });
          affected.add(mod.id);
        }
      }
      const staticText = (node as { staticText?: string }).staticText;
      if (typeof staticText === 'string' && staticText.includes(`{${oldTrim}}`)) {
        const after = staticText.split(`{${oldTrim}}`).join(`{${newIdent}}`);
        edits.push({
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          field: 'staticText',
          before: staticText,
          after
        });
        affected.add(mod.id);
      }
    }
  }

  return {
    oldName: oldTrim,
    newName: newIdent,
    valid: edits.length > 0,
    error: edits.length === 0 ? `No references to "${oldTrim}" found in solution.` : undefined,
    edits,
    affectedModuleIds: [...affected]
  };
}

export function applySafeRenameSymbol(solution: LeanUISolution, oldName: string, newNameRaw: string): SafeRenamePlan {
  const plan = previewSafeRenameSymbol(solution, oldName, newNameRaw);
  if (!plan.valid) return plan;

  const modMap = new Map(getAllModules(solution).map((m) => [m.module.id, m.module]));
  for (const edit of plan.edits) {
    const mod = modMap.get(edit.moduleId);
    const node = mod?.graph.nodes.find((n) => n.id === edit.nodeId);
    if (!node) continue;
    (node as unknown as Record<string, unknown>)[edit.field] = edit.after;
  }
  return plan;
}

/**
 * Visual Studio Task List (`TODO` / `FIXME` / `PROVE` / `HACK` / `REVIEW`) + formal proof completeness reminders.
 */
export function collectSolutionTasks(solution: LeanUISolution): IdeTaskItem[] {
  const tasks: IdeTaskItem[] = [];
  const tagRe = /\b(TODO|FIXME|PROVE|HACK|REVIEW)\b[:\s-]*(.*)$/i;

  for (const { module: mod } of getAllModules(solution)) {
    let hasState = false;
    let hasInvariant = false;

    for (const node of mod.graph.nodes) {
      if (node.kind === 'state' || node.kind === 'collection') hasState = true;
      if (node.kind === 'invariant' || node.kind === 'proof_rule' || node.kind === 'lean_theorem') hasInvariant = true;

      const textSources = [
        String((node as { description?: string }).description || ''),
        String((node as { expr?: string }).expr || ''),
        String((node as { staticText?: string }).staticText || ''),
        String((node as { leanCode?: string }).leanCode || '')
      ];
      for (const src of textSources) {
        const m = src.match(tagRe);
        if (m) {
          const tag = m[1].toUpperCase() as IdeTaskItem['tag'];
          tasks.push({
            id: uid('task'),
            tag,
            message: m[2]?.trim() || `${tag} item on ${node.name}`,
            moduleId: mod.id,
            moduleName: mod.name,
            nodeId: node.id,
            nodeName: node.name,
            priority: tag === 'FIXME' || tag === 'PROVE' ? 'high' : tag === 'HACK' ? 'medium' : 'low'
          });
        }
      }
      if (node.kind === 'lean_theorem' && String((node as { expr?: string; leanCode?: string }).leanCode || '').includes('sorry')) {
        tasks.push({
          id: uid('task'),
          tag: 'PROVE',
          message: `Replace 'sorry' placeholder in Lean 4 theorem '${node.name}'`,
          moduleId: mod.id,
          moduleName: mod.name,
          nodeId: node.id,
          nodeName: node.name,
          priority: 'high'
        });
      }
    }

    if (hasState && !hasInvariant) {
      tasks.push({
        id: uid('task'),
        tag: 'PROVE',
        message: `Module '${mod.name}' has typed State but 0 explicit Invariant theorems`,
        moduleId: mod.id,
        moduleName: mod.name,
        priority: 'medium'
      });
    }
  }

  return tasks;
}

/**
 * Visual Studio `Ctrl+.` Lightbulb Quick Actions & Refactorings for the current selection.
 */
export function computeQuickRefactorActions(graph: SpecGraph, selectedNodeIds: string[]): QuickRefactorAction[] {
  const actions: QuickRefactorAction[] = [];
  const primary = selectedNodeIds.length > 0 ? graph.nodes.find((n) => n.id === selectedNodeIds[0]) : undefined;

  if (primary) {
    actions.push({
      id: `qa_rename_${primary.id}`,
      title: `Safe Rename '${primary.name}' Across Solution…`,
      description: 'Atomically updates node name, expressions, actions, invariants & view bindings.',
      category: 'refactor',
      shortcut: 'F2',
      nodeId: primary.id,
      kind: 'safe_rename'
    });

    if (primary.kind === 'state') {
      actions.push({
        id: `qa_inv_${primary.id}`,
        title: `Add Safety Invariant for '${primary.name}'`,
        description: `Creates a formally verified Invariant node wired directly to '${primary.name}.val'.`,
        category: 'proof',
        nodeId: primary.id,
        kind: 'add_safety_invariant'
      });
    }

    if (primary.category === 'view') {
      actions.push({
        id: `qa_style_${primary.id}`,
        title: `Promote '${primary.name}' Styling to WCAG Style Token`,
        description: 'Extracts a reusable StyleNode token and wires it to this view.',
        category: 'design',
        nodeId: primary.id,
        kind: 'promote_style_token'
      });
      actions.push({
        id: `qa_a11y_${primary.id}`,
        title: `Ensure Accessible Label on '${primary.name}'`,
        description: 'Adds explicit accessible label metadata for WCAG 2.2 AA screen-reader parity.',
        category: 'quickfix',
        nodeId: primary.id,
        kind: 'add_a11y_label'
      });
    }

    actions.push({
      id: `qa_bp_${primary.id}`,
      title: `Toggle Breakpoint / Tracepoint on '${primary.name}'`,
      description: 'Inspect live transitions passing through this node in the Debugger.',
      category: 'quickfix',
      shortcut: 'F9',
      nodeId: primary.id,
      kind: 'add_breakpoint'
    });
  }

  if (selectedNodeIds.length >= 2) {
    actions.push({
      id: 'qa_extract_sub',
      title: `Extract ${selectedNodeIds.length} Selected Nodes to Reusable Sub-Program`,
      description: 'Encapsulates selection into a composable Sub-Program block.',
      category: 'refactor',
      kind: 'extract_subprogram'
    });
  }

  return actions;
}

/**
 * Applies deterministic graph-level Quick Refactorings (Add Safety Invariant / Promote Style Token / A11y Label)
 * returning a fresh SpecGraph ready for undo history or an AgentChangeSet!
 */
export function applyQuickRefactorToGraph(graph: SpecGraph, action: QuickRefactorAction): SafeRefactorGraphResult {
  const next = cloneGraph(graph);
  const addedNodeIds: string[] = [];
  const updatedNodeIds: string[] = [];
  const target = action.nodeId ? next.nodes.find((n) => n.id === action.nodeId) : undefined;

  if (action.kind === 'add_safety_invariant' && target) {
    const valType = (target as { valueType?: string }).valueType || 'Nat';
    const inv = createDefaultNode('invariant', (target.x || 120) + 260, target.y || 120, next.nodes.length);
    inv.name = `${sanitizeIdent(target.name)}Safe`;
    (inv as { expr?: string }).expr = valType === 'Nat' || valType === 'Int' ? `${target.name} >= 0` : `${target.name} == ${target.name}`;
    next.nodes.push(inv);
    next.edges.push({
      id: uid('edge'),
      fromNode: target.id,
      fromPort: 'val',
      toNode: inv.id,
      toPort: 'in'
    });
    addedNodeIds.push(inv.id);
    return { graph: next, summary: `Added safety invariant '${inv.name}' wired to '${target.name}'`, addedNodeIds, updatedNodeIds };
  }

  if (action.kind === 'promote_style_token' && target) {
    const sty = createDefaultNode('style', Math.max(40, (target.x || 260) - 240), target.y || 120, next.nodes.length);
    sty.name = `${sanitizeIdent(target.name)}Style`;
    next.nodes.push(sty);
    next.edges.push({
      id: uid('edge'),
      fromNode: sty.id,
      fromPort: 'style',
      toNode: target.id,
      toPort: 'style'
    });
    addedNodeIds.push(sty.id);
    return { graph: next, summary: `Promoted reusable WCAG Style token '${sty.name}' for '${target.name}'`, addedNodeIds, updatedNodeIds };
  }

  if (action.kind === 'add_a11y_label' && target) {
    const rec = target as unknown as Record<string, unknown>;
    if (!rec.label && !rec.staticText) {
      rec.label = target.name;
    }
    rec.ariaLabel = String(rec.label || rec.staticText || target.name);
    updatedNodeIds.push(target.id);
    return { graph: next, summary: `Added accessible label '${String(rec.ariaLabel)}' to '${target.name}'`, addedNodeIds, updatedNodeIds };
  }

  return { graph: next, summary: 'No graph changes applied.', addedNodeIds, updatedNodeIds };
}
