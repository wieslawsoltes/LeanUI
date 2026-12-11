/**
 * Isomorphic LSP 3.17 Language Service Engine for the LeanUI Graph Language (`.lui`).
 *
 * Powers BOTH:
 *   1. LeanUI Studio's built-in SOTA Bidirectional Code Editor (zero latency in browser)
 *   2. The standalone `@leanui/lsp-server` STDIO/JSON-RPC 2.0 server reusable in
 *      VS Code, Cursor, Neovim, Helix, Zed, Emacs, and Sublime Text!
 */
import type { NodeKind } from '../types.js';
import { ALL_NODE_KINDS, NODE_FEATURE_CATALOG } from '../codegen-semantics/index.js';
import { TIER0_ATOMIC_NODE_KINDS } from '../atomic/index.js';
import { createDefaultNode, findPortDef, getNodePorts, isPortCompatible } from '../graph/index.js';
import { lowerSpecGraphToGraphIr } from '../llvm/graph-ir.js';
import { escapeHtml } from '../utils.js';
import {
  invertBooleanExprAst,
  renameIdentInExprAst,
  renameIdentInTemplateText,
  simplifyExprAst
} from '../refactoring/expr-ast-rewriter.js';
import { renameLean4Identifier } from '../refactoring/lean4-ast.js';
import { pointInSpan, type LuiDiagnostic, type LuiSpan } from './ast.js';
import { compileLuiToSpecGraph, formatLuiSource } from './compiler.js';
import { computeLineStarts, positionToOffset, tokenizeLui } from './lexer.js';
import { printSpecGraphToLui } from './printer.js';

/* =========================================================================
 * LSP 3.17 STANDARD DATA TYPES (ZERO EXTERNAL DEPENDENCIES)
 * ========================================================================= */

export interface LspPosition {
  line: number;
  character: number;
}

export interface LspRange {
  start: LspPosition;
  end: LspPosition;
}

export interface LspLocation {
  uri: string;
  range: LspRange;
}

export interface LspDiagnostic {
  range: LspRange;
  severity: 1 | 2 | 3 | 4; // 1=Error, 2=Warning, 3=Info, 4=Hint
  code: string;
  source: 'leanui-lui';
  message: string;
  data?: { nodeId?: string; edgeId?: string; quickFixHint?: string };
}

export interface LspCompletionItem {
  label: string;
  kind: number; // LSP CompletionItemKind (14=Keyword, 7=Class/NodeKind, 5=Field/Port, 6=Variable/Node, 15=Snippet)
  detail?: string;
  documentation?: { kind: 'markdown'; value: string };
  insertText?: string;
  sortText?: string;
}

export interface LspHover {
  contents: { kind: 'markdown'; value: string };
  range?: LspRange;
}

export interface LspDocumentSymbol {
  name: string;
  detail?: string;
  kind: number; // LSP SymbolKind (2=Module, 5=Class, 12=Function, 13=Variable, 23=Struct, 8=Field)
  range: LspRange;
  selectionRange: LspRange;
  children?: LspDocumentSymbol[];
}

export interface LspInlayHint {
  position: LspPosition;
  label: string;
  kind: 1 | 2; // 1=Type, 2=Parameter
  paddingLeft?: boolean;
  paddingRight?: boolean;
  tooltip?: string;
}

export interface LspTextEdit {
  range: LspRange;
  newText: string;
}

export interface LspCodeAction {
  title: string;
  kind: 'quickfix' | 'refactor' | 'refactor.extract' | 'refactor.inline' | 'refactor.rewrite' | 'source.organizeImports' | 'source.format';
  diagnostics?: LspDiagnostic[];
  edit?: { changes: Record<string, LspTextEdit[]> };
  command?: { title: string; command: string; arguments?: unknown[] };
}

export interface LspFoldingRange {
  startLine: number;
  endLine: number;
  kind?: 'comment' | 'region';
}

export interface LspCodeLens {
  range: LspRange;
  command: { title: string; command: string; arguments?: unknown[] };
}

export const LUI_SEMANTIC_TOKEN_TYPES = [
  'keyword',
  'type',
  'variable',
  'property',
  'function',
  'operator',
  'string',
  'number',
  'comment',
  'decorator',
  'struct'
] as const;

export const LUI_SEMANTIC_TOKEN_MODIFIERS = [
  'declaration',
  'readonly',
  'defaultLibrary'
] as const;

function spanToRange(span: LuiSpan): LspRange {
  return {
    start: { line: span.start.line, character: span.start.character },
    end: { line: span.end.line, character: span.end.character }
  };
}

function diagToLsp(d: LuiDiagnostic): LspDiagnostic {
  const severity: 1 | 2 | 3 | 4 =
    d.severity === 'error' ? 1 : d.severity === 'warning' ? 2 : d.severity === 'info' ? 3 : 4;
  return {
    range: spanToRange(d.span),
    severity,
    code: d.code,
    source: 'leanui-lui',
    message: d.message,
    data: { nodeId: d.nodeId, edgeId: d.edgeId, quickFixHint: d.quickFixHint }
  };
}

/* =========================================================================
 * 1. DIAGNOSTICS
 * ========================================================================= */

export function getLuiDiagnostics(source: string): LspDiagnostic[] {
  const compiled = compileLuiToSpecGraph(source);
  return compiled.diagnostics.map(diagToLsp);
}

