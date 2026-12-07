import {
  computeWcagContrastX10,
  escapeHtml,
  evaluateFullEnv,
  formatContrastRatio,
  getIncomingEdge,
  getNodeById,
  getNodesByKind,
  getResourceMissingLocales,
  renderGentzenTreeHtml,
  renderResponsiveMathHtml,
  renderStackedDeductionHtml,
  sanitizeIdent,
  toPascalCase,
  type DataSourceNode,
  type GentzenNode,
  type GraphNode,
  type ProofNotationMode,
  type ProofPresentationStyle,
  type ProofRuleNode
} from '@leanui/core';
import type { StudioCallbacks, StudioState } from '../state.js';
import {
  bindMathSheetEvents,
  bindMathUtilityEvents,
  formatProseWithCode,
  renderFormulaBlock,
  renderInlineNotation,
  renderMathSheetView
} from './math-render-helpers.js';

export type ProofVizMode = 'matrix' | 'math_sheet' | 'blueprint' | 'tree' | 'infoview' | 'induction';

export interface ProofTheoremDescriptor {
  name: string;
  label: string;
  scope: string;
  formula: string;
  ok: boolean;
  proved: boolean;
  tier: 'static' | 'base' | 'inductive' | 'kernel';
  deps: string[];
  explainer: string;
  nodeId?: string;
}

export interface ProofVizUiState {
  mode: ProofVizMode;
  notationMode: ProofNotationMode;
  proofStyle: ProofPresentationStyle;
  treeStyle: 'stacked' | 'gentzen' | 'paperproof';
  blueprintView: 'auto' | 'pipeline' | 'dag';
  sandboxExpr: string;
  selectedTheorem: string;
  infoviewStep: number;
  selectedBlueprintId: string;
  autoPlayTimer: number | null;
}

export const proofVizUi: ProofVizUiState = {
  mode: 'matrix',
  notationMode: 'math',
  proofStyle: 'stacked',
  treeStyle: 'stacked',
  blueprintView: 'auto',
  sandboxExpr: '∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)',
  selectedTheorem: 'step_preserves_inv',
  infoviewStep: 0,
  selectedBlueprintId: 'step_preserves_inv',
  autoPlayTimer: null
};

export function stopProofVizAutoPlay(): void {
  if (proofVizUi.autoPlayTimer !== null) {
    window.clearInterval(proofVizUi.autoPlayTimer);
    proofVizUi.autoPlayTimer = null;
  }
}

interface TacticStep {
  lineNumber: number;
  code: string;
  tacticTag: string;
  hypotheses: Array<{ name: string; type: string; added?: boolean }>;
  goals: Array<{ label: string; expr: string; status: 'open' | 'closed' | 'failed'; changed?: boolean }>;
  explanation: string;
}

interface ProofTreeBranch {
  label: string;
  hypothesis?: string;
  transform: string;
  goal: string;
  tactic: string;
  ok: boolean;
  detail?: string;
  nodeId?: string;
}

interface ProofTreeModel {
  theoremName: string;
  subtitle: string;
  conclusion: string;
  hypotheses: Array<{ name: string; type: string }>;
  rootTactic: string;
  branches: ProofTreeBranch[];
  ok: boolean;
  proved: boolean;
  explainer: string;
}

