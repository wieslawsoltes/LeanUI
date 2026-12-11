/**
 * State-of-the-Art AST Refactoring Preview Modal & Interactive Undo/Redo Timeline Preview UI
 *
 * Powers unified live diff previewing across ALL THREE representations:
 *   1. Visual Graph Structural Diff & Toggleable Atomic Edits (+ Live Canvas Ghost Overlay)
 *   2. LeanUI Graph Language (`.lui`) AST Unified Diff (`+` / `-` hunks with line numbers)
 *   3. Lean 4 Formal Specification & Proof AST Unified Diff (`ViewModel`, `Invariant`, `theorem`/`lemma`)
 *
 * Plus an Interactive Transactional Undo/Redo Preview Popover showing every past & future
 * snapshot with instant multi-representation diffs BEFORE jumping N steps backward or forward!
 */
import {
  applyRefactoringPlan,
  discoverAvailableRefactorings,
  escapeHtml,
  planRefactoring,
  previewUndoRedoStep,
  type AvailableRefactoringItem,
  type LeanType,
  type RefactorDomain,
  type RefactorKind,
  type RefactoringParams,
  type RefactoringPreviewPlan,
  type SpecGraph,
  type SpecGraphDiff,
  type UnifiedTextDiff
} from '@leanui/core';
import {
  syncActiveModuleToSolution,
  syncActiveSubProgramBack,
  toRuntimeGraph,
  toSpecGraph,
  type GraphSnapshot,
  type StudioState
} from '../state.js';
import { showToast } from './dom.js';

export interface RefactoringWorkbenchCallbacks {
  state: StudioState;
  applyRefactoredGraph: (
    graph: SpecGraph,
    label: string,
    category: 'refactor' | 'lui' | 'lean4',
    domain: RefactorDomain
  ) => void;
  jumpHistory: (direction: 'undo' | 'redo', steps: number) => void;
  onRerenderWorkbench?: () => void;
}

let activeCallbacks: RefactoringWorkbenchCallbacks | null = null;
let ghostOverlayActive = false;

export function registerRefactoringWorkbenchCallbacks(cb: RefactoringWorkbenchCallbacks): void {
  activeCallbacks = cb;
}

/**
 * Applies or clears live Canvas Ghost Preview highlights on `.graph-node[data-node-id]` elements!
 */
export function applyRefactorGhostOverlayToDom(diff: SpecGraphDiff | null): void {
  const nodes = document.querySelectorAll<HTMLElement>('.graph-node[data-node-id]');
  nodes.forEach((el) => {
    el.classList.remove('ref-ghost-mod', 'ref-ghost-del', 'ref-ghost-add');
    el.querySelector('.ref-ghost-badge')?.remove();
  });
  if (!diff || !diff.hasChanges) {
    ghostOverlayActive = false;
    return;
  }
  ghostOverlayActive = true;
  nodes.forEach((el) => {
    const id = el.dataset.nodeId || '';
    const status = diff.statusByNodeId[id];
    if (!status) return;
    const cls = status === 'removed' ? 'ref-ghost-del' : status === 'added' ? 'ref-ghost-add' : 'ref-ghost-mod';
    el.classList.add(cls);
    const badge = document.createElement('span');
    badge.className = `ref-ghost-badge${status === 'removed' ? ' is-del' : status === 'added' ? ' is-add' : ''}`;
    badge.textContent = status === 'removed' ? '− DEL' : status === 'added' ? '+ ADD' : '~ MOD';
    el.appendChild(badge);
  });
}

function renderUnifiedDiffHtml(diff: UnifiedTextDiff, emptyLabel: string): string {
  if (!diff.hasChanges || diff.hunks.length === 0) {
    return `<div style="padding:12px;font-size:11px;color:var(--text-muted)">${escapeHtml(emptyLabel)}</div>`;
  }
  return diff.hunks
    .map(
      (hunk) => `
      <div class="ref-diff-hunk">${escapeHtml(hunk.header)}</div>
      ${hunk.lines
        .map((ln) => {
          const cls = ln.kind === 'add' ? 'is-add' : ln.kind === 'del' ? 'is-del' : 'is-ctx';
          const sig = ln.kind === 'add' ? '+' : ln.kind === 'del' ? '−' : ' ';
          return `<div class="ref-diff-line ${cls}"><span class="ln">${ln.oldLine ?? ''}</span><span class="ln">${ln.newLine ?? ''}</span><span class="sig">${sig}</span><span>${escapeHtml(ln.text)}</span></div>`;
        })
        .join('')}
    `
    )
    .join('');
}

