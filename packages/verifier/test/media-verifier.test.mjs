import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset, createDefaultNode, createSolutionFromTemplate } from '@leanui/core';
import { verifyGraph, verifySolution } from '../dist/index.js';

test('Verifier passes audio_dsp_studio, video_frame_dsp_studio, media_av_starter & broadcast_media_dsp_suite with 0 errors', () => {
  const r1 = verifyGraph(clonePreset('audio_dsp_studio'));
  assert.equal(r1.errorCount, 0, JSON.stringify(r1.diagnostics));

  const r2 = verifyGraph(clonePreset('video_frame_dsp_studio'));
  assert.equal(r2.errorCount, 0, JSON.stringify(r2.diagnostics));

  const s1 = verifySolution(createSolutionFromTemplate('media_av_starter', 'MediaStarter'));
  assert.equal(s1.errorCount, 0, JSON.stringify(s1.diagnostics));

  const s2 = verifySolution(createSolutionFromTemplate('broadcast_media_dsp_suite', 'BroadcastSuite'));
  assert.equal(s2.errorCount, 0, JSON.stringify(s2.diagnostics));
});

test('Verifier catches MED001 (invalid dims/fps/sampleRate), MED002 (bad chroma key/trim/expr) & MED003 (unsafe URL & DSP feedback cycle)', () => {
  const root = createDefaultNode('container', 1, 0, 0);

  const badAudioClip = createDefaultNode('audio_clip', 1, 0, 0);
  badAudioClip.sampleRate = 1000; // < 8000 -> MED001
  badAudioClip.durationSec = -1; // <= 0 -> MED001
  badAudioClip.mediaUrl = 'javascript:alert(1)'; // unsafe -> MED003

  const badVideoClip = createDefaultNode('video_clip', 1, 0, 0);
  badVideoClip.widthPx = 16; // < 64 -> MED001
  badVideoClip.fps = 240; // > 120 -> MED001
  badVideoClip.inFrame = 30;
  badVideoClip.outFrame = 10; // inFrame > outFrame -> MED002

  const dspA = createDefaultNode('audio_dsp', 1, 0, 0);
  const dspB = createDefaultNode('audio_dsp', 2, 0, 0);

  const badVideoDsp = createDefaultNode('video_dsp', 1, 0, 0);
  badVideoDsp.dspKind = 'chroma_key';
  badVideoDsp.keyHex = 'not-a-hex'; // MED002

  const aEd = createDefaultNode('audio_editor', 1, 0, 0);

  const res = verifyGraph({
    nodes: [root, badAudioClip, badVideoClip, dspA, dspB, badVideoDsp, aEd],
    edges: [
      { id: 'e1', fromNode: root.id, fromPort: 'children', toNode: aEd.id, toPort: 'parent' },
      { id: 'e2', fromNode: dspA.id, fromPort: 'out', toNode: dspB.id, toPort: 'in' },
      { id: 'e3', fromNode: dspB.id, fromPort: 'out', toNode: dspA.id, toPort: 'in' }
    ]
  });

  const codes = new Set(res.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code));
  assert.ok(codes.has('MED001'), `Expected MED001, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('MED002'), `Expected MED002, got ${[...codes].join(', ')}`);
  assert.ok(codes.has('MED003'), `Expected MED003, got ${[...codes].join(', ')}`);
});
