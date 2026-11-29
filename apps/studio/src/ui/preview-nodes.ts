import {
  applyPreviewViewportPreset,
  buildStyleInlineCss,
  cloneGraph,
  computeIntrinsicAutoSize,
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
  setNodeSize,
  specGraphToControlTemplate,
  type AppPreviewNode,
  type ControlTemplateNode,
  type PreviewViewportPreset,
  type ResourceBundleNode,
  type SpecGraph,
  type StyleTokenNode,
  type TemplatePreviewNode
} from '@leanui/core';
import {
  recordRuntimeStep,
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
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
import { computePreviewCardScale, measureNodeLiveContentHint, syncAppPreviewViewportLayout } from './node-resizer.js';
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
  const width = Math.max(220, Math.min(1400, Math.round(Number(node.width ?? node.previewWidth) || 320)));
  const height = Math.max(140, Math.min(1000, Math.round(Number(node.previewHeight) || 240)));
  const scale = computePreviewCardScale(node, width);
  const fitMode = node.resizeFitMode || 'reflow';
  const curPreset = node.viewportPreset || 'custom';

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

  const quickPresets: Array<{ id: Exclude<PreviewViewportPreset, 'custom'>; label: string; title: string }> = [
    { id: 'mobile', label: 'Mob', title: 'Mobile viewport (375×520)' },
    { id: 'tablet', label: 'Tab', title: 'Tablet viewport (560×440)' },
    { id: 'desktop', label: 'Desk', title: 'Desktop viewport (760×500)' },
    { id: 'wide', label: 'Wide', title: 'Wide viewport (960×580)' }
  ];
  const presetBtns = quickPresets
    .map(
      (p) =>
        `<button type="button" class="pnode-mini-btn${curPreset === p.id ? ' active' : ''}" data-pnode-preset="${p.id}" title="${p.title}">${p.label}</button>`
    )
    .join('');

  host.innerHTML = `
    <div class="pnode-bar">
      <span class="pnode-badge" title="Target View">${isSelf ? '● LIVE' : '⇄ MOD'} ${escapeHtml(targetTitle)}</span>
      <div class="pnode-mini-acts">
        <span class="pnode-dim-pill" data-pnode-dim title="Viewport dimensions (drag edges/corners or double-click handle to fit)">${width}×${height}</span>
        <button type="button" class="pnode-mini-btn${node.interactive ? ' active' : ''}" data-pnode-act="toggle-live" title="Toggle interactive preview controls">${node.interactive ? '⚡' : '🔒'}</button>
        <button type="button" class="pnode-mini-btn" data-pnode-act="cycle-scale" title="Cycle preview zoom scale">${Math.round(scale * 100)}%</button>
        <button type="button" class="pnode-mini-btn" data-pnode-act="explode" title="Open in CAD Explode View">❖</button>
      </div>
    </div>
    <div class="pnode-preset-strip">
      <div class="pnode-preset-group">${presetBtns}</div>
      <div class="pnode-preset-group">
        <button type="button" class="pnode-mini-btn${fitMode === 'scale' ? ' active' : ''}" data-pnode-act="toggle-fit-mode" title="Resize behavior: Reflow responsive container vs Scale proportionally">${fitMode === 'scale' ? 'Scale' : 'Reflow'}</button>
        <button type="button" class="pnode-mini-btn" data-pnode-act="fit-content" title="Auto-fit preview size to rendered UI content">⊡ Fit</button>
      </div>
    </div>
    <div class="pnode-viewport scroller" style="height:${height}px">
      <div class="pnode-scale-sizer">
        <div class="pnode-scaled-canvas" style="${node.interactive ? '' : 'pointer-events:none;'}"></div>
      </div>
    </div>
  `;

  const viewportEl = host.querySelector<HTMLElement>('.pnode-viewport')!;
  const sizerEl = host.querySelector<HTMLElement>('.pnode-scale-sizer')!;
  const stage = host.querySelector<HTMLElement>('.pnode-scaled-canvas')!;

  // Isolate interactive preview controls from node dragging while still selecting the node
  viewportEl.addEventListener('pointerdown', (e) => {
    if (node.interactive) {
      e.stopPropagation();
    }
  });
  viewportEl.addEventListener('wheel', (e) => {
    const canScrollY = viewportEl.scrollHeight > viewportEl.clientHeight + 2;
    const canScrollX = viewportEl.scrollWidth > viewportEl.clientWidth + 2;
    if (canScrollY || canScrollX) {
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

  // Sync scaled sizer immediately, after layout attachment (rAF), and on inner content resize
  const syncSizer = () => {
    const curW = Math.max(220, Math.min(1400, Math.round(Number(node.width ?? node.previewWidth) || width)));
    const effScale = computePreviewCardScale(node, curW);
    syncAppPreviewViewportLayout(viewportEl, sizerEl, stage, effScale, curW);
  };
  syncSizer();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      if (viewportEl.isConnected) syncSizer();
    });
  }
  if (typeof ResizeObserver === 'function') {
    let roRaf = 0;
    const ro = new ResizeObserver(() => {
      if (!viewportEl.isConnected) {
        ro.disconnect();
        return;
      }
      if (roRaf) return;
      roRaf = requestAnimationFrame(() => {
        roRaf = 0;
        if (viewportEl.isConnected) syncSizer();
      });
    });
    ro.observe(stage);
  }

  host.querySelector<HTMLButtonElement>('[data-pnode-act="toggle-live"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    node.interactive = !node.interactive;
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderInspector();
  });
  host.querySelector<HTMLButtonElement>('[data-pnode-act="cycle-scale"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const steps = [0.6, 0.78, 1.0, 1.15];
    const nextIdx = (steps.findIndex((s) => Math.abs(s - scale) < 0.08) + 1) % steps.length;
    node.resizeFitMode = 'reflow';
    node.previewScale = steps[nextIdx];
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderInspector();
  });
  host.querySelector<HTMLButtonElement>('[data-pnode-act="explode"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.setCenterStageMode('explode');
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pnode-preset]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (node.sizeLocked) {
        showToast(`'${node.name}' size is locked`);
        return;
      }
      const preset = btn.dataset.pnodePreset as Exclude<PreviewViewportPreset, 'custom'>;
      callbacks.recordHistory();
      applyPreviewViewportPreset(node, preset);
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderInspector();
      showToast(`Preview '${node.name}' → ${preset} (${node.previewWidth}×${node.previewHeight})`);
    });
  });
  host.querySelector<HTMLButtonElement>('[data-pnode-act="toggle-fit-mode"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.recordHistory();
    node.resizeFitMode = node.resizeFitMode === 'scale' ? 'reflow' : 'scale';
    if (node.resizeFitMode === 'scale') {
      node.previewScale = computePreviewCardScale(node, width);
    }
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderInspector();
    showToast(`Preview resize mode: ${node.resizeFitMode === 'scale' ? 'Scale proportionally' : 'Reflow responsive'}`);
  });
  host.querySelector<HTMLButtonElement>('[data-pnode-act="fit-content"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (node.sizeLocked) {
      showToast(`'${node.name}' size is locked`);
      return;
    }
    callbacks.recordHistory();
    const hint = measureNodeLiveContentHint(node);
    const ideal = computeIntrinsicAutoSize(node, { density: 'comfortable', contentHint: hint });
    setNodeSize(node, { width: ideal.width, height: ideal.height, sizingMode: 'auto' });
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderInspector();
    showToast(`⊡ Fitted '${node.name}' to ${node.previewWidth}×${node.previewHeight}`);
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
  const width = Math.max(200, Math.min(960, Math.round(Number(node.width ?? node.previewWidth) || 280)));
  const height = Math.max(110, Math.min(760, Math.round(Number(node.previewHeight) || 168)));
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
        <span class="pnode-dim-pill" data-pnode-dim title="Viewport dimensions">${width}×${height}</span>
        <button type="button" class="pnode-mini-btn" data-pnode-act="fit-tpl" title="Auto-fit to template content">⊡</button>
        ${resolvedTpl && state.nodes.some((n) => n.id === resolvedTpl!.id) ? `<button type="button" class="pnode-mini-btn" data-pnode-act="edit-tpl" title="Open Visual Control Template Designer">✎</button>` : ''}
      </div>
    </div>
    <div class="pnode-state-strip">${statePills}</div>
    <div class="pnode-viewport tpl-stage scroller" style="height:${height}px">
      <div class="pnode-tpl-mount"></div>
    </div>
  `;

  const viewportEl = host.querySelector<HTMLElement>('.pnode-viewport')!;
  const mountEl = host.querySelector<HTMLElement>('.pnode-tpl-mount')!;

  // Isolate wheel scrolling & inner button clicks from canvas zoom/drag
  viewportEl.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a')) {
      e.stopPropagation();
    }
  });
  viewportEl.addEventListener('wheel', (e) => {
    const canScrollY = viewportEl.scrollHeight > viewportEl.clientHeight + 2;
    const canScrollX = viewportEl.scrollWidth > viewportEl.clientWidth + 2;
    if (canScrollY || canScrollX) {
      e.stopPropagation();
    }
  });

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

  host.querySelector<HTMLButtonElement>('[data-pnode-act="fit-tpl"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (node.sizeLocked) {
      showToast(`'${node.name}' size is locked`);
      return;
    }
    callbacks.recordHistory();
    const hint = measureNodeLiveContentHint(node);
    const ideal = computeIntrinsicAutoSize(node, { density: 'comfortable', contentHint: hint });
    setNodeSize(node, { width: ideal.width, height: ideal.height, sizingMode: 'auto' });
    syncActiveSubProgramBack(state);
    syncActiveModuleToSolution(state);
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderInspector();
    showToast(`⊡ Fitted '${node.name}' to ${node.previewWidth}×${node.previewHeight}`);
  });

  host.querySelector<HTMLButtonElement>('[data-pnode-act="edit-tpl"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (resolvedTpl && state.nodes.some((n) => n.id === resolvedTpl!.id)) {
      callbacks.openTemplateEditor(resolvedTpl.id);
    }
  });
}
