import LeanUI.Expr

/-!
  # LeanUI.VNode
  Core typed declarative View AST (`VNode S A`), design-system Style & Resource
  specifications, and serializable reactive view AST (`ReactiveVNode`).
-/

namespace LeanUI

inductive VNode (S A : Type) where
  | container   (tag : String) (layout : String) (children : List (VNode S A))
  | scroll      (direction : String) (maxHeightPx : Nat) (layout : String) (children : List (VNode S A))
  | card        (title : String) (subtitle : String) (children : List (VNode S A))
  | modal       (title : String) (isOpen : S → Bool) (children : List (VNode S A))
  | accordion   (summary : String) (defaultOpen : Bool) (children : List (VNode S A))
  | conditional (invert : Bool) (whenCond : S → Bool) (children : List (VNode S A))
  | tabs        (labels : List String) (active : S → Nat) (children : List (VNode S A))
  | text        (tag : String) (render : S → String)
  | stat        (label : String) (unit : String) (value : S → String)
  | image       (src : String) (alt : String)
  | input       (kind : String) (label : String) (value : S → String) (onChange : String → Option A)
  | slider      (label : String) (minVal maxVal : Nat) (value : S → Nat) (onChange : Nat → Option A)
  | textarea    (label : String) (value : S → String) (onChange : String → Option A)
  | select      (label : String) (options : List String) (value : S → String) (onChange : String → Option A)
  | toggle      (label : String) (checked : S → Bool) (onChange : Bool → Option A)
  | button      (label : String) (disabled : S → Bool) (onClick : Option A)
  | progress    (label : String) (value : S → Nat) (maxVal : S → Nat)
  | alert       (title : String) (variant : String) (visible : S → Bool) (body : S → String)
  | list        (ordered : Bool) (emptyText : String) (items : S → List String)
  | table       (headers : List String) (emptyText : String) (rows : S → List (List String))
  | navbar      (brand : String) (links : List String)
  | badge       (label : String) (variant : String)
  | avatar      (src : String) (initials : String) (alt : String) (sizePx : Nat)
  | divider     (label : String) (orientation : String)
  | grid        (columns : Nat) (gapPx : Nat) (children : List (VNode S A))
  | splitView   (orientation : String) (ratioPercent : Nat) (children : List (VNode S A))
  | drawer      (title : String) (side : String) (isOpen : S → Bool) (children : List (VNode S A))
  | navRail     (brand : String) (variant : String) (items : List String) (active : S → String) (children : List (VNode S A))
  | commandBar  (title : String) (items : List String) (children : List (VNode S A))
  | dockLayout  (title : String) (leftPx rightPx bottomPx : Nat) (children : List (VNode S A))
  | dockPane    (title : String) (zone : String) (isOpen : S → Bool) (children : List (VNode S A))
  | tabView     (variant : String) (position : String) (labels : List String) (active : S → Nat) (children : List (VNode S A))
  | tabPage     (title : String) (disabled : S → Bool) (children : List (VNode S A))
  | chart       (chartType : String) (title : String) (values : S → List (String × Nat))
  | stepper     (steps : List String) (active : S → Nat)
  | breadcrumb  (items : List String) (separator : String)
  | chipGroup   (label : String) (options : List String) (value : S → String) (onChange : String → Option A)
  | datePicker  (label : String) (mode : String) (value : S → String) (onChange : String → Option A)
  | colorPicker (label : String) (value : S → String) (onChange : String → Option A)
  | rating      (label : String) (maxStars : Nat) (value : S → Nat) (onChange : Nat → Option A)
  | codeBlock   (title : String) (language : String) (code : S → String)
  | treeView    (title : String) (labels : List String)
  | templatedControl (templateName : String) (ariaLabel : String) (disabled : S → Bool) (onClick : Option A) (children : List (VNode S A))
  | subprogram  (name : String)

