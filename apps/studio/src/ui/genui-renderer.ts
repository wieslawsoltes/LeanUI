import { escapeHtml } from '@leanui/core';
import type { StudioCallbacks } from '../state.js';

export type GenUiCardKind =
  | 'live_preview'
  | 'solution_map'
  | 'kpi_dashboard'
  | 'proof_matrix'
  | 'wcag_palette'
  | 'action_checklist'
  | 'diff_summary'
  | 'interactive_form'
  | 'guidelines_browser';

export interface GenUiCardPayload {
  id: string;
  kind: GenUiCardKind;
  title?: string;
  subtitle?: string;
  moduleId?: string | null;
  moduleName?: string;
  html?: string;
  solutionName?: string;
  entryModuleId?: string;
  errorCount?: number;
  reachableCount?: number;
  projects?: Array<{
    id: string;
    name: string;
    color?: string;
    references?: string[];
    modules: Array<{ id: string; name: string; kind: string; folder: string; nodeCount: number; errors: number }>;
  }>;
  workflows?: Array<{ id: string; fromModuleId: string; toModuleId: string; kind: string; label?: string }>;
  metrics?: Array<{ label: string; value: string; tone?: 'ok' | 'err' | 'warn' | 'neutral' }>;
  items?: Array<{ nodeId: string; name: string; kind: string; expr: string; status: 'ok' | 'fail' }>;
  swatches?: Array<{
    nodeId: string;
    name: string;
    bgHex: string;
    fgHex: string;
    accentHex?: string;
    ratioText: string;
    grade: string;
    passes: boolean;
  }>;
  actions?: Array<{ label: string; prompt?: string; studioAction?: string; icon?: string }>;
  diff?: { added?: number; modified?: number; removed?: number; summary?: string };
  fields?: Array<{
    name: string;
    label: string;
    type: 'text' | 'select' | 'boolean' | 'number';
    options?: string[];
    defaultValue?: string | boolean | number;
    placeholder?: string;
  }>;
  submitPromptTemplate?: string;
  sections?: Array<{
    id: string;
    title: string;
    summary: string;
    rules: string[];
    antiPatterns: string[];
    recommendedTools: string[];
  }>;
}

export interface GenUiHostActions {
  callbacks: StudioCallbacks;
  sendPrompt: (prompt: string) => void;
  openMcpTool: (toolName: string) => void;
}

const MODULE_KIND_ICONS: Record<string, string> = {
  screen: '▢',
  viewmodel: 'ƒ',
  component: '◈',
  control_template: '❖',
  design: '◐',
  proof: 'λ',
  data: '⛁',
  workflow: '⇄'
};

function runStudioAction(actionName: string, host: GenUiHostActions, moduleId?: string | null): void {
  if (actionName === 'prove_lean') {
    host.callbacks.runLeanProof();
  } else if (actionName === 'verify_solution') {
    host.callbacks.verifyEntireSolution();
  } else if (actionName === 'open_flow') {
    host.callbacks.setCenterStageMode('appflow');
  } else if (actionName === 'open_proto') {
    host.callbacks.setCenterStageMode('prototype');
  } else if (actionName === 'open_multi') {
    host.callbacks.setCenterStageMode('multi');
  } else if (actionName === 'open_module' && moduleId) {
    host.callbacks.openModuleTab(moduleId);
    host.callbacks.setCenterStageMode('graph');
  }
}

