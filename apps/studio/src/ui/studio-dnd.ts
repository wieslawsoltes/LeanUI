import {
  CONTAINER_VIEW_KINDS,
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  classifyNodeForDesignCanvas,
  createDefaultNode,
  escapeHtml,
  extractModuleExports,
  findModuleInSolution,
  getNodeById,
  snapCoord,
  type GraphNode,
  type ModuleKind,
  type NodeKind
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import {
  dropFolderOrProjectOntoAppFlow,
  dropModuleOntoAppFlow,
  dropPaletteNodeOntoAppFlow
} from './app-flow-stage.js';
import {
  buildGhostCardEl,
  clearDropFeedback,
  computeEdgeAutoPanDelta,
  evaluateDropFeedback,
  renderDropFeedback,
  type CanvasGeometryHelpers,
  type DragDropFeedback
} from './canvas-dnd.js';
import { showToast } from './dom.js';
import {
  clearDesignGuidesOverlay,
  dropPaletteNodeOntoDesignStage,
  panDesignCanvasBy,
  previewDesignDropSlotAtClient
} from './design-canvas-stage.js';
import { dropModuleOntoExplode } from './explode-stage.js';
import {
  dropModuleOntoMultiView,
  dropModulesBatchOntoMultiView,
  reorderMultiViewTile,
  wireMultiViewModules
} from './multi-view-stage.js';
import { dropActionOntoOrbit3D, dropModuleOntoOrbit3D } from './orbit-3d-stage.js';
import {
  applyPropertyOrTokenToNode,
  bindFieldOrActionToPreviewWidget,
  dropPaletteNodeOntoPreview,
  injectBindingIntoInspectorInput,
  isPreviewDesignMode,
  reorderOrReparentPreviewWidget,
  setPreviewDesignMode
} from './preview-wysiwyg.js';
import { dropModuleOntoPrototype } from './prototype-stage.js';
import {
  dropInvariantOntoScratchpad,
  dropModuleOntoScratchpad,
  dropModulesBatchOntoScratchpad,
  dropPaletteNodeOntoScratchpad,
  dropStateFieldOntoScratchpad,
  wireScratchpadCardFieldToCard
} from './scratchpad-stage.js';
import {
  dropModuleOntoSpatialCanvas,
  dropModulesBatchOntoSpatialCanvas
} from './spatial-canvas-stage.js';
import { moveModuleInExplorer } from './solution-explorer.js';
import { announceDndStatus, type StudioDragPayload } from './studio-dnd-types.js';
import { dropModuleOntoWorkflowLane, wireModulesInWorkflow } from './workflow-view.js';

interface ResolvedDropTarget {
  kind:
    | 'none'
    | 'graph_canvas'
    | 'graph_node'
    | 'design_canvas'
    | 'design_layer'
    | 'design_invalid'
    | 'preview_widget'
    | 'preview_root'
    | 'inspector_input'
    | 'scratchpad_card'
    | 'scratchpad_data'
    | 'scratchpad_canvas'
    | 'spatial_canvas'
    | 'multiview_tile'
    | 'multiview_tile_foot'
    | 'multiview_grid'
    | 'flow_node'
    | 'flow_canvas'
    | 'prototype_transitions'
    | 'prototype_screen'
    | 'workflow_card'
    | 'workflow_lane'
    | 'explode_stage'
    | 'orbit3d_stage'
    | 'explorer_folder'
    | 'doc_tabs';
  label: string;
  accentMode: 'none' | 'valid' | 'valid-bind' | 'valid-wire' | 'valid-paint' | 'invalid';
  highlightEl?: HTMLElement | null;
  highlightClass?: string;
  insertLine?: { x: number; y: number; w: number; h: number; orientation: 'horizontal' | 'vertical' } | null;
  // Metadata for drop execution
  targetId?: string | null;
  secondaryId?: string | null;
  position?: 'before' | 'after' | 'inside';
  insertIndex?: number;
  dockZone?: 'left' | 'right' | 'top' | 'bottom' | 'center';
}

function getPayloadMeta(payload: StudioDragPayload): { title: string; badge: string; color: string } {
  switch (payload.type) {
    case 'solution_module':
      return { title: payload.moduleName, badge: payload.moduleKind, color: payload.color || '#3b82f6' };
    case 'solution_folder':
      return {
        title: `📁 ${payload.folderPath}`,
        badge: `${payload.moduleIds.length} views`,
        color: payload.color || '#f59e0b'
      };
    case 'solution_project':
      return {
        title: `⬡ ${payload.projectName}`,
        badge: `${payload.moduleIds.length} mod`,
        color: payload.color || '#8b5cf6'
      };
    case 'palette_node':
      return { title: payload.label, badge: payload.kind, color: payload.color || '#3b82f6' };
    case 'state_field':
      return { title: payload.fieldName, badge: payload.valueKind, color: '#0ea5e9' };
    case 'action_node':
      return { title: `⚡ ${payload.actionName}`, badge: 'action', color: '#f59e0b' };
    case 'invariant_node':
      return { title: `✓ ${payload.invariantName}`, badge: 'invariant', color: '#10b981' };
    case 'property_value':
      return {
        title: payload.isResourceToken ? `{res:${payload.resourceTokenName}}` : `${payload.propLabel}`,
        badge: payload.isStyleNode ? 'style' : payload.isResourceToken ? 'token' : 'prop',
        color: '#ec4899'
      };
    case 'schema_field':
      return { title: `{${payload.fieldName}}`, badge: payload.fieldType, color: '#06b6d4' };
    case 'preview_widget':
      return { title: payload.nodeName, badge: payload.nodeKind, color: '#3b82f6' };
    case 'multiview_tile':
      return { title: payload.moduleName, badge: 'tile', color: payload.color || '#3b82f6' };
    case 'workflow_card':
      return { title: payload.moduleName, badge: payload.moduleKind, color: payload.color || '#8b5cf6' };
    case 'scratchpad_card_field':
      return { title: `${payload.cardTitle}.${payload.fieldName}`, badge: 'sync', color: '#f59e0b' };
  }
}

function isVisibleEl(el: HTMLElement | null): el is HTMLElement {
  if (!el || el.hidden) return false;
  const r = el.getBoundingClientRect();
  return r.width > 4 && r.height > 4;
}

function pointInEl(el: HTMLElement | null, cx: number, cy: number): el is HTMLElement {
  if (!isVisibleEl(el)) return false;
  const r = el.getBoundingClientRect();
  return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
}

function buildPaletteExtraProps(state: StudioState, btn: HTMLElement, kind: NodeKind): Partial<GraphNode> | undefined {
  const partKind = btn.dataset.partKind;
  if (kind !== 'tpl_part' || !partKind) return undefined;
  return {
    partKind,
    name: `${partKind}_${state.nodes.filter((n) => n.kind === 'tpl_part').length + 1}`,
    ...(partKind === 'badge'
      ? { text: 'VERIFIED', bg: '{res:brandAccent}', fg: '#ffffff' }
      : partKind === 'button'
        ? { text: 'Action', bg: '{res:brandAccent}', fg: '#ffffff' }
        : partKind === 'progress'
          ? { valueExpr: '72', bg: '{res:brandAccent}', text: undefined }
          : partKind === 'content_presenter'
            ? { padding: '6px 0 0 0', text: undefined }
            : partKind === 'divider'
              ? { text: undefined }
              : partKind === 'icon'
                ? { text: '✦', fg: '{res:brandAccent}', fontSize: '18px' }
                : {})
  } as Partial<GraphNode>;
}

function parseTypedPrimitive(raw: string | undefined): string | number | boolean {
  if (raw === undefined) return 0;
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed !== '' && /^-?\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return n;
  }
  return raw;
}

