import {
  getNodesByKind,
  sanitizeIdent,
  type AudioClipNode,
  type AudioDspNode,
  type AudioEditorNode,
  type SpecGraph,
  type VideoClipNode,
  type VideoDspNode,
  type VideoEditorNode
} from '@leanui/core';

export function hasMediaNodes(graph: SpecGraph): boolean {
  return graph.nodes.some(
    (n) =>
      n.kind === 'audio_clip' ||
      n.kind === 'audio_dsp' ||
      n.kind === 'audio_editor' ||
      n.kind === 'video_clip' ||
      n.kind === 'video_dsp' ||
      n.kind === 'video_editor'
  );
}

function esc(s: string | undefined): string {
  return JSON.stringify(s ?? '');
}

/* =========================================================================
 * 1. LEAN 4 FORMAL AUDIO & VIDEO MEDIA DSP SPECIFICATION EMITTER
 * ========================================================================= */
export function emitLeanMediaSpecs(graph: SpecGraph): string[] {
  if (!hasMediaNodes(graph)) return [];
  const audioClips = getNodesByKind(graph.nodes, 'audio_clip');
  const audioDsps = getNodesByKind(graph.nodes, 'audio_dsp');
  const audioEditors = getNodesByKind(graph.nodes, 'audio_editor');
  const videoClips = getNodesByKind(graph.nodes, 'video_clip');
  const videoDsps = getNodesByKind(graph.nodes, 'video_dsp');
  const videoEditors = getNodesByKind(graph.nodes, 'video_editor');

  const lines: string[] = [
    '',
    '/-- =========================================================================',
    '    Low-Level Audio & Video Media DSP Stack Specifications & Formal Certificates',
    '    ========================================================================= -/',
    'structure AudioClipSpec where',
    '  name : String',
    '  sourceKind : String',
    '  sampleRateHz : Nat',
    '  durationMs : Nat',
    '  baseFreqHz : Nat',
    '  deriving Repr, BEq',
    '',
    'structure AudioDspSpec where',
    '  name : String',
    '  dspKind : String',
    '  param1Expr : String',
    '  param2Expr : String',
    '  bypass : Bool',
    '  deriving Repr, BEq',
    '',
    'structure AudioEditorSpec where',
    '  name : String',
    '  title : String',
    '  showSpectrum : Bool',
    '  showMeters : Bool',
    '  allowExport : Bool',
    '  deriving Repr, BEq',
    '',
    'structure VideoClipSpec where',
    '  name : String',
    '  sourceKind : String',
    '  widthPx : Nat',
    '  heightPx : Nat',
    '  fps : Nat',
    '  frameCount : Nat',
    '  deriving Repr, BEq',
    '',
    'structure VideoDspSpec where',
    '  name : String',
    '  dspKind : String',
    '  param1Expr : String',
    '  param2Expr : String',
    '  bypass : Bool',
    '  deriving Repr, BEq',
    '',
    'structure VideoEditorSpec where',
    '  name : String',
    '  title : String',
    '  frameStepEditing : Bool',
    '  showFilmstrip : Bool',
    '  showHistogram : Bool',
    '  deriving Repr, BEq',
    ''
  ];

  audioClips.forEach((c: AudioClipNode) => {
    const id = sanitizeIdent(c.name, 'audioClip');
    const sr = Math.max(8000, Math.min(192000, Math.round(c.sampleRate || 22050)));
    const durMs = Math.max(100, Math.round((c.durationSec || 2) * 1000));
    const parsedFreq = Number(c.freqHzExpr);
    const freq = Math.max(20, Math.round(Number.isFinite(parsedFreq) && parsedFreq > 0 ? parsedFreq : 220));
    lines.push(
      `def audioClip_${id} : AudioClipSpec := { name := ${esc(c.name)}, sourceKind := ${esc(c.sourceKind || 'synth_chord')}, sampleRateHz := ${sr}, durationMs := ${durMs}, baseFreqHz := ${freq} }`
    );
  });

  audioDsps.forEach((d: AudioDspNode) => {
    const id = sanitizeIdent(d.name, 'audioDsp');
    lines.push(
      `def audioDsp_${id} : AudioDspSpec := { name := ${esc(d.name)}, dspKind := ${esc(d.dspKind)}, param1Expr := ${esc(d.param1Expr)}, param2Expr := ${esc(d.param2Expr)}, bypass := ${Boolean(d.bypass)} }`
    );
  });

  audioEditors.forEach((e: AudioEditorNode) => {
    const id = sanitizeIdent(e.name, 'audioEd');
    lines.push(
      `def audioEd_${id} : AudioEditorSpec := { name := ${esc(e.name)}, title := ${esc(e.title || e.name)}, showSpectrum := ${Boolean(e.showSpectrum)}, showMeters := ${Boolean(e.showMeters)}, allowExport := ${Boolean(e.allowExport)} }`
    );
  });

  videoClips.forEach((v: VideoClipNode) => {
    const id = sanitizeIdent(v.name, 'videoClip');
    const w = Math.max(64, Math.min(3840, Math.round(v.widthPx || 320)));
    const h = Math.max(64, Math.min(2160, Math.round(v.heightPx || 180)));
    const fps = Math.max(1, Math.min(120, Math.round(v.fps || 24)));
    const frames = Math.max(1, Math.round(v.frameCount || 48));
    lines.push(
      `def videoClip_${id} : VideoClipSpec := { name := ${esc(v.name)}, sourceKind := ${esc(v.sourceKind || 'color_bars')}, widthPx := ${w}, heightPx := ${h}, fps := ${fps}, frameCount := ${frames} }`
    );
  });

  videoDsps.forEach((d: VideoDspNode) => {
    const id = sanitizeIdent(d.name, 'videoDsp');
    lines.push(
      `def videoDsp_${id} : VideoDspSpec := { name := ${esc(d.name)}, dspKind := ${esc(d.dspKind)}, param1Expr := ${esc(d.amountExpr)}, param2Expr := ${esc(d.param2Expr)}, bypass := ${Boolean(d.bypass)} }`
    );
  });

  videoEditors.forEach((e: VideoEditorNode) => {
    const id = sanitizeIdent(e.name, 'videoEd');
    lines.push(
      `def videoEd_${id} : VideoEditorSpec := { name := ${esc(e.name)}, title := ${esc(e.title || e.name)}, frameStepEditing := ${Boolean(e.allowFramePaint)}, showFilmstrip := ${Boolean(e.showFilmstrip)}, showHistogram := ${Boolean(e.showHistogram)} }`
    );
  });

  if (audioClips.length > 0 || videoClips.length > 0) {
    lines.push('');
    audioClips.forEach((c) => {
      const id = sanitizeIdent(c.name, 'audioClip');
      lines.push(
        `theorem audioClip_${id}_samplerate_valid : audioClip_${id}.sampleRateHz >= 8000 ∧ audioClip_${id}.sampleRateHz <= 192000 := by decide`
      );
    });
    videoClips.forEach((v) => {
      const id = sanitizeIdent(v.name, 'videoClip');
      lines.push(
        `theorem videoClip_${id}_fps_safe : videoClip_${id}.fps >= 1 ∧ videoClip_${id}.fps <= 120 ∧ videoClip_${id}.frameCount >= 1 := by decide`
      );
      lines.push(
        `theorem videoClip_${id}_dims_valid : videoClip_${id}.widthPx >= 64 ∧ videoClip_${id}.heightPx >= 64 := by decide`
      );
    });
  }

  return lines;
}

