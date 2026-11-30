import {
  CONTAINER_VIEW_KINDS,
  createDefaultNode,
  getIncomingEdge,
  getNodeById,
  getNodePorts,
  getRootViews,
  getViewChildren,
  isPortCompatible,
  uid,
  type GraphNode,
  type NodeKind,
  type ViewNode
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { showToast } from './dom.js';
import { announceDndStatus, type StudioDragPayload } from './studio-dnd-types.js';

let previewDesignMode = false;

export function isPreviewDesignMode(): boolean {
  return previewDesignMode;
}

export function setPreviewDesignMode(enabled: boolean): void {
  previewDesignMode = enabled;
  const mount = document.getElementById('previewMount');
  const btn = document.getElementById('previewDesignBtn');
  mount?.classList.toggle('wysiwyg-design-mode', enabled);
  btn?.classList.toggle('active', enabled);
  if (btn) {
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }
  announceDndStatus(enabled ? 'WYSIWYG Design Mode enabled in Live Preview' : 'WYSIWYG Design Mode disabled');
}

/**
 * Annotates rendered Live Preview DOM nodes with readable labels & container markers
 * so WYSIWYG drag-and-drop hover badges and container drop zones work cleanly.
 */
export function annotatePreviewDom(state: StudioState): void {
  const mount = document.getElementById('previewMount');
  if (!mount) return;
  mount.classList.toggle('wysiwyg-design-mode', previewDesignMode);
  mount.querySelectorAll<HTMLElement>('[data-preview-node-id]').forEach((el) => {
    const nid = el.dataset.previewNodeId;
    if (!nid) return;
    const node = getNodeById(state.nodes, nid);
    if (!node) return;
    el.dataset.previewNodeLabel = `${node.name} (${node.kind})`;
    if (CONTAINER_VIEW_KINDS.has(node.kind)) {
      el.dataset.previewContainer = '1';
    } else {
      delete el.dataset.previewContainer;
    }
  });
}

function getParentContainerId(state: StudioState, nodeId: string): string | null {
  const edge = state.edges.find((e) => e.toNode === nodeId && e.toPort === 'parent' && e.fromPort === 'children');
  return edge ? edge.fromNode : null;
}

function isDescendantOf(state: StudioState, candidateChildId: string, ancestorId: string): boolean {
  let cur: string | null = candidateChildId;
  const visited = new Set<string>();
  while (cur) {
    if (cur === ancestorId) return true;
    if (visited.has(cur)) break;
    visited.add(cur);
    cur = getParentContainerId(state, cur);
  }
  return false;
}

function setNodeParentAndOrder(
  state: StudioState,
  nodeId: string,
  newParentId: string | null,
  referenceSiblingId: string | null,
  placeAfter: boolean
): void {
  // Remove previous parent edge
  state.edges = state.edges.filter((e) => !(e.toNode === nodeId && e.toPort === 'parent'));

  // Connect to new parent if specified
  if (newParentId) {
    state.edges.push({
      id: uid('e'),
      fromNode: newParentId,
      fromPort: 'children',
      toNode: nodeId,
      toPort: 'parent'
    });
  }

  // Compute current sibling list in visual order
  const graphRef = { nodes: state.nodes, edges: state.edges };
  const siblings = newParentId ? getViewChildren(graphRef, newParentId) : getRootViews(graphRef);
  const filtered = siblings.filter((n) => n.id !== nodeId);
  const dragged = getNodeById(state.nodes, nodeId);
  if (!dragged) return;

  let insertIdx = filtered.length;
  if (referenceSiblingId) {
    const refIdx = filtered.findIndex((n) => n.id === referenceSiblingId);
    if (refIdx >= 0) {
      insertIdx = placeAfter ? refIdx + 1 : refIdx;
    }
  }
  filtered.splice(insertIdx, 0, dragged as ViewNode);

  // Normalize sibling Y coordinates monotonically so Preview, Canvas & Codegen match 100%!
  const baseY =
    filtered.reduce((min, s) => (s.id !== nodeId ? Math.min(min, s.y) : min), Infinity);
  const startY = Number.isFinite(baseY) ? Math.max(40, Math.round(baseY / 20) * 20) : 80;
  const parentNode = newParentId ? getNodeById(state.nodes, newParentId) : null;
  const baseX = parentNode ? Math.round((parentNode.x + 280) / 20) * 20 : dragged.x;

  filtered.forEach((sib, idx) => {
    sib.y = startY + idx * 140;
    if (sib.id === nodeId && parentNode) {
      sib.x = baseX;
    }
  });
}

/**
 * Direct WYSIWYG reorder or reparent of an existing Live Preview widget.
 */
export function reorderOrReparentPreviewWidget(
  state: StudioState,
  callbacks: StudioCallbacks,
  draggedNodeId: string,
  targetNodeId: string | null,
  position: 'before' | 'after' | 'inside'
): boolean {
  const dragged = getNodeById(state.nodes, draggedNodeId);
  if (!dragged || dragged.category !== 'view') return false;
  if (targetNodeId === draggedNodeId) return false;

  let newParentId: string | null = null;
  let refSiblingId: string | null = null;
  let placeAfter = true;

  if (targetNodeId) {
    const target = getNodeById(state.nodes, targetNodeId);
    if (!target) return false;
    if (position === 'inside' && CONTAINER_VIEW_KINDS.has(target.kind)) {
      if (isDescendantOf(state, target.id, draggedNodeId)) {
        showToast('Cannot drop a container inside its own descendant');
        return false;
      }
      newParentId = target.id;
      refSiblingId = null;
      placeAfter = true;
    } else {
      const targetParent = getParentContainerId(state, target.id);
      if (targetParent && isDescendantOf(state, targetParent, draggedNodeId)) {
        showToast('Cannot move a container inside its own descendant');
        return false;
      }
      newParentId = targetParent;
      refSiblingId = target.id;
      placeAfter = position === 'after';
    }
  }

  callbacks.recordHistory();
  setNodeParentAndOrder(state, draggedNodeId, newParentId, refSiblingId, placeAfter);
  callbacks.selectNode(draggedNodeId);
  callbacks.refreshAll({ rebuildPreview: true });
  const targetName = targetNodeId ? getNodeById(state.nodes, targetNodeId)?.name || 'Target' : 'Root';
  const verb = position === 'inside' ? `inside ${targetName}` : `${position} ${targetName}`;
  showToast(`Moved ${dragged.name} ${verb}`);
  announceDndStatus(`Moved ${dragged.name} ${verb}`);
  return true;
}

/**
 * Drops ANY Node Palette item directly onto Live Preview:
 * - View controls are created and wired directly into the exact WYSIWYG container & sibling position.
 * - State / Computed / Collection / Action / Style / Resource nodes are created and auto-wired to the target widget!
 */
export function dropPaletteNodeOntoPreview(
  state: StudioState,
  callbacks: StudioCallbacks,
  kind: NodeKind,
  targetNodeId: string | null,
  position: 'before' | 'after' | 'inside',
  extraProps?: Partial<GraphNode>
): boolean {
  const count = state.nodes.filter((n) => n.kind === kind).length + 1;
  const target = targetNodeId ? getNodeById(state.nodes, targetNodeId) : null;
  const x = target ? target.x + (position === 'inside' ? 280 : 0) : 640;
  const y = target ? target.y + (position === 'before' ? -60 : 120) : 80 + state.nodes.length * 40;
  const created = Object.assign(createDefaultNode(kind, count, x, y), extraProps || {}) as GraphNode;

  callbacks.recordHistory();
  state.nodes.push(created);

  if (created.category === 'view') {
    let newParentId: string | null = null;
    let refSiblingId: string | null = null;
    let placeAfter = true;

    if (target) {
      if (position === 'inside' && CONTAINER_VIEW_KINDS.has(target.kind)) {
        newParentId = target.id;
      } else {
        newParentId = getParentContainerId(state, target.id);
        refSiblingId = target.id;
        placeAfter = position === 'after';
      }
    } else {
      // If dropping on open root preview and there is a primary root container, append inside it
      const roots = getRootViews({ nodes: state.nodes.filter((n) => n.id !== created.id), edges: state.edges });
      const firstContainer = roots.find((r) => CONTAINER_VIEW_KINDS.has(r.kind));
      if (firstContainer) newParentId = firstContainer.id;
    }

    setNodeParentAndOrder(state, created.id, newParentId, refSiblingId, placeAfter);
    callbacks.selectNode(created.id);
    callbacks.refreshAll({ rebuildPreview: true });
    const where = target
      ? position === 'inside'
        ? `inside ${target.name}`
        : `${position} ${target.name}`
      : 'into Live Preview';
    showToast(`Added ${created.name} (${created.kind}) ${where}`);
    announceDndStatus(`Added ${created.name} ${where}`);
    return true;
  }

  // Non-view node (State / Computed / Action / Style / Resource / Collection / Invariant) dropped onto a Live Preview widget -> auto-wire!
  let wiredLabel = '';
  if (target) {
    created.x = Math.max(40, target.x - 280);
    created.y = target.y;
    const wired = autoWireNodes(state, created, target);
    if (wired) wiredLabel = ` → ${target.name}.${wired}`;
  }

  callbacks.selectNode(created.id);
  callbacks.refreshAll({ rebuildPreview: true });
  showToast(`Added ${created.name} (${created.kind})${wiredLabel}`);
  announceDndStatus(`Added ${created.name}${wiredLabel}`);
  return true;
}

function autoWireNodes(state: StudioState, source: GraphNode, target: GraphNode): string | null {
  const srcPorts = getNodePorts(source).outputs;
  const dstPorts = getNodePorts(target).inputs;

  // Forward wire: source output -> target input
  for (const sp of srcPorts) {
    for (const dp of dstPorts) {
      if (dp.id === 'parent') continue;
      if (isPortCompatible(sp, dp)) {
        // Replace existing single-input edge cleanly
        state.edges = state.edges.filter((e) => !(e.toNode === target.id && e.toPort === dp.id));
        state.edges.push({
          id: uid('e'),
          fromNode: source.id,
          fromPort: sp.id,
          toNode: target.id,
          toPort: dp.id
        });
        return dp.id;
      }
    }
  }

  // Reverse wire (e.g., Button.onClick -> Action.trigger)
  const dstOuts = getNodePorts(target).outputs;
  const srcIns = getNodePorts(source).inputs;
  for (const dp of dstOuts) {
    for (const sp of srcIns) {
      if (isPortCompatible(dp, sp)) {
        state.edges.push({
          id: uid('e'),
          fromNode: target.id,
          fromPort: dp.id,
          toNode: source.id,
          toPort: sp.id
        });
        return `${dp.id}→${source.name}`;
      }
    }
  }
  return null;
}

/**
 * WYSIWYG Live Data & Action Binding:
 * Drop a State, Computed, Collection, Predicate, or Action chip directly onto a Live Preview widget or Graph Node!
 */
export function bindFieldOrActionToPreviewWidget(
  state: StudioState,
  callbacks: StudioCallbacks,
  payload: Extract<StudioDragPayload, { type: 'state_field' | 'action_node' | 'schema_field' }>,
  targetNodeId: string
): boolean {
  const target = getNodeById(state.nodes, targetNodeId);
  if (!target) return false;

  callbacks.recordHistory();

  if (payload.type === 'schema_field') {
    const rec = target as unknown as Record<string, unknown>;
    if ('template' in rec) {
      rec.template = rec.template ? `${String(rec.template)} {${payload.fieldName}}` : `{${payload.fieldName}}`;
    } else if ('label' in rec) {
      rec.label = `{${payload.fieldName}}`;
    } else if ('itemTemplate' in rec) {
      rec.itemTemplate = `{${payload.fieldName}}`;
    } else if (target.kind === 'table') {
      const cols = target.columns || [];
      if (!cols.some((c) => c.key === payload.fieldName)) {
        cols.push({ key: payload.fieldName, header: payload.fieldName });
        target.columns = cols;
      }
    }
    callbacks.selectNode(target.id);
    callbacks.refreshAll({ rebuildPreview: true });
    showToast(`Bound field '{${payload.fieldName}}' → ${target.name}`);
    announceDndStatus(`Bound field ${payload.fieldName} to ${target.name}`);
    return true;
  }

  const srcNode = getNodeById(state.nodes, payload.nodeId);
  if (srcNode && srcNode.id !== target.id) {
    const port = autoWireNodes(state, srcNode, target);
    if (port) {
      callbacks.selectNode(target.id);
      callbacks.refreshAll({ rebuildPreview: true });
      const label = payload.type === 'action_node' ? payload.actionName : payload.fieldName;
      showToast(`Bound ${label} → ${target.name}.${port}`);
      announceDndStatus(`Bound ${label} to ${target.name} ${port}`);
      return true;
    }
  }

  // Fallback for string template interpolation on text/card/button/alert nodes
  if (payload.type === 'state_field') {
    const rec = target as unknown as Record<string, unknown>;
    if (typeof rec.template === 'string') {
      rec.template = rec.template.includes(`{${payload.fieldName}}`)
        ? rec.template
        : `${rec.template} {${payload.fieldName}}`.trim();
      callbacks.selectNode(target.id);
      callbacks.refreshAll({ rebuildPreview: true });
      showToast(`Interpolated {${payload.fieldName}} into ${target.name}`);
      return true;
    }
    if (typeof rec.label === 'string') {
      rec.label = `${rec.label} {${payload.fieldName}}`.trim();
      callbacks.selectNode(target.id);
      callbacks.refreshAll({ rebuildPreview: true });
      showToast(`Interpolated {${payload.fieldName}} into ${target.name}.label`);
      return true;
    }
  }

  showToast(`No compatible binding port on ${target.name}`);
  return false;
}

/**
 * WYSIWYG Format Painter & Resource Token Applicator:
 * Drop an Inspector Property, Resource Token (`{res:...}`), or Style node onto any Live Preview widget or Graph Node!
 */
export function applyPropertyOrTokenToNode(
  state: StudioState,
  callbacks: StudioCallbacks,
  payload: Extract<StudioDragPayload, { type: 'property_value' }>,
  targetNodeId: string
): boolean {
  const target = getNodeById(state.nodes, targetNodeId);
  if (!target || target.id === payload.sourceNodeId) return false;

  callbacks.recordHistory();

  if (payload.isStyleNode && payload.styleNodeId) {
    const styleNode = getNodeById(state.nodes, payload.styleNodeId);
    if (styleNode) {
      const port = autoWireNodes(state, styleNode, target);
      if (port) {
        callbacks.selectNode(target.id);
        callbacks.refreshAll({ rebuildPreview: true });
        showToast(`Applied Style '${styleNode.name}' → ${target.name}`);
        announceDndStatus(`Applied style ${styleNode.name} to ${target.name}`);
        return true;
      }
    }
  }

  const rec = target as unknown as Record<string, unknown>;
  if (payload.isResourceToken && payload.resourceTokenName) {
    const tokenRef = `{res:${payload.resourceTokenName}}`;
    const resNode = getNodeById(state.nodes, payload.sourceNodeId);
    if (resNode && resNode.kind === 'resource') {
      const existing = getIncomingEdge(state.edges, target.id, 'res');
      const hasResPort = getNodePorts(target).inputs.some((p) => p.id === 'res');
      if (!existing && hasResPort) {
        state.edges.push({
          id: uid('e'),
          fromNode: resNode.id,
          fromPort: 'tokens',
          toNode: target.id,
          toPort: 'res'
        });
      }
    }
    if ('bg' in rec) rec.bg = tokenRef;
    else if ('accentHex' in rec) rec.accentHex = tokenRef;
    else if ('fg' in rec) rec.fg = tokenRef;
    else if ('template' in rec) rec.template = tokenRef;
    else if ('label' in rec) rec.label = tokenRef;
    else if ('title' in rec) rec.title = tokenRef;
    else rec.bg = tokenRef;
    callbacks.selectNode(target.id);
    callbacks.refreshAll({ rebuildPreview: true });
    showToast(`Applied ${tokenRef} → ${target.name}`);
    announceDndStatus(`Applied resource token ${payload.resourceTokenName} to ${target.name}`);
    return true;
  }

  // Direct property paint
  const key = payload.propKey;
  if (key && key !== 'id' && key !== 'kind' && key !== 'name') {
    const existing = rec[key];
    if (typeof existing === 'number') {
      const n = Number(payload.value);
      if (Number.isFinite(n)) rec[key] = n;
    } else if (typeof existing === 'boolean') {
      rec[key] = payload.value === 'true';
    } else {
      rec[key] = payload.value;
    }
    callbacks.selectNode(target.id);
    callbacks.refreshAll({ rebuildPreview: true });
    showToast(`Painted ${payload.propLabel} = "${payload.value}" → ${target.name}`);
    announceDndStatus(`Applied ${payload.propLabel} to ${target.name}`);
    return true;
  }

  return false;
}

/**
 * Drops a State, Computed, Schema Field, Property, or Resource Token directly into any Inspector input/textarea!
 */
export function injectBindingIntoInspectorInput(
  inputEl: HTMLInputElement | HTMLTextAreaElement,
  payload: StudioDragPayload
): boolean {
  const id = inputEl.id || '';
  const isExprInput = /expr|guard|formula|filter|predicate|valueExpr|visible|enabled|init/i.test(id) || inputEl.classList.contains('expr-input');
  let token = '';

  if (payload.type === 'state_field') {
    token = isExprInput ? payload.fieldName : `{${payload.fieldName}}`;
  } else if (payload.type === 'schema_field') {
    token = isExprInput ? payload.fieldName : `{${payload.fieldName}}`;
  } else if (payload.type === 'property_value') {
    token = payload.isResourceToken && payload.resourceTokenName
      ? `{res:${payload.resourceTokenName}}`
      : payload.value;
  } else if (payload.type === 'scratchpad_card_field') {
    token = isExprInput ? payload.fieldName : `{${payload.fieldName}}`;
  } else {
    return false;
  }

  const cur = inputEl.value;
  if (payload.type === 'property_value' && !payload.isResourceToken) {
    inputEl.value = token;
  } else if (cur.trim() && !cur.includes(token)) {
    const start = inputEl.selectionStart ?? cur.length;
    const end = inputEl.selectionEnd ?? cur.length;
    const needsSpace = isExprInput && start > 0 && !/\s$/.test(cur.slice(0, start));
    inputEl.value = `${cur.slice(0, start)}${needsSpace ? ' ' : ''}${token}${cur.slice(end)}`;
  } else if (!cur.trim()) {
    inputEl.value = token;
  }

  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  inputEl.focus();
  showToast(`Bound '${token}' into property`);
  announceDndStatus(`Inserted ${token} into property field`);
  return true;
}
