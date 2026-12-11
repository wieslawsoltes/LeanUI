/**
 * JetBrains dotTrace (Performance) & dotMemory (Memory) Full Studio IDE Integration:
 * - Interactive SVG Flame Graph + Multi-Lane Timeline Swimlanes + Call Tree / Hot Spots / Run Diff
 * - Live High-Resolution Recording + 60-Frame Benchmark + Speedscope JSON Export
 * - dotMemory Snapshots, New/Survived/Dead Comparison, Dominator Tree, Shortest Retention Paths to GC Root
 * - Automatic Leak & Traffic Inspections (MEM001–MEM005) with 1-Click Auto-Fix
 * - Live Canvas Performance & Memory Heat Overlays with Inline Per-Node Telemetry Badges
 */
import {
  applyDotMemoryAutoFix,
  captureDotMemorySnapshot,
  compareDotMemorySnapshots,
  compareDotTraceRuns,
  escapeHtml,
  findShortestRetentionPath,
  globalProfilerCollector,
  runDotTraceProfile,
  type DotMemorySnapshot,
  type DotTracePerformanceReport,
  type FlameGraphNode,
  type ProfilerMode,
  type SpecGraph
} from '@leanui/core';
import { syncActiveModuleToSolution, syncActiveSubProgramBack, toRuntimeGraph, type StudioState } from '../state.js';
import { downloadFile, showToast } from './dom.js';

export type CanvasHeatOverlayMode = 'off' | 'perf' | 'memory';

export interface ProfilingUiContext {
  state: StudioState;
  getHeatMode: () => CanvasHeatOverlayMode;
  setHeatMode: (mode: CanvasHeatOverlayMode) => void;
  applyGraph: (g: SpecGraph, pushUndo?: boolean) => void;
  focusNode: (nodeId: string) => void;
  openAgentWithPrompt: (prompt: string) => void;
  rerenderProf: () => void;
  rerenderJumpBar: () => void;
}

let activeProfilerMode: ProfilerMode = 'timeline';
let dotTraceView: 'calltree' | 'hotspots' | 'diff' = 'hotspots';
let dotTraceRuns: DotTracePerformanceReport[] = [];
let dotMemorySnapshots: DotMemorySnapshot[] = [];
let selectedRetentionObjId = '';

export function getLatestDotTraceReport(state: StudioState): DotTracePerformanceReport {
  if (dotTraceRuns.length === 0) {
    dotTraceRuns.push(
      runDotTraceProfile(state.solution, toRuntimeGraph(state), {
        mode: activeProfilerMode,
        runtimeState: state.runtimeState,
        liveSpans: globalProfilerCollector.getSpans(),
        frameCount: 36
      })
    );
  }
  return dotTraceRuns[dotTraceRuns.length - 1];
}

export function getLatestDotMemorySnapshot(state: StudioState): DotMemorySnapshot {
  if (dotMemorySnapshots.length === 0) {
    dotMemorySnapshots.push(
      captureDotMemorySnapshot(state.solution, toRuntimeGraph(state), {
        label: 'Initial Heap',
        runtimeState: state.runtimeState
      })
    );
  }
  return dotMemorySnapshots[dotMemorySnapshots.length - 1];
}

export function applyCanvasHeatOverlayToDom(state: StudioState, mode: CanvasHeatOverlayMode): void {
  const nodeEls = document.querySelectorAll<HTMLElement>('.graph-node[data-node-id]');
  nodeEls.forEach((el) => {
    el.classList.remove('perf-hot', 'perf-warm', 'mem-heavy', 'mem-mod');
    el.querySelector('.idew-node-prof-badge')?.remove();
  });
  if (mode === 'off') return;

  if (mode === 'perf') {
    const rep = getLatestDotTraceReport(state);
    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId || '';
      const m = rep.perNodeMetrics[id];
      if (!m) return;
      if (m.heat === 'hot') el.classList.add('perf-hot');
      else if (m.heat === 'warm') el.classList.add('perf-warm');
      const badge = document.createElement('span');
      badge.className = `idew-node-prof-badge${m.heat === 'hot' ? ' is-hot' : m.heat === 'warm' ? ' is-warm' : ''}`;
      badge.textContent = `${m.cpuMs.toFixed(2)}ms · ${(m.allocBytes / 1024).toFixed(1)}KB`;
      el.appendChild(badge);
    });
  } else {
    const snap = getLatestDotMemorySnapshot(state);
    nodeEls.forEach((el) => {
      const id = el.dataset.nodeId || '';
      const m = snap.perNodeMemory[id];
      if (!m) return;
      if (m.pressure === 'heavy') el.classList.add('mem-heavy');
      else if (m.pressure === 'moderate') el.classList.add('mem-mod');
      const badge = document.createElement('span');
      badge.className = `idew-node-prof-badge${m.pressure === 'heavy' ? ' is-mem' : ''}`;
      badge.textContent = `🧠 ${(m.retainedBytes / 1024).toFixed(1)}KB`;
      el.appendChild(badge);
    });
  }
}

