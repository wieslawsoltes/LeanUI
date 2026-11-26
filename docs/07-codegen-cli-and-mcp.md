# 07 · Code Generation, CLI & MCP Server

LeanUI compiles every verified graph specification to multiple deterministic targets and exposes the entire engine over both a **Command-Line Interface (`@leanui/cli`)** and a **Model Context Protocol Server (`@leanui/mcp-server`)**.

---

## 1. Multi-Target Code Generation (`@leanui/codegen`)

From Studio's **`Export ▾`** menu (or live code panels **`λ Lean 4`**, **`◇ HTML`**, **`⚛ React`**) you can copy or download:

| Target | Extension | Description |
| :--- | :--- | :--- |
| **Lean 4 Formal Spec** | `.lean` | Complete machine-checkable Lean 4 module (`ViewModel`, `initState`, `Action`, `update`, `Invariant`, `rootView`, WCAG `styleSheet`, i18n `resourceBundle`, built-in theorems, and user `proof_rule` theorems). |
| **Standalone HTML/JS** | `.html` | Zero-dependency, self-contained reactive HTML/CSS/JS application with `<script>` escaping and live state reducer. |
| **Connected Prototype HTML** | `.html` | Self-contained multi-screen interactive Prototype bundling all Solution modules, cross-screen routes, Back/Forward history, transitions, and Desktop/Tablet/Mobile viewports. |
| **React + TypeScript** | `.tsx` | Typed React functional component (`ViewModel` interface, `Action` discriminated union, pure reducer, and typed JSX). |
| **Trace Regression Tests** | `.test.mjs` / `.spec.ts` | Runnable Node.js or Playwright regression test suites synthesized directly from recorded Debugger traces (`generateTraceTestSuite`). |
| **Solution Lakefile** | `lakefile.lean` | Multi-project Lean 4 Lake manifest linking all projects & modules in the active `LeanUISolution`. |
| **Module / Solution Spec** | `.leanui.json` / `.leanui-sln.json` | Lossless JSON graph/solution serialization for version control and CI pipelines. |

---

## 2. CLI Reference (`@leanui/cli`)

```bash
# Verify all 13 built-in presets and regenerate Lean 4, HTML, and React TSX outputs
npm run generate:examples

# Run static check across all 13 presets with machine-readable JSON CI output
node packages/cli/dist/index.js --all --check --format json

# Compile a single preset (all 13 presets supported, including verified_templates & custom_logic)
node packages/cli/dist/index.js --preset custom_logic --lean-dir lean/Examples --html-dir examples --tsx-dir examples/react

# Compile & live-watch a custom exported Studio spec JSON
node packages/cli/dist/index.js --input ./MyApp.leanui.json --lean-dir ./out/lean --html-dir ./out/html --tsx-dir ./out/tsx --watch

# Scaffold a brand-new verified Solution from any of the 6 Solution Templates
node packages/cli/dist/index.js --new-solution mvvm_app --name AcmeSuite --out ./AcmeSuite.leanui-sln.json --format json

# Verify & batch-compile a multi-project Solution (.leanui-sln.json) + emit Connected Prototype HTML
node packages/cli/dist/index.js --solution ./Enterprise.leanui-sln.json --lean-dir ./out/lean --html-dir ./out/html --prototype ./out/prototype.html --format json

# Verify the built-in Enterprise Suite Solution & export a standalone multi-screen Prototype
node packages/cli/dist/index.js --default-solution --prototype ./out/enterprise-prototype.html --format json

# Run real native Lean 4 formal verification (`lake build` inside ./lean)
npm run verify:lean

# Build Lean project AND emit standalone HTML directly from the Lean 4 native compiler (lean/Main.lean)
npm run codegen:lean
```

---

## 3. MCP Server Integration (`@leanui/mcp-server`)

LeanUI ships a full **MCP (`2025-03-26`) server** enabling AI coding agents (Antigravity, Claude Desktop, Cursor, Windsurf, custom agents) to design, wire, lay out, verify, prove in real Lean 4, and export UI specifications programmatically.

### Transports

1. **STDIO Transport** (recommended for local AI agent clients):
   ```bash
   npm run mcp:stdio
   # Runs: node packages/mcp-server/dist/stdio.js --lean-project lean
   ```
2. **Standalone Streamable HTTP Transport** (`POST /mcp`, `GET /mcp/health`):
   ```bash
   npm run mcp:http
   # Runs on http://127.0.0.1:4178/mcp
   ```
3. **Live Studio Dev HTTP Endpoint**:
   - Running `npm run dev` automatically mounts the live `/mcp` endpoint inside Vite (`http://localhost:5173/mcp`) synced with the in-IDE **`🔌 MCP`** panel (`↑ Push Graph` / `↓ Pull Graph` / interactive Tool Runner / `Copy Config`).

### Client Configuration Example (STDIO)

```json
{
  "mcpServers": {
    "leanui": {
      "command": "node",
      "args": ["/absolute/path/to/LeanUI/packages/mcp-server/dist/stdio.js", "--lean-project", "/absolute/path/to/LeanUI/lean"]
    }
  }
}
```

### All 28 MCP Tools

