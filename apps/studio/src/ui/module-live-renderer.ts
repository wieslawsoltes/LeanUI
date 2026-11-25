import {
  ExprEngine,
  applyActionToState,
  buildStyleInlineCss,
  cloneGraph,
  coerceInitValue,
  computeInitialStateMap,
  computeWcagContrastX10,
  escapeHtml,
  evaluateFullEnv,
  findModuleInSolution,
  formatContrastRatio,
  getAllModules,
  getCollectionSchemas,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  resolveResourceValue,
  type LeanUIModule,
  type LeanUIProject,
  type RuntimeRecord,
  type RuntimeStateMap,
  type SpecGraph,
  type ViewNode,
  type WorkflowLinkKind
} from '@leanui/core';
import type { StudioState } from '../state.js';

export interface ConnectedModuleLink {
  id: string;
  direction: 'out' | 'in';
  moduleId: string;
  moduleName: string;
  moduleKind: LeanUIModule['kind'];
  projectColor: string;
  kind: WorkflowLinkKind | 'module_ref';
  label: string;
  fromPort: string;
  toPort: string;
}

export interface ModuleConnections {
  outgoing: ConnectedModuleLink[];
  incoming: ConnectedModuleLink[];
  sharedViewModels: Array<{ project: LeanUIProject; module: LeanUIModule; reason: string }>;
}

/** Retrieves or lazily initializes live runtime state for ANY module in the Solution. */
export function getModuleRuntimeState(state: StudioState, moduleId: string, graph: SpecGraph): RuntimeStateMap {
  if (moduleId === state.activeModuleId) {
    return state.runtimeState;
  }
  let rt = state.moduleRuntimeStates.get(moduleId);
  if (!rt) {
    rt = cloneGraph(computeInitialStateMap(graph));
    state.moduleRuntimeStates.set(moduleId, rt);
  }
  return rt;
}

export function resetModuleRuntimeState(state: StudioState, moduleId: string, graph: SpecGraph): RuntimeStateMap {
  const init = cloneGraph(computeInitialStateMap(graph));
  if (moduleId === state.activeModuleId) {
    state.runtimeState = init;
  }
  state.moduleRuntimeStates.set(moduleId, init);
  return init;
}

export function resetAllModuleRuntimeStates(state: StudioState): void {
  state.moduleRuntimeStates.clear();
  getAllModules(state.solution).forEach(({ module }) => {
    state.moduleRuntimeStates.set(module.id, cloneGraph(computeInitialStateMap(module.graph)));
  });
}

/** Resolves all incoming/outgoing WorkflowLinks & ModuleRef connections for a module. */
export function getConnectedModules(state: StudioState, moduleId: string): ModuleConnections {
  const outgoing: ConnectedModuleLink[] = [];
  const incoming: ConnectedModuleLink[] = [];
  const sharedVmMap = new Map<string, { project: LeanUIProject; module: LeanUIModule; reason: string }>();

  for (const wf of state.solution.workflows) {
    if (wf.fromModuleId === moduleId && wf.toModuleId !== moduleId) {
      const target = findModuleInSolution(state.solution, wf.toModuleId);
      if (target) {
        outgoing.push({
          id: wf.id,
          direction: 'out',
          moduleId: target.module.id,
          moduleName: target.module.name,
          moduleKind: target.module.kind,
          projectColor: target.project.color,
          kind: wf.kind,
          label: wf.label || wf.kind,
          fromPort: wf.fromPort,
          toPort: wf.toPort
        });
        if (target.module.kind === 'viewmodel') {
          sharedVmMap.set(target.module.id, { project: target.project, module: target.module, reason: wf.label });
        }
      }
    } else if (wf.toModuleId === moduleId && wf.fromModuleId !== moduleId) {
      const src = findModuleInSolution(state.solution, wf.fromModuleId);
      if (src) {
        incoming.push({
          id: wf.id,
          direction: 'in',
          moduleId: src.module.id,
          moduleName: src.module.name,
          moduleKind: src.module.kind,
          projectColor: src.project.color,
          kind: wf.kind,
          label: wf.label || wf.kind,
          fromPort: wf.fromPort,
          toPort: wf.toPort
        });
        if (src.module.kind === 'viewmodel') {
          sharedVmMap.set(src.module.id, { project: src.project, module: src.module, reason: wf.label });
        }
      }
    }
  }

  // Also inspect ModuleRef nodes inside the module's own graph
  const found = findModuleInSolution(state.solution, moduleId);
  if (found) {
    getNodesByKind(found.module.graph.nodes, 'module_ref').forEach((ref) => {
      if (!ref.targetModuleId || ref.targetModuleId === moduleId) return;
      const target = findModuleInSolution(state.solution, ref.targetModuleId);
      if (!target) return;
      if (!outgoing.some((o) => o.moduleId === target.module.id && o.kind === 'module_ref')) {
        outgoing.push({
          id: `ref_${ref.id}`,
          direction: 'out',
          moduleId: target.module.id,
          moduleName: target.module.name,
          moduleKind: target.module.kind,
          projectColor: target.project.color,
          kind: 'module_ref',
          label: `Imports ${ref.importedSymbol || target.module.name}`,
          fromPort: ref.name,
          toPort: ref.importedSymbol || 'export'
        });
      }
      if (target.module.kind === 'viewmodel') {
        sharedVmMap.set(target.module.id, {
          project: target.project,
          module: target.module,
          reason: `ModuleRef.${ref.importedSymbol || 'export'}`
        });
      }
    });
  }

  return {
    outgoing,
    incoming,
    sharedViewModels: [...sharedVmMap.values()]
  };
}

