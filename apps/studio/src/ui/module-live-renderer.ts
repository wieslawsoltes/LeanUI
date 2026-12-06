import {
  ExprEngine,
  advanceStateMachine,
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
  interpolateTemplateString,
  resolveControlTemplateRootLayout,
  resolveModuleGraph,
  resolveResourceToken,
  resolveResourceValue,
  toPascalCase,
  type LeanUIModule,
  type LeanUIProject,
  type RouteTransitionKind,
  type RuntimeRecord,
  type RuntimeStateMap,
  type SpecGraph,
  type ViewNode,
  type WorkflowLinkKind
} from '@leanui/core';
import type { StudioState } from '../state.js';
import { mountCanvas2DControl, mountViewport3DControl } from './graphics-renderer.js';
import { mountRichDocumentControl } from './richtext-renderer.js';
import { mountAudioEditorControl, mountVideoEditorControl } from './media-renderer.js';
import { evaluateRibbonActionExpr, mountOfficeRibbonControl } from './ribbon-renderer.js';
import { mountFormBuilderControl, mountOfficeDocumentControl, mountReportDocumentControl } from './office-report-form-renderer.js';
import { mountPhysicsWorldControl, mountUiAtomControl } from './physics-renderer.js';
import { mountDbWorkbenchControl } from './db-workbench-renderer.js';
import { mountHmiDcsConsoleControl, mountHmiTrendHistorianControl } from './dcs-hmi-renderer.js';
import { mountMatrixEngineWorkbench, mountDynSysScopeWorkbench } from './matrix-dynsys-workbench.js';
import { mountDesignArtboardWorkbench, mountDesignSystemBoardWorkbench } from './design-preview-workbench.js';
import { mountHwMobileWorkbench, mountOsIntegrationWorkbench } from './os-hardware-workbench.js';
import { mountFrameworkUxWorkbench, mountVirtualListView } from './framework-ux-workbench.js';
import { applyUiShaderEffectToElement, mountShaderComputeStudioControl, mountUiShaderSurfaceControl } from './shader-renderer.js';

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
    state.moduleRuntimeStates.set(module.id, cloneGraph(computeInitialStateMap(resolveModuleGraph(state.solution, module.id, module.graph))));
  });
}

/**
 * Live Cross-Module Reactive Propagation Engine:
 * Executes outgoing `state_sync` and `event` WorkflowLinks whenever a module mutates state or dispatches an action.
 * Returns human-readable summaries of propagated effects for toast/trace feedback.
 */
