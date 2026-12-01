# Reference · Audio & Video Media DSP Stack

Complete technical reference for LeanUI's low-level **Audio PCM** (including atomic `audio_osc`) and **Frame-by-Frame RGBA Video DSP** (including atomic `video_pixel_op`) engine (`@leanui/core`, `@leanui/verifier`, `@leanui/codegen-*`, and `@leanui/studio`).

<!-- diagram: studio-media-audio-dsp | Live Studio Snapshot: Low-Level PCM Audio DAW, Multi-Stage DSP Chain, FFT Spectrum & WAV Export -->

<!-- diagram: studio-media-video-dsp | Live Studio Snapshot: Frame-by-Frame RGBA Video Editor, Sobel/Chroma Key Kernel DSP & Pixel Paint -->

---

## 1. Typed Media Ports

Defined in `packages/core/src/graph/ports.ts`:

| Port Type | Wire Color | Compatible Producers | Compatible Consumers |
| :--- | :--- | :--- | :--- |
| `AudioSignal` | `#10b981` | `audio_clip.out`, `audio_dsp.out`, `reroute.out` | `audio_dsp.in`, `audio_editor.signal`, `reroute.in` |
| `VideoStream` | `#6366f1` | `video_clip.out`, `video_dsp.out`, `reroute.out` | `video_dsp.in`, `video_editor.stream`, `reroute.in` |
| `MediaTimeline` | `#f59e0b` | Timeline / transport producers, `reroute.out` | Synced transport consumers, `reroute.in` |

---

## 2. Media Node Catalog (6 New Node Kinds)

### 2.1 `audio_clip` (`category: 'design'`)
- **Ports**: `out: AudioSignal`
- **Fields**: `sourceKind` (`synth_sine | synth_square | synth_saw | synth_triangle | synth_chord | synth_drum | sweep | white_noise | file_url`), `sampleRate` (8000..192000 Hz), `durationSec` (> 0), `freqHzExpr`, `gainDb`, `loop?`, `mediaUrl?`, `trimStartSec?`, `trimEndSec?`.

### 2.2 `audio_dsp` (`category: 'design'`)
- **Ports**: `in: AudioSignal` → `out: AudioSignal`
- **Fields**: `dspKind` (`gain | lowpass | highpass | bandpass | eq3 | compressor | delay | reverb | distortion | normalize | reverse | trim`), `param1Expr`, `param2Expr`, `mixExpr`, `bypass?`.

### 2.3 `audio_editor` (`category: 'view'`)
- **Ports**: `signal: AudioSignal` → `out: View`
- **Fields**: `title`, `sampleRate`, `showWaveform`, `showSpectrum`, `showMeters`, `allowImport`, `allowExport`, `lazyLoad?`, `ariaLabel?`.

### 2.4 `video_clip` (`category: 'design'`)
- **Ports**: `out: VideoStream`
- **Fields**: `sourceKind` (`color_bars | plasma_wave | moving_grid | kinetic_bars | countdown_slate | file_url`), `widthPx` (64..3840), `heightPx` (64..2160), `fps` (1..120), `frameCount` (>= 1), `inFrame`, `outFrame`, `mediaUrl?`.

### 2.5 `video_dsp` (`category: 'design'`)
- **Ports**: `in: VideoStream` → `out: VideoStream`
- **Fields**: `dspKind` (`brightness_contrast | saturation_hue | grayscale | sepia | invert | threshold | blur | sharpen | edge_detect | chroma_key | vignette | pixelate | flip_h | flip_v | lut_grade`), `amountExpr`, `param2Expr`, `keyHex?`, `lutPreset?` (`cinema | warm | cool | noir`), `bypass?`.

### 2.6 `video_editor` (`category: 'view'`)
- **Ports**: `stream: VideoStream` → `out: View`
- **Fields**: `title`, `widthPx`, `heightPx`, `fps`, `showFilmstrip`, `showHistogram`, `allowFramePaint`, `allowImport`, `allowExport`, `lazyLoad?`, `ariaLabel?`.

---

## 3. Low-Level Audio PCM & Video RGBA DSP APIs (`@leanui/core`)

Exported from `packages/core/src/media/index.ts`:

### Audio PCM & Analysis
- `generateAudioSignal(sourceKind, sampleRate, durationSec, freqHz, amplitude): AudioPcmBuffer`
- `applyAudioDspChain(input: Float32Array, sampleRate: number, ops: AudioDspOpSpec[]): Float32Array`
  - Implements RBJ Audio EQ Cookbook 2nd-order Biquad IIR filters (`lowpass`, `highpass`, `bandpass`), 3-band EQ, feed-forward RMS envelope compressor, feedback comb delay, 4-comb Schroeder reverb, soft-clip `tanh` overdrive, peak normalization, reversal, and sample trimming.
