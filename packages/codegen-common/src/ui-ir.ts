import {
  ExprEngine,
  getDerivedEvaluationOrder,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  parseActionAssignments,
  resolveEffectiveSource,
  sanitizeIdent,
  toPascalCase,
  type ExprAst,
  type GraphNode,
  type LeanType,
  type SpecGraph
} from '@leanui/core';
import { toKebabSlug } from './plugin.js';

export interface IrStateField {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  leanType: LeanType;
  initValue: string | number | boolean;
  rawNode: GraphNode;
}

export interface IrComputedField {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  leanType: LeanType;
  expr: string;
  rawNode: GraphNode;
}

export interface IrActionAssignment {
  targetName: string;
  targetField?: IrStateField;
  expr: string;
}

export interface IrAction {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  guardExpr: string;
  assignments: IrActionAssignment[];
  rawNode: GraphNode;
}

export interface IrInvariant {
  id: string;
  name: string;
  ident: string;
  expr: string;
  rawNode: GraphNode;
}

export type IrViewKind =
  | 'container'
  | 'heading'
  | 'text'
  | 'badge'
  | 'button'
  | 'input'
  | 'slider'
  | 'toggle'
  | 'select'
  | 'progress'
  | 'image'
  | 'divider'
  | 'spacer'
  | 'generic';

export interface IrViewNode {
  id: string;
  name: string;
  ident: string;
  pascal: string;
  camel: string;
  snake: string;
  rawKind: string;
  viewKind: IrViewKind;
  label: string;
  placeholder: string;
  layoutDirection: 'vertical' | 'horizontal';
  gap: number;
  padding: number;
  min: number;
  max: number;
  step: number;
  options: string[];
  boundState?: IrStateField;
  boundComputed?: IrComputedField;
  boundAction?: IrAction;
  disabledExpr?: string;
  children: IrViewNode[];
  rawNode: GraphNode;
}

export interface IrDomainSummary {
  totalNodes: number;
  totalEdges: number;
  stateCount: number;
  computedCount: number;
  actionCount: number;
  invariantCount: number;
  viewCount: number;
  advancedKinds: string[];
}

export interface CodegenGraphIR {
  title: string;
  appIdent: string;
  appSlug: string;
  appSnake: string;
  states: IrStateField[];
  computeds: IrComputedField[];
  actions: IrAction[];
  invariants: IrInvariant[];
  rootViews: IrViewNode[];
  allViews: IrViewNode[];
  stateByName: Map<string, IrStateField>;
  computedByName: Map<string, IrComputedField>;
  actionById: Map<string, IrAction>;
  summary: IrDomainSummary;
}

export function toCamelCase(raw: string, fallback = 'value'): string {
  const p = toPascalCase(raw || fallback);
  if (!p) return fallback;
  return p[0].toLowerCase() + p.slice(1);
}

export function toSnakeCase(raw: string, fallback = 'value'): string {
  const s = sanitizeIdent(raw || fallback, fallback)
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  return s || fallback;
}

export function escapeXmlAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/\r?\n/g, '&#10;');
}

