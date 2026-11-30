import { ExprEngine } from '../expr/index.js';
import { computeInitialStateMap, getNodesByKind } from '../graph/index.js';
import type {
  LeanUISolution,
  RuntimeStateMap,
  ScratchpadBoard,
  ScratchpadDataNode,
  ScratchpadPreviewCard,
  ScratchpadViewportPreset,
  ScratchpadWire
} from '../types.js';
import { uid } from '../utils.js';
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
    panX: 24,
    panY: 20,
    zoom: 0.92
  };
}
