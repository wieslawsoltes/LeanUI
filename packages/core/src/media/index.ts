import { evalNumericExpr } from '../graphics/index.js';
import type {
  AudioClipNode,
  AudioDspKind,
  AudioDspNode,
  AudioSourceKind,
  RuntimeStateMap,
  SpecGraph,
  VideoClipNode,
  VideoDspKind,
  VideoDspNode,
  VideoSourceKind
} from '../types.js';

/* =========================================================================
 * 1. LOW-LEVEL AUDIO PCM SYNTHESIS, DSP CHAIN, FFT & BINARY WAV CODEC
 * ========================================================================= */

export interface AudioPcmBuffer {
  sampleRate: number;
  channels: number;
  samples: Float32Array;
  durationSec: number;
}

export interface AudioMeterReading {
  rms: number;
  peak: number;
  rmsDb: number;
  peakDb: number;
  clipping: boolean;
}

export interface AudioDspOpSpec {
  kind: AudioDspKind;
  param1: number;
  param2: number;
  mix: number;
  bypass?: boolean;
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(g: number): number {
  return g <= 1e-6 ? -120 : 20 * Math.log10(g);
}

/**
 * Deterministic procedural PCM audio generator (mono Float32Array in [-1, 1]).
 */
export function generateAudioSignal(
  sourceKind: AudioSourceKind,
  sampleRate = 22050,
  durationSec = 2.0,
  freqHz = 220,
  amplitude = 0.72
): AudioPcmBuffer {
  const sr = Math.max(8000, Math.min(96000, Math.round(sampleRate)));
  const dur = Math.max(0.1, Math.min(15, durationSec));
  const len = Math.max(128, Math.round(sr * dur));
  const out = new Float32Array(len);
  const f0 = Math.max(20, Math.min(sr * 0.45, freqHz));
  const amp = Math.max(0.01, Math.min(1, amplitude));

  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.min(1, i / (sr * 0.015)) * Math.min(1, (len - 1 - i) / (sr * 0.025));
    let v = 0;
    switch (sourceKind) {
      case 'synth_sine':
        v = Math.sin(2 * Math.PI * f0 * t);
        break;
      case 'synth_square':
        v = Math.sin(2 * Math.PI * f0 * t) >= 0 ? 0.75 : -0.75;
        break;
      case 'synth_saw':
        v = 2 * ((f0 * t) % 1) - 1;
        break;
      case 'synth_triangle': {
        const p = (f0 * t) % 1;
        v = 4 * Math.abs(p - 0.5) - 1;
        break;
      }
      case 'synth_chord':
        // Rich major 7th chord with gentle LFO tremolo
        v =
          0.36 * Math.sin(2 * Math.PI * f0 * t) +
          0.26 * Math.sin(2 * Math.PI * f0 * 1.25 * t) +
          0.22 * Math.sin(2 * Math.PI * f0 * 1.5 * t) +
          0.16 * Math.sin(2 * Math.PI * f0 * 1.875 * t);
        v *= 0.8 + 0.2 * Math.sin(2 * Math.PI * 2.5 * t);
        break;
      case 'synth_drum': {
        // 120 BPM kick + hi-hat rhythmic groove
        const beat = (t * 2) % 1;
        const kickEnv = Math.exp(-beat * 14);
        const kickFreq = 52 + 120 * Math.exp(-beat * 26);
        const hatBeat = (t * 4) % 1;
        const hatEnv = Math.exp(-hatBeat * 45) * 0.32;
        v = Math.sin(2 * Math.PI * kickFreq * beat) * kickEnv * 0.9 + nextRand() * hatEnv;
        break;
      }
      case 'sweep': {
        const fEnd = Math.min(sr * 0.42, f0 * 8);
        const phase = 2 * Math.PI * (f0 * t + ((fEnd - f0) / (2 * dur)) * t * t);
        v = Math.sin(phase);
        break;
      }
      case 'white_noise':
      case 'file_url':
      default:
        v = sourceKind === 'white_noise' ? nextRand() * 0.55 : Math.sin(2 * Math.PI * f0 * t) * 0.7;
        break;
    }
    out[i] = Math.max(-1, Math.min(1, v * amp * env));
  }

  return { sampleRate: sr, channels: 1, samples: out, durationSec: len / sr };
}

