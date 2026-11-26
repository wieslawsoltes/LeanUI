# 07 · Code Generation, CLI, Full-IDE MCP (41 Tools), Agent Harness & ACP v1

LeanUI compiles every verified graph & multi-project Solution specification to deterministic targets and exposes the **entire IDE** over:
1. **Command-Line Interface (`@leanui/cli`)**
2. **Full-IDE Model Context Protocol Server (`@leanui/mcp-server`)** — **41 MCP tools**, 6 resources, 4 URI templates, 4 prompts
3. **Agentic Coding Harness & Official ACP v1 Protocol (`@leanui/agent-harness`)** — Token/API-key LLMs (**Gemini**, **OpenAI / Codex**, **Claude**), Subscription Coding CLIs (**Claude Code**, **Codex CLI**, **Gemini CLI**), and **Local (STDIO) & Remote (HTTP + Bearer) ACP v1** server & client!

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

## 3. Full-IDE MCP Server (`@leanui/mcp-server` — 41 Tools)

LeanUI ships a full **MCP (`2025-03-26`) server** with **full IDE parity** enabling external and embedded AI coding agents to create, structure, edit, batch-wire, style, template, debug, formally prove in real Lean 4, and build every part of a multi-project Solution.

### Transports

1. **STDIO Transport** (recommended for local AI agent clients):
   ```bash
   npm run mcp:stdio
   # Runs: node packages/mcp-server/dist/stdio.js --lean-project lean
   ```
2. **Standalone Streamable HTTP Transport** (`POST /mcp`, `GET /mcp/info`, `GET /mcp/health`):
   ```bash
   npm run mcp:http
   # Runs on http://127.0.0.1:4178/mcp
   ```
3. **Live Shared Studio Dev Endpoint**:
   - Running `npm run dev` mounts ONE shared `LeanUIMcpServer` instance across `/mcp`, `/acp`, and `/agent` (`http://localhost:5173/mcp`), synced live with Studio's **`🤖 Agent & MCP`** panel (`↑ Push Sln` / `↓ Pull Sln` / Auto-Sync).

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

### All 41 MCP Tools

