import {
  CONTAINER_VIEW_KINDS,
  ExprEngine,
  applyActionToState,
  compileEffectiveDomainGraph,
  computeInitialStateMap,
  computeWcagContrastX10,
  detectResourceTokenCycles,
  evaluateFullEnv,
  extractOsHardwareGraphSummary,
  extractFrameworkUxSummary,
  extractTemplatePropRefs,
  extractTemplateResourceKeys,
  findPortDef,
  formatContrastRatio,
  getCollectionSchemas,
  getControlTemplateVisualCount,
  getDerivedEvaluationOrder,
  getEffectiveQuerySchema,
  getIncomingEdge,
  getLeanDefFunctions,
  getNodeById,
  getNodesByKind,
  getResourceMissingLocales,
  getResourcePlaceholderMismatches,
  getViewChildren,
  isPortCompatible,
  isSafeDocUrl,
  collectEffectiveAtomicBlocks,
  collectEffectiveMatrixDynSysGraph,
  collectEffectiveOfficeReportFormNodes,
  collectEffectivePhysicsAndAtoms,
  collectEffectiveRichDocNodes,
  compileEffectiveCustomDataGraph,
  compileEffectiveDcsGraph,
  compileEffectiveShaderGraph,
  defaultAtomicBlockRegistry,
  isValidHexColor,
  resolveDiContainerGraph,
  resolveEffectiveStyleNode,
  specGraphToControlTemplate,
  toPascalCase,
  validateForeignKeys,
  validateGraphicsNumericExpr,
  type ControlTemplateNode,
  type GraphNode,
  type Diagnostic,
  type LeanType,
  type ResourceBundleNode,
  type RuntimeStateMap,
  type RuntimeValue,
  type SpecGraph,
  type VerificationResult
} from '@leanui/core';

export interface VerifyGraphOptions {
  depth?: number;
  contextResourceBundle?: ResourceBundleNode | null;
}

function getBoundaryProbeValues(leanType: LeanType): RuntimeValue[] {
  switch (leanType) {
    case 'Nat':
      return [0, 1, 100, 1000];
    case 'Int':
      return [-100, -1, 0, 1, 100];
    case 'Bool':
      return [false, true];
    case 'String':
      return ['', 'a', 'lean4'];
  }
}

function validateInitLiteral(raw: string, leanType: LeanType): string | null {
  const trimmed = String(raw ?? '').trim();
  if (leanType === 'Nat') {
    if (!/^\d+$/.test(trimmed)) {
      return `initial value '${raw}' is not a valid Nat literal (expected non-negative integer)`;
    }
  } else if (leanType === 'Int') {
    if (!/^-?\d+$/.test(trimmed)) {
      return `initial value '${raw}' is not a valid Int literal (expected integer)`;
    }
  } else if (leanType === 'Bool') {
    if (trimmed !== 'true' && trimmed !== 'false') {
      return `initial value '${raw}' is not a valid Bool literal (expected 'true' or 'false')`;
    }
  }
  return null;
}

