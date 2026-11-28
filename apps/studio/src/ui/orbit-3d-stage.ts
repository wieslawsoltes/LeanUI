import {
  applyActionToState,
  cloneGraph,
  escapeHtml,
  getNodeById,
  getNodesByKind,
  type ActionNode
} from '@leanui/core';
import {
  jumpToRuntimeTrace,
  recordRuntimeStep,
  stopRuntimeReplay,
  syncRuntimeStateSchema,
  toRuntimeGraph,
  type RuntimeTraceEntry,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';
import { propagateWorkflowEffects, renderLiveModuleUi } from './module-live-renderer.js';
import { updatePreviewBindings } from './preview.js';
import { renderRuntimeMonitor } from './runtime-monitor.js';

type OrbitStackLayout = 'ribbon' | 'zstack';
type OrbitFrameDisplay = 'live' | 'exploded' | 'compact';

interface PlacedFrame3D {
  idx: number;
  entry: RuntimeTraceEntry;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
}

function projectOrbit3D(
  x: number,
  y: number,
  z: number,
  cam: { pitch: number; yaw: number; zoom: number; panX: number; panY: number; cx: number; cy: number }
): { sx: number; sy: number; depth: number } {
  const radZ = (cam.yaw * Math.PI) / 180;
  const radX = (cam.pitch * Math.PI) / 180;
  const cz = Math.cos(radZ);
  const sz = Math.sin(radZ);
  const cxR = Math.cos(radX);
  const sxR = Math.sin(radX);

  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;
  const z1 = z;

  const x2 = x1;
  const y2 = y1 * cxR - z1 * sxR;
  const z2 = y1 * sxR + z1 * cxR;

  return {
    sx: cam.cx + cam.panX + x2 * cam.zoom,
    sy: cam.cy + cam.panY + y2 * cam.zoom,
    depth: z2
  };
}

function fmtShortVal(v: unknown): string {
  if (Array.isArray(v)) return `[${v.length}]`;
  if (typeof v === 'string') return v.length > 14 ? `"${v.slice(0, 12)}…"` : JSON.stringify(v);
  return String(v ?? '—');
}

class Orbit3DStageController {
  private pitch = 52;
  private yaw = -34;
  private zoom = 0.76;
  private panX = 0;
  private panY = 18;
  private frameSpacing = 128;
  private stackLayout: OrbitStackLayout = 'ribbon';
  private frameDisplay: OrbitFrameDisplay = 'live';
  private focusActiveFrame = false;
  private showFlowArcs = true;
  private showInspector = true;

  private placedFrames: PlacedFrame3D[] = [];
  private dragging = false;
  private dragMode: 'orbit' | 'pan' = 'orbit';
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartPitch = 52;
  private dragStartYaw = -34;
  private dragStartPanX = 0;
  private dragStartPanY = 0;
  private pointerBound = false;

  private bindPointerEvents(): void {
    if (this.pointerBound) return;
    this.pointerBound = true;

    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const stage = document.getElementById('orbit3dStage');
      if (!stage || stage.hidden) {
        this.dragging = false;
        return;
      }
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (this.dragMode === 'pan') {
        this.panX = this.dragStartPanX + dx;
        this.panY = this.dragStartPanY + dy;
      } else {
        this.yaw = Math.max(-180, Math.min(180, this.dragStartYaw + dx * 0.42));
        this.pitch = Math.max(8, Math.min(82, this.dragStartPitch - dy * 0.36));
      }
      this.applyCameraAndArcs();
    });

    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
  }

  private dispatchModuleAction(state: StudioState, callbacks: StudioCallbacks, act: ActionNode): void {
    const graph = toRuntimeGraph(state);
    const before = cloneGraph(state.runtimeState);
    const next = applyActionToState(graph, act, state.runtimeState);
    state.runtimeState = next;
    recordRuntimeStep(state, act.name, before, { sourceNodeId: act.id });
    if (state.activeModuleId) {
      state.moduleRuntimeStates.set(state.activeModuleId, next);
      propagateWorkflowEffects(state, state.activeModuleId, next, act.name);
    }
    updatePreviewBindings(state, callbacks);
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderDebugger();
    this.render(state, callbacks);
  }

  private recordSampleSequence(state: StudioState, callbacks: StudioCallbacks): void {
    const graph = toRuntimeGraph(state);
    const actions = getNodesByKind(graph.nodes, 'action');
    if (!actions.length) {
      showToast('No Action nodes in active module to record');
      return;
    }
    // Run up to 4 actions (e.g. Increment x3 + Decrement/Reset) to showcase stacked 3D transitions!
    const primary = actions[0];
    const secondary = actions[1] ?? actions[0];
    const seq: ActionNode[] = [primary, primary, primary, secondary];
    for (const act of seq) {
      const before = cloneGraph(state.runtimeState);
      const next = applyActionToState(graph, act, state.runtimeState);
      state.runtimeState = next;
      recordRuntimeStep(state, act.name, before, { sourceNodeId: act.id });
      if (state.activeModuleId) {
        state.moduleRuntimeStates.set(state.activeModuleId, next);
        propagateWorkflowEffects(state, state.activeModuleId, next, act.name);
      }
    }
    updatePreviewBindings(state, callbacks);
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderDebugger();
    this.render(state, callbacks);
    showToast(`Recorded ${seq.length} state frames into 3D Isometric Timeline Stack`);
  }

  private jumpFrame(state: StudioState, callbacks: StudioCallbacks, idx: number): void {
    const entry = jumpToRuntimeTrace(state, idx);
    if (!entry) return;
    state.debug.activePathStep = -1;
    state.debug.paused = false;
    updatePreviewBindings(state, callbacks);
    callbacks.renderNodes();
    callbacks.renderEdges();
    callbacks.renderDebugger();
    this.render(state, callbacks);
  }

  private applyCameraAndArcs(): void {
    const vp = document.getElementById('orbit3dViewport');
    const world = document.getElementById('orbit3dWorld');
    const svg = document.getElementById('orbit3dSvgOverlay') as SVGSVGElement | null;
    const gizmo = document.getElementById('orbit3dAxisGizmo');
    if (!vp || !world || !svg) return;

    const rect = vp.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;

    world.style.transform = `translate(${cx + this.panX}px, ${cy + this.panY}px) scale(${this.zoom}) rotateX(${this.pitch}deg) rotateZ(${this.yaw}deg)`;
    if (gizmo) {
      gizmo.style.transform = `rotateX(${this.pitch}deg) rotateZ(${this.yaw}deg)`;
    }

    svg.setAttribute('viewBox', `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);
    if (!this.showFlowArcs || this.placedFrames.length < 2) {
      svg.innerHTML = '';
      return;
    }

    const cam = { pitch: this.pitch, yaw: this.yaw, zoom: this.zoom, panX: this.panX, panY: this.panY, cx, cy };
    const activeIdx = Number(world.dataset.activeIdx ?? 0);
    const pieces: string[] = [];

    for (let i = 1; i < this.placedFrames.length; i++) {
      const prev = this.placedFrames[i - 1];
      const curr = this.placedFrames[i];
      const isFocusedTransition = i === activeIdx || i - 1 === activeIdx;
      const baseOpacity = this.focusActiveFrame ? (isFocusedTransition ? 0.96 : 0.18) : isFocusedTransition ? 0.98 : 0.62;

      // 1. Primary Action Flow Arc (Amber or Rose on invariant failure)
      const pFrom = projectOrbit3D(prev.x + prev.w * 0.25, prev.y - prev.h * 0.2, prev.z + 8, cam);
      const pTo = projectOrbit3D(curr.x - curr.w * 0.25, curr.y - curr.h * 0.2, curr.z + 8, cam);
      const actColor = !curr.entry.allInvariantsHold ? '#f43f5e' : '#f59e0b';
      const midX = (pFrom.sx + pTo.sx) / 2;
      const midY = (pFrom.sy + pTo.sy) / 2 - 22;

      pieces.push(
        `<path class="cad-link-path animated" d="M ${pFrom.sx.toFixed(1)} ${pFrom.sy.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${pTo.sx.toFixed(1)} ${pTo.sy.toFixed(1)}" stroke="${actColor}" stroke-width="${isFocusedTransition ? 2.8 : 1.9}" stroke-opacity="${baseOpacity}" fill="none" />`
      );
      pieces.push(
        `<circle cx="${pFrom.sx.toFixed(1)}" cy="${pFrom.sy.toFixed(1)}" r="3.2" fill="${actColor}" fill-opacity="${baseOpacity}" />`
      );
      pieces.push(
        `<circle cx="${pTo.sx.toFixed(1)}" cy="${pTo.sy.toFixed(1)}" r="4.2" fill="${actColor}" fill-opacity="${baseOpacity}" />`
      );

      // Floating transition label pill on focused or compact stacks
      if (isFocusedTransition || this.placedFrames.length <= 7) {
        const lbl = curr.entry.action.length > 18 ? `${curr.entry.action.slice(0, 16)}…` : curr.entry.action;
        const pillW = Math.max(54, lbl.length * 6.4 + 18);
        pieces.push(
          `<g opacity="${baseOpacity}">
            <rect x="${(midX - pillW / 2).toFixed(1)}" y="${(midY - 10).toFixed(1)}" width="${pillW.toFixed(1)}" height="18" rx="9" fill="#0f172a" fill-opacity="0.88" stroke="${actColor}" stroke-width="1" />
            <text x="${midX.toFixed(1)}" y="${(midY + 2.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace" fill="#f8fafc">⚡ ${escapeHtml(lbl)}</text>
          </g>`
        );
      }

      // 2. State Mutation Flow Conduits (Cyan) for changed fields between prev -> curr
      const diffs = curr.entry.diff.slice(0, 3);
      diffs.forEach((d, dIdx) => {
        const yOff = (dIdx - (diffs.length - 1) / 2) * 28 + 26;
        const s1 = projectOrbit3D(prev.x + prev.w * 0.18, prev.y + yOff, prev.z + 4, cam);
        const s2 = projectOrbit3D(curr.x - curr.w * 0.18, curr.y + yOff, curr.z + 4, cam);
        const smx = (s1.sx + s2.sx) / 2;
        const smy = (s1.sy + s2.sy) / 2 + 16;
        pieces.push(
          `<path class="cad-link-path animated" d="M ${s1.sx.toFixed(1)} ${s1.sy.toFixed(1)} Q ${smx.toFixed(1)} ${smy.toFixed(1)} ${s2.sx.toFixed(1)} ${s2.sy.toFixed(1)}" stroke="#38bdf8" stroke-width="${isFocusedTransition ? 2.2 : 1.4}" stroke-opacity="${baseOpacity}" stroke-dasharray="5 4" fill="none" />`
        );
        pieces.push(
          `<circle cx="${s2.sx.toFixed(1)}" cy="${s2.sy.toFixed(1)}" r="3" fill="#38bdf8" fill-opacity="${baseOpacity}" />`
        );
        if (isFocusedTransition) {
          const dTxt = `${d.field}: ${fmtShortVal(d.before)}→${fmtShortVal(d.after)}`;
          const dw = Math.max(66, dTxt.length * 5.8 + 14);
          pieces.push(
            `<g opacity="0.95">
              <rect x="${(smx - dw / 2).toFixed(1)}" y="${(smy - 8).toFixed(1)}" width="${dw.toFixed(1)}" height="16" rx="8" fill="#0c4a6e" fill-opacity="0.9" stroke="#38bdf8" stroke-width="0.9" />
              <text x="${smx.toFixed(1)}" y="${(smy + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" font-family="ui-monospace, monospace" fill="#e0f2fe">${escapeHtml(dTxt)}</text>
            </g>`
          );
        }
      });

      // 3. Computed Cascade Flow Arc (Violet) if computed values changed
      const prevComp = prev.entry.computed || {};
      const currComp = curr.entry.computed || {};
      const changedComps = Object.keys(currComp).filter((k) => JSON.stringify(prevComp[k]) !== JSON.stringify(currComp[k]));
      if (changedComps.length > 0) {
        const c1 = projectOrbit3D(prev.x, prev.y + prev.h * 0.36, prev.z + 4, cam);
        const c2 = projectOrbit3D(curr.x, curr.y + curr.h * 0.36, curr.z + 4, cam);
        const cmx = (c1.sx + c2.sx) / 2;
        const cmy = (c1.sy + c2.sy) / 2 + 24;
        pieces.push(
          `<path class="cad-link-path animated" d="M ${c1.sx.toFixed(1)} ${c1.sy.toFixed(1)} Q ${cmx.toFixed(1)} ${cmy.toFixed(1)} ${c2.sx.toFixed(1)} ${c2.sy.toFixed(1)}" stroke="#a855f7" stroke-width="${isFocusedTransition ? 2 : 1.3}" stroke-opacity="${baseOpacity}" stroke-dasharray="3 4" fill="none" />`
        );
      }
    }

    svg.innerHTML = pieces.join('');
  }

  private renderFrameInspector(state: StudioState, callbacks: StudioCallbacks): void {
    const body = document.getElementById('orbit3dInspBody');
    if (!body) return;

    const trace = state.runtimeTrace;
    const curIdx = Math.max(0, Math.min(trace.length - 1, state.runtimeTraceIndex));
    const entry = trace[curIdx];
    const prevEntry = curIdx > 0 ? trace[curIdx - 1] : null;

    if (!entry) {
      body.innerHTML = `<div class="trace-empty">No timeline frames recorded yet.</div>`;
      return;
    }

    const prevComp = prevEntry?.computed || {};
    const currComp = entry.computed || {};
    const compDeltas = Object.keys(currComp)
      .filter((k) => prevEntry && JSON.stringify(prevComp[k]) !== JSON.stringify(currComp[k]))
      .map((k) => ({ key: k, before: prevComp[k], after: currComp[k] }));

    const invPassed = entry.invariants.filter((i) => i.holds).length;
    const invTotal = entry.invariants.length;

    body.innerHTML = `
      <div class="cad-sel-card">
        <div class="cad-sel-head">
          <span class="cad-part-tag">FRAME #${entry.step}</span>
          <strong>${escapeHtml(entry.action)}</strong>
          <span class="cad-card-badge${entry.allInvariantsHold ? '' : ' err'}">${entry.allInvariantsHold ? `✓ ${invPassed}/${invTotal}` : '✗ VIOLATED'}</span>
        </div>
        <div class="cad-sel-meta">Index ${curIdx + 1} of ${trace.length}${entry.forked ? ' · ⑂ Forked branch' : ''}</div>
        <div class="cad-sel-acts">
          <button type="button" class="btn btn-sm btn-cyan" id="orbitExplodeFrameBtn">❖ Explode Frame</button>
          ${entry.sourceNodeId ? `<button type="button" class="btn btn-sm" id="orbitFocusSrcBtn">◈ Source Node</button>` : ''}
        </div>
      </div>

      <div class="cad-bom-group">
        <div class="cad-bom-grp-hdr">
          <span class="cad-dot" style="background:#38bdf8"></span>
          <span>State Flow Changes (${entry.diff.length})</span>
        </div>
        <div class="orbit-diff-list">
          ${
            entry.diff.length
              ? entry.diff
                  .map(
                    (d) => `<div class="orbit-diff-row">
                      <span class="k">${escapeHtml(d.field)}</span>
                      <span class="old">${escapeHtml(fmtShortVal(d.before))}</span>
                      <span class="arr">→</span>
                      <span class="new">${escapeHtml(fmtShortVal(d.after))}</span>
                    </div>`
                  )
                  .join('')
              : `<div class="orbit-empty-note">${entry.step === 0 ? 'Initial baseline frame (initState)' : 'No state field mutations on this step'}</div>`
          }
        </div>
      </div>

      <div class="cad-bom-group">
        <div class="cad-bom-grp-hdr">
          <span class="cad-dot" style="background:#a855f7"></span>
          <span>Computed Cascade (${compDeltas.length})</span>
        </div>
        <div class="orbit-diff-list">
          ${
            compDeltas.length
              ? compDeltas
                  .map(
                    (d) => `<div class="orbit-diff-row comp">
                      <span class="k">${escapeHtml(d.key)}</span>
                      <span class="old">${escapeHtml(fmtShortVal(d.before))}</span>
                      <span class="arr">⇒</span>
                      <span class="new">${escapeHtml(fmtShortVal(d.after))}</span>
                    </div>`
                  )
                  .join('')
              : `<div class="orbit-empty-note">No derived computed deltas</div>`
          }
        </div>
      </div>

      <div class="cad-bom-group">
        <div class="cad-bom-grp-hdr">
          <span class="cad-dot" style="background:#10b981"></span>
          <span>Execution Path (${entry.executionSteps.length} nodes)</span>
        </div>
        <div class="cad-bom-items">
          ${
            entry.executionSteps.length
              ? entry.executionSteps
                  .map((st, idx) => {
                    const n = getNodeById(state.nodes, st.nodeId);
                    return `<button type="button" class="cad-bom-row" data-orbit-jump-node="${escapeHtml(st.nodeId)}">
                      <span class="cad-part-tag">${idx + 1}</span>
                      <span class="cad-bom-name">${escapeHtml(n?.name || st.nodeId)}</span>
                      <span class="cad-bom-kind">${escapeHtml(st.role)}</span>
                    </button>`;
                  })
                  .join('')
              : `<div class="orbit-empty-note">Interact or record actions to trace node flow</div>`
          }
        </div>
      </div>

      <div class="cad-bom-group">
        <div class="cad-bom-grp-hdr">
          <span class="cad-dot" style="background:#f59e0b"></span>
          <span>All Stacked Frames (${trace.length})</span>
        </div>
        <div class="cad-bom-items">
          ${trace
            .map(
              (f, idx) => `<button type="button" class="cad-bom-row${idx === curIdx ? ' active' : ''}" data-orbit-sel-frame="${idx}">
                <span class="cad-part-tag">#${f.step}</span>
                <span class="cad-bom-name">${escapeHtml(f.action)}</span>
                <span class="cad-bom-kind">${f.diff.length ? `${f.diff.length}Δ` : 'init'}</span>
              </button>`
            )
            .join('')}
        </div>
      </div>
    `;

    body.querySelector('#orbitExplodeFrameBtn')?.addEventListener('click', () => {
      callbacks.setCenterStageMode('explode');
    });
    body.querySelector('#orbitFocusSrcBtn')?.addEventListener('click', () => {
      if (!entry.sourceNodeId) return;
      callbacks.setCenterStageMode('graph');
      callbacks.focusNodeEverywhere(entry.sourceNodeId, { pan: true, focusInspector: true });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-orbit-jump-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.setCenterStageMode('graph');
        callbacks.focusNodeEverywhere(btn.dataset.orbitJumpNode!, { pan: true, focusInspector: true });
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-orbit-sel-frame]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopRuntimeReplay(state);
        this.jumpFrame(state, callbacks, Number(btn.dataset.orbitSelFrame));
      });
    });
  }

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.bindPointerEvents();
    const host = document.getElementById('orbit3dStage');
    if (!host || host.hidden) return;

    const graph = toRuntimeGraph(state);
    const actions = getNodesByKind(graph.nodes, 'action');
    const trace = state.runtimeTrace;
    const maxIdx = Math.max(0, trace.length - 1);
    const curIdx = Math.max(0, Math.min(maxIdx, state.runtimeTraceIndex));
    const isPlaying = state.runtimeReplayTimer !== null;

    // Show up to the latest 14 frames in 3D space (centered around active frame if trace is huge)
    const maxVisible = 14;
    const startWindow =
      trace.length <= maxVisible
        ? 0
        : Math.max(0, Math.min(trace.length - maxVisible, curIdx - Math.floor(maxVisible / 2)));
    const visibleSlice = trace.slice(startWindow, startWindow + maxVisible);

    const cardW = this.frameDisplay === 'compact' ? 230 : 284;
    const cardH = this.frameDisplay === 'compact' ? 124 : 210;

    this.placedFrames = visibleSlice.map((entry, localIdx) => {
      const globalIdx = startWindow + localIdx;
      const centered = localIdx - (visibleSlice.length - 1) / 2;
      const focusBoost = this.focusActiveFrame && globalIdx === curIdx ? 36 : 0;
      if (this.stackLayout === 'zstack') {
        return {
          idx: globalIdx,
          entry,
          x: centered * (this.frameSpacing * 0.45),
          y: centered * (this.frameSpacing * 0.2),
          z: localIdx * (this.frameSpacing * 0.92) + focusBoost,
          w: cardW,
          h: cardH
        };
      }
      // Diagonal isometric time ribbon
      return {
        idx: globalIdx,
        entry,
        x: centered * (this.frameSpacing * 1.65),
        y: -centered * (this.frameSpacing * 0.35),
        z: localIdx * (this.frameSpacing * 0.42) + focusBoost,
        w: cardW,
        h: cardH
      };
    });

    host.innerHTML = `
      <div class="spatial-toolbar">
        <div class="spatial-tb-group">
          <div class="stage-mode-seg compact" role="group" aria-label="3D Stack Layout">
            <button type="button" class="stage-seg-btn${this.stackLayout === 'ribbon' ? ' active' : ''}" data-orbit-layout="ribbon">⬒ Time Ribbon</button>
            <button type="button" class="stage-seg-btn${this.stackLayout === 'zstack' ? ' active' : ''}" data-orbit-layout="zstack">☰ Z-Stack</button>
          </div>
          <div class="stage-mode-seg compact" role="group" aria-label="Frame Render Mode">
            <button type="button" class="stage-seg-btn${this.frameDisplay === 'live' ? ' active' : ''}" data-orbit-disp="live">Live UI</button>
            <button type="button" class="stage-seg-btn${this.frameDisplay === 'exploded' ? ' active' : ''}" data-orbit-disp="exploded">Exploded</button>
            <button type="button" class="stage-seg-btn${this.frameDisplay === 'compact' ? ' active' : ''}" data-orbit-disp="compact">Compact</button>
          </div>
          <label class="spatial-slider-ctrl" title="Spacing between stacked timeline frames">
            <span>Spread</span>
            <input type="range" id="orbitSpacingSlider" min="64" max="200" value="${this.frameSpacing}" />
          </label>
        </div>

        <div class="spatial-tb-group">
          ${actions
            .slice(0, 3)
            .map(
              (a) =>
                `<button type="button" class="btn btn-sm" data-orbit-act="${escapeHtml(a.id)}" title="Dispatch Action.${escapeHtml(a.name)} to append a new 3D frame">⚡ ${escapeHtml(a.name)}</button>`
            )
            .join('')}
          <button type="button" class="btn btn-sm btn-emerald" id="orbitRecordSeqBtn" title="Record a 4-step sequence of state transitions to inspect in 3D">✦ Record Sequence</button>
          <span class="sel-bar-sep"></span>
          <button type="button" class="hud-btn" data-orbit-cam="iso">Iso</button>
          <button type="button" class="hud-btn" data-orbit-cam="side">Side</button>
          <button type="button" class="hud-btn" data-orbit-cam="top">Top</button>
          <button type="button" class="hud-btn${this.focusActiveFrame ? ' active' : ''}" id="orbitFocusBtn">Focus</button>
          <button type="button" class="hud-btn${this.showFlowArcs ? ' active' : ''}" id="orbitArcsBtn">Flows</button>
          <button type="button" class="hud-btn${this.showInspector ? ' active' : ''}" id="orbitToggleInspBtn" title="Toggle Frame Diff Inspector">⚙ Diff</button>
        </div>
      </div>

      <div class="spatial-body">
        <div class="orbit-main-col">
          <div class="spatial-viewport orbit-vp" id="orbit3dViewport">
            <div class="spatial-hud-pills">
              <span class="cad-layer-chip active" style="--layer-c:#f59e0b"><span class="cad-dot" style="background:#f59e0b"></span>Action Trigger</span>
              <span class="cad-layer-chip active" style="--layer-c:#38bdf8"><span class="cad-dot" style="background:#38bdf8"></span>State Mutation</span>
              <span class="cad-layer-chip active" style="--layer-c:#a855f7"><span class="cad-dot" style="background:#a855f7"></span>Computed Cascade</span>
              <span class="cad-layer-chip active" style="--layer-c:#10b981"><span class="cad-dot" style="background:#10b981"></span>Frame #${trace[curIdx]?.step ?? 0} / ${trace[maxIdx]?.step ?? 0}</span>
            </div>

            <div class="spatial-3d-world" id="orbit3dWorld" data-active-idx="${curIdx}"></div>
            <svg class="spatial-svg-overlay" id="orbit3dSvgOverlay" aria-hidden="true"></svg>

            <div class="spatial-gizmo-wrap" title="Drag to orbit 3D Isometric camera · Shift+Drag to pan · Scroll to zoom">
              <div class="spatial-gizmo" id="orbit3dAxisGizmo">
                <span class="axis-x">X</span>
                <span class="axis-y">Y</span>
                <span class="axis-z">T</span>
              </div>
              <span class="spatial-hint">Drag Orbit · Scroll Zoom · Click Any Stacked Frame to Time-Travel</span>
            </div>
          </div>

          <!-- Synchronized 3D Timeline Transport & Scrubber Bar -->
          <div class="orbit-timeline-bar">
            <div class="timeline-transport">
              <button type="button" class="timeline-btn" id="orbitFirstBtn" ${curIdx <= 0 ? 'disabled' : ''} title="First Frame (#0)">⏮</button>
              <button type="button" class="timeline-btn" id="orbitPrevBtn" ${curIdx <= 0 ? 'disabled' : ''} title="Previous Frame">◀</button>
              <button type="button" class="timeline-btn primary" id="orbitPlayBtn" ${trace.length <= 1 ? 'disabled' : ''} title="Play / Pause 3D Timeline">${isPlaying ? '⏸' : '▶'}</button>
              <button type="button" class="timeline-btn" id="orbitNextBtn" ${curIdx >= maxIdx ? 'disabled' : ''} title="Next Frame">▶|</button>
              <button type="button" class="timeline-btn" id="orbitLastBtn" ${curIdx >= maxIdx ? 'disabled' : ''} title="Latest Frame">⏭</button>
            </div>
            <div class="orbit-scrub-wrap">
              <input type="range" id="orbitScrubber" class="timeline-scrubber" min="0" max="${maxIdx}" value="${curIdx}" ${maxIdx === 0 ? 'disabled' : ''} aria-label="3D Timeline Frame Scrubber" />
              <div class="orbit-pips">
                ${trace
                  .map(
                    (f, idx) =>
                      `<button type="button" class="timeline-pip${idx === curIdx ? ' active' : ''}${!f.allInvariantsHold ? ' violated' : ' ok'}${idx > curIdx ? ' future' : ''}" data-orbit-pip="${idx}" title="Frame #${f.step}: ${escapeHtml(f.action)}"></button>`
                  )
                  .join('')}
              </div>
            </div>
            <button type="button" class="btn btn-sm" id="orbitResetTraceBtn" title="Reset Runtime State & Timeline">↺ Reset</button>
          </div>
        </div>

        <aside class="spatial-inspector scroller"${this.showInspector ? '' : ' hidden'}>
          <div class="spatial-insp-hdr">
            <span>3D Frame &amp; Flow Inspector</span>
          </div>
          <div id="orbit3dInspBody" class="spatial-insp-body"></div>
        </aside>
      </div>
    `;

    // Render stacked 3D Frame Slabs
    const world = host.querySelector<HTMLElement>('#orbit3dWorld')!;
    const stateNodes = getNodesByKind(graph.nodes, 'state');

    for (const pf of this.placedFrames) {
      const isCurrent = pf.idx === curIdx;
      const isFuture = pf.idx > curIdx;
      const dimClass = this.focusActiveFrame && !isCurrent ? ' orbit-dim' : '';
      const slab = document.createElement('div');
      slab.className = `orbit-frame-slab${isCurrent ? ' active' : ''}${isFuture ? ' future' : ''}${!pf.entry.allInvariantsHold ? ' violated' : ''}${dimClass}`;
      slab.dataset.orbitFrameIdx = String(pf.idx);
      slab.style.width = `${pf.w}px`;
      slab.style.minHeight = `${pf.h}px`;
      slab.style.transform = `translate3d(${Math.round(pf.x - pf.w / 2)}px, ${Math.round(pf.y - pf.h / 2)}px, ${Math.round(pf.z)}px)`;

      const changedSet = new Set(pf.entry.diff.map((d) => d.field));
      const stateChipsHtml = stateNodes
        .slice(0, 6)
        .map((s) => {
          const val = pf.entry.stateAfter[s.name];
          const ch = changedSet.has(s.name);
          return `<span class="orbit-st-chip${ch ? ' changed' : ''}">${escapeHtml(s.name)}=<strong>${escapeHtml(fmtShortVal(val))}</strong></span>`;
        })
        .join('');

      const diffBadgesHtml = pf.entry.diff
        .slice(0, 3)
        .map(
          (d) =>
            `<span class="orbit-delta-pill">${escapeHtml(d.field)}: ${escapeHtml(fmtShortVal(d.before))}→${escapeHtml(fmtShortVal(d.after))}</span>`
        )
        .join('');

      slab.innerHTML = `
        <div class="orbit-slab-head">
          <span class="cad-part-tag">#${pf.entry.step}</span>
          <span class="orbit-slab-act" title="${escapeHtml(pf.entry.action)}">${escapeHtml(pf.entry.action)}</span>
          <span class="cad-card-badge${pf.entry.allInvariantsHold ? '' : ' err'}">${pf.entry.allInvariantsHold ? '✓' : '✗'}</span>
        </div>
        <div class="orbit-slab-states">${stateChipsHtml || '<span class="orbit-empty-note">stateless</span>'}</div>
        ${diffBadgesHtml ? `<div class="orbit-slab-deltas">${diffBadgesHtml}</div>` : ''}
        ${this.frameDisplay !== 'compact' ? `<div class="orbit-slab-ui${this.frameDisplay === 'exploded' ? ' exploded-lift' : ''}"><div class="orbit-slab-ui-inner"></div></div>` : ''}
      `;

      if (this.frameDisplay !== 'compact') {
        const uiMount = slab.querySelector<HTMLElement>('.orbit-slab-ui-inner')!;
        renderLiveModuleUi({
          mountEl: uiMount,
          graph,
          rtState: pf.entry.stateAfter,
          locale: state.previewLocale,
          onStateMutated: () => {
            // Clicking inside a historical 3D frame selects that frame for inspection
          }
        });
      }

      slab.addEventListener('click', (e) => {
        e.stopPropagation();
        stopRuntimeReplay(state);
        this.jumpFrame(state, callbacks, pf.idx);
      });

      world.appendChild(slab);
    }

    // Wire 3D viewport orbit / pan / zoom
    const vp = host.querySelector<HTMLElement>('#orbit3dViewport')!;
    vp.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button, input, select')) return;
      this.dragging = true;
      this.dragMode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragStartPitch = this.pitch;
      this.dragStartYaw = this.yaw;
      this.dragStartPanX = this.panX;
      this.dragStartPanY = this.panY;
    });
    vp.addEventListener('contextmenu', (e) => e.preventDefault());
    vp.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.09 : 0.92;
        this.zoom = Math.max(0.32, Math.min(1.9, this.zoom * factor));
        this.applyCameraAndArcs();
      },
      { passive: false }
    );

    // Wire toolbar controls
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stackLayout = (btn.dataset.orbitLayout as OrbitStackLayout) || 'ribbon';
        this.render(state, callbacks);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-disp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.frameDisplay = (btn.dataset.orbitDisp as OrbitFrameDisplay) || 'live';
        this.render(state, callbacks);
      });
    });
    const spSlider = host.querySelector<HTMLInputElement>('#orbitSpacingSlider');
    spSlider?.addEventListener('input', () => {
      this.frameSpacing = Number(spSlider.value) || 128;
      this.render(state, callbacks);
    });
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = actions.find((a) => a.id === btn.dataset.orbitAct);
        if (act) this.dispatchModuleAction(state, callbacks, act);
      });
    });
    host.querySelector('#orbitRecordSeqBtn')?.addEventListener('click', () => this.recordSampleSequence(state, callbacks));
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.dataset.orbitCam;
        if (c === 'iso') {
          this.pitch = 52;
          this.yaw = -34;
          this.zoom = 0.76;
          this.panX = 0;
          this.panY = 18;
        } else if (c === 'side') {
          this.pitch = 72;
          this.yaw = -10;
          this.zoom = 0.72;
        } else if (c === 'top') {
          this.pitch = 16;
          this.yaw = -12;
          this.zoom = 0.8;
        }
        this.applyCameraAndArcs();
      });
    });
    host.querySelector('#orbitFocusBtn')?.addEventListener('click', () => {
      this.focusActiveFrame = !this.focusActiveFrame;
      this.render(state, callbacks);
    });
    host.querySelector('#orbitArcsBtn')?.addEventListener('click', () => {
      this.showFlowArcs = !this.showFlowArcs;
      this.render(state, callbacks);
    });
    host.querySelector('#orbitToggleInspBtn')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.render(state, callbacks);
    });

    // Wire synchronized Timeline Transport & Scrubber
    const jumpManual = (idx: number) => {
      stopRuntimeReplay(state);
      this.jumpFrame(state, callbacks, idx);
    };
    host.querySelector('#orbitFirstBtn')?.addEventListener('click', () => jumpManual(0));
    host.querySelector('#orbitPrevBtn')?.addEventListener('click', () => jumpManual(curIdx - 1));
    host.querySelector('#orbitNextBtn')?.addEventListener('click', () => jumpManual(curIdx + 1));
    host.querySelector('#orbitLastBtn')?.addEventListener('click', () => jumpManual(maxIdx));
    host.querySelector<HTMLInputElement>('#orbitScrubber')?.addEventListener('input', (e) => {
      jumpManual(Number((e.currentTarget as HTMLInputElement).value) || 0);
    });
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-pip]').forEach((pip) => {
      pip.addEventListener('click', () => jumpManual(Number(pip.dataset.orbitPip) || 0));
    });
    host.querySelector('#orbitPlayBtn')?.addEventListener('click', () => {
      if (state.runtimeReplayTimer !== null) {
        stopRuntimeReplay(state);
        renderRuntimeMonitor(state, callbacks);
        this.render(state, callbacks);
        return;
      }
      if (state.runtimeTrace.length <= 1) {
        this.recordSampleSequence(state, callbacks);
        return;
      }
      if (state.runtimeTraceIndex >= state.runtimeTrace.length - 1) {
        this.jumpFrame(state, callbacks, 0);
      }
      state.runtimeReplayTimer = window.setInterval(() => {
        if (state.runtimeTraceIndex >= state.runtimeTrace.length - 1) {
          stopRuntimeReplay(state);
          renderRuntimeMonitor(state, callbacks);
          this.render(state, callbacks);
          return;
        }
        this.jumpFrame(state, callbacks, state.runtimeTraceIndex + 1);
      }, 720);
      renderRuntimeMonitor(state, callbacks);
      this.render(state, callbacks);
    });
    host.querySelector('#orbitResetTraceBtn')?.addEventListener('click', () => {
      syncRuntimeStateSchema(state, true);
      updatePreviewBindings(state, callbacks);
      this.render(state, callbacks);
      showToast('Reset timeline trace');
    });

    this.renderFrameInspector(state, callbacks);
    requestAnimationFrame(() => this.applyCameraAndArcs());
  }
}

const orbitController = new Orbit3DStageController();

export function renderOrbit3dStage(state: StudioState, callbacks: StudioCallbacks): void {
  orbitController.render(state, callbacks);
}
