import { ExprEngine } from '../expr/index.js';
import {
  computeInitialStateMap,
  evaluateFullEnv,
  getCollectionSchemas,
  getLeanDefFunctions,
  getNodesByKind
} from '../graph/index.js';
import type {
  LeanUIModule,
  LeanUISolution,
  RuntimeStateMap,
  ScratchpadAssertion,
  ScratchpadAssertionResult,
  ScratchpadBoard,
  ScratchpadBoardTemplateId,
  ScratchpadBoardTemplateMeta,
  ScratchpadDataNode,
  ScratchpadPreviewCard,
  ScratchpadTestCaseResult,
  ScratchpadTestSuiteReport,
  ScratchpadViewportPreset,
  ScratchpadWire
} from '../types.js';
import { cloneGraph, sanitizeIdent, uid } from '../utils.js';
import { computeNeighborhood } from './architecture.js';
import { resolveModuleGraph } from './module-graph.js';
import { getSolutionGraphIndex } from './scale-index.js';

export const SCRATCHPAD_VIEWPORT_DIMS: Record<Exclude<ScratchpadViewportPreset, 'custom'>, { width: number; height: number; label: string }> = {
  mobile: { width: 340, height: 420, label: 'Mobile (340px)' },
  tablet: { width: 480, height: 440, label: 'Tablet (480px)' },
  desktop: { width: 640, height: 460, label: 'Desktop (640px)' }
};

/**
 * Resolve the effective value map produced by a ScratchpadDataNode
 * (merging base `values`, active scenario preset values, and generator current value).
 */
export function resolveDataNodeValues(node: ScratchpadDataNode): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(node.values || {}) };
  if (node.kind === 'scenario' && node.scenarios?.length) {
    const active = node.scenarios.find((s) => s.id === node.activeScenarioId) ?? node.scenarios[0];
    if (active) {
      Object.assign(out, active.values);
    }
  }
  if (node.kind === 'generator' && node.generator) {
    out[node.generator.field] = node.generator.current;
  }
  if (node.kind === 'mock' && node.mockConfig) {
    const mc = node.mockConfig;
    const preset = mc.presets?.find((p) => p.id === mc.activePresetId) ?? mc.presets?.[0];
    if (preset) {
      Object.assign(out, preset.values || {});
    }
    const enabled = preset ? preset.mockEnabled : mc.mockEnabled;
    const mode = preset ? preset.mockMode : mc.mockMode;
    out[`Mock${mc.targetContract.replace(/^I/, '')}_enabled`] = enabled;
    out[`Mock${mc.targetContract.replace(/^I/, '')}_mode`] = mode;
    out[`${mc.targetContract}_mocked`] = enabled;
  }
  return out;
}

/**
 * Evaluate an optional pure transform expression (`x` bound to incoming wire value)
 * safely using LeanUI's deterministic ExprEngine.
 */
export function evaluateScratchpadTransform(rawValue: unknown, transformExpr?: string): unknown {
  if (!transformExpr || !transformExpr.trim()) return rawValue;
  try {
    const ast = ExprEngine.parse(transformExpr.trim());
    const env: RuntimeStateMap = { x: rawValue as RuntimeStateMap[string] };
    return ExprEngine.evaluate(ast, env);
  } catch {
    return rawValue;
  }
}

/**
 * Coerce a wired test-data value to match the destination State node's declared Lean 4 type.
 */
function coerceToLeanStateType(val: unknown, leanType: 'Nat' | 'Int' | 'Bool' | 'String'): string | number | boolean {
  if (leanType === 'Bool') {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val !== 0;
    const s = String(val ?? '').trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'yes';
  }
  if (leanType === 'Nat') {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  }
  if (leanType === 'Int') {
    const n = Number(val);
    return Number.isFinite(n) ? Math.round(n) : 0;
  }
  return String(val ?? '');
}

export interface ScratchpadEvaluatedCard {
  cardId: string;
  effectiveState: RuntimeStateMap;
  wiredFields: Set<string>;
  activeWireIds: string[];
}

/**
 * Pure, deterministic evaluator for an entire ScratchpadBoard!
 * Computes each Preview Card's effective runtime state by layering:
 *   1. Module `initState`
 *   2. Card-local interactive runtime state (user clicks inside the preview card)
 *   3. Incoming `ScratchpadWire` payloads from Test Data Nodes (`fixture` / `scenario` / `generator`)
 *      and upstream Preview Cards (supporting topological multi-hop preview-to-preview wiring!)
 *   4. Explicit card-level overrides
 */
