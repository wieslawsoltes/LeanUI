import {
  ExprEngine,
  buildLiveViewHierarchy,
  computeCausalTrace,
  escapeHtml,
  evaluateFullEnv,
  evaluateImmediateCommand,
  getCollectionSchemas,
  getNodeById,
  uid,
  type ImmediateEvalResult,
  type RuntimeRecord,
  type ViewHierarchyNode
} from '@leanui/core';
import {
  getPrimarySelectedNodeId,
  toRuntimeGraph,
  type RuntimeTraceEntry,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';
import { ideWorkbenchController } from './ide-workbench-panels.js';
import { getPrimaryLineForNode } from './source-map.js';

const immediateLog: ImmediateEvalResult[] = [];
const immediateHistory: string[] = [];
let immediateHistIdx = -1;
let breakpointsMuted = false;

function renderViewHierarchyRows(nodes: ViewHierarchyNode[]): string {
  const out: string[] = [];
  const walk = (n: ViewHierarchyNode) => {
    const indent = n.depth * 12;
    out.push(`
      <button type="button" class="idew-item" style="padding-left:${8 + indent}px" data-dbg-nav-node="${escapeHtml(n.nodeId)}">
        <div class="idew-item-main">
          <span class="idew-item-title">${n.depth > 0 ? '└ ' : ''}${escapeHtml(n.name)} <span style="font-weight:400;color:var(--text-muted)">&lt;${escapeHtml(n.tag)}&gt; · ${n.bounds.width}×${n.bounds.height}</span></span>
          <span class="idew-item-sub">${n.bindings.length > 0 ? escapeHtml(n.bindings.join(' · ')) : escapeHtml(n.layoutMode)}</span>
        </div>
        <span class="idew-pill ${n.a11yStatus === 'pass' ? 'is-ok' : 'is-warn'}" title="${escapeHtml(n.a11yNote)}">${n.a11yStatus === 'pass' ? 'A11y OK' : 'A11y ⚠'}</span>
      </button>
    `);
    for (const c of n.children) walk(c);
  };
  for (const r of nodes) walk(r);
  return out.join('');
}

function formatWatchValue(val: unknown): string {
  if (Array.isArray(val)) return `[${val.length} rows]`;
  if (typeof val === 'string') return JSON.stringify(val);
  if (val === undefined) return 'undefined';
  return String(val);
}

/**
 * Checks whether a newly recorded runtime transition hit any node breakpoint
 * or an invariant violation (when Break-on-Violation is enabled).
 */
export function evaluateDebugBreakpoint(
  state: StudioState,
  entry: RuntimeTraceEntry,
  callbacks?: StudioCallbacks
): { hit: boolean; reason: string | null; stepIdx: number } {
  const steps = entry.executionSteps || [];
  let hitIdx = -1;
  let reason: string | null = null;

  const postEnv = evaluateFullEnv(state, entry.stateAfter);
  const schemas = getCollectionSchemas(state.nodes);

  for (let i = 0; i < steps.length; i++) {
    if (breakpointsMuted) break;
    const nid = steps[i].nodeId;
    if (state.debug.breakpoints.has(nid)) {
      const condExpr = state.debug.breakpointConditions.get(nid)?.trim();
      if (condExpr && condExpr.toLowerCase().startsWith('log:')) {
        // Non-blocking Tracepoint / Logpoint (Xcode & Visual Studio style!)
        const msgTpl = condExpr.slice(4).trim();
        const interpolated = msgTpl.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, k) =>
          k in postEnv ? String(postEnv[k]) : `{${k}}`
        );
        immediateLog.unshift({
          id: uid('tp'),
          command: `tracepoint@${steps[i].name}`,
          ok: true,
          output: interpolated || `Hit ${steps[i].name}`,
          timestamp: Date.now()
        });
        if (immediateLog.length > 30) immediateLog.pop();
        continue;
      }
      if (condExpr) {
        let matched = false;
        try {
          matched = Boolean(ExprEngine.evaluate(ExprEngine.parse(condExpr), postEnv, schemas));
        } catch {
          matched = true;
        }
        if (!matched) continue;
        hitIdx = i;
        reason = `Conditional breakpoint on '${steps[i].name}' (${condExpr})`;
        break;
      }
      hitIdx = i;
      reason = `Breakpoint hit on '${steps[i].name}'`;
      break;
    }
  }

  if (hitIdx === -1 && state.debug.breakOnViolation && !entry.allInvariantsHold) {
    const failedIdx = steps.findIndex((s) => s.status === 'violated');
    hitIdx = failedIdx >= 0 ? failedIdx : Math.max(0, steps.length - 1);
    const failedInv = entry.invariants.find((i) => !i.holds);
    reason = `Invariant violated: ${failedInv?.name || 'constraint failed'}`;
  }

  if (hitIdx >= 0) {
    state.debug.paused = true;
    state.debug.activePathStep = hitIdx;
    const hitNodeId = steps[hitIdx]?.nodeId;
    if (hitNodeId) {
      state.debug.highlightedNodeId = hitNodeId;
      callbacks?.focusNodeEverywhere(hitNodeId, { pan: true, flashPreview: true });
    }
    if (reason) showToast(`⏸ ${reason} (step #${entry.step})`);
    return { hit: true, reason, stepIdx: hitIdx };
  }

  // Not paused: highlight last step lightly when debug trace overlay is on
  state.debug.paused = false;
  state.debug.activePathStep = -1;
  return { hit: false, reason: null, stepIdx: -1 };
}