/**
 * Second-order Biquad IIR filter (RBJ Audio EQ Cookbook) for lowpass, highpass, bandpass & shelf EQ.
 */
function applyBiquad(
  input: Float32Array,
  sampleRate: number,
  mode: 'lowpass' | 'highpass' | 'bandpass',
  cutoffHz: number,
  q = 0.707
): Float32Array {
  const out = new Float32Array(input.length);
  const fc = Math.max(25, Math.min(sampleRate * 0.46, cutoffHz));
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cosw = Math.cos(w0);
  const sinw = Math.sin(w0);
  const alpha = sinw / (2 * Math.max(0.1, q));

  let b0 = 1, b1 = 0, b2 = 0;
  const a0 = 1 + alpha;
  const a1 = -2 * cosw;
  const a2 = 1 - alpha;

  if (mode === 'lowpass') {
    b0 = (1 - cosw) / 2;
    b1 = 1 - cosw;
    b2 = (1 - cosw) / 2;
  } else if (mode === 'highpass') {
    b0 = (1 + cosw) / 2;
    b1 = -(1 + cosw);
    b2 = (1 + cosw) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }

  const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0;
  const na1 = a1 / a0, na2 = a2 / a0;

  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
    out[i] = y0;
  }
  return out;
}

/**
 * Execute a chain of low-level Audio DSP operations on a PCM `Float32Array`.
 */
export function applyAudioDspChain(
  input: Float32Array,
  sampleRate: number,
  ops: readonly AudioDspOpSpec[]
): Float32Array {
  let buf: Float32Array = new Float32Array(input);

  for (const op of ops) {
    if (op.bypass) continue;
    const mix = Math.max(0, Math.min(1, Number.isFinite(op.mix) ? op.mix : 1));
    const dry = buf;
    let wet: Float32Array = new Float32Array(buf.length);

    switch (op.kind) {
      case 'gain': {
        const g = dbToGain(op.param1);
        for (let i = 0; i < dry.length; i++) wet[i] = Math.max(-1, Math.min(1, dry[i] * g));
        break;
      }
      case 'lowpass':
        wet = applyBiquad(dry, sampleRate, 'lowpass', op.param1 || 1400, op.param2 || 0.707);
        break;
      case 'highpass':
        wet = applyBiquad(dry, sampleRate, 'highpass', op.param1 || 180, op.param2 || 0.707);
        break;
      case 'bandpass':
        wet = applyBiquad(dry, sampleRate, 'bandpass', op.param1 || 900, op.param2 || 1.2);
        break;
      case 'eq3': {
        const lowG = dbToGain(op.param1 || 0);
        const highG = dbToGain(op.param2 || 0);
        const lowBand = applyBiquad(dry, sampleRate, 'lowpass', 320, 0.707);
        const highBand = applyBiquad(dry, sampleRate, 'highpass', 2400, 0.707);
        for (let i = 0; i < dry.length; i++) {
          const mid = dry[i] - lowBand[i] - highBand[i];
          wet[i] = Math.max(-1, Math.min(1, lowBand[i] * lowG + mid + highBand[i] * highG));
        }
        break;
      }
      case 'compressor': {
        const thresh = dbToGain(op.param1 || -14);
        const ratio = Math.max(1, op.param2 || 4);
        let env = 0;
        const att = 0.015;
        const rel = 0.002;
        for (let i = 0; i < dry.length; i++) {
          const abs = Math.abs(dry[i]);
          env = abs > env ? env + att * (abs - env) : env + rel * (abs - env);
          let g = 1;
          if (env > thresh) {
            const over = env / thresh;
            g = Math.pow(over, 1 / ratio - 1);
          }
          wet[i] = dry[i] * g;
        }
        break;
      }
      case 'delay': {
        const delaySamples = Math.max(1, Math.min(sampleRate * 2, Math.round(((op.param1 || 180) / 1000) * sampleRate)));
        const feedback = Math.max(0, Math.min(0.85, op.param2 || 0.35));
        for (let i = 0; i < dry.length; i++) {
          const delayed = i >= delaySamples ? wet[i - delaySamples] : 0;
          wet[i] = Math.max(-1, Math.min(1, dry[i] + delayed * feedback));
        }
        break;
      }
      case 'reverb': {
        const decay = Math.max(0.1, Math.min(0.82, op.param1 || 0.45));
        const taps = [
          Math.round(sampleRate * 0.029),
          Math.round(sampleRate * 0.037),
          Math.round(sampleRate * 0.043),
          Math.round(sampleRate * 0.053)
        ];
        const combs = taps.map((d) => {
          const out = new Float32Array(dry.length);
          for (let i = 0; i < dry.length; i++) {
            out[i] = dry[i] + (i >= d ? out[i - d] * decay : 0);
          }
          return out;
        });
        for (let i = 0; i < dry.length; i++) {
          wet[i] = Math.max(-1, Math.min(1, (combs[0][i] + combs[1][i] + combs[2][i] + combs[3][i]) * 0.25));
        }
        break;
      }
      case 'distortion': {
        const drive = Math.max(1, Math.min(25, op.param1 || 4));
        const norm = Math.tanh(drive);
        for (let i = 0; i < dry.length; i++) {
          wet[i] = Math.tanh(dry[i] * drive) / norm;
        }
        break;
      }
      case 'normalize': {
        let peak = 0;
        for (let i = 0; i < dry.length; i++) peak = Math.max(peak, Math.abs(dry[i]));
        const target = dbToGain(op.param1 || -1);
        const scale = peak > 1e-5 ? target / peak : 1;
        for (let i = 0; i < dry.length; i++) wet[i] = Math.max(-1, Math.min(1, dry[i] * scale));
        break;
      }
      case 'reverse': {
        for (let i = 0; i < dry.length; i++) wet[i] = dry[dry.length - 1 - i];
        break;
      }
    }

    if (mix < 0.999) {
      for (let i = 0; i < dry.length; i++) {
        wet[i] = dry[i] * (1 - mix) + wet[i] * mix;
      }
    }
    buf = wet;
  }

  return buf;
}

