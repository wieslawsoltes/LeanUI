import {
  ExprEngine,
  buildStyleProperties,
  computeInitialStateMap,
  getCollectionSchemas,
  getDerivedEvaluationOrder,
  getIncomingEdge,
  getLeanDefFunctions,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getTemplateChildren,
  getTemplateRootViewChildren,
  getViewChildren,
  interpolateTemplateString,
  resolveControlTemplateRootLayout,
  resolveEffectiveSource,
  sanitizeIdent,
  toPascalCase,
  type LeanType,
  type SpecGraph,
  type SubProgramNode,
  type TplPartNode,
  type ViewNode
} from '@leanui/core';
import { COMPACT_VIEW_CSS, emitOsHardwareReact, emitTsAtomicAndPhysicsRuntime, emitTsAtomicCowRuntime, emitTsCustomDataRuntime, emitTsDcsRuntime, emitTsDomainAndDi, emitTsGraphicsRuntime, emitTsMatrixDynSysRuntime, emitTsMediaRuntime, emitTsOfficeReportsFormsRuntime, emitTsRibbonRuntime, emitTsRichDocRuntime, emitTsShaderRuntime, emitTsVectorDesignRuntime } from '@leanui/codegen-common';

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
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const dataQueries = getNodesByKind(graph.nodes, 'data_query');
  const allListSources = [...collections, ...dataSources];
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const inputs = getNodesByKind(graph.nodes, 'input');
  const sliders = getNodesByKind(graph.nodes, 'slider');
  const textareas = getNodesByKind(graph.nodes, 'textarea');
  const selects = getNodesByKind(graph.nodes, 'select');
  const toggles = getNodesByKind(graph.nodes, 'toggle');
  const chipGroups = getNodesByKind(graph.nodes, 'chip_group');
  const datePickers = getNodesByKind(graph.nodes, 'date_picker');
  const colorPickers = getNodesByKind(graph.nodes, 'color_picker');
  const ratings = getNodesByKind(graph.nodes, 'rating');
  const leanDefs = getNodesByKind(graph.nodes, 'lean_def');
  const customFuncs = getLeanDefFunctions(graph.nodes);
  const collectionSchemas = getCollectionSchemas(graph.nodes);
  const styles = getNodesByKind(graph.nodes, 'style');
  const compactView = styles.some((style) => style.density === 'compact');

  const appName = sanitizeIdent(graph.title || 'GeneratedApp', 'GeneratedApp');
  const knownNames = [
    ...states.map((s) => s.name),
    ...allListSources.map((c) => c.name),
    ...dataQueries.map((q) => q.name),
    ...derivedNodes.map((c) => c.name)
  ];
  const initStateRaw = computeInitialStateMap(graph);

  const inputSetters: Array<{ typeName: string; field: string; leanType: LeanType }> = [];
  const seenSetters = new Set<string>();
  const registerSetter = (nodeId: string, portId: string) => {
    const edge = getIncomingEdge(graph.edges, nodeId, portId);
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
  };
  inputs.forEach((n) => registerSetter(n.id, 'value'));
  sliders.forEach((n) => registerSetter(n.id, 'value'));
  textareas.forEach((n) => registerSetter(n.id, 'value'));
  selects.forEach((n) => registerSetter(n.id, 'value'));
  toggles.forEach((n) => registerSetter(n.id, 'checked'));
  chipGroups.forEach((n) => registerSetter(n.id, 'value'));
  datePickers.forEach((n) => registerSetter(n.id, 'value'));
  colorPickers.forEach((n) => registerSetter(n.id, 'value'));
  ratings.forEach((n) => registerSetter(n.id, 'value'));
  getNodesByKind(graph.nodes, 'nav_rail').forEach((n) => registerSetter(n.id, 'active'));
  getNodesByKind(graph.nodes, 'command_bar').forEach((n) => registerSetter(n.id, 'query'));
  getNodesByKind(graph.nodes, 'tab_view').forEach((n) => registerSetter(n.id, 'activeTab'));

  const itemInterfaces = allListSources
    .map((col) => {
      const itemType = toPascalCase(col.itemName || `${col.name}Item`);
      const fields = col.schema.map((f) => `  ${sanitizeIdent(f.name)}: ${leanTypeToTs(f.type)};`).join('\n');
      return `export interface ${itemType} {\n${fields}\n}`;
    })
    .join('\n\n');

  const stateFieldLines = [
    ...states.map((s) => `  ${sanitizeIdent(s.name)}: ${leanTypeToTs(s.leanType)};`),
    ...allListSources.map((c) => `  ${sanitizeIdent(c.name)}: ${toPascalCase(c.itemName || `${c.name}Item`)}[];`)
  ];
  const stateFields = stateFieldLines.length ? stateFieldLines.join('\n') : `  readonly _unit?: true;`;

  const initEntryLines = [
    ...states.map((s) => `  ${sanitizeIdent(s.name)}: ${JSON.stringify(initStateRaw[s.name])}`),
    ...allListSources.map((c) => `  ${sanitizeIdent(c.name)}: ${JSON.stringify(initStateRaw[c.name] ?? [])}`)
  ];
  const initEntries = initEntryLines.join(',\n');

  const actionVariants = [
    ...actions.map((a) => `  | { type: ${JSON.stringify(toPascalCase(a.name))} }`),
    ...inputSetters.map(
      (st) => `  | { type: ${JSON.stringify(st.typeName)}; value: ${leanTypeToTs(st.leanType)} }`
    ),
    ...allListSources.map(
      (c) => `  | { type: ${JSON.stringify(`remove${toPascalCase(c.name)}At`)}; index: number }`
    ),
    ...dataSources.map(
      (ds) => `  | { type: ${JSON.stringify(`set${toPascalCase(ds.name)}Rows`)}; rows: ${toPascalCase(ds.itemName || `${ds.name}Item`)}[] }`
    )
  ];
  const actionUnion = actionVariants.length ? actionVariants.join('\n') : `  | { type: 'Noop' }`;

  const computedInterfaceFields = [
    ...derivedNodes.map((c) => {
      const t = c.kind === 'predicate' ? 'Bool' : c.leanType;
      return `  ${sanitizeIdent(c.name)}: ${leanTypeToTs(t)};`;
    }),
    ...dataQueries.map((dq) => `  ${sanitizeIdent(dq.name)}: Record<string, unknown>[];`)
  ].join('\n');

  const computedAssignments = [
    ...derivedNodes.map((c) => {
      const t = c.kind === 'predicate' ? 'Bool' : c.leanType;
      const jsExpr = ExprEngine.transformExprToJs(c.expr, knownNames, collectionSchemas);
      return `  env.${sanitizeIdent(c.name)} = ${coerceJsExpr(jsExpr, t)};`;
    }),
    ...dataQueries.map((dq) => {
      const srcEdge = getIncomingEdge(graph.edges, dq.id, 'source');
      const srcNode = srcEdge ? getNodeById(graph.nodes, srcEdge.fromNode) : null;
      const srcKey = srcNode ? sanitizeIdent(srcNode.name) : '';
      return `  env.${sanitizeIdent(dq.name)} = ${srcKey ? `([...(env.${srcKey} as unknown as Record<string, unknown>[])] as Record<string, unknown>[])` : '[]'};`;
    })
  ].join('\n');

  const reducerCases = [
    ...actions.map((a) => {
      const ctor = toPascalCase(a.name);
      const guardEdge = getIncomingEdge(graph.edges, a.id, 'guard');
      const guardSrc = guardEdge ? getNodeById(graph.nodes, guardEdge.fromNode) : null;
      const guardKey =
        guardSrc && (guardSrc.kind === 'state' || guardSrc.kind === 'computed' || guardSrc.kind === 'predicate')
          ? sanitizeIdent(guardSrc.name)
          : null;
      try {
        const assigns = ExprEngine.parseActionAssignments(a.expr);
        if (!assigns.length) {
          return `    case ${JSON.stringify(ctor)}:\n      return state;`;
        }
        const updates = assigns
          .map(({ field, rhs }) => {
            const st = states.find((s) => s.name === field);
            const col = allListSources.find((c) => c.name === field);
            const jsRhs = ExprEngine.transformExprToJs(rhs, knownNames, collectionSchemas);
            const coerced = col ? jsRhs : st ? coerceJsExpr(jsRhs, st.leanType) : jsRhs;
            return `        ${sanitizeIdent(field)}: ${coerced}`;
          })
          .join(',\n');
        const guardCheck = guardKey ? `      if (!env.${guardKey}) return state;\n` : '';
        return `    case ${JSON.stringify(ctor)}:\n${guardCheck}      return {\n        ...state,\n${updates}\n      };`;
      } catch {
        return `    case ${JSON.stringify(ctor)}:\n      return state;`;
      }
    }),
    ...inputSetters.map(
      (st) =>
        `    case ${JSON.stringify(st.typeName)}:\n      return { ...state, ${st.field}: ${coerceJsExpr('action.value', st.leanType)} };`
    ),
    ...allListSources.map(
      (c) =>
        `    case ${JSON.stringify(`remove${toPascalCase(c.name)}At`)}:\n      return { ...state, ${sanitizeIdent(c.name)}: state.${sanitizeIdent(c.name)}.filter((_, idx) => idx !== action.index) };`
    ),
    ...dataSources.map(
      (ds) =>
        `    case ${JSON.stringify(`set${toPascalCase(ds.name)}Rows`)}:\n      return { ...state, ${sanitizeIdent(ds.name)}: action.rows };`
    )
  ];

  const invariantRows = invariants
    .map((inv) => {
      const jsExpr = ExprEngine.transformExprToJs(inv.expr, knownNames, collectionSchemas);
      return `    { name: ${JSON.stringify(inv.name)}, holds: Boolean(${jsExpr}) }`;
    })
    .join(',\n');

  function renderJsxNode(node: ViewNode | SubProgramNode, indent: number): string {
    const pad = ' '.repeat(indent);
    if (node.kind === 'subprogram') {
      return `${pad}<section className="subprogram-box"><strong>Sub-Program: ${node.name}</strong></section>`;
    }
    if (node.kind === 'scroll') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      const maxH = Math.max(80, Math.round(node.maxHeightPx ?? 280));
      const ov =
        node.direction === 'horizontal'
          ? { overflowX: 'auto', overflowY: 'hidden' }
          : node.direction === 'both'
            ? { overflow: 'auto' }
            : { overflowY: 'auto', overflowX: 'hidden' };
      const styleObj = JSON.stringify({
        maxHeight: maxH,
        ...(node.maxWidthPx ? { maxWidth: Math.round(node.maxWidthPx) } : {}),
        padding: Math.max(0, Math.round(node.paddingPx ?? 8)),
        ...ov
      });
      return `${pad}<div className="gen-scroll dir-${node.direction || 'vertical'} layout-${node.layout || 'col'}${node.bordered !== false ? ' bordered' : ''}" style={${styleObj}} tabIndex={0} role="region" aria-label=${JSON.stringify(node.name)}>\n${children.join('\n')}\n${pad}</div>`;
    }
    if (node.kind === 'card') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<section className="card-box layout-col variant-card"><header><h3>${node.title}</h3><p>${node.subtitle}</p></header>\n${children.join('\n')}\n${pad}</section>`;
    }
    if (node.kind === 'modal') {
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 4));
      const cond = openSrc ? `Boolean(env.${sanitizeIdent(openSrc.name)})` : 'false';
      return `${pad}{${cond} && <dialog open className="gen-modal"><h3>${node.title}</h3>\n${children.join('\n')}\n${pad}</dialog>}`;
    }
    if (node.kind === 'accordion') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<details className="gen-accordion"${node.defaultOpen ? ' open' : ''}><summary>${node.summary}</summary>\n${children.join('\n')}\n${pad}</details>`;
    }
    if (node.kind === 'stat') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const valJsx = src ? `{String(env.${sanitizeIdent(src.name)})}${node.unit}` : `${node.staticValue}${node.unit}`;
      return `${pad}<div className="stat-box"><span>${node.label}</span><strong>${valJsx}</strong></div>`;
    }
    if (node.kind === 'image') {
      return `${pad}<img className="gen-image" src=${JSON.stringify(node.src || '')} alt=${JSON.stringify(node.alt || '')} />`;
    }
    if (node.kind === 'slider') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const valAttr = bindState ? ` value={state.${sanitizeIdent(bindState.name)}}` : '';
      const chgAttr = bindState
        ? ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: Number(e.target.value) || 0 })}`
        : '';
      return `${pad}<label className="field-row"><span>${node.label}</span><input type="range" min={${node.min}} max={${node.max}} step={${node.step || 1}}${valAttr}${chgAttr} /></label>`;
    }
    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header', 'footer', 'article'].includes(node.tag) ? node.tag : 'div';
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      const formAttr = tag === 'form' ? ' onSubmit={(e) => e.preventDefault()}' : '';
      const cls = `card-box layout-${node.layout || 'col'} variant-${node.styleVariant || 'card'}`;
      const styleSource = resolveEffectiveSource(graph, node.id, 'style');
      const styleAttr = styleSource?.kind === 'style'
        ? ` style={${JSON.stringify(buildStyleProperties(styleSource, styles))} as React.CSSProperties}`
        : '';
      const density = styleSource?.kind === 'style' && styleSource.density === 'compact' ? ' data-view-density="compact"' : '';
      if (!children.length) return `${pad}<${tag} className="${cls}"${formAttr}${styleAttr}${density} />`;
      return `${pad}<${tag} className="${cls}"${formAttr}${styleAttr}${density}>\n${children.join('\n')}\n${pad}</${tag}>`;
    }
    if (node.kind === 'conditional') {
      const whenEdge = getIncomingEdge(graph.edges, node.id, 'when');
      const whenSrc = whenEdge ? getNodeById(graph.nodes, whenEdge.fromNode) : null;
      const condExpr =
        whenSrc && (whenSrc.kind === 'state' || whenSrc.kind === 'computed' || whenSrc.kind === 'predicate')
          ? `${node.invert ? '!' : ''}Boolean(env.${sanitizeIdent(whenSrc.name)})`
          : 'true';
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 4));
      return `${pad}{${condExpr} && (\n${pad}  <>\n${children.join('\n')}\n${pad}  </>\n${pad})}`;
    }
    if (node.kind === 'tabs') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<div className="tabs-box">\n${children.join('\n')}\n${pad}</div>`;
    }
    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span', 'code'].includes(node.tag) ? node.tag : 'div';
      const cls = node.tag === 'badge' ? 'badge' : `txt-${node.tag || 'p'}`;
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')) {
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
    if (node.kind === 'textarea') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const valAttr = bindState ? ` value={state.${sanitizeIdent(bindState.name)}}` : '';
      const chgAttr = bindState
        ? ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.value })}`
        : '';
      return `${pad}<label className="field-row"><span>${node.label || node.name}</span><textarea rows={${Math.max(1, node.rows || 3)}} placeholder=${JSON.stringify(node.placeholder || '')}${valAttr}${chgAttr} /></label>`;
    }
    if (node.kind === 'select') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const valAttr = bindState ? ` value={state.${sanitizeIdent(bindState.name)}}` : '';
      const chgAttr = bindState
        ? ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.value })}`
        : '';
      const opts = (node.options || []).map((o) => `<option value=${JSON.stringify(o)}>${o}</option>`).join('');
      return `${pad}<label className="field-row"><span>${node.label || node.name}</span><select${valAttr}${chgAttr}>${opts}</select></label>`;
    }
    if (node.kind === 'toggle') {
      const edge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const chkAttr = bindState ? ` checked={state.${sanitizeIdent(bindState.name)}}` : '';
      const chgAttr = bindState
        ? ` onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.checked })}`
        : '';
      return `${pad}<label className="check-row"><input type="checkbox"${chkAttr}${chgAttr} /> <span>${node.label || node.name}</span></label>`;
    }
    if (node.kind === 'progress') {
      const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
      const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
      const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
      const valExpr = valSrc && (valSrc.kind === 'state' || valSrc.kind === 'computed') ? `env.${sanitizeIdent(valSrc.name)}` : '0';
      const maxExpr = maxSrc && (maxSrc.kind === 'state' || maxSrc.kind === 'computed') ? `Math.max(1, env.${sanitizeIdent(maxSrc.name)})` : String(Math.max(1, node.max || 100));
      return `${pad}<div className="progress-wrap"><span>${node.label}</span><progress value={${valExpr}} max={${maxExpr}} /></div>`;
    }
    if (node.kind === 'alert') {
      const visEdge = getIncomingEdge(graph.edges, node.id, 'visible');
      const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
      const alertJsx = `<div className="alert-box alert-${node.variant}"><strong>${node.title}</strong><p>${node.staticText}</p></div>`;
      if (visSrc && (visSrc.kind === 'state' || visSrc.kind === 'computed' || visSrc.kind === 'predicate')) {
        return `${pad}{Boolean(env.${sanitizeIdent(visSrc.name)}) && ${alertJsx}}`;
      }
      return `${pad}${alertJsx}`;
    }
    if (node.kind === 'list') {
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const key =
        src && (src.kind === 'collection' || src.kind === 'datasource' || src.kind === 'data_query')
          ? sanitizeIdent(src.name)
          : null;
      const tag = node.ordered ? 'ol' : 'ul';
      if (!key) return `${pad}<${tag} className="data-list" />`;
      const itemLabel = `${JSON.stringify(node.itemTemplate || '{title}')}.replace(/\\{(\\w+)\\}/g, (_, key) => String((item as unknown as Record<string, unknown>)[key] ?? ''))`;
      const remove = node.showRemoveButton && (src?.kind === 'collection' || src?.kind === 'datasource')
        ? `<button type="button" className="row-del-btn" aria-label={'Remove task: ' + label} onClick={() => dispatch({ type: ${JSON.stringify(`remove${toPascalCase(src.name)}At`)}, index: idx })}>×</button>`
        : '';
      const empty = `<li className="data-list-empty">{${JSON.stringify(node.emptyText || 'No items')}}</li>`;
      return `${pad}<${tag} className="data-list">{env.${key}.length ? env.${key}.map((item, idx) => { const label = ${itemLabel}; return <li key={idx}><span>{label}</span>${remove}</li>; }) : ${empty}}</${tag}>`;
    }
    if (node.kind === 'table') {
      const edge = getIncomingEdge(graph.edges, node.id, 'rows');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const key =
        src && (src.kind === 'collection' || src.kind === 'datasource' || src.kind === 'data_query')
          ? sanitizeIdent(src.name)
          : null;
      const ths = (node.columns || []).map((c) => `<th>${c.header}</th>`).join('');
      const tds = (node.columns || []).map((c) => `<td>{String((row as Record<string, unknown>)[${JSON.stringify(c.key)}] ?? '')}</td>`).join('');
      if (!key) return `${pad}<table className="data-table"><thead><tr>${ths}</tr></thead><tbody /></table>`;
      return `${pad}<table className="data-table"><thead><tr>${ths}</tr></thead><tbody>{env.${key}.map((row, idx) => <tr key={idx}>${tds}</tr>)}</tbody></table>`;
    }
    if (node.kind === 'navbar') {
      const links = (node.links || []).map((l) => `<a key=${JSON.stringify(l)} href="#">${l}</a>`).join('');
      return `${pad}<nav className="gen-navbar"><strong>${node.brand}</strong><div className="nav-links">${links}</div></nav>`;
    }
    if (node.kind === 'badge') {
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const body = src ? `{String(env.${sanitizeIdent(src.name)})}` : node.label;
      return `${pad}<span className="badge badge-${node.variant || 'info'}">${body}</span>`;
    }
    if (node.kind === 'avatar') {
      const sz = Math.max(16, Math.floor(node.sizePx || 36));
      return node.src
        ? `${pad}<img className="gen-avatar" src=${JSON.stringify(node.src)} alt=${JSON.stringify(node.alt)} width={${sz}} height={${sz}} />`
        : `${pad}<span className="gen-avatar" role="img" aria-label=${JSON.stringify(node.alt)} style={{ width: ${sz}, height: ${sz} }}>${node.initials || 'LU'}</span>`;
    }
    if (node.kind === 'divider') {
      return node.label
        ? `${pad}<div className="gen-divider-lbl"><span>${node.label}</span></div>`
        : `${pad}<hr className="gen-divider" />`;
    }
    if (node.kind === 'grid') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<div className="gen-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(${Math.max(1, node.columns || 2)}, minmax(0, 1fr))', gap: ${Math.max(0, node.gapPx || 12)} }}>\n${children.join('\n')}\n${pad}</div>`;
    }
    if (node.kind === 'split_view') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<div className="gen-split orient-${node.orientation || 'horizontal'}" style={{ display: 'flex', flexDirection: ${node.orientation === 'vertical' ? "'column'" : "'row'"}, gap: 12 }}>\n${children.join('\n')}\n${pad}</div>`;
    }
    if (node.kind === 'drawer') {
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 4));
      const cond = openSrc ? `Boolean(env.${sanitizeIdent(openSrc.name)})` : 'false';
      return `${pad}{${cond} && <aside className="gen-drawer side-${node.side || 'right'}"><h3>${node.title}</h3>\n${children.join('\n')}\n${pad}</aside>}`;
    }
    if (node.kind === 'nav_rail') {
      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const bindState = actSrc && actSrc.kind === 'state' ? actSrc : null;
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 4));
      const itemsJson = JSON.stringify(node.items || []);
      const clickHandler = bindState
        ? bindState.leanType === 'Nat'
          ? `onClick={() => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: idx })}`
          : `onClick={() => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: it.id })}`
        : '';
      const isActiveExpr = bindState
        ? bindState.leanType === 'Nat'
          ? `state.${sanitizeIdent(bindState.name)} === idx`
          : `state.${sanitizeIdent(bindState.name)} === it.id`
        : 'idx === 0';
      return `${pad}<div className="gen-nav-rail variant-${node.variant || 'sidebar'}" style={{ display: 'flex', gap: 12 }}>\n${pad}  <nav aria-label=${JSON.stringify(node.brand || node.name)} style={{ minWidth: ${Math.max(64, node.widthPx || 200)} }}>\n${pad}    <strong>${node.brand || node.name}</strong>\n${pad}    {${itemsJson}.map((it, idx) => <button type="button" key={it.id} className={${isActiveExpr} ? 'nav-item active' : 'nav-item'} ${clickHandler}>{it.icon ? it.icon + ' ' : ''}{it.label}</button>)}\n${pad}  </nav>\n${pad}  <div className="gen-nav-main" style={{ flex: 1, minWidth: 0 }}>\n${children.join('\n')}\n${pad}  </div>\n${pad}</div>`;
    }
    if (node.kind === 'command_bar') {
      const qEdge = getIncomingEdge(graph.edges, node.id, 'query');
      const qSrc = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
      const qState = qSrc && qSrc.kind === 'state' ? qSrc : null;
      const cmdEdge = getOutgoingEdge(graph.edges, node.id, 'onCommand');
      const cmdAct = cmdEdge ? getNodeById(graph.nodes, cmdEdge.toNode) : null;
      const actClick = cmdAct && cmdAct.kind === 'action' ? `onClick={() => dispatch({ type: ${JSON.stringify(toPascalCase(cmdAct.name))} })}` : '';
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 4));
      const searchJsx = node.showSearch
        ? `<input type="search" placeholder=${JSON.stringify(node.searchPlaceholder || 'Search…')}${qState ? ` value={state.${sanitizeIdent(qState.name)}} onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(qState.name)}`)}, value: e.target.value })}` : ''} />`
        : '';
      return `${pad}<header className="gen-command-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>\n${pad}  <strong>${node.title || node.name}</strong>\n${pad}  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>${searchJsx}{${JSON.stringify(node.items || [])}.map((it) => <button type="button" key={it.id} ${actClick}>{it.label}</button>)}</div>\n${children.join('\n')}\n${pad}</header>`;
    }
    if (node.kind === 'dock_layout') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<section className="gen-dock-layout" aria-label=${JSON.stringify(node.title || node.name)} style={{ minHeight: ${Math.max(200, node.minHeightPx || 360)} }}>\n${children.join('\n')}\n${pad}</section>`;
    }
    if (node.kind === 'dock_pane') {
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 4));
      const inner = `<section className="gen-dock-pane zone-${node.zone || 'center'}"><header>${node.title || node.name}</header>\n${children.join('\n')}\n${pad}</section>`;
      return openSrc ? `${pad}{Boolean(env.${sanitizeIdent(openSrc.name)}) && ${inner}}` : `${pad}${inner}`;
    }
    if (node.kind === 'tab_view') {
      const actEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const bindState = actSrc && actSrc.kind === 'state' ? actSrc : null;
      const children = getViewChildren(graph, node.id);
      const labels = (node.tabs || []).length
        ? (node.tabs || []).map((t) => t.label || t.id)
        : children.map((ch) => (ch.kind === 'tab_page' ? ch.title || ch.name : ch.name));
      const actExpr = bindState ? `Number(state.${sanitizeIdent(bindState.name)})` : '0';
      const tabClick = bindState
        ? `onClick={() => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: idx })}`
        : '';
      const childJsx = children
        .map((ch, idx) => `${pad}  {${actExpr} === ${idx} && (\n${renderJsxNode(ch, indent + 4)}\n${pad}  )}`)
        .join('\n');
      return `${pad}<section className="gen-tab-view variant-${node.variant || 'underline'}">\n${pad}  <div role="tablist">{${JSON.stringify(labels)}.map((lbl, idx) => <button type="button" role="tab" key={idx} aria-selected={${actExpr} === idx} ${tabClick}>{lbl}</button>)}</div>\n${childJsx}\n${pad}</section>`;
    }
    if (node.kind === 'tab_page') {
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      return `${pad}<div role="tabpanel" className="gen-tab-page layout-${node.layout || 'col'}">\n${children.join('\n')}\n${pad}</div>`;
    }
    if (node.kind === 'chart') {
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const key = src && (src.kind === 'collection' || src.kind === 'datasource' || src.kind === 'data_query') ? sanitizeIdent(src.name) : null;
      return `${pad}<figure className="gen-chart"><figcaption>${node.title}</figcaption>${key ? `{env.${key}.map((r, i) => <div key={i}>{String((r as Record<string, unknown>)[${JSON.stringify(node.labelField)}])}: {String((r as Record<string, unknown>)[${JSON.stringify(node.valueField)}])}</div>)}` : ''}</figure>`;
    }
    if (node.kind === 'canvas_2d') {
      return `${pad}<LeanCanvas2DView widthPx={${node.widthPx || 460}} heightPx={${node.heightPx || 260}} bgHex={${JSON.stringify(node.bgHex || '#0f172a')}} showGrid={${Boolean(node.showGrid)}} interactiveDraw={${Boolean(node.interactiveDraw)}} brushColor={${JSON.stringify(node.brushColor || '#38bdf8')}} ariaLabel={${JSON.stringify(node.ariaLabel || node.name)}} env={env as unknown as Record<string, unknown>} />`;
    }
    if (node.kind === 'viewport_3d') {
      return `${pad}<LeanViewport3DView widthPx={${node.widthPx || 460}} heightPx={${node.heightPx || 280}} bgHex={${JSON.stringify(node.bgHex || '#0b1120')}} fovDeg={${node.fovDeg || 45}} enableOrbit={${Boolean(node.enableOrbit)}} ariaLabel={${JSON.stringify(node.ariaLabel || node.name)}} env={env as unknown as Record<string, unknown>} />`;
    }
    if (node.kind === 'rich_document') {
      return `${pad}<LeanRichDocumentView title={${JSON.stringify(node.title || node.name)}} subtitle={${JSON.stringify(node.subtitle || '')}} author={${JSON.stringify(node.author || '')}} pageSize={${JSON.stringify(node.pageSize || 'fluid')}} docTheme={${JSON.stringify(node.docTheme || 'editorial')}} editable={${Boolean(node.editable)}} env={env as unknown as Record<string, unknown>} />`;
    }
    if (node.kind === 'audio_editor') {
      return `${pad}<LeanAudioEditorView title={${JSON.stringify(node.title || node.name)}} widthPx={480} heightPx={240} env={env as unknown as Record<string, unknown>} />`;
    }
    if (node.kind === 'video_editor') {
      return `${pad}<LeanVideoEditorView title={${JSON.stringify(node.title || node.name)}} widthPx={${node.widthPx || 480}} heightPx={${node.heightPx || 280}} env={env as unknown as Record<string, unknown>} />`;
    }
    if (node.kind === 'ribbon') {
      return `${pad}<LeanOfficeRibbonView appTitle={${JSON.stringify(node.appTitle || node.name)}} documentTitle={${JSON.stringify(node.documentTitle || '')}} accentHex={${JSON.stringify(node.accentHex || '#185abd')}} theme={${JSON.stringify(node.theme || 'office_light')}} layoutMode={${JSON.stringify(node.layoutMode || 'classic')}} fileLabel={${JSON.stringify(node.fileLabel || 'File')}} showFileBackstage={${Boolean(node.showFileBackstage)}} showQat={${Boolean(node.showQat)}} showSearch={${Boolean(node.showSearch)}} env={env as unknown as Record<string, unknown>} />`;
    }
    if (node.kind === 'report_document') {
      return `${pad}<LeanReportView name={${JSON.stringify(node.name)}} title={${JSON.stringify(node.title)}} subtitle={${JSON.stringify(node.subtitle || '')}} />`;
    }
    if (node.kind === 'form_builder') {
      return `${pad}<LeanFormBuilderView name={${JSON.stringify(node.name)}} title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'office_document') {
      return `${pad}<LeanOfficeDocumentView name={${JSON.stringify(node.name)}} title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'physics_world') {
      return `${pad}<LeanPhysicsWorldView name={${JSON.stringify(node.name)}} title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'db_workbench') {
      return `${pad}<LeanDbWorkbenchView name={${JSON.stringify(node.name)}} title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'hmi_dcs_console') {
      return `${pad}<LeanHmiDcsConsoleView title={${JSON.stringify(node.title)}} plantName={${JSON.stringify(node.plantName)}} />`;
    }
    if (node.kind === 'hmi_trend_historian') {
      return `${pad}<LeanHmiTrendView title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'ui_shader_surface') {
      return `${pad}<LeanUiShaderSurfaceView title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'shader_compute_studio') {
      return `${pad}<LeanShaderComputeLabView title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'matrix_workbench_view') {
      return `${pad}<LeanUiMatrixWorkbenchView title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'dynsys_scope_view') {
      return `${pad}<LeanUiDynSysScopeView title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'design_artboard_view' || node.kind === 'design_system_board') {
      return `${pad}<LeanUiDesignArtboardView title={${JSON.stringify(node.title)}} />`;
    }
    if (node.kind === 'os_integration_workbench' || node.kind === 'hw_mobile_workbench' || node.kind === 'ui_virtual_list' || node.kind === 'ui_framework_workbench' || node.kind === 'test_workbench_view') {
      return `${pad}<section data-ux-view={${JSON.stringify(node.kind)}} className="leanui-os-hw-card"><strong>{${JSON.stringify(node.title || node.name)}}</strong></section>`;
    }
    if (node.kind === 'ui_atom') {
      return `${pad}<LeanUiAtomView atomKind={${JSON.stringify(node.atomKind)}} text={${JSON.stringify(node.text || '')}} bgHex={${JSON.stringify(node.bgHex || '#0f172a')}} fgHex={${JSON.stringify(node.fgHex || '#f8fafc')}} paddingPx={${node.paddingPx ?? 10}} radiusPx={${node.radiusPx ?? 8}} />`;
    }
    if (node.kind === 'stepper') {
      const edge = getIncomingEdge(graph.edges, node.id, 'active');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const actExpr = src ? `Number(env.${sanitizeIdent(src.name)})` : '0';
      return `${pad}<div className="gen-stepper">{${JSON.stringify(node.steps || [])}.map((s, i) => <span key={i} className={i <= ${actExpr} ? 'step active' : 'step'}>{s}</span>)}</div>`;
    }
    if (node.kind === 'breadcrumb') {
      return `${pad}<nav className="gen-breadcrumb">{${JSON.stringify(node.items || [])}.join(${JSON.stringify(` ${node.separator || '/'} `)})}</nav>`;
    }
    if (node.kind === 'chip_group') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      return `${pad}<div className="gen-chips"><span>${node.label}</span>{${JSON.stringify(node.options || [])}.map((o) => <button type="button" key={o} className={${bindState ? `state.${sanitizeIdent(bindState.name)} === o` : 'false'} ? 'chip active' : 'chip'} ${bindState ? `onClick={() => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: o })}` : ''}>{o}</button>)}</div>`;
    }
    if (node.kind === 'date_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      return `${pad}<label className="field-row"><span>${node.label}</span><input type="${node.mode || 'date'}"${bindState ? ` value={state.${sanitizeIdent(bindState.name)}} onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.value })}` : ''} /></label>`;
    }
    if (node.kind === 'color_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      return `${pad}<label className="field-row"><span>${node.label}</span><input type="color"${bindState ? ` value={state.${sanitizeIdent(bindState.name)}} onChange={(e) => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: e.target.value })}` : ''} /></label>`;
    }
    if (node.kind === 'rating') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const maxS = Math.max(1, node.maxStars || 5);
      return `${pad}<div className="gen-rating"><span>${node.label}</span>{Array.from({ length: ${maxS} }, (_, i) => <button type="button" key={i} ${bindState ? `onClick={() => dispatch({ type: ${JSON.stringify(`set${toPascalCase(bindState.name)}`)}, value: i + 1 })}` : ''}>{${bindState ? `i < state.${sanitizeIdent(bindState.name)}` : 'false'} ? '★' : '☆'}</button>)}</div>`;
    }
    if (node.kind === 'code_block') {
      const edge = getIncomingEdge(graph.edges, node.id, 'code');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const body = src ? `{String(env.${sanitizeIdent(src.name)})}` : `{${JSON.stringify(node.staticCode || '')}}`;
      return `${pad}<div className="gen-code-block"><div className="code-hdr">${node.title} (${node.language})</div><pre><code>${body}</code></pre></div>`;
    }
    if (node.kind === 'tree_view') {
      return `${pad}<div className="gen-tree"><strong>${node.title}</strong><ul>{${JSON.stringify(node.items || [])}.map((it) => <li key={it.id}>{it.label}</li>)}</ul></div>`;
    }
    if (node.kind === 'templated_control') {
      const tplEdge = getIncomingEdge(graph.edges, node.id, 'template');
      const tplNode = tplEdge ? getNodeById(graph.nodes, tplEdge.fromNode) : null;
      const tpl = tplNode && tplNode.kind === 'control_template' ? tplNode : null;
      const resEdge = getIncomingEdge(graph.edges, node.id, 'res') || (tpl ? getIncomingEdge(graph.edges, tpl.id, 'res') : null);
      const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
      const resBundle = resNode && resNode.kind === 'resource' ? resNode : null;
      const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
      const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
      const clkAttr = clkAct && clkAct.kind === 'action' ? ` onClick={() => dispatch({ type: ${JSON.stringify(toPascalCase(clkAct.name))} })}` : '';
      const disabledEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disabledSource = disabledEdge ? getNodeById(graph.nodes, disabledEdge.fromNode) : null;
      const disabledAttr = disabledSource ? ` disabled={Boolean(env.${sanitizeIdent(disabledSource.name)})}` : '';
      const children = getViewChildren(graph, node.id).map((ch) => renderJsxNode(ch, indent + 2));
      const interpRoot = (raw?: string) =>
        interpolateTemplateString(raw, { template: tpl, propValues: node.propValues, resourceBundle: resBundle });
      const partsJsx = (tpl?.parts ?? []).map((p) => {
        if (p.kind === 'content_presenter') return children.join('\n');
        const txt = interpRoot(p.text);
        if (p.kind === 'badge') return `${pad}  <span className="badge">${txt}</span>`;
        if (p.kind === 'button') return `${pad}  <button type="button" className="btn btn-primary"${clkAttr}${disabledAttr}>${txt}</button>`;
        return `${pad}  <div className="tpl-part">${txt}</div>`;
      });

      const renderTplSceneJsx = (sg: SpecGraph, child: ViewNode | TplPartNode, curIndent: number): string => {
        const cpad = ' '.repeat(curIndent);
        if (child.kind === 'tpl_part') {
          if (child.partKind === 'content_presenter') return children.join('\n');
          const txt = interpRoot(child.text);
          if (child.partKind === 'badge') return `${cpad}<span className="badge">${txt}</span>`;
          if (child.partKind === 'button') return `${cpad}<button type="button" className="btn btn-primary"${clkAttr}${disabledAttr}>${txt}</button>`;
          if (child.partKind === 'divider') return `${cpad}<hr className="gen-divider" />`;
          return `${cpad}<div className="tpl-part">${txt}</div>`;
        }
        const wiredStr = (portId: string): string | null => {
          const src = resolveEffectiveSource(sg, child.id, portId);
          if (src?.kind === 'tpl_prop') return interpRoot(`{tpl:${src.propName || src.name}}`);
          if (src?.kind === 'tpl_resource') return interpRoot(`{res:${src.resourceKey || src.name}}`);
          return null;
        };
        const subJsx = getTemplateChildren(sg, child.id)
          .map((ch) => renderTplSceneJsx(sg, ch, curIndent + 2))
          .join('\n');
        switch (child.kind) {
          case 'container':
            return `${cpad}<${child.tag || 'div'} className="card-box layout-${child.layout || 'col'}">\n${subJsx}\n${cpad}</${child.tag || 'div'}>`;
          case 'grid':
            return `${cpad}<div className="gen-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(${Math.max(1, child.columns || 2)}, minmax(0, 1fr))', gap: ${Math.max(0, child.gapPx || 12)} }}>\n${subJsx}\n${cpad}</div>`;
          case 'split_view':
            return `${cpad}<div className="gen-split" style={{ display: 'flex', flexDirection: ${child.orientation === 'vertical' ? "'column'" : "'row'"}, gap: 12 }}>\n${subJsx}\n${cpad}</div>`;
          case 'scroll':
            return `${cpad}<div className="scroll-box" style={{ maxHeight: ${Math.max(80, child.maxHeightPx || 240)}, overflow: 'auto' }}>\n${subJsx}\n${cpad}</div>`;
          case 'card':
            return `${cpad}<section className="card-box"><h3>${interpRoot(child.title || child.name)}</h3>\n${subJsx}\n${cpad}</section>`;
          case 'accordion':
            return `${cpad}<details open={${Boolean(child.defaultOpen)}}><summary>${interpRoot(child.summary || child.name)}</summary>\n${subJsx}\n${cpad}</details>`;
          case 'text': {
            const tag = child.tag === 'badge' ? 'span' : child.tag || 'p';
            const val = wiredStr('text') ?? interpRoot(child.staticText || child.name);
            return `${cpad}<${tag}>${interpRoot(child.prefixText)}${val}${interpRoot(child.suffixText)}</${tag}>`;
          }
          case 'stat': {
            const val = wiredStr('value') ?? interpRoot(child.staticValue || '0');
            return `${cpad}<div className="stat-tile"><span>${interpRoot(child.label || child.name)}</span><strong>${val} ${interpRoot(child.unit)}</strong></div>`;
          }
          case 'badge':
            return `${cpad}<span className="badge">${wiredStr('text') ?? interpRoot(child.label || child.name)}</span>`;
          case 'button':
            return `${cpad}<button type="button" className="btn btn-${child.variant || 'primary'}"${clkAttr}>${interpRoot(child.label || child.name)}</button>`;
          case 'progress':
            return `${cpad}<progress value={${Math.max(0, Number(wiredStr('value') ?? 50) || 0)}} max={${Math.max(1, child.max || 100)}} />`;
          case 'alert':
            return `${cpad}<div className="alert-box"><strong>${interpRoot(child.title || child.name)}</strong><p>${wiredStr('text') ?? interpRoot(child.staticText)}</p></div>`;
          case 'divider':
            return `${cpad}<hr className="gen-divider" />`;
          default:
            return `${cpad}<div className="tpl-part">${interpRoot(('label' in child && child.label) || ('title' in child && child.title) || child.name)}</div>`;
        }
      };

      const viewSceneJsx = tpl?.templateSpecGraph
        ? getTemplateRootViewChildren(tpl.templateSpecGraph)
            .map((ch) => renderTplSceneJsx(tpl.templateSpecGraph!, ch, indent + 2))
            .join('\n')
        : '';
      const combinedJsx = [partsJsx.join('\n'), viewSceneJsx].filter(Boolean).join('\n') || children.join('\n');

      const rootLayout = resolveControlTemplateRootLayout(tpl, interpRoot);
      const rootTag = rootLayout.htmlTag;
      const rootBtnAttrs = rootTag === 'button' ? ` type="button"${clkAttr}${disabledAttr}` : '';
      const styleJson = JSON.stringify(rootLayout.inlineStyles);
      return `${pad}<${rootTag}${rootBtnAttrs} className="${rootLayout.className}" data-template=${JSON.stringify(tpl?.templateName || node.templateName || node.name)} data-root-container=${JSON.stringify(rootLayout.container)} aria-label=${JSON.stringify(node.ariaLabel || node.name)} style={${styleJson}}>\n${combinedJsx}\n${pad}</${rootTag}>`;
    }

    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    const disAttr =
      disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate')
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
${itemInterfaces ? `\n${itemInterfaces}\n` : ''}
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
${leanDefs
  .map((ld) => {
    const info = customFuncs[ld.name];
    const pNames = (info?.params ?? []).map((p) => sanitizeIdent(p.name));
    const pTyped = (info?.params ?? []).map((p) => `${sanitizeIdent(p.name)}: ${p.type === 'Unknown' ? 'number' : leanTypeToTs(p.type)}`);
    const bodyJs = info?.appExpr
      ? ExprEngine.transformExprToJs(info.appExpr, [], collectionSchemas)
      : '0';
    // Keep param identifiers unbound to `env.`
    void pNames;
    return `\nexport function __leanFn_${sanitizeIdent(ld.name)}(${pTyped.join(', ')}): ${info && info.returnType !== 'Unknown' ? leanTypeToTs(info.returnType) : 'number'} {\n  return ${bodyJs};\n}`;
  })
  .join('\n')}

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
${compactView ? `      <style>{${JSON.stringify(COMPACT_VIEW_CSS)}}</style>` : ''}
${jsxTree || '      <div />'}
      ${compactView ? '{invariants.length > 0 && ' : ''}<div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => \`\${i.holds ? '✓' : '✗'} \${i.name}\`).join('  |  ')
          : '✓ Specification active'}
      </div>${compactView ? '}' : ''}
    </div>
  );
}

export default ${appName};
${emitTsDomainAndDi(graph) ? `\n${emitTsDomainAndDi(graph)}` : ''}${emitTsGraphicsRuntime(graph) ? `\n${emitTsGraphicsRuntime(graph)}` : ''}${emitTsRichDocRuntime(graph) ? `\n${emitTsRichDocRuntime(graph)}` : ''}${emitTsMediaRuntime(graph) ? `\n${emitTsMediaRuntime(graph)}` : ''}${emitTsRibbonRuntime(graph) ? `\n${emitTsRibbonRuntime(graph)}` : ''}${emitTsOfficeReportsFormsRuntime(graph) ? `\n${emitTsOfficeReportsFormsRuntime(graph)}` : ''}${emitTsAtomicAndPhysicsRuntime(graph) ? `\n${emitTsAtomicAndPhysicsRuntime(graph)}` : ''}${emitTsCustomDataRuntime(graph) ? `\n${emitTsCustomDataRuntime(graph)}` : ''}${emitTsAtomicCowRuntime(graph) ? `\n${emitTsAtomicCowRuntime(graph)}` : ''}${emitTsDcsRuntime(graph) ? `\n${emitTsDcsRuntime(graph)}` : ''}${emitTsShaderRuntime(graph) ? `\n${emitTsShaderRuntime(graph)}` : ''}${emitTsMatrixDynSysRuntime(graph) ? `\n${emitTsMatrixDynSysRuntime(graph)}` : ''}${emitTsVectorDesignRuntime(graph) ? `\n${emitTsVectorDesignRuntime(graph)}` : ''}${emitOsHardwareReact(graph) ? `\n${emitOsHardwareReact(graph)}` : ''}`;
}
