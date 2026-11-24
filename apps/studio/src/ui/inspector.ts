import {
  coerceInitValue,
  escapeHtml,
  extractModuleExports,
  getAllModules,
  getNodeById,
  type CollectionFieldDef,
  type GraphNode,
  type LeanType,
  type TableColumnDef
} from '@leanui/core';
import {
  getPrimarySelectedNodeId,
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  type StudioCallbacks,
  type StudioState
} from '../state.js';
import { getRequiredEl } from './dom.js';

const ACCENT_COLORS: Record<GraphNode['kind'], string> = {
  state: 'var(--accent-state)',
  collection: '#0ea5e9',
  computed: 'var(--accent-computed)',
  predicate: '#ec4899',
  action: 'var(--accent-action)',
  invariant: 'var(--accent-invariant)',
  effect: '#f97316',
  subprogram: '#a855f7',
  module_ref: '#a855f7',
  group: '#64748b',
  reroute: '#94a3b8',
  portal_out: '#14b8a6',
  portal_in: '#14b8a6',
  container: 'var(--accent-view)',
  conditional: '#ec4899',
  tabs: 'var(--accent-view)',
  text: 'var(--accent-view)',
  input: 'var(--accent-view)',
  textarea: 'var(--accent-view)',
  select: 'var(--accent-view)',
  toggle: 'var(--accent-view)',
  button: 'var(--accent-view)',
  progress: '#10b981',
  alert: '#f59e0b',
  list: '#0ea5e9',
  table: '#0ea5e9'
};

const GROUP_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#06b6d4', '#f59e0b', '#ec4899', '#f43f5e'];

