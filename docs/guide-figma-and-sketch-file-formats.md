# Figma (`.fig`) & Sketch (`.sketch`) Full Read/Write File Format Reference

LeanUI includes a **zero-dependency, full read/write native file format engine** (`packages/core/src/design-interop/`) for both **Figma** and **Sketch** that runs identically in the browser (LeanUI Studio), Node.js CLI (`@leanui/cli`), and MCP Agent Server (`@leanui/mcp-server`).

<!-- diagram: export-figma-sketch-office | Native Binary Figma (.fig) & Sketch (.sketch) Read/Write Codec Pipeline alongside Diagrams & Office OpenXML -->

---

## Supported File Formats

| Format | Extension | Read | Write | Implementation |
| --- | --- | :---: | :---: | --- |
| **Figma Native Binary** | `.fig` | ✓ | ✓ | PKZIP container with real `fig-kiwi` binary stream (`canvas.fig`), `meta.json`, `thumbnail.png`, and companion `document.figma.json` |
| **Figma Raw Kiwi Stream** | `.fig` (`fig-kiwi` / `fig-jam.`) | ✓ | ✓ | Full Evan Wallace Kiwi binary schema decoder/encoder + dynamic `NodeChange[]` message wire codec |
| **Figma REST API JSON** | `.figma.json` | ✓ | ✓ | Full `GET /v1/files/:key` document tree, Auto-Layout, Components, Instances, Effects, Gradients & Variable Collections |
| **Figma Clipboard HTML** | `.html` / clipboard | ✓ | ✓ | Native `<!--(figmeta)...(/figmeta)--><!--(figma)...(/figma)-->` base64 `fig-kiwi` payload |
| **Figma Executable Plugin** | `_figma_plugin.zip` | — | ✓ | Official Figma Plugin API (`manifest.json` + `code.js` + `.figma.json` + `.tokens.json` + `.svg`) |
| **Sketch Native Archive** | `.sketch` | ✓ | ✓ | Open Sketch File Format v146 PKZIP (`document.json`, `meta.json`, `user.json`, `pages/<uuid>.json`, `previews/preview.png`) |
| **Sketch JSON Bundle** | `.sketch.json` | ✓ | ✓ | Inspectable Sketch v146 JSON bundle (Document, Meta, User, Pages, Swatches) |

---

## Binary Architecture (`packages/core/src/design-interop/`)

1. **`zip-codec.ts`**: Pure-TypeScript RFC 1951 **DEFLATE** (LZ77 + Fixed Huffman) and **INFLATE** (Stored, Fixed Huffman, and Dynamic Huffman — compatible with real files from Figma Desktop, Sketch.app, and `zlib`), ZLIB, CRC32/Adler32, full PKZIP reader & writer, and 24-bit RGB PNG thumbnail generator.
2. **`kiwi-codec.ts`**: Full **Kiwi binary schema & message wire codec** (`varUint`, zigzag `varInt`, Figma rotated-exponent IEEE-754 `varFloat`, 64-bit varints, `ENUM` / `STRUCT` / `MESSAGE` definitions, dynamic schema-driven decoding for arbitrary `.fig` versions, and canonical `FIGMA_KIWI_SCHEMA`).
3. **`figma-codec.ts`**: Bidirectional serializer between LeanUI `DesignSceneDocument` / `SpecGraph` / multi-module `LeanUISolution` and Figma `.fig` (Kiwi `NodeChange[]` with fractional-index `parentIndex.position`), `.figma.json`, and Figma Clipboard HTML.
4. **`sketch-codec.ts`**: Bidirectional serializer between LeanUI and Sketch v146 (`artboard`, `symbolMaster`, `symbolInstance` with `overrideValues`, `group` with `MSImmutableInferredGroupLayout`, `text` with `NSAttributedString` / `MSAttributedStringFontAttribute` / `MSAttributedStringColorAttribute` / `paragraphStyle`, `rectangle`, `oval`, `shapePath` with bidirectional **SVG Path ↔ Sketch `curvePoint[]` Bezier conversion**, gradients, borders, shadows, blurs, and `sharedSwatches`).
5. **`import-builder.ts`**: Compiles any imported Figma or Sketch document into a verified, editable LeanUI `SpecGraph` (`design_page`, `design_variable_atom`, `design_frame`, `design_component`, `design_instance`, `design_text`, `design_vector_atom`, `design_paint_atom`, `design_effect_atom`, `design_artboard_view`, `design_system_board`, plus Lean 4 ergonomics proofs) ready for all **26 CodeGen targets**.

---

## Using in LeanUI Studio

- **Topbar Menu**: Open **Export ▾ → Figma & Sketch Import / Export Dialog…** (or 1-click **Export Figma Native Binary (`.fig`)** / **Export Sketch Native Archive (`.sketch`)**).
- **Design Canvas CommandBar**: Open **Export ▾** inside Design mode for 1-click `.fig`, `.sketch`, Figma Plugin ZIP, REST JSON, Sketch JSON, W3C DTCG Tokens, or SVG.
- **Drag-and-Drop**: Drop any `.fig`, `.sketch`, or `.figma.json` file directly onto the Studio window to open the live pre-import inspector (supports multi-page selection, replacing the active module, or importing every page into your Solution).
- **Agentic IDE Integration (Rule 11)**: Run `/figma` or `/sketch` in the inline Agent bar (`⌘K`) to inspect native binary archive structure, byte budgets, and WCAG/8pt parity audit results.

---

## CLI Usage (`@leanui/cli`)

```bash
# Export any preset or spec to native Figma (.fig) and Sketch (.sketch)
npx leanui --preset vector_design_saas_studio --export-fig ./out/app.fig --export-sketch ./out/app.sketch

# Import a Figma .fig binary, verify with Lean 4 rules, and cross-export to Sketch + 26 code targets
npx leanui --import-figma ./app.fig --out ./app.leanui.json --export-sketch ./app.sketch --targets winui,swiftui,react --export-dir ./dist-code

# Import a Sketch .sketch file and verify
npx leanui --import-sketch ./design.sketch --check --format json

# Export an entire multi-module LeanUI Solution as a multi-page .fig or .sketch file
npx leanui --default-solution --export-fig ./out/solution.fig --export-sketch ./out/solution.sketch
```

---

## MCP Tools (`@leanui/mcp-server`)

- `export_figma_design` — emits native `.fig` binary (base64 + archive entries), Figma Clipboard HTML, REST JSON, Plugin bundle, DTCG tokens, and SVG.
- `import_figma_design` — imports `.fig` (base64), raw `fig-kiwi`, REST JSON, or clipboard HTML into the active LeanUI workspace.
- `export_sketch_design` — emits native `.sketch` v146 PKZIP archive (base64 + archive entries) and Sketch JSON bundle.
- `import_sketch_design` — imports `.sketch` (base64) or Sketch JSON into the active LeanUI workspace.
- `inspect_design_file` — auto-detects and inspects any `.fig` or `.sketch` file (format, archive files, pages, layer counts, variables/swatches) without mutating workspace state.