function extractDragPayloadFromTarget(
  e: PointerEvent,
  state: StudioState
): { payload: StudioDragPayload; sourceEl: HTMLElement } | null {
  const rawTarget = e.target as HTMLElement | null;
  if (!rawTarget) return null;

  // Never hijack interactive controls that aren't explicit drag handles or draggable chips
  if (rawTarget.closest('input, textarea, select, [data-del-mod], [data-ren-mod], [data-del-proj], [data-proj-add-mod], [data-proj-add-dir], [data-folder-add-mod], [data-folder-add-sub], [data-mon-edit-state], [data-mon-nav-lean], .mv-tile-actions, .sp-card-actions, .sp-port-dot, .sp-resize-handle')) {
    return null;
  }

  // 1. Node Palette Buttons
  const palBtn = rawTarget.closest<HTMLElement>('#panel-palette .palette-btn[data-add-kind]');
  if (palBtn) {
    const kind = palBtn.dataset.addKind as NodeKind;
    const dot = palBtn.querySelector<HTMLElement>('.badge-dot');
    const color = dot?.style.background || '#3b82f6';
    return {
      sourceEl: palBtn,
      payload: {
        type: 'palette_node',
        kind,
        label: palBtn.textContent?.trim() || kind,
        color,
        extraProps: buildPaletteExtraProps(state, palBtn, kind)
      }
    };
  }

  // 2. Solution Explorer Module / Folder / Project Rows
  const expMod = rawTarget.closest<HTMLElement>('#explorerRows [data-open-mod]');
  if (expMod && expMod.dataset.openMod) {
    const found = findModuleInSolution(state.solution, expMod.dataset.openMod);
    if (found) {
      return {
        sourceEl: expMod,
        payload: {
          type: 'solution_module',
          moduleId: found.module.id,
          projectId: found.project.id,
          moduleName: found.module.name,
          moduleKind: found.module.kind,
          color: found.project.color,
          folder: found.module.folder
        }
      };
    }
  }

  const expFolder = rawTarget.closest<HTMLElement>('#explorerRows [data-dnd-folder-proj]');
  if (expFolder && expFolder.dataset.dndFolderProj && expFolder.dataset.dndFolderPath) {
    const proj = state.solution.projects.find((p) => p.id === expFolder.dataset.dndFolderProj);
    const fp = expFolder.dataset.dndFolderPath;
    if (proj) {
      const mods = proj.modules.filter((m) => m.folder === fp || m.folder.startsWith(`${fp}/`)).map((m) => m.id);
      if (mods.length > 0) {
        return {
          sourceEl: expFolder,
          payload: {
            type: 'solution_folder',
            projectId: proj.id,
            projectName: proj.name,
            folderPath: fp,
            color: proj.color,
            moduleIds: mods
          }
        };
      }
    }
  }

  const expProj = rawTarget.closest<HTMLElement>('#explorerRows [data-dnd-proj]');
  if (expProj && expProj.dataset.dndProj) {
    const proj = state.solution.projects.find((p) => p.id === expProj.dataset.dndProj);
    if (proj && proj.modules.length > 0) {
      return {
        sourceEl: expProj,
        payload: {
          type: 'solution_project',
          projectId: proj.id,
          projectName: proj.name,
          color: proj.color,
          moduleIds: proj.modules.map((m) => m.id)
        }
      };
    }
  }

  // 3. Prototype Flow Rail Module Rows
  const protoMod = rawTarget.closest<HTMLElement>('[data-dnd-mod]');
  if (protoMod && protoMod.dataset.dndMod) {
    return {
      sourceEl: protoMod,
      payload: {
        type: 'solution_module',
        moduleId: protoMod.dataset.dndMod,
        projectId: protoMod.dataset.dndModProj || state.solution.projects[0]?.id || '',
        moduleName: protoMod.dataset.dndModName || protoMod.dataset.dndMod,
        moduleKind: (protoMod.dataset.dndModKind as ModuleKind) || 'screen',
        color: protoMod.dataset.dndModColor || '#3b82f6',
        folder: protoMod.dataset.dndModFolder || 'Views'
      }
    };
  }

  // 4. Inspector Property Format Painter Handle
  const propHandle = rawTarget.closest<HTMLElement>('[data-dnd-prop-key]');
  if (propHandle && propHandle.dataset.dndPropKey && propHandle.dataset.dndPropInputId) {
    const input = document.getElementById(propHandle.dataset.dndPropInputId) as
      | HTMLInputElement
      | HTMLTextAreaElement
      | HTMLSelectElement
      | null;
    if (input) {
      return {
        sourceEl: propHandle,
        payload: {
          type: 'property_value',
          sourceNodeId: propHandle.dataset.dndPropNode || '',
          sourceNodeName: propHandle.dataset.dndPropNodeName || '',
          propKey: propHandle.dataset.dndPropKey,
          propLabel: propHandle.dataset.dndPropLabel || propHandle.dataset.dndPropKey,
          value: input.value
        }
      };
    }
  }

  // 5. Inspector Resource Token Handle
  const resHandle = rawTarget.closest<HTMLElement>('[data-dnd-res-node]');
  if (resHandle && resHandle.dataset.dndResNode) {
    const row = resHandle.parentElement;
    const keyInp = row?.querySelector<HTMLInputElement>('[data-res-key]');
    const tokenName = keyInp?.value.trim() || 'token';
    return {
      sourceEl: resHandle,
      payload: {
        type: 'property_value',
        sourceNodeId: resHandle.dataset.dndResNode,
        sourceNodeName: resHandle.dataset.dndResNodeName || 'Resource',
        propKey: 'bg',
        propLabel: `{res:${tokenName}}`,
        value: `{res:${tokenName}}`,
        isResourceToken: true,
        resourceTokenName: tokenName
      }
    };
  }

  // 5b. Inspector Schema Field Drag-to-Bind (drag schema row outside inputs onto Preview/Graph/Inspector!)
  const schemaRow = rawTarget.closest<HTMLElement>('[data-dnd-schema-field]');
  if (schemaRow && schemaRow.dataset.dndSchemaField && !rawTarget.closest('.dnd-handle')) {
    return {
      sourceEl: schemaRow,
      payload: {
        type: 'schema_field',
        sourceNodeId: schemaRow.dataset.dndSchemaNode || '',
        sourceNodeName: schemaRow.dataset.dndSchemaNodeName || 'Collection',
        fieldName: schemaRow.dataset.dndSchemaField,
        fieldType: schemaRow.dataset.dndSchemaType || 'String'
      }
    };
  }

  // 6. Inspector Node Banner (drag Style, State, Computed, Collection, Action, Invariant header!)
  const inspBanner = rawTarget.closest<HTMLElement>('[data-dnd-insp-node-id]');
  if (inspBanner && inspBanner.dataset.dndInspNodeId) {
    const node = getNodeById(state.nodes, inspBanner.dataset.dndInspNodeId);
    if (node) {
      if (node.kind === 'style') {
        return {
          sourceEl: inspBanner,
          payload: {
            type: 'property_value',
            sourceNodeId: node.id,
            sourceNodeName: node.name,
            propKey: 'style',
            propLabel: `Style · ${node.name}`,
            value: node.name,
            isStyleNode: true,
            styleNodeId: node.id
          }
        };
      }
      if (
        node.kind === 'state' ||
        node.kind === 'computed' ||
        node.kind === 'collection' ||
        node.kind === 'datasource' ||
        node.kind === 'data_query' ||
        node.kind === 'predicate'
      ) {
        return {
          sourceEl: inspBanner,
          payload: {
            type: 'state_field',
            nodeId: node.id,
            moduleId: state.activeModuleId,
            fieldName: node.name,
            valueKind: node.kind,
            currentValue: state.runtimeState[node.name] ?? ''
          }
        };
      }
      if (node.kind === 'action') {
        return {
          sourceEl: inspBanner,
          payload: {
            type: 'action_node',
            nodeId: node.id,
            moduleId: state.activeModuleId,
            actionName: node.name,
            expr: node.expr
          }
        };
      }
      if (node.kind === 'invariant' || node.kind === 'proof_rule') {
        return {
          sourceEl: inspBanner,
          payload: {
            type: 'invariant_node',
            nodeId: node.id,
            moduleId: state.activeModuleId,
            invariantName: node.name,
            expr: node.expr
          }
        };
      }
    }
  }

  // 7. Runtime Monitor / Multi-View / Prototype State, Computed, Collection, Predicate Chips
  const stateChip = rawTarget.closest<HTMLElement>('[data-dnd-state-node]');
  if (stateChip && stateChip.dataset.dndStateNode && stateChip.dataset.dndStateName) {
    return {
      sourceEl: stateChip,
      payload: {
        type: 'state_field',
        nodeId: stateChip.dataset.dndStateNode,
        moduleId: stateChip.dataset.dndStateMod || state.activeModuleId,
        fieldName: stateChip.dataset.dndStateName,
        valueKind: (stateChip.dataset.dndStateKind as 'state') || 'state',
        currentValue: parseTypedPrimitive(stateChip.dataset.dndStateVal),
        leanType: stateChip.dataset.dndLeanType
      }
    };
  }

  // 8. Action Chips (Multi-View / Inspector)
  const actChip = rawTarget.closest<HTMLElement>('[data-dnd-action-node]');
  if (actChip && actChip.dataset.dndActionNode && actChip.dataset.dndActionName) {
    return {
      sourceEl: actChip,
      payload: {
        type: 'action_node',
        nodeId: actChip.dataset.dndActionNode,
        moduleId: actChip.dataset.dndActionMod || state.activeModuleId,
        actionName: actChip.dataset.dndActionName
      }
    };
  }

  // 9. Invariant Chips (Runtime Monitor / Multi-View)
  const invChip = rawTarget.closest<HTMLElement>('[data-dnd-inv-name]');
  if (invChip && invChip.dataset.dndInvName) {
    return {
      sourceEl: invChip,
      payload: {
        type: 'invariant_node',
        nodeId: invChip.dataset.dndInvNode || '',
        moduleId: invChip.dataset.dndInvMod || state.activeModuleId,
        invariantName: invChip.dataset.dndInvName,
        expr: invChip.dataset.dndInvExpr
      }
    };
  }

  // 10. Scratchpad Card Out-Port State Chips (drag onto another card or Inspector)
  const spFieldChip = rawTarget.closest<HTMLElement>('[data-sp-card-field]');
  if (spFieldChip && spFieldChip.dataset.spCardField && spFieldChip.dataset.spCardId) {
    const cardEl = spFieldChip.closest<HTMLElement>('.sp-card');
    const cardTitle = cardEl?.querySelector('.sp-card-title')?.textContent?.trim() || 'Card';
    return {
      sourceEl: spFieldChip,
      payload: {
        type: 'scratchpad_card_field',
        cardId: spFieldChip.dataset.spCardId,
        cardTitle,
        fieldName: spFieldChip.dataset.spCardField,
        currentValue: parseTypedPrimitive(spFieldChip.dataset.spCardVal)
      }
    };
  }

  // 11. Multi-View Tile Header Drag (reorder tiles or wire to another tile!)
  const mvHead = rawTarget.closest<HTMLElement>('[data-mv-drag-tile]');
  if (mvHead && mvHead.dataset.mvDragTile) {
    return {
      sourceEl: mvHead.closest<HTMLElement>('.mv-tile') || mvHead,
      payload: {
        type: 'multiview_tile',
        moduleId: mvHead.dataset.mvDragTile,
        moduleName: mvHead.dataset.mvDragName || mvHead.dataset.mvDragTile,
        color: mvHead.dataset.mvDragColor || '#3b82f6'
      }
    };
  }

  // 12. Workflow Stage Card Drag (drag between lanes or wire onto another card!)
  const wfCard = rawTarget.closest<HTMLElement>('[data-wf-card-mod]');
  if (wfCard && wfCard.dataset.wfCardMod && !rawTarget.closest('button')) {
    return {
      sourceEl: wfCard,
      payload: {
        type: 'workflow_card',
        moduleId: wfCard.dataset.wfCardMod,
        moduleName: wfCard.dataset.wfCardName || wfCard.dataset.wfCardMod,
        moduleKind: (wfCard.dataset.wfCardKind as ModuleKind) || 'screen',
        color: wfCard.dataset.wfCardColor || '#8b5cf6'
      }
    };
  }

  // 13. Direct WYSIWYG Live Preview Widget Drag (active when ✎ Design Mode is ON or Shift is held!)
  const previewWidget = rawTarget.closest<HTMLElement>('#previewMount [data-preview-node-id]');
  if (previewWidget && (isPreviewDesignMode() || e.shiftKey)) {
    const nid = previewWidget.dataset.previewNodeId;
    const node = nid ? getNodeById(state.nodes, nid) : null;
    if (node && node.category === 'view') {
      return {
        sourceEl: previewWidget,
        payload: {
          type: 'preview_widget',
          nodeId: node.id,
          nodeName: node.name,
          nodeKind: node.kind
        }
      };
    }
  }

  return null;
}