/** Extract the exact generated Lean 4 proof lines for a theorem name. */
export function extractLeanTheoremLines(
  leanCode: string,
  theoremName: string
): { startLine: number; header: string; tacticLines: Array<{ line: number; text: string }> } {
  const lines = leanCode.split('\n');
  const bare = theoremName.includes('.') ? theoremName.split('.').pop()! : theoremName;
  const rx = new RegExp(`^\\s*theorem\\s+${bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  let startIdx = lines.findIndex((l) => rx.test(l));
  if (startIdx < 0) {
    // Fallback for uiSpec.reachable_preserves_inv -> def uiSpec
    startIdx = lines.findIndex((l) => l.includes(bare));
  }
  if (startIdx < 0) {
    return { startLine: 1, header: `theorem ${theoremName}`, tacticLines: [] };
  }

  let endIdx = startIdx + 1;
  while (endIdx < lines.length) {
    const t = lines[endIdx].trim();
    if (
      t === '' ||
      t.startsWith('theorem ') ||
      t.startsWith('def ') ||
      t.startsWith('structure ') ||
      t.startsWith('inductive ') ||
      t.startsWith('/-!') ||
      t.startsWith('end ') ||
      t.startsWith('#eval')
    ) {
      if (endIdx > startIdx + 1) break;
    }
    endIdx++;
  }

  const block = lines.slice(startIdx, endIdx);
  const byIdx = block.findIndex((l) => l.includes(':= by') || l.includes(':='));
  const headerLines = byIdx >= 0 ? block.slice(0, byIdx + 1) : [block[0]];
  const bodyLines = byIdx >= 0 ? block.slice(byIdx + 1) : [];
  const tacticLines: Array<{ line: number; text: string }> = [];

  if (byIdx >= 0 && !block[byIdx].trim().endsWith(':= by')) {
    const afterAssign = block[byIdx].split(':=')[1]?.trim();
    if (afterAssign && afterAssign !== 'by') {
      tacticLines.push({ line: startIdx + byIdx + 1, text: afterAssign });
    }
  }
  bodyLines.forEach((raw, offset) => {
    const text = raw.trim();
    if (text && !text.startsWith('--')) {
      tacticLines.push({ line: startIdx + (byIdx >= 0 ? byIdx + 1 : 1) + offset + 1, text });
    }
  });

  return {
    startLine: startIdx + 1,
    header: headerLines.map((l) => l.trim()).join(' '),
    tacticLines
  };
}

/** Collect all Action & Setter branch names present in the current SpecGraph. */
function getActionBranches(state: StudioState): Array<{ name: string; kind: 'action' | 'setter'; detail: string; nodeId: string }> {
  const branches: Array<{ name: string; kind: 'action' | 'setter'; detail: string; nodeId: string }> = [];
  const actions = getNodesByKind(state.nodes, 'action');
  actions.forEach((a) => {
    branches.push({
      name: `.${toPascalCase(a.name)}`,
      kind: 'action',
      detail: a.expr || 'no-op',
      nodeId: a.id
    });
  });

  // Collect input/slider/select/toggle/textarea state setters
  const seenSetters = new Set<string>();
  const setterKinds = new Set(['input', 'slider', 'textarea', 'select', 'toggle']);
  state.nodes.forEach((n) => {
    if (!setterKinds.has(n.kind)) return;
    const portId = n.kind === 'toggle' ? 'checked' : 'value';
    const edge = getIncomingEdge(state.edges, n.id, portId);
    const src = edge ? getNodeById(state.nodes, edge.fromNode) : null;
    if (src && src.kind === 'state' && !seenSetters.has(src.name)) {
      seenSetters.add(src.name);
      const setterName = `.set${toPascalCase(src.name)} val`;
      const detail =
        n.kind === 'slider'
          ? `${src.name} := Nat.max ${n.min} (Nat.min ${n.max} val)`
          : `${src.name} := val`;
      branches.push({ name: setterName, kind: 'setter', detail, nodeId: n.id });
    }
  });

  if (branches.length === 0) {
    branches.push({ name: '.noop', kind: 'action', detail: 's (unchanged)', nodeId: '' });
  }
  return branches;
}

/** Build the ordered Blueprint DAG descriptors for the active specification. */
export function buildTheoremCatalog(state: StudioState): ProofTheoremDescriptor[] {
  const invariants = getNodesByKind(state.nodes, 'invariant');
  const proofRules = getNodesByKind(state.nodes, 'proof_rule');
  const leanTheorems = getNodesByKind(state.nodes, 'lean_theorem');
  const controlTemplates = getNodesByKind(state.nodes, 'control_template');
  const styles = getNodesByKind(state.nodes, 'style');
  const resources = getNodesByKind(state.nodes, 'resource');
  const dataSources = getNodesByKind(state.nodes, 'datasource');
  const dataQueries = getNodesByKind(state.nodes, 'data_query');
  const hasForeignKeys = dataSources.some((ds) => ds.schema.some((f) => Boolean(f.foreignKey?.targetSource)));
  const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
  const leanProved = state.leanProof.status === 'proved' && state.leanProof.lastProvedCode === state.generatedLean;
  const hasErr = (prefixes: string[]) => errorDiags.some((d) => prefixes.some((p) => d.code.startsWith(p)));

  const invExprSummary = invariants.length ? invariants.map((i) => i.expr).join(' ∧ ') : 'True';

  const list: ProofTheoremDescriptor[] = [
    {
      name: 'graph_ir_well_formed',
      label: 'graph_ir_well_formed',
      scope: 'Self-Verifying SSA GraphIR · 7/7 Structural Checks',
      formula: `∀ g : GraphIR, Acyclic(g) ∧ PortTypesSound(g) ∧ SSAConsistent(g) ∧ AtomicBacked(g)`,
      ok: !hasErr(['GRAPH_IR', 'WIRE', 'PORT']),
      proved: leanProved && !hasErr(['GRAPH_IR', 'WIRE', 'PORT']),
      tier: 'base',
      deps: ['static_types'],
      explainer:
        'Lowers the active SpecGraph into canonical typed SSA GraphIR and proves all 7 structural obligations: DAG acyclicity, topological rank soundness, wire port-type witnesses, SSA single-assignment, allocation ledger safety, pure/effect barrier isolation, and stack/WCET budget bounds.'
    },
    {
      name: 'init_preserves_inv',
      label: 'init_preserves_inv',
      scope: 'Base Case · Init Safety',
      formula: invariants.length ? `Invariant initState  (${invExprSummary})` : `Invariant initState  (True)`,
      ok: !hasErr(['PROOF001', 'INIT']),
      proved: leanProved && !hasErr(['PROOF001', 'INIT']),
      tier: 'base',
      deps: ['static_types', 'static_inv'],
      explainer:
        'Proves the mathematical induction BASE CASE: the initial ViewModel state `initState` satisfies every declared Invariant before any user interaction occurs.'
    },
    {
      name: 'step_preserves_inv',
      label: 'step_preserves_inv',
      scope: 'Inductive Step · Actions & Setters',
      formula: `∀ s a, Invariant s → Invariant (update s a)`,
      ok: !hasErr(['PROOF002', 'PROOF003', 'EXPR']),
      proved: leanProved && !hasErr(['PROOF002', 'PROOF003', 'EXPR']),
      tier: 'base',
      deps: ['static_types', 'static_inv'],
      explainer:
        'Proves the INDUCTIVE STEP by exhaustive case-split over every Action & Input setter: assuming `Invariant s` holds before a transition, `Invariant (update s a)` holds afterward for ALL possible values of `s`.'
    },
    {
      name: 'uiSpec.reachable_preserves_inv',
      label: 'reachable_preserves_inv',
      scope: 'Universal Trace Safety (∞ sequences)',
      formula: `∀ trace : List Action, Invariant (runActions initState trace)`,
      ok: !hasErr(['PROOF']),
      proved: leanProved && !hasErr(['PROOF']),
      tier: 'inductive',
      deps: ['init_preserves_inv', 'step_preserves_inv'],
      explainer:
        'Combines `init_preserves_inv` + `step_preserves_inv` by structural induction on `trace : List Action` to guarantee NO sequence of clicks, drags, or inputs of ANY length can ever violate the Invariant.'
    },
    {
      name: 'view_well_formed',
      label: 'view_well_formed',
      scope: 'View A11y, Slider & Scroll Bounds',
      formula: `∀ s, Invariant s → VNode.wellFormed s rootView`,
      ok: !hasErr(['A11Y', 'VIEW']),
      proved: leanProved && !hasErr(['A11Y', 'VIEW']),
      tier: 'base',
      deps: ['static_types', 'static_domain'],
      explainer:
        'Recursively verifies the entire View AST: every Image/Avatar has non-empty `alt`, every Slider satisfies `min < max` and `min ≤ value s ≤ max`, every ScrollView has `maxHeightPx ≥ 80`, and all controls carry labels.'
    },
    {
      name: 'reachable_view_well_formed',
      label: 'reachable_view_well_formed',
      scope: 'Always-Valid Rendered UI',
      formula: `∀ trace, VNode.wellFormed (runActions initState trace) rootView`,
      ok: !hasErr(['A11Y', 'VIEW', 'PROOF']),
      proved: leanProved && !hasErr(['A11Y', 'VIEW', 'PROOF']),
      tier: 'inductive',
      deps: ['uiSpec.reachable_preserves_inv', 'view_well_formed'],
      explainer:
        'Lifts `view_well_formed` across `reachable_preserves_inv`: guarantees that the UI rendered at EVERY reachable point in time remains structurally sound and accessible.'
    },
    {
      name: 'update_deterministic',
      label: 'update_deterministic',
      scope: 'Pure Reducer Determinism',
      formula: `∀ s a s₁ s₂, update s a = s₁ → update s a = s₂ → s₁ = s₂`,
      ok: true,
      proved: leanProved,
      tier: 'base',
      deps: ['static_types'],
      explainer:
        'Proves that `update` is a pure mathematical function with zero hidden side effects — identical state + action always produces an identical next state (enabling exact Time-Travel replay).'
    }
  ];

  if (styles.length > 0) {
    list.push({
      name: 'styles_wcag_aa',
      label: 'styles_wcag_aa',
      scope: 'WCAG AA Luminance Contrast',
      formula: `StyleBindingsValid styleSheet usedStyleTokens`,
      ok: !hasErr(['STYLE']),
      proved: leanProved && !hasErr(['STYLE']),
      tier: 'base',
      deps: ['static_domain'],
      explainer:
        'Uses Lean 4 `decide` over exact integer-scaled sRGB relative luminance ratios (`contrastX10 ≥ minContrastX10`) and checks every View `style` token resolves in `styleSheet`.'
    });
  }
  if (resources.length > 0) {
    list.push({
      name: 'resources_resolved',
      label: 'resources_resolved',
      scope: 'i18n 100% Locale Coverage',
      formula: `ResourceBundleValid locales entries usedKeys`,
      ok: !hasErr(['RES']),
      proved: leanProved && !hasErr(['RES']),
      tier: 'base',
      deps: ['static_domain'],
      explainer:
        'Mechanically verifies via `decide` that every declared locale has a non-empty translation for every key and every View `resourceKey` exists in the bundle.'
    });
  }
  if (dataSources.length > 0) {
    list.push({
      name: 'data_sources_valid',
      label: 'data_sources_valid',
      scope: 'DataSource Schemas, URLs & PKs',
      formula: `DataSourcesValid dataSources`,
      ok: !hasErr(['DATA001', 'DATA002', 'DATA003']),
      proved: leanProved && !hasErr(['DATA001', 'DATA002', 'DATA003']),
      tier: 'base',
      deps: ['static_domain'],
      explainer:
        'Proves every wired DataSource (Hacker News, REST, GraphQL, Firebase, MS Access, SQL, Local File) has a non-empty typed schema, valid endpoint, and valid Primary Key column.'
    });
  }
  if (hasForeignKeys) {
    list.push({
      name: 'foreign_keys_valid',
      label: 'foreign_keys_valid',
      scope: 'Relational FK Referential Integrity',
      formula: `ForeignKeysValid foreignKeyChecks`,
      ok: !hasErr(['DATA004']),
      proved: leanProved && !hasErr(['DATA004']),
      tier: 'base',
      deps: ['data_sources_valid'],
      explainer:
        'Proves MS Access / SQL relational integrity: every child foreign-key value (e.g. `orders.customerId`) exists in its parent table primary-key column (`customers.id`).'
    });
  }
  if (dataQueries.length > 0) {
    list.push({
      name: 'data_queries_valid',
      label: 'data_queries_valid',
      scope: 'JOIN & Query Column Soundness',
      formula: `DataQueriesValid dataQueries`,
      ok: !hasErr(['DATA005']),
      proved: leanProved && !hasErr(['DATA005']),
      tier: 'base',
      deps: ['data_sources_valid'],
      explainer:
        'Proves every declarative `DataQuery` (`WHERE`, `JOIN`, `ORDER BY`, `searchField`, `SUM`) references only valid columns in the effective joined table schema.'
    });
  }

  if (controlTemplates.length > 0) {
    list.push({
      name: 'control_templates_valid',
      label: 'control_templates_valid',
      scope: 'Templated Controls Props & Resources',
      formula: `ControlTemplatesValid controlTemplates`,
      ok: !hasErr(['TPL']),
      proved: leanProved && !hasErr(['TPL']),
      tier: 'base',
      deps: ['static_domain'],
      explainer:
        'Proves via Lean 4 `decide` that every `ControlTemplate` has at least one visual part, every `{tpl:prop}` is declared, and every `{res:key}` resolves in the wired Resource Dictionary.'
    });
  }

  leanTheorems.forEach((thm) => {
    const thmName = sanitizeIdent(thm.name, 'user_theorem');
    const thmErr = errorDiags.find((d) => d.nodeId === thm.id);
    list.push({
      name: thmName,
      label: thmName,
      scope: `Lean 4 ${thm.declKind} (${thm.proofMode})`,
      formula: `${thm.params ? `${thm.params} → ` : ''}${thm.statement || 'True'}`,
      ok: !thmErr,
      proved: leanProved && !thmErr,
      tier: 'base',
      deps: ['static_types'],
      explainer:
        thm.description ||
        `User-authored Lean 4 ${thm.declKind} verified directly by the Lean 4 kernel alongside the app specification.`,
      nodeId: thm.id
    });
  });

  proofRules.forEach((rule: ProofRuleNode) => {
    const thmName = `rule_${sanitizeIdent(rule.name, 'userRule')}`;
    const ruleErr = errorDiags.find((d) => d.nodeId === rule.id);
    list.push({
      name: thmName,
      label: thmName,
      scope:
        rule.ruleKind === 'transition'
          ? `User HoareTriple (.${rule.targetActionName || '?'})`
          : rule.ruleKind === 'reachability'
            ? 'User ReachableGoal'
            : 'User ViewConstraint',
      formula: `${rule.preconditionExpr || 'true'} ⟹ ${rule.expr || 'true'}`,
      ok: !ruleErr,
      proved: leanProved && !ruleErr,
      tier: 'inductive',
      deps: [rule.ruleKind === 'transition' ? 'step_preserves_inv' : 'uiSpec.reachable_preserves_inv'],
      explainer:
        rule.description ||
        `User-defined formal proof rule verified by Lean 4 under the ViewModel invariant (${rule.ruleKind}).`,
      nodeId: rule.id
    });
  });

  return list;
}

/** Build Paperproof-style nested visual proof tree for the selected theorem. */
function buildProofTreeModel(state: StudioState, thm: ProofTheoremDescriptor): ProofTreeModel {
  const invariants = getNodesByKind(state.nodes, 'invariant');
  const styles = getNodesByKind(state.nodes, 'style');
  const resources = getNodesByKind(state.nodes, 'resource');
  const dataSources = getNodesByKind(state.nodes, 'datasource');
  const dataQueries = getNodesByKind(state.nodes, 'data_query');
  const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
  const invStr = invariants.length ? invariants.map((i) => i.expr).join(' ∧ ') : 'True';

  if (thm.name === 'init_preserves_inv') {
    const states = getNodesByKind(state.nodes, 'state');
    const initAssigns = states.slice(0, 6).map((s) => `${s.name} := ${s.initValue}`).join(', ');
    const branches: ProofTreeBranch[] = invariants.length
      ? invariants.map((inv) => {
          const err = errorDiags.find((d) => d.nodeId === inv.id && d.code.startsWith('PROOF001'));
          return {
            label: `Conjunct: ${inv.name}`,
            transform: `initState = { ${initAssigns || '…'} }`,
            goal: `⊢ ${inv.expr} [at initState]`,
            tactic: 'simp [Invariant, initState]; omega / decide',
            ok: !err,
            detail: err?.message,
            nodeId: inv.id
          };
        })
      : [
          {
            label: 'Trivial Base Case',
            transform: 'No invariants declared',
            goal: '⊢ True',
            tactic: 'trivial',
            ok: true
          }
        ];
    return {
      theoremName: thm.name,
      subtitle: 'Induction Base Case — Concrete Initial State Evaluation',
      conclusion: 'Invariant initState',
      hypotheses: [{ name: 'initState', type: `ViewModel := { ${initAssigns || 'default'} }` }],
      rootTactic: 'unfold Invariant initState',
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'step_preserves_inv') {
    const actBranches = getActionBranches(state);
    const branches: ProofTreeBranch[] = actBranches.map((ab) => {
      const err = errorDiags.find(
        (d) =>
          (d.nodeId === ab.nodeId || d.message.includes(ab.name.replace(/^\./, ''))) &&
          (d.code.startsWith('PROOF002') || d.code.startsWith('PROOF003'))
      );
      return {
        label: `case ${ab.name}`,
        hypothesis: `hInv : ${invStr}`,
        transform: `update s (${ab.name}) ⇒ ${ab.detail}`,
        goal: `⊢ Invariant (update s ${ab.name})`,
        tactic: invariants.length > 1 ? 'simp [update, Invariant]; apply And.intro <;> omega' : 'simp [update, Invariant]; omega',
        ok: !err,
        detail: err?.message,
        nodeId: ab.nodeId || undefined
      };
    });
    return {
      theoremName: thm.name,
      subtitle: 'Induction Step — Exhaustive Case Split over All Actions & Input Setters',
      conclusion: '∀ (s : ViewModel) (a : Action), Invariant s → Invariant (update s a)',
      hypotheses: [
        { name: 's', type: 'ViewModel (arbitrary state)' },
        { name: 'a', type: 'Action (arbitrary event)' },
        { name: 'hInv', type: `Invariant s  (${invStr})` }
      ],
      rootTactic: `intro s a hInv; cases a  (${branches.length} branches)`,
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'uiSpec.reachable_preserves_inv') {
    return {
      theoremName: thm.name,
      subtitle: 'Structural Induction over Arbitrary Action Traces (List Action)',
      conclusion: '∀ trace : List Action, Invariant (runActions initState trace)',
      hypotheses: [
        { name: 'init_preserves_inv', type: 'Invariant initState' },
        { name: 'step_preserves_inv', type: '∀ s a, Invariant s → Invariant (update s a)' }
      ],
      rootTactic: 'induction trace with | nil => … | cons a rest ih => …',
      branches: [
        {
          label: 'Base: trace = []',
          transform: 'runActions initState [] = initState',
          goal: '⊢ Invariant initState',
          tactic: 'exact init_preserves_inv',
          ok: !errorDiags.some((d) => d.code.startsWith('PROOF001'))
        },
        {
          label: 'Step: trace = a :: rest',
          hypothesis: 'ih : Invariant (runActions initState rest)',
          transform: 'sₙ₊₁ = update sₙ a',
          goal: '⊢ Invariant (update sₙ a)',
          tactic: 'exact step_preserves_inv sₙ a ih',
          ok: !errorDiags.some((d) => d.code.startsWith('PROOF002') || d.code.startsWith('PROOF003'))
        }
      ],
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'view_well_formed' || thm.name === 'reachable_view_well_formed') {
    const viewNodes = state.nodes.filter((n) => n.category === 'view');
    const checks: ProofTreeBranch[] = [];
    viewNodes.forEach((v) => {
      const err = errorDiags.find((d) => d.nodeId === v.id && (d.code.startsWith('A11Y') || d.code.startsWith('VIEW')));
      if (v.kind === 'slider') {
        checks.push({
          label: `Slider · ${v.name}`,
          transform: `bounds [${v.min}, ${v.max}]`,
          goal: `⊢ "${v.label}".length > 0 ∧ ${v.min} < ${v.max} ∧ ${v.min} ≤ val s ≤ ${v.max}`,
          tactic: 'simp [VNode.wellFormed]; omega',
          ok: !err,
          detail: err?.message,
          nodeId: v.id
        });
      } else if (v.kind === 'scroll') {
        checks.push({
          label: `ScrollView · ${v.name}`,
          transform: `${v.direction} · maxHeight ${v.maxHeightPx}px`,
          goal: `⊢ ${v.maxHeightPx} ≥ 80 ∧ children.wellFormed`,
          tactic: 'decide / omega',
          ok: !err,
          detail: err?.message,
          nodeId: v.id
        });
      } else if (v.kind === 'image' || v.kind === 'avatar') {
        checks.push({
          label: `${v.kind} · ${v.name}`,
          transform: `alt = "${v.alt || ''}"`,
          goal: `⊢ alt.length > 0${v.kind === 'avatar' ? ` ∧ ${v.sizePx} ≥ 16` : ''}`,
          tactic: 'decide',
          ok: !err,
          detail: err?.message,
          nodeId: v.id
        });
      } else if (v.kind === 'table') {
        checks.push({
          label: `Table · ${v.name}`,
          transform: `${v.columns.length} columns`,
          goal: `⊢ headers.length > 0 (${v.columns.length} > 0)`,
          tactic: 'decide',
          ok: !err,
          detail: err?.message,
          nodeId: v.id
        });
      } else if (v.kind === 'navbar') {
        checks.push({
          label: `Navbar · ${v.name}`,
          transform: `brand "${v.brand}" · ${v.links.length} links`,
          goal: `⊢ brand.length > 0 ∧ links.length > 0`,
          tactic: 'decide',
          ok: !err,
          detail: err?.message,
          nodeId: v.id
        });
      } else if ('label' in v && v.kind !== 'divider') {
        checks.push({
          label: `${v.kind} · ${v.name}`,
          transform: `label = "${v.label || ''}"`,
          goal: `⊢ label.length > 0`,
          tactic: 'decide',
          ok: !err,
          detail: err?.message,
          nodeId: v.id
        });
      }
    });
    return {
      theoremName: thm.name,
      subtitle: 'Recursive AST Structural & Accessibility Well-Formedness Proof',
      conclusion: thm.formula,
      hypotheses: [
        { name: 's', type: 'ViewModel' },
        { name: 'hInv', type: `Invariant s  (${invStr})` }
      ],
      rootTactic: `simp only [rootView, VNode.wellFormed, VNode.listWellFormed] (${checks.length} obligations)`,
      branches: checks.slice(0, 12),
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'styles_wcag_aa') {
    const branches: ProofTreeBranch[] = styles.map((st) => {
      const ratioX10 = computeWcagContrastX10(st.fgHex, st.bgHex);
      const minX10 = st.minContrastX10 || 45;
      const ok = ratioX10 >= minX10 && st.fontSizePx >= 10;
      return {
        label: `Token: ${st.tokenName}`,
        transform: `fg ${st.fgHex} on bg ${st.bgHex}`,
        goal: `⊢ ${ratioX10} ≥ ${minX10} (${formatContrastRatio(ratioX10)} ≥ ${(minX10 / 10).toFixed(1)}:1)`,
        tactic: 'decide',
        ok,
        nodeId: st.id
      };
    });
    return {
      theoremName: thm.name,
      subtitle: 'Decidable WCAG 2.1 Contrast & Style Token Binding Proof',
      conclusion: 'StyleBindingsValid styleSheet usedStyleTokens',
      hypotheses: [{ name: 'styleSheet', type: `List StyleTokenSpec (${styles.length} tokens)` }],
      rootTactic: 'decide  (kernel evaluates exact integer luminance contrast)',
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'resources_resolved') {
    const branches: ProofTreeBranch[] = resources.map((r) => {
      const missing = getResourceMissingLocales(r);
      return {
        label: `Bundle: ${r.name}`,
        transform: `locales [${r.locales.join(', ')}] × ${r.entries.length} keys`,
        goal: `⊢ ∀ loc ∈ locales, ∀ key ∈ entries, entry[loc] ≠ ""`,
        tactic: 'decide',
        ok: missing.length === 0,
        detail: missing.length ? `Missing: ${missing.slice(0, 3).join(', ')}` : undefined,
        nodeId: r.id
      };
    });
    return {
      theoremName: thm.name,
      subtitle: 'Decidable Multi-Locale i18n Completeness Proof',
      conclusion: 'ResourceBundleValid locales entries usedKeys',
      hypotheses: [{ name: 'resourceBundle', type: `${resources.length} bundle(s)` }],
      rootTactic: 'decide',
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'data_sources_valid') {
    const branches: ProofTreeBranch[] = dataSources.map((ds: DataSourceNode) => {
      const err = errorDiags.find((d) => d.nodeId === ds.id && d.code.startsWith('DATA'));
      return {
        label: `${ds.provider.toUpperCase()} · ${ds.name}`,
        transform: `${ds.schema.length} cols · PK: ${ds.primaryKeyField || 'none'}`,
        goal: `⊢ nonEmpty(endpoint) ∧ !columns.isEmpty ∧ PK ∈ columns`,
        tactic: 'decide',
        ok: !err,
        detail: err?.message,
        nodeId: ds.id
      };
    });
    return {
      theoremName: thm.name,
      subtitle: 'Data Connector Schema, Endpoint & Primary Key Proof',
      conclusion: 'DataSourcesValid dataSources',
      hypotheses: [{ name: 'dataSources', type: `List DataSourceSpec (${dataSources.length} sources)` }],
      rootTactic: 'decide',
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'foreign_keys_valid') {
    const branches: ProofTreeBranch[] = [];
    dataSources.forEach((ds) => {
      ds.schema.forEach((f) => {
        if (!f.foreignKey?.targetSource) return;
        const err = errorDiags.find((d) => d.nodeId === ds.id && d.code === 'DATA004');
        branches.push({
          label: `FK ${ds.name}.${f.name} → ${f.foreignKey.targetSource}.${f.foreignKey.targetField}`,
          transform: `${ds.seedRows.length} child row(s) checked against parent PKs`,
          goal: `⊢ ∀ k ∈ childKeys, k ∈ parentKeys`,
          tactic: 'decide',
          ok: !err,
          detail: err?.message,
          nodeId: ds.id
        });
      });
    });
    return {
      theoremName: thm.name,
      subtitle: 'MS Access / SQL Foreign Key Referential Integrity Proof',
      conclusion: 'ForeignKeysValid foreignKeyChecks',
      hypotheses: [{ name: 'foreignKeyChecks', type: `List ForeignKeyCheckSpec (${branches.length} FKs)` }],
      rootTactic: 'decide',
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  if (thm.name === 'data_queries_valid') {
    const branches: ProofTreeBranch[] = dataQueries.map((dq) => {
      const err = errorDiags.find((d) => d.nodeId === dq.id && d.code === 'DATA005');
      return {
        label: `Query · ${dq.name}`,
        transform: `${dq.joinType && dq.joinType !== 'none' ? `${dq.joinType.toUpperCase()} JOIN` : 'SELECT'} · WHERE ${dq.whereExpr || 'true'}`,
        goal: `⊢ usedColumns ⊆ effectiveSchema`,
        tactic: 'decide',
        ok: !err,
        detail: err?.message,
        nodeId: dq.id
      };
    });
    return {
      theoremName: thm.name,
      subtitle: 'Declarative Query & Relational JOIN Schema Proof',
      conclusion: 'DataQueriesValid dataQueries',
      hypotheses: [{ name: 'dataQueries', type: `List DataQuerySpec (${dataQueries.length} queries)` }],
      rootTactic: 'decide',
      branches,
      ok: thm.ok,
      proved: thm.proved,
      explainer: thm.explainer
    };
  }

  // Generic / User ProofRule / update_deterministic
  return {
    theoremName: thm.name,
    subtitle: thm.scope,
    conclusion: thm.formula,
    hypotheses: [{ name: 'hInv', type: `Invariant s  (${invStr})` }],
    rootTactic: thm.name === 'update_deterministic' ? 'exact uiSpec.update_deterministic' : 'intro s hInv hPre; simp; omega',
    branches: [
      {
        label: thm.label,
        transform: thm.scope,
        goal: `⊢ ${thm.formula}`,
        tactic: thm.name === 'update_deterministic' ? 'rw [← h₁, ← h₂]' : 'simp; omega / decide',
        ok: thm.ok,
        nodeId: thm.nodeId
      }
    ],
    ok: thm.ok,
    proved: thm.proved,
    explainer: thm.explainer
  };
}

/** Synthesize line-by-line Lean 4 Infoview tactic states from the real generated Lean proof. */
function buildInfoviewSteps(state: StudioState, thm: ProofTheoremDescriptor): TacticStep[] {
  const extracted = extractLeanTheoremLines(state.generatedLean, thm.name);
  const invariants = getNodesByKind(state.nodes, 'invariant');
  const invStr = invariants.length ? invariants.map((i) => i.expr).join(' ∧ ') : 'True';
  const branches = getActionBranches(state);

  const steps: TacticStep[] = [];
  let hyps: Array<{ name: string; type: string; added?: boolean }> = [];
  let goals: Array<{ label: string; expr: string; status: 'open' | 'closed' | 'failed'; changed?: boolean }> = [
    { label: 'Main Goal', expr: thm.formula, status: 'open' }
  ];

  // Step 0: Initial theorem obligation (before tactics execute)
  steps.push({
    lineNumber: extracted.startLine,
    code: extracted.header,
    tacticTag: 'Theorem Statement',
    hypotheses: [],
    goals: [{ label: 'Initial Obligation', expr: thm.formula, status: 'open', changed: true }],
    explanation: `Lean 4 opens a proof obligation for \`${thm.name}\`. The kernel requires every subgoal below \`⊢\` to be reduced to 0 goals with zero \`sorry\` placeholders.`
  });

  const rawLines =
    extracted.tacticLines.length > 0
      ? extracted.tacticLines
      : [{ line: extracted.startLine + 1, text: 'decide' }];

  rawLines.forEach((tl, idx) => {
    const code = tl.text;
    const isLast = idx === rawLines.length - 1;
    // Clear previous `added`/`changed` flags
    hyps = hyps.map((h) => ({ ...h, added: false }));
    goals = goals.map((g) => ({ ...g, changed: false }));

    let tacticTag = 'Tactic';
    let explanation = 'Applies a verified Lean 4 kernel transformation to simplify or close the active proof goal.';

    if (code.startsWith('intro')) {
      tacticTag = 'Introduction';
      const names = code.replace(/^intro\s+/, '').split(/\s+/).filter(Boolean);
      names.forEach((n) => {
        const typ =
          n === 's' ? 'ViewModel' : n === 'a' ? 'Action' : n.toLowerCase().includes('inv') ? `Invariant s (${invStr})` : n.toLowerCase().includes('pre') ? 'Precondition s' : 'Term';
        hyps.push({ name: n, type: typ, added: true });
      });
      goals = [
        {
          label: 'Body Goal',
          expr: thm.name === 'step_preserves_inv' ? `Invariant (update s a)` : thm.name === 'view_well_formed' ? `VNode.wellFormed s rootView` : thm.formula.replace(/^∀[^,]+,\s*/, ''),
          status: 'open',
          changed: true
        }
      ];
      explanation = `Moves universally quantified variables and assumptions (${names.join(', ')}) into the local hypothesis context so subsequent tactics can assume them.`;
    } else if (code.startsWith('cases ')) {
      tacticTag = 'Case Split';
      goals = branches.map((b) => ({
        label: `case ${b.name}`,
        expr: `Invariant (${b.detail})`,
        status: 'open' as const,
        changed: true
      }));
      explanation = `Exhaustively splits \`a : Action\` into all ${branches.length} constructors. Lean 4 guarantees no action or input setter can ever be forgotten.`;
    } else if (code.includes('apply And.intro')) {
      tacticTag = 'Conjunction Split';
      goals =
        invariants.length > 1
          ? invariants.map((inv) => ({
              label: inv.name,
              expr: inv.expr,
              status: 'open' as const,
              changed: true
            }))
          : goals.map((g) => ({ ...g, changed: true }));
      explanation = `Splits compound \`∧\` invariants into independent subgoals so arithmetic and list tactics can discharge each safety property cleanly.`;
    } else if (code.includes('simp')) {
      tacticTag = 'Simplifier';
      goals = goals.map((g) => ({
        ...g,
        expr: g.expr.replace('Invariant (update s a)', invStr).replace('VNode.wellFormed s rootView', '∀ widget ∈ rootView, bounds & a11y hold'),
        changed: true
      }));
      explanation = `Unfolds definitions (\`update\`, \`Invariant\`, \`VNode.wellFormed\`, \`Nat.min_def\`) into raw logical and arithmetic inequalities ready for decision procedures.`;
    } else if (code.includes('omega')) {
      tacticTag = 'Linear Arithmetic (omega)';
      goals = goals.map((g) => ({ ...g, status: thm.ok ? 'closed' : 'failed', changed: true }));
      explanation = `\`omega\` is Lean 4's formally verified Presburger arithmetic solver: it mathematically proves linear Nat/Int inequalities for ALL infinitely many numbers — not just tested examples.`;
    } else if (code.includes('decide')) {
      tacticTag = 'Kernel Evaluation (decide)';
      goals = goals.map((g) => ({ ...g, status: thm.ok ? 'closed' : 'failed', changed: true }));
      explanation = `\`decide\` executes the decidable checker inside Lean 4's trusted kernel (evaluating exact WCAG contrast ratios, i18n tables, DataSource schemas, or Foreign Key sets) and produces a kernel certificate.`;
    } else if (code.includes('exact') || code.includes('rfl') || code.includes('trivial')) {
      tacticTag = 'Direct Proof Term';
      goals = goals.map((g) => ({ ...g, status: thm.ok ? 'closed' : 'failed', changed: true }));
      explanation = `Closes the goal directly by applying an already-proved theorem or definitional equality (\`rfl\`) inside the Lean 4 kernel.`;
    } else if (isLast) {
      tacticTag = 'Discharge';
      goals = goals.map((g) => ({ ...g, status: thm.ok ? 'closed' : 'failed', changed: true }));
      explanation = `Discharges the remaining proof obligations.`;
    }

    if (isLast && thm.ok) {
      goals = goals.map((g) => ({ ...g, status: 'closed' }));
    }

    steps.push({
      lineNumber: tl.line,
      code,
      tacticTag,
      hypotheses: hyps.map((h) => ({ ...h })),
      goals: goals.map((g) => ({ ...g })),
      explanation
    });
  });

  return steps;
}