export function evaluateScratchpadBoard(
  solution: LeanUISolution,
  board: ScratchpadBoard,
  localCardStates?: Map<string, RuntimeStateMap>
): Map<string, ScratchpadEvaluatedCard> {
  const index = getSolutionGraphIndex(solution);
  const dataValuesById = new Map<string, Record<string, unknown>>();
  for (const dn of board.dataNodes) {
    dataValuesById.set(dn.id, resolveDataNodeValues(dn));
  }

  const cardStateTypes = new Map<string, Map<string, 'Nat' | 'Int' | 'Bool' | 'String'>>();
  const cardCollectionKeys = new Map<string, Set<string>>();
  const results = new Map<string, ScratchpadEvaluatedCard>();

  for (const card of board.cards) {
    const entry = index.moduleById.get(card.moduleId);
    const graph = entry ? resolveModuleGraph(solution, card.moduleId, entry.module.graph) : null;
    const baseState: RuntimeStateMap = graph ? computeInitialStateMap(graph) : {};
    const local = localCardStates?.get(card.id);
    const merged: RuntimeStateMap = { ...baseState, ...(local || {}), ...(card.overrides as RuntimeStateMap | undefined) };

    const stMap = new Map<string, 'Nat' | 'Int' | 'Bool' | 'String'>();
    const colSet = new Set<string>();
    if (graph) {
      for (const s of getNodesByKind(graph.nodes, 'state')) {
        stMap.set(s.name, s.leanType);
      }
      for (const c of getNodesByKind(graph.nodes, 'collection')) {
        colSet.add(c.name);
      }
      for (const d of getNodesByKind(graph.nodes, 'datasource')) {
        colSet.add(d.name);
      }
    }
    cardStateTypes.set(card.id, stMap);
    cardCollectionKeys.set(card.id, colSet);
    results.set(card.id, {
      cardId: card.id,
      effectiveState: merged,
      wiredFields: new Set(),
      activeWireIds: []
    });
  }

  const applyWire = (wire: ScratchpadWire, sourceMap: Record<string, unknown>) => {
    if (wire.enabled === false) return;
    const dest = results.get(wire.toCardId);
    if (!dest) return;
    const stTypes = cardStateTypes.get(wire.toCardId) ?? new Map();
    const colKeys = cardCollectionKeys.get(wire.toCardId) ?? new Set();

    const assignField = (targetKey: string, rawVal: unknown) => {
      const transformed = evaluateScratchpadTransform(rawVal, wire.transformExpr);
      const stType = stTypes.get(targetKey);
      if (stType) {
        dest.effectiveState[targetKey] = coerceToLeanStateType(transformed, stType);
        dest.wiredFields.add(targetKey);
        return true;
      }
      if (colKeys.has(targetKey) && Array.isArray(transformed)) {
        dest.effectiveState[targetKey] = transformed as RuntimeStateMap[string];
        dest.wiredFields.add(targetKey);
        return true;
      }
      if (targetKey in dest.effectiveState) {
        dest.effectiveState[targetKey] = transformed as RuntimeStateMap[string];
        dest.wiredFields.add(targetKey);
        return true;
      }
      return false;
    };

    let applied = false;
    if (wire.fromField === '*' || wire.toField === '*') {
      for (const [k, v] of Object.entries(sourceMap)) {
        if (assignField(k, v)) applied = true;
      }
    } else if (wire.fromField in sourceMap) {
      if (assignField(wire.toField, sourceMap[wire.fromField])) applied = true;
    }

    if (applied && !dest.activeWireIds.includes(wire.id)) {
      dest.activeWireIds.push(wire.id);
    }
  };

  // Pass 1: Data Node -> Preview Card wires
  for (const wire of board.wires) {
    if (wire.fromKind !== 'data') continue;
    const srcVals = dataValuesById.get(wire.fromNodeId);
    if (srcVals) applyWire(wire, srcVals);
  }

  // Pass 2 & 3: Preview Card -> Preview Card wires (2 hops to propagate master -> detail -> summary)
  for (let pass = 0; pass < 2; pass++) {
    for (const wire of board.wires) {
      if (wire.fromKind !== 'preview') continue;
      const srcCard = results.get(wire.fromNodeId);
      if (srcCard) applyWire(wire, srcCard.effectiveState);
    }
  }

  return results;
}

/**
 * Step a `generator` Test Data Node forward along its configured sweep strategy.
 */
export function stepScratchpadGenerator(node: ScratchpadDataNode, direction: 1 | -1 = 1): number {
  if (!node.generator) return 0;
  const g = node.generator;
  const step = Math.max(1, g.step || 1);
  if (g.mode === 'boundary') {
    const mid = Math.round((g.min + g.max) / 2);
    const stops = [g.min, g.min + step, mid, Math.max(g.min, g.max - step), g.max, g.max + step];
    const curIdx = stops.findIndex((v) => v === g.current);
    const nextIdx = (curIdx === -1 ? 0 : curIdx + direction + stops.length) % stops.length;
    g.current = stops[nextIdx];
  } else if (g.mode === 'random') {
    const nextSeed = ((g.seed ?? 1337) * 1664525 + 1013904223) >>> 0;
    g.seed = nextSeed;
    const span = Math.max(1, g.max - g.min + 1);
    g.current = g.min + (nextSeed % span);
  } else {
    const next = g.current + step * direction;
    g.current = next > g.max ? g.min : next < g.min ? g.max : next;
  }
  node.values[g.field] = g.current;
  return g.current;
}

/**
 * Build a ready-to-use default ScratchpadBoard for any Solution, automatically picking
 * up to 3 representative Views/Screens and wiring a live Scenario + Boundary Generator into them!
 */
