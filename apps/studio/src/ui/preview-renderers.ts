import {
  defaultCodegenRegistry,
  generateStandaloneHtml,
  highlightLeanLine,
  highlightLlvmIrLine
} from '@leanui/codegen';
import {
  ARBITRARY_LLVM_IR_SAMPLES,
  ExprEngine,
  TUI_FRAMEWORK_CHROME,
  TUI_THEMES,
  VERIFIED_PEEPHOLE_RULES,
  applyActionToState,
  auditLlvmSecurityAndWcet,
  cloneGraph,
  compileLuiFullPipeline,
  convertGraphIrToLean,
  convertLlvmIrToLean,
  escapeHtml,
  evaluateFullEnv,
  findModuleInSolution,
  getCollectionSchemas,
  getNodesByKind,
  highlightLuiLine,
  lowerSpecGraphToGraphIr,
  parseAndAnalyzeLlvmIr,
  printSpecGraphToLui,
  renderGraphToTuiBuffer,
  renderLlvmCfgSvg,
  renderMathML,
  renderTuiBufferToHtml,
  resolveModuleGraph,
  runLlvmIrPasses,
  sanitizeIdent,
  triggerTuiWidgetInteraction,
  validateLlvmPassRefinement,
  type LlvmOptPassId,
  type RuntimeStateMap,
  type SpecGraph,
  type TuiColorThemeId,
  type TuiFrameworkStyle
} from '@leanui/core';
import { recordRuntimeStep, syncRuntimeStateSchema, toRuntimeGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { verifyWithLeanKernel } from './lean-bridge.js';
import { evaluateModuleSummary, renderLiveModuleUi } from './module-live-renderer.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';

/* =========================================================================
 * EXTENSIBLE PREVIEW RENDERER REGISTRY (OPEN PLUGIN ARCHITECTURE)
 * ========================================================================= */

export type PreviewRendererCategory = 'web' | 'tui' | 'mobile' | 'desktop' | 'formal' | 'spatial';

export interface PreviewPaneConfig {
  paneId: string;
  rendererId: string;
  /** Optional variant override (e.g. TUI framework style or mobile device orientation). */
  variant?: string;
  /** Optional theme override (e.g. TUI ANSI palette). */
  theme?: string;
  /** Optional pinned module ID (defaults to active module). */
  moduleId?: string;
}

export interface PreviewRenderContext {
  hostEl: HTMLElement;
  state: StudioState;
  callbacks?: StudioCallbacks;
  graph: SpecGraph;
  rtState: RuntimeStateMap;
  pane: PreviewPaneConfig;
  mutateState: (nextState: RuntimeStateMap, actionName: string, actionNodeId?: string) => void;
  requestRerender: () => void;
}

export interface StudioPreviewRenderer {
  id: string;
  label: string;
  shortLabel: string;
  category: PreviewRendererCategory;
  icon: string;
  description: string;
  variants?: Array<{ id: string; label: string }>;
  themes?: Array<{ id: string; label: string }>;
  render: (ctx: PreviewRenderContext) => void;
}

export class PreviewRendererRegistry {
  private renderers = new Map<string, StudioPreviewRenderer>();

  public register(renderer: StudioPreviewRenderer): void {
    this.renderers.set(renderer.id, renderer);
  }

  public unregister(id: string): boolean {
    return this.renderers.delete(id);
  }

  public get(id: string): StudioPreviewRenderer | undefined {
    return this.renderers.get(id);
  }

  public list(): StudioPreviewRenderer[] {
    return [...this.renderers.values()];
  }
}

export const previewRendererRegistry = new PreviewRendererRegistry();

// Expose extensible registry globally so user scripts / plugins can register custom preview renderers at runtime
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__leanuiPreviewRegistry = previewRendererRegistry;
}

interface FloatingPreviewWindow {
  winId: string;
  pane: PreviewPaneConfig;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  el: HTMLElement;
}

const floatingPreviewWindows: FloatingPreviewWindow[] = [];
let floatingZCounter = 3200;