export interface ModuleEvalSummary {
  env: Record<string, unknown>;
  states: Array<{ id: string; name: string; value: string; isCollection: boolean }>;
  computeds: Array<{ id: string; name: string; value: string; isPredicate: boolean }>;
  actions: Array<{ id: string; name: string; expr: string }>;
  invariants: Array<{ id: string; name: string; holds: boolean; expr: string }>;
  allHold: boolean;
}

export function evaluateModuleSummary(graph: SpecGraph, rtState: RuntimeStateMap): ModuleEvalSummary {
  const env = evaluateFullEnv(graph, rtState);
  const schemas = getCollectionSchemas(graph.nodes);

  const states = [
    ...getNodesByKind(graph.nodes, 'state').map((s) => ({
      id: s.id,
      name: s.name,
      value: s.leanType === 'String' ? JSON.stringify(String(rtState[s.name] ?? '')) : String(rtState[s.name] ?? ''),
      isCollection: false
    })),
    ...getNodesByKind(graph.nodes, 'collection').map((c) => {
      const rows = Array.isArray(rtState[c.name]) ? (rtState[c.name] as RuntimeRecord[]) : [];
      return { id: c.id, name: c.name, value: `[${rows.length} rows]`, isCollection: true };
    })
  ];

  const computeds = [
    ...getNodesByKind(graph.nodes, 'computed').map((c) => ({
      id: c.id,
      name: c.name,
      value: c.leanType === 'String' ? JSON.stringify(String(env[c.name] ?? '')) : String(env[c.name] ?? ''),
      isPredicate: false
    })),
    ...getNodesByKind(graph.nodes, 'predicate').map((p) => ({
      id: p.id,
      name: p.name,
      value: String(Boolean(env[p.name])),
      isPredicate: true
    }))
  ];

  const actions = getNodesByKind(graph.nodes, 'action').map((a) => ({
    id: a.id,
    name: a.name,
    expr: a.expr
  }));

  const invariants = [
    ...getNodesByKind(graph.nodes, 'invariant').map((inv) => {
      let holds = false;
      try {
        holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas));
      } catch {
        holds = false;
      }
      return { id: inv.id, name: inv.name, holds, expr: inv.expr };
    }),
    ...getNodesByKind(graph.nodes, 'proof_rule')
      .filter((r) => Boolean(r.expr?.trim()))
      .map((r) => {
        let holds = false;
        try {
          holds = Boolean(ExprEngine.evaluate(ExprEngine.parse(r.expr), env, schemas));
        } catch {
          holds = false;
        }
        return { id: r.id, name: r.name, holds, expr: r.expr };
      })
  ];

  return {
    env,
    states,
    computeds,
    actions,
    invariants,
    allHold: invariants.every((i) => i.holds)
  };
}

function formatTpl(tpl: string, row: RuntimeRecord): string {
  return (tpl || '{title}').replace(/\{(\w+)\}/g, (_, k) => String(row[k] ?? ''));
}

/**
 * Renders any SpecGraph as a self-contained, live interactive UI inside `mountEl`
 * for Multi-View tiles AND Interactive Prototype screens.
 */