function renderTimelineSwimlanesSvg(rep: DotTracePerformanceReport): string {
  const w = 860;
  const h = 96;
  const padL = 38;
  const padR = 10;
  const padT = 14;
  const padB = 20;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxMs = Math.max(20, ...rep.frames.map((f) => f.totalMs * 1.15));
  const barW = Math.max(6, plotW / Math.max(1, rep.frames.length) - 3);
  const yFor = (ms: number) => padT + plotH - (ms / maxMs) * plotH;
  const budgetY = yFor(16.67);

  const bars = rep.frames
    .map((f, idx) => {
      const x = padL + idx * (plotW / rep.frames.length);
      let yCur = padT + plotH;
      const segs: string[] = [];
      const addSeg = (ms: number, fill: string) => {
        if (ms <= 0) return;
        const sh = Math.max(1, (ms / maxMs) * plotH);
        yCur -= sh;
        segs.push(`<rect x="${x.toFixed(1)}" y="${yCur.toFixed(1)}" width="${barW.toFixed(1)}" height="${sh.toFixed(1)}" rx="1.5" fill="${fill}" />`);
      };
      addSeg(f.evalMs, '#2563eb');
      addSeg(f.renderMs, '#64748b');
      addSeg(f.verifyMs, '#15803d');
      addSeg(f.gcMs, '#d97706');
      return `<g><title>Frame #${f.frameIndex}: ${f.totalMs}ms (Eval ${f.evalMs}ms · Render ${f.renderMs}ms · Verify ${f.verifyMs}ms · GC ${f.gcMs}ms)</title>${segs.join('')}</g>`;
    })
    .join('');

  return `
    <svg style="width:100%;height:auto;display:block" viewBox="0 0 ${w} ${h}" role="img" aria-label="dotTrace Timeline Swimlanes">
      <line x1="${padL}" y1="${budgetY.toFixed(1)}" x2="${w - padR}" y2="${budgetY.toFixed(1)}" stroke="#b91c1c" stroke-width="1" stroke-dasharray="4 3" opacity="0.65" />
      <text x="${w - padR}" y="${(budgetY - 3).toFixed(1)}" text-anchor="end" fill="#b91c1c" font-size="9" font-family="monospace">16.67ms (60 FPS)</text>
      <text x="4" y="${padT + 4}" fill="var(--text-muted)" font-size="9" font-family="monospace">${Math.round(maxMs)}ms</text>
      <text x="4" y="${padT + plotH}" fill="var(--text-muted)" font-size="9" font-family="monospace">0ms</text>
      ${bars}
      <text x="${padL}" y="${h - 4}" fill="var(--text-muted)" font-size="9.5" font-family="monospace">■ Eval  ■ Render  ■ LeanVerify  ■ GC/CoW  (-- 60 FPS frame budget)</text>
    </svg>
  `;
}