| Category | Tool Name | Description |
| :--- | :--- | :--- |
| **Solution Management & Build** | `get_solution_overview` | Return full active `LeanUISolution` tree (projects, nested folders, modules, node/edge counts, verification errors, workflows, and architecture metrics). |
| | `get_active_solution` | Export the complete active `LeanUISolution` JSON and `activeModuleId` for full Studio synchronization. |
| | `set_active_solution` | Replace the active `LeanUISolution` on the live server (used by Studio `↑ Push Sln` and Agent Auto-Sync). |
| | `select_module` | Switch the active working graph to any module inside the active Solution by module ID or name. |
| | `scaffold_solution` | List all 26 Solution/Project/Item templates, create a new Solution from any template, add structured Projects or any of the 14 Item types, create nested folders, and serialize/load full `.leanui-sln.json` workspaces. |
| | `manage_solution_items` | Full Solution CRUD: `rename_solution`, `rename_project`, `delete_project`, `rename_folder`, `delete_folder`, `rename_module`, `duplicate_module`, `move_module`, `delete_module`, and `set_entry_module`. |
| | `build_solution_targets` | Build and verify an entire Solution, a single Project, or a single Module to `lean`, `html`, `tsx`, `prototype`, and `lakefile` targets. |
| **Presets & Active Graph** | `list_presets` | List all 13 verified LeanUI preset keys, titles, and node/edge counts. |
| | `load_preset` | Load any of the 13 built-in presets into the active workspace. |
| | `get_workspace_graph` | Read the current workspace `SpecGraph` JSON. |
| | `set_workspace_graph` | Replace the workspace graph (used by Studio `↑ Push Graph` sync). |
| | `create_spec_graph` | Create a fresh empty `SpecGraph` with a given namespace title. |
| | `list_ide_capabilities` | Inspect full IDE capabilities (41 MCP tools, 67 node kinds, 13 presets, 26 solution/project/item templates). |
| **Graph Construction & Refactoring** | `add_node` | Add any of the 67 typed node kinds with custom properties & coordinates. |
| | `update_node` | Patch properties of an existing node by ID. |
| | `delete_node` | Delete a node and its incident edges. |
| | `connect_ports` | Connect two typed ports with compatibility validation. |
| | `disconnect_edge` | Remove a wire by edge ID. |
| | `edit_graph_batch` | Atomic multi-node graph authoring: add multiple nodes with `tempId` aliases, patch/delete nodes, wire ports using `tempId`s, and run auto-layout in one verified call. |
| | `manage_subprogram_or_group` | High-level IDE canvas ops: `group`, `extract_subprogram`, `list_templates`, `insert_template`, `align`, `distribute`, `splice_reroute`, and `split_portals`. |
| **Design System & ControlTemplates** | `manage_design_system` | Create/update WCAG-verified `style` tokens (`upsert_style`), multi-locale i18n/token `resource` bundles (`upsert_resource`), or `audit` contrast/i18n diagnostics. |
| | `manage_control_template` | Create or edit first-class `control_template` nodes (`create`, `update`, `add_prop`, `add_part`, `add_trigger`) with instant `TPL001`–`TPL005` verification. |
| | `inspect_control_template` | Inspect `control_template` nodes (rootContainer, props, parts, triggers, custom events, nested `templateSpecGraph` controls, and static diagnostics). |
| | `set_template_root_container` | Reconfigure a template's `rootContainer` (`border\|stack\|row\|grid\|scroll\|card\|panel\|button`), columns, gap, alignment, and custom events. |
| **Runtime, Debugger & FSM** | `run_debugger_session` | Full interactive debugger session: dispatch actions, evaluate Watch expressions, test conditional breakpoints, check `breakOnViolation`, and export Node or Playwright regression tests (`generateTraceTestSuite`). |
| | `run_runtime_trace` | Dispatch an ordered sequence of Action names (with optional initial state overrides) and verify every invariant at every step. |
| | `step_state_machine` | Advance a named `state_machine` (FSM) node across events, evaluating transition guards and terminal states. |
| **Data Sources & Queries** | `list_data_providers` | List all 9 supported Data Source providers (Online, Firebase Realtime, MS Access / SQL, Local Files) and their capabilities. |
| | `query_data_source` | Execute/inspect `datasource` & `data_query` nodes (including MS Access JOINs, WHERE filters, FK validation, and optional live HTTP fetch). |
| **Layout, Diff & App Flow Architecture** | `apply_layout` | Run one of the 5 automatic layout algorithms (`layered`, `hierarchical`, `grouped`, `tree`, `grid`). |
| | `trace_wiring` | Compute upstream & downstream causal wiring cone for specified node IDs. |
| | `diff_workspace_graph` | Compute structural & proof-level diffs (added/modified/removed nodes, wires, and invariant/theorem regressions). |
| | `manage_solution_workflow` | List, add (with optional `guardExpr` & `transition`), or remove cross-module `WorkflowLink`s (`navigate\|event\|state_sync\|dependency`) on the active Solution, or export a Connected Prototype HTML. |
| | `analyze_solution_architecture` | Analyze macro View & ViewModel reachability, orphan/dead-end screens, shared ViewModel hubs, and `WF002` port contracts; compute `layered`/`swimlanes`/`clusters` layouts or Bird's-Eye clusters; or simulate live cross-module workflow hops. |
| **Verification & Formal Lean 4 Proofs** | `verify_graph` | Run the instant `@leanui/verifier` static & bounded invariant checker. |
| | `verify_solution` | Run incremental multi-project Solution verification across all modules & contracts. |
| | `prove_lean` | Run the **real Lean 4 compiler** (`lake env lean`) to mechanically prove all generated theorems. |
| | `add_proof_rule` | Add a user-defined `proof_rule` (Hoare triple, View constraint, or Reachability theorem). |
| | `manage_lean_proof_nodes` | Author full Lean 4 proof language nodes (`lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`) with custom imports & optional real Lean 4 check. |
| | `check_wcag_contrast` | Compute exact WCAG contrast ratio (`x10`) and AA/AAA pass status for any foreground/background hex pair. |
| **Code Generation** | `generate_code` | Generate `lean`, `lean_standalone`, `html`, or `tsx` targets from the active workspace graph. |

