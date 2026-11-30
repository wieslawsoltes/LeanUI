import { clonePreset } from '../presets/index.js';
import type {
  LeanUIModule,
  LeanUIProject,
  LeanUISolution,
  ModuleTemplateMeta,
  ProjectTemplateMeta,
  SolutionTemplateMeta,
  SpecGraph
} from '../types.js';
import { sanitizeIdent, uid } from '../utils.js';
import {
  addWorkflowLink,
  createDefaultSolution,
  createModuleFromGraph,
  generateLargeScaleSolution,
  normalizeFolderPath
} from './index.js';

/* =========================================================================
 * 14 VERIFIED ITEM / MODULE TEMPLATES (Covering ALL Supported LeanUI Types)
 * ========================================================================= */

function buildBlankScreenGraph(name: string): SpecGraph {
  return {
    title: name,
    nodes: [
      { id: uid('st'), category: 'viewmodel', kind: 'state', name: 'count', leanType: 'Nat', initValue: '0', x: 40, y: 50 },
      { id: uid('act'), category: 'viewmodel', kind: 'action', name: 'Increment', expr: 'count = Math.min(100, count + 1)', x: 40, y: 210 },
      { id: uid('inv'), category: 'viewmodel', kind: 'invariant', name: 'withinBound', expr: 'count <= 100', x: 330, y: 80 },
      { id: uid('card'), category: 'view', kind: 'card', name: `${name}Card`, title: name, subtitle: 'Formally verified screen', footerText: '', elevated: true, x: 620, y: 70 },
      { id: uid('txt'), category: 'view', kind: 'text', name: 'ValueText', tag: 'badge', staticText: '0', prefixText: 'Count: ', suffixText: '', x: 920, y: 40 },
      { id: uid('btn'), category: 'view', kind: 'button', name: 'IncBtn', label: '+ Increment', variant: 'primary', x: 920, y: 200 }
    ],
    edges: []
  };
}

function wireBlankScreen(g: SpecGraph): SpecGraph {
  const [st, act, inv, card, txt, btn] = g.nodes;
  g.edges.push(
    { id: uid('e'), fromNode: st.id, fromPort: 'val', toNode: inv.id, toPort: 'check' },
    { id: uid('e'), fromNode: act.id, fromPort: 'effect', toNode: st.id, toPort: 'mutate' },
    { id: uid('e'), fromNode: card.id, fromPort: 'children', toNode: txt.id, toPort: 'parent' },
    { id: uid('e'), fromNode: card.id, fromPort: 'children', toNode: btn.id, toPort: 'parent' },
    { id: uid('e'), fromNode: st.id, fromPort: 'val', toNode: txt.id, toPort: 'text' },
    { id: uid('e'), fromNode: btn.id, fromPort: 'onClick', toNode: act.id, toPort: 'trigger' }
  );
  return g;
}

function buildDashboardScreenGraph(name: string): SpecGraph {
  const stLoad = uid('st');
  const stCap = uid('st');
  const cmpHeadroom = uid('cmp');
  const actSpike = uid('act');
  const actCool = uid('act');
  const invSafe = uid('inv');
  const root = uid('vw');
  const nav = uid('nav');
  const grid = uid('grid');
  const stat1 = uid('stat');
  const stat2 = uid('stat');
  const prog = uid('prog');
  const btn1 = uid('btn');
  const btn2 = uid('btn');

  return {
    title: name,
    nodes: [
      { id: stLoad, category: 'viewmodel', kind: 'state', name: 'cpuLoad', leanType: 'Nat', initValue: '35', x: 40, y: 40 },
      { id: stCap, category: 'viewmodel', kind: 'state', name: 'maxLoad', leanType: 'Nat', initValue: '100', x: 40, y: 190 },
      { id: cmpHeadroom, category: 'viewmodel', kind: 'computed', name: 'headroom', leanType: 'Nat', expr: 'maxLoad - cpuLoad', x: 320, y: 40 },
      { id: invSafe, category: 'viewmodel', kind: 'invariant', name: 'loadBounded', expr: 'cpuLoad <= maxLoad', x: 320, y: 190 },
      { id: actSpike, category: 'viewmodel', kind: 'action', name: 'AddLoad', expr: 'cpuLoad = Math.min(maxLoad, cpuLoad + 10)', x: 40, y: 350 },
      { id: actCool, category: 'viewmodel', kind: 'action', name: 'CoolDown', expr: 'cpuLoad = Math.max(0, cpuLoad - 10)', x: 320, y: 350 },
      { id: root, category: 'view', kind: 'container', name: `${name}Root`, tag: 'main', layout: 'col', styleVariant: 'card', x: 620, y: 120 },
      { id: nav, category: 'view', kind: 'navbar', name: 'TopNav', brand: name, links: ['Overview', 'Metrics', 'Alerts'], sticky: false, x: 920, y: 20 },
      { id: grid, category: 'view', kind: 'grid', name: 'KpiGrid', columns: 2, smColumns: 1, mdColumns: 2, minColWidthPx: 180, gapPx: 12, x: 920, y: 150 },
      { id: stat1, category: 'view', kind: 'stat', name: 'LoadStat', label: 'CPU Load', unit: '%', trend: 'neutral', staticValue: '35', x: 1220, y: 40 },
      { id: stat2, category: 'view', kind: 'stat', name: 'HeadroomStat', label: 'Headroom', unit: '%', trend: 'neutral', staticValue: '65', x: 1220, y: 180 },
      { id: prog, category: 'view', kind: 'progress', name: 'LoadBar', label: 'Utilization', max: 100, showPercent: true, variant: 'primary', x: 920, y: 290 },
      { id: btn1, category: 'view', kind: 'button', name: 'AddLoadBtn', label: '+10% Load', variant: 'primary', x: 920, y: 420 },
      { id: btn2, category: 'view', kind: 'button', name: 'CoolBtn', label: '−10% Cool', variant: 'secondary', x: 1220, y: 420 }
    ],
    edges: [
      { id: uid('e'), fromNode: stLoad, fromPort: 'val', toNode: cmpHeadroom, toPort: 'in' },
      { id: uid('e'), fromNode: stCap, fromPort: 'val', toNode: cmpHeadroom, toPort: 'in' },
      { id: uid('e'), fromNode: stLoad, fromPort: 'val', toNode: invSafe, toPort: 'check' },
      { id: uid('e'), fromNode: stCap, fromPort: 'val', toNode: invSafe, toPort: 'check' },
      { id: uid('e'), fromNode: actSpike, fromPort: 'effect', toNode: stLoad, toPort: 'mutate' },
      { id: uid('e'), fromNode: actCool, fromPort: 'effect', toNode: stLoad, toPort: 'mutate' },
      { id: uid('e'), fromNode: root, fromPort: 'children', toNode: nav, toPort: 'parent' },
      { id: uid('e'), fromNode: root, fromPort: 'children', toNode: grid, toPort: 'parent' },
      { id: uid('e'), fromNode: grid, fromPort: 'children', toNode: stat1, toPort: 'parent' },
      { id: uid('e'), fromNode: grid, fromPort: 'children', toNode: stat2, toPort: 'parent' },
      { id: uid('e'), fromNode: root, fromPort: 'children', toNode: prog, toPort: 'parent' },
      { id: uid('e'), fromNode: root, fromPort: 'children', toNode: btn1, toPort: 'parent' },
      { id: uid('e'), fromNode: root, fromPort: 'children', toNode: btn2, toPort: 'parent' },
      { id: uid('e'), fromNode: stLoad, fromPort: 'val', toNode: stat1, toPort: 'value' },
      { id: uid('e'), fromNode: cmpHeadroom, fromPort: 'out', toNode: stat2, toPort: 'value' },
      { id: uid('e'), fromNode: stLoad, fromPort: 'val', toNode: prog, toPort: 'value' },
      { id: uid('e'), fromNode: btn1, fromPort: 'onClick', toNode: actSpike, toPort: 'trigger' },
      { id: uid('e'), fromNode: btn2, fromPort: 'onClick', toNode: actCool, toPort: 'trigger' }
    ]
  };
}