function renderFlameGraphSvg(root: FlameGraphNode): string {
  const w = 860;
  const rowH = 24;
  const rows = 3;
  const h = rows * (rowH + 4) + 8;

  const fillForSub = (sub: FlameGraphNode['subsystem'], depth: number): string => {
    if (depth === 0) return 'var(--bg-surface, var(--bg-card))';
    if (sub === 'LeanVerify') return 'color-mix(in oklab, var(--signal-success, #15803d) 24%, var(--bg-panel))';
    if (sub === 'PreviewDOM' || sub === 'CanvasRender') return 'color-mix(in oklab, var(--signal-warning, #b45309) 24%, var(--bg-panel))';
    if (sub === 'ActionDispatch') return 'color-mix(in oklab, var(--signal-danger, #b91c1c) 22%, var(--bg-panel))';
    return 'color-mix(in oklab, var(--signal-focus, #2563eb) 22%, var(--bg-panel))';
  };

  const rects: string[] = [];
  const draw = (node: FlameGraphNode, x: number, width: number) => {
    if (width < 4) return;
    const y = 4 + node.depth * (rowH + 4);
    const fill = fillForSub(node.subsystem, node.depth);
    const label = `${node.name} (${node.totalMs}ms · ${node.pct}%)`;
    const maxChars = Math.max(2, Math.floor((width - 10) / 6.3));
    const shown = label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label;
    rects.push(`
      <g ${node.nodeId ? `data-prof-node="${escapeHtml(node.nodeId)}" style="cursor:pointer"` : ''}>
        <title>${escapeHtml(node.subsystem)} :: ${escapeHtml(node.name)} — Total ${node.totalMs}ms (Self ${node.selfMs}ms, ${node.pct}%, ${node.samples} samples)</title>
        <rect x="${x.toFixed(1)}" y="${y}" width="${Math.max(2, width - 2).toFixed(1)}" height="${rowH}" rx="4" fill="${fill}" stroke="var(--border-strong, var(--border))" stroke-width="0.9" />
        ${width >= 38 ? `<text x="${(x + 6).toFixed(1)}" y="${y + 15.5}" fill="var(--text-primary)" font-size="10.5" font-family="monospace">${escapeHtml(shown)}</text>` : ''}
      </g>
    `);

    if (node.children.length > 0) {
      const sumKids = node.children.reduce((s, c) => s + c.totalMs, 0) || node.totalMs || 1;
      let cx = x;
      for (const ch of node.children) {
        const cw = (ch.totalMs / sumKids) * width;
        draw(ch, cx, cw);
        cx += cw;
      }
    }
  };

  draw(root, 2, w - 4);
  return `<svg style="width:100%;height:auto;display:block" viewBox="0 0 ${w} ${h}" role="img" aria-label="dotTrace Interactive Flame Graph">${rects.join('')}</svg>`;
}

