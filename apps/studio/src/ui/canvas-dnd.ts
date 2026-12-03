import {
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  createDefaultNode,
  distanceToPolyline,
  distanceToWirePath,
  escapeHtml,
  extractModuleExports,
  findModuleInSolution,
  findWireInsertPlan,
  findBestAutoConnect,
  getNodeById,
  getNodePorts,
  snapCoord,
  type AutoConnectSuggestion,
  type GraphEdge,
  type GraphNode,
  type GroupNode,
  type NodeKind,
  type RoutedEdge,
  type WireInsertPlan,
  type WireRoutingMode
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl } from './dom.js';
import { renderNodeKindIcon } from './icons.js';
import { initUniversalStudioDragDrop } from './studio-dnd.js';

export interface CanvasGeometryHelpers {
  clientToWorld: (state: StudioState, clientX: number, clientY: number) => { x: number; y: number };
  getPortWorldCoords: (
    state: StudioState,
    nodeId: string,
    portId: string,
    dir: 'in' | 'out'
  ) => { x: number; y: number } | null;
  getRoutedEdge?: (edgeId: string) => RoutedEdge | null;
  makeBezierPath: (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    lod?: 0 | 1 | 2,
    mode?: WireRoutingMode
  ) => string;
  applyCanvasTransform: (state: StudioState, callbacks?: StudioCallbacks) => void;
}

export interface WireHitResult {
  edge: GraphEdge;
  distance: number;
  closestX: number;
  closestY: number;
}

export interface DragDropFeedback {
  mode: 'free' | 'split' | 'tap' | 'autoconnect' | 'incompatible';
  candidateNode: GraphNode;
  hoveredEdge: GraphEdge | null;
  wirePlan: WireInsertPlan | null;
  autoConnects: AutoConnectSuggestion[];
  targetGroup: GroupNode | null;
  statusLabel: string;
}

const EDGE_AUTOPAN_MARGIN = 38;
const EDGE_AUTOPAN_MAX_SPEED = 14;

/** Approximate world coordinates of a port on a candidate (not-yet-mounted or moving) node card. */
export function approxCandidatePortCoords(
  node: GraphNode,
  portId: string,
  dir: 'in' | 'out'
): { x: number; y: number } {
  if (node.kind === 'reroute') {
    return { x: node.x + (dir === 'out' ? 28 : 4), y: node.y + 16 };
  }
  const ports = getNodePorts(node);
  const list = dir === 'out' ? ports.outputs : ports.inputs;
  const idx = Math.max(0, list.findIndex((p) => p.id === portId));
  return {
    x: node.x + (dir === 'out' ? NODE_CARD_WIDTH : 0),
    y: node.y + 68 + idx * 20
  };
}

/** Find the closest existing wire to a world point `(worldX, worldY)` along its true obstacle-avoiding routed geometry. */
export function findClosestWireToPoint(
  state: StudioState,
  worldX: number,
  worldY: number,
  thresholdWorld: number,
  excludeNodeIds: Set<string>,
  getPortCoords: CanvasGeometryHelpers['getPortWorldCoords'],
  getRoutedEdge?: CanvasGeometryHelpers['getRoutedEdge']
): WireHitResult | null {
  let best: WireHitResult | null = null;
  for (const edge of state.edges) {
    if (excludeNodeIds.has(edge.fromNode) || excludeNodeIds.has(edge.toNode)) continue;

    // Prefer exact cached obstacle-avoiding routed polyline when available!
    const routed = getRoutedEdge?.(edge.id);
    if (routed && routed.points.length >= 2) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const pt of routed.points) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      if (
        worldX < minX - thresholdWorld ||
        worldX > maxX + thresholdWorld ||
        worldY < minY - thresholdWorld ||
        worldY > maxY + thresholdWorld
      ) {
        continue;
      }
      const hit = distanceToPolyline(worldX, worldY, routed.points);
      if (hit.distance <= thresholdWorld && (!best || hit.distance < best.distance)) {
        best = {
          edge,
          distance: hit.distance,
          closestX: hit.closestX,
          closestY: hit.closestY
        };
      }
      continue;
    }

    const p1 = getPortCoords(state, edge.fromNode, edge.fromPort, 'out');
    const p2 = getPortCoords(state, edge.toNode, edge.toPort, 'in');
    if (!p1 || !p2) continue;

    // Fast AABB reject before curve sampling
    const pad = thresholdWorld + 72;
    const minX = Math.min(p1.x, p2.x) - pad;
    const maxX = Math.max(p1.x, p2.x) + pad;
    const minY = Math.min(p1.y, p2.y) - pad;
    const maxY = Math.max(p1.y, p2.y) + pad;
    if (worldX < minX || worldX > maxX || worldY < minY || worldY > maxY) continue;

    const hit = distanceToWirePath(worldX, worldY, p1.x, p1.y, p2.x, p2.y, state.wireRoutingMode);
    if (hit.distance <= thresholdWorld && (!best || hit.distance < best.distance)) {
      best = {
        edge,
        distance: hit.distance,
        closestX: hit.closestX,
        closestY: hit.closestY
      };
    }
  }
  return best;
}