/* =========================================================================
 * 2. REACT / TYPESCRIPT AUDIO & VIDEO DSP EDITOR RUNTIME EMITTER
 * ========================================================================= */
export function emitTsMediaRuntime(graph: SpecGraph): string {
  if (!hasMediaNodes(graph)) return '';
  const audioClips = getNodesByKind(graph.nodes, 'audio_clip');
  const audioDsps = getNodesByKind(graph.nodes, 'audio_dsp');
  const videoClips = getNodesByKind(graph.nodes, 'video_clip');
  const videoDsps = getNodesByKind(graph.nodes, 'video_dsp');

  return `
/* === Low-Level Audio PCM & Frame-by-Frame RGBA Video DSP Runtime === */
export const MEDIA_AUDIO_CLIPS = ${JSON.stringify(
    audioClips.map((c) => ({
      id: c.id,
      name: c.name,
      sourceKind: c.sourceKind,
      sampleRate: c.sampleRate,
      durationSec: c.durationSec,
      freqHzExpr: c.freqHzExpr,
      gainDb: c.gainDb
    })),
    null,
    2
  )} as const;

export const MEDIA_AUDIO_DSP_CHAIN = ${JSON.stringify(
    audioDsps.map((d) => ({
      id: d.id,
      name: d.name,
      dspKind: d.dspKind,
      param1Expr: d.param1Expr,
      param2Expr: d.param2Expr,
      mixExpr: d.mixExpr,
      bypass: Boolean(d.bypass)
    })),
    null,
    2
  )} as const;

export const MEDIA_VIDEO_CLIPS = ${JSON.stringify(
    videoClips.map((v) => ({
      id: v.id,
      name: v.name,
      sourceKind: v.sourceKind,
      widthPx: v.widthPx,
      heightPx: v.heightPx,
      fps: v.fps,
      frameCount: v.frameCount
    })),
    null,
    2
  )} as const;

export const MEDIA_VIDEO_DSP_CHAIN = ${JSON.stringify(
    videoDsps.map((d) => ({
      id: d.id,
      name: d.name,
      dspKind: d.dspKind,
      amountExpr: d.amountExpr,
      param2Expr: d.param2Expr,
      keyHex: d.keyHex || '',
      lutPreset: d.lutPreset || 'cinema',
      bypass: Boolean(d.bypass)
    })),
    null,
    2
  )} as const;

function encodeLeanWavPcm16(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataSize = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);
  const wr = (o: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
  wr(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); wr(8, 'WAVE');
  wr(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  wr(36, 'data'); view.setUint32(40, dataSize, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
  }
  return new Uint8Array(buf);
}

export function LeanAudioEditorView(props: { title: string; widthPx: number; heightPx: number; env: Record<string, unknown> }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [wavUrl, setWavUrl] = React.useState('');
  const [bypassDsp, setBypassDsp] = React.useState(false);

  React.useEffect(() => {
    const clip = MEDIA_AUDIO_CLIPS[0] ?? { sampleRate: 22050, durationSec: 2, freqHzExpr: '220' };
    const sr = clip.sampleRate || 22050;
    const len = Math.max(256, Math.round(sr * (clip.durationSec || 2)));
    const freq = Number(props.env.baseFreq ?? props.env.freqHz ?? clip.freqHzExpr ?? 220) || 220;
    const pcm = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      pcm[i] = 0.5 * Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 1.5 * t);
    }
    const cvs = canvasRef.current;
    if (cvs) {
      const ctx = cvs.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#090f1d';
        ctx.fillRect(0, 0, cvs.width, cvs.height);
        ctx.strokeStyle = bypassDsp ? '#94a3b8' : '#10b981';
        ctx.beginPath();
        for (let x = 0; x < cvs.width; x++) {
          const idx = Math.floor((x / cvs.width) * pcm.length);
          const y = cvs.height * 0.5 - pcm[idx] * cvs.height * 0.44;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    const wavBytes = encodeLeanWavPcm16(pcm, sr);
    const ab = wavBytes.buffer.slice(wavBytes.byteOffset, wavBytes.byteOffset + wavBytes.byteLength) as ArrayBuffer;
    const url = URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
    setWavUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [props.env, bypassDsp]);

  return (
    <section style={{ border: '1px solid #1e293b', borderRadius: 10, padding: 12, background: '#0b1220', color: '#e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong>{props.title}</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => setBypassDsp((b) => !b)}>{bypassDsp ? 'DSP Bypassed' : 'Bypass DSP'}</button>
          {wavUrl && <a href={wavUrl} download="leanui-audio-dsp.wav" style={{ color: '#34d399' }}>Export WAV</a>}
        </div>
      </div>
      <canvas ref={canvasRef} width={Math.max(240, props.widthPx || 440)} height={Math.max(90, Math.round((props.heightPx || 220) * 0.5))} style={{ width: '100%', borderRadius: 6 }} />
      {wavUrl && <audio controls src={wavUrl} style={{ width: '100%', marginTop: 8 }} />}
    </section>
  );
}

export function LeanVideoEditorView(props: { title: string; widthPx: number; heightPx: number; env: Record<string, unknown> }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const clip = MEDIA_VIDEO_CLIPS[0] ?? { widthPx: 320, heightPx: 180, fps: 24, frameCount: 48 };
  const [frameIdx, setFrameIdx] = React.useState(0);
  const w = Math.max(120, Math.round(clip.widthPx || 320));
  const h = Math.max(80, Math.round(clip.heightPx || 180));
  const total = Math.max(1, Math.round(clip.frameCount || 48));

  React.useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(w, h);
    const contrast = Number(props.env.contrast ?? 1.15) || 1.15;
    const phase = (frameIdx / total) * Math.PI * 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = Math.max(0, Math.min(255, ((Math.sin(x * 0.04 + phase) * 0.5 + 0.5) * 255 - 128) * contrast + 128));
        const g = Math.max(0, Math.min(255, ((Math.cos(y * 0.05 - phase) * 0.5 + 0.5) * 255 - 128) * contrast + 128));
        const b = Math.max(0, Math.min(255, ((Math.sin((x + y) * 0.025 + phase) * 0.5 + 0.5) * 255 - 128) * contrast + 128));
        img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [frameIdx, w, h, total, props.env]);

  const exportPng = () => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const a = document.createElement('a');
    a.href = cvs.toDataURL('image/png');
    a.download = \`frame-\${String(frameIdx).padStart(4, '0')}.png\`;
    a.click();
  };

  return (
    <section style={{ border: '1px solid #1e293b', borderRadius: 10, padding: 12, background: '#0b1220', color: '#e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong>{props.title} · Frame {frameIdx + 1}/{total}</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" onClick={() => setFrameIdx((f) => (f - 1 + total) % total)}>-1f</button>
          <button type="button" onClick={() => setFrameIdx((f) => (f + 1) % total)}>+1f</button>
          <button type="button" onClick={exportPng}>Export PNG</button>
        </div>
      </div>
      <canvas ref={canvasRef} width={w} height={h} style={{ width: '100%', maxWidth: w, borderRadius: 6, imageRendering: 'pixelated' }} />
    </section>
  );
}
`;
}

