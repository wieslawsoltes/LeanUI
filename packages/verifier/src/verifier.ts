import {
  ExprEngine,
  applyActionToState,
  computeInitialStateMap,
  evaluateFullEnv,
  findPortDef,
  getComputedEvaluationOrder,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  isPortCompatible,
  toPascalCase,
  type Diagnostic,
  type LeanType,
  type RuntimeStateMap,
  type RuntimeValue,
  type SpecGraph,
  type VerificationResult
} from '@leanui/core';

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

export function verifyGraph(graph: Pick<SpecGraph, 'nodes' | 'edges'>): VerificationResult {
  const diagnostics: Diagnostic[] = [];
  const invalidEdgeIds = new Set<string>();
  const invalidNodeIds = new Set<string>();

  const states = getNodesByKind(graph.nodes, 'state');
  const computeds = getNodesByKind(graph.nodes, 'computed');
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const views = graph.nodes.filter((n) => n.category === 'view');

  // 1. Duplicate & invalid Lean identifiers in ViewModel, Actions, and Invariants
  const vmSymbolCounts = new Map<string, number>();
  const symbolTypes: Record<string, LeanType> = {};

  [...states, ...computeds].forEach((n) => {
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
    symbolTypes[name] = n.leanType;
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
      const dup = [...states, ...computeds].find((n) => n.name === name);
      diagnostics.push({
        severity: 'error',
        code: 'LEAN002',
        nodeId: dup ? dup.id : null,
        message: `duplicate declaration 'ViewModel.${name}' (${cnt} definitions found)`
      });
      if (dup) invalidNodeIds.add(dup.id);
    }
  });

  // Collect input-bound state setters (which generate Action.set<Field> constructors)
  const inputBoundStates = new Map<string, { stateName: string; leanType: LeanType; ctor: string; inputNodeId: string }>();
  inputs.forEach((inp) => {
    const edge = getIncomingEdge(graph.edges, inp.id, 'value');
    if (edge) {
      const src = getNodeById(graph.nodes, edge.fromNode);
      if (src && src.kind === 'state' && !inputBoundStates.has(src.name)) {
        inputBoundStates.set(src.name, {
          stateName: src.name,
          leanType: src.leanType,
          ctor: `set${toPascalCase(src.name)}`,
          inputNodeId: inp.id
        });
      }
    }
  });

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

    // Input.value two-way binding should come from a State node (not Computed)
    if (toNode.kind === 'input' && inPort.id === 'value' && fromNode.kind !== 'state' && isPortCompatible(outPort, inPort)) {
      diagnostics.push({
        severity: 'warning',
        code: 'BIND001',
        edgeId: edge.id,
        nodeId: toNode.id,
        message: `input '${toNode.name}.value' is bound to read-only '${fromNode.kind}' node '${fromNode.name}' (bind a State field for two-way editing)`
      });
    }
  });

  // 3. DAG Cycle Detection (Computed layer + View DOM layer)
  const { cycleNames } = getComputedEvaluationOrder(graph);
  cycleNames.forEach((cyc) => {
    diagnostics.push({
      severity: 'error',
      code: 'TERM001',
      message: `termination_by failed: cyclic dependency in Computed graph (${cyc})`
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

  // 4. Expression Parsing & Type Inference for Computed, Action, Invariant
  computeds.forEach((c) => {
    try {
      const ast = ExprEngine.parse(c.expr);
      const errs: string[] = [];
      const inferred = ExprEngine.inferType(ast, symbolTypes, errs);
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

  const stateByName = new Map(states.map((s) => [s.name, s]));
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
        if (!targetState) {
          diagnostics.push({
            severity: 'error',
            code: 'ACT002',
            nodeId: a.id,
            message: `in Action '${a.name}': unknown state field '${field}' in assignment`
          });
          invalidNodeIds.add(a.id);
          return;
        }
        const errs: string[] = [];
        const inferred = ExprEngine.inferType(ast, symbolTypes, errs);
        errs.forEach((msg) => {
          diagnostics.push({ severity: 'error', code: 'EXPR002', nodeId: a.id, message: `in Action '${a.name}': ${msg}` });
          invalidNodeIds.add(a.id);
        });
        if (inferred !== 'Unknown' && inferred !== targetState.leanType && !(inferred === 'Nat' && targetState.leanType === 'Int')) {
          diagnostics.push({
            severity: 'error',
            code: 'TYPE004',
            nodeId: a.id,
            message: `in Action '${a.name}': cannot assign '${inferred}' to State '${field} : ${targetState.leanType}'`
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

  invariants.forEach((inv) => {
    try {
      const ast = ExprEngine.parse(inv.expr);
      const errs: string[] = [];
      const inferred = ExprEngine.inferType(ast, symbolTypes, errs);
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

      const holdsInit = Boolean(ExprEngine.evaluate(ast, initEnv));
      if (!holdsInit) {
        diagnostics.push({
          severity: 'error',
          code: 'PROOF001',
          nodeId: inv.id,
          message: `theorem init_preserves_inv failed: Invariant '${inv.name}' (${inv.expr}) is FALSE on initState`
        });
        invalidNodeIds.add(inv.id);
      } else {
        // 5a. Probe explicit Actions
        let counterexample: { action: string; state: RuntimeStateMap } | null = null;
        for (const act of actions) {
          let probe: RuntimeStateMap = { ...initState };
          for (let step = 0; step < 12; step++) {
            probe = applyActionToState(graph, act, probe);
            const probeEnv = evaluateFullEnv(graph, probe);
            if (!ExprEngine.evaluate(ast, probeEnv)) {
              counterexample = { action: act.name, state: probe };
              break;
            }
          }
          if (counterexample) break;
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

        // 5b. Probe Input two-way state setters (Action.set<Field>)
        for (const setter of inputBoundStates.values()) {
          let setterCounterexample: RuntimeStateMap | null = null;
          for (const probeVal of getBoundaryProbeValues(setter.leanType)) {
            const probe: RuntimeStateMap = { ...initState, [setter.stateName]: probeVal };
            const probeEnv = evaluateFullEnv(graph, probe);
            if (!ExprEngine.evaluate(ast, probeEnv)) {
              setterCounterexample = probe;
              break;
            }
          }
          if (setterCounterexample) {
            diagnostics.push({
              severity: 'error',
              code: 'PROOF003',
              nodeId: inv.id,
              message: `theorem step_preserves_inv counterexample: input setter Action.${setter.ctor} violates '${inv.name}' (state: ${JSON.stringify(setterCounterexample)})`
            });
            invalidNodeIds.add(inv.id);
            invalidNodeIds.add(setter.inputNodeId);
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      diagnostics.push({ severity: 'error', code: 'SYNTAX03', nodeId: inv.id, message: `parse error in Invariant '${inv.name}': ${message}` });
      invalidNodeIds.add(inv.id);
    }
  });

  // 6. Orphan View Node Warnings
  const hasParentEdge = new Set(graph.edges.filter((e) => e.toPort === 'parent').map((e) => e.toNode));
  views.forEach((v) => {
    if (v.kind !== 'container' && !hasParentEdge.has(v.id)) {
      diagnostics.push({
        severity: 'warning',
        code: 'VIEW001',
        nodeId: v.id,
        message: `orphan VNode '${v.name}' (<${v.kind}>) is not connected to a parent Container`
      });
    }
  });

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  if (errorCount === 0) {
    diagnostics.unshift({
      severity: 'info',
      code: 'OK',
      message: `Lean 4 typecheck passed • ${states.length} State, ${computeds.length} Computed, ${actions.length} Actions, ${invariants.length} Invariants verified`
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
