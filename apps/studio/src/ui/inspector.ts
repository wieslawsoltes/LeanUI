import { coerceInitValue, escapeHtml, getNodeById, type GraphNode, type LeanType } from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import { getRequiredEl } from './dom.js';

const ACCENT_COLORS: Record<GraphNode['kind'], string> = {
  state: 'var(--accent-state)',
  computed: 'var(--accent-computed)',
  action: 'var(--accent-action)',
  invariant: 'var(--accent-invariant)',
  container: 'var(--accent-view)',
  text: 'var(--accent-view)',
  input: 'var(--accent-view)',
  button: 'var(--accent-view)'
};

export function renderInspector(state: StudioState, callbacks: StudioCallbacks): void {
  const panel = getRequiredEl('inspectorPanel');
  const node = getNodeById(state.nodes, state.selectedNodeId);

  if (!node) {
    if (state.selectedEdgeId) {
      const edge = state.edges.find((e) => e.id === state.selectedEdgeId);
      if (edge) {
        const fn = getNodeById(state.nodes, edge.fromNode);
        const tn = getNodeById(state.nodes, edge.toNode);
        const isErr = state.invalidEdgeIds.has(edge.id);
        panel.innerHTML = `
          <div class="section-header"><span class="section-title">Edge Inspector</span></div>
          <div class="inspector-node-banner" style="border-color:${isErr ? 'var(--accent-error)' : 'var(--border-strong)'}">
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-primary)">${escapeHtml(fn?.name)}.${escapeHtml(edge.fromPort)} → ${escapeHtml(tn?.name)}.${escapeHtml(edge.toPort)}</span>
          </div>
          <p style="font-size:11.5px;color:${isErr ? '#fda4af' : 'var(--text-secondary)'}">
            ${isErr ? 'Type mismatch detected by Lean 4 verifier. Remove this wire or adjust node types.' : 'Valid typed connection between ports.'}
          </p>
          <button class="btn btn-danger" id="inspDeleteEdgeBtn" type="button">Delete Connection</button>
        `;
        getRequiredEl('inspDeleteEdgeBtn').addEventListener('click', () => callbacks.deleteEdge(edge.id));
        return;
      }
    }

    panel.innerHTML = `
      <div class="section-header"><span class="section-title">Node Inspector</span></div>
      <div class="inspector-empty">
        Select any node on the canvas to inspect &amp; edit its Lean 4 signature, expressions, HTML attributes, and port bindings.
      </div>
    `;
    return;
  }

  let fieldsHtml = `
    <div class="field-group">
      <label class="field-label" for="insp_name">Name / Identifier</label>
      <input class="input-ctrl mono" id="insp_name" value="${escapeHtml(node.name)}" />
    </div>
  `;

  if (node.kind === 'state') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Lean 4 Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[])
            .map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_initValue">Initial Value <span class="field-hint">initState</span></label>
        ${
          node.leanType === 'Bool'
            ? `<select class="select-ctrl mono" id="insp_initValue">
                <option value="false"${String(node.initValue) !== 'true' ? ' selected' : ''}>false</option>
                <option value="true"${String(node.initValue) === 'true' ? ' selected' : ''}>true</option>
               </select>`
            : `<input class="input-ctrl mono" id="insp_initValue" value="${escapeHtml(node.initValue)}" />`
        }
      </div>
    `;
  } else if (node.kind === 'computed') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Return Lean Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[])
            .map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_expr">Expression <span class="field-hint">Pure formula</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
    `;
  } else if (node.kind === 'action') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">State Update Rule <span class="field-hint">field = expr</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
    `;
  } else if (node.kind === 'invariant') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">Prop Predicate <span class="field-hint">Must hold ∀ steps</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
    `;
  } else if (node.kind === 'container') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tag">HTML Tag</label>
        <select class="select-ctrl mono" id="insp_tag">
          ${['section', 'div', 'form', 'main', 'header']
            .map((t) => `<option value="${t}"${node.tag === t ? ' selected' : ''}>&lt;${t}&gt;</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_layout">Flex Layout</label>
        <select class="select-ctrl" id="insp_layout">
          <option value="col"${node.layout !== 'row' ? ' selected' : ''}>Column (Vertical)</option>
          <option value="row"${node.layout === 'row' ? ' selected' : ''}>Row (Horizontal)</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_styleVariant">Surface Style</label>
        <select class="select-ctrl" id="insp_styleVariant">
          <option value="card"${node.styleVariant !== 'plain' ? ' selected' : ''}>Elevated Card</option>
          <option value="plain"${node.styleVariant === 'plain' ? ' selected' : ''}>Plain Group</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'text') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tag">HTML Tag / Style</label>
        <select class="select-ctrl mono" id="insp_tag">
          ${['h1', 'h2', 'h3', 'p', 'span', 'badge']
            .map((t) => `<option value="${t}"${node.tag === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_staticText">Static Text <span class="field-hint">when unbound</span></label>
        <input class="input-ctrl" id="insp_staticText" value="${escapeHtml(node.staticText || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_prefixText">Bound Prefix</label>
        <input class="input-ctrl" id="insp_prefixText" value="${escapeHtml(node.prefixText || '')}" placeholder="e.g. Count: " />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_suffixText">Bound Suffix</label>
        <input class="input-ctrl" id="insp_suffixText" value="${escapeHtml(node.suffixText || '')}" placeholder="e.g. items" />
      </div>
    `;
  } else if (node.kind === 'input') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_inputType">Input Type</label>
        <select class="select-ctrl mono" id="insp_inputType">
          <option value="text"${node.inputType === 'text' ? ' selected' : ''}>text (String)</option>
          <option value="number"${node.inputType === 'number' ? ' selected' : ''}>number (Nat/Int)</option>
          <option value="checkbox"${node.inputType === 'checkbox' ? ' selected' : ''}>checkbox (Bool)</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_label">Field Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_placeholder">Placeholder</label>
        <input class="input-ctrl" id="insp_placeholder" value="${escapeHtml(node.placeholder || '')}" />
      </div>
    `;
  } else if (node.kind === 'button') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Button Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Button Variant</label>
        <select class="select-ctrl" id="insp_variant">
          <option value="primary"${node.variant === 'primary' ? ' selected' : ''}>Primary (Blue)</option>
          <option value="secondary"${node.variant === 'secondary' ? ' selected' : ''}>Secondary (Slate)</option>
          <option value="danger"${node.variant === 'danger' ? ' selected' : ''}>Danger (Rose)</option>
        </select>
      </div>
    `;
  }

  const connectedEdges = state.edges.filter((e) => e.fromNode === node.id || e.toNode === node.id);
  const edgesHtml = connectedEdges.length
    ? connectedEdges
        .map((e) => {
          const fn = getNodeById(state.nodes, e.fromNode);
          const tn = getNodeById(state.nodes, e.toNode);
          const isErr = state.invalidEdgeIds.has(e.id);
          return `
            <div class="edge-item${isErr ? ' edge-err' : ''}">
              <span class="edge-item-text" title="${escapeHtml(fn?.name)}.${escapeHtml(e.fromPort)} → ${escapeHtml(tn?.name)}.${escapeHtml(e.toPort)}">
                ${escapeHtml(fn?.name)}.${escapeHtml(e.fromPort)} → ${escapeHtml(tn?.name)}.${escapeHtml(e.toPort)}
              </span>
              <button type="button" class="unlink-btn" data-unlink-edge="${e.id}" title="Unlink edge">×</button>
            </div>`;
        })
        .join('')
    : `<div style="font-size:11px;color:var(--text-muted)">No connected wires</div>`;

  panel.innerHTML = `
    <div class="section-header">
      <span class="section-title">Node Inspector</span>
      <button class="btn btn-sm btn-danger" id="inspDeleteNodeBtn" type="button">Delete</button>
    </div>
    <div class="inspector-node-banner">
      <span class="inspector-badge" style="background:rgba(255,255,255,0.06);color:${ACCENT_COLORS[node.kind]}">${escapeHtml(node.kind)}</span>
      <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted)">${escapeHtml(node.id)}</span>
    </div>
    ${fieldsHtml}
    <div class="field-group" style="margin-top:4px;">
      <label class="field-label">Connected Edges <span class="field-hint">${connectedEdges.length}</span></label>
      <div class="edge-list">${edgesHtml}</div>
    </div>
  `;

  const bindField = (elId: string, prop: string, onChangeExtra?: () => void) => {
    const el = document.getElementById(elId) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
    if (!el) return;
    let recordedForFocus = false;
    el.addEventListener('focus', () => {
      recordedForFocus = false;
    });
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      if (!recordedForFocus || el.tagName === 'SELECT') {
        callbacks.recordHistory();
        recordedForFocus = true;
      }
      (node as unknown as Record<string, unknown>)[prop] = el.value;
      if (onChangeExtra) onChangeExtra();
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: el.tagName !== 'SELECT' });
    });
  };

  bindField('insp_name', 'name', () => callbacks.syncRuntimeStateSchema(false));
  bindField('insp_leanType', 'leanType', () => {
    if (node.kind === 'state') {
      node.initValue = String(coerceInitValue(node.initValue, node.leanType));
      callbacks.syncRuntimeStateSchema(true);
    }
  });
  bindField('insp_initValue', 'initValue', () => callbacks.syncRuntimeStateSchema(true));
  bindField('insp_expr', 'expr');
  bindField('insp_tag', 'tag');
  bindField('insp_layout', 'layout');
  bindField('insp_styleVariant', 'styleVariant');
  bindField('insp_staticText', 'staticText');
  bindField('insp_prefixText', 'prefixText');
  bindField('insp_suffixText', 'suffixText');
  bindField('insp_inputType', 'inputType');
  bindField('insp_label', 'label');
  bindField('insp_placeholder', 'placeholder');
  bindField('insp_variant', 'variant');

  getRequiredEl('inspDeleteNodeBtn').addEventListener('click', () => callbacks.deleteNode(node.id));
  panel.querySelectorAll<HTMLButtonElement>('[data-unlink-edge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.unlinkEdge) callbacks.deleteEdge(btn.dataset.unlinkEdge);
    });
  });
}
