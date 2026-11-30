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
import {
  SpatialCameraRig,
  projectOrtho3D,
  quatFromElevAzim,
  quatToCssMatrix3d,
  quatToMat3,
  quatToOrientationAngles,
  transformLocalBoxPoint,
  type Quat,
  type SpatialBox3D
} from './spatial-camera.js';
import { renderViewCubeMarkup, syncViewCubeTransform, wireViewCube } from './view-cube.js';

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

function fmtShortVal(v: unknown): string {
  if (Array.isArray(v)) return `[${v.length}]`;
  if (typeof v === 'string') return v.length > 14 ? `"${v.slice(0, 12)}…"` : JSON.stringify(v);
  return String(v ?? '—');
}

class Orbit3DStageController {
  private frameSpacing = 124;
  private stackLayout: OrbitStackLayout = 'ribbon';
  private frameDisplay: OrbitFrameDisplay = 'live';
  /** User-configurable frame tilt: 0° = Upright Front-Facing Screens (+Z, default), 90° = Horizontal Floor Deck (-Y) */
  private frameTilt = 0;
  /** User-configurable frame yaw/fan angle (-45°..+45°) around vertical Y axis */
  private frameAngle = 0;
  private focusActiveFrame = false;
  private showFlowArcs = true;
  private showInspector = true;

  private placedFrames: PlacedFrame3D[] = [];
  private lastLayoutKey = '';
  private needsAutoFit = true;
  private camera: SpatialCameraRig;

  constructor() {
    const homeQuat = this.getOptimalIsoQuat();
    this.camera = new SpatialCameraRig({
      initial: { quat: homeQuat, zoom: 0.76, panX: 0, panY: 0 },
      homeQuat,
      onUpdate: () => this.applyCameraAndArcs(),
      getFitBoxes: () => this.computeFrameBoxes(),
      getFitPadding: () => ({ top: 54, right: 124, bottom: 64, left: 32 })
    });
  }

  /** Returns a crisp Front-based 3/4 isometric camera angle tailored to Front vs Floor frames & layout. */
  private getOptimalIsoQuat(): Quat {
    if (this.frameTilt < 45) {
      return this.stackLayout === 'zstack' ? quatFromElevAzim(18, -32) : quatFromElevAzim(16, -24);
    }
    return quatFromElevAzim(48, -22);
  }

  private computeFrameBoxes(): SpatialBox3D[] {
    return this.placedFrames.map((f) => ({
      x: f.x,
      y: f.y,
      z: f.z,
      w: f.w,
      h: f.h,
      depth: this.frameDisplay === 'exploded' ? 38 : 12,
      rotX: this.frameTilt,
      rotY: this.frameAngle
    }));
  }

  private frameActiveSlab(activeIdx: number, animate = true): void {
    const active = this.placedFrames.find((f) => f.idx === activeIdx);
    if (!active) {
      this.camera.fitToView({ animate });
      return;
    }
    const prev = this.placedFrames.find((f) => f.idx === activeIdx - 1);
    const boxes: SpatialBox3D[] = [
      {
        x: active.x,
        y: active.y,
        z: active.z,
        w: active.w * 1.15,
        h: active.h * 1.15,
        depth: 36,
        rotX: this.frameTilt,
        rotY: this.frameAngle
      }
    ];
    if (prev) {
      boxes.push({
        x: prev.x,
        y: prev.y,
        z: prev.z,
        w: prev.w,
        h: prev.h,
        depth: 24,
        rotX: this.frameTilt,
        rotY: this.frameAngle
      });
    }
    this.camera.fitToView({ animate, boxes });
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
    this.needsAutoFit = true;
    this.render(state, callbacks);
  }

