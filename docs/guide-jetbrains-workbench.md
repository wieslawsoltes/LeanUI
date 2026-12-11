# JetBrains Pro IDE Workbench (IntelliJ IDEA · Rider · WebStorm · RustRover)

LeanUI Studio brings the most beloved engineering workflows from **JetBrains IDEs (IntelliJ IDEA, Rider, WebStorm, CLion, RustRover)** natively into LeanUI's formally verified **`SpecGraph`**, **Lean 4 proof kernel**, **`.lui` graph language**, and **101-tool MCP server**.

---

## 1. JetBrains Capability Matrix

| JetBrains IDE Capability | LeanUI Studio Implementation | Shortcut / Location |
| :--- | :--- | :--- |
| **Double-Shift ("Search Everywhere")** | Tap **`Shift` twice** anywhere outside inputs to launch the Unified Fuzzy Omnibox spanning Symbols (`@`), Modules (`m:`), Snippets (`n:`), and all 124 Rule-12 Tutorials (`?`) | **`Shift, Shift`** (or `⇧⌘O` / `Ctrl+T`) |
| **Structural Search & Replace (SSR)** | 5 curated AST/Graph structural patterns (**Unguarded States**, **Unguarded Actions**, **Unlabeled Buttons**, **Unsafe Division**, **Unused Computed**) + Custom Structural Filter + 1-click **⚡ Batch Replace All** | Left Dock **`⑂ Symbols` → `⚡ JetBrains` → `🔎 SSR`** |
| **Refactor This (`⌃T`) & Safe Delete (`Alt+Delete`)** | Cross-solution **Safe Delete Usages Audit** (wires, expressions & bindings), **Inline Computed/Predicate (`Ctrl+Alt+N`)**, **Introduce Typed State Variable (`Ctrl+Alt+V`)**, **Safe Rename (`F2`)**, and **Extract Sub-Program (`Ctrl+Alt+M`)** | **`Alt+Delete`** / **`Ctrl+Alt+T`** · **`⚡ JetBrains` → `🛠 Refactor`** |
| **Parameterized Live Templates (`$VAR$` / Postfix)** | 5 interactive `$PARAM$` templates (`state.inv`, `act.btn`, `state.slider`, `thm.omega`, `fsm.guard`) with real-time `.lui` preview and zero-error canvas expansion | **`⚡ JetBrains` → `⚡ Templates`** |
| **Local History Time Machine (`VCS → Local History`)** | Automatic persisted revision timeline (up to 30 snapshots) with structural delta summaries (`+3n 2w`), **Put Label** milestones, and 1-click **↺ Restore** | **`⚡ JetBrains` → `⏱ History`** |
| **Built-in `.http` Client & Batch Code Cleanup** | Standard JetBrains `.http` multi-request editor (`###`, `{{baseUrl}}`, headers, JSON), offline-verified assertions, **1-click Generate Typed `DataSourceNode`**, and **🧹 Run Code Cleanup** (auto-fix all safe inspections) | Bottom Dock **`📊 Instruments` → `🌐 HTTP & Cleanup`** or **`Alt+Shift+H`** |

---

## 2. Structural Search & Replace (SSR) & Double-Shift Search Everywhere

Search across every module by **graph structure**—not just plain text—to pinpoint unguarded states, raw division operators, or buttons missing WCAG ARIA labels, then click **`⚡ Batch Replace All`** to fix every match atomically.

<!-- screen: jb-structural-search | JetBrains Structural Search & Replace (SSR) — AST/Graph Pattern Matching & Atomic Batch Replace -->

---

## 3. Refactor This (`Ctrl+Alt+T`), Safe Delete (`Alt+Delete`), Inline & Introduce Variable

Run a full cross-solution **Safe Delete Usages Audit** before deleting any node, inline redundant Computed/Predicate nodes cleanly with precedence preservation, or extract hardcoded literals into typed wired `State` nodes with **Introduce Variable**.

<!-- screen: jb-refactor-safe-delete | JetBrains Refactor This & Safe Delete Audit — Cross-Solution Usages, Inline Computed & Introduce State Variable -->

---

## 4. Parameterized Live Templates (`$VAR$`) & Local History Time Machine

Customize `$varName$`, `$maxVal$`, and `$thmName$` parameters with a live `.lui` preview before expanding verified multi-node subgraphs onto the canvas—while **Local History** automatically captures every refactor, template expansion, and named milestone label for instant 1-click recovery.

<!-- screen: jb-local-history-templates | JetBrains Parameterized Live Templates ($VAR$/$MAX$) & Automatic Local History Time Machine -->

---

## 5. Built-in `.http` Client, Schema Inference & Batch Code Cleanup

Author and run standard JetBrains `.http` scratch files (`###`, `{{baseUrl}}`, `GET`/`POST`/JSON), inspect response assertions & inferred Lean 4 column types, click **`+ Generate DataSource Node`** to drop a live typed `DataSourceNode` straight onto your canvas, and run **`🧹 Run Code Cleanup`** to maximize your Static Quality Score in one click.

<!-- screen: jb-http-client | JetBrains .http Scratch Client, Response Assertions, 1-Click Typed DataSource Generator & Batch Code Cleanup -->

---

## 6. Rule 11 Agentic IDE & MCP Tool Parity (4 JetBrains Tools · 101 Total)

Every JetBrains capability is exposed to both the Studio Agent and external MCP/ACP clients via `@leanui/mcp-server`:

- `leanui_jb_structural_search_replace` — List SSR templates, run structural AST/graph queries across the Solution, or apply atomic batch replacements.
- `leanui_jb_refactor_and_safe_delete` — Run Safe Delete usage audits, delete cleanly, Inline Computed/Predicate nodes, Introduce State Variables, or execute Batch Code Cleanup.
- `leanui_jb_local_history_and_live_templates` — List/preview/expand parameterized Live Templates (`$VAR$`/`$MAX$`) and record labeled Local History checkpoints.
- `leanui_jb_http_client_and_schema` — Parse `.http` scratch files, execute requests with assertions, infer typed schemas, and generate a typed `DataSourceNode` directly onto the active graph.
