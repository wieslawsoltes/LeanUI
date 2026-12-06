# Revision Control (VCS), Visual Diff Workbench & Local Git Reference

LeanUI Studio ships a full **Revision & Source Control System (VCS)** engineered from `@leanui/core` up to the top-level IDE — combining a content-addressed semantic graph DAG, per-hunk staging, branching, 3-way semantic graph merge, a 4-tab Visual Diff Workbench (Graph, Nodes/Props, 5-Target Generated Code Diff, Proofs), live Canvas Diff Overlays, and live **Local Git Bridge** connectivity.

<!-- diagram: studio-visual-diff-workbench | LeanUI Studio 4-Tab Visual Diff Workbench — Spatial Graph Diff, Property Hunks & 5-Target Generated Code .patch -->

---

## 1. Core Foundation (`packages/core/src/vcs/index.ts`)

| Capability | Core API | Behavior |
|---|---|---|
| **Content-Addressed Commit DAG** | `createVcsRepository`, `commitChanges`, `getCommitHistory` | Deterministic short SHA (`7` hex chars), parent DAG links, `human` / `agent` author tracking, Lean `verificationSummary`, and optional `agentProposalId`. |
| **Per-Hunk Staging & Discard** | `computeWorkingTreeStatus`, `stageHunk`, `unstageHunk`, `stageAllChanges`, `unstageAllChanges`, `discardUnstagedHunk`, `discardAllUnstagedChanges` | True three-state index (`HEAD` → `Staged` → `Working Tree`) at individual **node** (`node:<id>`) and **wire** (`edge:<sig>`) granularity. |
| **Branching & Checkout** | `createBranch`, `checkoutBranch`, `deleteBranch` | Instant branch switching with clean snapshot restoration and staging reset. |
| **3-Way Semantic Graph Merge** | `mergeBranch` | Computes Lowest Common Ancestor (LCA) in the commit DAG, merges non-overlapping node additions, deletions, and **property-level edits** automatically, and surfaces structured `VcsMergeConflict[]` (`base / ours / theirs`) when the same property collides. |
| **Stashing & Revert** | `stashWorkingTree`, `popStash`, `revertCommitToGraph` | Save/restore dirty working trees and staging indexes or semantically invert any historical commit. |
| **Unified Line Diff & `.patch`** | `computeLineDiff`, `formatUnifiedPatch` | Exact LCS line-by-line diffing with prefix/suffix trimming and standard `diff --git a/... b/...` unified patch output across all 5 CodeGen targets. |
| **Conventional Commit Drafting** | `generateConventionalCommitMessage` | Synthesizes clean `proof:` / `feat:` / `fix:` / `refactor:` commit messages from semantic node, wire, and invariant deltas. |

---

## 2. Source Control Dock Panel (`#panel-scm` · `Ctrl+Shift+G`)

<!-- diagram: panel-scm | Source Control Panel #15 — Branching, Local Git Bridge, Agent Commit Drafting, Per-Hunk Staging & Commit History DAG -->

Dockable IDE Panel #15 (`Changes` / `Git`, icon `gitBranch`) lives cleanly in the Left Dock alongside Palette, Solution Explorer, and Inspector, and is reachable on mobile via the `Panels` menu:

- **Topbar Branch Pill**: Quiet `24px` pill displaying the active branch (`main`) and live dirty hunk count badge; clicking focuses Source Control immediately.
- **Branch, Merge & Stash Bar**: Switch branches, create branches (`+`), run 3-way semantic merges, stash/pop working changes, toggle the **Live Canvas Diff Overlay**, or open the **Visual Diff Workbench**.
- **Commit Box**: Single-line commit message input (`⌘Enter` to commit), inline **Agent Draft** button (`sparkle` icon), `Amend` checkbox, and `Verify` guard (blocks commits when static verifier reports errors).
- **Pending Agent Proposals Queue**: Automatically surfaces pending `AgentChangeSet` proposals with 1-click `Accept`, `Diff`, and `Reject`.
- **Staged & Unstaged Hunk Trees**: Every modified/added/removed node and wire shows its matching `12×12` NodeKind SVG icon, status letter (`A` / `M` / `D`), proof indicator (`λ`), and hover actions (`Explain with Agent`, `Visual Diff`, `Stage +`, `Unstage −`, `Discard ↺`).
- **Commit History DAG**: Chronological branch history with short SHA, author icon (`Human` vs `Agent`), verification checkmark (`✓`), relative timestamp, and `Diff vs Working`, `Restore`, and `Revert` actions.

---

## 3. Full 4-Tab Visual Diff Workbench (`apps/studio/src/ui/graph-diff.ts`)