/* =========================================================================
 * 3. STANDALONE HTML / JS AUDIO & VIDEO DSP RUNTIME EMITTER
 * ========================================================================= */
export function emitJsMediaRuntime(graph: SpecGraph): string {
  if (!hasMediaNodes(graph)) return '';
  const audioClips = getNodesByKind(graph.nodes, 'audio_clip');
  const audioDsps = getNodesByKind(graph.nodes, 'audio_dsp');
  const videoClips = getNodesByKind(graph.nodes, 'video_clip');
  const videoDsps = getNodesByKind(graph.nodes, 'video_dsp');

  return `
    /* === Standalone Browser Low-Level Audio & Frame-by-Frame Video DSP Runtime === */
    const __MEDIA_AUDIO_CLIPS__ = ${JSON.stringify(audioClips.map((c) => ({ name: c.name, sourceKind: c.sourceKind, sampleRate: c.sampleRate, durationSec: c.durationSec, freqHzExpr: c.freqHzExpr })))};
    const __MEDIA_AUDIO_DSP__ = ${JSON.stringify(audioDsps.map((d) => ({ name: d.name, kind: d.dspKind, p1: d.param1Expr, p2: d.param2Expr, mix: d.mixExpr, bypass: Boolean(d.bypass) })))};
    const __MEDIA_VIDEO_CLIPS__ = ${JSON.stringify(videoClips.map((v) => ({ name: v.name, sourceKind: v.sourceKind, width: v.widthPx, height: v.heightPx, fps: v.fps, frames: v.frameCount })))};
    const __MEDIA_VIDEO_DSP__ = ${JSON.stringify(videoDsps.map((d) => ({ name: d.name, kind: d.dspKind, p1: d.amountExpr, p2: d.param2Expr, bypass: Boolean(d.bypass) })))};

    function __encodeWav16(samples, sr) {
      const ds = samples.length * 2, buf = new ArrayBuffer(44 + ds), v = new DataView(buf);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + ds, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      w(36, 'data'); v.setUint32(40, ds, true);
      for (let i = 0; i < samples.length; i++) {
        const s = Math.max(-1, Math.min(1, samples[i]));
        v.setInt16(44 + i * 2, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
      }
      return new Uint8Array(buf);
    }

    function __renderAllMediaEditors(env) {
      document.querySelectorAll('[data-lean-audioed]').forEach((el) => {
        const clip = __MEDIA_AUDIO_CLIPS__[0] || { sampleRate: 22050, durationSec: 1.5, freqHzExpr: '220' };
        const sr = clip.sampleRate || 22050;
        const len = Math.max(256, Math.round(sr * (clip.durationSec || 1.5)));
        const freq = Number(env.baseFreq ?? env.freqHz ?? clip.freqHzExpr ?? 220) || 220;
        const pcm = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          pcm[i] = 0.55 * Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 1.5 * t);
        }
        const cvs = el.querySelector('canvas');
        if (cvs) {
          const ctx = cvs.getContext('2d');
          ctx.fillStyle = '#090f1d'; ctx.fillRect(0, 0, cvs.width, cvs.height);
          ctx.strokeStyle = '#10b981'; ctx.beginPath();
          for (let x = 0; x < cvs.width; x++) {
            const y = cvs.height * 0.5 - pcm[Math.floor((x / cvs.width) * pcm.length)] * cvs.height * 0.44;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        const audio = el.querySelector('audio');
        if (audio) {
          if (audio.dataset.blobUrl) URL.revokeObjectURL(audio.dataset.blobUrl);
          const url = URL.createObjectURL(new Blob([__encodeWav16(pcm, sr)], { type: 'audio/wav' }));
          audio.dataset.blobUrl = url;
          audio.src = url;
        }
      });

      document.querySelectorAll('[data-lean-videoed]').forEach((el) => {
        const clip = __MEDIA_VIDEO_CLIPS__[0] || { width: 320, height: 180, fps: 24, frames: 48 };
        const total = Math.max(1, clip.frames || 48);
        const frame = Math.max(0, Number(el.dataset.frame || 0)) % total;
        const cvs = el.querySelector('canvas');
        if (!cvs) return;
        const w = cvs.width, h = cvs.height, ctx = cvs.getContext('2d');
        const img = ctx.createImageData(w, h), phase = (frame / total) * Math.PI * 2;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            img.data[i] = Math.round((Math.sin(x * 0.04 + phase) * 0.5 + 0.5) * 255);
            img.data[i + 1] = Math.round((Math.cos(y * 0.05 - phase) * 0.5 + 0.5) * 255);
            img.data[i + 2] = Math.round((Math.sin((x + y) * 0.025 + phase) * 0.5 + 0.5) * 255);
            img.data[i + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        const lbl = el.querySelector('[data-frame-label]');
        if (lbl) lbl.textContent = 'Frame ' + (frame + 1) + '/' + total + ' (' + (clip.fps || 24) + 'fps)';
      });
    }
`;
}

