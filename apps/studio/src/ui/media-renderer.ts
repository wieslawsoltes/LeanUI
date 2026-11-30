import {
  applyAudioDspChain,
  applyVideoDspChain,
  computeAudioMeter,
  computeFftMagnitudeSpectrum,
  computeFrameRgbHistogram,
  computeWaveformPeaks,
  decodeWavPcm,
  encodeWavPcm16,
  evalNumericExpr,
  formatTimecode,
  generateAudioSignal,
  generateSyntheticVideoFrame,
  resolveAudioPipeline,
  resolveVideoPipeline,
  trimAudioBuffer,
  type AudioEditorNode,
  type AudioPcmBuffer,
  type RuntimeStateMap,
  type SpecGraph,
  type VideoEditorNode
} from '@leanui/core';

/* =========================================================================
 * SHARED HELPERS: 50ms TASK YIELDING & SAFE FILE I/O
 * ========================================================================= */

/**
 * Cooperative main-thread yield implementing modern-web-guidance `break-up-long-tasks`:
 * feature-detects `scheduler.yield()` and falls back to `setTimeout(..., 0)` so heavy
 * frame-by-frame pixel DSP, filmstrip rendering, and WAV encoding stay INP-responsive.
 */
async function yieldToMain(): Promise<void> {
  const win = typeof window !== 'undefined' ? (window as unknown as { scheduler?: { yield?: () => Promise<void> } }) : null;
  if (win && 'scheduler' in win && win.scheduler && 'yield' in win.scheduler && typeof win.scheduler.yield === 'function') {
    await win.scheduler.yield();
  } else {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

function downloadBinary(filename: string, bytes: Uint8Array | Blob, mime: string): void {
  try {
    const blob =
      bytes instanceof Blob
        ? bytes
        : new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {
    // Ignore in restricted headless contexts
  }
}

/* =========================================================================
 * 1. INTERACTIVE AUDIO EDITOR, WAVEFORM, FFT SPECTRUM & WAV DSP ENGINE
 * ========================================================================= */

interface AudioEditorSession {
  importedBuffer: AudioPcmBuffer | null;
  importedName: string | null;
  bypassDsp: boolean;
  trimStartFrac: number;
  trimEndFrac: number;
  playheadFrac: number;
  extraReverse: boolean;
  extraNormalize: boolean;
}

const audioSessionStore = new Map<string, AudioEditorSession>();

export interface MountMediaOptions {
  compact?: boolean;
  onPlay?: () => void;
  onFrame?: () => void;
  onExport?: () => void;
}

export function mountAudioEditorControl(
  hostEl: HTMLElement,
  node: AudioEditorNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: MountMediaOptions = {}
): void {
  hostEl.className = 'media-host media-audio-host';
  hostEl.innerHTML = '';

  const session: AudioEditorSession = audioSessionStore.get(node.id) ?? {
    importedBuffer: null,
    importedName: null,
    bypassDsp: false,
    trimStartFrac: 0,
    trimEndFrac: 1,
    playheadFrac: 0,
    extraReverse: false,
    extraNormalize: false
  };
  audioSessionStore.set(node.id, session);

  const pipeline = resolveAudioPipeline(node.id, graph, env);
  const primaryClip = pipeline.clips[0];
  const sampleRate = primaryClip?.sampleRate || node.sampleRate || 22050;
  const freqHz = evalNumericExpr(primaryClip?.freqHzExpr, env, 220);

  const computeProcessedBuffer = (): AudioPcmBuffer => {
    let base: AudioPcmBuffer =
      session.importedBuffer ??
      generateAudioSignal(
        primaryClip?.sourceKind || 'synth_chord',
        sampleRate,
        primaryClip?.durationSec || 2.0,
        freqHz,
        0.74
      );
    const sSec = session.trimStartFrac * base.durationSec;
    const eSec = Math.max(sSec + 0.05, session.trimEndFrac * base.durationSec);
    if (session.trimStartFrac > 0.001 || session.trimEndFrac < 0.999) {
      base = trimAudioBuffer(base, sSec, eSec);
    }
    const ops = session.bypassDsp ? [] : [...pipeline.dspOps];
    if (session.extraReverse) ops.push({ kind: 'reverse', param1: 0, param2: 0, mix: 1 });
    if (session.extraNormalize) ops.push({ kind: 'normalize', param1: -1, param2: 0, mix: 1 });
    const samples = ops.length ? applyAudioDspChain(base.samples, base.sampleRate, ops) : base.samples;
    return { sampleRate: base.sampleRate, channels: 1, samples, durationSec: samples.length / base.sampleRate };
  };

  let activeAudioCtx: AudioContext | null = null;
  let activeSource: AudioBufferSourceNode | null = null;

  const statusLine = document.createElement('p');
  statusLine.setAttribute('role', 'status');
  statusLine.className = 'media-status-line';

  // Top Header & Controls
  const head = document.createElement('div');
  head.className = 'media-toolbar';
  const badge = document.createElement('span');
  badge.className = 'media-badge media-badge-audio';
  badge.textContent = `AUDIO DSP • ${sampleRate}Hz • ${pipeline.dspNodes.length} DSP`;
  head.appendChild(badge);

  const mkBtn = (label: string, title: string, onClick: () => void, pressed?: boolean) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'media-btn';
    b.textContent = label;
    b.title = title;
    if (pressed !== undefined) b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', onClick);
    head.appendChild(b);
    return b;
  };

  const stopAudio = () => {
    try {
      activeSource?.stop();
    } catch {
      // already stopped
    }
    activeSource = null;
  };

  if (!opts.compact) {
    mkBtn('▶ Play', 'Play processed PCM audio via Web Audio API', async () => {
      stopAudio();
      const buf = computeProcessedBuffer();
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        activeAudioCtx = activeAudioCtx ?? new AudioCtx();
        if (activeAudioCtx.state === 'suspended') await activeAudioCtx.resume();
        const ab = activeAudioCtx.createBuffer(1, buf.samples.length, buf.sampleRate);
        ab.getChannelData(0).set(buf.samples);
        const src = activeAudioCtx.createBufferSource();
        src.buffer = ab;
        src.connect(activeAudioCtx.destination);
        src.start(0, session.playheadFrac * buf.durationSec);
        activeSource = src;
        statusLine.textContent = `Playing ${buf.durationSec.toFixed(2)}s PCM (${pipeline.dspNodes.length} DSP stages)`;
        opts.onPlay?.();
      } catch {
        statusLine.textContent = 'Web Audio playback unavailable in headless context';
      }
    });

    mkBtn('⏹ Stop', 'Stop playback', () => {
      stopAudio();
      statusLine.textContent = 'Playback stopped';
    });

    const bypBtn = mkBtn(
      'Bypass DSP',
      'Toggle DSP chain bypass',
      () => {
        session.bypassDsp = !session.bypassDsp;
        bypBtn.setAttribute('aria-pressed', session.bypassDsp ? 'true' : 'false');
        redrawAll();
        statusLine.textContent = session.bypassDsp ? 'DSP chain bypassed' : 'DSP chain active';
      },
      session.bypassDsp
    );

    const revBtn = mkBtn(
      '⇄ Rev',
      'Reverse audio buffer',
      () => {
        session.extraReverse = !session.extraReverse;
        revBtn.setAttribute('aria-pressed', session.extraReverse ? 'true' : 'false');
        redrawAll();
      },
      session.extraReverse
    );

    const normBtn = mkBtn(
      'Norm -1dB',
      'Normalize peak amplitude to -1 dB',
      () => {
        session.extraNormalize = !session.extraNormalize;
        normBtn.setAttribute('aria-pressed', session.extraNormalize ? 'true' : 'false');
        redrawAll();
      },
      session.extraNormalize
    );

    if (node.allowImport) {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'audio/*,.wav,.mp3,.ogg,.webm';
      fileInput.hidden = true;
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        const arr = new Uint8Array(await file.arrayBuffer());
        try {
          if (file.name.toLowerCase().endsWith('.wav')) {
            session.importedBuffer = decodeWavPcm(arr);
          } else {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new AudioCtx();
            const decoded = await ctx.decodeAudioData(arr.buffer.slice(0));
            const samples = new Float32Array(decoded.getChannelData(0));
            session.importedBuffer = { sampleRate: decoded.sampleRate, channels: 1, samples, durationSec: decoded.duration };
            await ctx.close();
          }
          session.importedName = file.name;
          session.trimStartFrac = 0;
          session.trimEndFrac = 1;
          redrawAll();
          statusLine.textContent = `Imported ${file.name} (${session.importedBuffer.durationSec.toFixed(2)}s)`;
        } catch (err) {
          statusLine.textContent = `Import failed: ${err instanceof Error ? err.message : String(err)}`;
        }
      });
      hostEl.appendChild(fileInput);
      mkBtn('⬆ Import', 'Import WAV/MP3/OGG audio file', () => fileInput.click());
    }

    if (node.allowExport) {
      mkBtn('⬇ WAV', 'Export processed 16-bit PCM WAV file', async () => {
        const buf = computeProcessedBuffer();
        await yieldToMain();
        const wav = encodeWavPcm16(buf.samples, buf.sampleRate, 1);
        downloadBinary(`${(node.name || 'audio').toLowerCase()}.wav`, wav, 'audio/wav');
        statusLine.textContent = `Exported ${(wav.byteLength / 1024).toFixed(1)} KB WAV (${buf.sampleRate}Hz 16-bit PCM)`;
        opts.onExport?.();
      });

      mkBtn('💾 Save', 'Save Audio DSP project JSON', () => {
        const payload = JSON.stringify(
          {
            kind: 'leanui-audio-project',
            title: node.title,
            sampleRate,
            bypassDsp: session.bypassDsp,
            trimStartFrac: session.trimStartFrac,
            trimEndFrac: session.trimEndFrac,
            extraReverse: session.extraReverse,
            extraNormalize: session.extraNormalize,
            dspChain: pipeline.dspOps
          },
          null,
          2
        );
        downloadBinary(`${(node.name || 'audio').toLowerCase()}.leanui-media.json`, new TextEncoder().encode(payload), 'application/json');
        statusLine.textContent = 'Saved .leanui-media.json project';
        opts.onExport?.();
      });

      const projInput = document.createElement('input');
      projInput.type = 'file';
      projInput.accept = '.json,.leanui-media.json,application/json';
      projInput.hidden = true;
      projInput.addEventListener('change', async () => {
        const file = projInput.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text()) as Partial<AudioEditorSession>;
          if (typeof parsed.bypassDsp === 'boolean') session.bypassDsp = parsed.bypassDsp;
          if (typeof parsed.trimStartFrac === 'number') session.trimStartFrac = Math.max(0, Math.min(0.95, parsed.trimStartFrac));
          if (typeof parsed.trimEndFrac === 'number') session.trimEndFrac = Math.max(session.trimStartFrac + 0.05, Math.min(1, parsed.trimEndFrac));
          if (typeof parsed.extraReverse === 'boolean') session.extraReverse = parsed.extraReverse;
          if (typeof parsed.extraNormalize === 'boolean') session.extraNormalize = parsed.extraNormalize;
          redrawAll();
          statusLine.textContent = `Loaded media project ${file.name}`;
        } catch {
          statusLine.textContent = 'Invalid media project JSON';
        }
      });
      hostEl.appendChild(projInput);
      mkBtn('📂 Load', 'Load saved .leanui-media.json project', () => projInput.click());
    }
  }
  hostEl.appendChild(head);

  // Waveform Canvas
  const waveCanvas = document.createElement('canvas');
  waveCanvas.className = 'media-canvas media-waveform-canvas';
  waveCanvas.width = 460;
  waveCanvas.height = opts.compact ? 74 : 108;
  waveCanvas.setAttribute('role', 'img');
  waveCanvas.setAttribute('aria-label', node.ariaLabel || 'Audio Waveform Display');
  if (node.showWaveform !== false) hostEl.appendChild(waveCanvas);

  // Interactive waveform scrubbing
  waveCanvas.addEventListener('pointerdown', (ev) => {
    const rect = waveCanvas.getBoundingClientRect();
    session.playheadFrac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    redrawAll();
  });

  // Spectrum + Meter Row
  const lowerRow = document.createElement('div');
  lowerRow.className = 'media-lower-row';
  const specCanvas = document.createElement('canvas');
  specCanvas.className = 'media-canvas media-spectrum-canvas';
  specCanvas.width = 320;
  specCanvas.height = 64;
  specCanvas.setAttribute('role', 'img');
  specCanvas.setAttribute('aria-label', 'Audio FFT Frequency Spectrum');

  const meterEl = document.createElement('div');
  meterEl.className = 'media-meter-box';

  if (node.showSpectrum && !opts.compact) lowerRow.appendChild(specCanvas);
  if (node.showMeters && !opts.compact) lowerRow.appendChild(meterEl);
  if (lowerRow.childElementCount > 0) hostEl.appendChild(lowerRow);

  // Native accessible <audio controls> preview strip (follows `lazy-load-video-and-audio`)
  const audioEl = document.createElement('audio');
  audioEl.controls = true;
  audioEl.preload = 'metadata';
  audioEl.className = 'media-native-audio';
  if (node.lazyLoad) audioEl.setAttribute('loading', 'lazy');
  if (!opts.compact) hostEl.appendChild(audioEl);

  if (!opts.compact) hostEl.appendChild(statusLine);

  let prevBlobUrl: string | null = null;

  const redrawAll = () => {
    const buf = computeProcessedBuffer();
    const peaks = computeWaveformPeaks(buf.samples, 180);
    const meter = computeAudioMeter(buf.samples);

    // Draw Waveform
    const wCtx = waveCanvas.getContext('2d');
    if (wCtx) {
      const w = waveCanvas.width, h = waveCanvas.height, mid = h / 2;
      wCtx.fillStyle = '#0b1120';
      wCtx.fillRect(0, 0, w, h);
      wCtx.strokeStyle = 'rgba(148,163,184,0.18)';
      wCtx.beginPath();
      wCtx.moveTo(0, mid);
      wCtx.lineTo(w, mid);
      wCtx.stroke();

      const barW = w / Math.max(1, peaks.length);
      wCtx.fillStyle = session.bypassDsp ? '#94a3b8' : '#10b981';
      for (let i = 0; i < peaks.length; i++) {
        const yTop = mid - peaks[i].max * (mid - 6);
        const yBot = mid - peaks[i].min * (mid - 6);
        wCtx.fillRect(i * barW, yTop, Math.max(1, barW - 0.6), Math.max(1.5, yBot - yTop));
      }

      // Playhead line
      const px = session.playheadFrac * w;
      wCtx.strokeStyle = '#f59e0b';
      wCtx.lineWidth = 2;
      wCtx.beginPath();
      wCtx.moveTo(px, 0);
      wCtx.lineTo(px, h);
      wCtx.stroke();

      // Label
      wCtx.fillStyle = '#e2e8f0';
      wCtx.font = '600 10.5px ui-monospace, monospace';
      wCtx.fillText(
        `${session.importedName || primaryClip?.name || 'Synth'} • ${buf.durationSec.toFixed(2)}s • ${buf.samples.length} samples`,
        8,
        14
      );
    }

    // Draw FFT Spectrum
    const sCtx = specCanvas.getContext('2d');
    if (sCtx && node.showSpectrum && !opts.compact) {
      const w = specCanvas.width, h = specCanvas.height;
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(0, 0, w, h);
      const offset = Math.floor(session.playheadFrac * Math.max(0, buf.samples.length - 256));
      const bins = computeFftMagnitudeSpectrum(buf.samples, 256, offset);
      const bw = w / Math.max(1, bins.length);
      for (let i = 0; i < bins.length; i++) {
        const bh = bins[i] * (h - 10);
        sCtx.fillStyle = `hsl(${185 - i * 1.1}, 85%, 56%)`;
        sCtx.fillRect(i * bw, h - bh, Math.max(1, bw - 0.5), bh);
      }
      sCtx.fillStyle = '#94a3b8';
      sCtx.font = '600 9.5px ui-monospace, monospace';
      sCtx.fillText('FFT SPECTRUM (256-pt)', 6, 12);
    }

    // Update Meter Box
    if (node.showMeters && !opts.compact) {
      const peakPct = Math.round(Math.min(1, meter.peak) * 100);
      const rmsPct = Math.round(Math.min(1, meter.rms) * 100);
      meterEl.innerHTML = `
        <div class="media-meter-row"><span>PEAK</span><strong>${meter.peakDb.toFixed(1)} dB</strong></div>
        <div class="media-meter-track"><div class="media-meter-fill${meter.clipping ? ' clip' : ''}" style="width:${peakPct}%"></div></div>
        <div class="media-meter-row"><span>RMS</span><strong>${meter.rmsDb.toFixed(1)} dB</strong></div>
        <div class="media-meter-track"><div class="media-meter-fill rms" style="width:${rmsPct}%"></div></div>
      `;
    }

    // Bind native <audio controls> to live WAV Blob
    if (!opts.compact) {
      try {
        if (prevBlobUrl) URL.revokeObjectURL(prevBlobUrl);
        const wav = encodeWavPcm16(buf.samples, buf.sampleRate, 1);
        prevBlobUrl = URL.createObjectURL(new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' }));
        audioEl.src = prevBlobUrl;
      } catch {
        // Ignore in headless environments without Blob URLs
      }
    }
  };

  redrawAll();
}