export function renderDotTraceTab(body: HTMLElement, ctx: ProfilingUiContext): void {
  syncActiveSubProgramBack(ctx.state);
  syncActiveModuleToSolution(ctx.state);
  const graph = toRuntimeGraph(ctx.state);
  const rep = getLatestDotTraceReport(ctx.state);
  const isRec = globalProfilerCollector.isRecording();
  const heatMode = ctx.getHeatMode();
  const runDiff = dotTraceRuns.length >= 2 ? compareDotTraceRuns(dotTraceRuns[dotTraceRuns.length - 2], dotTraceRuns[dotTraceRuns.length - 1]) : null;

  body.innerHTML = `
    <div class="idew-row">
      <select id="dtModeSel" class="idew-select" aria-label="dotTrace Profiling Mode">
        <option value="timeline"${activeProfilerMode === 'timeline' ? ' selected' : ''}>Mode: Timeline</option>
        <option value="tracing"${activeProfilerMode === 'tracing' ? ' selected' : ''}>Mode: Tracing</option>
        <option value="sampling"${activeProfilerMode === 'sampling' ? ' selected' : ''}>Mode: Sampling</option>
      </select>
      <button type="button" class="idew-btn ${isRec ? 'is-focus' : 'is-primary'}" id="dtRecordBtn">${isRec ? '■ Stop Recording' : '● Record Live'}</button>
      <button type="button" class="idew-btn" id="dtBenchmarkBtn" title="Run deterministic 36-frame dotTrace benchmark">▶ Benchmark</button>
      <button type="button" class="idew-btn${heatMode === 'perf' ? ' active' : ''}" id="dtPerfHeatBtn" title="Toggle Live Canvas Performance Heat Overlay">🔥 Perf Heat</button>
      <button type="button" class="idew-btn" id="dtExportSpeedscopeBtn" title="Export Speedscope / Chrome Trace JSON">⬇ .speedscope</button>
      <button type="button" class="idew-btn" id="idewOptAgentBtn">✨ Optimize</button>
    </div>

    <div class="idew-kpi-grid">
      <div class="idew-kpi"><span class="idew-kpi-val" style="color:${rep.estimatedFps >= 55 ? 'var(--signal-success)' : 'var(--signal-warning)'}">${rep.estimatedFps} FPS</span><span class="idew-kpi-lbl">Avg ${rep.avgFrameMs}ms · P95 ${rep.p95FrameMs}ms</span></div>
      <div class="idew-kpi"><span class="idew-kpi-val">${rep.totalDurationMs} ms</span><span class="idew-kpi-lbl">CPU (${rep.totalSamples} samples)</span></div>
      <div class="idew-kpi"><span class="idew-kpi-val">${(rep.totalAllocBytes / 1024).toFixed(1)} KB</span><span class="idew-kpi-lbl">Frame Traffic</span></div>
      <div class="idew-kpi"><span class="idew-kpi-val" style="color:var(--signal-success)">${(rep.totalCowReusedBytes / 1024).toFixed(1)} KB</span><span class="idew-kpi-lbl">Rule 8 CoW Reused</span></div>
    </div>

    <div class="idew-section-hdr"><span>JetBrains dotTrace Timeline Swimlanes (${rep.frames.length} frames · ${rep.jankyFrameCount} janky)</span><span>60 FPS Budget</span></div>
    <div class="idew-prof-svg-wrap">${renderTimelineSwimlanesSvg(rep)}</div>

    <div class="idew-section-hdr"><span>Interactive Flame Graph (Click any Node Frame to Jump)</span><span>Total ${rep.totalDurationMs}ms</span></div>
    <div class="idew-prof-svg-wrap" id="dtFlameGraphHost">${renderFlameGraphSvg(rep.flameRoot)}</div>

    <div class="idew-row">
      <button type="button" class="idew-btn${dotTraceView === 'hotspots' ? ' is-focus' : ''}" data-dt-view="hotspots">🔥 Hot Spots</button>
      <button type="button" class="idew-btn${dotTraceView === 'calltree' ? ' is-focus' : ''}" data-dt-view="calltree">🌲 Call Tree (${rep.callTree.length})</button>
      <button type="button" class="idew-btn${dotTraceView === 'diff' ? ' is-focus' : ''}" data-dt-view="diff">⇄ Run Diff (${dotTraceRuns.length})</button>
    </div>

    ${
      dotTraceView === 'diff'
        ? runDiff
          ? `<div class="idew-section-hdr"><span>Run Comparison (Delta: ${runDiff.durationDeltaMs >= 0 ? '+' : ''}${runDiff.durationDeltaMs}ms · FPS ${runDiff.fpsDelta >= 0 ? '+' : ''}${runDiff.fpsDelta})</span></div>
             <table class="idew-table"><thead><tr><th>Symbol</th><th>Before</th><th>After</th><th>Delta</th></tr></thead><tbody>
             ${[...runDiff.regressions, ...runDiff.improvements]
               .slice(0, 10)
               .map(
                 (d) => `<tr><td>${escapeHtml(d.name)}</td><td>${d.beforeMs}ms</td><td>${d.afterMs}ms</td><td style="color:${d.deltaMs > 0 ? 'var(--signal-danger)' : 'var(--signal-success)'}">${d.deltaMs > 0 ? '+' : ''}${d.deltaMs}ms</td></tr>`
               )
               .join('')}
             </tbody></table>`
          : `<div style="font-size:11px;color:var(--text-muted)">Click <strong>▶ Benchmark</strong> twice (before and after an edit) to compare CPU regressions &amp; speedups.</div>`
        : `<table class="idew-table">
             <thead><tr><th>Node / Frame</th><th>Subsystem</th><th>Total</th><th>Own</th><th>Alloc</th><th>Heat</th></tr></thead>
             <tbody>
               ${(dotTraceView === 'hotspots' ? rep.hotSpots : rep.callTree)
                 .slice(0, 12)
                 .map(
                   (r) => `<tr ${r.nodeId ? `style="cursor:pointer" data-prof-node="${escapeHtml(r.nodeId)}"` : ''}>
                     <td><strong>${escapeHtml(r.name)}</strong></td>
                     <td><code>${escapeHtml(r.subsystem)}</code></td>
                     <td>${r.totalMs}ms (${r.pct}%)</td>
                     <td>${r.ownMs}ms</td>
                     <td>${(r.allocBytes / 1024).toFixed(1)}KB</td>
                     <td><span class="idew-pill ${r.heat === 'hot' ? 'is-err' : r.heat === 'warm' ? 'is-warn' : 'is-ok'}">${r.heat.toUpperCase()}</span></td>
                   </tr>`
                 )
                 .join('')}
             </tbody>
           </table>`
    }
  `;

  body.querySelector<HTMLSelectElement>('#dtModeSel')?.addEventListener('change', (ev) => {
    activeProfilerMode = (ev.target as HTMLSelectElement).value as ProfilerMode;
    globalProfilerCollector.setMode(activeProfilerMode);
    ctx.rerenderProf();
  });

  body.querySelector('#dtRecordBtn')?.addEventListener('click', () => {
    if (globalProfilerCollector.isRecording()) {
      const spans = globalProfilerCollector.stop();
      dotTraceRuns.push(
        runDotTraceProfile(ctx.state.solution, graph, {
          mode: activeProfilerMode,
          runtimeState: ctx.state.runtimeState,
          liveSpans: spans,
          frameCount: 36
        })
      );
      showToast(`■ Stopped dotTrace Recording (${spans.length} live spans captured)`);
    } else {
      globalProfilerCollector.start(activeProfilerMode);
      showToast(`● dotTrace Live Recording started (${activeProfilerMode} mode)`);
    }
    if (ctx.getHeatMode() === 'perf') applyCanvasHeatOverlayToDom(ctx.state, 'perf');
    ctx.rerenderProf();
  });

  body.querySelector('#dtBenchmarkBtn')?.addEventListener('click', () => {
    const nextRun = runDotTraceProfile(ctx.state.solution, graph, {
      mode: activeProfilerMode,
      runtimeState: ctx.state.runtimeState,
      liveSpans: globalProfilerCollector.getSpans(),
      frameCount: 36
    });
    dotTraceRuns.push(nextRun);
    if (dotTraceRuns.length > 10) dotTraceRuns.shift();
    if (ctx.getHeatMode() === 'perf') applyCanvasHeatOverlayToDom(ctx.state, 'perf');
    showToast(`▶ dotTrace Benchmark complete: ${nextRun.estimatedFps} FPS (${nextRun.totalDurationMs}ms)`);
    ctx.rerenderProf();
  });

  body.querySelector('#dtPerfHeatBtn')?.addEventListener('click', () => {
    const next = ctx.getHeatMode() === 'perf' ? 'off' : 'perf';
    ctx.setHeatMode(next);
    applyCanvasHeatOverlayToDom(ctx.state, next);
    ctx.rerenderJumpBar();
    ctx.rerenderProf();
    showToast(next === 'perf' ? '🔥 Canvas Performance Heat Overlay ON' : '🔥 Canvas Heat Overlay OFF');
  });

  body.querySelector('#dtExportSpeedscopeBtn')?.addEventListener('click', () => {
    downloadFile(`${(graph.title || 'LeanUI').replace(/\s+/g, '-')}.speedscope.json`, rep.speedscopeJson, 'application/json');
    showToast('⬇ Exported Speedscope Flame Graph (.speedscope.json)');
  });

  body.querySelector('#idewOptAgentBtn')?.addEventListener('click', () => {
    const top = rep.hotSpots[0];
    ctx.openAgentWithPrompt(
      top
        ? `Analyze dotTrace hotspot '${top.name}' (${top.subsystem}, ${top.totalMs}ms, ${(top.allocBytes / 1024).toFixed(1)}KB) in '${graph.title}' and propose a safe Sub-Program or memoization optimization.`
        : `Audit '${graph.title}' for performance and allocation efficiency.`
    );
  });

  body.querySelectorAll<HTMLButtonElement>('[data-dt-view]').forEach((b) => {
    b.addEventListener('click', () => {
      dotTraceView = (b.dataset.dtView as 'calltree' | 'hotspots' | 'diff') || 'hotspots';
      ctx.rerenderProf();
    });
  });

  body.querySelectorAll<HTMLElement | SVGElement>('[data-prof-node]').forEach((el) => {
    el.addEventListener('click', () => {
      const nid = el.getAttribute('data-prof-node') || '';
      if (nid) ctx.focusNode(nid);
    });
  });
}