/** Find an expanded Group frame containing `(worldX, worldY)`. */
function findTargetGroup(state: StudioState, worldX: number, worldY: number, excludeId?: string): GroupNode | null {
  for (let i = state.nodes.length - 1; i >= 0; i--) {
    const n = state.nodes[i];
    if (n.kind !== 'group' || n.collapsed || n.id === excludeId) continue;
    if (worldX >= n.x && worldX <= n.x + n.width && worldY >= n.y && worldY <= n.y + n.height) {
      return n;
    }
  }
  return null;
}

/**
 * Evaluate live drop/drag feedback for a candidate node (either dragged from Palette or an existing node on Canvas).
 */
export function evaluateDropFeedback(
  state: StudioState,
  candidateNode: GraphNode,
  opts: {
    pointerWorldX: number;
    pointerWorldY: number;
    allowAutoConnect: boolean;
    altSuppress: boolean;
    excludeNodeIds?: Set<string>;
    getPortCoords: CanvasGeometryHelpers['getPortWorldCoords'];
    getRoutedEdge?: CanvasGeometryHelpers['getRoutedEdge'];
  }
): DragDropFeedback {
  const exclude = opts.excludeNodeIds ?? new Set<string>([candidateNode.id]);
  const targetGroup =
    candidateNode.kind !== 'group'
      ? findTargetGroup(state, opts.pointerWorldX, opts.pointerWorldY, candidateNode.id)
      : null;

  const coordText = `(${Math.round(candidateNode.x)}, ${Math.round(candidateNode.y)})`;
  if (opts.altSuppress || candidateNode.kind === 'group') {
    return {
      mode: 'free',
      candidateNode,
      hoveredEdge: null,
      wirePlan: null,
      autoConnects: [],
      targetGroup,
      statusLabel: opts.altSuppress
        ? `Free place ${coordText} (Alt)`
        : targetGroup
          ? `⊞ Place in '${targetGroup.name}'`
          : `Place at ${coordText}`
    };
  }

  // 1. Check direct wire intersection (sample against both pointer position and card center)
  const cardW = candidateNode.kind === 'reroute' ? 32 : NODE_CARD_WIDTH;
  const cardH = candidateNode.kind === 'reroute' ? 32 : NODE_CARD_HEIGHT;
  const centerX = candidateNode.x + cardW / 2;
  const centerY = candidateNode.y + cardH / 2;
  const thresholdWorld = Math.max(22, Math.min(54, 30 / Math.max(0.25, state.zoom)));

  const hitPtr = findClosestWireToPoint(
    state,
    opts.pointerWorldX,
    opts.pointerWorldY,
    thresholdWorld,
    exclude,
    opts.getPortCoords,
    opts.getRoutedEdge
  );
  const hitCtr =
    hitPtr ??
    findClosestWireToPoint(
      state,
      centerX,
      centerY,
      thresholdWorld * 0.9,
      exclude,
      opts.getPortCoords,
      opts.getRoutedEdge
    );

  if (hitCtr) {
    const plan = findWireInsertPlan(state, hitCtr.edge, candidateNode);
    const srcNode = getNodeById(state.nodes, hitCtr.edge.fromNode);
    const dstNode = getNodeById(state.nodes, hitCtr.edge.toNode);
    if (plan && plan.mode === 'split') {
      return {
        mode: 'split',
        candidateNode,
        hoveredEdge: hitCtr.edge,
        wirePlan: plan,
        autoConnects: [],
        targetGroup,
        statusLabel: `✂ Split wire: ${srcNode?.name || '?'}.${plan.fromPortId} → ${plan.inPortId}/${plan.outPortId} → ${dstNode?.name || '?'}`
      };
    }
    if (plan && plan.mode === 'tap') {
      return {
        mode: 'tap',
        candidateNode,
        hoveredEdge: hitCtr.edge,
        wirePlan: plan,
        autoConnects: [],
        targetGroup,
        statusLabel: `⑂ Tap wire: ${srcNode?.name || '?'}.${plan.fromPortId} → .${plan.inPortId}`
      };
    }
    return {
      mode: 'incompatible',
      candidateNode,
      hoveredEdge: hitCtr.edge,
      wirePlan: null,
      autoConnects: [],
      targetGroup,
      statusLabel: `⊘ Wire type incompatible — release to place freely`
    };
  }

  // 2. Magnetic Auto-Connect to nearby compatible ports (for new palette/explorer drops)
  if (opts.allowAutoConnect) {
    const suggestions = findBestAutoConnect(state, candidateNode, {
      maxDistance: 280,
      maxConnections: 2,
      selectedIds: state.selectedNodeIds
    });
    if (suggestions.length > 0) {
      const summary = suggestions
        .map((s) =>
          s.direction === 'incoming'
            ? `${s.existingNodeName}.${s.existingPortId} → .${s.candidatePortId}`
            : `.${s.candidatePortId} → ${s.existingNodeName}.${s.existingPortId}`
        )
        .join(' + ');
      return {
        mode: 'autoconnect',
        candidateNode,
        hoveredEdge: null,
        wirePlan: null,
        autoConnects: suggestions,
        targetGroup,
        statusLabel: `⚡ Auto-connect: ${summary}`
      };
    }
  }

  return {
    mode: 'free',
    candidateNode,
    hoveredEdge: null,
    wirePlan: null,
    autoConnects: [],
    targetGroup,
    statusLabel: targetGroup ? `⊞ Place in '${targetGroup.name}' ${coordText}` : `Place at ${coordText}`
  };
}