/* =========================================================================
 * 2. LSP 3.17 SEMANTIC TOKENS & SYNTAX HIGHLIGHTER
 * ========================================================================= */

const TOKEN_TYPE_IDX: Record<string, number> = Object.fromEntries(
  LUI_SEMANTIC_TOKEN_TYPES.map((t, idx) => [t, idx])
);

const ALL_KIND_SET = new Set<string>(ALL_NODE_KINDS);

export function getLuiSemanticTokens(source: string): { data: number[] } {
  const lex = tokenizeLui(source);
  const items: Array<{ line: number; char: number; len: number; typeIdx: number; modBits: number }> = [];

  for (const c of lex.comments) {
    if (c.span.start.line === c.span.end.line) {
      items.push({
        line: c.span.start.line,
        char: c.span.start.character,
        len: Math.max(1, c.raw.length),
        typeIdx: TOKEN_TYPE_IDX.comment,
        modBits: 0
      });
    }
  }

  for (let i = 0; i < lex.tokens.length; i++) {
    const t = lex.tokens[i];
    if (t.kind === 'eof') break;
    if (t.span.start.line !== t.span.end.line) continue;
    const len = Math.max(1, t.span.end.character - t.span.start.character);
    let typeIdx = -1;
    let modBits = 0;

    if (t.kind === 'keyword') {
      typeIdx = TOKEN_TYPE_IDX.keyword;
    } else if (t.kind === 'decorator') {
      typeIdx = TOKEN_TYPE_IDX.decorator;
    } else if (t.kind === 'string') {
      typeIdx = TOKEN_TYPE_IDX.string;
    } else if (t.kind === 'number') {
      typeIdx = TOKEN_TYPE_IDX.number;
    } else if (t.kind === 'boolean' || t.kind === 'null') {
      typeIdx = TOKEN_TYPE_IDX.keyword;
    } else if (t.kind === 'arrow' || t.kind === 'assign') {
      typeIdx = TOKEN_TYPE_IDX.operator;
    } else if (t.kind === 'ident') {
      const prev = lex.tokens[i - 1];
      const next = lex.tokens[i + 1];
      if (ALL_KIND_SET.has(t.value) && prev && (prev.value === 'view' || prev.value === 'atomic' || prev.value === 'node')) {
        typeIdx = TOKEN_TYPE_IDX.type;
        modBits = 4; // defaultLibrary
      } else if (next && next.kind === 'colon' && prev && prev.kind !== 'keyword') {
        typeIdx = TOKEN_TYPE_IDX.property;
      } else if (prev && prev.kind === 'dot') {
        typeIdx = TOKEN_TYPE_IDX.property;
      } else if (prev && prev.kind === 'keyword' && ['graph', 'lean_type', 'view', 'atomic', 'node'].includes(prev.value)) {
        typeIdx = TOKEN_TYPE_IDX.struct;
        modBits = 1; // declaration
      } else if (prev && prev.kind === 'keyword' && ['action', 'lean_def', 'lean_theorem', 'proof_rule'].includes(prev.value)) {
        typeIdx = TOKEN_TYPE_IDX.function;
        modBits = 1; // declaration
      } else if (t.value === 'Nat' || t.value === 'Int' || t.value === 'Bool' || t.value === 'String') {
        typeIdx = TOKEN_TYPE_IDX.type;
        modBits = 4;
      } else {
        typeIdx = TOKEN_TYPE_IDX.variable;
      }
    }

    if (typeIdx >= 0) {
      items.push({ line: t.span.start.line, char: t.span.start.character, len, typeIdx, modBits });
    }
  }

  items.sort((a, b) => (a.line !== b.line ? a.line - b.line : a.char - b.char));

  const data: number[] = [];
  let prevLine = 0;
  let prevChar = 0;
  for (const it of items) {
    const dLine = it.line - prevLine;
    const dChar = dLine === 0 ? it.char - prevChar : it.char;
    data.push(dLine, dChar, it.len, it.typeIdx, it.modBits);
    prevLine = it.line;
    prevChar = it.char;
  }
  return { data };
}

/** Fast zero-dependency HTML syntax highlighter for `.lui` lines (used in Studio editor overlay & docs). */
export function highlightLuiLine(line: string): string {
  if (!line) return '';
  const lex = tokenizeLui(line);
  const all: Array<{ start: number; end: number; cls: string }> = [];

  for (const c of lex.comments) {
    all.push({ start: c.span.start.offset, end: c.span.end.offset, cls: 'lui-tok-cm' });
  }
  for (let i = 0; i < lex.tokens.length; i++) {
    const t = lex.tokens[i];
    if (t.kind === 'eof') break;
    const prev = lex.tokens[i - 1];
    const next = lex.tokens[i + 1];
    let cls = '';
    if (t.kind === 'keyword' || t.kind === 'boolean' || t.kind === 'null') cls = 'lui-tok-kw';
    else if (t.kind === 'decorator') cls = 'lui-tok-dec';
    else if (t.kind === 'string') cls = 'lui-tok-str';
    else if (t.kind === 'number') cls = 'lui-tok-num';
    else if (t.kind === 'arrow' || t.kind === 'assign') cls = 'lui-tok-op';
    else if (t.kind === 'ident') {
      if (ALL_KIND_SET.has(t.value) && prev && ['view', 'atomic', 'node'].includes(prev.value)) cls = 'lui-tok-ty';
      else if (t.value === 'Nat' || t.value === 'Int' || t.value === 'Bool' || t.value === 'String') cls = 'lui-tok-ty';
      else if (prev && prev.kind === 'dot') cls = 'lui-tok-prop';
      else if (next && next.kind === 'colon' && prev && prev.kind !== 'keyword') cls = 'lui-tok-prop';
      else if (prev && prev.kind === 'keyword') cls = 'lui-tok-fn';
      else cls = 'lui-tok-id';
    }
    if (cls) all.push({ start: t.span.start.offset, end: t.span.end.offset, cls });
  }

  all.sort((a, b) => a.start - b.start);
  let html = '';
  let cursor = 0;
  for (const seg of all) {
    if (seg.start < cursor) continue;
    if (seg.start > cursor) html += escapeHtml(line.slice(cursor, seg.start));
    html += `<span class="${seg.cls}">${escapeHtml(line.slice(seg.start, seg.end))}</span>`;
    cursor = seg.end;
  }
  if (cursor < line.length) html += escapeHtml(line.slice(cursor));
  return html;
}

