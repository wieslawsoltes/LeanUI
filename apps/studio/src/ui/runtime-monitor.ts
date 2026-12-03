import { generateTraceTestSuite } from '@leanui/codegen';
import { renderIcon } from './icons.js';
import {
  cloneGraph,
  coerceInitValue,
  escapeHtml,
  evaluateFullEnv,
  getNodesByKind,
  sanitizeIdent,
  type RuntimeRecord
} from '@leanui/core';
import {
  jumpToRuntimeTrace,
  recordRuntimeStep,
  stopRuntimeReplay,
  syncRuntimeStateSchema,
  toRuntimeGraph,
  type RuntimeStateDiffItem,
  type RuntimeTraceEntry,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showStudioContextMenu, type StudioContextMenuEntry } from './context-menu.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
import { openKeyboardShortcutsModal } from './keybindings.js';
import { openAnchoredToolbarMenu } from './studio-toolbar.js';
import { renderPreviewStructure, updatePreviewBindings } from './preview.js';

function formatTraceVal(val: unknown, kind: 'state' | 'collection' = 'state'): string {
  if (kind === 'collection' || Array.isArray(val)) {
    const arr = Array.isArray(val) ? val : [];
    return `[${arr.length} row${arr.length === 1 ? '' : 's'}]`;
  }
  if (typeof val === 'string') return JSON.stringify(val);
  if (val === undefined) return 'undefined';
  return String(val);
}

function formatDiffSummary(diff: RuntimeStateDiffItem[]): string {
  if (!diff.length) return 'no state delta';
  return diff
    .slice(0, 3)
    .map((d) => `${d.field}: ${formatTraceVal(d.before, d.kind)} → ${formatTraceVal(d.after, d.kind)}`)
    .join(', ') + (diff.length > 3 ? ` (+${diff.length - 3})` : '');
}

function applyTraceJump(state: StudioState, index: number, callbacks?: StudioCallbacks): void {
  const entry = jumpToRuntimeTrace(state, index);
  if (!entry) return;
  state.debug.activePathStep = -1;
  state.debug.paused = false;
  updatePreviewBindings(state, callbacks);
  callbacks?.renderNodes();
  callbacks?.renderEdges();
  callbacks?.renderDebugger();
  callbacks?.renderSpatialStages?.();
}

