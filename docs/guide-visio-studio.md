# Dual-Mode Microsoft Visio (`.vsdx`) Studio (14 Stencils + Swimlanes ⇄ Graph + Lean 4 + OWL 2)

LeanUI **Microsoft Visio Studio** brings full, non-destructive, dual-mode enterprise diagramming and formal verification directly into the browser, Node CLI, and MCP Server — built on a **zero-DOM, reusable TypeScript engine** (`@leanui/core/visio-studio`) with real binary **Microsoft Visio OPC/OpenXML (`.vsdx`)** encoding & decoding, **14 master stencils**, cross-functional swimlanes, orthogonal/curved/straight connector routing, crisp SVG & **ISO 32000-1 PDF 1.7** export, **100% lossless bidirectional Graph ⇄ Visio sync**, reusable **OWL 2 RL / SHACL** Process Knowledge Graph reasoning, and **10 machine-checked Lean 4.14.0 theorems**.

![Dual-Mode Microsoft Visio Studio — Multi-Page BPMN Swimlanes, 14 Stencils & Orthogonal Routing](assets/tutorials/visio-studio-wysiwyg.png)

---

## Architecture Overview

```mermaid
flowchart LR
  V["VisioDocument Model\n(Pages · 14 Master Stencils · Swimlanes · Connectors · Layers · Shape Data)"] --> VC["Pure-TS PKZIP + OPC .vsdx Codec\n(.vsdx Binary Encode / Decode / Inspect · SVG)"]
  V --> PDF["Visio → Binary PDF 1.7 Compiler\n(ISO 32000-1 Multi-Page Deck)"]
  V <--> GS["Lossless Graph ⇄ Visio Sync\n(visioDocumentToSpecGraph ↔ specGraphToVisioDocument)"]
  V --> OW["Reusable OWL 2 RL / SHACL Reasoner\n(Visio Process KG · Transitive visio:connectsTo · RDF/JSON-LD)"]
  V --> LV["Formal Lean 4.14.0 Verifier\n(10/10 QED Theorems · 0 Sorry · 1-Click Auto-Repair)"]
```

---

## Key Capabilities

### 1. Real Binary Microsoft Visio OPC/OpenXML (`.vsdx`) Codec
- **Zero external dependencies**: Pure-TS PKZIP archive writer/reader with CRC-32 checksums emitting genuine `.vsdx` archives containing `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml`, `visio/document.xml`, `visio/_rels/document.xml.rels`, `visio/pages/pages.xml`, `visio/pages/_rels/pages.xml.rels`, and `visio/pages/page*.xml` (`<Shapes>`, `<Shape>`, `<Cell N="PinX/PinY/Width/Height">`, `<Section N="Property">`, and `<Connects>`).
- **Round-trip fidelity**: Decodes both LeanUI `.vsdx` archives (100% lossless) and external Microsoft Visio `.vsdx` diagrams for immediate verification and auto-repair.
- **14 Master Stencils & Multi-Page Layers**: `terminator`, `process`, `decision`, `subprocess`, `data_io`, `database`, `document`, `cloud`, `server`, `service`, `actor`, `swimlane`, `callout`, and `container_group`, with interactive drag-to-move, orthogonal/curved/straight connector routing, and multi-page tabs.

### 2. Live Procedural Node Graph ⇄ Visio Split Mode
Toggle **`◫ Graph ⇄ Visio`** (`visio_split`) to view and edit the Visio diagram side-by-side with its live Studio Node Graph projection (`visioDocumentToSpecGraph` ↔ `specGraphToVisioDocument`).

![Side-by-Side Procedural Node Graph ⇄ Microsoft Visio Split](assets/tutorials/visio-studio-graph-split.png)

### 3. Reusable OWL 2 / SHACL Process Ontology & 10 Formal Lean 4 Proofs
Every Visio diagram is projected into LeanUI's shared `@leanui/core/ontology` reasoner (`Visio Process KG` or `LeanUI Core Graph`), inferring `visio:Page`, `visio:FlowNode`, `visio:DecisionGateway`, `visio:DataStore`, `visio:Swimlane`, `visio:Layer`, and **transitive `visio:connectsTo` reachability triples** exportable as **RDF Turtle (`.ttl`)** and **JSON-LD (`.jsonld`)**.

![Reusable OWL 2 / SHACL Visio Process KG & 10 Formal Lean 4 Proofs](assets/tutorials/visio-studio-ontology-lean4.png)

| # | Lean 4 Theorem | What It Proves |
|---|---|---|
| 1 | `visio_ooxml_vsdx_sound` | Valid OPC/PKZIP `.vsdx` archive with `[Content_Types].xml`, `visio/document.xml`, `pages.xml`, and ≥ 1 page XML |
| 2 | `visio_non_empty_pages_unique` | ≥ 1 page with unique names and positive canvas width/height |
| 3 | `visio_shapes_within_bounds` | All shapes have positive dimensions inside page bounds |
| 4 | `visio_no_dangling_connectors` | Every connector endpoint resolves to an existing shape on that page |
| 5 | `visio_no_self_loops` | Zero degenerate self-loop connectors (`from ≠ to`) |
| 6 | `visio_flow_connectivity` | Zero orphan process/flow shapes on multi-shape pages |
| 7 | `visio_decision_branching_valid` | Every decision diamond gateway defines ≥ 2 outgoing branches |
| 8 | `visio_layer_bindings_valid` | Every shape binds to an existing named diagram layer |
| 9 | `visio_labels_and_data_complete` | Every shape carries a non-empty descriptive label |
| 10 | `visio_ontology_owl_consistent` | OWL 2 RL + SHACL Process Knowledge Graph has 0 violations |

---

## CLI Usage (`leanui visio` / `leanui vsdx`)

```bash
# Generate, verify, and export BPMN Order Fulfillment to .vsdx, .svg, .pdf, .ttl & .lean
leanui visio order_fulfillment_bpmn \
  --vsdx dist/order-flow.vsdx \
  --svg dist/order-flow.svg \
  --pdf dist/order-flow.pdf \
  --ttl dist/order-flow.ttl \
  --lean dist/order-flow.lean

# Independently verify the emitted Lean 4.14.0 certificate
lean dist/order-flow.lean
```

Available built-in templates: `order_fulfillment_bpmn`, `cloud_microservices_arch`, `org_chart_hierarchy`, `blank_diagram`.

---

## MCP Tools (Rule 11 Parity — 150 Total Tools)

- `leanui_visio_create_or_inspect` — Create from template or decode binary `.vsdx` (base64)
- `leanui_visio_edit_diagram` — Insert stencils, connect shapes, add pages, toggle layers
- `leanui_visio_verify_and_repair` — Run all 10 Lean 4 + OPC + OWL theorems, 1-click Auto-Repair, emit `.lean`
- `leanui_visio_export` — Export binary `.vsdx` (base64 + OPC inspection), `.svg`, binary PDF 1.7, and RDF Turtle
- `leanui_visio_sync_with_graph` — Lossless bidirectional `visio_to_graph` and `graph_to_visio` sync