/* =========================================================================
 * 3. CONTEXT-AWARE INTELLISENSE COMPLETIONS (ALL 246 KINDS + LIVE PORTS)
 * ========================================================================= */

const TOP_LEVEL_COMPLETIONS: LspCompletionItem[] = [
  { label: 'state', kind: 14, detail: 'ViewModel State Variable', insertText: 'state count : Nat = 0', documentation: { kind: 'markdown', value: 'Declare a typed reactive ViewModel state variable verified by Lean 4.' } },
  { label: 'computed', kind: 14, detail: 'Pure Derived ViewModel Computation', insertText: 'computed total : Nat = count * 2', documentation: { kind: 'markdown', value: 'Declare a pure DAG computed expression with automatic Lean 4 translation.' } },
  { label: 'predicate', kind: 14, detail: 'Boolean Guard / Condition', insertText: 'predicate canSubmit = count > 0', documentation: { kind: 'markdown', value: 'Declare a reusable Boolean predicate node.' } },
  { label: 'action', kind: 14, detail: 'State Transition Action', insertText: 'action Increment {\n    expr: "count = count + 1"\n  }', documentation: { kind: 'markdown', value: 'Declare an atomic simultaneous-assignment state transition.' } },
  { label: 'invariant', kind: 14, detail: 'Formal Safety Invariant (Lean 4)', insertText: 'invariant withinBounds = count <= 100', documentation: { kind: 'markdown', value: 'Declare a mathematical invariant proved across initial state and every action in Lean 4.' } },
  { label: 'proof_rule', kind: 14, detail: 'Hoare Triple / Custom Proof Rule', insertText: 'proof_rule hoare_step {\n    ruleKind: "transition"\n    targetActionName: "Increment"\n    preconditionExpr: "count < 100"\n    expr: "count <= 100"\n  }' },
  { label: 'lean_type', kind: 14, detail: 'First-Class Lean 4 Inductive / Structure', insertText: 'lean_type Phase {\n    declKind: "inductive"\n    body: "| idle\\n| running"\n    derivingList: "Repr, BEq, DecidableEq"\n  }' },
  { label: 'lean_def', kind: 14, detail: 'First-Class Lean 4 Pure Function', insertText: 'lean_def clampNat {\n    params: "(x maxV : Nat)"\n    returnType: "Nat"\n    body: "if x ≤ maxV then x else maxV"\n  }' },
  { label: 'lean_theorem', kind: 14, detail: 'First-Class Lean 4 Machine-Checked Theorem', insertText: 'lean_theorem step_safe {\n    params: "(x : Nat)"\n    statement: "x + 0 = x"\n    tactics: "omega"\n  }' },
  { label: 'view', kind: 14, detail: 'Declarative UI View Node', insertText: 'view button SubmitBtn {\n    label: "Submit"\n    variant: "primary"\n  }' },
  { label: 'atomic', kind: 14, detail: 'Tier-0 Atomic Primitive Node', insertText: 'atomic atom_add SumGate {}' },
  { label: 'node', kind: 14, detail: 'Any Registered LeanUI NodeKind (246 kinds)', insertText: 'node text LabelNode {\n    staticText: "Hello"\n  }' },
  { label: 'wire', kind: 14, detail: 'Typed Port-to-Port Wire', insertText: 'wire fromNode.val -> toNode.in' }
];

