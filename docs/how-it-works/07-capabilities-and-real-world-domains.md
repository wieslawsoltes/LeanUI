# 07 · Capabilities Panorama: What LeanUI Enables

Because LeanUI is built on a **universal atomic node-graph substrate** coupled with **formal Lean 4 verification**, **multi-target compilation**, and **WebGPU/SIMD acceleration**, it unlocks capabilities that normally require half a dozen disconnected tools.

<!-- diagram: arch-07-capabilities-matrix | LeanUI Capabilities Panorama — 10 Unified Engineering Domains Powered by One Atomic Verified Substrate -->

---

## 10 Real-World Engineering Domains Unlocked by LeanUI

### 1. Formally Verified Enterprise SaaS & Cross-Platform Apps
- Visually design State, Collections, Computed projections, Action reducers, Finite State Machines (`fsm`), Validators, and reusable Control Templates.
- Prove state invariants (`count <= maxLimit`, role-based authorization guards, non-negative balances) in **Lean 4** directly in the browser, verify **WCAG AA/AAA** color contrast automatically, and compile cleanly to **React TSX**, **Uno Platform 7 (C# / .NET 10)**, **FerroUI (Rust)**, and **Standalone HTML**.
- *Try in Studio:* `Bounded Counter`, `Enterprise SaaS Suite`, `Verified Design Portal`, `Templated Design Studio`.

### 2. Clean Architecture, Custom Databases, ORM & Dependency Injection
- Model relational SQL and document NoSQL schemas visually from atomic fields, foreign keys, indexes, and seed data (`CDS001`–`CDS004`), execute live CRUD in the built-in `DbWorkbench`, generate init scripts for **12+ SQL/NoSQL dialects**, and plug in custom drivers via `DataSourceRegistry`.
- Wire Domain Entities, ORM mappings, Service Contracts, IoC Containers (with compile-time circular & captive-lifetime detection `DI001`–`DI004`), reusable `di_module` Sub-Programs, and live Stub/Fake/Spy/Fault Mocks.
- *Try in Studio:* `Custom Relational SQL Schema`, `Custom Document NoSQL Schema`, `Enterprise DI & ORM Suite`.

### 3. Data-Driven Reporting, Provable Forms & Genuine Office OpenXML / PDF
- Build banded enterprise reports with grouping, summaries, and inline SVG charts; compose multi-step provable wizard forms with cross-field validation rules; and author full spreadsheet, document, and slide-deck graphs.
- Export genuine, zero-dependency **Word (`.docx`)**, **Excel (`.xlsx` with live formulas)**, **PowerPoint (`.pptx`)**, and **Vector PDF** files directly from verified node graphs.
- *Try in Studio:* `Enterprise Sales Report Builder`, `Provable Multi-Step Wizard Form`, `Full Office OpenXML Suite`.

### 4. Office-Class Ribbon UIs & Node-Graph Rich Text Documents
- Build full **Office-compatible Ribbons** with File Backstage, Quick Access Toolbar (QAT), Contextual Tabs, Split Buttons, Styles Galleries, KeyTips, and custom ControlTemplates.
- Compose complex **Rich Text Documents** from 10 atomic/composite document nodes (`doc_inline`, `doc_list_item`, `doc_table_row`, `doc_fragment`, `doc_style`, `doc_section`, `doc_table`, `doc_callout`), conditional contract clauses, and WYSIWYG editing with 5-format export.
- *Try in Studio:* `Office Ribbon Word Studio`, `Office Ribbon Spreadsheet`, `Contract Report Builder`.

### 5. 2D Vector Graphics, 3D WebGL Scenes, Atomic Math & 2D Physics
- Build procedural 2D canvases from 27 atomic `draw_cmd_2d` operations and drill-down `draw_group_2d` sub-programs, or assemble interactive 3D WebGL worlds with `mesh_vertex_3d`, `Transform3D` instancing, `Camera3D`, and `Material3D` across 15 primitives.
- Construct a verified **2D Physics Engine** bottom-up from Tier 0 atomic math ops (`math_const`, `math_op`) → forces (`physics_force`) → rigid bodies (`physics_body`) → `physics_world`.
- *Try in Studio:* `Atomic Math & 2D Physics Lab`, `2D DrawingContext Studio`, `3D WebGL Assembly Studio`.

### 6. Low-Level Audio & Video Media DSP Pipelines
- Wire real-time PCM Audio DSP graphs (`audio_osc`, RBJ Biquad filters, 3-band EQ, Compressor, Reverb, FFT Spectrum, RIFF/WAV export) and Frame-by-Frame RGBA Video DSP pipelines (`video_pixel_op`, Sobel edge detection, Chroma Key, 3D LUTs, Pixel Paint, PNG/WebM export).
- *Try in Studio:* `Audio DSP Synthesizer Studio`, `Video Frame DSP Studio`.

### 7. WGSL-First GPU Shaders & Hardware-Accelerated UI Effects
- Author `@vertex`, `@fragment` (pixel), and `@compute` GPU shaders visually, bind ViewModel state and physics directly into uniforms and storage buffers, and attach `ui_shader_effect` (`frosted_glass`, `holographic_border`, `sdf_glow`, `chromatic_aberration`) to **any UI control**.
- Transpile canonical **WebGPU WGSL** simultaneously to **WebGL 2 GLSL ES 3.00**, **Vulkan GLSL 450**, **DX12 HLSL SM 6.0**, **Apple Metal MSL 2.4**, and **SPIR-V ASM**, with Lean 4 proofs guaranteeing workgroup bounds (`≤ 1024`).
- *Try in Studio:* `WebGPU Shader & UI Pipeline Studio`, `256-Particle Compute Physics Lab`.

### 8. Industrial DCS, SCADA & ISA-101 Multi-Mimic HMI Systems
- Engineer mission-critical automation using 16 zero-GC DSP signal operators, Open-Loop (`MAN`) & Closed-Loop (`AUTO` / `CAS` Cascade) PID controllers with bumpless transfer and anti-windup, and 6 continuous plant simulators (`10k scans < 150ms`).
- Operate 4-level **ISA-101 Multi-Mimic vector P&IDs (`L1`–`L4`)**, full **ISA-18.2 Alarm lifecycles**, **SIL-1..SIL-3 Safety Instrumented Systems (SIS)** interlocks, and **Swinging-Door Trending (SDT) Historians** with CSV export (`DCS001`–`DCS004`).
- *Try in Studio:* `Industrial DCS Refinery & CSTR Control`, `Multi-Mimic ISA-101 SCADA Plant`.

### 9. Hardware-Accelerated Matrix Compute & Dynamic Systems (ODE45 / RK4)
- Execute matrix-script linear algebra, `A \ b` solves, `eig`/`svd`/`lu`/`qr`/`chol`, Radix-2 `fft`/`ifft`, and live `>>` Command Window REPL sessions accelerated by **16×16 tiled WebGPU `@compute` GEMM shaders** and **4-wide unrolled `Float64Array` SIMD**.
- Simulate continuous/discrete closed-loop block diagrams with **ODE45 (Dormand-Prince)**, **ODE4 (RK4)**, **ODE23**, **ODE1**, **ODE15s (Stiff)**, and **Discrete** solvers, automatic **0 Algebraic Loops** verification, live PID sliders, Step-Response control metrics, Bode plots, and **64-trajectory WebGPU RK4 Monte-Carlo uncertainty envelopes**.
- *Try in Studio:* `Matrix Engine & WebGPU Linear Algebra / FFT DSP Studio`, `Dynamic Systems Closed-Loop Control, ODE45 Solver & WebGPU Batch Sweep Studio`.

### 10. Autonomous AI Co-Building (54-Tool MCP + ACP v2) & 10,000+ Enterprise Scale
- Let humans and AI agents (Gemini, OpenAI/Codex, Claude, local CLI agents, or Built-in Architect) co-build directly on the typed graph via **54 MCP (`2025-03-26`) tools** and **ACP Latest (v2)** with **16 interactive GenUI chat widgets** — where every AI edit is immediately verified by the 128-rule verifier and the Lean 4 kernel.
- Scale seamlessly from a 5-node prototype to a **10,000-module enterprise cloud Solution** with O(1) Copy-on-Write clones, 4-tier semantic zoom in Flow Mode, Scratchpad live test matrices, and 3D CAD/Orbit inspection.

---

## Where to Go Next

- **Hands-On Tutorials**: Start building immediately with **[Tutorial 1 · First Verified App](../guide-build-first-app.md)** through **[Tutorial 8 · Matrix & Dynamic Systems GPU](../guide-matrix-dynsys-gpu.md)**.
- **Full Node Catalog**: Look up any of the 196 node kinds in **[Node Catalog Hub (196 Kinds · 14 Chapters)](../02-graph-editor-and-nodes.md)**.
- **Contribute to LeanUI**: Review the 8 mandatory engineering invariants in **[Contributing & Mandatory Rules](../contributing-mandatory-rules.md)**.
