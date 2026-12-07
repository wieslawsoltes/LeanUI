# Chapter 7 · Reusable LSP 3.17 Server (`@leanui/lsp-server`) & External Editors

The standalone **`@leanui/lsp-server`** package (`packages/lsp-server/`) exposes LeanUI's exact compiler, static verifier, GraphIR engine, Proof-Carrying LLVM IR pipeline, and LSP 3.17 language services over standard **JSON-RPC 2.0 `Content-Length`-framed STDIO** — making `.lui` a first-class language in **VS Code, Cursor, Neovim, Helix, Zed, Emacs, and Sublime Text**.

<!-- diagram: lui-lsp-architecture | Isomorphic LSP 3.17 Architecture: Shared @leanui/core Engine Powering Browser Studio AND External Editors via leanui-lsp STDIO -->

---

## 1. Starting the `leanui-lsp` Server

From the LeanUI monorepo root (after `npm run build`):

```bash
# Run via workspace npm script
npm run lsp:stdio

# Or invoke the compiled STDIO binary directly
node packages/lsp-server/dist/stdio.js

# Or via workspace bin when linked globally / in PATH
leanui-lsp
```

The server reads `Content-Length: <bytes>\r\n\r\n<json>` frames from `stdin` and writes responses and `textDocument/publishDiagnostics` notifications to `stdout`.

---

## 2. Complete LSP 3.17 Capabilities Matrix

`LeanUILspServer` (`packages/lsp-server/src/server.ts`) implements **18 standard LSP 3.17 methods** plus **3 LeanUI-specific verification RPCs**:

### 2.1 Standard LSP 3.17 Methods

| Method | Capabilities & Behavior |
| :--- | :--- |
| `initialize` / `initialized` | Advertises full sync, trigger chars `[".", "@", ":", " ", ">"]`, semantic token legend, `executeCommandProvider`, and all capabilities below |
| `shutdown` / `exit` | Clean graceful shutdown lifecycle |
| `textDocument/didOpen` / `didChange` / `didSave` / `didClose` | Full-document sync + immediate merged diagnostics (`LUI001`–`LUI012` + `@leanui/verifier` static checks!) |
| `textDocument/publishDiagnostics` | Server-to-client notification emitting exact line/character diagnostics from both `.lui` compiler and `@leanui/verifier` |
| `textDocument/completion` | Context-aware IntelliSense: all 246 NodeKinds, node property keys with defaults, Lean 4 types, live node IDs, and **compatibility-ranked ports** |
| `textDocument/hover` | Rich Markdown card showing Rule 8 tier, GraphIR SSA register & DAG rank, effect kind, input/output port tables, and wire soundness verdict |
| `textDocument/definition` | Jumps from any `wire` source/target reference to the node declaration |
| `textDocument/references` | Returns declaration (respecting `context.includeDeclaration`) plus every incoming & outgoing wire reference |
| `textDocument/prepareRename` & `rename` | Validates symbol range and emits atomic `WorkspaceEdit` updating `@id` / name + all referencing wires |
| `textDocument/documentSymbol` | Hierarchical tree (`Module` graph → `Variable`/`Function`/`Struct`/`Class` nodes + `Field` wires) |
| `textDocument/semanticTokens/full` | Delta-encoded semantic tokens across **11 token types** (`keyword`, `type`, `variable`, `property`, `function`, `operator`, `string`, `number`, `comment`, `decorator`, `struct`) and **3 modifiers** (`declaration`, `readonly`, `defaultLibrary`) |
| `textDocument/inlayHint` | Inline Rule 8 atomic tier, GraphIR DAG rank (`/* T0 · rank:1 */`), and wire port-type badges (`✓ Nat → Display`) |
| `textDocument/codeAction` | Quick fixes (`LUI005` scaffold missing node, `LUI007` fix port name) and `source.format` canonical document format |
| `textDocument/foldingRange` | Collapsible region ranges for `graph { ... }` and multi-line node property blocks |
| `textDocument/codeLens` | Inline actionable lenses above `graph` and above every `lean_theorem` / `invariant` |
| `textDocument/formatting` | Canonical lossless formatting via `formatLuiSource` |
| `workspace/executeCommand` | Executes the 4 built-in LeanUI verification & lowering commands (see below) |

### 2.2 Built-In `workspace/executeCommand` Commands

Triggered automatically when clicking any **CodeLens** in VS Code, Neovim, Helix, or Zed:

| Command ID | Arguments | Result Payload |
| :--- | :--- | :--- |
| **`leanui.proveLuiPipeline`** | `[uriOrTitle]` | `{ ok, compilerTheorems: 8, graphIrValid, leanCode }` |
| **`leanui.verifyTheorem`** | `[theoremName]` | `{ ok, theoremTarget, compilerTheorems, graphIrValid, leanCode }` |
| **`leanui.compileLuiToLlvm`** | `[uriOrTitle]` | `{ ok, llvmIr }` (emitted with `proof_carrying_assume` profile) |
| **`leanui.syncLuiToCanvas`** | `[uriOrTitle]` | `{ ok, graph, nodeCount, edgeCount }` |

### 2.3 Custom LeanUI JSON-RPC Extensions

