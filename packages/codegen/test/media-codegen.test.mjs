import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 codegen targets + SVG diagrams emit Audio & Video DSP artifacts for audio_dsp_studio & video_frame_dsp_studio', () => {
  const audioGraph = clonePreset('audio_dsp_studio');
  const videoGraph = clonePreset('video_frame_dsp_studio');

  // Audio DSP Studio across all 5 targets + SVG
  const aLean = generateLeanSpec(audioGraph, { importLeanUI: false });
  assert.ok(aLean.includes('structure AudioClipSpec'));
  assert.ok(aLean.includes('structure AudioDspSpec'));
  assert.ok(aLean.includes('_samplerate_valid'));

  const aReact = generateReactTsx(audioGraph);
  assert.ok(aReact.includes('LeanAudioEditorView'));
  assert.ok(aReact.includes('MEDIA_AUDIO_DSP_CHAIN'));
  assert.ok(aReact.includes('encodeLeanWavPcm16'));

  const aHtml = generateStandaloneHtml(audioGraph);
  assert.ok(aHtml.includes('data-lean-audioed='));
  assert.ok(aHtml.includes('__renderAllMediaEditors'));
  assert.ok(aHtml.includes('<audio controls'));

  const aUno = generateUnoReactorCs(audioGraph);
  assert.ok(aUno.includes('class WavPcm16Encoder'));
  assert.ok(aUno.includes('AudioDspStage'));

  const aFerro = generateFerroUIRs(audioGraph);
  assert.ok(aFerro.includes('pub struct PcmBuffer'));
  assert.ok(aFerro.includes('pub fn encode_wav_pcm16'));

  const aDiag = renderDiagramSvg(audioGraph, { mode: 'clean' });
  assert.ok(aDiag.svg.includes('AudioPCM') && aDiag.svg.includes('AudioEd'));

  // Video Frame DSP Studio across all 5 targets + SVG
  const vLean = generateLeanSpec(videoGraph, { importLeanUI: false });
  assert.ok(vLean.includes('structure VideoClipSpec'));
  assert.ok(vLean.includes('structure VideoDspSpec'));
  assert.ok(vLean.includes('_fps_safe'));
  assert.ok(vLean.includes('_dims_valid'));

  const vReact = generateReactTsx(videoGraph);
  assert.ok(vReact.includes('LeanVideoEditorView'));
  assert.ok(vReact.includes('MEDIA_VIDEO_DSP_CHAIN'));

  const vHtml = generateStandaloneHtml(videoGraph);
  assert.ok(vHtml.includes('data-lean-videoed='));
  assert.ok(vHtml.includes('__renderAllMediaEditors'));

  const vUno = generateUnoReactorCs(videoGraph);
  assert.ok(vUno.includes('VideoDspKernel'));
  assert.ok(vUno.includes('MediaPipelineRegistry'));

  const vFerro = generateFerroUIRs(videoGraph);
  assert.ok(vFerro.includes('pub struct RgbaFrame'));
  assert.ok(vFerro.includes('pub enum VideoDspOp'));

  const vDiag = renderDiagramSvg(videoGraph, { mode: 'clean' });
  assert.ok(vDiag.svg.includes('VideoRGB') && vDiag.svg.includes('VideoEd'));
});