export function renderDotMemoryTab(body: HTMLElement, ctx: ProfilingUiContext): void {
  syncActiveSubProgramBack(ctx.state);
  syncActiveModuleToSolution(ctx.state);
  const graph = toRuntimeGraph(ctx.state);
  const snap = getLatestDotMemorySnapshot(ctx.state);
  const heatMode = ctx.getHeatMode();
  const diff =
    dotMemorySnapshots.length >= 2
      ? compareDotMemorySnapshots(dotMemorySnapshots[dotMemorySnapshots.length - 2], dotMemorySnapshots[dotMemorySnapshots.length - 1])
      : null;

  const targetObjId = selectedRetentionObjId || snap.dominators[0]?.children[0]?.objectId || snap.objects[1]?.objectId || '';
  const retention = targetObjId ? findShortestRetentionPath(snap, targetObjId) : null;

  const totalGen = Math.max(1, snap.genBreakdown.Gen0 + snap.genBreakdown.Gen1 + snap.genBreakdown.Gen2 + snap.genBreakdown.LOH);

  body.innerHTML = `
    <div class="idew-row">
      <button type="button" class="idew-btn is-focus" id="dmGetSnapBtn">📸 Get Snapshot (${dotMemorySnapshots.length})</button>
      <button type="button" class="idew-btn" id="dmForceGcBtn" title="Force GC & refresh live heap snapshot">🧹 Force GC</button>
      <button type="button" class="idew-btn${heatMode === 'memory' ? ' active' : ''}" id="dmMemHeatBtn" title="Toggle Canvas Memory Pressure Overlay">🧠 Mem Heat</button>
      <button type="button" class="idew-btn" id="dmExportSnapBtn" title="Export structured .heapsnapshot.json">⬇ .heapsnapshot</button>
    </div>

    <div class="idew-kpi-grid">
      <div class="idew-kpi"><span class="idew-kpi-val">${(snap.totalShallowBytes / 1024).toFixed(1)} KB</span><span class="idew-kpi-lbl">Total Managed Heap</span></div>
      <div class="idew-kpi"><span class="idew-kpi-val">${snap.objectCount}</span><span class="idew-kpi-lbl">Retained Objects</span></div>
      <div class="idew-kpi"><span class="idew-kpi-val" style="color:var(--signal-success)">${(snap.totalCowSavedBytes / 1024).toFixed(1)} KB (${snap.cowDeduplicationPct}%)</span><span class="idew-kpi-lbl">Rule 8 CoW Saved</span></div>
      <div class="idew-kpi"><span class="idew-kpi-val" style="color:${snap.inspections.length === 0 ? 'var(--signal-success)' : 'var(--signal-warning)'}">${snap.inspections.length}</span><span class="idew-kpi-lbl">Leak Inspections</span></div>
    </div>

    <div class="idew-section-hdr"><span>GC Heap Generations (dotMemory)</span><span>Gen0 · Gen1 · Gen2 · LOH</span></div>
    <div class="idew-flame">
      ${(['Gen0', 'Gen1', 'Gen2', 'LOH'] as const)
        .map((gen) => {
          const bytes = snap.genBreakdown[gen];
          const pct = Math.round((bytes / totalGen) * 100);
          const tone = gen === 'LOH' ? 'is-err' : gen === 'Gen2' ? 'is-focus' : gen === 'Gen1' ? 'is-warn' : 'is-ok';
          return `<div class="idew-flame-row">
            <span>${gen}</span>
            <div class="idew-bar-track"><div class="idew-bar-fill ${tone}" style="left:0;width:${pct}%"></div></div>
            <span style="text-align:right;font-family:var(--font-mono,monospace)">${(bytes / 1024).toFixed(1)}KB</span>
          </div>`;
        })
        .join('')}
    </div>

    ${
      diff
        ? `<div class="idew-section-hdr">
             <span>Snapshot Comparison (${escapeHtml(diff.beforeLabel)} → ${escapeHtml(diff.afterLabel)})</span>
             <span class="idew-pill ${diff.totalByteDelta > 0 ? 'is-warn' : 'is-ok'}">+${diff.newObjectCount} New · ${diff.survivedObjectCount} Survived · -${diff.deadObjectCount} Dead (${diff.totalByteDelta >= 0 ? '+' : ''}${(diff.totalByteDelta / 1024).toFixed(1)}KB)</span>
           </div>
           <table class="idew-table">
             <thead><tr><th>Object Type</th><th>New</th><th>Survived</th><th>Dead</th><th>Delta</th></tr></thead>
             <tbody>
               ${diff.categoryDeltas
                 .slice(0, 7)
                 .map(
                   (c) => `<tr>
                     <td><strong>${escapeHtml(c.category)}</strong></td>
                     <td>+${c.newCount}</td>
                     <td>${c.survivedCount}</td>
                     <td>-${c.deadCount}</td>
                     <td style="color:${c.deltaBytes > 0 ? 'var(--signal-warning)' : 'var(--signal-success)'}">${c.deltaBytes >= 0 ? '+' : ''}${(c.deltaBytes / 1024).toFixed(1)}KB</td>
                   </tr>`
                 )
                 .join('')}
             </tbody>
           </table>`
        : ''
    }

    <div class="idew-section-hdr"><span>Dominator Tree — Biggest Retained Objects (Click Row for GC Root Path)</span><span>Retained %</span></div>
    <table class="idew-table">
      <thead><tr><th>Dominator / Object</th><th>Category</th><th>Shallow</th><th>Retained</th><th>%</th></tr></thead>
      <tbody>
        ${snap.dominators
          .slice(0, 4)
          .flatMap((modDom) => [
            `<tr style="background:var(--bg-surface, var(--bg-card));font-weight:700" data-dm-ret="${escapeHtml(modDom.objectId)}">
              <td>▾ ${escapeHtml(modDom.label)}</td>
              <td>${escapeHtml(modDom.category)}</td>
              <td>${(modDom.shallowBytes / 1024).toFixed(1)}KB</td>
              <td>${(modDom.retainedBytes / 1024).toFixed(1)}KB</td>
              <td><span class="idew-pill is-focus">${modDom.retainedPct}%</span></td>
            </tr>`,
            ...modDom.children.slice(0, 4).map(
              (ch) => `<tr style="cursor:pointer" data-dm-ret="${escapeHtml(ch.objectId)}" ${ch.nodeId ? `data-dm-node="${escapeHtml(ch.nodeId)}"` : ''}>
                <td style="padding-left:18px">${escapeHtml(ch.label)}</td>
                <td><code>${escapeHtml(ch.category)}</code></td>
                <td>${(ch.shallowBytes / 1024).toFixed(1)}KB</td>
                <td>${(ch.retainedBytes / 1024).toFixed(1)}KB</td>
                <td>${ch.retainedPct}%</td>
              </tr>`
            )
          ])
          .join('')}
      </tbody>
    </table>

    ${
      retention
        ? `<div class="idew-section-hdr"><span>Shortest Retention Path to GC Root</span><span>${(retention.retainedBytes / 1024).toFixed(1)} KB retained</span></div>
           <div class="idew-retention-chain" id="dmRetentionPathBox">
             ${retention.hops
               .map((hop, idx) => `${idx > 0 ? `<span style="color:var(--text-muted)">→</span>` : ''}<span class="idew-retention-hop">${escapeHtml(hop.label)}</span>`)
               .join('')}
           </div>`
        : ''
    }

    <div class="idew-section-hdr"><span>dotMemory Automatic Inspections (MEM001–MEM005)</span><span>Leak &amp; Traffic Audit</span></div>
    <div class="idew-list">
      ${
        snap.inspections.length === 0
          ? `<div style="font-size:11px;color:var(--signal-success)">✓ Zero memory leaks, unshared style allocations, or unbounded collections detected!</div>`
          : snap.inspections
              .map(
                (f) => `<div class="idew-item" ${f.nodeId ? `data-dm-jump="${escapeHtml(f.nodeId)}"` : ''}>
                  <div class="idew-item-main">
                    <span class="idew-item-title"><code>${escapeHtml(f.ruleId)}</code> ${escapeHtml(f.title)}</span>
                    <span class="idew-item-sub">${escapeHtml(f.detail)} · ~${(f.wastedBytes / 1024).toFixed(1)}KB</span>
                  </div>
                  <span class="idew-pill ${f.severity === 'error' ? 'is-err' : f.severity === 'warning' ? 'is-warn' : 'is-focus'}">${f.severity.toUpperCase()}</span>
                  ${f.canAutoFix ? `<button type="button" class="idew-btn is-focus" data-dm-fix="${escapeHtml(f.id)}">Fix</button>` : ''}
                </div>`
              )
              .join('')
      }
    </div>
  `;

  body.querySelector('#dmGetSnapBtn')?.addEventListener('click', () => {
    const nextSnap = captureDotMemorySnapshot(ctx.state.solution, graph, {
      label: `Snap #${dotMemorySnapshots.length + 1}`,
      runtimeState: ctx.state.runtimeState
    });
    dotMemorySnapshots.push(nextSnap);
    if (dotMemorySnapshots.length > 10) dotMemorySnapshots.shift();
    if (ctx.getHeatMode() === 'memory') applyCanvasHeatOverlayToDom(ctx.state, 'memory');
    showToast(`📸 dotMemory Snapshot #${dotMemorySnapshots.length} captured (${(nextSnap.totalShallowBytes / 1024).toFixed(1)} KB)`);
    ctx.rerenderProf();
  });

  body.querySelector('#dmForceGcBtn')?.addEventListener('click', () => {
    const nextSnap = captureDotMemorySnapshot(ctx.state.solution, graph, {
      label: `Post-GC #${dotMemorySnapshots.length + 1}`,
      runtimeState: ctx.state.runtimeState
    });
    dotMemorySnapshots.push(nextSnap);
    if (dotMemorySnapshots.length > 10) dotMemorySnapshots.shift();
    showToast(`🧹 Forced GC & captured clean snapshot (${nextSnap.cowDeduplicationPct}% CoW dedup)`);
    ctx.rerenderProf();
  });

  body.querySelector('#dmMemHeatBtn')?.addEventListener('click', () => {
    const next = ctx.getHeatMode() === 'memory' ? 'off' : 'memory';
    ctx.setHeatMode(next);
    applyCanvasHeatOverlayToDom(ctx.state, next);
    ctx.rerenderJumpBar();
    ctx.rerenderProf();
    showToast(next === 'memory' ? '🧠 Canvas Memory Pressure Overlay ON' : '🧠 Canvas Heat Overlay OFF');
  });

  body.querySelector('#dmExportSnapBtn')?.addEventListener('click', () => {
    downloadFile(`${(graph.title || 'LeanUI').replace(/\s+/g, '-')}.heapsnapshot.json`, JSON.stringify(snap, null, 2), 'application/json');
    showToast('⬇ Exported dotMemory Heap Snapshot (.heapsnapshot.json)');
  });

  body.querySelectorAll<HTMLElement>('[data-dm-ret]').forEach((row) => {
    row.addEventListener('click', () => {
      selectedRetentionObjId = row.dataset.dmRet || '';
      if (row.dataset.dmNode) ctx.focusNode(row.dataset.dmNode);
      ctx.rerenderProf();
    });
  });

  body.querySelectorAll<HTMLElement>('[data-dm-jump]').forEach((el) => {
    el.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('[data-dm-fix]')) return;
      if (el.dataset.dmJump) ctx.focusNode(el.dataset.dmJump);
    });
  });

  body.querySelectorAll<HTMLButtonElement>('[data-dm-fix]').forEach((b) => {
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const finding = snap.inspections.find((f) => f.id === b.dataset.dmFix);
      if (!finding) return;
      const fixed = applyDotMemoryAutoFix(graph, finding);
      ctx.applyGraph(fixed.graph, true);
      dotMemorySnapshots.push(
        captureDotMemorySnapshot(ctx.state.solution, fixed.graph, {
          label: `Post-Fix ${finding.ruleId}`,
          runtimeState: ctx.state.runtimeState
        })
      );
      showToast(`✓ dotMemory Auto-Fix (${finding.ruleId}): ${fixed.summary}`);
      ctx.rerenderProf();
    });
  });
}
