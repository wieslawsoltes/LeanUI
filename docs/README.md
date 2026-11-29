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

<!-- diagram: overview-bounded-counter | Live Annotated BoundedCounter Graph — State, Action Reducer, Computed Guard, Lean 4 Invariant & Reactive View (generated directly from the real app) -->

---

## What Would You Like to Do?

### 1. Start Here (New Users)
- **[Quick Start & Studio Tour](./01-getting-started.md)** — Open LeanUI Studio, learn the workspace in 2 minutes, and explore all 13 built-in verified presets.
- **[Tutorial 1: Build Your First Verified App (7 Visual Steps)](./guide-build-first-app.md)** — Follow 8 progressive annotated Studio snapshots from a single `State` node to a proved, debugged, 3D-exploded **Server Load Monitor** app.
- **[Tutorial 2: Build a Styled Task Tracker (5 Visual Steps)](./guide-build-task-app.md)** — Build a complete **Styled Task Tracker** with `Collection`, `ListView`, `Style` / `Theme`, live preview resizing, and `3D Orbit` time-travel stacks.

### 2. Step-by-Step Usage Guides (How to Build)
| Guide | What You Will Build & Learn |
| :--- | :--- |
| **[Tutorial 1 · Server Load Monitor (7 Visual Steps)](./guide-build-first-app.md)** | Progressive snapshots for `State`, `Computed`, `Action`, `Invariant`, `View`, `Preview` resizing, execution trace debugging, `Explode`, and Diagram/Code Export. |
| **[Tutorial 2 · Styled Task Tracker (5 Visual Steps)](./guide-build-task-app.md)** | Progressive snapshots for `Collection`, `ListView` + `DataTemplate`, `Style` & `Theme`, `Preview` device presets + `Auto-Size`, and `3D Orbit` history layers. |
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
| **[Node Catalog Reference (All 69 Node Kinds)](./02-graph-editor-and-nodes.md)** | Complete port-by-port reference for every node kind, Visual Logic Editor (`ƒ`), smart wiring, and 5 auto-layouts. |
| **[CodeGen, CLI, 54-Tool MCP & ACP v2 Reference](./07-codegen-cli-and-mcp.md)** | Multi-target emitters, `@leanui/cli` flags, all 54 MCP tools, 7 resources, 6 prompts, and external IDE configs. |
| **[Architecture & Large-Scale Guidelines](./09-architecture-and-agent-guidelines.md)** | Canonical multi-project Solution layering, ViewModel/View hygiene, Lean 4 proof practices, and team/agent workflows. |
