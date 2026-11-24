import {
  coerceInitValue,
  escapeHtml,
  findPortDef,
  getIncomingEdge,
  getNodeById,
  getNodePorts,
  isPortCompatible,
  leanLiteral,
  uid,
  type GraphEdge,
  type GraphNode
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';

function getNodeDisplayPreview(state: StudioState, node: GraphNode): string {
  switch (node.kind) {
    case 'state':
      return `init := ${leanLiteral(coerceInitValue(node.initValue, node.leanType), node.leanType)}`;
    case 'computed':
      return node.expr || '—';
    case 'action':
      return node.expr || 'no-op';
    case 'invariant':
      return `⊢ ${node.expr || 'True'}`;
    case 'container':
      return `<${node.tag || 'div'}> • ${node.layout === 'row' ? 'flex-row' : 'flex-col'}`;
    case 'text': {
      const bound = getIncomingEdge(state.edges, node.id, 'text');
      if (bound) {
        const src = getNodeById(state.nodes, bound.fromNode);
        return `${node.prefixText || ''}{${src ? src.name : '?'}}${node.suffixText || ''}`;
      }
      return `"${node.staticText || ''}"`;
    }
    case 'input':
      return `<input type="${node.inputType || 'text'}"> "${node.label || ''}"`;
    case 'button':
      return `<button> "${node.label || node.name}"`;
  }
}

function getNodeHeaderType(node: GraphNode): string {
  if (node.kind === 'state' || node.kind === 'computed') return node.leanType;
  if (node.kind === 'action') return 'Action';
  if (node.kind === 'invariant') return 'Prop';
  if (node.kind === 'container') return `<${node.tag || 'div'}>`;
  if (node.kind === 'text') return `<${node.tag || 'p'}>`;
  if (node.kind === 'input') return node.inputType || 'text';
  if (node.kind === 'button') return '<btn>';
  return '';
}

export function getPortWorldCoords(
  state: StudioState,
  nodeId: string,
  portId: string,
  dir: 'in' | 'out'
): { x: number; y: number } | null {
  const dot = document.querySelector<HTMLElement>(
    `.port-dot[data-port-node="${nodeId}"][data-port-id="${portId}"][data-port-dir="${dir}"]`
  );
  const world = document.getElementById('canvasWorld');
  if (!dot || !world) return null;
  const dotRect = dot.getBoundingClientRect();
  const worldRect = world.getBoundingClientRect();
  return {
    x: (dotRect.left + dotRect.width / 2 - worldRect.left) / state.zoom,
    y: (dotRect.top + dotRect.height / 2 - worldRect.top) / state.zoom
  };
}

export function makeBezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(54, Math.min(180, dx * 0.52));
  return `M ${x1} ${y1} C ${x1 + offset} ${y1}, ${x2 - offset} ${y2}, ${x2} ${y2}`;
}

function getEdgeColor(state: StudioState, edge: GraphEdge): string {
  if (state.invalidEdgeIds.has(edge.id)) return '#f43f5e';
  const fromNode = getNodeById(state.nodes, edge.fromNode);
  const outPort = findPortDef(fromNode, edge.fromPort, 'out');
  return outPort ? outPort.color : '#64748b';
}

export function applyCanvasTransform(state: StudioState): void {
  const world = getRequiredEl('canvasWorld');
  world.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
  getRequiredEl('zoomResetBtn').textContent = `${Math.round(state.zoom * 100)}%`;
}

export function fitGraphToView(state: StudioState, renderEdgesFn: () => void): void {
  if (!state.nodes.length) return;
  const vp = getRequiredEl('canvasViewport').getBoundingClientRect();
  if (!vp.width || !vp.height) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  state.nodes.forEach((n) => {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + 230);
    maxY = Math.max(maxY, n.y + 135);
  });

  const graphW = Math.max(200, maxX - minX);
  const graphH = Math.max(200, maxY - minY);
  const pad = 42;
  const zoom = Math.min(
    1.05,
    Math.max(0.45, Math.min((vp.width - pad * 2) / graphW, (vp.height - pad * 2) / graphH))
  );

  state.zoom = zoom;
  state.panX = Math.round((vp.width - graphW * zoom) / 2 - minX * zoom);
  state.panY = Math.round((vp.height - graphH * zoom) / 2 - minY * zoom);
  applyCanvasTransform(state);
  requestAnimationFrame(renderEdgesFn);
}

