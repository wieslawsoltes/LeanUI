# Welcome to LeanUI Documentation

**LeanUI** is a visual IDE and formal verification framework for building reliable, accessible web applications. Design your app's data, state, logic, and UI visually — **prove it mathematically with Lean 4**, inspect it in **3D CAD Explode & 3D Orbit**, debug it with **time-travel replay**, and export clean **HTML**, **React TSX**, and **Lean 4** code.

> **Try it right now in your browser (zero install):** https://wieslawsoltes.github.io/LeanUI/

---

## How Everything in LeanUI Connects

Think of LeanUI as one connected workspace where every view looks at the same single source of truth:

```text
  1. DATA & STATE              2. LOGIC & PROOFS            3. DESIGN & UI
  ┌──────────────────┐         ┌──────────────────┐         ┌──────────────────────┐
  │ Data Sources     │────────▶│ Computed & FSM   │────────▶│ Style & Resource i18n│
  │ (API, DB, Files) │         │ Actions & Rules  │         │ Control Templates    │
  │ State & Lists    │◀────────│ Lean 4 Theorems  │         │ 36 UI View Controls  │
  └──────────────────┘         └──────────────────┘         └──────────────────────┘
           │                            │                              │
           └────────────────────────────┼──────────────────────────────┘
                                        ▼
  4. INSPECT, DEBUG & SHIP
  ┌────────────────────────────────────────────────────────────────────────────────┐
  │ Live Preview Nodes · ⬡ App Flow · ❖ 3D CAD Explode · 🧊 3D Orbit Timeline     │
  │ ⊞ Multi-View · ▶ Clickable Prototype · ⏱ Time-Travel Debug · 🤖 AI & GenUI    │
  │ ⬇ Export: Standalone HTML · Connected Prototype · React TSX · Lean 4 (.lean)  │
  └────────────────────────────────────────────────────────────────────────────────┘
```

- **Edit once, see everywhere**: Changing a `state` or `action` node immediately updates Live Preview, inline canvas `app_preview` cards, 3D CAD Explode layers, 3D Orbit frames, formal proofs, and generated code.
- **Safety built in**: Every wire is type-checked, every style is checked for WCAG contrast, every data Foreign Key is validated, and **`λ Prove`** runs the real Lean 4 kernel directly in your browser.
- **Export publication-ready diagrams**: Click **`Export ▾ → 🖼 Export Diagram (SVG / PNG / PDF)…`** (or **`⤓ Export`** in the Canvas HUD) to export Clean State, Live Current State, Timeline History, CAD Explode, 3D Orbit, or Complete Multi-Page PDF Architecture Decks with optional numbered Help Callouts.

<!-- diagram: studio-app-overview | Entire LeanUI Studio IDE Workspace — All 4 Dock Zones, Top Toolbar, Live Stage & Core 6-Step Interactions (auto-generated on every build) -->

<!-- diagram: overview-bounded-counter | Live Annotated BoundedCounter Graph — State, Action Reducer, Computed Guard, Lean 4 Invariant & Reactive View -->

---

## What Would You Like to Do?

### 1. Start Here (New Users)
- **[Quick Start & Studio Tour](./01-getting-started.md)** — Open LeanUI Studio, learn the workspace with annotated full-app snapshots, and explore all 13 built-in verified presets.
- **[Every Studio Panel & Interactions (All 12 Panels)](./guide-studio-panels.md)** — Dedicated live annotated snapshot + exact click, drag, and keyboard shortcut playbook for every dockable panel, topbar, and export dialog.
- **[All 8 Stage Modes — Step-by-Step Guide](./guide-studio-modes.md)** — Granular visual walkthrough of `◈ Graph`, `⬡ Flow` (10k+ scale), `❖ Explode`, `🧊 3D Orbit`, `⊞ Multi`, `✎ Scratchpad`, `▶ Proto`, `⇄ Stages`, and `◫ Split`.
- **[10,000+ Views/VMs Scalability & Scratchpad Guide](./13-large-scale-architecture-and-scratchpad.md)** — Complete architecture guide for 10,000+ module apps (4-tier semantic zoom, 60fps Canvas World, Heatmaps, Folder Sub-Clusters) and freeform `✎ Scratchpad` multi-view test-data wiring.