/** Render Lean Blueprint–style interactive SVG Dependency & Validation Pipeline. */
function renderBlueprintView(
  state: StudioState,
  catalog: ProofTheoremDescriptor[]
): string {
  const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
  const leanProved = state.leanProof.status === 'proved' && state.leanProof.lastProvedCode === state.generatedLean;
  const leanFailed = state.leanProof.status === 'failed';
  const hasErr = (prefixes: string[]) => errorDiags.some((d) => prefixes.some((p) => d.code.startsWith(p)));

  interface BpNode {
    id: string;
    label: string;
    sub: string;
    col: 0 | 1 | 2 | 3;
    status: 'proved' | 'ok' | 'err' | 'idle';
    deps: string[];
    isTheorem: boolean;
    explainer: string;
    formula: string;
  }

  const bpNodes: BpNode[] = [
    {
      id: 'static_types',
      label: 'Ports & Types',
      sub: 'Tier 1 · Static',
      col: 0,
      status: hasErr(['PORT', 'TYPE', 'EXPR', 'SYNTAX', 'CYCLE']) ? 'err' : 'proved',
      deps: [],
      isTheorem: false,
      formula: 'Typed DAG + ExprEngine',
      explainer: 'Tier 1 checks every wire port type, expression AST, and computed dependency graph for cycles in <10ms.'
    },
    {
      id: 'static_inv',
      label: 'Bounded Invariants',
      sub: 'Tier 1 · Counterex.',
      col: 0,
      status: hasErr(['PROOF', 'RULE']) ? 'err' : 'proved',
      deps: [],
      isTheorem: false,
      formula: 'init + actions + setters',
      explainer: 'Tier 1 searches for immediate invariant counterexamples across initState, Actions, Input setters, and Proof Rules.'
    },
    {
      id: 'static_domain',
      label: 'A11y · WCAG · Data',
      sub: 'Tier 1 · Domain',
      col: 0,
      status: hasErr(['A11Y', 'VIEW', 'STYLE', 'RES', 'DATA']) ? 'err' : 'proved',
      deps: [],
      isTheorem: false,
      formula: 'UI + Styles + i18n + FKs',
      explainer: 'Tier 1 validates WCAG AA luminance ratios, 100% locale coverage, View A11y/bounds, DataSource schemas, and MS Access Foreign Keys.'
    }
  ];

  catalog.forEach((t) => {
    bpNodes.push({
      id: t.name,
      label: t.label.length > 22 ? `${t.label.slice(0, 20)}…` : t.label,
      sub: t.tier === 'inductive' ? 'Inductive Thm' : 'Lean 4 Thm',
      col: t.tier === 'inductive' ? 2 : 1,
      status: !t.ok ? 'err' : t.proved ? 'proved' : 'ok',
      deps: t.deps,
      isTheorem: true,
      formula: t.formula,
      explainer: t.explainer
    });
  });

  const kernelDeps = catalog.filter((t) => t.tier === 'inductive').map((t) => t.name);
  if (kernelDeps.length === 0) kernelDeps.push('step_preserves_inv');
  catalog
    .filter((t) => ['styles_wcag_aa', 'resources_resolved', 'data_sources_valid', 'foreign_keys_valid', 'data_queries_valid', 'update_deterministic'].includes(t.name))
    .forEach((t) => kernelDeps.push(t.name));

  bpNodes.push({
    id: 'lean_kernel_qed',
    label: leanProved ? 'Lean 4 QED ✓' : leanFailed ? 'Kernel Rejected' : 'Lean 4 Kernel',
    sub: leanProved ? `${state.leanProof.durationMs ?? 0}ms · 0 sorry` : 'Click λ Prove',
    col: 3,
    status: leanFailed || errorDiags.length > 0 ? 'err' : leanProved ? 'proved' : 'idle',
    deps: kernelDeps,
    isTheorem: false,
    formula: 'Zero-sorry machine-checked certificate',
    explainer: 'The real Lean 4 kernel (WASM in browser or native Lake) typechecks every proof term end-to-end with zero trusted shortcuts.'
  });

  // Layout columns in SVG coordinate space
  const colX = [10, 178, 356, 534];
  const nodeW = 148;
  const nodeH = 42;
  const rowGap = 12;
  const cols: BpNode[][] = [[], [], [], []];
  bpNodes.forEach((n) => cols[n.col].push(n));
  const maxRows = Math.max(...cols.map((c) => c.length), 3);
  const svgH = Math.max(220, maxRows * (nodeH + rowGap) + 38);
  const svgW = 694;

  const pos = new Map<string, { x: number; y: number }>();
  cols.forEach((colNodes, cIdx) => {
    const totalH = colNodes.length * nodeH + Math.max(0, colNodes.length - 1) * rowGap;
    const startY = 28 + Math.max(0, (svgH - 36 - totalH) / 2);
    colNodes.forEach((n, rIdx) => {
      pos.set(n.id, { x: colX[cIdx], y: startY + rIdx * (nodeH + rowGap) });
    });
  });

  const validSel = bpNodes.some((n) => n.id === proofVizUi.selectedBlueprintId)
    ? proofVizUi.selectedBlueprintId
    : 'step_preserves_inv';
  proofVizUi.selectedBlueprintId = validSel;
  const selNode = bpNodes.find((n) => n.id === validSel) ?? bpNodes[0];

  // Compute highlighted upstream/downstream sets for the selected node
  const related = new Set<string>([selNode.id]);
  const walkUp = (id: string) => {
    const n = bpNodes.find((x) => x.id === id);
    n?.deps.forEach((d) => {
      if (!related.has(d)) {
        related.add(d);
        walkUp(d);
      }
    });
  };
  const walkDown = (id: string) => {
    bpNodes.forEach((x) => {
      if (x.deps.includes(id) && !related.has(x.id)) {
        related.add(x.id);
        walkDown(x.id);
      }
    });
  };
  walkUp(selNode.id);
  walkDown(selNode.id);

  const colHeaders = ['1. STATIC GATE', '2. BASE PROOFS', '3. INDUCTION & RULES', '4. KERNEL QED'];
  const hdrSvg = colHeaders
    .map(
      (txt, idx) =>
        `<text x="${colX[idx] + nodeW / 2}" y="14" text-anchor="middle" class="pv-bp-col-hdr">${txt}</text>`
    )
    .join('');

  const edgesSvg: string[] = [];
  bpNodes.forEach((target) => {
    const tp = pos.get(target.id);
    if (!tp) return;
    target.deps.forEach((depId) => {
      const sp = pos.get(depId);
      if (!sp) return;
      const x1 = sp.x + nodeW;
      const y1 = sp.y + nodeH / 2;
      const x2 = tp.x;
      const y2 = tp.y + nodeH / 2;
      const dx = Math.max(24, (x2 - x1) * 0.48);
      const isHi = related.has(target.id) && related.has(depId);
      const cls = `pv-bp-edge ${isHi ? 'hi' : 'dim'} ${target.status === 'err' ? 'err' : ''}`;
      edgesSvg.push(
        `<path d="M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}" class="${cls}" marker-end="url(#pvArrow${isHi ? 'Hi' : ''})" />`
      );
    });
  });

  const nodesSvg = bpNodes
    .map((n) => {
      const p = pos.get(n.id)!;
      const isSel = n.id === selNode.id;
      const isDim = !related.has(n.id);
      const statusIco = n.status === 'proved' ? '✓' : n.status === 'err' ? '✗' : n.status === 'ok' ? '●' : '○';
      return `
        <g class="pv-bp-node status-${n.status}${isSel ? ' selected' : ''}${isDim ? ' dim' : ''}" data-bp-node="${escapeHtml(n.id)}" transform="translate(${p.x}, ${p.y})">
          <rect width="${nodeW}" height="${nodeH}" rx="7" class="pv-bp-rect" />
          <text x="9" y="17" class="pv-bp-lbl">${statusIco} ${escapeHtml(n.label)}</text>
          <text x="9" y="32" class="pv-bp-sub">${escapeHtml(n.sub)}</text>
        </g>
      `;
    })
    .join('');

  const verticalStagesHtml = colHeaders
    .map((hdr, cIdx) => {
      const stageNodes = cols[cIdx];
      if (!stageNodes.length) return '';
      const chipsHtml = stageNodes
        .map((n) => {
          const isSel = n.id === selNode.id;
          const isDim = !related.has(n.id);
          const statusIco = n.status === 'proved' ? '✓' : n.status === 'err' ? '✗' : n.status === 'ok' ? '●' : '○';
          return `<button type="button" class="pv-bp-chip status-${n.status}${isSel ? ' selected' : ''}${isDim ? ' dim' : ''}" data-bp-node="${escapeHtml(n.id)}">
            <span class="pv-bp-chip-ico" aria-hidden="true">${statusIco}</span>
            <span class="pv-bp-chip-lbl">${escapeHtml(n.label)}</span>
          </button>`;
        })
        .join('');
      return `
        <div class="pv-bp-stage">
          <div class="pv-bp-stage-hdr">${escapeHtml(hdr)}</div>
          <div class="pv-bp-chip-row">${chipsHtml}</div>
        </div>
        ${cIdx < colHeaders.length - 1 ? '<div class="pv-bp-stage-arrow" aria-hidden="true">↓</div>' : ''}
      `;
    })
    .join('');

  return `
    <div class="pv-card pv-bp-card" data-bp-view="${proofVizUi.blueprintView}">
      <div class="pv-card-head">
        <div>
          <div class="pv-card-title">Lean Blueprint — Validation &amp; Theorem Dependency</div>
          <div class="pv-card-sub">Click any stage or theorem to trace formal proof ancestry from Tier 1 checks to the Lean 4 Kernel.</div>
        </div>
        <div class="pv-head-ctrls">
          <div class="pv-notation-group" role="group" aria-label="Blueprint layout">
            <button type="button" class="pv-notation-btn" data-pv-bp-view="pipeline" aria-pressed="${proofVizUi.blueprintView === 'pipeline'}">Stages</button>
            <button type="button" class="pv-notation-btn" data-pv-bp-view="dag" aria-pressed="${proofVizUi.blueprintView === 'dag'}">DAG</button>
          </div>
        </div>
      </div>
      <div class="pv-bp-viewport" data-bp-view="${proofVizUi.blueprintView}">
        <div class="pv-bp-pipeline">${verticalStagesHtml}</div>
        <div class="pv-svg-wrap pv-bp-dag-wrap scroller">
          <svg class="pv-bp-svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" role="img" aria-label="Lean 4 Theorem Dependency Blueprint">
            <defs>
              <marker id="pvArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--border-strong)" />
              </marker>
              <marker id="pvArrowHi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--accent-focus)" />
              </marker>
            </defs>
            ${hdrSvg}
            ${edgesSvg.join('')}
            ${nodesSvg}
          </svg>
        </div>
      </div>
      <div class="pv-detail-box">
        <div class="pv-detail-top">
          <code class="proof-thm-name">${escapeHtml(selNode.id)}</code>
          <div class="pv-detail-actions">
            ${
              selNode.isTheorem
                ? `<button type="button" class="btn btn-sm" data-pv-open-tree="${escapeHtml(selNode.id)}">Proof Tree</button>
                   <button type="button" class="btn btn-sm" data-pv-open-info="${escapeHtml(selNode.id)}">Step Infoview</button>
                   <button type="button" class="btn btn-sm" data-proof-lean-thm="${escapeHtml(selNode.id)}">λ Lean 4</button>`
                : `<button type="button" class="btn btn-sm btn-emerald" id="pvRunLeanInlineBtn">λ Run Kernel</button>`
            }
          </div>
        </div>
        ${renderFormulaBlock(selNode.formula, proofVizUi.notationMode, { compact: true })}
        <p class="pv-explain">${formatProseWithCode(selNode.explainer)}</p>
      </div>
    </div>
  `;
}

