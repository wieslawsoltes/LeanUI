# Dual-Mode HTML5 & Semantic Web Studio (WYSIWYG / Code + CSS3 + WCAG ⇄ Graph + Lean 4 + OWL 2)

LeanUI **HTML5 & Semantic Web Studio** brings full, non-destructive, dual-mode HTML5 & CSS3 authoring and formal verification directly into the browser, Node CLI, and MCP Server — built on a **zero-DOM, reusable TypeScript engine** (`@leanui/core/html-studio`) with a pure-TS HTML5 tokenizer & tree builder, CSS3 cascade serializer, sandboxed responsive live WYSIWYG preview (`Desktop` / `Tablet 768px` / `Mobile 390px`), **ISO 32000-1 PDF 1.7** compilation, **100% lossless bidirectional Graph ⇄ HTML5 sync**, reusable **OWL 2 RL / SHACL** DOM Knowledge Graph reasoning, and **10 machine-checked Lean 4.14.0 theorems**.

![Dual-Mode HTML5 & Semantic Web Studio — Sandboxed WYSIWYG Preview, 14 Semantic Element Tools & DOM Tree](assets/tutorials/html-studio-wysiwyg.png)

---

## Architecture Overview

```mermaid
flowchart LR
  H["HtmlDocument AST\n(Head Meta · Semantic DOM · CSS3 Rules · Publishing FX)"] --> HC["Pure-TS HTML5 & CSS3 Codec\n(Tokenize · Build Tree · Serialize · Sanitize Preview)"]
  H --> PDF["HTML5 → Binary PDF 1.7 Compiler\n(ISO 32000-1 Print Document)"]
  H <--> GS["Lossless Graph ⇄ HTML5 Sync\n(htmlDocumentToSpecGraph ↔ specGraphToHtmlDocument)"]
  H --> OW["Reusable OWL 2 RL / SHACL Reasoner\n(HTML5 DOM KG · RDF Turtle · JSON-LD)"]
  H --> LV["Formal Lean 4.14.0 Verifier\n(10/10 QED WCAG & XSS Theorems · 0 Sorry · Auto-Repair)"]
```

---

## Key Capabilities

### 1. Pure-TS HTML5 Tokenizer, Tree Builder & CSS3 Cascade Codec
- **Zero external dependencies**: Parses arbitrary HTML5 (`<!DOCTYPE html>`, `<head>`, `<meta>`, `<title>`, `<style>`, nested semantic elements, void elements, boolean & quoted attributes) into an editable immutable AST with 40-step Undo/Redo.
- **Sandboxed Live WYSIWYG Preview**: Renders inside `iframe[sandbox="allow-same-origin"]` with inline `on*` handlers, `javascript:` URIs, and `<script>` tags neutralized, while supporting live click-to-select DOM inspection across `Desktop`, `Tablet 768px`, and `Mobile 390px` viewports.
- **Non-Destructive Publishing FX**: Toggle `Inject WCAG Skip-to-Main Link`, `Inject Strict CSP Meta Policy`, `Enforce Lazy Image Loading`, and `Minify HTML5 & CSS Output` without mutating the authoring DOM.

### 2. Live Procedural Node Graph ⇄ HTML5 Split Mode
Toggle **`◫ Graph ⇄ HTML`** (`html_split`) to view and edit the HTML5 page side-by-side with its live Studio Node Graph projection (`htmlDocumentToSpecGraph` ↔ `specGraphToHtmlDocument`).

![Side-by-Side Procedural Node Graph ⇄ HTML5 Split](assets/tutorials/html-studio-graph-split.png)

### 3. Live Code | Preview Split, Reusable OWL 2 DOM Ontology & 10 Formal Lean 4 Proofs
Every HTML5 document is projected into LeanUI's shared `@leanui/core/ontology` reasoner (`HTML5 DOM KG` or `LeanUI Core Graph`), inferring `html:Document`, `html:Element`, `html:Landmark`, `html:Heading`, `html:InteractiveControl`, and `html:CssRule` classes along with `html:contains`, `html:referencesId`, and `html:labelsControl` triples exportable as **RDF Turtle (`.ttl`)** and **JSON-LD (`.jsonld`)**.

![Live Code | Preview Split, OWL 2 / SHACL HTML5 DOM Ontology & 10 Formal Lean 4 Proofs](assets/tutorials/html-studio-ontology-lean4.png)

| # | Lean 4 Theorem | What It Proves |
|---|---|---|
| 1 | `html_valid_doctype_and_lang` | `<!DOCTYPE html>`, `lang`, `charset`, responsive `viewport`, and non-empty `<title>` |
| 2 | `html_well_formed_dom_tree` | Valid HTML5 element tags and globally unique `id` attributes |
| 3 | `html_semantic_landmarks_present` | Exactly 1 `<main>` landmark plus supporting `<header>`/`<nav>`/`<footer>`/`<aside>` |
| 4 | `html_wcag_heading_hierarchy` | Single `<h1>` and strictly monotonic heading outline (no skipped levels) |
| 5 | `html_images_have_alt_text` | 100% of `<img>` elements include an explicit `alt` attribute (WCAG 1.1.1) |
| 6 | `html_interactive_a11y_labels` | All `<button>`, `<a>`, and form inputs have accessible names and `tabindex ≤ 0` |
| 7 | `html_xss_security_clean` | Zero `<script>` tags, zero inline `on*` handlers, zero `javascript:` URIs |
| 8 | `html_valid_internal_anchors` | Every `#fragment` href and `<label for>` resolves to an existing element `id` |
| 9 | `html_css_rules_well_formed` | All CSS3 selectors and property declarations are non-empty and valid |
| 10 | `html_ontology_owl_consistent` | OWL 2 RL + SHACL HTML5 DOM Knowledge Graph has 0 contradictions/violations |

---

## CLI Usage (`leanui html`)

```bash
# Generate, verify, and export SaaS Landing Page to .html, .css, .pdf, .ttl & .lean
leanui html saas_landing_page \
  --html dist/index.html \
  --css dist/styles.css \
  --pdf dist/page.pdf \
  --ttl dist/dom.ttl \
  --lean dist/page.lean

# Independently verify the emitted Lean 4.14.0 certificate
lean dist/page.lean
```

Available built-in templates: `saas_landing_page`, `semantic_docs_portal`, `interactive_dashboard_app`, `blank_html5`.

---

## MCP Tools (Rule 11 Parity — 145 Total Tools)

- `leanui_html_create_or_parse` — Create from template or parse raw `.html` source
- `leanui_html_edit_document` — Insert/update elements, edit `<head>` metadata, toggle publishing transforms
- `leanui_html_verify_and_repair` — Run all 10 Lean 4 + WCAG + XSS + OWL theorems, 1-click Auto-Repair, emit `.lean`
- `leanui_html_export` — Export standalone `.html`, `.css`, binary PDF 1.7 (base64 + inspection), and RDF Turtle
- `leanui_html_sync_with_graph` — Lossless bidirectional `html_to_graph` and `graph_to_html` sync