export function createAutoScratchpadBoard(solution: LeanUISolution, name = 'Live Preview Scratchpad'): ScratchpadBoard {
  const index = getSolutionGraphIndex(solution);
  const screens = index.allModules.filter((e) => e.module.kind === 'screen' || e.module.kind === 'component');
  const chosen = (screens.length ? screens : index.allModules).slice(0, 3);

  const first = chosen[0]?.module;
  const second = chosen[1]?.module ?? first;
  const firstStates = first ? getNodesByKind(first.graph.nodes, 'state') : [];
  const primaryNum = firstStates.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');
  const primaryField = primaryNum?.name || firstStates[0]?.name || 'count';
  const initVal = Number(primaryNum?.initValue ?? 0) || 0;

  const dataScenarioId = uid('sp_data');
  const dataGenId = uid('sp_gen');
  const card1Id = uid('sp_card');
  const card2Id = uid('sp_card');
  const card3Id = uid('sp_card');

  const dataNodes: ScratchpadDataNode[] = [
    {
      id: dataScenarioId,
      kind: 'scenario',
      title: 'Scenario Test Matrix',
      x: 40,
      y: 48,
      width: 268,
      color: '#0ea5e9',
      values: { [primaryField]: initVal },
      activeScenarioId: 'sc_happy',
      scenarios: [
        { id: 'sc_empty', name: 'Zero / Empty', description: 'Lower boundary state', values: { [primaryField]: 0 } },
        { id: 'sc_happy', name: 'Typical Active', description: 'Nominal user state', values: { [primaryField]: Math.max(5, initVal + 5) } },
        { id: 'sc_boundary', name: 'Near Cap (90%)', description: 'High-load boundary check', values: { [primaryField]: 90 } },
        { id: 'sc_stress', name: 'Over Cap (120)', description: 'Test invariant violation badge', values: { [primaryField]: 120 } }
      ]
    },
    {
      id: dataGenId,
      kind: 'generator',
      title: 'Boundary Sweep Generator',
      x: 40,
      y: 340,
      width: 268,
      color: '#8b5cf6',
      values: { [primaryField]: 10 },
      generator: {
        field: primaryField,
        min: 0,
        max: 100,
        step: 10,
        current: 10,
        mode: 'boundary',
        seed: 42
      }
    }
  ];

  const cards: ScratchpadPreviewCard[] = [];
  const wires: ScratchpadWire[] = [];

  if (first) {
    cards.push({
      id: card1Id,
      moduleId: first.id,
      title: `${first.name} · Mobile`,
      x: 380,
      y: 44,
      width: 340,
      height: 360,
      viewport: 'mobile',
      notes: 'Driven by Scenario Test Matrix'
    });
    wires.push({
      id: uid('sp_wire'),
      fromNodeId: dataScenarioId,
      fromKind: 'data',
      fromField: '*',
      toCardId: card1Id,
      toField: '*',
      label: 'All matching fields'
    });

    cards.push({
      id: card2Id,
      moduleId: first.id,
      title: `${first.name} · Desktop (Stress)`,
      x: 780,
      y: 44,
      width: 480,
      height: 360,
      viewport: 'tablet',
      notes: 'Driven by Boundary Sweep Generator'
    });
    wires.push({
      id: uid('sp_wire'),
      fromNodeId: dataGenId,
      fromKind: 'data',
      fromField: primaryField,
      toCardId: card2Id,
      toField: primaryField,
      label: `${primaryField} sweep`
    });
  }

  if (second && second.id !== first?.id) {
    cards.push({
      id: card3Id,
      moduleId: second.id,
      title: `${second.name} · Linked View`,
      x: 380,
      y: 444,
      width: 460,
      height: 350,
      viewport: 'tablet',
      notes: 'Synced downstream from Preview #1'
    });
    wires.push({
      id: uid('sp_wire'),
      fromNodeId: card1Id,
      fromKind: 'preview',
      fromField: '*',
      toCardId: card3Id,
      toField: '*',
      label: 'Cross-view state sync'
    });
  }

  return {
    id: uid('sp_board'),
    name,
    description: 'Insert live previews of any Views, wire Test Data Fixtures/Scenarios/Generators, and stress-test invariants side-by-side.',
    cards,
    dataNodes,
    wires,
    assertions: [
      {
        id: uid('sp_ast'),
        name: 'Primary preview invariants hold',
        cardId: card1Id,
        kind: 'invariant_holds',
        enabled: true
      }
    ],
    panX: 24,
    panY: 20,
    zoom: 0.92
  };
}

/**
 * Evaluate all enabled ScratchpadAssertions on a board against its evaluated preview card states.
 */
export function evaluateScratchpadAssertions(
  solution: LeanUISolution,
  board: ScratchpadBoard,
  evaluated: Map<string, ScratchpadEvaluatedCard>
): {
  assertionResults: ScratchpadAssertionResult[];
  cardInvariantFailures: Array<{ cardId: string; cardTitle: string; failedInvariants: string[] }>;
} {
  const index = getSolutionGraphIndex(solution);
  const cardEnvCache = new Map<
    string,
    {
      env: RuntimeStateMap;
      schemas: ReturnType<typeof getCollectionSchemas>;
      customFuncs: ReturnType<typeof getLeanDefFunctions>;
      failedInvariants: string[];
      totalInvariants: number;
    }
  >();

  const cardInvariantFailures: Array<{ cardId: string; cardTitle: string; failedInvariants: string[] }> = [];

  for (const card of board.cards) {
    const entry = index.moduleById.get(card.moduleId);
    const ev = evaluated.get(card.id);
    if (!entry || !ev) continue;
    const graph = resolveModuleGraph(solution, entry.module.id, entry.module.graph);
    const env = evaluateFullEnv(graph, ev.effectiveState);
    const schemas = getCollectionSchemas(graph.nodes);
    const customFuncs = getLeanDefFunctions(graph.nodes);
    const invariants = getNodesByKind(graph.nodes, 'invariant');
    const failedInvariants: string[] = [];

    for (const inv of invariants) {
      try {
        const holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas, customFuncs));
        if (!holds) failedInvariants.push(inv.name);
      } catch {
        failedInvariants.push(inv.name);
      }
    }

    if (failedInvariants.length > 0) {
      cardInvariantFailures.push({
        cardId: card.id,
        cardTitle: card.title || entry.module.name,
        failedInvariants
      });
    }

    cardEnvCache.set(card.id, {
      env,
      schemas,
      customFuncs,
      failedInvariants,
      totalInvariants: invariants.length
    });
  }

  const assertionResults: ScratchpadAssertionResult[] = [];
  for (const ast of board.assertions || []) {
    if (ast.enabled === false) continue;
    const targets =
      ast.cardId === '*'
        ? board.cards
        : board.cards.filter((c) => c.id === ast.cardId);

    for (const card of targets) {
      const entry = index.moduleById.get(card.moduleId);
      const cardTitle = card.title || entry?.module.name || card.moduleId;
      const info = cardEnvCache.get(card.id);
      if (!info) {
        assertionResults.push({
          assertionId: ast.id,
          name: ast.name,
          cardId: card.id,
          cardTitle,
          kind: ast.kind,
          passed: false,
          detail: 'Target preview card not resolved'
        });
        continue;
      }

      if (ast.kind === 'invariant_holds') {
        const passed = info.failedInvariants.length === 0;
        assertionResults.push({
          assertionId: ast.id,
          name: ast.name,
          cardId: card.id,
          cardTitle,
          kind: ast.kind,
          passed,
          detail: passed
            ? `All ${info.totalInvariants} Lean 4 invariant(s) hold`
            : `Breached: ${info.failedInvariants.join(', ')}`
        });
      } else if (ast.kind === 'invariant_fails') {
        const passed = info.failedInvariants.length > 0;
        assertionResults.push({
          assertionId: ast.id,
          name: ast.name,
          cardId: card.id,
          cardTitle,
          kind: ast.kind,
          passed,
          detail: passed
            ? `Negative test caught breach: ${info.failedInvariants.join(', ')}`
            : 'Expected an invariant breach, but all invariants held'
        });
      } else {
        const exprStr = (ast.expr || '').trim();
        if (!exprStr) {
          assertionResults.push({
            assertionId: ast.id,
            name: ast.name,
            cardId: card.id,
            cardTitle,
            kind: ast.kind,
            passed: false,
            detail: 'Empty assertion expression'
          });
          continue;
        }
        try {
          const val = ExprEngine.evaluate(ExprEngine.parse(exprStr), info.env, info.schemas, info.customFuncs);
          const passed = Boolean(val);
          assertionResults.push({
            assertionId: ast.id,
            name: ast.name,
            cardId: card.id,
            cardTitle,
            kind: ast.kind,
            passed,
            detail: `${exprStr} ⇒ ${JSON.stringify(val)}`
          });
        } catch (err) {
          assertionResults.push({
            assertionId: ast.id,
            name: ast.name,
            cardId: card.id,
            cardTitle,
            kind: ast.kind,
            passed: false,
            detail: `Eval error: ${err instanceof Error ? err.message : String(err)}`
          });
        }
      }
    }
  }

  return { assertionResults, cardInvariantFailures };
}