| Method | Request Params | Response Payload |
| :--- | :--- | :--- |
| **`leanui/verifyFullPipeline`** | `{ uri?, text? }` | Runs `.lui` compiler + `@leanui/verifier` + GraphIR (7 thms) + Proof-Carrying LLVM IR + 6 opt passes + Alive2 BitVec 64 TV + Constant-Time/WCET + `IrToLean` + Lean 4 Spec, returning all boolean verdicts AND all 7 generated artifacts (`leanSpec`, `compilerProofLean`, `graphIrLean`, `llvmIr`, `translationValidationLean`, `securityWcetLean`, `irToLean`)! |
| **`leanui/exportGraphJson`** | `{ uri?, text? }` | `{ ok, graph, diagnostics }` — compiles `.lui` to JSON `SpecGraph` |
| **`leanui/importGraphJson`** | `{ graph }` | `{ lui }` — losslessly decompiles any JSON `SpecGraph` into canonical `.lui` |

Example JSON-RPC request for `leanui/verifyFullPipeline`:

```json
{
  "jsonrpc": "2.0",
  "id": 42,
  "method": "leanui/verifyFullPipeline",
  "params": {
    "uri": "file:///workspace/counter.lui"
  }
}
```

---

## 3. Editor Setup Guides

Ready-to-use editor configuration files are bundled directly in `packages/lsp-server/editors/`.

### 3.1 VS Code & Cursor

Bundled files in `packages/lsp-server/editors/vscode/`:
- `package.json` — registers `.lui` filetype & `source.lui` TextMate grammar
- `language-configuration.json` — `--` / `/- ... -/` comments, bracket pairs, auto-closing quotes
- `syntaxes/lui.tmLanguage.json` — full keyword, decorator, wire, string, and Lean 4 type highlighting

Install the grammar into `~/.vscode/extensions/leanui-lui` (or `~/.cursor/extensions/leanui-lui`) and point your LSP client (e.g., `Generic LSP` or custom extension host) at:

```json
{
  "command": "node",
  "args": ["/absolute/path/to/LeanUI/packages/lsp-server/dist/stdio.js"],
  "filetypes": ["lui"]
}
```

### 3.2 Neovim (`>= 0.11`)

Copy `packages/lsp-server/editors/neovim-lsp.lua` into your Neovim config (`~/.config/nvim/init.lua` or `lua/plugins/leanui.lua`):

```lua
vim.filetype.add({
  extension = { lui = 'lui' },
})

vim.lsp.config('leanui_lsp', {
  cmd = { 'leanui-lsp' },
  filetypes = { 'lui' },
  root_markers = { 'package.json', '.git', 'lakefile.lean' },
})

vim.lsp.enable('leanui_lsp')
```

### 3.3 Helix Editor

Merge `packages/lsp-server/editors/helix-languages.toml` into `~/.config/helix/languages.toml`:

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

Merge `packages/lsp-server/editors/zed-settings.json` into `~/.config/zed/settings.json`:

```json
{
  "lsp": {
    "leanui-lsp": {
      "binary": {
        "path": "leanui-lsp",
        "arguments": []
      }
    }
  },
  "file_types": {
    "LeanUI": ["lui"]
  },
  "languages": {
    "LeanUI": {
      "language_servers": ["leanui-lsp"],
      "format_on_save": "on"
    }
  }
}
```

### 3.5 Emacs (`eglot`)

Add to `~/.emacs.d/init.el`:

```elisp
(add-to-list 'auto-mode-alist '("\\.lui\\'" . prog-mode))
(with-eval-after-load 'eglot
  (add-to-list 'eglot-server-programs '(prog-mode . ("leanui-lsp"))))
```

### 3.6 Sublime Text (`LSP` Package)

Add to `LSP.sublime-settings`:

```json
{
  "clients": {
    "leanui-lsp": {
      "enabled": true,
      "command": ["leanui-lsp"],
      "selector": "source.lui"
    }
  }
}
```

---

## 4. Embedding `LeanUILspServer` Programmatically

Because `LeanUILspServer` is transport-agnostic (`handleMessage(msg) -> response | null` + `onNotification` callback), you can embed it in a **Browser WebWorker**, **Electron IPC**, **VS Code Web Extension**, or **Node.js test harness** with zero STDIO overhead:

```ts
import { LeanUILspServer } from '@leanui/lsp-server';

const notifications: unknown[] = [];
const server = new LeanUILspServer({
  onNotification: (msg) => notifications.push(msg)
});

server.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
server.handleMessage({
  jsonrpc: '2.0',
  method: 'textDocument/didOpen',
  params: {
    textDocument: {
      uri: 'file:///demo.lui',
      languageId: 'lui',
      version: 1,
      text: 'graph Demo {\n  state x : Nat = 0 @id(st_x)\n}\n'
    }
  }
});

const pipelineRes = server.handleMessage({
  jsonrpc: '2.0',
  id: 2,
  method: 'leanui/verifyFullPipeline',
  params: { uri: 'file:///demo.lui' }
});
console.log(pipelineRes?.result);
```

---

## Next Chapter

Continue to **[Chapter 8 · CLI (`leanui lang`), MCP AI Tools & TypeScript SDK](./08-cli-mcp-and-programmatic-api.md)** →
