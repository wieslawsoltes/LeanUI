import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyRefactoringPlan,
  convertLean4ProofMode,
  createDefaultSolution,
  discoverAvailableRefactorings,
  extractSubExprAst,
  generalizeLean4Param,
  generateLean4ProjectionFromGraph,
  getLuiCodeActions,
  hardenLean4Tactics,
  invertBooleanExprAst,
  listExtractableSubExprs,
  parseLean4Source,
  planRefactoring,
  previewUndoRedoStep,
  printSpecGraphToLui,
  renameIdentInExprAst,
  renameLean4Identifier,
  simplifyExprAst,
  substituteIdentInExprAst
} from '../dist/index.js';

test('ExprAst rewriter renames safely without corrupting string literals or member properties, inlines with precedence, inverts De Morgan & simplifies', () => {
  // Rename ignores member properties & string literals!
  const ren = renameIdentInExprAst('count + item.count + ("count".length)', 'count', 'total');
  assert.equal(ren.changed, true);
  assert.equal(ren.count, 1);
  assert.equal(ren.expr, 'total + item.count + "count".length');

  // Action assignment rename updates both LHS and RHS cleanly
  const actRen = renameIdentInExprAst('count = Math.min(maxLimit, count + 1)', 'count', 'clicks', true);
  assert.equal(actRen.changed, true);
  assert.equal(actRen.count, 2);
  assert.equal(actRen.expr, 'clicks = Math.min(maxLimit, clicks + 1)');

  // Precedence-preserving inline substitution
  const inl = substituteIdentInExprAst('x * 2', 'x', 'a + b');
  assert.equal(inl.changed, true);
  assert.equal(inl.expr, '(a + b) * 2');

  // Structural sub-expression extraction
  const sub = extractSubExprAst('Math.min(maxLimit, count + 1)', 'count + 1', 'nextCount');
  assert.equal(sub.changed, true);
  assert.equal(sub.expr, 'Math.min(maxLimit, nextCount)');
  assert.ok(listExtractableSubExprs('Math.min(maxLimit, count + 1)').includes('count + 1'));

  // De Morgan boolean inversion
  const dm = invertBooleanExprAst('count >= maxLimit && active == true');
  assert.equal(dm.changed, true);
  assert.equal(dm.expr, 'count < maxLimit || active != true');

  // Algebraic & boolean simplification
  const simp = simplifyExprAst('!!(count + 0 <= maxLimit * 1 && true)');
  assert.equal(simp.changed, true);
  assert.equal(simp.expr, 'count <= maxLimit');
});

test('Lean 4 AST parser, capture-avoiding renamer, generalization, proof mode conversion & tactic hardening work end-to-end', () => {
  const sampleLean = `
import Mathlib.Tactic
open Nat
namespace CounterSpec

/-- Core state model -/
structure ViewModel where
  count : Nat := 0
  maxLimit : Nat := 10
  deriving Repr, DecidableEq

@[simp]
theorem bound_holds (s : ViewModel) (h : s.count <= 10) : s.count <= 10 := by
  -- count in comment must not be renamed
  have h1 : s.count <= 10 := by omega
  sorry

end CounterSpec
`;
  const ast = parseLean4Source(sampleLean);
  assert.deepEqual(ast.imports, ['Mathlib.Tactic']);
  assert.deepEqual(ast.opens, ['Nat']);
  assert.deepEqual(ast.namespaces, ['CounterSpec']);
  assert.equal(ast.declarations.length, 2);
  assert.equal(ast.declarations[0].declKind, 'structure');
  assert.equal(ast.declarations[0].fields.length, 2);
  assert.equal(ast.declarations[1].declKind, 'theorem');
  assert.equal(ast.declarations[1].tactics.length, 2);
  assert.equal(ast.declarations[1].tactics[0].isHave, true);
  assert.equal(ast.declarations[1].tactics[1].isSorry, true);
  assert.ok(ast.diagnostics.some((d) => d.message.includes('sorry')));

  // Capture-avoiding Lean 4 rename must NOT corrupt `-- count in comment`
  const lr = renameLean4Identifier(sampleLean, 'count', 'itemCount');
  assert.equal(lr.changed, true);
  assert.ok(lr.source.includes('itemCount : Nat := 0'));
  assert.ok(lr.source.includes('s.itemCount <= 10'));
  assert.ok(lr.source.includes('-- count in comment must not be renamed'));

  // Generalize constant 10 -> (limit : Nat)
  const gen = generalizeLean4Param('(s : ViewModel)', 's.count <= 10', 'omega', 'limit', 'Nat', '10');
  assert.equal(gen.changed, true);
  assert.ok(gen.params.includes('(limit : Nat)'));
  assert.equal(gen.statement, 's.count <= limit');

  // Proof mode conversion tactic <-> term
  const toTerm = convertLean4ProofMode('tactic', 'exact h');
  assert.equal(toTerm.nextMode, 'term');
  assert.equal(toTerm.nextTactics, 'h');
  const backTac = convertLean4ProofMode('term', 'h');
  assert.equal(backTac.nextMode, 'tactic');
  assert.equal(backTac.nextTactics, 'exact h');

  // Tactic hardening replaces sorry & bare simp
  const hard = hardenLean4Tactics('simp\nsorry', 'bound_holds');
  assert.equal(hard.changed, true);
  assert.ok(!hard.tactics.includes('sorry'));
  assert.ok(hard.tactics.includes('omega'));
});

