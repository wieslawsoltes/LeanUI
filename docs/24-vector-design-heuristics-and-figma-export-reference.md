# Reference 24 · Vector Design Engine, 10-Rule Heuristics, AI Architect & Figma Export

Complete technical reference for LeanUI's zero-dependency Vector Design Engine (`packages/core/src/vector-design/index.ts`), bidirectional WYSIWYG **🎨 Design** stage (`apps/studio/src/ui/design-canvas-stage.ts`), Verifier rules (`DES001`–`DES004`), 3 MCP tools (`generate_vector_design`, `audit_design_heuristics`, `export_figma_design`), Agent Harness GenUI card (`design_studio_card`), and real **Figma Export Suite**.

<!-- diagram: tut9-step3-figma-export-lean4-codegen | Vector Design Engine, Heuristic Auditor, MCP/Agent Architect & Real Figma Export Architecture -->

---

## 1. Bidirectional Scene Projection & Auto-Layout Flexbox Engine

`projectGraphToDesignScene(graph, activeMode?)` projects three classes of LeanUI graphs into one unified `DesignSceneDocument`:
1. **Explicit Vector Design Graphs** (`design_page`, `design_frame`, `design_component`, `design_instance`, `design_text`, `design_vector_atom`, `design_paint_atom`, `design_effect_atom`, `design_layout_atom`, `design_variable_atom`).
2. **ControlTemplate Scopes** (`tpl_root`, `tpl_part`, `tpl_prop`, `tpl_resource` inside any `control_template`).
3. **Standard UI View Trees** (`container`, `card`, `grid`, `button`, `text`, `stat`, `input`, `badge`).

Every projected `DesignSceneLayer` retains `sourceNodeId` so `applyDesignLayerPatch(graph, nodeId, patch)` and `alignDesignNodes(graph, nodeIds, op)` write every WYSIWYG drag, resize, Auto-Layout change, fill/stroke/shadow tweak, or text edit directly back to the live `SpecGraph`.

---

## 2. Verifier Rules (`DES001`–`DES004`) & Lean 4 Decidable Proofs

| Code | Severity | Checked Invariant | Lean 4 Theorem Emitted (`@leanui/codegen-lean`) |
| :--- | :---: | :--- | :--- |
| **`DES001`** | Error | `width > 0`, `height > 0`, `cornerRadius >= 0`, non-negative spacing & padding | `designFrame_*_bounds_valid : widthPx > 0 ∧ heightPx > 0 ∧ cornerRadiusPx <= 512 := by decide` |
| **`DES002`** | Error | Non-empty `design_text` characters and `8 <= fontSize <= 256` | `designText_*_readable : fontSize >= 8 ∧ fontSize <= 256 := by decide` |
| **`DES003`** | Error | Non-empty `tokenName` and valid `#hex` for `COLOR` variables | `designVar_*_named : tokenName.length > 0 := by decide` |
| **`DES004`** | Error / Warn | Paint opacity in `[0, 1]` and valid `design_instance.componentRef` resolution | `design_audit_score_bounded : designHeuristicScore <= 100 := by decide` |

---

## 3. Real Figma Export Formats (`exportGraphToFigmaBundle`)

| Artifact | Format | How to Use in Real Figma |
| :--- | :--- | :--- |
| **`manifest.json` + `code.js`** | Official Figma Plugin API | Unzip → In Figma: **Plugins → Development → Import plugin from manifest…** → Run. Creates native Figma Variable Collections (`Light`/`Dark`), Master Components (`createComponent`), Auto-Layout Frames (`layoutMode`, `itemSpacing`, `padding*`), Text (`loadFontAsync`), Rectangles, Ellipses, Vectors, Fills, Strokes & Effects. |
| **`*.figma.json`** | Figma REST API JSON | Standard `DOCUMENT` → `CANVAS` → `FRAME`/`COMPONENT`/`INSTANCE`/`TEXT`/`RECTANGLE`/`ELLIPSE`/`VECTOR` JSON with `absoluteBoundingBox`, `fills`, `strokes`, `effects`, `style`, `components`, and `variableCollections`. |
| **`*.tokens.json`** | W3C DTCG Tokens | Standard `$value`/`$type`/`$description` + multi-mode `$extensions` for Tokens Studio, Style Dictionary & design-token pipelines. |
| **`*.svg`** | Vector SVG 1.1 | Crisp standalone vector artboard preview for browsers, slides, and docs. |

---

## 4. MCP Tools (57 Total) & Agent Harness Integration

- **`generate_vector_design`**: `{ prompt, title?, applyToActive? }` — Synthesizes a multi-layer Auto-Layout `SpecGraph` with Light/Dark variables, master components, instances, and heuristic auto-polish (`>= 90/100`).
- **`audit_design_heuristics`**: `{ mode?, autoFix? }` — Returns the 10-rule heuristic score (`0..100`), grade (`A+`..`D`), per-layer findings, and optionally applies deterministic `autoFixDesignHeuristics` directly onto the active graph.
- **`export_figma_design`**: `{ mode? }` — Returns full `figmaDocumentJson`, runnable `figmaPluginCode`, `figmaPluginManifest`, `dtcgTokens`, `designSvg`, and layer statistics.
- **Agent Harness `/design` & `design_studio_card`**: Prompting the Studio AI Agent with `/design <prompt>` or Figma/artboard requests automatically runs `generate_vector_design` and renders an interactive `design_studio_card` GenUI preview with a 1-click **`🎨 Open in Design Mode`** button.
