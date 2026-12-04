# Bidirectional Agentic IDE & Context Protocol Reference (Rule 11)

Most modern IDEs bolt an AI chat sidebar onto the edge of the screen with **zero structural integration**: the agent cannot see what the engineer selected, cannot preview its changes visually on the canvas, cannot be triggered from an error row or property field, and mutates files blindly without reversible review.

LeanUI Studio solves this from **bottom (`@leanui/core`) to top (Studio UI)** and **top (MCP / ACP / Agent Workbench) back to bottom (Canvas / Designer / VCS / Proofs)** — while strictly honoring **Rule 9 (Zero Visual Bloat)** and **Rule 10 (Industrial Matte Workstation Theme)**.

<!-- diagram: studio-agentic-inline-bar | LeanUI Studio Bidirectional Agentic IDE — Zero-Clutter Floating ⌘I Command Bar, Live Context Chips & Reviewable AgentChangeSets -->

---

## 1. Bidirectional Architecture (Bottom-to-Top & Top-to-Bottom)

| Direction | Flow | Core Primitive | Studio Surface |
|---|---|---|---|
| **Bottom-to-Top** | Workspace → Agent | `AgentContextEnvelope` (`buildAgentContextEnvelope`) | Live Context Strip (`#mcpLiveContextStrip`), `⌘I` Context Chips, Context Menus, Diagnostic `Fix` buttons, Inspector `Agent` button, SCM `Explain` & `Draft Commit` |
| **Top-to-Bottom** | Agent → Workspace | `AgentChangeSet` (`createAgentChangeSet`, `applyAgentChangeSet`, `rejectAgentChangeSet`) | Live Canvas Proposal Halo (`diff-agent-halo`), Canvas Diff Banner, 4-Tab Visual Diff Workbench, Per-Hunk Accept/Reject, Auto-Focus & Pan, Optional Verified VCS Checkpoint |

### Live `AgentContextEnvelope` (`packages/core/src/agent/index.ts`)
Every agent invocation — whether via `⌘I`, a context menu, a Console diagnostic `Fix` button, the Agent Workbench (`#panel-mcp`), or an external MCP client calling `leanui_agent_context_snapshot` — receives a compact, deterministic context payload:
- **Workspace Identity**: `solutionName`, `moduleId`, `moduleName`, `stageMode` (`graph`, `design`, `design_split`, `appflow`, etc.).
- **Selection Telemetry**: `selectedNodeIds`, `selectedNodes` (kind, category, expression/label summary), `selectedEdgeId`.
- **Verification Telemetry**: `diagnosticSummary` (`errorCount`, `warningCount`, top diagnostics with exact `[code]` and `nodeId`).
- **Revision Control Telemetry**: `vcsSummary` (`branch`, `headShortId`, `stagedCount`, `unstagedCount`, `isDirty`).
- **Active Diff Overlay Telemetry**: `diffOverlay` (`active`, active `surfaces`: `'graph' | 'design' | 'preview' | 'code'`, and `codeDiffMode`: `'off' | 'inline' | 'split'`).
- **Graph & Proof Telemetry**: `graphStats` (`nodeCount`, `edgeCount`, `proofNodeCount`).

---

## 2. Zero-Clutter Contextual Entry Points (Rule 9 Compliant)

Agentic features NEVER occupy permanent canvas real estate:

1. **Floating Inline Contextual Agent Bar (`⌘I` / `Ctrl+I`)** (`apps/studio/src/ui/agent-bridge.ts`):
   - Opens only on demand (or from the compact `24px` Topbar `⌘I` button, which shows a restrained steel-blue counter pill *only* when an `AgentChangeSet` awaits review).
   - Displays toggleable **Context Chips** (`[Selected Node]`, `[N err]`, `[branch (dirty)]`) so the user controls exactly what context is sent.
   - Instant deterministic slash commands work 100% locally (even offline / on GitHub Pages):
     - `/fix` — Repairs dangling wires, blank labels/expressions, and heuristic defects as a reviewable ChangeSet.
     - `/prove` — Synthesizes a Lean 4 safety `invariant` wired to the selected `state` / `computed` node.
     - `/design` — Runs 10-rule 8pt grid & WCAG AA auto-fix as a reviewable ChangeSet.
     - `/layout` — Computes a clean layered DAG layout proposal.
     - `/add <kind> "<Label>"` — Inserts & auto-wires a node near the active selection.
     - `/explain` — Summarizes selected node signatures, expressions, and incoming/outgoing wiring.
     - `/review` — Reviews uncommitted Revision Control hunks, proof regressions, and suggests a conventional commit message.
     - `/commit [msg]` — Drafts or commits a verified snapshot directly to the active branch.
   - One-click **Workbench** handoff transfers the structured `formatAgentContextForPrompt(ctx)` + prompt straight into `#panel-mcp` for multi-turn external LLM / ACP / MCP sessions.
