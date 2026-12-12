/**
 * Dual-Mode Microsoft Visio (.vsdx OPC/OpenXML) Diagramming Studio Core Types.
 * Zero-DOM, reusable across Browser Studio, Node CLI & MCP Server.
 */
import type { OntologyAnalysisReport } from '../ontology/types.js';

export type VisioMasterKind =
  | 'terminator'
  | 'process'
  | 'decision'
  | 'data_io'
  | 'database'
  | 'document'
  | 'subprocess'
  | 'cloud'
  | 'server'
  | 'service'
  | 'actor'
  | 'swimlane'
  | 'callout'
  | 'container_group';

export type VisioConnectorRouting = 'orthogonal' | 'straight' | 'curved';
export type VisioArrowHead = 'none' | 'arrow' | 'diamond' | 'circle';

export type VisioTemplateId =
  | 'order_fulfillment_bpmn'
  | 'cloud_microservices_arch'
  | 'org_chart_hierarchy'
  | 'blank_diagram';

export interface VisioLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  color: string;
}

export interface VisioShape {
  id: string;
  master: VisioMasterKind;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  textColor: string;
  layerId: string;
  shapeData: Record<string, string>;
}

export interface VisioConnector {
  id: string;
  fromShapeId: string;
  toShapeId: string;
  label?: string;
  routing: VisioConnectorRouting;
  endArrow: VisioArrowHead;
  startArrow?: VisioArrowHead;
  stroke: string;
  dashed?: boolean;
  layerId: string;
}

export interface VisioPage {
  id: string;
  name: string;
  width: number;
  height: number;
  background: string;
  shapes: VisioShape[];
  connectors: VisioConnector[];
}

export interface VisioDocumentSnapshot {
  pages: VisioPage[];
  layers: VisioLayer[];
  activePageIndex: number;
  selectedShapeId: string | null;
  selectedConnectorId: string | null;
}

export interface VisioDocument {
  id: string;
  title: string;
  author: string;
  createdAt: string;
  pages: VisioPage[];
  layers: VisioLayer[];
  activePageIndex: number;
  selectedShapeId: string | null;
  selectedConnectorId: string | null;
  showGrid: boolean;
  routingMode: VisioConnectorRouting;
  zoom: number;
  historyPast: VisioDocumentSnapshot[];
  historyFuture: VisioDocumentSnapshot[];
}

export interface VsdxBinaryInspection {
  valid: boolean;
  byteLength: number;
  entryCount: number;
  entries: string[];
  hasContentTypes: boolean;
  hasVisioDocumentXml: boolean;
  hasPagesXml: boolean;
  pageXmlCount: number;
  hasEmbeddedLeanUiManifest: boolean;
  warnings: string[];
}

export interface VisioDiagramStats {
  pageCount: number;
  shapeCount: number;
  connectorCount: number;
  decisionCount: number;
  swimlaneCount: number;
  layerCount: number;
  vsdxByteLength: number;
}

export interface VisioTheoremResult {
  id: string;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
}

export interface VisioVerificationReport {
  ok: boolean;
  provedCount: number;
  warningCount: number;
  errorCount: number;
  stats: VisioDiagramStats;
  summary: string;
  theorems: VisioTheoremResult[];
  ontology: OntologyAnalysisReport;
  lean4Spec: string;
}