  private recordSampleSequence(state: StudioState, callbacks: StudioCallbacks): void {
    const graph = toRuntimeGraph(state);
    const actions = getNodesByKind(graph.nodes, 'action');
    if (!actions.length) {
      showToast('No Action nodes in active module to record');
      return;
    }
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
    this.needsAutoFit = true;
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
    if (rect.width < 10 || rect.height < 10) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const cam = this.camera.cam;
    const mat = quatToMat3(cam.quat);
    const mat3dCss = quatToCssMatrix3d(cam.quat);

    world.style.transform = `translate(${(cx + cam.panX).toFixed(1)}px, ${(cy + cam.panY).toFixed(1)}px) scale(${cam.zoom.toFixed(4)}) ${mat3dCss}`;
    if (gizmo) {
      gizmo.style.transform = mat3dCss;
    }
    syncViewCubeTransform('orbit', cam.quat);

    const zoomLbl = document.getElementById('orbitZoomLbl');
    if (zoomLbl) zoomLbl.textContent = `${Math.round(cam.zoom * 100)}%`;
    const angLbl = document.getElementById('orbitAngleLbl');
    if (angLbl) {
      const { elev, azimuth, roll } = quatToOrientationAngles(cam.quat);
      angLbl.textContent = roll !== 0 ? `${elev}° / ${azimuth}° / ↻${roll}°` : `${elev}° / ${azimuth}°`;
    }

    svg.setAttribute('viewBox', `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);
    if (!this.showFlowArcs || this.placedFrames.length < 2) {
      svg.innerHTML = '';
      return;
    }

    const activeIdx = Number(world.dataset.activeIdx ?? 0);
    const pieces: string[] = [];

    const frameAnchor = (f: PlacedFrame3D, lx: number, ly: number, lz: number) => {
      const wp = transformLocalBoxPoint(f.x, f.y, f.z, lx, ly, lz, this.frameTilt, this.frameAngle);
      return projectOrtho3D(wp.x, wp.y, wp.z, cam, cx, cy, mat);
    };

    for (let i = 1; i < this.placedFrames.length; i++) {
      const prev = this.placedFrames[i - 1];
      const curr = this.placedFrames[i];
      const isFocusedTransition = i === activeIdx || i - 1 === activeIdx;
      const baseOpacity = this.focusActiveFrame ? (isFocusedTransition ? 0.96 : 0.18) : isFocusedTransition ? 0.98 : 0.62;

      const pFrom = frameAnchor(prev, prev.w * 0.36, -prev.h * 0.34, 8);
      const pTo = frameAnchor(curr, -curr.w * 0.36, -curr.h * 0.34, 8);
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

      const diffs = curr.entry.diff.slice(0, 3);
      diffs.forEach((d, dIdx) => {
        const yOff = (dIdx - (diffs.length - 1) / 2) * 26 + 8;
        const s1 = frameAnchor(prev, prev.w * 0.44, yOff, 4);
        const s2 = frameAnchor(curr, -curr.w * 0.44, yOff, 4);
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

      const prevComp = prev.entry.computed || {};
      const currComp = curr.entry.computed || {};
      const changedComps = Object.keys(currComp).filter((k) => JSON.stringify(prevComp[k]) !== JSON.stringify(currComp[k]));
      if (changedComps.length > 0) {
        const c1 = frameAnchor(prev, prev.w * 0.25, prev.h * 0.42, 4);
        const c2 = frameAnchor(curr, -curr.w * 0.25, curr.h * 0.42, 4);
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
          <button type="button" class="btn btn-sm" id="orbitCenterCurBtn" title="Center 3D camera on this frame">◎ Frame</button>
          <button type="button" class="btn btn-sm btn-cyan" id="orbitExplodeFrameBtn">❖ Explode</button>
          ${entry.sourceNodeId ? `<button type="button" class="btn btn-sm" id="orbitFocusSrcBtn">◈ Source</button>` : ''}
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

    body.querySelector('#orbitCenterCurBtn')?.addEventListener('click', () => {
      this.frameActiveSlab(curIdx, true);
    });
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
    const host = document.getElementById('orbit3dStage');
    if (!host || host.hidden) return;

    const graph = toRuntimeGraph(state);
    const actions = getNodesByKind(graph.nodes, 'action');
    const trace = state.runtimeTrace;
    const maxIdx = Math.max(0, trace.length - 1);
    const curIdx = Math.max(0, Math.min(maxIdx, state.runtimeTraceIndex));
    const isPlaying = state.runtimeReplayTimer !== null;

    const layoutKey = `${state.activeModuleId}:${this.stackLayout}:${this.frameDisplay}:${trace.length}`;
    if (this.lastLayoutKey !== layoutKey) {
      this.lastLayoutKey = layoutKey;
      this.needsAutoFit = true;
    }

    const maxVisible = 14;
    const startWindow =
      trace.length <= maxVisible
        ? 0
        : Math.max(0, Math.min(trace.length - maxVisible, curIdx - Math.floor(maxVisible / 2)));
    const visibleSlice = trace.slice(startWindow, startWindow + maxVisible);

    const cardW = this.frameDisplay === 'compact' ? 228 : 278;
    const cardH = this.frameDisplay === 'compact' ? 122 : 206;

    const isFrontMode = this.frameTilt < 45;
    const rawFrames = visibleSlice.map((entry, localIdx) => {
      const globalIdx = startWindow + localIdx;
      const centered = localIdx - (visibleSlice.length - 1) / 2;
      const focusBoost = this.focusActiveFrame && globalIdx === curIdx ? 28 : 0;
      if (isFrontMode) {
        if (this.stackLayout === 'zstack') {
          // Clean front-to-back Time Machine Depth Stack along +Z (newest frame closest to FRONT viewer)
          return {
            idx: globalIdx,
            entry,
            x: 0,
            y: -focusBoost * 0.45,
            rawZ: centered * (this.frameSpacing * 1.15),
            w: cardW,
            h: cardH
          };
        }
        // Clean aligned horizontal Front-Facing 3D Screen Gallery along +X
        return {
          idx: globalIdx,
          entry,
          x: centered * (cardW + this.frameSpacing * 0.48),
          y: 0,
          rawZ: focusBoost,
          w: cardW,
          h: cardH
        };
      }
      // Floor Deck (45°..90°) layouts facing TOP (-Y)
      if (this.stackLayout === 'zstack') {
        return {
          idx: globalIdx,
          entry,
          x: 0,
          y: -centered * (this.frameSpacing * 0.85) - focusBoost,
          rawZ: 0,
          w: cardW,
          h: cardH
        };
      }
      return {
        idx: globalIdx,
        entry,
        x: centered * (cardW + this.frameSpacing * 0.42),
        y: -centered * (this.frameSpacing * 0.24) - focusBoost,
        rawZ: 0,
        w: cardW,
        h: cardH
      };
    });

    // Center Z-origin on the stack's depth midpoint so orbiting pivots smoothly around stack center
    const zMin = rawFrames.length ? Math.min(...rawFrames.map((f) => f.rawZ)) : 0;
    const zMax = rawFrames.length ? Math.max(...rawFrames.map((f) => f.rawZ)) : 0;
    const zMid = (zMin + zMax) / 2;
    this.placedFrames = rawFrames.map((f) => ({
      idx: f.idx,
      entry: f.entry,
      x: f.x,
      y: f.y,
      z: f.rawZ - zMid,
      w: f.w,
      h: f.h
    }));

    host.innerHTML = `
      <div class="spatial-toolbar">
        <div class="spatial-tb-group">
          <div class="stage-mode-seg compact" role="group" aria-label="3D Stack Layout">
            <button type="button" class="stage-seg-btn${this.stackLayout === 'ribbon' ? ' active' : ''}" data-orbit-layout="ribbon">⬒ Ribbon</button>
            <button type="button" class="stage-seg-btn${this.stackLayout === 'zstack' ? ' active' : ''}" data-orbit-layout="zstack">☰ Depth Stack</button>
          </div>
          <div class="stage-mode-seg compact" role="group" aria-label="Frame Orientation">
            <button type="button" class="stage-seg-btn${this.frameTilt < 45 ? ' active' : ''}" data-orbit-orient="front" title="Front-Facing Upright App Screens (0°)">▥ Front</button>
            <button type="button" class="stage-seg-btn${this.frameTilt >= 45 ? ' active' : ''}" data-orbit-orient="floor" title="Horizontal Floor Deck Stack (90°)">▤ Floor</button>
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
          <label class="spatial-slider-ctrl" title="Frame Tilt Angle (0° Front ↔ 90° Floor)">
            <span>Tilt</span>
            <input type="range" id="orbitTiltSlider" min="0" max="90" value="${Math.round(this.frameTilt)}" />
            <code id="orbitTiltVal">${Math.round(this.frameTilt)}°</code>
          </label>
          <label class="spatial-slider-ctrl" title="Frame Fan / Yaw Angle (−45° to +45°)">
            <span>Angle</span>
            <input type="range" id="orbitAngleSlider" min="-45" max="45" value="${Math.round(this.frameAngle)}" />
            <code id="orbitFrameAngVal">${Math.round(this.frameAngle)}°</code>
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
          <button type="button" class="hud-btn" data-orbit-cam="iso" title="Clean Isometric View">Iso</button>
          <button type="button" class="hud-btn" data-orbit-cam="front" title="Straight-On Front View">Front</button>
          <button type="button" class="hud-btn" data-orbit-cam="right" title="Side Profile View">Side</button>
          <button type="button" class="hud-btn" data-orbit-cam="top" title="Top-Down View">Top</button>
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

            <!-- AutoCAD-style 3D ViewCube (6 Faces, 12 Edges, 8 Corners + Drag-to-Orbit + Roll) -->
            ${renderViewCubeMarkup('orbit')}

            <!-- Interactive 3D Axis Orientation Gizmo (X=Right, Y=Top, Z=Front) -->
            <div class="spatial-gizmo-wrap" title="Click X/Y/Z axes to snap · Level 360° Turntable Orbit · Alt+Drag Roll · Space+Drag Pan · Double-Click Fit">
              <div class="spatial-gizmo" id="orbit3dAxisGizmo">
                <button type="button" class="axis-btn axis-x" data-orbit-cam="right" title="Right Profile (+X)">X</button>
                <button type="button" class="axis-btn axis-y" data-orbit-cam="top" title="Top Timeline (-Y)">Y</button>
                <button type="button" class="axis-btn axis-z" data-orbit-cam="front" title="Front View (+Z)">Z</button>
              </div>
              <span class="spatial-angle-lbl mono" id="orbitAngleLbl">16° / -24°</span>
            </div>

            <!-- Bottom-Right Ergonomic AutoCAD 3D Camera HUD -->
            <div class="spatial-cam-hud" role="toolbar" aria-label="3D Timeline Camera Controls">
              <button type="button" class="hud-btn${this.camera.toolMode === 'orbit' ? ' active' : ''}" id="orbitModeOrbitBtn" title="Intuitive Level 360° Turntable Orbit (Alt+Drag to Roll)">Orbit</button>
              <button type="button" class="hud-btn${this.camera.toolMode === 'ring' ? ' active' : ''}" id="orbitModeRingBtn" title="AutoCAD 3DFORBIT Ring: Inside = Free Trackball, 4 Handles = Axis Orbit, Outside = Z-Roll">◎ Ring</button>
              <button type="button" class="hud-btn${this.camera.toolMode === 'pan' ? ' active' : ''}" id="orbitModePanBtn" title="Drag to Pan (or hold Space/Shift)">Pan</button>
              <span class="sel-bar-sep"></span>
              <button type="button" class="hud-btn" id="orbitZoomOutBtn" title="Zoom Out (−)">−</button>
              <button type="button" class="hud-btn mono" id="orbitZoomLbl" title="Reset Zoom to 100%">${Math.round(this.camera.cam.zoom * 100)}%</button>
              <button type="button" class="hud-btn" id="orbitZoomInBtn" title="Zoom In (+)">+</button>
              <button type="button" class="hud-btn" id="orbitLevelBtn" title="Level Horizon / Remove Roll (L)">Level</button>
              <button type="button" class="hud-btn" id="orbitFrameActiveBtn" title="Center Camera on Active Timeline Frame">◎</button>
              <button type="button" class="hud-btn" id="orbitFitViewBtn" title="Fit Entire Timeline Stack to Viewport (F or Double-Click)">Fit</button>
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
      const rotYCss = this.frameAngle !== 0 ? ` rotateY(${this.frameAngle}deg)` : '';
      const rotXCss = this.frameTilt !== 0 ? ` rotateX(${this.frameTilt}deg)` : '';
      slab.style.transform = `translate3d(${Math.round(pf.x - pf.w / 2)}px, ${Math.round(pf.y - pf.h / 2)}px, ${Math.round(pf.z)}px)${rotYCss}${rotXCss}`;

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
            // Historical frame snapshot preview
          }
        });
      }

      slab.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.camera.wasDragRecently()) return;
        stopRuntimeReplay(state);
        this.jumpFrame(state, callbacks, pf.idx);
      });

      world.appendChild(slab);
    }

    const vp = host.querySelector<HTMLElement>('#orbit3dViewport')!;
    this.camera.attachViewport(vp);
    wireViewCube('orbit', this.camera);

    // Wire toolbar controls
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stackLayout = (btn.dataset.orbitLayout as OrbitStackLayout) || 'ribbon';
        const isoQ = this.getOptimalIsoQuat();
        this.camera.setHomeQuat(isoQ);
        this.render(state, callbacks);
        requestAnimationFrame(() => this.camera.fitToView({ quat: isoQ, animate: true }));
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-orient]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.frameTilt = btn.dataset.orbitOrient === 'floor' ? 90 : 0;
        const isoQ = this.getOptimalIsoQuat();
        this.camera.setHomeQuat(isoQ);
        this.render(state, callbacks);
        requestAnimationFrame(() => this.camera.fitToView({ quat: isoQ, animate: true }));
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-orbit-disp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.frameDisplay = (btn.dataset.orbitDisp as OrbitFrameDisplay) || 'live';
        this.needsAutoFit = true;
        this.render(state, callbacks);
      });
    });
    const spSlider = host.querySelector<HTMLInputElement>('#orbitSpacingSlider');
    spSlider?.addEventListener('input', () => {
      this.frameSpacing = Number(spSlider.value) || 124;
      this.render(state, callbacks);
    });
    const tiltSlider = host.querySelector<HTMLInputElement>('#orbitTiltSlider');
    tiltSlider?.addEventListener('input', () => {
      this.frameTilt = Number(tiltSlider.value) || 0;
      this.camera.setHomeQuat(this.getOptimalIsoQuat());
      const lbl = host.querySelector('#orbitTiltVal');
      if (lbl) lbl.textContent = `${Math.round(this.frameTilt)}°`;
      this.render(state, callbacks);
    });
    const angSlider = host.querySelector<HTMLInputElement>('#orbitAngleSlider');
    angSlider?.addEventListener('input', () => {
      this.frameAngle = Number(angSlider.value) || 0;
      const lbl = host.querySelector('#orbitFrameAngVal');
      if (lbl) lbl.textContent = `${Math.round(this.frameAngle)}°`;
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
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = btn.dataset.orbitCam;
        if (c === 'iso') this.camera.resetHome(true);
        else if (c === 'front') this.camera.snapToDirection(0, 0, 1, true);
        else if (c === 'side' || c === 'right') this.camera.snapToDirection(1, 0, 0, true);
        else if (c === 'top') this.camera.snapToDirection(0, -1, 0, true);
      });
    });
    host.querySelector('#orbitFocusBtn')?.addEventListener('click', () => {
      this.focusActiveFrame = !this.focusActiveFrame;
      this.render(state, callbacks);
      if (this.focusActiveFrame) {
        requestAnimationFrame(() => this.frameActiveSlab(curIdx, true));
      }
    });
    host.querySelector('#orbitArcsBtn')?.addEventListener('click', () => {
      this.showFlowArcs = !this.showFlowArcs;
      this.render(state, callbacks);
    });
    host.querySelector('#orbitToggleInspBtn')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.needsAutoFit = true;
      this.render(state, callbacks);
    });

    // Bottom-right AutoCAD Camera HUD
    const syncOrbitToolBtns = () => {
      host.querySelector('#orbitModeOrbitBtn')?.classList.toggle('active', this.camera.toolMode === 'orbit');
      host.querySelector('#orbitModeRingBtn')?.classList.toggle('active', this.camera.toolMode === 'ring');
      host.querySelector('#orbitModePanBtn')?.classList.toggle('active', this.camera.toolMode === 'pan');
    };
    host.querySelector('#orbitModeOrbitBtn')?.addEventListener('click', () => {
      this.camera.setToolMode('orbit');
      syncOrbitToolBtns();
    });
    host.querySelector('#orbitModeRingBtn')?.addEventListener('click', () => {
      this.camera.setToolMode(this.camera.toolMode === 'ring' ? 'orbit' : 'ring');
      syncOrbitToolBtns();
    });
    host.querySelector('#orbitModePanBtn')?.addEventListener('click', () => {
      this.camera.setToolMode('pan');
      syncOrbitToolBtns();
    });
    host.querySelector('#orbitZoomOutBtn')?.addEventListener('click', () => this.camera.zoomByFactor(0.84, true));
    host.querySelector('#orbitZoomInBtn')?.addEventListener('click', () => this.camera.zoomByFactor(1.2, true));
    host.querySelector('#orbitZoomLbl')?.addEventListener('click', () => this.camera.animateTo({ zoom: 1 }, 200));
    host.querySelector('#orbitLevelBtn')?.addEventListener('click', () => this.camera.levelHorizon(true));
    host.querySelector('#orbitFrameActiveBtn')?.addEventListener('click', () => this.frameActiveSlab(curIdx, true));
    host.querySelector('#orbitFitViewBtn')?.addEventListener('click', () => this.camera.fitToView({ animate: true }));

    // Synchronized Timeline Transport & Scrubber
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
      this.needsAutoFit = true;
      this.render(state, callbacks);
      showToast('Reset timeline trace');
    });

    this.renderFrameInspector(state, callbacks);
    requestAnimationFrame(() => {
      if (this.needsAutoFit) {
        this.needsAutoFit = false;
        this.camera.fitToView({ animate: false });
      } else {
        this.applyCameraAndArcs();
      }
    });
  }
}

const orbitController = new Orbit3DStageController();

export function renderOrbit3dStage(state: StudioState, callbacks: StudioCallbacks): void {
  orbitController.render(state, callbacks);
}

export function dropModuleOntoOrbit3D(state: StudioState, callbacks: StudioCallbacks, moduleId: string): void {
  callbacks.openModuleTab(moduleId);
  orbitController.render(state, callbacks);
  showToast('Inspecting module timeline in 3D Orbit');
}

export function dropActionOntoOrbit3D(state: StudioState, callbacks: StudioCallbacks, actionNodeId: string): void {
  const graph = toRuntimeGraph(state);
  const act = getNodeById(graph.nodes, actionNodeId);
  if (!act || act.kind !== 'action') return;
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
  orbitController.render(state, callbacks);
  showToast(`Recorded new 3D Orbit slab: Action.${act.name}`);
}