export function trimAudioBuffer(buf: AudioPcmBuffer, startSec: number, endSec: number): AudioPcmBuffer {
  const sIdx = Math.max(0, Math.min(buf.samples.length - 1, Math.floor(startSec * buf.sampleRate)));
  const eIdx = Math.max(sIdx + 1, Math.min(buf.samples.length, Math.ceil(endSec * buf.sampleRate)));
  const slice = buf.samples.slice(sIdx, eIdx);
  return { sampleRate: buf.sampleRate, channels: buf.channels, samples: slice, durationSec: slice.length / buf.sampleRate };
}

export function computeWaveformPeaks(samples: Float32Array, buckets = 160): Array<{ min: number; max: number }> {
  const out: Array<{ min: number; max: number }> = [];
  if (!samples.length || buckets <= 0) return out;
  const step = samples.length / buckets;
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * step);
    const end = Math.max(start + 1, Math.min(samples.length, Math.floor((b + 1) * step)));
    let min = 1;
    let max = -1;
    for (let i = start; i < end; i++) {
      const v = samples[i];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    out.push({ min, max });
  }
  return out;
}

export function computeAudioMeter(samples: Float32Array): AudioMeterReading {
  if (!samples.length) return { rms: 0, peak: 0, rmsDb: -120, peakDb: -120, clipping: false };
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  return {
    rms,
    peak,
    rmsDb: gainToDb(rms),
    peakDb: gainToDb(peak),
    clipping: peak >= 0.995
  };
}

/**
 * Pure Radix-2 Cooley-Tukey FFT returning normalized magnitude spectrum bins [0..1].
 */
export function computeFftMagnitudeSpectrum(samples: Float32Array, fftSize = 256, offset = 0): number[] {
  const n = Math.pow(2, Math.max(4, Math.min(11, Math.round(Math.log2(fftSize)))));
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = (samples[offset + i] ?? 0) * hann;
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }

  // Butterfly stages
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wR = 1, wI = 0;
      for (let j = 0; j < len / 2; j++) {
        const uR = re[i + j], uI = im[i + j];
        const vR = re[i + j + len / 2] * wR - im[i + j + len / 2] * wI;
        const vI = re[i + j + len / 2] * wI + im[i + j + len / 2] * wR;
        re[i + j] = uR + vR;
        im[i + j] = uI + vI;
        re[i + j + len / 2] = uR - vR;
        im[i + j + len / 2] = uI - vI;
        const nwR = wR * wlenR - wI * wlenI;
        wI = wR * wlenI + wI * wlenR;
        wR = nwR;
      }
    }
  }

  const bins: number[] = [];
  const half = n / 2;
  for (let i = 0; i < half; i++) {
    const mag = Math.hypot(re[i], im[i]) / (n * 0.25);
    const db = Math.max(-64, Math.min(0, 20 * Math.log10(mag + 1e-6)));
    bins.push((db + 64) / 64);
  }
  return bins;
}

