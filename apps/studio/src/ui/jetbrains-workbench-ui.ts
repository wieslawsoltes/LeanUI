/**
 * JetBrains Pro IDE Workbench UI (IntelliJ IDEA / Rider / WebStorm / RustRover — The LeanUI Way):
 * - Structural Search & Replace (SSR) across Solution graphs
 * - Refactor This (Ctrl+Alt+T) & Safe Delete Usage Audit (Alt+Delete), Inline Computed, Introduce Variable
 * - Parameterized Live Templates ($VAR$ / $MAX$ expansion with live .lui preview)
 * - Automatic Local History Time Machine (labeled checkpoints, deltas, 1-click Restore)
 * - Built-in JetBrains .http Client (assertions + 1-click Typed DataSourceNode generator) & Code Cleanup
 */
import {
  BUILTIN_LIVE_TEMPLATES,
  BUILTIN_SSR_TEMPLATES,
  DEFAULT_HTTP_SCRATCH_SCRIPT,
  applyStructuralReplace,
  auditSafeDeleteNode,
  cloneGraph,
  escapeHtml,
  executeJetBrainsHttpRequest,
  executeSafeDeleteNode,
  expandLiveTemplate,
  generateDataSourceFromHttpResult,
  inlineComputedNode,
  introduceStateVariable,
  parseJetBrainsHttpFile,
  previewLiveTemplateLui,
  runJetBrainsCodeCleanup,
  runStructuralSearch,
  type HttpExecutionResult,
  type LocalHistoryRevision,
  type SpecGraph,
  type StructuralSearchTemplateId
} from '@leanui/core';
import { getPrimarySelectedNodeId, syncActiveModuleToSolution, syncActiveSubProgramBack, toRuntimeGraph, type StudioState } from '../state.js';
import { showToast } from './dom.js';
import { openAstRefactoringModal, openUndoRedoPreviewPopover } from './refactoring-workbench-ui.js';

export type JetBrainsNavSubView = 'ssr' | 'refactor' | 'templates' | 'history';

export interface JetBrainsUiContext {
  state: StudioState;
  getSubView: () => JetBrainsNavSubView;
  setSubView: (v: JetBrainsNavSubView) => void;
  getLocalHistory: () => LocalHistoryRevision[];
  recordHistoryCheckpoint: (label: string, trigger: LocalHistoryRevision['trigger'], graph?: SpecGraph) => void;
  getHttpScript: () => string;
  setHttpScript: (s: string) => void;
  applyGraph: (g: SpecGraph, pushUndo?: boolean) => void;
  jumpToModuleAndNode: (moduleId: string, nodeId?: string) => void;
  rerenderNav: () => void;
  rerenderProf: () => void;
  openSafeRename: () => void;
}

let ssrTemplateId: StructuralSearchTemplateId | 'custom' = 'ssr_unlabeled_buttons';
let ssrCustomKind = 'any';
let ssrCustomName = '';
let selectedLiveTplId = BUILTIN_LIVE_TEMPLATES[0].id;
const liveTplParams: Record<string, Record<string, string>> = {};
let introVarName = 'threshold';
let introVarInit = '10';
let historyLabelDraft = '';
let lastHttpResult: HttpExecutionResult | null = null;
let lastCleanupSummary: { beforeScore: number; afterScore: number; fixedCount: number; actionsApplied: string[] } | null = null;