/** Convert a ProofTreeModel into a recursive Gentzen Natural Deduction inference-bar tree. */
function proofTreeToGentzen(tree: ProofTreeModel): GentzenNode {
  const ctx = tree.hypotheses.map((h) => `${h.name} : ${h.type}`);
  return {
    ruleName: tree.rootTactic.split(';')[0]?.trim() || 'Derivation',
    context: ctx.length && ctx.length <= 2 ? ctx : undefined,
    conclusion: `⊢ ${tree.conclusion}`,
    premises: tree.branches.map((b) => ({
      label: b.label,
      ruleName: b.tactic,
      context: b.hypothesis ? [b.hypothesis] : undefined,
      conclusion: b.goal,
      premises: [],
      status: !b.ok ? 'err' : tree.proved ? 'proved' : 'ok',
      detail: b.detail,
      nodeId: b.nodeId
    })),
    status: !tree.ok ? 'err' : tree.proved ? 'proved' : 'ok'
  };
}

/** Render Gentzen Inference Bars or Paperproof-style Visual Deduction Tree. */
function renderProofTreeView(state: StudioState, catalog: ProofTheoremDescriptor[], activeThm: ProofTheoremDescriptor): string {
  const tree = buildProofTreeModel(state, activeThm);
  const notation = proofVizUi.notationMode;
  const optionsHtml = catalog
    .map(
      (t) =>
        `<option value="${escapeHtml(t.name)}"${t.name === activeThm.name ? ' selected' : ''}>${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</option>`
    )
    .join('');

  const hypsHtml = tree.hypotheses
    .map(
      (h) =>
        `<span class="pv-hyp-pill"><span class="pv-hyp-k">${escapeHtml(h.name)}</span><span class="pv-hyp-sep">:</span><span class="pv-hyp-t">${renderInlineNotation(h.type, notation)}</span></span>`
    )
    .join('');

  const branchesHtml = tree.branches
    .map(
      (b) => `
      <div class="pv-tree-branch ${b.ok ? 'ok' : 'err'}"${b.nodeId ? ` data-proof-select="${escapeHtml(b.nodeId)}"` : ''}>
        <div class="pv-branch-head">
          <span class="pv-branch-lbl">${escapeHtml(b.label)}</span>
          <span class="proof-badge ${b.ok ? (tree.proved ? 'proved' : 'ok') : 'err'}">${b.ok ? '✓ QED' : '✗ Refuted'}</span>
        </div>
        ${b.hypothesis ? `<div class="pv-branch-hyp">assume ${renderInlineNotation(b.hypothesis, notation)}</div>` : ''}
        <div class="pv-branch-step">${renderInlineNotation(b.transform, notation)}</div>
        <div class="pv-branch-goal">${renderFormulaBlock(b.goal, notation, { compact: true, showCopyTex: false })}</div>
        <div class="pv-branch-tactic"><span class="pv-tactic-chip">by ${escapeHtml(b.tactic)}</span></div>
        ${b.detail ? `<div class="proof-err-note">${escapeHtml(b.detail)}</div>` : ''}
      </div>
    `
    )
    .join('');

  const gentzenModel = proofTreeToGentzen(tree);
  const treeBodyHtml =
    proofVizUi.treeStyle === 'stacked'
      ? renderStackedDeductionHtml(gentzenModel)
      : proofVizUi.treeStyle === 'gentzen'
        ? `
        <div class="gentzen-scroll scroller">
          ${renderGentzenTreeHtml(gentzenModel)}
        </div>
      `
        : `
        <div class="pv-paper-scope">
          <div class="pv-paper-band hyps">
            <span class="pv-band-tag">GIVEN HYPOTHESES</span>
            <div class="pv-hyp-row">${hypsHtml}</div>
          </div>

          <div class="pv-paper-connector">
            <span class="pv-tactic-rule">↓ ${escapeHtml(tree.rootTactic)}</span>
          </div>

          <div class="pv-tree-branches">${branchesHtml}</div>

          <div class="pv-paper-connector">
            <span class="pv-tactic-rule">↓ All ${tree.branches.length} subgoal(s) ${tree.ok ? 'discharged' : 'checked'}</span>
          </div>

          <div class="pv-paper-band goal ${tree.ok ? 'ok' : 'err'}">
            <span class="pv-band-tag">${tree.ok ? '⊢ PROVED GOAL' : '⊢ FAILED GOAL'}</span>
            ${renderFormulaBlock(tree.conclusion, notation, { compact: true, display: 'block' })}
          </div>
        </div>
      `;

  const treeTitle =
    proofVizUi.treeStyle === 'stacked'
      ? 'Natural Deduction Proof Tree'
      : proofVizUi.treeStyle === 'gentzen'
        ? 'Gentzen Inference-Bar Tree'
        : 'Paperproof Visual Deduction Tree';

  return `
    <div class="pv-card">
      <div class="pv-card-head">
        <div>
          <div class="pv-card-title">${treeTitle}</div>
          <div class="pv-card-sub">${escapeHtml(tree.subtitle)}</div>
        </div>
        <div class="pv-head-ctrls">
          <div class="pv-notation-group" role="group" aria-label="Deduction tree layout">
            <button type="button" class="pv-notation-btn" data-pv-tree-style="stacked" aria-pressed="${proofVizUi.treeStyle === 'stacked'}">Stacked</button>
            <button type="button" class="pv-notation-btn" data-pv-tree-style="gentzen" aria-pressed="${proofVizUi.treeStyle === 'gentzen'}">Gentzen</button>
            <button type="button" class="pv-notation-btn" data-pv-tree-style="paperproof" aria-pressed="${proofVizUi.treeStyle === 'paperproof'}">Paperproof</button>
          </div>
          <select class="console-select pv-thm-select" id="pvTheoremSelect" aria-label="Select theorem to visualize">${optionsHtml}</select>
          <button type="button" class="btn btn-sm" data-proof-lean-thm="${escapeHtml(activeThm.name)}" title="Jump to Lean 4 source">λ</button>
        </div>
      </div>

      ${treeBodyHtml}
      <p class="pv-explain">${formatProseWithCode(tree.explainer)}</p>
    </div>
  `;
}

