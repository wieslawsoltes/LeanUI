import {
  computeWcagContrastX10,
  escapeHtml,
  formatContrastRatio,
  getNodesByKind,
  getResourceMissingLocales,
  sanitizeIdent
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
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

  const builtInTheorems: Array<{
    name: string;
    scope: string;
    formula: string;
    ok: boolean;
    visible: boolean;
  }> = [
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
    }
  ];

  const kernelPill = leanProved
    ? `<span class="proof-kernel-pill ok">✓ Proved in Lean 4 (${state.leanProof.durationMs ?? 0}ms)</span>`
    : leanFailed
      ? `<span class="proof-kernel-pill err">✗ Lean 4 Kernel Rejected</span>`
      : state.leanProof.status === 'running'
        ? `<span class="proof-kernel-pill run">⟳ Verifying…</span>`
        : `<span class="proof-kernel-pill idle">Static Verified • Click Prove</span>`;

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
              <button type="button" class="proof-mini-btn" data-proof-viz-tree="${escapeHtml(t.name)}" title="Visualize deduction tree (Paperproof style)">◫</button>
              <button type="button" class="proof-mini-btn" data-proof-viz-info="${escapeHtml(t.name)}" title="Step through tactic goals (Lean Infoview)">▶</button>
              <button type="button" class="proof-mini-btn" data-proof-lean-thm="${escapeHtml(t.name)}" title="Jump to theorem in Lean 4 spec">λ</button>
              <span class="proof-badge ${badgeCls}">${badgeTxt}</span>
            </div>
          </div>
          <div class="proof-row-meta">${escapeHtml(t.scope)}</div>
          <code class="proof-formula">${escapeHtml(t.formula)}</code>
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
              <code class="proof-formula">${escapeHtml(rule.preconditionExpr || 'true')}  ⟹  ${escapeHtml(rule.expr || 'true')}</code>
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
    { id: 'blueprint', label: 'Blueprint', title: 'Lean Blueprint–style interactive SVG validation & dependency DAG' },
    { id: 'tree', label: 'Proof Tree', title: 'Paperproof-style visual deduction tree (Hypotheses → Tactics → QED)' },
    { id: 'infoview', label: 'Infoview', title: 'Interactive line-by-line Lean 4 tactic & goal-state stepper' },
    { id: 'induction', label: 'Induction', title: 'State-space invariant safety envelope & live runtime cursor' }
  ];

  const modeTabsHtml = modes
    .map(
      (m) =>
        `<button type="button" class="pv-mode-tab${proofVizUi.mode === m.id ? ' active' : ''}" data-pv-mode="${m.id}" title="${escapeHtml(m.title)}">${escapeHtml(m.label)}</button>`
    )
    .join('');

  const matrixBodyHtml = `
    <div class="proofs-section">
      <div class="proofs-sec-hdr">Built-In Lean 4 Theorems (${builtInTheorems.filter((t) => t.visible).length})</div>
      <div class="proofs-list">${theoremsHtml}</div>
    </div>

    <div class="proofs-section">
      <div class="proofs-sec-hdr">User-Defined Verification Rules (${proofRules.length})</div>
      <div class="proofs-list">${rulesHtml}</div>
    </div>

    ${
      styles.length || resources.length
        ? `<div class="proofs-section">
            <div class="proofs-sec-hdr">Verified Styles &amp; Resources (${styles.length + resources.length})</div>
            <div class="proofs-list">${stylesHtml}${resourcesHtml}</div>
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
        <button type="button" class="btn btn-sm btn-primary" id="proofsAddRuleBtn">+ Proof Rule</button>
        <button type="button" class="btn btn-sm btn-emerald" id="proofsRunLeanBtn">λ Prove</button>
      </div>
    </div>

    <div class="pv-mode-tabs" role="tablist" aria-label="Proof visualization mode">${modeTabsHtml}</div>

    ${activeBodyHtml}
  `;

  const rerender = () => renderProofsPanel(state, callbacks);

  container.querySelectorAll<HTMLButtonElement>('[data-pv-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopProofVizAutoPlay();
      proofVizUi.mode = (btn.dataset.pvMode as ProofVizMode) || 'matrix';
      rerender();
    });
  });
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
  container.querySelectorAll<HTMLElement>('[data-proof-select]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const id = el.dataset.proofSelect!;
      callbacks.focusNodeEverywhere(id, { pan: true, flashPreview: true });
    });
  });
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
}
