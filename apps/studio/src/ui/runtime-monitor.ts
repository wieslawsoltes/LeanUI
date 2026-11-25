import {
  escapeHtml,
  evaluateFullEnv,
  getNodesByKind,
  sanitizeIdent,
  type RuntimeRecord
} from '@leanui/core';
import {
  jumpToRuntimeTrace,
  stopRuntimeReplay,
  syncRuntimeStateSchema,
  type RuntimeStateDiffItem,
  type RuntimeTraceEntry,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { downloadFile, getRequiredEl, showToast } from './dom.js';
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
  updatePreviewBindings(state, callbacks);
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

  const env = evaluateFullEnv(state, state.runtimeState);
  const states = getNodesByKind(state.nodes, 'state');
  const collections = getNodesByKind(state.nodes, 'collection');
  const computeds = getNodesByKind(state.nodes, 'computed');
  const predicates = getNodesByKind(state.nodes, 'predicate');

  const changedFields = new Set((currentEntry?.diff || []).map((d) => d.field));

  // 1. State Snapshot Chips
  const stateGrid = getRequiredEl('runtimeStateGrid');
  const chips: string[] = [];
  states.forEach((s) => {
    const v = state.runtimeState[s.name];
    const formatted = s.leanType === 'String' ? JSON.stringify(String(v ?? '')) : String(v);
    const ch = changedFields.has(s.name) ? ' changed' : '';
    chips.push(
      `<div class="state-chip${ch}"><span class="k">${escapeHtml(s.name)}</span><span style="color:var(--text-muted)">:=</span><span class="v">${escapeHtml(formatted)}</span></div>`
    );
  });
  collections.forEach((c) => {
    const rows = Array.isArray(state.runtimeState[c.name]) ? (state.runtimeState[c.name] as RuntimeRecord[]) : [];
    const ch = changedFields.has(c.name) ? ' changed' : '';
    chips.push(
      `<div class="state-chip collection${ch}"><span class="k">${escapeHtml(c.name)}</span><span style="color:var(--text-muted)">:=</span><span class="v">[${rows.length} rows]</span></div>`
    );
  });
  computeds.forEach((c) => {
    const v = env[c.name];
    const formatted = c.leanType === 'String' ? JSON.stringify(String(v ?? '')) : String(v);
    chips.push(
      `<div class="state-chip computed"><span class="k">${escapeHtml(c.name)}</span><span style="color:var(--text-muted)">⇒</span><span class="v">${escapeHtml(formatted)}</span></div>`
    );
  });
  predicates.forEach((p) => {
    const v = Boolean(env[p.name]);
    chips.push(
      `<div class="state-chip predicate"><span class="k">${escapeHtml(p.name)}</span><span style="color:var(--text-muted)">?</span><span class="v">${v}</span></div>`
    );
  });
  stateGrid.innerHTML =
    chips.join('') || `<span style="color:var(--text-muted);font-size:11px">No ViewModel fields yet</span>`;

  // 2. Transition Diff Strip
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
        .map(
          (d) => `<div class="diff-pill">
            <span class="diff-field">${escapeHtml(d.field)}</span>
            <span class="diff-before">${escapeHtml(formatTraceVal(d.before, d.kind))}</span>
            <span class="diff-arrow">→</span>
            <span class="diff-after">${escapeHtml(formatTraceVal(d.after, d.kind))}</span>
          </div>`
        )
        .join('');
    }
  }

  // 3. Invariants & Proof Rules
  const invGrid = getRequiredEl('runtimeInvGrid');
  const invStatuses = currentEntry?.invariants ?? [];
  const allHold = invStatuses.every((i) => i.holds);
  invGrid.innerHTML =
    invStatuses
      .map(
        (inv) =>
          `<div class="inv-chip ${inv.holds ? 'holds' : 'violated'}" title="${escapeHtml(inv.expr)}"><span>${inv.holds ? '✓' : '✗'}</span><span>${inv.kind === 'proof_rule' ? 'Rule ' : ''}${escapeHtml(inv.name)}: ${inv.holds ? 'Holds' : 'Violated'}</span></div>`
      )
      .join('') || `<span style="color:var(--text-muted);font-size:11px">No invariants or proof rules defined</span>`;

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
    playBtn.textContent = isPlaying ? '⏸' : '▶';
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
        return `<button type="button" class="trace-row${isCurrent ? ' active' : ''}${isFuture ? ' future' : ''}${!entry.allInvariantsHold ? ' violated' : ''}" role="option" aria-selected="${isCurrent}" data-trace-row-idx="${idx}">
          <span class="trace-step-num">#${entry.step}</span>
          <span class="trace-row-main">
            <span class="trace-row-action">${escapeHtml(entry.action)}${forkTag}</span>
            <span class="trace-row-diff">${escapeHtml(diffTxt)}</span>
          </span>
          ${invTag}
        </button>`;
      })
      .join('');

    listEl.querySelectorAll<HTMLButtonElement>('[data-trace-row-idx]').forEach((row) => {
      row.addEventListener('click', () => {
        stopRuntimeReplay(state);
        applyTraceJump(state, Number(row.dataset.traceRowIdx), callbacks);
      });
    });

    // Keep the active trace row smoothly visible
    const activeRow = listEl.querySelector<HTMLElement>('.trace-row.active');
    activeRow?.scrollIntoView({ block: 'nearest' });
  }
}
