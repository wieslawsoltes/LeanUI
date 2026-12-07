# Interactive Guided Visual Tutorials, From-Scratch Labs & Automated Showcases (Rule 12)

LeanUI Studio ships with a built-in **Interactive Learning Hub**, **Dual Learning Sandbox vs Live Workspace Assist Engine**, **Compact Collapsible Spotlight Coachmarks (with What / Why / How)**, **Contextual Feature Help**, and an **Ultra-Compact Draggable & Minimizable Automated Showcase Mini-Player** covering **100% of every Studio feature, 6 From-Scratch Full-Solution Workshops, and all 66 Built-In Sample Projects (110 modules total)**.

Every tutorial is also published directly in the Documentation Portal with **real captured step-by-step live Studio screenshots** — browse the **[Visual Tutorials & From-Scratch Labs Hub →](./tutorials-00-visual-tutorials-hub.html)**.

Under **Mandatory Contribution Rule 12**, every feature and sample project in LeanUI MUST ship all learning pillars and pass automated CI coverage checks (`packages/core/test/tutorials.test.mjs`).

---

## 1. Two Workspace Modes: Learning Sandbox vs Live App Assist

Switch seamlessly at the top of the Learning Hub (`Alt+G`):

- **🧪 Learning Sandbox Mode (Default for Pure Learning)**: Non-destructively snapshots & flushes your real live workspace via `ideStateManager.enterLearningSandbox()`, suspends live auto-save, loads either a clean 0-node blank canvas or curated lesson preset, lets you build/explore safely, and **automatically restores your exact live app** on finish or exit (preserving your completed tutorial progress!). A compact bottom-left `🧪 Learning Sandbox · ↺ Restore My App` chip keeps an instant 1-click escape hatch visible at all times.
- **⚡ Live Workspace Assist Mode (Solve Real Tasks in Your App)**: Never replaces or overwrites your currently open project. Destructive preset/phase-replacement actions are skipped automatically, and every step renders a green **`⚡ In Your App:`** callout tailored to applying the workflow directly to your own open solution.

---

## 2. Launching Tutorials, From-Scratch Labs & Showcases

| Entry Point | Shortcut / Location | What It Opens |
| :--- | :--- | :--- |
| **Learning Hub Button** | Topbar **🎓** icon or **`Alt+G`** | Searchable Hub with **110 modules**, 9 tracks, Sandbox/Live Mode switcher, and active-view contextual CTA |
| **Sample Gallery Build Tours** | Topbar **`Samples ▾`** → **`🎓 Build Tour`** / **`🎬 Showcase`** | Launches the 7-step From-Scratch Build Tour or 6-beat Showcase for any of the **66 built-in samples** |
| **Command Palette** | **`⌘K` / `Ctrl+K`** → type `tutorial:` or `showcase:` | Instantly launches any feature, workshop, or sample build tutorial |
| **Dock Tab Context Menu** | Right-click any Dock Tab (`Palette`, `Preview`, `Proofs`, `Code`, `Console`, `Terminal`, `Agent`, `Changes`, etc.) | Directly launches **🎓 Guided Tutorial**, **🎬 Automated Showcase**, or **📖 Contextual Help** for that exact panel |
| **Online Visual Docs** | Docs Portal → **🎓 Visual Tutorials & From-Scratch Labs (110)** | Full step-by-step walkthroughs with real captured Studio screens and zoomable lightbox |

---

## 3. Compact Unobtrusive Controls & What / Why / How Pedagogy

### Compact Collapsible Guided Coachmark (`#leanuiTutorialCard`, `328px`)
- Displays structured **What / Why / How** callout rows so every step explains *what* you build, *why* it matters architecturally, and *how* LeanUI verifies or compiles it.
- Includes a `🧪 Sandbox` / `⚡ Live App` mode badge, keyboard navigation (`←` / `→` / `Esc`), optional **`⚡ Try It`** buttons, and a 1-click **Minimize (`−`)** toggle that shrinks the card to a tiny bottom-right pill.

### Ultra-Compact Draggable & Minimizable Showcase Mini-Player (`#leanuiShowcaseBar`, `448px`)
- Anchored unobtrusively at the bottom-right corner with a hairline `2.5px` top progress track, draggable **`⋮⋮`** handle, single-line truncated caption (with full tooltip), compact `22px` `[⏮][⏸][⏭][1×]` controls, speed toggle (`0.75×`–`2×`), and 1-click **Minimize (`−`)** to a micro corner chip.
- Drives the real Studio UI hands-free with an animated pointer cursor (`#leanuiShowcaseCursor`), expanding click ripples, and live spotlight rings.

---

## 4. Complete 110-Module Curriculum (9 Tracks · 100% Rule 12 Coverage)

| Track | Modules | Depth |
| :--- | :--- | :--- |
| **1–7. All 38 Core Studio Features** | 38 modules (`15/15` Stage Modes · `12/12` Dock Panels) | `6–8` steps + `5–7` showcase beats each |
| **8. Build Full Solutions From Scratch** | 6 end-to-end Mastery Workshops (Verified Bounded App, Multi-Screen SaaS & Data, Verified Design System & Figma Kit, Osprey & Math Proofs, Proof-Carrying LLVM IR & GraphIR, WebGPU Shaders / Physics / Industrial HMI) | Starts at **0 nodes (`blank`)** → builds phase-by-phase (`state → logic → invariants → views → complete`) |
| **9. All 66 Built-In Sample Projects** | 66 graph-introspected Sample Build Tutorials (`100%` of `PRESET_LIST`) | `7` What/Why/How build steps + `6` showcase beats each |

**Coverage Guarantee**: **110/110 Modules (100%)** · **734 Guided Steps** · **627 Automated Showcase Beats** · **15/15 `CenterStageMode`s** · **12/12 `DockPanelId`s** · **66/66 `PRESET_LIST` Sample Projects**.

---

## 5. Mandatory Contribution Checklist (Adding a New Feature or Sample)

1. Register a `FeatureTutorialModule` in `packages/core/src/tutorials/` (`>= 6` steps with What/Why/How & `liveAppHint`, complete `help` with valid `docsPath`, and `>= 5` `showcase` beats).
2. Adding a new `PRESET_LIST` sample automatically generates its graph-introspected build tutorial via `catalog-samples.ts` and is enforced by `auditRule12Coverage()`.
3. Regenerate the Visual Tutorials documentation pages with `node scripts/generate-tutorial-docs.mjs`.
4. Run the Rule 12 CI gate before committing:

```bash
npm run build --workspace=@leanui/core
node --test packages/core/test/tutorials.test.mjs
```