export function openFloatingPreviewPanel(
  state: StudioState,
  callbacks: StudioCallbacks | undefined,
  rendererId: string,
  opts: { variant?: string; theme?: string } = {}
): void {
  const renderer = previewRendererRegistry.get(rendererId);
  if (!renderer) {
    showToast(`Unknown preview renderer: ${rendererId}`);
    return;
  }
  const winId = `fprev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const offset = (floatingPreviewWindows.length % 6) * 28;
  const isNarrow = window.innerWidth <= 900;
  const w = isNarrow ? Math.max(300, window.innerWidth - 24) : rendererId === 'tui_live' ? 560 : 420;
  const h = isNarrow ? Math.min(440, window.innerHeight - 140) : rendererId === 'tui_live' ? 420 : 460;
  const x = isNarrow ? 12 : Math.max(24, Math.min(window.innerWidth - w - 24, 140 + offset));
  const y = isNarrow ? 64 + (offset % 60) : Math.max(56, Math.min(window.innerHeight - h - 40, 88 + offset));

  const el = document.createElement('section');
  el.className = 'mprev-float-win';
  el.dataset.floatPreviewId = winId;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  el.style.zIndex = String(++floatingZCounter);

  const win: FloatingPreviewWindow = {
    winId,
    pane: {
      paneId: winId,
      rendererId,
      variant: opts.variant || renderer.variants?.[0]?.id,
      theme: opts.theme || renderer.themes?.[0]?.id
    },
    x,
    y,
    w,
    h,
    zIndex: floatingZCounter,
    el
  };

  el.addEventListener('pointerdown', () => {
    win.zIndex = ++floatingZCounter;
    el.style.zIndex = String(win.zIndex);
  });

  document.body.appendChild(el);
  floatingPreviewWindows.push(win);
  renderFloatingPreviewWindow(win, state, callbacks);
  showToast(`Opened floating preview: ${renderer.label}`);
}

function renderFloatingPreviewWindow(
  win: FloatingPreviewWindow,
  state: StudioState,
  callbacks?: StudioCallbacks
): void {
  const renderer = previewRendererRegistry.get(win.pane.rendererId);
  if (!renderer) return;

  const variantSel =
    renderer.variants && renderer.variants.length > 0
      ? `<select class="mprev-sel" data-fp-variant aria-label="Variant">${renderer.variants
          .map((v) => `<option value="${escapeHtml(v.id)}"${(win.pane.variant || renderer.variants![0].id) === v.id ? ' selected' : ''}>${escapeHtml(v.label)}</option>`)
          .join('')}</select>`
      : '';
  const themeSel =
    renderer.themes && renderer.themes.length > 0
      ? `<select class="mprev-sel" data-fp-theme aria-label="Theme">${renderer.themes
          .map((t) => `<option value="${escapeHtml(t.id)}"${(win.pane.theme || renderer.themes![0].id) === t.id ? ' selected' : ''}>${escapeHtml(t.label)}</option>`)
          .join('')}</select>`
      : '';
  const rendererSel = `<select class="mprev-sel mprev-sel-kind" data-fp-kind aria-label="Preview renderer">${previewRendererRegistry
    .list()
    .map((r) => `<option value="${escapeHtml(r.id)}"${r.id === win.pane.rendererId ? ' selected' : ''}>${escapeHtml(`${r.icon} ${r.shortLabel}`)}</option>`)
    .join('')}</select>`;

  win.el.innerHTML = `
    <header class="mprev-float-head" data-fp-drag>
      <span class="mprev-float-grip" aria-hidden="true">⋮⋮</span>
      ${rendererSel}
      ${variantSel}
      ${themeSel}
      <button type="button" class="mprev-pane-close" data-fp-close title="Close floating preview" aria-label="Close floating preview">×</button>
    </header>
    <div class="mprev-pane-body mprev-float-body"></div>
  `;

  // Wire header drag
  const head = win.el.querySelector<HTMLElement>('[data-fp-drag]')!;
  head.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('select, button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = win.el.offsetLeft;
    const origY = win.el.offsetTop;
    const onMove = (ev: PointerEvent) => {
      win.x = Math.max(0, Math.min(window.innerWidth - 120, origX + (ev.clientX - startX)));
      win.y = Math.max(40, Math.min(window.innerHeight - 60, origY + (ev.clientY - startY)));
      win.el.style.left = `${win.x}px`;
      win.el.style.top = `${win.y}px`;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  win.el.querySelector<HTMLSelectElement>('[data-fp-kind]')?.addEventListener('change', (e) => {
    win.pane.rendererId = (e.target as HTMLSelectElement).value;
    win.pane.variant = undefined;
    win.pane.theme = undefined;
    renderFloatingPreviewWindow(win, state, callbacks);
  });
  win.el.querySelector<HTMLSelectElement>('[data-fp-variant]')?.addEventListener('change', (e) => {
    win.pane.variant = (e.target as HTMLSelectElement).value;
    renderFloatingPreviewWindow(win, state, callbacks);
  });
  win.el.querySelector<HTMLSelectElement>('[data-fp-theme]')?.addEventListener('change', (e) => {
    win.pane.theme = (e.target as HTMLSelectElement).value;
    renderFloatingPreviewWindow(win, state, callbacks);
  });
  win.el.querySelector<HTMLButtonElement>('[data-fp-close]')?.addEventListener('click', () => {
    win.el.remove();
    const idx = floatingPreviewWindows.findIndex((w) => w.winId === win.winId);
    if (idx >= 0) floatingPreviewWindows.splice(idx, 1);
  });

  const bodyEl = win.el.querySelector<HTMLElement>('.mprev-float-body')!;
  const graph = toRuntimeGraph(state);
  renderer.render({
    hostEl: bodyEl,
    state,
    callbacks,
    graph,
    rtState: state.runtimeState,
    pane: win.pane,
    mutateState: (nextState, actionName, actionNodeId) => {
      const prevState = cloneGraph(state.runtimeState);
      state.runtimeState = nextState;
      recordRuntimeStep(state, actionName, prevState, { sourceNodeId: actionNodeId });
      callbacks?.refreshAll({ rebuildPreview: false, skipInspector: true });
      callbacks?.renderDebugger();
      callbacks?.renderRuntimeMonitor?.();
      syncMultiPreviewHost(state, callbacks);
    },
    requestRerender: () => syncMultiPreviewHost(state, callbacks)
  });
}

/* =========================================================================
 * BUILT-IN PREVIEW RENDERERS (WEB, TUI ENGINE, BROWSER BUNDLE, MOBILE, A11Y, STATE)
 * ========================================================================= */

let latestBuiltBrowserHtml: string | null = null;
const tuiFocusByPane = new Map<string, number>();

export function setLatestBuiltBrowserHtml(html: string): void {
  latestBuiltBrowserHtml = html;
}

// 1. Live Web / DOM UI Renderer
previewRendererRegistry.register({
  id: 'web_live',
  label: 'Interactive Web / DOM UI',
  shortLabel: 'Web UI',
  category: 'web',
  icon: '▶',
  description: 'Full live interactive HTML/CSS ViewModel renderer with live bindings & themes',
  render: (ctx) => {
    const wrap = document.createElement('div');
    wrap.className = 'mprev-web-wrap scroller';
    ctx.hostEl.innerHTML = '';
    ctx.hostEl.appendChild(wrap);
    renderLiveModuleUi({
      mountEl: wrap,
      graph: ctx.graph,
      rtState: ctx.rtState,
      locale: ctx.state.previewLocale,
      onStateMutated: (nextState, actionName, actionNodeId) => {
        ctx.mutateState(nextState, actionName, actionNodeId);
      }
    });
  }
});

// 2. Full Interactive TUI Rendering Engine (Character-Cell Terminal Buffer + Keyboard + Mouse!)
previewRendererRegistry.register({
  id: 'tui_live',
  label: 'Interactive TUI Terminal Engine',
  shortLabel: 'TUI Live',
  category: 'tui',
  icon: '▤',
  description: 'Authentic 2D character-cell terminal renderer with 7 TUI framework styles, 6 ANSI themes, keyboard focus & clickable widgets',
  variants: (Object.keys(TUI_FRAMEWORK_CHROME) as TuiFrameworkStyle[]).map((id) => ({
    id,
    label: TUI_FRAMEWORK_CHROME[id].label
  })),
  themes: (Object.keys(TUI_THEMES) as TuiColorThemeId[]).map((id) => ({
    id,
    label: TUI_THEMES[id].label
  })),
  render: (ctx) => {
    const fw = ((ctx.pane.variant as TuiFrameworkStyle) in TUI_FRAMEWORK_CHROME
      ? (ctx.pane.variant as TuiFrameworkStyle)
      : 'ratatui');
    const theme = ((ctx.pane.theme as TuiColorThemeId) in TUI_THEMES
      ? (ctx.pane.theme as TuiColorThemeId)
      : 'dark_ansi');

    const focusedIdx = tuiFocusByPane.get(ctx.pane.paneId) ?? 0;
    const hostW = ctx.hostEl.clientWidth || 340;
    const cols = Math.max(30, Math.min(92, Math.floor((hostW - 26) / 7.2)));
    const rows = 21;

    const buf = renderGraphToTuiBuffer(ctx.graph, ctx.rtState, {
      cols,
      rows,
      framework: fw,
      theme,
      focusedIndex: focusedIdx
    });

    ctx.hostEl.innerHTML = `
      <div class="mprev-tui-host" tabindex="0" data-tui-pane="${escapeHtml(ctx.pane.paneId)}">
        ${renderTuiBufferToHtml(buf)}
      </div>
    `;

    const tuiHost = ctx.hostEl.querySelector<HTMLElement>('.mprev-tui-host');
    if (!tuiHost) return;

    const activateWidget = (widgetId: string) => {
      const wIdx = buf.widgets.findIndex((w) => w.id === widgetId);
      if (wIdx === -1) return;
      const widget = buf.widgets[wIdx];
      tuiFocusByPane.set(ctx.pane.paneId, wIdx);
      if (widget.kind === 'input' && widget.stateField) {
        const curVal = String(ctx.rtState[widget.stateField] ?? '');
        const nextVal = window.prompt(`TUI Input (${widget.label}):`, curVal);
        if (nextVal === null) return;
        const res = triggerTuiWidgetInteraction(ctx.graph, ctx.rtState, widget, nextVal);
        if (res) ctx.mutateState(res.nextState, res.actionName, res.actionNodeId);
        return;
      }
      const res = triggerTuiWidgetInteraction(ctx.graph, ctx.rtState, widget);
      if (res) {
        ctx.mutateState(res.nextState, res.actionName, res.actionNodeId);
      } else {
        ctx.requestRerender();
      }
    };

    tuiHost.addEventListener('click', (e) => {
      const wEl = (e.target as HTMLElement).closest<HTMLElement>('[data-tui-widget]');
      if (wEl?.dataset.tuiWidget) {
        e.stopPropagation();
        activateWidget(wEl.dataset.tuiWidget);
      }
      tuiHost.focus({ preventScroll: true });
    });

    tuiHost.addEventListener('keydown', (e) => {
      if (buf.widgets.length === 0) return;
      const cur = tuiFocusByPane.get(ctx.pane.paneId) ?? 0;
      if (e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        const next = e.shiftKey
          ? (cur - 1 + buf.widgets.length) % buf.widgets.length
          : (cur + 1) % buf.widgets.length;
        tuiFocusByPane.set(ctx.pane.paneId, next);
        ctx.requestRerender();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = (cur - 1 + buf.widgets.length) % buf.widgets.length;
        tuiFocusByPane.set(ctx.pane.paneId, prev);
        ctx.requestRerender();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const target = buf.widgets[cur % buf.widgets.length];
        if (target) activateWidget(target.id);
      } else if (/^[1-9]$/.test(e.key)) {
        const byKey = buf.widgets.find((w) => w.hotkey === e.key);
        if (byKey) {
          e.preventDefault();
          activateWidget(byKey.id);
        }
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        syncRuntimeStateSchema(ctx.state, true);
        ctx.callbacks?.refreshAll({ rebuildPreview: true });
      }
    });
  }
});

// 3. Built Browser Target Sandbox (Compiled Standalone HTML5 App in Sandboxed Iframe)
previewRendererRegistry.register({
  id: 'browser_bundle',
  label: 'Built Browser Target Sandbox',
  shortLabel: 'HTML5 Build',
  category: 'web',
  icon: '🌐',
  description: 'Compiles and executes the standalone HTML5/JS browser target inside a live sandboxed iframe',
  render: (ctx) => {
    const html = latestBuiltBrowserHtml && ctx.pane.variant === 'dist'
      ? latestBuiltBrowserHtml
      : generateStandaloneHtml(ctx.graph);
    ctx.hostEl.innerHTML = `
      <div class="mprev-sandbox-wrap">
        <div class="mprev-sandbox-bar">
          <span>Compiled Standalone HTML5 (${(html.length / 1024).toFixed(1)} KB)</span>
          <button type="button" class="mprev-mini-btn" data-mprev-rebuild>↻ Rebuild</button>
        </div>
        <iframe class="mprev-sandbox-iframe" sandbox="allow-scripts" title="Built Browser Target Preview"></iframe>
      </div>
    `;
    const iframe = ctx.hostEl.querySelector<HTMLIFrameElement>('.mprev-sandbox-iframe');
    if (iframe) iframe.srcdoc = html;
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-mprev-rebuild]')?.addEventListener('click', () => {
      latestBuiltBrowserHtml = generateStandaloneHtml(ctx.graph);
      ctx.requestRerender();
      showToast('Rebuilt standalone HTML5 browser bundle');
    });
  }
});

// 4. Mobile Device Frame Renderer (iOS / Android / Flutter Viewport Simulation)
previewRendererRegistry.register({
  id: 'mobile_frame',
  label: 'Mobile Device Frame',
  shortLabel: 'Mobile',
  category: 'mobile',
  icon: '📱',
  description: 'Interactive mobile device bezel preview with iOS/Android status bar & safe-area simulation',
  variants: [
    { id: 'ios', label: 'iOS Portrait (390×844)' },
    { id: 'android', label: 'Android Material (412×915)' },
    { id: 'landscape', label: 'Mobile Landscape' }
  ],
  render: (ctx) => {
    const variant = ctx.pane.variant || 'ios';
    ctx.hostEl.innerHTML = `
      <div class="mprev-mobile-stage scroller">
        <div class="mprev-phone-bezel is-${escapeHtml(variant)}">
          <div class="mprev-phone-status">
            <span>9:41</span>
            <span class="mprev-phone-island"></span>
            <span>5G 100%</span>
          </div>
          <div class="mprev-phone-screen scroller"></div>
          <div class="mprev-phone-home"></div>
        </div>
      </div>
    `;
    const screen = ctx.hostEl.querySelector<HTMLElement>('.mprev-phone-screen');
    if (screen) {
      renderLiveModuleUi({
        mountEl: screen,
        graph: ctx.graph,
        rtState: ctx.rtState,
        locale: ctx.state.previewLocale,
        onStateMutated: (nextState, actionName, actionNodeId) => {
          ctx.mutateState(nextState, actionName, actionNodeId);
        }
      });
    }
  }
});

// 5. Structural Wireframe & A11y Blueprint Renderer
previewRendererRegistry.register({
  id: 'wireframe_a11y',
  label: 'Wireframe & A11y Blueprint',
  shortLabel: 'Wireframe',
  category: 'formal',
  icon: '◫',
  description: 'Semantic UI hierarchy, ARIA role audit, tab-order map & interactive control inventory',
  render: (ctx) => {
    const views = ctx.graph.nodes.filter((n) => n.category === 'view');
    const interactive = views.filter((n) => ['button', 'input', 'textarea', 'select', 'toggle', 'slider'].includes(n.kind));
    const roleMap: Record<string, string> = {
      button: 'role="button"',
      input: 'role="textbox"',
      toggle: 'role="switch"',
      list: 'role="list"',
      table: 'role="table"',
      tabs: 'role="tablist"',
      modal: 'role="dialog"',
      text: 'semantic text'
    };
    ctx.hostEl.innerHTML = `
      <div class="mprev-a11y-wrap scroller">
        <div class="mprev-a11y-summary">
          <span><b>${views.length}</b> view nodes</span>
          <span><b>${interactive.length}</b> focusable controls</span>
          <span><b>${getNodesByKind(ctx.graph.nodes, 'invariant').length}</b> invariants</span>
        </div>
        <div class="mprev-a11y-tree">
          ${views
            .map((v, idx) => {
              const label = (v as { label?: string; staticText?: string; name?: string }).label || (v as { staticText?: string }).staticText || v.id;
              const isFocus = interactive.includes(v);
              return `<div class="mprev-a11y-row">
                <span class="mprev-a11y-tab">${isFocus ? `Tab #${interactive.indexOf(v) + 1}` : `#${idx + 1}`}</span>
                <span class="mprev-a11y-kind">${escapeHtml(v.kind)}</span>
                <span class="mprev-a11y-lbl">${escapeHtml(label)}</span>
                <span class="mprev-a11y-role">${escapeHtml(roleMap[v.kind] || 'region')}</span>
              </div>`;
            })
            .join('') || '<div class="mprev-empty">No view nodes in module.</div>'}
        </div>
      </div>
    `;
  }
});

// 6. Live Reactive State, Computed & Proof Matrix
previewRendererRegistry.register({
  id: 'state_matrix',
  label: 'Live State & Proof Matrix',
  shortLabel: 'State Matrix',
  category: 'formal',
  icon: '✓',
  description: 'Real-time reactive dashboard of states, computed formulas, clickable actions & formal invariants',
  render: (ctx) => {
    const summary = evaluateModuleSummary(ctx.graph, ctx.rtState);
    const acts = getNodesByKind(ctx.graph.nodes, 'action');
    ctx.hostEl.innerHTML = `
      <div class="mprev-matrix-wrap scroller">
        <div class="mprev-matrix-sec">
          <div class="mprev-matrix-hd">Actions (${acts.length})</div>
          <div class="mprev-matrix-acts">
            ${acts
              .map((a) => `<button type="button" class="mprev-mini-btn accent" data-mprev-act="${escapeHtml(a.name)}">⚡ ${escapeHtml(a.name)}</button>`)
              .join('') || '<span class="mprev-muted">None</span>'}
          </div>
        </div>
        <div class="mprev-matrix-sec">
          <div class="mprev-matrix-hd">Live State &amp; Computed</div>
          ${summary.states
            .map((s) => `<div class="mprev-matrix-row"><span>${escapeHtml(s.name)}</span><code>${escapeHtml(s.value)}</code></div>`)
            .join('')}
          ${summary.computeds
            .map((c) => `<div class="mprev-matrix-row"><span>Σ ${escapeHtml(c.name)}</span><code>${escapeHtml(c.value)}</code></div>`)
            .join('')}
        </div>
        <div class="mprev-matrix-sec">
          <div class="mprev-matrix-hd">Invariants (${summary.allHold ? '✓ All Hold' : '✗ Violated'})</div>
          ${summary.invariants
            .map((i) => `<div class="mprev-matrix-row ${i.holds ? 'ok' : 'err'}"><span>${i.holds ? '✓' : '✗'} ${escapeHtml(i.name)}</span><code>${escapeHtml(i.expr)}</code></div>`)
            .join('') || '<div class="mprev-muted">No invariants</div>'}
        </div>
      </div>
    `;
    ctx.hostEl.querySelectorAll<HTMLButtonElement>('[data-mprev-act]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = acts.find((a) => a.name === b.dataset.mprevAct);
        if (!act) return;
        const next = applyActionToState(ctx.graph, act, cloneGraph(ctx.rtState));
        ctx.mutateState(next, act.name, act.id);
      });
    });
  }
});