function buildStateStoreVmGraph(name: string): SpecGraph {
  const stBalance = uid('st');
  const stLimit = uid('st');
  const predOk = uid('pred');
  const cmpPct = uid('cmp');
  const actCredit = uid('act');
  const actDebit = uid('act');
  const invBound = uid('inv');
  const card = uid('vw');
  const badge = uid('txt');
  return {
    title: name,
    nodes: [
      { id: stBalance, category: 'viewmodel', kind: 'state', name: 'balance', leanType: 'Nat', initValue: '250', x: 40, y: 40 },
      { id: stLimit, category: 'viewmodel', kind: 'state', name: 'maxBalance', leanType: 'Nat', initValue: '1000', x: 40, y: 190 },
      { id: predOk, category: 'viewmodel', kind: 'predicate', name: 'hasFunds', expr: 'balance > 0', x: 330, y: 40 },
      { id: cmpPct, category: 'viewmodel', kind: 'computed', name: 'remainingCap', leanType: 'Nat', expr: 'maxBalance - balance', x: 330, y: 190 },
      { id: invBound, category: 'viewmodel', kind: 'invariant', name: 'balanceBounded', expr: 'balance <= maxBalance', x: 330, y: 340 },
      { id: actCredit, category: 'viewmodel', kind: 'action', name: 'Deposit', expr: 'balance = Math.min(maxBalance, balance + 50)', x: 40, y: 340 },
      { id: actDebit, category: 'viewmodel', kind: 'action', name: 'Withdraw', expr: 'balance = Math.max(0, balance - 50)', x: 40, y: 490 },
      { id: card, category: 'view', kind: 'container', name: `${name}Status`, tag: 'section', layout: 'row', styleVariant: 'bordered', x: 640, y: 120 },
      { id: badge, category: 'view', kind: 'text', name: 'BalanceBadge', tag: 'badge', staticText: '250', prefixText: 'Balance: ', suffixText: ' credits', x: 930, y: 120 }
    ],
    edges: [
      { id: uid('e'), fromNode: stBalance, fromPort: 'val', toNode: predOk, toPort: 'in' },
      { id: uid('e'), fromNode: stBalance, fromPort: 'val', toNode: cmpPct, toPort: 'in' },
      { id: uid('e'), fromNode: stLimit, fromPort: 'val', toNode: cmpPct, toPort: 'in' },
      { id: uid('e'), fromNode: stBalance, fromPort: 'val', toNode: invBound, toPort: 'check' },
      { id: uid('e'), fromNode: stLimit, fromPort: 'val', toNode: invBound, toPort: 'check' },
      { id: uid('e'), fromNode: actCredit, fromPort: 'effect', toNode: stBalance, toPort: 'mutate' },
      { id: uid('e'), fromNode: actDebit, fromPort: 'effect', toNode: stBalance, toPort: 'mutate' },
      { id: uid('e'), fromNode: card, fromPort: 'children', toNode: badge, toPort: 'parent' },
      { id: uid('e'), fromNode: stBalance, fromPort: 'val', toNode: badge, toPort: 'text' }
    ]
  };
}

function buildCollectionVmGraph(name: string): SpecGraph {
  const g = clonePreset('tasks');
  g.title = name;
  return g;
}

function buildReusableWidgetGraph(name: string): SpecGraph {
  const stScore = uid('st');
  const invScore = uid('inv');
  const actBump = uid('act');
  const card = uid('card');
  const badge = uid('badge');
  const prog = uid('prog');
  const btn = uid('btn');
  return {
    title: name,
    nodes: [
      { id: stScore, category: 'viewmodel', kind: 'state', name: 'score', leanType: 'Nat', initValue: '65', x: 40, y: 60 },
      { id: actBump, category: 'viewmodel', kind: 'action', name: 'BoostScore', expr: 'score = Math.min(100, score + 5)', x: 40, y: 220 },
      { id: invScore, category: 'viewmodel', kind: 'invariant', name: 'scorePct', expr: 'score <= 100', x: 330, y: 60 },
      { id: card, category: 'view', kind: 'card', name: `${name}Card`, title: name, subtitle: 'Reusable Verified Widget', footerText: '', elevated: true, x: 610, y: 120 },
      { id: badge, category: 'view', kind: 'badge', name: 'ScoreBadge', label: 'Verified Component', variant: 'success', x: 910, y: 20 },
      { id: prog, category: 'view', kind: 'progress', name: 'ScoreBar', label: 'Score', max: 100, showPercent: true, variant: 'emerald', x: 910, y: 150 },
      { id: btn, category: 'view', kind: 'button', name: 'BoostBtn', label: '+5 Score', variant: 'primary', x: 910, y: 290 }
    ],
    edges: [
      { id: uid('e'), fromNode: stScore, fromPort: 'val', toNode: invScore, toPort: 'check' },
      { id: uid('e'), fromNode: actBump, fromPort: 'effect', toNode: stScore, toPort: 'mutate' },
      { id: uid('e'), fromNode: card, fromPort: 'children', toNode: badge, toPort: 'parent' },
      { id: uid('e'), fromNode: card, fromPort: 'children', toNode: prog, toPort: 'parent' },
      { id: uid('e'), fromNode: card, fromPort: 'children', toNode: btn, toPort: 'parent' },
      { id: uid('e'), fromNode: stScore, fromPort: 'val', toNode: prog, toPort: 'value' },
      { id: uid('e'), fromNode: btn, fromPort: 'onClick', toNode: actBump, toPort: 'trigger' }
    ]
  };
}