- `trimAudioBuffer(buf, startSec, endSec): AudioPcmBuffer`
- `computeWaveformPeaks(samples, buckets): Array<{ min, max }>`
- `computeAudioMeter(samples): AudioMeterReading` (`rms`, `peak`, `rmsDb`, `peakDb`, `clipping`)
- `computeFftMagnitudeSpectrum(samples, fftSize, offset): number[]` (in-place Radix-2 Cooley-Tukey FFT with Hann window)
- `encodeWavPcm16(samples, sampleRate, channels): Uint8Array` & `decodeWavPcm(bytes): AudioPcmBuffer` (standard 44-byte RIFF/WAVE PCM16/PCM8 codec)
- `resolveAudioPipeline(targetNodeId, graph, env): { clips, dspOps, dspNodes }`

### Frame-by-Frame RGBA Video & Analysis
- `generateSyntheticVideoFrame(sourceKind, width, height, frameIndex, totalFrames, fps): VideoFrameRgba`
- `applyVideoDspChain(input: Uint8ClampedArray, width: number, height: number, ops: VideoDspOpSpec[]): Uint8ClampedArray`
  - Implements per-pixel RGBA color grading (`brightness_contrast`, `saturation_hue`, `grayscale`, `sepia`, `invert`, `threshold`), 3×3 convolution kernels (`blur`, `sharpen`), Sobel horizontal/vertical gradient magnitude (`edge_detect`), Euclidean RGB distance chroma key matting (`chroma_key`), radial vignette, block pixelation, horizontal/vertical mirroring, and 4 cinematic 3D-inspired LUT grades (`cinema`, `warm`, `cool`, `noir`).
- `computeFrameRgbHistogram(data, bins): FrameRgbHistogram` (`r`, `g`, `b`, `lumaMean`)
- `formatTimecode(frameIndex, fps): string` (`MM:SS:FF`)
- `resolveVideoPipeline(targetNodeId, graph, env): { clips, dspOps, dspNodes }`

---

## 4. Static Verifier Rules (`MED001`–`MED003`)

Implemented in `packages/verifier/src/verifier.ts`:

| Code | Severity | Checked Condition |
| :--- | :--- | :--- |
| `MED001` | Error | `video_clip` / `video_editor` dimensions must be within `64..3840` × `64..2160`, `fps` in `1..120`, `frameCount >= 1`; `audio_clip` / `audio_editor` `sampleRate` must be within `8000..192000` Hz and `durationSec > 0`. |
| `MED002` | Warning / Error | Validates non-empty DSP expressions, valid `trimStartSec < trimEndSec` / `inFrame <= outFrame` bounds, and valid `#RRGGBB` `keyHex` for `chroma_key`. |
| `MED003` | Error | Rejects unsafe `mediaUrl` protocols (blocks `javascript:`, `data:text/html`) and detects illegal feedback cycles in `audio_dsp` / `video_dsp` chains via DFS cycle detection. |

---

## 5. Presets, Templates & Multi-Target CodeGen

- **Built-in Presets**: `audio_dsp_studio`, `video_frame_dsp_studio` (23 total presets).
- **Item Templates**: `media_audio_dsp`, `media_video_frame_editor`, `media_av_pipeline` (27 total item templates).
- **Project Template**: `media_dsp_layer` (10 total project templates).
- **Solution Templates**: `media_av_starter`, `broadcast_media_dsp_suite` (17 total solution templates).
- **CodeGen Emitters (`packages/codegen-common/src/media-emitters.ts`)**:
  - **Lean 4**: `AudioClipSpec`, `AudioDspSpec`, `AudioEditorSpec`, `VideoClipSpec`, `VideoDspSpec`, `VideoEditorSpec` + `by decide` safety theorems.
  - **React TSX**: `LeanAudioEditorView`, `LeanVideoEditorView`, `MEDIA_AUDIO_CLIPS`, `MEDIA_AUDIO_DSP_CHAIN`, `MEDIA_VIDEO_CLIPS`, `MEDIA_VIDEO_DSP_CHAIN`.
  - **Standalone HTML**: `__renderAllMediaEditors(env)` with `<audio controls>` and explicit-dimension frame-stepping `<canvas>`.
  - **Uno 7 / C#**: `AudioDspStage`, `VideoDspKernel`, `WavPcm16Encoder`, `MediaPipelineRegistry`.
  - **FerroUI / Rust**: `PcmBuffer`, `RgbaFrame`, `AudioDspOp`, `VideoDspOp`, `encode_wav_pcm16`.
  - **SVG Diagrams**: Distinct badges (`AudioPCM`, `AudioDSP`, `AudioEd`, `VideoRGB`, `VideoDSP`, `VideoEd`).