/* =========================================================================
 * 2. FRAME-BY-FRAME VIDEO EDITOR, PIXEL/KERNEL DSP, FILMSTRIP & EXPORTER
 * ========================================================================= */

interface VideoEditorSession {
  currentFrame: number;
  inFrame: number;
  outFrame: number;
  playing: boolean;
  bypassDsp: boolean;
  paintMode: boolean;
  paintColor: string;
  frameOrder: number[];
  perFramePaint: Map<number, Array<{ x: number; y: number; color: string }>>;
  importedFrames: Map<number, Uint8ClampedArray>;
  importedName: string | null;
}

const videoSessionStore = new Map<string, VideoEditorSession>();

export function mountVideoEditorControl(
  hostEl: HTMLElement,
  node: VideoEditorNode,
  graph: SpecGraph,
  env: RuntimeStateMap,
  opts: MountMediaOptions = {}
): void {
  hostEl.className = 'media-host media-video-host';
  hostEl.innerHTML = '';

  const pipeline = resolveVideoPipeline(node.id, graph, env);
  const primaryClip = pipeline.clips[0];
  const width = Math.max(160, Math.min(640, primaryClip?.widthPx || node.widthPx || 320));
  const height = Math.max(90, Math.min(360, primaryClip?.heightPx || node.heightPx || 180));
  const fps = Math.max(1, Math.min(60, primaryClip?.fps || node.fps || 24));
  const totalFrames = Math.max(4, Math.min(240, primaryClip?.frameCount || 48));

  const session: VideoEditorSession = videoSessionStore.get(node.id) ?? {
    currentFrame: Math.max(0, primaryClip?.inFrame || 0),
    inFrame: Math.max(0, primaryClip?.inFrame || 0),
    outFrame: Math.min(totalFrames - 1, primaryClip?.outFrame ?? totalFrames - 1),
    playing: false,
    bypassDsp: false,
    paintMode: false,
    paintColor: '#f43f5e',
    frameOrder: Array.from({ length: totalFrames }, (_, i) => i),
    perFramePaint: new Map(),
    importedFrames: new Map(),
    importedName: null
  };
  videoSessionStore.set(node.id, session);

  const getProcessedFrame = (timelineIdx: number): Uint8ClampedArray => {
    const safeIdx = Math.max(0, Math.min(session.frameOrder.length - 1, timelineIdx));
    const sourceFrameNo = session.frameOrder[safeIdx] ?? safeIdx;
    const raw =
      session.importedFrames.get(sourceFrameNo) ??
      generateSyntheticVideoFrame(primaryClip?.sourceKind || 'plasma_wave', width, height, sourceFrameNo, fps).data;
    const processed =
      session.bypassDsp || pipeline.dspOps.length === 0
        ? new Uint8ClampedArray(raw)
        : applyVideoDspChain(raw, width, height, pipeline.dspOps);
    return processed;
  };

  const statusLine = document.createElement('p');
  statusLine.setAttribute('role', 'status');
  statusLine.className = 'media-status-line';

  // Toolbar
  const bar = document.createElement('div');
  bar.className = 'media-toolbar';
  const badge = document.createElement('span');
  badge.className = 'media-badge media-badge-video';
  badge.textContent = `VIDEO ${width}×${height} @ ${fps}fps • ${pipeline.dspNodes.length} DSP`;
  bar.appendChild(badge);

  const timecodeEl = document.createElement('span');
  timecodeEl.className = 'media-timecode';

  let playTimer: number | null = null;
  let playBtn: HTMLButtonElement | null = null;

  const stopPlayback = () => {
    session.playing = false;
    if (playTimer !== null) {
      window.clearInterval(playTimer);
      playTimer = null;
    }
    if (playBtn) {
      playBtn.textContent = '▶ Play';
      playBtn.setAttribute('aria-pressed', 'false');
    }
  };

  const stepFrame = (delta: number) => {
    const minF = Math.max(0, session.inFrame);
    const maxF = Math.min(session.frameOrder.length - 1, session.outFrame);
    let next = session.currentFrame + delta;
    if (next > maxF) next = minF;
    if (next < minF) next = maxF;
    session.currentFrame = next;
    renderCurrentFrame();
    opts.onFrame?.();
  };

  const mkBtn = (label: string, title: string, onClick: () => void, pressed?: boolean) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'media-btn';
    b.textContent = label;
    b.title = title;
    if (pressed !== undefined) b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', onClick);
    bar.appendChild(b);
    return b;
  };

  if (!opts.compact) {
    mkBtn('⏮', 'First frame (In point)', () => {
      stopPlayback();
      session.currentFrame = session.inFrame;
      renderCurrentFrame();
    });
    mkBtn('◀ -1f', 'Step back 1 frame', () => {
      stopPlayback();
      stepFrame(-1);
    });
    playBtn = mkBtn(
      session.playing ? '⏸ Pause' : '▶ Play',
      'Play / Pause frame-by-frame timeline',
      () => {
        if (session.playing) {
          stopPlayback();
          return;
        }
        // Respect prefers-reduced-motion unless explicitly started by click
        session.playing = true;
        if (playBtn) {
          playBtn.textContent = '⏸ Pause';
          playBtn.setAttribute('aria-pressed', 'true');
        }
        playTimer = window.setInterval(() => {
          if (!hostEl.isConnected) {
            stopPlayback();
            return;
          }
          stepFrame(1);
        }, Math.round(1000 / fps));
      },
      session.playing
    );
    mkBtn('+1f ▶', 'Step forward 1 frame', () => {
      stopPlayback();
      stepFrame(1);
    });
    mkBtn('⏭', 'Last frame (Out point)', () => {
      stopPlayback();
      session.currentFrame = Math.min(session.frameOrder.length - 1, session.outFrame);
      renderCurrentFrame();
    });

    const bypBtn = mkBtn(
      'Bypass DSP',
      'Toggle Video Pixel/Kernel DSP bypass',
      () => {
        session.bypassDsp = !session.bypassDsp;
        bypBtn.setAttribute('aria-pressed', session.bypassDsp ? 'true' : 'false');
        renderCurrentFrame();
      },
      session.bypassDsp
    );

    if (node.allowFramePaint) {
      const paintBtn = mkBtn(
        '✏ Paint Frame',
        'Toggle per-frame pixel annotation brush',
        () => {
          session.paintMode = !session.paintMode;
          paintBtn.setAttribute('aria-pressed', session.paintMode ? 'true' : 'false');
          frameCanvas.style.cursor = session.paintMode ? 'crosshair' : 'default';
        },
        session.paintMode
      );
    }

    mkBtn('Dup f', 'Duplicate current frame in timeline', () => {
      const curSrc = session.frameOrder[session.currentFrame] ?? session.currentFrame;
      session.frameOrder.splice(session.currentFrame + 1, 0, curSrc);
      session.outFrame = Math.min(session.frameOrder.length - 1, session.outFrame + 1);
      renderCurrentFrame();
      statusLine.textContent = `Duplicated frame #${session.currentFrame} (total ${session.frameOrder.length} frames)`;
    });

    mkBtn('Del f', 'Delete current frame from timeline', () => {
      if (session.frameOrder.length <= 2) return;
      session.frameOrder.splice(session.currentFrame, 1);
      session.outFrame = Math.min(session.frameOrder.length - 1, session.outFrame);
      session.currentFrame = Math.min(session.frameOrder.length - 1, session.currentFrame);
      renderCurrentFrame();
      statusLine.textContent = `Deleted frame (total ${session.frameOrder.length} frames)`;
    });

    if (node.allowImport) {
      const vInput = document.createElement('input');
      vInput.type = 'file';
      vInput.accept = 'video/*,.mp4,.webm,.mov';
      vInput.hidden = true;
      vInput.addEventListener('change', async () => {
        const file = vInput.files?.[0];
        if (!file) return;
        const vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.width = width;
        vid.height = height;
        const url = URL.createObjectURL(file);
        vid.src = url;
        statusLine.textContent = `Extracting frames from ${file.name}…`;
        try {
          await new Promise<void>((res, rej) => {
            vid.onloadedmetadata = () => res();
            vid.onerror = () => rej(new Error('Unsupported video codec'));
          });
          const sampleCount = Math.min(24, Math.max(4, Math.floor((vid.duration || 1) * 4)));
          const off = document.createElement('canvas');
          off.width = width;
          off.height = height;
          const octx = off.getContext('2d')!;
          session.importedFrames.clear();
          let deadline = performance.now() + 50;
          for (let i = 0; i < sampleCount; i++) {
            vid.currentTime = (i / Math.max(1, sampleCount - 1)) * Math.max(0.1, (vid.duration || 1) - 0.05);
            await new Promise<void>((r) => {
              vid.onseeked = () => r();
            });
            octx.drawImage(vid, 0, 0, width, height);
            session.importedFrames.set(i, new Uint8ClampedArray(octx.getImageData(0, 0, width, height).data));
            if (performance.now() >= deadline) {
              await yieldToMain();
              deadline = performance.now() + 50;
            }
          }
          session.frameOrder = Array.from({ length: sampleCount }, (_, i) => i);
          session.inFrame = 0;
          session.outFrame = sampleCount - 1;
          session.currentFrame = 0;
          session.importedName = file.name;
          renderCurrentFrame();
          statusLine.textContent = `Imported ${sampleCount} frames from ${file.name}`;
        } catch (err) {
          statusLine.textContent = `Video import failed: ${err instanceof Error ? err.message : String(err)}`;
        } finally {
          URL.revokeObjectURL(url);
        }
      });
      hostEl.appendChild(vInput);
      mkBtn('⬆ Import', 'Import MP4/WebM video file frame-by-frame', () => vInput.click());
    }

    if (node.allowExport) {
      mkBtn('⬇ PNG', 'Export current DSP-processed frame as PNG', () => {
        try {
          const a = document.createElement('a');
          a.href = frameCanvas.toDataURL('image/png');
          a.download = `${(node.name || 'video').toLowerCase()}-frame-${session.currentFrame}.png`;
          a.click();
          statusLine.textContent = `Exported frame #${session.currentFrame} PNG`;
          opts.onExport?.();
        } catch {
          statusLine.textContent = 'Frame PNG export unavailable';
        }
      });

      mkBtn('⬇ WebM', 'Render frame-by-frame DSP sequence to WebM video', async () => {
        if (typeof MediaRecorder === 'undefined' || typeof frameCanvas.captureStream !== 'function') {
          statusLine.textContent = 'MediaRecorder unavailable — use Frame PNG export';
          return;
        }
        stopPlayback();
        statusLine.textContent = 'Encoding frame-by-frame WebM video…';
        try {
          const stream = frameCanvas.captureStream(fps);
          const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : undefined });
          const chunks: BlobPart[] = [];
          rec.ondataavailable = (ev) => {
            if (ev.data.size > 0) chunks.push(ev.data);
          };
          const done = new Promise<Blob>((resolve) => {
            rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
          });
          rec.start();
          const startF = session.inFrame;
          const endF = Math.min(session.frameOrder.length - 1, Math.min(session.outFrame, startF + 23));
          let deadline = performance.now() + 50;
          for (let f = startF; f <= endF; f++) {
            session.currentFrame = f;
            renderCurrentFrame();
            if (performance.now() >= deadline) {
              await yieldToMain();
              deadline = performance.now() + 50;
            }
          }
          rec.stop();
          const webmBlob = await done;
          downloadBinary(`${(node.name || 'video').toLowerCase()}.webm`, webmBlob, 'video/webm');
          statusLine.textContent = `Exported ${(webmBlob.size / 1024).toFixed(1)} KB WebM (${endF - startF + 1} frames)`;
          opts.onExport?.();
        } catch (err) {
          statusLine.textContent = `WebM export error: ${err instanceof Error ? err.message : String(err)}`;
        }
      });

      mkBtn('💾 Save', 'Save Video Frame Timeline & DSP project JSON', () => {
        const payload = JSON.stringify(
          {
            kind: 'leanui-video-project',
            title: node.title,
            width,
            height,
            fps,
            inFrame: session.inFrame,
            outFrame: session.outFrame,
            frameOrder: session.frameOrder,
            bypassDsp: session.bypassDsp,
            dspChain: pipeline.dspOps
          },
          null,
          2
        );
        downloadBinary(`${(node.name || 'video').toLowerCase()}.leanui-media.json`, new TextEncoder().encode(payload), 'application/json');
        statusLine.textContent = 'Saved .leanui-media.json frame project';
        opts.onExport?.();
      });
    }
  }
  hostEl.appendChild(bar);

  // Main RGBA Frame Canvas
  const frameCanvas = document.createElement('canvas');
  frameCanvas.className = 'media-canvas media-video-canvas';
  frameCanvas.width = width;
  frameCanvas.height = height;
  frameCanvas.setAttribute('role', 'img');
  frameCanvas.setAttribute('aria-label', node.ariaLabel || 'Frame-by-Frame Video Editor Viewport');
  frameCanvas.style.width = '100%';
  frameCanvas.style.maxWidth = `${node.widthPx || 360}px`;
  frameCanvas.style.aspectRatio = `${width} / ${height}`;
  hostEl.appendChild(frameCanvas);

  // Per-frame pixel brush painting
  let isPainting = false;
  const paintAt = (ev: PointerEvent) => {
    if (!session.paintMode) return;
    const rect = frameCanvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * width;
    const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * height;
    const list = session.perFramePaint.get(session.currentFrame) ?? [];
    list.push({ x, y, color: session.paintColor });
    session.perFramePaint.set(session.currentFrame, list);
    renderCurrentFrame();
  };
  frameCanvas.addEventListener('pointerdown', (ev) => {
    if (!session.paintMode) return;
    isPainting = true;
    paintAt(ev);
  });
  frameCanvas.addEventListener('pointermove', (ev) => {
    if (isPainting) paintAt(ev);
  });
  frameCanvas.addEventListener('pointerup', () => {
    isPainting = false;
  });

  // Scrubber + Timecode Row
  const scrubRow = document.createElement('div');
  scrubRow.className = 'media-scrub-row';
  const scrubber = document.createElement('input');
  scrubber.type = 'range';
  scrubber.className = 'media-scrubber';
  scrubber.min = '0';
  scrubber.max = String(Math.max(0, session.frameOrder.length - 1));
  scrubber.value = String(session.currentFrame);
  scrubber.setAttribute('aria-label', 'Frame scrubber');
  scrubber.addEventListener('input', () => {
    stopPlayback();
    session.currentFrame = Number(scrubber.value) || 0;
    renderCurrentFrame();
    opts.onFrame?.();
  });
  if (!opts.compact) {
    scrubRow.appendChild(scrubber);
    scrubRow.appendChild(timecodeEl);
    hostEl.appendChild(scrubRow);
  }

  // Lower Strip: Filmstrip + RGB Histogram
  const lowerRow = document.createElement('div');
  lowerRow.className = 'media-lower-row';
  const filmstripEl = document.createElement('div');
  filmstripEl.className = 'media-filmstrip';
  const histCanvas = document.createElement('canvas');
  histCanvas.className = 'media-canvas media-hist-canvas';
  histCanvas.width = 140;
  histCanvas.height = 54;
  histCanvas.setAttribute('role', 'img');
  histCanvas.setAttribute('aria-label', 'Frame RGB Histogram');

  if (node.showFilmstrip && !opts.compact) lowerRow.appendChild(filmstripEl);
  if (node.showHistogram && !opts.compact) lowerRow.appendChild(histCanvas);
  if (lowerRow.childElementCount > 0) hostEl.appendChild(lowerRow);
  if (!opts.compact) hostEl.appendChild(statusLine);

  const renderCurrentFrame = () => {
    const rgba = getProcessedFrame(session.currentFrame);
    const ctx = frameCanvas.getContext('2d');
    if (ctx) {
      const imgData = ctx.createImageData(width, height);
      imgData.data.set(rgba);
      ctx.putImageData(imgData, 0, 0);

      // Draw per-frame painted dots
      const dots = session.perFramePaint.get(session.currentFrame) ?? [];
      for (const d of dots) {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle frame timecode HUD overlay
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.fillRect(6, 6, 134, 18);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.fillText(`F${String(session.currentFrame).padStart(3, '0')} · ${formatTimecode(session.currentFrame, fps)}`, 11, 18);
    }

    scrubber.max = String(Math.max(0, session.frameOrder.length - 1));
    scrubber.value = String(session.currentFrame);
    timecodeEl.textContent = `${formatTimecode(session.currentFrame, fps)} (${session.currentFrame + 1}/${session.frameOrder.length})`;

    // Update RGB Histogram
    if (node.showHistogram && !opts.compact) {
      const hCtx = histCanvas.getContext('2d');
      if (hCtx) {
        const hist = computeFrameRgbHistogram(rgba, 32);
        const hw = histCanvas.width, hh = histCanvas.height;
        hCtx.fillStyle = '#0b1120';
        hCtx.fillRect(0, 0, hw, hh);
        const bw = hw / 32;
        for (let i = 0; i < 32; i++) {
          hCtx.fillStyle = 'rgba(239,68,68,0.55)';
          hCtx.fillRect(i * bw, hh - hist.r[i] * (hh - 10), bw, hist.r[i] * (hh - 10));
          hCtx.fillStyle = 'rgba(16,185,129,0.55)';
          hCtx.fillRect(i * bw, hh - hist.g[i] * (hh - 10), bw, hist.g[i] * (hh - 10));
          hCtx.fillStyle = 'rgba(59,130,246,0.55)';
          hCtx.fillRect(i * bw, hh - hist.b[i] * (hh - 10), bw, hist.b[i] * (hh - 10));
        }
        hCtx.fillStyle = '#cbd5e1';
        hCtx.font = '600 9px ui-monospace, monospace';
        hCtx.fillText(`RGB · Y=${Math.round(hist.lumaMean)}`, 4, 10);
      }
    }
  };

  // Build compact interactive 6-thumbnail filmstrip asynchronously with 50ms yielding
  const buildFilmstrip = async () => {
    if (!node.showFilmstrip || opts.compact) return;
    filmstripEl.innerHTML = '';
    const thumbCount = Math.min(6, session.frameOrder.length);
    let deadline = performance.now() + 50;
    for (let i = 0; i < thumbCount; i++) {
      if (!hostEl.isConnected) return;
      const fIdx = Math.floor((i / Math.max(1, thumbCount - 1)) * (session.frameOrder.length - 1));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `media-thumb-btn${fIdx === session.currentFrame ? ' active' : ''}`;
      btn.title = `Jump to frame #${fIdx}`;
      const tc = document.createElement('canvas');
      tc.width = 48;
      tc.height = 27;
      const tctx = tc.getContext('2d');
      if (tctx) {
        const tmp = document.createElement('canvas');
        tmp.width = width;
        tmp.height = height;
        const tmpCtx = tmp.getContext('2d')!;
        const id = tmpCtx.createImageData(width, height);
        id.data.set(getProcessedFrame(fIdx));
        tmpCtx.putImageData(id, 0, 0);
        tctx.drawImage(tmp, 0, 0, 48, 27);
      }
      const lbl = document.createElement('span');
      lbl.textContent = `F${fIdx}`;
      btn.appendChild(tc);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        stopPlayback();
        session.currentFrame = fIdx;
        renderCurrentFrame();
      });
      filmstripEl.appendChild(btn);
      if (performance.now() >= deadline) {
        await yieldToMain();
        deadline = performance.now() + 50;
      }
    }
  };

  renderCurrentFrame();
  void buildFilmstrip();
}
