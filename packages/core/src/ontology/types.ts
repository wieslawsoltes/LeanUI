/**
 * Reusable Graph-Based Semantic & Ontology Analysis Engine (OWL 2 / RDFS / SHACL / RDF)
 * Works seamlessly across the ENTIRE LeanUI Core Graph (`SpecGraph`), CAD 2D/3D Models,
 * Vector/Raster DAGs, and custom Domain Ontologies. Zero DOM dependencies!
 */

export type OntologyDomain = 'core_graph' | 'cad' | 'viewmodel' | 'view' | 'verification' | 'data' | 'custom';

export type OntologyPropertyCharacteristic =
  | 'functional'
  | 'inverse_functional'
  | 'transitive'
  | 'symmetric'
  | 'asymmetric'
  | 'irreflexive';

export interface OntologyClass {
  iri: string;
  label: string;
  description: string;
  domain: OntologyDomain;
  superClasses: string[];
  disjointWith?: string[];
}

export interface OntologyProperty {
  iri: string;
  label: string;
  domainClass: string;
  rangeClass: string;
  characteristics: OntologyPropertyCharacteristic[];
  inverseOf?: string;
}

export interface SemanticIndividual {
  id: string;
  iri: string;
  label: string;
  directTypes: string[];
  inferredTypes: string[];
  attributes: Record<string, string | number | boolean>;
  sourceNodeId?: string;
}

export interface OntologyTriple {
  subject: string;
  predicate: string;
  object: string;
  inferred: boolean;
  rule?: string;
}

export interface ShaclShapeConstraint {
  id: string;
  name: string;
  targetClass: string;
  description: string;
  severity: 'error' | 'warning';
  requiredPredicate?: string;
  minCount?: number;
  maxCount?: number;
  numericAttr?: string;
  minVal?: number;
  maxVal?: number;
}

export interface OntologyValidationViolation {
  shapeId: string;
  shapeName: string;
  focusNode: string;
  focusLabel: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface KnowledgeGraph {
  id: string;
  title: string;
  baseIri: string;
  classes: OntologyClass[];
  properties: OntologyProperty[];
  individuals: SemanticIndividual[];
  triples: OntologyTriple[];
  shapes: ShaclShapeConstraint[];
}

export interface SemanticQuery {
  subject?: string;
  predicate?: string;
  object?: string;
  classIri?: string;
  includeInferred?: boolean;
}

export interface OntologyClassMetric {
  iri: string;
  label: string;
  directCount: number;
  inferredCount: number;
}

export interface SemanticCentralityMetric {
  id: string;
  iri: string;
  label: string;
  inDegree: number;
  outDegree: number;
  degree: number;
}

export interface OntologyAnalysisReport {
  graph: KnowledgeGraph;
  explicitTripleCount: number;
  inferredTripleCount: number;
  totalTripleCount: number;
  individualCount: number;
  classCount: number;
  consistencyOk: boolean;
  contradictions: string[];
  violations: OntologyValidationViolation[];
  errorViolationCount: number;
  warningViolationCount: number;
  classMetrics: OntologyClassMetric[];
  topCentralIndividuals: SemanticCentralityMetric[];
  rdfTurtle: string;
  jsonLd: string;
  lean4OntologySpec: string;
  summary: string;
}
