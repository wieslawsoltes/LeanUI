# Reusable Semantic & Ontology Analysis Engine (OWL 2 / RDFS / SHACL)

LeanUI’s **`@leanui/core/ontology`** module is a **zero-DOM, graph-based OWL 2 RL / RDFS / SHACL semantic knowledge-graph engine** designed to be reused across the **ENTIRE LeanUI Core Graph (`SpecGraph`)** as well as **2D/3D CAD assemblies**, **Vector/Raster pipelines**, and custom domain ontologies.

---

## Reusable Architecture Across LeanUI

```mermaid
flowchart TD
  Spec["Any LeanUI Core SpecGraph<br/>(State, Computed, Action, Invariant, View, Data)"] -->|"analyzeSpecGraphOntology()"| Engine["@leanui/core/ontology<br/>OWL 2 RL / RDFS Forward-Chaining Reasoner"]
  CAD["Any 2D/3D CadDocument<br/>(Layers, Blocks, Solids, Sketches, Fasteners)"] -->|"analyzeCadOntology()"| Engine
  Custom["Custom Domain KnowledgeGraph<br/>(Classes, Properties, Triples, SHACL)"] -->|"runOntologyReasoning()"| Engine
  Engine --> Inf["Inferred Triples<br/>subClassOf · Transitive · Symmetric · inverseOf"]
  Engine --> Check["OWL Disjoint Contradictions & SHACL Validation"]
  Engine --> Export["SPARQL-Style Query + RDF Turtle (.ttl) + W3C JSON-LD + Lean 4 Spec"]
```

---

## Built-In Upper Ontologies

1. **LeanUI Core Graph Ontology (`leanui:`)**:
   - Classes: `leanui:GraphEntity`, `leanui:ViewModelEntity` (`leanui:State`, `leanui:Computed`, `leanui:Action`), `leanui:VerificationEntity` (`leanui:Invariant`), `leanui:ViewEntity` (`leanui:Container`, `leanui:InteractiveControl`, `leanui:DisplayElement`), `leanui:DataEntity`.
   - Disjointness Axiom: `leanui:ViewModelEntity ⊥ leanui:ViewEntity`.
   - Properties: `leanui:flowsTo` (transitive, inverse of `leanui:dependsOn`), `leanui:containsChild` (transitive, asymmetric, irreflexive, inverse of `leanui:childOf`), `leanui:verifies`, `leanui:triggers`.
2. **Engineering 2D/3D CAD Ontology (`cad:`)**:
   - Classes: `cad:DesignArtifact`, `cad:Layer`, `cad:BlockDefinition`, `cad:GeometricEntity`, `cad:Sketch2D`, `cad:Solid3D` (`cad:StructuralMember`, `cad:Fastener`), `cad:VoidCutout`, `cad:Enclosure`, `cad:Annotation` (`cad:Dimension`), `cad:BlockReference`.
   - Disjointness Axioms: `cad:Layer ⊥ cad:GeometricEntity`, `cad:Sketch2D ⊥ cad:Solid3D ⊥ cad:Annotation`.
   - Properties: `cad:onLayer` (functional), `cad:instanceOfBlock` (functional), `cad:partOf` ↔ `cad:hasPart` (transitive, irreflexive), `cad:matesWith` (symmetric, irreflexive), `cad:booleanOperandOf`, `cad:annotates`.
   - SHACL Constraints: Every CAD entity assigned to exactly 1 valid layer; every `cad:Solid3D` has `volumeMm3 > 0`; every `cad:BlockReference` resolves to an existing `cad:BlockDefinition`.

---

## Programmatic API, CLI & MCP Usage

### TypeScript API (`@leanui/core`)

```ts
import { PRESETS, analyzeSpecGraphOntology, queryKnowledgeGraph } from '@leanui/core';

const report = analyzeSpecGraphOntology(PRESETS.counter);
console.log(report.summary); // ✓ OWL/SHACL Consistent · 11 ind · explicit + inferred triples

const deps = queryKnowledgeGraph(report.graph, { predicate: 'leanui:dependsOn', includeInferred: true });
// Export W3C standards: report.rdfTurtle (.ttl), report.jsonLd (.jsonld), report.lean4OntologySpec (.lean)
```

### Terminal CLI (`leanui ontology`)

```bash
leanui ontology counter --ttl out/counter.ttl --jsonld out/counter.jsonld --lean out/counter-onto.lean
```

### MCP Tools (Rule 11 Parity · 125 Total)

- `leanui_ontology_analyze_graph(scope: "core_graph" | "cad")` — Run OWL 2 RL inference, SHACL validation, centrality & consistency checks on either the active LeanUI Core `SpecGraph` or the active 2D/3D CAD model.
- `leanui_ontology_query_and_export(scope, subject?, predicate?, object?, classIri?)` — Execute SPARQL-style triple pattern queries and export W3C RDF Turtle & JSON-LD.