inductive ReactiveVNode where
  | container   (tag : String) (layout : String) (styleVariant : String) (children : List ReactiveVNode)
  | scroll      (direction : String) (maxHeightPx : Nat) (layout : String) (children : List ReactiveVNode)
  | card        (title : String) (subtitle : String) (footerText : String) (children : List ReactiveVNode)
  | modal       (title : String) (openKey : Option String) (children : List ReactiveVNode)
  | accordion   (summary : String) (defaultOpen : Bool) (children : List ReactiveVNode)
  | conditional (invert : Bool) (whenKey : Option String) (children : List ReactiveVNode)
  | tabs        (labels : List String) (activeKey : Option String) (children : List ReactiveVNode)
  | text        (tag : String) (staticText : String) (prefixText : String) (suffixText : String) (bindKey : Option String)
  | stat        (label : String) (unit : String) (staticValue : String) (bindKey : Option String)
  | image       (src : String) (alt : String)
  | input       (kind : String) (label : String) (placeholder : String) (bindState : Option String) (bindType : LeanType)
  | slider      (label : String) (minVal maxVal stepVal : Nat) (unit : String) (bindState : Option String)
  | textarea    (label : String) (placeholder : String) (rows : Nat) (bindState : Option String)
  | select      (label : String) (options : List String) (bindState : Option String)
  | toggle      (label : String) (bindState : Option String)
  | button      (label : String) (variant : String) (disabledKey : Option String) (actionName : Option String)
  | progress    (label : String) (maxStatic : Nat) (valueKey : Option String) (maxKey : Option String)
  | alert       (title : String) (staticText : String) (variant : String) (visibleKey : Option String)
  | list        (ordered : Bool) (itemTemplate : String) (emptyText : String) (itemsKey : Option String)
  | table       (headers : List String) (keys : List String) (emptyText : String) (rowsKey : Option String)
  | navbar      (brand : String) (links : List String)
  | badge       (label : String) (variant : String) (bindKey : Option String)
  | avatar      (src : String) (initials : String) (alt : String) (sizePx : Nat)
  | divider     (label : String) (orientation : String)
  | grid        (columns : Nat) (gapPx : Nat) (children : List ReactiveVNode)
  | splitView   (orientation : String) (ratioPercent : Nat) (children : List ReactiveVNode)
  | drawer      (title : String) (side : String) (openKey : Option String) (children : List ReactiveVNode)
  | navRail     (brand : String) (variant : String) (items : List String) (activeKey : Option String) (children : List ReactiveVNode)
  | commandBar  (title : String) (items : List String) (queryKey : Option String) (children : List ReactiveVNode)
  | dockLayout  (title : String) (leftPx rightPx bottomPx : Nat) (children : List ReactiveVNode)
  | dockPane    (title : String) (zone : String) (openKey : Option String) (children : List ReactiveVNode)
  | tabView     (variant : String) (position : String) (labels : List String) (activeKey : Option String) (children : List ReactiveVNode)
  | tabPage     (title : String) (disabledKey : Option String) (children : List ReactiveVNode)
  | chart       (chartType : String) (title : String) (itemsKey : Option String)
  | stepper     (steps : List String) (activeKey : Option String)
  | breadcrumb  (items : List String) (separator : String)
  | chipGroup   (label : String) (options : List String) (bindState : Option String)
  | datePicker  (label : String) (mode : String) (bindState : Option String)
  | colorPicker (label : String) (bindState : Option String)
  | rating      (label : String) (maxStars : Nat) (bindState : Option String)
  | codeBlock   (title : String) (language : String) (staticCode : String) (bindKey : Option String)
  | treeView    (title : String) (labels : List String)
  | templatedControl (templateName : String) (ariaLabel : String) (actionName : Option String) (children : List ReactiveVNode)
  | subprogram  (name : String)
  deriving Repr, BEq

/-! ## Formally Verified Design System Styles & Localized Resources -/

structure StyleTokenSpec where
  name           : String
  bgHex          : String
  fgHex          : String
  contrastX10    : Nat
  minContrastX10 : Nat
  radiusPx       : Nat
  fontSizePx     : Nat
  deriving Repr, BEq

def nonEmptyStr (s : String) : Bool :=
  match s.data with
  | [] => false
  | _ :: _ => true

def StyleTokenSpec.isValid (t : StyleTokenSpec) : Bool :=
  nonEmptyStr t.name && t.contrastX10 ≥ t.minContrastX10 && t.fontSizePx ≥ 10

abbrev StyleSheetValid (styles : List StyleTokenSpec) : Prop :=
  styles.all StyleTokenSpec.isValid = true

abbrev StyleBindingsValid (styles : List StyleTokenSpec) (usedTokens : List String) : Prop :=
  StyleSheetValid styles ∧ usedTokens.all (fun n => styles.any (fun t => t.name == n)) = true

structure ResourceEntrySpec where
  key     : String
  locales : List (String × String)
  deriving Repr, BEq

def ResourceEntrySpec.hasLocale (e : ResourceEntrySpec) (loc : String) : Bool :=
  e.locales.any (fun p => p.1 == loc && nonEmptyStr p.2)

