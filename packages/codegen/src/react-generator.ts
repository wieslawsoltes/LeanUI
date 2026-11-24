import {
  ExprEngine,
  computeInitialStateMap,
  getComputedEvaluationOrder,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  sanitizeIdent,
  toPascalCase,
  type LeanType,
  type SpecGraph,
  type ViewNode
} from '@leanui/core';

function leanTypeToTs(t: LeanType): string {
  if (t === 'Nat' || t === 'Int') return 'number';
  if (t === 'Bool') return 'boolean';
  return 'string';
}

function coerceJsExpr(expr: string, leanType: LeanType): string {
  if (leanType === 'Nat') return `Math.max(0, Math.floor(Number(${expr}) || 0))`;
  if (leanType === 'Int') return `Math.trunc(Number(${expr}) || 0)`;
  if (leanType === 'Bool') return `Boolean(${expr})`;
  return `String(${expr})`;
}

export function generateReactTsx(graph: SpecGraph): string {
  const states = getNodesByKind(graph.nodes, 'state');
  const { ordered: computeds } = getComputedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const inputs = getNodesByKind(graph.nodes, 'input');

  const appName = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const knownNames = [...states.map((s) => s.name), ...computeds.map((c) => c.name)];
  const initStateRaw = computeInitialStateMap(graph);

  const inputSetters: Array<{ typeName: string; field: string; leanType: LeanType }> = [];
  const seenSetters = new Set<string>();
  inputs.forEach((inp) => {
    const edge = getIncomingEdge(graph.edges, inp.id, 'value');
    if (!edge) return;
    const src = getNodeById(graph.nodes, edge.fromNode);
    if (src && src.kind === 'state' && !seenSetters.has(src.name)) {
      seenSetters.add(src.name);
      inputSetters.push({
        typeName: `set${toPascalCase(src.name)}`,
        field: sanitizeIdent(src.name),
        leanType: src.leanType
      });
    }
  });

  const stateFields = states.length
    ? states.map((s) => `  ${sanitizeIdent(s.name)}: ${leanTypeToTs(s.leanType)};`).join('\n')
    : `  readonly _unit?: true;`;

  const initEntries = states.length
    ? states
        .map((s) => `  ${sanitizeIdent(s.name)}: ${JSON.stringify(initStateRaw[s.name])}`)
        .join(',\n')
    : '';

  const actionVariants = [
    ...actions.map((a) => `  | { type: ${JSON.stringify(toPascalCase(a.name))} }`),
    ...inputSetters.map(
      (st) => `  | { type: ${JSON.stringify(st.typeName)}; value: ${leanTypeToTs(st.leanType)} }`
    )
  ];
  const actionUnion = actionVariants.length ? actionVariants.join('\n') : `  | { type: 'Noop' }`;

  const computedInterfaceFields = computeds
    .map((c) => `  ${sanitizeIdent(c.name)}: ${leanTypeToTs(c.leanType)};`)
    .join('\n');

  const computedAssignments = computeds
    .map((c) => {
      const jsExpr = ExprEngine.transformExprToJs(c.expr, knownNames);
      return `  env.${sanitizeIdent(c.name)} = ${coerceJsExpr(jsExpr, c.leanType)};`;
    })
    .join('\n');

  const reducerCases = [
    ...actions.map((a) => {
      const ctor = toPascalCase(a.name);
      try {
        const assigns = ExprEngine.parseActionAssignments(a.expr);
        if (!assigns.length) {
          return `    case ${JSON.stringify(ctor)}:\n      return state;`;
        }
        const updates = assigns
          .map(({ field, rhs }) => {
            const st = states.find((s) => s.name === field);
            const jsRhs = ExprEngine.transformExprToJs(rhs, knownNames);
            const coerced = st ? coerceJsExpr(jsRhs, st.leanType) : jsRhs;
            return `        ${sanitizeIdent(field)}: ${coerced}`;
          })
          .join(',\n');
        return `    case ${JSON.stringify(ctor)}:\n      return {\n        ...state,\n${updates}\n      };`;
      } catch {
        return `    case ${JSON.stringify(ctor)}:\n      return state;`;
      }
    }),
    ...inputSetters.map(
      (st) =>
        `    case ${JSON.stringify(st.typeName)}:\n      return { ...state, ${st.field}: ${coerceJsExpr('action.value', st.leanType)} };`
    )
  ];

  const invariantRows = invariants
    .map((inv) => {
      const jsExpr = ExprEngine.transformExprToJs(inv.expr, knownNames);
      return `    { name: ${JSON.stringify(inv.name)}, holds: Boolean(${jsExpr}) }`;
    })
    .join(',\n');

  function renderJsxNode(node: ViewNode, indent: number): string {
    const pad = ' '.repeat(indent);
    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header'].includes(node.tag) ? node.tag : 'div';
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      const formAttr = tag === 'form' ? ' onSubmit={(e) => e.preventDefault()}' : '';
      const cls = `card-box layout-${node.layout || 'col'} variant-${node.styleVariant || 'card'}`;
      if (!children.length) {
        return `${pad}<${tag} className="${cls}"${formAttr} />`;
      }
      return `${pad}<${tag} className="${cls}"${formAttr}>\n${children.join('\n')}\n${pad}</${tag}>`;
    }

    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span'].includes(node.tag) ? node.tag : 'div';
      const cls = node.tag === 'badge' ? 'badge' : `txt-${node.tag || 'p'}`;
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && (src.kind === 'state' || src.kind === 'computed')) {
        const key = sanitizeIdent(src.name);
        const pre = node.prefixText ? `${JSON.stringify(node.prefixText)} + ` : '';
        const suf = node.suffixText ? ` + ${JSON.stringify(node.suffixText)}` : '';
        return `${pad}<${tag} className="${cls}">{${pre}String(env.${key})${suf}}</${tag}>`;
      }
      return `${pad}<${tag} className="${cls}">${node.staticText || ''}</${tag}>`;
    }

    if (node.kind === 'input') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;

      if (node.inputType === 'checkbox') {
        const checkedAttr = bindState ? ` checked={state.${sanitizeIdent(bindState.name)}}` : '';
        const onChangeAttr = bindState
          ? ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.checked })}`
          : '';
        return `${pad}<label className="check-row"><input type="checkbox"${checkedAttr}${onChangeAttr} /> <span>${node.label || node.name}</span></label>`;
      }

      const valueAttr = bindState ? ` value={state.${sanitizeIdent(bindState.name)}}` : '';
      const onChangeAttr = bindState
        ? bindState.leanType === 'Nat' || bindState.leanType === 'Int'
          ? ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: Number(e.target.value) || 0 })}`
          : ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.value })}`
        : '';
      return `${pad}<label className="field-row"><span>${node.label || node.name}</span><input type="${node.inputType || 'text'}" placeholder=${JSON.stringify(node.placeholder || '')}${valueAttr}${onChangeAttr} /></label>`;
    }

    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    const disAttr =
      disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed')
        ? ` disabled={Boolean(env.${sanitizeIdent(disSrc.name)})}`
        : '';
    const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
    const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
    const clkAttr =
      clkAct && clkAct.kind === 'action'
        ? ` onClick={() => dispatch({ type: ${JSON.stringify(toPascalCase(clkAct.name))} })}`
        : '';
    return `${pad}<button type="button" className="btn btn-${node.variant || 'primary'}"${disAttr}${clkAttr}>${node.label || node.name}</button>`;
  }

  const roots = getRootViews(graph);
  const jsxTree = roots.map((r) => renderJsxNode(r, 6)).join('\n');

  return `// Generated React + TypeScript ViewModel & View from Lean 4 Spec (${appName})
import React, { useMemo, useReducer } from 'react';

export interface ${appName}State {
${stateFields}
}

export interface ${appName}Env extends ${appName}State {
${computedInterfaceFields || '  // No derived computed properties'}
}

export type ${appName}Action =
${actionUnion};

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: ${appName}State = {
${initEntries}
};

function __leanDiv(a: number, b: number): number {
  return b === 0 ? 0 : Math.trunc(a / b);
}

function __leanMod(a: number, b: number): number {
  return b === 0 ? 0 : a % b;
}

function __leanClamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function deriveEnv(state: ${appName}State): ${appName}Env {
  const env = { ...state } as ${appName}Env;
${computedAssignments || '  // No computed properties'}
  return env;
}

export function checkInvariants(env: ${appName}Env): InvariantStatus[] {
  return [
${invariantRows}
  ];
}

export function reducer(state: ${appName}State, action: ${appName}Action): ${appName}State {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
${reducerCases.join('\n') || '    default:\n      return state;'}
    default:
      return state;
  }
}

export function ${appName}(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
${jsxTree || '      <div />'}
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => \`\${i.holds ? '✓' : '✗'} \${i.name}\`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default ${appName};
`;
}