function resolveDropTarget(
  cx: number,
  cy: number,
  payload: StudioDragPayload,
  state: StudioState
): ResolvedDropTarget {
  const elAtPoint = document.elementFromPoint(cx, cy) as HTMLElement | null;

  // A. Inspector Input Drop (accepts State, Computed, Schema, Property, Resource Token, Scratchpad Field)
  if (
    payload.type === 'state_field' ||
    payload.type === 'schema_field' ||
    payload.type === 'property_value' ||
    payload.type === 'scratchpad_card_field'
  ) {
    const inputTarget = elAtPoint?.closest<HTMLInputElement | HTMLTextAreaElement>('[data-dnd-accept-binding="1"]');
    if (inputTarget) {
      const tokenPreview =
        payload.type === 'property_value'
          ? payload.isResourceToken
            ? `{res:${payload.resourceTokenName}}`
            : payload.value.slice(0, 20)
          : `{${payload.fieldName}}`;
      return {
        kind: 'inspector_input',
        label: `Bind ${tokenPreview} into property`,
        accentMode: 'valid-bind',
        highlightEl: inputTarget,
        highlightClass: 'studio-dnd-input-drop'
      };
    }
  }

  // B. Solution Explorer Folder / Project Move Target (for Solution Modules)
  if (payload.type === 'solution_module') {
    const expDrop = elAtPoint?.closest<HTMLElement>('#explorerRows [data-drop-proj]');
    if (expDrop && expDrop.dataset.dropProj) {
      const folder = expDrop.dataset.dropFolder || 'Views';
      return {
        kind: 'explorer_folder',
        label: `📁 Move '${payload.moduleName}' → ${folder}`,
        accentMode: 'valid',
        highlightEl: expDrop,
        highlightClass: 'tree-drop-over',
        targetId: expDrop.dataset.dropProj,
        secondaryId: folder
      };
    }
  }

  // C. Document Tab Bar (open dragged module as tab)
  if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
    const tabBar = document.getElementById('docTabBar');
    if (pointInEl(tabBar, cx, cy)) {
      return {
        kind: 'doc_tabs',
        label: `Open '${payload.moduleName}' in Editor Tab`,
        accentMode: 'valid',
        highlightEl: tabBar,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // D. Live Preview Surface (`#previewMount`)
  const previewMount = document.getElementById('previewMount');
  if (pointInEl(previewMount, cx, cy)) {
    const hoveredWidget = elAtPoint?.closest<HTMLElement>('#previewMount [data-preview-node-id]') || null;
    const hoveredNodeId = hoveredWidget?.dataset.previewNodeId || null;
    const hoveredNode = hoveredNodeId ? getNodeById(state.nodes, hoveredNodeId) : null;

    if (payload.type === 'palette_node' || payload.type === 'preview_widget') {
      const isViewPayload =
        payload.type === 'preview_widget' ||
        createDefaultNode(payload.kind, 1, 0, 0).category === 'view';

      if (hoveredWidget && hoveredNode && (payload.type !== 'preview_widget' || hoveredNode.id !== payload.nodeId)) {
        if (!isViewPayload && payload.type === 'palette_node') {
          return {
            kind: 'preview_widget',
            label: `⚡ Add ${payload.label} & wire → ${hoveredNode.name}`,
            accentMode: 'valid-bind',
            highlightEl: hoveredWidget,
            highlightClass: 'studio-dnd-target-bind',
            targetId: hoveredNode.id,
            position: 'inside'
          };
        }
        const rect = hoveredWidget.getBoundingClientRect();
        const isContainer = CONTAINER_VIEW_KINDS.has(hoveredNode.kind);
        const relY = (cy - rect.top) / Math.max(1, rect.height);
        if (isContainer && relY > 0.24 && relY < 0.76) {
          return {
            kind: 'preview_widget',
            label: `⊞ Drop inside ${hoveredNode.name}`,
            accentMode: 'valid',
            highlightEl: hoveredWidget,
            highlightClass: 'studio-dnd-target-inside',
            targetId: hoveredNode.id,
            position: 'inside'
          };
        }
        const placeBefore = relY <= 0.5;
        return {
          kind: 'preview_widget',
          label: `↕ Place ${placeBefore ? 'before' : 'after'} ${hoveredNode.name}`,
          accentMode: 'valid',
          targetId: hoveredNode.id,
          position: placeBefore ? 'before' : 'after',
          insertLine: {
            x: Math.round(rect.left),
            y: Math.round(placeBefore ? rect.top - 2 : rect.bottom + 1),
            w: Math.round(Math.max(40, rect.width)),
            h: 3,
            orientation: 'horizontal'
          }
        };
      }
      return {
        kind: 'preview_root',
        label:
          payload.type === 'palette_node'
            ? `+ Drop ${payload.label} into Live Preview`
            : `↕ Move ${payload.nodeName} to Preview root`,
        accentMode: 'valid',
        highlightEl: previewMount,
        highlightClass: 'studio-dnd-surface-active',
        position: 'inside'
      };
    }

    if (
      (payload.type === 'state_field' || payload.type === 'action_node' || payload.type === 'schema_field') &&
      hoveredWidget &&
      hoveredNode
    ) {
      const name = payload.type === 'action_node' ? payload.actionName : payload.fieldName;
      return {
        kind: 'preview_widget',
        label: `⌖ Bind ${name} → ${hoveredNode.name}`,
        accentMode: 'valid-bind',
        highlightEl: hoveredWidget,
        highlightClass: 'studio-dnd-target-bind',
        targetId: hoveredNode.id
      };
    }

    if (payload.type === 'property_value' && hoveredWidget && hoveredNode) {
      return {
        kind: 'preview_widget',
        label: `🎨 Paint ${payload.propLabel} → ${hoveredNode.name}`,
        accentMode: 'valid-paint',
        highlightEl: hoveredWidget,
        highlightClass: 'studio-dnd-target-paint',
        targetId: hoveredNode.id
      };
    }

    if (payload.type === 'solution_module') {
      return {
        kind: 'preview_root',
        label: `+ Embed ${payload.moduleName} ref into active view`,
        accentMode: 'valid',
        highlightEl: previewMount,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // E0. Infinite Spatial Canvas Stage (`#scViewport`)
  const scVp = document.getElementById('scViewport');
  if (pointInEl(scVp, cx, cy)) {
    if (
      payload.type === 'solution_module' ||
      payload.type === 'multiview_tile' ||
      payload.type === 'workflow_card'
    ) {
      return {
        kind: 'spatial_canvas',
        label: `+ Place '${payload.moduleName}' on Infinite Canvas`,
        accentMode: 'valid',
        highlightEl: scVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
    if (payload.type === 'solution_folder' || payload.type === 'solution_project') {
      const label = payload.type === 'solution_folder' ? payload.folderPath : payload.projectName;
      return {
        kind: 'spatial_canvas',
        label: `+ Place ${Math.min(32, payload.moduleIds.length)} module(s) from '${label}' on Canvas`,
        accentMode: 'valid',
        highlightEl: scVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // E. Scratchpad Stage (`#spViewport`)
  const spVp = document.getElementById('spViewport');
  if (pointInEl(spVp, cx, cy)) {
    const hoveredCard = elAtPoint?.closest<HTMLElement>('.sp-card[data-sp-card]') || null;
    const hoveredDn = elAtPoint?.closest<HTMLElement>('.sp-data-node[data-sp-data]') || null;

    if (payload.type === 'scratchpad_card_field') {
      if (hoveredCard && hoveredCard.dataset.spCard !== payload.cardId) {
        const title = hoveredCard.querySelector('.sp-card-title')?.textContent?.trim() || 'Card';
        return {
          kind: 'scratchpad_card',
          label: `⇄ Wire ${payload.fieldName} → ${title}`,
          accentMode: 'valid-wire',
          highlightEl: hoveredCard,
          highlightClass: 'studio-dnd-target-wire',
          targetId: hoveredCard.dataset.spCard
        };
      }
      if (hoveredDn && hoveredDn.dataset.spData) {
        return {
          kind: 'scratchpad_data',
          label: `+ Copy ${payload.fieldName} into Data Node`,
          accentMode: 'valid-bind',
          highlightEl: hoveredDn,
          highlightClass: 'studio-dnd-target-bind',
          targetId: hoveredDn.dataset.spData
        };
      }
    }

    if (
      payload.type === 'solution_module' ||
      payload.type === 'multiview_tile' ||
      payload.type === 'workflow_card'
    ) {
      if (hoveredCard && hoveredCard.dataset.spCard) {
        const title = hoveredCard.querySelector('.sp-card-title')?.textContent?.trim() || 'Card';
        return {
          kind: 'scratchpad_card',
          label: `+ Insert '${payload.moduleName}' & sync with ${title}`,
          accentMode: 'valid-wire',
          highlightEl: hoveredCard,
          highlightClass: 'studio-dnd-target-wire',
          targetId: hoveredCard.dataset.spCard
        };
      }
      if (hoveredDn && hoveredDn.dataset.spData) {
        return {
          kind: 'scratchpad_data',
          label: `+ Insert '${payload.moduleName}' & wire Test Data`,
          accentMode: 'valid-bind',
          highlightEl: hoveredDn,
          highlightClass: 'studio-dnd-target-bind',
          targetId: hoveredDn.dataset.spData
        };
      }
      return {
        kind: 'scratchpad_canvas',
        label: `+ Insert '${payload.moduleName}' Preview Card`,
        accentMode: 'valid',
        highlightEl: spVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }

    if (payload.type === 'solution_folder' || payload.type === 'solution_project') {
      const count = Math.min(6, payload.moduleIds.length);
      return {
        kind: 'scratchpad_canvas',
        label: `+ Insert ${count} views & shared Fixture`,
        accentMode: 'valid',
        highlightEl: spVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }

    if (payload.type === 'state_field' || payload.type === 'property_value') {
      const fname = payload.type === 'state_field' ? payload.fieldName : payload.propKey;
      if (hoveredDn && hoveredDn.dataset.spData) {
        return {
          kind: 'scratchpad_data',
          label: `+ Add '${fname}' into Test Data Node`,
          accentMode: 'valid-bind',
          highlightEl: hoveredDn,
          highlightClass: 'studio-dnd-target-bind',
          targetId: hoveredDn.dataset.spData
        };
      }
      if (hoveredCard && hoveredCard.dataset.spCard) {
        return {
          kind: 'scratchpad_card',
          label: `⚡ Create '${fname}' Fixture & wire to Card`,
          accentMode: 'valid-bind',
          highlightEl: hoveredCard,
          highlightClass: 'studio-dnd-target-bind',
          targetId: hoveredCard.dataset.spCard
        };
      }
      return {
        kind: 'scratchpad_canvas',
        label: `+ Drop '${fname}' Test Data Node`,
        accentMode: 'valid-bind',
        highlightEl: spVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }

    if (payload.type === 'invariant_node') {
      return {
        kind: 'scratchpad_canvas',
        label: `✓ Attach Assertion '${payload.invariantName}'`,
        accentMode: 'valid',
        highlightEl: spVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }

    if (payload.type === 'palette_node') {
      return {
        kind: 'scratchpad_canvas',
        label: `+ Drop Test Node from ${payload.label}`,
        accentMode: 'valid',
        highlightEl: spVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // F. Multi-View Grid (`#mvGrid`)
  const mvGrid = document.getElementById('mvGrid');
  if (pointInEl(mvGrid, cx, cy)) {
    const hoveredTile = elAtPoint?.closest<HTMLElement>('.mv-tile[data-mv-tile-id]') || null;
    const hoveredFoot = elAtPoint?.closest<HTMLElement>('.mv-tile-foot') || null;
    const tileId = hoveredTile?.dataset.mvTileId || null;

    if (
      payload.type === 'state_field' &&
      hoveredTile &&
      tileId &&
      payload.moduleId &&
      payload.moduleId !== tileId
    ) {
      return {
        kind: 'multiview_tile_foot',
        label: `⇄ Sync '${payload.fieldName}' → Tile`,
        accentMode: 'valid-wire',
        highlightEl: hoveredTile,
        highlightClass: 'studio-dnd-target-wire',
        targetId: tileId
      };
    }

    if (
      payload.type === 'multiview_tile' ||
      payload.type === 'solution_module' ||
      payload.type === 'workflow_card'
    ) {
      const draggedModId = payload.moduleId;
      if (hoveredTile && tileId && tileId !== draggedModId) {
        if (hoveredFoot) {
          return {
            kind: 'multiview_tile_foot',
            label: `⇄ Wire ${payload.moduleName} → Tile`,
            accentMode: 'valid-wire',
            highlightEl: hoveredTile,
            highlightClass: 'studio-dnd-target-wire',
            targetId: tileId
          };
        }
        const rect = hoveredTile.getBoundingClientRect();
        const placeAfter = cx > rect.left + rect.width / 2;
        const tiles = Array.from(mvGrid.querySelectorAll<HTMLElement>('.mv-tile[data-mv-tile-id]'));
        const idx = tiles.indexOf(hoveredTile);
        return {
          kind: 'multiview_tile',
          label: `${payload.type === 'multiview_tile' ? '↕ Reorder' : '+ Pin'} ${placeAfter ? 'after' : 'before'} slot #${idx + 1}`,
          accentMode: 'valid',
          targetId: tileId,
          position: placeAfter ? 'after' : 'before',
          insertIndex: placeAfter ? idx + 1 : idx,
          insertLine: {
            x: Math.round(placeAfter ? rect.right + 3 : rect.left - 5),
            y: Math.round(rect.top + 6),
            w: 3,
            h: Math.round(Math.max(48, rect.height - 12)),
            orientation: 'vertical'
          }
        };
      }
      return {
        kind: 'multiview_grid',
        label: `+ Pin '${payload.moduleName}' to Multi-View Grid`,
        accentMode: 'valid',
        highlightEl: mvGrid,
        highlightClass: 'studio-dnd-surface-active',
        insertIndex: state.multiViewModuleIds.length
      };
    }

    if (payload.type === 'solution_folder' || payload.type === 'solution_project') {
      return {
        kind: 'multiview_grid',
        label: `+ Pin up to ${Math.min(6, payload.moduleIds.length)} views side-by-side`,
        accentMode: 'valid',
        highlightEl: mvGrid,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // G. App Flow Stage (`#afViewport`)
  const afVp = document.getElementById('afViewport');
  if (pointInEl(afVp, cx, cy)) {
    const hoveredAfNode = elAtPoint?.closest<HTMLElement>('.af-node[data-af-mod]') || null;
    if (
      payload.type === 'solution_module' ||
      payload.type === 'multiview_tile' ||
      payload.type === 'workflow_card'
    ) {
      if (hoveredAfNode && hoveredAfNode.dataset.afMod && hoveredAfNode.dataset.afMod !== payload.moduleId) {
        const targetName = hoveredAfNode.querySelector('.af-node-title')?.textContent?.trim() || hoveredAfNode.dataset.afMod;
        return {
          kind: 'flow_node',
          label: `⇄ Wire ${payload.moduleName} → ${targetName}`,
          accentMode: 'valid-wire',
          highlightEl: hoveredAfNode,
          highlightClass: 'studio-dnd-target-wire',
          targetId: hoveredAfNode.dataset.afMod
        };
      }
      return {
        kind: 'flow_canvas',
        label: `⌖ Position '${payload.moduleName}' on Flow Canvas`,
        accentMode: 'valid',
        highlightEl: afVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
    if (payload.type === 'solution_folder' || payload.type === 'solution_project') {
      return {
        kind: 'flow_canvas',
        label:
          payload.type === 'solution_folder'
            ? `⌖ Focus Flow on folder '${payload.folderPath}'`
            : `⌖ Focus Flow on project '${payload.projectName}'`,
        accentMode: 'valid',
        highlightEl: afVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
    if (payload.type === 'palette_node') {
      return {
        kind: 'flow_canvas',
        label: `+ Create new module from ${payload.label} on Flow`,
        accentMode: 'valid',
        highlightEl: afVp,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // H. Interactive Prototype Stage (`#prototypeStage`)
  const protoStage = document.getElementById('prototypeStage');
  if (
    pointInEl(protoStage, cx, cy) &&
    (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card')
  ) {
    const navCard = elAtPoint?.closest<HTMLElement>('.proto-nav-card');
    if (navCard && payload.moduleId !== state.prototypeModuleId) {
      return {
        kind: 'prototype_transitions',
        label: `⇄ Wire Prototype transition → ${payload.moduleName}`,
        accentMode: 'valid-wire',
        highlightEl: navCard,
        highlightClass: 'studio-dnd-target-wire'
      };
    }
    const devFrame = protoStage.querySelector<HTMLElement>('.proto-device-frame') || protoStage;
    return {
      kind: 'prototype_screen',
      label: `▶ Navigate Prototype to '${payload.moduleName}'`,
      accentMode: 'valid',
      highlightEl: devFrame,
      highlightClass: 'studio-dnd-surface-active'
    };
  }

  // I. Workflow Stages Board (`#workflowStage`)
  const wfStage = document.getElementById('workflowStage');
  if (
    pointInEl(wfStage, cx, cy) &&
    (payload.type === 'solution_module' || payload.type === 'workflow_card' || payload.type === 'multiview_tile')
  ) {
    const targetCard = elAtPoint?.closest<HTMLElement>('.wf-stage-card[data-wf-card-mod]');
    if (targetCard && targetCard.dataset.wfCardMod && targetCard.dataset.wfCardMod !== payload.moduleId) {
      return {
        kind: 'workflow_card',
        label: `⇄ Wire ${payload.moduleName} → ${targetCard.dataset.wfCardName || 'Module'}`,
        accentMode: 'valid-wire',
        highlightEl: targetCard,
        highlightClass: 'studio-dnd-target-wire',
        targetId: targetCard.dataset.wfCardMod
      };
    }
    const targetLane = elAtPoint?.closest<HTMLElement>('.wf-lane[data-wf-lane]');
    if (targetLane && targetLane.dataset.wfLane) {
      const laneName = targetLane.querySelector('.wf-lane-title')?.textContent?.trim() || targetLane.dataset.wfLane;
      return {
        kind: 'workflow_lane',
        label: `Move '${payload.moduleName}' → ${laneName}`,
        accentMode: 'valid',
        highlightEl: targetLane,
        highlightClass: 'studio-dnd-lane-over',
        targetId: targetLane.dataset.wfLane
      };
    }
  }

  // J. CAD Explode Stage (`#explodeStage`)
  const explodeStage = document.getElementById('explodeStage');
  if (pointInEl(explodeStage, cx, cy)) {
    if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
      return {
        kind: 'explode_stage',
        label: `❖ Explode '${payload.moduleName}' in 3D CAD Layers`,
        accentMode: 'valid',
        highlightEl: explodeStage,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
    if (payload.type === 'palette_node') {
      return {
        kind: 'explode_stage',
        label: `+ Add ${payload.label} into 3D Exploded Assembly`,
        accentMode: 'valid',
        highlightEl: explodeStage,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // K. 3D Orbit Stage (`#orbit3dStage`)
  const orbitStage = document.getElementById('orbit3dStage');
  if (pointInEl(orbitStage, cx, cy)) {
    if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
      return {
        kind: 'orbit3d_stage',
        label: `🧊 Inspect '${payload.moduleName}' in 3D Orbit`,
        accentMode: 'valid',
        highlightEl: orbitStage,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
    if (payload.type === 'action_node') {
      return {
        kind: 'orbit3d_stage',
        label: `⚡ Dispatch '${payload.actionName}' & record 3D Slab`,
        accentMode: 'valid-bind',
        highlightEl: orbitStage,
        highlightClass: 'studio-dnd-surface-active'
      };
    }
  }

  // K2. WYSIWYG Vector Design Canvas (`#designStage #vdViewport` — works in BOTH Design & Split Graph|Design modes!)
  const designStageEl = document.getElementById('designStage');
  const designVp = designStageEl && !designStageEl.hidden ? designStageEl.querySelector<HTMLElement>('#vdViewport') : null;
  if (pointInEl(designVp, cx, cy)) {
    const hoveredLayerEl = elAtPoint?.closest<HTMLElement>('#vdViewport [data-vd-layer]') || null;
    const hoveredLayerId = hoveredLayerEl?.dataset.vdLayer || null;
    const hoveredNode = hoveredLayerId ? getNodeById(state.nodes, hoveredLayerId) : null;

    if (payload.type === 'palette_node') {
      const isTplScope = state.nodes.some((n) => n.kind === 'tpl_root' || n.kind === 'tpl_part');
      const cap = classifyNodeForDesignCanvas(payload.kind, isTplScope);
      if (!cap.valid) {
        clearDesignGuidesOverlay();
        return {
          kind: 'design_invalid',
          label: `⊘ ${payload.label}: ${cap.reason || 'Non-UI node — drop onto ◈ Graph Canvas'}`,
          accentMode: 'invalid',
          highlightEl: designVp,
          highlightClass: 'vd-drop-invalid'
        };
      }

      if ((cap.role === 'design_modifier' || cap.role === 'style_token') && hoveredNode && hoveredLayerEl) {
        clearDesignGuidesOverlay();
        return {
          kind: 'design_layer',
          label: `🎨 Apply ${payload.label} → "${hoveredNode.name}"`,
          accentMode: 'valid-paint',
          highlightEl: hoveredLayerEl,
          highlightClass: 'studio-dnd-target-paint',
          targetId: hoveredNode.id
        };
      }
      if (cap.role === 'design_variable') {
        clearDesignGuidesOverlay();
        return {
          kind: 'design_canvas',
          label: `+ Add Token ${payload.label} to Design Variables`,
          accentMode: 'valid-bind',
          highlightEl: designVp,
          highlightClass: 'studio-dnd-surface-active'
        };
      }

      // Container / Panel-Aware Drop Slot Solver + Live Panel Helper Guides + Control Alignment Guides!
      const plan = previewDesignDropSlotAtClient(state, cx, cy, { draggedKind: payload.kind });
      if (plan.targetContainerId) {
        const containerEl = designStageEl?.querySelector<HTMLElement>(`[data-vd-layer="${plan.targetContainerId}"]`) || hoveredLayerEl;
        return {
          kind: 'design_layer',
          label: `⬇ ${payload.label} → ${plan.slotLabel}`,
          accentMode: 'valid',
          highlightEl: containerEl || designVp,
          highlightClass: containerEl ? 'vd-drop-target' : 'studio-dnd-surface-active',
          targetId: plan.targetContainerId,
          insertIndex: plan.insertIndex,
          dockZone: plan.dockZone
        };
      }
      return {
        kind: 'design_canvas',
        label: `🎨 ${payload.label} → ${plan.slotLabel}`,
        accentMode: 'valid',
        highlightEl: designVp,
        highlightClass: 'studio-dnd-surface-active',
        targetId: null,
        insertIndex: plan.insertIndex
      };
    }

    if (
      hoveredNode &&
      hoveredLayerEl &&
      (payload.type === 'state_field' || payload.type === 'action_node' || payload.type === 'property_value' || payload.type === 'schema_field')
    ) {
      const isPaint = payload.type === 'property_value';
      const srcLabel =
        payload.type === 'property_value'
          ? payload.propLabel
          : payload.type === 'action_node'
            ? payload.actionName
            : payload.fieldName;
      return {
        kind: 'design_layer',
        label: isPaint ? `🎨 Paint ${srcLabel} → "${hoveredNode.name}"` : `⌖ Bind ${srcLabel} → "${hoveredNode.name}"`,
        accentMode: isPaint ? 'valid-paint' : 'valid-bind',
        highlightEl: hoveredLayerEl,
        highlightClass: isPaint ? 'studio-dnd-target-paint' : 'studio-dnd-target-bind',
        targetId: hoveredNode.id
      };
    }
  }

  // L. Graph Canvas (`#canvasViewport`)
  const canvasVp = document.getElementById('canvasViewport');
  if (pointInEl(canvasVp, cx, cy)) {
    const hoveredGraphNode = elAtPoint?.closest<HTMLElement>('.graph-node[data-node-id]') || null;
    if (
      hoveredGraphNode &&
      hoveredGraphNode.dataset.nodeId &&
      (payload.type === 'state_field' ||
        payload.type === 'action_node' ||
        payload.type === 'property_value' ||
        payload.type === 'schema_field')
    ) {
      const targetNode = getNodeById(state.nodes, hoveredGraphNode.dataset.nodeId);
      if (targetNode) {
        const isPaint = payload.type === 'property_value';
        const srcLabel =
          payload.type === 'property_value'
            ? payload.propLabel
            : payload.type === 'action_node'
              ? payload.actionName
              : payload.fieldName;
        return {
          kind: 'graph_node',
          label: isPaint ? `🎨 Paint ${srcLabel} → ${targetNode.name}` : `⌖ Wire ${srcLabel} → ${targetNode.name}`,
          accentMode: isPaint ? 'valid-paint' : 'valid-bind',
          highlightEl: hoveredGraphNode,
          highlightClass: isPaint ? 'studio-dnd-target-paint' : 'studio-dnd-target-bind',
          targetId: targetNode.id
        };
      }
    }

    if (
      payload.type === 'palette_node' ||
      payload.type === 'solution_module' ||
      payload.type === 'state_field' ||
      payload.type === 'schema_field'
    ) {
      return {
        kind: 'graph_canvas',
        label:
          payload.type === 'solution_module'
            ? `+ Drop Ref_${payload.moduleName} on Graph`
            : payload.type === 'palette_node'
              ? `+ Place ${payload.label} on Graph`
              : `+ Spawn bound view for '${payload.fieldName}'`,
        accentMode: 'valid'
      };
    }
  }

  return {
    kind: 'none',
    label: 'Drag over any Stage, Preview, Scratchpad, Flow, or Inspector',
    accentMode: 'none'
  };
}

let universalDndInitialized = false;

/**
 * Initializes the Unified Universal Studio WYSIWYG Drag & Drop System across ALL panels and ALL modes.
 * Preserves 100% of Graph Canvas magnetic auto-connect & wire-splitting while unlocking universal
 * cross-panel dragging for Solution items, Palette nodes, States, Actions, Invariants, Properties,
 * Resource Tokens, Schema fields, Live Preview widgets, Multi-View tiles, and Workflow cards.
 */
export function initUniversalStudioDragDrop(
  state: StudioState,
  callbacks: StudioCallbacks,
  helpers: CanvasGeometryHelpers
): void {
  if (universalDndInitialized) return;
  universalDndInitialized = true;

  // Wire Preview WYSIWYG Design Mode button
  const designBtn = document.getElementById('previewDesignBtn');
  designBtn?.addEventListener('click', () => {
    setPreviewDesignMode(!isPreviewDesignMode());
  });

  let suppressClickUntil = 0;
  document.addEventListener(
    'click',
    (e) => {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // Persistent insertion line element
  const insertLineEl = document.createElement('div');
  insertLineEl.className = 'studio-dnd-insert-line';
  insertLineEl.hidden = true;
  document.body.appendChild(insertLineEl);

  let activePointerId: number | null = null;

  document.addEventListener('pointerdown', (startEvent) => {
    if (startEvent.button !== 0 || activePointerId !== null) return;

    const extracted = extractDragPayloadFromTarget(startEvent, state);
    if (!extracted) return;

    const { payload, sourceEl } = extracted;
    const pointerId = startEvent.pointerId;
    const startX = startEvent.clientX;
    const startY = startEvent.clientY;
    let lastX = startX;
    let lastY = startY;
    let altKey = startEvent.altKey;
    let active = false;

    let pillGhostEl: HTMLElement | null = null;
    let pillActionEl: HTMLElement | null = null;
    let canvasGhostEl: HTMLElement | null = null;
    let canvasStatusPill: HTMLElement | null = null;
    let canvasPreviewNode: GraphNode | null = null;
    let canvasFeedback: DragDropFeedback | null = null;
    let autoPanRaf: number | null = null;

    let currentHighlightEl: HTMLElement | null = null;
    let currentHighlightCls = '';
    let latestResolved: ResolvedDropTarget = { kind: 'none', label: '', accentMode: 'none' };

    const canvasViewport = document.getElementById('canvasViewport');

    const clearHighlight = () => {
      if (currentHighlightEl && currentHighlightCls) {
        currentHighlightEl.classList.remove(currentHighlightCls);
      }
      currentHighlightEl = null;
      currentHighlightCls = '';
      insertLineEl.hidden = true;
    };

    const getCanvasNodeKindAndProps = (): { kind: NodeKind; extraProps?: Partial<GraphNode> } | null => {
      if (payload.type === 'palette_node') {
        return { kind: payload.kind, extraProps: payload.extraProps };
      }
      if (payload.type === 'solution_module' && payload.moduleId !== state.activeModuleId) {
        const found = findModuleInSolution(state.solution, payload.moduleId);
        if (!found) return null;
        const exportsList = extractModuleExports(found.module);
        const primaryExport = exportsList[0];
        const pt = primaryExport?.portType;
        const leanType: 'Nat' | 'Int' | 'String' | 'Bool' =
          pt === 'Nat' || pt === 'Int' || pt === 'String' || pt === 'Bool' ? pt : 'Nat';
        return {
          kind: 'module_ref',
          extraProps: {
            name: `Ref_${found.module.name}`,
            targetModuleId: found.module.id,
            targetModuleName: found.module.name,
            importedSymbol: primaryExport?.name || 'export',
            leanType
          }
        };
      }
      return null;
    };

    const updateDragVisuals = () => {
      if (!active || !pillGhostEl || !pillActionEl) return;
      clearHighlight();

      latestResolved = resolveDropTarget(lastX, lastY, payload, state);
      if (latestResolved.kind !== 'design_canvas' && latestResolved.kind !== 'design_layer') {
        clearDesignGuidesOverlay();
      }

      // Rich Graph Canvas live wire-splitting & magnetic auto-connect preview!
      const canvasSpec = getCanvasNodeKindAndProps();
      if (latestResolved.kind === 'graph_canvas' && canvasSpec && canvasViewport && !canvasViewport.hidden) {
        if (!canvasPreviewNode) {
          const count = state.nodes.filter((n) => n.kind === canvasSpec.kind).length + 1;
          canvasPreviewNode = Object.assign(
            createDefaultNode(canvasSpec.kind, count, 0, 0),
            canvasSpec.extraProps || {}
          ) as GraphNode;
          canvasGhostEl = buildGhostCardEl(canvasPreviewNode);
          canvasStatusPill = canvasGhostEl.querySelector<HTMLElement>('.ghost-status-pill');
          document.body.appendChild(canvasGhostEl);
        }
        pillGhostEl.hidden = true;
        if (canvasGhostEl) canvasGhostEl.hidden = false;
        canvasViewport.classList.add('dnd-active');

        const cardW = canvasPreviewNode.kind === 'reroute' ? 32 : NODE_CARD_WIDTH;
        const cardH = canvasPreviewNode.kind === 'reroute' ? 32 : NODE_CARD_HEIGHT;
        const worldPtr = helpers.clientToWorld(state, lastX, lastY);
        let wx = Math.round(worldPtr.x - cardW / 2);
        let wy = Math.round(worldPtr.y - cardH / 2);
        if (state.snapToGrid) {
          wx = snapCoord(wx);
          wy = snapCoord(wy);
        }
        canvasPreviewNode.x = wx;
        canvasPreviewNode.y = wy;

        canvasFeedback = evaluateDropFeedback(state, canvasPreviewNode, {
          pointerWorldX: worldPtr.x,
          pointerWorldY: worldPtr.y,
          allowAutoConnect: true,
          altSuppress: altKey,
          getPortCoords: helpers.getPortWorldCoords,
          getRoutedEdge: helpers.getRoutedEdge
        });

        const vpRect = canvasViewport.getBoundingClientRect();
        const screenX = vpRect.left + state.panX + canvasPreviewNode.x * state.zoom;
        const screenY = vpRect.top + state.panY + canvasPreviewNode.y * state.zoom;
        const visualScale = Math.max(0.45, Math.min(1.5, state.zoom));
        if (canvasGhostEl && canvasStatusPill) {
          canvasGhostEl.className = `palette-drag-ghost mode-${canvasFeedback.mode}${canvasPreviewNode.kind === 'reroute' ? ' mode-reroute' : ''}`;
          canvasGhostEl.style.transform = `translate3d(${Math.round(screenX)}px, ${Math.round(screenY)}px, 0) scale(${visualScale})`;
          canvasStatusPill.textContent = canvasFeedback.statusLabel;
        }
        renderDropFeedback(state, canvasFeedback, helpers);
        return;
      }

      // Leaving Graph Canvas -> hide Canvas ghost, show universal WYSIWYG pill ghost!
      clearDropFeedback();
      canvasFeedback = null;
      canvasViewport?.classList.remove('dnd-active');
      if (canvasGhostEl) canvasGhostEl.hidden = true;
      pillGhostEl.hidden = false;

      pillGhostEl.className = `studio-dnd-ghost${latestResolved.accentMode !== 'none' ? ` ${latestResolved.accentMode}` : ''}`;
      pillActionEl.textContent = latestResolved.label;
      const gx = Math.min(window.innerWidth - 220, Math.max(8, Math.round(lastX + 14)));
      const gy = Math.min(window.innerHeight - 64, Math.max(8, Math.round(lastY + 14)));
      pillGhostEl.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;

      if (latestResolved.highlightEl && latestResolved.highlightClass) {
        currentHighlightEl = latestResolved.highlightEl;
        currentHighlightCls = latestResolved.highlightClass;
        currentHighlightEl.classList.add(currentHighlightCls);
      }

      if (latestResolved.insertLine) {
        const l = latestResolved.insertLine;
        insertLineEl.className = `studio-dnd-insert-line ${l.orientation}`;
        insertLineEl.style.left = `${l.x}px`;
        insertLineEl.style.top = `${l.y}px`;
        insertLineEl.style.width = `${l.w}px`;
        insertLineEl.style.height = `${l.h}px`;
        insertLineEl.hidden = false;
      }
    };

    const runAutoPanLoop = () => {
      if (!active) {
        autoPanRaf = null;
        return;
      }
      if (canvasViewport && !canvasViewport.hidden && latestResolved.kind === 'graph_canvas') {
        const vpRect = canvasViewport.getBoundingClientRect();
        const { vx, vy } = computeEdgeAutoPanDelta(vpRect, lastX, lastY);
        if (vx !== 0 || vy !== 0) {
          state.panX += vx;
          state.panY += vy;
          helpers.applyCanvasTransform(state, callbacks);
          updateDragVisuals();
        }
      } else if (latestResolved.kind === 'design_canvas' || latestResolved.kind === 'design_layer') {
        const designVpEl = document.querySelector<HTMLElement>('#designStage #vdViewport');
        if (designVpEl) {
          const vpRect = designVpEl.getBoundingClientRect();
          const { vx, vy } = computeEdgeAutoPanDelta(vpRect, lastX, lastY);
          if (vx !== 0 || vy !== 0) {
            panDesignCanvasBy(vx, vy);
            updateDragVisuals();
          }
        }
      }
      autoPanRaf = requestAnimationFrame(runAutoPanLoop);
    };

    const executeDrop = (resolved: ResolvedDropTarget, cx: number, cy: number) => {
      switch (resolved.kind) {
        case 'inspector_input': {
          const inp = resolved.highlightEl as HTMLInputElement | HTMLTextAreaElement | null;
          if (inp) injectBindingIntoInspectorInput(inp, payload);
          return;
        }
        case 'explorer_folder': {
          if (payload.type === 'solution_module' && resolved.targetId) {
            moveModuleInExplorer(payload.moduleId, resolved.targetId, resolved.secondaryId || 'Views');
          }
          return;
        }
        case 'doc_tabs': {
          if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
            callbacks.openModuleTab(payload.moduleId);
            showToast(`Opened '${payload.moduleName}' in Editor Tab`);
          }
          return;
        }
        case 'design_invalid': {
          if (payload.type === 'palette_node') {
            showToast(resolved.label);
            announceDndStatus(resolved.label);
          }
          return;
        }
        case 'design_canvas':
        case 'design_layer': {
          if (payload.type === 'palette_node') {
            const res = dropPaletteNodeOntoDesignStage(
              state,
              { refreshAll: callbacks.refreshAll, showToast: (m) => showToast(m) },
              {
                kind: payload.kind,
                clientX: cx,
                clientY: cy,
                targetLayerNodeId: resolved.targetId || null,
                insertIndex: resolved.insertIndex,
                dockZone: resolved.dockZone,
                extraProps: payload.extraProps
              }
            );
            announceDndStatus(res.summary);
          } else if (
            (payload.type === 'state_field' || payload.type === 'action_node' || payload.type === 'schema_field') &&
            resolved.targetId
          ) {
            bindFieldOrActionToPreviewWidget(state, callbacks, payload, resolved.targetId);
          } else if (payload.type === 'property_value' && resolved.targetId) {
            applyPropertyOrTokenToNode(state, callbacks, payload, resolved.targetId);
          }
          return;
        }
        case 'preview_widget':
        case 'preview_root': {
          if (payload.type === 'palette_node') {
            dropPaletteNodeOntoPreview(
              state,
              callbacks,
              payload.kind,
              resolved.targetId || null,
              resolved.position || 'inside',
              payload.extraProps
            );
          } else if (payload.type === 'preview_widget') {
            reorderOrReparentPreviewWidget(
              state,
              callbacks,
              payload.nodeId,
              resolved.targetId || null,
              resolved.position || 'inside'
            );
          } else if (
            (payload.type === 'state_field' || payload.type === 'action_node' || payload.type === 'schema_field') &&
            resolved.targetId
          ) {
            bindFieldOrActionToPreviewWidget(state, callbacks, payload, resolved.targetId);
          } else if (payload.type === 'property_value' && resolved.targetId) {
            applyPropertyOrTokenToNode(state, callbacks, payload, resolved.targetId);
          } else if (payload.type === 'solution_module') {
            const spec = getCanvasNodeKindAndProps();
            if (spec) {
              callbacks.dropNodeFromPalette(spec.kind, { x: 420, y: 120 }, { extraProps: spec.extraProps });
            }
          }
          return;
        }
        case 'spatial_canvas': {
          if (
            payload.type === 'solution_module' ||
            payload.type === 'multiview_tile' ||
            payload.type === 'workflow_card'
          ) {
            dropModuleOntoSpatialCanvas(state, callbacks, payload.moduleId, cx, cy);
          } else if (payload.type === 'solution_folder') {
            dropModulesBatchOntoSpatialCanvas(state, callbacks, payload.moduleIds, cx, cy, payload.folderPath);
          } else if (payload.type === 'solution_project') {
            dropModulesBatchOntoSpatialCanvas(state, callbacks, payload.moduleIds, cx, cy, payload.projectName);
          }
          return;
        }
        case 'scratchpad_card':
        case 'scratchpad_data':
        case 'scratchpad_canvas': {
          if (payload.type === 'scratchpad_card_field') {
            if (resolved.kind === 'scratchpad_card' && resolved.targetId) {
              wireScratchpadCardFieldToCard(state, callbacks, payload.cardId, payload.fieldName, resolved.targetId);
            } else if (resolved.kind === 'scratchpad_data' && resolved.targetId) {
              dropStateFieldOntoScratchpad(state, callbacks, payload.fieldName, payload.currentValue, cx, cy, {
                targetDataNodeId: resolved.targetId
              });
            }
          } else if (
            payload.type === 'solution_module' ||
            payload.type === 'multiview_tile' ||
            payload.type === 'workflow_card'
          ) {
            dropModuleOntoScratchpad(state, callbacks, payload.moduleId, cx, cy, {
              targetCardId: resolved.kind === 'scratchpad_card' ? resolved.targetId : null,
              targetDataNodeId: resolved.kind === 'scratchpad_data' ? resolved.targetId : null
            });
          } else if (payload.type === 'solution_folder') {
            dropModulesBatchOntoScratchpad(state, callbacks, payload.moduleIds, payload.folderPath, cx, cy);
          } else if (payload.type === 'solution_project') {
            dropModulesBatchOntoScratchpad(state, callbacks, payload.moduleIds, payload.projectName, cx, cy);
          } else if (payload.type === 'state_field') {
            dropStateFieldOntoScratchpad(state, callbacks, payload.fieldName, payload.currentValue, cx, cy, {
              targetDataNodeId: resolved.kind === 'scratchpad_data' ? resolved.targetId : null,
              targetCardId: resolved.kind === 'scratchpad_card' ? resolved.targetId : null
            });
          } else if (payload.type === 'property_value') {
            dropStateFieldOntoScratchpad(state, callbacks, payload.propKey, payload.value, cx, cy, {
              targetDataNodeId: resolved.kind === 'scratchpad_data' ? resolved.targetId : null,
              targetCardId: resolved.kind === 'scratchpad_card' ? resolved.targetId : null
            });
          } else if (payload.type === 'invariant_node') {
            dropInvariantOntoScratchpad(state, callbacks, payload.invariantName, payload.expr, payload.moduleId);
          } else if (payload.type === 'palette_node') {
            dropPaletteNodeOntoScratchpad(state, callbacks, payload.kind, cx, cy);
          }
          return;
        }
        case 'multiview_tile':
        case 'multiview_tile_foot':
        case 'multiview_grid': {
          if (payload.type === 'state_field' && resolved.targetId && payload.moduleId) {
            wireMultiViewModules(state, callbacks, payload.moduleId, resolved.targetId, 'state_sync', payload.fieldName);
          } else if (resolved.kind === 'multiview_tile_foot' && resolved.targetId) {
            if (payload.type === 'multiview_tile' || payload.type === 'solution_module' || payload.type === 'workflow_card') {
              wireMultiViewModules(state, callbacks, payload.moduleId, resolved.targetId, 'navigate');
            }
          } else if (payload.type === 'multiview_tile' && resolved.targetId) {
            reorderMultiViewTile(state, callbacks, payload.moduleId, resolved.targetId, resolved.position === 'after');
          } else if (payload.type === 'solution_module' || payload.type === 'workflow_card') {
            dropModuleOntoMultiView(state, callbacks, payload.moduleId, resolved.insertIndex);
          } else if (payload.type === 'solution_folder') {
            dropModulesBatchOntoMultiView(state, callbacks, payload.moduleIds, payload.folderPath);
          } else if (payload.type === 'solution_project') {
            dropModulesBatchOntoMultiView(state, callbacks, payload.moduleIds, payload.projectName);
          }
          return;
        }
        case 'flow_node':
        case 'flow_canvas': {
          if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
            dropModuleOntoAppFlow(
              state,
              callbacks,
              payload.moduleId,
              cx,
              cy,
              resolved.kind === 'flow_node' ? resolved.targetId : null
            );
          } else if (payload.type === 'solution_folder') {
            dropFolderOrProjectOntoAppFlow(state, callbacks, payload.projectId, payload.folderPath);
          } else if (payload.type === 'solution_project') {
            dropFolderOrProjectOntoAppFlow(state, callbacks, payload.projectId);
          } else if (payload.type === 'palette_node') {
            dropPaletteNodeOntoAppFlow(state, callbacks, payload.kind, cx, cy);
          }
          return;
        }
        case 'prototype_transitions':
        case 'prototype_screen': {
          if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
            dropModuleOntoPrototype(
              state,
              callbacks,
              payload.moduleId,
              resolved.kind === 'prototype_transitions' ? 'transitions' : 'screen'
            );
          }
          return;
        }
        case 'workflow_card': {
          if (
            (payload.type === 'solution_module' || payload.type === 'workflow_card' || payload.type === 'multiview_tile') &&
            resolved.targetId
          ) {
            wireModulesInWorkflow(state, callbacks, payload.moduleId, resolved.targetId);
          }
          return;
        }
        case 'workflow_lane': {
          if (
            (payload.type === 'solution_module' || payload.type === 'workflow_card' || payload.type === 'multiview_tile') &&
            resolved.targetId
          ) {
            dropModuleOntoWorkflowLane(state, callbacks, payload.moduleId, resolved.targetId as 'vm' | 'comp' | 'screen');
          }
          return;
        }
        case 'explode_stage': {
          if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
            dropModuleOntoExplode(state, callbacks, payload.moduleId);
          } else if (payload.type === 'palette_node') {
            callbacks.dropNodeFromPalette(payload.kind, { x: 420, y: 120 }, { extraProps: payload.extraProps });
          }
          return;
        }
        case 'orbit3d_stage': {
          if (payload.type === 'solution_module' || payload.type === 'multiview_tile' || payload.type === 'workflow_card') {
            dropModuleOntoOrbit3D(state, callbacks, payload.moduleId);
          } else if (payload.type === 'action_node') {
            dropActionOntoOrbit3D(state, callbacks, payload.nodeId);
          }
          return;
        }
        case 'graph_node': {
          if (resolved.targetId) {
            if (payload.type === 'property_value') {
              applyPropertyOrTokenToNode(state, callbacks, payload, resolved.targetId);
            } else if (payload.type === 'state_field' || payload.type === 'action_node' || payload.type === 'schema_field') {
              bindFieldOrActionToPreviewWidget(state, callbacks, payload, resolved.targetId);
            }
          }
          return;
        }
        case 'graph_canvas': {
          const canvasSpec = getCanvasNodeKindAndProps();
          if (canvasSpec && canvasPreviewNode) {
            callbacks.dropNodeFromPalette(
              canvasSpec.kind,
              { x: canvasPreviewNode.x, y: canvasPreviewNode.y },
              {
                wirePlan: canvasFeedback?.wirePlan ?? null,
                autoConnects: canvasFeedback?.autoConnects ?? [],
                extraProps: canvasSpec.extraProps
              }
            );
          } else if (payload.type === 'state_field') {
            const worldPtr = helpers.clientToWorld(state, cx, cy);
            const targetKind: NodeKind =
              payload.valueKind === 'collection' || payload.valueKind === 'datasource' || payload.valueKind === 'data_query'
                ? 'list'
                : payload.valueKind === 'predicate'
                  ? 'badge'
                  : 'text';
            const extraProps: Partial<GraphNode> =
              targetKind === 'text'
                ? ({ template: `${payload.fieldName}: {${payload.fieldName}}` } as Partial<GraphNode>)
                : targetKind === 'badge'
                  ? ({ label: `${payload.fieldName}` } as Partial<GraphNode>)
                  : {};
            callbacks.dropNodeFromPalette(
              targetKind,
              { x: snapCoord(Math.round(worldPtr.x - 100)), y: snapCoord(Math.round(worldPtr.y - 40)) },
              { extraProps }
            );
            const spawned = state.nodes[state.nodes.length - 1];
            if (spawned) {
              bindFieldOrActionToPreviewWidget(state, callbacks, payload, spawned.id);
            }
          } else if (payload.type === 'schema_field') {
            const worldPtr = helpers.clientToWorld(state, cx, cy);
            callbacks.dropNodeFromPalette(
              'text',
              { x: snapCoord(Math.round(worldPtr.x - 100)), y: snapCoord(Math.round(worldPtr.y - 40)) },
              { extraProps: { template: `{${payload.fieldName}}` } as Partial<GraphNode> }
            );
          }
          return;
        }
      }
    };

    const cleanup = (cancelled: boolean) => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      if (autoPanRaf !== null) {
        cancelAnimationFrame(autoPanRaf);
        autoPanRaf = null;
      }
      document.documentElement.classList.remove('studio-dnd-grabbing');
      sourceEl.classList.remove('dnd-source-dragging');
      canvasViewport?.classList.remove('dnd-active');
      clearHighlight();
      clearDropFeedback();
      clearDesignGuidesOverlay();
      pillGhostEl?.remove();
      canvasGhostEl?.remove();
      pillGhostEl = null;
      canvasGhostEl = null;
      activePointerId = null;
      if (active) {
        suppressClickUntil = Date.now() + 240;
        if (cancelled) {
          callbacks.announceCanvasStatus('Cancelled drag');
          announceDndStatus('Cancelled drag');
        }
      }
      active = false;
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && active) {
        ev.preventDefault();
        cleanup(true);
        return;
      }
      if (ev.altKey !== altKey) {
        altKey = ev.altKey;
        updateDragVisuals();
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      lastX = ev.clientX;
      lastY = ev.clientY;
      altKey = ev.altKey;

      if (!active) {
        if (Math.hypot(lastX - startX, lastY - startY) < 6) return;
        active = true;
        activePointerId = pointerId;
        document.documentElement.classList.add('studio-dnd-grabbing');
        sourceEl.classList.add('dnd-source-dragging');

        const meta = getPayloadMeta(payload);
        pillGhostEl = document.createElement('div');
        pillGhostEl.className = 'studio-dnd-ghost';
        pillGhostEl.style.setProperty('--dnd-accent', meta.color);
        pillGhostEl.innerHTML = `
          <div class="studio-dnd-ghost-head">
            <span class="studio-dnd-ghost-dot"></span>
            <span>${escapeHtml(meta.title)}</span>
            <span class="studio-dnd-ghost-kind">${escapeHtml(meta.badge)}</span>
          </div>
          <div class="studio-dnd-ghost-action">Drag to any view, stage, or property…</div>
        `;
        pillActionEl = pillGhostEl.querySelector<HTMLElement>('.studio-dnd-ghost-action');
        document.body.appendChild(pillGhostEl);
        autoPanRaf = requestAnimationFrame(runAutoPanLoop);
      }

      updateDragVisuals();
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      lastX = ev.clientX;
      lastY = ev.clientY;
      altKey = ev.altKey;
      const shouldCommit = active && latestResolved.kind !== 'none';
      const resolvedCopy = { ...latestResolved };
      cleanup(false);
      if (shouldCommit) {
        executeDrop(resolvedCopy, lastX, lastY);
      }
    };

    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup(true);
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
  });
}