function domainBadgeHtml(domain: RefactorDomain): string {
  if (domain === 'lean4') return '<span class="idew-pill is-ok">Lean 4 AST</span>';
  if (domain === 'lui') return '<span class="idew-pill is-focus">.lui AST</span>';
  if (domain === 'graph') return '<span class="idew-pill">Graph AST</span>';
  return '<span class="idew-pill is-focus">Cross-AST</span>';
}

/* ============================================================================
 * 1. STATE-OF-THE-ART AST REFACTORING WORKBENCH & PREVIEW MODAL
 * ========================================================================== */

export function openAstRefactoringModal(opts?: {
  initialKind?: RefactorKind;
  domain?: RefactorDomain | 'all';
  targetNodeIds?: string[];
}): void {
  const cb = activeCallbacks;
  if (!cb) return;
  const { state } = cb;
  syncActiveSubProgramBack(state);
  syncActiveModuleToSolution(state);

  const liveGraph = toRuntimeGraph(state);
  const selectedIds =
    opts?.targetNodeIds && opts.targetNodeIds.length > 0
      ? opts.targetNodeIds
      : state.selectedNodeIds.size > 0
        ? [...state.selectedNodeIds]
        : liveGraph.nodes[0]
          ? [liveGraph.nodes[0].id]
          : [];

  let activeDomain: RefactorDomain | 'all' = opts?.domain || 'all';
  let searchFilter = '';
  let activeDiffTab: 'graph' | 'lui' | 'lean4' =
    activeDomain === 'lean4' ? 'lean4' : activeDomain === 'lui' ? 'lui' : 'graph';
  let previewGhost = false;

  const fullCatalog = discoverAvailableRefactorings(state.solution, liveGraph, {
    selectedNodeIds: selectedIds,
    domain: 'all'
  });

  const pickDefaultKind = (): RefactorKind => {
    if (opts?.initialKind) return opts.initialKind;
    const domainPool =
      activeDomain === 'all'
        ? fullCatalog
        : fullCatalog.filter((c) => c.domain === activeDomain || c.domain === 'cross');
    return (domainPool.find((c) => c.applicable) || domainPool[0] || fullCatalog[0]).kind;
  };

  let activeKind: RefactorKind = pickDefaultKind();
  let paramDraft: RefactoringParams = {
    ...(fullCatalog.find((c) => c.kind === activeKind)?.defaultParams || {})
  };
  let disabledEditIds = new Set<string>();
  let currentPlan: RefactoringPreviewPlan | null = null;

  let backdrop = document.getElementById('astRefactorModalBackdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'astRefactorModalBackdrop';
    backdrop.className = 'ref-modal-backdrop';
    document.body.appendChild(backdrop);
  }
  backdrop.hidden = false;

  const closeModal = () => {
    if (backdrop) backdrop.hidden = true;
    applyRefactorGhostOverlayToDom(null);
  };

  const renderModal = () => {
    if (!backdrop) return;
    const filteredCatalog = fullCatalog
      .filter((item) => {
        if (activeDomain !== 'all' && item.domain !== activeDomain && item.domain !== 'cross') return false;
        if (searchFilter.trim()) {
          const q = searchFilter.trim().toLowerCase();
          return item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q) || item.kind.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (activeDomain !== 'all') {
          const aExact = a.domain === activeDomain ? 0 : 1;
          const bExact = b.domain === activeDomain ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
        }
        return 0;
      });

    const activeItem: AvailableRefactoringItem | undefined = fullCatalog.find((c) => c.kind === activeKind);
    currentPlan = planRefactoring(state.solution, liveGraph, {
      kind: activeKind,
      targetNodeIds: selectedIds,
      params: paramDraft
    });

    if (previewGhost) {
      applyRefactorGhostOverlayToDom(currentPlan.graphDiff);
    }

    const plan = currentPlan;
    const safetyCls = !plan.canApply
      ? 'is-blocked'
      : plan.safetyChecks.some((c) => c.status === 'warning')
        ? 'is-warn'
        : 'is-safe';

    const paramsHtml = buildParamsHtml(activeKind, paramDraft, activeItem, liveGraph, selectedIds);

    let diffBodyHtml = '';
    if (activeDiffTab === 'graph') {
      const gd = plan.graphDiff;
      diffBodyHtml = `
        <div class="idew-kpi-grid">
          <div class="idew-kpi"><div class="idew-kpi-val">+${gd.addedNodes.length}</div><div class="idew-kpi-lbl">Added Nodes</div></div>
          <div class="idew-kpi"><div class="idew-kpi-val">~${gd.modifiedNodes.length}</div><div class="idew-kpi-lbl">Modified Nodes</div></div>
          <div class="idew-kpi"><div class="idew-kpi-val">−${gd.removedNodes.length}</div><div class="idew-kpi-lbl">Removed Nodes</div></div>
          <div class="idew-kpi"><div class="idew-kpi-val">${gd.addedEdges.length + gd.removedEdges.length}</div><div class="idew-kpi-lbl">Wire Delta</div></div>
        </div>
        <div class="idew-section-hdr"><span>Atomic AST Edits (${plan.edits.length})</span><span>Toggle individual edits</span></div>
        <div class="ref-edit-list">
          ${
            plan.edits.length === 0
              ? `<div style="font-size:11px;color:var(--text-muted)">No graph edits required for current parameters.</div>`
              : plan.edits
                  .map((ed) => {
                    const checked = !disabledEditIds.has(ed.id);
                    return `<label class="ref-edit-item">
                      <input type="checkbox" data-ref-edit-id="${escapeHtml(ed.id)}" ${checked ? 'checked' : ''} />
                      <div style="flex:1;min-width:0">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                          <span style="font-weight:600">${escapeHtml(ed.description)}</span>
                          ${domainBadgeHtml(ed.domain)}
                        </div>
                        ${
                          ed.beforeSnippet || ed.afterSnippet
                            ? `<div class="ref-edit-snippets">
                                 ${ed.beforeSnippet ? `<span class="ref-snip-del">${escapeHtml(ed.beforeSnippet.slice(0, 88))}</span>` : ''}
                                 ${ed.afterSnippet ? `<span class="ref-snip-add">${escapeHtml(ed.afterSnippet.slice(0, 88))}</span>` : ''}
                               </div>`
                            : ''
                        }
                      </div>
                    </label>`;
                  })
                  .join('')
          }
        </div>
      `;
    } else if (activeDiffTab === 'lui') {
      diffBodyHtml = `<div class="ref-diff-view">${renderUnifiedDiffHtml(plan.luiDiff, 'No .lui source line changes for this refactoring.')}</div>`;
    } else {
      diffBodyHtml = `<div class="ref-diff-view">${renderUnifiedDiffHtml(plan.leanDiff, 'No Lean 4 specification line changes for this refactoring.')}</div>`;
    }

    backdrop.innerHTML = `
      <div class="ref-modal" role="dialog" aria-modal="true" aria-label="AST Refactoring Workbench and Diff Preview">
        <div class="ref-modal-hdr">
          <div class="ref-modal-title">
            <span>🛠 AST Refactoring Workbench &amp; Transactional Preview</span>
            ${domainBadgeHtml(plan.domain)}
            <span class="idew-pill">${escapeHtml(liveGraph.title || 'ActiveModule')}</span>
          </div>
          <button type="button" class="idew-btn" id="refModalCloseBtn" aria-label="Close Refactoring Dialog">✕</button>
        </div>

        <div class="ref-modal-body">
          <aside class="ref-catalog-pane">
            <div class="ref-catalog-filters">
              ${(['all', 'cross', 'graph', 'lui', 'lean4'] as const)
                .map(
                  (d) => `<button type="button" class="idew-btn${activeDomain === d ? ' is-focus' : ''}" data-ref-dom="${d}">${
                    d === 'all' ? 'All (22)' : d === 'cross' ? 'Cross-AST' : d === 'graph' ? 'Graph' : d === 'lui' ? '.lui' : 'Lean 4'
                  }</button>`
                )
                .join('')}
              <input id="refSearchInp" class="idew-input" style="margin-top:4px;width:100%" value="${escapeHtml(searchFilter)}" placeholder="Filter refactorings…" />
            </div>
            <div class="ref-catalog-list">
              ${filteredCatalog
                .map(
                  (it) => `<button type="button" class="ref-cat-item${it.kind === activeKind ? ' is-active' : ''}${it.applicable ? '' : ' is-dim'}" data-ref-kind="${escapeHtml(it.kind)}">
                    <div class="ref-cat-item-top">
                      <span>${escapeHtml(it.title)}</span>
                      ${it.shortcut ? `<span class="idew-pill">${escapeHtml(it.shortcut)}</span>` : domainBadgeHtml(it.domain)}
                    </div>
                    <div class="ref-cat-item-desc">${escapeHtml(it.description)}</div>
                  </button>`
                )
                .join('')}
            </div>
          </aside>

          <section class="ref-preview-pane">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <div>
                <div style="font-size:13px;font-weight:700">${escapeHtml(plan.title)}</div>
                <div style="font-size:11px;color:var(--text-secondary)">${escapeHtml(plan.description)}</div>
              </div>
              <span class="idew-pill ${plan.proofImpact.riskLevel === 'review' ? 'is-warn' : 'is-ok'}">${escapeHtml(plan.proofImpact.summary)}</span>
            </div>

            ${paramsHtml}

            <div class="ref-safety-banner ${safetyCls}">
              <span>${escapeHtml(plan.safetyChecks[0]?.message || plan.summary)}</span>
              <span style="font-family:var(--font-mono);font-size:10.5px">.lui +${plan.luiDiff.additions}/−${plan.luiDiff.deletions} · Lean 4 +${plan.leanDiff.additions}/−${plan.leanDiff.deletions}</span>
            </div>

            <div class="ref-diff-tabs" role="tablist">
              <button type="button" role="tab" aria-selected="${activeDiffTab === 'graph'}" class="idew-btn${activeDiffTab === 'graph' ? ' is-focus' : ''}" data-ref-tab="graph">⬡ Graph &amp; Edits (${plan.edits.length})</button>
              <button type="button" role="tab" aria-selected="${activeDiffTab === 'lui'}" class="idew-btn${activeDiffTab === 'lui' ? ' is-focus' : ''}" data-ref-tab="lui">λ .lui AST Diff (+${plan.luiDiff.additions}/−${plan.luiDiff.deletions})</button>
              <button type="button" role="tab" aria-selected="${activeDiffTab === 'lean4'}" class="idew-btn${activeDiffTab === 'lean4' ? ' is-focus' : ''}" data-ref-tab="lean4">∀ Lean 4 AST Diff (+${plan.leanDiff.additions}/−${plan.leanDiff.deletions})</button>
            </div>

            ${diffBodyHtml}
          </section>
        </div>

        <div class="ref-modal-ftr">
          <div class="idew-row">
            <button type="button" class="idew-btn${previewGhost ? ' is-focus' : ''}" id="refGhostToggleBtn">👁 ${previewGhost ? 'Ghost Preview: ON' : 'Ghost Preview on Canvas'}</button>
          </div>
          <div class="idew-row">
            <button type="button" class="idew-btn" id="refCancelBtn">Cancel</button>
            <button type="button" class="idew-btn is-primary" id="refApplyBtn" ${plan.canApply ? '' : 'disabled'}>✓ Apply Refactoring (Undoable)</button>
          </div>
        </div>
      </div>
    `;

    backdrop.querySelector('#refModalCloseBtn')?.addEventListener('click', closeModal);
    backdrop.querySelector('#refCancelBtn')?.addEventListener('click', closeModal);
    backdrop.onclick = (ev) => {
      if (ev.target === backdrop) closeModal();
    };

    backdrop.querySelectorAll<HTMLButtonElement>('[data-ref-dom]').forEach((b) => {
      b.addEventListener('click', () => {
        activeDomain = (b.dataset.refDom || 'all') as RefactorDomain | 'all';
        renderModal();
      });
    });

    const searchEl = backdrop.querySelector<HTMLInputElement>('#refSearchInp');
    searchEl?.addEventListener('input', () => {
      searchFilter = searchEl.value;
      renderModal();
      const refocused = backdrop?.querySelector<HTMLInputElement>('#refSearchInp');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(searchFilter.length, searchFilter.length);
      }
    });

    backdrop.querySelectorAll<HTMLButtonElement>('[data-ref-kind]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextKind = b.dataset.refKind as RefactorKind;
        activeKind = nextKind;
        const found = fullCatalog.find((c) => c.kind === nextKind);
        paramDraft = { ...(found?.defaultParams || {}) };
        disabledEditIds = new Set();
        if (found?.domain === 'lean4') activeDiffTab = 'lean4';
        else if (found?.domain === 'lui') activeDiffTab = 'lui';
        renderModal();
      });
    });

    backdrop.querySelectorAll<HTMLButtonElement>('[data-ref-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeDiffTab = (b.dataset.refTab || 'graph') as 'graph' | 'lui' | 'lean4';
        renderModal();
      });
    });

    // Live parameter bindings (preserve focus on input!)
    const bindParamInput = (id: string, key: keyof RefactoringParams, isBool = false) => {
      const el = backdrop?.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`);
      if (!el) return;
      const evName = el.tagName === 'SELECT' || isBool ? 'change' : 'input';
      el.addEventListener(evName, () => {
        const val = isBool ? (el as HTMLInputElement).checked : el.value;
        (paramDraft as Record<string, unknown>)[key] = val;
        const caret = el instanceof HTMLInputElement && !isBool ? el.selectionStart : null;
        renderModal();
        const nextEl = backdrop?.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`);
        if (nextEl && !isBool && nextEl instanceof HTMLInputElement) {
          nextEl.focus();
          if (caret !== null) nextEl.setSelectionRange(caret, caret);
        }
      });
    };

    bindParamInput('refParamNewName', 'newName');
    bindParamInput('refParamSubExpr', 'subExpr');
    bindParamInput('refParamInitVal', 'initialValue');
    bindParamInput('refParamTargetType', 'targetType');
    bindParamInput('refParamDeclForm', 'declForm');
    bindParamInput('refParamLemmaName', 'lemmaName');
    bindParamInput('refParamParamName', 'paramName');
    bindParamInput('refParamParamType', 'paramType');
    bindParamInput('refParamContainerName', 'containerName');
    bindParamInput('refParamSubProgramName', 'subProgramName');
    bindParamInput('refParamForceDel', 'forceDelete', true);

    backdrop.querySelectorAll<HTMLInputElement>('[data-ref-edit-id]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const eid = chk.dataset.refEditId || '';
        if (chk.checked) disabledEditIds.delete(eid);
        else disabledEditIds.add(eid);
      });
    });

    backdrop.querySelector('#refGhostToggleBtn')?.addEventListener('click', () => {
      previewGhost = !previewGhost;
      applyRefactorGhostOverlayToDom(previewGhost ? plan.graphDiff : null);
      renderModal();
    });

    backdrop.querySelector('#refApplyBtn')?.addEventListener('click', () => {
      if (!currentPlan || !currentPlan.canApply) return;
      const enabledIds = currentPlan.edits.filter((e) => !disabledEditIds.has(e.id)).map((e) => e.id);
      const res = applyRefactoringPlan(state.solution, liveGraph, currentPlan, enabledIds);
      if (res.ok) {
        const cat =
          currentPlan.domain === 'lean4' ? 'lean4' : currentPlan.domain === 'lui' ? 'lui' : 'refactor';
        cb.applyRefactoredGraph(res.graph, res.summary, cat, currentPlan.domain);
        showToast(`✓ ${res.summary}`);
        closeModal();
        cb.onRerenderWorkbench?.();
      }
    });
  };

  renderModal();
}