### 2. Step-by-Step Usage Guides (How to Build)
| Guide | What You Will Build & Learn |
| :--- | :--- |
| **[Every Studio Panel & Interactions (12)](./guide-studio-panels.md)** | Dedicated snapshot & interaction guide for `Solution`, `Palette`, `Inspector`, `Preview`, `Timeline`, `Debug`, `Proofs`, `Lean 4`, `HTML`, `React`, `Console`, `Agent & MCP`, and `Export`. |
| **[Universal WYSIWYG Drag & Drop Guide](./guide-drag-and-drop-wysiwyg.md)** | Complete source × target matrix and step-by-step playbooks for dragging Solution items, Palette controls, States, Actions, Invariants, Inspector properties/tokens & Live Preview widgets across all modes. |
| **[All 8 Stage Modes — Overview](./guide-studio-modes.md)** | Visual map & quick comparison of all 8 Studio modes (`Graph`, `Flow`, `Explode`, `3D Orbit`, `Multi`, `Scratchpad`, `Proto`, `Stages` & `Split`). |
| **[Tutorial · `⬡ Flow` Mode Step-by-Step](./guide-flow-mode.md)** | Connect 18-View SaaS & 10,000-Module Cloud apps: port wiring, 1-click scaffolding, Auto-Walk, 4-tier semantic zoom & 4 live Heatmaps. |
| **[Tutorial · `✎ Scratchpad` Testing Mode](./guide-scratchpad-testing.md)** | Freeform multi-view live previews, Fixtures/Scenarios/Generators, 6 Testing Templates, Assertions, `▶ Run Tests` Matrix, Diff Snapshots & Test Export. |
| **[Tutorial · `⊞ Multi` Mode Step-by-Step](./guide-multi-view-mode.md)** | Run Views & ViewModels side-by-side (`2-Up`/`3-Up`/`4-Up`), 10k quick-pin search, `⇄ Connected` & `📁 Folder` sets, and live sync. |
| **[Tutorial · `▶ Proto` & `⇄ Stages` Modes](./guide-prototype-and-stages.md)** | Interactive multi-screen device prototypes, Auto-Follow transitions, Shared VMs rail, standalone HTML prototype export, and 3-Stage MVVM auditing. |
| **[Tutorial · `❖ Explode` & `🧊 3D Orbit`](./guide-explode-and-3d-orbit.md)** | 4-plane 3D CAD assembly inspection, ViewCube & `3DFORBIT` arcball, live 3D buttons, and historical 3D state stacks. |
| **[Tutorial · DI, IoC, Domain, ORM & Mocking](./guide-di-ioc-domain-orm-mocking.md)** | Build Clean Architecture apps: Domain Entities, SQL/EF/Diesel DB Mappings, Service Contracts, IoC Containers, Captive/Circular checks, Live Mocks & Multi-Target CodeGen. |
| **[Tutorial · 2D Canvas, DrawingContext & 3D WebGL](./guide-canvas-drawing-and-3d.md)** | Build interactive 2D drawing canvases, reactive vector shapes, low-level `DrawingContext` pipelines, and hardware-accelerated WebGL 3D model scenes with `.obj` import & 5-target CodeGen. |
| **[Tutorial · Rich Text Documents & WYSIWYG Export](./guide-rich-text-documents.md)** | Compose complex documents from common primitives (`Section`, `Paragraph`, `Table`, `Callout`), edit in an accessible WYSIWYG toolbar, and export to HTML5, Markdown, Word, JSON & PDF. |
| **[Tutorial · Audio & Video Media DSP Stack](./guide-media-audio-video-dsp.md)** | Build low-level PCM Audio DSP pipelines (RBJ Biquad, EQ3, Compressor, Reverb, FFT, WAV) and Frame-by-Frame RGBA Video editors (Sobel, Chroma Key, LUTs, Pixel Paint, PNG/WebM export). |
| **[Tutorial · Office-Compatible Ribbon Control](./guide-office-ribbon-control.md)** | Build Microsoft Word & Excel-compatible node-based Ribbons with File Backstage, QAT, Contextual Tabs, Split Buttons, Styles Galleries, KeyTips, ControlTemplates & 5-target CodeGen. |
| **[10,000+ Scale & Scratchpad Architecture](./13-large-scale-architecture-and-scratchpad.md)** | Deep architectural reference for `SolutionGraphIndex`, `SpatialGridIndex`, 10k verification deduplication, and Scratchpad internals. |
| **[Tutorial 1 · Server Load Monitor (Granular)](./guide-build-first-app.md)** | 11 progressive full-app, panel & graph snapshots from blank workspace to proved, debugged, 3D-exploded, exported app. |
| **[Tutorial 2 · Styled Task Tracker (Granular)](./guide-build-task-app.md)** | 7 progressive snapshots covering `Collection`, `ListView`/Table, WCAG AAA `StyleToken` Inspector, full-app Live Testing, and `3D Orbit` time-travel. |
| **[Connect Real Data & Relational Tables](./guide-data-and-queries.md)** | Wire Hacker News / REST APIs, Firebase realtime sync, MS Access / SQL Foreign Keys & JOINs, and CSV files. |
| **[Control Templates & Design System](./08-control-templates-and-visual-verification.md)** | Create reusable multi-root Control Templates, Light/Dark & i18n Resource Dictionaries, and WCAG AA/AAA styles. |
| **[Multi-Screen Apps, App Flow & Prototypes](./04-multi-view-stages-and-prototype.md)** | Connect multiple Views & ViewModels (`⬡ Flow`), run `⊞ Multi` side-by-side, and export clickable Prototypes (`▶ Proto`). |
| **[Live Preview Nodes, CAD Explode & 3D Orbit](./10-live-preview-nodes-cad-explode-and-3d-orbit.md)** | Embed live app/template previews on canvas, explode layers in 3D CAD (`❖ Explode`), scrub 3D state stacks (`🧊 3D Orbit`), and master the ViewCube & `3DFORBIT` ring. |
| **[Debug & Time-Travel Your App](./05-debugger-timeline-and-ui-inspector.md)** | Record traces, scrub/fork history (`⏱ Timeline`), set conditional breakpoints, pick live UI elements, and export tests. |

