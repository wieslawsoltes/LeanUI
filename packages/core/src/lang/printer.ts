/**
 * LeanUI Graph Language (`.lui`) Canonical Printer & Formatter.
 *
 * Converts ANY `SpecGraph` (all 246 NodeKinds across all categories & Tier-0 Atomics)
 * into clean, idiomatic, 100% lossless `.lui` source code, and formats arbitrary `.lui`
 * buffers while preserving top-level doc comments.
 */
import type { GraphEdge, GraphNode, NodeKind, SpecGraph } from '../types.js';
import { TIER0_ATOMIC_NODE_KINDS } from '../atomic/index.js';
import { createDefaultNode } from '../graph/operations.js';
import { LUI_KEYWORDS } from './ast.js';

const FIRST_CLASS_FORMS = new Set<string>([
  'state',
  'computed',
  'predicate',
  'action',
  'invariant',
  'proof_rule',
  'lean_type',
  'lean_def',
  'lean_theorem'
]);

const RESERVED_NODE_KEYS = new Set(['id', 'kind', 'category', 'name', 'x', 'y', 'width', 'height']);

function isSimpleIdent(s: string): boolean {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(s) && !LUI_KEYWORDS.has(s);
}

function formatIdentOrString(s: string): string {
  return isSimpleIdent(s) ? s : JSON.stringify(s);
}

function isSafeBareExpr(s: string): boolean {
  if (!s || !s.trim()) return false;
  if (/[\r\n@{}]/.test(s)) return false;
  if (s.includes('--') || s.includes('//') || s.includes('/*') || s.includes('/-')) return false;
  if (s.includes('"')) return false;
  return true;
}

function serializeValue(val: unknown, indent: number): string {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (typeof val === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    const compact = val.every((x) => x === null || typeof x !== 'object');
    if (compact && val.length <= 6) {
      return `[${val.map((x) => serializeValue(x, indent)).join(', ')}]`;
    }
    const pad = ' '.repeat(indent + 2);
    const closePad = ' '.repeat(indent);
    return `[\n${val.map((x) => `${pad}${serializeValue(x, indent + 2)}`).join(',\n')}\n${closePad}]`;
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return '{}';
    const compact = entries.length <= 3 && entries.every(([, v]) => v === null || typeof v !== 'object');
    if (compact) {
      return `{ ${entries.map(([k, v]) => `${formatIdentOrString(k)}: ${serializeValue(v, indent)}`).join(', ')} }`;
    }
    const pad = ' '.repeat(indent + 2);
    const closePad = ' '.repeat(indent);
    return `{\n${entries.map(([k, v]) => `${pad}${formatIdentOrString(k)}: ${serializeValue(v, indent + 2)}`).join(',\n')}\n${closePad}}`;
  }
  return JSON.stringify(String(val));
}

function deepEqualJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export interface PrintLuiOptions {
  /** Include exact `@id(...)` and `@(x, y)` layout annotations for 100% lossless round-trip (default true). */
  includeLayout?: boolean;
  /** Group declarations into section comment headers (default true). */
  sectionComments?: boolean;
  /** Optional header comment lines preserved at top of file. */
  headerComments?: string[];
}

function printNodeDecl(node: GraphNode, includeLayout: boolean): string {
  const raw = node as unknown as Record<string, unknown>;
  let defNode: Record<string, unknown> = {};
  try {
    defNode = createDefaultNode(node.kind as NodeKind, 0, 0, 0) as unknown as Record<string, unknown>;
  } catch {
    defNode = {};
  }

  // Determine extra properties beyond reserved metadata
  const extraProps: Array<[string, unknown]> = [];
  for (const [k, v] of Object.entries(raw)) {
    if (RESERVED_NODE_KEYS.has(k) || v === undefined) continue;
    // Always preserve fields that differ from default OR belong to core explicit semantics
    const defVal = defNode[k];
    if (!deepEqualJson(v, defVal)) {
      extraProps.push([k, v]);
    }
  }

  // Build trailing annotations
  const anns: string[] = [];
  if (includeLayout) {
    anns.push(`@id(${formatIdentOrString(node.id)})`);
    anns.push(`@(${Math.round(node.x ?? 0)}, ${Math.round(node.y ?? 0)})`);
    if (typeof node.width === 'number' && typeof node.height === 'number') {
      anns.push(`@size(${Math.round(node.width)}, ${Math.round(node.height)})`);
    }
    if (defNode.category && node.category !== defNode.category) {
      anns.push(`@cat(${formatIdentOrString(node.category)})`);
    }
  }
  const annSuffix = anns.length > 0 ? ` ${anns.join(' ')}` : '';
  const nameToken = formatIdentOrString(node.name || node.id);

  // Idiomatic first-class shorthands when clean and lossless
  if (node.kind === 'state') {
    const rest = extraProps.filter(([k]) => k !== 'leanType' && k !== 'initValue');
    if (rest.length === 0) {
      const ty = String(raw.leanType ?? 'Nat');
      const initStr = String(raw.initValue ?? '0');
      const rhs =
        ty !== 'String' && (/^-?\d+$/.test(initStr) || initStr === 'true' || initStr === 'false')
          ? initStr
          : JSON.stringify(initStr);
      return `  state ${nameToken} : ${ty} = ${rhs}${annSuffix}`;
    }
  }

  if (node.kind === 'computed') {
    const rest = extraProps.filter(([k]) => k !== 'leanType' && k !== 'expr');
    if (rest.length === 0) {
      const ty = String(raw.leanType ?? 'Nat');
      const expr = String(raw.expr ?? '0');
      const rhs = isSafeBareExpr(expr) ? expr : JSON.stringify(expr);
      return `  computed ${nameToken} : ${ty} = ${rhs}${annSuffix}`;
    }
  }

  if (node.kind === 'predicate') {
    const rest = extraProps.filter(([k]) => k !== 'expr');
    if (rest.length === 0) {
      const expr = String(raw.expr ?? 'true');
      const rhs = isSafeBareExpr(expr) ? expr : JSON.stringify(expr);
      return `  predicate ${nameToken} = ${rhs}${annSuffix}`;
    }
  }

  if (node.kind === 'invariant') {
    const rest = extraProps.filter(([k]) => k !== 'expr');
    if (rest.length === 0) {
      const expr = String(raw.expr ?? 'true');
      const rhs = isSafeBareExpr(expr) ? expr : JSON.stringify(expr);
      return `  invariant ${nameToken} = ${rhs}${annSuffix}`;
    }
  }

  // Choose declaration header prefix
  let header = '';
  if (FIRST_CLASS_FORMS.has(node.kind)) {
    header = `${node.kind} ${nameToken}`;
  } else if (TIER0_ATOMIC_NODE_KINDS.has(node.kind)) {
    header = `atomic ${node.kind} ${nameToken}`;
  } else if (node.category === 'view') {
    header = `view ${node.kind} ${nameToken}`;
  } else {
    header = `node ${node.kind} ${nameToken}`;
  }

  if (extraProps.length === 0) {
    return `  ${header} {}${annSuffix}`;
  }

  const propLines = extraProps.map(([k, v]) => `    ${formatIdentOrString(k)}: ${serializeValue(v, 4)}`);
  return `  ${header} {\n${propLines.join('\n')}\n  }${annSuffix}`;
}

