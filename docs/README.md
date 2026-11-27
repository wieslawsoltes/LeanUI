# LeanUI User Documentation

Welcome to the complete user manual for **LeanUI** — a Lean 4 specification-driven UI framework, formal theorem verifier (Client-Side WASM & Native Lake), multi-target code generator, and visual docking IDE for large-scale Views and ViewModels.

## Documentation Chapters

| Chapter | Guide | What You'll Learn |
| :--- | :--- | :--- |
| **01** | [Getting Started](./01-getting-started.md) | Installation, running Studio locally, all 13 built-in verified presets, workspace layout overview, and zero-server GitHub Pages deployment with Lean 4 WASM. |
| **02** | [Graph Editor & All 67 Node Kinds](./02-graph-editor-and-nodes.md) | Complete catalog of all 67 node kinds (Lean 4 proofs, FSM/Validator, Data Sources, ControlTemplate scope nodes, and 36 UI controls); Visual Logic & Tactic Proof Editor (`ƒ`); obstacle-avoiding wire routing; groups, sub-programs, templates & 5 auto-layouts. |
| **03** | [Formal Verification & Lean 4 Proofs](./03-formal-verification-and-proofs.md) | Static instant verification vs real Lean 4 kernel proving (WASM & Native), all 12 built-in Lean 4 theorems, user-authored Lean 4 `inductive`/`def`/`theorem`/`macro` proofs, `proof_rule` Hoare/View/Reachability theorems, WCAG AA contrast, and i18n completeness proofs. |
| **04** | [Multi-View, Stages, Prototype & Large-Scale Solutions](./04-multi-view-stages-and-prototype.md) | Working on multiple Views & ViewModels simultaneously (`⊞ Multi`), interactive connected prototyping (`▶ Proto`), architectural Stage Lanes (`⇄ Stages`), Solution/Project hierarchy for 1,000+ modules, `module_ref`, Portals, and Reroutes. |
| **05** | [Omnidirectional Debugger, Timeline & Live UI Inspector](./05-debugger-timeline-and-ui-inspector.md) | Full state history tracing, time-travel scrubbing & timeline forking (`⏱ Timeline`), node/code breakpoints, execution path step-through (`⌖ Debug`), Watch expressions, bidirectional Source Maps (`Nodes ⇄ Lean 4 ⇄ HTML ⇄ TSX ⇄ Proofs`), and Live UI element picking (`⌖ Inspect`). |
| **06** | [Docking IDE, Themes & Shortcuts](./06-docking-ide-and-themes.md) | State-of-the-art pointer docking across all 12 panels, 60fps drag ghost preview, geometric drop preview, 5-way dock compass, tab reordering, split panes, floating windows, minimizable minimap, industrial Light/Dark/System themes, and complete keyboard shortcut reference. |
| **07** | [Code Generation, CLI & MCP Server](./07-codegen-cli-and-mcp.md) | Exporting verified Lean 4, Standalone HTML, React TSX, and Lakefiles; `@leanui/cli` commands; Lean-native codegen; and full `@leanui/mcp-server` integration (STDIO & HTTP, all 20 tools, 4 resources, 4 URI templates, 3 prompts). |
| **08** | [Control Templates, Multi-Root Composition & Visual Verification](./08-control-templates-and-visual-verification.md) | Visual walkthrough of Control Template verification (`TPL001`–`TPL005` + Lean 4 `control_templates_valid`), 8 configurable root containers, composing all 36 main-scene controls inside templates, editable Built-In Verified Templates, and sample walkthroughs (`VerifiedTemplatesStudio`, `CustomLogicEngine`). |
| **09** | [Architecture, Graph & Agentic Engineering Guidelines](./09-architecture-and-agent-guidelines.md) | Recommended multi-project Solution layering, canonical folder layouts, ViewModel/FSM & View tree patterns, Lean 4 proof hygiene, all 54 MCP tools, and GenUI agent workflows. |

## Quick Navigation by Role

- **UI / Product Designers**: Start with [Getting Started](./01-getting-started.md) → [Control Templates & Visual Verification](./08-control-templates-and-visual-verification.md) → [Multi-View & Prototype](./04-multi-view-stages-and-prototype.md) → [Docking & Themes](./06-docking-ide-and-themes.md).
- **Frontend & Systems Engineers**: Start with [Graph Editor & Nodes](./02-graph-editor-and-nodes.md) → [Architecture & Agentic Guidelines](./09-architecture-and-agent-guidelines.md) → [Debugger & Timeline](./05-debugger-timeline-and-ui-inspector.md) → [CodeGen & CLI](./07-codegen-cli-and-mcp.md).
- **Formal Methods / Lean 4 Engineers**: Start with [Formal Verification & Proofs](./03-formal-verification-and-proofs.md) → [Architecture & Agentic Guidelines](./09-architecture-and-agent-guidelines.md) → [CodeGen, CLI & MCP](./07-codegen-cli-and-mcp.md).
- **AI Agent / Automation Builders**: Start with [Architecture & Agentic Guidelines](./09-architecture-and-agent-guidelines.md) and [MCP Server Integration](./07-codegen-cli-and-mcp.md#3-mcp-server-integration-leanuimcp-server).
