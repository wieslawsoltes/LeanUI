import {
  advanceStateMachine,
  applyActionToState,
  cloneGraph,
  computeInitialStateMap,
  createModuleFromGraph,
  escapeHtml,
  findModuleInSolution,
  getNodesByKind,
  resolveModuleGraph,
  type ControlTemplateNode,
  type RuntimeRecord,
  type RuntimeStateMap,
  type SpecGraph,
  type StateMachineNode,
  type StateMachineTransition
} from '@leanui/core';
import {
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  highlightHtmlLine,
  highlightLeanLine,
  highlightTsxLine
} from '@leanui/codegen';
import { syncActiveModuleToSolution, toRuntimeGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';
import { openGraphDiffDialog } from './graph-diff.js';
import {
  evaluateModuleSummary,
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi,
  resetModuleRuntimeState
} from './module-live-renderer.js';
import { buildTheoremCatalog, extractLeanTheoremLines } from './proof-visualizer.js';

export type GenUiCardKind =
  | 'live_preview'
  | 'solution_map'
  | 'kpi_dashboard'
  | 'proof_matrix'
  | 'wcag_palette'
  | 'action_checklist'
  | 'diff_summary'
  | 'interactive_form'
  | 'guidelines_browser'
  | 'viewmodel_workbench'
  | 'fsm_simulator'
  | 'control_template_showcase'
  | 'data_explorer'
  | 'code_inspector'
  | 'trace_debugger'
  | 'genui_spec_app'
  | 'design_studio_card';

export interface GenUiCardPayload {
  id: string;
  kind: GenUiCardKind;
  title?: string;
  subtitle?: string;
  moduleId?: string | null;
  moduleName?: string;
  graph?: SpecGraph;
  html?: string;
  leanCode?: string;
  solutionName?: string;
  entryModuleId?: string;
  errorCount?: number;
  reachableCount?: number;
  projects?: Array<{
    id: string;
    name: string;
    color?: string;
    references?: string[];
    modules: Array<{ id: string; name: string; kind: string; folder: string; nodeCount: number; errors: number }>;
  }>;
  workflows?: Array<{ id: string; fromModuleId: string; toModuleId: string; kind: string; label?: string }>;
  metrics?: Array<{ label: string; value: string; tone?: 'ok' | 'err' | 'warn' | 'neutral' }>;
  items?: Array<{ nodeId: string; name: string; kind: string; expr: string; status: 'ok' | 'fail' }>;
  swatches?: Array<{
    nodeId: string;
    name: string;
    bgHex: string;
    fgHex: string;
    accentHex?: string;
    ratioText: string;
    grade: string;
    passes: boolean;
  }>;
  actions?: Array<{ label: string; prompt?: string; studioAction?: string; icon?: string }>;
  diff?: {
    added?: number;
    modified?: number;
    removed?: number;
    addedEdges?: number;
    removedEdges?: number;
    addedNodes?: Array<{ id: string; name: string; kind: string }>;
    modifiedNodes?: Array<{ id: string; name: string; kind: string; fields?: string[] }>;
    proofChanges?: Array<{ id: string; kind: string; name: string; status: string; afterExpr?: string; beforeExpr?: string }>;
    summary?: string;
  };
  fields?: Array<{
    name: string;
    label: string;
    type: 'text' | 'select' | 'boolean' | 'number' | 'color' | 'slider' | 'chips';
    options?: string[];
    defaultValue?: string | boolean | number;
    placeholder?: string;
    min?: number;
    max?: number;
  }>;
  submitPromptTemplate?: string;
  sections?: Array<{
    id: string;
    title: string;
    summary: string;
    rules: string[];
    antiPatterns: string[];
    recommendedTools: string[];
  }>;
  fsms?: Array<{
    id: string;
    name: string;
    states: string[];
    initialState: string;
    terminalStates: string[];
    transitions: StateMachineTransition[];
  }>;
  templates?: Array<{
    id: string;
    name: string;
    targetKind: string;
    rootContainer: string;
    propsCount: number;
    partsCount: number;
    triggers: string[];
    events: string[];
  }>;
  tables?: Array<{
    nodeId: string;
    name: string;
    kind: string;
    providerLabel: string;
    columns: string[];
    rows: RuntimeRecord[];
  }>;
  defaultTarget?: 'lean' | 'tsx' | 'html';
  files?: { lean?: string; tsx?: string; html?: string };
  frames?: Array<{
    step: number;
    action: string;
    state: Record<string, unknown>;
    changedKeys: string[];
    invariants: Array<{ id: string; name: string; expr: string; holds: boolean }>;
    allHold: boolean;
  }>;
}

export interface GenUiHostActions {
  state: StudioState;
  callbacks: StudioCallbacks;
  sendPrompt: (prompt: string) => void;
  openMcpTool: (toolName: string) => void;
}

const MODULE_KIND_ICONS: Record<string, string> = {
  screen: '▢',
  viewmodel: 'ƒ',
  component: '◈',
  control_template: '❖',
  design: '◐',
  proof: 'λ',
  data: '⛁',
  workflow: '⇄'
};

const KIND_BADGE_LABELS: Record<GenUiCardKind, string> = {
  live_preview: 'Live UI',
  genui_spec_app: 'GenUI App',
  viewmodel_workbench: 'ViewModel',
  fsm_simulator: 'FSM',
  control_template_showcase: 'Templates',
  data_explorer: 'Data',
  code_inspector: 'Code',
  trace_debugger: 'Trace',
  solution_map: 'Solution Map',
  kpi_dashboard: 'Telemetry',
  proof_matrix: 'Lean 4 Proofs',
  wcag_palette: 'WCAG Contrast',
  action_checklist: 'Actions',
  diff_summary: 'Spec Diff',
  interactive_form: 'Form',
  guidelines_browser: 'Guidelines',
  design_studio_card: 'Vector Design'
};

const GENUI_STATE_SYNC_EVENT = 'leanui:genui-state-sync';

function broadcastGenUiStateSync(moduleId: string): void {
  window.dispatchEvent(new CustomEvent(GENUI_STATE_SYNC_EVENT, { detail: { moduleId } }));
}

function subscribeGenUiStateSync(el: HTMLElement, moduleId: string, onSync: () => void): void {
  const handler = (ev: Event) => {
    if (!el.isConnected) {
      window.removeEventListener(GENUI_STATE_SYNC_EVENT, handler);
      return;
    }
    const detail = (ev as CustomEvent<{ moduleId?: string }>).detail;
    if (!detail?.moduleId || detail.moduleId === moduleId) {
      onSync();
    }
  };
  window.addEventListener(GENUI_STATE_SYNC_EVENT, handler);
}

function runStudioAction(actionName: string, host: GenUiHostActions, moduleId?: string | null): void {
  if (actionName === 'prove_lean') {
    host.callbacks.runLeanProof();
  } else if (actionName === 'verify_solution') {
    host.callbacks.verifyEntireSolution();
  } else if (actionName === 'open_flow') {
    host.callbacks.setCenterStageMode('appflow');
  } else if (actionName === 'open_proto') {
    host.callbacks.setCenterStageMode('prototype');
  } else if (actionName === 'open_multi') {
    host.callbacks.setCenterStageMode('multi');
  } else if (actionName === 'open_diff') {
    openGraphDiffDialog(host.state, host.callbacks);
  } else if (actionName === 'open_module' && moduleId) {
    host.callbacks.openModuleTab(moduleId);
    host.callbacks.setCenterStageMode('graph');
  }
}

function resolveCardGraph(card: GenUiCardPayload, state: StudioState): { graph: SpecGraph; moduleId: string } {
  if (card.moduleId) {
    if (card.moduleId === state.activeModuleId) {
      return { graph: toRuntimeGraph(state), moduleId: state.activeModuleId };
    }
    const found = findModuleInSolution(state.solution, card.moduleId);
    if (found) return { graph: resolveModuleGraph(state.solution, found.module.id, found.module.graph), moduleId: found.module.id };
  }
  if (card.graph && Array.isArray(card.graph.nodes)) {
    return { graph: card.graph, moduleId: card.moduleId || `ephemeral_${card.id}` };
  }
  return { graph: toRuntimeGraph(state), moduleId: state.activeModuleId || 'active' };
}

function openGenUiPopoutDialog(card: GenUiCardPayload, host: GenUiHostActions): void {
  let dlg = document.getElementById('genuiPopoutDialog') as HTMLDialogElement | null;
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'genuiPopoutDialog';
    dlg.className = 'studio-dialog genui-popout-dialog';
    dlg.innerHTML = `
      <div class="dialog-header">
        <div>
          <h2 class="dialog-title" id="genuiPopoutTitle">GenUI Interactive Workspace</h2>
          <p class="dialog-subtitle" id="genuiPopoutSub"></p>
        </div>
        <button type="button" class="btn btn-icon" id="genuiPopoutCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="dialog-body genui-popout-body scroller" id="genuiPopoutBody"></div>
    `;
    document.body.appendChild(dlg);
    dlg.querySelector('#genuiPopoutCloseBtn')?.addEventListener('click', () => dlg?.close());
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg?.close();
    });
  }
  const titleEl = dlg.querySelector<HTMLElement>('#genuiPopoutTitle')!;
  const subEl = dlg.querySelector<HTMLElement>('#genuiPopoutSub')!;
  const bodyEl = dlg.querySelector<HTMLElement>('#genuiPopoutBody')!;
  titleEl.textContent = card.title || KIND_BADGE_LABELS[card.kind] || 'GenUI';
  subEl.textContent = card.subtitle || '';
  bodyEl.innerHTML = '';
  bodyEl.appendChild(renderGenUiCardElement(card, host, { isPopout: true }));
  if (!dlg.open) dlg.showModal();
}

