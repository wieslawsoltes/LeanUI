# 07 · Code Generation, CLI & MCP Server

LeanUI compiles every verified graph specification to multiple deterministic targets and exposes the entire engine over both a **Command-Line Interface (`@leanui/cli`)** and a **Model Context Protocol Server (`@leanui/mcp-server`)**.

---

## 1. Multi-Target Code Generation (`@leanui/codegen`)

From Studio's **`Export ▾`** menu (or live code panels **`λ Lean 4`**, **`◇ HTML`**, **`⚛ React`**) you can copy or download:

| Target | Extension | Description |
| :--- | :--- | :--- |
| **Lean 4 Formal Spec** | `.lean` | Complete machine-checkable Lean 4 module (`ViewModel`, `initState`, `Action`, `update`, `Invariant`, `rootView`, WCAG `styleSheet`, i18n `resourceBundle`, built-in theorems, and user `proof_rule` theorems). |
| **Standalone HTML/JS** | `.html` | Zero-dependency, self-contained reactive HTML/CSS/JS application with `<script>` escaping and live state reducer. |
| **React + TypeScript** | `.tsx` | Typed React functional component (`ViewModel` interface, `Action` discriminated union, pure reducer, and typed JSX). |
| **Solution Lakefile** | `lakefile.lean` | Multi-project Lean 4 Lake manifest linking all projects & modules in the active `LeanUISolution`. |
| **Module / Solution Spec** | `.leanui.json` / `.leanui-sln.json` | Lossless JSON graph/solution serialization for version control and CI pipelines. |

---

## 2. CLI Reference (`@leanui/cli`)

```bash
# Verify all built-in presets and regenerate Lean 4, HTML, and React TSX outputs
npm run generate:examples

# Run static check only across all presets (CI gate)
node packages/cli/dist/index.js --all --check

# Compile a single preset
node packages/cli/dist/index.js --preset cart --lean-dir lean/Examples --html-dir examples --tsx-dir examples/react

# Compile a custom exported Studio spec JSON
node packages/cli/dist/index.js --input ./MyApp.leanui.json --lean-dir ./out/lean --html-dir ./out/html --tsx-dir ./out/tsx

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

### All 20 MCP Tools

| Category | Tool Name | Description |
| :--- | :--- | :--- |
| **Presets & Workspace** | `list_presets` | List all 9 verified LeanUI preset keys, titles, and node/edge counts. |
| | `load_preset` | Load a built-in preset (`counter`, `cart`, `form`, `tasks`, `inventory`, `design_system`, `hacker_news`, `access_crm`, `firebase_board`) into the active MCP workspace graph. |
| | `get_workspace_graph` | Read the current workspace `SpecGraph` JSON. |
| | `set_workspace_graph` | Replace the workspace graph (used by Studio `↑ Push Graph` sync). |
| | `create_spec_graph` | Create a fresh empty `SpecGraph` with a given namespace title. |
| **Graph Construction** | `add_node` | Add any of the 41 typed node kinds with custom properties & coordinates. |
| | `update_node` | Patch properties of an existing node by ID. |
| | `delete_node` | Delete a node and its incident edges. |
| | `connect_ports` | Connect two typed ports with compatibility validation. |
| | `disconnect_edge` | Remove a wire by edge ID. |
| **Data Sources & Queries** | `list_data_providers` | List all 9 supported Data Source providers (Online, Firebase Realtime, MS Access / SQL, Local Files) and their capabilities. |
| | `query_data_source` | Execute/inspect `datasource` & `data_query` nodes (including MS Access JOINs, WHERE filters, FK validation, and optional live HTTP fetch). |
| **Layout & Wiring** | `apply_layout` | Run one of the 5 automatic layout algorithms (`layered`, `hierarchical`, `grouped`, `tree`, `grid`). |
| | `trace_wiring` | Compute upstream & downstream causal wiring cone for specified node IDs. |
| **Verification & Proofs** | `verify_graph` | Run the instant `@leanui/verifier` static & bounded invariant checker. |
| | `prove_lean` | Run the **real Lean 4 compiler** (`lake env lean`) to mechanically prove all generated theorems. |
| | `add_proof_rule` | Add a user-defined `proof_rule` (Hoare triple, View constraint, or Reachability theorem). |
| | `check_wcag_contrast` | Compute exact WCAG contrast ratio (`x10`) and AA/AAA pass status for any foreground/background hex pair. |
| | `verify_solution` | Run incremental multi-project Solution verification across all modules & contracts. |
| **Code Generation** | `generate_code` | Generate `lean`, `lean_standalone`, `html`, or `tsx` targets from the active workspace graph. |

### MCP Resources, URI Templates & Prompts

- **4 Static Resources**:
  - `leanui://presets` — LeanUI Verified Presets Catalog
  - `leanui://catalog/nodes` — All 39 Node Kinds & Typed Port Schemas
  - `leanui://workspace/graph` — Active LeanUI Workspace Graph JSON
  - `leanui://workspace/lean` — Active Workspace Lean 4 Formal Spec
- **4 Resource URI Templates**:
  - `leanui://presets/{preset}/graph`
  - `leanui://presets/{preset}/lean`
  - `leanui://presets/{preset}/html`
  - `leanui://presets/{preset}/tsx`
- **3 Guided Prompts**:
  - `design_verified_ui` (`appName`, `requirements`) — Step-by-step verified MVU UI construction workflow.
  - `prove_view_constraints` (`preset?`) — Audit & synthesize View/Style/Resource constraints and prove in Lean 4.
  - `refactor_large_graph` (`layoutMode?`) — Organize dense graphs using groups, portals, reroutes, and auto-layout.