/**
 * Encode mono or interleaved PCM Float32Array into a standard RIFF WAVE 16-bit PCM Uint8Array.
 */
export function encodeWavPcm16(samples: Float32Array, sampleRate = 22050, channels = 1): Uint8Array {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

/**
 * Decode a 16-bit PCM RIFF WAVE Uint8Array back into an `AudioPcmBuffer`.
 */
export function decodeWavPcm(bytes: Uint8Array): AudioPcmBuffer {
  if (bytes.byteLength < 44) throw new Error('Invalid WAV file: shorter than 44-byte header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== 'RIFF' || wave !== 'WAVE') throw new Error('Invalid WAV file: missing RIFF/WAVE header');

  const channels = Math.max(1, view.getUint16(22, true));
  const sampleRate = Math.max(8000, view.getUint32(24, true));
  const bitsPerSample = view.getUint16(34, true);

  // Locate `data` chunk
  let pos = 12;
  let dataStart = 44;
  let dataLen = bytes.byteLength - 44;
  while (pos + 8 <= bytes.byteLength) {
    const id = String.fromCharCode(view.getUint8(pos), view.getUint8(pos + 1), view.getUint8(pos + 2), view.getUint8(pos + 3));
    const size = view.getUint32(pos + 4, true);
    if (id === 'data') {
      dataStart = pos + 8;
      dataLen = Math.min(size, bytes.byteLength - dataStart);
      break;
    }
    pos += 8 + size + (size % 2);
  }

  const sampleCount = bitsPerSample === 8 ? dataLen : Math.floor(dataLen / 2);
  const monoLen = Math.floor(sampleCount / channels);
  const out = new Float32Array(monoLen);
  for (let i = 0; i < monoLen; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      const idx = i * channels + c;
      if (bitsPerSample === 8) {
        sum += (view.getUint8(dataStart + idx) - 128) / 128;
      } else {
        sum += view.getInt16(dataStart + idx * 2, true) / 32768;
      }
    }
    out[i] = sum / channels;
  }
  return { sampleRate, channels: 1, samples: out, durationSec: out.length / sampleRate };
}

/* =========================================================================
 * 2. LOW-LEVEL FRAME-BY-FRAME VIDEO RGBA GENERATOR, PIXEL/KERNEL DSP & HISTOGRAM
 * ========================================================================= */

export interface VideoFrameRgba {
  width: number;
  height: number;
  frameIndex: number;
  data: Uint8ClampedArray;
}

export interface VideoDspOpSpec {
  kind: VideoDspKind;
  amount: number;
  param2: number;
  keyHex?: string;
  lutPreset?: 'warm' | 'cool' | 'noir' | 'cinema';
  bypass?: boolean;
}

export interface FrameRgbHistogram {
  r: number[];
  g: number[];
  b: number[];
  lumaMean: number;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function parseHexRgb(hex: string | undefined): [number, number, number] {
  const c = (hex || '#00ff00').replace('#', '').trim();
  if (c.length === 6) {
    return [parseInt(c.slice(0, 2), 16) || 0, parseInt(c.slice(2, 4), 16) || 0, parseInt(c.slice(4, 6), 16) || 0];
  }
  return [0, 255, 0];
}

/**
 * Deterministic frame-by-frame synthetic RGBA video generator for instant editing & testing.
 */
export function generateSyntheticVideoFrame(
  pattern: VideoSourceKind,
  width = 320,
  height = 180,
  frameIndex = 0,
  fps = 24
): VideoFrameRgba {
  const w = Math.max(32, Math.min(1280, Math.round(width)));
  const h = Math.max(32, Math.min(720, Math.round(height)));
  const data = new Uint8ClampedArray(w * h * 4);
  const t = frameIndex / Math.max(1, fps);

  const smpte: Array<[number, number, number]> = [
    [235, 235, 235],
    [235, 235, 16],
    [16, 235, 235],
    [16, 235, 16],
    [235, 16, 235],
    [235, 16, 16],
    [16, 16, 235]
  ];

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const idx = (y * w + x) * 4;
      let r = 16, g = 24, b = 42;

      if (pattern === 'color_bars') {
        const bar = Math.min(6, Math.floor(((nx + t * 0.08) % 1) * 7));
        [r, g, b] = smpte[bar];
        if (ny > 0.78) {
          const lum = clampByte(nx * 255);
          r = lum; g = lum; b = lum;
        }
      } else if (pattern === 'plasma_wave' || pattern === 'file_url') {
        const v1 = Math.sin(nx * 10 + t * 2.4);
        const v2 = Math.sin(ny * 8 - t * 1.8);
        const v3 = Math.sin((nx + ny) * 9 + t * 3.1);
        const cx = nx - 0.5, cy = ny - 0.5;
        const v4 = Math.sin(Math.hypot(cx, cy) * 18 - t * 3.5);
        const v = (v1 + v2 + v3 + v4) * 0.25;
        r = clampByte(128 + 120 * Math.sin(v * Math.PI));
        g = clampByte(128 + 120 * Math.sin(v * Math.PI + 2.094));
        b = clampByte(128 + 120 * Math.sin(v * Math.PI + 4.188));
      } else if (pattern === 'moving_grid') {
        const gx = ((x + Math.round(t * 60)) % 24) < 2;
        const gy = ((y + Math.round(t * 36)) % 24) < 2;
        const dx = nx - (0.5 + 0.25 * Math.cos(t * 2));
        const dy = ny - (0.5 + 0.25 * Math.sin(t * 2.5));
        const orb = Math.hypot(dx * (w / h), dy) < 0.16;
        if (orb) {
          r = 56; g = 189; b = 248;
        } else if (gx || gy) {
          r = 99; g = 102; b = 241;
        } else {
          r = 15; g = 23; b = 42;
        }
      } else if (pattern === 'kinetic_bars') {
        const col = Math.floor(nx * 12);
        const barH = 0.2 + 0.7 * (0.5 + 0.5 * Math.sin(t * 4 + col * 0.65));
        if (1 - ny <= barH) {
          r = clampByte(40 + col * 18);
          g = clampByte(220 - col * 10);
          b = 245;
        } else {
          r = 11; g = 17; b = 32;
        }
      } else {
        // countdown_slate
        const dx = (nx - 0.5) * (w / h);
        const dy = ny - 0.5;
        const dist = Math.hypot(dx, dy);
        const ang = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
        const sweep = (t * 1.0) % 1;
        if (Math.abs(dist - 0.36) < 0.015 || Math.abs(dist - 0.24) < 0.01) {
          r = 248; g = 250; b = 252;
        } else if (Math.abs(nx - 0.5) < 0.004 || Math.abs(ny - 0.5) < 0.006) {
          r = 148; g = 163; b = 184;
        } else if (dist < 0.36 && ang < sweep) {
          r = 30; g = 64; b = 175;
        } else {
          r = 30; g = 41; b = 59;
        }
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  return { width: w, height: h, frameIndex, data };
}

function convolve3x3(src: Uint8ClampedArray, w: number, h: number, kernel: readonly number[], divisor = 1): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      let ki = 0;
      for (let ky = -1; ky <= 1; ky++) {
        const py = Math.max(0, Math.min(h - 1, y + ky));
        for (let kx = -1; kx <= 1; kx++) {
          const px = Math.max(0, Math.min(w - 1, x + kx));
          const pi = (py * w + px) * 4;
          const kv = kernel[ki++];
          r += src[pi] * kv;
          g += src[pi + 1] * kv;
          b += src[pi + 2] * kv;
        }
      }
      const oi = (y * w + x) * 4;
      out[oi] = clampByte(r / divisor);
      out[oi + 1] = clampByte(g / divisor);
      out[oi + 2] = clampByte(b / divisor);
      out[oi + 3] = src[oi + 3];
    }
  }
  return out;
}

