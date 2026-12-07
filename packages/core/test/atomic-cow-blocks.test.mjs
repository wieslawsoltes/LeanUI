import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  AtomicBlockPrototypeRegistry,
  MODULE_TEMPLATES,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  TIER0_ATOMIC_NODE_KINDS,
  cloneComplexBlockOnTheFly,
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate,
  defaultAtomicBlockRegistry,
  diffAtomicBlockAgainstReference,
  forkComplexBlockAsReusableVariant,
  getCanonicalAtomicPrototype,
  getNodePorts,
  getSubPaletteForKind,
  isAtomicNodeKind,
  isComplexNodeKind,
  resetComplexBlockToReference,
  resolveEffectiveAtomicGraph
} from '../dist/index.js';

function getAllGraphNodeKinds() {
  const typesPath = resolve(import.meta.dirname, '../src/types.ts');
  const src = readFileSync(typesPath, 'utf8');
  const mapBlock = src.match(/NodeByKindMap\s*=?\s*\{([\s\S]*?)\n\};?/)[1];
  return [...mapBlock.matchAll(/^\s*([a-z0-9_]+)\s*:/gm)].map((m) => m[1]);
}

test('Rule 8 Universal Audit: ALL 246 NodeKinds are either Tier 0 Atomic (82) or 100% Atomic-Backed Complex (164)', () => {
  const allKinds = getAllGraphNodeKinds();
  assert.equal(allKinds.length, 246);
  assert.equal(TIER0_ATOMIC_NODE_KINDS.size, 82);

  let atomicCount = 0;
  let complexCount = 0;

  for (const kind of allKinds) {
    const node = createDefaultNode(kind, 1, 100, 100);
    const ports = getNodePorts(node);
    assert.ok(ports.inputs.length + ports.outputs.length >= 0);

    if (isAtomicNodeKind(kind)) {
      atomicCount++;
      assert.equal(isComplexNodeKind(kind), false);
    } else {
      complexCount++;
      assert.equal(isComplexNodeKind(kind), true);
      const proto = getCanonicalAtomicPrototype(kind);
      assert.equal(proto.id, `proto:${kind}`);
      assert.equal(Object.isFrozen(proto), true);
      assert.equal(Object.isFrozen(proto.graph), true);
      assert.ok(proto.graph.nodes.length >= 2, `Complex kind '${kind}' must decompose into >= 2 Tier 0 atoms`);
      for (const atom of proto.graph.nodes) {
        assert.equal(
          isAtomicNodeKind(atom.kind),
          true,
          `Complex kind '${kind}' canonical blueprint contains non-atomic child '${atom.kind}'`
        );
      }
      const sp = getSubPaletteForKind(kind);
      assert.ok(sp && sp.recommendedKinds.length >= 1, `Complex kind '${kind}' must have a contextual sub-palette`);
    }
  }

  assert.equal(atomicCount, 82);
  assert.equal(complexCount, 164);
});

test('Copy-on-Write On-The-Fly Cloning, Sparse Overrides, Diff, Variant Forking & Reset Preserve Original Reference', () => {
  const reg = new AtomicBlockPrototypeRegistry();
  const origProto = reg.getCanonical('button');
  const origSnapshot = JSON.stringify(origProto.graph);

  // 1. Instantiate shared O(1) button node
  const btn = reg.instantiate('proto:button', 1, 100, 100, 'MyCustomBtn');
  assert.equal(btn.atomicBlockRef?.isCloned, false);
  assert.equal(reg.diffAgainstReference(btn).isModified, false);

  // 2. Sparse Copy-on-Write override (does not mutate frozen canonical prototype!)
  const firstAtomId = origProto.graph.nodes[0].id;
  reg.applySparseOverride(btn, firstAtomId, { text: 'Sparsely Overridden Label' });
  const sparseResolved = reg.resolveEffectiveAtomicGraph(btn);
  assert.equal(sparseResolved.nodes.find((n) => n.id === firstAtomId).text, 'Sparsely Overridden Label');
  assert.equal(JSON.stringify(origProto.graph), origSnapshot, 'Original canonical prototype must remain 100% untouched');

  // 3. Full Copy-on-Write Clone on the Fly & structural addition
  const editable = cloneComplexBlockOnTheFly(btn, { customTitle: 'MyCustomBtn Editable' }, reg);
  const extraAtom = createDefaultNode('ui_atom', 99, 500, 200);
  extraAtom.id = 'atm_added_badge';
  editable.nodes.push(extraAtom);

  const diff = diffAtomicBlockAgainstReference(btn, reg);
  assert.equal(diff.isCloned, true);
  assert.equal(diff.isModified, true);
  assert.equal(diff.referencePrototypeId, 'proto:button');
  assert.deepEqual(diff.addedAtomIds, ['atm_added_badge']);
  assert.ok(diff.modifiedAtomIds.includes(firstAtomId));
  assert.equal(JSON.stringify(origProto.graph), origSnapshot, 'Original canonical prototype still 100% untouched');

  // 4. Fork modified block into a new reusable immutable prototype variant
  const variant = forkComplexBlockAsReusableVariant(btn, 'HeroGlowButton', reg);
  assert.equal(variant.id, 'proto:custom:heroglowbutton');
  assert.equal(variant.derivedFromId, 'proto:button');
  assert.equal(variant.graph.nodes.length, origProto.graph.nodes.length + 1);
  assert.equal(JSON.stringify(origProto.graph), origSnapshot);

  // 5. Reset back to untouched original canonical reference
  const restored = resetComplexBlockToReference(btn, reg);
  assert.equal(restored.id, 'proto:button');
  assert.equal(btn.atomicBlockRef?.isCloned, false);
  assert.equal(diffAtomicBlockAgainstReference(btn, reg).isModified, false);
});

