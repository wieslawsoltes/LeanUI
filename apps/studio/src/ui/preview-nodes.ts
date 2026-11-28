import {
  buildStyleInlineCss,
  cloneGraph,
  escapeHtml,
  findModuleInSolution,
  getAllModules,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  interpolateTemplateString,
  resolveControlTemplateRootLayout,
  resolveModuleGraph,
  resolveResourceToken,
  specGraphToControlTemplate,
  type AppPreviewNode,
  type ControlTemplateNode,
  type ResourceBundleNode,
  type SpecGraph,
  type StyleTokenNode,
  type TemplatePreviewNode
} from '@leanui/core';
import {
  recordRuntimeStep,
  syncActiveModuleToSolution,
  toRuntimeGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';
import {
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi
} from './module-live-renderer.js';
import { renderPreviewStructure, updatePreviewBindings } from './preview.js';

export interface WorkspaceTemplateEntry {
  id: string;
  name: string;
  moduleId: string;
  moduleName: string;
  template: ControlTemplateNode;
  bundle: ResourceBundleNode | null;
}

/** Collect all ControlTemplates from the active graph AND across every module in the active Solution. */
export function findAllControlTemplatesInWorkspace(state: StudioState): WorkspaceTemplateEntry[] {
  const out: WorkspaceTemplateEntry[] = [];
  const seen = new Set<string>();

  const activeRes = getNodesByKind(state.nodes, 'resource')[0] ?? null;
  for (const ct of getNodesByKind(state.nodes, 'control_template')) {
    seen.add(ct.id);
    out.push({
      id: ct.id,
      name: ct.templateName || ct.name,
      moduleId: state.activeModuleId,
      moduleName: state.appTitle || 'Active Module',
      template: ct,
      bundle: activeRes
    });
  }

  for (const { module } of getAllModules(state.solution)) {
    const modRes = getNodesByKind(module.graph.nodes, 'resource')[0] ?? activeRes;
    if (module.kind === 'control_template' && module.graph.nodes.some((n) => n.kind === 'tpl_root')) {
      const synthesized = specGraphToControlTemplate(module.graph);
      if (synthesized && !seen.has(module.id)) {
        seen.add(module.id);
        out.push({
          id: module.id,
          name: synthesized.templateName || module.name,
          moduleId: module.id,
          moduleName: module.name,
          template: {
            category: 'design',
            kind: 'control_template',
            name: synthesized.templateName || module.name,
            x: 0,
            y: 0,
            ...synthesized,
            id: module.id
          },
          bundle: modRes
        });
      }
    }
    for (const ct of getNodesByKind(module.graph.nodes, 'control_template')) {
      if (seen.has(ct.id)) continue;
      seen.add(ct.id);
      out.push({
        id: ct.id,
        name: ct.templateName || ct.name,
        moduleId: module.id,
        moduleName: module.name,
        template: ct,
        bundle: modRes
      });
    }
  }
  return out;
}

/** Renders any ControlTemplateNode faithfully with resolved bindings, resources & visual state triggers. */
export function renderControlTemplateLiveCard(
  host: HTMLElement,
  template: ControlTemplateNode,
  opts: {
    simState?: 'normal' | 'hover' | 'active' | 'disabled' | 'checked';
    bundle?: ResourceBundleNode | null;
    styleNode?: StyleTokenNode | null;
    allStyles?: StyleTokenNode[];
    propOverrides?: Record<string, string>;
    showSlotSample?: boolean;
    locale?: string;
  } = {}
): void {
  host.innerHTML = '';
  const simState = opts.simState ?? 'normal';
  const darkMode =
    typeof document !== 'undefined' &&
    document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content === 'dark';

  const propMap: Record<string, string> = {};
  for (const p of template.props || []) {
    propMap[p.name] = opts.propOverrides?.[p.name] ?? p.defaultValue ?? p.name;
  }
  if (opts.propOverrides) {
    Object.assign(propMap, opts.propOverrides);
  }

  const interp = (raw?: string): string =>
    interpolateTemplateString(raw || '', {
      template,
      propValues: propMap,
      resourceBundle: opts.bundle ?? null,
      locale: opts.locale ?? 'en',
      darkMode
    });

  const activeTrigger =
    simState !== 'normal'
      ? (template.stateTriggers || []).find((tr) => tr.state === simState) ?? null
      : null;

  const rootLayout = resolveControlTemplateRootLayout(template);
  const root = document.createElement('div');
  root.className = `ctp-live-root ctp-kind-${template.targetKind || 'card'} ctp-state-${simState}`;

  const defaultBg =
    (opts.bundle ? resolveResourceToken(opts.bundle, 'surfaceBg', { darkMode, locale: opts.locale }) : null) ||
    (darkMode ? '#161d2f' : '#ffffff');
  const defaultFg =
    (opts.bundle ? resolveResourceToken(opts.bundle, 'surfaceFg', { darkMode, locale: opts.locale }) : null) ||
    (darkMode ? '#f1f5f9' : '#0f172a');
  const defaultBorder =
    (opts.bundle ? resolveResourceToken(opts.bundle, 'borderBrush', { darkMode, locale: opts.locale }) : null) ||
    (darkMode ? '#334155' : '#cbd5e1');

  Object.assign(root.style, rootLayout.inlineStyles);
  if (!root.style.gap) root.style.gap = '6px';
  if (!root.style.padding) root.style.padding = '10px 12px';
  root.style.borderRadius = template.rootRadius || '10px';
  root.style.background = activeTrigger?.bg ? interp(activeTrigger.bg) : template.rootBg ? interp(template.rootBg) : defaultBg;
  root.style.color = activeTrigger?.fg ? interp(activeTrigger.fg) : template.rootFg ? interp(template.rootFg) : defaultFg;
  root.style.border = `1.5px solid ${
    activeTrigger?.border ? interp(activeTrigger.border) : template.rootBorder ? interp(template.rootBorder) : defaultBorder
  }`;

  if (opts.styleNode) {
    const extraCss = buildStyleInlineCss(opts.styleNode, opts.allStyles);
    root.setAttribute('style', `${root.getAttribute('style') || ''}; ${extraCss}`);
  }
  if (activeTrigger?.opacity !== undefined) {
    root.style.opacity = String(activeTrigger.opacity);
  } else if (simState === 'disabled') {
    root.style.opacity = '0.52';
  }
  if (simState === 'hover' && !activeTrigger?.border) {
    root.style.boxShadow = '0 0 0 2px rgba(217, 70, 239, 0.35)';
  } else if (simState === 'active') {
    root.style.transform = 'scale(0.985)';
  } else if (simState === 'checked') {
    root.style.boxShadow = '0 0 0 2px rgba(16, 185, 129, 0.45)';
  }

  const parts = template.parts || [];
  if (!parts.length) {
    root.innerHTML = `<div style="font-size:11px;opacity:0.75">Empty template (${escapeHtml(template.templateName || template.name)})</div>`;
  } else {
    for (const part of parts) {
      if (part.kind === 'divider') {
        const hr = document.createElement('hr');
        hr.className = 'gen-divider';
        hr.style.margin = '2px 0';
        root.appendChild(hr);
        continue;
      }
      if (part.kind === 'content_presenter') {
        const slot = document.createElement('div');
        slot.className = 'gen-tpl-slot ctp-slot-box';
        slot.innerHTML =
          opts.showSlotSample !== false
            ? `<span>⊞ ContentPresenter</span><span style="color:#f59e0b">★★★★☆</span>`
            : `<span style="opacity:0.6">⊞ ContentPresenter (slot)</span>`;
        root.appendChild(slot);
        continue;
      }
      const el = document.createElement(part.kind === 'button' ? 'button' : part.kind === 'badge' ? 'span' : 'div');
      if (part.kind === 'button') {
        (el as HTMLButtonElement).type = 'button';
        el.className = 'gen-tpl-btn';
      } else if (part.kind === 'badge') {
        el.className = 'gen-tpl-badge';
      } else if (part.kind === 'progress') {
        el.className = 'ctp-progress-bar';
        const pct = Math.max(0, Math.min(100, Number(interp(part.valueExpr || '72')) || 72));
        el.innerHTML = `<span style="width:${pct}%"></span>`;
      }
      if (part.kind !== 'progress') {
        el.textContent = interp(part.text || (part.kind === 'icon' ? '✦' : part.id));
      }
      if (part.bg) el.style.background = interp(part.bg);
      if (part.fg) el.style.color = interp(part.fg);
      if (part.border) el.style.border = `1px solid ${interp(part.border)}`;
      if (part.radius) el.style.borderRadius = interp(part.radius);
      if (part.padding) el.style.padding = interp(part.padding);
      if (part.fontSize) el.style.fontSize = interp(part.fontSize);
      root.appendChild(el);
    }
  }

  host.appendChild(root);
}

/** Mounts a real live interactive App View Preview inside an `app_preview` node on the normal Graph Canvas. */
export function mountAppPreviewNodeBody(
  host: HTMLElement,
  state: StudioState,
  node: AppPreviewNode,
  callbacks: StudioCallbacks
): void {
  const scale = Math.max(0.45, Math.min(1.15, Number(node.previewScale) || 0.78));
  const width = Math.max(240, Math.min(640, Number(node.previewWidth) || 320));
  const height = Math.max(150, Math.min(540, Number(node.previewHeight) || 240));

  // Resolve target module: wired `source` (module_ref / subprogram) -> explicit targetModuleId -> Self (active module)
  let targetModuleId = node.targetModuleId || '';
  let targetGraph: SpecGraph | null = null;
  let targetTitle = state.appTitle || 'Active Module';

  const wiredEdge = getIncomingEdge(state.edges, node.id, 'source');
  const wiredNode = wiredEdge ? getNodeById(state.nodes, wiredEdge.fromNode) : null;
  if (wiredNode?.kind === 'module_ref' && wiredNode.targetModuleId) {
    targetModuleId = wiredNode.targetModuleId;
  } else if (wiredNode?.kind === 'subprogram' && wiredNode.subGraph) {
    targetGraph = wiredNode.subGraph;
    targetTitle = `Sub: ${wiredNode.name}`;
  }

  if (!targetGraph && targetModuleId && targetModuleId !== state.activeModuleId) {
    const found = findModuleInSolution(state.solution, targetModuleId);
    if (found) {
      targetGraph = resolveModuleGraph(state.solution, found.module.id, found.module.graph);
      targetTitle = found.module.name;
    }
  }

  const isSelf = !targetGraph;
  const resolvedGraph: SpecGraph = targetGraph ?? toRuntimeGraph(state);
  const rtState = isSelf
    ? state.runtimeState
    : getModuleRuntimeState(state, targetModuleId || resolvedGraph.title, resolvedGraph);

  host.innerHTML = `
    <div class="pnode-bar">
      <span class="pnode-badge" title="Target View">${isSelf ? '● LIVE' : '⇄ MOD'} ${escapeHtml(targetTitle)}</span>
      <div class="pnode-mini-acts">
        <button type="button" class="pnode-mini-btn${node.interactive ? ' active' : ''}" data-pnode-act="toggle-live" title="Toggle interactive preview controls">${node.interactive ? '⚡' : '🔒'}</button>
        <button type="button" class="pnode-mini-btn" data-pnode-act="cycle-scale" title="Cycle preview zoom scale">${Math.round(scale * 100)}%</button>
        <button type="button" class="pnode-mini-btn" data-pnode-act="explode" title="Open in CAD Explode View">❖</button>
      </div>
    </div>
    <div class="pnode-viewport scroller" style="height:${height}px">
      <div class="pnode-scaled-canvas" style="width:${Math.round((width - 20) / scale)}px;transform:scale(${scale});transform-origin:top left;${node.interactive ? '' : 'pointer-events:none;'}"></div>
    </div>
  `;

  const stage = host.querySelector<HTMLElement>('.pnode-scaled-canvas')!;
  const viewportEl = host.querySelector<HTMLElement>('.pnode-viewport')!;

  // Isolate interactive preview controls from node dragging while still selecting the node
  viewportEl.addEventListener('pointerdown', (e) => {
    if (node.interactive) {
      e.stopPropagation();
    }
  });
  viewportEl.addEventListener('wheel', (e) => {
    if (viewportEl.scrollHeight > viewportEl.clientHeight + 4) {
      e.stopPropagation();
    }
  });

  renderLiveModuleUi({
    mountEl: stage,
    graph: resolvedGraph,
    rtState,
    locale: state.previewLocale,
    onStateMutated: (nextState, actionName, actionNodeId) => {
      if (isSelf) {
        const before = cloneGraph(state.runtimeState);
        state.runtimeState = nextState;
        recordRuntimeStep(state, actionName, before, { sourceNodeId: actionNodeId });
        if (state.activeModuleId) {
          state.moduleRuntimeStates.set(state.activeModuleId, nextState);
          propagateWorkflowEffects(state, state.activeModuleId, nextState, actionName);
        }
        updatePreviewBindings(state, callbacks);
        callbacks.renderNodes();
        callbacks.renderEdges();
        callbacks.renderDebugger();
      } else {
        state.moduleRuntimeStates.set(targetModuleId, nextState);
        const effects = propagateWorkflowEffects(state, targetModuleId, nextState, actionName);
        if (effects.length) {
          updatePreviewBindings(state, callbacks);
        }
        mountAppPreviewNodeBody(host, state, node, callbacks);
      }
    },
    onNavigateModule: (nextModId) => {
      if (findModuleInSolution(state.solution, nextModId)) {
        node.targetModuleId = nextModId;
        node.targetModuleName = findModuleInSolution(state.solution, nextModId)?.module.name || '';
        syncActiveModuleToSolution(state);
        callbacks.renderNodes();
        callbacks.renderInspector();
      }
    }
  });

  host.querySelector<HTMLButtonElement>('[data-pnode-act="toggle-live"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    node.interactive = !node.interactive;
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderInspector();
  });
  host.querySelector<HTMLButtonElement>('[data-pnode-act="cycle-scale"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const steps = [0.6, 0.78, 1.0];
    const nextIdx = (steps.findIndex((s) => Math.abs(s - scale) < 0.08) + 1) % steps.length;
    node.previewScale = steps[nextIdx];
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderInspector();
  });
  host.querySelector<HTMLButtonElement>('[data-pnode-act="explode"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.setCenterStageMode('explode');
  });
}

