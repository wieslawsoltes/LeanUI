import { highlightHtmlLine, highlightLeanLine, highlightTsxLine } from '@leanui/codegen';
import { mountCanvas2DControl, mountViewport3DControl } from './graphics-renderer.js';
import { mountRichDocumentControl } from './richtext-renderer.js';
import { mountAudioEditorControl, mountVideoEditorControl } from './media-renderer.js';
import { evaluateRibbonActionExpr, mountOfficeRibbonControl } from './ribbon-renderer.js';
import {
  mountFormBuilderControl,
  mountOfficeDocumentControl,
  mountReportDocumentControl
} from './office-report-form-renderer.js';
import { mountPhysicsWorldControl, mountUiAtomControl } from './physics-renderer.js';
import { mountDbWorkbenchControl } from './db-workbench-renderer.js';
import { mountHmiDcsConsoleControl, mountHmiTrendHistorianControl } from './dcs-hmi-renderer.js';
import { applyUiShaderEffectToElement, mountShaderComputeStudioControl, mountUiShaderSurfaceControl } from './shader-renderer.js';
import { mountMatrixEngineWorkbench, mountDynSysScopeWorkbench } from './matrix-dynsys-workbench.js';
import { syncDesignCanvasIfVisible } from './design-canvas-stage.js';
import {
  DATA_PROVIDER_META,
  advanceStateMachine,
  applyActionToState,
  buildStyleInlineCss,
  cloneGraph,
  coerceInitValue,
  compileEffectiveDomainGraph,
  computeCausalTrace,
  computeInitialStateMap,
  computeWcagContrastX10,
  escapeHtml,
  evaluateFullEnv,
  fetchDataSourceRows,
  formatContrastRatio,
  generateSqlDdl,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getTemplateChildren,
  getTemplateRootViewChildren,
  getViewChildren,
  insertDataSourceRecord,
  interpolateTemplateString,
  parseLocalDataFile,
  resolveControlTemplateRootLayout,
  resolveDiContainerGraph,
  resolveEffectiveSource,
  resolveResourceToken,
  resolveResourceValue,
  savePersistedDataSourceRows,
  serializeToCsv,
  specGraphToControlTemplate,
  subscribeRealtimeDataSource,
  toPascalCase,
  type ControlTemplateNode,
  type DataFileFormat,
  type DataSourceNode,
  type ResourceBundleNode,
  type RuntimePrimitive,
  type RuntimeRecord,
  type SpecGraph,
  type SubProgramNode,
  type TemplatedControlNode,
  type TplPartNode,
  type ViewNode
} from '@leanui/core';
import {
  getActiveContextResourceBundle,
  getPrimarySelectedNodeId,
  isInControlTemplateScope,
  recordRuntimeStep,
  toRuntimeGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { evaluateDebugBreakpoint } from './debugger.js';
import { mountDesignArtboardWorkbench, mountDesignSystemBoardWorkbench } from './design-preview-workbench.js';
import { mountHwMobileWorkbench, mountOsIntegrationWorkbench } from './os-hardware-workbench.js';
import { mountFrameworkUxWorkbench, mountVirtualListView } from './framework-ux-workbench.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import { getConnectedModules, renderLiveModuleUi } from './module-live-renderer.js';
import { annotatePreviewDom } from './preview-wysiwyg.js';
import { applyPreviewDiffHighlights } from './graph-diff.js';
import { syncMultiPreviewHost } from './preview-renderers.js';
import { renderRuntimeMonitor } from './runtime-monitor.js';

const dsStatusById = new Map<string, { text: string; kind: 'live' | 'idle' | 'err' }>();
const dsAutoLoadedKey = new Set<string>();
const dsOpenFormIds = new Set<string>();
let activeRealtimeUnsubs: Array<() => void> = [];

function getWiredParamValue(state: StudioState, dsNode: DataSourceNode): RuntimePrimitive | undefined {
  const graph = toRuntimeGraph(state);
  const paramEdge = getIncomingEdge(graph.edges, dsNode.id, 'param');
  const paramSrc = paramEdge ? getNodeById(graph.nodes, paramEdge.fromNode) : null;
  if (paramSrc && (paramSrc.kind === 'state' || paramSrc.kind === 'computed')) {
    const val = state.runtimeState[paramSrc.name];
    if (!Array.isArray(val)) return val;
  }
  return undefined;
}

export async function runLiveDataSourceFetch(
  state: StudioState,
  dsNode: DataSourceNode,
  callbacks?: StudioCallbacks
): Promise<void> {
  dsStatusById.set(dsNode.id, { text: '↻ Fetching live data…', kind: 'idle' });
  state.runtimeState[`${dsNode.name}_loading`] = true;
  state.runtimeState[`${dsNode.name}_error`] = '';
  updatePreviewBindings(state, callbacks);

  const paramValue = getWiredParamValue(state, dsNode);
  const res = await fetchDataSourceRows(dsNode, { paramValue });

  // Abort if user switched away to a different module while fetch was in flight
  if (!toRuntimeGraph(state).nodes.some((n) => n.id === dsNode.id)) return;

  dsStatusById.set(dsNode.id, {
    text: res.statusText,
    kind: res.ok && res.source === 'live' ? 'live' : res.ok ? 'idle' : 'err'
  });

  commitRuntimeTransition(
    state,
    `fetch ${dsNode.name} (${res.source}: ${res.rows.length} rows)`,
    () => {
      state.runtimeState[dsNode.name] = res.rows;
      state.runtimeState[`${dsNode.name}_count`] = res.rows.length;
      state.runtimeState[`${dsNode.name}_loading`] = false;
      state.runtimeState[`${dsNode.name}_error`] = res.error || '';
    },
    callbacks,
    dsNode.id
  );
}

function commitRuntimeTransition(
  state: StudioState,
  actionLabel: string,
  mutate: () => void,
  callbacks?: StudioCallbacks,
  sourceNodeId?: string
): void {
  const before = cloneGraph(state.runtimeState);
  mutate();
  const { entry, forked } = recordRuntimeStep(state, actionLabel, before, { sourceNodeId });
  if (forked) {
    showToast(`Forked timeline at step #${entry.step} (${actionLabel})`);
  }
  const bp = evaluateDebugBreakpoint(state, entry, callbacks);
  updatePreviewBindings(state, callbacks);
  if (callbacks) {
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderDebugger();
    callbacks.renderSpatialStages?.();
    if (!bp.hit && sourceNodeId) {
      applyPreviewNodeHighlight(state, sourceNodeId);
    }
  }
}

/**
 * Highlights all Live Preview DOM elements corresponding to a nodeId:
 * - If nodeId is a View node, highlights that exact DOM element.
 * - If nodeId is a State/Computed/Predicate/Action/Invariant/Style/Resource node,
 *   highlights all connected View elements bound to it!
 */
export function applyPreviewNodeHighlight(state: StudioState, nodeId: string | null): void {
  const mount = document.getElementById('previewMount');
  if (!mount) return;
  mount.querySelectorAll('.preview-debug-highlight').forEach((el) => el.classList.remove('preview-debug-highlight'));
  if (isInControlTemplateScope(state)) {
    mount.querySelectorAll<HTMLElement>('.tpl-wysiwyg-part').forEach((el) => {
      el.classList.toggle('selected', Boolean(nodeId && el.dataset.previewNodeId === nodeId));
    });
  }
  if (!nodeId) return;

  const targetIds = new Set<string>([nodeId]);
  const node = getNodeById(state.nodes, nodeId);
  if (node && node.category !== 'view') {
    const trace = computeCausalTrace(state, [nodeId]);
    trace.downstreamNodeIds.forEach((id) => targetIds.add(id));
    trace.upstreamNodeIds.forEach((id) => {
      const up = getNodeById(state.nodes, id);
      if (up && up.category === 'view') targetIds.add(id);
    });
  }

  let firstMatch: HTMLElement | null = null;
  targetIds.forEach((id) => {
    mount.querySelectorAll<HTMLElement>(`[data-preview-node-id="${id}"]`).forEach((el) => {
      el.classList.add('preview-debug-highlight');
      if (!firstMatch) firstMatch = el;
    });
  });
  (firstMatch as HTMLElement | null)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/** Wires capture-phase Live UI Inspector (hover badge + click/Alt+Click to jump to Canvas/State/Code). */
export function initPreviewUiInspector(state: StudioState, callbacks: StudioCallbacks): void {
  const mount = document.getElementById('previewMount');
  if (!mount || mount.dataset.uiInspectorWired) return;
  mount.dataset.uiInspectorWired = '1';

  const tooltip = document.createElement('div');
  tooltip.className = 'preview-inspect-tooltip';
  tooltip.hidden = true;
  document.body.appendChild(tooltip);

  let hoveredEl: HTMLElement | null = null;

  const clearHover = () => {
    hoveredEl?.classList.remove('preview-inspect-hover');
    hoveredEl = null;
    tooltip.hidden = true;
  };

  mount.addEventListener('pointermove', (e) => {
    if (!state.debug.uiInspectMode && !e.altKey) {
      if (hoveredEl) clearHover();
      return;
    }
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-preview-node-id]');
    if (!target || !mount.contains(target)) {
      clearHover();
      return;
    }
    if (hoveredEl !== target) {
      hoveredEl?.classList.remove('preview-inspect-hover');
      hoveredEl = target;
      hoveredEl.classList.add('preview-inspect-hover');
    }
    const nid = target.dataset.previewNodeId!;
    const node = getNodeById(state.nodes, nid);
    if (node) {
      tooltip.hidden = false;
      tooltip.textContent = `⌖ ${node.name} (${node.kind}) · Click to inspect node, state & code`;
      tooltip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 12)}px`;
      tooltip.style.top = `${Math.max(10, e.clientY - 30)}px`;
    }
  });

  mount.addEventListener('pointerleave', clearHover);

  mount.addEventListener(
    'click',
    (e) => {
      if (!state.debug.uiInspectMode && !e.altKey) return;
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-preview-node-id]');
      if (!target || !mount.contains(target)) return;
      e.preventDefault();
      e.stopPropagation();
      const nid = target.dataset.previewNodeId!;
      const node = getNodeById(state.nodes, nid);
      clearHover();
      if (state.debug.uiInspectMode) {
        callbacks.toggleUiInspectMode(false);
      }
      callbacks.focusNodeEverywhere(nid, { pan: true, focusInspector: true, flashPreview: true });
      if (node) {
        showToast(`⌖ Inspected UI → ${node.name} (${node.kind})`);
      }
    },
    true
  );
}

function formatTemplate(tpl: string, row: RuntimeRecord): string {
  return (tpl || '{title}').replace(/\{(\w+)\}/g, (_, k) => String(row[k] ?? ''));
}

interface TemplateSceneRenderCtx {
  interp: (raw?: string) => string;
  bundle: ResourceBundleNode | null;
  locale: string;
  darkMode: boolean;
  selectable: boolean;
  selectedId: string | null;
  showSlotSample: boolean;
  projectSlot?: () => HTMLElement;
  onActionClick?: () => void;
  onNamedEvent?: (eventName: string) => void;
  onTwoWayChange?: (propName: string, nextValue: RuntimePrimitive) => void;
  callbacks?: StudioCallbacks;
  onProjectedSlot?: () => void;
  depth?: number;
}

/**
 * Full-coverage recursive renderer for ANY of the 36 ViewNode controls (plus nested `tpl_part` / `ContentPresenter`)
 * composed in arbitrary parent → child trees inside a ControlTemplate's SpecGraph.
 */
function renderTemplateSceneNode(
  sg: Pick<SpecGraph, 'nodes' | 'edges'>,
  node: ViewNode | TplPartNode,
  ctx: TemplateSceneRenderCtx
): HTMLElement {
  const depth = ctx.depth ?? 0;
  const wrapSelectable = (el: HTMLElement): HTMLElement => {
    el.dataset.previewNodeId = node.id;
    if (ctx.selectable) {
      el.classList.add('tpl-wysiwyg-part');
      if (node.id === ctx.selectedId) el.classList.add('selected');
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.callbacks?.focusNodeEverywhere(node.id, { pan: true, focusInspector: true, flashPreview: false });
      });
    }
    return el;
  };

  if (node.kind === 'tpl_part') {
    const applyPartStyle = (el: HTMLElement) => {
      if (node.bg) el.style.background = ctx.interp(node.bg);
      if (node.fg) el.style.color = ctx.interp(node.fg);
      if (node.border) el.style.border = `1px solid ${ctx.interp(node.border)}`;
      if (node.radius) el.style.borderRadius = ctx.interp(node.radius);
      if (node.padding) el.style.padding = ctx.interp(node.padding);
      if (node.fontSize) el.style.fontSize = ctx.interp(node.fontSize);
    };
    if (node.partKind === 'content_presenter') {
      ctx.onProjectedSlot?.();
      if (ctx.projectSlot) {
        const slot = ctx.projectSlot();
        applyPartStyle(slot);
        return wrapSelectable(slot);
      }
      const slot = document.createElement('div');
      slot.className = 'gen-tpl-slot';
      applyPartStyle(slot);
      slot.innerHTML = ctx.showSlotSample
        ? `<div class="tpl-slot-placeholder"><span>⊞ <strong>ContentPresenter</strong> (Projected Child)</span><span style="color:#f59e0b;font-size:14px">★★★★☆</span></div>`
        : `<div class="tpl-slot-placeholder" style="opacity:0.65"><span>⊞ ContentPresenter (Empty Slot)</span></div>`;
      return wrapSelectable(slot);
    }
    if (node.partKind === 'divider') {
      const hr = document.createElement('hr');
      hr.className = 'gen-divider';
      applyPartStyle(hr);
      return wrapSelectable(hr);
    }
    if (node.partKind === 'badge') {
      const sp = document.createElement('span');
      sp.className = 'gen-tpl-badge';
      sp.textContent = ctx.interp(node.text || 'BADGE');
      applyPartStyle(sp);
      return wrapSelectable(sp);
    }
    if (node.partKind === 'button') {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gen-tpl-btn';
      b.textContent = ctx.interp(node.text || node.name);
      applyPartStyle(b);
      if ((ctx.onNamedEvent || ctx.onActionClick) && !ctx.selectable) {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          if (ctx.onNamedEvent) ctx.onNamedEvent(node.eventName || 'onClick');
          else ctx.onActionClick?.();
        });
      }
      return wrapSelectable(b);
    }
    const div = document.createElement('div');
    div.textContent = ctx.interp(node.text || node.name);
    applyPartStyle(div);
    return wrapSelectable(div);
  }

  // Helper: read a wired tpl_prop / tpl_resource binding on any ViewNode input port
  const wiredVal = (portId: string): string | null => {
    const src = resolveEffectiveSource(sg, node.id, portId);
    if (!src) return null;
    if (src.kind === 'tpl_prop') return ctx.interp(`{tpl:${src.propName || src.name}}`);
    if (src.kind === 'tpl_resource') return ctx.interp(`{res:${src.resourceKey || src.name}}`);
    return null;
  };
  const wiredTwoWayProp = (portId: string): string | null => {
    const src = resolveEffectiveSource(sg, node.id, portId);
    if (src && src.kind === 'tpl_prop' && src.mode === 'twoWay') {
      return src.propName || src.name;
    }
    return null;
  };
  const wiredStyle = (el: HTMLElement): void => {
    const src = resolveEffectiveSource(sg, node.id, 'style');
    if (src && src.kind === 'style') {
      const css = buildStyleInlineCss(src);
      el.setAttribute('style', `${el.getAttribute('style') ? el.getAttribute('style') + '; ' : ''}${css}`);
      el.classList.add('gen-styled-surface');
      if (src.density) el.dataset.viewDensity = src.density;
    }
  };
  const appendChildren = (host: HTMLElement) => {
    if (depth >= 8) return;
    getTemplateChildren(sg, node.id).forEach((ch) => {
      host.appendChild(renderTemplateSceneNode(sg, ch, { ...ctx, depth: depth + 1 }));
    });
  };
  const resolveText = (raw?: string, resKey?: string): string => {
    if (resKey && ctx.bundle) {
      const rv = resolveResourceValue(ctx.bundle, resKey, ctx.locale);
      if (rv) return ctx.interp(rv);
    }
    return ctx.interp(raw);
  };

  switch (node.kind) {
    case 'container': {
      const el = document.createElement(node.tag || 'div');
      el.className = `gen-container layout-${node.layout || 'col'} variant-${node.styleVariant || 'plain'}`;
      wiredStyle(el);
      appendChildren(el);
      return wrapSelectable(el);
    }
    case 'grid': {
      const el = document.createElement('div');
      el.className = 'gen-grid';
      el.style.gridTemplateColumns = `repeat(${Math.max(1, node.columns || 2)}, minmax(0, 1fr))`;
      el.style.gap = `${Math.max(0, node.gapPx ?? 10)}px`;
      wiredStyle(el);
      appendChildren(el);
      return wrapSelectable(el);
    }
    case 'split_view': {
      const el = document.createElement('div');
      el.className = `gen-split orient-${node.orientation || 'horizontal'}`;
      el.style.display = 'grid';
      const pct = Math.max(15, Math.min(85, node.ratioPercent || 50));
      if (node.orientation === 'vertical') el.style.gridTemplateRows = `${pct}% ${100 - pct}%`;
      else el.style.gridTemplateColumns = `${pct}% ${100 - pct}%`;
      el.style.gap = '10px';
      wiredStyle(el);
      appendChildren(el);
      return wrapSelectable(el);
    }
    case 'scroll': {
      const el = document.createElement('div');
      el.className = `gen-scroll dir-${node.direction || 'vertical'} sb-${node.showScrollbar || 'thin'}${node.bordered !== false ? ' bordered' : ''}`;
      el.style.maxHeight = `${Math.max(80, node.maxHeightPx ?? 220)}px`;
      el.style.padding = `${Math.max(0, node.paddingPx ?? 8)}px`;
      const inner = document.createElement('div');
      inner.className = `gen-scroll-inner layout-${node.layout || 'col'}`;
      appendChildren(inner);
      el.appendChild(inner);
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'card': {
      const el = document.createElement('section');
      el.className = `gen-card${node.elevated ? ' elevated' : ''}`;
      if (node.title || node.subtitle) {
        const hdr = document.createElement('header');
        hdr.className = 'gen-card-header';
        if (node.title) hdr.innerHTML += `<h3 class="gen-card-title">${escapeHtml(ctx.interp(node.title))}</h3>`;
        if (node.subtitle) hdr.innerHTML += `<p class="gen-card-sub">${escapeHtml(ctx.interp(node.subtitle))}</p>`;
        el.appendChild(hdr);
      }
      const body = document.createElement('div');
      body.className = 'gen-card-body';
      appendChildren(body);
      el.appendChild(body);
      if (node.footerText) {
        const ft = document.createElement('footer');
        ft.className = 'gen-card-footer';
        ft.textContent = ctx.interp(node.footerText);
        el.appendChild(ft);
      }
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'accordion': {
      const det = document.createElement('details');
      det.className = 'gen-accordion';
      det.open = Boolean(node.defaultOpen);
      const sum = document.createElement('summary');
      sum.textContent = ctx.interp(node.summary || node.name);
      det.appendChild(sum);
      const body = document.createElement('div');
      body.className = 'gen-accordion-body';
      appendChildren(body);
      det.appendChild(body);
      wiredStyle(det);
      return wrapSelectable(det);
    }
    case 'conditional': {
      const rawWhen = wiredVal('when');
      const condVal = rawWhen === null ? true : !['false', '0', ''].includes(rawWhen.trim().toLowerCase());
      const show = node.invert ? !condVal : condVal;
      const el = document.createElement('div');
      el.className = 'gen-conditional';
      if (!show && !ctx.selectable) el.hidden = true;
      else if (!show && ctx.selectable) el.style.opacity = '0.45';
      appendChildren(el);
      return wrapSelectable(el);
    }
    case 'tabs': {
      const el = document.createElement('div');
      el.className = 'gen-tabs';
      const bar = document.createElement('div');
      bar.className = 'gen-tabs-bar';
      const body = document.createElement('div');
      body.className = 'gen-tabs-body';
      const tplChildren = depth < 8 ? getTemplateChildren(sg, node.id) : [];
      const panels = tplChildren.map((ch, idx) => {
        const pane = document.createElement('div');
        pane.style.display = idx === 0 ? '' : 'none';
        pane.appendChild(renderTemplateSceneNode(sg, ch, { ...ctx, depth: depth + 1 }));
        body.appendChild(pane);
        return pane;
      });
      const tabBtns: HTMLButtonElement[] = [];
      (node.tabs || ['Tab 1', 'Tab 2']).forEach((lbl, i) => {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = `gen-tab-btn${i === 0 ? ' active' : ''}`;
        tb.textContent = ctx.interp(lbl);
        tb.addEventListener('click', (e) => {
          e.stopPropagation();
          tabBtns.forEach((b, bi) => b.classList.toggle('active', bi === i));
          if (panels.length > 1) {
            panels.forEach((p, pi) => {
              p.style.display = pi === i ? '' : 'none';
            });
          }
        });
        tabBtns.push(tb);
        bar.appendChild(tb);
      });
      el.appendChild(bar);
      el.appendChild(body);
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'modal':
    case 'drawer':
    case 'nav_rail':
    case 'command_bar':
    case 'dock_layout':
    case 'dock_pane':
    case 'tab_view':
    case 'tab_page': {
      const el = document.createElement('aside');
      el.className = node.kind === 'modal' ? 'gen-modal-box' : node.kind === 'drawer' ? `gen-drawer side-${node.side || 'right'}` : `gen-${node.kind.replace('_', '-')}`;
      const hdr = document.createElement('div');
      hdr.className = 'gen-card-header';
      const hdrTitle = 'title' in node && node.title ? node.title : 'brand' in node && node.brand ? node.brand : node.name;
      hdr.innerHTML = `<h3 class="gen-card-title">${escapeHtml(ctx.interp(hdrTitle))}</h3>`;
      el.appendChild(hdr);
      const body = document.createElement('div');
      body.className = 'gen-card-body';
      appendChildren(body);
      el.appendChild(body);
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'text': {
      const tag = node.tag === 'badge' ? 'span' : node.tag || 'p';
      const el = document.createElement(tag);
      el.className = node.tag === 'badge' ? 'gen-badge' : `gen-text tag-${node.tag || 'p'}`;
      const body = wiredVal('text') ?? resolveText(node.staticText || node.name, node.resourceKey);
      el.textContent = `${ctx.interp(node.prefixText)}${body}${ctx.interp(node.suffixText)}`;
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'stat': {
      const el = document.createElement('div');
      el.className = `gen-stat trend-${node.trend || 'neutral'}`;
      const val = wiredVal('value') ?? ctx.interp(node.staticValue || '0');
      el.innerHTML = `<div class="gen-stat-label">${escapeHtml(ctx.interp(node.label || node.name))}</div><div class="gen-stat-val">${escapeHtml(val)}<span class="gen-stat-unit">${escapeHtml(ctx.interp(node.unit))}</span></div>`;
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'badge': {
      const el = document.createElement('span');
      el.className = `gen-badge badge-${node.variant || 'info'}`;
      el.textContent = wiredVal('text') ?? resolveText(node.label || node.name, node.resourceKey);
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'button': {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gen-btn variant-${node.variant || 'primary'}`;
      btn.textContent = resolveText(node.label || node.name, node.resourceKey);
      const dis = wiredVal('disabled');
      if (dis && ['true', '1'].includes(dis.trim().toLowerCase())) btn.disabled = true;
      if ((ctx.onNamedEvent || ctx.onActionClick) && !ctx.selectable) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (ctx.onNamedEvent) ctx.onNamedEvent(node.eventName || 'onClick');
          else ctx.onActionClick?.();
        });
      }
      wiredStyle(btn);
      return wrapSelectable(btn);
    }
    case 'progress': {
      const el = document.createElement('div');
      el.className = `gen-progress variant-${node.variant || 'primary'}`;
      const maxVal = Math.max(1, Number(wiredVal('max') ?? node.max) || 100);
      const curVal = Math.max(0, Math.min(maxVal, Number(wiredVal('value') ?? Math.round(maxVal * 0.72)) || 0));
      const pct = Math.round((curVal / maxVal) * 100);
      el.innerHTML = `<div class="gen-progress-head"><span>${escapeHtml(ctx.interp(node.label || node.name))}</span>${node.showPercent !== false ? `<span>${pct}%</span>` : ''}</div><div class="gen-progress-track"><div class="gen-progress-fill" style="width:${pct}%"></div></div>`;
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'alert': {
      const el = document.createElement('div');
      el.className = `gen-alert variant-${node.variant || 'info'}`;
      const msg = wiredVal('text') ?? ctx.interp(node.staticText || '');
      el.innerHTML = `<strong>${escapeHtml(ctx.interp(node.title || node.name))}</strong>${msg ? `<p>${escapeHtml(msg)}</p>` : ''}`;
      wiredStyle(el);
      return wrapSelectable(el);
    }
    case 'avatar': {
      const sz = Math.max(16, Math.floor(node.sizePx || 36));
      if (node.src) {
        const img = document.createElement('img');
        img.className = 'gen-avatar';
        img.src = ctx.interp(node.src);
        img.alt = ctx.interp(node.alt || node.name);
        img.width = sz;
        img.height = sz;
        return wrapSelectable(img);
      }
      const sp = document.createElement('span');
      sp.className = 'gen-avatar';
      sp.style.width = `${sz}px`;
      sp.style.height = `${sz}px`;
      sp.textContent = ctx.interp(node.initials || 'LU');
      return wrapSelectable(sp);
    }
    case 'image': {
      const img = document.createElement('img');
      img.className = `gen-image${node.rounded ? ' rounded' : ''}`;
      img.src = ctx.interp(node.src);
      img.alt = ctx.interp(node.alt || node.name);
      return wrapSelectable(img);
    }
    case 'divider': {
      if (node.label) {
        const d = document.createElement('div');
        d.className = 'gen-divider-lbl';
        d.innerHTML = `<span>${escapeHtml(ctx.interp(node.label))}</span>`;
        return wrapSelectable(d);
      }
      const hr = document.createElement('hr');
      hr.className = 'gen-divider';
      return wrapSelectable(hr);
    }
    case 'stepper': {
      const el = document.createElement('div');
      el.className = `gen-stepper orient-${node.orientation || 'horizontal'}`;
      const activeIdx = Math.max(0, Number(wiredVal('active') ?? 0) || 0);
      (node.steps || ['Step 1', 'Step 2']).forEach((s, i) => {
        const item = document.createElement('span');
        item.className = `gen-step-item${i <= activeIdx ? ' active' : ''}`;
        item.textContent = `${i + 1}. ${ctx.interp(s)}`;
        el.appendChild(item);
      });
      return wrapSelectable(el);
    }
    case 'breadcrumb': {
      const nav = document.createElement('nav');
      nav.className = 'gen-breadcrumb';
      nav.textContent = (node.items || ['Home', 'Detail']).map((s) => ctx.interp(s)).join(` ${node.separator || '/'} `);
      return wrapSelectable(nav);
    }
    case 'navbar': {
      const nav = document.createElement('nav');
      nav.className = 'gen-navbar';
      nav.innerHTML = `<strong>${escapeHtml(resolveText(node.brand || node.name, node.resourceKey))}</strong><div class="gen-nav-links">${(node.links || []).map((l) => `<span>${escapeHtml(ctx.interp(l))}</span>`).join('')}</div>`;
      wiredStyle(nav);
      return wrapSelectable(nav);
    }
    case 'input':
    case 'textarea':
    case 'select':
    case 'toggle':
    case 'slider':
    case 'date_picker':
    case 'color_picker': {
      const wrap = document.createElement('label');
      wrap.className = 'gen-field';
      const lbl = document.createElement('span');
      lbl.className = 'gen-field-label';
      lbl.textContent = ctx.interp(node.label || node.name);
      wrap.appendChild(lbl);
      const val = wiredVal('value') ?? wiredVal('checked') ?? '';
      const twoWayProp = wiredTwoWayProp('value') ?? wiredTwoWayProp('checked');
      if (node.kind === 'textarea') {
        const ta = document.createElement('textarea');
        ta.className = 'gen-input';
        ta.rows = node.rows || 2;
        ta.placeholder = ctx.interp(node.placeholder);
        ta.value = val;
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          ta.addEventListener('change', () => ctx.onTwoWayChange?.(twoWayProp, ta.value));
        }
        wrap.appendChild(ta);
      } else if (node.kind === 'select') {
        const sel = document.createElement('select');
        sel.className = 'gen-input';
        (node.options || ['Option A', 'Option B']).forEach((o) => {
          const opt = document.createElement('option');
          opt.value = ctx.interp(o);
          opt.textContent = ctx.interp(o);
          if (opt.value === val) opt.selected = true;
          sel.appendChild(opt);
        });
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          sel.addEventListener('change', () => ctx.onTwoWayChange?.(twoWayProp, sel.value));
        }
        wrap.appendChild(sel);
      } else if (node.kind === 'toggle') {
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = ['true', '1'].includes(val.trim().toLowerCase());
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          cb.addEventListener('change', () => ctx.onTwoWayChange?.(twoWayProp, cb.checked));
        }
        wrap.prepend(cb);
      } else if (node.kind === 'slider') {
        const rg = document.createElement('input');
        rg.type = 'range';
        rg.min = String(node.min ?? 0);
        rg.max = String(node.max ?? 100);
        rg.step = String(node.step ?? 1);
        rg.value = val || String(Math.round(((node.min ?? 0) + (node.max ?? 100)) / 2));
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          rg.addEventListener('change', () => ctx.onTwoWayChange?.(twoWayProp, Number(rg.value) || 0));
        }
        wrap.appendChild(rg);
      } else if (node.kind === 'date_picker') {
        const inp = document.createElement('input');
        inp.className = 'gen-input';
        inp.type = node.mode || 'date';
        inp.value = val;
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          inp.addEventListener('change', () => ctx.onTwoWayChange?.(twoWayProp, inp.value));
        }
        wrap.appendChild(inp);
      } else if (node.kind === 'color_picker') {
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = /^#[0-9a-f]{6}$/i.test(val) ? val : node.presets?.[0] || '#2563eb';
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          inp.addEventListener('change', () => ctx.onTwoWayChange?.(twoWayProp, inp.value));
        }
        wrap.appendChild(inp);
      } else {
        const inp = document.createElement('input');
        inp.className = 'gen-input';
        inp.type = node.inputType || 'text';
        inp.placeholder = ctx.interp(node.placeholder);
        inp.value = val;
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          inp.addEventListener('change', () => {
            const nextVal: RuntimePrimitive =
              node.inputType === 'checkbox'
                ? inp.checked
                : node.inputType === 'number' || node.inputType === 'range'
                  ? Number(inp.value) || 0
                  : inp.value;
            ctx.onTwoWayChange?.(twoWayProp, nextVal);
          });
        }
        wrap.appendChild(inp);
      }
      return wrapSelectable(wrap);
    }
    case 'chip_group': {
      const el = document.createElement('div');
      el.className = 'gen-chip-group';
      const active = wiredVal('value') ?? node.options?.[0] ?? '';
      const twoWayProp = wiredTwoWayProp('value');
      (node.options || ['Option A', 'Option B']).forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        const txt = ctx.interp(o);
        b.className = `gen-chip${txt === active ? ' active' : ''}`;
        b.textContent = txt;
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange) {
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            ctx.onTwoWayChange?.(twoWayProp, txt);
          });
        }
        el.appendChild(b);
      });
      return wrapSelectable(el);
    }
    case 'rating': {
      const el = document.createElement('div');
      el.className = 'gen-rating-field';
      const maxS = Math.max(1, node.maxStars || 5);
      const cur = Math.max(0, Math.min(maxS, Number(wiredVal('value') ?? 4) || 0));
      const twoWayProp = wiredTwoWayProp('value');
      const lbl = document.createElement('span');
      lbl.className = 'gen-field-label';
      lbl.textContent = ctx.interp(node.label || node.name);
      const row = document.createElement('div');
      row.className = 'gen-rating-stars';
      for (let i = 1; i <= maxS; i++) {
        const st = document.createElement('button');
        st.type = 'button';
        st.className = `gen-star-btn${i <= cur ? ' filled' : ''}`;
        st.textContent = i <= cur ? '★' : '☆';
        if (twoWayProp && !ctx.selectable && ctx.onTwoWayChange && !node.readonly) {
          st.addEventListener('click', (e) => {
            e.stopPropagation();
            ctx.onTwoWayChange?.(twoWayProp, i);
          });
        }
        row.appendChild(st);
      }
      el.append(lbl, row);
      return wrapSelectable(el);
    }
    case 'code_block': {
      const el = document.createElement('div');
      el.className = 'gen-code-block';
      const code = wiredVal('code') ?? ctx.interp(node.staticCode || '');
      el.innerHTML = `<div class="gen-code-head"><span>${escapeHtml(ctx.interp(node.title || node.name))}</span><span class="gen-code-lang">${escapeHtml(node.language || 'lean4')}</span></div><pre class="gen-code-pre"><code>${escapeHtml(code)}</code></pre>`;
      return wrapSelectable(el);
    }
    case 'tree_view': {
      const el = document.createElement('div');
      el.className = 'gen-tree-view';
      el.innerHTML = `<div class="gen-tree-title">${escapeHtml(ctx.interp(node.title || node.name))}</div>${(node.items || []).map((it) => `<div class="gen-tree-leaf"><span>${escapeHtml(ctx.interp(it.label))}</span>${it.badge ? `<span class="gen-tree-badge">${escapeHtml(ctx.interp(it.badge))}</span>` : ''}</div>`).join('')}`;
      return wrapSelectable(el);
    }
    case 'chart': {
      const el = document.createElement('div');
      el.className = 'gen-chart';
      el.innerHTML = `<div class="gen-chart-title">${escapeHtml(ctx.interp(node.title || node.name))} (${escapeHtml(node.chartType || 'bar')})</div><div style="display:flex;align-items:flex-end;gap:6px;height:64px;padding-top:6px">${[42, 78, 64, 92].map((h) => `<div style="flex:1;height:${h}%;background:${escapeHtml(node.accentHex || '#2563eb')};border-radius:4px 4px 0 0;opacity:0.85"></div>`).join('')}</div>`;
      return wrapSelectable(el);
    }
    case 'list':
    case 'table': {
      const el = document.createElement('div');
      el.className = 'gen-card';
      el.style.padding = '8px 10px';
      el.innerHTML = `<div style="font-size:11px;font-weight:600;opacity:0.78">${escapeHtml(node.kind === 'table' ? `Table: ${node.name} (${(node.columns || []).length} cols)` : `List: ${node.name}`)}</div>`;
      return wrapSelectable(el);
    }
    case 'templated_control': {
      const el = document.createElement('div');
      el.className = 'gen-templated-control';
      el.innerHTML = `<div style="font-size:11px;font-weight:700">${escapeHtml(ctx.interp(node.templateName || node.name))}</div>`;
      appendChildren(el);
      return wrapSelectable(el);
    }
    case 'canvas_2d': {
      const el = document.createElement('div');
      el.className = 'gen-canvas-2d';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#f472b6">2D Canvas · ${node.widthPx}×${node.heightPx}</div>`;
      return wrapSelectable(el);
    }
    case 'viewport_3d': {
      const el = document.createElement('div');
      el.className = 'gen-viewport-3d';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#38bdf8">3D WebGL Viewport · ${node.widthPx}×${node.heightPx}</div>`;
      return wrapSelectable(el);
    }
    case 'rich_document': {
      const el = document.createElement('div');
      el.className = 'gen-rich-doc';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#0ea5e9">Rich Document · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'audio_editor': {
      const el = document.createElement('div');
      el.className = 'gen-audio-ed';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#10b981">Audio DSP Editor · ${node.sampleRate}Hz</div>`;
      return wrapSelectable(el);
    }
    case 'video_editor': {
      const el = document.createElement('div');
      el.className = 'gen-video-ed';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#6366f1">Video Frame Editor · ${node.widthPx}×${node.heightPx} @ ${node.fps}fps</div>`;
      return wrapSelectable(el);
    }
    case 'ribbon': {
      const el = document.createElement('div');
      el.className = 'gen-ribbon-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#185abd">Office Ribbon · ${escapeHtml(ctx.interp(node.appTitle || node.name))} (${node.layoutMode})</div>`;
      return wrapSelectable(el);
    }
    case 'report_document': {
      const el = document.createElement('div');
      el.className = 'gen-report-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:${escapeHtml(node.themeHex || '#2563eb')}">Report · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'form_builder': {
      const el = document.createElement('div');
      el.className = 'gen-form-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#10b981">Provable Form · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'office_document': {
      const el = document.createElement('div');
      el.className = 'gen-office-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:${escapeHtml(node.themeHex || '#185abd')}">Office Suite · ${escapeHtml(ctx.interp(node.title || node.name))} (${node.officeFormat.toUpperCase()})</div>`;
      return wrapSelectable(el);
    }
    case 'physics_world': {
      const el = document.createElement('div');
      el.className = 'gen-physics-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#f97316">⚛ PhysicsWorld · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'db_workbench': {
      const el = document.createElement('div');
      el.className = 'gen-dbw-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#38bdf8">🗄 DbWorkbench · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'hmi_dcs_console': {
      const el = document.createElement('div');
      el.className = 'gen-dcs-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#0ea5e9">🏭 HmiDcsConsole · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'hmi_trend_historian': {
      const el = document.createElement('div');
      el.className = 'gen-trend-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#34d399">📈 HmiTrendHistorian · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'ui_shader_surface': {
      const el = document.createElement('div');
      el.className = 'gen-shader-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#a855f7">🎨 UiShaderSurface · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'shader_compute_studio': {
      const el = document.createElement('div');
      el.className = 'gen-compute-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#10b981">⚡ ShaderComputeStudio · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'matrix_workbench_view': {
      const el = document.createElement('div');
      el.className = 'gen-matrix-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#38bdf8">🧮 MatrixWorkbenchView · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'dynsys_scope_view': {
      const el = document.createElement('div');
      el.className = 'gen-dynsys-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#10b981">📐 DynSysScopeView · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'design_artboard_view': {
      const el = document.createElement('div');
      el.className = 'gen-design-artboard-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#6366f1">🎨 DesignArtboardView · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'design_system_board': {
      const el = document.createElement('div');
      el.className = 'gen-design-system-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#8b5cf6">🧩 DesignSystemBoard · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'os_integration_workbench': {
      const el = document.createElement('div');
      el.className = 'gen-os-workbench-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#2563eb">🖥 OsIntegrationWorkbench · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'hw_mobile_workbench': {
      const el = document.createElement('div');
      el.className = 'gen-hw-workbench-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#10b981">📱 HwMobileWorkbench · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'ui_virtual_list': {
      const el = document.createElement('div');
      el.className = 'gen-virtual-list-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#0ea5e9">⚡ VirtualList · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'ui_framework_workbench': {
      const el = document.createElement('div');
      el.className = 'gen-ux-workbench-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#7c3aed">✨ FrameworkUxWorkbench · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'test_workbench_view': {
      const el = document.createElement('div');
      el.className = 'gen-ux-workbench-stub';
      el.innerHTML = `<div style="font-size:11px;font-weight:700;color:#16a34a">🧪 TestWorkbench · ${escapeHtml(ctx.interp(node.title || node.name))}</div>`;
      return wrapSelectable(el);
    }
    case 'ui_atom': {
      const el = document.createElement('div');
      el.className = 'gen-ui-atom-stub';
      el.textContent = ctx.interp(node.text || `UiAtom(${node.atomKind})`);
      return wrapSelectable(el);
    }
  }
}