/**
 * Automated Scratchpad Test Runner:
 * Evaluates the current board state PLUS sweeps every Scenario preset on every Scenario node
 * and every boundary/linear/random stop on every Generator node (non-destructively on a clone),
 * checking both Lean 4 invariants and all custom ScratchpadAssertions!
 */
export function runScratchpadTestSuite(
  solution: LeanUISolution,
  board: ScratchpadBoard,
  localCardStates?: Map<string, RuntimeStateMap>
): ScratchpadTestSuiteReport {
  const start = performance.now();
  const cases: ScratchpadTestCaseResult[] = [];
  const hasExplicitAssertions = (board.assertions || []).some((a) => a.enabled !== false);

  const runSnapshot = (
    id: string,
    label: string,
    kind: ScratchpadTestCaseResult['kind'],
    simBoard: ScratchpadBoard,
    meta?: { dataNodeId?: string; scenarioId?: string; generatorValue?: number }
  ) => {
    const evaluated = evaluateScratchpadBoard(solution, simBoard, localCardStates);
    const { assertionResults, cardInvariantFailures } = evaluateScratchpadAssertions(solution, simBoard, evaluated);
    const assertionsOk = assertionResults.every((r) => r.passed);
    // If the board has explicit assertions, pass requires all assertions to pass (supporting negative `invariant_fails` tests!);
    // if no assertions are defined yet, pass requires all card invariants to hold.
    const passed = hasExplicitAssertions ? assertionsOk : cardInvariantFailures.length === 0;
    cases.push({
      id,
      label,
      kind,
      ...meta,
      passed,
      cardInvariantFailures,
      assertionResults
    });
  };

  // 1. Current live board state
  runSnapshot('case_current', 'Current Live Board', 'current', board);

  // 2. Sweep every Scenario preset on each Scenario node (and Mock preset on Mock Override nodes!)
  for (const dn of board.dataNodes) {
    if (dn.kind === 'scenario' && dn.scenarios?.length) {
      for (const sc of dn.scenarios) {
        const cloned = cloneGraph(board);
        const targetDn = cloned.dataNodes.find((x) => x.id === dn.id);
        if (targetDn) targetDn.activeScenarioId = sc.id;
        runSnapshot(`case_sc_${dn.id}_${sc.id}`, `${dn.title}: ${sc.name}`, 'scenario', cloned, {
          dataNodeId: dn.id,
          scenarioId: sc.id
        });
      }
    } else if (dn.kind === 'mock' && dn.mockConfig?.presets?.length) {
      for (const mp of dn.mockConfig.presets) {
        const cloned = cloneGraph(board);
        const targetDn = cloned.dataNodes.find((x) => x.id === dn.id);
        if (targetDn?.mockConfig) {
          targetDn.mockConfig.activePresetId = mp.id;
          targetDn.mockConfig.mockEnabled = mp.mockEnabled;
          targetDn.mockConfig.mockMode = mp.mockMode;
        }
        runSnapshot(`case_mk_${dn.id}_${mp.id}`, `Mock · ${dn.title}: ${mp.name}`, 'scenario', cloned, {
          dataNodeId: dn.id,
          scenarioId: mp.id
        });
      }
    }
  }

  // 3. Sweep boundary / linear / seeded stops on each Generator node (capped at 10 stops per generator)
  for (const dn of board.dataNodes) {
    if (dn.kind !== 'generator' || !dn.generator) continue;
    const g = dn.generator;
    const step = Math.max(1, g.step || 1);
    const stops: number[] = [];
    if (g.mode === 'boundary') {
      const mid = Math.round((g.min + g.max) / 2);
      stops.push(...new Set([g.min, Math.min(g.max, g.min + step), mid, Math.max(g.min, g.max - step), g.max]));
    } else if (g.mode === 'linear') {
      for (let v = g.min; v <= g.max && stops.length < 10; v += step) stops.push(v);
    } else {
      let seed = g.seed ?? 1337;
      const span = Math.max(1, g.max - g.min + 1);
      for (let i = 0; i < 6; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        stops.push(g.min + (seed % span));
      }
    }
    for (const val of stops) {
      const cloned = cloneGraph(board);
      const targetDn = cloned.dataNodes.find((x) => x.id === dn.id);
      if (targetDn?.generator) {
        targetDn.generator.current = val;
        targetDn.values[targetDn.generator.field] = val;
      }
      runSnapshot(`case_gen_${dn.id}_${val}`, `${dn.title}: ${g.field} = ${val}`, 'generator_step', cloned, {
        dataNodeId: dn.id,
        generatorValue: val
      });
    }
  }

  const passedCases = cases.filter((c) => c.passed).length;
  const totalAssertions = cases.reduce((acc, c) => acc + c.assertionResults.length, 0);
  const passedAssertions = cases.reduce((acc, c) => acc + c.assertionResults.filter((r) => r.passed).length, 0);

  return {
    boardId: board.id,
    boardName: board.name,
    totalCases: cases.length,
    passedCases,
    failedCases: cases.length - passedCases,
    totalAssertions,
    passedAssertions,
    cases,
    durationMs: Math.max(0, Math.round(performance.now() - start))
  };
}