export function cancelWiring(state: StudioState, callbacks: StudioCallbacks): void {
  state.wiring = null;
  getRequiredEl('canvasViewport').classList.remove('wiring');
  const preview = document.getElementById('wirePreview');
  if (preview) {
    preview.style.display = 'none';
    preview.setAttribute('d', '');
  }
  getRequiredEl('canvasHintText').textContent =
    'Click a port to wire • Click an edge to remove • Drag canvas to pan';
  callbacks.renderNodes();
}

function handlePortClick(
  state: StudioState,
  callbacks: StudioCallbacks,
  nodeId: string,
  portId: string,
  dir: 'in' | 'out'
): void {
  const node = getNodeById(state.nodes, nodeId);
  const portDef = findPortDef(node, portId, dir);
  if (!node || !portDef) return;

  if (!state.wiring) {
    const coords = getPortWorldCoords(state, nodeId, portId, dir);
    state.wiring = {
      nodeId,
      portId,
      dir,
      portType: portDef.portType,
      startX: coords ? coords.x : node.x,
      startY: coords ? coords.y : node.y
    };
    getRequiredEl('canvasViewport').classList.add('wiring');
    getRequiredEl('canvasHintText').textContent =
      `Wiring from ${node.name}.${portId} (${portDef.portType}) — click a target port or press Esc to cancel`;
    callbacks.renderNodes();
    return;
  }

  const start = state.wiring;
  cancelWiring(state, callbacks);

  if (start.nodeId === nodeId) {
    showToast('Cannot connect a node to itself');
    return;
  }
  if (start.dir === dir) {
    showToast('Connect an output port to an input port');
    return;
  }

  const fromNode = start.dir === 'out' ? start.nodeId : nodeId;
  const fromPort = start.dir === 'out' ? start.portId : portId;
  const toNode = start.dir === 'in' ? start.nodeId : nodeId;
  const toPort = start.dir === 'in' ? start.portId : portId;

  const exists = state.edges.some(
    (e) => e.fromNode === fromNode && e.fromPort === fromPort && e.toNode === toNode && e.toPort === toPort
  );
  if (exists) {
    showToast('Connection already exists');
    return;
  }

  callbacks.recordHistory();

  if (['text', 'value', 'disabled', 'parent'].includes(toPort)) {
    state.edges = state.edges.filter((e) => !(e.toNode === toNode && e.toPort === toPort));
  }
  if (fromPort === 'onClick') {
    state.edges = state.edges.filter((e) => !(e.fromNode === fromNode && e.fromPort === 'onClick'));
  }

  state.edges.push({
    id: uid('edge'),
    fromNode,
    fromPort,
    toNode,
    toPort
  });

  callbacks.refreshAll({ rebuildPreview: true });
}

