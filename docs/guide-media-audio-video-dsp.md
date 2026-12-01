# Tutorial · Low-Level Audio & Frame-by-Frame Video Media DSP Stack

LeanUI ships a complete, dependency-free **Audio PCM & Frame-by-Frame RGBA Video DSP Stack** — stratified from atomic `audio_osc` & `video_pixel_op` primitives up through multi-stage DSP chains and full DAW/NLE editors — working natively across the **Node Graph**, **Live Preview**, **3D CAD Explode**, **Inspector**, **Verifier (`MED001`–`MED003`)**, **Scratchpad**, **Solution Hub**, and **all 5 CodeGen targets** (`Lean 4`, `React TSX`, `Standalone HTML`, `Uno 7 / C#`, and `FerroUI / Rust`).

<!-- diagram: studio-media-audio-dsp | Live Studio Snapshot: Low-Level PCM Audio DAW, Biquad/Delay/Compressor DSP Chain, Waveform & FFT Spectrum -->

<!-- diagram: studio-media-video-dsp | Live Studio Snapshot: Frame-by-Frame RGBA Video Editor, Sobel Edge / Chroma Key DSP & Pixel Histogram -->

---

## 1. What You Will Build

In this step-by-step tutorial you will:
1. Open the built-in **`Audio DSP Studio`** preset and sculpt live 16-bit PCM audio through a multi-stage DSP chain (**RBJ Biquad Low-Pass**, **3-Band EQ**, **Dynamic Compressor**, **Feedback Delay**, **Schroeder Reverb**).
2. Inspect live **Waveform**, **Radix-2 FFT Spectrum**, and **Peak/RMS dB Meters**, audition audio with Web Audio API / native `<audio controls>`, import local `.wav`/`.mp3`/`.ogg` files, and export lossless 16-bit RIFF/WAVE `.wav` and `.leanui-media.json`.
3. Open the built-in **`Video Frame DSP Studio`** preset and perform **frame-by-frame RGBA pixel editing** (`-1f` / `+1f` step, SMPTE timecode, Duplicate/Delete frame, per-frame pixel brush painting, 6-frame filmstrip, and RGB histogram).
4. Chain low-level RGBA pixel kernels (**Brightness/Contrast**, **3×3 Gaussian Blur**, **3×3 Sharpen**, **Sobel Edge Detect**, **Chroma Key**, **Cinema/Warm/Cool/Noir LUT Grade**) and export single PNG frames or `.webm` video clips.
5. Scaffold a full broadcast multi-module project from **Solution Hub** (`Broadcast Media & DSP Suite`) and inspect the generated **Lean 4**, **React**, **HTML**, **Uno 7**, and **FerroUI** code.

---

## 2. Node Palette & Typed Media Ports

Open the **Palette** dock on the left and expand **`Audio & Video Media DSP Stack`**:

| Node | Kind | Typed Output Port | Purpose |
| :--- | :--- | :--- | :--- |
| **Audio Clip** | `audio_clip` | `AudioSignal` (`#10b981`) | Procedural PCM synthesizer (`synth_chord`, `synth_sine`, `synth_square`, `synth_saw`, `synth_triangle`, `synth_drum`, `sweep`, `white_noise`) or imported `file_url` with sample rate, duration, gain, and trim bounds. |
| **Audio DSP** | `audio_dsp` | `AudioSignal` (`#10b981`) | Composable sample-level DSP processor (`lowpass`, `highpass`, `bandpass`, `eq3`, `compressor`, `delay`, `reverb`, `distortion`, `gain`, `normalize`, `reverse`, `trim`) with reactive state expressions (`param1Expr`, `param2Expr`, `mixExpr`). |
| **Audio Editor** | `audio_editor` | `View` | Full interactive DAW control with waveform canvas, scrub playhead, FFT spectrum analyzer, peak/RMS dB meter, Web Audio playback, native `<audio controls>`, DSP bypass/reverse/normalize, file import, WAV export, and JSON save/load. |
| **Video Clip** | `video_clip` | `VideoStream` (`#6366f1`) | Procedural RGBA frame generator (`color_bars`, `plasma_wave`, `moving_grid`, `kinetic_bars`, `countdown_slate`) or imported `file_url` with explicit integer `widthPx`, `heightPx`, `fps`, `frameCount`, and `inFrame`/`outFrame`. |
| **Video DSP** | `video_dsp` | `VideoStream` (`#6366f1`) | Composable frame-by-frame RGBA kernel (`brightness_contrast`, `saturation_hue`, `grayscale`, `sepia`, `invert`, `threshold`, `blur`, `sharpen`, `edge_detect`, `chroma_key`, `vignette`, `pixelate`, `flip_h`, `flip_v`, `lut_grade`). |
| **Video Editor** | `video_editor` | `View` | Interactive frame-accurate video workstation with RGBA viewport canvas, `-1f`/`+1f`/Play/Pause transport, SMPTE timecode, frame scrubber, Duplicate/Delete frame, per-frame pixel paint overlay, 6-frame filmstrip, RGB histogram, MP4/WebM import, PNG frame export, WebM video export, and JSON save/load. |