export function renderLiveModuleUi(args: {
  mountEl: HTMLElement;
  graph: SpecGraph;
  rtState: RuntimeStateMap;
  locale?: string;
  onStateMutated: (nextState: RuntimeStateMap, actionName: string, actionNodeId?: string) => void;
}): void {
  const { mountEl, graph, rtState, locale = 'en', onStateMutated } = args;
  mountEl.innerHTML = '';

  const roots = getRootViews(graph);
  if (!roots.length) {
    mountEl.innerHTML = `<div class="mv-no-ui">Pure ViewModel module (no View nodes). Use the ViewModel &amp; Action controls below to interact.</div>`;
    return;
  }

  const env = evaluateFullEnv(graph, rtState);

  const resolveRes = (nodeId: string, resourceKey: string | undefined, fallback: string): string => {
    const resEdge = getIncomingEdge(graph.edges, nodeId, 'res');
    const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
    if (resNode && resNode.kind === 'resource' && resourceKey) {
      return resolveResourceValue(resNode, resourceKey, locale || resNode.locales[0] || 'en') ?? fallback;
    }
    return fallback;
  };

  const applyStyle = (el: HTMLElement, nodeId: string): void => {
    const stEdge = getIncomingEdge(graph.edges, nodeId, 'style');
    const stNode = stEdge ? getNodeById(graph.nodes, stEdge.fromNode) : null;
    if (stNode && stNode.kind === 'style') {
      const css = buildStyleInlineCss(stNode);
      el.setAttribute('style', `${el.getAttribute('style') ? el.getAttribute('style') + '; ' : ''}${css}`);
      el.classList.add('gen-styled-surface');
    }
  };

  const buildNode = (node: ViewNode | { kind: 'subprogram'; id: string; name: string }): HTMLElement => {
    if (node.kind === 'subprogram') {
      const box = document.createElement('div');
      box.className = 'gen-subprogram';
      box.innerHTML = `<div class="gen-subprogram-head"><span>Sub-Program: <strong>${escapeHtml(node.name)}</strong></span></div>`;
      return box;
    }

    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header', 'footer', 'article'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = `gen-container layout-${node.layout || 'col'} variant-${node.styleVariant || 'card'}`;
      applyStyle(el, node.id);
      if (tag === 'form') el.addEventListener('submit', (e) => e.preventDefault());
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildNode(ch)));
      return el;
    }

    if (node.kind === 'card') {
      const el = document.createElement('section');
      el.className = 'gen-card layout-col';
      applyStyle(el, node.id);
      if (node.title || node.subtitle) {
        const hdr = document.createElement('header');
        hdr.className = 'gen-card-header';
        hdr.innerHTML = `<h3 class="gen-card-title">${escapeHtml(node.title || node.name)}</h3>${node.subtitle ? `<p class="gen-card-sub">${escapeHtml(node.subtitle)}</p>` : ''}`;
        el.appendChild(hdr);
      }
      const body = document.createElement('div');
      body.className = 'gen-card-body layout-col';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildNode(ch)));
      el.appendChild(body);
      return el;
    }

    if (node.kind === 'conditional') {
      const el = document.createElement('div');
      el.className = 'gen-conditional';
      const edge = getIncomingEdge(graph.edges, node.id, 'when');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src) {
        const v = Boolean(env[src.name]);
        if (!(node.invert ? !v : v)) el.style.display = 'none';
      }
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildNode(ch)));
      return el;
    }

    if (node.kind === 'scroll') {
      const el = document.createElement('div');
      const dirCls = `dir-${node.direction || 'vertical'}`;
      const layCls = `layout-${node.layout || 'col'}`;
      const barCls = `bar-${node.showScrollbar || 'thin'}`;
      const shadowCls = node.showShadows !== false ? 'has-shadows' : '';
      const borderCls = node.bordered !== false ? 'bordered' : '';
      el.className = `gen-scroll ${dirCls} ${layCls} ${barCls} ${shadowCls} ${borderCls}`.trim();
      el.tabIndex = 0;
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', node.name || 'Scrollable area');
      el.style.maxHeight = `${Math.max(80, Math.round(node.maxHeightPx ?? 280))}px`;
      if (node.maxWidthPx && node.maxWidthPx > 0) {
        el.style.maxWidth = `${Math.round(node.maxWidthPx)}px`;
      }
      el.style.padding = `${Math.max(0, Math.round(node.paddingPx ?? 8))}px`;
      applyStyle(el, node.id);
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildNode(ch)));
      return el;
    }

    if (node.kind === 'accordion') {
      const det = document.createElement('details');
      det.className = 'gen-accordion';
      if (node.defaultOpen) det.open = true;
      const sum = document.createElement('summary');
      sum.textContent = node.summary || node.name;
      det.appendChild(sum);
      const body = document.createElement('div');
      body.className = 'gen-accordion-body';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildNode(ch)));
      det.appendChild(body);
      return det;
    }

    if (node.kind === 'modal') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-modal-box';
      const edge = getIncomingEdge(graph.edges, node.id, 'open');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && !env[src.name]) wrap.style.display = 'none';
      wrap.innerHTML = `<div class="gen-modal-head"><strong>${escapeHtml(resolveRes(node.id, node.resourceKey, node.title || node.name))}</strong></div>`;
      const body = document.createElement('div');
      body.className = 'gen-modal-body';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildNode(ch)));
      wrap.appendChild(body);
      return wrap;
    }

    if (node.kind === 'tabs') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-tabs';
      const children = getViewChildren(graph, node.id);
      if (children[0]) wrap.appendChild(buildNode(children[0]));
      return wrap;
    }

    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span', 'code'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = node.tag === 'badge' ? 'gen-badge' : `gen-${node.tag || 'p'}`;
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')) {
        el.textContent = `${node.prefixText || ''}${String(env[src.name] ?? '')}${node.suffixText || ''}`;
      } else {
        el.textContent = resolveRes(node.id, node.resourceKey, node.staticText || '');
      }
      return el;
    }

    if (node.kind === 'stat') {
      const box = document.createElement('div');
      box.className = `gen-stat trend-${node.trend || 'neutral'}`;
      applyStyle(box, node.id);
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const val = src ? String(env[src.name] ?? '0') : node.staticValue || '0';
      box.innerHTML = `<span class="gen-stat-label">${escapeHtml(node.label || node.name)}</span><strong class="gen-stat-val">${escapeHtml(val)}${escapeHtml(node.unit || '')}</strong>`;
      return box;
    }

    if (node.kind === 'slider') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const lo = Math.max(0, Math.floor(node.min));
      const hi = Math.max(lo + 1, Math.floor(node.max));
      const cur = Math.min(hi, Math.max(lo, Math.round(Number(bindState ? env[bindState.name] : lo) || lo)));
      const wrap = document.createElement('div');
      wrap.className = 'gen-slider-field';
      wrap.innerHTML = `<div class="gen-slider-head"><span class="gen-label">${escapeHtml(node.label || node.name)}</span><span class="gen-slider-val">${cur}${escapeHtml(node.unit || '')}</span></div>`;
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.className = 'gen-slider-input';
      inp.min = String(lo);
      inp.max = String(hi);
      inp.step = String(Math.max(1, Math.floor(node.step || 1)));
      inp.value = String(cur);
      inp.style.setProperty('--attr-min', String(lo));
      inp.style.setProperty('--attr-max', String(hi));
      inp.style.setProperty('--control-value', String(cur));
      inp.addEventListener('change', () => {
        if (!bindState) return;
        const nextVal = Math.min(hi, Math.max(lo, Math.round(Number(inp.value) || 0)));
        const next = { ...cloneGraph(rtState), [bindState.name]: nextVal };
        onStateMutated(next, `set(${bindState.name}=${nextVal})`, node.id);
      });
      wrap.appendChild(inp);
      return wrap;
    }

    if (node.kind === 'input') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      if (node.inputType === 'checkbox') {
        const lbl = document.createElement('label');
        lbl.className = 'gen-field-check';
        const inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.className = 'gen-checkbox';
        inp.checked = Boolean(bindState ? rtState[bindState.name] : false);
        inp.addEventListener('change', () => {
          if (!bindState) return;
          const next = { ...cloneGraph(rtState), [bindState.name]: inp.checked };
          onStateMutated(next, `set(${bindState.name}=${inp.checked})`, node.id);
        });
        lbl.appendChild(inp);
        const sp = document.createElement('span');
        sp.textContent = node.label || node.name;
        lbl.appendChild(sp);
        return lbl;
      }
      const wrap = document.createElement('div');
      wrap.className = 'gen-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const inp = document.createElement('input');
      inp.type = node.inputType || 'text';
      inp.className = 'gen-input';
      inp.placeholder = node.placeholder || '';
      inp.value = bindState ? String(rtState[bindState.name] ?? '') : '';
      inp.addEventListener('change', () => {
        if (!bindState) return;
        const coerced = coerceInitValue(inp.value, bindState.leanType);
        const next = { ...cloneGraph(rtState), [bindState.name]: coerced };
        onStateMutated(next, `set(${bindState.name}=${JSON.stringify(coerced)})`, node.id);
      });
      wrap.appendChild(lbl);
      wrap.appendChild(inp);
      return wrap;
    }

    if (node.kind === 'toggle') {
      const edge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const lbl = document.createElement('label');
      lbl.className = 'gen-toggle-row';
      const inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.className = 'gen-toggle-input';
      inp.checked = Boolean(bindState ? rtState[bindState.name] : false);
      inp.addEventListener('change', () => {
        if (!bindState) return;
        const next = { ...cloneGraph(rtState), [bindState.name]: inp.checked };
        onStateMutated(next, `toggle(${bindState.name}=${inp.checked})`, node.id);
      });
      const track = document.createElement('span');
      track.className = 'gen-toggle-track';
      const sp = document.createElement('span');
      sp.textContent = node.label || node.name;
      lbl.append(inp, track, sp);
      return lbl;
    }

    if (node.kind === 'progress') {
      const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
      const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
      const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
      const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
      const val = valSrc ? Math.max(0, Number(env[valSrc.name]) || 0) : 0;
      const max = Math.max(1, maxSrc ? Number(env[maxSrc.name]) || 1 : node.max || 100);
      const pct = Math.min(100, Math.round((val / max) * 100));
      const wrap = document.createElement('div');
      wrap.className = `gen-progress variant-${node.variant || 'emerald'}`;
      wrap.innerHTML = `<div class="gen-progress-head"><span>${escapeHtml(node.label || node.name)}</span><span class="gen-progress-pct">${val}/${max} (${pct}%)</span></div><div class="gen-progress-track"><div class="gen-progress-fill" style="width:${pct}%"></div></div>`;
      return wrap;
    }

    if (node.kind === 'alert') {
      const el = document.createElement('div');
      el.className = `gen-alert variant-${node.variant || 'info'}`;
      const visEdge = getIncomingEdge(graph.edges, node.id, 'visible');
      const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
      if (visSrc && !env[visSrc.name]) el.style.display = 'none';
      const txtEdge = getIncomingEdge(graph.edges, node.id, 'text');
      const txtSrc = txtEdge ? getNodeById(graph.nodes, txtEdge.fromNode) : null;
      el.innerHTML = `<strong>${escapeHtml(node.title || node.name)}</strong><p class="gen-alert-body">${escapeHtml(txtSrc ? String(env[txtSrc.name] ?? '') : node.staticText || '')}</p>`;
      return el;
    }

    if (node.kind === 'list') {
      const el = document.createElement(node.ordered ? 'ol' : 'ul');
      el.className = 'gen-list';
      const edge = getIncomingEdge(graph.edges, node.id, 'items');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const rows = src && Array.isArray(env[src.name]) ? (env[src.name] as RuntimeRecord[]) : [];
      if (!rows.length) {
        el.innerHTML = `<li class="gen-list-empty">${escapeHtml(node.emptyText || 'No items')}</li>`;
      } else {
        rows.forEach((row, idx) => {
          const li = document.createElement('li');
          li.className = 'gen-list-item';
          const sp = document.createElement('span');
          sp.textContent = formatTpl(node.itemTemplate, row);
          li.appendChild(sp);
          if (node.showRemoveButton && src && (src.kind === 'collection' || src.kind === 'datasource')) {
            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'gen-row-del';
            del.textContent = '×';
            del.addEventListener('click', () => {
              const cur = (rtState[src.name] as RuntimeRecord[]) || [];
              const next = { ...cloneGraph(rtState), [src.name]: cur.filter((_, i) => i !== idx) };
              onStateMutated(next, `removeAt(${src.name},${idx})`, src.id);
            });
            li.appendChild(del);
          }
          el.appendChild(li);
        });
      }
      return el;
    }

    if (node.kind === 'table') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-table-wrap';
      const edge = getIncomingEdge(graph.edges, node.id, 'rows');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const rows = src && Array.isArray(env[src.name]) ? (env[src.name] as RuntimeRecord[]) : [];
      const cols = node.columns || [];
      const headHtml = cols.map((c) => `<th>${escapeHtml(c.header)}</th>`).join('');
      const bodyHtml = rows.length
        ? rows
            .map(
              (r) =>
                `<tr>${cols
                  .map((c) => {
                    const txt = escapeHtml(String(r[c.key] ?? ''));
                    if (c.key === 'title' && typeof r.url === 'string' && /^https?:\/\//i.test(r.url)) {
                      return `<td><a class="gen-story-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${txt}</a></td>`;
                    }
                    return `<td>${txt}</td>`;
                  })
                  .join('')}</tr>`
            )
            .join('')
        : `<tr><td colspan="${Math.max(1, cols.length)}" class="gen-table-empty">${escapeHtml(node.emptyText || 'No rows')}</td></tr>`;
      wrap.innerHTML = `<table class="gen-table${node.striped ? ' striped' : ''}"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
      return wrap;
    }

    if (node.kind === 'navbar') {
      const nav = document.createElement('nav');
      nav.className = 'gen-navbar';
      applyStyle(nav, node.id);
      const brand = resolveRes(node.id, node.resourceKey, node.brand || node.name);
      nav.innerHTML = `<strong class="gen-nav-brand">${escapeHtml(brand)}</strong><div class="gen-nav-links">${(node.links || []).map((l) => `<span class="gen-nav-link">${escapeHtml(l)}</span>`).join('')}</div>`;
      return nav;
    }

    if (node.kind === 'badge') {
      const sp = document.createElement('span');
      sp.className = `gen-pill variant-${node.variant || 'info'}`;
      applyStyle(sp, node.id);
      sp.textContent = resolveRes(node.id, node.resourceKey, node.label || node.name);
      return sp;
    }

    if (node.kind === 'avatar') {
      const sp = document.createElement('span');
      sp.className = 'gen-avatar';
      const sz = Math.max(20, Math.floor(node.sizePx || 32));
      sp.style.width = `${sz}px`;
      sp.style.height = `${sz}px`;
      sp.textContent = node.initials || 'LU';
      return sp;
    }

    if (node.kind === 'divider') {
      const hr = document.createElement('hr');
      hr.className = 'gen-divider';
      return hr;
    }

    if (node.kind === 'image') {
      const img = document.createElement('img');
      img.className = `gen-image${node.rounded ? ' rounded' : ''}`;
      img.src = resolveRes(node.id, node.resourceKey, node.src || '');
      img.alt = node.alt || '';
      return img;
    }

    if (node.kind === 'textarea' || node.kind === 'select') {
      const el = document.createElement('div');
      el.className = 'gen-p';
      el.textContent = node.label || node.name;
      return el;
    }

    if (node.kind === 'button') {
      // Button node
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gen-btn variant-${node.variant || 'primary'}`;
      btn.textContent = resolveRes(node.id, node.resourceKey, node.label || node.name);
      applyStyle(btn, node.id);
      const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
      btn.disabled = Boolean(disSrc && env[disSrc.name]);
      btn.addEventListener('click', () => {
        const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
        const act = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
        if (act && act.kind === 'action') {
          const next = applyActionToState(graph, act, rtState);
          onStateMutated(next, act.name, act.id);
        }
      });
      return btn;
    }

    // Expanded view elements & templated_control compact summary for Multi-View / Prototype stages
    const fallbackBox = document.createElement('div');
    fallbackBox.className = 'gen-card';
    fallbackBox.style.padding = '8px 10px';
    fallbackBox.innerHTML = `<div style="font-size:11.5px;font-weight:700">${escapeHtml(node.name)} <span style="opacity:0.6;font-weight:500">(${escapeHtml(node.kind)})</span></div>`;
    getViewChildren(graph, node.id).forEach((ch) => fallbackBox.appendChild(buildNode(ch)));
    return fallbackBox;
  };

  roots.forEach((r) => mountEl.appendChild(buildNode(r)));

  const styles = getNodesByKind(graph.nodes, 'style');
  if (styles.length) {
    const strip = document.createElement('div');
    strip.className = 'gen-design-audit-strip';
    strip.innerHTML = `<div class="gen-design-audit-row">${styles
      .map((st) => {
        const r = computeWcagContrastX10(st.fgHex, st.bgHex);
        return `<span class="gen-design-chip" style="background:${escapeHtml(st.bgHex)};color:${escapeHtml(st.fgHex)};border-color:${escapeHtml(st.borderHex)}">${escapeHtml(st.tokenName)} · ${formatContrastRatio(r)}</span>`;
      })
      .join('')}</div>`;
    mountEl.appendChild(strip);
  }
}