function buildButtonControlTemplateGraph(name: string): SpecGraph {
  const stClicks = uid('st');
  const invClicks = uid('inv');
  const actTap = uid('act');
  const res = uid('res');
  const tpl = uid('tpl');
  const root = uid('card');
  const inst = uid('tc');
  return {
    title: name,
    nodes: [
      { id: stClicks, category: 'viewmodel', kind: 'state', name: 'clicks', leanType: 'Nat', initValue: '0', x: 40, y: 50 },
      { id: actTap, category: 'viewmodel', kind: 'action', name: 'RecordTap', expr: 'clicks = Math.min(99, clicks + 1)', x: 40, y: 210 },
      { id: invClicks, category: 'viewmodel', kind: 'invariant', name: 'clicksBounded', expr: 'clicks <= 99', x: 320, y: 50 },
      {
        id: res,
        category: 'design',
        kind: 'resource',
        name: 'ButtonThemeResources',
        locales: ['en'],
        entries: [{ key: 'ctaLabel', kind: 'string', values: { en: 'Launch Action' } }],
        tokens: [
          { key: 'btnBg', kind: 'color', value: '#2563eb', darkValue: '#3b82f6' },
          { key: 'btnFg', kind: 'color', value: '#ffffff', darkValue: '#ffffff' },
          { key: 'btnRadius', kind: 'radius', value: '10px' }
        ],
        x: 320,
        y: 210
      },
      {
        id: tpl,
        category: 'design',
        kind: 'control_template',
        name: `${name}Template`,
        templateName: `${name}Template`,
        targetKind: 'button',
        rootContainer: 'button',
        rootBg: '{res:btnBg}',
        rootFg: '{res:btnFg}',
        rootRadius: '{res:btnRadius}',
        rootPadding: '10px 16px',
        rootGapPx: 8,
        events: ['onClick'],
        props: [
          { name: 'label', propType: 'String', defaultValue: '{res:ctaLabel}' },
          { name: 'badge', propType: 'String', defaultValue: '0' }
        ],
        parts: [
          { id: 'p_lbl', kind: 'text', text: '{tpl:label}', fg: '{res:btnFg}', fontSize: '13px' },
          { id: 'p_cnt', kind: 'badge', text: '{tpl:badge}', bg: '#1d4ed8', fg: '#ffffff', radius: '999px' }
        ],
        stateTriggers: [
          { state: 'hover', bg: '#1d4ed8' },
          { state: 'active', opacity: 0.9 },
          { state: 'disabled', opacity: 0.5 }
        ],
        x: 620,
        y: 160
      },
      { id: root, category: 'view', kind: 'card', name: `${name}Stage`, title: name, subtitle: 'Interactive <button> ControlTemplate', footerText: '', elevated: true, x: 920, y: 60 },
      {
        id: inst,
        category: 'view',
        kind: 'templated_control',
        name: 'PrimaryActionButton',
        templateName: `${name}Template`,
        propValues: { label: 'Trigger Verified Button', badge: '0' },
        x: 920,
        y: 240
      }
    ],
    edges: [
      { id: uid('e'), fromNode: stClicks, fromPort: 'val', toNode: invClicks, toPort: 'check' },
      { id: uid('e'), fromNode: actTap, fromPort: 'effect', toNode: stClicks, toPort: 'mutate' },
      { id: uid('e'), fromNode: res, fromPort: 'res', toNode: tpl, toPort: 'res' },
      { id: uid('e'), fromNode: tpl, fromPort: 'template', toNode: inst, toPort: 'template' },
      { id: uid('e'), fromNode: res, fromPort: 'res', toNode: inst, toPort: 'res' },
      { id: uid('e'), fromNode: root, fromPort: 'children', toNode: inst, toPort: 'parent' },
      { id: uid('e'), fromNode: stClicks, fromPort: 'val', toNode: inst, toPort: 'data' },
      { id: uid('e'), fromNode: inst, fromPort: 'onClick', toNode: actTap, toPort: 'trigger' }
    ]
  };
}

function buildHoareProofModuleGraph(name: string): SpecGraph {
  const stLevel = uid('st');
  const actUp = uid('act');
  const actReset = uid('act');
  const invSafe = uid('inv');
  const prHoare = uid('pr');
  const card = uid('card');
  const stat = uid('stat');
  const btn = uid('btn');
  return {
    title: name,
    nodes: [
      { id: stLevel, category: 'viewmodel', kind: 'state', name: 'level', leanType: 'Nat', initValue: '10', x: 40, y: 40 },
      { id: actUp, category: 'viewmodel', kind: 'action', name: 'StepUp', expr: 'level = Math.min(50, level + 5)', x: 40, y: 200 },
      { id: actReset, category: 'viewmodel', kind: 'action', name: 'ResetLevel', expr: 'level = 0', x: 40, y: 360 },
      { id: invSafe, category: 'viewmodel', kind: 'invariant', name: 'levelBounded', expr: 'level <= 50', x: 340, y: 40 },
      {
        id: prHoare,
        category: 'viewmodel',
        kind: 'proof_rule',
        name: 'stepUpPreservesBound',
        ruleKind: 'transition',
        targetActionName: 'StepUp',
        preconditionExpr: 'level <= 50',
        expr: 'level <= 50',
        description: 'Hoare triple proving StepUp never exceeds safety ceiling 50',
        x: 340,
        y: 220
      },
      { id: card, category: 'view', kind: 'card', name: `${name}ProofCard`, title: name, subtitle: 'Hoare Triple & Invariant Verification', footerText: '', elevated: true, x: 660, y: 120 },
      { id: stat, category: 'view', kind: 'stat', name: 'LevelStat', label: 'Verified Level', unit: '/ 50', trend: 'neutral', staticValue: '10', x: 960, y: 60 },
      { id: btn, category: 'view', kind: 'button', name: 'StepBtn', label: '+5 Level', variant: 'primary', x: 960, y: 220 }
    ],
    edges: [
      { id: uid('e'), fromNode: stLevel, fromPort: 'val', toNode: invSafe, toPort: 'check' },
      { id: uid('e'), fromNode: stLevel, fromPort: 'val', toNode: prHoare, toPort: 'subject' },
      { id: uid('e'), fromNode: actUp, fromPort: 'effect', toNode: stLevel, toPort: 'mutate' },
      { id: uid('e'), fromNode: actReset, fromPort: 'effect', toNode: stLevel, toPort: 'mutate' },
      { id: uid('e'), fromNode: card, fromPort: 'children', toNode: stat, toPort: 'parent' },
      { id: uid('e'), fromNode: card, fromPort: 'children', toNode: btn, toPort: 'parent' },
      { id: uid('e'), fromNode: stLevel, fromPort: 'val', toNode: stat, toPort: 'value' },
      { id: uid('e'), fromNode: btn, fromPort: 'onClick', toNode: actUp, toPort: 'trigger' }
    ]
  };
}

