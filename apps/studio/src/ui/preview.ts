import {
  ExprEngine,
  applyActionToState,
  coerceInitValue,
  escapeHtml,
  evaluateFullEnv,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  toPascalCase,
  type ViewNode
} from '@leanui/core';
import type { StudioState } from '../state.js';
import { getRequiredEl } from './dom.js';

export function renderPreviewStructure(state: StudioState): void {
  const mount = getRequiredEl('previewMount');
  mount.innerHTML = '';

  const roots = getRootViews(state);
  if (!roots.length) {
    mount.innerHTML = `<div style="text-align:center;color:#64748b;padding:30px 10px;font-size:13px;">Add View Layer nodes (Container, Text, Input, Button) on the canvas to build your live UI.</div>`;
    updatePreviewBindings(state);
    return;
  }

  function buildDom(node: ViewNode): HTMLElement {
    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = `gen-container layout-${node.layout || 'col'} variant-${node.styleVariant || 'card'}`;
      if (tag === 'form') el.addEventListener('submit', (e) => e.preventDefault());
      getViewChildren(state, node.id).forEach((ch) => el.appendChild(buildDom(ch)));
      return el;
    }

    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span'].includes(node.tag) ? node.tag : 'div';
      const el = document.createElement(tag);
      el.className = node.tag === 'badge' ? 'gen-badge' : `gen-${node.tag || 'p'}`;
      el.dataset.previewNodeId = node.id;
      return el;
    }

    if (node.kind === 'input') {
      const edge = getIncomingEdge(state.edges, node.id, 'value');
      const src = edge ? getNodeById(state.nodes, edge.fromNode) : null;
      const bindState = src && src.kind === 'state' ? src : null;

      if (node.inputType === 'checkbox') {
        const label = document.createElement('label');
        label.className = 'gen-field-check';
        const inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.className = 'gen-checkbox';
        inp.dataset.previewNodeId = node.id;
        inp.addEventListener('change', () => {
          if (bindState) {
            state.runtimeState[bindState.name] = inp.checked;
            state.runtimeStep++;
            state.lastAction = `dispatch Action.set${toPascalCase(bindState.name)}(${inp.checked})`;
            updatePreviewBindings(state);
          }
        });
        const span = document.createElement('span');
        span.textContent = node.label || node.name;
        label.appendChild(inp);
        label.appendChild(span);
        return label;
      }

      const wrap = document.createElement('div');
      wrap.className = 'gen-field';
      const lbl = document.createElement('label');
      lbl.className = 'gen-label';
      lbl.textContent = node.label || node.name;
      const inp = document.createElement('input');
      inp.type = node.inputType || 'text';
      inp.className = 'gen-input';
      inp.placeholder = node.placeholder || '';
      inp.dataset.previewNodeId = node.id;
      inp.addEventListener('input', () => {
        if (bindState) {
          state.runtimeState[bindState.name] = coerceInitValue(inp.value, bindState.leanType);
          state.runtimeStep++;
          state.lastAction = `dispatch Action.set${toPascalCase(bindState.name)}(${JSON.stringify(state.runtimeState[bindState.name])})`;
          updatePreviewBindings(state);
        }
      });
      wrap.appendChild(lbl);
      wrap.appendChild(inp);
      return wrap;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gen-btn variant-${node.variant || 'primary'}`;
    btn.textContent = node.label || node.name;
    btn.dataset.previewNodeId = node.id;
    btn.addEventListener('click', () => {
      const clkEdge = getOutgoingEdge(state.edges, node.id, 'onClick');
      const act = clkEdge ? getNodeById(state.nodes, clkEdge.toNode) : null;
      if (act && act.kind === 'action') {
        state.runtimeState = applyActionToState(state, act, state.runtimeState);
        state.runtimeStep++;
        state.lastAction = `dispatch Action.${toPascalCase(act.name)}`;
        updatePreviewBindings(state);
      }
    });
    return btn;
  }

  roots.forEach((r) => mount.appendChild(buildDom(r)));
  updatePreviewBindings(state);
}

export function updatePreviewBindings(state: StudioState): void {
  const env = evaluateFullEnv(state, state.runtimeState);
  const mount = getRequiredEl('previewMount');

  getNodesByKind(state.nodes, 'text').forEach((node) => {
    const el = mount.querySelector<HTMLElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(state.edges, node.id, 'text');
    const src = edge ? getNodeById(state.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed')) {
      el.textContent = `${node.prefixText || ''}${String(env[src.name] ?? '')}${node.suffixText || ''}`;
    } else {
      el.textContent = node.staticText || '';
    }
  });

  getNodesByKind(state.nodes, 'input').forEach((node) => {
    const el = mount.querySelector<HTMLInputElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const edge = getIncomingEdge(state.edges, node.id, 'value');
    const src = edge ? getNodeById(state.nodes, edge.fromNode) : null;
    if (src && (src.kind === 'state' || src.kind === 'computed')) {
      if (node.inputType === 'checkbox') {
        el.checked = Boolean(env[src.name]);
      } else if (document.activeElement !== el) {
        el.value = String(env[src.name] ?? '');
      }
    }
  });

  getNodesByKind(state.nodes, 'button').forEach((node) => {
    const el = mount.querySelector<HTMLButtonElement>(`[data-preview-node-id="${node.id}"]`);
    if (!el) return;
    const disEdge = getIncomingEdge(state.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(state.nodes, disEdge.fromNode) : null;
    el.disabled = Boolean(disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed') && env[disSrc.name]);
  });

  const stateGrid = getRequiredEl('runtimeStateGrid');
  const invGrid = getRequiredEl('runtimeInvGrid');
  const states = getNodesByKind(state.nodes, 'state');
  const computeds = getNodesByKind(state.nodes, 'computed');
  const invariants = getNodesByKind(state.nodes, 'invariant');

  const chips: string[] = [];
  states.forEach((s) => {
    const v = state.runtimeState[s.name];
    const formatted = s.leanType === 'String' ? JSON.stringify(String(v ?? '')) : String(v);
    chips.push(
      `<div class="state-chip"><span class="k">${escapeHtml(s.name)}</span><span style="color:var(--text-muted)">:=</span><span class="v">${escapeHtml(formatted)}</span></div>`
    );
  });
  computeds.forEach((c) => {
    const v = env[c.name];
    const formatted = c.leanType === 'String' ? JSON.stringify(String(v ?? '')) : String(v);
    chips.push(
      `<div class="state-chip computed"><span class="k">${escapeHtml(c.name)}</span><span style="color:var(--text-muted)">⇒</span><span class="v">${escapeHtml(formatted)}</span></div>`
    );
  });
  stateGrid.innerHTML = chips.join('') || `<span style="color:var(--text-muted);font-size:11px">No ViewModel fields yet</span>`;

  let allHold = true;
  const invChips = invariants.map((inv) => {
    let holds = false;
    try {
      const ast = ExprEngine.parse(inv.expr);
      holds = Boolean(ExprEngine.evaluate(ast, env));
    } catch {
      holds = false;
    }
    if (!holds) allHold = false;
    return `<div class="inv-chip ${holds ? 'holds' : 'violated'}"><span>${holds ? '✓' : '✗'}</span><span>${escapeHtml(inv.name)}: ${holds ? 'Holds' : 'Violated'}</span></div>`;
  });
  invGrid.innerHTML = invChips.join('');

  const pulseDot = getRequiredEl('runtimePulseDot');
  pulseDot.style.background = allHold ? '#10b981' : '#f43f5e';
  pulseDot.style.boxShadow = allHold ? '0 0 8px #10b981' : '0 0 8px #f43f5e';
  getRequiredEl('runtimeStepCounter').textContent = `step #${state.runtimeStep}`;
  getRequiredEl('lastActionText').textContent = state.lastAction;
}
