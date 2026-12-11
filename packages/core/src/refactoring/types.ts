/**
 * Unified AST Refactoring Engine & Transactional Undo/Redo Preview Types
 * Covers Visual Graph (SpecGraph), LeanUI Language (.lui AST), and Lean 4 AST.
 */
import type { SpecGraphDiff } from '../graph/diff.js';
import type { GraphNode, LeanType, NodeKind, SpecGraph } from '../types.js';

export type RefactorDomain = 'graph' | 'lui' | 'lean4' | 'cross';

export type RefactorKind =
  // Cross-Representation (Visual Graph <-> .lui AST <-> Lean 4 AST)
  | 'ast_rename_symbol'
  | 'safe_delete_ast'
  | 'extract_computed_ast'
  | 'inline_computed_ast'
  | 'introduce_state_ast'
  | 'change_state_type_ast'
  | 'invert_boolean_ast'
  | 'simplify_expr_ast'
  // Visual Graph Structural AST
  | 'extract_subprogram_ast'
  | 'wrap_in_container_ast'
  | 'promote_style_token_ast'
  | 'split_action_ast'
  | 'merge_predicates_ast'
  // .lui Language AST
  | 'lui_normalize_and_sort_ast'
  | 'lui_convert_decl_form_ast'
  | 'lui_add_explicit_types_ast'
  // Lean 4 AST
  | 'lean_extract_lemma_ast'
  | 'lean_promote_invariant_to_theorem_ast'
  | 'lean_toggle_decl_kind_ast'
  | 'lean_convert_proof_mode_ast'
  | 'lean_generalize_param_ast'
  | 'lean_harden_tactics_ast';

export interface UnifiedDiffLine {
  kind: 'context' | 'add' | 'del';
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

export interface UnifiedDiffHunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  header: string;
  lines: UnifiedDiffLine[];
}

export interface UnifiedTextDiff {
  hasChanges: boolean;
  additions: number;
  deletions: number;
  hunks: UnifiedDiffHunk[];
  unifiedText: string;
}

export interface RefactoringSafetyCheck {
  status: 'safe' | 'warning' | 'blocked';
  code: string;
  message: string;
  nodeId?: string;
}

export interface RefactoringAtomicEdit {
  id: string;
  domain: RefactorDomain;
  moduleId?: string;
  nodeId?: string;
  nodeName?: string;
  field?: string;
  description: string;
  beforeSnippet?: string;
  afterSnippet?: string;
  enabled: boolean;
}

export interface ProofImpactSummary {
  preservedCount: number;
  modifiedCount: number;
  addedCount: number;
  removedCount: number;
  riskLevel: 'none' | 'low' | 'review';
  summary: string;
}

export interface RefactoringParams {
  newName?: string;
  subExpr?: string;
  initialValue?: string | number | boolean;
  targetType?: LeanType;
  declForm?: 'shorthand' | 'block';
  leanDeclKind?: 'theorem' | 'lemma' | 'example' | 'def' | 'abbrev' | 'structure' | 'inductive';
  proofMode?: 'tactic' | 'term';
  paramName?: string;
  paramType?: string;
  lemmaName?: string;
  tacticIndex?: number;
  containerName?: string;
  subProgramName?: string;
  forceDelete?: boolean;
}

export interface RefactoringRequest {
  kind: RefactorKind;
  targetNodeIds?: string[];
  params?: RefactoringParams;
}

export interface AvailableRefactoringItem {
  kind: RefactorKind;
  domain: RefactorDomain;
  title: string;
  description: string;
  shortcut?: string;
  category: 'rename' | 'extract' | 'inline' | 'rewrite' | 'structure' | 'lui' | 'lean4';
  applicable: boolean;
  reason?: string;
  defaultParams?: RefactoringParams;
  suggestedSubExprs?: string[];
}

export interface RefactoringPreviewPlan {
  id: string;
  kind: RefactorKind;
  domain: RefactorDomain;
  title: string;
  description: string;
  targetNodeIds: string[];
  params: RefactoringParams;
  safe: boolean;
  canApply: boolean;
  safetyChecks: RefactoringSafetyCheck[];
  beforeGraph: SpecGraph;
  afterGraph: SpecGraph;
  graphDiff: SpecGraphDiff;
  luiBefore: string;
  luiAfter: string;
  luiDiff: UnifiedTextDiff;
  leanBefore: string;
  leanAfter: string;
  leanDiff: UnifiedTextDiff;
  proofImpact: ProofImpactSummary;
  edits: RefactoringAtomicEdit[];
  affectedNodeIds: string[];
  summary: string;
}

export interface UndoRedoTransactionMeta {
  id: string;
  label: string;
  category: 'refactor' | 'edit' | 'lui' | 'lean4' | 'layout' | 'ai';
  domain: RefactorDomain;
  timestamp: number;
  summary: string;
}

export interface UndoRedoTransaction {
  meta: UndoRedoTransactionMeta;
  beforeGraph: SpecGraph;
  afterGraph: SpecGraph;
  diffStats: {
    addedNodes: number;
    removedNodes: number;
    modifiedNodes: number;
    wireDelta: number;
    proofDelta: number;
  };
}

export interface UndoRedoStepPreview {
  direction: 'undo' | 'redo' | 'jump';
  steps: number;
  label: string;
  graphDiff: SpecGraphDiff;
  luiDiff: UnifiedTextDiff;
  leanDiff: UnifiedTextDiff;
  summary: string;
}

/* ============================================================================
 * Lean 4 AST Model
 * ========================================================================== */

export type Lean4TokenKind =
  | 'keyword'
  | 'ident'
  | 'number'
  | 'string'
  | 'operator'
  | 'punc'
  | 'comment'
  | 'attribute'
  | 'newline'
  | 'eof';

export interface Lean4Span {
  startOffset: number;
  endOffset: number;
  startLine: number;
  startCol: number;
  endLine: number;
  endCol: number;
}

export interface Lean4Token {
  kind: Lean4TokenKind;
  value: string;
  span: Lean4Span;
}

export interface Lean4BinderAst {
  raw: string;
  names: string[];
  typeExpr: string;
  style: 'explicit' | 'implicit' | 'instance';
  span: Lean4Span;
}

export interface Lean4TacticStepAst {
  index: number;
  raw: string;
  head: string;
  args: string;
  isHave: boolean;
  haveName?: string;
  haveType?: string;
  isSorry: boolean;
  span: Lean4Span;
}

export type Lean4DeclKind =
  | 'theorem'
  | 'lemma'
  | 'example'
  | 'axiom'
  | 'def'
  | 'abbrev'
  | 'structure'
  | 'inductive'
  | 'macro'
  | 'syntax'
  | 'notation';

export interface Lean4DeclAst {
  declKind: Lean4DeclKind;
  name: string;
  nameSpan: Lean4Span;
  attributes: string[];
  docComment?: string;
  binders: Lean4BinderAst[];
  typeExpr: string;
  proofMode: 'tactic' | 'term' | 'where' | 'inductive';
  body: string;
  tactics: Lean4TacticStepAst[];
  fields: Array<{ name: string; typeExpr: string }>;
  constructors: Array<{ name: string; signature: string }>;
  span: Lean4Span;
}

export interface Lean4FileAst {
  imports: string[];
  opens: string[];
  namespaces: string[];
  declarations: Lean4DeclAst[];
  symbols: string[];
  diagnostics: Array<{ severity: 'error' | 'warning' | 'info'; message: string; line: number }>;
}

export interface GraphRefactorNodeRef {
  id: string;
  name: string;
  kind: NodeKind;
  node: GraphNode;
}