/**
 * Execute a low-level per-pixel & 3×3 convolution kernel Video DSP chain on an RGBA frame buffer.
 */
export function applyVideoDspChain(
  input: Uint8ClampedArray,
  width: number,
  height: number,
  ops: readonly VideoDspOpSpec[]
): Uint8ClampedArray {
  let buf: Uint8ClampedArray = new Uint8ClampedArray(input);

  for (const op of ops) {
    if (op.bypass) continue;
    const amt = Number.isFinite(op.amount) ? op.amount : 1;
    const p2 = Number.isFinite(op.param2) ? op.param2 : 0;

    switch (op.kind) {
      case 'brightness_contrast': {
        const bright = amt; // -100..100
        const contrast = (100 + p2) / 100; // p2 in -100..100
        for (let i = 0; i < buf.length; i += 4) {
          buf[i] = clampByte((buf[i] - 128) * contrast + 128 + bright);
          buf[i + 1] = clampByte((buf[i + 1] - 128) * contrast + 128 + bright);
          buf[i + 2] = clampByte((buf[i + 2] - 128) * contrast + 128 + bright);
        }
        break;
      }
      case 'saturation_hue': {
        const sat = Math.max(0, Math.min(3, amt));
        for (let i = 0; i < buf.length; i += 4) {
          const luma = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
          buf[i] = clampByte(luma + (buf[i] - luma) * sat);
          buf[i + 1] = clampByte(luma + (buf[i + 1] - luma) * sat);
          buf[i + 2] = clampByte(luma + (buf[i + 2] - luma) * sat);
        }
        break;
      }
      case 'grayscale': {
        const mix = Math.max(0, Math.min(1, amt));
        for (let i = 0; i < buf.length; i += 4) {
          const l = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
          buf[i] = clampByte(buf[i] * (1 - mix) + l * mix);
          buf[i + 1] = clampByte(buf[i + 1] * (1 - mix) + l * mix);
          buf[i + 2] = clampByte(buf[i + 2] * (1 - mix) + l * mix);
        }
        break;
      }
      case 'sepia': {
        const mix = Math.max(0, Math.min(1, amt));
        for (let i = 0; i < buf.length; i += 4) {
          const r = buf[i], g = buf[i + 1], b = buf[i + 2];
          const sr = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
          const sg = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
          const sb = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
          buf[i] = clampByte(r * (1 - mix) + sr * mix);
          buf[i + 1] = clampByte(g * (1 - mix) + sg * mix);
          buf[i + 2] = clampByte(b * (1 - mix) + sb * mix);
        }
        break;
      }
      case 'invert': {
        const mix = Math.max(0, Math.min(1, amt));
        for (let i = 0; i < buf.length; i += 4) {
          buf[i] = clampByte(buf[i] * (1 - mix) + (255 - buf[i]) * mix);
          buf[i + 1] = clampByte(buf[i + 1] * (1 - mix) + (255 - buf[i + 1]) * mix);
          buf[i + 2] = clampByte(buf[i + 2] * (1 - mix) + (255 - buf[i + 2]) * mix);
        }
        break;
      }
      case 'threshold': {
        const level = Math.max(0, Math.min(255, amt || 128));
        for (let i = 0; i < buf.length; i += 4) {
          const l = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
          const v = l >= level ? 255 : 0;
          buf[i] = v; buf[i + 1] = v; buf[i + 2] = v;
        }
        break;
      }
      case 'blur':
        buf = convolve3x3(buf, width, height, [1, 2, 1, 2, 4, 2, 1, 2, 1], 16);
        break;
      case 'sharpen': {
        const s = Math.max(0.2, Math.min(3, amt || 1));
        buf = convolve3x3(buf, width, height, [0, -s, 0, -s, 1 + 4 * s, -s, 0, -s, 0], 1);
        break;
      }
      case 'edge_detect': {
        const out = new Uint8ClampedArray(buf.length);
        const gain = Math.max(0.5, Math.min(4, amt || 1.4));
        const lumaAt = (px: number, py: number) => {
          const cx = Math.max(0, Math.min(width - 1, px));
          const cy = Math.max(0, Math.min(height - 1, py));
          const pi = (cy * width + cx) * 4;
          return 0.299 * buf[pi] + 0.587 * buf[pi + 1] + 0.114 * buf[pi + 2];
        };
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const gx =
              -lumaAt(x - 1, y - 1) + lumaAt(x + 1, y - 1) -
              2 * lumaAt(x - 1, y) + 2 * lumaAt(x + 1, y) -
              lumaAt(x - 1, y + 1) + lumaAt(x + 1, y + 1);
            const gy =
              -lumaAt(x - 1, y - 1) - 2 * lumaAt(x, y - 1) - lumaAt(x + 1, y - 1) +
              lumaAt(x - 1, y + 1) + 2 * lumaAt(x, y + 1) + lumaAt(x + 1, y + 1);
            const mag = clampByte(Math.hypot(gx, gy) * gain);
            const oi = (y * width + x) * 4;
            out[oi] = clampByte(mag * 0.35);
            out[oi + 1] = clampByte(mag * 0.9);
            out[oi + 2] = mag;
            out[oi + 3] = 255;
          }
        }
        buf = out;
        break;
      }
      case 'chroma_key': {
        const [kr, kg, kb] = parseHexRgb(op.keyHex || '#10eb10');
        const tol = Math.max(10, Math.min(200, amt || 75));
        for (let i = 0; i < buf.length; i += 4) {
          const dist = Math.hypot(buf[i] - kr, buf[i + 1] - kg, buf[i + 2] - kb);
          if (dist < tol) {
            buf[i] = 15; buf[i + 1] = 23; buf[i + 2] = 42; buf[i + 3] = 0;
          }
        }
        break;
      }
      case 'vignette': {
        const strength = Math.max(0, Math.min(1, amt || 0.55));
        const cx = width / 2, cy = height / 2;
        const maxD = Math.hypot(cx, cy) || 1;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const d = Math.hypot(x - cx, y - cy) / maxD;
            const factor = Math.max(0, 1 - strength * d * d);
            const i = (y * width + x) * 4;
            buf[i] = clampByte(buf[i] * factor);
            buf[i + 1] = clampByte(buf[i + 1] * factor);
            buf[i + 2] = clampByte(buf[i + 2] * factor);
          }
        }
        break;
      }
      case 'pixelate': {
        const block = Math.max(2, Math.min(32, Math.round(amt || 6)));
        for (let y = 0; y < height; y += block) {
          for (let x = 0; x < width; x += block) {
            const pi = (y * width + x) * 4;
            const r = buf[pi], g = buf[pi + 1], b = buf[pi + 2];
            for (let by = y; by < Math.min(height, y + block); by++) {
              for (let bx = x; bx < Math.min(width, x + block); bx++) {
                const oi = (by * width + bx) * 4;
                buf[oi] = r; buf[oi + 1] = g; buf[oi + 2] = b;
              }
            }
          }
        }
        break;
      }
      case 'flip_h': {
        const out = new Uint8ClampedArray(buf.length);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const si = (y * width + (width - 1 - x)) * 4;
            const di = (y * width + x) * 4;
            out[di] = buf[si]; out[di + 1] = buf[si + 1]; out[di + 2] = buf[si + 2]; out[di + 3] = buf[si + 3];
          }
        }
        buf = out;
        break;
      }
      case 'flip_v': {
        const out = new Uint8ClampedArray(buf.length);
        for (let y = 0; y < height; y++) {
          const sy = height - 1 - y;
          for (let x = 0; x < width; x++) {
            const si = (sy * width + x) * 4;
            const di = (y * width + x) * 4;
            out[di] = buf[si]; out[di + 1] = buf[si + 1]; out[di + 2] = buf[si + 2]; out[di + 3] = buf[si + 3];
          }
        }
        buf = out;
        break;
      }
      case 'lut_grade': {
        const preset = op.lutPreset || 'cinema';
        const mix = Math.max(0, Math.min(1, amt || 0.75));
        for (let i = 0; i < buf.length; i += 4) {
          const r = buf[i], g = buf[i + 1], b = buf[i + 2];
          let tr = r, tg = g, tb = b;
          if (preset === 'warm') { tr = r * 1.12 + 10; tg = g * 1.03; tb = b * 0.86; }
          else if (preset === 'cool') { tr = r * 0.86; tg = g * 1.02; tb = b * 1.16 + 8; }
          else if (preset === 'noir') {
            const l = 0.299 * r + 0.587 * g + 0.114 * b;
            const c = (l - 128) * 1.35 + 128;
            tr = c; tg = c; tb = c * 1.04;
          } else {
            // cinema teal & orange
            const l = (r + g + b) / 3;
            tr = l > 128 ? r * 1.12 : r * 0.9;
            tg = g * 1.02;
            tb = l <= 128 ? b * 1.18 : b * 0.92;
          }
          buf[i] = clampByte(r * (1 - mix) + tr * mix);
          buf[i + 1] = clampByte(g * (1 - mix) + tg * mix);
          buf[i + 2] = clampByte(b * (1 - mix) + tb * mix);
        }
        break;
      }
    }
  }
  return buf;
}