function renderControlTemplateLivePreview(
  mount: HTMLElement,
  state: StudioState,
  bundle: ResourceBundleNode | null,
  callbacks?: StudioCallbacks
): void {
  const compiled = specGraphToControlTemplate(state);
  const synthTpl: ControlTemplateNode = {
    id: 'tpl_live_preview',
    category: 'design',
    kind: 'control_template',
    name: compiled.templateName || 'ControlTemplate',
    templateName: compiled.templateName,
    targetKind: compiled.targetKind,
    rootContainer: compiled.rootContainer,
    rootGapPx: compiled.rootGapPx,
    rootColumns: compiled.rootColumns,
    rootMaxHeightPx: compiled.rootMaxHeightPx,
    rootAlign: compiled.rootAlign,
    rootBg: compiled.rootBg,
    rootFg: compiled.rootFg,
    rootBorder: compiled.rootBorder,
    rootRadius: compiled.rootRadius,
    rootPadding: compiled.rootPadding,
    description: compiled.description,
    props: compiled.props,
    parts: compiled.parts,
    stateTriggers: compiled.stateTriggers,
    x: 0,
    y: 0
  };

  const sim = state.controlTemplatePreview;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const defaultDark =
    meta?.content === 'dark' ||
    (meta?.content !== 'light' && (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false));
  const darkMode = sim.simDark ?? defaultDark;
  const locale = state.previewLocale || bundle?.locales?.[0] || 'en';
  const selectedId = getPrimarySelectedNodeId(state);

  const interp = (raw?: string) =>
    interpolateTemplateString(raw, {
      template: synthTpl,
      propValues: compiled.samplePropValues,
      resourceBundle: bundle,
      locale,
      darkMode
    });

  // Top Interactive Simulator Toolbar (State, Light/Dark, Slot Sample)
  const toolbar = document.createElement('div');
  toolbar.className = 'tpl-stage-toolbar';
  toolbar.style.borderRadius = '8px';
  toolbar.style.border = '1px solid var(--border)';
  toolbar.style.marginBottom = '12px';
  toolbar.innerHTML = `
    <div class="tpl-stage-group" role="group" aria-label="ControlTemplate State Simulator">
      <span class="tpl-stage-lbl">State:</span>
      ${(['normal', 'hover', 'active', 'disabled', 'checked'] as const)
        .map(
          (st) =>
            `<button type="button" class="tpl-pill-btn${sim.simState === st ? ' active' : ''}" data-live-tpl-state="${st}">${st === 'normal' ? 'Normal' : `:${st}`}</button>`
        )
        .join('')}
    </div>
    <div class="tpl-stage-group">
      <button type="button" class="tpl-pill-btn${darkMode ? ' active' : ''}" id="liveTplThemeBtn">${darkMode ? '☾ Dark' : '☀ Light'}</button>
      <button type="button" class="tpl-pill-btn${sim.showSlotSample ? ' active' : ''}" id="liveTplSlotBtn">⊞ Slot</button>
    </div>
  `;
  toolbar.querySelectorAll<HTMLButtonElement>('[data-live-tpl-state]').forEach((b) => {
    b.addEventListener('click', () => {
      sim.simState = (b.dataset.liveTplState as typeof sim.simState) || 'normal';
      renderPreviewStructure(state, callbacks);
    });
  });
  toolbar.querySelector('#liveTplThemeBtn')?.addEventListener('click', () => {
    sim.simDark = !darkMode;
    renderPreviewStructure(state, callbacks);
  });
  toolbar.querySelector('#liveTplSlotBtn')?.addEventListener('click', () => {
    sim.showSlotSample = !sim.showSlotSample;
    renderPreviewStructure(state, callbacks);
  });
  mount.appendChild(toolbar);

  // WYSIWYG Preview Surface
  const stage = document.createElement('div');
  stage.className = `tpl-stage-canvas ${darkMode ? 'sim-dark' : 'sim-light'}`;
  stage.style.borderRadius = '10px';
  stage.style.border = '1px solid var(--border)';
  stage.style.minHeight = '240px';

  const shell = document.createElement('div');
  shell.className = 'tpl-stage-card-shell';

  const rootLayout = resolveControlTemplateRootLayout(synthTpl, interp);
  const root = document.createElement(rootLayout.htmlTag);
  if (root instanceof HTMLButtonElement) root.type = 'button';
  root.className = rootLayout.className;
  root.dataset.rootContainer = rootLayout.container;
  Object.assign(root.style, rootLayout.inlineStyles);
  const rootNode = getNodesByKind(state.nodes, 'tpl_root')[0];
  if (rootNode) root.dataset.previewNodeId = rootNode.id;

  const surfaceBg = resolveResourceToken(bundle, 'surfaceBg', { locale, darkMode });
  const surfaceFg = resolveResourceToken(bundle, 'surfaceFg', { locale, darkMode });
  const cardRadius = resolveResourceToken(bundle, 'cardRadius', { locale, darkMode });
  if (surfaceBg) root.style.setProperty('--tpl-bg', surfaceBg);
  if (surfaceFg) root.style.setProperty('--tpl-fg', surfaceFg);
  if (cardRadius) root.style.setProperty('--tpl-radius', cardRadius);

  if (sim.simState !== 'normal') {
    const activeTrigger = compiled.stateTriggers.find((tr) => tr.state === sim.simState);
    if (sim.simState === 'disabled') root.style.opacity = String(activeTrigger?.opacity ?? 0.5);
    if (activeTrigger?.bg) root.style.background = interp(activeTrigger.bg);
    if (activeTrigger?.fg) root.style.color = interp(activeTrigger.fg);
    if (activeTrigger?.border) root.style.borderColor = interp(activeTrigger.border);
    if (typeof activeTrigger?.opacity === 'number') root.style.opacity = String(activeTrigger.opacity);
  }

  const topViewChildren = getTemplateRootViewChildren(state);
  if (!compiled.parts.length && !topViewChildren.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:12px;opacity:0.68;text-align:center;padding:18px 8px';
    empty.textContent = 'Drag or click Visual Parts OR any of the 36 View controls from the Palette and wire them into Template Root.';
    root.appendChild(empty);
  } else {
    compiled.parts.forEach((part) => {
      const wrapper = document.createElement('div');
      wrapper.className = `tpl-wysiwyg-part${part.id === selectedId ? ' selected' : ''}`;
      wrapper.dataset.previewNodeId = part.id;
      wrapper.innerHTML = `<span class="tpl-wysiwyg-tag">${escapeHtml(part.kind)}</span>`;

      const applyPartStyle = (el: HTMLElement) => {
        if (part.bg) el.style.background = interp(part.bg);
        if (part.fg) el.style.color = interp(part.fg);
        if (part.border) el.style.border = `1px solid ${interp(part.border)}`;
        if (part.radius) el.style.borderRadius = interp(part.radius);
        if (part.padding) el.style.padding = interp(part.padding);
        if (part.fontSize) el.style.fontSize = interp(part.fontSize);
      };

      let inner: HTMLElement;
      if (part.kind === 'content_presenter') {
        inner = document.createElement('div');
        inner.className = 'gen-tpl-slot';
        applyPartStyle(inner);
        inner.innerHTML = sim.showSlotSample
          ? `<div class="tpl-slot-placeholder"><span>⊞ <strong>ContentPresenter</strong> (Projected Child)</span><span style="color:#f59e0b;font-size:14px">★★★★☆</span></div>`
          : `<div class="tpl-slot-placeholder" style="opacity:0.65"><span>⊞ ContentPresenter (Empty Slot)</span></div>`;
      } else if (part.kind === 'divider') {
        inner = document.createElement('hr');
        inner.className = 'gen-divider';
        applyPartStyle(inner);
      } else if (part.kind === 'badge') {
        inner = document.createElement('span');
        inner.className = 'gen-tpl-badge';
        inner.textContent = interp(part.text || 'BADGE');
        applyPartStyle(inner);
      } else if (part.kind === 'button') {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'gen-tpl-btn';
        b.textContent = interp(part.text || 'Button');
        applyPartStyle(b);
        inner = b;
      } else if (part.kind === 'progress') {
        inner = document.createElement('div');
        inner.className = 'gen-progress-track';
        const fill = document.createElement('div');
        fill.className = 'gen-progress-fill';
        const pct = Math.max(0, Math.min(100, Number(interp(part.valueExpr || '72')) || 0));
        fill.style.width = `${pct}%`;
        if (part.bg) fill.style.background = interp(part.bg);
        inner.appendChild(fill);
      } else {
        inner = document.createElement('div');
        inner.textContent = interp(part.text || part.kind);
        if (part.kind === 'text' && (!part.fontSize || parseInt(part.fontSize, 10) >= 14)) {
          inner.style.fontWeight = '700';
        }
        applyPartStyle(inner);
      }

      wrapper.appendChild(inner);
      wrapper.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks?.focusNodeEverywhere(part.id, { pan: true, focusInspector: true, flashPreview: false });
      });
      root.appendChild(wrapper);
    });

    // Also render ALL full-scene ViewNodes composed under tpl_root.children (or unparented inside this template)!
    topViewChildren.forEach((child) => {
      root.appendChild(
        renderTemplateSceneNode(state, child, {
          interp,
          bundle,
          locale,
          darkMode,
          selectable: true,
          selectedId,
          showSlotSample: sim.showSlotSample,
          callbacks
        })
      );
    });
  }

  shell.appendChild(root);
  stage.appendChild(shell);
  mount.appendChild(stage);

  // Live Resource Dictionary & Order Tip Footer
  const info = document.createElement('div');
  info.className = 'gen-design-audit-strip';
  info.innerHTML = `
    <div class="gen-design-audit-title">ControlTemplate Live Stage · Click any part to select its canvas node · Drag part nodes vertically to reorder</div>
    <div class="gen-design-audit-row">
      <span class="gen-design-chip res">${escapeHtml(compiled.templateName)} (${escapeHtml(compiled.targetKind)} · root:${escapeHtml(rootLayout.container)})</span>
      <span class="gen-design-chip res">${compiled.props.length} Props • ${compiled.parts.length} Parts${compiled.viewNodeCount ? ` • ${compiled.viewNodeCount} Controls` : ''} • ${compiled.stateTriggers.length} Triggers</span>
      ${bundle ? `<span class="gen-design-chip res">RES: ${escapeHtml(bundle.name)} (${(bundle.tokens || []).length} tokens)</span>` : ''}
    </div>
  `;
  mount.appendChild(info);
}

