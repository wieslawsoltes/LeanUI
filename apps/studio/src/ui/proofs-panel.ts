import {
  computeWcagContrastX10,
  escapeHtml,
  formatContrastRatio,
  getNodesByKind,
  getResourceMissingLocales,
  lowerSpecGraphToGraphIr,
  sanitizeIdent,
  type ProofNotationMode
} from '@leanui/core';
import { toSpecGraph, type StudioCallbacks, type StudioState } from '../state.js';
import { notifyIdeStateDirty } from './ide-state-events.js';
import { openAstRefactoringModal } from './refactoring-workbench-ui.js';
import { bindMathUtilityEvents, renderFormulaBlock } from './math-render-helpers.js';
import {
  bindProofVisualizerEvents,
  buildTheoremCatalog,
  proofVizUi,
  renderProofVisualizerHtml,
  stopProofVizAutoPlay,
  type ProofVizMode
} from './proof-visualizer.js';

export function renderProofsPanel(state: StudioState, callbacks: StudioCallbacks): void {
  const container = document.getElementById('proofsPanelBody');
  if (!container) return;

  const invariants = getNodesByKind(state.nodes, 'invariant');
  const proofRules = getNodesByKind(state.nodes, 'proof_rule');
  const leanTypes = getNodesByKind(state.nodes, 'lean_type');
  const leanDefs = getNodesByKind(state.nodes, 'lean_def');
  const leanTheorems = getNodesByKind(state.nodes, 'lean_theorem');
  const leanTactics = getNodesByKind(state.nodes, 'lean_tactic');
  const controlTemplates = getNodesByKind(state.nodes, 'control_template');
  const stateMachines = getNodesByKind(state.nodes, 'state_machine');
  const validators = getNodesByKind(state.nodes, 'validator');
  const styles = getNodesByKind(state.nodes, 'style');
  const resources = getNodesByKind(state.nodes, 'resource');
  const dataSources = getNodesByKind(state.nodes, 'datasource');
  const dataQueries = getNodesByKind(state.nodes, 'data_query');
  const hasForeignKeys = dataSources.some((ds) => ds.schema.some((f) => Boolean(f.foreignKey?.targetSource)));
  const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
  const leanProved = state.leanProof.status === 'proved' && state.leanProof.lastProvedCode === state.generatedLean;
  const leanFailed = state.leanProof.status === 'failed';

  const hasErrorCode = (prefixes: string[]) =>
    errorDiags.some((d) => prefixes.some((p) => d.code.startsWith(p)));
  const graphIrSummary = lowerSpecGraphToGraphIr(toSpecGraph(state));

  const builtInTheorems: Array<{
    name: string;
    scope: string;
    formula: string;
    ok: boolean;
    visible: boolean;
  }> = [
    {
      name: 'graph_ir_well_formed',
      scope: `Self-Verifying SSA GraphIR (${graphIrSummary.stats.nodeCount} nodes · max DAG rank ${graphIrSummary.stats.maxTopoRank} · ${graphIrSummary.stats.allocSlotCount} owned slots)`,
      formula: `UniqueIds G ∧ EndpointsClosed G ∧ PortTypesSound G ∧ AcyclicByRank G ∧ SsaUnique G ∧ OwnershipSafe G`,
      ok: graphIrSummary.allValid,
      visible: true
    },
    {
      name: 'init_preserves_inv',
      scope: 'Init Safety',
      formula: invariants.length ? `Invariant initState` : `True (no invariants)`,
      ok: !hasErrorCode(['PROOF001', 'INIT']),
      visible: true
    },
    {
      name: 'step_preserves_inv',
      scope: 'Action & Setter Induction',
      formula: `∀ s a, Invariant s → Invariant (update s a)`,
      ok: !hasErrorCode(['PROOF002', 'PROOF003', 'EXPR']),
      visible: true
    },
    {
      name: 'uiSpec.reachable_preserves_inv',
      scope: 'Multi-Step Reachability',
      formula: `∀ trace : List Action, Invariant (runActions initState trace)`,
      ok: !hasErrorCode(['PROOF']),
      visible: true
    },
    {
      name: 'view_well_formed',
      scope: 'View A11y, Slider Bounds & Structure',
      formula: `∀ s, Invariant s → VNode.wellFormed s rootView`,
      ok: !hasErrorCode(['A11Y', 'VIEW']),
      visible: true
    },
    {
      name: 'reachable_view_well_formed',
      scope: 'Reachable View Soundness',
      formula: `∀ trace, VNode.wellFormed (runActions initState trace) rootView`,
      ok: !hasErrorCode(['A11Y', 'VIEW', 'PROOF']),
      visible: true
    },
    {
      name: 'update_deterministic',
      scope: 'Reducer Determinism',
      formula: `∀ s a s₁ s₂, update s a = s₁ → update s a = s₂ → s₁ = s₂`,
      ok: true,
      visible: true
    },
    {
      name: 'styles_wcag_aa',
      scope: 'Design System Contrast & View Bindings',
      formula: `StyleBindingsValid styleSheet usedStyleTokens`,
      ok: !hasErrorCode(['STYLE']),
      visible: styles.length > 0
    },
    {
      name: 'resources_resolved',
      scope: 'i18n Resource Coverage',
      formula: `ResourceBundleValid locales entries usedKeys`,
      ok: !hasErrorCode(['RES']),
      visible: resources.length > 0
    },
    {
      name: 'data_sources_valid',
      scope: 'Data Source Schemas, Endpoints & Primary Keys',
      formula: `DataSourcesValid dataSources`,
      ok: !hasErrorCode(['DATA001', 'DATA002', 'DATA003']),
      visible: dataSources.length > 0
    },
    {
      name: 'foreign_keys_valid',
      scope: 'MS Access / SQL Foreign Key Referential Integrity',
      formula: `ForeignKeysValid foreignKeyChecks`,
      ok: !hasErrorCode(['DATA004']),
      visible: hasForeignKeys
    },
    {
      name: 'data_queries_valid',
      scope: 'Declarative Query Columns & Join Schema Soundness',
      formula: `DataQueriesValid dataQueries`,
      ok: !hasErrorCode(['DATA005']),
      visible: dataQueries.length > 0
    },
    {
      name: 'control_templates_valid',
      scope: 'Templated Controls Props & Resource Token Coverage',
      formula: `ControlTemplatesValid controlTemplates`,
      ok: !hasErrorCode(['TPL']),
      visible: controlTemplates.length > 0 || state.nodes.some((n) => n.category === 'template')
    },
    {
      name: 'state_machines_valid',
      scope: 'Finite State Machine States, Init & Transition Closure',
      formula: `FSMsValid stateMachines`,
      ok: !hasErrorCode(['FSM']),
      visible: stateMachines.length > 0
    },
    {
      name: 'validators_valid',
      scope: 'Multi-Rule Validation Pipeline Completeness & Types',
      formula: `ValidatorsValid validators`,
      ok: !hasErrorCode(['VAL']),
      visible: validators.length > 0
    }
  ];

  const kernelPill = leanProved
    ? `<span class="proof-kernel-pill ok">✓ Proved in Lean 4 (${state.leanProof.durationMs ?? 0}ms)</span>`
    : leanFailed
      ? `<span class="proof-kernel-pill err">✗ Lean 4 Kernel Rejected</span>`
      : state.leanProof.status === 'running'
        ? `<span class="proof-kernel-pill run">⟳ Verifying…</span>`
        : `<span class="proof-kernel-pill idle">Static Verified • Click Prove</span>`;

  const notation = proofVizUi.notationMode;

  const theoremsHtml = builtInTheorems
    .filter((t) => t.visible)
    .map((t) => {
      const badgeCls = !t.ok ? 'err' : leanProved ? 'proved' : 'ok';
      const badgeTxt = !t.ok ? '✗ Failed' : leanProved ? '✓ Lean 4' : '✓ Ready';
      return `
        <div class="proof-row ${badgeCls}" data-proof-thm="${escapeHtml(t.name)}">
          <div class="proof-row-top">
            <code class="proof-thm-name">${escapeHtml(t.name)}</code>
            <div class="proof-rule-actions">
              <button type="button" class="proof-mini-btn" data-proof-viz-tree="${escapeHtml(t.name)}" title="Visualize Gentzen / Paperproof deduction tree">◫</button>
              <button type="button" class="proof-mini-btn" data-proof-viz-info="${escapeHtml(t.name)}" title="Step through tactic goals (Lean Infoview)">▶</button>
              <button type="button" class="proof-mini-btn" data-proof-lean-thm="${escapeHtml(t.name)}" title="Jump to theorem in Lean 4 spec">λ</button>
              <span class="proof-badge ${badgeCls}">${badgeTxt}</span>
            </div>
          </div>
          <div class="proof-row-meta">${escapeHtml(t.scope)}</div>
          ${renderFormulaBlock(t.formula, notation, { compact: true })}
        </div>
      `;
    })
    .join('');

  const rulesHtml = proofRules.length
    ? proofRules
        .map((rule) => {
          const ruleErr = errorDiags.find((d) => d.nodeId === rule.id);
          const badgeCls = ruleErr ? 'err' : leanProved ? 'proved' : 'ok';
          const kindLabel =
            rule.ruleKind === 'transition'
              ? `HoareTriple (.${rule.targetActionName || '?'})`
              : rule.ruleKind === 'reachability'
                ? 'ReachableGoal'
                : 'ViewConstraint';
          const thmName = `rule_${sanitizeIdent(rule.name, 'userRule')}`;
          const ruleFormula =
            rule.ruleKind === 'transition'
              ? `{ ${rule.preconditionExpr || 'True'} } .${rule.targetActionName || 'Action'} { ${rule.expr || 'True'} }`
              : `${rule.preconditionExpr || 'True'} ⟹ ${rule.expr || 'True'}`;
          return `
            <div class="proof-rule-card ${badgeCls}" data-proof-select="${rule.id}">
              <div class="proof-row-top">
                <code class="proof-thm-name">${escapeHtml(thmName)}</code>
                <div class="proof-rule-actions">
                  <button type="button" class="proof-mini-btn" data-proof-lean-node="${rule.id}" title="Jump to Lean 4 theorem">λ</button>
                  <button type="button" class="proof-mini-btn" data-proof-bp="${rule.id}" title="Toggle debugger breakpoint">${state.debug.breakpoints.has(rule.id) ? '●' : '○'}</button>
                  <button type="button" class="proof-mini-btn" data-proof-logic="${rule.id}" title="Edit Conclusion in Logic Node Editor">ƒ</button>
                  <span class="proof-badge ${badgeCls}">${ruleErr ? '✗ Refuted' : leanProved ? '✓ Lean 4' : '✓ Valid'}</span>
                </div>
              </div>
              <div class="proof-row-meta">${escapeHtml(kindLabel)}${rule.description ? ` • ${escapeHtml(rule.description)}` : ''}</div>
              ${renderFormulaBlock(ruleFormula, notation, { compact: true })}
              ${ruleErr ? `<div class="proof-err-note">${escapeHtml(ruleErr.message)}</div>` : ''}
            </div>
          `;
        })
        .join('')
    : `<div class="proof-empty">No user-defined Proof Rules yet. Click <strong>+ Proof Rule</strong> to add a Hoare triple, View constraint, or reachability theorem.</div>`;

  const stylesHtml = styles.length
    ? styles
        .map((st) => {
          const ratioX10 = computeWcagContrastX10(st.fgHex, st.bgHex);
          const pass = ratioX10 >= (st.minContrastX10 || 45);
          return `
            <div class="proof-design-row" data-proof-select="${st.id}">
              <span class="proof-swatch" style="background:${escapeHtml(st.bgHex)};color:${escapeHtml(st.fgHex)};border-color:${escapeHtml(st.borderHex)}">Aa</span>
              <div class="proof-design-info">
                <div class="proof-design-name">${escapeHtml(st.name)} <span class="proof-token-tag">${escapeHtml(st.tokenName)}</span></div>
                <div class="proof-row-meta">${escapeHtml(st.bgHex)} / ${escapeHtml(st.fgHex)} • ${st.fontSizePx}px • r=${st.radiusPx}px</div>
              </div>
              <span class="proof-badge ${pass ? 'ok' : 'err'}">${formatContrastRatio(ratioX10)} ${pass ? 'AA' : 'LOW'}</span>
            </div>
          `;
        })
        .join('')
    : '';

  const resourcesHtml = resources.length
    ? resources
        .map((res) => {
          const missing = getResourceMissingLocales(res);
          const pass = missing.length === 0;
          return `
            <div class="proof-design-row" data-proof-select="${res.id}">
              <span class="proof-swatch res">i18n</span>
              <div class="proof-design-info">
                <div class="proof-design-name">${escapeHtml(res.name)}</div>
                <div class="proof-row-meta">Locales: ${escapeHtml((res.locales || []).join(', '))} • ${(res.entries || []).length} keys</div>
              </div>
              <span class="proof-badge ${pass ? 'ok' : 'err'}">${pass ? '✓ 100%' : `${missing.length} missing`}</span>
            </div>
          `;
        })
        .join('')
    : '';

  const catalog = buildTheoremCatalog(state);
  const modes: Array<{ id: ProofVizMode; label: string; title: string }> = [
    { id: 'matrix', label: 'Matrix', title: 'All built-in theorems, rules, WCAG styles & i18n bundles' },
    { id: 'math_sheet', label: '∑ Math Sheet', title: 'Osprey-style publication Math Sheet, Gentzen/Fitch proofs, LaTeX export & live Formula Sandbox' },
    { id: 'blueprint', label: 'Blueprint', title: 'Lean Blueprint–style interactive SVG validation & dependency DAG' },
    { id: 'tree', label: 'Proof Tree', title: 'Gentzen inference-bar & Paperproof visual deduction tree' },
    { id: 'infoview', label: 'Infoview', title: 'Interactive line-by-line Lean 4 tactic & typeset MathML goal-state stepper' },
    { id: 'induction', label: 'Induction', title: 'State-space invariant safety envelope & live runtime cursor' }
  ];

  const modeTabsHtml = modes
    .map(
      (m) =>
        `<button type="button" role="tab" aria-selected="${proofVizUi.mode === m.id}" tabindex="${proofVizUi.mode === m.id ? '0' : '-1'}" class="pv-mode-tab${proofVizUi.mode === m.id ? ' active' : ''}" data-pv-mode="${m.id}" title="${escapeHtml(m.title)}">${escapeHtml(m.label)}</button>`
    )
    .join('');

  const notationModes: Array<{ id: ProofNotationMode; label: string; title: string }> = [
    { id: 'math', label: '∑ Math', title: 'Native W3C MathML typeset mathematical notation' },
    { id: 'split', label: '∑+λ Split', title: 'Typeset MathML paired with raw Lean 4 syntax' },
    { id: 'lean', label: 'λ Lean', title: 'Raw Lean 4 specification syntax' },
    { id: 'latex', label: 'TeX', title: 'Canonical LaTeX mathematical source' }
  ];

  const notationBarHtml = `
    <div class="pv-notation-bar">
      <span class="pv-notation-lbl">Notation</span>
      <div class="pv-notation-group" role="group" aria-label="Proof notation rendering mode">
        ${notationModes
          .map(
            (nm) =>
              `<button type="button" class="pv-notation-btn" data-pv-notation="${nm.id}" aria-pressed="${proofVizUi.notationMode === nm.id}" title="${escapeHtml(nm.title)}">${escapeHtml(nm.label)}</button>`
          )
          .join('')}
      </div>
    </div>
  `;

  const leanTheoremsHtml = leanTheorems.length
    ? leanTheorems
        .map((thm) => {
          const thmName = sanitizeIdent(thm.name, 'user_theorem');
          const thmErr = errorDiags.find((d) => d.nodeId === thm.id);
          const badgeCls = thmErr ? 'err' : leanProved ? 'proved' : 'ok';
          const mathFormula = thm.params ? `∀ ${thm.params}, ${thm.statement || 'True'}` : (thm.statement || 'True');
          return `
            <div class="proof-rule-card ${badgeCls}" data-proof-select="${thm.id}">
              <div class="proof-row-top">
                <code class="proof-thm-name">${escapeHtml(thmName)}</code>
                <div class="proof-rule-actions">
                  <button type="button" class="proof-mini-btn" data-proof-viz-info="${escapeHtml(thmName)}" title="Step through Lean 4 tactic proof">▶</button>
                  <button type="button" class="proof-mini-btn" data-proof-lean-node="${thm.id}" title="Jump to Lean 4 theorem">λ</button>
                  <button type="button" class="proof-mini-btn" data-proof-logic="${thm.id}" title="Open Visual Tactic Proof Builder">ƒ</button>
                  <span class="proof-badge ${badgeCls}">${thmErr ? '✗ Error' : leanProved ? '✓ Lean 4' : '✓ Ready'}</span>
                </div>
              </div>
              <div class="proof-row-meta">${escapeHtml(thm.declKind)} (${escapeHtml(thm.proofMode)})${thm.description ? ` • ${escapeHtml(thm.description)}` : ''}</div>
              ${renderFormulaBlock(mathFormula, notation, { compact: true })}
              ${thmErr ? `<div class="proof-err-note">${escapeHtml(thmErr.message)}</div>` : ''}
            </div>
          `;
        })
        .join('')
    : '';

  const templatesHtml = controlTemplates.length
    ? controlTemplates
        .map((tpl) => {
          const tplErr = errorDiags.find((d) => d.nodeId === tpl.id);
          return `
            <div class="proof-design-row" data-proof-select="${tpl.id}">
              <span class="proof-swatch res" style="background:color-mix(in srgb, var(--signal-focus) 14%, var(--bg-surface));color:var(--accent-primary-text);border-color:color-mix(in srgb, var(--signal-focus) 36%, var(--border))">TPL</span>
              <div class="proof-design-info">
                <div class="proof-design-name">${escapeHtml(tpl.name)} <span class="proof-token-tag">${escapeHtml(tpl.templateName)}</span></div>
                <div class="proof-row-meta">${(tpl.props || []).length} props • ${(tpl.parts || []).length} parts • ${(tpl.stateTriggers || []).length} triggers</div>
              </div>
              <button type="button" class="proof-mini-btn" data-proof-tpl="${tpl.id}" title="Open Visual Control Template Designer">❖</button>
              <span class="proof-badge ${tplErr ? 'err' : leanProved ? 'proved' : 'ok'}">${tplErr ? '✗ Invalid' : leanProved ? '✓ Lean 4' : '✓ Valid'}</span>
            </div>
          `;
        })
        .join('')
    : '';

  const leanDeclSummary =
    leanTypes.length + leanDefs.length + leanTactics.length > 0
      ? `<div class="proof-row-meta" style="margin-bottom:6px">Lean 4 Declarations: ${leanTypes.length} type(s) • ${leanDefs.length} def(s) • ${leanTactics.length} tactic(s)</div>`
      : '';

  const matrixBodyHtml = `
    <div class="proofs-section">
      <div class="proofs-sec-hdr">Built-In Lean 4 Theorems (${builtInTheorems.filter((t) => t.visible).length})</div>
      <div class="proofs-list">${theoremsHtml}</div>
    </div>

    ${
      leanTheorems.length || leanTypes.length || leanDefs.length || leanTactics.length
        ? `<div class="proofs-section">
            <div class="proofs-sec-hdr">Lean 4 Proofs &amp; Declarations (${leanTheorems.length} theorem${leanTheorems.length === 1 ? '' : 's'})</div>
            ${leanDeclSummary}
            <div class="proofs-list">${leanTheoremsHtml || '<div class="proof-empty">Add a <strong>Lean Theorem</strong> node to write tactic/term proofs over your Lean types &amp; defs.</div>'}</div>
          </div>`
        : ''
    }

    <div class="proofs-section">
      <div class="proofs-sec-hdr">User-Defined Verification Rules (${proofRules.length})</div>
      <div class="proofs-list">${rulesHtml}</div>
    </div>

    ${
      styles.length || resources.length || controlTemplates.length
        ? `<div class="proofs-section">
            <div class="proofs-sec-hdr">Verified Styles, Resources &amp; Templates (${styles.length + resources.length + controlTemplates.length})</div>
            <div class="proofs-list">${stylesHtml}${resourcesHtml}${templatesHtml}</div>
          </div>`
        : ''
    }
  `;

  const activeBodyHtml =
    proofVizUi.mode === 'matrix' ? matrixBodyHtml : renderProofVisualizerHtml(state, catalog);

  container.innerHTML = `
    <div class="proofs-topbar">
      ${kernelPill}
      <div class="proofs-actions">
        <button type="button" class="btn btn-sm" id="proofsAstRefactorBtn" title="Lean 4 AST Refactorings (Extract Lemma, Promote Invariant, Generalize, Harden Tactics)">🛠 Refactor</button>
        <button type="button" class="btn btn-sm btn-primary" id="proofsAddRuleBtn">+ Proof Rule</button>
        <button type="button" class="btn btn-sm btn-emerald" id="proofsRunLeanBtn">λ Prove</button>
      </div>
    </div>

    ${notationBarHtml}

    <div class="pv-mode-tabs" role="tablist" aria-label="Proof visualization mode">${modeTabsHtml}</div>

    <div role="tabpanel" aria-label="Proof visualization content">
      ${activeBodyHtml}
    </div>
  `;

  const rerender = () => {
    notifyIdeStateDirty('proof_workbench');
    renderProofsPanel(state, callbacks);
  };

  container.querySelector('#proofsAstRefactorBtn')?.addEventListener('click', () => {
    openAstRefactoringModal({ domain: 'lean4' });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-pv-notation]').forEach((btn) => {
    btn.addEventListener('click', () => {
      proofVizUi.notationMode = (btn.dataset.pvNotation as ProofNotationMode) || 'math';
      rerender();
    });
  });

  const tabBtns = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-pv-mode]'));
  tabBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      stopProofVizAutoPlay();
      proofVizUi.mode = (btn.dataset.pvMode as ProofVizMode) || 'matrix';
      rerender();
    });
    btn.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabBtns.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        stopProofVizAutoPlay();
        proofVizUi.mode = (tabBtns[nextIdx].dataset.pvMode as ProofVizMode) || 'matrix';
        rerender();
        const focused = container.querySelector<HTMLButtonElement>(`[data-pv-mode="${proofVizUi.mode}"]`);
        focused?.focus();
      }
    });
  });

  if (proofVizUi.mode === 'matrix') {
    bindMathUtilityEvents(container);
  }
  container.querySelectorAll<HTMLButtonElement>('[data-proof-viz-tree]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      stopProofVizAutoPlay();
      proofVizUi.selectedTheorem = btn.dataset.proofVizTree!;
      proofVizUi.mode = 'tree';
      rerender();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proof-viz-info]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      stopProofVizAutoPlay();
      proofVizUi.selectedTheorem = btn.dataset.proofVizInfo!;
      proofVizUi.infoviewStep = 0;
      proofVizUi.mode = 'infoview';
      rerender();
    });
  });

  if (proofVizUi.mode !== 'matrix') {
    bindProofVisualizerEvents(container, state, callbacks, rerender);
  }

  container.querySelector('#proofsAddRuleBtn')?.addEventListener('click', () => {
    callbacks.addNodeAt('proof_rule');
  });
  container.querySelector('#proofsRunLeanBtn')?.addEventListener('click', () => {
    callbacks.runLeanProof();
  });
  if (proofVizUi.mode === 'matrix') {
    container.querySelectorAll<HTMLElement>('[data-proof-select]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        const id = el.dataset.proofSelect!;
        callbacks.focusNodeEverywhere(id, { pan: true, flashPreview: true });
      });
    });
  }
  container.querySelectorAll<HTMLButtonElement>('[data-proof-lean-thm]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.jumpToCode('lean', btn.dataset.proofLeanThm!);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proof-lean-node]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.jumpToCode('lean', btn.dataset.proofLeanNode!);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proof-bp]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.toggleBreakpoint(btn.dataset.proofBp!);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proof-logic]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.openLogicEditor(btn.dataset.proofLogic!);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proof-tpl]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.openTemplateEditor(btn.dataset.proofTpl!);
    });
  });
}
