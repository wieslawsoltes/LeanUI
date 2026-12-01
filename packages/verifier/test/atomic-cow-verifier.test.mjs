import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset, createDefaultNode, createSolutionFromTemplate } from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('atomic_block_factory_studio preset & universal_atomic_factory_suite verify with 0 errors', () => {
  const res = verifyGraph(clonePreset('atomic_block_factory_studio'));
  assert.equal(res.errorCount, 0, `Preset errors: ${JSON.stringify(res.diagnostics.filter((d) => d.severity === 'error'))}`);

  const slnRes = verifySolution(createSolutionFromTemplate('universal_atomic_factory_suite', 'VerifiedAtomicFactory'));
  assert.equal(slnRes.errorCount, 0);
});

test('ATM004 catches defects across the 8 newly extracted Tier 0 Atomic Primitives', () => {
  const fsm = createDefaultNode('fsm_state_atom', 1, 0, 0);
  fsm.stateKey = '';
  fsm.guardExpr = 'x > (';

  const qry = createDefaultNode('query_op_atom', 1, 0, 0);
  qry.opKind = 'limit';
  qry.limitCount = 0;

  const sty = createDefaultNode('style_prop_atom', 1, 0, 0);
  sty.propKey = '';

  const evt = createDefaultNode('ui_event_atom', 1, 0, 0);
  evt.targetPort = '';

  const chr = createDefaultNode('chart_series_atom', 1, 0, 0);
  chr.colorHex = 'not-a-hex';

  const ln = createDefaultNode('lean_axiom_atom', 1, 0, 0);
  ln.symbolName = '';

  const aud = createDefaultNode('audio_sample_atom', 1, 0, 0);
  aud.sampleRateHz = -44100;

  const vid = createDefaultNode('video_frame_atom', 1, 0, 0);
  vid.frameIndex = -5;

  const res = verifyGraph({ nodes: [fsm, qry, sty, evt, chr, ln, aud, vid], edges: [] });
  const atm4 = res.diagnostics.filter((d) => d.code === 'ATM004');
  assert.ok(atm4.length >= 8, `Expected >= 8 ATM004 diagnostics, got ${atm4.length}`);
});

test('COW001, COW002, and COW003 enforce Copy-on-Write prototype & reference integrity', () => {
  const b1 = createDefaultNode('button', 1, 0, 0);
  b1.atomicBlockRef = { prototypeId: 'proto:custom:nonexistent_xyz', prototypeVersion: 1, isCloned: false };

  const b2 = createDefaultNode('button', 2, 0, 0);
  b2.atomicBlockRef = { prototypeId: 'proto:button', prototypeVersion: 1, isCloned: true };

  const b3 = createDefaultNode('button', 3, 0, 0);
  b3.atomicBlockRef = {
    prototypeId: 'proto:button',
    prototypeVersion: 1,
    clonedFromId: 'proto:button',
    isCloned: true,
    customAtomicGraph: { title: 'Empty', nodes: [], edges: [] }
  };

  const res = verifyGraph({ nodes: [b1, b2, b3], edges: [] });
  assert.ok(res.diagnostics.some((d) => d.code === 'COW001' && d.nodeId === b1.id));
  assert.ok(res.diagnostics.some((d) => d.code === 'COW002' && d.nodeId === b2.id));
  assert.ok(res.diagnostics.some((d) => d.code === 'COW003' && d.nodeId === b3.id));
});
