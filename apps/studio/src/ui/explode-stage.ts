import {
  applyActionToState,
  cloneGraph,
  computeCausalTrace,
  computeWcagContrastX10,
  escapeHtml,
  evaluateFullEnv,
  findModuleInSolution,
  formatContrastRatio,
  getAllModules,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  resolveModuleGraph,
  type GraphNode,
  type LeanUIModule,
  type SpecGraph,
  type ViewNode
} from '@leanui/core';
import {
  recordRuntimeStep,
  toRuntimeGraph,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';
import {
  evaluateModuleSummary,
  getModuleRuntimeState,
  propagateWorkflowEffects,
  renderLiveModuleUi
} from './module-live-renderer.js';
import { renderControlTemplateLiveCard } from './preview-nodes.js';
import { updatePreviewBindings } from './preview.js';

export type ExplodeScope = 'module' | 'solution';

interface CadItem3D {
  id: string;
  partNo: string;
  label: string;
  kind: string;
  planeIndex: 0 | 1 | 2 | 3;
  planeName: string;
  accent: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  subText: string;
  badgeText?: string;
  badgeOk?: boolean;
  sourceNode?: GraphNode;
  sourceModule?: LeanUIModule;
  viewDepth?: number;
}

interface CadLink3D {
  id: string;
  fromId: string;
  toId: string;
  color: string;
  label: string;
  kind: 'state' | 'action' | 'style' | 'hierarchy' | 'flow';
  dashed?: boolean;
}

const PLANE_META = [
  { idx: 0 as const, id: 'state', name: 'L0 · State, Data & Proofs', color: '#3b82f6' },
  { idx: 1 as const, id: 'logic', name: 'L1 · Logic, Actions & Flow', color: '#f59e0b' },
  { idx: 2 as const, id: 'design', name: 'L2 · Design & Templates', color: '#d946ef' },
  { idx: 3 as const, id: 'ui', name: 'L3 · Exploded Live UI Parts', color: '#06b6d4' }
];

function projectIso3D(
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

class ExplodeStageController {
  private scope: ExplodeScope = 'module';
  private explodeFactor = 0.72; // 0..1
  private pitch = 56;
  private yaw = -36;
  private zoom = 0.78;
  private panX = 0;
  private panY = 12;
  private showLeaders = true;
  private showCallouts = true;
  private xrayGlass = true;
  private animateFlow = true;
  private showInspector = true;
  private visiblePlanes = new Set<number>([0, 1, 2, 3]);
  private selectedItemId: string | null = null;
  private hoveredItemId: string | null = null;

  private items: CadItem3D[] = [];
  private links: CadLink3D[] = [];
  private lastState: StudioState | null = null;
  private lastCallbacks: StudioCallbacks | null = null;

  private dragging = false;
  private dragMode: 'orbit' | 'pan' = 'orbit';
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartPitch = 56;
  private dragStartYaw = -36;
  private dragStartPanX = 0;
  private dragStartPanY = 0;
  private pointerBound = false;

  public setScope(scope: ExplodeScope): void {
    this.scope = scope;
    this.selectedItemId = null;
  }

  public getScope(): ExplodeScope {
    return this.scope;
  }

  private bindPointerEvents(): void {
    if (this.pointerBound) return;
    this.pointerBound = true;

    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const stage = document.getElementById('explodeStage');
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
      this.applyCameraAndConnectors();
    });

    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
  }

  private buildModuleCadModel(state: StudioState): { items: CadItem3D[]; links: CadLink3D[] } {
    const graph = toRuntimeGraph(state);
    const env = evaluateFullEnv(graph, state.runtimeState);
    const items: CadItem3D[] = [];
    const links: CadLink3D[] = [];
    const layerGap = 36 + this.explodeFactor * 135;
    const radialSpread = 1 + this.explodeFactor * 0.34;
    let partSeq = 1;
    const nextPart = () => `#${String(partSeq++).padStart(2, '0')}`;

    const plane0Nodes = graph.nodes.filter((n) =>
      ['state', 'collection', 'datasource', 'state_machine', 'invariant', 'proof_rule', 'lean_theorem', 'lean_type', 'lean_def'].includes(n.kind)
    );
    const plane1Nodes = graph.nodes.filter((n) =>
      ['computed', 'predicate', 'action', 'validator', 'data_query', 'effect', 'module_ref', 'subprogram'].includes(n.kind)
    );
    const plane2Nodes = graph.nodes.filter((n) => ['style', 'resource', 'control_template'].includes(n.kind));
    const viewNodes = graph.nodes.filter((n) => n.category === 'view') as ViewNode[];

    // Compute view hierarchy depth so child widgets float slightly above parent cards/containers
    const depthByViewId = new Map<string, number>();
    const roots = getRootViews(graph);
    const walkDepth = (nid: string, d: number, seen = new Set<string>()) => {
      if (seen.has(nid)) return;
      seen.add(nid);
      depthByViewId.set(nid, Math.max(depthByViewId.get(nid) ?? 0, d));
      for (const ch of getViewChildren(graph, nid)) {
        walkDepth(ch.id, d + 1, seen);
      }
    };
    roots.forEach((r) => walkDepth(r.id, 0));

    const placeGrid = (
      nodes: GraphNode[],
      planeIdx: 0 | 1 | 2 | 3,
      w: number,
      h: number,
      colsMax: number,
      makeMeta: (n: GraphNode) => { accent: string; subText: string; badgeText?: string; badgeOk?: boolean; zExtra?: number }
    ) => {
      const cols = Math.max(1, Math.min(colsMax, Math.ceil(Math.sqrt(nodes.length * 1.4))));
      const rows = Math.max(1, Math.ceil(nodes.length / cols));
      const stepX = (w + 26) * radialSpread;
      const stepY = (h + 22) * radialSpread;
      nodes.forEach((n, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = (col - (cols - 1) / 2) * stepX;
        const y = (row - (rows - 1) / 2) * stepY;
        const m = makeMeta(n);
        items.push({
          id: n.id,
          partNo: nextPart(),
          label: n.name,
          kind: n.kind,
          planeIndex: planeIdx,
          planeName: PLANE_META[planeIdx].name,
          accent: m.accent,
          x,
          y,
          z: planeIdx * layerGap + (m.zExtra ?? 0),
          w,
          h,
          subText: m.subText,
          badgeText: m.badgeText,
          badgeOk: m.badgeOk,
          sourceNode: n,
          viewDepth: depthByViewId.get(n.id) ?? 0
        });
      });
    };

    placeGrid(plane0Nodes, 0, 168, 66, 4, (n) => {
      if (n.kind === 'state') {
        const val = state.runtimeState[n.name];
        return { accent: '#3b82f6', subText: `${n.leanType} := ${JSON.stringify(val ?? n.initValue)}`, badgeText: 'STATE' };
      }
      if (n.kind === 'collection' || n.kind === 'datasource') {
        const rows = Array.isArray(state.runtimeState[n.name]) ? (state.runtimeState[n.name] as unknown[]).length : 0;
        return { accent: '#0ea5e9', subText: `${rows} rows`, badgeText: n.kind === 'datasource' ? 'DATA' : 'LIST' };
      }
      if (n.kind === 'invariant' || n.kind === 'proof_rule' || n.kind === 'lean_theorem') {
        const curTrace = state.runtimeTrace[state.runtimeTraceIndex];
        const st = curTrace?.invariants?.find((iv) => iv.id === n.id);
        return {
          accent: '#10b981',
          subText: n.kind === 'lean_theorem' ? n.statement : n.expr,
          badgeText: st ? (st.holds ? '✓ HOLDS' : '✗ FAIL') : '⊢ PROOF',
          badgeOk: st ? st.holds : true
        };
      }
      if (n.kind === 'state_machine') {
        return { accent: '#f59e0b', subText: `Active: ${String(state.runtimeState[n.name] ?? n.initialState)}`, badgeText: 'FSM' };
      }
      return { accent: '#6366f1', subText: n.kind, badgeText: 'LEAN' };
    });

    placeGrid(plane1Nodes, 1, 172, 66, 4, (n) => {
      if (n.kind === 'computed' || n.kind === 'predicate') {
        const val = env[n.name];
        return {
          accent: n.kind === 'predicate' ? '#ec4899' : '#8b5cf6',
          subText: `${n.expr} ⇒ ${JSON.stringify(val)}`,
          badgeText: n.kind === 'predicate' ? 'BOOL' : 'COMP'
        };
      }
      if (n.kind === 'action') {
        return { accent: '#f59e0b', subText: n.expr || 'reducer', badgeText: 'ACTION' };
      }
      return { accent: '#a855f7', subText: n.kind, badgeText: n.kind.toUpperCase() };
    });

    placeGrid(plane2Nodes, 2, 184, 78, 3, (n) => {
      if (n.kind === 'style') {
        const ratio = computeWcagContrastX10(n.fgHex, n.bgHex);
        const ok = ratio >= (n.minContrastX10 || 45);
        return {
          accent: '#e11d48',
          subText: `${n.bgHex} / ${n.fgHex}`,
          badgeText: `WCAG ${formatContrastRatio(ratio)}`,
          badgeOk: ok
        };
      }
      if (n.kind === 'control_template') {
        return {
          accent: '#d946ef',
          subText: `${(n.parts || []).length} parts · ${(n.props || []).length} props`,
          badgeText: 'TEMPLATE'
        };
      }
      if (n.kind === 'resource') {
        return { accent: '#14b8a6', subText: `${(n.locales || []).join(', ')} · ${(n.tokens || []).length} tokens`, badgeText: 'RES' };
      }
      return { accent: '#14b8a6', subText: n.kind, badgeText: 'DESIGN' };
    });

    placeGrid(viewNodes, 3, 182, 82, 4, (n) => {
      const depth = depthByViewId.get(n.id) ?? 0;
      return {
        accent: n.kind === 'button' ? '#f59e0b' : n.kind === 'stat' || n.kind === 'progress' ? '#10b981' : '#06b6d4',
        subText: `Depth ${depth} · <${n.kind}>`,
        badgeText: n.kind.toUpperCase(),
        zExtra: depth * (14 + this.explodeFactor * 26)
      };
    });

    const itemSet = new Set(items.map((it) => it.id));
    graph.edges.forEach((e) => {
      if (!itemSet.has(e.fromNode) || !itemSet.has(e.toNode)) return;
      const fromItem = items.find((i) => i.id === e.fromNode)!;
      const toItem = items.find((i) => i.id === e.toNode)!;
      const isHierarchy = e.fromPort === 'children' || e.toPort === 'parent';
      const isStyle = e.toPort === 'style' || e.toPort === 'template' || e.toPort === 'res';
      const isAction = e.fromPort === 'onClick' || e.toPort === 'trigger' || e.toPort === 'mutate' || fromItem.kind === 'action';
      links.push({
        id: e.id,
        fromId: e.fromNode,
        toId: e.toNode,
        color: isStyle ? '#d946ef' : isAction ? '#f59e0b' : isHierarchy ? '#06b6d4' : '#38bdf8',
        label: `${e.fromPort}→${e.toPort}`,
        kind: isStyle ? 'style' : isAction ? 'action' : isHierarchy ? 'hierarchy' : 'state',
        dashed: fromItem.planeIndex !== toItem.planeIndex
      });
    });

    return { items, links };
  }

  private buildSolutionCadModel(state: StudioState): { items: CadItem3D[]; links: CadLink3D[] } {
    const allMods = getAllModules(state.solution);
    const items: CadItem3D[] = [];
    const links: CadLink3D[] = [];
    const layerGap = 44 + this.explodeFactor * 145;
    const radialSpread = 1 + this.explodeFactor * 0.28;
    let partSeq = 1;
    const nextPart = () => `#${String(partSeq++).padStart(2, '0')}`;

    const vmDataMods = allMods.filter((x) => ['viewmodel', 'data', 'proof'].includes(x.module.kind));
    const designMods = allMods.filter((x) => ['design', 'control_template', 'workflow'].includes(x.module.kind));
    const screenMods = allMods.filter((x) => ['screen', 'component'].includes(x.module.kind));

    const placeMods = (
      mods: Array<{ project: { name: string; color: string }; module: LeanUIModule }>,
      planeIdx: 0 | 2 | 3,
      w: number,
      h: number
    ) => {
      const cols = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(mods.length * 1.4))));
      const rows = Math.max(1, Math.ceil(mods.length / cols));
      const stepX = (w + 28) * radialSpread;
      const stepY = (h + 24) * radialSpread;
      mods.forEach(({ project, module }, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = (col - (cols - 1) / 2) * stepX;
        const y = (row - (rows - 1) / 2) * stepY;
        const g = resolveModuleGraph(state.solution, module.id, module.graph);
        const rt = getModuleRuntimeState(state, module.id, g);
        const summary = evaluateModuleSummary(g, rt);
        items.push({
          id: module.id,
          partNo: nextPart(),
          label: module.name,
          kind: module.kind,
          planeIndex: planeIdx,
          planeName: PLANE_META[planeIdx].name,
          accent: project.color || '#06b6d4',
          x,
          y,
          z: planeIdx * layerGap,
          w,
          h,
          subText: `${project.name} · ${summary.states.length}S / ${summary.actions.length}A / ${g.nodes.length}N`,
          badgeText: summary.allHold ? '✓ OK' : '✗ INV',
          badgeOk: summary.allHold,
          sourceModule: module
        });
      });
    };

    placeMods(vmDataMods, 0, 196, 82);
    placeMods(designMods, 2, 196, 78);
    placeMods(screenMods, 3, 224, 152);

    const itemSet = new Set(items.map((i) => i.id));
    state.solution.workflows.forEach((wf) => {
      if (!itemSet.has(wf.fromModuleId) || !itemSet.has(wf.toModuleId)) return;
      const color =
        wf.kind === 'navigate' ? '#06b6d4' : wf.kind === 'event' ? '#f59e0b' : wf.kind === 'state_sync' ? '#10b981' : '#8b5cf6';
      links.push({
        id: wf.id,
        fromId: wf.fromModuleId,
        toId: wf.toModuleId,
        color,
        label: wf.label || wf.kind,
        kind: 'flow',
        dashed: wf.kind !== 'navigate'
      });
    });

    return { items, links };
  }

  private getHighlightSet(): { nodes: Set<string>; links: Set<string> } | null {
    const activeId = this.hoveredItemId || this.selectedItemId;
    if (!activeId) return null;
    const nodes = new Set<string>([activeId]);
    const links = new Set<string>();

    if (this.scope === 'module' && this.lastState) {
      const trace = computeCausalTrace(this.lastState, [activeId]);
      trace.upstreamNodeIds.forEach((id) => nodes.add(id));
      trace.downstreamNodeIds.forEach((id) => nodes.add(id));
      trace.upstreamEdgeIds.forEach((id) => links.add(id));
      trace.downstreamEdgeIds.forEach((id) => links.add(id));
    } else {
      for (const l of this.links) {
        if (l.fromId === activeId || l.toId === activeId) {
          links.add(l.id);
          nodes.add(l.fromId);
          nodes.add(l.toId);
        }
      }
    }
    return { nodes, links };
  }

  private renderMiniUiWidget(host: HTMLElement, state: StudioState, graph: SpecGraph, node: ViewNode, callbacks: StudioCallbacks): void {
    const env = evaluateFullEnv(graph, state.runtimeState);
    const valEdge = getIncomingEdge(graph.edges, node.id, 'value') || getIncomingEdge(graph.edges, node.id, 'text');
    const valSrc = valEdge ? getNodeById(graph.nodes, valEdge.fromNode) : null;
    const liveVal = valSrc ? env[valSrc.name] : undefined;

    if (node.kind === 'button') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cad-live-btn variant-${node.variant || 'primary'}`;
      btn.textContent = node.label || node.name;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const edge = getOutgoingEdge(graph.edges, node.id, 'onClick');
        const act = edge ? getNodeById(graph.nodes, edge.toNode) : null;
        if (act && act.kind === 'action') {
          const before = cloneGraph(state.runtimeState);
          state.runtimeState = applyActionToState(graph, act, state.runtimeState);
          recordRuntimeStep(state, act.name, before, { sourceNodeId: act.id });
          if (state.activeModuleId) {
            state.moduleRuntimeStates.set(state.activeModuleId, state.runtimeState);
            propagateWorkflowEffects(state, state.activeModuleId, state.runtimeState, act.name);
          }
          updatePreviewBindings(state, callbacks);
          this.render(state, callbacks);
          showToast(`⚡ Dispatched ${act.name} from CAD Explode View`);
        }
      });
      host.appendChild(btn);
      return;
    }

    if (node.kind === 'stat') {
      host.innerHTML = `<div class="cad-live-stat"><span class="k">${escapeHtml(node.label)}</span><strong class="v">${escapeHtml(String(liveVal ?? node.staticValue ?? '0'))}${node.unit ? ` <small>${escapeHtml(node.unit)}</small>` : ''}</strong></div>`;
      return;
    }

    if (node.kind === 'progress') {
      const num = Number(liveVal ?? 50) || 0;
      const pct = Math.max(0, Math.min(100, Math.round((num / Math.max(1, node.max || 100)) * 100)));
      host.innerHTML = `<div class="cad-live-prog"><div class="cad-live-prog-lbl"><span>${escapeHtml(node.label || node.name)}</span><span>${pct}%</span></div><div class="cad-live-prog-bar"><span style="width:${pct}%"></span></div></div>`;
      return;
    }

    if (node.kind === 'text' || node.kind === 'badge' || node.kind === 'alert') {
      const txt =
        node.kind === 'text'
          ? `${node.prefixText || ''}${liveVal !== undefined ? String(liveVal) : node.staticText || node.name}${node.suffixText || ''}`
          : node.kind === 'badge'
            ? node.label || String(liveVal ?? 'Badge')
            : node.title || node.staticText || 'Alert';
      host.innerHTML = `<div class="cad-live-text">${escapeHtml(txt)}</div>`;
      return;
    }

    if (node.kind === 'card' || node.kind === 'container' || node.kind === 'grid') {
      const title = node.kind === 'card' ? node.title || node.name : `<${node.kind}> ${node.name}`;
      const childCount = getViewChildren(graph, node.id).length;
      host.innerHTML = `<div class="cad-live-container"><span>${escapeHtml(title)}</span><small>${childCount} child part${childCount === 1 ? '' : 's'}</small></div>`;
      return;
    }

    if (node.kind === 'input' || node.kind === 'slider') {
      host.innerHTML = `<div class="cad-live-input"><span>${escapeHtml(node.label || node.name)}</span><code>${escapeHtml(String(liveVal ?? '—'))}</code></div>`;
      return;
    }

    host.innerHTML = `<div class="cad-live-text">&lt;${escapeHtml(node.kind)}&gt; ${escapeHtml(node.name)}</div>`;
  }

  private applyCameraAndConnectors(): void {
    const vp = document.getElementById('explodeViewport');
    const world = document.getElementById('explodeWorld');
    const svg = document.getElementById('explodeSvgOverlay') as SVGSVGElement | null;
    const gizmo = document.getElementById('explodeAxisGizmo');
    if (!vp || !world || !svg) return;

    const rect = vp.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;

    world.style.transform = `translate(${cx + this.panX}px, ${cy + this.panY}px) scale(${this.zoom}) rotateX(${this.pitch}deg) rotateZ(${this.yaw}deg)`;

    // Update axis triad orientation
    if (gizmo) {
      gizmo.style.transform = `rotateX(${this.pitch}deg) rotateZ(${this.yaw}deg)`;
    }

    // Update SVG 3D-projected CAD leader lines & animated flow conduits
    svg.setAttribute('viewBox', `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);
    const cam = { pitch: this.pitch, yaw: this.yaw, zoom: this.zoom, panX: this.panX, panY: this.panY, cx, cy };
    const itemMap = new Map(this.items.map((it) => [it.id, it]));
    const hl = this.getHighlightSet();

    const parts: string[] = [];
    if (this.showLeaders) {
      for (const link of this.links) {
        const a = itemMap.get(link.fromId);
        const b = itemMap.get(link.toId);
        if (!a || !b) continue;
        if (!this.visiblePlanes.has(a.planeIndex) || !this.visiblePlanes.has(b.planeIndex)) continue;

        const p1 = projectIso3D(a.x, a.y, a.z, cam);
        const p2 = projectIso3D(b.x, b.y, b.z, cam);
        const isHighlighted = hl ? hl.links.has(link.id) || (hl.nodes.has(a.id) && hl.nodes.has(b.id)) : false;
        const opacity = hl ? (isHighlighted ? 0.96 : 0.14) : a.planeIndex !== b.planeIndex ? 0.65 : 0.42;
        const strokeW = isHighlighted ? 2.6 : a.planeIndex !== b.planeIndex ? 1.65 : 1.25;

        const mx = (p1.sx + p2.sx) / 2;
        const my = (p1.sy + p2.sy) / 2 - (a.planeIndex !== b.planeIndex ? 14 : 8);
        const cls = `cad-link-path${this.animateFlow && (isHighlighted || a.planeIndex !== b.planeIndex) ? ' animated' : ''}`;
        const dash = link.dashed ? '6 4' : '';
        parts.push(
          `<path class="${cls}" d="M ${p1.sx.toFixed(1)} ${p1.sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.sx.toFixed(1)} ${p2.sy.toFixed(1)}" stroke="${link.color}" stroke-width="${strokeW}" stroke-opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''} fill="none" />`
        );
        parts.push(
          `<circle cx="${p1.sx.toFixed(1)}" cy="${p1.sy.toFixed(1)}" r="${isHighlighted ? 3.5 : 2.2}" fill="${link.color}" fill-opacity="${opacity}" />`
        );
        parts.push(
          `<circle cx="${p2.sx.toFixed(1)}" cy="${p2.sy.toFixed(1)}" r="${isHighlighted ? 4 : 2.6}" fill="${link.color}" fill-opacity="${opacity}" />`
        );
      }
    }
    svg.innerHTML = parts.join('');

    // Apply causal highlight/dim classes onto 3D cards
    world.querySelectorAll<HTMLElement>('[data-cad-item]').forEach((el) => {
      const id = el.dataset.cadItem!;
      el.classList.toggle('selected', id === this.selectedItemId);
      el.classList.toggle('cad-hl', Boolean(hl && hl.nodes.has(id)));
      el.classList.toggle('cad-dim', Boolean(hl && !hl.nodes.has(id)));
    });
  }

  private renderBomInspector(state: StudioState, callbacks: StudioCallbacks): void {
    const bom = document.getElementById('explodeBomBody');
    if (!bom) return;

    const selected = this.items.find((i) => i.id === this.selectedItemId) ?? null;
    let detailHtml = '';
    if (selected) {
      const incoming = this.links.filter((l) => l.toId === selected.id);
      const outgoing = this.links.filter((l) => l.fromId === selected.id);
      const byId = new Map(this.items.map((i) => [i.id, i]));
      detailHtml = `
        <div class="cad-sel-card">
          <div class="cad-sel-head">
            <span class="cad-part-tag">${selected.partNo}</span>
            <strong>${escapeHtml(selected.label)}</strong>
            <span class="cad-kind-pill">${escapeHtml(selected.kind)}</span>
          </div>
          <div class="cad-sel-meta">${escapeHtml(selected.planeName)} · Z=${Math.round(selected.z)}px</div>
          <div class="cad-sel-sub mono">${escapeHtml(selected.subText)}</div>
          <div class="cad-sel-io">
            <div><span class="k">Driven By (${incoming.length}):</span> ${incoming.map((l) => `<code>${escapeHtml(byId.get(l.fromId)?.label || l.fromId)}</code>`).join(', ') || '<span class="muted">root / source</span>'}</div>
            <div><span class="k">Drives (${outgoing.length}):</span> ${outgoing.map((l) => `<code>${escapeHtml(byId.get(l.toId)?.label || l.toId)}</code>`).join(', ') || '<span class="muted">leaf output</span>'}</div>
          </div>
          <div class="cad-sel-acts">
            ${
              selected.sourceNode
                ? `<button type="button" class="btn btn-sm btn-cyan" id="cadFocusGraphBtn">◈ Graph</button>
                   <button type="button" class="btn btn-sm" id="cadJumpLeanBtn">λ Lean</button>`
                : selected.sourceModule
                  ? `<button type="button" class="btn btn-sm btn-cyan" id="cadOpenModBtn">↗ Open Module</button>`
                  : ''
            }
            <button type="button" class="btn btn-sm" id="cadClearSelBtn">Clear</button>
          </div>
        </div>
      `;
    }

    const grouped = PLANE_META.map((plane) => {
      const planeItems = this.items.filter((i) => i.planeIndex === plane.idx);
      if (!planeItems.length) return '';
      return `
        <div class="cad-bom-group">
          <div class="cad-bom-grp-hdr">
            <span class="cad-dot" style="background:${plane.color}"></span>
            <span>${escapeHtml(plane.name)}</span>
            <span class="cad-cnt">${planeItems.length}</span>
          </div>
          <div class="cad-bom-items">
            ${planeItems
              .map(
                (it) => `
                <button type="button" class="cad-bom-row${it.id === this.selectedItemId ? ' active' : ''}" data-bom-select="${escapeHtml(it.id)}">
                  <span class="cad-part-tag">${it.partNo}</span>
                  <span class="cad-bom-name">${escapeHtml(it.label)}</span>
                  <span class="cad-bom-kind">${escapeHtml(it.kind)}</span>
                </button>`
              )
              .join('')}
          </div>
        </div>
      `;
    }).join('');

    bom.innerHTML = detailHtml + grouped;

    bom.querySelectorAll<HTMLButtonElement>('[data-bom-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.bomSelect!;
        this.selectedItemId = this.selectedItemId === id ? null : id;
        this.applyCameraAndConnectors();
        this.renderBomInspector(state, callbacks);
      });
    });
    document.getElementById('cadFocusGraphBtn')?.addEventListener('click', () => {
      if (!selected?.sourceNode) return;
      callbacks.setCenterStageMode('graph');
      callbacks.focusNodeEverywhere(selected.sourceNode.id, { pan: true, focusInspector: true });
    });
    document.getElementById('cadJumpLeanBtn')?.addEventListener('click', () => {
      if (selected?.sourceNode) callbacks.jumpToCode('lean', selected.sourceNode.id);
    });
    document.getElementById('cadOpenModBtn')?.addEventListener('click', () => {
      if (selected?.sourceModule) {
        callbacks.openModuleTab(selected.sourceModule.id);
        callbacks.setCenterStageMode('graph');
      }
    });
    document.getElementById('cadClearSelBtn')?.addEventListener('click', () => {
      this.selectedItemId = null;
      this.applyCameraAndConnectors();
      this.renderBomInspector(state, callbacks);
    });
  }

  public render(state: StudioState, callbacks: StudioCallbacks): void {
    this.lastState = state;
    this.lastCallbacks = callbacks;
    this.bindPointerEvents();

    const host = document.getElementById('explodeStage');
    if (!host || host.hidden) return;

    const model = this.scope === 'solution' ? this.buildSolutionCadModel(state) : this.buildModuleCadModel(state);
    this.items = model.items;
    this.links = model.links;

    const layerGap = this.scope === 'solution' ? 44 + this.explodeFactor * 145 : 36 + this.explodeFactor * 135;
    const activePlanes = PLANE_META.filter((p) => this.items.some((i) => i.planeIndex === p.idx));
    const graph = toRuntimeGraph(state);

    host.innerHTML = `
      <div class="spatial-toolbar">
        <div class="spatial-tb-group">
          <div class="stage-mode-seg compact" role="group" aria-label="CAD Explode Scope">
            <button type="button" class="stage-seg-btn${this.scope === 'module' ? ' active' : ''}" data-cad-scope="module">◈ Module CAD</button>
            <button type="button" class="stage-seg-btn${this.scope === 'solution' ? ' active' : ''}" data-cad-scope="solution">⬡ App Flow CAD</button>
          </div>
          <label class="spatial-slider-ctrl" title="CAD Explode Separation Distance">
            <span>Explode</span>
            <input type="range" id="explodeDistSlider" min="0" max="100" value="${Math.round(this.explodeFactor * 100)}" />
            <code id="explodeDistVal">${Math.round(this.explodeFactor * 100)}%</code>
          </label>
        </div>
        <div class="spatial-tb-group">
          <button type="button" class="hud-btn" data-cad-cam="iso" title="Standard Isometric 56°/-36°">Iso</button>
          <button type="button" class="hud-btn" data-cad-cam="elev" title="High Axonometric">High</button>
          <button type="button" class="hud-btn" data-cad-cam="side" title="Side Cutaway Elevation">Side</button>
          <button type="button" class="hud-btn" data-cad-cam="top" title="Top-Down X-Ray">Top</button>
          <span class="sel-bar-sep"></span>
          <button type="button" class="hud-btn${this.showLeaders ? ' active' : ''}" id="cadToggleLeaders">Beams</button>
          <button type="button" class="hud-btn${this.showCallouts ? ' active' : ''}" id="cadToggleCallouts">#Parts</button>
          <button type="button" class="hud-btn${this.xrayGlass ? ' active' : ''}" id="cadToggleXray">X-Ray</button>
          <button type="button" class="hud-btn${this.showInspector ? ' active' : ''}" id="cadToggleInsp" title="Toggle CAD BOM Inspector">⚙ BOM</button>
          <button type="button" class="btn btn-sm btn-cyan" id="cadToOrbitBtn" title="Switch to 3D Isometric Orbit Timeline Stack">🧊 3D Orbit →</button>
        </div>
      </div>

      <div class="spatial-body">
        <div class="spatial-viewport${this.xrayGlass ? ' xray' : ''}" id="explodeViewport">
          <div class="spatial-hud-pills">
            ${activePlanes
              .map(
                (p) =>
                  `<button type="button" class="cad-layer-chip${this.visiblePlanes.has(p.idx) ? ' active' : ''}" data-cad-layer="${p.idx}" style="--layer-c:${p.color}"><span class="cad-dot" style="background:${p.color}"></span>${escapeHtml(p.name)}</button>`
              )
              .join('')}
          </div>

          <div class="spatial-3d-world" id="explodeWorld">
            ${activePlanes
              .filter((p) => this.visiblePlanes.has(p.idx))
              .map(
                (p) => `
                  <div class="cad-plane" data-plane-idx="${p.idx}" style="--plane-c:${p.color};transform:translate3d(-380px, -250px, ${p.idx * layerGap}px)">
                    <div class="cad-plane-label">${escapeHtml(p.name)}</div>
                  </div>
                `
              )
              .join('')}
          </div>

          <svg class="spatial-svg-overlay" id="explodeSvgOverlay" aria-hidden="true"></svg>

          <div class="spatial-gizmo-wrap" title="Drag viewport to orbit · Shift+Drag pan · Scroll zoom">
            <div class="spatial-gizmo" id="explodeAxisGizmo">
              <span class="axis-x">X</span>
              <span class="axis-y">Y</span>
              <span class="axis-z">Z</span>
            </div>
            <span class="spatial-hint">Drag Orbit · Scroll Zoom · Click Part to Trace</span>
          </div>
        </div>

        <aside class="spatial-inspector scroller"${this.showInspector ? '' : ' hidden'}>
          <div class="spatial-insp-hdr">
            <span>CAD Assembly BOM (${this.items.length} parts · ${this.links.length} flows)</span>
          </div>
          <div id="explodeBomBody" class="spatial-insp-body"></div>
        </aside>
      </div>
    `;

    // Populate 3D CAD item cards into #explodeWorld
    const world = host.querySelector<HTMLElement>('#explodeWorld')!;
    const activeRes = getNodesByKind(state.nodes, 'resource')[0] ?? null;

    for (const item of this.items) {
      if (!this.visiblePlanes.has(item.planeIndex)) continue;
      const card = document.createElement('div');
      card.className = `cad-part-card plane-${item.planeIndex}`;
      card.dataset.cadItem = item.id;
      card.style.setProperty('--part-accent', item.accent);
      card.style.width = `${item.w}px`;
      card.style.minHeight = `${item.h}px`;
      card.style.transform = `translate3d(${Math.round(item.x - item.w / 2)}px, ${Math.round(item.y - item.h / 2)}px, ${Math.round(item.z + 6)}px)`;

      card.innerHTML = `
        <div class="cad-card-head">
          ${this.showCallouts ? `<span class="cad-part-tag">${item.partNo}</span>` : ''}
          <span class="cad-card-title" title="${escapeHtml(item.label)}">${escapeHtml(item.label)}</span>
          ${item.badgeText ? `<span class="cad-card-badge${item.badgeOk === false ? ' err' : ''}">${escapeHtml(item.badgeText)}</span>` : ''}
        </div>
        <div class="cad-card-body"></div>
      `;

      const body = card.querySelector<HTMLElement>('.cad-card-body')!;
      if (this.scope === 'module' && item.sourceNode) {
        if (item.sourceNode.category === 'view') {
          this.renderMiniUiWidget(body, state, graph, item.sourceNode as ViewNode, callbacks);
        } else if (item.sourceNode.kind === 'control_template') {
          const mini = document.createElement('div');
          mini.className = 'cad-tpl-mini';
          renderControlTemplateLiveCard(mini, item.sourceNode, { bundle: activeRes, showSlotSample: false });
          body.appendChild(mini);
        } else if (item.sourceNode.kind === 'style') {
          body.innerHTML = `<div class="cad-swatch-row"><span class="cad-swatch" style="background:${escapeHtml(item.sourceNode.bgHex)};color:${escapeHtml(item.sourceNode.fgHex)};border-color:${escapeHtml(item.sourceNode.borderHex)}">Aa</span><span class="mono">${escapeHtml(item.subText)}</span></div>`;
        } else {
          body.innerHTML = `<div class="cad-card-sub mono">${escapeHtml(item.subText)}</div>`;
        }
      } else if (this.scope === 'solution' && item.sourceModule) {
        if (item.planeIndex === 3) {
          const liveBox = document.createElement('div');
          liveBox.className = 'cad-screen-mini';
          const modGraph = resolveModuleGraph(state.solution, item.sourceModule.id, item.sourceModule.graph);
          const rt = getModuleRuntimeState(state, item.sourceModule.id, modGraph);
          renderLiveModuleUi({
            mountEl: liveBox,
            graph: modGraph,
            rtState: rt,
            locale: state.previewLocale,
            onStateMutated: (nextState, actionName) => {
              state.moduleRuntimeStates.set(item.sourceModule!.id, nextState);
              if (item.sourceModule!.id === state.activeModuleId) {
                const before = cloneGraph(state.runtimeState);
                state.runtimeState = nextState;
                recordRuntimeStep(state, actionName, before);
                updatePreviewBindings(state, callbacks);
              }
              propagateWorkflowEffects(state, item.sourceModule!.id, nextState, actionName);
              this.render(state, callbacks);
            }
          });
          body.appendChild(liveBox);
        } else {
          body.innerHTML = `<div class="cad-card-sub mono">${escapeHtml(item.subText)}</div>`;
        }
      }

      card.addEventListener('pointerenter', () => {
        this.hoveredItemId = item.id;
        this.applyCameraAndConnectors();
      });
      card.addEventListener('pointerleave', () => {
        if (this.hoveredItemId === item.id) {
          this.hoveredItemId = null;
          this.applyCameraAndConnectors();
        }
      });
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedItemId = this.selectedItemId === item.id ? null : item.id;
        this.applyCameraAndConnectors();
        this.renderBomInspector(state, callbacks);
      });

      world.appendChild(card);
    }

    // Wire viewport orbit & zoom controls
    const vp = host.querySelector<HTMLElement>('#explodeViewport')!;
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
        this.zoom = Math.max(0.35, Math.min(1.85, this.zoom * factor));
        this.applyCameraAndConnectors();
      },
      { passive: false }
    );

    // Wire toolbar controls
    host.querySelectorAll<HTMLButtonElement>('[data-cad-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.scope = (btn.dataset.cadScope as ExplodeScope) || 'module';
        this.selectedItemId = null;
        this.render(state, callbacks);
      });
    });

    const slider = host.querySelector<HTMLInputElement>('#explodeDistSlider');
    slider?.addEventListener('input', () => {
      this.explodeFactor = Number(slider.value) / 100;
      const lbl = host.querySelector('#explodeDistVal');
      if (lbl) lbl.textContent = `${slider.value}%`;
      this.render(state, callbacks);
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cad-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.cadCam;
        if (preset === 'iso') {
          this.pitch = 56;
          this.yaw = -36;
          this.zoom = 0.78;
          this.panX = 0;
          this.panY = 12;
        } else if (preset === 'elev') {
          this.pitch = 68;
          this.yaw = -24;
          this.zoom = 0.74;
        } else if (preset === 'side') {
          this.pitch = 80;
          this.yaw = -4;
          this.zoom = 0.76;
        } else if (preset === 'top') {
          this.pitch = 14;
          this.yaw = 0;
          this.zoom = 0.82;
        }
        this.applyCameraAndConnectors();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cad-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cadLayer);
        if (this.visiblePlanes.has(idx)) {
          if (this.visiblePlanes.size > 1) this.visiblePlanes.delete(idx);
        } else {
          this.visiblePlanes.add(idx);
        }
        this.render(state, callbacks);
      });
    });

    host.querySelector('#cadToggleLeaders')?.addEventListener('click', () => {
      this.showLeaders = !this.showLeaders;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToggleCallouts')?.addEventListener('click', () => {
      this.showCallouts = !this.showCallouts;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToggleXray')?.addEventListener('click', () => {
      this.xrayGlass = !this.xrayGlass;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToggleInsp')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.render(state, callbacks);
    });
    host.querySelector('#cadToOrbitBtn')?.addEventListener('click', () => {
      callbacks.setCenterStageMode('orbit3d');
    });

    this.renderBomInspector(state, callbacks);
    requestAnimationFrame(() => this.applyCameraAndConnectors());
  }
}

const explodeController = new ExplodeStageController();

export function setExplodeScope(scope: ExplodeScope): void {
  explodeController.setScope(scope);
}

export function renderExplodeStage(state: StudioState, callbacks: StudioCallbacks): void {
  explodeController.render(state, callbacks);
}