function buildParamsHtml(
  kind: RefactorKind,
  draft: RefactoringParams,
  item: AvailableRefactoringItem | undefined,
  graph: SpecGraph,
  selectedIds: string[]
): string {
  const fields: string[] = [];
  if (kind === 'ast_rename_symbol') {
    const target = graph.nodes.find((n) => n.id === selectedIds[0]) || graph.nodes[0];
    fields.push(
      `<label class="ref-param-field">Symbol: <strong>${escapeHtml(target?.name || 'none')}</strong></label>`,
      `<label class="ref-param-field">New Name: <input id="refParamNewName" class="idew-input" value="${escapeHtml(draft.newName || '')}" /></label>`
    );
  } else if (kind === 'extract_computed_ast') {
    const subs = item?.suggestedSubExprs || [];
    fields.push(
      `<label class="ref-param-field">Computed Name: <input id="refParamNewName" class="idew-input" value="${escapeHtml(draft.newName || 'extractedVal')}" /></label>`,
      subs.length > 1
        ? `<label class="ref-param-field">Sub-Expr: <select id="refParamSubExpr" class="idew-select">${subs
            .map((s) => `<option value="${escapeHtml(s)}"${draft.subExpr === s ? ' selected' : ''}>${escapeHtml(s)}</option>`)
            .join('')}</select></label>`
        : `<label class="ref-param-field">Sub-Expr: <input id="refParamSubExpr" class="idew-input" value="${escapeHtml(draft.subExpr || '')}" /></label>`
    );
  } else if (kind === 'introduce_state_ast') {
    fields.push(
      `<label class="ref-param-field">State Name: <input id="refParamNewName" class="idew-input" value="${escapeHtml(draft.newName || 'threshold')}" /></label>`,
      `<label class="ref-param-field">Init Value: <input id="refParamInitVal" class="idew-input" style="max-width:90px" value="${escapeHtml(String(draft.initialValue ?? '10'))}" /></label>`
    );
  } else if (kind === 'change_state_type_ast') {
    const types: LeanType[] = ['Nat', 'Int', 'Bool', 'String'];
    fields.push(
      `<label class="ref-param-field">Target LeanType: <select id="refParamTargetType" class="idew-select">${types
        .map((t) => `<option value="${t}"${draft.targetType === t ? ' selected' : ''}>${t}</option>`)
        .join('')}</select></label>`
    );
  } else if (kind === 'lui_convert_decl_form_ast') {
    fields.push(
      `<label class="ref-param-field">Form: <select id="refParamDeclForm" class="idew-select">
        <option value="block"${draft.declForm !== 'shorthand' ? ' selected' : ''}>Explicit Block ({ ... })</option>
        <option value="shorthand"${draft.declForm === 'shorthand' ? ' selected' : ''}>Concise Shorthand</option>
      </select></label>`
    );
  } else if (kind === 'lean_promote_invariant_to_theorem_ast' || kind === 'lean_extract_lemma_ast') {
    fields.push(
      `<label class="ref-param-field">Lean 4 Name: <input id="refParamLemmaName" class="idew-input" value="${escapeHtml(draft.lemmaName || 'helper_lemma')}" /></label>`
    );
  } else if (kind === 'lean_generalize_param_ast') {
    fields.push(
      `<label class="ref-param-field">Param: <input id="refParamParamName" class="idew-input" style="max-width:110px" value="${escapeHtml(draft.paramName || 'bound')}" /></label>`,
      `<label class="ref-param-field">Type: <select id="refParamParamType" class="idew-select">${['Nat', 'Int', 'Bool', 'String']
        .map((t) => `<option value="${t}"${(draft.paramType || 'Nat') === t ? ' selected' : ''}>${t}</option>`)
        .join('')}</select></label>`
    );
  } else if (kind === 'wrap_in_container_ast') {
    fields.push(
      `<label class="ref-param-field">Container Name: <input id="refParamContainerName" class="idew-input" value="${escapeHtml(draft.containerName || 'RefactoredGroup')}" /></label>`
    );
  } else if (kind === 'extract_subprogram_ast') {
    fields.push(
      `<label class="ref-param-field">Sub-Program Name: <input id="refParamSubProgramName" class="idew-input" value="${escapeHtml(draft.subProgramName || 'ExtractedSubFlow')}" /></label>`
    );
  } else if (kind === 'safe_delete_ast') {
    fields.push(
      `<label class="ref-param-field"><input id="refParamForceDel" type="checkbox" ${draft.forceDelete ? 'checked' : ''} /> Force delete even if references exist</label>`
    );
  } else if (kind === 'promote_style_token_ast') {
    fields.push(
      `<label class="ref-param-field">StyleToken Name: <input id="refParamNewName" class="idew-input" value="${escapeHtml(draft.newName || 'SharedSurfaceStyle')}" /></label>`
    );
  }

  return fields.length > 0 ? `<div class="ref-param-bar">${fields.join('')}</div>` : '';
}

