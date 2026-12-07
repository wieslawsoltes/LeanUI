# Chapter 8 · CLI (`leanui lang`), MCP AI Tools & TypeScript SDK

Beyond Studio's visual editor and external LSP editors, `.lui` integrates seamlessly into **terminal workflows**, **CI/CD verification pipelines**, **AI coding agents (MCP)**, and **TypeScript automation scripts**.

---

## 1. Unified CLI (`leanui lang` / `leanui lui`)

Both `leanui lang` and its shorthand alias `leanui lui` work identically in Studio's built-in **Multi-Terminal** (mounted on the Virtual File System at `/workspace`) and in the standalone `@leanui/cli` package:

| Command | Arguments & Flags | Exit Code | Behavior |
| :--- | :--- | :---: | :--- |
| **`leanui lang emit`** | `[--out <path>]` | `0` / `1` | Decompiles the active module's `SpecGraph` into canonical `.lui` (default `/workspace/src/<module>.lui`) |
| **`leanui lang check`** *(or `parse`)* | `[<file.lui>]` | `0` / `1` | Parses, typechecks all wires & expressions, audits Rule 8 Tier-0/Atomic-Backed counts, and prints `LUI001`–`LUI012` diagnostics |
| **`leanui lang format`** | `[<file.lui>] [--out <path>]` | `0` / `1` | Formats `.lui` canonically via `formatLuiSource` (refuses to overwrite if syntax errors exist) |
| **`leanui lang prove`** | `[<file.lui>] [--out <path>]` | `0` / `1` | Runs `compileLuiFullPipeline`, checks all **8 Compiler Self-Proofs** + **7 GraphIR Checks** + **Lossless Bijection**, and writes `<Module>_lui_compiler_proof.lean` |
| **`leanui lang lsp-info`** | `[<file.lui>]` | `0` / `1` | Reports LSP 3.17 document symbol count, inlay hint count, semantic token count, and editor setup locations |

### 1.1 Example Interactive Terminal Session

```bash
# 1. Export the currently open Studio graph to /workspace/src/app.lui
leanui lang emit --out /workspace/src/app.lui

# 2. Typecheck syntax, NodeKinds, expressions & wire ports
leanui lang check /workspace/src/app.lui

# 3. Canonically format the .lui source file
leanui lang format /workspace/src/app.lui --out /workspace/src/app.lui

# 4. Emit and certify the 8 Lean 4 compiler proofs + 7 GraphIR theorems
leanui lang prove /workspace/src/app.lui --out /workspace/proofs/app_compiler_proof.lean

# 5. Inspect LSP 3.17 symbol, hint & semantic token counts
leanui lang lsp-info /workspace/src/app.lui
```

### 1.2 GitHub Actions CI/CD Verification Workflow

Verify every `.lui` file in a repository on pull requests using `@leanui/core` + native Lean 4:

```yaml
name: Verify LeanUI (.lui) Graphs & Proofs
on: [push, pull_request]
jobs:
  verify-lui:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm run build
      - name: Compile & Certify All .lui Files
        run: |
          node --input-type=module -e '
            import { readdirSync, readFileSync } from "node:fs";
            import { compileLuiFullPipeline } from "./packages/core/dist/index.js";
            for (const f of readdirSync("specs").filter(x => x.endsWith(".lui"))) {
              const res = compileLuiFullPipeline(readFileSync(`specs/${f}`, "utf8"));
              if (!res.allCertified) {
                console.error(`FAILED: ${f}`, res.compile.diagnostics);
                process.exit(1);
              }
              console.log(`✓ ${f}: ${res.compile.stats.nodeCount} nodes, 8/8 compiler + 7/7 GraphIR theorems`);
            }
          '
```

---

## 2. AI Agent MCP Tools (`@leanui/mcp-server`)

LeanUI's MCP server exposes **3 dedicated `.lui` tools** (out of 84 total tools) enabling AI agents (Claude, Gemini, Antigravity, Cursor, Windsurf) to author, inspect, prove, and live-apply entire graphs in clean `.lui` syntax instead of verbose JSON mutations:

### 2.1 `compile_lui_code`

Compiles `.lui` source into a verified `SpecGraph`, runs GraphIR self-verification, emits the 8-theorem Lean 4 compiler proof, and optionally applies the result live to Studio's active canvas.

- **Input Schema**:
  ```json
  {
    "source": "graph Counter { state count : Nat = 0 @id(st_c) ... }",
    "applyToActiveGraph": true
  }
  ```
- **Returns**: `{ ok, allCertified, stats, diagnostics, roundTripMatches, compilerTheorems, graphIrChecks, compilerProofLean, graph }`.

### 2.2 `export_graph_to_lui`

Decompiles the currently active `SpecGraph` losslessly into canonical `.lui` source code so an AI agent can read, diff, and edit the entire app cleanly.

- **Input Schema**:
  ```json
  {
    "includeLayout": true,
    "sectionComments": true
  }
  ```
- **Returns**: `{ title, nodeCount, edgeCount, lui }`.

### 2.3 `inspect_lui_lsp`

Queries the isomorphic LSP 3.17 engine over `.lui` source (or the active canvas automatically printed to `.lui`) — ideal for an AI agent checking valid ports or diagnosing a wire mismatch before applying changes!

- **Input Schema**:
  ```json
  {
    "source": "...",
    "line": 12,
    "character": 18
  }
  ```
- **Returns**: `{ symbolCount, inlayHintCount, semanticTokenCount, diagnostics, hover, completions }`.

---

## 3. Complete TypeScript Compiler & LSP SDK (`@leanui/core`)

All `.lui` compiler, printer, proof-generator, and LSP primitives are exported directly from `@leanui/core`:

```ts
import {
  // Lexer, Parser & Compiler
  tokenizeLui,
  parseLui,
  compileLuiToSpecGraph,
  printSpecGraphToLui,
  formatLuiSource,
  generateLuiCompilerLeanProof,
  compileLuiFullPipeline,

  // Isomorphic LSP 3.17 Language Services
  getLuiDiagnostics,
  getLuiSemanticTokens,
  highlightLuiLine,
  getLuiCompletions,
  getLuiHover,
  getLuiDefinition,
  getLuiReferences,
  prepareLuiRename,
  getLuiRenameEdits,
  getLuiDocumentSymbols,
  getLuiInlayHints,
  getLuiCodeActions,
  getLuiFoldingRanges,
  getLuiCodeLenses,
  getLuiFormatEdits
} from '@leanui/core';
```

### 3.1 Minimal End-to-End SDK Example

```ts
import { compileLuiFullPipeline, printSpecGraphToLui } from '@leanui/core';

const src = `
graph QuickSdkDemo {
  state count : Nat = 0 @id(st_c)
  invariant ok = count <= 10 @id(inv_ok)
  wire st_c.val -> inv_ok.check @id(e1)
}
`;

const pipeline = compileLuiFullPipeline(src);
console.log('Certified:', pipeline.allCertified);              // true
console.log('Nodes:', pipeline.compile.stats.nodeCount);       // 2
console.log('Compiler Theorems:', pipeline.compilerProof.theorems.length); // 8
console.log('GraphIR Checks:', pipeline.graphIr.theorems.length);          // 7
console.log('Canonical .lui:\n', printSpecGraphToLui(pipeline.compile.graph));
```

---

## Next Chapter

Continue to **[Chapter 9 · Cookbook: 8 Production & Domain `.lui` Examples](./09-cookbook-real-world-examples.md)** →