export function renderInspector(state: StudioState, callbacks: StudioCallbacks): void {
  const panel = getRequiredEl('inspectorPanel');

  // Multi-selection batch inspector
  if (state.selectedNodeIds.size > 1) {
    const count = state.selectedNodeIds.size;
    panel.innerHTML = `
      <div class="section-header">
        <span class="section-title">Multi-Selection</span>
        <span class="inspector-badge" style="background:rgba(59,130,246,0.18);color:#93c5fd">${count} nodes</span>
      </div>
      <div class="multi-ops-grid">
        <button type="button" class="btn btn-sm" id="inspDupMulti">Duplicate (⌘D)</button>
        <button type="button" class="btn btn-sm" id="inspCopyMulti">Copy (⌘C)</button>
        <button type="button" class="btn btn-sm btn-primary" id="inspGroupMulti">Group (⌘G)</button>
        <button type="button" class="btn btn-sm btn-cyan" id="inspExtractMulti">↗ Extract Sub-Program</button>
      </div>
      <div class="field-group">
        <label class="field-label">Align Nodes</label>
        <div class="align-grid">
          <button type="button" class="btn btn-sm" data-align="left">Left</button>
          <button type="button" class="btn btn-sm" data-align="center">Center</button>
          <button type="button" class="btn btn-sm" data-align="right">Right</button>
          <button type="button" class="btn btn-sm" data-align="top">Top</button>
          <button type="button" class="btn btn-sm" data-align="middle">Middle</button>
          <button type="button" class="btn btn-sm" data-align="bottom">Bottom</button>
        </div>
      </div>
      ${
        count >= 3
          ? `<div class="field-group">
              <label class="field-label">Distribute Evenly</label>
              <div class="multi-ops-grid">
                <button type="button" class="btn btn-sm" data-dist="horizontal">Horizontal</button>
                <button type="button" class="btn btn-sm" data-dist="vertical">Vertical</button>
              </div>
            </div>`
          : ''
      }
      <button type="button" class="btn btn-danger" id="inspDelMulti">Delete ${count} Nodes</button>
    `;

    getRequiredEl('inspDupMulti').addEventListener('click', () => callbacks.duplicateSelection());
    getRequiredEl('inspCopyMulti').addEventListener('click', () => callbacks.copySelection());
    getRequiredEl('inspGroupMulti').addEventListener('click', () => callbacks.groupSelection());
    getRequiredEl('inspExtractMulti').addEventListener('click', () => callbacks.extractSubProgram());
    getRequiredEl('inspDelMulti').addEventListener('click', () => callbacks.deleteSelection());
    panel.querySelectorAll<HTMLButtonElement>('[data-align]').forEach((b) => {
      b.addEventListener('click', () => callbacks.alignSelection(b.dataset.align as 'left'));
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-dist]').forEach((b) => {
      b.addEventListener('click', () => callbacks.distributeSelection(b.dataset.dist as 'horizontal' | 'vertical'));
    });
    return;
  }

  const node = getNodeById(state.nodes, getPrimarySelectedNodeId(state));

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
        Select a node to inspect its Lean 4 signature &amp; properties, Shift+Click / drag box to multi-select, or double-click any logic/sub-program node.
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
  } else if (node.kind === 'collection') {
    const schemaRows = node.schema
      .map(
        (f, i) => `
        <div class="schema-row">
          <input class="input-ctrl mono" data-schema-name="${i}" value="${escapeHtml(f.name)}" placeholder="field" />
          <select class="select-ctrl mono" data-schema-type="${i}" style="width:76px">
            ${(['String', 'Nat', 'Int', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${f.type === t ? ' selected' : ''}>${t}</option>`).join('')}
          </select>
          <button type="button" class="unlink-btn" data-schema-del="${i}" title="Remove field">×</button>
        </div>`
      )
      .join('');
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_itemName">Item Struct Name</label>
        <input class="input-ctrl mono" id="insp_itemName" value="${escapeHtml(node.itemName)}" />
      </div>
      <div class="field-group">
        <label class="field-label">Item Schema <button type="button" class="btn btn-sm" id="inspAddSchemaField">+ Field</button></label>
        <div class="schema-list">${schemaRows}</div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_initialRows">Initial Rows <span class="field-hint">JSON array</span></label>
        <textarea class="textarea-ctrl mono" id="insp_initialRows" style="min-height:84px">${escapeHtml(JSON.stringify(node.initialRows, null, 2))}</textarea>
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
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn">ƒ Open Logic Node Editor</button>
    `;
  } else if (node.kind === 'predicate') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">Boolean Predicate <span class="field-hint">Returns Bool</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn">ƒ Open Logic Node Editor</button>
    `;
  } else if (node.kind === 'action') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">State Update Rule <span class="field-hint">field = expr; ...</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
      <button type="button" class="btn btn-primary" id="inspOpenLogicBtn">ƒ Open Logic Node Editor</button>
    `;
  } else if (node.kind === 'invariant') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_expr">Prop Predicate <span class="field-hint">Must hold ∀ steps</span></label>
        <textarea class="textarea-ctrl mono" id="insp_expr">${escapeHtml(node.expr)}</textarea>
      </div>
      <button type="button" class="btn btn-emerald" id="inspOpenLogicBtn">ƒ Open Predicate Node Editor</button>
    `;
  } else if (node.kind === 'effect') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_effectKind">Effect Kind</label>
        <select class="select-ctrl mono" id="insp_effectKind">
          ${['notify', 'log', 'persist'].map((k) => `<option value="${k}"${node.effectKind === k ? ' selected' : ''}>${k}</option>`).join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_payloadExpr">Payload Expression</label>
        <input class="input-ctrl mono" id="insp_payloadExpr" value="${escapeHtml(node.payloadExpr)}" />
      </div>
    `;
  } else if (node.kind === 'subprogram') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_description">Description</label>
        <textarea class="textarea-ctrl" id="insp_description">${escapeHtml(node.description || '')}</textarea>
      </div>
      <div class="subprogram-stats">
        <span>${node.subGraph.nodes.length} nested nodes</span> • <span>${node.subGraph.edges.length} edges</span>
      </div>
      <button type="button" class="btn btn-cyan" id="inspEnterSubBtn">↗ Open Sub-Program Editor</button>
    `;
  } else if (node.kind === 'module_ref') {
    const allMods = getAllModules(state.solution).filter((x) => x.module.id !== state.activeModuleId);
    const targetEntry = allMods.find((x) => x.module.id === node.targetModuleId);
    const exportsList = targetEntry ? extractModuleExports(targetEntry.module) : [];
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_targetModuleId">Target Solution Module</label>
        <select class="select-ctrl mono" id="insp_targetModuleId">
          <option value="">-- Select Module --</option>
          ${allMods
            .slice(0, 120)
            .map(
              ({ project, module }) =>
                `<option value="${escapeHtml(module.id)}"${node.targetModuleId === module.id ? ' selected' : ''}>${escapeHtml(project.namespace)}.${escapeHtml(module.name)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_importedSymbol">Imported Export Symbol</label>
        ${
          exportsList.length
            ? `<select class="select-ctrl mono" id="insp_importedSymbol">
                ${exportsList.map((ex) => `<option value="${escapeHtml(ex.name)}"${node.importedSymbol === ex.name ? ' selected' : ''}>${escapeHtml(ex.name)} : ${escapeHtml(ex.portType)}</option>`).join('')}
               </select>`
            : `<input class="input-ctrl mono" id="insp_importedSymbol" value="${escapeHtml(node.importedSymbol || '')}" />`
        }
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Exported Lean Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      ${
        node.targetModuleId
          ? `<button type="button" class="btn btn-cyan" id="inspOpenRefModBtn">↗ Open '${escapeHtml(node.targetModuleName)}' Tab</button>`
          : ''
      }
    `;
  } else if (node.kind === 'portal_out' || node.kind === 'portal_in') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_channel">Wireless Channel Name</label>
        <input class="input-ctrl mono" id="insp_channel" value="${escapeHtml(node.channel)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_leanType">Channel Lean Type</label>
        <select class="select-ctrl mono" id="insp_leanType">
          ${(['Nat', 'Int', 'String', 'Bool'] as LeanType[]).map((t) => `<option value="${t}"${node.leanType === t ? ' selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <button type="button" class="btn btn-cyan" id="inspJumpPortalBtn">⇄ Jump to Matching Portal</button>
    `;
  } else if (node.kind === 'reroute') {
    fieldsHtml += `
      <p style="font-size:11.5px;color:var(--text-secondary)">
        Compact waypoint node for zero-spaghetti wire routing. Shift+Click any edge on the canvas to splice a new Reroute.
      </p>
    `;
  } else if (node.kind === 'group') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label">Group Accent Color</label>
        <div class="color-swatches">
          ${GROUP_COLORS.map((c) => `<button type="button" class="color-swatch${node.color === c ? ' active' : ''}" data-grp-color="${c}" style="background:${c}" title="${c}"></button>`).join('')}
        </div>
      </div>
      <div class="multi-ops-grid">
        <div class="field-group">
          <label class="field-label" for="insp_width">Width</label>
          <input class="input-ctrl mono" id="insp_width" type="number" value="${node.width}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="insp_height">Height</label>
          <input class="input-ctrl mono" id="insp_height" type="number" value="${node.height}" />
        </div>
      </div>
    `;
  } else if (node.kind === 'container') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tag">HTML Tag</label>
        <select class="select-ctrl mono" id="insp_tag">
          ${['section', 'div', 'form', 'main', 'header', 'footer', 'article']
            .map((t) => `<option value="${t}"${node.tag === t ? ' selected' : ''}>&lt;${t}&gt;</option>`)
            .join('')}
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_layout">Layout</label>
        <select class="select-ctrl" id="insp_layout">
          <option value="col"${node.layout === 'col' ? ' selected' : ''}>Column (Vertical)</option>
          <option value="row"${node.layout === 'row' ? ' selected' : ''}>Row (Horizontal)</option>
          <option value="grid"${node.layout === 'grid' ? ' selected' : ''}>Responsive Grid</option>
        </select>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_styleVariant">Surface Style</label>
        <select class="select-ctrl" id="insp_styleVariant">
          <option value="card"${node.styleVariant === 'card' ? ' selected' : ''}>Elevated Card</option>
          <option value="bordered"${node.styleVariant === 'bordered' ? ' selected' : ''}>Bordered Box</option>
          <option value="plain"${node.styleVariant === 'plain' ? ' selected' : ''}>Plain Group</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'conditional') {
    fieldsHtml += `
      <label class="check-ctrl-row">
        <input type="checkbox" id="insp_invert"${node.invert ? ' checked' : ''} />
        <span>Invert Condition (!when)</span>
      </label>
    `;
  } else if (node.kind === 'tabs') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tabs">Tab Labels <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl" id="insp_tabs" value="${escapeHtml((node.tabs || []).join(', '))}" />
      </div>
    `;
  } else if (node.kind === 'text') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_tag">HTML Tag / Style</label>
        <select class="select-ctrl mono" id="insp_tag">
          ${['h1', 'h2', 'h3', 'p', 'span', 'badge', 'code']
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
        <input class="input-ctrl" id="insp_prefixText" value="${escapeHtml(node.prefixText || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_suffixText">Bound Suffix</label>
        <input class="input-ctrl" id="insp_suffixText" value="${escapeHtml(node.suffixText || '')}" />
      </div>
    `;
  } else if (node.kind === 'input') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_inputType">Input Type</label>
        <select class="select-ctrl mono" id="insp_inputType">
          ${['text', 'number', 'checkbox', 'email', 'password', 'range', 'date']
            .map((t) => `<option value="${t}"${node.inputType === t ? ' selected' : ''}>${t}</option>`)
            .join('')}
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
  } else if (node.kind === 'textarea') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_placeholder">Placeholder</label>
        <input class="input-ctrl" id="insp_placeholder" value="${escapeHtml(node.placeholder || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_rows">Rows</label>
        <input class="input-ctrl mono" id="insp_rows" type="number" min="1" max="12" value="${node.rows || 3}" />
      </div>
    `;
  } else if (node.kind === 'select') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_options">Options <span class="field-hint">comma-separated</span></label>
        <input class="input-ctrl" id="insp_options" value="${escapeHtml((node.options || []).join(', '))}" />
      </div>
    `;
  } else if (node.kind === 'toggle') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Switch Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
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
          <option value="ghost"${node.variant === 'ghost' ? ' selected' : ''}>Ghost</option>
        </select>
      </div>
    `;
  } else if (node.kind === 'progress') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_label">Label</label>
        <input class="input-ctrl" id="insp_label" value="${escapeHtml(node.label || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_max">Default Max</label>
        <input class="input-ctrl mono" id="insp_max" type="number" min="1" value="${node.max || 100}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Color Variant</label>
        <select class="select-ctrl" id="insp_variant">
          ${['primary', 'emerald', 'amber', 'danger'].map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
    `;
  } else if (node.kind === 'alert') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_title">Title</label>
        <input class="input-ctrl" id="insp_title" value="${escapeHtml(node.title || '')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_staticText">Message</label>
        <textarea class="textarea-ctrl" id="insp_staticText">${escapeHtml(node.staticText || '')}</textarea>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_variant">Severity</label>
        <select class="select-ctrl" id="insp_variant">
          ${['info', 'success', 'warning', 'error'].map((v) => `<option value="${v}"${node.variant === v ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
    `;
  } else if (node.kind === 'list') {
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label" for="insp_itemTemplate">Item Template <span class="field-hint">{field}</span></label>
        <input class="input-ctrl mono" id="insp_itemTemplate" value="${escapeHtml(node.itemTemplate || '{title}')}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_emptyText">Empty State Text</label>
        <input class="input-ctrl" id="insp_emptyText" value="${escapeHtml(node.emptyText || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_ordered"${node.ordered ? ' checked' : ''} /><span>Ordered List (&lt;ol&gt;)</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_showRemoveButton"${node.showRemoveButton ? ' checked' : ''} /><span>Show Row Remove Button</span></label>
    `;
  } else if (node.kind === 'table') {
    const colRows = (node.columns || [])
      .map(
        (c, i) => `
        <div class="schema-row">
          <input class="input-ctrl mono" data-col-key="${i}" value="${escapeHtml(c.key)}" placeholder="key" />
          <input class="input-ctrl" data-col-header="${i}" value="${escapeHtml(c.header)}" placeholder="Header" />
          <button type="button" class="unlink-btn" data-col-del="${i}" title="Remove column">×</button>
        </div>`
      )
      .join('');
    fieldsHtml += `
      <div class="field-group">
        <label class="field-label">Columns <button type="button" class="btn btn-sm" id="inspAddTableCol">+ Col</button></label>
        <div class="schema-list">${colRows}</div>
      </div>
      <div class="field-group">
        <label class="field-label" for="insp_emptyText">Empty Text</label>
        <input class="input-ctrl" id="insp_emptyText" value="${escapeHtml(node.emptyText || '')}" />
      </div>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_striped"${node.striped ? ' checked' : ''} /><span>Striped Rows</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_sortable"${node.sortable ? ' checked' : ''} /><span>Sortable Headers</span></label>
      <label class="check-ctrl-row"><input type="checkbox" id="insp_showRemoveButton"${node.showRemoveButton ? ' checked' : ''} /><span>Show Row Remove Button</span></label>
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
    ${
      node.kind !== 'group'
        ? `<div class="field-group" style="margin-top:4px;">
            <label class="field-label">Connected Edges <span class="field-hint">${connectedEdges.length}</span></label>
            <div class="edge-list">${edgesHtml}</div>
          </div>`
        : ''
    }
  `;

  const bindField = (elId: string, prop: string, onChangeExtra?: (raw: string) => void) => {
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
      if (el instanceof HTMLInputElement && el.type === 'number') {
        (node as unknown as Record<string, unknown>)[prop] = Math.max(1, Number(el.value) || 1);
      } else {
        (node as unknown as Record<string, unknown>)[prop] = el.value;
      }
      if (onChangeExtra) onChangeExtra(el.value);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: el.tagName !== 'SELECT' });
    });
  };

  const bindCheckbox = (elId: string, prop: string) => {
    const el = document.getElementById(elId) as HTMLInputElement | null;
    if (!el) return;
    el.addEventListener('change', () => {
      callbacks.recordHistory();
      (node as unknown as Record<string, unknown>)[prop] = el.checked;
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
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
  bindField('insp_itemName', 'itemName');
  bindField('insp_expr', 'expr');
  bindField('insp_effectKind', 'effectKind');
  bindField('insp_payloadExpr', 'payloadExpr');
  bindField('insp_description', 'description');
  bindField('insp_channel', 'channel');
  bindField('insp_importedSymbol', 'importedSymbol');

  if (node.kind === 'module_ref') {
    const sel = document.getElementById('insp_targetModuleId') as HTMLSelectElement | null;
    sel?.addEventListener('change', () => {
      callbacks.recordHistory();
      const targetId = sel.value;
      const found = getAllModules(state.solution).find((x) => x.module.id === targetId);
      node.targetModuleId = targetId;
      node.targetProjectId = found?.project.id;
      node.targetModuleName = found?.module.name || 'UnlinkedModule';
      const ex = found ? extractModuleExports(found.module)[0] : null;
      if (ex) {
        node.importedSymbol = ex.name;
        if (['Nat', 'Int', 'String', 'Bool'].includes(ex.portType)) {
          node.leanType = ex.portType as LeanType;
        }
      }
      syncActiveSubProgramBack(state);
      syncActiveModuleToSolution(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    document.getElementById('inspOpenRefModBtn')?.addEventListener('click', () => {
      if (node.targetModuleId) callbacks.openModuleTab(node.targetModuleId);
    });
  }
  document.getElementById('inspJumpPortalBtn')?.addEventListener('click', () => callbacks.jumpToPortalPeer(node.id));
  bindField('insp_width', 'width');
  bindField('insp_height', 'height');
  bindField('insp_tag', 'tag');
  bindField('insp_layout', 'layout');
  bindField('insp_styleVariant', 'styleVariant');
  bindField('insp_staticText', 'staticText');
  bindField('insp_prefixText', 'prefixText');
  bindField('insp_suffixText', 'suffixText');
  bindField('insp_inputType', 'inputType');
  bindField('insp_label', 'label');
  bindField('insp_placeholder', 'placeholder');
  bindField('insp_rows', 'rows');
  bindField('insp_variant', 'variant');
  bindField('insp_max', 'max');
  bindField('insp_title', 'title');
  bindField('insp_itemTemplate', 'itemTemplate');
  bindField('insp_emptyText', 'emptyText');

  bindCheckbox('insp_invert', 'invert');
  bindCheckbox('insp_ordered', 'ordered');
  bindCheckbox('insp_striped', 'striped');
  bindCheckbox('insp_sortable', 'sortable');
  bindCheckbox('insp_showRemoveButton', 'showRemoveButton');

  // Comma-separated list fields
  if (node.kind === 'select') {
    const el = document.getElementById('insp_options') as HTMLInputElement | null;
    el?.addEventListener('input', () => {
      node.options = el.value.split(',').map((s) => s.trim()).filter(Boolean);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  }
  if (node.kind === 'tabs') {
    const el = document.getElementById('insp_tabs') as HTMLInputElement | null;
    el?.addEventListener('input', () => {
      node.tabs = el.value.split(',').map((s) => s.trim()).filter(Boolean);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
    });
  }

  // Collection schema & initialRows bindings
  if (node.kind === 'collection') {
    document.getElementById('inspAddSchemaField')?.addEventListener('click', () => {
      callbacks.recordHistory();
      const nextField: CollectionFieldDef = { name: `col${node.schema.length + 1}`, type: 'String' };
      node.schema.push(nextField);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-schema-name]').forEach((inp) => {
      const idx = Number(inp.dataset.schemaName);
      inp.addEventListener('input', () => {
        node.schema[idx].name = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLSelectElement>('[data-schema-type]').forEach((sel) => {
      const idx = Number(sel.dataset.schemaType);
      sel.addEventListener('change', () => {
        callbacks.recordHistory();
        node.schema[idx].type = sel.value as LeanType;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-schema-del]').forEach((btn) => {
      const idx = Number(btn.dataset.schemaDel);
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.schema.splice(idx, 1);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
    const rowsEl = document.getElementById('insp_initialRows') as HTMLTextAreaElement | null;
    rowsEl?.addEventListener('change', () => {
      try {
        const parsed = JSON.parse(rowsEl.value);
        if (Array.isArray(parsed)) {
          callbacks.recordHistory();
          node.initialRows = parsed;
          callbacks.syncRuntimeStateSchema(true);
          syncActiveSubProgramBack(state);
          callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
        }
      } catch {
        // Ignore invalid JSON while editing
      }
    });
  }

  // Table columns editor
  if (node.kind === 'table') {
    document.getElementById('inspAddTableCol')?.addEventListener('click', () => {
      callbacks.recordHistory();
      const col: TableColumnDef = { key: `col${node.columns.length + 1}`, header: `Col ${node.columns.length + 1}`, align: 'left' };
      node.columns.push(col);
      syncActiveSubProgramBack(state);
      callbacks.refreshAll({ rebuildPreview: true });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-col-key]').forEach((inp) => {
      const idx = Number(inp.dataset.colKey);
      inp.addEventListener('input', () => {
        node.columns[idx].key = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLInputElement>('[data-col-header]').forEach((inp) => {
      const idx = Number(inp.dataset.colHeader);
      inp.addEventListener('input', () => {
        node.columns[idx].header = inp.value;
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true, skipInspector: true });
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-col-del]').forEach((btn) => {
      const idx = Number(btn.dataset.colDel);
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.columns.splice(idx, 1);
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: true });
      });
    });
  }

  // Group color swatches
  if (node.kind === 'group') {
    panel.querySelectorAll<HTMLButtonElement>('[data-grp-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.recordHistory();
        node.color = btn.dataset.grpColor || '#3b82f6';
        syncActiveSubProgramBack(state);
        callbacks.refreshAll({ rebuildPreview: false });
      });
    });
  }

  document.getElementById('inspOpenLogicBtn')?.addEventListener('click', () => callbacks.openLogicEditor(node.id));
  document.getElementById('inspEnterSubBtn')?.addEventListener('click', () => callbacks.enterSubProgram(node.id));
  getRequiredEl('inspDeleteNodeBtn').addEventListener('click', () => callbacks.deleteNode(node.id));
  panel.querySelectorAll<HTMLButtonElement>('[data-unlink-edge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.unlinkEdge) callbacks.deleteEdge(btn.dataset.unlinkEdge);
    });
  });
}
