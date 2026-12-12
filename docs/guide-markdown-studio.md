# Dual-Mode Markdown Studio (`📝 MD`)

LeanUI includes an **Obsidian / Typora / GitHub-Flavored Markdown (GFM)–class Dual-Mode Markdown Studio** built on a **zero-DOM reusable engine** (`packages/core/src/markdown-studio/`). It runs identically across Browser Studio IDE, Node.js, CLI (`leanui markdown` / `leanui md`), and MCP Server (`5` dedicated Markdown tools, `135` total).

![LeanUI Dual-Mode Markdown Studio — WYSIWYG + Source Split, Outline & 10/10 Lean 4 QED](./assets/tutorials/markdown-studio-wysiwyg.png)

## 1. Key Capabilities

- **Full CommonMark + GFM Parser & Lossless Serializer (`markdown-parser.ts`)**:
  - YAML Frontmatter (`title`, `author`, `date`, `version`, `tags`, `draft`, `summary`), Headings `H1`–`H6` with GitHub anchor slugs, GFM Tables with column alignments, syntax-tagged Fenced Code Blocks, Mermaid Diagram Cards, LaTeX Display/Inline Math (`$$...$$` / `$...$`), GitHub Alert Callouts (`> [!NOTE]`/`[!TIP]`/`[!IMPORTANT]`/`[!WARNING]`/`[!CAUTION]`), Interactive Task Checklists (`- [x]`), Images with Accessibility Alt-Text, Footnotes (`[^id]:`), and WikiLinks (`[[target]]`).
- **3-Way Authoring Modes + Procedural Graph Split (`markdown_split`)**:
  - Switch instantly between **WYSIWYG Visual**, **Source | Preview Split**, and **Raw `.md` Source**, or toggle **`◫ Graph ⇄ MD`** to work side-by-side with the live Procedural Markdown Node Graph.
- **Non-Destructive Publishing Transforms**:
  - Live toggleable Auto Table of Contents, Hierarchical Section Numbering (`1.`, `1.1`), Reading Time & Metadata Banner, Strip Draft Blocks, and Reference Links Appendix.
- **1-Click Cross-Studio Publishing**:
  - Export lossless `.md`, XSS-safe standalone `.html`, **direct Markdown → ISO 32000-1 Binary PDF 1.7 (`.pdf`)**, W3C RDF Turtle (`.ttl`), JSON-LD (`.jsonld`), and Lean 4 proofs (`.lean`).

![LeanUI Dual-Mode Markdown Studio — Procedural Node Graph ⇄ Markdown Split](./assets/tutorials/markdown-studio-graph-split.png)

## 2. Formal Lean 4 Verification (10/10 QED) & Reusable OWL 2 / SHACL Document Ontology

Every Markdown document is continuously verified against **10 formal theorems** and analyzed with LeanUI's reusable **OWL 2 RL / SHACL Ontology Engine** (`md:SectionHeading`, `md:ContentBlock`, `md:CodeBlock`, `md:TableBlock`, `md:FigureBlock`, `md:FootnoteDef`):

1. `md_frontmatter_title_nonempty` — YAML frontmatter carries non-empty `title` and `author`.
2. `md_single_h1_root` — Exactly one root `# H1` document heading.
3. `md_heading_hierarchy_monotonic` — WCAG monotonic heading outline with zero skipped levels.
4. `md_unique_heading_slugs` — Globally unique GitHub `#anchor` slugs.
5. `md_images_have_alt_text` — 100% accessibility alt-text coverage on all images.
6. `md_internal_links_valid` — Every `#anchor` link and `[^footnote]` reference resolves to a defined target.
7. `md_safe_url_schemes` — Zero `javascript:` / `vbscript:` / `data:text/html` XSS URLs.
8. `md_code_fences_tagged` — Every fenced code block specifies an explicit language tag.
9. `md_tables_rectangular` — Every GFM table row strictly matches header column count.
10. `md_ontology_semantic_consistent` — Zero OWL 2 contradictions & zero SHACL violations.

![LeanUI Markdown Studio — Reusable OWL 2 / SHACL Document Ontology & 10/10 Lean 4 Proofs](./assets/tutorials/markdown-studio-ontology-lean4.png)

## 3. CLI & MCP Automation

```bash
# Export verified GFM .md, standalone HTML5, Binary PDF 1.7, RDF Turtle & Lean 4 spec
leanui markdown architecture_rfc \
  --md out/rfc.md \
  --html out/rfc.html \
  --pdf out/rfc.pdf \
  --ttl out/rfc.ttl \
  --lean out/rfc.lean

# Verify emitted Lean 4 spec directly with the Lean 4.14.0 kernel
lean out/rfc.lean
```

**Rule 11 MCP Tools (`5` dedicated tools)**:
- `leanui_markdown_create_or_parse`
- `leanui_markdown_edit_document`
- `leanui_markdown_verify_and_repair`
- `leanui_markdown_export`
- `leanui_markdown_sync_with_graph`
