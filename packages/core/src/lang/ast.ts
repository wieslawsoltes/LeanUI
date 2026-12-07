/**
 * LeanUI Graph Language (`.lui`) Abstract Syntax Tree, Source Spans & Diagnostics.
 *
 * Designed for 100% lossless bidirectional synchronization with `SpecGraph`
 * across all 246 NodeKinds (ViewModel, View, Lean 4 Proofs, Tier-0 Atomics,
 * Design, Testing, Shaders, Matrix/DynSys, DCS/SCADA, Media, Office, DB, OS).
 */

export interface LuiPosition {
  /** 0-based line index (LSP compatible). */
  line: number;
  /** 0-based UTF-16 column index (LSP compatible). */
  character: number;
  /** 0-based absolute character offset into source string. */
  offset: number;
}

export interface LuiSpan {
  start: LuiPosition;
  end: LuiPosition;
}

export type LuiTokenKind =
  | 'keyword'
  | 'ident'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'decorator'
  | 'arrow'
  | 'assign'
  | 'colon'
  | 'comma'
  | 'dot'
  | 'lbrace'
  | 'rbrace'
  | 'lbracket'
  | 'rbracket'
  | 'lparen'
  | 'rparen'
  | 'comment'
  | 'eof'
  | 'unknown';

export interface LuiToken {
  kind: LuiTokenKind;
  value: string;
  raw: string;
  span: LuiSpan;
}

export type LuiDiagnosticSeverity = 'error' | 'warning' | 'info' | 'hint';

export type LuiDiagnosticCode =
  | 'LUI001' // Lexical error (unterminated string/comment/invalid char)
  | 'LUI002' // Syntax error (unexpected token / missing delimiter)
  | 'LUI003' // Unknown NodeKind (not one of the 246 registered LeanUI NodeKinds)
  | 'LUI004' // Duplicate node or edge ID
  | 'LUI005' // Unresolved wire endpoint node ID/name
  | 'LUI006' // Incompatible wire port types (PortType mismatch)
  | 'LUI007' // Unknown port ID on node
  | 'LUI008' // Atomic backing / Rule 8 stratification note
  | 'LUI009' // Unused / disconnected state or computed node hint
  | 'LUI010' // Invariant or expression syntax error
  | 'LUI011' // Self-loop dataflow wire warning
  | 'LUI012'; // GraphIR / Lean 4 proof obligation issue

export interface LuiDiagnostic {
  code: LuiDiagnosticCode;
  severity: LuiDiagnosticSeverity;
  message: string;
  span: LuiSpan;
  nodeId?: string;
  edgeId?: string;
  quickFixHint?: string;
}

export type LuiValueAst =
  | { kind: 'string'; value: string; span: LuiSpan }
  | { kind: 'number'; value: number; span: LuiSpan }
  | { kind: 'boolean'; value: boolean; span: LuiSpan }
  | { kind: 'null'; value: null; span: LuiSpan }
  | { kind: 'ident'; value: string; span: LuiSpan }
  | { kind: 'array'; items: LuiValueAst[]; span: LuiSpan }
  | { kind: 'object'; entries: Array<{ key: string; keySpan: LuiSpan; value: LuiValueAst; span: LuiSpan }>; span: LuiSpan };

export interface LuiAnnotationAst {
  /** Annotation name without `@`: `id`, `pos` (from `@(x, y)`), `size`, `cat`, `group`, etc. */
  name: string;
  args: LuiValueAst[];
  span: LuiSpan;
}

export interface LuiPropAst {
  key: string;
  keySpan: LuiSpan;
  value: LuiValueAst;
  span: LuiSpan;
}

export type LuiDeclForm =
  | 'state'
  | 'computed'
  | 'predicate'
  | 'action'
  | 'invariant'
  | 'proof_rule'
  | 'lean_type'
  | 'lean_def'
  | 'lean_theorem'
  | 'view'
  | 'atomic'
  | 'node';

export interface LuiNodeDeclAst {
  declForm: LuiDeclForm;
  /** Resolved NodeKind string (e.g. 'state', 'button', 'atom_add', 'lean_theorem', ...). */
  nodeKind: string;
  nodeKindSpan: LuiSpan;
  /** Human-readable node name. */
  name: string;
  nameSpan: LuiSpan;
  /** Optional shorthand type annotation (`state count : Nat = 0`). */
  typeAnnotation?: string;
  typeSpan?: LuiSpan;
  /** Optional shorthand value/expr (`= 0` or `= count * 2`). */
  shorthandExpr?: string;
  shorthandValue?: LuiValueAst;
  /** Key/value property declarations inside `{ ... }`. */
  props: LuiPropAst[];
  /** Trailing annotations: `@id(...)`, `@(x, y)`, `@size(w, h)`, `@cat(...)`. */
  annotations: LuiAnnotationAst[];
  span: LuiSpan;
}

export interface LuiWireDeclAst {
  fromNodeRef: string;
  fromNodeSpan: LuiSpan;
  fromPort: string;
  fromPortSpan: LuiSpan;
  toNodeRef: string;
  toNodeSpan: LuiSpan;
  toPort: string;
  toPortSpan: LuiSpan;
  annotations: LuiAnnotationAst[];
  span: LuiSpan;
}

export interface LuiProgramAst {
  title: string;
  titleSpan: LuiSpan;
  headerComments: string[];
  nodes: LuiNodeDeclAst[];
  wires: LuiWireDeclAst[];
  /** Optional graph-level extra metadata (`@meta(...)` or `meta { ... }`). */
  metaProps: LuiPropAst[];
  diagnostics: LuiDiagnostic[];
  span: LuiSpan;
}

export const LUI_KEYWORDS = new Set([
  'graph',
  'meta',
  'state',
  'computed',
  'predicate',
  'action',
  'invariant',
  'proof_rule',
  'lean_type',
  'lean_def',
  'lean_theorem',
  'view',
  'atomic',
  'node',
  'wire',
  'true',
  'false',
  'null'
]);

export function makePos(line: number, character: number, offset: number): LuiPosition {
  return { line, character, offset };
}

export function makeSpan(start: LuiPosition, end: LuiPosition): LuiSpan {
  return { start, end };
}

export function pointInSpan(pos: { line: number; character: number }, span: LuiSpan): boolean {
  if (pos.line < span.start.line || pos.line > span.end.line) return false;
  if (pos.line === span.start.line && pos.character < span.start.character) return false;
  if (pos.line === span.end.line && pos.character > span.end.character) return false;
  return true;
}
