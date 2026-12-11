/**
 * Rule 11 MCP Parity Tools for Unified AST Refactoring (Visual Graph, `.lui` AST & Lean 4 AST)
 * and Transactional Undo/Redo Preview.
 */
import {
  applyRefactoringPlan,
  discoverAvailableRefactorings,
  parseLean4Source,
  planRefactoring,
  renameLean4Identifier,
  type LeanUISolution,
  type RefactorDomain,
  type RefactorKind,
  type RefactoringParams,
  type SpecGraph
} from '@leanui/core';

import type { McpToolDefinition } from './protocol.js';

export interface RefactoringMcpContext {
  getSolution: () => LeanUISolution;
  getActiveGraph: () => SpecGraph;
  applySolutionAndGraph: (solution: LeanUISolution, graph: SpecGraph) => void;
}

export const REFACTORING_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'leanui_refactor_discover',
    description:
      'Discover all applicable AST-based refactorings across Visual Graph, .lui AST, and Lean 4 AST for the active module or selected nodes.',
    inputSchema: {
      type: 'object',
      properties: {
        domain: {
          type: 'string',
          enum: ['all', 'cross', 'graph', 'lui', 'lean4'],
          description: 'Filter refactorings by AST domain (default: all).'
        },
        selectedNodeIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of target node IDs.'
        }
      }
    }
  },
  {
    name: 'leanui_refactor_preview',
    description:
      'Dry-run any AST refactoring and return safety checks, Visual Graph structural diff, .lui unified diff, Lean 4 unified diff, formal proof impact, and toggleable atomic edits.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          description:
            'Refactoring kind (e.g. ast_rename_symbol, extract_computed_ast, inline_computed_ast, invert_boolean_ast, simplify_expr_ast, lui_normalize_and_sort_ast, lean_promote_invariant_to_theorem_ast, lean_extract_lemma_ast, lean_generalize_param_ast, lean_harden_tactics_ast).'
        },
        targetNodeIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional node IDs (or names) to target.'
        },
        params: {
          type: 'object',
          description: 'Optional refactoring parameters (newName, subExpr, initialValue, targetType, lemmaName, paramName, paramType, declForm, forceDelete).'
        }
      },
      required: ['kind']
    }
  },
  {
    name: 'leanui_refactor_apply',
    description:
      'Plan and atomically apply a verified AST refactoring across Visual Graph, .lui, and Lean 4 with optional per-edit filtering and UndoRedoTransaction metadata.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'Refactoring kind to execute.' },
        targetNodeIds: { type: 'array', items: { type: 'string' } },
        params: { type: 'object' },
        enabledEditIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional subset of atomic edit IDs to apply.'
        }
      },
      required: ['kind']
    }
  },
  {
    name: 'leanui_refactor_lean4_ast',
    description:
      'Parse arbitrary Lean 4 source code into its structured AST (imports, declarations, binders, tactic steps, sorry diagnostics) and optionally perform capture-avoiding AST identifier rename.',
    inputSchema: {
      type: 'object',
      properties: {
        leanSource: { type: 'string', description: 'Lean 4 source code to parse/refactor.' },
        renameFrom: { type: 'string', description: 'Optional identifier to rename via capture-avoiding Lean 4 AST.' },
        renameTo: { type: 'string', description: 'Replacement identifier name.' }
      },
      required: ['leanSource']
    }
  }
];

function resolveTargetIds(graph: SpecGraph, rawIds?: unknown): string[] {
  if (!Array.isArray(rawIds)) return [];
  const out: string[] = [];
  for (const raw of rawIds) {
    const s = String(raw || '').trim();
    if (!s) continue;
    const hit = graph.nodes.find((n) => n.id === s || n.name === s);
    if (hit) out.push(hit.id);
  }
  return out;
}