2. **Graph Canvas Context Menu**: `Ask Agent about Selection… (⌘I)` and `Visual Diff vs HEAD`.
3. **Vector Design Layer Context Menu**: `Ask Agent about Layer… (⌘I)` and `Auto-Fix Design Heuristics with Agent`.
4. **Solution Explorer Module Context Menu**: `Ask Agent about '<Module>'…` and `Visual Diff vs HEAD`.
5. **Verification Console Diagnostics**: Inline `Fix` button on every error/warning row passes the exact `[code]`, message, and `nodeId` straight to `/fix`.
6. **Node Inspector Header**: Compact `Agent` trigger next to `Delete` scopes `⌘I` directly to the active node.
7. **Source Control Panel (`#panel-scm`)**: `Agent Draft Commit` button, `Review Changes with Agent`, per-hunk `Explain`, and Pending Agent Proposals review queue.
8. **Agent Workbench (`#panel-mcp`)**: Permanent slim `#mcpLiveContextStrip` showing live module, selection, diagnostic count, VCS branch, and one-click `Review N Proposals`.

---

## 3. Non-Destructive Reversible `AgentChangeSet` Workflow

Agents NEVER silently overwrite verified specifications:
1. Proposal creation (`createAgentChangeSet` or MCP `leanui_agent_propose_changeset`) computes `diffSpecGraphs(base, proposed)`, semantic `VcsChangeHunk[]`, and `affectedNodeIds`.
2. Studio automatically paints non-obstructive **Agent Proposal Halos** on affected canvas nodes and opens the slim `#canvasDiffBanner` (`Accept · Reject · Visual Diff`).
3. Engineers can:
   - **Accept All** (or **Accept & Checkpoint**, which automatically records a proof-annotated commit in Revision Control with `author.kind = 'agent'` and `agentProposalId`!).
   - **Cherry-Pick Per Hunk** inside the 4-Tab Visual Diff Workbench (`Nodes & Props` tab).
   - **Reject** cleanly with zero graph mutation.

---

## 4. MCP Server Parity (`packages/mcp-server/src/vcs-agent-tools.ts`)

External coding agents (Claude, Gemini, Cursor, Windsurf, CLI) share the exact same protocol through **8 dedicated MCP tools** (bringing total MCP coverage to **67 tools**):
- `leanui_agent_context_snapshot`
- `leanui_agent_propose_changeset`
- `leanui_agent_apply_changeset`
- `leanui_vcs_status`
- `leanui_vcs_diff`
- `leanui_vcs_commit`
- `leanui_vcs_branch`
- `leanui_vcs_log`

---

## 5. Mandatory Rule 11 Contract for All Contributors

Every new, updated, or modified LeanUI feature MUST comply with **Mandatory Rule 11** in [`CONTRIBUTING.md`](../CONTRIBUTING.md) and [`contributing-mandatory-rules.md`](./contributing-mandatory-rules.md):
1. Emit structured state into `AgentContextEnvelope` (Bottom-to-Top).
2. Support non-destructive `AgentChangeSet` preview, per-hunk apply/reject, and top-down canvas focus highlights.
3. Expose quiet, Rule 9-compliant contextual Agent triggers in relevant menus/headers/diagnostics without adding permanent toolbar bloat.
4. Provide semantic diffing & Revision Control (`VcsRepositoryState`) coverage plus MCP tool parity.