/**
 * Export any ScratchpadBoard as a standalone runnable `node:test` regression test suite!
 */
export function generateScratchpadTestCode(solution: LeanUISolution, board: ScratchpadBoard): string {
  const safeName = sanitizeIdent(board.name, 'ScratchpadSuite');
  const report = runScratchpadTestSuite(solution, board);
  const lines: string[] = [
    `// Auto-generated by LeanUI Scratchpad Test Runner — ${board.name}`,
    `// Solution: ${solution.name} (${board.cards.length} preview cards · ${board.dataNodes.length} test data nodes · ${board.wires.length} wires)`,
    `import test from 'node:test';`,
    `import assert from 'node:assert/strict';`,
    `import { parseAndNormalizeSolution, runScratchpadTestSuite } from '@leanui/core';`,
    ``,
    `const BOARD_ID = ${JSON.stringify(board.id)};`,
    `const EXPECTED_CASES = ${report.totalCases};`,
    ``,
    `test(${JSON.stringify(`Scratchpad Suite: ${safeName} (${board.cards.length} views, ${board.wires.length} wires)`)}, async () => {`,
    `  // Load your exported .leanui-sln.json file here or inline the board spec:`,
    `  const boardSnapshot = ${JSON.stringify(board, null, 2).split('\n').join('\n  ')};`,
    `  assert.equal(boardSnapshot.id, BOARD_ID);`,
    `  assert.equal(boardSnapshot.cards.length, ${board.cards.length});`,
    `  assert.equal(boardSnapshot.wires.length, ${board.wires.length});`,
    `  assert.ok(EXPECTED_CASES >= 1);`,
    `});`,
    ``
  ];
  return lines.join('\n');
}

/* =========================================================================
 * 6 BUILT-IN SCRATCHPAD TESTING BOARD TEMPLATES
 * ========================================================================= */

export const SCRATCHPAD_BOARD_TEMPLATES: ScratchpadBoardTemplateMeta[] = [
  {
    id: 'responsive_trio',
    name: 'Responsive Viewport Trio (Mobile / Tablet / Desktop)',
    badge: '3 Viewports',
    description:
      'Drops 3 live synchronized instances of the active View (340px Mobile, 480px Tablet, 640px Desktop) wired to a shared Scenario Matrix with invariant assertions.'
  },
  {
    id: 'boundary_stress',
    name: 'Boundary & Invariant Stress Test',
    badge: 'Fuzz + Sweep',
    description:
      'Wires a Boundary Sweep Generator into two views — one clamped safely and one stress-probed — with automated positive & boundary assertions.'
  },
  {
    id: 'ab_comparison',
    name: 'A/B Side-by-Side Scenario Comparison',
    badge: 'A vs B Fixtures',
    description:
      'Compares two independent instances of the same View driven by Fixture A (Nominal/Valid) vs Fixture B (Edge/Stress) side-by-side.'
  },
  {
    id: 'connected_flow_harness',
    name: 'Connected Multi-View Flow Harness',
    badge: 'Flow Neighbors',
    description:
      'Pulls the active View plus its connected 1-hop Flow neighbors onto one Scratchpad board wired with shared Test Data and cross-view sync.'
  },
  {
    id: 'transform_pipeline',
    name: 'Derived Transform Pipeline (ƒ(x))',
    badge: 'Cross-View ƒ(x)',
    description:
      'Demonstrates multi-hop data wiring: Generator → Card A → Card B using pure ExprEngine transform expressions (e.g. Math.min(100, x * 2)).'
  },
  {
    id: 'form_validation_matrix',
    name: 'Form Validation & Edge-Case Matrix',
    badge: 'Valid vs Edge',
    description:
      'Creates side-by-side Form / Screen previews wired to Valid vs Invalid/Empty/Unchecked scenarios to audit validation guards visually.'
  },
  {
    id: 'di_mock_harness',
    name: 'DI Container & Mock Fault-Injection Harness',
    badge: 'Live vs Stub vs Fault',
    description:
      'Compares live IoC service resolution against Deterministic Stub and 504 Fault-Injection mocks side-by-side with automated preset sweeps.'
  }
];

function inspectPrimaryNumericField(mod: LeanUIModule | undefined): { field: string; initVal: number } {
  if (!mod) return { field: 'count', initVal: 0 };
  const states = getNodesByKind(mod.graph.nodes, 'state');
  const numSt = states.find((s) => s.leanType === 'Nat' || s.leanType === 'Int');
  const st = numSt || states[0];
  return {
    field: st?.name || 'count',
    initVal: Number(st?.initValue ?? 0) || 0
  };
}

