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
3. **Generated Code Diff Tab**: Instant target switcher (**Lean 4**, **HTML**, **React TSX**, **Uno C#**, **FerroUI Rust**) with **Unified** and **Side-by-Side Split** views, line-number gutters, `+added / −removed` counters, **`Copy .patch`**, and **`Download .patch`**.
4. **Proofs & Audit Tab**: Shows static verifier error/warning deltas (`Before → After`) and every added, modified, or removed Lean 4 invariant, proof rule, and theorem expression.

### Live Canvas Visual Diff Overlay
Toggle **Overlay** in Source Control (or preview any Agent Proposal) to inspect diffs directly on the working Graph Canvas:
- Added nodes show an emerald outline + `+ ADDED` / `+ AGENT` badge.
- Modified nodes show an amber outline + `~ <fields>` badge.
- Removed nodes render as semi-transparent red dashed **Ghost Nodes** at their exact original coordinates.
- A slim non-obstructive `#canvasDiffBanner` offers 1-click `Accept`, `Reject`, `Visual Diff`, or `Close`.

---

## 4. Real Local Git Connection (`apps/studio/vite.config.ts` & `git-bridge.ts`)

LeanUI Studio connects seamlessly to Git in three progressive tiers:
1. **Local Git Dev Bridge (`npm run dev`)**: `leanGitBridgeVitePlugin` exposes `/api/git/status`, `/api/git/diff`, and `/api/git/commit` against the local repository — showing live Git branch, HEAD SHA, dirty repo file list, and 1-click **Git Commit** right inside `#panel-scm`.
2. **Local Folder Sync (`Sync Folder`)**: Uses the browser File System Access API (`folder-sync.ts`) to write `solution.leanui-sln.json`, `lakefile.lean`, `projects/**/*.leanui.json`, and `generated/**/*.{lean,html,tsx,cs,xaml,rs}` directly into any local Git working tree.
3. **Zero-Server Browser Revision DAG (GitHub Pages)**: Works 100% client-side with full branching, hunk staging, 3-way semantic merge, `.patch` export, and `.leanui-vcs.json` repository export/import.
