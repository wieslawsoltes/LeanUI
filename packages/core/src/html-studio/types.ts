/**
 * Dual-Mode HTML5 & Semantic Web Studio Core Types (Zero-DOM, Reusable across Browser, CLI & MCP).
 * Modeled after modern HTML Living Standard, WCAG 2.2 AA, CSP/XSS safety, OWL 2 RL & Lean 4.
 */
import type { OntologyAnalysisReport } from '../ontology/types.js';

export type HtmlTemplateId =
  | 'saas_landing_page'
  | 'semantic_docs_portal'
  | 'interactive_dashboard_app'
  | 'blank_html5';

export type HtmlViewportPreset = 'desktop' | 'tablet' | 'mobile';

export type HtmlTransformKind =
  | 'add_skip_link'
  | 'inject_csp_meta'
  | 'enforce_lazy_images'
  | 'minify_output'
  | 'inline_css';

export interface HtmlTransformFilter {
  id: string;
  kind: HtmlTransformKind;
  label: string;
  enabled: boolean;
}

export interface HtmlCssRule {
  id: string;
  selector: string;
  declarations: Record<string, string>;
}

export interface HtmlElementNode {
  id: string;
  tag: string;
  attrs: Record<string, string>;
  text?: string;
  children: HtmlElementNode[];
}

export interface HtmlHeadMeta {
  title: string;
  lang: string;
  charset: string;
  viewport: string;
  description: string;
  author: string;
}

export interface HtmlDocumentSnapshot {
  head: HtmlHeadMeta;
  root: HtmlElementNode;
  cssRules: HtmlCssRule[];
  transforms: HtmlTransformFilter[];
  selectedNodeId: string | null;
}

export interface HtmlDocument {
  id: string;
  doctype: string;
  head: HtmlHeadMeta;
  root: HtmlElementNode; // Represents <body>
  cssRules: HtmlCssRule[];
  transforms: HtmlTransformFilter[];
  selectedNodeId: string | null;
  viewport: HtmlViewportPreset;
  historyPast: HtmlDocumentSnapshot[];
  historyFuture: HtmlDocumentSnapshot[];
}

export interface HtmlDomStats {
  elementCount: number;
  landmarkCount: number;
  headingCount: number;
  interactiveCount: number;
  imageCount: number;
  formControlCount: number;
  cssRuleCount: number;
  maxDepth: number;
  htmlByteLength: number;
}

export interface HtmlTheoremResult {
  id: string;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
}

export interface HtmlVerificationReport {
  ok: boolean;
  provedCount: number;
  warningCount: number;
  errorCount: number;
  stats: HtmlDomStats;
  summary: string;
  theorems: HtmlTheoremResult[];
  ontology: OntologyAnalysisReport;
  lean4Spec: string;
}
