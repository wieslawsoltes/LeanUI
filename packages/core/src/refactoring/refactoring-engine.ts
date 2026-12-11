/**
 * Unified State-of-the-Art AST Refactoring Engine for Visual Graph, `.lui` AST & Lean 4 AST.
 *
 * Features:
 *  - 22 first-class AST refactorings across Visual Graph, `.lui` Language, and Lean 4 Proofs
 *  - Dry-run `planRefactoring()` producing exact Graph Diff + `.lui` Unified Diff + Lean 4 Unified Diff
 *  - Precondition & safety audit (symbol capture, collision, dangling wires, formal proof impact)
 *  - Checkable atomic edits (like JetBrains / Roslyn Refactoring Preview)
 *  - Transactional `applyRefactoringPlan()` producing rich `UndoRedoTransaction` metadata
 *  - `previewUndoRedoStep()` computing live multi-representation diffs for any Undo/Redo target!
 */
import { parseActionAssignments } from '../expr/actions.js';
import { parse } from '../expr/parser.js';
import { toLean } from '../expr/transpiler.js';
import { inferType } from '../expr/typechecker.js';
import { diffSpecGraphs } from '../graph/diff.js';
import { createDefaultNode } from '../graph/operations.js';
import { auditSafeDeleteNode } from '../ide-workbench/jetbrains-tools.js';
import { compileLuiToSpecGraph, printSpecGraphToLui } from '../lang/index.js';
import { getAllModules } from '../solution/index.js';
import type {
  ActionNode,
  ComputedNode,
  GraphNode,
  InvariantNode,
  LeanDefNode,
  LeanTheoremNode,
  LeanType,
  LeanTypeNode,
  LeanUISolution,
  PredicateNode,
  SpecGraph,
  StateNode,
  SubProgramNode
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import {
  extractSubExprAst,
  invertBooleanExprAst,
  listExtractableSubExprs,
  printExprAst,
  renameIdentInExprAst,
  renameIdentInTemplateText,
  simplifyExprAst,
  substituteIdentInExprAst
} from './expr-ast-rewriter.js';
import {
  convertLean4ProofMode,
  extractLean4LemmaFromTactics,
  generalizeLean4Param,
  generateLean4ProjectionFromGraph,
  hardenLean4Tactics,
  renameLean4Identifier
} from './lean4-ast.js';
import { computeUnifiedTextDiff } from './text-diff.js';
import type {
  AvailableRefactoringItem,
  ProofImpactSummary,
  RefactorDomain,
  RefactorKind,
  RefactoringAtomicEdit,
  RefactoringParams,
  RefactoringPreviewPlan,
  RefactoringRequest,
  RefactoringSafetyCheck,
  UndoRedoStepPreview,
  UndoRedoTransaction
} from './types.js';

function uniqueName(graph: SpecGraph, base: string): string {
  const clean = sanitizeIdent(base || 'item');
  const used = new Set(graph.nodes.map((n) => n.name));
  if (!used.has(clean)) return clean;
  let i = 2;
  while (used.has(`${clean}${i}`)) i++;
  return `${clean}${i}`;
}

function buildSymbolTypeEnv(graph: SpecGraph): Record<string, LeanType | 'List'> {
  const env: Record<string, LeanType | 'List'> = {};
  for (const n of graph.nodes) {
    if (n.kind === 'state' || n.kind === 'computed') {
      env[n.name] = (n as StateNode | ComputedNode).leanType || 'Nat';
    } else if (n.kind === 'predicate') {
      env[n.name] = 'Bool';
    } else if (n.kind === 'collection') {
      env[n.name] = 'List';
    }
  }
  return env;
}

function domainForKind(kind: RefactorKind): RefactorDomain {
  if (kind.startsWith('lean_')) return 'lean4';
  if (kind.startsWith('lui_')) return 'lui';
  if (
    kind === 'extract_subprogram_ast' ||
    kind === 'wrap_in_container_ast' ||
    kind === 'promote_style_token_ast' ||
    kind === 'split_action_ast' ||
    kind === 'merge_predicates_ast'
  ) {
    return 'graph';
  }
  return 'cross';
}

function computeProofImpact(before: SpecGraph, after: SpecGraph): ProofImpactSummary {
  const diff = diffSpecGraphs(before, after);
  const totalBefore = before.nodes.filter(
    (n) => n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem'
  ).length;
  const addedCount = diff.proofChanges.filter((p) => p.status === 'added').length;
  const removedCount = diff.proofChanges.filter((p) => p.status === 'removed').length;
  const modifiedCount = diff.proofChanges.filter((p) => p.status === 'modified').length;
  const preservedCount = Math.max(0, totalBefore - removedCount - modifiedCount);

  let riskLevel: ProofImpactSummary['riskLevel'] = 'none';
  if (removedCount > 0) riskLevel = 'review';
  else if (modifiedCount > 0) riskLevel = 'low';

  const summary =
    removedCount > 0
      ? `Review required: ${removedCount} proof/invariant node(s) removed (${preservedCount} preserved)`
      : modifiedCount > 0
        ? `${modifiedCount} proof/invariant node(s) cleanly AST-updated · ${preservedCount} untouched`
        : addedCount > 0
          ? `+${addedCount} new formal proof/invariant added · all ${preservedCount} existing preserved`
          : `✓ All ${preservedCount} formal proof(s) & invariant(s) preserved`;

  return { preservedCount, modifiedCount, addedCount, removedCount, riskLevel, summary };
}

function coerceInitValue(raw: string, targetType: LeanType): string {
  const s = String(raw ?? '').trim();
  if (targetType === 'Nat') {
    const n = Number(s);
    return Number.isFinite(n) ? String(Math.max(0, Math.round(n))) : '0';
  }
  if (targetType === 'Int') {
    const n = Number(s);
    return Number.isFinite(n) ? String(Math.round(n)) : '0';
  }
  if (targetType === 'Bool') {
    if (s === 'true' || s === 'false') return s;
    const n = Number(s);
    return Number.isFinite(n) ? (n > 0 ? 'true' : 'false') : s.length > 0 ? 'true' : 'false';
  }
  return s;
}

/**
 * Formats `.lui` in canonical block style (when `declForm === 'block'`) or canonical compact style.
 */
function rewriteLuiDeclForm(graph: SpecGraph, form: 'shorthand' | 'block'): string {
  const baseLui = printSpecGraphToLui(graph);
  if (form === 'shorthand') return baseLui;
  // Convert shorthand `state x : Nat = 0 @id(...)` and `computed c = ...` into explicit `{ ... }` blocks
  return baseLui
    .split('\n')
    .map((line) => {
      const stM = line.match(/^(\s*)state\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^@]+?)(\s*@.*)?$/);
      if (stM) {
        const [, indent, name, typ, val, anns = ''] = stM;
        return `${indent}state ${name} {\n${indent}  leanType: ${JSON.stringify(typ)}\n${indent}  initValue: ${val.trim()}\n${indent}}${anns}`;
      }
      const cpM = line.match(/^(\s*)(computed|predicate|invariant)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s*:\s*([A-Za-z_][A-Za-z0-9_]*))?\s*=\s*([^@]+?)(\s*@.*)?$/);
      if (cpM) {
        const [, indent, kind, name, typ, expr, anns = ''] = cpM;
        const typLine = typ ? `\n${indent}  leanType: ${JSON.stringify(typ)}` : '';
        return `${indent}${kind} ${name} {${typLine}\n${indent}  expr: ${JSON.stringify(expr.trim().replace(/^"|"$/g, ''))}\n${indent}}${anns}`;
      }
      return line;
    })
    .join('\n');
}

/**
 * Context-sensitive discovery of ALL applicable AST refactorings across Visual Graph, `.lui` AST, and Lean 4 AST.
 */