export async function handleRefactoringMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: RefactoringMcpContext
): Promise<{ content: Array<{ type: 'text'; text: string }>; structuredContent: Record<string, unknown> } | null> {
  if (name === 'leanui_refactor_discover') {
    const graph = ctx.getActiveGraph();
    const domain = (args.domain as RefactorDomain | 'all' | undefined) || 'all';
    const targetIds = resolveTargetIds(graph, args.selectedNodeIds);
    const items = discoverAvailableRefactorings(ctx.getSolution(), graph, {
      selectedNodeIds: targetIds,
      domain
    });
    const applicableCount = items.filter((i) => i.applicable).length;
    const payload = {
      domain,
      totalCount: items.length,
      applicableCount,
      refactorings: items
    };
    return {
      content: [
        {
          type: 'text',
          text: `Discovered ${items.length} AST refactoring(s) (${applicableCount} applicable) for domain '${domain}'.`
        }
      ],
      structuredContent: payload
    };
  }

  if (name === 'leanui_refactor_preview') {
    const graph = ctx.getActiveGraph();
    const kind = String(args.kind || '') as RefactorKind;
    const targetNodeIds = resolveTargetIds(graph, args.targetNodeIds);
    const params = (args.params || {}) as RefactoringParams;
    const plan = planRefactoring(ctx.getSolution(), graph, { kind, targetNodeIds, params });
    const payload = {
      id: plan.id,
      kind: plan.kind,
      domain: plan.domain,
      title: plan.title,
      safe: plan.safe,
      canApply: plan.canApply,
      summary: plan.summary,
      safetyChecks: plan.safetyChecks,
      proofImpact: plan.proofImpact,
      editCount: plan.edits.length,
      edits: plan.edits,
      graphDelta: {
        addedNodes: plan.graphDiff.addedNodes.length,
        modifiedNodes: plan.graphDiff.modifiedNodes.length,
        removedNodes: plan.graphDiff.removedNodes.length,
        addedEdges: plan.graphDiff.addedEdges.length,
        removedEdges: plan.graphDiff.removedEdges.length
      },
      luiDiff: {
        additions: plan.luiDiff.additions,
        deletions: plan.luiDiff.deletions,
        unifiedText: plan.luiDiff.unifiedText
      },
      leanDiff: {
        additions: plan.leanDiff.additions,
        deletions: plan.leanDiff.deletions,
        unifiedText: plan.leanDiff.unifiedText
      }
    };
    return {
      content: [
        {
          type: 'text',
          text: `[Preview ${plan.canApply ? 'READY' : 'BLOCKED'}] ${plan.summary} | .lui +${plan.luiDiff.additions}/-${plan.luiDiff.deletions} | Lean 4 +${plan.leanDiff.additions}/-${plan.leanDiff.deletions}`
        }
      ],
      structuredContent: payload
    };
  }

  if (name === 'leanui_refactor_apply') {
    const graph = ctx.getActiveGraph();
    const kind = String(args.kind || '') as RefactorKind;
    const targetNodeIds = resolveTargetIds(graph, args.targetNodeIds);
    const params = (args.params || {}) as RefactoringParams;
    const plan = planRefactoring(ctx.getSolution(), graph, { kind, targetNodeIds, params });
    if (!plan.canApply) {
      return {
        content: [
          {
            type: 'text',
            text: `Refactoring '${kind}' blocked: ${plan.safetyChecks.map((c) => c.message).join('; ')}`
          }
        ],
        structuredContent: { ok: false, kind, safetyChecks: plan.safetyChecks }
      };
    }
    const enabledIds = Array.isArray(args.enabledEditIds) ? args.enabledEditIds.map(String) : undefined;
    const applied = applyRefactoringPlan(ctx.getSolution(), graph, plan, enabledIds);
    ctx.applySolutionAndGraph(applied.solution, applied.graph);
    return {
      content: [{ type: 'text', text: `✓ Applied AST refactoring: ${applied.summary}` }],
      structuredContent: {
        ok: true,
        kind,
        summary: applied.summary,
        transaction: applied.transaction.meta,
        diffStats: applied.transaction.diffStats
      }
    };
  }

  if (name === 'leanui_refactor_lean4_ast') {
    const src = String(args.leanSource || '');
    const ast = parseLean4Source(src);
    const renameFrom = typeof args.renameFrom === 'string' ? args.renameFrom : '';
    const renameTo = typeof args.renameTo === 'string' ? args.renameTo : '';
    const renamed =
      renameFrom && renameTo ? renameLean4Identifier(src, renameFrom, renameTo) : null;
    return {
      content: [
        {
          type: 'text',
          text: `Parsed Lean 4 AST: ${ast.declarations.length} declaration(s), ${ast.imports.length} import(s), ${ast.diagnostics.length} diagnostic(s)${renamed?.changed ? ` | Renamed '${renameFrom}' → '${renameTo}' (${renamed.count} site(s))` : ''}.`
        }
      ],
      structuredContent: {
        ast,
        renamed
      }
    };
  }

  return null;
}