/** Render Lean 4 Infoview–style Tactic Step-Through with live MathML Goal & Hypothesis diff. */
function renderInfoviewStepper(state: StudioState, catalog: ProofTheoremDescriptor[], activeThm: ProofTheoremDescriptor): string {
  const steps = buildInfoviewSteps(state, activeThm);
  const notation = proofVizUi.notationMode;
  const maxStep = Math.max(0, steps.length - 1);
  if (proofVizUi.infoviewStep > maxStep) proofVizUi.infoviewStep = maxStep;
  const curIdx = Math.max(0, proofVizUi.infoviewStep);
  const cur = steps[curIdx] ?? steps[0];
  const openCount = cur.goals.filter((g) => g.status === 'open').length;
  const failCount = cur.goals.filter((g) => g.status === 'failed').length;

  const optionsHtml = catalog
    .map(
      (t) =>
        `<option value="${escapeHtml(t.name)}"${t.name === activeThm.name ? ' selected' : ''}>${t.ok ? '✓' : '✗'} ${escapeHtml(t.name)}</option>`
    )
    .join('');

  const scriptHtml = steps
    .map(
      (st, idx) => `
      <button type="button" class="pv-script-line${idx === curIdx ? ' active' : ''}${idx < curIdx ? ' past' : ''}" data-pv-step="${idx}">
        <span class="pv-line-num">${st.lineNumber}</span>
        <span class="pv-line-code">${escapeHtml(st.code)}</span>
        <span class="pv-line-tag">${escapeHtml(st.tacticTag)}</span>
      </button>
    `
    )
    .join('');

  const hypsHtml = cur.hypotheses.length
    ? cur.hypotheses
        .map(
          (h) =>
            `<div class="pv-info-hyp${h.added ? ' added' : ''}"><span class="pv-info-mark">${h.added ? '+' : '·'}</span><span class="pv-hyp-k">${escapeHtml(h.name)}</span> : <span class="pv-hyp-t">${renderInlineNotation(h.type, notation)}</span></div>`
        )
        .join('')
    : `<div class="pv-info-empty">(no local hypotheses yet — click Next ▶ to step)</div>`;

  const goalsHtml =
    openCount === 0 && failCount === 0
      ? `<div class="pv-info-qed">✓ No goals — Goals accomplished! (Lean 4 kernel ∎ Q.E.D.)</div>`
      : cur.goals
          .map(
            (g) => `
          <div class="pv-info-goal status-${g.status}${g.changed ? ' changed' : ''}">
            <div class="pv-info-goal-lbl">${escapeHtml(g.label)}</div>
            <div class="pv-info-turnstile">${renderFormulaBlock(`⊢ ${g.expr.replace(/^⊢\s*/, '')}`, notation, { compact: true })}</div>
          </div>
        `
          )
          .join('');

  const isPlaying = proofVizUi.autoPlayTimer !== null;

  return `
    <div class="pv-card">
      <div class="pv-card-head">
        <div>
          <div class="pv-card-title">Lean 4 Infoview — Tactic Goal Step-Through</div>
          <div class="pv-card-sub">Step through the generated Lean 4 proof line by line to see how hypotheses &amp; goals transform.</div>
        </div>
        <div class="pv-head-ctrls">
          <select class="console-select" id="pvTheoremSelect" aria-label="Select theorem to step">${optionsHtml}</select>
          <button type="button" class="btn btn-sm" data-proof-lean-thm="${escapeHtml(activeThm.name)}" title="Jump to Lean 4 source">λ</button>
        </div>
      </div>

      <div class="pv-stepper-bar">
        <div class="pv-stepper-btns">
          <button type="button" class="timeline-btn" id="pvStepPrevBtn" ${curIdx <= 0 ? 'disabled' : ''}>◀ Prev</button>
          <button type="button" class="timeline-btn primary" id="pvStepPlayBtn">${isPlaying ? '⏸ Pause' : '▶ Auto-Step'}</button>
          <button type="button" class="timeline-btn" id="pvStepNextBtn" ${curIdx >= maxStep ? 'disabled' : ''}>Next ▶</button>
        </div>
        <span class="pv-step-counter">Step ${curIdx + 1} / ${steps.length} · ${openCount === 0 && failCount === 0 ? '0 goals ✓' : `${openCount || failCount} goal(s)`}</span>
      </div>

      <div class="pv-script-box" role="listbox" aria-label="Lean 4 tactic script">${scriptHtml}</div>

      <div class="pv-infoview-pane">
        <div class="pv-info-hdr">
          <span>TACTIC STATE AT LINE ${cur.lineNumber}</span>
          <span class="pv-tactic-chip">${escapeHtml(cur.tacticTag)}</span>
        </div>
        <div class="pv-info-sec-lbl">Hypotheses (Context)</div>
        <div class="pv-info-hyps">${hypsHtml}</div>
        <div class="pv-info-sec-lbl">Active Goal(s)</div>
        <div class="pv-info-goals">${goalsHtml}</div>
      </div>

      <div class="pv-explain-callout">
        <strong>How Lean 4 validates this step:</strong> ${formatProseWithCode(cur.explanation)}
      </div>
    </div>
  `;
}

