import {
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  coerceInitValue,
  escapeHtml,
  findPortDef,
  getIncomingEdge,
  getNodeById,
  getNodePorts,
  getNodesInsideGroup,
  isPortCompatible,
  leanLiteral,
  snapCoord,
  uid,
  type GraphEdge,
  type GraphNode,
  type GroupNode
} from '@leanui/core';
import { syncActiveSubProgramBack, type StudioCallbacks, type StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';

function getNodeDisplayPreview(state: StudioState, node: GraphNode): string {
  switch (node.kind) {
    case 'state':
      return `init := ${leanLiteral(coerceInitValue(node.initValue, node.leanType), node.leanType)}`;
    case 'collection':
      return `List ${node.itemName} (${node.initialRows.length} rows • ${node.schema.map((f) => f.name).join(', ')})`;
    case 'computed':
      return node.expr || '—';
    case 'predicate':
      return `? ${node.expr || 'true'}`;
    case 'action':
      return node.expr || 'no-op';
    case 'invariant':
      return `⊢ ${node.expr || 'True'}`;
    case 'effect':
      return `${node.effectKind}(${node.payloadExpr || '""'})`;
    case 'subprogram':
      return `↗ ${node.subGraph.nodes.length} nodes • double-click to edit`;
    case 'group':
      return `${node.width}×${node.height}`;
    case 'container':
      return `<${node.tag || 'div'}> • ${node.layout}`;
    case 'conditional':
      return node.invert ? 'render when !cond' : 'render when cond';
    case 'tabs':
      return `tabs: ${(node.tabs || []).join(' | ')}`;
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
    case 'textarea':
      return `<textarea rows=${node.rows}> "${node.label || ''}"`;
    case 'select':
      return `<select> [${(node.options || []).slice(0, 3).join(', ')}]`;
    case 'toggle':
      return `<toggle> "${node.label || ''}"`;
    case 'button':
      return `<button> "${node.label || node.name}"`;
    case 'progress':
      return `progress "${node.label || ''}" (max ${node.max})`;
    case 'alert':
      return `[${node.variant}] ${node.title || node.staticText}`;
    case 'list':
      return `${node.ordered ? '<ol>' : '<ul>'} "${node.itemTemplate}"`;
    case 'table':
      return `<table> ${(node.columns || []).map((c) => c.header).join(' | ')}`;
  }
}

function getNodeHeaderType(node: GraphNode): string {
  switch (node.kind) {
    case 'state':
    case 'computed':
      return node.leanType;
    case 'collection':
      return 'List';
    case 'predicate':
      return 'Bool';
    case 'action':
      return 'Action';
    case 'invariant':
      return 'Prop';
    case 'effect':
      return node.effectKind;
    case 'subprogram':
      return 'Sub ↗';
    case 'group':
      return 'Group';
    case 'container':
      return `<${node.tag || 'div'}>`;
    case 'conditional':
      return 'If';
    case 'tabs':
      return 'Tabs';
    case 'text':
      return `<${node.tag || 'p'}>`;
    case 'input':
      return node.inputType || 'text';
    case 'textarea':
      return 'Text';
    case 'select':
      return 'Select';
    case 'toggle':
      return 'Bool';
    case 'button':
      return '<btn>';
    case 'progress':
      return 'Bar';
    case 'alert':
      return node.variant;
    case 'list':
      return 'List';
    case 'table':
      return 'Table';
  }
}

function isLogicEditable(node: GraphNode): boolean {
  return node.kind === 'computed' || node.kind === 'predicate' || node.kind === 'invariant' || node.kind === 'action';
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
    const w = n.kind === 'group' ? n.width : NODE_CARD_WIDTH + 10;
    const h = n.kind === 'group' ? (n.collapsed ? 42 : n.height) : NODE_CARD_HEIGHT + 10;
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + w);
    maxY = Math.max(maxY, n.y + h);
  });

  const graphW = Math.max(200, maxX - minX);
  const graphH = Math.max(200, maxY - minY);
  const pad = 42;
  const zoom = Math.min(
    1.05,
    Math.max(0.35, Math.min((vp.width - pad * 2) / graphW, (vp.height - pad * 2) / graphH))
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
  updateCanvasHint(state);
  callbacks.renderNodes();
}

export function updateCanvasHint(state: StudioState): void {
  const hint = document.getElementById('canvasHintText');
  if (!hint) return;
  if (state.wiring) return;
  hint.textContent =
    state.interactionMode === 'select'
      ? 'Select Mode: drag box to multi-select • Double-click logic/subprogram to edit'
      : 'Double-click logic/subprogram • Shift+Drag to box-select • Right-click for menu';
}