// 7. Interactive Proof-Carrying LLVM IR, Alive2 BitVec TV, Constant-Time/WCET, IrToLean & GraphIR Workbench
interface LlvmWorkbenchPaneState {
  subTab: 'ir' | 'cfg' | 'tv' | 'security_wcet' | 'ir_to_lean' | 'graph_ir' | 'sandbox';
  selectedFn: string;
  passes: LlvmOptPassId[];
  customIr: string | null;
  simd: 'off' | 'simd_4xi32' | 'simd_4xf64';
  profile: 'proof_carrying_assume' | 'const_time_crypto' | 'ebpf_wcet_safe' | 'standard';
  irLeanVerdict?: { status: 'idle' | 'running' | 'proved' | 'failed'; message: string };
  graphIrVerdict?: { status: 'idle' | 'running' | 'proved' | 'failed'; message: string };
  tvVerdict?: { status: 'idle' | 'running' | 'proved' | 'failed'; message: string };
  secWcetVerdict?: { status: 'idle' | 'running' | 'proved' | 'failed'; message: string };
}
const llvmPaneState = new Map<string, LlvmWorkbenchPaneState>();

previewRendererRegistry.register({
  id: 'llvm_ir_workbench',
  label: 'Proof-Carrying LLVM IR, Alive2 TV, CT/WCET & GraphIR Workbench',
  shortLabel: 'LLVM IR / Lean',
  category: 'formal',
  icon: '⚙',
  description: 'Proof-Carrying LLVM 18+/21 IR (.ll) compiler, Alive2/Lean-MLIR BitVec 64 Translation Validation, Constant-Time Crypto & eBPF/WCET auditor, Osprey IrToLean & Self-Verifying GraphIR',
  variants: [
    { id: 'native_auto', label: 'Native Auto' },
    { id: 'x86_64-unknown-linux-gnu', label: 'x86_64 Linux' },
    { id: 'aarch64-apple-darwin', label: 'ARM64 macOS' },
    { id: 'x86_64-pc-windows-msvc', label: 'x86_64 Win64' },
    { id: 'wasm32-unknown-unknown', label: 'WASM32' },
    { id: 'riscv64-unknown-elf', label: 'RISC-V 64' }
  ],
  themes: [
    { id: 'O2', label: '-O2 (Prod)' },
    { id: 'O0', label: '-O0 (Raw)' },
    { id: 'O1', label: '-O1' },
    { id: 'O3', label: '-O3 (Max)' },
    { id: 'Os', label: '-Os (Size)' },
    { id: 'Oz', label: '-Oz (Min)' }
  ],
  render: (ctx) => {
    const key = ctx.pane.paneId;
    let st = llvmPaneState.get(key);
    if (!st) {
      st = {
        subTab: 'ir',
        selectedFn: '',
        passes: ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg'],
        customIr: null,
        simd: 'off',
        profile: 'proof_carrying_assume'
      };
      llvmPaneState.set(key, st);
    }
    const triple = ctx.pane.variant || 'native_auto';
    const optLevel = ctx.pane.theme || 'O2';
    const baseIr =
      st.customIr !== null
        ? st.customIr
        : defaultCodegenRegistry.generateSingle('llvm_ir', ctx.graph, {
            targetTriple: triple,
            optLevel,
            vectorizeSimd: st.simd,
            proofCarryingProfile: st.profile
          });

    const pipe = runLlvmIrPasses(baseIr, st.passes);
    const analysis = pipe.analysis;
    const m = analysis.metrics;
    const fnNames = analysis.functions.map((f) => f.name);
    if (!st.selectedFn || !fnNames.includes(st.selectedFn)) {
      st.selectedFn = fnNames.find((n) => n.endsWith('_dispatch')) || fnNames[0] || '';
    }
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const cfgSvg = renderLlvmCfgSvg(analysis, st.selectedFn, theme);

    const irToLeanRes = convertLlvmIrToLean(pipe.outputIr, {
      moduleName: st.customIr !== null ? undefined : ctx.graph.title,
      graphRefinement:
        st.customIr === null
          ? {
              graphTitle: ctx.graph.title || 'App',
              nodeCount: ctx.graph.nodes.length,
              edgeCount: ctx.graph.edges.length,
              stateFieldCount: getNodesByKind(ctx.graph.nodes, 'state').length,
              invariantCount: getNodesByKind(ctx.graph.nodes, 'invariant').length
            }
          : undefined
    });
    const own = irToLeanRes.ownership;
    const graphIrRes = convertGraphIrToLean(lowerSpecGraphToGraphIr(ctx.graph));
    const tvRes = validateLlvmPassRefinement(baseIr, pipe.outputIr, {
      moduleName: st.customIr !== null ? undefined : ctx.graph.title,
      appliedRules: pipe.appliedPeepholeRules
    });
    const secWcetRes = auditLlvmSecurityAndWcet(pipe.outputIr, {
      moduleName: st.customIr !== null ? undefined : ctx.graph.title
    });

    const highlightedIr = pipe.outputIr
      .split('\n')
      .map((line, idx) => `<div style="display:flex;gap:10px;line-height:1.45"><span style="opacity:.45;user-select:none;min-width:28px;text-align:right">${idx + 1}</span><span>${highlightLlvmIrLine(line)}</span></div>`)
      .join('');

    const renderHighlightedLean = (code: string) =>
      code
        .split('\n')
        .map((line, idx) => `<div style="display:flex;gap:10px;line-height:1.42"><span style="opacity:.45;user-select:none;min-width:28px;text-align:right">${idx + 1}</span><span>${highlightLeanLine(line)}</span></div>`)
        .join('');

    const allDiags = [
      ...analysis.diagnostics,
      ...own.diagnostics.map((d) => ({
        severity: d.severity,
        code: d.code,
        line: d.line,
        message: d.message
      })),
      ...secWcetRes.diagnostics.map((d) => ({
        severity: d.severity,
        code: d.code,
        line: d.line,
        message: d.message
      }))
    ];

    const diagHtml =
      allDiags.length > 0
        ? allDiags
            .slice(0, 6)
            .map(
              (d) =>
                `<div style="font-size:11px;padding:3px 6px;border-radius:4px;background:${d.severity === 'error' ? 'rgba(239,68,68,.16)' : d.severity === 'warning' ? 'rgba(245,158,11,.15)' : 'rgba(59,130,246,.14)'};margin-bottom:3px"><strong>[${d.code}]</strong> L${d.line}: ${escapeHtml(d.message)}</div>`
            )
            .join('')
        : '<div style="font-size:11px;color:#10b981;padding:2px 0">✓ SSA, CFG, Allocation Ledger, Constant-Time &amp; eBPF/WCET Verified — 0 errors, 0 timing leaks, 0 memory faults</div>';

    const renderVerdictBadge = (v?: { status: 'idle' | 'running' | 'proved' | 'failed'; message: string }) => {
      if (!v || v.status === 'idle') return '';
      const bg =
        v.status === 'proved'
          ? 'rgba(16,185,129,.2);color:#10b981'
          : v.status === 'failed'
            ? 'rgba(239,68,68,.2);color:#ef4444'
            : 'rgba(59,130,246,.2);color:#60a5fa';
      return `<span role="status" aria-live="polite" style="padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700;background:${bg}">${escapeHtml(v.message)}</span>`;
    };

    let bodyHtml = '';
    if (st.subTab === 'ir') {
      bodyHtml = `<pre style="margin:0;font-family:var(--font-mono,ui-monospace,monospace);font-size:11.5px;white-space:pre">${highlightedIr}</pre>`;
    } else if (st.subTab === 'cfg') {
      bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
        <div style="display:flex;align-items:center;gap:6px;font-size:11px">
          <span>Function CFG:</span>
          <select data-llvm-fn class="mprev-sel">${fnNames.map((fn) => `<option value="${escapeHtml(fn)}"${fn === st!.selectedFn ? ' selected' : ''}>${escapeHtml(fn)}</option>`).join('')}</select>
        </div>
        ${cfgSvg}
      </div>`;
    } else if (st.subTab === 'tv') {
      const thmsHtml = tvRes.theorems
        .slice(0, 8)
        .map(
          (t) =>
            `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 7px;border:1px solid rgba(148,163,184,.2);border-radius:5px;background:rgba(15,23,42,.45);font-size:11px">
              <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
                <code style="font-weight:700;color:${t.ok ? '#34d399' : '#f87171'}">${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</code>
                <span style="opacity:.72;font-size:10px">${escapeHtml(t.scope)}</span>
                <div>${renderMathML(t.formula, { display: 'inline' })}</div>
              </div>
              <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:${t.ok ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'}">${t.ok ? 'QED' : 'Mismatch'}</span>
            </div>`
        )
        .join('');
      const rulesBanner =
        tvRes.appliedRules.length > 0
          ? `<div style="font-size:11px;padding:5px 8px;border-radius:5px;background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.25)"><strong>⚡ ${tvRes.appliedRules.length} Certified InstCombine Peephole Rewrite(s):</strong> ${tvRes.appliedRules
              .slice(0, 6)
              .map((r) => `<code>${escapeHtml(r.ruleId)}</code> (L${r.line})`)
              .join(' · ')}</div>`
          : `<div style="font-size:11px;opacity:.75;padding:4px 6px">Peephole Library Ready: ${VERIFIED_PEEPHOLE_RULES.length} universal Lean 4 <code>BitVec 64</code> rewrite laws active (try loading <em>Alive2 Peephole Opt Showcase</em> in Edit Raw IR).</div>`;
      const vecRows = tvRes.vectors
        .slice(0, 12)
        .map(
          (v) =>
            `<tr>
              <th scope="row" style="text-align:left;padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">${escapeHtml(v.functionName)}</th>
              <td style="padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">(${escapeHtml(v.inputs.join(', '))})</td>
              <td style="padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">${escapeHtml(v.srcOutput)}</td>
              <td style="padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">${escapeHtml(v.tgtOutput)}</td>
              <td style="padding:3px 6px;font-size:10.5px;font-weight:700;color:${v.refined ? '#10b981' : '#ef4444'};border-bottom:1px solid rgba(148,163,184,.12)">${v.refined ? (v.exploitedPoison ? '✓ poison ⊑ tgt' : '✓ src ⊑ tgt') : '✗ MISCOMPILE'}</td>
            </tr>`
        )
        .join('');
      bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px">
          <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px">
            <strong style="color:#e2e8f0">Alive2 / Lean-MLIR BitVec 64 Translation Validation (src ⊑ tgt)</strong>
            <span style="padding:1px 6px;border-radius:999px;background:${tvRes.refined ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'};font-weight:700">${tvRes.refined ? `✓ ${tvRes.vectorsPassed}/${tvRes.vectorsTested} Vectors Refined (-${tvRes.instructionDelta} ops)` : `✗ ${tvRes.miscompilations.length} Miscompilation(s)`}</span>
            ${renderVerdictBadge(st.tvVerdict)}
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" class="mprev-mini-btn accent" data-llvm-prove-tv>λ Prove Refinement in Real Lean 4</button>
            <button type="button" class="mprev-mini-btn" data-llvm-dl-tv>⬇ tv.lean</button>
          </div>
        </div>
        ${rulesBanner}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px">${thmsHtml}</div>
        <div tabindex="0" role="region" aria-label="Differential BitVec 64 Refinement Vectors" style="overflow:auto;max-height:170px;border:1px solid rgba(148,163,184,.18);border-radius:5px">
          <table style="width:100%;border-collapse:separate;border-spacing:0">
            <thead style="position:sticky;top:0;background:#0f172a">
              <tr style="font-size:10px;text-transform:uppercase;letter-spacing:.04em;opacity:.8">
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">Function</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">BitVec64 Inputs</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">Before Opt (src)</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">After Opt (tgt)</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">Refinement</th>
              </tr>
            </thead>
            <tbody>${vecRows || '<tr><td colspan="5" style="padding:6px;opacity:.7;font-size:11px">No shared functions to differentially evaluate.</td></tr>'}</tbody>
          </table>
        </div>
        <pre style="margin:0;padding:6px;border-radius:5px;border:1px solid rgba(148,163,184,.18);background:#070c18;font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;white-space:pre;overflow:auto;max-height:240px">${renderHighlightedLean(tvRes.leanCode)}</pre>
      </div>`;
    } else if (st.subTab === 'security_wcet') {
      const ct = secWcetRes.constantTime;
      const wc = secWcetRes.wcet;
      const stackPct = Math.min(100, Math.round((wc.maxObservedStackBytes / Math.max(1, wc.policy.maxStackBytes)) * 100));
      const wcetPct = Math.min(100, Math.round((wc.maxObservedWcetCycles / Math.max(1, wc.policy.maxWcetCycles)) * 100));
      const thmsHtml = secWcetRes.theorems
        .map(
          (t) =>
            `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 7px;border:1px solid rgba(148,163,184,.2);border-radius:5px;background:rgba(15,23,42,.45);font-size:11px">
              <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
                <code style="font-weight:700;color:${t.ok ? '#34d399' : '#f87171'}">${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</code>
                <span style="opacity:.72;font-size:10px">${escapeHtml(t.scope)}</span>
                <div>${renderMathML(t.formula, { display: 'inline' })}</div>
              </div>
              <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:${t.ok ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'}">${t.ok ? 'Safe' : 'Violation'}</span>
            </div>`
        )
        .join('');
      const fnRows = wc.functions
        .map((wf) => {
          const cf = ct.functions.find((c) => c.functionName === wf.functionName);
          return `<tr>
            <th scope="row" style="text-align:left;padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">${escapeHtml(wf.functionName)}</th>
            <td style="padding:3px 6px;font-size:10.5px;color:${cf?.constantTimeSafe ? '#10b981' : '#ef4444'};border-bottom:1px solid rgba(148,163,184,.12)">${cf?.constantTimeSafe ? '✓ CT Safe' : `✗ ${cf?.secretBranchCount ?? 0}br/${cf?.secretMemIndexCount ?? 0}mem/${cf?.secretVarLatencyDivCount ?? 0}div`}</td>
            <td style="padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">${wf.stackBytes}B / ${wc.policy.maxStackBytes}B</td>
            <td style="padding:3px 6px;font-family:var(--font-mono,monospace);font-size:10.5px;border-bottom:1px solid rgba(148,163,184,.12)">${wf.wcetCycles} cyc</td>
            <td style="padding:3px 6px;font-size:10.5px;color:${wf.ebpfSafe ? '#10b981' : '#f59e0b'};border-bottom:1px solid rgba(148,163,184,.12)">${wf.ebpfSafe ? '✓ eBPF Ready' : `${wf.heapCallCount > 0 ? 'Heap ' : ''}${wf.hasBackEdgeCycle ? 'Loop ' : ''}${!wf.stackWithinBudget ? 'Stack>512B' : ''}`}</td>
          </tr>`;
        })
        .join('');
      bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px">
          <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px">
            <strong style="color:#e2e8f0">Constant-Time Crypto (LLVM013–015) &amp; eBPF/WCET Resource Audit (LLVM016–018)</strong>
            ${renderVerdictBadge(st.secWcetVerdict)}
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" class="mprev-mini-btn accent" data-llvm-prove-sec-wcet>λ Prove CT &amp; WCET in Real Lean 4</button>
            <button type="button" class="mprev-mini-btn" data-llvm-dl-sec-wcet>⬇ security_wcet.lean</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;padding:6px 8px;border:1px solid rgba(148,163,184,.2);border-radius:6px;background:rgba(15,23,42,.5)">
          <div style="display:flex;flex-direction:column;gap:3px;font-size:11px">
            <label for="llvm-stack-meter-${escapeHtml(key)}">Static Stack Ceiling: <strong>${wc.maxObservedStackBytes}B / ${wc.policy.maxStackBytes}B</strong> (${stackPct}%)</label>
            <progress id="llvm-stack-meter-${escapeHtml(key)}" max="${wc.policy.maxStackBytes}" value="${Math.min(wc.maxObservedStackBytes, wc.policy.maxStackBytes)}" style="width:100%;accent-color:${wc.maxObservedStackBytes <= wc.policy.maxStackBytes ? '#10b981' : '#ef4444'}"></progress>
          </div>
          <div style="display:flex;flex-direction:column;gap:3px;font-size:11px">
            <label for="llvm-wcet-meter-${escapeHtml(key)}">Peak DAG WCET Cycles: <strong>${wc.maxObservedWcetCycles} / ${wc.policy.maxWcetCycles} cyc</strong> (${wcetPct}%)</label>
            <progress id="llvm-wcet-meter-${escapeHtml(key)}" max="${wc.policy.maxWcetCycles}" value="${Math.min(wc.maxObservedWcetCycles, wc.policy.maxWcetCycles)}" style="width:100%;accent-color:${wc.maxObservedWcetCycles <= wc.policy.maxWcetCycles ? '#38bdf8' : '#ef4444'}"></progress>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px">${thmsHtml}</div>
        <div tabindex="0" role="region" aria-label="Per-Function Constant-Time and WCET Audit" style="overflow:auto;max-height:150px;border:1px solid rgba(148,163,184,.18);border-radius:5px">
          <table style="width:100%;border-collapse:separate;border-spacing:0">
            <thead style="position:sticky;top:0;background:#0f172a">
              <tr style="font-size:10px;text-transform:uppercase;letter-spacing:.04em;opacity:.8">
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">Function</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">Constant-Time</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">Stack</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">WCET</th>
                <th scope="col" style="text-align:left;padding:4px 6px;border-bottom:1px solid rgba(148,163,184,.25)">eBPF Policy</th>
              </tr>
            </thead>
            <tbody>${fnRows}</tbody>
          </table>
        </div>
        <pre style="margin:0;padding:6px;border-radius:5px;border:1px solid rgba(148,163,184,.18);background:#070c18;font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;white-space:pre;overflow:auto;max-height:220px">${renderHighlightedLean(secWcetRes.leanCode)}</pre>
      </div>`;
    } else if (st.subTab === 'ir_to_lean') {
      const thmsHtml = irToLeanRes.theorems
        .map(
          (t) =>
            `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 7px;border:1px solid rgba(148,163,184,.2);border-radius:5px;background:rgba(15,23,42,.45);font-size:11px">
              <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
                <code style="font-weight:700;color:${t.ok ? '#34d399' : '#f87171'}">${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</code>
                <span style="opacity:.7;font-size:10px">${escapeHtml(t.scope)}</span>
                <div>${renderMathML(t.formula, { display: 'inline' })}</div>
              </div>
              <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:${t.ok ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'}">${t.ok ? 'Proved' : 'Refuted'}</span>
            </div>`
        )
        .join('');
      bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px">
          <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px">
            <strong style="color:#e2e8f0">Osprey-Style IrToLean (LlvmSubset + Allocation Ledger)</strong>
            <span style="padding:1px 6px;border-radius:999px;background:${own.memorySafe ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'};font-weight:700">${own.memorySafe ? `✓ 0 UAF · 0 Double-Free · 0 Leaks (${own.allocs.length} allocs)` : `✗ ${own.uafCount} UAF · ${own.doubleFreeCount} DF · ${own.leakCount} Leaks`}</span>
            ${renderVerdictBadge(st.irLeanVerdict)}
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" class="mprev-mini-btn accent" data-llvm-prove-ir-lean>λ Prove in Real Lean 4</button>
            <button type="button" class="mprev-mini-btn" data-llvm-dl-ir-lean>⬇ .lean</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px">${thmsHtml}</div>
        <pre style="margin:0;padding:6px;border-radius:5px;border:1px solid rgba(148,163,184,.18);background:#070c18;font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;white-space:pre;overflow:auto;max-height:360px">${renderHighlightedLean(irToLeanRes.leanCode)}</pre>
      </div>`;
    } else if (st.subTab === 'graph_ir') {
      const gir = graphIrRes.graphIr;
      const checksHtml = gir.checks
        .map(
          (c) =>
            `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 7px;border:1px solid rgba(148,163,184,.2);border-radius:5px;background:rgba(15,23,42,.45);font-size:11px">
              <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
                <code style="font-weight:700;color:${c.ok ? '#34d399' : '#f87171'}">${c.ok ? '✓' : '✗'} ${escapeHtml(c.id)}</code>
                <span style="opacity:.72;font-size:10px">${escapeHtml(c.detail)}</span>
                <div>${renderMathML(c.formula, { display: 'inline' })}</div>
              </div>
              <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:${c.ok ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'}">${c.ok ? 'Valid' : 'Failed'}</span>
            </div>`
        )
        .join('');
      bodyHtml = `<div style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px">
          <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px">
            <strong style="color:#e2e8f0">Self-Verifying SSA Node Graph IR (${gir.stats.nodeCount} nodes · ${gir.stats.edgeCount} edges · ${gir.stats.estimatedStackBytes}B stack · ~${gir.stats.estimatedWcetCycles} cyc)</strong>
            ${renderVerdictBadge(st.graphIrVerdict)}
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" class="mprev-mini-btn accent" data-llvm-prove-graph-ir>λ Prove GraphIR in Real Lean 4</button>
            <button type="button" class="mprev-mini-btn" data-llvm-dl-graph-ir>⬇ graph_ir.lean</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px">${checksHtml}</div>
        <pre style="margin:0;padding:6px;border-radius:5px;border:1px solid rgba(148,163,184,.18);background:#070c18;font-family:var(--font-mono,ui-monospace,monospace);font-size:11px;white-space:pre;overflow:auto;max-height:360px">${renderHighlightedLean(graphIrRes.leanCode)}</pre>
      </div>`;
    } else {
      bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px;height:100%">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-size:11px">
          <span style="opacity:.8">Load arbitrary LLVM IR (.ll) to verify with Alive2 TV, Constant-Time, eBPF/WCET &amp; IrToLean:</span>
          ${ARBITRARY_LLVM_IR_SAMPLES.map(
            (s) =>
              `<button type="button" class="mprev-mini-btn" data-llvm-sample="${escapeHtml(s.id)}" title="${escapeHtml(s.description)}">${s.expectedSafe ? '✓' : '✗'} ${escapeHtml(s.label)}</button>`
          ).join('')}
        </div>
        <textarea data-llvm-editor spellcheck="false" style="flex:1;min-height:200px;width:100%;box-sizing:border-box;font-family:var(--font-mono,ui-monospace,monospace);font-size:11.5px;background:#0b1020;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:8px">${escapeHtml(baseIr)}</textarea>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="mprev-mini-btn accent" data-llvm-apply-raw>▶ Verify &amp; Run Passes</button>
          <button type="button" class="mprev-mini-btn accent" data-llvm-apply-tv>⊑ Run Alive2 TV</button>
          <button type="button" class="mprev-mini-btn accent" data-llvm-apply-sec>🛡 Audit CT &amp; WCET</button>
          <button type="button" class="mprev-mini-btn accent" data-llvm-apply-to-lean>λ Convert to Lean 4</button>
        </div>
      </div>`;
    }

    const tabs: Array<{ id: LlvmWorkbenchPaneState['subTab']; label: string }> = [
      { id: 'ir', label: '⚙ Raw IR' },
      { id: 'cfg', label: '🔀 CFG' },
      { id: 'tv', label: '⊑ Refine (TV)' },
      { id: 'security_wcet', label: '🛡 CT & WCET' },
      { id: 'ir_to_lean', label: 'λ IR → Lean 4' },
      { id: 'graph_ir', label: '⬡ Graph IR' },
      { id: 'sandbox', label: '✎ Edit IR' }
    ];

    ctx.hostEl.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;min-height:0;gap:6px;padding:8px;box-sizing:border-box;font-family:var(--font-sans,system-ui)">
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between">
          <div style="display:flex;flex-wrap:wrap;gap:4px;font-size:11px">
            <span style="padding:2px 7px;border-radius:999px;font-weight:700;background:${m.isValid && own.memorySafe && tvRes.refined ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'}">${m.isValid && own.memorySafe && tvRes.refined ? '✓ SSA · Mem · TV Refined' : `✗ ${m.errorCount + own.uafCount + own.doubleFreeCount + own.leakCount + tvRes.miscompilations.length} Fault(s)`}</span>
            <span style="padding:2px 7px;border-radius:999px;background:${secWcetRes.constantTime.constantTimeSafe ? 'rgba(16,185,129,.14);color:#34d399' : 'rgba(239,68,68,.18);color:#f87171'}">${secWcetRes.constantTime.constantTimeSafe ? '🛡 CT Safe' : '⚠ Timing Leak'}</span>
            <span style="padding:2px 7px;border-radius:999px;background:rgba(148,163,184,.15)">${m.functionCount} fn · ${m.instructionCount} ops · ${secWcetRes.wcet.maxObservedStackBytes}B · ${secWcetRes.wcet.maxObservedWcetCycles} cyc</span>
            ${pipe.instructionDelta > 0 ? `<span style="padding:2px 7px;border-radius:999px;background:rgba(16,185,129,.16);color:#10b981">-${pipe.instructionDelta} ops (-${pipe.reductionPct}%)</span>` : ''}
          </div>
          <div style="display:flex;gap:4px;align-items:center;min-width:0;max-width:100%">
            <div role="tablist" aria-label="LLVM IR and Lean 4 Verification Workbench" style="display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;flex-wrap:nowrap">
              ${tabs
                .map(
                  (t) =>
                    `<button type="button" role="tab" aria-selected="${st!.subTab === t.id ? 'true' : 'false'}" class="mprev-mini-btn${st!.subTab === t.id ? ' accent' : ''}" style="flex:none;${st!.subTab === t.id ? 'border-bottom:2px solid currentColor;' : ''}" data-llvm-tab="${t.id}">${t.label}</button>`
                )
                .join('')}
            </div>
            <button type="button" class="mprev-mini-btn" data-llvm-dl style="flex:none">⬇ .ll</button>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:11px;border-top:1px solid rgba(148,163,184,.18);padding-top:5px">
          <span style="opacity:.75;font-weight:600">Passes:</span>
          ${(['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg'] as LlvmOptPassId[])
            .map(
              (p) =>
                `<label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer"><input type="checkbox" data-llvm-pass="${p}"${st!.passes.includes(p) ? ' checked' : ''}/> ${p}</label>`
            )
            .join('')}
          <select data-llvm-profile class="mprev-sel" aria-label="Proof-Carrying IR Profile" style="margin-left:auto">
            <option value="proof_carrying_assume"${st.profile === 'proof_carrying_assume' ? ' selected' : ''}>Proof-Carrying (@llvm.assume)</option>
            <option value="const_time_crypto"${st.profile === 'const_time_crypto' ? ' selected' : ''}>Constant-Time Crypto</option>
            <option value="ebpf_wcet_safe"${st.profile === 'ebpf_wcet_safe' ? ' selected' : ''}>eBPF / WCET Safe</option>
            <option value="standard"${st.profile === 'standard' ? ' selected' : ''}>Standard IR</option>
          </select>
          <select data-llvm-simd class="mprev-sel" aria-label="SIMD mode">
            <option value="off"${st.simd === 'off' ? ' selected' : ''}>Scalar IR</option>
            <option value="simd_4xi32"${st.simd === 'simd_4xi32' ? ' selected' : ''}>SIMD &lt;4 x i32&gt;</option>
            <option value="simd_4xf64"${st.simd === 'simd_4xf64' ? ' selected' : ''}>SIMD &lt;4 x f64&gt;</option>
          </select>
          ${st.customIr !== null ? '<button type="button" class="mprev-mini-btn" data-llvm-reset>↺ Sync Graph</button>' : ''}
        </div>

        <div role="tabpanel" style="flex:1;min-height:0;overflow:auto;border:1px solid rgba(148,163,184,.28);border-radius:6px;padding:8px;background:#0b1020;color:#e2e8f0">
          ${bodyHtml}
        </div>

        <div style="max-height:76px;overflow:auto">${diagHtml}</div>
      </div>
    `;

    ctx.hostEl.querySelectorAll<HTMLButtonElement>('[data-llvm-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        st!.subTab = b.dataset.llvmTab as LlvmWorkbenchPaneState['subTab'];
        ctx.requestRerender();
      });
    });
    ctx.hostEl.querySelectorAll<HTMLInputElement>('[data-llvm-pass]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const p = chk.dataset.llvmPass as LlvmOptPassId;
        st!.passes = chk.checked ? [...new Set([...st!.passes, p])] : st!.passes.filter((x) => x !== p);
        st!.tvVerdict = undefined;
        ctx.requestRerender();
      });
    });
    ctx.hostEl.querySelector<HTMLSelectElement>('[data-llvm-profile]')?.addEventListener('change', (e) => {
      st!.profile = (e.target as HTMLSelectElement).value as LlvmWorkbenchPaneState['profile'];
      st!.customIr = null;
      st!.irLeanVerdict = undefined;
      st!.tvVerdict = undefined;
      st!.secWcetVerdict = undefined;
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLSelectElement>('[data-llvm-simd]')?.addEventListener('change', (e) => {
      st!.simd = (e.target as HTMLSelectElement).value as LlvmWorkbenchPaneState['simd'];
      st!.customIr = null;
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLSelectElement>('[data-llvm-fn]')?.addEventListener('change', (e) => {
      st!.selectedFn = (e.target as HTMLSelectElement).value;
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-reset]')?.addEventListener('click', () => {
      st!.customIr = null;
      st!.irLeanVerdict = undefined;
      st!.tvVerdict = undefined;
      st!.secWcetVerdict = undefined;
      ctx.requestRerender();
    });
    ctx.hostEl.querySelectorAll<HTMLButtonElement>('[data-llvm-sample]').forEach((b) => {
      b.addEventListener('click', () => {
        const sample = ARBITRARY_LLVM_IR_SAMPLES.find((s) => s.id === b.dataset.llvmSample);
        if (sample) {
          st!.customIr = sample.ir;
          st!.irLeanVerdict = undefined;
          st!.tvVerdict = undefined;
          st!.secWcetVerdict = undefined;
          ctx.requestRerender();
          showToast(`Loaded LLVM IR sample: ${sample.label}`);
        }
      });
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-apply-raw]')?.addEventListener('click', () => {
      const ta = ctx.hostEl.querySelector<HTMLTextAreaElement>('[data-llvm-editor]');
      if (ta) {
        st!.customIr = ta.value;
        st!.irLeanVerdict = undefined;
        st!.subTab = 'ir';
        ctx.requestRerender();
      }
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-apply-tv]')?.addEventListener('click', () => {
      const ta = ctx.hostEl.querySelector<HTMLTextAreaElement>('[data-llvm-editor]');
      if (ta) {
        st!.customIr = ta.value;
        st!.tvVerdict = undefined;
        st!.subTab = 'tv';
        ctx.requestRerender();
      }
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-apply-sec]')?.addEventListener('click', () => {
      const ta = ctx.hostEl.querySelector<HTMLTextAreaElement>('[data-llvm-editor]');
      if (ta) {
        st!.customIr = ta.value;
        st!.secWcetVerdict = undefined;
        st!.subTab = 'security_wcet';
        ctx.requestRerender();
      }
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-apply-to-lean]')?.addEventListener('click', () => {
      const ta = ctx.hostEl.querySelector<HTMLTextAreaElement>('[data-llvm-editor]');
      if (ta) {
        st!.customIr = ta.value;
        st!.irLeanVerdict = undefined;
        st!.subTab = 'ir_to_lean';
        ctx.requestRerender();
      }
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-prove-tv]')?.addEventListener('click', async () => {
      st!.tvVerdict = { status: 'running', message: '⟳ Proving BitVec64 TV in Lean 4…' };
      ctx.requestRerender();
      try {
        const res = await verifyWithLeanKernel({
          backend: ctx.state.leanProof.backend,
          lakeCode: tvRes.leanCode,
          standaloneCode: tvRes.leanCode
        });
        st!.tvVerdict = res.ok
          ? { status: 'proved', message: `✓ BitVec TV Proved (${res.backend}, ${res.durationMs}ms)` }
          : { status: 'failed', message: `✗ ${res.errorMessage || res.diagnostics[0]?.message || 'Kernel rejected'}` };
      } catch (err) {
        st!.tvVerdict = { status: 'failed', message: `✗ ${err instanceof Error ? err.message : String(err)}` };
      }
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-prove-sec-wcet]')?.addEventListener('click', async () => {
      st!.secWcetVerdict = { status: 'running', message: '⟳ Proving CT & WCET in Lean 4…' };
      ctx.requestRerender();
      try {
        const res = await verifyWithLeanKernel({
          backend: ctx.state.leanProof.backend,
          lakeCode: secWcetRes.leanCode,
          standaloneCode: secWcetRes.leanCode
        });
        st!.secWcetVerdict = res.ok
          ? { status: 'proved', message: `✓ CT & WCET Proved (${res.backend}, ${res.durationMs}ms)` }
          : { status: 'failed', message: `✗ ${res.errorMessage || res.diagnostics[0]?.message || 'Kernel rejected'}` };
      } catch (err) {
        st!.secWcetVerdict = { status: 'failed', message: `✗ ${err instanceof Error ? err.message : String(err)}` };
      }
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-prove-ir-lean]')?.addEventListener('click', async () => {
      st!.irLeanVerdict = { status: 'running', message: '⟳ Proving in Lean 4…' };
      ctx.requestRerender();
      try {
        const res = await verifyWithLeanKernel({
          backend: ctx.state.leanProof.backend,
          lakeCode: irToLeanRes.leanCode,
          standaloneCode: irToLeanRes.leanCode
        });
        st!.irLeanVerdict = res.ok
          ? { status: 'proved', message: `✓ Lean 4 Kernel QED (${res.backend}, ${res.durationMs}ms)` }
          : { status: 'failed', message: `✗ ${res.errorMessage || res.diagnostics[0]?.message || 'Kernel rejected'}` };
      } catch (err) {
        st!.irLeanVerdict = { status: 'failed', message: `✗ ${err instanceof Error ? err.message : String(err)}` };
      }
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-prove-graph-ir]')?.addEventListener('click', async () => {
      st!.graphIrVerdict = { status: 'running', message: '⟳ Proving GraphIR in Lean 4…' };
      ctx.requestRerender();
      try {
        const res = await verifyWithLeanKernel({
          backend: ctx.state.leanProof.backend,
          lakeCode: graphIrRes.leanCode,
          standaloneCode: graphIrRes.leanCode
        });
        st!.graphIrVerdict = res.ok
          ? { status: 'proved', message: `✓ GraphIR Proved (${res.backend}, ${res.durationMs}ms)` }
          : { status: 'failed', message: `✗ ${res.errorMessage || res.diagnostics[0]?.message || 'Kernel rejected'}` };
      } catch (err) {
        st!.graphIrVerdict = { status: 'failed', message: `✗ ${err instanceof Error ? err.message : String(err)}` };
      }
      ctx.requestRerender();
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-dl]')?.addEventListener('click', () => {
      const fname = `${sanitizeIdent(ctx.graph.title || 'App', 'App').toLowerCase()}.ll`;
      downloadFile(fname, pipe.outputIr, 'text/plain');
      showToast(`Downloaded raw LLVM IR: ${fname}`);
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-dl-tv]')?.addEventListener('click', () => {
      const fname = `${tvRes.moduleName}_translation_validation.lean`;
      downloadFile(fname, tvRes.leanCode, 'text/plain');
      showToast(`Downloaded Translation Validation proof: ${fname}`);
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-dl-sec-wcet]')?.addEventListener('click', () => {
      const fname = `${secWcetRes.moduleName}_security_wcet.lean`;
      downloadFile(fname, secWcetRes.leanCode, 'text/plain');
      showToast(`Downloaded Constant-Time & WCET proof: ${fname}`);
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-dl-ir-lean]')?.addEventListener('click', () => {
      const fname = `${irToLeanRes.moduleName}_ir_proof.lean`;
      downloadFile(fname, irToLeanRes.leanCode, 'text/plain');
      showToast(`Downloaded IrToLean proof: ${fname}`);
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-llvm-dl-graph-ir]')?.addEventListener('click', () => {
      const fname = `${graphIrRes.moduleName}_graph_ir_verify.lean`;
      downloadFile(fname, graphIrRes.leanCode, 'text/plain');
      showToast(`Downloaded GraphIR proof: ${fname}`);
    });
  }
});

// 8. Live LeanUI Graph Language (.lui) & LSP 3.17 Preview Pane
previewRendererRegistry.register({
  id: 'lui_lang_preview',
  label: 'LeanUI Language (.lui · LSP 3.17)',
  shortLabel: 'λ .lui Code',
  category: 'formal',
  icon: 'λ',
  description: 'Live bidirectional LeanUI Graph Language (.lui) projection with semantic highlighting, Rule 8 atomic audit & compiler round-trip proof status',
  render: (ctx) => {
    const luiSrc = printSpecGraphToLui(ctx.graph, { includeLayout: true, sectionComments: true });
    const full = compileLuiFullPipeline(luiSrc);
    const linesHtml = luiSrc
      .split('\n')
      .map((line, idx) => `<div style="display:flex;gap:10px;line-height:1.45"><span style="opacity:.45;user-select:none;min-width:28px;text-align:right">${idx + 1}</span><span>${highlightLuiLine(line)}</span></div>`)
      .join('');
    ctx.hostEl.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;min-height:0;gap:6px;padding:8px;box-sizing:border-box;font-family:var(--font-sans,system-ui)">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;font-size:11px">
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <span style="padding:2px 7px;border-radius:999px;font-weight:700;background:${full.allCertified ? 'rgba(16,185,129,.18);color:#10b981' : 'rgba(239,68,68,.18);color:#ef4444'}">${full.allCertified ? '✓ .lui 100% Certified' : '✗ Diagnostics'}</span>
            <span style="padding:2px 7px;border-radius:999px;background:rgba(148,163,184,.16)">${full.compile.stats.nodeCount} nodes · ${full.compile.stats.edgeCount} wires</span>
            <span style="padding:2px 7px;border-radius:999px;background:rgba(56,189,248,.16)">${full.compilerProof.theorems.length} Lean 4 Compiler Proofs</span>
          </div>
          <div style="display:flex;gap:4px">
            <button type="button" class="mprev-mini-btn accent" data-lui-open-editor>✎ Open λ .lui Editor</button>
            <button type="button" class="mprev-mini-btn" data-lui-dl-src>⬇ .lui</button>
          </div>
        </div>
        <pre style="flex:1;min-height:0;overflow:auto;margin:0;padding:8px;border-radius:6px;border:1px solid rgba(148,163,184,.25);background:#0b1020;color:#e2e8f0;font-family:var(--font-mono,ui-monospace,monospace);font-size:11.5px;white-space:pre">${linesHtml}</pre>
      </div>
    `;
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-lui-open-editor]')?.addEventListener('click', () => {
      if (ctx.callbacks) ctx.callbacks.setCenterStageMode('lui_split');
      else document.getElementById('stageLuiSplitBtn')?.click();
    });
    ctx.hostEl.querySelector<HTMLButtonElement>('[data-lui-dl-src]')?.addEventListener('click', () => {
      const fname = `${sanitizeIdent(ctx.graph.title || 'App', 'App').toLowerCase()}.lui`;
      downloadFile(fname, luiSrc, 'text/plain');
      showToast(`Downloaded ${fname}`);
    });
  }
});