export function renderJetBrainsNavTab(body: HTMLElement, ctx: JetBrainsUiContext): void {
  const sub = ctx.getSubView();
  const graph = toRuntimeGraph(ctx.state);
  syncActiveSubProgramBack(ctx.state);
  syncActiveModuleToSolution(ctx.state);

  const subBar = `
    <div class="idew-row" style="gap:4px">
      <button type="button" class="idew-btn${sub === 'ssr' ? ' is-focus' : ''}" data-jb-sub="ssr">🔎 SSR</button>
      <button type="button" class="idew-btn${sub === 'refactor' ? ' is-focus' : ''}" data-jb-sub="refactor">🛠 Refactor</button>
      <button type="button" class="idew-btn${sub === 'templates' ? ' is-focus' : ''}" data-jb-sub="templates">⚡ Templates</button>
      <button type="button" class="idew-btn${sub === 'history' ? ' is-focus' : ''}" data-jb-sub="history">⏱ History (${ctx.getLocalHistory().length})</button>
    </div>
  `;

  if (sub === 'ssr') {
    const activeTpl = BUILTIN_SSR_TEMPLATES.find((t) => t.id === ssrTemplateId);
    const matches = runStructuralSearch(
      ctx.state.solution,
      graph,
      ssrTemplateId === 'custom'
        ? { kind: ssrCustomKind, namePattern: ssrCustomName }
        : { templateId: ssrTemplateId }
    );

    body.innerHTML = `
      ${subBar}
      <div class="idew-section-hdr"><span>JetBrains Structural Search &amp; Replace (SSR)</span><span>AST / Graph</span></div>
      <select id="jbSsrTplSel" class="idew-select" aria-label="SSR Template">
        ${BUILTIN_SSR_TEMPLATES.map(
          (t) => `<option value="${escapeHtml(t.id)}"${ssrTemplateId === t.id ? ' selected' : ''}>${escapeHtml(t.title)}</option>`
        ).join('')}
        <option value="custom"${ssrTemplateId === 'custom' ? ' selected' : ''}>Custom Structural Pattern…</option>
      </select>
      ${
        ssrTemplateId === 'custom'
          ? `<div class="idew-row">
               <select id="jbSsrKindSel" class="idew-select">
                 ${['any', 'state', 'action', 'computed', 'predicate', 'invariant', 'button', 'text', 'datasource']
                   .map((k) => `<option value="${k}"${ssrCustomKind === k ? ' selected' : ''}>kind:${k}</option>`)
                   .join('')}
               </select>
               <input id="jbSsrNameInp" class="idew-input" value="${escapeHtml(ssrCustomName)}" placeholder="name contains…" />
             </div>`
          : `<pre class="idew-code-pre">${escapeHtml(activeTpl?.pattern || '')}</pre>
             <div style="font-size:11px;color:var(--text-secondary)">${escapeHtml(activeTpl?.description || '')}</div>`
      }
      ${
        activeTpl?.canBatchReplace
          ? `<div class="idew-row">
               <button type="button" class="idew-btn is-primary" id="jbSsrReplaceBtn">⚡ Batch Replace All (${matches.length})</button>
             </div>`
          : ''
      }
      <div class="idew-section-hdr"><span>Structural Matches (${matches.length})</span><span>Click to Jump</span></div>
      <div class="idew-list">
        ${
          matches.length === 0
            ? `<div style="font-size:11px;color:var(--signal-success)">✓ Zero matching anti-patterns across Solution!</div>`
            : matches
                .slice(0, 40)
                .map(
                  (m) => `<button type="button" class="idew-item" data-jb-jump-mod="${escapeHtml(m.moduleId)}" data-jb-jump-node="${escapeHtml(m.nodeId)}">
                    <div class="idew-item-main">
                      <span class="idew-item-title">${escapeHtml(m.nodeName)} <span style="font-weight:400;color:var(--text-muted)">(${escapeHtml(m.nodeKind)})</span></span>
                      <span class="idew-item-sub">${escapeHtml(m.moduleName)} · ${escapeHtml(m.reason)}</span>
                    </div>
                    <span class="idew-pill is-warn">SSR</span>
                  </button>`
                )
                .join('')
        }
      </div>
    `;

    body.querySelector<HTMLSelectElement>('#jbSsrTplSel')?.addEventListener('change', (ev) => {
      ssrTemplateId = (ev.target as HTMLSelectElement).value as StructuralSearchTemplateId | 'custom';
      ctx.rerenderNav();
    });
    body.querySelector<HTMLSelectElement>('#jbSsrKindSel')?.addEventListener('change', (ev) => {
      ssrCustomKind = (ev.target as HTMLSelectElement).value;
      ctx.rerenderNav();
    });
    body.querySelector<HTMLInputElement>('#jbSsrNameInp')?.addEventListener('input', (ev) => {
      ssrCustomName = (ev.target as HTMLInputElement).value;
      ctx.rerenderNav();
    });
    body.querySelector('#jbSsrReplaceBtn')?.addEventListener('click', () => {
      if (ssrTemplateId === 'custom') return;
      const res = applyStructuralReplace(graph, ssrTemplateId);
      if (res.modifiedCount > 0) {
        ctx.recordHistoryCheckpoint(`SSR: ${res.summary}`, 'refactor', res.graph);
        ctx.applyGraph(res.graph, true);
      }
      showToast(`⚡ SSR Replace: ${res.summary}`);
      ctx.rerenderNav();
    });
  } else if (sub === 'refactor') {
    const selId = getPrimarySelectedNodeId(ctx.state) || graph.nodes[0]?.id || '';
    const audit = selId ? auditSafeDeleteNode(ctx.state.solution, graph, selId) : null;
    const selNode = graph.nodes.find((n) => n.id === selId);

    body.innerHTML = `
      ${subBar}
      <div class="idew-section-hdr"><span>Unified AST Refactoring Workbench (22 Transforms)</span><span>Live Diff Preview</span></div>
      <div class="idew-snippet-card">
        <div class="idew-row">
          <button type="button" class="idew-btn is-primary" id="jbOpenAstRefactorBtn">🛠 AST Refactor &amp; Preview (Ctrl+Alt+T)</button>
          <button type="button" class="idew-btn" id="jbOpenLuiRefactorBtn">λ .lui AST</button>
          <button type="button" class="idew-btn" id="jbOpenLeanRefactorBtn">∀ Lean 4 AST</button>
          <button type="button" class="idew-btn" id="jbOpenUndoPreviewBtn">⏱ Undo/Redo Preview (${ctx.state.history.past.length}/${ctx.state.history.future.length})</button>
        </div>
      </div>

      <div class="idew-section-hdr"><span>JetBrains Safe Delete Audit (Alt+Delete)</span><span>${selNode ? escapeHtml(selNode.name) : 'None'}</span></div>
      ${
        audit
          ? `<div class="idew-snippet-card">
               <div class="idew-row" style="justify-content:space-between;flex-wrap:nowrap">
                 <span style="font-size:11.5px;font-weight:600">${escapeHtml(audit.summary)}</span>
                 <span class="idew-pill ${audit.safeToDelete ? 'is-ok' : 'is-warn'}">${audit.usageCount} usages</span>
               </div>
               <div class="idew-row">
                 <button type="button" class="idew-btn ${audit.safeToDelete ? 'is-primary' : ''}" id="jbExecSafeDelBtn">${audit.safeToDelete ? '🗑 Safe Delete Node' : '⚠ Delete Anyway'}</button>
                 <button type="button" class="idew-btn" id="jbOpenSafeRenameBtn">✎ Safe Rename (F2)</button>
               </div>
               ${
                 audit.usages.length > 0
                   ? `<div class="idew-list">${audit.usages
                       .slice(0, 8)
                       .map(
                         (u) => `<button type="button" class="idew-item" data-jb-jump-mod="${escapeHtml(u.moduleId)}" data-jb-jump-node="${escapeHtml(u.nodeId)}">
                           <div class="idew-item-main">
                             <span class="idew-item-title">${escapeHtml(u.nodeName)}</span>
                             <span class="idew-item-sub">${escapeHtml(u.detail)}</span>
                           </div>
                           <span class="idew-pill">${escapeHtml(u.relation.replace('_', ' '))}</span>
                         </button>`
                       )
                       .join('')}</div>`
                   : ''
               }
             </div>`
          : `<div style="font-size:11px;color:var(--text-muted)">Select any node on the canvas to run Safe Delete Usages Audit.</div>`
      }

      <div class="idew-section-hdr"><span>JetBrains Refactor This (Ctrl+Alt+T)</span><span>AST Transforms</span></div>
      <div class="idew-snippet-card">
        <div class="idew-row">
          <button type="button" class="idew-btn" id="jbInlineBtn" title="Inline selected Computed/Predicate into consumers (Ctrl+Alt+N)">↳ Inline Computed (Ctrl+Alt+N)</button>
          <button type="button" class="idew-btn" id="jbExtractSubBtn" title="Extract selection into Sub-Program (Ctrl+Alt+M)">↗ Extract Sub-Program</button>
        </div>
        <div class="idew-section-hdr"><span>Introduce State Variable (Ctrl+Alt+V)</span></div>
        <div class="idew-row">
          <input id="jbIntroNameInp" class="idew-input" value="${escapeHtml(introVarName)}" placeholder="varName" />
          <input id="jbIntroValInp" class="idew-input" style="max-width:74px" value="${escapeHtml(introVarInit)}" placeholder="10" />
          <button type="button" class="idew-btn is-focus" id="jbIntroVarBtn">+ Introduce</button>
        </div>
      </div>
    `;

    body.querySelector('#jbOpenAstRefactorBtn')?.addEventListener('click', () => {
      openAstRefactoringModal({ domain: 'all' });
    });
    body.querySelector('#jbOpenLuiRefactorBtn')?.addEventListener('click', () => {
      openAstRefactoringModal({ domain: 'lui' });
    });
    body.querySelector('#jbOpenLeanRefactorBtn')?.addEventListener('click', () => {
      openAstRefactoringModal({ domain: 'lean4' });
    });
    body.querySelector('#jbOpenUndoPreviewBtn')?.addEventListener('click', () => {
      openUndoRedoPreviewPopover();
    });

    body.querySelector('#jbExecSafeDelBtn')?.addEventListener('click', () => {
      if (!selId) return;
      const next = executeSafeDeleteNode(graph, selId);
      ctx.recordHistoryCheckpoint(`Safe Delete '${selNode?.name || selId}'`, 'refactor', next);
      ctx.applyGraph(next, true);
      showToast(`🗑 Deleted '${selNode?.name || selId}' cleanly`);
      ctx.rerenderNav();
    });
    body.querySelector('#jbOpenSafeRenameBtn')?.addEventListener('click', () => ctx.openSafeRename());
    body.querySelector('#jbInlineBtn')?.addEventListener('click', () => {
      const compId =
        selNode && (selNode.kind === 'computed' || selNode.kind === 'predicate')
          ? selNode.id
          : graph.nodes.find((n) => n.kind === 'computed' || n.kind === 'predicate')?.id || '';
      const res = inlineComputedNode(graph, compId);
      if (res.ok) {
        ctx.recordHistoryCheckpoint(res.summary, 'refactor', res.graph);
        ctx.applyGraph(res.graph, true);
      }
      showToast(res.ok ? `✓ ${res.summary}` : res.summary);
      ctx.rerenderNav();
    });
    body.querySelector('#jbExtractSubBtn')?.addEventListener('click', () => {
      document.getElementById('extractSubProgramBtn')?.click();
    });
    body.querySelector<HTMLInputElement>('#jbIntroNameInp')?.addEventListener('input', (ev) => {
      introVarName = (ev.target as HTMLInputElement).value;
    });
    body.querySelector<HTMLInputElement>('#jbIntroValInp')?.addEventListener('input', (ev) => {
      introVarInit = (ev.target as HTMLInputElement).value;
    });
    body.querySelector('#jbIntroVarBtn')?.addEventListener('click', () => {
      const res = introduceStateVariable(graph, selId, introVarName, introVarInit);
      if (res.ok) {
        ctx.recordHistoryCheckpoint(res.summary, 'refactor', res.graph);
        ctx.applyGraph(res.graph, true);
        if (res.addedNodeId) {
          requestAnimationFrame(() => ctx.jumpToModuleAndNode(ctx.state.solution.activeModuleId || '', res.addedNodeId));
        }
      }
      showToast(`✓ ${res.summary}`);
      ctx.rerenderNav();
    });
  } else if (sub === 'templates') {
    const tpl = BUILTIN_LIVE_TEMPLATES.find((t) => t.id === selectedLiveTplId) ?? BUILTIN_LIVE_TEMPLATES[0];
    if (!liveTplParams[tpl.id]) {
      liveTplParams[tpl.id] = Object.fromEntries(tpl.params.map((p) => [p.key, p.defaultValue]));
    }
    const vals = liveTplParams[tpl.id];
    const preview = previewLiveTemplateLui(tpl, vals);

    body.innerHTML = `
      ${subBar}
      <div class="idew-section-hdr"><span>JetBrains Live Templates &amp; Postfix Expansion</span><span>$PARAM$</span></div>
      <select id="jbLiveTplSel" class="idew-select" aria-label="Live Template">
        ${BUILTIN_LIVE_TEMPLATES.map(
          (t) => `<option value="${escapeHtml(t.id)}"${t.id === tpl.id ? ' selected' : ''}>[${escapeHtml(t.abbreviation)}] ${escapeHtml(t.title)}</option>`
        ).join('')}
      </select>
      <div style="font-size:11px;color:var(--text-secondary)">${escapeHtml(tpl.description)}</div>
      <div class="idew-snippet-card">
        ${tpl.params
          .map(
            (p) => `<div class="idew-row">
              <span style="min-width:84px;font-size:11px;color:var(--text-muted)">$${escapeHtml(p.key)}$</span>
              <input class="idew-input" data-jb-tpl-param="${escapeHtml(p.key)}" value="${escapeHtml(vals[p.key] ?? p.defaultValue)}" placeholder="${escapeHtml(p.label)}" />
            </div>`
          )
          .join('')}
        <pre class="idew-code-pre" id="jbLiveTplPreview">${escapeHtml(preview)}</pre>
        <button type="button" class="idew-btn is-focus" id="jbExpandTplBtn">⚡ Expand '${escapeHtml(tpl.abbreviation)}' onto Canvas</button>
      </div>
    `;

    body.querySelector<HTMLSelectElement>('#jbLiveTplSel')?.addEventListener('change', (ev) => {
      selectedLiveTplId = (ev.target as HTMLSelectElement).value;
      ctx.rerenderNav();
    });
    body.querySelectorAll<HTMLInputElement>('[data-jb-tpl-param]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.jbTplParam || '';
        vals[key] = inp.value;
        const pre = document.getElementById('jbLiveTplPreview');
        if (pre) pre.textContent = previewLiveTemplateLui(tpl, vals);
      });
    });
    body.querySelector('#jbExpandTplBtn')?.addEventListener('click', () => {
      const maxX = graph.nodes.reduce((m, n) => Math.max(m, n.x), 80);
      const res = expandLiveTemplate(graph, tpl, vals, Math.min(maxX + 260, 1180), 140);
      ctx.recordHistoryCheckpoint(res.summary, 'template', res.graph);
      ctx.applyGraph(res.graph, true);
      if (res.addedNodeIds[0]) {
        requestAnimationFrame(() => ctx.jumpToModuleAndNode(ctx.state.solution.activeModuleId || '', res.addedNodeIds[0]));
      }
      showToast(`⚡ ${res.summary}`);
      ctx.rerenderNav();
    });
  } else {
    // JetBrains Local History Time Machine
    const hist = ctx.getLocalHistory();
    body.innerHTML = `
      ${subBar}
      <div class="idew-section-hdr"><span>JetBrains Local History Time Machine</span><span>Auto-Recorded</span></div>
      <div class="idew-row">
        <input id="jbHistLblInp" class="idew-input" value="${escapeHtml(historyLabelDraft)}" placeholder="Put Label (e.g. Before Refactor)…" />
        <button type="button" class="idew-btn is-primary" id="jbAddHistBtn">+ Put Label</button>
      </div>
      <div class="idew-list">
        ${
          hist.length === 0
            ? `<div style="font-size:11px;color:var(--text-muted)">No Local History checkpoints yet. Click <strong>+ Put Label</strong> or run any Refactor / Live Template to record automatic revisions.</div>`
            : hist
                .map(
                  (rev) => `<div class="idew-item" style="cursor:default">
                    <div class="idew-item-main">
                      <span class="idew-item-title">⏱ ${escapeHtml(rev.label)}</span>
                      <span class="idew-item-sub">${new Date(rev.timestamp).toLocaleTimeString()} · ${escapeHtml(rev.deltaSummary)} · ${rev.nodeCount}n/${rev.edgeCount}w</span>
                    </div>
                    <span class="idew-pill">${escapeHtml(rev.trigger)}</span>
                    <button type="button" class="idew-btn is-focus" data-jb-restore-lh="${escapeHtml(rev.id)}" title="Restore this Local History revision">↺</button>
                  </div>`
                )
                .join('')
        }
      </div>
    `;

    body.querySelector<HTMLInputElement>('#jbHistLblInp')?.addEventListener('input', (ev) => {
      historyLabelDraft = (ev.target as HTMLInputElement).value;
    });
    body.querySelector('#jbAddHistBtn')?.addEventListener('click', () => {
      ctx.recordHistoryCheckpoint(historyLabelDraft || `Checkpoint #${hist.length + 1}`, 'manual', graph);
      historyLabelDraft = '';
      showToast('⏱ Recorded labeled Local History checkpoint');
      ctx.rerenderNav();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-jb-restore-lh]').forEach((b) => {
      b.addEventListener('click', () => {
        const rev = hist.find((r) => r.id === b.dataset.jbRestoreLh);
        if (!rev) return;
        ctx.applyGraph(cloneGraph(rev.graph), true);
        showToast(`↺ Restored Local History '${rev.label}'`);
        ctx.rerenderNav();
      });
    });
  }

  body.querySelectorAll<HTMLButtonElement>('[data-jb-sub]').forEach((b) => {
    b.addEventListener('click', () => {
      ctx.setSubView((b.dataset.jbSub as JetBrainsNavSubView) || 'ssr');
      ctx.rerenderNav();
    });
  });
  body.querySelectorAll<HTMLElement>('[data-jb-jump-mod]').forEach((el) => {
    el.addEventListener('click', () => {
      ctx.jumpToModuleAndNode(el.dataset.jbJumpMod || '', el.dataset.jbJumpNode || undefined);
    });
  });
}