### 3. Advanced Topics (Deep Dives)
| Guide | What You Will Master |
| :--- | :--- |
| **[Formal Verification & Lean 4 Proofs](./03-formal-verification-and-proofs.md)** | Browser WASM vs Native Lake, all 14 built-in theorems, custom Lean 4 `inductive`/`def`/`theorem`/`macro`, Visual Tactic Proof Builder, and 5-mode Proof Visualizer. |
| **[AI Agents, 16-Widget GenUI & ACP v2](./guide-agents-and-genui.md)** | Build with Studio's AI Agent panel, `/` commands, `@` mentions, Gemini/Codex/Claude/CLI/ACP v2 providers, and all 16 interactive GenUI cards. |
| **[Docking Workspace, Themes & Shortcuts](./06-docking-ide-and-themes.md)** | Customize all 12 dockable/floatable panels, High-Contrast WCAG AAA mode, density presets, mobile mode, and keyboard shortcuts. |

### 4. Reference & Architecture (Lookup & Scale)
| Reference | Contents |
| :--- | :--- |
| **[Node Catalog Reference (All 80 Node Kinds)](./02-graph-editor-and-nodes.md)** | Complete port-by-port reference for every node kind, Visual Logic Editor (`ƒ`), smart wiring, and 5 auto-layouts. |
| **[Domain, ORM, DI/IoC & Mocking Reference](./14-di-domain-orm-reference.md)** | Schemas, typed ports (`DomainModel`/`ServiceContract`/`Service`), `DI001`–`DI004`/`DOM`/`ORM`/`MOCK` rules, lifetime matrix & templates. |
| **[2D Canvas, DrawingContext & 3D WebGL Reference](./15-graphics-2d-3d-reference.md)** | All 6 graphics node kinds, `DrawShape`/`DrawCmd`/`Scene3D` ports, Wavefront `.obj` parser, `GFX001`–`GFX003` verifier rules & 5-target CodeGen. |
| **[Rich Text Documents & Export Reference](./16-rich-text-documents-reference.md)** | Common inline/block AST primitives, 5 document nodes, `DocBlock`/`DocInline` ports, `DOC001`–`DOC003` verifier rules, 5-format exporter & 5-target CodeGen. |
| **[Audio & Video Media DSP Reference](./17-media-audio-video-dsp-reference.md)** | 6 Media nodes, `AudioSignal`/`VideoStream`/`MediaTimeline` ports, PCM & RGBA DSP kernels, RIFF/WAV codec, `MED001`–`MED003` rules & 5-target CodeGen. |
| **[Office Ribbon Control Reference](./18-office-ribbon-control-reference.md)** | 5 Office Ribbon nodes, `RibbonTab`/`RibbonGroup`/`RibbonItem` ports, Backstage, QAT, Contextual Tabs, Galleries, `RIB001`–`RIB003` rules & 5-target CodeGen. |
| **[CodeGen, CLI, 54-Tool MCP & ACP v2 Reference](./07-codegen-cli-and-mcp.md)** | Multi-target emitters, `@leanui/cli` flags, all 54 MCP tools, 7 resources, 6 prompts, and external IDE configs. |
| **[Architecture & Large-Scale Guidelines](./09-architecture-and-agent-guidelines.md)** | Canonical multi-project Solution layering, ViewModel/View hygiene, Lean 4 proof practices, and team/agent workflows. |