/* =========================================================================
 * MULTI-PREVIEW WORKSPACE CONTROLLER (OPEN MANY PREVIEW PANELS AT ONCE!)
 * ========================================================================= */

interface MultiPreviewState {
  panes: PreviewPaneConfig[];
  layout: 'auto' | 'columns' | 'rows' | 'grid';
}

const multiPreviewState: MultiPreviewState = {
  panes: [{ paneId: 'prev_main', rendererId: 'web_live' }],
  layout: 'auto'
};

export function isCustomMultiPreviewActive(): boolean {
  return (
    multiPreviewState.panes.length > 1 ||
    (multiPreviewState.panes.length === 1 && multiPreviewState.panes[0].rendererId !== 'web_live')
  );
}

export function getActivePreviewPanes(): PreviewPaneConfig[] {
  return multiPreviewState.panes;
}

export interface MultiPreviewSnapshot {
  panes: PreviewPaneConfig[];
  layout: 'auto' | 'columns' | 'rows' | 'grid';
  floating: Array<{
    pane: PreviewPaneConfig;
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
}

export function captureMultiPreviewState(): MultiPreviewSnapshot {
  return {
    panes: multiPreviewState.panes.map((p) => ({ ...p })),
    layout: multiPreviewState.layout,
    floating: floatingPreviewWindows.map((w) => ({
      pane: { ...w.pane },
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h
    }))
  };
}

export function restoreMultiPreviewState(
  snapshot: Partial<MultiPreviewSnapshot> | null | undefined,
  state: StudioState,
  callbacks?: StudioCallbacks
): void {
  // Close existing floating preview windows cleanly
  while (floatingPreviewWindows.length > 0) {
    const win = floatingPreviewWindows.pop();
    win?.el.remove();
  }

  const validPanes = Array.isArray(snapshot?.panes)
    ? snapshot!.panes.filter((p) => p && typeof p.rendererId === 'string' && previewRendererRegistry.get(p.rendererId))
    : [];

  multiPreviewState.panes =
    validPanes.length > 0
      ? validPanes.map((p, i) => ({
          paneId: p.paneId || `prev_${i}_${p.rendererId}`,
          rendererId: p.rendererId,
          variant: p.variant,
          theme: p.theme,
          moduleId: p.moduleId
        }))
      : [{ paneId: 'prev_main', rendererId: 'web_live' }];

  if (snapshot?.layout && ['auto', 'columns', 'rows', 'grid'].includes(snapshot.layout)) {
    multiPreviewState.layout = snapshot.layout;
  } else {
    multiPreviewState.layout = 'auto';
  }

  // Reopen saved floating preview windows at their exact saved coordinates
  if (Array.isArray(snapshot?.floating)) {
    for (const f of snapshot.floating.slice(0, 6)) {
      if (!f?.pane?.rendererId || !previewRendererRegistry.get(f.pane.rendererId)) continue;
      openFloatingPreviewPanel(state, callbacks, f.pane.rendererId, {
        variant: f.pane.variant,
        theme: f.pane.theme
      });
      const created = floatingPreviewWindows[floatingPreviewWindows.length - 1];
      if (created && typeof window !== 'undefined') {
        const clampedW = Math.max(260, Math.min(window.innerWidth - 20, f.w || created.w));
        const clampedH = Math.max(200, Math.min(window.innerHeight - 60, f.h || created.h));
        const clampedX = Math.max(8, Math.min(window.innerWidth - 120, f.x ?? created.x));
        const clampedY = Math.max(44, Math.min(window.innerHeight - 60, f.y ?? created.y));
        created.w = clampedW;
        created.h = clampedH;
        created.x = clampedX;
        created.y = clampedY;
        created.el.style.left = `${clampedX}px`;
        created.el.style.top = `${clampedY}px`;
        created.el.style.width = `${clampedW}px`;
        created.el.style.height = `${clampedH}px`;
      }
    }
  }

  syncMultiPreviewHost(state, callbacks);
}

export function openMultiPreviewRenderers(
  state: StudioState,
  callbacks: StudioCallbacks | undefined,
  rendererIds: string[],
  opts: { moduleId?: string; split?: boolean } = {}
): void {
  const valid = rendererIds.filter((id) => previewRendererRegistry.get(id));
  if (valid.length === 0) return;

  if (opts.split && valid.length === 1) {
    multiPreviewState.panes.push({
      paneId: `prev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      rendererId: valid[0],
      moduleId: opts.moduleId
    });
  } else {
    multiPreviewState.panes = valid.map((id, idx) => ({
      paneId: `prev_${idx}_${id}`,
      rendererId: id,
      moduleId: opts.moduleId
    }));
  }
  syncMultiPreviewHost(state, callbacks);
}

export function initMultiPreviewBar(state: StudioState, callbacks: StudioCallbacks): void {
  const switcherBtn = document.getElementById('previewRendererMenuBtn');
  if (switcherBtn && !switcherBtn.dataset.wired) {
    switcherBtn.dataset.wired = '1';
    switcherBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const renderers = previewRendererRegistry.list();
      const activeIds = new Set(multiPreviewState.panes.map((p) => p.rendererId));

      openAnchoredToolbarMenu(
        switcherBtn,
        [
          { kind: 'heading', label: 'Switch Active Preview Renderer' },
          ...renderers.map((r) => ({
            id: `mprev_set_${r.id}`,
            icon: r.icon,
            label: r.label,
            meta: r.category.toUpperCase(),
            checked: multiPreviewState.panes.length === 1 && multiPreviewState.panes[0].rendererId === r.id,
            onSelect: () => {
              multiPreviewState.panes = [{ paneId: 'prev_main', rendererId: r.id }];
              syncMultiPreviewHost(state, callbacks);
              showToast(`Preview renderer: ${r.label}`);
            }
          })),
          { kind: 'separator' },
          { kind: 'heading', label: 'Add Simultaneous Preview Pane (+)' },
          ...renderers.map((r) => ({
            id: `mprev_add_${r.id}`,
            icon: '+',
            label: `Add ${r.shortLabel} Pane`,
            meta: activeIds.has(r.id) ? 'open' : r.category,
            onSelect: () => {
              multiPreviewState.panes.push({
                paneId: `prev_${Date.now()}_${r.id}`,
                rendererId: r.id
              });
              syncMultiPreviewHost(state, callbacks);
              showToast(`Added ${r.shortLabel} preview pane (${multiPreviewState.panes.length} open)`);
            }
          })),
          { kind: 'separator' },
          { kind: 'heading', label: 'Multi-Preview Comparison Presets' },
          {
            id: 'mprev_preset_web_tui',
            icon: '◫',
            label: 'Web UI + Live TUI (Ratatui)',
            onSelect: () => {
              multiPreviewState.panes = [
                { paneId: 'prev_web', rendererId: 'web_live' },
                { paneId: 'prev_tui', rendererId: 'tui_live', variant: 'ratatui', theme: 'dracula' }
              ];
              syncMultiPreviewHost(state, callbacks);
            }
          },
          {
            id: 'mprev_preset_trio',
            icon: '⊞',
            label: 'Web + TUI + Mobile Frame (3-Way)',
            onSelect: () => {
              multiPreviewState.panes = [
                { paneId: 'prev_web', rendererId: 'web_live' },
                { paneId: 'prev_tui', rendererId: 'tui_live', variant: 'ratatui', theme: 'dark_ansi' },
                { paneId: 'prev_mob', rendererId: 'mobile_frame', variant: 'ios' }
              ];
              syncMultiPreviewHost(state, callbacks);
            }
          },
          {
            id: 'mprev_preset_tui_pair',
            icon: '▤',
            label: 'Dual TUI (Ratatui Dracula + ncurses CRT)',
            onSelect: () => {
              multiPreviewState.panes = [
                { paneId: 'prev_tui1', rendererId: 'tui_live', variant: 'ratatui', theme: 'dracula' },
                { paneId: 'prev_tui2', rendererId: 'tui_live', variant: 'ncurses', theme: 'green_phosphor' }
              ];
              syncMultiPreviewHost(state, callbacks);
            }
          },
          {
            id: 'mprev_preset_quad',
            icon: '⊞',
            label: '4-Way Quad (Web · TUI · HTML5 Build · State)',
            onSelect: () => {
              multiPreviewState.panes = [
                { paneId: 'prev_q1', rendererId: 'web_live' },
                { paneId: 'prev_q2', rendererId: 'tui_live', variant: 'bubbletea', theme: 'nord' },
                { paneId: 'prev_q3', rendererId: 'browser_bundle' },
                { paneId: 'prev_q4', rendererId: 'state_matrix' }
              ];
              syncMultiPreviewHost(state, callbacks);
            }
          },
          { kind: 'separator' },
          { kind: 'heading', label: 'Pop Out Floating Preview Window (Unlimited)' },
          ...renderers.map((r) => ({
            id: `mprev_float_${r.id}`,
            icon: '↗',
            label: `Pop Out: ${r.icon} ${r.label}`,
            onSelect: () => openFloatingPreviewPanel(state, callbacks, r.id)
          }))
        ],
        'multi-preview-menu',
        {
          searchable: true,
          searchPlaceholder: 'Filter preview renderers & presets…'
        }
      );
    });
  }
}

/**
 * Renders either the default single Web Preview (leaving `#previewMount` untouched for full WYSIWYG parity)
 * OR the Multi-Preview Grid / Custom Renderer host (`#multiPreviewHost`) when TUI / Mobile / Sandbox / Multi-Pane mode is active!
 */
export function syncMultiPreviewHost(state: StudioState, callbacks?: StudioCallbacks): void {
  const defaultMount = document.getElementById('previewMount');
  const multiHost = document.getElementById('multiPreviewHost');
  const labelBtn = document.getElementById('previewRendererMenuBtn');

  const customActive = isCustomMultiPreviewActive();

  if (labelBtn) {
    if (multiPreviewState.panes.length > 1) {
      labelBtn.textContent = `◫ ${multiPreviewState.panes.length} Views ▾`;
      labelBtn.classList.add('active');
    } else {
      const r = previewRendererRegistry.get(multiPreviewState.panes[0]?.rendererId || 'web_live');
      labelBtn.textContent = `${r?.icon || '▶'} ${r?.shortLabel || 'Web UI'} ▾`;
      labelBtn.classList.toggle('active', customActive);
    }
  }

  // Always synchronize any open Floating Preview Windows too
  for (const win of floatingPreviewWindows) {
    renderFloatingPreviewWindow(win, state, callbacks);
  }

  if (!defaultMount || !multiHost) return;
  defaultMount.hidden = customActive;
  multiHost.hidden = !customActive;
  if (!customActive) return;

  const paneCount = multiPreviewState.panes.length;
  multiHost.dataset.paneCount = String(paneCount);
  multiHost.innerHTML = '';

  const activeGraph = toRuntimeGraph(state);

  for (const pane of multiPreviewState.panes) {
    const renderer = previewRendererRegistry.get(pane.rendererId);
    if (!renderer) continue;

    const card = document.createElement('section');
    card.className = 'mprev-pane';
    card.dataset.mprevPaneId = pane.paneId;

    const variantSel =
      renderer.variants && renderer.variants.length > 0
        ? `<select class="mprev-sel" data-mprev-variant aria-label="Renderer variant">${renderer.variants
            .map((v) => `<option value="${escapeHtml(v.id)}"${(pane.variant || renderer.variants![0].id) === v.id ? ' selected' : ''}>${escapeHtml(v.label)}</option>`)
            .join('')}</select>`
        : '';

    const themeSel =
      renderer.themes && renderer.themes.length > 0
        ? `<select class="mprev-sel" data-mprev-theme aria-label="Renderer theme">${renderer.themes
            .map((t) => `<option value="${escapeHtml(t.id)}"${(pane.theme || renderer.themes![0].id) === t.id ? ' selected' : ''}>${escapeHtml(t.label)}</option>`)
            .join('')}</select>`
        : '';

    const rendererSel = `<select class="mprev-sel mprev-sel-kind" data-mprev-kind aria-label="Preview renderer">${previewRendererRegistry
      .list()
      .map((r) => `<option value="${escapeHtml(r.id)}"${r.id === pane.rendererId ? ' selected' : ''}>${escapeHtml(`${r.icon} ${r.shortLabel}`)}</option>`)
      .join('')}</select>`;

    card.innerHTML = `
      <header class="mprev-pane-head">
        ${rendererSel}
        ${variantSel}
        ${themeSel}
        <button type="button" class="mprev-pane-close" data-mprev-popout title="Pop out into floating preview window" aria-label="Pop out floating preview window">↗</button>
        <button type="button" class="mprev-pane-close" data-mprev-close title="Close preview pane" aria-label="Close preview pane">×</button>
      </header>
      <div class="mprev-pane-body"></div>
    `;

    card.querySelector<HTMLSelectElement>('[data-mprev-kind]')?.addEventListener('change', (e) => {
      pane.rendererId = (e.target as HTMLSelectElement).value;
      pane.variant = undefined;
      pane.theme = undefined;
      syncMultiPreviewHost(state, callbacks);
    });
    card.querySelector<HTMLSelectElement>('[data-mprev-variant]')?.addEventListener('change', (e) => {
      pane.variant = (e.target as HTMLSelectElement).value;
      syncMultiPreviewHost(state, callbacks);
    });
    card.querySelector<HTMLSelectElement>('[data-mprev-theme]')?.addEventListener('change', (e) => {
      pane.theme = (e.target as HTMLSelectElement).value;
      syncMultiPreviewHost(state, callbacks);
    });
    card.querySelector<HTMLButtonElement>('[data-mprev-popout]')?.addEventListener('click', () => {
      openFloatingPreviewPanel(state, callbacks, pane.rendererId, {
        variant: pane.variant,
        theme: pane.theme
      });
    });
    card.querySelector<HTMLButtonElement>('[data-mprev-close]')?.addEventListener('click', () => {
      if (multiPreviewState.panes.length <= 1) {
        multiPreviewState.panes = [{ paneId: 'prev_main', rendererId: 'web_live' }];
      } else {
        multiPreviewState.panes = multiPreviewState.panes.filter((p) => p.paneId !== pane.paneId);
      }
      syncMultiPreviewHost(state, callbacks);
    });

    multiHost.appendChild(card);

    const bodyEl = card.querySelector<HTMLElement>('.mprev-pane-body')!;
    const modEntry = pane.moduleId ? findModuleInSolution(state.solution, pane.moduleId) : null;
    const graph = modEntry ? resolveModuleGraph(state.solution, modEntry.module.id, modEntry.module.graph) : activeGraph;

    renderer.render({
      hostEl: bodyEl,
      state,
      callbacks,
      graph,
      rtState: state.runtimeState,
      pane,
      mutateState: (nextState, actionName, actionNodeId) => {
        const prevState = cloneGraph(state.runtimeState);
        state.runtimeState = nextState;
        recordRuntimeStep(state, actionName, prevState, { sourceNodeId: actionNodeId });
        callbacks?.refreshAll({ rebuildPreview: false, skipInspector: true });
        callbacks?.renderDebugger();
        callbacks?.renderRuntimeMonitor?.();
        syncMultiPreviewHost(state, callbacks);
      },
      requestRerender: () => syncMultiPreviewHost(state, callbacks)
    });
  }
}