export function getLuiCompletions(source: string, position: LspPosition): LspCompletionItem[] {
  const compiled = compileLuiToSpecGraph(source);
  const lineStarts = computeLineStarts(source);
  const offset = positionToOffset(lineStarts, position.line, position.character, source.length);
  const lineStart = lineStarts[Math.min(position.line, lineStarts.length - 1)] ?? 0;
  const linePrefix = source.slice(lineStart, offset);

  // Case 1: Port completion after `<nodeRef>.` inside a `wire` line
  const wirePortMatch = linePrefix.match(/\bwire\s+(?:([A-Za-z0-9_$-]+)\.([A-Za-z0-9_$-]*)\s*->\s*)?([A-Za-z0-9_$-]+)\.([A-Za-z0-9_$-]*)$/);
  if (wirePortMatch) {
    const isTarget = Boolean(wirePortMatch[1]);
    const refName = wirePortMatch[3];
    const targetNode = compiled.graph.nodes.find((n) => n.id === refName || n.name === refName);
    if (targetNode) {
      const ports = getNodePorts(targetNode);
      const list = isTarget ? ports.inputs : ports.outputs;
      // If completing target port, filter/rank by compatibility with source port!
      let srcOutDef: ReturnType<typeof findPortDef> | undefined;
      if (isTarget) {
        const srcNode = compiled.graph.nodes.find((n) => n.id === wirePortMatch[1] || n.name === wirePortMatch[1]);
        if (srcNode) srcOutDef = findPortDef(srcNode, wirePortMatch[2], 'out');
      }
      return list.map((p) => {
        const compat = !srcOutDef || isPortCompatible(srcOutDef, p);
        return {
          label: p.id,
          kind: 5,
          detail: `${p.portType}${compat ? ' ✓' : ' (incompatible)'}`,
          sortText: `${compat ? '0' : '1'}_${p.id}`,
          documentation: {
            kind: 'markdown',
            value: `**Port \`${p.id}\`** (${p.label}) — Type \`${p.portType}\`${p.accepts ? ` (accepts: \`${p.accepts.join(' | ')}\`)` : ''}`
          }
        };
      });
    }
  }

  // Case 2: Node reference completion right after `wire ` or `-> `
  if (/\bwire\s+[A-Za-z0-9_$-]*$/.test(linePrefix) || /->\s*[A-Za-z0-9_$-]*$/.test(linePrefix)) {
    return compiled.graph.nodes.map((n) => ({
      label: n.id,
      kind: 6,
      detail: `${n.kind} (${n.name})`,
      documentation: {
        kind: 'markdown',
        value: `Node **\`${n.name}\`** (\`${n.id}\`, kind \`${n.kind}\`)\n\nOutputs: ${getNodePorts(n).outputs.map((p) => `\`${p.id}:${p.portType}\``).join(', ') || 'none'}\n\nInputs: ${getNodePorts(n).inputs.map((p) => `\`${p.id}:${p.portType}\``).join(', ') || 'none'}`
      }
    }));
  }

  // Case 3: NodeKind completion right after `view `, `atomic `, or `node `
  const kindPrefixMatch = linePrefix.match(/\b(view|atomic|node)\s+[A-Za-z0-9_]*$/);
  if (kindPrefixMatch) {
    const mode = kindPrefixMatch[1];
    return ALL_NODE_KINDS.filter((k) => {
      if (mode === 'atomic') return TIER0_ATOMIC_NODE_KINDS.has(k);
      if (mode === 'view') {
        const meta = NODE_FEATURE_CATALOG[k];
        return Boolean(meta?.isView);
      }
      return true;
    }).map((k) => {
      const meta = NODE_FEATURE_CATALOG[k];
      const tier = TIER0_ATOMIC_NODE_KINDS.has(k) ? 'Tier-0 Atomic' : `Tier-${meta?.tier ?? 1} Atomic-Backed`;
      return {
        label: k,
        kind: 7,
        detail: `${meta?.domain ?? 'node'} · ${tier}`,
        documentation: {
          kind: 'markdown',
          value: `**\`${k}\`** (${tier})\n\nDomain: \`${meta?.domain ?? 'core'}\` · Subsystem: \`${meta?.codegenSubsystem ?? 'core'}\``
        }
      };
    });
  }

  // Case 4: Type completion after `state x : ` or `computed y : `
  if (/\b(?:state|computed)\s+\S+\s*:\s*[A-Za-z0-9_]*$/.test(linePrefix)) {
    return [
      { label: 'Nat', kind: 7, detail: 'Lean 4 Natural Number (≥ 0)' },
      { label: 'Int', kind: 7, detail: 'Lean 4 Signed Integer' },
      { label: 'Bool', kind: 7, detail: 'Lean 4 Boolean' },
      { label: 'String', kind: 7, detail: 'Lean 4 UTF-8 String' }
    ];
  }

  // Case 5: Property key completion inside a node `{ ... }` block
  const enclosingNode = compiled.ast.nodes.find((nd) => pointInSpan(position, nd.span));
  if (enclosingNode && compiled.graph.nodes.some((n) => n.kind === enclosingNode.nodeKind)) {
    try {
      const defObj = createDefaultNode(enclosingNode.nodeKind as NodeKind, 0, 0, 0) as unknown as Record<string, unknown>;
      const existing = new Set(enclosingNode.props.map((p) => p.key));
      const reserved = new Set(['id', 'kind', 'category', 'name', 'x', 'y', 'width', 'height']);
      return Object.entries(defObj)
        .filter(([k]) => !reserved.has(k) && !existing.has(k))
        .map(([k, v]) => ({
          label: k,
          kind: 5,
          detail: `default: ${JSON.stringify(v)}`,
          insertText: `${k}: ${typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v)}`
        }));
    } catch {
      // fall through
    }
  }

  // Default: Top-level language keywords + decorators
  return [
    ...TOP_LEVEL_COMPLETIONS,
    { label: '@id', kind: 14, detail: 'Explicit stable node/wire ID', insertText: '@id(my_node)' },
    { label: '@size', kind: 14, detail: 'Explicit canvas node width/height', insertText: '@size(240, 120)' }
  ];
}