/** Render Inductive State-Space Safety Envelope SVG with live runtimeState overlay. */
function renderInductionEnvelopeView(state: StudioState): string {
  const invariants = getNodesByKind(state.nodes, 'invariant');
  const states = getNodesByKind(state.nodes, 'state');
  const branches = getActionBranches(state);
  const errorDiags = state.diagnostics.filter((d) => d.severity === 'error');
  const env = evaluateFullEnv(state, state.runtimeState);

  const initOk = !errorDiags.some((d) => d.code.startsWith('PROOF001'));
  const stepOk = !errorDiags.some((d) => d.code.startsWith('PROOF002') || d.code.startsWith('PROOF003'));
  const invLabel = invariants.length ? invariants.map((i) => i.expr).join(' ∧ ') : 'True (all states safe)';

  // Format live state readout for the pulsing live cursor inside the safe envelope
  const liveSummary = states
    .slice(0, 3)
    .map((s) => `${s.name}=${String(env[s.name] ?? state.runtimeState[s.name] ?? '')}`)
    .join(', ') || 'initState';

  // Build up to 5 curved action transition arcs inside the safe ellipse (or escaping outside if broken!)
  const shownBranches = branches.slice(0, 5);
  const arcsSvg = shownBranches
    .map((b, idx) => {
      const broken = errorDiags.some(
        (d) =>
          (d.nodeId === b.nodeId || d.message.includes(b.name.replace(/^\./, ''))) &&
          (d.code.startsWith('PROOF002') || d.code.startsWith('PROOF003'))
      );
      const angle = -0.85 + idx * 0.44;
      const sx = 240 + Math.cos(angle) * 72;
      const sy = 128 + Math.sin(angle) * 38;
      if (broken) {
        return `
          <path d="M ${sx.toFixed(0)} ${sy.toFixed(0)} Q 395 ${(sy - 30).toFixed(0)}, 475 ${(68 + idx * 24).toFixed(0)}" class="pv-ind-arc err" marker-end="url(#pvIndArrErr)" />
          <text x="480" y="${(72 + idx * 24).toFixed(0)}" class="pv-ind-lbl err">${escapeHtml(b.name)} ✗</text>
        `;
      }
      const ex = 290 + Math.cos(angle + 0.55) * 95;
      const ey = 128 + Math.sin(angle + 0.55) * 46;
      const cx = (sx + ex) / 2 + 26;
      const cy = (sy + ey) / 2 - 22 + idx * 9;
      return `
        <path d="M ${sx.toFixed(0)} ${sy.toFixed(0)} Q ${cx.toFixed(0)} ${cy.toFixed(0)}, ${ex.toFixed(0)} ${ey.toFixed(0)}" class="pv-ind-arc ok" marker-end="url(#pvIndArrOk)" />
        <text x="${(ex + 6).toFixed(0)}" y="${(ey + 3).toFixed(0)}" class="pv-ind-lbl ok">${escapeHtml(b.name)}</text>
      `;
    })
    .join('');

  return `
    <div class="pv-card">
      <div class="pv-card-head">
        <div>
          <div class="pv-card-title">Mathematical Induction — State-Space Safety Envelope</div>
          <div class="pv-card-sub">Why Lean 4 induction proves ALL infinitely many user interaction traces, unlike finite unit tests.</div>
        </div>
      </div>

      <div class="pv-svg-wrap scroller">
        <svg class="pv-ind-svg" viewBox="0 0 560 250" width="560" height="250" role="img" aria-label="Invariant Induction Safety Envelope">
          <defs>
            <marker id="pvIndArrOk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#10b981" />
            </marker>
            <marker id="pvIndArrErr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#ef4444" />
            </marker>
          </defs>

          <!-- Outer Universe of All ViewModel States -->
          <rect x="8" y="8" width="544" height="234" rx="12" class="pv-ind-universe" />
          <text x="20" y="26" class="pv-ind-uni-lbl">UNIVERSE: All Possible ViewModel States (∞) — Unsafe Region outside boundary</text>

          <!-- Proved Safe Invariant Set -->
          <ellipse cx="265" cy="132" rx="212" ry="86" class="pv-ind-safe ${stepOk && initOk ? 'ok' : 'err'}" />
          <text x="265" y="64" text-anchor="middle" class="pv-ind-safe-lbl">
            Proved Safe Set: { s : ViewModel | ${escapeHtml(invLabel.slice(0, 46))}${invLabel.length > 46 ? '…' : ''} }
          </text>

          <!-- Base Case: initState -->
          <circle cx="118" cy="132" r="8" class="pv-ind-init ${initOk ? 'ok' : 'err'}" />
          <text x="118" y="155" text-anchor="middle" class="pv-ind-dot-lbl">initState</text>
          <text x="118" y="168" text-anchor="middle" class="pv-ind-sub-lbl">Base: ${initOk ? '✓ safe' : '✗ unsafe'}</text>

          <!-- Transition Arrows (Inductive Step) -->
          ${arcsSvg}

          <!-- Live Preview Runtime State Cursor -->
          <circle cx="215" cy="132" r="11" class="pv-ind-live-ring" />
          <circle cx="215" cy="132" r="5.5" class="pv-ind-live-dot" />
          <text x="215" y="198" text-anchor="middle" class="pv-ind-live-lbl">Live Preview (step #${state.runtimeStep}): ${escapeHtml(liveSummary.slice(0, 42))}</text>
        </svg>
      </div>

      <div class="pv-compare-grid">
        <div class="pv-compare-box">
          <div class="pv-compare-hdr">1. Base Case (<code>init_preserves_inv</code>)</div>
          <div class="pv-compare-math">${renderResponsiveMathHtml(`I(s_0) : ${invariants.length ? invariants.map((i) => i.expr).join(' ∧ ') : 'True'}`, { display: 'inline' })}</div>
          <p>Proves initial state starts strictly inside the safe envelope.</p>
        </div>
        <div class="pv-compare-box">
          <div class="pv-compare-hdr">2. Inductive Step (<code>step_preserves_inv</code>)</div>
          <div class="pv-compare-math">${renderResponsiveMathHtml('∀ s a, I(s) → I(update s a)', { display: 'inline' })}</div>
          <p>Proves every Action &amp; Input setter arrow starting inside the green envelope lands back inside it.</p>
        </div>
        <div class="pv-compare-box accent">
          <div class="pv-compare-hdr">3. Universal Reachability</div>
          <div class="pv-compare-math">${renderResponsiveMathHtml('∀ τ : List Action, I(runActions s_0 τ)', { display: 'inline' })}</div>
          <p>Therefore NO sequence of 1, 100, or 10⁹ user clicks can ever escape into the unsafe region.</p>
        </div>
      </div>
    </div>
  `;
}

