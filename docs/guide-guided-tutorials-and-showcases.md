# Interactive Guided Visual Tutorials, Contextual Help & Automated Showcases (Rule 12)

LeanUI Studio ships with a built-in **Interactive Learning Hub**, **Live Spotlight Coachmark Engine**, **Contextual Feature Help**, and **Hands-Free Automated Showcase Player** covering **100% of every Studio feature**—from your first 2-minute Welcome Tour to formal Lean 4 proofs, `.lui` Language LSP, Proof-Carrying LLVM IR, Infinite Spatial Canvas, and 45-platform CodeGen.

Under **Mandatory Contribution Rule 12**, every feature in LeanUI MUST ship all three learning pillars and pass automated CI coverage checks (`packages/core/test/tutorials.test.mjs`).

---

## 1. Launching Tutorials, Help & Automated Showcases in Studio

| Entry Point | Shortcut / Location | What It Opens |
| :--- | :--- | :--- |
| **Learning Hub Button** | Topbar **🎓** icon or **`Alt+G`** | Full searchable Learning Hub with all **38 features**, 7 tracks, completion progress & active-view contextual recommendations |
| **Command Palette** | **`⌘K` / `Ctrl+K`** → type `tutorial:` or `showcase:` | Instantly launches any feature’s Guided Visual Tutorial or Automated Showcase |
| **Dock Tab Context Menu** | Right-click any Dock Tab (`Palette`, `Preview`, `Proofs`, `Code`, `Console`, `Terminal`, `Agent`, `Changes`, etc.) | Directly launches **🎓 Guided Tutorial**, **🎬 Watch Automated Showcase**, or **📖 Contextual Help** for that exact panel |
| **View Preferences & Mobile Menu** | Topbar **`⚙`** or Mobile **`⋯`** menu | Quick access to the Learning Hub on desktop, tablet, and mobile |

---

## 2. The Three Mandatory Learning Pillars (Rule 12)

### Pillar 1 · Interactive Guided Visual Tutorial (`steps`)
- Highlights real live Studio DOM controls with a crisp viewport-clamped spotlight cutout (`#leanuiTutorialSpotlight`) and floating coachmark card (`#leanuiTutorialCard`).
- Runs declarative `prepareActions` automatically (`set_stage`, `focus_dock`, `select_node`, `open_dialog`, `click`) so the target element is always visible before spotlighting.
- Keeps the spotlighted UI control **live and interactive** and offers optional **`⚡ Try It`** buttons right inside steps.
- Supports keyboard navigation (`←` / `→` / `Esc`) and persists completion badges automatically inside IDE State & Snapshots (`tutorials` slice, order `92`).

### Pillar 2 · Contextual Feature Help (`help`)
- Structured in-IDE reference sheet for every feature:
  - **Summary & When to Use**
  - **Key Concepts** cards
  - **Keyboard Shortcuts & Quick Triggers** table
  - **Pro Tips**
  - **Related Features** cross-links
  - **Full Docs Portal Deep Link** (`./docs/<docsPath>`, verified in CI against `docs/*.md`)

### Pillar 3 · Hands-Free Automated Showcase Player (`showcase`)
- Plays narrated `ShowcaseBeat` sequences live across the real Studio UI with an animated pointer cursor (`#leanuiShowcaseCursor`), expanding click ripples, and subtle live spotlight rings.
- Floating bottom-center control pill (`#leanuiShowcaseBar`) provides **Play / Pause** (`Space`), **Prev / Next Beat**, **Speed (`0.75×`, `1×`, `1.5×`, `2×`)**, **Replay**, **Switch to Guided Tour**, and **Stop (`Esc`)**.

---

## 3. Complete 38-Feature Curriculum (100% Coverage)

| Track | Features Covered |
| :--- | :--- |
| **1. Basics & First Steps (5)** | Welcome & Studio Workspace Tour, Visual Node Graph Canvas (`graph`), Node Palette 246 Kinds (`palette`), Typed Ports & Routing, Property Inspector (`inspector`) |
| **2. Workspace, Layouts & States (5)** | Solution Explorer (`explorer`), 66 Verified Samples & Solutions, Docking Zones & Multi-Pane Document Splits, IDE State Manager / Auto-Save / Reset, Command Palette & Industrial Themes |
| **3. Visual Design & Prototyping (5)** | WYSIWYG Vector Design Canvas (`design`), Side-by-Side Graph \| Design Split (`design_split`), Live Preview & Multi-Preview (`preview`), Connected Prototype Player (`prototype`), Figma `.fig` / Sketch `.sketch` & Diagrams |
| **4. `.lui` Language & 45-Target CodeGen (5)** | Bidirectional Graph ⇄ `.lui` Split (`lui_split`), Full-Screen `.lui` Studio (`lui_code`), Live Multi-Target Code Panel (`code`), Full-Space Code Stage (`code`), 45-Platform Export Wizard & Verified CodeGen (Osprey/Lean/Dafny/Verus) |
| **5. Formal Proofs, Math & LLVM IR (5)** | Formal Proofs & Math Notation (`proofs`), Proof Trees / Blueprint / Infoview & Lean 4 WASM, Verification Console (`console`), SSA GraphIR & Proof-Carrying LLVM IR (`IrToLean`), Rule 8 Atomic Primitives & CoW Cloning |
| **6. Simulation, Debugging & Testing (5)** | State & Invariant Time-Travel Timeline (`monitor`), Omnidirectional Debugger (`debug`), Automated Testing Studio & Universal E2E (`testing`), Interactive Scratchpad (`scratchpad`), Integrated Multi-Terminal & VFS (`terminal`) |
| **7. Spatial 3D, VCS & Agentic AI (8)** | Infinite Spatial Canvas (`spatial_canvas`), App Flow Architecture (`appflow`), CAD 3D Explode (`explode`), Interactive 3D Orbit (`orbit3d`), Multi-View Grid (`multi`), Workflow Pipeline Stages (`stages`), Source Control VCS & Git (`scm`), Agentic AI & MCP (`mcp`) |

**Coverage Guarantee**: **15/15 `CenterStageMode`s (100%)** · **12/12 `DockPanelId`s (100%)** · **38/38 Feature Modules (100%)**.

---

## 4. Mandatory Contribution Checklist (Adding a New Feature)

Whenever you add a new Studio stage mode, dock panel, workbench, language feature, or workflow:

1. Add a `FeatureTutorialModule` in `packages/core/src/tutorials/` (`catalog-basics-workspace.ts`, `catalog-design-codegen.ts`, `catalog-verification-testing.ts`, or `catalog-spatial-ai.ts`).
2. Provide:
   - `steps`: `>= 3` concrete spotlight steps with resilient comma-separated `targetSelector` fallbacks and `prepareActions`.
   - `help`: `summary`, `whenToUse`, `>= 2` `keyConcepts`, `>= 1` `shortcuts`, `>= 2` `proTips`, and a valid `docsPath`.
   - `showcase`: `>= 3` narrated `ShowcaseBeat` items (`durationMs >= 800`) that visibly drive the live IDE.
3. If adding a new `CenterStageMode` or `DockPanelId`, add it to `REQUIRED_TUTORIAL_STAGE_MODES` / `REQUIRED_TUTORIAL_DOCK_PANELS` in `packages/core/src/tutorials/types.ts` so CI enforces coverage permanently.
4. Run the Rule 12 CI gate before committing:

```bash
npm run build --workspace=@leanui/core
node --test packages/core/test/tutorials.test.mjs
```
