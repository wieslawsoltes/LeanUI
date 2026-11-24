import {
  ExprEngine,
  coerceInitValue,
  getCollectionSchemas,
  getDerivedEvaluationOrder,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  leanLiteral,
  sanitizeIdent,
  toPascalCase,
  type CollectionNode,
  type LeanType,
  type SpecGraph,
  type SubProgramNode,
  type ViewNode
} from '@leanui/core';

export interface GenerateLeanOptions {
  /**
   * When true (default), imports the `LeanUI` Lake library (`VNode`, `UISpec`, `CodeGen`).
   * When false, emits `VNode` inline for single-file readability & browser Lean 4 WASM.
   */
  importLeanUI?: boolean;
}

interface InputSetter {
  ctor: string;
  field: string;
  leanType: LeanType;
}

function emitInlineCoreDefs(lines: string[]): void {
  lines.push(`/-! ## Core Typed View AST & Formal UISpec (Self-Contained for Browser WASM) -/`);
  lines.push(`inductive VNode (S A : Type) where`);
  lines.push(`  | container   (tag : String) (layout : String) (children : List (VNode S A))`);
  lines.push(`  | conditional (invert : Bool) (whenCond : S → Bool) (children : List (VNode S A))`);
  lines.push(`  | tabs        (labels : List String) (active : S → Nat) (children : List (VNode S A))`);
  lines.push(`  | text        (tag : String) (render : S → String)`);
  lines.push(`  | input       (kind : String) (label : String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | textarea    (label : String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | select      (label : String) (options : List String) (value : S → String) (onChange : String → Option A)`);
  lines.push(`  | toggle      (label : String) (checked : S → Bool) (onChange : Bool → Option A)`);
  lines.push(`  | button      (label : String) (disabled : S → Bool) (onClick : Option A)`);
  lines.push(`  | progress    (label : String) (value : S → Nat) (maxVal : S → Nat)`);
  lines.push(`  | alert       (title : String) (variant : String) (visible : S → Bool) (body : S → String)`);
  lines.push(`  | list        (ordered : Bool) (emptyText : String) (items : S → List String)`);
  lines.push(`  | table       (headers : List String) (emptyText : String) (rows : S → List (List String))`);
  lines.push(`  | subprogram  (name : String)`);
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
}

function emitCollectionRowLean(col: CollectionNode, row: Record<string, unknown>): string {
  const fields = col.schema.map((f) => {
    const coerced = coerceInitValue(row[f.name], f.type);
    return `${sanitizeIdent(f.name)} := ${leanLiteral(coerced, f.type)}`;
  });
  return `{ ${fields.join(', ')} }`;
}

