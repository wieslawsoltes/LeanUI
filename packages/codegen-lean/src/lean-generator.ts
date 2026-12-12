import {
  ExprEngine,
  coerceInitValue,
  computeWcagContrastX10,
  extractTemplatePropRefs,
  extractTemplateResourceKeys,
  getCollectionSchemas,
  getControlTemplateVisualCount,
  getDerivedEvaluationOrder,
  getEffectiveQuerySchema,
  getIncomingEdge,
  getLeanDefFunctions,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  leanLiteral,
  resolveEffectiveStyleNode,
  resolveResourceValue,
  sanitizeIdent,
  specGraphToControlTemplate,
  toPascalCase,
  type CollectionFieldDef,
  type CollectionNode,
  type ControlTemplateNode,
  type DataSourceNode,
  type LeanDefNode,
  type LeanTacticNode,
  type LeanTheoremNode,
  type LeanType,
  type LeanTypeNode,
  type ResourceBundleNode,
  type SpecGraph,
  type SubProgramNode,
  type ViewNode
} from '@leanui/core';
import { emitLeanAtomicAndPhysics, emitLeanAtomicCow, emitLeanCustomData, emitLeanDcsScada, emitLeanDomainAndDi, emitLeanGraphics, emitLeanMatrixDynSys, emitLeanMediaSpecs, emitLeanOfficeReportsForms, emitLeanRibbonSpecs, emitLeanRichDocuments, emitLeanShaders, emitLeanVectorDesign, emitOsHardwareLean } from '@leanui/codegen-common';

export interface GenerateLeanOptions {
  /**
   * When true (default), imports the `LeanUI` Lake library (`VNode`, `UISpec`, `Proofs`, `CodeGen`).
   * When false, emits everything inline for single-file readability & browser Lean 4 WASM.
   */
  importLeanUI?: boolean;
  /** Optional parent ResourceBundleNode when generating Lean 4 inside a ControlTemplate scope. */
  contextResourceBundle?: ResourceBundleNode | null;
}

interface InputSetter {
  ctor: string;
  field: string;
  leanType: LeanType;
  clampMin?: number;
  clampMax?: number;
}