| Category | Tool Name | Description |
| :--- | :--- | :--- |
| **Presets & Workspace** | `list_presets` | List all 13 verified LeanUI preset keys, titles, and node/edge counts. |
| | `load_preset` | Load any of the 13 built-in presets (`counter`, `cart`, `form`, `tasks`, `inventory`, `design_system`, `hacker_news`, `access_crm`, `firebase_board`, `lean_workbench`, `templated_kit`, `verified_templates`, `custom_logic`) into the active workspace. |
| | `get_workspace_graph` | Read the current workspace `SpecGraph` JSON. |
| | `set_workspace_graph` | Replace the workspace graph (used by Studio `↑ Push Graph` sync). |
| | `create_spec_graph` | Create a fresh empty `SpecGraph` with a given namespace title. |
| **Graph Construction** | `add_node` | Add any of the 67 typed node kinds with custom properties & coordinates. |
| | `update_node` | Patch properties of an existing node by ID. |
| | `delete_node` | Delete a node and its incident edges. |
| | `connect_ports` | Connect two typed ports with compatibility validation. |
| | `disconnect_edge` | Remove a wire by edge ID. |
| **ControlTemplates** | `inspect_control_template` | Inspect `control_template` nodes (rootContainer, props, parts, triggers, custom events, nested `templateSpecGraph` controls, and static diagnostics). |
| | `set_template_root_container` | Reconfigure a template's `rootContainer` (`border\|stack\|row\|grid\|scroll\|card\|panel\|button`), columns, gap, alignment, and custom events, returning instant verification. |
| **Runtime & FSM Simulation** | `run_runtime_trace` | Dispatch an ordered sequence of Action names (with optional initial state overrides) and verify every invariant at every step. |
| | `step_state_machine` | Advance a named `state_machine` (FSM) node across events, evaluating transition guards and terminal states. |
| **Data Sources & Queries** | `list_data_providers` | List all 9 supported Data Source providers (Online, Firebase Realtime, MS Access / SQL, Local Files) and their capabilities. |
| | `query_data_source` | Execute/inspect `datasource` & `data_query` nodes (including MS Access JOINs, WHERE filters, FK validation, and optional live HTTP fetch). |
| **Layout, Diff & Workflows** | `apply_layout` | Run one of the 5 automatic layout algorithms (`layered`, `hierarchical`, `grouped`, `tree`, `grid`). |
| | `trace_wiring` | Compute upstream & downstream causal wiring cone for specified node IDs. |
| | `diff_workspace_graph` | Compute structural & proof-level diffs (added/modified/removed nodes, wires, and invariant/theorem regressions) against any preset or base graph. |
| | `manage_solution_workflow` | List, add (with optional `guardExpr` & `transition`), or remove cross-module `WorkflowLink`s (`navigate\|event\|state_sync\|dependency`) on the active Solution, or export a Connected Prototype HTML. |
| | `analyze_solution_architecture` | Analyze macro View & ViewModel reachability, orphan/dead-end screens, shared ViewModel hubs, and `WF002` port contracts; compute `layered`/`swimlanes`/`clusters` layouts or Bird's-Eye clusters; or simulate live cross-module workflow hops. |
| | `scaffold_solution` | List all 26 Solution/Project/Item templates, create a new Solution from any template, add structured Projects or any of the 14 Item types, create nested folders, and serialize/load full `.leanui-sln.json` workspaces. |
| **Verification & Proofs** | `verify_graph` | Run the instant `@leanui/verifier` static & bounded invariant checker. |
| | `prove_lean` | Run the **real Lean 4 compiler** (`lake env lean`) to mechanically prove all generated theorems. |
| | `add_proof_rule` | Add a user-defined `proof_rule` (Hoare triple, View constraint, or Reachability theorem). |
| | `check_wcag_contrast` | Compute exact WCAG contrast ratio (`x10`) and AA/AAA pass status for any foreground/background hex pair. |
| | `verify_solution` | Run incremental multi-project Solution verification across all modules & contracts. |
| **Code Generation** | `generate_code` | Generate `lean`, `lean_standalone`, `html`, or `tsx` targets from the active workspace graph. |

### MCP Resources, URI Templates & Prompts

- **4 Static Resources**:
  - `leanui://presets` — LeanUI Verified Presets Catalog (all 13 presets)
  - `leanui://node-kinds` — All 67 Node Kinds & Typed Port Schemas
  - `leanui://workspace/active` — Active LeanUI Workspace Graph JSON
  - `leanui://workspace/lean` — Active Workspace Lean 4 Formal Spec
- **4 Resource URI Templates**:
  - `leanui://preset/{key}`
  - `leanui://preset/{key}/lean`
  - `leanui://preset/{key}/html`
  - `leanui://preset/{key}/tsx`
- **3 Guided Prompts**:
  - `design_verified_ui` (`appName`, `requirements`) — Step-by-step verified MVU UI construction workflow.
  - `prove_view_constraints` (`preset?`) — Audit & synthesize View/Style/Resource constraints and prove in Lean 4.
  - `refactor_large_graph` (`layoutMode?`) — Organize dense graphs using groups, portals, reroutes, and auto-layout.