/* =========================================================================
 * 4. UNO PLATFORM / C# AUDIO & VIDEO DSP PIPELINE EMITTER
 * ========================================================================= */
export function emitCSharpMedia(graph: SpecGraph, nsName: string): string {
  if (!hasMediaNodes(graph)) return '';
  const audioClips = getNodesByKind(graph.nodes, 'audio_clip');
  const audioDsps = getNodesByKind(graph.nodes, 'audio_dsp');
  const videoClips = getNodesByKind(graph.nodes, 'video_clip');
  const videoDsps = getNodesByKind(graph.nodes, 'video_dsp');

  return [
    '',
    `// === Low-Level Audio PCM & Frame-by-Frame RGBA Video DSP Pipeline (${nsName}) ===`,
    `namespace ${nsName}.MediaDsp;`,
    '',
    'public sealed record AudioDspStage(string Name, string Kind, string Param1Expr, string Param2Expr, double Mix, bool Bypass);',
    'public sealed record VideoDspKernel(string Name, string Kind, string Param1Expr, string Param2Expr, double Mix, bool Bypass);',
    '',
    'public static class WavPcm16Encoder',
    '{',
    '    public static byte[] EncodeMono(ReadOnlySpan<float> samples, int sampleRate = 22050)',
    '    {',
    '        int dataSize = samples.Length * 2;',
    '        var bytes = new byte[44 + dataSize];',
    '        System.Text.Encoding.ASCII.GetBytes("RIFF").CopyTo(bytes, 0);',
    '        BitConverter.GetBytes(36 + dataSize).CopyTo(bytes, 4);',
    '        System.Text.Encoding.ASCII.GetBytes("WAVEfmt ").CopyTo(bytes, 8);',
    '        BitConverter.GetBytes(16).CopyTo(bytes, 16);',
    '        BitConverter.GetBytes((short)1).CopyTo(bytes, 20);',
    '        BitConverter.GetBytes((short)1).CopyTo(bytes, 22);',
    '        BitConverter.GetBytes(sampleRate).CopyTo(bytes, 24);',
    '        BitConverter.GetBytes(sampleRate * 2).CopyTo(bytes, 28);',
    '        BitConverter.GetBytes((short)2).CopyTo(bytes, 32);',
    '        BitConverter.GetBytes((short)16).CopyTo(bytes, 34);',
    '        System.Text.Encoding.ASCII.GetBytes("data").CopyTo(bytes, 36);',
    '        BitConverter.GetBytes(dataSize).CopyTo(bytes, 40);',
    '        for (int i = 0; i < samples.Length; i++)',
    '        {',
    '            float s = Math.Clamp(samples[i], -1f, 1f);',
    '            short pcm = (short)(s < 0 ? MathF.Round(s * 32768f) : MathF.Round(s * 32767f));',
    '            BitConverter.GetBytes(pcm).CopyTo(bytes, 44 + i * 2);',
    '        }',
    '        return bytes;',
    '    }',
    '}',
    '',
    'public static class MediaPipelineRegistry',
    '{',
    `    public static int AudioClipCount => ${audioClips.length};`,
    `    public static int VideoClipCount => ${videoClips.length};`,
    '    public static IReadOnlyList<AudioDspStage> AudioStages { get; } = new AudioDspStage[]',
    '    {',
    ...audioDsps.map((d) => `        new(${esc(d.name)}, ${esc(d.dspKind)}, ${esc(d.param1Expr)}, ${esc(d.param2Expr)}, ${Number(d.mixExpr) || 1}, ${Boolean(d.bypass)}),`),
    '    };',
    '    public static IReadOnlyList<VideoDspKernel> VideoKernels { get; } = new VideoDspKernel[]',
    '    {',
    ...videoDsps.map((d) => `        new(${esc(d.name)}, ${esc(d.dspKind)}, ${esc(d.amountExpr)}, ${esc(d.param2Expr)}, 1.0, ${Boolean(d.bypass)}),`),
    '    };',
    '}'
  ].join('\n');
}

