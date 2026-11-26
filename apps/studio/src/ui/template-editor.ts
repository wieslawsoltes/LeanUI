import {
  autoLayoutControlTemplateGraph,
  cloneGraph,
  controlTemplateToGraph,
  escapeHtml,
  evaluateFullEnv,
  extractTemplatePropRefs,
  extractTemplateResourceKeys,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  graphToControlTemplate,
  interpolateTemplateString,
  resolveResourceToken,
  uid,
  type ControlTemplateGraph,
  type ControlTemplateGraphNode,
  type ControlTemplateNode,
  type ControlTemplatePartKind,
  type ResourceBundleNode,
  type TemplatePropType
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl, showToast } from './dom.js';

const PART_KINDS: ControlTemplatePartKind[] = [
  'text',
  'badge',
  'button',
  'icon',
  'progress',
  'divider',
  'content_presenter',
  'border',
  'stack',
  'row'
];

const PART_DEFAULTS: Record<ControlTemplatePartKind, () => Partial<ControlTemplateGraphNode>> = {
  text: () => ({ text: '{tpl:title}', fg: '{res:surfaceFg}', fontSize: '14px' }),
  badge: () => ({ text: 'VERIFIED', bg: '{res:brandAccent}', fg: '#ffffff' }),
  button: () => ({ text: 'Action', bg: '{res:brandAccent}', fg: '#ffffff' }),
  icon: () => ({ text: '✦', fg: '{res:brandAccent}', fontSize: '18px' }),
  progress: () => ({ valueExpr: '72', bg: '{res:brandAccent}' }),
  divider: () => ({}),
  content_presenter: () => ({ padding: '6px 0 0 0' }),
  border: () => ({ text: 'Container Border', border: '{res:brandAccent}', radius: '8px', padding: '8px' }),
  stack: () => ({ text: 'Stack Region', padding: '4px 0' }),
  row: () => ({ text: 'Row Region', padding: '4px 0' })
};

type SimVisualState = 'normal' | 'hover' | 'active' | 'disabled' | 'checked';
type DesignerViewMode = 'split' | 'graph' | 'preview';
type EditableField = 'text' | 'bg' | 'fg' | 'border' | 'radius' | 'padding' | 'fontSize' | 'valueExpr';

interface PortSpec {
  id: string;
  label: string;
  color: string;
  multi?: boolean;
}

interface PendingWire {
  nodeId: string;
  portId: string;
  dir: 'in' | 'out';
}

function getTemplateGraphPorts(node: ControlTemplateGraphNode): { inputs: PortSpec[]; outputs: PortSpec[] } {
  if (node.kind === 'tpl_prop') {
    return {
      inputs: [],
      outputs: [{ id: 'val', label: `{tpl:${node.propName || 'prop'}}`, color: '#3b82f6' }]
    };
  }
  if (node.kind === 'tpl_resource') {
    return {
      inputs: [],
      outputs: [{ id: 'val', label: `{res:${node.resourceKey || 'key'}}`, color: '#14b8a6' }]
    };
  }
  if (node.kind === 'tpl_trigger') {
    return {
      inputs: [
        { id: 'bg', label: 'bg', color: '#14b8a6' },
        { id: 'fg', label: 'fg', color: '#14b8a6' },
        { id: 'border', label: 'border', color: '#14b8a6' }
      ],
      outputs: [{ id: 'trigger', label: 'trigger', color: '#f59e0b' }]
    };
  }
  if (node.kind === 'tpl_root') {
    return {
      inputs: [
        { id: 'parts', label: 'parts[]', color: '#d946ef', multi: true },
        { id: 'triggers', label: 'triggers[]', color: '#f59e0b', multi: true }
      ],
      outputs: []
    };
  }
  // tpl_part
  const inputs: PortSpec[] = [];
  if (node.partKind !== 'divider' && node.partKind !== 'content_presenter' && node.partKind !== 'progress') {
    inputs.push({ id: 'text', label: 'text', color: '#3b82f6' });
  }
  inputs.push(
    { id: 'bg', label: 'bg', color: '#14b8a6' },
    { id: 'fg', label: 'fg', color: '#14b8a6' },
    { id: 'border', label: 'border', color: '#14b8a6' },
    { id: 'visible', label: 'visible', color: '#ec4899' }
  );
  return {
    inputs,
    outputs: [{ id: 'part', label: 'part', color: '#d946ef' }]
  };
}

function isTemplateWireCompatible(
  fromNode: ControlTemplateGraphNode,
  fromPort: string,
  toNode: ControlTemplateGraphNode,
  toPort: string
): boolean {
  if (fromNode.id === toNode.id) return false;
  if (fromPort === 'part') return toNode.kind === 'tpl_root' && toPort === 'parts';
  if (fromPort === 'trigger') return toNode.kind === 'tpl_root' && toPort === 'triggers';
  if (fromPort === 'val') {
    if (toPort === 'visible') return fromNode.kind === 'tpl_prop';
    return (toNode.kind === 'tpl_part' || toNode.kind === 'tpl_trigger') && ['text', 'bg', 'fg', 'border'].includes(toPort);
  }
  return false;
}

export class TemplateEditorController {
  private dialog: HTMLDialogElement;
  private titleEl: HTMLElement;
  private subtitleEl: HTMLElement;
  private metaNameInput: HTMLInputElement;
  private metaTargetSelect: HTMLSelectElement;
  private centerPane: HTMLElement;
  private leftPane: HTMLElement;
  private graphStage: HTMLElement;
  private graphEdgesLayer: SVGGElement;
  private graphNodesLayer: HTMLElement;
  private previewStage: HTMLElement;
  private rightPane: HTMLElement;
  private verifyStatusEl: HTMLElement;
  private leanPreviewEl: HTMLElement;
  private simThemeBtn: HTMLButtonElement;
  private simLocaleSel: HTMLSelectElement;
  private simSlotBtn: HTMLButtonElement;

  private activeState: StudioState | null = null;
  private activeCallbacks: StudioCallbacks | null = null;
  private targetNodeId: string | null = null;
  private draft: ControlTemplateNode | null = null;
  private draftGraph: ControlTemplateGraph = { nodes: [], edges: [] };
  private selectedGraphNodeId: string | null = null;
  private pendingWire: PendingWire | null = null;
  private viewMode: DesignerViewMode = 'split';
  private simState: SimVisualState = 'normal';
  private simDark = false;
  private simLocale = 'en';
  private showSlotSample = true;
  private samplePropValues: Record<string, string> = {};
  private lastFocusedField: EditableField = 'text';

