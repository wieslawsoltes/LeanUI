# Node Reference · Chapter 9: Audio & Video Media DSP Stack

Low-level sample-accurate PCM Audio synthesis & DSP pipelines and frame-by-frame RGBA Video pixel kernels, stratified from atomic oscillators & pixel operators up through multi-stage DSP chains and DAW/NLE editors (`MED001`–`MED003`).

<!-- diagram: studio-media-audio-dsp | Live Studio Snapshot: PCM Audio DAW, Biquad/Delay/Compressor DSP Chain, Waveform & FFT Spectrum -->

---

## Tier 0 · Atomic Sample, Frame & Pixel Primitives (4 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `audio_osc` | `⚛ Atomic` | `freq : MathSignal`, `gain : MathSignal` | `out : AudioSignal` | Lowest-level PCM sample oscillator & ADSR envelope primitive (`oscKind: sine \| square \| sawtooth \| triangle \| noise \| adsr_env`, `freqExpr`, `gainExpr`, `detuneCents`, `attackMs`, `releaseMs`). Wires directly into `audio_dsp` or `audio_editor`! |
| `audio_sample_atom` | `⚛ Atomic` | `in : AudioSignal \| MathSignal` | `out : AudioSignal` | Atomic PCM audio buffer frame, biquad filter tap, delay line, cue marker, or FFT bin (`atomKind: pcm_frame \| biquad_tap \| delay_line \| cue_marker \| fft_bin`, `sampleRateHz`, `paramExpr`, `gainDb`). |
| `video_pixel_op` | `⚛ Atomic` | `in : VideoStream`, `math : MathSignal` | `out : VideoStream` | Lowest-level per-pixel RGBA shader kernel (`pixelOp: channel_gain \| threshold \| invert \| matrix_3x3 \| blend \| vignette \| scanline`, `rExpr`, `gExpr`, `bExpr`, `strengthExpr`, `blendHex`). Composes inside `video_dsp` sub-programs or directly into `video_editor`! |
| `video_frame_atom` | `⚛ Atomic` | `in : VideoStream \| DrawCmd` | `out : VideoStream` | Atomic video keyframe, RGBA raster layer, blend pass, chroma mask, or timecode cue (`atomKind: keyframe \| rgba_layer \| blend_pass \| chroma_mask \| timecode_cue`, `frameIndex`, `opacityExpr`, `blendMode`). |

## Tier 1 · Composite Media Clips & Multi-Stage DSP Chains (4 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `audio_clip` | `◈ Composite` | `data : AnyValue` | `out : AudioSignal` | PCM synthesized waveform or external audio URL source (`durationSec`, `sampleRate`, `inSec`, `outSec`, `gainDb`). |
| `audio_dsp` | `◈ Composite (↗)` | `in : AudioSignal`, `data` | `out : AudioSignal` | Multi-stage PCM processor (`gain`, `lowpass`, `highpass`, `bandpass`, `eq3`, `delay`, `reverb`, `compressor`, `distortion`, `bitcrusher`, `normalize`, `fade`, `reverse`). Drill down (`↗`) to compose custom atomic `audio_osc` sub-graphs! |
| `video_clip` | `◈ Composite` | `data : AnyValue` | `out : VideoStream` | Procedural frame generator (`color_bars`, `plasma_wave`, `moving_grid`, `kinetic_bars`, `countdown_slate`) or video URL (`widthPx`, `heightPx`, `fps`, `frameCount`, `inFrame`, `outFrame`). |
| `video_dsp` | `◈ Composite (↗)` | `in : VideoStream`, `data` | `out : VideoStream` | Frame-level RGBA processor (`brightness_contrast`, `saturation_hue`, `grayscale`, `sepia`, `invert`, `threshold`, `blur`, `sharpen`, `edge_detect` Sobel, `chroma_key`, `vignette`, `pixelate`, `lut_grade`). Drill down (`↗`) to chain atomic `video_pixel_op` kernels! |

## Tier 2 · Interactive DAW & Frame-by-Frame Video Editors (2 Kinds)

| Kind | Tier | Inputs | Outputs | Key Properties & Notes |
| :--- | :--- | :--- | :--- | :--- |
| `audio_editor` | `▣ View` | `parent`, `audio : AudioSignal`, `style`, `res` | `onPlay`, `onExport` | Real-time Audio DAW with interactive waveform scrubbing, live FFT spectrum analyzer, VU/peak meters, file import & RIFF/WAV PCM16 export. |
| `video_editor` | `▣ View` | `parent`, `video : VideoStream`, `audio : AudioSignal`, `style`, `res` | `onFrame`, `onExport` | Frame-by-frame RGBA video workbench with SMPTE timecode, filmstrip scrubber, RGB histogram, live pixel paint brush, PNG frame & WebM export. |

<!-- diagram: studio-media-video-dsp | Live Studio Snapshot: Frame-by-Frame RGBA Video Editor, Sobel Edge / Chroma Key DSP & Pixel Histogram -->
