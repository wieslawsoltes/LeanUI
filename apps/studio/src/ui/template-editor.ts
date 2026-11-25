import {
  cloneGraph,
  escapeHtml,
  evaluateFullEnv,
  extractTemplatePropRefs,
  extractTemplateResourceKeys,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  interpolateTemplateString,
  resolveResourceToken,
  uid,
  type ControlTemplateNode,
  type ControlTemplatePart,
  type ControlTemplatePartKind,
  type ControlTemplateStateTrigger,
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

const PART_DEFAULTS: Record<ControlTemplatePartKind, () => Partial<ControlTemplatePart>> = {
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
type EditablePartField = 'text' | 'bg' | 'fg' | 'border' | 'radius' | 'padding' | 'fontSize' | 'valueExpr';

export class TemplateEditorController {
  private dialog: HTMLDialogElement;
  private titleEl: HTMLElement;
  private subtitleEl: HTMLElement;
  private metaNameInput: HTMLInputElement;
  private metaTargetSelect: HTMLSelectElement;
  private leftPane: HTMLElement;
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
  private selectedPartId: string | null = null;
  private simState: SimVisualState = 'normal';
  private simDark = false;
  private simLocale = 'en';
  private showSlotSample = true;
  private samplePropValues: Record<string, string> = {};
  private lastFocusedField: EditablePartField = 'text';
  private dragPartIndex: number | null = null;

  constructor() {
    this.dialog = getRequiredEl<HTMLDialogElement>('templateEditorDialog');
    this.titleEl = getRequiredEl('tplDialogTitle');
    this.subtitleEl = getRequiredEl('tplDialogSubtitle');
    this.metaNameInput = getRequiredEl<HTMLInputElement>('tplMetaNameInput');
    this.metaTargetSelect = getRequiredEl<HTMLSelectElement>('tplMetaTargetSelect');
    this.leftPane = getRequiredEl('tplLeftPane');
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

    this.metaNameInput.addEventListener('input', () => {
      if (!this.draft) return;
      this.draft.templateName = this.metaNameInput.value;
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
    this.selectedPartId = this.draft.parts[0]?.id ?? null;
    this.simState = 'normal';
    this.showSlotSample = true;
    this.lastFocusedField = 'text';

    // Initialize theme & locale from current Studio preview
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    this.simDark =
      meta?.content === 'dark' ||
      (meta?.content !== 'light' && (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false));
    const bundle = this.getResourceBundle();
    this.simLocale = state.previewLocale || bundle?.locales?.[0] || 'en';

    this.samplePropValues = {};
    this.draft.props.forEach((p) => {
      this.samplePropValues[p.name] = initialSampleProps[p.name] ?? p.defaultValue ?? '';
    });

    this.titleEl.textContent = `Visual Control Template Designer — ${tplNode.name}`;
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
  }

  public close(): void {
    if (this.dialog.open) this.dialog.close();
    this.draft = null;
    this.targetNodeId = null;
  }

  private getResourceBundle(): ResourceBundleNode | null {
    if (!this.activeState || !this.targetNodeId) return null;
    const edge = getIncomingEdge(this.activeState.edges, this.targetNodeId, 'res');
    const wired = edge ? getNodeById(this.activeState.nodes, edge.fromNode) : null;
    if (wired && wired.kind === 'resource') return wired;
    return getNodesByKind(this.activeState.nodes, 'resource')[0] || null;
  }

  private syncStageToolbar(): void {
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
    this.renderLeftPane();
    this.renderPreviewStage();
    this.renderRightPane();
    this.renderVerificationFooter();
  }

  private renderLeftPane(): void {
    if (!this.draft) return;
    const draft = this.draft;

    const addChipsHtml = PART_KINDS.map(
      (k) => `<button type="button" class="tpl-add-chip" data-tpl-add-part="${k}">+ ${k}</button>`
    ).join('');

    const partsHtml = draft.parts.length
      ? draft.parts
          .map((part, idx) => {
            const selected = part.id === this.selectedPartId;
            const summary =
              part.kind === 'content_presenter'
                ? 'Child Slot'
                : part.kind === 'divider'
                  ? 'Horizontal Rule'
                  : part.text || part.valueExpr || part.id;
            return `
              <div class="tpl-part-row${selected ? ' selected' : ''}" data-tpl-select-part="${escapeHtml(part.id)}" data-tpl-part-idx="${idx}" draggable="true">
                <span class="tpl-part-kind-pill">${escapeHtml(part.kind)}</span>
                <span class="tpl-part-label" title="${escapeHtml(summary)}">${escapeHtml(summary)}</span>
                <span class="tpl-part-row-btns">
                  <button type="button" class="tpl-mini-ico" data-tpl-move-up="${idx}" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
                  <button type="button" class="tpl-mini-ico" data-tpl-move-dn="${idx}" title="Move down" ${idx === draft.parts.length - 1 ? 'disabled' : ''}>↓</button>
                  <button type="button" class="tpl-mini-ico" data-tpl-dup-part="${idx}" title="Duplicate part">⧉</button>
                  <button type="button" class="tpl-mini-ico" data-tpl-del-part="${idx}" title="Delete part">×</button>
                </span>
              </div>
            `;
          })
          .join('')
      : `<div style="font-size:11px;color:var(--text-muted);padding:6px 2px">No visual parts yet. Click a part above to add one.</div>`;

    const propsHtml = draft.props
      .map(
        (p, idx) => `
          <div class="tpl-prop-card">
            <div class="tpl-prop-row">
              <input class="input-ctrl mono" data-tpl-ed-pname="${idx}" value="${escapeHtml(p.name)}" placeholder="prop" style="flex:1;min-width:0" />
              <select class="select-ctrl mono" data-tpl-ed-ptype="${idx}" style="width:74px">
                ${(['String', 'Nat', 'Bool', 'Color'] as TemplatePropType[])
                  .map((t) => `<option value="${t}"${p.propType === t ? ' selected' : ''}>${t}</option>`)
                  .join('')}
              </select>
              <button type="button" class="tpl-mini-ico" data-tpl-ed-pdel="${idx}" title="Remove property">×</button>
            </div>
            <div class="tpl-prop-row">
              <input class="input-ctrl mono" data-tpl-ed-pdef="${idx}" value="${escapeHtml(p.defaultValue)}" placeholder="Default ({res:...})" title="Default value" style="flex:1;min-width:0" />
              <input class="input-ctrl mono" data-tpl-ed-psample="${escapeHtml(p.name)}" value="${escapeHtml(this.samplePropValues[p.name] ?? p.defaultValue)}" placeholder="Preview value" title="Live preview test value" style="flex:1;min-width:0" />
            </div>
          </div>
        `
      )
      .join('');

    const triggersHtml = (draft.stateTriggers || [])
      .map(
        (tr, idx) => `
          <div class="tpl-trigger-card">
            <div class="tpl-prop-row">
              <select class="select-ctrl mono" data-tpl-tr-state="${idx}" style="width:94px">
                ${(['hover', 'active', 'disabled', 'checked'] as const)
                  .map((st) => `<option value="${st}"${tr.state === st ? ' selected' : ''}>:${st}</option>`)
                  .join('')}
              </select>
              <input class="input-ctrl mono" data-tpl-tr-op="${idx}" type="number" step="0.05" min="0" max="1" value="${tr.opacity ?? ''}" placeholder="opacity" style="flex:1;min-width:0" />
              <button type="button" class="tpl-mini-ico" data-tpl-tr-del="${idx}" title="Remove trigger">×</button>
            </div>
            <div class="tpl-prop-row">
              <input class="input-ctrl mono" data-tpl-tr-bg="${idx}" value="${escapeHtml(tr.bg || '')}" placeholder="bg ({res:...})" style="flex:1;min-width:0" />
              <input class="input-ctrl mono" data-tpl-tr-border="${idx}" value="${escapeHtml(tr.border || '')}" placeholder="border" style="flex:1;min-width:0" />
            </div>
          </div>
        `
      )
      .join('');

    this.leftPane.innerHTML = `
      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Add Visual Part</span></div>
        <div class="tpl-add-grid">${addChipsHtml}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Visual Tree (${draft.parts.length})</span><span style="font-weight:500;opacity:0.7">Drag to reorder</span></div>
        <div class="tpl-parts-list">${partsHtml}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Template Props ({tpl:...})</span><button type="button" class="btn btn-sm" id="tplEdAddPropBtn">+ Prop</button></div>
        ${propsHtml || '<div style="font-size:11px;color:var(--text-muted)">No properties declared.</div>'}
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Visual State Triggers</span><button type="button" class="btn btn-sm" id="tplEdAddTriggerBtn">+ Trigger</button></div>
        ${triggersHtml || '<div style="font-size:11px;color:var(--text-muted)">Add :hover, :active, :disabled, or :checked triggers.</div>'}
      </div>
    `;

    // Bind Add Part
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-add-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.tplAddPart as ControlTemplatePartKind;
        const part: ControlTemplatePart = {
          id: uid('part'),
          kind,
          ...PART_DEFAULTS[kind]()
        };
        draft.parts.push(part);
        this.selectedPartId = part.id;
        this.renderAll();
      });
    });

    // Bind Select / Drag-Reorder / Move / Dup / Delete on Visual Tree
    this.leftPane.querySelectorAll<HTMLElement>('[data-tpl-select-part]').forEach((row) => {
      const idx = Number(row.dataset.tplPartIdx);
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        this.selectedPartId = row.dataset.tplSelectPart!;
        this.renderLeftPane();
        this.renderPreviewStage();
        this.renderRightPane();
      });
      row.addEventListener('dragstart', () => {
        this.dragPartIndex = idx;
      });
      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        row.classList.add('drag-over');
      });
      row.addEventListener('dragleave', () => {
        row.classList.remove('drag-over');
      });
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('drag-over');
        if (this.dragPartIndex === null || this.dragPartIndex === idx) return;
        const [moved] = draft.parts.splice(this.dragPartIndex, 1);
        draft.parts.splice(idx, 0, moved);
        this.dragPartIndex = null;
        this.renderAll();
      });
    });

    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-move-up]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.tplMoveUp);
        if (i > 0) {
          [draft.parts[i - 1], draft.parts[i]] = [draft.parts[i], draft.parts[i - 1]];
          this.renderAll();
        }
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-move-dn]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.tplMoveDn);
        if (i < draft.parts.length - 1) {
          [draft.parts[i], draft.parts[i + 1]] = [draft.parts[i + 1], draft.parts[i]];
          this.renderAll();
        }
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-dup-part]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.tplDupPart);
        const orig = draft.parts[i];
        if (!orig) return;
        const copy: ControlTemplatePart = { ...cloneGraph(orig), id: uid('part') };
        draft.parts.splice(i + 1, 0, copy);
        this.selectedPartId = copy.id;
        this.renderAll();
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-del-part]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.tplDelPart);
        const removed = draft.parts.splice(i, 1)[0];
        if (removed && this.selectedPartId === removed.id) {
          this.selectedPartId = draft.parts[Math.min(i, draft.parts.length - 1)]?.id ?? null;
        }
        this.renderAll();
      });
    });

    // Bind Props CRUD
    this.leftPane.querySelector('#tplEdAddPropBtn')?.addEventListener('click', () => {
      const name = `prop${draft.props.length + 1}`;
      draft.props.push({ name, propType: 'String', defaultValue: 'Sample' });
      this.samplePropValues[name] = 'Sample';
      this.renderAll();
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-ed-pname]').forEach((el) => {
      el.addEventListener('change', () => {
        const idx = Number(el.dataset.tplEdPname);
        const oldName = draft.props[idx].name;
        const nextName = el.value.trim() || oldName;
        draft.props[idx].name = nextName;
        if (oldName !== nextName) {
          this.samplePropValues[nextName] = this.samplePropValues[oldName] ?? draft.props[idx].defaultValue;
          delete this.samplePropValues[oldName];
        }
        this.renderAll();
      });
    });
    this.leftPane.querySelectorAll<HTMLSelectElement>('[data-tpl-ed-ptype]').forEach((el) => {
      el.addEventListener('change', () => {
        draft.props[Number(el.dataset.tplEdPtype)].propType = el.value as TemplatePropType;
        this.renderVerificationFooter();
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-ed-pdef]').forEach((el) => {
      el.addEventListener('input', () => {
        const idx = Number(el.dataset.tplEdPdef);
        draft.props[idx].defaultValue = el.value;
        this.samplePropValues[draft.props[idx].name] = el.value;
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-ed-psample]').forEach((el) => {
      el.addEventListener('input', () => {
        this.samplePropValues[el.dataset.tplEdPsample!] = el.value;
        this.renderPreviewStage();
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-ed-pdel]').forEach((el) => {
      el.addEventListener('click', () => {
        const removed = draft.props.splice(Number(el.dataset.tplEdPdel), 1)[0];
        if (removed) delete this.samplePropValues[removed.name];
        this.renderAll();
      });
    });

    // Bind Visual State Triggers CRUD
    this.leftPane.querySelector('#tplEdAddTriggerBtn')?.addEventListener('click', () => {
      draft.stateTriggers = draft.stateTriggers || [];
      const used = new Set(draft.stateTriggers.map((t) => t.state));
      const nextState = (['hover', 'active', 'disabled', 'checked'] as const).find((s) => !used.has(s)) || 'hover';
      const newTrigger: ControlTemplateStateTrigger =
        nextState === 'disabled'
          ? { state: 'disabled', opacity: 0.5 }
          : { state: nextState, border: '{res:brandAccent}' };
      draft.stateTriggers.push(newTrigger);
      this.renderAll();
    });
    this.leftPane.querySelectorAll<HTMLSelectElement>('[data-tpl-tr-state]').forEach((el) => {
      el.addEventListener('change', () => {
        if (!draft.stateTriggers) return;
        draft.stateTriggers[Number(el.dataset.tplTrState)].state = el.value as ControlTemplateStateTrigger['state'];
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-tr-op]').forEach((el) => {
      el.addEventListener('input', () => {
        if (!draft.stateTriggers) return;
        const v = el.value.trim();
        draft.stateTriggers[Number(el.dataset.tplTrOp)].opacity = v === '' ? undefined : Math.max(0, Math.min(1, Number(v)));
        this.renderPreviewStage();
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-tr-bg]').forEach((el) => {
      el.addEventListener('input', () => {
        if (!draft.stateTriggers) return;
        draft.stateTriggers[Number(el.dataset.tplTrBg)].bg = el.value || undefined;
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
    });
    this.leftPane.querySelectorAll<HTMLInputElement>('[data-tpl-tr-border]').forEach((el) => {
      el.addEventListener('input', () => {
        if (!draft.stateTriggers) return;
        draft.stateTriggers[Number(el.dataset.tplTrBorder)].border = el.value || undefined;
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
    });
    this.leftPane.querySelectorAll<HTMLButtonElement>('[data-tpl-tr-del]').forEach((el) => {
      el.addEventListener('click', () => {
        draft.stateTriggers?.splice(Number(el.dataset.tplTrDel), 1);
        this.renderAll();
      });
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

    // Apply simulated visual state trigger (:hover / :active / :disabled / :checked) directly!
    if (this.simState !== 'normal') {
      const activeTrigger = (draft.stateTriggers || []).find((tr) => tr.state === this.simState);
      if (this.simState === 'disabled') {
        root.style.opacity = String(activeTrigger?.opacity ?? 0.5);
      }
      if (activeTrigger?.bg) root.style.background = interp(activeTrigger.bg);
      if (activeTrigger?.fg) root.style.color = interp(activeTrigger.fg);
      if (activeTrigger?.border) root.style.borderColor = interp(activeTrigger.border);
      if (typeof activeTrigger?.opacity === 'number') root.style.opacity = String(activeTrigger.opacity);
    }

    if (!draft.parts.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:12px;opacity:0.65;text-align:center;padding:18px 8px';
      empty.textContent = 'Add parts from the left palette to compose this ControlTemplate.';
      root.appendChild(empty);
    } else {
      draft.parts.forEach((part) => {
        const wrapper = document.createElement('div');
        wrapper.className = `tpl-wysiwyg-part${part.id === this.selectedPartId ? ' selected' : ''}`;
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
          this.selectedPartId = part.id;
          this.renderLeftPane();
          this.renderPreviewStage();
          this.renderRightPane();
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
    const part = draft.parts.find((p) => p.id === this.selectedPartId) || null;
    const bundle = this.getResourceBundle();

    if (!part) {
      this.rightPane.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:12px 4px">Select a visual part from the tree or live preview canvas to edit its properties and bindings.</div>`;
      return;
    }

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
              `<button type="button" class="tpl-bind-chip" data-insert-token="{tpl:${escapeHtml(p.name)}}" title="Insert {tpl:${escapeHtml(p.name)}} into focused field">{tpl:${escapeHtml(p.name)}}</button>`
          )
          .join('')
      : `<span style="font-size:10.5px;color:var(--text-muted)">Add Template Props on the left to bind them.</span>`;

    const resTokensHtml = bundle
      ? [
          ...(bundle.tokens || []).map((t) => {
            const val = this.simDark && t.darkValue ? t.darkValue : t.value;
            const swatch = t.kind === 'color' ? `<span class="tpl-bind-swatch" style="background:${escapeHtml(val)}"></span>` : '';
            return `<button type="button" class="tpl-bind-chip res" data-insert-token="{res:${escapeHtml(t.key)}}" title="${escapeHtml(t.key)} = ${escapeHtml(val)}">${swatch}{res:${escapeHtml(t.key)}}</button>`;
          }),
          ...(bundle.entries || []).map(
            (e) =>
              `<button type="button" class="tpl-bind-chip res" data-insert-token="{res:${escapeHtml(e.key)}}" title="i18n string: ${escapeHtml(e.values[this.simLocale] || '')}">🌐 {res:${escapeHtml(e.key)}}</button>`
          )
        ].join('')
      : `<span style="font-size:10.5px;color:var(--text-muted)">Wire a Resource Dictionary node to bind tokens.</span>`;

    this.rightPane.innerHTML = `
      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Selected Part Inspector</span><span class="tpl-part-kind-pill">${escapeHtml(part.kind)}</span></div>

        <div class="field-group">
          <label class="field-label" for="tplPartKindSel">Part Kind</label>
          <select class="select-ctrl mono" id="tplPartKindSel">
            ${PART_KINDS.map((k) => `<option value="${k}"${part.kind === k ? ' selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>

        ${
          part.kind !== 'divider' && part.kind !== 'content_presenter' && part.kind !== 'progress'
            ? `<div class="field-group">
                <label class="field-label" for="tplPartTextInp">Text / Label <span class="field-hint">{tpl:...} / {res:...}</span></label>
                <input class="input-ctrl mono" id="tplPartTextInp" data-part-field="text" value="${escapeHtml(part.text || '')}" placeholder="{tpl:title}" />
              </div>`
            : ''
        }

        ${
          part.kind === 'progress'
            ? `<div class="field-group">
                <label class="field-label" for="tplPartValInp">Progress Value (0–100 or {tpl:...})</label>
                <input class="input-ctrl mono" id="tplPartValInp" data-part-field="valueExpr" value="${escapeHtml(part.valueExpr || '65')}" />
              </div>`
            : ''
        }

        <div class="field-group">
          <label class="field-label" for="tplPartBgInp">Background Brush</label>
          <div class="tpl-color-input-row">
            <input type="color" class="tpl-color-mini" id="tplPartBgColor" value="${resolveHexForPicker(part.bg, '#2563eb')}" aria-label="Pick background color" />
            <input class="input-ctrl mono" id="tplPartBgInp" data-part-field="bg" value="${escapeHtml(part.bg || '')}" placeholder="{res:brandAccent} or #hex" style="flex:1" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartFgInp">Foreground / Text Brush</label>
          <div class="tpl-color-input-row">
            <input type="color" class="tpl-color-mini" id="tplPartFgColor" value="${resolveHexForPicker(part.fg, '#0f172a')}" aria-label="Pick text color" />
            <input class="input-ctrl mono" id="tplPartFgInp" data-part-field="fg" value="${escapeHtml(part.fg || '')}" placeholder="{res:surfaceFg} or #ffffff" style="flex:1" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartBorderInp">Border Brush</label>
          <div class="tpl-color-input-row">
            <input type="color" class="tpl-color-mini" id="tplPartBorderColor" value="${resolveHexForPicker(part.border, '#cbd5e1')}" aria-label="Pick border color" />
            <input class="input-ctrl mono" id="tplPartBorderInp" data-part-field="border" value="${escapeHtml(part.border || '')}" placeholder="{res:brandAccent}" style="flex:1" />
          </div>
        </div>

        <div class="tpl-prop-row">
          <div class="field-group" style="flex:1">
            <label class="field-label" for="tplPartFontInp">Font Size</label>
            <input class="input-ctrl mono" id="tplPartFontInp" data-part-field="fontSize" value="${escapeHtml(part.fontSize || '')}" placeholder="14px" />
          </div>
          <div class="field-group" style="flex:1">
            <label class="field-label" for="tplPartRadInp">Radius</label>
            <input class="input-ctrl mono" id="tplPartRadInp" data-part-field="radius" value="${escapeHtml(part.radius || '')}" placeholder="{res:cardRadius}" />
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartPadInp">Padding</label>
          <input class="input-ctrl mono" id="tplPartPadInp" data-part-field="padding" value="${escapeHtml(part.padding || '')}" placeholder="6px 10px" />
        </div>

        <div class="field-group">
          <label class="field-label" for="tplPartVisSel">Visible When Prop (Optional)</label>
          <select class="select-ctrl mono" id="tplPartVisSel">
            <option value="">Always visible</option>
            ${draft.props
              .map((p) => `<option value="${escapeHtml(p.name)}"${part.visibleProp === p.name ? ' selected' : ''}>${escapeHtml(p.name)} (${p.propType})</option>`)
              .join('')}
          </select>
        </div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Click to Bind Prop → <code>${escapeHtml(this.lastFocusedField)}</code></span></div>
        <div class="tpl-bind-chips">${propChipsHtml}</div>
      </div>

      <div class="tpl-sec-block">
        <div class="tpl-sec-head"><span>Click to Bind Resource → <code>${escapeHtml(this.lastFocusedField)}</code></span></div>
        <div class="tpl-bind-chips">${resTokensHtml}</div>
      </div>
    `;

    // Bind Part Kind
    this.rightPane.querySelector<HTMLSelectElement>('#tplPartKindSel')?.addEventListener('change', (e) => {
      part.kind = (e.currentTarget as HTMLSelectElement).value as ControlTemplatePartKind;
      this.renderAll();
    });

    // Bind text/style inputs & track lastFocusedField
    this.rightPane.querySelectorAll<HTMLInputElement>('[data-part-field]').forEach((inp) => {
      const field = inp.dataset.partField as EditablePartField;
      inp.addEventListener('focus', () => {
        this.lastFocusedField = field;
        this.rightPane.querySelectorAll('.tpl-sec-head code').forEach((c) => {
          c.textContent = field;
        });
      });
      inp.addEventListener('input', () => {
        (part as unknown as Record<string, string | undefined>)[field] = inp.value || undefined;
        this.renderLeftPane();
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
    });

    // Bind native color pickers
    const bindColor = (pickerId: string, inputId: string, field: 'bg' | 'fg' | 'border') => {
      const picker = this.rightPane.querySelector<HTMLInputElement>(pickerId);
      const txt = this.rightPane.querySelector<HTMLInputElement>(inputId);
      picker?.addEventListener('input', () => {
        part[field] = picker.value;
        if (txt) txt.value = picker.value;
        this.lastFocusedField = field;
        this.renderPreviewStage();
        this.renderVerificationFooter();
      });
    };
    bindColor('#tplPartBgColor', '#tplPartBgInp', 'bg');
    bindColor('#tplPartFgColor', '#tplPartFgInp', 'fg');
    bindColor('#tplPartBorderColor', '#tplPartBorderInp', 'border');

    // Bind visibleProp
    this.rightPane.querySelector<HTMLSelectElement>('#tplPartVisSel')?.addEventListener('change', (e) => {
      part.visibleProp = (e.currentTarget as HTMLSelectElement).value || undefined;
      this.renderPreviewStage();
      this.renderVerificationFooter();
    });

    // Bind one-click {tpl:...} / {res:...} token insertion chips
    this.rightPane.querySelectorAll<HTMLButtonElement>('[data-insert-token]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const token = chip.dataset.insertToken!;
        const field = this.lastFocusedField;
        const targetInp = this.rightPane.querySelector<HTMLInputElement>(`[data-part-field="${field}"]`);
        const isBrush = field === 'bg' || field === 'fg' || field === 'border' || field === 'radius';
        const nextVal = isBrush ? token : `${(part[field] || '').trim() ? `${part[field]} ` : ''}${token}`;
        (part as unknown as Record<string, string | undefined>)[field] = nextVal;
        if (targetInp) targetInp.value = nextVal;
        this.renderLeftPane();
        this.renderPreviewStage();
        this.renderVerificationFooter();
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
    if (!draft.parts.length) errors.push('TPL001: needs ≥ 1 part');
    if (missingProps.length) errors.push(`TPL002: undeclared {tpl:${missingProps.join(', ')}}`);
    if (missingRes.length) errors.push(`TPL003: unresolved {res:${missingRes.join(', ')}}`);

    if (errors.length === 0) {
      this.verifyStatusEl.className = 'logic-status ok';
      this.verifyStatusEl.textContent = `✓ Valid (${draft.props.length} props · ${draft.parts.length} parts · ${usedRes.length} {res} bindings) — Lean 4 control_templates_valid ready`;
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

    this.activeCallbacks.recordHistory();
    target.templateName = this.draft.templateName.trim() || target.name;
    target.targetKind = this.draft.targetKind;
    target.props = cloneGraph(this.draft.props);
    target.parts = cloneGraph(this.draft.parts);
    target.stateTriggers = cloneGraph(this.draft.stateTriggers || []);

    const cb = this.activeCallbacks;
    this.close();
    cb.refreshAll({ rebuildPreview: true });
    showToast(`Applied visual template '${target.templateName}' (${target.parts.length} parts)`);
  }
}