/** Clear all SVG drop preview wires and DOM highlight classes cleanly. */
export function clearDropFeedback(): void {
  const layer = document.getElementById('dropPreviewLayer');
  if (layer) layer.innerHTML = '';
  document
    .querySelectorAll('.drop-target-split, .drop-target-tap, .drop-target-incompatible, .drop-snap-target, .group-drop-target')
    .forEach((el) => {
      el.classList.remove(
        'drop-target-split',
        'drop-target-tap',
        'drop-target-incompatible',
        'drop-snap-target',
        'group-drop-target'
      );
    });
}

function appendPreviewWireSvg(
  layer: Element,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  label: string,
  mode: WireRoutingMode,
  makePath: CanvasGeometryHelpers['makeBezierPath']
): void {
  const d = makePath(x1, y1, x2, y2, 2, mode);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('class', 'drop-preview-wire');
  path.setAttribute('d', d);
  path.setAttribute('stroke', color);
  layer.appendChild(path);

  if (label) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - 10;
    const w = Math.max(46, label.length * 6 + 12);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('transform', `translate(${mx}, ${my})`);
    g.setAttribute('pointer-events', 'none');
    g.innerHTML = `
      <rect x="${-w / 2}" y="-9" width="${w}" height="16" rx="8" fill="var(--bg-header)" stroke="${color}" stroke-width="1.2" opacity="0.96"></rect>
      <text x="0" y="2.5" text-anchor="middle" fill="var(--text-primary)" font-family="ui-monospace,monospace" font-size="9.5">${escapeHtml(label)}</text>
    `;
    layer.appendChild(g);
  }
}