function emitInlineCoreDefs(lines: string[]): void {
  lines.push(`/-! ## Core Typed View AST, Styles, Resources & Formal Proofs (Self-Contained for Browser WASM) -/`);
  lines.push(`inductive VNode (S A : Type) where`);
  lines.push(`  | container   (tag : String) (layout : String) (children : List (VNode S A))`);
  lines.push(`  | scroll      (direction : String) (maxHeightPx : Nat) (layout : String) (children : List (VNode S A))`);
  lines.push(`  | card        (title : String) (subtitle : String) (children : List (VNode S A))`);
  lines.push(`  | modal       (title : String) (isOpen : S → Bool) (children : List (VNode S A))`);
  lines.push(`  | accordion   (summary : String) (defaultOpen : Bool) (children : List (VNode S A))`);
  lines.push(`  | conditional (invert : Bool) (whenCond : S → Bool) (children : List (VNode S A))`);
  lines.push(`  | tabs        (labels : List String) (active : S → Nat) (children : List (VNode S A))`);
  lines.push(`  | text        (tag : String) (render : S → String)`);
  lines.push(`  | stat        (label : String) (unit : String) (value : S → String)`);
  lines.push(`  | image       (src : String) (alt : String)`);
  lines.push(`  | input       (kind : String) (label : String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | slider      (label : String) (minVal maxVal : Nat) (value : S → Nat) (onChange : Nat → Option A)`);
  lines.push(`  | textarea    (label : String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | select      (label : String) (options : List String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | toggle      (label : String) (checked : S → Bool) (onChange : Bool → Option A)`);
  lines.push(`  | button      (label : String) (disabled : S → Bool) (onClick : Option A)`);
  lines.push(`  | progress    (label : String) (value : S → Nat) (maxVal : S → Nat)`);
  lines.push(`  | alert       (title : String) (variant : String) (visible : S → Bool) (body : S → String)`);
  lines.push(`  | list        (ordered : Bool) (emptyText : String) (items : S → List String)`);
  lines.push(`  | table       (headers : List String) (emptyText : String) (rows : S → List (List String))`);
  lines.push(`  | navbar      (brand : String) (links : List String)`);
  lines.push(`  | badge       (label : String) (variant : String)`);
  lines.push(`  | avatar      (src : String) (initials : String) (alt : String) (sizePx : Nat)`);
  lines.push(`  | divider     (label : String) (orientation : String)`);
  lines.push(`  | grid        (columns : Nat) (gapPx : Nat) (children : List (VNode S A))`);
  lines.push(`  | splitView   (orientation : String) (ratioPercent : Nat) (children : List (VNode S A))`);
  lines.push(`  | drawer      (title : String) (side : String) (isOpen : S → Bool) (children : List (VNode S A))`);
  lines.push(`  | navRail     (brand : String) (variant : String) (items : List String) (active : S → String) (children : List (VNode S A))`);
  lines.push(`  | commandBar  (title : String) (items : List String) (children : List (VNode S A))`);
  lines.push(`  | dockLayout  (title : String) (leftPx rightPx bottomPx : Nat) (children : List (VNode S A))`);
  lines.push(`  | dockPane    (title : String) (zone : String) (isOpen : S → Bool) (children : List (VNode S A))`);
  lines.push(`  | tabView     (variant : String) (position : String) (labels : List String) (active : S → Nat) (children : List (VNode S A))`);
  lines.push(`  | tabPage     (title : String) (disabled : S → Bool) (children : List (VNode S A))`);
  lines.push(`  | chart       (chartType : String) (title : String) (values : S → List (String × Nat))`);
  lines.push(`  | stepper     (steps : List String) (active : S → Nat)`);
  lines.push(`  | breadcrumb  (items : List String) (separator : String)`);
  lines.push(`  | chipGroup   (label : String) (options : List String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | datePicker  (label : String) (mode : String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | colorPicker (label : String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | rating      (label : String) (maxStars : Nat) (value : S → Nat) (onChange : Nat → Option A)`);
  lines.push(`  | codeBlock   (title : String) (language : String) (code : S → String)`);
  lines.push(`  | treeView    (title : String) (labels : List String)`);
  lines.push(`  | templatedControl (templateName : String) (ariaLabel : String) (disabled : S → Bool) (onClick : Option A) (children : List (VNode S A))`);
  lines.push(`  | subprogram  (name : String)`);
  lines.push(``);
  lines.push(`structure StyleTokenSpec where`);
  lines.push(`  name           : String`);
  lines.push(`  bgHex          : String`);
  lines.push(`  fgHex          : String`);
  lines.push(`  contrastX10    : Nat`);
  lines.push(`  minContrastX10 : Nat`);
  lines.push(`  radiusPx       : Nat`);
  lines.push(`  fontSizePx     : Nat`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def nonEmptyStr (s : String) : Bool :=`);
  lines.push(`  match s.data with`);
  lines.push(`  | [] => false`);
  lines.push(`  | _ :: _ => true`);
  lines.push(``);
  lines.push(`def StyleTokenSpec.isValid (t : StyleTokenSpec) : Bool :=`);
  lines.push(`  nonEmptyStr t.name && t.contrastX10 ≥ t.minContrastX10 && t.fontSizePx ≥ 10`);
  lines.push(``);
  lines.push(`abbrev StyleSheetValid (styles : List StyleTokenSpec) : Prop :=`);
  lines.push(`  styles.all StyleTokenSpec.isValid = true`);
  lines.push(``);
  lines.push(`abbrev StyleBindingsValid (styles : List StyleTokenSpec) (usedTokens : List String) : Prop :=`);
  lines.push(`  StyleSheetValid styles ∧ usedTokens.all (fun n => styles.any (fun t => t.name == n)) = true`);
  lines.push(``);
  lines.push(`structure ResourceEntrySpec where`);
  lines.push(`  key     : String`);
  lines.push(`  locales : List (String × String)`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def ResourceEntrySpec.hasLocale (e : ResourceEntrySpec) (loc : String) : Bool :=`);
  lines.push(`  e.locales.any (fun p => p.1 == loc && nonEmptyStr p.2)`);
  lines.push(``);
  lines.push(`abbrev ResourceBundleValid (requiredLocales : List String) (entries : List ResourceEntrySpec) (usedKeys : List String) : Prop :=`);
  lines.push(`  entries.all (fun e => nonEmptyStr e.key && requiredLocales.all e.hasLocale) = true ∧`);
  lines.push(`  usedKeys.all (fun k => entries.any (fun e => e.key == k)) = true`);
  lines.push(``);
  lines.push(`structure DataSourceSpec where`);
  lines.push(`  name       : String`);
  lines.push(`  provider   : String`);
  lines.push(`  endpoint   : String`);
  lines.push(`  primaryKey : String`);
  lines.push(`  columns    : List String`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def DataSourceSpec.isValid (ds : DataSourceSpec) : Bool :=`);
  lines.push(`  nonEmptyStr ds.name &&`);
  lines.push(`  nonEmptyStr ds.provider &&`);
  lines.push(`  nonEmptyStr ds.endpoint &&`);
  lines.push(`  !ds.columns.isEmpty &&`);
  lines.push(`  (ds.primaryKey == "" || ds.columns.any (fun c => c == ds.primaryKey))`);
  lines.push(``);
  lines.push(`abbrev DataSourcesValid (sources : List DataSourceSpec) : Prop :=`);
  lines.push(`  sources.all DataSourceSpec.isValid = true`);
  lines.push(``);
  lines.push(`structure ForeignKeyCheckSpec where`);
  lines.push(`  sourceName  : String`);
  lines.push(`  fieldName   : String`);
  lines.push(`  targetName  : String`);
  lines.push(`  targetField : String`);
  lines.push(`  childKeys   : List String`);
  lines.push(`  parentKeys  : List String`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def ForeignKeyCheckSpec.isValid (fk : ForeignKeyCheckSpec) : Bool :=`);
  lines.push(`  fk.childKeys.all (fun k => fk.parentKeys.any (fun p => p == k))`);
  lines.push(``);
  lines.push(`abbrev ForeignKeysValid (fks : List ForeignKeyCheckSpec) : Prop :=`);
  lines.push(`  fks.all ForeignKeyCheckSpec.isValid = true`);
  lines.push(``);
  lines.push(`structure DataQuerySpec where`);
  lines.push(`  name          : String`);
  lines.push(`  sourceColumns : List String`);
  lines.push(`  usedColumns   : List String`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def DataQuerySpec.isValid (q : DataQuerySpec) : Bool :=`);
  lines.push(`  nonEmptyStr q.name &&`);
  lines.push(`  q.usedColumns.all (fun c => q.sourceColumns.any (fun s => s == c))`);
  lines.push(``);
  lines.push(`abbrev DataQueriesValid (queries : List DataQuerySpec) : Prop :=`);
  lines.push(`  queries.all DataQuerySpec.isValid = true`);
  lines.push(``);
  lines.push(`structure ControlTemplateSpec where`);
  lines.push(`  name             : String`);
  lines.push(`  targetKind       : String`);
  lines.push(`  declaredProps    : List String`);
  lines.push(`  usedProps        : List String`);
  lines.push(`  availableResKeys : List String`);
  lines.push(`  usedResKeys      : List String`);
  lines.push(`  partCount        : Nat`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def ControlTemplateSpec.isValid (t : ControlTemplateSpec) : Bool :=`);
  lines.push(`  nonEmptyStr t.name &&`);
  lines.push(`  t.partCount > 0 &&`);
  lines.push(`  t.usedProps.all (fun p => t.declaredProps.any (fun d => d == p)) &&`);
  lines.push(`  t.usedResKeys.all (fun k => t.availableResKeys.any (fun a => a == k))`);
  lines.push(``);
  lines.push(`abbrev ControlTemplatesValid (templates : List ControlTemplateSpec) : Prop :=`);
  lines.push(`  templates.all ControlTemplateSpec.isValid = true`);
  lines.push(``);
  lines.push(`structure FSMTransitionSpec where`);
  lines.push(`  fromState : String`);
  lines.push(`  event     : String`);
  lines.push(`  toState   : String`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`structure FSMSpec where`);
  lines.push(`  name           : String`);
  lines.push(`  states         : List String`);
  lines.push(`  initialState   : String`);
  lines.push(`  terminalStates : List String`);
  lines.push(`  transitions    : List FSMTransitionSpec`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def FSMSpec.isValid (m : FSMSpec) : Bool :=`);
  lines.push(`  nonEmptyStr m.name &&`);
  lines.push(`  !m.states.isEmpty &&`);
  lines.push(`  m.states.any (fun s => s == m.initialState) &&`);
  lines.push(`  m.terminalStates.all (fun t => m.states.any (fun s => s == t)) &&`);
  lines.push(`  m.transitions.all (fun tr => nonEmptyStr tr.event && m.states.any (fun s => s == tr.fromState) && m.states.any (fun s => s == tr.toState))`);
  lines.push(``);
  lines.push(`abbrev FSMsValid (fsms : List FSMSpec) : Prop :=`);
  lines.push(`  fsms.all FSMSpec.isValid = true`);
  lines.push(``);
  lines.push(`structure ValidatorRuleSpec where`);
  lines.push(`  label   : String`);
  lines.push(`  message : String`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`structure ValidatorSpec where`);
  lines.push(`  name  : String`);
  lines.push(`  rules : List ValidatorRuleSpec`);
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);
  lines.push(`def ValidatorSpec.isValid (v : ValidatorSpec) : Bool :=`);
  lines.push(`  nonEmptyStr v.name &&`);
  lines.push(`  !v.rules.isEmpty &&`);
  lines.push(`  v.rules.all (fun r => nonEmptyStr r.label && nonEmptyStr r.message)`);
  lines.push(``);
  lines.push(`abbrev ValidatorsValid (validators : List ValidatorSpec) : Prop :=`);
  lines.push(`  validators.all ValidatorSpec.isValid = true`);
  lines.push(``);
  lines.push(`mutual`);
  lines.push(`  def VNode.wellFormed {S A : Type} (s : S) : VNode S A → Prop`);
  lines.push(`    | .container _ _ children       => VNode.listWellFormed s children`);
  lines.push(`    | .scroll _ maxHeightPx _ children => maxHeightPx ≥ 80 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .card title _ children        => title.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .modal title _ children       => title.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .accordion summary _ children => summary.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .conditional _ _ children     => VNode.listWellFormed s children`);
  lines.push(`    | .tabs labels _ children       => labels.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .text _ _                     => True`);
  lines.push(`    | .stat label _ _               => label.length > 0`);
  lines.push(`    | .image _ alt                  => alt.length > 0`);
  lines.push(`    | .input _ label _ _            => label.length > 0`);
  lines.push(`    | .slider label lo hi value _   => label.length > 0 ∧ lo < hi ∧ lo ≤ value s ∧ value s ≤ hi`);
  lines.push(`    | .textarea label _ _           => label.length > 0`);
  lines.push(`    | .select label opts _ _        => label.length > 0 ∧ opts.length > 0`);
  lines.push(`    | .toggle label _ _             => label.length > 0`);
  lines.push(`    | .button label _ _             => label.length > 0`);
  lines.push(`    | .progress label _ _           => label.length > 0`);
  lines.push(`    | .alert title _ _ _            => title.length > 0`);
  lines.push(`    | .list _ _ _                   => True`);
  lines.push(`    | .table headers _ _            => headers.length > 0`);
  lines.push(`    | .navbar brand links           => brand.length > 0 ∧ links.length > 0`);
  lines.push(`    | .badge label _                => label.length > 0`);
  lines.push(`    | .avatar _ _ alt sizePx        => alt.length > 0 ∧ sizePx ≥ 16`);
  lines.push(`    | .divider _ _                  => True`);
  lines.push(`    | .grid cols _ children         => cols ≥ 1 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .splitView _ ratio children   => ratio ≥ 10 ∧ ratio ≤ 90 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .drawer title _ _ children    => title.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .navRail _ _ items _ children => items.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .commandBar title items children => title.length > 0 ∧ items.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .dockLayout _ l r b children  => l ≥ 100 ∧ r ≥ 100 ∧ b ≥ 60 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .dockPane title _ _ children  => title.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .tabView _ _ labels _ children => labels.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .tabPage title _ children     => title.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .chart _ title _              => title.length > 0`);
  lines.push(`    | .stepper steps _              => steps.length > 0`);
  lines.push(`    | .breadcrumb items _           => items.length > 0`);
  lines.push(`    | .chipGroup label opts _ _     => label.length > 0 ∧ opts.length > 0`);
  lines.push(`    | .datePicker label _ _ _       => label.length > 0`);
  lines.push(`    | .colorPicker label _ _        => label.length > 0`);
  lines.push(`    | .rating label maxStars _ _    => label.length > 0 ∧ maxStars ≥ 1`);
  lines.push(`    | .codeBlock title _ _          => title.length > 0`);
  lines.push(`    | .treeView title _             => title.length > 0`);
  lines.push(`    | .templatedControl tpl _ _ _ children => tpl.length > 0 ∧ VNode.listWellFormed s children`);
  lines.push(`    | .subprogram name              => name.length > 0`);
  lines.push(``);
  lines.push(`  def VNode.listWellFormed {S A : Type} (s : S) : List (VNode S A) → Prop`);
  lines.push(`    | []      => True`);
  lines.push(`    | c :: cs => VNode.wellFormed s c ∧ VNode.listWellFormed s cs`);
  lines.push(`end`);
  lines.push(``);
  lines.push(`structure UISpec (S A : Type) where`);
  lines.push(`  title     : String`);
  lines.push(`  initState : S`);
  lines.push(`  update    : S → A → S`);
  lines.push(`  invariant : S → Prop`);
  lines.push(`  init_ok   : invariant initState`);
  lines.push(`  step_ok   : ∀ (s : S) (a : A), invariant s → invariant (update s a)`);
  lines.push(`  view      : VNode S A`);
  lines.push(``);
  lines.push(`def UISpec.runActions {S A : Type} (spec : UISpec S A) (s : S) : List A → S`);
  lines.push(`  | []      => s`);
  lines.push(`  | a :: as => spec.runActions (spec.update s a) as`);
  lines.push(``);
  lines.push(`theorem UISpec.runActions_preserves_inv {S A : Type} (spec : UISpec S A)`);
  lines.push(`    (actions : List A) (s : S) (h : spec.invariant s) :`);
  lines.push(`    spec.invariant (spec.runActions s actions) := by`);
  lines.push(`  induction actions generalizing s with`);
  lines.push(`  | nil => exact h`);
  lines.push(`  | cons a as ih => exact ih (spec.update s a) (spec.step_ok s a h)`);
  lines.push(``);
  lines.push(`theorem UISpec.reachable_preserves_inv {S A : Type} (spec : UISpec S A) (actions : List A) :`);
  lines.push(`    spec.invariant (spec.runActions spec.initState actions) :=`);
  lines.push(`  spec.runActions_preserves_inv actions spec.initState spec.init_ok`);
  lines.push(``);
  lines.push(`def HoareTriple {S A : Type} (update : S → A → S) (Inv Pre Post : S → Prop) (a : A) : Prop :=`);
  lines.push(`  ∀ s : S, Inv s → Pre s → Post (update s a)`);
  lines.push(``);
  lines.push(`def ViewConstraint {S : Type} (Inv Pre PropV : S → Prop) : Prop :=`);
  lines.push(`  ∀ s : S, Inv s → Pre s → PropV s`);
  lines.push(``);
  lines.push(`def ReachableGoal {S A : Type} (spec : UISpec S A) (Goal : S → Prop) : Prop :=`);
  lines.push(`  ∃ trace : List A, Goal (spec.runActions spec.initState trace)`);
  lines.push(``);
  lines.push(`theorem UISpec.reachable_satisfies_view_constraint {S A : Type}`);
  lines.push(`    (spec : UISpec S A) (Pre PropV : S → Prop)`);
  lines.push(`    (hRule : ViewConstraint spec.invariant Pre PropV)`);
  lines.push(`    (actions : List A)`);
  lines.push(`    (hPre : Pre (spec.runActions spec.initState actions)) :`);
  lines.push(`    PropV (spec.runActions spec.initState actions) :=`);
  lines.push(`  hRule (spec.runActions spec.initState actions) (spec.reachable_preserves_inv actions) hPre`);
  lines.push(``);
  lines.push(`theorem UISpec.reachable_view_well_formed {S A : Type}`);
  lines.push(`    (spec : UISpec S A)`);
  lines.push(`    (hView : ∀ s, spec.invariant s → VNode.wellFormed s spec.view)`);
  lines.push(`    (actions : List A) :`);
  lines.push(`    VNode.wellFormed (spec.runActions spec.initState actions) spec.view :=`);
  lines.push(`  hView (spec.runActions spec.initState actions) (spec.reachable_preserves_inv actions)`);
  lines.push(``);
  lines.push(`theorem UISpec.update_deterministic {S A : Type} (spec : UISpec S A)`);
  lines.push(`    (s : S) (a : A) (s₁ s₂ : S)`);
  lines.push(`    (h₁ : spec.update s a = s₁) (h₂ : spec.update s a = s₂) :`);
  lines.push(`    s₁ = s₂ := by`);
  lines.push(`  rw [← h₁, ← h₂]`);
  lines.push(``);
}

function emitCollectionRowLean(
  col: { schema: readonly CollectionFieldDef[] },
  row: Record<string, unknown>
): string {
  const fields = col.schema.map((f) => {
    const coerced = coerceInitValue(row[f.name], f.type);
    return `${sanitizeIdent(f.name)} := ${leanLiteral(coerced, f.type)}`;
  });
  return `{ ${fields.join(', ')} }`;
}

function emitModuleBody(
  graph: SpecGraph,
  lines: string[],
  options: { importLeanUI: boolean; isNested: boolean; contextResourceBundle?: ResourceBundleNode | null }
): void {
  const { importLeanUI, isNested } = options;

  const leanTypes = getNodesByKind(graph.nodes, 'lean_type');
  const leanTactics = getNodesByKind(graph.nodes, 'lean_tactic');
  const leanDefs = getNodesByKind(graph.nodes, 'lean_def');
  const leanTheorems = getNodesByKind(graph.nodes, 'lean_theorem');
  const controlTemplates = getNodesByKind(graph.nodes, 'control_template');
  const customFuncs = getLeanDefFunctions(graph.nodes);

  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const dataQueries = getNodesByKind(graph.nodes, 'data_query');
  const allListSources: Array<CollectionNode | DataSourceNode> = [...collections, ...dataSources];
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const proofRules = getNodesByKind(graph.nodes, 'proof_rule');
  const styles = getNodesByKind(graph.nodes, 'style');
  const resources = getNodesByKind(graph.nodes, 'resource');
  const subprograms = getNodesByKind(graph.nodes, 'subprogram');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const sliders = getNodesByKind(graph.nodes, 'slider');
  const textareas = getNodesByKind(graph.nodes, 'textarea');
  const selects = getNodesByKind(graph.nodes, 'select');
  const toggles = getNodesByKind(graph.nodes, 'toggle');
  const chipGroups = getNodesByKind(graph.nodes, 'chip_group');
  const datePickers = getNodesByKind(graph.nodes, 'date_picker');
  const colorPickers = getNodesByKind(graph.nodes, 'color_picker');
  const ratings = getNodesByKind(graph.nodes, 'rating');

  // Emit user-authored Lean 4 Types, Tactics & Pure Definitions BEFORE ViewModel so App logic can call them!
  if (leanTypes.length > 0) {
    lines.push(`/-! ## User-Defined Lean 4 Algebraic Types, Structures & Typeclasses -/`);
    leanTypes.forEach((lt: LeanTypeNode) => {
      const nm = sanitizeIdent(lt.name, 'DomainType');
      const tp = (lt.typeParams || '').trim();
      const hdrParams = tp ? ` ${tp}` : '';
      if (lt.docComment?.trim()) lines.push(`/-- ${lt.docComment.trim()} -/`);
      if (lt.declKind === 'abbrev') {
        lines.push(`abbrev ${nm}${hdrParams} := ${(lt.body || 'Nat').trim()}`);
      } else {
        lines.push(`${lt.declKind} ${nm}${hdrParams} where`);
        (lt.body || '| default')
          .split('\n')
          .map((l) => l.trimEnd())
          .filter((l) => l.trim().length > 0)
          .forEach((l) => lines.push(`  ${l.trimStart()}`));
        if ((lt.declKind === 'inductive' || lt.declKind === 'structure') && lt.derivingList?.trim()) {
          lines.push(`  deriving ${lt.derivingList.trim()}`);
        }
      }
      lines.push(``);
    });
  }

  if (leanTactics.length > 0) {
    lines.push(`/-! ## User-Defined Lean 4 Tactic Macros & Notation -/`);
    leanTactics.forEach((tac: LeanTacticNode) => {
      if (tac.description?.trim()) lines.push(`-- ${tac.description.trim()}`);
      const pat = (tac.pattern || `"${sanitizeIdent(tac.name)}"`).trim();
      const exp = (tac.expansion || '`(tactic| omega)').trim();
      if (tac.declKind === 'macro') {
        lines.push(`macro ${pat} : tactic => ${exp}`);
      } else if (tac.declKind === 'syntax') {
        lines.push(`syntax ${pat} : tactic`);
      } else if (tac.declKind === 'notation') {
        lines.push(`notation ${pat} => ${exp}`);
      } else if (tac.declKind === 'simp_attr') {
        lines.push(`-- @[simp] attribute target: ${pat}`);
      }
      lines.push(``);
    });
  }

  if (leanDefs.length > 0) {
    lines.push(`/-! ## User-Defined Lean 4 Functions & Verified Algorithms (Callable from App & Proofs) -/`);
    leanDefs.forEach((ld: LeanDefNode) => {
      const nm = sanitizeIdent(ld.name, 'leanFn');
      const kwMap: Record<LeanDefNode['declKind'], string> = {
        def: 'def',
        partial_def: 'partial def',
        noncomputable_def: 'noncomputable def',
        instance: 'instance',
        opaque: 'opaque'
      };
      if (ld.docComment?.trim()) lines.push(`/-- ${ld.docComment.trim()} -/`);
      if (ld.attributes?.trim()) lines.push(ld.attributes.trim());
      const paramsPart = (ld.params || '').trim() ? ` ${ld.params.trim()}` : '';
      const retPart = (ld.returnType || 'Nat').trim();
      lines.push(`${kwMap[ld.declKind] || 'def'} ${nm}${paramsPart} : ${retPart} :=`);
      (ld.body || '0')
        .split('\n')
        .forEach((l) => lines.push(`  ${l}`));
      if (ld.terminationBy?.trim()) {
        lines.push(`termination_by ${ld.terminationBy.trim()}`);
      }
      lines.push(``);
    });
  }

  const collectionSchemas = getCollectionSchemas(graph.nodes);
  const stateNames = new Set(states.map((s) => s.name));
  const collectionNames = new Set(allListSources.map((c) => c.name));
  const computedNames = new Set(derivedNodes.map((c) => c.name));
  const symbolTypes: Record<string, LeanType | 'List'> = {};
  states.forEach((s) => {
    symbolTypes[s.name] = s.leanType;
  });
  allListSources.forEach((c) => {
    symbolTypes[c.name] = 'List';
  });
  derivedNodes.forEach((d) => {
    symbolTypes[d.name] = d.kind === 'predicate' ? 'Bool' : d.leanType;
  });

  const appName = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');

  // Identify two-way state setters (input, bounded slider, textarea, select, toggle)
  const inputSetters: InputSetter[] = [];
  const seenSetters = new Set<string>();
  const registerSetter = (nodeId: string, portId: string, clampMin?: number, clampMax?: number) => {
    const edge = getIncomingEdge(graph.edges, nodeId, portId);
    if (!edge) return;
    const src = getNodeById(graph.nodes, edge.fromNode);
    if (src && src.kind === 'state') {
      if (!seenSetters.has(src.name)) {
        seenSetters.add(src.name);
        inputSetters.push({
          ctor: `set${toPascalCase(src.name)}`,
          field: src.name,
          leanType: src.leanType,
          clampMin,
          clampMax
        });
      } else if (clampMin !== undefined && clampMax !== undefined) {
        // Preserve slider/rating bounds even if an input already registered this state
        const existing = inputSetters.find((s) => s.field === src.name);
        if (existing && existing.clampMin === undefined) {
          existing.clampMin = clampMin;
          existing.clampMax = clampMax;
        }
      }
    }
  };
  inputs.forEach((n) => registerSetter(n.id, 'value'));
  sliders.forEach((n) => registerSetter(n.id, 'value', Math.max(0, Math.floor(n.min)), Math.max(1, Math.floor(n.max))));
  textareas.forEach((n) => registerSetter(n.id, 'value'));
  selects.forEach((n) => registerSetter(n.id, 'value'));
  toggles.forEach((n) => registerSetter(n.id, 'checked'));
  chipGroups.forEach((n) => registerSetter(n.id, 'value'));
  datePickers.forEach((n) => registerSetter(n.id, 'value'));
  colorPickers.forEach((n) => registerSetter(n.id, 'value'));
  ratings.forEach((n) => registerSetter(n.id, 'value', 0, Math.max(1, Math.floor(n.maxStars || 5))));

  // Emit item structures for Collections & DataSources
  if (allListSources.length > 0) {
    lines.push(`/-! ## Typed Collection & DataSource Record Structures -/`);
    allListSources.forEach((col) => {
      const itemType = toPascalCase(col.itemName || `${col.name}Item`);
      lines.push(`structure ${itemType} where`);
      if (col.schema.length === 0) {
        lines.push(`  label : String`);
      } else {
        col.schema.forEach((f) => {
          lines.push(`  ${sanitizeIdent(f.name)} : ${f.type}`);
        });
      }
      lines.push(`  deriving Repr, BEq`);
      lines.push(``);
    });
  }

  lines.push(`/-! ## ViewModel State Structure -/`);
  lines.push(`structure ViewModel where`);
  if (states.length === 0 && allListSources.length === 0) {
    lines.push(`  unit : Unit := ()`);
  } else {
    states.forEach((s) => {
      lines.push(`  ${sanitizeIdent(s.name)} : ${s.leanType}`);
    });
    allListSources.forEach((col) => {
      const itemType = toPascalCase(col.itemName || `${col.name}Item`);
      lines.push(`  ${sanitizeIdent(col.name)} : List ${itemType}`);
    });
  }
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);

  lines.push(`def initState : ViewModel := {`);
  if (states.length === 0 && allListSources.length === 0) {
    lines.push(`  unit := ()`);
  } else {
    const initFieldLines: string[] = [];
    states.forEach((s) => {
      const val = coerceInitValue(s.initValue, s.leanType);
      initFieldLines.push(`  ${sanitizeIdent(s.name)} := ${leanLiteral(val, s.leanType)}`);
    });
    allListSources.forEach((col) => {
      const rawRows = col.kind === 'datasource' ? col.seedRows || [] : col.initialRows || [];
      const rowsLean = rawRows.map((r) => emitCollectionRowLean(col, r));
      const listLit = rowsLean.length ? `[\n    ${rowsLean.join(',\n    ')}\n  ]` : `[]`;
      initFieldLines.push(`  ${sanitizeIdent(col.name)} := ${listLit}`);
    });
    lines.push(initFieldLines.join(',\n'));
  }
  lines.push(`}`);
  lines.push(``);

  if (derivedNodes.length > 0) {
    lines.push(`/-! ## Derived Computed Properties & Reusable Predicates -/`);
    derivedNodes.forEach((d) => {
      const retType = d.kind === 'predicate' ? 'Bool' : d.leanType;
      let body = 'sorry';
      try {
        const ast = ExprEngine.parse(d.expr);
        body = ExprEngine.toLean(ast, {
          stateNames,
          computedNames,
          collectionNames,
          collectionSchemas,
          symbolTypes,
          asProp: false
        });
      } catch {
        body = `sorry -- parse error: ${d.expr}`;
      }
      lines.push(`def ViewModel.${sanitizeIdent(d.name)} (s : ViewModel) : ${retType} :=`);
      lines.push(`  ${body}`);
      lines.push(``);
    });
  }

  lines.push(`/-! ## Actions & Pure State Reducer -/`);
  lines.push(`inductive Action where`);
  if (actions.length === 0 && inputSetters.length === 0) {
    lines.push(`  | noop`);
  } else {
    actions.forEach((a) => {
      lines.push(`  | ${toPascalCase(a.name)}`);
    });
    inputSetters.forEach((st) => {
      lines.push(`  | ${st.ctor} (val : ${st.leanType})`);
    });
  }
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);

  const emittedUpdateBodies: string[] = [];
  lines.push(`def update (s : ViewModel) (a : Action) : ViewModel :=`);
  lines.push(`  match a with`);
  if (actions.length === 0 && inputSetters.length === 0) {
    lines.push(`  | .noop => s`);
  } else {
    actions.forEach((a) => {
      const ctor = toPascalCase(a.name);
      const guardEdge = getIncomingEdge(graph.edges, a.id, 'guard');
      const guardSrc = guardEdge ? getNodeById(graph.nodes, guardEdge.fromNode) : null;
      const guardIdent =
        guardSrc && (guardSrc.kind === 'state' || guardSrc.kind === 'computed' || guardSrc.kind === 'predicate')
          ? `s.${sanitizeIdent(guardSrc.name)}`
          : null;
      try {
        const assigns = ExprEngine.parseActionAssignments(a.expr);
        if (!assigns.length) {
          lines.push(`  | .${ctor} => s`);
        } else {
          const updates = assigns
            .map(({ field, ast }) => {
              const rhsLean = ExprEngine.toLean(ast, {
                stateNames,
                computedNames,
                collectionNames,
                collectionSchemas,
                symbolTypes,
                asProp: false
              });
              return `${sanitizeIdent(field)} := ${rhsLean}`;
            })
            .join(', ');
          emittedUpdateBodies.push(updates);
          if (guardIdent) {
            lines.push(`  | .${ctor} => if ${guardIdent} then { s with ${updates} } else s`);
          } else {
            lines.push(`  | .${ctor} => { s with ${updates} }`);
          }
        }
      } catch {
        lines.push(`  | .${ctor} => s -- parse error in: ${a.expr}`);
      }
    });
    inputSetters.forEach((st) => {
      if (st.leanType === 'Nat' && st.clampMin !== undefined && st.clampMax !== undefined) {
        const clamped = `Nat.min ${st.clampMax} (Nat.max ${st.clampMin} v)`;
        emittedUpdateBodies.push(clamped);
        lines.push(`  | .${st.ctor} v => { s with ${sanitizeIdent(st.field)} := ${clamped} }`);
      } else {
        lines.push(`  | .${st.ctor} v => { s with ${sanitizeIdent(st.field)} := v }`);
      }
    });
  }
  lines.push(``);

  lines.push(`/-! ## Formal Invariants & Preservation Theorems -/`);
  const invariantProps: string[] = [];
  if (invariants.length === 0) {
    lines.push(`def Invariant (_s : ViewModel) : Prop := True`);
  } else {
    invariants.forEach((inv) => {
      try {
        const ast = ExprEngine.parse(inv.expr);
        invariantProps.push(
          `(${ExprEngine.toLean(ast, {
            stateNames,
            computedNames,
            collectionNames,
            collectionSchemas,
            symbolTypes,
            asProp: true
          })})`
        );
      } catch {
        invariantProps.push(`True /- parse error: ${inv.expr} -/`);
      }
    });
    lines.push(`def Invariant (s : ViewModel) : Prop :=`);
    lines.push(`  ${invariantProps.join(' ∧\n  ')}`);
  }
  lines.push(``);

  const invText = invariantProps.join('\n');
  const updateText = emittedUpdateBodies.join('\n');
  const derivedByName = new Map(derivedNodes.map((c) => [c.name, c]));

  function collectReferencedDerived(exprTexts: string[]): string[] {
    const referenced = new Set<string>();
    const visit = (exprText: string): void => {
      try {
        const ast = ExprEngine.parse(exprText);
        if (
          ast.kind === 'binary' &&
          ast.op === '>=' &&
          ast.right.kind === 'literal' &&
          ast.right.value === 0 &&
          ast.left.kind === 'ident' &&
          symbolTypes[ast.left.name] === 'Nat'
        ) {
          return;
        }
        ExprEngine.collectIdents(ast).forEach((id) => {
          if (derivedByName.has(id) && !referenced.has(id)) {
            referenced.add(id);
            visit(derivedByName.get(id)!.expr);
          }
        });
      } catch {
        // ignore
      }
    };
    exprTexts.forEach(visit);
    return derivedNodes.filter((c) => referenced.has(c.name)).map((c) => `ViewModel.${sanitizeIdent(c.name)}`);
  }

  const computedUnfolds = collectReferencedDerived(invariants.map((i) => i.expr));
  const leanDefUnfolds = leanDefs.map((ld) => sanitizeIdent(ld.name, 'leanFn'));
  const usesPropOr = invText.includes('∨');
  const usesNatMin = updateText.includes('Nat.min');
  const usesNatMax = updateText.includes('Nat.max');
  const usesListFilter = derivedNodes.some(
    (d) => computedUnfolds.includes(`ViewModel.${sanitizeIdent(d.name)}`) && d.expr.includes('.count(')
  );
  const minMaxLemmas = [...(usesNatMin ? ['Nat.min_def'] : []), ...(usesNatMax ? ['Nat.max_def'] : [])];

  lines.push(`theorem init_preserves_inv : Invariant initState := by`);
  if (invariants.length === 0) {
    lines.push(`  trivial`);
  } else {
    const initUnfolds = ['initState', 'Invariant', ...computedUnfolds, ...leanDefUnfolds];
    lines.push(`  simp [${initUnfolds.join(', ')}]`);
  }
  lines.push(``);

  lines.push(`set_option linter.unusedVariables false in`);
  lines.push(`theorem step_preserves_inv (s : ViewModel) (a : Action) (h : Invariant s) :`);
  lines.push(`    Invariant (update s a) := by`);
  if (invariants.length === 0) {
    lines.push(`  trivial`);
  } else {
    const stepUnfolds = [
      'update',
      'Invariant',
      ...computedUnfolds,
      ...leanDefUnfolds,
      ...(usesPropOr ? ['Classical.or_iff_not_imp_left'] : [])
    ];
    lines.push(`  cases a <;> simp [${stepUnfolds.join(', ')}] at h ⊢`);
    if (invariants.length > 1 || invText.includes('∧')) {
      lines.push(`  all_goals repeat' apply And.intro`);
    }
    const tactics = ['simp_all', 'omega'];
    if (usesListFilter) tactics.push('(exact List.length_filter_le _ _)');
    if (minMaxLemmas.length > 0) {
      tactics.push(`(simp [${minMaxLemmas.join(', ')}] at h ⊢; (repeat' split) <;> omega)`);
    }
    tactics.push(`((repeat' split) <;> omega)`);
    tactics.push(`((repeat' split) <;> (first | omega | (simp_all; done)))`);
    tactics.push(`(split <;> (try (rename_i h_if; repeat' split at h_if)) <;> (repeat' split) <;> (first | omega | (simp_all; done)))`);
    lines.push(`  all_goals first | ${tactics.join(' | ')}`);
  }
  lines.push(``);

  // Helper to resolve localized string/src from a wired ResourceBundle
  const resolveWiredResource = (nodeId: string, resourceKey: string | undefined, fallback: string): string => {
    const resEdge = getIncomingEdge(graph.edges, nodeId, 'res');
    const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
    if (resNode && resNode.kind === 'resource' && resourceKey) {
      return resolveResourceValue(resNode, resourceKey, resNode.locales[0] || 'en') ?? fallback;
    }
    return fallback;
  };

  lines.push(`/-! ## Declarative Typed View Specification -/`);
  let hasListChildrenInView = false;

  function emitVNode(node: ViewNode | SubProgramNode, indent: number): string {
    const pad = ' '.repeat(indent);
    if (node.kind === 'subprogram') {
      return `${pad}.subprogram ${JSON.stringify(node.name)}`;
    }
    if (node.kind === 'container') {
      hasListChildrenInView = true;
      const children = getViewChildren(graph, node.id);
      if (!children.length) {
        return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} []`;
      }
      const childStrs = children.map((ch) => emitVNode(ch, indent + 2));
      return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} [\n${childStrs.join(',\n')}\n${pad}]`;
    }
    if (node.kind === 'scroll') {
      hasListChildrenInView = true;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      const maxH = Math.max(0, Math.round(node.maxHeightPx ?? 280));
      return `${pad}.scroll ${JSON.stringify(node.direction || 'vertical')} ${maxH} ${JSON.stringify(node.layout || 'col')} ${childBlock}`;
    }
    if (node.kind === 'card') {
      hasListChildrenInView = true;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.card ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.subtitle || '')} ${childBlock}`;
    }
    if (node.kind === 'modal') {
      hasListChildrenInView = true;
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const openFn =
        openSrc && (openSrc.kind === 'state' || openSrc.kind === 'computed' || openSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(openSrc.name)})`
          : `(fun _ => false)`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      const title = resolveWiredResource(node.id, node.resourceKey, node.title || node.name);
      return `${pad}.modal ${JSON.stringify(title)} ${openFn} ${childBlock}`;
    }
    if (node.kind === 'accordion') {
      hasListChildrenInView = true;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.accordion ${JSON.stringify(node.summary || node.name)} ${node.defaultOpen ? 'true' : 'false'} ${childBlock}`;
    }
    if (node.kind === 'conditional') {
      hasListChildrenInView = true;
      const whenEdge = getIncomingEdge(graph.edges, node.id, 'when');
      const whenSrc = whenEdge ? getNodeById(graph.nodes, whenEdge.fromNode) : null;
      const whenFn =
        whenSrc && (whenSrc.kind === 'state' || whenSrc.kind === 'computed' || whenSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(whenSrc.name)})`
          : `(fun _ => true)`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.conditional ${node.invert ? 'true' : 'false'} ${whenFn} ${childBlock}`;
    }
    if (node.kind === 'tabs') {
      hasListChildrenInView = true;
      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actFn =
        actSrc && (actSrc.kind === 'state' || actSrc.kind === 'computed')
          ? `(fun s => s.${sanitizeIdent(actSrc.name)})`
          : `(fun _ => 0)`;
      const labels = `[${(node.tabs || []).map((t) => JSON.stringify(t)).join(', ')}]`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.tabs ${labels} ${actFn} ${childBlock}`;
    }
    if (node.kind === 'text') {
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const prefix = node.prefixText || '';
      const suffix = node.suffixText || '';
      const staticVal = resolveWiredResource(node.id, node.resourceKey, node.staticText || '');
      let renderFn = `(fun _ => ${JSON.stringify(staticVal)})`;
      if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')) {
        const expr = `s.${sanitizeIdent(src.name)}`;
        const isStr = src.kind !== 'predicate' && src.leanType === 'String';
        const valStr = isStr ? expr : `toString ${expr}`;
        const parts: string[] = [];
        if (prefix) parts.push(JSON.stringify(prefix));
        parts.push(valStr);
        if (suffix) parts.push(JSON.stringify(suffix));
        renderFn = `(fun s => ${parts.join(' ++ ')})`;
      }
      return `${pad}.text ${JSON.stringify(node.tag || 'p')} ${renderFn}`;
    }
    if (node.kind === 'stat') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn =
        src && (src.kind === 'state' || src.kind === 'computed')
          ? `(fun s => toString s.${sanitizeIdent(src.name)})`
          : `(fun _ => ${JSON.stringify(node.staticValue || '0')})`;
      return `${pad}.stat ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.unit || '')} ${valFn}`;
    }
    if (node.kind === 'image') {
      const src = resolveWiredResource(node.id, node.resourceKey, node.src || '');
      return `${pad}.image ${JSON.stringify(src)} ${JSON.stringify(node.alt || '')}`;
    }
    if (node.kind === 'input') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      let valFn = `(fun _ => "")`;
      let onChg = `(fun _ => none)`;
      if (src && src.kind === 'state') {
        const nm = sanitizeIdent(src.name);
        const ctor = `set${toPascalCase(src.name)}`;
        valFn = src.leanType === 'String' ? `(fun s => s.${nm})` : `(fun s => toString s.${nm})`;
        if (src.leanType === 'Nat') onChg = `(fun raw => raw.toNat?.map .${ctor})`;
        else if (src.leanType === 'Int') onChg = `(fun raw => raw.toInt?.map .${ctor})`;
        else if (src.leanType === 'Bool') onChg = `(fun raw => some (.${ctor} (raw == "true")))`;
        else onChg = `(fun raw => some (.${ctor} raw))`;
      }
      return `${pad}.input ${JSON.stringify(node.inputType || 'text')} ${JSON.stringify(node.label || node.name)} ${valFn} ${onChg}`;
    }
    if (node.kind === 'slider') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => ${Math.max(0, Math.floor(node.min))})`;
      const onChg = src && src.kind === 'state' ? `(fun v => some (.set${toPascalCase(src.name)} v))` : `(fun _ => none)`;
      return `${pad}.slider ${JSON.stringify(node.label || node.name)} ${Math.max(0, Math.floor(node.min))} ${Math.max(1, Math.floor(node.max))} ${valFn} ${onChg}`;
    }
    if (node.kind === 'textarea') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "")`;
      const onChg = src && src.kind === 'state' ? `(fun raw => some (.set${toPascalCase(src.name)} raw))` : `(fun _ => none)`;
      return `${pad}.textarea ${JSON.stringify(node.label || node.name)} ${valFn} ${onChg}`;
    }
    if (node.kind === 'select') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "")`;
      const onChg = src && src.kind === 'state' ? `(fun raw => some (.set${toPascalCase(src.name)} raw))` : `(fun _ => none)`;
      const opts = `[${(node.options || []).map((o) => JSON.stringify(o)).join(', ')}]`;
      return `${pad}.select ${JSON.stringify(node.label || node.name)} ${opts} ${valFn} ${onChg}`;
    }
    if (node.kind === 'toggle') {
      const edge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const chkFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => false)`;
      const onChg = src && src.kind === 'state' ? `(fun b => some (.set${toPascalCase(src.name)} b))` : `(fun _ => none)`;
      return `${pad}.toggle ${JSON.stringify(node.label || node.name)} ${chkFn} ${onChg}`;
    }
    if (node.kind === 'button') {
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const disFn =
        disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(disSrc.name)})`
          : `(fun _ => false)`;
      const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
      const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
      const clkOpt = clkAct && clkAct.kind === 'action' ? `(some .${toPascalCase(clkAct.name)})` : `none`;
      const lbl = resolveWiredResource(node.id, node.resourceKey, node.label || node.name);
      return `${pad}.button ${JSON.stringify(lbl)} ${disFn} ${clkOpt}`;
    }
    if (node.kind === 'progress') {
      const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
      const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
      const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
      const valFn = valSrc && (valSrc.kind === 'state' || valSrc.kind === 'computed') ? `(fun s => s.${sanitizeIdent(valSrc.name)})` : `(fun _ => 0)`;
      const maxFn =
        maxSrc && (maxSrc.kind === 'state' || maxSrc.kind === 'computed')
          ? `(fun s => s.${sanitizeIdent(maxSrc.name)})`
          : `(fun _ => ${Math.max(1, Math.floor(node.max || 100))})`;
      return `${pad}.progress ${JSON.stringify(node.label || node.name)} ${valFn} ${maxFn}`;
    }
    if (node.kind === 'alert') {
      const visEdge = getIncomingEdge(graph.edges, node.id, 'visible');
      const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
      const visFn =
        visSrc && (visSrc.kind === 'state' || visSrc.kind === 'computed' || visSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(visSrc.name)})`
          : `(fun _ => true)`;
      const txtEdge = getIncomingEdge(graph.edges, node.id, 'text');
      const txtSrc = txtEdge ? getNodeById(graph.nodes, txtEdge.fromNode) : null;
      const bodyFn =
        txtSrc && (txtSrc.kind === 'state' || txtSrc.kind === 'computed')
          ? `(fun s => toString s.${sanitizeIdent(txtSrc.name)})`
          : `(fun _ => ${JSON.stringify(node.staticText || '')})`;
      return `${pad}.alert ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.variant || 'info')} ${visFn} ${bodyFn}`;
    }
    if (node.kind === 'list') {
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      let src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && src.kind === 'data_query') {
        const qEdge = getIncomingEdge(graph.edges, src.id, 'source');
        src = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
      }
      let itemsFn = `(fun _ => [])`;
      if (src && (src.kind === 'collection' || src.kind === 'datasource')) {
        const firstField = src.schema[0]?.name ? sanitizeIdent(src.schema[0].name) : null;
        itemsFn = firstField
          ? `(fun s => s.${sanitizeIdent(src.name)}.map (fun item => toString item.${firstField}))`
          : `(fun _ => [])`;
      }
      return `${pad}.list ${node.ordered ? 'true' : 'false'} ${JSON.stringify(node.emptyText || '')} ${itemsFn}`;
    }
    if (node.kind === 'table') {
      const edge = getIncomingEdge(graph.edges, node.id, 'rows');
      let src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && src.kind === 'data_query') {
        const qEdge = getIncomingEdge(graph.edges, src.id, 'source');
        src = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
      }
      const headers = `[${(node.columns || []).map((c) => JSON.stringify(c.header)).join(', ')}]`;
      let rowsFn = `(fun _ => [])`;
      if (src && (src.kind === 'collection' || src.kind === 'datasource')) {
        const fieldSet = new Set(src.schema.map((f) => f.name));
        const cells = (node.columns || []).map((c) => (fieldSet.has(c.key) ? `toString item.${sanitizeIdent(c.key)}` : `""`));
        rowsFn = `(fun s => s.${sanitizeIdent(src.name)}.map (fun item => [${cells.join(', ')}]))`;
      }
      return `${pad}.table ${headers} ${JSON.stringify(node.emptyText || '')} ${rowsFn}`;
    }
    if (node.kind === 'navbar') {
      const brand = resolveWiredResource(node.id, node.resourceKey, node.brand || node.name);
      const links = `[${(node.links || []).map((l) => JSON.stringify(l)).join(', ')}]`;
      return `${pad}.navbar ${JSON.stringify(brand)} ${links}`;
    }
    if (node.kind === 'badge') {
      const lbl = resolveWiredResource(node.id, node.resourceKey, node.label || node.name);
      return `${pad}.badge ${JSON.stringify(lbl)} ${JSON.stringify(node.variant || 'info')}`;
    }
    if (node.kind === 'avatar') {
      const src = resolveWiredResource(node.id, node.resourceKey, node.src || '');
      return `${pad}.avatar ${JSON.stringify(src)} ${JSON.stringify(node.initials || 'LU')} ${JSON.stringify(node.alt || '')} ${Math.max(16, Math.floor(node.sizePx || 36))}`;
    }
    if (node.kind === 'divider') {
      return `${pad}.divider ${JSON.stringify(node.label || '')} ${JSON.stringify(node.orientation || 'horizontal')}`;
    }
    if (node.kind === 'grid') {
      hasListChildrenInView = true;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.grid ${Math.max(1, Math.floor(node.columns || 2))} ${Math.max(0, Math.floor(node.gapPx || 12))} ${childBlock}`;
    }
    if (node.kind === 'split_view') {
      hasListChildrenInView = true;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      const ratio = Math.min(90, Math.max(10, Math.floor(node.ratioPercent || 50)));
      return `${pad}.splitView ${JSON.stringify(node.orientation || 'horizontal')} ${ratio} ${childBlock}`;
    }
    if (node.kind === 'drawer') {
      hasListChildrenInView = true;
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const openFn = openSrc && (openSrc.kind === 'state' || openSrc.kind === 'computed' || openSrc.kind === 'predicate')
        ? `(fun s => s.${sanitizeIdent(openSrc.name)})`
        : `(fun _ => false)`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.drawer ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.side || 'right')} ${openFn} ${childBlock}`;
    }
    if (node.kind === 'nav_rail') {
      hasListChildrenInView = true;
      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actFn =
        actSrc && (actSrc.kind === 'state' || actSrc.kind === 'computed')
          ? actSrc.leanType === 'String'
            ? `(fun s => s.${sanitizeIdent(actSrc.name)})`
            : `(fun s => toString s.${sanitizeIdent(actSrc.name)})`
          : `(fun _ => ${JSON.stringify(node.items?.[0]?.id || 'overview')})`;
      const itemLabels = `[${(node.items || []).map((it) => JSON.stringify(it.label || it.id)).join(', ')}]`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.navRail ${JSON.stringify(node.brand || node.name)} ${JSON.stringify(node.variant || 'sidebar')} ${itemLabels} ${actFn} ${childBlock}`;
    }
    if (node.kind === 'command_bar') {
      hasListChildrenInView = true;
      const itemLabels = `[${(node.items || []).map((it) => JSON.stringify(it.label || it.id)).join(', ')}]`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.commandBar ${JSON.stringify(node.title || node.name)} ${itemLabels} ${childBlock}`;
    }
    if (node.kind === 'dock_layout') {
      hasListChildrenInView = true;
      const l = Math.max(100, Math.floor(node.leftSizePx || 210));
      const r = Math.max(100, Math.floor(node.rightSizePx || 230));
      const b = Math.max(60, Math.floor(node.bottomSizePx || 120));
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.dockLayout ${JSON.stringify(node.title || node.name)} ${l} ${r} ${b} ${childBlock}`;
    }
    if (node.kind === 'dock_pane') {
      hasListChildrenInView = true;
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const openFn =
        openSrc && (openSrc.kind === 'state' || openSrc.kind === 'computed' || openSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(openSrc.name)})`
          : `(fun _ => true)`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.dockPane ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.zone || 'center')} ${openFn} ${childBlock}`;
    }
    if (node.kind === 'tab_view') {
      hasListChildrenInView = true;
      const actEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actFn =
        actSrc && (actSrc.kind === 'state' || actSrc.kind === 'computed') && actSrc.leanType === 'Nat'
          ? `(fun s => s.${sanitizeIdent(actSrc.name)})`
          : `(fun _ => 0)`;
      const children = getViewChildren(graph, node.id);
      const derivedLabels = (node.tabs || []).length
        ? (node.tabs || []).map((t) => t.label || t.id)
        : children.map((ch) => (ch.kind === 'tab_page' ? ch.title || ch.name : ch.name));
      const labelsList = `[${derivedLabels.map((l) => JSON.stringify(l)).join(', ')}]`;
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.tabView ${JSON.stringify(node.variant || 'underline')} ${JSON.stringify(node.tabPosition || 'top')} ${labelsList} ${actFn} ${childBlock}`;
    }
    if (node.kind === 'tab_page') {
      hasListChildrenInView = true;
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const disFn =
        disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(disSrc.name)})`
          : `(fun _ => ${node.disabled ? 'true' : 'false'})`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.tabPage ${JSON.stringify(node.title || node.name)} ${disFn} ${childBlock}`;
    }
    if (node.kind === 'chart') {
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      let valsFn = `(fun _ => [])`;
      if (src && (src.kind === 'collection' || src.kind === 'datasource')) {
        const lblF = src.schema.find((f) => f.name === node.labelField) ? sanitizeIdent(node.labelField) : sanitizeIdent(src.schema[0]?.name || 'title');
        const valF = src.schema.find((f) => f.name === node.valueField && f.type === 'Nat') ? sanitizeIdent(node.valueField) : null;
        valsFn = valF
          ? `(fun s => s.${sanitizeIdent(src.name)}.map (fun r => (toString r.${lblF}, r.${valF})))`
          : `(fun _ => [])`;
      }
      return `${pad}.chart ${JSON.stringify(node.chartType || 'bar')} ${JSON.stringify(node.title || node.name)} ${valsFn}`;
    }
    if (node.kind === 'canvas_2d') {
      return `${pad}.text "div" (fun _ => ${JSON.stringify(`Canvas2D(${node.name}, ${node.widthPx}x${node.heightPx})`)})`;
    }
    if (node.kind === 'viewport_3d') {
      return `${pad}.text "div" (fun _ => ${JSON.stringify(`Viewport3D(${node.name}, ${node.widthPx}x${node.heightPx}, fov=${node.fovDeg})`)})`;
    }
    if (node.kind === 'rich_document') {
      return `${pad}.text "article" (fun _ => ${JSON.stringify(`RichDocument(${node.name}, ${node.pageSize}, ${node.docTheme})`)})`;
    }
    if (node.kind === 'audio_editor') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`AudioEditor(${node.name}, ${node.title || node.name})`)})`;
    }
    if (node.kind === 'video_editor') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`VideoEditor(${node.name}, ${node.title || node.name})`)})`;
    }
    if (node.kind === 'ribbon') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`OfficeRibbon(${node.name}, ${node.appTitle}, ${node.layoutMode})`)})`;
    }
    if (node.kind === 'report_document') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`ReportDocument(${node.name}, ${node.title}, ${node.pageSize})`)})`;
    }
    if (node.kind === 'form_builder') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`FormBuilder(${node.name}, ${node.title}, ${node.layoutMode})`)})`;
    }
    if (node.kind === 'office_document') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`OfficeDocument(${node.name}, ${node.title}, ${node.officeFormat})`)})`;
    }
    if (node.kind === 'physics_world') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`PhysicsWorld(${node.name}, ${node.title}, g=${node.gravityY})`)})`;
    }
    if (node.kind === 'db_workbench') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`DbWorkbench(${node.name}, ${node.title})`)})`;
    }
    if (node.kind === 'hmi_dcs_console') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`HmiDcsConsole(${node.name}, ${node.plantName}, mode=${node.defaultOpMode})`)})`;
    }
    if (node.kind === 'hmi_trend_historian') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`HmiTrendHistorian(${node.name}, ${node.title})`)})`;
    }
    if (node.kind === 'ui_shader_surface') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`UiShaderSurface(${node.name}, ${node.defaultTarget})`)})`;
    }
    if (node.kind === 'shader_compute_studio') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`ShaderComputeStudio(${node.name}, particles=${node.particleCount})`)})`;
    }
    if (node.kind === 'matrix_workbench_view') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`MatrixWorkbenchView(${node.name}, ${node.defaultPlotKind})`)})`;
    }
    if (node.kind === 'dynsys_scope_view') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`DynSysScopeView(${node.name}, ${node.defaultTab})`)})`;
    }
    if (node.kind === 'design_artboard_view') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`DesignArtboardView(${node.name}, ${node.activeMode})`)})`;
    }
    if (node.kind === 'os_integration_workbench') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`OsIntegrationWorkbench(${node.name})`)})`;
    }
    if (node.kind === 'hw_mobile_workbench') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`HwMobileWorkbench(${node.name})`)})`;
    }
    if (node.kind === 'ui_virtual_list') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`UiVirtualList(${node.name}, ${node.itemCount} rows)`)})`;
    }
    if (node.kind === 'ui_framework_workbench') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`UiFrameworkWorkbench(${node.name})`)})`;
    }
    if (node.kind === 'test_workbench_view') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`TestWorkbenchView(${node.name})`)})`;
    }
    if (node.kind === 'design_system_board') {
      return `${pad}.text "section" (fun _ => ${JSON.stringify(`DesignSystemBoard(${node.name})`)})`;
    }
    if (node.kind === 'ui_atom') {
      return `${pad}.text "div" (fun _ => ${JSON.stringify(node.text || `UiAtom(${node.atomKind})`)})`;
    }
    if (node.kind === 'stepper') {
      const edge = getIncomingEdge(graph.edges, node.id, 'active');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const actFn = src && (src.kind === 'state' || src.kind === 'computed') ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => 0)`;
      const steps = `[${(node.steps || []).map((s) => JSON.stringify(s)).join(', ')}]`;
      return `${pad}.stepper ${steps} ${actFn}`;
    }
    if (node.kind === 'breadcrumb') {
      const items = `[${(node.items || []).map((i) => JSON.stringify(i)).join(', ')}]`;
      return `${pad}.breadcrumb ${items} ${JSON.stringify(node.separator || '/')}`;
    }
    if (node.kind === 'chip_group') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "")`;
      const onChg = src && src.kind === 'state' ? `(fun raw => some (.set${toPascalCase(src.name)} raw))` : `(fun _ => none)`;
      const opts = `[${(node.options || []).map((o) => JSON.stringify(o)).join(', ')}]`;
      return `${pad}.chipGroup ${JSON.stringify(node.label || node.name)} ${opts} ${valFn} ${onChg}`;
    }
    if (node.kind === 'date_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "")`;
      const onChg = src && src.kind === 'state' ? `(fun raw => some (.set${toPascalCase(src.name)} raw))` : `(fun _ => none)`;
      return `${pad}.datePicker ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.mode || 'date')} ${valFn} ${onChg}`;
    }
    if (node.kind === 'color_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "#2563eb")`;
      const onChg = src && src.kind === 'state' ? `(fun raw => some (.set${toPascalCase(src.name)} raw))` : `(fun _ => none)`;
      return `${pad}.colorPicker ${JSON.stringify(node.label || node.name)} ${valFn} ${onChg}`;
    }
    if (node.kind === 'rating') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => 0)`;
      const onChg = src && src.kind === 'state' ? `(fun v => some (.set${toPascalCase(src.name)} v))` : `(fun _ => none)`;
      return `${pad}.rating ${JSON.stringify(node.label || node.name)} ${Math.max(1, Math.floor(node.maxStars || 5))} ${valFn} ${onChg}`;
    }
    if (node.kind === 'code_block') {
      const edge = getIncomingEdge(graph.edges, node.id, 'code');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const codeFn =
        src && (src.kind === 'state' || src.kind === 'computed')
          ? `(fun s => toString s.${sanitizeIdent(src.name)})`
          : `(fun _ => ${JSON.stringify(node.staticCode || '')})`;
      return `${pad}.codeBlock ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.language || 'lean4')} ${codeFn}`;
    }
    if (node.kind === 'tree_view') {
      const labels = `[${(node.items || []).map((i) => JSON.stringify(i.label)).join(', ')}]`;
      return `${pad}.treeView ${JSON.stringify(node.title || node.name)} ${labels}`;
    }
    if (node.kind === 'templated_control') {
      hasListChildrenInView = true;
      const tplEdge = getIncomingEdge(graph.edges, node.id, 'template');
      const tplNode = tplEdge ? getNodeById(graph.nodes, tplEdge.fromNode) : null;
      const tplName = (tplNode && tplNode.kind === 'control_template' ? tplNode.templateName : node.templateName) || node.name;
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const disFn = disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate')
        ? `(fun s => s.${sanitizeIdent(disSrc.name)})`
        : `(fun _ => false)`;
      const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
      const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
      const clkOpt = clkAct && clkAct.kind === 'action' ? `(some .${toPascalCase(clkAct.name)})` : `none`;
      const children = getViewChildren(graph, node.id);
      const childBlock = children.length ? `[\n${children.map((ch) => emitVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.templatedControl ${JSON.stringify(tplName)} ${JSON.stringify(node.ariaLabel || node.name)} ${disFn} ${clkOpt} ${childBlock}`;
    }
    return `${pad}.text "span" (fun _ => "")`;
  }

  const roots = getRootViews(graph);
  const hasStateBoundSlider = getNodesByKind(graph.nodes, 'slider').some((sl) => {
    const e = getIncomingEdge(graph.edges, sl.id, 'value');
    const src = e ? getNodeById(graph.nodes, e.fromNode) : null;
    return Boolean(src && src.kind === 'state');
  });
  lines.push(`def rootView : VNode ViewModel Action :=`);
  if (roots.length === 0) {
    hasListChildrenInView = true;
    lines.push(`  .container "div" "col" []`);
  } else if (roots.length === 1) {
    lines.push(emitVNode(roots[0], 2));
  } else {
    hasListChildrenInView = true;
    lines.push(`  .container "main" "col" [`);
    lines.push(roots.map((r) => emitVNode(r, 4)).join(',\n'));
    lines.push(`  ]`);
  }
  lines.push(``);

  lines.push(`/-! ## Formal View Well-Formedness, State Bounds & Accessibility Proof -/`);
  const wfUnfolds = [
    'rootView',
    'VNode.wellFormed',
    ...(hasListChildrenInView ? ['VNode.listWellFormed'] : []),
    ...(hasStateBoundSlider && invariants.length > 0 ? ['Invariant'] : [])
  ].join(', ');
  lines.push(`set_option linter.unusedVariables false in`);
  lines.push(`theorem view_well_formed (s : ViewModel) (h : Invariant s) :`);
  lines.push(`    VNode.wellFormed s rootView := by`);
  if (hasStateBoundSlider && invariants.length > 0) {
    lines.push(`  simp [${wfUnfolds}] at h ⊢`);
    lines.push(`  repeat' apply And.intro`);
    lines.push(`  all_goals first | decide | omega`);
  } else {
    lines.push(`  simp [${wfUnfolds}]`);
    lines.push(`  all_goals first | decide | omega`);
  }
  lines.push(``);

  // Formally Verified Style Tokens & View Style-Binding Proof (WCAG AA Contrast & Typography)
  if (styles.length > 0) {
    const usedStyleTokens = [
      ...new Set(
        graph.edges
          .filter((e) => e.toPort === 'style')
          .map((e) => getNodeById(graph.nodes, e.fromNode))
          .filter((n): n is Extract<typeof n, { kind: 'style' }> => Boolean(n && n.kind === 'style'))
          .map((st) => st.tokenName || st.name)
      )
    ];
    lines.push(`/-! ## Formally Verified Design System Styles (WCAG Contrast & View Bindings) -/`);
    lines.push(`def usedStyleTokens : List String := [${usedStyleTokens.map((t) => JSON.stringify(t)).join(', ')}]`);
    lines.push(`def styleSheet : List StyleTokenSpec := [`);
    lines.push(
      styles
        .map((st) => {
          const eff = st.extendsToken ? resolveEffectiveStyleNode(st, styles).effective : st;
          const contrastX10 = computeWcagContrastX10(eff.fgHex, eff.bgHex);
          return `  { name := ${JSON.stringify(st.tokenName || st.name)}, bgHex := ${JSON.stringify(eff.bgHex)}, fgHex := ${JSON.stringify(eff.fgHex)}, contrastX10 := ${contrastX10}, minContrastX10 := ${Math.max(10, Math.floor(eff.minContrastX10 || 45))}, radiusPx := ${Math.max(0, Math.floor(eff.radiusPx || 0))}, fontSizePx := ${Math.max(0, Math.floor(eff.fontSizePx || 14))} }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem styles_wcag_aa : StyleBindingsValid styleSheet usedStyleTokens := by`);
    lines.push(`  decide`);
    lines.push(``);
  }

  // Formally Verified Resource & Localization Completeness Proof
  if (resources.length > 0) {
    lines.push(`/-! ## Formally Verified Resource & Localization Bundle -/`);
    const allLocales = [...new Set(resources.flatMap((r) => r.locales || []))];
    const allEntries = resources.flatMap((r) => r.entries || []);
    const usedKeys = [
      ...new Set(
        graph.nodes
          .filter((n) => n.category === 'view' && 'resourceKey' in n && typeof n.resourceKey === 'string' && n.resourceKey.trim())
          .map((n) => (n as { resourceKey: string }).resourceKey.trim())
      )
    ];
    lines.push(`def requiredLocales : List String := [${allLocales.map((l) => JSON.stringify(l)).join(', ')}]`);
    lines.push(`def usedResourceKeys : List String := [${usedKeys.map((k) => JSON.stringify(k)).join(', ')}]`);
    lines.push(`def resourceEntries : List ResourceEntrySpec := [`);
    lines.push(
      allEntries
        .map((entry) => {
          const pairs = Object.entries(entry.values || {}).map(([loc, val]) => `(${JSON.stringify(loc)}, ${JSON.stringify(val)})`);
          return `  { key := ${JSON.stringify(entry.key)}, locales := [${pairs.join(', ')}] }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem resources_resolved : ResourceBundleValid requiredLocales resourceEntries usedResourceKeys := by`);
    lines.push(`  decide`);
    lines.push(``);
  }

  // Formally Verified Data Sources, MS Access / SQL Foreign Keys & Declarative Data Queries
  if (dataSources.length > 0) {
    lines.push(`/-! ## Formally Verified Data Sources (REST, Firebase, MS Access, SQL, Local Files) -/`);
    lines.push(`def dataSources : List DataSourceSpec := [`);
    lines.push(
      dataSources
        .map((ds) => {
          const cols = `[${ds.schema.map((f) => JSON.stringify(f.name)).join(', ')}]`;
          const ep = (ds.endpoint || ds.firebaseCollection || ds.name).trim();
          return `  { name := ${JSON.stringify(ds.name)}, provider := ${JSON.stringify(ds.provider)}, endpoint := ${JSON.stringify(ep)}, primaryKey := ${JSON.stringify(ds.primaryKeyField || '')}, columns := ${cols} }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem data_sources_valid : DataSourcesValid dataSources := by`);
    lines.push(`  decide`);
    lines.push(``);

    const fkSpecs: string[] = [];
    for (const ds of dataSources) {
      for (const f of ds.schema) {
        if (!f.foreignKey || !f.foreignKey.targetSource || !f.foreignKey.targetField) continue;
        const targetNode = allListSources.find((x) => x.name === f.foreignKey!.targetSource);
        const childRows = ds.seedRows || [];
        const parentRows = targetNode
          ? targetNode.kind === 'datasource'
            ? targetNode.seedRows || []
            : targetNode.initialRows || []
          : [];
        const childKeys = childRows.map((r) => JSON.stringify(String(r[f.name] ?? ''))).join(', ');
        const parentKeys = parentRows.map((r) => JSON.stringify(String(r[f.foreignKey!.targetField] ?? ''))).join(', ');
        fkSpecs.push(
          `  { sourceName := ${JSON.stringify(ds.name)}, fieldName := ${JSON.stringify(f.name)}, targetName := ${JSON.stringify(f.foreignKey.targetSource)}, targetField := ${JSON.stringify(f.foreignKey.targetField)}, childKeys := [${childKeys}], parentKeys := [${parentKeys}] }`
        );
      }
    }
    if (fkSpecs.length > 0) {
      lines.push(`/-! ## Relational Foreign-Key Referential Integrity Proof -/`);
      lines.push(`def foreignKeyChecks : List ForeignKeyCheckSpec := [`);
      lines.push(fkSpecs.join(',\n'));
      lines.push(`]`);
      lines.push(``);
      lines.push(`theorem foreign_keys_valid : ForeignKeysValid foreignKeyChecks := by`);
      lines.push(`  decide`);
      lines.push(``);
    }
  }

  if (dataQueries.length > 0) {
    lines.push(`/-! ## Formally Verified Declarative Data Queries (Filter, Join & Sort Columns) -/`);
    lines.push(`def dataQueries : List DataQuerySpec := [`);
    lines.push(
      dataQueries
        .map((dq) => {
          const effCols = getEffectiveQuerySchema(graph, dq).map((f) => f.name);
          const usedCols = [dq.sortBy, dq.searchField, dq.aggregateField].filter(
            (c): c is string => Boolean(c && c.trim())
          );
          return `  { name := ${JSON.stringify(dq.name)}, sourceColumns := [${effCols.map((c) => JSON.stringify(c)).join(', ')}], usedColumns := [${usedCols.map((c) => JSON.stringify(c)).join(', ')}] }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem data_queries_valid : DataQueriesValid dataQueries := by`);
    lines.push(`  decide`);
    lines.push(``);
  }

  const effectiveControlTemplates: ControlTemplateNode[] = [...controlTemplates];
  if (graph.nodes.some((n) => n.category === 'template')) {
    const compiled = specGraphToControlTemplate(graph);
    effectiveControlTemplates.push({
      id: 'tpl_scope_compiled',
      category: 'design',
      kind: 'control_template',
      name: compiled.templateName || 'ControlTemplate',
      templateName: compiled.templateName,
      targetKind: compiled.targetKind,
      rootContainer: compiled.rootContainer,
      rootGapPx: compiled.rootGapPx,
      rootColumns: compiled.rootColumns,
      rootMaxHeightPx: compiled.rootMaxHeightPx,
      rootAlign: compiled.rootAlign,
      rootBg: compiled.rootBg,
      rootFg: compiled.rootFg,
      rootBorder: compiled.rootBorder,
      rootRadius: compiled.rootRadius,
      rootPadding: compiled.rootPadding,
      description: compiled.description,
      props: compiled.props,
      parts: compiled.parts,
      stateTriggers: compiled.stateTriggers,
      templateSpecGraph: graph,
      x: 0,
      y: 0
    });
  }

  if (effectiveControlTemplates.length > 0) {
    lines.push(`/-! ## Formally Verified Templated Controls & Resource Bindings -/`);
    lines.push(`def controlTemplates : List ControlTemplateSpec := [`);
    lines.push(
      effectiveControlTemplates
        .map((tpl) => {
          const resEdge = getIncomingEdge(graph.edges, tpl.id, 'res');
          const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
          const ctxBundle = options.contextResourceBundle || null;
          const availResKeys =
            resNode && resNode.kind === 'resource'
              ? [...new Set([...(resNode.tokens ?? []).map((t) => t.key), ...(resNode.entries ?? []).map((e) => e.key)])]
              : ctxBundle
                ? [...new Set([...(ctxBundle.tokens ?? []).map((t) => t.key), ...(ctxBundle.entries ?? []).map((e) => e.key)])]
                : resources.flatMap((r) => [...(r.tokens ?? []).map((t) => t.key), ...(r.entries ?? []).map((e) => e.key)]);
          const declaredProps = (tpl.props ?? []).map((p) => p.name);
          const usedProps = extractTemplatePropRefs(tpl);
          const usedResKeys = extractTemplateResourceKeys(tpl);
          const finalAvailRes = availResKeys.length > 0 ? availResKeys : usedResKeys;
          const visualCount = getControlTemplateVisualCount(tpl);
          return `  { name := ${JSON.stringify(tpl.templateName || tpl.name)}, targetKind := ${JSON.stringify(tpl.targetKind || 'custom')}, declaredProps := [${declaredProps.map((p) => JSON.stringify(p)).join(', ')}], usedProps := [${usedProps.map((p) => JSON.stringify(p)).join(', ')}], availableResKeys := [${[...new Set(finalAvailRes)].map((k) => JSON.stringify(k)).join(', ')}], usedResKeys := [${usedResKeys.map((k) => JSON.stringify(k)).join(', ')}], partCount := ${visualCount} }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem control_templates_valid : ControlTemplatesValid controlTemplates := by`);
    lines.push(`  decide`);
    lines.push(``);
  }

  const stateMachines = getNodesByKind(graph.nodes, 'state_machine');
  if (stateMachines.length > 0) {
    lines.push(`/-! ## Formally Verified Finite State Machines (FSMs) -/`);
    lines.push(`def stateMachines : List FSMSpec := [`);
    lines.push(
      stateMachines
        .map((sm) => {
          const statesLit = (sm.states ?? []).map((s) => JSON.stringify(s)).join(', ');
          const termLit = (sm.terminalStates ?? []).map((s) => JSON.stringify(s)).join(', ');
          const transLit = (sm.transitions ?? [])
            .map(
              (tr) =>
                `{ fromState := ${JSON.stringify(tr.from)}, event := ${JSON.stringify(tr.event)}, toState := ${JSON.stringify(tr.to)} }`
            )
            .join(', ');
          return `  { name := ${JSON.stringify(sm.name)}, states := [${statesLit}], initialState := ${JSON.stringify(sm.initialState)}, terminalStates := [${termLit}], transitions := [${transLit}] }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem state_machines_valid : FSMsValid stateMachines := by`);
    lines.push(`  decide`);
    lines.push(``);
  }

  const validators = getNodesByKind(graph.nodes, 'validator');
  if (validators.length > 0) {
    lines.push(`/-! ## Formally Verified Multi-Rule Validators -/`);
    lines.push(`def validators : List ValidatorSpec := [`);
    lines.push(
      validators
        .map((v) => {
          const rulesLit = (v.rules ?? [])
            .map((r) => `{ label := ${JSON.stringify(r.label)}, message := ${JSON.stringify(r.message || r.label)} }`)
            .join(', ');
          return `  { name := ${JSON.stringify(v.name)}, rules := [${rulesLit}] }`;
        })
        .join(',\n')
    );
    lines.push(`]`);
    lines.push(``);
    lines.push(`theorem validators_valid : ValidatorsValid validators := by`);
    lines.push(`  decide`);
    lines.push(``);
  }

  lines.push(`def uiSpec : UISpec ViewModel Action where`);
  lines.push(`  title := ${JSON.stringify(appName)}`);
  lines.push(`  initState := initState`);
  lines.push(`  update := update`);
  lines.push(`  invariant := Invariant`);
  lines.push(`  init_ok := init_preserves_inv`);
  lines.push(`  step_ok := step_preserves_inv`);
  lines.push(`  view := rootView`);
  lines.push(``);
  lines.push(`theorem reachable_view_well_formed (trace : List Action) :`);
  lines.push(`    VNode.wellFormed (uiSpec.runActions initState trace) rootView :=`);
  lines.push(`  uiSpec.reachable_view_well_formed view_well_formed trace`);
  lines.push(``);
  lines.push(`theorem update_deterministic (s : ViewModel) (a : Action) (s₁ s₂ : ViewModel)`);
  lines.push(`    (h₁ : update s a = s₁) (h₂ : update s a = s₂) : s₁ = s₂ :=`);
  lines.push(`  uiSpec.update_deterministic s a s₁ s₂ h₁ h₂`);
  lines.push(``);

  // User-Defined Mathematical Verification Rules (Hoare Triples, View Constraints, Reachability Witnesses)
  if (proofRules.length > 0) {
    lines.push(`/-! ## User-Defined Formal Verification Rules -/`);
    proofRules.forEach((rule) => {
      const thmName = `rule_${sanitizeIdent(rule.name, 'userRule')}`;
      const preText = rule.preconditionExpr?.trim() || 'true';
      let preProp = 'True';
      let postProp = 'True';
      try {
        preProp = ExprEngine.toLean(ExprEngine.parse(preText), {
          stateNames,
          computedNames,
          collectionNames,
          collectionSchemas,
          symbolTypes,
          asProp: true
        });
      } catch {
        preProp = 'True';
      }
      try {
        postProp = ExprEngine.toLean(ExprEngine.parse(rule.expr || 'true'), {
          stateNames,
          computedNames,
          collectionNames,
          collectionSchemas,
          symbolTypes,
          asProp: true
        });
      } catch {
        postProp = 'True';
      }

      const ruleDerived = collectReferencedDerived([preText, rule.expr || 'true']);

      if (rule.ruleKind === 'transition' && rule.targetActionName) {
        const actCtor = toPascalCase(rule.targetActionName);
        const unfolds = ['HoareTriple', 'update', 'Invariant', ...ruleDerived];
        lines.push(`set_option linter.unusedVariables false in`);
        lines.push(`theorem ${thmName} : HoareTriple update Invariant (fun s => ${preProp}) (fun s => ${postProp}) .${actCtor} := by`);
        lines.push(`  intro s hInv hPre`);
        lines.push(`  simp [${unfolds.join(', ')}] at hInv hPre ⊢`);
        if (minMaxLemmas.length > 0) {
          lines.push(`  solve | simp_all | omega | (simp [${minMaxLemmas.join(', ')}] at hInv hPre ⊢; split <;> omega) | (simp [${minMaxLemmas.join(', ')}] at hInv hPre ⊢; split <;> split <;> omega)`);
        } else {
          lines.push(`  solve | simp_all | omega | (split <;> omega)`);
        }
        lines.push(``);
      } else if (rule.ruleKind === 'reachability') {
        const traceTerms = (rule.witnessActions ?? []).map((a) => `.${toPascalCase(a)}`).join(', ');
        lines.push(`theorem ${thmName} : ReachableGoal uiSpec (fun s => ${postProp}) := by`);
        lines.push(`  refine ⟨[${traceTerms}], ?_⟩`);
        lines.push(`  simp [uiSpec, UISpec.runActions, initState, update${ruleDerived.length ? ', ' + ruleDerived.join(', ') : ''}]`);
        lines.push(``);
      } else {
        const unfolds = ['ViewConstraint', 'Invariant', ...ruleDerived];
        lines.push(`set_option linter.unusedVariables false in`);
        lines.push(`theorem ${thmName} : ViewConstraint Invariant (fun s => ${preProp}) (fun s => ${postProp}) := by`);
        lines.push(`  intro s hInv hPre`);
        lines.push(`  simp [${unfolds.join(', ')}] at hInv hPre ⊢`);
        lines.push(`  solve | simp_all | omega | decide`);
        lines.push(``);
        lines.push(`theorem reachable_${thmName} (trace : List Action)`);
        lines.push(`    (hPre : (fun s => ${preProp}) (uiSpec.runActions initState trace)) :`);
        lines.push(`    (fun s => ${postProp}) (uiSpec.runActions initState trace) :=`);
        lines.push(`  uiSpec.reachable_satisfies_view_constraint _ _ ${thmName} trace hPre`);
        lines.push(``);
      }
    });
  }

  // User-Authored Full Lean 4 Theorems, Lemmas, Examples & Axioms
  if (leanTheorems.length > 0) {
    lines.push(`/-! ## User-Authored Lean 4 Theorems & Tactic Proofs -/`);
    leanTheorems.forEach((lt: LeanTheoremNode) => {
      const paramsPart = (lt.params || '').trim() ? ` ${lt.params.trim()}` : '';
      const stmt = (lt.statement || 'True').trim();
      const bodyLines = (lt.tactics || 'trivial')
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.trim().length > 0);
      if (lt.declKind === 'axiom') {
        if (lt.description?.trim()) lines.push(`/-- ${lt.description.trim()} -/`);
        if (lt.attributes?.trim()) lines.push(lt.attributes.trim());
        const nm = sanitizeIdent(lt.name, 'user_axiom');
        lines.push(`axiom ${nm}${paramsPart} : ${stmt}`);
      } else if (lt.declKind === 'example') {
        lines.push(`set_option linter.unusedVariables false in`);
        if (lt.description?.trim()) lines.push(`-- ${lt.description.trim()}`);
        if (lt.proofMode === 'term') {
          lines.push(`example${paramsPart} : ${stmt} :=\n  ${bodyLines.join('\n  ') || 'trivial'}`);
        } else {
          lines.push(`example${paramsPart} : ${stmt} := by`);
          bodyLines.forEach((l) => lines.push(`  ${l}`));
        }
      } else {
        const nm = sanitizeIdent(lt.name, 'user_theorem');
        lines.push(`set_option linter.unusedVariables false in`);
        if (lt.description?.trim()) lines.push(`/-- ${lt.description.trim()} -/`);
        if (lt.attributes?.trim()) lines.push(lt.attributes.trim());
        if (lt.proofMode === 'term') {
          lines.push(`theorem ${nm}${paramsPart} :\n    ${stmt} :=\n  ${bodyLines.join('\n  ') || 'trivial'}`);
        } else {
          lines.push(`theorem ${nm}${paramsPart} :\n    ${stmt} := by`);
          bodyLines.forEach((l) => lines.push(`  ${l}`));
        }
      }
      lines.push(``);
    });
  }

  // Pass customFuncs implicitly used above
  void customFuncs;

  if (importLeanUI && !isNested) {
    const leanTypeCtor = (t: LeanType | 'List'): string => {
      if (t === 'Nat') return '.nat';
      if (t === 'Int') return '.int';
      if (t === 'Bool') return '.bool';
      if (t === 'List') return '.list';
      return '.string';
    };

    const initExprTerm = (val: ReturnType<typeof coerceInitValue>, t: LeanType): string => {
      if (t === 'Nat') return `.litNat ${val}`;
      if (t === 'Int') return Number(val) < 0 ? `.litInt (${val})` : `.litInt ${val}`;
      if (t === 'Bool') return `.litBool ${val ? 'true' : 'false'}`;
      return `.litStr ${JSON.stringify(String(val ?? ''))}`;
    };

    const emitReactiveVNode = (node: ViewNode | SubProgramNode, indent: number): string => {
      const pad = ' '.repeat(indent);
      if (node.kind === 'subprogram') return `${pad}.subprogram ${JSON.stringify(node.name)}`;
      if (node.kind === 'container') {
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} ${JSON.stringify(node.styleVariant || 'card')} ${block}`;
      }
      if (node.kind === 'scroll') {
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        const maxH = Math.max(0, Math.round(node.maxHeightPx ?? 280));
        return `${pad}.scroll ${JSON.stringify(node.direction || 'vertical')} ${maxH} ${JSON.stringify(node.layout || 'col')} ${block}`;
      }
      if (node.kind === 'card') {
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.card ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.subtitle || '')} ${JSON.stringify(node.footerText || '')} ${block}`;
      }
      if (node.kind === 'modal') {
        const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
        const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
        const openKey = openSrc && (openSrc.kind === 'state' || openSrc.kind === 'computed' || openSrc.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(openSrc.name))})` : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.modal ${JSON.stringify(node.title || node.name)} ${openKey} ${block}`;
      }
      if (node.kind === 'accordion') {
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.accordion ${JSON.stringify(node.summary || node.name)} ${node.defaultOpen ? 'true' : 'false'} ${block}`;
      }
      if (node.kind === 'conditional') {
        const whenEdge = getIncomingEdge(graph.edges, node.id, 'when');
        const whenSrc = whenEdge ? getNodeById(graph.nodes, whenEdge.fromNode) : null;
        const whenKey = whenSrc && (whenSrc.kind === 'state' || whenSrc.kind === 'computed' || whenSrc.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(whenSrc.name))})` : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.conditional ${node.invert ? 'true' : 'false'} ${whenKey} ${block}`;
      }
      if (node.kind === 'tabs') {
        const labels = `[${(node.tabs || []).map((t) => JSON.stringify(t)).join(', ')}]`;
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.tabs ${labels} none ${block}`;
      }
      if (node.kind === 'text') {
        const edge = getIncomingEdge(graph.edges, node.id, 'text');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindKey = src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const staticVal = resolveWiredResource(node.id, node.resourceKey, node.staticText || '');
        return `${pad}.text ${JSON.stringify(node.tag || 'p')} ${JSON.stringify(staticVal)} ${JSON.stringify(node.prefixText || '')} ${JSON.stringify(node.suffixText || '')} ${bindKey}`;
      }
      if (node.kind === 'stat') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindKey = src && (src.kind === 'state' || src.kind === 'computed') ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.stat ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.unit || '')} ${JSON.stringify(node.staticValue || '0')} ${bindKey}`;
      }
      if (node.kind === 'image') {
        const src = resolveWiredResource(node.id, node.resourceKey, node.src || '');
        return `${pad}.image ${JSON.stringify(src)} ${JSON.stringify(node.alt || '')}`;
      }
      if (node.kind === 'input') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindState = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const bindType: LeanType =
          src && (src.kind === 'state' || src.kind === 'computed')
            ? src.leanType
            : node.inputType === 'number' || node.inputType === 'range'
              ? 'Nat'
              : node.inputType === 'checkbox'
                ? 'Bool'
                : 'String';
        return `${pad}.input ${JSON.stringify(node.inputType || 'text')} ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.placeholder || '')} ${bindState} ${leanTypeCtor(bindType)}`;
      }
      if (node.kind === 'slider') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindState = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.slider ${JSON.stringify(node.label || node.name)} ${Math.max(0, Math.floor(node.min))} ${Math.max(1, Math.floor(node.max))} ${Math.max(1, Math.floor(node.step || 1))} ${JSON.stringify(node.unit || '')} ${bindState}`;
      }
      if (node.kind === 'textarea') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindState = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.textarea ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.placeholder || '')} ${Math.max(1, node.rows || 3)} ${bindState}`;
      }
      if (node.kind === 'select') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindState = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const opts = `[${(node.options || []).map((o) => JSON.stringify(o)).join(', ')}]`;
        return `${pad}.select ${JSON.stringify(node.label || node.name)} ${opts} ${bindState}`;
      }
      if (node.kind === 'toggle') {
        const edge = getIncomingEdge(graph.edges, node.id, 'checked');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindState = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.toggle ${JSON.stringify(node.label || node.name)} ${bindState}`;
      }
      if (node.kind === 'progress') {
        const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
        const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
        const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
        const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
        const valKey = valSrc && (valSrc.kind === 'state' || valSrc.kind === 'computed') ? `(some ${JSON.stringify(sanitizeIdent(valSrc.name))})` : 'none';
        const maxKey = maxSrc && (maxSrc.kind === 'state' || maxSrc.kind === 'computed') ? `(some ${JSON.stringify(sanitizeIdent(maxSrc.name))})` : 'none';
        return `${pad}.progress ${JSON.stringify(node.label || node.name)} ${Math.max(1, Math.floor(node.max || 100))} ${valKey} ${maxKey}`;
      }
      if (node.kind === 'alert') {
        const visEdge = getIncomingEdge(graph.edges, node.id, 'visible');
        const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
        const visKey = visSrc && (visSrc.kind === 'state' || visSrc.kind === 'computed' || visSrc.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(visSrc.name))})` : 'none';
        return `${pad}.alert ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.staticText || '')} ${JSON.stringify(node.variant || 'info')} ${visKey}`;
      }
      if (node.kind === 'list') {
        const edge = getIncomingEdge(graph.edges, node.id, 'items');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && src.kind === 'collection' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.list ${node.ordered ? 'true' : 'false'} ${JSON.stringify(node.itemTemplate || '{title}')} ${JSON.stringify(node.emptyText || '')} ${key}`;
      }
      if (node.kind === 'table') {
        const edge = getIncomingEdge(graph.edges, node.id, 'rows');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && src.kind === 'collection' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const headers = `[${(node.columns || []).map((c) => JSON.stringify(c.header)).join(', ')}]`;
        const keys = `[${(node.columns || []).map((c) => JSON.stringify(c.key)).join(', ')}]`;
        return `${pad}.table ${headers} ${keys} ${JSON.stringify(node.emptyText || '')} ${key}`;
      }
      if (node.kind === 'navbar') {
        const brand = resolveWiredResource(node.id, node.resourceKey, node.brand || node.name);
        const links = `[${(node.links || []).map((l) => JSON.stringify(l)).join(', ')}]`;
        return `${pad}.navbar ${JSON.stringify(brand)} ${links}`;
      }
      if (node.kind === 'badge') {
        const edge = getIncomingEdge(graph.edges, node.id, 'text');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindKey = src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const lbl = resolveWiredResource(node.id, node.resourceKey, node.label || node.name);
        return `${pad}.badge ${JSON.stringify(lbl)} ${JSON.stringify(node.variant || 'info')} ${bindKey}`;
      }
      if (node.kind === 'avatar') {
        const src = resolveWiredResource(node.id, node.resourceKey, node.src || '');
        return `${pad}.avatar ${JSON.stringify(src)} ${JSON.stringify(node.initials || 'LU')} ${JSON.stringify(node.alt || '')} ${Math.max(16, Math.floor(node.sizePx || 36))}`;
      }
      if (node.kind === 'divider') {
        return `${pad}.divider ${JSON.stringify(node.label || '')} ${JSON.stringify(node.orientation || 'horizontal')}`;
      }
      if (node.kind === 'grid') {
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.grid ${Math.max(1, Math.floor(node.columns || 2))} ${Math.max(0, Math.floor(node.gapPx || 12))} ${block}`;
      }
      if (node.kind === 'split_view') {
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.splitView ${JSON.stringify(node.orientation || 'horizontal')} ${Math.min(90, Math.max(10, Math.floor(node.ratioPercent || 50)))} ${block}`;
      }
      if (node.kind === 'drawer') {
        const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
        const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
        const openKey = openSrc && (openSrc.kind === 'state' || openSrc.kind === 'computed' || openSrc.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(openSrc.name))})` : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.drawer ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.side || 'right')} ${openKey} ${block}`;
      }
      if (node.kind === 'nav_rail') {
        const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
        const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
        const actKey = actSrc ? `(some ${JSON.stringify(sanitizeIdent(actSrc.name))})` : 'none';
        const labels = `[${(node.items || []).map((it) => JSON.stringify(it.label || it.id)).join(', ')}]`;
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.navRail ${JSON.stringify(node.brand || node.name)} ${JSON.stringify(node.variant || 'sidebar')} ${labels} ${actKey} ${block}`;
      }
      if (node.kind === 'command_bar') {
        const qEdge = getIncomingEdge(graph.edges, node.id, 'query');
        const qSrc = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
        const qKey = qSrc ? `(some ${JSON.stringify(sanitizeIdent(qSrc.name))})` : 'none';
        const labels = `[${(node.items || []).map((it) => JSON.stringify(it.label || it.id)).join(', ')}]`;
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.commandBar ${JSON.stringify(node.title || node.name)} ${labels} ${qKey} ${block}`;
      }
      if (node.kind === 'dock_layout') {
        const l = Math.max(100, Math.floor(node.leftSizePx || 210));
        const r = Math.max(100, Math.floor(node.rightSizePx || 230));
        const b = Math.max(60, Math.floor(node.bottomSizePx || 120));
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.dockLayout ${JSON.stringify(node.title || node.name)} ${l} ${r} ${b} ${block}`;
      }
      if (node.kind === 'dock_pane') {
        const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
        const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
        const openKey = openSrc ? `(some ${JSON.stringify(sanitizeIdent(openSrc.name))})` : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.dockPane ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.zone || 'center')} ${openKey} ${block}`;
      }
      if (node.kind === 'tab_view') {
        const actEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
        const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
        const actKey = actSrc ? `(some ${JSON.stringify(sanitizeIdent(actSrc.name))})` : 'none';
        const children = getViewChildren(graph, node.id);
        const derivedLabels = (node.tabs || []).length
          ? (node.tabs || []).map((t) => t.label || t.id)
          : children.map((ch) => (ch.kind === 'tab_page' ? ch.title || ch.name : ch.name));
        const labels = `[${derivedLabels.map((l) => JSON.stringify(l)).join(', ')}]`;
        const block = children.length ? `[\n${children.map((ch) => emitReactiveVNode(ch, indent + 2)).join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.tabView ${JSON.stringify(node.variant || 'underline')} ${JSON.stringify(node.tabPosition || 'top')} ${labels} ${actKey} ${block}`;
      }
      if (node.kind === 'tab_page') {
        const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
        const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
        const disKey = disSrc ? `(some ${JSON.stringify(sanitizeIdent(disSrc.name))})` : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.tabPage ${JSON.stringify(node.title || node.name)} ${disKey} ${block}`;
      }
      if (node.kind === 'chart') {
        const edge = getIncomingEdge(graph.edges, node.id, 'items');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && (src.kind === 'collection' || src.kind === 'datasource') ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.chart ${JSON.stringify(node.chartType || 'bar')} ${JSON.stringify(node.title || node.name)} ${key}`;
      }
      if (node.kind === 'canvas_2d') {
        return `${pad}.text "div" ${JSON.stringify(`Canvas2D(${node.name}, ${node.widthPx}x${node.heightPx})`)} "" "" none`;
      }
      if (node.kind === 'viewport_3d') {
        return `${pad}.text "div" ${JSON.stringify(`Viewport3D(${node.name}, ${node.widthPx}x${node.heightPx})`)} "" "" none`;
      }
      if (node.kind === 'rich_document') {
        return `${pad}.text "article" ${JSON.stringify(`RichDocument(${node.name}, ${node.pageSize})`)} "" "" none`;
      }
      if (node.kind === 'audio_editor') {
        return `${pad}.text "section" ${JSON.stringify(`AudioEditor(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'video_editor') {
        return `${pad}.text "section" ${JSON.stringify(`VideoEditor(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'ribbon') {
        return `${pad}.text "section" ${JSON.stringify(`OfficeRibbon(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'report_document') {
        return `${pad}.text "section" ${JSON.stringify(`ReportDocument(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'form_builder') {
        return `${pad}.text "section" ${JSON.stringify(`FormBuilder(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'office_document') {
        return `${pad}.text "section" ${JSON.stringify(`OfficeDocument(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'physics_world') {
        return `${pad}.text "section" ${JSON.stringify(`PhysicsWorld(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'db_workbench') {
        return `${pad}.text "section" ${JSON.stringify(`DbWorkbench(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'hmi_dcs_console') {
        return `${pad}.text "section" ${JSON.stringify(`HmiDcsConsole(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'hmi_trend_historian') {
        return `${pad}.text "section" ${JSON.stringify(`HmiTrendHistorian(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'ui_shader_surface') {
        return `${pad}.text "section" ${JSON.stringify(`UiShaderSurface(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'shader_compute_studio') {
        return `${pad}.text "section" ${JSON.stringify(`ShaderComputeStudio(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'matrix_workbench_view') {
        return `${pad}.text "section" ${JSON.stringify(`MatrixWorkbenchView(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'dynsys_scope_view') {
        return `${pad}.text "section" ${JSON.stringify(`DynSysScopeView(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'design_artboard_view') {
        return `${pad}.text "section" ${JSON.stringify(`DesignArtboardView(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'os_integration_workbench') {
        return `${pad}.text "section" ${JSON.stringify(`OsIntegrationWorkbench(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'hw_mobile_workbench') {
        return `${pad}.text "section" ${JSON.stringify(`HwMobileWorkbench(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'ui_virtual_list') {
        return `${pad}.text "section" ${JSON.stringify(`UiVirtualList(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'ui_framework_workbench') {
        return `${pad}.text "section" ${JSON.stringify(`UiFrameworkWorkbench(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'test_workbench_view') {
        return `${pad}.text "section" ${JSON.stringify(`TestWorkbenchView(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'design_system_board') {
        return `${pad}.text "section" ${JSON.stringify(`DesignSystemBoard(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'ui_atom') {
        return `${pad}.text "div" ${JSON.stringify(node.text || `UiAtom(${node.name})`)} "" "" none`;
      }
      if (node.kind === 'stepper') {
        const edge = getIncomingEdge(graph.edges, node.id, 'active');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && (src.kind === 'state' || src.kind === 'computed') ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const steps = `[${(node.steps || []).map((s) => JSON.stringify(s)).join(', ')}]`;
        return `${pad}.stepper ${steps} ${key}`;
      }
      if (node.kind === 'breadcrumb') {
        const items = `[${(node.items || []).map((i) => JSON.stringify(i)).join(', ')}]`;
        return `${pad}.breadcrumb ${items} ${JSON.stringify(node.separator || '/')}`;
      }
      if (node.kind === 'chip_group') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        const opts = `[${(node.options || []).map((o) => JSON.stringify(o)).join(', ')}]`;
        return `${pad}.chipGroup ${JSON.stringify(node.label || node.name)} ${opts} ${key}`;
      }
      if (node.kind === 'date_picker') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.datePicker ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.mode || 'date')} ${key}`;
      }
      if (node.kind === 'color_picker') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.colorPicker ${JSON.stringify(node.label || node.name)} ${key}`;
      }
      if (node.kind === 'rating') {
        const edge = getIncomingEdge(graph.edges, node.id, 'value');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && src.kind === 'state' ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.rating ${JSON.stringify(node.label || node.name)} ${Math.max(1, Math.floor(node.maxStars || 5))} ${key}`;
      }
      if (node.kind === 'code_block') {
        const edge = getIncomingEdge(graph.edges, node.id, 'code');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const key = src && (src.kind === 'state' || src.kind === 'computed') ? `(some ${JSON.stringify(sanitizeIdent(src.name))})` : 'none';
        return `${pad}.codeBlock ${JSON.stringify(node.title || node.name)} ${JSON.stringify(node.language || 'lean4')} ${JSON.stringify(node.staticCode || '')} ${key}`;
      }
      if (node.kind === 'tree_view') {
        const labels = `[${(node.items || []).map((i) => JSON.stringify(i.label)).join(', ')}]`;
        return `${pad}.treeView ${JSON.stringify(node.title || node.name)} ${labels}`;
      }
      if (node.kind === 'templated_control') {
        const tplEdge = getIncomingEdge(graph.edges, node.id, 'template');
        const tplNode = tplEdge ? getNodeById(graph.nodes, tplEdge.fromNode) : null;
        const tplName = (tplNode && tplNode.kind === 'control_template' ? tplNode.templateName : node.templateName) || node.name;
        const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
        const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
        const actOpt = clkAct && clkAct.kind === 'action' ? `(some ${JSON.stringify(clkAct.name)})` : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const block = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.templatedControl ${JSON.stringify(tplName)} ${JSON.stringify(node.ariaLabel || node.name)} ${actOpt} ${block}`;
      }
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const disKey = disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate') ? `(some ${JSON.stringify(sanitizeIdent(disSrc.name))})` : 'none';
      const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
      const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
      const actOpt = clkAct && clkAct.kind === 'action' ? `(some ${JSON.stringify(clkAct.name)})` : 'none';
      const lbl = resolveWiredResource(node.id, node.resourceKey, node.label || node.name);
      return `${pad}.button ${JSON.stringify(lbl)} ${JSON.stringify(node.variant || 'primary')} ${disKey} ${actOpt}`;
    };

    const knownNames = [...states.map((s) => s.name), ...collections.map((c) => c.name), ...derivedNodes.map((d) => d.name)];
    const stateByName = new Map(states.map((s) => [s.name, s]));
    const collectionByName = new Map(collections.map((c) => [c.name, c]));

    const stateSpecs = [
      ...states.map((s) => {
        const val = coerceInitValue(s.initValue, s.leanType);
        return `    { name := ${JSON.stringify(sanitizeIdent(s.name))}, leanType := ${leanTypeCtor(s.leanType)}, initExpr := ${initExprTerm(val, s.leanType)} }`;
      }),
      ...collections.map((col) => {
        const rawJson = JSON.stringify(col.initialRows || []).replace(/</g, '\\u003c');
        return `    { name := ${JSON.stringify(sanitizeIdent(col.name))}, leanType := .list, initExpr := .litRawJs ${JSON.stringify(rawJson)} }`;
      })
    ];
    const computedSpecs = derivedNodes.map((c) => {
      const leanType = c.kind === 'predicate' ? 'Bool' : c.leanType;
      let exprTerm = '.litBool false';
      try {
        exprTerm = ExprEngine.toLeanExprAst(ExprEngine.parse(c.expr), symbolTypes, collectionSchemas);
      } catch {
        // fallback
      }
      return `    { name := ${JSON.stringify(sanitizeIdent(c.name))}, leanType := ${leanTypeCtor(leanType)}, expr := ${exprTerm} }`;
    });
    const actionSpecs = actions.map((a) => {
      const assigns: string[] = [];
      try {
        for (const { field, rhs, ast } of ExprEngine.parseActionAssignments(a.expr)) {
          const st = stateByName.get(field);
          const col = collectionByName.get(field);
          if (st) {
            assigns.push(
              `{ field := ${JSON.stringify(sanitizeIdent(field))}, leanType := ${leanTypeCtor(st.leanType)}, rhs := ${ExprEngine.toLeanExprAst(ast, symbolTypes, collectionSchemas)} }`
            );
          } else if (col) {
            const jsRhs = ExprEngine.transformExprToJs(rhs, knownNames, collectionSchemas);
            assigns.push(
              `{ field := ${JSON.stringify(sanitizeIdent(field))}, leanType := .list, rhs := .litRawJs ${JSON.stringify(jsRhs)} }`
            );
          }
        }
      } catch {
        // fallback
      }
      return `    { name := ${JSON.stringify(a.name)}, assignments := [${assigns.join(', ')}] }`;
    });
    const invariantSpecs = invariants.map((inv) => {
      let exprTerm = '.litBool true';
      try {
        exprTerm = ExprEngine.toLeanExprAst(ExprEngine.parse(inv.expr), symbolTypes, collectionSchemas);
      } catch {
        // fallback
      }
      return `    { name := ${JSON.stringify(inv.name)}, expr := ${exprTerm} }`;
    });
    const reactiveRoots = roots.map((r) => emitReactiveVNode(r, 4));

    lines.push(`def reactiveSpec : ReactiveAppSpec where`);
    lines.push(`  title := ${JSON.stringify(appName)}`);
    lines.push(stateSpecs.length ? `  states := [\n${stateSpecs.join(',\n')}\n  ]` : `  states := []`);
    lines.push(computedSpecs.length ? `  computeds := [\n${computedSpecs.join(',\n')}\n  ]` : `  computeds := []`);
    lines.push(actionSpecs.length ? `  actions := [\n${actionSpecs.join(',\n')}\n  ]` : `  actions := []`);
    lines.push(invariantSpecs.length ? `  invariants := [\n${invariantSpecs.join(',\n')}\n  ]` : `  invariants := []`);
    lines.push(reactiveRoots.length ? `  roots := [\n${reactiveRoots.join(',\n')}\n  ]` : `  roots := []`);
    lines.push(``);
  }

  subprograms.forEach((sub) => {
    const subNs = sanitizeIdent(sub.name, 'SubProgram');
    lines.push(`/-! ## Composed Sub-Program: ${subNs} -/`);
    lines.push(`namespace ${subNs}`);
    lines.push(``);
    emitModuleBody(sub.subGraph, lines, { importLeanUI, isNested: true });
    lines.push(`end ${subNs}`);
    lines.push(``);
  });
}

export function generateLeanSpec(graph: SpecGraph, options: GenerateLeanOptions = {}): string {
  const { importLeanUI = true } = options;
  const appName = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const lines: string[] = [];

  if (importLeanUI) {
    lines.push(`import LeanUI`);
    const customImports = [
      ...new Set(
        getNodesByKind(graph.nodes, 'lean_theorem').flatMap((t) =>
          (t.customImports || []).map((imp) => imp.trim()).filter(Boolean)
        )
      )
    ];
    customImports.forEach((imp) => lines.push(`import ${imp}`));
    lines.push(``);
  }
  lines.push(`/-!`);
  lines.push(`  # ${appName} — Formal UI Specification`);
  lines.push(`  Generated by LeanUI Studio (Lean 4 Spec-Driven UI Builder)`);
  lines.push(`-/`);
  lines.push(``);
  if (importLeanUI) {
    lines.push(`open LeanUI`);
    lines.push(``);
  }
  lines.push(`namespace ${appName}`);
  lines.push(``);

  if (!importLeanUI) {
    emitInlineCoreDefs(lines);
  }

  emitModuleBody(graph, lines, {
    importLeanUI,
    isNested: false,
    contextResourceBundle: options.contextResourceBundle ?? null
  });

  const domainLines = emitLeanDomainAndDi(graph);
  if (domainLines.length) {
    lines.push(...domainLines);
  }
  const gfxLines = emitLeanGraphics(graph);
  if (gfxLines.length) {
    lines.push(...gfxLines);
  }
  const docLines = emitLeanRichDocuments(graph);
  if (docLines.length) {
    lines.push(...docLines);
  }
  const mediaLines = emitLeanMediaSpecs(graph);
  if (mediaLines.length) {
    lines.push(...mediaLines);
  }
  const ribbonLines = emitLeanRibbonSpecs(graph);
  if (ribbonLines.length) {
    lines.push(...ribbonLines);
  }
  const officeLines = emitLeanOfficeReportsForms(graph);
  if (officeLines.length) {
    lines.push(...officeLines);
  }
  const atomicPhysicsLines = emitLeanAtomicAndPhysics(graph);
  if (atomicPhysicsLines.length) {
    lines.push(...atomicPhysicsLines);
  }
  const customDataLines = emitLeanCustomData(graph);
  if (customDataLines.length) {
    lines.push(...customDataLines);
  }
  const atomicCowLines = emitLeanAtomicCow(graph);
  if (atomicCowLines.length) {
    lines.push(...atomicCowLines);
  }
  const dcsScadaLines = emitLeanDcsScada(graph);
  if (dcsScadaLines.length) {
    lines.push(...dcsScadaLines);
  }
  const shaderLines = emitLeanShaders(graph);
  if (shaderLines.length) {
    lines.push(...shaderLines);
  }
  const matrixLines = emitLeanMatrixDynSys(graph);
  if (matrixLines.length) {
    lines.push(...matrixLines);
  }
  const vectorDesignLines = emitLeanVectorDesign(graph);
  if (vectorDesignLines.length) {
    lines.push(...vectorDesignLines);
  }
  const osHardwareLean = emitOsHardwareLean(graph);
  if (osHardwareLean) {
    lines.push(osHardwareLean);
  }

  if (importLeanUI) {
    lines.push(`/-! ## Verified HTML Code Generation Entry Point -/`);
    lines.push(`#eval CodeGen.emitHtmlDocument ${JSON.stringify(appName)} initState rootView`);
  } else {
    lines.push(`/-! ## Reachability & View Correctness Certificates -/`);
    lines.push(`#check uiSpec.reachable_preserves_inv`);
    lines.push(`#check view_well_formed`);
  }
  lines.push(``);
  lines.push(`end ${appName}`);
  lines.push(``);

  return lines.join('\n');
}