function startNodeDrag(e: PointerEvent, state: StudioState, node: GraphNode, renderEdgesFn: () => void): void {
  const startClientX = e.clientX;
  const startClientY = e.clientY;
  const origX = node.x;
  const origY = node.y;

  function onMove(ev: PointerEvent): void {
    const dx = (ev.clientX - startClientX) / state.zoom;
    const dy = (ev.clientY - startClientY) / state.zoom;
    node.x = Math.max(0, Math.round(origX + dx));
    node.y = Math.max(0, Math.round(origY + dy));
    const card = document.querySelector<HTMLElement>(`.graph-node[data-node-id="${node.id}"]`);
    if (card) {
      card.style.left = `${node.x}px`;
      card.style.top = `${node.y}px`;
    }
    renderEdgesFn();
  }

  function onUp(): void {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  }

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

export function renderEdges(state: StudioState, callbacks: StudioCallbacks): void {
  const svgLayer = document.getElementById('edgesLayer');
  if (!svgLayer) return;
  svgLayer.innerHTML = '';

  state.edges.forEach((edge) => {
    const p1 = getPortWorldCoords(state, edge.fromNode, edge.fromPort, 'out');
    const p2 = getPortWorldCoords(state, edge.toNode, edge.toPort, 'in');
    if (!p1 || !p2) return;

    const d = makeBezierPath(p1.x, p1.y, p2.x, p2.y);
    const color = getEdgeColor(state, edge);
    const isErr = state.invalidEdgeIds.has(edge.id);
    const isSel = state.selectedEdgeId === edge.id;

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', `edge-group${isErr ? ' error' : ''}${isSel ? ' selected' : ''}`);
    g.style.color = color;

    const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    hit.setAttribute('class', 'edge-hit-path');
    hit.setAttribute('d', d);
    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selectedEdgeId = state.selectedEdgeId === edge.id ? null : edge.id;
      state.selectedNodeId = null;
      callbacks.renderInspector();
      callbacks.renderNodes();
    });

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('class', 'edge-path');
    path.setAttribute('d', d);
    path.setAttribute('stroke', color);

    g.appendChild(hit);
    g.appendChild(path);

    if (isSel || isErr) {
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const badge = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      badge.setAttribute('class', 'edge-delete-badge');
      badge.setAttribute('transform', `translate(${mx}, ${my})`);
      badge.innerHTML = `
        <circle r="10" fill="#0f172a" stroke="${isErr ? '#f43f5e' : '#60a5fa'}" stroke-width="1.8"></circle>
        <path d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round"></path>
      `;
      badge.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.deleteEdge(edge.id);
      });
      g.appendChild(badge);
    }

    svgLayer.appendChild(g);
  });
}

export function renderNodes(state: StudioState, callbacks: StudioCallbacks): void {
  const layer = getRequiredEl('nodesLayer');
  layer.innerHTML = '';

  state.nodes.forEach((node) => {
    const ports = getNodePorts(node);
    const card = document.createElement('div');
    const catClass = node.category === 'view' ? 'node-view' : `node-${node.kind}`;
    const isSelected = state.selectedNodeId === node.id;
    const hasErr = state.invalidNodeIds.has(node.id);
    card.className = `graph-node ${catClass}${isSelected ? ' selected' : ''}${hasErr ? ' has-error' : ''}`;
    card.dataset.nodeId = node.id;
    card.style.left = `${node.x}px`;
    card.style.top = `${node.y}px`;

    const inputsHtml = ports.inputs
      .map((p) => {
        const isActive =
          state.wiring &&
          state.wiring.nodeId === node.id &&
          state.wiring.portId === p.id &&
          state.wiring.dir === 'in';
        const isCompat =
          state.wiring &&
          state.wiring.dir === 'out' &&
          state.wiring.nodeId !== node.id &&
          isPortCompatible({ portType: state.wiring.portType }, p);
        return `
          <div class="port-row in">
            <span class="port-dot${isActive ? ' active-wire' : ''}${isCompat ? ' compatible-target' : ''}"
                  style="background:${p.color}"
                  data-port-node="${node.id}"
                  data-port-id="${p.id}"
                  data-port-dir="in"
                  title="Input port '${p.id}' (accepts: ${(p.accepts ?? []).join(' | ')})"></span>
            <span>${escapeHtml(p.label)}</span>
          </div>`;
      })
      .join('');

    const outputsHtml = ports.outputs
      .map((p) => {
        const isActive =
          state.wiring &&
          state.wiring.nodeId === node.id &&
          state.wiring.portId === p.id &&
          state.wiring.dir === 'out';
        const isCompat =
          state.wiring &&
          state.wiring.dir === 'in' &&
          state.wiring.nodeId !== node.id &&
          isPortCompatible(
            p,
            findPortDef(getNodeById(state.nodes, state.wiring.nodeId), state.wiring.portId, 'in')
          );
        return `
          <div class="port-row out">
            <span>${escapeHtml(p.label)}</span>
            <span class="port-dot${isActive ? ' active-wire' : ''}${isCompat ? ' compatible-target' : ''}"
                  style="background:${p.color}"
                  data-port-node="${node.id}"
                  data-port-id="${p.id}"
                  data-port-dir="out"
                  title="Output port '${p.id}' (type: ${p.portType})"></span>
          </div>`;
      })
      .join('');

    const previewText = getNodeDisplayPreview(state, node);
    card.innerHTML = `
      <div class="node-header">
        <div class="node-title-wrap">
          <span class="node-kind-badge">${escapeHtml(node.kind)}</span>
          <span class="node-name">${escapeHtml(node.name)}</span>
        </div>
        <span class="node-type-pill">${escapeHtml(getNodeHeaderType(node))}</span>
      </div>
      <div class="node-body">
        <div class="node-code-preview" title="${escapeHtml(previewText)}">${escapeHtml(previewText)}</div>
        <div class="node-ports">
          <div class="ports-col inputs">${inputsHtml}</div>
          <div class="ports-col outputs">${outputsHtml}</div>
        </div>
      </div>
    `;

    card.addEventListener('pointerdown', (e) => {
      if (e.target instanceof HTMLElement && e.target.classList.contains('port-dot')) return;
      e.stopPropagation();
      callbacks.selectNode(node.id);
      startNodeDrag(e, state, node, callbacks.renderEdges);
    });

    card.querySelectorAll<HTMLElement>('.port-dot').forEach((dot) => {
      dot.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const portNode = dot.dataset.portNode;
        const portId = dot.dataset.portId;
        const portDir = dot.dataset.portDir as 'in' | 'out' | undefined;
        if (portNode && portId && portDir) {
          handlePortClick(state, callbacks, portNode, portId, portDir);
        }
      });
    });

    layer.appendChild(card);
  });

  requestAnimationFrame(callbacks.renderEdges);
}