function buildMasterDetailScreenGraph(name: string): SpecGraph {
  const g = clonePreset('inventory');
  g.title = name;
  return g;
}

export const MODULE_TEMPLATES: ModuleTemplateMeta[] = [
  {
    id: 'blank_screen',
    name: 'Blank Verified Screen',
    kind: 'screen',
    category: 'Views',
    defaultFolder: 'Views',
    defaultName: 'HomeView',
    description: 'Clean starter View with bounded State, Action, Invariant theorem, and Card UI.',
    tags: ['screen', 'starter', 'verified'],
    createGraph: (name) => wireBlankScreen(buildBlankScreenGraph(name))
  },
  {
    id: 'dashboard_screen',
    name: 'KPI Dashboard View',
    kind: 'screen',
    category: 'Views',
    defaultFolder: 'Views/Dashboards',
    defaultName: 'MetricsDashboard',
    description: 'Responsive 2-column KPI Grid, Navbar, Progress bar, and formally bounded telemetry.',
    tags: ['screen', 'dashboard', 'grid', 'responsive'],
    createGraph: (name) => buildDashboardScreenGraph(name)
  },
  {
    id: 'crud_form_screen',
    name: 'Validated Form Screen',
    kind: 'screen',
    category: 'Views',
    defaultFolder: 'Views/Forms',
    defaultName: 'AccountForm',
    description: 'Input fields, checkbox terms guard, submission predicate, and guarded Action.',
    tags: ['screen', 'form', 'validation'],
    createGraph: (name) => {
      const g = clonePreset('form');
      g.title = name;
      return g;
    }
  },
  {
    id: 'master_detail_screen',
    name: 'Data Table & Sub-Program View',
    kind: 'screen',
    category: 'Views',
    defaultFolder: 'Views/Data',
    defaultName: 'InventoryView',
    description: 'Sortable Data Table with collection aggregates and nested Sub-Program module.',
    tags: ['screen', 'table', 'subprogram'],
    createGraph: (name) => buildMasterDetailScreenGraph(name)
  },
  {
    id: 'state_store_vm',
    name: 'Verified State Store ViewModel',
    kind: 'viewmodel',
    category: 'ViewModels',
    defaultFolder: 'ViewModels',
    defaultName: 'AccountStoreVM',
    description: 'Shared domain ViewModel with bounded balance state, predicates, computed props & invariants.',
    tags: ['viewmodel', 'store', 'shared'],
    createGraph: (name) => buildStateStoreVmGraph(name)
  },
  {
    id: 'collection_vm',
    name: 'Typed Collection ViewModel',
    kind: 'viewmodel',
    category: 'ViewModels',
    defaultFolder: 'ViewModels/Collections',
    defaultName: 'TaskListVM',
    description: 'Typed List collection with filter/count invariants and List.length_filter_le Lean 4 proof.',
    tags: ['viewmodel', 'collection', 'list'],
    createGraph: (name) => buildCollectionVmGraph(name)
  },
  {
    id: 'reusable_widget',
    name: 'Reusable Verified Component',
    kind: 'component',
    category: 'Components',
    defaultFolder: 'Components',
    defaultName: 'ScoreWidget',
    description: 'Self-contained Card widget with Badge, Progress bar, and bounded score invariant.',
    tags: ['component', 'widget', 'reusable'],
    createGraph: (name) => buildReusableWidgetGraph(name)
  },
  {
    id: 'verified_control_template',
    name: 'Verified Control Template Suite',
    kind: 'control_template',
    category: 'Control Templates',
    defaultFolder: 'Templates',
    defaultName: 'VerifiedCardTemplate',
    description: 'Multi-root ControlTemplates (Card, Grid, <button>) with WCAG AAA styles, Resource Dictionary & Lean 4 control_templates_valid proofs.',
    tags: ['control_template', 'multi-root', 'wcag', 'proofs'],
    createGraph: (name) => {
      const g = clonePreset('verified_templates');
      g.title = name;
      return g;
    }
  },
  {
    id: 'interactive_button_template',
    name: 'Interactive Button Control Template',
    kind: 'control_template',
    category: 'Control Templates',
    defaultFolder: 'Templates/Controls',
    defaultName: 'ActionButtonTemplate',
    description: 'Semantic <button> root ControlTemplate with hover/active/disabled triggers and Resource tokens.',
    tags: ['control_template', 'button', 'triggers'],
    createGraph: (name) => buildButtonControlTemplateGraph(name)
  },
  {
    id: 'lean_proof_module',
    name: 'Lean 4 Types, Defs & Theorems',
    kind: 'proof',
    category: 'Proofs',
    defaultFolder: 'Proofs',
    defaultName: 'DomainTheorems',
    description: 'Full Lean 4 proof workbench with inductive/structure types, pure defs callable from UI, theorems & tactic macros.',
    tags: ['proof', 'lean4', 'theorem', 'tactics'],
    createGraph: (name) => {
      const g = clonePreset('lean_workbench');
      g.title = name;
      return g;
    }
  },
  {
    id: 'hoare_rules_module',
    name: 'Hoare Triples & Invariant Proof',
    kind: 'proof',
    category: 'Proofs',
    defaultFolder: 'Proofs/Hoare',
    defaultName: 'SafetyProofs',
    description: 'Focused module with State invariants and user-authored Hoare transition proof_rule theorems.',
    tags: ['proof', 'hoare', 'invariant'],
    createGraph: (name) => buildHoareProofModuleGraph(name)
  },
  {
    id: 'style_resource_system',
    name: 'Design Tokens & i18n Dictionary',
    kind: 'design',
    category: 'Design',
    defaultFolder: 'Design/Tokens',
    defaultName: 'DesignTokens',
    description: 'WCAG AA/AAA StyleTokens + multi-locale (EN/DE) Resource Dictionary with verified contrast & resolution proofs.',
    tags: ['design', 'wcag', 'styles', 'i18n'],
    createGraph: (name) => {
      const g = clonePreset('design_system');
      g.title = name;
      return g;
    }
  },
  {
    id: 'relational_data_module',
    name: 'Relational DataSource & JOIN Query',
    kind: 'data',
    category: 'Data',
    defaultFolder: 'Data/Queries',
    defaultName: 'OrdersDatabase',
    description: 'MS Access / SQL relational DataSources with Foreign Key integrity proofs & INNER JOIN DataQuery.',
    tags: ['data', 'sql', 'relational', 'fk', 'join'],
    createGraph: (name) => {
      const g = clonePreset('access_crm');
      g.title = name;
      return g;
    }
  },
  {
    id: 'fsm_validator_workflow',
    name: 'State Machine (FSM) & Validator Flow',
    kind: 'workflow',
    category: 'Workflows',
    defaultFolder: 'Workflows',
    defaultName: 'OrderWorkflow',
    description: 'Custom Lean 4 pricing defs, Multi-Rule Validator, and formally verified Order State Machine (state_machines_valid).',
    tags: ['workflow', 'fsm', 'validator', 'lean4'],
    createGraph: (name) => {
      const g = clonePreset('custom_logic');
      g.title = name;
      return g;
    }
  }
];

