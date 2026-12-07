import { PRESETS } from '../presets/index.js';
import type { GraphNode, PresetKey, SpecGraph } from '../types.js';
import { cloneGraph } from '../utils.js';
import type { BuildPresetPhase } from './types.js';

const STATE_AND_DATA_CATEGORIES = new Set(['state', 'data', 'style', 'resource', 'domain', 'di', 'database']);
const LOGIC_AND_ACTION_CATEGORIES = new Set(['computed', 'action', 'logic', 'physics', 'shader', 'dcs', 'media', 'matrix', 'dynsys', 'subprogram', 'atomic', 'llvm']);
const PROOF_CATEGORIES = new Set(['invariant', 'proof', 'lean', 'testing']);

function classifyNodePhase(node: GraphNode): 1 | 2 | 3 | 4 {
  const k = node.kind;
  const cat = node.category;
  if (
    k === 'state' ||
    k === 'collection' ||
    k === 'datasource' ||
    k === 'data_schema' ||
    k === 'custom_datasource' ||
    k === 'style' ||
    k === 'resource' ||
    STATE_AND_DATA_CATEGORIES.has(cat)
  ) {
    return 1; // State, Data & Tokens
  }
  if (
    k === 'invariant' ||
    k === 'proof_rule' ||
    k === 'validator' ||
    k.startsWith('lean_') ||
    PROOF_CATEGORIES.has(cat)
  ) {
    return 3; // Formal Invariants, Proofs & Testing
  }
  if (
    k === 'computed' ||
    k === 'predicate' ||
    k === 'action' ||
    k === 'effect' ||
    k === 'state_machine' ||
    k === 'data_query' ||
    k === 'subprogram' ||
    LOGIC_AND_ACTION_CATEGORIES.has(cat)
  ) {
    return 2; // Computed Logic, Actions & Pipelines
  }
  return 4; // UI Views, Design Artboards & Presentation
}

/**
 * Deterministically slices any of LeanUI's 66 verified presets into progressive
 * from-scratch construction phases (`blank` -> `state` -> `logic` -> `invariants` -> `views` -> `complete`)
 * so guided tutorials & automated showcases can build real apps live on the canvas step-by-step!
 */
export function buildPresetPhaseGraph(presetKey: PresetKey, phase: BuildPresetPhase): SpecGraph {
  const preset = PRESETS[presetKey] ?? PRESETS.counter;
  const full = cloneGraph({
    title: preset.title,
    nodes: preset.nodes,
    edges: preset.edges
  });

  if (phase === 'blank') {
    return { title: `${preset.title} (Blank Start)`, nodes: [], edges: [] };
  }
  if (phase === 'complete') {
    return full;
  }

  const maxTier = phase === 'state' ? 1 : phase === 'logic' ? 2 : phase === 'invariants' ? 3 : 4;
  let keptNodes = full.nodes.filter((n) => classifyNodePhase(n) <= maxTier);

  // Guarantee visible progressive growth even for specialized presets whose nodes cluster in one tier
  const total = full.nodes.length;
  if (total > 0) {
    const minFraction = phase === 'state' ? 0.22 : phase === 'logic' ? 0.5 : phase === 'invariants' ? 0.72 : 1.0;
    const targetMin = Math.max(1, Math.ceil(total * minFraction));
    if (keptNodes.length < targetMin) {
      const keptSet = new Set(keptNodes.map((n) => n.id));
      for (const n of full.nodes) {
        if (!keptSet.has(n.id)) {
          keptNodes.push(n);
          keptSet.add(n.id);
          if (keptNodes.length >= targetMin) break;
        }
      }
    }
  }

  const keptIds = new Set(keptNodes.map((n) => n.id));
  const keptEdges = full.edges.filter((e) => keptIds.has(e.fromNode) && keptIds.has(e.toNode));
  return {
    title: full.title,
    nodes: keptNodes,
    edges: keptEdges
  };
}