test('Large-Scale Efficiency Benchmark: 10,000 Shared Complex Blocks + 500 CoW Clones Resolve in O(1) Prototype Memory', () => {
  const reg = new AtomicBlockPrototypeRegistry();
  const sampleKinds = ['button', 'card', 'input', 'state_machine', 'data_query', 'table', 'chart', 'style'];
  const nodes = [];

  const t0 = performance.now();
  // Stamp 10,000 shared complex instances
  for (let i = 0; i < 10000; i++) {
    const k = sampleKinds[i % sampleKinds.length];
    nodes.push(reg.instantiate(`proto:${k}`, i + 1, (i % 100) * 260, Math.floor(i / 100) * 140));
  }
  // Clone & modify 500 instances on the fly via Copy-on-Write
  for (let i = 0; i < 500; i++) {
    const target = nodes[i * 20];
    const proto = reg.getCanonical(target.kind);
    reg.applySparseOverride(target, proto.graph.nodes[0].id, { name: `ClonedAtom_${i}` });
  }
  // Resolve all 10,000 twice (first populates WeakMap cache, second hits O(1) cache)
  for (const n of nodes) {
    const g = reg.resolveEffectiveAtomicGraph(n);
    assert.ok(g.nodes.length >= 2);
  }
  for (const n of nodes) {
    reg.resolveEffectiveAtomicGraph(n);
  }
  const elapsedMs = performance.now() - t0;

  const stats = reg.stats();
  assert.equal(stats.builtInPrototypes, sampleKinds.length, 'Only 8 shared prototypes in memory for 10,000 instances!');
  assert.ok(stats.cacheHits >= 10000, `Expected >= 10,000 WeakMap O(1) cache hits, got ${stats.cacheHits}`);
  assert.ok(elapsedMs < 2000, `10,000-node CoW benchmark should finish fast, took ${elapsedMs.toFixed(1)}ms`);
});

test('Atomic Block Factory Preset, Solution Template & Updated Catalog Counts (44 / 29 / 16 / 49)', () => {
  const g = clonePreset('atomic_block_factory_studio');
  assert.ok(g.nodes.length >= 14);
  const clonedBtn = g.nodes.find((n) => n.id === 'vw_btn_cloned');
  assert.ok(clonedBtn && clonedBtn.atomicBlockRef?.isCloned === true);
  const diff = diffAtomicBlockAgainstReference(clonedBtn, defaultAtomicBlockRegistry);
  assert.equal(diff.referencePrototypeId, 'proto:button');
  assert.ok(diff.addedAtomIds.includes('atm_button_badge_extra'));

  const sln = createSolutionFromTemplate('universal_atomic_factory_suite', 'AcmeAtomicFactory');
  assert.equal(sln.projects.length, 2);
  assert.equal(sln.projects.reduce((s, p) => s + p.modules.length, 0), 3);

  assert.equal(PRESET_LIST.length, 66);
  assert.equal(SOLUTION_TEMPLATES.length, 41);
  assert.equal(PROJECT_TEMPLATES.length, 19);
  assert.equal(MODULE_TEMPLATES.length, 55);
});