export function updateSelectionActionBar(state: StudioState): void {
  const bar = document.getElementById('selectionActionBar');
  if (!bar) return;
  const count = state.selectedNodeIds.size;
  if (count === 0) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  const countEl = document.getElementById('selBarCount');
  if (countEl) countEl.textContent = `${count} selected`;

  bar.querySelectorAll<HTMLElement>('[data-min-sel]').forEach((el) => {
    const min = Number(el.dataset.minSel || 1);
    el.style.display = count >= min ? '' : 'none';
  });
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
      `Wiring from ${node.name}.${portId} (${portDef.portType}) — tap/click a target port or press Esc`;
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

  if (['text', 'value', 'checked', 'disabled', 'parent', 'when', 'guard', 'visible', 'items', 'rows', 'active'].includes(toPort)) {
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

  syncActiveSubProgramBack(state);
  callbacks.refreshAll({ rebuildPreview: true });
}

function startMultiNodeDrag(
  e: PointerEvent,
  state: StudioState,
  primaryNode: GraphNode,
  callbacks: StudioCallbacks
): void {
  const startClientX = e.clientX;
  const startClientY = e.clientY;
  let moved = false;

  // Determine all nodes to move (selected set + any nodes inside dragged group(s))
  const dragIds = new Set<string>(state.selectedNodeIds.has(primaryNode.id) ? state.selectedNodeIds : [primaryNode.id]);
  for (const id of [...dragIds]) {
    const n = getNodeById(state.nodes, id);
    if (n && n.kind === 'group') {
      getNodesInsideGroup(state.nodes, n).forEach((child) => dragIds.add(child.id));
    }
  }

  const origins = new Map<string, { node: GraphNode; x: number; y: number }>();
  dragIds.forEach((id) => {
    const n = getNodeById(state.nodes, id);
    if (n) origins.set(id, { node: n, x: n.x, y: n.y });
  });

  function onMove(ev: PointerEvent): void {
    const dx = (ev.clientX - startClientX) / state.zoom;
    const dy = (ev.clientY - startClientY) / state.zoom;
    if (!moved && Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) > 3) {
      moved = true;
      callbacks.recordHistory();
    }
    if (!moved) return;

    origins.forEach(({ node, x, y }) => {
      const nextX = state.snapToGrid ? snapCoord(x + dx) : Math.max(0, Math.round(x + dx));
      const nextY = state.snapToGrid ? snapCoord(y + dy) : Math.max(0, Math.round(y + dy));
      node.x = nextX;
      node.y = nextY;
      const el = document.querySelector<HTMLElement>(`[data-node-id="${node.id}"]`);
      if (el) {
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
      }
    });
    callbacks.renderEdges();
  }

  function onUp(): void {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (moved) {
      syncActiveSubProgramBack(state);
    }
  }

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function startGroupResize(
  e: PointerEvent,
  state: StudioState,
  group: GroupNode,
  callbacks: StudioCallbacks
): void {
  e.stopPropagation();
  const sx = e.clientX;
  const sy = e.clientY;
  const origW = group.width;
  const origH = group.height;
  let moved = false;

  function onMove(ev: PointerEvent): void {
    if (!moved) {
      moved = true;
      callbacks.recordHistory();
    }
    const dw = (ev.clientX - sx) / state.zoom;
    const dh = (ev.clientY - sy) / state.zoom;
    group.width = Math.max(220, Math.round(origW + dw));
    group.height = Math.max(140, Math.round(origH + dh));
    const el = document.querySelector<HTMLElement>(`.graph-group[data-node-id="${group.id}"]`);
    if (el) {
      el.style.width = `${group.width}px`;
      el.style.height = `${group.height}px`;
    }
  }

  function onUp(): void {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    if (moved) syncActiveSubProgramBack(state);
  }

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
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
      state.selectedNodeIds.clear();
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
  const groupsLayer = getRequiredEl('groupsLayer');
  const layer = getRequiredEl('nodesLayer');
  groupsLayer.innerHTML = '';
  layer.innerHTML = '';

  // Track hidden nodes inside collapsed groups
  const collapsedHiddenIds = new Set<string>();
  const groupNodes = state.nodes.filter((n): n is GroupNode => n.kind === 'group');
  groupNodes.forEach((grp) => {
    if (grp.collapsed) {
      getNodesInsideGroup(state.nodes, grp).forEach((ch) => collapsedHiddenIds.add(ch.id));
    }
  });

  // Render Group Frames behind edges & nodes
  groupNodes.forEach((grp) => {
    const insideCount = getNodesInsideGroup(state.nodes, grp).length;
    const isSelected = state.selectedNodeIds.has(grp.id);
    const frame = document.createElement('div');
    frame.className = `graph-group${isSelected ? ' selected' : ''}${grp.collapsed ? ' collapsed' : ''}`;
    frame.dataset.nodeId = grp.id;
    frame.style.left = `${grp.x}px`;
    frame.style.top = `${grp.y}px`;
    frame.style.width = `${grp.width}px`;
    frame.style.height = grp.collapsed ? '42px' : `${grp.height}px`;
    frame.style.setProperty('--grp-color', grp.color || '#3b82f6');

    frame.innerHTML = `
      <div class="group-header">
        <div class="group-title-wrap">
          <span class="group-dot" style="background:${escapeHtml(grp.color || '#3b82f6')}"></span>
          <span class="group-name">${escapeHtml(grp.name)}</span>
          <span class="group-count">${insideCount}</span>
        </div>
        <button type="button" class="group-collapse-btn" title="${grp.collapsed ? 'Expand group' : 'Collapse group'}">${grp.collapsed ? '+' : '−'}</button>
      </div>
      ${grp.collapsed ? '' : `<div class="group-resize-handle" title="Drag to resize group"></div>`}
    `;

    frame.querySelector<HTMLButtonElement>('.group-collapse-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.recordHistory();
      grp.collapsed = !grp.collapsed;
      syncActiveSubProgramBack(state);
      callbacks.renderNodes();
    });

    frame.querySelector<HTMLElement>('.group-resize-handle')?.addEventListener('pointerdown', (e) => {
      startGroupResize(e, state, grp, callbacks);
    });

    frame.querySelector<HTMLElement>('.group-header')?.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.stopPropagation();
      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      if (!state.selectedNodeIds.has(grp.id) || additive) {
        callbacks.selectNode(grp.id, { toggle: additive });
      }
      startMultiNodeDrag(e, state, grp, callbacks);
    });

    frame.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!state.selectedNodeIds.has(grp.id)) callbacks.selectNode(grp.id);
      callbacks.openContextMenu(e.clientX, e.clientY, grp.id);
    });

    groupsLayer.appendChild(frame);
  });

  // Render Node Cards
  let lastTapNodeId: string | null = null;
  let lastTapTime = 0;

  state.nodes.forEach((node) => {
    if (node.kind === 'group' || collapsedHiddenIds.has(node.id)) return;
    const ports = getNodePorts(node);
    const card = document.createElement('div');
    const catClass = node.category === 'view' ? `node-view node-view-${node.kind}` : `node-${node.kind}`;
    const isSelected = state.selectedNodeIds.has(node.id);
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
    const logicChip = isLogicEditable(node)
      ? `<button type="button" class="node-action-chip" data-open-logic="${node.id}" title="Open Visual Logic Node Editor (double-click)">ƒ</button>`
      : node.kind === 'subprogram'
        ? `<button type="button" class="node-action-chip sub" data-open-sub="${node.id}" title="Enter Sub-Program Editor (double-click)">↗</button>`
        : '';

    card.innerHTML = `
      <div class="node-header">
        <div class="node-title-wrap">
          <span class="node-kind-badge">${escapeHtml(node.kind)}</span>
          <span class="node-name">${escapeHtml(node.name)}</span>
        </div>
        <div class="node-header-right">
          ${logicChip}
          <span class="node-type-pill">${escapeHtml(getNodeHeaderType(node))}</span>
        </div>
      </div>
      <div class="node-body">
        <div class="node-code-preview" title="${escapeHtml(previewText)}">${escapeHtml(previewText)}</div>
        <div class="node-ports">
          <div class="ports-col inputs">${inputsHtml}</div>
          <div class="ports-col outputs">${outputsHtml}</div>
        </div>
      </div>
    `;

    card.querySelector<HTMLButtonElement>('[data-open-logic]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.openLogicEditor(node.id);
    });
    card.querySelector<HTMLButtonElement>('[data-open-sub]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.enterSubProgram(node.id);
    });

    card.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).classList.contains('port-dot')) return;
      e.stopPropagation();
      if (isLogicEditable(node)) callbacks.openLogicEditor(node.id);
      else if (node.kind === 'subprogram') callbacks.enterSubProgram(node.id);
    });

    card.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!state.selectedNodeIds.has(node.id)) callbacks.selectNode(node.id);
      callbacks.openContextMenu(e.clientX, e.clientY, node.id);
    });

    card.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      if (e.target instanceof HTMLElement && (e.target.classList.contains('port-dot') || e.target.closest('button'))) {
        return;
      }
      e.stopPropagation();

      // Double-tap support on touch devices
      if (e.pointerType === 'touch') {
        const now = Date.now();
        if (lastTapNodeId === node.id && now - lastTapTime < 340) {
          lastTapNodeId = null;
          if (isLogicEditable(node)) callbacks.openLogicEditor(node.id);
          else if (node.kind === 'subprogram') callbacks.enterSubProgram(node.id);
          return;
        }
        lastTapNodeId = node.id;
        lastTapTime = now;
      }

      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      if (additive) {
        callbacks.selectNode(node.id, { toggle: true });
      } else if (!state.selectedNodeIds.has(node.id)) {
        callbacks.selectNode(node.id);
      }

      // Touch long-press context menu
      let longPressTimer: number | null = null;
      if (e.pointerType === 'touch') {
        const startX = e.clientX;
        const startY = e.clientY;
        longPressTimer = window.setTimeout(() => {
          callbacks.openContextMenu(startX, startY, node.id);
        }, 520);
        const cancelLongPress = (ev: PointerEvent) => {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10 && longPressTimer) {
            window.clearTimeout(longPressTimer);
            longPressTimer = null;
          }
        };
        const endLongPress = () => {
          if (longPressTimer) window.clearTimeout(longPressTimer);
          window.removeEventListener('pointermove', cancelLongPress);
          window.removeEventListener('pointerup', endLongPress);
          window.removeEventListener('pointercancel', endLongPress);
        };
        window.addEventListener('pointermove', cancelLongPress);
        window.addEventListener('pointerup', endLongPress);
        window.addEventListener('pointercancel', endLongPress);
      }

      startMultiNodeDrag(e, state, node, callbacks);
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

  updateSelectionActionBar(state);
  requestAnimationFrame(callbacks.renderEdges);
}