Compare **ANY** two revisions (`HEAD`, `Staged`, `Working Tree`, `Branch A vs Branch B`, `Commit A vs Commit B`, `Pending Agent Proposal`, any of 48 Preset Baselines, or an external `.leanui.json` file):

1. **Visual Graph Tab**: Interactive SVG spatial graph diff painting Added nodes/wires (Emerald), Modified nodes (Amber with changed-field subtitle), Removed Ghost nodes/wires (Red dashed), and Unchanged context nodes — click any node to focus it on the main canvas.
2. **Nodes & Props Tab**: Dense 2-column property-level `Before → After` comparison table per node/wire hunk with inline `Stage`, `Unstage`, `Discard`, `Accept Hunk` (for proposals), and `Focus` buttons.
3. **Generated Code Diff Tab**: Instant target switcher (**Lean 4**, **HTML**, **React TSX**, **Uno C#**, **FerroUI Rust**) with live `+added / −removed` delta badges on every target tab, syntax-highlighted **Unified** and paired **Side-by-Side Split** views, line-number gutters, **`Copy .patch`**, **`Download .patch`**, and **`All 5 .patch`** combined multi-file Git patch export.
4. **Proofs & Audit Tab**: Shows static verifier error/warning deltas (`Before → After`) and every added, modified, or removed Lean 4 invariant, proof rule, and theorem expression.

### Unified Code Panel (`#panel-code`), 26-Target CodeGen Registry & Export Wizard (`code-panels.ts`, `export-wizard.ts`, `packages/codegen/`)
All **26 built-in CodeGen targets** across **6 platform categories** are unified behind the shared `CodegenGraphIR` + `defaultCodegenRegistry` plugin architecture:
- **Formal Verification**: **Lean 4** (`.lean`).
- **Web & Rich Media**: **Standalone HTML5**, **React TSX (TypeScript / Vite)**, **Adobe Flash (ActionScript 3.0 / Apache Flex MXML)**.
- **Mobile Platforms**: **React Native (TypeScript / Expo)**, **Android (Java · Views & XML)**, **Android with Kotlin (Jetpack Compose Material 3)**, **iOS (UIKit · Swift / Objective-C)**, **iOS & macOS with SwiftUI (Swift 6)**, **Windows Phone (Silverlight / UWP XAML)**.
- **Microsoft / .NET**: **Uno Platform 7 (Reactor / MVVM)**, **WinUI 3 (Windows App SDK)**, **WPF (.NET Desktop XAML)**, **Windows Forms (.NET)**, **.NET MAUI (Cross-Platform)**.
- **Native OS & Desktop**: **FerroUI (Rust)**, **Win32 API (Pure C / C++)**, **MFC (Microsoft Foundation Classes C++)**, **macOS AppKit (Native Cocoa)**, **Qt 6 (C++20 / QML & Widgets)**, **GTK 4 (Linux GNOME · gtkmm4 / C + Libadwaita)**, **Linux Native (X11/Motif & Wayland/Cairo)**, **FLTK 1.4 (Cross-Platform Native C++)**.
- **Systems, Mainframe & ASM**: **Win32 Assembly (x86-64 MASM / NASM / FASM)**, **COBOL (GnuCOBOL / IBM Enterprise SCREEN SECTION)**, **Fortran (Modern Fortran 2018 / gtk-fortran)**.
- **Multi-Target Export Wizard (`⚙ Export Wizard & Export All`) & CLI**:
  - Open from **Export ▾**, `#panel-code`, or `#codeDocumentStage` to search/filter all 26 targets, configure every target's schema-driven options (`artifact`, `mvvmToolkit`, `mode`, `binding`, `assembler`, `sourceFormat`, etc.), preview generated project files live, copy the exact reproducible `leanui` CLI command (`--list-targets`, `--targets all`, `--target-opt <target.key=value>`, `--export-dir`, `--export-all-zip`), ask the Agent to review (`Rule 11`), or download a single **Export-All Bundle (.zip)** containing all selected targets + `manifest.json` + `README.md`.
- **Always-On Subtle Gutter Markers & Wide Split Diff**: Normal syntax-highlighted code view displays quiet left-gutter bars, full **`Code | Unified | Split`** diff, hunk navigation (`↑` / `↓`), `.patch` export, and bidirectional click-to-focus node source maps across every target.

### Recursive Multi-Pane Document Split Docking, Multi-Output Panels & Flexible Tool Docks (`doc-split.ts`, `code-panels.ts`, `dock-manager.ts`)
Build **arbitrary nested document layouts** (2, 3, 4, 5, or up to 6 simultaneous panes) and compare **all 5 generated code outputs** simultaneously across any dock layout setup — while keeping existing `Graph | Design` Split mode 100% intact:
- **Recursive Split Tree (`#docSplitShell`)**: Subdivide **any individual pane** horizontally (`◫ Split Right`) or vertically (`⬓ Split Down`) with draggable resizers between every adjacent branch (`double-click` to equalize), or **drag any document tab** onto any pane's **Left / Right / Top / Bottom / Center** drop zone (5-zone directional preview).
- **1-Click Multi-Output & Complex Layout Presets (`#docSplitMenuBtn`)**:
  - **All 5 Generated Outputs (3+2 Grid)**: Displays live **Lean 4**, **React TSX**, **HTML**, **Uno C#**, and **FerroUI Rust** simultaneously with per-pane diff, copy, `.patch`, `.zip`, and `✦ Explain`.
  - **L-Split (`Design | React TSX / Lean 4`)**, **2×2 Quad (`Graph | Design / Lean 4 | React TSX`)**, **3-Column Web / Native**, and **T-Split (`Primary / Lean 4 | React TSX`)**.
- **Multi-Output Comparison in `Code` Stage & `#panel-code`**:
  - In full-space **`Code`** stage (`#codeDocumentStage`), click **`Multi`** (`#cdocMultiBtn`) or **Shift+Click** target pills to compare 2–5 generated outputs in **Columns**, **Rows**, or **Auto Tile Grid (`2×2` / `3×2`)**.
  - In the Right Dock **`Code`** panel (`#panel-code`), click **`◫`** (`#codeDockSplitBtn`) or **Shift+Click** target tabs to stack or tile 2–5 outputs live inside the dock panel.
- **Flexible Multi-Pane Tool Panel Docking (`dock-manager.ts`)**:
  - Every dock zone (**Left**, **Right**, **Bottom**, **Center Split**) supports **2, 3, or 4 simultaneous split tool panels** (`Shift+Click` tabs or zone `⋯` → `Add Panel to Split`) in **Stacked Rows**, **Side-by-Side Columns**, or **2×2 Tool Grid** layouts with independent draggable splitters, **Swap (`⇄`)**, **Equalize**, **Save / Restore Custom Tool Layout**, and **resizable floating windows**.

### Multi-Surface Live Visual Diff Overlays (Graph, Live Preview & Vector Designer)
Toggle **Overlay** in Source Control (syncs all three visual surfaces together), use the surface pills (`Graph · Design · Preview · Code`) in `#canvasDiffBanner`, or use the dedicated per-surface **Diff Overlay Toggle** directly inside **Live Preview** (`#previewDiffOverlayBtn`) or **Vector Designer** (`#vdDiffOverlayBtn`):
- **Graph Canvas**: Added nodes show an emerald outline + `+ ADDED` / `+ AGENT` badge; modified nodes show an amber outline + `~ <fields>`; removed nodes render as semi-transparent red dashed **Ghost Nodes** at their exact original coordinates.
- **Live Preview (`#panel-preview`)**: Added controls highlight in emerald (`+ ADDED`), modified controls highlight in amber (`~ <fields>`), controls bound to modified upstream state/style/action nodes show a subtle dashed `~ via <node>` reactive impact badge, deleted UI controls render in a red dashed **Removed Controls Ghost Tray**, and the slim Preview Diff Bar includes an instant **`After | Before`** toggle to flip live between the working UI and the baseline `HEAD` UI.
- **Vector Designer (`#designStage`)**: Added and modified artboard layers display emerald/amber outlines and badges, moved or resized layers show a dashed **Original `HEAD` Bounds Outline**, deleted layers appear as red dashed **Ghost Frames** at their exact previous `(x, y, w, h)` coordinates, and the Left Rail **Layers Tree** annotates every row with `A`, `M`, or strikethrough `D` ghost indicators.

---

## 4. Real Local Git Connection (`apps/studio/vite.config.ts` & `git-bridge.ts`)

LeanUI Studio connects seamlessly to Git in three progressive tiers:
1. **Local Git Dev Bridge (`npm run dev`)**: `leanGitBridgeVitePlugin` exposes `/api/git/status`, `/api/git/diff`, and `/api/git/commit` against the local repository — showing live Git branch, HEAD SHA, dirty repo file list, and 1-click **Git Commit** right inside `#panel-scm`.
2. **Local Folder Sync (`Sync Folder`)**: Uses the browser File System Access API (`folder-sync.ts`) to write `solution.leanui-sln.json`, `lakefile.lean`, `projects/**/*.leanui.json`, and `generated/**/*.{lean,html,tsx,cs,xaml,rs}` directly into any local Git working tree.
3. **Zero-Server Browser Revision DAG (GitHub Pages)**: Works 100% client-side with full branching, hunk staging, 3-way semantic merge, `.patch` export, and `.leanui-vcs.json` repository export/import.