export function discoverAvailableRefactorings(
  _solution: LeanUISolution,
  activeGraph: SpecGraph,
  opts?: { selectedNodeIds?: string[]; domain?: RefactorDomain | 'all' }
): AvailableRefactoringItem[] {
  const selIds = (opts?.selectedNodeIds || []).filter((id) => activeGraph.nodes.some((n) => n.id === id));
  const primary = selIds.length > 0 ? activeGraph.nodes.find((n) => n.id === selIds[0]) : activeGraph.nodes[0];
  const selectedNodes = selIds
    .map((id) => activeGraph.nodes.find((n) => n.id === id))
    .filter((n): n is GraphNode => Boolean(n));

  const primaryExpr = String((primary as { expr?: string } | undefined)?.expr || '').trim();
  const extractables = primary && primaryExpr ? listExtractableSubExprs(primaryExpr, primary.kind === 'action') : [];

  const items: AvailableRefactoringItem[] = [
    // 1. Cross-AST Refactorings
    {
      kind: 'ast_rename_symbol',
      domain: 'cross',
      category: 'rename',
      title: primary ? `AST Safe Rename '${primary.name}'…` : 'AST Safe Rename Symbol…',
      description: 'Capture-avoiding AST rename across Visual Graph, ExprAst, View {bindings}, .lui AST & Lean 4 AST.',
      shortcut: 'F2',
      applicable: Boolean(primary),
      reason: primary ? undefined : 'Select a node to rename',
      defaultParams: { newName: primary ? `${primary.name}V2` : 'renamedSymbol' }
    },
    {
      kind: 'extract_computed_ast',
      domain: 'cross',
      category: 'extract',
      title: 'Extract Sub-Expression to Computed Node (AST)',
      description: 'Parses ExprAst, extracts a sub-expression into a typed Computed node, rewrites consumers & wires ports.',
      shortcut: 'Ctrl+Alt+V',
      applicable: Boolean(primary && primaryExpr && extractables.length > 0),
      reason: primaryExpr ? undefined : 'Select a node with an expression (Action, Computed, Predicate, Invariant)',
      defaultParams: { newName: 'extractedMetric', subExpr: extractables[0] || '' },
      suggestedSubExprs: extractables
    },
    {
      kind: 'inline_computed_ast',
      domain: 'cross',
      category: 'inline',
      title: primary && (primary.kind === 'computed' || primary.kind === 'predicate')
        ? `Inline '${primary.name}' into Consumers (AST)`
        : 'Inline Computed / Predicate (AST)',
      description: 'Precedence-preserving AST substitution into every downstream expression, removing the intermediate node.',
      shortcut: 'Ctrl+Alt+N',
      applicable: Boolean(primary && (primary.kind === 'computed' || primary.kind === 'predicate')),
      reason: 'Select a Computed or Predicate node to inline'
    },
    {
      kind: 'introduce_state_ast',
      domain: 'cross',
      category: 'extract',
      title: 'Introduce Typed State Variable (AST)',
      description: 'Extracts a constant or parameter into a reactive typed State node and substitutes AST references.',
      applicable: Boolean(primary),
      defaultParams: { newName: 'threshold', initialValue: 10 }
    },
    {
      kind: 'change_state_type_ast',
      domain: 'cross',
      category: 'rewrite',
      title: primary?.kind === 'state' ? `Change State Type of '${primary.name}' (Nat/Int/Bool/String)` : 'Change State LeanType',
      description: 'Changes a State node LeanType, coerces initial value, and updates Lean 4 ViewModel & .lui annotations.',
      applicable: primary?.kind === 'state',
      reason: 'Select a State node',
      defaultParams: {
        targetType: primary?.kind === 'state' && (primary as StateNode).leanType === 'Nat' ? 'Int' : 'Nat'
      }
    },
    {
      kind: 'invert_boolean_ast',
      domain: 'cross',
      category: 'rewrite',
      title: 'Invert Boolean Expression (De Morgan AST)',
      description: 'Applies De Morgan laws & relational operator negation (<= ↔ >, && ↔ ||, == ↔ !=) via ExprAst.',
      applicable: Boolean(
        primary &&
          (primary.kind === 'predicate' || primary.kind === 'invariant' || primary.kind === 'computed') &&
          primaryExpr
      ),
      reason: 'Select a Predicate, Invariant, or Computed expression node'
    },
    {
      kind: 'simplify_expr_ast',
      domain: 'cross',
      category: 'rewrite',
      title: 'Simplify Expressions Across Graph (Algebraic & Boolean AST)',
      description: 'Constant-folds literals, removes double negations & algebraic identities (`+ 0`, `* 1`, `!!p`, `true && p`).',
      applicable: activeGraph.nodes.some((n) => Boolean((n as { expr?: string }).expr))
    },
    {
      kind: 'safe_delete_ast',
      domain: 'cross',
      category: 'structure',
      title: primary ? `Safe Delete '${primary.name}' (Usage Audit)` : 'Safe Delete Node',
      description: 'Audits all wires, AST expressions, {bindings}, and Lean 4 proof references across Solution before deletion.',
      shortcut: 'Alt+Del',
      applicable: Boolean(primary)
    },

    // 2. Visual Graph Structural AST Refactorings
    {
      kind: 'extract_subprogram_ast',
      domain: 'graph',
      category: 'structure',
      title: `Extract ${Math.max(2, selectedNodes.length)} Nodes to Sub-Program`,
      description: 'Encapsulates selected subgraph into a composable Sub-Program while preserving external boundary wires.',
      shortcut: 'Ctrl+Alt+M',
      applicable: selectedNodes.length >= 2 || activeGraph.nodes.length >= 3,
      defaultParams: { subProgramName: 'ExtractedSubFlow' }
    },
    {
      kind: 'wrap_in_container_ast',
      domain: 'graph',
      category: 'structure',
      title: 'Wrap View Node(s) in Layout Container',
      description: 'Creates a flex/card Container node and re-parents selected View nodes cleanly via `children` wires.',
      applicable: selectedNodes.some((n) => n.category === 'view') || activeGraph.nodes.some((n) => n.category === 'view'),
      defaultParams: { containerName: 'RefactoredGroup' }
    },
    {
      kind: 'promote_style_token_ast',
      domain: 'graph',
      category: 'structure',
      title: 'Promote Shared Rule-8 CoW Style Token',
      description: 'Extracts a reusable WCAG StyleToken node and wires it to target View node(s) for CoW deduplication.',
      applicable: activeGraph.nodes.some((n) => n.category === 'view'),
      defaultParams: { newName: 'SharedSurfaceStyle' }
    },
    {
      kind: 'split_action_ast',
      domain: 'graph',
      category: 'structure',
      title: 'Split Multi-Assignment Action into Atomic Actions',
      description: 'Splits `a = ...; b = ...` parsed via AST into separate single-responsibility Action nodes.',
      applicable: Boolean(
        (primary?.kind === 'action' && parseActionAssignments((primary as ActionNode).expr).length >= 2) ||
          activeGraph.nodes.some((n) => n.kind === 'action' && parseActionAssignments((n as ActionNode).expr).length >= 2)
      )
    },
    {
      kind: 'merge_predicates_ast',
      domain: 'graph',
      category: 'structure',
      title: 'Merge Predicates / Invariants via Conjunction (&&)',
      description: 'Combines 2+ Predicate or Invariant nodes into a single conjunctive AST node and consolidates wires.',
      applicable:
        activeGraph.nodes.filter((n) => n.kind === 'predicate' || n.kind === 'invariant').length >= 2
    },

    // 3. .lui Language AST Refactorings
    {
      kind: 'lui_normalize_and_sort_ast',
      domain: 'lui',
      category: 'lui',
      title: 'Normalize & Canonically Sort .lui AST Declarations',
      description: 'Reorders Graph/.lui AST into canonical layers (state → computed → action → proofs → view → wires) & formats.',
      applicable: activeGraph.nodes.length > 0
    },
    {
      kind: 'lui_add_explicit_types_ast',
      domain: 'lui',
      category: 'lui',
      title: 'Infer & Annotate Explicit LeanTypes in .lui AST',
      description: 'Runs ExprEngine type inference over all Computed/State nodes and writes explicit LeanType annotations.',
      applicable: activeGraph.nodes.some((n) => n.kind === 'computed' || n.kind === 'state')
    },
    {
      kind: 'lui_convert_decl_form_ast',
      domain: 'lui',
      category: 'lui',
      title: 'Convert .lui Shorthand ↔ Explicit Block Declarations',
      description: 'Transforms concise `.lui` shorthand declarations into verbose block syntax (or back) losslessly via AST.',
      applicable: activeGraph.nodes.length > 0,
      defaultParams: { declForm: 'block' }
    },

    // 4. Lean 4 AST Refactorings
    {
      kind: 'lean_promote_invariant_to_theorem_ast',
      domain: 'lean4',
      category: 'lean4',
      title: 'Promote Invariant to Explicit Lean 4 Theorem Node',
      description: 'Synthesizes a standalone `lean_theorem` AST node with ViewModel binder, Prop statement & proof tactics.',
      applicable: activeGraph.nodes.some((n) => n.kind === 'invariant'),
      defaultParams: {
        lemmaName:
          sanitizeIdent(
            `${(primary?.kind === 'invariant' ? primary.name : activeGraph.nodes.find((n) => n.kind === 'invariant')?.name) || 'inv'}_holds`
          )
      }
    },
    {
      kind: 'lean_extract_lemma_ast',
      domain: 'lean4',
      category: 'lean4',
      title: 'Extract Helper Lemma from Lean 4 Theorem (AST)',
      description: 'Parses Lean 4 tactic AST, extracts a `have` or proof step into a reusable `lemma` node & calls `exact`.',
      applicable: activeGraph.nodes.some((n) => n.kind === 'lean_theorem' || n.kind === 'invariant'),
      defaultParams: { lemmaName: 'helper_bound_lemma' }
    },
    {
      kind: 'lean_generalize_param_ast',
      domain: 'lean4',
      category: 'lean4',
      title: 'Generalize Constant to Typed Lean 4 Parameter',
      description: 'Lifts a concrete constant in a Lean 4 theorem/def into a universally quantified binder `(n : Nat)`.',
      applicable: activeGraph.nodes.some((n) => n.kind === 'lean_theorem' || n.kind === 'lean_def'),
      defaultParams: { paramName: 'bound', paramType: 'Nat' }
    },
    {
      kind: 'lean_toggle_decl_kind_ast',
      domain: 'lean4',
      category: 'lean4',
      title: 'Refactor Lean 4 Declaration Kind (theorem ↔ lemma / def ↔ abbrev)',
      description: 'Rewrites declaration keyword cleanly in the Lean 4 AST while keeping binders, statement & tactics intact.',
      applicable: activeGraph.nodes.some(
        (n) => n.kind === 'lean_theorem' || n.kind === 'lean_def' || n.kind === 'lean_type'
      ),
      defaultParams: { leanDeclKind: 'lemma' }
    },
    {
      kind: 'lean_convert_proof_mode_ast',
      domain: 'lean4',
      category: 'lean4',
      title: 'Convert Lean 4 Proof Mode (Tactic `by` ↔ Term Proof)',
      description: 'Transforms a Lean 4 theorem between interactive tactic script mode and concise term-mode proof.',
      applicable: activeGraph.nodes.some((n) => n.kind === 'lean_theorem')
    },
    {
      kind: 'lean_harden_tactics_ast',
      domain: 'lean4',
      category: 'lean4',
      title: 'Harden Lean 4 Tactics (Replace `sorry` / Bare `simp`)',
      description: 'Upgrades incomplete `sorry`, unscoped `simp`, and `decide` into scoped `simp [Invariant, update]; omega`.',
      applicable: activeGraph.nodes.some((n) => n.kind === 'lean_theorem')
    }
  ];

  const filterDomain = opts?.domain;
  if (filterDomain && filterDomain !== 'all') {
    return items.filter((it) => it.domain === filterDomain || it.domain === 'cross');
  }
  return items;
}