export function initDebuggerPanel(state: StudioState, callbacks: StudioCallbacks): void {
  // Seed one helpful default watch expression if empty
  if (state.debug.watches.length === 0) {
    state.debug.watches.push({ id: uid('watch'), expr: 'count <= maxLimit' });
  }

  // Canvas floating Debug Bar controls (shown when paused or stepping)
  document.getElementById('canvasDbgContinueBtn')?.addEventListener('click', () => {
    state.debug.paused = false;
    state.debug.activePathStep = -1;
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderDebugger();
    showToast('▶ Resumed live execution');
  });
  document.getElementById('canvasDbgPrevBtn')?.addEventListener('click', () => {
    callbacks.setDebugPathStep(Math.max(0, state.debug.activePathStep - 1), { pause: true });
  });
  document.getElementById('canvasDbgNextBtn')?.addEventListener('click', () => {
    const entry = state.runtimeTrace[state.runtimeTraceIndex];
    const maxStep = Math.max(0, (entry?.executionSteps.length ?? 1) - 1);
    if (state.debug.activePathStep >= maxStep) {
      state.debug.paused = false;
      state.debug.activePathStep = -1;
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderDebugger();
      showToast('Completed execution path step-through');
    } else {
      callbacks.setDebugPathStep(state.debug.activePathStep + 1, { pause: true });
    }
  });
  document.getElementById('canvasDbgInspectBtn')?.addEventListener('click', () => {
    callbacks.toggleUiInspectMode();
  });

  // Preview Bar `⌖ Inspect UI` toggle
  document.getElementById('previewInspectBtn')?.addEventListener('click', () => {
    callbacks.toggleUiInspectMode();
  });

  // Global Debugger Keyboard Shortcuts (F5 Continue, F10 Step Next, F9 Toggle Breakpoint on Selected)
  document.addEventListener('keydown', (e) => {
    const anyModal = Boolean(document.querySelector('dialog[open]'));
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (anyModal || ['input', 'textarea', 'select'].includes(tag)) return;

    if (e.key === 'F5' && state.debug.paused) {
      e.preventDefault();
      state.debug.paused = false;
      state.debug.activePathStep = -1;
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderDebugger();
      showToast('▶ Continued execution (F5)');
    } else if (e.key === 'F10') {
      const entry = state.runtimeTrace[state.runtimeTraceIndex];
      if (!entry || !entry.executionSteps.length) return;
      e.preventDefault();
      const next = state.debug.activePathStep < 0 ? 0 : state.debug.activePathStep + 1;
      if (next >= entry.executionSteps.length) {
        state.debug.paused = false;
        state.debug.activePathStep = -1;
        callbacks.renderNodes();
        callbacks.renderEdges();
        callbacks.renderDebugger();
      } else {
        callbacks.setDebugPathStep(next, { pause: true });
      }
    } else if (e.key === 'F9') {
      const selId = getPrimarySelectedNodeId(state);
      if (selId) {
        e.preventDefault();
        callbacks.toggleBreakpoint(selId);
      }
    }
  });
}