abbrev ResourceBundleValid (requiredLocales : List String) (entries : List ResourceEntrySpec) (usedKeys : List String) : Prop :=
  entries.all (fun e => nonEmptyStr e.key && requiredLocales.all e.hasLocale) = true ∧
  usedKeys.all (fun k => entries.any (fun e => e.key == k)) = true

/-! ## Formally Verified Data Sources, Foreign Key Integrity & Declarative Queries -/

structure DataSourceSpec where
  name       : String
  provider   : String
  endpoint   : String
  primaryKey : String
  columns    : List String
  deriving Repr, BEq

def DataSourceSpec.isValid (ds : DataSourceSpec) : Bool :=
  nonEmptyStr ds.name &&
  nonEmptyStr ds.provider &&
  nonEmptyStr ds.endpoint &&
  !ds.columns.isEmpty &&
  (ds.primaryKey == "" || ds.columns.any (fun c => c == ds.primaryKey))

abbrev DataSourcesValid (sources : List DataSourceSpec) : Prop :=
  sources.all DataSourceSpec.isValid = true

structure ForeignKeyCheckSpec where
  sourceName  : String
  fieldName   : String
  targetName  : String
  targetField : String
  childKeys   : List String
  parentKeys  : List String
  deriving Repr, BEq

def ForeignKeyCheckSpec.isValid (fk : ForeignKeyCheckSpec) : Bool :=
  fk.childKeys.all (fun k => fk.parentKeys.any (fun p => p == k))

abbrev ForeignKeysValid (fks : List ForeignKeyCheckSpec) : Prop :=
  fks.all ForeignKeyCheckSpec.isValid = true

structure DataQuerySpec where
  name          : String
  sourceColumns : List String
  usedColumns   : List String
  deriving Repr, BEq

def DataQuerySpec.isValid (q : DataQuerySpec) : Bool :=
  nonEmptyStr q.name &&
  q.usedColumns.all (fun c => q.sourceColumns.any (fun s => s == c))

abbrev DataQueriesValid (queries : List DataQuerySpec) : Prop :=
  queries.all DataQuerySpec.isValid = true

/-! ## Formally Verified Templated Controls & Resource Bindings -/

structure ControlTemplateSpec where
  name             : String
  targetKind       : String
  declaredProps    : List String
  usedProps        : List String
  availableResKeys : List String
  usedResKeys      : List String
  partCount        : Nat
  deriving Repr, BEq

def ControlTemplateSpec.isValid (t : ControlTemplateSpec) : Bool :=
  nonEmptyStr t.name &&
  t.partCount > 0 &&
  t.usedProps.all (fun p => t.declaredProps.any (fun d => d == p)) &&
  t.usedResKeys.all (fun k => t.availableResKeys.any (fun a => a == k))

abbrev ControlTemplatesValid (templates : List ControlTemplateSpec) : Prop :=
  templates.all ControlTemplateSpec.isValid = true

/-! ## Formally Verified State Machines (FSMs) & Multi-Rule Validators -/

structure FSMTransitionSpec where
  fromState : String
  event     : String
  toState   : String
  deriving Repr, BEq

structure FSMSpec where
  name           : String
  states         : List String
  initialState   : String
  terminalStates : List String
  transitions    : List FSMTransitionSpec
  deriving Repr, BEq

def FSMSpec.isValid (m : FSMSpec) : Bool :=
  nonEmptyStr m.name &&
  !m.states.isEmpty &&
  m.states.any (fun s => s == m.initialState) &&
  m.terminalStates.all (fun t => m.states.any (fun s => s == t)) &&
  m.transitions.all (fun tr =>
    nonEmptyStr tr.event &&
    m.states.any (fun s => s == tr.fromState) &&
    m.states.any (fun s => s == tr.toState))

abbrev FSMsValid (fsms : List FSMSpec) : Prop :=
  fsms.all FSMSpec.isValid = true

structure ValidatorRuleSpec where
  label   : String
  message : String
  deriving Repr, BEq

structure ValidatorSpec where
  name  : String
  rules : List ValidatorRuleSpec
  deriving Repr, BEq

def ValidatorSpec.isValid (v : ValidatorSpec) : Bool :=
  nonEmptyStr v.name &&
  !v.rules.isEmpty &&
  v.rules.all (fun r => nonEmptyStr r.label && nonEmptyStr r.message)

abbrev ValidatorsValid (validators : List ValidatorSpec) : Prop :=
  validators.all ValidatorSpec.isValid = true

end LeanUI
