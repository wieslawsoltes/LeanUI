/**
 * LeanUI Reusable Dual-Mode Markdown Studio — Core Data Model (Zero DOM Dependencies)
 * CommonMark + GitHub-Flavored Markdown (GFM) + YAML Frontmatter + Callouts + Math + Mermaid
 * Dual-Mode (Procedural Graph <-> WYSIWYG / Raw Source Split) · Non-Destructive Transforms · Lean 4 + OWL Verified.
 */
import type { OntologyAnalysisReport } from '../ontology/types.js';

export type MarkdownCalloutKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION';
export type MarkdownTableAlign = 'left' | 'center' | 'right';
export type MarkdownEditorViewMode = 'wysiwyg' | 'source_split' | 'raw_source';

export interface MarkdownFrontmatter {
  title: string;
  author: string;
  date: string;
  version: string;
  tags: string[];
  draft: boolean;
  summary?: string;
}

export interface MarkdownBlockBase {
  id: string;
  locked?: boolean;
  isDraftOnly?: boolean;
}

export interface MarkdownHeadingBlock extends MarkdownBlockBase {
  kind: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  slug: string;
}

export interface MarkdownParagraphBlock extends MarkdownBlockBase {
  kind: 'paragraph';
  text: string;
}

export interface MarkdownCodeFenceBlock extends MarkdownBlockBase {
  kind: 'code_fence';
  language: string;
  code: string;
  filename?: string;
}

export interface MarkdownBlockquoteBlock extends MarkdownBlockBase {
  kind: 'blockquote';
  text: string;
  callout?: MarkdownCalloutKind;
}

export interface MarkdownListItem {
  text: string;
  /** undefined = standard bullet/ordered item; boolean = GFM task checkbox */
  checked?: boolean;
}

export interface MarkdownListBlock extends MarkdownBlockBase {
  kind: 'list';
  ordered: boolean;
  items: MarkdownListItem[];
}

export interface MarkdownTableBlock extends MarkdownBlockBase {
  kind: 'table';
  headers: string[];
  alignments: MarkdownTableAlign[];
  rows: string[][];
}

export interface MarkdownMermaidBlock extends MarkdownBlockBase {
  kind: 'mermaid';
  diagramType: string;
  code: string;
}

export interface MarkdownMathBlock extends MarkdownBlockBase {
  kind: 'math_block';
  latex: string;
}

export interface MarkdownImageBlock extends MarkdownBlockBase {
  kind: 'image';
  alt: string;
  url: string;
  caption?: string;
}

export interface MarkdownThematicBreakBlock extends MarkdownBlockBase {
  kind: 'thematic_break';
}

export interface MarkdownFootnoteDefBlock extends MarkdownBlockBase {
  kind: 'footnote_def';
  label: string;
  text: string;
}

export type MarkdownBlock =
  | MarkdownHeadingBlock
  | MarkdownParagraphBlock
  | MarkdownCodeFenceBlock
  | MarkdownBlockquoteBlock
  | MarkdownListBlock
  | MarkdownTableBlock
  | MarkdownMermaidBlock
  | MarkdownMathBlock
  | MarkdownImageBlock
  | MarkdownThematicBreakBlock
  | MarkdownFootnoteDefBlock;

export type MarkdownTransformKind =
  | 'auto_toc'
  | 'number_headings'
  | 'reading_time_banner'
  | 'strip_drafts'
  | 'link_footer_index';

export interface MarkdownTransform {
  id: string;
  kind: MarkdownTransformKind;
  name: string;
  enabled: boolean;
}

export type MarkdownTemplateId =
  | 'architecture_rfc'
  | 'api_reference_doc'
  | 'release_changelog'
  | 'blank_markdown';

export type MarkdownToolId =
  | 'select'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'paragraph'
  | 'code_fence'
  | 'callout'
  | 'checklist'
  | 'table'
  | 'mermaid'
  | 'math_block'
  | 'image'
  | 'thematic_break'
  | 'footnote_def';

export interface MarkdownDocumentSnapshot {
  label: string;
  timestamp: number;
  frontmatter: MarkdownFrontmatter;
  blocks: MarkdownBlock[];
  transforms: MarkdownTransform[];
  selectedBlockIds: string[];
}

export interface MarkdownDocument {
  id: string;
  frontmatter: MarkdownFrontmatter;
  blocks: MarkdownBlock[];
  transforms: MarkdownTransform[];
  selectedBlockIds: string[];
  viewMode: MarkdownEditorViewMode;
  historyPast: MarkdownDocumentSnapshot[];
  historyFuture: MarkdownDocumentSnapshot[];
}

export interface MarkdownStats {
  wordCount: number;
  charCount: number;
  readingTimeMin: number;
  headingCount: number;
  codeBlockCount: number;
  tableCount: number;
  imageCount: number;
  taskTotal: number;
  taskCompleted: number;
  linkCount: number;
  footnoteCount: number;
}

export interface MarkdownTheoremResult {
  id: string;
  title: string;
  formula: string;
  status: 'proved' | 'warning' | 'failed';
  detail: string;
}

export interface MarkdownVerificationReport {
  ok: boolean;
  provedCount: number;
  warningCount: number;
  errorCount: number;
  stats: MarkdownStats;
  summary: string;
  theorems: MarkdownTheoremResult[];
  ontology: OntologyAnalysisReport;
  lean4Spec: string;
}