export function initCanvasEvents(state: StudioState, callbacks: StudioCallbacks): void {
  const viewport = getRequiredEl('canvasViewport');
  const wirePreview = document.getElementById('wirePreview');
  const marqueeBox = getRequiredEl('marqueeBox');

  // Active touch pointers for pinch-to-zoom & two-finger pan
  const activeTouches = new Map<number, { x: number; y: number }>();
  let pinchState: {
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    startPanX: number;
    startPanY: number;
  } | null = null;

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2) {
        const pts = [...activeTouches.values()];
        const rect = viewport.getBoundingClientRect();
        pinchState = {
          startDist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          startZoom: state.zoom,
          startMidX: (pts[0].x + pts[1].x) / 2 - rect.left,
          startMidY: (pts[0].y + pts[1].y) / 2 - rect.top,
          startPanX: state.panX,
          startPanY: state.panY
        };
        return;
      }
    }

    if (e.button === 2) return;
    if (e.target !== viewport && (e.target as HTMLElement).id !== 'canvasWorld') return;
    if (state.wiring) {
      cancelWiring(state, callbacks);
      return;
    }

    const useMarquee = state.interactionMode === 'select' || e.shiftKey;
    if (useMarquee) {
      const vpRect = viewport.getBoundingClientRect();
      const startX = e.clientX - vpRect.left;
      const startY = e.clientY - vpRect.top;
      if (!e.shiftKey) {
        state.selectedNodeIds.clear();
        state.selectedEdgeId = null;
      }

      marqueeBox.hidden = false;
      marqueeBox.style.left = `${startX}px`;
      marqueeBox.style.top = `${startY}px`;
      marqueeBox.style.width = '0px';
      marqueeBox.style.height = '0px';

      const onMove = (ev: PointerEvent) => {
        const curX = ev.clientX - vpRect.left;
        const curY = ev.clientY - vpRect.top;
        const left = Math.min(startX, curX);
        const top = Math.min(startY, curY);
        const width = Math.abs(curX - startX);
        const height = Math.abs(curY - startY);
        marqueeBox.style.left = `${left}px`;
        marqueeBox.style.top = `${top}px`;
        marqueeBox.style.width = `${width}px`;
        marqueeBox.style.height = `${height}px`;
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        marqueeBox.hidden = true;

        const curX = ev.clientX - vpRect.left;
        const curY = ev.clientY - vpRect.top;
        const rx1 = (Math.min(startX, curX) - state.panX) / state.zoom;
        const ry1 = (Math.min(startY, curY) - state.panY) / state.zoom;
        const rx2 = (Math.max(startX, curX) - state.panX) / state.zoom;
        const ry2 = (Math.max(startY, curY) - state.panY) / state.zoom;

        const nextSel = new Set<string>(e.shiftKey ? state.selectedNodeIds : []);
        state.nodes.forEach((n) => {
          const nw = n.kind === 'group' ? n.width : NODE_CARD_WIDTH;
          const nh = n.kind === 'group' ? (n.collapsed ? 42 : n.height) : NODE_CARD_HEIGHT;
          const overlaps = n.x < rx2 && n.x + nw > rx1 && n.y < ry2 && n.y + nh > ry1;
          if (overlaps) nextSel.add(n.id);
        });
        callbacks.setSelection(nextSel);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // Standard Canvas Pan
    state.selectedNodeIds.clear();
    state.selectedEdgeId = null;
    callbacks.renderInspector();
    callbacks.renderNodes();

    viewport.classList.add('panning');
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = state.panX;
    const oy = state.panY;

    function onMove(ev: PointerEvent): void {
      if (pinchState) return;
      state.panX = ox + (ev.clientX - sx);
      state.panY = oy + (ev.clientY - sy);
      applyCanvasTransform(state);
    }

    function onUp(): void {
      viewport.classList.remove('panning');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  viewport.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouches.size === 2 && pinchState) {
        const pts = [...activeTouches.values()];
        const rect = viewport.getBoundingClientRect();
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        const newZoom = Math.min(1.6, Math.max(0.35, pinchState.startZoom * (dist / pinchState.startDist)));
        const scaleRatio = newZoom / pinchState.startZoom;
        state.zoom = newZoom;
        state.panX = midX - (pinchState.startMidX - pinchState.startPanX) * scaleRatio;
        state.panY = midY - (pinchState.startMidY - pinchState.startPanY) * scaleRatio;
        applyCanvasTransform(state);
        return;
      }
    }

    if (!state.wiring || !wirePreview) return;
    const worldRect = getRequiredEl('canvasWorld').getBoundingClientRect();
    const mx = (e.clientX - worldRect.left) / state.zoom;
    const my = (e.clientY - worldRect.top) / state.zoom;
    const { startX, startY, dir } = state.wiring;
    const d = dir === 'out' ? makeBezierPath(startX, startY, mx, my) : makeBezierPath(mx, my, startX, startY);
    wirePreview.style.display = 'block';
    wirePreview.setAttribute('d', d);
  });

  const clearTouch = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      activeTouches.delete(e.pointerId);
      if (activeTouches.size < 2) pinchState = null;
    }
  };
  viewport.addEventListener('pointerup', clearTouch);
  viewport.addEventListener('pointercancel', clearTouch);

  viewport.addEventListener('contextmenu', (e) => {
    if (e.target !== viewport && (e.target as HTMLElement).id !== 'canvasWorld') return;
    e.preventDefault();
    callbacks.openContextMenu(e.clientX, e.clientY, null);
  });

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const newZoom = Math.min(1.6, Math.max(0.35, state.zoom * factor));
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
    state.zoom = Math.max(0.35, +(state.zoom - 0.1).toFixed(2));
    applyCanvasTransform(state);
  });
  getRequiredEl('zoomResetBtn').addEventListener('click', () => {
    state.zoom = 1;
    applyCanvasTransform(state);
  });
  getRequiredEl('fitViewBtn').addEventListener('click', () => fitGraphToView(state, callbacks.renderEdges));

  // Mode toggle (Pan vs Select) & Snap-to-Grid toggle
  const modePanBtn = getRequiredEl('modePanBtn');
  const modeSelectBtn = getRequiredEl('modeSelectBtn');
  const snapGridBtn = getRequiredEl('snapGridBtn');

  const syncHudModes = () => {
    modePanBtn.classList.toggle('active', state.interactionMode === 'pan');
    modeSelectBtn.classList.toggle('active', state.interactionMode === 'select');
    viewport.classList.toggle('select-mode', state.interactionMode === 'select');
    snapGridBtn.classList.toggle('active', state.snapToGrid);
    updateCanvasHint(state);
  };

  modePanBtn.addEventListener('click', () => {
    state.interactionMode = 'pan';
    syncHudModes();
  });
  modeSelectBtn.addEventListener('click', () => {
    state.interactionMode = 'select';
    syncHudModes();
  });
  snapGridBtn.addEventListener('click', () => {
    state.snapToGrid = !state.snapToGrid;
    syncHudModes();
    showToast(state.snapToGrid ? 'Snap-to-Grid enabled (20px)' : 'Snap-to-Grid disabled');
  });

  // Visible accessible context menu button in Canvas HUD
  getRequiredEl('canvasMenuBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    callbacks.openContextMenu(rect.left, rect.bottom + 6, null);
  });

  syncHudModes();
}