const SIM_STATES: Array<{ id: TemplatePreviewNode['simState']; label: string }> = [
  { id: 'normal', label: 'Norm' },
  { id: 'hover', label: 'Hover' },
  { id: 'active', label: 'Press' },
  { id: 'disabled', label: 'Dis' },
  { id: 'checked', label: 'Chk' }
];

/** Mounts a live Control Template Preview inside a `template_preview` node on the normal Graph Canvas. */
export function mountTemplatePreviewNodeBody(
  host: HTMLElement,
  state: StudioState,
  node: TemplatePreviewNode,
  callbacks: StudioCallbacks
): void {
  const height = Math.max(120, Math.min(440, Number(node.previewHeight) || 168));
  const allTemplates = findAllControlTemplatesInWorkspace(state);

  // 1. Check wired `template` input port
  const wiredTplEdge = getIncomingEdge(state.edges, node.id, 'template');
  const wiredTplNode = wiredTplEdge ? getNodeById(state.nodes, wiredTplEdge.fromNode) : null;
  const wiredResEdge = getIncomingEdge(state.edges, node.id, 'res');
  const wiredResNode = wiredResEdge ? getNodeById(state.nodes, wiredResEdge.fromNode) : null;
  const wiredStyleEdge = getIncomingEdge(state.edges, node.id, 'style');
  const wiredStyleNode = wiredStyleEdge ? getNodeById(state.nodes, wiredStyleEdge.fromNode) : null;

  let resolvedTpl: ControlTemplateNode | null = null;
  let resolvedBundle: ResourceBundleNode | null =
    wiredResNode?.kind === 'resource' ? wiredResNode : getNodesByKind(state.nodes, 'resource')[0] ?? null;

  if (wiredTplNode?.kind === 'control_template') {
    resolvedTpl = wiredTplNode;
  } else if (node.templateId) {
    const match = allTemplates.find((t) => t.id === node.templateId || t.name === node.templateName);
    if (match) {
      resolvedTpl = match.template;
      if (!resolvedBundle) resolvedBundle = match.bundle;
    }
  }
  if (!resolvedTpl && allTemplates.length) {
    resolvedTpl = allTemplates[0].template;
    if (!resolvedBundle) resolvedBundle = allTemplates[0].bundle;
  }

  const statePills = SIM_STATES.map(
    (s) =>
      `<button type="button" class="pnode-state-pill${node.simState === s.id ? ' active' : ''}" data-tpl-sim="${s.id}">${s.label}</button>`
  ).join('');

  host.innerHTML = `
    <div class="pnode-bar">
      <span class="pnode-badge tpl" title="Previewed ControlTemplate">❖ ${escapeHtml(resolvedTpl ? resolvedTpl.templateName || resolvedTpl.name : 'No Template')}</span>
      <div class="pnode-mini-acts">
        ${resolvedTpl && state.nodes.some((n) => n.id === resolvedTpl!.id) ? `<button type="button" class="pnode-mini-btn" data-pnode-act="edit-tpl" title="Open Visual Control Template Designer">✎</button>` : ''}
      </div>
    </div>
    <div class="pnode-state-strip">${statePills}</div>
    <div class="pnode-viewport tpl-stage scroller" style="min-height:${Math.min(height, 140)}px;max-height:${height}px">
      <div class="pnode-tpl-mount"></div>
    </div>
  `;

  const mountEl = host.querySelector<HTMLElement>('.pnode-tpl-mount')!;
  if (resolvedTpl) {
    renderControlTemplateLiveCard(mountEl, resolvedTpl, {
      simState: node.simState || 'normal',
      bundle: resolvedBundle,
      styleNode: wiredStyleNode?.kind === 'style' ? wiredStyleNode : null,
      allStyles: getNodesByKind(state.nodes, 'style'),
      propOverrides: node.propOverrides,
      showSlotSample: node.showSlotSample,
      locale: state.previewLocale
    });
  } else {
    mountEl.innerHTML = `
      <div class="pnode-empty-tpl">
        <span>Wire a <code>control_template</code> or click below to create one.</span>
        <button type="button" class="btn btn-sm" data-pnode-act="spawn-tpl">+ Create ControlTemplate</button>
      </div>
    `;
    mountEl.querySelector<HTMLButtonElement>('[data-pnode-act="spawn-tpl"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.addNodeAt('control_template', { x: Math.max(20, node.x - 280), y: node.y });
      const latestTpl = getNodesByKind(state.nodes, 'control_template').slice(-1)[0];
      if (latestTpl) {
        callbacks.connectPorts(latestTpl.id, 'template', node.id, 'template');
        showToast(`Created & wired '${latestTpl.templateName}' into preview`);
      }
      renderPreviewStructure(state, callbacks);
    });
  }

  host.querySelectorAll<HTMLButtonElement>('[data-tpl-sim]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      node.simState = (btn.dataset.tplSim as TemplatePreviewNode['simState']) || 'normal';
      syncActiveModuleToSolution(state);
      mountTemplatePreviewNodeBody(host, state, node, callbacks);
      callbacks.renderInspector();
    });
  });

  host.querySelector<HTMLButtonElement>('[data-pnode-act="edit-tpl"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (resolvedTpl && state.nodes.some((n) => n.id === resolvedTpl!.id)) {
      callbacks.openTemplateEditor(resolvedTpl.id);
    }
  });
}
