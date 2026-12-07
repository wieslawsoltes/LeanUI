# Chapter 6 · LeanUI Studio Bidirectional `λ .lui` Editor & Workflows

LeanUI Studio includes a full-featured, zero-latency **LSP 3.17 Bidirectional `.lui` Code Editor** tightly integrated with the Visual Node Canvas, Node Inspector, Static Verifier, Proof Workbench, and Live UI Preview.

<!-- diagram: lui-studio-editor-layout | LeanUI Studio Bidirectional .lui Editor: Split Graph ⇄ .lui Resizable Layout, LSP Toolbar, Outline & Collapsible Proof Drawer -->

---

## 1. Opening & Navigating the `λ .lui` Stage

1. Click **`λ .lui`** in Studio's center-stage mode strip (`Graph | Split | Design | λ .lui | Code`).
2. Choose between two ergonomic layouts with the leftmost toolbar button (**`Split`**):
   - **Split Mode (`Graph ⇄ .lui`)**: Shows the **Visual Node Graph Canvas** on the left and the **`.lui` Code Editor** on the right, separated by a smooth draggable splitter (`#designSplitResizer`, `18%`–`82%`, with `Double-Click` to reset to `50/50`). In Split Mode, the Outline Sidebar and Inlay Hints automatically default to **OFF** to maximize code width — and you can toggle either back on anytime!
   - **Full `.lui` Mode**: Dedicates 100% of the center stage to the `.lui` code editor with the **Document Symbols Outline** and **Inlay Hints** enabled by default.
3. Both Light and Dark themes follow LeanUI's **Rule 10 Industrial Grayscale Design System** (`var(--bg-code)`, `var(--bg-surface)`, `var(--bg-header)`, high-contrast `.lui-tok-*` semantic colors).

---

## 2. Toolbar Controls & Compact Container-Query Layout

The single-row `32px` `.lui` toolbar adapts automatically via CSS `@container` queries (`lui-stage`) — collapsing verbose labels into clean tooltips on narrow split panes without overflowing:

| Control | Shortcut | Action |
| :--- | :--- | :--- |
| **`Split`** | — | Toggles between side-by-side **Graph ⇄ `.lui`** split view and **Full `.lui`** view |
| **`⇄ From Graph`** | — | Forces a fresh decompile of the active visual canvas into the `.lui` buffer |
| **`✦ Format`** | `Shift+Alt+F` | Runs canonical `formatLuiSource` (pretty-prints sections, properties & wires) |
| **`✎ Rename`** | `F2` | Opens atomic workspace rename for the symbol under cursor (updates `@id` + all wires!) |
| **`Hints`** | — | Toggles inline LSP **Inlay Hints** (`/* T0 · rank:1 */`, `✓ Nat → Display`) |
| **`Outline`** | — | Toggles the **Document Symbols** sidebar (`graph`, nodes, and wires) |
| **`Wrap`** | — | Toggles soft line wrapping in the code buffer |
| **`λ Prove`** | — | Verifies BOTH the **8 `.lui` Compiler Self-Proofs** AND the **SpecGraph Lean 4 Module** in the real Lean 4 kernel |
| **`↓ .lui`** | — | Downloads the active `.lui` buffer as `<GraphTitle>.lui` |

---

## 3. Keyboard Shortcuts & LSP Intelligence

| Shortcut | Capability |
| :--- | :--- |
| **`Ctrl+Space`** | Trigger context-aware **IntelliSense Autocomplete** (all 246 NodeKinds, node property keys, live node IDs, type-ranked compatible ports, Lean 4 types, decorators) |
| **Auto-Trigger (`.`, ` `, `:`, `@`, `>`)** | Automatically opens port completions after `node.`, kind completions after `view ` / `atomic ` / `node `, type completions after `: `, and target node completions after `-> ` |
| **`ArrowUp` / `ArrowDown` / `Enter` / `Tab`** | Navigate and accept IntelliSense completions |
| **`F12`** | **Go-to-Definition** — jumps from any `wire` endpoint directly to the referenced node declaration |
| **`F2`** | **Atomic Workspace Rename** — renames the node `@id` (or declaration name) and every referencing `wire` in one atomic edit |
| **`Shift+Alt+F`** | **Canonical Format** — reformats the buffer with lossless section headers |
| **`Tab`** | Inserts 2-space indentation when autocomplete is closed |
| **`Escape`** | Dismisses the autocomplete popup |

---

## 4. How 3-Way Bidirectional Sync Works

LeanUI maintains strict consistency across **Canvas**, **`.lui` Buffer**, and **Live UI / Verifier** without jarring cursor jumps:

1. **Code → Canvas (`240ms` debounced)**:
   - Typing in `.lui` sets `dirtyFromCode = true` and runs `compileLuiToSpecGraph` immediately for diagnostics, syntax highlighting, and inlay hints.
   - Once the buffer has `0` compile errors (`compiled.ok`), Studio updates `state.nodes`, `state.edges`, `state.title`, pushes an Undo history entry (`pushHistory`), refreshes the Visual Canvas, Live Preview, Inspector, and Proofs Dock, and clears `dirtyFromCode`.
   - If you are mid-edit with a temporary syntax error (`compiled.ok === false`), your visual canvas stays intact and `dirtyFromCode` prevents background canvas polls from overwriting your unfinished code!
2. **Canvas / Inspector → Code (instant)**:
   - Moving a node, editing any property in the Inspector, adding a wire, or loading a preset updates the full graph fingerprint (`JSON.stringify(toSpecGraph(state))`), which triggers `syncLuiEditorFromGraph` to reprint canonical `.lui` seamlessly.
3. **Bidirectional Cursor & Selection Sync**:
   - Moving the caret onto any node declaration or wire line in `.lui` looks up `sourceMap.lineToNodeId` / `lineToEdgeId` and highlights that node on the visual canvas (and loads it into the Inspector!).
   - Clicking a node on the visual canvas scrolls the `.lui` editor directly to `sourceMap.nodeIdToSpan.get(nodeId)` and highlights its declaration line.

---

## 5. Collapsible Bottom Verification Drawer

At the bottom of the `.lui` editor sits a resizable, collapsible drawer with **3 specialized verification tabs**:

1. **`λ Proofs (8/8)`**: Displays all 8 `.lui` compiler self-proof theorems (`lui_lex_parse_clean`, `lui_all_node_kinds_valid`, `lui_all_nodes_atomic_backed`, `lui_wire_port_types_sound`, `lui_roundtrip_node_bijection`, `lui_roundtrip_wire_bijection`, `lui_lsp_source_map_complete`, `lui_compiler_pipeline_certified`) with responsive wrapping MathML formulas and `QED` / `FAIL` badges.
2. **`Problems (N)`**: Clickable diagnostics list (`LUI001`–`LUI012`) that jumps straight to `L<line>:<col>` on click, plus **1-click Quick-Fix buttons** directly in the status bar when an automatic fix is available!
3. **`⚙ Pipeline`**: Live telemetry pills for **GraphIR 7/7 Checks & DAG Rank**, **eBPF Stack Bytes & WCET Cycles**, **Rule 8 Tier-0 / Atomic-Backed Counts**, **100% Lossless Bijection Verdict**, plus one-click download buttons for **`⬇ compiler_proof.lean`** and **`⬇ proof_carrying.ll`**.

---

## Next Chapter

Continue to **[Chapter 7 · Reusable LSP 3.17 Server (`@leanui/lsp-server`) & External Editors](./07-lsp-protocol-and-external-editors.md)** →