/** Render live SVG dashed preview wires, wire-split glows, port-snap halos, and group drop target highlights. */
export function renderDropFeedback(
  state: StudioState,
  feedback: DragDropFeedback | null,
  helpers: CanvasGeometryHelpers
): void {
  clearDropFeedback();
  if (!feedback) return;

  const layer = document.getElementById('dropPreviewLayer');
  if (!layer) return;

  if (feedback.targetGroup) {
    const grpEl = document.querySelector(`.graph-group[data-node-id="${feedback.targetGroup.id}"]`);
    grpEl?.classList.add('group-drop-target');
  }

  // Highlight hovered wire
  if (feedback.hoveredEdge) {
    const edgeG = document.querySelector(`.edge-group[data-edge-id="${feedback.hoveredEdge.id}"]`);
    if (edgeG) {
      if (feedback.mode === 'split') edgeG.classList.add('drop-target-split');
      else if (feedback.mode === 'tap') edgeG.classList.add('drop-target-tap');
      else if (feedback.mode === 'incompatible') edgeG.classList.add('drop-target-incompatible');
    }
  }

  // Draw Split / Tap preview wires
  if (feedback.wirePlan) {
    const plan = feedback.wirePlan;
    const pFrom = helpers.getPortWorldCoords(state, plan.fromNodeId, plan.fromPortId, 'out');
    const pCandIn = approxCandidatePortCoords(feedback.candidateNode, plan.inPortId, 'in');
    if (pFrom) {
      appendPreviewWireSvg(
        layer,
        pFrom.x,
        pFrom.y,
        pCandIn.x,
        pCandIn.y,
        plan.mode === 'split' ? '#10b981' : '#0ea5e9',
        `${plan.fromPortId}→${plan.inPortId}`,
        state.wireRoutingMode,
        helpers.makeBezierPath
      );
      document
        .querySelector(`.port-dot[data-port-node="${plan.fromNodeId}"][data-port-id="${plan.fromPortId}"][data-port-dir="out"]`)
        ?.classList.add('drop-snap-target');
    }
    if (plan.mode === 'split' && plan.outPortId) {
      const pCandOut = approxCandidatePortCoords(feedback.candidateNode, plan.outPortId, 'out');
      const pTo = helpers.getPortWorldCoords(state, plan.toNodeId, plan.toPortId, 'in');
      if (pTo) {
        appendPreviewWireSvg(
          layer,
          pCandOut.x,
          pCandOut.y,
          pTo.x,
          pTo.y,
          '#10b981',
          `${plan.outPortId}→${plan.toPortId}`,
          state.wireRoutingMode,
          helpers.makeBezierPath
        );
        document
          .querySelector(`.port-dot[data-port-node="${plan.toNodeId}"][data-port-id="${plan.toPortId}"][data-port-dir="in"]`)
          ?.classList.add('drop-snap-target');
      }
    }
    return;
  }

  // Draw Magnetic Auto-Connect preview wires
  if (feedback.autoConnects.length > 0) {
    for (const s of feedback.autoConnects) {
      if (s.direction === 'incoming') {
        const pFrom = helpers.getPortWorldCoords(state, s.existingNodeId, s.existingPortId, 'out');
        const pTo = approxCandidatePortCoords(feedback.candidateNode, s.candidatePortId, 'in');
        if (pFrom) {
          appendPreviewWireSvg(
            layer,
            pFrom.x,
            pFrom.y,
            pTo.x,
            pTo.y,
            s.color || '#f59e0b',
            `${s.existingPortId}→${s.candidatePortId}`,
            state.wireRoutingMode,
            helpers.makeBezierPath
          );
          document
            .querySelector(`.port-dot[data-port-node="${s.existingNodeId}"][data-port-id="${s.existingPortId}"][data-port-dir="out"]`)
            ?.classList.add('drop-snap-target');
        }
      } else {
        const pFrom = approxCandidatePortCoords(feedback.candidateNode, s.candidatePortId, 'out');
        const pTo = helpers.getPortWorldCoords(state, s.existingNodeId, s.existingPortId, 'in');
        if (pTo) {
          appendPreviewWireSvg(
            layer,
            pFrom.x,
            pFrom.y,
            pTo.x,
            pTo.y,
            s.color || '#f59e0b',
            `${s.candidatePortId}→${s.existingPortId}`,
            state.wireRoutingMode,
            helpers.makeBezierPath
          );
          document
            .querySelector(`.port-dot[data-port-node="${s.existingNodeId}"][data-port-id="${s.existingPortId}"][data-port-dir="in"]`)
            ?.classList.add('drop-snap-target');
        }
      }
    }
  }
}