test('Unified AST Refactoring Engine discovers, previews (Graph + .lui + Lean 4 diffs), applies & previews Undo/Redo steps', () => {
  const sln = createDefaultSolution('counter');
  const mod = sln.projects[0].modules[0];
  const graph = mod.graph;
  const countNode = graph.nodes.find((n) => n.name === 'count');
  assert.ok(countNode, 'Counter preset must have count state node');

  // 1. Discover available refactorings across all 3 domains
  const catalog = discoverAvailableRefactorings(sln, graph, { selectedNodeIds: [countNode.id], domain: 'all' });
  assert.ok(catalog.length >= 20, 'Should expose 20+ AST refactorings across Graph, .lui & Lean 4');
  assert.ok(catalog.some((c) => c.domain === 'lean4' && c.applicable));
  assert.ok(catalog.some((c) => c.domain === 'lui' && c.applicable));
  assert.ok(catalog.some((c) => c.domain === 'graph' && c.applicable));

  // 2. Plan & Preview AST Safe Rename ('count' -> 'clickCount')
  const renamePlan = planRefactoring(sln, graph, {
    kind: 'ast_rename_symbol',
    targetNodeIds: [countNode.id],
    params: { newName: 'clickCount' }
  });
  assert.equal(renamePlan.canApply, true);
  assert.equal(renamePlan.safe, true);
  assert.ok(renamePlan.edits.length >= 3, 'Should update state, action, invariant, computed & view interpolation');
  assert.equal(renamePlan.graphDiff.hasChanges, true);
  assert.equal(renamePlan.luiDiff.hasChanges, true);
  assert.equal(renamePlan.leanDiff.hasChanges, true);
  assert.ok(renamePlan.luiAfter.includes('clickCount'));
  assert.ok(renamePlan.leanAfter.includes('clickCount : Nat'));

  // 3. Apply refactoring & inspect UndoRedoTransaction
  const applied = applyRefactoringPlan(sln, graph, renamePlan);
  assert.equal(applied.ok, true);
  assert.ok(applied.graph.nodes.some((n) => n.name === 'clickCount'));
  assert.ok(!applied.graph.nodes.some((n) => n.name === 'count'));
  assert.ok(applied.transaction.meta.label.includes('clickCount'));

  // 4. Preview Undo back to original graph (Graph + .lui + Lean 4 diffs!)
  const undoPrev = previewUndoRedoStep(applied.graph, graph, 'undo', 1, 'Undo AST Rename');
  assert.equal(undoPrev.graphDiff.hasChanges, true);
  assert.equal(undoPrev.luiDiff.hasChanges, true);
  assert.equal(undoPrev.leanDiff.hasChanges, true);
  assert.ok(undoPrev.luiDiff.additions > 0 && undoPrev.luiDiff.deletions > 0);

  // 5. Lean 4 AST Refactoring: Promote Invariant -> Lean 4 Theorem -> Extract Helper Lemma
  const promotePlan = planRefactoring(applied.solution, applied.graph, {
    kind: 'lean_promote_invariant_to_theorem_ast',
    params: { lemmaName: 'clickCount_within_bounds_thm' }
  });
  assert.equal(promotePlan.canApply, true);
  assert.ok(promotePlan.leanAfter.includes('theorem clickCount_within_bounds_thm'));
  const promoted = applyRefactoringPlan(applied.solution, applied.graph, promotePlan);
  const thmNode = promoted.graph.nodes.find((n) => n.kind === 'lean_theorem');
  assert.ok(thmNode);

  const lemmaPlan = planRefactoring(promoted.solution, promoted.graph, {
    kind: 'lean_extract_lemma_ast',
    targetNodeIds: [thmNode.id],
    params: { lemmaName: 'clickCount_helper' }
  });
  assert.equal(lemmaPlan.canApply, true);
  assert.ok(lemmaPlan.leanAfter.includes('lemma clickCount_helper'));
  assert.ok(lemmaPlan.leanAfter.includes('exact clickCount_helper'));

  // 6. .lui LSP AST Code Actions expose normalize & refactor.rewrite actions
  const luiSrc = printSpecGraphToLui(graph);
  const lspActions = getLuiCodeActions(luiSrc, { start: { line: 0, character: 0 }, end: { line: 40, character: 0 } });
  assert.ok(lspActions.length > 0);
  const leanProj = generateLean4ProjectionFromGraph(graph);
  assert.ok(leanProj.includes('structure ViewModel where'));
});