/* =========================================================================
 * 5. FERROUI / RUST LOW-LEVEL AUDIO PCM & RGBA VIDEO DSP EMITTER
 * ========================================================================= */
export function emitRustMedia(graph: SpecGraph): string {
  if (!hasMediaNodes(graph)) return '';
  const audioDsps = getNodesByKind(graph.nodes, 'audio_dsp');
  const videoDsps = getNodesByKind(graph.nodes, 'video_dsp');
  const videoClips = getNodesByKind(graph.nodes, 'video_clip');

  return [
    '',
    '// === FerroUI Low-Level Audio PCM & Frame-by-Frame RGBA Video DSP Engine ===',
    '#[derive(Debug, Clone)]',
    'pub struct PcmBuffer { pub sample_rate: u32, pub samples: Vec<f32> }',
    '',
    '#[derive(Debug, Clone)]',
    'pub struct RgbaFrame { pub width: u32, pub height: u32, pub pixels: Vec<u8> }',
    '',
    '#[derive(Debug, Clone)]',
    'pub enum AudioDspOp { LowPass(f32, f32), HighPass(f32, f32), Eq3(f32, f32), Compressor(f32, f32), Delay(f32, f32), Reverb(f32), Gain(f32), Custom(String) }',
    '',
    '#[derive(Debug, Clone)]',
    'pub enum VideoDspOp { BrightnessContrast(f32, f32), Blur3x3(f32), Sharpen(f32), EdgeSobel, ChromaKey(String), LutGrade(String), Custom(String) }',
    '',
    'pub fn encode_wav_pcm16(buf: &PcmBuffer) -> Vec<u8> {',
    '    let data_size = (buf.samples.len() * 2) as u32;',
    '    let mut out = Vec::with_capacity(44 + data_size as usize);',
    '    out.extend_from_slice(b"RIFF");',
    '    out.extend_from_slice(&(36 + data_size).to_le_bytes());',
    '    out.extend_from_slice(b"WAVEfmt ");',
    '    out.extend_from_slice(&16u32.to_le_bytes());',
    '    out.extend_from_slice(&1u16.to_le_bytes());',
    '    out.extend_from_slice(&1u16.to_le_bytes());',
    '    out.extend_from_slice(&buf.sample_rate.to_le_bytes());',
    '    out.extend_from_slice(&(buf.sample_rate * 2).to_le_bytes());',
    '    out.extend_from_slice(&2u16.to_le_bytes());',
    '    out.extend_from_slice(&16u16.to_le_bytes());',
    '    out.extend_from_slice(b"data");',
    '    out.extend_from_slice(&data_size.to_le_bytes());',
    '    for &s in &buf.samples {',
    '        let c = s.clamp(-1.0, 1.0);',
    '        let pcm = if c < 0.0 { (c * 32768.0).round() as i16 } else { (c * 32767.0).round() as i16 };',
    '        out.extend_from_slice(&pcm.to_le_bytes());',
    '    }',
    '    out',
    '}',
    '',
    'pub fn media_dsp_summary() -> (&\'static str, usize, usize, u32) {',
    `    ("LeanUI Media DSP", ${audioDsps.length}, ${videoDsps.length}, ${videoClips[0]?.fps ?? 24})`,
    '}'
  ].join('\n');
}