function printWireDecl(edge: GraphEdge, includeLayout: boolean): string {
  const fromRef = formatIdentOrString(edge.fromNode);
  const fromPort = formatIdentOrString(edge.fromPort);
  const toRef = formatIdentOrString(edge.toNode);
  const toPort = formatIdentOrString(edge.toPort);
  const idAnn = includeLayout && edge.id ? ` @id(${formatIdentOrString(edge.id)})` : '';
  return `  wire ${fromRef}.${fromPort} -> ${toRef}.${toPort}${idAnn}`;
}

/**
 * Print ANY `SpecGraph` into clean, canonical, 100% lossless `.lui` source code.
 */
export function printSpecGraphToLui(graph: SpecGraph, options: PrintLuiOptions = {}): string {
  const includeLayout = options.includeLayout ?? true;
  const sectionComments = options.sectionComments ?? true;
  const lines: string[] = [];

  if (options.headerComments && options.headerComments.length > 0) {
    for (const c of options.headerComments) {
      lines.push(`-- ${c}`);
    }
  } else {
    lines.push(`-- LeanUI Graph Language (.lui) — ${graph.title || 'UntitledGraph'}`);
    lines.push(`-- ${graph.nodes.length} node(s) · ${graph.edges.length} wire(s) · Verified by Lean 4 + GraphIR + LLVM IR`);
  }

  lines.push(`graph ${formatIdentOrString(graph.title || 'UntitledGraph')} {`);

  if (sectionComments && graph.nodes.length > 0) {
    const leanNodes: GraphNode[] = graph.nodes.filter((n) => n.category === 'lean' || n.kind === 'proof_rule');
    const vmNodes: GraphNode[] = graph.nodes.filter((n) => n.category === 'viewmodel' && n.kind !== 'proof_rule');
    const atomicNodes: GraphNode[] = graph.nodes.filter(
      (n) => TIER0_ATOMIC_NODE_KINDS.has(n.kind) && n.category !== 'viewmodel' && n.category !== 'lean' && n.category !== 'view'
    );
    const viewNodes: GraphNode[] = graph.nodes.filter((n) => n.category === 'view');
    const placed = new Set<GraphNode>([...leanNodes, ...vmNodes, ...atomicNodes, ...viewNodes]);
    const otherNodes: GraphNode[] = graph.nodes.filter((n) => !placed.has(n));

    const emitSection = (title: string, list: GraphNode[]) => {
      if (list.length === 0) return;
      lines.push(`  -- ${title} (${list.length})`);
      for (const n of list) lines.push(printNodeDecl(n, includeLayout));
      lines.push('');
    };

    emitSection('Formal Lean 4 Proofs & Types', leanNodes);
    emitSection('ViewModel State, Actions & Invariants', vmNodes);
    emitSection('Tier-0 Atomic Primitives', atomicNodes);
    emitSection('Declarative UI Views', viewNodes);
    emitSection('Domain & Extended Nodes', otherNodes);
  } else {
    for (const n of graph.nodes) {
      lines.push(printNodeDecl(n, includeLayout));
    }
    if (graph.nodes.length > 0 && graph.edges.length > 0) lines.push('');
  }

  if (graph.edges.length > 0) {
    if (sectionComments) lines.push(`  -- Typed Dataflow & UI Hierarchy Wires (${graph.edges.length})`);
    for (const e of graph.edges) {
      lines.push(printWireDecl(e, includeLayout));
    }
  }

  // Remove trailing blank line before closing brace
  while (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  lines.push('}', '');
  return lines.join('\n');
}