export function verifyGraph(
  graph: Pick<SpecGraph, 'nodes' | 'edges'>,
  depthOrOpts: number | VerifyGraphOptions = 0
): VerificationResult {
  const depth = typeof depthOrOpts === 'number' ? depthOrOpts : depthOrOpts.depth ?? 0;
  const contextResourceBundle = typeof depthOrOpts === 'number' ? null : depthOrOpts.contextResourceBundle ?? null;
  const diagnostics: Diagnostic[] = [];
  const invalidEdgeIds = new Set<string>();
  const invalidNodeIds = new Set<string>();

  const tplScopeNodes = graph.nodes.filter((n) => n.category === 'template');

  const leanTypes = getNodesByKind(graph.nodes, 'lean_type');
  const leanDefs = getNodesByKind(graph.nodes, 'lean_def');
  const leanTheorems = getNodesByKind(graph.nodes, 'lean_theorem');
  const leanTactics = getNodesByKind(graph.nodes, 'lean_tactic');
  const stateMachines = getNodesByKind(graph.nodes, 'state_machine');
  const validators = getNodesByKind(graph.nodes, 'validator');
  const controlTemplates = getNodesByKind(graph.nodes, 'control_template');
  const canvases2d = getNodesByKind(graph.nodes, 'canvas_2d');
  const shapes2d = getNodesByKind(graph.nodes, 'shape_2d');
  const drawingContexts = getNodesByKind(graph.nodes, 'drawing_context');
  const drawCmds2d = getNodesByKind(graph.nodes, 'draw_cmd_2d');
  const drawGroups2d = getNodesByKind(graph.nodes, 'draw_group_2d');
  const viewports3d = getNodesByKind(graph.nodes, 'viewport_3d');
  const models3d = getNodesByKind(graph.nodes, 'model_3d');
  const lights3d = getNodesByKind(graph.nodes, 'light_3d');
  const transforms3d = getNodesByKind(graph.nodes, 'transform_3d');
  const cameras3d = getNodesByKind(graph.nodes, 'camera_3d');
  const materials3d = getNodesByKind(graph.nodes, 'material_3d');
  const richDocs = getNodesByKind(graph.nodes, 'rich_document');
  const docSections = getNodesByKind(graph.nodes, 'doc_section');
  const docParagraphs = getNodesByKind(graph.nodes, 'doc_paragraph');
  const docTables = getNodesByKind(graph.nodes, 'doc_table');
  const docCallouts = getNodesByKind(graph.nodes, 'doc_callout');
  const audioClips = getNodesByKind(graph.nodes, 'audio_clip');
  const audioDsps = getNodesByKind(graph.nodes, 'audio_dsp');
  const audioEditors = getNodesByKind(graph.nodes, 'audio_editor');
  const videoClips = getNodesByKind(graph.nodes, 'video_clip');
  const videoDsps = getNodesByKind(graph.nodes, 'video_dsp');
  const videoEditors = getNodesByKind(graph.nodes, 'video_editor');
  const customFuncs = getLeanDefFunctions(graph.nodes);

  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const dataQueries = getNodesByKind(graph.nodes, 'data_query');
  const computeds = getNodesByKind(graph.nodes, 'computed');
  const predicates = getNodesByKind(graph.nodes, 'predicate');
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const proofRules = getNodesByKind(graph.nodes, 'proof_rule');
  const styles = getNodesByKind(graph.nodes, 'style');
  const resources = getNodesByKind(graph.nodes, 'resource');
  const effects = getNodesByKind(graph.nodes, 'effect');
  const subprograms = getNodesByKind(graph.nodes, 'subprogram');
  const portalOuts = getNodesByKind(graph.nodes, 'portal_out');
  const portalIns = getNodesByKind(graph.nodes, 'portal_in');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const sliders = getNodesByKind(graph.nodes, 'slider');
  const textareas = getNodesByKind(graph.nodes, 'textarea');
  const selects = getNodesByKind(graph.nodes, 'select');
  const toggles = getNodesByKind(graph.nodes, 'toggle');
  const chipGroups = getNodesByKind(graph.nodes, 'chip_group');
  const datePickers = getNodesByKind(graph.nodes, 'date_picker');
  const colorPickers = getNodesByKind(graph.nodes, 'color_picker');
  const ratings = getNodesByKind(graph.nodes, 'rating');
  const tables = getNodesByKind(graph.nodes, 'table');
  const views = graph.nodes.filter((n) => n.category === 'view');

  const collectionSchemas = getCollectionSchemas(graph.nodes);

  // 1. Duplicate & invalid Lean identifiers in ViewModel, Collections, Predicates, Actions, Invariants
  const vmSymbolCounts = new Map<string, number>();
  const symbolTypes: Record<string, LeanType | 'List'> = {};
  stateMachines.forEach((sm) => {
    symbolTypes[sm.name] = 'String';
    symbolTypes[`${sm.name}_step`] = 'Nat';
    symbolTypes[`${sm.name}_done`] = 'Bool';
  });
  validators.forEach((v) => {
    symbolTypes[v.name] = 'Bool';
    symbolTypes[`${v.name}_errors`] = 'Nat';
    symbolTypes[`${v.name}_firstError`] = 'String';
  });

  const vmDeclNodes = [...states, ...collections, ...dataSources, ...dataQueries, ...computeds, ...predicates];
  vmDeclNodes.forEach((n) => {
    const name = (n.name || '').trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
      diagnostics.push({
        severity: 'error',
        code: 'LEAN001',
        nodeId: n.id,
        message: `invalid identifier '${name}' in ${n.kind} node (must match [a-zA-Z_][a-zA-Z0-9_]*)`
      });
      invalidNodeIds.add(n.id);
    }
    vmSymbolCounts.set(name, (vmSymbolCounts.get(name) || 0) + 1);
    if (n.kind === 'collection' || n.kind === 'datasource' || n.kind === 'data_query') {
      symbolTypes[name] = 'List';
    } else if (n.kind === 'predicate') {
      symbolTypes[name] = 'Bool';
    } else {
      symbolTypes[name] = n.leanType;
    }
  });

  // Validate collection schemas
  collections.forEach((col) => {
    if (!col.schema.length) {
      diagnostics.push({
        severity: 'error',
        code: 'COLL001',
        nodeId: col.id,
        message: `Collection '${col.name}' must define at least one schema field`
      });
      invalidNodeIds.add(col.id);
    }
    const seenFields = new Set<string>();
    col.schema.forEach((f) => {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(f.name)) {
        diagnostics.push({
          severity: 'error',
          code: 'COLL001',
          nodeId: col.id,
          message: `Collection '${col.name}' has invalid field name '${f.name}'`
        });
        invalidNodeIds.add(col.id);
      }
      if (seenFields.has(f.name)) {
        diagnostics.push({
          severity: 'error',
          code: 'COLL001',
          nodeId: col.id,
          message: `Collection '${col.name}' has duplicate field '${f.name}'`
        });
        invalidNodeIds.add(col.id);
      }
      seenFields.add(f.name);
    });
  });

  states.forEach((s) => {
    const initErr = validateInitLiteral(s.initValue, s.leanType);
    if (initErr) {
      diagnostics.push({
        severity: 'error',
        code: 'INIT001',
        nodeId: s.id,
        message: `in State '${s.name}': ${initErr}`
      });
      invalidNodeIds.add(s.id);
    }
  });

  vmSymbolCounts.forEach((cnt, name) => {
    if (cnt > 1 && name) {
      const dup = vmDeclNodes.find((n) => n.name === name);
      diagnostics.push({
        severity: 'error',
        code: 'LEAN002',
        nodeId: dup ? dup.id : null,
        message: `duplicate declaration 'ViewModel.${name}' (${cnt} definitions found)`
      });
      if (dup) invalidNodeIds.add(dup.id);
    }
  });

  // Collect two-way bound state setters (input, slider [bounded], textarea, select, toggle)
  const inputBoundStates = new Map<
    string,
    { stateName: string; leanType: LeanType; ctor: string; inputNodeId: string; clampMin?: number; clampMax?: number }
  >();
  const registerSetter = (nodeId: string, portId: string, clampMin?: number, clampMax?: number) => {
    const edge = getIncomingEdge(graph.edges, nodeId, portId);
    if (!edge) return;
    const src = getNodeById(graph.nodes, edge.fromNode);
    if (src && src.kind === 'state' && !inputBoundStates.has(src.name)) {
      inputBoundStates.set(src.name, {
        stateName: src.name,
        leanType: src.leanType,
        ctor: `set${toPascalCase(src.name)}`,
        inputNodeId: nodeId,
        clampMin,
        clampMax
      });
    }
  };
  inputs.forEach((n) => registerSetter(n.id, 'value'));
  sliders.forEach((n) => registerSetter(n.id, 'value', n.min, n.max));
  textareas.forEach((n) => registerSetter(n.id, 'value'));
  selects.forEach((n) => registerSetter(n.id, 'value'));
  toggles.forEach((n) => registerSetter(n.id, 'checked'));
  chipGroups.forEach((n) => registerSetter(n.id, 'value'));
  datePickers.forEach((n) => registerSetter(n.id, 'value'));
  colorPickers.forEach((n) => registerSetter(n.id, 'value'));
  ratings.forEach((n) => registerSetter(n.id, 'value', 0, Math.max(1, n.maxStars || 5)));

  // Check Action constructor collisions (between Actions and auto-generated input setters)
  const actionCtors = new Map<string, string[]>();
  actions.forEach((a) => {
    const ctor = toPascalCase(a.name);
    const list = actionCtors.get(ctor) ?? [];
    list.push(a.id);
    actionCtors.set(ctor, list);
  });
  inputBoundStates.forEach((setter) => {
    const list = actionCtors.get(setter.ctor) ?? [];
    list.push(setter.inputNodeId);
    actionCtors.set(setter.ctor, list);
  });
  actionCtors.forEach((nodeIds, ctor) => {
    if (nodeIds.length > 1) {
      diagnostics.push({
        severity: 'error',
        code: 'LEAN003',
        nodeId: nodeIds[0],
        message: `duplicate Action constructor 'Action.${ctor}' (${nodeIds.length} definitions collide)`
      });
      nodeIds.forEach((id) => invalidNodeIds.add(id));
    }
  });

  // Check duplicate Invariant names
  const invNameCounts = new Map<string, string[]>();
  invariants.forEach((inv) => {
    const name = (inv.name || '').trim();
    const list = invNameCounts.get(name) ?? [];
    list.push(inv.id);
    invNameCounts.set(name, list);
  });
  invNameCounts.forEach((ids, name) => {
    if (ids.length > 1 && name) {
      diagnostics.push({
        severity: 'error',
        code: 'LEAN004',
        nodeId: ids[0],
        message: `duplicate invariant name '${name}' (${ids.length} definitions found)`
      });
      ids.forEach((id) => invalidNodeIds.add(id));
    }
  });

  // 2. Port Type Compatibility Checks on every Edge
  graph.edges.forEach((edge) => {
    const fromNode = getNodeById(graph.nodes, edge.fromNode);
    const toNode = getNodeById(graph.nodes, edge.toNode);
    if (!fromNode || !toNode) return;

    const outPort = findPortDef(fromNode, edge.fromPort, 'out');
    const inPort = findPortDef(toNode, edge.toPort, 'in');
    if (!outPort || !inPort) {
      diagnostics.push({
        severity: 'error',
        code: 'TYPE001',
        edgeId: edge.id,
        nodeId: toNode.id,
        message: `broken port reference on edge '${fromNode.name}.${edge.fromPort} → ${toNode.name}.${edge.toPort}'`
      });
      invalidEdgeIds.add(edge.id);
      return;
    }

    if (!isPortCompatible(outPort, inPort)) {
      const expectedStr = (inPort.accepts ?? []).join(' | ');
      diagnostics.push({
        severity: 'error',
        code: 'TYPE002',
        edgeId: edge.id,
        nodeId: toNode.id,
        message: `type mismatch at '${fromNode.name}.${outPort.id} → ${toNode.name}.${inPort.id}': expected term of type '${expectedStr}', but got '${outPort.portType}'`
      });
      invalidEdgeIds.add(edge.id);
      invalidNodeIds.add(toNode.id);
    }

    // Two-way control bindings should come from a State node (not Computed/Predicate)
    const isTwoWayControl =
      (toNode.kind === 'input' && inPort.id === 'value') ||
      (toNode.kind === 'textarea' && inPort.id === 'value') ||
      (toNode.kind === 'select' && inPort.id === 'value') ||
      (toNode.kind === 'toggle' && inPort.id === 'checked');
    if (isTwoWayControl && fromNode.kind !== 'state' && isPortCompatible(outPort, inPort)) {
      diagnostics.push({
        severity: 'warning',
        code: 'BIND001',
        edgeId: edge.id,
        nodeId: toNode.id,
        message: `${toNode.kind} '${toNode.name}.${inPort.id}' is bound to read-only '${fromNode.kind}' node '${fromNode.name}' (bind a State field for two-way editing)`
      });
    }
  });

  // Table column schema validation (supports Collection, DataSource & joined DataQuery!)
  tables.forEach((tbl) => {
    const edge = getIncomingEdge(graph.edges, tbl.id, 'rows');
    if (!edge) return;
    const src = getNodeById(graph.nodes, edge.fromNode);
    let fieldNames: string[] | null = null;
    if (src && (src.kind === 'collection' || src.kind === 'datasource')) {
      fieldNames = src.schema.map((f) => f.name);
    } else if (src && src.kind === 'data_query') {
      fieldNames = getEffectiveQuerySchema(graph, src).map((f) => f.name);
    }
    if (src && fieldNames) {
      const fieldSet = new Set(fieldNames);
      tbl.columns.forEach((col) => {
        if (!fieldSet.has(col.key)) {
          diagnostics.push({
            severity: 'warning',
            code: 'TABLE001',
            nodeId: tbl.id,
            message: `Table '${tbl.name}' references column '${col.key}' not present in '${src.name}' schema`
          });
        }
      });
    }
  });

  // 3. DAG Cycle Detection (Computed + Predicate layer + View DOM layer)
  const { cycleNames } = getDerivedEvaluationOrder(graph);
  cycleNames.forEach((cyc) => {
    diagnostics.push({
      severity: 'error',
      code: 'TERM001',
      message: `termination_by failed: cyclic dependency in Computed/Predicate graph (${cyc})`
    });
  });

  const domAdj = new Map<string, string[]>();
  graph.edges.forEach((e) => {
    if (e.fromPort === 'children' && e.toPort === 'parent') {
      const list = domAdj.get(e.fromNode) ?? [];
      list.push(e.toNode);
      domAdj.set(e.fromNode, list);
    }
  });

  const domVis = new Set<string>();
  const domStack = new Set<string>();
  function checkDomCycle(id: string): boolean {
    if (domStack.has(id)) return true;
    if (domVis.has(id)) return false;
    domVis.add(id);
    domStack.add(id);
    for (const ch of domAdj.get(id) ?? []) {
      if (checkDomCycle(ch)) return true;
    }
    domStack.delete(id);
    return false;
  }

  for (const v of views) {
    if (checkDomCycle(v.id)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOM001',
        nodeId: v.id,
        message: `cyclic VNode hierarchy detected involving '${v.name}'`
      });
      invalidNodeIds.add(v.id);
      break;
    }
  }

  // 4. Expression Parsing & Type Inference for Computed, Predicate, Action, Effect, Invariant
  computeds.forEach((c) => {
    try {
      const ast = ExprEngine.parse(c.expr);
      const errs: string[] = [];
      const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
      errs.forEach((msg) => {
        diagnostics.push({ severity: 'error', code: 'EXPR001', nodeId: c.id, message: `in Computed '${c.name}': ${msg}` });
        invalidNodeIds.add(c.id);
      });
      if (inferred !== 'Unknown' && inferred !== c.leanType && !(inferred === 'Nat' && c.leanType === 'Int')) {
        diagnostics.push({
          severity: 'error',
          code: 'TYPE003',
          nodeId: c.id,
          message: `in Computed '${c.name}': expression has type '${inferred}', expected declared type '${c.leanType}'`
        });
        invalidNodeIds.add(c.id);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      diagnostics.push({ severity: 'error', code: 'SYNTAX01', nodeId: c.id, message: `parse error in Computed '${c.name}': ${message}` });
      invalidNodeIds.add(c.id);
    }
  });

  predicates.forEach((p) => {
    try {
      const ast = ExprEngine.parse(p.expr);
      const errs: string[] = [];
      const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
      errs.forEach((msg) => {
        diagnostics.push({ severity: 'error', code: 'EXPR004', nodeId: p.id, message: `in Predicate '${p.name}': ${msg}` });
        invalidNodeIds.add(p.id);
      });
      if (inferred !== 'Bool' && inferred !== 'Unknown') {
        diagnostics.push({
          severity: 'error',
          code: 'PRED001',
          nodeId: p.id,
          message: `in Predicate '${p.name}': expression must yield Bool, got '${inferred}'`
        });
        invalidNodeIds.add(p.id);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      diagnostics.push({ severity: 'error', code: 'SYNTAX04', nodeId: p.id, message: `parse error in Predicate '${p.name}': ${message}` });
      invalidNodeIds.add(p.id);
    }
  });

  effects.forEach((ef) => {
    if (!ef.payloadExpr.trim()) return;
    try {
      const ast = ExprEngine.parse(ef.payloadExpr);
      const errs: string[] = [];
      ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
      errs.forEach((msg) => {
        diagnostics.push({ severity: 'error', code: 'EXPR005', nodeId: ef.id, message: `in Effect '${ef.name}': ${msg}` });
        invalidNodeIds.add(ef.id);
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      diagnostics.push({ severity: 'error', code: 'SYNTAX05', nodeId: ef.id, message: `parse error in Effect '${ef.name}': ${message}` });
      invalidNodeIds.add(ef.id);
    }
  });

  const stateByName = new Map(states.map((s) => [s.name, s]));
  const collectionByName = new Map<string, { name: string }>([
    ...collections.map((c) => [c.name, c] as const),
    ...dataSources.map((d) => [d.name, d] as const)
  ]);
  actions.forEach((a) => {
    try {
      const assigns = ExprEngine.parseActionAssignments(a.expr);
      if (!assigns.length) {
        diagnostics.push({
          severity: 'warning',
          code: 'ACT001',
          nodeId: a.id,
          message: `Action '${a.name}' has an empty transition body (no-op)`
        });
      }
      assigns.forEach(({ field, ast }) => {
        const targetState = stateByName.get(field);
        const targetCol = collectionByName.get(field);
        if (!targetState && !targetCol) {
          diagnostics.push({
            severity: 'error',
            code: 'ACT002',
            nodeId: a.id,
            message: `in Action '${a.name}': unknown state or collection field '${field}' in assignment`
          });
          invalidNodeIds.add(a.id);
          return;
        }
        const errs: string[] = [];
        const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
        errs.forEach((msg) => {
          diagnostics.push({ severity: 'error', code: 'EXPR002', nodeId: a.id, message: `in Action '${a.name}': ${msg}` });
          invalidNodeIds.add(a.id);
        });
        const expectedType = targetCol ? 'List' : targetState!.leanType;
        if (inferred !== 'Unknown' && inferred !== expectedType && !(inferred === 'Nat' && expectedType === 'Int')) {
          diagnostics.push({
            severity: 'error',
            code: 'TYPE004',
            nodeId: a.id,
            message: `in Action '${a.name}': cannot assign '${inferred}' to '${field} : ${expectedType}'`
          });
          invalidNodeIds.add(a.id);
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      diagnostics.push({ severity: 'error', code: 'SYNTAX02', nodeId: a.id, message: `parse error in Action '${a.name}': ${message}` });
      invalidNodeIds.add(a.id);
    }
  });

  // 5. Invariant Syntax, Type & Preservation Checks (initState + Actions + Input setters)
  const initState = computeInitialStateMap(graph);
  const initEnv = evaluateFullEnv(graph, initState);

  // Precompute action probe traces and setter probe states ONCE (O(A + S) instead of O(I * (A + S)))
  const actionTraceEnvs: Array<{ action: string; state: RuntimeStateMap; env: RuntimeStateMap }> = [];
  const setterProbeEnvs: Array<{ ctor: string; inputNodeId: string; state: RuntimeStateMap; env: RuntimeStateMap }> = [];
  if (invariants.length > 0) {
    for (const act of actions) {
      let probe: RuntimeStateMap = structuredClone(initState);
      for (let step = 0; step < 12; step++) {
        probe = applyActionToState(graph, act, probe);
        const probeEnv = evaluateFullEnv(graph, probe);
        actionTraceEnvs.push({ action: act.name, state: probe, env: probeEnv });
      }
    }
    for (const setter of inputBoundStates.values()) {
      for (const rawProbe of getBoundaryProbeValues(setter.leanType)) {
        let probeVal = rawProbe;
        if (typeof rawProbe === 'number' && setter.clampMin !== undefined && setter.clampMax !== undefined) {
          probeVal = Math.min(setter.clampMax, Math.max(setter.clampMin, rawProbe));
        }
        const probe: RuntimeStateMap = { ...structuredClone(initState), [setter.stateName]: probeVal };
        const probeEnv = evaluateFullEnv(graph, probe);
        setterProbeEnvs.push({ ctor: setter.ctor, inputNodeId: setter.inputNodeId, state: probe, env: probeEnv });
      }
    }
  }

  invariants.forEach((inv) => {
    try {
      const ast = ExprEngine.parse(inv.expr);
      const errs: string[] = [];
      const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
      errs.forEach((msg) => {
        diagnostics.push({ severity: 'error', code: 'EXPR003', nodeId: inv.id, message: `in Invariant '${inv.name}': ${msg}` });
        invalidNodeIds.add(inv.id);
      });
      if (inferred !== 'Bool' && inferred !== 'Unknown') {
        diagnostics.push({
          severity: 'error',
          code: 'PROP001',
          nodeId: inv.id,
          message: `in Invariant '${inv.name}': predicate must yield Prop/Bool, got '${inferred}'`
        });
        invalidNodeIds.add(inv.id);
        return;
      }

      const holdsInit = Boolean(ExprEngine.evaluate(ast, initEnv, collectionSchemas, customFuncs));
      if (!holdsInit) {
        diagnostics.push({
          severity: 'error',
          code: 'PROOF001',
          nodeId: inv.id,
          message: `theorem init_preserves_inv failed: Invariant '${inv.name}' (${inv.expr}) is FALSE on initState`
        });
        invalidNodeIds.add(inv.id);
      } else {
        // 5a. Check precomputed Action traces
        let counterexample: { action: string; state: RuntimeStateMap } | null = null;
        for (const trace of actionTraceEnvs) {
          if (!ExprEngine.evaluate(ast, trace.env, collectionSchemas, customFuncs)) {
            counterexample = { action: trace.action, state: trace.state };
            break;
          }
        }
        if (counterexample) {
          diagnostics.push({
            severity: 'error',
            code: 'PROOF002',
            nodeId: inv.id,
            message: `theorem step_preserves_inv counterexample: Action.${toPascalCase(counterexample.action)} violates '${inv.name}' (state: ${JSON.stringify(counterexample.state)})`
          });
          invalidNodeIds.add(inv.id);
        }

        // 5b. Check precomputed Input/Select/Toggle two-way state setters (Action.set<Field>)
        const reportedSetters = new Set<string>();
        for (const sp of setterProbeEnvs) {
          if (reportedSetters.has(sp.ctor)) continue;
          if (!ExprEngine.evaluate(ast, sp.env, collectionSchemas, customFuncs)) {
            reportedSetters.add(sp.ctor);
            diagnostics.push({
              severity: 'error',
              code: 'PROOF003',
              nodeId: inv.id,
              message: `theorem step_preserves_inv counterexample: input setter Action.${sp.ctor} violates '${inv.name}' (state: ${JSON.stringify(sp.state)})`
            });
            invalidNodeIds.add(inv.id);
            invalidNodeIds.add(sp.inputNodeId);
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      diagnostics.push({ severity: 'error', code: 'SYNTAX03', nodeId: inv.id, message: `parse error in Invariant '${inv.name}': ${message}` });
      invalidNodeIds.add(inv.id);
    }
  });

  // 6. Recursive Sub-Program Verification (bounded depth to prevent accidental cycles)
  if (depth < 6) {
    subprograms.forEach((sub) => {
      const subRes = verifyGraph(sub.subGraph, depth + 1);
      subRes.diagnostics.forEach((d) => {
        if (d.severity === 'info') return;
        diagnostics.push({
          severity: d.severity,
          code: d.code,
          nodeId: sub.id,
          message: `[SubProgram.${sub.name}] ${d.message}`
        });
        if (d.severity === 'error') {
          invalidNodeIds.add(sub.id);
        }
      });
    });
  }

  // 6b. Wireless Portal channel matching (portal_in <-> portal_out)
  const portalOutMap = new Map(portalOuts.map((p) => [p.channel, p]));
  portalIns.forEach((pin) => {
    const match = portalOutMap.get(pin.channel);
    if (!match) {
      diagnostics.push({
        severity: 'error',
        code: 'PORTAL001',
        nodeId: pin.id,
        message: `Portal In '${pin.name}' references missing channel '${pin.channel}' (no matching Portal Out found)`
      });
      invalidNodeIds.add(pin.id);
    } else if (match.leanType !== pin.leanType) {
      diagnostics.push({
        severity: 'error',
        code: 'PORTAL002',
        nodeId: pin.id,
        message: `Portal channel '${pin.channel}' type mismatch: Portal Out sends '${match.leanType}' but Portal In expects '${pin.leanType}'`
      });
      invalidNodeIds.add(pin.id);
    }
  });

  // 6c. Formally Verified Style Tokens (Inheritance, WCAG Contrast & Geometry Bounds)
  styles.forEach((st) => {
    const resolved = resolveEffectiveStyleNode(st, styles);
    if (resolved.hasCycle) {
      diagnostics.push({
        severity: 'error',
        code: 'STYLE004',
        nodeId: st.id,
        message: `Style '${st.name}' has a circular inheritance chain (${resolved.chain.join(' → ')})`
      });
      invalidNodeIds.add(st.id);
    } else if (resolved.missingParent) {
      diagnostics.push({
        severity: 'error',
        code: 'STYLE004',
        nodeId: st.id,
        message: `Style '${st.name}' extends unknown parent token '${resolved.missingParent}'`
      });
      invalidNodeIds.add(st.id);
    }
    const eff = resolved.effective;
    if (!isValidHexColor(eff.bgHex) || !isValidHexColor(eff.fgHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'STYLE001',
        nodeId: st.id,
        message: `Style '${st.name}' has invalid hex color (bg='${eff.bgHex}', fg='${eff.fgHex}')`
      });
      invalidNodeIds.add(st.id);
    } else {
      const ratioX10 = computeWcagContrastX10(eff.fgHex, eff.bgHex);
      const minX10 = eff.minContrastX10 || 45;
      if (ratioX10 < minX10) {
        diagnostics.push({
          severity: 'error',
          code: 'STYLE002',
          nodeId: st.id,
          message: `theorem styles_wcag_aa failed in Style '${st.name}': contrast ${formatContrastRatio(ratioX10)} is below required ${formatContrastRatio(minX10)}`
        });
        invalidNodeIds.add(st.id);
      }
    }
    if ((eff.fontSizePx || 14) < 10) {
      diagnostics.push({
        severity: 'error',
        code: 'STYLE003',
        nodeId: st.id,
        message: `Style '${st.name}' fontSize (${eff.fontSizePx}px) violates minimum legible size (10px)`
      });
      invalidNodeIds.add(st.id);
    }
  });

  // 6d. Formally Verified Resource & Localization Bundles (Coverage, ICU Placeholder Parity & Alias Cycles)
  resources.forEach((res) => {
    const missing = getResourceMissingLocales(res);
    missing.slice(0, 6).forEach(({ key, locale }) => {
      diagnostics.push({
        severity: 'error',
        code: 'RES001',
        nodeId: res.id,
        message: `theorem resources_resolved failed in Resource '${res.name}': key '${key}' missing non-empty value for locale '${locale}'`
      });
      invalidNodeIds.add(res.id);
    });

    const mismatches = getResourcePlaceholderMismatches(res);
    mismatches.slice(0, 6).forEach(({ key, baseLocale, locale, expected, actual }) => {
      diagnostics.push({
        severity: 'error',
        code: 'RES003',
        nodeId: res.id,
        message: `ICU placeholder mismatch in Resource '${res.name}' key '${key}': locale '${locale}' has [${actual.join(', ')}] vs '${baseLocale}' [${expected.join(', ')}]`
      });
      invalidNodeIds.add(res.id);
    });

    const aliasCycles = detectResourceTokenCycles(res);
    aliasCycles.slice(0, 4).forEach((cycle) => {
      diagnostics.push({
        severity: 'error',
        code: 'RES004',
        nodeId: res.id,
        message: `Circular resource token alias in '${res.name}': ${cycle.join(' → ')}`
      });
      invalidNodeIds.add(res.id);
    });
  });

  // Check every View wired to a ResourceBundle resolves its `resourceKey`
  views.forEach((v) => {
    const resEdge = getIncomingEdge(graph.edges, v.id, 'res');
    if (resEdge && 'resourceKey' in v && v.resourceKey) {
      const bundle = getNodeById(graph.nodes, resEdge.fromNode);
      if (bundle && bundle.kind === 'resource') {
        const exists = bundle.entries.some((e) => e.key === v.resourceKey);
        if (!exists) {
          diagnostics.push({
            severity: 'error',
            code: 'RES002',
            nodeId: v.id,
            edgeId: resEdge.id,
            message: `View '${v.name}' references missing resource key '${v.resourceKey}' in bundle '${bundle.name}'`
          });
          invalidNodeIds.add(v.id);
          invalidEdgeIds.add(resEdge.id);
        }
      }
    }

    // 6e. Built-in View Structural & Accessibility Well-Formedness Checks (matches Lean 4 VNode.wellFormed)
    if (v.kind === 'scroll') {
      if ((v.maxHeightPx || 0) < 80) {
        diagnostics.push({
          severity: 'error',
          code: 'VIEW005',
          nodeId: v.id,
          message: `theorem view_well_formed failed: ScrollView '${v.name}' maxHeightPx (${v.maxHeightPx}) must be >= 80`
        });
        invalidNodeIds.add(v.id);
      }
    }
    if (v.kind === 'grid' && (v.columns || 0) < 1) {
      diagnostics.push({ severity: 'error', code: 'VIEW006', nodeId: v.id, message: `Grid '${v.name}' requires columns >= 1` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'split_view' && ((v.ratioPercent || 50) < 10 || (v.ratioPercent || 50) > 90)) {
      diagnostics.push({ severity: 'error', code: 'VIEW007', nodeId: v.id, message: `SplitView '${v.name}' ratioPercent must be within 10..90` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'stepper' && (!v.steps || v.steps.length === 0)) {
      diagnostics.push({ severity: 'error', code: 'VIEW008', nodeId: v.id, message: `Stepper '${v.name}' requires at least 1 step` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'breadcrumb' && (!v.items || v.items.length === 0)) {
      diagnostics.push({ severity: 'error', code: 'VIEW009', nodeId: v.id, message: `Breadcrumb '${v.name}' requires at least 1 item` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'chip_group' && (!v.options || v.options.length === 0)) {
      diagnostics.push({ severity: 'error', code: 'VIEW010', nodeId: v.id, message: `ChipGroup '${v.name}' requires at least 1 option` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'rating' && (v.maxStars || 0) < 1) {
      diagnostics.push({ severity: 'error', code: 'VIEW011', nodeId: v.id, message: `Rating '${v.name}' requires maxStars >= 1` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'nav_rail' && (!v.items || v.items.length === 0)) {
      diagnostics.push({ severity: 'error', code: 'VIEW012', nodeId: v.id, message: `NavRail '${v.name}' requires at least 1 navigation item` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'command_bar') {
      if (!(v.title || '').trim()) {
        diagnostics.push({ severity: 'error', code: 'VIEW013', nodeId: v.id, message: `CommandBar '${v.name}' requires a non-empty title` });
        invalidNodeIds.add(v.id);
      }
      if (!v.items || v.items.length === 0) {
        diagnostics.push({ severity: 'error', code: 'VIEW013', nodeId: v.id, message: `CommandBar '${v.name}' requires at least 1 command item` });
        invalidNodeIds.add(v.id);
      }
    }
    if (v.kind === 'dock_layout') {
      if ((v.leftSizePx || 0) < 100 || (v.rightSizePx || 0) < 100 || (v.bottomSizePx || 0) < 60) {
        diagnostics.push({
          severity: 'error',
          code: 'VIEW014',
          nodeId: v.id,
          message: `DockLayout '${v.name}' requires leftSizePx >= 100, rightSizePx >= 100, and bottomSizePx >= 60`
        });
        invalidNodeIds.add(v.id);
      }
    }
    if (v.kind === 'dock_pane' && !(v.title || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'VIEW015', nodeId: v.id, message: `DockPane '${v.name}' requires a non-empty title` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'tab_view') {
      const tabChildren = getViewChildren(graph, v.id).filter((ch) => ch.kind === 'tab_page');
      if ((!v.tabs || v.tabs.length === 0) && tabChildren.length === 0) {
        diagnostics.push({
          severity: 'error',
          code: 'VIEW016',
          nodeId: v.id,
          message: `TabView '${v.name}' requires at least 1 tab item or child TabPage`
        });
        invalidNodeIds.add(v.id);
      }
    }
    if (v.kind === 'tab_page' && !(v.title || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'VIEW017', nodeId: v.id, message: `TabPage '${v.name}' requires a non-empty title` });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'templated_control') {
      const tplEdge = getIncomingEdge(graph.edges, v.id, 'template');
      if (!tplEdge) {
        diagnostics.push({
          severity: 'warning',
          code: 'TPL004',
          nodeId: v.id,
          message: `TemplatedControl '${v.name}' is not wired to a ControlTemplate node (wire template → template)`
        });
      }
    }
    if (v.kind === 'image' && !(v.alt || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'A11Y001',
        nodeId: v.id,
        message: `theorem view_well_formed failed: Image '${v.name}' requires non-empty accessible alt text`
      });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'slider' && v.min >= v.max) {
      diagnostics.push({
        severity: 'error',
        code: 'VIEW002',
        nodeId: v.id,
        message: `theorem view_well_formed failed: Slider '${v.name}' requires min (${v.min}) < max (${v.max})`
      });
      invalidNodeIds.add(v.id);
    }
    if (
      (v.kind === 'button' ||
        v.kind === 'input' ||
        v.kind === 'slider' ||
        v.kind === 'textarea' ||
        v.kind === 'select' ||
        v.kind === 'toggle' ||
        v.kind === 'progress' ||
        v.kind === 'stat') &&
      !(v.label || '').trim()
    ) {
      diagnostics.push({
        severity: 'error',
        code: 'A11Y002',
        nodeId: v.id,
        message: `theorem view_well_formed failed: ${v.kind} '${v.name}' requires a non-empty accessible label`
      });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'navbar') {
      if (!(v.brand || '').trim() || !(v.links || []).length) {
        diagnostics.push({
          severity: 'error',
          code: 'VIEW003',
          nodeId: v.id,
          message: `theorem view_well_formed failed: Navbar '${v.name}' requires a non-empty brand and at least one link`
        });
        invalidNodeIds.add(v.id);
      }
    }
    if (v.kind === 'badge' && !(v.label || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'A11Y002',
        nodeId: v.id,
        message: `theorem view_well_formed failed: Badge '${v.name}' requires a non-empty label`
      });
      invalidNodeIds.add(v.id);
    }
    if (v.kind === 'avatar') {
      if (!(v.alt || '').trim()) {
        diagnostics.push({
          severity: 'error',
          code: 'A11Y001',
          nodeId: v.id,
          message: `theorem view_well_formed failed: Avatar '${v.name}' requires non-empty accessible alt text`
        });
        invalidNodeIds.add(v.id);
      }
      if ((v.sizePx || 0) < 16) {
        diagnostics.push({
          severity: 'error',
          code: 'VIEW004',
          nodeId: v.id,
          message: `theorem view_well_formed failed: Avatar '${v.name}' sizePx (${v.sizePx}) must be >= 16`
        });
        invalidNodeIds.add(v.id);
      }
    }
  });

  // 6f. User-Defined Proof Rules (Hoare transition, view_constraint, invariant, reachability)
  const actionByName = new Map(actions.map((a) => [a.name, a]));
  proofRules.forEach((rule) => {
    try {
      const preAst = rule.preconditionExpr?.trim() ? ExprEngine.parse(rule.preconditionExpr) : null;
      const postAst = ExprEngine.parse(rule.expr);
      const errs: string[] = [];
      if (preAst) ExprEngine.inferType(preAst, symbolTypes, errs, collectionSchemas);
      const postType = ExprEngine.inferType(postAst, symbolTypes, errs, collectionSchemas);
      errs.forEach((msg) => {
        diagnostics.push({ severity: 'error', code: 'RULE001', nodeId: rule.id, message: `in ProofRule '${rule.name}': ${msg}` });
        invalidNodeIds.add(rule.id);
      });
      if (postType !== 'Bool' && postType !== 'Unknown') {
        diagnostics.push({
          severity: 'error',
          code: 'RULE001',
          nodeId: rule.id,
          message: `in ProofRule '${rule.name}': conclusion must be Bool/Prop, got '${postType}'`
        });
        invalidNodeIds.add(rule.id);
        return;
      }
      if (rule.ruleKind === 'transition') {
        const targetAct = rule.targetActionName ? actionByName.get(rule.targetActionName) : null;
        if (!targetAct) {
          diagnostics.push({
            severity: 'error',
            code: 'RULE002',
            nodeId: rule.id,
            message: `ProofRule '${rule.name}' targets unknown action '${rule.targetActionName || ''}'`
          });
          invalidNodeIds.add(rule.id);
          return;
        }
        const preHolds = preAst ? Boolean(ExprEngine.evaluate(preAst, initEnv, collectionSchemas)) : true;
        if (preHolds) {
          const nextState = applyActionToState(graph, targetAct, structuredClone(initState));
          const nextEnv = evaluateFullEnv(graph, nextState);
          if (!ExprEngine.evaluate(postAst, nextEnv, collectionSchemas)) {
            diagnostics.push({
              severity: 'error',
              code: 'RULE003',
              nodeId: rule.id,
              message: `Hoare ProofRule '${rule.name}' counterexample after Action.${toPascalCase(targetAct.name)}`
            });
            invalidNodeIds.add(rule.id);
          }
        }
      } else if (rule.ruleKind === 'view_constraint' || rule.ruleKind === 'invariant') {
        const checkStates = [{ env: initEnv }, ...actionTraceEnvs];
        for (const st of checkStates) {
          const preOk = preAst ? Boolean(ExprEngine.evaluate(preAst, st.env, collectionSchemas)) : true;
          if (preOk && !ExprEngine.evaluate(postAst, st.env, collectionSchemas)) {
            diagnostics.push({
              severity: 'error',
              code: 'RULE003',
              nodeId: rule.id,
              message: `ProofRule '${rule.name}' violated on reachable state`
            });
            invalidNodeIds.add(rule.id);
            break;
          }
        }
      }
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        code: 'RULE001',
        nodeId: rule.id,
        message: `parse error in ProofRule '${rule.name}': ${err instanceof Error ? err.message : String(err)}`
      });
      invalidNodeIds.add(rule.id);
    }
  });

  // 6g. Formally Verified Data Sources (Schemas, Endpoints, Primary Keys & MS Access/SQL Foreign Key Integrity)
  const listTableSchemas = new Map<string, Set<string>>();
  collections.forEach((c) => listTableSchemas.set(c.name, new Set(c.schema.map((f) => f.name))));
  dataSources.forEach((ds) => listTableSchemas.set(ds.name, new Set(ds.schema.map((f) => f.name))));

  dataSources.forEach((ds) => {
    if (!ds.schema.length) {
      diagnostics.push({
        severity: 'error',
        code: 'DATA001',
        nodeId: ds.id,
        message: `DataSource '${ds.name}' must define at least one typed schema field`
      });
      invalidNodeIds.add(ds.id);
    }
    const seenFields = new Set<string>();
    ds.schema.forEach((f) => {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(f.name)) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA001',
          nodeId: ds.id,
          message: `DataSource '${ds.name}' has invalid field identifier '${f.name}'`
        });
        invalidNodeIds.add(ds.id);
      }
      if (seenFields.has(f.name)) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA001',
          nodeId: ds.id,
          message: `DataSource '${ds.name}' has duplicate field '${f.name}'`
        });
        invalidNodeIds.add(ds.id);
      }
      seenFields.add(f.name);

      // Relational Foreign Key schema reference check
      if (f.foreignKey && (f.foreignKey.targetSource || f.foreignKey.targetField)) {
        const targetFields = listTableSchemas.get(f.foreignKey.targetSource);
        if (!targetFields || !targetFields.has(f.foreignKey.targetField)) {
          diagnostics.push({
            severity: 'error',
            code: 'DATA004',
            nodeId: ds.id,
            message: `Foreign Key '${ds.name}.${f.name}' references missing target '${f.foreignKey.targetSource}.${f.foreignKey.targetField}'`
          });
          invalidNodeIds.add(ds.id);
        }
      }
    });

    const ep = (ds.endpoint || '').trim();
    if (ds.provider === 'rest' || ds.provider === 'graphql' || ds.provider === 'hacker_news') {
      if (!/^https?:\/\/.+/i.test(ep)) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA002',
          nodeId: ds.id,
          message: `theorem data_sources_valid failed: Online DataSource '${ds.name}' (${ds.provider}) requires a valid http(s):// endpoint URL`
        });
        invalidNodeIds.add(ds.id);
      }
    } else if (ds.provider === 'websocket') {
      if (!/^wss?:\/\/.+/i.test(ep)) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA002',
          nodeId: ds.id,
          message: `DataSource '${ds.name}' (websocket) requires a valid ws:// or wss:// endpoint URL`
        });
        invalidNodeIds.add(ds.id);
      }
    } else if (ds.provider === 'firebase_rtdb' || ds.provider === 'firestore') {
      if (!ep && !(ds.firebaseCollection || '').trim()) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA002',
          nodeId: ds.id,
          message: `Firebase DataSource '${ds.name}' requires an endpoint URL or collection path`
        });
        invalidNodeIds.add(ds.id);
      }
    } else if (!ep) {
      diagnostics.push({
        severity: 'error',
        code: 'DATA002',
        nodeId: ds.id,
        message: `DataSource '${ds.name}' (${ds.provider}) requires a non-empty table or file path`
      });
      invalidNodeIds.add(ds.id);
    }

    if (ds.primaryKeyField && !seenFields.has(ds.primaryKeyField)) {
      diagnostics.push({
        severity: 'error',
        code: 'DATA003',
        nodeId: ds.id,
        message: `DataSource '${ds.name}' primaryKeyField '${ds.primaryKeyField}' is not present in schema`
      });
      invalidNodeIds.add(ds.id);
    }
  });

  // Referential integrity check on initial/seed rows across all Foreign Keys
  const fkViolations = validateForeignKeys(graph, initState);
  fkViolations.slice(0, 6).forEach((v) => {
    const ds = dataSources.find((d) => d.name === v.sourceName);
    diagnostics.push({
      severity: 'error',
      code: 'DATA004',
      nodeId: ds?.id ?? null,
      message: `theorem foreign_keys_valid failed: ${v.sourceName}[${v.rowIndex}].${v.fieldName}=${v.badValue} not found in ${v.targetSource}.${v.targetField}`
    });
    if (ds) invalidNodeIds.add(ds.id);
  });

  // 6h. Formally Verified Declarative Data Queries (WHERE, JOIN, ORDER BY, AGGREGATE)
  dataQueries.forEach((dq) => {
    const effSchema = getEffectiveQuerySchema(graph, dq);
    const effFieldSet = new Set(effSchema.map((f) => f.name));
    const effSymbolTypes: Record<string, LeanType | 'List'> = { ...symbolTypes };
    effSchema.forEach((f) => {
      effSymbolTypes[f.name] = f.type;
    });

    if (effSchema.length > 0) {
      if (dq.sortBy && dq.sortBy.trim() && !effFieldSet.has(dq.sortBy.trim())) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA005',
          nodeId: dq.id,
          message: `theorem data_queries_valid failed: DataQuery '${dq.name}' sortBy column '${dq.sortBy}' not found in source schema`
        });
        invalidNodeIds.add(dq.id);
      }
      if (dq.searchField && dq.searchField.trim() && !effFieldSet.has(dq.searchField.trim())) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA005',
          nodeId: dq.id,
          message: `theorem data_queries_valid failed: DataQuery '${dq.name}' searchField '${dq.searchField}' not found in source schema`
        });
        invalidNodeIds.add(dq.id);
      }
      if (dq.aggregateField && dq.aggregateField.trim() && !effFieldSet.has(dq.aggregateField.trim())) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA005',
          nodeId: dq.id,
          message: `theorem data_queries_valid failed: DataQuery '${dq.name}' aggregateField '${dq.aggregateField}' not found in source schema`
        });
        invalidNodeIds.add(dq.id);
      }
    }

    const where = (dq.whereExpr || '').trim();
    if (where && where !== 'true') {
      try {
        const ast = ExprEngine.parse(where);
        const errs: string[] = [];
        const inferred = ExprEngine.inferType(ast, effSymbolTypes, errs, collectionSchemas);
        errs.forEach((msg) => {
          diagnostics.push({
            severity: 'error',
            code: 'DATA005',
            nodeId: dq.id,
            message: `in DataQuery '${dq.name}' WHERE clause: ${msg}`
          });
          invalidNodeIds.add(dq.id);
        });
        if (inferred !== 'Bool' && inferred !== 'Unknown') {
          diagnostics.push({
            severity: 'error',
            code: 'DATA005',
            nodeId: dq.id,
            message: `in DataQuery '${dq.name}': WHERE expression must yield Bool, got '${inferred}'`
          });
          invalidNodeIds.add(dq.id);
        }
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'DATA005',
          nodeId: dq.id,
          message: `parse error in DataQuery '${dq.name}' WHERE: ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(dq.id);
      }
    }
  });

  // 6g. Full Lean 4 Proof Language Declarations (lean_type, lean_def, lean_theorem, lean_tactic)
  const seenLeanDecls = new Set<string>();
  const checkLeanDeclName = (id: string, name: string, kindLabel: string, allowAnonymous = false) => {
    const trimmed = (name || '').trim();
    if (!allowAnonymous && !/^[a-zA-Z_][a-zA-Z0-9_']*$/.test(trimmed)) {
      diagnostics.push({
        severity: 'error',
        code: 'LEAN005',
        nodeId: id,
        message: `invalid Lean 4 identifier '${name}' in ${kindLabel}`
      });
      invalidNodeIds.add(id);
      return;
    }
    if (!allowAnonymous && seenLeanDecls.has(trimmed)) {
      diagnostics.push({
        severity: 'error',
        code: 'LEAN007',
        nodeId: id,
        message: `duplicate Lean 4 declaration '${trimmed}'`
      });
      invalidNodeIds.add(id);
    }
    if (trimmed) seenLeanDecls.add(trimmed);
  };

  leanTypes.forEach((lt) => {
    checkLeanDeclName(lt.id, lt.name, `lean_type (${lt.declKind})`);
    if (!(lt.body || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'LEAN005', nodeId: lt.id, message: `Lean ${lt.declKind} '${lt.name}' has an empty body` });
      invalidNodeIds.add(lt.id);
    }
  });
  leanDefs.forEach((ld) => {
    checkLeanDeclName(ld.id, ld.name, `lean_def (${ld.declKind})`);
    if (!(ld.body || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'LEAN005', nodeId: ld.id, message: `Lean ${ld.declKind} '${ld.name}' has an empty body` });
      invalidNodeIds.add(ld.id);
    }
  });
  leanTheorems.forEach((lt) => {
    checkLeanDeclName(lt.id, lt.name, `lean_theorem (${lt.declKind})`, lt.declKind === 'example');
    if (!(lt.statement || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'LEAN005', nodeId: lt.id, message: `Lean ${lt.declKind} '${lt.name}' requires a non-empty Prop statement` });
      invalidNodeIds.add(lt.id);
    }
    if (lt.declKind !== 'axiom' && /\bsorry\b/.test(lt.tactics || '')) {
      diagnostics.push({
        severity: 'warning',
        code: 'LEAN006',
        nodeId: lt.id,
        message: `Lean ${lt.declKind} '${lt.name}' uses 'sorry' (proof incomplete)`
      });
    }
  });
  leanTactics.forEach((tac) => {
    if (!(tac.pattern || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'LEAN005', nodeId: tac.id, message: `Lean tactic '${tac.name}' requires a syntax/macro pattern` });
      invalidNodeIds.add(tac.id);
    }
  });

  // 6h. State Machines & Multi-Rule Validators
  stateMachines.forEach((sm) => {
    const stateSet = new Set(sm.states || []);
    if (!stateSet.size) {
      diagnostics.push({ severity: 'error', code: 'FSM001', nodeId: sm.id, message: `StateMachine '${sm.name}' must define at least 1 state` });
      invalidNodeIds.add(sm.id);
    } else if (!stateSet.has(sm.initialState)) {
      diagnostics.push({ severity: 'error', code: 'FSM001', nodeId: sm.id, message: `StateMachine '${sm.name}' initial state '${sm.initialState}' is not in states list` });
      invalidNodeIds.add(sm.id);
    }
    (sm.transitions || []).forEach((tr) => {
      if (!stateSet.has(tr.from) || !stateSet.has(tr.to)) {
        diagnostics.push({
          severity: 'error',
          code: 'FSM001',
          nodeId: sm.id,
          message: `StateMachine '${sm.name}' transition '${tr.from} --(${tr.event})--> ${tr.to}' references undeclared state`
        });
        invalidNodeIds.add(sm.id);
      }
    });
  });

  validators.forEach((v) => {
    (v.rules || []).forEach((r) => {
      try {
        const ast = ExprEngine.parse(r.expr || 'true');
        const errs: string[] = [];
        const inferred = ExprEngine.inferType(ast, symbolTypes, errs, collectionSchemas, customFuncs);
        errs.forEach((msg) => {
          diagnostics.push({ severity: 'error', code: 'VAL001', nodeId: v.id, message: `in Validator '${v.name}' rule '${r.label}': ${msg}` });
          invalidNodeIds.add(v.id);
        });
        if (inferred !== 'Bool' && inferred !== 'Unknown') {
          diagnostics.push({ severity: 'error', code: 'VAL001', nodeId: v.id, message: `in Validator '${v.name}' rule '${r.label}': expected Bool, got '${inferred}'` });
          invalidNodeIds.add(v.id);
        }
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'VAL001',
          nodeId: v.id,
          message: `parse error in Validator '${v.name}' rule '${r.label}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(v.id);
      }
    });
  });

  // 6i. Formally Verified Templated Controls & Resource Bindings
  controlTemplates.forEach((tpl) => {
    if (!(tpl.templateName || tpl.name || '').trim() || getControlTemplateVisualCount(tpl) === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'TPL001',
        nodeId: tpl.id,
        message: `ControlTemplate '${tpl.name}' requires a non-empty templateName and at least 1 visual part or nested View control`
      });
      invalidNodeIds.add(tpl.id);
    }
    if (tpl.rootContainer === 'grid' && typeof tpl.rootColumns === 'number' && tpl.rootColumns < 1) {
      diagnostics.push({
        severity: 'error',
        code: 'TPL005',
        nodeId: tpl.id,
        message: `ControlTemplate '${tpl.name}' grid rootContainer requires rootColumns >= 1`
      });
      invalidNodeIds.add(tpl.id);
    }
    if (tpl.rootContainer === 'scroll' && typeof tpl.rootMaxHeightPx === 'number' && tpl.rootMaxHeightPx < 80) {
      diagnostics.push({
        severity: 'error',
        code: 'TPL005',
        nodeId: tpl.id,
        message: `ControlTemplate '${tpl.name}' scroll rootContainer requires rootMaxHeightPx >= 80px`
      });
      invalidNodeIds.add(tpl.id);
    }
    const declaredProps = new Set((tpl.props || []).map((p) => p.name));
    extractTemplatePropRefs(tpl).forEach((propRef) => {
      if (!declaredProps.has(propRef)) {
        diagnostics.push({
          severity: 'error',
          code: 'TPL002',
          nodeId: tpl.id,
          message: `ControlTemplate '${tpl.name}' references undeclared TemplateBinding '{tpl:${propRef}}'`
        });
        invalidNodeIds.add(tpl.id);
      }
    });
    const resEdge = getIncomingEdge(graph.edges, tpl.id, 'res');
    const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
    const availKeys = new Set<string>(
      resNode && resNode.kind === 'resource'
        ? [...(resNode.tokens ?? []).map((t) => t.key), ...(resNode.entries ?? []).map((e) => e.key)]
        : resources.flatMap((r) => [...(r.tokens ?? []).map((t) => t.key), ...(r.entries ?? []).map((e) => e.key)])
    );
    extractTemplateResourceKeys(tpl).forEach((resKey) => {
      if (!availKeys.has(resKey)) {
        diagnostics.push({
          severity: 'error',
          code: 'TPL003',
          nodeId: tpl.id,
          message: `theorem control_templates_valid failed in ControlTemplate '${tpl.name}': unresolved resource key '{res:${resKey}}'`
        });
        invalidNodeIds.add(tpl.id);
      }
    });
  });

  // 6j. ControlTemplate Visual Graph Scope Verification (when editing a ControlTemplate directly on the Main Canvas)
  if (tplScopeNodes.length > 0) {
    const compiled = specGraphToControlTemplate(graph);
    const rootNode = getNodesByKind(graph.nodes, 'tpl_root')[0] || null;
    const synthTpl: ControlTemplateNode = {
      id: rootNode?.id || 'tpl_root_main',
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
      props: compiled.props,
      parts: compiled.parts,
      stateTriggers: compiled.stateTriggers,
      templateSpecGraph: { title: compiled.templateName || 'ControlTemplate', nodes: graph.nodes, edges: graph.edges },
      x: 0,
      y: 0
    };
    if (!rootNode) {
      diagnostics.push({
        severity: 'error',
        code: 'TPL001',
        nodeId: tplScopeNodes[0]?.id,
        message: `ControlTemplate graph requires a 'Template Root' (tpl_root) node`
      });
    } else {
      if (!compiled.templateName.trim() || (compiled.parts.length === 0 && compiled.viewNodeCount === 0)) {
        diagnostics.push({
          severity: 'error',
          code: 'TPL001',
          nodeId: rootNode.id,
          message: `ControlTemplate '${compiled.templateName || rootNode.name}' requires a templateName and at least 1 Visual Part or nested View control`
        });
        invalidNodeIds.add(rootNode.id);
      }
      if (compiled.rootContainer === 'grid' && typeof compiled.rootColumns === 'number' && compiled.rootColumns < 1) {
        diagnostics.push({
          severity: 'error',
          code: 'TPL005',
          nodeId: rootNode.id,
          message: `Template Root '${compiled.templateName || rootNode.name}' grid container requires rootColumns >= 1`
        });
        invalidNodeIds.add(rootNode.id);
      }
      if (compiled.rootContainer === 'scroll' && typeof compiled.rootMaxHeightPx === 'number' && compiled.rootMaxHeightPx < 80) {
        diagnostics.push({
          severity: 'error',
          code: 'TPL005',
          nodeId: rootNode.id,
          message: `Template Root '${compiled.templateName || rootNode.name}' scroll container requires rootMaxHeightPx >= 80px`
        });
        invalidNodeIds.add(rootNode.id);
      }
    }

    const declaredProps = new Set(compiled.props.map((p) => p.name));
    extractTemplatePropRefs(synthTpl).forEach((propRef) => {
      if (!declaredProps.has(propRef)) {
        const offendingPart = compiled.parts.find((pt) =>
          [pt.text, pt.bg, pt.fg, pt.border, pt.radius, pt.padding, pt.fontSize].some((v) =>
            v?.includes(`{tpl:${propRef}}`)
          ) || pt.visibleProp === propRef
        );
        const offenderId = offendingPart?.id || rootNode?.id || tplScopeNodes[0]?.id;
        diagnostics.push({
          severity: 'error',
          code: 'TPL002',
          nodeId: offenderId,
          message: `ControlTemplate references undeclared TemplateBinding '{tpl:${propRef}}' (add a tpl_prop node named '${propRef}')`
        });
        if (offenderId) invalidNodeIds.add(offenderId);
      }
    });

    const availBundle = contextResourceBundle || resources[0] || null;
    if (availBundle) {
      const availKeys = new Set<string>([
        ...(availBundle.tokens ?? []).map((t) => t.key),
        ...(availBundle.entries ?? []).map((e) => e.key)
      ]);
      const reportedResKeys = new Set<string>();
      extractTemplateResourceKeys(synthTpl).forEach((resKey) => {
        if (!availKeys.has(resKey)) {
          reportedResKeys.add(resKey);
          const offendingResNode = getNodesByKind(graph.nodes, 'tpl_resource').find((rn) => rn.resourceKey === resKey);
          const offendingPart = compiled.parts.find((pt) =>
            [pt.text, pt.bg, pt.fg, pt.border, pt.radius, pt.padding, pt.fontSize].some((v) =>
              v?.includes(`{res:${resKey}}`)
            )
          );
          const offenderId = offendingResNode?.id || offendingPart?.id || rootNode?.id;
          diagnostics.push({
            severity: 'error',
            code: 'TPL003',
            nodeId: offenderId,
            message: `Unresolved resource key '{res:${resKey}}' in bound Resource Dictionary '${availBundle.name}'`
          });
          if (offenderId) invalidNodeIds.add(offenderId);
        }
      });
      getNodesByKind(graph.nodes, 'tpl_resource').forEach((rn) => {
        const key = (rn.resourceKey || '').trim();
        if (key && !availKeys.has(key) && !reportedResKeys.has(key)) {
          diagnostics.push({
            severity: 'error',
            code: 'TPL003',
            nodeId: rn.id,
            message: `Resource Token node '${rn.name}' references missing key '{res:${key}}' in '${availBundle.name}'`
          });
          invalidNodeIds.add(rn.id);
        }
      });
    }
  }

  // 6k. Domain Models, Database/ORM Mappings, Services, DI/IoC Containers, Atomic Nodes & Sub-Program Modules Verification
  const effDomain = compileEffectiveDomainGraph(graph);
  const domainEntities = effDomain.entities;
  const dbMappings = effDomain.mappings;
  const serviceContracts = effDomain.contracts;
  const serviceClasses = effDomain.services;
  const diContainers = effDomain.containers;
  const mockServices = effDomain.mocks;
  const diModules = effDomain.modules;

  // Validate syntax on standalone, wired, AND sub-program ServiceMethodNode & MockStubNode expressions
  const checkedExprKeys = new Set<string>();
  effDomain.allNodes.forEach((dn) => {
    if (dn.kind === 'service_method' && dn.bodyExpr?.trim()) {
      checkedExprKeys.add(`sm:${dn.methodName || dn.name}:${dn.bodyExpr}`);
      try {
        ExprEngine.parse(dn.bodyExpr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'DI002',
          nodeId: dn.id,
          message: `ServiceMethod '${dn.methodName || dn.name}' has invalid bodyExpr '${dn.bodyExpr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(dn.id);
      }
    } else if (dn.kind === 'mock_stub' && dn.returnExpr?.trim()) {
      checkedExprKeys.add(`ms:${dn.method || dn.name}:${dn.returnExpr}`);
      try {
        ExprEngine.parse(dn.returnExpr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'MOCK001',
          nodeId: dn.id,
          message: `MockStub '${dn.method || dn.name}' has invalid returnExpr '${dn.returnExpr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(dn.id);
      }
    }
  });
  serviceClasses.forEach((svc) => {
    (svc.methods || []).forEach((m) => {
      if (!m.bodyExpr?.trim()) return;
      const key = `sm:${m.name}:${m.bodyExpr}`;
      if (checkedExprKeys.has(key)) return;
      checkedExprKeys.add(key);
      try {
        ExprEngine.parse(m.bodyExpr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'DI002',
          nodeId: svc.id,
          message: `Service '${svc.className || svc.name}' method '${m.name}' has invalid bodyExpr '${m.bodyExpr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(svc.id);
      }
    });
  });
  mockServices.forEach((mk) => {
    (mk.stubs || []).forEach((s) => {
      if (!s.returnExpr?.trim()) return;
      const key = `ms:${s.method}:${s.returnExpr}`;
      if (checkedExprKeys.has(key)) return;
      checkedExprKeys.add(key);
      try {
        ExprEngine.parse(s.returnExpr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'MOCK001',
          nodeId: mk.id,
          message: `Mock '${mk.name}' stub '${s.method}' has invalid returnExpr '${s.returnExpr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(mk.id);
      }
    });
  });

  const entityByName = new Map(domainEntities.map((e) => [e.name, e]));
  const contractByName = new Map<string, typeof serviceContracts[number]>();
  serviceContracts.forEach((sc) => {
    contractByName.set(sc.interfaceName || sc.name, sc);
    contractByName.set(sc.name, sc);
  });

  // DOM001 & DOM002: Domain Entity Primary Key, Duplicate Field & Invariant Expression Verification
  domainEntities.forEach((ent) => {
    const fieldNames = new Set<string>();
    let hasPk = false;
    (ent.fields || []).forEach((f) => {
      if (f.primaryKey) hasPk = true;
      if (fieldNames.has(f.name)) {
        diagnostics.push({
          severity: 'error',
          code: 'DOM001',
          nodeId: ent.id,
          message: `Domain model '${ent.name}' declares duplicate field '${f.name}'`
        });
        invalidNodeIds.add(ent.id);
      }
      fieldNames.add(f.name);
    });
    if ((ent.entityKind === 'entity' || ent.entityKind === 'aggregate') && !hasPk) {
      diagnostics.push({
        severity: 'error',
        code: 'DOM001',
        nodeId: ent.id,
        message: `Domain ${ent.entityKind} '${ent.name}' must define at least one primaryKey field`
      });
      invalidNodeIds.add(ent.id);
    }
    const entTypeEnv: Record<string, LeanType> = {};
    (ent.fields || []).forEach((f) => {
      entTypeEnv[f.name] = f.type;
    });
    (ent.invariants || []).forEach((invExpr) => {
      if (!invExpr.trim()) return;
      try {
        const ast = ExprEngine.parse(invExpr);
        const inferred = ExprEngine.inferType(ast, entTypeEnv);
        if (inferred !== 'Bool' && inferred !== 'Unknown') {
          diagnostics.push({
            severity: 'error',
            code: 'DOM002',
            nodeId: ent.id,
            message: `Domain invariant '${invExpr}' on '${ent.name}' must evaluate to Bool (got ${inferred})`
          });
          invalidNodeIds.add(ent.id);
        }
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'DOM002',
          nodeId: ent.id,
          message: `Domain invariant syntax error on '${ent.name}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(ent.id);
      }
    });
  });

  // ORM001 & ORM002: Database Mapping Table, Column & Relation Integrity
  dbMappings.forEach((dbm) => {
    if (!dbm.tableName?.trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'ORM001',
        nodeId: dbm.id,
        message: `Database mapping '${dbm.name}' requires a non-empty tableName`
      });
      invalidNodeIds.add(dbm.id);
    }
    const entityEdge = getIncomingEdge(effDomain.allEdges, dbm.id, 'entity');
    const wiredEntity = entityEdge ? effDomain.entities.find((e) => e.id === entityEdge.fromNode) ?? null : null;
    const targetEnt = wiredEntity ?? entityByName.get(dbm.entityName) ?? null;

    if (targetEnt) {
      const validProps = new Set((targetEnt.fields || []).map((f) => f.name));
      (dbm.columns || []).forEach((col) => {
        if (col.property && !validProps.has(col.property)) {
          diagnostics.push({
            severity: 'error',
            code: 'ORM001',
            nodeId: dbm.id,
            message: `DB mapping '${dbm.name}' maps column '${col.column}' to unknown property '${col.property}' on '${targetEnt.name}'`
          });
          invalidNodeIds.add(dbm.id);
        }
      });
    }
    const mappedCols = new Set((dbm.columns || []).map((c) => c.column));
    (dbm.relations || []).forEach((rel) => {
      if (domainEntities.length > 0 && rel.targetEntity && !entityByName.has(rel.targetEntity)) {
        diagnostics.push({
          severity: 'warning',
          code: 'ORM002',
          nodeId: dbm.id,
          message: `DB relation '${rel.name}' on '${dbm.name}' references external or unknown target entity '${rel.targetEntity}'`
        });
      }
      if (mappedCols.size > 0 && rel.foreignKey && !mappedCols.has(rel.foreignKey)) {
        diagnostics.push({
          severity: 'error',
          code: 'ORM002',
          nodeId: dbm.id,
          message: `DB relation '${rel.name}' on '${dbm.name}' references unmapped foreignKey column '${rel.foreignKey}'`
        });
        invalidNodeIds.add(dbm.id);
      }
    });
  });

  // DI001–DI004: IoC Container Circular Deps, Missing Contracts, Captive Dependencies & Duplicate Registrations
  if (serviceClasses.length > 0 || diContainers.length > 0 || mockServices.length > 0) {
    const diReport = resolveDiContainerGraph(graph);
    const strictCircular = diContainers.length === 0 || diContainers.some((c) => c.strictCircularCheck !== false);
    const strictCaptive = diContainers.some((c) => c.strictCaptiveCheck);

    diReport.cycles.forEach((cyc) => {
      diagnostics.push({
        severity: strictCircular ? 'error' : 'warning',
        code: 'DI001',
        nodeId: diContainers[0]?.id || serviceClasses[0]?.id,
        message: `Circular dependency detected in IoC container: ${cyc.join(' → ')}`
      });
      if (strictCircular && (diContainers[0]?.id || serviceClasses[0]?.id)) {
        invalidNodeIds.add((diContainers[0]?.id || serviceClasses[0]?.id)!);
      }
    });

    diReport.missingContracts.forEach((mc) => {
      diagnostics.push({
        severity: 'error',
        code: 'DI002',
        nodeId: mc.requesterNodeId,
        message: `Unregistered DI dependency '${mc.contractToken}' requested by '${mc.requesterName}'`
      });
      invalidNodeIds.add(mc.requesterNodeId);
    });

    diReport.captiveDeps.forEach((cap) => {
      diagnostics.push({
        severity: strictCaptive ? 'error' : 'warning',
        code: 'DI003',
        nodeId: cap.consumerNodeId,
        message: `Captive dependency: ${cap.consumerLifetime} '${cap.consumerName}' injects shorter-lived ${cap.dependencyLifetime} '${cap.dependencyToken}'`
      });
      if (strictCaptive) invalidNodeIds.add(cap.consumerNodeId);
    });

    diReport.duplicateRegistrations.forEach((dup) => {
      diagnostics.push({
        severity: 'warning',
        code: 'DI004',
        nodeId: dup.containerNodeId,
        message: `Duplicate non-mock registration for '${dup.token}' in '${dup.containerName}': ${dup.implementations.join(', ')}`
      });
    });
  }

  // MOCK001: Verify Mock Services target known contracts and stub declared methods
  mockServices.forEach((mk) => {
    const targetContract = contractByName.get(mk.targetContract);
    if (serviceContracts.length > 0 && mk.targetContract && !targetContract) {
      diagnostics.push({
        severity: 'warning',
        code: 'MOCK001',
        nodeId: mk.id,
        message: `MockService '${mk.name}' targets undeclared contract '${mk.targetContract}'`
      });
    } else if (targetContract) {
      const validMethods = new Set((targetContract.methods || []).map((m) => m.name));
      (mk.stubs || []).forEach((st) => {
        if (validMethods.size > 0 && st.method && !validMethods.has(st.method)) {
          diagnostics.push({
            severity: 'warning',
            code: 'MOCK001',
            nodeId: mk.id,
            message: `MockService '${mk.name}' stubs method '${st.method}' which is not declared on '${targetContract.interfaceName}'`
          });
        }
      });
    }
  });

  // 6g. 2D Canvas, Shapes, Low-Level DrawingContext & 3D WebGL Verification (GFX001–GFX003)
  canvases2d.forEach((cv) => {
    if ((cv.widthPx ?? 0) < 32 || (cv.heightPx ?? 0) < 32 || (cv.widthPx ?? 0) > 4096 || (cv.heightPx ?? 0) > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: cv.id,
        message: `Canvas2D '${cv.name}' dimensions (${cv.widthPx}×${cv.heightPx}) must be within 32..4096px`
      });
      invalidNodeIds.add(cv.id);
    }
    if (cv.bgHex && !isValidHexColor(cv.bgHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: cv.id,
        message: `Canvas2D '${cv.name}' has invalid background hex color '${cv.bgHex}'`
      });
      invalidNodeIds.add(cv.id);
    }
    if (cv.brushColor && !isValidHexColor(cv.brushColor)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: cv.id,
        message: `Canvas2D '${cv.name}' has invalid brush hex color '${cv.brushColor}'`
      });
      invalidNodeIds.add(cv.id);
    }
  });

  shapes2d.forEach((sh) => {
    const exprFields: Array<[string, string | undefined]> = [
      ['xExpr', sh.xExpr],
      ['yExpr', sh.yExpr],
      ['widthExpr', sh.widthExpr],
      ['heightExpr', sh.heightExpr],
      ['radiusExpr', sh.radiusExpr],
      ['rotationExpr', sh.rotationExpr],
      ['sidesExpr', sh.sidesExpr]
    ];
    for (const [label, raw] of exprFields) {
      const errMsg = validateGraphicsNumericExpr(raw);
      if (errMsg) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX002',
          nodeId: sh.id,
          message: `Shape2D '${sh.name}' has invalid expression in ${label} ('${String(raw).trim()}'): ${errMsg}`
        });
        invalidNodeIds.add(sh.id);
      }
    }
    if (sh.fillHex && !isValidHexColor(sh.fillHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: sh.id,
        message: `Shape2D '${sh.name}' has invalid fill color '${sh.fillHex}'`
      });
      invalidNodeIds.add(sh.id);
    }
  });

  const verifyDrawCmdFields = (nodeId: string, ownerLabel: string, cmd: { op: string; xExpr?: string; yExpr?: string; wExpr?: string; hExpr?: string; rExpr?: string; x2Expr?: string; y2Expr?: string; cx1Expr?: string; cy1Expr?: string; cx2Expr?: string; cy2Expr?: string; angleExpr?: string; startAngleExpr?: string; endAngleExpr?: string; sidesExpr?: string; repeatCountExpr?: string; stepXExpr?: string; stepYExpr?: string; stepAngleExpr?: string; stepScaleExpr?: string; color?: string; color2?: string; strokeColor?: string }) => {
    const exprList: Array<[string, string | undefined]> = [
      ['xExpr', cmd.xExpr],
      ['yExpr', cmd.yExpr],
      ['wExpr', cmd.wExpr],
      ['hExpr', cmd.hExpr],
      ['rExpr', cmd.rExpr],
      ['x2Expr', cmd.x2Expr],
      ['y2Expr', cmd.y2Expr],
      ['cx1Expr', cmd.cx1Expr],
      ['cy1Expr', cmd.cy1Expr],
      ['cx2Expr', cmd.cx2Expr],
      ['cy2Expr', cmd.cy2Expr],
      ['angleExpr', cmd.angleExpr],
      ['startAngleExpr', cmd.startAngleExpr],
      ['endAngleExpr', cmd.endAngleExpr],
      ['sidesExpr', cmd.sidesExpr],
      ['repeatCountExpr', cmd.repeatCountExpr],
      ['stepXExpr', cmd.stepXExpr],
      ['stepYExpr', cmd.stepYExpr],
      ['stepAngleExpr', cmd.stepAngleExpr],
      ['stepScaleExpr', cmd.stepScaleExpr]
    ];
    for (const [lbl, raw] of exprList) {
      const errMsg = validateGraphicsNumericExpr(raw);
      if (errMsg) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX002',
          nodeId,
          message: `${ownerLabel} op '${cmd.op}' has invalid expression in ${lbl} ('${String(raw).trim()}'): ${errMsg}`
        });
        invalidNodeIds.add(nodeId);
      }
    }
    for (const [lbl, hex] of [['color', cmd.color], ['color2', cmd.color2], ['strokeColor', cmd.strokeColor]] as const) {
      if (hex && hex.startsWith('#') && !isValidHexColor(hex)) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX001',
          nodeId,
          message: `${ownerLabel} has invalid ${lbl} hex '${hex}'`
        });
        invalidNodeIds.add(nodeId);
      }
    }
  };

  drawingContexts.forEach((dc) => {
    for (const cmd of dc.commands || []) {
      verifyDrawCmdFields(dc.id, `DrawingContext '${dc.name}'`, cmd);
    }
    if (dc.subGraph && dc.subGraph.nodes.length > 0) {
      for (const sn of dc.subGraph.nodes) {
        if (sn.kind === 'draw_cmd_2d') {
          verifyDrawCmdFields(dc.id, `DrawingContext '${dc.name}' sub-program node '${sn.name}'`, sn);
        }
      }
    }
  });

  drawCmds2d.forEach((cmd) => {
    verifyDrawCmdFields(cmd.id, `DrawCmd2D '${cmd.name}'`, cmd);
  });

  drawGroups2d.forEach((grp) => {
    const grpExprs: Array<[string, string | undefined]> = [
      ['translateXExpr', grp.translateXExpr],
      ['translateYExpr', grp.translateYExpr],
      ['rotateExpr', grp.rotateExpr],
      ['scaleXExpr', grp.scaleXExpr],
      ['scaleYExpr', grp.scaleYExpr],
      ['alphaExpr', grp.alphaExpr],
      ['repeatCountExpr', grp.repeatCountExpr],
      ['stepXExpr', grp.stepXExpr],
      ['stepYExpr', grp.stepYExpr],
      ['stepAngleExpr', grp.stepAngleExpr],
      ['stepScaleExpr', grp.stepScaleExpr]
    ];
    for (const [lbl, raw] of grpExprs) {
      const errMsg = validateGraphicsNumericExpr(raw);
      if (errMsg) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX002',
          nodeId: grp.id,
          message: `DrawGroup2D '${grp.name}' has invalid expression in ${lbl} ('${String(raw).trim()}'): ${errMsg}`
        });
        invalidNodeIds.add(grp.id);
      }
    }
    if (grp.subGraph && grp.subGraph.nodes.length > 0) {
      for (const sn of grp.subGraph.nodes) {
        if (sn.kind === 'draw_cmd_2d') {
          verifyDrawCmdFields(grp.id, `DrawGroup2D '${grp.name}' sub-program node '${sn.name}'`, sn);
        }
      }
    }
  });

  viewports3d.forEach((vp) => {
    if ((vp.widthPx ?? 0) < 64 || (vp.heightPx ?? 0) < 64 || (vp.widthPx ?? 0) > 4096 || (vp.heightPx ?? 0) > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: vp.id,
        message: `Viewport3D '${vp.name}' dimensions (${vp.widthPx}×${vp.heightPx}) must be within 64..4096px`
      });
      invalidNodeIds.add(vp.id);
    }
    if (vp.bgHex && !isValidHexColor(vp.bgHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: vp.id,
        message: `Viewport3D '${vp.name}' has invalid background hex color '${vp.bgHex}'`
      });
      invalidNodeIds.add(vp.id);
    }
    if ((vp.fovDeg ?? 45) < 10 || (vp.fovDeg ?? 45) > 150) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX003',
        nodeId: vp.id,
        message: `Viewport3D '${vp.name}' camera FOV (${vp.fovDeg}°) must be between 10° and 150°`
      });
      invalidNodeIds.add(vp.id);
    }
  });

  models3d.forEach((m) => {
    if ((m.segments ?? 16) < 3) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX003',
        nodeId: m.id,
        message: `Model3D '${m.name}' segments (${m.segments}) must be at least 3`
      });
      invalidNodeIds.add(m.id);
    }
    const exprs: Array<[string, string | undefined]> = [
      ['posXExpr', m.posXExpr],
      ['posYExpr', m.posYExpr],
      ['posZExpr', m.posZExpr],
      ['rotXExpr', m.rotXExpr],
      ['rotYExpr', m.rotYExpr],
      ['rotZExpr', m.rotZExpr],
      ['scaleExpr', m.scaleExpr]
    ];
    for (const [label, raw] of exprs) {
      const errMsg = validateGraphicsNumericExpr(raw);
      if (errMsg) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX002',
          nodeId: m.id,
          message: `Model3D '${m.name}' has invalid expression in ${label} ('${String(raw).trim()}'): ${errMsg}`
        });
        invalidNodeIds.add(m.id);
      }
    }
    if (m.primitive === 'custom_obj' && (!m.objSource || !/^\s*v\s+/m.test(m.objSource) || !/^\s*f\s+/m.test(m.objSource))) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX002',
        nodeId: m.id,
        message: `Model3D '${m.name}' uses primitive 'custom_obj' but objSource is missing vertices ('v ') or faces ('f ')`
      });
      invalidNodeIds.add(m.id);
    }
    if (m.material?.colorHex && !isValidHexColor(m.material.colorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: m.id,
        message: `Model3D '${m.name}' material has invalid hex color '${m.material.colorHex}'`
      });
      invalidNodeIds.add(m.id);
    }
  });

  transforms3d.forEach((tr) => {
    const trExprs: Array<[string, string | undefined]> = [
      ['posXExpr', tr.posXExpr],
      ['posYExpr', tr.posYExpr],
      ['posZExpr', tr.posZExpr],
      ['rotXExpr', tr.rotXExpr],
      ['rotYExpr', tr.rotYExpr],
      ['rotZExpr', tr.rotZExpr],
      ['scaleExpr', tr.scaleExpr],
      ['repeatCountExpr', tr.repeatCountExpr],
      ['stepPosXExpr', tr.stepPosXExpr],
      ['stepPosYExpr', tr.stepPosYExpr],
      ['stepPosZExpr', tr.stepPosZExpr],
      ['stepRotYExpr', tr.stepRotYExpr],
      ['stepScaleExpr', tr.stepScaleExpr]
    ];
    for (const [label, raw] of trExprs) {
      const errMsg = validateGraphicsNumericExpr(raw);
      if (errMsg) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX002',
          nodeId: tr.id,
          message: `Transform3D '${tr.name}' has invalid expression in ${label} ('${String(raw).trim()}'): ${errMsg}`
        });
        invalidNodeIds.add(tr.id);
      }
    }
  });

  cameras3d.forEach((cam) => {
    const camExprs: Array<[string, string | undefined]> = [
      ['fovExpr', cam.fovExpr],
      ['eyeXExpr', cam.eyeXExpr],
      ['eyeYExpr', cam.eyeYExpr],
      ['eyeZExpr', cam.eyeZExpr],
      ['targetXExpr', cam.targetXExpr],
      ['targetYExpr', cam.targetYExpr],
      ['targetZExpr', cam.targetZExpr]
    ];
    for (const [label, raw] of camExprs) {
      const errMsg = validateGraphicsNumericExpr(raw);
      if (errMsg) {
        diagnostics.push({
          severity: 'error',
          code: 'GFX002',
          nodeId: cam.id,
          message: `Camera3D '${cam.name}' has invalid expression in ${label} ('${String(raw).trim()}'): ${errMsg}`
        });
        invalidNodeIds.add(cam.id);
      }
    }
    if ((cam.near ?? 0.1) <= 0 || (cam.far ?? 100) <= (cam.near ?? 0.1)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX003',
        nodeId: cam.id,
        message: `Camera3D '${cam.name}' requires 0 < near (${cam.near}) < far (${cam.far})`
      });
      invalidNodeIds.add(cam.id);
    }
  });

  materials3d.forEach((mat) => {
    if (mat.colorHex && !isValidHexColor(mat.colorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: mat.id,
        message: `Material3D '${mat.name}' has invalid primary hex color '${mat.colorHex}'`
      });
      invalidNodeIds.add(mat.id);
    }
    if (mat.secondaryColorHex && !isValidHexColor(mat.secondaryColorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: mat.id,
        message: `Material3D '${mat.name}' has invalid secondary hex color '${mat.secondaryColorHex}'`
      });
      invalidNodeIds.add(mat.id);
    }
    if ((mat.metallic ?? 0) < 0 || (mat.metallic ?? 0) > 1 || (mat.roughness ?? 0.3) < 0 || (mat.roughness ?? 0.3) > 1) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX003',
        nodeId: mat.id,
        message: `Material3D '${mat.name}' metallic & roughness must be in [0, 1]`
      });
      invalidNodeIds.add(mat.id);
    }
  });

  lights3d.forEach((l) => {
    if (l.colorHex && !isValidHexColor(l.colorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'GFX001',
        nodeId: l.id,
        message: `Light3D '${l.name}' has invalid hex color '${l.colorHex}'`
      });
      invalidNodeIds.add(l.id);
    }
  });

  // 6h. Rich Text Document Primitives, Atomic Nodes & Reusable Sub-Programs Verification (DOC001–DOC003)
  const effRich = collectEffectiveRichDocNodes(graph);
  const allScopeEdges = [...graph.edges];
  const collectSubEdges = (nodes: readonly GraphNode[], depth: number) => {
    if (depth > 6) return;
    for (const n of nodes) {
      if (
        (n.kind === 'rich_document' ||
          n.kind === 'doc_section' ||
          n.kind === 'doc_paragraph' ||
          n.kind === 'doc_table' ||
          n.kind === 'doc_callout' ||
          n.kind === 'doc_list_item' ||
          n.kind === 'doc_fragment' ||
          n.kind === 'subprogram') &&
        n.subGraph
      ) {
        if (n.subGraph.edges?.length) allScopeEdges.push(...n.subGraph.edges);
        if (n.subGraph.nodes?.length) collectSubEdges(n.subGraph.nodes, depth + 1);
      }
    }
  };
  collectSubEdges(graph.nodes, 0);

  const checkDocExpressions = (nodeId: string, nodeName: string, raw: string | undefined) => {
    if (!raw) return;
    const re = /\{([^{}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null) {
      const expr = m[1].trim();
      if (!expr) continue;
      try {
        ExprEngine.parse(expr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'DOC003',
          nodeId,
          message: `Rich document node '${nodeName}' has invalid expression '{${expr}}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(nodeId);
      }
    }
  };

  const checkStandaloneDocExpr = (nodeId: string, nodeName: string, fieldLabel: string, raw: string | undefined) => {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return;
    try {
      ExprEngine.parse(trimmed);
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC003',
        nodeId,
        message: `Rich document node '${nodeName}' has invalid ${fieldLabel} '${trimmed}': ${err instanceof Error ? err.message : String(err)}`
      });
      invalidNodeIds.add(nodeId);
    }
  };

  effRich.documents.forEach((doc) => {
    if (!String(doc.title || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC001',
        nodeId: doc.id,
        message: `RichDocument '${doc.name}' must have a non-empty title`
      });
      invalidNodeIds.add(doc.id);
    }
    checkDocExpressions(doc.id, doc.name, doc.title);
    checkDocExpressions(doc.id, doc.name, doc.subtitle);
    checkDocExpressions(doc.id, doc.name, doc.author);
    checkDocExpressions(doc.id, doc.name, doc.markdownSource);
    const hasWiredBlocks = allScopeEdges.some((e) => e.toNode === doc.id && e.toPort === 'blocks');
    const hasSubNodes = Boolean(doc.subGraph?.nodes?.length);
    if (!hasWiredBlocks && !hasSubNodes && !doc.markdownSource?.trim() && !(doc.blocks && doc.blocks.length)) {
      diagnostics.push({
        severity: 'warning',
        code: 'DOC001',
        nodeId: doc.id,
        message: `RichDocument '${doc.name}' has no inline blocks, markdownSource, subGraph, or wired DocBlock primitives`
      });
    }
  });

  effRich.sections.forEach((sec) => {
    if ((sec.headingLevel ?? 2) < 1 || (sec.headingLevel ?? 2) > 6) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: sec.id,
        message: `DocSection '${sec.name}' headingLevel (${sec.headingLevel}) must be between 1 and 6`
      });
      invalidNodeIds.add(sec.id);
    }
    if (sec.columns !== undefined && (sec.columns < 1 || sec.columns > 3)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: sec.id,
        message: `DocSection '${sec.name}' columns (${sec.columns}) must be 1, 2, or 3`
      });
      invalidNodeIds.add(sec.id);
    }
    checkDocExpressions(sec.id, sec.name, sec.heading);
    checkDocExpressions(sec.id, sec.name, sec.bodyMarkdown);
  });

  effRich.paragraphs.forEach((dp) => {
    if (dp.colorHex && !isValidHexColor(dp.colorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: dp.id,
        message: `DocParagraph '${dp.name}' has invalid colorHex '${dp.colorHex}'`
      });
      invalidNodeIds.add(dp.id);
    }
    if (dp.highlightHex && !isValidHexColor(dp.highlightHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: dp.id,
        message: `DocParagraph '${dp.name}' has invalid highlightHex '${dp.highlightHex}'`
      });
      invalidNodeIds.add(dp.id);
    }
    if (dp.linkHref && !isSafeDocUrl(dp.linkHref)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC003',
        nodeId: dp.id,
        message: `DocParagraph '${dp.name}' linkHref '${dp.linkHref}' uses an unsafe URL scheme`
      });
      invalidNodeIds.add(dp.id);
    }
    checkDocExpressions(dp.id, dp.name, dp.text);
  });

  effRich.tables.forEach((dt) => {
    const hasRowsEdge = allScopeEdges.some((e) => e.toNode === dt.id && (e.toPort === 'rows' || e.toPort === 'rowNodes'));
    const hasSubRows = Boolean(dt.subGraph?.nodes?.some((n) => n.kind === 'doc_table_row'));
    if (!hasRowsEdge && !hasSubRows && (!dt.headers || dt.headers.length === 0)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: dt.id,
        message: `DocTable '${dt.name}' must define at least one header column, wire DocTableRow nodes, or bind a List to 'rows'`
      });
      invalidNodeIds.add(dt.id);
    }
    checkDocExpressions(dt.id, dt.name, dt.caption);
  });

  effRich.callouts.forEach((dc) => {
    if (dc.accentHex && !isValidHexColor(dc.accentHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: dc.id,
        message: `DocCallout '${dc.name}' has invalid accentHex '${dc.accentHex}'`
      });
      invalidNodeIds.add(dc.id);
    }
    if (dc.imageSrc && !isSafeDocUrl(dc.imageSrc)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC003',
        nodeId: dc.id,
        message: `DocCallout '${dc.name}' imageSrc '${dc.imageSrc}' uses an unsafe URL scheme`
      });
      invalidNodeIds.add(dc.id);
    }
    checkDocExpressions(dc.id, dc.name, dc.title);
    checkDocExpressions(dc.id, dc.name, dc.body);
  });

  effRich.inlines.forEach((di) => {
    if (di.colorHex && !isValidHexColor(di.colorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: di.id,
        message: `DocInline '${di.name}' has invalid colorHex '${di.colorHex}'`
      });
      invalidNodeIds.add(di.id);
    }
    if (di.highlightHex && !isValidHexColor(di.highlightHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: di.id,
        message: `DocInline '${di.name}' has invalid highlightHex '${di.highlightHex}'`
      });
      invalidNodeIds.add(di.id);
    }
    if (di.href && !isSafeDocUrl(di.href)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC003',
        nodeId: di.id,
        message: `DocInline '${di.name}' href '${di.href}' uses an unsafe URL scheme`
      });
      invalidNodeIds.add(di.id);
    }
    checkStandaloneDocExpr(di.id, di.name, 'expr', di.expr);
    checkDocExpressions(di.id, di.name, di.text);
  });

  effRich.listItems.forEach((li) => {
    checkStandaloneDocExpr(li.id, li.name, 'checkedExpr', li.checkedExpr);
    checkDocExpressions(li.id, li.name, li.text);
  });

  effRich.tableRows.forEach((tr) => {
    if (!tr.cells || tr.cells.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: tr.id,
        message: `DocTableRow '${tr.name}' must define at least one cell`
      });
      invalidNodeIds.add(tr.id);
    }
    if (tr.highlightHex && !isValidHexColor(tr.highlightHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: tr.id,
        message: `DocTableRow '${tr.name}' has invalid highlightHex '${tr.highlightHex}'`
      });
      invalidNodeIds.add(tr.id);
    }
    (tr.cells || []).forEach((cell) => checkDocExpressions(tr.id, tr.name, cell));
  });

  effRich.fragments.forEach((df) => {
    if (df.columns !== undefined && (df.columns < 1 || df.columns > 3)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: df.id,
        message: `DocFragment '${df.name}' columns (${df.columns}) must be 1, 2, or 3`
      });
      invalidNodeIds.add(df.id);
    }
    checkStandaloneDocExpr(df.id, df.name, 'conditionExpr', df.conditionExpr);
    const hasSub = Boolean(df.subGraph?.nodes?.length);
    const hasChildren = allScopeEdges.some((e) => e.toNode === df.id && e.toPort === 'children');
    if (!hasSub && !hasChildren) {
      diagnostics.push({
        severity: 'warning',
        code: 'DOC001',
        nodeId: df.id,
        message: `DocFragment '${df.name}' has no sub-program nodes or wired child blocks`
      });
    }
  });

  effRich.styles.forEach((ds) => {
    if (ds.accentHex && !isValidHexColor(ds.accentHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: ds.id,
        message: `DocStyle '${ds.name}' has invalid accentHex '${ds.accentHex}'`
      });
      invalidNodeIds.add(ds.id);
    }
    if (ds.baseFontSizePx < 8 || ds.baseFontSizePx > 72) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: ds.id,
        message: `DocStyle '${ds.name}' baseFontSizePx (${ds.baseFontSizePx}) must be between 8 and 72`
      });
      invalidNodeIds.add(ds.id);
    }
    if (ds.lineHeight < 0.8 || ds.lineHeight > 3.5) {
      diagnostics.push({
        severity: 'error',
        code: 'DOC002',
        nodeId: ds.id,
        message: `DocStyle '${ds.name}' lineHeight (${ds.lineHeight}) must be between 0.8 and 3.5`
      });
      invalidNodeIds.add(ds.id);
    }
    checkDocExpressions(ds.id, ds.name, ds.headerText);
    checkDocExpressions(ds.id, ds.name, ds.footerText);
  });

  // 6i. Audio & Video Media Stack Verification (MED001–MED003)
  const checkMediaExpr = (nodeId: string, nodeName: string, label: string, raw: string | undefined) => {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed || /^-?\d+(\.\d+)?$/.test(trimmed)) return;
    try {
      ExprEngine.parse(trimmed);
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        code: 'MED002',
        nodeId,
        message: `Media node '${nodeName}' has invalid expression in ${label} ('${trimmed}'): ${err instanceof Error ? err.message : String(err)}`
      });
      invalidNodeIds.add(nodeId);
    }
  };

  audioClips.forEach((ac) => {
    if ((ac.sampleRate ?? 0) < 8000 || (ac.sampleRate ?? 0) > 192000) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: ac.id,
        message: `AudioClip '${ac.name}' sampleRate (${ac.sampleRate}Hz) must be within 8000..192000Hz`
      });
      invalidNodeIds.add(ac.id);
    }
    if ((ac.durationSec ?? 0) <= 0 || (ac.durationSec ?? 0) > 3600) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: ac.id,
        message: `AudioClip '${ac.name}' durationSec (${ac.durationSec}s) must be within (0..3600]s`
      });
      invalidNodeIds.add(ac.id);
    }
    if (ac.trimStartSec !== undefined && ac.trimEndSec !== undefined && ac.trimEndSec <= ac.trimStartSec) {
      diagnostics.push({
        severity: 'error',
        code: 'MED002',
        nodeId: ac.id,
        message: `AudioClip '${ac.name}' trimEndSec (${ac.trimEndSec}) must be greater than trimStartSec (${ac.trimStartSec})`
      });
      invalidNodeIds.add(ac.id);
    }
    checkMediaExpr(ac.id, ac.name, 'freqHzExpr', ac.freqHzExpr);
    if (ac.mediaUrl && !isSafeDocUrl(ac.mediaUrl)) {
      diagnostics.push({
        severity: 'error',
        code: 'MED003',
        nodeId: ac.id,
        message: `AudioClip '${ac.name}' mediaUrl '${ac.mediaUrl}' uses an unsafe URL scheme`
      });
      invalidNodeIds.add(ac.id);
    }
  });

  audioDsps.forEach((ad) => {
    checkMediaExpr(ad.id, ad.name, 'param1Expr', ad.param1Expr);
    checkMediaExpr(ad.id, ad.name, 'param2Expr', ad.param2Expr);
    checkMediaExpr(ad.id, ad.name, 'mixExpr', ad.mixExpr);
  });

  audioEditors.forEach((ae) => {
    if ((ae.sampleRate ?? 0) < 8000 || (ae.sampleRate ?? 0) > 192000) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: ae.id,
        message: `AudioEditor '${ae.name}' sampleRate (${ae.sampleRate}Hz) must be within 8000..192000Hz`
      });
      invalidNodeIds.add(ae.id);
    }
  });

  videoClips.forEach((vc) => {
    if ((vc.widthPx ?? 0) < 64 || (vc.heightPx ?? 0) < 64 || (vc.widthPx ?? 0) > 3840 || (vc.heightPx ?? 0) > 2160) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: vc.id,
        message: `VideoClip '${vc.name}' dimensions (${vc.widthPx}×${vc.heightPx}) must be within 64×64..3840×2160`
      });
      invalidNodeIds.add(vc.id);
    }
    if ((vc.fps ?? 0) < 1 || (vc.fps ?? 0) > 120) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: vc.id,
        message: `VideoClip '${vc.name}' fps (${vc.fps}) must be within 1..120`
      });
      invalidNodeIds.add(vc.id);
    }
    if ((vc.frameCount ?? 0) < 1) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: vc.id,
        message: `VideoClip '${vc.name}' frameCount (${vc.frameCount}) must be >= 1`
      });
      invalidNodeIds.add(vc.id);
    }
    if ((vc.outFrame ?? 0) < (vc.inFrame ?? 0)) {
      diagnostics.push({
        severity: 'error',
        code: 'MED002',
        nodeId: vc.id,
        message: `VideoClip '${vc.name}' outFrame (${vc.outFrame}) must be >= inFrame (${vc.inFrame})`
      });
      invalidNodeIds.add(vc.id);
    }
    if (vc.mediaUrl && !isSafeDocUrl(vc.mediaUrl)) {
      diagnostics.push({
        severity: 'error',
        code: 'MED003',
        nodeId: vc.id,
        message: `VideoClip '${vc.name}' mediaUrl '${vc.mediaUrl}' uses an unsafe URL scheme`
      });
      invalidNodeIds.add(vc.id);
    }
  });

  videoDsps.forEach((vd) => {
    checkMediaExpr(vd.id, vd.name, 'amountExpr', vd.amountExpr);
    checkMediaExpr(vd.id, vd.name, 'param2Expr', vd.param2Expr);
    if (vd.keyHex && !isValidHexColor(vd.keyHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'MED002',
        nodeId: vd.id,
        message: `VideoDsp '${vd.name}' has invalid chroma keyHex '${vd.keyHex}'`
      });
      invalidNodeIds.add(vd.id);
    }
  });

  videoEditors.forEach((ve) => {
    if ((ve.widthPx ?? 0) < 64 || (ve.heightPx ?? 0) < 64 || (ve.widthPx ?? 0) > 3840 || (ve.heightPx ?? 0) > 2160) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: ve.id,
        message: `VideoEditor '${ve.name}' dimensions (${ve.widthPx}×${ve.heightPx}) must be within 64×64..3840×2160`
      });
      invalidNodeIds.add(ve.id);
    }
    if ((ve.fps ?? 0) < 1 || (ve.fps ?? 0) > 120) {
      diagnostics.push({
        severity: 'error',
        code: 'MED001',
        nodeId: ve.id,
        message: `VideoEditor '${ve.name}' fps (${ve.fps}) must be within 1..120`
      });
      invalidNodeIds.add(ve.id);
    }
  });

  // MED003: Detect DSP feedback cycles on AudioDsp / VideoDsp chains
  const dspNodeIds = new Set([...audioDsps.map((d) => d.id), ...videoDsps.map((d) => d.id)]);
  if (dspNodeIds.size > 0) {
    const adj = new Map<string, string[]>();
    for (const e of graph.edges) {
      if (dspNodeIds.has(e.fromNode) && dspNodeIds.has(e.toNode)) {
        const list = adj.get(e.fromNode) ?? [];
        list.push(e.toNode);
        adj.set(e.fromNode, list);
      }
    }
    const visiting = new Set<string>();
    const visitedDsp = new Set<string>();
    const hasCycle = (id: string): boolean => {
      if (visiting.has(id)) return true;
      if (visitedDsp.has(id)) return false;
      visiting.add(id);
      for (const nxt of adj.get(id) ?? []) {
        if (hasCycle(nxt)) return true;
      }
      visiting.delete(id);
      visitedDsp.add(id);
      return false;
    };
    for (const id of dspNodeIds) {
      if (hasCycle(id)) {
        const n = getNodeById(graph.nodes, id);
        diagnostics.push({
          severity: 'error',
          code: 'MED003',
          nodeId: id,
          message: `DSP feedback cycle detected involving '${n?.name || id}'`
        });
        invalidNodeIds.add(id);
      }
    }
  }

  // 6g. Office-Compatible Composable Ribbon Verification (RIB001-RIB003)
  const ribbons = getNodesByKind(graph.nodes, 'ribbon');
  const ribbonTabs = getNodesByKind(graph.nodes, 'ribbon_tab');
  const ribbonGroups = getNodesByKind(graph.nodes, 'ribbon_group');
  const ribbonButtons = getNodesByKind(graph.nodes, 'ribbon_button');
  const ribbonGalleries = getNodesByKind(graph.nodes, 'ribbon_gallery');

  const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
  ribbons.forEach((rb) => {
    if (!HEX_COLOR_RE.test(rb.accentHex || '')) {
      diagnostics.push({
        severity: 'error',
        code: 'RIB001',
        nodeId: rb.id,
        message: `Ribbon '${rb.name}' accentHex '${rb.accentHex}' must be a valid hex color (#RRGGBB)`
      });
      invalidNodeIds.add(rb.id);
    }
    const wiredTabs = graph.edges
      .filter((e) => e.toNode === rb.id && e.toPort === 'tabs')
      .map((e) => getNodeById(graph.nodes, e.fromNode))
      .filter((n): n is NonNullable<typeof n> => Boolean(n && n.kind === 'ribbon_tab'));
    if (wiredTabs.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'RIB001',
        nodeId: rb.id,
        message: `Ribbon '${rb.name}' must connect at least one RibbonTab to its 'tabs' input port`
      });
      invalidNodeIds.add(rb.id);
    }
    const tabIds = new Set<string>();
    const tabKeyTips = new Set<string>();
    for (const t of wiredTabs) {
      if (t.kind !== 'ribbon_tab') continue;
      const tid = (t.tabId || '').trim();
      if (!tid || tabIds.has(tid)) {
        diagnostics.push({
          severity: 'error',
          code: 'RIB001',
          nodeId: t.id,
          message: `RibbonTab '${t.name}' has missing or duplicate tabId '${tid}' in Ribbon '${rb.name}'`
        });
        invalidNodeIds.add(t.id);
      } else {
        tabIds.add(tid);
      }
      const kt = (t.keyTip || '').trim().toUpperCase();
      if (kt) {
        if (tabKeyTips.has(kt)) {
          diagnostics.push({
            severity: 'warning',
            code: 'RIB002',
            nodeId: t.id,
            message: `Duplicate KeyTip '${kt}' on RibbonTab '${t.name}' in Ribbon '${rb.name}'`
          });
        } else {
          tabKeyTips.add(kt);
        }
      }
    }
  });

  ribbonTabs.forEach((rt) => {
    if (!rt.label || !rt.label.trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'RIB002',
        nodeId: rt.id,
        message: `RibbonTab '${rt.name}' must have a non-empty label`
      });
      invalidNodeIds.add(rt.id);
    }
    if (rt.contextualGroup && rt.contextualColorHex && !HEX_COLOR_RE.test(rt.contextualColorHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'RIB002',
        nodeId: rt.id,
        message: `RibbonTab '${rt.name}' contextualColorHex '${rt.contextualColorHex}' must be a valid hex color`
      });
      invalidNodeIds.add(rt.id);
    }
    if (rt.visibleWhenExpr && rt.visibleWhenExpr.trim()) {
      try {
        ExprEngine.parse(rt.visibleWhenExpr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'RIB003',
          nodeId: rt.id,
          message: `RibbonTab '${rt.name}' invalid visibleWhenExpr '${rt.visibleWhenExpr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(rt.id);
      }
    }
  });

  ribbonButtons.forEach((btn) => {
    if (btn.buttonKind !== 'separator' && (!btn.label || !btn.label.trim())) {
      diagnostics.push({
        severity: 'error',
        code: 'RIB002',
        nodeId: btn.id,
        message: `RibbonButton '${btn.name}' must have a non-empty accessible label`
      });
      invalidNodeIds.add(btn.id);
    }
    for (const [field, expr] of [
      ['checkedExpr', btn.checkedExpr],
      ['disabledExpr', btn.disabledExpr],
      ['valueExpr', btn.valueExpr]
    ] as const) {
      if (expr && expr.trim()) {
        try {
          ExprEngine.parse(expr);
        } catch (err) {
          diagnostics.push({
            severity: 'error',
            code: 'RIB003',
            nodeId: btn.id,
            message: `RibbonButton '${btn.name}' invalid ${field} '${expr}': ${err instanceof Error ? err.message : String(err)}`
          });
          invalidNodeIds.add(btn.id);
        }
      }
    }
  });

  ribbonGalleries.forEach((gal) => {
    if ((gal.columns ?? 0) < 1 || !Array.isArray(gal.items) || gal.items.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'RIB002',
        nodeId: gal.id,
        message: `RibbonGallery '${gal.name}' must have columns >= 1 and at least one gallery item`
      });
      invalidNodeIds.add(gal.id);
    }
    if (gal.selectedExpr && gal.selectedExpr.trim()) {
      try {
        ExprEngine.parse(gal.selectedExpr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'RIB003',
          nodeId: gal.id,
          message: `RibbonGallery '${gal.name}' invalid selectedExpr '${gal.selectedExpr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(gal.id);
      }
    }
  });

  // 6l. Data-Driven Reporting, Provable Forms & Full Office OpenXML / PDF Suite Verification (RPT001-003, FRM001-003, OFF001-003)
  const effOfficeSuite = collectEffectiveOfficeReportFormNodes(graph);
  const checkSuiteExpr = (code: string, nodeId: string, nodeName: string, field: string, raw: string | undefined) => {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return;
    try {
      ExprEngine.parse(trimmed);
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        code,
        nodeId,
        message: `${nodeName}.${field} has invalid expression '${trimmed}': ${err instanceof Error ? err.message : String(err)}`
      });
      invalidNodeIds.add(nodeId);
    }
  };
  const checkSuiteTemplates = (code: string, nodeId: string, nodeName: string, raw: string | undefined) => {
    if (!raw) return;
    const re = /\{([^{}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null) {
      checkSuiteExpr(code, nodeId, nodeName, 'template', m[1]);
    }
  };

  effOfficeSuite.reports.forEach((r) => {
    if (!String(r.title || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'RPT001', nodeId: r.id, message: `ReportDocument '${r.name}' must have a non-empty title` });
      invalidNodeIds.add(r.id);
    }
    if (r.themeHex && !isValidHexColor(r.themeHex)) {
      diagnostics.push({ severity: 'error', code: 'RPT002', nodeId: r.id, message: `ReportDocument '${r.name}' has invalid themeHex '${r.themeHex}'` });
      invalidNodeIds.add(r.id);
    }
    checkSuiteTemplates('RPT003', r.id, r.name, r.title);
    checkSuiteTemplates('RPT003', r.id, r.name, r.subtitle);
  });

  effOfficeSuite.reportBands.forEach((b) => {
    if (b.columns !== undefined && (b.columns < 1 || b.columns > 3)) {
      diagnostics.push({ severity: 'error', code: 'RPT002', nodeId: b.id, message: `ReportBand '${b.name}' columns (${b.columns}) must be 1..3` });
      invalidNodeIds.add(b.id);
    }
    if (b.accentHex && !isValidHexColor(b.accentHex)) {
      diagnostics.push({ severity: 'error', code: 'RPT002', nodeId: b.id, message: `ReportBand '${b.name}' has invalid accentHex '${b.accentHex}'` });
      invalidNodeIds.add(b.id);
    }
    checkSuiteExpr('RPT003', b.id, b.name, 'filterExpr', b.filterExpr);
  });

  effOfficeSuite.reportFields.forEach((f) => {
    if (f.accentHex && !isValidHexColor(f.accentHex)) {
      diagnostics.push({ severity: 'error', code: 'RPT002', nodeId: f.id, message: `ReportField '${f.name}' has invalid accentHex '${f.accentHex}'` });
      invalidNodeIds.add(f.id);
    }
    checkSuiteExpr('RPT003', f.id, f.name, 'expr', f.expr);
    checkSuiteExpr('RPT003', f.id, f.name, 'conditionExpr', f.conditionExpr);
  });

  effOfficeSuite.reportCharts.forEach((c) => {
    if (!String(c.labelField || '').trim() || !String(c.valueField || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'RPT002', nodeId: c.id, message: `ReportChart '${c.name}' must define both labelField and valueField` });
      invalidNodeIds.add(c.id);
    }
    if (c.paletteHex) {
      for (const hex of c.paletteHex.split(',').map((s) => s.trim()).filter(Boolean)) {
        if (!isValidHexColor(hex)) {
          diagnostics.push({ severity: 'error', code: 'RPT002', nodeId: c.id, message: `ReportChart '${c.name}' has invalid palette color '${hex}'` });
          invalidNodeIds.add(c.id);
        }
      }
    }
    checkSuiteExpr('RPT003', c.id, c.name, 'seriesExpr', c.seriesExpr);
  });

  effOfficeSuite.forms.forEach((fm) => {
    if (!String(fm.title || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'FRM001', nodeId: fm.id, message: `FormBuilder '${fm.name}' must have a non-empty title` });
      invalidNodeIds.add(fm.id);
    }
    checkSuiteExpr('FRM003', fm.id, fm.name, 'submitActionExpr', fm.submitActionExpr);
  });

  effOfficeSuite.formSections.forEach((fs) => {
    if (fs.columns !== undefined && (fs.columns < 1 || fs.columns > 3)) {
      diagnostics.push({ severity: 'error', code: 'FRM002', nodeId: fs.id, message: `FormSection '${fs.name}' columns (${fs.columns}) must be 1..3` });
      invalidNodeIds.add(fs.id);
    }
    checkSuiteExpr('FRM003', fs.id, fs.name, 'visibleExpr', fs.visibleExpr);
    checkSuiteExpr('FRM003', fs.id, fs.name, 'validationExpr', fs.validationExpr);
  });

  const seenFormKeys = new Map<string, string>();
  effOfficeSuite.formFields.forEach((ff) => {
    const key = String(ff.fieldKey || '').trim();
    if (!key) {
      diagnostics.push({ severity: 'error', code: 'FRM001', nodeId: ff.id, message: `FormField '${ff.name}' must define a non-empty fieldKey` });
      invalidNodeIds.add(ff.id);
    } else if (seenFormKeys.has(key)) {
      diagnostics.push({ severity: 'error', code: 'FRM001', nodeId: ff.id, message: `Duplicate FormField key '${key}' (already defined on '${seenFormKeys.get(key)}')` });
      invalidNodeIds.add(ff.id);
    } else {
      seenFormKeys.set(key, ff.name);
    }
    if (ff.min !== undefined && ff.max !== undefined && ff.min > ff.max) {
      diagnostics.push({ severity: 'error', code: 'FRM002', nodeId: ff.id, message: `FormField '${ff.name}' min (${ff.min}) exceeds max (${ff.max})` });
      invalidNodeIds.add(ff.id);
    }
    if (ff.minLength !== undefined && ff.maxLength !== undefined && ff.minLength > ff.maxLength) {
      diagnostics.push({ severity: 'error', code: 'FRM002', nodeId: ff.id, message: `FormField '${ff.name}' minLength (${ff.minLength}) exceeds maxLength (${ff.maxLength})` });
      invalidNodeIds.add(ff.id);
    }
    if ((ff.fieldType === 'select' || ff.fieldType === 'radio' || ff.fieldType === 'multiselect') && (!ff.options || ff.options.length === 0)) {
      diagnostics.push({ severity: 'error', code: 'FRM002', nodeId: ff.id, message: `FormField '${ff.name}' (${ff.fieldType}) must provide at least one option` });
      invalidNodeIds.add(ff.id);
    }
    if (ff.pattern) {
      try {
        new RegExp(ff.pattern);
      } catch {
        diagnostics.push({ severity: 'error', code: 'FRM002', nodeId: ff.id, message: `FormField '${ff.name}' has invalid RegExp pattern '${ff.pattern}'` });
        invalidNodeIds.add(ff.id);
      }
    }
    checkSuiteExpr('FRM003', ff.id, ff.name, 'visibleExpr', ff.visibleExpr);
    checkSuiteExpr('FRM003', ff.id, ff.name, 'enabledExpr', ff.enabledExpr);
    checkSuiteExpr('FRM003', ff.id, ff.name, 'validationExpr', ff.validationExpr);
    checkSuiteExpr('FRM003', ff.id, ff.name, 'computedExpr', ff.computedExpr);
  });

  effOfficeSuite.officeDocs.forEach((od) => {
    if (!String(od.title || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'OFF001', nodeId: od.id, message: `OfficeDocument '${od.name}' must have a non-empty title` });
      invalidNodeIds.add(od.id);
    }
    if (od.themeHex && !isValidHexColor(od.themeHex)) {
      diagnostics.push({ severity: 'error', code: 'OFF002', nodeId: od.id, message: `OfficeDocument '${od.name}' has invalid themeHex '${od.themeHex}'` });
      invalidNodeIds.add(od.id);
    }
    checkSuiteTemplates('OFF003', od.id, od.name, od.title);
    checkSuiteTemplates('OFF003', od.id, od.name, od.subject);
  });

  const seenSheetNames = new Set<string>();
  effOfficeSuite.officeSheets.forEach((sh) => {
    const sname = String(sh.sheetName || '').trim();
    if (!sname || sname.length > 31 || /[\\/*?:[\]]/.test(sname)) {
      diagnostics.push({
        severity: 'error',
        code: 'OFF001',
        nodeId: sh.id,
        message: `OfficeSheet '${sh.name}' sheetName '${sname}' must be 1–31 chars without \\ / * ? : [ ] (Excel OpenXML spec)`
      });
      invalidNodeIds.add(sh.id);
    } else if (seenSheetNames.has(sname.toLowerCase())) {
      diagnostics.push({ severity: 'error', code: 'OFF001', nodeId: sh.id, message: `Duplicate Excel sheetName '${sname}'` });
      invalidNodeIds.add(sh.id);
    } else {
      seenSheetNames.add(sname.toLowerCase());
    }
    (sh.formulaRows || []).forEach((fr) => {
      fr.formulas.forEach((cell) => {
        const t = cell.trim();
        if (t.startsWith('=')) {
          let depth = 0;
          for (const ch of t) {
            if (ch === '(') depth++;
            else if (ch === ')') depth--;
            if (depth < 0) break;
          }
          if (depth !== 0) {
            diagnostics.push({ severity: 'error', code: 'OFF002', nodeId: sh.id, message: `OfficeSheet '${sh.name}' has unbalanced Excel formula '${t}'` });
            invalidNodeIds.add(sh.id);
          }
        }
      });
    });
  });

  effOfficeSuite.officeSlides.forEach((sl) => {
    if (sl.bgHex && !isValidHexColor(sl.bgHex)) {
      diagnostics.push({ severity: 'error', code: 'OFF002', nodeId: sl.id, message: `OfficeSlide '${sl.name}' has invalid bgHex '${sl.bgHex}'` });
      invalidNodeIds.add(sl.id);
    }
    if (sl.accentHex && !isValidHexColor(sl.accentHex)) {
      diagnostics.push({ severity: 'error', code: 'OFF002', nodeId: sl.id, message: `OfficeSlide '${sl.name}' has invalid accentHex '${sl.accentHex}'` });
      invalidNodeIds.add(sl.id);
    }
    checkSuiteTemplates('OFF003', sl.id, sl.name, sl.title);
    checkSuiteTemplates('OFF003', sl.id, sl.name, sl.subtitle);
  });

  effOfficeSuite.officeSections.forEach((os) => {
    if ((os.headingLevel ?? 1) < 1 || (os.headingLevel ?? 1) > 6) {
      diagnostics.push({ severity: 'error', code: 'OFF002', nodeId: os.id, message: `OfficeSection '${os.name}' headingLevel (${os.headingLevel}) must be 1..6` });
      invalidNodeIds.add(os.id);
    }
    if (os.columns !== undefined && (os.columns < 1 || os.columns > 3)) {
      diagnostics.push({ severity: 'error', code: 'OFF002', nodeId: os.id, message: `OfficeSection '${os.name}' columns (${os.columns}) must be 1..3` });
      invalidNodeIds.add(os.id);
    }
    checkSuiteExpr('OFF003', os.id, os.name, 'conditionExpr', os.conditionExpr);
    checkSuiteTemplates('OFF003', os.id, os.name, os.heading);
    checkSuiteTemplates('OFF003', os.id, os.name, os.bodyMarkdown);
  });

  // 6m. Atomic Math, Physics Engine & Cross-Domain Atomic Primitives Verification (PHY001-003, ATM001-003)
  const effAtoms = collectEffectivePhysicsAndAtoms(graph);

  effAtoms.mathConsts.forEach((mc) => {
    if (!Number.isFinite(mc.valueX)) {
      diagnostics.push({ severity: 'error', code: 'PHY001', nodeId: mc.id, message: `MathConst '${mc.name}' valueX must be a finite number` });
      invalidNodeIds.add(mc.id);
    }
  });

  effAtoms.mathOps.forEach((mo) => {
    if (mo.op === 'div' && mo.bExpr?.trim() === '0') {
      diagnostics.push({ severity: 'error', code: 'PHY001', nodeId: mo.id, message: `MathOp '${mo.name}' divides by literal zero` });
      invalidNodeIds.add(mo.id);
    }
    checkSuiteExpr('PHY003', mo.id, mo.name, 'aExpr', mo.aExpr);
    checkSuiteExpr('PHY003', mo.id, mo.name, 'bExpr', mo.bExpr);
    checkSuiteExpr('PHY003', mo.id, mo.name, 'cExpr', mo.cExpr);
  });

  effAtoms.physicsForces.forEach((pf) => {
    if (pf.accentHex && !isValidHexColor(pf.accentHex)) {
      diagnostics.push({ severity: 'error', code: 'PHY002', nodeId: pf.id, message: `PhysicsForce '${pf.name}' has invalid accentHex '${pf.accentHex}'` });
      invalidNodeIds.add(pf.id);
    }
    checkSuiteExpr('PHY003', pf.id, pf.name, 'fxExpr', pf.fxExpr);
    checkSuiteExpr('PHY003', pf.id, pf.name, 'fyExpr', pf.fyExpr);
    checkSuiteExpr('PHY003', pf.id, pf.name, 'enabledExpr', pf.enabledExpr);
  });

  effAtoms.physicsBodies.forEach((pb) => {
    if (!pb.isStatic && (!Number.isFinite(pb.mass) || pb.mass <= 0)) {
      diagnostics.push({ severity: 'error', code: 'PHY001', nodeId: pb.id, message: `PhysicsBody '${pb.name}' dynamic mass (${pb.mass}) must be > 0` });
      invalidNodeIds.add(pb.id);
    }
    if (pb.restitution < 0 || pb.restitution > 1) {
      diagnostics.push({ severity: 'error', code: 'PHY002', nodeId: pb.id, message: `PhysicsBody '${pb.name}' restitution (${pb.restitution}) must be in [0, 1]` });
      invalidNodeIds.add(pb.id);
    }
    if (pb.fillHex && !isValidHexColor(pb.fillHex)) {
      diagnostics.push({ severity: 'error', code: 'PHY002', nodeId: pb.id, message: `PhysicsBody '${pb.name}' has invalid fillHex '${pb.fillHex}'` });
      invalidNodeIds.add(pb.id);
    }
    checkSuiteExpr('PHY003', pb.id, pb.name, 'initXExpr', pb.initXExpr);
    checkSuiteExpr('PHY003', pb.id, pb.name, 'initYExpr', pb.initYExpr);
    checkSuiteExpr('PHY003', pb.id, pb.name, 'initVxExpr', pb.initVxExpr);
    checkSuiteExpr('PHY003', pb.id, pb.name, 'initVyExpr', pb.initVyExpr);
  });

  effAtoms.physicsWorlds.forEach((pw) => {
    if ((pw.widthPx ?? 0) < 160 || (pw.heightPx ?? 0) < 120) {
      diagnostics.push({ severity: 'error', code: 'PHY002', nodeId: pw.id, message: `PhysicsWorld '${pw.name}' dimensions must be at least 160x120px` });
      invalidNodeIds.add(pw.id);
    }
    if (pw.damping <= 0 || pw.damping > 1) {
      diagnostics.push({ severity: 'error', code: 'PHY002', nodeId: pw.id, message: `PhysicsWorld '${pw.name}' damping (${pw.damping}) must be in (0, 1]` });
      invalidNodeIds.add(pw.id);
    }
  });

  effAtoms.meshVertices3d.forEach((mv) => {
    if (mv.colorHex && !isValidHexColor(mv.colorHex)) {
      diagnostics.push({ severity: 'error', code: 'ATM002', nodeId: mv.id, message: `MeshVertex3D '${mv.name}' has invalid colorHex '${mv.colorHex}'` });
      invalidNodeIds.add(mv.id);
    }
  });

  effAtoms.shaderOps3d.forEach((sh) => {
    if (!isValidHexColor(sh.colorAHex) || !isValidHexColor(sh.colorBHex)) {
      diagnostics.push({ severity: 'error', code: 'ATM002', nodeId: sh.id, message: `ShaderOp3D '${sh.name}' colorAHex and colorBHex must be valid hex colors` });
      invalidNodeIds.add(sh.id);
    }
  });

  effAtoms.audioOscs.forEach((osc) => {
    const fNum = Number(osc.freqExpr);
    if (Number.isFinite(fNum) && fNum <= 0) {
      diagnostics.push({ severity: 'error', code: 'ATM001', nodeId: osc.id, message: `AudioOsc '${osc.name}' frequency (${fNum} Hz) must be > 0` });
      invalidNodeIds.add(osc.id);
    }
  });

  effAtoms.ribbonCommands.forEach((rc) => {
    if (rc.role !== 'separator' && !String(rc.label || '').trim()) {
      diagnostics.push({ severity: 'error', code: 'ATM001', nodeId: rc.id, message: `RibbonCommand '${rc.name}' must have a non-empty label` });
      invalidNodeIds.add(rc.id);
    }
    checkSuiteExpr('ATM003', rc.id, rc.name, 'enabledExpr', rc.enabledExpr);
  });

  effAtoms.officeCells.forEach((oc) => {
    if (!/^[A-Z]{1,3}[1-9]\d*$/i.test(String(oc.cellRef || '').trim())) {
      diagnostics.push({ severity: 'error', code: 'ATM001', nodeId: oc.id, message: `OfficeCell '${oc.name}' cellRef '${oc.cellRef}' must be a valid Excel A1 reference (e.g. B5)` });
      invalidNodeIds.add(oc.id);
    }
    if (oc.formulaExpr && oc.formulaExpr.trim().startsWith('=')) {
      let depth = 0;
      for (const ch of oc.formulaExpr) {
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        if (depth < 0) break;
      }
      if (depth !== 0) {
        diagnostics.push({ severity: 'error', code: 'ATM002', nodeId: oc.id, message: `OfficeCell '${oc.name}' has unbalanced formula '${oc.formulaExpr}'` });
        invalidNodeIds.add(oc.id);
      }
    }
  });

  effAtoms.formRules.forEach((fr) => {
    if (fr.minBound !== undefined && fr.maxBound !== undefined && fr.minBound > fr.maxBound) {
      diagnostics.push({ severity: 'error', code: 'ATM002', nodeId: fr.id, message: `FormRule '${fr.name}' minBound (${fr.minBound}) exceeds maxBound (${fr.maxBound})` });
      invalidNodeIds.add(fr.id);
    }
    checkSuiteExpr('ATM003', fr.id, fr.name, 'expr', fr.expr);
  });

  // 6n. Custom Data Source & Visual Schema Verification (CDS001-004)
  const effCustomData = compileEffectiveCustomDataGraph(graph);
  const compiledTableNames = new Set(
    effCustomData.schemas.map((s) => s.tableName.trim().toLowerCase()).filter(Boolean)
  );

  effCustomData.fields.forEach((f) => {
    if (!String(f.fieldName || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS001',
        nodeId: f.id,
        message: `SchemaField '${f.name}' must specify a non-empty fieldName`
      });
      invalidNodeIds.add(f.id);
    }
    if (f.validationExpr && f.validationExpr.trim()) {
      try {
        ExprEngine.parse(f.validationExpr.trim());
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'CDS003',
          nodeId: f.id,
          message: `SchemaField '${f.name}' invalid validationExpr '${f.validationExpr}': ${(err as Error).message}`
        });
        invalidNodeIds.add(f.id);
      }
    }
  });

  effCustomData.schemaNodes.forEach((sc) => {
    if (!String(sc.tableName || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS001',
        nodeId: sc.id,
        message: `DataSchema '${sc.name}' must specify a non-empty tableName`
      });
      invalidNodeIds.add(sc.id);
    }
    const rawFields = [
      ...(sc.subGraph?.nodes.filter((n): n is Extract<GraphNode, { kind: 'schema_field' }> => n.kind === 'schema_field') || []),
      ...graph.edges
        .filter((e) => e.toNode === sc.id && e.toPort === 'fields')
        .map((e) => getNodeById(graph.nodes, e.fromNode))
        .filter((n): n is Extract<GraphNode, { kind: 'schema_field' }> => Boolean(n && n.kind === 'schema_field'))
    ];
    const seenCols = new Set<string>();
    rawFields.forEach((f) => {
      const key = `${f.fieldName || ''}|${f.docPath || ''}`.toLowerCase();
      if (f.fieldName && seenCols.has(key)) {
        diagnostics.push({
          severity: 'error',
          code: 'CDS001',
          nodeId: sc.id,
          message: `DataSchema '${sc.name}' has duplicate field '${f.fieldName}'`
        });
        invalidNodeIds.add(sc.id);
      }
      seenCols.add(key);
    });
  });

  effCustomData.relations.forEach((rel) => {
    const tgt = String(rel.targetTable || '').trim().toLowerCase();
    if (!tgt || !String(rel.sourceField || '').trim() || !String(rel.targetField || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS002',
        nodeId: rel.id,
        message: `SchemaRelation '${rel.name}' requires non-empty sourceField, targetTable, and targetField`
      });
      invalidNodeIds.add(rel.id);
    } else if (compiledTableNames.size > 0 && !compiledTableNames.has(tgt)) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS002',
        nodeId: rel.id,
        message: `SchemaRelation '${rel.name}' references unknown targetTable '${rel.targetTable}'`
      });
      invalidNodeIds.add(rel.id);
    }
  });

  effCustomData.indexes.forEach((idx) => {
    if (idx.indexKind === 'ttl' && (idx.ttlSeconds === undefined || !Number.isFinite(idx.ttlSeconds) || idx.ttlSeconds <= 0)) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS002',
        nodeId: idx.id,
        message: `SchemaIndex '${idx.name}' with kind 'ttl' requires ttlSeconds > 0`
      });
      invalidNodeIds.add(idx.id);
    }
    if (idx.checkExpr && idx.checkExpr.trim()) {
      try {
        ExprEngine.parse(idx.checkExpr.trim());
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'CDS003',
          nodeId: idx.id,
          message: `SchemaIndex '${idx.name}' invalid checkExpr '${idx.checkExpr}': ${(err as Error).message}`
        });
        invalidNodeIds.add(idx.id);
      }
    }
  });

  effCustomData.dataSources.forEach((ds) => {
    if (!String(ds.databaseName || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS004',
        nodeId: ds.id,
        message: `CustomDataSource '${ds.name}' must specify a non-empty databaseName`
      });
      invalidNodeIds.add(ds.id);
    }
    if (ds.driverKind === 'custom_adapter' && !String(ds.adapterId || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'CDS004',
        nodeId: ds.id,
        message: `CustomDataSource '${ds.name}' using 'custom_adapter' must specify a non-empty adapterId`
      });
      invalidNodeIds.add(ds.id);
    }
    if (ds.pluginConfigJson && ds.pluginConfigJson.trim()) {
      try {
        JSON.parse(ds.pluginConfigJson);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'CDS004',
          nodeId: ds.id,
          message: `CustomDataSource '${ds.name}' has invalid pluginConfigJson: ${(err as Error).message}`
        });
        invalidNodeIds.add(ds.id);
      }
    }
  });

  // 6o. Universal Atomic Primitives (ATM004) & Copy-on-Write Complex Block Verification (COW001-003)
  const effCow = collectEffectiveAtomicBlocks(graph);
  graph.nodes.forEach((n) => {
    if (n.kind === 'fsm_state_atom') {
      if (!String(n.stateKey || '').trim() || !String(n.targetState || '').trim()) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `FsmStateAtom '${n.name}' requires non-empty stateKey and targetState` });
        invalidNodeIds.add(n.id);
      }
      if (n.guardExpr && n.guardExpr.trim()) {
        try {
          ExprEngine.parse(n.guardExpr.trim());
        } catch (err) {
          diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `FsmStateAtom '${n.name}' invalid guardExpr: ${(err as Error).message}` });
          invalidNodeIds.add(n.id);
        }
      }
    } else if (n.kind === 'query_op_atom') {
      if (n.opKind === 'limit' && (!Number.isFinite(n.limitCount ?? 1) || (n.limitCount ?? 1) <= 0)) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `QueryOpAtom '${n.name}' limitCount must be > 0` });
        invalidNodeIds.add(n.id);
      }
      if (n.conditionExpr && n.conditionExpr.trim()) {
        try {
          ExprEngine.parse(n.conditionExpr.trim());
        } catch (err) {
          diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `QueryOpAtom '${n.name}' invalid conditionExpr: ${(err as Error).message}` });
          invalidNodeIds.add(n.id);
        }
      }
    } else if (n.kind === 'style_prop_atom') {
      if (!String(n.propKey || '').trim() || !String(n.propValue || '').trim()) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `StylePropAtom '${n.name}' requires non-empty propKey and propValue` });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'ui_event_atom') {
      if (!String(n.targetPort || '').trim()) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `UiEventAtom '${n.name}' requires a non-empty targetPort` });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'chart_series_atom') {
      if (n.colorHex && !isValidHexColor(n.colorHex)) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `ChartSeriesAtom '${n.name}' has invalid colorHex '${n.colorHex}'` });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'lean_axiom_atom') {
      if (!String(n.symbolName || '').trim() || !String(n.leanExpr || '').trim()) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `LeanAxiomAtom '${n.name}' requires non-empty symbolName and leanExpr` });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'audio_sample_atom') {
      if (!Number.isFinite(n.sampleRateHz) || n.sampleRateHz <= 0) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `AudioSampleAtom '${n.name}' sampleRateHz must be > 0` });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'video_frame_atom') {
      if (!Number.isFinite(n.frameIndex) || n.frameIndex < 0) {
        diagnostics.push({ severity: 'error', code: 'ATM004', nodeId: n.id, message: `VideoFrameAtom '${n.name}' frameIndex must be >= 0` });
        invalidNodeIds.add(n.id);
      }
    }

    if (n.atomicBlockRef) {
      const ref = n.atomicBlockRef;
      if (!String(ref.prototypeId || '').trim() || !defaultAtomicBlockRegistry.get(ref.prototypeId)) {
        diagnostics.push({
          severity: 'error',
          code: 'COW001',
          nodeId: n.id,
          message: `Complex block '${n.name}' references unknown AtomicBlockPrototype '${ref.prototypeId || ''}'`
        });
        invalidNodeIds.add(n.id);
      }
      if (ref.isCloned && !String(ref.clonedFromId || '').trim()) {
        diagnostics.push({
          severity: 'error',
          code: 'COW002',
          nodeId: n.id,
          message: `Cloned complex block '${n.name}' must preserve original immutable reference in clonedFromId`
        });
        invalidNodeIds.add(n.id);
      }
      if (ref.customAtomicGraph && ref.customAtomicGraph.nodes.length === 0) {
        diagnostics.push({
          severity: 'error',
          code: 'COW003',
          nodeId: n.id,
          message: `Cloned complex block '${n.name}' customAtomicGraph cannot be empty`
        });
        invalidNodeIds.add(n.id);
      }
    }
  });

  // 6p. Industrial DCS / SCADA / HMI Signal Processing, Open/Closed Loops, SIS Interlocks, ISA-18.2 Alarms & ISA-101 Mimics Verification
  const effDcs = compileEffectiveDcsGraph(graph);
  effDcs.tags.forEach((tag) => {
    if (!String(tag.tagId || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: tag.id,
        message: `DcsTagAtom '${tag.name}' requires a non-empty tagId`
      });
      invalidNodeIds.add(tag.id);
    }
    if (!Number.isFinite(tag.engMin) || !Number.isFinite(tag.engMax) || tag.engMin >= tag.engMax) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: tag.id,
        message: `DcsTagAtom '${tag.tagId || tag.name}' requires engMin (${tag.engMin}) < engMax (${tag.engMax})`
      });
      invalidNodeIds.add(tag.id);
    }
    if (tag.filterTauSec < 0 || tag.deadband < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: tag.id,
        message: `DcsTagAtom '${tag.tagId || tag.name}' filterTauSec and deadband must be >= 0`
      });
      invalidNodeIds.add(tag.id);
    }
  });
  effDcs.pids.forEach((pid) => {
    if (pid.tiSec < 0 || pid.tdSec < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS002',
        nodeId: pid.id,
        message: `DcsPidController '${pid.controllerTag || pid.name}' tiSec (${pid.tiSec}) and tdSec (${pid.tdSec}) must be >= 0`
      });
      invalidNodeIds.add(pid.id);
    }
    if (!Number.isFinite(pid.mvMin) || !Number.isFinite(pid.mvMax) || pid.mvMin >= pid.mvMax) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS002',
        nodeId: pid.id,
        message: `DcsPidController '${pid.controllerTag || pid.name}' requires mvMin (${pid.mvMin}) < mvMax (${pid.mvMax})`
      });
      invalidNodeIds.add(pid.id);
    }
  });
  effDcs.plants.forEach((pl) => {
    if (!Number.isFinite(pl.tauSec) || pl.tauSec <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS002',
        nodeId: pl.id,
        message: `DcsProcessPlant '${pl.plantTag || pl.name}' tauSec (${pl.tauSec}) must be > 0`
      });
      invalidNodeIds.add(pl.id);
    }
    if (pl.deadTimeSec < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS002',
        nodeId: pl.id,
        message: `DcsProcessPlant '${pl.plantTag || pl.name}' deadTimeSec (${pl.deadTimeSec}) must be >= 0`
      });
      invalidNodeIds.add(pl.id);
    }
    if (!Number.isFinite(pl.pvMin) || !Number.isFinite(pl.pvMax) || pl.pvMin >= pl.pvMax) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS002',
        nodeId: pl.id,
        message: `DcsProcessPlant '${pl.plantTag || pl.name}' requires pvMin (${pl.pvMin}) < pvMax (${pl.pvMax})`
      });
      invalidNodeIds.add(pl.id);
    }
  });
  effDcs.loopNodes.forEach((lp) => {
    if (!String(lp.loopTag || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: lp.id,
        message: `DcsControlLoop '${lp.name}' requires a non-empty loopTag`
      });
      invalidNodeIds.add(lp.id);
    }
    if (!Number.isFinite(lp.scanRateMs) || lp.scanRateMs <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: lp.id,
        message: `DcsControlLoop '${lp.loopTag || lp.name}' scanRateMs (${lp.scanRateMs}) must be > 0`
      });
      invalidNodeIds.add(lp.id);
    }
  });
  effDcs.historians.forEach((hs) => {
    if (!Number.isFinite(hs.sampleRateMs) || hs.sampleRateMs <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: hs.id,
        message: `DcsHistorian '${hs.historianName || hs.name}' sampleRateMs (${hs.sampleRateMs}) must be > 0`
      });
      invalidNodeIds.add(hs.id);
    }
    if (!Number.isFinite(hs.retentionPoints) || hs.retentionPoints < 16) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: hs.id,
        message: `DcsHistorian '${hs.historianName || hs.name}' retentionPoints (${hs.retentionPoints}) must be >= 16`
      });
      invalidNodeIds.add(hs.id);
    }
    if (hs.compressionDev < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS001',
        nodeId: hs.id,
        message: `DcsHistorian '${hs.historianName || hs.name}' compressionDev (${hs.compressionDev}) must be >= 0`
      });
      invalidNodeIds.add(hs.id);
    }
  });
  effDcs.alarms.forEach((al) => {
    if (!String(al.alarmId || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS003',
        nodeId: al.id,
        message: `DcsAlarmAtom '${al.name}' requires a non-empty alarmId`
      });
      invalidNodeIds.add(al.id);
    }
    if (al.deadband < 0 || al.onDelaySec < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS003',
        nodeId: al.id,
        message: `DcsAlarmAtom '${al.alarmId || al.name}' deadband and onDelaySec must be >= 0`
      });
      invalidNodeIds.add(al.id);
    }
  });
  effDcs.interlocks.forEach((il) => {
    if (il.delaySec < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS003',
        nodeId: il.id,
        message: `DcsInterlockAtom '${il.interlockId || il.name}' delaySec (${il.delaySec}) must be >= 0`
      });
      invalidNodeIds.add(il.id);
    }
    if (il.expr?.trim()) {
      try {
        ExprEngine.parse(il.expr);
      } catch (err) {
        diagnostics.push({
          severity: 'error',
          code: 'DCS003',
          nodeId: il.id,
          message: `DcsInterlockAtom '${il.interlockId || il.name}' has invalid trip expr '${il.expr}': ${err instanceof Error ? err.message : String(err)}`
        });
        invalidNodeIds.add(il.id);
      }
    }
  });
  effDcs.mimicScreenNodes.forEach((ms) => {
    if (!String(ms.mimicId || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS004',
        nodeId: ms.id,
        message: `DcsMimicScreen '${ms.name}' requires a non-empty mimicId`
      });
      invalidNodeIds.add(ms.id);
    }
  });
  effDcs.mimicAtoms.forEach((ma) => {
    if (ma.accentHex && !isValidHexColor(ma.accentHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS004',
        nodeId: ma.id,
        message: `DcsMimicAtom '${ma.label || ma.name}' has invalid accentHex '${ma.accentHex}'`
      });
      invalidNodeIds.add(ma.id);
    }
  });
  effDcs.consoles.forEach((c) => {
    if (c.accentHex && !isValidHexColor(c.accentHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS004',
        nodeId: c.id,
        message: `HmiDcsConsole '${c.title || c.name}' has invalid accentHex '${c.accentHex}'`
      });
      invalidNodeIds.add(c.id);
    }
  });
  effDcs.trendViews.forEach((tv) => {
    if (tv.accentHex && !isValidHexColor(tv.accentHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'DCS004',
        nodeId: tv.id,
        message: `HmiTrendHistorian '${tv.title || tv.name}' has invalid accentHex '${tv.accentHex}'`
      });
      invalidNodeIds.add(tv.id);
    }
  });

  // 6q. Full WGSL-First Shader & GPU Pipeline Verification (SHD001-SHD004)
  const effShaders = compileEffectiveShaderGraph(graph);
  const usedBindings = new Map<string, string>();
  effShaders.uniforms.forEach((u) => {
    if (!String(u.uniformName || '').trim() || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(u.uniformName.trim())) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD001',
        nodeId: u.id,
        message: `ShaderUniformAtom '${u.name}' requires a valid WGSL identifier in uniformName`
      });
      invalidNodeIds.add(u.id);
    }
    if (u.groupIndex < 0 || u.bindingIndex < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD001',
        nodeId: u.id,
        message: `ShaderUniformAtom '${u.uniformName || u.name}' groupIndex and bindingIndex must be >= 0`
      });
      invalidNodeIds.add(u.id);
    }
    const key = `g${u.groupIndex}:b${u.bindingIndex}`;
    if (usedBindings.has(key)) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD001',
        nodeId: u.id,
        message: `Duplicate WGSL binding @group(${u.groupIndex}) @binding(${u.bindingIndex}) on '${u.name}' (already bound by '${usedBindings.get(key)}')`
      });
      invalidNodeIds.add(u.id);
    } else {
      usedBindings.set(key, u.name);
    }
  });

  effShaders.buffers.forEach((b) => {
    if (!String(b.bufferName || '').trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD001',
        nodeId: b.id,
        message: `ShaderBufferAtom '${b.name}' requires a non-empty bufferName`
      });
      invalidNodeIds.add(b.id);
    }
    if (!Number.isFinite(b.elementCount) || b.elementCount <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD001',
        nodeId: b.id,
        message: `ShaderBufferAtom '${b.bufferName || b.name}' elementCount (${b.elementCount}) must be > 0`
      });
      invalidNodeIds.add(b.id);
    }
    const key = `g${b.groupIndex}:b${b.bindingIndex}`;
    if (usedBindings.has(key)) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD001',
        nodeId: b.id,
        message: `Duplicate WGSL storage binding @group(${b.groupIndex}) @binding(${b.bindingIndex}) on '${b.name}' (already bound by '${usedBindings.get(key)}')`
      });
      invalidNodeIds.add(b.id);
    } else {
      usedBindings.set(key, b.name);
    }
  });

  effShaders.workgroups.forEach((wg) => {
    const invocations = wg.sizeX * wg.sizeY * wg.sizeZ;
    if (wg.sizeX <= 0 || wg.sizeY <= 0 || wg.sizeZ <= 0 || invocations > 256) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD002',
        nodeId: wg.id,
        message: `ShaderWorkgroupAtom '${wg.name}' workgroup invocations (${wg.sizeX}×${wg.sizeY}×${wg.sizeZ} = ${invocations}) must be within WebGPU limit 1..256`
      });
      invalidNodeIds.add(wg.id);
    }
    if (wg.sharedMemBytes < 0 || wg.sharedMemBytes > 16384) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD002',
        nodeId: wg.id,
        message: `ShaderWorkgroupAtom '${wg.name}' sharedMemBytes (${wg.sharedMemBytes}) must be within WebGPU limit 0..16384 bytes`
      });
      invalidNodeIds.add(wg.id);
    }
    if (wg.dispatchX <= 0 || wg.dispatchY <= 0 || wg.dispatchZ <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD002',
        nodeId: wg.id,
        message: `ShaderWorkgroupAtom '${wg.name}' dispatch dimensions must all be > 0`
      });
      invalidNodeIds.add(wg.id);
    }
  });

  const usedLocations = new Map<number, string>();
  effShaders.vertexAttrs.forEach((va) => {
    if (va.location < 0 || va.location > 15) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD003',
        nodeId: va.id,
        message: `ShaderVertexAttrAtom '${va.attrName || va.name}' @location(${va.location}) must be in 0..15`
      });
      invalidNodeIds.add(va.id);
    } else if (usedLocations.has(va.location)) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD003',
        nodeId: va.id,
        message: `Duplicate vertex @location(${va.location}) on '${va.name}' (already used by '${usedLocations.get(va.location)}')`
      });
      invalidNodeIds.add(va.id);
    } else {
      usedLocations.set(va.location, va.name);
    }
  });

  effShaders.fragmentStages.forEach((fs) => {
    if (fs.primaryHex && !isValidHexColor(fs.primaryHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD003',
        nodeId: fs.id,
        message: `ShaderFragmentStage '${fs.name}' has invalid primaryHex '${fs.primaryHex}'`
      });
      invalidNodeIds.add(fs.id);
    }
    if (fs.secondaryHex && !isValidHexColor(fs.secondaryHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD003',
        nodeId: fs.id,
        message: `ShaderFragmentStage '${fs.name}' has invalid secondaryHex '${fs.secondaryHex}'`
      });
      invalidNodeIds.add(fs.id);
    }
  });

  effShaders.uiEffects.forEach((fx) => {
    if (!Number.isFinite(fx.intensity) || fx.intensity < 0 || fx.intensity > 5) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD004',
        nodeId: fx.id,
        message: `UiShaderEffect '${fx.effectName || fx.name}' intensity (${fx.intensity}) must be in 0..5`
      });
      invalidNodeIds.add(fx.id);
    }
    if (fx.accentHex && !isValidHexColor(fx.accentHex)) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD004',
        nodeId: fx.id,
        message: `UiShaderEffect '${fx.effectName || fx.name}' has invalid accentHex '${fx.accentHex}'`
      });
      invalidNodeIds.add(fx.id);
    }
  });

  effShaders.surfaces.forEach((sf) => {
    if (sf.widthPx < 64 || sf.widthPx > 4096 || sf.heightPx < 64 || sf.heightPx > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD004',
        nodeId: sf.id,
        message: `UiShaderSurface '${sf.title || sf.name}' dimensions (${sf.widthPx}×${sf.heightPx}) must be in 64..4096 px`
      });
      invalidNodeIds.add(sf.id);
    }
  });

  effShaders.computeStudios.forEach((cs) => {
    if (cs.widthPx < 64 || cs.widthPx > 4096 || cs.heightPx < 64 || cs.heightPx > 4096 || cs.particleCount < 16) {
      diagnostics.push({
        severity: 'error',
        code: 'SHD004',
        nodeId: cs.id,
        message: `ShaderComputeStudio '${cs.title || cs.name}' requires 64..4096px dimensions and particleCount >= 16`
      });
      invalidNodeIds.add(cs.id);
    }
  });

  // 6k. Matrix Engine & Dynamic Systems Formal Verification (MAT001–MAT003, DYN001–DYN003)
  const effMatrixDynSys = collectEffectiveMatrixDynSysGraph(graph);
  effMatrixDynSys.matrices.forEach((m) => {
    if (m.rows < 1 || m.rows > 4096 || m.cols < 1 || m.cols > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'MAT001',
        nodeId: m.id,
        message: `MatrixArrayAtom '${m.varName || m.name}' dimensions (${m.rows}×${m.cols}) must be in 1..4096`
      });
      invalidNodeIds.add(m.id);
    }
  });
  effMatrixDynSys.gpuKernels.forEach((k) => {
    const wgTotal = Math.max(1, k.workgroupX) * Math.max(1, k.workgroupY);
    if (k.workgroupX < 1 || k.workgroupY < 1 || wgTotal > 1024 || k.tileSize < 1 || k.tileSize > 32) {
      diagnostics.push({
        severity: 'error',
        code: 'MAT002',
        nodeId: k.id,
        message: `ComputeGpuKernel '${k.kernelName || k.name}' workgroup (${k.workgroupX}×${k.workgroupY}=${wgTotal}) exceeds WebGPU 1024-thread limit or invalid tileSize (${k.tileSize})`
      });
      invalidNodeIds.add(k.id);
    }
  });
  effMatrixDynSys.workspaces.forEach((ws) => {
    if (ws.maxMemoryMb < 16 || ws.maxMemoryMb > 16384) {
      diagnostics.push({
        severity: 'error',
        code: 'MAT003',
        nodeId: ws.id,
        message: `NumericWorkspace '${ws.workspaceName || ws.name}' maxMemoryMb (${ws.maxMemoryMb}) must be in 16..16384`
      });
      invalidNodeIds.add(ws.id);
    }
  });
  effMatrixDynSys.solvers.forEach((slv) => {
    if (slv.stopTime <= slv.startTime || slv.fixedStep <= 0 || slv.batchTrajectories < 1 || slv.batchTrajectories > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'DYN001',
        nodeId: slv.id,
        message: `OdeSolver '${slv.name}' requires stopTime > startTime, fixedStep > 0, and batchTrajectories in 1..4096`
      });
      invalidNodeIds.add(slv.id);
    }
  });
  effMatrixDynSys.blocks.forEach((blk) => {
    if (blk.blockKind === 'saturation' && blk.upperLimit <= blk.lowerLimit) {
      diagnostics.push({
        severity: 'error',
        code: 'DYN002',
        nodeId: blk.id,
        message: `DynSysBlock '${blk.blockLabel || blk.name}' Saturation requires upperLimit (${blk.upperLimit}) > lowerLimit (${blk.lowerLimit})`
      });
      invalidNodeIds.add(blk.id);
    }
  });
  effMatrixDynSys.matrixViews.forEach((mv) => {
    if (mv.widthPx < 120 || mv.widthPx > 4096 || mv.heightPx < 120 || mv.heightPx > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'MAT003',
        nodeId: mv.id,
        message: `MatrixWorkbenchView '${mv.title || mv.name}' dimensions (${mv.widthPx}×${mv.heightPx}) must be in 120..4096 px`
      });
      invalidNodeIds.add(mv.id);
    }
  });
  effMatrixDynSys.dynsysViews.forEach((sv) => {
    if (sv.widthPx < 120 || sv.widthPx > 4096 || sv.heightPx < 120 || sv.heightPx > 4096) {
      diagnostics.push({
        severity: 'error',
        code: 'DYN003',
        nodeId: sv.id,
        message: `DynSysScopeView '${sv.title || sv.name}' dimensions (${sv.widthPx}×${sv.heightPx}) must be in 120..4096 px`
      });
      invalidNodeIds.add(sv.id);
    }
  });

  // 6l. Vector Design, Auto-Layout, Design Variables & Figma Export Verification (DES001–DES004)
  const designCompRefs = new Set<string>();
  graph.nodes.forEach((n) => {
    if (n.kind === 'design_component') {
      designCompRefs.add(n.id);
      designCompRefs.add(n.componentName);
    }
  });
  graph.nodes.forEach((n) => {
    if (n.kind === 'design_frame' || n.kind === 'design_vector_atom' || n.kind === 'design_component') {
      if (n.width <= 0 || n.height <= 0 || n.cornerRadius < 0) {
        diagnostics.push({
          severity: 'error',
          code: 'DES001',
          nodeId: n.id,
          message: `Design layer '${n.name}' requires width > 0, height > 0, and cornerRadius >= 0`
        });
        invalidNodeIds.add(n.id);
      }
      if (n.kind === 'design_frame' && (n.itemSpacing < 0 || n.paddingTop < 0 || n.paddingLeft < 0)) {
        diagnostics.push({
          severity: 'error',
          code: 'DES001',
          nodeId: n.id,
          message: `DesignFrame '${n.frameName || n.name}' requires non-negative itemSpacing and padding`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'design_text') {
      if (!n.characters.trim() || n.fontSize < 8 || n.fontSize > 256) {
        diagnostics.push({
          severity: 'error',
          code: 'DES002',
          nodeId: n.id,
          message: `DesignText '${n.name}' requires non-empty text and fontSize in 8..256 (got ${n.fontSize})`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'design_variable_atom') {
      if (!n.tokenName.trim()) {
        diagnostics.push({
          severity: 'error',
          code: 'DES003',
          nodeId: n.id,
          message: `DesignVariable '${n.name}' must define a non-empty tokenName`
        });
        invalidNodeIds.add(n.id);
      } else if (n.varType === 'COLOR' && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(n.lightValue.trim())) {
        diagnostics.push({
          severity: 'error',
          code: 'DES003',
          nodeId: n.id,
          message: `DesignVariable '${n.tokenName}' COLOR lightValue '${n.lightValue}' must be valid #hex`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'design_paint_atom') {
      if (n.opacity < 0 || n.opacity > 1) {
        diagnostics.push({
          severity: 'error',
          code: 'DES004',
          nodeId: n.id,
          message: `DesignPaint '${n.name}' opacity (${n.opacity}) must be in 0..1`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'design_instance') {
      if (n.componentRef && designCompRefs.size > 0 && !designCompRefs.has(n.componentRef)) {
        diagnostics.push({
          severity: 'warning',
          code: 'DES004',
          nodeId: n.id,
          message: `DesignInstance '${n.instanceName || n.name}' references missing component '${n.componentRef}'`
        });
      }
    } else if (n.kind === 'design_artboard_view' || n.kind === 'design_system_board') {
      if (n.widthPx < 120 || n.widthPx > 4096 || n.heightPx < 120 || n.heightPx > 4096) {
        diagnostics.push({
          severity: 'error',
          code: 'DES001',
          nodeId: n.id,
          message: `Design view '${n.title || n.name}' dimensions (${n.widthPx}×${n.heightPx}) must be in 120..4096 px`
        });
        invalidNodeIds.add(n.id);
      }
    }
  });

  // 6n. OS Integration, Hardware Peripherals, Mobile & Multi-Touch Verification (OSH001-OSH004)
  const effOsHw = extractOsHardwareGraphSummary({ title: 'Spec', nodes: graph.nodes, edges: graph.edges });
  for (const w of effOsHw.windows) {
    if (w.widthPx <= 0 || w.heightPx <= 0 || w.minWidthPx > w.widthPx || w.minHeightPx > w.heightPx) {
      diagnostics.push({
        severity: 'error',
        code: 'OSH001',
        nodeId: w.id,
        message: `OS Window '${w.name}' has invalid dimensions (${w.widthPx}×${w.heightPx}, min ${w.minWidthPx}×${w.minHeightPx})`
      });
    }
  }
  for (const c of effOsHw.clipboards) {
    if (c.maxPayloadKb <= 0 || c.historyDepth < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'OSH001',
        nodeId: c.id,
        message: `OS Clipboard '${c.name}' must have maxPayloadKb > 0 and historyDepth >= 0`
      });
    }
  }
  for (const d of effOsHw.devices) {
    if (d.deviceKind === 'serial_uart' && (d.baudRate < 300 || d.baudRate > 4000000)) {
      diagnostics.push({
        severity: 'error',
        code: 'OSH002',
        nodeId: d.id,
        message: `Serial UART device '${d.name}' has out-of-range baudRate (${d.baudRate}; expected 300..4000000)`
      });
    }
    if (!d.deviceLabel || !d.deviceLabel.trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'OSH002',
        nodeId: d.id,
        message: `Hardware device '${d.name}' requires a non-empty deviceLabel`
      });
    }
    if (!d.requirePermission && (d.deviceKind === 'camera' || d.deviceKind === 'microphone' || d.deviceKind === 'biometrics' || d.deviceKind === 'bluetooth_le' || d.deviceKind === 'usb_hid' || d.deviceKind === 'serial_uart' || d.deviceKind === 'nfc_reader')) {
      diagnostics.push({
        severity: 'warning',
        code: 'OSH004',
        nodeId: d.id,
        message: `Sensitive hardware '${d.name}' (${d.deviceKind}) has requirePermission=false — enable permission gating for App Store / OS compliance`
      });
    }
  }
  for (const t of effOsHw.touches) {
    if (t.minPointers < 0 || t.maxPointers < t.minPointers || t.thresholdPx < 0 || t.sampleRateHz <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'OSH003',
        nodeId: t.id,
        message: `Mobile/Touch node '${t.name}' has invalid gesture/sensor bounds (pointers ${t.minPointers}..${t.maxPointers}, threshold ${t.thresholdPx}px, rate ${t.sampleRateHz}Hz)`
      });
    }
  }
  for (const hub of effOsHw.hwHubs) {
    if (!hub.enforcePermissions) {
      diagnostics.push({
        severity: 'warning',
        code: 'OSH004',
        nodeId: hub.id,
        message: `Hardware Hub '${hub.name}' has enforcePermissions=false — sensitive peripherals should enforce OS permission guards`
      });
    }
  }

  // 6o. Cross-Framework Modern UI Verification (UXF001-UXF004)
  const effUx = extractFrameworkUxSummary(graph);
  for (const a of effUx.animations) {
    if (a.stiffness <= 0 || a.damping <= 0 || a.mass <= 0 || a.durationMs < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF001',
        nodeId: a.id,
        message: `Animation '${a.name}' has unstable spring/timing parameters (stiffness=${a.stiffness}, damping=${a.damping}, mass=${a.mass}, durationMs=${a.durationMs})`
      });
      invalidNodeIds.add(a.id);
    }
  }
  const seenRoutePaths = new Set<string>();
  for (const r of effUx.routes) {
    if (!r.path || !r.path.startsWith('/')) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF002',
        nodeId: r.id,
        message: `Route '${r.name}' path '${r.path}' must start with '/'`
      });
      invalidNodeIds.add(r.id);
    } else if (seenRoutePaths.has(r.path)) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF002',
        nodeId: r.id,
        message: `Duplicate route path '${r.path}' on '${r.name}'`
      });
      invalidNodeIds.add(r.id);
    } else {
      seenRoutePaths.add(r.path);
    }
  }
  for (const a11y of effUx.a11yNodes) {
    if (!a11y.ariaLabel || !a11y.ariaLabel.trim()) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF003',
        nodeId: a11y.id,
        message: `A11y node '${a11y.name}' requires a non-empty ariaLabel for screen readers`
      });
      invalidNodeIds.add(a11y.id);
    }
    if (a11y.minTargetPx < 24) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF003',
        nodeId: a11y.id,
        message: `A11y node '${a11y.name}' minTargetPx (${a11y.minTargetPx}px) violates WCAG 2.2 minimum target size (>= 24px)`
      });
      invalidNodeIds.add(a11y.id);
    } else if (a11y.minTargetPx < 44) {
      diagnostics.push({
        severity: 'warning',
        code: 'UXF003',
        nodeId: a11y.id,
        message: `A11y node '${a11y.name}' minTargetPx (${a11y.minTargetPx}px) is below recommended 44px mobile touch target`
      });
    }
  }
  for (const bp of effUx.breakpoints) {
    if (bp.minWidthPx < 0 || bp.maxWidthPx <= bp.minWidthPx || bp.columns < 1) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF004',
        nodeId: bp.id,
        message: `Breakpoint '${bp.name}' has invalid width range (${bp.minWidthPx}..${bp.maxWidthPx}px) or columns (${bp.columns})`
      });
      invalidNodeIds.add(bp.id);
    }
  }
  for (const vl of effUx.virtualLists) {
    if (vl.itemHeightPx <= 0 || vl.overscan < 1 || vl.itemCount < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF004',
        nodeId: vl.id,
        message: `VirtualList '${vl.name}' requires itemHeightPx > 0, overscan >= 1, and itemCount >= 0`
      });
      invalidNodeIds.add(vl.id);
    }
  }
  for (const ab of effUx.asyncBoundaries) {
    if (ab.timeoutMs <= 0 || ab.retryCount < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'UXF004',
        nodeId: ab.id,
        message: `AsyncBoundary '${ab.name}' requires timeoutMs > 0 and retryCount >= 0`
      });
      invalidNodeIds.add(ab.id);
    }
  }

  // 7. Orphan View Node Warnings
  const hasParentEdge = new Set(graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode));
  views.forEach((v) => {
    if (!CONTAINER_VIEW_KINDS.has(v.kind) && !hasParentEdge.has(v.id)) {
      diagnostics.push({
        severity: 'warning',
        code: 'VIEW001',
        nodeId: v.id,
        message: `orphan VNode '${v.name}' (<${v.kind}>) is not connected to a parent Container`
      });
    }
  });

  // 7b. Automated Testing, Visual Diff, Tree Diff, Fuzzing & E2E Verification (TST001–TST006)
  graph.nodes.forEach((n) => {
    if (n.kind === 'test_locator_atom') {
      if (!n.selector.trim()) {
        diagnostics.push({
          severity: 'error',
          code: 'TST001',
          nodeId: n.id,
          message: `TestLocator '${n.name}' requires a non-empty selector`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'test_snapshot_atom' || n.kind === 'test_visual_oracle') {
      if (n.maxPixelDiffPct < 0 || n.maxPixelDiffPct > 100) {
        diagnostics.push({
          severity: 'error',
          code: 'TST002',
          nodeId: n.id,
          message: `Visual snapshot/oracle '${n.name}' maxPixelDiffPct (${n.maxPixelDiffPct}) must be in 0..100`
        });
        invalidNodeIds.add(n.id);
      }
      if (!n.baselineKey.trim()) {
        diagnostics.push({
          severity: 'error',
          code: 'TST002',
          nodeId: n.id,
          message: `Visual snapshot/oracle '${n.name}' requires a non-empty baselineKey`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'test_fixture_atom') {
      if (n.initialStateJson.trim()) {
        try {
          JSON.parse(n.initialStateJson);
        } catch {
          diagnostics.push({
            severity: 'error',
            code: 'TST003',
            nodeId: n.id,
            message: `TestFixture '${n.name}' contains invalid JSON in initialStateJson`
          });
          invalidNodeIds.add(n.id);
        }
      }
    } else if (n.kind === 'test_scenario') {
      if (!n.steps || n.steps.length === 0) {
        diagnostics.push({
          severity: 'warning',
          code: 'TST004',
          nodeId: n.id,
          message: `TestScenario '${n.title || n.name}' has 0 steps; add action/assert/snapshot steps`
        });
      }
    } else if (n.kind === 'test_fuzz_explorer') {
      if (n.iterations < 1 || n.maxStepsPerRun < 1) {
        diagnostics.push({
          severity: 'error',
          code: 'TST005',
          nodeId: n.id,
          message: `TestFuzzExplorer '${n.title || n.name}' requires iterations >= 1 and maxStepsPerRun >= 1`
        });
        invalidNodeIds.add(n.id);
      }
    } else if (n.kind === 'test_suite') {
      if (n.minCoveragePct < 0 || n.minCoveragePct > 100) {
        diagnostics.push({
          severity: 'error',
          code: 'TST006',
          nodeId: n.id,
          message: `TestSuite '${n.title || n.name}' minCoveragePct (${n.minCoveragePct}) must be in 0..100`
        });
        invalidNodeIds.add(n.id);
      }
    }
  });

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  if (errorCount === 0) {
    const extras: string[] = [];
    if (leanTypes.length) extras.push(`${leanTypes.length} LeanType`);
    if (leanDefs.length) extras.push(`${leanDefs.length} LeanDef`);
    if (leanTheorems.length) extras.push(`${leanTheorems.length} LeanTheorem`);
    if (controlTemplates.length) extras.push(`${controlTemplates.length} Template`);
    if (collections.length) extras.push(`${collections.length} Collection`);
    if (dataSources.length) extras.push(`${dataSources.length} DataSource`);
    if (dataQueries.length) extras.push(`${dataQueries.length} DataQuery`);
    if (predicates.length) extras.push(`${predicates.length} Predicate`);
    if (proofRules.length) extras.push(`${proofRules.length} ProofRule`);
    if (styles.length) extras.push(`${styles.length} Style`);
    if (resources.length) extras.push(`${resources.length} Resource`);
    if (subprograms.length) extras.push(`${subprograms.length} SubProgram`);
    if (domainEntities.length) extras.push(`${domainEntities.length} Domain`);
    if (dbMappings.length) extras.push(`${dbMappings.length} DbMap`);
    if (serviceClasses.length) extras.push(`${serviceClasses.length} Service`);
    if (diContainers.length) extras.push(`${diContainers.length} IoC`);
    if (diModules.length) extras.push(`${diModules.length} DiModule`);
    if (mockServices.length) extras.push(`${mockServices.length} Mock`);
    if (canvases2d.length) extras.push(`${canvases2d.length} Canvas2D`);
    if (shapes2d.length) extras.push(`${shapes2d.length} Shape2D`);
    if (drawingContexts.length) extras.push(`${drawingContexts.length} DrawingCtx`);
    if (drawCmds2d.length) extras.push(`${drawCmds2d.length} DrawCmd2D`);
    if (drawGroups2d.length) extras.push(`${drawGroups2d.length} DrawGroup2D`);
    if (viewports3d.length) extras.push(`${viewports3d.length} Viewport3D`);
    if (models3d.length) extras.push(`${models3d.length} Model3D`);
    if (lights3d.length) extras.push(`${lights3d.length} Light3D`);
    if (transforms3d.length) extras.push(`${transforms3d.length} Transform3D`);
    if (cameras3d.length) extras.push(`${cameras3d.length} Camera3D`);
    if (materials3d.length) extras.push(`${materials3d.length} Material3D`);
    if (richDocs.length) extras.push(`${richDocs.length} RichDoc`);
    if (effOfficeSuite.reports.length) extras.push(`${effOfficeSuite.reports.length} Report`);
    if (effOfficeSuite.forms.length) extras.push(`${effOfficeSuite.forms.length} Form`);
    if (effOfficeSuite.officeDocs.length) extras.push(`${effOfficeSuite.officeDocs.length} OfficeDoc`);
    if (effAtoms.physicsWorlds.length) extras.push(`${effAtoms.physicsWorlds.length} PhysicsWorld`);
    if (effCustomData.schemas.length) extras.push(`${effCustomData.schemas.length} DataSchema`);
    if (effCustomData.dataSources.length) extras.push(`${effCustomData.dataSources.length} CustomDB`);
    if (effCustomData.workbenches.length) extras.push(`${effCustomData.workbenches.length} DbWorkbench`);
    if (effDcs.loops.length) extras.push(`${effDcs.loops.length} DcsLoop`);
    if (effDcs.mimicScreenNodes.length) extras.push(`${effDcs.mimicScreenNodes.length} DcsMimic`);
    if (effDcs.historians.length) extras.push(`${effDcs.historians.length} DcsHistorian`);
    if (effDcs.consoles.length + effDcs.trendViews.length) extras.push(`${effDcs.consoles.length + effDcs.trendViews.length} HmiConsole`);
    if (effShaders.compiledPipelines.length) extras.push(`${effShaders.compiledPipelines.length} GpuPipeline`);
    if (effShaders.uiEffects.length) extras.push(`${effShaders.uiEffects.length} UiShaderFx`);
    if (effShaders.surfaces.length + effShaders.computeStudios.length) extras.push(`${effShaders.surfaces.length + effShaders.computeStudios.length} GpuSurface`);
    if (effMatrixDynSys.matrices.length + effMatrixDynSys.scripts.length + effMatrixDynSys.workspaces.length) extras.push(`${effMatrixDynSys.matrices.length + effMatrixDynSys.scripts.length + effMatrixDynSys.workspaces.length} MatrixNode`);
    if (effMatrixDynSys.signals.length + effMatrixDynSys.blocks.length + effMatrixDynSys.models.length) extras.push(`${effMatrixDynSys.signals.length + effMatrixDynSys.blocks.length + effMatrixDynSys.models.length} DynSysNode`);
    if (effMatrixDynSys.gpuKernels.length) extras.push(`${effMatrixDynSys.gpuKernels.length} GpuKernel`);
    if (effCow.clonedBlocks.length) extras.push(`${effCow.clonedBlocks.length} ClonedBlock`);
    if (effOsHw.allNodes.length) extras.push(`${effOsHw.allNodes.length} OsHwNode`);
    if (effAtoms.mathConsts.length + effAtoms.mathOps.length) extras.push(`${effAtoms.mathConsts.length + effAtoms.mathOps.length} MathAtom`);
    const crossAtoms =
      effAtoms.meshVertices3d.length +
      effAtoms.shaderOps3d.length +
      effAtoms.audioOscs.length +
      effAtoms.videoPixelOps.length +
      effAtoms.ribbonCommands.length +
      effAtoms.officeCells.length +
      effAtoms.officeRuns.length +
      effAtoms.formRules.length +
      effAtoms.uiAtoms.length;
    if (crossAtoms) extras.push(`${crossAtoms} AtomicNode`);
    const docPrims = docSections.length + docParagraphs.length + docTables.length + docCallouts.length;
    if (docPrims) extras.push(`${docPrims} DocBlock`);
    if (audioEditors.length) extras.push(`${audioEditors.length} AudioEd`);
    if (videoEditors.length) extras.push(`${videoEditors.length} VideoEd`);
    const mediaDspCount = audioClips.length + audioDsps.length + videoClips.length + videoDsps.length;
    if (mediaDspCount) extras.push(`${mediaDspCount} MediaDSP`);
    if (ribbons.length) extras.push(`${ribbons.length} Ribbon`);
    const ribbonPrims = ribbonTabs.length + ribbonGroups.length + ribbonButtons.length + ribbonGalleries.length;
    if (ribbonPrims) extras.push(`${ribbonPrims} RibbonNode`);
    const extraStr = extras.length ? `, ${extras.join(', ')}` : '';
    diagnostics.unshift({
      severity: 'info',
      code: 'OK',
      message: `Lean 4 typecheck passed • ${states.length} State, ${computeds.length} Computed, ${actions.length} Actions, ${invariants.length} Invariants${extraStr} verified`
    });
  }

  return {
    diagnostics,
    invalidEdgeIds,
    invalidNodeIds,
    errorCount,
    warningCount
  };
}