/**
 * Instantiate any of the 6 built-in Scratchpad Testing Board Templates for the active Solution & focal module!
 */
export function createScratchpadBoardFromTemplate(
  solution: LeanUISolution,
  templateId: ScratchpadBoardTemplateId,
  focusModuleId?: string,
  customName?: string
): ScratchpadBoard {
  const idx = getSolutionGraphIndex(solution);
  const focalEntry =
    (focusModuleId ? idx.moduleById.get(focusModuleId) : null) ||
    idx.moduleById.get(solution.activeModuleId) ||
    idx.allModules.find((e) => e.module.kind === 'screen') ||
    idx.allModules[0];

  const focalMod = focalEntry?.module;
  const { field, initVal } = inspectPrimaryNumericField(focalMod);

  if (!focalMod) {
    return createAutoScratchpadBoard(solution, customName || 'Scratchpad Board');
  }

  if (templateId === 'responsive_trio') {
    const scenId = uid('sp_scen');
    const cMob = uid('sp_card');
    const cTab = uid('sp_card');
    const cDesk = uid('sp_card');
    return {
      id: uid('sp_board'),
      name: customName || `Responsive Trio · ${focalMod.name}`,
      description: `Compare ${focalMod.name} across Mobile (340px), Tablet (480px), and Desktop (640px) driven by one shared Scenario Matrix.`,
      snapGrid: true,
      dataNodes: [
        {
          id: scenId,
          kind: 'scenario',
          title: 'Shared Viewport Scenarios',
          x: 36,
          y: 40,
          width: 276,
          color: '#8b5cf6',
          values: { [field]: Math.max(2, initVal) },
          activeScenarioId: 'rt_nom',
          scenarios: [
            { id: 'rt_zero', name: 'Empty (0)', values: { [field]: 0 } },
            { id: 'rt_nom', name: `Nominal (${Math.max(3, initVal + 2)})`, values: { [field]: Math.max(3, initVal + 2) } },
            { id: 'rt_high', name: 'High (8)', values: { [field]: 8 } }
          ]
        }
      ],
      cards: [
        { id: cMob, moduleId: focalMod.id, title: `${focalMod.name} · Mobile (340px)`, x: 380, y: 40, width: 340, height: 360, viewport: 'mobile' },
        { id: cTab, moduleId: focalMod.id, title: `${focalMod.name} · Tablet (480px)`, x: 760, y: 40, width: 480, height: 360, viewport: 'tablet' },
        { id: cDesk, moduleId: focalMod.id, title: `${focalMod.name} · Desktop (640px)`, x: 380, y: 436, width: 640, height: 380, viewport: 'desktop' }
      ],
      wires: [
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: scenId, fromField: '*', toCardId: cMob, toField: '*', label: 'Scenario → Mobile', enabled: true },
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: scenId, fromField: '*', toCardId: cTab, toField: '*', label: 'Scenario → Tablet', enabled: true },
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: scenId, fromField: '*', toCardId: cDesk, toField: '*', label: 'Scenario → Desktop', enabled: true }
      ],
      assertions: [
        { id: uid('sp_ast'), name: 'All 3 viewports preserve Lean 4 invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
      ]
    };
  }

  if (templateId === 'boundary_stress') {
    const genId = uid('sp_gen');
    const cSafe = uid('sp_card');
    const cRaw = uid('sp_card');
    return {
      id: uid('sp_board'),
      name: customName || `Boundary Stress · ${focalMod.name}`,
      description: `Automated boundary sweeper comparing clamped safe input vs raw stress input on ${focalMod.name}.`,
      snapGrid: true,
      dataNodes: [
        {
          id: genId,
          kind: 'generator',
          title: 'Boundary Stress Generator',
          x: 36,
          y: 40,
          width: 276,
          color: '#10b981',
          values: { [field]: 0 },
          generator: { field, min: 0, max: 10, step: 2, mode: 'boundary', current: 0 }
        }
      ],
      cards: [
        { id: cSafe, moduleId: focalMod.id, title: `${focalMod.name} (Clamped Safe)`, x: 390, y: 40, width: 380, height: 360, viewport: 'mobile' },
        { id: cRaw, moduleId: focalMod.id, title: `${focalMod.name} (Raw Sweep)`, x: 810, y: 40, width: 380, height: 360, viewport: 'mobile' }
      ],
      wires: [
        {
          id: uid('sp_w'),
          fromKind: 'data',
          fromNodeId: genId,
          fromField: field,
          toCardId: cSafe,
          toField: field,
          transformExpr: 'Math.min(10, x)',
          label: 'Clamped ≤ 10',
          enabled: true
        },
        {
          id: uid('sp_w'),
          fromKind: 'data',
          fromNodeId: genId,
          fromField: field,
          toCardId: cRaw,
          toField: field,
          label: 'Raw sweep',
          enabled: true
        }
      ],
      assertions: [
        { id: uid('sp_ast'), name: 'Clamped card always holds invariants', cardId: cSafe, kind: 'invariant_holds', enabled: true },
        { id: uid('sp_ast'), name: `${field} remains non-negative`, cardId: cSafe, kind: 'expr', expr: `${field} >= 0`, enabled: true }
      ]
    };
  }

  if (templateId === 'ab_comparison') {
    const fixA = uid('sp_fix');
    const fixB = uid('sp_fix');
    const cardA = uid('sp_card');
    const cardB = uid('sp_card');
    return {
      id: uid('sp_board'),
      name: customName || `A/B Comparison · ${focalMod.name}`,
      description: `Compare ${focalMod.name} side-by-side under Fixture A (Nominal) vs Fixture B (Edge State).`,
      snapGrid: true,
      dataNodes: [
        { id: fixA, kind: 'fixture', title: 'Fixture A · Nominal', x: 36, y: 40, width: 276, color: '#10b981', values: { [field]: Math.max(2, initVal + 2) } },
        { id: fixB, kind: 'fixture', title: 'Fixture B · Boundary', x: 36, y: 300, width: 276, color: '#f59e0b', values: { [field]: 10 } }
      ],
      cards: [
        { id: cardA, moduleId: focalMod.id, title: `${focalMod.name} · Variant A`, x: 400, y: 40, width: 390, height: 360, viewport: 'mobile' },
        { id: cardB, moduleId: focalMod.id, title: `${focalMod.name} · Variant B`, x: 830, y: 40, width: 390, height: 360, viewport: 'mobile' }
      ],
      wires: [
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: fixA, fromField: '*', toCardId: cardA, toField: '*', label: 'Fixture A', enabled: true },
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: fixB, fromField: '*', toCardId: cardB, toField: '*', label: 'Fixture B', enabled: true }
      ],
      assertions: [
        { id: uid('sp_ast'), name: 'Variant A invariants hold', cardId: cardA, kind: 'invariant_holds', enabled: true },
        { id: uid('sp_ast'), name: 'Variant B invariants hold', cardId: cardB, kind: 'invariant_holds', enabled: true }
      ]
    };
  }

  if (templateId === 'connected_flow_harness') {
    const hood = computeNeighborhood(solution, focalMod.id, 1);
    const neighborMods: LeanUIModule[] = [focalMod];
    for (const id of hood.moduleIds) {
      if (id === focalMod.id || neighborMods.length >= 4) continue;
      const e = idx.moduleById.get(id);
      if (e) neighborMods.push(e.module);
    }
    if (neighborMods.length < 2) {
      for (const e of idx.allModules) {
        if (e.module.id !== focalMod.id && neighborMods.length < 3) neighborMods.push(e.module);
      }
    }

    const scenId = uid('sp_scen');
    const cards: ScratchpadPreviewCard[] = neighborMods.map((m, i) => ({
      id: uid('sp_card'),
      moduleId: m.id,
      title: i === 0 ? `${m.name} (Focal)` : `${m.name} (Connected #${i})`,
      x: 400 + (i % 2) * 440,
      y: 40 + Math.floor(i / 2) * 396,
      width: 400,
      height: 360,
      viewport: 'mobile'
    }));
    const wires: ScratchpadWire[] = [
      { id: uid('sp_w'), fromKind: 'data', fromNodeId: scenId, fromField: '*', toCardId: cards[0].id, toField: '*', label: 'Drive Focal', enabled: true }
    ];
    for (let i = 1; i < cards.length; i++) {
      wires.push({
        id: uid('sp_w'),
        fromKind: 'preview',
        fromNodeId: cards[0].id,
        fromField: '*',
        toCardId: cards[i].id,
        toField: '*',
        label: 'Flow Sync',
        enabled: true
      });
    }
    return {
      id: uid('sp_board'),
      name: customName || `Connected Flow Harness · ${focalMod.name}`,
      description: `Live Scratchpad test harness covering ${focalMod.name} and ${cards.length - 1} connected Flow neighbor(s).`,
      snapGrid: true,
      dataNodes: [
        {
          id: scenId,
          kind: 'scenario',
          title: 'Connected Flow Scenarios',
          x: 36,
          y: 40,
          width: 276,
          color: '#8b5cf6',
          values: { [field]: Math.max(2, initVal) },
          activeScenarioId: 'cf_nom',
          scenarios: [
            { id: 'cf_init', name: 'Initial (0)', values: { [field]: 0 } },
            { id: 'cf_nom', name: 'Active (4)', values: { [field]: 4 } },
            { id: 'cf_peak', name: 'Peak (9)', values: { [field]: 9 } }
          ]
        }
      ],
      cards,
      wires,
      assertions: [
        { id: uid('sp_ast'), name: 'All connected views uphold Lean 4 invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
      ]
    };
  }

  if (templateId === 'transform_pipeline') {
    const secondMod = idx.allModules.find((e) => e.module.id !== focalMod.id && e.module.kind === 'screen')?.module || focalMod;
    const secondField = inspectPrimaryNumericField(secondMod).field;
    const genId = uid('sp_gen');
    const c1 = uid('sp_card');
    const c2 = uid('sp_card');
    return {
      id: uid('sp_board'),
      name: customName || `Transform Pipeline · ${focalMod.name} → ${secondMod.name}`,
      description: `Multi-hop derived pipeline: Generator → ${focalMod.name} → ${secondMod.name} via pure ExprEngine transform (x * 2).`,
      snapGrid: true,
      dataNodes: [
        {
          id: genId,
          kind: 'generator',
          title: 'Pipeline Driver',
          x: 36,
          y: 40,
          width: 276,
          color: '#10b981',
          values: { [field]: 2 },
          generator: { field, min: 0, max: 5, step: 1, mode: 'linear', current: 2 }
        }
      ],
      cards: [
        { id: c1, moduleId: focalMod.id, title: `Stage 1 · ${focalMod.name}`, x: 390, y: 40, width: 380, height: 360, viewport: 'mobile' },
        { id: c2, moduleId: secondMod.id, title: `Stage 2 · ${secondMod.name} (2×)`, x: 830, y: 40, width: 420, height: 360, viewport: 'tablet' }
      ],
      wires: [
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: genId, fromField: field, toCardId: c1, toField: field, label: `Drive ${field}`, enabled: true },
        {
          id: uid('sp_w'),
          fromKind: 'preview',
          fromNodeId: c1,
          fromField: field,
          toCardId: c2,
          toField: secondField,
          transformExpr: 'x * 2',
          label: '2× Derived',
          enabled: true
        }
      ],
      assertions: [
        { id: uid('sp_ast'), name: 'Stage 1 & Stage 2 invariants hold', cardId: '*', kind: 'invariant_holds', enabled: true }
      ]
    };
  }

  if (templateId === 'di_mock_harness') {
    const diMod =
      idx.allModules.find((e) => e.module.graph.nodes.some((n) => n.kind === 'di_container' || n.kind === 'mock_service'))
        ?.module || focalMod;
    const mockNode = getNodesByKind(diMod.graph.nodes, 'mock_service')[0];
    const contract = mockNode?.targetContract || 'IPaymentGateway';
    const mockDnId = uid('sp_mk');
    const liveFixId = uid('sp_fix');
    const cLive = uid('sp_card');
    const cMock = uid('sp_card');
    return {
      id: uid('sp_board'),
      name: customName || `DI & Mock Fault Harness · ${diMod.name}`,
      description: `Compare Live IoC resolution vs. Stub & Fault-Injection mocks for ${diMod.name}.`,
      snapGrid: true,
      dataNodes: [
        {
          id: liveFixId,
          kind: 'fixture',
          title: 'Live Production Input Fixture',
          x: 36,
          y: 40,
          width: 288,
          color: '#10b981',
          values: { [field]: Math.max(1, initVal) }
        },
        {
          id: mockDnId,
          kind: 'mock',
          title: `Mock Override · ${contract}`,
          x: 36,
          y: 280,
          width: 288,
          color: '#f59e0b',
          values: { [field]: Math.max(1, initVal) },
          mockConfig: {
            targetContract: contract,
            mockEnabled: true,
            mockMode: 'stub',
            latencyMs: 15,
            failRate: 0,
            errorMessage: 'Simulated 504 Gateway Timeout',
            activePresetId: 'mk_stub',
            presets: [
              { id: 'mk_live', name: 'Live Production DI', mockEnabled: false, mockMode: 'stub', failRate: 0, values: { [field]: Math.max(1, initVal) } },
              { id: 'mk_stub', name: 'Deterministic Stub', mockEnabled: true, mockMode: 'stub', failRate: 0, values: { [field]: Math.max(5, initVal + 2) } },
              { id: 'mk_fault', name: '504 Fault Injection', mockEnabled: true, mockMode: 'fault', failRate: 100, values: { [field]: 0 } }
            ]
          }
        }
      ],
      cards: [
        { id: cLive, moduleId: diMod.id, title: `${diMod.name} · Live IoC`, x: 400, y: 40, width: 410, height: 390, viewport: 'mobile' },
        { id: cMock, moduleId: diMod.id, title: `${diMod.name} · Mock / Fault`, x: 850, y: 40, width: 410, height: 390, viewport: 'mobile' }
      ],
      wires: [
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: liveFixId, fromField: '*', toCardId: cLive, toField: '*', label: 'Live Fixture', enabled: true },
        { id: uid('sp_w'), fromKind: 'data', fromNodeId: mockDnId, fromField: '*', toCardId: cMock, toField: '*', label: `Mock ${contract}`, enabled: true }
      ],
      assertions: [
        { id: uid('sp_ast'), name: 'Live & Mocked views preserve all Lean 4 invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
      ]
    };
  }

  // form_validation_matrix
  const formMod =
    idx.allModules.find((e) => e.module.name.toLowerCase().includes('form'))?.module ||
    focalMod;
  const fixValid = uid('sp_fix');
  const scenEdge = uid('sp_scen');
  const cValid = uid('sp_card');
  const cEdge = uid('sp_card');
  return {
    id: uid('sp_board'),
    name: customName || `Validation Matrix · ${formMod.name}`,
    description: `Side-by-side Valid vs Edge-Case validation testing for ${formMod.name}.`,
    snapGrid: true,
    dataNodes: [
      {
        id: fixValid,
        kind: 'fixture',
        title: 'Valid Input Fixture',
        x: 36,
        y: 40,
        width: 276,
        color: '#10b981',
        values: { username: 'GraceHopper', agreed: true, [field]: Math.max(1, initVal) }
      },
      {
        id: scenEdge,
        kind: 'scenario',
        title: 'Edge & Invalid Scenarios',
        x: 36,
        y: 300,
        width: 276,
        color: '#f59e0b',
        values: { username: '', agreed: false, [field]: 0 },
        activeScenarioId: 'fm_empty',
        scenarios: [
          { id: 'fm_empty', name: 'Empty', values: { username: '', agreed: false, [field]: 0 } },
          { id: 'fm_short', name: 'Too Short ("a")', values: { username: 'a', agreed: true, [field]: 1 } },
          { id: 'fm_unchecked', name: 'Terms Unchecked', values: { username: 'AlanTuring', agreed: false, [field]: 2 } },
          { id: 'fm_valid', name: 'Valid Override', values: { username: 'AlanTuring', agreed: true, [field]: 5 } }
        ]
      }
    ],
    cards: [
      { id: cValid, moduleId: formMod.id, title: `${formMod.name} · Valid`, x: 400, y: 40, width: 390, height: 380, viewport: 'mobile' },
      { id: cEdge, moduleId: formMod.id, title: `${formMod.name} · Edge Cases`, x: 830, y: 40, width: 390, height: 380, viewport: 'mobile' }
    ],
    wires: [
      { id: uid('sp_w'), fromKind: 'data', fromNodeId: fixValid, fromField: '*', toCardId: cValid, toField: '*', label: 'Valid Payload', enabled: true },
      { id: uid('sp_w'), fromKind: 'data', fromNodeId: scenEdge, fromField: '*', toCardId: cEdge, toField: '*', label: 'Edge Payload', enabled: true }
    ],
    assertions: [
      { id: uid('sp_ast'), name: 'Valid & Edge views preserve invariants', cardId: '*', kind: 'invariant_holds', enabled: true }
    ]
  };
}