export function renderGenUiCardElement(card: GenUiCardPayload, host: GenUiHostActions): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = `genui-card genui-${card.kind}`;
  wrap.dataset.genuiKind = card.kind;

  // Compact inline action checklist (no heavy box chrome)
  if (card.kind === 'action_checklist') {
    const actions = card.actions ?? [];
    wrap.innerHTML = `
      <div class="genui-action-strip">
        ${card.title ? `<span class="genui-action-lbl">${escapeHtml(card.title)}</span>` : ''}
        <div class="genui-action-chips">
          ${actions
            .map(
              (a, i) =>
                `<button type="button" class="genui-action-chip" data-act-idx="${i}"><span>${escapeHtml(a.icon || '→')}</span><span>${escapeHtml(a.label)}</span></button>`
            )
            .join('')}
        </div>
      </div>
    `;
    wrap.querySelectorAll<HTMLButtonElement>('[data-act-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = actions[Number(btn.dataset.actIdx)];
        if (!act) return;
        if (act.studioAction) runStudioAction(act.studioAction, host, card.moduleId);
        else if (act.prompt) host.sendPrompt(act.prompt);
      });
    });
    return wrap;
  }

  // Standard GenUI Card chrome
  const kindLabel =
    card.kind === 'live_preview'
      ? 'Live UI'
      : card.kind === 'solution_map'
        ? 'Solution Map'
        : card.kind === 'kpi_dashboard'
          ? 'Telemetry'
          : card.kind === 'proof_matrix'
            ? 'Lean 4 Proofs'
            : card.kind === 'wcag_palette'
              ? 'WCAG Contrast'
              : card.kind === 'diff_summary'
                ? 'Diff'
                : card.kind === 'interactive_form'
                  ? 'Interactive Form'
                  : 'Guidelines';

  wrap.innerHTML = `
    <div class="genui-head">
      <div class="genui-head-left">
        <span class="genui-tag">${escapeHtml(kindLabel)}</span>
        <span class="genui-title" title="${escapeHtml(card.title || kindLabel)}">${escapeHtml(card.title || kindLabel)}</span>
      </div>
      <div class="genui-head-acts" data-slot="head-acts"></div>
    </div>
    ${card.subtitle ? `<div class="genui-sub">${escapeHtml(card.subtitle)}</div>` : ''}
    <div class="genui-body" data-slot="body"></div>
  `;

  const headActs = wrap.querySelector<HTMLElement>('[data-slot="head-acts"]')!;
  const body = wrap.querySelector<HTMLElement>('[data-slot="body"]')!;

  if (card.kind === 'live_preview') {
    headActs.innerHTML = `
      <button type="button" class="genui-mini-btn" data-act="toggle-size" title="Expand / collapse preview height">↕</button>
      ${card.moduleId ? `<button type="button" class="genui-mini-btn" data-act="open-mod" title="Open module in Graph editor">Open</button>` : ''}
      <button type="button" class="genui-mini-btn" data-act="open-proto" title="Open Interactive Prototype stage">Proto →</button>
    `;
    const frame = document.createElement('iframe');
    frame.className = 'genui-preview-frame';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('title', card.title || 'Live LeanUI Preview');
    frame.srcdoc = card.html || '<!DOCTYPE html><html><body style="font-family:sans-serif;padding:12px;color:#64748b">No preview HTML generated.</body></html>';
    body.appendChild(frame);

    headActs.querySelector('[data-act="toggle-size"]')?.addEventListener('click', () => {
      frame.classList.toggle('expanded');
    });
    headActs.querySelector('[data-act="open-mod"]')?.addEventListener('click', () => {
      if (card.moduleId) runStudioAction('open_module', host, card.moduleId);
    });
    headActs.querySelector('[data-act="open-proto"]')?.addEventListener('click', () => {
      runStudioAction('open_proto', host, card.moduleId);
    });
    return wrap;
  }

  if (card.kind === 'solution_map') {
    headActs.innerHTML = `
      <button type="button" class="genui-mini-btn" data-act="flow">⬡ Flow</button>
      <button type="button" class="genui-mini-btn" data-act="org">Organize</button>
    `;
    const projects = card.projects ?? [];
    const modNameById = new Map<string, string>();
    for (const p of projects) for (const m of p.modules) modNameById.set(m.id, m.name);

    body.innerHTML = `
      <div class="genui-sln-projects">
        ${projects
          .map(
            (p) => `
            <div class="genui-proj-row">
              <div class="genui-proj-hdr">
                <span class="genui-proj-dot" style="background:${escapeHtml(p.color || '#3b82f6')}"></span>
                <span class="genui-proj-name">${escapeHtml(p.name)}</span>
                <span class="genui-proj-meta">${p.modules.length} mod</span>
              </div>
              <div class="genui-mod-chips">
                ${p.modules
                  .map((m) => {
                    const ico = MODULE_KIND_ICONS[m.kind] || '▢';
                    const isEntry = m.id === card.entryModuleId;
                    return `
                      <button type="button" class="genui-mod-chip ${m.errors > 0 ? 'has-err' : ''} ${isEntry ? 'is-entry' : ''}" data-open-mod="${escapeHtml(m.id)}" title="${escapeHtml(`${m.folder}/${m.name} (${m.kind}, ${m.nodeCount} nodes, ${m.errors} err)`)}">
                        <span>${ico}</span>
                        <span class="genui-mod-chip-name">${escapeHtml(m.name)}</span>
                        <span class="genui-mod-chip-cnt">${m.nodeCount}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `
          )
          .join('')}
      </div>
      ${
        (card.workflows ?? []).length > 0
          ? `<div class="genui-wf-strip">
              ${(card.workflows ?? [])
                .slice(0, 6)
                .map(
                  (w) =>
                    `<span class="genui-wf-pill" title="${escapeHtml(w.label || w.kind)}">${escapeHtml(modNameById.get(w.fromModuleId) || w.fromModuleId)} → ${escapeHtml(modNameById.get(w.toModuleId) || w.toModuleId)}</span>`
                )
                .join('')}
            </div>`
          : ''
      }
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-open-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.openMod) runStudioAction('open_module', host, btn.dataset.openMod);
      });
    });
    headActs.querySelector('[data-act="flow"]')?.addEventListener('click', () => runStudioAction('open_flow', host));
    headActs.querySelector('[data-act="org"]')?.addEventListener('click', () =>
      host.sendPrompt('Organize my solution folders and auto-layout modules')
    );
    return wrap;
  }

  if (card.kind === 'kpi_dashboard') {
    const metrics = card.metrics ?? [];
    body.innerHTML = `
      <div class="genui-kpi-grid">
        ${metrics
          .map(
            (m) => `
            <div class="genui-kpi-tile tone-${escapeHtml(m.tone || 'neutral')}">
              <span class="genui-kpi-lbl">${escapeHtml(m.label)}</span>
              <span class="genui-kpi-val">${escapeHtml(m.value)}</span>
            </div>
          `
          )
          .join('')}
      </div>
    `;
    return wrap;
  }

  if (card.kind === 'proof_matrix') {
    headActs.innerHTML = `<button type="button" class="genui-mini-btn primary" data-act="prove">λ Prove</button>`;
    const items = card.items ?? [];
    body.innerHTML = items.length
      ? `<div class="genui-proof-list">
          ${items
            .map(
              (it) => `
              <button type="button" class="genui-proof-row" data-jump-node="${escapeHtml(it.nodeId)}" data-jump-name="${escapeHtml(it.name)}">
                <span class="genui-proof-badge ${it.status === 'ok' ? 'ok' : 'fail'}">${it.status === 'ok' ? '✓' : '✕'}</span>
                <span class="genui-proof-main">
                  <span class="genui-proof-name">${escapeHtml(it.name)}</span>
                  <span class="genui-proof-expr">${escapeHtml(it.expr || it.kind)}</span>
                </span>
                <span class="genui-proof-kind">${escapeHtml(it.kind)}</span>
              </button>
            `
            )
            .join('')}
        </div>`
      : `<div class="genui-empty">No custom proof nodes in this module yet. Click <strong>λ Prove</strong> to check built-in Lean 4 invariants.</div>`;

    headActs.querySelector('[data-act="prove"]')?.addEventListener('click', () => runStudioAction('prove_lean', host));
    body.querySelectorAll<HTMLButtonElement>('[data-jump-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.dataset.jumpNode;
        const nm = btn.dataset.jumpName;
        if (card.moduleId) host.callbacks.openModuleTab(card.moduleId);
        if (nid) host.callbacks.focusNodeEverywhere(nid, { pan: true, focusInspector: true });
        if (nm) host.callbacks.jumpToProof(nm);
      });
    });
    return wrap;
  }

  if (card.kind === 'wcag_palette') {
    headActs.innerHTML = `<button type="button" class="genui-mini-btn" data-act="fix">Auto-Fix</button>`;
    const swatches = card.swatches ?? [];
    body.innerHTML = swatches.length
      ? `<div class="genui-swatch-list">
          ${swatches
            .map(
              (s) => `
              <button type="button" class="genui-swatch-row" data-focus-style="${escapeHtml(s.nodeId)}">
                <span class="genui-swatch-chip" style="background:${escapeHtml(s.bgHex)};color:${escapeHtml(s.fgHex)};border-color:${escapeHtml(s.accentHex || s.fgHex)}">Aa</span>
                <span class="genui-swatch-info">
                  <span class="genui-swatch-name">${escapeHtml(s.name)}</span>
                  <span class="genui-swatch-hex">${escapeHtml(s.fgHex)} / ${escapeHtml(s.bgHex)}</span>
                </span>
                <span class="genui-swatch-grade ${s.passes ? 'ok' : 'fail'}">${escapeHtml(s.ratioText)} ${escapeHtml(s.grade)}</span>
              </button>
            `
            )
            .join('')}
        </div>`
      : `<div class="genui-empty">No StyleToken nodes in this module yet.</div>`;

    headActs.querySelector('[data-act="fix"]')?.addEventListener('click', () =>
      host.sendPrompt('Run auto_fix_diagnostics to repair WCAG contrast and accessibility issues')
    );
    body.querySelectorAll<HTMLButtonElement>('[data-focus-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.focusStyle) host.callbacks.focusNodeEverywhere(btn.dataset.focusStyle, { pan: true, focusInspector: true });
      });
    });
    return wrap;
  }

  if (card.kind === 'diff_summary') {
    const d = card.diff ?? {};
    body.innerHTML = `
      <div class="genui-diff-row">
        <span class="genui-diff-pill add">+${d.added ?? 0} added</span>
        <span class="genui-diff-pill mod">~${d.modified ?? 0} modified</span>
        <span class="genui-diff-pill del">-${d.removed ?? 0} removed</span>
      </div>
      ${d.summary ? `<div class="genui-empty" style="padding-top:6px">${escapeHtml(d.summary)}</div>` : ''}
    `;
    return wrap;
  }

  if (card.kind === 'interactive_form') {
    const fields = card.fields ?? [];
    const form = document.createElement('form');
    form.className = 'genui-form';
    form.innerHTML = `
      <div class="genui-form-grid">
        ${fields
          .map((f) => {
            if (f.type === 'select') {
              return `
                <label class="aiw-field full">
                  <span>${escapeHtml(f.label)}</span>
                  <select class="select-ctrl" name="${escapeHtml(f.name)}">
                    ${(f.options ?? [])
                      .map(
                        (opt) =>
                          `<option value="${escapeHtml(opt)}" ${String(f.defaultValue ?? '') === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                      )
                      .join('')}
                  </select>
                </label>
              `;
            }
            if (f.type === 'boolean') {
              return `
                <label class="aiw-toggle full">
                  <input type="checkbox" name="${escapeHtml(f.name)}" ${f.defaultValue ? 'checked' : ''} />
                  <span>${escapeHtml(f.label)}</span>
                </label>
              `;
            }
            return `
              <label class="aiw-field full">
                <span>${escapeHtml(f.label)}</span>
                <input
                  type="${f.type === 'number' ? 'number' : 'text'}"
                  class="input-ctrl"
                  name="${escapeHtml(f.name)}"
                  placeholder="${escapeHtml(f.placeholder || '')}"
                  value="${escapeHtml(String(f.defaultValue ?? ''))}"
                />
              </label>
            `;
          })
          .join('')}
      </div>
      <div class="genui-form-foot">
        <button type="submit" class="aiw-send-btn">▶ Apply &amp; Run</button>
      </div>
    `;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const values: Record<string, string | boolean | number> = {};
      for (const f of fields) {
        const el = form.elements.namedItem(f.name) as HTMLInputElement | HTMLSelectElement | null;
        if (!el) continue;
        if (f.type === 'boolean') values[f.name] = (el as HTMLInputElement).checked;
        else if (f.type === 'number') values[f.name] = Number(el.value);
        else values[f.name] = el.value.trim();
      }
      let out = card.submitPromptTemplate || 'Apply these configuration choices: {{json}}';
      out = out.replace(/\{\{json\}\}/g, JSON.stringify(values));
      for (const [k, v] of Object.entries(values)) {
        out = out.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
      }
      form.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button, input, select').forEach((el) => {
        el.disabled = true;
      });
      host.sendPrompt(out);
    });
    body.appendChild(form);
    return wrap;
  }

  // Guidelines interactive browser card
  if (card.kind === 'guidelines_browser') {
    const sections = card.sections ?? [];
    let activeTopic = sections[0]?.id || 'solution';

    const renderTopic = () => {
      const cur = sections.find((s) => s.id === activeTopic) ?? sections[0];
      body.innerHTML = `
        <div class="genui-guide-tabs">
          ${sections
            .map(
              (s) =>
                `<button type="button" class="aiw-cat-chip ${s.id === activeTopic ? 'active' : ''}" data-g-topic="${escapeHtml(s.id)}">${escapeHtml(s.id.replace('_', ' '))}</button>`
            )
            .join('')}
        </div>
        ${
          cur
            ? `
            <div class="genui-guide-content">
              <div class="genui-guide-title">${escapeHtml(cur.title)}</div>
              <div class="genui-guide-sum">${escapeHtml(cur.summary)}</div>
              <div class="genui-guide-subhdr">Best Practices</div>
              <ul class="genui-guide-ul">${cur.rules.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
              <div class="genui-guide-subhdr warn">Avoid</div>
              <ul class="genui-guide-ul">${cur.antiPatterns.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
              <div class="genui-guide-tools">
                ${cur.recommendedTools
                  .map((t) => `<button type="button" class="genui-mini-btn" data-open-tool="${escapeHtml(t)}">${escapeHtml(t)}</button>`)
                  .join('')}
              </div>
            </div>
          `
            : ''
        }
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-g-topic]').forEach((b) => {
        b.addEventListener('click', () => {
          activeTopic = b.dataset.gTopic || activeTopic;
          renderTopic();
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-open-tool]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.openTool) host.openMcpTool(b.dataset.openTool);
        });
      });
    };
    renderTopic();
    return wrap;
  }

  return wrap;
}