### MCP Resources (6), URI Templates (4) & Prompts (4)

- **6 Static Resources**:
  - `leanui://presets` — LeanUI Verified Presets Catalog (all 13 presets)
  - `leanui://node-kinds` — All 67 Node Kinds & Typed Port Schemas
  - `leanui://workspace/active` — Active LeanUI Workspace Graph JSON
  - `leanui://workspace/lean` — Active Workspace Lean 4 Formal Spec
  - `leanui://solution/active` — Complete Active `LeanUISolution` JSON
  - `leanui://solution/architecture` — Live Macro App Flow Architecture & Reachability Analysis
- **4 Resource URI Templates**:
  - `leanui://preset/{key}`, `leanui://preset/{key}/lean`, `leanui://preset/{key}/html`, `leanui://preset/{key}/tsx`
- **4 Guided Prompts**:
  - `design_verified_ui`, `prove_view_constraints`, `refactor_large_graph`, `build_full_solution_app`

---

## 4. Agentic Coding Harness & ACP v1 Protocol (`@leanui/agent-harness`)

`@leanui/agent-harness` delivers a state-of-the-art coding agent harness and full **Agent Client Protocol (ACP v1)** server & client support across **all 9 provider modes**:

### Supported Coding Agent Providers

| Category | Provider ID | Auth / Transport | Description |
| :--- | :--- | :--- | :--- |
| **Built-In (Offline)** | `leanui_builtin` | Zero-key local | Deterministic offline LeanUI Architect driving all 41 MCP tools with automatic verification. |
| **Token / API Key** | `gemini` | `GEMINI_API_KEY` (or UI input) | Native Gemini `:generateContent` multi-turn `functionCall` / `functionResponse` loop over all 41 MCP tools. |
| | `openai_codex` | `OPENAI_API_KEY` (or UI input) | OpenAI / Codex `/chat/completions` multi-turn `tool_calls` loop over all 41 MCP tools (supports custom OpenAI-compatible `baseUrl`). |
| | `claude` | `ANTHROPIC_API_KEY` (or UI input) | Anthropic `/v1/messages` multi-turn `tool_use` / `tool_result` loop over all 41 MCP tools. |
| **Subscription Local CLI** | `claude_code_sub` | Local `claude` OAuth login | Spawns your local signed-in Claude Code CLI with LeanUI's 41-tool MCP server automatically attached. |
| | `codex_sub` | Local `codex` OAuth login | Spawns your local signed-in OpenAI Codex CLI with LeanUI's 41-tool MCP server automatically attached. |
| | `gemini_cli_sub` | Local `gemini` OAuth login | Spawns your local signed-in Gemini CLI with LeanUI's 41-tool MCP server automatically attached. |
| **ACP v1 (Local & Remote)** | `acp_local` | STDIO Subprocess (`AcpStdioClient`) | Speaks strict line-delimited JSON-RPC 2.0 ACP v1 over stdin/stdout to any local ACP coding agent (`leanui`, `gemini`, `opencode acp`, `goose acp`, `claude-code-acp`). |
| | `acp_remote` | HTTP + Bearer (`AcpRemoteHttpClient`) | Connects over ACP v1 JSON-RPC HTTP with optional `Authorization: Bearer <token>` to any remote ACP coding agent harness. |

### Harness Architecture, Reasoning & Safety Controls