/** Build a lightweight visual node card DOM element matching the real canvas card for the floating drag ghost. */
export function buildGhostCardEl(node: GraphNode): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = `palette-drag-ghost${node.kind === 'reroute' ? ' mode-reroute' : ''}`;

  const catClass = node.category === 'view' ? `node-view node-view-${node.kind}` : `node-${node.kind}`;
  if (node.kind === 'reroute') {
    wrap.innerHTML = `
      <div class="graph-node node-reroute">
        <span class="reroute-core"></span>
      </div>
      <div class="ghost-status-pill">Drag onto canvas or wire</div>
    `;
    return wrap;
  }

  const ports = getNodePorts(node);
  const inHtml = ports.inputs
    .map(
      (p) =>
        `<div class="port-row in"><span class="port-dot" style="background:${p.color}"></span><span>${escapeHtml(p.label)}</span></div>`
    )
    .join('');
  const outHtml = ports.outputs
    .map(
      (p) =>
        `<div class="port-row out"><span>${escapeHtml(p.label)}</span><span class="port-dot" style="background:${p.color}"></span></div>`
    )
    .join('');

  wrap.innerHTML = `
    <div class="graph-node ${catClass}">
      <div class="node-header">
        <div class="node-title-wrap">
          <span class="node-kind-icon-wrap">${renderNodeKindIcon(node.kind, { size: 13 })}</span>
          <span class="node-name">${escapeHtml(node.name)}</span>
        </div>
      </div>
      <div class="node-body">
        <div class="node-ports">
          <div class="ports-col inputs">${inHtml}</div>
          <div class="ports-col outputs">${outHtml}</div>
        </div>
      </div>
    </div>
    <div class="ghost-status-pill">Drag onto canvas or wire</div>
  `;
  return wrap;
}

/** Compute edge auto-pan velocity when pointer is within `EDGE_AUTOPAN_MARGIN` of `#canvasViewport`. */
export function computeEdgeAutoPanDelta(
  viewportRect: DOMRect,
  clientX: number,
  clientY: number
): { vx: number; vy: number } {
  let vx = 0;
  let vy = 0;
  if (clientX >= viewportRect.left && clientX <= viewportRect.right && clientY >= viewportRect.top && clientY <= viewportRect.bottom) {
    const leftDist = clientX - viewportRect.left;
    const rightDist = viewportRect.right - clientX;
    const topDist = clientY - viewportRect.top;
    const bottomDist = viewportRect.bottom - clientY;
    if (leftDist < EDGE_AUTOPAN_MARGIN) {
      vx = ((EDGE_AUTOPAN_MARGIN - leftDist) / EDGE_AUTOPAN_MARGIN) * EDGE_AUTOPAN_MAX_SPEED;
    } else if (rightDist < EDGE_AUTOPAN_MARGIN) {
      vx = -((EDGE_AUTOPAN_MARGIN - rightDist) / EDGE_AUTOPAN_MARGIN) * EDGE_AUTOPAN_MAX_SPEED;
    }
    if (topDist < EDGE_AUTOPAN_MARGIN) {
      vy = ((EDGE_AUTOPAN_MARGIN - topDist) / EDGE_AUTOPAN_MARGIN) * EDGE_AUTOPAN_MAX_SPEED;
    } else if (bottomDist < EDGE_AUTOPAN_MARGIN) {
      vy = -((EDGE_AUTOPAN_MARGIN - bottomDist) / EDGE_AUTOPAN_MARGIN) * EDGE_AUTOPAN_MAX_SPEED;
    }
  }
  return { vx, vy };
}

/**
 * Initialize unified Universal Studio Drag & Drop (Graph Canvas + Live Preview + Scratchpad +
 * Flow + Multi-View + Prototype + Workflow Stages + 3D Explode/Orbit + Solution Explorer + Inspector).
 */
export function initPaletteAndExplorerDragDrop(
  state: StudioState,
  callbacks: StudioCallbacks,
  helpers: CanvasGeometryHelpers
): void {
  void getRequiredEl;
  void createDefaultNode;
  void extractModuleExports;
  void findModuleInSolution;
  void snapCoord;
  void NODE_CARD_WIDTH;
  void NODE_CARD_HEIGHT;
  initUniversalStudioDragDrop(state, callbacks, helpers);
}