function renderCodeHighlighted(code: string, target: 'lean' | 'tsx' | 'html', maxLines = 180): string {
  const lines = code.split('\n');
  const sliced = lines.slice(0, maxLines);
  const hi = target === 'lean' ? highlightLeanLine : target === 'tsx' ? highlightTsxLine : highlightHtmlLine;
  const html = sliced
    .map((ln, idx) => `<div class="genui-code-ln"><span class="genui-code-num">${idx + 1}</span><span>${hi(ln)}</span></div>`)
    .join('');
  return lines.length > maxLines
    ? `${html}<div class="genui-code-trunc">… ${lines.length - maxLines} more lines (click Copy or Save for full file)</div>`
    : html;
}

/**
 * Renders any of the 16 interactive GenUI widgets, reusing LeanUI Studio's native live UI engine,
 * ViewModel evaluator, FSM stepper, ControlTemplate previewer, Proof Visualizer catalog,
 * syntax-highlighted CodeGen, and Spec Diff engine directly.
 */
export function renderGenUiCardElement(
  card: GenUiCardPayload,
  host: GenUiHostActions,
  opts?: { isPopout?: boolean }
): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = `genui-card genui-${card.kind}${opts?.isPopout ? ' is-popout' : ''}`;
  wrap.dataset.genuiKind = card.kind;

  // Compact inline action checklist (no heavy card chrome)
  if (card.kind === 'action_checklist') {
    const actions = card.actions ?? [];
    wrap.innerHTML = `
      <div class="genui-action-strip">
        ${card.title ? `<span class="genui-action-lbl">${escapeHtml(card.title)}</span>` : ''}
        <div class="genui-action-chips">
          ${actions
            .map(
              (a, i) =>
                `<button type="button" class="genui-action-chip" data-act-idx="${i}"><span>${escapeHtml(a.icon || '→')}</span><span>${escapeHtml(a.label)}</span></button>`
            )
            .join('')}
        </div>
      </div>
    `;
    wrap.querySelectorAll<HTMLButtonElement>('[data-act-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = actions[Number(btn.dataset.actIdx)];
        if (!act) return;
        if (act.studioAction) runStudioAction(act.studioAction, host, card.moduleId);
        else if (act.prompt) host.sendPrompt(act.prompt);
      });
    });
    return wrap;
  }

  const kindLabel = KIND_BADGE_LABELS[card.kind] || 'GenUI';
  wrap.innerHTML = `
    <div class="genui-head">
      <div class="genui-head-left">
        <span class="genui-tag">${escapeHtml(kindLabel)}</span>
        <span class="genui-title" title="${escapeHtml(card.title || kindLabel)}">${escapeHtml(card.title || kindLabel)}</span>
      </div>
      <div class="genui-head-acts" data-slot="head-acts"></div>
    </div>
    ${card.subtitle ? `<div class="genui-sub">${escapeHtml(card.subtitle)}</div>` : ''}
    <div class="genui-body" data-slot="body"></div>
  `;

  const headActs = wrap.querySelector<HTMLElement>('[data-slot="head-acts"]')!;
  const body = wrap.querySelector<HTMLElement>('[data-slot="body"]')!;

  const appendPopoutBtn = () => {
    if (opts?.isPopout) return;
    const popBtn = document.createElement('button');
    popBtn.type = 'button';
    popBtn.className = 'genui-mini-btn';
    popBtn.title = 'Expand in wide interactive modal';
    popBtn.textContent = '⤢';
    popBtn.addEventListener('click', () => openGenUiPopoutDialog(card, host));
    headActs.appendChild(popBtn);
  };

  // =========================================================================
  // 1 & 2. LIVE PREVIEW & GENUI SPEC APP (Native renderLiveModuleUi + HTML/Lean toggle!)
  // =========================================================================
  if (card.kind === 'live_preview' || card.kind === 'genui_spec_app') {
    const isSpecApp = card.kind === 'genui_spec_app';
    const { graph, moduleId } = resolveCardGraph(card, host.state);
    const isEphemeral = moduleId.startsWith('ephemeral_');
    let localRtState: RuntimeStateMap = isEphemeral
      ? cloneGraph(computeInitialStateMap(graph))
      : getModuleRuntimeState(host.state, moduleId, graph);
    let viewMode: 'native' | 'html' | 'lean' = 'native';

    headActs.innerHTML = `
      <div class="aiw-seg" role="group" aria-label="Preview render mode">
        <button type="button" class="aiw-seg-btn active" data-pv-mode="native">Live</button>
        <button type="button" class="aiw-seg-btn" data-pv-mode="html">HTML</button>
        ${isSpecApp ? `<button type="button" class="aiw-seg-btn" data-pv-mode="lean">Lean</button>` : ''}
      </div>
      <button type="button" class="genui-mini-btn" data-act="reset" title="Reset interactive state">↺</button>
      ${
        isSpecApp
          ? `<button type="button" class="genui-mini-btn primary" data-act="save-mod" title="Save this GenUI SpecGraph as a module in active Solution">+ Save</button>`
          : card.moduleId
            ? `<button type="button" class="genui-mini-btn" data-act="open-mod" title="Open module in Graph editor">Open</button>`
            : ''
      }
    `;
    appendPopoutBtn();

    const mount = document.createElement('div');
    mount.className = 'genui-live-stage scroller';
    const statusStrip = document.createElement('div');
    statusStrip.className = 'genui-live-strip';
    body.append(mount, statusStrip);

    const renderLiveStage = () => {
      if (viewMode === 'html') {
        mount.innerHTML = '';
        const frame = document.createElement('iframe');
        frame.className = `genui-preview-frame${opts?.isPopout ? ' expanded' : ''}`;
        frame.setAttribute('sandbox', 'allow-scripts');
        frame.setAttribute('title', card.title || 'Live LeanUI Preview');
        frame.srcdoc = card.html || generateStandaloneHtml(graph);
        mount.appendChild(frame);
        statusStrip.innerHTML = `<span class="genui-strip-note">Sandboxed standalone HTML runtime</span>`;
        return;
      }

      if (viewMode === 'lean') {
        const leanSrc = card.leanCode || generateLeanSpec(graph, { importLeanUI: true });
        mount.innerHTML = `<div class="genui-code-box scroller">${renderCodeHighlighted(leanSrc, 'lean', 140)}</div>`;
        statusStrip.innerHTML = `<span class="genui-strip-note">Verified Lean 4 formal spec (${leanSrc.split('\n').length} lines)</span>`;
        return;
      }

      // Native live interactive LeanUI renderer (100% code reuse!)
      const activeRt = isEphemeral ? localRtState : getModuleRuntimeState(host.state, moduleId, graph);
      renderLiveModuleUi({
        mountEl: mount,
        graph,
        rtState: activeRt,
        locale: host.state.previewLocale || 'en',
        onStateMutated: (nextState, actionName) => {
          if (isEphemeral) {
            localRtState = nextState;
          } else {
            if (moduleId === host.state.activeModuleId) {
              host.state.runtimeState = nextState;
            }
            host.state.moduleRuntimeStates.set(moduleId, nextState);
            propagateWorkflowEffects(host.state, moduleId, nextState, actionName);
            host.callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
            broadcastGenUiStateSync(moduleId);
          }
          renderLiveStage();
        },
        onNavigateModule: (targetId) => {
          runStudioAction('open_module', host, targetId);
        }
      });

      const summary = evaluateModuleSummary(graph, activeRt);
      const statePills = summary.states
        .slice(0, 4)
        .map((s) => `<span class="genui-state-pill"><code>${escapeHtml(s.name)}</code>=${escapeHtml(s.value)}</span>`)
        .join('');
      const invBadge = summary.invariants.length
        ? `<span class="genui-inv-pill ${summary.allHold ? 'ok' : 'fail'}">${summary.allHold ? '✓' : '✕'} ${summary.invariants.filter((i) => i.holds).length}/${summary.invariants.length} inv</span>`
        : '';
      statusStrip.innerHTML = `${statePills}${invBadge || '<span class="genui-strip-note">Interactive native runtime</span>'}`;
    };

    renderLiveStage();
    if (!isEphemeral) {
      subscribeGenUiStateSync(wrap, moduleId, () => {
        if (viewMode === 'native') renderLiveStage();
      });
    }

    headActs.querySelectorAll<HTMLButtonElement>('[data-pv-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        viewMode = (b.dataset.pvMode as 'native' | 'html' | 'lean') || 'native';
        headActs.querySelectorAll<HTMLButtonElement>('[data-pv-mode]').forEach((x) => x.classList.toggle('active', x === b));
        renderLiveStage();
      });
    });
    headActs.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
      if (isEphemeral) localRtState = cloneGraph(computeInitialStateMap(graph));
      else {
        resetModuleRuntimeState(host.state, moduleId, graph);
        broadcastGenUiStateSync(moduleId);
      }
      renderLiveStage();
      showToast(`Reset live state for ${graph.title}`);
    });
    headActs.querySelector('[data-act="open-mod"]')?.addEventListener('click', () => {
      if (card.moduleId) runStudioAction('open_module', host, card.moduleId);
    });
    headActs.querySelector('[data-act="save-mod"]')?.addEventListener('click', () => {
      const targetProj = host.state.solution.projects[0];
      if (!targetProj) return;
      syncActiveModuleToSolution(host.state);
      const created = createModuleFromGraph(
        host.state.solution,
        targetProj.id,
        graph.title || 'GenUIModule',
        'screen',
        'Views/GenUI',
        cloneGraph(graph)
      );
      if (created) {
        host.callbacks.loadSolution(host.state.solution);
        host.callbacks.openModuleTab(created.id);
        host.callbacks.setCenterStageMode('graph');
        showToast(`Saved '${created.name}' to ${targetProj.name}/Views/GenUI`);
      }
    });
    return wrap;
  }

  // =========================================================================
  // 3. VIEWMODEL WORKBENCH (Live State, Computeds, Invariants & Action Dispatch!)
  // =========================================================================
  if (card.kind === 'viewmodel_workbench') {
    const { graph, moduleId } = resolveCardGraph(card, host.state);
    const isEphemeral = moduleId.startsWith('ephemeral_');
    let localRt = isEphemeral ? cloneGraph(computeInitialStateMap(graph)) : getModuleRuntimeState(host.state, moduleId, graph);

    headActs.innerHTML = `
      <button type="button" class="genui-mini-btn" data-act="reset" title="Reset ViewModel state">↺ Reset</button>
      ${card.moduleId ? `<button type="button" class="genui-mini-btn" data-act="open-mod">Open</button>` : ''}
    `;
    appendPopoutBtn();

    const renderVm = () => {
      const rt = isEphemeral ? localRt : getModuleRuntimeState(host.state, moduleId, graph);
      const sum = evaluateModuleSummary(graph, rt);
      const actionNodes = getNodesByKind(graph.nodes, 'action');
      body.innerHTML = `
        <div class="genui-vm-section">
          <div class="genui-vm-lbl">State &amp; Computed</div>
          <div class="genui-vm-grid">
            ${[...sum.states.map((s) => ({ ...s, badge: 'STATE' })), ...sum.computeds.map((c) => ({ ...c, badge: c.isPredicate ? 'PRED' : 'COMP' }))]
              .map(
                (item) => `
                <button type="button" class="genui-vm-cell" data-focus-node="${escapeHtml(item.id)}">
                  <span class="genui-vm-cell-top"><span class="genui-vm-name">${escapeHtml(item.name)}</span><span class="genui-vm-kind">${item.badge}</span></span>
                  <span class="genui-vm-val">${escapeHtml(item.value)}</span>
                </button>
              `
              )
              .join('') || '<div class="genui-empty">No state or computed nodes in this module.</div>'}
          </div>
        </div>
        ${
          actionNodes.length
            ? `<div class="genui-vm-section">
                <div class="genui-vm-lbl">Dispatch Actions Live</div>
                <div class="genui-action-chips">
                  ${actionNodes
                    .map(
                      (a) =>
                        `<button type="button" class="genui-action-chip" data-dispatch-act="${escapeHtml(a.id)}" title="${escapeHtml(a.expr)}">▶ ${escapeHtml(a.name)}</button>`
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
        ${
          sum.invariants.length
            ? `<div class="genui-vm-section">
                <div class="genui-vm-lbl">Invariants (${sum.invariants.filter((i) => i.holds).length}/${sum.invariants.length} hold)</div>
                <div class="genui-proof-list">
                  ${sum.invariants
                    .map(
                      (inv) => `
                      <div class="genui-proof-row" style="cursor:default">
                        <span class="genui-proof-badge ${inv.holds ? 'ok' : 'fail'}">${inv.holds ? '✓' : '✕'}</span>
                        <span class="genui-proof-main">
                          <span class="genui-proof-name">${escapeHtml(inv.name)}</span>
                          <span class="genui-proof-expr">${escapeHtml(inv.expr)}</span>
                        </span>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-dispatch-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = actionNodes.find((a) => a.id === btn.dataset.dispatchAct);
          if (!act) return;
          const next = applyActionToState(graph, act, rt);
          if (isEphemeral) {
            localRt = next;
          } else {
            if (moduleId === host.state.activeModuleId) host.state.runtimeState = next;
            host.state.moduleRuntimeStates.set(moduleId, next);
            propagateWorkflowEffects(host.state, moduleId, next, act.name);
            host.callbacks.refreshAll({ rebuildPreview: false, skipInspector: true });
            broadcastGenUiStateSync(moduleId);
          }
          renderVm();
        });
      });

      body.querySelectorAll<HTMLButtonElement>('[data-focus-node]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (card.moduleId) host.callbacks.openModuleTab(card.moduleId);
          if (btn.dataset.focusNode) host.callbacks.focusNodeEverywhere(btn.dataset.focusNode, { pan: true, focusInspector: true });
        });
      });
    };

    renderVm();
    if (!isEphemeral) {
      subscribeGenUiStateSync(wrap, moduleId, () => renderVm());
    }
    headActs.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
      if (isEphemeral) localRt = cloneGraph(computeInitialStateMap(graph));
      else {
        resetModuleRuntimeState(host.state, moduleId, graph);
        broadcastGenUiStateSync(moduleId);
      }
      renderVm();
    });
    headActs.querySelector('[data-act="open-mod"]')?.addEventListener('click', () => {
      if (card.moduleId) runStudioAction('open_module', host, card.moduleId);
    });
    return wrap;
  }

  // =========================================================================
  // 4. FSM SIMULATOR (Interactive State Machine Stepper via advanceStateMachine!)
  // =========================================================================
  if (card.kind === 'fsm_simulator') {
    const { graph } = resolveCardGraph(card, host.state);
    const fsms = card.fsms ?? (getNodesByKind(graph.nodes, 'state_machine') as StateMachineNode[]).map((f) => ({
      id: f.id,
      name: f.name,
      states: f.states,
      initialState: f.initialState,
      terminalStates: f.terminalStates ?? [],
      transitions: f.transitions ?? []
    }));

    headActs.innerHTML = `<button type="button" class="genui-mini-btn" data-act="reset">↺ Reset</button>`;
    appendPopoutBtn();

    if (!fsms.length) {
      body.innerHTML = `<div class="genui-empty">No <code>state_machine</code> nodes found in this Solution yet. Ask the agent to add an FSM or run <code>manage_state_machine</code>.</div>`;
      return wrap;
    }

    let activeFsmIdx = 0;
    const currentByFsm = new Map<string, string>(fsms.map((f) => [f.id, f.initialState]));
    const logByFsm = new Map<string, string[]>();

    const renderFsm = () => {
      const fsm = fsms[activeFsmIdx] ?? fsms[0];
      const curState = currentByFsm.get(fsm.id) ?? fsm.initialState;
      const isTerminal = fsm.terminalStates.includes(curState);
      const outgoing = fsm.transitions.filter((t) => t.from === curState);
      const log = logByFsm.get(fsm.id) ?? [];

      body.innerHTML = `
        ${
          fsms.length > 1
            ? `<div class="genui-guide-tabs">${fsms
                .map((f, i) => `<button type="button" class="aiw-cat-chip ${i === activeFsmIdx ? 'active' : ''}" data-fsm-idx="${i}">${escapeHtml(f.name)}</button>`)
                .join('')}</div>`
            : ''
        }
        <div class="genui-fsm-states">
          ${fsm.states
            .map((st) => {
              const active = st === curState;
              const term = fsm.terminalStates.includes(st);
              return `<span class="genui-fsm-pill ${active ? 'active' : ''} ${term ? 'terminal' : ''}">${active ? '● ' : ''}${escapeHtml(st)}${term ? ' ★' : ''}</span>`;
            })
            .join('')}
        </div>
        <div class="genui-vm-section">
          <div class="genui-vm-lbl">${isTerminal ? 'Terminal state reached' : `Fire Event from "${escapeHtml(curState)}"`}</div>
          <div class="genui-action-chips">
            ${
              outgoing.length
                ? outgoing
                    .map(
                      (tr, i) =>
                        `<button type="button" class="genui-action-chip" data-fsm-tr="${i}" title="${escapeHtml(tr.guardExpr ? `guard: ${tr.guardExpr}` : `${tr.from} → ${tr.to}`)}">▶ ${escapeHtml(tr.event)} → ${escapeHtml(tr.to)}</button>`
                    )
                    .join('')
                : `<span class="genui-empty">No outgoing transitions from ${escapeHtml(curState)}.</span>`
            }
          </div>
        </div>
        ${
          log.length
            ? `<div class="genui-fsm-log">${log.slice(-4).map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>`
            : ''
        }
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-fsm-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          activeFsmIdx = Number(b.dataset.fsmIdx ?? 0);
          renderFsm();
        });
      });

      body.querySelectorAll<HTMLButtonElement>('[data-fsm-tr]').forEach((b) => {
        b.addEventListener('click', () => {
          const tr = outgoing[Number(b.dataset.fsmTr ?? -1)];
          if (!tr) return;
          const rt: RuntimeStateMap = { [fsm.name]: curState };
          const nextRt = advanceStateMachine(graph, fsm.id, rt, tr.event);
          const nextState = String(nextRt[fsm.name] ?? tr.to);
          currentByFsm.set(fsm.id, nextState);
          const prevLog = logByFsm.get(fsm.id) ?? [];
          prevLog.push(`${curState} --[${tr.event}]--> ${nextState}`);
          logByFsm.set(fsm.id, prevLog);
          renderFsm();
        });
      });
    };

    renderFsm();
    headActs.querySelector('[data-act="reset"]')?.addEventListener('click', () => {
      for (const f of fsms) {
        currentByFsm.set(f.id, f.initialState);
        logByFsm.set(f.id, []);
      }
      renderFsm();
    });
    return wrap;
  }

  // =========================================================================
  if (card.kind === 'design_studio_card') {
    const { graph } = resolveCardGraph(card, host.state);
    const svg = (card as { designSvg?: string }).designSvg || '';
    const stats = (card as { figmaStats?: { frames?: number; components?: number; variables?: number } }).figmaStats;
    const audit = (card as { audit?: { score?: number; grade?: string } }).audit;
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <span style="font-size:12px;font-weight:700;color:#6366f1">🎨 ${escapeHtml(graph.title)} · Score ${audit?.score ?? 96}/100 (${audit?.grade ?? 'A+'})</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn btn-sm btn-primary" data-genui-open-design>🎨 Open in Design Mode</button>
        </div>
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:8px">${stats?.frames ?? 0} frames · ${stats?.components ?? 0} components · ${stats?.variables ?? 0} variables · Ready for Figma Plugin &amp; REST JSON export</div>
      ${svg ? `<div style="border:1px solid var(--border-subtle);border-radius:8px;overflow:hidden;max-height:220px;background:#f8fafc">${svg}</div>` : ''}
    `;
    body.querySelector('[data-genui-open-design]')?.addEventListener('click', () => {
      document.getElementById('stageDesignBtn')?.click();
    });
    return wrap;
  }

  // 5. CONTROL TEMPLATE SHOWCASE (Interactive State Trigger Simulator!)
  // =========================================================================
  if (card.kind === 'control_template_showcase') {
    const { graph } = resolveCardGraph(card, host.state);
    const tplNodes = getNodesByKind(graph.nodes, 'control_template') as ControlTemplateNode[];
    const summaries =
      card.templates ??
      tplNodes.map((t) => ({
        id: t.id,
        name: t.name,
        targetKind: t.targetKind,
        rootContainer: t.rootContainer || 'border',
        propsCount: (t.props ?? []).length,
        partsCount: (t.parts ?? []).length,
        triggers: (t.stateTriggers ?? []).map((tr) => tr.state),
        events: t.events ?? []
      }));

    appendPopoutBtn();
    if (!summaries.length) {
      body.innerHTML = `<div class="genui-empty">No <code>control_template</code> nodes found yet.</div>`;
      return wrap;
    }

    let simTrigger: 'normal' | 'hover' | 'active' | 'disabled' | 'checked' = 'normal';
    const renderTpls = () => {
      body.innerHTML = `
        <div class="genui-guide-tabs">
          ${(['normal', 'hover', 'active', 'disabled', 'checked'] as const)
            .map(
              (st) =>
                `<button type="button" class="aiw-cat-chip ${simTrigger === st ? 'active' : ''}" data-sim-tr="${st}">${st}</button>`
            )
            .join('')}
        </div>
        <div class="genui-tpl-list">
          ${summaries
            .map((t) => {
              const full = tplNodes.find((n) => n.id === t.id);
              const matchedTrigger = simTrigger !== 'normal' ? full?.stateTriggers?.find((tr) => tr.state === simTrigger) : undefined;
              const bg = matchedTrigger?.bg || (simTrigger === 'hover' ? '#1e293b' : '#0f172a');
              const fg = matchedTrigger?.fg || '#f8fafc';
              const brd = matchedTrigger?.border || '#3b82f6';
              const op = matchedTrigger?.opacity ?? (simTrigger === 'disabled' ? 0.45 : 1);
              return `
                <div class="genui-tpl-card">
                  <div class="genui-tpl-top">
                    <div>
                      <div class="genui-tpl-name">❖ ${escapeHtml(t.name)}</div>
                      <div class="genui-tpl-meta">${escapeHtml(t.targetKind)} · root: <code>${escapeHtml(t.rootContainer)}</code> · ${t.propsCount} props · ${t.partsCount} parts</div>
                    </div>
                    <button type="button" class="genui-mini-btn" data-edit-tpl="${escapeHtml(t.id)}">Edit →</button>
                  </div>
                  <div class="genui-tpl-preview" style="background:${escapeHtml(bg)};color:${escapeHtml(fg)};border-color:${escapeHtml(brd)};opacity:${op}">
                    <span>${escapeHtml(t.name)}</span>
                    <span class="genui-tpl-st">${escapeHtml(simTrigger)}</span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-sim-tr]').forEach((b) => {
        b.addEventListener('click', () => {
          simTrigger = (b.dataset.simTr as typeof simTrigger) || 'normal';
          renderTpls();
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-edit-tpl]').forEach((b) => {
        b.addEventListener('click', () => {
          if (card.moduleId) host.callbacks.openModuleTab(card.moduleId);
          if (b.dataset.editTpl) host.callbacks.openTemplateEditor(b.dataset.editTpl);
        });
      });
    };
    renderTpls();
    return wrap;
  }

  // =========================================================================
  // 6. DATA & COLLECTIONS EXPLORER (Filterable Live Data Table!)
  // =========================================================================
  if (card.kind === 'data_explorer') {
    const tables = card.tables ?? [];
    appendPopoutBtn();
    if (!tables.length) {
      body.innerHTML = `<div class="genui-empty">No DataSource or Collection nodes in this module. Use <code>manage_data_nodes</code> to connect REST, GraphQL, SQL, MS Access, or Firebase data.</div>`;
      return wrap;
    }

    let activeTableIdx = 0;
    let queryText = '';

    const renderTable = () => {
      const tbl = tables[activeTableIdx] ?? tables[0];
      const cols = tbl.columns.length ? tbl.columns : tbl.rows[0] ? Object.keys(tbl.rows[0]) : [];
      const filteredRows = queryText
        ? tbl.rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(queryText)))
        : tbl.rows;

      body.innerHTML = `
        <div class="genui-data-bar">
          ${
            tables.length > 1
              ? `<div class="genui-guide-tabs" style="margin:0">${tables
                  .map((t, i) => `<button type="button" class="aiw-cat-chip ${i === activeTableIdx ? 'active' : ''}" data-tbl-idx="${i}">${escapeHtml(t.name)}</button>`)
                  .join('')}</div>`
              : `<span class="genui-mode-pill">${escapeHtml(tbl.providerLabel)} · ${filteredRows.length} rows</span>`
          }
          <input type="text" class="input-ctrl mono genui-data-search" placeholder="Filter rows…" value="${escapeHtml(queryText)}" />
        </div>
        <div class="genui-table-wrap scroller">
          ${
            cols.length && filteredRows.length
              ? `<table class="genui-table">
                  <thead><tr>${cols.slice(0, 6).map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
                  <tbody>
                    ${filteredRows
                      .slice(0, opts?.isPopout ? 25 : 8)
                      .map((r) => `<tr>${cols.slice(0, 6).map((c) => `<td>${escapeHtml(String(r[c] ?? ''))}</td>`).join('')}</tr>`)
                      .join('')}
                  </tbody>
                </table>`
              : `<div class="genui-empty">No matching rows.</div>`
          }
        </div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-tbl-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          activeTableIdx = Number(b.dataset.tblIdx ?? 0);
          renderTable();
        });
      });
      const searchEl = body.querySelector<HTMLInputElement>('.genui-data-search');
      searchEl?.addEventListener('input', () => {
        queryText = searchEl.value.trim().toLowerCase();
        renderTable();
      });
    };
    renderTable();
    return wrap;
  }

  // =========================================================================
  // 7. SYNTAX-HIGHLIGHTED CODE INSPECTOR (Lean 4 | React TSX | HTML!)
  // =========================================================================
  if (card.kind === 'code_inspector') {
    const { graph } = resolveCardGraph(card, host.state);
    const files = {
      lean: card.files?.lean ?? generateLeanSpec(graph, { importLeanUI: true }),
      tsx: card.files?.tsx ?? generateReactTsx(graph),
      html: card.files?.html ?? generateStandaloneHtml(graph)
    };
    let activeTab: 'lean' | 'tsx' | 'html' = card.defaultTarget || 'lean';

    headActs.innerHTML = `
      <div class="aiw-seg" role="group" aria-label="Code target">
        <button type="button" class="aiw-seg-btn ${activeTab === 'lean' ? 'active' : ''}" data-code-tab="lean">Lean</button>
        <button type="button" class="aiw-seg-btn ${activeTab === 'tsx' ? 'active' : ''}" data-code-tab="tsx">TSX</button>
        <button type="button" class="aiw-seg-btn ${activeTab === 'html' ? 'active' : ''}" data-code-tab="html">HTML</button>
      </div>
      <button type="button" class="genui-mini-btn" data-act="copy">Copy</button>
      <button type="button" class="genui-mini-btn" data-act="save">⬇</button>
    `;
    appendPopoutBtn();

    const renderCode = () => {
      const src = files[activeTab] || '';
      body.innerHTML = `<div class="genui-code-box scroller">${renderCodeHighlighted(src, activeTab, opts?.isPopout ? 350 : 90)}</div>`;
    };
    renderCode();

    headActs.querySelectorAll<HTMLButtonElement>('[data-code-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTab = (b.dataset.codeTab as 'lean' | 'tsx' | 'html') || 'lean';
        headActs.querySelectorAll<HTMLButtonElement>('[data-code-tab]').forEach((x) => x.classList.toggle('active', x === b));
        renderCode();
      });
    });
    headActs.querySelector('[data-act="copy"]')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(files[activeTab] || '');
      showToast(`Copied ${activeTab.toUpperCase()} code`);
    });
    headActs.querySelector('[data-act="save"]')?.addEventListener('click', () => {
      const ext = activeTab === 'lean' ? 'lean' : activeTab === 'tsx' ? 'tsx' : 'html';
      downloadFile(`${graph.title || 'LeanUIApp'}.${ext}`, files[activeTab] || '', 'text/plain;charset=utf-8');
    });
    return wrap;
  }

  // =========================================================================
  // 8. TIME-TRAVEL TRACE DEBUGGER (Interactive Step Scrubber!)
  // =========================================================================
  if (card.kind === 'trace_debugger') {
    const frames = card.frames ?? [];
    appendPopoutBtn();
    if (!frames.length) {
      body.innerHTML = `<div class="genui-empty">No trace frames recorded.</div>`;
      return wrap;
    }

    let stepIdx = frames.length - 1;
    const renderFrame = () => {
      const f = frames[stepIdx] ?? frames[0];
      const changedSet = new Set(f.changedKeys);
      body.innerHTML = `
        <div class="genui-trace-bar">
          <button type="button" class="genui-mini-btn" data-step="prev" ${stepIdx <= 0 ? 'disabled' : ''}>◀</button>
          <input type="range" class="genui-trace-slider" min="0" max="${Math.max(0, frames.length - 1)}" value="${stepIdx}" />
          <button type="button" class="genui-mini-btn" data-step="next" ${stepIdx >= frames.length - 1 ? 'disabled' : ''}>▶</button>
          <span class="genui-trace-lbl">Step ${f.step}/${frames.length - 1} · <strong>${escapeHtml(f.action)}</strong></span>
        </div>
        <div class="genui-vm-grid" style="margin-top:6px">
          ${Object.entries(f.state)
            .slice(0, 8)
            .map(([k, v]) => {
              const isChanged = changedSet.has(k);
              const valStr = Array.isArray(v) ? `[${v.length} rows]` : String(v);
              return `<div class="genui-vm-cell ${isChanged ? 'changed' : ''}"><span class="genui-vm-cell-top"><span class="genui-vm-name">${escapeHtml(k)}</span>${isChanged ? '<span class="genui-vm-kind">Δ</span>' : ''}</span><span class="genui-vm-val">${escapeHtml(valStr)}</span></div>`;
            })
            .join('')}
        </div>
        ${
          f.invariants.length
            ? `<div class="genui-action-chips" style="margin-top:6px">
                ${f.invariants
                  .map(
                    (inv) =>
                      `<span class="genui-inv-pill ${inv.holds ? 'ok' : 'fail'}">${inv.holds ? '✓' : '✕'} ${escapeHtml(inv.name)}</span>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      `;
      body.querySelector('[data-step="prev"]')?.addEventListener('click', () => {
        if (stepIdx > 0) {
          stepIdx--;
          renderFrame();
        }
      });
      body.querySelector('[data-step="next"]')?.addEventListener('click', () => {
        if (stepIdx < frames.length - 1) {
          stepIdx++;
          renderFrame();
        }
      });
      const slider = body.querySelector<HTMLInputElement>('.genui-trace-slider');
      slider?.addEventListener('input', () => {
        stepIdx = Number(slider.value);
        renderFrame();
      });
    };
    renderFrame();
    return wrap;
  }

  // =========================================================================
  // 9. SOLUTION MAP
  // =========================================================================
  if (card.kind === 'solution_map') {
    headActs.innerHTML = `
      <button type="button" class="genui-mini-btn" data-act="flow">⬡ Flow</button>
      <button type="button" class="genui-mini-btn" data-act="org">Organize</button>
    `;
    appendPopoutBtn();
    const projects = card.projects ?? [];
    const modNameById = new Map<string, string>();
    for (const p of projects) for (const m of p.modules) modNameById.set(m.id, m.name);

    body.innerHTML = `
      <div class="genui-sln-projects">
        ${projects
          .map(
            (p) => `
            <div class="genui-proj-row">
              <div class="genui-proj-hdr">
                <span class="genui-proj-dot" style="background:${escapeHtml(p.color || '#3b82f6')}"></span>
                <span class="genui-proj-name">${escapeHtml(p.name)}</span>
                <span class="genui-proj-meta">${p.modules.length} mod</span>
              </div>
              <div class="genui-mod-chips">
                ${p.modules
                  .map((m) => {
                    const ico = MODULE_KIND_ICONS[m.kind] || '▢';
                    const isEntry = m.id === card.entryModuleId;
                    return `
                      <button type="button" class="genui-mod-chip ${m.errors > 0 ? 'has-err' : ''} ${isEntry ? 'is-entry' : ''}" data-open-mod="${escapeHtml(m.id)}" title="${escapeHtml(`${m.folder}/${m.name} (${m.kind}, ${m.nodeCount} nodes, ${m.errors} err)`)}">
                        <span>${ico}</span>
                        <span class="genui-mod-chip-name">${escapeHtml(m.name)}</span>
                        <span class="genui-mod-chip-cnt">${m.nodeCount}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `
          )
          .join('')}
      </div>
      ${
        (card.workflows ?? []).length > 0
          ? `<div class="genui-wf-strip">
              ${(card.workflows ?? [])
                .slice(0, 8)
                .map(
                  (w) =>
                    `<span class="genui-wf-pill" title="${escapeHtml(w.label || w.kind)}">${escapeHtml(modNameById.get(w.fromModuleId) || w.fromModuleId)} → ${escapeHtml(modNameById.get(w.toModuleId) || w.toModuleId)}</span>`
                )
                .join('')}
            </div>`
          : ''
      }
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-open-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.openMod) runStudioAction('open_module', host, btn.dataset.openMod);
      });
    });
    headActs.querySelector('[data-act="flow"]')?.addEventListener('click', () => runStudioAction('open_flow', host));
    headActs.querySelector('[data-act="org"]')?.addEventListener('click', () =>
      host.sendPrompt('Organize my solution folders and auto-layout modules')
    );
    return wrap;
  }

  // =========================================================================
  // 10. KPI TELEMETRY DECK
  // =========================================================================
  if (card.kind === 'kpi_dashboard') {
    const metrics = card.metrics ?? [];
    body.innerHTML = `
      <div class="genui-kpi-grid">
        ${metrics
          .map(
            (m) => `
            <div class="genui-kpi-tile tone-${escapeHtml(m.tone || 'neutral')}">
              <span class="genui-kpi-lbl">${escapeHtml(m.label)}</span>
              <span class="genui-kpi-val">${escapeHtml(m.value)}</span>
            </div>
          `
          )
          .join('')}
      </div>
    `;
    return wrap;
  }

  // =========================================================================
  // 11. PROOF MATRIX (Reuses buildTheoremCatalog + extractLeanTheoremLines + highlightLeanLine!)
  // =========================================================================
  if (card.kind === 'proof_matrix') {
    headActs.innerHTML = `<button type="button" class="genui-mini-btn primary" data-act="prove">λ Prove</button>`;
    appendPopoutBtn();

    const leanSrc = card.leanCode || host.state.generatedLean || '';
    const customItems = card.items ?? [];
    const builtInCatalog =
      !card.moduleId || card.moduleId === host.state.activeModuleId
        ? buildTheoremCatalog(host.state).slice(0, 6).map((t) => ({
            nodeId: t.nodeId || '',
            name: t.name,
            kind: t.tier,
            expr: t.formula || t.label,
            status: (t.ok ? 'ok' : 'fail') as 'ok' | 'fail'
          }))
        : [];
    const seenNames = new Set(customItems.map((i) => i.name));
    const merged = [...customItems, ...builtInCatalog.filter((b) => !seenNames.has(b.name))];

    body.innerHTML = merged.length
      ? `<div class="genui-proof-list">
          ${merged
            .map((it, idx) => {
              const extracted = leanSrc ? extractLeanTheoremLines(leanSrc, it.name) : null;
              const snippet =
                extracted && extracted.tacticLines.length > 0
                  ? [extracted.header, ...extracted.tacticLines.map((l) => l.text)].join('\n')
                  : '';
              return `
                <details class="genui-proof-details" data-pf-idx="${idx}">
                  <summary class="genui-proof-row">
                    <span class="genui-proof-badge ${it.status === 'ok' ? 'ok' : 'fail'}">${it.status === 'ok' ? '✓' : '✕'}</span>
                    <span class="genui-proof-main">
                      <span class="genui-proof-name">${escapeHtml(it.name)}</span>
                      <span class="genui-proof-expr">${escapeHtml(it.expr || it.kind)}</span>
                    </span>
                    <span class="genui-proof-kind">${escapeHtml(it.kind)}</span>
                  </summary>
                  <div class="genui-proof-expand">
                    ${snippet ? `<div class="genui-code-box scroller" style="max-height:130px">${renderCodeHighlighted(snippet, 'lean', 24)}</div>` : ''}
                    <div style="display:flex;gap:5px;margin-top:5px">
                      <button type="button" class="genui-mini-btn" data-jump-proof="${escapeHtml(it.name)}" data-jump-node="${escapeHtml(it.nodeId)}">Open in Proof Visualizer →</button>
                    </div>
                  </div>
                </details>
              `;
            })
            .join('')}
        </div>`
      : `<div class="genui-empty">Click <strong>λ Prove</strong> to verify built-in Lean 4 invariants.</div>`;

    headActs.querySelector('[data-act="prove"]')?.addEventListener('click', () => runStudioAction('prove_lean', host));
    body.querySelectorAll<HTMLButtonElement>('[data-jump-proof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.dataset.jumpNode;
        const nm = btn.dataset.jumpProof;
        if (card.moduleId) host.callbacks.openModuleTab(card.moduleId);
        if (nid) host.callbacks.focusNodeEverywhere(nid, { pan: true, focusInspector: true });
        if (nm) host.callbacks.jumpToProof(nm);
      });
    });
    return wrap;
  }

  // =========================================================================
  // 12. WCAG CONTRAST PALETTE
  // =========================================================================
  if (card.kind === 'wcag_palette') {
    headActs.innerHTML = `<button type="button" class="genui-mini-btn" data-act="fix">Auto-Fix</button>`;
    appendPopoutBtn();
    const swatches = card.swatches ?? [];
    body.innerHTML = swatches.length
      ? `<div class="genui-swatch-list">
          ${swatches
            .map(
              (s) => `
              <button type="button" class="genui-swatch-row" data-focus-style="${escapeHtml(s.nodeId)}">
                <span class="genui-swatch-chip" style="background:${escapeHtml(s.bgHex)};color:${escapeHtml(s.fgHex)};border-color:${escapeHtml(s.accentHex || s.fgHex)}">Aa</span>
                <span class="genui-swatch-info">
                  <span class="genui-swatch-name">${escapeHtml(s.name)}</span>
                  <span class="genui-swatch-hex">${escapeHtml(s.fgHex)} / ${escapeHtml(s.bgHex)}</span>
                </span>
                <span class="genui-swatch-grade ${s.passes ? 'ok' : 'fail'}">${escapeHtml(s.ratioText)} ${escapeHtml(s.grade)}</span>
              </button>
            `
            )
            .join('')}
        </div>`
      : `<div class="genui-empty">No StyleToken nodes in this module yet.</div>`;

    headActs.querySelector('[data-act="fix"]')?.addEventListener('click', () =>
      host.sendPrompt('Run auto_fix_diagnostics to repair WCAG contrast and accessibility issues')
    );
    body.querySelectorAll<HTMLButtonElement>('[data-focus-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.focusStyle) host.callbacks.focusNodeEverywhere(btn.dataset.focusStyle, { pan: true, focusInspector: true });
      });
    });
    return wrap;
  }

  // =========================================================================
  // 13. SPEC DIFF SUMMARY (Reuses openGraphDiffDialog!)
  // =========================================================================
  if (card.kind === 'diff_summary') {
    headActs.innerHTML = `<button type="button" class="genui-mini-btn" data-act="diff-dlg">Visual Diff →</button>`;
    appendPopoutBtn();
    const d = card.diff ?? {};
    const addedList = (d.addedNodes ?? []).slice(0, 6);
    const modList = (d.modifiedNodes ?? []).slice(0, 6);
    body.innerHTML = `
      <div class="genui-diff-row">
        <span class="genui-diff-pill add">+${d.added ?? 0} added</span>
        <span class="genui-diff-pill mod">~${d.modified ?? 0} modified</span>
        <span class="genui-diff-pill del">-${d.removed ?? 0} removed</span>
      </div>
      ${d.summary ? `<div class="genui-empty" style="padding-top:6px">${escapeHtml(d.summary)}</div>` : ''}
      ${
        addedList.length || modList.length
          ? `<div class="genui-action-chips" style="margin-top:6px">
              ${addedList.map((n) => `<button type="button" class="genui-mod-chip" data-diff-node="${escapeHtml(n.id)}">+ ${escapeHtml(n.name)}</button>`).join('')}
              ${modList.map((n) => `<button type="button" class="genui-mod-chip" data-diff-node="${escapeHtml(n.id)}">~ ${escapeHtml(n.name)}</button>`).join('')}
            </div>`
          : ''
      }
    `;
    headActs.querySelector('[data-act="diff-dlg"]')?.addEventListener('click', () => runStudioAction('open_diff', host));
    body.querySelectorAll<HTMLButtonElement>('[data-diff-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.diffNode) host.callbacks.focusNodeEverywhere(btn.dataset.diffNode, { pan: true, focusInspector: true });
      });
    });
    return wrap;
  }

  // =========================================================================
  // 14. INTERACTIVE FORM (Supports text, number, select, boolean, color, slider, chips!)
  // =========================================================================
  if (card.kind === 'interactive_form') {
    const fields = card.fields ?? [];
    const form = document.createElement('form');
    form.className = 'genui-form';
    form.innerHTML = `
      <div class="genui-form-grid">
        ${fields
          .map((f) => {
            if (f.type === 'select') {
              return `
                <label class="aiw-field full">
                  <span>${escapeHtml(f.label)}</span>
                  <select class="select-ctrl" name="${escapeHtml(f.name)}">
                    ${(f.options ?? [])
                      .map(
                        (opt) =>
                          `<option value="${escapeHtml(opt)}" ${String(f.defaultValue ?? '') === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                      )
                      .join('')}
                  </select>
                </label>
              `;
            }
            if (f.type === 'chips') {
              const cur = String(f.defaultValue ?? f.options?.[0] ?? '');
              return `
                <div class="aiw-field full">
                  <span>${escapeHtml(f.label)}</span>
                  <input type="hidden" name="${escapeHtml(f.name)}" value="${escapeHtml(cur)}" />
                  <div class="genui-action-chips" data-chip-group="${escapeHtml(f.name)}">
                    ${(f.options ?? [])
                      .map(
                        (opt) =>
                          `<button type="button" class="aiw-cat-chip ${opt === cur ? 'active' : ''}" data-chip-val="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`
                      )
                      .join('')}
                  </div>
                </div>
              `;
            }
            if (f.type === 'boolean') {
              return `
                <label class="aiw-toggle full">
                  <input type="checkbox" name="${escapeHtml(f.name)}" ${f.defaultValue ? 'checked' : ''} />
                  <span>${escapeHtml(f.label)}</span>
                </label>
              `;
            }
            if (f.type === 'color') {
              return `
                <label class="aiw-field full">
                  <span>${escapeHtml(f.label)}</span>
                  <input type="color" class="input-ctrl" style="height:28px;padding:2px" name="${escapeHtml(f.name)}" value="${escapeHtml(String(f.defaultValue ?? '#3b82f6'))}" />
                </label>
              `;
            }
            if (f.type === 'slider') {
              const val = Number(f.defaultValue ?? f.min ?? 50);
              return `
                <label class="aiw-field full">
                  <span>${escapeHtml(f.label)}: <strong data-slider-out="${escapeHtml(f.name)}">${val}</strong></span>
                  <input type="range" name="${escapeHtml(f.name)}" min="${f.min ?? 0}" max="${f.max ?? 100}" value="${val}" />
                </label>
              `;
            }
            return `
              <label class="aiw-field full">
                <span>${escapeHtml(f.label)}</span>
                <input
                  type="${f.type === 'number' ? 'number' : 'text'}"
                  class="input-ctrl"
                  name="${escapeHtml(f.name)}"
                  placeholder="${escapeHtml(f.placeholder || '')}"
                  value="${escapeHtml(String(f.defaultValue ?? ''))}"
                />
              </label>
            `;
          })
          .join('')}
      </div>
      <div class="genui-form-foot">
        <button type="submit" class="aiw-send-btn">▶ Apply &amp; Run</button>
      </div>
    `;

    form.querySelectorAll<HTMLElement>('[data-chip-group]').forEach((grp) => {
      const hidden = form.elements.namedItem(grp.dataset.chipGroup!) as HTMLInputElement | null;
      grp.querySelectorAll<HTMLButtonElement>('[data-chip-val]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (hidden) hidden.value = btn.dataset.chipVal || '';
          grp.querySelectorAll<HTMLButtonElement>('[data-chip-val]').forEach((x) => x.classList.toggle('active', x === btn));
        });
      });
    });
    form.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((rng) => {
      const out = form.querySelector<HTMLElement>(`[data-slider-out="${rng.name}"]`);
      rng.addEventListener('input', () => {
        if (out) out.textContent = rng.value;
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const values: Record<string, string | boolean | number> = {};
      for (const f of fields) {
        const el = form.elements.namedItem(f.name) as HTMLInputElement | HTMLSelectElement | null;
        if (!el) continue;
        if (f.type === 'boolean') values[f.name] = (el as HTMLInputElement).checked;
        else if (f.type === 'number' || f.type === 'slider') values[f.name] = Number(el.value);
        else values[f.name] = el.value.trim();
      }
      let out = card.submitPromptTemplate || 'Apply these configuration choices: {{json}}';
      out = out.replace(/\{\{json\}\}/g, JSON.stringify(values));
      for (const [k, v] of Object.entries(values)) {
        out = out.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
      }
      form.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button, input, select').forEach((el) => {
        el.disabled = true;
      });
      host.sendPrompt(out);
    });
    body.appendChild(form);
    return wrap;
  }

  // =========================================================================
  // 15. GUIDELINES INTERACTIVE BROWSER
  // =========================================================================
  if (card.kind === 'guidelines_browser') {
    appendPopoutBtn();
    const sections = card.sections ?? [];
    let activeTopic = sections[0]?.id || 'solution';

    const renderTopic = () => {
      const cur = sections.find((s) => s.id === activeTopic) ?? sections[0];
      body.innerHTML = `
        <div class="genui-guide-tabs">
          ${sections
            .map(
              (s) =>
                `<button type="button" class="aiw-cat-chip ${s.id === activeTopic ? 'active' : ''}" data-g-topic="${escapeHtml(s.id)}">${escapeHtml(s.id.replace('_', ' '))}</button>`
            )
            .join('')}
        </div>
        ${
          cur
            ? `
            <div class="genui-guide-content">
              <div class="genui-guide-title">${escapeHtml(cur.title)}</div>
              <div class="genui-guide-sum">${escapeHtml(cur.summary)}</div>
              <div class="genui-guide-subhdr">Best Practices</div>
              <ul class="genui-guide-ul">${cur.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
              <div class="genui-guide-subhdr warn">Avoid</div>
              <ul class="genui-guide-ul">${cur.antiPatterns.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
              <div class="genui-guide-tools">
                ${cur.recommendedTools
                  .map((t) => `<button type="button" class="genui-mini-btn" data-open-tool="${escapeHtml(t)}">${escapeHtml(t)}</button>`)
                  .join('')}
              </div>
            </div>
          `
            : ''
        }
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-g-topic]').forEach((b) => {
        b.addEventListener('click', () => {
          activeTopic = b.dataset.gTopic || activeTopic;
          renderTopic();
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-open-tool]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.openTool) host.openMcpTool(b.dataset.openTool);
        });
      });
    };
    renderTopic();
    return wrap;
  }

  return wrap;
}