- **Plan → Tool Loop → Auto-Verify → Optional Real Lean 4 Prove**: Streams live SSE events (`run_started`, `plan`, `thought`, `tool_call`, `tool_result`, `permission_request`, `message_delta`, `workspace_synced`, `completed`) to Studio's **`🤖 Agent & MCP`** panel.
- **Live Model Discovery Across All Modes (`POST /agent/models`)**:
  - Dynamically fetches the current model list from **Gemini** (`/v1beta/models`), **OpenAI / Codex / Ollama / OpenRouter** (`/v1/models`), **Anthropic Claude** (`/v1/models`), **Subscription CLIs** (`claude`, `codex`, `gemini` version & model detection), and **Live ACP v1** (`initialize` + `session/new` over Local STDIO or Remote HTTP) with graceful catalog fallback and live source badges (`● Live API`, `● Live ACP`, `● CLI`).
  - Studio's bottom composer features zero-clunk **inline pickers** (top-layer searchable Model & Provider popover + inline Mode, Reasoning & Approval selectors) and persists preferences in `localStorage`.
- **Full Model Catalog & Reasoning Effort (`off` | `minimal` | `low` | `medium` | `high` | `max`)**:
  - Dynamically selects any model across Gemini (`gemini-2.5-pro`, `gemini-2.5-flash`, `gemini-3-pro-preview`), OpenAI/Codex (`gpt-5-codex`, `gpt-5`, `o3`, `o4-mini`, `gpt-4.1`), Claude (`claude-opus-4-1`, `claude-sonnet-4-5`, `claude-3-7-sonnet-latest`), Subscription CLIs, Built-In, and ACP `session/set_model`.
  - Wires reasoning effort directly to each provider: Gemini `thinkingConfig.thinkingBudget`, OpenAI/Codex `reasoning_effort`, Claude Extended `thinking.budget_tokens`, Codex CLI `model_reasoning_effort`, and ACP `session/set_config_option("reasoning_effort", ...)`.
- **All 7 Agent Modes (`session/set_mode`)**: `full` (**Full Autonomous**), `builder`, `architect`, `plan` (**Plan Only**), `verifier`, `debug`, and `read_only`.
- **All 6 Approval Policies (`approval_policy`)**: `full_auto` (Unrestricted), `auto` (Safe Edits), `ask_destructive` (Confirm Deletes/Overwrites), `ask` (Confirm Every Write with **Allow Once** / **Allow Session** / **Deny**), `plan_only`, and `read_only`.
- **Live ACP v1 Session Configurator**: `session/new` returns full `modes`, `models`, and `configOptions`; `session/set_config_option` live-updates `model`, `mode`, `reasoning_effort`, `approval_policy`, `auto_prove_lean`, and `max_turns` over Local STDIO and Remote HTTP.
- **Live Auto-Sync**: Automatically pushes Studio's active Solution before a run and pulls mutated Solutions straight back into Studio's Solution Explorer & Canvas.

### Running LeanUI as an ACP v1 Agent Server (Local STDIO or Remote HTTP)

```bash
# 1. Local ACP v1 STDIO Server (for Zed, JetBrains, or any ACP v1 client)
npm run acp:stdio
# Runs: node packages/agent-harness/dist/acp-stdio.js --lean-project lean

# 2. Standalone Remote ACP v1 + Agent Harness HTTP Server (:4179)
#    Optional: export LEANUI_ACP_TOKEN=your-secret-bearer-token
npm run acp:http
# Exposes: POST /acp, GET /acp/info, GET /agent/info, POST /agent/run (SSE), POST /agent/permission, POST /agent/cancel, POST /agent/acp-handshake
```

#### Zed / JetBrains ACP STDIO Client Config

```json
{
  "agent_servers": {
    "leanui": {
      "command": "node",
      "args": ["/absolute/path/to/LeanUI/packages/agent-harness/dist/acp-stdio.js", "--lean-project", "/absolute/path/to/LeanUI/lean"],
      "protocol": "acp/v1"
    }
  }
}
```
