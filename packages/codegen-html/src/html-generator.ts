import {
  ExprEngine,
  buildStyleInlineCss,
  computeInitialStateMap,
  escapeHtml,
  escapeInlineScriptString,
  getCollectionSchemas,
  getDerivedEvaluationOrder,
  getIncomingEdge,
  getInputLeanType,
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
  resolveResourceValue,
  sanitizeIdent,
  type SpecGraph,
  type SubProgramNode,
  type TplPartNode,
  type ViewNode
} from '@leanui/core';
import { COMPACT_VIEW_CSS, emitHtmlMatrixDynSysRuntime, emitHtmlVectorDesignRuntime, emitJsAtomicAndPhysicsRuntime, emitJsAtomicCowRuntime, emitJsCustomDataRuntime, emitJsDcsRuntime, emitJsDomainAndDi, emitJsGraphicsRuntime, emitJsMediaRuntime, emitJsOfficeReportsFormsRuntime, emitJsRibbonRuntime, emitJsRichDocRuntime, emitJsShaderRuntime, emitOsHardwareHtml } from '@leanui/codegen-common';

function safeInlineJson(value: unknown, space?: number): string {
  return JSON.stringify(value, null, space).replace(/</g, '\\u003c');
}

export function generateStandaloneHtml(graph: SpecGraph): string {
  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  const dataQueries = getNodesByKind(graph.nodes, 'data_query');
  const { ordered: derivedNodes } = getDerivedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const leanDefs = getNodesByKind(graph.nodes, 'lean_def');
  const customFuncs = getLeanDefFunctions(graph.nodes);
  const collectionSchemas = getCollectionSchemas(graph.nodes);
  const styles = getNodesByKind(graph.nodes, 'style');
  const compactView = styles.some((style) => style.density === 'compact');

  const appName = graph.title || 'GeneratedApp';
  const knownNames = [
    ...states.map((s) => s.name),
    ...collections.map((c) => c.name),
    ...dataSources.map((ds) => ds.name),
    ...dataQueries.map((dq) => dq.name),
    ...derivedNodes.map((c) => c.name)
  ];

  const rawInitState = computeInitialStateMap(graph);
  const initStateObj: Record<string, unknown> = {};
  states.forEach((s) => {
    initStateObj[sanitizeIdent(s.name)] = rawInitState[s.name];
  });
  collections.forEach((c) => {
    initStateObj[sanitizeIdent(c.name)] = rawInitState[c.name];
  });
  dataSources.forEach((ds) => {
    initStateObj[sanitizeIdent(ds.name)] = rawInitState[ds.name];
  });

  const computedCode = derivedNodes
    .map((c) => {
      const jsExpr = ExprEngine.transformExprToJs(c.expr, knownNames, collectionSchemas);
      return `      env.${sanitizeIdent(c.name)} = (${jsExpr});`;
    })
    .join('\n');

  const actionCases = actions
    .map((a) => {
      let body = '        break;';
      const guardEdge = getIncomingEdge(graph.edges, a.id, 'guard');
      const guardSrc = guardEdge ? getNodeById(graph.nodes, guardEdge.fromNode) : null;
      const guardKey =
        guardSrc && (guardSrc.kind === 'state' || guardSrc.kind === 'computed' || guardSrc.kind === 'predicate')
          ? sanitizeIdent(guardSrc.name)
          : null;
      try {
        const assigns = ExprEngine.parseActionAssignments(a.expr);
        const lines = assigns.map(({ field, rhs }) => {
          const st = states.find((s) => s.name === field);
          const col = collections.find((c) => c.name === field) || dataSources.find((d) => d.name === field);
          const jsRhs = ExprEngine.transformExprToJs(rhs, knownNames, collectionSchemas);
          if (col) {
            return `        state.${sanitizeIdent(field)} = Array.isArray(${jsRhs}) ? ${jsRhs} : [];`;
          }
          if (st && st.leanType === 'Nat') {
            return `        state.${sanitizeIdent(field)} = Math.max(0, Math.floor(Number(${jsRhs}) || 0));`;
          }
          if (st && st.leanType === 'Int') {
            return `        state.${sanitizeIdent(field)} = Math.trunc(Number(${jsRhs}) || 0);`;
          }
          if (st && st.leanType === 'Bool') {
            return `        state.${sanitizeIdent(field)} = Boolean(${jsRhs});`;
          }
          return `        state.${sanitizeIdent(field)} = String(${jsRhs});`;
        });
        const guardLine = guardKey ? `        if (!env.${guardKey}) break;\n` : '';
        body = `${guardLine}${lines.join('\n')}\n        break;`;
      } catch {
        // Malformed action falls back to no-op
      }
      return `      case ${escapeInlineScriptString(a.name)}:\n${body}`;
    })
    .join('\n');

  const invariantChecks = invariants
    .map((inv) => {
      const jsExpr = ExprEngine.transformExprToJs(inv.expr, knownNames, collectionSchemas);
      return `      { name: ${escapeInlineScriptString(inv.name)}, holds: Boolean(${jsExpr}) }`;
    })
    .join(',\n');

  function getWiredStyleAttr(nodeId: string): string {
    const edge = getIncomingEdge(graph.edges, nodeId, 'style');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && src.kind === 'style') {
      const density = src.density === 'compact' ? ' data-view-density="compact"' : '';
      return ` style="${escapeHtml(buildStyleInlineCss(src, styles))}"${density}`;
    }
    return '';
  }

  function getWiredResText(nodeId: string, key: string | undefined, fallback: string): string {
    const edge = getIncomingEdge(graph.edges, nodeId, 'res');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && src.kind === 'resource' && key) {
      return resolveResourceValue(src, key, src.locales[0] || 'en') ?? fallback;
    }
    return fallback;
  }

  function renderHtmlNode(node: ViewNode | SubProgramNode, indent: number): string {
    const pad = ' '.repeat(indent);
    if (node.kind === 'subprogram') {
      return `${pad}<section class="subprogram-box"><div class="subprogram-title">Sub-Program: ${escapeHtml(node.name)}</div><p class="subprogram-desc">${escapeHtml(node.description || 'Verified nested module')}</p></section>`;
    }
    const styleAttr = getWiredStyleAttr(node.id);
    if (node.kind === 'scroll') {
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      const dirCls = `dir-${node.direction || 'vertical'}`;
      const layCls = `layout-${node.layout || 'col'}`;
      const barCls = `bar-${node.showScrollbar || 'thin'}`;
      const shadowCls = node.showShadows !== false ? 'has-shadows' : '';
      const borderCls = node.bordered !== false ? 'bordered' : '';
      const maxH = Math.max(80, Math.round(node.maxHeightPx ?? 280));
      const maxW = node.maxWidthPx ? `max-width:${Math.round(node.maxWidthPx)}px;` : '';
      const padPx = Math.max(0, Math.round(node.paddingPx ?? 8));
      const inlineStyle = `max-height:${maxH}px;${maxW}padding:${padPx}px;`;
      return `${pad}<div class="gen-scroll ${dirCls} ${layCls} ${barCls} ${shadowCls} ${borderCls}" style="${inlineStyle}" tabindex="0" role="region" aria-label="${escapeHtml(node.name)}">\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'card') {
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<section class="card-box layout-col variant-card"${styleAttr}><header><h3>${escapeHtml(node.title)}</h3><p style="font-size:12px;opacity:.75">${escapeHtml(node.subtitle)}</p></header>\n${inner}\n${pad}</section>`;
    }
    if (node.kind === 'modal') {
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const visAttr = openSrc ? ` data-bind-visible="${escapeHtml(sanitizeIdent(openSrc.name))}"` : '';
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<div class="card-box layout-col variant-card"${styleAttr}${visAttr}><h3>${escapeHtml(node.title)}</h3>\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'accordion') {
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<details class="gen-accordion"${node.defaultOpen ? ' open' : ''}${styleAttr}><summary>${escapeHtml(node.summary)}</summary>\n${inner}\n${pad}</details>`;
    }
    if (node.kind === 'stat') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src ? ` data-bind-text="${escapeHtml(sanitizeIdent(src.name))}" data-suffix="${escapeHtml(node.unit)}"` : '';
      return `${pad}<div class="stat-box"${styleAttr}><span class="stat-lbl">${escapeHtml(node.label)}</span><strong class="stat-val"${bindAttr}>${escapeHtml(node.staticValue)}${escapeHtml(node.unit)}</strong></div>`;
    }
    if (node.kind === 'image') {
      const src = getWiredResText(node.id, node.resourceKey, node.src || '');
      return `${pad}<img class="gen-image" src="${escapeHtml(src)}" alt="${escapeHtml(node.alt)}"${styleAttr} />`;
    }
    if (node.kind === 'slider') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="Nat"` : '';
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><input type="range" min="${node.min}" max="${node.max}" step="${node.step || 1}"${bindAttr} /></label>`;
    }
    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header', 'footer', 'article'].includes(node.tag)
        ? node.tag
        : 'div';
      const cls = `card-box layout-${node.layout} variant-${node.styleVariant}`;
      const inner = getViewChildren(graph, node.id)
        .map((ch) => renderHtmlNode(ch, indent + 2))
        .join('\n');
      return `${pad}<${tag} class="${cls}"${styleAttr}${tag === 'form' ? ' onsubmit="event.preventDefault()"' : ''}>\n${inner}\n${pad}</${tag}>`;
    }
    if (node.kind === 'conditional') {
      const whenEdge = getIncomingEdge(graph.edges, node.id, 'when');
      const whenSrc = whenEdge ? getNodeById(graph.nodes, whenEdge.fromNode) : null;
      const key =
        whenSrc && (whenSrc.kind === 'state' || whenSrc.kind === 'computed' || whenSrc.kind === 'predicate')
          ? sanitizeIdent(whenSrc.name)
          : '';
      const attr = key ? ` data-bind-visible="${escapeHtml(key)}" data-invert="${node.invert ? 'true' : 'false'}"` : '';
      const inner = getViewChildren(graph, node.id)
        .map((ch) => renderHtmlNode(ch, indent + 2))
        .join('\n');
      return `${pad}<div class="cond-box"${attr}>\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'tabs') {
      const tabBtns = (node.tabs || [])
        .map((t, idx) => `<button type="button" class="tab-btn${idx === 0 ? ' active' : ''}" data-tab-idx="${idx}">${escapeHtml(t)}</button>`)
        .join('');
      const inner = getViewChildren(graph, node.id)
        .map((ch) => renderHtmlNode(ch, indent + 2))
        .join('\n');
      return `${pad}<div class="tabs-box"><div class="tabs-bar">${tabBtns}</div>\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'text') {
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindKey =
        src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')
          ? sanitizeIdent(src.name)
          : null;
      const tag = ['h1', 'h2', 'h3', 'p', 'span', 'code'].includes(node.tag) ? node.tag : 'div';
      const cls = node.tag === 'badge' ? 'badge' : `txt-${node.tag}`;
      const bindAttr = bindKey
        ? ` data-bind-text="${escapeHtml(bindKey)}" data-prefix="${escapeHtml(node.prefixText)}" data-suffix="${escapeHtml(node.suffixText)}"`
        : '';
      return `${pad}<${tag} class="${cls}"${bindAttr}>${escapeHtml(bindKey ? '' : node.staticText)}</${tag}>`;
    }
    if (node.kind === 'input') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? sanitizeIdent(src.name) : null;
      const bindType = src && (src.kind === 'state' || src.kind === 'computed') ? src.leanType : getInputLeanType(node.inputType);
      const bindAttr = bindState
        ? ` data-bind-input="${escapeHtml(bindState)}" data-lean-type="${escapeHtml(bindType)}"`
        : '';
      if (node.inputType === 'checkbox') {
        return `${pad}<label class="check-row"><input type="checkbox"${bindAttr} /> <span>${escapeHtml(node.label)}</span></label>`;
      }
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><input type="${escapeHtml(node.inputType)}" placeholder="${escapeHtml(node.placeholder)}"${bindAttr} /></label>`;
    }
    if (node.kind === 'textarea') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="String"` : '';
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><textarea rows="${Math.max(1, node.rows || 3)}" placeholder="${escapeHtml(node.placeholder)}"${bindAttr}></textarea></label>`;
    }
    if (node.kind === 'select') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="String"` : '';
      const opts = (node.options || [])
        .map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`)
        .join('');
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><select${bindAttr}>${opts}</select></label>`;
    }
    if (node.kind === 'toggle') {
      const edge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="Bool"` : '';
      return `${pad}<label class="toggle-row"><input type="checkbox"${bindAttr} /><span class="toggle-track"></span><span>${escapeHtml(node.label)}</span></label>`;
    }
    if (node.kind === 'progress') {
      const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
      const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
      const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
      const valAttr = valSrc && (valSrc.kind === 'state' || valSrc.kind === 'computed') ? ` data-bind-progress="${escapeHtml(sanitizeIdent(valSrc.name))}"` : '';
      const maxAttr = maxSrc && (maxSrc.kind === 'state' || maxSrc.kind === 'computed') ? ` data-bind-max="${escapeHtml(sanitizeIdent(maxSrc.name))}"` : ` data-static-max="${Math.max(1, node.max || 100)}"`;
      return `${pad}<div class="progress-wrap"><div class="progress-head"><span>${escapeHtml(node.label)}</span><span class="progress-pct"></span></div><progress value="0" max="${Math.max(1, node.max || 100)}"${valAttr}${maxAttr}></progress></div>`;
    }
    if (node.kind === 'alert') {
      const visEdge = getIncomingEdge(graph.edges, node.id, 'visible');
      const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
      const visAttr =
        visSrc && (visSrc.kind === 'state' || visSrc.kind === 'computed' || visSrc.kind === 'predicate')
          ? ` data-bind-visible="${escapeHtml(sanitizeIdent(visSrc.name))}"`
          : '';
      return `${pad}<div class="alert-box alert-${escapeHtml(node.variant)}"${visAttr}><strong>${escapeHtml(node.title)}</strong><p>${escapeHtml(node.staticText)}</p></div>`;
    }
    if (node.kind === 'list') {
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const keyAttr =
        src && (src.kind === 'collection' || src.kind === 'datasource' || src.kind === 'data_query')
          ? ` data-bind-list="${escapeHtml(sanitizeIdent(src.name))}"`
          : '';
      const tag = node.ordered ? 'ol' : 'ul';
      return `${pad}<${tag} class="data-list"${keyAttr} data-template="${escapeHtml(node.itemTemplate)}" data-empty="${escapeHtml(node.emptyText)}" data-removable="${node.showRemoveButton ? 'true' : 'false'}"></${tag}>`;
    }
    if (node.kind === 'table') {
      const edge = getIncomingEdge(graph.edges, node.id, 'rows');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const keyAttr =
        src && (src.kind === 'collection' || src.kind === 'datasource' || src.kind === 'data_query')
          ? ` data-bind-table="${escapeHtml(sanitizeIdent(src.name))}"`
          : '';
      const colsJson = escapeHtml(JSON.stringify(node.columns || []));
      const ths = (node.columns || [])
        .map((c) => `<th style="text-align:${c.align || 'left'}">${escapeHtml(c.header)}</th>`)
        .join('');
      const remTh = node.showRemoveButton ? '<th></th>' : '';
      return `${pad}<table class="data-table${node.striped ? ' striped' : ''}"${keyAttr} data-cols="${colsJson}" data-empty="${escapeHtml(node.emptyText)}" data-removable="${node.showRemoveButton ? 'true' : 'false'}"><thead><tr>${ths}${remTh}</tr></thead><tbody></tbody></table>`;
    }
    if (node.kind === 'navbar') {
      const brand = getWiredResText(node.id, node.resourceKey, node.brand || node.name);
      const links = (node.links || []).map((l) => `<a class="nav-link" href="#">${escapeHtml(l)}</a>`).join('');
      return `${pad}<nav class="gen-navbar"${styleAttr}><strong>${escapeHtml(brand)}</strong><div class="nav-links">${links}</div></nav>`;
    }
    if (node.kind === 'badge') {
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src ? ` data-bind-text="${escapeHtml(sanitizeIdent(src.name))}"` : '';
      const lbl = getWiredResText(node.id, node.resourceKey, node.label || node.name);
      return `${pad}<span class="badge badge-${escapeHtml(node.variant || 'info')}"${bindAttr}${styleAttr}>${escapeHtml(lbl)}</span>`;
    }
    if (node.kind === 'avatar') {
      const src = getWiredResText(node.id, node.resourceKey, node.src || '');
      const sz = Math.max(16, Math.floor(node.sizePx || 36));
      return src
        ? `${pad}<img class="gen-avatar" src="${escapeHtml(src)}" alt="${escapeHtml(node.alt)}" width="${sz}" height="${sz}" />`
        : `${pad}<span class="gen-avatar" role="img" aria-label="${escapeHtml(node.alt)}" style="width:${sz}px;height:${sz}px">${escapeHtml(node.initials || 'LU')}</span>`;
    }
    if (node.kind === 'divider') {
      return node.label
        ? `${pad}<div class="gen-divider-lbl"><span>${escapeHtml(node.label)}</span></div>`
        : `${pad}<hr class="gen-divider" />`;
    }
    if (node.kind === 'grid') {
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<div class="gen-grid" style="display:grid;grid-template-columns:repeat(${Math.max(1, node.columns || 2)},minmax(0,1fr));gap:${Math.max(0, node.gapPx || 12)}px">\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'split_view') {
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<div class="gen-split" style="display:flex;flex-direction:${node.orientation === 'vertical' ? 'column' : 'row'};gap:12px">\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'drawer') {
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const visAttr = openSrc ? ` data-bind-visible="${escapeHtml(sanitizeIdent(openSrc.name))}"` : '';
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<aside class="card-box layout-col variant-bordered"${visAttr}><h3>${escapeHtml(node.title)}</h3>\n${inner}\n${pad}</aside>`;
    }
    if (node.kind === 'nav_rail') {
      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const bindState = actSrc && actSrc.kind === 'state' ? sanitizeIdent(actSrc.name) : '';
      const isBottom = node.variant === 'bottom';
      const navBtns = (node.items || [])
        .map(
          (it, idx) =>
            `<button type="button" class="btn btn-secondary nav-rail-item${idx === 0 ? ' active' : ''}" data-nav-rail-btn="${escapeHtml(node.id)}" data-nav-val="${escapeHtml(actSrc?.kind === 'state' && actSrc.leanType === 'Nat' ? String(idx) : it.id)}"${bindState ? ` data-bind-nav-state="${escapeHtml(bindState)}"` : ''}>${it.icon ? `${escapeHtml(it.icon)} ` : ''}${escapeHtml(it.label)}${it.badge ? ` <span class="badge">${escapeHtml(it.badge)}</span>` : ''}</button>`
        )
        .join('');
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<div class="gen-nav-rail variant-${escapeHtml(node.variant || 'sidebar')}" style="display:flex;flex-direction:${isBottom ? 'column-reverse' : 'row'};gap:12px;width:100%"><nav aria-label="${escapeHtml(node.brand || node.name)}" style="display:flex;flex-direction:${isBottom ? 'row' : 'column'};gap:6px;min-width:${isBottom ? '100%' : `${Math.max(64, node.widthPx || 200)}px`};padding:10px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc"><strong>${escapeHtml(node.brand || node.name)}</strong>${navBtns}</nav><div class="layout-col" style="flex:1;min-width:0">\n${inner}\n${pad}</div></div>`;
    }
    if (node.kind === 'command_bar') {
      const qEdge = getIncomingEdge(graph.edges, node.id, 'query');
      const qSrc = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
      const cmdEdge = getOutgoingEdge(graph.edges, node.id, 'onCommand');
      const cmdAct = cmdEdge ? getNodeById(graph.nodes, cmdEdge.toNode) : null;
      const actAttr = cmdAct && cmdAct.kind === 'action' ? ` data-action="${escapeHtml(cmdAct.name)}"` : '';
      const searchHtml = node.showSearch
        ? `<input type="search" placeholder="${escapeHtml(node.searchPlaceholder || 'Search…')}" style="max-width:220px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px"${qSrc && qSrc.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(qSrc.name))}" data-lean-type="String"` : ''} />`
        : '';
      const btns = (node.items || [])
        .map(
          (it) =>
            `<button type="button" class="btn btn-${it.variant === 'primary' ? 'primary' : it.variant === 'danger' ? 'danger' : 'secondary'}"${actAttr}>${it.icon ? `${escapeHtml(it.icon)} ` : ''}${escapeHtml(it.label)}${it.shortcut ? ` <kbd>${escapeHtml(it.shortcut)}</kbd>` : ''}</button>`
        )
        .join('');
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<header class="gen-command-bar" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff"><div><strong>${escapeHtml(node.title || node.name)}</strong>${node.subtitle ? ` <span style="font-size:12px;color:#64748b">${escapeHtml(node.subtitle)}</span>` : ''}</div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${searchHtml}${btns}${inner}</div></header>`;
    }
    if (node.kind === 'dock_layout') {
      const children = getViewChildren(graph, node.id);
      const panes = children.filter((c) => c.kind === 'dock_pane');
      const leftPanes = panes.filter((p) => p.zone === 'left');
      const rightPanes = panes.filter((p) => p.zone === 'right');
      const bottomPanes = panes.filter((p) => p.zone === 'bottom');
      const centerPanes = panes.filter((p) => p.zone === 'center' || p.zone === 'floating');
      const others = children.filter((c) => c.kind !== 'dock_pane');
      const cols = [
        node.showLeft && leftPanes.length ? `${Math.max(120, node.leftSizePx || 210)}px` : '',
        'minmax(0,1fr)',
        node.showRight && rightPanes.length ? `${Math.max(120, node.rightSizePx || 230)}px` : ''
      ]
        .filter(Boolean)
        .join(' ');
      const leftHtml = node.showLeft && leftPanes.length ? `<div class="dock-zone dock-left">${leftPanes.map((p) => renderHtmlNode(p, indent + 4)).join('\n')}</div>` : '';
      const centerHtml = `<div class="dock-zone dock-center" style="min-width:0">${[...centerPanes, ...others].map((p) => renderHtmlNode(p, indent + 4)).join('\n')}</div>`;
      const rightHtml = node.showRight && rightPanes.length ? `<div class="dock-zone dock-right">${rightPanes.map((p) => renderHtmlNode(p, indent + 4)).join('\n')}</div>` : '';
      const bottomHtml = node.showBottom && bottomPanes.length ? `<div class="dock-zone dock-bottom" style="border-top:1px solid #e2e8f0;padding-top:8px">${bottomPanes.map((p) => renderHtmlNode(p, indent + 4)).join('\n')}</div>` : '';
      return `${pad}<section class="gen-dock-layout" aria-label="${escapeHtml(node.title || node.name)}" style="display:flex;flex-direction:column;gap:8px;min-height:${Math.max(200, node.minHeightPx || 360)}px;padding:10px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc"><div style="display:grid;grid-template-columns:${cols};gap:8px;flex:1;min-height:0">${leftHtml}${centerHtml}${rightHtml}</div>${bottomHtml}</section>`;
    }
    if (node.kind === 'dock_pane') {
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const visAttr = openSrc ? ` data-bind-visible="${escapeHtml(sanitizeIdent(openSrc.name))}"` : '';
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<section class="gen-dock-pane zone-${escapeHtml(node.zone || 'center')}"${visAttr} style="border:1px solid #e2e8f0;border-radius:8px;background:#ffffff;overflow:hidden"><header style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700"><span>${node.icon ? `${escapeHtml(node.icon)} ` : ''}${escapeHtml(node.title || node.name)}</span>${node.badge ? `<span class="badge">${escapeHtml(node.badge)}</span>` : ''}</header><div class="layout-col" style="padding:10px">\n${inner}\n${pad}</div></section>`;
    }
    if (node.kind === 'tab_view') {
      const actEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const children = getViewChildren(graph, node.id);
      const tabDefs = (node.tabs || []).length
        ? node.tabs
        : children.map((ch, idx) => ({
            id: `tab_${idx}`,
            label: ch.kind === 'tab_page' ? ch.title || ch.name : ch.name,
            icon: ch.kind === 'tab_page' ? ch.icon : undefined,
            badge: ch.kind === 'tab_page' ? ch.badge : undefined
          }));
      const isVert = node.variant === 'vertical' || node.tabPosition === 'left';
      const tabBtns = tabDefs
        .map(
          (t, idx) =>
            `<button type="button" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}" class="btn ${idx === 0 ? 'btn-primary' : 'btn-secondary'}" data-tab-view="${escapeHtml(node.id)}" data-tab-idx="${idx}"${actSrc && actSrc.kind === 'state' ? ` data-bind-tab-state="${escapeHtml(sanitizeIdent(actSrc.name))}"` : ''}>${t.icon ? `${escapeHtml(t.icon)} ` : ''}${escapeHtml(t.label)}${t.badge ? ` <span class="badge">${escapeHtml(t.badge)}</span>` : ''}</button>`
        )
        .join('');
      const panels = children
        .map(
          (ch, idx) =>
            `<div role="tabpanel" data-tab-panel="${escapeHtml(node.id)}" data-panel-idx="${idx}"${idx === 0 ? '' : ' hidden'}>\n${renderHtmlNode(ch, indent + 4)}\n${pad}  </div>`
        )
        .join('\n');
      return `${pad}<section class="gen-tab-view variant-${escapeHtml(node.variant || 'underline')}" style="display:flex;flex-direction:${isVert ? 'row' : node.tabPosition === 'bottom' ? 'column-reverse' : 'column'};gap:8px;border:1px solid #e2e8f0;border-radius:10px;padding:10px;background:#ffffff"><div role="tablist" style="display:flex;flex-direction:${isVert ? 'column' : 'row'};gap:6px;flex-wrap:wrap">${tabBtns}</div><div style="flex:1;min-width:0">\n${panels}\n${pad}</div></section>`;
    }
    if (node.kind === 'tab_page') {
      const inner = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      return `${pad}<div class="gen-tab-page layout-${escapeHtml(node.layout || 'col')}" data-title="${escapeHtml(node.title || node.name)}">\n${inner}\n${pad}</div>`;
    }
    if (node.kind === 'chart') {
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const keyAttr = src ? ` data-bind-list="${escapeHtml(sanitizeIdent(src.name))}"` : '';
      return `${pad}<figure class="gen-chart"><figcaption style="font-weight:600;margin-bottom:6px">${escapeHtml(node.title)}</figcaption><ul class="data-list"${keyAttr} data-template="{${escapeHtml(node.labelField)}}: {${escapeHtml(node.valueField)}}" data-empty="No data"></ul></figure>`;
    }
    if (node.kind === 'canvas_2d') {
      return `${pad}<div style="content-visibility:auto;contain-intrinsic-size:auto 280px"><canvas data-lean-canvas2d="${escapeHtml(node.name)}" width="${node.widthPx || 460}" height="${node.heightPx || 260}" data-bg="${escapeHtml(node.bgHex || '#0f172a')}" role="img" aria-label="${escapeHtml(node.ariaLabel || node.name)}" style="width:100%;max-width:${node.widthPx || 460}px;border-radius:8px;border:1px solid #334155"></canvas></div>`;
    }
    if (node.kind === 'viewport_3d') {
      return `${pad}<div style="content-visibility:auto;contain-intrinsic-size:auto 300px"><canvas data-lean-viewport3d="${escapeHtml(node.name)}" width="${node.widthPx || 460}" height="${node.heightPx || 280}" data-bg="${escapeHtml(node.bgHex || '#0b1120')}" role="img" aria-label="${escapeHtml(node.ariaLabel || node.name)}" style="width:100%;max-width:${node.widthPx || 460}px;border-radius:8px;border:1px solid #334155"></canvas></div>`;
    }
    if (node.kind === 'rich_document') {
      return `${pad}<article data-lean-richdoc="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}" data-subtitle="${escapeHtml(node.subtitle || '')}" data-author="${escapeHtml(node.author || '')}" ${node.editable ? 'contenteditable="true"' : ''} style="border:1px solid #cbd5e1;border-radius:10px;padding:18px;background:#ffffff;color:#0f172a"></article>`;
    }
    if (node.kind === 'audio_editor') {
      const lazyAttr = node.lazyLoad ? ' loading="lazy"' : '';
      return `${pad}<section data-lean-audioed="${escapeHtml(node.name)}" style="border:1px solid #1e293b;border-radius:10px;padding:12px;background:#0b1220;color:#e2e8f0"><div style="font-weight:600;margin-bottom:6px">${escapeHtml(node.title || node.name)}</div><canvas width="440" height="110" style="width:100%;border-radius:6px"></canvas><audio controls${lazyAttr} style="width:100%;margin-top:8px"></audio></section>`;
    }
    if (node.kind === 'video_editor') {
      const w = Math.max(160, Math.round(node.widthPx || 320));
      const h = Math.max(100, Math.round(node.heightPx || 180));
      return `${pad}<section data-lean-videoed="${escapeHtml(node.name)}" data-frame="0" style="border:1px solid #1e293b;border-radius:10px;padding:12px;background:#0b1220;color:#e2e8f0"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><strong>${escapeHtml(node.title || node.name)}</strong><span data-frame-label style="font-size:12px;color:#94a3b8">Frame 1</span><span><button type="button" onclick="const s=this.closest('[data-lean-videoed]');s.dataset.frame=String(Math.max(0,(Number(s.dataset.frame||0)-1)));render()">-1f</button> <button type="button" onclick="const s=this.closest('[data-lean-videoed]');s.dataset.frame=String((Number(s.dataset.frame||0)+1));render()">+1f</button></span></div><canvas width="${w}" height="${h}" style="width:100%;max-width:${w}px;border-radius:6px;image-rendering:pixelated"></canvas></section>`;
    }
    if (node.kind === 'ribbon') {
      return `${pad}<section data-lean-ribbon="${escapeHtml(node.name)}" data-accent="${escapeHtml(node.accentHex || '#185abd')}" data-file-label="${escapeHtml(node.fileLabel || 'File')}" data-active-tab="${escapeHtml(node.activeTabId || 'home')}" style="border:1px solid #d0d7e2;border-radius:8px;overflow:hidden;container-type:inline-size"></section>`;
    }
    if (node.kind === 'report_document') {
      return `${pad}<section data-lean-report="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:16px;background:#ffffff;color:#0f172a"><h2 style="margin:0 0 6px;color:${escapeHtml(node.themeHex || '#2563eb')}">${escapeHtml(node.title)}</h2><p style="margin:0;color:#64748b">${escapeHtml(node.subtitle || 'Data-Driven Banded Report · PDF / Word / Excel / PowerPoint')}</p></section>`;
    }
    if (node.kind === 'form_builder') {
      return `${pad}<section data-lean-form="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:16px;background:#ffffff;color:#0f172a"><h2 style="margin:0 0 6px;color:#10b981">${escapeHtml(node.title)}</h2><p style="margin:0;color:#64748b">${escapeHtml(node.subtitle || 'Provable Multi-Step Form · PDF / Word Export')}</p></section>`;
    }
    if (node.kind === 'office_document') {
      return `${pad}<section data-lean-office="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:16px;background:#ffffff;color:#0f172a"><h2 style="margin:0 0 6px;color:${escapeHtml(node.themeHex || '#185abd')}">${escapeHtml(node.title)}</h2><p style="margin:0;color:#64748b">${escapeHtml(node.subject || 'Word (.docx) · Excel (.xlsx) · PowerPoint (.pptx) · Vector PDF')}</p></section>`;
    }
    if (node.kind === 'physics_world') {
      return `${pad}<section data-lean-physics="${escapeHtml(node.name)}" style="border:1px solid #334155;border-radius:12px;padding:12px;background:${escapeHtml(node.bgHex || '#0f172a')};color:#f8fafc"></section>`;
    }
    if (node.kind === 'db_workbench') {
      return `${pad}<section data-lean-dbworkbench="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'hmi_dcs_console') {
      return `${pad}<section data-lean-dcs-console="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'hmi_trend_historian') {
      return `${pad}<section data-lean-dcs-trend="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'ui_shader_surface') {
      return `${pad}<section data-lean-shader-surface="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'shader_compute_studio') {
      return `${pad}<section data-lean-shader-compute="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'matrix_workbench_view') {
      return `${pad}<section data-matrix-workbench="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}" style="border:1px solid #334155;border-radius:10px;padding:12px;background:#0f172a;color:#e2e8f0"><strong>🧮 ${escapeHtml(node.title || node.name)}</strong><pre data-matrix-out style="margin-top:8px;font-size:11px;background:#020617;padding:8px;border-radius:6px">Matrix Engine Ready</pre></section>`;
    }
    if (node.kind === 'dynsys_scope_view') {
      return `${pad}<section data-dynsys-scope="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}" style="border:1px solid #334155;border-radius:10px;padding:12px;background:#0f172a;color:#e2e8f0"><strong>📐 ${escapeHtml(node.title || node.name)}</strong><div style="font-size:11px;color:#34d399;margin-top:4px">Dynamic Systems ODE45 · WebGPU RK4 Batch Sweep</div></section>`;
    }
    if (node.kind === 'design_artboard_view') {
      return `${pad}<section data-design-artboard="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'os_integration_workbench') {
      return `${pad}<section data-os-workbench="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc"><strong>${escapeHtml(node.title || node.name)}</strong><div style="font-size:12px;color:#475569;margin-top:4px">OS Windowing · Rich Clipboard · File/Media Pickers · Notifications · Permissions</div></section>`;
    }
    if (node.kind === 'hw_mobile_workbench') {
      return `${pad}<section data-hw-workbench="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc"><strong>${escapeHtml(node.title || node.name)}</strong><div style="font-size:12px;color:#475569;margin-top:4px">Camera · BLE · Serial UART · USB/HID · NFC · Biometrics · Multi-Touch &amp; Haptics</div></section>`;
    }
    if (node.kind === 'ui_virtual_list') {
      return `${pad}<section data-virtual-list="${escapeHtml(node.name)}" role="list" aria-label="${escapeHtml(node.ariaLabel || node.title)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc"><strong>${escapeHtml(node.title || node.name)}</strong><div style="font-size:12px;color:#475569;margin-top:4px">${node.itemCount} virtualized rows · ${node.itemHeightPx}px row height · Swipe (${escapeHtml(node.swipeLeftAction)} / ${escapeHtml(node.swipeRightAction)})</div></section>`;
    }
    if (node.kind === 'ui_framework_workbench') {
      return `${pad}<section data-framework-ux-workbench="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc"><strong>${escapeHtml(node.title || node.name)}</strong><div style="font-size:12px;color:#475569;margin-top:4px">Declarative Springs · Router &amp; Deep Links · A11y/i18n/RTL · Breakpoints &amp; Overlays · Async Suspense</div></section>`;
    }
    if (node.kind === 'test_workbench_view') {
      return `${pad}<section data-test-workbench="${escapeHtml(node.name)}" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc"><strong>🧪 ${escapeHtml(node.title || node.name)}</strong><div style="font-size:12px;color:#475569;margin-top:4px">Automated Unit · Headless UI · Visual Raster Diff · UI/Logic Tree Diff · 44-Target E2E</div></section>`;
    }
    if (node.kind === 'design_system_board') {
      return `${pad}<section data-design-system="${escapeHtml(node.name)}" data-title="${escapeHtml(node.title || node.name)}"></section>`;
    }
    if (node.kind === 'ui_atom') {
      return `${pad}<div data-ui-atom="${escapeHtml(node.atomKind)}" style="background:${escapeHtml(node.bgHex || '#0f172a')};color:${escapeHtml(node.fgHex || '#f8fafc')};padding:${node.paddingPx ?? 10}px;border-radius:${node.radiusPx ?? 8}px">${escapeHtml(node.text || '')}</div>`;
    }
    if (node.kind === 'stepper') {
      const stepsHtml = (node.steps || []).map((s, i) => `<span class="badge">${i + 1}. ${escapeHtml(s)}</span>`).join(' ');
      return `${pad}<div class="layout-row">${stepsHtml}</div>`;
    }
    if (node.kind === 'breadcrumb') {
      return `${pad}<nav style="font-size:12px;color:#64748b">${(node.items || []).map(escapeHtml).join(` ${escapeHtml(node.separator || '/')} `)}</nav>`;
    }
    if (node.kind === 'chip_group') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="String"` : '';
      const opts = (node.options || []).map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join('');
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><select${bindAttr}>${opts}</select></label>`;
    }
    if (node.kind === 'date_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="String"` : '';
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><input type="${escapeHtml(node.mode || 'date')}"${bindAttr} /></label>`;
    }
    if (node.kind === 'color_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="String"` : '';
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><input type="color"${bindAttr} /></label>`;
    }
    if (node.kind === 'rating') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src && src.kind === 'state' ? ` data-bind-input="${escapeHtml(sanitizeIdent(src.name))}" data-lean-type="Nat"` : '';
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)} (0–${Math.max(1, node.maxStars || 5)}★)</span><input type="range" min="0" max="${Math.max(1, node.maxStars || 5)}"${bindAttr} /></label>`;
    }
    if (node.kind === 'code_block') {
      const edge = getIncomingEdge(graph.edges, node.id, 'code');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindAttr = src ? ` data-bind-text="${escapeHtml(sanitizeIdent(src.name))}"` : '';
      return `${pad}<div class="card-box layout-col variant-bordered"><div style="font-size:11px;font-weight:700">${escapeHtml(node.title)} (${escapeHtml(node.language)})</div><pre class="txt-code" style="overflow:auto;white-space:pre-wrap"><code${bindAttr}>${escapeHtml(node.staticCode || '')}</code></pre></div>`;
    }
    if (node.kind === 'tree_view') {
      const lis = (node.items || []).map((it) => `<li>${escapeHtml(it.label)}${it.badge ? ` <span class="badge">${escapeHtml(it.badge)}</span>` : ''}</li>`).join('');
      return `${pad}<div class="card-box layout-col variant-bordered"><strong>${escapeHtml(node.title)}</strong><ul class="data-list">${lis}</ul></div>`;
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
      const actAttr = clkAct && clkAct.kind === 'action' ? ` data-action="${escapeHtml(clkAct.name)}"` : '';
      const disabledEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disabledSource = disabledEdge ? getNodeById(graph.nodes, disabledEdge.fromNode) : null;
      const disabledAttr = disabledSource ? ` data-bind-disabled="${escapeHtml(sanitizeIdent(disabledSource.name))}"` : '';
      const childrenHtml = getViewChildren(graph, node.id).map((ch) => renderHtmlNode(ch, indent + 2)).join('\n');
      const interpRoot = (raw?: string) =>
        interpolateTemplateString(raw, { template: tpl, propValues: node.propValues, resourceBundle: resBundle });
      const partsHtml = (tpl?.parts ?? []).map((p) => {
        if (p.kind === 'content_presenter') return childrenHtml;
        const txt = interpRoot(p.text);
        const bg = interpRoot(p.bg);
        const fg = interpRoot(p.fg);
        const st = `${bg ? `background:${escapeHtml(bg)};` : ''}${fg ? `color:${escapeHtml(fg)};` : ''}`;
        if (p.kind === 'badge') return `${pad}  <span class="badge" style="${st}">${escapeHtml(txt)}</span>`;
        if (p.kind === 'button') return `${pad}  <button type="button" class="btn btn-primary"${actAttr}${disabledAttr} style="${st}">${escapeHtml(txt)}</button>`;
        return `${pad}  <div style="${st}">${escapeHtml(txt)}</div>`;
      }).join('\n');

      // Also recursively emit any full-scene ViewNodes composed inside tpl.templateSpecGraph!
      const renderTplSceneHtml = (
        sg: SpecGraph,
        child: ViewNode | TplPartNode,
        curIndent: number
      ): string => {
        const cpad = ' '.repeat(curIndent);
        if (child.kind === 'tpl_part') {
          if (child.partKind === 'content_presenter') return childrenHtml;
          const txt = interpRoot(child.text);
          if (child.partKind === 'badge') return `${cpad}<span class="badge">${escapeHtml(txt)}</span>`;
          if (child.partKind === 'button') return `${cpad}<button type="button" class="btn btn-primary"${actAttr}${disabledAttr}>${escapeHtml(txt)}</button>`;
          if (child.partKind === 'divider') return `${cpad}<hr class="gen-divider" />`;
          return `${cpad}<div>${escapeHtml(txt)}</div>`;
        }
        const wiredStr = (portId: string): string | null => {
          const src = resolveEffectiveSource(sg, child.id, portId);
          if (src?.kind === 'tpl_prop') return interpRoot(`{tpl:${src.propName || src.name}}`);
          if (src?.kind === 'tpl_resource') return interpRoot(`{res:${src.resourceKey || src.name}}`);
          return null;
        };
        const subInner = getTemplateChildren(sg, child.id)
          .map((ch) => renderTplSceneHtml(sg, ch, curIndent + 2))
          .join('\n');
        switch (child.kind) {
          case 'container':
            return `${cpad}<${child.tag || 'div'} class="card-box layout-${child.layout || 'col'} variant-${child.styleVariant || 'plain'}">\n${subInner}\n${cpad}</${child.tag || 'div'}>`;
          case 'grid':
            return `${cpad}<div class="gen-grid" style="display:grid;grid-template-columns:repeat(${Math.max(1, child.columns || 2)},minmax(0,1fr));gap:${Math.max(0, child.gapPx || 12)}px">\n${subInner}\n${cpad}</div>`;
          case 'split_view':
            return `${cpad}<div class="gen-split" style="display:flex;flex-direction:${child.orientation === 'vertical' ? 'column' : 'row'};gap:12px">\n${subInner}\n${cpad}</div>`;
          case 'scroll':
            return `${cpad}<div class="scroll-box" style="max-height:${Math.max(80, child.maxHeightPx || 240)}px;overflow:auto">\n${subInner}\n${cpad}</div>`;
          case 'card':
            return `${cpad}<section class="card-box layout-col variant-card"><h3>${escapeHtml(interpRoot(child.title || child.name))}</h3>${child.subtitle ? `<p>${escapeHtml(interpRoot(child.subtitle))}</p>` : ''}\n${subInner}\n${cpad}</section>`;
          case 'accordion':
            return `${cpad}<details class="acc-box"${child.defaultOpen ? ' open' : ''}><summary>${escapeHtml(interpRoot(child.summary || child.name))}</summary>\n${subInner}\n${cpad}</details>`;
          case 'conditional':
          case 'tabs':
          case 'modal':
          case 'drawer':
            return `${cpad}<div class="card-box layout-col variant-plain">\n${subInner}\n${cpad}</div>`;
          case 'text': {
            const val = wiredStr('text') ?? interpRoot(child.staticText || child.name);
            const tag = child.tag === 'badge' ? 'span' : child.tag || 'p';
            return `${cpad}<${tag}${child.tag === 'badge' ? ' class="badge"' : ''}>${escapeHtml(interpRoot(child.prefixText))}${escapeHtml(val)}${escapeHtml(interpRoot(child.suffixText))}</${tag}>`;
          }
          case 'stat': {
            const val = wiredStr('value') ?? interpRoot(child.staticValue || '0');
            return `${cpad}<div class="stat-tile"><div class="stat-label">${escapeHtml(interpRoot(child.label || child.name))}</div><div class="stat-value">${escapeHtml(val)} ${escapeHtml(interpRoot(child.unit))}</div></div>`;
          }
          case 'badge':
            return `${cpad}<span class="badge badge-${child.variant || 'info'}">${escapeHtml(wiredStr('text') ?? interpRoot(child.label || child.name))}</span>`;
          case 'button':
            return `${cpad}<button type="button" class="btn btn-${child.variant || 'primary'}"${actAttr}>${escapeHtml(interpRoot(child.label || child.name))}</button>`;
          case 'progress': {
            const v = Math.max(0, Number(wiredStr('value') ?? 50) || 0);
            return `${cpad}<div class="progress-wrap"><span>${escapeHtml(interpRoot(child.label || child.name))}</span><progress value="${v}" max="${Math.max(1, child.max || 100)}"></progress></div>`;
          }
          case 'alert':
            return `${cpad}<div class="alert-box alert-${child.variant || 'info'}"><strong>${escapeHtml(interpRoot(child.title || child.name))}</strong><p>${escapeHtml(wiredStr('text') ?? interpRoot(child.staticText))}</p></div>`;
          case 'avatar':
            return `${cpad}<span class="gen-avatar" role="img" aria-label="${escapeHtml(interpRoot(child.alt || child.name))}">${escapeHtml(interpRoot(child.initials || 'LU'))}</span>`;
          case 'divider':
            return child.label ? `${cpad}<div class="gen-divider-lbl"><span>${escapeHtml(interpRoot(child.label))}</span></div>` : `${cpad}<hr class="gen-divider" />`;
          case 'stepper':
            return `${cpad}<div class="layout-row">${(child.steps || []).map((s, i) => `<span class="badge">${i + 1}. ${escapeHtml(interpRoot(s))}</span>`).join(' ')}</div>`;
          case 'breadcrumb':
            return `${cpad}<nav>${(child.items || []).map((s) => escapeHtml(interpRoot(s))).join(` ${escapeHtml(child.separator || '/')} `)}</nav>`;
          case 'rating': {
            const stars = Math.max(0, Number(wiredStr('value') ?? 4) || 0);
            return `${cpad}<div>${escapeHtml(interpRoot(child.label || child.name))}: ${'★'.repeat(Math.min(child.maxStars || 5, stars))}</div>`;
          }
          case 'code_block':
            return `${cpad}<pre class="txt-code"><code>${escapeHtml(wiredStr('code') ?? interpRoot(child.staticCode || ''))}</code></pre>`;
          case 'image':
            return `${cpad}<img src="${escapeHtml(interpRoot(child.src))}" alt="${escapeHtml(interpRoot(child.alt || child.name))}" />`;
          default:
            return `${cpad}<div>${escapeHtml(interpRoot(('label' in child && child.label) || ('title' in child && child.title) || child.name))}</div>`;
        }
      };

      const viewSceneHtml = tpl?.templateSpecGraph
        ? getTemplateRootViewChildren(tpl.templateSpecGraph)
            .map((ch) => renderTplSceneHtml(tpl.templateSpecGraph!, ch, indent + 2))
            .join('\n')
        : '';
      const combinedBody = [partsHtml, viewSceneHtml].filter(Boolean).join('\n') || childrenHtml;

      const rootLayout = resolveControlTemplateRootLayout(tpl, interpRoot);
      const camelToKebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      const rootInlineCss = Object.entries(rootLayout.inlineStyles)
        .map(([k, v]) => `${camelToKebab(k)}:${escapeHtml(v)}`)
        .join(';');
      const mergedStyle = styleAttr
        ? styleAttr.replace(/style="([^"]*)"/, (_, existing) => `style="${rootInlineCss};${existing}"`)
        : ` style="${rootInlineCss}"`;
      const rootTag = rootLayout.htmlTag;
      const rootBtnAttrs = rootTag === 'button' ? ` type="button"${actAttr}${disabledAttr}` : '';
      const rootCls =
        rootLayout.container === 'panel' || rootLayout.container === 'stack' || rootTag === 'button'
          ? rootLayout.className
          : `card-box variant-bordered ${rootLayout.className}`;
      return `${pad}<${rootTag}${rootBtnAttrs} class="${rootCls}" data-template="${escapeHtml(tpl?.templateName || node.templateName || node.name)}" data-root-container="${rootLayout.container}" aria-label="${escapeHtml(node.ariaLabel || node.name)}"${mergedStyle}>\n${combinedBody}\n${pad}</${rootTag}>`;
    }
    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
    const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
    const disAttr =
      disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate')
        ? ` data-bind-disabled="${escapeHtml(sanitizeIdent(disSrc.name))}"`
        : '';
    const actAttr = clkAct && clkAct.kind === 'action' ? ` data-action="${escapeHtml(clkAct.name)}"` : '';
    const refAttr = clkAct && clkAct.kind === 'datasource' ? ` data-refresh-ds="${escapeHtml(sanitizeIdent(clkAct.name))}"` : '';
    return `${pad}<button type="button" class="btn btn-${escapeHtml(node.variant)}"${disAttr}${actAttr}${refAttr}>${escapeHtml(node.label)}</button>`;
  }

    const dataSourceSpecs = dataSources.map((ds) => {
      const paramEdge = getIncomingEdge(graph.edges, ds.id, 'param');
      const paramSrc = paramEdge ? getNodeById(graph.nodes, paramEdge.fromNode) : null;
      return {
        key: sanitizeIdent(ds.name),
        provider: ds.provider,
        endpoint: ds.endpoint,
        method: ds.method || 'GET',
        responsePath: ds.responsePath || '',
        hnFeed: ds.hnFeed || 'top',
        limit: ds.limit ?? 15,
        autoLoad: ds.autoLoad !== false,
        paramKey: paramSrc && paramSrc.kind === 'state' ? sanitizeIdent(paramSrc.name) : null,
        schema: ds.schema.map((f) => ({ name: f.name, type: f.type, sourceKey: f.sourceKey || '' }))
      };
    });
    const dataQuerySpecs = dataQueries.map((dq) => {
      const srcEdge = getIncomingEdge(graph.edges, dq.id, 'source');
      const srcNode = srcEdge ? getNodeById(graph.nodes, srcEdge.fromNode) : null;
      const joinEdge = getIncomingEdge(graph.edges, dq.id, 'joinWith');
      const joinNode = joinEdge ? getNodeById(graph.nodes, joinEdge.fromNode) : null;
      const filterEdge = getIncomingEdge(graph.edges, dq.id, 'filter');
      const filterNode = filterEdge ? getNodeById(graph.nodes, filterEdge.fromNode) : null;
      return {
        key: sanitizeIdent(dq.name),
        sourceKey: srcNode ? sanitizeIdent(srcNode.name) : '',
        joinKey: joinNode ? sanitizeIdent(joinNode.name) : '',
        joinType: dq.joinType || 'none',
        joinLocalKey: dq.joinLocalKey || '',
        joinForeignKey: dq.joinForeignKey || '',
        joinPrefix: dq.joinPrefix || '',
        whereExpr: (dq.whereExpr || '').trim(),
        searchField: dq.searchField || '',
        filterKey: filterNode ? sanitizeIdent(filterNode.name) : '',
        sortBy: dq.sortBy || '',
        sortDir: dq.sortDir || 'desc',
        limit: dq.limit || 0,
        aggregateField: dq.aggregateField || ''
      };
    });

    const markup = getRootViews(graph)
      .map((r) => renderHtmlNode(r, 4))
      .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(appName)} — Generated by LeanUI Studio</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #fafafa;
      color: #09090b;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .app-root { width: 100%; max-width: 560px; display: flex; flex-direction: column; gap: 16px; }
    .card-box { display: flex; gap: 12px; width: 100%; }
    .layout-col { flex-direction: column; }
    .layout-row { flex-direction: row; flex-wrap: wrap; align-items: center; }
    .layout-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
    .variant-card { background: #ffffff; border: 1px solid #d4d4d8; border-radius: 10px; padding: 20px; box-shadow: 0 2px 10px rgba(9, 9, 11, 0.06); }
    .variant-bordered { background: #fafafa; border: 1px solid #d4d4d8; border-radius: 8px; padding: 14px; }
    .gen-scroll { --scrollbar-thumb: #a1a1aa; --scrollbar-track: #ededef; display: flex; gap: 10px; width: 100%; overscroll-behavior: contain; scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track); scrollbar-width: thin; position: relative; }
    .gen-scroll.dir-vertical { overflow-y: auto; overflow-x: hidden; }
    .gen-scroll.dir-horizontal { overflow-x: auto; overflow-y: hidden; }
    .gen-scroll.dir-both { overflow: auto; }
    .gen-scroll.bar-auto { scrollbar-width: auto; }
    .gen-scroll.bar-hidden { scrollbar-width: none; }
    .gen-scroll.bordered { border: 1px solid #d4d4d8; border-radius: 8px; background: #ffffff; }
    .gen-scroll.has-shadows { container-type: scroll-state; }
    @supports not (scrollbar-color: auto) { .gen-scroll { scrollbar-width: auto; } .gen-scroll::-webkit-scrollbar { width: 8px; height: 8px; } .gen-scroll::-webkit-scrollbar-track { background: var(--scrollbar-track); } .gen-scroll::-webkit-scrollbar-thumb { background: var(--scrollbar-thumb); border-radius: 99px; } }
    .txt-h1 { font-size: 22px; font-weight: 700; }
    .txt-h2 { font-size: 18px; font-weight: 700; }
    .txt-h3 { font-size: 15px; font-weight: 600; color: #3f3f46; }
    .txt-p  { font-size: 14px; color: #3f3f46; }
    .txt-code { font-family: ui-monospace, monospace; background: #f4f4f5; padding: 4px 8px; border-radius: 5px; font-size: 12.5px; }
    .badge { display: inline-flex; width: fit-content; padding: 4px 10px; border-radius: 999px; background: #f4f4f5; color: #18181b; border: 1px solid #d4d4d8; font-family: ui-monospace, monospace; font-size: 12.5px; font-weight: 600; }
    .field-row { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; font-weight: 600; color: #52525b; }
    .field-row input, .field-row select, .field-row textarea { padding: 8px 11px; border-radius: 6px; border: 1px solid #d4d4d8; font-size: 14px; outline: none; background: #ffffff; color: #09090b; font-family: inherit; }
    .field-row input:focus, .field-row select:focus, .field-row textarea:focus { border-color: #1d4ed8; box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.14); }
    .check-row, .toggle-row { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: #3f3f46; cursor: pointer; }
    .btn { padding: 9px 14px; border-radius: 6px; font-size: 13.5px; font-weight: 600; cursor: pointer; border: 1px solid transparent; transition: all 0.14s ease; }
    .btn-primary { background: #18181b; color: #ffffff; border-color: #18181b; }
    .btn-secondary { background: #f4f4f5; color: #18181b; border-color: #d4d4d8; }
    .btn-danger { background: #b91c1c; color: #ffffff; }
    .btn-ghost { background: transparent; color: #3f3f46; border-color: #d4d4d8; }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .progress-wrap { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: #52525b; }
    .progress-head { display: flex; justify-content: space-between; font-weight: 600; }
    .progress-wrap progress { width: 100%; height: 10px; border-radius: 999px; accent-color: #18181b; }
    .alert-box { padding: 10px 13px; border-radius: 6px; font-size: 13px; border: 1px solid transparent; display: flex; flex-direction: column; gap: 3px; }
    .alert-info { background: #f4f4f5; border-color: #d4d4d8; color: #18181b; }
    .alert-success { background: #f0fdf4; border-color: #bbf7d0; color: #166534; }
    .alert-warning { background: #fffbeb; border-color: #fde68a; color: #92400e; }
    .alert-error { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
    .data-list { list-style: none; display: flex; flex-direction: column; gap: 6px; }
    .data-list li { display: flex; justify-content: space-between; align-items: center; padding: 8px 11px; border-radius: 6px; background: #fafafa; border: 1px solid #e4e4e7; font-size: 13px; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 13px; border: 1px solid #e4e4e7; border-radius: 6px; overflow: hidden; }
    .data-table th { background: #f4f4f5; padding: 8px 10px; border-bottom: 1px solid #e4e4e7; font-weight: 600; color: #52525b; }
    .data-table td { padding: 8px 10px; border-bottom: 1px solid #f4f4f5; }
    .data-table.striped tbody tr:nth-child(even) { background: #fafafa; }
    .row-del-btn { background: transparent; border: 1px solid #e4e4e7; border-radius: 5px; color: #b91c1c; padding: 2px 7px; cursor: pointer; font-size: 12px; }
    .subprogram-box { padding: 12px; border: 1px dashed #a1a1aa; border-radius: 8px; background: #fafafa; font-size: 12.5px; color: #3f3f46; }
    .subprogram-title { font-weight: 700; margin-bottom: 3px; }
    .inv-bar { background: #18181b; color: #a7f3d0; border: 1px solid #27272a; border-radius: 8px; padding: 10px 14px; font-family: ui-monospace, monospace; font-size: 11.5px; }
    .inv-bar.violated { background: #fef2f2; color: #991b1b; border-color: #fecaca; }
    ${compactView ? `body { background: #f5f5f5; align-items: flex-start; padding: clamp(8px, 3vw, 24px); }
    .app-root { max-width: 720px; }${COMPACT_VIEW_CSS}` : ''}
  </style>
</head>
<body>
  <div class="app-root">
${markup}
    ${!compactView || invariants.length ? '<div class="inv-bar" id="invariantStatus">Checking Lean 4 invariants...</div>' : ''}
  </div>

  <script>
    // Generated Reactive ViewModel Store from Lean 4 Specification (${escapeHtml(appName)})
    const state = ${safeInlineJson(initStateObj, 2)};

    function __leanDiv(a, b) { const d = Number(b); return d === 0 ? 0 : Math.trunc(Number(a) / d); }
    function __leanMod(a, b) { const d = Number(b); return d === 0 ? 0 : Number(a) % d; }
    function __leanClamp(v, lo, hi) { return Math.min(Number(hi), Math.max(Number(lo), Number(v))); }
${leanDefs
  .map((ld) => {
    const info = customFuncs[ld.name];
    const pNames = (info?.params ?? []).map((p) => sanitizeIdent(p.name));
    const bodyJs = info?.appExpr ? ExprEngine.transformExprToJs(info.appExpr, [], collectionSchemas) : '0';
    return `    function __leanFn_${sanitizeIdent(ld.name)}(${pNames.join(', ')}) { return ${bodyJs}; }`;
  })
  .join('\n')}

    function deriveEnv() {
      const env = { ...state };
      applyDataQueries(env);
${computedCode || '      // No computed properties'}
      return env;
    }

    function checkInvariants(env) {
      return [
${invariantChecks}
      ];
    }

    function dispatch(actionName) {
      const env = deriveEnv();
      switch (actionName) {
${actionCases || '      default: break;'}
      }
      render();
    }

    function render() {
      const env = deriveEnv();
      if (typeof __renderAllGraphics === 'function') __renderAllGraphics(env);
      if (typeof __renderAllRichDocs === 'function') __renderAllRichDocs(env);
      if (typeof __renderAllMediaEditors === 'function') __renderAllMediaEditors(env);
      if (typeof __renderAllRibbons === 'function') __renderAllRibbons(env);

      document.querySelectorAll('[data-bind-text]').forEach(el => {
        const key = el.getAttribute('data-bind-text');
        const pre = el.getAttribute('data-prefix') || '';
        const suf = el.getAttribute('data-suffix') || '';
        el.textContent = pre + String(env[key] ?? '') + suf;
      });

      document.querySelectorAll('[data-bind-disabled]').forEach(el => {
        el.disabled = Boolean(env[el.getAttribute('data-bind-disabled')]);
      });

      document.querySelectorAll('[data-bind-visible]').forEach(el => {
        const raw = Boolean(env[el.getAttribute('data-bind-visible')]);
        const show = el.getAttribute('data-invert') === 'true' ? !raw : raw;
        el.style.display = show ? '' : 'none';
      });

      document.querySelectorAll('[data-bind-progress]').forEach(el => {
        const vk = el.getAttribute('data-bind-progress');
        const mk = el.getAttribute('data-bind-max');
        const maxV = Math.max(1, Number(mk ? env[mk] : el.getAttribute('data-static-max')) || 100);
        const valV = Math.max(0, Number(env[vk]) || 0);
        el.max = maxV;
        el.value = Math.min(maxV, valV);
        const pctEl = el.parentElement?.querySelector('.progress-pct');
        if (pctEl) pctEl.textContent = Math.round((Math.min(maxV, valV) / maxV) * 100) + '%';
      });

      document.querySelectorAll('[data-bind-list]').forEach(el => {
        const key = el.getAttribute('data-bind-list');
        const rows = Array.isArray(env[key]) ? env[key] : [];
        const tpl = el.getAttribute('data-template') || '{title}';
        const removable = el.getAttribute('data-removable') === 'true';
        el.innerHTML = '';
        if (!rows.length) {
          const li = document.createElement('li');
          li.className = 'data-list-empty';
          li.textContent = el.getAttribute('data-empty') || 'No items';
          el.appendChild(li);
          return;
        }
        rows.forEach((row, idx) => {
          const li = document.createElement('li');
          const span = document.createElement('span');
          span.textContent = tpl.replace(/\\{(\\w+)\\}/g, (_, k) => String(row[k] ?? ''));
          li.appendChild(span);
          if (removable) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'row-del-btn';
            btn.textContent = '×';
            btn.setAttribute('aria-label', 'Remove task: ' + span.textContent);
            btn.onclick = () => { if (Array.isArray(state[key])) { state[key] = state[key].filter((_, i) => i !== idx); render(); } };
            li.appendChild(btn);
          }
          el.appendChild(li);
        });
      });

      document.querySelectorAll('[data-bind-table]').forEach(el => {
        const key = el.getAttribute('data-bind-table');
        const rows = Array.isArray(env[key]) ? env[key] : [];
        const cols = JSON.parse(el.getAttribute('data-cols') || '[]');
        const removable = el.getAttribute('data-removable') === 'true';
        const tbody = el.querySelector('tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        if (!rows.length) {
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = cols.length + (removable ? 1 : 0);
          td.textContent = el.getAttribute('data-empty') || 'No rows';
          tr.appendChild(td);
          tbody.appendChild(tr);
          return;
        }
        rows.forEach((row, idx) => {
          const tr = document.createElement('tr');
          cols.forEach(c => {
            const td = document.createElement('td');
            td.style.textAlign = c.align || 'left';
            const cellVal = String(row[c.key] ?? '');
            if (c.key === 'title' && typeof row.url === 'string' && /^https?:\\/\\//i.test(row.url)) {
              const a = document.createElement('a');
              a.href = row.url;
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              a.textContent = cellVal;
              a.style.color = '#0284c7';
              a.style.textDecoration = 'none';
              a.style.fontWeight = '600';
              td.appendChild(a);
            } else {
              td.textContent = cellVal;
            }
            tr.appendChild(td);
          });
          if (removable) {
            const td = document.createElement('td');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'row-del-btn';
            btn.textContent = '×';
            btn.onclick = () => { if (Array.isArray(state[key])) { state[key] = state[key].filter((_, i) => i !== idx); render(); } };
            td.appendChild(btn);
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        });
      });

      document.querySelectorAll('[data-bind-input]').forEach(el => {
        const key = el.getAttribute('data-bind-input');
        if (el.type === 'checkbox') {
          el.checked = Boolean(state[key]);
        } else if (document.activeElement !== el) {
          el.value = String(state[key] ?? '');
        }
      });

      const invs = checkInvariants(env);
      const statusEl = document.getElementById('invariantStatus');
      if (statusEl) {
        const allHold = invs.every(i => i.holds);
        statusEl.className = allHold ? 'inv-bar' : 'inv-bar violated';
        statusEl.textContent = invs.length
          ? invs.map(i => (i.holds ? '✓ ' : '✗ ') + i.name).join('  |  ')
          : '✓ Specification active';
      }
    }

    const DATA_SOURCES = ${safeInlineJson(dataSourceSpecs)};
    const DATA_QUERIES = ${safeInlineJson(dataQuerySpecs)};

    function coerceFieldVal(v, t) {
      if (t === 'Nat') return Math.max(0, Math.floor(Number(v) || 0));
      if (t === 'Int') return Math.trunc(Number(v) || 0);
      if (t === 'Bool') return v === true || v === 'true' || v === 1;
      return String(v ?? '');
    }

    function applyDataQueries(env) {
      DATA_QUERIES.forEach(q => {
        let rows = Array.isArray(env[q.sourceKey]) ? env[q.sourceKey].map(r => ({ ...r })) : [];
        if (q.joinType !== 'none' && q.joinKey && q.joinLocalKey && q.joinForeignKey) {
          const rightRows = Array.isArray(env[q.joinKey]) ? env[q.joinKey] : [];
          const idx = new Map();
          rightRows.forEach(r => {
            const k = String(r[q.joinForeignKey] ?? '');
            const arr = idx.get(k) || [];
            arr.push(r);
            idx.set(k, arr);
          });
          const joined = [];
          rows.forEach(lr => {
            const matches = idx.get(String(lr[q.joinLocalKey] ?? '')) || [];
            if (matches.length) {
              matches.forEach(mr => {
                const out = { ...lr };
                Object.keys(mr).forEach(k => {
                  const dest = q.joinPrefix ? q.joinPrefix + k : (k in out ? 'joined_' + k : k);
                  out[dest] = mr[k];
                });
                joined.push(out);
              });
            } else if (q.joinType === 'left') {
              joined.push({ ...lr });
            }
          });
          rows = joined;
        }
        if (q.searchField && q.filterKey && typeof env[q.filterKey] === 'string' && env[q.filterKey].trim()) {
          const needle = env[q.filterKey].trim().toLowerCase();
          rows = rows.filter(r => String(r[q.searchField] ?? '').toLowerCase().includes(needle));
        }
        if (q.sortBy) {
          const dir = q.sortDir === 'desc' ? -1 : 1;
          rows.sort((a, b) => {
            const va = a[q.sortBy], vb = b[q.sortBy];
            if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
            return String(va ?? '').localeCompare(String(vb ?? '')) * dir;
          });
        }
        if (q.limit > 0) rows = rows.slice(0, q.limit);
        env[q.key] = rows;
        env[q.key + '_count'] = rows.length;
      });
    }

    async function refreshDataSource(dsKey) {
      const ds = DATA_SOURCES.find(d => d.key === dsKey);
      if (!ds) return;
      try {
        if (ds.provider === 'hacker_news') {
          const feed = (ds.paramKey && state[ds.paramKey]) ? String(state[ds.paramKey]).toLowerCase() : ds.hnFeed;
          const base = ds.endpoint.replace(/\\/+$/, '');
          const ids = await fetch(base + '/' + feed + 'stories.json').then(r => r.json());
          const top = (Array.isArray(ids) ? ids : []).slice(0, ds.limit || 15);
          const items = (await Promise.all(top.map((id, i) =>
            fetch(base + '/item/' + id + '.json').then(r => r.json()).then(it => {
              if (!it || !it.title) return null;
              const u = it.url || ('https://news.ycombinator.com/item?id=' + id);
              let dom = 'news.ycombinator.com';
              try { dom = new URL(u).hostname.replace(/^www\\./, ''); } catch {}
              return { ...it, rank: i + 1, comments: Number(it.descendants || 0), url: u, domain: dom };
            }).catch(() => null)
          ))).filter(Boolean);
          if (items.length) {
            state[ds.key] = items.map(raw => {
              const row = {};
              ds.schema.forEach(f => { row[f.name] = coerceFieldVal(raw[f.sourceKey || f.name] ?? raw[f.name], f.type); });
              return row;
            });
            render();
          }
        } else if (ds.provider === 'rest' && /^https?:\\/\\//i.test(ds.endpoint)) {
          const json = await fetch(ds.endpoint, { method: ds.method || 'GET' }).then(r => r.json());
          let resolved = json;
          if (ds.responsePath) {
            for (const seg of String(ds.responsePath).split('.').filter(Boolean)) {
              resolved = resolved && typeof resolved === 'object' ? resolved[seg] : undefined;
            }
          }
          const arr = Array.isArray(resolved) ? resolved : [];
          state[ds.key] = arr.slice(0, ds.limit || 15).map(raw => {
            const row = {};
            ds.schema.forEach(f => { row[f.name] = coerceFieldVal(raw[f.sourceKey || f.name] ?? raw[f.name], f.type); });
            return row;
          });
          render();
        }
      } catch (err) {
        console.warn('DataSource refresh fallback:', ds.key, err);
      }
    }

    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => dispatch(btn.getAttribute('data-action')));
    });

    document.querySelectorAll('.tabs-box').forEach(box => {
      const btns = box.querySelectorAll(':scope > .tabs-bar > .tab-btn');
      const panels = Array.from(box.children).filter(el => !el.classList.contains('tabs-bar'));
      if (btns.length && panels.length) {
        const activate = (idx) => {
          btns.forEach((b, i) => b.classList.toggle('active', i === idx));
          panels.forEach((p, i) => { p.style.display = i === idx ? '' : 'none'; });
        };
        btns.forEach((b, i) => b.addEventListener('click', () => activate(i)));
        activate(0);
      }
    });

    document.querySelectorAll('[data-tab-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tvId = btn.getAttribute('data-tab-view');
        const idx = Number(btn.getAttribute('data-tab-idx')) || 0;
        const bindKey = btn.getAttribute('data-bind-tab-state');
        if (bindKey && bindKey in state) {
          state[bindKey] = idx;
          render();
        }
        document.querySelectorAll('[data-tab-view="' + tvId + '"]').forEach((b, i) => {
          b.setAttribute('aria-selected', i === idx ? 'true' : 'false');
          b.className = i === idx ? 'btn btn-primary' : 'btn btn-secondary';
        });
        document.querySelectorAll('[data-tab-panel="' + tvId + '"]').forEach((p, i) => {
          p.hidden = i !== idx;
        });
      });
    });

    document.querySelectorAll('[data-nav-rail-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nrId = btn.getAttribute('data-nav-rail-btn');
        const val = btn.getAttribute('data-nav-val') || '';
        const bindKey = btn.getAttribute('data-bind-nav-state');
        if (bindKey && bindKey in state) {
          state[bindKey] = typeof state[bindKey] === 'number' ? Number(val) || 0 : val;
          render();
        }
        document.querySelectorAll('[data-nav-rail-btn="' + nrId + '"]').forEach(b => {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    document.querySelectorAll('[data-refresh-ds]').forEach(btn => {
      btn.addEventListener('click', () => refreshDataSource(btn.getAttribute('data-refresh-ds')));
    });

    document.querySelectorAll('[data-bind-input]').forEach(inp => {
      const key = inp.getAttribute('data-bind-input');
      const leanType = inp.getAttribute('data-lean-type');
      const handler = () => {
        if (inp.type === 'checkbox') state[key] = inp.checked;
        else if (leanType === 'Nat') state[key] = Math.max(0, Math.floor(Number(inp.value) || 0));
        else if (leanType === 'Int') state[key] = Math.trunc(Number(inp.value) || 0);
        else state[key] = inp.value;
        render();
        DATA_SOURCES.filter(d => d.paramKey === key).forEach(d => refreshDataSource(d.key));
      };
      inp.addEventListener(inp.type === 'checkbox' || inp.tagName === 'SELECT' ? 'change' : 'input', handler);
    });

    render();
    DATA_SOURCES.filter(d => d.autoLoad && (d.provider === 'hacker_news' || d.provider === 'rest')).forEach(d => refreshDataSource(d.key));
${emitJsDomainAndDi(graph)}${emitJsGraphicsRuntime(graph)}${emitJsRichDocRuntime(graph)}${emitJsMediaRuntime(graph)}${emitJsRibbonRuntime(graph)}${emitJsOfficeReportsFormsRuntime(graph)}${emitJsAtomicAndPhysicsRuntime(graph)}${emitJsCustomDataRuntime(graph)}${emitJsAtomicCowRuntime(graph)}${emitJsDcsRuntime(graph)}${emitJsShaderRuntime(graph)}${emitHtmlMatrixDynSysRuntime(graph)}${emitHtmlVectorDesignRuntime(graph)}  </script>
${emitOsHardwareHtml(graph)}
</body>
</html>
`;
}
