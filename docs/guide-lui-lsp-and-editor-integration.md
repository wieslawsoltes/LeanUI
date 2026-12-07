# LeanUI Language LSP 3.17 Server & Universal Code Editor Integration

> **One isomorphic LSP 3.17 Language Server powering LeanUI Studio's built-in bidirectional code editor AND every external editor** — VS Code, Cursor, Neovim, Helix, Zed, Emacs, and Sublime Text.

> [!TIP]
> For the full protocol specification (including `workspace/executeCommand` commands, JSON-RPC payloads for `leanui/verifyFullPipeline`, Emacs/Sublime configs, and programmatic `LeanUILspServer` embedding), see **[Chapter 7 · LSP 3.17 Server & External Editors](./lui/07-lsp-protocol-and-external-editors.md)** and the **[10-Chapter `.lui` Language Handbook](./lui/00-overview-and-quickstart.md)**.

---

## 1. Studio Built-In Bidirectional `λ .lui` Editor

Click **`λ .lui`** in LeanUI Studio's center-stage toolbar to open the live side-by-side **Visual Node Graph ⇄ `.lui` Language Editor** split alongside the live **UI Preview**:

- **Live 3-Way Bidirectional Sync**:
  - Typing valid `.lui` immediately updates the Visual Node Graph Canvas, Inspector, Static Verifier, and Live Rendered UI.
  - Dragging, adding, wiring, or editing any node on the Canvas or Inspector immediately updates the `.lui` source buffer.
  - Moving the cursor onto a node or wire in `.lui` selects it on the visual canvas; clicking a node on the visual canvas scrolls and highlights its `.lui` declaration!
- **Built-In LSP 3.17 Intelligence**:
  - **Semantic Token Highlighting** + toggleable **Inlay Hints** (`T0 · rank:1`, `✓ Nat → Text`)
  - **Context-Aware Autocomplete** (`Ctrl+Space` or auto-triggered on `.`, `view `, `atomic `, `wire `, `-> `) covering all **246 NodeKinds**, node properties, declared node IDs, and **type-filtered compatible ports**
  - **Document Symbols Outline Sidebar** for instant navigation across large graphs
  - **Live Diagnostics + 1-Click Quick-Fix Code Actions**, **Hover Cards**, **Go-to-Definition (`F12`)**, **Atomic Rename (`F2`)**, and **Canonical Formatting (`Shift+Alt+F`)**
  - **One-Click `λ Prove All (Lean 4)`** verifying BOTH the `.lui` Compiler/Round-Trip/LSP theorems AND the SpecGraph Lean 4 module in the real Lean 4 kernel!

---

## 2. Full LSP 3.17 Capabilities Matrix (`@leanui/lsp-server`)

The standalone `@leanui/lsp-server` package (`packages/lsp-server/`) speaks standard **JSON-RPC 2.0 `Content-Length`-framed STDIO**:

| LSP 3.17 Method | Capabilities Provided |
| :--- | :--- |
| `textDocument/publishDiagnostics` | Real-time `.lui` lexer/parser/port-type diagnostics (`LUI001`–`LUI012`) merged with `@leanui/verifier` static invariant diagnostics |
| `textDocument/semanticTokens/full` | Delta-encoded semantic tokens (`keyword`, `type`, `variable`, `property`, `function`, `operator`, `string`, `number`, `comment`, `decorator`, `struct`) |
| `textDocument/completion` | All 246 NodeKinds, node property keys, Lean 4 types, live node IDs, and type-checked compatible ports |
| `textDocument/hover` | Rich Markdown cards with Rule 8 atomic tier, GraphIR SSA register & DAG rank, input/output port tables, and wire compatibility verdict |
| `textDocument/definition` | Jump from any `wire` endpoint to its node declaration |
| `textDocument/references` | Find node declaration plus every incoming and outgoing wire |
| `textDocument/prepareRename` & `rename` | Atomic workspace rename updating `@id` / declaration name and every referencing wire |
| `textDocument/documentSymbol` | Hierarchical symbol tree for outline & breadcrumbs |
| `textDocument/inlayHint` | Inline atomic tier, GraphIR DAG rank, and wire port-type compatibility hints |
| `textDocument/codeAction` | Quick fixes (fix invalid port, declare missing node) & document formatting |
| `textDocument/foldingRange` | Collapsible folding for `graph { ... }` and node property blocks |
| `textDocument/codeLens` | Actionable lenses (`λ Prove Graph + Compiler in Lean 4`, `⚙ Compile to Proof-Carrying LLVM IR`) |
| `textDocument/formatting` | Canonical `.lui` document formatter |
| `leanui/verifyFullPipeline` | Custom LSP extension returning `.lui` compiler proof, GraphIR proof, Proof-Carrying LLVM IR, Alive2 BitVec TV, CT/WCET, and Lean 4 spec |
| `leanui/exportGraphJson` & `importGraphJson` | Lossless bidirectional JSON `SpecGraph` ⇄ `.lui` transport |

---

## 3. Running `leanui-lsp` in External Code Editors

Start the STDIO server directly from the monorepo:

```bash
npm run lsp:stdio
# or via installed workspace bin:
leanui-lsp
```

### 3.1 VS Code & Cursor

Ready-to-use TextMate grammar and language configuration are bundled in `packages/lsp-server/editors/vscode/`:
- `package.json` — registers `.lui` language & `source.lui` grammar
- `language-configuration.json` — `--` / `/- ... -/` comments & bracket auto-closing
- `syntaxes/lui.tmLanguage.json` — full syntax highlighting

Point any generic LSP client extension (or your VS Code extension host) to `["node", "<repo>/packages/lsp-server/dist/stdio.js"]` for filetype `lui`.

### 3.2 Neovim (`>= 0.11`)

Copy `packages/lsp-server/editors/neovim-lsp.lua` into your Neovim config:

```lua
vim.filetype.add({ extension = { lui = 'lui' } })

vim.lsp.config('leanui_lsp', {
  cmd = { 'leanui-lsp' },
  filetypes = { 'lui' },
  root_markers = { 'package.json', '.git', 'lakefile.lean' },
})
vim.lsp.enable('leanui_lsp')
```

### 3.3 Helix Editor

Add `packages/lsp-server/editors/helix-languages.toml` to `~/.config/helix/languages.toml`:

```toml
[language-server.leanui-lsp]
command = "leanui-lsp"

[[language]]
name = "lui"
scope = "source.lui"
file-types = ["lui"]
comment-token = "--"
language-servers = ["leanui-lsp"]
auto-format = true
```

### 3.4 Zed Editor

Merge `packages/lsp-server/editors/zed-settings.json` into your Zed `settings.json`:

```json
{
  "lsp": {
    "leanui-lsp": { "binary": { "path": "leanui-lsp", "arguments": [] } }
  },
  "file_types": { "LeanUI": ["lui"] },
  "languages": {
    "LeanUI": { "language_servers": ["leanui-lsp"], "format_on_save": "on" }
  }
}
```

## See Also

- [LeanUI Graph Language (`.lui`) Specification & Lean 4 Compiler Proofs](./guide-leanui-language-and-compiler.md)
- [State-of-the-Art LLVM IR Verification: Alive2 BitVec TV, CT Crypto & eBPF WCET](./guide-sota-llvm-ir-proofs-and-codegen.md)