export function initRuntimeMonitor(state: StudioState, callbacks: StudioCallbacks): void {
  const panel = document.getElementById('runtimeMonitorPanel');
  const firstBtn = document.getElementById('traceFirstBtn') as HTMLButtonElement | null;
  const prevBtn = document.getElementById('tracePrevBtn') as HTMLButtonElement | null;
  const playBtn = document.getElementById('tracePlayBtn') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('traceNextBtn') as HTMLButtonElement | null;
  const lastBtn = document.getElementById('traceLastBtn') as HTMLButtonElement | null;
  const scrubber = document.getElementById('traceScrubber') as HTMLInputElement | null;
  const returnLiveBtn = document.getElementById('monitorReturnLiveBtn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('monitorResetBtn') as HTMLButtonElement | null;
  const exportBtn = document.getElementById('monitorExportTraceBtn') as HTMLButtonElement | null;
  const filterChips = document.getElementById('traceFilterChips');

  const jumpManual = (idx: number) => {
    stopRuntimeReplay(state);
    applyTraceJump(state, idx, callbacks);
  };

  firstBtn?.addEventListener('click', () => jumpManual(0));
  prevBtn?.addEventListener('click', () => jumpManual(state.runtimeTraceIndex - 1));
  nextBtn?.addEventListener('click', () => jumpManual(state.runtimeTraceIndex + 1));
  lastBtn?.addEventListener('click', () => jumpManual(state.runtimeTrace.length - 1));
  returnLiveBtn?.addEventListener('click', () => {
    jumpManual(state.runtimeTrace.length - 1);
    showToast('Returned to latest live state');
  });

  scrubber?.addEventListener('input', () => {
    jumpManual(Number(scrubber.value) || 0);
  });

  playBtn?.addEventListener('click', () => {
    if (state.runtimeReplayTimer !== null) {
      stopRuntimeReplay(state);
      renderRuntimeMonitor(state, callbacks);
      return;
    }
    if (state.runtimeTrace.length <= 1) {
      showToast('Interact with Live Preview to record transitions first');
      return;
    }
    // If already at the end, restart playback from step #0
    if (state.runtimeTraceIndex >= state.runtimeTrace.length - 1) {
      applyTraceJump(state, 0, callbacks);
    }
    state.runtimeReplayTimer = window.setInterval(() => {
      if (state.runtimeTraceIndex >= state.runtimeTrace.length - 1) {
        stopRuntimeReplay(state);
        renderRuntimeMonitor(state, callbacks);
        return;
      }
      applyTraceJump(state, state.runtimeTraceIndex + 1, callbacks);
    }, 650);
    renderRuntimeMonitor(state, callbacks);
  });

  resetBtn?.addEventListener('click', () => {
    syncRuntimeStateSchema(state, true);
    renderPreviewStructure(state, callbacks);
    showToast('Reset runtime state & cleared timeline trace');
  });

  exportBtn?.addEventListener('click', () => {
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    const payload = {
      module: state.appTitle,
      exportedAt: new Date().toISOString(),
      currentIndex: state.runtimeTraceIndex,
      totalSteps: state.runtimeTrace.length,
      trace: state.runtimeTrace
    };
    downloadFile(`${name}.trace.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    showToast(`Exported ${state.runtimeTrace.length} timeline frame(s)`);
  });

  const importTraceBtn = document.getElementById('monitorImportTraceBtn');
  const importTraceInput = document.getElementById('monitorImportTraceInput') as HTMLInputElement | null;
  importTraceBtn?.addEventListener('click', () => {
    if (!importTraceInput) return;
    importTraceInput.value = '';
    importTraceInput.click();
  });
  importTraceInput?.addEventListener('change', () => {
    const file = importTraceInput.files?.[0];
    if (!file) return;
    void file.text().then((raw) => {
      try {
        const parsed = JSON.parse(raw) as { trace?: RuntimeTraceEntry[] };
        const entries = Array.isArray(parsed.trace) ? parsed.trace : Array.isArray(parsed) ? (parsed as unknown as RuntimeTraceEntry[]) : null;
        if (!entries || !entries.length) throw new Error('Expected non-empty trace array');
        stopRuntimeReplay(state);
        state.runtimeTrace = entries;
        state.runtimeTraceSeq = entries.length;
        applyTraceJump(state, 0, callbacks);
        showToast(`Imported ${entries.length} timeline frame(s) — click ▶ to replay`);
      } catch (err) {
        showToast(`Failed to import trace: ${err instanceof Error ? err.message : String(err)}`);
      }
    });
  });

  document.getElementById('monitorExportTestBtn')?.addEventListener('click', () => {
    const name = sanitizeIdent(state.appTitle, 'GeneratedApp');
    const frames = state.runtimeTrace.map((f) => ({
      step: f.step,
      action: f.action,
      state: f.stateAfter,
      allInvariantsHold: f.allInvariantsHold
    }));
    const testSrc = generateTraceTestSuite(toRuntimeGraph(state), frames, 'node');
    downloadFile(`${name}.trace.test.mjs`, testSrc, 'text/javascript;charset=utf-8');
    showToast(`Exported deterministic regression test (${frames.length} frames)`);
  });

  document.getElementById('monitorActionsMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openAnchoredToolbarMenu(
      e.currentTarget as HTMLElement,
      [
        { kind: 'heading', label: 'Timeline Trace Actions' },
        { id: 'mon_m_live', icon: '⏭', label: 'Return to Latest Live State', onSelect: () => returnLiveBtn?.click() },
        { id: 'mon_m_imp', icon: '⬆', label: 'Import Session Trace (.trace.json)…', onSelect: () => document.getElementById('monitorImportTraceBtn')?.click() },
        { id: 'mon_m_exp', icon: '⬇', label: 'Export Full Trace JSON', onSelect: () => exportBtn?.click() },
        { id: 'mon_m_test', icon: '🧪', label: 'Export Regression Test (.test.mjs)', tone: 'accent', onSelect: () => document.getElementById('monitorExportTestBtn')?.click() },
        { kind: 'separator' },
        { id: 'mon_m_rst', icon: '↺', label: 'Reset Runtime & Clear Trace', tone: 'danger', onSelect: () => resetBtn?.click() }
      ],
      'timeline-actions-menu'
    );
  });

  filterChips?.querySelectorAll<HTMLButtonElement>('[data-trace-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.traceFilter as 'all' | 'changed' | 'violations';
      state.runtimeTraceFilter = mode || 'all';
      renderRuntimeMonitor(state, callbacks);
    });
  });

  panel?.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' && (document.activeElement as HTMLInputElement).type !== 'range') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      jumpManual(state.runtimeTraceIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      jumpManual(state.runtimeTraceIndex + 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jumpManual(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      jumpManual(state.runtimeTrace.length - 1);
    } else if (e.key === ' ' && tag !== 'button') {
      e.preventDefault();
      playBtn?.click();
    }
  });
}

export function renderRuntimeMonitor(state: StudioState, callbacks?: StudioCallbacks): void {
  const trace = state.runtimeTrace;
  const maxIdx = Math.max(0, trace.length - 1);
  const curIdx = Math.max(0, Math.min(maxIdx, state.runtimeTraceIndex));
  const currentEntry: RuntimeTraceEntry | null = trace[curIdx] ?? null;
  const isTimeTraveling = trace.length > 0 && curIdx < maxIdx;
  const isPlaying = state.runtimeReplayTimer !== null;

  const graph = toRuntimeGraph(state);
  const env = evaluateFullEnv(graph, state.runtimeState);
  const states = getNodesByKind(graph.nodes, 'state');
  const collections = getNodesByKind(graph.nodes, 'collection');
  const datasources = getNodesByKind(graph.nodes, 'datasource');
  const dataQueries = getNodesByKind(graph.nodes, 'data_query');
  const computeds = getNodesByKind(graph.nodes, 'computed');
  const predicates = getNodesByKind(graph.nodes, 'predicate');

  const changedFields = new Set((currentEntry?.diff || []).map((d) => d.field));

  // 1. State Snapshot Chips (clickable for omnidirectional navigation to Canvas, Code & UI!)
  const stateGrid = getRequiredEl('runtimeStateGrid');
  const chips: string[] = [];
  const stateIdByName = new Map<string, string>();
  states.forEach((s) => {
    stateIdByName.set(s.name, s.id);
    const v = state.runtimeState[s.name];
    const formatted = s.leanType === 'String' ? JSON.stringify(String(v ?? '')) : String(v);
    const ch = changedFields.has(s.name) ? ' changed' : '';
    chips.push(
      `<button type="button" class="state-chip interactive dnd-draggable-chip${ch}" data-mon-nav-node="${s.id}" data-dnd-state-node="${s.id}" data-dnd-state-mod="${escapeHtml(state.activeModuleId)}" data-dnd-state-name="${escapeHtml(s.name)}" data-dnd-state-val="${escapeHtml(String(v ?? ''))}" data-dnd-state-kind="state" data-dnd-lean-type="${escapeHtml(s.leanType)}" title="Click to trace '${escapeHtml(s.name)}' · Drag to bind in Live Preview, Inspector, Graph, or Scratchpad"><span class="k">${escapeHtml(s.name)}</span><span style="color:var(--text-muted)">:=</span><span class="v">${escapeHtml(formatted)}</span><span class="chip-jump-ico" data-mon-edit-state="${escapeHtml(s.name)}" title="Edit '${escapeHtml(s.name)}' inline">✎</span><span class="chip-jump-ico" data-mon-nav-lean="${s.id}" title="Jump to Lean 4 definition">λ</span></button>`
    );
  });
  collections.forEach((c) => {
    stateIdByName.set(c.name, c.id);
    const rows = Array.isArray(state.runtimeState[c.name]) ? (state.runtimeState[c.name] as RuntimeRecord[]) : [];
    const ch = changedFields.has(c.name) ? ' changed' : '';
    chips.push(
      `<button type="button" class="state-chip collection interactive dnd-draggable-chip${ch}" data-mon-nav-node="${c.id}" data-dnd-state-node="${c.id}" data-dnd-state-mod="${escapeHtml(state.activeModuleId)}" data-dnd-state-name="${escapeHtml(c.name)}" data-dnd-state-val="${rows.length}" data-dnd-state-kind="collection" title="Click to trace '${escapeHtml(c.name)}' · Drag onto List/Table in Live Preview, Graph, or Scratchpad"><span class="k">${escapeHtml(c.name)}</span><span style="color:var(--text-muted)">:=</span><span class="v">[${rows.length} rows]</span><span class="chip-jump-ico" data-mon-nav-lean="${c.id}" title="Jump to Lean 4 definition">λ</span></button>`
    );
  });
  datasources.forEach((d) => {
    stateIdByName.set(d.name, d.id);
    const rows = Array.isArray(state.runtimeState[d.name]) ? (state.runtimeState[d.name] as RuntimeRecord[]) : [];
    const ch = changedFields.has(d.name) ? ' changed' : '';
    chips.push(
      `<button type="button" class="state-chip collection interactive dnd-draggable-chip${ch}" data-mon-nav-node="${d.id}" data-dnd-state-node="${d.id}" data-dnd-state-mod="${escapeHtml(state.activeModuleId)}" data-dnd-state-name="${escapeHtml(d.name)}" data-dnd-state-val="${rows.length}" data-dnd-state-kind="datasource" title="DataSource (${escapeHtml(d.provider)}) · Drag onto Live Preview, Graph, or Scratchpad"><span class="k">${escapeHtml(d.name)}</span><span style="color:var(--text-muted)">:=</span><span class="v">[${rows.length} rows]</span><span class="chip-jump-ico" data-mon-nav-lean="${d.id}" title="Jump to Lean 4 definition">λ</span></button>`
    );
  });
  dataQueries.forEach((q) => {
    const rows = Array.isArray(env[q.name]) ? (env[q.name] as RuntimeRecord[]) : [];
    chips.push(
      `<button type="button" class="state-chip computed interactive dnd-draggable-chip" data-mon-nav-node="${q.id}" data-dnd-state-node="${q.id}" data-dnd-state-mod="${escapeHtml(state.activeModuleId)}" data-dnd-state-name="${escapeHtml(q.name)}" data-dnd-state-val="${rows.length}" data-dnd-state-kind="data_query" title="DataQuery · Drag onto Live Preview, Graph, or Scratchpad"><span class="k">${escapeHtml(q.name)}</span><span style="color:var(--text-muted)">⇒</span><span class="v">[${rows.length} rows]</span><span class="chip-jump-ico" data-mon-nav-lean="${q.id}" title="Jump to Lean 4 definition">λ</span></button>`
    );
  });
  computeds.forEach((c) => {
    const v = env[c.name];
    const formatted = c.leanType === 'String' ? JSON.stringify(String(v ?? '')) : String(v);
    chips.push(
      `<button type="button" class="state-chip computed interactive dnd-draggable-chip" data-mon-nav-node="${c.id}" data-dnd-state-node="${c.id}" data-dnd-state-mod="${escapeHtml(state.activeModuleId)}" data-dnd-state-name="${escapeHtml(c.name)}" data-dnd-state-val="${escapeHtml(String(v ?? ''))}" data-dnd-state-kind="computed" data-dnd-lean-type="${escapeHtml(c.leanType)}" title="Click to trace computed '${escapeHtml(c.name)}' · Drag to bind in Live Preview, Inspector, Graph, or Scratchpad"><span class="k">${escapeHtml(c.name)}</span><span style="color:var(--text-muted)">⇒</span><span class="v">${escapeHtml(formatted)}</span><span class="chip-jump-ico" data-mon-nav-lean="${c.id}" title="Jump to Lean 4 definition">λ</span></button>`
    );
  });
  predicates.forEach((p) => {
    const v = Boolean(env[p.name]);
    chips.push(
      `<button type="button" class="state-chip predicate interactive dnd-draggable-chip" data-mon-nav-node="${p.id}" data-dnd-state-node="${p.id}" data-dnd-state-mod="${escapeHtml(state.activeModuleId)}" data-dnd-state-name="${escapeHtml(p.name)}" data-dnd-state-val="${v}" data-dnd-state-kind="predicate" data-dnd-lean-type="Bool" title="Click to trace predicate '${escapeHtml(p.name)}' · Drag to bind in Live Preview, Inspector, Graph, or Scratchpad"><span class="k">${escapeHtml(p.name)}</span><span style="color:var(--text-muted)">?</span><span class="v">${v}</span><span class="chip-jump-ico" data-mon-nav-lean="${p.id}" title="Jump to Lean 4 definition">λ</span></button>`
    );
  });
  stateGrid.innerHTML =
    chips.join('') || `<span style="color:var(--text-muted);font-size:11px">No ViewModel fields yet</span>`;

  // 2. Transition Diff Strip (clickable -> jumps to modified State node & traces consumers!)
  const diffList = document.getElementById('runtimeDiffList');
  const diffMeta = document.getElementById('runtimeDiffMeta');
  if (diffList && diffMeta) {
    if (!currentEntry || currentEntry.step === 0) {
      diffMeta.textContent = 'initial snapshot';
      diffList.innerHTML = `<span class="diff-empty">Step #0 — baseline initState captured</span>`;
    } else if (!currentEntry.diff.length) {
      diffMeta.textContent = 'idempotent step';
      diffList.innerHTML = `<span class="diff-empty">Action executed with no state field delta</span>`;
    } else {
      diffMeta.textContent = `${currentEntry.diff.length} field${currentEntry.diff.length === 1 ? '' : 's'} modified`;
      diffList.innerHTML = currentEntry.diff
        .map((d) => {
          const nid = stateIdByName.get(d.field) || '';
          return `<button type="button" class="diff-pill interactive"${nid ? ` data-mon-nav-node="${nid}"` : ''} title="Click to trace '${escapeHtml(d.field)}' in Graph, UI &amp; Code">
            <span class="diff-field">${escapeHtml(d.field)}</span>
            <span class="diff-before">${escapeHtml(formatTraceVal(d.before, d.kind))}</span>
            <span class="diff-arrow">→</span>
            <span class="diff-after">${escapeHtml(formatTraceVal(d.after, d.kind))}</span>
          </button>`;
        })
        .join('');
    }
  }

  // 3. Invariants & Proof Rules (clickable -> jumps to invariant node / proof / Lean 4!)
  const invGrid = getRequiredEl('runtimeInvGrid');
  const invStatuses = currentEntry?.invariants ?? [];
  const allHold = invStatuses.every((i) => i.holds);
  invGrid.innerHTML =
    invStatuses
      .map(
        (inv) =>
          `<button type="button" class="inv-chip interactive dnd-draggable-chip ${inv.holds ? 'holds' : 'violated'}" data-mon-nav-node="${inv.id}" data-dnd-inv-node="${inv.id}" data-dnd-inv-name="${escapeHtml(inv.name)}" data-dnd-inv-expr="${escapeHtml(inv.expr)}" data-dnd-inv-mod="${escapeHtml(state.activeModuleId)}" title="${escapeHtml(inv.expr)} · Click to inspect · Drag onto Scratchpad to attach live assertion"><span>${inv.holds ? '✓' : '✗'}</span><span>${inv.kind === 'proof_rule' ? 'Rule ' : ''}${escapeHtml(inv.name)}: ${inv.holds ? 'Holds' : 'Violated'}</span><span class="chip-jump-ico" data-mon-nav-lean="${inv.id}" title="Jump to Lean 4 theorem">λ</span></button>`
      )
      .join('') || `<span style="color:var(--text-muted);font-size:11px">No invariants or proof rules defined</span>`;

  // Wire omnidirectional chip navigation & inline state editing in State, Diff & Invariants strips
  const bindChipNav = (root: HTMLElement | null) => {
    if (!root || !callbacks) return;
    root.querySelectorAll<HTMLElement>('[data-mon-edit-state]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const fieldName = el.dataset.monEditState!;
        const stNode = states.find((s) => s.name === fieldName);
        if (!stNode) return;
        const curVal = state.runtimeState[fieldName];
        const nextRaw = window.prompt(`Edit live state '${fieldName}' (${stNode.leanType}):`, String(curVal ?? ''));
        if (nextRaw === null) return;
        const before = cloneGraph(state.runtimeState);
        const coerced = coerceInitValue(nextRaw, stNode.leanType);
        state.runtimeState[fieldName] = coerced;
        recordRuntimeStep(state, `edit ${fieldName}=${JSON.stringify(coerced)}`, before, { sourceNodeId: stNode.id });
        updatePreviewBindings(state, callbacks);
        callbacks.renderDebugger();
        showToast(`Edited ${fieldName} := ${JSON.stringify(coerced)}`);
      });
    });
    root.querySelectorAll<HTMLElement>('[data-mon-nav-lean]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.jumpToCode('lean', el.dataset.monNavLean!);
      });
    });
    root.querySelectorAll<HTMLElement>('[data-mon-nav-node]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-mon-nav-lean]')) return;
        callbacks.focusNodeEverywhere(el.dataset.monNavNode!, { pan: true, flashPreview: true });
      });
    });
  };
  bindChipNav(stateGrid);
  bindChipNav(diffList);
  bindChipNav(invGrid);

  // 4. Header Status & Controls
  const pulseDot = getRequiredEl('runtimePulseDot');
  const pulseColor = !allHold ? '#f43f5e' : isTimeTraveling ? '#f59e0b' : '#10b981';
  pulseDot.style.background = pulseColor;
  pulseDot.style.boxShadow = `0 0 8px ${pulseColor}`;

  const curStep = currentEntry?.step ?? state.runtimeStep;
  const maxStep = trace[maxIdx]?.step ?? state.runtimeStep;
  getRequiredEl('runtimeStepCounter').textContent = `step #${curStep} / ${maxStep}`;
  getRequiredEl('lastActionText').textContent = state.lastAction;

  const ttBadge = document.getElementById('timeTravelBadge');
  const returnLiveBtn = document.getElementById('monitorReturnLiveBtn');
  if (ttBadge) ttBadge.hidden = !isTimeTraveling;
  if (returnLiveBtn) returnLiveBtn.hidden = !isTimeTraveling;

  // 5. Timeline Transport Buttons & Scrubber
  const firstBtn = document.getElementById('traceFirstBtn') as HTMLButtonElement | null;
  const prevBtn = document.getElementById('tracePrevBtn') as HTMLButtonElement | null;
  const playBtn = document.getElementById('tracePlayBtn') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('traceNextBtn') as HTMLButtonElement | null;
  const lastBtn = document.getElementById('traceLastBtn') as HTMLButtonElement | null;
  const scrubber = document.getElementById('traceScrubber') as HTMLInputElement | null;

  if (firstBtn) firstBtn.disabled = curIdx <= 0;
  if (prevBtn) prevBtn.disabled = curIdx <= 0;
  if (nextBtn) nextBtn.disabled = curIdx >= maxIdx;
  if (lastBtn) lastBtn.disabled = curIdx >= maxIdx;
  if (playBtn) {
    playBtn.innerHTML = renderIcon(isPlaying ? 'pause' : 'play', { size: 13 });
    playBtn.title = isPlaying ? 'Pause timeline playback' : 'Replay recorded timeline';
    playBtn.disabled = trace.length <= 1;
  }
  if (scrubber) {
    scrubber.min = '0';
    scrubber.max = String(maxIdx);
    scrubber.value = String(curIdx);
    scrubber.disabled = maxIdx === 0;
  }

  // 6. Visual Step Pips Strip (compact clickable markers)
  const pipsEl = document.getElementById('tracePips');
  if (pipsEl) {
    // Show up to last 60 pips cleanly
    const startIdx = Math.max(0, trace.length - 60);
    pipsEl.innerHTML = trace
      .slice(startIdx)
      .map((entry, offset) => {
        const idx = startIdx + offset;
        const cls = [
          'timeline-pip',
          idx === curIdx ? 'active' : '',
          !entry.allInvariantsHold ? 'violated' : entry.forked ? 'forked' : 'ok',
          idx > curIdx ? 'future' : ''
        ]
          .filter(Boolean)
          .join(' ');
        return `<button type="button" class="${cls}" data-trace-idx="${idx}" title="#${entry.step}: ${escapeHtml(entry.action)} (${escapeHtml(formatDiffSummary(entry.diff))})" aria-label="Jump to step ${entry.step}"></button>`;
      })
      .join('');

    pipsEl.querySelectorAll<HTMLButtonElement>('[data-trace-idx]').forEach((pip) => {
      pip.addEventListener('click', () => {
        stopRuntimeReplay(state);
        applyTraceJump(state, Number(pip.dataset.traceIdx), callbacks);
      });
    });
  }

  // 7. Filter Chips & Scrollable State History Trace List
  const filterWrap = document.getElementById('traceFilterChips');
  filterWrap?.querySelectorAll<HTMLButtonElement>('[data-trace-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.traceFilter === state.runtimeTraceFilter);
  });

  const countLbl = document.getElementById('traceCountLabel');
  if (countLbl) countLbl.textContent = String(trace.length);

  const listEl = document.getElementById('traceHistoryList');
  if (listEl) {
    const indexed = trace.map((entry, idx) => ({ entry, idx }));
    const filtered = indexed.filter(({ entry }) => {
      if (state.runtimeTraceFilter === 'changed') return entry.step === 0 || entry.diff.length > 0;
      if (state.runtimeTraceFilter === 'violations') return !entry.allInvariantsHold;
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="trace-empty">No trace frames match "${escapeHtml(state.runtimeTraceFilter)}"</div>`;
      return;
    }

    // Most recent at bottom (chronological) — highlight current cursor and dim future frames when time-traveling
    listEl.innerHTML = filtered
      .map(({ entry, idx }) => {
        const isCurrent = idx === curIdx;
        const isFuture = idx > curIdx;
        const totalInv = entry.invariants.length;
        const passedInv = entry.invariants.filter((i) => i.holds).length;
        const invTag =
          totalInv === 0
            ? ''
            : entry.allInvariantsHold
              ? `<span class="trace-inv-badge ok">✓ ${passedInv}/${totalInv}</span>`
              : `<span class="trace-inv-badge err">✗ ${totalInv - passedInv} fail</span>`;
        const forkTag = entry.forked ? `<span class="trace-fork-badge" title="Branched from historical step">⑂ fork</span>` : '';
        const diffTxt = entry.step === 0 ? 'initial state' : formatDiffSummary(entry.diff);
        const pathCount = entry.executionSteps?.length ?? 0;
        const srcBtn = entry.sourceNodeId
          ? `<span class="trace-row-jump" data-trace-jump-node="${entry.sourceNodeId}" title="Focus triggering node on Canvas">◈</span><span class="trace-row-jump" data-trace-jump-lean="${entry.sourceNodeId}" title="Jump to Lean 4 code">λ</span>`
          : '';
        return `<button type="button" class="trace-row${isCurrent ? ' active' : ''}${isFuture ? ' future' : ''}${!entry.allInvariantsHold ? ' violated' : ''}" role="option" aria-selected="${isCurrent}" data-trace-row-idx="${idx}">
          <span class="trace-step-num">#${entry.step}</span>
          <span class="trace-row-main">
            <span class="trace-row-action">${escapeHtml(entry.action)}${forkTag}</span>
            <span class="trace-row-diff">${escapeHtml(diffTxt)}${pathCount ? ` · ${pathCount} nodes` : ''}</span>
          </span>
          ${srcBtn}
          <span class="trace-row-jump" data-trace-step-dbg="${idx}" title="Step execution path in Debugger">⤵</span>
          ${invTag}
        </button>`;
      })
      .join('');

    listEl.querySelectorAll<HTMLElement>('[data-trace-jump-node]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks?.focusNodeEverywhere(btn.dataset.traceJumpNode!, { pan: true, flashPreview: true });
      });
    });
    listEl.querySelectorAll<HTMLElement>('[data-trace-jump-lean]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks?.jumpToCode('lean', btn.dataset.traceJumpLean!);
      });
    });
    listEl.querySelectorAll<HTMLElement>('[data-trace-step-dbg]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        stopRuntimeReplay(state);
        applyTraceJump(state, Number(btn.dataset.traceStepDbg), callbacks);
        callbacks?.setDebugPathStep(0, { pause: true });
      });
    });
    listEl.querySelectorAll<HTMLButtonElement>('[data-trace-row-idx]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.trace-row-jump')) return;
        stopRuntimeReplay(state);
        applyTraceJump(state, Number(row.dataset.traceRowIdx), callbacks);
      });
      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(row.dataset.traceRowIdx);
        const entry = trace[idx];
        if (!entry) return;
        const entries: StudioContextMenuEntry[] = [
          { kind: 'heading', label: `Step #${entry.step} · ${entry.action}` },
          {
            id: 'tr_jump',
            icon: '⏱',
            label: `Jump to Step #${entry.step}`,
            tone: 'accent',
            onSelect: () => {
              stopRuntimeReplay(state);
              applyTraceJump(state, idx, callbacks);
            }
          },
          {
            id: 'tr_dbg',
            icon: '⤵',
            label: 'Step Execution Path in Debugger',
            shortcut: 'F10',
            onSelect: () => {
              stopRuntimeReplay(state);
              applyTraceJump(state, idx, callbacks);
              callbacks?.setDebugPathStep(0, { pause: true });
            }
          }
        ];
        if (entry.sourceNodeId) {
          const srcId = entry.sourceNodeId;
          entries.push({
            id: 'tr_node',
            icon: '◆',
            label: 'Focus Triggering Node in Graph',
            onSelect: () => callbacks?.focusNodeEverywhere(srcId, { pan: true, flashPreview: true })
          });
        }
        entries.push(
          { kind: 'separator' },
          {
            id: 'tr_copy',
            icon: '📋',
            label: 'Copy Step State JSON',
            onSelect: () => {
              void navigator.clipboard?.writeText(JSON.stringify(entry.stateAfter, null, 2));
              showToast(`Copied Step #${entry.step} state JSON`);
            }
          },
          {
            id: 'tr_play',
            icon: isPlaying ? '⏸' : '▶',
            label: isPlaying ? 'Pause Replay' : 'Play Timeline Replay',
            shortcut: 'Space',
            onSelect: () => document.getElementById('tracePlayBtn')?.click()
          },
          {
            id: 'tr_export',
            icon: '⬇',
            label: 'Export Full Trace JSON',
            onSelect: () => document.getElementById('monitorExportTraceBtn')?.click()
          },
          {
            id: 'tr_reset',
            icon: '↺',
            label: 'Reset Timeline to initState',
            tone: 'danger',
            onSelect: () => document.getElementById('monitorResetBtn')?.click()
          },
          { kind: 'separator' },
          {
            id: 'tr_help',
            icon: '⌨',
            label: 'Keyboard Shortcuts & Help',
            shortcut: '?',
            onSelect: () => openKeyboardShortcutsModal('timeline')
          }
        );
        showStudioContextMenu(e.clientX, e.clientY, entries, { scope: 'timeline' });
      });
    });

    // Keep the active trace row smoothly visible
    const activeRow = listEl.querySelector<HTMLElement>('.trace-row.active');
    activeRow?.scrollIntoView({ block: 'nearest' });
  }
}