/** Main entry point rendering the interactive Proof Visualizer body for any non-matrix mode. */
export function renderProofVisualizerHtml(
  state: StudioState,
  catalog: ProofTheoremDescriptor[]
): string {
  const activeThm =
    catalog.find((t) => t.name === proofVizUi.selectedTheorem) ??
    catalog.find((t) => t.name === 'step_preserves_inv') ??
    catalog[0];

  if (proofVizUi.mode === 'math_sheet') {
    return renderMathSheetView(state, proofVizUi);
  }
  if (proofVizUi.mode === 'blueprint') {
    return renderBlueprintView(state, catalog);
  }
  if (proofVizUi.mode === 'tree' && activeThm) {
    return renderProofTreeView(state, catalog, activeThm);
  }
  if (proofVizUi.mode === 'infoview' && activeThm) {
    return renderInfoviewStepper(state, catalog, activeThm);
  }
  return renderInductionEnvelopeView(state);
}

/** Bind interactive events for the Proof Visualizer (Math Sheet, Blueprint, Proof Tree, Infoview). */
export function bindProofVisualizerEvents(
  container: HTMLElement,
  state: StudioState,
  callbacks: StudioCallbacks,
  rerender: () => void
): void {
  if (proofVizUi.mode === 'math_sheet') {
    bindMathSheetEvents(container, state, proofVizUi, callbacks, rerender);
  } else {
    bindMathUtilityEvents(container);
  }

  // Stacked / Gentzen / Paperproof toggle inside Proof Tree
  container.querySelectorAll<HTMLButtonElement>('[data-pv-tree-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.pvTreeStyle;
      proofVizUi.treeStyle = val === 'paperproof' || val === 'gentzen' || val === 'stacked' ? val : 'stacked';
      rerender();
    });
  });

  // Blueprint Stages vs DAG toggle
  container.querySelectorAll<HTMLButtonElement>('[data-pv-bp-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.pvBpView;
      proofVizUi.blueprintView = val === 'dag' ? 'dag' : 'pipeline';
      rerender();
    });
  });

  // Blueprint SVG node or vertical stage chip click
  container.querySelectorAll<Element>('[data-bp-node]').forEach((el) => {
    el.addEventListener('click', () => {
      stopProofVizAutoPlay();
      proofVizUi.selectedBlueprintId = (el as HTMLElement).dataset.bpNode || 'step_preserves_inv';
      rerender();
    });
  });

  // Jump from Blueprint detail card -> Proof Tree or Infoview
  container.querySelectorAll<HTMLButtonElement>('[data-pv-open-tree]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopProofVizAutoPlay();
      proofVizUi.selectedTheorem = btn.dataset.pvOpenTree!;
      proofVizUi.mode = 'tree';
      rerender();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-pv-open-info]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopProofVizAutoPlay();
      proofVizUi.selectedTheorem = btn.dataset.pvOpenInfo!;
      proofVizUi.infoviewStep = 0;
      proofVizUi.mode = 'infoview';
      rerender();
    });
  });

  container.querySelector('#pvRunLeanInlineBtn')?.addEventListener('click', () => {
    callbacks.runLeanProof();
  });

  // Theorem selector dropdown (Proof Tree & Infoview)
  const thmSel = container.querySelector('#pvTheoremSelect') as HTMLSelectElement | null;
  thmSel?.addEventListener('change', () => {
    stopProofVizAutoPlay();
    proofVizUi.selectedTheorem = thmSel.value;
    proofVizUi.infoviewStep = 0;
    rerender();
  });

  // Infoview step buttons & clickable script lines
  const stepBtns = container.querySelectorAll<HTMLButtonElement>('[data-pv-step]');
  stepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      stopProofVizAutoPlay();
      proofVizUi.infoviewStep = Number(btn.dataset.pvStep) || 0;
      rerender();
    });
  });

  const maxIdx = Math.max(0, stepBtns.length - 1);
  container.querySelector('#pvStepPrevBtn')?.addEventListener('click', () => {
    stopProofVizAutoPlay();
    proofVizUi.infoviewStep = Math.max(0, proofVizUi.infoviewStep - 1);
    rerender();
  });
  container.querySelector('#pvStepNextBtn')?.addEventListener('click', () => {
    stopProofVizAutoPlay();
    proofVizUi.infoviewStep = Math.min(maxIdx, proofVizUi.infoviewStep + 1);
    rerender();
  });
  container.querySelector('#pvStepPlayBtn')?.addEventListener('click', () => {
    if (proofVizUi.autoPlayTimer !== null) {
      stopProofVizAutoPlay();
      rerender();
      return;
    }
    if (proofVizUi.infoviewStep >= maxIdx) {
      proofVizUi.infoviewStep = 0;
    }
    proofVizUi.autoPlayTimer = window.setInterval(() => {
      if (proofVizUi.infoviewStep >= maxIdx) {
        stopProofVizAutoPlay();
        rerender();
        return;
      }
      proofVizUi.infoviewStep += 1;
      rerender();
    }, 1100);
    rerender();
  });

  // Allow clicking any branch backed by a canvas node to focus it everywhere
  container.querySelectorAll<HTMLElement>('[data-proof-select]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      callbacks.focusNodeEverywhere(el.dataset.proofSelect!, { pan: true, flashPreview: true });
    });
  });

  // Keep reference to state in case future extensions need live runtime hooks
  void state;
}
