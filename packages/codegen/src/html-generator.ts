import {
  ExprEngine,
  computeInitialStateMap,
  escapeHtml,
  escapeInlineScriptString,
  getComputedEvaluationOrder,
  getIncomingEdge,
  getInputLeanType,
  getNodeById,
  getNodesByKind,
  getOutgoingEdge,
  getRootViews,
  getViewChildren,
  sanitizeIdent,
  type SpecGraph,
  type ViewNode
} from '@leanui/core';

function safeInlineJson(value: unknown, space?: number): string {
  return JSON.stringify(value, null, space).replace(/</g, '\\u003c');
}

type SerializedViewNode =
  | {
      id: string;
      kind: 'container';
      tag: string;
      layout: string;
      styleVariant: string;
      children: SerializedViewNode[];
    }
  | {
      id: string;
      kind: 'text';
      tag: string;
      staticText: string;
      prefixText: string;
      suffixText: string;
      bindKey: string | null;
    }
  | {
      id: string;
      kind: 'input';
      inputType: string;
      label: string;
      placeholder: string;
      bindState: string | null;
      bindType: string;
    }
  | {
      id: string;
      kind: 'button';
      label: string;
      variant: string;
      disabledKey: string | null;
      actionName: string | null;
    };

export function generateStandaloneHtml(graph: SpecGraph): string {
  const states = getNodesByKind(graph.nodes, 'state');
  const { ordered: computeds } = getComputedEvaluationOrder(graph);
  const actions = getNodesByKind(graph.nodes, 'action');
  const invariants = getNodesByKind(graph.nodes, 'invariant');
  const appName = graph.title || 'GeneratedApp';
  const knownNames = [...states.map((s) => s.name), ...computeds.map((c) => c.name)];

  function serializeViewTree(node: ViewNode): SerializedViewNode {
    if (node.kind === 'container') {
      return {
        id: node.id,
        kind: 'container',
        tag: node.tag || 'div',
        layout: node.layout || 'col',
        styleVariant: node.styleVariant || 'card',
        children: getViewChildren(graph, node.id).map(serializeViewTree)
      };
    }
    if (node.kind === 'text') {
      const edge = getIncomingEdge(graph.edges, node.id, 'text');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      return {
        id: node.id,
        kind: 'text',
        tag: node.tag || 'p',
        staticText: node.staticText || '',
        prefixText: node.prefixText || '',
        suffixText: node.suffixText || '',
        bindKey: src && (src.kind === 'state' || src.kind === 'computed') ? sanitizeIdent(src.name) : null
      };
    }
    if (node.kind === 'input') {
      const edge = getIncomingEdge(graph.edges, node.id, 'value');
      const src = edge ? getNodeById(graph.nodes, edge.fromNode) : null;
      return {
        id: node.id,
        kind: 'input',
        inputType: node.inputType || 'text',
        label: node.label || node.name,
        placeholder: node.placeholder || '',
        bindState: src && src.kind === 'state' ? sanitizeIdent(src.name) : null,
        bindType: src && (src.kind === 'state' || src.kind === 'computed') ? src.leanType : getInputLeanType(node.inputType)
      };
    }
    const disEdge = getIncomingEdge(graph.edges, node.id, 'disabled');
    const disSrc = disEdge ? getNodeById(graph.nodes, disEdge.fromNode) : null;
    const clkEdge = getOutgoingEdge(graph.edges, node.id, 'onClick');
    const clkAct = clkEdge ? getNodeById(graph.nodes, clkEdge.toNode) : null;
    return {
      id: node.id,
      kind: 'button',
      label: node.label || node.name,
      variant: node.variant || 'primary',
      disabledKey: disSrc && (disSrc.kind === 'state' || disSrc.kind === 'computed') ? sanitizeIdent(disSrc.name) : null,
      actionName: clkAct && clkAct.kind === 'action' ? clkAct.name : null
    };
  }

  const roots = getRootViews(graph).map(serializeViewTree);
  const rawInitState = computeInitialStateMap(graph);
  const initStateObj: Record<string, unknown> = {};
  states.forEach((s) => {
    initStateObj[sanitizeIdent(s.name)] = rawInitState[s.name];
  });

  const computedCode = computeds
    .map((c) => {
      const jsExpr = ExprEngine.transformExprToJs(c.expr, knownNames);
      return `      env.${sanitizeIdent(c.name)} = (${jsExpr});`;
    })
    .join('\n');

  const actionCases = actions
    .map((a) => {
      let body = '        break;';
      try {
        const assigns = ExprEngine.parseActionAssignments(a.expr);
        const lines = assigns.map(({ field, rhs }) => {
          const st = states.find((s) => s.name === field);
          const jsRhs = ExprEngine.transformExprToJs(rhs, knownNames);
          if (st && st.leanType === 'Nat') {
            return `        state.${sanitizeIdent(field)} = Math.max(0, Math.floor(Number(${jsRhs}) || 0));`;
          }
          if (st && st.leanType === 'Int') {
            return `        state.${sanitizeIdent(field)} = Math.trunc(Number(${jsRhs}) || 0);`;
          }
          if (st && st.leanType === 'Bool') {
            return `        state.${sanitizeIdent(field)} = Boolean(${jsRhs});`;
          }
          return `        state.${sanitizeIdent(field)} = String(${jsRhs});`;
        });
        body = `${lines.join('\n')}\n        break;`;
      } catch {
        // Malformed action falls back to no-op
      }
      return `      case ${escapeInlineScriptString(a.name)}:\n${body}`;
    })
    .join('\n');

  const invariantChecks = invariants
    .map((inv) => {
      const jsExpr = ExprEngine.transformExprToJs(inv.expr, knownNames);
      return `      { name: ${escapeInlineScriptString(inv.name)}, holds: Boolean(${jsExpr}) }`;
    })
    .join(',\n');

  function renderStaticHtmlTree(node: SerializedViewNode, indent: number): string {
    const pad = ' '.repeat(indent);
    if (node.kind === 'container') {
      const tag = ['div', 'section', 'form', 'main', 'header'].includes(node.tag) ? node.tag : 'div';
      const cls = `card-box layout-${node.layout} variant-${node.styleVariant}`;
      const inner = node.children.map((ch) => renderStaticHtmlTree(ch, indent + 2)).join('\n');
      return `${pad}<${tag} class="${cls}"${tag === 'form' ? ' onsubmit="event.preventDefault()"' : ''}>\n${inner}\n${pad}</${tag}>`;
    }
    if (node.kind === 'text') {
      const tag = ['h1', 'h2', 'h3', 'p', 'span'].includes(node.tag) ? node.tag : 'div';
      const cls = node.tag === 'badge' ? 'badge' : `txt-${node.tag}`;
      const bindAttr = node.bindKey
        ? ` data-bind-text="${escapeHtml(node.bindKey)}" data-prefix="${escapeHtml(node.prefixText)}" data-suffix="${escapeHtml(node.suffixText)}"`
        : '';
      return `${pad}<${tag} class="${cls}"${bindAttr}>${escapeHtml(node.bindKey ? '' : node.staticText)}</${tag}>`;
    }
    if (node.kind === 'input') {
      const bindAttr = node.bindState
        ? ` data-bind-input="${escapeHtml(node.bindState)}" data-lean-type="${escapeHtml(node.bindType)}"`
        : '';
      if (node.inputType === 'checkbox') {
        return `${pad}<label class="check-row"><input type="checkbox"${bindAttr} /> <span>${escapeHtml(node.label)}</span></label>`;
      }
      return `${pad}<label class="field-row"><span>${escapeHtml(node.label)}</span><input type="${escapeHtml(node.inputType)}" placeholder="${escapeHtml(node.placeholder)}"${bindAttr} /></label>`;
    }
    const disAttr = node.disabledKey ? ` data-bind-disabled="${escapeHtml(node.disabledKey)}"` : '';
    const actAttr = node.actionName ? ` data-action="${escapeHtml(node.actionName)}"` : '';
    return `${pad}<button type="button" class="btn btn-${escapeHtml(node.variant)}"${disAttr}${actAttr}>${escapeHtml(node.label)}</button>`;
  }

  const markup = roots.map((r) => renderStaticHtmlTree(r, 4)).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(appName)} — Generated by LeanUI Studio</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0f172a;
      color: #0f172a;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .app-root { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 16px; }
    .card-box { display: flex; gap: 12px; width: 100%; }
    .layout-col { flex-direction: column; }
    .layout-row { flex-direction: row; flex-wrap: wrap; align-items: center; }
    .variant-card {
      background: #ffffff;
      border-radius: 14px;
      padding: 22px;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
    }
    .txt-h1 { font-size: 22px; font-weight: 700; }
    .txt-h2 { font-size: 18px; font-weight: 700; }
    .txt-h3 { font-size: 15px; font-weight: 600; color: #334155; }
    .txt-p  { font-size: 14px; color: #334155; }
    .badge {
      display: inline-flex; width: fit-content; padding: 5px 12px; border-radius: 999px;
      background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;
      font-family: ui-monospace, monospace; font-size: 13px; font-weight: 600;
    }
    .field-row { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; font-weight: 600; color: #475569; }
    .field-row input {
      padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 14px; outline: none;
    }
    .field-row input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14); }
    .check-row { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: #334155; cursor: pointer; }
    .btn {
      padding: 10px 14px; border-radius: 8px; font-size: 13.5px; font-weight: 600;
      cursor: pointer; border: 1px solid transparent; transition: all 0.15s ease;
    }
    .btn-primary { background: #2563eb; color: #fff; }
    .btn-primary:hover:not(:disabled) { background: #1d4ed8; }
    .btn-secondary { background: #f1f5f9; color: #1e293b; border-color: #cbd5e1; }
    .btn-secondary:hover:not(:disabled) { background: #e2e8f0; }
    .btn-danger { background: #e11d48; color: #fff; }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .inv-bar {
      background: #1e293b; color: #a7f3d0; border: 1px solid #334155; border-radius: 10px;
      padding: 10px 14px; font-family: ui-monospace, monospace; font-size: 11.5px;
    }
    .inv-bar.violated {
      background: rgba(244, 63, 94, 0.16); color: #fecdd3; border-color: rgba(244, 63, 94, 0.55);
    }
  </style>
</head>
<body>
  <div class="app-root">
${markup}
    <div class="inv-bar" id="invariantStatus">Checking Lean 4 invariants...</div>
  </div>

  <script>
    // Generated Reactive ViewModel Store from Lean 4 Specification (${escapeHtml(appName)})
    const state = ${safeInlineJson(initStateObj, 2)};

    function __leanDiv(a, b) { const d = Number(b); return d === 0 ? 0 : Math.trunc(Number(a) / d); }
    function __leanMod(a, b) { const d = Number(b); return d === 0 ? 0 : Number(a) % d; }
    function __leanClamp(v, lo, hi) { return Math.min(Number(hi), Math.max(Number(lo), Number(v))); }

    function deriveEnv() {
      const env = { ...state };
${computedCode || '      // No computed properties'}
      return env;
    }

    function checkInvariants(env) {
      return [
${invariantChecks}
      ];
    }

    function dispatch(actionName) {
      const env = deriveEnv();
      switch (actionName) {
${actionCases || '      default: break;'}
      }
      render();
    }

    function render() {
      const env = deriveEnv();

      document.querySelectorAll('[data-bind-text]').forEach(el => {
        const key = el.getAttribute('data-bind-text');
        const pre = el.getAttribute('data-prefix') || '';
        const suf = el.getAttribute('data-suffix') || '';
        el.textContent = pre + String(env[key] ?? '') + suf;
      });

      document.querySelectorAll('[data-bind-disabled]').forEach(el => {
        const key = el.getAttribute('data-bind-disabled');
        el.disabled = Boolean(env[key]);
      });

      document.querySelectorAll('[data-bind-input]').forEach(el => {
        const key = el.getAttribute('data-bind-input');
        if (el.type === 'checkbox') {
          el.checked = Boolean(state[key]);
        } else if (document.activeElement !== el) {
          el.value = String(state[key] ?? '');
        }
      });

      const invs = checkInvariants(env);
      const statusEl = document.getElementById('invariantStatus');
      if (statusEl) {
        const allHold = invs.every(i => i.holds);
        statusEl.className = allHold ? 'inv-bar' : 'inv-bar violated';
        statusEl.textContent = invs.length
          ? invs.map(i => (i.holds ? '✓ ' : '✗ ') + i.name).join('  |  ')
          : '✓ Specification active';
      }
    }

    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => dispatch(btn.getAttribute('data-action')));
    });

    document.querySelectorAll('[data-bind-input]').forEach(inp => {
      const key = inp.getAttribute('data-bind-input');
      const leanType = inp.getAttribute('data-lean-type');
      const handler = () => {
        if (inp.type === 'checkbox') state[key] = inp.checked;
        else if (leanType === 'Nat') state[key] = Math.max(0, Math.floor(Number(inp.value) || 0));
        else if (leanType === 'Int') state[key] = Math.trunc(Number(inp.value) || 0);
        else state[key] = inp.value;
        render();
      };
      inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', handler);
    });

    render();
  </script>
</body>
</html>
`;
}