export function escapeCString(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

export function quotedCString(value: string): string {
  return `"${escapeCString(value)}"`;
}

function classifyViewKind(node: GraphNode): IrViewKind {
  const rec = node as unknown as Record<string, unknown>;
  const k = String(node.kind);
  if (k === 'container' || k === 'card' || k === 'row' || k === 'column' || k === 'grid' || k === 'scroll_view' || k === 'tabs' || k === 'design_page' || k === 'design_frame' || k === 'expander') {
    return 'container';
  }
  if (k === 'heading' || (k === 'text' && rec.variant === 'heading')) return 'heading';
  if (k === 'badge' || k === 'status_pill' || k === 'chip') return 'badge';
  if (k === 'text' || k === 'label' || k === 'code_block') return 'text';
  if (k === 'button' || k === 'icon_button' || k === 'ribbon_button') return 'button';
  if (k === 'input' || k === 'text_input' || k === 'number_input' || k === 'search_box') return 'input';
  if (k === 'slider' || k === 'range') return 'slider';
  if (k === 'toggle' || k === 'checkbox' || k === 'switch') return 'toggle';
  if (k === 'select' || k === 'dropdown' || k === 'combo_box' || k === 'radio_group') return 'select';
  if (k === 'progress' || k === 'progress_bar' || k === 'gauge') return 'progress';
  if (k === 'image' || k === 'avatar') return 'image';
  if (k === 'divider' || k === 'separator') return 'divider';
  if (k === 'spacer') return 'spacer';
  if (k === 'view') {
    const vt = String(rec.viewType || rec.controlKind || 'text').toLowerCase();
    if (vt === 'container' || vt === 'stack' || vt === 'card' || vt === 'row' || vt === 'column' || vt === 'grid') return 'container';
    if (vt === 'heading' || vt === 'title') return 'heading';
    if (vt === 'badge' || vt === 'pill') return 'badge';
    if (vt === 'button') return 'button';
    if (vt === 'input' || vt === 'textbox' || vt === 'number') return 'input';
    if (vt === 'slider') return 'slider';
    if (vt === 'toggle' || vt === 'checkbox' || vt === 'switch') return 'toggle';
    if (vt === 'select' || vt === 'combobox' || vt === 'dropdown') return 'select';
    if (vt === 'progress' || vt === 'progressbar') return 'progress';
    if (vt === 'image') return 'image';
    if (vt === 'divider' || vt === 'separator') return 'divider';
    return 'text';
  }
  return 'generic';
}

/**
 * Extracts a single clean, normalized `CodegenGraphIR` from any LeanUI `SpecGraph`.
 * Shared by WinUI 3, WPF, Windows Forms, .NET MAUI, MFC, SwiftUI, Qt 6, and GTK 4 generators.
 */
export function buildCodegenGraphIR(graph: SpecGraph): CodegenGraphIR {
  const title = graph.title || 'GeneratedApp';
  const appIdent = sanitizeIdent(title, 'GeneratedApp');
  const appSlug = toKebabSlug(appIdent, 'leanui-app');
  const appSnake = toSnakeCase(appIdent, 'leanui_app');

  const stateNodes = getNodesByKind(graph.nodes, 'state');
  const states: IrStateField[] = stateNodes.map((n) => {
    const rec = n as unknown as Record<string, unknown>;
    const rawName = String(n.name || n.id);
    const ident = sanitizeIdent(rawName, 'stateVal');
    const leanType = (rec.leanType === 'Int' || rec.leanType === 'Bool' || rec.leanType === 'String' ? rec.leanType : 'Nat') as LeanType;
    let initValue: string | number | boolean = leanType === 'Bool' ? false : leanType === 'String' ? '' : 0;
    if (rec.initValue !== undefined && rec.initValue !== null) {
      if (leanType === 'Bool') initValue = Boolean(rec.initValue) && String(rec.initValue) !== 'false';
      else if (leanType === 'Nat') initValue = Math.max(0, Math.floor(Number(rec.initValue) || 0));
      else if (leanType === 'Int') initValue = Math.trunc(Number(rec.initValue) || 0);
      else initValue = String(rec.initValue);
    }
    return {
      id: n.id,
      name: rawName,
      ident,
      pascal: toPascalCase(ident),
      camel: toCamelCase(ident),
      snake: toSnakeCase(ident),
      leanType,
      initValue,
      rawNode: n
    };
  });

  const stateByName = new Map<string, IrStateField>();
  const stateById = new Map<string, IrStateField>();
  for (const s of states) {
    stateByName.set(s.name, s);
    stateByName.set(s.ident, s);
    stateById.set(s.id, s);
  }

  const orderedDerived = getDerivedEvaluationOrder(graph).ordered;
  const computeds: IrComputedField[] = orderedDerived
    .filter((n) => n.kind === 'computed' || n.kind === 'predicate')
    .map((n) => {
      const rec = n as unknown as Record<string, unknown>;
      const rawName = String(n.name || n.id);
      const ident = sanitizeIdent(rawName, 'computedVal');
      const leanType = (
        n.kind === 'predicate'
          ? 'Bool'
          : rec.leanType === 'Int' || rec.leanType === 'Bool' || rec.leanType === 'String'
            ? rec.leanType
            : 'Nat'
      ) as LeanType;
      return {
        id: n.id,
        name: rawName,
        ident,
        pascal: toPascalCase(ident),
        camel: toCamelCase(ident),
        snake: toSnakeCase(ident),
        leanType,
        expr: String(rec.expr || (leanType === 'Bool' ? 'true' : leanType === 'String' ? '""' : '0')),
        rawNode: n
      };
    });

  const computedByName = new Map<string, IrComputedField>();
  const computedById = new Map<string, IrComputedField>();
  for (const c of computeds) {
    computedByName.set(c.name, c);
    computedByName.set(c.ident, c);
    computedById.set(c.id, c);
  }

  const actionNodes = getNodesByKind(graph.nodes, 'action');
  const actions: IrAction[] = actionNodes.map((n) => {
    const rec = n as unknown as Record<string, unknown>;
    const rawName = String(n.name || n.id);
    const ident = sanitizeIdent(rawName, 'action');
    const rawAssign = String(rec.assignments || rec.effect || '');
    const parsed = parseActionAssignments(rawAssign);
    const assignments: IrActionAssignment[] = parsed.map((a) => ({
      targetName: a.field,
      targetField: stateByName.get(a.field) || stateByName.get(sanitizeIdent(a.field, a.field)),
      expr: a.rhs
    }));
    return {
      id: n.id,
      name: rawName,
      ident,
      pascal: toPascalCase(ident),
      camel: toCamelCase(ident),
      snake: toSnakeCase(ident),
      guardExpr: String(rec.guard || rec.guardExpr || '').trim(),
      assignments,
      rawNode: n
    };
  });

  const actionById = new Map<string, IrAction>();
  for (const a of actions) actionById.set(a.id, a);

  const invNodes = getNodesByKind(graph.nodes, 'invariant');
  const invariants: IrInvariant[] = invNodes.map((n) => {
    const rec = n as unknown as Record<string, unknown>;
    const rawName = String(n.name || n.id);
    return {
      id: n.id,
      name: rawName,
      ident: sanitizeIdent(rawName, 'invariant'),
      expr: String(rec.expr || 'true'),
      rawNode: n
    };
  });

  const allViews: IrViewNode[] = [];
  const visitedViews = new Set<string>();

  const buildView = (vn: GraphNode): IrViewNode => {
    visitedViews.add(vn.id);
    const rec = vn as unknown as Record<string, unknown>;
    const rawName = String(vn.name || vn.id);
    const ident = sanitizeIdent(rawName, 'control');
    const viewKind = classifyViewKind(vn);

    // Resolve incoming value / text / state binding
    let boundState: IrStateField | undefined;
    let boundComputed: IrComputedField | undefined;
    let boundAction: IrAction | undefined;

    for (const port of ['value', 'text', 'checked', 'items', 'source', 'in']) {
      const inEdge = getIncomingEdge(graph.edges, vn.id, port);
      if (inEdge) {
        const eff = resolveEffectiveSource(graph, inEdge.fromNode, inEdge.fromPort);
        const srcId = eff?.id || inEdge.fromNode;
        if (!boundState && stateById.has(srcId)) boundState = stateById.get(srcId);
        if (!boundComputed && computedById.has(srcId)) boundComputed = computedById.get(srcId);
      }
    }

    // Resolve outgoing event -> Action binding
    for (const port of ['onClick', 'onChange', 'onSubmit', 'onToggle', 'event', 'out']) {
      const outEdge = getOutgoingEdge(graph.edges, vn.id, port);
      if (outEdge) {
        const targetNode = getNodeById(graph.nodes, outEdge.toNode);
        if (targetNode && actionById.has(targetNode.id)) {
          boundAction = actionById.get(targetNode.id);
          break;
        }
      }
    }
    // Also check incoming action edge if wired into view
    if (!boundAction && viewKind === 'button') {
      const anyOut = graph.edges.find((e) => e.fromNode === vn.id && actionById.has(e.toNode));
      if (anyOut) boundAction = actionById.get(anyOut.toNode);
    }

    // Resolve disabled predicate expression if wired
    let disabledExpr: string | undefined;
    const disEdge = getIncomingEdge(graph.edges, vn.id, 'disabled');
    if (disEdge) {
      const eff = resolveEffectiveSource(graph, disEdge.fromNode, disEdge.fromPort);
      const srcId = eff?.id || disEdge.fromNode;
      const srcComp = computedById.get(srcId);
      const srcSt = stateById.get(srcId);
      if (srcComp) disabledExpr = srcComp.ident;
      else if (srcSt) disabledExpr = srcSt.ident;
    }

    const rawChildren = getViewChildren(graph, vn.id).filter((ch) => !visitedViews.has(ch.id));
    const children = rawChildren.map((ch) => buildView(ch));

    const label = String(rec.label ?? rec.text ?? rec.title ?? rawName);
    const placeholder = String(rec.placeholder ?? '');
    const layoutDirection =
      rec.layout === 'horizontal' || rec.direction === 'horizontal' || String(vn.kind) === 'row' ? 'horizontal' : 'vertical';
    const gap = typeof rec.gap === 'number' ? rec.gap : 10;
    const padding = typeof rec.padding === 'number' ? rec.padding : 16;
    const min = typeof rec.min === 'number' ? rec.min : 0;
    const max = typeof rec.max === 'number' ? rec.max : 100;
    const step = typeof rec.step === 'number' ? rec.step : 1;
    const options = Array.isArray(rec.options)
      ? rec.options.map((o) => String(o))
      : typeof rec.options === 'string' && rec.options.trim()
        ? rec.options.split(',').map((s) => s.trim()).filter(Boolean)
        : ['Option A', 'Option B'];

    const irView: IrViewNode = {
      id: vn.id,
      name: rawName,
      ident,
      pascal: toPascalCase(ident),
      camel: toCamelCase(ident),
      snake: toSnakeCase(ident),
      rawKind: String(vn.kind),
      viewKind,
      label,
      placeholder,
      layoutDirection,
      gap,
      padding,
      min,
      max,
      step,
      options,
      boundState,
      boundComputed,
      boundAction,
      disabledExpr,
      children,
      rawNode: vn
    };
    allViews.push(irView);
    return irView;
  };

  const rootViewNodes = getRootViews(graph);
  const rootViews = rootViewNodes.map((vn) => buildView(vn));

  // Synthesize clean fallback UI controls if a pure logic/state/domain graph has zero ViewNodes
  if (rootViews.length === 0 && (states.length > 0 || computeds.length > 0 || actions.length > 0)) {
    const synthChildren: IrViewNode[] = [];
    for (const s of states) {
      const vk: IrViewKind = s.leanType === 'Bool' ? 'toggle' : 'input';
      const v: IrViewNode = {
        id: `synth_${s.id}`,
        name: s.name,
        ident: s.ident,
        pascal: s.pascal,
        camel: s.camel,
        snake: s.snake,
        rawKind: vk,
        viewKind: vk,
        label: s.pascal,
        placeholder: s.pascal,
        layoutDirection: 'vertical',
        gap: 8,
        padding: 8,
        min: 0,
        max: 100,
        step: 1,
        options: [],
        boundState: s,
        children: [],
        rawNode: s.rawNode
      };
      synthChildren.push(v);
      allViews.push(v);
    }
    for (const c of computeds) {
      const v: IrViewNode = {
        id: `synth_${c.id}`,
        name: c.name,
        ident: c.ident,
        pascal: c.pascal,
        camel: c.camel,
        snake: c.snake,
        rawKind: 'text',
        viewKind: 'text',
        label: `${c.pascal}:`,
        placeholder: '',
        layoutDirection: 'vertical',
        gap: 8,
        padding: 8,
        min: 0,
        max: 100,
        step: 1,
        options: [],
        boundComputed: c,
        children: [],
        rawNode: c.rawNode
      };
      synthChildren.push(v);
      allViews.push(v);
    }
    for (const a of actions) {
      const v: IrViewNode = {
        id: `synth_${a.id}`,
        name: a.name,
        ident: a.ident,
        pascal: a.pascal,
        camel: a.camel,
        snake: a.snake,
        rawKind: 'button',
        viewKind: 'button',
        label: a.pascal,
        placeholder: '',
        layoutDirection: 'vertical',
        gap: 8,
        padding: 8,
        min: 0,
        max: 100,
        step: 1,
        options: [],
        boundAction: a,
        children: [],
        rawNode: a.rawNode
      };
      synthChildren.push(v);
      allViews.push(v);
    }
    const rootSynth: IrViewNode = {
      id: 'synth_root',
      name: `${appIdent}Container`,
      ident: `${appIdent}Container`,
      pascal: `${appIdent}Container`,
      camel: `${toCamelCase(appIdent)}Container`,
      snake: `${appSnake}_container`,
      rawKind: 'container',
      viewKind: 'container',
      label: title,
      placeholder: '',
      layoutDirection: 'vertical',
      gap: 12,
      padding: 16,
      min: 0,
      max: 100,
      step: 1,
      options: [],
      children: synthChildren,
      rawNode: graph.nodes[0] || ({ id: 'synth_root', kind: 'container', name: title, x: 0, y: 0 } as unknown as GraphNode)
    };
    rootViews.push(rootSynth);
    allViews.unshift(rootSynth);
  }

  const coreKinds = new Set(['state', 'computed', 'predicate', 'action', 'invariant', 'proof_rule', 'view', 'container', 'text', 'heading', 'button', 'input', 'slider', 'toggle', 'select', 'badge', 'progress', 'group', 'reroute']);
  const advancedKinds = Array.from(new Set(graph.nodes.map((n) => String(n.kind)).filter((k) => !coreKinds.has(k))));

  return {
    title,
    appIdent,
    appSlug,
    appSnake,
    states,
    computeds,
    actions,
    invariants,
    rootViews,
    allViews,
    stateByName,
    computedByName,
    actionById,
    summary: {
      totalNodes: graph.nodes.length,
      totalEdges: graph.edges.length,
      stateCount: states.length,
      computedCount: computeds.length,
      actionCount: actions.length,
      invariantCount: invariants.length,
      viewCount: allViews.length,
      advancedKinds
    }
  };
}

/* =========================================================================
 * SHARED EXPRESSION TRANSPILERS (C# · C++ · SWIFT)
 * ========================================================================= */

export function leanTypeToCSharp(t: LeanType): string {
  if (t === 'Bool') return 'bool';
  if (t === 'String') return 'string';
  return 'int';
}

export function leanTypeToCpp(t: LeanType): string {
  if (t === 'Bool') return 'bool';
  if (t === 'String') return 'std::string';
  return 'int';
}

export function leanTypeToSwift(t: LeanType): string {
  if (t === 'Bool') return 'Bool';
  if (t === 'String') return 'String';
  return 'Int';
}

export function formatCSharpLiteral(val: string | number | boolean, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedCString(String(val));
  if (t === 'Nat') return String(Math.max(0, Math.floor(Number(val) || 0)));
  return String(Math.trunc(Number(val) || 0));
}

export function formatCppLiteral(val: string | number | boolean, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return `std::string(${quotedCString(String(val))})`;
  if (t === 'Nat') return String(Math.max(0, Math.floor(Number(val) || 0)));
  return String(Math.trunc(Number(val) || 0));
}

export function formatSwiftLiteral(val: string | number | boolean, t: LeanType): string {
  if (t === 'Bool') return val ? 'true' : 'false';
  if (t === 'String') return quotedCString(String(val));
  if (t === 'Nat') return String(Math.max(0, Math.floor(Number(val) || 0)));
  return String(Math.trunc(Number(val) || 0));
}

function astToCSharp(node: ExprAst, ir: CodegenGraphIR, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedCString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return st.pascal;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return cmp.pascal;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toPascalCase(sanitizeIdent(node.name));
    }
    case 'member': {
      const obj = astToCSharp(node.object, ir);
      if (node.property === 'length') return `(${obj}?.Length ?? 0)`;
      return `${obj}.${toPascalCase(node.property)}`;
    }
    case 'unary': {
      const a = astToCSharp(node.arg, ir);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToCSharp(node.left, ir);
      const r = astToCSharp(node.right, ir);
      if (node.op === '/') return `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      if (node.op === '-' && hint === 'Nat') return `Math.Max(0, (${l}) - (${r}))`;
      if (node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!==') return `((${l}) != (${r}))`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary':
      return `((${astToCSharp(node.test, ir)}) ? (${astToCSharp(node.consequent, ir, hint)}) : (${astToCSharp(node.alternate, ir, hint)}))`;
    case 'call': {
      const args = node.args.map((a) => astToCSharp(a, ir));
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `Math.Min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `Math.Max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `Math.Abs(${args[0] ?? '0'})`;
        }
        const target = astToCSharp(node.callee.object, ir);
        if (m === 'trim') return `(${target} ?? "").Trim()`;
        if (m === 'toLowerCase') return `(${target} ?? "").ToLowerInvariant()`;
        if (m === 'toUpperCase') return `(${target} ?? "").ToUpperInvariant()`;
        if (m === 'includes' || m === 'contains') return `(${target} ?? "").Contains(${args[0] ?? '""'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToCSharp(expr: string, ir: CodegenGraphIR, hint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToCSharp(ast, ir, hint);
    if (hint === 'Nat') return `Math.Max(0, (int)(${out}))`;
    if (hint === 'Int') return `(int)(${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? '""' : '0';
  }
}

function astToCpp(node: ExprAst, ir: CodegenGraphIR, opts?: { selfPrefix?: string; hint?: LeanType }): string {
  const pre = opts?.selfPrefix ?? '';
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return `std::string(${quotedCString(String(node.value))})`;
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return `${pre}${st.snake}`;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return `${pre}${cmp.camel}()`;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toSnakeCase(node.name);
    }
    case 'member': {
      const obj = astToCpp(node.object, ir, opts);
      if (node.property === 'length') return `static_cast<int>(${obj}.size())`;
      return `${obj}.${toSnakeCase(node.property)}`;
    }
    case 'unary': {
      const a = astToCpp(node.arg, ir, opts);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToCpp(node.left, ir, opts);
      const r = astToCpp(node.right, ir, opts);
      if (node.op === '/') return `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      if (node.op === '-' && opts?.hint === 'Nat') return `std::max(0, (${l}) - (${r}))`;
      if (node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!==') return `((${l}) != (${r}))`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary':
      return `((${astToCpp(node.test, ir, opts)}) ? (${astToCpp(node.consequent, ir, opts)}) : (${astToCpp(node.alternate, ir, opts)}))`;
    case 'call': {
      const args = node.args.map((a) => astToCpp(a, ir, opts));
      if (node.callee.kind === 'member' && node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
        const m = node.callee.property;
        if (m === 'min') return `std::min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (m === 'max') return `std::max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
        if (m === 'abs') return `std::abs(${args[0] ?? '0'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToCpp(
  expr: string,
  ir: CodegenGraphIR,
  opts?: { selfPrefix?: string; hint?: LeanType }
): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToCpp(ast, ir, opts);
    if (opts?.hint === 'Nat') return `std::max(0, static_cast<int>(${out}))`;
    if (opts?.hint === 'Int') return `static_cast<int>(${out})`;
    return out;
  } catch {
    return opts?.hint === 'Bool' ? 'true' : opts?.hint === 'String' ? 'std::string("")' : '0';
  }
}

function astToSwift(node: ExprAst, ir: CodegenGraphIR, hint?: LeanType): string {
  switch (node.kind) {
    case 'literal':
      if (node.valueType === 'boolean') return node.value ? 'true' : 'false';
      if (node.valueType === 'number') return String(Math.trunc(Number(node.value)));
      return quotedCString(String(node.value));
    case 'ident': {
      const st = ir.stateByName.get(node.name);
      if (st) return st.camel;
      const cmp = ir.computedByName.get(node.name);
      if (cmp) return cmp.camel;
      if (node.name === 'true' || node.name === 'false') return node.name;
      return toCamelCase(node.name);
    }
    case 'member': {
      const obj = astToSwift(node.object, ir);
      if (node.property === 'length') return `${obj}.count`;
      return `${obj}.${toCamelCase(node.property)}`;
    }
    case 'unary': {
      const a = astToSwift(node.arg, ir);
      return node.op === '!' ? `!(${a})` : `-(${a})`;
    }
    case 'binary': {
      const l = astToSwift(node.left, ir);
      const r = astToSwift(node.right, ir);
      if (node.op === '/') return `((${r}) == 0 ? 0 : (${l}) / (${r}))`;
      if (node.op === '%') return `((${r}) == 0 ? 0 : (${l}) % (${r}))`;
      if (node.op === '-' && hint === 'Nat') return `max(0, (${l}) - (${r}))`;
      if (node.op === '===') return `((${l}) == (${r}))`;
      if (node.op === '!==') return `((${l}) != (${r}))`;
      return `(${l} ${node.op} ${r})`;
    }
    case 'ternary':
      return `((${astToSwift(node.test, ir)}) ? (${astToSwift(node.consequent, ir, hint)}) : (${astToSwift(node.alternate, ir, hint)}))`;
    case 'call': {
      const args = node.args.map((a) => astToSwift(a, ir));
      if (node.callee.kind === 'member') {
        const m = node.callee.property;
        if (node.callee.object.kind === 'ident' && node.callee.object.name === 'Math') {
          if (m === 'min') return `min(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'max') return `max(${args[0] ?? '0'}, ${args[1] ?? '0'})`;
          if (m === 'abs') return `abs(${args[0] ?? '0'})`;
        }
        const target = astToSwift(node.callee.object, ir);
        if (m === 'trim') return `${target}.trimmingCharacters(in: .whitespacesAndNewlines)`;
        if (m === 'toLowerCase') return `${target}.lowercased()`;
        if (m === 'toUpperCase') return `${target}.uppercased()`;
        if (m === 'includes' || m === 'contains') return `${target}.contains(${args[0] ?? '""'})`;
      }
      return args[0] ?? '0';
    }
    default:
      return '0';
  }
}

export function transpileExprToSwift(expr: string, ir: CodegenGraphIR, hint?: LeanType): string {
  try {
    const ast = ExprEngine.parse(expr);
    const out = astToSwift(ast, ir, hint);
    if (hint === 'Nat') return `max(0, ${out})`;
    return out;
  } catch {
    return hint === 'Bool' ? 'true' : hint === 'String' ? '""' : '0';
  }
}