function emitModuleBody(
  graph: SpecGraph,
  lines: string[],
  options: { importLeanUI: boolean; isNested: boolean }
): void {
  const { importLeanUI, isNested } = options;

  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const subprograms = getNodesByKind(graph.nodes, 'subprogram');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const textareas = getNodesByKind(graph.nodes, 'textarea');
  const selects = getNodesByKind(graph.nodes, 'select');
  const toggles = getNodesByKind(graph.nodes, 'toggle');

  const collectionSchemas = getCollectionSchemas(graph.nodes);
  const stateNames = new Set(states.map((s) => s.name));
  const collectionNames = new Set(collections.map((c) => c.name));
  const computedNames = new Set(derivedNodes.map((c) => c.name));
  const symbolTypes: Record<string, LeanType | 'List'> = {};
  states.forEach((s) => {
    symbolTypes[s.name] = s.leanType;
  });
  collections.forEach((c) => {
    symbolTypes[c.name] = 'List';
  });
  derivedNodes.forEach((d) => {
    symbolTypes[d.name] = d.kind === 'predicate' ? 'Bool' : d.leanType;
  });

  const appName = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');

  // Identify two-way state setters (input, textarea, select, toggle)
  const inputSetters: InputSetter[] = [];
  const seenSetters = new Set<string>();
  const registerSetter = (nodeId: string, portId: string) => {
    const edge = getIncomingEdge(graph.edges, nodeId, portId);
    if (!edge) return;
    const src = getNodeById(graph.nodes, edge.fromNode);
    if (src && src.kind === 'state' && !seenSetters.has(src.name)) {
      seenSetters.add(src.name);
      inputSetters.push({
        ctor: `set${toPascalCase(src.name)}`,
        field: src.name,
        leanType: src.leanType
      });
    }
  };
  inputs.forEach((n) => registerSetter(n.id, 'value'));
  textareas.forEach((n) => registerSetter(n.id, 'value'));
  selects.forEach((n) => registerSetter(n.id, 'value'));
  toggles.forEach((n) => registerSetter(n.id, 'checked'));

  // Emit item structures for Collections
  if (collections.length > 0) {
    lines.push(`/-! ## Typed Collection Item Structures -/`);
    collections.forEach((col) => {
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
  if (states.length === 0 && collections.length === 0) {
    lines.push(`  unit : Unit := ()`);
  } else {
    states.forEach((s) => {
      lines.push(`  ${sanitizeIdent(s.name)} : ${s.leanType}`);
    });
    collections.forEach((col) => {
      const itemType = toPascalCase(col.itemName || `${col.name}Item`);
      lines.push(`  ${sanitizeIdent(col.name)} : List ${itemType}`);
    });
  }
  lines.push(`  deriving Repr, BEq`);
  lines.push(``);

  lines.push(`def initState : ViewModel := {`);
  if (states.length === 0 && collections.length === 0) {
    lines.push(`  unit := ()`);
  } else {
    const initFieldLines: string[] = [];
    states.forEach((s) => {
      const val = coerceInitValue(s.initValue, s.leanType);
      initFieldLines.push(`  ${sanitizeIdent(s.name)} := ${leanLiteral(val, s.leanType)}`);
    });
    collections.forEach((col) => {
      const rowsLean = (col.initialRows || []).map((r) => emitCollectionRowLean(col, r));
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
      lines.push(`  | .${st.ctor} v => { s with ${sanitizeIdent(st.field)} := v }`);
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

  // Track derived symbols referenced in invariants (skip trivial Nat >= 0 unfolds to prevent unusedSimpArgs)
  const invText = invariantProps.join('\n');
  const updateText = emittedUpdateBodies.join('\n');
  const referencedDerived = new Set<string>();
  const derivedByName = new Map(derivedNodes.map((c) => [c.name, c]));

  function markReferenced(exprText: string): void {
    try {
      const ast = ExprEngine.parse(exprText);
      // Skip unfolding a Nat symbol if the entire invariant is just `x >= 0` (already closed by Nat.zero_le)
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
        if (derivedByName.has(id) && !referencedDerived.has(id)) {
          referencedDerived.add(id);
          markReferenced(derivedByName.get(id)!.expr);
        }
      });
    } catch {
      // ignore
    }
  }
  invariants.forEach((inv) => markReferenced(inv.expr));

  const computedUnfolds = derivedNodes
    .filter((c) => referencedDerived.has(c.name))
    .map((c) => `ViewModel.${sanitizeIdent(c.name)}`);

  const usesPropOr = invText.includes('∨');
  const usesNatMin = updateText.includes('Nat.min');
  const usesNatMax = updateText.includes('Nat.max');
  const usesListFilter = derivedNodes.some((d) => referencedDerived.has(d.name) && d.expr.includes('.count('));
  const minMaxLemmas = [...(usesNatMin ? ['Nat.min_def'] : []), ...(usesNatMax ? ['Nat.max_def'] : [])];

  lines.push(`theorem init_preserves_inv : Invariant initState := by`);
  if (invariants.length === 0) {
    lines.push(`  trivial`);
  } else {
    const initUnfolds = ['initState', 'Invariant', ...computedUnfolds];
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
      ...(usesPropOr ? ['Classical.or_iff_not_imp_left'] : [])
    ];
    lines.push(`  cases a <;> simp [${stepUnfolds.join(', ')}] at h ⊢`);
    const tactics = ['simp_all', 'omega'];
    if (usesListFilter) {
      tactics.push('(exact List.length_filter_le _ _)');
    }
    if (minMaxLemmas.length > 0) {
      tactics.push(`(simp [${minMaxLemmas.join(', ')}] at h ⊢; split <;> omega)`);
    } else {
      tactics.push('(split <;> omega)');
    }
    lines.push(`  all_goals first | ${tactics.join(' | ')}`);
  }
  lines.push(``);

  lines.push(`/-! ## Declarative Typed View Specification -/`);
  function emitVNode(node: ViewNode | SubProgramNode, indent: number): string {
    const pad = ' '.repeat(indent);
    if (node.kind === 'subprogram') {
      return `${pad}.subprogram ${JSON.stringify(node.name)}`;
    }
    if (node.kind === 'container') {
      const children = getViewChildren(graph, node.id);
      if (!children.length) {
        return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} []`;
      }
      const childStrs = children.map((ch) => emitVNode(ch, indent + 2));
      return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} [\n${childStrs.join(',\n')}\n${pad}]`;
    }
    if (node.kind === 'conditional') {
      const whenEdge = getIncomingEdge(graph.edges, node.id, 'when');
      const whenSrc = whenEdge ? getNodeById(graph.nodes, whenEdge.fromNode) : null;
      const whenFn =
        whenSrc && (whenSrc.kind === 'state' || whenSrc.kind === 'computed' || whenSrc.kind === 'predicate')
          ? `(fun s => s.${sanitizeIdent(whenSrc.name)})`
          : `(fun _ => true)`;
      const children = getViewChildren(graph, node.id);
      const childStrs = children.map((ch) => emitVNode(ch, indent + 2));
      const childBlock = childStrs.length ? `[\n${childStrs.join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.conditional ${node.invert ? 'true' : 'false'} ${whenFn} ${childBlock}`;
    }
    if (node.kind === 'tabs') {
      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actFn =
        actSrc && (actSrc.kind === 'state' || actSrc.kind === 'computed')
          ? `(fun s => s.${sanitizeIdent(actSrc.name)})`
          : `(fun _ => 0)`;
      const labels = `[${(node.tabs || []).map((t) => JSON.stringify(t)).join(', ')}]`;
      const children = getViewChildren(graph, node.id);
      const childStrs = children.map((ch) => emitVNode(ch, indent + 2));
      const childBlock = childStrs.length ? `[\n${childStrs.join(',\n')}\n${pad}]` : `[]`;
      return `${pad}.tabs ${labels} ${actFn} ${childBlock}`;
    }
    if (node.kind === 'text') {
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const prefix = node.prefixText || '';
      const suffix = node.suffixText || '';
      let renderFn = `(fun _ => ${JSON.stringify(node.staticText || '')})`;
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
    if (node.kind === 'textarea') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "")`;
      const onChg =
        src && src.kind === 'state'
          ? `(fun raw => some (.set${toPascalCase(src.name)} raw))`
          : `(fun _ => none)`;
      return `${pad}.textarea ${JSON.stringify(node.label || node.name)} ${valFn} ${onChg}`;
    }
    if (node.kind === 'select') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => "")`;
      const onChg =
        src && src.kind === 'state'
          ? `(fun raw => some (.set${toPascalCase(src.name)} raw))`
          : `(fun _ => none)`;
      const opts = `[${(node.options || []).map((o) => JSON.stringify(o)).join(', ')}]`;
      return `${pad}.select ${JSON.stringify(node.label || node.name)} ${opts} ${valFn} ${onChg}`;
    }
    if (node.kind === 'toggle') {
      const edge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const chkFn = src && src.kind === 'state' ? `(fun s => s.${sanitizeIdent(src.name)})` : `(fun _ => false)`;
      const onChg =
        src && src.kind === 'state'
          ? `(fun b => some (.set${toPascalCase(src.name)} b))`
          : `(fun _ => none)`;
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
      return `${pad}.button ${JSON.stringify(node.label || node.name)} ${disFn} ${clkOpt}`;
    }
    if (node.kind === 'progress') {
      const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
      const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
      const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
      const valFn =
        valSrc && (valSrc.kind === 'state' || valSrc.kind === 'computed')
          ? `(fun s => s.${sanitizeIdent(valSrc.name)})`
          : `(fun _ => 0)`;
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
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      let itemsFn = `(fun _ => [])`;
      if (src && src.kind === 'collection') {
        const firstField = src.schema[0]?.name ? sanitizeIdent(src.schema[0].name) : null;
        itemsFn = firstField
          ? `(fun s => s.${sanitizeIdent(src.name)}.map (fun item => toString item.${firstField}))`
          : `(fun _ => [])`;
      }
      return `${pad}.list ${node.ordered ? 'true' : 'false'} ${JSON.stringify(node.emptyText || '')} ${itemsFn}`;
    }
    if (node.kind === 'table') {
      const edge = getIncomingEdge(graph.edges, node.id, 'rows');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const headers = `[${(node.columns || []).map((c) => JSON.stringify(c.header)).join(', ')}]`;
      let rowsFn = `(fun _ => [])`;
      if (src && src.kind === 'collection') {
        const fieldSet = new Set(src.schema.map((f) => f.name));
        const cells = (node.columns || []).map((c) =>
          fieldSet.has(c.key) ? `toString item.${sanitizeIdent(c.key)}` : `""`
        );
        rowsFn = `(fun s => s.${sanitizeIdent(src.name)}.map (fun item => [${cells.join(', ')}]))`;
      }
      return `${pad}.table ${headers} ${JSON.stringify(node.emptyText || '')} ${rowsFn}`;
    }
    return `${pad}.text "span" (fun _ => "")`;
  }

  const roots = getRootViews(graph);
  lines.push(`def rootView : VNode ViewModel Action :=`);
  if (roots.length === 0) {
    lines.push(`  .container "div" "col" []`);
  } else if (roots.length === 1) {
    lines.push(emitVNode(roots[0], 2));
  } else {
    lines.push(`  .container "main" "col" [`);
    lines.push(roots.map((r) => emitVNode(r, 4)).join(',\n'));
    lines.push(`  ]`);
  }
  lines.push(``);

  lines.push(`def uiSpec : UISpec ViewModel Action where`);
  lines.push(`  title := ${JSON.stringify(appName)}`);
  lines.push(`  initState := initState`);
  lines.push(`  update := update`);
  lines.push(`  invariant := Invariant`);
  lines.push(`  init_ok := init_preserves_inv`);
  lines.push(`  step_ok := step_preserves_inv`);
  lines.push(`  view := rootView`);
  lines.push(``);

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
      if (node.kind === 'subprogram') {
        return `${pad}.subprogram ${JSON.stringify(node.name)}`;
      }
      if (node.kind === 'container') {
        const children = getViewChildren(graph, node.id);
        if (!children.length) {
          return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} ${JSON.stringify(node.styleVariant || 'card')} []`;
        }
        const childStrs = children.map((ch) => emitReactiveVNode(ch, indent + 2));
        return `${pad}.container ${JSON.stringify(node.tag || 'div')} ${JSON.stringify(node.layout || 'col')} ${JSON.stringify(node.styleVariant || 'card')} [\n${childStrs.join(',\n')}\n${pad}]`;
      }
      if (node.kind === 'conditional') {
        const whenEdge = getIncomingEdge(graph.edges, node.id, 'when');
        const whenSrc = whenEdge ? getNodeById(graph.nodes, whenEdge.fromNode) : null;
        const whenKey =
          whenSrc && (whenSrc.kind === 'state' || whenSrc.kind === 'computed' || whenSrc.kind === 'predicate')
            ? `(some ${JSON.stringify(sanitizeIdent(whenSrc.name))})`
            : 'none';
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const childBlock = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.conditional ${node.invert ? 'true' : 'false'} ${whenKey} ${childBlock}`;
      }
      if (node.kind === 'tabs') {
        const labels = `[${(node.tabs || []).map((t) => JSON.stringify(t)).join(', ')}]`;
        const children = getViewChildren(graph, node.id).map((ch) => emitReactiveVNode(ch, indent + 2));
        const childBlock = children.length ? `[\n${children.join(',\n')}\n${pad}]` : `[]`;
        return `${pad}.tabs ${labels} none ${childBlock}`;
      }
      if (node.kind === 'text') {
        const edge = getIncomingEdge(graph.edges, node.id, 'text');
        const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
        const bindKey =
          src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')
            ? `(some ${JSON.stringify(sanitizeIdent(src.name))})`
            : 'none';
        return `${pad}.text ${JSON.stringify(node.tag || 'p')} ${JSON.stringify(node.staticText || '')} ${JSON.stringify(node.prefixText || '')} ${JSON.stringify(node.suffixText || '')} ${bindKey}`;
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
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      const disKey =
        disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate')
          ? `(some ${JSON.stringify(sanitizeIdent(disSrc.name))})`
          : 'none';
      const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
      const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
      const actOpt = clkAct && clkAct.kind === 'action' ? `(some ${JSON.stringify(clkAct.name)})` : 'none';
      return `${pad}.button ${JSON.stringify(node.label || node.name)} ${JSON.stringify(node.variant || 'primary')} ${disKey} ${actOpt}`;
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

  // Emit nested verified namespaces for Sub-Programs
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

  emitModuleBody(graph, lines, { importLeanUI, isNested: false });

  if (importLeanUI) {
    lines.push(`/-! ## Verified HTML Code Generation Entry Point -/`);
    lines.push(`#eval CodeGen.emitHtmlDocument ${JSON.stringify(appName)} initState rootView`);
  } else {
    lines.push(`/-! ## Reachability Invariant Certificate -/`);
    lines.push(`#check uiSpec.reachable_preserves_inv`);
  }
  lines.push(``);
  lines.push(`end ${appName}`);
  lines.push(``);

  return lines.join('\n');
}