export function renderDebuggerPanel(state: StudioState, callbacks: StudioCallbacks): void {
  const container = document.getElementById('debugPanelBody');
  const entry: RuntimeTraceEntry | null = state.runtimeTrace[state.runtimeTraceIndex] ?? null;
  const steps = entry?.executionSteps ?? [];
  const activeIdx =
    state.debug.activePathStep >= 0 && state.debug.activePathStep < steps.length
      ? state.debug.activePathStep
      : -1;
  const activeStep = activeIdx >= 0 ? steps[activeIdx] : null;

  // Sync Preview `⌖ Inspect` toggle button & overlay state
  const inspectBtn = document.getElementById('previewInspectBtn');
  inspectBtn?.classList.toggle('active', state.debug.uiInspectMode);
  const previewMount = document.getElementById('previewMount');
  previewMount?.classList.toggle('ui-inspect-active', state.debug.uiInspectMode);

  // Sync Canvas Floating Debug Step Bar (visible whenever paused or stepping an execution path)
  const dbgBar = document.getElementById('canvasDebugBar');
  const dbgLabel = document.getElementById('canvasDbgLabel');
  if (dbgBar && dbgLabel) {
    const showBar = state.debug.paused || activeIdx >= 0;
    dbgBar.hidden = !showBar;
    if (showBar) {
      dbgLabel.textContent = activeStep
        ? `⏸ Step ${activeStep.order}/${steps.length} · ${activeStep.name} (${activeStep.valueText})`
        : `⏸ Paused @ step #${entry?.step ?? 0}`;
    }
  }

  if (!container) return;

  const env = evaluateFullEnv(state, state.runtimeState);
  const collectionSchemas = getCollectionSchemas(state.nodes);
  const srcMap = state.debug.sourceMap;
  const selNodeId = activeStep?.nodeId ?? getPrimarySelectedNodeId(state);
  const selNode = getNodeById(state.nodes, selNodeId);
  const causal = selNode ? computeCausalTrace(state, [selNode.id]) : null;

  // 1. Execution Path Call-Stack Rows
  const pathHtml = steps.length
    ? steps
        .map((st, idx) => {
          const isCur = idx === activeIdx;
          const hasBp = state.debug.breakpoints.has(st.nodeId);
          const leanLn = getPrimaryLineForNode(srcMap, 'lean', st.nodeId);
          const htmlLn = getPrimaryLineForNode(srcMap, 'html', st.nodeId);
          const tsxLn = getPrimaryLineForNode(srcMap, 'tsx', st.nodeId);
          return `
            <div class="dbg-path-row${isCur ? ' active' : ''} status-${st.status}" data-dbg-step-idx="${idx}">
              <button type="button" class="dbg-bp-dot${hasBp ? ' set' : ''}" data-dbg-bp="${st.nodeId}" title="${hasBp ? 'Remove breakpoint' : 'Set breakpoint'} on ${escapeHtml(st.name)}" aria-label="Toggle breakpoint"></button>
              <span class="dbg-step-ord">${st.order}</span>
              <span class="dbg-step-info">
                <span class="dbg-step-name">${escapeHtml(st.name)} <span class="dbg-step-role">${escapeHtml(st.role)}</span></span>
                <span class="dbg-step-detail">${escapeHtml(st.detail)}</span>
              </span>
              <span class="dbg-step-val">${escapeHtml(st.valueText)}</span>
              <span class="dbg-jump-group">
                <button type="button" class="dbg-jump-btn" data-dbg-nav-node="${st.nodeId}" title="Focus node on Canvas &amp; highlight UI">◈</button>
                ${leanLn ? `<button type="button" class="dbg-jump-btn" data-dbg-nav-code="lean" data-dbg-nav-id="${st.nodeId}" title="Jump to Lean 4 line ${leanLn}">λ</button>` : ''}
                ${htmlLn ? `<button type="button" class="dbg-jump-btn" data-dbg-nav-code="html" data-dbg-nav-id="${st.nodeId}" title="Jump to HTML line ${htmlLn}">◇</button>` : ''}
                ${tsxLn ? `<button type="button" class="dbg-jump-btn" data-dbg-nav-code="tsx" data-dbg-nav-id="${st.nodeId}" title="Jump to React TSX line ${tsxLn}">⚛</button>` : ''}
              </span>
            </div>
          `;
        })
        .join('')
    : `<div class="trace-empty">Interact with Live Preview or select a Timeline step to trace execution paths.</div>`;

  // 2. Omnidirectional Scope Inspector for Focused/Selected Node
  let scopeHtml = `<div class="trace-empty">Select any Node, UI element (⌖ Inspect), Code line, or State chip to trace connections in every direction.</div>`;
  if (selNode) {
    const leanLines = srcMap?.nodeToLines.get(selNode.id)?.lean ?? [];
    const htmlLines = srcMap?.nodeToLines.get(selNode.id)?.html ?? [];
    const tsxLines = srcMap?.nodeToLines.get(selNode.id)?.tsx ?? [];
    const liveVal =
      selNode.kind === 'state' || selNode.kind === 'collection'
        ? formatWatchValue(state.runtimeState[selNode.name])
        : selNode.kind === 'computed' || selNode.kind === 'predicate'
          ? formatWatchValue(env[selNode.name])
          : null;
    const upNodes = [...(causal?.upstreamNodeIds ?? [])]
      .map((id) => getNodeById(state.nodes, id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));
    const downNodes = [...(causal?.downstreamNodeIds ?? [])]
      .map((id) => getNodeById(state.nodes, id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));
    const hasBp = state.debug.breakpoints.has(selNode.id);

    scopeHtml = `
      <div class="dbg-scope-card">
        <div class="dbg-scope-head">
          <div>
            <span class="dbg-scope-kind">${escapeHtml(selNode.kind)}</span>
            <strong class="dbg-scope-name">${escapeHtml(selNode.name)}</strong>
            ${liveVal !== null ? `<span class="dbg-scope-val">= ${escapeHtml(liveVal)}</span>` : ''}
          </div>
          <button type="button" class="btn btn-sm${hasBp ? ' btn-danger' : ''}" data-dbg-bp="${selNode.id}" title="Toggle breakpoint (F9)">${hasBp ? '● BP On' : '○ Add BP'}</button>
        </div>
        <div class="dbg-cross-links">
          <button type="button" class="dbg-link-pill" data-dbg-nav-node="${selNode.id}">◈ Canvas</button>
          <button type="button" class="dbg-link-pill" data-dbg-flash-ui="${selNode.id}">▶ Highlight UI</button>
          ${leanLines.length ? `<button type="button" class="dbg-link-pill" data-dbg-nav-code="lean" data-dbg-nav-id="${selNode.id}">λ Lean :${leanLines[0]}</button>` : ''}
          ${htmlLines.length ? `<button type="button" class="dbg-link-pill" data-dbg-nav-code="html" data-dbg-nav-id="${selNode.id}">◇ HTML :${htmlLines[0]}</button>` : ''}
          ${tsxLines.length ? `<button type="button" class="dbg-link-pill" data-dbg-nav-code="tsx" data-dbg-nav-id="${selNode.id}">⚛ TSX :${tsxLines[0]}</button>` : ''}
          ${selNode.kind === 'invariant' || selNode.kind === 'proof_rule' || selNode.kind === 'style' || selNode.kind === 'resource' ? `<button type="button" class="dbg-link-pill" data-dbg-nav-proof="${selNode.id}">✓ Proof</button>` : ''}
        </div>
        <div class="dbg-conn-grid">
          <div class="dbg-conn-col">
            <span class="dbg-conn-lbl">↑ Upstream (${upNodes.length})</span>
            <div class="dbg-conn-chips">
              ${
                upNodes.length
                  ? upNodes
                      .map(
                        (n) =>
                          `<button type="button" class="dbg-node-chip" data-dbg-nav-node="${n.id}" title="${escapeHtml(n.kind)}">${escapeHtml(n.name)}</button>`
                      )
                      .join('')
                  : `<span class="dbg-conn-none">root source</span>`
              }
            </div>
          </div>
          <div class="dbg-conn-col">
            <span class="dbg-conn-lbl">↓ Downstream (${downNodes.length})</span>
            <div class="dbg-conn-chips">
              ${
                downNodes.length
                  ? downNodes
                      .map(
                        (n) =>
                          `<button type="button" class="dbg-node-chip" data-dbg-nav-node="${n.id}" title="${escapeHtml(n.kind)}">${escapeHtml(n.name)}</button>`
                      )
                      .join('')
                  : `<span class="dbg-conn-none">terminal sink</span>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // 3. Breakpoints List (with Conditional Expression support)
  const bpIds = [...state.debug.breakpoints].filter((id) => Boolean(getNodeById(state.nodes, id)));
  const bpHtml = bpIds.length
    ? bpIds
        .map((id) => {
          const n = getNodeById(state.nodes, id)!;
          const leanLn = getPrimaryLineForNode(srcMap, 'lean', id);
          const cond = state.debug.breakpointConditions.get(id) || '';
          return `
            <div class="dbg-bp-row" style="flex-wrap:wrap">
              <span class="dbg-bp-dot set"></span>
              <button type="button" class="dbg-bp-name" data-dbg-nav-node="${id}">${escapeHtml(n.name)} <span class="dbg-step-role">${escapeHtml(n.kind)}</span></button>
              ${leanLn ? `<button type="button" class="dbg-jump-btn" data-dbg-nav-code="lean" data-dbg-nav-id="${id}" title="Lean line ${leanLn}">:${leanLn}</button>` : ''}
              <button type="button" class="dbg-jump-btn danger" data-dbg-bp="${id}" title="Remove breakpoint">×</button>
              <input type="text" class="input-ctrl mono" data-dbg-bp-cond="${id}" value="${escapeHtml(cond)}" placeholder="Condition (opt), e.g. count > 5" style="width:100%;margin-top:4px;font-size:10.5px;padding:3px 6px" />
            </div>
          `;
        })
        .join('')
    : `<div class="trace-empty">No breakpoints set. Click a node's ● dot, a code line number, or press F9.</div>`;

  // 4. Scoped Watch Expressions (Evaluated against active Timeline Frame!)
  const watchesHtml = state.debug.watches
    .map((w) => {
      let valHtml = '';
      let isErr = false;
      try {
        const ast = ExprEngine.parse(w.expr);
        const res = ExprEngine.evaluate(ast, env, collectionSchemas);
        valHtml = escapeHtml(formatWatchValue(res as RuntimeRecord | unknown));
      } catch (err) {
        isErr = true;
        valHtml = escapeHtml(err instanceof Error ? err.message : 'eval error');
      }
      return `
        <div class="dbg-watch-row${isErr ? ' err' : ''}">
          <code class="dbg-watch-expr">${escapeHtml(w.expr)}</code>
          <span class="dbg-watch-val">${valHtml}</span>
          <button type="button" class="dbg-jump-btn danger" data-dbg-del-watch="${w.id}" title="Remove watch">×</button>
        </div>
      `;
    })
    .join('');

  const statusText = state.debug.paused
    ? `Paused @ ${activeStep?.name || `step #${entry?.step ?? 0}`}`
    : state.debug.uiInspectMode
      ? 'UI Picker Active'
      : `Tracing · step #${entry?.step ?? 0}`;

  container.innerHTML = `
    <div class="dbg-toolbar">
      <div class="dbg-status-wrap">
        <span class="pulse-dot" style="background:${state.debug.paused ? '#f59e0b' : state.debug.uiInspectMode ? '#3b82f6' : '#10b981'};box-shadow:none"></span>
        <span class="dbg-status-txt">${escapeHtml(statusText)}</span>
      </div>
      <div class="dbg-transport">
        <button type="button" class="timeline-btn${state.debug.paused ? ' primary' : ''}" id="dbgContinueBtn" ${!state.debug.paused && activeIdx < 0 ? 'disabled' : ''} title="Continue live execution (F5)">▶</button>
        <button type="button" class="timeline-btn" id="dbgStepPrevBtn" ${!steps.length || activeIdx <= 0 ? 'disabled' : ''} title="Step back in execution path">◀</button>
        <button type="button" class="timeline-btn" id="dbgStepNextBtn" ${!steps.length ? 'disabled' : ''} title="Step next node in execution path (F10)">⤵</button>
        <button type="button" class="timeline-btn${state.debug.uiInspectMode ? ' primary' : ''}" id="dbgUiPickBtn" title="Pick any Live UI element to inspect its node, state &amp; code">⌖ UI</button>
      </div>
    </div>

    <div class="dbg-scroll scroller">
      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Execution Path · Step #${entry?.step ?? 0} (${steps.length} nodes)</span>
          <label class="dbg-check-inline" title="Automatically pause debugger when any invariant or proof rule fails">
            <input type="checkbox" id="dbgBreakViolationChk" ${state.debug.breakOnViolation ? 'checked' : ''} />
            <span>Break on Violation</span>
          </label>
        </div>
        <div class="dbg-path-list">${pathHtml}</div>
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Omnidirectional Inspector &amp; Scope</span>
          <span class="monitor-submeta">Nodes ⇄ UI ⇄ Code ⇄ Proofs</span>
        </div>
        ${scopeHtml}
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Breakpoints &amp; Tracepoints (${bpIds.length})</span>
          <div style="display:flex;gap:4px">
            <button type="button" class="btn btn-sm${breakpointsMuted ? ' active' : ''}" id="dbgMuteBpsBtn" title="Mute / Unmute all breakpoints (Xcode / VS)">${breakpointsMuted ? '🔇 Muted' : '🔊 Active'}</button>
            ${bpIds.length ? `<button type="button" class="btn btn-sm" id="dbgClearBpsBtn">Clear</button>` : ''}
          </div>
        </div>
        <div class="dbg-bp-list">${bpHtml}</div>
        <div style="font-size:10px;color:var(--text-muted);margin-top:3px">Tip: Prefix condition with <code>log: count={count}</code> for a non-blocking Tracepoint/Logpoint.</div>
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Immediate Window REPL (VS / LLDB)</span>
          <span class="monitor-submeta">:state · :invariants · :set · :dispatch</span>
        </div>
        <div class="idew-repl-box">
          <form class="dbg-watch-form" id="dbgImmediateForm" style="margin:0">
            <input type="text" class="input-ctrl mono" id="dbgImmediateInput" placeholder="> count + 1  or  :set count = 5  or  :invariants" aria-label="Immediate Window REPL command" />
            <button type="submit" class="btn btn-sm">Eval</button>
          </form>
          <div class="idew-repl-log" id="dbgImmediateLog">
            ${
              immediateLog.length === 0
                ? `<div class="trace-empty">Evaluate expressions, check <code>:invariants</code>, or mutate live state with <code>:set</code>.</div>`
                : immediateLog
                    .slice(0, 12)
                    .map(
                      (r) => `<div class="idew-repl-entry ${r.ok ? 'is-ok' : 'is-err'}">
                        <span style="color:var(--text-muted)">&gt; ${escapeHtml(r.command)}</span>
                        <span>${escapeHtml(r.output)}</span>
                      </div>`
                    )
                    .join('')
            }
          </div>
        </div>
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Live View Hierarchy &amp; A11y Constraints (Xcode)</span>
          <span class="monitor-submeta">Click any view to focus</span>
        </div>
        <div class="idew-list">${renderViewHierarchyRows(buildLiveViewHierarchy(toRuntimeGraph(state))) || `<div class="trace-empty">No view nodes in active module.</div>`}</div>
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Watch Expressions (Step #${entry?.step ?? 0})</span>
        </div>
        <form class="dbg-watch-form" id="dbgWatchForm">
          <input type="text" class="input-ctrl mono" id="dbgWatchInput" placeholder="Expr e.g. count + 1, maxLimit - count, !atLimit" aria-label="Add watch expression" />
          <button type="submit" class="btn btn-sm">Add</button>
        </form>
        <div class="dbg-watch-list">${watchesHtml || `<div class="trace-empty">Add an expression to evaluate live across any timeline frame.</div>`}</div>
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Data Breakpoints / LLDB Watchpoints (${ideWorkbenchController.getDataWatchpoints().length})</span>
          <span class="monitor-submeta">Break or Log on State Write</span>
        </div>
        <form class="dbg-watch-form" id="dbgWatchpointForm" style="flex-wrap:wrap">
          <select class="idew-select" id="dbgWpStateSel" aria-label="State field to watch">
            ${state.nodes
              .filter((n) => n.kind === 'state' || n.kind === 'collection')
              .map((n) => `<option value="${escapeHtml(n.name)}">${escapeHtml(n.name)}</option>`)
              .join('') || `<option value="count">count</option>`}
          </select>
          <input type="text" class="input-ctrl mono" id="dbgWpCondInp" placeholder="When expr (opt), e.g. count > 5" style="flex:1 1 110px" />
          <select class="idew-select" id="dbgWpModeSel" aria-label="Watchpoint action">
            <option value="break">Break</option>
            <option value="log">Log</option>
          </select>
          <button type="submit" class="btn btn-sm">+ Watch</button>
        </form>
        <div class="idew-list" id="dbgWatchpointList">
          ${
            ideWorkbenchController.getDataWatchpoints().length === 0
              ? `<div class="trace-empty">No Data Watchpoints set. Watch any State field to pause or log whenever it mutates.</div>`
              : ideWorkbenchController
                  .getDataWatchpoints()
                  .map(
                    (wp) => `<div class="idew-check-row">
                      <label class="idew-check-label">
                        <input type="checkbox" data-dbg-wp-toggle="${escapeHtml(wp.id)}"${wp.enabled ? ' checked' : ''} />
                        <div class="idew-item-main">
                          <span class="idew-item-title">watch <code>${escapeHtml(wp.stateName)}</code>${wp.condition ? ` if <code>${escapeHtml(wp.condition)}</code>` : ''}</span>
                          <span class="idew-item-sub">mode: ${escapeHtml(wp.mode)} · hits: ${wp.hitCount}${wp.lastValue !== undefined ? ` · val=${escapeHtml(wp.lastValue)}` : ''}</span>
                        </div>
                      </label>
                      <span class="idew-pill ${wp.hitCount > 0 ? 'is-warn' : 'is-focus'}">${wp.mode.toUpperCase()}</span>
                      <button type="button" class="dbg-jump-btn danger" data-dbg-wp-del="${escapeHtml(wp.id)}" title="Remove watchpoint">×</button>
                    </div>`
                  )
                  .join('')
          }
        </div>
      </div>

      <div class="monitor-section">
        <div class="monitor-subhead">
          <span>Exception &amp; Invariant Settings (Visual Studio)</span>
          <span class="monitor-submeta">Persisted</span>
        </div>
        <div class="idew-row" id="dbgExceptionSettingsBox" style="gap:10px">
          ${(() => {
            const ex = ideWorkbenchController.getExceptionSettings();
            return `
              <label class="dbg-check-inline"><input type="checkbox" data-dbg-ex="breakOnInvariantViolation"${ex.breakOnInvariantViolation ? ' checked' : ''} /><span>Invariant Violation</span></label>
              <label class="dbg-check-inline"><input type="checkbox" data-dbg-ex="breakOnExprError"${ex.breakOnExprError ? ' checked' : ''} /><span>Expr Eval Error</span></label>
              <label class="dbg-check-inline"><input type="checkbox" data-dbg-ex="breakOnGuardBlocked"${ex.breakOnGuardBlocked ? ' checked' : ''} /><span>Guard Blocked</span></label>
              <label class="dbg-check-inline"><input type="checkbox" data-dbg-ex="breakOnOutOfBounds"${ex.breakOnOutOfBounds ? ' checked' : ''} /><span>State Out-of-Bounds</span></label>
            `;
          })()}
        </div>
      </div>
    </div>
  `;

  // Wire event listeners inside Debugger Panel
  container.querySelector('#dbgContinueBtn')?.addEventListener('click', () => {
    state.debug.paused = false;
    state.debug.activePathStep = -1;
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderDebugger();
    showToast('▶ Resumed live execution');
  });
  container.querySelector('#dbgStepPrevBtn')?.addEventListener('click', () => {
    callbacks.setDebugPathStep(Math.max(0, activeIdx - 1), { pause: true });
  });
  container.querySelector('#dbgStepNextBtn')?.addEventListener('click', () => {
    const next = activeIdx < 0 ? 0 : activeIdx + 1;
    if (next >= steps.length) {
      state.debug.paused = false;
      state.debug.activePathStep = -1;
      callbacks.renderNodes();
      callbacks.renderEdges();
      callbacks.renderDebugger();
    } else {
      callbacks.setDebugPathStep(next, { pause: true });
    }
  });
  container.querySelector('#dbgUiPickBtn')?.addEventListener('click', () => {
    callbacks.toggleUiInspectMode();
  });
  container.querySelector<HTMLInputElement>('#dbgBreakViolationChk')?.addEventListener('change', (e) => {
    state.debug.breakOnViolation = (e.target as HTMLInputElement).checked;
  });
  container.querySelector('#dbgMuteBpsBtn')?.addEventListener('click', () => {
    breakpointsMuted = !breakpointsMuted;
    showToast(breakpointsMuted ? '🔇 Muted all breakpoints' : '🔊 Re-enabled breakpoints');
    renderDebuggerPanel(state, callbacks);
  });
  container.querySelector('#dbgClearBpsBtn')?.addEventListener('click', () => {
    state.debug.breakpoints.clear();
    state.debug.breakpointConditions.clear();
    callbacks.renderNodes();
    callbacks.renderDebugger();
    showToast('Cleared all breakpoints');
  });

  container.querySelectorAll<HTMLInputElement>('[data-dbg-bp-cond]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const id = inp.dataset.dbgBpCond!;
      const expr = inp.value.trim();
      if (expr) state.debug.breakpointConditions.set(id, expr);
      else state.debug.breakpointConditions.delete(id);
      showToast(expr ? `Set breakpoint condition: ${expr}` : 'Cleared breakpoint condition');
    });
  });

  container.querySelectorAll<HTMLElement>('[data-dbg-step-idx]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      callbacks.setDebugPathStep(Number(row.dataset.dbgStepIdx), { pause: true });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-bp]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.toggleBreakpoint(btn.dataset.dbgBp!);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-nav-node]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.focusNodeEverywhere(btn.dataset.dbgNavNode!, { pan: true, flashPreview: true });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-flash-ui]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.highlightPreviewNode(btn.dataset.dbgFlashUi!);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-nav-code]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.jumpToCode(
        btn.dataset.dbgNavCode as 'lean' | 'html' | 'tsx',
        btn.dataset.dbgNavId!
      );
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-nav-proof]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.jumpToProof(btn.dataset.dbgNavProof!);
    });
  });

  const immInput = container.querySelector<HTMLInputElement>('#dbgImmediateInput');
  immInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && immediateHistory.length > 0) {
      e.preventDefault();
      immediateHistIdx = Math.min(immediateHistory.length - 1, immediateHistIdx + 1);
      immInput.value = immediateHistory[immediateHistIdx] || '';
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      immediateHistIdx = Math.max(-1, immediateHistIdx - 1);
      immInput.value = immediateHistIdx >= 0 ? immediateHistory[immediateHistIdx] : '';
    }
  });

  container.querySelector<HTMLFormElement>('#dbgImmediateForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const cmd = immInput?.value.trim() || '';
    if (!cmd) return;
    immediateHistory.unshift(cmd);
    if (immediateHistory.length > 30) immediateHistory.pop();
    immediateHistIdx = -1;

    const res = evaluateImmediateCommand(toRuntimeGraph(state), state.runtimeState, cmd);
    immediateLog.unshift(res);
    if (immediateLog.length > 30) immediateLog.pop();

    if (res.mutatedState) {
      const prevSnap = { ...state.runtimeState };
      Object.assign(state.runtimeState, res.mutatedState);
      ideWorkbenchController.checkWatchpointsOnTransition(prevSnap, state.runtimeState);
      callbacks.refreshAll({ rebuildPreview: true });
    } else if (res.dispatchedAction) {
      const btn = document.querySelector<HTMLButtonElement>(`#previewMount button[data-action-name="${CSS.escape(res.dispatchedAction)}"]`);
      btn?.click();
    }
    renderDebuggerPanel(state, callbacks);
    requestAnimationFrame(() => document.getElementById('dbgImmediateInput')?.focus());
  });

  container.querySelector<HTMLFormElement>('#dbgWatchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = container.querySelector<HTMLInputElement>('#dbgWatchInput');
    const expr = inp?.value.trim() || '';
    if (!expr) return;
    state.debug.watches.push({ id: uid('watch'), expr });
    renderDebuggerPanel(state, callbacks);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-del-watch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.dbgDelWatch;
      state.debug.watches = state.debug.watches.filter((w) => w.id !== id);
      renderDebuggerPanel(state, callbacks);
    });
  });

  container.querySelector<HTMLFormElement>('#dbgWatchpointForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const stName = container.querySelector<HTMLSelectElement>('#dbgWpStateSel')?.value || '';
    const cond = container.querySelector<HTMLInputElement>('#dbgWpCondInp')?.value || '';
    const mode = (container.querySelector<HTMLSelectElement>('#dbgWpModeSel')?.value as 'break' | 'log') || 'break';
    ideWorkbenchController.addDataWatchpoint(stName, cond, mode);
  });

  container.querySelectorAll<HTMLInputElement>('[data-dbg-wp-toggle]').forEach((chk) => {
    chk.addEventListener('change', () => {
      ideWorkbenchController.toggleDataWatchpoint(chk.dataset.dbgWpToggle || '');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dbg-wp-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ideWorkbenchController.removeDataWatchpoint(btn.dataset.dbgWpDel || '');
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-dbg-ex]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const key = chk.dataset.dbgEx as
        | 'breakOnInvariantViolation'
        | 'breakOnExprError'
        | 'breakOnGuardBlocked'
        | 'breakOnOutOfBounds';
      ideWorkbenchController.setExceptionSetting(key, chk.checked);
    });
  });
}