export function propagateWorkflowEffects(
  state: StudioState,
  sourceModuleId: string,
  sourceState: RuntimeStateMap,
  actionName?: string,
  visited = new Set<string>()
): string[] {
  if (visited.has(sourceModuleId)) return [];
  visited.add(sourceModuleId);

  const effects: string[] = [];
  const outgoing = state.solution.workflows.filter(
    (wf) => wf.fromModuleId === sourceModuleId && wf.toModuleId !== sourceModuleId
  );

  for (const wf of outgoing) {
    const targetFound = findModuleInSolution(state.solution, wf.toModuleId);
    if (!targetFound) continue;
    const targetMod = targetFound.module;
    const targetGraph = resolveModuleGraph(state.solution, targetMod.id,
      targetMod.id === state.activeModuleId
        ? { title: state.appTitle, nodes: state.nodes, edges: state.edges }
        : targetMod.graph);
    const curTargetState = getModuleRuntimeState(state, targetMod.id, targetGraph);

    if (wf.kind === 'state_sync') {
      const nextTarget = cloneGraph(curTargetState);
      let changed = false;

      // Exact port-to-port mapping (if fromPort/toPort match named state fields)
      const srcField = wf.fromPort && wf.fromPort !== 'output' && wf.fromPort !== 'state' ? wf.fromPort : null;
      const dstField = wf.toPort && wf.toPort !== 'input' && wf.toPort !== 'state' ? wf.toPort : srcField;
      if (srcField && dstField && srcField in sourceState && dstField in nextTarget) {
        if (JSON.stringify(nextTarget[dstField]) !== JSON.stringify(sourceState[srcField])) {
          nextTarget[dstField] = cloneGraph(sourceState[srcField]);
          changed = true;
        }
      } else {
        // Auto-sync all matching state/collection keys shared between source & target
        for (const key of Object.keys(nextTarget)) {
          if (key in sourceState && JSON.stringify(nextTarget[key]) !== JSON.stringify(sourceState[key])) {
            nextTarget[key] = cloneGraph(sourceState[key]);
            changed = true;
          }
        }
      }

      if (changed) {
        state.moduleRuntimeStates.set(targetMod.id, nextTarget);
        if (targetMod.id === state.activeModuleId) {
          state.runtimeState = nextTarget;
        }
        effects.push(`state_sync → ${targetMod.name}`);
        effects.push(...propagateWorkflowEffects(state, targetMod.id, nextTarget, undefined, visited));
      }
    } else if (wf.kind === 'event' && actionName) {
      const normAct = actionName.replace(/^dispatch\s+Action\./i, '').toLowerCase();
      const fromMatches =
        !wf.fromPort ||
        wf.fromPort === 'output' ||
        wf.fromPort === 'event' ||
        wf.fromPort.toLowerCase() === normAct ||
        normAct.includes(wf.fromPort.toLowerCase());
      if (!fromMatches) continue;

      const targetActions = getNodesByKind(targetGraph.nodes, 'action');
      const matchedAct =
        targetActions.find((a) => a.name.toLowerCase() === (wf.toPort || '').toLowerCase()) ||
        targetActions.find((a) => a.name.toLowerCase() === normAct) ||
        (wf.toPort === 'input' || wf.toPort === 'event' ? targetActions[0] : undefined);

      if (matchedAct) {
        const nextTarget = applyActionToState(targetGraph, matchedAct, curTargetState);
        state.moduleRuntimeStates.set(targetMod.id, nextTarget);
        if (targetMod.id === state.activeModuleId) {
          state.runtimeState = nextTarget;
        }
        effects.push(`event → ${targetMod.name}.${matchedAct.name}`);
        effects.push(...propagateWorkflowEffects(state, targetMod.id, nextTarget, matchedAct.name, visited));
      } else {
        const targetFsms = getNodesByKind(targetGraph.nodes, 'state_machine');
        for (const fsm of targetFsms) {
          const cur = String(curTargetState[fsm.name] ?? fsm.initialState);
          const tr = (fsm.transitions || []).find(
            (t) => t.from === cur && (t.event.toLowerCase() === (wf.toPort || '').toLowerCase() || t.event.toLowerCase() === normAct)
          );
          if (tr) {
            const nextTarget = advanceStateMachine(targetGraph, fsm.id, curTargetState, tr.event);
            state.moduleRuntimeStates.set(targetMod.id, nextTarget);
            if (targetMod.id === state.activeModuleId) {
              state.runtimeState = nextTarget;
            }
            effects.push(`event → ${targetMod.name}.${fsm.name}.${tr.event}`);
            effects.push(...propagateWorkflowEffects(state, targetMod.id, nextTarget, tr.event, visited));
            break;
          }
        }
      }
    }
  }

  return effects;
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
 * for Sub-Programs, Multi-View tiles, AND Interactive Prototype screens (all 36 View controls).
 */
export function renderLiveModuleUi(args: {
  mountEl: HTMLElement;
  graph: SpecGraph;
  rtState: RuntimeStateMap;
  locale?: string;
  depth?: number;
  onStateMutated: (nextState: RuntimeStateMap, actionName: string, actionNodeId?: string) => void;
  onNavigateModule?: (targetModuleId: string, transition?: RouteTransitionKind) => void;
}): void {
  const { mountEl, graph, rtState, locale = 'en', depth = 0, onStateMutated, onNavigateModule } = args;
  mountEl.innerHTML = '';

  const roots = getRootViews(graph);
  if (!roots.length) {
    mountEl.innerHTML = `<div class="mv-no-ui">Pure ViewModel module (no View nodes). Use the ViewModel &amp; Action controls below to interact.</div>`;
    return;
  }

  const env = evaluateFullEnv(graph, rtState);
  const resNodes = getNodesByKind(graph.nodes, 'resource');
  const darkMode =
    typeof document !== 'undefined' &&
    document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content === 'dark';

  const resolveRes = (nodeId: string, resourceKey: string | undefined, fallback: string): string => {
    const resEdge = getIncomingEdge(graph.edges, nodeId, 'res');
    const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
    if (resNode && resNode.kind === 'resource' && resourceKey) {
      return resolveResourceValue(resNode, resourceKey, locale || resNode.locales[0] || 'en') ?? fallback;
    }
    return fallback;
  };

  const allStyles = getNodesByKind(graph.nodes, 'style');
  const applyStyle = (el: HTMLElement, nodeId: string): void => {
    const stEdge = getIncomingEdge(graph.edges, nodeId, 'style');
    const stNode = stEdge ? getNodeById(graph.nodes, stEdge.fromNode) : null;
    if (stNode && stNode.kind === 'style') {
      const css = buildStyleInlineCss(stNode, allStyles);
      el.setAttribute('style', `${el.getAttribute('style') ? el.getAttribute('style') + '; ' : ''}${css}`);
      el.classList.add('gen-styled-surface');
      if (stNode.density) el.dataset.viewDensity = stNode.density;
    } else if (stNode && stNode.kind === 'ui_shader_effect') {
      applyUiShaderEffectToElement(el, stNode);
    }
  };

  const dispatchPort = (sourceNodeId: string, portId = 'onClick'): void => {
    const edge = getOutgoingEdge(graph.edges, sourceNodeId, portId);
    const target = edge ? getNodeById(graph.nodes, edge.toNode) : null;
    if (target && target.kind === 'action') {
      const next = applyActionToState(graph, target, rtState);
      onStateMutated(next, target.name, target.id);
    } else if (target && target.kind === 'state_machine') {
      const cur = String(rtState[target.name] ?? target.initialState);
      const tr = (target.transitions || []).find((t) => t.from === cur);
      if (tr) {
        const next = advanceStateMachine(graph, target.id, rtState, tr.event);
        onStateMutated(next, `${target.name}.${tr.event}`, target.id);
      }
    }
  };

  const buildNode = (node: ViewNode | { kind: 'subprogram'; id: string; name: string; subGraph?: SpecGraph }): HTMLElement => {
    if (node.kind === 'subprogram') {
      const box = document.createElement('section');
      box.className = 'gen-subprogram';
      box.innerHTML = `<div class="gen-subprogram-head"><span>Sub-Program: <strong>${escapeHtml(node.name)}</strong></span></div>`;
      if (node.subGraph && depth < 4) {
        const subBody = document.createElement('div');
        subBody.className = 'gen-subprogram-body';
        let nestedState = computeInitialStateMap(node.subGraph);
        const renderNested = () => {
          renderLiveModuleUi({
            mountEl: subBody,
            graph: node.subGraph!,
            rtState: nestedState,
            locale,
            depth: depth + 1,
            onStateMutated: (nextSub) => {
              nestedState = nextSub;
              renderNested();
            },
            onNavigateModule
          });
        };
        renderNested();
        box.appendChild(subBody);
      }
      return box;
    }

    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header', 'footer', 'article'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = `gen-container layout-${node.layout || 'col'} variant-${node.styleVariant || 'card'}`;
      if (node.mobileLayout) el.dataset.mobileLayout = node.mobileLayout;
      applyStyle(el, node.id);
      if (tag === 'form') el.addEventListener('submit', (e) => e.preventDefault());
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildNode(ch)));
      return el;
    }

    if (node.kind === 'grid') {
      const el = document.createElement('div');
      el.className = 'gen-grid';
      el.style.display = 'grid';
      el.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(6, node.columns || 2))}, minmax(0, 1fr))`;
      el.style.gap = `${Math.max(0, node.gapPx ?? 12)}px`;
      applyStyle(el, node.id);
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildNode(ch)));
      return el;
    }

    if (node.kind === 'split_view') {
      const el = document.createElement('div');
      el.className = `gen-split orient-${node.orientation || 'horizontal'}`;
      el.style.display = 'grid';
      const pct = Math.max(15, Math.min(85, node.ratioPercent || 50));
      if (node.orientation === 'vertical') el.style.gridTemplateRows = `${pct}% ${100 - pct}%`;
      else el.style.gridTemplateColumns = `${pct}% ${100 - pct}%`;
      el.style.gap = '10px';
      applyStyle(el, node.id);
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
      if (node.footerText) {
        const ft = document.createElement('footer');
        ft.className = 'gen-card-footer';
        ft.textContent = node.footerText;
        el.appendChild(ft);
      }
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

    if (node.kind === 'modal' || node.kind === 'drawer') {
      const wrap = document.createElement('div');
      wrap.className = node.kind === 'modal' ? 'gen-modal-box' : `gen-drawer side-${node.side || 'right'}`;
      const edge = getIncomingEdge(graph.edges, node.id, 'open');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && !env[src.name]) wrap.style.display = 'none';
      const title =
        node.kind === 'modal'
          ? resolveRes(node.id, node.resourceKey, node.title || node.name)
          : node.title || node.name;
      wrap.innerHTML = `<div class="gen-modal-head"><strong>${escapeHtml(title)}</strong></div>`;
      const body = document.createElement('div');
      body.className = 'gen-modal-body';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildNode(ch)));
      wrap.appendChild(body);
      applyStyle(wrap, node.id);
      return wrap;
    }

    if (node.kind === 'nav_rail') {
      const shell = document.createElement('div');
      const variant = node.variant || 'sidebar';
      const colEdge = getIncomingEdge(graph.edges, node.id, 'collapsed');
      const colSrc = colEdge ? getNodeById(graph.nodes, colEdge.fromNode) : null;
      const isCol = colSrc ? Boolean(env[colSrc.name]) : Boolean(node.defaultCollapsed);
      shell.className = `gen-nav-rail variant-${variant}${isCol ? ' is-collapsed' : ''}`;
      applyStyle(shell, node.id);

      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actState = actSrc?.kind === 'state' ? actSrc : null;
      const curAct = actSrc ? env[actSrc.name] : node.items?.[0]?.id ?? 0;
      const selOut = getOutgoingEdge(graph.edges, node.id, 'onSelect');
      const selAct = selOut ? getNodeById(graph.nodes, selOut.toNode) : null;

      const nav = document.createElement('nav');
      nav.className = 'gen-nav-rail-bar';
      if (variant !== 'bottom') nav.style.setProperty('--nav-w', `${Math.max(64, Math.min(280, node.widthPx || 190))}px`);
      nav.innerHTML = `<div class="gen-nav-rail-head"><span class="gen-nav-rail-brand">${escapeHtml(node.brand || node.name)}</span></div>`;
      const list = document.createElement('div');
      list.className = 'gen-nav-rail-items';
      (node.items || []).forEach((it, idx) => {
        const active = typeof curAct === 'number' ? curAct === idx : String(curAct) === it.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gen-nav-item${active ? ' active' : ''}`;
        btn.innerHTML = `<span class="gen-nav-icon">${escapeHtml(it.icon || '◈')}</span><span class="gen-nav-lbl">${escapeHtml(it.label)}</span>${it.badge ? `<span class="gen-nav-badge">${escapeHtml(it.badge)}</span>` : ''}`;
        btn.addEventListener('click', () => {
          if (actState) {
            const nextVal = actState.leanType === 'Nat' || actState.leanType === 'Int' ? idx : it.id;
            const nextState = { ...rtState, [actState.name]: nextVal };
            onStateMutated(nextState, `set${toPascalCase(actState.name)}`, actState.id);
          } else if (selAct?.kind === 'action') {
            const nextState = applyActionToState(graph, selAct, rtState);
            onStateMutated(nextState, selAct.name, selAct.id);
          }
        });
        list.appendChild(btn);
      });
      nav.appendChild(list);
      const main = document.createElement('div');
      main.className = 'gen-nav-rail-main';
      getViewChildren(graph, node.id).forEach((ch) => main.appendChild(buildNode(ch)));
      shell.appendChild(nav);
      shell.appendChild(main);
      return shell;
    }

    if (node.kind === 'command_bar') {
      const bar = document.createElement('header');
      bar.className = `gen-cmd-bar${node.sticky ? ' is-sticky' : ''}`;
      applyStyle(bar, node.id);
      const qEdge = getIncomingEdge(graph.edges, node.id, 'query');
      const qSrc = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
      const qState = qSrc?.kind === 'state' ? qSrc : null;
      const cmdOut = getOutgoingEdge(graph.edges, node.id, 'onCommand');
      const cmdAct = cmdOut ? getNodeById(graph.nodes, cmdOut.toNode) : null;

      const left = document.createElement('div');
      left.className = 'gen-cmd-left';
      left.innerHTML = `<strong class="gen-cmd-title">${escapeHtml(node.title || node.name)}</strong>${node.subtitle ? `<span class="gen-cmd-sub">${escapeHtml(node.subtitle)}</span>` : ''}`;
      const right = document.createElement('div');
      right.className = 'gen-cmd-right';
      if (node.showSearch) {
        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'gen-cmd-search';
        search.placeholder = node.searchPlaceholder || 'Search…';
        if (qState) {
          search.value = String(env[qState.name] ?? '');
          search.addEventListener('change', () => {
            onStateMutated({ ...rtState, [qState.name]: search.value }, `set${toPascalCase(qState.name)}`, qState.id);
          });
        }
        right.appendChild(search);
      }
      (node.items || []).forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gen-cmd-btn variant-${it.variant || 'default'}`;
        btn.innerHTML = `${it.icon ? `<span>${escapeHtml(it.icon)}</span>` : ''}<span>${escapeHtml(it.label)}</span>${it.shortcut ? `<kbd>${escapeHtml(it.shortcut)}</kbd>` : ''}`;
        btn.addEventListener('click', () => {
          if (cmdAct?.kind === 'action') {
            onStateMutated(applyActionToState(graph, cmdAct, rtState), cmdAct.name, cmdAct.id);
          }
        });
        right.appendChild(btn);
      });
      getViewChildren(graph, node.id).forEach((ch) => right.appendChild(buildNode(ch)));
      bar.appendChild(left);
      bar.appendChild(right);
      return bar;
    }

    if (node.kind === 'dock_layout') {
      const wrap = document.createElement('section');
      wrap.className = 'gen-dock-layout';
      wrap.style.minHeight = `${Math.max(180, node.minHeightPx || 320)}px`;
      applyStyle(wrap, node.id);
      const children = getViewChildren(graph, node.id);
      const panes = children.filter((c) => c.kind === 'dock_pane');
      const leftPanes = panes.filter((p) => p.zone === 'left');
      const rightPanes = panes.filter((p) => p.zone === 'right');
      const bottomPanes = panes.filter((p) => p.zone === 'bottom');
      const centerPanes = panes.filter((p) => p.zone === 'center' || p.zone === 'floating');
      const loose = children.filter((c) => c.kind !== 'dock_pane');

      const topBar = document.createElement('div');
      topBar.className = 'gen-dock-chrome';
      topBar.innerHTML = `<span class="gen-dock-chrome-title">⊞ ${escapeHtml(node.title || node.name)}</span>`;
      const mid = document.createElement('div');
      mid.className = 'gen-dock-mid';
      const cols: string[] = [];
      if (node.showLeft && leftPanes.length) {
        cols.push(`minmax(100px, ${Math.min(220, node.leftSizePx || 160)}px)`);
        const z = document.createElement('div');
        z.className = 'gen-dock-zone zone-left';
        leftPanes.forEach((p) => z.appendChild(buildNode(p)));
        mid.appendChild(z);
      }
      cols.push('minmax(0, 1fr)');
      const cZone = document.createElement('div');
      cZone.className = 'gen-dock-zone zone-center';
      [...centerPanes, ...loose].forEach((p) => cZone.appendChild(buildNode(p)));
      mid.appendChild(cZone);
      if (node.showRight && rightPanes.length) {
        cols.push(`minmax(100px, ${Math.min(220, node.rightSizePx || 170)}px)`);
        const z = document.createElement('div');
        z.className = 'gen-dock-zone zone-right';
        rightPanes.forEach((p) => z.appendChild(buildNode(p)));
        mid.appendChild(z);
      }
      mid.style.gridTemplateColumns = cols.join(' ');
      wrap.appendChild(topBar);
      wrap.appendChild(mid);
      if (node.showBottom && bottomPanes.length) {
        const bZone = document.createElement('div');
        bZone.className = 'gen-dock-zone zone-bottom';
        bottomPanes.forEach((p) => bZone.appendChild(buildNode(p)));
        wrap.appendChild(bZone);
      }
      return wrap;
    }

    if (node.kind === 'dock_pane') {
      const pane = document.createElement('section');
      pane.className = `gen-dock-pane zone-${node.zone || 'center'}`;
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      if (openSrc && !env[openSrc.name]) pane.style.display = 'none';
      applyStyle(pane, node.id);
      pane.innerHTML = `<header class="gen-dock-pane-head"><span class="gen-dock-pane-title">${node.icon ? `<span>${escapeHtml(node.icon)}</span>` : ''}<span>${escapeHtml(node.title || node.name)}</span>${node.badge ? `<span class="gen-dock-pane-badge">${escapeHtml(node.badge)}</span>` : ''}</span></header>`;
      const body = document.createElement('div');
      body.className = 'gen-dock-pane-body layout-col';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildNode(ch)));
      pane.appendChild(body);
      return pane;
    }

    if (node.kind === 'tab_view') {
      const wrap = document.createElement('section');
      const variant = node.variant || 'underline';
      const pos = variant === 'vertical' ? 'left' : node.tabPosition || 'top';
      wrap.className = `gen-tab-view variant-${variant} pos-${pos}`;
      applyStyle(wrap, node.id);
      const actEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actState = actSrc?.kind === 'state' ? actSrc : null;
      const children = getViewChildren(graph, node.id);
      const tabDefs = children.some((c) => c.kind === 'tab_page')
        ? children.map((ch, idx) =>
            ch.kind === 'tab_page'
              ? { id: ch.id, label: ch.title || ch.name, icon: ch.icon, badge: ch.badge }
              : { id: ch.id, label: node.tabs?.[idx]?.label || ch.name, icon: node.tabs?.[idx]?.icon, badge: node.tabs?.[idx]?.badge }
          )
        : node.tabs || [];
      let activeIdx = 0;
      if (actSrc) {
        const cur = env[actSrc.name];
        activeIdx = typeof cur === 'number' ? Math.max(0, Math.min(Math.max(0, tabDefs.length - 1), Math.floor(cur))) : Math.max(0, tabDefs.findIndex((t) => t.id === String(cur)));
      }
      const bar = document.createElement('div');
      bar.className = 'gen-tab-view-bar';
      const bodyWrap = document.createElement('div');
      bodyWrap.className = 'gen-tab-view-body';
      const panels = children.map((ch, idx) => {
        const p = document.createElement('div');
        p.className = 'gen-tab-panel';
        p.appendChild(buildNode(ch));
        p.hidden = idx !== activeIdx;
        bodyWrap.appendChild(p);
        return p;
      });
      tabDefs.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gen-tv-tab${idx === activeIdx ? ' active' : ''}`;
        btn.innerHTML = `${t.icon ? `<span class="gen-tv-icon">${escapeHtml(t.icon)}</span>` : ''}<span>${escapeHtml(t.label)}</span>${t.badge ? `<span class="gen-tv-badge">${escapeHtml(t.badge)}</span>` : ''}`;
        btn.addEventListener('click', () => {
          if (actState) {
            const val = actState.leanType === 'String' ? t.id : idx;
            onStateMutated({ ...rtState, [actState.name]: val }, `set${toPascalCase(actState.name)}`, actState.id);
          } else {
            bar.querySelectorAll('.gen-tv-tab').forEach((b, i) => b.classList.toggle('active', i === idx));
            panels.forEach((p, i) => {
              p.hidden = i !== idx;
            });
          }
        });
        bar.appendChild(btn);
      });
      wrap.appendChild(bar);
      wrap.appendChild(bodyWrap);
      return wrap;
    }

    if (node.kind === 'tab_page') {
      const page = document.createElement('div');
      page.className = `gen-tab-page layout-${node.layout || 'col'}`;
      applyStyle(page, node.id);
      getViewChildren(graph, node.id).forEach((ch) => page.appendChild(buildNode(ch)));
      return page;
    }

    if (node.kind === 'tabs') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-tabs';
      const children = getViewChildren(graph, node.id);
      const tabLabels = node.tabs?.length ? node.tabs : children.map((c) => c.name);
      const bar = document.createElement('div');
      bar.className = 'gen-tabs-bar';
      const panelsWrap = document.createElement('div');
      panelsWrap.className = 'gen-tabs-body';
      let activeIdx = 0;

      const panels = children.map((ch, idx) => {
        const p = document.createElement('div');
        p.style.display = idx === 0 ? '' : 'none';
        p.appendChild(buildNode(ch));
        panelsWrap.appendChild(p);
        return p;
      });

      const buttons: HTMLButtonElement[] = [];
      tabLabels.forEach((lbl, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `gen-tab-btn${idx === 0 ? ' active' : ''}`;
        b.textContent = lbl;
        b.addEventListener('click', () => {
          activeIdx = idx;
          buttons.forEach((btn, i) => btn.classList.toggle('active', i === activeIdx));
          panels.forEach((p, i) => {
            p.style.display = i === activeIdx ? '' : 'none';
          });
        });
        buttons.push(b);
        bar.appendChild(b);
      });

      if (tabLabels.length) wrap.appendChild(bar);
      wrap.appendChild(panelsWrap);
      applyStyle(wrap, node.id);
      return wrap;
    }

    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span', 'code'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = node.tag === 'badge' ? 'gen-badge' : `gen-${node.tag || 'p'}`;
      applyStyle(el, node.id);
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate' || src.kind === 'state_machine' || src.kind === 'validator')) {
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
      const wrap = document.createElement('label');
      wrap.className = 'gen-field';
      const lbl = document.createElement('span');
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
      wrap.append(lbl, inp);
      return wrap;
    }

    if (node.kind === 'textarea') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const wrap = document.createElement('div');
      wrap.className = 'gen-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const ta = document.createElement('textarea');
      ta.className = 'gen-input';
      ta.rows = Math.max(1, node.rows || 3);
      ta.placeholder = node.placeholder || '';
      ta.value = bindState ? String(rtState[bindState.name] ?? '') : '';
      ta.addEventListener('change', () => {
        if (!bindState) return;
        const next = { ...cloneGraph(rtState), [bindState.name]: ta.value };
        onStateMutated(next, `set(${bindState.name}=${JSON.stringify(ta.value)})`, node.id);
      });
      wrap.append(lbl, ta);
      return wrap;
    }

    if (node.kind === 'select') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const wrap = document.createElement('div');
      wrap.className = 'gen-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const sel = document.createElement('select');
      sel.className = 'gen-input';
      const curVal = bindState ? String(rtState[bindState.name] ?? '') : '';
      (node.options || ['Option A', 'Option B']).forEach((opt) => {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        if (opt === curVal) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => {
        if (!bindState) return;
        const coerced = coerceInitValue(sel.value, bindState.leanType);
        const next = { ...cloneGraph(rtState), [bindState.name]: coerced };
        onStateMutated(next, `set(${bindState.name}=${JSON.stringify(coerced)})`, node.id);
      });
      wrap.append(lbl, sel);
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

    if (node.kind === 'date_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const wrap = document.createElement('div');
      wrap.className = 'gen-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const inp = document.createElement('input');
      inp.type = node.mode === 'time' ? 'time' : node.mode === 'datetime-local' ? 'datetime-local' : 'date';
      inp.className = 'gen-input';
      if (node.minDate) inp.min = node.minDate;
      if (node.maxDate) inp.max = node.maxDate;
      inp.value = bindState ? String(rtState[bindState.name] ?? '') : '';
      inp.addEventListener('change', () => {
        if (!bindState) return;
        const next = { ...cloneGraph(rtState), [bindState.name]: inp.value };
        onStateMutated(next, `set(${bindState.name}=${JSON.stringify(inp.value)})`, node.id);
      });
      wrap.append(lbl, inp);
      return wrap;
    }

    if (node.kind === 'color_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const curHex = bindState && /^#[0-9a-f]{6}$/i.test(String(rtState[bindState.name] ?? ''))
        ? String(rtState[bindState.name])
        : node.presets?.[0] || '#2563eb';
      const wrap = document.createElement('div');
      wrap.className = 'gen-color-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const row = document.createElement('div');
      row.className = 'gen-color-row';
      const inp = document.createElement('input');
      inp.type = 'color';
      inp.className = 'gen-color-input';
      inp.value = curHex;
      inp.addEventListener('change', () => {
        if (!bindState) return;
        const next = { ...cloneGraph(rtState), [bindState.name]: inp.value };
        onStateMutated(next, `set(${bindState.name}=${JSON.stringify(inp.value)})`, node.id);
      });
      const hexOut = document.createElement('span');
      hexOut.className = 'gen-color-hex';
      hexOut.textContent = curHex;
      row.append(inp, hexOut);
      wrap.append(lbl, row);
      return wrap;
    }

    if (node.kind === 'chip_group') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const curVal = bindState ? String(rtState[bindState.name] ?? '') : node.options?.[0] ?? '';
      const wrap = document.createElement('div');
      wrap.className = 'gen-chip-group';
      const lbl = document.createElement('span');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const row = document.createElement('div');
      row.className = 'gen-chip-row';
      (node.options || ['Option A', 'Option B']).forEach((opt) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `gen-chip${opt === curVal ? ' active' : ''}`;
        chip.textContent = opt;
        chip.addEventListener('click', () => {
          if (!bindState) return;
          const next = { ...cloneGraph(rtState), [bindState.name]: opt };
          onStateMutated(next, `set(${bindState.name}=${JSON.stringify(opt)})`, node.id);
        });
        row.appendChild(chip);
      });
      wrap.append(lbl, row);
      return wrap;
    }

    if (node.kind === 'rating') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const maxStars = Math.max(1, Math.min(10, Math.round(node.maxStars || 5)));
      const cur = Math.max(0, Math.min(maxStars, Number(bindState ? rtState[bindState.name] : 0) || 0));
      const wrap = document.createElement('div');
      wrap.className = 'gen-rating-field';
      const lbl = document.createElement('span');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const row = document.createElement('div');
      row.className = 'gen-rating-stars';
      for (let i = 1; i <= maxStars; i++) {
        const star = document.createElement('button');
        star.type = 'button';
        star.className = `gen-star-btn${i <= cur ? ' filled' : ''}`;
        star.textContent = '★';
        star.disabled = Boolean(node.readonly);
        star.addEventListener('click', () => {
          if (node.readonly || !bindState) return;
          const next = { ...cloneGraph(rtState), [bindState.name]: i };
          onStateMutated(next, `set(${bindState.name}=${i})`, node.id);
        });
        row.appendChild(star);
      }
      wrap.append(lbl, row);
      return wrap;
    }

    if (node.kind === 'stepper') {
      const edge = getIncomingEdge(graph.edges, node.id, 'active');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const activeIdx = src ? Math.max(0, Number(env[src.name]) || 0) : 0;
      const ol = document.createElement('ol');
      ol.className = `gen-stepper orient-${node.orientation || 'horizontal'}`;
      (node.steps || ['Step 1', 'Step 2']).forEach((lbl, idx) => {
        const li = document.createElement('li');
        li.className = `gen-step-item${idx < activeIdx ? ' done' : idx === activeIdx ? ' active' : ''}`;
        li.innerHTML = `<span class="gen-step-num">${idx + 1}</span><span>${escapeHtml(lbl)}</span>`;
        ol.appendChild(li);
      });
      return ol;
    }

    if (node.kind === 'breadcrumb') {
      const nav = document.createElement('nav');
      nav.className = 'gen-breadcrumb';
      const sep = node.separator || '/';
      const items = node.items || ['Home', 'Detail'];
      nav.innerHTML = items
        .map((it, i) => (i > 0 ? `<span class="gen-crumb-sep">${escapeHtml(sep)}</span>` : '') + `<span>${escapeHtml(it)}</span>`)
        .join('');
      return nav;
    }

    if (node.kind === 'code_block') {
      const edge = getIncomingEdge(graph.edges, node.id, 'code');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const code = src ? String(env[src.name] ?? '') : node.staticCode || '';
      const box = document.createElement('div');
      box.className = 'gen-code-block';
      box.innerHTML = `<div class="gen-code-head"><span>${escapeHtml(node.title || node.name)}</span><span class="gen-code-lang">${escapeHtml(node.language || 'lean')}</span></div><pre class="gen-code-pre"><code>${escapeHtml(code)}</code></pre>`;
      return box;
    }

    if (node.kind === 'tree_view') {
      const box = document.createElement('div');
      box.className = 'gen-tree-view';
      applyStyle(box, node.id);
      if (node.title) box.innerHTML = `<div class="gen-tree-title">${escapeHtml(node.title)}</div>`;
      (node.items || []).forEach((it) => {
        const leaf = document.createElement('div');
        leaf.className = 'gen-tree-leaf';
        leaf.innerHTML = `<span>${escapeHtml(it.label)}</span>${it.badge ? `<span class="gen-tree-badge">${escapeHtml(it.badge)}</span>` : ''}`;
        box.appendChild(leaf);
      });
      return box;
    }

    if (node.kind === 'chart') {
      const edge = getIncomingEdge(graph.edges, node.id, 'rows');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const rows = src && Array.isArray(env[src.name]) ? (env[src.name] as RuntimeRecord[]) : [];
      const vals = rows.length
        ? rows.slice(0, 8).map((r) => ({ lbl: String(r[node.labelField || 'title'] ?? ''), v: Math.max(0, Number(r[node.valueField || 'value']) || 0) }))
        : [
            { lbl: 'A', v: 42 },
            { lbl: 'B', v: 78 },
            { lbl: 'C', v: 64 },
            { lbl: 'D', v: 92 }
          ];
      const maxV = Math.max(1, ...vals.map((x) => x.v));
      const box = document.createElement('div');
      box.className = 'gen-chart';
      box.innerHTML = `<div class="gen-chart-head"><strong>${escapeHtml(node.title || node.name)}</strong><span class="gen-chart-type-pill">${escapeHtml(node.chartType || 'bar')}</span></div><div style="display:flex;align-items:flex-end;gap:6px;height:72px;padding-top:8px">${vals
        .map(
          (x) =>
            `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;height:100%;justify-content:flex-end"><div style="width:100%;height:${Math.max(8, Math.round((x.v / maxV) * 100))}%;background:${escapeHtml(node.accentHex || '#2563eb')};border-radius:4px 4px 0 0;opacity:0.88" title="${escapeHtml(x.lbl)}: ${x.v}"></div><span style="font-size:9px;opacity:0.7;overflow:hidden;text-overflow:ellipsis;max-width:44px;white-space:nowrap">${escapeHtml(x.lbl)}</span></div>`
        )
        .join('')}</div>`;
      return box;
    }

    if (node.kind === 'canvas_2d') {
      const box = document.createElement('div');
      box.className = 'gen-canvas2d-wrap';
      mountCanvas2DControl(box, node, graph, env, { compact: true });
      return box;
    }

    if (node.kind === 'viewport_3d') {
      const box = document.createElement('div');
      box.className = 'gen-viewport3d-wrap';
      mountViewport3DControl(box, node, graph, env, { compact: true });
      return box;
    }

    if (node.kind === 'rich_document') {
      const box = document.createElement('div');
      box.className = 'gen-richdoc-wrap';
      mountRichDocumentControl(box, node, graph, env, { compact: true });
      return box;
    }

    if (node.kind === 'audio_editor') {
      const box = document.createElement('div');
      box.className = 'gen-audioed-wrap';
      mountAudioEditorControl(box, node, graph, env, { compact: true });
      return box;
    }

    if (node.kind === 'video_editor') {
      const box = document.createElement('div');
      box.className = 'gen-videoed-wrap';
      mountVideoEditorControl(box, node, graph, env, { compact: true });
      return box;
    }

    if (node.kind === 'ribbon') {
      const box = document.createElement('div');
      box.className = 'gen-ribbon-wrap';
      mountOfficeRibbonControl(box, node, graph, env, {
        compact: true,
        onExecuteActionName: (actionName) => {
          const act = graph.nodes.find((n) => n.kind === 'action' && n.name === actionName);
          if (act && act.kind === 'action') {
            const next = applyActionToState(graph, act, rtState);
            onStateMutated(next, act.name, act.id);
          }
        },
        onExecuteActionExpr: (actionExpr, value) => {
          const next = evaluateRibbonActionExpr(actionExpr, rtState, value);
          onStateMutated(next, node.name, node.id);
        }
      });
      return box;
    }

    if (node.kind === 'report_document') {
      const box = document.createElement('div');
      box.className = 'gen-reportdoc-wrap';
      mountReportDocumentControl(box, node, graph, env, {
        onExport: () => dispatchPort(node.id, 'onExport')
      });
      return box;
    }

    if (node.kind === 'form_builder') {
      const box = document.createElement('div');
      box.className = 'gen-formbuilder-wrap';
      mountFormBuilderControl(box, node, graph, env, {
        onSubmit: () => dispatchPort(node.id, 'onSubmit'),
        onChange: () => dispatchPort(node.id, 'onChange')
      });
      return box;
    }

    if (node.kind === 'office_document') {
      const box = document.createElement('div');
      box.className = 'gen-officedoc-wrap';
      mountOfficeDocumentControl(box, node, graph, env, {
        onExport: () => dispatchPort(node.id, 'onExport')
      });
      return box;
    }

    if (node.kind === 'physics_world') {
      const box = document.createElement('div');
      box.className = 'gen-physics-wrap';
      mountPhysicsWorldControl(box, node, graph, env, {
        onStep: () => dispatchPort(node.id, 'onStep'),
        onCollide: () => dispatchPort(node.id, 'onCollide')
      });
      return box;
    }

    if (node.kind === 'db_workbench') {
      const box = document.createElement('div');
      box.className = 'gen-db_workbench-wrap';
      mountDbWorkbenchControl(box, node, graph, env, {
        onMutate: () => dispatchPort(node.id, 'onMutate'),
        onInitDb: () => dispatchPort(node.id, 'onInitDb')
      });
      return box;
    }

    if (node.kind === 'hmi_dcs_console') {
      const box = document.createElement('div');
      box.className = 'gen-hmi_dcs_console-wrap';
      mountHmiDcsConsoleControl(box, node, graph, env);
      return box;
    }

    if (node.kind === 'hmi_trend_historian') {
      const box = document.createElement('div');
      box.className = 'gen-hmi_trend_historian-wrap';
      mountHmiTrendHistorianControl(box, node, graph, env);
      return box;
    }

    if (node.kind === 'ui_shader_surface') {
      const box = document.createElement('div');
      box.className = 'gen-ui_shader_surface-wrap';
      mountUiShaderSurfaceControl(box, node, graph, env);
      return box;
    }

    if (node.kind === 'shader_compute_studio') {
      const box = document.createElement('div');
      box.className = 'gen-shader_compute_studio-wrap';
      mountShaderComputeStudioControl(box, node, graph, env);
      return box;
    }

    if (node.kind === 'matrix_workbench_view') {
      const box = document.createElement('div');
      box.className = 'gen-matrix_workbench_view-wrap';
      mountMatrixEngineWorkbench(box, graph, node);
      return box;
    }

    if (node.kind === 'dynsys_scope_view') {
      const box = document.createElement('div');
      box.className = 'gen-dynsys_scope_view-wrap';
      mountDynSysScopeWorkbench(box, graph, node);
      return box;
    }

    if (node.kind === 'design_artboard_view') {
      const box = document.createElement('div');
      box.className = 'gen-design_artboard_view-wrap';
      mountDesignArtboardWorkbench(box, graph, node, () => {
        document.getElementById('stageDesignBtn')?.click();
      });
      return box;
    }

    if (node.kind === 'design_system_board') {
      const box = document.createElement('div');
      box.className = 'gen-design_system_board-wrap';
      mountDesignSystemBoardWorkbench(box, graph, node);
      return box;
    }

    if (node.kind === 'os_integration_workbench') {
      const box = document.createElement('div');
      box.className = 'gen-os_integration_workbench-wrap';
      mountOsIntegrationWorkbench(box, graph, node);
      return box;
    }

    if (node.kind === 'hw_mobile_workbench') {
      const box = document.createElement('div');
      box.className = 'gen-hw_mobile_workbench-wrap';
      mountHwMobileWorkbench(box, graph, node);
      return box;
    }

    if (node.kind === 'ui_virtual_list') {
      const box = document.createElement('div');
      box.className = 'gen-ui_virtual_list-wrap';
      mountVirtualListView(box, graph, node);
      return box;
    }

    if (node.kind === 'ui_framework_workbench') {
      const box = document.createElement('div');
      box.className = 'gen-ui_framework_workbench-wrap';
      mountFrameworkUxWorkbench(box, graph, node);
      return box;
    }

    if (node.kind === 'ui_atom') {
      const box = document.createElement('div');
      box.className = 'gen-ui-atom';
      applyStyle(box, node.id);
      getViewChildren(graph, node.id).forEach((ch) => box.appendChild(buildNode(ch)));
      mountUiAtomControl(box, node, env);
      return box;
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
            del.setAttribute('aria-label', `Remove task: ${sp.textContent}`);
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

    if (node.kind === 'templated_control') {
      const tplEdge = getIncomingEdge(graph.edges, node.id, 'template');
      const tplByEdge = tplEdge ? getNodeById(graph.nodes, tplEdge.fromNode) : null;
      const tpl =
        tplByEdge && tplByEdge.kind === 'control_template'
          ? tplByEdge
          : getNodesByKind(graph.nodes, 'control_template').find(
              (t) => t.templateName === node.templateName || t.name === node.templateName
            ) || null;
      const ownResEdge = getIncomingEdge(graph.edges, node.id, 'res');
      const ownRes = ownResEdge ? getNodeById(graph.nodes, ownResEdge.fromNode) : null;
      const tplResEdge = tpl ? getIncomingEdge(graph.edges, tpl.id, 'res') : null;
      const tplRes = tplResEdge ? getNodeById(graph.nodes, tplResEdge.fromNode) : null;
      const bundle = ownRes?.kind === 'resource' ? ownRes : tplRes?.kind === 'resource' ? tplRes : resNodes[0] || null;
      const interp = (raw?: string) =>
        interpolateTemplateString(raw, {
          template: tpl,
          propValues: node.propValues,
          resourceBundle: bundle,
          env,
          locale,
          darkMode
        });
      const rootLayout = resolveControlTemplateRootLayout(tpl, interp);
      const wrap = document.createElement(rootLayout.htmlTag);
      const disabledEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
      const disabledSource = disabledEdge ? getNodeById(graph.nodes, disabledEdge.fromNode) : null;
      const disabled = Boolean(disabledSource && env[disabledSource.name]);
      if (wrap instanceof HTMLButtonElement) {
        wrap.type = 'button';
        wrap.disabled = disabled;
      }
      wrap.className = rootLayout.className;
      wrap.setAttribute('aria-label', node.ariaLabel || node.name);
      wrap.classList.toggle('is-disabled', disabled);
      Object.assign(wrap.style, rootLayout.inlineStyles);
      const surfaceBg = resolveResourceToken(bundle, 'surfaceBg', { locale, darkMode });
      const surfaceFg = resolveResourceToken(bundle, 'surfaceFg', { locale, darkMode });
      if (surfaceBg) wrap.style.setProperty('--tpl-bg', surfaceBg);
      if (surfaceFg) wrap.style.setProperty('--tpl-fg', surfaceFg);
      applyStyle(wrap, node.id);

      const children = getViewChildren(graph, node.id);
      let projected = false;
      (tpl?.parts || []).forEach((part) => {
        if (part.kind === 'content_presenter') {
          projected = true;
          const slot = document.createElement('div');
          slot.className = 'gen-tpl-slot';
          children.forEach((ch) => slot.appendChild(buildNode(ch)));
          wrap.appendChild(slot);
        } else if (part.kind === 'button') {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'gen-tpl-btn';
          b.disabled = disabled;
          b.textContent = interp(part.text || node.name);
          if (part.bg) b.style.background = interp(part.bg);
          if (part.fg) b.style.color = interp(part.fg);
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            dispatchPort(node.id, part.eventName || 'onClick');
            if (node.navigateToModuleId) onNavigateModule?.(node.navigateToModuleId, node.routeTransition);
          });
          wrap.appendChild(b);
        } else if (part.kind === 'badge') {
          const sp = document.createElement('span');
          sp.className = 'gen-tpl-badge';
          sp.textContent = interp(part.text);
          if (part.bg) sp.style.background = interp(part.bg);
          if (part.fg) sp.style.color = interp(part.fg);
          wrap.appendChild(sp);
        } else if (part.kind === 'divider') {
          const hr = document.createElement('hr');
          hr.className = 'gen-divider';
          wrap.appendChild(hr);
        } else {
          const d = document.createElement('div');
          d.textContent = interp(part.text);
          if (part.fg) d.style.color = interp(part.fg);
          wrap.appendChild(d);
        }
      });
      if (!projected && children.length) {
        children.forEach((ch) => wrap.appendChild(buildNode(ch)));
      }
      if (!wrap.querySelector('button') && (getOutgoingEdge(graph.edges, node.id, 'onClick') || node.navigateToModuleId)) {
        wrap.addEventListener('click', () => {
          dispatchPort(node.id, 'onClick');
          if (node.navigateToModuleId) onNavigateModule?.(node.navigateToModuleId, node.routeTransition);
        });
      }
      return wrap;
    }

    if (node.kind === 'test_workbench_view') {
      const box = document.createElement('section');
      box.className = 'gen-card';
      box.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px"><strong>🧪 ${escapeHtml(node.title || node.name)}</strong><span style="font-size:11px;color:#34d399;font-weight:700">Unit · UI · Visual · E2E</span></div><div style="font-size:12px;color:#94a3b8">Live Automated Testing &amp; Visual/Tree Diff Workbench · 44-Target Generator</div>`;
      applyStyle(box, node.id);
      return box;
    }

    // Button node (with Action, StateMachine, and direct Route Navigation support)
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gen-btn variant-${node.variant || 'primary'}`;
    btn.textContent = resolveRes(node.id, node.resourceKey, node.label || node.name);
    applyStyle(btn, node.id);
    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    btn.disabled = Boolean(disSrc && env[disSrc.name]);
    btn.addEventListener('click', () => {
      dispatchPort(node.id, 'onClick');
      if (node.navigateToModuleId) {
        onNavigateModule?.(node.navigateToModuleId, node.routeTransition);
      }
    });
    return btn;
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