export function getModuleTemplateById(id: string): ModuleTemplateMeta | undefined {
  return MODULE_TEMPLATES.find((t) => t.id === id);
}

export function createModuleFromTemplate(
  solution: LeanUISolution,
  projectId: string,
  templateId: string,
  rawName?: string,
  rawFolder?: string
): LeanUIModule | null {
  const tpl = getModuleTemplateById(templateId) ?? MODULE_TEMPLATES[0];
  const name = sanitizeIdent(rawName || tpl.defaultName, tpl.defaultName);
  const folder = normalizeFolderPath(rawFolder || tpl.defaultFolder, tpl.defaultFolder);
  return createModuleFromGraph(solution, projectId, name, tpl.kind, folder, tpl.createGraph(name), {
    description: tpl.description,
    tags: tpl.tags
  });
}

/* =========================================================================
 * 6 STRUCTURED PROJECT TEMPLATES
 * ========================================================================= */

function addProjectShell(
  solution: LeanUISolution,
  rawName: string,
  opts: {
    namespace?: string;
    color: string;
    description: string;
    folders: string[];
    references?: string[];
  }
): LeanUIProject {
  const name = sanitizeIdent(rawName, `Project${solution.projects.length + 1}`);
  const proj: LeanUIProject = {
    id: uid('proj'),
    name,
    namespace: sanitizeIdent(opts.namespace || name, name),
    description: opts.description,
    color: opts.color,
    references: opts.references ? [...opts.references] : [],
    folders: [...opts.folders],
    modules: []
  };
  solution.projects.push(proj);
  return proj;
}

export const PROJECT_TEMPLATES: ProjectTemplateMeta[] = [
  {
    id: 'app_ui',
    name: 'Application UI Project',
    defaultNamespace: 'AppUI',
    color: '#3b82f6',
    description: 'Standard MVVM app project with Views/, ViewModels/, and Components/ folders.',
    folders: ['Views', 'Views/Dashboards', 'ViewModels', 'Components'],
    modulesSummary: ['HomeView (Screen)', 'MainStoreVM (ViewModel)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#3b82f6',
        description: 'Application Views, ViewModels, and Reusable Components',
        folders: ['Views', 'Views/Dashboards', 'ViewModels', 'Components'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'blank_screen', `${proj.namespace}Home`, 'Views');
      createModuleFromTemplate(solution, proj.id, 'state_store_vm', `${proj.namespace}Store`, 'ViewModels');
      return proj;
    }
  },
  {
    id: 'viewmodel_lib',
    name: 'ViewModel & Logic Library',
    defaultNamespace: 'DomainVM',
    color: '#8b5cf6',
    description: 'Shared state stores, typed collections, validators, and state machine workflows.',
    folders: ['Stores', 'Collections', 'Workflows'],
    modulesSummary: ['DomainStore (VM)', 'OrderWorkflow (FSM + Validator)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#8b5cf6',
        description: 'Shared ViewModels, Collections, and State Machine Logic',
        folders: ['Stores', 'Collections', 'Workflows'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'state_store_vm', `${proj.namespace}Store`, 'Stores');
      createModuleFromTemplate(solution, proj.id, 'fsm_validator_workflow', `${proj.namespace}Workflow`, 'Workflows');
      return proj;
    }
  },
  {
    id: 'control_templates_lib',
    name: 'Control Templates & UI Kit',
    defaultNamespace: 'UIKit',
    color: '#d946ef',
    description: 'Reusable multi-root ControlTemplates, interactive buttons, and component widgets.',
    folders: ['Templates', 'Templates/Controls', 'Components'],
    modulesSummary: ['VerifiedCards (ControlTemplate)', 'ActionButton (ControlTemplate)', 'ScoreWidget (Component)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#d946ef',
        description: 'Formally Verified ControlTemplates & Reusable UI Components',
        folders: ['Templates', 'Templates/Controls', 'Components'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'verified_control_template', `${proj.namespace}Templates`, 'Templates');
      createModuleFromTemplate(solution, proj.id, 'interactive_button_template', `${proj.namespace}Button`, 'Templates/Controls');
      createModuleFromTemplate(solution, proj.id, 'reusable_widget', `${proj.namespace}Widget`, 'Components');
      return proj;
    }
  },
  {
    id: 'design_system_lib',
    name: 'Design System & i18n Library',
    defaultNamespace: 'DesignSystem',
    color: '#e11d48',
    description: 'WCAG AA/AAA style tokens, Light/Dark palettes, and localized ICU Resource Dictionaries.',
    folders: ['Tokens', 'Themes', 'Resources'],
    modulesSummary: ['VerifiedTokens (Design + i18n)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#e11d48',
        description: 'WCAG AA/AAA Style Tokens & Multi-Locale Resource Dictionaries',
        folders: ['Tokens', 'Themes', 'Resources'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'style_resource_system', `${proj.namespace}Tokens`, 'Tokens');
      return proj;
    }
  },
  {
    id: 'proofs_lib',
    name: 'Lean 4 Formal Proofs Library',
    defaultNamespace: 'FormalProofs',
    color: '#10b981',
    description: 'Dedicated Lean 4 types, pure defs, tactic theorems, and Hoare transition safety proofs.',
    folders: ['Types', 'Theorems', 'Hoare'],
    modulesSummary: ['CoreTheorems (Lean 4)', 'SafetyHoare (Hoare Proofs)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#10b981',
        description: 'Lean 4 Inductive Types, Pure Defs, Tactic Theorems & Hoare Rules',
        folders: ['Types', 'Theorems', 'Hoare'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'lean_proof_module', `${proj.namespace}Theorems`, 'Theorems');
      createModuleFromTemplate(solution, proj.id, 'hoare_rules_module', `${proj.namespace}Hoare`, 'Hoare');
      return proj;
    }
  },
  {
    id: 'data_layer_lib',
    name: 'Data Connectors & Queries',
    defaultNamespace: 'DataLayer',
    color: '#f97316',
    description: 'REST/GraphQL feeds, MS Access / SQL relational FK tables, JOIN queries, and CSV/Firebase sync.',
    folders: ['Sources', 'Queries', 'Feeds'],
    modulesSummary: ['RelationalOrders (MS Access FK + JOIN)', 'LiveFeed (REST API)'],
    create: (solution, projectName, opts) => {
      const proj = addProjectShell(solution, projectName, {
        namespace: opts?.namespace,
        color: opts?.color || '#f97316',
        description: 'Verified DataSources, Foreign Keys & Declarative DataQueries',
        folders: ['Sources', 'Queries', 'Feeds'],
        references: opts?.references
      });
      createModuleFromTemplate(solution, proj.id, 'relational_data_module', `${proj.namespace}OrdersDB`, 'Queries');
      const hn = clonePreset('hacker_news');
      hn.title = `${proj.namespace}Feed`;
      createModuleFromGraph(solution, proj.id, `${proj.namespace}Feed`, 'data', 'Feeds', hn, {
        description: 'Online REST API DataSource & query filter',
        tags: ['data', 'rest', 'api']
      });
      return proj;
    }
  }
];

