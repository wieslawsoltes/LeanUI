import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAudioDspChain,
  applyVideoDspChain,
  clonePreset,
  computeAudioMeter,
  computeFftMagnitudeSpectrum,
  computeFrameRgbHistogram,
  computeWaveformPeaks,
  createDefaultNode,
  createSolutionFromTemplate,
  decodeWavPcm,
  encodeWavPcm16,
  formatTimecode,
  generateAudioSignal,
  generateSyntheticVideoFrame,
  getNodePorts,
  isPortCompatible,
  resolveAudioPipeline,
  resolveVideoPipeline,
  trimAudioBuffer
} from '../dist/index.js';

test('Media node factories and typed AudioSignal / VideoStream ports work cleanly', () => {
  const aClip = createDefaultNode('audio_clip', 1, 0, 0);
  const aDsp = createDefaultNode('audio_dsp', 1, 100, 0);
  const aEd = createDefaultNode('audio_editor', 1, 200, 0);
  const vClip = createDefaultNode('video_clip', 1, 0, 100);
  const vDsp = createDefaultNode('video_dsp', 1, 100, 100);
  const vEd = createDefaultNode('video_editor', 1, 200, 100);

  assert.equal(getNodePorts(aClip).outputs[0].portType, 'AudioSignal');
  assert.equal(getNodePorts(aDsp).inputs[0].portType, 'AudioSignal');
  assert.equal(getNodePorts(aDsp).outputs[0].portType, 'AudioSignal');
  assert.equal(getNodePorts(aEd).inputs.some((p) => p.portType === 'AudioSignal'), true);

  assert.equal(getNodePorts(vClip).outputs[0].portType, 'VideoStream');
  assert.equal(getNodePorts(vDsp).inputs[0].portType, 'VideoStream');
  assert.equal(getNodePorts(vDsp).outputs[0].portType, 'VideoStream');
  assert.equal(getNodePorts(vEd).inputs.some((p) => p.portType === 'VideoStream'), true);

  assert.equal(isPortCompatible(getNodePorts(aClip).outputs[0], getNodePorts(aDsp).inputs[0]), true);
  assert.equal(isPortCompatible(getNodePorts(vClip).outputs[0], getNodePorts(vDsp).inputs[0]), true);
  assert.equal(isPortCompatible(getNodePorts(aClip).outputs[0], getNodePorts(vDsp).inputs[0]), false);
});

test('Low-level PCM synthesis, DSP chain, FFT, waveform, meters, and RIFF/WAVE PCM16 round-trip', () => {
  const dry = generateAudioSignal('synth_chord', 22050, 1.0, 220, 0.7);
  assert.equal(dry.sampleRate, 22050);
  assert.equal(dry.samples.length, 22050);

  const wet = applyAudioDspChain(dry.samples, dry.sampleRate, [
    { kind: 'lowpass', param1: 1200, param2: 0.9, mix: 1.0 },
    { kind: 'eq3', param1: 2.5, param2: -1.5, mix: 0.8 },
    { kind: 'compressor', param1: -12, param2: 4, mix: 1.0 },
    { kind: 'delay', param1: 120, param2: 0.3, mix: 0.35 },
    { kind: 'reverb', param1: 0.45, param2: 0, mix: 0.25 },
    { kind: 'normalize', param1: -1, param2: 0, mix: 1.0 }
  ]);
  assert.equal(wet.length, dry.samples.length);

  const meter = computeAudioMeter(wet);
  assert.ok(meter.peak > 0.2 && meter.peak <= 1.01);
  assert.ok(meter.rms > 0.05);
  assert.ok(meter.rmsDb > -40 && meter.rmsDb < 0);

  const peaks = computeWaveformPeaks(wet, 64);
  assert.equal(peaks.length, 64);
  assert.ok(peaks.some((b) => b.max > 0.1 && b.min < -0.1));

  const spectrum = computeFftMagnitudeSpectrum(wet, 256, 512);
  assert.equal(spectrum.length, 128);
  assert.ok(spectrum.some((m) => m > 0.01));

  const trimmed = trimAudioBuffer(dry, 0.1, 0.6);
  assert.ok(trimmed.samples.length > 10000 && trimmed.samples.length < 12000);

  // Lossless RIFF/WAVE PCM16 encode + decode round-trip
  const wavBytes = encodeWavPcm16(wet, dry.sampleRate, 1);
  assert.equal(String.fromCharCode(...wavBytes.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wavBytes.slice(8, 12)), 'WAVE');
  assert.equal(wavBytes.length, 44 + wet.length * 2);

  const decoded = decodeWavPcm(wavBytes);
  assert.equal(decoded.sampleRate, 22050);
  assert.equal(decoded.samples.length, wet.length);
  let maxErr = 0;
  for (let i = 0; i < 512; i++) {
    maxErr = Math.max(maxErr, Math.abs(decoded.samples[i] - wet[i]));
  }
  assert.ok(maxErr < 0.0005, `Expected PCM16 quantization error < 0.0005, got ${maxErr}`);
});