export function renderPreviewStructure(state: StudioState, callbacks?: StudioCallbacks): void {
  const graph = toRuntimeGraph(state);
  const mount = getRequiredEl('previewMount');
  mount.innerHTML = '';

  // Sync live i18n Locale Switcher in preview browser bar when graph or active ControlTemplate scope has Resource bundles
  const localeSel = document.getElementById('previewLocaleSelect') as HTMLSelectElement | null;
  const ctxBundle = getActiveContextResourceBundle(state);
  const resNodes = getNodesByKind(graph.nodes, 'resource');
  const effectiveBundles = resNodes.length > 0 ? resNodes : ctxBundle ? [ctxBundle] : [];
  if (localeSel) {
    const locales = [...new Set(effectiveBundles.flatMap((r) => r.locales || []))];
    if (locales.length > 0) {
      localeSel.hidden = false;
      if (!locales.includes(state.previewLocale)) {
        state.previewLocale = locales[0];
      }
      localeSel.innerHTML = locales
        .map((l) => `<option value="${escapeHtml(l)}"${l === state.previewLocale ? ' selected' : ''}>🌐 ${escapeHtml(l.toUpperCase())}</option>`)
        .join('');
    } else {
      localeSel.hidden = true;
    }
  }

  // Specialized Live Interactive WYSIWYG Stage when inside ControlTemplate Visual Graph Scope!
  if (isInControlTemplateScope(state)) {
    renderControlTemplateLivePreview(mount, state, ctxBundle, callbacks);
    renderRuntimeMonitor(state, callbacks);
    return;
  }

  const resolveViewResource = (nodeId: string, resourceKey: string | undefined, fallback: string): string => {
    const resEdge = getIncomingEdge(graph.edges, nodeId, 'res');
    const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
    if (resNode && resNode.kind === 'resource' && resourceKey) {
      return resolveResourceValue(resNode, resourceKey, state.previewLocale || resNode.locales[0] || 'en') ?? fallback;
    }
    return fallback;
  };

  const allStyles = getNodesByKind(graph.nodes, 'style');
  const applyWiredStyle = (el: HTMLElement, nodeId: string): void => {
    const styleEdge = getIncomingEdge(graph.edges, nodeId, 'style');
    const styleNode = styleEdge ? getNodeById(graph.nodes, styleEdge.fromNode) : null;
    if (styleNode && styleNode.kind === 'style') {
      const css = buildStyleInlineCss(styleNode, allStyles);
      el.setAttribute('style', `${el.getAttribute('style') ? el.getAttribute('style') + '; ' : ''}${css}`);
      el.classList.add('gen-styled-surface');
      if (styleNode.density) el.dataset.viewDensity = styleNode.density;
    } else if (styleNode && styleNode.kind === 'ui_shader_effect') {
      applyUiShaderEffectToElement(el, styleNode);
    }
  };

  const roots = getRootViews(graph);
  if (!roots.length) {
    mount.innerHTML = `<div style="text-align:center;color:#64748b;padding:30px 10px;font-size:13px;">Add View Layer nodes (Container, Text, Input, List, Table, Button) on the canvas to build your live UI.</div>`;
    updatePreviewBindings(state, callbacks);
    return;
  }

  function buildSubProgramWidget(sub: SubProgramNode): HTMLElement {
    const box = document.createElement('section');
    box.className = 'gen-subprogram';
    box.dataset.previewSubId = sub.id;

    if (!state.subRuntimeStates.has(sub.id)) {
      state.subRuntimeStates.set(sub.id, computeInitialStateMap(sub.subGraph));
    }

    const head = document.createElement('div');
    head.className = 'gen-subprogram-head';
    head.innerHTML = `<span>Sub-Program: <strong>${escapeHtml(sub.name)}</strong></span>`;
    if (callbacks) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'gen-sub-edit-btn';
      editBtn.textContent = 'Edit ↗';
      editBtn.addEventListener('click', () => callbacks.enterSubProgram(sub.id));
      head.appendChild(editBtn);
    }
    box.appendChild(head);

    const body = document.createElement('div');
    body.className = 'gen-subprogram-body';

    const renderSubBody = () => {
      const subState = state.subRuntimeStates.get(sub.id) || computeInitialStateMap(sub.subGraph);
      renderLiveModuleUi({
        mountEl: body,
        graph: sub.subGraph,
        rtState: subState,
        locale: state.previewLocale,
        onStateMutated: (nextSub, actionName) => {
          commitRuntimeTransition(
            state,
            `dispatch ${sub.name}.${actionName}`,
            () => {
              state.subRuntimeStates.set(sub.id, nextSub);
            },
            callbacks,
            sub.id
          );
          renderSubBody();
        },
        onNavigateModule: (targetId) => {
          callbacks?.setCenterStageMode('prototype', { moduleId: targetId });
        }
      });
    };

    renderSubBody();
    box.appendChild(body);
    return box;
  }

  function buildDom(node: ViewNode | SubProgramNode): HTMLElement {
    if (node.kind === 'subprogram') {
      return buildSubProgramWidget(node);
    }

    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header', 'footer', 'article'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = `gen-container layout-${node.layout || 'col'} variant-${node.styleVariant || 'card'}`;
      if (node.mobileLayout) el.dataset.mobileLayout = node.mobileLayout;
      el.dataset.previewNodeId = node.id;
      applyWiredStyle(el, node.id);
      if (tag === 'form') el.addEventListener('submit', (e) => e.preventDefault());
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildDom(ch)));
      return el;
    }

    if (node.kind === 'card') {
      const el = document.createElement('section');
      el.className = `gen-card layout-col`;
      el.dataset.previewNodeId = node.id;
      applyWiredStyle(el, node.id);
      if (node.title || node.subtitle) {
        const hdr = document.createElement('header');
        hdr.className = 'gen-card-header';
        hdr.innerHTML = `
          <h3 class="gen-card-title">${escapeHtml(node.title || node.name)}</h3>
          ${node.subtitle ? `<p class="gen-card-sub">${escapeHtml(node.subtitle)}</p>` : ''}
        `;
        el.appendChild(hdr);
      }
      const body = document.createElement('div');
      body.className = `gen-card-body layout-col`;
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildDom(ch)));
      el.appendChild(body);
      if (node.footerText) {
        const ft = document.createElement('footer');
        ft.className = 'gen-card-footer';
        ft.textContent = node.footerText;
        el.appendChild(ft);
      }
      return el;
    }

    if (node.kind === 'modal') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-modal-box';
      wrap.dataset.previewNodeId = node.id;
      applyWiredStyle(wrap, node.id);
      const hdr = document.createElement('div');
      hdr.className = 'gen-modal-head';
      hdr.innerHTML = `<strong>${escapeHtml(resolveViewResource(node.id, node.resourceKey, node.title || node.name))}</strong>`;
      wrap.appendChild(hdr);
      const body = document.createElement('div');
      body.className = 'gen-modal-body';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildDom(ch)));
      wrap.appendChild(body);
      return wrap;
    }

    if (node.kind === 'scroll') {
      const el = document.createElement('div');
      const dirCls = `dir-${node.direction || 'vertical'}`;
      const layCls = `layout-${node.layout || 'col'}`;
      const barCls = `bar-${node.showScrollbar || 'thin'}`;
      const shadowCls = node.showShadows !== false ? 'has-shadows' : '';
      const borderCls = node.bordered !== false ? 'bordered' : '';
      el.className = `gen-scroll ${dirCls} ${layCls} ${barCls} ${shadowCls} ${borderCls}`.trim();
      el.dataset.previewNodeId = node.id;
      el.tabIndex = 0;
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', node.name || 'Scrollable area');
      el.style.maxHeight = `${Math.max(80, Math.round(node.maxHeightPx ?? 280))}px`;
      if (node.maxWidthPx && node.maxWidthPx > 0) {
        el.style.maxWidth = `${Math.round(node.maxWidthPx)}px`;
      }
      el.style.padding = `${Math.max(0, Math.round(node.paddingPx ?? 8))}px`;
      applyWiredStyle(el, node.id);
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildDom(ch)));
      return el;
    }

    if (node.kind === 'accordion') {
      // Built per modern-web-guidance `accordion` guide: native <details> + <summary> with CSS chevron & details-content transition
      const det = document.createElement('details');
      det.className = 'gen-accordion';
      if (node.defaultOpen) det.open = true;
      const sum = document.createElement('summary');
      sum.textContent = node.summary || node.name;
      det.appendChild(sum);
      const content = document.createElement('div');
      content.className = 'gen-accordion-body';
      getViewChildren(graph, node.id).forEach((ch) => content.appendChild(buildDom(ch)));
      det.appendChild(content);
      return det;
    }

    if (node.kind === 'stat') {
      const box = document.createElement('div');
      box.className = `gen-stat trend-${node.trend || 'neutral'}`;
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      box.innerHTML = `
        <span class="gen-stat-label">${escapeHtml(node.label || node.name)}</span>
        <strong class="gen-stat-val">${escapeHtml(node.staticValue || '0')}${escapeHtml(node.unit || '')}</strong>
      `;
      return box;
    }

    if (node.kind === 'image') {
      const img = document.createElement('img');
      img.className = `gen-image${node.rounded ? ' rounded' : ''}`;
      img.src = resolveViewResource(node.id, node.resourceKey, node.src || '');
      img.alt = node.alt || '';
      img.dataset.previewNodeId = node.id;
      return img;
    }

    if (node.kind === 'slider') {
      // Built per modern-web-guidance `slider` guide: native labeled <input type="range">, aria-valuetext & CSS custom properties
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const lo = Math.max(0, Math.floor(node.min));
      const hi = Math.max(lo + 1, Math.floor(node.max));
      const step = Math.max(1, Math.floor(node.step || 1));

      const wrap = document.createElement('div');
      wrap.className = 'gen-slider-field';
      const sliderId = `preview_slider_${node.id}`;
      const head = document.createElement('div');
      head.className = 'gen-slider-head';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.htmlFor = sliderId;
      lbl.textContent = node.label || node.name;
      const out = document.createElement('output');
      out.className = 'gen-slider-val';
      out.htmlFor = sliderId;
      head.appendChild(lbl);
      head.appendChild(out);

      const inp = document.createElement('input');
      inp.type = 'range';
      inp.id = sliderId;
      inp.className = 'gen-slider-input';
      inp.min = String(lo);
      inp.max = String(hi);
      inp.step = String(step);
      inp.dataset.previewNodeId = node.id;
      inp.style.setProperty('--attr-min', String(lo));
      inp.style.setProperty('--attr-max', String(hi));

      inp.addEventListener('input', () => {
        const clamped = Math.min(hi, Math.max(lo, Math.round(Number(inp.value) || 0)));
        inp.style.setProperty('--control-value', String(clamped));
        inp.setAttribute('aria-valuetext', `${clamped}${node.unit || ''}`);
        out.textContent = `${clamped}${node.unit || ''}`;
        if (bindState) {
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${clamped})`,
            () => {
              state.runtimeState[bindState.name] = clamped;
            },
            callbacks,
            node.id
          );
        }
      });

      wrap.appendChild(head);
      wrap.appendChild(inp);
      return wrap;
    }

    if (node.kind === 'conditional') {
      const el = document.createElement('div');
      el.className = 'gen-conditional';
      el.dataset.previewNodeId = node.id;
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildDom(ch)));
      return el;
    }

    if (node.kind === 'tabs') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-tabs';
      wrap.dataset.previewNodeId = node.id;
      const bar = document.createElement('div');
      bar.className = 'gen-tabs-bar';
      const activeIdx = state.tabsActiveIndex.get(node.id) ?? 0;
      (node.tabs || ['Tab 1']).forEach((lbl, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `gen-tab-pill${idx === activeIdx ? ' active' : ''}`;
        b.textContent = lbl;
        b.addEventListener('click', () => {
          state.tabsActiveIndex.set(node.id, idx);
          renderPreviewStructure(state, callbacks);
        });
        bar.appendChild(b);
      });
      wrap.appendChild(bar);
      const children = getViewChildren(graph, node.id);
      if (children.length) {
        const chosen = children[Math.min(activeIdx, children.length - 1)];
        wrap.appendChild(buildDom(chosen));
      }
      return wrap;
    }

    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span', 'code'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = node.tag === 'badge' ? 'gen-badge' : `gen-${node.tag || 'p'}`;
      el.dataset.previewNodeId = node.id;
      return el;
    }

    if (node.kind === 'input') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;

      if (node.inputType === 'checkbox') {
        const label = document.createElement('label');
        label.className = 'gen-field-check';
        const inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.className = 'gen-checkbox';
        inp.dataset.previewNodeId = node.id;
        inp.addEventListener('change', () => {
          if (bindState) {
            commitRuntimeTransition(
              state,
              `dispatch Action.set${toPascalCase(bindState.name)}(${inp.checked})`,
              () => {
                state.runtimeState[bindState.name] = inp.checked;
              },
              callbacks,
              node.id
            );
          }
        });
        const span = document.createElement('span');
        span.textContent = node.label || node.name;
        label.appendChild(inp);
        label.appendChild(span);
        return label;
      }

      const wrap = document.createElement('div');
      wrap.className = 'gen-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const inp = document.createElement('input');
      inp.type = node.inputType || 'text';
      inp.className = 'gen-input';
      inp.id = `preview_input_${node.id}`;
      lbl.htmlFor = inp.id;
      inp.placeholder = node.placeholder || '';
      inp.dataset.previewNodeId = node.id;
      inp.addEventListener('input', () => {
        if (bindState) {
          const coerced = coerceInitValue(inp.value, bindState.leanType);
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(coerced)})`,
            () => {
              state.runtimeState[bindState.name] = coerced;
            },
            callbacks,
            node.id
          );
        }
      });
      wrap.appendChild(lbl);
      wrap.appendChild(inp);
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
      ta.dataset.previewNodeId = node.id;
      ta.addEventListener('input', () => {
        if (bindState) {
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(ta.value.slice(0, 24))})`,
            () => {
              state.runtimeState[bindState.name] = ta.value;
            },
            callbacks,
            node.id
          );
        }
      });
      wrap.appendChild(lbl);
      wrap.appendChild(ta);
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
      sel.dataset.previewNodeId = node.id;
      (node.options || []).forEach((opt) => {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => {
        if (bindState) {
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(sel.value)})`,
            () => {
              state.runtimeState[bindState.name] = sel.value;
            },
            callbacks,
            node.id
          );
          // Re-fetch any online DataSource whose `param` input is wired to this state (e.g. HN Feed selector!)
          getNodesByKind(graph.nodes, 'datasource').forEach((ds) => {
            const pEdge = getIncomingEdge(graph.edges, ds.id, 'param');
            if (pEdge && pEdge.fromNode === bindState.id) {
              void runLiveDataSourceFetch(state, ds, callbacks);
            }
          });
        }
      });
      wrap.appendChild(lbl);
      wrap.appendChild(sel);
      return wrap;
    }

    if (node.kind === 'toggle') {
      const edge = getIncomingEdge(graph.edges, node.id, 'checked');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const label = document.createElement('label');
      label.className = 'gen-toggle-row';
      const inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.className = 'gen-toggle-input';
      inp.dataset.previewNodeId = node.id;
      inp.addEventListener('change', () => {
        if (bindState) {
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${inp.checked})`,
            () => {
              state.runtimeState[bindState.name] = inp.checked;
            },
            callbacks,
            node.id
          );
        }
      });
      const track = document.createElement('span');
      track.className = 'gen-toggle-track';
      const text = document.createElement('span');
      text.textContent = node.label || node.name;
      label.appendChild(inp);
      label.appendChild(track);
      label.appendChild(text);
      return label;
    }

    if (node.kind === 'progress') {
      const wrap = document.createElement('div');
      wrap.className = `gen-progress variant-${node.variant || 'emerald'}`;
      wrap.dataset.previewNodeId = node.id;
      wrap.innerHTML = `
        <div class="gen-progress-head"><span>${escapeHtml(node.label || node.name)}</span><span class="gen-progress-pct">0%</span></div>
        <div class="gen-progress-track"><div class="gen-progress-fill" style="width:0%"></div></div>
      `;
      return wrap;
    }

    if (node.kind === 'alert') {
      const el = document.createElement('div');
      el.className = `gen-alert variant-${node.variant || 'info'}`;
      el.dataset.previewNodeId = node.id;
      el.innerHTML = `<strong>${escapeHtml(node.title || node.name)}</strong><p class="gen-alert-body">${escapeHtml(node.staticText || '')}</p>`;
      return el;
    }

    if (node.kind === 'list') {
      const el = document.createElement(node.ordered ? 'ol' : 'ul');
      el.className = 'gen-list';
      el.dataset.previewNodeId = node.id;
      return el;
    }

    if (node.kind === 'table') {
      const wrap = document.createElement('div');
      wrap.className = 'gen-table-wrap';
      wrap.dataset.previewNodeId = node.id;
      return wrap;
    }

    if (node.kind === 'navbar') {
      const nav = document.createElement('nav');
      nav.className = 'gen-navbar';
      applyWiredStyle(nav, node.id);
      const brand = resolveViewResource(node.id, node.resourceKey, node.brand || node.name);
      const links = (node.links || []).map((l) => `<a href="#" class="gen-nav-link">${escapeHtml(l)}</a>`).join('');
      nav.innerHTML = `<strong class="gen-nav-brand">${escapeHtml(brand)}</strong><div class="gen-nav-links">${links}</div>`;
      nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
      return nav;
    }

    if (node.kind === 'badge') {
      const span = document.createElement('span');
      span.className = `gen-pill variant-${node.variant || 'info'}`;
      span.dataset.previewNodeId = node.id;
      applyWiredStyle(span, node.id);
      span.textContent = resolveViewResource(node.id, node.resourceKey, node.label || node.name);
      return span;
    }

    if (node.kind === 'avatar') {
      const sz = Math.max(16, Math.floor(node.sizePx || 36));
      const src = resolveViewResource(node.id, node.resourceKey, node.src || '');
      if (src) {
        const img = document.createElement('img');
        img.className = 'gen-avatar';
        img.src = src;
        img.alt = node.alt || '';
        img.width = sz;
        img.height = sz;
        return img;
      }
      const sp = document.createElement('span');
      sp.className = 'gen-avatar';
      sp.setAttribute('role', 'img');
      sp.setAttribute('aria-label', node.alt || node.name);
      sp.style.width = `${sz}px`;
      sp.style.height = `${sz}px`;
      sp.textContent = node.initials || 'LU';
      return sp;
    }

    if (node.kind === 'divider') {
      if (node.label) {
        const d = document.createElement('div');
        d.className = 'gen-divider-lbl';
        d.dataset.previewNodeId = node.id;
        d.innerHTML = `<span>${escapeHtml(node.label)}</span>`;
        return d;
      }
      const hr = document.createElement('hr');
      hr.className = 'gen-divider';
      hr.dataset.previewNodeId = node.id;
      return hr;
    }

    if (node.kind === 'grid') {
      const el = document.createElement('div');
      el.className = 'gen-grid';
      el.dataset.previewNodeId = node.id;
      const minW = Math.max(0, Math.round(node.minColWidthPx || 0));
      const cols = Math.max(1, Math.min(12, Math.round(node.columns || 2)));
      if (node.mdColumns) {
        el.dataset.mdCols = String(node.mdColumns);
        el.style.setProperty('--grid-md-cols', String(node.mdColumns));
      }
      if (node.smColumns) {
        el.dataset.smCols = String(node.smColumns);
        el.style.setProperty('--grid-sm-cols', String(node.smColumns));
      }
      el.style.gridTemplateColumns =
        minW > 0 ? `repeat(auto-fit, minmax(${minW}px, 1fr))` : `repeat(${cols}, minmax(0, 1fr))`;
      el.style.gap = `${Math.max(0, Math.round(node.gapPx ?? 12))}px`;
      applyWiredStyle(el, node.id);
      getViewChildren(graph, node.id).forEach((ch) => el.appendChild(buildDom(ch)));
      return el;
    }

    if (node.kind === 'split_view') {
      const el = document.createElement('div');
      const orient = node.orientation || 'horizontal';
      el.className = `gen-split-view gen-split dir-${orient}`;
      if (node.mobileLayout) el.dataset.mobileLayout = node.mobileLayout;
      el.dataset.previewNodeId = node.id;
      const pct = Math.max(15, Math.min(85, Math.round(node.ratioPercent || 45)));
      if (orient === 'horizontal') {
        el.style.gridTemplateColumns = `${pct}% 1fr`;
      } else {
        el.style.gridTemplateRows = `${pct}% 1fr`;
      }
      applyWiredStyle(el, node.id);
      const children = getViewChildren(graph, node.id);
      const leftPane = document.createElement('div');
      leftPane.className = 'gen-split-pane';
      const rightPane = document.createElement('div');
      rightPane.className = 'gen-split-pane';
      children.forEach((ch, idx) => {
        (idx === 0 ? leftPane : rightPane).appendChild(buildDom(ch));
      });
      el.appendChild(leftPane);
      el.appendChild(rightPane);
      return el;
    }

    if (node.kind === 'drawer') {
      const aside = document.createElement('aside');
      aside.className = `gen-drawer side-${node.side || 'right'}`;
      aside.dataset.previewNodeId = node.id;
      applyWiredStyle(aside, node.id);
      const head = document.createElement('div');
      head.className = 'gen-drawer-head';
      head.innerHTML = `<span>${escapeHtml(node.title || node.name)}</span><span class="gen-chart-type-pill">${escapeHtml(node.side || 'right')}</span>`;
      const body = document.createElement('div');
      body.className = 'gen-drawer-body';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildDom(ch)));
      aside.appendChild(head);
      aside.appendChild(body);
      return aside;
    }

    if (node.kind === 'nav_rail') {
      const setFieldAndRefresh = (field: string, val: string | number | boolean, srcId: string) => {
        commitRuntimeTransition(state, `set ${field}`, () => { state.runtimeState[field] = val; }, callbacks, srcId);
      };
      const dispatchActionAndRefresh = (actionId: string, srcId: string) => {
        const act = getNodeById(graph.nodes, actionId);
        if (act?.kind !== 'action') return;
        commitRuntimeTransition(state, `dispatch Action.${act.name}`, () => {
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
        }, callbacks, srcId);
      };
      const shell = document.createElement('div');
      const variant = node.variant || 'sidebar';
      shell.className = `gen-nav-rail variant-${variant}${node.defaultCollapsed ? ' is-collapsed' : ''}`;
      shell.dataset.previewNodeId = node.id;
      applyWiredStyle(shell, node.id);

      const actEdge = getIncomingEdge(graph.edges, node.id, 'active');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actState = actSrc?.kind === 'state' ? actSrc : null;
      const colEdge = getIncomingEdge(graph.edges, node.id, 'collapsed');
      const colSrc = colEdge ? getNodeById(graph.nodes, colEdge.fromNode) : null;
      const colState = colSrc?.kind === 'state' ? colSrc : null;
      const selOut = getOutgoingEdge(graph.edges, node.id, 'onSelect');
      const selAct = selOut ? getNodeById(graph.nodes, selOut.toNode) : null;

      const nav = document.createElement('nav');
      nav.className = 'gen-nav-rail-bar';
      nav.setAttribute('aria-label', node.brand || node.name);
      if (variant !== 'bottom') {
        nav.style.setProperty('--nav-w', `${Math.max(64, Math.min(340, node.widthPx || 200))}px`);
      }

      const head = document.createElement('div');
      head.className = 'gen-nav-rail-head';
      const brandEl = document.createElement('span');
      brandEl.className = 'gen-nav-rail-brand';
      brandEl.textContent = node.brand || node.name;
      head.appendChild(brandEl);
      if (node.collapsible && variant !== 'bottom') {
        const colBtn = document.createElement('button');
        colBtn.type = 'button';
        colBtn.className = 'gen-nav-collapse-btn';
        colBtn.title = 'Toggle sidebar collapse';
        colBtn.textContent = '◧';
        colBtn.addEventListener('click', () => {
          const nextCollapsed = !shell.classList.contains('is-collapsed');
          shell.classList.toggle('is-collapsed', nextCollapsed);
          if (colState) {
            setFieldAndRefresh(colState.name, nextCollapsed, colState.id);
          }
        });
        head.appendChild(colBtn);
      }
      nav.appendChild(head);

      const list = document.createElement('div');
      list.className = 'gen-nav-rail-items';
      (node.items || []).forEach((it, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gen-nav-item${idx === 0 ? ' active' : ''}`;
        btn.dataset.navItemId = it.id;
        btn.dataset.navItemIdx = String(idx);
        btn.innerHTML = `<span class="gen-nav-icon" aria-hidden="true">${escapeHtml(it.icon || '◈')}</span><span class="gen-nav-lbl">${escapeHtml(it.label)}</span>${it.badge ? `<span class="gen-nav-badge">${escapeHtml(it.badge)}</span>` : ''}`;
        btn.addEventListener('click', () => {
          list.querySelectorAll('.gen-nav-item').forEach((b) => b.classList.toggle('active', b === btn));
          if (actState) {
            const val = actState.leanType === 'Nat' || actState.leanType === 'Int' ? idx : it.id;
            setFieldAndRefresh(actState.name, val, actState.id);
          }
          if (selAct?.kind === 'action') {
            dispatchActionAndRefresh(selAct.id, node.id);
          }
        });
        list.appendChild(btn);
      });
      nav.appendChild(list);

      const main = document.createElement('div');
      main.className = 'gen-nav-rail-main';
      getViewChildren(graph, node.id).forEach((ch) => main.appendChild(buildDom(ch)));

      shell.appendChild(nav);
      shell.appendChild(main);
      return shell;
    }

    if (node.kind === 'command_bar') {
      const setFieldAndRefresh = (field: string, val: string | number | boolean, srcId: string) => {
        commitRuntimeTransition(state, `set ${field}`, () => { state.runtimeState[field] = val; }, callbacks, srcId);
      };
      const dispatchActionAndRefresh = (actionId: string, srcId: string) => {
        const act = getNodeById(graph.nodes, actionId);
        if (act?.kind !== 'action') return;
        commitRuntimeTransition(state, `dispatch Action.${act.name}`, () => {
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
        }, callbacks, srcId);
      };
      const bar = document.createElement('header');
      bar.className = `gen-cmd-bar${node.sticky ? ' is-sticky' : ''}`;
      bar.dataset.previewNodeId = node.id;
      applyWiredStyle(bar, node.id);

      const qEdge = getIncomingEdge(graph.edges, node.id, 'query');
      const qSrc = qEdge ? getNodeById(graph.nodes, qEdge.fromNode) : null;
      const qState = qSrc?.kind === 'state' ? qSrc : null;
      const cmdOut = getOutgoingEdge(graph.edges, node.id, 'onCommand');
      const cmdAct = cmdOut ? getNodeById(graph.nodes, cmdOut.toNode) : null;

      const left = document.createElement('div');
      left.className = 'gen-cmd-left';
      left.innerHTML = `<strong class="gen-cmd-title">${escapeHtml(node.title || node.name)}</strong>${node.subtitle ? `<span class="gen-cmd-sub">${escapeHtml(node.subtitle)}</span>` : ''}`;
      bar.appendChild(left);

      const right = document.createElement('div');
      right.className = 'gen-cmd-right';
      if (node.showSearch) {
        const search = document.createElement('input');
        search.type = 'search';
        search.className = 'gen-cmd-search';
        search.placeholder = node.searchPlaceholder || 'Search…';
        search.dataset.cmdSearch = node.id;
        if (qState) {
          search.value = String(state.runtimeState[qState.name] ?? '');
          search.addEventListener('input', () => {
            setFieldAndRefresh(qState.name, search.value, qState.id);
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
            dispatchActionAndRefresh(cmdAct.id, node.id);
          }
        });
        right.appendChild(btn);
      });
      getViewChildren(graph, node.id).forEach((ch) => right.appendChild(buildDom(ch)));
      bar.appendChild(right);
      return bar;
    }

    if (node.kind === 'dock_layout') {
      const wrap = document.createElement('section');
      wrap.className = 'gen-dock-layout';
      wrap.dataset.previewNodeId = node.id;
      wrap.style.minHeight = `${Math.max(200, node.minHeightPx || 340)}px`;
      applyWiredStyle(wrap, node.id);

      const children = getViewChildren(graph, node.id);
      const panes = children.filter((c): c is Extract<ViewNode, { kind: 'dock_pane' }> => c.kind === 'dock_pane');
      const leftPanes = panes.filter((p) => p.zone === 'left');
      const rightPanes = panes.filter((p) => p.zone === 'right');
      const bottomPanes = panes.filter((p) => p.zone === 'bottom');
      const centerPanes = panes.filter((p) => p.zone === 'center' || p.zone === 'floating');
      const loose = children.filter((c) => c.kind !== 'dock_pane');

      const zoneState = {
        left: node.showLeft && leftPanes.length > 0,
        right: node.showRight && rightPanes.length > 0,
        bottom: node.showBottom && bottomPanes.length > 0
      };

      const topBar = document.createElement('div');
      topBar.className = 'gen-dock-chrome';
      topBar.innerHTML = `<span class="gen-dock-chrome-title">⊞ ${escapeHtml(node.title || node.name)}</span>`;
      const toggles = document.createElement('div');
      toggles.className = 'gen-dock-toggles';

      const midRow = document.createElement('div');
      midRow.className = 'gen-dock-mid';

      const buildZone = (zoneKey: 'left' | 'center' | 'right' | 'bottom', items: Array<ViewNode | SubProgramNode>) => {
        const z = document.createElement('div');
        z.className = `gen-dock-zone zone-${zoneKey}`;
        if (items.length > 1) {
          const tabStrip = document.createElement('div');
          tabStrip.className = 'gen-dock-zone-tabs';
          const bodies: HTMLElement[] = [];
          items.forEach((item, idx) => {
            const tabBtn = document.createElement('button');
            tabBtn.type = 'button';
            tabBtn.className = `gen-dock-ztab${idx === 0 ? ' active' : ''}`;
            const lbl = item.kind === 'dock_pane' ? `${item.icon ? `${item.icon} ` : ''}${item.title}` : item.name;
            tabBtn.textContent = lbl;
            const body = buildDom(item);
            if (idx > 0) body.hidden = true;
            bodies.push(body);
            tabBtn.addEventListener('click', () => {
              tabStrip.querySelectorAll('.gen-dock-ztab').forEach((b, i) => b.classList.toggle('active', i === idx));
              bodies.forEach((b, i) => {
                b.hidden = i !== idx;
              });
            });
            tabStrip.appendChild(tabBtn);
          });
          z.appendChild(tabStrip);
          bodies.forEach((b) => z.appendChild(b));
        } else {
          items.forEach((item) => z.appendChild(buildDom(item)));
        }
        return z;
      };

      const leftEl = leftPanes.length ? buildZone('left', leftPanes) : null;
      const centerEl = buildZone('center', [...centerPanes, ...loose]);
      const rightEl = rightPanes.length ? buildZone('right', rightPanes) : null;
      const bottomEl = bottomPanes.length ? buildZone('bottom', bottomPanes) : null;

      const syncGrid = () => {
        const cols: string[] = [];
        if (leftEl) {
          leftEl.hidden = !zoneState.left;
          if (zoneState.left) cols.push(`minmax(110px, ${Math.min(240, Math.max(110, node.leftSizePx || 170))}px)`);
        }
        cols.push('minmax(0, 1fr)');
        if (rightEl) {
          rightEl.hidden = !zoneState.right;
          if (zoneState.right) cols.push(`minmax(110px, ${Math.min(240, Math.max(110, node.rightSizePx || 180))}px)`);
        }
        midRow.style.gridTemplateColumns = cols.join(' ');
        if (bottomEl) {
          bottomEl.hidden = !zoneState.bottom;
          bottomEl.style.minHeight = `${Math.max(60, Math.min(200, node.bottomSizePx || 100))}px`;
        }
      };

      const makeToggle = (key: 'left' | 'right' | 'bottom', label: string, enabled: boolean) => {
        if (!enabled) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `gen-dock-toggle-btn${zoneState[key] ? ' active' : ''}`;
        b.textContent = label;
        b.addEventListener('click', () => {
          zoneState[key] = !zoneState[key];
          b.classList.toggle('active', zoneState[key]);
          syncGrid();
        });
        toggles.appendChild(b);
      };
      makeToggle('left', '◧ Left', leftPanes.length > 0);
      makeToggle('bottom', '⬓ Bottom', bottomPanes.length > 0);
      makeToggle('right', '◨ Right', rightPanes.length > 0);

      topBar.appendChild(toggles);
      wrap.appendChild(topBar);
      if (leftEl) midRow.appendChild(leftEl);
      midRow.appendChild(centerEl);
      if (rightEl) midRow.appendChild(rightEl);
      wrap.appendChild(midRow);
      if (bottomEl) wrap.appendChild(bottomEl);
      syncGrid();
      return wrap;
    }

    if (node.kind === 'dock_pane') {
      const setFieldAndRefresh = (field: string, val: string | number | boolean, srcId: string) => {
        commitRuntimeTransition(state, `set ${field}`, () => { state.runtimeState[field] = val; }, callbacks, srcId);
      };
      const dispatchActionAndRefresh = (actionId: string, srcId: string) => {
        const act = getNodeById(graph.nodes, actionId);
        if (act?.kind !== 'action') return;
        commitRuntimeTransition(state, `dispatch Action.${act.name}`, () => {
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
        }, callbacks, srcId);
      };
      const pane = document.createElement('section');
      pane.className = `gen-dock-pane zone-${node.zone || 'center'}`;
      pane.dataset.previewNodeId = node.id;
      applyWiredStyle(pane, node.id);

      const closeOut = getOutgoingEdge(graph.edges, node.id, 'onClose');
      const closeAct = closeOut ? getNodeById(graph.nodes, closeOut.toNode) : null;
      const openEdge = getIncomingEdge(graph.edges, node.id, 'open');
      const openSrc = openEdge ? getNodeById(graph.nodes, openEdge.fromNode) : null;
      const openState = openSrc?.kind === 'state' ? openSrc : null;

      const head = document.createElement('header');
      head.className = 'gen-dock-pane-head';
      head.innerHTML = `<span class="gen-dock-pane-title">${node.icon ? `<span>${escapeHtml(node.icon)}</span>` : ''}<span>${escapeHtml(node.title || node.name)}</span>${node.badge ? `<span class="gen-dock-pane-badge">${escapeHtml(node.badge)}</span>` : ''}</span>`;
      const acts = document.createElement('div');
      acts.className = 'gen-dock-pane-acts';

      const body = document.createElement('div');
      body.className = 'gen-dock-pane-body layout-col';
      getViewChildren(graph, node.id).forEach((ch) => body.appendChild(buildDom(ch)));

      if (node.collapsible) {
        const colBtn = document.createElement('button');
        colBtn.type = 'button';
        colBtn.className = 'gen-dock-pane-btn';
        colBtn.title = 'Collapse pane';
        colBtn.textContent = '▾';
        colBtn.addEventListener('click', () => {
          body.hidden = !body.hidden;
          colBtn.textContent = body.hidden ? '▸' : '▾';
        });
        acts.appendChild(colBtn);
      }
      if (node.floatable) {
        const fltBtn = document.createElement('button');
        fltBtn.type = 'button';
        fltBtn.className = 'gen-dock-pane-btn';
        fltBtn.title = 'Toggle floating highlight';
        fltBtn.textContent = '❐';
        fltBtn.addEventListener('click', () => {
          pane.classList.toggle('is-floating');
        });
        acts.appendChild(fltBtn);
      }
      if (node.closable) {
        const clsBtn = document.createElement('button');
        clsBtn.type = 'button';
        clsBtn.className = 'gen-dock-pane-btn';
        clsBtn.title = 'Close pane';
        clsBtn.textContent = '×';
        clsBtn.addEventListener('click', () => {
          if (openState) {
            setFieldAndRefresh(openState.name, false, openState.id);
          } else if (closeAct?.kind === 'action') {
            dispatchActionAndRefresh(closeAct.id, node.id);
          } else {
            pane.hidden = true;
          }
        });
        acts.appendChild(clsBtn);
      }
      head.appendChild(acts);
      pane.appendChild(head);
      pane.appendChild(body);
      return pane;
    }

    if (node.kind === 'tab_view') {
      const setFieldAndRefresh = (field: string, val: string | number | boolean, srcId: string) => {
        commitRuntimeTransition(state, `set ${field}`, () => { state.runtimeState[field] = val; }, callbacks, srcId);
      };
      const dispatchActionAndRefresh = (actionId: string, srcId: string) => {
        const act = getNodeById(graph.nodes, actionId);
        if (act?.kind !== 'action') return;
        commitRuntimeTransition(state, `dispatch Action.${act.name}`, () => {
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
        }, callbacks, srcId);
      };
      const wrap = document.createElement('section');
      const variant = node.variant || 'underline';
      const pos = variant === 'vertical' ? 'left' : node.tabPosition || 'top';
      wrap.className = `gen-tab-view variant-${variant} pos-${pos}`;
      wrap.dataset.previewNodeId = node.id;
      applyWiredStyle(wrap, node.id);

      const actEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
      const actSrc = actEdge ? getNodeById(graph.nodes, actEdge.fromNode) : null;
      const actState = actSrc?.kind === 'state' ? actSrc : null;
      const changeOut = getOutgoingEdge(graph.edges, node.id, 'onTabChange');
      const changeAct = changeOut ? getNodeById(graph.nodes, changeOut.toNode) : null;
      const addOut = getOutgoingEdge(graph.edges, node.id, 'onTabAdd');
      const addAct = addOut ? getNodeById(graph.nodes, addOut.toNode) : null;

      const children = getViewChildren(graph, node.id);
      const tabDefs = children.some((c) => c.kind === 'tab_page')
        ? children.map((ch, idx) =>
            ch.kind === 'tab_page'
              ? {
                  id: ch.id,
                  label: ch.title || ch.name,
                  icon: ch.icon,
                  badge: ch.badge,
                  closable: ch.closable || node.closable,
                  disabled: ch.disabled
                }
              : { id: ch.id, label: node.tabs?.[idx]?.label || ch.name, icon: node.tabs?.[idx]?.icon, badge: node.tabs?.[idx]?.badge, closable: node.closable, disabled: false }
          )
        : (node.tabs || []).map((t) => ({ ...t, closable: t.closable ?? node.closable, disabled: false }));

      const bar = document.createElement('div');
      bar.className = 'gen-tab-view-bar';
      bar.setAttribute('role', 'tablist');

      const bodyWrap = document.createElement('div');
      bodyWrap.className = 'gen-tab-view-body';

      const panels = children.map((ch, idx) => {
        const panel = document.createElement('div');
        panel.className = 'gen-tab-panel';
        panel.setAttribute('role', 'tabpanel');
        panel.dataset.tabPanelIdx = String(idx);
        panel.appendChild(buildDom(ch));
        if (idx > 0) panel.hidden = true;
        bodyWrap.appendChild(panel);
        return panel;
      });

      const activate = (idx: number, emitState = true) => {
        bar.querySelectorAll<HTMLButtonElement>('.gen-tv-tab').forEach((b) => {
          const bIdx = Number(b.dataset.tabIdx);
          b.classList.toggle('active', bIdx === idx);
          b.setAttribute('aria-selected', String(bIdx === idx));
        });
        panels.forEach((p, i) => {
          p.hidden = i !== idx;
        });
        if (emitState && actState) {
          const val = actState.leanType === 'String' ? tabDefs[idx]?.id || String(idx) : idx;
          setFieldAndRefresh(actState.name, val, actState.id);
        }
        if (emitState && changeAct?.kind === 'action') {
          dispatchActionAndRefresh(changeAct.id, node.id);
        }
      };

      tabDefs.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gen-tv-tab${idx === 0 ? ' active' : ''}`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
        btn.dataset.tabIdx = String(idx);
        btn.dataset.tabId = t.id;
        if (t.disabled) btn.disabled = true;
        btn.innerHTML = `${t.icon ? `<span class="gen-tv-icon">${escapeHtml(t.icon)}</span>` : ''}<span>${escapeHtml(t.label)}</span>${t.badge ? `<span class="gen-tv-badge">${escapeHtml(t.badge)}</span>` : ''}`;
        if (t.closable) {
          const x = document.createElement('span');
          x.className = 'gen-tv-close';
          x.title = 'Close tab';
          x.textContent = '×';
          x.addEventListener('click', (ev) => {
            ev.stopPropagation();
            btn.hidden = true;
            if (panels[idx]) panels[idx].hidden = true;
            const nextBtn = Array.from(bar.querySelectorAll<HTMLButtonElement>('.gen-tv-tab')).find((b) => !b.hidden);
            if (nextBtn) activate(Number(nextBtn.dataset.tabIdx) || 0, true);
          });
          btn.appendChild(x);
        }
        btn.addEventListener('click', () => activate(idx, true));
        bar.appendChild(btn);
      });

      if (node.addable) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'gen-tv-add-btn';
        addBtn.title = 'Add tab / trigger action';
        addBtn.textContent = '+';
        addBtn.addEventListener('click', () => {
          const hiddenTab = Array.from(bar.querySelectorAll<HTMLButtonElement>('.gen-tv-tab')).find((b) => b.hidden);
          if (hiddenTab) {
            hiddenTab.hidden = false;
            activate(Number(hiddenTab.dataset.tabIdx) || 0, true);
          } else if (addAct?.kind === 'action') {
            dispatchActionAndRefresh(addAct.id, node.id);
          }
        });
        bar.appendChild(addBtn);
      }

      wrap.appendChild(bar);
      wrap.appendChild(bodyWrap);
      return wrap;
    }

    if (node.kind === 'tab_page') {
      const page = document.createElement('div');
      page.className = `gen-tab-page layout-${node.layout || 'col'}`;
      page.dataset.previewNodeId = node.id;
      applyWiredStyle(page, node.id);
      getViewChildren(graph, node.id).forEach((ch) => page.appendChild(buildDom(ch)));
      return page;
    }

    if (node.kind === 'chart') {
      const box = document.createElement('div');
      box.className = 'gen-chart';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      box.innerHTML = `
        <div class="gen-chart-head">
          <span>${escapeHtml(node.title || node.name)}</span>
          <span class="gen-chart-type-pill">${escapeHtml(node.chartType || 'bar')}</span>
        </div>
        <div class="gen-chart-canvas"></div>
        <div class="gen-chart-legend"></div>
      `;
      return box;
    }

    if (node.kind === 'stepper') {
      const ol = document.createElement('ol');
      ol.className = `gen-stepper orient-${node.orientation || 'horizontal'}`;
      ol.dataset.previewNodeId = node.id;
      applyWiredStyle(ol, node.id);
      (node.steps || ['Step 1']).forEach((lbl, idx) => {
        const li = document.createElement('li');
        li.className = 'gen-step-item';
        li.dataset.stepIndex = String(idx);
        li.innerHTML = `<span class="gen-step-num">${idx + 1}</span><span>${escapeHtml(lbl)}</span>`;
        ol.appendChild(li);
      });
      return ol;
    }

    if (node.kind === 'breadcrumb') {
      const nav = document.createElement('nav');
      nav.className = 'gen-breadcrumb';
      nav.setAttribute('aria-label', 'Breadcrumb');
      nav.dataset.previewNodeId = node.id;
      applyWiredStyle(nav, node.id);
      const items = node.items || [];
      const sep = node.separator || '/';
      nav.innerHTML = items
        .map((item, idx) => {
          const last = idx === items.length - 1;
          const part = last
            ? `<span class="gen-crumb-current" aria-current="page">${escapeHtml(item)}</span>`
            : `<span>${escapeHtml(item)}</span>`;
          return idx > 0 ? `<span class="gen-crumb-sep" aria-hidden="true">${escapeHtml(sep)}</span>${part}` : part;
        })
        .join('');
      return nav;
    }

    if (node.kind === 'chip_group') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const wrap = document.createElement('div');
      wrap.className = 'gen-chip-group';
      wrap.dataset.previewNodeId = node.id;
      applyWiredStyle(wrap, node.id);
      const lbl = document.createElement('span');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const row = document.createElement('div');
      row.className = 'gen-chip-row';
      (node.options || []).forEach((opt) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'gen-chip';
        chip.dataset.chipOption = opt;
        chip.textContent = opt;
        chip.addEventListener('click', () => {
          if (bindState) {
            commitRuntimeTransition(
              state,
              `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(opt)})`,
              () => {
                state.runtimeState[bindState.name] = opt;
              },
              callbacks,
              node.id
            );
          } else {
            row.querySelectorAll('.gen-chip').forEach((b) => b.classList.remove('active'));
            chip.classList.add('active');
          }
        });
        row.appendChild(chip);
      });
      wrap.appendChild(lbl);
      wrap.appendChild(row);
      return wrap;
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
      inp.dataset.previewNodeId = node.id;
      inp.addEventListener('change', () => {
        if (bindState) {
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(inp.value)})`,
            () => {
              state.runtimeState[bindState.name] = inp.value;
            },
            callbacks,
            node.id
          );
        }
      });
      wrap.appendChild(lbl);
      wrap.appendChild(inp);
      return wrap;
    }

    if (node.kind === 'color_picker') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const wrap = document.createElement('div');
      wrap.className = 'gen-color-field';
      wrap.dataset.previewNodeId = node.id;
      applyWiredStyle(wrap, node.id);
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const row = document.createElement('div');
      row.className = 'gen-color-row';
      const inp = document.createElement('input');
      inp.type = 'color';
      inp.className = 'gen-color-input';
      const hexOut = document.createElement('span');
      hexOut.className = 'gen-color-hex';
      const swatches = document.createElement('div');
      swatches.className = 'gen-color-swatches';
      const commitColor = (hex: string) => {
        if (bindState) {
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(hex)})`,
            () => {
              state.runtimeState[bindState.name] = hex;
            },
            callbacks,
            node.id
          );
        }
      };
      inp.addEventListener('input', () => commitColor(inp.value));
      (node.presets || []).forEach((hex) => {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'gen-color-swatch';
        sw.dataset.colorPreset = hex.toLowerCase();
        sw.style.background = hex;
        sw.title = hex;
        sw.setAttribute('aria-label', `Select color ${hex}`);
        sw.addEventListener('click', () => commitColor(hex));
        swatches.appendChild(sw);
      });
      row.appendChild(inp);
      row.appendChild(hexOut);
      row.appendChild(swatches);
      if (node.showContrastBadge) {
        const badge = document.createElement('span');
        badge.className = 'gen-contrast-pill';
        row.appendChild(badge);
      }
      wrap.appendChild(lbl);
      wrap.appendChild(row);
      return wrap;
    }

    if (node.kind === 'rating') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;
      const maxStars = Math.max(1, Math.min(10, Math.round(node.maxStars || 5)));
      const wrap = document.createElement('div');
      wrap.className = 'gen-rating-field';
      wrap.dataset.previewNodeId = node.id;
      const lbl = document.createElement('span');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const row = document.createElement('div');
      row.className = 'gen-rating-stars';
      row.setAttribute('role', 'radiogroup');
      row.setAttribute('aria-label', node.label || node.name);
      for (let i = 1; i <= maxStars; i++) {
        const star = document.createElement('button');
        star.type = 'button';
        star.className = 'gen-star-btn';
        star.dataset.starValue = String(i);
        star.textContent = '★';
        star.disabled = Boolean(node.readonly);
        star.setAttribute('aria-label', `${i} of ${maxStars} stars`);
        star.addEventListener('click', () => {
          if (node.readonly || !bindState) return;
          commitRuntimeTransition(
            state,
            `dispatch Action.set${toPascalCase(bindState.name)}(${i})`,
            () => {
              state.runtimeState[bindState.name] = i;
            },
            callbacks,
            node.id
          );
        });
        row.appendChild(star);
      }
      const readout = document.createElement('span');
      readout.className = 'gen-rating-readout';
      row.appendChild(readout);
      wrap.appendChild(lbl);
      wrap.appendChild(row);
      return wrap;
    }

    if (node.kind === 'code_block') {
      const box = document.createElement('div');
      box.className = 'gen-code-block';
      box.dataset.previewNodeId = node.id;
      const head = document.createElement('div');
      head.className = 'gen-code-head';
      head.innerHTML = `<span>${escapeHtml(node.title || node.name)}</span><span class="gen-code-lang">${escapeHtml(node.language || 'lean')}</span>`;
      const pre = document.createElement('pre');
      pre.className = 'gen-code-pre';
      box.appendChild(head);
      box.appendChild(pre);
      return box;
    }

    if (node.kind === 'canvas_2d') {
      const box = document.createElement('div');
      box.className = 'gen-canvas2d-wrap';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'viewport_3d') {
      const box = document.createElement('div');
      box.className = 'gen-viewport3d-wrap';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'rich_document') {
      const box = document.createElement('div');
      box.className = 'gen-richdoc-wrap';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'audio_editor') {
      const box = document.createElement('div');
      box.className = 'gen-audioed-wrap';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'video_editor') {
      const box = document.createElement('div');
      box.className = 'gen-videoed-wrap';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'ribbon') {
      const box = document.createElement('div');
      box.className = 'gen-ribbon-wrap';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'report_document' || node.kind === 'form_builder' || node.kind === 'office_document' || node.kind === 'physics_world' || node.kind === 'db_workbench' || node.kind === 'hmi_dcs_console' || node.kind === 'hmi_trend_historian' || node.kind === 'ui_shader_surface' || node.kind === 'shader_compute_studio' || node.kind === 'matrix_workbench_view' || node.kind === 'dynsys_scope_view' || node.kind === 'design_artboard_view' || node.kind === 'design_system_board' || node.kind === 'os_integration_workbench' || node.kind === 'hw_mobile_workbench' || node.kind === 'ui_virtual_list' || node.kind === 'ui_framework_workbench') {
      const box = document.createElement('div');
      box.className = `gen-${node.kind}-wrap`;
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      return box;
    }

    if (node.kind === 'ui_atom') {
      const box = document.createElement('div');
      box.className = 'gen-ui-atom';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      getViewChildren(graph, node.id).forEach((ch) => box.appendChild(buildDom(ch)));
      return box;
    }

    if (node.kind === 'tree_view') {
      const box = document.createElement('div');
      box.className = 'gen-tree-view';
      box.dataset.previewNodeId = node.id;
      applyWiredStyle(box, node.id);
      if (node.title) {
        const t = document.createElement('div');
        t.className = 'gen-tree-title';
        t.textContent = node.title;
        box.appendChild(t);
      }
      const items = node.items || [];
      const childrenByParent = new Map<string, typeof items>();
      items.forEach((it) => {
        const pid = it.parentId || '__root__';
        if (!childrenByParent.has(pid)) childrenByParent.set(pid, []);
        childrenByParent.get(pid)!.push(it);
      });
      const renderTreeLevel = (parentId: string, container: HTMLElement) => {
        const list = childrenByParent.get(parentId) || [];
        list.forEach((it) => {
          const kids = childrenByParent.get(it.id) || [];
          const badgeHtml = it.badge ? `<span class="gen-tree-badge">${escapeHtml(it.badge)}</span>` : '';
          if (kids.length > 0) {
            const det = document.createElement('details');
            det.className = 'gen-tree-branch';
            det.open = true;
            const sum = document.createElement('summary');
            sum.innerHTML = `<span>${escapeHtml(it.label)}</span>${badgeHtml}`;
            det.appendChild(sum);
            const chWrap = document.createElement('div');
            chWrap.className = 'gen-tree-children';
            renderTreeLevel(it.id, chWrap);
            det.appendChild(chWrap);
            container.appendChild(det);
          } else {
            const leaf = document.createElement('div');
            leaf.className = 'gen-tree-leaf';
            leaf.innerHTML = `<span>${escapeHtml(it.label)}</span>${badgeHtml}`;
            container.appendChild(leaf);
          }
        });
      };
      renderTreeLevel('__root__', box);
      return box;
    }

    if (node.kind === 'templated_control') {
      return buildTemplatedControlDom(node);
    }

    if (node.kind === 'test_workbench_view') {
      const box = document.createElement('section');
      box.className = 'gen-card';
      box.dataset.previewNodeId = node.id;
      box.style.color = '#0f172a';
      box.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
          <strong style="color:#0f172a">🧪 ${escapeHtml(node.title || node.name)}</strong>
          <button type="button" class="btn btn-sm" data-open-testing-studio="1">Open Testing Studio</button>
        </div>
        <div style="font-size:12px;color:#334155">Visual Diff: ${node.showVisualDiff ? 'ON' : 'OFF'} · Tree Diff: ${node.showTreeDiff ? 'ON' : 'OFF'} · Coverage: ${node.showCoverage ? 'ON' : 'OFF'}</div>
      `;
      box.querySelector<HTMLButtonElement>('[data-open-testing-studio]')?.addEventListener('click', () => {
        callbacks?.setCenterStageMode('testing');
      });
      applyWiredStyle(box, node.id);
      return box;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gen-btn variant-${node.variant || 'primary'}`;
    btn.textContent = resolveViewResource(node.id, node.resourceKey, node.label || node.name);
    btn.dataset.previewNodeId = node.id;
    applyWiredStyle(btn, node.id);
    btn.addEventListener('click', () => {
      dispatchNamedEvent(node.id, 'onClick');
      if (node.navigateToModuleId) {
        callbacks?.setCenterStageMode('prototype', { moduleId: node.navigateToModuleId });
      }
    });
    return btn;
  }

  function isPreviewDarkMode(): boolean {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta?.content === 'dark') return true;
    if (meta?.content === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  }

  function resolveTemplateAndBundle(node: TemplatedControlNode): {
    tpl: ControlTemplateNode | null;
    bundle: ResourceBundleNode | null;
  } {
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
    const bundle =
      ownRes && ownRes.kind === 'resource'
        ? ownRes
        : tplRes && tplRes.kind === 'resource'
          ? tplRes
          : resNodes[0] || null;
    return { tpl, bundle };
  }

  function dispatchNamedEvent(sourceNodeId: string, portId = 'onClick'): void {
    const clkEdge =
      getOutgoingEdge(graph.edges, sourceNodeId, portId) ??
      (portId !== 'onClick' ? getOutgoingEdge(graph.edges, sourceNodeId, 'onClick') : undefined);
    const target = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
    if (target && target.kind === 'action') {
      commitRuntimeTransition(
        state,
        `dispatch Action.${toPascalCase(target.name)}`,
        () => {
          state.runtimeState = applyActionToState(graph, target, state.runtimeState);
          getNodesByKind(graph.nodes, 'datasource').forEach((ds) => {
            if (ds.persistLocally !== false && Array.isArray(state.runtimeState[ds.name])) {
              savePersistedDataSourceRows(ds, state.runtimeState[ds.name] as RuntimeRecord[]);
            }
          });
        },
        callbacks,
        target.id
      );
    } else if (target && target.kind === 'datasource') {
      void runLiveDataSourceFetch(state, target, callbacks);
    } else if (target && target.kind === 'state_machine') {
      const curState = String(state.runtimeState[target.name] ?? target.initialState);
      const firstMatching =
        (target.transitions || []).find((tr) => tr.from === curState && tr.event.toLowerCase() === portId.replace(/^on/i, '').toLowerCase()) ||
        (target.transitions || []).find((tr) => tr.from === curState);
      if (firstMatching) {
        commitRuntimeTransition(
          state,
          `fsm ${target.name}.${firstMatching.event}`,
          () => {
            state.runtimeState = advanceStateMachine(graph, target.id, state.runtimeState, firstMatching.event);
          },
          callbacks,
          target.id
        );
      }
    }
  }

  function buildTemplatedControlDom(node: TemplatedControlNode): HTMLElement {
    const { tpl, bundle } = resolveTemplateAndBundle(node);
    const darkMode = isPreviewDarkMode();
    const locale = state.previewLocale || bundle?.locales[0] || 'en';
    const env = evaluateFullEnv(graph, state.runtimeState);
    const dataEdge = getIncomingEdge(graph.edges, node.id, 'data');
    const dataSrc = dataEdge ? getNodeById(graph.nodes, dataEdge.fromNode) : null;
    const dataValue = dataSrc ? env[dataSrc.name] : undefined;

    const interp = (raw?: string) =>
      interpolateTemplateString(raw, {
        template: tpl,
        propValues: node.propValues,
        resourceBundle: bundle,
        env,
        locale,
        darkMode,
        dataValue
      });

    const rootLayout = resolveControlTemplateRootLayout(tpl, interp);
    const wrap = document.createElement(rootLayout.htmlTag);
    if (wrap instanceof HTMLButtonElement) wrap.type = 'button';
    wrap.className = rootLayout.className;
    wrap.dataset.rootContainer = rootLayout.container;
    wrap.dataset.previewNodeId = node.id;
    wrap.setAttribute('aria-label', node.ariaLabel || node.name);
    Object.assign(wrap.style, rootLayout.inlineStyles);

    const surfaceBg = resolveResourceToken(bundle, 'surfaceBg', { locale, darkMode });
    const surfaceFg = resolveResourceToken(bundle, 'surfaceFg', { locale, darkMode });
    const cardRadius = resolveResourceToken(bundle, 'cardRadius', { locale, darkMode });
    if (surfaceBg) wrap.style.setProperty('--tpl-bg', surfaceBg);
    if (surfaceFg) wrap.style.setProperty('--tpl-fg', surfaceFg);
    if (cardRadius) wrap.style.setProperty('--tpl-radius', cardRadius);

    (tpl?.stateTriggers ?? []).forEach((tr) => {
      if (tr.state === 'hover') {
        if (tr.bg) wrap.style.setProperty('--tpl-hover-bg', interp(tr.bg));
        if (tr.border) wrap.style.setProperty('--tpl-hover-border', interp(tr.border));
      } else if (tr.state === 'disabled' && typeof tr.opacity === 'number') {
        wrap.style.setProperty('--tpl-disabled-opacity', String(tr.opacity));
      }
    });

    applyWiredStyle(wrap, node.id);

    const hasClickAction = Boolean(getOutgoingEdge(graph.edges, node.id, 'onClick'));
    const children = getViewChildren(graph, node.id);
    let projectedSlot = false;
    const tplSceneChildren = tpl?.templateSpecGraph ? getTemplateRootViewChildren(tpl.templateSpecGraph) : [];

    if (!tpl || (!tpl.parts?.length && !tplSceneChildren.length)) {
      const fb = document.createElement('div');
      fb.textContent = `${node.name} (${node.templateName || 'No template wired'})`;
      wrap.appendChild(fb);
    } else {
      tpl.parts.forEach((part) => {
        if (part.visibleProp) {
          const v = interp(`{tpl:${part.visibleProp}}`).trim().toLowerCase();
          if (v === 'false' || v === '0' || v === '') return;
        }
        const applyPartStyle = (el: HTMLElement) => {
          if (part.bg) el.style.background = interp(part.bg);
          if (part.fg) el.style.color = interp(part.fg);
          if (part.border) el.style.border = `1px solid ${interp(part.border)}`;
          if (part.radius) el.style.borderRadius = interp(part.radius);
          if (part.padding) el.style.padding = interp(part.padding);
          if (part.fontSize) el.style.fontSize = interp(part.fontSize);
        };

        if (part.kind === 'content_presenter') {
          projectedSlot = true;
          const slot = document.createElement('div');
          slot.className = 'gen-tpl-slot';
          applyPartStyle(slot);
          children.forEach((ch) => slot.appendChild(buildDom(ch)));
          wrap.appendChild(slot);
          return;
        }
        if (part.kind === 'divider') {
          const hr = document.createElement('hr');
          hr.className = 'gen-divider';
          applyPartStyle(hr);
          wrap.appendChild(hr);
          return;
        }
        if (part.kind === 'badge') {
          const sp = document.createElement('span');
          sp.className = 'gen-tpl-badge';
          sp.dataset.tplPartText = part.text || '';
          sp.textContent = interp(part.text);
          applyPartStyle(sp);
          wrap.appendChild(sp);
          return;
        }
        if (part.kind === 'button') {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'gen-tpl-btn';
          b.dataset.tplPartText = part.text || '';
          b.textContent = interp(part.text || node.name);
          applyPartStyle(b);
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            dispatchNamedEvent(node.id, part.eventName || 'onClick');
            if (node.navigateToModuleId) {
              callbacks?.setCenterStageMode('prototype', { moduleId: node.navigateToModuleId });
            }
          });
          wrap.appendChild(b);
          return;
        }
        if (part.kind === 'progress') {
          const track = document.createElement('div');
          track.className = 'gen-progress-track';
          const fill = document.createElement('div');
          fill.className = 'gen-progress-fill';
          const pct = Math.max(0, Math.min(100, Number(interp(part.valueExpr || '50')) || 0));
          fill.style.width = `${pct}%`;
          if (part.bg) fill.style.background = interp(part.bg);
          track.appendChild(fill);
          wrap.appendChild(track);
          return;
        }
        const txt = document.createElement('div');
        txt.dataset.tplPartText = part.text || '';
        txt.textContent = interp(part.text);
        if (part.kind === 'text' && (!part.fontSize || parseInt(part.fontSize, 10) >= 14)) {
          txt.style.fontWeight = '700';
        }
        applyPartStyle(txt);
        wrap.appendChild(txt);
      });

      // Render ALL nested main-scene ViewNodes composed inside tpl.templateSpecGraph!
      if (tpl.templateSpecGraph && tplSceneChildren.length > 0) {
        const handleTwoWayWriteBack = (propName: string, nextVal: RuntimePrimitive) => {
          const bindingExpr = (node.propValues?.[propName] || '').trim();
          const m = bindingExpr.match(/^\{(\w+)\}$/) || bindingExpr.match(/^(\w+)$/);
          const fieldName = m?.[1];
          const targetStateNode = fieldName
            ? getNodesByKind(graph.nodes, 'state').find((s) => s.name === fieldName)
            : null;
          if (targetStateNode) {
            const coerced = coerceInitValue(String(nextVal), targetStateNode.leanType);
            commitRuntimeTransition(
              state,
              `twoWay ${node.name}.${propName} → ${targetStateNode.name}=${JSON.stringify(coerced)}`,
              () => {
                state.runtimeState[targetStateNode.name] = coerced;
              },
              callbacks,
              node.id
            );
          } else {
            node.propValues = { ...(node.propValues || {}), [propName]: String(nextVal) };
            renderPreviewStructure(state, callbacks);
          }
        };

        tplSceneChildren.forEach((child) => {
          wrap.appendChild(
            renderTemplateSceneNode(tpl.templateSpecGraph!, child, {
              interp,
              bundle,
              locale,
              darkMode,
              selectable: false,
              selectedId: null,
              showSlotSample: false,
              projectSlot: () => {
                const slot = document.createElement('div');
                slot.className = 'gen-tpl-slot';
                children.forEach((ch) => slot.appendChild(buildDom(ch)));
                return slot;
              },
              onProjectedSlot: () => {
                projectedSlot = true;
              },
              onActionClick: hasClickAction ? () => dispatchNamedEvent(node.id, 'onClick') : undefined,
              onNamedEvent: (evtName) => {
                dispatchNamedEvent(node.id, evtName);
                if (node.navigateToModuleId) {
                  callbacks?.setCenterStageMode('prototype', { moduleId: node.navigateToModuleId });
                }
              },
              onTwoWayChange: handleTwoWayWriteBack,
              callbacks
            })
          );
        });
      }
    }

    if (!projectedSlot && children.length > 0) {
      const slot = document.createElement('div');
      slot.className = 'gen-tpl-slot';
      children.forEach((ch) => slot.appendChild(buildDom(ch)));
      wrap.appendChild(slot);
    }

    if (
      (hasClickAction || node.navigateToModuleId) &&
      (tpl?.targetKind === 'button' || rootLayout.container === 'button') &&
      !wrap.querySelector('.gen-tpl-btn')
    ) {
      wrap.classList.add('clickable');
      wrap.addEventListener('click', () => {
        dispatchNamedEvent(node.id, 'onClick');
        if (node.navigateToModuleId) {
          callbacks?.setCenterStageMode('prototype', { moduleId: node.navigateToModuleId });
        }
      });
    }

    return wrap;
  }

  // Clean up previous realtime subscriptions before attaching fresh ones for this module
  activeRealtimeUnsubs.forEach((fn) => fn());
  activeRealtimeUnsubs = [];

  // Render Live DataSource Control Bar (Hacker News / REST Refresh, MS Access Auto-Form + FK Lookup, Firebase Sync, Local File Import/CSV Export)
  const dataSources = getNodesByKind(graph.nodes, 'datasource');
  if (dataSources.length > 0) {
    const dsBar = document.createElement('div');
    dsBar.className = 'ds-live-bar';
    dsBar.dataset.dsLiveBar = '1';

    dataSources.forEach((ds) => {
      const meta = DATA_PROVIDER_META[ds.provider];
      const card = document.createElement('div');
      card.className = 'ds-row-card';
      card.dataset.previewNodeId = ds.id;
      card.dataset.dsCardId = ds.id;

      const curRows = Array.isArray(state.runtimeState[ds.name])
        ? (state.runtimeState[ds.name] as RuntimeRecord[])
        : ds.seedRows || [];
      const stInfo = dsStatusById.get(ds.id) ?? {
        text: ds.realtimeSync
          ? `● Realtime Sync (${curRows.length} rows)`
          : `${curRows.length} rows ready`,
        kind: ds.realtimeSync ? 'live' : 'idle'
      };

      const head = document.createElement('div');
      head.className = 'ds-row-head';
      head.innerHTML = `
        <div class="ds-row-meta">
          <span class="ds-provider-tag cat-${escapeHtml(meta?.category || 'online')}">${escapeHtml(meta?.shortLabel || ds.provider)}</span>
          <span class="ds-name-lbl">${escapeHtml(ds.name)}</span>
          <span class="ds-status-text ${stInfo.kind}" data-ds-status="${ds.id}">${escapeHtml(stInfo.text)}</span>
        </div>
        <div class="ds-actions"></div>
      `;

      const actionsEl = head.querySelector<HTMLElement>('.ds-actions')!;

      if (meta?.supportsOnlineFetch) {
        const refBtn = document.createElement('button');
        refBtn.type = 'button';
        refBtn.className = 'ds-mini-btn primary';
        refBtn.textContent = '↻ Refresh';
        refBtn.addEventListener('click', () => {
          void runLiveDataSourceFetch(state, ds, callbacks);
        });
        actionsEl.appendChild(refBtn);
      }

      if (meta?.supportsLocalCrud) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ds-mini-btn primary';
        addBtn.textContent = dsOpenFormIds.has(ds.id) ? '− Close Form' : '+ Record';
        addBtn.addEventListener('click', () => {
          if (dsOpenFormIds.has(ds.id)) dsOpenFormIds.delete(ds.id);
          else dsOpenFormIds.add(ds.id);
          renderPreviewStructure(state, callbacks);
        });
        actionsEl.appendChild(addBtn);
      }

      if (meta?.supportsFileUpload) {
        const impBtn = document.createElement('button');
        impBtn.type = 'button';
        impBtn.className = 'ds-mini-btn';
        impBtn.textContent = '📂 Import';
        const fileInp = document.createElement('input');
        fileInp.type = 'file';
        fileInp.accept = '.csv,.tsv,.json,.ndjson,.txt';
        fileInp.hidden = true;
        impBtn.addEventListener('click', () => {
          fileInp.value = '';
          fileInp.click();
        });
        fileInp.addEventListener('change', () => {
          const f = fileInp.files?.[0];
          if (!f) return;
          void f.text().then((raw) => {
            try {
              const ext = f.name.split('.').pop()?.toLowerCase();
              const fmt: DataFileFormat =
                ext === 'json' ? 'json' : ext === 'tsv' ? 'tsv' : ext === 'ndjson' ? 'ndjson' : ds.fileFormat || 'csv';
              const rows = parseLocalDataFile(raw, fmt, ds.schema, ds.responsePath);
              dsStatusById.set(ds.id, { text: `● Imported ${rows.length} rows (${f.name})`, kind: 'live' });
              commitRuntimeTransition(
                state,
                `import ${f.name} -> ${ds.name} (${rows.length} rows)`,
                () => {
                  state.runtimeState[ds.name] = rows;
                  state.runtimeState[`${ds.name}_count`] = rows.length;
                  savePersistedDataSourceRows(ds, rows);
                },
                callbacks,
                ds.id
              );
              showToast(`Imported ${rows.length} typed row(s) from ${f.name}`);
            } catch (err) {
              showToast(`Import error: ${err instanceof Error ? err.message : String(err)}`);
            }
          });
        });
        actionsEl.appendChild(impBtn);
        actionsEl.appendChild(fileInp);
      }

      const csvBtn = document.createElement('button');
      csvBtn.type = 'button';
      csvBtn.className = 'ds-mini-btn';
      csvBtn.textContent = '⬇ CSV';
      csvBtn.addEventListener('click', () => {
        const rows = (Array.isArray(state.runtimeState[ds.name]) ? state.runtimeState[ds.name] : []) as RuntimeRecord[];
        downloadFile(`${ds.name}.csv`, serializeToCsv(rows, ds.schema), 'text/csv;charset=utf-8');
      });
      actionsEl.appendChild(csvBtn);

      card.appendChild(head);

      // MS Access / Firebase Inline Auto-Form Drawer with Foreign Key Lookup Dropdowns!
      if (dsOpenFormIds.has(ds.id) && meta?.supportsLocalCrud) {
        const drawer = document.createElement('form');
        drawer.className = 'ds-form-drawer';
        const grid = document.createElement('div');
        grid.className = 'ds-form-grid';

        const inputsByField = new Map<string, HTMLInputElement | HTMLSelectElement>();
        ds.schema.forEach((f) => {
          if (f.autoIncrement) return;
          const wrap = document.createElement('label');
          wrap.className = 'ds-form-field';
          wrap.innerHTML = `<span>${escapeHtml(f.name)}${f.foreignKey?.targetSource ? ` → ${escapeHtml(f.foreignKey.targetSource)}` : ''}</span>`;

          if (f.foreignKey?.targetSource && f.foreignKey?.targetField) {
            const sel = document.createElement('select');
            const parentRows = Array.isArray(state.runtimeState[f.foreignKey.targetSource])
              ? (state.runtimeState[f.foreignKey.targetSource] as RuntimeRecord[])
              : [];
            parentRows.forEach((pr) => {
              const opt = document.createElement('option');
              const pkVal = String(pr[f.foreignKey!.targetField] ?? '');
              const labelKey = Object.keys(pr).find((k) => k !== f.foreignKey!.targetField && typeof pr[k] === 'string');
              opt.value = pkVal;
              opt.textContent = labelKey ? `${pkVal} — ${String(pr[labelKey])}` : pkVal;
              sel.appendChild(opt);
            });
            wrap.appendChild(sel);
            inputsByField.set(f.name, sel);
          } else if (f.type === 'Bool') {
            const sel = document.createElement('select');
            sel.innerHTML = `<option value="true"${f.defaultValue !== 'false' ? ' selected' : ''}>true</option><option value="false"${f.defaultValue === 'false' ? ' selected' : ''}>false</option>`;
            wrap.appendChild(sel);
            inputsByField.set(f.name, sel);
          } else {
            const inp = document.createElement('input');
            inp.type = f.type === 'Nat' || f.type === 'Int' ? 'number' : 'text';
            inp.value = f.defaultValue ?? '';
            inp.placeholder = f.type;
            if (f.required) inp.required = true;
            wrap.appendChild(inp);
            inputsByField.set(f.name, inp);
          }
          grid.appendChild(wrap);
        });

        const submitRow = document.createElement('div');
        submitRow.style.display = 'flex';
        submitRow.style.gap = '6px';
        submitRow.innerHTML = `<button type="submit" class="ds-mini-btn primary">✓ Save to ${escapeHtml(ds.name)}</button>`;

        drawer.appendChild(grid);
        drawer.appendChild(submitRow);
        drawer.addEventListener('submit', (e) => {
          e.preventDefault();
          const draft: Record<string, unknown> = {};
          inputsByField.forEach((el, k) => {
            draft[k] = el.value;
          });
          const res = insertDataSourceRecord(ds, draft, state, state.runtimeState);
          if (!res.ok) {
            showToast(res.error || 'Insert rejected');
            return;
          }
          dsStatusById.set(ds.id, {
            text: ds.realtimeSync ? `● Realtime Sync (${res.rows.length} rows)` : `● Saved (${res.rows.length} rows)`,
            kind: 'live'
          });
          commitRuntimeTransition(
            state,
            `insert(${ds.name})`,
            () => {
              state.runtimeState[ds.name] = res.rows;
              state.runtimeState[`${ds.name}_count`] = res.rows.length;
            },
            callbacks,
            ds.id
          );
          showToast(`Saved new record to ${ds.name}`);
          renderPreviewStructure(state, callbacks);
        });
        card.appendChild(drawer);
      }

      dsBar.appendChild(card);

      // Attach Firebase / MS Access live multi-tab BroadcastChannel sync
      if (ds.realtimeSync) {
        const unsub = subscribeRealtimeDataSource(ds, (syncedRows) => {
          if (!toRuntimeGraph(state).nodes.some((n) => n.id === ds.id)) return;
          dsStatusById.set(ds.id, { text: `● Live Tab Sync (${syncedRows.length} rows)`, kind: 'live' });
          state.runtimeState[ds.name] = syncedRows;
          state.runtimeState[`${ds.name}_count`] = syncedRows.length;
          updatePreviewBindings(state, callbacks);
        });
        activeRealtimeUnsubs.push(unsub);
      }

      // Auto-fetch online/persisted DataSource once per module load
      const loadKey = `${state.activeModuleId || state.appTitle}::${ds.id}`;
      if (ds.autoLoad !== false && !dsAutoLoadedKey.has(loadKey)) {
        dsAutoLoadedKey.add(loadKey);
        if (meta?.supportsOnlineFetch || ds.persistLocally !== false) {
          void runLiveDataSourceFetch(state, ds, callbacks);
        }
      }
    });

    mount.appendChild(dsBar);
  }

  roots.forEach((r) => mount.appendChild(buildDom(r)));

  // Verified Design System & Resource Bundle View Strip (renders Styles & Resources as verified visual previews)
  const styles = getNodesByKind(graph.nodes, 'style');
  if (styles.length || resNodes.length) {
    const strip = document.createElement('section');
    strip.className = 'gen-design-audit-strip';
    const styleBadges = styles
      .map((st) => {
        const ratio = computeWcagContrastX10(st.fgHex, st.bgHex);
        const pass = ratio >= (st.minContrastX10 || 45);
        return `<span class="gen-design-chip" style="background:${escapeHtml(st.bgHex)};color:${escapeHtml(st.fgHex)};border-color:${escapeHtml(st.borderHex)}">${escapeHtml(st.tokenName)} • ${formatContrastRatio(ratio)} ${pass ? '✓ AA' : '✗'}</span>`;
      })
      .join('');
    const resBadges = resNodes
      .map(
        (r) =>
          `<span class="gen-design-chip res">i18n ${escapeHtml(r.name)} (${escapeHtml(state.previewLocale.toUpperCase())} • ${r.entries.length} keys)</span>`
      )
      .join('');
    strip.innerHTML = `<div class="gen-design-audit-title">Verified Design &amp; Resource Views</div><div class="gen-design-audit-row">${styleBadges}${resBadges}</div>`;
    mount.appendChild(strip);
  }

  // Connected Views Navigation Strip inside Live Preview (jump to connected screens, Multi-View, or Prototype)
  if (state.activeModuleId && callbacks) {
    const conns = getConnectedModules(state, state.activeModuleId);
    const links = [...conns.outgoing, ...conns.incoming];
    if (links.length > 0) {
      const navStrip = document.createElement('div');
      navStrip.className = 'preview-connected-strip';
      const pills = links
        .slice(0, 5)
        .map(
          (l) =>
            `<button type="button" class="mv-route-pill" data-prev-nav="${l.moduleId}" title="${escapeHtml(l.label)} (${escapeHtml(l.kind)})">${l.direction === 'out' ? '→' : '←'} ${escapeHtml(l.moduleName)}</button>`
        )
        .join('');
      navStrip.innerHTML = `
        <span class="prev-conn-lbl">Connected:</span>
        <div class="prev-conn-pills">${pills}</div>
        <div class="prev-conn-modes">
          <button type="button" class="mv-mini-btn" data-prev-multi="1" title="Compare connected views side-by-side in Multi-View">⊞</button>
          <button type="button" class="mv-mini-btn" data-prev-proto="1" title="Run connected flow in Interactive Prototype">▶</button>
        </div>
      `;
      navStrip.querySelectorAll<HTMLButtonElement>('[data-prev-nav]').forEach((b) => {
        b.addEventListener('click', () => callbacks.openModuleTab(b.dataset.prevNav!));
      });
      navStrip.querySelector('[data-prev-multi]')?.addEventListener('click', () => {
        const pinIds = [state.activeModuleId, ...links.map((l) => l.moduleId)].slice(0, 4);
        callbacks.setCenterStageMode('multi', { pinModules: pinIds });
      });
      navStrip.querySelector('[data-prev-proto]')?.addEventListener('click', () => {
        callbacks.setCenterStageMode('prototype', { moduleId: state.activeModuleId });
      });
      mount.appendChild(navStrip);
    }
  }

  // Render Live IoC / DI Container & Swappable Mock Control Strip (including nodes inside DiModules & SubPrograms!)
  const effDomain = compileEffectiveDomainGraph(graph);
  const diContainers = effDomain.containers;
  const mockSvcs = effDomain.mocks;
  const dbMaps = effDomain.mappings;
  if (diContainers.length > 0 || mockSvcs.length > 0 || dbMaps.length > 0 || effDomain.modules.length > 0) {
    const diReport = resolveDiContainerGraph(graph);
    const healthy =
      diReport.cycles.length === 0 && diReport.missingContracts.length === 0 && diReport.captiveDeps.length === 0;
    const strip = document.createElement('div');
    strip.className = 'prev-di-strip';
    strip.style.cssText =
      'margin-top:12px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg-surface);display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;';
    const mockBtns = mockSvcs
      .map((mk) => {
        const enabled =
          state.runtimeState[`${mk.name}_enabled`] !== undefined
            ? Boolean(state.runtimeState[`${mk.name}_enabled`])
            : mk.enabled;
        const mode = String(state.runtimeState[`${mk.name}_mode`] ?? mk.mockMode);
        const calls = Number(state.runtimeState[`${mk.name}_calls`] ?? 0);
        const pillBg = !enabled ? 'rgba(16,185,129,0.14)' : mode === 'fault' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)';
        const pillFg = !enabled ? '#10b981' : mode === 'fault' ? '#ef4444' : '#f59e0b';
        return `<button type="button" class="btn btn-sm" data-prev-toggle-mock="${escapeHtml(mk.id)}" style="background:${pillBg};color:${pillFg};border-color:${pillFg}55" title="Click to cycle Live DI → Mock Stub → Fault Injection">🎭 ${escapeHtml(mk.targetContract)}: ${!enabled ? 'LIVE' : mode.toUpperCase()} (${calls})</button>`;
      })
      .join('');
    const ddlBtns = dbMaps
      .map(
        (m) =>
          `<button type="button" class="btn btn-sm" data-prev-show-ddl="${escapeHtml(m.id)}" title="Copy/Show generated SQL DDL for ${escapeHtml(m.tableName)}">⛁ ${escapeHtml(m.tableName)} (${escapeHtml(m.dialect)})</button>`
      )
      .join('');
    strip.innerHTML = `
      <span class="mono" style="font-weight:600;color:${healthy ? '#10b981' : '#ef4444'}">${healthy ? '✓ IoC Verified' : '✗ DI Issue'} (${diReport.bindings.length} bindings)</span>
      ${mockBtns}
      ${ddlBtns}
    `;
    strip.querySelectorAll<HTMLButtonElement>('[data-prev-toggle-mock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mk = mockSvcs.find((m) => m.id === btn.dataset.prevToggleMock);
        if (!mk) return;
        const curEnabled =
          state.runtimeState[`${mk.name}_enabled`] !== undefined
            ? Boolean(state.runtimeState[`${mk.name}_enabled`])
            : mk.enabled;
        const curMode = String(state.runtimeState[`${mk.name}_mode`] ?? mk.mockMode);
        if (!curEnabled) {
          mk.enabled = true;
          mk.mockMode = 'stub';
        } else if (curMode !== 'fault') {
          mk.enabled = true;
          mk.mockMode = 'fault';
        } else {
          mk.enabled = false;
          mk.mockMode = 'stub';
        }
        state.runtimeState[`${mk.name}_enabled`] = mk.enabled;
        state.runtimeState[`${mk.name}_mode`] = mk.mockMode;
        callbacks?.refreshAll({ rebuildPreview: true });
        showToast(
          !mk.enabled
            ? `${mk.targetContract} → LIVE Production Service`
            : `${mk.targetContract} → MOCK (${mk.mockMode.toUpperCase()})`
        );
      });
    });
    strip.querySelectorAll<HTMLButtonElement>('[data-prev-show-ddl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dbm = dbMaps.find((m) => m.id === btn.dataset.prevShowDdl);
        if (!dbm) return;
        const ddl = generateSqlDdl(dbm);
        callbacks?.selectNode(dbm.id);
        showToast(`SQL DDL for '${dbm.tableName}' (${ddl.split('\n').length} lines) — inspected in Inspector`);
      });
    });
    mount.appendChild(strip);
  }

  annotatePreviewDom(state);
  updatePreviewBindings(state, callbacks);
}

export function updatePreviewBindings(state: StudioState, callbacks?: StudioCallbacks): void {
  const graph = toRuntimeGraph(state);
  const env = evaluateFullEnv(graph, state.runtimeState);
  const mount = getRequiredEl('previewMount');

  getNodesByKind(graph.nodes, 'text').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'text');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')) {
      el.textContent = `${node.prefixText || ''}${String(env[src.name] ?? '')}${node.suffixText || ''}`;
    } else {
      const resEdge = getIncomingEdge(graph.edges, node.id, 'res');
      const resNode = resEdge ? getNodeById(graph.nodes, resEdge.fromNode) : null;
      const localized =
        resNode && resNode.kind === 'resource' && node.resourceKey
          ? resolveResourceValue(resNode, node.resourceKey, state.previewLocale || resNode.locales[0] || 'en')
          : null;
      el.textContent = localized ?? node.staticText ?? '';
    }
  });

  getNodesByKind(graph.nodes, 'stat').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const val = src && (src.kind === 'state' || src.kind === 'computed') ? String(env[src.name] ?? '0') : node.staticValue || '0';
    const valEl = el.querySelector<HTMLElement>('.gen-stat-val');
    if (valEl) valEl.textContent = `${val}${node.unit || ''}`;
  });

  getNodesByKind(graph.nodes, 'slider').forEach((node) => {
    const inp = mount.querySelector<HTMLInputElement>(`input[data-preview-node-id="${node.id}"]`);
    if (!inp) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const val = src && (src.kind === 'state' || src.kind === 'computed') ? Number(env[src.name] ?? node.min) : node.min;
    const clamped = Math.min(node.max, Math.max(node.min, Math.round(val)));
    inp.value = String(clamped);
    inp.style.setProperty('--control-value', String(clamped));
    inp.setAttribute('aria-valuetext', `${clamped}${node.unit || ''}`);
    const out = inp.closest('.gen-slider-field')?.querySelector<HTMLElement>('.gen-slider-val');
    if (out) out.textContent = `${clamped}${node.unit || ''}`;
  });

  getNodesByKind(graph.nodes, 'modal').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'open');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    el.style.display = src && !env[src.name] ? 'none' : '';
  });

  getNodesByKind(graph.nodes, 'input').forEach((node) => {
    const el = mount.querySelector<HTMLInputElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed')) {
      if (node.inputType === 'checkbox') el.checked = Boolean(env[src.name]);
      else if (document.activeElement !== el) el.value = String(env[src.name] ?? '');
    }
  });

  getNodesByKind(graph.nodes, 'textarea').forEach((node) => {
    const el = mount.querySelector<HTMLTextAreaElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed') && document.activeElement !== el) {
      el.value = String(env[src.name] ?? '');
    }
  });

  getNodesByKind(graph.nodes, 'select').forEach((node) => {
    const el = mount.querySelector<HTMLSelectElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed') && document.activeElement !== el) {
      el.value = String(env[src.name] ?? '');
    }
  });

  getNodesByKind(graph.nodes, 'toggle').forEach((node) => {
    const el = mount.querySelector<HTMLInputElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'checked');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed' || src.kind === 'predicate')) {
      el.checked = Boolean(env[src.name]);
    }
  });

  getNodesByKind(graph.nodes, 'button').forEach((node) => {
    const el = mount.querySelector<HTMLButtonElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    el.disabled = Boolean(
      disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed' || disSrc.kind === 'predicate') && env[disSrc.name]
    );
  });

  getNodesByKind(graph.nodes, 'conditional').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'when');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (!src) {
      el.style.display = '';
      return;
    }
    const val = Boolean(env[src.name]);
    el.style.display = (node.invert ? !val : val) ? '' : 'none';
  });

  getNodesByKind(graph.nodes, 'alert').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const visEdge = getIncomingEdge(graph.edges, node.id, 'visible');
    const visSrc = visEdge ? getNodeById(graph.nodes, visEdge.fromNode) : null;
    if (visSrc) {
      el.style.display = env[visSrc.name] ? '' : 'none';
    }
    const txtEdge = getIncomingEdge(graph.edges, node.id, 'text');
    const txtSrc = txtEdge ? getNodeById(graph.nodes, txtEdge.fromNode) : null;
    const bodyEl = el.querySelector<HTMLElement>('.gen-alert-body');
    if (bodyEl) {
      bodyEl.textContent = txtSrc ? String(env[txtSrc.name] ?? '') : node.staticText || '';
    }
  });

  getNodesByKind(graph.nodes, 'progress').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const valEdge = getIncomingEdge(graph.edges, node.id, 'value');
    const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
    const maxEdge = getIncomingEdge(graph.edges, node.id, 'max');
    const maxSrc = maxEdge ? getNodeById(graph.nodes, maxEdge.fromNode) : null;
    const val = valSrc ? Math.max(0, Number(env[valSrc.name]) || 0) : 0;
    const max = Math.max(1, maxSrc ? Number(env[maxSrc.name]) || 1 : node.max || 100);
    const pct = Math.min(100, Math.round((val / max) * 100));
    const fill = el.querySelector<HTMLElement>('.gen-progress-fill');
    const pctEl = el.querySelector<HTMLElement>('.gen-progress-pct');
    if (fill) fill.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = node.showPercent ? `${val}/${max} (${pct}%)` : `${val}/${max}`;
  });

  getNodesByKind(graph.nodes, 'list').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'items');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const rows = src && Array.isArray(env[src.name]) ? (env[src.name] as RuntimeRecord[]) : [];
    el.innerHTML = '';
    if (!rows.length) {
      const li = document.createElement('li');
      li.className = 'gen-list-empty';
      li.textContent = node.emptyText || 'No items';
      el.appendChild(li);
      return;
    }
    rows.forEach((row, idx) => {
      const li = document.createElement('li');
      li.className = 'gen-list-item';
      const span = document.createElement('span');
      span.textContent = formatTemplate(node.itemTemplate, row);
      li.appendChild(span);
      if (node.showRemoveButton && src && (src.kind === 'collection' || src.kind === 'datasource')) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'gen-row-del';
        del.textContent = '×';
        del.setAttribute('aria-label', `Remove task: ${span.textContent}`);
        del.addEventListener('click', () => {
          commitRuntimeTransition(
            state,
            `removeAt(${src.name}, ${idx})`,
            () => {
              const cur = (state.runtimeState[src.name] as RuntimeRecord[]) || [];
              const nextRows = cur.filter((_, i) => i !== idx);
              state.runtimeState[src.name] = nextRows;
              if (src.kind === 'datasource' && src.persistLocally !== false) {
                savePersistedDataSourceRows(src, nextRows);
              }
            },
            callbacks,
            src.id
          );
        });
        li.appendChild(del);
      }
      el.appendChild(li);
    });
  });

  getNodesByKind(graph.nodes, 'table').forEach((node) => {
    const wrap = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!wrap) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'rows');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const rawRows = src && Array.isArray(env[src.name]) ? (env[src.name] as RuntimeRecord[]) : [];
    const sortInfo = state.tableSortState.get(node.id);
    const indexed = rawRows.map((row, origIdx) => ({ row, origIdx }));
    if (node.sortable && sortInfo) {
      indexed.sort((a, b) => {
        const av = a.row[sortInfo.key];
        const bv = b.row[sortInfo.key];
        const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''));
        return sortInfo.dir === 'asc' ? cmp : -cmp;
      });
    }

    const table = document.createElement('table');
    table.className = `gen-table${node.striped ? ' striped' : ''}`;
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    (node.columns || []).forEach((col) => {
      const th = document.createElement('th');
      th.style.textAlign = col.align || 'left';
      const arrow = sortInfo?.key === col.key ? (sortInfo.dir === 'asc' ? ' ▲' : ' ▼') : '';
      th.textContent = `${col.header}${arrow}`;
      if (node.sortable) {
        th.className = 'sortable';
        th.addEventListener('click', () => {
          const nextDir = sortInfo?.key === col.key && sortInfo.dir === 'asc' ? 'desc' : 'asc';
          state.tableSortState.set(node.id, { key: col.key, dir: nextDir });
          updatePreviewBindings(state, callbacks);
        });
      }
      hr.appendChild(th);
    });
    if (node.showRemoveButton) {
      const th = document.createElement('th');
      th.style.width = '32px';
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    if (!indexed.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = (node.columns?.length || 1) + (node.showRemoveButton ? 1 : 0);
      td.className = 'gen-table-empty';
      td.textContent = node.emptyText || 'No rows';
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      indexed.forEach(({ row, origIdx }) => {
        const tr = document.createElement('tr');
        (node.columns || []).forEach((col) => {
          const td = document.createElement('td');
          td.style.textAlign = col.align || 'left';
          const textVal = String(row[col.key] ?? '');
          if (col.key === 'title' && typeof row.url === 'string' && /^https?:\/\//i.test(row.url)) {
            const a = document.createElement('a');
            a.className = 'gen-story-link';
            a.href = row.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = textVal;
            td.appendChild(a);
          } else {
            td.textContent = textVal;
          }
          tr.appendChild(td);
        });
        if (node.showRemoveButton && src && (src.kind === 'collection' || src.kind === 'datasource')) {
          const td = document.createElement('td');
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'gen-row-del';
          del.textContent = '×';
          del.addEventListener('click', () => {
            commitRuntimeTransition(
              state,
              `removeAt(${src.name}, ${origIdx})`,
              () => {
                const cur = (state.runtimeState[src.name] as RuntimeRecord[]) || [];
                const nextRows = cur.filter((_, i) => i !== origIdx);
                state.runtimeState[src.name] = nextRows;
                if (src.kind === 'datasource' && src.persistLocally !== false) {
                  savePersistedDataSourceRows(src, nextRows);
                }
              },
              callbacks,
              src.id
            );
          });
          td.appendChild(del);
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    }
    table.appendChild(tbody);
    wrap.innerHTML = '';
    wrap.appendChild(table);
  });

  // Refresh live DataSource status labels in the Preview DataSource Bar
  getNodesByKind(graph.nodes, 'datasource').forEach((ds) => {
    const statusEl = mount.querySelector<HTMLElement>(`[data-ds-status="${ds.id}"]`);
    if (!statusEl) return;
    const stInfo = dsStatusById.get(ds.id);
    if (stInfo) {
      statusEl.textContent = stInfo.text;
      statusEl.className = `ds-status-text ${stInfo.kind}`;
    }
  });

  // Reactive bindings for expanded visual UI elements & Templated Controls
  getNodesByKind(graph.nodes, 'drawer').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'open');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src) el.style.display = env[src.name] ? '' : 'none';
  });

  getNodesByKind(graph.nodes, 'dock_pane').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'open');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src) el.style.display = env[src.name] ? '' : 'none';
  });

  getNodesByKind(graph.nodes, 'nav_rail').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'active');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src) {
      const cur = env[src.name];
      el.querySelectorAll<HTMLButtonElement>('.gen-nav-item').forEach((b) => {
        const match = typeof cur === 'number' ? Number(b.dataset.navItemIdx) === cur : b.dataset.navItemId === String(cur);
        b.classList.toggle('active', match);
      });
    }
    const colEdge = getIncomingEdge(graph.edges, node.id, 'collapsed');
    const colSrc = colEdge ? getNodeById(graph.nodes, colEdge.fromNode) : null;
    if (colSrc) {
      el.classList.toggle('is-collapsed', Boolean(env[colSrc.name]));
    }
  });

  getNodesByKind(graph.nodes, 'command_bar').forEach((node) => {
    const inp = mount.querySelector<HTMLInputElement>(`input[data-cmd-search="${node.id}"]`);
    if (!inp) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'query');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && document.activeElement !== inp) {
      inp.value = String(env[src.name] ?? '');
    }
  });

  getNodesByKind(graph.nodes, 'tab_view').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'activeTab');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src) {
      const cur = env[src.name];
      let activeIdx = 0;
      const tabBtns = Array.from(el.querySelectorAll<HTMLButtonElement>(':scope > .gen-tab-view-bar > .gen-tv-tab'));
      if (typeof cur === 'number') {
        activeIdx = Math.max(0, Math.min(Math.max(0, tabBtns.length - 1), Math.floor(cur)));
      } else {
        const found = tabBtns.findIndex((b) => b.dataset.tabId === String(cur));
        activeIdx = found >= 0 ? found : 0;
      }
      tabBtns.forEach((b) => {
        const bIdx = Number(b.dataset.tabIdx);
        b.classList.toggle('active', bIdx === activeIdx);
        b.setAttribute('aria-selected', String(bIdx === activeIdx));
      });
      el.querySelectorAll<HTMLElement>(':scope > .gen-tab-view-body > .gen-tab-panel').forEach((p, i) => {
        p.hidden = i !== activeIdx;
      });
    }
  });

  getNodesByKind(graph.nodes, 'stepper').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'active') || getIncomingEdge(graph.edges, node.id, 'step');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const activeIdx = Math.max(0, Math.floor(src ? Number(env[src.name] ?? 0) : 0));
    el.querySelectorAll<HTMLElement>('.gen-step-item').forEach((item, idx) => {
      item.classList.toggle('done', idx < activeIdx);
      item.classList.toggle('active', idx === activeIdx);
    });
  });

  getNodesByKind(graph.nodes, 'chip_group').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const curVal = src ? String(env[src.name] ?? '') : node.options[0] || '';
    el.querySelectorAll<HTMLButtonElement>('.gen-chip').forEach((chip) => {
      const active = chip.dataset.chipOption === curVal;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  });

  getNodesByKind(graph.nodes, 'date_picker').forEach((node) => {
    const inp = mount.querySelector<HTMLInputElement>(`input[data-preview-node-id="${node.id}"]`);
    if (!inp) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    if (src && document.activeElement !== inp) {
      inp.value = String(env[src.name] ?? '');
    }
  });

  getNodesByKind(graph.nodes, 'color_picker').forEach((node) => {
    const wrap = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!wrap) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const hex = String(src ? env[src.name] ?? '#2563eb' : node.presets?.[0] ?? '#2563eb');
    const inp = wrap.querySelector<HTMLInputElement>('.gen-color-input');
    const hexOut = wrap.querySelector<HTMLElement>('.gen-color-hex');
    if (inp && /^#[0-9a-fA-F]{6}$/.test(hex) && document.activeElement !== inp) inp.value = hex;
    if (hexOut) hexOut.textContent = hex.toUpperCase();
    wrap.querySelectorAll<HTMLButtonElement>('.gen-color-swatch').forEach((sw) => {
      sw.classList.toggle('active', sw.dataset.colorPreset === hex.toLowerCase());
    });
    const contrastEl = wrap.querySelector<HTMLElement>('.gen-contrast-pill');
    if (contrastEl) {
      const ratioX10 = computeWcagContrastX10('#ffffff', hex);
      const pass = ratioX10 >= 45;
      contrastEl.textContent = `${formatContrastRatio(ratioX10)} ${pass ? 'AA ✓' : 'LOW'}`;
      contrastEl.classList.toggle('low', !pass);
    }
  });

  getNodesByKind(graph.nodes, 'rating').forEach((node) => {
    const wrap = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!wrap) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'value');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const maxStars = Math.max(1, Math.min(10, Math.round(node.maxStars || 5)));
    const val = Math.max(0, Math.min(maxStars, Math.round(src ? Number(env[src.name] ?? 0) : 3)));
    wrap.querySelectorAll<HTMLButtonElement>('.gen-star-btn').forEach((star) => {
      const idx = Number(star.dataset.starValue || 0);
      star.classList.toggle('filled', idx <= val);
      star.setAttribute('aria-pressed', String(idx === val));
    });
    const readout = wrap.querySelector<HTMLElement>('.gen-rating-readout');
    if (readout) readout.textContent = `${val}/${maxStars}`;
  });

  getNodesByKind(graph.nodes, 'code_block').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    const pre = box.querySelector<HTMLElement>('.gen-code-pre');
    if (!pre) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'code') || getIncomingEdge(graph.edges, node.id, 'text');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const raw = src ? String(env[src.name] ?? node.staticCode ?? '') : node.staticCode || '';
    const lang = node.language || 'lean4';
    pre.innerHTML = raw
      .split('\n')
      .map((line: string, i: number) => {
        const hl =
          lang === 'lean4'
            ? highlightLeanLine(line)
            : lang === 'html'
              ? highlightHtmlLine(line)
              : lang === 'typescript'
                ? highlightTsxLine(line)
                : escapeHtml(line);
        const ln = node.showLineNumbers ? `<span class="gen-code-ln">${i + 1}</span>` : '';
        return `<div>${ln}${hl || ' '}</div>`;
      })
      .join('');
  });

  getNodesByKind(graph.nodes, 'chart').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    const canvas = box.querySelector<HTMLElement>('.gen-chart-canvas');
    const legend = box.querySelector<HTMLElement>('.gen-chart-legend');
    if (!canvas) return;
    const edge = getIncomingEdge(graph.edges, node.id, 'items');
    const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
    const rows = src && Array.isArray(env[src.name]) ? (env[src.name] as RuntimeRecord[]) : [];
    const h = Math.max(90, Math.min(340, Math.round(node.heightPx || 145)));
    const accent = node.accentHex || '#2563eb';
    const palette = [accent, '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
    const pts = rows.map((r, i) => ({
      label: String(r[node.labelField || 'name'] ?? `#${i + 1}`),
      value: Math.max(0, Number(r[node.valueField || 'value'] ?? 0) || 0)
    }));
    if (!pts.length) {
      canvas.innerHTML = `<div style="font-size:11.5px;opacity:0.6;padding:14px 0;text-align:center">Wire a Collection / DataSource / Query to <code>items</code></div>`;
      if (legend) legend.innerHTML = '';
      return;
    }
    const maxVal = Math.max(1, ...pts.map((p) => p.value));
    const w = 320;
    if (node.chartType === 'donut') {
      const total = Math.max(1, pts.reduce((a, b) => a + b.value, 0));
      const r = Math.min(w, h) * 0.36;
      const cx = w / 2;
      const cy = h / 2;
      const circ = 2 * Math.PI * r;
      let offset = 0;
      const arcs = pts
        .map((p, i) => {
          const len = (p.value / total) * circ;
          const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette[i % palette.length]}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${escapeHtml(p.label)}: ${p.value}</title></circle>`;
          offset += len;
          return seg;
        })
        .join('');
      canvas.innerHTML = `<svg class="gen-chart-svg" viewBox="0 0 ${w} ${h}" height="${h}">${arcs}<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">${total}</text></svg>`;
    } else if (node.chartType === 'line' || node.chartType === 'sparkline') {
      const padX = 24;
      const padY = 18;
      const spanX = w - padX * 2;
      const spanY = h - padY * 2 - 14;
      const coords = pts.map((p, i) => {
        const x = padX + (pts.length === 1 ? spanX / 2 : (i / (pts.length - 1)) * spanX);
        const y = padY + spanY - (p.value / maxVal) * spanY;
        return { x, y, ...p };
      });
      const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
      const dots = coords
        .map(
          (c) =>
            `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="${accent}"><title>${escapeHtml(c.label)}: ${c.value}</title></circle>` +
            (node.chartType === 'line'
              ? `<text x="${c.x.toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.75">${escapeHtml(c.label.slice(0, 10))}</text>`
              : '')
        )
        .join('');
      canvas.innerHTML = `<svg class="gen-chart-svg" viewBox="0 0 ${w} ${h}" height="${h}"><polyline fill="none" stroke="${accent}" stroke-width="2.5" stroke-linejoin="round" points="${poly}"/>${dots}</svg>`;
    } else {
      const padX = 16;
      const padTop = 18;
      const padBot = 22;
      const innerH = h - padTop - padBot;
      const slotW = (w - padX * 2) / pts.length;
      const barW = Math.max(12, Math.min(46, slotW * 0.62));
      const bars = pts
        .map((p, i) => {
          const bh = Math.max(3, (p.value / maxVal) * innerH);
          const x = padX + i * slotW + (slotW - barW) / 2;
          const y = padTop + innerH - bh;
          const color = palette[i % palette.length];
          return `
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${color}"><title>${escapeHtml(p.label)}: ${p.value}</title></rect>
            <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">${p.value}</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.78">${escapeHtml(p.label.slice(0, 11))}</text>
          `;
        })
        .join('');
      canvas.innerHTML = `<svg class="gen-chart-svg" viewBox="0 0 ${w} ${h}" height="${h}">${bars}</svg>`;
    }
    if (legend) {
      legend.innerHTML = pts
        .map(
          (p, i) =>
            `<span class="gen-chart-legend-item"><span class="gen-chart-dot" style="background:${palette[i % palette.length]}"></span>${escapeHtml(p.label)}: <strong>${p.value}</strong></span>`
        )
        .join('');
    }
  });

  getNodesByKind(graph.nodes, 'canvas_2d').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountCanvas2DControl(box, node, graph, env, {
      onUserDraw: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onDraw');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            const nextState = applyActionToState(graph, act, state.runtimeState);
            state.runtimeState = nextState;
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'viewport_3d').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountViewport3DControl(box, node, graph, env, {
      onUserOrbit: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onOrbit');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            const nextState = applyActionToState(graph, act, state.runtimeState);
            state.runtimeState = nextState;
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'rich_document').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountRichDocumentControl(box, node, graph, env, {
      onChange: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onChange');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      },
      onExport: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onExport');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'audio_editor').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountAudioEditorControl(box, node, graph, env, {
      onPlay: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onPlay');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      },
      onExport: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onExport');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'video_editor').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountVideoEditorControl(box, node, graph, env, {
      onFrame: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onFrame');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      },
      onExport: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onExport');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'ribbon').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountOfficeRibbonControl(box, node, graph, env, {
      onExecuteActionName: (actionName) => {
        const act = graph.nodes.find((n) => n.kind === 'action' && n.name === actionName);
        if (act && act.kind === 'action') {
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
          updatePreviewBindings(state, callbacks);
        }
      },
      onExecuteActionExpr: (actionExpr, value) => {
        state.runtimeState = evaluateRibbonActionExpr(actionExpr, state.runtimeState, value);
        updatePreviewBindings(state, callbacks);
      },
      onTabChange: (tabId) => {
        const tabEdge = getIncomingEdge(graph.edges, node.id, 'activeTab');
        const tabSrc = tabEdge ? getNodeById(graph.nodes, tabEdge.fromNode) : null;
        if (tabSrc && tabSrc.kind === 'state') {
          state.runtimeState = { ...state.runtimeState, [tabSrc.name]: tabId };
          updatePreviewBindings(state, callbacks);
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'report_document').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountReportDocumentControl(box, node, graph, env, {
      onExport: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onExport');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'form_builder').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountFormBuilderControl(box, node, graph, env, {
      onSubmit: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onSubmit');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      },
      onChange: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onChange');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'office_document').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountOfficeDocumentControl(box, node, graph, env, {
      onExport: () => {
        const evEdge = getOutgoingEdge(graph.edges, node.id, 'onExport');
        if (evEdge && callbacks) {
          const act = getNodeById(graph.nodes, evEdge.toNode);
          if (act && act.kind === 'action') {
            state.runtimeState = applyActionToState(graph, act, state.runtimeState);
            updatePreviewBindings(state, callbacks);
          }
        }
      }
    });
  });

  getNodesByKind(graph.nodes, 'physics_world').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountPhysicsWorldControl(box, node, graph, env);
  });

  getNodesByKind(graph.nodes, 'db_workbench').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountDbWorkbenchControl(box, node, graph, env);
  });

  getNodesByKind(graph.nodes, 'hmi_dcs_console').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountHmiDcsConsoleControl(box, node, graph, env);
  });

  getNodesByKind(graph.nodes, 'hmi_trend_historian').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountHmiTrendHistorianControl(box, node, graph, env);
  });

  getNodesByKind(graph.nodes, 'ui_shader_surface').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountUiShaderSurfaceControl(box, node, graph, env);
  });

  getNodesByKind(graph.nodes, 'shader_compute_studio').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountShaderComputeStudioControl(box, node, graph, env);
  });

  getNodesByKind(graph.nodes, 'matrix_workbench_view').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountMatrixEngineWorkbench(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'dynsys_scope_view').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountDynSysScopeWorkbench(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'design_artboard_view').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountDesignArtboardWorkbench(box, graph, node, () => {
      document.getElementById('stageDesignBtn')?.click();
    });
  });

  getNodesByKind(graph.nodes, 'design_system_board').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountDesignSystemBoardWorkbench(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'os_integration_workbench').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountOsIntegrationWorkbench(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'hw_mobile_workbench').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountHwMobileWorkbench(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'ui_virtual_list').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountVirtualListView(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'ui_framework_workbench').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountFrameworkUxWorkbench(box, graph, node);
  });

  getNodesByKind(graph.nodes, 'ui_atom').forEach((node) => {
    const box = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!box) return;
    mountUiAtomControl(box, node, env);
  });

  getNodesByKind(graph.nodes, 'templated_control').forEach((node) => {
    const wrap = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!wrap) return;
    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    const isDisabled = Boolean(disSrc && env[disSrc.name]);
    wrap.classList.toggle('is-disabled', isDisabled);
    if (wrap instanceof HTMLButtonElement) wrap.disabled = isDisabled;
    wrap.querySelectorAll<HTMLButtonElement>('.gen-tpl-btn').forEach((b) => {
      b.disabled = isDisabled;
    });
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
    const allRes = getNodesByKind(graph.nodes, 'resource');
    const bundle =
      ownRes && ownRes.kind === 'resource'
        ? ownRes
        : tplRes && tplRes.kind === 'resource'
          ? tplRes
          : allRes[0] || null;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    const darkMode =
      meta?.content === 'dark' ||
      (meta?.content !== 'light' && (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false));
    const locale = state.previewLocale || bundle?.locales[0] || 'en';
    const dataEdge = getIncomingEdge(graph.edges, node.id, 'data');
    const dataSrc = dataEdge ? getNodeById(graph.nodes, dataEdge.fromNode) : null;
    const dataValue = dataSrc ? env[dataSrc.name] : undefined;
    wrap.querySelectorAll<HTMLElement>('[data-tpl-part-text]').forEach((el) => {
      const raw = el.dataset.tplPartText || '';
      if (raw) {
        el.textContent = interpolateTemplateString(raw, {
          template: tpl,
          propValues: node.propValues,
          resourceBundle: bundle,
          env,
          locale,
          darkMode,
          dataValue
        });
      }
    });
  });

  // Keep Live IoC / Mock Spy Call Counter pills synchronized on every state mutation
  const effMocks = compileEffectiveDomainGraph(graph).mocks;
  if (effMocks.length > 0) {
    mount.querySelectorAll<HTMLButtonElement>('[data-prev-toggle-mock]').forEach((btn) => {
      const mk = effMocks.find((m) => m.id === btn.dataset.prevToggleMock);
      if (!mk) return;
      const enabled =
        state.runtimeState[`${mk.name}_enabled`] !== undefined
          ? Boolean(state.runtimeState[`${mk.name}_enabled`])
          : mk.enabled;
      const mode = String(state.runtimeState[`${mk.name}_mode`] ?? mk.mockMode);
      const calls = Number(state.runtimeState[`${mk.name}_calls`] ?? 0);
      const pillBg = !enabled ? 'rgba(16,185,129,0.14)' : mode === 'fault' ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.18)';
      const pillFg = !enabled ? '#10b981' : mode === 'fault' ? '#ef4444' : '#f59e0b';
      btn.style.background = pillBg;
      btn.style.color = pillFg;
      btn.style.borderColor = `${pillFg}55`;
      btn.textContent = `🎭 ${mk.targetContract}: ${!enabled ? 'LIVE' : mode.toUpperCase()} (${calls})`;
    });
  }

  // Apply non-destructive Vector Design Mode (`node.designMeta`) layout & styling live to ANY preview element (1:1 parity!)
  const designMetaById = new Map(graph.nodes.filter((n) => n.designMeta).map((n) => [n.id, n]));
  if (designMetaById.size > 0) {
    mount.querySelectorAll<HTMLElement>('[data-preview-node-id]').forEach((el) => {
      const node = designMetaById.get(el.dataset.previewNodeId || '');
      const dm = node?.designMeta;
      if (!node || !dm) return;
      const isPlainTextKind =
        (node.kind === 'text' && node.tag !== 'badge' && node.tag !== 'code') || node.kind === 'stat';
      if (dm.fillColor) {
        if (isPlainTextKind) el.style.color = dm.fillColor;
        else el.style.background = dm.fillColor;
      }
      if (dm.strokeColor && (dm.strokeWeight ?? 1) > 0) {
        el.style.border = `${dm.strokeWeight ?? 1}px solid ${dm.strokeColor}`;
      }
      if (dm.cornerRadius !== undefined) el.style.borderRadius = `${dm.cornerRadius}px`;
      if (dm.opacity !== undefined) el.style.opacity = String(dm.opacity);
      if (dm.fontSize !== undefined) el.style.fontSize = `${dm.fontSize}px`;
      if (dm.fontWeight !== undefined) el.style.fontWeight = String(dm.fontWeight);
      if (dm.layoutMode === 'HORIZONTAL') {
        el.style.display = 'flex';
        el.style.flexDirection = 'row';
        el.style.flexWrap = 'wrap';
      } else if (dm.layoutMode === 'VERTICAL') {
        el.style.display = 'flex';
        el.style.flexDirection = 'column';
      }
      if (dm.itemSpacing !== undefined) el.style.gap = `${dm.itemSpacing}px`;
      if (dm.width !== undefined) {
        el.style.width = `min(100%, ${Math.round(dm.width)}px)`;
      }
      if (dm.height !== undefined) {
        el.style.minHeight = `${Math.round(dm.height)}px`;
      }
      if (dm.paddingTop !== undefined) el.style.paddingTop = `${dm.paddingTop}px`;
      if (dm.paddingRight !== undefined) el.style.paddingRight = `${dm.paddingRight}px`;
      if (dm.paddingBottom !== undefined) el.style.paddingBottom = `${dm.paddingBottom}px`;
      if (dm.paddingLeft !== undefined) el.style.paddingLeft = `${dm.paddingLeft}px`;
      if (dm.shadowElevation === 'sm') el.style.boxShadow = '0 2px 6px rgba(15,23,42,0.08)';
      else if (dm.shadowElevation === 'md') el.style.boxShadow = '0 8px 20px -2px rgba(15,23,42,0.14)';
      else if (dm.shadowElevation === 'lg') el.style.boxShadow = '0 16px 36px -4px rgba(15,23,42,0.22)';
      else if (dm.shadowElevation === 'glass') {
        el.style.backdropFilter = 'blur(16px)';
        el.style.boxShadow = '0 10px 28px -4px rgba(15,23,42,0.16)';
      } else if (dm.shadowElevation === 'none') {
        el.style.boxShadow = 'none';
      }
    });
  }

  // Update Dockable Runtime State, Invariant Monitor, Timeline Debugger, Preview Diff Overlay, Multi-Preview Renderers & live Design Canvas sync
  renderRuntimeMonitor(state, callbacks);
  applyPreviewDiffHighlights(state, callbacks);
  syncMultiPreviewHost(state, callbacks);
  syncDesignCanvasIfVisible();
}