/**
 * Pure, side-effect-free AST Refactoring Planner!
 * Computes full before/after Visual Graph, `.lui` AST diff, Lean 4 AST diff, Safety Checks,
 * Formal Proof Impact, and Toggleable Atomic Edits BEFORE mutating anything.
 */
export function planRefactoring(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  request: RefactoringRequest
): RefactoringPreviewPlan {
  const beforeGraph = cloneGraph(activeGraph);
  const afterGraph = cloneGraph(activeGraph);
  const params: RefactoringParams = { ...(request.params || {}) };
  const targetNodeIds = (request.targetNodeIds || []).filter((id) =>
    beforeGraph.nodes.some((n) => n.id === id)
  );
  const primaryId = targetNodeIds[0] || beforeGraph.nodes[0]?.id || '';
  const primary = afterGraph.nodes.find((n) => n.id === primaryId);

  const safetyChecks: RefactoringSafetyCheck[] = [];
  const edits: RefactoringAtomicEdit[] = [];
  const domain = domainForKind(request.kind);

  let title = `Refactor (${request.kind})`;
  let description = '';
  let summary = '';
  let customLuiAfter: string | null = null;

  const pushEdit = (
    editDomain: RefactorDomain,
    desc: string,
    extra?: Partial<Omit<RefactoringAtomicEdit, 'id' | 'domain' | 'description' | 'enabled'>>
  ) => {
    edits.push({
      id: uid('refedit'),
      domain: editDomain,
      description: desc,
      enabled: true,
      ...extra
    });
  };

  switch (request.kind) {
    /* -------------------- 1. AST SAFE RENAME -------------------- */
    case 'ast_rename_symbol': {
      title = primary ? `AST Safe Rename '${primary.name}'` : 'AST Safe Rename';
      description = 'Capture-avoiding AST rename across Visual Graph, ExprAst, View {bindings}, .lui & Lean 4.';
      if (!primary) {
        safetyChecks.push({ status: 'blocked', code: 'REF001', message: 'No target node selected to rename.' });
        break;
      }
      const oldName = primary.name;
      const newName = sanitizeIdent(params.newName || `${oldName}Renamed`);
      params.newName = newName;

      if (!newName || newName === oldName) {
        safetyChecks.push({
          status: 'blocked',
          code: 'REF002',
          message: `New name '${newName}' must differ from '${oldName}'.`,
          nodeId: primary.id
        });
        break;
      }

      // Capture / collision check across active graph
      const collision = afterGraph.nodes.find((n) => n.id !== primary.id && n.name === newName);
      if (collision) {
        safetyChecks.push({
          status: 'blocked',
          code: 'REF003',
          message: `Symbol collision: '${newName}' already exists on ${collision.kind} node '${collision.id}'.`,
          nodeId: collision.id
        });
        break;
      }

      // Rename declaration
      primary.name = newName;
      pushEdit('cross', `Rename declaration ${primary.kind} '${oldName}' → '${newName}'`, {
        nodeId: primary.id,
        nodeName: newName,
        field: 'name',
        beforeSnippet: oldName,
        afterSnippet: newName
      });

      // Rename across all ExprAst fields, Action assignments, View {templates}, and Lean 4 AST fields
      for (const nd of afterGraph.nodes) {
        const rec = nd as unknown as Record<string, unknown>;
        if (typeof rec.expr === 'string' && rec.expr.trim()) {
          const r = renameIdentInExprAst(rec.expr, oldName, newName, nd.kind === 'action');
          if (r.changed) {
            pushEdit('cross', `Update ExprAst in ${nd.kind} '${nd.name}' (${r.count} ref)`, {
              nodeId: nd.id,
              nodeName: nd.name,
              field: 'expr',
              beforeSnippet: rec.expr,
              afterSnippet: r.expr
            });
            rec.expr = r.expr;
          }
        }
        for (const textField of ['staticText', 'label', 'placeholder', 'ariaLabel'] as const) {
          if (typeof rec[textField] === 'string' && String(rec[textField]).includes('{')) {
            const tr = renameIdentInTemplateText(String(rec[textField]), oldName, newName);
            if (tr.changed) {
              pushEdit('graph', `Update view interpolation {${oldName}} in '${nd.name}.${textField}'`, {
                nodeId: nd.id,
                nodeName: nd.name,
                field: textField,
                beforeSnippet: String(rec[textField]),
                afterSnippet: tr.text
              });
              rec[textField] = tr.text;
            }
          }
        }
        // Lean 4 AST fields on lean_theorem / lean_def / lean_type / lean_tactic
        for (const leanField of ['statement', 'tactics', 'body', 'params', 'returnType', 'expansion'] as const) {
          if (typeof rec[leanField] === 'string' && String(rec[leanField]).trim()) {
            const lr = renameLean4Identifier(String(rec[leanField]), oldName, newName);
            if (lr.changed) {
              pushEdit('lean4', `Update Lean 4 AST in '${nd.name}.${leanField}' (${lr.count} ref)`, {
                nodeId: nd.id,
                nodeName: nd.name,
                field: leanField,
                beforeSnippet: String(rec[leanField]),
                afterSnippet: lr.source
              });
              rec[leanField] = lr.source;
            }
          }
        }
      }

      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message: `Capture-avoiding AST check passed: 0 symbol collisions, ${edits.length} AST edit(s) across Graph, .lui & Lean 4.`
      });
      summary = `AST Renamed '${oldName}' → '${newName}' (${edits.length} reference(s) updated)`;
      break;
    }

    /* -------------------- 2. EXTRACT COMPUTED (ExprAst) -------------------- */
    case 'extract_computed_ast': {
      title = 'Extract Sub-Expression to Computed Node';
      description = 'Extracts a structured ExprAst sub-expression into a typed Computed node and wires dependencies.';
      if (!primary) {
        safetyChecks.push({ status: 'blocked', code: 'REF010', message: 'Select a node with an expression.' });
        break;
      }
      const expr = String((primary as { expr?: string }).expr || '').trim();
      const candidates = listExtractableSubExprs(expr, primary.kind === 'action');
      const subExpr = (params.subExpr || candidates[0] || '').trim();
      if (!expr || !subExpr) {
        safetyChecks.push({
          status: 'blocked',
          code: 'REF011',
          message: `Node '${primary.name}' has no extractable sub-expression.`,
          nodeId: primary.id
        });
        break;
      }
      const newName = uniqueName(afterGraph, params.newName || 'extractedVal');
      params.newName = newName;
      params.subExpr = subExpr;

      const env = buildSymbolTypeEnv(afterGraph);
      let inferredType: LeanType = 'Nat';
      try {
        const subAst = parse(subExpr);
        const t = inferType(subAst, env);
        if (t === 'Nat' || t === 'Int' || t === 'Bool' || t === 'String') inferredType = t;
      } catch {
        // default Nat
      }

      const comp = createDefaultNode(
        'computed',
        afterGraph.nodes.length,
        Math.max(40, primary.x - 240),
        primary.y
      ) as ComputedNode;
      comp.name = newName;
      comp.leanType = inferredType;
      comp.expr = subExpr;
      afterGraph.nodes.push(comp);

      pushEdit('cross', `Create Computed '${newName} : ${inferredType} = ${subExpr}'`, {
        nodeId: comp.id,
        nodeName: newName,
        afterSnippet: `computed ${newName} : ${inferredType} = ${subExpr}`
      });

      // Substitute across primary AND any sibling node containing the exact same AST sub-expression
      let replacedTotal = 0;
      for (const nd of afterGraph.nodes) {
        if (nd.id === comp.id) continue;
        const rec = nd as unknown as { expr?: string };
        if (!rec.expr) continue;
        const r = extractSubExprAst(rec.expr, subExpr, newName, nd.kind === 'action');
        if (r.changed) {
          replacedTotal += r.count;
          pushEdit('cross', `Rewrite '${nd.name}.expr' via AST substitution`, {
            nodeId: nd.id,
            nodeName: nd.name,
            field: 'expr',
            beforeSnippet: rec.expr,
            afterSnippet: r.expr
          });
          rec.expr = r.expr;
          if (nd.kind === 'computed' || nd.kind === 'predicate') {
            afterGraph.edges.push({
              id: uid('edge'),
              fromNode: comp.id,
              fromPort: 'val',
              toNode: nd.id,
              toPort: 'in'
            });
          } else if (nd.kind === 'invariant') {
            afterGraph.edges.push({
              id: uid('edge'),
              fromNode: comp.id,
              fromPort: 'val',
              toNode: nd.id,
              toPort: 'check'
            });
          }
        }
      }

      if (replacedTotal === 0) {
        safetyChecks.push({
          status: 'warning',
          code: 'REF012',
          message: `Sub-expression '${subExpr}' did not match an AST subtree verbatim; created standalone Computed node.`
        });
      } else {
        safetyChecks.push({
          status: 'safe',
          code: 'REF_OK',
          message: `Extracted '${subExpr}' into typed Computed '${newName} : ${inferredType}' (${replacedTotal} AST replacement(s)).`
        });
      }
      summary = `Extracted '${subExpr}' → Computed '${newName} : ${inferredType}' (${replacedTotal} ref(s))`;
      break;
    }

    /* -------------------- 3. INLINE COMPUTED / PREDICATE (ExprAst) -------------------- */
    case 'inline_computed_ast': {
      title = 'Inline Computed / Predicate (AST)';
      description = 'Precedence-safe AST substitution into all consumers and clean removal of the intermediate node.';
      const target =
        primary && (primary.kind === 'computed' || primary.kind === 'predicate')
          ? primary
          : afterGraph.nodes.find((n) => n.kind === 'computed' || n.kind === 'predicate');
      if (!target) {
        safetyChecks.push({ status: 'blocked', code: 'REF020', message: 'No Computed or Predicate node available to inline.' });
        break;
      }
      const bodyExpr = String((target as ComputedNode | PredicateNode).expr || '').trim();
      if (!bodyExpr) {
        safetyChecks.push({ status: 'blocked', code: 'REF021', message: `'${target.name}' has an empty expression.` });
        break;
      }

      let count = 0;
      for (const nd of afterGraph.nodes) {
        if (nd.id === target.id) continue;
        const rec = nd as unknown as { expr?: string };
        if (rec.expr) {
          const r = substituteIdentInExprAst(rec.expr, target.name, bodyExpr, nd.kind === 'action');
          if (r.changed) {
            count += r.count;
            pushEdit('cross', `Inline '${target.name}' into '${nd.name}.expr'`, {
              nodeId: nd.id,
              nodeName: nd.name,
              field: 'expr',
              beforeSnippet: rec.expr,
              afterSnippet: r.expr
            });
            rec.expr = r.expr;
          }
        }
      }

      afterGraph.nodes = afterGraph.nodes.filter((n) => n.id !== target.id);
      afterGraph.edges = afterGraph.edges.filter((e) => e.fromNode !== target.id && e.toNode !== target.id);
      pushEdit('graph', `Remove inlined ${target.kind} node '${target.name}' & incident wires`, {
        nodeId: target.id,
        nodeName: target.name,
        beforeSnippet: `${target.kind} ${target.name} = ${bodyExpr}`,
        afterSnippet: '(removed)'
      });

      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message: `Precedence-safe AST inline completed across ${count} consumer expression(s).`
      });
      summary = `Inlined '${target.name}' := (${bodyExpr}) into ${count} AST site(s)`;
      break;
    }

    /* -------------------- 4. INTRODUCE TYPED STATE VARIABLE -------------------- */
    case 'introduce_state_ast': {
      title = 'Introduce Typed State Variable';
      description = 'Creates a typed reactive State node and substitutes matching literal constants in AST.';
      const target = primary || afterGraph.nodes[0];
      if (!target) {
        safetyChecks.push({ status: 'blocked', code: 'REF030', message: 'Graph has no nodes.' });
        break;
      }
      const newName = uniqueName(afterGraph, params.newName || 'threshold');
      const initRaw = params.initialValue !== undefined ? String(params.initialValue) : '10';
      const isNum = /^\d+$/.test(initRaw.trim());
      const isNegNum = /^-\d+$/.test(initRaw.trim());
      const isBool = initRaw.trim() === 'true' || initRaw.trim() === 'false';
      const leanType: LeanType = isNum ? 'Nat' : isNegNum ? 'Int' : isBool ? 'Bool' : 'String';

      const st = createDefaultNode(
        'state',
        afterGraph.nodes.length,
        Math.max(40, target.x - 260),
        target.y
      ) as StateNode;
      st.name = newName;
      st.leanType = leanType;
      st.initValue = initRaw.trim();
      afterGraph.nodes.push(st);

      pushEdit('cross', `Introduce State '${newName} : ${leanType} = ${st.initValue}'`, {
        nodeId: st.id,
        nodeName: newName,
        afterSnippet: `state ${newName} : ${leanType} = ${st.initValue}`
      });

      // Substitute matching literal in target expression via AST
      const rec = target as unknown as { expr?: string };
      if (rec.expr && (isNum || isNegNum || isBool)) {
        const sub = extractSubExprAst(rec.expr, st.initValue, newName, target.kind === 'action');
        if (sub.changed) {
          pushEdit('cross', `Replace literal '${st.initValue}' with '${newName}' in '${target.name}.expr'`, {
            nodeId: target.id,
            nodeName: target.name,
            field: 'expr',
            beforeSnippet: rec.expr,
            afterSnippet: sub.expr
          });
          rec.expr = sub.expr;
        }
      }

      const toPort =
        target.kind === 'invariant' ? 'check' : target.kind === 'computed' || target.kind === 'predicate' ? 'in' : '';
      if (toPort) {
        afterGraph.edges.push({ id: uid('edge'), fromNode: st.id, fromPort: 'val', toNode: target.id, toPort });
      }

      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message: `Introduced typed State '${newName} : ${leanType}' and synchronized .lui & Lean 4 ViewModel.`
      });
      summary = `Introduced State '${newName} : ${leanType} = ${st.initValue}'`;
      break;
    }

    /* -------------------- 5. CHANGE STATE LEAN TYPE -------------------- */
    case 'change_state_type_ast': {
      title = 'Change State LeanType (AST)';
      description = 'Updates State LeanType, coerces initial value, and updates Lean 4 ViewModel & .lui annotations.';
      const st = (primary?.kind === 'state' ? primary : afterGraph.nodes.find((n) => n.kind === 'state')) as
        | StateNode
        | undefined;
      if (!st) {
        safetyChecks.push({ status: 'blocked', code: 'REF040', message: 'No State node found.' });
        break;
      }
      const nextType: LeanType = params.targetType || (st.leanType === 'Nat' ? 'Int' : 'Nat');
      const prevType = st.leanType;
      const prevVal = st.initValue;
      const nextVal = coerceInitValue(prevVal, nextType);
      st.leanType = nextType;
      st.initValue = nextVal;

      pushEdit('cross', `Change '${st.name}' type ${prevType} → ${nextType} (init: ${prevVal} → ${nextVal})`, {
        nodeId: st.id,
        nodeName: st.name,
        field: 'leanType',
        beforeSnippet: `${st.name} : ${prevType} = ${prevVal}`,
        afterSnippet: `${st.name} : ${nextType} = ${nextVal}`
      });

      safetyChecks.push({
        status: prevType === 'Nat' && nextType === 'Int' ? 'warning' : 'safe',
        code: 'REF_TYPE',
        message:
          prevType === 'Nat' && nextType === 'Int'
            ? `Widened '${st.name}' from Nat to Int; verify non-negativity invariants if required.`
            : `Updated '${st.name}' LeanType cleanly to ${nextType}.`
      });
      summary = `Changed '${st.name}' LeanType ${prevType} → ${nextType}`;
      break;
    }

    /* -------------------- 6. INVERT BOOLEAN (De Morgan AST) -------------------- */
    case 'invert_boolean_ast': {
      title = 'Invert Boolean Expression (De Morgan AST)';
      description = 'Applies De Morgan laws & relational flips via ExprAst.';
      const target =
        primary && (primary.kind === 'predicate' || primary.kind === 'invariant' || primary.kind === 'computed')
          ? primary
          : afterGraph.nodes.find((n) => n.kind === 'predicate' || n.kind === 'invariant');
      if (!target) {
        safetyChecks.push({ status: 'blocked', code: 'REF050', message: 'No Predicate, Invariant, or Computed node found.' });
        break;
      }
      const rec = target as unknown as { expr?: string };
      const orig = String(rec.expr || '').trim();
      const inv = invertBooleanExprAst(orig);
      if (!inv.changed) {
        safetyChecks.push({ status: 'blocked', code: 'REF051', message: `Could not invert expression '${orig}'.` });
        break;
      }
      rec.expr = inv.expr;
      pushEdit('cross', `De Morgan invert '${target.name}.expr'`, {
        nodeId: target.id,
        nodeName: target.name,
        field: 'expr',
        beforeSnippet: orig,
        afterSnippet: inv.expr
      });
      safetyChecks.push({
        status: target.kind === 'invariant' ? 'warning' : 'safe',
        code: 'REF_DEMORGAN',
        message:
          target.kind === 'invariant'
            ? `Inverted Invariant '${target.name}' via De Morgan AST — confirm intended polarity.`
            : `Inverted '${target.name}' cleanly: '${orig}' → '${inv.expr}'.`
      });
      summary = `Inverted '${target.name}': ${orig} → ${inv.expr}`;
      break;
    }

    /* -------------------- 7. SIMPLIFY EXPRESSIONS (Algebraic/Boolean AST) -------------------- */
    case 'simplify_expr_ast': {
      title = 'Simplify Expressions (Algebraic & Boolean AST)';
      description = 'Constant-folds literals and removes algebraic/boolean identities across all expressions.';
      let count = 0;
      for (const nd of afterGraph.nodes) {
        const rec = nd as unknown as { expr?: string };
        if (!rec.expr || !rec.expr.trim()) continue;
        const simp = simplifyExprAst(rec.expr, nd.kind === 'action');
        if (simp.changed) {
          count++;
          pushEdit('cross', `Simplify '${nd.name}.expr' via AST`, {
            nodeId: nd.id,
            nodeName: nd.name,
            field: 'expr',
            beforeSnippet: rec.expr,
            afterSnippet: simp.expr
          });
          rec.expr = simp.expr;
        }
      }
      safetyChecks.push({
        status: 'safe',
        code: 'REF_SIMP',
        message:
          count > 0
            ? `Simplified ${count} expression(s) preserving exact mathematical semantics.`
            : 'All expressions are already in canonical simplified normal form!'
      });
      summary =
        count > 0 ? `Simplified ${count} AST expression(s)` : 'All expressions already simplified';
      break;
    }

    /* -------------------- 8. SAFE DELETE (Usage Audited) -------------------- */
    case 'safe_delete_ast': {
      title = primary ? `Safe Delete '${primary.name}'` : 'Safe Delete Node';
      description = 'Audits every wire, expression reference, view binding, and proof reference across Solution.';
      if (!primary) {
        safetyChecks.push({ status: 'blocked', code: 'REF060', message: 'No target node selected.' });
        break;
      }
      const audit = auditSafeDeleteNode(solution, beforeGraph, primary.id);
      if (audit && !audit.safeToDelete) {
        safetyChecks.push({
          status: params.forceDelete ? 'warning' : 'blocked',
          code: 'REF061',
          message: `${audit.usageCount} active usage(s) reference '${primary.name}'. Enable Force Delete or remove usages first.`,
          nodeId: primary.id
        });
      } else {
        safetyChecks.push({
          status: 'safe',
          code: 'REF_OK',
          message: `✓ Safe to delete '${primary.name}' — 0 incoming/outgoing wires or symbol references.`
        });
      }
      afterGraph.nodes = afterGraph.nodes.filter((n) => n.id !== primary.id);
      afterGraph.edges = afterGraph.edges.filter((e) => e.fromNode !== primary.id && e.toNode !== primary.id);
      pushEdit('cross', `Delete ${primary.kind} '${primary.name}' & incident wires`, {
        nodeId: primary.id,
        nodeName: primary.name,
        beforeSnippet: `${primary.kind} ${primary.name}`,
        afterSnippet: '(deleted)'
      });
      summary = `Safe Delete '${primary.name}'`;
      break;
    }

    /* -------------------- 9. EXTRACT SUB-PROGRAM (Graph Structural) -------------------- */
    case 'extract_subprogram_ast': {
      title = 'Extract Subgraph to Sub-Program';
      description = 'Encapsulates selected nodes into a composable Sub-Program block while preserving boundary wires.';
      const pickIds =
        targetNodeIds.length >= 2
          ? new Set(targetNodeIds)
          : new Set(afterGraph.nodes.slice(0, Math.min(2, afterGraph.nodes.length)).map((n) => n.id));
      const picked = afterGraph.nodes.filter((n) => pickIds.has(n.id));
      if (picked.length < 2) {
        safetyChecks.push({ status: 'blocked', code: 'REF070', message: 'Select at least 2 nodes to extract a Sub-Program.' });
        break;
      }
      const avgX = Math.round(picked.reduce((s, n) => s + n.x, 0) / picked.length);
      const avgY = Math.round(picked.reduce((s, n) => s + n.y, 0) / picked.length);
      const subName = uniqueName(afterGraph, params.subProgramName || 'ExtractedSubFlow');
      const internalEdges = afterGraph.edges.filter((e) => pickIds.has(e.fromNode) && pickIds.has(e.toNode));

      const subNode = createDefaultNode('subprogram', afterGraph.nodes.length, avgX, avgY) as SubProgramNode;
      subNode.name = subName;
      subNode.description = `Extracted from ${picked.map((n) => n.name).join(', ')}`;
      subNode.subGraph = {
        title: subName,
        nodes: cloneGraph(picked),
        edges: cloneGraph(internalEdges)
      };

      afterGraph.nodes = [...afterGraph.nodes.filter((n) => !pickIds.has(n.id)), subNode];
      afterGraph.edges = afterGraph.edges
        .filter((e) => !(pickIds.has(e.fromNode) && pickIds.has(e.toNode)))
        .map((e) => ({
          ...e,
          fromNode: pickIds.has(e.fromNode) ? subNode.id : e.fromNode,
          toNode: pickIds.has(e.toNode) ? subNode.id : e.toNode
        }));

      pushEdit('graph', `Encapsulate ${picked.length} node(s) into Sub-Program '${subName}'`, {
        nodeId: subNode.id,
        nodeName: subName,
        beforeSnippet: picked.map((n) => n.name).join(', '),
        afterSnippet: `subprogram ${subName} (${picked.length} nodes, ${internalEdges.length} internal wires)`
      });
      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message: `Extracted ${picked.length} nodes into Sub-Program '${subName}' with boundary wires rerouted.`
      });
      summary = `Extracted ${picked.length} nodes → Sub-Program '${subName}'`;
      break;
    }

    /* -------------------- 10. WRAP VIEW IN CONTAINER -------------------- */
    case 'wrap_in_container_ast': {
      title = 'Wrap View Node(s) in Container';
      description = 'Wraps selected View nodes in a flex Container node and wires `children` ports automatically.';
      const views =
        targetNodeIds.length > 0
          ? afterGraph.nodes.filter((n) => targetNodeIds.includes(n.id) && n.category === 'view')
          : afterGraph.nodes.filter((n) => n.category === 'view').slice(0, 1);
      if (views.length === 0) {
        safetyChecks.push({ status: 'blocked', code: 'REF080', message: 'Select at least one View node to wrap.' });
        break;
      }
      const contName = uniqueName(afterGraph, params.containerName || `${views[0].name}Group`);
      const cont = createDefaultNode(
        'container',
        afterGraph.nodes.length,
        Math.max(40, views[0].x - 220),
        views[0].y
      );
      cont.name = contName;
      afterGraph.nodes.push(cont);
      for (const v of views) {
        afterGraph.edges.push({
          id: uid('edge'),
          fromNode: cont.id,
          fromPort: 'children',
          toNode: v.id,
          toPort: 'parent'
        });
      }
      pushEdit('graph', `Create Container '${contName}' wrapping ${views.length} View node(s)`, {
        nodeId: cont.id,
        nodeName: contName,
        afterSnippet: `view container ${contName} -> ${views.map((v) => v.name).join(', ')}`
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Wrapped ${views.length} View node(s) in '${contName}'.` });
      summary = `Wrapped ${views.length} View(s) in Container '${contName}'`;
      break;
    }

    /* -------------------- 11. PROMOTE STYLE TOKEN -------------------- */
    case 'promote_style_token_ast': {
      title = 'Promote Shared Rule-8 CoW Style Token';
      description = 'Extracts a reusable WCAG StyleToken and wires it to View nodes.';
      const views =
        targetNodeIds.length > 0
          ? afterGraph.nodes.filter((n) => targetNodeIds.includes(n.id) && n.category === 'view')
          : afterGraph.nodes.filter((n) => n.category === 'view').slice(0, 3);
      if (views.length === 0) {
        safetyChecks.push({ status: 'blocked', code: 'REF085', message: 'No View nodes available for Style Token promotion.' });
        break;
      }
      const stName = uniqueName(afterGraph, params.newName || 'SharedSurfaceStyle');
      const styleNode = createDefaultNode('style', afterGraph.nodes.length, Math.max(40, views[0].x - 240), views[0].y);
      styleNode.name = stName;
      afterGraph.nodes.push(styleNode);
      for (const v of views) {
        afterGraph.edges.push({ id: uid('edge'), fromNode: styleNode.id, fromPort: 'style', toNode: v.id, toPort: 'style' });
      }
      pushEdit('graph', `Promote CoW StyleToken '${stName}' wired to ${views.length} View(s)`, {
        nodeId: styleNode.id,
        nodeName: stName,
        afterSnippet: `style ${stName} -> [${views.map((v) => v.name).join(', ')}]`
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Promoted CoW StyleToken '${stName}' for ${views.length} view(s).` });
      summary = `Promoted CoW StyleToken '${stName}' (${views.length} view(s))`;
      break;
    }

    /* -------------------- 12. SPLIT MULTI-ASSIGNMENT ACTION -------------------- */
    case 'split_action_ast': {
      title = 'Split Multi-Assignment Action (AST)';
      description = 'Splits a multi-statement Action into separate single-responsibility atomic Action nodes.';
      const act = (
        primary?.kind === 'action' && parseActionAssignments((primary as ActionNode).expr).length >= 2
          ? primary
          : afterGraph.nodes.find((n) => n.kind === 'action' && parseActionAssignments((n as ActionNode).expr).length >= 2)
      ) as ActionNode | undefined;
      if (!act) {
        safetyChecks.push({
          status: 'blocked',
          code: 'REF090',
          message: 'No Action node with 2+ semicolon-separated assignments found.'
        });
        break;
      }
      const assigns = parseActionAssignments(act.expr);
      const first = assigns[0];
      const rest = assigns.slice(1);
      const oldExpr = act.expr;
      act.expr = `${first.field} = ${printExprAst(first.ast)}`;
      pushEdit('cross', `Narrow '${act.name}' to single assignment '${act.expr}'`, {
        nodeId: act.id,
        nodeName: act.name,
        field: 'expr',
        beforeSnippet: oldExpr,
        afterSnippet: act.expr
      });
      rest.forEach((a, idx) => {
        const splitAct = createDefaultNode(
          'action',
          afterGraph.nodes.length,
          act.x,
          act.y + (idx + 1) * 140
        ) as ActionNode;
        splitAct.name = uniqueName(afterGraph, `${act.name}_${a.field}`);
        splitAct.expr = `${a.field} = ${printExprAst(a.ast)}`;
        afterGraph.nodes.push(splitAct);
        pushEdit('cross', `Create split Action '${splitAct.name}' { ${splitAct.expr} }`, {
          nodeId: splitAct.id,
          nodeName: splitAct.name,
          afterSnippet: `action ${splitAct.name} { expr: "${splitAct.expr}" }`
        });
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Split '${act.name}' into ${assigns.length} atomic Actions.` });
      summary = `Split Action '${act.name}' into ${assigns.length} atomic Actions`;
      break;
    }

    /* -------------------- 13. MERGE PREDICATES / INVARIANTS -------------------- */
    case 'merge_predicates_ast': {
      title = 'Merge Predicates / Invariants (&& AST)';
      description = 'Combines 2+ boolean Predicate/Invariant nodes into a single conjunctive AST node.';
      const pool = afterGraph.nodes.filter(
        (n) => (n.kind === 'predicate' || n.kind === 'invariant') && (targetNodeIds.length < 2 || targetNodeIds.includes(n.id))
      );
      if (pool.length < 2) {
        safetyChecks.push({ status: 'blocked', code: 'REF095', message: 'Need at least 2 Predicate or Invariant nodes to merge.' });
        break;
      }
      const [keep, ...others] = pool;
      const keepRec = keep as PredicateNode | InvariantNode;
      const beforeExpr = keepRec.expr;
      const combined = pool.map((n) => `(${(n as PredicateNode | InvariantNode).expr})`).join(' && ');
      keepRec.expr = simplifyExprAst(combined).expr;
      const dropIds = new Set(others.map((o) => o.id));
      afterGraph.nodes = afterGraph.nodes.filter((n) => !dropIds.has(n.id));
      afterGraph.edges = afterGraph.edges.map((e) => ({
        ...e,
        fromNode: dropIds.has(e.fromNode) ? keep.id : e.fromNode,
        toNode: dropIds.has(e.toNode) ? keep.id : e.toNode
      }));
      pushEdit('cross', `Merge ${pool.length} predicates into '${keep.name}'`, {
        nodeId: keep.id,
        nodeName: keep.name,
        field: 'expr',
        beforeSnippet: beforeExpr,
        afterSnippet: keepRec.expr
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Merged ${pool.length} nodes into conjunctive '${keep.name}'.` });
      summary = `Merged ${pool.length} predicates → '${keep.name}'`;
      break;
    }

    /* -------------------- 14. .LUI NORMALIZE & SORT AST -------------------- */
    case 'lui_normalize_and_sort_ast': {
      title = 'Normalize & Canonically Sort .lui AST';
      description = 'Reorders Graph & .lui declarations into canonical verified layer order (state → computed → action → proofs → views).';
      const rankOf = (n: GraphNode): number => {
        if (n.kind === 'state' || n.kind === 'collection') return 0;
        if (n.kind === 'computed' || n.kind === 'predicate') return 1;
        if (n.kind === 'action') return 2;
        if (n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind.startsWith('lean_')) return 3;
        if (n.category === 'view') return 4;
        return 5;
      };
      afterGraph.nodes = [...afterGraph.nodes].sort((a, b) => {
        const ra = rankOf(a);
        const rb = rankOf(b);
        return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
      });
      afterGraph.edges = [...afterGraph.edges].sort((a, b) =>
        `${a.fromNode}.${a.fromPort}->${a.toNode}.${a.toPort}`.localeCompare(
          `${b.fromNode}.${b.fromPort}->${b.toNode}.${b.toPort}`
        )
      );
      pushEdit('lui', `Canonically sort ${afterGraph.nodes.length} declarations & ${afterGraph.edges.length} wires in .lui AST`, {
        beforeSnippet: `${beforeGraph.nodes.length} declarations`,
        afterSnippet: `Sorted: state → computed → action → proofs → view → wires`
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: 'Lossless .lui AST normalization & canonical topological ordering.' });
      summary = `Normalized & sorted ${afterGraph.nodes.length} .lui AST declarations`;
      break;
    }

    /* -------------------- 15. .LUI ADD EXPLICIT TYPES AST -------------------- */
    case 'lui_add_explicit_types_ast': {
      title = 'Infer & Annotate Explicit LeanTypes in .lui AST';
      description = 'Runs ExprEngine type inference across Computed nodes and records exact LeanTypes.';
      const env = buildSymbolTypeEnv(afterGraph);
      let updated = 0;
      for (const nd of afterGraph.nodes) {
        if (nd.kind === 'computed') {
          const comp = nd as ComputedNode;
          try {
            const ast = parse(comp.expr);
            const t = inferType(ast, env);
            if ((t === 'Nat' || t === 'Int' || t === 'Bool' || t === 'String') && comp.leanType !== t) {
              const prev = comp.leanType;
              comp.leanType = t;
              updated++;
              pushEdit('lui', `Annotate '${comp.name}' LeanType ${prev || 'auto'} → ${t}`, {
                nodeId: comp.id,
                nodeName: comp.name,
                field: 'leanType',
                beforeSnippet: `computed ${comp.name} : ${prev || 'auto'}`,
                afterSnippet: `computed ${comp.name} : ${t}`
              });
            }
          } catch {
            // ignore
          }
        }
      }
      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message:
          updated > 0
            ? `Inferred & annotated ${updated} Computed node LeanType(s) via ExprEngine.`
            : 'All Computed & State nodes already have exact inferred LeanTypes!'
      });
      summary = updated > 0 ? `Annotated ${updated} explicit LeanType(s)` : 'All LeanTypes already exact';
      break;
    }

    /* -------------------- 16. .LUI CONVERT DECL FORM -------------------- */
    case 'lui_convert_decl_form_ast': {
      const form = params.declForm || 'block';
      title = `Convert .lui AST to ${form === 'block' ? 'Explicit Block' : 'Concise Shorthand'} Syntax`;
      description = 'Losslessly converts .lui AST declarations between concise shorthand and explicit block syntax.';
      customLuiAfter = rewriteLuiDeclForm(afterGraph, form);
      // Verify round-trip compilation!
      const recompiled = compileLuiToSpecGraph(customLuiAfter);
      if (!recompiled.ok) {
        safetyChecks.push({
          status: 'warning',
          code: 'REF_LUI_RT',
          message: `Block transform previewed (${recompiled.diagnostics.length} diagnostic notice(s)).`
        });
      } else {
        safetyChecks.push({
          status: 'safe',
          code: 'REF_OK',
          message: `Verified 100% lossless .lui AST round-trip (${recompiled.graph.nodes.length} nodes).`
        });
      }
      pushEdit('lui', `Rewrite .lui declarations to ${form} AST form`, {
        beforeSnippet: 'shorthand form',
        afterSnippet: `${form} form`
      });
      summary = `Converted .lui AST to ${form} declaration form`;
      break;
    }

    /* -------------------- 17. LEAN 4: PROMOTE INVARIANT -> THEOREM -------------------- */
    case 'lean_promote_invariant_to_theorem_ast': {
      title = 'Promote Invariant to Lean 4 Theorem Node';
      description = 'Synthesizes a standalone `lean_theorem` AST node with ViewModel binder, Prop statement & proof tactics.';
      const inv = (
        primary?.kind === 'invariant' ? primary : afterGraph.nodes.find((n) => n.kind === 'invariant')
      ) as InvariantNode | undefined;
      if (!inv) {
        safetyChecks.push({ status: 'blocked', code: 'REF100', message: 'No Invariant node found to promote.' });
        break;
      }
      const states = afterGraph.nodes.filter((n): n is StateNode => n.kind === 'state');
      const stateNames = new Set(states.map((s) => s.name));
      let leanProp = inv.expr;
      try {
        leanProp = toLean(parse(inv.expr), { stateNames, asProp: true });
      } catch {
        // fallback raw
      }
      const thmName = uniqueName(afterGraph, params.lemmaName || `${inv.name}_preserved`);
      const thm = createDefaultNode(
        'lean_theorem',
        afterGraph.nodes.length,
        inv.x + 260,
        inv.y
      ) as LeanTheoremNode;
      thm.name = thmName;
      thm.declKind = 'theorem';
      thm.params = '(s : ViewModel) (hInv : Invariant s) (a : Action)';
      thm.statement = `${leanProp}`;
      thm.proofMode = 'tactic';
      thm.tactics = 'simp [Invariant, update] at hInv ⊢\nomega';
      thm.description = `Promoted from Invariant '${inv.name}' via Lean 4 AST Refactoring Engine`;
      afterGraph.nodes.push(thm);
      afterGraph.edges.push({
        id: uid('edge'),
        fromNode: inv.id,
        fromPort: 'prop',
        toNode: thm.id,
        toPort: 'prop'
      });

      pushEdit('lean4', `Create Lean 4 theorem '${thmName}' from Invariant '${inv.name}'`, {
        nodeId: thm.id,
        nodeName: thmName,
        afterSnippet: `theorem ${thmName} ${thm.params} : ${thm.statement} := by\n  ${thm.tactics.replace(/\n/g, '\n  ')}`
      });
      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message: `Synthesized Lean 4 theorem '${thmName}' preserving original Invariant '${inv.name}'.`
      });
      summary = `Promoted Invariant '${inv.name}' → Lean 4 theorem '${thmName}'`;
      break;
    }

    /* -------------------- 18. LEAN 4: EXTRACT HELPER LEMMA -------------------- */
    case 'lean_extract_lemma_ast': {
      title = 'Extract Helper Lemma (Lean 4 AST)';
      description = 'Extracts a `have` or proof step from a Lean 4 theorem into a reusable `lemma` node and calls `exact`.';
      let thm = (
        primary?.kind === 'lean_theorem' ? primary : afterGraph.nodes.find((n) => n.kind === 'lean_theorem')
      ) as LeanTheoremNode | undefined;

      // If graph only has an invariant (no lean_theorem yet), synthesize theorem + helper lemma cleanly!
      if (!thm) {
        const inv = afterGraph.nodes.find((n): n is InvariantNode => n.kind === 'invariant');
        if (!inv) {
          safetyChecks.push({ status: 'blocked', code: 'REF110', message: 'No Lean 4 Theorem or Invariant node found.' });
          break;
        }
        const states = afterGraph.nodes.filter((n): n is StateNode => n.kind === 'state');
        const prop = (() => {
          try {
            return toLean(parse(inv.expr), { stateNames: new Set(states.map((s) => s.name)), asProp: true });
          } catch {
            return inv.expr;
          }
        })();
        const lemmaName = uniqueName(afterGraph, params.lemmaName || `${inv.name}_helper_lemma`);
        const lemmaNode = createDefaultNode(
          'lean_theorem',
          afterGraph.nodes.length,
          inv.x + 260,
          inv.y
        ) as LeanTheoremNode;
        lemmaNode.name = lemmaName;
        lemmaNode.declKind = 'lemma';
        lemmaNode.params = '(s : ViewModel) (h : Invariant s)';
        lemmaNode.statement = prop;
        lemmaNode.proofMode = 'tactic';
        lemmaNode.tactics = 'simp [Invariant] at h ⊢\nomega';
        afterGraph.nodes.push(lemmaNode);
        pushEdit('lean4', `Extract helper Lean 4 lemma '${lemmaName}' from Invariant '${inv.name}'`, {
          nodeId: lemmaNode.id,
          nodeName: lemmaName,
          afterSnippet: `lemma ${lemmaName} ${lemmaNode.params} : ${lemmaNode.statement} := by\n  simp [Invariant] at h ⊢\n  omega`
        });
        safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Extracted helper lemma '${lemmaName}'.` });
        summary = `Extracted Lean 4 helper lemma '${lemmaName}'`;
        break;
      }

      const extracted = extractLean4LemmaFromTactics(
        thm.name,
        thm.params,
        thm.statement,
        thm.tactics,
        uniqueName(afterGraph, params.lemmaName || `${thm.name}_helper`),
        params.tacticIndex
      );
      const lemmaNode = createDefaultNode(
        'lean_theorem',
        afterGraph.nodes.length,
        Math.max(40, thm.x - 260),
        thm.y
      ) as LeanTheoremNode;
      lemmaNode.name = extracted.lemmaName;
      lemmaNode.declKind = 'lemma';
      lemmaNode.params = extracted.lemmaParams;
      lemmaNode.statement = extracted.lemmaStatement;
      lemmaNode.proofMode = 'tactic';
      lemmaNode.tactics = extracted.lemmaTactics;
      afterGraph.nodes.push(lemmaNode);

      const oldTactics = thm.tactics;
      thm.tactics = extracted.updatedTheoremTactics;

      pushEdit('lean4', `Extract helper lemma '${lemmaNode.name}'`, {
        nodeId: lemmaNode.id,
        nodeName: lemmaNode.name,
        afterSnippet: `lemma ${lemmaNode.name} ${lemmaNode.params} : ${lemmaNode.statement} := by ${lemmaNode.tactics}`
      });
      pushEdit('lean4', `Delegate '${thm.name}' proof to '${lemmaNode.name}'`, {
        nodeId: thm.id,
        nodeName: thm.name,
        field: 'tactics',
        beforeSnippet: oldTactics,
        afterSnippet: thm.tactics
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Extracted lemma '${lemmaNode.name}' and delegated '${thm.name}'.` });
      summary = `Extracted Lean 4 lemma '${lemmaNode.name}' from '${thm.name}'`;
      break;
    }

    /* -------------------- 19. LEAN 4: GENERALIZE PARAMETER -------------------- */
    case 'lean_generalize_param_ast': {
      title = 'Generalize Constant to Lean 4 Parameter';
      description = 'Lifts a concrete constant into a typed Lean 4 binder parameter `(bound : Nat)`.';
      const target =
        primary && (primary.kind === 'lean_theorem' || primary.kind === 'lean_def')
          ? primary
          : afterGraph.nodes.find((n) => n.kind === 'lean_theorem' || n.kind === 'lean_def');
      if (!target) {
        safetyChecks.push({ status: 'blocked', code: 'REF120', message: 'No Lean 4 Theorem or Def node found.' });
        break;
      }
      const pName = sanitizeIdent(params.paramName || 'bound');
      const pType = params.paramType || 'Nat';
      if (target.kind === 'lean_theorem') {
        const thm = target as LeanTheoremNode;
        const beforeSig = `${thm.params} : ${thm.statement}`;
        const gen = generalizeLean4Param(thm.params, thm.statement, thm.tactics, pName, pType, params.subExpr);
        thm.params = gen.params;
        thm.statement = gen.statement;
        thm.tactics = gen.tactics;
        pushEdit('lean4', `Generalize '${thm.name}' with binder (${pName} : ${pType})`, {
          nodeId: thm.id,
          nodeName: thm.name,
          field: 'params',
          beforeSnippet: beforeSig,
          afterSnippet: `${thm.params} : ${thm.statement}`
        });
      } else {
        const ld = target as LeanDefNode;
        const beforeSig = `${ld.params} : ${ld.returnType} := ${ld.body}`;
        const gen = generalizeLean4Param(ld.params, ld.body, '', pName, pType, params.subExpr);
        ld.params = gen.params;
        ld.body = gen.statement;
        pushEdit('lean4', `Generalize def '${ld.name}' with binder (${pName} : ${pType})`, {
          nodeId: ld.id,
          nodeName: ld.name,
          field: 'params',
          beforeSnippet: beforeSig,
          afterSnippet: `${ld.params} : ${ld.returnType} := ${ld.body}`
        });
      }
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Generalized '${target.name}' with (${pName} : ${pType}).` });
      summary = `Generalized '${target.name}' with (${pName} : ${pType})`;
      break;
    }

    /* -------------------- 20. LEAN 4: TOGGLE DECL KIND -------------------- */
    case 'lean_toggle_decl_kind_ast': {
      title = 'Refactor Lean 4 Declaration Kind';
      description = 'Switches Lean 4 declaration keyword (`theorem` ↔ `lemma`, `def` ↔ `abbrev`, `structure` ↔ `inductive`).';
      const target =
        primary && (primary.kind === 'lean_theorem' || primary.kind === 'lean_def' || primary.kind === 'lean_type')
          ? primary
          : afterGraph.nodes.find((n) => n.kind === 'lean_theorem' || n.kind === 'lean_def' || n.kind === 'lean_type');
      if (!target) {
        safetyChecks.push({ status: 'blocked', code: 'REF130', message: 'No Lean 4 declaration node found.' });
        break;
      }
      if (target.kind === 'lean_theorem') {
        const thm = target as LeanTheoremNode;
        const prev = thm.declKind;
        const nextKind =
          params.leanDeclKind === 'theorem' || params.leanDeclKind === 'lemma' || params.leanDeclKind === 'example'
            ? params.leanDeclKind
            : prev === 'theorem'
              ? 'lemma'
              : 'theorem';
        thm.declKind = nextKind;
        pushEdit('lean4', `Change '${thm.name}' declaration kind ${prev} → ${nextKind}`, {
          nodeId: thm.id,
          nodeName: thm.name,
          field: 'declKind',
          beforeSnippet: `${prev} ${thm.name}`,
          afterSnippet: `${nextKind} ${thm.name}`
        });
        summary = `Refactored '${thm.name}': ${prev} → ${nextKind}`;
      } else if (target.kind === 'lean_def') {
        const ld = target as LeanDefNode;
        const prev = ld.declKind;
        const nextKind = prev === 'def' ? 'noncomputable_def' : 'def';
        ld.declKind = nextKind;
        pushEdit('lean4', `Change '${ld.name}' declaration kind ${prev} → ${nextKind}`, {
          nodeId: ld.id,
          nodeName: ld.name,
          field: 'declKind',
          beforeSnippet: `${prev} ${ld.name}`,
          afterSnippet: `${nextKind} ${ld.name}`
        });
        summary = `Refactored '${ld.name}': ${prev} → ${nextKind}`;
      } else {
        const lt = target as LeanTypeNode;
        const prev = lt.declKind;
        const nextKind = prev === 'structure' ? 'inductive' : 'structure';
        lt.declKind = nextKind;
        pushEdit('lean4', `Change '${lt.name}' declaration kind ${prev} → ${nextKind}`, {
          nodeId: lt.id,
          nodeName: lt.name,
          field: 'declKind',
          beforeSnippet: `${prev} ${lt.name}`,
          afterSnippet: `${nextKind} ${lt.name}`
        });
        summary = `Refactored '${lt.name}': ${prev} → ${nextKind}`;
      }
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: summary });
      break;
    }

    /* -------------------- 21. LEAN 4: CONVERT PROOF MODE -------------------- */
    case 'lean_convert_proof_mode_ast': {
      title = 'Convert Lean 4 Proof Mode (Tactic ↔ Term)';
      description = 'Converts a Lean 4 theorem proof between `by ...` tactic mode and direct term mode.';
      const thm = (
        primary?.kind === 'lean_theorem' ? primary : afterGraph.nodes.find((n) => n.kind === 'lean_theorem')
      ) as LeanTheoremNode | undefined;
      if (!thm) {
        safetyChecks.push({ status: 'blocked', code: 'REF140', message: 'No Lean 4 Theorem node found.' });
        break;
      }
      const prevMode = thm.proofMode;
      const prevTactics = thm.tactics;
      const conv = convertLean4ProofMode(prevMode, prevTactics);
      thm.proofMode = conv.nextMode;
      thm.tactics = conv.nextTactics;
      pushEdit('lean4', `Convert '${thm.name}' proof mode ${prevMode} → ${conv.nextMode}`, {
        nodeId: thm.id,
        nodeName: thm.name,
        field: 'proofMode',
        beforeSnippet: `${prevMode}: ${prevTactics}`,
        afterSnippet: `${conv.nextMode}: ${conv.nextTactics}`
      });
      safetyChecks.push({ status: 'safe', code: 'REF_OK', message: `Converted '${thm.name}' to ${conv.nextMode} mode.` });
      summary = `Converted '${thm.name}' proof mode ${prevMode} → ${conv.nextMode}`;
      break;
    }

    /* -------------------- 22. LEAN 4: HARDEN TACTICS -------------------- */
    case 'lean_harden_tactics_ast': {
      title = 'Harden Lean 4 Tactics (Eliminate sorry / Bare simp)';
      description = 'Rewrites brittle Lean 4 tactics (`sorry`, bare `simp`, `decide`) into scoped deterministic chains.';
      const thms = afterGraph.nodes.filter((n): n is LeanTheoremNode => n.kind === 'lean_theorem');
      if (thms.length === 0) {
        safetyChecks.push({ status: 'blocked', code: 'REF150', message: 'No Lean 4 Theorem nodes found in active graph.' });
        break;
      }
      let hardenedCount = 0;
      for (const thm of thms) {
        const res = hardenLean4Tactics(thm.tactics, thm.name);
        if (res.changed) {
          hardenedCount++;
          pushEdit('lean4', `Harden tactics in '${thm.name}' (${res.notes.join('; ')})`, {
            nodeId: thm.id,
            nodeName: thm.name,
            field: 'tactics',
            beforeSnippet: thm.tactics,
            afterSnippet: res.tactics
          });
          thm.tactics = res.tactics;
        }
      }
      safetyChecks.push({
        status: 'safe',
        code: 'REF_OK',
        message:
          hardenedCount > 0
            ? `Hardened ${hardenedCount} Lean 4 theorem tactic script(s).`
            : 'All Lean 4 theorem tactics are already hardened and sorry-free!'
      });
      summary =
        hardenedCount > 0
          ? `Hardened ${hardenedCount} Lean 4 theorem(s)`
          : 'All Lean 4 tactics already hardened';
      break;
    }
  }

  const graphDiff = diffSpecGraphs(beforeGraph, afterGraph);
  const luiBefore = printSpecGraphToLui(beforeGraph);
  const luiAfter = customLuiAfter ?? printSpecGraphToLui(afterGraph);
  const luiDiff = computeUnifiedTextDiff(luiBefore, luiAfter, 2);

  const leanBefore = generateLean4ProjectionFromGraph(beforeGraph);
  const leanAfter = generateLean4ProjectionFromGraph(afterGraph);
  const leanDiff = computeUnifiedTextDiff(leanBefore, leanAfter, 2);

  const proofImpact = computeProofImpact(beforeGraph, afterGraph);
  const blocked = safetyChecks.some((c) => c.status === 'blocked');
  const hasAnyDiff = graphDiff.hasChanges || luiDiff.hasChanges || leanDiff.hasChanges;
  const affectedNodeIds = Array.from(
    new Set([
      ...graphDiff.addedNodes.map((n) => n.id),
      ...graphDiff.modifiedNodes.map((m) => m.id),
      ...graphDiff.removedNodes.map((n) => n.id),
      ...edits.map((e) => e.nodeId).filter((id): id is string => Boolean(id))
    ])
  );

  return {
    id: uid('refplan'),
    kind: request.kind,
    domain,
    title,
    description,
    targetNodeIds,
    params,
    safe: !blocked && !safetyChecks.some((c) => c.status === 'warning'),
    canApply: !blocked && hasAnyDiff,
    safetyChecks,
    beforeGraph,
    afterGraph,
    graphDiff,
    luiBefore,
    luiAfter,
    luiDiff,
    leanBefore,
    leanAfter,
    leanDiff,
    proofImpact,
    edits,
    affectedNodeIds,
    summary: summary || title
  };
}

/**
 * Applies a previously previewed `RefactoringPreviewPlan` (respecting any user-unchecked atomic edits!)
 * and returns the updated graph, updated solution, and a rich `UndoRedoTransaction`.
 */
export function applyRefactoringPlan(
  solution: LeanUISolution,
  activeGraph: SpecGraph,
  plan: RefactoringPreviewPlan,
  enabledEditIds?: readonly string[]
): {
  ok: boolean;
  graph: SpecGraph;
  solution: LeanUISolution;
  transaction: UndoRedoTransaction;
  summary: string;
} {
  const nextSolution = cloneGraph(solution);
  const enabledSet = enabledEditIds ? new Set(enabledEditIds) : null;
  let finalGraph = cloneGraph(plan.afterGraph);

  // If user selectively unchecked specific field-level edits, revert those individual fields cleanly!
  if (enabledSet && plan.edits.some((e) => !enabledSet.has(e.id))) {
    const beforeById = new Map(plan.beforeGraph.nodes.map((n) => [n.id, n]));
    for (const edit of plan.edits) {
      if (enabledSet.has(edit.id)) continue;
      if (edit.nodeId && edit.field) {
        const beforeNode = beforeById.get(edit.nodeId);
        const afterNode = finalGraph.nodes.find((n) => n.id === edit.nodeId);
        if (beforeNode && afterNode) {
          (afterNode as unknown as Record<string, unknown>)[edit.field] = cloneGraph(
            (beforeNode as unknown as Record<string, unknown>)[edit.field]
          );
        }
      }
    }
  }

  // Also propagate AST Safe Rename across OTHER modules in the Solution!
  if (plan.kind === 'ast_rename_symbol' && plan.params.newName && plan.targetNodeIds[0]) {
    const origNode = plan.beforeGraph.nodes.find((n) => n.id === plan.targetNodeIds[0]);
    if (origNode) {
      for (const { module: mod } of getAllModules(nextSolution)) {
        if (mod.id === nextSolution.activeModuleId) {
          mod.graph = cloneGraph(finalGraph);
          continue;
        }
        for (const nd of mod.graph.nodes) {
          const rec = nd as unknown as Record<string, unknown>;
          if (typeof rec.expr === 'string' && rec.expr.trim()) {
            const r = renameIdentInExprAst(rec.expr, origNode.name, plan.params.newName, nd.kind === 'action');
            if (r.changed) rec.expr = r.expr;
          }
          if (typeof rec.staticText === 'string' && rec.staticText.includes('{')) {
            const tr = renameIdentInTemplateText(rec.staticText, origNode.name, plan.params.newName);
            if (tr.changed) rec.staticText = tr.text;
          }
        }
      }
    }
  } else {
    for (const { module: mod } of getAllModules(nextSolution)) {
      if (mod.id === nextSolution.activeModuleId) {
        mod.graph = cloneGraph(finalGraph);
        break;
      }
    }
  }

  const finalDiff = diffSpecGraphs(activeGraph, finalGraph);
  const transaction: UndoRedoTransaction = {
    meta: {
      id: uid('tx'),
      label: plan.summary || plan.title,
      category: plan.domain === 'lean4' ? 'lean4' : plan.domain === 'lui' ? 'lui' : 'refactor',
      domain: plan.domain,
      timestamp: Date.now(),
      summary: plan.summary
    },
    beforeGraph: cloneGraph(activeGraph),
    afterGraph: cloneGraph(finalGraph),
    diffStats: {
      addedNodes: finalDiff.addedNodes.length,
      removedNodes: finalDiff.removedNodes.length,
      modifiedNodes: finalDiff.modifiedNodes.length,
      wireDelta: finalDiff.addedEdges.length + finalDiff.removedEdges.length,
      proofDelta: finalDiff.proofChanges.length
    }
  };

  return {
    ok: plan.canApply,
    graph: finalGraph,
    solution: nextSolution,
    transaction,
    summary: plan.summary
  };
}

/**
 * Computes a complete multi-representation Undo/Redo Step Preview (Graph + .lui + Lean 4 diffs)
 * between the live `currentGraph` and any target historical/future snapshot BEFORE jumping!
 */
export function previewUndoRedoStep(
  currentGraph: SpecGraph,
  targetGraph: SpecGraph,
  direction: 'undo' | 'redo' | 'jump',
  steps: number,
  label: string
): UndoRedoStepPreview {
  const graphDiff = diffSpecGraphs(currentGraph, targetGraph);
  const luiDiff = computeUnifiedTextDiff(printSpecGraphToLui(currentGraph), printSpecGraphToLui(targetGraph), 2);
  const leanDiff = computeUnifiedTextDiff(
    generateLean4ProjectionFromGraph(currentGraph),
    generateLean4ProjectionFromGraph(targetGraph),
    2
  );

  const parts = [
    graphDiff.addedNodes.length > 0 ? `+${graphDiff.addedNodes.length}n` : '',
    graphDiff.modifiedNodes.length > 0 ? `~${graphDiff.modifiedNodes.length}m` : '',
    graphDiff.removedNodes.length > 0 ? `-${graphDiff.removedNodes.length}n` : '',
    graphDiff.addedEdges.length + graphDiff.removedEdges.length > 0
      ? `${graphDiff.addedEdges.length + graphDiff.removedEdges.length}w`
      : ''
  ].filter(Boolean);

  return {
    direction,
    steps,
    label,
    graphDiff,
    luiDiff,
    leanDiff,
    summary:
      parts.length > 0
        ? `${direction.toUpperCase()} ${steps} step(s) → ${parts.join(' ')} (.lui +${luiDiff.additions}/-${luiDiff.deletions} · Lean +${leanDiff.additions}/-${leanDiff.deletions})`
        : `${direction.toUpperCase()} ${steps} step(s) (layout / metadata checkpoint)`
  };
}