/* =========================================================================
 * 4. HOVER, GO-TO-DEFINITION, REFERENCES & WORKSPACE RENAME
 * ========================================================================= */

export function getLuiHover(source: string, position: LspPosition): LspHover | null {
  const compiled = compileLuiToSpecGraph(source);
  const graphIr = lowerSpecGraphToGraphIr(compiled.graph);
  const irNodeMap = new Map(graphIr.nodes.map((n) => [n.id, n]));

  // Hover on a wire declaration or endpoint
  for (const w of compiled.ast.wires) {
    if (!pointInSpan(position, w.span)) continue;
    const srcNode = compiled.graph.nodes.find((n) => n.id === w.fromNodeRef || n.name === w.fromNodeRef);
    const dstNode = compiled.graph.nodes.find((n) => n.id === w.toNodeRef || n.name === w.toNodeRef);
    const outDef = srcNode ? findPortDef(srcNode, w.fromPort, 'out') : undefined;
    const inDef = dstNode ? findPortDef(dstNode, w.toPort, 'in') : undefined;
    const compat = Boolean(outDef && inDef && isPortCompatible(outDef, inDef));
    return {
      range: spanToRange(w.span),
      contents: {
        kind: 'markdown',
        value: [
          `### Wire \`${w.fromNodeRef}.${w.fromPort} -> ${w.toNodeRef}.${w.toPort}\``,
          `- **Source**: \`${srcNode?.name ?? w.fromNodeRef}\` (\`${srcNode?.kind ?? '?'}\`) · output port \`${w.fromPort}\` : \`${outDef?.portType ?? 'unknown'}\``,
          `- **Target**: \`${dstNode?.name ?? w.toNodeRef}\` (\`${dstNode?.kind ?? '?'}\`) · input port \`${w.toPort}\` : \`${inDef?.portType ?? 'unknown'}\``,
          `- **Port Type Soundness**: ${compat ? '✓ Compatible (Lean 4 proved)' : '✗ Type Mismatch / Unknown Port'}`
        ].join('\n')
      }
    };
  }

  // Hover on a node declaration
  for (let i = 0; i < compiled.ast.nodes.length; i++) {
    const decl = compiled.ast.nodes[i];
    if (!pointInSpan(position, decl.span)) continue;
    const gNode = compiled.graph.nodes[i];
    if (!gNode) continue;
    const ports = getNodePorts(gNode);
    const meta = NODE_FEATURE_CATALOG[gNode.kind];
    const irNode = irNodeMap.get(gNode.id);
    const tier = TIER0_ATOMIC_NODE_KINDS.has(gNode.kind) ? 'Tier-0 Atomic Primitive' : 'Atomic-Backed Complex Block (Rule 8)';

    return {
      range: spanToRange(decl.nameSpan),
      contents: {
        kind: 'markdown',
        value: [
          `### \`${gNode.kind}\` **${gNode.name}** (\`@id(${gNode.id})\`)`,
          meta ? `Domain: \`${meta.domain}\` · Subsystem: \`${meta.codegenSubsystem}\`\n` : '',
          `- **Stratification**: ${tier}`,
          `- **GraphIR SSA**: \`${irNode?.ssaDefs[0] ?? '%node'}\` · DAG rank \`${irNode?.topoRank ?? 0}\` · effect \`${irNode?.effectKind ?? 'pure'}\``,
          `- **Inputs**: ${ports.inputs.map((p) => `\`${p.id}: ${p.portType}\``).join(', ') || '_none_'}`,
          `- **Outputs**: ${ports.outputs.map((p) => `\`${p.id}: ${p.portType}\``).join(', ') || '_none_'}`
        ]
          .filter(Boolean)
          .join('\n')
      }
    };
  }

  return null;
}

function findNodeRefAtPosition(source: string, position: LspPosition): { nodeId: string; refSpan: LuiSpan; compiled: ReturnType<typeof compileLuiToSpecGraph> } | null {
  const compiled = compileLuiToSpecGraph(source);

  for (const w of compiled.ast.wires) {
    if (pointInSpan(position, w.fromNodeSpan)) {
      const target = compiled.graph.nodes.find((n) => n.id === w.fromNodeRef || n.name === w.fromNodeRef);
      if (target) return { nodeId: target.id, refSpan: w.fromNodeSpan, compiled };
    }
    if (pointInSpan(position, w.toNodeSpan)) {
      const target = compiled.graph.nodes.find((n) => n.id === w.toNodeRef || n.name === w.toNodeRef);
      if (target) return { nodeId: target.id, refSpan: w.toNodeSpan, compiled };
    }
  }

  for (let i = 0; i < compiled.ast.nodes.length; i++) {
    const decl = compiled.ast.nodes[i];
    const gNode = compiled.graph.nodes[i];
    if (!gNode) continue;
    if (pointInSpan(position, decl.nameSpan)) {
      return { nodeId: gNode.id, refSpan: decl.nameSpan, compiled };
    }
    const idAnn = decl.annotations.find((a) => a.name === 'id');
    if (idAnn && idAnn.args[0] && pointInSpan(position, idAnn.args[0].span)) {
      return { nodeId: gNode.id, refSpan: idAnn.args[0].span, compiled };
    }
  }
  return null;
}

export function getLuiDefinition(source: string, position: LspPosition, uri = 'file:///graph.lui'): LspLocation | null {
  const hit = findNodeRefAtPosition(source, position);
  if (!hit) return null;
  const declIdx = hit.compiled.graph.nodes.findIndex((n) => n.id === hit.nodeId);
  if (declIdx < 0) return null;
  const decl = hit.compiled.ast.nodes[declIdx];
  return { uri, range: spanToRange(decl.nameSpan) };
}

export function getLuiReferences(source: string, position: LspPosition, uri = 'file:///graph.lui'): LspLocation[] {
  const hit = findNodeRefAtPosition(source, position);
  if (!hit) return [];
  const gNode = hit.compiled.graph.nodes.find((n) => n.id === hit.nodeId);
  if (!gNode) return [];
  const locs: LspLocation[] = [];

  const declIdx = hit.compiled.graph.nodes.findIndex((n) => n.id === hit.nodeId);
  if (declIdx >= 0) {
    locs.push({ uri, range: spanToRange(hit.compiled.ast.nodes[declIdx].nameSpan) });
  }
  for (const w of hit.compiled.ast.wires) {
    if (w.fromNodeRef === gNode.id || w.fromNodeRef === gNode.name) {
      locs.push({ uri, range: spanToRange(w.fromNodeSpan) });
    }
    if (w.toNodeRef === gNode.id || w.toNodeRef === gNode.name) {
      locs.push({ uri, range: spanToRange(w.toNodeSpan) });
    }
  }
  return locs;
}

export function prepareLuiRename(source: string, position: LspPosition): { range: LspRange; placeholder: string } | null {
  const hit = findNodeRefAtPosition(source, position);
  if (!hit) return null;
  const gNode = hit.compiled.graph.nodes.find((n) => n.id === hit.nodeId);
  if (!gNode) return null;
  return { range: spanToRange(hit.refSpan), placeholder: gNode.id };
}

export function getLuiRenameEdits(source: string, position: LspPosition, newName: string, uri = 'file:///graph.lui'): { changes: Record<string, LspTextEdit[]> } | null {
  const hit = findNodeRefAtPosition(source, position);
  if (!hit || !newName.trim()) return null;
  const gNode = hit.compiled.graph.nodes.find((n) => n.id === hit.nodeId);
  if (!gNode) return null;
  const edits: LspTextEdit[] = [];

  const declIdx = hit.compiled.graph.nodes.findIndex((n) => n.id === hit.nodeId);
  const oldName = gNode.name;
  let renamedSymbolName = false;
  if (declIdx >= 0) {
    const decl = hit.compiled.ast.nodes[declIdx];
    const idAnn = decl.annotations.find((a) => a.name === 'id');
    if (idAnn && idAnn.args[0]) {
      edits.push({ range: spanToRange(idAnn.args[0].span), newText: newName });
    } else {
      edits.push({ range: spanToRange(decl.nameSpan), newText: newName });
      renamedSymbolName = true;
    }
  }

  for (const w of hit.compiled.ast.wires) {
    if (w.fromNodeRef === gNode.id || w.fromNodeRef === gNode.name) {
      edits.push({ range: spanToRange(w.fromNodeSpan), newText: newName });
    }
    if (w.toNodeRef === gNode.id || w.toNodeRef === gNode.name) {
      edits.push({ range: spanToRange(w.toNodeSpan), newText: newName });
    }
  }

  // Also AST-safely rename identifier references inside `.lui` expr, template & Lean 4 props!
  if (renamedSymbolName && oldName && oldName !== newName) {
    for (let i = 0; i < hit.compiled.ast.nodes.length; i++) {
      const decl = hit.compiled.ast.nodes[i];
      const isAct = decl.nodeKind === 'action';
      if (decl.shorthandValue && decl.shorthandValue.kind === 'string') {
        const r = renameIdentInExprAst(decl.shorthandValue.value, oldName, newName, isAct);
        if (r.changed) {
          edits.push({ range: spanToRange(decl.shorthandValue.span), newText: JSON.stringify(r.expr) });
        }
      }
      for (const prop of decl.props) {
        if (prop.value.kind !== 'string') continue;
        if (prop.key === 'expr') {
          const r = renameIdentInExprAst(prop.value.value, oldName, newName, isAct);
          if (r.changed) edits.push({ range: spanToRange(prop.value.span), newText: JSON.stringify(r.expr) });
        } else if (prop.key === 'staticText' || prop.key === 'label') {
          const tr = renameIdentInTemplateText(prop.value.value, oldName, newName);
          if (tr.changed) edits.push({ range: spanToRange(prop.value.span), newText: JSON.stringify(tr.text) });
        } else if (prop.key === 'statement' || prop.key === 'tactics' || prop.key === 'body') {
          const lr = renameLean4Identifier(prop.value.value, oldName, newName);
          if (lr.changed) edits.push({ range: spanToRange(prop.value.span), newText: JSON.stringify(lr.source) });
        }
      }
    }
  }

  return { changes: { [uri]: edits } };
}

/* =========================================================================
 * 5. DOCUMENT SYMBOLS, INLAY HINTS, CODE ACTIONS, FOLDING, CODE LENSES & FORMAT
 * ========================================================================= */

export function getLuiDocumentSymbols(source: string): LspDocumentSymbol[] {
  const compiled = compileLuiToSpecGraph(source);
  const children: LspDocumentSymbol[] = [];

  for (let i = 0; i < compiled.ast.nodes.length; i++) {
    const d = compiled.ast.nodes[i];
    const gNode = compiled.graph.nodes[i];
    const symKind =
      d.nodeKind === 'state' || d.nodeKind === 'computed' ? 13
      : d.nodeKind === 'action' || d.nodeKind === 'lean_def' || d.nodeKind === 'lean_theorem' ? 12
      : d.nodeKind === 'lean_type' ? 23
      : 5;
    children.push({
      name: d.name,
      detail: `${d.nodeKind}${gNode ? ` · @id(${gNode.id})` : ''}`,
      kind: symKind,
      range: spanToRange(d.span),
      selectionRange: spanToRange(d.nameSpan)
    });
  }

  for (const w of compiled.ast.wires) {
    children.push({
      name: `${w.fromNodeRef}.${w.fromPort} → ${w.toNodeRef}.${w.toPort}`,
      detail: 'wire',
      kind: 8,
      range: spanToRange(w.span),
      selectionRange: spanToRange(w.span)
    });
  }

  return [
    {
      name: compiled.ast.title,
      detail: `graph (${compiled.graph.nodes.length} nodes · ${compiled.graph.edges.length} wires)`,
      kind: 2,
      range: spanToRange(compiled.ast.span),
      selectionRange: spanToRange(compiled.ast.titleSpan),
      children
    }
  ];
}

export function getLuiInlayHints(source: string): LspInlayHint[] {
  const compiled = compileLuiToSpecGraph(source);
  const graphIr = lowerSpecGraphToGraphIr(compiled.graph);
  const irNodeMap = new Map(graphIr.nodes.map((n) => [n.id, n]));
  const hints: LspInlayHint[] = [];

  for (let i = 0; i < compiled.ast.nodes.length; i++) {
    const decl = compiled.ast.nodes[i];
    const gNode = compiled.graph.nodes[i];
    if (!gNode) continue;
    const irNode = irNodeMap.get(gNode.id);
    const tier = TIER0_ATOMIC_NODE_KINDS.has(gNode.kind) ? 'T0' : 'Atomic';
    hints.push({
      position: { line: decl.nameSpan.end.line, character: decl.nameSpan.end.character },
      label: ` /* ${tier} · rank:${irNode?.topoRank ?? 0} */`,
      kind: 1,
      paddingLeft: true,
      tooltip: `Rule 8: ${tier} | GraphIR SSA: ${irNode?.ssaDefs[0] ?? gNode.id} | Effect: ${irNode?.effectKind ?? 'pure'}`
    });
  }

  for (const w of compiled.ast.wires) {
    const s = compiled.graph.nodes.find((n) => n.id === w.fromNodeRef || n.name === w.fromNodeRef);
    const d = compiled.graph.nodes.find((n) => n.id === w.toNodeRef || n.name === w.toNodeRef);
    const outDef = s ? findPortDef(s, w.fromPort, 'out') : undefined;
    const inDef = d ? findPortDef(d, w.toPort, 'in') : undefined;
    if (outDef && inDef) {
      const ok = isPortCompatible(outDef, inDef);
      hints.push({
        position: { line: w.span.end.line, character: w.span.end.character },
        label: `  ${ok ? '✓' : '✗'} ${outDef.portType} → ${inDef.portType}`,
        kind: 1,
        paddingLeft: true,
        tooltip: ok ? 'Port types verified compatible' : 'Incompatible wire port types'
      });
    }
  }

  return hints;
}

export function getLuiCodeActions(source: string, range: LspRange, uri = 'file:///graph.lui'): LspCodeAction[] {
  const compiled = compileLuiToSpecGraph(source);
  const actions: LspCodeAction[] = [];

  for (const d of compiled.diagnostics) {
    if (d.span.end.line < range.start.line || d.span.start.line > range.end.line) continue;
    const lspDiag = diagToLsp(d);

    if (d.code === 'LUI007' && d.quickFixHint) {
      const m = d.quickFixHint.match(/'([^']+)'/);
      if (m) {
        actions.push({
          title: `Quick Fix: ${d.quickFixHint}`,
          kind: 'quickfix',
          diagnostics: [lspDiag],
          edit: { changes: { [uri]: [{ range: spanToRange(d.span), newText: m[1] }] } }
        });
      }
    }

    if (d.code === 'LUI005') {
      const m = d.message.match(/'([^']+)'/);
      if (m) {
        const insertLine = Math.max(1, compiled.ast.span.end.line);
        actions.push({
          title: `Quick Fix: Declare missing state node '${m[1]}'`,
          kind: 'quickfix',
          diagnostics: [lspDiag],
          edit: {
            changes: {
              [uri]: [
                {
                  range: { start: { line: insertLine, character: 0 }, end: { line: insertLine, character: 0 } },
                  newText: `  state ${m[1]} : Nat = 0 @id(${m[1]})\n`
                }
              ]
            }
          }
        });
      }
    }
  }

  // AST-Based Refactoring Code Actions at cursor range (Simplify, De Morgan Invert, Sort/Normalize .lui AST)
  const lines = source.split('\n');
  const fullDocRange: LspRange = {
    start: { line: 0, character: 0 },
    end: { line: lines.length, character: 0 }
  };

  for (let i = 0; i < compiled.ast.nodes.length; i++) {
    const decl = compiled.ast.nodes[i];
    if (decl.span.end.line < range.start.line || decl.span.start.line > range.end.line) continue;
    const exprProp = decl.props.find((p) => p.key === 'expr' && p.value.kind === 'string');
    const exprStr =
      exprProp && exprProp.value.kind === 'string'
        ? exprProp.value.value
        : decl.shorthandExpr || '';
    if (exprStr) {
      const simp = simplifyExprAst(exprStr, decl.nodeKind === 'action');
      if (simp.changed && exprProp) {
        actions.push({
          title: `Refactor (AST): Simplify '${decl.name}' → ${simp.expr}`,
          kind: 'refactor.rewrite',
          edit: { changes: { [uri]: [{ range: spanToRange(exprProp.value.span), newText: JSON.stringify(simp.expr) }] } }
        });
      }
      if (decl.nodeKind === 'predicate' || decl.nodeKind === 'invariant') {
        const inv = invertBooleanExprAst(exprStr);
        if (inv.changed && exprProp) {
          actions.push({
            title: `Refactor (De Morgan AST): Invert '${decl.name}' → ${inv.expr}`,
            kind: 'refactor.rewrite',
            edit: { changes: { [uri]: [{ range: spanToRange(exprProp.value.span), newText: JSON.stringify(inv.expr) }] } }
          });
        }
      }
    }
  }

  // Canonical .lui AST sort & normalize action
  if (compiled.ok && compiled.graph.nodes.length > 1) {
    const rankOf = (k: string, cat: string) =>
      k === 'state' || k === 'collection'
        ? 0
        : k === 'computed' || k === 'predicate'
          ? 1
          : k === 'action'
            ? 2
            : k === 'invariant' || k === 'proof_rule' || k.startsWith('lean_')
              ? 3
              : cat === 'view'
                ? 4
                : 5;
    const sortedGraph = {
      ...compiled.graph,
      nodes: [...compiled.graph.nodes].sort((a, b) => {
        const ra = rankOf(a.kind, a.category);
        const rb = rankOf(b.kind, b.category);
        return ra !== rb ? ra - rb : a.name.localeCompare(b.name);
      })
    };
    const sortedSrc = printSpecGraphToLui(sortedGraph);
    if (sortedSrc !== source) {
      actions.push({
        title: 'Refactor (.lui AST): Normalize & Canonically Sort Declarations',
        kind: 'refactor.rewrite',
        edit: { changes: { [uri]: [{ range: fullDocRange, newText: sortedSrc }] } }
      });
    }
  }

  // Always offer canonical Format & Lean 4 Proof actions
  const fmt = formatLuiSource(source);
  if (fmt.ok && fmt.changed) {
    actions.push({
      title: 'Format LeanUI (.lui) Document',
      kind: 'source.format',
      edit: {
        changes: {
          [uri]: [
            {
              range: fullDocRange,
              newText: fmt.formatted
            }
          ]
        }
      }
    });
  }

  return actions;
}

export function getLuiFoldingRanges(source: string): LspFoldingRange[] {
  const compiled = compileLuiToSpecGraph(source);
  const ranges: LspFoldingRange[] = [];
  if (compiled.ast.span.end.line > compiled.ast.span.start.line) {
    ranges.push({ startLine: compiled.ast.span.start.line, endLine: compiled.ast.span.end.line, kind: 'region' });
  }
  for (const n of compiled.ast.nodes) {
    if (n.span.end.line > n.span.start.line) {
      ranges.push({ startLine: n.span.start.line, endLine: n.span.end.line, kind: 'region' });
    }
  }
  return ranges;
}

export function getLuiCodeLenses(source: string): LspCodeLens[] {
  const compiled = compileLuiToSpecGraph(source);
  const lenses: LspCodeLens[] = [
    {
      range: spanToRange(compiled.ast.titleSpan),
      command: { title: 'λ Prove Graph + Compiler in Lean 4', command: 'leanui.proveLuiPipeline', arguments: [compiled.ast.title] }
    },
    {
      range: spanToRange(compiled.ast.titleSpan),
      command: { title: '⚙ Compile to Proof-Carrying LLVM IR', command: 'leanui.compileLuiToLlvm', arguments: [compiled.ast.title] }
    },
    {
      range: spanToRange(compiled.ast.titleSpan),
      command: { title: `⬡ Sync ${compiled.graph.nodes.length} Nodes to Visual Canvas`, command: 'leanui.syncLuiToCanvas', arguments: [compiled.ast.title] }
    }
  ];
  for (const n of compiled.ast.nodes) {
    if (n.nodeKind === 'lean_theorem' || n.nodeKind === 'invariant') {
      lenses.push({
        range: spanToRange(n.nameSpan),
        command: { title: `✓ Verify ${n.name} in Lean 4`, command: 'leanui.verifyTheorem', arguments: [n.name] }
      });
    }
  }
  return lenses;
}

export function getLuiFormatEdits(source: string): LspTextEdit[] {
  const fmt = formatLuiSource(source);
  if (!fmt.ok || !fmt.changed) return [];
  const lines = source.split('\n');
  return [
    {
      range: {
        start: { line: 0, character: 0 },
        end: { line: lines.length, character: 0 }
      },
      newText: fmt.formatted
    }
  ];
}