export function getProjectTemplateById(id: string): ProjectTemplateMeta | undefined {
  return PROJECT_TEMPLATES.find((t) => t.id === id);
}

export function createProjectFromTemplate(
  solution: LeanUISolution,
  templateId: string,
  projectName: string,
  options?: { namespace?: string; color?: string; references?: string[] }
): LeanUIProject {
  const tpl = getProjectTemplateById(templateId) ?? PROJECT_TEMPLATES[0];
  return tpl.create(solution, projectName, options);
}

/* =========================================================================
 * 6 TURNKEY SOLUTION TEMPLATES
 * ========================================================================= */

function createBlankSolutionShell(name: string, description?: string): LeanUISolution {
  const now = new Date().toISOString();
  return {
    id: uid('sln'),
    name: name.trim() || 'New LeanUI Solution',
    description: description?.trim() || undefined,
    version: '1.0.0',
    schemaVersion: 2,
    createdAt: now,
    updatedAt: now,
    activeModuleId: '',
    projects: [],
    workflows: []
  };
}

export const SOLUTION_TEMPLATES: SolutionTemplateMeta[] = [
  {
    id: 'blank',
    name: 'Blank Verified Solution',
    category: 'Starter',
    badge: '1 Project',
    description: 'Clean minimal solution with organized Views/, ViewModels/, Templates/, and Proofs/ folders and a starter HomeView.',
    projectsSummary: ['App (Views, ViewModels, Templates, Proofs)'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Minimal formally verified LeanUI solution');
      const app = addProjectShell(sln, 'App', {
        namespace: 'App',
        color: '#3b82f6',
        description: 'Main application project',
        folders: ['Views', 'ViewModels', 'Templates', 'Proofs']
      });
      const home = createModuleFromTemplate(sln, app.id, 'blank_screen', 'HomeView', 'Views');
      sln.activeModuleId = home?.id ?? '';
      return sln;
    }
  },
  {
    id: 'mvvm_app',
    name: 'MVVM Multi-Layer Application',
    category: 'Architecture',
    badge: '3 Projects',
    description: 'Clean 3-tier architecture separating Core ViewModels/Proofs, ControlTemplates UI Kit, and Screen Views with wired navigation.',
    projectsSummary: ['AppCore (ViewModels + Proofs)', 'AppUIKit (ControlTemplates + Design)', 'AppScreens (Dashboard + Forms)'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Multi-layer MVVM formally verified application');
      const core = createProjectFromTemplate(sln, 'viewmodel_lib', 'AppCore', { namespace: 'Core', color: '#8b5cf6' });
      const uikit = createProjectFromTemplate(sln, 'control_templates_lib', 'AppUIKit', {
        namespace: 'UIKit',
        color: '#d946ef',
        references: [core.id]
      });
      const screens = addProjectShell(sln, 'AppScreens', {
        namespace: 'Screens',
        color: '#3b82f6',
        description: 'Application screens and interactive flows',
        folders: ['Views/Dashboards', 'Views/Forms'],
        references: [core.id, uikit.id]
      });
      const dash = createModuleFromTemplate(sln, screens.id, 'dashboard_screen', 'OverviewDashboard', 'Views/Dashboards');
      const form = createModuleFromTemplate(sln, screens.id, 'crud_form_screen', 'SettingsForm', 'Views/Forms');
      if (dash && form) {
        addWorkflowLink(sln, {
          fromModuleId: dash.id,
          fromPort: 'AddLoad',
          toModuleId: form.id,
          toPort: 'Submit',
          kind: 'navigate',
          label: 'Configure Limits →'
        });
      }
      sln.activeModuleId = dash?.id ?? core.modules[0]?.id ?? '';
      return sln;
    }
  },
  {
    id: 'design_system',
    name: 'Verified Design System & Templates',
    category: 'Design System',
    badge: '2 Projects',
    description: 'Focused on WCAG AA/AAA Style Tokens, Light/Dark ICU Resource Dictionaries, and multi-root verified ControlTemplates.',
    projectsSummary: ['DesignTokens (WCAG Styles + i18n)', 'ControlKit (Multi-Root Templates + Buttons)'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'WCAG-verified Design System & Control Templates Suite');
      const tokens = createProjectFromTemplate(sln, 'design_system_lib', 'DesignTokens', { namespace: 'Tokens', color: '#e11d48' });
      const kit = createProjectFromTemplate(sln, 'control_templates_lib', 'ControlKit', {
        namespace: 'Controls',
        color: '#d946ef',
        references: [tokens.id]
      });
      sln.activeModuleId = kit.modules[0]?.id ?? tokens.modules[0]?.id ?? '';
      return sln;
    }
  },
  {
    id: 'lean_proof_lab',
    name: 'Lean 4 Formal Verification Lab',
    category: 'Formal Proofs',
    badge: '2 Projects',
    description: 'Author inductive types, pure Lean defs, tactic proofs, Hoare triples, multi-rule Validators, and verified State Machines.',
    projectsSummary: ['FormalSpecs (Lean Types, Defs, Theorems, Hoare)', 'VerifiedEngines (FSM + Validator Workflows)'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Formal Verification & Lean 4 Proof Workbench');
      const specs = createProjectFromTemplate(sln, 'proofs_lib', 'FormalSpecs', { namespace: 'Specs', color: '#10b981' });
      const engines = createProjectFromTemplate(sln, 'viewmodel_lib', 'VerifiedEngines', {
        namespace: 'Engines',
        color: '#f59e0b',
        references: [specs.id]
      });
      sln.activeModuleId = specs.modules[0]?.id ?? engines.modules[0]?.id ?? '';
      return sln;
    }
  },
  {
    id: 'data_workbench',
    name: 'Data-Driven App Suite',
    category: 'Data & Cloud',
    badge: '2 Projects',
    description: 'Relational MS Access / SQL tables with Foreign Keys & JOIN queries, live REST feeds, and KPI Dashboards.',
    projectsSummary: ['DataConnectors (Orders DB + Live Feed)', 'Dashboards (KPI Views + Tables)'],
    create: (name, description) => {
      const sln = createBlankSolutionShell(name, description || 'Data Connectors, Relational Queries & Dashboard Suite');
      const data = createProjectFromTemplate(sln, 'data_layer_lib', 'DataConnectors', { namespace: 'Data', color: '#f97316' });
      const ui = createProjectFromTemplate(sln, 'app_ui', 'Dashboards', {
        namespace: 'Dashboards',
        color: '#06b6d4',
        references: [data.id]
      });
      const dash = createModuleFromTemplate(sln, ui.id, 'dashboard_screen', 'ExecutiveKPIs', 'Views/Dashboards');
      sln.activeModuleId = data.modules[0]?.id ?? dash?.id ?? '';
      return sln;
    }
  },
  {
    id: 'enterprise_suite',
    name: 'LeanUI Enterprise Suite (Full Showcase)',
    category: 'Showcase',
    badge: '5 Projects',
    description: 'Complete built-in showcase with all 13 verified presets across Core, Tasks, Ops, Commerce, and Data Connectors.',
    projectsSummary: ['CoreDesignSystem', 'TaskWorkspace', 'InventoryOps', 'CommerceSuite', 'DataConnectors'],
    create: (name, description) => {
      const sln = createDefaultSolution();
      if (name.trim()) sln.name = name.trim();
      if (description?.trim()) sln.description = description.trim();
      sln.schemaVersion = 2;
      sln.createdAt = new Date().toISOString();
      sln.updatedAt = sln.createdAt;
      return sln;
    }
  },
  {
    id: 'hyper_scale_10k',
    name: 'Hyper-Scale Enterprise Cloud (10,000 Views/VMs)',
    category: 'Hyper-Scale',
    badge: '10,000 Modules · 20 Projects',
    description:
      'Stress-tested 10,000-module multi-domain enterprise architecture showcasing LOD 0 Project Galaxy, Folder Sub-Clusters, 60fps Canvas World Renderer, Heatmaps, and Cross-Domain Scratchpad testing.',
    projectsSummary: [
      '20 Domain Projects × 500 Modules (Auth, Billing, Orders, WMS, CRM, BI, Flow, Catalog, Audit, AI, Sec...)',
      '100 Folders with Intra-Domain & Cross-Domain Workflows',
      'Pre-wired 10k Cross-Domain Scratchpad Board'
    ],
    create: (name, description) => {
      const sln = generateLargeScaleSolution(10000);
      if (name.trim()) sln.name = name.trim();
      if (description?.trim()) sln.description = description.trim();
      sln.schemaVersion = 2;
      sln.createdAt = new Date().toISOString();
      sln.updatedAt = sln.createdAt;
      return sln;
    }
  },
  {
    id: 'scratchpad_showcase',
    name: 'Scratchpad Multi-View & Test-Data Lab',
    category: 'Scratchpad',
    badge: '3 Pre-Wired Boards',
    description:
      'Interactive multi-view design & testing lab with 3 pre-wired Scratchpad boards: Responsive & Boundary Matrix, Cross-View Master-Detail Pipeline, and Form Stress Validation.',
    projectsSummary: [
      'Board 1: Responsive & Boundary Matrix (Mobile/Tablet/Desktop + Sweep Generator)',
      'Board 2: Cross-View Master-Detail Pipeline (Fixture → Counter → Cart → Inventory)',
      'Board 3: Form Validation & Logic Lab (Multi-Scenario Matrix → Dual Form Previews)'
    ],
    create: (name, description) => {
      const sln = createDefaultSolution();
      sln.id = uid('sln_scratchpad');
      sln.name = name.trim() || 'Scratchpad Multi-View & Test-Data Lab';
      sln.description =
        description?.trim() ||
        'Multi-view Scratchpad studio with live Test Fixtures, Scenario Matrices, Boundary Generators, and Cross-View Data Wires.';
      sln.schemaVersion = 2;
      sln.createdAt = new Date().toISOString();
      sln.updatedAt = sln.createdAt;
      sln.scratchpads = [
        {
          id: 'sp_board_responsive_matrix',
          name: 'Responsive & Boundary Matrix',
          description:
            'Inspect Mobile, Tablet, and Desktop instances of BoundedCounter & CartCalculator simultaneously driven by a Scenario Matrix and Boundary Sweep Generator with transform expressions.',
          snapGrid: true,
          cards: [
            {
              id: 'sp_rm_counter_mob',
              moduleId: 'mod_counter',
              title: 'BoundedCounter — Mobile (340px)',
              x: 420,
              y: 36,
              width: 340,
              height: 340,
              viewport: 'mobile'
            },
            {
              id: 'sp_rm_counter_desk',
              moduleId: 'mod_counter',
              title: 'BoundedCounter — Desktop 2× Transform',
              x: 800,
              y: 36,
              width: 460,
              height: 340,
              viewport: 'tablet'
            },
            {
              id: 'sp_rm_cart_desk',
              moduleId: 'mod_cart',
              title: 'CartCalculator — Desktop Checkout',
              x: 420,
              y: 416,
              width: 560,
              height: 410,
              viewport: 'desktop'
            }
          ],
          dataNodes: [
            {
              id: 'sp_rm_scen',
              title: 'Checkout Scenarios',
              kind: 'scenario',
              x: 36,
              y: 36,
              color: '#8b5cf6',
              values: { count: 3, qty: 3, unitPrice: 25 },
              activeScenarioId: 'rm_happy',
              scenarios: [
                { id: 'rm_zero', name: 'Empty Cart (0)', values: { count: 0, qty: 0, unitPrice: 25 } },
                { id: 'rm_happy', name: 'Standard Order (3)', values: { count: 3, qty: 3, unitPrice: 25 } },
                { id: 'rm_bulk', name: 'Bulk Cap (10)', values: { count: 10, qty: 10, unitPrice: 45 } },
                { id: 'rm_overflow', name: 'Invariant Breach (15)', values: { count: 15, qty: 25, unitPrice: 99 } }
              ]
            },
            {
              id: 'sp_rm_gen',
              title: 'Count Boundary Sweeper',
              kind: 'generator',
              x: 36,
              y: 360,
              color: '#10b981',
              values: { count: 2 },
              generator: {
                field: 'count',
                min: 0,
                max: 12,
                step: 2,
                mode: 'boundary',
                current: 2
              }
            }
          ],
          wires: [
            {
              id: 'sp_rm_w1',
              fromKind: 'data',
              fromNodeId: 'sp_rm_gen',
              fromField: 'count',
              toCardId: 'sp_rm_counter_mob',
              toField: 'count',
              label: 'Sweep count',
              enabled: true
            },
            {
              id: 'sp_rm_w2',
              fromKind: 'data',
              fromNodeId: 'sp_rm_gen',
              fromField: 'count',
              toCardId: 'sp_rm_counter_desk',
              toField: 'count',
              transformExpr: 'Math.min(10, x * 2)',
              label: '2× Clamped',
              enabled: true
            },
            {
              id: 'sp_rm_w3',
              fromKind: 'data',
              fromNodeId: 'sp_rm_scen',
              fromField: '*',
              toCardId: 'sp_rm_cart_desk',
              toField: '*',
              label: 'Scenario → Cart',
              enabled: true
            },
            {
              id: 'sp_rm_w4',
              fromKind: 'preview',
              fromNodeId: 'sp_rm_counter_mob',
              fromField: 'count',
              toCardId: 'sp_rm_cart_desk',
              toField: 'qty',
              label: 'Counter → Cart qty',
              enabled: true
            }
          ]
        },
        {
          id: 'sp_board_pipeline',
          name: 'Cross-View Master-Detail Pipeline',
          description:
            'Live multi-hop pipeline connecting a Test Fixture → SessionStore → TaskManager & InventoryDashboard side-by-side.',
          snapGrid: true,
          cards: [
            {
              id: 'sp_pl_session',
              moduleId: 'mod_session',
              title: 'SessionStore (Auth Hub)',
              x: 400,
              y: 40,
              width: 360,
              height: 300,
              viewport: 'mobile'
            },
            {
              id: 'sp_pl_tasks',
              moduleId: 'mod_tasks',
              title: 'TaskManager (Workspace)',
              x: 810,
              y: 40,
              width: 480,
              height: 430,
              viewport: 'tablet'
            },
            {
              id: 'sp_pl_inventory',
              moduleId: 'mod_inventory',
              title: 'InventoryDashboard (Ops)',
              x: 400,
              y: 380,
              width: 520,
              height: 420,
              viewport: 'tablet'
            }
          ],
          dataNodes: [
            {
              id: 'sp_pl_fix',
              title: 'Operator Fixture',
              kind: 'fixture',
              x: 36,
              y: 40,
              color: '#06b6d4',
              values: { operatorName: 'PrincipalArchitect', apiQuota: 42 }
            }
          ],
          wires: [
            {
              id: 'sp_pl_w1',
              fromKind: 'data',
              fromNodeId: 'sp_pl_fix',
              fromField: '*',
              toCardId: 'sp_pl_session',
              toField: '*',
              label: 'Inject Operator',
              enabled: true
            }
          ]
        },
        {
          id: 'sp_board_forms_lab',
          name: 'Form Validation & Stress Lab',
          description:
            'Side-by-side comparison of ValidatedForm under Valid vs Invalid inputs and live CustomLogicEngine workflow states.',
          snapGrid: true,
          cards: [
            {
              id: 'sp_fl_valid',
              moduleId: 'mod_form',
              title: 'ValidatedForm — Valid User',
              x: 420,
              y: 40,
              width: 400,
              height: 390,
              viewport: 'mobile'
            },
            {
              id: 'sp_fl_invalid',
              moduleId: 'mod_form',
              title: 'ValidatedForm — Edge Case',
              x: 860,
              y: 40,
              width: 400,
              height: 390,
              viewport: 'mobile'
            },
            {
              id: 'sp_fl_logic',
              moduleId: 'mod_custom_logic',
              title: 'CustomLogicEngine (FSM + Pricing)',
              x: 420,
              y: 470,
              width: 540,
              height: 420,
              viewport: 'tablet'
            }
          ],
          dataNodes: [
            {
              id: 'sp_fl_ok',
              title: 'Valid Registration Fixture',
              kind: 'fixture',
              x: 36,
              y: 40,
              color: '#10b981',
              values: { username: 'GraceHopper', agreed: true }
            },
            {
              id: 'sp_fl_bad',
              title: 'Invalid / Boundary Scenarios',
              kind: 'scenario',
              x: 36,
              y: 320,
              color: '#f59e0b',
              values: { username: 'a', agreed: false },
              activeScenarioId: 'fl_short',
              scenarios: [
                { id: 'fl_empty', name: 'Empty', values: { username: '', agreed: false } },
                { id: 'fl_short', name: 'Too Short ("a")', values: { username: 'a', agreed: true } },
                { id: 'fl_noterms', name: 'Terms Unchecked', values: { username: 'AlanTuring', agreed: false } },
                { id: 'fl_pass', name: 'Valid Override', values: { username: 'AlanTuring', agreed: true } }
              ]
            }
          ],
          wires: [
            {
              id: 'sp_fl_w1',
              fromKind: 'data',
              fromNodeId: 'sp_fl_ok',
              fromField: '*',
              toCardId: 'sp_fl_valid',
              toField: '*',
              label: 'Valid Payload',
              enabled: true
            },
            {
              id: 'sp_fl_w2',
              fromKind: 'data',
              fromNodeId: 'sp_fl_bad',
              fromField: '*',
              toCardId: 'sp_fl_invalid',
              toField: '*',
              label: 'Edge Payload',
              enabled: true
            }
          ]
        }
      ];
      return sln;
    }
  }
];

export function getSolutionTemplateById(id: string): SolutionTemplateMeta | undefined {
  return SOLUTION_TEMPLATES.find((t) => t.id === id);
}

export function createSolutionFromTemplate(
  templateId: string,
  solutionName: string,
  description?: string
): LeanUISolution {
  const tpl = getSolutionTemplateById(templateId) ?? SOLUTION_TEMPLATES[0];
  return tpl.create(solutionName, description);
}