export function computeFrameRgbHistogram(data: Uint8ClampedArray, bins = 32): FrameRgbHistogram {
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  let lumaSum = 0;
  const pxCount = Math.max(1, data.length / 4);
  for (let i = 0; i < data.length; i += 4) {
    r[Math.min(bins - 1, Math.floor((data[i] / 256) * bins))]++;
    g[Math.min(bins - 1, Math.floor((data[i + 1] / 256) * bins))]++;
    b[Math.min(bins - 1, Math.floor((data[i + 2] / 256) * bins))]++;
    lumaSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const maxBin = Math.max(1, ...r, ...g, ...b);
  return {
    r: r.map((v) => v / maxBin),
    g: g.map((v) => v / maxBin),
    b: b.map((v) => v / maxBin),
    lumaMean: lumaSum / pxCount
  };
}

/* =========================================================================
 * 3. GRAPH PIPELINE RESOLVERS (Audio & Video DSP Chain Traversal)
 * ========================================================================= */

export function resolveAudioPipeline(
  targetNodeId: string,
  graph: SpecGraph,
  env: RuntimeStateMap
): { clips: AudioClipNode[]; dspOps: AudioDspOpSpec[]; dspNodes: AudioDspNode[] } {
  const clips: AudioClipNode[] = [];
  const dspNodes: AudioDspNode[] = [];
  const visited = new Set<string>();

  const walk = (nodeId: string, portId: string) => {
    const incoming = graph.edges.filter((e) => e.toNode === nodeId && e.toPort === portId);
    for (const edge of incoming) {
      if (visited.has(edge.fromNode)) continue;
      visited.add(edge.fromNode);
      const src = graph.nodes.find((n) => n.id === edge.fromNode);
      if (!src) continue;
      if (src.kind === 'audio_clip') {
        clips.push(src);
      } else if (src.kind === 'audio_dsp') {
        walk(src.id, 'in');
        dspNodes.push(src);
      }
    }
  };

  walk(targetNodeId, 'audio');
  const dspOps: AudioDspOpSpec[] = dspNodes.map((n) => ({
    kind: n.dspKind,
    param1: evalNumericExpr(n.param1Expr, env, 0),
    param2: evalNumericExpr(n.param2Expr, env, 0.707),
    mix: evalNumericExpr(n.mixExpr, env, 1),
    bypass: Boolean(n.bypass)
  }));
  return { clips, dspOps, dspNodes };
}

export function resolveVideoPipeline(
  targetNodeId: string,
  graph: SpecGraph,
  env: RuntimeStateMap
): { clips: VideoClipNode[]; dspOps: VideoDspOpSpec[]; dspNodes: VideoDspNode[] } {
  const clips: VideoClipNode[] = [];
  const dspNodes: VideoDspNode[] = [];
  const visited = new Set<string>();

  const walk = (nodeId: string, portId: string) => {
    const incoming = graph.edges.filter((e) => e.toNode === nodeId && e.toPort === portId);
    for (const edge of incoming) {
      if (visited.has(edge.fromNode)) continue;
      visited.add(edge.fromNode);
      const src = graph.nodes.find((n) => n.id === edge.fromNode);
      if (!src) continue;
      if (src.kind === 'video_clip') {
        clips.push(src);
      } else if (src.kind === 'video_dsp') {
        walk(src.id, 'in');
        dspNodes.push(src);
      }
    }
  };

  walk(targetNodeId, 'video');
  const dspOps: VideoDspOpSpec[] = dspNodes.map((n) => ({
    kind: n.dspKind,
    amount: evalNumericExpr(n.amountExpr, env, 1),
    param2: evalNumericExpr(n.param2Expr, env, 0),
    keyHex: n.keyHex,
    lutPreset: n.lutPreset,
    bypass: Boolean(n.bypass)
  }));
  return { clips, dspOps, dspNodes };
}

export function formatTimecode(frameIndex: number, fps: number): string {
  const f = Math.max(0, Math.floor(frameIndex));
  const safeFps = Math.max(1, Math.round(fps));
  const totalSec = Math.floor(f / safeFps);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const remFrames = f % safeFps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(remFrames).padStart(2, '0')}`;
}