test('Low-level RGBA frame generation, pixel DSP kernels, Sobel, Chroma Key, LUTs, histogram & SMPTE timecode', () => {
  const f0 = generateSyntheticVideoFrame('color_bars', 160, 90, 0, 48, 24);
  const f12 = generateSyntheticVideoFrame('plasma_wave', 160, 90, 12, 48, 24);
  assert.equal(f0.data.length, 160 * 90 * 4);
  assert.equal(f12.data.length, 160 * 90 * 4);
  assert.equal(formatTimecode(0, 24), '00:00:00');
  assert.equal(formatTimecode(25, 24), '00:01:01');

  const graded = applyVideoDspChain(f0.data, 160, 90, [
    { kind: 'brightness_contrast', amount: 1.15, param2: 8 },
    { kind: 'blur', amount: 0.4, param2: 0 },
    { kind: 'sharpen', amount: 0.35, param2: 0 },
    { kind: 'lut_grade', amount: 0.85, param2: 0, lutPreset: 'cinema' },
    { kind: 'vignette', amount: 0.3, param2: 0 }
  ]);
  assert.equal(graded.length, f0.data.length);

  const edges = applyVideoDspChain(f0.data, 160, 90, [{ kind: 'edge_detect', amount: 1.0, param2: 0 }]);
  let nonZeroEdge = 0;
  for (let i = 0; i < edges.length; i += 4) if (edges[i] > 20) nonZeroEdge++;
  assert.ok(nonZeroEdge > 50, `Sobel edge detector should highlight bar boundaries, found ${nonZeroEdge} px`);

  const keyed = applyVideoDspChain(f0.data, 160, 90, [{ kind: 'chroma_key', amount: 0.45, param2: 0, keyHex: '#00ff00' }]);
  assert.equal(keyed.length, f0.data.length);

  const hist = computeFrameRgbHistogram(graded, 32);
  assert.equal(hist.r.length, 32);
  assert.equal(hist.g.length, 32);
  assert.equal(hist.b.length, 32);
  assert.ok(hist.lumaMean > 0 && hist.lumaMean < 255);
});

test('Media presets & solution templates resolve full audio and video DSP pipelines', () => {
  const audioGraph = clonePreset('audio_dsp_studio');
  const audioEd = audioGraph.nodes.find((n) => n.kind === 'audio_editor');
  assert.ok(audioEd);
  const aPipe = resolveAudioPipeline(audioEd.id, audioGraph, { baseFreq: 220, cutoffHz: 1800, reverbMix: 0.35 });
  assert.ok(aPipe.clips.length >= 1);
  assert.ok(aPipe.dspOps.length >= 2);
  const aDry = generateAudioSignal(aPipe.clips[0].sourceKind, aPipe.clips[0].sampleRate, aPipe.clips[0].durationSec, 220, 0.72);
  const aWet = applyAudioDspChain(aDry.samples, aDry.sampleRate, aPipe.dspOps);
  assert.ok(computeAudioMeter(aWet).peak > 0.05);

  const videoGraph = clonePreset('video_frame_dsp_studio');
  const videoEd = videoGraph.nodes.find((n) => n.kind === 'video_editor');
  assert.ok(videoEd);
  const vPipe = resolveVideoPipeline(videoEd.id, videoGraph, { contrast: 1.2, edgeMix: 0.15 });
  assert.ok(vPipe.clips.length >= 1);
  assert.ok(vPipe.dspOps.length >= 2);
  const vFrame = generateSyntheticVideoFrame(vPipe.clips[0].sourceKind, vPipe.clips[0].widthPx, vPipe.clips[0].heightPx, 5, vPipe.clips[0].frameCount, vPipe.clips[0].fps);
  const vOut = applyVideoDspChain(vFrame.data, vPipe.clips[0].widthPx, vPipe.clips[0].heightPx, vPipe.dspOps);
  assert.equal(vOut.length, vFrame.data.length);

  const starter = createSolutionFromTemplate('media_av_starter', 'MediaStarter');
  assert.ok(starter.projects.length >= 2);
  const suite = createSolutionFromTemplate('broadcast_media_dsp_suite', 'BroadcastSuite');
  assert.ok(suite.projects.length >= 3);
});