/* ============================================================================
 * 2. INTERACTIVE UNDO / REDO TIMELINE & MULTI-REPRESENTATION PREVIEW POPOVER
 * ========================================================================== */

function snapToSpecGraph(snap: GraphSnapshot): SpecGraph {
  return { title: snap.appTitle, nodes: snap.nodes, edges: snap.edges };
}

export function openUndoRedoPreviewPopover(): void {
  const cb = activeCallbacks;
  if (!cb) return;
  const { state } = cb;

  let pop = document.getElementById('undoRedoPreviewPopover');
  if (pop && !pop.hidden) {
    pop.hidden = true;
    applyRefactorGhostOverlayToDom(null);
    return;
  }
  if (!pop) {
    pop = document.createElement('div');
    pop.id = 'undoRedoPreviewPopover';
    pop.className = 'undo-preview-popover';
    document.body.appendChild(pop);
  }
  pop.hidden = false;

  const past = state.history.past;
  const future = state.history.future;
  const currentGraph = toSpecGraph(state);

  // Default selected preview entry: most recent Undo step (or Redo step if past is empty)
  let selectedTarget: { direction: 'undo' | 'redo'; steps: number } | null =
    past.length > 0
      ? { direction: 'undo', steps: 1 }
      : future.length > 0
        ? { direction: 'redo', steps: 1 }
        : null;
  let activeDiffTab: 'graph' | 'lui' | 'lean4' = 'lui';

  const closePop = () => {
    if (pop) pop.hidden = true;
    applyRefactorGhostOverlayToDom(null);
  };

  const renderPop = () => {
    if (!pop) return;
    const pastEntries = [...past]
      .map((snap, idx) => ({ snap, steps: past.length - idx }))
      .reverse();
    const futureEntries = [...future]
      .map((snap, idx) => ({ snap, steps: future.length - idx }))
      .reverse();

    let previewHtml = `<div style="padding:18px;font-size:11.5px;color:var(--text-muted)">Make any graph, .lui, or Lean 4 edit (or run an AST Refactoring) to inspect live Undo/Redo diffs here.</div>`;
    let activeTargetGraph: SpecGraph | null = null;
    let activeTargetLabel = '';

    if (selectedTarget) {
      const targetSnap =
        selectedTarget.direction === 'undo'
          ? past[past.length - selectedTarget.steps]
          : future[future.length - selectedTarget.steps];
      if (targetSnap) {
        activeTargetGraph = snapToSpecGraph(targetSnap);
        activeTargetLabel = targetSnap.meta?.label || `${selectedTarget.direction} #${selectedTarget.steps}`;
        const prev = previewUndoRedoStep(
          currentGraph,
          activeTargetGraph,
          selectedTarget.direction,
          selectedTarget.steps,
          activeTargetLabel
        );
        applyRefactorGhostOverlayToDom(prev.graphDiff);

        const diffContent =
          activeDiffTab === 'graph'
            ? `<div class="idew-kpi-grid">
                 <div class="idew-kpi"><div class="idew-kpi-val">+${prev.graphDiff.addedNodes.length}</div><div class="idew-kpi-lbl">Restored / Added</div></div>
                 <div class="idew-kpi"><div class="idew-kpi-val">~${prev.graphDiff.modifiedNodes.length}</div><div class="idew-kpi-lbl">Modified</div></div>
                 <div class="idew-kpi"><div class="idew-kpi-val">−${prev.graphDiff.removedNodes.length}</div><div class="idew-kpi-lbl">Removed</div></div>
                 <div class="idew-kpi"><div class="idew-kpi-val">${prev.graphDiff.proofChanges.length}</div><div class="idew-kpi-lbl">Proof Delta</div></div>
               </div>
               <div class="idew-list">
                 ${prev.graphDiff.modifiedNodes
                   .map(
                     (m) => `<div class="idew-item"><div class="idew-item-main"><span class="idew-item-title">~ ${escapeHtml(m.name)} (${escapeHtml(m.kind)})</span><span class="idew-item-sub">Changed fields: ${escapeHtml(m.changedFields.join(', '))}</span></div><span class="idew-pill is-warn">MOD</span></div>`
                   )
                   .join('')}
                 ${prev.graphDiff.addedNodes
                   .map(
                     (n) => `<div class="idew-item"><div class="idew-item-main"><span class="idew-item-title">+ ${escapeHtml(n.name)} (${escapeHtml(n.kind)})</span></div><span class="idew-pill is-ok">RESTORE</span></div>`
                   )
                   .join('')}
                 ${prev.graphDiff.removedNodes
                   .map(
                     (n) => `<div class="idew-item"><div class="idew-item-main"><span class="idew-item-title">− ${escapeHtml(n.name)} (${escapeHtml(n.kind)})</span></div><span class="idew-pill is-err">REVERT</span></div>`
                   )
                   .join('')}
               </div>`
            : activeDiffTab === 'lui'
              ? `<div class="ref-diff-view">${renderUnifiedDiffHtml(prev.luiDiff, 'No .lui diff for this checkpoint.')}</div>`
              : `<div class="ref-diff-view">${renderUnifiedDiffHtml(prev.leanDiff, 'No Lean 4 diff for this checkpoint.')}</div>`;

        previewHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div>
              <div style="font-size:12px;font-weight:700">${selectedTarget.direction === 'undo' ? '↶ Undo' : '↷ Redo'} ${selectedTarget.steps} Step(s): ${escapeHtml(activeTargetLabel)}</div>
              <div style="font-size:10.5px;color:var(--text-secondary)">${escapeHtml(prev.summary)}</div>
            </div>
            <button type="button" class="idew-btn is-primary" id="undoJumpApplyBtn">${selectedTarget.direction === 'undo' ? `↶ Undo ${selectedTarget.steps} Step(s)` : `↷ Redo ${selectedTarget.steps} Step(s)`}</button>
          </div>
          <div class="ref-diff-tabs">
            <button type="button" class="idew-btn${activeDiffTab === 'graph' ? ' is-focus' : ''}" data-ur-tab="graph">⬡ Graph</button>
            <button type="button" class="idew-btn${activeDiffTab === 'lui' ? ' is-focus' : ''}" data-ur-tab="lui">λ .lui (+${prev.luiDiff.additions}/−${prev.luiDiff.deletions})</button>
            <button type="button" class="idew-btn${activeDiffTab === 'lean4' ? ' is-focus' : ''}" data-ur-tab="lean4">∀ Lean 4 (+${prev.leanDiff.additions}/−${prev.leanDiff.deletions})</button>
          </div>
          ${diffContent}
        `;
      }
    }

    pop.innerHTML = `
      <div class="ref-modal-hdr">
        <div class="ref-modal-title">
          <span>⏱ Transactional Undo / Redo Timeline &amp; Live Diff Preview</span>
          <span class="idew-pill">Undo: ${past.length} · Redo: ${future.length}</span>
        </div>
        <div class="idew-row">
          <button type="button" class="idew-btn" id="urOpenRefactorBtn">🛠 AST Refactor…</button>
          <button type="button" class="idew-btn" id="urCloseBtn" aria-label="Close Undo Redo Preview">✕</button>
        </div>
      </div>

      <div class="undo-preview-grid">
        <div class="undo-timeline-list">
          ${
            futureEntries.length > 0
              ? `<div class="idew-section-hdr"><span>Redo Stack (Future · ${futureEntries.length})</span></div>` +
                futureEntries
                  .map(
                    ({ snap, steps }) => `<button type="button" class="undo-timeline-item${selectedTarget?.direction === 'redo' && selectedTarget.steps === steps ? ' is-selected' : ''}" data-ur-dir="redo" data-ur-steps="${steps}">
                      <div style="display:flex;justify-content:space-between;gap:6px;font-size:11px;font-weight:600">
                        <span>↷ ${escapeHtml(snap.meta?.label || `Future State #${steps}`)}</span>
                        <span class="idew-pill is-focus">+${steps}</span>
                      </div>
                      <span style="font-size:10px;color:var(--text-muted)">${snap.nodes.length} nodes · ${snap.edges.length} wires</span>
                    </button>`
                  )
                  .join('')
              : ''
          }

          <div class="undo-timeline-item is-current">
            <div style="display:flex;justify-content:space-between;gap:6px;font-size:11px;font-weight:700">
              <span>● Current Live Workspace</span>
              <span class="idew-pill is-ok">HEAD</span>
            </div>
            <span style="font-size:10px;color:var(--text-secondary)">${currentGraph.nodes.length} nodes · ${currentGraph.edges.length} wires</span>
          </div>

          <div class="idew-section-hdr"><span>Undo Stack (Past · ${pastEntries.length})</span></div>
          ${
            pastEntries.length === 0
              ? `<div style="font-size:10.5px;color:var(--text-muted);padding:4px">No undo checkpoints yet.</div>`
              : pastEntries
                  .map(
                    ({ snap, steps }) => `<button type="button" class="undo-timeline-item${selectedTarget?.direction === 'undo' && selectedTarget.steps === steps ? ' is-selected' : ''}" data-ur-dir="undo" data-ur-steps="${steps}">
                      <div style="display:flex;justify-content:space-between;gap:6px;font-size:11px;font-weight:600">
                        <span>↶ ${escapeHtml(snap.meta?.label || `State #${steps}`)}</span>
                        <span class="idew-pill">−${steps}</span>
                      </div>
                      <span style="font-size:10px;color:var(--text-muted)">${snap.nodes.length} nodes · ${snap.edges.length} wires${snap.meta?.domain ? ` · ${escapeHtml(snap.meta.domain)}` : ''}</span>
                    </button>`
                  )
                  .join('')
          }
        </div>

        <div class="undo-preview-pane">
          ${previewHtml}
        </div>
      </div>
    `;

    pop.querySelector('#urCloseBtn')?.addEventListener('click', closePop);
    pop.querySelector('#urOpenRefactorBtn')?.addEventListener('click', () => {
      closePop();
      openAstRefactoringModal();
    });
    pop.querySelectorAll<HTMLButtonElement>('[data-ur-dir]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedTarget = {
          direction: b.dataset.urDir === 'redo' ? 'redo' : 'undo',
          steps: Number(b.dataset.urSteps || '1')
        };
        renderPop();
      });
    });
    pop.querySelectorAll<HTMLButtonElement>('[data-ur-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeDiffTab = (b.dataset.urTab || 'lui') as 'graph' | 'lui' | 'lean4';
        renderPop();
      });
    });
    pop.querySelector('#undoJumpApplyBtn')?.addEventListener('click', () => {
      if (!selectedTarget) return;
      cb.jumpHistory(selectedTarget.direction, selectedTarget.steps);
      closePop();
    });
  };

  renderPop();
}

export function isRefactorGhostOverlayActive(): boolean {
  return ghostOverlayActive;
}
