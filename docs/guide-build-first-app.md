# Build Your First Verified App (Step-by-Step)

In this 5-minute hands-on walkthrough, you will build a complete **Server Load Monitor** app from scratch inside LeanUI Studio, prove its safety rules mathematically with Lean 4, preview it live on the canvas, inspect it in 3D CAD Explode & 3D Orbit, and export a standalone HTML & React app.

> **Tip:** You can follow every step directly in your browser at https://wieslawsoltes.github.io/LeanUI/ — no local install needed!

---

## How the Pieces Connect

Every LeanUI app follows one simple, reactive loop from left to right:

```text
  [ State ] ──▶ [ Computed / Predicate ] ──▶ [ View UI (Card, Stat, Progress, Button) ]
      ▲                   │                                      │
      │                   ▼                                      │ onClick / onChange
      │            [ Invariant ] ──▶ λ Prove (Lean 4)            │
      └────────────── [ Action ] ◀───────────────────────────────┘
```

1. **State** holds your source-of-truth values.
2. **Computed & Predicate** nodes derive metrics and boolean guards from State.
3. **Actions** update State safely when triggered by UI controls.
4. **Invariants** define safety rules that **Lean 4** proves can never be broken.
5. **Views** display State/Computed values and wire user clicks back to Actions.

<!-- diagram: overview-bounded-counter | Annotated Architecture of a Verified LeanUI Module (State → Computed/Invariant → View → Action loop) -->

<!-- diagram: guide-first-app-live-timeline | Live State & Invariant Timeline Storyboard — step-by-step execution history with before → after state diffs -->

---

## Step 1: Create a Clean Module

1. Open LeanUI Studio and click **`Export ▾ → + New Solution from Template…`** (or open the **`⊞ Solution`** panel on the left and click **`+ Module`**).
2. Name the module **`ServerMonitor`** in the top-left namespace input (`LeanUI / ServerMonitor`).
3. Make sure you are in **`◈ Graph`** mode in the center document bar.

---

## Step 2: Add State & Derived Logic (The ViewModel)

Drag nodes from the **`+ Add` Node Palette** on the left (or use **`+ Node`** in the topbar):

1. **Add `State` (`load`)**:
   - Select it and set `name: load`, `type: Nat`, `initValue: 25` in the **Property Inspector**.
2. **Add `State` (`maxLoad`)**:
   - Set `name: maxLoad`, `type: Nat`, `initValue: 100`.
3. **Add `Computed` (`headroom`)**:
   - Set `expression: maxLoad - load` (or double-click the node to build it visually in the **`ƒ` Logic Editor**).
   - Wire `load.val → headroom.in` and `maxLoad.val → headroom.in`.
4. **Add `Predicate` (`isFull`)**:
   - Set `expression: load >= maxLoad`.
   - Wire `load.val → isFull.in` and `maxLoad.val → isFull.in`.

---

## Step 3: Add Safe Actions & a Formal Invariant

1. **Add `Action` (`AddLoad`)**:
   - Set `body: load = Math.min(maxLoad, load + 15)`.
   - Wire `AddLoad` back to `load.mutate`.
2. **Add `Action` (`CoolDown`)**:
   - Set `body: load = Math.max(0, load - 15)`.
   - Wire `CoolDown` back to `load.mutate`.
3. **Add `Invariant` (`loadWithinBounds`)**:
   - Set `expression: load <= maxLoad`.
   - Wire `load.val → loadWithinBounds.check` and `maxLoad.val → loadWithinBounds.check`.

> **Check your status pill:** Notice the top-right status pill immediately turns green (**`● Verified (0 err)`**) — LeanUI's static checker verifies every port type and bounded transition as you edit.

---

## Step 4: Prove It Mathematically with Lean 4

1. Click the **`λ Prove`** button in the topbar.
2. LeanUI compiles your graph into a real Lean 4 module (`ViewModel`, `Action`, `update`, `Invariant`, and preservation theorems) and runs the **real Lean 4 kernel** inside your browser WebAssembly worker (or local Lake).
3. Open the **`✓ Proofs`** panel on the right dock to inspect the **Proof Matrix**, **Dependency DAG**, and **Deduction Tree** showing `init_preserves_inv`, `step_preserves_inv`, and `reachable_preserves_inv` all mathematically proved.

---

## Step 5: Build the Visual UI & Wire Interactions

Now add the visual controls that turn your ViewModel into an interactive app:

1. Add a **`Card`** (`MonitorCard`, title `"Server Load Monitor"`) — this is your root layout container.
2. Add a **`Stat`** (`LoadTile`, label `"Current Load"`, unit `"%"`) and wire:
   - `MonitorCard.children → LoadTile.parent`
   - `load.val → LoadTile.value`
3. Add a **`Progress`** bar (`LoadBar`, label `"Utilization"`) and wire:
   - `MonitorCard.children → LoadBar.parent`
   - `load.val → LoadBar.value` and `maxLoad.val → LoadBar.max`
4. Add two **`Button`** nodes:
   - **`AddBtn`** (label `"+15% Load"`): wire `MonitorCard.children → AddBtn.parent`, `isFull.bool → AddBtn.disabled`, and `AddBtn.onClick → AddLoad.trigger`.
   - **`CoolBtn`** (label `"Cool Down"`): wire `MonitorCard.children → CoolBtn.parent` and `CoolBtn.onClick → CoolDown.trigger`.
5. Click **`Layout`** in the topbar (with `DAG Layered` or `Auto-Grouped`) to organize your graph cleanly with obstacle-avoiding wires.

---

## Step 6: Preview Live, Inspect in 3D & Time-Travel Debug

1. **Test in Live Preview (`▶ UI` panel)** — or add an **`app_preview`** node straight onto the graph canvas (`+ Node → Live App View Preview`) to click **`+15% Load`** and **`Cool Down`** right beside your nodes.
2. **Explode in 3D (`❖ Explode`)**: Click **`❖ Explode`** in the stage switcher to see your app separated into 4 architectural planes (`L0 State/Proofs`, `L1 Logic/Actions`, `L2 Design`, `L3 Live UI`). Click the **ViewCube** faces (`FRONT`, `RIGHT`, `TOP`) or drag to orbit 360°.
3. **Inspect State History in 3D (`🧊 3D Orbit`)**: Click **`🧊 3D Orbit`** and press **`✦ Record Sequence`** to watch every state transition stack into upright 3D screens connected by animated Action & State Mutation arcs.
4. **Scrub Time (`⏱ Trace`)**: Open the **Timeline** panel to rewind to any earlier state, inspect exact `Before → After` diffs, or export a Playwright/Node regression test (`🧪 Test`).

---

## Step 7: Export Production Code

Open **`Export ▾`** in the topbar to download any verified target:
- **Standalone HTML (`.html`)** — zero-dependency single-file reactive web app.
- **React Component (`.tsx`)** — typed TypeScript + React component & reducer.
- **Lean 4 Spec (`.lean`)** — machine-checkable Lean 4 module & `lakefile.lean`.

---

## Next Steps

- **Want to wire real APIs, databases, or CSV files?** Continue to [Connect Real Data & Relational Tables](./guide-data-and-queries.md).
- **Want custom reusable UI widgets & themes?** Continue to [Control Templates & Design System](./08-control-templates-and-visual-verification.md).
- **Want AI to build & verify modules for you?** Jump to [Work with AI Agents, GenUI & ACP v2](./guide-agents-and-genui.md).