---

## 3. Step-by-Step: Audio PCM & DSP Studio

1. Open the **Preset Selector** in the top toolbar and choose **`Audio DSP Studio`**.
2. Inspect the node graph pipeline:
   - `BaseFreqHz` / `CutoffHz` / `ReverbMix` (`state`) → `MasterAudioClip` (`audio_clip`) → `BiquadLowPass` (`audio_dsp`) → `MasterCompressor` (`audio_dsp`) → `HallReverb` (`audio_dsp`) → `MasterAudioEditor` (`audio_editor`).
3. In the **Live Preview** dock:
   - Click **`Pitch +55Hz`** or **`Sweep Cutoff`** to drive the reactive state nodes and watch the **Waveform** and **FFT Spectrum** canvases recalculate in real time.
   - Click **`Bypass DSP`** to A/B compare the dry PCM signal against the processed wet chain.
   - Click **`Reverse`** or **`Normalize`** to apply destructive sample transforms in the editor buffer.
   - Click **`▶ Play`** (Web Audio API) or use the embedded `<audio controls>` player to audition the live PCM output.
   - Click **`⬇ Export WAV`** to download a standard 44-byte-header lossless 16-bit PCM `.wav` file, or **`💾 Save Media`** to export a `.leanui-media.json` project bundle.
   - Click **`⬆ Import Audio`** to decode a local `.wav`, `.mp3`, or `.ogg` file via `AudioContext.decodeAudioData` (or built-in lossless `decodeWavPcm`) and route it directly through your DSP node graph!
4. Click `BiquadLowPass` on the canvas and adjust `DSP Effect`, `Param 1 Expr`, `Param 2 Expr`, `Mix Expr`, or toggle `Bypass` in the **Inspector**.

---

## 4. Step-by-Step: Frame-by-Frame Video Editor & RGBA DSP

1. Open the **Preset Selector** and choose **`Video Frame DSP Studio`**.
2. Inspect the graph:
   - `ContrastGain` / `EdgeMix` (`state`) → `BroadcastClip` (`video_clip`) → `ContrastGradeDsp` (`video_dsp`) → `CinemaLutGradeDsp` (`video_dsp`) → `BroadcastVideoEditor` (`video_editor`).
3. In the **Live Preview** dock:
   - Click **`+1f ▶`** and **`◀ -1f`** to step frame-by-frame while watching the **SMPTE timecode** (`HH:MM:SS:FF`) and **RGB Histogram** update for every single frame.
   - Drag the **Frame Scrubber** or click any thumbnail in the **6-Frame Filmstrip** to jump straight to that frame.
   - Click **`✏ Paint Frame`** and draw directly onto the video frame canvas — painted RGBA strokes persist per frame index and composite cleanly on top of the DSP chain!
   - Click **`Dup f`** to duplicate the current frame into the frame sequence, or **`Del f`** to remove a frame.
   - Click **`Contrast +10%`** to reactively update `ContrastGradeDsp` across all frames.
   - Click **`⬇ Frame PNG`** to export the exact edited RGBA frame, **`⬇ Export WebM`** to encode the processed frame sequence via `canvas.captureStream` + `MediaRecorder`, or **`⬆ Import Video`** to sample frames from a local `.mp4`/`.webm` video file.

---

## 5. Multi-Module Solutions, Scratchpad & 5-Target CodeGen

1. Open **Solution Hub** (`Solution` dock → **`+ New Solution`**) and try either:
   - **`Media A/V Starter`** (`media_av_starter`) — compact Audio + Video DSP starter solution.
   - **`Broadcast Media & DSP Suite`** (`broadcast_media_dsp_suite`) — complete multi-project Broadcast solution combining Audio DSP, Frame-by-Frame Video DSP, and Master Control views.
2. Switch to **`✎ Scratchpad`** mode to preview both `AudioEditor` and `VideoEditor` side-by-side and wire test state overrides.
3. Open the right-hand **CodeGen** tabs (`Lean 4`, `React`, `HTML`, `Uno 7`, `FerroUI`) to inspect and download ready-to-compile code:
   - **Lean 4**: `AudioClipSpec`, `AudioDspSpec`, `VideoClipSpec`, `VideoDspSpec` + decidable safety proofs (`samplerate_valid`, `fps_safe`, `dims_valid`).
   - **React TSX**: `<LeanAudioEditorView />` & `<LeanVideoEditorView />` with built-in WAV PCM16 & PNG export.
   - **Standalone HTML**: Self-contained browser runtime with `<audio controls>` and frame-stepping RGBA canvas.
   - **Uno 7 / C#**: `AudioDspStage`, `VideoDspKernel`, `WavPcm16Encoder`, and `MediaPipelineRegistry`.
   - **FerroUI / Rust**: `PcmBuffer`, `RgbaFrame`, `AudioDspOp`, `VideoDspOp`, and `encode_wav_pcm16`.

See the **[Audio & Video Media DSP Reference](./17-media-audio-video-dsp-reference.md)** for full port schemas, DSP math formulas, `MED001`–`MED003` verifier rules, and API exports.