export function renderJetBrainsHttpAndCleanupTab(body: HTMLElement, ctx: JetBrainsUiContext): void {
  const script = ctx.getHttpScript() || DEFAULT_HTTP_SCRATCH_SCRIPT;
  const parsedReqs = parseJetBrainsHttpFile(script);
  const graph = toRuntimeGraph(ctx.state);
  syncActiveSubProgramBack(ctx.state);
  syncActiveModuleToSolution(ctx.state);

  body.innerHTML = `
    <div class="idew-section-hdr">
      <span>JetBrains Code Cleanup (Batch Inspection Auto-Fix)</span>
      <button type="button" class="idew-btn is-primary" id="jbRunCleanupBtn">🧹 Run Code Cleanup</button>
    </div>
    ${
      lastCleanupSummary
        ? `<div class="idew-item" style="cursor:default">
             <div class="idew-item-main">
               <span class="idew-item-title">Quality Score: ${lastCleanupSummary.beforeScore} → ${lastCleanupSummary.afterScore}/100 (${lastCleanupSummary.fixedCount} fixed)</span>
               <span class="idew-item-sub">${escapeHtml(lastCleanupSummary.actionsApplied.join(' · '))}</span>
             </div>
             <span class="idew-pill is-ok">CLEAN</span>
           </div>`
        : ''
    }

    <div class="idew-section-hdr">
      <span>JetBrains .http Scratch Client (${parsedReqs.length} request(s))</span>
      <span>Offline Verified Simulator</span>
    </div>
    <textarea id="jbHttpScriptArea" class="idew-input" rows="6" style="font-family:var(--font-mono,monospace);font-size:10.5px;width:100%;resize:vertical">${escapeHtml(script)}</textarea>
    <div class="idew-row">
      ${parsedReqs
        .map(
          (r) =>
            `<button type="button" class="idew-btn is-focus" data-jb-run-http="${escapeHtml(r.id)}">▶ ${escapeHtml(r.method)} ${escapeHtml(r.name.slice(0, 26))}</button>`
        )
        .join('')}
    </div>

    ${
      lastHttpResult
        ? `<div class="idew-snippet-card" id="jbHttpResponseCard">
             <div class="idew-row" style="justify-content:space-between;flex-wrap:nowrap">
               <div class="idew-item-main">
                 <span class="idew-item-title">${escapeHtml(lastHttpResult.method)} ${escapeHtml(lastHttpResult.url)}</span>
                 <span class="idew-item-sub">${lastHttpResult.status} ${escapeHtml(lastHttpResult.statusText)} · ${lastHttpResult.latencyMs}ms · ${lastHttpResult.inferredSchema.length} inferred cols</span>
               </div>
               <button type="button" class="idew-btn is-primary" id="jbGenDsFromHttpBtn">+ Generate DataSource Node</button>
             </div>
             <div class="idew-row">
               ${lastHttpResult.assertions
                 .map(
                   (a) =>
                     `<span class="idew-pill ${a.passed ? 'is-ok' : 'is-err'}" title="${escapeHtml(a.detail)}">${a.passed ? '✓' : '✗'} ${escapeHtml(a.name)}</span>`
                 )
                 .join('')}
             </div>
             <pre class="idew-code-pre" style="max-height:160px;overflow-y:auto">${escapeHtml(lastHttpResult.bodyText)}</pre>
           </div>`
        : `<div style="font-size:11px;color:var(--text-muted)">Click any <strong>▶ GET / POST</strong> button above to execute the <code>.http</code> request, run assertions, and generate a typed <code>DataSourceNode</code> straight onto your canvas.</div>`
    }
  `;

  body.querySelector('#jbRunCleanupBtn')?.addEventListener('click', () => {
    const rep = runJetBrainsCodeCleanup(ctx.state.solution, graph);
    lastCleanupSummary = {
      beforeScore: rep.beforeScore,
      afterScore: rep.afterScore,
      fixedCount: rep.fixedCount,
      actionsApplied: rep.actionsApplied
    };
    if (rep.fixedCount > 0) {
      ctx.recordHistoryCheckpoint(`Code Cleanup (${rep.fixedCount} fixes)`, 'cleanup', rep.graph);
      ctx.applyGraph(rep.graph, true);
    }
    showToast(`🧹 Code Cleanup: ${rep.fixedCount} fix(es) · Score ${rep.beforeScore} → ${rep.afterScore}`);
    ctx.rerenderProf();
  });

  body.querySelector<HTMLTextAreaElement>('#jbHttpScriptArea')?.addEventListener('change', (ev) => {
    ctx.setHttpScript((ev.target as HTMLTextAreaElement).value);
    ctx.rerenderProf();
  });

  body.querySelectorAll<HTMLButtonElement>('[data-jb-run-http]').forEach((b) => {
    b.addEventListener('click', () => {
      const latestScript = body.querySelector<HTMLTextAreaElement>('#jbHttpScriptArea')?.value ?? script;
      ctx.setHttpScript(latestScript);
      const req = parseJetBrainsHttpFile(latestScript).find((r) => r.id === b.dataset.jbRunHttp);
      if (!req) return;
      lastHttpResult = executeJetBrainsHttpRequest(req);
      showToast(`🌐 HTTP ${lastHttpResult.status} ${lastHttpResult.statusText} (${lastHttpResult.latencyMs}ms)`);
      ctx.rerenderProf();
    });
  });

  body.querySelector('#jbGenDsFromHttpBtn')?.addEventListener('click', () => {
    if (!lastHttpResult) return;
    const maxX = graph.nodes.reduce((m, n) => Math.max(m, n.x), 80);
    const gen = generateDataSourceFromHttpResult(graph, lastHttpResult, Math.min(maxX + 260, 1180), 140);
    ctx.recordHistoryCheckpoint(`HTTP DataSource '${lastHttpResult.requestName}'`, 'manual', gen.graph);
    ctx.applyGraph(gen.graph, true);
    requestAnimationFrame(() => ctx.jumpToModuleAndNode(ctx.state.solution.activeModuleId || '', gen.addedNodeId));
    showToast(`✓ ${gen.summary}`);
    ctx.rerenderProf();
  });
}