export function initCanvasEvents(state: StudioState, callbacks: StudioCallbacks): void {
  const viewport = getRequiredEl('canvasViewport');
  const wirePreview = document.getElementById('wirePreview');

  viewport.addEventListener('pointerdown', (e) => {
    if (e.target !== viewport && (e.target as HTMLElement).id !== 'canvasWorld') return;
    if (state.wiring) {
      cancelWiring(state, callbacks);
      return;
    }
    state.selectedNodeId = null;
    state.selectedEdgeId = null;
    callbacks.renderInspector();
    callbacks.renderNodes();

    viewport.classList.add('panning');
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = state.panX;
    const oy = state.panY;

    function onMove(ev: PointerEvent): void {
      state.panX = ox + (ev.clientX - sx);
      state.panY = oy + (ev.clientY - sy);
      applyCanvasTransform(state);
    }

    function onUp(): void {
      viewport.classList.remove('panning');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!state.wiring || !wirePreview) return;
    const worldRect = getRequiredEl('canvasWorld').getBoundingClientRect();
    const mx = (e.clientX - worldRect.left) / state.zoom;
    const my = (e.clientY - worldRect.top) / state.zoom;
    const { startX, startY, dir } = state.wiring;
    const d = dir === 'out' ? makeBezierPath(startX, startY, mx, my) : makeBezierPath(mx, my, startX, startY);
    wirePreview.style.display = 'block';
    wirePreview.setAttribute('d', d);
  });

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const newZoom = Math.min(1.6, Math.max(0.4, state.zoom * factor));
      const rect = viewport.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      state.panX = cx - (cx - state.panX) * (newZoom / state.zoom);
      state.panY = cy - (cy - state.panY) * (newZoom / state.zoom);
      state.zoom = newZoom;
      applyCanvasTransform(state);
    },
    { passive: false }
  );

  getRequiredEl('zoomInBtn').addEventListener('click', () => {
    state.zoom = Math.min(1.6, +(state.zoom + 0.1).toFixed(2));
    applyCanvasTransform(state);
  });
  getRequiredEl('zoomOutBtn').addEventListener('click', () => {
    state.zoom = Math.max(0.4, +(state.zoom - 0.1).toFixed(2));
    applyCanvasTransform(state);
  });
  getRequiredEl('zoomResetBtn').addEventListener('click', () => {
    state.zoom = 1;
    applyCanvasTransform(state);
  });
  getRequiredEl('fitViewBtn').addEventListener('click', () => fitGraphToView(state, callbacks.renderEdges));
}