  constructor() {
    this.dialog = getRequiredEl<HTMLDialogElement>('templateEditorDialog');
    this.titleEl = getRequiredEl('tplDialogTitle');
    this.subtitleEl = getRequiredEl('tplDialogSubtitle');
    this.metaNameInput = getRequiredEl<HTMLInputElement>('tplMetaNameInput');
    this.metaTargetSelect = getRequiredEl<HTMLSelectElement>('tplMetaTargetSelect');
    this.centerPane = getRequiredEl('tplCenterPane');
    this.leftPane = getRequiredEl('tplLeftPane');
    this.graphStage = getRequiredEl('tplGraphStage');
    this.graphEdgesLayer = document.getElementById('tplGraphEdgesLayer') as unknown as SVGGElement;
    this.graphNodesLayer = getRequiredEl('tplGraphNodesLayer');
    this.previewStage = getRequiredEl('tplPreviewStage');
    this.rightPane = getRequiredEl('tplRightPane');
    this.verifyStatusEl = getRequiredEl('tplVerifyStatus');
    this.leanPreviewEl = getRequiredEl('tplLeanPreview');
    this.simThemeBtn = getRequiredEl<HTMLButtonElement>('tplSimThemeBtn');
    this.simLocaleSel = getRequiredEl<HTMLSelectElement>('tplSimLocaleSel');
    this.simSlotBtn = getRequiredEl<HTMLButtonElement>('tplSimSlotBtn');

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      this.dialog.addEventListener('click', (e) => {
        if (e.target !== this.dialog) return;
        const rect = this.dialog.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
          this.close();
        }
      });
    }

    getRequiredEl('tplCloseBtn').addEventListener('click', () => this.close());
    getRequiredEl('tplCancelBtn').addEventListener('click', () => this.close());
    getRequiredEl('tplApplyBtn').addEventListener('click', () => this.apply());

    getRequiredEl('tplAutoLayoutBtn').addEventListener('click', () => {
      autoLayoutControlTemplateGraph(this.draftGraph);
      this.syncCompiledDraft();
      this.renderAll();
    });

    this.dialog.querySelectorAll<HTMLButtonElement>('[data-tpl-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewMode = (btn.dataset.tplViewMode as DesignerViewMode) || 'split';
        this.syncStageToolbar();
        requestAnimationFrame(() => this.renderGraphEdges());
      });
    });

    this.metaNameInput.addEventListener('input', () => {
      if (!this.draft) return;
      this.draft.templateName = this.metaNameInput.value;
      const root = this.draftGraph.nodes.find((n) => n.kind === 'tpl_root');
      if (root) root.label = this.draft.templateName || this.draft.name;
      this.renderGraphNodes();
      this.renderVerificationFooter();
    });

    this.metaTargetSelect.addEventListener('change', () => {
      if (!this.draft) return;
      this.draft.targetKind = this.metaTargetSelect.value as ControlTemplateNode['targetKind'];
      this.renderPreviewStage();
      this.renderVerificationFooter();
    });

    this.dialog.querySelectorAll<HTMLButtonElement>('[data-tpl-sim-state]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.simState = (btn.dataset.tplSimState as SimVisualState) || 'normal';
        this.syncStageToolbar();
        this.renderPreviewStage();
      });
    });

    this.simThemeBtn.addEventListener('click', () => {
      this.simDark = !this.simDark;
      this.syncStageToolbar();
      this.renderGraphNodes();
      this.renderPreviewStage();
      this.renderRightPane();
    });

    this.simLocaleSel.addEventListener('change', () => {
      this.simLocale = this.simLocaleSel.value || 'en';
      this.renderPreviewStage();
    });

    this.simSlotBtn.addEventListener('click', () => {
      this.showSlotSample = !this.showSlotSample;
      this.syncStageToolbar();
      this.renderPreviewStage();
    });

    this.graphStage.addEventListener('click', (e) => {
      if (e.target === this.graphStage || e.target === this.graphNodesLayer) {
        this.pendingWire = null;
        this.renderGraphNodes();
      }
    });
  }

  public open(state: StudioState, callbacks: StudioCallbacks, nodeId: string): void {
    const rawNode = getNodeById(state.nodes, nodeId);
    if (!rawNode) return;

    let tplNode: ControlTemplateNode | null = null;
    let initialSampleProps: Record<string, string> = {};

    if (rawNode.kind === 'control_template') {
      tplNode = rawNode;
    } else if (rawNode.kind === 'templated_control') {
      initialSampleProps = { ...(rawNode.propValues || {}) };
      const edge = getIncomingEdge(state.edges, rawNode.id, 'template');
      const wired = edge ? getNodeById(state.nodes, edge.fromNode) : null;
      if (wired && wired.kind === 'control_template') {
        tplNode = wired;
      } else {
        tplNode =
          getNodesByKind(state.nodes, 'control_template').find(
            (t) => t.templateName === rawNode.templateName || t.name === rawNode.templateName
          ) || null;
      }
    }

    if (!tplNode) {
      showToast('Wire a ControlTemplate node first to open the Visual Template Designer');
      return;
    }

    this.activeState = state;
    this.activeCallbacks = callbacks;
    this.targetNodeId = tplNode.id;
    this.draft = cloneGraph(tplNode);
    this.draft.props = this.draft.props || [];
    this.draft.parts = this.draft.parts || [];
    this.draft.stateTriggers = this.draft.stateTriggers || [];

    const bundle = this.getResourceBundle();
    // Use saved templateGraph if present and valid, else generate cleanly from canonical props/parts/triggers
    if (tplNode.templateGraph && tplNode.templateGraph.nodes.some((n) => n.kind === 'tpl_root')) {
      this.draftGraph = cloneGraph(tplNode.templateGraph);
    } else {
      this.draftGraph = controlTemplateToGraph(this.draft, bundle);
    }
    this.syncCompiledDraft();

    const firstPart = this.draftGraph.nodes.find((n) => n.kind === 'tpl_part');
    this.selectedGraphNodeId = firstPart?.id ?? this.draftGraph.nodes[0]?.id ?? null;
    this.pendingWire = null;
    this.viewMode = 'split';
    this.simState = 'normal';
    this.showSlotSample = true;
    this.lastFocusedField = 'text';

    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    this.simDark =
      meta?.content === 'dark' ||
      (meta?.content !== 'light' && (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false));
    this.simLocale = state.previewLocale || bundle?.locales?.[0] || 'en';

    this.samplePropValues = {};
    this.draft.props.forEach((p) => {
      this.samplePropValues[p.name] = initialSampleProps[p.name] ?? p.defaultValue ?? '';
    });

    this.titleEl.textContent = `Node-Based Control Template Designer — ${tplNode.name}`;
    this.subtitleEl.textContent = bundle
      ? `Bound Resource Dictionary: ${bundle.name} (${(bundle.tokens || []).length} tokens • ${(bundle.entries || []).length} i18n keys)`
      : 'Tip: Wire a Resource Dictionary node to `res` for live Light/Dark tokens & i18n keys';
    this.metaNameInput.value = this.draft.templateName || tplNode.name;
    this.metaTargetSelect.value = this.draft.targetKind || 'card';

    this.syncStageToolbar();
    this.renderAll();

    if (!this.dialog.open) {
      this.dialog.showModal();
    }
    requestAnimationFrame(() => this.renderGraphEdges());
  }

  public close(): void {
    if (this.dialog.open) this.dialog.close();
    this.draft = null;
    this.targetNodeId = null;
    this.pendingWire = null;
  }

  private getResourceBundle(): ResourceBundleNode | null {
    if (!this.activeState || !this.targetNodeId) return null;
    const edge = getIncomingEdge(this.activeState.edges, this.targetNodeId, 'res');
    const wired = edge ? getNodeById(this.activeState.nodes, edge.fromNode) : null;
    if (wired && wired.kind === 'resource') return wired;
    return getNodesByKind(this.activeState.nodes, 'resource')[0] || null;
  }

  private syncCompiledDraft(): void {
    if (!this.draft) return;
    const compiled = graphToControlTemplate(this.draftGraph);
    this.draft.props = compiled.props;
    this.draft.parts = compiled.parts;
    this.draft.stateTriggers = compiled.stateTriggers;
    // Keep samplePropValues populated for any newly added prop
    this.draft.props.forEach((p) => {
      if (this.samplePropValues[p.name] === undefined) {
        this.samplePropValues[p.name] = p.defaultValue ?? '';
      }
    });
  }

  private syncStageToolbar(): void {
    this.centerPane.dataset.viewMode = this.viewMode;
    this.dialog.querySelectorAll<HTMLButtonElement>('[data-tpl-view-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tplViewMode === this.viewMode);
    });
    this.dialog.querySelectorAll<HTMLButtonElement>('[data-tpl-sim-state]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tplSimState === this.simState);
    });
    this.simThemeBtn.textContent = this.simDark ? '☾ Dark' : '☀ Light';
    this.simThemeBtn.classList.toggle('active', this.simDark);
    this.simSlotBtn.classList.toggle('active', this.showSlotSample);

    const bundle = this.getResourceBundle();
    const locales = bundle?.locales || [];
    if (locales.length > 0) {
      this.simLocaleSel.hidden = false;
      if (!locales.includes(this.simLocale)) this.simLocale = locales[0];
      this.simLocaleSel.innerHTML = locales
        .map((l) => `<option value="${escapeHtml(l)}"${l === this.simLocale ? ' selected' : ''}>🌐 ${escapeHtml(l.toUpperCase())}</option>`)
        .join('');
    } else {
      this.simLocaleSel.hidden = true;
    }
  }

  private renderAll(): void {
    this.syncCompiledDraft();
    this.renderLeftPane();
    this.renderGraphNodes();
    this.renderPreviewStage();
    this.renderRightPane();
    this.renderVerificationFooter();
    requestAnimationFrame(() => this.renderGraphEdges());
  }

  private addPartNode(kind: ControlTemplatePartKind): void {
    const partNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_part');
    const maxY = partNodes.length ? Math.max(...partNodes.map((n) => n.y)) + 122 : 28;
    const id = uid('part');
    const node: ControlTemplateGraphNode = {
      id,
      kind: 'tpl_part',
      partId: id,
      partKind: kind,
      label: kind,
      x: 280,
      y: maxY,
      ...PART_DEFAULTS[kind]()
    };
    this.draftGraph.nodes.push(node);
    const root = this.draftGraph.nodes.find((n) => n.kind === 'tpl_root');
    if (root) {
      this.draftGraph.edges.push({
        id: uid('cte'),
        fromNode: id,
        fromPort: 'part',
        toNode: root.id,
        toPort: 'parts'
      });
    }
    this.selectedGraphNodeId = id;
    this.renderAll();
  }

  private addPropNode(): void {
    const propNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_prop');
    const name = `prop${propNodes.length + 1}`;
    const maxY = propNodes.length ? Math.max(...propNodes.map((n) => n.y)) + 76 : 28;
    const id = uid('ct_prop');
    this.draftGraph.nodes.push({
      id,
      kind: 'tpl_prop',
      label: name,
      propName: name,
      propType: 'String',
      defaultValue: 'Sample',
      x: 24,
      y: maxY
    });
    this.samplePropValues[name] = 'Sample';
    this.selectedGraphNodeId = id;
    this.renderAll();
  }

  private addResourceNode(resourceKey: string): void {
    const existing = this.draftGraph.nodes.find((n) => n.kind === 'tpl_resource' && n.resourceKey === resourceKey);
    if (existing) {
      this.selectedGraphNodeId = existing.id;
      this.renderAll();
      return;
    }
    const leftNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_prop' || n.kind === 'tpl_resource');
    const maxY = leftNodes.length ? Math.max(...leftNodes.map((n) => n.y)) + 72 : 240;
    const id = uid('ct_res');
    this.draftGraph.nodes.push({
      id,
      kind: 'tpl_resource',
      label: resourceKey,
      resourceKey,
      x: 24,
      y: maxY
    });
    this.selectedGraphNodeId = id;
    this.renderAll();
  }

  private addTriggerNode(): void {
    const trNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_trigger');
    const used = new Set(trNodes.map((n) => n.triggerState));
    const nextState = (['hover', 'active', 'disabled', 'checked'] as const).find((s) => !used.has(s)) || 'hover';
    const midNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_part' || n.kind === 'tpl_trigger');
    const maxY = midNodes.length ? Math.max(...midNodes.map((n) => n.y)) + 105 : 360;
    const id = uid('ct_trig');
    this.draftGraph.nodes.push({
      id,
      kind: 'tpl_trigger',
      label: `:${nextState}`,
      triggerState: nextState,
      border: nextState === 'disabled' ? undefined : '{res:brandAccent}',
      triggerOpacity: nextState === 'disabled' ? 0.5 : undefined,
      x: 280,
      y: maxY
    });
    const root = this.draftGraph.nodes.find((n) => n.kind === 'tpl_root');
    if (root) {
      this.draftGraph.edges.push({
        id: uid('cte'),
        fromNode: id,
        fromPort: 'trigger',
        toNode: root.id,
        toPort: 'triggers'
      });
    }
    this.selectedGraphNodeId = id;
    this.renderAll();
  }

  private deleteGraphNode(nodeId: string): void {
    const target = this.draftGraph.nodes.find((n) => n.id === nodeId);
    if (!target || target.kind === 'tpl_root') return;
    this.draftGraph.nodes = this.draftGraph.nodes.filter((n) => n.id !== nodeId);
    this.draftGraph.edges = this.draftGraph.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
    if (this.selectedGraphNodeId === nodeId) {
      this.selectedGraphNodeId = this.draftGraph.nodes.find((n) => n.kind === 'tpl_part')?.id ?? this.draftGraph.nodes[0]?.id ?? null;
    }
    this.renderAll();
  }

  private movePartOrder(partNodeId: string, delta: -1 | 1): void {
    const parts = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_part').sort((a, b) => a.y - b.y);
    const idx = parts.findIndex((p) => p.id === partNodeId);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= parts.length) return;
    const tmpY = parts[idx].y;
    parts[idx].y = parts[swapIdx].y;
    parts[swapIdx].y = tmpY;
    this.renderAll();
  }

  private duplicatePartNode(partNodeId: string): void {
    const orig = this.draftGraph.nodes.find((n) => n.id === partNodeId && n.kind === 'tpl_part');
    if (!orig) return;
    const id = uid('part');
    const copy: ControlTemplateGraphNode = {
      ...cloneGraph(orig),
      id,
      partId: id,
      y: orig.y + 52
    };
    this.draftGraph.nodes.push(copy);
    const root = this.draftGraph.nodes.find((n) => n.kind === 'tpl_root');
    if (root) {
      this.draftGraph.edges.push({
        id: uid('cte'),
        fromNode: id,
        fromPort: 'part',
        toNode: root.id,
        toPort: 'parts'
      });
    }
    this.selectedGraphNodeId = id;
    this.renderAll();
  }

  private renderLeftPane(): void {
    if (!this.draft) return;
    const bundle = this.getResourceBundle();

    const addPartChips = PART_KINDS.map(
      (k) => `<button type="button" class="tpl-add-chip" data-tpl-add-part="${k}">+ ${k}</button>`
    ).join('');

    const partNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_part').sort((a, b) => a.y - b.y);
    const partsHtml = partNodes.length
      ? partNodes
          .map((pn, idx) => {
            const selected = pn.id === this.selectedGraphNodeId;
            const compiledPart = this.draft!.parts.find((p) => p.id === (pn.partId || pn.id));
            const summary =
              pn.partKind === 'content_presenter'
                ? 'Child Slot'
                : pn.partKind === 'divider'
                  ? 'Horizontal Rule'
                  : compiledPart?.text || pn.text || pn.valueExpr || pn.id;
            return `
              <div class="tpl-part-row${selected ? ' selected' : ''}" data-tpl-select-node="${escapeHtml(pn.id)}">
                <span class="tpl-part-kind-pill">${escapeHtml(pn.partKind || 'text')}</span>
                <span class="tpl-part-label" title="${escapeHtml(summary)}">${escapeHtml(summary)}</span>
                <span class="tpl-part-row-btns">
                  <button type="button" class="tpl-mini-ico" data-tpl-move-up="${escapeHtml(pn.id)}" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
                  <button type="button" class="tpl-mini-ico" data-tpl-move-dn="${escapeHtml(pn.id)}" title="Move down" ${idx === partNodes.length - 1 ? 'disabled' : ''}>↓</button>
                  <button type="button" class="tpl-mini-ico" data-tpl-dup-part="${escapeHtml(pn.id)}" title="Duplicate part node">⧉</button>
                  <button type="button" class="tpl-mini-ico" data-tpl-del-node="${escapeHtml(pn.id)}" title="Delete part node">×</button>
                </span>
              </div>
            `;
          })
          .join('')
      : `<div style="font-size:11px;color:var(--text-muted)">Click a part chip above to add a node.</div>`;

    const propNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_prop').sort((a, b) => a.y - b.y);
    const propsHtml = propNodes
      .map(
        (pn) => `
          <div class="tpl-prop-card" data-tpl-select-node="${escapeHtml(pn.id)}" style="${pn.id === this.selectedGraphNodeId ? 'border-color:#3b82f6' : ''}">
            <div class="tpl-prop-row">
              <input class="input-ctrl mono" data-tpl-ed-pname="${escapeHtml(pn.id)}" value="${escapeHtml(pn.propName || '')}" placeholder="prop" style="flex:1;min-width:0" />
              <select class="select-ctrl mono" data-tpl-ed-ptype="${escapeHtml(pn.id)}" style="width:72px">
                ${(['String', 'Nat', 'Bool', 'Color'] as TemplatePropType[])
                  .map((t) => `<option value="${t}"${(pn.propType || 'String') === t ? ' selected' : ''}>${t}</option>`)
                  .join('')}
              </select>
              <button type="button" class="tpl-mini-ico" data-tpl-del-node="${escapeHtml(pn.id)}" title="Remove prop node">×</button>
            </div>
            <div class="tpl-prop-row">
              <input class="input-ctrl mono" data-tpl-ed-pdef="${escapeHtml(pn.id)}" value="${escapeHtml(pn.defaultValue || '')}" placeholder="Default" title="Default value" style="flex:1;min-width:0" />
              <input class="input-ctrl mono" data-tpl-ed-psample="${escapeHtml(pn.propName || '')}" value="${escapeHtml(this.samplePropValues[pn.propName || ''] ?? pn.defaultValue ?? '')}" placeholder="Preview" title="Live preview value" style="flex:1;min-width:0" />
            </div>
          </div>
        `
      )
      .join('');

    const resPaletteChips = bundle
      ? [
          ...(bundle.tokens || []).map((t) => {
            const val = this.simDark && t.darkValue ? t.darkValue : t.value;
            const swatch = t.kind === 'color' ? `<span class="tpl-bind-swatch" style="background:${escapeHtml(val)}"></span>` : '';
            return `<button type="button" class="tpl-bind-chip res" data-tpl-add-res="${escapeHtml(t.key)}" title="Add Resource Token node to graph">${swatch}+ ${escapeHtml(t.key)}</button>`;
          }),
          ...(bundle.entries || []).map(
            (e) =>
              `<button type="button" class="tpl-bind-chip res" data-tpl-add-res="${escapeHtml(e.key)}" title="Add i18n Resource node to graph">🌐 + ${escapeHtml(e.key)}</button>`
          )
        ].join('')
      : `<span style="font-size:10.5px;color:var(--text-muted)">No Resource Dictionary wired.</span>`;

    const triggerNodes = this.draftGraph.nodes.filter((n) => n.kind === 'tpl_trigger').sort((a, b) => a.y - b.y);
    const triggersHtml = triggerNodes
      .map(
        (tn) => `
          <div class="tpl-part-row${tn.id === this.selectedGraphNodeId ? ' selected' : ''}" data-tpl-select-node="${escapeHtml(tn.id)}">
            <span class="tpl-part-kind-pill" style="background:rgba(245,158,11,0.18);color:#d97706">:${escapeHtml(tn.triggerState || 'hover')}</span>
            <span class="tpl-part-label">${escapeHtml(tn.border || tn.bg || (tn.triggerOpacity !== undefined ? `opacity:${tn.triggerOpacity}` : 'trigger'))}</span>
            <button type="button" class="tpl-mini-ico" data-tpl-del-node="${escapeHtml(tn.id)}" title="Delete trigger node">×</button>
          </div>
        `
      )
      .join('');

    this.leftPane.innerHTML = `
      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Add Visual Part Node</span></div>
        <div class="tpl-add-grid">${addPartChips}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Visual Tree (${partNodes.length})</span><span style="font-weight:500;opacity:0.7">Y-order</span></div>
        <div class="tpl-parts-list">${partsHtml}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Template Prop Nodes ({tpl:...})</span><button type="button" class="btn btn-sm" id="tplEdAddPropBtn">+ Prop</button></div>
        ${propsHtml || '<div style="font-size:11px;color:var(--text-muted)">No prop nodes yet.</div>'}
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Add Resource Token Node</span></div>
        <div class="tpl-bind-chips">${resPaletteChips}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Visual State Triggers</span><button type="button" class="btn btn-sm" id="tplEdAddTriggerBtn">+ Trigger</button></div>
        <div class="tpl-parts-list">${triggersHtml || '<div style="font-size:11px;color:var(--text-muted)">No state triggers.</div>'}</div>
      </div>
    `;

    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-add-part]').forEach((b) => {
      b.addEventListener('click', () => this.addPartNode(b.dataset.tplAddPart as ControlTemplatePartKind));
    });
    this.leftPane.querySelector('#tplEdAddPropBtn')?.addEventListener('click', () => this.addPropNode());
    this.leftPane.querySelector('#tplEdAddTriggerBtn')?.addEventListener('click', () => this.addTriggerNode());
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-add-res]').forEach((b) => {
      b.addEventListener('click', () => this.addResourceNode(b.dataset.tplAddRes!));
    });

    this.leftPane.querySelectorAll<HTMLElement>('[data-tpl-select-node]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button, input, select')) return;
        this.selectedGraphNodeId = row.dataset.tplSelectNode!;
        this.renderLeftPane();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderRightPane();
      });
    });

    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-move-up]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.movePartOrder(b.dataset.tplMoveUp!, -1);
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-move-dn]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.movePartOrder(b.dataset.tplMoveDn!, 1);
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-dup-part]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.duplicatePartNode(b.dataset.tplDupPart!);
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-del-node]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteGraphNode(b.dataset.tplDelNode!);
      });
    });

    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-ed-pname]').forEach((el) => {
      el.addEventListener('change', () => {
        const pn = this.draftGraph.nodes.find((n) => n.id === el.dataset.tplEdPname);
        if (!pn) return;
        const oldName = pn.propName || '';
        const nextName = el.value.trim() || oldName;
        pn.propName = nextName;
        pn.label = nextName;
        if (oldName !== nextName) {
          this.samplePropValues[nextName] = this.samplePropValues[oldName] ?? pn.defaultValue ?? '';
          delete this.samplePropValues[oldName];
        }
        this.renderAll();
      });
    });
    this.leftPane.querySelectorAll<HTMLSelectElement>('[data-tpl-ed-ptype]').forEach((el) => {
      el.addEventListener('change', () => {
        const pn = this.draftGraph.nodes.find((n) => n.id === el.dataset.tplEdPtype);
        if (pn) {
          pn.propType = el.value as TemplatePropType;
          this.syncCompiledDraft();
          this.renderVerificationFooter();
        }
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-ed-pdef]').forEach((el) => {
      el.addEventListener('input', () => {
        const pn = this.draftGraph.nodes.find((n) => n.id === el.dataset.tplEdPdef);
        if (pn) {
          pn.defaultValue = el.value;
          if (pn.propName) this.samplePropValues[pn.propName] = el.value;
          this.syncCompiledDraft();
          this.renderPreviewStage();
          this.renderVerificationFooter();
        }
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-ed-psample]').forEach((el) => {
      el.addEventListener('input', () => {
        this.samplePropValues[el.dataset.tplEdPsample!] = el.value;
        this.renderPreviewStage();
      });
    });
  }

  private renderGraphNodes(): void {
    const bundle = this.getResourceBundle();
    this.graphNodesLayer.innerHTML = '';

    let maxX = 820;
    let maxY = 580;

    this.draftGraph.nodes.forEach((node) => {
      maxX = Math.max(maxX, node.x + 260);
      maxY = Math.max(maxY, node.y + 180);

      const card = document.createElement('div');
      card.className = `tpl-gnode kind-${node.kind}${node.id === this.selectedGraphNodeId ? ' selected' : ''}`;
      card.dataset.tplGnodeId = node.id;
      card.style.left = `${node.x}px`;
      card.style.top = `${node.y}px`;

      const ports = getTemplateGraphPorts(node);
      const kindBadge =
        node.kind === 'tpl_prop'
          ? 'PROP'
          : node.kind === 'tpl_resource'
            ? 'RES'
            : node.kind === 'tpl_part'
              ? (node.partKind || 'part').toUpperCase()
              : node.kind === 'tpl_trigger'
                ? 'STATE'
                : 'ROOT';

      const title =
        node.kind === 'tpl_prop'
          ? node.propName || 'prop'
          : node.kind === 'tpl_resource'
            ? node.resourceKey || 'resource'
            : node.kind === 'tpl_part'
              ? node.partKind || 'part'
              : node.kind === 'tpl_trigger'
                ? `:${node.triggerState || 'hover'}`
                : this.draft?.templateName || 'Template Root';

      let summaryHtml = '';
      if (node.kind === 'tpl_prop') {
        summaryHtml = `<div class="tpl-gnode-summary">${escapeHtml(node.propType || 'String')} = ${escapeHtml(node.defaultValue || '""')}</div>`;
      } else if (node.kind === 'tpl_resource') {
        const resolved = resolveResourceToken(bundle, node.resourceKey, { locale: this.simLocale, darkMode: this.simDark }) || node.resourceKey || '';
        const isHex = /^#[0-9a-fA-F]{3,8}$/.test(resolved);
        summaryHtml = `<div class="tpl-gnode-summary" style="display:flex;align-items:center;gap:5px">${isHex ? `<span class="tpl-bind-swatch" style="background:${escapeHtml(resolved)}"></span>` : ''}${escapeHtml(resolved)}</div>`;
      } else if (node.kind === 'tpl_part') {
        const compiled = this.draft?.parts.find((p) => p.id === (node.partId || node.id));
        const txt = compiled?.text || node.text || (node.partKind === 'content_presenter' ? '⊞ Child Slot' : node.partKind === 'progress' ? `${node.valueExpr || 72}%` : '');
        if (txt) summaryHtml = `<div class="tpl-gnode-summary">${escapeHtml(txt)}</div>`;
      } else if (node.kind === 'tpl_trigger') {
        summaryHtml = `<div class="tpl-gnode-summary">${escapeHtml(node.border || node.bg || (node.triggerOpacity !== undefined ? `opacity: ${node.triggerOpacity}` : 'visual override'))}</div>`;
      } else {
        summaryHtml = `<div class="tpl-gnode-summary">${this.draft?.parts.length || 0} parts • ${(this.draft?.stateTriggers || []).length} triggers</div>`;
      }

      const insHtml = ports.inputs
        .map((p) => {
          const active = this.pendingWire?.nodeId === node.id && this.pendingWire.portId === p.id && this.pendingWire.dir === 'in';
          return `<div class="tpl-gport"><span class="tpl-gport-dot${active ? ' wiring-active' : ''}" style="background:${p.color}" data-gport-node="${escapeHtml(node.id)}" data-gport-id="${p.id}" data-gport-dir="in" title="Input: ${p.label}"></span><span>${escapeHtml(p.label)}</span></div>`;
        })
        .join('');

      const outsHtml = ports.outputs
        .map((p) => {
          const active = this.pendingWire?.nodeId === node.id && this.pendingWire.portId === p.id && this.pendingWire.dir === 'out';
          return `<div class="tpl-gport"><span>${escapeHtml(p.label)}</span><span class="tpl-gport-dot${active ? ' wiring-active' : ''}" style="background:${p.color}" data-gport-node="${escapeHtml(node.id)}" data-gport-id="${p.id}" data-gport-dir="out" title="Output: ${p.label}"></span></div>`;
        })
        .join('');

      card.innerHTML = `
        <div class="tpl-gnode-head">
          <span style="display:flex;align-items:center;gap:5px;min-width:0"><span class="tpl-gnode-kind">${escapeHtml(kindBadge)}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(title)}</span></span>
          ${node.kind !== 'tpl_root' ? `<button type="button" class="tpl-mini-ico" data-gnode-del="${escapeHtml(node.id)}" title="Remove node">×</button>` : ''}
        </div>
        <div class="tpl-gnode-body">
          ${summaryHtml}
          <div class="tpl-gnode-ports">
            <div class="tpl-gnode-col">${insHtml}</div>
            <div class="tpl-gnode-col outs">${outsHtml}</div>
          </div>
        </div>
      `;

      // Select node on click
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.tpl-gport-dot, button')) return;
        e.stopPropagation();
        this.selectedGraphNodeId = node.id;
        this.renderLeftPane();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderRightPane();
      });

      card.querySelector<HTMLButtonElement>('[data-gnode-del]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteGraphNode(node.id);
      });

      // Port click-to-wire
      card.querySelectorAll<HTMLElement>('.tpl-gport-dot').forEach((dot) => {
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handlePortClick(dot.dataset.gportNode!, dot.dataset.gportId!, dot.dataset.gportDir as 'in' | 'out');
        });
      });

      // Smooth drag on node header
      const head = card.querySelector<HTMLElement>('.tpl-gnode-head')!;
      head.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        e.stopPropagation();
        this.selectedGraphNodeId = node.id;
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = node.x;
        const origY = node.y;

        const onMove = (ev: PointerEvent) => {
          node.x = Math.max(8, Math.round(origX + (ev.clientX - startX)));
          node.y = Math.max(8, Math.round(origY + (ev.clientY - startY)));
          card.style.left = `${node.x}px`;
          card.style.top = `${node.y}px`;
          this.renderGraphEdges();
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          this.renderAll();
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });

      this.graphNodesLayer.appendChild(card);
    });

    this.graphNodesLayer.style.width = `${maxX}px`;
    this.graphNodesLayer.style.height = `${maxY}px`;
    const svg = getRequiredEl('tplGraphSvg');
    svg.style.width = `${maxX}px`;
    svg.style.height = `${maxY}px`;
  }

  private handlePortClick(nodeId: string, portId: string, dir: 'in' | 'out'): void {
    if (!this.pendingWire) {
      this.pendingWire = { nodeId, portId, dir };
      this.renderGraphNodes();
      return;
    }

    if (this.pendingWire.nodeId === nodeId && this.pendingWire.portId === portId) {
      this.pendingWire = null;
      this.renderGraphNodes();
      return;
    }

    if (this.pendingWire.dir === dir) {
      this.pendingWire = { nodeId, portId, dir };
      this.renderGraphNodes();
      return;
    }

    const from = this.pendingWire.dir === 'out' ? this.pendingWire : { nodeId, portId, dir };
    const to = this.pendingWire.dir === 'in' ? this.pendingWire : { nodeId, portId, dir };
    const fromNode = this.draftGraph.nodes.find((n) => n.id === from.nodeId);
    const toNode = this.draftGraph.nodes.find((n) => n.id === to.nodeId);

    this.pendingWire = null;

    if (!fromNode || !toNode || !isTemplateWireCompatible(fromNode, from.portId, toNode, to.portId)) {
      showToast('Incompatible ControlTemplate ports');
      this.renderGraphNodes();
      return;
    }

    const toPortDef = getTemplateGraphPorts(toNode).inputs.find((p) => p.id === to.portId);
    if (!toPortDef?.multi) {
      this.draftGraph.edges = this.draftGraph.edges.filter((e) => !(e.toNode === to.nodeId && e.toPort === to.portId));
    }
    const exists = this.draftGraph.edges.some(
      (e) => e.fromNode === from.nodeId && e.fromPort === from.portId && e.toNode === to.nodeId && e.toPort === to.portId
    );
    if (!exists) {
      this.draftGraph.edges.push({
        id: uid('cte'),
        fromNode: from.nodeId,
        fromPort: from.portId,
        toNode: to.nodeId,
        toPort: to.portId
      });
    }
    this.renderAll();
  }

  private renderGraphEdges(): void {
    if (this.viewMode === 'preview') return;
    this.graphEdgesLayer.innerHTML = '';
    const stageRect = this.graphNodesLayer.getBoundingClientRect();
    if (stageRect.width === 0) return;

    const getPortPos = (nodeId: string, portId: string, dir: 'in' | 'out'): { x: number; y: number } | null => {
      const dot = this.graphNodesLayer.querySelector<HTMLElement>(
        `.tpl-gport-dot[data-gport-node="${nodeId}"][data-gport-id="${portId}"][data-gport-dir="${dir}"]`
      );
      if (!dot) return null;
      const r = dot.getBoundingClientRect();
      return {
        x: r.left - stageRect.left + r.width / 2,
        y: r.top - stageRect.top + r.height / 2
      };
    };

    this.draftGraph.edges.forEach((edge) => {
      const p1 = getPortPos(edge.fromNode, edge.fromPort, 'out');
      const p2 = getPortPos(edge.toNode, edge.toPort, 'in');
      if (!p1 || !p2) return;

      const fromNode = this.draftGraph.nodes.find((n) => n.id === edge.fromNode);
      const color =
        fromNode?.kind === 'tpl_prop'
          ? '#3b82f6'
          : fromNode?.kind === 'tpl_resource'
            ? '#14b8a6'
            : fromNode?.kind === 'tpl_trigger'
              ? '#f59e0b'
              : '#d946ef';

      const dx = Math.max(40, Math.abs(p2.x - p1.x) * 0.48);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', 'tpl-graph-edge');
      path.setAttribute('stroke', color);
      path.setAttribute('d', `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`);
      const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      titleEl.textContent = `${edge.fromPort} → ${edge.toPort} (click to disconnect)`;
      path.appendChild(titleEl);
      path.addEventListener('click', (e) => {
        e.stopPropagation();
        this.draftGraph.edges = this.draftGraph.edges.filter((x) => x.id !== edge.id);
        this.renderAll();
      });
      this.graphEdgesLayer.appendChild(path);
    });
  }

  private renderPreviewStage(): void {
    if (!this.draft || !this.activeState) return;
    const draft = this.draft;
    const bundle = this.getResourceBundle();
    const env = evaluateFullEnv(this.activeState, this.activeState.runtimeState);

    this.previewStage.classList.toggle('sim-dark', this.simDark);
    this.previewStage.classList.toggle('sim-light', !this.simDark);
    this.previewStage.innerHTML = '';

    const interp = (raw?: string) =>
      interpolateTemplateString(raw, {
        template: draft,
        propValues: this.samplePropValues,
        resourceBundle: bundle,
        env,
        locale: this.simLocale,
        darkMode: this.simDark
      });

    const shell = document.createElement('div');
    shell.className = 'tpl-stage-card-shell';

    const root = document.createElement('div');
    root.className = 'gen-templated-control';

    const surfaceBg = resolveResourceToken(bundle, 'surfaceBg', { locale: this.simLocale, darkMode: this.simDark });
    const surfaceFg = resolveResourceToken(bundle, 'surfaceFg', { locale: this.simLocale, darkMode: this.simDark });
    const cardRadius = resolveResourceToken(bundle, 'cardRadius', { locale: this.simLocale, darkMode: this.simDark });
    if (surfaceBg) root.style.setProperty('--tpl-bg', surfaceBg);
    if (surfaceFg) root.style.setProperty('--tpl-fg', surfaceFg);
    if (cardRadius) root.style.setProperty('--tpl-radius', cardRadius);

    if (this.simState !== 'normal') {
      const activeTrigger = (draft.stateTriggers || []).find((tr) => tr.state === this.simState);
      if (this.simState === 'disabled') root.style.opacity = String(activeTrigger?.opacity ?? 0.5);
      if (activeTrigger?.bg) root.style.background = interp(activeTrigger.bg);
      if (activeTrigger?.fg) root.style.color = interp(activeTrigger.fg);
      if (activeTrigger?.border) root.style.borderColor = interp(activeTrigger.border);
      if (typeof activeTrigger?.opacity === 'number') root.style.opacity = String(activeTrigger.opacity);
    }

    if (!draft.parts.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:12px;opacity:0.65;text-align:center;padding:18px 8px';
      empty.textContent = 'Add Visual Part nodes on the left or wire parts into Template Root.';
      root.appendChild(empty);
    } else {
      draft.parts.forEach((part) => {
        const gNode = this.draftGraph.nodes.find((n) => n.kind === 'tpl_part' && (n.partId || n.id) === part.id);
        const wrapper = document.createElement('div');
        wrapper.className = `tpl-wysiwyg-part${gNode && gNode.id === this.selectedGraphNodeId ? ' selected' : ''}`;
        wrapper.dataset.wysiwygPartId = part.id;
        wrapper.innerHTML = `<span class="tpl-wysiwyg-tag">${escapeHtml(part.kind)}</span>`;

        const applyStyle = (el: HTMLElement) => {
          if (part.bg) el.style.background = interp(part.bg);
          if (part.fg) el.style.color = interp(part.fg);
          if (part.border) el.style.border = `1px solid ${interp(part.border)}`;
          if (part.radius) el.style.borderRadius = interp(part.radius);
          if (part.padding) el.style.padding = interp(part.padding);
          if (part.fontSize) el.style.fontSize = interp(part.fontSize);
        };

        let inner: HTMLElement;
        if (part.kind === 'content_presenter') {
          inner = document.createElement('div');
          inner.className = 'gen-tpl-slot';
          applyStyle(inner);
          inner.innerHTML = this.showSlotSample
            ? `<div class="tpl-slot-placeholder"><span>⊞ <strong>ContentPresenter</strong> (Projected Child)</span><span style="color:#f59e0b;font-size:14px">★★★★☆</span></div>`
            : `<div class="tpl-slot-placeholder" style="opacity:0.65"><span>⊞ ContentPresenter (Empty Slot)</span></div>`;
        } else if (part.kind === 'divider') {
          inner = document.createElement('hr');
          inner.className = 'gen-divider';
          applyStyle(inner);
        } else if (part.kind === 'badge') {
          inner = document.createElement('span');
          inner.className = 'gen-tpl-badge';
          inner.textContent = interp(part.text || 'BADGE');
          applyStyle(inner);
        } else if (part.kind === 'button') {
          const btnEl = document.createElement('button');
          btnEl.type = 'button';
          btnEl.className = 'gen-tpl-btn';
          btnEl.textContent = interp(part.text || 'Button');
          applyStyle(btnEl);
          inner = btnEl;
        } else if (part.kind === 'progress') {
          inner = document.createElement('div');
          inner.className = 'gen-progress-track';
          const fill = document.createElement('div');
          fill.className = 'gen-progress-fill';
          const pct = Math.max(0, Math.min(100, Number(interp(part.valueExpr || '65')) || 0));
          fill.style.width = `${pct}%`;
          if (part.bg) fill.style.background = interp(part.bg);
          inner.appendChild(fill);
        } else {
          inner = document.createElement('div');
          inner.textContent = interp(part.text || part.kind);
          if (part.kind === 'text' && (!part.fontSize || parseInt(part.fontSize, 10) >= 14)) {
            inner.style.fontWeight = '700';
          }
          applyStyle(inner);
        }

        wrapper.appendChild(inner);
        wrapper.addEventListener('click', (e) => {
          e.stopPropagation();
          if (gNode) {
            this.selectedGraphNodeId = gNode.id;
            this.renderLeftPane();
            this.renderGraphNodes();
            this.renderPreviewStage();
            this.renderRightPane();
          }
        });
        root.appendChild(wrapper);
      });
    }

    shell.appendChild(root);
    this.previewStage.appendChild(shell);
  }

  private renderRightPane(): void {
    if (!this.draft) return;
    const draft = this.draft;
    const node = this.draftGraph.nodes.find((n) => n.id === this.selectedGraphNodeId) || null;
    const bundle = this.getResourceBundle();

    if (!node) {
      this.rightPane.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:12px 4px">Select any node on the Template Graph or click a visual part on the Preview stage to inspect it.</div>`;
      return;
    }

    if (node.kind === 'tpl_root') {
      this.rightPane.innerHTML = `
        <div class="tpl-sec-block">
          <div class="tpl-sec-head"><span>Template Root</span><span class="tpl-part-kind-pill" style="background:rgba(16,185,129,0.18);color:#10b981">ROOT</span></div>
          <p style="font-size:11.5px;color:var(--text-secondary)">Connect <strong>Visual Part</strong> nodes into <code>parts[]</code> (ordered top-to-bottom by Y position) and <strong>State Trigger</strong> nodes into <code>triggers[]</code>.</p>
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-primary)">Connected parts: ${draft.parts.length}<br/>Connected triggers: ${(draft.stateTriggers || []).length}</div>
        </div>
      `;
      return;
    }

    if (node.kind === 'tpl_prop') {
      this.rightPane.innerHTML = `
        <div class="tpl-sec-block">
          <div class="tpl-sec-head"><span>Template Prop Node</span><span class="tpl-part-kind-pill" style="background:rgba(59,130,246,0.18);color:#3b82f6">PROP</span></div>
          <div class="field-group">
            <label class="field-label" for="tplRNPropName">Property Name</label>
            <input class="input-ctrl mono" id="tplRNPropName" value="${escapeHtml(node.propName || '')}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="tplRNPropType">Type</label>
            <select class="select-ctrl mono" id="tplRNPropType">
              ${(['String', 'Nat', 'Bool', 'Color'] as TemplatePropType[]).map((t) => `<option value="${t}"${(node.propType || 'String') === t ? ' selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="tplRNPropDef">Default Value</label>
            <input class="input-ctrl mono" id="tplRNPropDef" value="${escapeHtml(node.defaultValue || '')}" />
          </div>
          <p style="font-size:11px;color:var(--text-muted)">Wire the blue <code>{tpl:${escapeHtml(node.propName || 'prop')}}</code> output dot into any Visual Part's <code>text</code>, <code>bg</code>, <code>fg</code>, <code>border</code>, or <code>visible</code> port.</p>
        </div>
      `;
      this.rightPane.querySelector<HTMLInputElement>('#tplRNPropName')?.addEventListener('change', (e) => {
        const old = node.propName || '';
        const next = (e.currentTarget as HTMLInputElement).value.trim() || old;
        node.propName = next;
        node.label = next;
        if (old !== next) {
          this.samplePropValues[next] = this.samplePropValues[old] ?? node.defaultValue ?? '';
          delete this.samplePropValues[old];
        }
        this.renderAll();
      });
      this.rightPane.querySelector<HTMLSelectElement>('#tplRNPropType')?.addEventListener('change', (e) => {
        node.propType = (e.currentTarget as HTMLSelectElement).value as TemplatePropType;
        this.renderAll();
      });
      this.rightPane.querySelector<HTMLInputElement>('#tplRNPropDef')?.addEventListener('input', (e) => {
        node.defaultValue = (e.currentTarget as HTMLInputElement).value;
        if (node.propName) this.samplePropValues[node.propName] = node.defaultValue;
        this.syncCompiledDraft();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
      return;
    }

    if (node.kind === 'tpl_resource') {
      const allKeys = bundle
        ? [...new Set([...(bundle.tokens || []).map((t) => t.key), ...(bundle.entries || []).map((e) => e.key)])]
        : [];
      this.rightPane.innerHTML = `
        <div class="tpl-sec-block">
          <div class="tpl-sec-head"><span>Resource Token Node</span><span class="tpl-part-kind-pill" style="background:rgba(20,184,166,0.18);color:#14b8a6">RES</span></div>
          <div class="field-group">
            <label class="field-label" for="tplRNResKey">Resource Key</label>
            ${
              allKeys.length
                ? `<select class="select-ctrl mono" id="tplRNResKey">${allKeys.map((k) => `<option value="${escapeHtml(k)}"${node.resourceKey === k ? ' selected' : ''}>${escapeHtml(k)}</option>`).join('')}</select>`
                : `<input class="input-ctrl mono" id="tplRNResKey" value="${escapeHtml(node.resourceKey || '')}" />`
            }
          </div>
          <p style="font-size:11px;color:var(--text-muted)">Wire the teal <code>{res:${escapeHtml(node.resourceKey || 'key')}}</code> output dot into any Visual Part or State Trigger brush/text port.</p>
        </div>
      `;
      this.rightPane.querySelector<HTMLInputElement | HTMLSelectElement>('#tplRNResKey')?.addEventListener('change', (e) => {
        node.resourceKey = (e.currentTarget as HTMLInputElement | HTMLSelectElement).value;
        node.label = node.resourceKey;
        this.renderAll();
      });
      return;
    }

    if (node.kind === 'tpl_trigger') {
      this.rightPane.innerHTML = `
        <div class="tpl-sec-block">
          <div class="tpl-sec-head"><span>State Trigger Node</span><span class="tpl-part-kind-pill" style="background:rgba(245,158,11,0.18);color:#d97706">STATE</span></div>
          <div class="field-group">
            <label class="field-label" for="tplRNTrState">Visual State</label>
            <select class="select-ctrl mono" id="tplRNTrState">
              ${(['hover', 'active', 'disabled', 'checked'] as const).map((s) => `<option value="${s}"${(node.triggerState || 'hover') === s ? ' selected' : ''}>:${s}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="tplRNTrBg">Override Background</label>
            <input class="input-ctrl mono" id="tplRNTrBg" value="${escapeHtml(node.bg || '')}" placeholder="{res:brandAccent} or wire bg" />
          </div>
          <div class="field-group">
            <label class="field-label" for="tplRNTrBorder">Override Border</label>
            <input class="input-ctrl mono" id="tplRNTrBorder" value="${escapeHtml(node.border || '')}" placeholder="{res:brandAccent} or wire border" />
          </div>
          <div class="field-group">
            <label class="field-label" for="tplRNTrOp">Opacity (0.0 – 1.0)</label>
            <input class="input-ctrl mono" id="tplRNTrOp" type="number" step="0.05" min="0" max="1" value="${node.triggerOpacity ?? ''}" />
          </div>
        </div>
      `;
      this.rightPane.querySelector<HTMLSelectElement>('#tplRNTrState')?.addEventListener('change', (e) => {
        node.triggerState = (e.currentTarget as HTMLSelectElement).value as ControlTemplateGraphNode['triggerState'];
        node.label = `:${node.triggerState}`;
        this.renderAll();
      });
      this.rightPane.querySelector<HTMLInputElement>('#tplRNTrBg')?.addEventListener('input', (e) => {
        node.bg = (e.currentTarget as HTMLInputElement).value || undefined;
        this.syncCompiledDraft();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
      this.rightPane.querySelector<HTMLInputElement>('#tplRNTrBorder')?.addEventListener('input', (e) => {
        node.border = (e.currentTarget as HTMLInputElement).value || undefined;
        this.syncCompiledDraft();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
      this.rightPane.querySelector<HTMLInputElement>('#tplRNTrOp')?.addEventListener('input', (e) => {
        const v = (e.currentTarget as HTMLInputElement).value.trim();
        node.triggerOpacity = v === '' ? undefined : Math.max(0, Math.min(1, Number(v)));
        this.syncCompiledDraft();
        this.renderGraphNodes();
        this.renderPreviewStage();
      });
      return;
    }

    // Selected Visual Part Node (`tpl_part`)
    const compiledPart = draft.parts.find((p) => p.id === (node.partId || node.id));
    const resolveHexForPicker = (raw?: string, fallback = '#2563eb'): string => {
      if (!raw) return fallback;
      const resolved = interpolateTemplateString(raw, {
        template: draft,
        propValues: this.samplePropValues,
        resourceBundle: bundle,
        locale: this.simLocale,
        darkMode: this.simDark
      }).trim();
      return /^#[0-9a-fA-F]{6}$/.test(resolved) ? resolved : fallback;
    };

    const propChipsHtml = draft.props.length
      ? draft.props
          .map(
            (p) =>
              `<button type="button" class="tpl-bind-chip" data-insert-token="{tpl:${escapeHtml(p.name)}}" title="Wire/bind {tpl:${escapeHtml(p.name)}}">{tpl:${escapeHtml(p.name)}}</button>`
          )
          .join('')
      : `<span style="font-size:10.5px;color:var(--text-muted)">Add Template Props on the left.</span>`;

    const resTokensHtml = bundle
      ? [
          ...(bundle.tokens || []).map((t) => {
            const val = this.simDark && t.darkValue ? t.darkValue : t.value;
            const swatch = t.kind === 'color' ? `<span class="tpl-bind-swatch" style="background:${escapeHtml(val)}"></span>` : '';
            return `<button type="button" class="tpl-bind-chip res" data-insert-token="{res:${escapeHtml(t.key)}}" title="Wire/bind {res:${escapeHtml(t.key)}} = ${escapeHtml(val)}">${swatch}{res:${escapeHtml(t.key)}}</button>`;
          }),
          ...(bundle.entries || []).map(
            (e) =>
              `<button type="button" class="tpl-bind-chip res" data-insert-token="{res:${escapeHtml(e.key)}}" title="i18n string">🌐 {res:${escapeHtml(e.key)}}</button>`
          )
        ].join('')
      : `<span style="font-size:10.5px;color:var(--text-muted)">Wire a Resource Dictionary node to bind tokens.</span>`;

    this.rightPane.innerHTML = `
      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Visual Part Node</span><span class="tpl-part-kind-pill">${escapeHtml(node.partKind || 'text')}</span></div>

        <div class="field-group">
          <label class="field-label" for="tplPartKindSel">Part Kind</label>
          <select class="select-ctrl mono" id="tplPartKindSel">
            ${PART_KINDS.map((k) => `<option value="${k}"${node.partKind === k ? ' selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>

        ${
          node.partKind !== 'divider' && node.partKind !== 'content_presenter' && node.partKind !== 'progress'
            ? `<div class="field-group">
                <label class="field-label" for="tplPartTextInp">Text / Label <span class="field-hint">wire or type</span></label>
                <input class="input-ctrl mono" id="tplPartTextInp" data-part-field="text" value="${escapeHtml(compiledPart?.text || node.text || '')}" placeholder="{tpl:title}" />
              </div>`
            : ''
        }

        ${
          node.partKind === 'progress'
            ? `<div class="field-group">
                <label class="field-label" for="tplPartValInp">Progress Value (0–100)</label>
                <input class="input-ctrl mono" id="tplPartValInp" data-part-field="valueExpr" value="${escapeHtml(node.valueExpr || '72')}" />
              </div>`
            : ''
        }

        <div class="field-group">
          <label class="field-label" for="tplPartBgInp">Background Brush</label>
          <div class="tpl-color-input-row">
            <input type="color" class="tpl-color-mini" id="tplPartBgColor" value="${resolveHexForPicker(compiledPart?.bg || node.bg, '#2563eb')}" aria-label="Pick background color" />
            <input class="input-ctrl mono" id="tplPartBgInp" data-part-field="bg" value="${escapeHtml(compiledPart?.bg || node.bg || '')}" placeholder="{res:brandAccent}" style="flex:1" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartFgInp">Foreground Brush</label>
          <div class="tpl-color-input-row">
            <input type="color" class="tpl-color-mini" id="tplPartFgColor" value="${resolveHexForPicker(compiledPart?.fg || node.fg, '#0f172a')}" aria-label="Pick text color" />
            <input class="input-ctrl mono" id="tplPartFgInp" data-part-field="fg" value="${escapeHtml(compiledPart?.fg || node.fg || '')}" placeholder="{res:surfaceFg}" style="flex:1" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartBorderInp">Border Brush</label>
          <div class="tpl-color-input-row">
            <input type="color" class="tpl-color-mini" id="tplPartBorderColor" value="${resolveHexForPicker(compiledPart?.border || node.border, '#cbd5e1')}" aria-label="Pick border color" />
            <input class="input-ctrl mono" id="tplPartBorderInp" data-part-field="border" value="${escapeHtml(compiledPart?.border || node.border || '')}" placeholder="{res:brandAccent}" style="flex:1" />
          </div>
        </div>

        <div class="tpl-prop-row">
          <div class="field-group" style="flex:1">
            <label class="field-label" for="tplPartFontInp">Font Size</label>
            <input class="input-ctrl mono" id="tplPartFontInp" data-part-field="fontSize" value="${escapeHtml(node.fontSize || '')}" placeholder="14px" />
          </div>
          <div class="field-group" style="flex:1">
            <label class="field-label" for="tplPartRadInp">Radius</label>
            <input class="input-ctrl mono" id="tplPartRadInp" data-part-field="radius" value="${escapeHtml(node.radius || '')}" placeholder="{res:cardRadius}" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartPadInp">Padding</label>
          <input class="input-ctrl mono" id="tplPartPadInp" data-part-field="padding" value="${escapeHtml(node.padding || '')}" placeholder="6px 10px" />
        </div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Click to Wire Prop → <code>${escapeHtml(this.lastFocusedField)}</code></span></div>
        <div class="tpl-bind-chips">${propChipsHtml}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Click to Wire Resource → <code>${escapeHtml(this.lastFocusedField)}</code></span></div>
        <div class="tpl-bind-chips">${resTokensHtml}</div>
      </div>
    `;

    this.rightPane.querySelector<HTMLSelectElement>('#tplPartKindSel')?.addEventListener('change', (e) => {
      node.partKind = (e.currentTarget as HTMLSelectElement).value as ControlTemplatePartKind;
      node.label = node.partKind;
      this.renderAll();
    });

    const clearPortWireIfManual = (field: EditableField) => {
      if (['text', 'bg', 'fg', 'border'].includes(field)) {
        this.draftGraph.edges = this.draftGraph.edges.filter((e) => !(e.toNode === node.id && e.toPort === field));
      }
    };

    this.rightPane.querySelectorAll<HTMLInputElement>('[data-part-field]').forEach((inp) => {
      const field = inp.dataset.partField as EditableField;
      inp.addEventListener('focus', () => {
        this.lastFocusedField = field;
        this.rightPane.querySelectorAll('.tpl-sec-head code').forEach((c) => {
          c.textContent = field;
        });
      });
      inp.addEventListener('input', () => {
        clearPortWireIfManual(field);
        (node as unknown as Record<string, string | undefined>)[field] = inp.value || undefined;
        this.syncCompiledDraft();
        this.renderLeftPane();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderVerificationFooter();
        requestAnimationFrame(() => this.renderGraphEdges());
      });
    });

    const bindColor = (pickerId: string, inputId: string, field: 'bg' | 'fg' | 'border') => {
      const picker = this.rightPane.querySelector<HTMLInputElement>(pickerId);
      const txt = this.rightPane.querySelector<HTMLInputElement>(inputId);
      picker?.addEventListener('input', () => {
        clearPortWireIfManual(field);
        node[field] = picker.value;
        if (txt) txt.value = picker.value;
        this.lastFocusedField = field;
        this.syncCompiledDraft();
        this.renderGraphNodes();
        this.renderPreviewStage();
        this.renderVerificationFooter();
        requestAnimationFrame(() => this.renderGraphEdges());
      });
    };
    bindColor('#tplPartBgColor', '#tplPartBgInp', 'bg');
    bindColor('#tplPartFgColor', '#tplPartFgInp', 'fg');
    bindColor('#tplPartBorderColor', '#tplPartBorderInp', 'border');

    // One-click binding chips actually CREATE A LIVE WIRE on the Control Template Node Graph!
    this.rightPane.querySelectorAll<HTMLButtonElement>('[data-insert-token]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const token = chip.dataset.insertToken!;
        const field = this.lastFocusedField;
        const tplMatch = token.match(/^\{tpl:([a-zA-Z0-9_]+)\}$/);
        const resMatch = token.match(/^\{res:([a-zA-Z0-9_.-]+)\}$/);

        if (['text', 'bg', 'fg', 'border'].includes(field) && (tplMatch || resMatch)) {
          let srcNode: ControlTemplateGraphNode | undefined;
          if (tplMatch) {
            srcNode = this.draftGraph.nodes.find((n) => n.kind === 'tpl_prop' && n.propName === tplMatch[1]);
          } else if (resMatch) {
            srcNode = this.draftGraph.nodes.find((n) => n.kind === 'tpl_resource' && n.resourceKey === resMatch[1]);
            if (!srcNode) {
              this.addResourceNode(resMatch[1]);
              srcNode = this.draftGraph.nodes.find((n) => n.kind === 'tpl_resource' && n.resourceKey === resMatch[1]);
            }
          }
          if (srcNode) {
            this.draftGraph.edges = this.draftGraph.edges.filter((e) => !(e.toNode === node.id && e.toPort === field));
            this.draftGraph.edges.push({
              id: uid('cte'),
              fromNode: srcNode.id,
              fromPort: 'val',
              toNode: node.id,
              toPort: field
            });
            (node as unknown as Record<string, string | undefined>)[field] = token;
            this.selectedGraphNodeId = node.id;
            this.renderAll();
            return;
          }
        }

        (node as unknown as Record<string, string | undefined>)[field] = token;
        this.renderAll();
      });
    });
  }

  private renderVerificationFooter(): void {
    if (!this.draft) return;
    const draft = this.draft;
    const bundle = this.getResourceBundle();

    const declaredProps = new Set((draft.props || []).map((p) => p.name));
    const usedProps = extractTemplatePropRefs(draft);
    const missingProps = usedProps.filter((p) => !declaredProps.has(p));

    const availRes = new Set<string>([
      ...(bundle?.tokens || []).map((t) => t.key),
      ...(bundle?.entries || []).map((e) => e.key)
    ]);
    const usedRes = extractTemplateResourceKeys(draft);
    const missingRes = bundle ? usedRes.filter((k) => !availRes.has(k)) : [];

    const errors: string[] = [];
    if (!draft.parts.length) errors.push('TPL001: wire ≥ 1 Visual Part node into Template Root');
    if (missingProps.length) errors.push(`TPL002: undeclared {tpl:${missingProps.join(', ')}}`);
    if (missingRes.length) errors.push(`TPL003: unresolved {res:${missingRes.join(', ')}}`);

    if (errors.length === 0) {
      this.verifyStatusEl.className = 'logic-status ok';
      this.verifyStatusEl.textContent = `✓ Valid (${this.draftGraph.nodes.length} nodes · ${this.draftGraph.edges.length} wires · ${draft.parts.length} parts) — Lean 4 control_templates_valid ready`;
    } else {
      this.verifyStatusEl.className = 'logic-status err';
      this.verifyStatusEl.textContent = `✗ ${errors.join(' | ')}`;
    }

    this.leanPreviewEl.textContent = `ControlTemplateSpec.mk "${draft.templateName || draft.name}" "${draft.targetKind}" (props := ${draft.props.length}, parts := ${draft.parts.length}, resKeys := [${usedRes.map((k) => `"${k}"`).join(', ')}])`;
  }

  private apply(): void {
    if (!this.activeState || !this.activeCallbacks || !this.targetNodeId || !this.draft) return;
    const target = getNodeById(this.activeState.nodes, this.targetNodeId);
    if (!target || target.kind !== 'control_template') {
      this.close();
      return;
    }

    this.syncCompiledDraft();
    this.activeCallbacks.recordHistory();
    target.templateName = this.draft.templateName.trim() || target.name;
    target.targetKind = this.draft.targetKind;
    target.props = cloneGraph(this.draft.props);
    target.parts = cloneGraph(this.draft.parts);
    target.stateTriggers = cloneGraph(this.draft.stateTriggers || []);
    target.templateGraph = cloneGraph(this.draftGraph);

    const cb = this.activeCallbacks;
    this.close();
    cb.refreshAll({ rebuildPreview: true });
    showToast(`Applied node-based template '${target.templateName}' (${target.parts.length} parts, ${this.draftGraph.edges.length} wires)`);
  }
}
